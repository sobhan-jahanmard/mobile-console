// Kaveh: the blacksmith of the old legend, who raised his leather apron on a spear and led the people. A giant in a wolf's pelt with a
// hammer of black stone that never cooled. It hangs from his straight arm until it falls. What he makes he makes of white-hot iron: the
// tongs and the anvil of his grab. The Derafsh Kaviani (derafsh.js) stands where he came in; at the end of L1 and when he wins
// that same one flies up and comes down beside him, and there it stays. A spear of it is strapped to his back: he thrusts with it and throws it.
// Look: the owner's concept sheet. Model: art/kaveh3/make.sh · moves: art/moves11/kaveh.py
import { ownTable } from './moves.js';
import { GETUP, moveData } from './sim.js';
import { GRABS, onPath } from './grabs.js';
import { STANDS } from './scenes.js';
import { createDerafsh, createLoops, createSpear, SPEAR_BUTT, SPEAR_TIP } from './derafsh.js';
import { createMane } from './mane.js';
import { createRibbon } from './ribbon.js';
import { clamp, defineKind, lerp, smooth, withParents } from './rig.js';

const DIR = '/games/duel/assets/kaveh/', PI = Math.PI;
const HOME = 2.3, BESIDE = 0.62;            // where the Derafsh stands: from the middle of the arena (a little behind the place he starts from), and beside him
const SHAFT = 0.585, LOW = 0.17, POMMEL = 0.46, TOP = 0.74;      // the hammer, from his grip: middle of the head, half its thickness, the lower end, the end of the head

export async function loadKaveh() {
  const [glb, cloth] = await Promise.all(['kaveh.glb', 'kaveh2.jpg'].map(async (f) => {
    const r = await fetch(DIR + f);
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return r.arrayBuffer();
  }));
  return { glb, cloth };
}

const ATK = ownTable('kh_', 'jab jab2 hook cross crossJab crossEnd kick round boot cjab upper lowkick sweep stepkick stepEnd shin dashatk tap tap2 tapEnd rivet mallet malletEnd '
  + 'apunch ahammer akick wakeRise wakeLow quake mill temper dropforge riposte', {
  lance: { clip: 'kh_lance', reach: 0.85 }, hurl: { clip: 'kh_hurl', reach: 0.8 },
  ram: { clip: 'kh_ram', run: [5, 17] }, ult: { clip: 'kh_ult', run: [2, 40] },
  throw: { clip: 'kh_grab', map: (m) => [[0, 0], [m.s, 7], [m.s + m.a, 10], [m.s + m.a + m.r, 0]] },
});
/** Blows with the hammer; everything else is fist, shoulder and boot */
const HAMMER = new Set('hook crossEnd tap tap2 tapEnd rivet mallet malletEnd upper lowkick sweep ahammer wakeRise wakeLow quake mill temper dropforge riposte'.split(' '));
// Blows whose head ends on the floor, and how hard
const FLOOR = { mallet: 0.4, tapEnd: 0.3, quake: 1, dropforge: 0.9 };

// He doesn't flip up like the others: he rolls onto his feet and stands up out of a crouch, one heavy push
function pose(s, cin) {
  if (s.st !== 'getup' || cin) return null;
  const e = (a, b) => smooth((s.t - a) / (b - a)), sg = s.pn ? -1 : 1;
  return { id: 'kh_crouchIn', f: 12 * (1 - 0.98 * e(17, GETUP)), b: 4, yaw: s.pn ? PI * (1 - e(8, 21)) : 0, pitch: sg * 90 * (1 - e(4, 18)), rise: 0.16 * Math.sin(PI * clamp((s.t - 4) / 15, 0, 1)) };
}

export const kavehKind = (fire, earth) => defineKind('kaveh', {
  body: 'KavehBody', edge: 0.4, drape: { f: 0.1, b: 0.07, thigh: 0.125, lift: 0.6 }, atk: ATK, pose, own: 'kh_', idle: 'kh_idle', intro: 'kh_intro', win: 'kh_win',
  throwing: 'kh_grab', thrown: 'kh_held', airTime: 50, tips: [['weapon_r', 0.14, SHAFT]],
  look: (body) => smithLook(body, fire, earth),
});

// Hair and beard: heavy, a little stiff, they come after every turn of the head
const LOCKS = [
  { bones: ['hair_b_1', 'hair_b_2', 'hair_b_3'], stiff: [0.10, 0.035], fall: 0.5, damp: 0.90 },
  { bones: ['hair_l_1', 'hair_l_2', 'hair_l_3'], stiff: [0.12, 0.045], fall: 0.5, damp: 0.89 },
  { bones: ['hair_r_1', 'hair_r_2', 'hair_r_3'], stiff: [0.12, 0.045], fall: 0.5, damp: 0.89 },
  { bones: ['beard_1', 'beard_2'], stiff: [0.30, 0.14], fall: 0.4, damp: 0.86 },
];
const BODY = [['spine_02', 'neck_01', 0.17], ['upperarm_l', 'upperarm_r', 0.12], ['neck_01', 'head', 0.09]];

