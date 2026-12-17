package com.mobileconsole.host;

import android.content.Context;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;

/**
 * Tells the host page if the cable to the TV carries sound. A monitor without sound gives no HDMI audio output;
 * then the host page plays the game's sound on this phone's speaker instead of the TV page (web/host/host.js).
 * iOS has the same in SoundOutput.swift. Use it on the main thread.
 */
final class SoundOutput extends AudioDeviceCallback {
    private final AudioManager audio;
    private final WebView page;

    SoundOutput(Context context, WebView page) {
        this.page = page;
        audio = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
        audio.registerAudioDeviceCallback(this, new Handler(Looper.getMainLooper()));
    }

    void stop() { audio.unregisterAudioDeviceCallback(this); }

    @Override public void onAudioDevicesAdded(AudioDeviceInfo[] added) { tell(); }
    @Override public void onAudioDevicesRemoved(AudioDeviceInfo[] removed) { tell(); }

    void tell() {
        page.evaluateJavascript("window.__cableSound=" + throughCable()
                + ";window.dispatchEvent(new Event('cablesound'))", null);
    }

    private boolean throughCable() {
        for (AudioDeviceInfo d : audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
            int type = d.getType();
            // USB-C to HDMI and DisplayPort are also "HDMI" here
            if (type == AudioDeviceInfo.TYPE_HDMI || type == AudioDeviceInfo.TYPE_HDMI_ARC
                    || type == AudioDeviceInfo.TYPE_HDMI_EARC) return true;
        }
        return false;
    }
}
