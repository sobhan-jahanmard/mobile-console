// How the players move: every pose is a list of joint angles, every move a few poses in time. No graphics here.
// Angles in radians. fwd: limb swings forward, out: away from the body, knee/elbow: bend.
const KEYS = ['y', 'pitch', 'yaw', 'roll', 'sp', 'sy', 'sr', 'hp', 'hy', 'laf', 'lao', 'le', 'raf', 'rao', 're', 'llf', 'llo', 'lk', 'lt', 'rlf', 'rlo', 'rk', 'rt', 'air'];
export const J = Object.fromEntries(KEYS.map((k, i) => [k, i]));
export const SIZE = KEYS.length;
// y: hip height, only used as far as air > 0; otherwise the lower foot stands on the ground
const BASE = { sp: 0.08, hp: -0.04, lao: 0.18, le: 0.4, rao: 0.18, re: 0.4, llf: 0.12, llo: 0.07, lk: 0.24, rlf: 0.12, rlo: 0.07, rk: 0.24 };
export const pose = o => { const p = new Float32Array(SIZE); for (const [k, v] of Object.entries({ ...BASE, ...o })) p[J[k]] = v; return p; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// The same pose seen in a mirror
function mirror(p) {
  const q = Float32Array.from(p);
  for (const k of ['yaw', 'roll', 'sy', 'sr', 'hy']) q[J[k]] = -p[J[k]];
  for (const [a, b] of [['laf', 'raf'], ['lao', 'rao'], ['le', 're'], ['llf', 'rlf'], ['llo', 'rlo'], ['lk', 'rk'], ['lt', 'rt']]) { q[J[a]] = p[J[b]]; q[J[b]] = p[J[a]]; }
  return q;
}
const flip = keys => keys.map(([t, p]) => [t, mirror(p)]);

const swing = (back, follow, o = {}) => [
  [0, pose({ sp: 0.12 })],
  [o.hit * 0.55, pose({ sp: 0.12, sy: 0.35, pitch: -0.05, laf: 0.5, lao: 0.95, raf: -0.6, rao: 0.4, rlf: -back, rlo: 0.12, rk: back * 1.7, llf: 0.28, lk: 0.42, rt: -0.4, hp: 0.25 })],
  [o.hit, pose({ sp: 0.2, sy: -0.1, laf: -0.1, lao: 0.9, raf: 0.2, rao: 0.4, rlf: 0.35, rlo: o.out ?? 0.02, rk: 0.22, llf: 0.08, lk: 0.34, rt: -0.45, hp: 0.3 })],
  [o.hit + 6, pose({ pitch: -0.06, sp: 0.28, sy: -0.5, laf: -0.7, lao: 0.7, raf: 0.7, rao: 0.5, rlf: follow, rlo: o.across ? -0.42 : -0.1, rk: 0.12, llf: -0.12, lk: 0.18, rt: -0.4, hp: 0.05, sr: o.across ? 0.25 : 0 })],
  [o.hit + 15, pose({ sp: 0.12, rlf: 0.4, rk: 0.6, laf: -0.2, raf: 0.3 })],
];
export const MOVES = {
  pass: swing(0.45, 0.6, { hit: 6, out: 0.18 }), through: swing(0.5, 0.65, { hit: 6, out: 0.18 }),
  shot: swing(1, 1.35, { hit: 9 }), finesse: swing(0.8, 0.95, { hit: 10, out: 0.3, across: true }), lob: swing(0.85, 0.85, { hit: 9 }), chip: swing(0.6, 0.4, { hit: 8 }),
  header: [
    [0, pose({ pitch: -0.15, sp: -0.2, laf: 0.7, lao: 0.8, raf: 0.7, rao: 0.8, llf: -0.25, lk: 0.7, rlf: -0.2, rk: 0.9, air: 1, y: 1.22, hp: -0.3 })],
    [5, pose({ pitch: 0.15, sp: 0.5, laf: -0.6, lao: 0.7, raf: -0.6, rao: 0.7, llf: 0.2, lk: 0.6, rlf: 0.1, rk: 0.7, air: 1, y: 1.3, hp: 0.35 })],
    [14, pose({ sp: 0.2, llf: 0.4, lk: 0.7, rlf: 0.4, rk: 0.7 })],
  ],
  throw: [
    [0, pose({ laf: 0.9, le: 1.3, raf: 0.9, re: 1.3 })],
    [9, pose({ sp: -0.15, sy: 0.55, raf: 2.7, rao: 0.5, re: 1.1, laf: 1.2, lao: 0.3, le: 0.2, llf: 0.5, lk: 0.3, rlf: -0.35, rk: 0.4 })],
    [15, pose({ sp: 0.35, sy: -0.5, raf: 1.2, rao: 0.2, re: 0.2, laf: -0.4, llf: 0.35, lk: 0.5, rlf: -0.4, rk: 0.3 })],
    [26, pose({})],
  ],
  stepover: [
    [0, pose({ sp: 0.2, lk: 0.4, rk: 0.4 })],
    [6, pose({ sp: 0.25, sr: -0.2, rlf: 0.75, rlo: -0.2, rk: 0.7, llf: 0.15, lk: 0.55, lao: 0.8, rao: 0.7 })],
    [12, pose({ sp: 0.25, sr: 0.28, rlf: 0.55, rlo: 0.6, rk: 0.55, llf: 0.1, lk: 0.6, lao: 0.9, rao: 0.5 })],
    [18, pose({ sp: 0.25, sr: 0.2, llf: 0.7, llo: -0.15, lk: 0.7, rlf: 0.1, rlo: 0.3, rk: 0.5, lao: 0.6, rao: 0.8 })],
    [24, pose({ sp: 0.2, sr: -0.2, llf: 0.45, llo: 0.5, lk: 0.5, rlf: 0.1, rk: 0.5 })],
  ],
  elastico: [
    [0, pose({ sp: 0.2, lk: 0.45, rk: 0.5 })],
    [6, pose({ sp: 0.25, sr: 0.35, roll: -0.12, rlf: 0.5, rlo: 0.5, rk: 0.5, lk: 0.65, llf: 0.2, lao: 1, rao: 0.6 })],
    [12, pose({ sp: 0.25, sr: -0.4, roll: 0.2, rlf: 0.6, rlo: -0.35, rk: 0.35, lk: 0.5, llf: 0.1, lao: 0.5, rao: 1.1 })],
    [20, pose({ sp: 0.2, rlf: 0.3, rk: 0.6 })],
  ],
  roulette: [
    [0, pose({ sp: 0.15, rlf: 0.6, rk: 0.7, lao: 0.8, rao: 0.8 })],
    [10, pose({ sp: 0.12, rlf: 0.35, rk: 0.35, llf: -0.2, lk: 0.6, lao: 1, rao: 1, le: 0.5, re: 0.5 })],
    [20, pose({ sp: 0.12, llf: 0.6, lk: 0.7, rlf: -0.1, rk: 0.4, lao: 1, rao: 1 })],
    [32, pose({ sp: 0.18, llf: 0.2, rlf: 0.3, rk: 0.6 })],
  ],
  rainbow: [
    [0, pose({ sp: 0.2, rlf: 0.3, rk: 0.7 })],
    [7, pose({ sp: 0.4, rlf: 0.2, rk: 0.6, llf: -0.1, lk: 0.5, lao: 0.9, rao: 0.9 })],
    [13, pose({ sp: 0.55, llf: -0.75, lk: 1.75, rlf: 0.25, rk: 0.3, lao: 1.1, rao: 1.1, hp: 0.2 })],
    [24, pose({ sp: 0.2, llf: 0.4, lk: 0.6, hp: -0.5 })],
  ],
  stand: [
    [0, pose({ sp: 0.2 })],
    [6, pose({ sp: 0.3, sr: -0.15, rlf: 0.95, rlo: 0.1, rk: 0.15, llf: -0.05, lk: 0.95, lao: 0.8, rao: 0.9, rt: 0.2 })],
    [14, pose({ sp: 0.28, rlf: 0.7, rk: 0.3, lk: 0.85, lao: 0.6, rao: 0.6 })],
    [24, pose({})],
  ],
  slide: [
    [0, pose({ sp: 0.3, rlf: 0.6, rk: 0.6 })],
    [7, pose({ air: 1, y: 0.3, pitch: -0.95, sp: 0.35, rlf: 0.5, rk: 0.06, llf: 0.75, lk: 1.75, llo: 0.35, laf: -0.6, lao: 0.7, le: 0.2, raf: 0.5, rao: 1, hp: 0.4 })],
    [36, pose({ air: 1, y: 0.24, pitch: -0.9, sp: 0.45, rlf: 0.45, rk: 0.1, llf: 0.7, lk: 1.8, llo: 0.4, laf: -0.7, lao: 0.6, le: 0.2, raf: 0.4, rao: 0.8, hp: 0.35 })],
    [48, pose({ sp: 0.6, llf: 1.2, lk: 1.9, rlf: 0.4, rk: 1.2, laf: -0.1 })],
    [57, pose({})],
  ],
  fooled: [
    [0, pose({ sp: 0.2 })],
    [8, pose({ roll: 0.26, sp: 0.2, sr: 0.3, llo: 0.6, lk: 0.3, rlo: 0.1, rk: 1, rlf: 0.5, lao: 1.2, rao: 0.9 })],
    [18, pose({ roll: 0.1, sp: 0.3, llo: 0.3, lk: 0.7, rk: 0.8, rlf: 0.4, lao: 0.8, rao: 0.8 })],
    [26, pose({})],
  ],
  down: [
    [0, pose({ sp: 0.4, pitch: 0.4 })],
    [10, pose({ air: 1, y: 0.42, pitch: 1.2, sp: 0.1, laf: 1.9, raf: 1.9, le: 0.5, re: 0.5, llf: 0.1, lk: 0.7, rlf: -0.1, rk: 0.4, hp: -0.4 })],
    [16, pose({ air: 1, y: 0.2, pitch: 1.5, sp: 0, laf: 2.2, raf: 2.1, le: 0.9, re: 0.9, llf: 0, lk: 0.4, rlf: -0.1, rk: 0.15, hp: -0.3 })],
    [40, pose({ air: 1, y: 0.22, pitch: 1.4, sp: -0.1, laf: 1.8, raf: 1.8, le: 1, re: 1, lk: 0.5, hp: -0.4 })],
    [52, pose({ sp: 0.8, llf: 1.3, lk: 2, rlf: 0.1, rk: 1.7, laf: 0.8, raf: 0.6 })],
    [62, pose({})],
  ],
  // To the right; mirrored for the left
  dive: [
    [0, pose({ sp: 0.25, lk: 0.7, rk: 0.8, llf: 0.4, rlf: 0.4, laf: 0.6, raf: 0.6 })],
    [6, pose({ air: 1, y: 0.82, roll: -0.75, laf: 2, raf: 2.2, lao: 0.3, rao: 0.5, le: 0.2, re: 0.1, llo: 0.25, lk: 0.5, rk: 0.8, rlf: 0.4 })],
    [16, pose({ air: 1, y: 0.62, roll: -1.4, laf: 2.7, raf: 2.9, lao: 0.1, rao: 0.2, le: 0.1, re: 0.1, llo: 0.3, llf: -0.1, lk: 0.6, rk: 0.4 })],
    [26, pose({ air: 1, y: 0.22, roll: -1.5, laf: 2.4, raf: 2.7, le: 0.4, re: 0.3, lk: 0.7, llf: 0.4, rk: 0.5, rlf: 0.2 })],
    [48, pose({ sp: 0.7, llf: 1.2, lk: 1.9, rlf: 0.2, rk: 1.6, laf: 0.5, raf: 0.5 })],
    [58, pose({})],
  ],
  hold: [[0, pose({ sp: 0.1, laf: 0.75, raf: 0.75, lao: -0.05, rao: -0.05, le: 1.35, re: 1.35 })]],
};
MOVES.diveL = flip(MOVES.dive); MOVES.fooledR = flip(MOVES.fooled); MOVES.elasticoL = flip(MOVES.elastico);
const READY = pose({ sp: 0.28, llf: 0.35, llo: 0.2, lk: 0.7, rlf: 0.35, rlo: 0.2, rk: 0.7, laf: 0.55, raf: 0.55, lao: 0.45, rao: 0.45, le: 0.75, re: 0.75 });
const STAND = pose({});

function sample(keys, t, out) {
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1][0] <= t) i++;
  const [t0, a] = keys[i], [t1, b] = keys[i + 1] || keys[i];
  let k = t1 > t0 ? clamp((t - t0) / (t1 - t0), 0, 1) : 0;
  k = k * k * (3 - 2 * k);
  for (let j = 0; j < SIZE; j++) out[j] = a[j] + (b[j] - a[j]) * k;
  return out;
}

