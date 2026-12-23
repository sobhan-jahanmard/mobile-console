// Online guest: draws the match from the host's snapshots with the game's own view/audio.
// The host page runs the simulation and sends {t:'snap', s, e}; nothing is streamed as video.

import { RESOLUTIONS } from '/shared/rtc.js';
import { inventory, download } from '/games/duel/packs.js';
import { canvasFor } from '/controllers/columns.js';
import { readViewKey, sameScene, viewKey } from '/shared/labels.js';

const even = (n) => Math.floor(n / 16) * 16;
function pictureSize(res, box) {
  const { w, h } = RESOLUTIONS[res] || RESOLUTIONS['720p'];
  if (box) return canvasFor({ w, h }, box);
  const a = Math.max(innerWidth, innerHeight), b = Math.min(innerWidth, innerHeight);
  const shape = Math.max(w / h, Math.min(2.2, a / b || 2));
  const height = even(Math.sqrt(w * h / shape));
  return { w: even(height * shape), h: height };
}

/** picture(game): the free place between the strips of the pad, or null for the whole screen (controllers/index.js) */
export function createGuestStage(canvasBox, picture = () => null) {
  let view = null, game = null, audio = null, canvas = null;
  let have = '', loading = Promise.resolve();
  const abort = new AbortController();
  let snap = null, last = null, playing = false, audioNew = false, closed = false, manifest = null, wanted = '720p';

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
    wanted = res;
    const { w, h } = pictureSize(res, picture(manifest));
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
    manifest = s.game;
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
    snap = last = m.s;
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

  // The phone was turned or its window changed: the canvas gets the new shape, also while the match is paused
  function resize() {
    if (closed || !view?.setLayout) return;
    const { w, h } = pictureSize(wanted, picture(manifest));
    if (canvas.width === w && canvas.height === h) return;
    view.setLayout({ width: w, height: h, phones: true });
    if (last) view.render(last);
  }

  function destroy() {
    closed = true;
    abort.abort();
    snap = null; playing = false;
    drop();
  }
  return { onState, onSnap, resize, destroy };
}
