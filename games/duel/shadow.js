// Ghost Hashashin (the id is still `shadow`): Hashashin of Alamut in black, no face under the hood, two sickles at the belt. The ghosts he sends run on legs of
// their own, wait in his pit and strike beside him in the finisher. All of it is black: smoke, ink, flecks of ash; nothing of his shines.
// Model: art/ghost/make.sh · moves: art/moves11/shadow.py · numbers: roster/shadow.js
import { GRABS, middleOf, onPath } from './grabs.js';
import { PROJ, moveData } from './sim.js';
import { SHADOW_DIR } from './fire.js';
import { SCENES, placeAt, within } from './scenes.js';
import { createFistlight } from './fistlight.js';
import { clamp, defineKind, lerp, loadFiles, smooth, withParents } from './rig.js';

export const loadShadow = (part) => loadFiles(SHADOW_DIR, part === 'body' ? { glb: 'shadow.glb', cloth: 'shadow_grey.jpg' } : { bin: 'shadow_anim.bin', anim: 'shadow_anim.json' });

const PI = Math.PI, RUN = 7, STEPS = 22;      // RUN: the speed the feet of sd_run stand still at; STEPS: its length, one step of each leg (art/moves11/shadow.py)
const limb = (l, names, more) => Object.fromEntries(names.split(' ').map((n) => [n, { clip: 'sd_' + n, limb: l, ...more }]));
const ATK = {
  ...limb('hand_l', 'jab cjab'),
  ...limb('hand_r', 'straight longpoke darkpush lowslice apunch orb'),
  ...limb('hand_r', 'upper lowsickle turnchop twin nightrise wakeSickle dashchop asickle toss', { reach: 1.05 }),
  ...limb('ball_l', 'fkick bootslide dive'),
  ...limb('ball_r', 'round lowkick sweep sneakkick dashatk duskwheel twist akick wakeHeel eclipse'),
  tackle: { clip: 'sd_tackle' }, shslide: { clip: 'sd_shslide' }, portal: { clip: 'sd_portal' }, riposte: { clip: 'sd_riposte' }, tether: { clip: 'sd_tether', mute: true, reach: 0.6 },
  throw: { clip: 'sd_two', map: (m) => [[0, 0], [m.s, 6], [m.s + m.a, 9], [m.s + m.a + m.r, 0]] },
  ult: { clip: 'sd_ult', run: [9, 46] },
};

// A ghost that is sent out: the move that sends it, the clip of its blow, the frame of it that meets the rival, its last frame, and how far its feet are behind the
// point the rules move (`proj` in roster/shadow.js); from: the frame of the run at which the blow takes over, so that no leg jumps
const SENT = {
  clone: { mv: 'tackle', id: 'sd_shadeRam', hit: 8, last: 36, back: 0.15, from: 14.5 },
  cloneLow: { mv: 'shslide', id: 'sd_shadeSlide', hit: 9, last: 44, back: 0.4, from: 13.2 },
};
const LEAVES = 0.6, FRONT = 0.52;      // where the rules let it go, from him, and how near the rival is when they count the blow
const PIT_X = 0.42, PIT_Y = -0.78;     // the ghost in the pit: before the rival, out of the floor to the waist

