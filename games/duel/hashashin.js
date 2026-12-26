// Hashashin of Alamut: white cloth, a hood, and no energy round his fists. He fights with his hands and feet; both daggers hang at his belt and
// only his specials, the grab and the finisher take them out (DRAWN). What shows is steel: a pale moonlit edge that a blade leaves in the air,
// a dagger that turns across the arena, two throwing stars in the finisher, and the smoke of a ball that breaks on the floor.
// Look: the owner's concept sheet. Model: art/hashashin/make.sh · moves: art/moves11/hashashin.py
import { ownTable } from './moves.js';
import { GETUP, PROJ, moveData } from './sim.js';
import { createFistlight } from './fistlight.js';
import { clamp, defineKind, lerp, smooth, withParents } from './rig.js';

const DIR = '/games/duel/assets/hashashin/', PI = Math.PI;

export async function loadHashashin() {
  const [glb, cloth] = await Promise.all(['hashashin.glb', 'hashashin2.jpg'].map(async (f) => {
    const r = await fetch(DIR + f);
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return r.arrayBuffer();
  }));
  return { glb, cloth };
}

// reach: a blade goes further than the hand that holds it
const blade = (list) => Object.fromEntries(list.map(([n, reach]) => [n, { clip: 'ha_' + n, reach }]));
const ATK = ownTable('ha_', 'jab jab2 cjab cross fist ribs upper dashatk apunch kick kick2 round wheel butterfly axe flip spring wakeKip dashkick stepkick shin lowkick sweep trip wakeLow akick aheel riposte', {
  ult: { clip: 'ha_ult', run: [10, 46] },
  moon: { clip: 'ha_moon', reach: 1.15, run: [6, 14] },
  ...blade([['eagle', 0.85], ['under', 0.95], ['vow', 1.15], ['smoke', 1.15], ['pounce', 0.8], ['swoop', 0.8]]),
  dagger: { clip: 'ha_dagger', mute: true, reach: 0.4 },
  throw: { clip: 'ha_grab', map: (m) => [[0, 0], [m.s, 7], [m.s + m.a, 9], [m.s + m.a + m.r, 0]] },
});

// From which frame of a clip to which the dagger of a hand is out (art/moves11/hashashin.py: the frames of `draw`)
const both = (a, b) => ({ l: [a, b], r: [a, b] }), DRAWN = {
  ha_moon: both(4, 45), ha_eagle: both(3, 37), ha_under: both(5, 45), ha_vow: both(5, 55), ha_smoke: { r: [19, 56] }, ha_pounce: both(5, 58), ha_swoop: both(4, 50), ha_dagger: { r: [6, 19] }, ha_grab: { r: [122, 163] }, ha_perch: both(0, 107), ha_night: { r: [150, 999] },
};
const BALL = { ha_smoke: [2, 8], ha_night: [114, 126] };          // the ball in his right hand, and when it breaks
// ha_night: the throwing stars. from: in the hand, go: it leaves, hit: it stands in the rival's chest, at `at` in the space of his spine_03 (art/moves11/ha_night.py prints it)
const STARS = [{ hand: 'grip_r', from: 86, go: 96, hit: 106, at: [0.12, 0.107, 0.159] }, { hand: 'grip_l', from: 101, go: 108, hit: 118, at: [-0.1, 0.017, 0.152] }], STAR_IN = [0, -0.083, 0.997], STAR_UP = [0, 0.997, 0.083];
// What strikes in each bare-handed blow: it leaves a thin pale crescent in the air, so that everybody sees where the blow came from and where it went
const HL = 'middle_01_l', HR = 'middle_01_r', FL = 'ball_l', FR = 'ball_r', HANDS = [HL, HR], FEET = [FL, FR];
const LIMB = {
  jab: [HL], jab2: [HR], cjab: [HR], cross: [HR], fist: [HR], ribs: [HR], upper: HANDS, dashatk: HANDS, apunch: [HL], kick: [FL], kick2: [FR], round: FEET, wheel: FEET, butterfly: FEET, axe: [FR],
  flip: FEET, spring: FEET, wakeKip: FEET, dashkick: FEET, stepkick: [FL], shin: [FR], lowkick: [FR], sweep: [FR], trip: [FR], wakeLow: [FR], akick: [FL], aheel: [FR],
};
const LET_GO = 19, BACK = 31;                                  // ha_dagger: it leaves the hand, and he has one at the belt again

