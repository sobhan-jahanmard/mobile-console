// Rostam: the old champion of the legend, a head taller than anyone (`size`), in lion's hide and gold, with a mace nobody else can lift.
// It rests on his right shoulder until it falls, and hangs on his back while he needs both hands (STRAP). Where he strikes, the floor breaks (earth.js): dust, stones, cracks, no fire.
// What Zahhak has in red he has in gold (redlight.js, fistlight.js): round his fists, up the mace, behind its ball, and out of the floor it breaks.
// Look: the owner's concept sheet, with brown eyes. Model: art/rostam/make.sh · moves: art/moves11/rostam.py
import { ownTable } from './moves.js';
import { GETUP, moveData } from './sim.js';
import { createMane } from './mane.js';
import { createFistlight } from './fistlight.js';
import { createRakhsh, loadRakhsh, rakhshProp } from './rakhsh.js';
import { clamp, defineKind, lerp, smooth, withParents } from './rig.js';

const DIR = '/games/duel/assets/rostam/', PI = Math.PI;
const SIZE = 1.2, SHAFT = 0.66, BALL = 0.172, POMMEL = 0.43;       // the size is also in sim.js; the rest is the mace, in the size of the model

export async function loadRostam() {
  const [glb, cloth, rakhsh] = await Promise.all([...['rostam.glb', 'rostam2.jpg'].map(async (f) => {
    const r = await fetch(DIR + f);
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return r.arrayBuffer();
  }), loadRakhsh()]);
  return { glb, cloth, rakhsh };
}

const ATK = ownTable('ro_', 'jab jab2 hook cross crossEnd topple kick round cjab lowkick sweep backhand backhand2 crusher shin stepkick stepEnd tread '
  + 'dashkick apunch amace akick wakeLow stamp circle roar mountain boulder skyfall', {
  // ult: he does not run, he calls (`calls`: tests/roster.test.mjs) · lion: he runs (clip `run`) in these frames, then the blow comes
  ult: { clip: 'ro_ult', calls: true }, lion: { clip: 'ro_lion', run: [7, 21] },
  butt: { clip: 'ro_butt', reach: 0.62 }, riposte: { clip: 'ro_riposte', reach: 0.62 }, dashatk: { clip: 'ro_dashatk', reach: 0.62 },
  upper: { clip: 'ro_upper', reach: 0.8 }, hoist: { clip: 'ro_hoist', reach: 0.85 }, crusherEnd: { clip: 'ro_crusherEnd', reach: 0.85 }, wakeRise: { clip: 'ro_wakeRise', reach: 0.8 },
  skybreak: { clip: 'ro_skybreak', reach: 0.85 }, quake: { clip: 'ro_quake', reach: 0.9 },
  throw: { clip: 'ro_grab', map: (m) => [[0, 0], [m.s, 8], [m.s + m.a, 11], [m.s + m.a + m.r, 0]] },
});

// Too heavy to flip: he rolls onto his feet and stands up out of a crouch
function pose(s, cin) {
  if (s.st !== 'getup' || cin) return null;
  const e = (a, b) => smooth((s.t - a) / (b - a)), sg = s.pn ? -1 : 1;
  return { id: 'ro_crouchIn', f: 12 * (1 - 0.98 * e(17, GETUP)), b: 4, yaw: s.pn ? PI * (1 - e(8, 21)) : 0, pitch: sg * 90 * (1 - e(4, 18)), rise: 0.16 * Math.sin(PI * clamp((s.t - 4) / 15, 0, 1)) };
}

export const rostamKind = (earth, fire, gold) => defineKind('rostam', {
  body: 'RostamBody', size: SIZE, edge: 0.45, hair: { tint: [1.32, 1.28, 1.21], direct: 0.55 }, drape: { f: 0.11, b: 0.10, thigh: 0.135, lift: 0.9 }, atk: ATK, pose, own: 'ro_', idle: 'ro_idle', intro: 'ro_intro', win: 'ro_win',
  throwing: 'ro_grab', thrown: 'ro_held', airTime: 50, tips: [['weapon_r', 0.17, SHAFT]],
  prop: rakhshProp, look: (body) => championLook(body, earth, fire, gold),
});

const BEHIND = -1;                                // which side of shoulders × spine is his back (the model may be mirrored)
const BOTH = new Set(['lion', 'boulder', 'skyfall']);              // here the light is in the right hand as well
const STONE = 0.39;                                 // half the width of the boulder
const LOCKS = [
  { bones: ['hair_b_1', 'hair_b_2', 'hair_b_3'], stiff: [0.10, 0.035], fall: 0.5, damp: 0.90 },
  { bones: ['hair_l_1', 'hair_l_2', 'hair_l_3'], stiff: [0.12, 0.045], fall: 0.5, damp: 0.89 },
  { bones: ['hair_r_1', 'hair_r_2', 'hair_r_3'], stiff: [0.12, 0.045], fall: 0.5, damp: 0.89 },
  { bones: ['beard_1', 'beard_2'], stiff: [0.30, 0.14], fall: 0.4, damp: 0.86 },
];
const BODY = [['spine_02', 'neck_01', 0.17], ['upperarm_l', 'upperarm_r', 0.12], ['neck_01', 'head', 0.09]].map(([a, b, r]) => [a, b, r * SIZE]);
// Blows after which the ball of the mace meets the floor, and how hard
const FLOOR = { crusher: 0.55, topple: 0.35, sweep: 0.35 };

// What carries the light in a blow: the left fist or the mace. The feet carry none
const FIST = new Set('jab cjab apunch backhand backhand2 wakeRise stepkick riposte lion boulder skyfall'.split(' '));
const MACE = new Set('jab2 cross hook crossEnd topple upper sweep hoist crusher crusherEnd stepEnd amace quake skybreak circle mountain'.split(' '));
// Frames of a clip in which the mace hangs on his back: [from, to]
const STRAP = { ro_run: [-1, 999], ro_grab: [7, 141], ro_boulder: [5, 52], ro_lion: [2, 55], ro_skyfall: [3, 78] };
/** Blows that burst into gold where they land (view.js) */
export const GOLDEN = new Set([...MACE, 'butt', 'riposte', 'boulder', 'lion', 'stamp', 'roar', 'skyfall', 'ult']);

