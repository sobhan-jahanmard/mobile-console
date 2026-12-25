// Runs in TV browsers from about 2019 on: no syntax newer than Chrome 73 in this page or what it imports (tests/tv.test.mjs),
// or the page never gets past "Connecting…". wired.js is for the app's own web view only.
// صفحه‌ی TV: فقط نمایش. وضعیت رو از میزبان می‌گیره و می‌کشه.
import { connect } from '/shared/net.js';
import { createVideo } from '/shared/video.js';
import { esc, layout, players } from '/shared/menu-view.js';
import { blocked, label, okLabel, tr } from '/shared/labels.js';
import { qrSvg } from '/shared/qr.js';
import { createClock } from '/shared/clock.js';
import { createMenuAudio } from '/shared/menu-audio.js';
const menuAudio = createMenuAudio();

const $ = (id) => document.getElementById(id);
let state = null;
const text = (en, fa) => tr(state || { lang: 'en' }, en, fa);
let screen = 'nohost';
let qrFor = '';
// /tv?wired: the host app opened this page itself, on a screen connected to the phone with a cable
const WIRED = new URLSearchParams(location.search).has('wired');

// ---------- ویدیو از گوشی (WebRTC) ----------
const vid = $('vid');
let videoOn = false, hostLine = '', now = { avg: null, peak: null, fps: 0 };   // now: numbers of the last second (shared/video.js)
let hostStats = null;

