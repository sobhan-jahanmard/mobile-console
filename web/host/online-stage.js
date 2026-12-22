// Online guest: draws the match from the host's snapshots with the game's own view/audio.
// The host page runs the simulation and sends {t:'snap', s, e}; nothing is streamed as video.

import { RESOLUTIONS } from '/shared/rtc.js';
import { inventory, download } from '/games/duel/packs.js';
import { readViewKey, sameScene, viewKey } from '/shared/labels.js';

const even = (n) => Math.floor(n / 16) * 16;
function pictureSize(res) {
  const { w, h } = RESOLUTIONS[res] || RESOLUTIONS['720p'];
  const a = Math.max(innerWidth, innerHeight), b = Math.min(innerWidth, innerHeight);
  const shape = Math.max(w / h, Math.min(2.2, a / b || 2));
  const height = even(Math.sqrt(w * h / shape));
  return { w: even(height * shape), h: height };
}

export function createGuestStage(canvasBox) {
  let view = null, game = null, audio = null, canvas = null;
  let have = '', loading = Promise.resolve();
  const abort = new AbortController();
  let snap = null, playing = false, audioNew = false, closed = false;

  function drop() {
    have = '';
    if (view) { try { view.destroy(); } catch (e) { /* ignore */ } view = null; }
    game = null;
    if (audio) { try { audio.destroy(); } catch (e) { /* ignore */ } audio = null; }
    if (canvas) { canvas.remove(); canvas = null; }
  }
  function syncAudio() {
    const on = !!(game && game.createAudio);
    if (on === !!audio) return;
    if (!on) { if (audio) { audio.destroy(); audio = null; } return; }
    try { audio = game.createAudio({ monitor: true }); audioNew = true; }
    catch (e) { console.warn('online audio', e); audio = null; }
  }
  async function build(key) {
    const { id, res, options } = readViewKey(key);
    const mod = await import(`/games/${id}/view.js`);
    if (closed) return;
    if (mod.preload) await mod.preload(options);
    if (closed) return;
    if (view?.changeFighters && sameScene(key, have)) {
      await Promise.race([view.changeFighters(options.fighters), new Promise((r) => setTimeout(r, 20000))]);
      return;
    }
    drop();
    canvas = document.createElement('canvas');
    const { w, h } = pictureSize(res);
    canvas.width = w; canvas.height = h;
    canvasBox.append(canvas);
    view = mod.createView(canvas, { width: w, height: h, phones: true, ...options });
    if (view.ready) await Promise.race([view.ready, new Promise((r) => setTimeout(r, 20000))]);
    if (closed) { drop(); return; }
    game = mod;
    syncAudio();
  }
  async function prepare(s) {
    // Use this installation's pack inventory, including optional fighters and arenas.
    const packs = await inventory();
    const selected = s.players.filter(p => p.side !== null).map(p => s.game.characters[p.character]?.pack);
    const arena = s.game.arenas.find(a => a.id === s.arena)?.pack;
    for (const id of new Set([...selected, arena])) {
      if (closed) return;
      if (id && !packs[id]?.installed) await download(id, s.dev, abort.signal, () => {});
    }
    if (closed) return;
    const key = viewKey({ ...s, packs: await inventory() });
    if (have !== key && !closed) {
      await build(key);
      have = key;
    }
  }

  async function onState(s) {
    if (closed) return;
    playing = s.screen === 'game';
    if (s.screen === 'loading') {
      snap = null;
      loading = loading.then(() => prepare(s));
      await loading;
    }
    if (audio) {
      if (s.screen === 'results') audio.stopMusic(1);
      else if (!['game', 'paused'].includes(s.screen)) audio.stopMusic(0);
      audio.setPaused(s.screen === 'paused');
    }
  }
  function onSnap(m) {
    if (closed) return;
    snap = m.s;
    if (!audio) return;
    audio.setPaused(false);
    if (audioNew) { audioNew = false; audio.join(m.s); }
    if (m.e) audio.events(m.e);
  }

  function frame() {
    if (closed) return;
    requestAnimationFrame(frame);
    if (!snap || !playing || !have || !view) return;
    const s = snap;
    snap = null;
    view.render(s);
  }
  requestAnimationFrame(frame);

  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older iOS */ }

  function destroy() {
    closed = true;
    abort.abort();
    snap = null; playing = false;
    drop();
  }
  return { onState, onSnap, destroy };
}
