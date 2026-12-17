import { menuItems, sides, title } from '/shared/labels.js';
// صفحه‌ی TV: فقط نمایش. وضعیت رو از میزبان می‌گیره و می‌کشه.
import { connect } from '/shared/net.js';
import { createReceiver, readFrameCode } from '/shared/rtc.js';
import { createClock } from '/shared/clock.js';
import { createWired } from './wired.js';

const $ = (id) => document.getElementById(id);
let state = null;
let screen = 'nohost';
let qrFor = '';
// /tv?wired: the host app opened this page itself, on a screen connected to the phone with a cable
const WIRED = new URLSearchParams(location.search).has('wired');

// ---------- ویدیو از گوشی (WebRTC) ----------
const vid = $('vid');
let rx = null, videoOn = false, rtcState = '', lastRtcReq = Date.now();
const vfAt = new Map();           // شماره‌ی فریم -> {at: زمان رسیدن از راه WebSocket، h: زمان ساخت روی گوشی، p: دکمه‌ها}
let lagSum = 0, lagN = 0, lagMax = 0, vFrames = 0, hostLine = '', rxLine = '';
// اندازه‌گیری زنده (دکمه‌ی ms روی گوشی میزبان): ساعت هم‌گام با گوشی + تأخیر تصویر + دکمه تا TV
let hostStats = null;
const vid1 = { sum: 0, n: 0, max: 0, avg: null, peak: null };   // گوشی → نمایش روی TV
const e2e = new Map();            // شماره‌ی بازیکن -> آخرین نمونه‌های «دکمه → TV»

function onRtc(m) {
  if (m.t === 'rtc-stop') { closeRx(); return; }
  if (m.t === 'rtc-offer') {
    closeRx();
    rx = createReceiver({
      send: (msg) => net.send(msg),
      onTrack: (stream, track) => {
        if (track && track.kind === 'audio') {
          if (aud.srcObject !== stream) aud.srcObject = stream;
          trySound();
          return;
        }
        if (vid.srcObject !== stream) vid.srcObject = stream;
        const p = vid.play();
        if (p && p.catch) p.catch((e) => console.warn('video play', e));
      },
      onState: (st) => { rtcState = st; },
    });
    window.__rx = rx; // دیباگ
  }
  if (rx) rx.onSignal(m).catch((e) => console.warn('rtc', e));
}
// ---------- اجازه‌ی صدا ----------
// مرورگر ممکنه تا قبل از اولین دکمه/کلیک روی همین صفحه، صدا رو پخش نکنه (بعد از هر بار باز یا تازه شدن).
// برای همین از لحظه‌ی باز شدن با یه صدای خالی امتحان می‌کنیم. اگه بسته بود، #soundGate روی همه‌چیز میاد و
// میزبان هم تا باز شدن صدا بازی رو نگه می‌داره ({t:'sound'}). همون عنصر audio بعداً صدای بازی رو پخش می‌کنه،
// چون Safari اجازه رو به خود عنصر می‌ده، نه به صفحه.
let soundBlocked = false;
const aud = document.createElement('audio');
aud.src = silence();
document.body.appendChild(aud);

function silence() {
  const le = (n, bytes) => String.fromCharCode(...Array.from({ length: bytes }, (_, i) => (n >> (8 * i)) & 255));
  return 'data:audio/wav;base64,' + btoa('RIFF' + le(836, 4) + 'WAVEfmt ' + le(16, 4) + le(1, 2) + le(1, 2) +
    le(8000, 4) + le(8000, 4) + le(1, 2) + le(8, 2) + 'data' + le(800, 4) + '\x80'.repeat(800));
}
function trySound() {
  const p = aud.play();
  if (!p || !p.then) { setSoundBlocked(aud.paused); return; }
  // فقط «اجازه نیست» یعنی بسته؛ خطاهای دیگه (مثلاً عوض شدن استریم وسط کار) نباید بازی رو قفل کنن
  p.then(() => setSoundBlocked(false), (e) => { if (e.name === 'NotAllowedError') setSoundBlocked(true); });
}
function setSoundBlocked(on) {
  if (on === soundBlocked) return;
  soundBlocked = on;
  $('soundGate').hidden = !on;
  if (on) $('soundBtn').focus();
  reportSound();
}
function reportSound() { net.send({ t: 'sound', ok: !soundBlocked }); }
for (const t of ['keydown', 'pointerdown', 'pointerup', 'click', 'touchend']) {
  window.addEventListener(t, () => { if (soundBlocked) trySound(); }, true);
}
// تا وقتی بسته‌ست دوباره امتحان کن و به میزبان خبر بده (شاید میزبان تازه وصل شده)؛
// اگه هم مرورگر وسط کار صدا رو نگه داشت، دوباره راهش بنداز
setInterval(() => {
  if (soundBlocked) reportSound();
  if (soundBlocked || (aud.srcObject && aud.paused)) trySound();
}, 1000);

