// Undead Hashashin (the id is still `shadow`): a dead man out of Alamut. He stands bolt upright until his arms whip, two sickles hang at his belt, and
// his shadows run ahead of him and beside him on the same legs as he does. What shows is black smoke and the violet light of a grave.
// Model: art/undead/make.sh · moves: art/moves11/shadow.py · numbers: roster/shadow.js
import { ownTable } from './moves.js';
import { PROJ, moveData } from './sim.js';
import { SHADOW_DIR } from './fire.js';
import { createFistlight } from './fistlight.js';
import { clamp, defineKind, lerp, loadFiles, smooth, withParents } from './rig.js';

export const loadShadow = (part) => loadFiles(SHADOW_DIR, part === 'body' ? { glb: 'shadow.glb', cloth: 'shadow_grey.jpg' } : { bin: 'shadow_anim.bin', anim: 'shadow_anim.json' });

const PI = Math.PI, RUN = 7;          // RUN: the speed the feet of sd_run stand still at (art/moves11/shadow.py)
const limb = (l, names, more) => Object.fromEntries(names.split(' ').map((n) => [n, { clip: 'sd_' + n, limb: l, ...more }]));
const ATK = {
  ...ownTable('sd_', 'riposte portal eclipse dive'),
  ...limb('hand_l', 'jab jab2 cjab dashatk apunch bootslide'),
  ...limb('hand_r', 'straight tackle shslide wail'),
  ...limb('hand_r', 'upper lowsickle longpoke turnchop twin nightrise wakeSickle dashchop asickle sweep toss', { reach: 1.05 }),
  ...limb('ball_r', 'fkick round lowslice sneakkick duskwheel twist wakeHeel akick'),
  darkpush: { clip: 'sd_darkpush', limb: 'head', reach: 0.62 }, tether: { clip: 'sd_tether', mute: true, reach: 0.6 },
  throw: { clip: 'sd_grab', map: (m) => [[0, 0], [m.s, 5], [m.s + m.a, 7], [m.s + m.a + m.r, 0]] },
  ult: { clip: 'sd_ult', run: [9, 46] },
};

/** His shadows: [{ o: whose, s: the state rig.js draws, z: depth }]. They have no rules of their own, only a place and a frame of a clip (`dbl`) */
export function doubles(s) {
  const out = [], ghost = (p, x, f, id, frame, z = 0, b = 3) => out.push({ o: s.p.indexOf(p), z, s: { ...p, x, y: 0, f, st: 'atk', hd: 0, ex: false, ghost: 1, fl: 0, dbl: { id, f: frame, b } } });
  for (const pr of s.pr) {
    if (pr.k !== 'clone' && pr.k !== 'cloneLow') continue;
    const low = pr.k === 'cloneLow', p = s.p[pr.o], v = PROJ[pr.k].speed, gap = (s.p[1 - pr.o].x - pr.x) * pr.f, x = pr.x - pr.f * 0.4;
    // Ahead of the rival the legs give way to the blow: the tall one takes him by the throat, the low one falls on its face and shoots along the floor
    const near = gap > -0.4 && gap < (low ? 1.7 : 1.0);
    if (near) ghost(p, x, pr.f, low ? 'sd_bootslide' : 'sd_dashatk', low ? Math.min(19, 5 + (1.7 - gap) / v * 60) : Math.min(11, 2 + (1.0 - gap) / v * 60));
    else ghost(p, x, pr.f, 'sd_run', (pr.a + 4) * v / RUN);
  }
  for (const p of s.p) {
    if (p.ch !== 'shadow' || p.st !== 'atk' || p.hd) continue;
    if (p.mv === 'twin') ghost(p, p.x + p.f * 0.22, p.f, 'sd_twin_b', p.t, 0.42, 0);
    // The finisher: one runs on each side of him, out of step with each other
    if (p.mv === 'ult' && p.t >= 5 && p.t < 47) for (const [z, back, off] of [[0.72, 0.35, 7], [-0.62, 0.65, 16]]) ghost(p, p.x - p.f * (back + 0.5 * smooth((14 - p.t) / 9)), p.f, 'sd_run', p.t + off, z * smooth((p.t - 3) / 9));
  }
  return out.slice(0, 2);
}
const pose = (s) => (s.dbl ? { ...s.dbl, atk: undefined } : null);

