// Arash the archer: green cloth and gold, a golden bow in his left hand and a quiver on his back. Real arrows, and a gold
// energy like Rostam's, that does all that Zahhak's red one does (redlight.js, fistlight.js): round both fists, behind every blow and every shot, bursting where he
// hits. The string, the arrow on it and the arrows in the air are placed here every frame.
// Look: the owner's concept sheet. Model: art/arash/make.sh · moves: art/moves11/arash.py
import { ownTable } from './moves.js';
import { GETUP, PROJ, moveData } from './sim.js';
import { createMane } from './mane.js';
import { createFistlight } from './fistlight.js';
import { writeVertices } from './buffers.js';
import { clamp, defineKind, lerp, smooth, withParents } from './rig.js';

const DIR = '/games/duel/assets/arash/', PI = Math.PI;
const HALF = 0.66, LONG = 0.80, REST = -0.176;       // grip to the tip of a limb · nock to the point of an arrow · the string at rest (art/arash/arms.py)

export async function loadArash() {
  const [glb, cloth] = await Promise.all(['arash.glb', 'arash2.jpg'].map(async (f) => {
    const r = await fetch(DIR + f);
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return r.arrayBuffer();
  }));
  return { glb, cloth };
}

// reach: how far the body goes; the bow slides through his hand when the rival is nearer than its tip
const limb = (names, reach = 0.85) => Object.fromEntries(names.split(' ').map((n) => [n, { clip: 'ar_' + n, reach }]));
const ATK = ownTable('ar_', 'cross kick shin stepkick stepEnd heel akick sweep wakeLow dashkick', {
  ...limb('jab jab2 cjab round lowkick limb limb2 crossEnd snare crack crackEnd hook upper apunch abow wakeRise'),
  // He runs (clip `run`) in these frames: L1 until he has them, the quick step until the bow comes up
  ult: { clip: 'ar_ult', run: [8, 46] }, swift: { clip: 'ar_swift', reach: 0.85, run: [6, 19] },
  dashatk: { clip: 'ar_dashatk', reach: 0.62 }, riposte: { clip: 'ar_riposte', reach: 0.55 },
  ...Object.fromEntries('nock arrow skyshot lowshot dawn rain leapshot stoop'.split(' ').map((n) => [n, { clip: 'ar_' + n, mute: true, reach: 0.4 }])),
  throw: { clip: 'ar_grab', map: (m) => [[0, 0], [m.s, 8], [m.s + m.a, 11], [m.s + m.a + m.r, 0]] },
});

// When the hand has the arrow, when it lies on the string and when it is gone, in frames of the clip (art/moves11/arash.py)
const quick = (s) => [[Math.round(s * 0.26), Math.round(s * 0.52), s]], S = (mv) => moveData('arash', mv).s;
const SHOTS = {
  ar_arrow: quick(S('arrow')), ar_skyshot: quick(S('skyshot')), ar_lowshot: quick(S('lowshot')), ar_rain: quick(S('rain')), ar_dawn: [[8, 15, 40]], ar_leapshot: [[7, 12, 19]],
  ar_stoop: [[3, 6, 9], [10, 13, 16]], ar_nock: [[5, 9, 15]], ar_border: [[47, 62, 128]],
};
const TUG = { ar_intro: [22, 43], ar_riposte: [10, S('riposte')], ar_grab: [60, 112] };      // the string without an arrow: he only tries it, or an arm, or the ankles of the rival, lie on it
// An arrow in the fist like a dagger, point down: [from, to] in frames of the clip
const FIST = { ar_cross: [4, S('cross') + 14], ar_run: [0, 99], ar_swift: [2, S('swift') + 18], ar_ult: [4, 60] };
const DRAWN = 62, AWAY = 128, BURST = 135, WALL = 4.55;      // L1 (roster/arash.js, scene): on the string · gone · on the rival · the end of the arena
// What carries the light in a blow: a hand, or the end of the bow (b)
const HANDS = { jab: 'b', cjab: 'b', apunch: 'b', jab2: 'b', cross: 'r', round: 'b', lowkick: 'b', riposte: 'b', limb: 'b', limb2: 'b', crossEnd: 'b', snare: 'b', crack: 'b', crackEnd: 'b', hook: 'b', upper: 'b', abow: 'b', wakeRise: 'b', dashatk: 'b', swift: 'b' };
const STRONG = new Set(['round', 'riposte', 'crossEnd', 'crack', 'crackEnd', 'hook', 'upper', 'abow', 'wakeRise', 'swift', 'dashatk']);
const RISING = new Set(['hook', 'upper', 'crackEnd', 'wakeRise']);

// He tucks his legs in, rolls back over one shoulder and is up on one knee
function pose(s, cin) {
  if (s.st !== 'getup' || cin) return null;
  const e = (a, b) => smooth((s.t - a) / (b - a)), t = s.t;
  return { id: 'ar_jump', f: t < 17 ? 28 : 49 + 15 * clamp((t - 17) / (GETUP - 17), 0, 1), b: 4, yaw: s.pn ? PI * (1 - e(8, 20)) : 0, pitch: s.pn ? -90 * (1 - e(4, 17)) : 90 + 270 * e(3, 18), rise: 0.30 * Math.sin(PI * clamp((t - 3) / 15, 0, 1)) };
}