/** His ghosts: [{ o: whose, s: the state rig.js draws (`ghost`: 1 whole … 0 gone), z: depth }]. They have no rules of their own, only a place and a frame of a clip (`dbl`) */
export function doubles(s) {
  const out = [], ghost = (p, x, f, id, frame, { y = 0, z = 0, b = 3, k = 1, ...more } = {}) => { if (k > 0.02) out.push({ o: s.p.indexOf(p), z, s: { ...p, x, y, z: 0, f, st: 'atk', hd: 0, ex: false, ghost: k, fl: 0, dbl: { id, f: frame, b }, ...more } }); };
  if (s.cin) {                       // the finisher: from the pit on, one ghost does on the far side of the victim what he does on the near one
    if (s.cin.k !== 'shadow') return out;
    const S = SCENES.shadow, { a, t, x: mid, f } = s.cin, p = s.p[a], v = placeAt(S.move.def, t), at = placeAt(S.move.att, t), [t0, t1] = S.twin;
    if (t >= 30 && t < 57) ghost(p, mid + f * (v[0] - PIT_X), f, 'sd_pit', t < 44 ? t - 30 : 14 + (t - 44), { y: t < 44 ? lerp(-2.1, PIT_Y, smooth((t - 32) / 11)) : PIT_Y + v[1], b: 0 });
    else if (t >= t0 && t < t1 && !within(S.hide.att, t)) ghost(p, mid + f * (2 * v[0] - at[0]), within(S.turn, t) ? f : -f, 'sd_abyssGhost', t, { y: at[1], z: 0.06, b: 0, k: 1 - smooth((t - S.poof) / (t1 - S.poof)) });
    return out;
  }
  // It comes out of the dark behind him while he still gives the sign, and runs past him. The blow begins as many frames before the rival as it needs to be there in time,
  // from any distance; one that meets nobody strikes at the end of its way
  const runner = (p, k, x, f, age, z, spent = 0) => {
    const S = SENT[k], P = PROJ[k], step = P.speed / 60, gap = (s.p[1 - s.p.indexOf(p)].x - x) * f - FRONT - S.back;
    const F = spent ? S.hit + spent : S.hit + Math.max(gap < 0 ? Math.min(12, -gap / step) : -gap / step, Math.min(0, age - P.life));
    if (F >= 0) ghost(p, x, f, S.id, Math.min(S.last, F), { z, b: 3, k: 1 - smooth((spent - 5) / (P.after - 5)) }); else ghost(p, x, f, 'sd_run', (S.from + STEPS * 12 + F * P.speed / RUN) % STEPS, { z, b: 2 });      // round and round: past the end of the clip its legs would stand still
  };
  for (const pr of s.pr) if (SENT[pr.k]) runner(s.p[pr.o], pr.k, pr.x - pr.f * SENT[pr.k].back, pr.f, pr.a, 0.34 * (1 - smooth(pr.a / 8)), pr.e || 0);
  s.p.forEach((p, i) => {
    const foe = s.p[1 - i]; if (p.ch !== 'shadow') return;
    // The pit: hands come up under the rival, and what they hold goes down with them. Then the same ghost stands on him high above, lets go and brings the heel down
    if (foe.st === 'portal') {
      const t = foe.t, f = -foe.f;
      if (t < 12) ghost(p, foe.x - f * PIT_X, f, 'sd_pit', 14 + t, { y: PIT_Y + foe.y, b: 0 });
      else if (t >= 13) ghost(p, foe.x + f * 0.05, f, 'sd_sky', t, { y: t < 28 ? foe.y + 0.2 : 1.95 + 0.1 * smooth((t - 28) / 12), b: 0, k: 1 - smooth((t - 31) / 9) });
      return;
    }
    if (p.hd || p.st !== 'atk' && p.st !== 'throwing') return;
    if (p.mv === 'portal' && p.st === 'atk' && p.t >= 12 && p.t < 38) {
      const m = moveData('shadow', 'portal'); ghost(p, p.x + p.f * (Math.min(m.reach[1], Math.abs(foe.x - p.x)) - PIT_X), p.f, 'sd_pit', Math.min(14, p.t - 12), { y: p.t <= m.s ? lerp(-2.1, PIT_Y, smooth((p.t - 12) / 12)) : lerp(PIT_Y, -2.1, smooth((p.t - m.s - 2) / 10)), b: 0 });
    }
    if (p.st === 'atk') for (const k in SENT) if (p.mv === SENT[k].mv && !s.pr.some((q) => SENT[q.k] && s.p[q.o] === p && !q.e)) {
      const n = moveData('shadow', p.mv).s - p.t; if (n > 0) runner(p, k, p.x + p.f * (LEAVES - SENT[k].back - PROJ[k].speed * n / 60), p.f, -n, 0.34);
    }
    // Beside him in his strings: he tears his claws open, it brings the sickle down
    if (p.st === 'atk' && p.mv === 'twin') ghost(p, p.x + p.f * 0.28, p.f, 'sd_twin_b', p.t, { z: 0.32, b: 2 });
    // The grab: his twin holds the rival from behind
    const G = GRABS.shadow;
    if (p.st === 'throwing' && p.gl === G.len && p.t >= G.twin[0] && p.t < G.twin[1]) { const [x, z] = onPath(G, 'twin', p.t); ghost(p, middleOf(G, p) + p.f * x, p.f, 'sd_twinHold', p.t, { z, b: 0, mv: 'twin', grab: 1 }); }
  });
  return out.slice(0, 2);
}
const pose = (s) => (s.dbl ? { ...s.dbl, atk: undefined } : null);

