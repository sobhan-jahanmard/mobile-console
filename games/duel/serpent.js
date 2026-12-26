// The two serpents on Zahhak's shoulders. Each is a chain of eight links, a head and a jaw in his model (art/zahhak/g4.py), all hanging from
// spine_03. No clip moves them: here they breathe, look at the rival, draw back and strike on the frame the rules hit on, creep along the floor, or wind round an arm, a leg or a body.
// The links may stretch: a serpent that lies on a shoulder reaches as far as a spear for a moment. Only for the eye: sim.js knows nothing of it.
import { clamp, lerp, smooth } from './rig.js';

const LINKS = 8, SIDES = ['l', 'r'];
const V = () => [0, 0, 0];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1e-6; a[0] /= l; a[1] /= l; a[2] /= l; return a; };
const cross = (a, b, o) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o; };

/** fwd, up: where the head looks at rest and where its top is, in the space of spine_03 (g4.py prints them) · gape: how far the jaw is open at rest, degrees */
export function createSerpents(B, N, { fwd, up, gape }) {
  const base = N.spine_03, list = [];
  for (const side of SIDES) {
    const bones = Array.from({ length: LINKS }, (_, i) => N[`snake_${side}_${i + 1}`]).concat(N[`snake_${side}_head`]), jaw = N[`snake_${side}_jaw`];
    if (!base || !jaw || bones.some((b) => !b)) continue;
    const m = side === 'l' ? 1 : -1, at = []; bones.forEach((b, i) => { const p = at[i - 1] || V(); at.push([p[0] + b.position.x, p[1] + b.position.y, p[2] + b.position.z]); });
    const F = unit([fwd[0] * m, fwd[1], fwd[2]]), U = unit([up[0] * m, up[1], up[2]]), X = unit(cross(U, F, V()));
    for (const b of [...bones, jaw]) b.rotationQuaternion = B.Quaternion.Identity();
    const dir = at.slice(0, LINKS).map((p, i) => unit([0, 1, 2].map((k) => at[i + 1][k] - p[k])));
    list.push({ side, m, bones, jaw, at, F, U, X, dir, P: at.map((p) => [...p]), W: at.map(V), q: at.map(() => new B.Quaternion()), f: [...F], open: 0.3, ready: false });
  }
  const inv = new B.Matrix(), v = new B.Vector3(), u3 = new B.Vector3(), back = new B.Quaternion(), rest = new B.Matrix(), now = new B.Matrix(), R = new B.Matrix(), rq = new B.Quaternion();
  let time = 0;
  const local = (p, o) => { v.set(p[0], p[1], p[2]); B.Vector3.TransformCoordinatesToRef(v, inv, u3); o[0] = u3.x; o[1] = u3.y; o[2] = u3.z; return o; };
  const localDir = (x, y, z, o) => { v.set(x, y, z); B.Vector3.TransformNormalToRef(v, inv, u3); o[0] = u3.x; o[1] = u3.y; o[2] = u3.z; return unit(o); };
  const H = V(), D = V(), UP = V(), G = V(), T = V(), A = V(), C1 = V(), C2 = V(), S = V(), E0 = V(), E1 = V(), E2 = V();
  const basis = (x, y, z, m) => B.Matrix.FromValuesToRef(x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, 0, 0, 0, 1, m);

  /** two directions across the line of a coil */
  function screw(cl) { for (let q = 0; q < 3; q++) E0[q] = cl.b[q] - cl.a[q]; unit(E0); E1[0] = E0[1]; E1[1] = -E0[0]; E1[2] = 0; if (Math.hypot(E1[0], E1[1]) < 0.1) E1[0] = 1; unit(E1); cross(E0, E1, E2); unit(E2); }

  /**
   * after the pose of this frame. dt in frames · still: frozen
   * look: { x, y, z } what they watch · acts: { l, r }: { k: 0…1 how far out, to: [x, y, z], coil: { a, b, r, turns, from } wound round the line from a to b, floor: it creeps there along the ground, draw: 0…1 drawn back, open: 0…1 jaw, rear: 0…1 risen, gone: 0…1 melted away into his shoulder } · limp 0…1
   */
  function update({ dt, still, look, acts = {}, limp = 0, f = 1 }) {
    if (!list.length) return;
    const M = base.computeWorldMatrix(true); M.invertToRef(inv);
    if (still) return;
    time += dt / 60;
    localDir(0, 1, 0, UP); localDir(f, 0, 0, G);
    for (const c of list) {
      const a = acts[c.side] || {}, k = clamp(a.k || 0, 0, 1), draw = a.draw || 0, rear = a.rear || 0, ph = c.m > 0 ? 0 : 1.9, tip = c.at[LINKS];
      // where the head wants to be: at rest, breathing; drawn back before a bite; high when it rears
      const target = a.to ? local(a.to, H) : null;
      if (target) {
        // it leaves the shoulder upwards and comes down on what it bites
        const L = Math.hypot(target[0] - c.at[2][0], target[1] - c.at[2][1], target[2] - c.at[2][2]);
        for (let i = 0; i < 3; i++) { C1[i] = c.at[2][i] + UP[i] * Math.min(0.42, 0.18 + L * 0.14) + G[i] * L * 0.10; C2[i] = target[i] - G[i] * L * 0.42 + UP[i] * Math.min(0.30, L * 0.13); }
        // along the ground: down his side first, then flat over the floor
        if (a.floor) for (let i = 0; i < 3; i++) { const h = (target[0] - c.at[2][0]) * UP[0] + (target[1] - c.at[2][1]) * UP[1] + (target[2] - c.at[2][2]) * UP[2]; C1[i] = c.at[2][i] + UP[i] * h * 0.55 + (i === 0 ? c.m * 0.22 : 0) + G[i] * L * 0.06; C2[i] = target[i] - G[i] * L * 0.55 - UP[i] * 0.03 + (i === 0 ? c.m * 0.16 : 0); }
        if (a.coil) screw(a.coil);
      }
      for (let i = 0; i <= LINKS; i++) {
        const t = i / LINKS, w = smooth((i - 0.6) / 3.4), p = T, r = c.at[i];
        const s1 = Math.sin(time * 1.5 + ph - t * 2.6), s2 = Math.sin(time * 0.93 + ph * 2 - t * 1.9), s3 = Math.sin(time * 2.1 + ph * 3 - t * 3.3);
        for (let q = 0; q < 3; q++) p[q] = r[q] + t * t * (UP[q] * (0.022 * s1 + 0.20 * rear - 0.03 * draw) + G[q] * (0.030 * s2 - 0.24 * draw - 0.02 * rear)) + (q === 0 ? c.m * t * t * (0.028 * s3 + 0.05 * rear + 0.03 * draw) : 0);
        if (limp) for (let q = 0; q < 3; q++) p[q] += (-UP[q] * 0.42 * t * t - (q === 0 ? 0 : 0)) * limp;
        if (target && k > 0) {
          let n = null;
          if (a.coil && i > 3) {
            // the last links go round the body like a screw
            const cl = a.coil, e = (i - 4) / (LINKS - 4), an = (cl.from || 0) * c.m + c.m * e * cl.turns * 6.283, co = Math.cos(an) * cl.r, si = Math.sin(an) * cl.r;
            for (let q = 0; q < 3; q++) A[q] = cl.a[q] + (cl.b[q] - cl.a[q]) * e + E1[q] * co + E2[q] * si;
            n = local(A, S);
          } else {
            const u = a.coil ? i / 4 * 0.86 : clamp((i - 2) / (LINKS - 2), 0, 1), g = 1 - u; S[0] = S[1] = S[2] = 0;
            for (let q = 0; q < 3; q++) S[q] = g * g * g * c.at[2][q] + 3 * g * g * u * C1[q] + 3 * g * u * u * C2[q] + u * u * u * target[q] + (q === 0 ? c.m * 0.05 * Math.sin(u * 6.283) * L_(k) : 0);
            n = S;
          }
          for (let q = 0; q < 3; q++) p[q] = lerp(p[q], n[q], k * w);
        }
        // weight: what is further from the shoulder follows later. A strike does not wait
        const o = c.P[i], fast = Math.max(k, draw * 0.5), rate = c.ready ? 1 - Math.pow(lerp(0.30 + 0.42 * t, 0.02, fast), dt) : 1;
        if (c.ready) local(c.W[i], A); else { A[0] = p[0]; A[1] = p[1]; A[2] = p[2]; }
        if (Math.hypot(A[0] - p[0], A[1] - p[1], A[2] - p[2]) > 3.4) { A[0] = p[0]; A[1] = p[1]; A[2] = p[2]; }
        for (let q = 0; q < 3; q++) o[q] = lerp(A[q], p[q], Math.max(rate, 1 - t));
        v.set(o[0], o[1], o[2]); B.Vector3.TransformCoordinatesToRef(v, M, u3);
        const floor = i > 2 ? 0.07 : -9; if (u3.y < floor) { u3.y = floor; A[0] = u3.x; A[1] = u3.y; A[2] = u3.z; local(A, o); }
        c.W[i][0] = u3.x; c.W[i][1] = u3.y; c.W[i][2] = u3.z;
      }
      // where the head looks: along its neck while it flies, at the rival otherwise
      const hp = c.P[LINKS], np = c.P[LINKS - 1]; for (let q = 0; q < 3; q++) D[q] = hp[q] - np[q]; unit(D);
      if (look && !limp) { local([look.x, look.y, look.z], A); for (let q = 0; q < 3; q++) A[q] -= hp[q]; unit(A); const kk = a.coil ? 0.75 : k > 0.02 ? lerp(0.8, 0.35, k) : 0.8; for (let q = 0; q < 3; q++) D[q] = D[q] * (1 - kk) + A[q] * kk + (k > 0.02 && !a.coil ? G[q] * k * 0.6 : 0); unit(D); }
      const turn = c.ready ? 1 - Math.pow(0.78 - 0.5 * k, dt) : 1; for (let q = 0; q < 3; q++) c.f[q] = lerp(c.f[q], D[q], turn); unit(c.f);
      cross(UP, c.f, S); if (Math.hypot(S[0], S[1], S[2]) < 0.05) { S[0] = 1; S[1] = S[2] = 0; } unit(S); cross(c.f, S, H); unit(H);
      basis(c.X, c.U, c.F, rest); basis(S, H, c.f, now); rest.transposeToRef(R); R.multiplyToRef(now, R); B.Quaternion.FromRotationMatrixToRef(R, c.q[LINKS]);
      // every link turns the shortest way; the last ones share the roll of the head
      for (let i = 0; i < LINKS; i++) {
        const d = c.dir[i], p = c.P[i], n = c.P[i + 1], x = n[0] - p[0], y = n[1] - p[1], z = n[2] - p[2], l = Math.hypot(x, y, z) || 1e-6, q = c.q[i];
        q.set((d[1] * z - d[2] * y) / l, (d[2] * x - d[0] * z) / l, (d[0] * y - d[1] * x) / l, 1 + (d[0] * x + d[1] * y + d[2] * z) / l); if (q.length() < 1e-3) q.set(1, 0, 0, 0); q.normalize();
        if (i > LINKS - 3) B.Quaternion.SlerpToRef(q, c.q[LINKS], (i - LINKS + 3) * 0.3, q);
      }
      for (let i = 0; i <= LINKS; i++) {
        const b = c.bones[i], p = c.P[i];
        if (!i) { b.position.set(p[0], p[1], p[2]); b.rotationQuaternion.copyFrom(c.q[0]); continue; }
        const o = c.P[i - 1]; back.copyFrom(c.q[i - 1]).conjugateInPlace(); v.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]); v.rotateByQuaternionToRef(back, b.position); back.multiplyToRef(c.q[i], b.rotationQuaternion);
      }
      c.bones[0].scaling.setAll(Math.max(0.001, 1 - (a.gone || 0)));      // the whole chain hangs from its first link
      const want = a.open ?? (0.22 + 0.10 * Math.max(0, Math.sin(time * 0.7 + ph * 4)));
      c.open = lerp(c.open, limp ? 0.5 : want, c.ready ? 1 - Math.pow(0.45, dt) : 1);
      B.Quaternion.RotationAxisToRef(v.set(c.X[0], c.X[1], c.X[2]), (c.open * 1.15 - 1) * gape * Math.PI / 180, c.jaw.rotationQuaternion);
      c.ready = true;
    }
  }
  const L_ = (k) => 1 - Math.abs(k * 2 - 1);        // the bend that runs through a serpent on its way out
  return {
    update,
    /** world places of the links, for the light that runs along them */
    points: (side) => list.find((c) => c.side === side)?.W,
    reset() { for (const c of list) { c.ready = false; c.bones[0].scaling.setAll(1); } },
  };
}
