// Draws the men: 22 players, the referee and his two assistants, all with one shader. The bodies come from assets/player.bin
// (scripts/football-body.py makes it), simple ones are built here when the file is missing. Every bone of everybody lies in one small
// float texture, so a whole team is one draw call. How a man moves is decided in poses.js.
import { CAST, hex, LIGHTS, shader, TONE } from './paint.js';
import { clamp } from './maths.js';
import { BONES, JOINTS } from './rig.js';
import { HAIR, KEEPERS, kitOf, SKINS, squad } from './teams.js';

export const ROWS = 26, REF = 22;                                      // 22 players, referee, two assistants, one spare
const N = BONES.length, LOOK = N * 3, WIDTH = LOOK + 9, FILE = new URL('./assets/player.bin', import.meta.url).href;
const PATTERN = { plain: 0, stripes: 1, hoops: 2, half: 3, sash: 4 }, COLS = 6, CELLS = 5;

let file = null;
export const loadBodies = async () => {
  try {
    const r = await fetch(FILE); if (!r.ok) throw new Error('HTTP ' + r.status);
    const buf = await r.arrayBuffer(), n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    if (Object.keys(head.joints).join() !== Object.keys(JOINTS).join()) throw new Error('other joints');
    file = { head, buf, at: 4 + n };
  } catch (e) { console.warn('football: simple bodies,', e.message); file = null; }
};

// ---------- The simple body ----------
/** Tubes around the bones: what is left when the file did not load. Same data as one mesh of the file */
function simple() {
  const p = [], n = [], ex = [], wi = [], ww = [], idx = [], at = k => JOINTS[k].slice(1), B = k => Object.keys(JOINTS).indexOf(k);
  function tube(a, b, rings, part, b0, b1) {
    const d = [0, 1, 2].map(i => b[i] - a[i]), l = Math.hypot(...d), w = d.map(v => v / l), h = Math.abs(w[2]) > 0.8 ? [0, 1, 0] : [0, 0, 1], cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    let u = cross(h, w); const m = Math.hypot(...u); u = u.map(v => v / m); const v = cross(w, u), f = p.length / 3, S = 10;
    rings.forEach(([t, rx, rz], r) => { for (let i = 0; i < S; i++) { const g = i / S * Math.PI * 2, c = Math.cos(g), s = Math.sin(g), o = [0, 1, 2].map(k => u[k] * c * rx + v[k] * s * rz), e = [0, 1, 2].map(k => u[k] * c / rx + v[k] * s / rz), q = Math.hypot(...e); p.push(...[0, 1, 2].map(k => a[k] + d[k] * t + o[k])); n.push(...e.map(x => x / q)); ex.push(part, 0.85, 0, 0); const k = clamp((t - 0.7) / 0.6, 0, 0.5); wi.push(B(b0), B(b1), 0, 0); ww.push(1 - k, k, 0, 0); if (r) { const x = f + (r - 1) * S, j = (i + 1) % S; idx.push(x + i, x + S + i, x + j, x + j, x + S + i, x + S + j); } } });
  }
  tube([0, 0.86, 0], [0, 1.50, -0.01], [[0, 0.001, 0.001], [0, 0.15, 0.125], [0.3, 0.145, 0.11], [0.75, 0.175, 0.115], [0.92, 0.16, 0.09], [1, 0.05, 0.05]], 1, 'spine', 'chest');
  tube([0, 1.47, -0.015], [0, 1.82, 0.01], [[0, 0.055, 0.055], [0.3, 0.052, 0.055], [0.42, 0.06, 0.075], [0.62, 0.072, 0.09], [0.8, 0.07, 0.088], [0.95, 0.04, 0.05], [1, 0.001, 0.001]], 0, 'head', 'head');
  for (const s of ['L', 'R']) {
    const [sh, el, wr, hip, kn, an, toe] = ['arm', 'fore', 'hand', 'thigh', 'shin', 'foot', 'toe'].map(k => at(k + s)), hand = [0, 1, 2].map(i => wr[i] + (wr[i] - el[i]) * 0.7);
    tube(sh, el, [[-0.15, 0.03, 0.03], [0, 0.072, 0.07], [0.7, 0.065, 0.065], [0.71, 0.04, 0.04]], 1, 'arm' + s, 'arm' + s); tube(sh, el, [[0.6, 0.042, 0.042], [1, 0.036, 0.036]], 0, 'arm' + s, 'fore' + s); tube(el, wr, [[0, 0.037, 0.037], [0.3, 0.04, 0.04], [1, 0.025, 0.025]], 0, 'fore' + s, 'hand' + s); tube(wr, hand, [[0, 0.025, 0.025], [0.5, 0.02, 0.04], [1, 0.008, 0.02]], 0, 'hand' + s, 'hand' + s);
    tube(hip, kn, [[-0.12, 0.09, 0.11], [0.2, 0.1, 0.11], [0.7, 0.1, 0.1], [0.71, 0.06, 0.06]], 2, 'thigh' + s, 'thigh' + s); tube(hip, kn, [[0.6, 0.065, 0.068], [0.95, 0.05, 0.052], [1.05, 0.05, 0.05]], 0, 'thigh' + s, 'shin' + s);
    tube(kn, an, [[-0.02, 0.05, 0.05], [0.25, 0.057, 0.062], [1, 0.035, 0.04]], 3, 'shin' + s, 'foot' + s); tube([an[0], 0.045, an[2] - 0.06], [toe[0], 0.03, toe[2] + 0.07], [[0, 0.01, 0.01], [0.05, 0.035, 0.04], [0.6, 0.042, 0.035], [0.95, 0.03, 0.02], [1, 0.01, 0.01]], 4, 'foot' + s, 'toe' + s);
  }
  return { p: new Float32Array(p), n: new Float32Array(n), ex: new Float32Array(ex), wi: new Float32Array(wi), ww: new Float32Array(ww), idx: new Uint16Array(idx), triangles: idx.length / 3 };
}

