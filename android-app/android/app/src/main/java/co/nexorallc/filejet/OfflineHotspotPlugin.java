package co.nexorallc.filejet;

import android.Manifest;
import android.content.Context;
import android.net.wifi.SoftApConfiguration;
import android.net.wifi.WifiConfiguration;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.util.Collections;

/**
 * Offline Mode: starts a private Wi-Fi hotspot (Android "local-only hotspot") so a PC can join
 * and FILEJET can move files with no internet and no router.
 */
@CapacitorPlugin(
    name = "OfflineHotspot",
    permissions = {
        @Permission(alias = "location", strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }),
        @Permission(alias = "nearby", strings = { "android.permission.NEARBY_WIFI_DEVICES" })
    }
)
public class OfflineHotspotPlugin extends Plugin {
    private WifiManager.LocalOnlyHotspotReservation reservation;

    private String alias() { return Build.VERSION.SDK_INT >= 33 ? "nearby" : "location"; }

    @PluginMethod
    public void start(PluginCall call) {
        if (Build.VERSION.SDK_INT < 26) { call.reject("Offline Mode needs Android 8 or newer", "UNSUPPORTED"); return; }
        if (getPermissionState(alias()) != PermissionState.GRANTED) { requestPermissionForAlias(alias(), call, "permissionDone"); return; }
        begin(call);
    }

    @PermissionCallback
    private void permissionDone(PluginCall call) {
        if (getPermissionState(alias()) == PermissionState.GRANTED) begin(call);
        else call.reject("PERMISSION denied", "PERMISSION");
    }

    private void begin(final PluginCall call) {
        if (reservation != null) { call.resolve(info(reservation)); return; }
        WifiManager wm = (WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        if (wm == null) { call.reject("Wi-Fi unavailable", "FAILED_2"); return; }
        try {
            wm.startLocalOnlyHotspot(new WifiManager.LocalOnlyHotspotCallback() {
                @Override public void onStarted(WifiManager.LocalOnlyHotspotReservation r) {
                    reservation = r;
                    call.resolve(info(r));
                }
                @Override public void onStopped() {
                    reservation = null;
                    notifyListeners("stopped", new JSObject());
                }
                @Override public void onFailed(int reason) {
                    reservation = null;
                    call.reject("FAILED_" + reason, "FAILED_" + reason);
                }
            }, new Handler(Looper.getMainLooper()));
        } catch (SecurityException e) {
            call.reject("LOCATION " + e.getMessage(), "LOCATION");
        } catch (IllegalStateException e) {
            call.reject("FAILED_3 " + e.getMessage(), "FAILED_3");
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()), "FAILED_2");
        }
    }

    @SuppressWarnings("deprecation")
    private JSObject info(WifiManager.LocalOnlyHotspotReservation r) {
        String ssid = "", pass = "";
        if (Build.VERSION.SDK_INT >= 30) {
            SoftApConfiguration c = r.getSoftApConfiguration();
            if (c != null) {
                if (Build.VERSION.SDK_INT >= 33 && c.getWifiSsid() != null) ssid = c.getWifiSsid().toString();
                else if (c.getSsid() != null) ssid = c.getSsid();
                if (c.getPassphrase() != null) pass = c.getPassphrase();
            }
        } else {
            WifiConfiguration c = r.getWifiConfiguration();
            if (c != null) { ssid = c.SSID == null ? "" : c.SSID; pass = c.preSharedKey == null ? "" : c.preSharedKey; }
        }
        if (ssid.length() > 1 && ssid.startsWith("\"") && ssid.endsWith("\"")) ssid = ssid.substring(1, ssid.length() - 1);
        JSObject o = new JSObject();
        o.put("ssid", ssid);
        o.put("password", pass);
        o.put("ip", hotspotIp());
        return o;
    }

    private String hotspotIp() {
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                String n = ni.getName();
                if (!ni.isUp() || n == null || !(n.startsWith("swlan") || n.startsWith("ap") || n.startsWith("wlan1") || n.startsWith("softap"))) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) if (a instanceof Inet4Address) return a.getHostAddress();
            }
        } catch (Exception ignored) {}
        return "";
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (reservation != null) { try { reservation.close(); } catch (Exception ignored) {} reservation = null; }
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject o = reservation != null ? info(reservation) : new JSObject();
        o.put("active", reservation != null);
        call.resolve(o);
    }

    @Override
    protected void handleOnDestroy() {
        if (reservation != null) { try { reservation.close(); } catch (Exception ignored) {} reservation = null; }
    }
}
