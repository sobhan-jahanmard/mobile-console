// Football's shaders and small tools for making meshes. Everything on the pitch is drawn with a handful of own shaders, so that one light
// and one tone curve fit all of it and a phone needs about twenty draw calls for the whole stadium with 22 players.
export const TONE = `
uniform vec3 eye;
vec3 finish(vec3 c, vec3 p) {
  float d = length(p - eye);
  c = mix(c, vec3(.030, .046, .080), 1. - exp(-d * .0021));                    // night air
  c *= 1.18;
  c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.);
  return pow(c, vec3(.4545));
}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;
export const HEAD = '#extension GL_OES_standard_derivatives : enable\nprecision highp float;\n';
// Four masts, two of them strong: where the light comes from (towards the light) and its shadow on the grass, metres per metre of height
export const LIGHTS = [[-0.52, 0.76, -0.40], [0.56, 0.72, 0.42]];
export const CAST = LIGHTS.map(([x, y, z]) => [-x / y, -z / y]);

/** shader(name, vertex, fragment, attributes, uniforms, samplers, options) */
export function shader(B, scene, name, vertex, fragment, attributes, uniforms = [], samplers = [], options = {}) {
  B.Effect.ShadersStore[name + 'VertexShader'] = 'precision highp float;\n' + vertex;
  B.Effect.ShadersStore[name + 'FragmentShader'] = HEAD + fragment;
  const m = new B.ShaderMaterial(name, scene, { vertex: name, fragment: name }, { attributes, uniforms: ['viewProjection', 'world', 'eye', 'time', ...uniforms], samplers, ...options });
  m.backFaceCulling = options.cull ?? true;
  return m;
}
export const hex = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

/** Puts boxes, quads and tubes with a colour into one mesh */
export function mason() {
  const pos = [], nor = [], col = [], idx = [];
  function quad(a, b, c, d, color, light = 0) {
    const u = [0, 1, 2].map(i => b[i] - a[i]), v = [0, 1, 2].map(i => d[i] - a[i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, f = pos.length / 3;
    for (const p of [a, b, c, d]) { pos.push(...p); nor.push(n[0] / l, n[1] / l, n[2] / l); col.push(...color, light); }
    idx.push(f, f + 2, f + 1, f, f + 3, f + 2);
  }
  function box(x, y, z, w, h, d, color, light = 0) {
    const [a, b, c, e, f, g] = [x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2];
    quad([a, c, f], [b, c, f], [b, e, f], [a, e, f], color, light); quad([b, c, g], [a, c, g], [a, e, g], [b, e, g], color, light);
    quad([a, c, g], [a, c, f], [a, e, f], [a, e, g], color, light); quad([b, c, f], [b, c, g], [b, e, g], [b, e, f], color, light);
    quad([a, e, f], [b, e, f], [b, e, g], [a, e, g], color, light);
  }
  /** a round bar from a to b */
  function bar(a, b, r, color, n = 10, light = 0) {
    const d = [0, 1, 2].map(i => b[i] - a[i]), l = Math.hypot(...d), w = d.map(v => v / l), side = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    let u = cross(w, side); const m = Math.hypot(...u); u = u.map(v => v / m); const v = cross(w, u), f = pos.length / 3;
    for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, o = [0, 1, 2].map(k => u[k] * Math.cos(t) + v[k] * Math.sin(t)); for (const e of [a, b]) { pos.push(e[0] + o[0] * r, e[1] + o[1] * r, e[2] + o[2] * r); nor.push(...o); col.push(...color, light); } }
    for (let i = 0; i < n; i++) { const k = f + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  return { quad, box, bar, pos, nor, col, idx };
}
export function mesh(B, scene, name, material, { positions, normals, colors, uvs, uvs2, indices }, updatable = false) {
  const m = new B.Mesh(name, scene), d = new B.VertexData();
  Object.assign(d, { positions, indices, normals: normals || null, colors: colors || null, uvs: uvs || null, uvs2: uvs2 || null });
  d.applyToMesh(m, updatable);
  m.material = material; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; m.hasVertexAlpha = false;
  return m;
}
export function canvasTexture(B, scene, name, w, h, draw, { mip = true, wrap = true, aniso = 4 } = {}) {
  const t = new B.DynamicTexture(name, { width: w, height: h }, scene, mip);
  draw(t.getContext(), w, h); t.update(true);
  t.wrapU = t.wrapV = wrap ? B.Texture.WRAP_ADDRESSMODE : B.Texture.CLAMP_ADDRESSMODE; t.anisotropicFilteringLevel = aniso;
  return t;
}
