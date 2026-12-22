// The game's picture from the host phone (WebRTC), for every page that shows it: a TV, or a guest's phone when
// there is no TV. Also measures it live: time from the host to this screen, and from a button press to this screen.
import { createReceiver, readFrameCode } from './rtc.js';

/**
 * vid: the <video>; send(msg): to the host; clock: shared/clock.js
 * onAudio(stream): the stream has sound (only for TVs); onStop(): the video is gone
 */
export function createVideo({ vid, send, clock, onAudio, onStop }) {
  let rx = null, state = '', lastAsk = Date.now(), rxLine = '';
  const sent = new Map();           // frame number -> {at: when its WebSocket note came, h: made on the host, p: button presses}
  const presses = new Map();        // player number -> last "button → this screen" samples
  let n = 0, sum = 0, max = 0, lags = 0, lagSum = 0, lagMax = 0, shown = 0;

  function play() {
    const p = vid.play();
    if (p && p.catch) p.catch((e) => console.warn('video play', e));
  }
  function close() {
    if (rx) { rx.close(); rx = null; }
    vid.srcObject = null; state = '';
    if (onStop) onStop();
  }
  function onRtc(m) {
    if (m.t === 'rtc-stop') { close(); return; }
    if (m.t === 'rtc-offer') {
      close();
      rx = createReceiver({
        send,
        onTrack(stream, track) {
          if (track && track.kind === 'audio') { if (onAudio) onAudio(stream); return; }
          if (vid.srcObject !== stream) vid.srcObject = stream;
          play();
        },
        onState: (st) => { state = st; },
      });
      window.__rx = rx;             // for debugging
    }
    if (rx) rx.onSignal(m).catch((e) => console.warn('rtc', e));
  }
  // No connection yet: ask for one, at most every 5 seconds
  function ask() {
    if (rx || Date.now() - lastAsk < 5000) return;
    lastAsk = Date.now();
    send({ t: 'rtc-request' });
  }

  // {t:'vf'}: the number of a frame that is on its way in the video
  function onFrame(m) {
    sent.set(m.n, { at: performance.now(), h: m.h, p: m.p });
    if (sent.size > 600) sent.delete(sent.keys().next().value);
  }
  // A frame is on this screen at `at` (this page's clock). f: {h, p}
  function noteShown(f, at) {
    const now = clock.host(at);
    if (now == null || typeof f.h !== 'number') return;
    const v = now - f.h;
    if (v > -50 && v < 3000) { sum += v; n++; max = Math.max(max, v); }
    for (const p of f.p || []) {
      const ms = now - p.at;
      if (!(ms > -50 && ms < 3000)) continue;
      const list = presses.get(p.n) || [];
      list.push(ms);
      if (list.length > 20) list.shift();
      presses.set(p.n, list);
    }
  }
  // Every frame that really gets on the screen: read the code in its bottom-left corner
  function onVideoFrame(now, meta) {
    shown++;
    try {
      const code = readFrameCode(vid);
      const f = code != null && sent.get(code);
      if (f) {
        const lag = now - f.at;
        if (lag > -50 && lag < 2000) { lagSum += lag; lags++; lagMax = Math.max(lagMax, lag); }
        // Earlier frames were skipped: their button presses are first seen in this one
        const all = [];
        for (const [k, x] of sent) {
          if (x.p) all.push(...x.p);
          sent.delete(k);
          if (k === code) break;
        }
        f.p = all;
        noteShown(f, (meta && meta.expectedDisplayTime) || now);
      }
    } catch (e) { /* ignore */ }
    vid.requestVideoFrameCallback(onVideoFrame);
  }
  if ('requestVideoFrameCallback' in HTMLVideoElement.prototype) vid.requestVideoFrameCallback(onVideoFrame);

  async function readStats() {
    if (!rx) { rxLine = ''; return; }
    try {
      const stats = await rx.pc.getStats();
      stats.forEach((r) => {
        if (r.type !== 'inbound-rtp' || r.kind !== 'video') return;
        const jb = r.jitterBufferEmittedCount ? Math.round(1000 * r.jitterBufferDelay / r.jitterBufferEmittedCount) : '?';
        const codec = r.codecId && stats.get(r.codecId) ? stats.get(r.codecId).mimeType.replace('video/', '') : '';
        rxLine = `${codec} ${r.frameWidth || 0}x${r.frameHeight || 0} ${Math.round(r.framesPerSecond || 0)}fps ` +
          `dec:${r.decoderImplementation || '?'} jb:${jb}ms lost:${r.packetsLost || 0} drop:${r.framesDropped || 0}`;
      });
    } catch (e) { /* ignore */ }
  }

  // Call it once a second: the numbers of the last second, then counts from zero.
  // playing: also tell the host how late the video is (it lowers the frame rate when that grows)
  let last = { avg: null, peak: null };
  function second(playing) {
    readStats();
    if (n) last = { avg: Math.round(sum / n), peak: Math.round(max) };
    const lag = lags ? Math.round(lagSum / lags) : null;
    if (playing && lag != null) send({ t: 'lag', ms: lag });
    const out = { ...last, fps: shown, lag, lagMax: Math.round(lagMax) };
    n = sum = max = lags = lagSum = lagMax = shown = 0;
    return out;
  }

  return {
    onRtc, onFrame, ask, play, close, noteShown, second, presses,
    count() { shown++; },           // a page that draws the game itself (wired.js)
    get line() { return rxLine + ' · ' + (state || 'no video'); },
  };
}