export const shadowKind = (fire, light) => defineKind('shadow', {
  body: 'ShadowBody', drape: { f: 0.14, b: 0.10, thigh: 0.115, lift: 1.3 }, edge: 0.45, atk: ATK, own: 'sd_', idle: 'sd_idle', intro: 'sd_intro', win: 'sd_win', throwing: 'sd_grab', thrown: 'sd_held',
  before: { throwing: ['sh31_throw_pair', 66], thrown: ['fr32_thrown', 66] }, flips: false, airTime: 47, pose, double: ['sd_twin_b', 'sd_run'],
  look: (body) => graveLook(body, fire, light),
});

// From which frame of a clip to which the sickle of a hand is out of its loop at the belt
const both = (a, b) => ({ l: [a, b], r: [a, b] }), right = (a, b) => ({ r: [a, b] }), DRAWN = {
  sd_guard: both(0, 999), sd_guardIn: both(2, 999), sd_cguard: both(0, 999), sd_gjolt: both(0, 999), sd_cgjolt: both(0, 999), sd_run: both(0, 999),
  sd_upper: right(3, 36), sd_lowsickle: right(3, 28), sd_longpoke: right(3, 28), sd_asickle: right(2, 40), sd_toss: right(3, 15), sd_tether: right(3, 17),
  sd_turnchop: both(3, 36), sd_twin: both(3, 34), sd_twin_b: both(0, 999), sd_nightrise: both(4, 40), sd_wakeSickle: both(3, 34), sd_dashchop: both(4, 36), sd_sweep: both(3, 38), sd_eclipse: both(2, 40), sd_dive: both(3, 60),
  sd_riposte: both(0, 44), sd_ult: both(5, 46), sd_abyss: both(67, 184), sd_win: both(30, 999),
};
const HOOKS = new Set(['sd_toss', 'sd_tether']);      // here the right sickle leaves the hand and comes back later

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