// The stone he tears out of the floor: broken faces, gold in the cracks
function makeBoulder(B, scene) {
  const rock = B.MeshBuilder.CreateIcoSphere('rostamBoulder', { radius: 1, subdivisions: 3, flat: true }, scene), V = rock.getVerticesData('position'), C = [];
  const cut = [[0.8, 0.5, 0.3], [-0.7, 0.6, -0.4], [0.2, -0.9, 0.4], [-0.5, -0.3, 0.8], [0.6, -0.2, -0.8], [-0.2, 0.9, 0.5], [0.9, -0.4, 0.1], [-0.9, -0.1, 0.1]].map((a) => { const l = Math.hypot(...a); return a.map((x) => x / l); });
  for (let i = 0; i < V.length; i += 3) {
    let [x, y, z] = [V[i], V[i + 1], V[i + 2]];
    for (const [a, b, c] of cut) { const d = x * a + y * b + z * c - 0.80; if (d > 0) { x -= a * d; y -= b * d; z -= c * d; } }
    const k = 1 + 0.035 * Math.sin(x * 9 + y * 5) * Math.sin(z * 11 - y * 3); V[i] = x * k; V[i + 1] = y * k * 0.92; V[i + 2] = z * k;
    const v = Math.abs(Math.sin(x * 3.1 + Math.sin(y * 4.3) * 0.9 + z * 1.7)) < 0.075 ? 1 : 0, d = 0.75 + 0.25 * Math.sin(x * 13 + y * 7 + z * 5); C.push(v ? 1 : 0.30 * d, v ? 0.72 : 0.25 * d, v ? 0.22 : 0.20 * d, 1);
  }
  const n = []; B.VertexData.ComputeNormals(V, rock.getIndices(), n); rock.setVerticesData('position', V); rock.setVerticesData('normal', n); rock.setVerticesData('color', C);
  const mat = new B.PBRMaterial('rostamBoulderM', scene); Object.assign(mat, { albedoColor: new B.Color3(1.0, 0.94, 0.86), metallic: 0, roughness: 0.9, maxSimultaneousLights: 5 });
  Object.assign(rock, { material: mat, isPickable: false, rotationQuaternion: B.Quaternion.Identity() }); rock.setEnabled(false);
  return rock;
}