export const shadowKind = (fire, light) => defineKind('shadow', {
  body: 'ShadowBody', drape: { f: 0.14, b: 0.10, thigh: 0.115, lift: 1.3 }, edge: 0.28, sheen: 0.35, deep: 0.5, dye: '#ffffff', atk: ATK, own: 'sd_', idle: 'sd_idle', intro: 'sd_intro', win: 'sd_win', throwing: 'sd_two', thrown: 'sd_twinned',
  before: { throwing: ['sh31_throw_pair', 66], thrown: ['fr32_thrown', 66] }, flips: false, airTime: 47, pose, double: ['sd_twin_b', 'sd_run', 'sd_shadeRam', 'sd_shadeSlide', 'sd_twinHold', 'sd_pit', 'sd_sky', 'sd_skyPrey', 'sd_abyssGhost'],
  look: (body) => graveLook(body, fire, light),
});

// From which frame of a clip to which the sickle of a hand is out of its loop at the belt
const both = (a, b) => ({ l: [a, b], r: [a, b] }), right = (a, b) => ({ r: [a, b] }), DRAWN = {
  sd_run: both(0, 999), sd_shadeRam: both(0, 999), sd_shadeSlide: both(0, 999), sd_ult: both(5, 46), sd_abyss: both(60, 150), sd_abyssGhost: both(0, 999), sd_riposte: both(5, 44), sd_twin_b: right(0, 999),
  sd_upper: right(3, 36), sd_lowsickle: right(3, 27), sd_longpoke: right(3, 26), sd_asickle: right(2, 40), sd_toss: right(3, 15),
  sd_turnchop: right(5, 33), sd_nightrise: right(3, 38), sd_wakeSickle: right(3, 32), sd_dashchop: right(3, 34), sd_win: right(14, 90),
};
const RUNS = new Set(['sd_run', 'sd_shadeRam', 'sd_shadeSlide']);
const HOOKS = new Set(['sd_toss']);      // here the right sickle leaves the hand and comes back later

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
  const nodes = withParents(N, ['hip_l', 'hip_r', 'grip_l', 'grip_r', 'hand_l', 'hand_r', 'ball_l', 'ball_r', 'head', 'spine_03', 'skirt_b_01', 'skirt_b_03', 'pelvis']), { wake, pillar } = createFistlight(N, light), I = B.Quaternion.Identity();
  const parts = (n) => [n, ...n.getChildMeshes()].filter((m) => m.getTotalVertices?.() > 0), prop = N.H_Sickle, still = (m) => Object.assign(m, { isPickable: false, alwaysSelectAsActiveMesh: true, doNotSyncBoundingInfo: true, renderOverlay: false });
  /** The sickle again under a node of its own, so the first one keeps its own turn */
  function copy(name, parent) {
    const node = new B.TransformNode(name, scene); node.parent = parent; node.rotationQuaternion = I.clone();
    return { node, meshes: parts(prop).map((m) => { const c = m.clone(name, node); still(c); c.position.setAll(0); c.rotationQuaternion = I.clone(); c.scaling.setAll(1); return c; }) };
  }
  const blades = [['l', 'hip_r'], ['r', 'hip_l']].map(([s, hip]) => ({ s, hip: N[hip], grip: N['grip_' + s], ...copy('ghost sickle ' + s, N[hip]), out: false, k: 0, p0: new B.Vector3(), q0: I.clone(), s0: new B.Vector3(1, 1, 1), past: [] }));
  const flown = copy('ghost sickle flown', null); flown.node.setEnabled(false); prop.setEnabled(false);
  const all = [...blades, flown], rel = new B.Matrix(), inv = new B.Matrix(), v = new B.Vector3(), trail = { past: [] }, limbTrail = { past: [], key: '' }, was = new B.Vector3(), lag = {};
  let grow = 0, seen = 0, facing = 1, last = '';
  /** A spike of black glass, one metre long: bent and uneven, with thorns along it */
  function thorn() {
    const RINGS = 16, SIDES = 7, P = [], I3 = [], Q = [];
    const horn = (x0, y0, z0, dx, dy, dz, len, r0, rings) => {      // from a point along a direction, thin at the end
      const o = P.length / 3, d = new B.Vector3(dx, dy, dz).normalize(), a = B.Vector3.Cross(d, Math.abs(d.y) > 0.9 ? B.Axis.X : B.Axis.Y).normalize(), c = B.Vector3.Cross(d, a);
      for (let i = 0; i <= rings; i++) { const u = i / rings, r = r0 * (1 - u) ** 0.75 * (1 + 0.28 * Math.sin(i * 2.7 + r0 * 90)), w = 0.35 * r0 * Math.sin(i * 1.3) * (1 - u); for (let j = 0; j < SIDES; j++) { const q = j / SIDES * 2 * PI + i * 0.35, ca = Math.cos(q) * r + w, sa = Math.sin(q) * r - w; P.push(x0 + d.x * u * len + a.x * ca + c.x * sa, y0 + d.y * u * len + a.y * ca + c.y * sa, z0 + d.z * u * len + a.z * ca + c.z * sa); } }
      for (let i = 0; i < rings; i++) for (let j = 0; j < SIDES; j++) { const n = (j + 1) % SIDES, p0 = o + i * SIDES + j, p1 = o + i * SIDES + n; I3.push(p0, p1, p0 + SIDES, p1, p1 + SIDES, p0 + SIDES); }
    };
    horn(0, 0, 0, 1, 0, 0, 1, 0.085, RINGS);
    for (let i = 0; i < 7; i++) { const w = i * 2.4; horn(0.10 + i * 0.115, 0, 0, 0.05, Math.cos(w), Math.sin(w), 0.21 - i * 0.017, 0.028, 3); }
    B.VertexData.ComputeNormals(P, I3, Q);
    const node = new B.TransformNode('ghost spike', scene), mesh = still(new B.Mesh('ghost spike', scene)), V = new B.VertexData(); V.positions = P; V.indices = I3; V.normals = Q; V.applyToMesh(mesh);
    const m = mesh.material = new B.StandardMaterial('ghost spike', scene); m.diffuseColor = new B.Color3(0.006, 0.006, 0.007); m.specularColor = new B.Color3(0.22, 0.225, 0.24); m.specularPower = 26; m.backFaceCulling = false;
    mesh.parent = node; node.rotationQuaternion = I.clone(); m.forceCompilation(mesh); node.setEnabled(false); return node;
  }
  const spike = thorn();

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

  /** The orb: a black ball in black smoke */
  function orb(x, y, f, age, k) {
    fire.darkbolt(x, y, 0, f, age, 1.7 * k, k); light?.glow(x, y, -0.15, 0.3 * k, 0.8 * k); fire.lamp(1, x, y + 0.1, -0.4, 2.4 * k, 'ash');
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
        if (q.k === 'orb') orb(q.x, q.y, q.f, q.a, smooth((q.a + 4) / 7));
        if (q.k === 'sickle') {
          const n = flown.node, a = -q.f * q.a * 0.5; off = true;
          n.setEnabled(true); n.scaling.set(1.25, 1.25, 1.25 * q.f); B.Quaternion.RotationYawPitchRollToRef(PI / 2, 0, 0, n.rotationQuaternion); n.rotationQuaternion.multiplyInPlace(B.Quaternion.RotationAxis(B.Axis.X, a * q.f)); n.position.set(q.x, q.y, 0);
          light?.silk((u, o) => { const b = Math.max(0, q.a - 8 * (1 - u)), w = b * 0.5, d = (q.a - b) / 60; o[0] = q.x - q.f * PROJ.sickle.speed * d + q.f * Math.cos(w) * 0.3; o[1] = q.y - (PROJ.sickle.vy - PROJ.sickle.grav * q.a / 60) * d + Math.sin(-w) * 0.3; o[2] = 0; }, (u) => 0.09 * (0.2 + 0.8 * u), 0.8, 3, { fine: 1.2 });
          f('shade', q.x, q.y - 0.05, 0.06, -q.f, 0.2, 0, 0.7, 0, 0.05, 0, T, 0.8, q.a & 1); light?.glow(q.x, q.y, -0.05, 0.28, 0.4);
        }
      }
      if (hidden) { spike.setEnabled(false); for (const b of blades) b.past.length = 0; return; }
      N.skirt_b_01.scaling.setAll(ghost && RUNS.has(id) ? 0.5 : 1);
      for (const n of nodes) n.computeWorldMatrix(true);
      const plan = s.st === 'getup' ? null : DRAWN[id], jumped = Math.abs(s.x - seen) > 0.6 || s.f !== facing, under = N.spine_03.getAbsolutePosition().y < 0.1;
      // ---- the black spike: out of the palm and into the rival in four frames; then it is hauled in
      const out = id === 'sd_tether' && s.st === 'atk' && !ghost && F >= 12 && F < 38;
      spike.setEnabled(out);
      if (out) {
        const h = N.hand_r.getAbsolutePosition(), far = s.x + s.f * (Math.min(Math.max(dist, 0.5), 4.2) + 0.32), len = Math.max(0.15, (far - h.x) * s.f * smooth((F - 12) / 4) * (1 - smooth((F - 32) / 6))), thick = 1 - 0.75 * smooth((F - 30) / 8), dy = 1.2 - h.y;
        spike.position.copyFrom(h); spike.scaling.set(len, thick, thick * s.f); B.Quaternion.RotationYawPitchRollToRef(s.f > 0 ? 0 : PI, 0, Math.atan2(dy, Math.max(0.6, len)), spike.rotationQuaternion);
        for (let i = 0; i < 5; i++) f('shade', h.x + s.f * len * (i + 0.4) / 5, h.y + dy * (i + 0.4) / 5 - 0.05, -0.06, -s.f * 0.6, 0.8, 0, 0.55, 0, 0.1, 0, T + i * 17, 0.8 * thick, i & 1);
        if (F < 17) fire.ash(h.x + s.f * len, h.y + dy - 0.1, h.y + dy + 0.1, 0, 3, 0.2, 1.4);
      }
      let steel = 0;
      for (const b of blades) {
        const w = plan?.[b.s], out = !!w && F >= w[0] && F < w[1], gone = b.s === 'r' && (off || HOOKS.has(id) && F >= w[1] && F < w[1] + 16);
        if (b.node.isEnabled(false) === gone) b.node.setEnabled(!gone);
        move(b, out, jumped || ghost); settle(b, frozen ? 0 : dtFrames); steel += out ? 1 : 0;
        // The point of the hook draws a black line behind it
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
      const runs = ghost && RUNS.has(id);      // its legs stay clear of smoke, and the tail of its coat is shorter: one sees them move
      if (!runs) for (const [n, o] of [['ball_l', 7], ['ball_r', 43]]) { const q = N[n].getAbsolutePosition(); if (q.y < 0.4) f('shade', q.x - s.f * 0.06, 0.02, q.z + 0.05, -s.f * 0.25, 0.97, 0, 0.42 + 0.3 * speed, 0, 0, 0, T * 0.8 + o, (0.32 + 0.3 * speed) * grow * low, o > 20); }
      for (let i = 0; i < (runs ? 2 : 3); i++) {
        const u = (T / 62 + i * 0.37) % 1, k = Math.sin(PI * u), q = i < 2 ? N[i ? 'upperarm_r' : 'upperarm_l'].getAbsolutePosition() : N.skirt_b_03.getAbsolutePosition();
        if (q.y > 0.1) f('shade', q.x - s.f * 0.12 * u, Math.max(0.03, q.y + 0.10 * u), q.z + 0.04, -s.f * 0.35, 0.94, 0, 0.40 + 0.3 * u, -s.f * (0.05 + 0.25 * speed), 0.05, 0, T * 0.7 + i * 23, (0.24 + 0.4 * speed) * k * grow, i & 1);
      }
      if (ghost) {      // it comes apart: more and more of it is flecks and smoke
        if (s.ghost < 0.97 && !frozen) { const top = N.head.getAbsolutePosition().y, lowest = Math.max(0.03, Math.min(top - 0.3, s.y)); fire.ash(pv.x, lowest, Math.max(0.4, top), pv.z, 2 + Math.round(4 * (1 - s.ghost)), 0.45, 0.9 + (1 - s.ghost)); f('shade', pv.x - s.f * 0.1, Math.max(0.02, pv.y - 0.5), pv.z, -s.f * 0.3, 1, 0, 1.3, 0, 0.1, 0, T, 1.1 * Math.sin(PI * s.ghost), false); }
        return;
      }
      // ---- the arm or the leg that strikes leaves smoke and a black line in the air
      const on = a && a.limb && t >= m.s - 5 && t <= m.s + (m.a || 1) + 4, L = limbTrail, k0 = on ? s.mv : '';
      if (L.key !== k0 || jumped) { L.past.length = 0; L.key = k0; }
      if (on) {
        const q = N[a.limb].getAbsolutePosition(), bare = !(plan && plan.r) || a.limb !== 'hand_r', w = drag('x', q, dt, 0.10);
        f('shade', q.x, q.y - 0.03, q.z - 0.06, 0, 1, 0, 0.8, w[0] * 1.6, w[1], 0, T + 11, 0.85 * grow, false);
        if (bare && !frozen) { L.past.unshift([q.x, q.y, q.z]); if (L.past.length > 9) L.past.pop(); trail.past = curve(L.past); wake(trail, m.heavy ? 0.8 : 0.55, m.heavy ? 0.15 : 0.09); }
      } else delete lag.x;

      // ---- the orb gathers in the right hand until the rules let it go
      if (s.st === 'atk' && s.mv === 'orb' && t > 3 && t < m.s) {
        const k = smooth((t - 3) / 12); fire.darkbolt(hr.x + s.f * 0.06, hr.y, hr.z - 0.02, s.f, t, 0.4 + 0.7 * k, k);
        light?.glow(hr.x, hr.y, hr.z - 0.15, 0.2 + 0.12 * k, 0.7 * k); fire.lamp(1, hr.x, hr.y, -0.5, 2 * k, 'ash');
      }
      // ---- the arm that sends a shadow out
      if (s.st === 'atk' && (s.mv === 'tackle' || s.mv === 'shslide') && t > 4 && t < m.s + 12) { const k = part(t, 4, m.s) * (1 - part(t, m.s, m.s + 12)); light?.glow(hr.x, hr.y, hr.z - 0.05, 0.3, 0.8 * k); fire.lamp(1, hr.x, hr.y, -0.5, 1.8 * k, 'ash'); }
      // ---- the pit: he pulls the dark of the ground up with both hands and throws it down
      if (s.st === 'atk' && s.mv === 'portal' && t > 3 && t < 36) {
        const k = smooth((t - 3) / 9) * smooth((36 - t) / 8);
        for (const [h, q] of [[hl, 0], [hr, 3]]) { light?.glow(h.x, h.y, h.z - 0.05, 0.32, 0.9 * k); f('shade', h.x, Math.max(0.03, h.y - 0.1), h.z - 0.06, 0, t < 22 ? 1 : 0.6, 0, 0.8 + 0.4 * k, 0, 0, 0, T * 1.2 + q * 13, 1.0 * k, q > 0); if (t < 24) pillar(h.x, h.z, Math.max(0.2, h.y), 0.55 * k, T * 0.02, q); }
        fire.lamp(1, (hl.x + hr.x) / 2, (hl.y + hr.y) / 2, -0.4, 2.6 * k, 'ash');
      }
      // ---- the counter: an unlit moon stands where the two hooks were torn apart, and the dead of the place come up round him
      if (id === 'sd_riposte' && F >= 9 && F < 40) {
        const k = Math.sin(PI * part(F, 9, 40)) ** 0.6, c = N.spine_03.getAbsolutePosition();
        for (let i = 0; i < 3; i++) pillar(s.x - s.f * 0.15 + Math.cos(i * 2.1) * 0.4, 0.15 + Math.sin(i * 2.1) * 0.35, 1.5 * k, 0.65 * k, T * 0.02, i);
        if (F > 18) for (let j = 0; j < 5; j++) light?.silk((u, o) => { const w = PI * (0.15 + 0.7 * u), R = 0.75 + 0.05 * j; o[0] = c.x + s.f * (0.1 + 0.35 * Math.sin(w)); o[1] = c.y + 0.12 + 0.05 * j; o[2] = -0.1 - Math.cos(w) * R; }, (u) => 0.12 * Math.sin(PI * u), 1.0 * k, j, { fine: 0.8 });
        light?.glow(c.x + s.f * 0.3, c.y + 0.15, -0.2, 0.6, 0.6 * k); fire.lamp(index, c.x + s.f * 0.3, c.y, -0.6, 3.2 * k, 'ash');
      }
      // ---- once a frame of the fight
      const key = `${s.st}:${s.mv}:${t}`, now = key !== last; last = key;
      if (!now || frozen) return;
      if (s.st === 'atk' && (s.mv === 'tackle' || s.mv === 'shslide') && t === 1) fire.smoke(s.x - s.f * 1.4, 0.7, 1.0);      // the dark his shadow comes out of
      if (id === 'sd_ult' && t === 5) fire.smoke(s.x, 0.6, 0.9);
      if ((id === 'sd_dashF' || id === 'sd_dashB') && t === 2) fire.smoke(s.x, 0.25, 0.5);
      if (id === 'sd_nightrise' && (t === 5 || t === 13)) fire.smoke(s.x + s.f * 0.15, 0.2, 0.7);
      if (id === 'sd_intro' && t === 1) fire.smoke(s.x, 0.3, 1.0);
    },
    release() { N.skirt_b_01.scaling.setAll(1); grow = 0; last = ''; fire.hue(0); for (const k in lag) delete lag[k]; limbTrail.past.length = 0; flown.node.setEnabled(false); spike.setEnabled(false); for (const b of blades) { move(b, false, true); b.k = 0; settle(b, 1); b.past.length = 0; b.node.setEnabled(true); } },
  };
}