function closeRx() {
  if (rx) { rx.close(); rx = null; }
  vid.srcObject = null; aud.srcObject = null; rtcState = '';
  setVideoOn(false);
}
function setVideoOn(on) {
  videoOn = on;
  vid.hidden = !on;
  $('vidMsg').hidden = on;
}

// لحظه‌ای که یه فریم واقعاً روی صفحه می‌آد، به ساعت گوشی میزبان: تأخیر تصویر و «دکمه تا TV»
function noteShown(f, at) {
  const shown = clock.host(at);
  if (shown == null || typeof f.h !== 'number') return;
  const v = shown - f.h;
  if (v > -50 && v < 3000) { vid1.sum += v; vid1.n++; vid1.max = Math.max(vid1.max, v); }
  for (const p of f.p || []) {
    const ms = shown - p.at;
    if (!(ms > -50 && ms < 3000)) continue;
    const list = e2e.get(p.n) || [];
    list.push(ms);
    if (list.length > 20) list.shift();
    e2e.set(p.n, list);
  }
}

// هر فریمی که واقعاً روی صفحه می‌آد: کد پایین-چپ رو می‌خونیم و با زمان رسیدنش از WebSocket مقایسه می‌کنیم
function onVideoFrame(now, meta) {
  vFrames++;
  try {
    const n = readFrameCode(vid);
    const f = n != null && vfAt.get(n);
    if (f) {
      const lag = now - f.at;
      if (lag > -50 && lag < 2000) { lagSum += lag; lagN++; lagMax = Math.max(lagMax, lag); }
      // فریم‌هایی که قبل از این بودن و نمایش داده نشدن (رد شدن) هم پاک می‌شن؛ دکمه‌هاشون
      // اولین بار توی همین فریم روی صفحه دیده می‌شن
      const presses = [];
      for (const [k, x] of vfAt) {
        if (x.p) presses.push(...x.p);
        vfAt.delete(k);
        if (k === n) break;
      }
      f.p = presses;
      noteShown(f, (meta && meta.expectedDisplayTime) || now);
    }
  } catch (e) { /* ignore */ }
  vid.requestVideoFrameCallback(onVideoFrame);
}
if ('requestVideoFrameCallback' in HTMLVideoElement.prototype) vid.requestVideoFrameCallback(onVideoFrame);

async function rxStats() {
  if (!rx) { rxLine = ''; return; }
  try {
    const stats = await rx.pc.getStats();
    stats.forEach((r) => {
      if (r.type === 'inbound-rtp' && r.kind === 'video') {
        const jb = r.jitterBufferEmittedCount ? Math.round(1000 * r.jitterBufferDelay / r.jitterBufferEmittedCount) : '?';
        const codec = r.codecId && stats.get(r.codecId) ? stats.get(r.codecId).mimeType.replace('video/', '') : '';
        rxLine = `${codec} ${r.frameWidth || 0}x${r.frameHeight || 0} ${Math.round(r.framesPerSecond || 0)}fps ` +
          `dec:${r.decoderImplementation || '?'} jb:${jb}ms lost:${r.packetsLost || 0} drop:${r.framesDropped || 0}`;
      }
    });
  } catch (e) { /* ignore */ }
}

