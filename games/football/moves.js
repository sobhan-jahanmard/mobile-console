// How the players move. No graphics here: this turns the match's rows (place, facing, what he is doing, speed) into poses for rig.js.
// Two layers: a gait that works for every speed and direction and keeps the standing foot on its blade of grass, and moves, which are a few
// numbers in time for each part of the body. Feet and hands are placed, not turned, so a foot is at the ball when it is kicked.
import { MV } from './tune.js';
import { FOOT, LEG_MAX, seen, solve, stretch } from './rig.js';
import { clamp, lerp } from './maths.js';

const { sin, cos, PI, hypot, abs, exp, min, max, atan2, floor } = Math, TAU = PI * 2;
const wrap = a => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI; }, ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
/** A smooth curve through points in time: keys [[t, v], ...] sorted */
function curve(keys, t, c = 1) {
  const n = keys.length; if (t <= keys[0][0]) return keys[0][c]; if (t >= keys[n - 1][0]) return keys[n - 1][c];
  let i = 0; while (keys[i + 1][0] < t) i++;
  const a = keys[i], b = keys[i + 1], h = b[0] - a[0], k = (t - a[0]) / h, slope = j => j <= 0 || j >= n - 1 ? 0 : (keys[j + 1][c] - keys[j - 1][c]) / (keys[j + 1][0] - keys[j - 1][0]), k2 = k * k, k3 = k2 * k;
  return (2 * k3 - 3 * k2 + 1) * a[c] + (k3 - 2 * k2 + k) * h * slope(i) + (3 * k2 - 2 * k3) * b[c] + (k3 - k2) * h * slope(i + 1);
}

