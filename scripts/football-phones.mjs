// Can a phone draw 11 against 11 while it streams to a TV? The real football view with 10 and with 22 players, sent through
// the console's own video sender (web/shared/rtc.js) to a hidden player on the same page.
// The phone only opens a page in its browser: nothing is installed.
//
//   node scripts/football-phones.mjs        then open the printed address on the phone (same Wi-Fi) and press Start
//
// About 1.5 minutes for the cases and 5 minutes of heat test (?seconds=60 makes it shorter, ?seconds=0 leaves it out).
// The phone also decodes its own video here, which a real match does not do, so a pass is a safe pass.
// Results: C:/Projects/KombatReview/budget/football_<phone>.json, saved after every case, so a crash shows which was too much.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = Number(process.env.PORT) || 18610;
const OUT = process.env.BUDGET_OUT || 'C:/Projects/KombatReview/budget';
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };

http.createServer((req, res) => {
  const name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (req.method === 'POST' && name === '/result') {
    let body = '';
    req.on('data', d => { body += d; if (body.length > 1e6) req.destroy(); });
    req.on('end', () => {
      try {
        const r = JSON.parse(body), file = path.join(OUT, 'football_' + String(r.phone).replace(/[^a-z0-9]+/gi, '_').slice(0, 60) + '.json');
        fs.writeFileSync(file, JSON.stringify(r, null, 2));
        console.log(file, r.verdict || JSON.stringify(r.cases.at(-1) || {}));
        res.writeHead(204).end();
      } catch { res.writeHead(400).end(); }
    });
    return;
  }
  if (name === '/') { res.writeHead(200, { 'content-type': MIME['.html'] }).end(PAGE); return; }
  const file = path.join(ROOT, name.startsWith('/games/') ? name : path.join('web', name));
  if (![path.join(ROOT, 'games'), path.join(ROOT, 'web')].some(d => file.startsWith(d + path.sep))) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => err ? res.writeHead(404).end() : res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(data));
}).listen(PORT, () => {
  for (const [n, list] of Object.entries(os.networkInterfaces())) for (const a of list) if (a.family === 'IPv4' && !a.internal && !/vEthernet|VirtualBox|VMware|WSL|Hyper-V/i.test(n)) console.log(`http://${a.address}:${PORT}/`);
});

