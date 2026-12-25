// Ember's chain. It lies wound round his right forearm in every pose; for a throw it comes loose from the wrist, flies, winds itself
// round the other fighter, is hauled in tight and runs back onto the arm. Nothing of it is in the model: the links are instances of
// one mesh, laid along a curve every frame. The path on the forearm was measured on his iron sleeve guard (azar.glb),
// in the space of the bone lowerarm_r, whose y runs from the elbow to the wrist.
import { clamp, lerp, smooth } from './rig.js';

const PI = Math.PI, MAX = 190;                       // most links drawn at once
const COIL = { y0: 0.1000, y1: 0.2250, turns: 2.75, len: 1.0999, r: [0.0793, 0.0760, 0.0675, 0.0575, 0.0649, 0.0751, 0.0765, 0.0689, 0.0687, 0.0708, 0.0656, 0.0553, 0.0512, 0.0608, 0.0690, 0.0677, 0.0559, 0.0561, 0.0599, 0.0583, 0.0495, 0.0469, 0.0514, 0.0573, 0.0522] };
const GAP = 0.062, HANG = 0.075, AIM = 1.24;         // from link to link · how far the end hangs under the wrist · height it flies at (m)
const SEG = 44, WRAP = 30;                           // points of the curve: the free part, the turns round the other fighter

// round wire along a path; radius may change on the way
function tube(path, radius, sides, closed, out) {
  const n = path.length, base = out.p.length / 3;
  for (let i = 0; i < n; i++) {
    const a = path[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const sx = (b[1] - a[1]) / l, sy = -(b[0] - a[0]) / l, r = typeof radius === 'number' ? radius : radius(i / (n - 1));
    for (let k = 0; k < sides; k++) {
      const c = Math.cos(k / sides * 2 * PI), s = Math.sin(k / sides * 2 * PI);
      out.p.push(path[i][0] + sx * c * r, path[i][1] + sy * c * r, s * r); out.n.push(sx * c, sy * c, s);
    }
  }
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < sides; k++) {
    const a = base + i * sides + k, b = base + i * sides + (k + 1) % sides, c = base + ((i + 1) % n) * sides + k, d = base + ((i + 1) % n) * sides + (k + 1) % sides;
    out.i.push(a, b, c, b, d, c);
  }
}
function mesh(B, scene, name, o, mat) {
  const m = new B.Mesh(name, scene), d = new B.VertexData();
  d.positions = o.p; d.normals = o.n; d.indices = o.i; d.applyToMesh(m);
  m.material = mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; m.isVisible = false;
  return m;
}

