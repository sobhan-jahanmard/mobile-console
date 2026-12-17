package com.mobileconsole.host;

import android.content.Context;
import android.os.VibrationEffect;
import android.os.Vibrator;

import org.json.JSONArray;
import org.json.JSONException;

import java.util.ArrayList;
import java.util.List;

/**
 * Plays the vibration patterns that web/ sends: [[start ms, length ms, strength 0-1, sharpness 0-1], ...].
 * iOS has the same in Haptics.swift. The patterns themselves live in controllers/; kit.js makes the short
 * ones longer for Android motors before they get here.
 */
class Haptics {
    private static final int MAX_MS = 1000;

    private final Vibrator vibrator;

    Haptics(Context context) {
        this((Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE));
    }

    /** Another motor than the phone's: a gamepad (Gamepads.java) */
    Haptics(Vibrator vibrator) {
        this.vibrator = vibrator;
    }

    void play(String json) {
        if (vibrator == null || !vibrator.hasVibrator()) return;
        try {
            JSONArray parts = new JSONArray(json);
            if (parts.length() == 0) return;
            vibrator.vibrate(waveform(parts));
        } catch (JSONException | IllegalArgumentException e) {
            android.util.Log.w("Consolak", "haptic " + json, e);
        }
    }

    /** On and off with strength. Motors without strength control run at full power, so lengths carry the difference. */
    private static VibrationEffect waveform(JSONArray parts) throws JSONException {
        List<long[]> steps = new ArrayList<>();
        int end = 0;
        for (int i = 0; i < parts.length() && end < MAX_MS; i++) {
            JSONArray p = parts.getJSONArray(i);
            int start = Math.max(end, p.getInt(0)), length = Math.max(1, Math.min(MAX_MS, p.getInt(1)));
            if (start > end) steps.add(new long[]{start - end, 0});
            steps.add(new long[]{length, Math.max(1, Math.round(255 * strength(p)))});
            end = start + length;
        }
        long[] timings = new long[steps.size()];
        int[] amplitudes = new int[steps.size()];
        for (int i = 0; i < timings.length; i++) {
            timings[i] = steps.get(i)[0];
            amplitudes[i] = (int) steps.get(i)[1];
        }
        return VibrationEffect.createWaveform(timings, amplitudes, -1);
    }

    private static float strength(JSONArray part) throws JSONException {
        return (float) Math.max(0, Math.min(1, part.getDouble(2)));
    }
}
