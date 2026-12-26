package com.mobileconsole.host;

import android.app.ActivityManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.PowerManager;
import android.webkit.WebView;

import org.json.JSONObject;

/**
 * Tells the host page what phone this is, how much memory it has, and if it is hot or saving power right now, so the
 * page can recommend a picture quality (web/host/hardware.js). It goes to this phone's own page only, never over the
 * network. iOS has the same in DeviceInfo.swift. Use it on the main thread.
 */
final class DeviceInfo extends BroadcastReceiver {
    private final Context context;
    private final WebView page;
    private final PowerManager power;
    private Object heat;      // PowerManager.OnThermalStatusChangedListener, Android 10 and up

    DeviceInfo(Context context, WebView page) {
        this.context = context;
        this.page = page;
        power = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        context.registerReceiver(this, new IntentFilter(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED));
        if (Build.VERSION.SDK_INT >= 29) {
            PowerManager.OnThermalStatusChangedListener l = status -> page.post(this::tell);
            power.addThermalStatusListener(l);
            heat = l;
        }
    }

    void stop() {
        context.unregisterReceiver(this);
        if (Build.VERSION.SDK_INT >= 29) power.removeThermalStatusListener((PowerManager.OnThermalStatusChangedListener) heat);
    }

    @Override public void onReceive(Context c, Intent intent) { tell(); }

    void tell() {
        try {
            ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo();
            ((ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(m);
            JSONObject d = new JSONObject();
            d.put("model", Build.MANUFACTURER + " " + Build.MODEL);
            d.put("chip", Build.VERSION.SDK_INT >= 31 ? Build.SOC_MODEL : "");
            d.put("memory", m.totalMem / 1048576);
            d.put("hot", Build.VERSION.SDK_INT >= 29 && power.getCurrentThermalStatus() >= PowerManager.THERMAL_STATUS_SEVERE);
            d.put("saver", power.isPowerSaveMode());
            // This app can ask for the microphone (Microphone.java)
            d.put("mic", context.getPackageManager().hasSystemFeature(PackageManager.FEATURE_MICROPHONE));
            page.evaluateJavascript("window.__device=" + d + ";window.dispatchEvent(new Event('device'))", null);
        } catch (Exception ignored) {
            // The page then goes by its own measurement
        }
    }
}
