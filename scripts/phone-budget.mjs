// How much can a phone draw? Two fighters of a chosen size fight in the real arena, drawn by the game's own renderer.
// The phone only opens a page in its browser: nothing is installed.
//
//   node scripts/phone-budget.mjs        then open the printed address on the phone (same Wi-Fi) and press Start
//
// Measured for every case: the time of one whole frame (the page waits for the GPU each time, so 60 Hz doesn't hide it) and
// the smoothness at normal speed. At the end the case chosen for the heat test runs for five minutes.
// Results: C:/Projects/KombatReview/budget/<phone>.json, saved after every case, so a crash shows which one was too much.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.BUDGET_OUT || 'C:/Projects/KombatReview/budget', PORT = Number(process.env.PORT) || 18600;
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const PACKS = 'export const asset = (p) => fetch(p); export const texture = (p) => p; export async function prepareTextures() {}';

http.createServer((req, res) => {
  const name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (req.method === 'POST' && name === '/result') {
    let body = '';
    req.on('data', (d) => { body += d; if (body.length > 1e6) req.destroy(); });
    req.on('end', () => {
      try {
        const r = JSON.parse(body), file = path.join(OUT, String(r.phone).replace(/[^a-z0-9]+/gi, '_').slice(0, 60) + '.json');
        fs.writeFileSync(file, JSON.stringify(r, null, 2));
        console.log(file, JSON.stringify(r.cases.at(-1) || {}));
        res.writeHead(204).end();
      } catch { res.writeHead(400).end(); }
    });
    return;
  }
  if (name === '/') { res.writeHead(200, { 'content-type': MIME['.html'] }).end(PAGE); return; }
  if (name === '/games/duel/packs.js') { res.writeHead(200, { 'content-type': MIME['.js'] }).end(PACKS); return; }
  const file = path.join(ROOT, name.startsWith('/games/') ? name : path.join('web', name));
  if (!file.startsWith(path.join(ROOT, 'games')) && !file.startsWith(path.join(ROOT, 'web'))) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => err ? res.writeHead(404).end() : res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' }).end(data));
}).listen(PORT, () => {
  for (const [n, list] of Object.entries(os.networkInterfaces())) for (const a of list) if (a.family === 'IPv4' && !a.internal && !/vEthernet|VirtualBox|VMware|WSL|Hyper-V/i.test(n)) console.log(`http://${a.address}:${PORT}/`);
});

const PAGE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Kombat budget</title>
<style>body{margin:0;background:#111;color:#eee;font:16px system-ui}canvas{width:100vw;height:56.25vw;display:block}main{padding:16px}button{font:600 20px system-ui;padding:14px 28px;border:0;border-radius:12px;background:#2f7bff;color:#fff}pre{white-space:pre-wrap;font:13px ui-monospace,monospace}</style>
<canvas id="c"></canvas><main><button id="go">Start</button> <span id="now"></span><pre id="log"></pre></main>
<script type="module">
const Q = new URLSearchParams(location.search), log = (t) => { document.getElementById('log').textContent += t + '\\n'; }, now = (t) => { document.getElementById('now').textContent = t; };
const CASES = [['today', 0, 0], ['80k, 2K', 80000, 2048], ['120k, 2K', 120000, 2048], ['160k, 2K', 160000, 2048], ['80k, 4K', 80000, 4096], ['120k, 4K', 120000, 4096], ['160k, 4K', 160000, 4096]].filter((c) => !Q.has('only') || Q.get('only').split('|').includes(c[0]));
const gfx = Q.get('gfx') || 'high', heat = Q.get('heat') ?? '120k, 2K', seconds = +(Q.get('seconds') || 300), W = +(Q.get('w') || 1280), H = Math.round(W * 9 / 16);
const saved = JSON.parse(sessionStorage.getItem('budget') || 'null') || { phone: navigator.userAgent.replace(/^Mozilla\\/5.0 \\(|\\).*$/g, ''), size: [W, H], cases: [] };
const save = () => { sessionStorage.setItem('budget', JSON.stringify(saved)); return fetch('/result', { method: 'POST', body: JSON.stringify(saved) }).catch(() => {}); };
for (const c of saved.cases) log(JSON.stringify(c));

// More triangles in the same shape: the longest edge of a triangle is cut in two until the number is reached.
function denser(B, mesh, factor) {
  const kinds = mesh.getVerticesDataKinds(), data = {}, size = {}, idx = Array.from(mesh.getIndices()), n0 = mesh.getTotalVertices(), want = Math.round(idx.length / 3 * factor);
  for (const k of kinds) { data[k] = Array.from(mesh.getVerticesData(k)); size[k] = data[k].length / n0; }
  const P = data.position; let n = n0;
  const far = (a, b) => (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2;
  while (idx.length / 3 < want) for (let t = 0, end = idx.length; t < end && idx.length / 3 < want; t += 3) {
    let [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]];
    const ab = far(a, b), bc = far(b, c), ca = far(c, a);
    if (bc >= ab && bc >= ca) [a, b, c] = [b, c, a]; else if (ca >= ab) [a, b, c] = [c, a, b];
    for (const k of kinds) { const d = data[k], s = size[k], whole = /matrices/.test(k); for (let j = 0; j < s; j++) d.push(whole ? d[a * s + j] : (d[a * s + j] + d[b * s + j]) / 2); }
    idx[t] = a; idx[t + 1] = n; idx[t + 2] = c; idx.push(n, b, c); n++;
  }
  mesh.makeGeometryUnique();
  for (const k of kinds) mesh.setVerticesData(k, new Float32Array(data[k]), false);
  mesh.setIndices(n > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), n);
  return idx.length / 3;
}
const noise = {};
function picture(B, scene, size, kind, like) {
  const px = noise[kind + size] ??= (() => { const a = new Uint8Array(size * size * 4), r = new Uint8Array(65536).map(() => Math.random() * 40), base = { albedo: [70, 66, 62], bump: [108, 108, 235], orm: [230, 150, 20] }[kind]; for (let i = 0, p = 0; p < a.length; i++, p += 4) { const v = r[(i * 31 + (i >> 11) * 7) & 65535]; a[p] = base[0] + v; a[p + 1] = base[1] + v; a[p + 2] = Math.min(255, base[2] + v / 2); a[p + 3] = 255; } return a; })();
  const t = B.RawTexture.CreateRGBATexture(px, size, size, scene, true, false, B.Texture.TRILINEAR_SAMPLINGMODE);
  t.wrapU = t.wrapV = B.Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = like?.anisotropicFilteringLevel || 4; return t;
}

