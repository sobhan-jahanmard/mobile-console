// The billboard behind the fighters: a part of its own, like a fighter, and not a piece of the arena. Two things come from the server before
// every match (web/shared/ads.js): which billboard stands there (a model) and what it shows (a picture or a film). Without an answer it is
// the one of this app with Consolak's own picture, so there is always something to see.
//
// A billboard is any .glb with a flat mesh called `screen` (UVs from 0 to 1) that shows the ad; the rest is drawn as it is. The arena only says
// where on its floor it stands (`x`, `z`) and how wide the screen is (`w`). It is inside the arena, a step behind the fighters: what they call up
// (horse, throne, standard) needs the first metre, and no camera ever goes past z = -1.
import { radialTexture } from './fire.js';

const DIR = '/games/duel/assets/billboards/';
export const SPOTS = {
  temple: { x: 0, z: 1.8, w: 2.4 },
  persepolis: { x: 0, z: 1.8, w: 2.4 },
  alamut: { x: 0, z: 1.8, w: 2.4 },
};
export const HOUSE = {
  board: { id: 'neon', model: DIR + 'neon.glb' },
  ad: (lang) => ({ id: 'consolak-' + lang, kind: 'image', src: `${DIR}consolak-${lang}.webp` }),
};
const GLOW = 0.8, FILM = 1 / 31, PATIENCE = 8000, LARGEST = 2048;

const inTime = (promise, what) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error(what + ' took too long')), PATIENCE))]);