export function createChain(B, scene, N) {
  const mat = new B.PBRMaterial('emberChain', scene);
  mat.albedoColor = new B.Color3(0.16, 0.095, 0.075); mat.metallic = 0.85; mat.roughness = 0.42; mat.backFaceCulling = false; mat.maxSimultaneousLights = 4; mat.environmentIntensity = 1.3;
  // a long link, x along the chain
  const L = { p: [], n: [], i: [] }, oval = [];
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * 2 * PI; oval.push([Math.sign(Math.cos(a)) * 0.0215 + 0.0165 * Math.cos(a), 0.0165 * Math.sin(a)]); }
  tube(oval, 0.0064, 6, true, L);
  // the end: the sun of his chest as a ring, its rays bent into hooks
  const E = { p: [], n: [], i: [] }, ring = [];
  for (let i = 0; i < 20; i++) ring.push([0.05 + 0.04 * Math.cos(i / 20 * 2 * PI), 0.04 * Math.sin(i / 20 * 2 * PI)]);
  tube(ring, 0.0095, 6, true, E);
  for (let k = 0; k < 7; k++) {
    const a = (k - 3) * 0.72, ray = [];
    for (let j = 0; j <= 5; j++) { const u = j / 5, r = 0.044 + 0.046 * u, b = a + 0.62 * u * u; ray.push([0.05 + r * Math.cos(b), r * Math.sin(b)]); }
    tube(ray, (u) => 0.0088 * (1 - u) + 0.0008, 5, false, E);
  }
  const link = mesh(B, scene, 'emberLink', L, mat), end = mesh(B, scene, 'emberChainEnd', E, mat);
  const M = new Float32Array(MAX * 16), EM = new B.Matrix();
  link.thinInstanceSetBuffer('matrix', M, 16, false); link.thinInstanceCount = 0;
  end.rotationQuaternion = null; end.freezeWorldMatrix(EM);

  const X = new Float32Array(SEG + WRAP + 2), Y = new Float32Array(SEG + WRAP + 2), Z = new Float32Array(SEG + WRAP + 2), S = new Float32Array(SEG + WRAP + 2);
  const v = new B.Vector3(), o = new B.Vector3(), tip = { x: 0, y: 0, z: 0 }, was = { x: 0, y: 0, z: 0 };
  const A = [0, 0, 0], C = [0, 0, 0], D = [0, 0, 0];
  let loose = 0, hot = 0, count = 0, mode = '', hung = false, tipX = 1, tipY = 0, tipZ = 0, bone = null;
  const world = (x, y, z, out) => { v.set(x, y, z); B.Vector3.TransformCoordinatesToRef(v, bone, o); out[0] = o.x; out[1] = o.y; out[2] = o.z; };
  // a point of the coil, 0 at the elbow and 1 at the wrist; `lift` moves it off the leather
  function coil(u, lift, out) {
    const q = clamp(u, 0, 1) * (COIL.r.length - 1), i = Math.min(COIL.r.length - 2, q | 0), r = lerp(COIL.r[i], COIL.r[i + 1], q - i) + lift, a = u * COIL.turns * 2 * PI;
    world(Math.cos(a) * r, lerp(COIL.y0, COIL.y1, u), Math.sin(a) * r, out);
  }
  // one link: centre, direction of the chain, a normal it may turn to
  function put(px, py, pz, dx, dy, dz, nx, ny, nz, s, w) {
    if (count >= MAX) return;
    let l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    let k = nx * dx + ny * dy + nz * dz; nx -= dx * k; ny -= dy * k; nz -= dz * k; l = Math.hypot(nx, ny, nz);
    if (l < 1e-4) { nx = -dy; ny = dx; nz = 0; l = Math.hypot(nx, ny) || 1; } nx /= l; ny /= l; nz /= l;
    const i = count++ * 16, bx = ny * dz - nz * dy, by = nz * dx - nx * dz, bz = nx * dy - ny * dx;
    M[i] = dx * s; M[i + 1] = dy * s; M[i + 2] = dz * s; M[i + 3] = 0;
    M[i + 4] = bx * s * w; M[i + 5] = by * s * w; M[i + 6] = bz * s * w; M[i + 7] = 0;
    M[i + 8] = nx * s * w; M[i + 9] = ny * s * w; M[i + 10] = nz * s * w; M[i + 11] = 0;
    M[i + 12] = px; M[i + 13] = py; M[i + 14] = pz; M[i + 15] = 1;
  }

  const api = {
    meshes: [link, end], tip, count: () => count, at: (i) => { const k = clamp(i | 0, 0, count - 1) * 16; return [M[k + 12], M[k + 13], M[k + 14]]; },
    get loose() { return loose; },
    /**
     * what: null, or { k: 'sling', turn 0-1 } | { k: 'fly', x, y, wave } | { k: 'hold', x, y, wrap 0-1, shake } | { k: 'wheel', turn: angle of the hand end, len }
     * | { k: 'hook', pts: [[x, y, z], …] from behind the fist to the hooks, shake }, with `loose` 0-1
     * (how much has left the arm) · f: the way he faces · heat: 0 cold … 1 burning
     */
    update({ what, f, shown, heat, dt }) {
      link.isVisible = end.isVisible = shown;
      if (!shown) { hung = false; loose = 0; count = 0; return; }
      N.lowerarm_r.computeWorldMatrix(true); N.hand_r.computeWorldMatrix(true); bone = N.lowerarm_r.getWorldMatrix();
      v.set(0, 1, 0); B.Vector3.TransformNormalToRef(v, bone, o); const size = Math.min(1.1, o.length());
      loose = what ? lerp(loose, what.loose, 1 - Math.pow(0.55, dt)) : loose < 0.03 ? 0 : loose * Math.pow(0.8, dt);
      hot = lerp(hot, what ? 1 : loose * 0.6, 1 - Math.pow(0.86, dt)); const g = (0.02 + 0.98 * hot) * heat;
      mat.emissiveColor.set(0.8 * g, 0.15 * g, 0.018 * g);
      count = 0;
      // ---- what still lies on the arm, laid from the elbow
      const left = 1 - loose * 0.72, n = Math.max(1, Math.round(COIL.len / GAP)), slack = 0.012 * smooth(loose * 3) * (1 - loose);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n; if (u > left) break;
        coil(u - 0.01, slack * u, A); coil(u + 0.01, slack * u, C); coil(u, slack * u, D);
        world(0, lerp(COIL.y0, COIL.y1, u), 0, S0);
        let nx = D[0] - S0[0], ny = D[1] - S0[1], nz = D[2] - S0[2]; const dx = C[0] - A[0], dy = C[1] - A[1], dz = C[2] - A[2];
        if (i & 1) { const l = Math.hypot(dx, dy, dz) || 1, x = (dy * nz - dz * ny) / l, y = (dz * nx - dx * nz) / l, z = (dx * ny - dy * nx) / l; nx = x + nx * 0.45; ny = y + ny * 0.45; nz = z + nz * 0.45; }
        put(D[0], D[1], D[2], dx, dy, dz, nx, ny, nz, size, 1);
      }
      coil(Math.min(1, left), slack, A);
      // ---- the free part: a curve from the end of the coil through the fist to the tip
      const h = N.hand_r.getAbsolutePosition(), hx = h.x, hy = h.y - 0.02, hz = h.z;
      let np = 0; const add = (x, y, z) => { X[np] = x; Y[np] = y; Z[np] = z; np++; };
      add(A[0], A[1], A[2]);
      mode = what ? what.k : loose > 0 ? 'back' : 'rest';
      if (mode === 'rest') {
        // hangs from the wrist and swings with it
        const len = HANG * size;
        if (!hung || Math.hypot(tip.x - A[0], tip.y - A[1], tip.z - A[2]) > 0.6) { tip.x = was.x = A[0]; tip.y = was.y = A[1] - len; tip.z = was.z = A[2]; hung = true; }
        const k = Math.min(2, dt), keep = Math.pow(0.9, k), vx = (tip.x - was.x) * keep, vy = (tip.y - was.y) * keep - 0.0027 * k * k, vz = (tip.z - was.z) * keep;
        was.x = tip.x; was.y = tip.y; was.z = tip.z; tip.x += vx; tip.y += vy; tip.z += vz;
        const dx = tip.x - A[0], dy = tip.y - A[1], dz = tip.z - A[2], l = Math.hypot(dx, dy, dz) || 1;
        tip.x = A[0] + dx / l * len; tip.y = A[1] + dy / l * len; tip.z = A[2] + dz / l * len;
        add(tip.x, tip.y, tip.z);
      } else {
        hung = false;
        if (mode === 'sling') {
          // from hanging straight down, back, over the shoulder and forward; what is further from the hand comes later
          const T = what.turn, len = 0.2 + 0.95 * loose, th = -PI / 2 - T * PI * 1.5, lag = 1.5 * Math.sin(PI * clamp(T * 1.05, 0, 1)) + 0.15; let x = hx, y = hy, z = hz;
          add(x, y, z);
          for (let i = 1; i < SEG; i++) { const a = th + lag * i / SEG; x += f * Math.cos(a) * len / SEG; y = Math.max(0.05, y + Math.sin(a) * len / SEG); z -= 0.18 * Math.sin(PI * T) * len / SEG; add(x, y, z); }
        } else if (mode === 'wheel') {
          // upright beside him, over the top and down in front; the end drags a little behind the fist
          const len = what.len * loose; let x = hx, y = hy;
          add(x, y, hz);
          for (let i = 1; i < SEG; i++) { const a = what.turn + WHEEL_LAG * i / SEG; x += f * Math.cos(a) * len / SEG; y += Math.sin(a) * len / SEG; add(x, Math.max(0.04, y), hz); }
        } else if (mode === 'hook') {
          // a round line from the fist over the given points
          const Q = [[hx, hy, hz], ...what.pts], n = Q.length - 1, sh = what.shake || 0;
          for (let i = 0; i < SEG; i++) {
            const u = i / (SEG - 1) * n, j = Math.min(n - 1, u | 0), t = u - j, p = Q[Math.max(0, j - 1)], q = Q[j], r = Q[j + 1], s = Q[Math.min(n, j + 2)];
            const at = (k) => q[k] + 0.5 * t * (r[k] - p[k] + t * (2 * p[k] - 5 * q[k] + 4 * r[k] - s[k] + t * (3 * (q[k] - r[k]) + s[k] - p[k]))), b = Math.sin(i / (SEG - 1) * PI);
            add(at(0), Math.max(0.05, at(1) + 0.05 * sh * b * Math.sin(i * 0.45)), at(2));
          }
        } else {
          let tx = what ? what.x : lerp(tip.x, A[0], 1 - Math.pow(0.8, dt)), ty = what ? what.y : lerp(tip.y, A[1] - HANG, 1 - Math.pow(0.8, dt)), tz = what ? 0 : lerp(tip.z, A[2], 1 - Math.pow(0.8, dt));
          const far = Math.hypot(tx - hx, ty - hy, tz - hz), wave = what?.wave || 0, shake = what?.shake || 0, sag = mode === 'hold' ? 0.012 * far * (1 - Math.min(1, Math.abs(shake))) : (what ? 0.035 : 0.12) * Math.min(2.5, far);
          const wrap = mode === 'hold' ? what.wrap : 0;
          if (wrap) { tx -= f * 0.21; ty += 0.06; tz = 0.05; }
          for (let i = 0; i < SEG; i++) {
            const u = i / (SEG - 1), b = Math.sin(u * PI), w = u * far * 2.1 - wave * 11, k = Math.min(1, far) * b;
            add(hx + (tx - hx) * u, Math.max(0.05, hy + (ty - hy) * u - sag * b + 0.15 * wave * Math.sin(w) * k + 0.07 * shake * Math.sin(u * PI * 3)), hz + (tz - hz) * u + 0.11 * wave * Math.cos(w) * k + 0.03 * shake * Math.sin(u * PI * 4));
          }
          // round the chest: nearly two turns, a little lower each time
          if (wrap) for (let i = 1; i <= WRAP; i++) {
            const u = i / WRAP * wrap, a = PI + u * 1.8 * 2 * PI, r = 1 + 0.35 * (1 - wrap);
            add(what.x + f * Math.cos(a) * 0.215 * r, what.y + 0.06 - 0.2 * u + 0.025 * Math.sin(a), Math.sin(a) * 0.235 * r + 0.05 * (1 - u));
          }
        }
        tip.x = was.x = X[np - 1]; tip.y = was.y = Y[np - 1]; tip.z = was.z = Z[np - 1];
      }
      // links are counted from the tip, so they run out of the fist and do not slide along the chain
      S[0] = 0; for (let i = 1; i < np; i++) S[i] = S[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1], Z[i] - Z[i - 1]);
      const all = S[np - 1], big = mode === 'rest' ? 1 : 1 + 0.22 * smooth(loose * 1.6), gap = Math.max(GAP * big * size, all / (MAX - count - 1)); let j = np - 2, q = 0;
      for (let d = all - gap * 0.5; d > gap * 0.2 && gap > 0.003; d -= gap, q++) {
        while (j > 0 && S[j] > d) j--;
        const u = (d - S[j]) / (S[j + 1] - S[j] || 1), dx = X[j + 1] - X[j], dy = Y[j + 1] - Y[j], dz = Z[j + 1] - Z[j];
        const nx = -dy, ny = dx, l = Math.hypot(nx, ny) || 1;
        if (q & 1) put(X[j] + dx * u, Y[j] + dy * u, Z[j] + dz * u, dx, dy, dz, nx / l, ny / l, 0.25, size * big, 1);
        else put(X[j] + dx * u, Y[j] + dy * u, Z[j] + dz * u, dx, dy, dz, -0.2 * nx / l, -0.2 * ny / l, 1, size * big, 1);
        if (!q) { tipX = dx; tipY = dy; tipZ = dz; }
      }
      link.thinInstanceCount = count; link.thinInstanceBufferUpdated('matrix');
      // the sun at the end
      const l = Math.hypot(tipX, tipY, tipZ) || 1, a = tipX / l, b = tipY / l, c = tipZ / l, m = Math.hypot(a, b) || 1, s = size * (mode === 'rest' ? 0.8 : 1.35);
      const ux = -b / m, uy = a / m; B.Matrix.FromValuesToRef(a * s, b * s, c * s, 0, ux * s, uy * s, 0, 0, -uy * c * s, ux * c * s, (uy * a - ux * b) * s, 0, tip.x, tip.y, tip.z, 1, EM);
      end.freezeWorldMatrix(EM);
    },
    release() { link.isVisible = end.isVisible = false; loose = hot = count = 0; hung = false; },
  };
  const S0 = [0, 0, 0];
  return api;
}
export const CHAIN_AIM = AIM;
export const WHEEL_LAG = 0.5;