// ---------- Moves ----------
// Written for the right leg, or for falling to the right; the other side is a mirror. Time in steps, for kicks counted from the moment of the kick.
// px py pz: hips, ry rx rz: their turn (to the right, forwards, to the right), sx sy sz: back, hx hy: head, lk: how much he looks at the ball,
// f1 o1 e1 t1: right arm forwards, outwards, elbow, inwards; f0 ...: left arm; w1 w0: hand to the ball; k1 k0: knee outwards.
// S P: right and left foot, [t, x, y, z, toes down, toes outwards] on the ground. SA PA: the same seen from the hips, for a man in the air.
// ball: the foot path belongs to a ball at this place and moves with the real one around t = 0. ride: [from, to, x, y, z]: the foot stays with the ball.
const BALL = [0.05, 0.11, 0.62];
const arms = { f0: [[-12, 0], [-5, -0.35], [0, 0.35], [6, 0.95], [16, 0.2]], o0: [[-12, 0.3], [-5, 1.25], [0, 1.05], [6, 0.55], [16, 0.3]], e0: [[-12, 0.6], [-5, 0.35], [0, 0.4], [6, 0.8], [16, 0.7]], f1: [[-12, 0], [-5, 0.55], [0, -0.35], [6, -0.75], [16, 0]], o1: [[-12, 0.3], [-5, 0.45], [0, 0.65], [6, 0.6], [16, 0.3]], e1: [[-12, 0.6], [-5, 0.9], [0, 0.5], [6, 0.45], [16, 0.7]] };
export const MOVES = {
  shot: { ball: 1, from: -12, to: 20, ...arms, S: [[-10, 0.13, 0.22, -0.30, 0.9, 0], [-5, 0.17, 0.50, -0.50, 1.45, 0.1], [-2, 0.13, 0.17, -0.02, 1.0, 0.05], [0, 0.06, 0.055, 0.46, 0.62, 0], [2, 0.02, 0.24, 0.82, 0.4, 0], [6, -0.08, 0.72, 0.92, 0.15, -0.1], [11, -0.08, 0.42, 0.55, 0.2, 0], [17, 0.10, 0, 0.28, 0, 0]],
    ry: [[-12, 0], [-5, 0.48], [0, -0.05], [6, -0.55], [16, -0.1], [20, 0]], rx: [[-12, 0], [-5, 0.10], [0, -0.16], [6, -0.12], [16, 0.05]], rz: [[-12, 0], [-4, -0.10], [0, -0.20], [6, -0.16], [16, 0]], sy: [[-12, 0], [-5, -0.55], [0, 0.05], [6, 0.55], [16, 0.1], [20, 0]], sx: [[-12, 0.1], [-5, -0.12], [0, 0.22], [6, 0.40], [16, 0.15]], sz: [[-12, 0], [-4, 0.06], [2, 0.10], [16, 0]],
    py: [[-12, 0.90], [-4, 0.86], [0, 0.875], [6, 0.935], [16, 0.90]], pz: [[-12, 0], [-5, 0.02], [0, 0.20], [6, 0.30], [16, 0.08], [20, 0]], px: [[-12, 0], [-3, -0.05], [6, -0.06], [16, 0]], lk: [[-12, 1], [3, 1], [12, 0.8]] },
  pass: { ball: 1, from: -7, to: 13, f0: [[-7, 0], [-3, -0.1], [0, 0.25], [6, 0.4], [13, 0]], o0: [[-7, 0.3], [-3, 0.75], [3, 0.65], [13, 0.25]], f1: [[-7, 0], [-3, 0.35], [1, -0.2], [6, -0.35], [13, 0]], o1: [[-7, 0.3], [0, 0.45], [13, 0.25]], S: [[-7, 0.13, 0.10, -0.18, 0.4, 0.3], [-4, 0.17, 0.17, -0.30, 0.6, 0.7], [-2, 0.14, 0.07, 0.05, 0.1, 1.05], [0, 0.10, 0.045, 0.45, -0.08, 1.2], [3, 0.05, 0.13, 0.74, -0.15, 1.15], [7, 0.01, 0.17, 0.74, -0.1, 0.8], [12, 0.10, 0, 0.26, 0, 0.2]],
    k1: [[-7, 0], [-2, 0.5], [3, 0.55], [11, 0]], ry: [[-7, 0], [-4, 0.28], [0, 0.12], [6, -0.12], [13, 0]], sy: [[-7, 0], [-4, -0.28], [1, 0], [6, 0.22], [13, 0]], rz: [[-7, 0], [0, -0.09], [6, -0.06], [13, 0]], sx: [[-7, 0.14], [0, 0.20], [13, 0.12]], py: [[-7, 0.90], [0, 0.875], [13, 0.90]], pz: [[-7, 0], [0, 0.13], [6, 0.17], [13, 0]], lk: [[-7, 1], [2, 1]] },
  header: { from: -6, to: 20, jump: 1, SA: [[-6, 0, -0.76, 0, 0.3, 0], [-1, 0.02, -0.56, -0.30, 0.95, 0], [3, 0.02, -0.66, -0.05, 0.7, 0], [11, 0, -0.80, 0.02, 0.35, 0]], PA: [[-6, 0, -0.76, 0, 0.3, 0], [-1, -0.02, -0.62, -0.20, 0.9, 0], [3, -0.02, -0.62, 0.12, 0.6, 0], [11, 0, -0.80, 0.05, 0.35, 0]],
    sx: [[-6, 0.1], [-2, -0.38], [1, 0.34], [6, 0.42], [14, 0.2]], rx: [[-6, 0], [-2, -0.10], [2, 0.12], [12, 0]], hx: [[-6, 0], [-2, -0.35], [1, 0.42], [7, 0.1], [14, 0]], f0: [[-6, 0.5], [-2, 1.0], [1, -0.3], [8, 0.1]], f1: [[-6, 0.5], [-2, 1.0], [1, -0.3], [8, 0.1]], o0: [[-6, 0.5], [-2, 0.75], [3, 0.8], [12, 0.4]], o1: [[-6, 0.5], [-2, 0.75], [3, 0.8], [12, 0.4]], e0: [[-6, 1.1], [1, 1.2], [12, 0.8]], e1: [[-6, 1.1], [1, 1.2], [12, 0.8]], lk: [[-6, 0.9], [-1, 0.3], [4, 0.5]] },
  throwin: { from: -12, to: 14, sx: [[-12, 0], [-5, -0.34], [0, 0.18], [6, 0.40], [14, 0.1]], rx: [[-12, 0], [-5, -0.08], [2, 0.10], [14, 0]], f0: [[-12, 2.5], [-5, 3.0], [0, 2.3], [5, 1.1], [14, 0.1]], f1: [[-12, 2.5], [-5, 3.0], [0, 2.3], [5, 1.1], [14, 0.1]], o0: [[-12, 0.25], [6, 0.2]], o1: [[-12, 0.25], [6, 0.2]], e0: [[-12, 0.9], [-5, 1.7], [0, 0.4], [6, 0.2], [14, 0.5]], e1: [[-12, 0.9], [-5, 1.7], [0, 0.4], [6, 0.2], [14, 0.5]], w0: [[-12, 1], [-1, 1], [1, 0]], w1: [[-12, 1], [-1, 1], [1, 0]], P: [[-12, -0.11, 0, 0.18, 0, 0], [14, -0.11, 0, 0.18, 0, 0]], S: [[-12, 0.11, 0, -0.10, 0, 0], [-2, 0.11, 0, -0.10, 0.2, 0], [4, 0.11, 0.02, -0.14, 0.8, 0], [14, 0.11, 0, -0.02, 0.2, 0]] },
  bowl: { from: -12, to: 16, f1: [[-12, 0.6], [-7, -0.9], [-3, 1.6], [0, 2.7], [5, 1.0], [14, 0]], o1: [[-12, 0.2], [-7, 0.6], [0, 0.5], [6, 0.1]], e1: [[-12, 0.9], [-6, 0.4], [0, 0.15], [8, 0.4]], f0: [[-12, 0.6], [-5, 1.4], [1, 0.3], [8, -0.5]], o0: [[-12, 0.2], [-5, 0.5], [8, 0.4]], w1: [[-12, 1], [-9, 0]], w0: [[-12, 1], [-10, 0]], sy: [[-12, 0], [-6, 0.6], [0, -0.25], [6, -0.55], [16, 0]], sx: [[-12, 0.1], [-5, -0.10], [4, 0.45], [16, 0.1]], ry: [[-12, 0], [-6, 0.35], [2, -0.2], [16, 0]], P: [[-10, -0.10, 0.10, 0.2, 0, 0], [-4, -0.12, 0, 0.55, 0, 0], [14, -0.12, 0, 0.40, 0, 0]], pz: [[-12, 0], [0, 0.30], [8, 0.36], [16, 0]], py: [[-12, 0.92], [0, 0.84], [16, 0.92]] },
  roll: { from: 0, to: 18, ride: [[1, 13, 0.02, 0.165, -0.03, -0.12]], py: [[0, 0.90], [6, 0.86], [18, 0.90]], sx: [[0, 0.15], [7, 0.22], [18, 0.12]], sz: [[0, 0], [6, -0.18], [18, 0]], rz: [[0, 0], [7, -0.12], [18, 0]], o0: [[0, 0.4], [7, 0.95], [18, 0.3]], o1: [[0, 0.4], [7, 0.75], [18, 0.3]], k1: [[0, 0], [6, 0.35], [15, 0]], lk: [[0, 1]] },
  fake: { from: 0, to: 20, S: [[1, 0.13, 0.12, -0.25, 0.7, 0], [6, 0.17, 0.48, -0.48, 1.4, 0], [10, 0.14, 0.14, 0.02, 0.6, 0], [14, 0.14, 0, 0.22, 0, 0]], ry: [[0, 0], [6, 0.45], [12, 0], [20, 0]], sy: [[0, 0], [6, -0.5], [13, 0.1], [20, 0]], f0: [[0, 0], [6, -0.3], [12, 0.3], [20, 0]], o0: [[0, 0.3], [6, 1.25], [20, 0.3]], f1: [[0, 0], [6, 0.5], [20, 0]], sx: [[0, 0.1], [6, -0.05], [12, 0.28], [20, 0.12]], py: [[0, 0.9], [7, 0.86], [12, 0.85], [20, 0.9]] },
  dragback: { from: 0, to: 24, ride: [[1, 11, 0, 0.165, -0.02, -0.15]], py: [[0, 0.9], [8, 0.82], [24, 0.9]], sx: [[0, 0.15], [8, 0.34], [24, 0.15]], o0: [[0, 0.4], [9, 1.0], [24, 0.3]], o1: [[0, 0.4], [9, 0.8], [24, 0.3]], rz: [[0, 0], [9, -0.12], [24, 0]], lk: [[0, 1]] },
  feint: { from: 0, to: 20, S: [[1, 0.2, 0.08, 0.1, 0.2, 0], [5, 0.50, 0, 0.24, 0, 0.3], [11, 0.46, 0, 0.02, 0.2, 0.3], [15, 0.3, 0.08, -0.15, 0.6, 0]], px: [[0, 0], [6, 0.20], [12, 0.02], [20, 0]], rz: [[0, 0], [6, 0.16], [13, -0.18], [20, 0]], sz: [[0, 0], [5, 0.38], [13, -0.20], [20, 0]], sy: [[0, 0], [5, 0.35], [13, -0.3], [20, 0]], py: [[0, 0.9], [6, 0.80], [20, 0.9]], o0: [[0, 0.4], [6, 1.1], [20, 0.3]], o1: [[0, 0.4], [6, 0.5], [13, 1.0], [20, 0.3]] },
  stepover: { from: 0, to: 26, follow: 1, S: [[1, 0.14, 0.08, 0.30, 0.2, 0], [5, 0.02, 0.20, 0.52, 0.2, 0], [9, -0.14, 0.30, 0.76, 0.1, -0.2], [13, 0.14, 0.26, 0.92, 0.1, 0.1], [17, 0.40, 0.08, 0.62, 0.1, 0.4], [20, 0.42, 0, 0.36, 0, 0.35], [24, 0.36, 0, 0.12, 0.1, 0.2]], sz: [[0, 0], [8, -0.24], [18, 0.34], [26, 0]], rz: [[0, 0], [9, -0.10], [19, 0.15], [26, 0]], px: [[0, 0], [9, -0.06], [19, 0.15], [26, 0]], py: [[0, 0.9], [9, 0.85], [19, 0.81], [26, 0.9]], sx: [[0, 0.15], [12, 0.26], [26, 0.14]], o0: [[0, 0.4], [9, 0.9], [19, 1.1], [26, 0.3]], o1: [[0, 0.4], [9, 1.1], [19, 0.6], [26, 0.3]], k1: [[0, 0], [9, 0.3], [18, 0.2], [26, 0]] },
  heel: { from: 0, to: 20, S: [[1, 0.12, 0.10, 0.52, -0.1, 0], [5, 0.09, 0.12, 0.40, -0.1, 0], [8, 0.10, 0.12, 0.02, 0.4, 0], [12, 0.12, 0.42, -0.42, 1.4, 0], [17, 0.12, 0.06, 0.12, 0.2, 0]], P: [[2, -0.10, 0.02, 0.1, 0, 0], [6, -0.08, 0.02, 0.22, 0, 0], [12, -0.08, 0, 0.06, 0.2, 0]], sx: [[0, 0.15], [8, 0.34], [20, 0.15]], o0: [[0, 0.4], [8, 0.9], [20, 0.3]], o1: [[0, 0.4], [8, 0.9], [20, 0.3]], py: [[0, 0.9], [8, 0.86], [20, 0.9]] },
  roulette: { from: 0, to: 32, ride: [[1, 9, 0, 0.165, -0.02, -0.15]], rideP: [[14, 22, 0, 0.165, -0.02, -0.15]], whirl: 1, py: [[0, 0.9], [8, 0.86], [20, 0.86], [32, 0.9]], o0: [[0, 0.4], [10, 1.1], [24, 0.9], [32, 0.3]], o1: [[0, 0.4], [10, 1.1], [24, 0.9], [32, 0.3]], f0: [[0, 0], [10, 0.3], [32, 0]], f1: [[0, 0], [10, 0.3], [32, 0]], sx: [[0, 0.12], [12, 0.10], [32, 0.14]], lk: [[0, 1]] },
  elastico: { from: 0, to: 24, ride: [[0, 9, -0.15, 0.03, -0.06, 0.1], [10, 17, 0.15, 0.03, -0.04, 0]], py: [[0, 0.9], [8, 0.83], [24, 0.9]], sz: [[0, 0], [7, 0.26], [15, -0.28], [24, 0]], rz: [[0, 0], [7, 0.10], [15, -0.12], [24, 0]], px: [[0, 0], [7, 0.12], [16, -0.06], [24, 0]], sx: [[0, 0.15], [9, 0.26], [24, 0.14]], o0: [[0, 0.4], [8, 0.7], [15, 1.1], [24, 0.3]], o1: [[0, 0.4], [8, 1.15], [16, 0.6], [24, 0.3]] },
  rainbow: { from: 0, to: 30, S: [[1, 0.05, 0.06, 0.02, 0.2, 0], [7, 0.05, 0.10, -0.08, 0.5, 0], [11, 0.06, 0.30, -0.36, 1.3, 0], [14, 0.07, 0.62, -0.50, 1.95, 0], [21, 0.10, 0.20, -0.08, 0.7, 0], [26, 0.11, 0, 0.18, 0, 0]], P: [[0, -0.09, 0, 0.20, 0, 0], [9, -0.08, 0, 0.16, 0, 0], [16, -0.09, 0, -0.10, 0.3, 0]], sx: [[0, 0.2], [10, 0.52], [16, 0.42], [30, 0.12]], hx: [[0, 0], [12, -0.1], [18, -0.4], [28, 0]], py: [[0, 0.9], [10, 0.84], [30, 0.9]], o0: [[0, 0.4], [12, 1.2], [30, 0.3]], o1: [[0, 0.4], [12, 1.2], [30, 0.3]], f0: [[0, 0], [12, -0.4], [30, 0]], f1: [[0, 0], [12, -0.4], [30, 0]] },
  stand: { from: 0, to: 26, follow: 0.6, S: [[1, 0.12, 0.10, 0.20, 0, 0], [5, 0.08, 0.05, 0.72, -0.25, 0.4], [9, 0.05, 0.035, 0.98, -0.3, 0.5], [14, 0.05, 0.02, 0.90, -0.2, 0.4], [20, 0.11, 0.02, 0.35, 0, 0.1]], py: [[0, 0.88], [8, 0.74], [14, 0.76], [26, 0.9]], pz: [[0, 0], [8, 0.28], [15, 0.22], [26, 0]], sx: [[0, 0.2], [8, 0.12], [26, 0.15]], sy: [[0, 0], [8, -0.3], [26, 0]], o0: [[0, 0.4], [8, 1.0], [26, 0.3]], o1: [[0, 0.4], [8, 0.9], [26, 0.3]], f0: [[0, 0.2], [8, 0.6], [26, 0]], f1: [[0, 0.2], [8, -0.5], [26, 0]], rz: [[0, 0], [8, -0.12], [26, 0]] },
  slide: { from: 0, to: 60, low: 1, S: [[2, 0.14, 0.18, 0.35, 0.1, 0], [8, 0.10, 0.10, 0.80, -0.45, 0.2], [13, 0.09, 0.07, 1.00, -0.55, 0.3], [36, 0.10, 0.05, 0.98, -0.45, 0.3], [46, 0.16, 0.02, 0.62, 0, 0.1], [54, 0.13, 0, 0.16, 0, 0.1]], P: [[3, -0.12, 0.05, 0, 0.6, 0], [9, -0.26, 0.06, 0.22, 0.8, 0.7], [36, -0.28, 0.05, 0.24, 0.8, 0.8], [46, -0.16, 0, 0.12, 0.3, 0.3], [54, -0.12, 0, -0.05, 0.1, 0]], k0: [[4, 0], [10, 1.3], [36, 1.3], [46, 0.3], [54, 0]],
    py: [[0, 0.88], [5, 0.56], [10, 0.185], [36, 0.175], [46, 0.46], [56, 0.86], [60, 0.90]], pz: [[0, 0], [10, -0.02], [36, 0], [46, 0.12], [60, 0]], rx: [[0, 0.05], [6, -0.45], [11, -0.80], [36, -0.72], [46, 0.35], [58, 0.05]], rz: [[0, 0], [10, -0.38], [36, -0.32], [48, 0]], sx: [[0, 0.2], [10, 0.45], [36, 0.55], [46, 0.35], [60, 0.1]], sy: [[0, 0], [10, -0.25], [36, -0.1], [48, 0]], f0: [[0, 0], [9, -0.75], [36, -0.7], [46, -0.2], [60, 0]], o0: [[0, 0.4], [9, 0.75], [36, 0.65], [50, 0.4]], e0: [[0, 0.7], [9, 0.25], [36, 0.35], [50, 0.7]], f1: [[0, 0], [9, 0.55], [36, 0.35], [50, 0]], o1: [[0, 0.4], [9, 1.25], [36, 0.9], [50, 0.4]], e1: [[0, 0.7], [9, 0.4], [50, 0.7]] },
  shoulder: { from: 0, to: 22, rz: [[0, 0], [6, 0.18], [13, 0.12], [22, 0]], sz: [[0, 0], [6, 0.30], [13, 0.20], [22, 0]], o1: [[0, 0.3], [6, 0.05], [22, 0.25]], e1: [[0, 0.8], [6, 1.7], [22, 0.8]], f1: [[0, 0], [6, 0.2], [22, 0]], o0: [[0, 0.3], [6, 0.9], [22, 0.3]], sx: [[0, 0.15], [6, 0.30], [22, 0.12]], py: [[0, 0.9], [6, 0.84], [22, 0.9]] },
  fooled: { from: 0, to: 28, S: [[1, 0.2, 0.07, 0, 0.2, 0], [6, 0.48, 0, 0.10, 0, 0.4], [16, 0.44, 0, 0.02, 0, 0.4], [22, 0.25, 0.05, 0, 0.2, 0.1]], px: [[0, 0], [7, 0.24], [16, 0.16], [28, 0]], rz: [[0, 0], [7, 0.20], [18, -0.10], [28, 0]], sz: [[0, 0], [7, 0.36], [17, -0.12], [28, 0]], py: [[0, 0.88], [8, 0.70], [17, 0.76], [28, 0.9]], sx: [[0, 0.2], [8, 0.30], [28, 0.15]], o0: [[0, 0.4], [8, 1.35], [18, 0.9], [28, 0.3]], o1: [[0, 0.4], [8, 0.8], [18, 1.2], [28, 0.3]], f0: [[0, 0], [8, 0.5], [28, 0]], f1: [[0, 0], [8, -0.4], [28, 0]] },
  stumble: { from: 0, to: 26, rx: [[0, 0], [7, 0.26], [16, 0.20], [26, 0]], sx: [[0, 0.15], [7, 0.50], [16, 0.40], [26, 0.12]], py: [[0, 0.9], [8, 0.80], [18, 0.84], [26, 0.9]], f0: [[0, 0], [6, 1.2], [13, 0.4], [26, 0]], f1: [[0, 0], [6, 0.7], [13, 1.1], [26, 0]], o0: [[0, 0.4], [7, 0.8], [26, 0.3]], o1: [[0, 0.4], [7, 0.9], [26, 0.3]], sz: [[0, 0], [7, 0.16], [15, -0.12], [26, 0]] },
  down: { from: 0, to: 78, low: 1, lk: [[0, 0.4], [8, 0], [56, 0], [74, 0.6]], rx: [[0, 0.1], [6, 0.75], [12, 1.38], [18, 1.52], [44, 1.50], [54, 1.0], [64, 0.45], [76, 0]], rz: [[0, 0], [8, 0.25], [18, 0.75], [44, 0.70], [54, 0.2], [64, 0]], py: [[0, 0.9], [6, 0.66], [12, 0.30], [18, 0.155], [44, 0.155], [54, 0.40], [64, 0.60], [76, 0.92]], pz: [[0, 0], [10, 0.25], [44, 0.30], [58, 0.15], [76, 0]], sx: [[0, 0.3], [8, -0.12], [18, 0.12], [44, 0.35], [54, 0.55], [66, 0.45], [76, 0.1]],
    SA: [[1, 0.03, -0.74, -0.1, 0.4, 0], [8, 0.05, -0.68, -0.28, 1.1, 0], [18, 0.02, -0.72, -0.10, 0.9, 0], [44, 0.02, -0.62, 0.10, 0.8, 0], [54, 0.02, -0.46, 0.22, 0.4, 0]], PA: [[1, -0.03, -0.70, 0.1, 0.4, 0], [8, -0.03, -0.74, -0.12, 1.0, 0], [18, 0.0, -0.60, 0.22, 0.8, 0], [44, 0.0, -0.44, 0.36, 0.6, 0], [54, -0.02, -0.40, 0.40, 0.2, 0]], f0: [[0, 0.2], [6, 1.7], [18, 1.5], [44, 1.1], [54, 1.3], [66, 0.4]], f1: [[0, 0.2], [6, 1.9], [18, 1.9], [44, 1.6], [54, 1.3], [66, 0.4]], o0: [[0, 0.4], [18, 0.4], [54, 0.3]], o1: [[0, 0.4], [18, 0.5], [54, 0.3]], e0: [[0, 0.7], [9, 0.8], [18, 1.6], [44, 1.7], [54, 0.4], [66, 0.7]], e1: [[0, 0.7], [9, 0.8], [18, 1.2], [44, 1.4], [54, 0.4], [66, 0.7]] },
  dive: { from: 0, to: 62, low: 1, rz: [[0, 0], [4, 0.45], [9, 1.10], [15, 1.48], [40, 1.42], [50, 0.55], [60, 0]], py: [[0, 0.84], [4, 0.80], [9, 0.86], [14, 0.62], [21, 0.20], [40, 0.18], [50, 0.52], [60, 0.90]], px: [[0, 0], [5, 0.22], [14, 0.55], [40, 0.50], [52, 0.15], [60, 0]], rx: [[0, 0.15], [8, 0], [40, 0.05], [50, 0.45], [60, 0.1]], sx: [[0, 0.25], [9, -0.05], [22, 0.15], [40, 0.3], [50, 0.5], [60, 0.15]], sz: [[0, 0], [8, 0.18], [22, 0], [60, 0]],
    SA: [[2, 0.02, -0.78, 0.04, 0.3, 0], [8, 0.02, -0.74, 0.08, 0.9, 0], [16, 0.0, -0.74, 0.14, 0.9, 0], [40, 0.0, -0.52, 0.34, 0.5, 0], [48, 0.02, -0.46, 0.34, 0.2, 0]], PA: [[3, -0.05, -0.80, -0.04, 0.6, 0], [9, -0.06, -0.80, -0.14, 1.1, 0], [16, -0.02, -0.80, -0.06, 0.9, 0], [40, -0.02, -0.70, 0.16, 0.6, 0], [48, -0.02, -0.52, 0.26, 0.3, 0]], f1: [[0, 0.7], [6, 2.3], [14, 2.8], [30, 2.5], [42, 1.3], [58, 0.4]], f0: [[0, 0.7], [6, 2.1], [14, 2.7], [30, 2.2], [42, 1.2], [58, 0.4]], o1: [[0, 0.4], [10, 0.2], [58, 0.3]], o0: [[0, 0.4], [10, 0.2], [58, 0.3]], e1: [[0, 1], [8, 0.15], [24, 0.3], [40, 1], [58, 0.7]], e0: [[0, 1], [8, 0.25], [24, 0.6], [40, 1.2], [58, 0.7]], w1: [[2, 0], [6, 1], [40, 1], [50, 0]], w0: [[2, 0], [7, 0.9], [40, 1], [50, 0]] },
  catch: { from: 0, to: 30, py: [[0, 0.86], [6, 0.80], [16, 0.84], [30, 0.90]], sx: [[0, 0.25], [6, 0.30], [18, 0.2], [30, 0.12]], f0: [[0, 0.8], [8, 1.0], [30, 0.8]], f1: [[0, 0.8], [8, 1.0], [30, 0.8]], e0: [[0, 0.8], [30, 1.3]], e1: [[0, 0.8], [30, 1.3]], o0: [[0, 0.2]], o1: [[0, 0.2]], t0: [[0, 0.5]], t1: [[0, 0.5]], w0: [[1, 0], [4, 1], [30, 1]], w1: [[1, 0], [4, 1], [30, 1]], lk: [[0, 1]] },
  hold: { from: 0, to: 1e9, sx: [[0, 0.1]], f0: [[0, 0.7]], f1: [[0, 0.7]], e0: [[0, 1.4]], e1: [[0, 1.4]], o0: [[0, 0.15]], o1: [[0, 0.15]], t0: [[0, 0.5]], t1: [[0, 0.5]], w0: [[0, 1]], w1: [[0, 1]] },
  block: { from: 0, to: 26, py: [[0, 0.9], [6, 0.80], [26, 0.9]], sx: [[0, 0.15], [6, 0.35], [26, 0.12]], sy: [[0, 0], [6, 0.4], [26, 0]], f0: [[0, 0.2], [6, 0.5]], f1: [[0, 0.2], [6, 0.5]], o0: [[0, 0.3], [6, 0.05], [26, 0.25]], o1: [[0, 0.3], [6, 0.05], [26, 0.25]], e0: [[0, 0.7], [6, 1.6], [26, 0.7]], e1: [[0, 0.7], [6, 1.6], [26, 0.7]], hx: [[0, 0], [6, 0.35], [26, 0]] },
  chest: { from: 0, to: 16, sx: [[0, 0.1], [4, -0.34], [10, 0.05], [16, 0.12]], py: [[0, 0.9], [4, 0.87], [16, 0.9]], o0: [[0, 0.4], [4, 1.1], [16, 0.3]], o1: [[0, 0.4], [4, 1.1], [16, 0.3]], f0: [[0, 0], [4, -0.5], [16, 0]], f1: [[0, 0], [4, -0.5], [16, 0]], hx: [[0, 0], [6, 0.4], [16, 0]] },
  wall: { from: 0, to: 1e9, f0: [[0, 0.38]], f1: [[0, 0.38]], o0: [[0, 0.02]], o1: [[0, 0.02]], e0: [[0, 0.55]], e1: [[0, 0.55]], t0: [[0, 1.0]], t1: [[0, 1.0]], sx: [[0, 0.06]], lk: [[0, 1]] },
  // After a goal: 0 arms wide, 1 fists and a jump, 2 slides on his knees, 3 points to the sky
  joy0: { from: 0, to: 1e9, f0: [[0, 0.1]], f1: [[0, 0.1]], o0: [[0, 1.4]], o1: [[0, 1.4]], e0: [[0, 0.15]], e1: [[0, 0.15]], sx: [[0, 0]], lk: [[0, 0]], hx: [[0, -0.12]] },
  joy1: { from: 0, to: 1e9, loop: 46, bounce: 0.34, f0: [[0, 2.2], [12, 2.9], [30, 2.3], [46, 2.2]], f1: [[0, 2.2], [12, 2.9], [30, 2.3], [46, 2.2]], o0: [[0, 0.35]], o1: [[0, 0.35]], e0: [[0, 1.2], [12, 0.25], [46, 1.2]], e1: [[0, 1.2], [12, 0.25], [46, 1.2]], lk: [[0, 0]], hx: [[0, -0.2]] },
  joy2: { from: 0, to: 1e9, low: 1, py: [[0, 0.9], [10, 0.50], [18, 0.46]], rx: [[0, 0], [12, -0.16], [30, -0.28]], sx: [[0, 0.1], [14, -0.3]], S: [[2, 0.14, 0, -0.1, 0.8, 0], [10, 0.16, 0.05, -0.36, 1.35, 0], [18, 0.17, 0.04, -0.40, 1.45, 0]], P: [[2, -0.14, 0, -0.1, 0.8, 0], [10, -0.16, 0.05, -0.36, 1.35, 0], [18, -0.17, 0.04, -0.40, 1.45, 0]], f0: [[0, 0.2], [14, 0.3], [40, 2.2]], f1: [[0, 0.2], [14, 0.3], [40, 2.4]], o0: [[0, 0.5], [14, 1.3], [40, 0.8]], o1: [[0, 0.5], [14, 1.3], [40, 0.7]], e0: [[0, 0.6], [14, 0.2], [40, 0.5]], e1: [[0, 0.6], [14, 0.2], [40, 0.4]], lk: [[0, 0]], hx: [[0, 0], [20, -0.3]] },
  joy3: { from: 0, to: 1e9, f1: [[0, 1.0], [10, 2.95]], o1: [[0, 0.3], [10, 0.12]], e1: [[0, 0.8], [10, 0.08]], f0: [[0, 1.0], [10, 2.9]], o0: [[0, 0.3], [10, 0.2]], e0: [[0, 0.8], [10, 0.10]], lk: [[0, 0]], hx: [[0, -0.42]] },
  sad0: { from: 0, to: 1e9, f0: [[0, 0.3], [18, 1.9]], f1: [[0, 0.3], [18, 1.9]], o0: [[0, 0.3], [18, 0.75]], o1: [[0, 0.3], [18, 0.75]], e0: [[0, 0.6], [18, 2.35]], e1: [[0, 0.6], [18, 2.35]], t0: [[0, 0], [18, 0.5]], t1: [[0, 0], [18, 0.5]], sx: [[0, 0.15]], hx: [[0, 0.3]], lk: [[0, 0]] },
  sad1: { from: 0, to: 1e9, f0: [[0, 0], [14, -0.35]], f1: [[0, 0], [14, -0.35]], o0: [[0, 0.3], [14, 0.72]], o1: [[0, 0.3], [14, 0.72]], e0: [[0, 0.5], [14, 1.65]], e1: [[0, 0.5], [14, 1.65]], t0: [[0, 0], [14, 1.15]], t1: [[0, 0], [14, 1.15]], sx: [[0, 0.22]], hx: [[0, 0.4]], lk: [[0, 0]] },
  // For the picture in the menu, and waiting before the match: hands on the hips, head up
  pose: { from: 0, to: 1e9, f0: [[0, -0.30]], f1: [[0, -0.30]], o0: [[0, 0.70]], o1: [[0, 0.70]], e0: [[0, 1.62]], e1: [[0, 1.62]], t0: [[0, 1.1]], t1: [[0, 1.1]], sx: [[0, 0]], hx: [[0, -0.02]], lk: [[0, 0]] },
  line0: { from: 0, to: 1e9, lk: [[0, 0]], hx: [[0, 0]] },
  line1: { from: 0, to: 1e9, lk: [[0, 0]], f0: [[0, -0.45]], f1: [[0, -0.45]], o0: [[0, 0.30]], o1: [[0, 0.30]], e0: [[0, 0.95]], e1: [[0, 0.95]], t0: [[0, 1.5]], t1: [[0, 1.5]] },
  line2: { from: 0, to: 1e9, lk: [[0, 0]], hx: [[0, -0.05]], hy: [[0, 0.12]] },
  // The referee: whistle, arm up, card
  call: { from: 0, to: 1e9, f1: [[0, 0], [9, 2.0], [50, 2.9]], o1: [[0, 0.2], [9, 0.35], [50, 0.15]], e1: [[0, 0.4], [9, 2.2], [42, 2.1], [52, 0.1]], t1: [[0, 0], [9, 0.8], [50, 0]] },
  flag: { from: 0, to: 1e9, f1: [[0, 0], [12, 3.0]], o1: [[0, 0.2], [12, 0.12]], e1: [[0, 0.3], [12, 0.05]] },
};
const vary = (m, o) => ({ ...m, ...o }), tuneKeys = (k, f) => k.map(f);
MOVES.finesse = vary(MOVES.shot, { S: tuneKeys(MOVES.shot.S, ([t, x, y, z, p, w]) => t < 0 ? [t, x + 0.05, y * 0.85, z, p * 0.8, w + 0.4] : t < 1 ? [t, 0.12, 0.05, 0.44, 0.15, 0.85] : [t, x - 0.24, y * 0.75, z * 0.86, 0, 0.35]), rz: [[-12, 0], [0, -0.30], [6, -0.22], [16, 0]] });
MOVES.cross = vary(MOVES.shot, { S: tuneKeys(MOVES.shot.S, ([t, x, y, z, p, w]) => t < 0 ? [t, x + 0.10, y, z, p, w + 0.25] : t < 1 ? [t, 0.13, 0.03, 0.44, 0.35, 0.5] : [t, x - 0.20, y * 1.02, z * 0.9, 0.1, 0.1]), rz: [[-12, 0], [-3, -0.18], [0, -0.32], [6, -0.24], [16, 0]], sx: [[-12, 0.1], [-5, -0.15], [0, 0.05], [6, 0.26], [16, 0.12]] });
MOVES.chip = vary(MOVES.shot, { S: [[-8, 0.13, 0.14, -0.25, 0.8, 0], [-4, 0.14, 0.24, -0.32, 0.9, 0], [0, 0.07, 0.025, 0.46, 0.08, 0], [3, 0.05, 0.18, 0.68, -0.35, 0], [8, 0.04, 0.24, 0.60, -0.3, 0], [15, 0.10, 0, 0.22, 0, 0]], sx: [[-12, 0.12], [0, 0.05], [5, -0.08], [16, 0.1]], rx: [[-12, 0], [0, -0.14], [8, -0.1], [16, 0]] });
MOVES.volley = vary(MOVES.shot, { rz: [[-12, 0], [-3, -0.30], [0, -0.46], [6, -0.36], [18, 0]], sz: [[-12, 0], [0, -0.08], [18, 0]] });
MOVES.punt = vary(MOVES.shot, { from: -16, f0: [[-16, 0.7], [-8, 0.5], [0, 0.5], [6, 0.9], [16, 0.2]], f1: [[-16, 0.7], [-9, 0.8], [0, -0.4], [6, -0.8], [16, 0]], e0: [[-16, 1.3], [-6, 0.5], [16, 0.7]], e1: [[-16, 1.3], [-6, 0.6], [16, 0.7]], w0: [[-16, 1], [-11, 1], [-8, 0]], w1: [[-16, 1], [-11, 1], [-8, 0]] });
MOVES.divelow = vary(MOVES.dive, { py: [[0, 0.80], [4, 0.62], [9, 0.36], [14, 0.20], [40, 0.18], [50, 0.52], [60, 0.90]] });
MOVES.divehigh = vary(MOVES.dive, { to: 66, py: [[0, 0.80], [4, 0.90], [9, 1.36], [14, 1.34], [20, 0.88], [26, 0.26], [44, 0.18], [54, 0.52], [64, 0.90]], rz: [[0, 0], [5, 0.30], [10, 0.90], [16, 1.35], [24, 1.52], [44, 1.42], [54, 0.55], [64, 0]] });
MOVES.spin = vary(MOVES.roulette, { to: 38, whirl: 2 }); MOVES.aim = vary(MOVES.hold, { f0: [[0, 2.4]], f1: [[0, 2.4]], e0: [[0, 0.8]], e1: [[0, 0.8]] }); MOVES.keep = MOVES.hold;
const KICKS = new Set(['shot', 'pass', 'finesse', 'cross', 'chip', 'volley', 'punt']);
const BODY = ['px', 'py', 'pz', 'ry', 'rx', 'rz', 'sx', 'sy', 'sz', 'hx', 'hy', 'lk', 'f0', 'o0', 'e0', 't0', 'w0', 'f1', 'o1', 'e1', 't1', 'w1', 'k0', 'k1'], AT = Object.fromEntries(BODY.map((k, i) => [k, i])), MIRROR = { px: 1, ry: 1, rz: 1, sy: 1, sz: 1, hy: 1 };
const other = k => k[1] === '0' ? k[0] + '1' : k[1] === '1' ? k[0] + '0' : k;

