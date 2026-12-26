// سرور توسعه: همون کاری رو می‌کنه که سرور داخل اپ iOS می‌کنه
// (فایل‌های web/ و games/ و controllers/ رو serve می‌کنه + relay پیام‌ها روی WebSocket).
// با این می‌شه بدون iPhone، کامپیوتر رو میزبان کرد و همه‌چیز رو تست کرد.
//
//   npm run dev
//   میزبان:  http://localhost:8080/host   (فقط از خود کامپیوتر)
//   TV:      http://<IP>:8080/tv
//   دسته:    http://<IP>:8080/

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { createContent } from './dev-content.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HTTP_PORT = Number(process.env.PORT) || 8080;
const WS_PORT = HTTP_PORT + 1;
// AS=ios answers like the iPhone app: no /ws on the page's own port
const PLATFORM = process.env.AS || 'dev';
// Updates as in the apps (dev-content.mjs). FEED: addresses to ask for the newest version, with commas between; without it there are none here
const content = createContent({ feed: process.env.FEED ? process.env.FEED.split(',') : [], dir: process.env.CONTENT_DIR });

const ROUTES = {
  '/': '/c/index.html',
  '/c': '/c/index.html',
  '/tv': '/tv/index.html',
  '/host': '/host/index.html',
};
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
};

function lanIp() {
  const candidates = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    if (/vEthernet|VirtualBox|VMware|WSL|Hyper-V|docker|br-|Loopback/i.test(name)) continue;
    for (const a of addrs || []) {
      if (a.family !== 'IPv4' || a.internal || a.address.startsWith('169.254.')) continue;
      candidates.push({ name, address: a.address });
    }
  }
  const pref = candidates.find((c) => c.address.startsWith('192.168.'))
    || candidates.find((c) => c.address.startsWith('10.'))
    || candidates[0];
  return process.env.HOST_IP || (pref ? pref.address : '127.0.0.1');
}

// ---------- HTTP ----------
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let p = decodeURIComponent(url.pathname);

  if (p === '/api/info') {
    res.writeHead(200, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ip: lanIp(), httpPort: HTTP_PORT, wsPort: WS_PORT, platform: PLATFORM, batch: content.batch() }));
    return;
  }
  // The page tells the apps what to do over their bridge; here it posts the same message
  if (p === '/api/content') {
    if (req.method === 'POST') {
      if (!isLoopback(req.socket.remoteAddress)) { res.writeHead(403); res.end(); return; }
      let body = '';
      req.on('data', (d) => { body += d; });
      req.on('end', () => { content.command(body); res.writeHead(204); res.end(); });
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(content.status()));
    return;
  }
  if (p === '/content.json') {
    res.writeHead(200, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
    res.end(content.bundled());
    return;
  }
  // The billboards and ads of the online server (server/src/ads.rs), from the same files. ADS: another list, to try one
  if (p === '/api/billboards' || p === '/api/ads') {
    const list = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
    const fits = (ad) => ['billboard', 'arena', 'lang'].every((key) => !ad[key] || !url.searchParams.has(key) || ad[key].includes(url.searchParams.get(key)));
    const ads = p === '/api/ads' ? list(process.env.ADS || path.join(ROOT, 'server/ads.json')).filter(fits) : null;
    res.writeHead(200, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(ads ? { ad: ads[Math.floor(Math.random() * ads.length)] || null } : { billboards: list(path.join(ROOT, 'server/billboards.json')) }));
    return;
  }
  if (ROUTES[p]) p = ROUTES[p];
  else if (p.endsWith('/')) p += 'index.html';

  // /games/… و /controllers/… از ریشه‌ی پروژه؛ بقیه از web/
  p = path.posix.normalize(p.replace(/\\/g, '/'));
  const base = /^\/(games|controllers)\//.test(p) ? ROOT : path.join(ROOT, 'web');
  const file = content.open(p.slice(1)) || path.join(base, p);
  if (!content.owns(file) && !file.startsWith(base + path.sep)) { res.writeHead(403); res.end('403'); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('404'); return; }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(p).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(data);
  });
});
server.listen(HTTP_PORT, '0.0.0.0');

