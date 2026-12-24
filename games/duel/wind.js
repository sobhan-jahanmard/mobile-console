// Sohrab's wind: strands of moving air that run along a path and are gone. One mesh, one draw call; every strand is a thin strip turned
// to the camera, and the shader draws the threads in it. No light. Everything runs on by itself once it has been started.
import { writeVertices } from './buffers.js';

const STRANDS = 56, SEG = 26;
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

const VS = `precision highp float; attribute vec3 position; attribute vec2 uv; attribute vec4 color; uniform mat4 viewProjection; varying vec2 q; varying vec4 c;
void main() { q = uv; c = color; gl_Position = viewProjection * vec4(position, 1.); }`;
// uv: along, across · color: strength, seed, how far the head has run, outfit
const FS = `precision highp float; varying vec2 q; varying vec4 c; uniform float lin;
float h(float n) { return fract(sin(n * 91.7) * 43758.5); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = i.x + i.y * 57.; return mix(mix(h(a), h(a + 1.), f.x), mix(h(a + 57.), h(a + 58.), f.x), f.y); }
void main() {
  float v = q.y * 2. - 1., s = c.y * 17., back = c.z - q.x;
  float body = smoothstep(0., .10, back) * smoothstep(.62, .12, back) * exp(-v * v * 3.2) * smoothstep(1., .7, abs(v));
  float thread = n(vec2(q.x * 3. - c.z * 2. + s, v * 5. + s)) * .55 + n(vec2(q.x * 5. - c.z * 3., v * 13. + s)) * .45;
  float k = body * smoothstep(.36, .92, thread + .16 * (1. - abs(v))) * c.x * 1.05;
  if (k < .004) discard;
  vec3 a = mix(vec3(.02, .22, .95), vec3(.42, .72, 1.15), thread), b = a, col = mix(a, b, c.w) * k;
  if (lin < .5) col = pow(clamp(col, 0., 1.), vec3(.4545)) * .8;
  gl_FragColor = vec4(col, k * .5);
}`;

