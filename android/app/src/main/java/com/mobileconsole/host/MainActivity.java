package com.mobileconsole.host;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

/**
 * Host: runs the local servers (HTTP 8080 + WebSocket 8081) and shows the host page in a WebView.
 * The game list, lobby, game loop and host controller all run in that page (web/host).
 * Until the page reports "ready", a text overlay shows what is going on (server status, load errors),
 * so a problem never looks like just a black screen.
 */
public class MainActivity extends Activity {
    private static final String TAG = "MobileConsole";

    private WebView web;
    private ScrollView diagScroll;
    private TextView diag;
    private final StringBuilder diagLog = new StringBuilder();
    private volatile boolean pageReady = false;
    private ConsoleServer server;
    private ContentStore content;
    private ExternalDisplay externalDisplay;
    private SoundOutput soundOutput;
    private DeviceInfo deviceInfo;
    private Gamepads gamepads;
    private final Microphone microphone = new Microphone(this);
    private WifiManager.WifiLock wifiLock;
    private final Handler main = new Handler(Looper.getMainLooper());
    private long backPressedAt = 0;
    private int loadAttempts = 0;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        // --- layout: WebView + diagnostics text on top
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(14, 16, 32));
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(14, 16, 32));
        // Lower latency: keep the WebView renderer at top priority, and steady CPU/GPU clocks if the phone supports it
        if (Build.VERSION.SDK_INT >= 26) {
            web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        }
        if (Build.VERSION.SDK_INT >= 24) {
            try {
                android.os.PowerManager pm = (android.os.PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null && pm.isSustainedPerformanceModeSupported()) getWindow().setSustainedPerformanceMode(true);
            } catch (Exception ignored) { }
        }
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        diag = new TextView(this);
        diag.setTextColor(Color.rgb(255, 209, 102));
        diag.setTextSize(13);
        diag.setTypeface(android.graphics.Typeface.MONOSPACE);
        diag.setPadding(32, 32, 32, 32);
        diag.setGravity(Gravity.START);
        diagScroll = new ScrollView(this);
        diagScroll.setBackgroundColor(Color.rgb(14, 16, 32));
        diagScroll.addView(diag);
        root.addView(diagScroll, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        hideSystemUi();

        addDiag("Consolak " + appVersion() + " | Android " + Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ")");
        addDiag("WebView: " + webViewVersion());

        // --- servers
        content = new ContentStore(path -> getAssets().open("web/" + path), new java.io.File(getFilesDir(), "content"));
        server = new ConsoleServer(content);
        server.start();
        acquireWifiLock();
        addDiag(server.status());
        externalDisplay = new ExternalDisplay(this, server::httpPort);
        soundOutput = new SoundOutput(this, web);
        deviceInfo = new DeviceInfo(this, web);
        gamepads = new Gamepads(this, web);

        // --- WebView
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        WebView.setWebContentsDebuggingEnabled(true);
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                String line = "console " + m.messageLevel() + ": " + m.message() + " @" + m.sourceId() + ":" + m.lineNumber();
                Log.i(TAG, line);
                if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR) addDiag(line);
                return true;
            }

            @Override
            public void onPermissionRequest(PermissionRequest request) {
                microphone.ask(request);
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) {
                microphone.cancelled(request);
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                addDiag("load error " + error.getErrorCode() + " " + error.getDescription() + " : " + request.getUrl());
                if (request.isForMainFrame() && loadAttempts < 20) {
                    main.postDelayed(MainActivity.this::loadHost, 700);
                }
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse resp) {
                addDiag("HTTP " + resp.getStatusCode() + " : " + request.getUrl());
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                addDiag("page loaded: " + url);
                soundOutput.tell();
                deviceInfo.tell();
                gamepads.tell(true);
            }

            // Android ended the page's process (out of memory): without this the whole app would close. "?recovered" tells the
            // host page to go back to the match it was in (web/host/recover.js). The same as in HostWebView.swift.
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                Log.w(TAG, "page process gone, crashed: " + detail.didCrash());
                getIntent().putExtra("recovered", true);
                recreate();
                return true;
            }
        });
        main.postDelayed(this::loadHost, 200);
    }

    private void loadHost() {
        loadAttempts++;
        if (!server.isRunning()) {
            server.start();
            addDiag(server.status());
        }
        String page = getIntent().getBooleanExtra("recovered", false) ? "/host?recovered" : "/host";
        web.loadUrl("http://127.0.0.1:" + server.httpPort() + page);
    }

    private void addDiag(String line) {
        Log.i(TAG, line);
        main.post(() -> {
            diagLog.append(line).append('\n');
            diag.setText(diagLog);
            if (!pageReady) diagScroll.setVisibility(View.VISIBLE);
        });
    }

    private String appVersion() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "?";
        }
    }

    private String webViewVersion() {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                PackageInfo p = WebView.getCurrentWebViewPackage();
                if (p != null) return p.packageName + " " + p.versionName;
            }
        } catch (Exception ignored) {
        }
        return "unknown";
    }

    /** Puts Wi-Fi in low-latency mode (Android 10+); only active while the app is in front. */
    private void acquireWifiLock() {
        try {
            WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            int mode = Build.VERSION.SDK_INT >= 29
                    ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY
                    : WifiManager.WIFI_MODE_FULL_HIGH_PERF;
            wifiLock = wm.createWifiLock(mode, "mobileconsole:host");
            wifiLock.acquire();
        } catch (Exception e) {
            addDiag("wifi lock: " + e);
        }
    }

    @SuppressWarnings("deprecation")
    private void hideSystemUi() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
        else gamepads.release();
    }

    // Gamepads first: the WebView would scroll or move its focus with them
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        return gamepads.key(e) || super.dispatchKeyEvent(e);
    }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent e) {
        return gamepads.motion(e) || super.dispatchGenericMotionEvent(e);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        microphone.answered(code, results);
    }

    @Override
    protected void onStart() {
        super.onStart();
        externalDisplay.start();
    }

    @Override
    protected void onStop() {
        externalDisplay.stop();
        super.onStop();
    }

    @Override
    protected void onResume() {
        super.onResume();
        hideSystemUi();
        if (!server.isRunning()) {
            server.start();
            addDiag(server.status());
        }
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        long now = System.currentTimeMillis();
        if (now - backPressedAt < 2000) {
            super.onBackPressed();
        } else {
            backPressedAt = now;
            Toast.makeText(this, "برای خروج دوباره بزن", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onDestroy() {
        if (wifiLock != null && wifiLock.isHeld()) wifiLock.release();
        server.stop();
        soundOutput.stop();
        deviceInfo.stop();
        gamepads.stop();
        web.destroy();
        super.onDestroy();
    }

    /** Bridge for the page: window.AndroidBridge.haptic(pattern) / ready() / log(msg) */
    private class Bridge {
        private final Haptics haptics = new Haptics(MainActivity.this);

        @JavascriptInterface
        public void haptic(String pattern) {
            haptics.play(pattern);
        }

        /** The same pattern on a gamepad; id from window.__gamepads */
        @JavascriptInterface
        public void rumble(int id, String pattern) {
            gamepads.rumble(id, pattern);
        }

        /** The phone's share sheet with this text: an invitation with the friend code */
        @JavascriptInterface
        public void share(String text) {
            android.content.Intent send = new android.content.Intent(android.content.Intent.ACTION_SEND)
                    .setType("text/plain").putExtra(android.content.Intent.EXTRA_TEXT, text);
            main.post(() -> startActivity(android.content.Intent.createChooser(send, null)));
        }

        /** Updates of the pages: what the page wants done, as JSON (ContentStore.command) */
        @JavascriptInterface
        public void content(String json) {
            content.command(json);
        }

        @JavascriptInterface
        public void ready() {
            pageReady = true;
            main.post(() -> diagScroll.setVisibility(View.GONE));
        }

        /** Battery temperature in °C (to watch phone heating while streaming) */
        @JavascriptInterface
        public float batteryTemp() {
            android.content.Intent i = registerReceiver(null, new android.content.IntentFilter(android.content.Intent.ACTION_BATTERY_CHANGED));
            if (i == null) return -1f;
            return i.getIntExtra(android.os.BatteryManager.EXTRA_TEMPERATURE, -10) / 10f;
        }

        @JavascriptInterface
        public void log(String msg) {
            addDiag("page: " + msg);
        }
    }
}
