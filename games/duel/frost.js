// Ice Hashashin: his blows and what shows of his cold. Nothing burns round his hands; the cold becomes a thing instead: a sheet of ice between his
// palms when he guards, a shard as long as an arm, a floor that freezes under every step of his run, a pillar.
// Model: art/ice_hashashin · moves: art/moves11/frost.py · ice itself: ice.js · table: roster/frost.js
import { GETUP, PROJ, moveData } from './sim.js';
import { FROST_DIR } from './fire.js';
import { clamp, defineKind, lerp, loadFiles, smooth, withParents } from './rig.js';

export const loadFrost = (part) => loadFiles(FROST_DIR, part === 'body' ? { glb: 'frost.glb', cloth: 'frost_light.jpg' } : { bin: 'frost_anim.bin', anim: 'frost_anim.json', cold: 'cold.json' });

const PI = Math.PI;
// Every blow is a clip of his own (moves.js) that lasts as long as the move. limb: the hand or foot that strikes, it trails cold vapour
const by = (limb, names) => Object.fromEntries(names.split(' ').map((n) => [n, { clip: 'fz_' + n, limb }]));
const ATK = {
  ...by('hand_l', 'jab cjab'),
  ...by('hand_r', 'straight chop avalanche door bowl breath spire glacier riposte wakePalms icicles apunch shears dashatk'),
  ...by('ball_l', 'fkick round lowkick gate slide rift axel akick wakeSpin'),
  ...by('ball_r', 'sweep skate crescent lunge skyfall beam'),
  upper: { clip: 'fz_upper', limb: 'hand_r', reach: 0.75 },
  shot: { clip: 'fz_shot', limb: 'hand_r', reach: 0.6 },
  stake: { clip: 'fz_stake', limb: 'hand_r', map: () => [[0, 0], [40, 40]] },
  throw: { clip: 'fz_grab', map: (m) => [[0, 0], [m.s, 7], [m.s + m.a, 9], [m.s + m.a + m.r, 0]] },
  ult: { clip: 'fz_ult', run: [10, 46] },
};

// He does not climb to his feet: a slab of ice grows under his back and sets him upright like a statue
function pose(s, cin) {
  if (s.st !== 'getup' || cin) return null;
  const e = (a, b) => smooth((s.t - a) / (b - a));
  return { id: 'fz_rise', f: s.t * 30 / GETUP, b: 4, yaw: s.pn ? PI * (1 - e(5, 18)) : 0, pitch: (s.pn ? -90 : 90) * (1 - e(4, 18)), rise: 0.16 * Math.sin(PI * clamp(s.t / 20, 0, 1)) };
}

export const frostKind = (ice) => defineKind('frost', {
  body: 'FrostBody', edge: 0.4, drape: { f: 0.14, b: 0.10, thigh: 0.115, lift: 1.3 }, atk: ATK, pose, own: 'fz_', idle: 'fz_idle', intro: 'fz_intro', win: 'fz_win', rise: 'fz_rise',
  throwing: 'fz_grab', thrown: 'fz_held', flips: false, airTime: 47,
  look: (body) => iceLook(body, ice),
});

// ---- things of ice: lists of [at, direction, length, radius, tail]
const rnd = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function sheetOf() {          // a curved shield, its middle at 0 and its hollow side towards him
  const r = rnd(11), out = [];
  for (let i = 0; i < 15; i++) { const a = (i / 14 - 0.5) * 2.5, up = 0.29 + 0.05 * r() - 0.09 * Math.abs(a), x = 0.34 * Math.cos(a) - 0.34, z = 0.34 * Math.sin(a); out.push([[x, -0.02, z], [0.10 * (r() - 0.5), 1, 0.12 * a], up, 0.070, 0.05], [[x, 0.02, z], [0.10 * (r() - 0.5), -1, 0.12 * a], up, 0.066, 0.05]); }
  return out;
}
function shardOf() {          // as long as an arm: two points, a thick middle and a collar of splinters
  const r = rnd(29), out = [[[-0.02, 0, 0], [1, 0, 0], 0.52, 0.060, 0.02], [[0.04, 0, 0], [-1, 0, 0], 0.36, 0.055, 0.02]];
  for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI + r() * 0.4, c = Math.cos(a), s = Math.sin(a); out.push([[0.06 - 0.16 * r(), c * 0.03, s * 0.03], [-1.5 - r(), c, s], 0.16 + 0.10 * r(), 0.022, 0.05]); }
  return out;
}
function pillarOf() {         // one metre high, flat on top, with a crown of points round its foot
  const r = rnd(43), out = [];
  for (let i = 0; i < 13; i++) { const a = i / 13 * 2 * PI, d = i % 2 ? 0.17 : 0.07; out.push([[Math.cos(a) * d * 1.25, 0, Math.sin(a) * d], [0.03 * (r() - 0.5), 1, 0.03 * (r() - 0.5)], 1.12 - 0.12 * r(), 0.105, 0.02]); }
  for (let i = 0; i < 15; i++) { const a = i / 15 * 2 * PI + 0.3 * r(), c = Math.cos(a), s = Math.sin(a); out.push([[c * 0.26, 0, s * 0.22], [c * 0.55, 1, s * 0.4], 0.24 + 0.34 * r(), 0.055, 0.02]); }
  return out;
}

