// Zahhak's red energy, and in gold that of Rostam and Arash: silk of light. Strips that always turn their flat side to the camera, with fine threads running along them, deep in colour at
// the edges and white-hot only where many threads meet. No pictures and no particles: one mesh, one draw call, written anew every frame.
import { writeVertices } from './buffers.js';

const STRIPS = 84, SEG = 15, ROW = SEG + 1;
const VS = `precision highp float; attribute vec3 position; attribute vec2 uv; attribute vec4 color; uniform mat4 viewProjection; varying vec2 q; varying vec4 c;
void main() { q = uv; c = color; gl_Position = viewProjection * vec4(position, 1.); }`;
// ink: the same strips in black. They cover what is behind them and give no light, only the thin ends are grey
// color: power, seed, kind (0 silk, 1 round glow), how fine the threads are
const FS = `precision highp float; varying vec2 q; varying vec4 c; uniform float lin; uniform float time; uniform vec3 hue; uniform vec3 core; uniform float ink;
float line(float x, float w) { float d = abs(fract(x) - .5) * 2.; return smoothstep(1. - w, 1., d); }
void main() {
  float k;
  if (c.z > .5) { float d = length(q * 2. - 1.); k = pow(max(0., 1. - d), 2.4) * c.x; }
  else {
    float s = c.y * 17.3, u = q.x, v = q.y;
    float w1 = v + .10 * sin(u * 5.1 + s + time * 2.3) + .05 * sin(u * 11. - s * 2. - time * 3.7);
    float w2 = v + .12 * sin(u * 4.3 - s * 1.7 - time * 1.9) + .04 * sin(u * 14. + s + time * 5.1);
    float body = .5 + .5 * sin(w1 * 6.3 + s * 3. + u * 2.);
    float hair = line(w1 * c.w + s, .16) * .85 + line(w2 * c.w * 1.7 - s, .20) * .5;
    float edge = smoothstep(0., .22, v) * smoothstep(1., .78, v), ends = smoothstep(0., .16, u) * smoothstep(1., .55, u);
    float run = .70 + .30 * sin(u * 9. - time * 9. + s * 5.);
    k = (body * body * .30 + hair * run) * edge * ends * c.x;
  }
  if (ink > .5) {
    float a = 1. - exp(-k * 2.6); vec3 g = core * a * (1. - a) * 2.4;
    if (lin < .5) g = pow(g, vec3(.4545)) * .6;
    gl_FragColor = vec4(g, a * .94); return;
  }
  vec3 col = hue * min(k, 1.6) + core * smoothstep(.95, 2.1, k);
  if (lin < .5) col = pow(clamp(col, 0., 1.), vec3(.4545)) * .8 * smoothstep(0., .08, k);
  gl_FragColor = vec4(col, 1.);
}`;

export const RED = { name: 'redlight', hue: [1, 0.012, 0.035], core: [0.55, 0.30, 0.34] }, BLUE = { name: 'bluelight', hue: [0.018, 0.25, 1.15], core: [0.34, 0.46, 0.50] }, GOLD = { name: 'goldlight', hue: [1.0, 0.46, 0.045], core: [0.42, 0.46, 0.34] }, INK = { name: 'blackink', hue: [0, 0, 0], core: [0.014, 0.0145, 0.016], ink: true }, MOON = { name: 'moonlight', hue: [0.62, 0.60, 0.50], core: [0.40, 0.42, 0.44] };

