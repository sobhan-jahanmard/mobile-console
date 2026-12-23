// What lies over the picture: score, clock, names, stamina, power bar, notices and the radar. Words are Babylon GUI and change rarely;
// everything that moves (radar, bars, arrows) is one small mesh of its own, so the words are not drawn again 60 times a second.
import { PITCH } from './ball.js';
import { mesh, shader } from './paint.js';
import { clamp } from './maths.js';

const { L, W, BOX, BOXW } = PITCH, FONT = 'Vazirmatn, Tahoma, "Noto Sans Arabic", system-ui, sans-serif', MAX = 72;
const rgb = h => { const m = /^#([0-9a-f]{6})$/i.exec(h || ''); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255) : [1, 1, 1]; };

export function createHud(B, scene, opts) {
  const G = B.GUI;
  let w = 1920, h = 1080, phones = false, unit = 1;                    // the page is always 1080 high, however wide
  const digits = v => opts.lang === 'en' ? String(v) : String(v).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]), say = (en, fa) => opts.lang === 'en' ? en : fa;

  // ---------- Shapes ----------
  // form: half width, half height, radius, border (0: filled, -1: a triangle that points down)
  const mat = shader(B, scene, 'fbHud', `
attribute vec3 position; attribute vec4 color, rect, form; uniform vec2 page; varying vec4 c, f; varying vec2 q;
void main() { q = position.xy * (form.xy + 2.); c = color; f = form; vec2 at = (rect.xy + q) / page * 2. - 1.; gl_Position = vec4(at.x, -at.y, 0., 1.); }`, `
varying vec4 c, f; varying vec2 q;
void main() {
  float d;
  if (f.w < 0.) { vec2 p = vec2(abs(q.x), q.y); d = max(dot(p - vec2(f.x, -f.y), normalize(vec2(f.y * 2., f.x))), -q.y - f.y); }
  else { vec2 b = abs(q) - f.xy + f.z; d = length(max(b, 0.)) + min(max(b.x, b.y), 0.) - f.z; if (f.w > 0.) d = max(d, -d - f.w); }
  float a = clamp(.6 - d, 0., 1.); if (a <= 0.) discard; gl_FragColor = vec4(c.rgb, c.a * a);
}`, ['position', 'color', 'rect', 'form'], ['page'], [], { cull: false, needAlphaBlending: true });
  mat.disableDepthWrite = true; mat.depthFunction = B.Engine.ALWAYS;
  const P = [], I = [];
  for (let i = 0; i < MAX; i++) { P.push(-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0); const f = i * 4; I.push(f, f + 1, f + 2, f, f + 2, f + 3); }
  const shapes = mesh(B, scene, 'hud', mat, { positions: P, indices: I });
  shapes.renderingGroupId = 1;
  const rect = new Float32Array(MAX * 16), form = new Float32Array(MAX * 16), color = new Float32Array(MAX * 16), buffers = [['rect', rect], ['form', form], ['color', color]].map(([k, a]) => { const b = new B.VertexBuffer(scene.getEngine(), a, k, true, false, 4); shapes.setVerticesBuffer(b); return [b, a]; });
  let n = 0;
  /** middle x y, half width and height, colour, alpha, radius, border */
  function put(x, y, a, b, c, alpha = 1, radius = 0, border = 0) {
    if (n >= MAX) return;
    for (let k = n * 16, e = k + 16; k < e; k += 4) { rect[k] = x; rect[k + 1] = y; form[k] = a; form[k + 1] = b; form[k + 2] = radius; form[k + 3] = border; color[k] = c[0]; color[k + 1] = c[1]; color[k + 2] = c[2]; color[k + 3] = alpha; }
    n++;
  }

  // ---------- Words ----------
  const ui = G.AdvancedDynamicTexture.CreateFullscreenUI('words', true, scene);
  ui.idealHeight = 1080; ui.renderAtIdealSize = false;
  if (ui.layer) ui.layer.applyPostProcess = false;
  const words = {}, set = (k, v) => { if (words[k].text !== v) words[k].text = v; };
  const text = (k, px, col = '#fff', o = {}) => { const t = words[k] = new G.TextBlock(); Object.assign(t, { fontSize: px, color: col, fontFamily: FONT, fontWeight: 'bold', textWrapping: false, text: '', horizontalAlignment: 0, verticalAlignment: 0, textHorizontalAlignment: 2, textVerticalAlignment: 2, ...o }); ui.addControl(t); return t; };
  const place = (k, x, y, wide, high, align = 2) => { const t = words[k]; t.leftInPixels = x - wide / 2; t.topInPixels = y - high / 2; t.widthInPixels = wide; t.heightInPixels = high; t.textHorizontalAlignment = align; };
  for (const k of ['nameA', 'nameB']) text(k, 27);
  text('score', 34, '#0b1626'); text('clock', 24, '#ffffff'); text('added', 21, '#0b1626');
  for (const k of ['manA', 'manB']) text(k, 26, '#fff', { outlineWidth: 5, outlineColor: 'rgba(6,10,20,.8)' });
  text('big', 150, '#ffffff', { outlineWidth: 12, outlineColor: '#0b1626' }); text('small', 50, '#ffd23c', { outlineWidth: 8, outlineColor: '#0b1626' }); text('tag', 26, '#ffffff'); text('card', 30, '#ffffff', { outlineWidth: 5, outlineColor: 'rgba(6,10,20,.8)' });
  let board = {}, radar = {};
  function layout(o) {
    phones = !!o.phones; w = 1080 * o.width / o.height; h = 1080; unit = o.height / 1080;
    // Television has the score in the corner. On phones the picture is narrow and nothing lies on it: score at the top in the middle, radar below
    const low = phones && w < 1000, x = phones ? (w - (low ? 600 : 726)) / 2 : 60, y = phones ? 18 : 44;       // low: the clock goes under the score
    const clock = low ? [x + 54, y + 87] : [x + 672, y + 27], added = [clock[0] + 96, clock[1]];
    board = { x, y, w: 600, h: 54, clock, added };
    place('nameA', x + 112, y + 27, 190, 54); place('nameB', x + 488, y + 27, 190, 54); place('score', x + 300, y + 27, 180, 54);
    place('clock', ...clock, 120, 54); place('added', ...added, 90, 54);
    const men = phones ? [[170, h - 88], [w - 170, h - 88]] : [[250, h - 62], [w - 250, h - 62]];
    place('manA', ...men[0], phones ? 300 : 380, 40); place('manB', ...men[1], phones ? 300 : 380, 40); board.men = men;
    radar = phones ? { x: w / 2, y: h - 112, s: 1.95 } : { x: w / 2, y: h - 118, s: 2.5 };
    place('big', w / 2, h * 0.36, w, 200); place('small', w / 2, h * (phones ? 0.24 : 0.205), w, 80); board.tag = phones ? [w / 2, 200] : [w - 150, 74]; place('tag', ...board.tag, 220, 50); place('card', w / 2 + 24, h * (phones ? 0.24 : 0.205) + 62, 280, 44);
  }

  const kit = [[1, 1, 1], [1, 1, 1]], dark = [0.03, 0.055, 0.10], white = [1, 1, 1];
  /** screen(x, y, z) -> [x, y] on the page or null, squads: the players' names, o: {replay} */
  function draw(s, { screen, names, colours, replay }) {
    n = 0;
    colours.forEach((c, i) => { kit[i] = rgb(c); });
    const over = s.ph === 'end', still = s.ph === 'intro' || replay, b = board, mid = y => b.y + 27 + y;
    // Score
    put(b.x + 300, mid(0), 300, 27, dark, 0.86, 10); put(b.x + 300, mid(0), 76, 27, white, 0.96, 0);
    put(b.x + 10, mid(0), 5, 19, kit[0], 1, 3); put(b.x + 590, mid(0), 5, 19, kit[1], 1, 3);
    if (s.tm !== null) put(...b.clock, 54, 27, dark, 0.86, 10);
    if (s.ad) put(...b.added, 36, 22, [1, 0.82, 0.24], 1, 8);
    set('nameA', s.p[0].n || ''); set('nameB', s.p[1].n || ''); set('score', digits(s.p[0].s) + '  -  ' + digits(s.p[1].s));
    // After a goal the scorer fills the picture: the words go below him
    const lowly = s.ph === 'goal' && s.pt > 34, bigY = h * (lowly ? 0.80 : 0.36) - 100, smallY = h * (lowly ? 0.915 : phones ? 0.24 : 0.205) - 40;
    if (words.big.topInPixels !== bigY) { words.big.topInPixels = bigY; words.small.topInPixels = smallY; }
    set('clock', s.tm === null ? '' : digits(s.tm) + "'"); set('added', s.ad ? '+' + digits(s.ad) : ''); set('big', replay ? '' : s.msg || ''); set('small', replay ? '' : s.sub || ''); set('tag', replay ? say('REPLAY', 'تکرار صحنه') : '');
    if (replay) put(...b.tag, 88, 24, [0.75, 0.08, 0.10], 0.92, 8);
    // A card or the offside flag beside the words
    if (s.nw && s.nw[0] === 'off') set('card', '');
    if (s.nw && !replay) { const [k, i] = s.nw, y = h * (phones ? 0.24 : 0.205) + 62, x = w / 2 - 130; if (k !== 'off') { put(x, y, 14, 20, k === 'red' ? [0.86, 0.08, 0.1] : [1, 0.82, 0.1], 1, 3); set('card', names(i)); } } else set('card', '');
    s.p.forEach((p, i) => {
      const k = i ? 'manB' : 'manA', show = !p.cpu && !still && !over && s.ph !== 'goal' && s.ph !== 'half', at = i * 11 + p.ctl, row = s.a[at];
      set(k, show ? names(at) : '');
      if (!show || !row) return;
      // Name and what is left of his strength
      const x = b.men[i][0], y = b.men[i][1] + 25;
      put(x, y, 90, 5, dark, 0.7, 5); const full = clamp(p.st, 0.02, 1); put(x - 87 + 87 * full, y, 87 * full, 3, full < 0.3 ? [1, 0.35, 0.25] : p.rn ? [1, 0.85, 0.3] : [0.45, 0.9, 0.55], 1, 3);
      // An arrow over his head, at the edge of the picture when he is outside
      const head = screen(row[0], 2.25, row[1]);
      if (!head) return;
      const [hx, hy] = head, e = 46, out = hx < e || hx > w - e || hy < e || hy > h - e, c = rgb(p.c);
      put(clamp(hx, e, w - e), clamp(hy, e, h - e), out ? 15 : 11, out ? 13 : 9, dark, 0.55, 0, -1); put(clamp(hx, e, w - e), clamp(hy, e, h - e) - 1, out ? 12 : 8.5, out ? 10 : 6.5, c, 1, 0, -1);
      if (p.pw > 0) {
        const y = clamp(hy, e, h - e) - 26, x = clamp(hx, 70, w - 70), v = p.pw;
        put(x, y, 58, 8, dark, 0.86, 8); put(x + 54 * 0.63, y, 54 * 0.13, 5, [0.35, 0.95, 0.5], 0.35, 2);                        // the sweet spot
        put(x - 54 + 54 * v, y, 54 * v, 5, v > 0.86 ? [1, 0.3, 0.22] : v > 0.5 ? [0.45, 0.98, 0.5] : [1, 0.85, 0.35], 1, 5);
      }
    });
    // Radar
    const near = s.ph === 'set' && (s.k === 'corner' || s.k === 'pen');             // the camera stands behind the taker, he would be under it
    if (!still && !near && s.ph !== 'goal' && s.ph !== 'end') {
      const { x, y, s: k } = radar, a = phones ? 0.4 : 0.55, line = [0.8, 0.9, 0.85];
      put(x, y, L * k + 7, W * k + 7, [0.03, 0.09, 0.07], a, 9); put(x, y, L * k, W * k, line, 0.4, 0, 1.6); put(x, y, 0.8, W * k, line, 0.35); put(x, y, 9.15 * k, 9.15 * k, line, 0.32, 9.15 * k, 1.5);
      for (const e of [-1, 1]) put(x + e * (L - BOX / 2) * k, y, BOX / 2 * k, BOXW * k, line, 0.35, 0, 1.5);
      const dot = phones ? 4.6 : 6;
      s.a.forEach((r, i) => {
        if (Math.abs(r[3]) === 35) return;                             // sent off
        const p = s.p[i < 11 ? 0 : 1], me = !p.cpu && i % 11 === p.ctl, c = kit[i < 11 ? 0 : 1], X = x + clamp(r[0], -L, L) * k, Y = y - clamp(r[1], -W, W) * k;
        if (me) put(X, Y, dot + 4, dot + 4, white, 1, dot + 4); put(X, Y, dot, dot, c, 1, i % 11 ? dot : 1.5);
      });
      put(x + clamp(s.b[0], -L - 1, L + 1) * k, y - clamp(s.b[2], -W - 1, W + 1) * k, 4.4, 4.4, [0.05, 0.05, 0.05], 1, 4.4); put(x + clamp(s.b[0], -L - 1, L + 1) * k, y - clamp(s.b[2], -W - 1, W + 1) * k, 3.2, 3.2, white, 1, 3.2);
    }
    form.fill(0, n * 16); rect.fill(-1e4, n * 16);
    for (const [buf, a] of buffers) buf.update(a);
    mat.setVector2('page', { x: w, y: h });
  }
  return { draw, layout, page: () => [w, h] };
}
