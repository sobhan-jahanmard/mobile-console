// The joints of a player and the mathematics to pose him. No graphics here: moves.js decides what he does, players.js draws him.
// name: [parent, x, y, z] in metres, standing with the arms a little away from the body, facing +z, his right hand at +x.
// scripts/football-body.py reads this table and builds the body around it.
export const JOINTS = {
  "hips": [-1, 0, 0.965, 0], "spine": [0, 0, 1.075, -0.005], "chest": [1, 0, 1.235, -0.012], "neck": [2, 0, 1.485, -0.022], "head": [3, 0, 1.590, -0.006],
  "clavL": [2, -0.030, 1.455, -0.010], "armL": [5, -0.178, 1.448, -0.016], "foreL": [6, -0.354, 1.224, -0.022], "handL": [7, -0.505, 1.024, 0.012],
  "clavR": [2, 0.030, 1.455, -0.010], "armR": [9, 0.178, 1.448, -0.016], "foreR": [10, 0.354, 1.224, -0.022], "handR": [11, 0.505, 1.024, 0.012],
  "thighL": [0, -0.092, 0.930, 0], "shinL": [13, -0.100, 0.510, 0.004], "footL": [14, -0.106, 0.088, -0.022], "toeL": [15, -0.112, 0.028, 0.100],
  "thighR": [0, 0.092, 0.930, 0], "shinR": [17, 0.100, 0.510, 0.004], "footR": [18, 0.106, 0.088, -0.022], "toeR": [19, 0.112, 0.028, 0.100]
};
export const BONES = Object.keys(JOINTS);