export function createRedlight(B, scene, { name, hue, core, ink } = RED) {
  B.Effect.ShadersStore.redlightVertexShader = VS; B.Effect.ShadersStore.redlightFragmentShader = FS;
  const mat = new B.ShaderMaterial(name, scene, { vertex: 'redlight', fragment: 'redlight' }, { attributes: ['position', 'uv', 'color'], uniforms: ['viewProjection', 'lin', 'time', 'hue', 'core', 'ink'], needAlphaBlending: true });
  mat.backFaceCulling = false; mat.alphaMode = ink ? B.Constants.ALPHA_PREMULTIPLIED : B.Engine.ALPHA_ADD; mat.setFloat('ink', ink ? 1 : 0); mat.disableDepthWrite = true; mat.setFloat('lin', 1); mat.setFloat('time', 0); mat.setVector3('hue', new B.Vector3(...hue)); mat.setVector3('core', new B.Vector3(...core));
  const P = new Float32Array(STRIPS * ROW * 2 * 3), U = new Float32Array(STRIPS * ROW * 2 * 2), C = new Float32Array(STRIPS * ROW * 2 * 4), idx = [];
  for (let n = 0; n < STRIPS; n++) for (let j = 0; j < SEG; j++) { const a = (n * ROW + j) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const mesh = new B.Mesh(name, scene);
  mesh.setVerticesData('position', P, true); mesh.setVerticesData('uv', U, true); mesh.setVerticesData('color', C, true, 4); mesh.setIndices(idx);
  mesh.hasVertexAlpha = true; mesh.material = mat; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.isVisible = false;
  let used = 0, had = 0, time = 0, ex = 0, ey = 0, ez = 0;
  const bursts = [], at = [0, 0, 0], to = [0, 0, 0];

  // One strip along a curve: at(u, out) fills [x, y, z] for u 0…1. width and power may be functions of u
  function silk(curve, width, power, seed, { fine = 2.2 } = {}) {
    if (used >= STRIPS || !(power > 0.02)) return;
    const o = used++ * ROW * 2; let nx = 0, ny = 1, nz = 0;
    for (let j = 0; j <= SEG; j++) {
      const u = j / SEG; curve(u, at); curve(u < 1 ? u + 0.02 : u - 0.02, to);
      const s = u < 1 ? 1 : -1, dx = (to[0] - at[0]) * s, dy = (to[1] - at[1]) * s, dz = (to[2] - at[2]) * s, vx = ex - at[0], vy = ey - at[1], vz = ez - at[2];
      let x = dy * vz - dz * vy, y = dz * vx - dx * vz, z = dx * vy - dy * vx; const l = Math.hypot(x, y, z);
      if (l > 1e-6) { x /= l; y /= l; z /= l; if (x * nx + y * ny + z * nz < 0 && j) { x = -x; y = -y; z = -z; } nx = x; ny = y; nz = z; }
      const w = (typeof width === 'function' ? width(u) : width) / 2;
      for (let e = 0; e < 2; e++) {
        const i = o + j * 2 + e, g = e ? w : -w;
        P[i * 3] = at[0] + nx * g; P[i * 3 + 1] = at[1] + ny * g; P[i * 3 + 2] = at[2] + nz * g; U[i * 2] = u; U[i * 2 + 1] = e;
        C[i * 4] = power; C[i * 4 + 1] = seed; C[i * 4 + 2] = 0; C[i * 4 + 3] = fine;
      }
    }
  }
  /** Soft light in the air */
  function glow(x, y, z, r, power) {
    if (used >= STRIPS || !(power > 0.02)) return;
    const o = used++ * ROW * 2, vx = ex - x, vz = ez - z, l = Math.hypot(vx, vz) || 1, rx = -vz / l, rz = vx / l;
    for (let j = 0; j <= SEG; j++) for (let e = 0; e < 2; e++) {
      const i = o + j * 2 + e, a = (j / SEG * 2 - 1) * r, b = (e * 2 - 1) * r;
      P[i * 3] = x + rx * a; P[i * 3 + 1] = y + b; P[i * 3 + 2] = z + rz * a; U[i * 2] = j / SEG; U[i * 2 + 1] = e; C[i * 4] = power; C[i * 4 + 1] = 0; C[i * 4 + 2] = 1; C[i * 4 + 3] = 0;
    }
  }
  /** A blow that lands: strips that burst outwards in a whirl. Runs on by itself */
  function burst(x, y, size, dir = 0) { bursts.push({ x, y, size, dir, t: 0, seed: Math.random() * 9 }); if (bursts.length > 3) bursts.shift(); }

  return {
    mesh, silk, glow, burst,
    get time() { return time; },
    setLinear(on) { mat.setFloat('lin', on ? 1 : 0); },
    begin(dt, eye) { used = 0; time += dt; ex = eye.x; ey = eye.y; ez = eye.z; },
    end(dt) {
      for (let n = bursts.length - 1; n >= 0; n--) {
        const b = bursts[n]; b.t += dt * 60; const k = b.t / 17; if (k >= 1) { bursts.splice(n, 1); continue; }
        const out = 1 - (1 - k) ** 2.6, fade = (1 - k) ** 1.5;
        glow(b.x, b.y, -0.18, b.size * (0.35 + 0.35 * out), 1.1 * fade);
        for (let i = 0; i < 9; i++) {
          const a = i * 2.399 + b.seed, R = b.size * (0.55 + 0.45 * ((i * 37) % 11) / 11), turn = (i & 1 ? 1 : -1) * 1.1, tilt = 0.5 + 0.4 * Math.sin(i * 2.1);
          silk((u, o) => { const r = R * (0.10 + out * (0.25 + 0.75 * u)), w = a + turn * (u + k * 0.8); o[0] = b.x + Math.cos(w) * r + b.dir * out * u * b.size * 0.35; o[1] = b.y + Math.sin(w) * r; o[2] = -0.16 - 0.25 * u * tilt * b.size; }, (u) => b.size * 0.17 * (1 - u * 0.5), 1.7 * fade, i + b.seed, { fine: 1.6 });
        }
      }
      mesh.isVisible = used > 0;           // the strips of the frame before are cleared even when nothing is drawn now
      if (!used && !had) return;
      for (let i = used * ROW * 2 * 3; i < had * ROW * 2 * 3; i++) P[i] = 0;      // strips of the frame before fold into a point
      had = used; mat.setFloat('time', time % 600);
      writeVertices(mesh, { position: P, uv: U, color: C });
    },
    calm() { bursts.length = 0; },
  };
}
