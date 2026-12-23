// Rostam's ground: dust that stays in the air for a while, stones that stand up out of the floor or fly, and the cracks they came from.
// No light and no fire. Three meshes, three draw calls: dust (soft pictures drawn by the shader itself), stones, cracks.
// Everything runs on by itself once it has been started.
import { writeVertices } from './buffers.js';

const PUFFS = 90, STONES = 44, CRACKS = 4, CSEG = 14;
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

const VS = `precision highp float; attribute vec3 position; attribute vec2 uv; attribute vec4 color; uniform mat4 viewProjection; varying vec2 q; varying vec4 c;
void main() { q = uv; c = color; gl_Position = viewProjection * vec4(position, 1.); }`;
const NOISE = `float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }`;
// color: how thick, seed, age 0…1, how bright
const DUST = `precision highp float; varying vec2 q; varying vec4 c; uniform float lin; ${NOISE}
void main() {
  vec2 p = q * 2. - 1.; float d = length(p), s = c.y * 13.7;
  float w = n(p * 1.7 + s) * .6 + n(p * 4.1 - s + c.z * 1.5) * .3 + n(p * 9. + s) * .1;
  float k = smoothstep(.95, .1, d + (w - .5) * 1.3) * smoothstep(c.z * .75 - .12, c.z * .75 + .5, w + .22) * c.x;
  if (k < .004) discard;
  vec3 col = mix(vec3(.040, .031, .022), vec3(.150, .118, .084), clamp(.45 + p.y * .4 + (w - .5) * .9, 0., 1.)) * c.w;
  if (lin < .5) col = pow(col, vec3(.4545));
  gl_FragColor = vec4(col, min(k * .62, .6));
}`;
// uv: along and across · color: strength, seed, how far it has run, -
const CRACK = `precision highp float; varying vec2 q; varying vec4 c; ${NOISE}
void main() {
  float u = q.x * 9., v = q.y - .5, s = c.y * 7.1;
  float a = v - (n(vec2(u * 1.1, s)) - .5) * .34 - (n(vec2(u * 4.3, s + 3.)) - .5) * .12, b = v - (n(vec2(u * 1.9, s + 9.)) - .5) * .8;
  float open = (1. - q.x * .75) * smoothstep(0., .03, q.x) * smoothstep(c.z, c.z - .06, q.x);
  float k = smoothstep(.055 * open, .012 * open, abs(a)) + .6 * smoothstep(.022 * open, .004 * open, abs(b)) + .22 * smoothstep(.24, .0, abs(a)) * open;
  if (open < .01 || k < .01) discard;
  gl_FragColor = vec4(vec3(.004, .0035, .003), min(1., k) * c.x);
}`;