export const arashKind = (light, earth, fire) => defineKind('arash', {
  body: 'ArashBody', edge: 0.4, drape: { f: 0.14, b: 0.10, thigh: 0.115, lift: 1.3 }, atk: ATK, pose, own: 'ar_', idle: 'ar_idle', intro: 'ar_intro', win: 'ar_win',
  throwing: 'ar_grab', thrown: 'ar_held', airTime: 50,
  look: (body) => archerLook(body, light, earth, fire),
});

const LOCKS = ['b', 'l', 'r'].map((n) => ({ bones: [1, 2, 3].map((i) => `hair_${n}_${i}`), stiff: [0.13, 0.05], fall: 0.4, damp: 0.91 }));
const BODY = [['spine_02', 'neck_01', 0.15], ['upperarm_l', 'upperarm_r', 0.10], ['neck_01', 'head', 0.08]];

/** The string: from tip to tip over one point, a strip turned to the camera. It trembles after a shot. */
function createString(B, scene) {
  const P = new Float32Array(18), idx = [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4], mesh = new B.Mesh('arash string', scene), mat = new B.StandardMaterial('arashString', scene);
  mesh.setVerticesData('position', P, true); mesh.setVerticesData('normal', new Float32Array(18).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0))); mesh.setIndices(idx);
  Object.assign(mat, { disableLighting: true, backFaceCulling: false }); mat.emissiveColor = new B.Color3(0.42, 0.36, 0.26);
  Object.assign(mesh, { material: mat, isPickable: false, alwaysSelectAsActiveMesh: true, doNotSyncBoundingInfo: true });
  return {
    mesh,
    draw(a, m, b, eye, gold) {
      const list = [a, m, b], w = 0.0035 + 0.004 * gold;
      mat.emissiveColor.set(0.42 + 0.88 * gold, 0.36 + 0.34 * gold, 0.26 - 0.16 * gold);
      for (let i = 0; i < 3; i++) {
        const p = list[i], q = list[Math.max(0, i - 1)], r = list[Math.min(2, i + 1)], tx = r.x - q.x, ty = r.y - q.y, tz = r.z - q.z, ex = eye.x - p.x, ey = eye.y - p.y, ez = eye.z - p.z;
        let nx = ty * ez - tz * ey, ny = tz * ex - tx * ez, nz = tx * ey - ty * ex; const l = w / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
        P[i * 6] = p.x + nx; P[i * 6 + 1] = p.y + ny; P[i * 6 + 2] = p.z + nz; P[i * 6 + 3] = p.x - nx; P[i * 6 + 4] = p.y - ny; P[i * 6 + 5] = p.z - nz;
      }
      writeVertices(mesh, { position: P });
    },
  };
}

