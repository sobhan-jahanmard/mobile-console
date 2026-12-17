package com.mobileconsole.host;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.Presentation;
import android.content.Context;
import android.graphics.Color;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Display;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * A TV or monitor connected to this phone with a cable (USB-C / HDMI). Android would only mirror the pad there;
 * instead this opens the TV page on it, from the app's own server. That page (web/tv/wired.js) draws the game
 * itself, so nothing is encoded or sent over Wi-Fi. A cast screen is the same kind of display and works too.
 * iOS has the same in ExternalDisplay.swift. Use it on the main thread.
 */
final class ExternalDisplay implements DisplayManager.DisplayListener {
    static final String PAGE = "/tv?wired";
    private static final String TAG = "ExternalDisplay";

    interface Port { int get(); }

    private final Activity activity;
    private final Port httpPort;
    private final DisplayManager displays;
    private final Handler main = new Handler(Looper.getMainLooper());
    private boolean started = false;
    private Presentation shown;
    private WebView web;

    ExternalDisplay(Activity activity, Port httpPort) {
        this.activity = activity;
        this.httpPort = httpPort;
        displays = (DisplayManager) activity.getSystemService(Context.DISPLAY_SERVICE);
    }

    /** The app is on screen: use a display that is already connected, and watch for changes. */
    void start() {
        if (started || displays == null) return;
        started = true;
        displays.registerDisplayListener(this, main);
        sync();
    }

    /** The app left the screen: Android mirrors the phone again. The page leaves the relay, so the match pauses. */
    void stop() {
        if (!started) return;
        started = false;
        displays.unregisterDisplayListener(this);
        hide();
    }

    @Override public void onDisplayAdded(int id) { sync(); }
    @Override public void onDisplayRemoved(int id) { sync(); }
    @Override public void onDisplayChanged(int id) { if (shown == null) sync(); }

    private void sync() {
        if (!started) return;
        Display[] found = displays.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION);
        if (shown != null) {
            for (Display d : found) if (d.getDisplayId() == shown.getDisplay().getDisplayId()) return;
            hide();
        }
        if (found.length > 0) show(found[0]);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void show(Display display) {
        Presentation p = new Presentation(activity, display, android.R.style.Theme_Material_NoActionBar_Fullscreen);
        Window w = p.getWindow();
        if (w != null) {
            // The phone keeps the focus: Back and keyboards belong to the pad, not to the TV
            w.addFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            preferSmoothMode(w, display);
        }
        p.setCancelable(false);

        WebView view = new WebView(p.getContext());
        view.setBackgroundColor(Color.BLACK);
        if (Build.VERSION.SDK_INT >= 26) view.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        WebSettings s = view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        view.setWebViewClient(new WebViewClient() {
            @Override
            public void onReceivedError(WebView v, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) main.postDelayed(() -> { if (web == v) load(); }, 700);
            }
        });
        p.setContentView(view, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        // Android closes it by itself when the cable is pulled, or when the display's size changes: then open a new one
        p.setOnDismissListener(d -> {
            if (shown != p) return;
            release();
            main.post(this::sync);
        });
        try {
            p.show();
        } catch (WindowManager.InvalidDisplayException e) {
            Log.w(TAG, "the display is gone", e);
            view.destroy();
            return;
        }
        shown = p;
        web = view;
        Log.i(TAG, "showing on " + display.getName() + " " + display.getMode());
        load();
    }

    private void load() {
        web.loadUrl("http://127.0.0.1:" + httpPort.get() + PAGE);
    }

    private void hide() {
        Presentation p = shown;
        if (p == null) return;
        release();
        p.dismiss();
    }

    private void release() {
        WebView old = web;
        shown = null;
        web = null;
        if (old == null) return;
        if (old.getParent() instanceof ViewGroup) ((ViewGroup) old.getParent()).removeView(old);
        old.destroy();
    }

    /** Some adapters start at 24 or 30 Hz although the same size also works at 60. */
    private static void preferSmoothMode(Window w, Display display) {
        Display.Mode now = display.getMode();
        if (now.getRefreshRate() >= 50) return;
        Display.Mode best = null;
        for (Display.Mode m : display.getSupportedModes()) {
            if (m.getPhysicalWidth() != now.getPhysicalWidth() || m.getPhysicalHeight() != now.getPhysicalHeight()) continue;
            if (m.getRefreshRate() < 50 || m.getRefreshRate() > 61) continue;
            if (best == null || m.getRefreshRate() > best.getRefreshRate()) best = m;
        }
        if (best == null) return;
        WindowManager.LayoutParams lp = w.getAttributes();
        lp.preferredDisplayModeId = best.getModeId();
        w.setAttributes(lp);
    }
}