// He kicks both legs up from his shoulders and snaps onto his feet
function pose(s, cin) {
  if (s.st !== 'getup' || cin) return null;
  const e = (a, b) => smooth((s.t - a) / (b - a)), t = s.t;
  return { id: 'ha_jump', f: t < 13 ? 28 : 49 + 15 * clamp((t - 13) / (GETUP - 13), 0, 1), b: 4, yaw: s.pn ? PI * (1 - e(6, 17)) : 0, pitch: s.pn ? -90 * (1 - e(4, 14)) : 90 + 34 * Math.sin(PI * clamp(t / 9, 0, 1)) - 90 * e(6, 15), rise: 0.42 * Math.sin(PI * clamp((t - 4) / 12, 0, 1)) };
}

export const hashashinKind = (light, earth, fire) => defineKind('hashashin', {
  body: 'HashashinBody', edge: 0.4, drape: { f: 0.14, b: 0.10, thigh: 0.115, lift: 1.3 }, atk: ATK, pose, own: 'ha_', idle: 'ha_idle', intro: 'ha_intro', win: 'ha_win',
  throwing: 'ha_grab', thrown: 'ha_held', airTime: 50, flips: true,
  look: (body) => bladeLook(body, light, earth, fire),
});

const SPIN = 0.52, MID = 0.15, BIG = 1.7;      // how fast the thrown dagger turns (radians a frame), from its grip to its middle, and how much larger it is in the air, to be seen across the arena

/** A cloud of the smoke ball: thick and low first, then it climbs and thins out */
export function smokeBall(earth, x, y, size = 1, z = 0) {
  const r = Math.random;
  for (let i = 0; i < 15 * size; i++) { const a = r() * 6.283, v = 0.5 + 1.7 * r(); earth?.puff(x + Math.cos(a) * 0.12, y + r() * 0.35 * size, z + Math.sin(a) * 0.12, { vx: Math.cos(a) * v * size, vz: Math.sin(a) * v * 0.7 * size, vy: 0.5 + 1.7 * r() * size, size: 0.26 * size, grow: 0.62 * size, life: 38 + r() * 26, thick: 0.95, light: 2.6 + r() }); }
}

/** Points between the frames on a Catmull-Rom curve: a fast blade draws an arc, not a polygon */
function curve(p) {
  const out = [], n = p.length;
  for (let i = 0; i < n - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n - 1, i + 2)];
    for (let j = 0; j < 3; j++) { const t = j / 3, t2 = t * t, t3 = t2 * t; out.push([0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3))); }
  }
  if (n) out.push(p[n - 1]);
  return out;
}

/** A throwing star of four points, in the material of the dagger: every vertex takes one bright steel dot of its picture, so nothing new is compiled */
const STEEL = [0.27, 0.5044];
function createStar(B, scene, from, name, still) {
  const at = [], normals = [], index = [], same = { uv: STEEL, tangent: [1, 0, 0, 1] };
  const tri = (...p) => { const [a, b, c] = p, u = b.map((x, i) => x - a[i]), w = c.map((x, i) => x - a[i]), q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...q); for (const x of p) { index.push(at.length / 3); at.push(...x); normals.push(...q.map((y) => y / l)); } };
  for (let i = 0; i < 4; i++) {
    const p = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z], a = i * PI / 2, l = p(a - PI / 4, 0.042, 0), r = p(a + PI / 4, 0.042, 0), end = p(a, 0.155, 0);
    for (const z of [0.02, -0.02]) { const c = [0, 0, z]; if (z > 0) { tri(c, l, end); tri(c, end, r); } else { tri(c, end, l); tri(c, r, end); } }
  }
  const mesh = new B.Mesh(name, scene), data = new B.VertexData(); data.positions = at; data.normals = normals; data.indices = index; data.applyToMesh(mesh);
  for (const kind of from.getVerticesDataKinds()) if (kind !== 'position' && kind !== 'normal') {
    const size = B.VertexBuffer.DeduceStride(kind), old = from.getVerticesData(kind); mesh.setVerticesData(kind, Array.from({ length: at.length / 3 * size }, (_, i) => (same[kind] || old)[i % size]));
  }
  const node = new B.TransformNode(name + ' node', scene); node.rotationQuaternion = B.Quaternion.Identity(); mesh.parent = node; mesh.material = from.material; still(mesh); node.setEnabled(false);
  return { node, meshes: [mesh] };
}