function graveLook({ B, scene, N }, fire, light) {
  const nodes = withParents(N, ['hip_l', 'hip_r', 'grip_l', 'grip_r', 'hand_l', 'hand_r', 'ball_l', 'ball_r', 'head', 'spine_03', 'skirt_b_03', 'pelvis']), { wake, pillar } = createFistlight(N, light), I = B.Quaternion.Identity();
  const parts = (n) => [n, ...n.getChildMeshes()].filter((m) => m.getTotalVertices?.() > 0), prop = N.H_Sickle, still = (m) => Object.assign(m, { isPickable: false, alwaysSelectAsActiveMesh: true, doNotSyncBoundingInfo: true, renderOverlay: false });
  /** The sickle again under a node of its own, so the first one keeps its own turn */
  function copy(name, parent) {
    const node = new B.TransformNode(name, scene); node.parent = parent; node.rotationQuaternion = I.clone();
    return { node, meshes: parts(prop).map((m) => { const c = m.clone(name, node); still(c); c.position.setAll(0); c.rotationQuaternion = I.clone(); c.scaling.setAll(1); return c; }) };
  }
  const blades = [['l', 'hip_r'], ['r', 'hip_l']].map(([s, hip]) => ({ s, hip: N[hip], grip: N['grip_' + s], ...copy('undead sickle ' + s, N[hip]), out: false, k: 0, p0: new B.Vector3(), q0: I.clone(), s0: new B.Vector3(1, 1, 1), past: [] }));
  const flown = copy('undead sickle flown', null); flown.node.setEnabled(false); prop.setEnabled(false);
  const all = [...blades, flown], rel = new B.Matrix(), inv = new B.Matrix(), v = new B.Vector3(), trail = { past: [] }, limbTrail = { past: [], key: '' }, was = new B.Vector3(), lag = {};
  let grow = 0, seen = 0, facing = 1, last = '';

  function move(b, out, now) {
    if (b.out === out) return;
    const to = out ? b.grip : b.hip; b.node.computeWorldMatrix(true); to.getWorldMatrix().invertToRef(inv); b.node.getWorldMatrix().multiplyToRef(inv, rel);
    b.node.parent = to; b.out = out; rel.decompose(b.s0, b.q0, b.p0); b.k = now ? 0 : 1; b.past.length = 0;
  }
  function settle(b, dt) {
    b.k = Math.max(0, b.k - dt * 0.3); const k = smooth(b.k);
    b.p0.scaleToRef(k, b.node.position); B.Quaternion.SlerpToRef(I, b.q0, k, b.node.rotationQuaternion); b.node.scaling.set(lerp(1, b.s0.x, k), lerp(1, b.s0.y, k), lerp(1, b.s0.z, k)); b.node.computeWorldMatrix(true);
  }
  // Smoke stays behind the hand that moves
  function drag(id, p, dt, k) {
    const L = lag[id] || (lag[id] = { x: p.x, y: p.y, vx: 0, vy: 0 }), w = Math.min(1, dt * 7);
    let x = (p.x - L.x) / dt, y = (p.y - L.y) / dt;
    if (x * x + y * y > 400) x = y = 0;
    L.vx += (x - L.vx) * w; L.vy += (y - L.vy) * w; L.x = p.x; L.y = p.y;
    const n = Math.hypot(L.vx, L.vy) * k, c = n > 0.5 ? 0.5 / n : 1;
    return [-L.vx * k * c, -L.vy * k * c];
  }
  const part = (t, a, b) => clamp((t - a) / (b - a), 0, 1);

  /** The spirit: a face with burning eyes and an open mouth, and the shroud that streams behind it */
  function spirit(x, y, f, age, k, T) {
    fire.darkbolt(x, y, 0.02, f, age, 0.95 * k, k);
    const sway = Math.sin(age * 0.33) * 0.05, gape = 0.045 + 0.02 * Math.sin(age * 0.9);
    for (let i = 0; i < 7; i++) {
      const o = (i - 3) / 3, len = 1.25 - 0.35 * Math.abs(o);
      light?.silk((u, q) => { q[0] = x + f * (0.16 - len * u) * k; q[1] = y + sway + (o * 0.17 * (1 - 0.35 * u) + 0.10 * u * Math.sin(age * 0.42 - u * 6 + i * 1.3)) * k; q[2] = -0.05 + 0.06 * Math.cos(i * 2 + u * 3); }, (u) => 0.085 * k * Math.sin(PI * Math.min(1, u * 0.9 + 0.1)) ** 0.7, 0.62 * k, i, { fine: 1.3 });
    }
    for (const [ex, ey, r, p] of [[0.13, 0.075, 0.075, 1.5], [0.05, 0.085, 0.065, 1.2], [0.15, -gape, 0.05, 0.6]]) light?.glow(x + f * ex * k, y + sway + ey * k, -0.2, r * k, p * k);
    fire.lamp(1, x, y + 0.1, -0.5, 2.6 * k, 'violet');
  }

  return {
    meshes: all.flatMap((c) => c.meshes),
    update({ s, clip, dist, hidden, frozen, dtFrames, index, pr }) {
      const skin = parts(prop)[0]?.material; if (skin) for (const c of all) for (const m of c.meshes) if (m.material !== skin) m.material = skin;      // the second outfit has its own
      const T = fire.frame() * 1.35 + index * 29, id = clip?.id || '', F = clip?.f ?? 0, dt = Math.max(0.001, dtFrames / 60), f = fire.flame, ghost = !!s.ghost;
      flown.node.setEnabled(false); fire.hue(s.sk);
      // ---- what is under way goes on while he is not there
      let off = false;
      if (!ghost) for (const q of pr || []) {
        if (q.o !== index) continue;
        if (q.k === 'spirit') spirit(q.x, q.y, q.f, q.a, smooth((q.a + 3) / 9), T);
        if (q.k === 'sickle') {
          const n = flown.node, a = -q.f * q.a * 0.5; off = true;
          n.setEnabled(true); n.scaling.set(1.25, 1.25, 1.25 * q.f); B.Quaternion.RotationYawPitchRollToRef(PI / 2, 0, 0, n.rotationQuaternion); n.rotationQuaternion.multiplyInPlace(B.Quaternion.RotationAxis(B.Axis.X, a * q.f)); n.position.set(q.x, q.y, 0);
          light?.silk((u, o) => { const b = Math.max(0, q.a - 8 * (1 - u)), w = b * 0.5, d = (q.a - b) / 60; o[0] = q.x - q.f * PROJ.sickle.speed * d + q.f * Math.cos(w) * 0.3; o[1] = q.y - (PROJ.sickle.vy - PROJ.sickle.grav * q.a / 60) * d + Math.sin(-w) * 0.3; o[2] = 0; }, (u) => 0.09 * (0.2 + 0.8 * u), 0.8, 3, { fine: 1.2 });
          f('shade', q.x, q.y - 0.05, 0.06, -q.f, 0.2, 0, 0.7, 0, 0.05, 0, T, 0.8, q.a & 1); light?.glow(q.x, q.y, -0.05, 0.28, 0.4);
        }
      }
      if (hidden) { for (const b of blades) b.past.length = 0; return; }
      for (const n of nodes) n.computeWorldMatrix(true);
      const plan = s.st === 'getup' ? null : DRAWN[id], jumped = Math.abs(s.x - seen) > 0.6 || s.f !== facing, under = N.spine_03.getAbsolutePosition().y < 0.1;
      // ---- the sickle on its rope of smoke
      if (id === 'sd_tether' && F >= 17 && F < 38 && s.st === 'atk') {
        const hand = N.hand_r.getAbsolutePosition(), out = Math.min(clamp(dist, 0.4, 4.2), (F - 13) * 0.66) * Math.min(1, (38 - F) / 9), n = flown.node; off = true;
        n.setEnabled(true); n.scaling.set(1.25, 1.25, 1.25 * s.f); B.Quaternion.RotationYawPitchRollToRef(PI / 2, 0, -s.f * PI / 2, n.rotationQuaternion); n.position.set(s.x + s.f * (0.35 + out), 1.28 + 0.04 * Math.sin(F), 0);
        for (let i = 0; i < 3; i++) light?.silk((u, o) => { o[0] = lerp(hand.x, n.position.x, u); o[1] = lerp(hand.y, n.position.y, u) + 0.05 * Math.sin(u * 14 + F * 0.8 + i * 2) * Math.sin(PI * u); o[2] = lerp(hand.z, 0, u) + 0.04 * Math.cos(u * 14 + F * 0.8 + i * 2); }, () => 0.035, 0.75, i, { fine: 1.5 });
      }
      let steel = 0;
      for (const b of blades) {
        const w = plan?.[b.s], out = !!w && F >= w[0] && F < w[1], gone = b.s === 'r' && (off || HOOKS.has(id) && F >= w[1] && F < w[1] + 16);
        if (b.node.isEnabled(false) === gone) b.node.setEnabled(!gone);
        move(b, out, jumped || ghost); settle(b, frozen ? 0 : dtFrames); steel += out ? 1 : 0;
        // The point of the hook draws a line of grave light behind it
        B.Vector3.TransformCoordinatesFromFloatsToRef(0, 0.24, 0.26, b.node.getWorldMatrix(), v);
        if (jumped || !out || b.k > 0.3 || b.past.length && Math.hypot(v.x - b.past[0][0], v.y - b.past[0][1]) > 1.2) b.past.length = 0;
        if (out && !frozen && !under && s.st !== 'block' && s.st !== 'cblock') { b.past.unshift([v.x, v.y, v.z]); if (b.past.length > 9) b.past.pop(); if (!ghost) { trail.past = curve(b.past); wake(trail, 0.75, 0.13); } }
      }
      seen = s.x; facing = s.f;

      grow += ((frozen || s.st === 'ko' ? 0 : 1) - grow) * (1 - Math.pow(0.88, dtFrames));
      if (grow < 0.03) return;
      const a = s.st === 'atk' && !s.dbl ? ATK[s.mv] : null, m = a ? moveData('shadow', s.mv) : null, t = s.t;
      // ---- a thin black smoke comes off the bare hand, the coat and the feet; more of it when he is quick
      const hr = N.hand_r.getAbsolutePosition().clone(), hl = N.hand_l.getAbsolutePosition().clone(), pv = N.pelvis.getAbsolutePosition(), speed = Math.min(1, Math.hypot(pv.x - was.x, pv.y - was.y) / dt / 6); was.copyFrom(pv);
      const er = drag('r', hr, dt, 0.13), low = s.y < 0.3 && !under ? 1 : 0;
      if (hr.y > 0.05) f('shade', hr.x, hr.y - 0.06, hr.z + 0.03, 0, 1, 0, 0.55 + 0.2 * speed, er[0], er[1], 0, T, 0.55 * grow, false);
      for (const [n, o] of [['ball_l', 7], ['ball_r', 43]]) { const q = N[n].getAbsolutePosition(); if (q.y < 0.4) f('shade', q.x - s.f * 0.06, 0.02, q.z + 0.05, -s.f * 0.25, 0.97, 0, 0.42 + 0.3 * speed, 0, 0, 0, T * 0.8 + o, (0.32 + 0.3 * speed) * grow * low, o > 20); }
      for (let i = 0; i < 3; i++) {
        const u = (T / 62 + i * 0.37) % 1, k = Math.sin(PI * u), q = i < 2 ? N[i ? 'upperarm_r' : 'upperarm_l'].getAbsolutePosition() : N.skirt_b_03.getAbsolutePosition();
        if (q.y > 0.1) f('shade', q.x - s.f * 0.12 * u, Math.max(0.03, q.y + 0.10 * u), q.z + 0.04, -s.f * 0.35, 0.94, 0, 0.40 + 0.3 * u, -s.f * (0.05 + 0.25 * speed), 0.05, 0, T * 0.7 + i * 23, (0.24 + 0.4 * speed) * k * grow, i & 1);
      }
      if (ghost) return;
      // ---- the arm or the leg that strikes leaves smoke and a violet edge in the air
      const on = a && a.limb && t >= m.s - 5 && t <= m.s + (m.a || 1) + 4, L = limbTrail, k0 = on ? s.mv : '';
      if (L.key !== k0 || jumped) { L.past.length = 0; L.key = k0; }
      if (on) {
        const q = N[a.limb].getAbsolutePosition(), bare = !(plan && plan.r) || a.limb !== 'hand_r', w = drag('x', q, dt, 0.10);
        f('shade', q.x, q.y - 0.03, q.z - 0.06, 0, 1, 0, 0.8, w[0] * 1.6, w[1], 0, T + 11, 0.85 * grow, false);
        if (bare && !frozen) { L.past.unshift([q.x, q.y, q.z]); if (L.past.length > 9) L.past.pop(); trail.past = curve(L.past); wake(trail, m.heavy ? 0.8 : 0.55, m.heavy ? 0.15 : 0.09); }
      } else delete lag.x;

      // ---- the wail: breath gathers in front of the open mouth
      if (s.st === 'atk' && s.mv === 'wail' && t > 3 && t < m.s) {
        const k = smooth((t - 3) / 14), h = N.head.getAbsolutePosition();
        for (let i = 0; i < 6; i++) { const w = i * 1.05 + t * 0.22, r = 0.75 * (1 - k) + 0.10; light?.silk((u, o) => { const q = w + u * 1.5, R = r * (1 - 0.7 * u); o[0] = h.x + s.f * 0.16 + Math.cos(q) * R; o[1] = h.y + 0.08 + Math.sin(q) * R; o[2] = -0.08; }, (u) => 0.04 * Math.sin(PI * u), 0.7 * k, i, { fine: 1.4 }); }
        light?.glow(h.x + s.f * 0.14, h.y + 0.06, -0.15, 0.22 + 0.2 * k, 0.7 * k); fire.lamp(1, h.x + s.f * 0.3, h.y, -0.5, 2.2 * k, 'violet');
      }
      // ---- the arm that sends a shadow out
      if (s.st === 'atk' && (s.mv === 'tackle' || s.mv === 'shslide') && t > 4 && t < m.s + 12) { const k = part(t, 4, m.s) * (1 - part(t, m.s, m.s + 12)); light?.glow(hr.x, hr.y, hr.z - 0.05, 0.3, 0.8 * k); fire.lamp(1, hr.x, hr.y, -0.5, 1.8 * k, 'violet'); }
      // ---- the pit: he pulls the light of the ground up with both hands and throws it down
      if (s.st === 'atk' && s.mv === 'portal' && t > 3 && t < 36) {
        const k = smooth((t - 3) / 9) * smooth((36 - t) / 8);
        for (const [h, q] of [[hl, 0], [hr, 3]]) { light?.glow(h.x, h.y, h.z - 0.05, 0.32, 0.9 * k); f('shade', h.x, Math.max(0.03, h.y - 0.1), h.z - 0.06, 0, t < 22 ? 1 : 0.6, 0, 0.8 + 0.4 * k, 0, 0, 0, T * 1.2 + q * 13, 1.0 * k, q > 0); if (t < 24) pillar(h.x, h.z, Math.max(0.2, h.y), 0.55 * k, T * 0.02, q); }
        fire.lamp(1, (hl.x + hr.x) / 2, (hl.y + hr.y) / 2, -0.4, 2.6 * k, 'violet');
      }
      // ---- the counter: an unlit moon stands where the two hooks were torn apart, and the dead of the place come up round him
      if (id === 'sd_riposte' && F >= 9 && F < 40) {
        const k = Math.sin(PI * part(F, 9, 40)) ** 0.6, c = N.spine_03.getAbsolutePosition();
        for (let i = 0; i < 3; i++) pillar(s.x - s.f * 0.15 + Math.cos(i * 2.1) * 0.4, 0.15 + Math.sin(i * 2.1) * 0.35, 1.5 * k, 0.65 * k, T * 0.02, i);
        if (F > 18) for (let j = 0; j < 5; j++) light?.silk((u, o) => { const w = PI * (0.15 + 0.7 * u), R = 0.75 + 0.05 * j; o[0] = c.x + s.f * (0.1 + 0.35 * Math.sin(w)); o[1] = c.y + 0.12 + 0.05 * j; o[2] = -0.1 - Math.cos(w) * R; }, (u) => 0.12 * Math.sin(PI * u), 1.0 * k, j, { fine: 0.8 });
        light?.glow(c.x + s.f * 0.3, c.y + 0.15, -0.2, 0.6, 0.6 * k); fire.lamp(index, c.x + s.f * 0.3, c.y, -0.6, 3.2 * k, 'violet');
      }
      // ---- once a frame of the fight
      const key = `${s.st}:${s.mv}:${t}`, now = key !== last; last = key;
      if (!now || frozen) return;
      if (id === 'sd_ult' && t === 5) fire.smoke(s.x, 0.6, 0.9);
      if ((id === 'sd_dashF' || id === 'sd_dashB') && t === 2) fire.smoke(s.x, 0.25, 0.5);
      if (id === 'sd_nightrise' && (t === 5 || t === 13)) fire.smoke(s.x + s.f * 0.15, 0.2, 0.7);
      if (id === 'sd_intro' && t === 1) fire.smoke(s.x, 0.3, 1.0);
    },
    release() { grow = 0; last = ''; fire.hue(0); for (const k in lag) delete lag[k]; limbTrail.past.length = 0; flown.node.setEnabled(false); for (const b of blades) { move(b, false, true); b.k = 0; settle(b, 1); b.past.length = 0; b.node.setEnabled(true); } },
  };
}