// ---------- One man ----------
const foot = () => ({ x: 0, y: 0, z: 0, p: 0, w: 0, up: false, s: 0, from: [0, 0, 0, 0, 0], dur: 0, held: 0, late: 0, gait: false, s0: 0 });
export function createMan(seed) {
  return { x: 0, z: 0, f: 0, vx: 0, vz: 0, ax: 0, az: 0, ph: seed * 0.37 % 1, feet: [foot(), foot()], now: new Float64Array(BODY.length), keep: new Float64Array(BODY.length), drift: new Float64Array(BODY.length), look: [0, 0, 0], mv: 0, t: 0, age: 99, leg: 1, act: null, fresh: true, seed, whirl: 0, was: -1, hit: [0, 0, 0] };
}
const walkY = 0.925, G = new Float64Array(BODY.length), pose = { px: 0, py: 0, pz: 0, ry: 0, rx: 0, rz: 0, sx: 0, sy: 0, sz: 0, look: [0, 0, 0], arms: [0, 1].map(() => ({ f: 0, o: 0, e: 0, t: 0, up: 0, w: 0, at: [0, 0, 0] })), feet: [0, 1].map(() => ({ x: 0, y: 0, z: 0, p: 0, w: 0, knee: 0, flat: 0 })) };
const stride = v => v < 2 ? 0.55 + 0.62 * v : v < 3 ? lerp(1.79, 2.25, v - 2) : 2.25 + 0.39 * (v - 3);
const travel = v => v < 2 ? 0.62 * stride(v) : v < 3 ? lerp(1.11, 0.66, v - 2) : min(0.84, 0.66 + 0.035 * (v - 3));       // metres the foot stays behind while it stands
const want = [0, 0];