function archerLook({ B, scene, N, outer }, light, earth, fire) {
  const mane = createMane(B, N, LOCKS, BODY), bow = N.A_Bow, shaft = N.A_Arrow, space = bow.parent;
  const nodes = withParents(N, ['grip_l', 'grip_r', 'lowerarm_l', 'lowerarm_r', 'middle_01_l', 'middle_01_r', 'hand_l', 'hand_r', 'upperarm_l', 'upperarm_r', 'pelvis', 'spine_03', 'ball_l', 'ball_r']), string = createString(B, scene), { arms, follow, fist, wake, pillar } = createFistlight(N, light), end = { past: [] };
  for (const n of [bow, shaft]) n.rotationQuaternion ??= B.Quaternion.Identity();
  // Arrows on their way or stuck in the floor: copies that share the mesh of the one in his hand
  const source = shaft.getChildMeshes().filter((m) => m.getTotalVertices() > 0);
  const pool = Array.from({ length: 9 }, (_, i) => {
    const node = new B.TransformNode('arash shot ' + i, scene); node.rotationQuaternion = B.Quaternion.Identity(); node.scaling.set(1, 1, -1);
    const meshes = source.map((m) => { const c = m.clone('arash shot ' + i, node); Object.assign(c, { isPickable: false, alwaysSelectAsActiveMesh: true, doNotSyncBoundingInfo: true, renderOverlay: false }); c.position.setAll(0); c.rotationQuaternion = B.Quaternion.Identity(); c.scaling.setAll(1); return c; });
    node.setEnabled(false); return { node, meshes };
  });

  const v3 = () => new B.Vector3(), inv = new B.Matrix(), g = v3(), d = v3(), x = v3(), z = v3(), q = v3(), pinch = v3(), mid = v3(), top = v3(), low = v3(), grip = v3(), aim = v3(), kept = new B.Vector3(0, 1, 0), at = v3(), look = v3(), tip = { x: 0, y: 0, z: 0, dx: 1, dy: 0 }, UP = B.Axis.Y, OUT = B.Axis.X, GILT = new B.Color3(1, 0.62, 0.12);
  let held = 1, slid = 0, last = '', fresh = true, walked = [0, 0], shaken = 99, gold = 0, shots = [], stuck = [], before = [], off = {}, heat = 1, seen = 0, blast = null, gilded = [];

  /** Turns a node of the model so that its Y looks along `up` and its X along `out`, at `p` (world, the model may be mirrored) */
  function place(node, p, up, out) {
    B.Vector3.TransformCoordinatesToRef(p, inv, node.position); B.Vector3.TransformNormalToRef(up, inv, d); B.Vector3.TransformNormalToRef(out, inv, x); x.normalize();
    d.subtractInPlace(z.copyFrom(x).scaleInPlace(B.Vector3.Dot(d, x))); if (d.lengthSquared() < 1e-9) { d.set(-x.y, x.x, 0.01); d.subtractInPlace(z.copyFrom(x).scaleInPlace(B.Vector3.Dot(d, x))); } d.normalize();
    B.Vector3.CrossToRef(x, d, z); B.Quaternion.RotationQuaternionFromAxisToRef(x, d, z, node.rotationQuaternion); node.computeWorldMatrix(true);
  }
  function hold(own, dt, f, most) {
    held = clamp(held + (own ? 0.2 : -0.16) * dt, 0, 1); if (fresh) held = own ? 1 : 0;
    N.grip_l.getWorldMatrix().getTranslationToRef(g);
    const a = N.upperarm_l.getAbsolutePosition(), b = N.upperarm_r.getAbsolutePosition(), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, k = smooth(held), up = at, out = look;
    B.Vector3.TransformNormalToRef(UP, N.grip_l.getWorldMatrix(), up); up.normalize(); B.Vector3.TransformNormalToRef(OUT, N.grip_l.getWorldMatrix(), out); out.normalize();
    // The clips he shares with the others know nothing of the bow: there it leans out over his left side, away from the body
    if (k < 1) { q.set((a.x - b.x) / l * 0.55 + f * 0.25, 0.75, (a.z - b.z) / l * 0.55).normalize(); up.scaleInPlace(k); up.addInPlaceFromFloats(q.x * (1 - k), q.y * (1 - k), q.z * (1 - k)); if (up.lengthSquared() < 0.01) up.copyFrom(q); up.normalize(); }
    const lag = fresh || k >= 1 ? 1 : 1 - Math.pow(0.6, dt); kept.x += (up.x - kept.x) * lag; kept.y += (up.y - kept.y) * lag; kept.z += (up.z - kept.z) * lag; kept.normalize(); up.copyFrom(kept);
    // no limb goes into the floor
    const room = clamp((g.y - 0.04) / HALF, 0, 0.99), want = clamp(up.y, -room, room);
    if (Math.abs(up.y) > room) { const h = Math.hypot(up.x, up.z), r = Math.sqrt(1 - want * want) / (h || 1); if (h < 1e-3) up.set(f * Math.sqrt(1 - want * want), want, 0); else up.set(up.x * r, want, up.z * r); }
    // a rival nearer than the limb that strikes: the bow slides back through the hand
    const front = up.x * f, dx = Math.abs(front), end = front > 0 ? HALF : -HALF, over = (g.x + up.x * end - most) * f, side = Math.abs(g.z + up.z * end);
    const goal = most === null ? 0 : clamp(over / Math.max(dx, 0.3), 0, 0.42) * smooth((dx - 0.35) / 0.3) * smooth((0.75 - side) / 0.35) * Math.sign(front);
    slid = fresh ? goal : lerp(slid, goal, 1 - Math.pow(0.45, dt)); g.x -= up.x * slid; g.y -= up.y * slid; g.z -= up.z * slid;
    space.getWorldMatrix().invertToRef(inv);
    grip.copyFrom(g); aim.copyFrom(out); aim.subtractInPlace(q.copyFrom(up).scaleInPlace(B.Vector3.Dot(aim, up))); if (aim.lengthSquared() < 1e-4) aim.set(f, 0, 0); aim.normalize();
    place(bow, grip, up, aim);
    for (const n of ['bow_top', 'bow_low']) N[n].computeWorldMatrix(true);
    top.copyFrom(N.bow_top.getAbsolutePosition()); low.copyFrom(N.bow_low.getAbsolutePosition());
    fresh = false;
  }
  /** One arrow of the pool with its nock at p, looking along (dx, dy, dz) */
  function lay(i, px, py, pz, dx, dy, dz, size = 1) {
    const s = pool[i]; if (!s) return; s.node.setEnabled(true); s.node.position.set(px, py, pz); s.node.scaling.set(size, size, -size);
    d.set(dx, dy, dz).normalize(); x.set(-d.y, d.x, 0); if (x.lengthSquared() < 1e-6) x.set(1, 0, 0); x.normalize(); B.Vector3.CrossToRef(d, x, z);
    B.Quaternion.RotationQuaternionFromAxisToRef(d, x, z, s.node.rotationQuaternion);
  }
  const part = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  /** Arrows full of light: k 0…1 */
  function gild(meshes, k) { for (const m of meshes) { m.renderOverlay = true; m.overlayColor = GILT; m.overlayAlpha = 0.75 * k; gilded.push(m); } }
  /** Light that winds round an arrow and streams back from it. o: { x, y, z, dx, dy } of its point */
  function stream(o, n, long, wide, power, T, seed, spot = 1) {
    const bx = -o.dy, by = o.dx;
    for (let i = 0; i < n; i++) light.silk((u, q) => { const b = 1 - u, w = i * 6.283 / n + b * 4 + T * 9, r = wide * (0.25 + 1.2 * b), c = Math.cos(w) * r; q[0] = o.x - o.dx * long * b + bx * c; q[1] = o.y - o.dy * long * b + by * c; q[2] = o.z + Math.sin(w) * r; }, (u) => (0.03 + wide * 0.8) * (0.4 + 0.6 * u), power, i + seed, { fine: 1.8 });
    light.glow(o.x, o.y, o.z - 0.05, 0.10 + wide * 1.3, power * 0.5 * spot);
  }
  /** Rings of light that close round the drawn arrow, k 0…1 */
  function gather(p, f, k, T, size) {
    for (let i = 0; i < 6 && k > 0.03; i++) light.silk((u, q) => { const c = (T * 1.6 + i / 6) % 1, r = size * (1 - c) + 0.05, w = i * 1.05 + u * 3.6 + T * 5; q[0] = p.x - f * 0.35 + f * 0.75 * c; q[1] = p.y + Math.sin(w) * r; q[2] = p.z + Math.cos(w) * r; }, (u) => 0.10 * Math.sin(PI * u), k * Math.sin(PI * ((T * 1.6 + i / 6) % 1)) * 1.2, i + 50, { fine: 1.6 });
  }
  /** An arrow only for the eye: v metres a frame, for `life` frames */
  const loose = (dx, dy, v, life, light = 0, dz = 0) => shots.push({ x: grip.x, y: grip.y, z: grip.z, dx, dy, dz, v, life, light, t: 0 });

  return {
    meshes: [string.mesh, ...pool.flatMap((s) => s.meshes)],
    update({ s, opp, rival, dist, clip, hidden, frozen, dtFrames, index, pr }) {
      for (const p of pool) p.node.setEnabled(false);
      for (const m of gilded) m.renderOverlay = false; gilded.length = 0;
      if (hidden) { string.mesh.setEnabled(false); shaft.setEnabled(false); return; }
      mane.update(dtFrames / 60, frozen); string.mesh.setEnabled(true);
      for (const n of nodes) n.computeWorldMatrix(true);
      const id = clip?.id || '', scene_ = id === 'ar_border', own = id.startsWith('ar_') && id !== 'ar_held' && id !== 'ar_prey' && s.st !== 'getup', f = s.f, m = s.st === 'atk' ? moveData(s.ch, s.mv) : null, T = clip?.f ?? 0, t = scene_ || s.st === 'throwing' ? Math.floor(T + 1e-6) : s.t;
      const near = opp && m?.reach && !m.throw && opp.st !== 'down' && opp.st !== 'ko' && Math.abs(opp.y - s.y) < 1.4 && t > m.s * 0.4 && dist > 0 && dist < 2.0 ? opp.x - f * 0.12 : null;
      hold(own, frozen ? 0 : dtFrames, f, near);

      // ---- string and arrow
      N.grip_r.getWorldMatrix().getTranslationToRef(pinch);
      const shot = own && (SHOTS[id] || []).find((c) => T >= c[0] && T < c[2]), tug = own && TUG[id] && T >= TUG[id][0] && T < TUG[id][1];
      const ready = shot ? smooth((T - shot[1] + 2) / 2) : tug ? smooth((T - TUG[id][0]) / 3) : 0, heavy = shot && (id === 'ar_dawn' || scene_), drawn = tug && id === 'ar_grab';
      gold = lerp(gold, heavy ? smooth((T - shot[1]) / (scene_ ? 50 : 22)) : drawn ? smooth((T - 72) / 34) : 0, 1 - Math.pow(heavy || drawn ? 0.8 : 0.55, dtFrames));
      mid.copyFrom(top).addInPlace(low).scaleInPlace(0.5);
      if (ready > 0) { mid.x = lerp(mid.x, pinch.x, ready); mid.y = lerp(mid.y, pinch.y, ready); mid.z = lerp(mid.z, pinch.z, ready); shaken = 0; }
      else { shaken += dtFrames; const w = 0.05 * Math.exp(-shaken * 0.28) * Math.cos(shaken * 2.1); mid.addInPlace(q.copyFrom(aim).scaleInPlace(w)); }
      string.draw(top, mid, low, scene.activeCamera.globalPosition, gold);
      const dagger = own && !shot && FIST[id] && T >= FIST[id][0] && T < FIST[id][1];
      shaft.setEnabled(!!shot || !!dagger);
      if (dagger) {
        B.Vector3.TransformNormalToRef(UP, N.grip_r.getWorldMatrix(), look); look.normalize().scaleInPlace(-1);
        q.copyFrom(pinch).addInPlace(at.copyFrom(look).scaleInPlace(-LONG * 0.52)); at.set(-look.y, look.x, 0.02); place(shaft, q, at, look);
        tip.x = pinch.x + look.x * LONG * 0.48; tip.y = pinch.y + look.y * LONG * 0.48; tip.z = pinch.z + look.z * LONG * 0.48; tip.dx = look.x; tip.dy = look.y;
        if (!frozen) stream(tip, 3, 0.45, 0.025, s.mv === 'cross' ? 0.75 : 0.35, light.time, 40);
      }
      if (shot) {
        const w = smooth((T - shot[0] - 1) / Math.max(1, shot[1] - shot[0] - 1)), p = w >= 1 ? mid : pinch;
        look.copyFrom(grip).addInPlaceFromFloats(0, 0.025, 0).subtractInPlace(p); if (look.lengthSquared() < 0.01) look.copyFrom(aim); look.normalize();
        look.scaleInPlace(w); look.addInPlaceFromFloats(-f * 0.25 * (1 - w), -(1 - w), 0); look.normalize(); at.set(-look.y, look.x, 0.02);
        place(shaft, p, at, look);
        tip.x = p.x + look.x * LONG; tip.y = p.y + look.y * LONG; tip.z = p.z; tip.dx = look.x; tip.dy = look.y;
        if (scene_) {      // three at once: a fan on the string, each with its own light
          const lx = look.x, ly = look.y, lz = look.z, px = p.x, py = p.y, pz = p.z;
          gild(source, gold);
          for (const j of [-1, 1]) { const a = j * (0.035 + 0.055 * w), dx = lx - a * ly, dy = ly + a * lx, dz = lz + j * 0.02, y = py + j * 0.012; lay(pool.length - (j > 0 ? 1 : 2), px, y, pz, dx, dy, dz); gild(pool[pool.length - (j > 0 ? 1 : 2)].meshes, gold); if (w > 0.6 && !frozen) stream({ x: px + dx * LONG, y: y + dy * LONG, z: pz + dz * LONG, dx, dy }, 2 + Math.round(gold), 0.8, 0.018, 0.45 * w + 0.55 * gold, light.time, 46 + j * 5, 0.4); }
        }
        if (w > 0.6 && !frozen) { scene_ ? stream(tip, 3, 0.8, 0.018, 0.45 * w + 0.55 * gold, light.time, 40, 0.4) : stream(tip, gold > 0.1 ? 6 : 3, 0.7, 0.03 + 0.05 * gold, 0.45 * w + 1.1 * gold, light.time, 40); if (gold > 0.05) { gather(grip, f, gold, light.time, scene_ ? 0.85 : 0.6); fire?.lamp(1, tip.x, tip.y, tip.z - 0.3, (scene_ ? 2.6 : 5) * gold, 'gold'); } }
      }

      // ---- R1: the light closes round the drawn string, and behind the rival who flies off it
      if (drawn && !frozen && gold > 0.05) { gather(grip, f, gold, light.time, 0.75); fire?.lamp(1, grip.x, grip.y, grip.z - 0.4, 6 * gold, 'gold'); }
      if (id === 'ar_grab' && s.st === 'throwing' && T >= 112 && T < 150 && rival?.pelvis) {
        const p = rival.pelvis.getAbsolutePosition(), k = smooth((T - 111) / 3) * (1 - smooth((T - 131) / 14));
        Object.assign(tip, { x: p.x + f * 0.5, y: p.y, z: p.z, dx: f, dy: 0 }); if (k > 0.02) { stream(tip, 10, clamp((p.x - grip.x) * f + 0.6, 0.6, 2.8), 0.26, 1.35 * k, light.time, 60); fire?.lamp(1, p.x, p.y, p.z - 0.6, 8 * k, 'gold'); }
      }

      // ---- the arrows in the air: those of the rules, and those only for the eye
      let i = 0; const mine = (pr || []).filter((p) => p.o === index && PROJ[p.k] && p.k.endsWith('arrow'));
      for (const p of mine) {
        const Q = PROJ[p.k], vy = (Q.vy || 0) - (Q.grav || 0) * p.a / 60, l = Math.hypot(Q.speed, vy) || 1, dx = p.f * Q.speed / l, dy = vy / l;
        if (p.a <= 1) off[p.k] = p.k === 'rainarrow' ? 0 : grip.y - p.y;
        const y = p.y + (off[p.k] || 0) * (1 - smooth(p.a / 9));
        lay(i++, p.x - dx * 0.5, y - dy * 0.5, 0, dx, dy, 0, p.k === 'dawnarrow' ? 1.15 : 1);
        p.at = { x: p.x, y, z: 0, dx, dy };
        const big = p.k === 'dawnarrow'; at.set(p.x + dx * 0.35, y + dy * 0.35, 0); Object.assign(tip, { x: at.x, y: at.y, z: 0, dx, dy });
        stream(tip, big ? 9 : 4, big ? 1.9 : 1.15, big ? 0.11 : 0.045, big ? 1.35 : 0.95, light.time, 60 + i * 9); fire?.lamp(1, p.x, y, -0.45, big ? 6 : 1.8, 'gold');
        // where the rain will come down
        if (p.k === 'rainarrow') { const k = smooth(p.a / 10) * smooth(y / 0.8); for (let j = 0; j < 3; j++) light.silk((u, o) => { const w = j * 2.1 + u * 2.3 + light.time * 5, r = 0.10 + 0.06 * y; o[0] = p.x + Math.cos(w) * r; o[1] = 0.05; o[2] = Math.sin(w) * r * 0.75; }, 0.07, k * 0.8, j + 70, { fine: 1.5 }); }
      }
      for (const o of shots) if (o.t >= 0) (o.light && gild(pool[i].meshes, 1), lay(i++, o.x, o.y, o.z, o.dx, o.dy, o.dz, o.light ? 1.2 : 1)), !frozen && Object.assign(tip, { x: o.x + o.dx * 0.8, y: o.y + o.dy * 0.8, z: o.z, dx: o.dx, dy: o.dy }) && (stream(tip, o.light ? 8 : 4, o.light ? 1.9 : 1.0, o.light ? 0.10 : 0.045, o.light ? 1.4 : 0.95, light.time, 60 + i * 7), fire?.lamp(1, tip.x, tip.y, -0.5, o.light ? 9 : 1.8, 'gold'));
      for (const o of stuck) lay(i++, o.x, o.y, o.z, o.dx, o.dy, 0);

      // ---- once a frame of the fight, however long a blow stops the time
      const skin = N.A_Arrow_Mesh?.material || source[0]?.material; if (skin) for (const p of pool) for (const c of p.meshes) if (c.material !== skin) c.material = skin;
      const key = `${s.st}:${s.mv}:${t}:${mine.map((p) => p.a)}`, now = key !== last; last = key;
      // ---- the gold light: always round the fists, more in a blow, and all of it behind the bow that strikes
      heat = lerp(heat, frozen || s.st === 'ko' ? 0 : s.st === 'down' || s.st === 'thrown' ? 0.35 : 1, 1 - Math.pow(0.88, dtFrames));
      const uses = m && !m.ult ? HANDS[s.mv] : null, strong = STRONG.has(s.mv), over = m ? m.s + m.a : 0, T2 = light.time, jumped = Math.abs(s.x - seen) > 0.6, load = uses ? smooth(part(s.t, m.s * 0.15, m.s * 0.8)) * (1 - smooth(part(s.t, over + 4, over + 18))) * (strong ? 1 : 0.6) : 0; seen = s.x;
      for (const A of arms) {
        follow(A, s, jumped);
        const want = Math.max(uses === A.s || uses === 'b' && A.s === 'l' ? load : 0, shot && T > shot[1] ? 0.35 + 0.8 * gold : 0, id === 'ar_intro' ? 0.7 * smooth(part(T, 20, 34)) * (1 - part(T, 50, 60)) : id === 'ar_win' ? 0.5 * smooth(part(T, 24, 40)) : 0);
        A.k = lerp(A.k, want, 1 - Math.pow(0.55, dtFrames)); if (heat < 0.05) continue;
        fist(A, heat * (0.42 + 0.85 * A.k) * (fire?.flicker() ?? 1), A.k > 0.42, T2);
        if (uses === A.s && s.t > m.s - 4 && s.t < over + 5 && !frozen) wake(A, heat * 0.7, 0.085);
        fire?.lamp(A.k > 0.5 ? 1 : index, A.p[0] + f * 0.05, A.p[1], A.p[2] - 0.25, heat * (0.16 + 2.2 * A.k * A.k) * fire.flicker(), 'gold');
      }
      const lead = (top.x - low.x) * f > 0 ? top : low; if (jumped || end.of !== lead) end.past.length = 0; end.of = lead; end.past.unshift([lead.x, lead.y, lead.z]); if (end.past.length > 11) end.past.pop();
      if (heat > 0.05 && !frozen && uses === 'b') {
        for (let j = 0; j < 4 && load > 0.05; j++) light.silk((u, o) => { const w = j * 1.57 + u * 6 + T2 * 6, r = 0.035 + 0.02 * Math.sin(u * 7 + T2 * 5); o[0] = lerp(grip.x, lead.x, u) + Math.cos(w) * r; o[1] = lerp(grip.y, lead.y, u) + Math.sin(w) * r; o[2] = lerp(grip.z, lead.z, u) + Math.cos(w + 1) * r; }, 0.055, heat * load * 0.9, j + 30, { fine: 1.6 });
        if (s.t > m.s - 5 && s.t < over + 6) wake(end, heat * (strong ? 1.25 : 0.85), strong ? 0.20 : 0.12);
        fire?.lamp(1, lead.x, lead.y, lead.z - 0.35, 2.4 * load * heat, 'gold');
        if (RISING.has(s.mv)) { const k = smooth(part(s.t, m.s - 3, m.s + 1)) * (1 - smooth(part(s.t, over + 2, over + 16))); for (let j = 0; j < 9 && k > 0.02; j++) light.silk((u, o) => { const w = j * 0.7 + u * 4.8 + T2 * 6 * f, r = 0.42 + 0.22 * u + 0.05 * (j % 3); o[0] = s.x + f * 0.35 + Math.cos(w) * r; o[1] = s.y + 0.1 + u * 1.9 * k; o[2] = Math.sin(w) * r * 0.8; }, (u) => 0.17 * (1 - 0.5 * u), k, j + 80, { fine: 1.7 }); }
        if (s.mv === 'swift') { const k = smooth(part(s.t, 5, m.s)) * (1 - smooth(part(s.t, over, over + 12))); for (let j = 0; j < 8 && k > 0.02; j++) light.silk((u, o) => { const b = 1 - u, w = j * 0.8 + b * 3 + T2 * 8, r = 0.05 + 0.24 * b; o[0] = lead.x - f * b * (1.1 + 0.35 * k); o[1] = lerp(1.1, lead.y, u) + Math.sin(w) * r; o[2] = lead.z * u + Math.cos(w) * r; }, (u) => 0.13 * (0.4 + 0.6 * u), k * 1.1, j + 90, { fine: 1.8 }); }
      }
      if (scene_ && !frozen) {
        // the light comes to him out of the floor and the air while he draws, and stands behind him in two pillars
        const k = smooth(part(T, DRAWN, DRAWN + 46)) * (1 - smooth(part(T, AWAY, AWAY + 12)));
        if (k > 0.02) {
          for (const [x, zz, n] of [[-0.75, 0.75, 1], [0.35, 1.0, 5]]) pillar(s.x + f * x, zz, 2.6 * k, k * 0.7, T2, n);
          for (let j = 0; j < 8; j++) { const c = (T2 * 0.9 + j / 8) % 1, w = j * 2.4; light.silk((u, o) => { const b = clamp(c * 1.7 - 0.7 * (1 - u), 0, 1), r = 1.5 * (1 - b) ** 1.3, a = w + b * 3; o[0] = grip.x + f * 0.15 + Math.cos(a) * r; o[1] = lerp(0.05 + 0.25 * (j % 4), grip.y, smooth(b)); o[2] = grip.z + Math.sin(a) * r * 0.7; }, (u) => 0.08 * u, k * Math.sin(PI * c) * 1.1, j + 110, { fine: 1.6 }); }
          light.glow(s.x - f * 0.2, 1.3, 1.1, 1.7 * k, 0.32 * k);
        }
        // the burst: it starts where the arrows meet him, runs by the clock of the picture (also while the blow stops the time) and goes along with him
        if (T >= BURST && T < BURST + 60 && opp) blast ||= { x: opp.x, y: 1.15, t: 0, wall: false }; else if (T < BURST) blast = null;
        if (blast) {
          blast.t += dtFrames; const t0 = blast.t, u0 = part(t0, 0, 46), out = 1 - (1 - u0) ** 3, fade = (1 - u0) ** 1.4, X = blast.x, Y = blast.y;
          if (fade > 0.02) {
            light.glow(X, Y + 0.15, -0.2, 0.8 + 0.6 * out, 1.7 * fade); light.glow(X, Y, -0.25, 0.5, 1.6 * (1 - part(t0, 0, 14)));
            for (let j = 0; j < 14; j++) { const a = j * 2.399, e = Math.sin(j * 1.7) * 0.8, long = 1.5 + 0.9 * ((j * 37) % 11) / 11; light.silk((u, o) => { const r = long * out * (0.12 + 0.88 * u), w = a + u * 0.7 + out * 0.5; o[0] = X + Math.cos(w) * Math.cos(e) * r + f * out * u * 0.5; o[1] = Y + Math.sin(w) * Math.cos(e) * r; o[2] = Math.sin(e) * r - 0.1; }, (u) => 0.30 * (1 - 0.6 * u), 1.7 * fade, j + 120, { fine: 1.7 }); }
            for (let j = 0; j < 8; j++) { const ring = j >> 2, r = (0.3 + (ring ? 1.9 : 1.25) * out), w0 = (j & 3) * PI / 2; light.silk((u, o) => { const w = w0 + u * 1.75; o[0] = X + f * (ring ? 0.75 : 0.1) * out; o[1] = Y + Math.sin(w) * r; o[2] = Math.cos(w) * r; }, 0.20, 1.2 * fade, j + 140, { fine: 1.5 }); }
          }
          // what is left of the three arrows streams behind him until he lies
          const way = Math.abs(opp.x - X), tail = smooth(part(way, 0.2, 1)) * (1 - smooth(part(T, BURST + 25, BURST + 41))), body = rival?.pelvis?.getAbsolutePosition();
          if (tail > 0.02 && body) for (let j = 0; j < 11; j++) light.silk((u, o) => { const b = 1 - u, w = j * 2.4 + b * (1.2 + 0.25 * (j % 4)) + T2 * 5, r = (0.10 + 0.05 * (j % 3)) * (1 + 1.6 * b) + 0.04 * Math.sin(b * 9 + j); o[0] = lerp(body.x, X, b * Math.min(1, 2.8 / Math.max(way, 0.1))); o[1] = Math.max(0.05, lerp(body.y, Y, b * 0.6) + Math.sin(w) * r); o[2] = Math.cos(w) * r; }, (u) => 0.24 * (0.35 + 0.65 * u), 1.35 * tail, j + 150, { fine: 1.7 });
          fire?.lamp(1, lerp(X, opp.x, 0.5), 1.2, -0.7, 13 * fade + 5 * tail, 'gold');
          if (!blast.wall && T > BURST && T < BURST + 41 && Math.abs(opp.x) >= WALL) { blast.wall = true; light.burst(opp.x, 0.5 + opp.y, 1.0, 0); for (let j = 0; j < 9; j++) earth?.puff(opp.x + (Math.random() - 0.5) * 0.5, 0.1 + Math.random() * 0.7, (Math.random() - 0.5) * 0.6, { vx: -f * Math.random(), vy: 0.4, size: 0.16, grow: 0.6, life: 34, thick: 0.4 }); }
        }
      } else blast = null;
      if (!now || frozen) return;
      shots = shots.filter((o) => { o.t++; o.x += o.dx * o.v; o.y += o.dy * o.v; o.z += o.dz * o.v; return o.t < o.life; });
      stuck = stuck.filter((o) => --o.life > 0);
      // an arrow that met the floor stays there for a while
      for (const p of before) if (p.at.dy < -0.2 && p.at.y < 0.45 && !mine.some((n) => n.k === p.k && n.a === p.a + 1)) { stuck.push({ x: p.x - p.at.dx * 0.55 + (0.3 - p.at.y) * 0.2 * p.at.dx, y: 0.02 - p.at.dy * 0.62, z: 0.05, dx: p.at.dx, dy: p.at.dy, life: 110 }); if (stuck.length > 3) stuck.shift(); earth?.puff(p.x, 0.05, 0, { vy: 0.2, size: 0.06, grow: 0.2, life: 20, thick: 0.3 }); }
      before = mine;

      const r = Math.random, dust = (px, n = 3, k = 1) => { for (let j = 0; j < n; j++) earth?.puff(px + (r() - 0.5) * 0.3, 0.06, (r() - 0.5) * 0.4, { vx: (r() - 0.5) * 1.6 * k, vy: 0.25, size: 0.12, grow: 0.4 * k, life: 26 + r() * 10, thick: 0.34 }); };
      const to = (y) => { const dx = opp.x - grip.x, dy = y - grip.y, l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l, l]; };
      if (scene_) {
        if (t === 12) dust(opp.x, 3); if (t === 19 || t === 27 || t === 35 || t === 44) dust(opp.x + f * 0.2, 3, 1.2); if (t === 36) dust(s.x, 4, 1.2);
        if (t === AWAY) { for (const y of [0.98, 1.2, 1.42]) { const [dx, dy, l] = to(y); loose(dx, dy, l / 7, 7, 0.6); } dust(s.x, 10, 2.2); }
        if (t > BURST && t < BURST + 45 && t % 3 === 0) dust(opp.x, 3, 1.6);
        return;
      }
      if (id === 'ar_grab' && s.st === 'throwing') { if (t === 112) dust(s.x, 8, 1.8); if (t > 131 && t < 146 && t % 3 === 0) dust(opp.x, 3, 1.4); }
      if (s.st === 'walkF' || s.st === 'walkB') ['ball_l', 'ball_r'].forEach((n, j) => { const p = N[n].getAbsolutePosition(), up = p.y > 0.085; if (walked[j] && !up) earth?.puff(p.x, 0.05, p.z, { vy: 0.1, size: 0.07, grow: 0.18, life: 22, thick: 0.22 }); walked[j] = up; });
      if ((s.st === 'dashF' || s.st === 'dashB') && t === 3 || s.st === 'land' && t === 1) dust(s.x, 3);
      if (!m) return;
      switch (s.mv) {
        case 'nock': if (t === m.s) { const [dx, dy, l] = to(1.2); loose(dx, dy, Math.max(0.3, Math.min(l, 2.6) / 3), 3); } break;
        case 'rain': if (t === m.s) for (let j = -1; j < 2; j++) loose(f * (0.24 + 0.07 * j), 0.97, 0.42, 14, 0, 0.05 * j); break;
        case 'dawn': if (t === m.s) dust(s.x, 5, 1.4); break;
        case 'leapshot': if (t === 6) dust(s.x + f * 0.3, 5, 1.3); break;
        case 'swift': if (t > 4 && t < m.s && t % 6 === 0) dust(s.x - f * 0.2, 3, 1.2); break;
        case 'crack': case 'sweep': case 'snare': if (t === m.s) dust(s.x + f * 0.9, 3); break;
      }
    },
    release() { held = 1; slid = gold = 0; last = ''; fresh = true; walked = [0, 0]; shaken = 99; shots = []; stuck = []; before = []; off = {}; heat = 1; blast = null; for (const A of arms) { A.k = 0; A.past.length = 0; } end.past.length = 0; mane.reset(); string.mesh.setEnabled(false); for (const p of pool) p.node.setEnabled(false); },
  };
}
