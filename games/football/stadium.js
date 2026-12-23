// The stadium at night: grass with its lines, goals, light boards, a round of stands with people, roof and floodlights.
// All of it is made here in code. Eight draw calls: grass, building, crowd, boards, nets, lights, blobs (Low only), sky is the clear colour.
import { APART, PITCH, R } from './ball.js';
import { canvasTexture, CAST, hex, LIGHTS, mason, mesh, shader, TONE } from './paint.js';

const { L, W, GOAL, BAR, DEPTH, BOX, BOXW, SIX, SIXW, SPOT, R10 } = PITCH, F = v => v.toFixed(3);
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function createStadium(B, scene) {
  seed = 7;
  const texture = (...a) => canvasTexture(B, scene, ...a), materials = [];
  const make = (...a) => { const m = shader(B, scene, ...a); materials.push(m); return m; };

  // ---------- Grass ----------
  // Blades in a tile that repeats. r: light and dark blades, g: slow patches, b: clumps
  const blades = texture('blades', 512, 512, (g, w, h) => {
    g.fillStyle = 'rgb(118,128,120)'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 70, up = rnd() < 0.5; for (const a of [-w, 0, w]) for (const b of [-h, 0, h]) { const q = g.createRadialGradient(x + a, y + b, 0, x + a, y + b, r); q.addColorStop(0, up ? 'rgba(118,190,170,.13)' : 'rgba(118,60,80,.13)'); q.addColorStop(1, 'rgba(118,128,120,0)'); g.fillStyle = q; g.fillRect(x + a - r, y + b - r, r * 2, r * 2); } }
    g.globalCompositeOperation = 'source-over'; g.lineCap = 'round';
    for (let i = 0; i < 15000; i++) {
      const x = rnd() * w, y = rnd() * h, l = 5 + rnd() * 11, a = -Math.PI / 2 + (rnd() - 0.5) * 1.5, v = Math.floor(40 + rnd() * 190);
      g.strokeStyle = `rgba(${v},128,${Math.floor(90 + rnd() * 70)},.42)`; g.lineWidth = 0.8 + rnd() * 1.3;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
      if (x > w - 12) { g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    }
  }, { aniso: 8 });
  const grass = make('fbGrass', `
attribute vec3 position; uniform mat4 viewProjection; varying vec3 p;
void main() { p = position; gl_Position = viewProjection * vec4(position, 1.); }`, `
varying vec3 p; uniform sampler2D blades, shade; uniform vec4 area; uniform vec4 ballAt; uniform vec4 ringA, ringB, aimAt; uniform vec3 inkA, inkB, inkAim; uniform float time, soft;
${TONE}
float seg(vec2 a, vec2 b, vec2 q) { vec2 d = b - a; return length(q - a - d * clamp(dot(q - a, d) / dot(d, d), 0., 1.)); }
float box(vec2 q, vec2 h) { vec2 d = abs(q) - h; return abs(length(max(d, 0.)) + min(max(d.x, d.y), 0.)); }
float lines(vec2 q) {
  vec2 a = abs(q);
  float d = box(q, vec2(${F(L)}, ${F(W)}));
  d = min(d, max(a.x, a.y - ${F(W)}));                                                        // half-way line
  d = min(d, abs(length(q) - ${F(R10)}));
  d = min(d, length(q) - .1);
  float in1 = ${F(L)} - a.x;
  d = min(d, max(max(abs(in1 - ${F(BOX)}), a.y - ${F(BOXW)}), -in1)); d = min(d, max(max(abs(a.y - ${F(BOXW)}), in1 - ${F(BOX)}), -in1));
  d = min(d, max(max(abs(in1 - ${F(SIX)}), a.y - ${F(SIXW)}), -in1)); d = min(d, max(max(abs(a.y - ${F(SIXW)}), in1 - ${F(SIX)}), -in1));
  vec2 s = vec2(in1 - ${F(SPOT)}, a.y);
  d = min(d, length(s) - .1);
  d = min(d, max(abs(length(s) - ${F(R10)}), ${F(BOX)} - in1));
  d = min(d, max(abs(length(vec2(in1, a.y - ${F(W)})) - 1.), max(-in1, a.y - ${F(W)})));
  return d;
}
vec4 ring(vec4 r, vec3 ink, vec2 q) {                       // xy place, z: sprint, w: on
  if (r.w < .5) return vec4(0.);
  vec2 d = q - r.xy; float l = length(d * vec2(1., 1.25)), w = fwidth(l) + .012;
  float k = smoothstep(w, 0., abs(l - .62) - .055), glow = exp(-abs(l - .62) * 7.) * (.35 + .35 * r.z + .3 * r.z * sin(time * 9.));
  return vec4(ink, clamp(k + glow * .6, 0., 1.));
}
void main() {
  vec2 q = p.xz;
  vec3 near = texture2D(blades, q * .43).rgb, mid = texture2D(blades, q * .093 + .3).rgb, wide = texture2D(blades, q * .017).rgb;
  float d = length(p - eye), close = smoothstep(46., 7., d);
  vec3 view = normalize(p - eye);
  // Mown to and fro: one way the blades shine, the other way they are dark
  float band = sin(q.x * ${F(Math.PI / (L * 2 / 18))} - 1.5708), way = smoothstep(-.10, .10, band) * 2. - 1.;
  float cross2 = smoothstep(-.1, .1, sin(q.y * ${F(Math.PI / (W * 2 / 10))})) * 2. - 1.;
  float inside = step(abs(q.x), ${F(L + 1.6)}) * step(abs(q.y), ${F(W + 1.6)});
  float light = 1. + inside * (way * (.135 + .05 * view.z) + cross2 * .028);
  vec3 c = mix(vec3(.046, .098, .018), vec3(.066, .126, .024), wide.g);
  c *= light * (.60 + .80 * mix(mid.r, near.r, close)) * (.84 + .36 * mid.g);
  c = mix(c, c * vec3(1.35, 1.1, .8), (wide.b - .4) * .5);
  // Worn in front of the goals and on the spots
  float worn = smoothstep(6.5, 0., length((vec2(${F(L - 1.5)} - abs(q.x), q.y)) * vec2(1.15, 1.))) * smoothstep(.35, .7, mid.g + near.r * .25);
  c = mix(c, vec3(.17, .155, .07) * (.6 + .6 * near.r), worn * .38);
  float e = lines(q), wl = fwidth(e) * .75 + .004, paint = 1. - smoothstep(.05 - min(wl, .05), .05 + wl, e);
  c = mix(c, vec3(.74, .80, .74) * (.78 + .34 * near.r), paint * (.80 + .18 * close) * min(1., .13 / (wl + .03) + .35));
  // Light pools and shadows of two masts
  c *= 1.08 - .34 * smoothstep(14., 62., length(q * vec2(.8, 1.1)));
  vec2 uv = (q - area.xy) / area.zw + .5; float dark = 1.;
  if (soft > 0. && uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) {
    vec2 o = vec2(soft) / area.zw; vec2 s = texture2D(shade, uv).rg * 2.;
    s += texture2D(shade, uv + o * vec2(1., .4)).rg + texture2D(shade, uv + o * vec2(-.4, 1.)).rg + texture2D(shade, uv + o * vec2(-1., -.4)).rg + texture2D(shade, uv + o * vec2(.4, -1.)).rg;
    s /= 6.; dark = 1. - .47 * s.x - .36 * s.y;
  }
  float h = max(0., ballAt.y - ${F(R)}), r = .13 + h * .02, k = exp(-h * .10);
  dark *= 1. - .55 * k * smoothstep(r + .05 + h * .03, r * .4, length(q - ballAt.xz - vec2(${CAST[0].map(F).join()}) * h));
  dark *= 1. - .42 * k * smoothstep(r + .05 + h * .03, r * .4, length(q - ballAt.xz - vec2(${CAST[1].map(F).join()}) * h));
  c *= dark;
  vec4 a = ring(ringA, inkA, q), b = ring(ringB, inkB, q);
  c = mix(c, a.rgb * 1.1, a.a * .9); c = mix(c, b.rgb * 1.1, b.a * .9);
  if (aimAt.w > .5) {
    vec2 g = q - aimAt.xy, dir = vec2(cos(aimAt.z), sin(aimAt.z)); float along = dot(g, dir), off = abs(dot(g, vec2(-dir.y, dir.x)));
    float on = step(.7, along) * smoothstep(9., 3., along) * smoothstep(.13, .09, off) * step(.35, fract(along * .9 - time * 1.4));
    c = mix(c, inkAim, on * .8);
  }
  gl_FragColor = vec4(finish(c, p), 1.);
}`, ['position'], ['area', 'ballAt', 'ringA', 'ringB', 'aimAt', 'inkA', 'inkB', 'inkAim', 'soft'], ['blades', 'shade'], { cull: false });
  grass.setTexture('blades', blades);
  const X = L + APART - 0.1, Z = W + APART - 0.1;
  const pitch = mesh(B, scene, 'grass', grass, { positions: [-X, 0, -Z, X, 0, -Z, X, 0, Z, -X, 0, Z], indices: [0, 1, 2, 0, 2, 3] });

  // ---------- The building: everything hard, one mesh ----------
  const lit = make('fbLit', `
attribute vec3 position, normal; attribute vec4 color; uniform mat4 viewProjection; varying vec3 p, n; varying vec4 c;
void main() { p = position; n = normal; c = color; gl_Position = viewProjection * vec4(position, 1.); }`, `
varying vec3 p, n; varying vec4 c;
${TONE}
void main() {
  vec3 m = normalize(n); m *= sign(dot(m, eye - p)) ;
  float l = .30 + .16 * m.y + .62 * max(0., dot(m, vec3(${LIGHTS[0].join()}))) + .5 * max(0., dot(m, vec3(${LIGHTS[1].join()})));
  gl_FragColor = vec4(finish(c.rgb * mix(l, 1., c.a) * (1. + c.a * 5.), p), 1.);
}`, ['position', 'normal', 'color'], [], [], { cull: false });
  const M = mason(), white = [0.78, 0.8, 0.82], concrete = [0.026, 0.03, 0.04], steel = [0.034, 0.04, 0.055], dark = [0.018, 0.021, 0.03];
  for (const s of [-1, 1]) {
    const x = s * (L + 0.06), r = 0.06;
    for (const z of [-GOAL - r, GOAL + r]) { M.bar([x, 0, z], [x, BAR + r, z], r, white, 12); M.bar([x, BAR, z], [s * (L + 0.75), BAR, z], 0.022, steel, 6); M.bar([s * (L + DEPTH), 0, z], [s * (L + 0.75), BAR, z], 0.022, steel, 6); M.bar([x, 0.02, z], [s * (L + DEPTH), 0.02, z], 0.022, steel, 6); }
    M.bar([x, BAR + r, -GOAL - r * 2], [x, BAR + r, GOAL + r * 2], r, white, 12); M.bar([s * (L + DEPTH), 0.02, -GOAL - r], [s * (L + DEPTH), 0.02, GOAL + r], 0.022, steel, 6);
    for (const z of [-1, 1]) { M.bar([s * L, 0, z * W], [s * L, 1.5, z * W], 0.022, [0.8, 0.72, 0.1], 6); M.quad([s * L, 1.5, z * W], [s * L - s * 0.42, 1.42, z * W + z * 0.1], [s * L - s * 0.42, 1.22, z * W + z * 0.1], [s * L, 1.14, z * W], [0.72, 0.08, 0.03], 0.12); }
  }
  // The path of a row: a rectangle with round corners, d metres outside the boards
  const path = d => {
    const hx = L + APART + 1.6, hz = W + APART + 1.6, r = 5 + d, out = [], N = 7;
    for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI], [1, -1, Math.PI * 1.5]]) for (let i = 0; i <= N; i++) { const a = a0 + i / N * Math.PI / 2; out.push([sx * (hx - 5) + Math.cos(a) * r, sz * (hz - 5) + Math.sin(a) * r]); }
    out.push(out[0]);
    return out;
  };
  // The camera stands on the side of the benches: no upper tier and no roof there, only a front with lit windows
  const open = (a, i) => (a[i][1] + a[i + 1][1]) / 2 < -W - APART && Math.abs(a[i][0] - a[i + 1][0]) > 40;
  const strip = (d0, y0, d1, y1, color, light = 0, high = false) => { const a = path(d0), b = path(d1); for (let i = 0; i < a.length - 1; i++) if (!(high && open(a, i))) M.quad([a[i][0], y0, a[i][1]], [a[i + 1][0], y0, a[i + 1][1]], [b[i + 1][0], y1, b[i + 1][1]], [b[i][0], y1, b[i][1]], color, light); };
  // Two tiers. Row: {d: metres behind the boards, y: height}
  const rows = [];
  const tier = (d, y, n, deep, rise, high = false) => { strip(d - 0.4, y - 1, d - 0.4, y + 0.55, steel, 0, high); strip(d - 0.4, y - 0.05, d + n * deep, y + n * rise - 0.05, concrete, 0, high); for (let i = 0; i < n; i++) rows.push({ d: d + i * deep, y: y + i * rise, high }); return [d + n * deep, y + n * rise]; };
  strip(-1.7, 0.005, 1.4, 0.005, [0.012, 0.03, 0.016]);
  let [d, y] = tier(1.8, 1.1, 17, 0.8, 0.44);
  strip(d, y, d, y + 3.0, dark); strip(d - 0.9, y + 3.0, d, y + 3.0, steel);
  { const z = -(W + APART + 1.6 + d) + 0.05; for (let i = -11; i <= 11; i++) M.quad([i * 4.2 - 1.8, y + 0.7, z], [i * 4.2 + 1.8, y + 0.7, z], [i * 4.2 + 1.8, y + 2.4, z], [i * 4.2 - 1.8, y + 2.4, z], [0.5, 0.42, 0.28], 0.08); }
  const ribbon = { d: d - 0.95, y: y + 2.2 };
  [d, y] = tier(d - 0.2, y + 3.6, 15, 0.8, 0.62, true);
  strip(d, y, d, y + 6.4, dark, 0, true);
  strip(d + 0.2, y + 6.4, d - 15, y + 8.6, dark, 0, true); strip(d + 0.2, y + 6.9, d - 15, y + 9.2, steel, 0, true); strip(d - 15, y + 8.6, d - 15, y + 9.2, steel, 0, true);
  // Lamps under the edge of the roof
  const lamps = [], edge = path(d - 14.4), roof = y + 8.5;
  for (let i = 0; i < edge.length - 1; i++) {
    if (open(edge, i)) continue;
    const [a, b] = [edge[i], edge[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.floor(len / 6));
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, w = Math.min(1.7, len * 0.4); M.quad([x - ux * w, roof - 0.55, z - uz * w], [x + ux * w, roof - 0.55, z + uz * w], [x + ux * w, roof + 0.1, z + uz * w], [x - ux * w, roof + 0.1, z - uz * w], [1, 1, 1], 1); if (len > 6) lamps.push([x, roof - 0.2, z]); }
  }
  // Benches and the way to the changing rooms, on the camera's side
  for (const s of [-1, 1]) { M.box(s * 9, 0, -W - APART - 1, 8, 0.1, 1.6, steel); M.box(s * 9, 0.1, -W - APART - 1.5, 7.6, 0.5, 0.5, [0.05, 0.09, 0.2]); M.box(s * 9, 0, -W - APART - 1.9, 8, 2, 0.08, [0.05, 0.08, 0.12]); }
  const building = mesh(B, scene, 'building', lit, { positions: M.pos, normals: M.nor, colors: M.col, indices: M.idx });

  // ---------- People ----------
  // One quad for a piece of a row, a small picture for every seat. r: shirt, g: skin, b: hair and trousers, by brightness
  const people = texture('people', 512, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const up = i > 7, x = i % 8 * 64 + 32, y = up ? 256 : 128, lean = (rnd() - 0.5) * 6, wide = 17 + rnd() * 5;
      g.save(); g.beginPath(); g.rect(i % 8 * 64 + 1, y - 127, 62, 127); g.clip();
      const body = g.createLinearGradient(x - 24, 0, x + 24, 0); body.addColorStop(0, 'rgb(150,0,0)'); body.addColorStop(0.45, 'rgb(255,0,0)'); body.addColorStop(1, 'rgb(120,0,0)');
      g.fillStyle = body; g.beginPath(); g.moveTo(x - wide, y); g.lineTo(x - wide - 2, y - 52); g.quadraticCurveTo(x - wide + 2, y - 72, x - 7, y - 75); g.lineTo(x + 7, y - 75); g.quadraticCurveTo(x + wide - 2, y - 72, x + wide + 2, y - 52); g.lineTo(x + wide, y); g.fill();
      g.lineWidth = 9; g.lineCap = 'round';
      const arm = s => { g.strokeStyle = 'rgb(190,0,0)'; g.beginPath(); if (up) { g.moveTo(x + s * wide, y - 62); g.lineTo(x + s * (wide + 6), y - 86); g.stroke(); g.strokeStyle = 'rgb(0,220,0)'; g.lineWidth = 7; g.beginPath(); g.moveTo(x + s * (wide + 6), y - 90); g.lineTo(x + s * (wide - 1 + rnd() * 8), y - 112); g.stroke(); } else { g.moveTo(x + s * wide, y - 58); g.lineTo(x + s * (wide + 2), y - 26); g.lineTo(x + s * 8, y - 16); g.stroke(); } g.lineWidth = 9; };
      arm(1); arm(-1);
      g.fillStyle = 'rgb(0,190,0)'; g.fillRect(x - 5 + lean / 2, y - 82, 10, 10); g.fillStyle = 'rgb(0,245,0)'; g.beginPath(); g.ellipse(x + lean, y - 91, 10.5, 13, 0, 0, 7); g.fill();
      g.fillStyle = `rgb(0,0,${150 + Math.floor(rnd() * 100)})`; g.beginPath(); if (i % 5 === 1) { g.ellipse(x + lean, y - 97, 12, 9, 0, Math.PI, 0); g.fillRect(x + lean - 12, y - 98, 24, 4); } else g.ellipse(x + lean, y - 96, 11.5, 10.5, 0, Math.PI * 0.95, Math.PI * 0.05); g.fill();
      g.fillStyle = 'rgb(0,120,0)'; g.fillRect(x + lean - 5, y - 91, 3, 2); g.fillRect(x + lean + 2, y - 91, 3, 2);
      g.restore();
    }
  }, { aniso: 2 });
  people.hasAlpha = true;
  const crowdMat = make('fbCrowd', `
attribute vec3 position; attribute vec2 uv, uv2; uniform mat4 viewProjection; varying vec3 p; varying vec2 t, r;
void main() { p = position; t = uv; r = uv2; gl_Position = viewProjection * vec4(position, 1.); }`, `
varying vec3 p; varying vec2 t, r; uniform sampler2D people; uniform float time, cheer, danger; uniform vec3 shirtA, shirtB, altA, altB; uniform float flash;
${TONE}
void main() {
  float cell = floor(t.x), h = hash(vec2(cell, r.x)), h2 = hash(vec2(cell + 7.3, r.x * 3.1)), h3 = hash(vec2(cell * 1.7, r.x + 9.));
  if (h3 > .955) discard;                                                       // an empty seat
  float mood = max(cheer, danger * .5), up = step(h2, mood * 1.15 - .05), pace = 7. + 3. * h;
  float jump = up * abs(sin(time * pace * .8 + h * 6.28)) * .20 * cheer + .012 * sin(time * (1.2 + h * 2.) + h2 * 6.28);
  vec2 f = vec2(fract(t.x), t.y - jump);
  if (f.y < 0.) discard;
  f.x = clamp(f.x + sin(time * (1. + h) + h2 * 6.) * .02 * (1. + 2. * mood), .02, .98); if (h > .5) f.x = 1. - f.x;
  float pic = floor(h * 7.99);
  vec2 q = vec2((pic + f.x) / 8., (f.y + (up > .5 ? 0. : 1.)) / 2.);
  vec4 s = texture2D(people, q, -.6);
  if (s.a < .45) discard;
  s.rgb /= max(s.a, .01);
  float side = smoothstep(-14., 14., p.x + (h2 - .5) * 22.);
  vec3 fan = side > .5 ? (h2 < .58 ? shirtB : altB) : (h2 < .58 ? shirtA : altA), other = h2 < .3 ? vec3(.42, .44, .47) : h2 < .5 ? vec3(.03, .035, .05) : h2 < .62 ? vec3(.30, .05, .04) : h2 < .75 ? vec3(.04, .09, .26) : h2 < .87 ? vec3(.16, .15, .13) : vec3(.36, .27, .07);
  vec3 shirt = h < .60 ? fan * (.55 + .5 * h3) : other * .8, skin = mix(vec3(.50, .27, .16), vec3(.16, .075, .04), h3), hair = mix(vec3(.02, .014, .01), vec3(.15, .08, .035), step(.7, h2));
  vec3 c = shirt * s.r + skin * s.g + hair * s.b * 1.4;
  // Light falls on the lower rows, the back of the stand is dark. The feet are in the shadow of the row in front
  c *= (.46 - .27 * r.y) * (.30 + .85 * smoothstep(.05, .8, t.y)) * (.8 + .35 * h2);
  float pop = step(.9985, hash(vec2(cell + floor(time * 9.), r.x))) * flash;
  gl_FragColor = vec4(finish(c + pop * 6. * smoothstep(.22, .0, length(f - vec2(.5, .62))), p), 1.);
}`, ['position', 'uv', 'uv2'], ['cheer', 'danger', 'shirtA', 'shirtB', 'altA', 'altB', 'flash'], ['people'], { cull: false });
  crowdMat.setTexture('people', people);
  const C = { positions: [], uvs: [], uvs2: [], indices: [] };
  rows.forEach((row, n) => {
    const a = path(row.d); let u = n * 13.7;
    for (let i = 0; i < a.length - 1; i++) {
      if (row.high && open(a, i)) continue;
      const w = Math.hypot(a[i + 1][0] - a[i][0], a[i + 1][1] - a[i][1]) / 0.56, f = C.positions.length / 3, end = u + w;
      for (const [k, h] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { C.positions.push(a[i + k][0], row.y + h * 1.28, a[i + k][1]); C.uvs.push(k ? end : u, h); C.uvs2.push(n, n / rows.length); }
      C.indices.push(f, f + 1, f + 2, f, f + 2, f + 3); u = end;
    }
  });
  const crowd = mesh(B, scene, 'crowd', crowdMat, C);

  // ---------- Big flags in the stands, waved all match and wildly after a goal ----------
  const flagMat = make('fbFlag', `
attribute vec3 position, normal; attribute vec2 uv, uv2; uniform mat4 viewProjection; uniform float time, wild; varying vec3 p; varying vec2 t; varying float shade, who;
void main() {
  float a = uv2.x * 6.28, s = sin(time * (1.5 + uv2.x) + a) * (.38 + .35 * wild), u = uv.x, wave = sin(u * 5.5 - time * 7. + a) * .16 * u;
  vec3 side = normal, up = normalize(vec3(0., 1., 0.) + side * s), out1 = normalize(side - vec3(0., 1., 0.) * s), deep = cross(side, vec3(0., 1., 0.));
  p = position + up * (1.6 + uv.y * 1.7) + out1 * u * 2.6 + deep * (wave * 2. + .3) - vec3(0., 1., 0.) * u * u * .25;
  t = uv; who = uv2.y; shade = .82 + cos(u * 5.5 - time * 7. + a) * .30 * u; gl_Position = viewProjection * vec4(p, 1.);
}`, `
varying vec3 p; varying vec2 t; varying float shade, who; uniform vec3 shirtA, shirtB, altA, altB;
${TONE}
void main() {
  vec3 a = who < 0. ? shirtA : shirtB, b = who < 0. ? altA : altB; float k = abs(who) < 1.5 ? step(.5, fract(t.x * 2.5)) : abs(who) < 2.5 ? step(.5, t.y) : step(abs(t.x - t.y), .22);
  gl_FragColor = vec4(finish(mix(a, b, k) * shade * .62, p), 1.);
}`, ['position', 'normal', 'uv', 'uv2'], ['shirtA', 'shirtB', 'altA', 'altB', 'wild'], [], { cull: false });
  const FL = { positions: [], normals: [], uvs: [], uvs2: [], indices: [] };
  for (const [n, count] of [[3, 13], [9, 15], [22, 14]]) {
    const row = rows[n], a = path(row.d), long = a.slice(1).map((q, i) => Math.hypot(q[0] - a[i][0], q[1] - a[i][1])), all = long.reduce((x, y) => x + y, 0);
    for (let j = 0; j < count; j++) {
      let at = (j + 0.2 + rnd() * 0.6) / count * all, i = 0; while (i < long.length - 1 && at > long[i]) at -= long[i++];
      if (open(a, i)) continue;                                                        // never in front of the camera
      const k = at / long[i], x = a[i][0] + (a[i + 1][0] - a[i][0]) * k, z = a[i][1] + (a[i + 1][1] - a[i][1]) * k, f = FL.positions.length / 3, seed = rnd(), kind = (x < 0 ? -1 : 1) * (1 + Math.floor(rnd() * 3)), dx = (a[i][0] - a[i + 1][0]) / long[i], dz = (a[i][1] - a[i + 1][1]) / long[i];
      for (let u = 0; u <= 8; u++) for (const v of [0, 1]) { FL.positions.push(x, row.y, z); FL.normals.push(dx, 0, dz); FL.uvs.push(u / 8, v); FL.uvs2.push(seed, kind); if (u < 8 && v === 0) { const q = f + u * 2; FL.indices.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    }
  }
  const flags = mesh(B, scene, 'flags', flagMat, FL);

  // ---------- Boards of light: adverts of things that don't exist ----------
  const ADS = [['CONSOLAK', '#071433', '#7fd4ff'], ['VELORA', '#b3101f', '#ffffff'], ['NIMBO COLA', '#ffcf2e', '#15151a'], ['ORBITEL', '#067a4f', '#ffffff'], ['KOMBAT', '#0c0c10', '#ff8a3c'], ['PIXELFOOT', '#43209c', '#ffffff'], ['TARO TEA', '#0b5d66', '#fff3c4'], ['HELIO', '#f2f4f8', '#1a2a6b']];
  const ads = texture('ads', 2048, 512, (g, w, h) => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) {
      const [text, back, ink] = r === 3 ? ['GOAL!', i % 2 ? '#ffffff' : '#0b1020', i % 2 ? '#0b1020' : '#ffd23c'] : ADS[(i * 2 + r * 3 + (i > 1 ? 1 : 0)) % 8], x = i * w / 4, y0 = r * h / 4;
      const bg = g.createLinearGradient(x, 0, x + w / 4, 0); bg.addColorStop(0, back); bg.addColorStop(1, back); g.fillStyle = bg; g.fillRect(x, y0, w / 4 + 1, h / 4 + 1);
      g.fillStyle = ink; g.globalAlpha = 0.16; g.beginPath(); g.moveTo(x + 380, y0); g.lineTo(x + 512, y0); g.lineTo(x + 512, y0 + 128); g.lineTo(x + 440, y0 + 128); g.fill(); g.globalAlpha = 1;
      g.font = `900 ${i % 2 ? 84 : 78}px system-ui, sans-serif`; g.fillText(text, x + w / 8, y0 + h / 8 + 5, w / 4 - 60);
    }
  }, { aniso: 8 });
  const adMat = make('fbBoards', `
attribute vec3 position, normal; attribute vec2 uv; uniform mat4 viewProjection; varying vec3 p, n; varying vec2 t;
void main() { p = position; n = normal; t = uv; gl_Position = viewProjection * vec4(position, 1.); }`, `
varying vec3 p, n; varying vec2 t; uniform sampler2D ads; uniform float time, party;
${TONE}
void main() {
  if (dot(n, eye - p) < 0.) { gl_FragColor = vec4(finish(vec3(.022, .026, .035) * (.6 + t.y), p), 1.); return; }
  float s = time / 9., k = smoothstep(.90, 1., fract(s)), row = mod(floor(s), 3.), next = mod(row + 1., 3.), v = clamp(t.y, .02, .98);
  if (party > .5) { row = next = 3.; k = 0.; }
  // They roll over from below
  float cut = step(v, k), y = v - k + cut, line = mix(row, next, cut);
  vec3 c = texture2D(ads, vec2(t.x + party * time * .12, (3. - line + y) / 4.)).rgb;
  c = pow(c, vec3(2.2)); float dots = smoothstep(45., 9., length(p - eye)) * .22;
  c *= .92 * (1. - dots * (1. - abs(sin(t.y * 110.)) * abs(sin(t.x * 1750.))));
  gl_FragColor = vec4(finish(c, p), 1.);
}`, ['position', 'normal', 'uv'], ['party'], ['ads'], { cull: false });
  adMat.setTexture('ads', ads);
  const A = { positions: [], normals: [], uvs: [], indices: [] };
  const face = (a, b, n, y0, y1, u0, u1) => { const f = A.positions.length / 3; for (const [q, y, u, v] of [[a, y0, u0, 0], [b, y0, u1, 0], [b, y1, u1, 1], [a, y1, u0, 1]]) { A.positions.push(q[0], y, q[1]); A.normals.push(n[0], 0, n[1]); A.uvs.push(u, v); } A.indices.push(f, f + 1, f + 2, f, f + 2, f + 3); };
  const bx = L + APART, bz = W + APART, per = 26;                 // metres for one picture
  face([-bx, bz], [bx, bz], [0, -1], 0.04, 0.98, 0, bx * 2 / per); face([bx, -bz], [-bx, -bz], [0, 1], 0.04, 0.98, 0, bx * 2 / per);
  for (const s of [-1, 1]) { const e = bz - 0.05; face(s > 0 ? [s * bx, e] : [s * bx, -e], s > 0 ? [s * bx, -e] : [s * bx, e], [-s, 0], 0.04, 0.98, 0.1, 0.1 + e * 2 / per); }
  { const a = path(ribbon.d); let u = 0; for (let i = 0; i < a.length - 1; i++) { if (open(a, i)) continue; const dx = a[i][0] - a[i + 1][0], dz = a[i][1] - a[i + 1][1], l = Math.hypot(dx, dz); face(a[i + 1], a[i], [-(a[i][0] + a[i + 1][0]) / 2 * (Math.abs(dz) / l), -(a[i][1] + a[i + 1][1]) / 2 * (Math.abs(dx) / l)], ribbon.y, ribbon.y + 0.8, u, u + l / 22); u += l / 22; } }
  const boards = mesh(B, scene, 'boards', adMat, A);

  // ---------- Nets ----------
  const netMat = make('fbNet', `
attribute vec3 position; attribute vec2 uv; uniform mat4 viewProjection; varying vec3 p; varying vec2 t;
void main() { p = position; t = uv; gl_Position = viewProjection * vec4(position, 1.); }`, `
varying vec3 p; varying vec2 t;
${TONE}
void main() {
  vec2 g = abs(fract(t) - .5), w = fwidth(t); float px = max(w.x, w.y), k = smoothstep(.5 - .055 - px, .5 - .02, max(g.x, g.y));
  float a = mix(k * .85, .24, smoothstep(.25, .7, px));
  gl_FragColor = vec4(finish(vec3(.72, .75, .78), p), a);
}`, ['position', 'uv'], [], [], { cull: false, needAlphaBlending: true });
  const nets = [-1, 1].map(s => {
    const pos = [], uv = [], idx = [], N = 14;
    const sheet = (a, b, c, d, u, v) => { const f = pos.length / 3; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const p = i / N, q = j / N; for (let k = 0; k < 3; k++) pos.push((a[k] * (1 - p) + b[k] * p) * (1 - q) + (d[k] * (1 - p) + c[k] * p) * q); uv.push(p * u, q * v); } for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const o = f + i * (N + 1) + j; idx.push(o, o + 1, o + N + 1, o + 1, o + N + 2, o + N + 1); } };
    const f = s * (L + 0.06), t = s * (L + 0.75), e = s * (L + DEPTH), g = GOAL + 0.06, h = BAR + 0.04, M = 0.13;
    sheet([f, h, -g], [f, h, g], [t, BAR, g], [t, BAR, -g], g * 2 / M, 0.7 / M); sheet([t, BAR, -g], [t, BAR, g], [e, 0, g], [e, 0, -g], g * 2 / M, 2.75 / M);
    for (const z of [-g, g]) sheet([f, 0, z], [f, h, z], [t, BAR, z], [e, 0, z], BAR / M, 1.3 / M);
    return { net: mesh(B, scene, 'net', netMat, { positions: pos, uvs: uv, indices: idx }, true), base: Float32Array.from(pos), now: Float32Array.from(pos), side: s, t: 99, z: 0, y: 0 };
  });

  // ---------- The glow of the lamps ----------
  const glowMat = make('fbGlow', `
attribute vec3 position; attribute vec2 uv; uniform mat4 viewProjection; uniform vec3 right, up; varying vec2 t;
void main() { t = uv * 2. - 1.; gl_Position = viewProjection * vec4(position + (right * t.x * 1.6 + up * t.y) * 4.6, 1.); }`, `
varying vec2 t; uniform vec3 eye;
void main() { float d = length(t * vec2(1., 1.15)); float g = pow(max(0., 1. - d), 3.) * .55 + exp(-abs(t.y) * 16.) * max(0., 1. - abs(t.x)) * .35; gl_FragColor = vec4(vec3(.80, .90, 1.) * g, g); }`, ['position', 'uv'], ['right', 'up'], [], { cull: false, needAlphaBlending: true });
  glowMat.alphaMode = B.Engine.ALPHA_ADD; glowMat.disableDepthWrite = true;
  const Q = { positions: [], uvs: [], indices: [] };
  for (const q of lamps) { const f = Q.positions.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { Q.positions.push(...q); Q.uvs.push(u, v); } Q.indices.push(f, f + 1, f + 2, f, f + 2, f + 3); }
  const glow = mesh(B, scene, 'glow', glowMat, Q);

  for (const m of [pitch, building, crowd, flags, boards, glow, ...nets.map(n => n.net)]) m.freezeWorldMatrix();

  let cheer = 0, danger = 0, time = 0;
  const colour = c => B.Vector3.FromArray(hex(c));
  return {
    pitch, grass, crowd,
    /** Kits of both teams: the stands wear their colours */
    fans(a, b) { for (const m of [crowdMat, flagMat]) { m.setVector3('shirtA', colour(a.shirt)); m.setVector3('altA', colour(a.alt)); m.setVector3('shirtB', colour(b.shirt)); m.setVector3('altB', colour(b.alt)); } },
    /** The ball hit the net */
    score(ball) { const n = nets[ball[0] > 0 ? 1 : 0]; n.t = 0; n.z = ball[2]; n.y = ball[1]; },
    cheer(v) { cheer = Math.max(cheer, v); },
    /** eye, right, up: the camera. o: {danger 0-1, party: GOAL on the boards, low} */
    update(dt, eye, right, up, o) {
      time += dt; cheer = Math.max(0, cheer - dt / 6); danger += (o.danger - danger) * Math.min(1, dt * 2.5);
      for (const m of materials) { m.setVector3('eye', eye); m.setFloat('time', time % 3600); }
      crowdMat.setFloat('cheer', Math.min(1, cheer)); crowdMat.setFloat('danger', danger); flagMat.setFloat('wild', Math.min(1, cheer)); crowdMat.setFloat('flash', 0.25 + cheer); adMat.setFloat('party', o.party ? 1 : 0);
      glowMat.setVector3('right', right); glowMat.setVector3('up', up);
      for (const n of nets) {
        if (n.t > 1.8) continue;
        n.t += dt;
        const push = Math.exp(-n.t * 2.6) * Math.cos(n.t * 10) * 0.75;
        for (let i = 0; i < n.base.length; i += 3) { const back = Math.max(0, (Math.abs(n.base[i]) - L) / DEPTH), d2 = (n.base[i + 1] - n.y) ** 2 + (n.base[i + 2] - n.z) ** 2; n.now[i] = n.base[i] + n.side * push * back * Math.exp(-d2 * 0.55); n.now[i + 1] = n.base[i + 1] + push * back * 0.1 * Math.exp(-d2 * 0.3); }
        n.net.updateVerticesData('position', n.now);
      }
    },
  };
}