/**
 * m: createMan(), row: his line of the snapshot, c: {ball: [x, y, z], owner: he has the ball, keeper, tall, ready: 0 to 1, joy, time, alone}
 * Writes his bones into data.
 */
export function move(m, row, c, dt, data, at) {
  const [rx, rz, rf, code, rt, rv, rd] = row, tall = c.tall, steps = dt * 60;
  // The match rounds to centimetres: follow its speed and correct slowly
  const wx = cos(rd) * rv, wz = sin(rd) * rv;
  if (m.fresh || hypot(rx - m.x, rz - m.z) > 1.2) { m.x = rx; m.z = rz; m.f = rf; m.vx = wx; m.vz = wz; m.ax = m.az = 0; m.feet.forEach((f, k) => { const s = k ? 1 : -1; f.x = rx + (sin(rf) * 0.13 * s + cos(rf) * 0.08) * tall; f.z = rz + (-cos(rf) * 0.13 * s + sin(rf) * 0.08) * tall; f.w = rf; f.y = f.p = 0; f.up = false; f.held = 0; }); m.age = 99; m.drift.fill(0); m.look.fill(0); m.whirl = 0; }
  else { m.x += wx * dt; m.z += wz * dt; const k = 1 - exp(-dt * 22); m.x += (rx - m.x) * k; m.z += (rz - m.z) * k; m.f += wrap(rf - m.f) * (1 - exp(-dt * 20)); }
  { const k = 1 - exp(-dt * 9); m.ax += ((wx - m.vx) * 9 - m.ax) * (1 - exp(-dt * 12)); m.az += ((wz - m.vz) * 9 - m.az) * (1 - exp(-dt * 12)); m.vx += (wx - m.vx) * k; m.vz += (wz - m.vz) * k; }
  const v = hypot(m.vx, m.vz), F = m.f + m.whirl, fx = cos(F), fz = sin(F), qx = sin(F), qz = -cos(F);                     // his front and his right
  const run = clamp((v - 1.8) / 1.6, 0, 1), fast = clamp((v - 3) / 5.5, 0, 1), going = clamp((v - 0.25) / 0.7, 0, 1), side = v > 0.3 ? (m.vx * qx + m.vz * qz) / v : 0, ahead = v > 0.3 ? (m.vx * fx + m.vz * fz) / v : 1;
  const bx = (c.ball[0] - m.x) / tall, by = c.ball[1] / tall, bz = (c.ball[2] - m.z) / tall, ballR = bx * qx + bz * qz, ballF = bx * fx + bz * fz;     // the ball in his own space

  // ---------- What he is doing ----------
  let name = MV[abs(code)], t = rt; const flipSide = code < 0 ? -1 : 1;
  if (name === 'joy') name = 'joy' + (v > 2.6 && c.joy !== 2 ? 0 : c.joy === 2 && v > 2.6 ? 2 : c.joy === 2 ? 2 : c.joy); else if (name === 'sad') name = 'sad' + (m.seed & 1); if (c.sign) name = c.sign;
  if (name === 'run' || name === 'off') name = null;
  if (name !== m.was || name && t < m.t - 1 && !MOVES[name].loop) {
    m.was = name; m.act = name && MOVES[name] || null; m.age = 0; for (let i = 0; i < BODY.length; i++) m.drift[i] = 1;                             // the old pose fades out
    if (m.act) {
      // Which leg: the one whose partner already stands where the other foot has to be, and nearer to the ball
      if (KICKS.has(name)) { const cost = k => { const s = m.feet[1 - k], gap = hypot((s.x - m.x) * qx + (s.z - m.z) * qz + (k ? 1 : -1) * 0.12 * tall, 0.6 * ((s.x - m.x) * fx + (s.z - m.z) * fz - 0.3)); return gap + (s.up ? 0.18 : 0) - (k ? 1 : -1) * clamp(ballR, -0.3, 0.3) * 0.7 - (k === (m.seed % 5 ? 1 : 0) ? 0.06 : 0); }; m.leg = cost(1) <= cost(0) ? 1 : 0; }
      else if (name.startsWith('dive')) m.leg = (flipSide * qz) > 0 ? 1 : 0;
      else if (name === 'elastico') m.leg = flipSide > 0 ? 0 : 1; else if (name === 'stand') m.leg = ballR > 0 ? 1 : 0; else if (name === 'slide') m.leg = ballR > 0.05 ? 1 : ballR < -0.05 ? 0 : m.seed & 1; else if (name.startsWith('joy') || name.startsWith('sad') || c.sign) m.leg = 1; else m.leg = flipSide > 0 ? 1 : 0;
      for (const f of m.feet) f.held = 0;
    }
  } else m.age += steps;
  m.t = t; const A = m.act; if (A?.loop) t = (t + m.seed * 7) % A.loop;
  // Where the ball was when it was struck: from then on it flies away and the foot must not follow it
  if (A?.ball && (t < 0 || m.age === 0)) m.hit = [ballR, by, ballF];
  // The whole turn of a roulette, spread over the move, and back to where he looks
  if (A?.whirl) { const k = ease((t - 2) / (A.to - 5)); m.whirl = wrap(-(m.leg ? 1 : -1) * k * TAU * A.whirl) * (k < 1 ? 1 : 0); if (k > 0 && k < 1) m.whirl = -(m.leg ? 1 : -1) * k * TAU * A.whirl; } else m.whirl = 0;

  // ---------- Gait ----------
  const slow = 1 - 0.28 * (1 - max(0, ahead)), S = max(0.5, stride(v) * slow), D = min(travel(v) * slow, S * 0.66), duty = D / S, T = S / max(v, 0.3), own = !!(A && (A.S || A.P || A.SA || A.ride || A.low || A.whirl)) || v < 0.3;
  if (!own) m.ph = (m.ph + dt / T) % 1;
  const acF = (m.ax * fx + m.az * fz), acR = (m.ax * qx + m.az * qz), s1 = sin((m.ph + 0.06) * TAU), c1 = cos((m.ph + 0.06) * TAU), mid = cos(4 * PI * (m.ph - duty / 2)), g = going * (own ? 0.4 : 1), sway = sin(c.time * 1.7 + m.seed * 2.1), breath = sin(c.time * 2.3 + m.seed);
  const crouch = c.ready * (1 - fast);
  G[AT.py] = lerp(0.938, lerp(walkY, 0.895 - 0.012 * fast, run), going) - crouch * 0.085 + g * mid * lerp(0.012, -0.034, run) + (1 - going) * 0.002 * breath; G[AT.px] = (1 - going) * 0.014 * sway - g * c1 * 0.016 * (1 - run); G[AT.pz] = -crouch * 0.03 - (1 - going) * 0.01;
  G[AT.ry] = -g * c1 * lerp(0.07, 0.17, run); G[AT.rx] = lerp(0.02, lerp(0.02, 0.09 + 0.10 * fast, run), going) + clamp(acF * 0.020, -0.24, 0.20) * going + crouch * 0.10; G[AT.rz] = clamp(acR * 0.034, -0.34, 0.34) * going + g * s1 * 0.025;
  G[AT.sx] = lerp(0.05 + 0.012 * breath, 0.09 + 0.07 * fast, going) + crouch * 0.24; G[AT.sy] = g * c1 * lerp(0.13, 0.42, run); G[AT.sz] = -G[AT.rz] * 0.35 - (1 - going) * 0.012 * sway; G[AT.hx] = 0; G[AT.hy] = 0; G[AT.lk] = c.owner ? 0.62 + 0.3 * sin(c.time * 1.9 + m.seed) : 0.95;
  for (let k = 0; k < 2; k++) {
    const w = k ? 1 : -1, sw = c1 * w, A1 = lerp(0.22, 0.62 + 0.42 * fast, run) * g, e = String(k);               // the right arm swings forward with the left leg
    G[AT['f' + e]] = sw * A1 - 0.10 * run * g + (1 - going) * 0.03 * sway * w + crouch * 0.42; G[AT['o' + e]] = lerp(0.13, 0.20 + 0.06 * run, going) + crouch * 0.38 + 0.10 * max(0, -sw) * run; G[AT['e' + e]] = lerp(0.22, lerp(0.38, 1.50 + 0.30 * sw, run), going) + crouch * 0.42; G[AT['t' + e]] = lerp(0.18, 0.25 + 0.30 * max(0, sw), going); G[AT['w' + e]] = 0; G[AT['k' + e]] = crouch * 0.35;
  }

  // ---------- The move on top ----------
  const flip = A && !m.leg, last = A ? min(1, clamp((A.to - t) / 7, 0, 1)) : 0, first = A ? clamp(m.age / 4 + 0.25, 0, 1) : 0, on = A ? ease(last) * first : 0;
  if (A) for (const key of BODY) { const keys = A[key]; if (!keys) continue; const at2 = AT[flip ? other(key) : key], val = curve(keys, t) * (flip && MIRROR[key] ? -1 : 1); G[at2] += (val - G[at2]) * (A.to > 1e8 ? first : on); }
  // A low ball is picked up with bent knees and a round back
  if (A && !A.low && !KICKS.has(name)) { const low = clamp((1.0 - by) / 0.8, 0, 1) * max(G[AT.w0], G[AT.w1]) * clamp(1.5 - hypot(ballR, ballF), 0, 1); G[AT.py] -= 0.32 * low; G[AT.pz] -= 0.10 * low; G[AT.rx] += 0.42 * low; G[AT.sx] += 0.50 * low; }
  let up = 0;
  if (A?.jump) up = clamp((c.ball[1] + 0.02) / tall - 1.72, 0.05, 0.75) * max(0, 1 - (t / (t < 0 ? 7 : 10)) ** 2);
  if (A?.bounce) up = v < 2 ? A.bounce * max(0, sin(t / A.loop * TAU)) : 0;
  G[AT.py] += up;
  // Changes of plan are rounded off: what the pose was minus what it is now, dying away
  for (let i = 0; i < BODY.length; i++) { if (m.drift[i] === 1) m.drift[i] = m.fresh ? 0 : m.now[i] - G[i] + 1e-9; else m.drift[i] *= exp(-dt * (A && A.to < 1e8 ? 17 : 11)); m.now[i] = G[i] + m.drift[i]; }
  const N = m.now, o = pose; m.fresh = false;
  o.px = N[AT.px]; o.py = N[AT.py]; o.pz = N[AT.pz]; o.ry = N[AT.ry]; o.rx = N[AT.rx]; o.rz = N[AT.rz]; o.sx = N[AT.sx]; o.sy = N[AT.sy]; o.sz = N[AT.sz];

  // ---------- Feet ----------
  const lead = min(0.5, D * 0.5) - 0.07 * run, wide = lerp(0.125 + crouch * 0.09, lerp(0.085, 0.045, run), going), vx = m.vx, vz = m.vz, dx = v > 0.3 ? vx / v : fx, dz = v > 0.3 ? vz / v : fz;
  const aim = (k, tau, out) => { const w = k ? 1 : -1, l = (v > 0.3 ? lead : 0) * tall, off = wide * w * tall, f = v > 0.3 ? 0.02 * tall : (k === (m.seed & 1) ? 0.05 : -0.05) * tall + 0.04; out[0] = m.x + vx * tau + dx * l + qx * off + fx * f; out[1] = m.z + vz * tau + dz * l + qz * off + fz * f; return out; };
  for (let k = 0; k < 2; k++) {
    const f = m.feet[k], me = o.feet[k], w = k ? 1 : -1, active = k === m.leg, off = m.feet[1 - k], hipX = m.x + qx * 0.09 * w * tall, hipZ = m.z + qz * 0.09 * w * tall; let keys = null, body = null, ride = null, plant = false;
    if (A) { keys = active ? A.S : A.P; body = active ? A.SA : A.PA; const r = active ? A.ride : A.rideP; if (r) ride = r.find(q => t >= q[0] - 3 && t <= q[1] + 3); plant = !active && KICKS.has(m.was) && t < 8; }
    let own2 = 0, X = 0, Y = 0, Z = 0, P = 0, W = 0;                          // where the move wants this foot, and how much
    if (keys && !(plant)) {
      own2 = min(clamp(m.age / 3 + 0.2, 0, 1), clamp((keys[keys.length - 1][0] - t) / 4, 0, 1), t < keys[0][0] ? clamp(1 - (keys[0][0] - t) / 3, 0, 1) : 1); if (A.to > 1e8) own2 = clamp(m.age / 6, 0, 1);
      if (own2 > 0) {
        const mir = flip ? -1 : 1; X = curve(keys, t, 1) * mir; Y = curve(keys, t, 2); Z = curve(keys, t, 3); P = curve(keys, t, 4); W = curve(keys, t, 5) * mir;
        // The path belongs to the ball
        if (A.ball || A.follow) { const h = A.ball ? 1 - ease((abs(t) - 1) / 7) : A.follow, [hr, hy, hf] = A.ball ? m.hit : [ballR, by, ballF], dX = clamp(hr - BALL[0] * mir, -0.6, 0.6), dY = A.ball ? clamp(hy - BALL[1], 0, 1.05) : 0, dZ = clamp(hf - BALL[2], -0.5, 0.42); X += dX * h; Y += dY * h; Z += dZ * h; }
        const sx = m.x + (qx * X + fx * Z) * tall, sz = m.z + (qz * X + fz * Z) * tall; X = sx; Z = sz; Y += up; W = F - W;
      }
    } else if (body) {
      const from = body[0][0], to = body[body.length - 1][0]; own2 = clamp((t - from + 1) / 4, 0, 1) * clamp((to + 9 - t) / 9, 0, 1);
      if (own2 > 0) {
        const mir = flip ? -1 : 1, a = curve(body, t, 1) * mir + 0.092 * w, b = curve(body, t, 2) - 0.035, d = curve(body, t, 3), cy = cos(o.ry), sy = sin(o.ry), cp = cos(o.rx), sp = sin(o.rx), cr = cos(o.rz), sr = sin(o.rz);
        // hips' turn, the same order as in rig.js
        const lx = a * (cy * cr - sy * sp * sr) + b * (cy * sr + sy * sp * cr) + d * sy * cp, ly = -a * cp * sr + b * cp * cr - d * sp, lz = a * (-sy * cr - cy * sp * sr) + b * (-sy * sr + cy * sp * cr) + d * cy * cp;
        X = m.x + (qx * (o.px + lx) + fx * (o.pz + lz)) * tall; Z = m.z + (qz * (o.px + lx) + fz * (o.pz + lz)) * tall; Y = max(0.02, o.py + ly - FOOT); P = curve(body, t, 4) + o.rx * clamp(1 - abs(o.rz), 0, 1); W = F - curve(body, t, 5) * mir;
      }
    }
    if (ride) { const r = min(clamp((t - ride[0] + 3) / 3, 0, 1), clamp((ride[1] + 3 - t) / 3, 0, 1)), mir = flip ? -1 : 1, q = ease(r); X = c.ball[0] + (qx * ride[2] * mir + fx * ride[4]) * tall; Z = c.ball[2] + (qz * ride[2] * mir + fz * ride[4]) * tall; Y = by - 0.115 + ride[3]; P = ride[5]; W = F; if (hypot(X - hipX, Z - hipZ) < 0.8 * tall) own2 = q; }

    const phi = (m.ph + k * 0.5) % 1, standing = phi < duty;
    if (own2 >= 0.999) { f.x = X; f.z = Z; f.y = Y; f.p = P; f.w = W; f.up = true; f.s = 0; f.held = 1; f.from = [X, Z, Y, P, W]; f.dur = 0.16; f.flat = 0; }
    else {
      // Free feet: walk, run, or stand and only step when they have to
      if (plant) {
        f.gait = false;
        // The standing leg of a kick: beside the ball at the moment of the kick
        const left = max(0, -t - 1) / 60, zb = clamp(ballF, 0.1, 0.95); want[0] = m.x + vx * max(0, -t / 60) + (qx * (clamp(ballR, -0.5, 0.5) + 0.19 * w) + fx * (zb - 0.06)) * tall; want[1] = m.z + vz * max(0, -t / 60) + (qz * (clamp(ballR, -0.5, 0.5) + 0.19 * w) + fz * (zb - 0.06)) * tall;
        if (!f.late || f.act !== A || m.age < 1) { f.act = A; f.late = 1; f.from = [f.x, f.z, f.y, f.p, f.w]; f.dur = max(0.05, left - 0.02); f.s = 0; f.up = true; f.go = hypot(want[0] - f.x, want[1] - f.z) > 0.16; if (!f.go && f.y < 0.03) { f.up = false; } }
        if (f.up) { f.s = min(1, f.s + dt / f.dur); const q = ease(f.s); f.x = lerp(f.from[0], want[0], q); f.z = lerp(f.from[1], want[1], q); f.y = lerp(f.from[2], 0, q) + sin(f.s * PI) * min(0.10, f.dur * 0.6); f.p = lerp(f.from[3], 0, q); f.w = f.from[4] + wrap(F - f.from[4]) * q; if (f.s >= 1) { f.up = false; f.y = 0; } } else { f.y *= 0.5; f.p = lerp(f.p, t > 3 ? 0.35 : 0, 0.3); }
      } else if (!own) {
        f.late = 0;
        if (standing) {
          if (f.up) { f.up = false; f.y = 0; if (f.held) { f.held = 0; } f.y0 = f.y; }
          const u = phi / duty, p0 = lerp(-0.24, 0.10 * fast, run); f.p = u < 0.18 ? lerp(p0, 0, u / 0.18) : ease((u - lerp(0.58, 0.42, run)) / 0.55) * lerp(0.62, 1.0, run); f.y = 0; f.flat = 1; f.w += wrap(F - w * 0.10 - f.w) * (1 - exp(-dt * 3));
          // Left behind: he has to pull it along
          const far = hypot(f.x - hipX, f.z - hipZ) / tall; if (far > 0.80) { const q = 1 - 0.80 / far; f.x += (hipX - f.x) * q; f.z += (hipZ - f.z) * q; }
          if (far > 1.2) { aim(k, 0, want); f.x = want[0]; f.z = want[1]; }
        } else {
          const s = (phi - duty) / (1 - duty);
          if (!f.up || f.held || !f.gait) { f.up = true; f.held = 0; f.s0 = s; f.gait = true; f.from = [f.x, f.z, f.y, f.p, f.w]; }
          const q = clamp((s - f.s0) / max(0.08, 1 - f.s0), 0, 1), e = q * q * (3 - 2 * q); aim(k, (1 - s) * (1 - duty) * T, want);
          // With the ball: this foot touches it on the way
          if (c.owner && ballF > 0.15 && ballF < 1.1) { const h = clamp((q - 0.5) * 2, 0, 1) * 0.45; want[0] += (c.ball[0] - qx * -0.04 * w - want[0]) * h * 0.6; want[1] += (c.ball[2] - qz * -0.04 * w - want[1]) * h * 0.6; }
          const lift = lerp(0.055, 0.20 + 0.36 * fast, run) * (ahead < 0 ? 0.6 : 1), bell = q < 0.38 ? sin(q / 0.38 * PI / 2) : cos((q - 0.38) / 0.62 * PI / 2) ** 1.35;
          f.x = lerp(f.from[0], want[0], e); f.z = lerp(f.from[1], want[1], e); f.y = f.from[2] * (1 - e) + lift * bell; f.p = q < 0.34 ? lerp(f.from[3], lerp(0.62, 1.15 + 0.35 * fast, run), ease(q / 0.34)) : lerp(lerp(0.62, 1.15 + 0.35 * fast, run), lerp(-0.24, 0.10 * fast, run), ease((q - 0.34) / 0.56)); f.w = f.from[4] + wrap(F - w * 0.10 - f.from[4]) * e; f.flat = 0;
        }
      } else {
        // Standing: a small step when the body has moved too far away from the foot
        f.late = 0; f.gait = false; aim(k, 0.06, want); const spread = F - w * lerp(0.22, 0.05, going) - w * crouch * 0.15, gap = hypot(want[0] - f.x, want[1] - f.z) / tall, twist = abs(wrap(spread - f.w)), lim = A ? 0.42 : 0.16 + (off.up ? 0.5 : 0);
        if (!f.up && (gap > lim || twist > 0.7) && (!off.up || gap > 0.6 || off.held)) { f.up = true; f.held = 0; f.s = 0; f.from = [f.x, f.z, f.y, f.p, f.w]; f.dur = A || v > 1.5 ? 0.15 : 0.27; }
        else if (f.held && f.up) { f.held = 0; f.s = 0; f.from = [f.x, f.z, f.y, f.p, f.w]; f.dur = 0.17; }
        if (f.up) { f.s = min(1, f.s + dt / f.dur); const q = ease(f.s); f.x = lerp(f.from[0], want[0], q); f.z = lerp(f.from[1], want[1], q); f.y = f.from[2] * (1 - q) + sin(f.s * PI) * min(0.075, 0.03 + gap * 0.12); f.p = f.from[3] * (1 - q) + sin(f.s * PI) * 0.3 * (1 - f.s); f.w = f.from[4] + wrap(spread - f.from[4]) * q; f.flat = 0; if (f.s >= 1) { f.up = false; f.y = 0; f.p = 0; } } else { f.y = up; f.p *= exp(-dt * 12); f.flat = 1; }
        if (up > 0.02) { f.y = up * 0.92; f.p = 0.7 * min(1, up * 5); f.x = want[0]; f.z = want[1]; f.w = spread; }
      }
      if (own2 > 0) { f.x += (X - f.x) * own2; f.z += (Z - f.z) * own2; f.y += (Y - f.y) * own2; f.p += (P - f.p) * own2; f.w += wrap(W - f.w) * own2; f.held = 1; f.up = true; f.from = [f.x, f.z, f.y, f.p, f.w]; f.s = 0; f.dur = 0.16; }
    }
    // Into his own space
    const gx = (f.x - m.x) / tall, gz = (f.z - m.z) / tall; me.x = gx * qx + gz * qz; me.z = gx * fx + gz * fz; me.w = wrap(F - f.w); me.p = f.p; me.knee = N[AT['k' + k]]; me.flat = f.flat ? 0.92 : 0.25;
    const heel = sin(-f.p) * -0.17 - FOOT * cos(f.p); me.y = f.y + FOOT + (f.p < 0 ? max(0, -(FOOT + heel)) : 0); if (f.p < -0.02) me.y = f.y + FOOT + 0.02 * min(1, -f.p * 4);
    // A leg is only so long: the heel comes up first, then the hips go down
    if (!f.up && !(A && A.low)) { const d = stretch(o, k, me); if (d > LEG_MAX) { let a = me.p, b = 1.25; if (a < b) { for (let i = 0; i < 6; i++) { me.p = (a + b) / 2; if (stretch(o, k, me) > LEG_MAX) a = me.p; else b = me.p; } me.p = b; } const e = stretch(o, k, me) - LEG_MAX; if (e > 0) o.py -= min(0.14, e * 1.15); } }
  }

  // ---------- Head and hands ----------
  const headY = o.py + 0.72, lx = ballR, ly = by - headY, lz = ballF, near = hypot(lx, lz);
  seen(o, 0, 0, 1, eyes); const y0 = eyes[0], p0 = eyes[1];
  let yaw = y0, pitch = p0; const care = N[AT.lk] * (near > 55 ? 0.4 : 1);
  if (care > 0.02) { seen(o, lx, ly, max(lz, -0.4 * near), eyes); yaw = lerp(y0, clamp(eyes[0], -1.25, 1.25), care); pitch = lerp(p0, clamp(eyes[1], -0.7, 0.75), care); if (lz < 0 && abs(eyes[0]) > 1.9) yaw = lerp(y0, clamp(eyes[0], -1.0, 1.0), care * 0.7); }
  const kh = 1 - exp(-dt * 9); m.look[0] += (clamp(yaw, -1.2, 1.2) - m.look[0]) * kh; m.look[1] += (clamp(pitch, -0.8, 0.8) - m.look[1]) * kh;
  o.look[0] = m.look[0] + N[AT.hy]; o.look[1] = m.look[1] + N[AT.hx]; o.look[2] = -(o.rz + o.sz) * 0.45 * clamp(1 - abs(o.rz), 0, 1);
  for (let k = 0; k < 2; k++) {
    const a = o.arms[k], w = k ? 1 : -1; a.f = N[AT['f' + k]]; a.o = N[AT['o' + k]]; a.e = max(0.05, N[AT['e' + k]]); a.t = N[AT['t' + k]]; a.w = clamp(N[AT['w' + k]], 0, 1); a.up = 0;
    if (a.w > 0.01) { const flat = clamp(1 - abs(o.rz) / 1.2, 0, 1), r = 0.135; a.at[0] = ballR + w * r * flat; a.at[1] = by - 0.03 + (k === m.leg ? -1 : 1) * r * (1 - flat) * 0.9; a.at[2] = ballF - 0.10; if (hypot(ballR, by - 1.3, ballF) > 2.4) a.w *= 0.3; }
  }
  root.x = m.x; root.z = m.z; root.f = F; root.tall = tall; solve(o, root, data, at);
}
const eyes = [0, 0], root = { x: 0, z: 0, f: 0, tall: 1 };
