package co.nexorallc.filejet;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.OpenableColumns;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONObject;

/** Native phone-to-PC sending: pick files with the system picker, upload them in UploadService. */
@CapacitorPlugin(name = "NativeSend")
public class NativeSendPlugin extends Plugin {

    @Override
    public void load() {
        UploadService.listener = (e, fin) -> {
            try { notifyListeners("progress", JSObject.fromJSONObject(e), fin); } catch (Exception ignored) {}
        };
    }

    @PluginMethod
    public void pick(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getActivity() != null
            && getContext().checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            try { getActivity().requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 4712); } catch (Exception ignored) {}
        }
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        if (call.getBoolean("media", false)) { i.setType("*/*"); i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/*", "video/*"}); }
        else i.setType("*/*");
        startActivityForResult(call, i, "picked");
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult result) {
        JSObject r = new JSObject(); JSArray arr = new JSArray();
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            Intent d = result.getData(); List<Uri> uris = new ArrayList<>();
            ClipData cd = d.getClipData();
            if (cd != null) for (int k = 0; k < cd.getItemCount(); k++) uris.add(cd.getItemAt(k).getUri());
            else if (d.getData() != null) uris.add(d.getData());
            for (Uri u : uris) {
                try { getContext().getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (Exception ignored) {}
                String name = "file"; long size = -1;
                try (Cursor c = getContext().getContentResolver().query(u, null, null, null, null)) {
                    if (c != null && c.moveToFirst()) {
                        int ni = c.getColumnIndex(OpenableColumns.DISPLAY_NAME), si = c.getColumnIndex(OpenableColumns.SIZE);
                        if (ni >= 0 && !c.isNull(ni)) name = c.getString(ni);
                        if (si >= 0 && !c.isNull(si)) size = c.getLong(si);
                    }
                } catch (Exception ignored) {}
                JSObject f = new JSObject();
                f.put("uri", u.toString()); f.put("name", name); f.put("size", size);
                arr.put(f);
            }
        }
        r.put("files", arr);
        call.resolve(r);
    }

    @PluginMethod
    public void send(PluginCall call) {
        try {
            JSONObject job = new JSONObject();
            job.put("base", call.getString("base")); job.put("key", call.getString("key", "")); job.put("dev", call.getString("dev", ""));
            JSONArray files = call.getArray("files");
            for (int k = 0; k < files.length(); k++) { JSONObject f = files.getJSONObject(k); if (!f.has("id")) f.put("id", UUID.randomUUID().toString()); }
            job.put("files", files);
            Intent svc = new Intent(getContext(), UploadService.class);
            svc.putExtra("job", job.toString());
            if (Build.VERSION.SDK_INT >= 26) getContext().startForegroundService(svc); else getContext().startService(svc);
            call.resolve();
        } catch (Exception e) { call.reject(String.valueOf(e.getMessage())); }
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        String id = call.getString("id");
        if (id != null) UploadService.cancelled.add(id);
        call.resolve();
    }
}
