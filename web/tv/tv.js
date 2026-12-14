import { menuItems, sides, title } from '/shared/labels.js';
// صفحه‌ی TV: فقط نمایش. وضعیت رو از میزبان می‌گیره و می‌کشه.
import { connect } from '/shared/net.js';
import { createReceiver, readFrameCode } from '/shared/rtc.js';

const $ = (id) => document.getElementById(id);
let state = null;
let screen = 'nohost';
let qrFor = '';

// ---------- ویدیو از گوشی (WebRTC) ----------
const vid = $('vid');
let rx = null, videoOn = false, rtcState = '', lastRtcReq = Date.now();
const vfAt = new Map();           // شماره‌ی فریم -> زمان رسیدن از راه WebSocket
let lagSum = 0, lagN = 0, lagMax = 0, vFrames = 0, hostLine = '', rxLine = '';

function onRtc(m) {
  if (m.t === 'rtc-stop') { closeRx(); return; }
  if (m.t === 'rtc-offer') {
    closeRx();
    rx = createReceiver({
      send: (msg) => net.send(msg),
      onTrack: (stream) => {
        vid.srcObject = stream;
        const p = vid.play();
        if (p && p.catch) p.catch((e) => console.warn('video play', e));
      },
      onState: (st) => { rtcState = st; },
    });
    window.__rx = rx; // دیباگ
  }
  if (rx) rx.onSignal(m).catch((e) => console.warn('rtc', e));
}
function closeRx() {
  if (rx) { rx.close(); rx = null; }
  vid.srcObject = null; rtcState = '';
  setVideoOn(false);
}
function setVideoOn(on) {
  videoOn = on;
  vid.hidden = !on;
  $('vidMsg').hidden = on;
}

// هر فریمی که واقعاً روی صفحه می‌آد: کد پایین-چپ رو می‌خونیم و با زمان رسیدنش از WebSocket مقایسه می‌کنیم
function onVideoFrame(now) {
  vFrames++;
  try {
    const n = readFrameCode(vid);
    const t = n != null && vfAt.get(n);
    if (t) {
      const lag = now - t;
      if (lag > -50 && lag < 2000) { lagSum += lag; lagN++; lagMax = Math.max(lagMax, lag); }
      vfAt.delete(n);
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

const net = connect({
  role: 'tv',
  id: 'tv-' + Math.random().toString(36).slice(2, 8),
  onStatus: (s) => { if (s === 'closed') show('nohost', 'اتصال قطع شد، دوباره وصل می‌شم…'); },
  onMessage: (m) => {
    if (m.t === 'welcome' && !m.hasHost) show('nohost', 'اپ میزبان روی گوشی باز نیست.');
    else if (m.t === 'hostgone') show('nohost', 'میزبان قطع شد. اپ رو روی گوشی باز نگه دار.');
    else if (m.t === 'state') onState(m);
    else if (m.t === 'vf') { vfAt.set(m.n, performance.now()); if (vfAt.size > 600) vfAt.delete(vfAt.keys().next().value); if (!videoOn && screen === 'game') setVideoOn(true); }
    else if (m.t === 'hoststats') hostLine = m.line;
    else if (m.t.indexOf('rtc-') === 0) onRtc(m);
  },
});

function show(id, msg) {
  screen = id;
  document.body.dataset.view = id;
  if (msg) $('nohostMsg').textContent = msg;
  for (const el of document.querySelectorAll('.screen')) el.classList.toggle('on', el.id === id);
}

let lastMenu = '';
function onState(m) {
  state = m;
  if (!rx && Date.now() - lastRtcReq > 5000) { lastRtcReq = Date.now(); net.send({ t: 'rtc-request' }); }
  if (m.joinUrl && m.joinUrl !== qrFor) {
    qrFor = m.joinUrl;
    const qr = window.qrcode(0, 'M');
    qr.addData(qrFor);
    qr.make();
    $('qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 12, scalable: true });
    $('url').textContent = qrFor.replace(/^http:\/\//, '').replace(/\/$/, '');
  }
  if (!m.game) return;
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

function portrait(ch, mirror) {
  return `<div class="art ${mirror ? 'mirror' : ''}" style="--tone:${ch.color}">
    <img src="${ch.image}" alt=""></div>`;
}

function side(s, i) {
  const p = s.players.find(p => p.side === i);
  const picking = s.screen === 'sides';
  const hover = s.players.filter(x => x.side === null && x.aim === i);
  const ch = s.game.characters[p?.character ?? i];
  const fixed = picking ? !!p : s.screen === 'characters' ? p.locked : p.ready;
  const tag = picking ? (p ? 'ثبت شد' : 'جای خالی') : s.screen === 'characters'
    ? (fixed ? 'انتخاب شد' : 'انتخاب مبارز') : fixed ? 'آماده' : 'منتظر تأیید';
  return `<div class="side ${fixed ? 'fixed' : ''}" style="--c:${p?.color || hover[0]?.color || '#8891a3'}">
    ${picking ? '<div class="direction">' + (i ? '→' : '←') + '</div>' : portrait(ch, i)}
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
          <b>حرکت</b> جوی‌استیک چپ و راست، بالا برای پرش و پایین برای نشستن
          <b>حمله</b> مشت یا لگد، همراه با پایین برای آپرکات یا جارو
          <b>دفاع</b> دفاع را نگه دار. از نزدیک با مشت، حریف را پرتاب کن
          <b>ویژه</b> پرتابه یا همراه با پایین، حرکت مخصوص مبارز
          <b>قدرت</b> دَش با L1، ویژه‌ی قوی با R1 و ضربه‌ی نهایی با L1 + R1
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
  if (screen === 'game') {
    const pings = ((state && state.players) || []).filter((p) => p.number !== 1 && p.connected).map((p) => `${p.name}:${p.rtt != null ? p.rtt : '-'}ms`).join('  ');
    const lag = lagN ? `${Math.round(lagSum / lagN)}ms (max ${Math.round(lagMax)})` : '?';
    if (lagN) net.send({ t: 'lag', ms: Math.round(lagSum / lagN) });
    $('stats').innerHTML = esc(`video lag vs ws ${lag} · shown ${vFrames}fps · ${rxLine} · ${rtcState || 'no video'}`) +
      '<br>' + esc(`phone: ${hostLine}`) + '<br>' + esc(pings);
  }
  lagSum = 0; lagN = 0; lagMax = 0; vFrames = 0;
}, 1000);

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

if (canFullscreen) {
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