// Metres covered by two steps at speed v
export const strideLength = v => 1.25 + v * 0.36;

function run(ph, v, out, hands) {
  const k = clamp(v / 7.5, 0, 1), w = clamp(v / 1.2, 0, 1), s = Math.sin(ph), c = Math.cos(ph), A = 0.32 + 0.55 * k;
  out.set(STAND);
  const set = (key, val) => { out[J[key]] += (val - out[J[key]]) * w; };
  set('sp', 0.1 + 0.2 * k); set('pitch', 0.06 * k); set('sy', 0.2 * s * (0.4 + k)); set('hy', -0.18 * s * (0.4 + k)); set('hp', -0.12 * k);
  set('llf', A * s + 0.12 + 0.16 * k); set('rlf', -A * s + 0.12 + 0.16 * k);
  set('lk', 0.2 + (0.45 + 1.3 * k) * Math.max(0, c) + 0.12 * Math.max(0, -s)); set('rk', 0.2 + (0.45 + 1.3 * k) * Math.max(0, -c) + 0.12 * Math.max(0, s));
  set('lt', -0.5 * k * Math.max(0, -s)); set('rt', -0.5 * k * Math.max(0, s));
  set('laf', -A * 0.95 * s + 0.1); set('raf', A * 0.95 * s + 0.1); set('le', 0.5 + 0.95 * k); set('re', 0.5 + 0.95 * k);
  out[J.y] = 0.05 * k * Math.abs(c);
  if (hands) for (const key of ['laf', 'raf', 'lao', 'rao', 'le', 're']) out[J[key]] = READY[J[key]] * (1 - k * 0.5) + out[J[key]] * k * 0.5;
  return out;
}

