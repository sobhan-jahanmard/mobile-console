// Fire Hashashin: the hood and the stature of Hashashin, burnt. He fights with elbows, knees and shins, and what strikes is what burns: the fire lives in
// the slots of his iron guards and comes out on the limb that hits. Own things drawn here: the coal he throws, the molten chain out of his sleeve guard, the
// breath through the mask, the fire he hauls out of the floor, burning footprints when he runs, and the one blade on the small of his back (DRAWN).
// Model: art/fire_hashashin/make.sh · moves: art/moves11/ember.py · the files of the first fire fighter (clips, fire books) still come from models/azar
import { GETUP, moveData } from './sim.js';
import { AZAR_DIR } from './fire.js';
import { clamp, defineKind, lerp, loadFiles, smooth, withParents } from './rig.js';
import { ownTable } from './moves.js';
import { CHAIN_AIM, createChain } from './chain.js';
import { createFistlight } from './fistlight.js';

const PI = Math.PI;

// part: 'clips' (every match needs them, the other fighters play them too) or 'body'
export const loadAzar = (part) => loadFiles(AZAR_DIR, part === 'body' ? { glb: 'azar.glb', cloth: 'azar_red.jpg' } : { bin: 'azar_anim.bin', anim: 'azar_anim.json', fire: 'fire.json' });

// Every blow is a clip of his own (moves.js) that lasts as long as the move
const ATK = ownTable('em_', `jab jab2 elbow hook knee knee2 drive shin shin2 dig liver chop reap spin horns press scythe crown flyknee calf aelbow afist aknee wakeRise wakeLow
  dashatk dashknee riposte phoenix pillar breath burst meteor`, {
  coal: { clip: 'em_coal', mute: true, reach: 0.4 },
  comet: { clip: 'em_comet', run: [6, 15], reach: 1.15 },
  throw: { clip: 'em_grab', map: (m) => [[0, 0], [m.s, 7], [m.s + m.a, 10], [m.s + m.a + m.r, 0]] },
  // The haul starts when the chain has caught, near or far: from then on the clip follows the time since the catch
  lash: { clip: 'em_lash', chain: true, map: (m, c, s, opp) => { const at = caughtAt(s, opp, m); return at < 0 ? [[0, 0], [60, 60]] : [[0, 0], [at, Math.min(at, 27)], [at + 2, 29], [at + 13, 40], [Math.max(at + 20, 48), 48], [60, 60]]; } },
  ult: { clip: 'em_ult', run: [12, 46], map: () => [[0, 0], [74, 74]] },
});

// the frame of the throw in which the chain caught him (both clocks stop together in the hit freeze), or -1
function caughtAt(s, opp, m) {
  if (!opp || (opp.st !== 'hit' && opp.st !== 'ko')) return -1;
  const at = s.t - opp.t; return at >= m.s - 1 && at <= m.s + m.a + 1 ? at : -1;
}

// What burns in which blow: e elbow, f fist, k knee, s shin with the foot; l and r the side
const LIMBS = {
  jab: 'fl', jab2: 'el', elbow: 'er', hook: 'fl', dig: 'fr', liver: 'fl', spin: 'er', horns: 'el er', crown: 'er', dashatk: 'el', aelbow: 'er', afist: 'fl fr', wakeRise: 'er', riposte: 'fr',
  knee: 'kr', knee2: 'kl', drive: 'kr', flyknee: 'kl', dashknee: 'kr', aknee: 'kr', phoenix: 'kr sl', meteor: 'fr kr',
  shin: 'sr', shin2: 'sl', chop: 'sr', calf: 'sl', press: 'sr', reap: 'sl', scythe: 'sr', wakeLow: 'sl', pillar: 'fl fr', burst: 'fl fr',
};
const STRONG = new Set(['shin', 'shin2', 'drive', 'horns', 'riposte', 'phoenix', 'burst', 'meteor', 'wakeRise', 'crown', 'flyknee']);
// The blows of the grab and the finisher: [from, to, what burns, how much]
const PLAN = {
  em_grab: [[24, 35, 'kr', 0.45], [45, 56, 'kr', 0.5], [81, 92, 'kl', 0.55], [95, 107, 'kr', 0.7], [112, 130, 'fl fr', 0.9]],
  em_furnace: [[10, 22, 'el', 0.6], [27, 38, 'er', 0.6], [45, 58, 'kr', 0.7], [122, 154, 'er fl', 1.0], [170, 200, 'fl', 0.7]],
};
// From which frame of a clip to which the blade is in his hand (art/moves11/ember.py: the frames of `reach`)
const DRAWN = { em_comet: [5, 46], em_furnace: [66, 120] };
const COAL = { em_coal: [7, 24] };

