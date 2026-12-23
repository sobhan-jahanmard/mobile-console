// Long hair and a beard that swing. The tufts of the model hang on short chains of bones under the head (art/kaveh2/g4.py): each chain
// falls by its own weight, is pulled back to the way it was combed, and lies on the neck, the shoulders and the back.
// Only for the eye: sim.js knows nothing of it.
import { clamp } from './rig.js';

const V = () => [0, 0, 0];

/**
 * N: node name → node of the model
 * chains: [{ bones: [names], stiff: pull towards the combed shape at the root and at the tip (0…1 per frame), fall, damp }]
 * bodies: [[node, node, radius]] capsules the hair cannot enter, in metres
 */
export function createMane(B, N, chains, bodies) {
  const head = N.head, list = [];
  for (const c of chains) {
    const bones = c.bones.map((n) => N[n]);
    if (!head || bones.some((b) => !b)) continue;
    // at rest every bone is turned like the head, so its place adds up
    const at = [V()]; bones.forEach((b, i) => { const p = at[i ? i - 1 : 0]; at[i] = [p[0] + b.position.x, p[1] + b.position.y, p[2] + b.position.z]; });
    const n = bones.length, d = [0, 1, 2].map((k) => at[n - 1][k] - at[n - 2][k]); at.push(at[n - 1].map((x, k) => x + d[k]));
    const len = bones.map((_, i) => Math.hypot(...[0, 1, 2].map((k) => at[i + 1][k] - at[i][k])));
    const dir = len.map((l, i) => [0, 1, 2].map((k) => (at[i + 1][k] - at[i][k]) / l));
    for (const b of bones) b.rotationQuaternion = B.Quaternion.Identity();
    list.push({ ...c, bones, at, len, dir, W: at.map(V), O: at.map(V), L: at.map(V), q: bones.map(() => new B.Quaternion()), room: null });
  }
  const caps = bodies.map(([a, b, r]) => ({ a: N[a], b: N[b], r })).filter((c) => c.a && c.b);
  const inv = new B.Matrix(), v = new B.Vector3(), u = new B.Vector3(), back = new B.Quaternion();
  let ready = false, left = 0, flip = false;
  const world = (p, m, o) => { v.set(p[0], p[1], p[2]); B.Vector3.TransformCoordinatesToRef(v, m, u); o[0] = u.x; o[1] = u.y; o[2] = u.z; };

  // pushes P out of a capsule; returns how far it is from the axis
  function clear(P, a, b, r) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, t = clamp(((P[0] - a.x) * dx + (P[1] - a.y) * dy + (P[2] - a.z) * dz) / (dx * dx + dy * dy + dz * dz + 1e-9), 0, 1);
    const x = P[0] - a.x - dx * t, y = P[1] - a.y - dy * t, z = P[2] - a.z - dz * t, l = Math.hypot(x, y, z) || 1e-6;
    if (l < r) { const k = r / l - 1; P[0] += x * k; P[1] += y * k; P[2] += z * k; }
    return l;
  }
  function step(c, m) {
    const n = c.bones.length, R = c.R ||= V();
    for (let i = 1; i <= n; i++) {
      const P = c.W[i], O = c.O[i], k = c.stiff[0] + (c.stiff[1] - c.stiff[0]) * (i - 1) / Math.max(1, n - 1);
      world(c.at[i], m, R);
      for (let a = 0; a < 3; a++) { const x = P[a], w = clamp((x - O[a]) * c.damp, -0.06, 0.06); P[a] = x + w + (a === 1 ? -9.8 / 3600 * c.fall : 0); P[a] += (R[a] - P[a]) * k; O[a] = x; }
    }
    for (let it = 0; it < 2; it++) {
      for (let i = 1; i <= n; i++) {
        const A = c.W[i - 1], P = c.W[i], x = P[0] - A[0], y = P[1] - A[1], z = P[2] - A[2], f = c.len[i - 1] / (Math.hypot(x, y, z) || 1e-6);
        P[0] = A[0] + x * f; P[1] = A[1] + y * f; P[2] = A[2] + z * f;
      }
      for (let i = 1; i <= n; i++) caps.forEach((q, j) => clear(c.W[i], q.a.getAbsolutePosition(), q.b.getAbsolutePosition(), c.room[i][j]));
    }
  }
  return {
    /** after the pose of this frame is set. dt in seconds; still: the body is frozen, the hair keeps its shape */
    update(dt, still) {
      if (!list.length) return;
      const m = head.computeWorldMatrix(true); m.invertToRef(inv);
      for (const q of caps) { q.a.computeWorldMatrix(true); q.b.computeWorldMatrix(true); }
      left = still ? 0 : Math.min(left + dt, 4 / 60);
      const n = Math.floor(left * 60 + 0.2), mirrored = m.determinant() < 0; left -= n / 60;
      for (const c of list) {
        world(c.at[0], m, c.R ||= V());
        const far = Math.hypot(c.R[0] - c.W[0][0], c.R[1] - c.W[0][1], c.R[2] - c.W[0][2]) > 0.45;
        if (!ready || far || mirrored !== flip) c.at.forEach((p, i) => { const from = ready && mirrored !== flip && !far ? c.L[i] : p; world(from, m, c.W[i]); for (let a = 0; a < 3; a++) c.O[i][a] = c.W[i][a]; });
        // combed like this it already lies on him: a body may not push further than that
        if (!c.room) { const P = V(); c.room = c.at.map((p) => caps.map((q) => { world(p, m, P); return Math.min(q.r, clear(P, q.a.getAbsolutePosition(), q.b.getAbsolutePosition(), 0) - 0.004); })); }
        const from = [...c.W[0]], to = [...c.R];
        for (let s = 1; s <= n; s++) { for (let a = 0; a < 3; a++) c.W[0][a] = from[a] + (to[a] - from[a]) * s / n; step(c, m); }
        if (!n && !still) for (let a = 0; a < 3; a++) c.W[0][a] = to[a];
        if (!still) c.W.forEach((p, i) => world(p, inv, c.L[i]));
        c.L[0] = [...c.at[0]];
        // each bone turns the shortest way from where it points at rest to where the hair is now
        for (let i = 0; i < c.bones.length; i++) {
          const a = c.L[i], p = c.L[i + 1], d = c.dir[i], x = p[0] - a[0], y = p[1] - a[1], z = p[2] - a[2], l = Math.hypot(x, y, z) || 1e-6, q = c.q[i];
          q.set((d[1] * z - d[2] * y) / l, (d[2] * x - d[0] * z) / l, (d[0] * y - d[1] * x) / l, 1 + (d[0] * x + d[1] * y + d[2] * z) / l);
          if (q.length() < 1e-3) q.set(1, 0, 0, 0); q.normalize();
          if (i) { back.copyFrom(c.q[i - 1]).conjugateInPlace(); back.multiplyToRef(q, c.bones[i].rotationQuaternion); } else c.bones[0].rotationQuaternion.copyFrom(q);
        }
      }
      flip = mirrored; ready = true;
    },
    reset() { ready = false; left = 0; for (const c of list) c.L = c.at.map((p) => [...p]); },
  };
}
