// Narrow cloth and braids that fly behind a fighter. No bones and no clips: every frame the points are moved here (Verlet,
// like the cape in cape.js), so they follow any clip, jump or teleport by themselves.
import { BODY } from './cape.js';
import { writeVertices } from './buffers.js';

const DT = 1 / 60;

/** Colours of a ribbon as a small picture. paint(u, v) → [r, g, b] 0..255, u across, v along */
export function ribbonTexture(B, scene, w, h, paint) {
  const d = new Uint8Array(w * h * 4);
  for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) {
    const c = paint((x + 0.5) / w, (y + 0.5) / h), n = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) * 5;
    for (let j = 0; j < 3; j++) d[o + j] = Math.max(0, Math.min(255, c[j] + n));
    d[o + 3] = 255;
  }
  const t = B.RawTexture.CreateRGBATexture(d, w, h, scene, true, false, B.Texture.TRILINEAR_SAMPLINGMODE);
  t.wrapU = t.wrapV = B.Texture.CLAMP_ADDRESSMODE; t.anisotropicFilteringLevel = 4;
  return t;
}

/**
 * A chain of points hanging from a node, drawn as a strip of cloth or as a braid.
 * at: node it is sewn to · nodes: the body, for contact · materials: [first outfit, second]
 * length, width · width2: at the free end · braid: true draws three strands · wind, weight: how it flies
 */