/** The pose a player should have now. row: a player's line in the snapshot, ph: his running phase */
export function wanted(row, ph, keeper, ball, scorer, out) {
  const [x, z, f, st, t, mv, side, v] = row;
  if (st === 'kick') return sample(MOVES[mv] || MOVES.pass, t, out);
  if (st === 'skill') return sample(mv === 'elastico' && side > 0 ? MOVES.elasticoL : MOVES[mv], t, out);
  if (st === 'fooled') return sample(side > 0 ? MOVES.fooled : MOVES.fooledR, t, out);
  if (st === 'dive') {
    const up = mv.startsWith('up') ? 1 : -1, right = -up * Math.cos(f) > 0;
    sample(right ? MOVES.dive : MOVES.diveL, t, out);
    if (mv.endsWith('+') && t < 24) out[J.y] += 0.75 * Math.sin(clamp(t / 24, 0, 1) * Math.PI);
    return out;
  }
  if (st === 'hold' || st === 'stand' || st === 'slide' || st === 'down') return sample(MOVES[st], t, out);
  run(ph, v, out, keeper);
  if (st === 'joy' && t > 0) {
    // The scorer spreads his arms like wings, then everybody jumps with the arms up
    const jump = t > 70 || !scorer, h = Math.max(0, Math.sin(t / 7));
    for (const s of ['l', 'r']) { out[J[s + 'af']] = jump ? 2.7 : 0.1; out[J[s + 'ao']] = jump ? 0.35 : 1.45; out[J[s + 'e']] = jump ? 0.3 : 0.12; }
    if (jump && v < 1.5) { out[J.y] = h * 0.3; out[J.lk] += (1 - h) * 0.4; out[J.rk] += (1 - h) * 0.4; out[J.llf] += (1 - h) * 0.2; out[J.rlf] += (1 - h) * 0.2; }
  } else if (keeper && v < 2.5 && Math.abs(ball[0] - x) < 24) {
    const k = 1 - v / 2.5;
    for (let j = 0; j < SIZE; j++) out[j] += (READY[j] - out[j]) * k * 0.85;
  }
  return out;
}
export const spin = row => row[3] === 'skill' && row[5] === 'roulette' ? clamp(row[4] / 30, 0, 1) * Math.PI * 2 * row[6] : 0;
