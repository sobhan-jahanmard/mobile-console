// Sohrab: Rostam's young son, in blue and dark leather with the winged horse on his chest, and a spear longer than he is. What Zahhak
// carries in red he carries in blue: a silk of light (redlight.js, fistlight.js) round his fists and along the spear. Wings of air (wind.js) and
// a little dust (earth.js) go with it. The spear can leave his hand and always comes back.
// Look: the owner's concept sheet. Model: art/sohrab/make.sh · moves: art/moves11/sohrab.py
import { ownTable } from './moves.js';
import { GETUP, moveData } from './sim.js';
import { GRABS } from './grabs.js';
import { createFistlight } from './fistlight.js';
import { createMane } from './mane.js';
import { createRibbon, ribbonTexture } from './ribbon.js';
import { writeVertices } from './buffers.js';
import { clamp, defineKind, lerp, smooth, withParents } from './rig.js';

const DIR = '/games/duel/assets/sohrab/', PI = Math.PI;
const TIP = 1.12, BUTT = 0.90;                       // from the grip to the point and to the other end (art/sohrab/arms.py)

// Shipped with the app, like Kaveh: not part of the downloadable packs.
export async function loadSohrab() {
  const [glb, cloth] = await Promise.all(['sohrab.glb', 'sohrab2.jpg'].map(async (f) => {
    const r = await fetch(DIR + f);
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return r.arrayBuffer();
  }));
  return { glb, cloth };
}

// reach: how far the body goes; the spear slides through his hands when the rival is nearer than its point
const spear = (names, reach = 0.85) => Object.fromEntries(names.split(' ').map((n) => [n, { clip: 'so_' + n, reach }]));
const ATK = ownTable('so_', 'jab cjab apunch kick round lowkick shin stepkick stepEnd heel akick wakeLow dashkick ult', {
  ...spear('jab2 butt cross crossEnd topple poke poke2 poke3 gaff chop chopEnd upper sweep alance wakeRise dashatk gallop rearup hooves vault falcon'),
  javelin: { clip: 'so_javelin', mute: true, reach: 0.8 }, wheel: { clip: 'so_wheel', reach: 0.9 },
  throw: { clip: 'so_grab', map: (m) => [[0, 0], [m.s, 8], [m.s + m.a, 11], [m.s + m.a + m.r, 0]] },
});

// He tucks his legs in, rolls over one shoulder and is up in a crouch
function pose(s, cin) {
  if (s.st !== 'getup' || cin) return null;
  const e = (a, b) => smooth((s.t - a) / (b - a)), sg = s.pn ? -1 : 1, t = s.t;
  return { id: 'so_jump', f: t < 17 ? 28 : 49 + 15 * clamp((t - 17) / (GETUP - 17), 0, 1), b: 4, yaw: s.pn ? PI * (1 - e(8, 20)) : 0, pitch: s.pn ? sg * 90 * (1 - e(4, 17)) : 90 + 270 * e(3, 18), rise: 0.30 * Math.sin(PI * clamp((t - 3) / 15, 0, 1)) };
}

export const sohrabKind = (wind, earth, fire, blue) => defineKind('sohrab', {
  body: 'SohrabBody', edge: 0.4, drape: { f: 0.14, b: 0.10, thigh: 0.115, lift: 1.3 }, atk: ATK, pose, own: 'so_', idle: 'so_idle', intro: 'so_intro', win: 'so_win',
  throwing: 'so_grab', thrown: 'so_held', airTime: 50,
  look: (body) => riderLook(body, wind, earth, fire, blue),
});

const LOCKS = [
  { bones: ['hair_b_1', 'hair_b_2', 'hair_b_3'], stiff: [0.10, 0.04], fall: 0.4, damp: 0.92 },
  { bones: ['hair_l_1', 'hair_l_2', 'hair_l_3'], stiff: [0.12, 0.05], fall: 0.4, damp: 0.91 },
  { bones: ['hair_r_1', 'hair_r_2', 'hair_r_3'], stiff: [0.12, 0.05], fall: 0.4, damp: 0.91 },
];
const BODY = [['spine_02', 'neck_01', 0.15], ['upperarm_l', 'upperarm_r', 0.10], ['neck_01', 'head', 0.08]];