export function createEarth(B, scene) {
  Object.assign(B.Effect.ShadersStore, { earthVertexShader: VS, earthDustFragmentShader: DUST, earthCrackFragmentShader: CRACK });
  const soft = (name, fragment, count) => {
    const mat = new B.ShaderMaterial(name, scene, { vertex: 'earth', fragment }, { attributes: ['position', 'uv', 'color'], uniforms: ['viewProjection', 'lin'], needAlphaBlending: true });
    mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.setFloat('lin', 1);
    const P = new Float32Array(count * 3), U = new Float32Array(count * 2), C = new Float32Array(count * 4), mesh = new B.Mesh(name, scene);
    return { mat, P, U, C, mesh };
  };
  const finish = (o, idx) => {
    o.mesh.setVerticesData('position', o.P, true); o.mesh.setVerticesData('uv', o.U, true); o.mesh.setVerticesData('color', o.C, true, 4); o.mesh.setIndices(idx);
    Object.assign(o.mesh, { hasVertexAlpha: true, material: o.mat, isPickable: false, alwaysSelectAsActiveMesh: true, doNotSyncBoundingInfo: true, isVisible: false });
  };
  const dust = soft('earthDust', 'earthDust', PUFFS * 4), cracks = soft('earthCrack', 'earthCrack', CRACKS * (CSEG + 1) * 2);
  let idx = [];
  for (let i = 0; i < PUFFS; i++) { const a = i * 4; idx.push(a, a + 1, a + 2, a, a + 2, a + 3); dust.U.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8); }
  finish(dust, idx); idx = [];
  for (let i = 0; i < CRACKS; i++) for (let j = 0; j <= CSEG; j++) {
    const a = (i * (CSEG + 1) + j) * 2; cracks.U.set([j / CSEG, 0, j / CSEG, 1], a * 2);
    if (j < CSEG) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  finish(cracks, idx); cracks.mesh.alphaIndex = 1; dust.mesh.alphaIndex = 5;

  // One broken stone, drawn as often as needed
  const rock = B.MeshBuilder.CreateIcoSphere('earthStone', { radius: 0.5, subdivisions: 1, flat: true }, scene), V = rock.getVerticesData('position');
  for (let i = 0; i < V.length; i += 3) { const k = 0.72 + 0.42 * Math.abs(Math.sin(V[i] * 17 + V[i + 1] * 31 + V[i + 2] * 23)); V[i] *= k; V[i + 1] *= k; V[i + 2] *= k; }
  const N = []; B.VertexData.ComputeNormals(V, rock.getIndices(), N); rock.setVerticesData('position', V); rock.setVerticesData('normal', N);
  const stone = new B.PBRMaterial('earthStoneM', scene);
  Object.assign(stone, { albedoColor: new B.Color3(0.105, 0.088, 0.072), metallic: 0, roughness: 0.92, maxSimultaneousLights: 5 });
  const M = new Float32Array(STONES * 16);
  rock.material = stone; rock.thinInstanceSetBuffer('matrix', M, 16, false); rock.thinInstanceCount = 0;
  Object.assign(rock, { isPickable: false, alwaysSelectAsActiveMesh: true, isVisible: false });

  const puffs = [], stones = [], rifts = [];
  const m = new B.Matrix(), q = new B.Quaternion(), size = new B.Vector3(), at = new B.Vector3();
  let ex = 0, ey = 0, ez = 0, seed = 1, was = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /** One cloud. o: { vx, vy, vz, size, grow, life (frames), thick, light, late } */
  function puff(x, y, z, o = {}) {
    if (puffs.length >= PUFFS) puffs.shift();
    puffs.push({ x, y, z, vx: 0, vy: 0.2, vz: 0, size: 0.3, grow: 0.5, life: 45, thick: 0.5, light: 1, t: -(o.late || 0), seed: rnd() * 9, turn: rnd() * 6.28, ...o });
  }
  /** A stone that flies and falls */
  function chip(x, y, z, vx, vy, vz, s) {
    if (stones.length >= STONES) stones.shift();
    stones.push({ x, y, z, vx, vy, vz, s, t: 0, life: 70, spin: 4 + rnd() * 9, a: rnd() * 6, b: rnd() * 6, k: 0.6 + rnd() * 0.6 });
  }
  /** A stone that stands up out of the floor and sinks back */
  function stand(x, z, high, wide, tilt, life, late = 0) {
    if (stones.length >= STONES) stones.shift();
    stones.push({ x, y: 0, z, up: true, high, s: wide, t: -late, life, a: tilt, b: rnd() * 6, k: 0.8 + rnd() * 0.4 });
  }
  return {
    meshes: [cracks.mesh, rock, dust.mesh], puff, chip, stand,
    /** Something heavy meets the floor: a low ring of dust, a few stones */
    slam(x, z, power = 1, chips = 7) {
      const n = Math.round(6 + 7 * power);
      for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd() * 0.5, v = (1.0 + rnd() * 0.9) * power; puff(x + Math.cos(a) * 0.15, 0.08 + rnd() * 0.08, z + Math.sin(a) * 0.12, { vx: Math.cos(a) * v, vz: Math.sin(a) * v * 0.6, vy: 0.25 + rnd() * 0.45 * power, size: 0.20 + 0.16 * power, grow: 0.9, life: 34 + rnd() * 26, thick: 0.62 }); }
      for (let i = 0; i < chips * power; i++) { const a = rnd() * 6.283, v = 0.6 + rnd() * 1.5; chip(x, 0.08, z, Math.cos(a) * v, (1.8 + rnd() * 2.4) * Math.sqrt(power), Math.sin(a) * v * 0.6, 0.03 + rnd() * 0.055); }
    },
    /** A crack in the floor from x, len metres in the direction dir; it opens in `run` frames */
    crack(x, z, dir, len, run = 10, life = 95, wide = 0.62) { rifts.push({ x, z, dir, len, run, life, wide, t: 0, seed: rnd() * 9 }); if (rifts.length > CRACKS) rifts.shift(); },
    setLinear(on) { dust.mat.setFloat('lin', on ? 1 : 0); },
    begin(eye) { ex = eye.x; ey = eye.y; ez = eye.z; },
    end(dt) {
      const f = dt * 60;
      // ---- dust
      const { P, C } = dust; let n = 0;
      for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.t += f; if (p.t >= p.life) puffs.splice(i, 1); }
      for (const p of puffs) {
        if (p.t < 0) continue;
        const u = p.t / p.life, drag = Math.pow(0.93, f); p.vx *= drag; p.vz *= drag; p.vy = p.vy * drag + 0.002 * f;
        p.x += p.vx * dt; p.y = Math.max(0.03, p.y + p.vy * dt); p.z += p.vz * dt;
        const r = p.size + p.grow * (1 - (1 - u) ** 2.2), vx = ex - p.x, vz = ez - p.z, l = Math.hypot(vx, vz) || 1, vy = (ey - p.y) / l;
        // turned to the camera; the axis across lies flat, the other leans with the height of the camera
        const rx = -vz / l, rz = vx / l, h = 1 / Math.hypot(1, vy), ux = -vx / l * vy * h, uy = h, uz = -vz / l * vy * h, thick = p.thick * Math.min(1, p.t / 3) * (1 - u) ** 0.8;
        for (let e = 0; e < 4; e++) {
          const a = (e === 1 || e === 2 ? 1 : -1) * r, b = (e > 1 ? 1 : -1) * r, o = (n * 4 + e) * 3, c = (n * 4 + e) * 4;
          P[o] = p.x + rx * a + ux * b; P[o + 1] = p.y + uy * b; P[o + 2] = p.z + rz * a + uz * b;
          C[c] = thick; C[c + 1] = p.seed; C[c + 2] = u; C[c + 3] = p.light;
        }
        n++;
      }
      dust.mesh.isVisible = n > 0;
      if (n || was) { for (let i = n * 12; i < was * 12; i++) P[i] = 0; was = n; writeVertices(dust.mesh, { position: P, color: C }); }
      // ---- stones
      let k = 0;
      for (let i = stones.length - 1; i >= 0; i--) { stones[i].t += f; if (stones[i].t >= stones[i].life) stones.splice(i, 1); }
      for (const s of stones) {
        if (s.t < 0) continue;
        const left = s.life - s.t;
        if (s.up) {
          const g = Math.min(1, s.t / 4), up = (1 - (1 - g) ** 3) * ease(left / 22);
          at.set(s.x, s.high * (up - 0.5) - 0.05, s.z); size.set(s.s, s.high * 1.15, s.s * s.k); B.Quaternion.RotationYawPitchRollToRef(s.b, 0, s.a, q);
        } else {
          s.vy -= 9.8 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
          if (s.y < s.s * 0.35) { s.y = s.s * 0.35; if (s.vy < -0.6) s.vy *= -0.32; else s.vy = 0; s.vx *= 0.6; s.vz *= 0.6; s.spin *= 0.5; }
          s.a += s.spin * dt; s.b += s.spin * 0.6 * dt;
          at.set(s.x, s.y, s.z); const z = s.s * Math.min(1, left / 14); size.set(z, z * s.k, z * 0.8); B.Quaternion.RotationYawPitchRollToRef(s.b, s.a, 0, q);
        }
        B.Matrix.ComposeToRef(size, q, at, m); m.copyToArray(M, k++ * 16);
      }
      rock.isVisible = k > 0; rock.thinInstanceCount = k; if (k) rock.thinInstanceBufferUpdated('matrix');
      // ---- cracks
      for (let i = rifts.length - 1; i >= 0; i--) { rifts[i].t += f; if (rifts[i].t >= rifts[i].life) rifts.splice(i, 1); }
      const had = cracks.mesh.isVisible; cracks.mesh.isVisible = rifts.length > 0;
      if (!rifts.length && !had) return;
      cracks.P.fill(0);
      rifts.forEach((r, i) => {
        const run = Math.min(1.1, r.t / r.run * 1.1), dark = 0.92 * ease((r.life - r.t) / 30);
        for (let j = 0; j <= CSEG; j++) for (let e = 0; e < 2; e++) {
          const o = (i * (CSEG + 1) + j) * 2 + e;
          cracks.P[o * 3] = r.x + r.dir * r.len * j / CSEG; cracks.P[o * 3 + 1] = 0.022; cracks.P[o * 3 + 2] = r.z + (e - 0.5) * r.wide;
          cracks.C[o * 4] = dark; cracks.C[o * 4 + 1] = r.seed; cracks.C[o * 4 + 2] = run; cracks.C[o * 4 + 3] = 1;
        }
      });
      writeVertices(cracks.mesh, { position: cracks.P, color: cracks.C });
    },
    calm() { puffs.length = stones.length = rifts.length = 0; },
  };
}
