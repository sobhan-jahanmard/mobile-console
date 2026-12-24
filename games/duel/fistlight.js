// What a silk of light (redlight.js) does round the hands of a fighter: it winds about the fists, is left behind by a blow, and rises in pillars.
// Zahhak uses it in red, Arash in green, Rostam in gold.
import { clamp, lerp } from './rig.js';

const PI = Math.PI;

/** N: node name → node, with lowerarm, hand and middle_01 of both sides · red: the light · size: how much bigger his hands are than the others' */
export function createFistlight(N, red, size = 1) {
  const arms = ['l', 'r'].map((s) => ({ s, elbow: N['lowerarm_' + s], wrist: N['hand_' + s], fist: N['middle_01_' + s], p: [0, 0, 0], d: [0, 0, 0], a: [0, 0, 0], b: [0, 0, 0], past: [], k: 0 }));

  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1e-6; a[0] /= l; a[1] /= l; a[2] /= l; };
  function follow(A, s, jumped) {
    const e = A.elbow.getAbsolutePosition(), w = A.wrist.getAbsolutePosition(), f = A.fist.getAbsolutePosition(), { p, d, a, b } = A;
    p[0] = lerp(w.x, f.x, 0.75); p[1] = lerp(w.y, f.y, 0.75); p[2] = lerp(w.z, f.z, 0.75);
    d[0] = w.x - e.x; d[1] = w.y - e.y; d[2] = w.z - e.z; norm(d);
    a[0] = d[1]; a[1] = -d[0]; a[2] = 0; if (Math.hypot(a[0], a[1]) < 0.1) a[0] = 1; norm(a);
    b[0] = d[1] * a[2] - d[2] * a[1]; b[1] = d[2] * a[0] - d[0] * a[2]; b[2] = d[0] * a[1] - d[1] * a[0];
    if (jumped) A.past.length = 0;
    A.past.unshift([p[0], p[1], p[2]]); if (A.past.length > 11) A.past.pop();
  }
  /** The light round a fist: strips that wind up the forearm and close over the knuckles */
  function fist(A, power, big, T) {
    const { p, d, a, b } = A, n = big ? 9 : 4, R = (big ? 0.072 : 0.056) * size;
    for (let i = 0; i < n; i++) {
      const loop = i % 3 === 2, a0 = i * 2.4 + T * (loop ? -4.2 : 5.5) * (0.8 + (i % 4) * 0.12), turns = loop ? 5.2 : 6.2, back = (big ? 0.30 : 0.17) * size * (0.7 + 0.3 * Math.sin(i * 1.9)), lift = 0.05 + 0.05 * Math.sin(T * 6 + i * 2);
      red.silk((u, o) => {
        const w = a0 + turns * u, r = R * (0.85 + 0.35 * Math.sin(PI * u) + 0.12 * Math.sin(T * 7 + i + u * 6)), c = Math.cos(w) * r, s = Math.sin(w) * r, x = loop ? 0.045 * Math.sin(w * 0.5 + i) : -back + (back + 0.075) * u, up = loop ? lift * u * u * 2 : 0;
        for (let k = 0; k < 3; k++) o[k] = p[k] + d[k] * x + a[k] * c + b[k] * s; o[1] += up;
      }, (u) => (big ? 0.075 : 0.048) * size * (0.35 + Math.sin(PI * u)), power * (0.75 + 0.35 * Math.sin(T * 9 + i * 1.7)), i + (A.s === 'l' ? 0 : 5), { fine: 1.5 });
    }
    red.glow(p[0], p[1], p[2] - 0.05, (big ? 0.24 : 0.14) * size, power * (big ? 0.62 : 0.3));
  }
  /** What a fist leaves behind it */
  function wake(A, power, wide) {
    const h = A.past, n = h.length - 1; if (n < 3) return;
    const len = Math.hypot(h[0][0] - h[n][0], h[0][1] - h[n][1], h[0][2] - h[n][2]); if (len < 0.12) return;
    for (let i = 0; i < (wide > 0.1 ? 6 : 3); i++) {
      const w0 = i * 2.1, off = 0.018 + 0.016 * (i % 3);
      red.silk((u, o) => { const x = (1 - u) * n, k = Math.min(n - 1, Math.floor(x)), q = x - k, a = h[k], b = h[k + 1], r = off * (1.6 - u), w = w0 + u * 4; o[0] = a[0] + (b[0] - a[0]) * q; o[1] = a[1] + (b[1] - a[1]) * q + Math.sin(w) * r; o[2] = a[2] + (b[2] - a[2]) * q + Math.cos(w) * r; }, (u) => wide * (0.25 + 0.75 * u), power * clamp(len * 1.6, 0.3, 1), i + 11, { fine: 2 });
    }
  }
  /** A pillar of silk out of the floor */
  function pillar(x, z, high, k, T, seed) {
    for (let i = 0; i < 7; i++) {
      const a0 = i * 0.9 + seed + T * 3.4 * (i & 1 ? 1 : -0.7), r0 = 0.09 + 0.035 * (i % 3);
      red.silk((u, o) => { const w = a0 + u * 4.4, r = r0 * (1.5 - 0.9 * u) * (0.7 + 0.5 * Math.sin(u * 5 + T * 8 + i)); o[0] = x + Math.cos(w) * r; o[1] = 0.01 + high * u; o[2] = z + Math.sin(w) * r; }, (u) => 0.22 * (1 - 0.7 * u), k * 1.15, i + seed * 3, { fine: 1.8 });
    }
    red.glow(x, 0.25, z - 0.1, 0.65, k * 0.75);
  }
  return { arms, follow, fist, wake, pillar };
}