export function createRibbon(B, scene, { name, at, nodes, materials, length, width, width2 = width, braid = false, wind = 4, weight = 8, phase = 0, caps = 12 }) {
  const NP = braid ? 9 : 11, SEG = length / (NP - 1), ROWS = (NP - 1) * (braid ? 6 : 3) + 1, COLS = braid ? 6 : 5, STR = braid ? 3 : 1;
  const P = new Float32Array(NP * 3), O = new Float32Array(NP * 3), nv = ROWS * STR * (braid ? COLS + 1 : COLS), V = new Float32Array(nv * 3), M = new Float32Array(nv * 3), uv = [], idx = [];
  const across = braid ? COLS + 1 : COLS;
  for (let q = 0; q < STR; q++) for (let j = 0; j < ROWS; j++) for (let i = 0; i < across; i++) {
    uv.push(i / (across - 1), j / (ROWS - 1));
    if (i < across - 1 && j < ROWS - 1) { const a = (q * ROWS + j) * across + i; idx.push(a, a + 1, a + across, a + 1, a + across + 1, a + across); }
  }
  const mesh = new B.Mesh(name, scene);
  mesh.setVerticesData('position', V, true); mesh.setVerticesData('normal', M, true); mesh.setVerticesData('uv', uv); mesh.setIndices(idx);
  mesh.material = materials[0]; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.setEnabled(false);
  const body = BODY.slice(0, caps).filter(([a, b]) => nodes[a] && nodes[b]).map(([a, b, r]) => ({ a: nodes[a], b: nodes[b], r: r + 0.012, v: new Float32Array(6) }));
  const ice = new B.Color3(0.15, 0.35, 0.55), top = new B.Vector3(), side = new B.Vector3(), X = new B.Vector3(1, 0, 0);
  let ready = false, face = 0, left = 0, time = phase * 3;

  function hang() {
    for (let i = 0; i < NP; i++) { P[i * 3] = top.x - face * i * SEG * 0.45; P[i * 3 + 1] = top.y - i * SEG * 0.85; P[i * 3 + 2] = top.z + 0.05 * Math.sin(i + phase); }
    O.set(P); ready = true;
  }
  function step(x0, y0, z0) {
    time += DT;
    P[0] = O[0] = x0; P[1] = O[1] = y0; P[2] = O[2] = z0;
    for (let i = 1; i < NP; i++) {
      const o = i * 3, t = i / (NP - 1), x = P[o], y = P[o + 1], z = P[o + 2], a = time * 4.2 - t * 5.5 + phase;
      const vx = Math.max(-0.2, Math.min(0.2, (x - O[o]) * 0.965)), vy = Math.max(-0.2, Math.min(0.2, (y - O[o + 1]) * 0.965)), vz = Math.max(-0.14, Math.min(0.14, (z - O[o + 2]) * 0.95));
      O[o] = x; O[o + 1] = y; O[o + 2] = z;
      P[o] = x + vx - face * DT * DT * (wind + wind * 0.5 * Math.sin(a)) * (0.4 + t);
      P[o + 1] = y + vy + DT * DT * (-weight + wind * 0.7 * t * Math.sin(a + 1.3));
      P[o + 2] = z + vz + DT * DT * (0.7 + wind * 0.45 * Math.sin(time * 2.6 - t * 3 + phase * 2)) * t;
    }
    for (let it = 0; it < 6; it++) {
      for (let i = 1; i < NP; i++) for (const back of [1, 2]) {
        if (i < back) continue;
        const a = (i - back) * 3, b = i * 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.hypot(dx, dy, dz) || 1e-6;
        // The link to the point after next only keeps the cloth from folding on itself
        if (back === 2 && d > SEG * 1.7) continue;
        const k = (d - SEG * (back === 1 ? 1 : 1.7)) / d * (back === 1 ? 1 : 0.25), wa = i === back ? 0 : 0.5, wb = i === back ? 1 : 0.5;
        P[a] += dx * k * wa; P[a + 1] += dy * k * wa; P[a + 2] += dz * k * wa; P[b] -= dx * k * wb; P[b + 1] -= dy * k * wb; P[b + 2] -= dz * k * wb;
      }
      if (it & 1) for (let i = 2; i < NP; i++) {
        const o = i * 3;
        for (const { r, v } of body) {
          const x = P[o] - v[0], y = P[o + 1] - v[1], z = P[o + 2] - v[2], u = Math.max(0, Math.min(1, (x * v[3] + y * v[4] + z * v[5]) / (v[3] * v[3] + v[4] * v[4] + v[5] * v[5] || 1)));
          const ex = x - v[3] * u, ey = y - v[4] * u, ez = z - v[5] * u, d = Math.hypot(ex, ey, ez);
          if (d < r && d > 1e-5) { const k = (r - d) / d; P[o] += ex * k; P[o + 1] += ey * k; P[o + 2] += ez * k; }
        }
        if (P[o + 1] < 0.02) { P[o + 1] = 0.02; O[o] += (P[o] - O[o]) * 0.5; }
      }
    }
  }
  // Smooth curve through the points → p, and its direction → q
  const at3 = (i, c) => P[Math.max(0, Math.min(NP - 1, i)) * 3 + c], p = [0, 0, 0], q = [0, 0, 0], s = [0, 0, 0], n = [0, 0, 0];
  function curve(u) {
    const f = u * (NP - 1), i = Math.min(NP - 2, Math.floor(f)), t = f - i;
    for (let c = 0; c < 3; c++) {
      const a = at3(i - 1, c), b = at3(i, c), d = at3(i + 1, c), e = at3(i + 2, c), k1 = (d - a) / 2, k2 = a - 2.5 * b + 2 * d - e / 2, k3 = (e - a) / 2 + 1.5 * (b - d);
      p[c] = b + t * (k1 + t * (k2 + t * k3)); q[c] = k1 + t * (2 * k2 + 3 * t * k3);
    }
    const l = Math.hypot(...q) || 1; for (let c = 0; c < 3; c++) q[c] /= l;
  }
  const cross = (a, b, o) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0], l = Math.hypot(x, y, z) || 1; o[0] = x / l; o[1] = y / l; o[2] = z / l; return o; };
  function draw() {
    // The strip stays wide the way it is sewn on, and turns a little along the way
    for (let j = 0; j < ROWS; j++) {
      const u = j / (ROWS - 1);
      curve(u);
      const w0 = [side.x, side.y, side.z];
      cross(q, w0, n); cross(n, q, s);
      const tw = braid ? 0 : 0.55 * Math.sin(time * 2.1 - u * 4 + phase) * u, ct = Math.cos(tw), st = Math.sin(tw);
      if (!braid) {
        const w = (width + (width2 - width) * u) / 2, fold = 0.16 * w * (1 + u), roll = u * 5 + phase;
        for (let i = 0; i < COLS; i++) {
          const e = (i / (COLS - 1)) * 2 - 1, d = fold * Math.sin(e * 2.6 + roll), g = fold * 2.6 / w * Math.cos(e * 2.6 + roll), o = (j * COLS + i) * 3, l = Math.hypot(1, g);
          for (let c = 0; c < 3; c++) {
            const S = s[c] * ct + n[c] * st, N = n[c] * ct - s[c] * st;
            V[o + c] = p[c] + S * e * w + N * d; M[o + c] = (N - S * g) / l;
          }
        }
      } else {
        const r = width * (1 - 0.45 * u) * (u > 0.93 ? 1 - (u - 0.93) * 9 : 1), a = u * length * 46;
        for (let k = 0; k < 3; k++) {
          const ph = a + k * 2.094, cx = Math.sin(ph) * r * 0.62, cy = Math.sin(ph * 2) * r * 0.36;
          for (let i = 0; i <= COLS; i++) {
            const b = i / COLS * 2 * Math.PI, ox = Math.cos(b), oy = Math.sin(b), o = ((k * ROWS + j) * across + i) * 3;
            for (let c = 0; c < 3; c++) { V[o + c] = p[c] + s[c] * (cx + ox * r * 0.56) + n[c] * (cy + oy * r * 0.46); M[o + c] = s[c] * ox + n[c] * oy; }
          }
        }
      }
    }
    writeVertices(mesh, { position: V, normal: M });
  }

  return {
    mesh,
    update(dt, dir, { skin = 0, hidden = false, frozen = false } = {}) {
      if (mesh.isEnabled() === hidden) mesh.setEnabled(!hidden);
      if (mesh.material !== materials[skin]) mesh.material = materials[skin];
      if (mesh.renderOverlay !== frozen) { mesh.renderOverlay = frozen; mesh.overlayColor = ice; mesh.overlayAlpha = 0.14; }
      if (hidden) { ready = false; return; }
      at.computeWorldMatrix(true);
      const ox = top.x, oy = top.y, oz = top.z;
      top.copyFrom(at.getAbsolutePosition());
      B.Vector3.TransformNormalToRef(X, at.getWorldMatrix(), side); side.normalize();
      for (const c of body) { const a = c.a.getAbsolutePosition(), b = c.b.getAbsolutePosition(); c.v.set([a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z]); }
      if (ready && dir !== face) for (let i = 0; i < NP * 3; i += 3) { P[i] = 2 * ox - P[i]; O[i] = 2 * ox - O[i]; }      // he turned round: the ribbon with him
      face = dir;
      if (!ready || Math.hypot(top.x - ox, top.y - oy) > 0.7) { hang(); for (let i = 0; i < 30; i++) step(top.x, top.y, top.z); left = 0; }
      else if (!frozen) {
        left = Math.min(left + dt, 4 / 60);
        const k = Math.floor(left * 60 + 0.2); left -= k / 60;
        for (let i = 1; i <= k; i++) step(ox + (top.x - ox) * i / k, oy + (top.y - oy) * i / k, oz + (top.z - oz) * i / k);
      }
      P[0] = top.x; P[1] = top.y; P[2] = top.z;
      draw();
    },
    release() { ready = false; mesh.setEnabled(false); },
  };
}