// ---------- Shaders ----------
const BEND = `
uniform sampler2D bones;
vec4 cell(float x) { return texture2D(bones, vec2((x + .5) / ${WIDTH}., (who + .5) / ${ROWS}.)); }
void bend(out vec4 a, out vec4 b, out vec4 c) {
  a = b = c = vec4(0.); vec4 w = weight;
  for (int i = 0; i < 4; i++) { if (w.x > .003) { float k = bone.x * 3.; a += cell(k) * w.x; b += cell(k + 1.) * w.x; c += cell(k + 2.) * w.x; } w = w.yzwx; bone4 = bone4.yzwx; }
}`.replace(/bone\.x/g, 'bone4.x').replace('a = b = c = vec4(0.);', 'a = b = c = vec4(0.); vec4 bone4 = bone;');
const MAN_V = `
attribute vec3 position, normal; attribute vec4 extra, bone, weight; attribute float who; uniform mat4 viewProjection;
varying vec3 p, n, o, c1, c2, c3; varying vec4 k; varying vec4 look;
${BEND}
void main() {
  vec4 a, b, c, l0 = cell(${LOOK}.), l1 = cell(${LOOK + 1}.), l2 = cell(${LOOK + 2}.), l3 = cell(${LOOK + 3}.), l4 = cell(${LOOK + 4}.), l5 = cell(${LOOK + 5}.), l6 = cell(${LOOK + 6}.), l7 = cell(${LOOK + 7}.); bend(a, b, c);
  float part = floor(extra.x + .5);
  vec4 q = vec4(position + normal * l2.w * (part > 6.5 || part == 5. ? 0. : part == 0. && position.y > 1.55 ? .3 : 1.), 1.);
  if (position.y > 1.53 && (part == 0. || part == 5. || part == 7.)) {                                    // no two heads alike: jaw, length, nose
    float y = position.y, jaw = smoothstep(1.665, 1.585, y) * smoothstep(1.53, 1.565, y), nose = smoothstep(.024, .006, abs(q.x)) * smoothstep(.088, .108, q.z) * smoothstep(1.634, 1.648, y) * smoothstep(1.698, 1.672, y);
    q.x *= 1. + .075 * l3.w * jaw + .030 * l7.w * smoothstep(1.55, 1.62, y); q.y -= .0060 * l7.w * jaw; q.z += .0065 * l4.w * nose - .003 * l3.w * jaw;
  }
  p = vec3(dot(a, q), dot(b, q), dot(c, q)); n = vec3(dot(a.xyz, normal), dot(b.xyz, normal), dot(c.xyz, normal)); o = position;
  k = vec4(part, extra.y, l0.w, l1.w); look = vec4(l5.w, l6.w, l7.w, l4.w);
  c1 = l5.rgb; c2 = l6.rgb; c3 = l0.rgb;
  if (part == 1.) { c1 = l0.rgb; c2 = l1.rgb; c3 = l4.rgb; } else if (part == 2.) { c1 = l2.rgb; c2 = l0.rgb; c3 = l4.rgb; } else if (part == 3.) { c1 = l3.rgb; c2 = l1.rgb; } else if (part == 4.) { c1 = l7.rgb; c2 = l4.rgb; } else if (part == 5.) c1 = l6.rgb; else if (part == 6.) { c1 = vec3(.80, .82, .84); c2 = l0.rgb; } else if (part == 7.) c1 = l1.rgb;
  gl_Position = viewProjection * vec4(p, 1.);
}`;
const MAN_F = `
varying vec3 p, n, o, c1, c2, c3; varying vec4 k, look; uniform sampler2D prints, faces, weave; uniform float fine; uniform vec3 sky;
${TONE}
void main() {
  float part = floor(k.x + .5), ao = k.y, wet = 0., gloss = 18., sheen = 0., skin = 0.; vec3 m = normalize(n), v = normalize(eye - p), c = c1;
  float arm = length(vec2(abs(o.x) - .178, o.y - 1.448)) * step(.18, abs(o.x));                              // along the arm from the shoulder
  if (part == 0.) {
    skin = 1.;
    if (o.y > 1.52 && abs(o.x) < .12) {                                                                    // the face is a drawing, seen from the front
      vec2 f = vec2(o.x / .2 + .5, (o.y - 1.545) / .29); vec4 t = texture2D(faces, vec2((f.x + look.x) * .25, f.y)); float front = smoothstep(-.01, .035, o.z);
      t = mix(vec4(0., 1., 0., 0.), t, front); float ang = degrees(atan(abs(o.x), o.z + .012));
      float line = ang < 50. ? 1.757 - ang * ang * .00001 : ang < 80. ? mix(1.735, 1.672, (ang - 50.) / 30.) : ang < 110. ? 1.692 : mix(1.665, 1.606, clamp((ang - 110.) / 45., 0., 1.));
      float scalp = smoothstep(-.004, .007, o.y - line) * (abs(o.x) > .0745 && ang < 112. && o.y < 1.71 ? 0. : 1.);
      c *= t.g; c = mix(c, c1 * vec3(.80, .42, .40), t.b * .8); c = mix(c, c2 * .9 + c1 * .05, clamp(t.r * .92, 0., 1.)); c = mix(c, vec3(t.g * t.g * .8), t.a); skin *= 1. - t.a;
      c = mix(c, c2 * .8 + c1 * .1, scalp * .93); skin *= 1. - scalp * .8; wet = .35 * (1. - scalp) + t.a;
    } else if (look.y > .5 && arm > .1) { c = arm > .53 ? c1 : c3 * (arm > .515 ? .75 : 1.); skin = arm > .53 ? 1. : 0.; }     // the keeper's long sleeves
    else wet = .3;
  } else if (part == 1.) {
    // Pattern of the team: 1 stripes, 2 hoops, 3 halves, 4 sash. The sleeves stay plain
    float body = 1. - smoothstep(.165, .175, abs(o.x) - max(0., 1.36 - o.y) * .1), t = 0., w = fwidth(o.x) + .0006, h = fwidth(o.y) + .0006, back = step(m.z * 0. + o.z, -.012);
    if (k.z < 1.5 && k.z > .5) { float s = abs(fract(o.x / .118 + .5) - .5) * .118; t = smoothstep(.0295 - w, .0295 + w, s); }
    else if (k.z < 2.5 && k.z > 1.5) { float s = abs(fract(o.y / .125) - .5) * .125; t = smoothstep(.021 + h, .021 - h, s); }
    else if (k.z < 3.5 && k.z > 2.5) t = smoothstep(-w, w, o.x * (back > .5 ? -1. : 1.));
    else if (k.z > 3.5) { float s = (o.x * (back > .5 ? -1. : 1.) + (o.y - 1.17) * .62) * .85; t = smoothstep(.047 + w, .047 - w, abs(s)); }
    c = mix(c1, c2, t * body);
    float cuff = smoothstep(.188, .191, arm) * step(1.0, o.y) * step(.2, abs(o.x)), collar = smoothstep(.108, .102, length(vec3(o.x, (o.y - 1.52) * 1.15, o.z - .012))); c = mix(c, c2, max(cuff, collar));
    // Number and name
    float cx = mod(k.w, ${COLS}.), cy = floor(k.w / ${COLS}.); vec2 u = back > .5 ? vec2(.5 + o.x / .34, (o.y - 1.03) / .40) : vec2(.5 - (o.x - .066) / .15, (o.y - 1.285) / .18);
    if (u.x > .02 && u.x < .98 && u.y > .02 && u.y < .98 && (back > .5 || u.y < .68) && k.w >= 0.) { vec4 t = texture2D(prints, (vec2(cx, cy) + u) / vec2(${COLS}., ${CELLS}.)); float edge = smoothstep(.10, .42, t.g), ink = smoothstep(.38, .62, t.r); if (back > .5) c = mix(c, c1, edge * step(.5, k.z)); c = mix(c, c3, ink); }
    vec2 crest = vec2(o.x + .068, o.y - 1.352) / .021; if (back < .5) { float r = max(abs(crest.x), crest.y > 0. ? abs(crest.y) : abs(crest.y) * .8 + crest.x * crest.x * .55); c = mix(c, c3, smoothstep(1., .85, r)); c = mix(c, mix(c2, c1, step(0., crest.x * crest.y)), smoothstep(.78, .66, r)); }
    sheen = .5; gloss = 10.;
  } else if (part == 2.) { float s = abs(o.x) - .17 + max(0., .95 - o.y) * .02; c = mix(c1, c2, smoothstep(.028, .031, o.x * sign(o.x) - .148 - (.93 - o.y) * .13) * .9); sheen = .4; gloss = 10.;
    vec2 u = vec2(.5 - (o.x - .125) / .12, (o.y - .665) / .115); if (o.z > 0. && u.x > .02 && u.x < .98 && u.y > .1 && u.y < .66) { vec4 t = texture2D(prints, (vec2(mod(k.w, ${COLS}.), floor(k.w / ${COLS}.)) + u) / vec2(${COLS}., ${CELLS}.)); c = mix(c, c1.g > .35 ? c2 : vec3(.85), smoothstep(.38, .62, t.r)); } }
  else if (part == 3.) { c = mix(c1, c2, smoothstep(.447, .449, o.y) + smoothstep(.0045, .0035, abs(o.y - .437))); c *= .93 + .07 * sin(o.y * 900.) * fine; gloss = 6.; }
  else if (part == 4.) { float s = smoothstep(.022, .019, o.y); c = mix(c1, c2 * .8, s); float st = smoothstep(.006, .004, abs(abs(o.y - .055 + (o.z - .02) * .25) - .009)) * step(.03, abs(abs(o.x) - .108)) * step(-.03, o.z) * step(o.z, .06); c = mix(c, c2, st); wet = .8; gloss = 40.; }
  else if (part == 5.) { sheen = .1; gloss = 12.; wet = .04; float s = texture2D(weave, vec2(atan(o.x, o.z + .02) * 1.6, o.y * 5.)).b; c *= .72 + .56 * s; }
  else if (part == 6.) { float s = step(.5, fract(arm * 24.)); c = mix(c1, c2, smoothstep(.02, .03, arm - .60) * (.35 + .65 * s)); gloss = 14.; }
  // Creases in the cloth, from a tile, bent into the surface
  if (part == 1. || part == 2.) {
    vec2 u = part == 1. ? vec2(o.x * 1.9 + o.z * 1.6, o.y * 1.5) : vec2(o.x * 2.4 + o.z * 2., o.y * 1.4 + .4); vec2 g = (texture2D(weave, u).rg - .5) * (part == 1. ? mix(.45, .95, smoothstep(1.25, 1., o.y)) : .8);
    vec3 dx = dFdx(p), dy = dFdy(p), r1 = cross(dy, m), r2 = cross(m, dx); vec2 du = dFdx(u), dv = dFdy(u); vec3 T = r1 * du.x + r2 * dv.x, U = r1 * du.y + r2 * dv.y; float s = inversesqrt(max(max(dot(T, T), dot(U, U)), 1e-12)); m = normalize(m - (T * g.x + U * g.y) * s * .55);
  }
  // Two strong masts and two weaker ones opposite, light from the stands above and from the grass below
  vec3 A = vec3(${LIGHTS[0].join()}), B = vec3(${LIGHTS[1].join()}); float a = dot(m, A), b = dot(m, B), wrap = skin * .34;
  vec3 warm = mix(vec3(1.), vec3(1.10, .93, .86), skin);
  float la = max(0., (a + wrap) / (1. + wrap)), lb = max(0., (b + wrap) / (1. + wrap)), lc = max(0., dot(m, vec3(-.55, .66, .50))) + max(0., dot(m, vec3(.50, .66, -.56)));
  vec3 light = vec3(1.02, 1.03, 1.06) * (la * .98 + lb * .74 + lc * .26) + mix(vec3(.050, .098, .040), vec3(.16, .185, .235), m.y * .5 + .5) * (1.25 + .75 * skin);
  light *= mix(1., ao, .88 - .30 * skin); light = mix(light, light * warm, skin * (1. - smoothstep(0., .7, la)));
  vec3 col = c * light;
  float f = pow(1. - max(0., dot(m, v)), 4.);
  vec3 h1 = normalize(A + v), h2 = normalize(B + v); float sp = pow(max(0., dot(m, h1)), gloss) * step(0., a) + .75 * pow(max(0., dot(m, h2)), gloss) * step(0., b);
  col += ao * (sp * (.035 + wet * .16) * (gloss + 8.) * .06 + f * (.05 + sheen * .12 + skin * .05) * (.35 + .65 * max(0., m.y + .5))) * mix(vec3(1.), c * 2.2, sheen * .7);
  gl_FragColor = vec4(finish(col, p), 1.);
}`;
const SHADE_V = `
attribute vec3 position, normal; attribute vec4 extra, bone, weight; attribute float who; uniform vec4 area; varying float side;
float man; ${BEND.replace(/who/g, 'man')}
void main() {
  side = step(${ROWS}. - .5, who); man = who - side * ${ROWS}.; vec4 a, b, c; bend(a, b, c); vec4 q = vec4(position, 1.); vec3 p = vec3(dot(a, q), max(0., dot(b, q)), dot(c, q));
  vec2 g = p.xz + p.y * (side > .5 ? vec2(${CAST[1].join()}) : vec2(${CAST[0].join()})); gl_Position = vec4((g - area.xy) / area.zw * 2., .5, 1.);
}`;