// The ribbons on the spear, one set for both outfits
let mats = null;
function materials(B, scene) {
  if (mats && mats.scene === scene) return mats;
  const cloth = (name, base, trim) => {
    const m = new B.PBRMaterial(name, scene);
    m.albedoTexture = ribbonTexture(B, scene, 32, 128, (u, v) => { const e = Math.min(u, 1 - u); return e < 0.07 || (e > 0.13 && e < 0.17) || v > 0.97 ? trim : base.map((c) => c * (0.82 + 0.18 * Math.sin(u * 17 + v * 5))); });
    Object.assign(m, { metallic: 0, roughness: 0.68, environmentIntensity: 0.9, maxSimultaneousLights: 7, backFaceCulling: false, twoSidedLighting: true });
    return m;
  };
  mats = { scene, knot: [cloth('sohrabRibbon', [28, 58, 150], [206, 164, 92]), cloth('sohrabRibbon2', [150, 26, 34], [206, 210, 216])] };
  return mats;
}

/** The long ribbon between his hand and the spear in flight: a strip that sags a little and waves */
function createLine(B, scene, pair) {
  const SEG = 24, P = new Float32Array((SEG + 1) * 6), N = new Float32Array((SEG + 1) * 6), uv = [], idx = [], mesh = new B.Mesh('sohrab cape line', scene);
  for (let i = 0; i <= SEG; i++) { uv.push(0, i / SEG, 1, i / SEG); if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  mesh.setVerticesData('position', P, true); mesh.setVerticesData('normal', N, true); mesh.setVerticesData('uv', uv); mesh.setIndices(idx);
  Object.assign(mesh, { material: pair[0], isPickable: false, alwaysSelectAsActiveMesh: true, doNotSyncBoundingInfo: true }); mesh.setEnabled(false);
  return {
    mesh,
    draw(a, b, t, skin) {
      mesh.material = pair[skin ? 1 : 0]; if (!mesh.isEnabled()) mesh.setEnabled(true);
      const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), sag = 0.05 + 0.05 * len;
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG, k = Math.sin(PI * u), w = 0.05 * k * Math.min(1, len), x = lerp(a.x, b.x, u), y = lerp(a.y, b.y, u) - sag * k + w * Math.sin(u * 11 - t * 0.7), z = lerp(a.z, b.z, u) + w * Math.cos(u * 9 - t * 0.6), r = 0.6 * Math.sin(u * 6 - t * 0.3), c = 0.024 * Math.cos(r), s = 0.024 * Math.sin(r);
        P.set([x, y + c, z + s, x, y - c, z - s], i * 6); N.set([0, Math.sin(r), -Math.cos(r), 0, Math.sin(r), -Math.cos(r)], i * 6);
      }
      writeVertices(mesh, { position: P, normal: N });
    },
    hide() { if (mesh.isEnabled()) mesh.setEnabled(false); },
  };
}

// The finisher, in frames of its scene: the spear leaves the hand, comes down out of the sky, stands in the floor, flies back
const STORM = { up: 130, down: 154, land: 166, call: 184, home: 192 };

// What carries the light: his hands, or the spear. The strong blows are brighter and leave more behind
const HANDS = { cjab: 'r', jab2: 'l', upper: 'r', apunch: 'r', round: '', kick: '' };
const SPEAR = new Set('butt cross crossEnd topple poke poke2 poke3 gaff chop chopEnd sweep alance wakeRise dashatk javelin gallop rearup hooves wheel vault falcon'.split(' '));
const STRONG = new Set('butt crossEnd topple poke3 gaff chop chopEnd upper alance javelin gallop rearup hooves wheel vault falcon'.split(' '));