// ---------------------------------------------------------------- White-hot iron
// Tongs and anvil share one material that is only light; how hot a place is stands in the colours of the vertices
const RAMP = [[0, [0.02, 0.008, 0.005]], [0.3, [0.22, 0.02, 0.006]], [0.55, [0.95, 0.16, 0.015]], [0.8, [1.5, 0.62, 0.10]], [1, [2.0, 1.45, 0.72]]];
function glow(h) {
  h = clamp(h, 0, 1); let i = 0; while (i < RAMP.length - 2 && h > RAMP[i + 1][0]) i++;
  const [a, p] = RAMP[i], [b, q] = RAMP[i + 1], k = (h - a) / (b - a); return [0, 1, 2].map((j) => lerp(p[j], q[j], k));
}
const grain = (x, y, z) => Math.sin(x * 31 + y * 17) * Math.sin(y * 43 - z * 29) * 0.5 + Math.sin(x * 71 + z * 53) * 0.25;
/** Closed skin over rings of points, all with the same number */
function skin(B, scene, name, mat, rings, heat, caps = true) {
  const P = [], I = [], C = [], n = rings[0].length, add = (p) => { P.push(...p); C.push(...glow(heat(...p)), 1); };
  for (const r of rings) r.forEach(add);
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; I.push(a, b, a + n, b, b + n, a + n); }
  if (caps) for (const i of [0, rings.length - 1]) { const c = P.length / 3; add([0, 1, 2].map((k) => rings[i].reduce((s, p) => s + p[k], 0) / n)); for (let j = 0; j < n; j++) I.push(c, i * n + j, i * n + (j + 1) % n); }
  const m = new B.Mesh(name, scene), v = new B.VertexData(); v.positions = P; v.indices = I; v.colors = C; v.normals = P.map((_, i) => (i % 3 === 1 ? 1 : 0)); v.applyToMesh(m);
  Object.assign(m, { material: mat, isPickable: false, alwaysSelectAsActiveMesh: true, hasVertexAlpha: false }); m.rotationQuaternion = B.Quaternion.Identity(); m.setEnabled(false); return m;
}
function hotIron(B, scene) {
  const mat = new B.StandardMaterial('kaveh hot iron', scene); mat.disableLighting = true; mat.emissiveColor = B.Color3.White(); mat.diffuseColor = mat.specularColor = B.Color3.Black(); mat.backFaceCulling = false;
  const bar = (way, across, w, h, n) => Array.from({ length: n }, (_, i) => { const p = way(i / (n - 1)), a = across(i / (n - 1)); return [[1, 1], [1.25, 0], [1, -1], [-1, -1], [-1.25, 0], [-1, 1]].map(([u, v]) => [p[0] + a[0] * u * w, p[1] + v * h, p[2] + a[2] * u * w]); });
  // round the waist, open on the far side
  const ring = (u) => { const w = (u - 0.5) * 2 * 2.55; return [Math.cos(w) * 0.205, 0, Math.sin(w) * 0.18]; };
  const jaws = skin(B, scene, 'kaveh jaws', mat, bar(ring, (u) => { const w = (u - 0.5) * 5.1; return [Math.cos(w), 0, Math.sin(w)]; }, 0.013, 0.024, 30), (x, y, z) => 0.80 + 0.16 * grain(x * 2, y, z * 2) - 0.4 * clamp((x - 0.16) / 0.05, 0, 1));
  // two bars that cross, from his hand (y 0) to the jaws (y 1)
  const reins = [1, -1].map((g) => skin(B, scene, 'kaveh reins', mat, Array.from({ length: 9 }, (_, i) => { const u = i / 8, x = g * 0.05 * Math.cos(u * PI); return [0, 1, 2, 3, 4, 5].map((k) => [x + Math.cos(k * 1.047) * 0.011, -0.25 + 1.25 * u, Math.sin(k * 1.047) * 0.011]); }), (x, y) => 0.16 + 0.55 * clamp((y - 0.35) / 0.65, 0, 1) + 0.05 * Math.sin(y * 30)));
  // foot, waist, face; the horn looks along +x
  const RINGS = [[0, 0.30, 0.26, 0.17], [0.07, 0.29, 0.25, 0.165], [0.13, 0.20, 0.17, 0.11], [0.24, 0.14, 0.13, 0.085], [0.33, 0.16, 0.15, 0.09], [0.41, 0.31, 0.27, 0.115], [0.45, 0.33, 0.33, 0.12], [0.55, 0.33, 0.34, 0.125], [0.575, 0.325, 0.335, 0.12]];
  const block = RINGS.map(([y, a, b, z]) => { const r = []; for (let i = 0; i < 10; i++) r.push([lerp(a, -b, i / 10), y, z]); for (let i = 0; i < 5; i++) r.push([-b, y, lerp(z, -z, i / 5)]); for (let i = 0; i < 10; i++) r.push([lerp(-b, a, i / 10), y, -z]); for (let i = 0; i < 5; i++) r.push([a, y, lerp(-z, z, i / 5)]); return r; });
  const hot = (x, y, z) => 0.16 + 0.56 * smooth((y - 0.16) / 0.42) + 0.16 * grain(x, y, z) + (y > 0.56 ? 0.10 : 0);
  const anvil = skin(B, scene, 'kaveh anvil', mat, block, hot);
  const horn = skin(B, scene, 'kaveh horn', mat, Array.from({ length: 8 }, (_, i) => { const u = i / 7, r = 0.085 * Math.sqrt(1 - u * u * 0.96); return Array.from({ length: 10 }, (_, k) => [0.32 + 0.30 * u, 0.485 + 0.02 * u + Math.sin(k * 0.6283) * r * 0.85, Math.cos(k * 0.6283) * r]); }), hot);
  horn.parent = anvil; horn.setEnabled(true);
  return { jaws, reins, anvil, meshes: [jaws, ...reins, anvil, horn] };
}

