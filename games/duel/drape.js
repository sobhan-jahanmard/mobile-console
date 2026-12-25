// The cloths that hang from the belt (front and back). Each is a chain of four bones that already exist in the skeleton
// (skirt_f_01…04, skirt_b_01…04): it falls by its own weight, swings after the hips, and lies over the thighs.
// Everything runs in the fighter's own mirrored space, so left and right need no special case. Only for the eye: sim.js knows nothing of it.
const TIP = 0.21, R_THIGH = 0.094, R_CALF = 0.066;
const LAID = 0.1;      // how far a cloth can stand off a body that lies under it, in radians
const V = () => [0, 0, 0];

/** N: node name → node of the model · wide: half the width of the cloth that has to clear a leg, { f, b } in metres; thigh: how thick his thigh is with the trousers on;
 *  lift: how far a heavy cloth can fly up from hanging straight, in radians (a leg can still push it higher) */
export function createDrape(B, N, wide = {}) {
  const chains = [];
  for (const [side, sign] of [['f', 1], ['b', -1]]) {
    const bones = [1, 2, 3, 4].map((i) => N[`skirt_${side}_0${i}`]);
    if (bones.some((b) => !b)) continue;
    // rest pose in the space of the pelvis: where every bone starts, where it points, how it is turned
    const at = [], rot = [], m = B.Matrix.Identity();
    for (const b of bones) {
      const L = B.Matrix.Compose(b.scaling, b.rotationQuaternion || B.Quaternion.FromEulerVector(b.rotation), b.position);
      L.multiplyToRef(m, m);
      const q = new B.Quaternion(), p = new B.Vector3(); m.decompose(undefined, q, p); at.push([p.x, p.y, p.z]); rot.push(q);
    }
    const d = [0, 1, 2].map((k) => at[3][k] - at[2][k]), l = Math.hypot(...d); at.push(at[3].map((x, k) => x + d[k] / l * TIP));
    const len = [0, 1, 2, 3].map((i) => Math.hypot(...[0, 1, 2].map((k) => at[i + 1][k] - at[i][k])));
    const dir = len.map((n, i) => [0, 1, 2].map((k) => (at[i + 1][k] - at[i][k]) / n));
    chains.push({ bones, at, rot, len, dir, sign, wide: wide[side] ?? 0.07, P: at.map((a) => [...a]), W: at.map(V), O: at.map(V), q: rot.map(() => new B.Quaternion()) });
  }
  const lift = wide.lift ?? 4, pel = N.pelvis, legs = ['l', 'r'].map((s) => [N['thigh_' + s], N['calf_' + s], N['foot_' + s]]);
  const inv = new B.Matrix(), v = new B.Vector3(), u = new B.Vector3(), down = V(), caps = [0, 1, 2, 3].map((i) => ({ a: V(), b: V(), r: i % 2 ? R_CALF : wide.thigh ?? R_THIGH }));
  const bend = new B.Quaternion(), back = new B.Quaternion();
  let ready = false, left = 0;
  const local = (p, o) => { B.Vector3.TransformCoordinatesToRef(p, inv, u); o[0] = u.x; o[1] = u.y; o[2] = u.z; };

  // Is a point of the cloth inside a leg, or behind it? The cloth is as wide as `w`: seen from the side, a leg next to it
  // still carries it, only less and less towards its edge.
  function covered(x, y, z, sign, w) {
    if (z * sign < 0.05) return true;                                     // never through the hips
    for (const c of caps) {
      const ay = c.a[1], az = c.a[2], dy = c.b[1] - ay, dz = c.b[2] - az, L = dy * dy + dz * dz + 1e-9;
      const t0 = ((y - ay) * dy + (z - az) * dz) / L, t = t0 < 0 ? 0 : t0 > 1 ? 1 : t0;
      const off = Math.max(0, Math.abs(x - c.a[0] - (c.b[0] - c.a[0]) * t) - w) / c.r;
      if (off >= 1) continue;
      const r = c.r * Math.sqrt(1 - off * off) + 0.014, ey = y - ay - dy * t, ez = z - az - dz * t;
      if (ey * ey + ez * ez < r * r) return true;
      if (t === t0) { const side = (ey * dz - ez * dy) / Math.sqrt(L) * sign; if (side < 0 && side > -0.45) return true; }
    }
    return false;
  }
  // A piece of the chain that would lie in a leg swings up, away from the body, until it is free. In 4 degree steps, then finer.
  function swing(p, a, len, sign, w, lift) {
    const y0 = p[1] - a[1], z0 = (p[2] - a[2]) * sign, x = p[0];
    let t = Math.atan2(z0, -y0); if (t < -1.6) t = -1.6; else if (t > lift) t = lift;
    const flat = Math.sqrt(Math.max(1e-6, len * len - (x - a[0]) ** 2)), at = (q) => covered(x, a[1] - Math.cos(q) * flat, a[2] + Math.sin(q) * flat * sign, sign, w);
    if (at(t)) {
      let hi = t; while (hi < 2.6 && at(hi)) hi += 0.07;
      let lo = hi - 0.07; for (let i = 0; i < 4; i++) { const mid = (lo + hi) / 2; if (at(mid)) lo = mid; else hi = mid; }
      t = hi;
    }
    p[1] = a[1] - Math.cos(t) * flat; p[2] = a[2] + Math.sin(t) * flat * sign;
  }

  function step(c, m, k) {
    const g = -9.8 / 3600;
    for (let i = 1; i < 5; i++) {
      const P = c.W[i], O = c.O[i], damp = 0.93 - 0.02 * i;
      for (let a = 0; a < 3; a++) { const x = P[a]; P[a] = x + (x - O[a]) * damp + (a === 1 ? g : 0); O[a] = x; }
    }
    v.set(...c.at[0]); B.Vector3.TransformCoordinatesToRef(v, m, u);
    for (let a = 0, w = [u.x, u.y, u.z]; a < 3; a++) c.W[0][a] += (w[a] - c.W[0][a]) * k;
    for (let it = 0; it < 4; it++) for (let i = 1; i < 5; i++) {
      const A = c.W[i - 1], P = c.W[i], dx = P[0] - A[0], dy = P[1] - A[1], dz = P[2] - A[2], d = Math.hypot(dx, dy, dz) || 1e-6, f = c.len[i - 1] / d;
      P[0] = A[0] + dx * f; P[1] = A[1] + dy * f; P[2] = A[2] + dz * f;
    }
  }

  return {
    /** after the pose of this frame is set. dt in seconds; still: the body is frozen, the cloth keeps its shape */
    update(dt, still) {
      if (!chains.length) return;
      const m = pel.computeWorldMatrix(true); m.invertToRef(inv);
      legs.forEach(([t, k, f], i) => {
        for (const n of [t, k, f]) n.computeWorldMatrix(true);
        local(t.getAbsolutePosition(), caps[i * 2].a); local(k.getAbsolutePosition(), caps[i * 2].b); local(f.getAbsolutePosition(), caps[i * 2 + 1].b);
        for (let a = 0; a < 3; a++) caps[i * 2 + 1].a[a] = caps[i * 2].b[a];
      });
      if (!still) left = Math.min(left + dt, 4 / 60);
      const n = still ? 0 : Math.floor(left * 60 + 0.2); left -= n / 60;
      for (const c of chains) {
        // Thrown on the face (or the back), the body falls faster than its cloth, which would stand up from it like a cone:
        // the more this side of the body looks up, the closer the cloth lies on it
        const e = m.m, up = e[9] * c.sign / (Math.hypot(e[8], e[9], e[10]) || 1), flat = Math.max(0, Math.min(1, (up - 0.25) / 0.4)), top = lift + (Math.min(lift, LAID) - lift) * flat;
        // a jump to another place or a turn to the other side: the cloth keeps its shape on the body and goes on from there
        v.set(...c.at[0]); B.Vector3.TransformCoordinatesToRef(v, m, u);
        if (!ready || Math.hypot(u.x - c.W[0][0], u.y - c.W[0][1], u.z - c.W[0][2]) > 0.45 || (m.determinant() < 0) !== c.flip) {
          for (let i = 0; i < 5; i++) { v.set(...c.P[i]); B.Vector3.TransformCoordinatesToRef(v, m, u); c.W[i][0] = c.O[i][0] = u.x; c.W[i][1] = c.O[i][1] = u.y; c.W[i][2] = c.O[i][2] = u.z; }
          c.flip = m.determinant() < 0;
        }
        for (let s = 1; s <= Math.max(1, n); s++) {
          if (n) step(c, m, 1 / (n - s + 1));
          for (let i = 1; i < 5; i++) { v.set(...c.W[i]); local(v, c.P[i]); }
          if (!n && !still) continue;
          for (let i = 1; i < 5; i++) {
            const p = c.P[i]; p[0] = Math.max(-0.05, Math.min(0.05, p[0]));
            swing(p, c.P[i - 1], c.len[i - 1], c.sign, c.wide, top);
          }
          if (n) for (let i = 1; i < 5; i++) {          // a push moves the cloth, it does not throw it
            const W = c.W[i], O = c.O[i]; v.set(...c.P[i]); B.Vector3.TransformCoordinatesToRef(v, m, u);
            O[0] += (u.x - W[0]) * 0.85; O[1] += (u.y - W[1]) * 0.85; O[2] += (u.z - W[2]) * 0.85; W[0] = u.x; W[1] = u.y; W[2] = u.z;
          }
        }
        // the bones turn the shortest way from where they point at rest to where the cloth hangs now
        for (let i = 0; i < 4; i++) {
          const a = c.P[i], p = c.P[i + 1], d = c.dir[i], l = 1 / (c.len[i] || 1), x = (p[0] - a[0]) * l, y = (p[1] - a[1]) * l, z = (p[2] - a[2]) * l;
          bend.set(d[1] * z - d[2] * y, d[2] * x - d[0] * z, d[0] * y - d[1] * x, 1 + d[0] * x + d[1] * y + d[2] * z); bend.normalize();
          bend.multiplyToRef(c.rot[i], c.q[i]);
          const to = c.bones[i].rotationQuaternion || (c.bones[i].rotationQuaternion = new B.Quaternion());
          if (i) { back.copyFrom(c.q[i - 1]).conjugateInPlace(); back.multiplyToRef(c.q[i], to); } else to.copyFrom(c.q[0]);
        }
      }
      ready = true;
    },
    reset() { ready = false; left = 0; for (const c of chains) c.P = c.at.map((a) => [...a]); },
  };
}