function iceLook({ B, scene, N }, ice) {
  const nodes = withParents(N, ['hand_l', 'hand_r', 'ball_l', 'ball_r', 'head', 'pelvis']);
  const sheet = ice.make('iceSheet', sheetOf(), { tile: 2.0, alpha: 0.42, glow: 0.25 }), pillar = ice.make('icePillar', pillarOf(), { tile: 1.3, alpha: 0.72, glow: 0.15 });
  const shards = [0, 1, 2].map((i) => ice.make('iceShard' + i, shardOf(), { tile: 2.4, alpha: 0.74, glow: 0.4 }));
  const all = [sheet, pillar, ...shards];
  const pl = new B.Vector3(), pr = new B.Vector3(), fl = new B.Vector3(), fr = new B.Vector3(), v = new B.Vector3();
  const palm = (n, y, out) => { v.set(0, y, 0); B.Vector3.TransformCoordinatesToRef(v, N[n].getWorldMatrix(), out); return out; };
  const part = (t, a, b) => clamp((t - a) / (b - a), 0, 1), r = Math.random;
  let last = '', shield = 0, slideX = 0, steps = 0, high = [1, 1], had = null, used = 0;
  /** One of the three shards, its point towards (dx, dy) */
  function shard(x, y, z, dx, dy, k, turn, light = 0.4) {
    const m = shards[used++]; if (!m || k < 0.03) return;
    m.setEnabled(true); m.position.set(x, y, z); m.rotation.set(turn, 0, 0); m.scaling.setAll(k);
    m.rotationQuaternion = B.Quaternion.RotationAxis(B.Axis.Z, Math.atan2(dy, dx)).multiply(B.Quaternion.RotationAxis(B.Axis.X, turn));
    ice.chill(x, y, z, 0.12, 5); ice.lamp(1, x, y, z - 0.5, 2.4 * light * k, true);
  }
  function stand(x, z, h, wide = 1) { pillar.setEnabled(h > 0.03); pillar.position.set(x, -0.02, z); pillar.scaling.set(wide, Math.max(0.03, h), wide); }
  const crown = (x, n, d, h, life) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + r() * 0.3; ice.spike(x + Math.cos(a) * d, Math.sin(a) * d * 0.7, h * (0.6 + 0.7 * r()), 0.15, Math.cos(a) * 0.7, life); } };
  /** The breath of winter: a cone of cold air with snow in it, from the mouth over the palm */
  function breath(x, y, f, k, far) {
    const T = ice.frame() * 1.7;
    for (let j = 0; j < 4; j++) ice.flame('cold', x + f * (0.05 + j * 0.34 * far), y - 0.05 * j, -0.12 + 0.05 * j, f, -0.05 + 0.03 * j, 0, (0.7 + 0.42 * j) * far, 0, 0.04, 0, T + j * 17, (1.1 - 0.13 * j) * k, j % 2 === 1);
    for (let j = 1; j < 5; j++) ice.chill(x + f * j * 0.42 * far, y - 0.03 * j, 0, 0.06 + 0.09 * j, 9 * k);
    ice.lamp(1, x + f * 0.9, y, -0.7, 2.2 * k, true);
  }

  return {
    meshes: all,
    update({ s, clip, rival, opp, hidden, frozen, dtFrames, index, pr: air }) {
      for (const m of all) m.setEnabled(false); used = 0;
      const f = s.f, id = clip?.id || '', T = clip?.f ?? 0, t = s.t, key = `${s.st}:${s.mv}:${id}:${s.st === 'atk' ? t : Math.floor(T)}`, now = key !== last && !frozen; last = key;
      // ---- what is in the air goes on even while he is frozen himself
      for (const p of (air || []).filter((q) => q.o === index)) {
        if (p.k === 'shard') { shard(p.x, p.y, 0, p.f, 0, 1.08, p.a * 0.42, 0.9); ice.chill(p.x - p.f * 0.5, p.y, 0, 0.1, 9); if (now && p.a % 3 === 0) ice.shards(p.x - p.f * 0.3, p.y, 1, 0.9, -p.f, 0.7, 0.04); }
        else if (p.k === 'needle') { ice.dart(p.x, p.y, 0, p.f, 0.62, p.a * 0.3, 0.5); ice.chill(p.x - p.f * 0.2, p.y, 0, 0.08, 6); }
        else if (p.k === 'stake') { shard(p.x, p.y, 0, p.f * PROJ.stake.speed, PROJ.stake.vy - PROJ.stake.grav * p.a / 60, 1.15, p.a * 0.3, 0.8); }
        else if (p.k === 'rift' && now) {      // the floor splits: teeth that lean the way it runs, over a tongue of ice
          ice.spike(p.x + (r() - 0.5) * 0.14, (r() - 0.5) * 0.34, 0.26 + 0.30 * r(), 0.14, p.f * (0.3 + 0.3 * r()), 0.5); ice.floe('rift' + index, p.x - p.f * 0.7, p.x, 0.26, 0.1, 0.5); ice.chill(p.x, 0.15, 0, 0.3, 6);
        }
      }
      if (hidden) return;
      for (const n of nodes) n.computeWorldMatrix(true);
      palm('hand_l', 0.08, pl); palm('hand_r', 0.08, pr); fl.copyFrom(N.ball_l.getAbsolutePosition()); fr.copyFrom(N.ball_r.getAbsolutePosition());
      const a = s.st === 'atk' ? ATK[s.mv] : null, m = a ? moveData('frost', s.mv) : null, active = !!m && t >= m.s - 2 && t <= m.s + (m.a || 1) + 2;
      if (a?.limb && active) { const p = palm(a.limb, 0.06, v.clone()); ice.chill(p.x, p.y, p.z, 0.08, 6); }

      // ---- the guard: a sheet of ice stands between the two palms; a blow makes it ring, the counter breaks it
      const guard = s.st === 'block' || s.st === 'cblock' || s.st === 'bstun' || s.st === 'cbstun', holds = s.st === 'atk' && s.mv === 'riposte' && t < m.s;
      const was = shield; shield = clamp(shield + (guard || holds ? 0.22 : -0.3) * (frozen ? 0 : dtFrames), 0, 1);
      if (shield > 0.03 && (guard || holds)) {
        const ring = s.st === 'bstun' || s.st === 'cbstun' ? 0.025 * Math.sin(t * 2.6) * Math.exp(-t * 0.25) : 0, q = holds ? smooth(part(t, 4, m.s - 3)) : 0;
        sheet.setEnabled(true); sheet.position.set((pl.x + pr.x) / 2 + f * (0.07 + ring), (pl.y + pr.y) / 2, (pl.z + pr.z) / 2); sheet.rotation.set(0, f < 0 ? PI : 0, -f * q * 0.5); sheet.scaling.set(1, shield, 0.75 + 0.25 * shield);
        ice.chill(sheet.position.x, sheet.position.y, sheet.position.z, 0.24, 2.5); ice.lamp(0, sheet.position.x, sheet.position.y, -0.7, 0.9 * shield, true);
      } else if (was > 0.6 && !guard && s.st !== 'atk' && now) ice.shards((pl.x + pr.x) / 2, (pl.y + pr.y) / 2, 4, 1, f, 0.6, 0.12);
      if (now && s.mv === 'riposte' && m && t === m.s) { ice.hit(pr.x + f * 0.12, pr.y, f, 1.5); ice.shards(pr.x, pr.y, 26, 4.2, f, 1.1, 0.16); shield = 0; }

      if (s.st === 'intro') {      // the floor turns white under him, and frost climbs round his feet
        const k = part(T, 4, 26); if (T < 50) ice.floe('intro' + index, s.x - 0.1 - 0.5 * k, s.x + 0.1 + 0.5 * k, 0.2 + 0.45 * k, 0.2, 1);
        if (now && Math.floor(T) === 20) crown(s.x, 9, 0.5, 0.18, 0.9); ice.chill(s.x, 0.2, 0, 0.5, 4);
      }
      if (id === 'fz_win') { if (T > 14 && T < 60) ice.chill(pl.x, pl.y + 0.35 * (1 - part(T, 14, 44)), pl.z, 0.05, 5); if (T > 52 && T < 80) breath(pl.x, pl.y + 0.03, f, Math.sin(PI * part(T, 52, 80)), 0.7); }
      if (s.st === 'getup' && now) { if (t > 2 && t < 16 && t % 2 === 0) for (const z of [-0.2, 0.15]) ice.spike(s.x - f * (0.15 + 0.35 * (1 - t / 16) + 0.2 * r()), z, 0.25 + 0.055 * t, 0.17, f * 0.25, 0.42); if (t === 18) ice.shards(s.x - f * 0.25, 0.7, 12, 2, -f, 1, 0.2); }

      // ---- the run: every foot that comes down stands on ice of its own making
      const runs = id === 'fz_run', lands = [fl, fr].map((p, j) => { const down = p.y < 0.07 && high[j] > 0.12; high[j] = down ? 0 : Math.max(p.y, high[j] * 0.98); return down; });
      if (runs && !frozen) { lands.forEach((down, j) => { if (down) { const p = j ? fr : fl; ice.floe('step' + index + (steps++ % 3), p.x - 0.06, p.x + 0.06, 0.26, 0.22, 0.4); ice.spike(p.x - f * 0.12, p.z + 0.1, 0.13, 0.15, -f * 0.6, 0.3); ice.shards(p.x, 0.05, 3, 1.4, -f, 0.6, 0.05); } }); ice.chill(s.x - f * 0.3, 0.3, 0, 0.3, 4); }

      const G = id === 'fz_grab' && s.st === 'throwing', Z = id === 'fz_zero', feet = rival?.ball_l && rival?.ball_r;
      if (G && feet) {
        const q = rival.ball_l.getAbsolutePosition(), w = rival.ball_r.getAbsolutePosition(), x = (q.x + w.x) / 2, y = Math.min(q.y, w.y), n = Math.floor(T);
        // the feet freeze to the floor
        if (T > 9 && T < 118) { const k = part(T, 9, 22); ice.floe('hold', x - 0.2 * k, x + 0.2 * k, 0.12 + 0.36 * k, 0.12, 0.8); if (now && T < 30 && n % 2 === 0) { const c = n * 1.9; ice.spike(x + Math.cos(c) * 0.2, Math.sin(c) * 0.18, 0.16 + 0.012 * (n - 9), 0.13, Math.cos(c) * 0.3, (118 - T) / 60); } ice.chill(x, 0.2, 0, 0.3, 4); }
        // his left hand draws the ring
        if (T > 33 && T < 106) { if (now && n % 2 === 0) ice.spike(pl.x, pl.z, 0.15 + 0.12 * r(), 0.15, (pl.x - x) * 0.35, (140 - T) / 60 + 0.15 * r()); ice.chill(pl.x, 0.25, pl.z, 0.12, 9); ice.chill(s.x, 0.06, s.z || 0, 0.12, 5); if (now) ice.shards(fl.y < fr.y ? fl.x : fr.x, 0.05, 1, 1.1, 0, 0.5, 0.04); }
        // the pillar, until his heel fells it
        if (T >= 117 && T < 152) { stand(x, 0, Math.max(0, y - 0.02) / 1.0, 0.8 + 0.2 * part(T, 117, 124)); ice.chill(x, 0.5, 0, 0.4, 7); ice.lamp(1, x, 0.8, -0.8, 2.4, true); if (now && n === 118) crown(x, 11, 0.42, 0.3, 0.6); }
        if (now && n === 152) { ice.shatter(x, 0.6); ice.shards(x, 0.6, 30, 3.4, -f, 1.7, 0.25); }
        if (now && n === 167) crown(opp ? opp.x : x, 8, 0.6, 0.16, 0.5);
      }
      if (Z && opp) {      // Absolute zero (scene in roster/frost.js)
        const n = Math.floor(T), vx = opp.x, fd = Math.sign(vx - s.x) || f;
        for (const [n0, k] of [[14, 0.5], [36, 0.7], [62, 0.9], [176, 1.5]]) if (now && n === n0) ice.hit(vx - fd * 0.15, n0 === 36 ? 1.45 : 1.15, fd, k);
        if (T > 62 && T < 90) { ice.floe('glide', s.x + fd * 0.6, vx + fd * 0.2, 0.45, 0.6, 1); if (now && n % 3 === 0) ice.shards(vx - fd * 0.2, 0.06, 2, 1.4, -fd, 0.7, 0.1); }
        if (T > 94 && T < 109) { const h = N.head.getAbsolutePosition(); breath(h.x + fd * 0.14, h.y - 0.02, fd, Math.sin(PI * part(T, 94, 109)) ** 0.6, 1.5); }
        if (T > 96 && T < 152) ice.floe('zero', vx - 0.4 * part(T, 96, 106), vx + 0.4 * part(T, 96, 106), 0.75, 0.3, 1);
        // three shards grow over his hand, fly, and stay stuck in the statue
        if (T > 101 && T < 152) for (let i = 0; i < 3; i++) {
          const k = smooth(part(T, 101 + i * 2, 109 + i * 2)), g = part(T, 113 + i, 117 + i), y0 = 1.95 - 0.28 * Math.abs(i - 1), y1 = 1.42 - 0.26 * i, x0 = s.x + fd * (0.1 + 0.3 * i), x1 = vx - fd * (0.34 - 0.05 * i), y = lerp(y0 + 0.03 * Math.sin(T * 0.2 + i), y1, g);
          shard(lerp(x0, x1, g), y, -0.22 + 0.2 * i * (1 - g) - 0.02, fd, (y1 - y0) * 0.32 * (1 - 0.6 * g), k * 0.95, i * 2 + T * 0.1 * (1 - part(T, 113, 118)), 0.5);
        }
        if (now && n === 117) { ice.hit(vx - fd * 0.3, 1.2, fd, 1.1); crown(vx, 8, 0.6, 0.3, 1.0); }
        if (now && n === 152) { ice.shatter(vx); ice.hit(vx, 1.3, fd, 1.7); crown(vx, 12, 0.75, 0.42, 0.9); }
      }
      if (!a) { had = null; return; }

      // ---- specials
      const x = s.x, mv = s.mv;
      if (mv === 'shot' && t > 3 && t < m.s) {      // it grows on the line between the palms, its butt against the rear one
        const k = smooth(part(t, 3, 12)), go = part(t, 13, m.s);
        shard(lerp((pl.x + pr.x) / 2, pr.x + f * 0.46, Math.max(go, part(t, 7, 13))), lerp((pl.y + pr.y) / 2, pr.y, 0.7), lerp(pl.z, pr.z, 0.7), f, 0.04, 1.08 * k, t * 0.25 + go * 2, 0.3 + 0.5 * k); ice.chill(pl.x, pl.y, pl.z, 0.08, 5);
      }
      if (mv === 'shot' && now && t === m.s) { ice.shards(pr.x, pr.y, 9, 2.8, f, 0.6, 0.05); ice.cloud(pr.x + f * 0.1, pr.y, 0.2, 14, 0.3); }
      if (mv === 'stake' && t > 1 && t < m.s) shard((pl.x + pr.x) / 2, (pl.y + pr.y) / 2 + 0.05, (pl.z + pr.z) / 2, f, -0.75, 1.15 * smooth(part(t, 1, 7)), t * 0.2, 0.6);
      if (mv === 'icicles' && t > 3) for (let i = 0; i < 3; i++) if (t < m.s + 7 * i) { const k = smooth(part(t, 3 + i * 2, 9 + i * 2)); ice.dart(x + f * (0.55 + 0.02 * i), s.y + 1.66 - 0.18 * i, 0.02, f, 0.62 * k, i * 2 + t * 0.05, 0.25 * k); }
      if (mv === 'icicles' && now && [0, 7, 14].includes(t - m.s)) ice.shards(pr.x, pr.y, 5, 2, f, 0.5, 0.04);
      if (mv === 'breath' && t > m.s - 3 && t < m.s + m.a + 4) { const h = N.head.getAbsolutePosition(); breath(h.x + f * 0.16, h.y - 0.03, f, Math.min(part(t, m.s - 3, m.s + 2), part(t, m.s + m.a + 4, m.s + m.a)), 1.15); if (now && t % 2) ice.shards(h.x + f * 0.4, h.y, 2, 4, f, 0.5, 0.06); }
      if (mv === 'rift') { if (now && t === m.s) { ice.floe('rift' + index, x, x + f * 0.6, 0.3, 0.2, 0.6); ice.shards(fl.x, 0.08, 14, 2.6, f, 0.9, 0.1); crown(fl.x, 7, 0.28, 0.16, 0.45); } if (t > m.s - 6 && t < m.s) ice.chill(fl.x, fl.y, fl.z, 0.12, 9); }
      if (mv === 'glacier' && t >= m.s - 3 && t < m.s + m.a + 6) { ice.floe('palm' + index, pr.x - 0.12, pr.x + 0.12, 0.42, 0.15, 0.5); ice.chill(pr.x, 0.15, pr.z, 0.3, 8); }
      if (mv === 'bowl' && now && t >= m.s - 2 && t <= m.s + 3) { const k = (t - m.s + 2) / 5; for (const z of [-0.12, 0.14]) ice.spike(x + f * (0.55 + 0.55 * k), z, 0.55 + 0.65 * k, 0.17, f * 0.35, 0.5); }
      if (mv === 'spire' && t < 22) { if (t <= m.s || typeof had !== 'number') had = x + f * 0.22; stand(had, 0, Math.max(0, s.y) * (1 - part(t, 16, 22)), 0.72); if (now && t === m.s) crown(had, 10, 0.4, 0.45, 0.45); }
      if (mv === 'spire' && now && t === 17) ice.shards(typeof had === 'number' ? had : x, 0.6, 22, 2.4, 0, 1.2, 0.2);
      if (mv === 'slide' && t >= m.s - 2 && t <= m.s + m.a) {
        if (had !== 'slide') { slideX = x; had = 'slide'; }
        ice.floe('slide' + index, slideX - f * 0.1, x + f * 0.55, 0.36, 0.3, 0.7); ice.chill(fl.x, 0.08, fl.z, 0.12, 8);
        if (now) { ice.shards(fl.x + f * 0.05, 0.06, 2, 2.4, f, 0.8, 0.05); if (t % 3 === 0) ice.spike(x - f * 0.2, t % 2 ? 0.24 : -0.22, 0.14 + 0.16 * r(), 0.16, -f * 0.5, 0.45); }
      } else if (mv !== 'slide' && had === 'slide') had = null;
      // his skating blows leave a line on the floor
      if (['sweep', 'skate', 'lunge', 'dashatk', 'beam', 'wakeSpin'].includes(mv) && t >= m.s - 3 && t <= m.s + m.a + 3) { const low = fl.y < fr.y ? fl : fr; ice.chill(low.x, 0.05, low.z, 0.08, 5); if (now && t % 2 === 0) ice.shards(low.x, 0.04, 1, 1.2, -f, 0.45, 0.04); }
      // where a heel falls out of the sky the floor answers
      if (now && ((mv === 'round' && t === m.s + m.a) || (mv === 'skyfall' && t === m.s + m.a))) { const p = mv === 'round' ? fl : fr, k = mv === 'round' ? 0.7 : 1.1; crown(p.x, 7, 0.26, 0.2 * k, 0.4); ice.shards(p.x, 0.06, 9, 2.4 * k, 0, 0.8, 0.08); }
    },
    release() { last = ''; shield = slideX = steps = 0; had = null; high = [1, 1]; for (const m of all) m.setEnabled(false); },
  };
}