export function createWind(B, scene) {
  B.Effect.ShadersStore.windVertexShader = VS; B.Effect.ShadersStore.windFragmentShader = FS;
  const mat = new B.ShaderMaterial('wind', scene, { vertex: 'wind', fragment: 'wind' }, { attributes: ['position', 'uv', 'color'], uniforms: ['viewProjection', 'lin'], needAlphaBlending: true });
  mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.alphaMode = B.Engine.ALPHA_ADD; mat.setFloat('lin', 1);
  const row = (SEG + 1) * 2, P = new Float32Array(STRANDS * row * 3), C = new Float32Array(STRANDS * row * 4), U = new Float32Array(STRANDS * row * 2), idx = [];
  for (let i = 0; i < STRANDS; i++) for (let j = 0; j <= SEG; j++) {
    const a = i * row + j * 2; U.set([j / SEG, 0, j / SEG, 1], a * 2);
    if (j < SEG) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const mesh = new B.Mesh('wind', scene);
  mesh.setVerticesData('position', P, true); mesh.setVerticesData('uv', U); mesh.setVerticesData('color', C, true, 4); mesh.setIndices(idx);
  Object.assign(mesh, { hasVertexAlpha: true, material: mat, isPickable: false, alwaysSelectAsActiveMesh: true, doNotSyncBoundingInfo: true, isVisible: false, alphaIndex: 7 });
  const list = [];
  let ex = 0, ey = 0, ez = 0, skin = 0, seed = 1, was = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /** One strand along path(u) → [x, y, z], u 0…1. o: { life (frames), width, power, vx, vy (drift per second), late } */
  function strand(path, o = {}) {
    if (list.length >= STRANDS) list.shift();
    const pts = new Float32Array((SEG + 1) * 3); for (let j = 0; j <= SEG; j++) pts.set(path(j / SEG), j * 3);
    list.push({ pts, life: 20, width: 0.09, power: 1, vx: 0, vy: 0, t: -(o.late || 0), seed: rnd(), skin, ...o });
  }
  return {
    mesh, meshes: [mesh], strand,
    outfit(sk) { skin = sk ? 1 : 0; },
    /** Straight gusts that race in the direction dir */
    gust(x, y, z, dir, len, count = 3, o = {}) {
      for (let i = 0; i < count; i++) { const a = rnd() * 6.28, dy = (rnd() - 0.5) * 0.45, dz = (rnd() - 0.5) * 0.5, k = 0.05 + 0.06 * rnd(); strand((u) => [x + dir * len * u, y + dy + k * Math.sin(u * 7 + a), z + dz + k * Math.cos(u * 6 + a)], { life: 15 + 6 * rnd(), late: i, ...o }); }
    },
    /** Rings of wind round a point, lying or leaning by `tilt`; they open from r to r + grow */
    ring(x, y, z, r, count = 2, o = {}) {
      const { tilt = 0, dir = 1, grow = 0, turn = 1 } = o;
      for (let i = 0; i < count; i++) { const a0 = rnd() * 6.28, dy = (rnd() - 0.5) * 0.14; strand((u) => { const a = a0 + dir * u * 6.28 * turn, R = r + grow * u; return [x + Math.cos(a) * R, y + dy + Math.sin(a) * R * Math.sin(tilt), z + Math.sin(a) * R * Math.cos(tilt)]; }, { life: 17, late: i * 2, ...o }); }
    },
    /** A column of air that winds upwards */
    spiral(x, z, r, high, count = 3, o = {}) {
      for (let i = 0; i < count; i++) {
        const a0 = i / count * 6.28 + rnd() * 2, w = 4.5 + 3.5 * rnd(), y0 = 0.35 * rnd(), h = high * (0.6 + 0.4 * rnd()), k = r * (0.7 + 0.5 * rnd()), b = rnd() * 6;
        strand((u) => { const R = k * (0.55 + 0.6 * u + 0.1 * Math.sin(u * 9 + b)), a = a0 + u * w; return [x + Math.cos(a) * R, 0.05 + y0 + (h - y0) * u ** 1.15, z + Math.sin(a) * R * 0.8]; }, { life: 24, width: 0.08 + 0.06 * rnd(), late: i * 2, ...o });
      }
    },
    /** The wings of the horse on his chest: feathers of air from the shoulders, open for a moment */
    wings(x, y, dir, size = 1, o = {}) {
      for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
        const lift = 1.15 - i * 0.30, long = (1.0 - i * 0.10) * size;
        strand((u) => [x - dir * (0.12 + long * u * (0.62 + 0.10 * i)), y + long * (lift * u - 0.55 * u * u), side * (0.14 + 0.62 * size * Math.sin(u * 1.7) * (1 - 0.08 * i))], { life: 24, width: 0.10 * size, late: i, ...o });
      }
    },
    setLinear(on) { mat.setFloat('lin', on ? 1 : 0); },
    begin(eye) { ex = eye.x; ey = eye.y; ez = eye.z; },
    end(dt) {
      const f = dt * 60; let n = 0;
      for (let i = list.length - 1; i >= 0; i--) { const s = list[i]; s.t += f; if (s.t >= s.life) list.splice(i, 1); }
      for (const s of list) {
        if (s.t < 0) continue;
        const u = s.t / s.life, dx = s.vx * s.t / 60, dy = s.vy * s.t / 60, k = s.power * ease((1 - u) * 3), W0 = s.width * (0.8 + 0.7 * u), q = s.pts;
        for (let j = 0; j <= SEG; j++) {
          const W = W0 * (0.12 + 0.88 * Math.sqrt(Math.sin(Math.PI * (0.03 + 0.94 * j / SEG))));      // thin at both ends
          const a = Math.max(0, j - 1) * 3, b = Math.min(SEG, j + 1) * 3, c = j * 3, x = q[c] + dx, y = q[c + 1] + dy, z = q[c + 2];
          const tx = q[b] - q[a], ty = q[b + 1] - q[a + 1], tz = q[b + 2] - q[a + 2], vx = ex - x, vy = ey - y, vz = ez - z;
          let nx = ty * vz - tz * vy, ny = tz * vx - tx * vz, nz = tx * vy - ty * vx; const l = W / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
          for (let e = 0; e < 2; e++) {
            const o = (n * row + j * 2 + e), g = e ? 1 : -1;
            P[o * 3] = x + nx * g; P[o * 3 + 1] = Math.max(0.02, y + ny * g); P[o * 3 + 2] = z + nz * g;
            C[o * 4] = k; C[o * 4 + 1] = s.seed; C[o * 4 + 2] = 0.05 + 1.5 * u; C[o * 4 + 3] = s.skin;
          }
        }
        n++;
      }
      mesh.isVisible = n > 0;
      if (n || was) { if (was > n) P.fill(0, n * row * 3, was * row * 3); was = n; writeVertices(mesh, { position: P, color: C }); }
    },
    calm() { list.length = 0; },
  };
}