// ---------- اجازه‌ی صدا ----------
// مرورگر ممکنه تا قبل از اولین دکمه/کلیک روی همین صفحه، صدا رو پخش نکنه (بعد از هر بار باز یا تازه شدن).
// تا وقتی مرورگر اجازه نده، میزبان صدا رو روی گوشی پخش می‌کنه.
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
  p.then(() => setSoundBlocked(false), (e) => { if (e.name !== 'AbortError') setSoundBlocked(true); });
}
function setSoundBlocked(on) {
  if (on === soundBlocked) return;
  soundBlocked = on;
  $('soundGate').hidden = !on || !(state && state.tv);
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

function setVideoOn(on) {
  videoOn = on;
  vid.hidden = !on;
  $('vidMsg').hidden = on;
}

const clock = createClock((msg) => net.send(msg));
const video = createVideo({
  vid, clock,
  send: (msg) => net.send(msg),
  onAudio(stream) {
    if (aud.srcObject !== stream) aud.srcObject = stream;
    trySound();
  },
  onStop() { aud.srcObject = null; setVideoOn(false); },
});
let wired = null;
const wiredHostGone = () => { if (wired) wired.hostGone(); };
if (WIRED) import('./wired.js').then(({ createWired }) => { wired = createWired({
  canvasBox: $('wiredBox'),
  send: (msg) => net.send(msg),
  onReady: (on) => { $('vidMsg').hidden = on; },
  onShown: (f) => { video.count(); video.noteShown(f, performance.now()); },
}); if (state) wired.onState(state); });
const net = connect({
  role: 'tv',
  // The host knows a wired screen by this prefix and sends it game states instead of video
  id: (WIRED ? 'wired-' : 'tv-') + Math.random().toString(36).slice(2, 8),
  onStatus: (s) => {
    if (s === 'closed') { wiredHostGone(); clock.stop(); show('nohost', text('Reconnecting…', 'در حال اتصال دوباره…')); }
    else clock.start();
  },
  onMessage: (m) => {
    if (m.t === 'welcome') { clock.start(); reportSound(); if (!m.hasHost) show('nohost', text('Open Consolak on the host phone.', 'اپ میزبان روی گوشی باز نیست.')); }
    else if (m.t === 'hostgone') { wiredHostGone(); clock.start(); video.presses.clear(); show('nohost', text('Host disconnected. Keep Consolak open on the phone.', 'میزبان قطع شد. اپ رو روی گوشی باز نگه دار.')); }
    else if (m.t === 'sync') clock.onSync(m);
    else if (m.t === 'cue') menuAudio.play(m.id);
    else if (m.t === 'snap') { if (wired) wired.onSnap(m); }
    else if (m.t === 'state') { onState(m); if (wired) wired.onState(m); }
    else if (m.t === 'vf') { video.onFrame(m); if (!videoOn && screen === 'game') setVideoOn(true); }
    else if (m.t === 'hoststats') { hostLine = m.line; hostStats = m; }
    else if (m.t.indexOf('rtc-') === 0) video.onRtc(m);
  },
});
if (!WIRED) trySound();     // the app's own WebView always allows sound

let canTake = false;
$('take').addEventListener('click', () => net.send({ t: 'take' }));
function show(id, msg, why = '') {
  screen = id;
  if (id !== 'nohost' || !/tv/.test(why)) canTake = false;
  $('take').hidden = !canTake;
  if (canTake) { $('take').textContent = text('Play on this TV · OK', 'بازی روی همین تلویزیون · تأیید'); $('take').focus(); }
  document.body.dataset.view = id;
  if (msg) $('nohostMsg').textContent = msg;
  for (const el of document.querySelectorAll('.screen')) el.classList.toggle('on', el.id === id);
}

let lastMenu = '';
function onState(m) {
  state = m;
  menuAudio.enable(m.tv && !m.phoneAudio && !['setup','loading','game'].includes(m.screen)
    && (WIRED ? m.cableSound : !m.offline && !soundBlocked), m.screen !== 'paused');
  document.documentElement.lang = m.lang || 'fa';
  document.documentElement.dir = m.lang === 'en' ? 'ltr' : 'rtl';
  $('soundGate').hidden = !soundBlocked || !m.tv || !m.phoneAudio;
  $('soundBtn').textContent = tr(m, 'Phone audio · Press OK for TV audio', 'صدا از گوشی پخش می‌شود · تأیید برای صدای تلویزیون');
  $('vidMsg').textContent = tr(m, 'Preparing game…', 'در حال آماده کردن بازی…');
  if (!m.tv || m.screen === 'setup' || m.offline && !WIRED) {
    lastMenu = '';
    // The host chose to play on the phones or without a network, but this TV is here: one press brings the picture over
    canTake = m.screen !== 'setup' && !WIRED;
    show('nohost', m.screen === 'setup' ? label(m, 'setupWait') : m.offline ? tr(m, 'The host plays without a network', 'میزبان بدون شبکه بازی می‌کند') : tr(m, 'Playing on phones', 'بازی روی گوشی‌ها'), 'tv');
    return;
  }
  if (!WIRED) video.ask();
  if (m.joinUrl !== qrFor) {
    qrFor = m.joinUrl;
    $('qr').innerHTML = '';
    if (qrFor) qrSvg(qrFor).then((svg) => { if (m.joinUrl === qrFor) $('qr').innerHTML = svg; });
    $('url').textContent = qrFor.replace(/^http:\/\//, '').replace(/\/$/, '');
  }
  if (!m.game) return;
  loadArt(m.game);
  if (m.screen === 'game') {
    if (screen !== 'game') show('game');
    return;
  }
  show('menu');
  const key = JSON.stringify(m, (k, v) => k === 'rtt' ? undefined : v) + (m.screen === 'catalog' ? new Date().getMinutes() : '');
  if (key === lastMenu) return;
  lastMenu = key;
  $('menu').dataset.screen = m.screen;
  $('content').innerHTML = layout(m);
  $('players').innerHTML = players(m);
  $('menu').classList.toggle('offline', m.offline || !m.joinUrl);
  $('joinText').textContent = tr(m, 'Scan to join as a controller', 'اسکن برای اتصال دسته');
  $('tips').innerHTML = `<span><b>A</b>${okLabel(m)}</span>` +
    (blocked(m) ? '' : `<span><b class="back">B</b>${label(m, 'back')}</span>`);
  const invite = $('content').querySelector('.qr');
  if (invite && m.joinUrl) qrSvg(m.joinUrl).then(svg => { invite.innerHTML = svg; });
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

setInterval(() => {
  now = video.second(screen === 'game' && !WIRED);
  if (screen === 'game' && !WIRED) {
    const pings = ((state && state.players) || []).filter((p) => p.number !== 1 && !p.pad && p.connected).map((p) => `${p.name}:${p.rtt != null ? p.rtt : '-'}ms`).join('  ');
    const lag = now.lag != null ? `${now.lag}ms (max ${now.lagMax})` : '?';
    $('stats').innerHTML = esc(`video lag vs ws ${lag} · shown ${now.fps}fps · ${video.line}`) +
      '<br>' + esc(`phone: ${hostLine}`) + '<br>' + esc(pings);
  }
  renderLive();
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
  rows.push(`<div><em>FPS</em> TV ${inGame ? fps(now.fps) : '<i>–</i>'}` +
    (WIRED ? ' (cable)' : ` · phone ${inGame && hs.fps != null ? `${fps(hs.fps)}<small>/${hs.cap}</small>` : '<i>–</i>'}`) +
    ` · sim ${inGame && hs.sim != null ? hs.sim : '<i>–</i>'}</div>`);
  rows.push(`<div><em>VIDEO</em> phone→TV ${inGame ? val(now.avg, 60, 110) + 'ms' : '<i>–</i>'}` +
    (inGame && now.peak != null ? ` <small>max ${now.peak}</small>` : '') + '</div>');
  for (const p of hs.players || []) {
    const list = video.presses.get(p.n) || [];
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
  $('fsLabel').textContent = on ? text('Exit fullscreen', 'خروج از تمام‌صفحه') : text('Fullscreen', 'تمام‌صفحه');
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
window.__tvReady = true;