// ---------- Small mathematics. Vectors are [x, y, z], turns are nine numbers: where x, y and z go ----------
const { hypot, sin, cos, sqrt, max, min } = Math;
const J = BONES.map(k => JOINTS[k].slice(1)), PARENT = BONES.map(k => JOINTS[k][0]), id = k => BONES.indexOf(k);
const sub = (a, b, o) => { o[0] = a[0] - b[0]; o[1] = a[1] - b[1]; o[2] = a[2] - b[2]; return o; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b, o) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o; };
const unit = v => { const l = hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; };
const mul = (a, b, o) => { for (let i = 0; i < 9; i += 3) { const x = b[i], y = b[i + 1], z = b[i + 2]; T9[i] = a[0] * x + a[3] * y + a[6] * z; T9[i + 1] = a[1] * x + a[4] * y + a[7] * z; T9[i + 2] = a[2] * x + a[5] * y + a[8] * z; } for (let i = 0; i < 9; i++) o[i] = T9[i]; return o; };
const T9 = new Float64Array(9), M9 = () => new Float64Array(9), V3 = () => new Float64Array(3);
const go = (r, v, p, o) => { const x = v[0], y = v[1], z = v[2]; o[0] = p[0] + r[0] * x + r[3] * y + r[6] * z; o[1] = p[1] + r[1] * x + r[4] * y + r[7] * z; o[2] = p[2] + r[2] * x + r[5] * y + r[8] * z; return o; };
/** yaw: to the right, pitch: forwards, roll: to the right */
export function euler(yaw, pitch, roll, o) {
  const a = cos(yaw), b = sin(yaw), c = cos(pitch), d = sin(pitch), e = cos(roll), f = sin(roll);
  // yaw * pitch * roll
  o[0] = a * e - b * d * f; o[1] = -c * f; o[2] = -b * e - a * d * f; o[3] = a * f + b * d * e; o[4] = c * e; o[5] = -b * f + a * d * e; o[6] = b * c; o[7] = -d; o[8] = a * c;
  return o;
}
/** A turn from the way a limb points and the hinge it bends around */
function frame(dir, hinge, o) { const k = dot(hinge, dir); o[0] = hinge[0] - dir[0] * k; o[1] = hinge[1] - dir[1] * k; o[2] = hinge[2] - dir[2] * k; const l = hypot(o[0], o[1], o[2]) || 1; o[0] /= l; o[1] /= l; o[2] /= l; o[3] = -dir[0]; o[4] = -dir[1]; o[5] = -dir[2]; o[6] = o[1] * o[5] - o[2] * o[4]; o[7] = o[2] * o[3] - o[0] * o[5]; o[8] = o[0] * o[4] - o[1] * o[3]; return o; }
const flip = m => Float64Array.from([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);

const len = (a, b) => hypot(J[a][0] - J[b][0], J[a][1] - J[b][1], J[a][2] - J[b][2]), diff = (a, b) => unit([J[a][0] - J[b][0], J[a][1] - J[b][1], J[a][2] - J[b][2]]);
const off = BONES.map((k, i) => PARENT[i] < 0 ? [0, 0, 0] : [0, 1, 2].map(n => J[i][n] - J[PARENT[i]][n]));
const LEG = ['L', 'R'].map((s, k) => { const t = id('thigh' + s), n = id('shin' + s), f = id('foot' + s), e = id('toe' + s); return { t, n, f, e, a: len(t, n), b: len(n, f), bt: flip(frame(diff(n, t), [1, 0, 0], M9())), bn: flip(frame(diff(f, n), [1, 0, 0], M9())), ankle: [0, 1, 2].map(i => J[f][i] - J[e][i]), side: k ? 1 : -1 }; });
const ARM = ['L', 'R'].map((s, k) => { const c = id('clav' + s), t = id('arm' + s), n = id('fore' + s), h = id('hand' + s), side = k ? 1 : -1, d = diff(n, t), hinge = unit([-d[1], d[0] * 1, 0]); if (hinge[0] < 0) hinge.forEach((v, i) => { hinge[i] = -v; }); return { c, t, n, h, side, a: len(t, n), b: len(n, h), bt: flip(frame(d, hinge, M9())), bn: flip(frame(diff(h, n), hinge, M9())) }; });
export const LEG_MAX = LEG[0].a + LEG[0].b - 0.004, HIP = J[0][1], FOOT = J[LEG[0].e][1], ANKLE = LEG[0].ankle;

const R = { hips: M9(), spine: M9(), chest: M9(), neck: M9(), head: M9(), a: M9(), b: M9(), c: M9(), world: M9() }, P = BONES.map(V3), Q = BONES.map(M9);
const v1 = V3(), v2 = V3(), v3 = V3(), v4 = V3(), v5 = V3(), v6 = V3();
export const joint = i => P[i], turnOf = i => Q[i], INDEX = Object.fromEntries(BONES.map((k, i) => [k, i]));

/** Middle joint of a limb of two bones from h to t: bends towards pole. Moves t when it is too far away */
function bend(h, t, a, b, pole, mid) {
  sub(t, h, v1); let d = hypot(v1[0], v1[1], v1[2]) || 1e-6; const most = a + b - 0.002, least = Math.abs(a - b) + 0.05;
  if (d > most || d < least) { const k = (d > most ? most : least) / d; for (let i = 0; i < 3; i++) t[i] = h[i] + v1[i] * k; sub(t, h, v1); d = hypot(v1[0], v1[1], v1[2]); }
  const k = (a * a - b * b + d * d) / (2 * d), e = sqrt(max(0, a * a - k * k)); for (let i = 0; i < 3; i++) v1[i] /= d;
  const p = dot(pole, v1); for (let i = 0; i < 3; i++) v2[i] = pole[i] - v1[i] * p; unit(v2);
  for (let i = 0; i < 3; i++) mid[i] = h[i] + v1[i] * k + v2[i] * e;
  return d;
}

/**
 * Everything a pose needs, in the man's own space (he stands at 0, faces +z, his right is +x):
 * o: {px py pz: hips, ry rx rz: their turn, sx sy sz: back, look: [yaw, pitch] against the chest, arms: [{f o e t up, w, at: [x, y, z]}, ...],
 *     feet: [{x y z p w: ball of the foot, pitch, yaw, flat, knee: outwards}, ...]}. Writes three rows for every bone into data from `row`.
 */
export function solve(o, root, data, row) {
  const hips = P[0]; hips[0] = o.px; hips[1] = o.py; hips[2] = o.pz; euler(o.ry, o.rx, o.rz, R.hips);
  Q[0].set(R.hips);
  euler(o.sy * 0.45, o.sx * 0.5, o.sz * 0.5, R.a); go(Q[0], off[1], hips, P[1]); mul(Q[0], R.a, Q[1]);
  euler(o.sy * 0.55, o.sx * 0.5, o.sz * 0.5, R.a); go(Q[1], off[2], P[1], P[2]); mul(Q[1], R.a, Q[2]);
  euler(o.look[0] * 0.42, o.look[1] * 0.45, 0, R.a); go(Q[2], off[3], P[2], P[3]); mul(Q[2], R.a, Q[3]);
  euler(o.look[0] * 0.58, o.look[1] * 0.55, o.look[2] || 0, R.a); go(Q[3], off[4], P[3], P[4]); mul(Q[3], R.a, Q[4]);
  for (let k = 0; k < 2; k++) {
    // Arms: from angles, then as far as wanted towards a place for the hand
    const L = ARM[k], a = o.arms[k], s = L.side, up = max(0, Math.abs(a.f) - 1.2) * 0.22 + max(0, a.o - 1) * 0.22 + (a.up || 0);
    euler(0, 0, -s * up, R.a); go(Q[2], off[L.c], P[2], P[L.c]); mul(Q[2], R.a, Q[L.c]); go(Q[L.c], off[L.t], P[L.c], P[L.t]);
    const so = sin(a.o), co = cos(a.o), sf = sin(a.f), cf = cos(a.f);
    v3[0] = s * so; v3[1] = -co * cf; v3[2] = co * sf;                                                                 // where the upper arm points
    v4[0] = co; v4[1] = s * so * cf; v4[2] = -s * so * sf;                                                             // its hinge
    cross(v3, v4, v5); const ct = cos(a.t), st = sin(a.t) * s; for (let i = 0; i < 3; i++) { v6[i] = v4[i] * ct + v5[i] * st; }  // twisted inwards
    cross(v3, v6, v5); const ce = cos(a.e), se = sin(a.e); for (let i = 0; i < 3; i++) v4[i] = v3[i] * ce + v5[i] * se;          // the forearm
    const S = P[L.t], E = P[L.n], H = P[L.h]; v5[0] = v3[0] * L.a; v5[1] = v3[1] * L.a; v5[2] = v3[2] * L.a; go(Q[2], v5, S, E); v5[0] = v4[0] * L.b; v5[1] = v4[1] * L.b; v5[2] = v4[2] * L.b; go(Q[2], v5, E, H);
    go(Q[2], v6, ZERO, v6);
    if (a.w > 0.01) {
      ik[0] = a.at[0]; ik[1] = a.at[1]; ik[2] = a.at[2]; pole[0] = s * 0.75; pole[1] = -0.6; pole[2] = -0.45; go(Q[2], pole, ZERO, pole); bend(S, ik, L.a, L.b, pole, mid);
      for (let i = 0; i < 3; i++) { E[i] += (mid[i] - E[i]) * a.w; H[i] += (ik[i] - H[i]) * a.w; }
      sub(E, S, v3); unit(v3); for (let i = 0; i < 3; i++) E[i] = S[i] + v3[i] * L.a; sub(H, E, v4); unit(v4); for (let i = 0; i < 3; i++) H[i] = E[i] + v4[i] * L.b;
      const d = dot(v3, v4); for (let i = 0; i < 3; i++) v5[i] = v4[i] - v3[i] * d; const far = hypot(v5[0], v5[1], v5[2]); if (far > 0.05) { cross(v5, v3, v1); unit(v1); const q = min(1, far * 3) * a.w; for (let i = 0; i < 3; i++) v6[i] += (v1[i] - v6[i]) * q; unit(v6); }
    } else { sub(E, S, v3); unit(v3); sub(H, E, v4); unit(v4); }
    mul(frame(v3, v6, R.a), L.bt, Q[L.t]); mul(frame(v4, v6, R.a), L.bn, Q[L.n]); Q[L.h].set(Q[L.n]);
  }
  for (let k = 0; k < 2; k++) {
    const L = LEG[k], f = o.feet[k], H = go(Q[0], off[L.t], hips, P[L.t]), F = P[L.f];
    euler(f.w, f.p, 0, Q[L.f]); v5[0] = f.x; v5[1] = f.y; v5[2] = f.z; go(Q[L.f], L.ankle, v5, F);
    // The knee points between the way of the hips and the way of the foot
    const yaw = o.ry * 0.5 + f.w * 0.5 + L.side * (0.10 + (f.knee || 0)); pole[0] = sin(yaw); pole[1] = 0; pole[2] = cos(yaw); pole[0] = pole[0] * 0.5 + R.hips[6] * 0.5 + R.hips[0] * L.side * (f.knee || 0) * 0.6; pole[1] = R.hips[7] * 0.5 + R.hips[1] * L.side * (f.knee || 0) * 0.6 + 0.12; pole[2] = pole[2] * 0.5 + R.hips[8] * 0.5 + R.hips[2] * L.side * (f.knee || 0) * 0.6;
    bend(H, F, L.a, L.b, pole, P[L.n]);
    sub(P[L.n], H, v3); unit(v3); sub(F, P[L.n], v4); unit(v4); cross(v2, v1, v6); unit(v6);
    mul(frame(v3, v6, R.a), L.bt, Q[L.t]); mul(frame(v4, v6, R.a), L.bn, Q[L.n]);
    go(Q[L.f], [-L.ankle[0], -L.ankle[1], -L.ankle[2]], F, P[L.e]); euler(f.w, f.p * (1 - (f.flat || 0)), 0, Q[L.e]);
  }
  // Into the world: turned, moved and as tall as he is
  const { x, z, f, tall, y = 0 } = root, W = R.world; W[0] = sin(f); W[1] = 0; W[2] = -cos(f); W[3] = 0; W[4] = 1; W[5] = 0; W[6] = cos(f); W[7] = 0; W[8] = sin(f);
  for (let i = 0; i < BONES.length; i++) {
    const q = mul(W, Q[i], R.a), p = P[i], j = J[i], k = row + i * 12;
    const ox = p[0] - Q[i][0] * j[0] - Q[i][3] * j[1] - Q[i][6] * j[2], oy = p[1] - Q[i][1] * j[0] - Q[i][4] * j[1] - Q[i][7] * j[2], oz = p[2] - Q[i][2] * j[0] - Q[i][5] * j[1] - Q[i][8] * j[2];
    data[k] = q[0] * tall; data[k + 1] = q[3] * tall; data[k + 2] = q[6] * tall; data[k + 3] = (W[0] * ox + W[6] * oz) * tall + x;
    data[k + 4] = q[1] * tall; data[k + 5] = q[4] * tall; data[k + 6] = q[7] * tall; data[k + 7] = oy * tall + y;
    data[k + 8] = q[2] * tall; data[k + 9] = q[5] * tall; data[k + 10] = q[8] * tall; data[k + 11] = (W[2] * ox + W[8] * oz) * tall + z;
  }
}
const ZERO = [0, 0, 0], ik = V3(), pole = V3(), mid = V3();
/** How far the ankle is from its hip for a foot like this */
export function stretch(o, k, f) {
  const L = LEG[k]; euler(o.ry, o.rx, o.rz, R.b); go(R.b, off[L.t], [o.px, o.py, o.pz], v3); euler(f.w, f.p, 0, R.c); go(R.c, L.ankle, [f.x, f.y, f.z], v4); return hypot(v3[0] - v4[0], v3[1] - v4[1], v3[2] - v4[2]);
}
/** A direction in the man's space as the chest sees it: [yaw, pitch] */
export function seen(o, x, y, z, out) {
  euler(o.ry, o.rx, o.rz, R.b); euler(o.sy, o.sx, o.sz, R.c); mul(R.b, R.c, R.c); const m = R.c, a = m[0] * x + m[1] * y + m[2] * z, b = m[3] * x + m[4] * y + m[5] * z, c = m[6] * x + m[7] * y + m[8] * z;
  out[0] = Math.atan2(a, c); out[1] = Math.atan2(-b, hypot(a, c)); return out;
}
