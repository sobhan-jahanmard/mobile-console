// Rostam: the old champion of the legend, a head taller than anyone (`size`), in lion's hide and gold, with a mace nobody else can lift.
// It rests on his right shoulder until it falls. Where he strikes, the floor breaks (earth.js): dust, stones, cracks, no fire.
// Look: the owner's concept sheet, with brown eyes. Model: art/rostam/make.sh · moves: art/moves11/rostam.py
import { ownTable } from './moves.js';
import { GETUP, moveData } from './sim.js';
import { createMane } from './mane.js';
import { clamp, defineKind, smooth, withParents } from './rig.js';

const DIR = '/games/duel/assets/rostam/', PI = Math.PI;
const SIZE = 1.2, SHAFT = 0.66, BALL = 0.172, POMMEL = 0.43;       // the size is also in sim.js; the rest is the mace, in the size of the model

// Shipped with the app, like Kaveh: not part of the downloadable packs.
export async function loadRostam() {
  const [glb, cloth] = await Promise.all(['rostam.glb', 'rostam2.jpg'].map(async (f) => {
    const r = await fetch(DIR + f);
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return r.arrayBuffer();
  }));
  return { glb, cloth };
}

const ATK = ownTable('ro_', 'jab jab2 hook cross crossEnd topple kick round cjab lowkick sweep backhand backhand2 crusher shin stepkick stepEnd tread '
  + 'dashatk dashkick apunch amace akick wakeLow lion stamp circle roar mountain ult', {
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

export const rostamKind = (earth) => defineKind('rostam', {
  body: 'RostamBody', size: SIZE, edge: 0.45, drape: { f: 0.11, b: 0.10, thigh: 0.135, lift: 0.9 }, atk: ATK, pose, own: 'ro_', idle: 'ro_idle', intro: 'ro_intro', win: 'ro_win',
  throwing: 'ro_grab', thrown: 'ro_held', airTime: 50, tips: [['weapon_r', 0.17, SHAFT]],
  look: (body) => championLook(body, earth),
});

const LOCKS = [
  { bones: ['hair_b_1', 'hair_b_2', 'hair_b_3'], stiff: [0.10, 0.035], fall: 0.5, damp: 0.90 },
  { bones: ['hair_l_1', 'hair_l_2', 'hair_l_3'], stiff: [0.12, 0.045], fall: 0.5, damp: 0.89 },
  { bones: ['hair_r_1', 'hair_r_2', 'hair_r_3'], stiff: [0.12, 0.045], fall: 0.5, damp: 0.89 },
  { bones: ['beard_1', 'beard_2'], stiff: [0.30, 0.14], fall: 0.4, damp: 0.86 },
];
const BODY = [['spine_02', 'neck_01', 0.17], ['upperarm_l', 'upperarm_r', 0.12], ['neck_01', 'head', 0.09]].map(([a, b, r]) => [a, b, r * SIZE]);
// Blows after which the ball of the mace meets the floor, and how hard
const FLOOR = { crusher: 0.55, topple: 0.35, sweep: 0.35 };

function championLook({ B, N, outer }, earth) {
  const mane = createMane(B, N, LOCKS, BODY), mace = N.R_Mace, space = mace.parent;
  const nodes = withParents(N, ['weapon_r', 'grip_r', 'hand_l', 'upperarm_l', 'upperarm_r', 'pelvis', 'ball_l', 'ball_r']);
  mace.rotationQuaternion ??= B.Quaternion.Identity();
  const inv = new B.Matrix(), g = new B.Vector3(), d = new B.Vector3(), x = new B.Vector3(), z = new B.Vector3(), loose = new B.Vector3(), ball = new B.Vector3(), UP = B.Axis.Y, EDGE = B.Axis.X;
  const kept = new B.Vector3(0, 1, 0);
  let held = 1, last = '', walked = [0, 0], fresh = true, did = false;

  /** The clip says where the mace points. The clips he shares with the others (being hit, falling, lying) know nothing of it:
   *  there it hangs from his fist, away from the body, and never sinks into the floor. */
  function carry(own, dt, low) {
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

  return {
    meshes: [],
    update({ s, clip, hidden, frozen, dtFrames }) {
      if (hidden) return;
      mane.update(dtFrames / 60, frozen);
      for (const n of nodes) n.computeWorldMatrix(true);
      const id = clip?.id || '', own = id.startsWith('ro_') && id !== 'ro_held' && id !== 'ro_prey' && s.st !== 'getup', t = s.t, f = s.f, m = s.st === 'atk' ? moveData(s.ch, s.mv) : null;
      if (!frozen) carry(own, dtFrames, (s.mv === 'quake' || s.mv === 'mountain' || id === 'ro_labours' ? 0.8 : 1) * BALL * SIZE + 0.01);
      // ---- what the floor does. Every frame counts once, however long a blow stops the time
      const key = `${s.st}:${s.mv}:${clip && clip.id === 'ro_labours' ? Math.floor(clip.f) : t}`, now = key !== last; last = key;
      if (!now || frozen) return;
      const floor = Math.max(0, s.y) < 0.05, r = Math.random;
      if (id === 'ro_labours' && s.st !== 'thrown') {
        const at = Math.floor(clip.f);
        if (at === 160 || at === 161 && !did) { did = true; earth.slam(ball.x, ball.z, 1.7, 14); earth.crack(ball.x, 0, f, 1.7, 6, 130, 0.8); earth.crack(ball.x, 0, -f, 1.2, 8, 130, 0.7); for (let i = 0; i < 7; i++) earth.stand(ball.x + (i - 3) * 0.24, (i & 1 ? 0.3 : -0.34) + r() * 0.1, 0.22 + 0.3 * r(), 0.16 + 0.1 * r(), (i - 3) * -0.16, 46 + i * 3, i % 3); }
        if (at < 150) did = false;
        if (at > 164 && at % 9 === 0) earth.puff(s.x + (r() - 0.3) * 2 * f, 0.1, 0.3 + r() * 0.5, { vy: 0.12, vx: 0.15 * f, size: 0.5, grow: 0.7, life: 80, thick: 0.22 });
        return;
      }
      if (s.st === 'throwing' && t === 68) { const p = N.hand_l.getAbsolutePosition(); earth.slam(p.x + (p.x > s.x ? 0.3 : -0.3), p.z, 1.4, 12); }     // where he throws the other down; he has turned round meanwhile
      if (s.st === 'walkF' || s.st === 'walkB') {
        // his steps leave a little dust
        ['ball_l', 'ball_r'].forEach((n, i) => { const p = N[n].getAbsolutePosition(), up = p.y > 0.085; if (walked[i] && !up) earth.puff(p.x, 0.05, p.z, { vy: 0.1, size: 0.09, grow: 0.22, life: 26, thick: 0.3 }); walked[i] = up; });
      }
      if (s.st === 'land' && t === 1) earth.slam(s.x, 0, 0.5, 2);
      if (!m) return;
      const e = m.s + m.a, sand = (n, thick, sz = 0.13) => { for (let i = 0; i < n; i++) earth.puff(ball.x + (r() - 0.5) * 0.16, ball.y + (r() - 0.5) * 0.16, ball.z + (r() - 0.5) * 0.16, { vy: 0.1, size: sz, grow: 0.28, life: 24 + r() * 12, thick }); };
      if (FLOOR[s.mv] && t === e) earth.slam(ball.x, ball.z, FLOOR[s.mv], 5);
      switch (s.mv) {
        case 'quake': {
          const x0 = s.x + f * 0.95, len = m.reach[1] - 0.7;
          if (t === m.s) { earth.slam(ball.x, ball.z, 1.2, 9); earth.crack(x0, 0, f, len + 0.5, m.a, 95); }
          const u = t - m.s; if (u >= 0 && u < m.a) { const x1 = x0 + f * len * (u + 1) / m.a, side = u & 1 ? 1 : -1; earth.stand(x1, side * (0.10 + r() * 0.1), 0.34 + 0.24 * r() + 0.02 * u, 0.17 + 0.08 * r(), -f * (0.3 + 0.2 * r()), 40 + u, 0); earth.puff(x1, 0.12, 0, { vy: 0.7, size: 0.2, grow: 0.45, life: 34, thick: 0.5 }); if (u % 3 === 0) earth.chip(x1, 0.1, 0, f * r(), 2 + r() * 2, r() - 0.5, 0.05); }
          break;
        }
        case 'stamp':
          if (t === m.s) { earth.slam(s.x + f * 0.4, 0, 1.0, 6); for (const k of [-1, 1]) earth.crack(s.x + f * 0.4, 0, k, 1.2, 5, 70, 0.55); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; earth.puff(s.x + f * 0.4 + Math.cos(a) * 0.3, 0.08, Math.sin(a) * 0.25, { vx: Math.cos(a) * 4.2, vz: Math.sin(a) * 2.2, vy: 0.2, size: 0.18, grow: 0.5, life: 30, thick: 0.55 }); } }
          break;
        case 'circle': if (t > m.s - 6 && t < e + 8) { sand(2, 0.42, 0.16); if (t % 3 === 0) earth.chip(ball.x, ball.y - 0.1, ball.z, (ball.x - s.x) * 1.5, 0.6 + r(), ball.z * 1.5, 0.03); } break;
        case 'skybreak': if (t === m.s - 2) { earth.slam(s.x + f * 0.75, 0, 0.9, 10); for (let i = 0; i < 5; i++) earth.puff(s.x + f * 0.8, 0.2, 0, { vy: 2.2 + i * 0.7, size: 0.22, grow: 0.4, life: 34, thick: 0.45, late: i }); } if (t > m.s && t < e) sand(1, 0.35); break;
        case 'lion': if (t > 6 && t < e && t % 2 === 0) earth.puff(s.x - f * 0.35, 0.08, (r() - 0.5) * 0.4, { vx: -f * 1.2, vy: 0.4, size: 0.18, grow: 0.5, life: 34, thick: 0.5 }); break;
        case 'roar': {
          // the air itself comes out of him: rings of dust that race away from his feet and his mouth
          const u = t - m.s; if (u >= 0 && u < m.a && u % 4 === 0) for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.2; earth.puff(s.x + f * 0.5, i % 3 ? 0.12 : 1.0 + 0.25 * i / 3, -0.05 + Math.sin(a) * 0.2, { vx: f * Math.cos(a) * (6.2 - 0.2 * u), vz: Math.sin(a) * 2.6, vy: i % 3 ? 0.15 : 0.05, size: 0.16, grow: 0.62, life: 26, thick: i % 3 ? 0.42 : 0.2 }); }
          if (u === 0) earth.slam(s.x + f * 0.3, 0, 0.6, 3);
          break;
        }
        case 'mountain': if (floor && t > m.s && !did) { did = true; earth.slam(ball.x, ball.z, 1.5, 12); earth.crack(ball.x, 0, f, 1.2, 5, 90, 0.7); earth.crack(ball.x, 0, -f, 0.9, 5, 90, 0.6); } break;
        default: if (m.heavy && SWUNG.has(s.mv) && t >= m.s - 2 && t < e && t % 2) sand(1, 0.16, 0.09);
      }
      if (t < 3) did = false;
    },
    release() { held = 1; last = ''; fresh = true; walked = [0, 0]; did = false; mane.reset(); },
  };
}
const SWUNG = new Set('cross hook crossEnd backhand backhand2 hoist crusher crusherEnd upper amace wakeRise dashatk'.split(' '));