function riderLook({ B, scene, N, outer }, wind, earth, fire, blue) {
  const mane = createMane(B, N, LOCKS, BODY), lance = N.S_Spear, space = lance.parent, K = materials(B, scene);
  const nodes = withParents(N, ['weapon_r', 'grip_r', 'hand_l', 'hand_r', 'upperarm_l', 'upperarm_r', 'pelvis', 'spine_03', 'ball_l', 'ball_r', 'lowerarm_l', 'lowerarm_r', 'middle_01_l', 'middle_01_r']), ends = ['spear_knot', 'spear_tip'].map((n) => N[n]);
  const tails = [[0.52, 0.055, 0], [0.40, 0.05, 2.3]].map(([length, width, phase], i) => createRibbon(B, scene, { name: 'sohrab cape ' + i, at: N.spear_knot, nodes: N, materials: K.knot, length, width, width2: width * 1.2, wind: 6.5, weight: 6.5, phase, caps: 2 }));
  const line = createLine(B, scene, K.knot);
  lance.rotationQuaternion ??= B.Quaternion.Identity();
  const v3 = () => new B.Vector3(), inv = new B.Matrix(), g = v3(), d = v3(), x = v3(), z = v3(), loose = v3(), kept = new B.Vector3(0, 1, 0), tip = v3(), tail = v3(), away = v3(), UP = B.Axis.Y, EDGE = B.Axis.X;
  let held = 1, slid = 0, flown = 0, last = '', fresh = true, did = false, walked = [0, 0];

  /** Puts the spear into the hand, or on the way it flies. way: null or { x, y, z (where the point is), dx, dy, dz (where it looks), fast }
   *  turn: null or the direction it is turned to in the hand · most: the furthest x the point may reach in front of him */
  function carry(own, dt, f, way, turn, most) {
    held = clamp(held + (own ? 0.2 : -0.16) * dt, 0, 1); if (fresh) held = own ? 1 : 0;
    N.grip_r.getWorldMatrix().getTranslationToRef(g);
    const a = N.upperarm_l.getAbsolutePosition(), b = N.upperarm_r.getAbsolutePosition(), l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    // The clips he shares with the others know nothing of the spear: there it leans back over his right side, away from the body
    loose.set((b.x - a.x) / l * 0.45 - f * 0.40, 0.75, (b.z - a.z) / l * 0.45).normalize();
    const lag = fresh ? 1 : 1 - Math.pow(0.8, dt), k = smooth(held);
    kept.x += (loose.x - kept.x) * lag; kept.y += (loose.y - kept.y) * lag; kept.z += (loose.z - kept.z) * lag; kept.normalize();
    if (turn) d.copyFrom(turn); else { B.Vector3.TransformNormalToRef(UP, N.weapon_r.getWorldMatrix(), d); if (d.lengthSquared() < 1e-9) d.copyFrom(kept); }
    d.normalize();
    if (k < 1) { d.scaleInPlace(k); d.addInPlaceFromFloats(kept.x * (1 - k), kept.y * (1 - k), kept.z * (1 - k)); if (d.lengthSquared() < 0.01) d.set(-f, 0.2, 0); d.normalize(); }
    // neither end goes into the floor
    const lowest = (0.035 - g.y) / TIP, highest = Math.max(lowest, (g.y - 0.03) / BUTT), want = clamp(d.y, Math.min(0.98, lowest), Math.max(-0.98, highest));
    if (Math.abs(want - d.y) > 1e-4) { const h = Math.hypot(d.x, d.z), r = Math.sqrt(Math.max(0, 1 - want * want)) / (h || 1); if (h < 1e-3) d.set(f * Math.sqrt(1 - want * want), want, 0); else d.set(d.x * r, want, d.z * r); }
    if (!own) kept.copyFrom(d);
    // a rival nearer than the point: the shaft slides back through the hand, until the end that strikes only touches them
    const front = d.x * f, end = front > 0 ? TIP : -BUTT, dx = Math.abs(front), over = (g.x + d.x * end - most) * f, side = Math.abs(g.z + d.z * end);
    const goal = most === null || way ? 0 : clamp(over / Math.max(dx, 0.3), 0, 0.56) * smooth((dx - 0.35) / 0.3) * smooth((0.75 - side) / 0.35) * Math.sign(front);
    slid = fresh ? goal : lerp(slid, goal, 1 - Math.pow(0.45, dt));
    g.x -= d.x * slid; g.y -= d.y * slid; g.z -= d.z * slid;
    flown = fresh ? 0 : way ? Math.min(1, flown + dt * (way.fast || 0.22)) : Math.max(0, flown - dt * 0.3);
    if (way) { away.set(way.dx, way.dy, way.dz).normalize(); carry.x = way.x; carry.y = way.y; carry.z = way.z; }
    if (flown > 0) {
      const q = smooth(flown); d.scaleInPlace(1 - q); d.addInPlaceFromFloats(away.x * q, away.y * q, away.z * q); if (d.lengthSquared() < 0.01) d.copyFrom(away); d.normalize();
      g.set(lerp(g.x, carry.x - away.x * TIP, q), lerp(g.y, carry.y - away.y * TIP, q), lerp(g.z, carry.z - away.z * TIP, q));
    }
    tip.set(g.x + d.x * TIP, g.y + d.y * TIP, g.z + d.z * TIP); tail.set(g.x - d.x * BUTT, g.y - d.y * BUTT, g.z - d.z * BUTT);
    // into the space of the model, which may be mirrored
    B.Vector3.TransformNormalToRef(EDGE, N.weapon_r.getWorldMatrix(), x); space.getWorldMatrix().invertToRef(inv);
    B.Vector3.TransformCoordinatesToRef(g, inv, lance.position); B.Vector3.TransformNormalToRef(d, inv, d); B.Vector3.TransformNormalToRef(x, inv, x); d.normalize();
    x.subtractInPlace(z.copyFrom(d).scaleInPlace(B.Vector3.Dot(x, d))); if (x.lengthSquared() < 1e-9) { x.set(d.y, -d.x, 0.01); x.subtractInPlace(z.copyFrom(d).scaleInPlace(B.Vector3.Dot(x, d))); } x.normalize();
    B.Vector3.CrossToRef(x, d, z); B.Quaternion.RotationQuaternionFromAxisToRef(x, d, z, lance.rotationQuaternion);
    lance.computeWorldMatrix(true); for (const n of ends) n.computeWorldMatrix(true);
    fresh = false;
  }

  // ---- the blue light
  const { arms, follow, fist, wake, pillar } = createFistlight(N, blue), point = { past: [] }, shaft = [0, 1, 2, 3, 4].map(() => [0, 0, 0]);
  let heat = 1, power = 0, seen = 0;
  const part = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  /** Threads that run along the spear, from the hand to the point */
  function along(k, T, n = 5) {
    if (k < 0.03) return;
    for (let i = 0; i < n; i++) {
      const w0 = i * 6.283 / n + T * 6, r0 = 0.036 + 0.010 * (i % 3);
      blue.silk((u, o) => { const q = u * 0.97 + 0.03, w = w0 + u * 9, r = r0 * (1.15 - 0.5 * u), x = q * 4, j = Math.min(3, Math.floor(x)), v = x - j, a = shaft[j], b = shaft[j + 1]; o[0] = a[0] + (b[0] - a[0]) * v + Math.sin(w) * r * 0.5; o[1] = a[1] + (b[1] - a[1]) * v + Math.sin(w) * r; o[2] = a[2] + (b[2] - a[2]) * v + Math.cos(w) * r; }, 0.05, k * (0.7 + 0.4 * Math.sin(T * 11 + i * 2)), i + 21, { fine: 1.6 });
    }
    blue.glow(tip.x, tip.y, tip.z - 0.08, 0.24, k * 0.42);
  }
  /** An arc drawn round him, up to the angle turn */
  function arc(x, y0, f, turn, k, T, wide = 1) {
    for (let i = 0; i < 9 && k > 0.02; i++) {
      const r = (0.92 + 0.085 * i) * wide, y = y0 + 0.05 * Math.sin(i * 2.2), span = 2.7 - 0.12 * i;
      blue.silk((u, o) => { const w = turn - span * (1 - u), q = r + 0.05 * Math.sin(u * 7 + i + T * 6); o[0] = x + f * Math.cos(w) * q; o[1] = Math.max(0.04, y + 0.10 * Math.sin(w * 1.2 + 0.4) + 0.03 * Math.sin(u * 9 + i * 2)); o[2] = Math.sin(w) * q * 0.62; }, (u) => 0.16 * (0.25 + u), k * 1.2, i + 40, { fine: 1.7 });
    }
  }
  /** Light that winds up round a body that rises */
  function whirl(x, y, f, k, T) {
    for (let i = 0; i < 9 && k > 0.02; i++) blue.silk((u, o) => { const w = i * 0.7 + u * 4.8 + T * 6 * f, r = 0.42 + 0.22 * u + 0.05 * (i % 3); o[0] = x + Math.cos(w) * r; o[1] = y + 0.1 + u * 1.9 * k; o[2] = Math.sin(w) * r * 0.8; }, (u) => 0.17 * (1 - 0.5 * u), k * 1.05, i + 80, { fine: 1.7 });
  }
  /** Light that streams back from the point; (x, y): the way it flies */
  function stream(x, y, long, k, T) {
    const l = Math.hypot(x, y) || 1; x /= l; y /= l;
    for (let i = 0; i < 8 && k > 0.02; i++) blue.silk((u, o) => { const b = 1 - u, w = i * 0.8 + b * 3 + T * 8, r = 0.04 + 0.20 * b, q = Math.sin(w) * r; o[0] = tip.x - x * b * long - y * q; o[1] = Math.max(0.03, tip.y - y * b * long + x * q); o[2] = tip.z + Math.cos(w) * r; }, (u) => 0.13 * (0.4 + 0.6 * u), k * 1.1, i + 90, { fine: 1.8 });
  }
  /** The spear turned in a circle: strips that follow both ends round c */
  function disc(c, f, a0, k, T) {
    for (let i = 0; i < 10 && k > 0.02; i++) {
      const R = 0.62 + 0.10 * (i % 5), from = a0 + (i & 1 ? PI : 0);
      blue.silk((u, o) => { const a = from - 2.3 * (1 - u), r = R + 0.03 * Math.sin(u * 8 + i + T * 7); o[0] = c.x + f * 0.42 * Math.cos(a) * r; o[1] = Math.max(0.03, c.y + Math.sin(a) * r); o[2] = c.z + 0.9 * Math.cos(a) * r; }, (u) => 0.15 * (0.2 + 0.8 * u), k * 1.15, i + 100, { fine: 1.7 });
    }
    blue.glow(c.x, c.y, c.z - 0.1, 0.55, k * 0.45);
  }

  function shine(s, id, t, f, m, opp, dist, frozen, dt, index) {
    const T = blue.time, act = m && !m.ult, end = m ? m.s + m.a : 0, strong = STRONG.has(s.mv), scene_ = id === 'so_storm';
    heat = lerp(heat, frozen || s.st === 'ko' ? 0 : s.st === 'down' || s.st === 'thrown' ? 0.35 : 1, 1 - Math.pow(0.88, dt));
    const jumped = Math.abs(s.x - seen) > 0.6; seen = s.x;
    const c = N.grip_r.getAbsolutePosition(); for (let i = 0; i < 5; i++) { const u = i / 4, q = shaft[i]; q[0] = lerp(g.x, tip.x, u); q[1] = lerp(g.y, tip.y, u); q[2] = lerp(g.z, tip.z, u); }
    if (jumped) point.past.length = 0; point.past.unshift([tip.x, tip.y, tip.z]); if (point.past.length > 11) point.past.pop();
    const swell = act ? smooth(part(t, m.s * 0.15, m.s * 0.8)) * (1 - smooth(part(t, end + 4, end + 18))) : 0;
    // how much of it is in the spear
    let want = act && SPEAR.has(s.mv) ? swell * (strong ? 1 : 0.6) : 0;
    if (scene_) want = t < 100 ? 0.85 : t < STORM.up ? 1.1 : t < STORM.land + 10 ? 1.3 : 0.5; else if (s.st === 'throwing') want = 0.35 + 0.7 * smooth(part(t, 66, 84)) * (1 - part(t, 90, 104)); else if (id === 'so_intro') want = 0.8 * smooth(part(t, 14, 24)) * (1 - part(t, 46, 60)); else if (id === 'so_win') want = 0.6 * smooth(part(t, 14, 30));
    power = lerp(power, want, 1 - Math.pow(0.55, dt));
    for (const A of arms) {
      follow(A, s, jumped);
      const uses = act && !!HANDS[s.mv]?.includes(A.s), hold = A.s === 'r' ? 0.75 : 0.45;
      A.k = lerp(A.k, Math.max(uses ? swell * (strong ? 1 : 0.6) : 0, want * hold), 1 - Math.pow(0.55, dt));
      if (heat < 0.05) continue;
      fist(A, heat * (0.42 + 0.85 * A.k) * fire.flicker(), A.k > 0.42, T);
      if (uses && t > m.s - 4 && t < end + 5 && !frozen) wake(A, heat * (strong ? 1.15 : 0.7), strong ? 0.15 : 0.085);
      fire.lamp(A.k > 0.5 ? 1 : index, A.p[0] + f * 0.05, A.p[1], A.p[2] - 0.25, heat * (0.16 + 2.2 * A.k * A.k) * fire.flicker(), 'blue');
    }
    if (heat < 0.05 || frozen) return;
    along(heat * power, T, power > 0.7 ? 5 : 3); if (power > 0.3) fire.lamp(1, tip.x - f * 0.25, tip.y, tip.z - 0.4, 1.6 * power, 'blue');
    if (scene_) {
      const lift = smooth(part(t, 104, 112)) * (1 - smooth(part(t, 150, 162))), fall = smooth(part(t, STORM.down, STORM.down + 3)) * (1 - smooth(part(t, STORM.land + 2, STORM.land + 12))), out = smooth(part(t, STORM.land - 1, STORM.land + 3)) * (1 - smooth(part(t, STORM.land + 8, STORM.land + 24)));
      for (const n of [24, 42, 60, 82]) if (t >= n - 3 && t < n + 8) wake(point, 1.25, 0.18);
      if (lift > 0.02 && opp) { whirl(opp.x, 0, f, lift, T); fire.lamp(1, opp.x, 1.0, -0.6, 3.6 * lift, 'blue'); }
      if (fall > 0.02) stream(way.dx, way.dy, 2.2, fall * 1.2, T);
      if (out > 0.02 && opp) { pillar(opp.x - 0.24, 0.10, 2.6 * out, out, T, 1); pillar(opp.x + 0.26, -0.12, 2.2 * out, out, T, 4); fire.lamp(1, opp.x, 0.7, -0.55, 6 * out, 'blue'); }
      return;
    }
    if (id === 'so_intro') { disc(c, f, PI / 2 - 2 * PI * smooth((t - 18) / 26), smooth(part(t, 18, 24)) * (1 - smooth(part(t, 40, 48))) * 1.2, T); return; }
    if (!act) return;
    const after = (n = 12) => smooth(part(t, m.s - 3, m.s + 1)) * (1 - smooth(part(t, end, end + n)));
    if (SPEAR.has(s.mv) && !['javelin', 'wheel', 'hooves'].includes(s.mv) && t > m.s - 5 && t < end + 5) wake(point, heat * (strong ? 1.2 : 0.8), strong ? 0.17 : 0.10);
    switch (s.mv) {
      case 'javelin': { const k = smooth(part(t, m.s - 2, m.s + 3)) * (1 - smooth(part(t, end - 3, end + 6))); stream(f * (t < (m.s + end) / 2 ? 1 : -1), 0, 1.2, k, T); fire.lamp(1, tip.x, tip.y, -0.45, 3.4 * k, 'blue'); break; }
      case 'gallop': { const k = smooth(part(t, 6, m.s)) * (1 - smooth(part(t, end, end + 12))); stream(f, 0, 1.7, k, T); fire.lamp(1, tip.x, tip.y, -0.45, 3 * k, 'blue'); break; }
      case 'rearup': case 'wakeRise': { const k = after(16); whirl(s.x, s.y, f, k, T); fire.lamp(1, s.x + f * 0.3, s.y + 1, -0.7, 3.4 * k, 'blue'); break; }
      case 'hooves': case 'sweep': { const k = after(11) * (s.mv === 'sweep' ? 0.55 : 1), turn = lerp(-1.9, 2.0, smooth(part(t, m.s - 4, end + 1))); arc(s.x, 0.20, f, turn, k, T, s.mv === 'sweep' ? 0.85 : 1); fire.lamp(1, s.x + f * Math.cos(turn) * 1.2, 0.5, Math.sin(turn) * 0.8 - 0.3, 3 * k, 'blue'); break; }
      case 'wheel': { const k = after(9); disc(c, f, (t - m.s) * 0.46, k * 1.5, T); fire.lamp(1, c.x + f * 0.3, c.y, c.z - 0.6, 3.4 * k, 'blue'); break; }
      case 'vault': {
        const up = smooth(part(t, m.up - 2, m.up + 2)) * (1 - smooth(part(t, m.up + 8, m.up + 22))), k = after(12); pillar(s.x + f * 0.1, 0.05, 1.9 * up, up, T, 2);
        if (k > 0.02) stream(-f * 0.5, -1, 1.3, k, T); fire.lamp(1, k > up ? tip.x : s.x, k > up ? 0.6 : 0.5, -0.5, 3.6 * Math.max(k, up), 'blue'); break;
      }
      case 'falcon': { const k = after(8); stream(f * 0.65, -1, 1.6, k, T); fire.lamp(1, tip.x, tip.y, -0.45, 3.2 * k, 'blue'); break; }
    }
  }

  // Where the spear is when it is not in his hand
  const way = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, fast: 0.22 }, spin = v3();
  function flight(s, id, t, f, m, opp) {
    if (s.mv === 'javelin' && m && t >= m.s && t < m.s + m.a) {
      const u = Math.min(1, (t - m.s) / (m.a - 1));
      return Object.assign(way, { x: s.x + f * Math.max(1.25, 0.6 + (m.reach[1] - 0.6) * Math.sin(PI * u) ** 1.2), y: 1.34 + 0.05 * Math.sin(u * 9), z: 0, dx: f, dy: 0.03 * Math.cos(u * 9), dz: 0.05 * Math.sin(u * 12), fast: 0.4 });
    }
    if (id === 'so_storm' && opp) {
      const S = STORM;
      if (t < S.up || t >= S.home) return null;
      if (t < S.down) { const u = (t - S.up) / 13; return Object.assign(way, { x: s.x + f * (0.6 + 1.2 * u), y: 3.0 + 5.5 * u, z: 0, dx: f * 0.22, dy: 1, dz: 0, fast: 0.5 }); }
      if (t < S.call) { const u = clamp((t - S.down) / (S.land - S.down), 0, 1); return Object.assign(way, { x: opp.x - f * 0.10 - f * 0.9 * (1 - u), y: 0.0 + 7.5 * (1 - u) ** 1.4, z: -0.16, dx: f * 0.13, dy: -1, dz: 0.05, fast: 1 }); }
      return null;
    }
    return null;
  }
  function turning(s, id, t, f, m) {
    if (s.mv === 'wheel' && m && t > m.s - 5 && t < m.s + m.a + 3) { const a = (t - m.s) * 0.46; return spin.set(f * 0.42 * Math.cos(a), Math.sin(a), 0.9 * Math.cos(a)); }
    if (id === 'so_intro' && t > 18 && t < 44) { const a = 2 * PI * smooth((t - 18) / 26); return spin.set(f * Math.sin(a), Math.cos(a), 0.18 * Math.sin(a)); }
    return null;
  }

  return {
    meshes: [...tails.map((q) => q.mesh), line.mesh],
    update({ s, opp, dist, clip, hidden, frozen, dtFrames, index }) {
      if (hidden) { line.hide(); for (const q of tails) q.update(dtFrames / 60, s.f, { skin: s.sk | 0, hidden, frozen }); return; }
      mane.update(dtFrames / 60, frozen);
      for (const n of nodes) n.computeWorldMatrix(true);
      const id = clip?.id || '', scene_ = id === 'so_storm', own = id.startsWith('so_') && id !== 'so_held' && id !== 'so_prey' && s.st !== 'getup', f = s.f, m = s.st === 'atk' ? moveData(s.ch, s.mv) : null, t = scene_ ? Math.floor(clip.f) : s.t;
      const near = opp && opp.st !== 'down' && opp.st !== 'ko' && Math.abs(opp.y - s.y) < 1.4 && (scene_ ? t < 108 : m && !m.around && !m.ult && t > m.s * 0.4 && dist > 0 && dist < 2.4) ? opp.x - f * 0.12 : null;
      if (!frozen) carry(own, dtFrames, f, flight(s, id, t, f, m, opp), turning(s, id, t, f, m), near);
      for (const q of tails) q.update(dtFrames / 60, f, { skin: s.sk | 0, hidden, frozen });
      if (s.mv === 'javelin' && m && flown > 0.05) line.draw(N.hand_r.getAbsolutePosition(), tail, s.t, s.sk); else line.hide();

      if (blue) shine(s, id, t, f, m, opp, dist, frozen, dtFrames, index);

      // ---- the wind. Every frame counts once, however long a blow stops the time
      const key = `${s.st}:${s.mv}:${t}`, now = key !== last; last = key;
      if (!now || frozen || !wind) return;
      wind.outfit(s.sk);
      const r = Math.random, dust = (px, n = 3, k = 1) => { for (let i = 0; i < n; i++) earth?.puff(px + (r() - 0.5) * 0.3, 0.06, (r() - 0.5) * 0.4, { vx: (r() - 0.5) * 1.6 * k, vy: 0.25, size: 0.12, grow: 0.4 * k, life: 26 + r() * 10, thick: 0.34 }); };
      if (scene_) {
        if (t === 82) dust(s.x, 5);
        if (t === 108 || t === 109 && !did) { did = true; wind.wings(s.x, s.y + 1.35, f, 1.25, { life: 32 }); dust(opp.x, 8, 1.6); }
        if (t > 106 && t < 160 && t % 4 === 0) wind.spiral(opp.x, 0, 0.6, 2.3, 4, { power: 0.8 });
        if (t === 130) wind.gust(tip.x, 2.2, 0, f * 0.3, 1.2, 4, { vy: 5 });
        if (t === 154) did = false;
        if ((t === 166 || t === 167) && !did) { did = true; earth?.slam(opp.x, 0, 1.5, 10); for (const k of [-1, 1]) earth?.crack(opp.x, 0, k, 1.3, 6, 120, 0.7); for (let i = 0; i < 3; i++) wind.ring(opp.x, 0.14 + i * 0.1, 0, 0.4, 2, { grow: 1.8, life: 26, width: 0.16, late: i * 3 }); }
        if (t === STORM.call) wind.gust(opp.x, 1.2, -0.1, -f, 1.6, 4);
        return;
      }
      if (id === 'so_win' && t === 26) wind.wings(s.x, 1.4, f, 1.3, { life: 36 });
      if (id === 'so_win' && t > 26 && t < 74 && t % 8 === 0) wind.spiral(s.x, 0, 0.7, 2.2, 2, { power: 0.7 });
      if (s.st === 'throwing') {
        if (t === 34) wind.ring(s.x, 0.4, s.z || 0, 0.9, 2, { turn: 0.7 });
        if (t === GRABS.sohrab.release) earth?.slam(opp.x, 0, 0.8, 4);
        if (t === GRABS.sohrab.pin) { earth?.slam(tip.x, tip.z, 0.9, 7); earth?.crack(tip.x, tip.z, f, 0.8, 5, 80, 0.5); wind.ring(tip.x, 0.12, tip.z, 0.25, 3, { grow: 1.1, life: 22 }); }
      }
      if (s.st === 'walkF' || s.st === 'walkB') ['ball_l', 'ball_r'].forEach((n, i) => { const p = N[n].getAbsolutePosition(), up = p.y > 0.085; if (walked[i] && !up) earth?.puff(p.x, 0.05, p.z, { vy: 0.1, size: 0.07, grow: 0.18, life: 22, thick: 0.22 }); walked[i] = up; });
      if ((s.st === 'dashF' || s.st === 'dashB') && t === 3) { wind.gust(s.x, 0.9, 0, s.st === 'dashF' ? f : -f, 1.3, 3, { power: 0.7 }); dust(s.x, 3); }
      if (s.st === 'land' && t === 1) dust(s.x, 4);
      if (!m) return;
      const e = m.s + m.a;
      switch (s.mv) {
        case 'crossEnd': case 'poke3': case 'dashatk': if (t === m.s) dust(s.x, 3); break;
        case 'gallop': if (t > 6 && t < e && t % 5 === 0) { const q = N[t % 10 ? 'ball_l' : 'ball_r'].getAbsolutePosition(); dust(q.x, 3, 1.3); } if (t === m.s) wind.wings(s.x, 1.3, f, 1.0); break;
        case 'rearup': if (t === m.s) { wind.wings(s.x, s.y + 1.35, f, 1.2, { vy: 1.6 }); dust(s.x + f * 0.4, 6, 1.4); } break;
        case 'hooves': if (t === m.s) for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; earth?.puff(s.x + Math.cos(a) * 1.1, 0.07, Math.sin(a) * 0.6, { vx: Math.cos(a) * 2.6, vz: Math.sin(a) * 1.5, vy: 0.15, size: 0.13, grow: 0.42, life: 28, thick: 0.42 }); } break;
        case 'wheel': if (t > m.s && t < e && t % 6 === 0) dust(s.x + f * 0.8, 2); break;
        case 'vault': if (t === m.up) dust(s.x + f * 0.3, 6, 1.4); if (t === m.about - 4) wind.wings(s.x, s.y + 1.3, f, 1.1); break;
        case 'falcon': if (t === 8) wind.wings(s.x, s.y + 1.2, f, 1.2); break;
        case 'chop': case 'topple': case 'sweep': if (t === m.s) dust(tip.x, 4, 1.2); break;
      }
    },
    release() { heat = 1; power = 0; point.past.length = 0; for (const A of arms) { A.k = 0; A.past.length = 0; } held = 1; slid = flown = 0; last = ''; fresh = true; did = false; walked = [0, 0]; mane.reset(); line.hide(); for (const q of tails) q.release(); },
  };
}