// ---------- Pictures ----------
/** Names and numbers, one cell for every shirt. Red: letters, green: letters with a wide edge */
function drawPrints(g, w, h, people, fa) {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const cw = w / COLS, ch = h / CELLS;
  people.forEach((m, i) => {
    if (!m) return;
    g.save(); g.translate(i % COLS * cw, h - (Math.floor(i / COLS) + 1) * ch); g.beginPath(); g.rect(0, 0, cw, ch); g.clip();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const word = (t, y, px, lw, style, most) => { g.font = style.replace('$', px); const s = Math.min(1, most / g.measureText(t).width); g.save(); g.translate(cw / 2, y); g.scale(s, 1); g.strokeStyle = '#0f0'; g.lineWidth = lw; g.strokeText(t, 0, 0); g.fillStyle = '#ff0'; g.fillText(t, 0, 0); g.restore(); };
    word(m.name, ch * 0.125, fa ? 46 : 38, 12, fa ? '700 $px Vazirmatn, Tahoma, sans-serif' : '700 $px "Arial Narrow", Arial, sans-serif', cw * 0.84); word(String(m.n), ch * 0.62, 176, 20, '900 $px "Arial Black", Arial, sans-serif', cw * 0.78);
    g.restore();
  });
}
/** Four faces beside each other. Red: brows and beard, green: light and dark, blue: lips, alpha is kept in a second pass */
function drawFaces(size) {
  const c = document.createElement('canvas'); c.width = size * 4; c.height = size; const g = c.getContext('2d', { willReadFrequently: true }), H = size, X = x => (x / 0.2 + 0.5) * size, Y = y => size - (y - 1.545) / 0.29 * size, S = d => d / 0.2 * size;
  const paint = (f) => { g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, H); for (let i = 0; i < 4; i++) { g.save(); g.beginPath(); g.rect(i * size, 0, size, H); g.clip(); g.translate(i * size, 0); f(i); g.restore(); } return g.getImageData(0, 0, c.width, H).data; };
  const el = (x, y, rx, ry, fill, rot = 0, blur = 0) => { g.filter = blur ? `blur(${blur}px)` : 'none'; g.fillStyle = fill; g.beginPath(); g.ellipse(X(x), Y(y), S(rx), S(ry), rot, 0, 7); g.fill(); g.filter = 'none'; }, line = (pts, w, col, blur = 0) => { g.filter = blur ? `blur(${blur}px)` : 'none'; g.strokeStyle = col; g.lineWidth = S(w); g.lineCap = 'round'; g.beginPath(); g.moveTo(X(pts[0]), Y(pts[1])); g.quadraticCurveTo(X(pts[2]), Y(pts[3]), X(pts[4]), Y(pts[5])); g.stroke(); g.filter = 'none'; };
  const k = size / 256;
  const hair = paint(i => {
    for (const s of [-1, 1]) { line([s * 0.0135, 1.7000, s * 0.029, 1.7075, s * 0.0475, 1.6990], 0.0055, '#fff', 1.6 * k); line([s * 0.0155, 1.7005, s * 0.027, 1.7060, s * 0.040, 1.7030], 0.0060, '#ddd', 1.2 * k); }
    if (i === 1 || i === 3) {                                                                                 // stubble or a full beard
      const a = i === 3 ? '#cfcfcf' : '#3c3c3c', b = 5 * k; g.filter = `blur(${b}px)`; g.fillStyle = a; g.beginPath(); g.moveTo(X(-0.078), Y(1.675)); g.lineTo(X(-0.062), Y(1.672)); g.quadraticCurveTo(X(-0.047), Y(1.622), X(-0.028), Y(1.629)); g.quadraticCurveTo(X(0), Y(1.640), X(0.028), Y(1.629)); g.quadraticCurveTo(X(0.047), Y(1.622), X(0.062), Y(1.672)); g.lineTo(X(0.078), Y(1.675)); g.lineTo(X(0.07), Y(1.55)); g.lineTo(X(-0.07), Y(1.55)); g.fill(); g.filter = 'none'; el(0, 1.6135, 0.027, 0.0100, '#000', 0, 2 * k);
    } else if (i === 2) { g.filter = `blur(${7 * k}px)`; g.fillStyle = '#121212'; g.fillRect(X(-0.055), Y(1.627), S(0.11), S(0.05)); g.filter = 'none'; el(0, 1.6135, 0.028, 0.011, '#000', 0, 2 * k); }
  });
  const light = paint(i => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, size, H); g.globalCompositeOperation = 'multiply';
    for (const s of [-1, 1]) { el(s * 0.032, 1.688, 0.023, 0.012, '#d2bcb5', 0, 7 * k); el(s * 0.031, 1.6715, 0.017, 0.004, '#e6d6cf', s * -0.15, 4 * k); el(s * 0.0085, 1.6420, 0.0050, 0.0026, '#4a2c26', s * 0.3, 1.4 * k); el(s * 0.045, 1.655, 0.02, 0.014, '#ffe2da', 0, 9 * k); }
    el(0, 1.601, 0.013, 0.003, '#dcbcb2', 0, 3 * k); line([-0.0275, 1.6138, 0, 1.6146, 0.0275, 1.6138], 0.0019, '#4d2620', 0.9 * k);
    g.globalCompositeOperation = 'source-over';
    for (const s of [-1, 1]) {
      g.save(); g.beginPath(); g.moveTo(X(s * 0.0185), Y(1.6822)); g.quadraticCurveTo(X(s * 0.031), Y(1.6925), X(s * 0.0465), Y(1.6845)); g.quadraticCurveTo(X(s * 0.034), Y(1.6775), X(s * 0.0185), Y(1.6822)); g.clip(); g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, size, H); el(s * 0.0325, 1.6850, 0.0062, 0.0066, '#4a4a4a'); el(s * 0.0325, 1.6850, 0.0030, 0.0032, '#080808'); el(s * 0.0325 - 0.002, 1.6872, 0.0013, 0.0013, '#fff'); g.restore();
      line([s * 0.0175, 1.6825, s * 0.031, 1.6935, s * 0.0478, 1.6845], 0.0022, '#160e0c', 0.7 * k); line([s * 0.0200, 1.6812, s * 0.034, 1.6765, s * 0.0462, 1.6842], 0.0010, '#77554c', 0.8 * k);
    }
  });
  const lips = paint(() => { el(0, 1.6182, 0.0245, 0.0044, '#ddd', 0, 1.6 * k); el(0, 1.6088, 0.0215, 0.0054, '#ccc', 0, 1.8 * k); });
  const eyes = paint(() => { for (const s of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(X(s * 0.0180), Y(1.6822)); g.quadraticCurveTo(X(s * 0.031), Y(1.6938), X(s * 0.0475), Y(1.6845)); g.quadraticCurveTo(X(s * 0.034), Y(1.6765), X(s * 0.0180), Y(1.6822)); g.fill(); } });
  const out = new Uint8Array(c.width * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < c.width; x++) { const a = (y * c.width + x) * 4, b = ((H - 1 - y) * c.width + x) * 4; out[b] = hair[a]; out[b + 1] = light[a + 1]; out[b + 2] = lips[a]; out[b + 3] = eyes[a]; }
  return { data: out, w: c.width, h: H };
}
/** Creases as slopes in red and green, strands of hair in blue. Fits together at the edges */
function drawWeave(n) {
  const h = new Float32Array(n * n), g = new Float32Array(17 * 64); let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; for (let i = 0; i < g.length; i++) g[i] = rnd();
  const noise = (x, y, f, o) => { x *= f; y *= f; const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), at = (p, q) => g[(((p % f) + f) % f * 31 + ((q % f) + f) % f * 17 + o * 101) % g.length]; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = x / n, b = y / n, w = noise(a, b, 4, 1) * 0.35, r = (f, o) => 1 - Math.abs(noise(a + w, b + w * 0.5, f, o) * 2 - 1); h[y * n + x] = r(5, 2) ** 2 * 1 + r(9, 3) ** 2 * 0.45 + r(16, 4) * 0.12; }
  const out = new Uint8Array(n * n * 4), at = (x, y) => h[(y + n) % n * n + (x + n) % n], b = v => clamp(Math.round(128 + v * n * 0.055 * 127), 0, 255);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, s = noise(x / n, y / n * 0.12, 48, 6) * 0.6 + noise(x / n, y / n * 0.2, 23, 7) * 0.4; out[i] = b((at(x + 1, y) - at(x - 1, y)) / 2); out[i + 1] = b((at(x, y + 1) - at(x, y - 1)) / 2); out[i + 2] = s * 255; out[i + 3] = 255; }
  return out;
}