async function run([label, tris, tex], long) {
  now(label + (long ? ', heat test' : '')); await new Promise((r) => setTimeout(r, 60));
  const [V, S] = await Promise.all([import('/games/duel/view.js'), import('/games/duel/sim.js')]);
  const old = document.getElementById('c'), canvas = old.cloneNode(); old.replaceWith(canvas); canvas.width = W; canvas.height = H;
  const pack = { arena: 'temple', shadow: true, content: 1 }; await V.preload(pack);
  const view = V.createView(canvas, { width: W, height: H, lang: 'en', gfx, ...pack }); await view.ready;
  const B = window.BABYLON, scene = B.EngineStore.LastCreatedScene, engine = scene.getEngine(), gl = engine._gl;
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const sim = S.createSim({ lang: 'en', practice: true, players: [{ id: 'a', name: '1', color: '#fa5', ch: 'ember' }, { id: 'b', name: '2', color: '#7cf', ch: 'frost' }] });
  let input = {}, k = 0;
  const step = () => { if (k++ % 12 === 0) input = Object.fromEntries(['a', 'b'].map((id) => [id, { x: id === 'a' ? 1 : -1, y: 0, b: rnd() < .6 ? 1 << Math.floor(rnd() * 4) : 0 }])); sim.step(1 / 60, input); view.render(sim.snapshot()); };
  for (let i = 0; i < 130; i++) sim.step(1 / 60, {});
  step();
  const bodies = scene.transformNodes.filter((n) => n.name === 'fighter' && n.isEnabled()).map((n) => n.getChildMeshes().filter((m) => m.getTotalVertices() > 0));
  let each = bodies.map((ms) => ms.reduce((s, m) => s + m.getTotalIndices() / 3, 0));
  if (tris) {
    each = bodies.map((ms, i) => { const f = tris / each[i]; return ms.reduce((s, m) => s + denser(B, m, Math.max(1, f)), 0); });
    for (const ms of bodies) { const T = {}; for (const mat of new Set(ms.map((m) => m.material))) { const pics = { albedoTexture: 'albedo', bumpTexture: 'bump', metallicTexture: 'orm' }; for (const p in pics) if (mat[p]) mat[p] = T[p] ??= picture(B, scene, tex, pics[p], mat[p]); } }
  }
  const px = new Uint8Array(4), frame = () => new Promise(requestAnimationFrame);
  for (let i = 0; i < 90; i++) { step(); await frame(); }
  const result = { case: label, gfx, triangles: each.map(Math.round) };
  if (!long) {
    // Whole frame, waiting for the GPU
    const ms = []; for (let i = 0; i < 180; i++) { const t = performance.now(); step(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ms.push(performance.now() - t); if (i % 6 === 5) await frame(); }
    ms.sort((a, b) => a - b); result.frameMs = +ms[90].toFixed(1); result.slowMs = +ms[171].toFixed(1);
  }
  const speed = async (sec) => { const d = []; let last = await frame(); const end = last + sec * 1000; while (last < end) { step(); const t = await frame(); d.push(t - last); last = t; } d.sort((a, b) => a - b); return [+(d.length / sec).toFixed(1), +d[Math.floor(d.length * .95)].toFixed(1)]; };
  if (long) { result.heat = []; for (let t = 0; t < seconds; t += 15) { const [fps, slow] = await speed(15); result.heat.push({ after: t + 15, fps, slow }); now('heat test ' + (t + 15) + ' s: ' + fps + ' fps'); if (t % 60 === 45) await fetch('/result', { method: 'POST', body: JSON.stringify({ ...saved, cases: [...saved.cases, result] }) }).catch(() => {}); } }
  else [result.fps, result.slowGap] = await speed(4);
  result.lost = gl.isContextLost(); saved.cases.push(result); log(JSON.stringify(result)); await save();
  view.destroy();
}
document.getElementById('go').onclick = async (e) => {
  e.target.hidden = true; try { await navigator.wakeLock?.request('screen'); } catch {}
  if (!Q.has('gfx')) { sessionStorage.removeItem('budget'); saved.cases.length = 0; }
  try { for (const c of CASES) await run(c); if (gfx === 'high' && heat) await run(CASES.find((c) => c[0] === heat), true); } catch (err) { log(String(err.stack || err)); saved.error = String(err); await save(); throw err; }
  if (gfx === 'high' && !Q.has('only')) { Q.set('gfx', 'low'); Q.set('auto', '1'); location.search = Q; } else { now('Done. Thank you!'); document.title = 'done'; }
};
if (Q.has('auto')) document.getElementById('go').click();
</script>`;