const clock = createClock((msg) => net.send(msg));
const wired = WIRED ? createWired({
  canvasBox: $('wiredBox'),
  send: (msg) => net.send(msg),
  onReady: (on) => { $('vidMsg').hidden = on; },
  onShown: (f) => { vFrames++; noteShown(f, performance.now()); },
}) : null;
if (WIRED) $('vidMsg').textContent = 'در حال آماده کردن بازی…';
const net = connect({
  role: 'tv',
  // The host knows a wired screen by this prefix and sends it game states instead of video
  id: (WIRED ? 'wired-' : 'tv-') + Math.random().toString(36).slice(2, 8),
  onStatus: (s) => {
    if (s === 'closed') { wired?.hostGone(); clock.stop(); show('nohost', 'اتصال قطع شد، دوباره وصل می‌شم…'); }
    else clock.start();
  },
  onMessage: (m) => {
    if (m.t === 'welcome') { clock.start(); reportSound(); if (!m.hasHost) show('nohost', 'اپ میزبان روی گوشی باز نیست.'); }
    else if (m.t === 'hostgone') { wired?.hostGone(); clock.start(); e2e.clear(); show('nohost', 'میزبان قطع شد. اپ رو روی گوشی باز نگه دار.'); }
    else if (m.t === 'sync') clock.onSync(m);
    else if (m.t === 'snap') wired?.onSnap(m);
    else if (m.t === 'state') { onState(m); wired?.onState(m); }
    else if (m.t === 'vf') { vfAt.set(m.n, { at: performance.now(), h: m.h, p: m.p }); if (vfAt.size > 600) vfAt.delete(vfAt.keys().next().value); if (!videoOn && screen === 'game') setVideoOn(true); }
    else if (m.t === 'hoststats') { hostLine = m.line; hostStats = m; }
    else if (m.t.indexOf('rtc-') === 0) onRtc(m);
  },
});
if (!WIRED) trySound();     // the app's own WebView always allows sound

function show(id, msg) {
  screen = id;
  document.body.dataset.view = id;
  if (msg) $('nohostMsg').textContent = msg;
  for (const el of document.querySelectorAll('.screen')) el.classList.toggle('on', el.id === id);
}