export function createPlayers(B, scene, { lang = 'fa' } = {}) {
  const engine = scene.getEngine(), data = new Float32Array(WIDTH * ROWS * 4), raw = (d, w, h, type, sampling, mip = false) => B.RawTexture.CreateRGBATexture(d, w, h, scene, mip, false, sampling, type);
  const bones = raw(data, WIDTH, ROWS, B.Engine.TEXTURETYPE_FLOAT, B.Texture.NEAREST_SAMPLINGMODE); bones.wrapU = bones.wrapV = B.Texture.CLAMP_ADDRESSMODE;
  const prints = new B.DynamicTexture('prints', { width: COLS * 256, height: CELLS * 256 }, scene, true); prints.wrapU = prints.wrapV = B.Texture.CLAMP_ADDRESSMODE; prints.anisotropicFilteringLevel = 4;
  const F = drawFaces(384), faces = raw(F.data, F.w, F.h, B.Engine.TEXTURETYPE_UNSIGNED_BYTE, B.Texture.TRILINEAR_SAMPLINGMODE, true); faces.wrapU = faces.wrapV = B.Texture.CLAMP_ADDRESSMODE;
  const weave = raw(drawWeave(256), 256, 256, B.Engine.TEXTURETYPE_UNSIGNED_BYTE, B.Texture.TRILINEAR_SAMPLINGMODE, true); weave.wrapU = weave.wrapV = B.Texture.WRAP_ADDRESSMODE;
  const mat = shader(B, scene, 'fbMan', MAN_V, MAN_F, ['position', 'normal', 'extra', 'bone', 'weight', 'who'], ['fine', 'sky'], ['bones', 'prints', 'faces', 'weave']);
  mat.setTexture('bones', bones); mat.setTexture('prints', prints); mat.setTexture('faces', faces); mat.setTexture('weave', weave); mat.setFloat('fine', 1);
  const dark = shader(B, scene, 'fbShade', SHADE_V, 'varying float side; void main() { gl_FragColor = vec4(1. - side, side, 0., 1.); }', ['position', 'normal', 'extra', 'bone', 'weight', 'who'], ['area'], ['bones'], { cull: false, needAlphaBlending: true });
  dark.setTexture('bones', bones); dark.alphaMode = B.Engine.ALPHA_ONEONE; dark.disableDepthWrite = true; dark.depthFunction = B.Engine.ALWAYS;

  // ---------- Meshes ----------
  const sets = {}, FL = B.VertexBuffer;
  function batch(name, g, material, most) {
    const m = new B.Mesh(name, scene), who = new Float32Array(most), buf = new FL(engine, who, 'who', true, false, 1, true);
    for (const v of g.buffers) m.setVerticesBuffer(v, false); m.setVerticesBuffer(buf, false); m.setIndices(g.idx, g.vertices);
    m.material = material; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; m.setEnabled(false);
    return { m, triangles: g.triangles, n: 0, add(i) { if (this.n < most) who[this.n++] = i; }, done() { m.setEnabled(this.n > 0); m.forcedInstanceCount = this.n; if (this.n) buf.update(who); } };
  }
  const geo = {};
  if (file) {
    for (const m of file.head.meshes) {
      const S = file.head.stride, bytes = new Uint8Array(file.buf, file.at + m.at, m.vertices * S), b = new B.Buffer(engine, bytes, false, S, false, false, true), vb = (kind, at, size, type, normalized) => new FL(engine, b, kind, false, false, S, false, at, size, type, normalized, true);
      // 16 bit places are scaled in the shader's bones, see scale() below
      geo[m.name] = { vertices: m.vertices, triangles: m.triangles, idx: new Uint16Array(file.buf.slice(file.at + m.at + m.vertices * S, file.at + m.at + m.vertices * S + m.triangles * 6)), buffers: [vb('position', 0, 3, FL.SHORT, true), vb('extra', 6, 2, FL.UNSIGNED_BYTE, false), vb('normal', 8, 3, FL.BYTE, true), vb('bone', 12, 4, FL.UNSIGNED_BYTE, false), vb('weight', 16, 4, FL.UNSIGNED_BYTE, true)] };
    }
  } else {
    const s = simple(), vb = (kind, a, size) => new FL(engine, a, kind, false, false, size);
    geo.body2 = geo.body1 = geo.body0 = { vertices: s.p.length / 3, triangles: s.triangles, idx: s.idx, buffers: [vb('position', s.p, 3), vb('normal', s.n, 3), vb('extra', s.ex, 4), vb('bone', s.wi, 4), vb('weight', s.ww, 4)] };
  }
  const unit = file ? 32767 / file.head.scale : 1, ambient = file ? 1 / 255 : 1;
  for (const src of ['fbManVertexShader', 'fbShadeVertexShader']) B.Effect.ShadersStore[src] = B.Effect.ShadersStore[src].replace('void main() {', `void main() { vec3 spot = position * ${unit.toFixed(6)};`).replace(/vec4\(position/g, 'vec4(spot').replace(/position\.y/g, 'spot.y').replace(/o = position/g, 'o = spot').replace(/extra\.y/g, `(extra.y * ${ambient.toFixed(7)})`);
  for (const [k, g] of Object.entries(geo)) sets[k] = batch(k, g, mat, ROWS);

  // ---------- Shadows: everybody pressed flat along the light, twice ----------
  const map = new B.RenderTargetTexture('shade', { width: 1152, height: 720 }, scene, false, true, B.Engine.TEXTURETYPE_UNSIGNED_BYTE, false, B.Texture.BILINEAR_SAMPLINGMODE, false);
  map.clearColor = new B.Color4(0, 0, 0, 1); map.wrapU = map.wrapV = B.Texture.CLAMP_ADDRESSMODE; map.ignoreCameraViewport = true;
  const cast = batch('cast', geo.body2, dark, ROWS * 2); cast.m.layerMask = 0x10000000; map.renderList = [cast.m]; map.refreshRate = 1;
  const area = new B.Vector4(0, 0, 60, 38);

  // ---------- Who is who ----------
  let key = '', men = [];
  function dress(teams) {
    const next = teams.map(t => t.ch + '.' + (t.sk ? 1 : 0)).join('|');
    if (next === key) return; key = next; men = [];
    const put = (row, cell, rgb, a) => { const i = (row * WIDTH + LOOK + cell) * 4; data.set(rgb, i); data[i + 3] = a; }, look = (row, kit, m, o) => {
      const [skin, hair, style, , build] = m.look, long = o.keeper ? 1 : 0;
      put(row, 0, hex(kit.shirt), PATTERN[kit.pattern] || 0); put(row, 1, hex(kit.alt), o.print ?? row); put(row, 2, hex(kit.shorts), clamp((build - 1) * 0.10, -0.006, 0.012)); put(row, 3, hex(kit.socks), Math.sin(row * 2.4 + 1)); put(row, 4, hex(kit.ink), Math.sin(row * 1.7 + 4));
      put(row, 5, hex(SKINS[skin]), o.face); put(row, 6, hex(HAIR[hair]), long); put(row, 7, hex(o.boot), Math.sin(row * 3.9 + 2));
      men[row] = { tall: m.look[3], hair: file ? style : 1, keeper: !!o.keeper, name: m };
    };
    const BOOTS = ['#16181d', '#f2f2f2', '#ff5a1f', '#16181d', '#2ce0c8', '#e8ff3a', '#16181d', '#ff2f6d'];
    teams.forEach((t, side) => { const kit = kitOf(t.ch, t.sk); squad(t.ch).players.forEach((m, i) => look(side * 11 + i, i ? kit : KEEPERS[side], m, { keeper: !i, face: (i * 7 + side * 3 + m.look[1]) % 4, boot: BOOTS[(i * 3 + side) % 8] })); });
    const black = { shirt: '#15181d', alt: '#e8ff3a', pattern: 'plain', shorts: '#15181d', socks: '#15181d', ink: '#e8ff3a' };
    for (let i = 0; i < 4; i++) look(REF + i, black, { look: [[2, 0, 4, 5][i], i, [0, 1, 0, 1][i], 1, 1] }, { face: [1, 0, 2, 0][i], boot: '#16181d', print: -1 });
    prints.getContext(); drawPrints(prints.getContext(), COLS * 256, CELLS * 256, men.map((m, i) => i < 22 ? { n: m.name.n, name: lang === 'en' ? m.name.en.toUpperCase() : m.name.fa } : null), lang !== 'en'); prints.update(true);
  }

  let quality = 3, triangles = 0;
  const near = [];
  /** eye: the camera, tall: pixels of one metre at one metre away, count: how many rows are in use */
  function draw({ eye, tall, count, spots, focus, wide }) {
    bones.update(data);
    for (const k in sets) sets[k].n = 0; cast.n = 0; near.length = 0; triangles = 0;
    for (let i = 0; i < count; i++) { const [x, , z, off] = spots[i]; if (!off) near.push([tall / Math.max(1, Math.hypot(x - eye.x, eye.y - 1, z - eye.z)), i]); }
    near.sort((a, b) => b[0] - a[0]);
    near.forEach(([px, i], rank) => {
      const l = quality > 2 ? (px > 150 && rank < 3 ? 0 : px > 26 && rank < 18 ? 1 : 2) : quality > 1 ? (px > 220 && rank < 3 ? 0 : px > 40 ? 1 : 2) : px > 80 && rank < 8 ? 1 : 2, m = men[i];
      sets['body' + l].add(i); if (l < 2) { if (m.hair !== 1) sets[`hair${m.hair}.${l}`]?.add(i); if (m.keeper) sets['gloves' + l]?.add(i); }
      if (quality >= 2) { cast.add(i); cast.add(i + ROWS); }
    });
    for (const k in sets) { sets[k].done(); triangles += sets[k].n * sets[k].triangles; } cast.done(); triangles += cast.n * cast.triangles;
    if (quality >= 2) { area.set(focus.x, focus.z, wide, wide * 720 / 1152); dark.setVector4('area', area); map.render(); }
    mat.setVector3('eye', eye);
  }
  dress([{ ch: '', sk: 0 }, { ch: '', sk: 1 }]);
  return {
    dress, draw, data, map, area, WIDTH, get men() { return men; }, set quality(q) { quality = q; mat.setFloat('fine', q > 1 ? 1 : 0); }, get quality() { return quality; }, get triangles() { return triangles; }, simple: !file,
    ready: () => mat.isReady(sets.body2.m) && dark.isReady(cast.m),
  };
}