/** scene, B: Babylon · spot: one of SPOTS · floor: { reflect(meshes), unreflect(meshes) } of the arena */
export function createBillboard(scene, B, { spot, floor, lang = 'fa' }) {
  const home = HOUSE.ad(lang === 'en' ? 'en' : 'fa');
  let board = null, ad = null, wanted = '', job = Promise.resolve(), turn = 0, closed = false, drawn = 0, light = 1;

  // Its soft shadow: the light of the arena is baked without it
  const shade = B.MeshBuilder.CreateGround('billboardShade', { width: spot.w * 1.45, height: 1.5 }, scene), dark = new B.StandardMaterial('billboardShade', scene);
  dark.diffuseTexture = radialTexture(B, scene, 'billboardShade', 128, [[0, [0, 0, 0, 0.8]], [0.45, [0, 0, 0, 0.45]], [1, [0, 0, 0, 0]]]);
  dark.useAlphaFromDiffuseTexture = true; dark.disableLighting = true; dark.emissiveColor = dark.specularColor = B.Color3.Black();
  shade.material = dark; shade.isPickable = false; shade.position.set(spot.x, 0.025, spot.z + 0.1); shade.setEnabled(false);

  // ---------------------------------------------------------------- the model
  async function build({ model }) {
    const answer = await inTime(fetch(model), model);
    if (!answer.ok) throw new Error(model + ' ' + answer.status);
    const res = await B.SceneLoader.ImportMeshAsync('', '', new Uint8Array(await answer.arrayBuffer()), scene, undefined, '.glb');
    const holder = new B.TransformNode('billboard', scene), root = res.meshes[0];
    // As in the arenas: Blender X → x, up → y, depth → z
    root.rotationQuaternion = B.Quaternion.Identity(); root.scaling.set(1, 1, -1); root.parent = holder;
    holder.setEnabled(false);
    const meshes = res.meshes.filter((m) => m.getTotalVertices() > 0), screen = meshes.find((m) => m.name === 'screen');
    const dispose = () => { floor.unreflect(meshes); holder.dispose(false, true); };
    let foot = Infinity;
    if (!screen) { dispose(); throw new Error(model + ' has no screen'); }
    for (const m of meshes) { m.isPickable = false; m.computeWorldMatrix(true); foot = Math.min(foot, m.getBoundingInfo().boundingBox.minimumWorld.y); }
    const { minimumWorld: a, maximumWorld: b } = screen.getBoundingInfo().boundingBox;
    const mat = new B.StandardMaterial('billboardScreen', scene);
    mat.disableLighting = true; mat.fogEnabled = false; mat.diffuseColor = B.Color3.Black(); mat.specularColor = B.Color3.Black();
    screen.material?.dispose(); screen.material = mat;
    const lamps = [...new Set(meshes.map((m) => m.material))].filter((m) => m !== mat && m.emissiveColor?.toLuminance() > 0).map((m) => ({ m, color: m.emissiveColor.clone() }));
    return { model, holder, meshes, screen, mat, lamps, dispose, shape: (b.x - a.x) / (b.y - a.y), from: [(a.x + b.x) / 2, foot, a.z], size: spot.w / (b.x - a.x) };
  }
  function place({ holder, meshes, from, size }) {
    holder.scaling.setAll(size);
    holder.position.set(spot.x - from[0] * size, -from[1] * size, spot.z - from[2] * size);
    holder.computeWorldMatrix(true);
    for (const m of meshes) { m.computeWorldMatrix(true); m.freezeWorldMatrix(); }      // it stands still
  }

  // ---------------------------------------------------------------- what it shows: { texture, width, height, update?, dispose }
  const picture = (src) => inTime(new Promise((yes, no) => {
    const texture = new B.Texture(src, scene, false, false, B.Texture.TRILINEAR_SAMPLINGMODE, () => {
      const { width, height } = texture.getSize();
      // A picture too large would cost the phone its memory
      if (Math.max(width, height) > LARGEST) { texture.dispose(); no(new Error(`${src} is ${width}×${height}`)); } else yes({ texture, width, height, dispose: () => texture.dispose() });
    }, (message) => { texture.dispose(); no(new Error(message || src)); });
  }), src);
  // Always silent: the sound belongs to the fight. It needs no element on the page
  async function film(src) {
    const v = document.createElement('video');
    v.crossOrigin = 'anonymous'; v.muted = v.defaultMuted = v.loop = v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
    const end = () => { v.pause(); v.removeAttribute('src'); v.load(); };
    try {
      await inTime(new Promise((yes, no) => { v.onloadeddata = yes; v.onerror = () => no(new Error(v.error?.message || src)); v.src = src; }), src);
      if (Math.max(v.videoWidth, v.videoHeight) > LARGEST) throw new Error(`${src} is ${v.videoWidth}×${v.videoHeight}`);
      await inTime(v.play(), src);             // refused by an iPhone that saves power
    } catch (e) { end(); throw e; }
    const texture = new B.VideoTexture('ad', v, scene, true, false, B.Texture.TRILINEAR_SAMPLINGMODE, { autoPlay: false, autoUpdateTexture: false, loop: true, muted: true });
    texture.updateTexture(true);
    let at = -1, last = 0;
    // The match is paused or over: nobody draws, so the film waits as well
    const watch = setInterval(() => { if (!v.paused && performance.now() - drawn > 700) v.pause(); }, 500);
    return {
      texture, width: v.videoWidth, height: v.videoHeight, video: v,
      update(now) {
        if (v.paused) v.play().catch(() => {});
        // Every new picture is sent to the GPU: 30 a second are enough
        if (v.currentTime === at || v.readyState < 2 || now - last < FILM && now >= last) return;
        at = v.currentTime; last = now;
        texture.updateTexture(true);
      },
      dispose() { clearInterval(watch); texture.dispose(); end(); },
    };
  }
  async function load(a) {
    if (a.kind !== 'video') return picture(a.src);
    try { return await film(a.src); } catch (e) { if (!a.poster) throw e; console.warn('billboard film', e.message); return picture(a.poster); }
  }

  // ---------------------------------------------------------------- change it
  async function change(item, me) {
    const model = item?.board || HOUSE.board, stale = () => closed || me !== turn;
    let next = null, shows = null;
    try {
      next = board?.model === model.model ? board : await build(model).catch((e) => { console.warn('billboard', e.message); return board?.model === HOUSE.board.model ? board : build(HOUSE.board); });
      if (!stale()) shows = await load(item?.ad || home).catch((e) => { console.warn('billboard ad', e.message); return load(home); });
    } catch (e) { console.warn('billboard', e.message); }
    if (stale() || !next || !shows) { shows?.dispose(); if (next && next !== board) next.dispose(); return; }
    // The ad fills the screen; what sticks out on two sides is cut off
    const { texture, width, height } = shows, k = width / height / next.shape;
    texture.wrapU = texture.wrapV = B.Texture.CLAMP_ADDRESSMODE; texture.anisotropicFilteringLevel = 4;
    texture.uScale = Math.min(1, 1 / k); texture.vScale = Math.min(1, k);
    texture.uOffset = (1 - texture.uScale) / 2; texture.vOffset = (1 - texture.vScale) / 2;
    texture.level = GLOW * light;
    const old = ad;
    next.mat.emissiveTexture = texture; ad = shows;
    old?.dispose();
    if (next === board) return;
    board?.dispose(); board = next;
    place(board);
    // Its shaders first, or it would appear piece by piece
    await Promise.all(next.meshes.map((m) => m.material.forceCompilationAsync(m).catch(() => {})));
    if (board !== next) return;
    floor.reflect(next.meshes);
    next.holder.setEnabled(true); shade.setEnabled(true);
  }

  return {
    /** item: { board: { id, model }, ad: { id, kind, src, poster } } of web/shared/ads.js, or null for Consolak's own. Ready when it can be seen */
    show(item) {
      const key = JSON.stringify(item || null);
      if (key === wanted || closed) return job;
      wanted = key;
      const me = ++turn;
      return (job = job.then(() => (me === turn ? change(item, me) : null)));
    },
    /** light: 1, or less while the arena goes dark for a finisher */
    update(now, k) {
      drawn = performance.now();
      if (!board || !ad) return;
      light = 0.35 + 0.65 * k;
      ad.texture.level = GLOW * light;
      for (const { m, color } of board.lamps) color.scaleToRef(light, m.emissiveColor);
      ad.update?.(now);
    },
    get state() { return { board: board?.model, shown: ad?.texture.name, video: ad?.video || null, screen: board?.screen }; },
    dispose() { closed = true; ad?.dispose(); ad = null; },      // the meshes go with the scene
  };
}
