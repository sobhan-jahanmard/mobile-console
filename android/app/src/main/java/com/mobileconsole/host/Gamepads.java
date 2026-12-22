package com.mobileconsole.host;

import android.content.Context;
import android.hardware.input.InputManager;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Gamepads paired with this phone (Bluetooth or USB). Tells the host page about all of them on every change;
 * web/host/gamepads.js turns each one into a player. The buttons have the numbers of the web's "standard" gamepad.
 * iOS has the same in Gamepads.swift. Use it on the main thread; only rumble() may come from another one.
 */
final class Gamepads implements InputManager.InputDeviceListener {
    private static final class Pad {
        InputDevice device;
        Haptics haptics;
        int keys, axes;
        float x, y, u, v;
    }

    private final WebView web;
    private final InputManager input;
    private final Map<Integer, Pad> pads = new LinkedHashMap<>();
    private String told = "";

    Gamepads(Context context, WebView web) {
        this.web = web;
        input = (InputManager) context.getSystemService(Context.INPUT_SERVICE);
        input.registerInputDeviceListener(this, new Handler(Looper.getMainLooper()));
        sync();
    }

    void stop() { input.unregisterInputDeviceListener(this); }

    @Override public void onInputDeviceAdded(int id) { sync(); }
    @Override public void onInputDeviceRemoved(int id) { sync(); }
    @Override public void onInputDeviceChanged(int id) { sync(); }

    private void sync() {
        Map<Integer, Pad> found = new LinkedHashMap<>();
        for (int id : input.getInputDeviceIds()) {
            InputDevice d = input.getInputDevice(id);
            if (!isGamepad(d)) continue;
            Pad p = pads.get(id);
            if (p == null) {
                p = new Pad();
                Log.i("Gamepads", "found " + d.getName());
            }
            p.device = d;
            p.haptics = new Haptics(d.getVibrator());
            found.put(id, p);
        }
        synchronized (pads) {
            pads.clear();
            pads.putAll(found);
        }
        tell(false);
    }

    /** Fingerprint readers and a controller's motion sensors also claim to be gamepads: ask for a stick and buttons. */
    private static boolean isGamepad(InputDevice d) {
        if (d == null || d.isVirtual() || !d.supportsSource(InputDevice.SOURCE_JOYSTICK)) return false;
        boolean stick = d.getMotionRange(MotionEvent.AXIS_X) != null || d.getMotionRange(MotionEvent.AXIS_HAT_X) != null;
        return stick && d.hasKeys(KeyEvent.KEYCODE_BUTTON_A)[0];
    }

    /** true: it was a button of a gamepad, and nobody else should get it (B would also be Android's Back). */
    boolean key(KeyEvent e) {
        Pad p = pads.get(e.getDeviceId());
        int i = p == null ? -1 : index(e.getKeyCode());
        if (i < 0) return false;
        if (e.getAction() == KeyEvent.ACTION_DOWN) p.keys |= 1 << i;
        else if (e.getAction() == KeyEvent.ACTION_UP) p.keys &= ~(1 << i);
        tell(false);
        return true;
    }

    private static int index(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_BUTTON_A: return 0;
            case KeyEvent.KEYCODE_BUTTON_B: return 1;
            case KeyEvent.KEYCODE_BUTTON_X: return 2;
            case KeyEvent.KEYCODE_BUTTON_Y: return 3;
            case KeyEvent.KEYCODE_BUTTON_L1: return 4;
            case KeyEvent.KEYCODE_BUTTON_R1: return 5;
            case KeyEvent.KEYCODE_BUTTON_L2: return 6;
            case KeyEvent.KEYCODE_BUTTON_R2: return 7;
            case KeyEvent.KEYCODE_BUTTON_SELECT: case KeyEvent.KEYCODE_BACK: return 8;
            case KeyEvent.KEYCODE_BUTTON_START: case KeyEvent.KEYCODE_MENU: return 9;
            case KeyEvent.KEYCODE_BUTTON_THUMBL: return 10;
            case KeyEvent.KEYCODE_BUTTON_THUMBR: return 11;
            case KeyEvent.KEYCODE_DPAD_UP: return 12;
            case KeyEvent.KEYCODE_DPAD_DOWN: return 13;
            case KeyEvent.KEYCODE_DPAD_LEFT: return 14;
            case KeyEvent.KEYCODE_DPAD_RIGHT: return 15;
            default: return -1;
        }
    }

    boolean motion(MotionEvent e) {
        Pad p = pads.get(e.getDeviceId());
        if (p == null || !e.isFromSource(InputDevice.SOURCE_JOYSTICK) || e.getAction() != MotionEvent.ACTION_MOVE) return false;
        p.x = e.getAxisValue(MotionEvent.AXIS_X);
        p.y = e.getAxisValue(MotionEvent.AXIS_Y);
        // The right stick: most pads call it Z and RZ, a few RX and RY
        boolean z = p.device.getMotionRange(MotionEvent.AXIS_Z) != null && p.device.getMotionRange(MotionEvent.AXIS_RZ) != null;
        p.u = e.getAxisValue(z ? MotionEvent.AXIS_Z : MotionEvent.AXIS_RX);
        p.v = e.getAxisValue(z ? MotionEvent.AXIS_RZ : MotionEvent.AXIS_RY);
        float hx = e.getAxisValue(MotionEvent.AXIS_HAT_X), hy = e.getAxisValue(MotionEvent.AXIS_HAT_Y);
        float l2 = Math.max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER), e.getAxisValue(MotionEvent.AXIS_BRAKE));
        float r2 = Math.max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER), e.getAxisValue(MotionEvent.AXIS_GAS));
        int b = 0;
        if (l2 > ((p.axes & 1 << 6) != 0 ? 0.2f : 0.4f)) b |= 1 << 6;
        if (r2 > ((p.axes & 1 << 7) != 0 ? 0.2f : 0.4f)) b |= 1 << 7;
        if (hy < -0.5f) b |= 1 << 12;
        if (hy > 0.5f) b |= 1 << 13;
        if (hx < -0.5f) b |= 1 << 14;
        if (hx > 0.5f) b |= 1 << 15;
        p.axes = b;
        tell(false);
        return true;
    }

    /** The app lost the focus, so it will not hear when a button is released. */
    void release() {
        for (Pad p : pads.values()) {
            p.keys = p.axes = 0;
            p.x = p.y = p.u = p.v = 0;
        }
        tell(false);
    }

    /** again: the page was loaded and knows nothing yet. */
    void tell(boolean again) {
        JSONArray list = new JSONArray();
        try {
            for (Map.Entry<Integer, Pad> e : pads.entrySet()) {
                Pad p = e.getValue();
                list.put(new JSONObject().put("id", e.getKey()).put("uid", p.device.getDescriptor()).put("name", p.device.getName())
                        .put("x", step(p.x)).put("y", step(p.y)).put("u", step(p.u)).put("v", step(p.v)).put("b", p.keys | p.axes));
            }
        } catch (JSONException e) {
            return;
        }
        String json = list.toString();
        if (!again && json.equals(told)) return;
        told = json;
        web.evaluateJavascript("window.__gamepads=" + json + ";window.dispatchEvent(new Event('gamepads'))", null);
    }

    /** Tenths are enough for the games, and the small noise of a stick sends nothing. */
    private static double step(float v) { return Math.round(v * 10) / 10.0; }

    void rumble(int id, String pattern) {
        Pad p;
        synchronized (pads) { p = pads.get(id); }
        if (p != null) p.haptics.play(pattern);
    }
}