function championLook({ B, scene, N, outer, prop, shadow }, earth, fire, gold) {
  const mane = createMane(B, N, LOCKS, BODY), mace = N.R_Mace, space = mace.parent;
  const boulder = makeBoulder(B, scene), nodes = withParents(N, ['neck_01', 'weapon_r', 'grip_r', 'hand_l', 'lowerarm_l', 'lowerarm_r', 'middle_01_l', 'middle_01_r', 'upperarm_l', 'upperarm_r', 'pelvis', 'ball_l', 'ball_r']);
  mace.rotationQuaternion ??= B.Quaternion.Identity();
  const inv = new B.Matrix(), g = new B.Vector3(), d = new B.Vector3(), x = new B.Vector3(), z = new B.Vector3(), loose = new B.Vector3(), ball = new B.Vector3(), UP = B.Axis.Y, EDGE = B.Axis.X;
  const kept = new B.Vector3(0, 1, 0);
  const back = new B.Vector3(), slung = new B.Vector3(), side = new B.Vector3(), spine = new B.Vector3(), spin = new B.Quaternion();
  let strap = 0, stone = null;
  let held = 1, last = '', walked = [0, 0], fresh = true, did = false, landed = 0;

  /** The clip says where the mace points. The clips he shares with the others (being hit, falling, lying) know nothing of it:
   *  there it hangs from his fist, away from the body, and never sinks into the floor. */
  function carry(own, dt, low, hung) {
    strap = fresh ? +hung : clamp(strap + (hung ? 0.15 : -0.17) * dt, 0, 1);
    held = clamp(held + (own ? 0.17 : -0.14) * dt, 0, 1); if (fresh) held = own ? 1 : 0;
    N.grip_r.getWorldMatrix().getTranslationToRef(g);
    const a = N.upperarm_l.getAbsolutePosition(), b = N.upperarm_r.getAbsolutePosition(), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, f = Math.sign(outer.scaling.x);
    loose.set((b.x - a.x) / l * 0.5 - f * 0.45, -1, (b.z - a.z) / l * 0.5).normalize();
    // it comes after the hand, it does not stick to it
    const lag = fresh ? 1 : 1 - Math.pow(0.8, dt);
    kept.x += (loose.x - kept.x) * lag; kept.y += (loose.y - kept.y) * lag; kept.z += (loose.z - kept.z) * lag; kept.normalize();
    const k = smooth(held);
    B.Vector3.TransformNormalToRef(UP, N.weapon_r.getWorldMatrix(), d); if (d.lengthSquared() < 1e-9) d.copyFrom(kept); d.normalize();
    if (k < 1) { d.scaleInPlace(k); d.addInPlaceFromFloats(kept.x * (1 - k), kept.y * (1 - k), kept.z * (1 - k)); if (d.lengthSquared() < 0.01) d.set(-f, 0.2, 0); d.normalize(); }
    // the ball lies on the floor and the pommel stays above it: the mace tips up as far as it has to
    const lowest = (low - g.y) / (SHAFT * SIZE), highest = Math.max(lowest, (g.y - 0.04) / (POMMEL * SIZE)), want = clamp(d.y, Math.min(0.98, lowest), Math.max(-0.98, highest));
    if (Math.abs(want - d.y) > 1e-4) { const h = Math.hypot(d.x, d.z) || 1e-6, r = Math.sqrt(Math.max(0, 1 - want * want)) / h; if (h < 1e-3) d.set(f * r * h, want, 0); else d.set(d.x * r, want, d.z * r); }
    if (strap > 0) {
      // On his back like a sword in its sheath: the grip behind the right shoulder, the ball at the left hip
      const p = N.pelvis.getAbsolutePosition(), n = N.neck_01.getAbsolutePosition(), w = smooth(strap);
      side.set(b.x - a.x, b.y - a.y, b.z - a.z).normalize(); spine.set(n.x - p.x, n.y - p.y, n.z - p.z).normalize(); B.Vector3.CrossToRef(side, spine, back); back.scaleInPlace(BEHIND * f).normalize();
      slung.copyFrom(spine).scaleInPlace(-0.86).addInPlace(side.scale(-0.42)).addInPlace(back.scale(0.16)).normalize();
      const x1 = b.x - side.x * 0.05 + spine.x * 0.05 + back.x * 0.25, y1 = b.y - side.y * 0.05 + spine.y * 0.05 + back.y * 0.25, z1 = b.z - side.z * 0.05 + spine.z * 0.05 + back.z * 0.25;
      g.set(lerp(g.x, x1, w), lerp(g.y, y1, w), lerp(g.z, z1, w)); d.set(lerp(d.x, slung.x, w), lerp(d.y, slung.y, w), lerp(d.z, slung.z, w)); if (d.lengthSquared() < 0.02) d.copyFrom(back); d.normalize();
    }
    ball.set(g.x + d.x * SHAFT * SIZE, g.y + d.y * SHAFT * SIZE, g.z + d.z * SHAFT * SIZE);
    if (!own) kept.copyFrom(d);
    // into the space of the model, which may be mirrored
    B.Vector3.TransformNormalToRef(EDGE, N.weapon_r.getWorldMatrix(), x); space.getWorldMatrix().invertToRef(inv);
    B.Vector3.TransformCoordinatesToRef(g, inv, mace.position); B.Vector3.TransformNormalToRef(d, inv, d); B.Vector3.TransformNormalToRef(x, inv, x); d.normalize();
    x.subtractInPlace(z.copyFrom(d).scaleInPlace(B.Vector3.Dot(x, d))); if (x.lengthSquared() < 1e-9) { x.set(d.y, -d.x, 0.01); x.subtractInPlace(z.copyFrom(d).scaleInPlace(B.Vector3.Dot(x, d))); } x.normalize();
    B.Vector3.CrossToRef(x, d, z); B.Quaternion.RotationQuaternionFromAxisToRef(x, d, z, mace.rotationQuaternion);
    mace.computeWorldMatrix(true); N.mace_head?.computeWorldMatrix(true);
    fresh = false;
  }

  // ---- the gold light
  const { arms, follow, fist, wake, pillar } = createFistlight(N, gold, SIZE * 1.12), head = { past: [], k: 0 }, shocks = [];
  const rakhsh = prop ? createRakhsh({ B, scene, prop, shadow }, { earth, fire, gold, pillar }) : null;      // L1: the horse
  let blaze = null;
  let heat = 1, seen = 0;
  const part = (t, a, b) => clamp((t - a) / (b - a), 0, 1), swell = (t, a, b, c, e) => smooth(part(t, a, b)) * (1 - smooth(part(t, c, e)));
  /** Threads that wind up the shaft from the grip and close round the ball */
  function along(power, T) {
    if (power < 0.03) return;
    const l = SHAFT * SIZE, dx = (ball.x - g.x) / l, dy = (ball.y - g.y) / l, dz = (ball.z - g.z) / l, h = Math.hypot(dx, dy);
    const ax = h > 0.1 ? dy / h : 1, ay = h > 0.1 ? -dx / h : 0, bx = -dz * ay, by = dz * ax, bz = dx * ay - dy * ax, R = BALL * SIZE, n = power > 0.45 ? 9 : 5;
    for (let i = 0; i < n; i++) {
      const crown = i % 2, w0 = i * 2.4 + T * (crown ? -4.4 : 6);
      gold.silk((u, o) => {
        const w = w0 + u * (crown ? 4.6 : 8), a = PI * (0.15 + 0.7 * u), r = crown ? R * 1.16 * Math.sin(a) : 0.045 + 0.012 * (i % 3) + (R * 0.95) * smooth((u - 0.68) / 0.3), at = crown ? l - R * 1.16 * Math.cos(a) : u * l, c = Math.cos(w) * r, s = Math.sin(w) * r;
        o[0] = g.x + dx * at + ax * c + bx * s; o[1] = g.y + dy * at + ay * c + by * s; o[2] = g.z + dz * at + bz * s;
      }, crown ? 0.075 : 0.06, power * (0.75 + 0.35 * Math.sin(T * 10 + i * 2)), i + 21, { fine: 1.6 });
    }
    gold.glow(ball.x, ball.y, ball.z - R, 0.42, power * 0.45);
  }
  /** What the ball or the throwing hand leaves behind it. They move up to half a metre in a frame, so their way is rounded (a B-spline) */
  function swath(h, power, wide) {
    const n = Math.min(8, h.length - 1); if (n < 3) return;
    const len = Math.hypot(h[0][0] - h[n][0], h[0][1] - h[n][1], h[0][2] - h[n][2]); if (len < 0.12) return;
    for (let i = 0; i < 6; i++) {
      const w0 = i * 2.1, off = (0.03 + 0.03 * (i % 3)) * wide / 0.2;
      gold.silk((u, o) => {
        const x = (1 - u) * n, k = Math.min(n - 1, Math.floor(x)), q = x - k, a = h[Math.max(0, k - 1)], b = h[k], c = h[k + 1], e = h[Math.min(n, k + 2)], r = off * (1.6 - u), w = w0 + u * 4;
        for (let j = 0; j < 3; j++) o[j] = ((1 - q) ** 3 * a[j] + (3 * q ** 3 - 6 * q * q + 4) * b[j] + (3 * (q + q * q - q ** 3) + 1) * c[j] + q ** 3 * e[j]) / 6;
        o[1] += Math.sin(w) * r; o[2] += Math.cos(w) * r;
      }, (u) => wide * (0.25 + 0.75 * u), power * clamp(len * 1.6, 0.3, 1), i + 11, { fine: 2 });
    }
  }
  /** R1: light on his two palms and nowhere else. Rings lie on each hand and turn with the rival over them, threads rise from the palms to the body */
  function palmlight(k, T, quick) {
    if (k < 0.02) return;
    for (const A of arms) {
      const [x, y, z] = A.p, way = T * (4 + 9 * quick) + (A.s === 'l' ? 0 : PI);
      for (let i = 0; i < 6; i++) gold.silk((u, o) => { const w = way + i * 1.05 + u * (2.2 + 2 * quick), r = 0.13 + 0.035 * (i % 3) + 0.05 * quick * u; o[0] = x + Math.cos(w) * r; o[1] = y + 0.03 + 0.035 * (i % 3) + 0.02 * Math.sin(u * 7 + i + T * 8); o[2] = z + Math.sin(w) * r; }, (u) => 0.085 * Math.sin(PI * (0.12 + 0.8 * u)), k * 1.15, i + (A.s === 'l' ? 160 : 170), { fine: 1.6 });
      for (let i = 0; i < 4; i++) gold.silk((u, o) => { const w = way * 1.2 + i * 1.57 + u * 3, r = 0.05 + 0.13 * u; o[0] = x + Math.cos(w) * r; o[1] = y + 0.02 + 0.20 * u; o[2] = z + Math.sin(w) * r; }, (u) => 0.08 * (1 - 0.6 * u), k * 0.9, i + (A.s === 'l' ? 180 : 190), { fine: 1.7 });
      gold.glow(x, y + 0.05, z - 0.06, 0.26, k * 0.55);
    }
    const p = arms[0].p, q = arms[1].p; fire.lamp(1, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, -0.6, 3 * k, 'gold');
  }
  /** Light that climbs round his whole body */
  function whirl(k, T, f, x, y, high) {
    for (let i = 0; i < 9 && k > 0.02; i++) gold.silk((u, o) => { const w = i * 0.7 + u * 4.8 + T * 6 * f, r = 0.50 + 0.24 * u + 0.05 * (i % 3); o[0] = x + Math.cos(w) * r; o[1] = y + 0.1 + u * high * k; o[2] = Math.sin(w) * r * 0.8; }, (u) => 0.19 * (1 - 0.5 * u), k * 1.05, i + 80, { fine: 1.7 });
  }
  /** The floor answers: rings that run outwards, and out of a great blow a pillar */
  const shock = (x, z, size) => { shocks.push({ x, z, size, t: 0, seed: Math.random() * 9 }); if (shocks.length > 2) shocks.shift(); };
  function answer(dt, T) {
    for (let n = shocks.length - 1; n >= 0; n--) {
      const o_ = shocks[n], big = o_.size > 1.2, life = big ? 40 : 24, k = (o_.t += dt) / life; if (k >= 1) { shocks.splice(n, 1); continue; }
      const out = 1 - (1 - Math.min(1, o_.t / 22)) ** 2.6, fade = (1 - k) ** 1.4;
      for (let i = 0; i < 6; i++) { const r = o_.size * (0.18 + out * (0.75 + 0.13 * (i % 3))); gold.silk((u, o) => { const w = o_.seed + i * 1.05 + u * 2.3 + T * (i & 1 ? 2 : -2); o[0] = o_.x + Math.cos(w) * r; o[1] = 0.05 + 0.05 * (i % 3) + 0.05 * Math.sin(u * 9 + i + T * 8); o[2] = o_.z + Math.sin(w) * r * 0.7; }, 0.13 * Math.min(1.4, o_.size), fade * 1.3, i + 60, { fine: 1.6 }); }
      gold.glow(o_.x, 0.2, o_.z - 0.2, 0.5 * o_.size, fade * 0.8);
      if (big) { const up = 1.7 * o_.size * (1 - (1 - Math.min(1, o_.t / 9)) ** 2.5); pillar(o_.x - 0.26, o_.z + 0.12, up, fade, T, 1); pillar(o_.x + 0.26, o_.z - 0.10, up * 0.85, fade, T, 4); }
      fire.lamp(1, o_.x, 0.55, -0.55, (big ? 5.5 : 3) * o_.size * fade, 'gold');
    }
  }
  /** The last blow of L1: golden light runs out from the mace over the whole floor, and sparks of it go on rising */
  function spread(dt, T) {
    if (!blaze) return;
    const b = blaze, k = (b.t += dt) / 78; if (k >= 1) { blaze = null; return; }
    const out = 1 - (1 - Math.min(1, b.t / 34)) ** 2.4, fade = (1 - k) ** 1.3;
    for (let n = 0; n < 3; n++) { const r = 0.5 + (5.6 - 1.5 * n) * out; for (let i = 0; i < 7; i++) gold.silk((u, o) => { const w = b.seed + n + i * 0.898 + u * 1.15; const q = r * (1 + 0.02 * Math.sin(w * 7 + T * 6)); o[0] = b.x + Math.cos(w) * q; o[1] = 0.05 + 0.05 * n + 0.05 * Math.sin(w * 5 + T * 7); o[2] = b.z + Math.sin(w) * q * 0.62; }, 0.20 + 0.16 * out, fade * (1.35 - 0.25 * n), i + n * 7 + 400, { fine: 1.6 }); }
    for (let i = 0; i < 14; i++) gold.silk((u, o) => { const w = b.seed + i * 0.4488 + 0.10 * Math.sin(u * 6 + i), r = lerp(0.3 + 2.6 * out * (k < 0.4 ? k / 0.4 : 1), 0.6 + 4.8 * out, u); o[0] = b.x + Math.cos(w) * r; o[1] = 0.06 + 0.10 * Math.sin(u * PI) * (1 + i % 3); o[2] = b.z + Math.sin(w) * r * 0.62; }, (u) => 0.24 * Math.sin(PI * (0.06 + 0.88 * u)), fade * 1.1, i + 425, { fine: 1.8 });
    for (let i = 0; i < 16; i++) { const a = b.seed + i * 2.399, r = 0.4 + 3.4 * ((i * 0.618) % 1) * out, v = ((k * 1.7 + i * 0.137) % 1), y = 2.4 * v; gold.silk((u, o) => { o[0] = b.x + Math.cos(a) * r + 0.07 * Math.sin(u * 5 + i + T * 4); o[1] = y + 0.34 * u; o[2] = b.z + Math.sin(a) * r * 0.6; }, (u) => 0.07 * Math.sin(PI * u), fade * Math.sin(PI * v) * 1.3, i + 445, { fine: 1.4 }); }
    gold.glow(b.x, 0.5, b.z - 0.3, 1.5 + 1.2 * out, (1 - Math.min(1, b.t / 26)) * 1.1);
    fire.lamp(1, b.x, 0.8, -1.1, 8 * fade * (0.5 + 0.5 * out), 'gold'); fire.lamp(0, b.x + b.f * 1.0, 1.6, -0.6, 2.2 * fade * out, 'gold');
  }
  /** Drawn anew in every picture, also while a blow stops the time */
  function shine({ s, clip, frozen, dtFrames, index }, id, m) {
    const T = gold.time, t = s.t, f = s.f, lead = clip?.f ?? t, scene = id === 'ro_rakhsh', call = s.st === 'atk' && s.mv === 'ult' && !scene, still = s.st === 'ko' || frozen;
    heat = lerp(heat, still ? 0 : s.st === 'down' || s.st === 'thrown' ? 0.35 : 1, 1 - Math.pow(0.88, dtFrames));
    const jumped = Math.abs(s.x - seen) > 0.6, e = m ? m.s + m.a : 0, move = m && !m.ult ? s.mv : ''; seen = s.x;
    if (jumped) head.past.length = 0;
    head.past.unshift([ball.x, ball.y, ball.z]); if (head.past.length > 11) head.past.pop();
    // how much of it is in the fist and in the mace
    const blow = move ? swell(t, m.s * 0.15, m.s * 0.8, e + 4, e + 18) : 0;
    let left = FIST.has(move) ? blow * (BOTH.has(move) || move === 'riposte' ? 1 : 0.6) : 0, club = MACE.has(move) ? blow * (m.heavy || m.cast ? 1 : 0.7) : move === 'stamp' || move === 'roar' ? blow * 0.55 : 0;
    if (scene) { left = 0.6 * swell(lead, 108, 124, 150, 176); club = Math.max(0.9 * (1 - part(lead, 8, 26)), swell(lead, 40, 54, 64, 76), 1.1 * swell(lead, 76, 89, 98, 108), 1.35 * swell(lead, 106, 128, 158, 200), 0.4 * part(lead, 180, 200)); }
    else if (call) { club = 1.1 * swell(t, 26, 42, 56, 74); left = 0.5 * swell(t, 4, 12, 20, 32); }
    else if (id === 'ro_grab' && s.st === 'throwing') left = swell(lead, 6, 40, 113, 128);
    else if (s.st === 'intro') club = 0.9 * swell(t, 16, 32, 46, 60);
    else if (s.st === 'win') club = 0.9 * smooth(part(t, 12, 28)) * (1 - 0.6 * smooth(part(t, 66, 92)));
    const ease = 1 - Math.pow(0.55, dtFrames); head.k = lerp(head.k, club, ease);
    for (const A of arms) {
      follow(A, s, jumped); A.k = lerp(A.k, A.s === 'l' || BOTH.has(move) || id === 'ro_grab' ? left : club * 0.6, ease);
      if (heat < 0.05) continue;
      fist(A, heat * (0.7 + 0.6 * A.k) * fire.flicker(), A.k > 0.42, T);
      fire.lamp(A.k > 0.5 ? 1 : index, A.p[0] + f * 0.05, A.p[1], A.p[2] - 0.25, heat * (0.16 + 2.2 * A.k * A.k) * fire.flicker(), 'gold');
    }
    if (heat < 0.05 || frozen) { shocks.length = 0; return; }
    along(heat * (0.4 + 0.77 * head.k), T);
    if (head.k > 0.3) fire.lamp(1, ball.x, ball.y, ball.z - 0.45, 2.6 * heat * head.k * head.k * fire.flicker(), 'gold');
    const swung = scene ? lead > 51 && lead < 63 || lead > 86 && lead < 97 || lead > 136 && lead < 147 : MACE.has(move) && t > m.s - 4 && t < e + 5;
    if (swung) swath(head.past, heat * (scene || m.heavy || m.cast ? 1.2 : 0.8), scene ? 0.26 : m.heavy || m.cast ? 0.21 : 0.13);
    if (!scene && FIST.has(move) && t > m.s - 4 && t < e + 5) wake(arms[0], heat * 0.75, 0.1);
    if (id === 'ro_grab' && s.st === 'throwing' && lead > 106 && lead < 120) for (const A of arms) swath(A.past, heat * 1.15, 0.18);
    if (id === 'ro_grab' && s.st === 'throwing') palmlight(heat * swell(lead, 26, 44, 112, 120), T, part(lead, 62, 106));
    answer(dtFrames, T); spread(dtFrames, T);
    if (scene || call) {      // the mace stands in a pillar of light when he calls, and once more before the last blow
      const k = scene ? swell(lead, 112, 124, 135, 140) : swell(t, 34, 45, 52, 66);
      if (k > 0.02) { pillar(ball.x, ball.z, ball.y + 1.0 * k, k * 0.8, T, 5); whirl(k * 0.55, T, f, s.x, s.y, 1.7); gold.glow(ball.x, ball.y, ball.z - 0.2, 0.55, 0.8 * k); fire.lamp(1, ball.x, ball.y - 0.2, -0.7, 4.5 * k, 'gold'); }
    }
    if (move === 'circle') {
      // The whole turn stays in the air behind the ball
      const k = swell(t, m.s - 6, m.s, e + 2, e + 14), old = head.past[Math.min(3, head.past.length - 1)], bx = ball.x - s.x, w0 = Math.atan2(ball.z, bx), R = Math.hypot(bx, ball.z), way = Math.sign((old[0] - s.x) * ball.z - old[2] * bx) || 1;
      for (let i = 0; i < 9 && k > 0.02; i++) { const r = R - 0.42 + 0.075 * i, span = 2.9 - 0.13 * i; gold.silk((u, o) => { const w = w0 - way * span * (1 - u), q = r + 0.05 * Math.sin(u * 7 + i + T * 6); o[0] = s.x + Math.cos(w) * q; o[1] = ball.y + 0.05 * Math.sin(i * 2.2) + 0.07 * Math.sin(w * 1.2) + 0.03 * Math.sin(u * 9 + i * 2); o[2] = Math.sin(w) * q; }, (u) => 0.17 * (0.25 + u), k * 1.2, i + 40, { fine: 1.7 }); }
      fire.lamp(1, ball.x, ball.y, ball.z - 0.3, 3 * k, 'gold');
    } else if (move === 'quake') {
      // It leaves the ball and runs along the crack, under the stones that stand up
      const k = swell(t, m.s - 1, m.s + 2, e + 2, e + 18), run = part(t, m.s, e), to = lerp(0.95, m.reach[1] + 0.1, run), from = Math.max(0.8, to - 1.6), hx = s.x + f * to;
      for (let i = 0; i < 8 && k > 0.02; i++) gold.silk((u, o) => { const d = lerp(from, to, u), w = d * 6.2 - T * 3; o[0] = s.x + f * d; o[1] = 0.08 + 0.05 * Math.sin(u * 8 + i * 1.6 + T * 9) + 0.25 * u * u * (0.6 + 0.4 * Math.sin(i)); o[2] = -0.04 + 0.17 * Math.sin(w) * (1 - 0.4 * u) + 0.03 * Math.sin(i * 2.4); }, (u) => 0.11 + 0.11 * u, k * 1.25, i + 70, { fine: 1.6 });
      if (k > 0.02) { pillar(hx, 0, 0.95, k * 0.9, T, 2); gold.glow(hx, 0.25, -0.05, 0.4, k * 0.8); fire.lamp(1, hx, 0.4, -0.45, 4 * k, 'gold'); }
    } else if (move === 'skybreak' || move === 'wakeRise') {
      const k = swell(t, m.s - 3, m.s + 1, e + 2, e + 16); whirl(k, T, f, s.x, s.y, 2.1);
      if (move === 'skybreak' && k > 0.02) pillar(s.x + f * 0.75, 0, 2.5 * part(t, m.s - 2, m.s + 6), k, T, 3);
      fire.lamp(1, s.x + f * 0.3, s.y + 1, -0.7, 3.4 * k, 'gold');
    } else if (move === 'lion') {
      // The light streams back from the shoulder over the whole body
      const k = swell(t, 6, m.s, e, e + 12), p = N.upperarm_l.getAbsolutePosition();
      for (let i = 0; i < 10 && k > 0.02; i++) gold.silk((u, o) => { const b = 1 - u, w = i * 0.8 + b * 3 + T * 8, r = 0.12 + 0.36 * b; o[0] = p.x + f * (0.24 - b * (1.25 + 0.4 * k)); o[1] = p.y - 0.12 + Math.sin(w) * r - 0.1 * b; o[2] = p.z + Math.cos(w) * r; }, (u) => 0.17 * (0.4 + 0.6 * u), k * 1.15, i + 90, { fine: 1.8 });
      fire.lamp(1, p.x + f * 0.2, p.y, -0.6, 3 * k, 'gold');
    } else if (move === 'riposte' || move === 'butt') {
      // Light runs up from the hand that holds, and springs from forehead to forehead
      const h = N.head.getAbsolutePosition(), k = swell(t, m.s - 2, m.s, e, e + 14), c = move === 'riposte' ? swell(t, 1, 3, m.s - 4, m.s + 2) : 0, p = arms[0].p;
      if (c > 0.02) { for (let i = 0; i < 6; i++) gold.silk((u, o) => { const w = i * 1.05 + u * 5 + T * 9, r = 0.07 + 0.16 * u; o[0] = p[0] + f * 0.30 * u; o[1] = p[1] + Math.cos(w) * r; o[2] = p[2] + Math.sin(w) * r; }, (u) => 0.12 * (1 - 0.6 * u), c * 1.2, i + 120, { fine: 1.7 }); fire.lamp(1, p[0], p[1], p[2] - 0.4, 3.4 * c, 'gold'); }
      if (k > 0.02) { const q = part(t, m.s, e + 10); for (let i = 0; i < 7; i++) gold.silk((u, o) => { const w = i * 0.9 + u * 2.4 + T * 2, r = 0.14 + 0.62 * q; o[0] = h.x + f * (0.20 + 0.10 * q); o[1] = h.y + 0.05 + Math.sin(w) * r; o[2] = h.z + Math.cos(w) * r; }, 0.12, k * 0.9, i + 130, { fine: 1.6 }); gold.glow(h.x + f * 0.2, h.y + 0.05, h.z - 0.15, 0.32, k * 0.4); fire.lamp(1, h.x + f * 0.2, h.y + 0.2, -0.8, 1.6 * k, 'gold'); }
    } else if (move === 'skyfall') {
      const A = arms[1], p = A.p, { seek, fall } = m.sky, up = swell(t, m.sky.up - 5, m.sky.up, seek[0], seek[0] + 5), down = swell(t, fall - 2, fall + 1, m.s + 1, m.s + 9);
      // he goes up in a pillar of it, and comes down like a falling star: the light is torn upwards from the fist
      if (up > 0.02) { pillar(head.at ?? s.x, 0, 3.4 * part(t, m.sky.up - 2, m.sky.up + 8), up, T, 3); whirl(up * 0.8, T, f, s.x, s.y, 1.9); fire.lamp(1, s.x, s.y + 1, -0.7, 3.4 * up, 'gold'); }
      for (let i = 0; i < 12 && down > 0.02; i++) gold.silk((u, o) => { const w = i * 1.05 + u * 4 - T * 9, r = 0.05 + (0.30 + 0.05 * (i % 4)) * Math.sin(PI * Math.min(1, u * 0.9)); o[0] = p[0] - f * 0.35 * u + Math.cos(w) * r; o[1] = p[1] - 0.05 + u * (2.0 + 0.25 * (i % 3)); o[2] = p[2] + Math.sin(w) * r; }, (u) => 0.20 * (1 - 0.75 * u), down * 1.2, i + 200, { fine: 1.8 });
      if (down > 0.02) { gold.glow(p[0], p[1], p[2] - 0.08, 0.5, down * 0.8); fire.lamp(1, p[0], p[1] - 0.1, -0.6, 4.4 * down, 'gold'); }
      // the ring on the floor: here he comes down. It closes, and is bright once the place is fixed
      const mark = swell(t, seek[0] - 2, seek[0] + 8, m.s - 1, m.s + 2), set = part(t, seek[1] - 3, seek[1] + 2), r = lerp(0.95, 0.42, part(t, seek[0], m.s)), x = s.x + f * m.sky.gap;
      for (let i = 0; i < 7 && mark > 0.02; i++) gold.silk((u, o) => { const w = i * 0.9 + u * 2.4 + T * (3 + 4 * set) * (i & 1 ? 1 : -1), q = r * (1 + 0.07 * (i % 3)); o[0] = x + Math.cos(w) * q; o[1] = 0.03 + 0.02 * (i % 3); o[2] = Math.sin(w) * q * 0.75; }, 0.07 + 0.05 * set, mark * (0.5 + 0.8 * set), i + 215, { fine: 1.6 });
      if (mark > 0.02) fire.lamp(1, x, 0.4, -0.5, mark * (0.8 + 2.2 * set), 'gold');
    } else if (move === 'roar') {
      // Waves out of his mouth, one behind the other
      const y = N.head.getAbsolutePosition().y;
      for (let i = 0; i < 6; i++) { const u0 = (t - m.s - i * 3.2) / 15; if (u0 <= 0 || u0 >= 1) continue; const r = 0.16 + 0.95 * u0, d = 0.45 + 1.95 * u0; for (let j = 0; j < 3; j++) gold.silk((u, o) => { const w = (u - 0.5) * 2.7 + 0.12 * Math.sin(T * 7 + i + j); o[0] = s.x + f * (d - 0.07 * j - r * 0.45 * (1 - Math.cos(w))); o[1] = y - 0.28 * u0 + r * Math.sin(w); o[2] = -0.1 + 0.16 * (j - 1) * u0; }, 0.15, (1 - u0) ** 1.1 * 1.9 * heat, i * 3 + j + 100, { fine: 1.6 }); }
      const k = swell(t, m.s - 6, m.s, e, e + 14); whirl(k * 0.7, T, f, s.x, 0, 1.5); fire.lamp(1, s.x + f * 0.8, y - 0.1, -0.5, 3.4 * k, 'gold');
    }
  }

  /** The boulder: it breaks out of the floor under his hands, goes up with them, and flies on by itself until it bursts */
  function heave(q, id, m) {
    const { s, dtFrames, pr, index, frozen } = q, l = N.hand_l.getAbsolutePosition(), r = N.hand_r.getAbsolutePosition(), t = s.t, f = s.f, mine = pr?.find((p) => p.k === 'boulder' && p.o === index), T = gold.time;
    const lifting = s.st === 'atk' && s.mv === 'boulder' && t >= 13 && t < m.s, was = stone;
    if (mine) stone = { x: mine.x, y: mine.y, z: 0, size: STONE, fly: true, f: mine.f, a: (was?.a || 0) + 0.16 * dtFrames };
    else if (lifting) { const up = smooth((t - 14) / 8), over = smooth((t - 21) / 7); stone = { x: (l.x + r.x) / 2 + f * 0.02, y: Math.max(-0.16 + 0.36 * up, (l.y + r.y) / 2 + 0.17 * over - 0.02), z: (l.z + r.z) / 2, size: STONE * (0.8 + 0.2 * up), fly: false, f, a: 0 }; }
    else stone = null;
    if (was?.fly && !stone && !frozen) {        // it has hit something
      for (let i = 0; i < 12; i++) earth.chip(was.x, was.y + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, -was.f * (Math.random() * 2.4 - 0.9), 0.8 + Math.random() * 2.6, (Math.random() - 0.5) * 2.4, 0.07 + Math.random() * 0.12);
      for (let i = 0; i < 6; i++) earth.puff(was.x, was.y + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3, { vx: (Math.random() - 0.5) * 2, vy: 0.3, size: 0.24, grow: 0.6, life: 36, thick: 0.55 });
      gold.burst(was.x, was.y, 0.75, was.f);
    } else if (was && !stone && !frozen && s.st !== 'atk') { for (let i = 0; i < 6; i++) earth.chip(was.x, was.y, was.z, (Math.random() - 0.5) * 2, 0.6, (Math.random() - 0.5), 0.12); }      // he was struck while he held it
    boulder.setEnabled(!!stone); if (!stone) return;
    boulder.position.set(stone.x, stone.y, stone.z); boulder.scaling.setAll(stone.size); B.Quaternion.RotationYawPitchRollToRef(0.5, 0.3, -stone.f * stone.a, spin); boulder.rotationQuaternion.copyFrom(spin);
    // gold in and round it
    const k = stone.fly ? 1 : 0.7;
    for (let i = 0; i < 7; i++) gold.silk((u, o) => { const w = i * 0.9 + u * 4 + T * 5, tilt = i * 0.7, R = stone.size * 1.06, c = Math.cos(w) * R, z = Math.sin(w) * R; o[0] = stone.x + c * Math.cos(tilt); o[1] = stone.y + c * Math.sin(tilt); o[2] = stone.z + z; }, 0.07, k, i + 140, { fine: 1.6 });
    if (stone.fly) { for (let i = 0; i < 7; i++) gold.silk((u, o) => { const w = i * 0.9 + u * 3 - T * 7, r = stone.size * (0.95 - 0.5 * (1 - u)); o[0] = stone.x - stone.f * (1 - u) * 1.15; o[1] = stone.y + Math.sin(w) * r; o[2] = Math.cos(w) * r; }, (u) => 0.16 * (0.2 + 0.8 * u), 1.05, i + 150, { fine: 1.8 }); }
    fire.lamp(1, stone.x, stone.y + 0.35, stone.z - 0.75, 3.6 * k, 'gold');
  }

  return {
    meshes: [boulder, ...(rakhsh?.meshes || [])],
    update(q) {
      const { s, clip, hidden, frozen, dtFrames } = q;
      if (hidden) { boulder.setEnabled(false); stone = null; rakhsh?.hide(); return; }
      mane.update(dtFrames / 60, frozen);
      for (const n of nodes) n.computeWorldMatrix(true);
      const id = clip?.id || '', own = id.startsWith('ro_') && id !== 'ro_held' && id !== 'ro_prey' && s.st !== 'getup', t = s.t, f = s.f, m = s.st === 'atk' ? moveData(s.ch, s.mv) : null;
      if (!frozen) carry(own, dtFrames, (s.mv === 'quake' || s.mv === 'mountain' ? 0.8 : 1) * BALL * SIZE + 0.01, !!STRAP[id] && clip.f >= STRAP[id][0] && clip.f < STRAP[id][1]);
      shine(q, id, m); heave(q, id, m); if (s.st === 'cin' || s.st === 'thrown') rakhsh?.hide(); else rakhsh?.update(q);
      // ---- what the floor does. Every frame counts once, however long a blow stops the time
      const key = `${s.st}:${s.mv}:${clip && clip.id === 'ro_rakhsh' ? Math.floor(clip.f) : t}`, now = key !== last; last = key;
      if (!now || frozen) return;
      const floor = Math.max(0, s.y) < 0.05, r = Math.random;
      if (id === 'ro_run') {
        // The floor shakes under his run
        ['ball_l', 'ball_r'].forEach((n, i) => { const p = N[n].getAbsolutePosition(), up = p.y > 0.13; if (walked[i] && !up) { earth.puff(p.x, 0.07, p.z, { vx: -f * 0.8, vy: 0.35, size: 0.2, grow: 0.6, life: 36, thick: 0.6 }); for (let j = 0; j < 3; j++) earth.chip(p.x, 0.06, p.z, -f * r() * 1.6, 1.2 + r() * 1.4, r() - 0.5, 0.03 + r() * 0.03); } walked[i] = up; });
      }
      if (id === 'ro_rakhsh') {
        const at = Math.floor(clip.f), due = (n) => at >= n && at < n + 6 && landed < n && (landed = n);
        if (at < 40) landed = 0;
        if (due(58) || due(92)) { const big = at >= 92 ? 1.25 : 1; earth.slam(ball.x, ball.z, 0.8 * big, 6); shock(ball.x, ball.z, 0.75 * big); for (const k of [-1, 1]) earth.crack(ball.x, 0, k, 0.8 * big, 5, 130, 0.55); }
        if (due(142)) {
          blaze = { t: 0, x: ball.x, z: ball.z, f, seed: r() * 6 }; shock(ball.x, ball.z, 2.0); earth.slam(ball.x, ball.z, 1.9, 15); earth.crack(ball.x, 0, f, 2.2, 6, 150, 0.85); earth.crack(ball.x, 0, -f, 1.4, 8, 150, 0.7);
          for (let i = 0; i < 6; i++) { const k = i & 1 ? 1 : -1; earth.stand(ball.x + k * (0.5 + 0.2 * i), 0.42 + r() * 0.2, 0.2 + 0.22 * r(), 0.16 + 0.08 * r(), k * 0.3, 60 + i * 4, i % 3); }
        }
        return;
      }
      if (s.st === 'throwing') {
        if (t === 134) { earth.slam(q.opp.x, 0, 1.5, 13); for (const k of [-1, 1]) earth.crack(q.opp.x, 0, k, 1.0, 5, 90, 0.6); }     // where the other one comes down
      }
      if (s.st === 'walkF' || s.st === 'walkB') {
        // his steps leave a little dust
        ['ball_l', 'ball_r'].forEach((n, i) => { const p = N[n].getAbsolutePosition(), up = p.y > 0.085; if (walked[i] && !up) earth.puff(p.x, 0.05, p.z, { vy: 0.1, size: 0.09, grow: 0.22, life: 26, thick: 0.3 }); walked[i] = up; });
      }
      if (s.st === 'land' && t === 1) earth.slam(s.x, 0, 0.5, 2);
      if (!m) return;
      const e = m.s + m.a, sand = (n, thick, sz = 0.13) => { for (let i = 0; i < n; i++) earth.puff(ball.x + (r() - 0.5) * 0.16, ball.y + (r() - 0.5) * 0.16, ball.z + (r() - 0.5) * 0.16, { vy: 0.1, size: sz, grow: 0.28, life: 24 + r() * 12, thick }); };
      if (FLOOR[s.mv] && t === e) { earth.slam(ball.x, ball.z, FLOOR[s.mv], 5); shock(ball.x, ball.z, 0.3 + FLOOR[s.mv]); }
      switch (s.mv) {
        case 'quake': {
          const x0 = s.x + f * 0.95, len = m.reach[1] - 0.7;
          if (t === m.s) { shock(ball.x, ball.z, 1); earth.slam(ball.x, ball.z, 1.2, 9); earth.crack(x0, 0, f, len + 0.5, m.a, 95); }
          const u = t - m.s; if (u >= 0 && u < m.a) { const x1 = x0 + f * len * (u + 1) / m.a, side = u & 1 ? 1 : -1; earth.stand(x1, side * (0.10 + r() * 0.1), 0.34 + 0.24 * r() + 0.02 * u, 0.17 + 0.08 * r(), -f * (0.3 + 0.2 * r()), 40 + u, 0); earth.puff(x1, 0.12, 0, { vy: 0.7, size: 0.2, grow: 0.45, life: 34, thick: 0.5 }); if (u % 3 === 0) earth.chip(x1, 0.1, 0, f * r(), 2 + r() * 2, r() - 0.5, 0.05); }
          break;
        }
        case 'stamp':
          if (t === m.s) { shock(s.x + f * 0.3, 0, 1.2); earth.slam(s.x + f * 0.4, 0, 1.0, 6); for (const k of [-1, 1]) earth.crack(s.x + f * 0.4, 0, k, 1.2, 5, 70, 0.55); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; earth.puff(s.x + f * 0.4 + Math.cos(a) * 0.3, 0.08, Math.sin(a) * 0.25, { vx: Math.cos(a) * 4.2, vz: Math.sin(a) * 2.2, vy: 0.2, size: 0.18, grow: 0.5, life: 30, thick: 0.55 }); } }
          break;
        case 'circle': if (t > m.s - 6 && t < e + 8) { sand(2, 0.42, 0.16); if (t % 3 === 0) earth.chip(ball.x, ball.y - 0.1, ball.z, (ball.x - s.x) * 1.5, 0.6 + r(), ball.z * 1.5, 0.03); } break;
        case 'skybreak': if (t === m.s - 2) { earth.slam(s.x + f * 0.75, 0, 0.9, 10); for (let i = 0; i < 5; i++) earth.puff(s.x + f * 0.8, 0.2, 0, { vy: 2.2 + i * 0.7, size: 0.22, grow: 0.4, life: 34, thick: 0.45, late: i }); } if (t > m.s && t < e) sand(1, 0.35); break;
        case 'boulder':
          if (t === 15) { earth.slam(s.x + f * 0.55, 0, 0.8, 6); for (const k of [-1, 1]) earth.crack(s.x + f * 0.55, 0, k, 0.8, 5, 80, 0.6); }
          if (t > 15 && t < 32 && t % 3 === 0 && stone) earth.chip(stone.x + (r() - 0.5) * 0.4, stone.y - 0.25, stone.z + (r() - 0.5) * 0.3, 0, -0.3, 0, 0.03 + r() * 0.03);
          if (t === m.s) earth.puff(s.x + f * 0.8, 1.2, 0, { vx: f * 1.6, size: 0.25, grow: 0.6, life: 30, thick: 0.4 });
          break;
        case 'skyfall': {
          const at = m.sky;
          if (t === at.up) { head.at = s.x; earth.slam(s.x, 0, 1.0, 8); for (const k of [-1, 1]) earth.crack(s.x, 0, k, 0.8, 5, 70, 0.5); }
          if (t === m.s + 3) { const x = s.x + f * at.gap * 0.8; shock(x, 0, 1.6); earth.slam(x, 0, 1.6, 14); for (const k of [-1, 1]) { earth.crack(x, 0, k * f, 1.5, 5, 110, 0.75); for (let i = 0; i < 3; i++) earth.stand(x + k * (0.45 + 0.24 * i), (i & 1 ? 0.28 : -0.3) + r() * 0.1, 0.22 + 0.2 * r(), 0.16 + 0.08 * r(), k * (0.25 + 0.15 * i), 44 + i * 3, i % 3); } }
          break;
        }
        case 'riposte': if (t === m.s) { shock(s.x + f * 0.3, 0, 0.8); earth.slam(s.x + f * 0.2, 0, 0.6, 3); } break;
        case 'round': case 'shin': if (t === m.s) { const p = N[s.mv === 'round' ? 'ball_r' : 'ball_l'].getAbsolutePosition(); earth.slam(p.x, 0, 0.35, 2); } break;
        case 'lion': if (t > 6 && t < e && t % 2 === 0) earth.puff(s.x - f * 0.35, 0.08, (r() - 0.5) * 0.4, { vx: -f * 1.2, vy: 0.4, size: 0.18, grow: 0.5, life: 34, thick: 0.5 }); break;
        case 'roar': {
          // the air itself comes out of him: rings of dust that race away from his feet and his mouth
          const u = t - m.s; if (u >= 0 && u < m.a && u % 4 === 0) for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.2; earth.puff(s.x + f * 0.5, i % 3 ? 0.12 : 1.0 + 0.25 * i / 3, -0.05 + Math.sin(a) * 0.2, { vx: f * Math.cos(a) * (6.2 - 0.2 * u), vz: Math.sin(a) * 2.6, vy: i % 3 ? 0.15 : 0.05, size: 0.16, grow: 0.62, life: 26, thick: i % 3 ? 0.42 : 0.2 }); }
          if (u === 0) earth.slam(s.x + f * 0.3, 0, 0.6, 3);
          break;
        }
        case 'mountain': if (floor && t > m.s && !did) { did = true; shock(ball.x, ball.z, 1.3); earth.slam(ball.x, ball.z, 1.5, 12); earth.crack(ball.x, 0, f, 1.2, 5, 90, 0.7); earth.crack(ball.x, 0, -f, 0.9, 5, 90, 0.6); } break;
        default: if (m.heavy && SWUNG.has(s.mv) && t >= m.s - 2 && t < e && t % 2) sand(1, 0.16, 0.09);
      }
      if (t < 3) did = false;
    },
    release() { boulder.setEnabled(false); stone = null; rakhsh?.hide(); blaze = null; landed = 0; strap = 0; heat = 1; head.k = 0; head.past.length = shocks.length = 0; for (const A of arms) { A.k = 0; A.past.length = 0; } held = 1; last = ''; fresh = true; walked = [0, 0]; did = false; mane.reset(); },
  };
}
const SWUNG = new Set('cross hook crossEnd hoist crusher crusherEnd upper amace'.split(' '));