// He gets up out of a turn on his back: the legs mow round, and he stands
function pose(s, cin) {
  if (s.st !== 'getup' || cin) return null;
  const e = (a, b) => smooth((s.t - a) / (b - a)), t = s.t;
  return { id: 'em_jump', f: t < 12 ? 26 : 50 + 14 * clamp((t - 12) / (GETUP - 12), 0, 1), b: 4, yaw: s.pn ? PI * (1 - e(3, 20)) : 2 * PI * e(3, 21), pitch: (s.pn ? -90 : 90) * (1 - e(6, 19)), rise: 0.34 * Math.sin(PI * clamp((t - 3) / 15, 0, 1)) };
}

export const azarKind = (fire, red, gold) => defineKind('ember', {
  body: 'AzarBody', edge: 0.5, drape: { f: 0.14, b: 0.10, thigh: 0.115, lift: 1.3 }, atk: ATK, pose, own: 'em_', idle: 'em_idle', intro: 'em_intro', win: 'em_win', throwing: 'em_grab', thrown: 'em_held', airTime: 50, flips: true,
  look: (body) => fireLook(body, fire, red, gold),
});

function fireLook({ B, scene, N, outer }, fire, red, gold) {
  const chain = createChain(B, scene, N);
  const nodes = withParents(N, ['lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r', 'ball_l', 'ball_r', 'head', 'pelvis', 'spine_01', 'grip_r', 'hip_r']), { wake } = createFistlight(N, gold), I = B.Quaternion.Identity();
  let heat = 1, reel = 0, backAt = -1, heldAt = -1, chainOn = false, groundX = 0, groundT = -1, jetT = -1, last = '', seen = 0, facing = 1;

  // ---------- the blade and the coals: copies of the props of the model
  const parts = (n) => [n, ...n.getChildMeshes()].filter((m) => m.getTotalVertices?.() > 0), still = (m) => Object.assign(m, { isPickable: false, alwaysSelectAsActiveMesh: true, doNotSyncBoundingInfo: true, renderOverlay: false });
  function copy(prop, name, parent) {
    const node = new B.TransformNode(name, scene); node.parent = parent; node.rotationQuaternion = I.clone();
    const meshes = parts(prop).map((m) => { const c = m.clone(name, node); still(c); c.position.setAll(0); c.rotationQuaternion = I.clone(); c.scaling.setAll(1); return c; });
    return { node, meshes };
  }
  const blade = { hip: N.hip_r, grip: N.grip_r, ...copy(N.F_Blade, 'fire hashashin blade', N.hip_r), out: false, k: 0, p0: new B.Vector3(), q0: I.clone(), s0: new B.Vector3(1, 1, 1), past: [] }, trail = { past: [] };
  const inHand = copy(N.F_Coal, 'fire hashashin coal', N.grip_r), pool = Array.from({ length: 4 }, (_, i) => copy(N.F_Coal, 'fire hashashin thrown ' + i, null)), all = [blade, inHand, ...pool];
  for (const p of [N.F_Blade, N.F_Coal]) p.setEnabled(false);
  for (const c of [inHand, ...pool]) c.node.setEnabled(false);
  const rel = new B.Matrix(), inv = new B.Matrix();
  function draw(out, now, dt) {
    const b = blade;
    if (b.out !== out) {
      const to = out ? b.grip : b.hip; b.node.computeWorldMatrix(true); to.getWorldMatrix().invertToRef(inv); b.node.getWorldMatrix().multiplyToRef(inv, rel);
      b.node.parent = to; b.out = out; rel.decompose(b.s0, b.q0, b.p0); b.k = now ? 0 : 1; b.past.length = 0;
    }
    b.k = Math.max(0, b.k - dt * 0.28); const k = smooth(b.k);
    b.p0.scaleToRef(k, b.node.position); B.Quaternion.SlerpToRef(I, b.q0, k, b.node.rotationQuaternion); b.node.scaling.set(lerp(1, b.s0.x, k), lerp(1, b.s0.y, k), lerp(1, b.s0.z, k)); b.node.computeWorldMatrix(true);
  }

  // ---------- fire
  const lag = {}, v = new B.Vector3(), p1 = new B.Vector3(), d1 = {}, limb = {}, prints = [], flying = new Map();
  const at = (n, x, y, z, out = p1) => { v.set(x, y, z); B.Vector3.TransformCoordinatesToRef(v, n.getWorldMatrix(), out); return out; };
  // the point of a flame stays behind what carries it
  function drag(id, p, dt, k) {
    const L = lag[id] || (lag[id] = { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0 });
    let x = (p.x - L.x) / dt, y = (p.y - L.y) / dt, z = (p.z - L.z) / dt; if (x * x + y * y + z * z > 625) x = y = z = 0;
    const w = Math.min(1, dt * 11); L.vx += (x - L.vx) * w; L.vy += (y - L.vy) * w; L.vz += (z - L.vz) * w; L.x = p.x; L.y = p.y; L.z = p.z;
    const n = Math.hypot(L.vx, L.vy, L.vz) * k, c = n > 0.5 ? 0.5 / n : 1; d1.x = -L.vx * k * c; d1.y = -L.vy * k * c; d1.z = -L.vz * k * c; return d1;
  }
  // [bone, where the flame starts and where it points, both along the bone from the joint down, how tall it is]: it runs along the limb and past what strikes
  const SPOT = { e: ['lowerarm_', 0.17, -0.10, 0.50], f: ['lowerarm_', 0.08, 0.36, 0.52], k: ['calf_', 0.26, -0.10, 0.62], s: ['calf_', 0.02, 0.50, 0.74] };
  function burnLimb(id, k, dt, T, power) {
    const [bone, y0, y1, H] = SPOT[id[0]], n = N[bone + id[1]], a = at(n, 0, y0, 0).clone(), b = at(n, 0, y1, 0).clone(), L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1, ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, uz = (b.z - a.z) / L;
    const d = drag(id, b, dt, 0.09), h0 = H * (0.6 + 0.5 * Math.min(1.2, k)), p0 = Math.min(1.05, k) * power, dx = d.x, dy = d.y + 0.05, dz = d.z;
    fire.flame('torch', a.x, a.y, a.z - 0.07, ux, uy, uz, h0, dx, dy, dz, T * 1.2, p0, false); fire.flame('torch', a.x + ux * 0.05, a.y + uy * 0.05, a.z + 0.06, ux, uy, uz, h0 * 0.85, dx, dy, dz, T * 1.2 + 29, 0.7 * p0, true);
    fire.flame('torch', b.x - ux * 0.06, b.y - uy * 0.06 - 0.02, b.z - 0.03, dx * 0.8, 1, 0, 0.24 * (0.6 + 0.5 * k), dx, dy, dz, T + 47, 0.75 * p0, true);
    if (k > 0.5) fire.spark(b.x, b.y, b.z, 0.12); if (k > 0.3) fire.lamp(1, b.x, b.y + 0.05, b.z - 0.75, 1.7 * k * power);
    const h = limb[id] || (limb[id] = { past: [] }); if (dt > 0.005) { h.past.unshift([b.x, b.y, b.z]); if (h.past.length > 8) h.past.pop(); } h.hot = 2;
    if (gold && k > 0.45) wake(h, 0.34 * k * power, 0.10);
  }
  const part = (t, a, b) => clamp((t - a) / (b - a), 0, 1), bump = (t, a, b, i = 5, o = 6) => smooth((t - a) / i) * smooth((b - t) / o);

  // ---------- the chain. Its tip is where the simulation reaches (sim: lash)
  function throwChain(s, opp, dist) {
    const m = moveData(s.ch, s.mv), end = m.s + m.a, t = s.t, at_ = caughtAt(s, opp, m);
    if (t < 2) { backAt = heldAt = -1; return null; }
    if (t < m.s) return { k: 'sling', turn: Math.pow((t - 2) / (m.s - 2), 1.25), loose: smooth((t - 1) / 8) };
    if (at_ >= 0) {
      heldAt = at_; const u = t - at_; if (u > 27 || t > 50) return null;
      // taut with a jolt when it bites and when he throws his weight back
      const shake = Math.sin(u * 2.3) * Math.exp(-u * 0.22) + 0.6 * (u > 5 ? Math.sin((u - 5) * 2.6) * Math.exp(-(u - 5) * 0.3) : 0);
      return { k: 'hold', x: s.x + s.f * dist, y: opp.y + CHAIN_AIM, wrap: smooth((u + 1.5) / 4) * (1 - smooth((u - 22) / 5)), shake, loose: 1 };
    }
    if (heldAt >= 0 && backAt < 0 && (t - heldAt > 22 || t > 45)) return null;        // it caught him and is home again; he only got over the blow
    const bounced = opp && (opp.st === 'bstun' || opp.st === 'cbstun') && dist > 0 && dist < m.reach[1] ? t - opp.t : -1;
    if (backAt < 0 && (bounced >= 0 && t - bounced > 2 || t >= end)) { backAt = t; reel = Math.max(0.6, reel); }
    if (backAt >= 0) {
      const u = clamp((t - backAt) / 20, 0, 1); if (u >= 0.9) return null;
      const x = lerp(reel, 0.4, smooth(u)); return { k: 'back', x: s.x + s.f * x, y: lerp(CHAIN_AIM, 0.35, Math.sin(PI * Math.min(1, u * 1.15))), wave: 0.35 * (1 - u), loose: 1 - 0.7 * u };
    }
    const u = clamp((t - m.s + 1) / m.a, 0, 1), out = m.reach[1] * (0.12 + 0.88 * u);
    reel = dist > 0 && opp.st !== 'down' && opp.st !== 'jump' ? Math.min(out, Math.max(0.6, dist - 0.16)) : out;
    return { k: 'fly', x: s.x + s.f * reel, y: s.y + CHAIN_AIM, wave: 1 - 0.75 * u, loose: 1 };
  }

  return {
    meshes: [...chain.meshes, ...all.flatMap((c) => c.meshes)],
    update({ s, clip, opp, dist, hidden, frozen, dtFrames, index, pr }) {
      if (!fire) return;
      const skin = parts(N.F_Blade)[0]?.material; if (skin) for (const c of all) for (const m of c.meshes) if (m.material !== skin) m.material = skin;      // the second outfit has its own
      // frozen: the fire goes out; knocked out: it dies slowly
      heat = lerp(heat, frozen || s.st === 'thrown' && opp?.ch === 'frost' && s.t > 8 ? 0 : s.st === 'ko' ? 0.2 : 1, 1 - Math.pow(0.9, dtFrames));
      const dt = Math.max(0.004, dtFrames / 60), T = fire.frame(), fl = fire.flicker(), f = fire.flame, power = heat;

      // ---- coals in the air: they go on even while he is not there
      for (const c of [inHand, ...pool]) c.node.setEnabled(false);
      const mine = (pr || []).filter((p) => p.o === index && p.k === 'coal'), there = new Set();
      mine.forEach((p, i) => {
        const c = pool[i], id = p.n ?? i; there.add(id); flying.set(id, [p.x, p.y]); if (!c) return;
        const y = p.y + 0.05 * Math.sin(Math.min(1, p.a / 14) * PI);
        c.node.setEnabled(true); c.node.position.set(p.x, y, 0); c.node.scaling.setAll(1.35); B.Quaternion.RotationYawPitchRollToRef(p.a * 0.21, p.a * 0.13, -p.f * p.a * 0.46, c.node.rotationQuaternion);
        f('torch', p.x + p.f * 0.04, y - 0.02, -0.07, -p.f, 0.12, 0, 0.62, 0, 0.05, 0, T * 1.4 + 7, 0.95, false); f('torch', p.x + p.f * 0.03, y, 0.06, -p.f, 0.05, 0, 0.88, 0, 0.1, 0, T * 1.4 + 31, 0.7, true);
        f('torch', p.x + p.f * 0.03, y + 0.02, -0.05, -p.f * 0.5, 1, 0, 0.32, -p.f * 0.2, 0, 0, T + 50, 0.9, true);
        fire.spark(p.x - p.f * 0.15, y, 0, 0.1); fire.spark(p.x - p.f * 0.45, y, 0, 0.16); fire.lamp(1, p.x, y + 0.1, -0.45, 4.2 * fl);
      });
      for (const [id, q] of flying) if (!there.has(id)) { fire.puff(q[0], q[1], 0.62); flying.delete(id); }

      // ---- footprints that burn on after a run
      for (let i = prints.length - 1; i >= 0; i--) { const q = prints[i]; q.t += dtFrames; if (q.t > 34) { prints.splice(i, 1); continue; } const k = smooth(q.t / 3) * (1 - q.t / 34); f('torch', q.x, 0, q.z, 0, 1, 0, 0.16 + 0.30 * k, 0, 0, 0, T + i * 19, 0.9 * k * power, i & 1); }

      const live = !hidden && !frozen && s.st === 'atk', id = clip?.id || '', F = clip?.f ?? 0, m = s.st === 'atk' ? moveData(s.ch, s.mv) : null, t = s.t;
      let what = live && s.mv === 'lash' ? throwChain(s, opp, dist) : null;
      if (!live || s.mv !== 'lash') { reel = 0; backAt = heldAt = -1; }
      chainOn = !!what;
      if (s.st === 'intro') chain.release();
      chain.update({ what, f: s.f, shown: !hidden, heat, dt: dtFrames });
      if (hidden) return;
      for (const n of nodes) n.computeWorldMatrix(true);
      const jumped = Math.abs(s.x - seen) > 0.6; seen = s.x;

      // ---- the blade: a short hot edge, and what it leaves in the air
      const w = DRAWN[id], running = s.st === 'atk' && s.mv === 'comet' && id === 'em_run', out = s.st !== 'getup' && (running || !!w && F >= w[0] && F < w[1]), b = blade;
      draw(out, jumped, frozen ? 0 : dtFrames);
      if (jumped || !out || b.k > 0.4 || s.f !== facing) b.past.length = 0;
      facing = s.f;
      if (out && !frozen) {
        const tip = at(b.node, 0, 0.50, 0.06); if (b.past.length && Math.hypot(tip.x - b.past[0][0], tip.y - b.past[0][1]) > 1.2) b.past.length = 0;
        b.past.unshift([tip.x, tip.y, tip.z]); if (b.past.length > 9) b.past.pop(); trail.past = b.past;
        if (gold) { wake(trail, 0.75 * power, 0.17); }
        // one flame runs along the edge, from the guard to past the point; two smaller ones lick off its back
        { const lo = at(b.node, 0, 0.08, 0.02).clone(), hi = at(b.node, 0, 0.56, 0.05).clone(), L = Math.hypot(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z) || 1, ux = (hi.x - lo.x) / L, uy = (hi.y - lo.y) / L, uz = (hi.z - lo.z) / L, d = drag('b', hi, dt, 0.06), a = [d.x, d.y + 0.05, d.z];
          f('torch', lo.x, lo.y, lo.z - 0.04, ux, uy, uz, 0.80, ...a, T * 1.3, 0.9 * power, false); f('torch', lo.x + ux * 0.1, lo.y + uy * 0.1, lo.z + 0.03, ux, uy, uz, 0.66, ...a, T * 1.3 + 27, 0.65 * power, true);
          for (const [i, q] of [0.42, 0.75].entries()) f('torch', lo.x + ux * L * q, lo.y + uy * L * q - 0.01, lo.z - 0.02, ux * 0.6, uy * 0.6 + 0.8, 0, 0.20, ...a, T + i * 31, 0.6 * power, !!i); }
        fire.spark(tip.x, tip.y, tip.z, 0.1); fire.lamp(1, tip.x, tip.y, -0.8, 1.5 * fl * power);
      }

      // ---- what always smoulders: the slots of both sleeve guards; in the guard they burn
      const guard = ['block', 'cblock', 'bstun', 'cbstun'].includes(s.st), low = s.st === 'ko' || s.st === 'down' ? 0.3 : 1;
      for (const [S, o] of [['l', 0], ['r', 40]]) for (let i = 0; i < (guard ? 3 : 2); i++) {
        const p = at(N['lowerarm_' + S], 0, 0.06 + 0.08 * i, 0), d = drag('a' + S + i, p, dt, 0.07); f('torch', p.x, p.y - 0.01, p.z - 0.04, 0, 1, 0, (guard ? 0.34 : 0.15) + 0.03 * i, d.x, d.y, d.z, T + o + i * 17, (guard ? 0.95 : 0.55) * power * low, i & 1);
      }
      { const p = at(N.lowerarm_l, 0, 0.12, 0); fire.lamp(0, p.x + s.f * 0.1, p.y - 0.05, p.z - 0.55, (guard ? 1.3 : 0.45) * fl * power * low); if (guard) fire.spark(p.x, p.y, p.z, 0.12); }

      // ---- the limb that strikes
      if (live && LIMBS[s.mv]) { const e = m.s + m.a, k = bump(t, m.s - 6, e + (m.r ? 9 : 12)) * (STRONG.has(s.mv) ? 1.25 : 0.8); if (k > 0.04) for (const q of LIMBS[s.mv].split(' ')) burnLimb(q, k, dt, T, power); }
      if (!frozen && PLAN[id]) for (const [a, z, q, k0] of PLAN[id]) { const k = bump(F, a, z) * k0; if (k > 0.04) for (const l of q.split(' ')) burnLimb(l, k, dt, T, power); }
      for (const q in limb) if (--limb[q].hot < 0) limb[q].past.length = 0;

      // ---- the breath: out of the slots of the mask
      const bs = live && s.mv === 'breath' ? bump(t, m.s - 1, m.s + m.a + 5, 4, 7) : s.st === 'win' ? 0.75 * bump(F, 32, 74, 8, 12) : 0;
      if (bs > 0.03) {
        const up = s.st === 'win', h = N.head.getAbsolutePosition(), tilt = up ? 1.7 : -0.20 + 0.12 * Math.sin((t - m.s) * 0.35), l = Math.hypot(1, tilt), ux = s.f / l, uy = tilt / l, x = h.x + ux * 0.10, y = h.y + 0.03 + uy * 0.08;
        jetT = jetT < 0 ? 5 : jetT + dtFrames; const fr = jetT < 46 ? jetT : 28 + (jetT - 28) % 18;
        f('jet', x, y, h.z - 0.03, ux, uy, 0, (up ? 1.3 : 2.15) * Math.min(1.05, 0.35 + bs * 0.7), 0, 0.14, 0, fr, Math.min(1.2, bs * 1.4) * power, false);
        for (let i = 0; i < 3; i++) f('torch', x, y - 0.02, h.z - 0.06 + 0.05 * i, ux, uy + 0.12 * (i - 1), 0, 0.5 + 0.15 * i, 0, 0.1, 0, T * 1.6 + i * 19, 0.8 * bs * power, i & 1);
        fire.lamp(1, x + ux * 0.6, y + uy * 0.6, h.z - 0.7, 4 * fl * bs * power); fire.spark(x + ux * 0.6, y + uy * 0.6, h.z, 0.4); fire.spark(x + ux * 1.2, y + uy * 1.2, h.z, 0.4);
      } else jetT = -1;

      // ---- out of the floor: a row of flames runs to the other, and there it rises
      const pm = live && s.mv === 'pillar' ? m : null;
      if (pm) { if (t <= pm.s) groundX = s.x + s.f * clamp(dist > 0 ? dist : 1.2, 0.7, pm.reach[1]); groundT = (t - 9) / (pm.s - 9); } else groundT = -1;
      if (groundT >= 0) {
        const gs = bump(t, pm.s - 1, pm.s + pm.a + 9, 4, 10), run = clamp(groundT, 0, 1), x0 = outer.position.x + outer.scaling.x * 0.5, n = Math.min(16, Math.ceil(Math.abs(groundX - x0) / 0.32));
        for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, k = clamp((run - u) * 6, 0, 1) * clamp(1.15 - (run - u) * 0.9, 0, 1) * (gs > 0.05 ? 0.75 : 1); if (k > 0.03) f('torch', x0 + (groundX - x0) * u, 0.02, Math.sin(i * 2.3) * 0.07, 0, 1, 0, 0.42 + 0.38 * k + 0.12 * Math.sin(i * 1.7), outer.scaling.x * 0.12, 0, 0, T + i * 19, k * power, i & 1); }
        if (run > 0 && run < 1) { fire.lamp(1, x0 + (groundX - x0) * run, 0.3, -0.2, 3 * fl * power); fire.spark(x0 + (groundX - x0) * run, 0.05, 0, 0.3); }
        if (gs > 0.05) { const h = 3.3 * (0.35 + 0.65 * gs); f('pillar', groundX, 0, 0.08, 0, 1, 0, h * 0.86, 0, 0, 0, T * 1.4 + 13, 0.8 * power * gs, true); f('pillar', groundX, -0.02, -0.12, 0, 1, 0, h, 0, 0, 0, T * 1.4, power * gs, false); fire.lamp(1, groundX, 0.7, -0.3, 9 * fl * gs * power); fire.spark(groundX, 0, 0, 0.5); fire.spark(groundX, 0.3, 0, 0.9); }
      }
      // ---- thrown open: fire to both sides
      if (live && s.mv === 'burst') { const k = bump(t, m.s - 1, m.s + m.a + 10, 3, 9), g = part(t, m.s - 1, m.s + 9); if (k > 0.03) { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + 0.2, r = 0.3 + 0.85 * smooth(g); f('torch', s.x + Math.cos(a) * r, 0.75 + 0.5 * Math.sin(i * 2.4), Math.sin(a) * r * 0.5, Math.cos(a), 0.45, 0, 0.75 * k, 0, 0.15, 0, T * 1.3 + i * 11, k * power, i & 1); } fire.lamp(1, s.x, 1.1, -0.9, 4.5 * k * power); fire.spark(s.x, 1, 0, 0.8); } }
      // ---- the hot chain: a flame at its end and small ones along it
      if (chainOn) {
        const q = v.set(chain.tip.x, chain.tip.y, chain.tip.z).clone(), d = drag('tip', q, dt, 0.05), n = Math.min(9, Math.ceil(reel / 0.55)), c0 = chain.count();
        f('torch', q.x, q.y - 0.03, q.z, 0, 1, 0, 0.42, d.x, d.y, d.z, T + 40, 0.85 * power, false); fire.spark(q.x, q.y, q.z, 0.12);
        for (let i = 0; i < n; i++) { const c = chain.at(c0 - 4 - (i + 0.5) / n * (c0 - 24)); f('torch', c[0], c[1] - 0.02, c[2], 0, 1, 0, 0.16 + 0.06 * (i & 1), -outer.scaling.x * 0.04, 0, 0, T + i * 13, 0.55 * power, i & 1); }
        fire.lamp(1, q.x, q.y, q.z - 0.3, 3 * fl * power);
      }
      // ---- the coal in his hand; the fire he kneels over before a match
      const o = COAL[id]; if (o && F >= o[0] && F < o[1]) { inHand.node.setEnabled(true); inHand.node.position.set(0, 0.05, 0.03); const p = at(N.grip_r, 0, 0.05, 0.03), d = drag('coal', p, dt, 0.09); f('torch', p.x, p.y - 0.02, p.z - 0.05, 0, 1, 0, 0.34, d.x, d.y, d.z, T + 9, power, false); fire.lamp(1, p.x, p.y, p.z - 0.6, 1.3 * fl); fire.spark(p.x, p.y, p.z, 0.08); }
      if (id === 'em_intro' && F < 48) { const a = N.hand_l.getAbsolutePosition(), c = N.hand_r.getAbsolutePosition(), k = 0.55 + 0.45 * part(F, 16, 40); for (let i = 0; i < 3; i++) f('torch', (a.x + c.x) / 2 + s.f * 0.06, (a.y + c.y) / 2 + 0.02, (a.z + c.z) / 2 + 0.05 * (i - 1), 0, 1, 0, (0.38 + 0.12 * i) * k * 1.3, 0, 0, 0, T + i * 27, power, i & 1); fire.lamp(1, (a.x + c.x) / 2, (a.y + c.y) / 2 + 0.15, -0.8, 1.6 * k * fl); }

      // ---- the grab: whom he has sent away burns while he flies
      if (id === 'em_grab' && F > 124 && F < 148 && opp) { const k = bump(F, 123, 148, 2, 12), y = 1.0 - 0.7 * smooth(part(F, 128, 146)), w = Math.sign(s.x - opp.x) || 1; for (let i = 0; i < 3; i++) f('torch', opp.x - w * 0.08, y + 0.10 * (i - 1), -0.16 + 0.12 * i, w, 0.25 * (i - 1) + 0.1, 0, (0.95 - 0.15 * i) * k, 0, 0.10, 0, T * 1.3 + i * 21, k * power, i & 1); fire.lamp(1, opp.x, 0.9, -0.9, 2.6 * k); }

      // ---- once a frame of the fight
      const key = `${s.st}:${s.mv}:${id}:${s.st === 'atk' ? t : Math.floor(F)}`, now = key !== last; last = key;
      if (!now || frozen) return;
      const G = Math.floor(F), step = (n) => { const p = N[n].getAbsolutePosition(); if (p.y < 0.10 && !prints.some((q) => Math.abs(q.x - p.x) < 0.22)) { prints.push({ x: p.x - s.f * 0.05, z: p.z, t: 0 }); if (prints.length > 9) prints.shift(); } };
      if (id === 'em_run' || s.st === 'dashF' || s.st === 'dashB') { step('ball_l'); step('ball_r'); }
      if (live && s.mv === 'burst' && t === m.s) fire.puff(s.x, 1.05, 0.8);
      if (live && s.mv === 'phoenix' && t === m.s) fire.puff(s.x, 0.15, 0.7);
      if (id === 'em_grab' && G === 124) { fire.puff((s.x + (opp?.x ?? s.x)) / 2, 1.1, 0.8); }
      if (id === 'em_intro' && G === 48) fire.puff(s.x + s.f * 0.25, 1.4, 0.55);
    },
    release() { heat = 1; jetT = -1; last = ''; prints.length = 0; flying.clear(); chain.release(); blade.past.length = 0; draw(false, true, 1); for (const c of [inHand, ...pool]) c.node.setEnabled(false); },
  };
}