function bladeLook({ B, scene, N }, light, earth, fire) {
  const nodes = withParents(N, [...HANDS, 'hip_l', 'hip_r', 'grip_l', 'grip_r', 'ball_l', 'ball_r', 'pelvis']), { wake } = createFistlight(N, light), I = B.Quaternion.Identity();
  const parts = (n) => [n, ...n.getChildMeshes()].filter((m) => m.getTotalVertices?.() > 0), dagger = N.H_Dagger, knife = N.H_Knife, ball = N.H_Ball, still = (m) => Object.assign(m, { isPickable: false, alwaysSelectAsActiveMesh: true, doNotSyncBoundingInfo: true, renderOverlay: false });
  /** A copy of a prop under a node of its own, so the prop keeps its own turn */
  function copy(prop, name, parent) {
    const node = new B.TransformNode(name, scene); node.parent = parent; node.rotationQuaternion = I.clone();
    const meshes = parts(prop).map((m) => { const c = m.clone(name, node); still(c); c.position.setAll(0); c.rotationQuaternion = I.clone(); c.scaling.setAll(1); return c; });
    return { node, meshes, from: parts(prop) };
  }
  const blades = [['l', 'hip_r'], ['r', 'hip_l']].map(([s, hip]) => ({ s, hip: N[hip], grip: N['grip_' + s], ...copy(dagger, 'hashashin blade ' + s, N[hip]), out: false, k: 0, p0: new B.Vector3(), q0: I.clone(), s0: new B.Vector3(1, 1, 1), past: [], tip: null }));
  // The dagger that flies turns round its middle; `node` is the middle
  const thrown = copy(dagger, 'hashashin thrown', null), orb = copy(ball, 'hashashin ball', N.grip_r); thrown.node.setEnabled(false);
  for (const p of [dagger, knife, ball]) p.setEnabled(false);
  const stars = STARS.map((o, i) => ({ ...o, ...createStar(B, scene, parts(dagger)[0], 'hashashin star ' + i, still), p0: null }));
  const all = [...blades, thrown, orb, ...stars], rel = new B.Matrix(), inv = new B.Matrix(), v = new B.Vector3(), x = new B.Vector3(), y = new B.Vector3(), z = new B.Vector3();
  /** One clean stroke through the points a limb went through: broad and faint, with a bright thin core. The newest end is the thick one.
   *  It bows a little away from his hips, or a quick kick would leave a straight line like a beam */
  function crescent(past, power, width) {
    const p = curve(past), n = p.length - 1; if (n < 6) return;
    const dx = p[0][0] - p[n][0], dy = p[0][1] - p[n][1], c = N.pelvis.getAbsolutePosition(), way = ((p[0][0] + p[n][0]) / 2 - c.x) * -dy + ((p[0][1] + p[n][1]) / 2 - c.y) * dx < 0 ? -1 : 1;
    const at = (u, o, off) => { const q = (1 - u) * n, k = Math.min(n - 1, Math.floor(q)), r = q - k, a = p[k], b = p[k + 1]; for (let i = 0; i < 3; i++) o[i] = a[i] + (b[i] - a[i]) * r; const w = 0.56 * way * u * (1 - u); o[0] -= dy * w; o[1] += dx * w + off; };
    light?.silk((u, o) => at(u, o, 0), (u) => width * (0.08 + 0.92 * u ** 1.4), power * 0.8, 3, { fine: 0.7 });
    for (const [off, w, k] of [[0, 0.30, 1.5], [0.022, 0.16, 0.9], [-0.022, 0.16, 0.9]]) light?.silk((u, o) => at(u, o, off * u), (u) => width * w * (0.1 + 0.9 * u), power * k, 5 + off * 100, { fine: 1.2 });
  }
  const strike = {}; for (const n of [...HANDS, ...FEET]) strike[n] = []; let swung = '';
  const trail = { past: [] }, ring = { past: [] }, soles = [N.ball_l, N.ball_r].map((n) => ({ n, past: [] }));
  let last = '', high = [0, 0], seen = 0, glint = 0, facing = 1;

  /** From one mount to the other without a jump: what is left of the old place fades over a few frames */
  function move(b, out, now) {
    if (b.out !== out) {
      const to = out ? b.grip : b.hip; b.node.computeWorldMatrix(true); to.getWorldMatrix().invertToRef(inv); b.node.getWorldMatrix().multiplyToRef(inv, rel);
      b.node.parent = to; b.out = out; rel.decompose(b.s0, b.q0, b.p0); b.k = now ? 0 : 1; b.past.length = 0;
    }
  }
  function settle(b, dt) {
    b.k = Math.max(0, b.k - dt * 0.28); const k = smooth(b.k);
    b.p0.scaleToRef(k, b.node.position); B.Quaternion.SlerpToRef(I, b.q0, k, b.node.rotationQuaternion); b.node.scaling.set(lerp(1, b.s0.x, k), lerp(1, b.s0.y, k), lerp(1, b.s0.z, k)); b.node.computeWorldMatrix(true);
  }
  const dust = (px, n = 4, k = 1) => { const r = Math.random; for (let j = 0; j < n; j++) earth?.puff(px + (r() - 0.5) * 0.3, 0.06, (r() - 0.5) * 0.4, { vx: (r() - 0.5) * 1.8 * k, vy: 0.25, size: 0.12, grow: 0.4 * k, life: 26 + r() * 10, thick: 0.32 }); };
  const part = (t, a, b) => clamp((t - a) / (b - a), 0, 1);

  /** The two stars of the finisher: in his hand, turning through the air, then in the chest of the rival until the scene ends */
  function throwStars(id, T, s, rival) {
    for (const o of stars) {
      const on = id === 'ha_night' && T >= o.from && !!rival?.spine_03; o.node.setEnabled(on); if (!on) { o.p0 = null; continue; }
      const hand = N[o.hand].getAbsolutePosition(), n = o.node, W = rival.spine_03.computeWorldMatrix(true);
      if (T < o.go || !o.p0) o.p0 = T < o.go + 3 ? hand.clone() : new B.Vector3(s.x + s.f * 0.7, 1.4, 0);
      B.Vector3.TransformCoordinatesFromFloatsToRef(...o.at, W, v); B.Vector3.TransformNormalFromFloatsToRef(...STAR_IN, W, x); x.normalize(); B.Vector3.TransformNormalFromFloatsToRef(...STAR_UP, W, y); y.normalize(); B.Vector3.CrossToRef(x, y, z); z.normalize(); B.Vector3.CrossToRef(z, x, y);
      const u = part(T, o.go, o.hit), dir = Math.sign(v.x - o.p0.x) || 1;
      if (u < 1) {
        B.Vector3.LerpToRef(o.p0, v, u, n.position); B.Quaternion.RotationAxisToRef(B.Axis.Z, T < o.go ? 0.5 : -dir * (T - o.go) * 1.1, n.rotationQuaternion);
        if (u > 0) { const a = o.p0, b = n.position; for (const e of [1, -1]) light?.silk((k, q) => { const w = Math.max(0, u - 0.55 * (1 - k)), g = -dir * w * 11 + (e > 0 ? 0 : PI); q[0] = lerp(a.x, v.x, w) + Math.cos(g) * 0.07; q[1] = lerp(a.y, v.y, w) + Math.sin(g) * 0.07; q[2] = lerp(a.z, v.z, w); }, (k) => 0.075 * (0.15 + 0.85 * k), 0.85, e + 4, { fine: 1.1 }); light?.glow(b.x, b.y, b.z + 0.1, 0.34, 0.25);
          const g = -dir * (T - o.go) * 1.1; for (let i = 0; i < 4; i++) light?.silk((k, q) => { const a = g + i * PI / 2; q[0] = b.x + Math.cos(a) * 0.15 * k; q[1] = b.y + Math.sin(a) * 0.15 * k; q[2] = b.z - 0.03; }, (k) => 0.05 * (1 - k), 0.7, i, { fine: 0.8 }); }
      } else { n.position.set(v.x - x.x * 0.07, v.y - x.y * 0.07, v.z - x.z * 0.07); B.Quaternion.RotationQuaternionFromAxisToRef(x, y, z, n.rotationQuaternion); }
    }
  }

  return {
    meshes: all.flatMap((c) => c.meshes),
    update({ s, opp, rival, clip, hidden, frozen, dtFrames, index, pr }) {
      const skin = parts(dagger)[0]?.material; if (skin) for (const c of all) for (const m of c.meshes) if (m.material !== skin) m.material = skin;      // the second outfit has its own
      for (const c of [thrown, orb]) c.node.setEnabled(false);
      // ---- the dagger in the air: it goes on even while he is not there
      const shot = (pr || []).find((p) => p.o === index && p.k === 'knife');
      if (shot) {
        const tip = (a) => -shot.f * a * SPIN + 0.4, x0 = (a) => shot.x - shot.f * PROJ.knife.speed * (shot.a - a) / 60, a = tip(shot.a), n = thrown.node, now = shot.a;
        n.setEnabled(true); B.Quaternion.RotationAxisToRef(B.Axis.Z, a - PI / 2, n.rotationQuaternion); n.position.set(shot.x - Math.cos(a) * MID * BIG, shot.y - Math.sin(a) * MID * BIG, 0); n.scaling.setAll(BIG);
        // both ends draw a line through the air, wound round each other
        for (const [e, w] of [[1, 0.09], [-1, 0.06]]) light?.silk((u, o) => { const b = Math.max(0, now - 12 * (1 - u)), q = tip(b); o[0] = x0(b) + e * Math.cos(q) * 0.29; o[1] = shot.y + e * Math.sin(q) * 0.29; o[2] = 0; }, (u) => w * (0.2 + 0.8 * u), 0.8, e + 4, { fine: 1.1 });
        light?.glow(shot.x, shot.y, -0.05, 0.38, 0.4);
      }
      const id = clip?.id || '', T = clip?.f ?? 0;
      if (!hidden) for (const n of nodes) n.computeWorldMatrix(true);
      throwStars(id, T, s, rival);
      if (hidden) return;
      const t = s.st === 'atk' && id !== 'ha_night' ? s.t : Math.floor(T), plan = s.st === 'getup' ? null : id === 'ha_run' && s.mv === 'moon' ? both(0, 99) : DRAWN[id], dt = frozen ? 0 : dtFrames, jumped = Math.abs(s.x - seen) > 0.6; seen = s.x;
      let drawn = 0;
      for (const b of blades) {
        const w = plan?.[b.s], out = !!w && T >= w[0] && T < w[1];
        if (id !== 'ha_dagger' || T < LET_GO) { if (!shot) b.node.setEnabled(true); } else if (b.s === 'r') b.node.setEnabled(T > BACK && !shot);
        move(b, out, jumped); settle(b, dt); drawn += out ? 1 : 0;
        // the point of the blade, for the trail behind it
        B.Vector3.TransformCoordinatesFromFloatsToRef(0, 0.33, 0.05, b.node.getWorldMatrix(), v);
        if (jumped || !out || b.k > 0.3) b.past.length = 0;
        if (b.past.length && Math.hypot(v.x - b.past[0][0], v.y - b.past[0][1]) > 1.1 || s.f !== facing) b.past.length = 0;      // he turned round: no trail through the air
        if (out && !frozen) { b.past.unshift([v.x, v.y, v.z]); if (b.past.length > 8) b.past.pop(); trail.past = curve(b.past); wake(trail, 0.62, 0.12); }
      }
      facing = s.f; glint = lerp(glint, drawn ? 1 : 0, 1 - Math.pow(0.8, dtFrames));
      if (glint > 0.05 && !frozen) fire?.lamp(index, s.x + s.f * 0.4, s.y + 1.2, -0.7, 0.55 * glint, 'moon');
      const o = BALL[id]; if (o && T >= o[0] && T < o[1]) { orb.node.setEnabled(true); orb.node.position.set(0.02, 0.02, 0); }

      // ---- hands and feet: the crescent of the blow, and a little moonlight on him while it lands
      const mv = s.st === 'atk' && LIMB[s.mv] && !plan ? moveData(s.ch, s.mv) : null, from = mv ? Math.max(1, mv.s - 9) : 0;
      if (swung !== s.mv || !mv || jumped || s.t < from) { for (const n in strike) strike[n].length = 0; swung = mv ? s.mv : ''; }
      if (mv && s.t >= from && s.t <= mv.s + mv.a + 9) {
        const big = mv.heavy || mv.kd, k = clamp((s.t - from) / 4, 0, 1) * (1 - part(s.t, mv.s + mv.a, mv.s + mv.a + 9)), hit = 1 - clamp(Math.abs(s.t - mv.s) / 7, 0, 1);
        for (const n of LIMB[s.mv]) {
          const q = N[n].getAbsolutePosition(), h = strike[n]; if (!frozen && s.t <= mv.s + mv.a) { h.unshift([q.x, q.y, q.z]); if (h.length > 9) h.pop(); }
          crescent(h, (big ? 1.7 : 1.35) * k, big ? 0.30 : 0.22); if (hit > 0) light?.glow(q.x, q.y, q.z - 0.08, big ? 0.30 : 0.2, 0.42 * hit);
        }
        fire?.lamp(index, s.x + s.f * 0.5, s.y + 1.25, -1.1, (big ? 1.5 : 1.05) * k, 'moon');
      }
      // ---- who took the pommel on the back of the head sees stars: three pale sparks go round his head
      if (opp?.st === 'hit' && opp.dz && rival?.head) {
        const h = rival.head.getAbsolutePosition(), k = smooth(opp.t / 8), w = opp.t * 0.11;
        for (let j = 0; j < 3; j++) {
          const a = w + j * 2.094, on = (g, o) => { o[0] = h.x + Math.cos(g) * 0.25; o[1] = h.y + 0.27 + Math.sin(g) * 0.035; o[2] = h.z + Math.sin(g) * 0.25; }, q = [0, 0, 0];
          light?.silk((u, o) => on(a - 1.5 * (1 - u), o), (u) => 0.055 * u, 0.9 * k, j, { fine: 1 }); on(a, q); light?.glow(q[0], q[1], q[2], 0.13, 0.8 * k);
        }
      }

      // ---- the counter: both feet draw a new moon through the air
      if (id === 'ha_riposte' && T > 10 && T < 34) {
        if (!frozen) for (const L of soles) { const p = L.n.getAbsolutePosition(); L.past.unshift([p.x, p.y, p.z]); if (L.past.length > 10) L.past.pop(); }
        const k = Math.sin(PI * part(T, 10, 34)) ** 0.6;
        for (const L of soles) { trail.past = curve(L.past); wake(trail, 1.1 * k, 0.26); }
        const q = soles[0].n.getAbsolutePosition(); light?.glow(q.x, q.y, q.z, 0.5, 0.45 * k); fire?.lamp(index, q.x, q.y, -0.7, 1.5 * k, 'moon');
      } else for (const L of soles) L.past.length = 0;
      // ---- the grab: a ring of pale light round the neck he turns about
      if (id === 'ha_grab' && T > 34 && T < 84) {
        const q = N.pelvis.getAbsolutePosition(), h = N.head.getAbsolutePosition(), k = Math.sin(PI * part(T, 34, 84)) ** 0.7;
        if (!frozen) { ring.past.unshift([h.x, h.y, h.z]); if (ring.past.length > 11) ring.past.pop(); }
        trail.past = curve(ring.past); wake(trail, 0.8 * k, 0.2); fire?.lamp(index, q.x, q.y + 0.3, -0.8, 0.9 * k, 'moon');
      } else ring.past.length = 0;

      // the draw: the blade catches the light where it comes out of the cloth, and once more when it stands before his face
      if (id === 'ha_grab' && T > 119 && T < 150) {
        const b = blades[1]; B.Vector3.TransformCoordinatesFromFloatsToRef(0, 0.05 + 0.28 * part(T, 122, 134), 0.03, b.node.getWorldMatrix(), v); const k = 0.75 * Math.max(Math.sin(PI * part(T, 120, 128)), Math.sin(PI * part(T, 129, 139)) ** 2 * 1.2);
        light?.glow(v.x, v.y, v.z - 0.08, 0.2, 0.8 * k); fire?.lamp(index, s.x - s.f * 0.5, 1.2, -1.1, 1.3 * part(T, 119, 124) * (1 - part(T, 143, 150)), 'moon');
      }

      // ---- the finisher: the edge shines at the throat, and when it is over a thin moon stands up behind him
      if (id === 'ha_night' && T > 170 && T < 192 && rival?.neck_01) {
        const q = rival.neck_01.getAbsolutePosition(), k = Math.sin(PI * part(T, 170, 192)) ** 0.7; light?.glow(q.x + s.f * 0.12, q.y + 0.06, -0.2, 0.42, 0.5 * k); fire?.lamp(index, q.x, q.y, -0.7, 1.1 * k, 'moon');
      }
      if (id === 'ha_night' && T > 220) {
        const k = smooth(part(T, 222, 240)), cx = s.x + s.f * 0.05, cy = 1.32, R = 0.98;
        for (let j = 0; j < 7; j++) light?.silk((u, q) => { const a = PI * (0.62 + 1.12 * u), r = R - 0.05 * j * Math.sin(PI * u); q[0] = cx + Math.cos(a) * r * s.f; q[1] = cy + Math.sin(a) * r; q[2] = 1.25; }, (u) => 0.17 * Math.sin(PI * u) ** 0.8, k * 1.25, j * 0.7, { fine: 0.6 });
        light?.glow(cx - s.f * 0.3, cy, 1.3, 1.7, 0.30 * k);
      }

      // ---- once a frame of the fight
      const key = `${s.st}:${s.mv}:${id}:${t}`, now = key !== last; last = key;
      if (!now || frozen) return;
      if (o && t === o[1]) smokeBall(earth, s.x + s.f * 0.35, 0.08, id === 'ha_night' ? 1.5 : 1.15);
      if (id === 'ha_night') { if (t === 144) { smokeBall(earth, s.x + s.f * 0.2, 0.08, 1.1, -0.15); smokeBall(earth, s.x - s.f * 0.2, 0.5, 0.7); } if (t === 34) dust(s.x + s.f * 0.4, 5, 1.2); if (t === 61) dust(s.x, 9, 1.6); if (t === 218) dust(s.x + s.f * 0.9, 7, 1.4); return; }
      if (id === 'ha_perch') { if (t === 26) dust(s.x, 9, 1.7); if (t === 74) dust(s.x, 6, 1.2); if (t === 81) dust(s.x, 5, 1); if (t === 89) dust(s.x + s.f * 0.2, 6, 1.3); return; }
      if (id === 'ha_grab') { if (t === 109) { smokeBall(earth, s.x - s.f * 0.35, 0.08, 0.9); smokeBall(earth, s.x + s.f * 0.1, 0.1, 0.7, 0.7); } if (t === 155) smokeBall(earth, s.x, 0.1, 1); if (t === 100) dust(s.x, 6, 1.3); return; }
      if (id === 'ha_riposte' && t === 8) dust(s.x, 5, 1.2);
      if (id === 'ha_run' && t % 5 === 0) dust(s.x - s.f * 0.15, 1, 0.5);
      // Feet that come down out of the air raise a little dust
      ['ball_l', 'ball_r'].forEach((n, j) => { const p = N[n].getAbsolutePosition(); if (high[j] > 0.35 && p.y < 0.13) { dust(p.x, 2, 0.9); high[j] = 0; } else high[j] = Math.max(p.y, high[j] * 0.97); });
      if ((s.st === 'dashF' || s.st === 'dashB') && t === 3 || s.st === 'land' && t === 1) dust(s.x, 3);
      if (s.st === 'atk' && s.mv === 'under' && t > 12 && t < 28 && t % 4 === 0) dust(s.x, 2, 1.2);
    },
    release() { last = ''; high = [0, 0]; glint = 0; swung = ''; for (const n in strike) strike[n].length = 0; for (const b of blades) { move(b, false, true); b.k = 0; settle(b, 1); b.past.length = 0; b.node.setEnabled(true); } for (const c of [thrown, orb]) c.node.setEnabled(false); },
  };
}