function smithLook({ B, scene, N, outer }, fire, earth) {
  const mane = createMane(B, N, LOCKS, BODY), iron = hotIron(B, scene);
  const derafsh = createDerafsh(B, scene, (x, z) => { fire.spark(x, 0.05, z, 1); fire.puff?.(x, 0.1, z); earth?.slam(x, z, 0.45, 4); }, (x, z) => { for (let i = 0; i < 5; i++) fire.spark(x + (i - 2) * 0.05, 0.08, z, 1); earth?.slam(x, z, 0.3, 3); });
  for (const n of [N.K_Left, N.K_Right, N.K_Banner]) n?.setEnabled(false);       // two blades and a hide on a pole, from his first look

  // ---- the hammer
  const hammer = N.K_Axe, space = hammer.parent, head = N.mace_head = new B.TransformNode('kaveh hammer head', scene);      // cinema.js draws the streak behind it
  head.parent = hammer; head.position.set(0, SHAFT, 0); hammer.rotationQuaternion ??= B.Quaternion.Identity();
  const nodes = withParents(N, ['weapon_r', 'grip_r', 'hand_l', 'hand_r', 'middle_01_l', 'upperarm_l', 'upperarm_r', 'pelvis', 'ball_l', 'ball_r']);
  const v3 = () => new B.Vector3(), inv = new B.Matrix(), g = v3(), d = v3(), x = v3(), z = v3(), loose = v3(), ball = v3(), was = v3(), kept = new B.Vector3(0, 1, 0), face = new B.Vector3(1, 0, 0), a0 = v3(), a1 = v3(), UP = B.Axis.Y;
  let held = 1, slip = 0, last = '', fresh = true, walked = [0, 0], heat = 1, seen = 0, stage = 0;
  const past = [];

  /** The clip says where the hammer points. The clips he shares with the others (being hit, falling, lying) know nothing of it: there it hangs
   *  from his fist. The head never sinks into the floor, and one of its two faces always looks the way it flies. */
  function carry(own, dt, stands) {
    held = clamp(held + (own ? 0.17 : -0.14) * dt, 0, 1); if (fresh) held = own ? 1 : 0;
    N.grip_r.getWorldMatrix().getTranslationToRef(g);
    const a = N.upperarm_l.getAbsolutePosition(), b = N.upperarm_r.getAbsolutePosition(), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, f = Math.sign(outer.scaling.x);
    loose.set((b.x - a.x) / l * 0.5 - f * 0.45, -1, (b.z - a.z) / l * 0.5).normalize();
    const lag = fresh ? 1 : 1 - Math.pow(0.8, dt), k = smooth(held);
    kept.x += (loose.x - kept.x) * lag; kept.y += (loose.y - kept.y) * lag; kept.z += (loose.z - kept.z) * lag; kept.normalize();
    B.Vector3.TransformNormalToRef(UP, N.weapon_r.getWorldMatrix(), d); if (d.lengthSquared() < 1e-9) d.copyFrom(kept); d.normalize();
    if (k < 1) { d.scaleInPlace(k); d.addInPlaceFromFloats(kept.x * (1 - k), kept.y * (1 - k), kept.z * (1 - k)); if (d.lengthSquared() < 0.01) d.set(-f, 0.2, 0); d.normalize(); }
    // standing on its head: his hands slide up the haft until it reaches the floor
    slip = lerp(slip, stands ? clamp(g.y - TOP, -0.1, 0.40) : 0, 1 - Math.pow(0.86, dt));
    g.addInPlace(a0.copyFrom(d).scaleInPlace(slip));
    const lowest = (LOW - 0.02 * Math.abs(d.y) - g.y) / SHAFT, highest = Math.max(lowest, (g.y - 0.03) / POMMEL), want = clamp(d.y, Math.min(0.98, lowest), Math.max(-0.98, highest));
    if (Math.abs(want - d.y) > 1e-4) { const h = Math.hypot(d.x, d.z) || 1e-6, r = Math.sqrt(Math.max(0, 1 - want * want)) / h; if (h < 1e-3) d.set(f * r * h, want, 0); else d.set(d.x * r, want, d.z * r); }
    was.copyFrom(ball); ball.set(g.x + d.x * SHAFT, g.y + d.y * SHAFT, g.z + d.z * SHAFT);
    if (!own) kept.copyFrom(d);
    // the face looks along the flight
    x.copyFrom(ball).subtractInPlace(was); const v = x.length();
    if (!fresh && dt > 0 && v > 0.03 && v < 0.9) { x.scaleInPlace(1 / v); if (B.Vector3.Dot(x, face) < 0) x.scaleInPlace(-1); B.Vector3.LerpToRef(face, x, 1 - Math.pow(1 - 0.5 * smooth((v - 0.03) / 0.12), dt), face); }
    face.subtractInPlace(z.copyFrom(d).scaleInPlace(B.Vector3.Dot(face, d))); if (face.lengthSquared() < 1e-6) { face.set(d.y, -d.x, 0.01); face.subtractInPlace(z.copyFrom(d).scaleInPlace(B.Vector3.Dot(face, d))); } face.normalize();
    space.getWorldMatrix().invertToRef(inv);
    B.Vector3.TransformCoordinatesToRef(g, inv, hammer.position); B.Vector3.TransformNormalToRef(d, inv, d); B.Vector3.TransformNormalToRef(face, inv, x); d.normalize();
    x.subtractInPlace(z.copyFrom(d).scaleInPlace(B.Vector3.Dot(x, d))).normalize(); B.Vector3.CrossToRef(x, d, z); B.Quaternion.RotationQuaternionFromAxisToRef(x, d, z, hammer.rotationQuaternion);
    hammer.computeWorldMatrix(true); head.computeWorldMatrix(true);
    fresh = false;
  }

  // ---- the spear of the Derafsh. On his back: a place in the space of the spine, the point over the left shoulder
  const spear = createSpear(B, scene, space), slotAt = new B.Vector3(0.03, -0.06, -0.30), slotWay = new B.Vector3(0.40, 0.90, -0.10).normalize(), loops = createLoops(B, scene, N.spine_03, slotAt, slotWay);
  const tails = spear.ribbons.map((m, i) => createRibbon(B, scene, { name: 'kaveh cape ribbon ' + i, at: spear.knot, nodes: N, materials: m, length: 0.46 - 0.08 * i, width: 0.05, width2: 0.06, wind: 5.5, weight: 7, phase: i * 2.3, caps: 2 }));
  const hands = withParents(N, ['grip_l', 'spine_03']), sp = v3(), sd = v3(), hp = v3(), hd = v3(), flyD = v3();
  let taken = 0, whole = 1, away = 0, gone = false;
  const point = { x: 0, y: 0, z: 0 };
  /** taken: 0 on his back, 1 in the left hand. In the hand the direction is written here: degrees over the line to the rival, 90 is straight up */
  const TURNS = { lance: (t, m) => { const e = m.s + m.a; return keys(t, [[m.s * 0.34, 96], [m.s * 0.54, 70], [m.s * 0.78, 4], [m.s, 0], [e, 0], [e + m.r * 0.20, 14], [e + m.r * 0.44, 84], [e + m.r * 0.6, 98]]); }, hurl: (t, m) => keys(t, [[m.s * 0.26, 96], [m.s * 0.42, 74], [m.s * 0.68, 20], [m.s, 3]]) };
  function keys(t, K) { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return lerp(K[i - 1][1], K[i][1], smooth((t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]))); return K[K.length - 1][1]; }
  function carrySpear(me, m, t, dt, fly, opp, T) {
    const f = me.f, mv = m && TURNS[me.mv] ? me.mv : '', e = m ? m.s + m.a : 0, root = spear.root;
    const holds = mv === 'lance' ? t >= m.s * 0.32 && t < e + m.r * 0.62 : mv === 'hurl' && t >= m.s * 0.24 && t < m.s;
    if (mv === 'hurl' && t >= m.s && !gone && taken > 0.5) { gone = true; away = 0; }
    if (gone) { away += dt; if (holds || !fly && away > 26) { gone = false; whole = holds ? 1 : 0; taken = 0; } }
    if (!gone && whole < 1) whole = Math.min(1, whole + dt / 16);
    taken = gone ? 1 : clamp(taken + (holds ? 0.30 : -0.22) * dt, 0, 1);
    const shown = !gone || !!fly && !fly.e; if (root.isEnabled() !== shown) root.setEnabled(shown);
    for (const x_ of spear.meshes) (x_.metadata ??= {}).sheathed = !holds;
    if (!shown) return;
    for (const n of hands) n.computeWorldMatrix(true);
    const S = N.spine_03.getWorldMatrix(), k = smooth(taken);
    B.Vector3.TransformCoordinatesToRef(slotAt, S, sp); B.Vector3.TransformNormalToRef(slotWay, S, sd); sd.normalize();
    if (k > 0) {
      N.grip_l.getWorldMatrix().getTranslationToRef(hp); const a = (mv ? TURNS[mv](t, m) : 80) * PI / 180; hd.set(Math.cos(a) * f, Math.sin(a), mv === 'lance' ? -0.03 : -0.10).normalize();
      // a rival nearer than the point: the shaft slides back through the hand
      // For the thrust he takes it by its end, so the whole shaft is in front of his hand (below 0: the hand is that much nearer to the end)
      let by = mv === 'lance' ? -(SPEAR_BUTT - 0.08) * part(t, m.s * 0.42, m.s * 0.74) * (1 - part(t, e + m.r * 0.16, e + m.r * 0.42)) : 0;
      if (opp && mv && Math.abs(hd.x) > 0.5) { const over = (hp.x + hd.x * SPEAR_TIP - (opp.x + f * 0.12)) * f; if ((opp.x - me.x) * f > 0) by = Math.max(by, Math.min(0.62, over / Math.abs(hd.x))); }
      hp.x -= hd.x * by; hp.y -= hd.y * by; hp.z -= hd.z * by;
      sp.x = lerp(sp.x, hp.x, k); sp.y = lerp(sp.y, hp.y, k); sp.z = lerp(sp.z, hp.z, k); sd.scaleInPlace(1 - k); sd.addInPlaceFromFloats(hd.x * k, hd.y * k, hd.z * k); if (sd.lengthSquared() < 1e-4) sd.set(0, 1, 0); sd.normalize();
    }
    if (fly && gone) {
      // it leaves the hand where the hand is, and settles on the line of the rules
      const u = clamp(fly.a / 14, 0, 1), lead = lerp(1.15, 0.24, smooth(u)), tip = fly.x + fly.f * lead; flyD.set(fly.f, 0.05 * (1 - u) - 0.02 * u, 0).normalize(); sd.copyFrom(flyD);
      const y = fly.y + 0.16 * (1 - smooth(u)); sp.set(tip - sd.x * SPEAR_TIP, y - sd.y * SPEAR_TIP, -0.10 * (1 - u));
      for (let i = 0; i < 5; i++) fire.flame('torch', tip - fly.f * (0.06 + i * 0.24), y - 0.02 + 0.025 * Math.sin(T * 0.5 + i * 2), 0.02, -fly.f, 0.2, 0, 0.46 - i * 0.055, 0, 0, 0, T + i * 19, 0.8 - i * 0.12, i & 1);
      fire.flame('ball', tip - fly.f * 0.02, y, 0.04, fly.f, 0, 0, 0.30, 0, 0, 0, T, 0.6, false); fire.spark(tip - fly.f * 0.3, y, 0, 0.7); fire.lamp(1, tip, y, -0.45, 4.4 * fire.flicker());
    }
    point.x = sp.x + sd.x * SPEAR_TIP; point.y = sp.y + sd.y * SPEAR_TIP; point.z = sp.z + sd.z * SPEAR_TIP;
    // into the space of the model, which may be mirrored; the flat of the blade faces the camera when it is drawn
    hd.set(0, 0.02, 1); space.getWorldMatrix().invertToRef(inv); B.Vector3.TransformCoordinatesToRef(sp, inv, root.position); B.Vector3.TransformNormalToRef(sd, inv, d); B.Vector3.TransformNormalToRef(hd, inv, z); d.normalize();
    z.subtractInPlace(x.copyFrom(d).scaleInPlace(B.Vector3.Dot(z, d))).normalize(); B.Vector3.CrossToRef(d, z, x); B.Quaternion.RotationQuaternionFromAxisToRef(x, d, z, root.rotationQuaternion);
    root.scaling.set(0.4 + 0.6 * smooth(whole), Math.max(0.02, smooth(whole)), 0.4 + 0.6 * smooth(whole)); root.computeWorldMatrix(true); spear.knot.computeWorldMatrix(true);
    // it grows on his back again out of embers
    if (whole < 1 && dt > 0) { const u = smooth(whole); fire.spark(sp.x + sd.x * SPEAR_TIP * u, sp.y + sd.y * SPEAR_TIP * u, sp.z + sd.z * SPEAR_TIP * u, 1); fire.flame('torch', point.x - sd.x * SPEAR_TIP * (1 - u), point.y - sd.y * SPEAR_TIP * (1 - u), point.z, 0, 1, 0, 0.26, 0, 0, 0, T, 0.8 * (1 - whole), false); }
  }

  // ---- iron
  const part = (t, a, b) => clamp((t - a) / (b - a), 0, 1), swell = (t, a, b, c, e) => smooth(part(t, a, b)) * (1 - smooth(part(t, c, e))), rnd = Math.random;
  /** Puts a mesh at p with its Y along `up` and its X along `out` */
  function lay(mesh, p, up, out, k = 1) {
    d.copyFrom(up).normalize(); x.copyFrom(out); x.subtractInPlace(z.copyFrom(d).scaleInPlace(B.Vector3.Dot(x, d))); if (x.lengthSquared() < 1e-6) { x.set(d.y, -d.x, 0.01); x.subtractInPlace(z.copyFrom(d).scaleInPlace(B.Vector3.Dot(x, d))); } x.normalize();
    B.Vector3.CrossToRef(x, d, z); B.Quaternion.RotationQuaternionFromAxisToRef(x, d, z, mesh.rotationQuaternion); mesh.position.copyFrom(p); mesh.scaling.setAll(k); mesh.setEnabled(true);
  }
  /** The anvil: k 0 = under the floor, 1 = stands there */
  function stand(px, f, k, T) {
    const m = iron.anvil; if (k <= 0.001) { if (m.isEnabled()) m.setEnabled(false); return; }
    m.setEnabled(true); m.position.set(px, -0.63 * (1 - k), 0); m.scaling.setAll(1.12); B.Quaternion.RotationAxisToRef(UP, f > 0 ? 0 : PI, m.rotationQuaternion);
    fire.lamp(1, px, 0.75 * k, -0.6, 4.2 * k * fire.flicker());
    for (let i = 0; i < 4; i++) fire.flame('torch', px + (i - 1.5) * 0.2, 0.01, i & 1 ? 0.16 : -0.17, 0, 1, 0, 0.24 + 0.08 * Math.sin(i * 2.7), 0, 0.05, 0, T + i * 21, 0.55 * k, i & 1);
    if (k < 0.98) { fire.spark(px + 0.3, 0.05, -0.1, 0.8); fire.spark(px - 0.3, 0.05, -0.1, 0.8); }
  }
  /** What the hammer leaves behind it: fire along the way of its head */
  function wake(power, size, T) {
    for (let i = 0; i < Math.min(6, past.length - 1); i++) {
      const p = past[i], o = past[i + 1], l = Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]); if (l < 0.04) continue;
      const k = power * (1 - i / 6.5) * clamp(l * 6, 0, 1);
      fire.flame('torch', (p[0] + o[0]) / 2, (p[1] + o[1]) / 2 - 0.02, (p[2] + o[2]) / 2, (o[0] - p[0]) / l, (o[1] - p[1]) / l + 0.25, (o[2] - p[2]) / l, size * (1.1 - i * 0.12), 0, 0.05, 0, T + i * 17, k, i & 1);
    }
  }

  return {
    meshes: [...iron.meshes, ...derafsh.meshes, ...spear.meshes, ...loops.meshes, ...tails.map((q) => q.mesh)],
    update({ s: me, opp, rival, clip, hidden, frozen, dtFrames, index, pr }) {
      for (const m of [iron.jaws, ...iron.reins]) if (m.isEnabled()) m.setEnabled(false);
      // The Derafsh: at home when a match begins; the last blow of L1 and his victory call it to his side, and it stays where it came down
      // In L1 it is torn out while the camera looks at it (roster/kaveh.js, the shot with `home`) and stays up there until the last blow has landed
      const beat = clip?.id === 'kh_forge' ? clip.f ?? 0 : 0, called = !hidden && (beat > 112 || me.st === 'win' && me.t > 12), px = clamp(outer.position.x - me.f * BESIDE, -4.7, 4.7);
      derafsh.place((index ? 1 : -1) * HOME, 0.72, index ? -1 : 1, me.st === 'intro' && !me.s && !opp?.s);
      if (called) derafsh.call(px, 0.5, beat > 112 && beat < 155, beat ? 0 : 0.9); else derafsh.rest();
      derafsh.update(frozen ? 0 : dtFrames); STANDS[index ? 1 : 0] = derafsh.x;
      if (hidden) { iron.anvil.setEnabled(false); for (const q of tails) q.update(0, me.f, { hidden: true }); return; }
      mane.update(dtFrames / 60, frozen);
      const id = clip?.id || '', T = fire.frame(), f = me.f, t = me.t, lead = clip?.f ?? t, forge = id === 'kh_forge', holds = id === 'kh_grab' && me.st === 'throwing';
      const own = id.startsWith('kh_') && id !== 'kh_held' && id !== 'kh_iron' && me.st !== 'getup', m = me.st === 'atk' ? moveData(me.ch, me.mv) : null;
      for (const n of nodes) n.computeWorldMatrix(true);
      if (Math.abs(me.x - seen) > 0.6) { fresh = true; past.length = 0; } seen = me.x;
      if (!frozen) carry(own, dtFrames, id === 'kh_win' && lead > 88 || holds && lead > 152 || me.mv === 'hurl' && m && t > 7 && t < m.s + 12);
      const fly = (pr || []).find((p) => p.o === index && p.k === 'derafsh');
      if (!frozen) carrySpear(me, m, t, dtFrames, fly, opp, T);
      for (const q of tails) q.update(dtFrames / 60, fly && gone ? fly.f : me.f, { hidden: !spear.root.isEnabled(), frozen });
      if (dtFrames > 0 && !frozen) { past.unshift([ball.x, ball.y, ball.z]); if (past.length > 9) past.pop(); }
      heat = lerp(heat, frozen ? 0 : me.st === 'ko' ? 0.3 : m && m.heavy ? 1.5 : 1, 1 - Math.pow(0.88, dtFrames));

      // ---- the anvil that waits behind him for the salto, and the tongs that hold the rival on it
      let risen = 0;
      if (holds) {
        if (rival && lead > 64 && lead < 117) {
          const w = rival.spine_01 || rival.pelvis; w.computeWorldMatrix(true); const c = w.getAbsolutePosition(), up = (rival.spine_03 || rival.head).getAbsolutePosition(), h = N.middle_01_l.getAbsolutePosition(), k = 1.45 - 0.42 * smooth(part(lead, 64, 72));
          a0.copyFrom(c); lay(iron.jaws, a0, a1.copyFrom(up).subtractInPlace(c), loose.copyFrom(h).subtractInPlace(c), k); const near = B.Vector3.TransformCoordinates(new B.Vector3(0.2, 0, 0), iron.jaws.computeWorldMatrix(true));
          a1.copyFrom(near).subtractInPlace(h); const long = Math.max(0.05, a1.length()); for (const r of iron.reins) { lay(r, h, a1, kept.set(0, 0, 1)); r.scaling.y = long; }
          kept.set(0, -1, 0); fire.lamp(1, c.x, c.y, c.z - 0.4, 2.2 * fire.flicker()); if (lead < 78) fire.spark(near.x, near.y, near.z, 0.25);
        }
        risen = smooth(part(lead, 10, 32)) * (1 - smooth(part(lead, 146, 168))); const G = GRABS.kaveh; stage = me.x + f * (onPath(G, 'def', 60)[0] - onPath(G, 'att', lead)[0]);
      } else if (me.st === 'intro') { risen = 1 - smooth(part(t, 33, 54)); stage = me.x + f * 1.0; }
      if (me.st === 'intro' || holds) stand(stage + (holds ? (stage > me.x ? 0.16 : -0.16) : 0), stage > me.x ? 1 : -1, risen, T); else if (iron.anvil.isEnabled()) iron.anvil.setEnabled(false);
      if (heat < 0.05) return;

      // ---- a low heat always in the stone, a blaze in a blow
      const e = m ? m.s + m.a : 0; let blow = m && HAMMER.has(me.mv) ? swell(t, m.s * 0.3, m.s, e + 1, e + 10) * (m.heavy || m.cast ? 1 : 0.6) : 0;
      if (forge) blow = Math.max(swell(lead, 54, 62, 65, 70), swell(lead, 74, 80, 83, 88), swell(lead, 96, 106, 108, 114), swell(lead, 122, 134, 164, 182));
      else if (holds) blow = Math.max(0.7 * swell(lead, 78, 86, 88, 92), 0.8 * swell(lead, 96, 104, 106, 111), swell(lead, 124, 137, 142, 152));
      else if (me.st === 'win') blow = 0.8 * swell(t, 12, 28, 66, 90);
      const running = id === 'kh_run' || me.mv === 'ram' && m && t < e; if (running) blow = Math.max(blow, 0.55);
      fire.lamp(index, ball.x, ball.y, ball.z - 0.35, (0.2 + 1.1 * blow) * heat * fire.flicker());
      if (blow > 0.05) {
        fire.flame('torch', ball.x, ball.y - 0.05, ball.z, 0, 1, 0, 0.36 * blow, -f * 0.1 * blow, 0, 0, T, 0.75 * blow, false); fire.spark(ball.x, ball.y, ball.z, 0.2 * blow);
        const swung = m && HAMMER.has(me.mv) && t > m.s - 5 && t < e + 4 && me.mv !== 'riposte' || forge && blow > 0.5 || holds && blow > 0.6; if (swung) wake(blow * 0.8, m?.cast || forge ? 0.5 : 0.36, T);
      }
      // ---- each special
      if ((me.mv === 'lance' || me.mv === 'hurl') && m && taken > 0.4 && !gone) {
        // the point glows while it is drawn, and burns along the blade in the thrust
        const k = me.mv === 'lance' ? swell(t, m.s * 0.6, m.s, e + 1, e + 9) : 0.7 * part(t, m.s * 0.4, m.s), hit = me.mv === 'lance' ? swell(t, m.s - 2, m.s, e, e + 7) : 0;
        if (k > 0.03) { fire.lamp(1, point.x, point.y, point.z - 0.4, 3.6 * k * fire.flicker()); fire.spark(point.x, point.y, point.z, 0.35 * k); for (let i = 0; i < 3; i++) fire.flame('torch', point.x - sd.x * (0.05 + i * 0.16), point.y - sd.y * (0.05 + i * 0.16) - 0.03, point.z, -sd.x * 0.6, 0.6, 0, (0.34 - i * 0.06) * k, 0, 0.05, 0, T + i * 17, 0.7 * k, i & 1); }
        if (hit > 0.05) { fire.flame('jet', point.x - f * 0.42, point.y, point.z - 0.03, f, 0, 0, 0.85 * hit, 0, 0.05, 0, Math.max(0, (t - m.s) * 1.8), 0.9 * hit, false); fire.spark(point.x, point.y, point.z, 1); }
      } else if (me.mv === 'quake' && m) {
        // The wave runs from the hammer to the end of the reach, low flames stand up along it one after the other
        for (let i = 0; i < 7; i++) {
          const u = t - m.s - i * 1.4, k = smooth(u / 3) * smooth((15 - u) / 9), px = me.x + f * (0.95 + i * 0.33); if (k < 0.02) continue;
          fire.flame('torch', px, -0.03, i & 1 ? 0.12 : -0.13, f * 0.3, 1, 0, (0.72 - i * 0.05) * k, 0, 0.1, 0, T + i * 23, k, i & 1); if (u < 4) fire.spark(px, 0.05, 0, 0.6); if (i === 3) fire.lamp(1, px, 0.35, -0.4, 5 * k);
        }
      } else if (me.mv === 'sweep' && m && t > m.s - 5 && t < e + 6) {
        // the head scrapes over the floor: sparks and dust all the way round
        fire.spark(ball.x, 0.06, ball.z, 1); fire.spark(ball.x, 0.10, ball.z, 0.6); if (dtFrames > 0 && earth && t % 2 === 0) earth.puff(ball.x, 0.06, ball.z, { vy: 0.22, size: 0.14, grow: 0.4, life: 26, thick: 0.36 });
      } else if (me.mv === 'riposte' && m) {
        // The blow rings on the stone: a ring of fire opens round it, and once more under the chin
        for (const [at, y, r1] of [[1, 1.32, 0.75], [m.s, 1.5, 0.5]]) { const u = (t - at) / 13; if (u <= 0 || u >= 1) continue; const r = r1 * (1 - (1 - u) ** 2.4), k = (1 - u) ** 1.2; for (let i = 0; i < 11; i++) { const w = i / 11 * 6.283 + 0.3; fire.flame('torch', me.x + f * 0.5 + Math.cos(w) * r * 0.55, y + Math.sin(w) * r, -0.12, Math.cos(w) * 0.8, Math.sin(w), 0, 0.26 + 0.1 * k, 0, 0, 0, T + i * 13, 0.95 * k, i & 1); } fire.lamp(1, me.x + f * 0.5, y, -0.6, 6.5 * k); if (u < 0.4) fire.spark(me.x + f * 0.5, y, -0.1, 1); }
      } else if (me.mv === 'temper' && m && t > m.s - 2) {
        const k = swell(t, m.s - 2, m.s + 2, e, e + 12); for (let i = 0; i < 5; i++) fire.flame('torch', me.x + f * (0.30 + 0.1 * Math.sin(i * 2 + T * 0.3)), Math.max(0, me.y) * (i / 5) + 0.2 + i * 0.28, -0.08, 0, 1, 0, (0.75 - i * 0.05) * k, 0, 0.1, 0, T * 1.2 + i * 17, 0.8 * k, i & 1); fire.lamp(1, me.x + f * 0.4, me.y + 1, -0.6, 5 * k);
      } else if (running) { const p = past[3]; fire.spark(ball.x, ball.y - 0.1, ball.z, 0.9); if (p) for (let i = 0; i < 3; i++) fire.flame('torch', ball.x - f * i * 0.16, ball.y - 0.05, ball.z, -f, 0.35, 0, 0.42 - i * 0.07, 0, 0, 0, T + i * 19, 0.7 - 0.15 * i, i & 1); }

      // ---- once a frame of the fight, however long a blow stops the time
      const key = `${me.st}:${me.mv}:${forge || holds ? Math.floor(lead) : t}`, now = key !== last; last = key; if (!now || frozen) return;
      const at = (n) => (forge || holds ? Math.floor(lead) : t) === n;
      if (!earth) return;
      if (me.st === 'walkF' || me.st === 'walkB' || id === 'kh_run') ['ball_l', 'ball_r'].forEach((n, i) => { const p = N[n].getAbsolutePosition(), up = p.y > 0.085; if (walked[i] && !up) { earth.puff(p.x, 0.05, p.z, { vy: 0.12, size: id === 'kh_run' ? 0.16 : 0.08, grow: 0.25, life: 26, thick: 0.32 }); } walked[i] = up; });
      if (me.st === 'land' && at(1)) earth.slam(me.x, 0, 0.45, 2);
      if (me.st === 'win' && at(100) || holds && at(168)) earth.slam(ball.x, ball.z, 0.4, 2);
      if (holds && at(12)) earth.slam(stage, 0, 0.7, 5);
      if (forge && at(106)) earth.slam(ball.x, ball.z, 0.7, 5);
      if (forge && at(154)) { fire.puff?.(ball.x, ball.y, 0.9); earth.slam(ball.x, 0, 1.1, 8); }
      if (m && FLOOR[me.mv] && t === (me.mv === 'dropforge' ? -1 : me.mv === 'quake' ? m.s : e)) { earth.slam(ball.x, ball.z, FLOOR[me.mv], 6); if (me.mv === 'quake') earth.crack(me.x + f * 0.95, 0, f, 2.1, m.a, 90); }
      if (me.mv === 'dropforge' && m && me.y <= 0.05 && t > m.s && stage !== -99) { stage = -99; earth.slam(ball.x, 0, 0.9, 8); fire.puff?.(ball.x, 0.2, 0.6); } else if (me.mv !== 'dropforge' || me.y > 0.05) { if (stage === -99) stage = 0; }
      if (me.mv === 'ram' && m && t > 6 && t < e && t % 2 === 0) earth.puff(me.x - f * 0.3, 0.08, (rnd() - 0.5) * 0.3, { vx: -f, vy: 0.35, size: 0.16, grow: 0.45, life: 30, thick: 0.42 });
    },
    release() { heat = 1; held = 1; slip = 0; fresh = true; last = ''; past.length = 0; walked = [0, 0]; for (const n of [iron.jaws, ...iron.reins, iron.anvil]) n.setEnabled(false); taken = 0; whole = 1; gone = false; derafsh.release(); for (const q of tails) q.release(); mane.reset(); },
  };
}