let lastMenu = '';
function onState(m) {
  state = m;
  if (!WIRED && !rx && Date.now() - lastRtcReq > 5000) { lastRtcReq = Date.now(); net.send({ t: 'rtc-request' }); }
  if (m.joinUrl && m.joinUrl !== qrFor) {
    qrFor = m.joinUrl;
    const qr = window.qrcode(0, 'M');
    qr.addData(qrFor);
    qr.make();
    $('qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 12, scalable: true });
    $('url').textContent = qrFor.replace(/^http:\/\//, '').replace(/\/$/, '');
  }
  if (!m.game) return;
  loadArt(m.game);
  if (m.screen === 'game') {
    if (screen !== 'game') show('game');
    return;
  }
  show('menu');
  const key = JSON.stringify(m, (k, v) => k === 'rtt' ? undefined : v);
  if (key === lastMenu) return;
  lastMenu = key;
  $('menu').dataset.screen = m.screen;
  $('content').innerHTML = layout(m);
  $('players').innerHTML = m.players.map(p => `<div class="player ${p.connected ? '' : 'off'}" style="--c:${p.color}">
    <b>P${p.number}</b><span dir="auto">${esc(p.name)}</span></div>`).join('');
  const setup = ['sides','characters'].includes(m.screen);
  $('tips').innerHTML = `<span><b>A</b>${m.screen === 'ready' ? 'آماده' : 'تأیید'}</span>` +
    (m.screen !== 'catalog' ? '<span><b class="back">B</b>بازگشت</span>' : '') +
    (setup || menuItems(m) ? '<span><i>' + (setup ? '↔' : '↕') + '</i>انتخاب</span>' : '');
}

function choices(s) {
  return '<div class="choices">' + menuItems(s).map((item,i) =>
    `<div class="${i === s.cursor ? 'selected' : ''}">${item}<span>‹</span></div>`).join('') + '</div>';
}

// عکس‌ها از همون اول بار می‌شن که با عوض کردن مبارز، جای خالی دیده نشه
const art = new Map();
function loadArt(game) {
  for (const c of game.characters || []) for (const src of [c.image, c.image2]) {
    if (!src || art.has(src)) continue;
    const im = new Image();
    im.src = src;
    art.set(src, im);
  }
}

// second: لباس دوم، وقتی هر دو بازیکن یک مبارز رو برداشتن (همون قانون sim.js)
function portrait(ch, mirror, second) {
  return `<div class="art ${mirror ? 'mirror' : ''}" style="--tone:${ch.color}">
    <img src="${second && ch.image2 || ch.image}" alt=""></div>`;
}

function side(s, i) {
  const p = s.players.find(p => p.side === i);
  const picking = s.screen === 'sides';
  const hover = s.players.filter(x => x.side === null && x.aim === i);
  const ch = s.game.characters[p?.character ?? i];
  const other = s.players.find(p => p.side === 0);
  const second = i === 1 && !!other && !!p && s.game.characters[other.character] === ch;
  const fixed = picking ? !!p : s.screen === 'characters' ? p.locked : p.ready;
  const tag = picking ? (p ? 'ثبت شد' : 'جای خالی') : s.screen === 'characters'
    ? (fixed ? 'انتخاب شد' : 'انتخاب مبارز') : fixed ? 'آماده' : 'منتظر تأیید';
  return `<div class="side ${fixed ? 'fixed' : ''}" style="--c:${p?.color || hover[0]?.color || '#8891a3'}">
    ${picking ? '<div class="direction">' + (i ? '→' : '←') + '</div>' : portrait(ch, i, second)}
    <div class="caption">
      <div class="who">${p ? 'P' + p.number + ' · ' + esc(p.name) : hover.map(x => 'P' + x.number).join(' / ') || '—'}</div>
      <h2>${picking ? 'سمت ' + sides[i] : ch.name}</h2>
      ${picking ? '' : '<small>' + ch.skill + '</small>'}
      <strong>${fixed ? '✓ ' : ''}${tag}</strong>
    </div></div>`;
}

function layout(s) {
  const [left, right] = s.game.characters;
  const heading = '<h1>' + esc(title(s)) + '</h1>';
  switch (s.screen) {
    case 'catalog':
      return `<div class="cover">${portrait(left, false)}${portrait(right, true)}<div class="slash"></div></div>
        <div class="catalog"><small>مبارزه‌ای　 /　 ۲ بازیکن</small>${heading}
          <div class="en">${esc(s.game.nameEn)}</div>${choices(s)}</div>`;
    case 'guide':
      return `<div class="panel">${heading}
        <div class="guide">
          <b>حرکت</b> جوی‌استیک؛ بالا پرش، پایین نشستن، دو بار جلو یا عقب دَش
          <b>حمله</b> ۱ و ۲ مشت، ۳ و ۴ لگد. انگشت را روی دکمه‌ها بکش یا بین دو دکمه بزن
          <b>دفاع</b> نوار لبه‌ی راست را نگه دار. R1 یا ۱+۳ از نزدیک حریف را می‌گیرد
          <b>کمبو</b> رشته‌هایی مثل ۱·۱·۲ و ۲·۱·۴؛ ویژه‌ها با جهت، مثل ← → ۱
          <b>قدرت</b> L1 + ویژه نسخه‌ی قوی، L1 + R1 ضربه‌ی نهایی. لیست حرکات روی دسته در توقف
        </div></div>`;
    case 'sides': case 'characters': case 'ready': case 'loading':
      return `<div class="stage">${heading}<p>${s.notice || ({
        sides:'جهت را انتخاب کن و دکمه‌ی A را بزن',
        characters:'با چپ و راست مبارزت را عوض کن',
        ready:'برای شروع، هر دو بازیکن دکمه‌ی A را بزنند',
      }[s.screen] || '')}</p></div>
      <div class="match">${side(s,0)}<i>VS</i>${side(s,1)}</div>`;
    case 'paused':
      return `<div class="panel">${heading}
        ${s.players.some(p => !p.connected) ? '<p>برای ادامه، دسته‌ی قطع‌شده را دوباره وصل کن</p>' : ''}
        ${choices(s)}</div>`;
    case 'results':
      return `<div class="panel">${heading}
        <p>${s.results.scores.map(x => esc(x.name) + '　' + x.score.toLocaleString('fa-IR')).join('　 /　 ')}</p>
        ${choices(s)}</div>`;
  }
}
function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

setInterval(() => {
  rxStats();
  if (screen === 'game' && !WIRED) {
    const pings = ((state && state.players) || []).filter((p) => p.number !== 1 && p.connected).map((p) => `${p.name}:${p.rtt != null ? p.rtt : '-'}ms`).join('  ');
    const lag = lagN ? `${Math.round(lagSum / lagN)}ms (max ${Math.round(lagMax)})` : '?';
    if (lagN) net.send({ t: 'lag', ms: Math.round(lagSum / lagN) });
    $('stats').innerHTML = esc(`video lag vs ws ${lag} · shown ${vFrames}fps · ${rxLine} · ${rtcState || 'no video'}`) +
      '<br>' + esc(`phone: ${hostLine}`) + '<br>' + esc(pings);
  }
  if (vid1.n) { vid1.avg = Math.round(vid1.sum / vid1.n); vid1.peak = Math.round(vid1.max); }
  renderLive();
  vid1.sum = 0; vid1.n = 0; vid1.max = 0;
  lagSum = 0; lagN = 0; lagMax = 0; vFrames = 0;
}, 1000);

// ---------- نمایش زنده‌ی FPS و تأخیر (با دکمه‌ی ms روی گوشی میزبان روشن/خاموش می‌شه) ----------
const live = $('live');
const tone = (ms, ok, bad) => ms == null ? '' : ms < ok ? 'good' : ms < bad ? 'warn' : 'bad';
const fps = (f) => `<b class="${f >= 55 ? 'good' : f >= 40 ? 'warn' : 'bad'}">${f}</b>`;
const val = (ms, ok, bad) => ms == null ? '<i>–</i>' : `<b class="${tone(ms, ok, bad)}">${ms}</b>`;
function renderLive() {
  live.hidden = !(state && state.stats);
  if (live.hidden) return;
  const inGame = screen === 'game';
  const hs = hostStats || {};
  const rows = [];
  rows.push(`<div><em>FPS</em> TV ${inGame ? fps(vFrames) : '<i>–</i>'}` +
    (WIRED ? ' (cable)' : ` · phone ${inGame && hs.fps != null ? `${fps(hs.fps)}<small>/${hs.cap}</small>` : '<i>–</i>'}`) +
    ` · sim ${inGame && hs.sim != null ? hs.sim : '<i>–</i>'}</div>`);
  rows.push(`<div><em>VIDEO</em> phone→TV ${inGame ? val(vid1.avg, 60, 110) + 'ms' : '<i>–</i>'}` +
    (inGame && vid1.peak != null ? ` <small>max ${vid1.peak}</small>` : '') + '</div>');
  for (const p of hs.players || []) {
    const list = e2e.get(p.n) || [];
    const last = list.length ? Math.round(list[list.length - 1]) : null;
    const avg = list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : null;
    const link = p.local ? '<small>on phone</small>'
      : `ping ${val(p.rtt, 30, 80)} · btn→phone ${val(p.up, 20, 50)}`;
    rows.push(`<div><em>P${p.n}</em> <span dir="auto">${esc(p.name)}</span> ${link}` +
      ` · btn→TV ${val(last, 90, 150)}ms` + (avg != null ? ` <small>avg ${avg} (${list.length})</small>` : '') + '</div>');
  }
  rows.push(`<div class="foot">clock sync ${clock.err != null ? '±' + Math.max(1, Math.round(clock.err)) + 'ms' : '…'}` +
    ` · btn→TV = button press until the frame shows on this screen</div>`);
  live.innerHTML = rows.join('');
}

// ---------- دکمه‌ی تمام‌صفحه (بالا سمت چپ) ----------
// استاندارد + پیشوند webkit برای مرورگرهای قدیمی‌تر TV و Safari
const fsBtn = $('fsBtn');
const docEl = document.documentElement;
const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;
const canFullscreen = !!(docEl.requestFullscreen || docEl.webkitRequestFullscreen);
const ICON_ENTER = 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5';
const ICON_EXIT = 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5';

function toggleFullscreen() {
  try {
    if (fsElement()) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else {
      const req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
      const p = req.call(docEl, { navigationUI: 'hide' });
      if (p && p.catch) p.catch((e) => console.warn('fullscreen', e));
    }
  } catch (e) { console.warn('fullscreen', e); }
}

function updateFsButton() {
  const on = !!fsElement();
  $('fsLabel').textContent = on ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه';
  $('fsIcon').setAttribute('d', on ? ICON_EXIT : ICON_ENTER);
  wakeFsButton();
}

// در حالت تمام‌صفحه دکمه بعد از چند ثانیه کم‌رنگ می‌شه و با حرکت موس/ریموت برمی‌گرده
let idleTimer = null;
function wakeFsButton() {
  fsBtn.classList.remove('idle');
  clearTimeout(idleTimer);
  if (fsElement()) idleTimer = setTimeout(() => fsBtn.classList.add('idle'), 3000);
}

if (canFullscreen && !WIRED) {
  fsBtn.hidden = false;
  fsBtn.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', updateFsButton);
  document.addEventListener('webkitfullscreenchange', updateFsButton);
  ['mousemove', 'keydown', 'touchstart'].forEach((ev) => document.addEventListener(ev, wakeFsButton, { passive: true }));
  // کلید F روی کیبورد
  document.addEventListener('keydown', (e) => { if (e.key === 'f' || e.key === 'F') toggleFullscreen(); });
}
$('stats').hidden = !new URLSearchParams(location.search).has('stats');
document.addEventListener('keydown', e => {
  if (e.code === 'KeyD') $('stats').hidden = !$('stats').hidden;
});
