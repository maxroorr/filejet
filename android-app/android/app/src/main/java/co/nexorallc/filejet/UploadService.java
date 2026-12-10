package co.nexorallc.filejet;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.Set;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Sends files from the phone to a FILEJET PC at full Wi-Fi speed.
 * Runs as a foreground service with a wake lock and a high-performance Wi-Fi lock,
 * so transfers keep going when the screen turns off.
 * The file is read once, front to back, and 4 connections upload chunks in parallel.
 */
public class UploadService extends Service {
    public interface Listener { void onProgress(JSONObject e, boolean fin); }
    public static volatile Listener listener;
    static final Set<String> cancelled = ConcurrentHashMap.newKeySet();
    private static final String CH_ID = "filejet_transfers";
    private static final int NOTE_ID = 4711;
    private static final int CHUNK = 4 << 20, LANES = 4;

    private final ExecutorService jobs = Executors.newSingleThreadExecutor();
    private final AtomicLong totalBytes = new AtomicLong(), doneBytes = new AtomicLong();
    private int active = 0;
    private PowerManager.WakeLock wake;
    private WifiManager.WifiLock wifi;
    private NotificationManager nm;
    private String current = "";

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel c = new NotificationChannel(CH_ID, "Transfers", NotificationManager.IMPORTANCE_LOW);
            c.setDescription("Shows files being sent by FILEJET");
            nm.createNotificationChannel(c);
        }
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "filejet:transfer");
        wake.setReferenceCounted(false);
        WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        int mode = Build.VERSION.SDK_INT >= 29 ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY : WifiManager.WIFI_MODE_FULL_HIGH_PERF;
        wifi = wm.createWifiLock(mode, "filejet:transfer");
        wifi.setReferenceCounted(false);
    }

    private Notification note(String title, int pct) {
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CH_ID)
            .setSmallIcon(android.R.drawable.stat_sys_upload)
            .setContentTitle(title)
            .setContentText(pct >= 0 ? pct + "% · Keeps going with the screen off" : "Preparing…")
            .setOngoing(true).setOnlyAlertOnce(true).setContentIntent(pi)
            .setProgress(100, Math.max(0, pct), pct < 0);
        return b.build();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        Notification n = note("Sending With FILEJET", -1);
        if (Build.VERSION.SDK_INT >= 29) startForeground(NOTE_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        else startForeground(NOTE_ID, n);
        if (!wake.isHeld()) wake.acquire(6 * 60 * 60 * 1000L);
        if (!wifi.isHeld()) wifi.acquire();
        if (intent != null && intent.getStringExtra("job") != null) {
            try {
                JSONObject job = new JSONObject(intent.getStringExtra("job"));
                JSONArray files = job.getJSONArray("files");
                synchronized (this) { active += files.length(); }
                for (int i = 0; i < files.length(); i++) {
                    JSONObject f = files.getJSONObject(i);
                    totalBytes.addAndGet(Math.max(0, f.optLong("size")));
                    jobs.submit(() -> runOne(job, f));
                }
            } catch (Exception e) { stopIfIdle(); }
        }
        return START_NOT_STICKY;
    }

    private void emit(String id, String state, long done, long size, String err, boolean fin) {
        try {
            JSONObject e = new JSONObject();
            e.put("id", id); e.put("state", state); e.put("done", done); e.put("size", size);
            if (err != null) e.put("error", err);
            Listener l = listener; if (l != null) l.onProgress(e, fin);
        } catch (Exception ignored) {}
    }

    private void runOne(JSONObject job, JSONObject f) {
        String id = f.optString("id"), name = f.optString("name", "file"), base = job.optString("base");
        long size = f.optLong("size");
        current = name;
        String upId = null;
        long before = doneBytes.get();
        AtomicLong sent = new AtomicLong();
        try {
            JSONObject init = new JSONObject(); init.put("name", name); init.put("size", size); init.put("rel", "");
            JSONObject r = postJson(job, "/api/upload/init", init);
            upId = r.getString("id");
            final String up = upId;
            BlockingQueue<Object[]> q = new ArrayBlockingQueue<>(LANES + 2);
            AtomicReference<Exception> fail = new AtomicReference<>();
            Thread[] lanes = new Thread[LANES];
            final Object END = new Object();
            for (int l = 0; l < LANES; l++) {
                lanes[l] = new Thread(() -> {
                    for (;;) {
                        Object[] c;
                        try { c = q.take(); } catch (InterruptedException ie) { return; }
                        if (c[0] == END) return;
                        if (fail.get() != null) continue; // keep draining so the reader never blocks
                        try { putChunk(job, up, (Long) c[0], (byte[]) c[1], (Integer) c[2], sent, id); }
                        catch (Exception e) { fail.compareAndSet(null, e); }
                    }
                });
                lanes[l].start();
            }
            long lastNote = 0, lastEmit = 0;
            try (InputStream in = getContentResolver().openInputStream(Uri.parse(f.getString("uri")))) {
                if (in == null) throw new Exception("Could Not Open The File");
                long off = 0;
                for (;;) {
                    if (cancelled.contains(id)) throw new Exception("Cancelled");
                    if (fail.get() != null) throw fail.get();
                    byte[] buf = new byte[CHUNK]; int n = 0, k;
                    while (n < CHUNK && (k = in.read(buf, n, CHUNK - n)) > 0) n += k;
                    if (n <= 0) break;
                    q.put(new Object[]{off, buf, n});
                    off += n;
                    long now = System.currentTimeMillis();
                    if (now - lastEmit > 200) { lastEmit = now; emit(id, "active", sent.get(), size, null, false); }
                    if (now - lastNote > 1000) { lastNote = now; updateNote(); }
                    if (n < CHUNK) break;
                }
            } finally {
                for (int l = 0; l < LANES; l++) q.put(new Object[]{END});
                // keep reporting while the last chunks finish
                for (Thread t : lanes) { while (t.isAlive()) { t.join(250); emit(id, "active", sent.get(), size, null, false); } }
            }
            if (fail.get() != null) throw fail.get();
            if (cancelled.contains(id)) throw new Exception("Cancelled");
            JSONObject d = new JSONObject(); d.put("id", upId);
            postJson(job, "/api/upload/done", d);
            emit(id, "done", size, size, null, true);
        } catch (Exception e) {
            boolean c = cancelled.contains(id);
            if (upId != null) { try { JSONObject x = new JSONObject(); x.put("id", upId); postJson(job, "/api/upload/cancel", x); } catch (Exception ignored) {} }
            doneBytes.set(before);
            emit(id, c ? "cancelled" : "failed", sent.get(), size, c ? null : String.valueOf(e.getMessage()), true);
        } finally {
            cancelled.remove(id);
            doneBytes.set(before + size);
            synchronized (this) { active--; }
            updateNote();
            stopIfIdle();
        }
    }

    private void updateNote() {
        long t = Math.max(1, totalBytes.get());
        int pct = (int) Math.min(100, doneBytes.get() * 100 / t);
        int left; synchronized (this) { left = active; }
        nm.notify(NOTE_ID, note(left > 1 ? "Sending " + left + " Files" : "Sending " + current, pct));
    }

    private synchronized void stopIfIdle() {
        if (active > 0) return;
        totalBytes.set(0); doneBytes.set(0);
        if (wake.isHeld()) wake.release();
        if (wifi.isHeld()) wifi.release();
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true);
        stopSelf();
    }

    private HttpURLConnection open(JSONObject job, String path, String method) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(job.getString("base") + path).openConnection();
        c.setRequestMethod(method);
        c.setConnectTimeout(10000); c.setReadTimeout(60000);
        c.setRequestProperty("x-beam-key", job.optString("key"));
        c.setRequestProperty("x-beam-dev", job.optString("dev"));
        c.setUseCaches(false);
        return c;
    }

    private JSONObject postJson(JSONObject job, String path, JSONObject body) throws Exception {
        HttpURLConnection c = open(job, path, "POST");
        byte[] b = body.toString().getBytes("UTF-8");
        c.setDoOutput(true); c.setFixedLengthStreamingMode(b.length);
        c.setRequestProperty("content-type", "application/json");
        try (OutputStream o = c.getOutputStream()) { o.write(b); }
        int code = c.getResponseCode();
        String txt = read(code < 400 ? c.getInputStream() : c.getErrorStream());
        c.disconnect();
        JSONObject j = txt.isEmpty() ? new JSONObject() : new JSONObject(txt);
        if (code >= 400) throw new Exception(j.optString("error", "PC Answered " + code));
        return j;
    }

    private void putChunk(JSONObject job, String up, long off, byte[] buf, int len, AtomicLong sent, String id) throws Exception {
        Exception last = null;
        for (int attempt = 0; attempt < 4; attempt++) {
            long counted = 0;
            try {
                HttpURLConnection c = open(job, "/api/upload/chunk?id=" + URLEncoder.encode(up, "UTF-8") + "&offset=" + off, "PUT");
                c.setDoOutput(true); c.setFixedLengthStreamingMode(len);
                c.setRequestProperty("content-type", "application/octet-stream");
                try (OutputStream o = c.getOutputStream()) {
                    for (int p = 0; p < len; p += 256 << 10) {
                        if (cancelled.contains(id)) throw new Exception("Cancelled");
                        int n = Math.min(256 << 10, len - p);
                        o.write(buf, p, n); sent.addAndGet(n); doneBytes.addAndGet(n); counted += n;
                    }
                }
                int code = c.getResponseCode();
                read(code < 400 ? c.getInputStream() : c.getErrorStream());
                c.disconnect();
                if (code >= 400) throw new Exception("PC Answered " + code);
                return;
            } catch (Exception e) {
                sent.addAndGet(-counted); doneBytes.addAndGet(-counted);
                last = e;
                if ("Cancelled".equals(e.getMessage())) throw e;
                Thread.sleep(800L * (attempt + 1));
            }
        }
        throw last;
    }

    private static String read(InputStream in) throws Exception {
        if (in == null) return "";
        ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] t = new byte[8192]; int n;
        while ((n = in.read(t)) > 0) b.write(t, 0, n);
        in.close();
        return b.toString("UTF-8");
    }
}