// ---------- WebSocket relay ----------
// پروتکل (JSON):
//  کلاینت → سرور:  {t:'hello', role:'host'|'tv'|'ctrl', name, deviceId}
//  سرور → کلاینت:  {t:'welcome', id, hasHost}
//  سرور → میزبان:  {t:'join', id, role, name, deviceId} / {t:'leave', id}
//  غیرمیزبان → میزبان:  هر پیامی؛ سرور می‌پیچه در {t:'from', from:id, msg}
//  میزبان → سرور:  {t:'to', to: id | 'tv' | 'ctrl' | 'all', msg}
//  سرور → همه وقتی میزبان رفت: {t:'hostgone'}
const wss = new WebSocketServer({ port: WS_PORT, host: '0.0.0.0' });
// همون relay روی پورت HTTP با مسیر /ws هم هست؛ بعضی مرورگرهای داخل‌برنامه‌ای (مثل اسکنر QR)
// به پورت دیگه وصل نمی‌شن ولی به همون آدرس صفحه وصل می‌شن
const wssSame = PLATFORM === 'ios' ? new WebSocketServer({ noServer: true }) : new WebSocketServer({ server, path: '/ws' });
const clients = new Map();
let nextId = 1;
let hostId = null;

const isLoopback = (a) => a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
const send = (c, obj) => { if (c.ws.readyState === 1) c.ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj)); };
const joinMsg = (c) => ({ t: 'join', id: c.id, role: c.role, name: c.name, deviceId: c.deviceId });

const onConnection = (ws, req) => {
  ws._socket?.setNoDelay(true);
  const c = { id: nextId++, ws, role: '', name: '', deviceId: '', local: isLoopback(req.socket.remoteAddress) };
  clients.set(c.id, c);
  ws.on('message', (data) => handle(c, data.toString()));
  ws.on('close', () => drop(c));
  ws.on('error', () => drop(c));
};
wss.on('connection', onConnection);
wssSame.on('connection', onConnection);

function handle(c, text) {
  let m;
  try { m = JSON.parse(text); } catch { return; }
  if (!m || typeof m.t !== 'string') return;

  if (!c.role) {
    if (m.t !== 'hello') return;
    c.name = String(m.name || '');
    c.deviceId = String(m.deviceId || '');
    if (m.role === 'host') {
      if (!c.local) { send(c, { t: 'error', reason: 'host-must-be-local' }); c.ws.close(); return; }
      const old = hostId && clients.get(hostId);
      if (old) { clients.delete(old.id); old.ws.close(); }
      c.role = 'host';
      hostId = c.id;
      send(c, { t: 'welcome', id: c.id });
      for (const o of clients.values()) if (o.id !== c.id && o.role) send(c, joinMsg(o));
      log(`host connected (#${c.id})`);
    } else {
      c.role = m.role === 'tv' ? 'tv' : 'ctrl';
      send(c, { t: 'welcome', id: c.id, hasHost: hostId !== null });
      const h = hostId && clients.get(hostId);
      if (h) send(h, joinMsg(c));
      log(`${c.role} joined (#${c.id} ${c.name})`);
    }
    return;
  }

  if (c.role === 'host') {
    if (m.t !== 'to' || m.msg === undefined) return;
    const payload = JSON.stringify(m.msg);
    for (const o of clients.values()) {
      if (o.role === 'host' || !o.role) continue;
      if (m.to === 'all' || m.to === o.role || m.to === o.id) send(o, payload);
    }
  } else {
    const h = hostId && clients.get(hostId);
    if (h) send(h, { t: 'from', from: c.id, msg: m });
  }
}

function drop(c) {
  if (!clients.has(c.id)) return;
  clients.delete(c.id);
  if (c.id === hostId) {
    hostId = null;
    for (const o of clients.values()) send(o, { t: 'hostgone' });
    log('host disconnected');
  } else if (c.role) {
    const h = hostId && clients.get(hostId);
    if (h) send(h, { t: 'leave', id: c.id });
    log(`${c.role} left (#${c.id})`);
  }
}

function log(s) { console.log(new Date().toLocaleTimeString(), s); }

const ip = lanIp();
console.log(`
  Consolak — dev host
  ─────────────────────────
  Host  (this PC only):  http://localhost:${HTTP_PORT}/host
  TV:                    http://${ip}:${HTTP_PORT}/tv
  Controller:            http://${ip}:${HTTP_PORT}/
  (WebSocket on port ${WS_PORT})
`);