const PAGE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Football budget</title>
<style>body{margin:0;background:#111;color:#eee;font:16px system-ui}canvas{width:100vw;height:56.25vw;display:block}main{padding:16px}button{font:600 20px system-ui;padding:14px 28px;border:0;border-radius:12px;background:#2f7bff;color:#fff}pre{white-space:pre-wrap;font:13px ui-monospace,monospace}video{position:fixed;right:0;bottom:0;width:96px}</style>
<canvas id="c"></canvas><main><button id="go">Start</button> <span id="now"></span><pre id="log"></pre></main><video id="v" muted playsinline autoplay></video>
<script type="module">
import { createReceiver, createSender, RESOLUTIONS } from '/shared/rtc.js';
import { createSim } from '/games/football/sim.js';
import { createView, preload } from '/games/football/view.js';
const Q = new URLSearchParams(location.search), $ = id => document.getElementById(id), log = t => { $('log').textContent += t + '\\n'; }, now = t => { $('now').textContent = t; };
// name, players, picture, graphics, streaming
const CASES = [['10 players, no TV', 10, '720p', 'high', 0], ['10 players', 10, '720p', 'high', 1], ['22 players', 22, '720p', 'high', 1], ['22 players, 1080p', 22, '1080p', 'high', 1], ['22 players, low graphics', 22, '720p', 'low', 1]]
  .filter(c => !Q.has('only') || Q.get('only').split('|').includes(c[0]));
const seconds = +(Q.get('seconds') ?? 300), HEAT = '22 players';
const saved = { phone: navigator.userAgent.replace(/^Mozilla\\/5.0 \\(|\\).*$/g, ''), cases: [] };
const save = more => fetch('/result', { method: 'POST', body: JSON.stringify({ ...saved, ...more }) }).catch(() => {});
const frame = () => new Promise(requestAnimationFrame);

// 22 rows out of the match's 10: the six extra men of each side copy a team mate's running, a few metres away from him
const OFF = [[0, 0], [5, 4.5], [-6, -4], [3, -6.5]];
function crowd(s, n) {
  if (n === 10) return s;
  const a = [];
  for (let side = 0; side < 2; side++) for (let i = 0; i < n / 2; i++) {
    const row = [...s.a[side * 5 + (i ? 1 + (i - 1) % 4 : 0)]], [dx, dz] = OFF[i ? (i - 1) >> 2 : 0];
    row[0] = Math.max(-21, Math.min(21, row[0] + dx)); row[1] = Math.max(-13, Math.min(13, row[1] + dz));
    a.push(row);
  }
  const man = i => i < 0 ? i : (i >= 5 ? n / 2 : 0) + i % 5;
  return { ...s, a, b: [...s.b.slice(0, 4), man(s.b[4])], sc: man(s.sc), p: s.p.map(p => ({ ...p, ctl: man(p.ctl) })) };
}

function stream(canvas, res) {
  const media = canvas.captureStream(0), track = media.getVideoTracks()[0];
  if ('contentHint' in track) track.contentHint = 'motion';
  let sender, receiver;
  receiver = createReceiver({ send: m => sender.onSignal(m), onTrack: s => { $('v').srcObject = s; $('v').play().catch(() => {}); } });
  sender = createSender({ stream: media, maxBitrate: RESOLUTIONS[res].bitrate, send: m => receiver.onSignal(m) });
  const stats = async () => { let r = null; for (const s of (await sender.pc.getStats()).values()) if (s.type === 'outbound-rtp' && s.kind === 'video') r = s; return r; };
  return { sender, stats, push: () => track.requestFrame?.(), close() { sender.close(); receiver.close(); track.stop(); $('v').srcObject = null; } };
}

async function run([name, players, res, gfx, tv], long) {
  now(name + (long ? ', heat test' : '')); await new Promise(r => setTimeout(r, 60));
  await preload();
  const { w, h } = RESOLUTIONS[res], old = $('c'), canvas = old.cloneNode(); old.replaceWith(canvas); canvas.width = w; canvas.height = h;
  const view = createView(canvas, { width: w, height: h, lang: 'en', gfx }); await view.ready;
  const gl = window.BABYLON.EngineStore.LastCreatedScene.getEngine()._gl, px = new Uint8Array(4), result = { case: name, players, picture: res, graphics: gfx };
  let sim, last = performance.now(), acc = 0;
  const start = () => { sim = createSim({ lang: 'en', seed: 7, players: ['atash', 'moj'].map((ch, i) => ({ id: 'p' + i, name: 'P' + (i + 1), color: i ? '#7cf' : '#fa5', ch, cpu: true })) }); for (let i = 0; i < 240; i++) sim.step(1 / 60, {}); };
  start();
  // Same as the host: 60 steps a second whatever the screen does, and a picture only when something moved
  const tick = () => {
    const t = performance.now(); acc += Math.min(0.25, (t - last) / 1000); last = t;
    let moved = false;
    while (acc >= 1 / 60) { if (sim.over) start(); sim.step(1 / 60, {}); acc -= 1 / 60; moved = true; }
    if (moved) { view.render(crowd(sim.snapshot(), players)); out?.push(); drawn++; }
  };
  let out = null, drawn = 0;
  for (let i = 0; i < 60; i++) { tick(); await frame(); }
  Object.assign(result, view.stats());
  if (!long) {
    // One whole frame, waiting for the GPU, before any encoding
    const ms = []; for (let i = 0; i < 120; i++) { sim.step(1 / 60, {}); const s = crowd(sim.snapshot(), players), t = performance.now(); view.render(s); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ms.push(performance.now() - t); if (i % 6 === 5) await frame(); }
    ms.sort((a, b) => a - b); result.frameMs = +ms[60].toFixed(1); result.slowMs = +ms[113].toFixed(1);
  }
  if (tv) {
    out = stream(canvas, res);
    for (const end = performance.now() + 8000; performance.now() < end && out.sender.pc.connectionState !== 'connected';) { tick(); await frame(); }
    result.stream = out.sender.pc.connectionState;
    for (const end = performance.now() + 3000; performance.now() < end;) { tick(); await frame(); }       // the encoder settles
  }
  // Pictures a second, the slowest 5% of the gaps between them, and pictures a second that left the encoder
  const speed = async sec => {
    const gaps = [], before = out && await out.stats(), t0 = performance.now(), from = drawn; let prev = 0, count = drawn;
    while (performance.now() - t0 < sec * 1000) { tick(); const t = await frame(); if (drawn !== count) { if (prev) gaps.push(t - prev); prev = t; count = drawn; } }
    const after = out && await out.stats(), took = (performance.now() - t0) / 1000; gaps.sort((a, b) => a - b);
    const r = { fps: +((drawn - from) / took).toFixed(1), slowGap: +(gaps[Math.floor(gaps.length * .95)] || 0).toFixed(1) };
    if (before && after) Object.assign(r, { sent: +((after.framesEncoded - before.framesEncoded) / took).toFixed(1), limit: after.qualityLimitationReason, height: after.frameHeight });
    return r;
  };
  if (long) {
    result.heat = [];
    for (let t = 15; t <= seconds; t += 15) { const r = { after: t, ...await speed(15) }; result.heat.push(r); now('heat test ' + t + ' s: ' + r.fps + ' fps'); if (t % 60 === 0) await save({ cases: [...saved.cases, result] }); }
  } else Object.assign(result, await speed(6));
  result.lost = gl.isContextLost(); saved.cases.push(result); log(JSON.stringify(result)); await save();
  out?.close(); view.destroy();
}
const smooth = r => r && !r.lost && r.stream === 'connected' && r.fps >= 55 && (r.sent ?? 0) >= 50;
function verdict() {
  const c = saved.cases.find(x => x.case === HEAT && !x.heat), low = saved.cases.find(x => x.graphics === 'low'), heat = saved.cases.find(x => x.heat);
  if (!c) return '';
  if (c.stream !== 'connected') return 'No answer: the video connection did not open on this phone, so streaming was not measured.';
  const end = heat && heat.heat.slice(-4), warm = !end?.length || end.every(r => r.fps >= 50 && (r.sent ?? 0) >= 45);
  if (smooth(c)) return warm ? '11 against 11 is possible on this phone' + (end?.length ? ', also when it is warm.' : ' (heat not tested).') : 'Smooth at first, too slow when the phone gets warm: 11 against 11 needs lighter players.';
  return smooth(low) ? '11 against 11 only with low graphics.' : 'Too slow for 11 against 11: stay with 5 against 5.';
}
$('go').onclick = async e => {
  e.target.hidden = true; try { await navigator.wakeLock?.request('screen'); } catch {}
  try { for (const c of CASES) await run(c); const h = CASES.find(c => c[0] === HEAT); if (h && seconds) await run(h, true); } catch (err) { log(String(err.stack || err)); saved.error = String(err); await save(); throw err; }
  saved.verdict = verdict(); await save(); log('\\n' + saved.verdict); now('Done. Thank you!'); document.title = 'done';
};
</script>`;
