// The ad behind the fighters: a banner that two others hold (holders.js), a part of its own and not a piece of the arena. Two things come from the
// server before every match (web/shared/ads.js): the banner or billboard (a model) and what it shows (a picture or a film). Without an answer it is
// the banner of this app with Consolak's own picture, so there is always something to see.
//
// A billboard is any .glb with a flat mesh called `screen` (UVs from 0 to 1) that shows the ad; the rest is drawn as it is. With the points
// `pole_l` and `pole_r` it is a banner: somebody stands at each, and `screen` and `hem` are cloth that moves. The arena only says
// where on its floor it stands (`x`, `z`) and how wide the screen is (`w`). It is inside the arena, a step behind the fighters: what they call up
// (horse, throne, standard) needs the first metre, and no camera ever goes past z = -1.
import { writeVertices } from './buffers.js';
import { radialTexture } from './fire.js';
import { createHolder } from './holders.js';

const DIR = '/games/duel/assets/billboards/';
export const SPOTS = {
  temple: { x: 0, z: 1.75, w: 2.24 },
  persepolis: { x: 0, z: 1.75, w: 2.24 },
  alamut: { x: 0, z: 1.75, w: 2.24 },
};
export const HOUSE = {
  board: { id: 'banner', model: DIR + 'banner.glb' },
  ad: (lang) => ({ id: 'consolak-' + lang, kind: 'image', src: `${DIR}consolak-${lang}.webp` }),
};
const GLOW = 0.8, FILM = 1 / 31, PATIENCE = 8000, LARGEST = 2048;

const inTime = (promise, what) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error(what + ' took too long')), PATIENCE))]);

