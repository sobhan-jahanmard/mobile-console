// A screen on a cable (HDMI / USB-C): the host app itself opens /tv?wired on that display, on the same phone.
// No video is encoded or sent. The host page sends every game state ({t:'snap'}), and this page draws it and
// plays the sound here, with the game's own view.js. The host page then builds no picture at all.
// If the cable carries no sound (state.cableSound), the host page plays it on the phone's speaker instead.
import { RESOLUTIONS } from '/shared/rtc.js';
import { readViewKey, sameScene, viewKey } from '../shared/labels.js';

const WARMUP_SECS = 6;

/**
 * canvasBox: where the game's canvas goes
 * send(msg): to the host; onReady(bool): the game can be drawn now; onShown({h, p}): a new state was just drawn
 */
export function createWired({ canvasBox, send, onReady, onShown }) {
  let view = null, audio = null, canvas = null;
  let game = null, cableSound = true, audioNew = false;    // game: the loaded view.js
  let have = '', want = '', failed = '', busy = false;     // '<game id>.<resolution>'
  let snap = null, meta = null, playing = false, phase = -1;
  let billboard, holders;                                           // state.billboard: what the billboard of the arena shows
  let dev = false;

  // ---------- The game's picture and sound ----------
  function drop() {
    onReady(false);
    have = '';
    if (view) { try { view.destroy(); } catch (e) { /* ignore */ } view = null; }
    game = null;
    syncAudio();
    if (canvas) { canvas.remove(); canvas = null; }
  }
  function syncAudio() {
    const on = cableSound && !!(game && game.createAudio);
    if (on === !!audio) return;
    if (!on) { audio.destroy(); audio = null; return; }
    try { audio = game.createAudio({ monitor: true }); audioNew = true; } catch (e) { console.warn('audio', e); }
  }
  async function build(key) {
    const { id, res, options } = readViewKey(key);
    const { w, h } = RESOLUTIONS[res];
    const mod = await import(`/games/${id}/view.js`);
    if (mod.preload) await mod.preload(options);
    if (view?.changeFighters && sameScene(key, have)) {
      onReady(false);
      snap = meta = null;
      await Promise.race([view.changeFighters(options.fighters), new Promise((r) => setTimeout(r, 20000))]);
      return;
    }
    drop();
    canvas = document.createElement('canvas');
    canvasBox.append(canvas);
    view = mod.createView(canvas, { width: w, height: h, ...options });
    if (billboard !== undefined) view.setBillboard?.(billboard, holders);
    if (view.ready) await Promise.race([view.ready, new Promise((r) => setTimeout(r, 20000))]);
    game = mod;
    syncAudio();
  }
  async function load() {
    if (busy) return;
    busy = true;
    while (want !== have && want !== failed) {
      const key = want;
      try {
        await build(key);
        have = key;
      } catch (e) {
        console.error('wired view', e);
        drop();
        failed = key;
      }
    }
    busy = false;
    onReady(have !== '');
    report();
  }
  // Sent again with every state, so a host page that was reloaded learns it too
  const report = () => send({ t: 'view', key: busy ? '' : have, failed });

  function onState(s) {
    dev = s.dev === true;
    if (s.phase !== phase) { phase = s.phase; failed = ''; }    // a new screen is a new try
    playing = s.tv && s.screen === 'game';
    billboard = s.billboard; holders = s.holders;
    if (billboard !== undefined) view?.setBillboard?.(billboard, holders);
    if (s.tv && s.game && ['loading', 'game', 'paused'].includes(s.screen)) { want = viewKey(s); load(); }
    cableSound = s.tv && s.cableSound !== false;
    syncAudio();
    if (audio) {
      if (s.screen === 'results') audio.stopMusic(1);
      else if (!['game', 'paused'].includes(s.screen)) audio.stopMusic(0);
      audio.setPaused(s.screen === 'paused');
    }
    report();
  }

  function onSnap(m) {
    snap = m.s;
    // If two states arrive before the next refresh, the button presses of both belong to the frame that shows them
    meta = { h: m.h, p: [...(meta && meta.p || []), ...(m.p || [])] };
    if (!audio) return;
    audio.setPaused(false);
    if (audioNew) { audioNew = false; audio.join(m.s); }
    if (m.e) audio.events(m.e);
  }

  function hostGone() {
    playing = false; snap = meta = null;
    if (audio) audio.stopMusic(0.2);
  }

  // ---------- Drawing, and quality that follows the phone's speed ----------
  let frames = 0, renderMs = 0, secs = 0, slow = 0, good = 0, wait = 30, raisedAt = 0;
  const gaps = [];           // time between screen refreshes, measured before the first match
  let last = 0, hz = 60;
  function onFrame(now) {
    requestAnimationFrame(onFrame);
    if (last && gaps.length < 90) {
      gaps.push(now - last);
      // Some adapters only give 30 Hz; that must not count as a slow phone
      if (gaps.length === 90) hz = Math.min(60, 1000 / [...gaps].sort((a, b) => a - b)[22]);
    }
    last = now;
    // Keep the desktop host ticking even when its tab is behind this one.
    // Send before checking snap, otherwise a stalled host can never restart.
    if (dev && playing && !document.hidden) send({ t: 'displayFrame' });
    if (!snap || !playing || !have || !view) return;
    const t = performance.now();
    view.render(snap);
    renderMs += performance.now() - t;
    frames++;
    const m = meta;
    snap = meta = null;
    onShown(m);
  }
  requestAnimationFrame(onFrame);

  setInterval(() => {
    const shown = frames, avg = frames ? renderMs / frames : 0;
    frames = 0; renderMs = 0;
    if (!playing || !have || !shown) { secs = slow = good = 0; raisedAt = 0; return; }
    if (++secs <= WARMUP_SECS || !view.lowerQuality) return;
    if (shown < hz * 0.85) {
      good = 0;
      if (++slow < 3) return;
      slow = 0;
      // It was raised a moment ago and the phone could not keep up: try again later than last time
      if (raisedAt && secs - raisedAt < 20) wait = Math.min(wait * 2, 240);
      raisedAt = 0;
      if (view.lowerQuality()) console.log(`wired quality -> ${view.quality()} (${shown} fps)`);
    } else {
      slow = 0;
      if (++good < wait || avg > (1000 / hz) * 0.35) return;
      good = 0;
      if (view.raiseQuality()) { raisedAt = secs; console.log(`wired quality -> ${view.quality()} (recovered)`); }
    }
  }, 1000);

  // iPhone: the game's sound must not depend on the ring/silent switch
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older iOS */ }

  return { onState, onSnap, hostGone, get ready() { return have !== ''; } };
}
