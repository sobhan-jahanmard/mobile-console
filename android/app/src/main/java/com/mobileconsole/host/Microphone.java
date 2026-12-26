package com.mobileconsole.host;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.webkit.PermissionRequest;

/**
 * The microphone for voice chat in an online match (web/host/voice.js). The page asks when a player turns it on; the first
 * time Android then asks the player. Only the app's own page gets it, and nothing but the microphone.
 * iOS has the same in HostWebView.swift. Use it on the main thread.
 */
final class Microphone {
    private static final int CODE = 7;
    private final Activity activity;
    private PermissionRequest waiting;

    Microphone(Activity activity) {
        this.activity = activity;
    }

    void ask(PermissionRequest request) {
        boolean sound = false;
        for (String what : request.getResources()) sound |= PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(what);
        if (!sound || !"127.0.0.1".equals(request.getOrigin().getHost())) {
            request.deny();
            return;
        }
        if (activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            allow(request);
            return;
        }
        if (waiting != null) waiting.deny();
        waiting = request;
        activity.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, CODE);
    }

    /** The player answered */
    void answered(int code, int[] results) {
        if (code != CODE || waiting == null) return;
        PermissionRequest request = waiting;
        waiting = null;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) allow(request);
        else request.deny();
    }

    /** The page no longer waits for it */
    void cancelled(PermissionRequest request) {
        if (request.equals(waiting)) waiting = null;
    }

    private static void allow(PermissionRequest request) {
        request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
    }
}