/** scene, B: Babylon · spot: one of SPOTS · floor: { reflect(meshes), unreflect(meshes) } of the arena */
export function createBillboard(scene, B, { spot, floor, lang = 'fa' }) {
  const home = HOUSE.ad(lang === 'en' ? 'en' : 'fa');
  let board = null, ad = null, wanted = '', job = Promise.resolve(), turn = 0, closed = false, drawn = 0, light = 1;
  const people = [null, null];      // who holds the left and the right pole

  // Soft shadows: the light of the arena is baked without all this
  const dark = new B.StandardMaterial('billboardShade', scene);
  dark.diffuseTexture = radialTexture(B, scene, 'billboardShade', 128, [[0, [0, 0, 0, 0.8]], [0.45, [0, 0, 0, 0.45]], [1, [0, 0, 0, 0]]]);
  dark.useAlphaFromDiffuseTexture = true; dark.disableLighting = true; dark.emissiveColor = dark.specularColor = B.Color3.Black();
  const shades = [0, 1, 2].map((i) => { const m = B.MeshBuilder.CreateGround('billboardShade' + i, { width: 1, height: 1 }, scene); m.material = dark; m.isPickable = false; m.position.y = 0.025; m.setEnabled(false); return m; });
  function shade(i, x, z, w, d) { shades[i].position.x = x; shades[i].position.z = z; shades[i].scaling.set(w, 1, d); shades[i].setEnabled(w > 0); }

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
    const poles = ['pole_l', 'pole_r'].map((n) => res.transformNodes.find((t) => t.name === n)), cloth = poles[0] && poles[1] ? meshes.filter((m) => m.name === 'screen' || m.name === 'hem').map(weave) : [];
    const lamps = [...new Set(meshes.map((m) => m.material))].filter((m) => m !== mat && m.emissiveColor?.toLuminance() > 0).map((m) => ({ m, color: m.emissiveColor.clone() }));
    return { model, holder, meshes, screen, mat, lamps, cloth, poles: cloth.length ? poles : null, dispose, shape: (b.x - a.x) / (b.y - a.y), from: [(a.x + b.x) / 2, foot, a.z], size: spot.w / (b.x - a.x) };
  }
  // ---------------------------------------------------------------- the cloth: tied to the poles at both sides, free above and below
  function weave(mesh) {
    const uv = mesh.getVerticesData('uv'), rest = mesh.getVerticesData('position'), position = Float32Array.from(rest), color = new Float32Array(rest.length / 3 * 4).fill(1);
    mesh.setVerticesData('position', position, true); mesh.setVerticesData('color', color, true, 4);
    if (mesh.material) mesh.material.backFaceCulling = false;
    // glTF counts v from above
    return { mesh, uv, rest, position, color };
  }
  function wave({ mesh, uv, rest, position, color }, T) {
    for (let i = 0, p = 0, c = 0; i < uv.length; i += 2, p += 3, c += 4) {
      const u = Math.min(1, Math.max(0, uv[i])), low = Math.min(1.1, Math.max(0, uv[i + 1])), free = Math.sin(Math.PI * u), a = u * 9 - T * 2.1 + low * 1.3, b = u * 16 + T * 1.5 - low * 2.2;
      const air = 0.6 + 0.4 * Math.sin(T * 0.7), k = (0.35 + 0.65 * free) * (free > 0 ? 1 : 0);
      position[p + 2] = rest[p + 2] + k * (0.030 * air * Math.sin(a) + 0.010 * Math.sin(b)) + 0.05 * free * low * Math.sin(T * 0.9);
      position[p + 1] = rest[p + 1] - 0.035 * free;                      // it hangs through between the poles
      const lit = 1 + k * (0.13 * air * Math.cos(a) + 0.07 * Math.cos(b)); color[c] = color[c + 1] = color[c + 2] = lit;
    }
    writeVertices(mesh, { position, color });
  }

  // ---------------------------------------------------------------- who holds it
  async function staff(ids, me) {
    for (const i of [0, 1]) {
      const id = board.poles ? ids[i] : undefined;
      if (people[i]?.id === id) continue;
      if (people[i]) { floor.unreflect(people[i].solid); people[i].dispose(); people[i] = null; shade(i + 1, 0, 0, 0, 0); }      // first: a phone has no room for both
      if (!id) continue;
      const at = board.poles[i].getAbsolutePosition(), man = await inTime(createHolder({ B, scene, id, side: i, pole: { x: at.x, z: at.z } }), id).catch((e) => { console.warn('holder', e.message); return null; });
      if (closed || me !== turn) { man?.dispose(); return; }
      if (!man) continue;
      people[i] = man; floor.reflect(man.solid); man.show();
      shade(i + 1, man.x, man.z, 1.25 * man.size, 0.8 * man.size);
    }
  }
  function place({ holder, meshes, from, size, poles }) {
    holder.scaling.setAll(size);
    holder.position.set(spot.x - from[0] * size, -from[1] * size, spot.z - from[2] * size);
    holder.computeWorldMatrix(true);
    for (const m of meshes) { m.computeWorldMatrix(true); m.freezeWorldMatrix(); }      // it stands still
    for (const p of poles || []) p.computeWorldMatrix(true);
    shade(0, spot.x, spot.z + 0.1, spot.w * 1.45, poles ? 0 : 1.5);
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
  async function change(item, holders, me) {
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
    if (next === board) return staff(holders, me);
    board?.dispose(); board = next;
    place(board);
    // Its shaders first, or it would appear piece by piece
    await Promise.all(next.meshes.map((m) => m.material.forceCompilationAsync(m).catch(() => {})));
    await staff(holders, me);
    if (closed || board !== next) return;
    floor.reflect(next.meshes);
    next.holder.setEnabled(true);
  }

  return {
    /** item: { board: { id, model }, ad: { id, kind, src, poster } } of web/shared/ads.js, or null for Consolak's own ·
     *  holders: the ids of two fighters. Ready when it can be seen */
    show(item, holders = []) {
      const key = JSON.stringify([item || null, holders]);
      if (key === wanted || closed) return job;
      wanted = key;
      const me = ++turn;
      return (job = job.then(() => (me === turn ? change(item, holders, me) : null)));
    },
    /** light: 1, or less while the arena goes dark for a finisher · focus: x of the fight */
    update(now, k, focus = 0) {
      drawn = performance.now();
      if (!board || !ad) return;
      light = 0.35 + 0.65 * k;
      ad.texture.level = GLOW * light;
      for (const { m, color } of board.lamps) color.scaleToRef(light, m.emissiveColor);
      for (const c of board.cloth) wave(c, now);
      for (const p of people) p?.update(now, focus);
      ad.update?.(now);
    },
    get state() { return { board: board?.model, shown: ad?.texture.name, video: ad?.video || null, screen: board?.screen, holders: people.map((p) => p?.id) }; },
    dispose() { closed = true; ad?.dispose(); ad = null; },      // the meshes go with the scene
  };
}
