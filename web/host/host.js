// Authoritative console, simulation and WebRTC sender in the host WebView.
import { connect, getInfo } from '/shared/net.js';
import { createController } from '/controllers/index.js';
import { wrapTurn } from '/shared/stage.js';
import { changeScreen, dropPlayer, inMatch, navigate, openUpdate, resetPlayer, roster, screensChanged, returnFromTransfer, touch, turnStage } from './menu.js';
import { cover, GRAPHICS, homeKeys, label, menuKeys, needsUpdate, sameScene, viewKey, viewOptions, tr } from '../shared/labels.js';
import { createFit, measure, phoneName, readChoice, readFit, recommend, saveChoice } from './hardware.js';
import { check, checkAgain, connected, current, download, needsCheck, ready, use, versions } from './updates.js';
import { createMenuAudio, ping } from '../shared/menu-audio.js';
import { soundSession } from '../shared/session.js';
import { createGamepads, createGestureInputs, gameButtons, rumble, watchGamepads } from './gamepads.js';
import { cleanInput, queueInput, nextInputs } from './inputs.js';
import { createSender, drawFrameCode, RESOLUTIONS } from '/shared/rtc.js';
import { createLobby, createDataPeer, hasServer, onlineUrls, usePublicServer } from '/shared/online.js';
import { createBook, own } from './friends.js';
import { dropName, isPicked, myName, newGuest, pickName, readName, sameName } from './username.js';
import { createLan, isPeer } from './lan.js';
import { packCode, readInvite } from './codes.js';
import { createGuestStage } from './online-stage.js';
import { createSpeaker, createVoice, openMic } from './voice.js';
import { canvasFor } from '/controllers/columns.js';
import { createTicker, STEP } from './ticker.js';
import { forget, recovered, remember } from './recover.js';
import { nextBillboard, twoOthers } from '/shared/ads.js';

const PALETTE = ['#c0f86e', '#7dd9ff', '#58e6b8', '#a9b8ff'];
const MAX_PLAYERS = 4;
const HOST_KEY = 'host';
const ONLINE = 'online';
const me = resetPlayer({ key: HOST_KEY, number: 1, name: myName(),
  connId: null, local: true, connected: true, rtt: 0 });
const S = {
  screen: 'boot', games: [], game: null, cursor: 0, index: 0, phase: 0,
  // Until it is chosen in the settings: the language of the phone
  lang: localStorage.getItem('mc.lang') || ((navigator.languages || [navigator.language]).some(l => /^fa\b/i.test(l)) ? 'fa' : 'en'),
  // update: the one that waits, or null · transfer: the page of an update
  update: null, transfer: null, arena: 'temple',
  billboard: undefined,      // what the billboard of the arena shows in this match (ads.js); null: the game's own, undefined: not asked yet
  holders: [],               // the two fighters who hold it: never those of this match
  players: [me], tvs: new Set(), info: null, results: null, online: null, tab: 0, net: '',
  // Is there a public lobby server (PUBLIC_URLS in online.js, asked for in load())? Without one Random says "Coming soon" and friends swap
  // codes (codes.js). ?server opens the search and invitations by username on the dev host
  server: new URLSearchParams(location.search).has('server'),
  res: RESOLUTIONS[localStorage.getItem('mc.res')] ? localStorage.getItem('mc.res') : '720p',
  gfx: GRAPHICS.includes(localStorage.getItem('mc.gfx')) ? localStorage.getItem('mc.gfx') : 'medium',
  // The recommended picture of this phone (hardware.js); adapt: it was taken, so it may get simpler when a match runs slowly
  video: null, adapt: true,
  stats: localStorage.getItem('mc.stats') === '1',
  // Nobody chooses a setup, the console sees what is there. The picture: a screen on a cable (HDMI) first, then a TV that opened
  // /tv on the network, and without either the phones themselves (handheld). The network: Wi-Fi first, then the phone's own
  // hotspot (lanIPv4 in both apps). The controllers: every phone that scanned the code, and every Bluetooth gamepad.
  get tv() { return this.tvs.size > 0; },
  get display() { return wired.size ? 'hdmi' : this.tvs.size ? 'network' : ''; },
  // Where other devices reach this phone. '' without Wi-Fi or hotspot (some Androids then report an address of the mobile line)
  get joinUrl() {
    const { ip, httpPort, platform } = this.info || {};
    return ip && (platform === 'dev' || !/^(127\.|169\.254\.|192\.0\.0\.)/.test(ip)) ? `http://${ip}:${httpPort}/` : '';
  },
};
const inputs = Object.create(null);
// Online lobby session while on the online screen or in an online match; guestMode is the invited phone.
let onlineCtl = null, guestMode = false, guestStage = null, guestUi = null, guestShown = null;
let guestLatest = { x: 0, y: 0, b: 0 }, guestLastSent = 0, guestTimer = null;
// Screens on a cable (/tv?wired, opened by the app on the connected display): connId -> {key, failed}.
// They are in S.tvs too, but draw the game themselves (web/tv/wired.js), so they get states instead of video.
const wired = new Map();
const hasStreamTv = () => S.display === 'network';
// No TV at all: the phones show the game themselves. This one draws it, the guests get the same video a TV would.
const handheld = () => !S.tv;
const mutedTvs = new Set();       // TVs whose browser does not allow sound yet (connId)
let sim = null, loopTimer = null;
// برای دیباگ از کنسول مرورگر
window.__mc = { S, inputs, get sim() { return sim; }, get senders() { return senders; }, get view() { return streamView; }, get canvas() { return streamCv; }, get line() { return onlineCtl?.peer?.pc; }, wired, get phoneAudio() { return phoneAudio; } };

// ---------- شبکه ----------
const net = connect({
  role: 'host',
  id: HOST_KEY,
  onMessage: handle,
  onStatus(status) {
    if (status === 'open') return broadcastState();
    for (const id of [...S.tvs, ...S.players.map(p => p.connId).filter(id => id && id !== ONLINE)]) onLeave(id);
  },
});
const to = (target, msg) => {
  if (target === ONLINE) { onlineCtl?.peer?.send(msg); return; }
  net.send({ t: 'to', to: target, msg });
};
const menuAudio = createMenuAudio();
const menuActive = () => !['boot', 'loading', 'game'].includes(S.screen);       // sounds of the menu
const menuMusic = () => S.screen !== 'paused';
function cue(id) {
  if (phoneOutput()) menuAudio.play(id);
  else to('tv', { t: 'cue', id });
}
// The app is in the background (another app, or the screen is off). On a computer the console may sit in a tab behind the one of its TV
const away = () => document.hidden && !(S.info?.platform === 'dev' && S.tv);
const syncMenuAudio = () => menuAudio.enable(!guestMode && menuActive() && phoneOutput() && !document.hidden, menuMusic());
// The first touch lets the sound start where the browser waits for one
window.addEventListener('pointerdown', () => { if (!guestMode) syncMenuAudio(); }, true);

// ---------- استریم ویدیو (WebRTC) ----------
// هر بازی بوم (canvas) خودش رو داره (2D یا WebGL). تصویر همون بوم با captureStream استریم می‌شه
// و موقع عوض شدن بازی/کیفیت، اتصال ویدیو با منبع جدید از نو ساخته می‌شه.
let streamCv = null, streamView = null, streamViewId = null, streamTrack = null, mediaStream = null;
// صدای بازی: روی همین گوشی ساخته می‌شه و کنار تصویر داخل استریم به تلویزیون می‌ره
let streamAudio = null, streamAudioNew = false;
let streamPhones = false;      // the picture is laid out for phones (handheld), not for a TV
let lastSnap = null, repaints = 0;
let viewQueue = Promise.resolve();
let frameNo = 0;
const senders = new Map(); // connId of a TV, or of a guest's phone when there is no TV -> sender
const perf = { renderMs: 0, renderMax: 0, ticks: 0, steps: 0, raf: 0, backup: 0 };

// ---------- Latency measurement ----------
// Controllers and TVs sync their clocks to this page (clock.js). Each new button press arrives with
// its time (at, on the host clock). The next frame sent carries that time, so the TV can measure
// "button press → on TV" right when it shows that frame.
const pressQueue = [];            // presses not yet in a frame: {n: player number, at}
const wiredPresses = [];          // the same for wired screens, which get every state
function receiveInput(p, value, at) {
  const pressed = queueInput(inputs, p.key, value);
  if (!pressed || at == null) return;
  for (const q of [pressQueue, wiredPresses]) {
    q.push({ n: p.number, at: Math.round(at * 10) / 10 });
    if (q.length > 8) q.shift();
  }
}
function noteUplink(p, ms) {
  if (!(ms > -50 && ms < 3000)) return;
  const u = p.up || (p.up = { sum: 0, n: 0, max: 0, avg: null });
  u.sum += ms; u.n++; u.max = Math.max(u.max, ms);
}

// A TV gets the resolution as it is. Phones are wider: the same number of pixels (so the same work for this phone's
// GPU and encoder) in the shape of this phone,
// or of the place between the strips of the pad (controllers/columns.js). The other phones fit it into their own (#stage in shell.css).
function pictureSize() {
  const { w, h } = RESOLUTIONS[S.res];
  if (!handheld()) return { w, h };
  const box = controller.picture(S.game);
  if (box) return canvasFor({ w, h }, box);
  const a = Math.max(innerWidth, innerHeight), b = Math.min(innerWidth, innerHeight);
  const shape = Math.max(w / h, Math.min(2.2, a / b || 2)), even = (n) => Math.floor(n / 16) * 16;
  const height = even(Math.sqrt(w * h / shape));
  return { w: even(height * shape), h: height };
}

function newCanvas() {
  const r = pictureSize();
  const c = document.createElement('canvas');
  c.width = r.w; c.height = r.h;
  placeCanvas(c);
  return c;
}
// On this phone's own screen, or out of sight when a TV shows it
function placeCanvas(c) {
  const parent = handheld() ? controller.stage : document.body;
  c.style.cssText = handheld() ? ''
    : `position:fixed;left:-20000px;top:0;width:${c.width}px;height:${c.height}px;pointer-events:none`;
  if (c.parentNode !== parent) parent.append(c);
}

function useCanvas(c) {
  const old = streamCv, oldTrack = streamTrack;
  streamCv = c;
  // Nobody watches over the network (solo on the phone, or a cable): recording the picture would only cost frames
  if (!c.captureStream || !wantsVideo()) {
    if (oldTrack) oldTrack.stop();
    streamTrack = mediaStream = null;
    if (old && old !== c) old.remove();
    return;
  }
  // ۰ = فریم فقط وقتی فرستاده می‌شه که خودمون requestFrame بزنیم (دقیقاً یک فریم به ازای هر تیک)
  mediaStream = c.captureStream(0);
  streamTrack = mediaStream.getVideoTracks()[0];
  if (streamTrack && 'contentHint' in streamTrack) streamTrack.contentHint = 'motion';
  if (streamAudio && streamAudio.track) mediaStream.addTrack(streamAudio.track);
  // replaceTrack روی بعضی دیکدرها بعد از عوض شدن منبع گیر می‌کنه؛ اتصال تازه مطمئن‌تره (حدود نیم ثانیه، توی لابی)
  for (const id of [...senders.keys()]) if (watching(id)) startSender(id); else stopSender(id);
  if (oldTrack) oldTrack.stop();
  if (old && old !== c) old.remove();
}

function blankCanvas() {
  const c = newCanvas();
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0b0d17'; ctx.fillRect(0, 0, c.width, c.height);
  useCanvas(c);
  pushFrame();
}

function getMediaStream() {
  if (!mediaStream) { if (streamCv && streamView) useCanvas(streamCv); else blankCanvas(); }
  return mediaStream;
}

function pushFrame() {
  if (streamTrack && streamTrack.requestFrame) streamTrack.requestFrame();
}

function startSender(tvId) {
  stopSender(tvId);
  const stream = getMediaStream();
  if (!stream || !window.RTCPeerConnection) { console.warn('WebRTC/captureStream not available'); return; }
  const snd = createSender({
    stream,
    maxBitrate: RESOLUTIONS[S.res].bitrate,
    localIp: S.info && S.info.ip,
    send: (msg) => to(tvId, msg),
    onState: (st) => {
      console.log('rtc', tvId, st);
      if (st === 'connected') repaints = 4;        // the match may be paused: show it the last picture anyway
      if (st === 'failed') setTimeout(() => watching(tvId) && startSender(tvId), 1000);
    },
  });
  senders.set(tvId, snd);
}
function stopSender(tvId) {
  const s0 = senders.get(tvId);
  if (s0) { s0.close(); senders.delete(tvId); to(tvId, { t: 'rtc-stop' }); }
}
// Who gets the video: every TV on Wi-Fi when no screen is on a cable, or every guest when there is no TV
const watching = (id) => id !== ONLINE && (handheld() ? S.players.some(p => p.connId === id) : hasStreamTv() && S.tvs.has(id));
const wantsVideo = () => [...S.tvs, ...S.players.map(p => p.connId)].some(id => id && watching(id));
function syncSenders() {
  for (const id of [...senders.keys()]) if (!watching(id)) stopSender(id);
  // Guests draw the menus themselves, so they need no connection before there is a game
  const ids = handheld() ? (streamView ? S.players.map(p => p.connId).filter(id => id && id !== ONLINE) : []) : [...S.tvs];
  for (const id of ids) if (watching(id) && !senders.has(id)) startSender(id);
}

// A screen or a guest came or went: give the picture the right shape, place and sound, and connect who should see it.
// The scene stays loaded, so a TV can come and go in the middle of a match.
function syncPicture() {
  if (!wired.size && S.game && ['loading', 'game', 'paused', 'results'].includes(S.screen)) ensureStreamView(S.game.id).catch(console.error);
  viewQueue = viewQueue.catch(console.error).then(async () => {
    if (S.tv && wired.size && !hasStreamTv()) { syncSenders(); return; }
    if (streamView) {
      const { w, h } = pictureSize();
      let changed = streamPhones !== handheld() || streamCv.width !== w || streamCv.height !== h;
      if (changed) {
        if (!streamView.setLayout) { const id = streamViewId; streamViewId = null; await buildStreamView(id); return; }
        streamPhones = handheld();
        streamView.setLayout({ width: w, height: h, phones: streamPhones });
        placeCanvas(streamCv);
        repaints = 4;
      }
      changed = syncStreamAudio(await import(`/games/${streamViewId}/view.js`)) || changed;
      if (changed) useCanvas(streamCv);
    }
    syncSenders();
  });
}
// The sound inside the video, only for TVs. Without one this phone plays it (syncPhoneAudio).
function syncStreamAudio(mod) {
  const want = hasStreamTv() && !!mod.createAudio;
  if (want === !!streamAudio) return false;
  if (want) {
    try { streamAudio = mod.createAudio(); streamAudioNew = true; streamAudio.setAway?.(away()); } catch (e) { console.warn('audio', e); }
  } else { streamAudio.destroy(); streamAudio = null; }
  return true;
}
// Nothing moves while a match is paused or over, but a screen that just joined or changed still needs a picture
setInterval(() => {
  if (!repaints) return;
  repaints--;
  if (S.screen === 'game' || !lastSnap || !streamView) return;
  streamView.render(lastSnap);
  drawCode();
  pushFrame();
}, 300);

// ---------- Screens on a cable ----------
// Nothing can show the game right now (the wired page is still loading it): the match waits
const screenNotReady = () => handheld() ? !streamView || streamViewId !== S.game?.id : wired.size > 0 && !hasStreamTv() && ![...wired.values()].some(w => w.key === viewKey(S));
async function wiredReady(phase) {
  for (const t0 = performance.now(); screenNotReady() && phase === S.phase && performance.now() - t0 < 40000;) {
    if (wired.size && [...wired.values()].every(w => w.failed === viewKey(S))) throw new Error('the wired screen could not load the game');
    await new Promise(r => setTimeout(r, 50));
  }
  if (phase === S.phase && screenNotReady()) throw new Error('Display timed out');
}
function sendWired(snap, events) {
  const h = Math.round(performance.now() * 10) / 10;
  if (S.tv && wired.size) {
    const m = { t: 'snap', h, s: snap };
    if (events.length) m.e = events;
    if (wiredPresses.length) m.p = wiredPresses.splice(0);
    for (const id of wired.keys()) to(id, m);
  }
  if (onlineCtl?.peer && S.players.some(p => p.online)) {
    const m = { t: 'snap', h, s: snap };
    if (events.length) m.e = events;
    to(ONLINE, m);
  }
}
// ---------- Sound from this phone ----------
// Without a TV the sound comes from this phone only: the guests' phones would play it late and over each other.
// The app says if the cable carries sound (window.__cableSound and the 'cablesound' event; SoundOutput.java and
// SoundOutput.swift). If it does, the wired page plays it. If not, this phone plays it on its own speaker.
let phoneAudio = null, phoneAudioFor = '', phoneAudioNew = false;
const cableSound = () => window.__cableSound !== false;
const matchAudio = () => [streamAudio, phoneAudio].filter(Boolean);
function syncPhoneAudio() {
  const id = S.game?.id;
  const want = id && phoneOutput() ? id : '';
  if (want === phoneAudioFor) return;
  phoneAudioFor = want;
  if (phoneAudio) { phoneAudio.destroy(); phoneAudio = null; }
  // iPhone: play even when the ring/silent switch is on silent
  soundSession(want ? 'playback' : 'auto');
  if (!want) return;
  import(`/games/${id}/view.js`).then((mod) => {
    if (phoneAudioFor !== want || phoneAudio || !mod.createAudio) return;
    phoneAudio = mod.createAudio({ monitor: true });
    phoneAudioNew = true;
    phoneAudio.setAway?.(away());
  }).catch((e) => console.warn('phone audio', e));
}
window.addEventListener('cablesound', () => refresh());

// Only wired screens left: this page has no picture to build, so free its memory and GPU
function releaseStreamView() {
  viewQueue = viewQueue.catch(console.error).then(() => {
    if (!S.tv || !wired.size || hasStreamTv()) return;
    if (streamView) { try { streamView.destroy(); } catch (e) { /* ignore */ } }
    if (streamAudio) streamAudio.destroy();
    if (streamTrack) streamTrack.stop();
    if (streamCv) streamCv.remove();
    streamView = streamViewId = streamAudio = streamTrack = streamCv = mediaStream = null;
  });
}

// نمای بازی رو (یک بار) می‌سازه؛ درخواست‌های هم‌زمان پشت سر هم اجرا می‌شن
let streamKey = '';
function ensureStreamView(id) {
  viewQueue = viewQueue.catch(console.error).then(async () => {
    if (S.game && (streamViewId !== id || !streamView || streamKey !== viewKey(S))) await buildStreamView(id);
  });
  return viewQueue;
}
function dropStreamView() {
  if (streamView) { try { streamView.destroy(); } catch (e) { /* ignore */ } }
  streamView = streamViewId = null;
  streamKey = '';
}
// The billboard behind the fighters (manifest: billboard). Every match asks for a new ad while its view is loading; screens on a cable get it
// with the state. A slow answer holds up nobody: it is shown when it comes
const showBillboard = () => (S.billboard === undefined ? null : streamView?.setBillboard?.(S.billboard, S.holders));
async function askBillboard(phase) {
  if (!S.game.billboard) return;
  S.holders = twoOthers(S.game.characters.map(c => c.id), viewOptions(S).fighters);
  const next = await nextBillboard({ dev: S.info?.platform === 'dev', arena: S.arena, lang: S.lang });
  if (!S.game || ![phase, phase + 1].includes(S.phase)) return;
  S.billboard = next;
  broadcastState();
  await showBillboard();
}
async function buildStreamView(id) {
  const options = viewOptions(S), key = viewKey(S);
  const mod = await import(`/games/${id}/view.js`);
  if (mod.preload) await mod.preload(options);
  lastSnap = null;        // it may show fighters that are gone now
  if (streamView?.changeFighters && streamViewId === id && sameScene(key, streamKey)) {
    streamKey = '';
    await Promise.race([streamView.changeFighters(options.fighters), new Promise((r) => setTimeout(r, 20000))]);
    streamKey = key;
    return;
  }
  if (streamView) { try { streamView.destroy(); } catch (e) { /* ignore */ } streamView = null; }
  const c = newCanvas();
  streamPhones = handheld();
  streamView = mod.createView(c, { width: c.width, height: c.height, phones: streamPhones, ...options });
  showBillboard();
  // صبر تا مدل‌ها و شیدرها آماده بشن (صفحه‌ی «در حال بارگذاری»)، ولی نه بیشتر از ۲۰ ثانیه
  if (streamView.ready) await Promise.race([streamView.ready, new Promise((r) => setTimeout(r, 20000))]);
  streamViewId = id;
  streamKey = key;
  if (streamAudio) { streamAudio.destroy(); streamAudio = null; }
  syncStreamAudio(mod);
  loadCapLevel();
  useCanvas(c);
  syncPicture();          // a TV may have come or gone while this was loading
}

// ---------- نرخ فریم تطبیقی ----------
// اگه گوشی نتونه همه‌ی فریم‌ها رو ضبط/انکود کنه، فریم‌ها توی صف جمع می‌شن و تأخیر تا ~۱ ثانیه بالا می‌ره.
// پس هر ثانیه چک می‌کنیم چند فریم واقعاً به WebRTC رسیده؛ اگه عقب بود، نرخ رو یه پله پایین میاریم.
// In handheld mode the cap applies to capture. With a Wi-Fi TV it also saves off-screen rendering work.
const CAP_LEVELS = [
  { fps: 60, pat: [1] },
  { fps: 45, pat: [1, 1, 1, 0] },
  { fps: 30, pat: [1, 0] },
  { fps: 20, pat: [1, 0, 0] },
];
const cap = {
  level: 0, tick: 0, pushed: 0, lastSrc: -1, behind: 0, lagHigh: 0, good: 0,
  gameSecs: 0,      // چند ثانیه از شروع صفحه‌ی بازی گذشته (چند ثانیه‌ی اول، لود و کامپایل شیدر، شمرده نمی‌شه)
  wait: 20,         // چند ثانیه تأخیر کم لازمه تا یه پله نرخ فریم بالا بره
  upAt: 0,          // آخرین باری که نرخ فریم بالا رفت (ثانیه‌ی بازی)
};
const WARMUP_SECS = 6;
// نسخه‌ی ۲: سطح‌های ذخیره‌شده‌ی قبلی (که هیچ‌وقت برنمی‌گشتن) نادیده گرفته می‌شن
// TV streams and guest phone streams use different layouts, so remember their capture limits separately.
const capKey = () => `mc.cap2.${handheld() ? 'phone.' : ''}${S.res}.${streamViewId || ''}`;
function loadCapLevel() {
  cap.level = Math.min(CAP_LEVELS.length - 1, +localStorage.getItem(capKey()) || 0);
  cap.behind = 0; cap.lagHigh = 0; cap.lastSrc = -1;
}
function capDown(reason) {
  cap.good = 0;
  // اگه تازه نرخ فریم بالا رفته بود و دوباره نکشید، دفعه‌ی بعد دیرتر امتحان کن
  if (cap.upAt && cap.gameSecs - cap.upAt < 20) cap.wait = Math.min(cap.wait * 2, 240);
  cap.upAt = 0;
  if (cap.level >= CAP_LEVELS.length - 1) return;
  cap.level++;
  cap.behind = 0; cap.lagHigh = 0;
  localStorage.setItem(capKey(), cap.level);
  console.log(`capture -> ${CAP_LEVELS[cap.level].fps}fps (${reason})`);
}

function drawCode() {
  frameNo = (frameNo + 1) & 0xffff;
  if (streamView.drawCode) streamView.drawCode(frameNo);
  else drawFrameCode(streamCv.getContext('2d'), frameNo, streamCv.width, streamCv.height);
}
function renderStreamFrame(snap) {
  if (!streamView) return;
  const receivers = [];
  for (const [id, snd] of senders) if (snd.pc.connectionState === 'connected') receivers.push(id);
  const { pat } = CAP_LEVELS[cap.level];
  const capture = receivers.length > 0 && pat[cap.tick++ % pat.length];
  if (!capture && !handheld()) return;
  const t0 = performance.now();
  streamView.render(snap);
  const dt = performance.now() - t0;
  perf.renderMs += dt; perf.renderMax = Math.max(perf.renderMax, dt); perf.ticks++;
  if (!capture) return;
  drawCode();
  pushFrame();
  cap.pushed++;
  // شماره‌ی فریم از راه WebSocket هم می‌ره تا TV تأخیر ویدیو رو اندازه بگیره.
  // h = زمان ساخت فریم (ساعت میزبان)، p = دکمه‌هایی که اولین بار توی همین فریم دیده می‌شن
  const vf = { t: 'vf', n: frameNo, h: Math.round(performance.now() * 10) / 10 };
  if (pressQueue.length) vf.p = pressQueue.splice(0);
  for (const id of receivers) to(id, vf);
}

// ---------- The picture for this phone (the page before a game, screen "video") ----------
let gpu = null, fit = null;            // the chip, measured once while the app is open · how this match runs
const encodes = () => S.tv ? hasStreamTv() : S.players.some(p => p.connId && p.connId !== ONLINE);
function advise() {
  const short = Math.min(screen.width, screen.height) * (window.devicePixelRatio || 1);
  return { name: phoneName(gpu, window.__device), ...recommend({
    gpu, device: window.__device, memory: (navigator.deviceMemory || 0) * 1024, cores: navigator.hardwareConcurrency || 0,
    stream: encodes(), short: handheld() ? short : 0, fit: readFit(S.games[S.index].id, encodes()),
  }) };
}
async function openVideo() {
  const phase = S.phase;
  S.video = { checking: true };
  refresh();
  if (!gpu) {
    const [found] = await Promise.all([measure(), new Promise(r => setTimeout(r, 700))]);
    gpu = found;
    console.log('hardware', JSON.stringify({ ...gpu, device: window.__device || null }));
  }
  S.video = advise();
  if (phase !== S.phase) return;
  const { gfx, res } = readChoice(S.games[S.index].id) || S.video;
  Object.assign(S, { gfx, res });
  refresh();
}
// A TV came or went, or the phone got hot, while the page is open: the mark moves, and a choice nobody changed goes with it
function renewAdvice() {
  if (S.screen !== 'video' || !S.video || S.video.checking) return;
  const old = S.video, same = S.gfx === old.gfx && S.res === old.res;
  S.video = advise();
  if (same) Object.assign(S, { gfx: S.video.gfx, res: S.video.res });
}
window.addEventListener('device', () => { renewAdvice(); refresh(); });
function takeVideo() {
  saveChoice(S.games[S.index].id, S.gfx, S.res, S.video);
  S.adapt = S.gfx === S.video.gfx && S.res === S.video.res;
  localStorage.setItem('mc.gfx', S.gfx);
  localStorage.setItem('mc.res', S.res);
}

// A recommended picture follows this WebView's render cadence, even with no WebRTC feedback.
const graphics = { view: null, phase: -1, target: 0, seconds: 0, slow: 0, good: 0, wait: 30, raisedAt: 0 };
function adjustRenderQuality(fps, avg, target, active) {
  if (!active || document.hidden || !S.adapt || !streamView?.lowerQuality || !streamView.raiseQuality) {
    graphics.view = null;
    return;
  }
  if (graphics.view !== streamView || graphics.phase !== S.phase || graphics.target !== target) {
    Object.assign(graphics, { view: streamView, phase: S.phase, target, seconds: 0, slow: 0, good: 0, wait: 30, raisedAt: 0 });
  }
  if (++graphics.seconds <= WARMUP_SECS) return;
  if (fps < target * 0.85) {
    graphics.good = 0;
    if (++graphics.slow < 3) return;
    graphics.slow = 0;
    if (streamView.lowerQuality()) {
      // Hot or saving power, the phone holds itself back (an iPhone draws 30 pictures a second then): that says nothing about the chip
      if (!window.__device?.hot && !window.__device?.saver) fit?.lowered();
      if (graphics.raisedAt && graphics.seconds - graphics.raisedAt < 20) graphics.wait = Math.min(graphics.wait * 2, 240);
      graphics.raisedAt = 0;
      console.log(`quality -> ${streamView.quality()} (${Math.round(fps)}/${target} render fps)`);
    }
    return;
  }
  graphics.slow = 0;
  const budget = 1000 / target;
  if (fps < target * 0.95 || avg > budget * 0.6) { graphics.good = 0; return; }
  if (++graphics.good < graphics.wait) return;
  graphics.good = 0;
  if (streamView.raiseQuality()) {
    graphics.raisedAt = graphics.seconds;
    console.log(`quality -> ${streamView.quality()} (render recovered)`);
  }
}

// آمار انکودر + دمای باتری + کنترل نرخ فریم، هر ثانیه
let perfAt = performance.now();
setInterval(async () => {
  let enc = '';
  const pushed = cap.pushed; cap.pushed = 0;
  const now = performance.now(), rate = 1000 / (now - perfAt);
  perfAt = now;
  const { ticks, steps, renderMax, raf, backup } = perf;
  const avg = ticks ? perf.renderMs / ticks : 0;
  Object.assign(perf, { renderMs: 0, renderMax: 0, ticks: 0, steps: 0, raf: 0, backup: 0 });
  const fps = ticks * rate;
  const target = handheld() ? 60 : CAP_LEVELS[cap.level].fps;
  const active = S.screen === 'game' && (handheld() || pushed > 0);
  adjustRenderQuality(fps, avg, target, active);
  if (active && !document.hidden && cap.gameSecs > WARMUP_SECS && !window.__device?.hot && !window.__device?.saver) {
    fit?.second(fps < target * 0.85 || cap.level > 1);       // a picture that can't be recorded fast enough is too heavy too
  }
  for (const snd of senders.values()) {
    if (snd.pc.connectionState !== 'connected') continue;
    try {
      const stats = await snd.pc.getStats();
      let codec = '';
      stats.forEach((r) => {
        if (r.type === 'media-source' && r.kind === 'video' && typeof r.frames === 'number') {
          // فریم‌هایی که واقعاً به WebRTC رسیدن در برابر فریم‌هایی که فرستادیم
          if (cap.lastSrc >= 0 && S.screen === 'game' && cap.gameSecs > WARMUP_SECS && pushed > 10) {
            const got = r.frames - cap.lastSrc;
            if (got < pushed * 0.93) { if (++cap.behind >= 2) capDown(`source ${got}/${pushed}`); }
            else cap.behind = 0;
          }
          cap.lastSrc = r.frames;
        }
        if (r.type === 'outbound-rtp' && r.kind === 'video') {
          enc = `${r.frameWidth || 0}x${r.frameHeight || 0} ${Math.round(r.framesPerSecond || 0)}fps ` +
            `${r.encoderImplementation || '?'} ${r.qualityLimitationReason && r.qualityLimitationReason !== 'none' ? 'limit:' + r.qualityLimitationReason : ''}`;
          if (r.codecId && stats.get(r.codecId)) codec = stats.get(r.codecId).mimeType.replace('video/', '');
        }
      });
      enc = `${codec} ${enc}`;
    } catch (e) { /* ignore */ }
    break;
  }
  let temp = '';
  try { if (window.AndroidBridge && window.AndroidBridge.batteryTemp) temp = `${window.AndroidBridge.batteryTemp().toFixed(1)}°C`; } catch (e) { /* old APK */ }
  cap.gameSecs = S.screen === 'game' ? cap.gameSecs + 1 : 0;
  const q = streamView && streamView.quality ? streamView.quality() : -1;
  const captureFps = Math.round(pushed * rate);
  const line = `${S.res}${q >= 0 ? ' q' + q : ''} · render ${Math.round(fps)}fps ${avg.toFixed(1)}/${renderMax.toFixed(1)}ms · capture ${captureFps}/${CAP_LEVELS[cap.level].fps}fps · ${enc} ${temp}`;
  const players = S.players.filter(p => p.connected).map(p => {
    const u = p.up;
    if (u && u.n) { u.avg = Math.round(u.sum / u.n); u.peak = Math.round(u.max); u.sum = 0; u.n = 0; u.max = 0; }
    return { n: p.number, name: p.name, local: !!(p.local || p.pad), rtt: p.rtt, up: u ? u.avg : null, upMax: u ? u.peak : null };
  });
  const msg = { t: 'hoststats', line, fps: Math.round(fps), sim: Math.round(steps * rate), cap: CAP_LEVELS[cap.level].fps, res: S.res, players };
  if (S.screen === 'game' || S.stats) to('tv', msg);
  // raf / timer: how many loop runs the page's frames made and how many the backup timer had to make
  controller.stats(S.screen === 'game' && S.stats ? `${msg.fps} fps${senders.size ? ` · capture ${captureFps}/${msg.cap}` : ''}${q >= 0 ? ' · q' + q : ''} · ${avg.toFixed(1)} ms · raf ${raf}${backup ? ' +' + backup : ''}` : '');
}, 1000);

function handle(m) {
  switch (m.t) {
    case 'join': onJoin(m); break;
    case 'leave': onLeave(m.id); break;
    case 'from': onFrom(m.from, m.msg); break;
    case 'error': console.warn('relay error', m); break;
  }
}

function addPlayer(key, label) {
  if (S.players.length >= MAX_PLAYERS) return null;
  const number = [2, 3, 4].find(n => !S.players.some(x => x.number === n));
  const p = resetPlayer({ key, number, local: false, name: label + ' ' + number.toLocaleString(S.lang || 'en') });
  S.players.push(p);
  return p;
}

function onJoin({ id, role, name, deviceId }) {
  if (role !== 'tv' && isPeer(deviceId)) return;        // another console on this Wi-Fi, not a pad (lan.js)
  if (role === 'tv') {
    const first = handheld();
    S.tvs.add(id);
    if (String(deviceId).startsWith('wired-')) {
      wired.set(id, { key: '', failed: '' });
      if (first) screensChanged(S);
      syncPicture();
      releaseStreamView();
      refresh();
      return;
    }
    if (first) screensChanged(S);
    refresh();
    if (hasStreamTv()) syncPicture();
    return;
  }
  const key = 'guest-' + (deviceId || id);
  let p = S.players.find(x => x.key === key);
  if (!p) {
    p = addPlayer(key, tr(S, 'Player', 'بازیکن'));
    if (!p) {
      to(id, { t: 'ui', screen: 'full', lang: S.lang });
      return;
    }
  }
  p.customName = !!name;
  if (p.connId && p.connId !== id) {
    to(p.connId, { t: 'ui', screen: 'replaced', lang: S.lang });
    delete inputs[p.key];
  }
  Object.assign(p, { connected: true, connId: id, rtt: null, hint: '' });
  if (name) p.name = String(name).slice(0, 12);
  refresh();
  cue('join');
  if (handheld()) syncPicture();
}

function onLeave(id) {
  lan?.left(id);
  if (S.tvs.delete(id)) {
    mutedTvs.delete(id);
    const wasWired = wired.delete(id);
    stopSender(id);
    releaseStreamView();
    // Also when a TV on the network takes over from the cable: it needs a moment
    if (S.screen === 'game' && (handheld() || wasWired && !wired.size)) changeScreen(S, 'paused');
    syncPicture();
  } else {
    const p = S.players.find(x => x.connId === id);
    if (!p) return;
    p.connId = null;
    stopSender(id);
    gone(p);
  }
  refresh();
}
// Phones drop off Wi-Fi for a moment and come back by themselves, above all while this page is busy loading a match.
// The picks stay for a while then, and a match that is loading goes on: it opens paused if the player is still away.
const GRACE = 8000;
const picking = () => ['characters', 'arenas', 'loading'].includes(S.screen);
function gone(p) {
  p.connected = false;
  delete inputs[p.key];
  if (p.side !== null && picking()) {
    setTimeout(() => {
      if (p.connected || !S.players.includes(p) || !['characters', 'arenas'].includes(S.screen)) return;
      dropPlayer(S, p);
      prune();
      refresh();
    }, GRACE);
    return;
  }
  dropPlayer(S, p);
  prune();
}

// ---------- Bluetooth gamepads ----------
// Players without a phone (gamepads.js). One that comes back gets its seat again: the same gamepad, or any other.
let padGame = null, padKeys = 0;             // the game's button places and vibration patterns
const gamepads = createGamepads({
  join(pad) {
    const free = S.players.filter(p => p.pad && !p.connected);
    const p = free.find(p => p.pad === pad.uid) || free[0] || addPlayer('pad-' + ++padKeys, tr(S, 'Gamepad', 'دسته'));
    if (p) { Object.assign(p, { pad: pad.uid || 'gamepad', connected: true, connId: null, rtt: null }); queueMicrotask(refresh); }
    return p;
  },
  leave(p) { gone(p); refresh(); },
  navigate: (p, key) => command(p, key),
  input(p, value) {
    if (p.side === null || !padGame) return;
    if (padGame.createGamepadInput) { padGestures.read(p, value, padGame.createGamepadInput, performance.now()); return; }
    const b = gameButtons(padGame.BUTTONS, value.b);
    receiveInput(p, { x: value.x, y: value.y, b }, performance.now());
  },
  playing: () => S.screen === 'game',
});

// The fighter on the select page turns as long as the right stick, L1 or R1 is held
setInterval(() => { if (S.screen === 'characters') for (const [p, way] of gamepads.turning()) command(p, `turn${p.side}:${wrapTurn((p.turn || 0) - way)}`); }, 60);

// Gestures of a gamepad (hold, double tap, skill stick) for a game that has them
const padGestures = createGestureInputs((p, value) => { if (p.side !== null && S.screen === 'game') receiveInput(p, value, performance.now()); });
setInterval(() => { if (S.screen === 'game') padGestures.tick(performance.now()); }, 8);
// What a player's pad should know about the match (sim.pad): football's words and modes. Only sent when it changed
function tellPads() {
  if (!sim?.pad) return;
  for (const p of S.players) {
    if (p.side === null) continue;
    const v = sim.pad(p.key), text = JSON.stringify(v);
    if (!v || p.hint === text) continue;
    p.hint = text;
    if (p.local) controller.hint(v);
    else if (p.pad) padGestures.hint(p, v, padGame.createGamepadInput);
    else if (p.connId) to(p.connId, { t: 'pad', phase: S.phase, v });
  }
}

// A blocked browser must never leave the match silent or lock every controller.
const phoneOutput = () => handheld() || [...S.tvs].every(id => wired.has(id) ? !cableSound() : !hasStreamTv() || mutedTvs.has(id));

function prune() {
  S.players = S.players.filter(p => p.connected || ((inMatch(S) || picking()) && p.side !== null));
}

// Messages about the video, from a TV or from a guest's phone that shows the game. true: it was one
function onVideo(connId, msg) {
  if (msg.t === 'lag') {
    if (S.screen !== 'game' || cap.gameSecs <= WARMUP_SECS) return true;
    if (msg.ms > 180) { if (++cap.lagHigh >= 3) capDown('tv lag ' + msg.ms); } else cap.lagHigh = 0;
    // Try a higher capture rate once the stream has recovered.
    if (msg.ms < 120 && cap.behind === 0) {
      cap.good++;
      if (cap.level > 0 && cap.good >= cap.wait) {
        cap.level--; cap.good = 0; cap.upAt = cap.gameSecs; localStorage.setItem(capKey(), cap.level);
        console.log(`capture -> ${CAP_LEVELS[cap.level].fps}fps (recovered)`);
      }
    } else if (msg.ms >= 120) cap.good = 0;
    return true;
  }
  const snd = senders.get(connId);
  if (snd && (msg.t === 'rtc-answer' || msg.t === 'rtc-ice')) snd.onSignal(msg).catch(console.warn);
  else if (msg.t === 'rtc-request' && watching(connId) && (streamView || !handheld()) &&
    (!snd || ['failed', 'closed', 'disconnected'].includes(snd.pc.connectionState))) startSender(connId);
  else return false;
  return true;
}

function onFrom(connId, msg) {
  if (!msg || typeof msg.t !== 'string') return;
  if (msg.t === 'lan') { lan?.receive(connId, msg); return; }
  if (msg.t === 'sync') { to(connId, { t: 'sync', c: msg.c, h: performance.now() }); return; }
  if (S.tvs.has(connId)) {
    // Chrome suspends a background tab's rAF and throttles its timer fallback.
    // Use the visible dev display's refreshes. Only the host clock advances the sim.
    if (msg.t === 'displayFrame') {
      if (S.info?.platform === 'dev' && wired.has(connId) && document.hidden && S.screen === 'game') {
        loopTimer?.displayFrame();
      }
      return;
    }
    if (msg.t === 'view') {
      const w = wired.get(connId);
      if (w) Object.assign(w, { key: String(msg.key || ''), failed: String(msg.failed || '') });
      return;
    }
    if (msg.t === 'sound') {
      if (mutedTvs.has(connId) === !msg.ok) return;
      if (msg.ok) mutedTvs.delete(connId); else mutedTvs.add(connId);
      refresh();
      return;
    }
    onVideo(connId, msg);
    return;
  }
  const p = S.players.find(x => x.connId === connId);
  if (!p || p.local) return;
  if (!p.online && handheld() && onVideo(connId, msg)) return;
  if (msg.t === 'in' && msg.phase === S.phase && S.screen === 'game' && p.side !== null) {
    const value = cleanInput(msg);
    // ts = زمان ارسال، at = زمان فشار دادن دکمه؛ هر دو به ساعت میزبان (اگه دسته هنوز هم‌گام نشده، نیستن)
    if (typeof msg.ts === 'number') noteUplink(p, performance.now() - msg.ts);
    receiveInput(p, value, typeof msg.at === 'number' ? msg.at : null);
  } else if (msg.t === 'nav' && msg.phase === S.phase) {
    command(p, msg.key);
  } else if (msg.t === 'pong') {
    p.rtt = Math.round(performance.now() - msg.ts);
  } else if (msg.t === 'name' && msg.name && !inMatch(S)) {
    p.name = String(msg.name).trim().slice(0, 12) || p.name;
    p.customName = true;
    refresh();
  }
}

setInterval(() => {
  to('ctrl', { t: 'ping', ts: performance.now() });
  broadcastState();
}, 2000);

const colorOf = p => p.cpu ? '#58e6b8' : PALETTE[(p.number - 1) % PALETTE.length];
// Without the list of files: only this phone needs it
const publicUpdate = () => {
  const { batch, parts, versions, app, total, done } = wantedUpdate() || {};
  return parts ? { batch, parts, versions, app, total, done } : null;
};
function state() {
  const { screen, cursor, index, phase, results, notice, res, gfx, adapt, stats, tab } = S;
  return {
    tab, net: S.net, server: S.server, screen, cursor, phase, results, notice, res, gfx, adapt, stats, tv: S.tv, phoneAudio: phoneOutput(), cableSound: cableSound(),
    lang: S.lang, batch: S.info?.batch, versions: versions(), update: publicUpdate(), transfer: S.transfer, arena: S.arena, billboard: S.billboard, holders: S.holders, index,
    // The first page lists every game: only what its cards show
    games: screen === 'catalog' ? S.games.map(g =>
      ({ id: g.id, name: g.name, nameEn: g.nameEn, arenas: g.arenas.slice(0, 1), characters: cover(g) })) : undefined,
    video: screen === 'video' ? S.video : undefined,
    dummy: S.practice ? S.dummy : undefined,              // practice: how the opponent stands { low, guard }
    online: publicOnline(),
    display: S.display, dev: S.info?.platform === 'dev',
    // Paused: the seat on the right stands on the left of the picture right now. The TV puts each move list on its side.
    flip: S.screen === 'paused' && !!lastSnap && lastSnap.p[0].x > lastSnap.p[1].x,
    joinUrl: S.joinUrl,
    game: S.game || S.games[index],
    players: S.players.concat(S.cpu || []).map(p => ({
      number: p.number, name: p.name, connected: p.connected, rtt: p.rtt, color: colorOf(p),
      pad: !!p.pad, local: !!p.local, side: p.side, aim: p.aim, character: p.character, locked: p.locked, ready: p.ready,
      skin: p.skin, vote: p.vote, cpu: !!p.cpu, moves: p.moves, turn: p.turn,
    })),
  };
}

function broadcastState() {
  to('tv', { t: 'state', ...state() });
}

let lastPhase = -1;
function refresh() {
  syncOnline();
  if (guestMode) return;
  if (S.phase !== lastPhase) {
    lastPhase = S.phase;
    if (!['boot', 'loading', 'game', 'paused'].includes(S.screen)) forget();
    for (const p of S.players) p.charged = false;
    for (const k of Object.keys(inputs)) delete inputs[k];
    pressQueue.length = wiredPresses.length = 0;
    padGestures.clear();
    for (const p of S.players) p.hint = '';
    prune();
    gamepads.screenChanged();
  }
  syncPhoneAudio();
  renewAdvice();
  syncMenuAudio();
  const ui = state();
  for (const p of S.players) {
    if (p.online) {
      const { screen, phase, cursor, players, arena, notice, results, flip } = ui;
      to(ONLINE, { t: 'ui', gameId: S.game?.id, rules: rulesOf(S.game), screen, phase, cursor, arena, notice, results, flip,
        players: players.filter(x => x.local || x.number === p.number), number: p.number });
    } else if (p.local) controller.update({ ...ui, number: p.number, voice: voiceLook() });
    else if (p.connId) to(p.connId, { t: 'ui', ...ui, number: p.number });
  }
  broadcastState();
}

function saveLanguage() {
  localStorage.setItem('mc.lang', S.lang);
  for (const p of S.players) if (!p.local && !p.customName && !p.online) {
    p.name = (p.pad ? tr(S, 'Gamepad', 'دسته') : tr(S, 'Player', 'بازیکن')) + ' ' + p.number.toLocaleString(S.lang);
  }
}

// What the open page of an update is about: Kombat's part waits until somebody opens Kombat (S.update.first is Consolak alone)
const wantedUpdate = () => S.transfer && S.transfer.game !== 'duel' && S.update?.first || S.update;
let task;
async function transfer(effect) {
  task?.abort();
  const mine = task = new AbortController(), job = S.transfer, update = wantedUpdate();
  if (!job) return;
  if (effect === 'pause') { job.status = 'paused'; return; }
  // What has arrived stays in the app, for the next time
  if (effect !== 'download') { returnFromTransfer(S); return; }
  job.status = 'progress';
  try {
    const all = await download(update, mine.signal, done => { if (task === mine) { update.done = done; refresh(); } });
    if (!all || task !== mine) return;
    job.status = 'applying';
    refresh();
    await use(update);
    sessionStorage.setItem('mc.updated', JSON.stringify({ game: S.games[S.index].id, console: update === S.update?.first }));
    location.reload();
    return;
  } catch (error) {
    if (task !== mine) return;
    console.error(error);
    job.status = 'failed';
    if (error.storage) S.notice = 'storage';
  }
  refresh();
}
// The first page asks for Consolak's update by itself, and there is no way around it. One that needs a newer app is only told once.
// Kombat's own is not mentioned here: it is asked for when Kombat is opened
let offered = '';
async function lookForUpdate() {
  S.update = await check().catch(() => S.update);
  offerUpdate();
  refresh();
}
function offerUpdate() {
  if (S.screen !== 'catalog' || guestMode || !needsUpdate(S) || S.update.app && offered === S.update.batch) return;
  offered = S.update.batch;
  openUpdate(S, me);
  refresh();
}

const checksContent = () => S.screen === 'catalog' ? S.cursor < S.games.length : S.screen === 'hub';
let updateCheck;
// ---------- Playing with others over the internet: only online, and only with the newest version ----------
const JUST_NOW = 10000;
const onlineItem = () => S.screen === 'hub' && ['multi', 'online'].includes(menuKeys(S)[S.cursor]) ? menuKeys(S)[S.cursor] : '';
/** Friends or Random was opened. S.net: 'checking', 'offline', or '' when the page may be used. Local needs no internet */
async function goOnline() {
  if (connected() && !needsCheck(JUST_NOW) && !needsUpdate(S, S.game)) { S.net = ''; return; }
  S.net = 'checking';
  refresh();
  S.update = await check().catch(() => S.update);
  S.net = connected() ? '' : 'offline';
  const o = S.online;
  if (needsUpdate(S, S.game) && S.screen === 'multi' && S.tab > 0 && !guestMode && !(o?.found || o?.incoming || o?.outgoing || o?.peer || o?.swap)) {
    S.tab = 0;                                                // back from there is Local: this page stays closed until the update is here
    openUpdate(S, me, S.game);
  }
  refresh();
}
for (const type of ['online', 'offline']) addEventListener(type, () => {
  checkAgain();
  if (S.screen === 'multi' && S.tab > 0 && !guestMode) goOnline();
});
function command(p, key, checked = false) {
  if (guestMode || (S.online?.peer && !p.local && !p.online)) return;
  if (p.online && S.screen === 'sides' && key === 'back' && p.aim === null) {
    onlineHostLost(onlineCtl);
    return;
  }
  if (String(key).startsWith('turn')) { if (turnStage(S, p, key)) refresh(); return; }
  const tapped = String(key).startsWith('tap:'), tabBefore = S.screen === 'multi' ? S.tab || 0 : 0;
  if (tapped) {
    if (updateCheck?.phase === S.phase) return;
    key = touch(S, p, key.slice(4));
    if (!key) return;
  }
  if (!checked && checksContent()) {
    const phase = S.phase;
    if (updateCheck?.phase === phase && key !== 'back') {
      if (key === 'ok') updateCheck.players.add(p);
      return;
    }
    // The way online asks every time. Without internet Multiplayer still opens at once, for Local
    const item = onlineItem();
    if (key === 'ok' && p.connected && needsCheck(item && (item === 'online' || connected()) ? JUST_NOW : undefined)) {
      const asking = updateCheck = { phase, players: new Set([p]) };
      S.notice = 'checking';
      refresh();
      check().then(update => {
        if (phase !== S.phase) return;
        S.update = update;
        S.notice = '';
        for (const player of asking.players) {
          if (S.phase !== phase) break;
          if (player.connected) command(player, key, true);
        }
        refresh();
      }).catch(error => {
        if (phase !== S.phase) return;
        console.error(error);
        S.notice = 'error';
        refresh();
      }).finally(() => { if (updateCheck === asking) updateCheck = null; });
      return;
    }
  }
  const before = S.screen;
  if (key === 'ok' && onlineItem() === 'online' && !needsUpdate(S, S.games[S.index]) && !connected()) { S.notice = 'needsNet'; cue('error'); refresh(); return; }
  const effect = navigate(S, p, key);
  if (S.screen === 'multi' && S.tab > 0 && S.tab !== tabBefore || effect === 'net-check') goOnline();
  if (before !== 'game') cue(S.notice ? 'error' : key === 'back' ? 'back' :
    before !== S.screen ? 'open' : key === 'ok' ? 'ok' : 'move');
  if (before === 'video' && S.screen === 'hub') takeVideo();
  if (effect === 'language') saveLanguage();
  if (effect === 'online') openOnline();
  else if (effect === 'online-close') closeOnline();
  else if (effect === 'online-invite') onlineInvite();
  else if (effect === 'online-cancel') onlineCancel();
  else if (effect === 'online-accept') onlineAccept();
  else if (effect === 'online-decline') onlineDecline();
  else if (effect === 'online-leave') { S.online.searching = false; onlineLeave(); }
  else if (effect === 'voice') pickVoice();
  else if (effect === 'match-accept') acceptMatch();
  else if (effect === 'match-decline') leaveMatch(onlineCtl, { tell: true });
  else if (effect === 'profile') controller.editName();
  else if (effect === 'user-ask') controller.askFriend();
  else if (effect === 'user-share') shareName();
  else if (effect?.startsWith('friend-')) friendEffect(effect);
  else if (effect === 'code-make') invite();
  else if (effect === 'code-ask') controller.askFriend();
  else if (effect === 'code-share') shareText(S.online.swap.text);
  else if (effect === 'code-cancel') onlineLeave();
  else if (['download', 'pause', 'close'].includes(effect)) transfer(effect);
  if (effect === 'stop' || effect === 'restart') { stopLoop(); sim = null; for (const a of matchAudio()) a.stopMusic(0); }
  if (onlineCtl?.matched && ['catalog', 'hub', 'multi'].includes(S.screen)) {
    stopLoop(); sim = null;
    for (const a of matchAudio()) a.stopMusic(0);
    closeOnline();
  }
  if (S.screen === 'video' && before !== 'video') openVideo();
  refresh();
  if (effect === 'start' || effect === 'restart') startGame();
}

async function startGame() {
  const g = S.game;
  const phase = S.phase;
  try {
    const { createSim } = await import('/games/' + g.id + '/sim.js');
    padGame = { ...await import(`/controllers/${g.id}/buttons.js`), ...await import(`/controllers/${g.id}/haptics.js`) };
    remember(S);
    const billboard = askBillboard(phase).catch(error => console.warn('billboard', error));
    if (handheld() || hasStreamTv()) {
      await ensureStreamView(g.id).catch(error => {
        if (phase !== S.phase) return;
        // Once more from nothing: a lost graphics context or a file that did not arrive must not cost the match
        console.warn('match view', error);
        dropStreamView();
        return ensureStreamView(g.id);
      });
    }
    await wiredReady(phase);
    await Promise.race([billboard, new Promise(resolve => setTimeout(resolve, 2500))]);
    const deadline = performance.now() + 90000;
    while (phase === S.phase && onlineCtl?.peer && onlineCtl.ready !== phase) {
      if (performance.now() > deadline) throw Error('Guest display timed out');
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    if (phase !== S.phase) return;
    sim = createSim({ lang: S.lang, practice: !!S.practice, dummy: S.dummy, players: roster(S).map(p => ({
      id: p.key, name: p.name, color: colorOf(p), ch: g.characters[p.character].id, skin: p.skin, cpu: !!p.cpu,
    })) });
    syncSenders();
  } catch (error) {
    console.error(error);
    if (phase !== S.phase) return;
    changeScreen(S, 'characters');
    S.notice = 'error';
    refresh();
    return;
  }
  S.results = null;
  lastSnap = null;
  changeScreen(S, roster(S).every(p => p?.connected) && !away() ? 'game' : 'paused');
  localStorage.setItem('mc.recent', g.id);
  refresh();
  const ticker = createTicker();
  let last = performance.now(), overAt = 0;
  stopLoop();
  if (handheld() || hasStreamTv()) fit = createFit(g.id, encodes(), S.gfx, S.res);
  loopTimer = startLoop(() => {
    const now = performance.now();
    for (const a of matchAudio()) a.setPaused(S.screen === 'paused');
    if (S.screen === 'paused' || screenNotReady()) {
      if (overAt) overAt += now - last;
      last = now;
      return;
    }
    const steps = ticker.steps((now - last) / 1000);
    last = now;
    let stepped = false;
    const all = [];
    for (let i = 0; i < steps; i++) {
      const events = sim.step(STEP, nextInputs(inputs));
      perf.steps++;
      if (events.length) { handleEvents(events); all.push(...events); }
      stepped = true;
    }
    // فقط وقتی وضعیت عوض شده فریم جدید بساز و بفرست
    if (stepped) {
      const snap = sim.snapshot();
      for (const f of snap.p) {
        const p = S.players.find(p => p.key === f.id);
        const on = snap.ph === 'fight' && f.m >= 200;
        if (!p || p.charged === on) continue;
        p.charged = on;
        if (p.local) controller.finisher(on);
        else if (p.connId) to(p.connId, { t: 'finisher', phase: S.phase, on });
        else if (p.pad && on) rumble(gamepads.idOf(p), [[0, 65, .65, .7], [145, 85, .8, .7]]);
      }
      tellPads();
      lastSnap = snap;
      sendWired(snap, all);
      if (phoneAudio && phoneAudioNew) { phoneAudioNew = false; phoneAudio.join(snap); }
      if (streamAudio && streamAudioNew) { streamAudioNew = false; streamAudio.join(snap); }
      renderStreamFrame(snap);
    }
    if (sim.over) {
      if (!overAt) overAt = now;
      else if (now - overAt > 3000) finishGame();
    }
  });
}

// حلقه‌ی بازی: هم‌گام با رفرش صفحه‌ی گوشی (requestAnimationFrame) که منظم‌تر از setInterval ـه.
// اگه rAF متوقف یا کند شد (مثلاً صفحه کم‌نور شد)، یه تایمر پشتیبان کار رو ادامه می‌ده.
function startLoop(tick) {
  let alive = true, lastRun = 0, raf = 0;
  const run = () => { lastRun = performance.now(); tick(); };
  const onRaf = () => { if (!alive) return; perf.raf++; run(); raf = requestAnimationFrame(onRaf); };
  raf = requestAnimationFrame(onRaf);
  // perf.backup: runs the page's own frames did not make (they come about every 24-32 ms, so ~34 fps when rAF stalls).
  // A picture on this phone's own screen waits for the screen: drawing it in between only makes a slow moment slower.
  const backup = setInterval(() => {
    if (alive && performance.now() - lastRun > (handheld() && !senders.size && !document.hidden ? 150 : 24)) { perf.backup++; run(); }
  }, 8);
  return {
    displayFrame() { if (alive && performance.now() - lastRun >= 4) run(); },
    stop() { alive = false; cancelAnimationFrame(raf); clearInterval(backup); },
  };
}
function stopLoop() {
  if (loopTimer) { loopTimer.stop(); loopTimer = null; }
  fit?.end();
  fit = null;
}

function handleEvents(events) {
  for (const a of matchAudio()) a.events(events);
  for (const e of events) {
    // فقط کسی که ضربه خورده لرزش محکم می‌گیره. echo و own مال خود زننده‌ست و با «ضربه خوردم» قاطی می‌شد.
    if (e.type === 'hit' && !e.echo && !e.own) for (const k of e.ids) feel(k, { kind: 'hit', power: e.power, heavy: !!e.heavy });
    else if (e.type === 'out') feel(e.id, { kind: 'ko' });
  }
}

// خبر به دسته‌ی بازیکن؛ الگوی لرزش رو دسته‌ی خود بازی انتخاب می‌کنه (controllers/<بازی>/haptics.js)
function feel(key, e) {
  if (key === HOST_KEY) { controller.feel(e); return; }
  const p = S.players.find((x) => x.key === key);
  if (p && p.pad) { const id = gamepads.idOf(p); if (id !== null && padGame) rumble(id, padGame.hitPattern(e)); return; }
  if (p && p.connId) to(p.connId, { t: 'buzz', ...e });
}

function finishGame() {
  stopLoop();
  for (const a of matchAudio()) a.stopMusic(1);
  const snap = sim.snapshot();
  const w = sim.winner;
  S.results = {
    winner: w ? { name: w.name, color: w.color, number: roster(S).find(p => p.key === w.id)?.number } : null,
    scores: snap.p.map((p) => ({ name: p.n, color: p.c, score: p.s })).sort((a, b) => b.score - a.score),
  };
  sim = null;
  changeScreen(S, 'results');
  refresh();
}

// ---------- Online multiplayer ----------
// Lobby presence/invites/signals use the separate server (npm run server). Once an invite is accepted,
// menus, inputs and snapshots travel directly between the two phones over a WebRTC data channel.
function publicOnline() {
  const o = S.online;
  if (!o || !['online', 'multi'].includes(S.screen)) return null;
  const { status, id, incoming, outgoing, peer, near, friends, requests, page, searching, swap, failed, found, voice, mic } = o;
  return {
    status, id, incoming, outgoing, peer,
    ...(S.screen === 'multi' ? { near, friends, requests, page, searching, failed, voice, mic, found: found && { name: found.name, mine: found.mine }, swap: swap && { role: swap.role, making: swap.making, name: swap.name } } : {}),
    players: S.screen === 'online' ? o.players.map(p => ({ id: p.id, name: p.name, ping: p.ping ?? null })) : [],
  };
}
function ensureOnlineState() {
  if (!S.online) {
    S.online = { status: 'connecting', id: null, players: [], cursor: 0, incoming: null, outgoing: null, peer: null,
      near: [], friends: [], requests: [], page: null, searching: false, back: null, swap: null, failed: null, found: null, voice: false, mic: false };
    fillOnline();
  }
  return S.online;
}
// ---------- Multiplayer (Kombat): this Wi-Fi, friends, or anyone ----------
// All three find a player in their own way and then use the same invitation and the same direct line. An id like "lan-…" is a
// phone on this Wi-Fi (lan.js); a number is a session on the lobby server. While the menus are open this phone is present on
// both, so it can be invited on any page.
const book = createBook();
let lan = null;
const line = (ctl, id) => typeof id === 'string' ? lan : ctl.lobby;
const gameKey = game => game ? `${game.id}@${rulesOf(game)}` : null;
const RESTING = ['catalog', 'hub', 'settings', 'language', 'guide', 'invite', 'multi', 'online'];
// Random works in two steps since both have to accept: phones with the older way are never matched with this one
const searchKey = game => gameKey(game) + '~2';
const canPlay = game => !!game && !needsUpdate(S, game);
const reachable = () => !guestMode && RESTING.includes(S.screen) && !(S.online?.found || S.online?.peer || S.online?.incoming || S.online?.outgoing || S.online?.swap);
const onlineShown = () => !guestMode && ['online', 'multi'].includes(S.screen);
// The open page can't do without the lobby server
const needsLobby = () => onlineShown() && (S.screen === 'online' || S.server && S.tab > 0);
let wasBusy = null;

// Who is there changes under the player's thumb: the selection stays on the row it was on
function fillOnline() {
  const o = S.online;
  if (!o) return;
  const key = S.screen === 'multi' ? menuKeys(S)[S.cursor] : null;
  o.near = lan ? lan.players.sort((a, b) => a.name.localeCompare(b.name) || (a.id < b.id ? -1 : 1)) : [];
  o.friends = book.friends();
  o.requests = book.requests();
  if (o.page && ![...o.friends, ...o.requests].some(f => f.code === o.page.code)) o.page = null;
  if (S.screen !== 'multi') return;
  const keys = menuKeys(S), at = keys.indexOf(key);
  S.cursor = at >= 0 ? at : Math.max(0, Math.min(S.cursor, keys.length - 1));
}
// Everything that follows from the page that is open: looking around on the Wi-Fi, the lobby, and what others see of us
function syncOnline() {
  if (!S.info || !window.RTCPeerConnection) return;
  lan ??= createLan({
    id: own('mc.lanId', 8), name: () => me.name, busy: () => !!wasBusy, address: () => S.joinUrl ? S.info : null,
    targets: new URLSearchParams(location.search).get('lan')?.split(','),
    reply: (connId, msg) => to(connId, msg),
    onChange() { checkInvitation(); fillOnline(); if (S.screen === 'multi') refresh(); },
    onInvite: (from, about) => onlineCtl && handleInvite(onlineCtl, from, about),
    onInviteReply: (from, accept, busy) => onlineCtl && handleInviteReply(onlineCtl, from, accept, busy),
    onInviteCancel: (from, failed) => onlineCtl && handleInviteCancel(onlineCtl, from, failed),
    onSignal: (from, data) => onlineCtl && handleSignal(onlineCtl, from, data),
  });
  if (!onlineCtl && !guestMode && S.games.length && RESTING.includes(S.screen)) newOnlineCtl();
  if (S.online) {
    S.online.mic = canTalk();
    if (!agreeing(S.online) && !S.online.peer) S.online.voice = false;             // off again for the next opponent
  }
  const ctl = onlineCtl, o = S.online, open = S.screen === 'multi' && !guestMode;
  const eager = needsLobby();
  if (ctl && !ctl.lobby && !ctl.matched && !ctl.starting && (eager || S.server && hasServer())) startLobby(ctl);
  if (ctl?.lobby) {
    if (eager) ctl.lobby.hurry();
    ctl.lobby.look(S.screen === 'online' && !guestMode ? gameKey(S.game) : null);
    syncSearch(ctl);
  }
  lan.look(open && S.tab === 0 && !o?.peer);
  const busy = !reachable() || !S.games.some(g => g.multiplayer && canPlay(g));
  if (busy !== wasBusy) { wasBusy = busy; lan.tell(); }
  ctl?.lobby?.busy(busy);
}
function startLobby(ctl) {
  ctl.starting = true;
  ctl.lobby = createLobby({
    name: me.name, urls: onlineUrls(), key: own('mc.friendKey', 24), friends: book.codes,
    eager: needsLobby,
    idle: () => !(S.online?.found || S.online?.peer || S.online?.incoming || S.online?.outgoing),
    onChange: info => handleLobbyChange(ctl, info),
    onFriends(friends, requests) {
      if (onlineCtl !== ctl) return;
      const before = book.requests().length;
      book.seen(friends, requests);
      checkInvitation();
      fillOnline();
      if (book.requests().length > before && reachable()) cue('join');
      if (S.screen === 'multi') refresh();
    },
    onMatch: (peer, first) => handleMatch(ctl, peer, first),
    onCalled: (name, id) => handleCalled(ctl, name, id),
    onTaken: name => { if (onlineCtl === ctl) nameTaken(name); },
    onGone(id) {
      if (onlineCtl !== ctl) return;
      ctl.strangers.delete(id);
      if (S.online?.found?.id === id) leaveMatch(ctl, { notice: 'opponentLeft' });
      checkInvitation();
    },
    onInvite: (from, about) => handleInvite(ctl, from, about),
    onInviteReply: (from, accept, busy) => handleInviteReply(ctl, from, accept, busy),
    onInviteCancel: (from, failed) => handleInviteCancel(ctl, from, failed),
    onSignal: (from, data) => handleSignal(ctl, from, data),
  });
  ctl.starting = false;
}
// The other player of an invitation went away
function checkInvitation() {
  const o = S.online;
  const there = id => id === null || (typeof id === 'string' ? lan.has(id)              // null: the server still looks for the name
    : onlineCtl?.strangers.has(id) || o.players.some(p => p.id === id) || book.friends().some(f => f.id === id));
  if (o?.outgoing && !there(o.outgoing.to)) { o.outgoing = null; S.cursor = 0; S.notice = 'onlineLost'; refresh(); }
  if (o?.incoming && !there(o.incoming.from.id)) endInvitation('onlineLost');
}
// An invitation can open the page from another one: then back to where the player was
function endInvitation(notice = '') {
  const o = S.online, back = o.back;
  o.incoming = o.back = null;
  S.cursor = 0;
  if (back) {
    S.game = null;
    changeScreen(S, back.screen);
    S.index = back.index;
    S.cursor = back.cursor;
  }
  S.notice = notice;
  refresh();
}
// ---------- Voice chat with the opponent (voice.js) ----------
// The apps say if they can ask for the microphone (window.__device.mic); older ones can't, and then nothing of this shows
const canTalk = () => !!navigator.mediaDevices?.getUserMedia && !!window.RTCPeerConnection && (S.info?.platform === 'dev' || !!window.__device?.mic);
const agreeing = o => !!(o.found || o.incoming || o.outgoing);
const voiceLook = () => onlineCtl?.peer?.voice?.look() || '';
/** On or off, before the match. The phone asks for the microphone now, not in the middle of the match */
async function pickVoice() {
  const o = S.online;
  if (o.voice) o.voice = false;
  else {
    try {
      (await openMic()).stop();
      if (S.online === o && agreeing(o)) o.voice = true;
    } catch (error) {
      console.warn('microphone', error);
      if (S.online === o && agreeing(o)) { S.notice = 'noMic'; cue('error'); }
    }
  }
  refresh();
}
function startVoice(peer, first, id) {
  if (!canTalk() || !S.game?.multiplayer || /^lan-/.test(id)) return;       // not in one room, see voiceKey()
  peer.voice = createVoice({
    pc: peer.pc, first, want: S.online.voice, send: peer.send, mic: openMic, speaker: createSpeaker(), onPing: ping,
    onChange() {
      if (onlineCtl?.peer !== peer) return;
      if (!guestMode) controller.update({ ...state(), number: me.number, voice: voiceLook() });
      else if (guestShown) controller.update({ ...guestShown, voice: voiceLook() });
    },
  });
  peer.voice.setAway(document.hidden);
}
// Random: the server puts two who search for the same game in a room. Who could not be reached is left out for a while.
function syncSearch(ctl) {
  const o = S.online, now = performance.now();
  const searching = S.screen === 'multi' && !guestMode && o?.searching && !o.found && !o.peer && !o.incoming;
  ctl.lobby?.find(searching ? searchKey(S.game) : null, [...ctl.skip].filter(([, until]) => until > now).map(([id]) => id));
}
setInterval(() => { if (onlineCtl) syncSearch(onlineCtl); }, 2000);
function handleMatch(ctl, peer, first) {
  if (onlineCtl !== ctl) return;
  const o = S.online;
  if (!o?.searching || o.found || o.peer || o.incoming || guestMode) { ctl.lobby.cancel(peer.id); return; }   // stopped in the same moment
  o.found = { id: peer.id, name: peer.name, first, mine: false, theirs: false };
  ctl.foundTimer = setTimeout(() => {
    const { mine } = o.found;                                 // who did not even answer is not there: no more searching for them
    leaveMatch(ctl, { tell: true, search: mine, notice: mine ? 'opponentLeft' : 'notAnswered' });
  }, 20000);
  S.cursor = 0;
  S.notice = '';
  cue('join');
  refresh();
}
// Both see each other's username first, and the match starts when both have accepted
function acceptMatch() {
  const found = S.online?.found;
  if (!found || found.mine) return;
  found.mine = true;
  S.cursor = 0;
  onlineCtl.lobby?.reply(found.id, true);
  startWhenBoth(onlineCtl);
}
function startWhenBoth(ctl) {
  const { id, name, first, mine, theirs } = S.online.found;
  if (!mine || !theirs) return;
  clearTimeout(ctl.foundTimer);
  S.online.found = null;
  startOnlinePeer(ctl, id, name, first);
}
// One of them said no, or nothing. The search goes on without that player for a minute
function leaveMatch(ctl, { tell = false, search = true, notice = '' } = {}) {
  const o = S.online, { id } = o.found;
  clearTimeout(ctl.foundTimer);
  o.found = null;
  o.searching = search;
  ctl.skip.set(id, performance.now() + 60000);
  if (tell) ctl.lobby?.cancel(id);
  S.cursor = 0;
  S.notice = notice;
  refresh();
}

function friendsChanged() { onlineCtl?.lobby?.friendsChanged(); fillOnline(); }
const nameRule = () => tr(S, 'A username has 3 to 20 letters and numbers, no spaces', 'نام کاربری ۳ تا ۲۰ حرف و عدد دارد، بدون فاصله');
// Typed or pasted on this phone: invites whoever has this username. Returns what is wrong with it, for the form
function addFriend(text) {
  if (!S.server) return useCode(text);
  const o = S.online, name = readName(text);
  if (!name) return nameRule();
  if (sameName(name, me.name)) return tr(S, 'This is your own username', 'این نام کاربری خود شماست');
  if (!o || o.incoming || o.outgoing || o.peer || o.found) return '';                      // something came up meanwhile: show that
  if (o.status !== 'ready' || !onlineCtl?.lobby) return tr(S, 'No connection to the server', 'اتصال به سرور برقرار نیست');
  o.page = null;
  o.outgoing = { to: null, name };                            // the server knows who that is (handleCalled)
  S.cursor = 0;
  S.notice = '';
  onlineCtl.lobby.call(name, { game: gameKey(S.game) });
  refresh();
  return '';
}
function handleCalled(ctl, name, id) {
  if (onlineCtl !== ctl) return;
  const o = S.online, out = o?.outgoing;
  if (id !== null) ctl.strangers.add(id);
  if (out && out.to === null && sameName(out.name, name)) {
    if (id !== null) { Object.assign(out, { to: id, name }); return; }
    o.outgoing = null;
    S.cursor = 0;
    S.notice = 'noUser';
    refresh();
  } else if (id !== null && out?.to !== id && o?.peer?.id !== id) ctl.lobby?.cancel(id);       // taken back before the server answered
}
// ---------- The username of this phone (username.js) ----------
let oldName = null, oldTimer;                                 // the one before a change, until the server had time to object
function takeName(name) {
  me.name = name;
  onlineCtl?.lobby?.rename(name);
  lan?.tell();
  refresh();
}
function rename(text) {
  const name = readName(text);
  if (!name) return nameRule();
  if (name === me.name) return '';
  oldName = { name: me.name, picked: isPicked() };
  clearTimeout(oldTimer);
  oldTimer = setTimeout(() => { oldName = null; }, 5000);
  pickName(name);
  takeName(name);
  return '';
}
function nameTaken(name) {
  if (!sameName(name, me.name)) return;
  const old = oldName;
  oldName = null;
  if (old && !sameName(old.name, name)) {
    if (old.picked) pickName(old.name); else dropName();
    takeName(old.name);
  } else takeName(newGuest());
  S.notice = 'nameTaken';
  refresh();
}
function friendEffect(effect) {
  const code = S.online?.act, request = book.requests().find(r => r.code === code);
  if (effect === 'friend-accept') book.add(code, request?.name || '');
  else if (effect === 'friend-ignore') book.ignore(code);
  else if (effect === 'friend-remove') { book.remove(code); book.ignore(code); }
  friendsChanged();
}
// ---------- A friend far away, without a server: two codes over a messenger (codes.js) ----------
// The inviter makes the offer and waits. The friend pastes it and gets a reply to send back. Once that is pasted here, both
// know each other's addresses. ctl.peer is the line from the first step on; S.online.swap is what the page shows.
const gathered = async peer => {
  // Most answers come at once. A STUN server that does not answer must not hold up the code
  const from = performance.now(), waited = () => performance.now() - from;
  while (peer.pc.iceGatheringState !== 'complete' && waited() < (peer.sent.some(m => / typ srflx /.test(m.c?.candidate)) ? 2000 : 5000)) await new Promise(r => setTimeout(r, 50));
};
function swapPeer(ctl, role, id, who) {
  ctl.peer?.close();
  const swap = S.online.swap = { role, making: true, text: '', name: '', number: 0, who }, sent = [];
  const peer = ctl.peer = matchPeer(ctl, { id, who, initiator: role === 'host', signal: m => sent.push(m), patient: () => !ctl.matched });
  peer.sent = sent;
  S.cursor = 0;
  S.notice = '';
  return { swap, peer };
}
async function shareSwap(ctl, peer, swap, type) {
  await gathered(peer);
  if (onlineCtl !== ctl || ctl.peer !== peer || S.online?.swap !== swap) return;             // cancelled meanwhile
  const { code, far } = packCode({ type, rules: rulesOf(S.game) & 255, number: swap.number, name: me.name,
    sdp: peer.sent.find(m => m.t === type).sdp, candidates: peer.sent.filter(m => m.t === 'ice').map(m => m.c.candidate) });
  swap.text = type === 'offer'
    ? tr(S, `Play Kombat with me on Consolak! Copy this whole message, then open Kombat › Multiplayer › Friends › I got a code: ${code}`,
      `بیا توی کنسولک با هم کامبت بازی کنیم! کل این پیام را کپی کن، بعد کامبت › چندنفره › دوستان › کد گرفته‌ام را باز کن: ${code}`)
    : tr(S, `My reply for our Kombat match. Copy this whole message and paste it in Consolak: ${code}`,
      `پاسخ من برای بازی کامبت. کل این پیام را کپی کن و در کنسولک وارد کن: ${code}`);
  swap.making = false;
  if (!far) S.notice = 'codeLocal';
  shareText(swap.text);
  refresh();
}
function swapFailed(ctl, peer) {
  return error => {
    console.error(error);
    if (onlineCtl !== ctl || ctl.peer !== peer) return;
    onlineLeave();
    S.notice = 'codeFailed';
    refresh();
  };
}
function invite() {
  const ctl = onlineCtl, number = crypto.getRandomValues(new Uint16Array(1))[0], { swap, peer } = swapPeer(ctl, 'host', 'code-' + number, { name: '' });
  swap.number = number;
  shareSwap(ctl, peer, swap, 'offer').catch(swapFailed(ctl, peer));
}
// The other phone's addresses, again and again: the browser gives up on an address after half a minute, but people need
// longer to send a message. Trying also keeps this side's router open for the other one.
function tryAddresses(ctl, peer, candidates) {
  const go = () => {
    if (onlineCtl !== ctl || ctl.peer !== peer || ctl.matched) { clearInterval(timer); return; }
    for (const candidate of candidates) peer.onSignal({ t: 'ice', c: { candidate, sdpMid: '0', sdpMLineIndex: 0 } });
  };
  const timer = setInterval(go, 4000);
  go();
}
function useCode(text) {
  const code = readInvite(text), ctl = onlineCtl, mine = S.online?.swap;
  if (!code) return tr(S, 'No complete code in this message', 'کد کاملی در این پیام نیست');
  if (code.rules !== (rulesOf(S.game) & 255)) { checkAgain(); return label(S, 'otherVersion'); }
  if (!ctl || S.online.peer) return label(S, 'error');
  if (code.type === 'offer') {
    if (mine?.role === 'host' && mine.number === code.number) return tr(S, 'This is your own code. Send it to your friend', 'این کد خود شماست. آن را برای دوستتان بفرستید');
    const { swap, peer } = swapPeer(ctl, 'guest', 'code-' + code.number, { name: code.name });
    Object.assign(swap, { number: code.number, name: code.name });
    peer.onSignal({ t: 'offer', sdp: code.sdp }).then(() => {
      if (!peer.sent.some(m => m.t === 'answer')) throw Error('no answer');
      tryAddresses(ctl, peer, code.candidates);
      return shareSwap(ctl, peer, swap, 'answer');
    }).catch(swapFailed(ctl, peer));
  } else {
    if (mine?.role !== 'host' || mine.making || mine.number !== code.number) return tr(S, 'This reply belongs to another invitation', 'این پاسخ برای دعوت دیگری است');
    const { peer } = ctl;
    mine.who.name = code.name;
    S.online.swap = null;
    S.online.peer = { id: 'code-' + code.number, name: code.name, state: 'connecting' };
    S.cursor = 0;
    S.notice = '';
    peer.onSignal({ t: 'answer', sdp: code.sdp }).then(() => tryAddresses(ctl, peer, code.candidates));
    ctl.timeout = setTimeout(() => { if (onlineCtl === ctl && ctl.peer === peer && !ctl.matched) noDirectLine(ctl); }, 45000);
  }
  refresh();
  return '';
}

// The phone's own share sheet, or the clipboard in a desktop browser
function shareName() {
  shareText(tr(S, `Play Kombat with me on Consolak! Open Multiplayer › Friends › Invite by username and enter: ${me.name}`,
    `بیا توی کنسولک با هم کامبت بازی کنیم! چندنفره › دوستان › دعوت با نام کاربری را باز کن و این را وارد کن: ${me.name}`));
}
function shareText(text) {
  if (window.webkit?.messageHandlers?.share) window.webkit.messageHandlers.share.postMessage(text);
  else if (window.AndroidBridge?.share) window.AndroidBridge.share(text);
  else navigator.clipboard?.writeText(text).then(() => { S.notice = 'copied'; refresh(); }).catch(console.warn);
}
function cleanupOnlinePlayer() {
  if (!S.players.some(p => p.online)) return;
  S.players = S.players.filter(p => !p.online);
  prune();
}
function setOnlinePing(ctl, id, value) {
  if (onlineCtl !== ctl || !S.online) return;
  const p = S.online.players.find(x => x.id === id);
  if (!p || p.ping === value) return;
  p.ping = value;
  if (S.screen === 'online' && !guestMode) refresh();
}
// Pings of Football's list of players, before anyone is invited
function makeProbe(ctl, to, initiator, offer) {
  const existing = ctl.probes.get(to);
  if (existing && !offer) return existing;
  if (existing) { clearInterval(existing.timer); existing.close(); }
  const probe = createDataPeer({
    initiator, kind: 'probe', localIp: S.info?.ip,
    signal: data => { if (onlineCtl === ctl) ctl.lobby?.signal(to, data); },
    onOpen() {
      if (onlineCtl !== ctl) return;
      const tick = () => {
        if (onlineCtl === ctl && ctl.probes.get(to) === probe && probe.open) probe.send({ t: 'p', ts: performance.now() });
      };
      probe.timer = setInterval(tick, 1500);
      tick();
    },
    onMessage(m) {
      if (!m) return;
      if (m.t === 'p') probe.send({ t: 'q', ts: m.ts });
      else if (m.t === 'q') {
        const rtt = performance.now() - m.ts;
        if (rtt >= 0 && rtt < 5000) setOnlinePing(ctl, to, Math.round(rtt));
      }
    },
    onClose() {
      if (probe.timer) clearInterval(probe.timer);
      if (ctl.probes.get(to) !== probe) return;
      ctl.probes.delete(to);
      setOnlinePing(ctl, to, null);
      if (onlineCtl === ctl && initiator && S.screen === 'online' && !guestMode) {
        setTimeout(() => {
          if (onlineCtl !== ctl || S.screen !== 'online' || guestMode) return;
          if (S.online?.players.some(p => p.id === to) && !ctl.probes.has(to)) makeProbe(ctl, to, true);
        }, 2000);
      }
    },
  });
  ctl.probes.set(to, probe);
  if (offer) probe.onSignal(offer);
  return probe;
}
function syncProbes(ctl) {
  const o = S.online;
  if (!o || !window.RTCPeerConnection) return;
  const ids = new Set(o.players.map(p => p.id));
  for (const [id, probe] of [...ctl.probes]) {
    if (ids.has(id)) continue;
    if (probe.timer) clearInterval(probe.timer);
    ctl.probes.delete(id);
    probe.close();
  }
  if (o.id == null) return;
  for (const p of o.players) {
    if (p.ping === undefined) p.ping = null;
    if (ctl.probes.has(p.id)) continue;
    // Lower id makes the offer, so the two sides never both start the probe.
    if (o.id < p.id) makeProbe(ctl, p.id, true);
  }
}
function handleLobbyChange(ctl, info) {
  if (onlineCtl !== ctl) return;
  const o = ensureOnlineState();
  o.status = info.status;
  o.id = info.id;
  if (info.status !== 'ready') {
    // A direct line that is being made goes on without the server: both phones usually know each other's addresses by now
    const far = id => typeof id !== 'string';
    book.offline();
    o.players = [];
    ctl.strangers.clear();
    if (o.found) leaveMatch(ctl, { notice: 'onlineLost' });
    if (o.outgoing && far(o.outgoing.to)) { o.outgoing = null; S.cursor = 0; }
    if (o.incoming && far(o.incoming.from.id)) endInvitation('onlineLost');
    for (const [id, probe] of [...ctl.probes]) {
      if (probe.timer) clearInterval(probe.timer);
      ctl.probes.delete(id);
      probe.close();
    }
  } else {
    const selected = o.players[S.cursor]?.id;
    const old = new Map(o.players.map(p => [p.id, p.ping]));
    o.players = info.players.filter(p => p.id !== info.id && (S.screen !== 'online' || !p.game || p.game === gameKey(S.game))).map(p => ({
      id: p.id, name: p.name, game: p.game, ping: old.get(p.id) ?? null,
    }));
    checkInvitation();
    if (S.screen === 'online') {
      if (!o.incoming) S.cursor = Math.max(0, o.players.findIndex(p => p.id === selected));
      syncProbes(ctl);
    }
  }
  fillOnline();
  if (onlineShown()) refresh();
}
// game: '<id>@<rules>' · call: by username, so it may be anyone
function handleInvite(ctl, from, { game, call } = {}) {
  if (onlineCtl !== ctl) return;
  const o = ensureOnlineState(), via = line(ctl, from.id);
  if (call) ctl.strangers.add(from.id);
  if (call && o.outgoing?.to === null && sameName(o.outgoing.name, from.name)) o.outgoing.to = from.id;
  // Both asked at the same moment: that is a yes from both, and the lower id goes on as the inviter
  if (o.outgoing?.to === from.id) {
    if ((typeof from.id === 'string' ? 'lan-' + own('mc.lanId', 8) : o.id) < from.id) return;
    o.outgoing = null;
    via.reply(from.id, true);
    startOnlinePeer(ctl, from.id, from.name, false);
    return;
  }
  const mine = game ? S.games.find(g => g.id === game.split('@')[0]) : S.game;
  if (!reachable() || !canPlay(mine)) {
    via.reply(from.id, false, true);
    return;
  }
  o.searching = false;
  o.page = o.failed = null;
  if (!onlineShown()) {
    o.back = { screen: S.screen, index: S.index, cursor: S.cursor };
    S.index = S.games.indexOf(mine);
    S.game = mine;
    changeScreen(S, 'multi');
  }
  o.incoming = { from: { id: from.id, name: from.name } };
  S.cursor = 0;
  S.notice = '';
  cue('join');
  refresh();
}
function handleInviteReply(ctl, from, accept, busy) {
  if (onlineCtl !== ctl) return;
  const o = S.online;
  if (o?.found?.id === from.id) {
    if (!accept) return leaveMatch(ctl, { notice: 'opponentLeft' });
    o.found.theirs = true;
    startWhenBoth(ctl);
    return;
  }
  if (o?.outgoing?.to !== from.id) {
    if (accept && o?.peer?.id !== from.id) line(ctl, from.id)?.cancel(from.id);         // a yes that came too late
    return;
  }
  o.outgoing = null;
  if (accept) startOnlinePeer(ctl, from.id, from.name, true);
  else { S.notice = busy ? 'playerBusy' : 'declined'; refresh(); }
}
function handleInviteCancel(ctl, from, failed) {
  if (onlineCtl !== ctl) return;
  const o = S.online;
  if (o?.found?.id === from.id) { leaveMatch(ctl, { notice: 'opponentLeft' }); return; }
  if (o?.peer?.id === from.id && failed) { noDirectLine(ctl, false); return; }
  if (o?.peer?.id === from.id) { ctl.skip.set(from.id, performance.now() + 10000); onlineLeave(); return; }
  if (!o?.incoming || o.incoming.from.id !== from.id) return;
  endInvitation('cancelled');
}
function handleSignal(ctl, from, data) {
  if (onlineCtl !== ctl || !data) return;
  const o = S.online;
  if (data.k === 'game') {
    if (o?.peer?.id === from && ctl.peer) ctl.peer.onSignal(data);
  } else if (data.k === 'probe') {
    const existing = ctl.probes.get(from);
    if (data.t === 'offer' && o?.id != null && from < o.id && o.players.some(p => p.id === from)) makeProbe(ctl, from, false, data);
    else existing?.onSignal(data);
  }
}
function startOnlinePeer(ctl, id, name, initiator) {
  if (onlineCtl !== ctl) return;
  if (ctl.peer) { const old = ctl.peer; ctl.peer = null; old.close(); }
  const o = ensureOnlineState();
  o.incoming = o.outgoing = o.back = o.failed = null;
  S.cursor = 0;
  S.notice = '';
  o.peer = { id, name, state: 'connecting' };
  const peer = matchPeer(ctl, { id, who: { name }, initiator, signal: data => { if (onlineCtl === ctl) line(ctl, id)?.signal(id, data); } });
  ctl.peer = peer;
  ctl.timeout = setTimeout(() => {
    if (onlineCtl !== ctl || ctl.peer !== peer) return;
    noDirectLine(ctl);
  }, 20000);
  refresh();
}
// The server only introduces the two phones, and there is no other way to play than the direct line. So when that can't be
// made, both players are told why. tell: the other phone does not know it yet
function noDirectLine(ctl, tell = true) {
  const o = S.online, { id, name } = o.peer, search = o.searching;
  ctl.skip.set(id, performance.now() + 60000);
  if (tell) line(ctl, id)?.cancel(id, true);
  o.searching = false;
  onlineLeave();
  if (S.screen === 'multi') o.failed = { id, name, search };
  else S.notice = 'noDirectShort';
  cue('error');
  refresh();
}
// The direct line of a match. who.name: with codes the inviter learns it only from the reply
function matchPeer(ctl, { id, who, initiator, signal, patient }) {
  const peer = createDataPeer({
    initiator, kind: 'game', localIp: S.info?.ip, signal, patient,
    onEnd() { peer.voice?.close(); },
    onOpen() {
      if (onlineCtl !== ctl || ctl.peer !== peer) return;
      clearTimeout(ctl.timeout);
      startVoice(peer, initiator, id);
      // ICE is connected. Drop presence, signaling and unrelated ping channels.
      ctl.matched = true;
      ctl.lobby?.close();
      ctl.lobby = null;
      S.online.searching = false;
      S.online.swap = null;
      for (const probe of ctl.probes.values()) { clearInterval(probe.timer); probe.close(); }
      ctl.probes.clear();
      S.online.players = [];
      S.online.id = null;
      S.online.status = 'disconnected';
      S.online.peer = { id, name: who.name, state: 'connected' };
      if (initiator) beginOnlineMatch(ctl, id, who.name);
      else enterGuestMode();
    },
    onMessage(msg) {
      if (onlineCtl !== ctl) return;
      if (ctl.peer !== peer || !msg) return;
      if (msg.t === 'voice') { peer.voice?.on(msg); return; }
      if (initiator && msg.t === 'ready' && msg.phase === S.phase) {
        if (rulesOf(S.game) === (msg.rules || 1)) ctl.ready = msg.phase;
        else { onlineHostLost(ctl); S.notice = 'otherVersion'; checkAgain(); refresh(); }
      }
      else if (initiator && ['in','nav'].includes(msg.t)) onFrom(ONLINE, msg);
      else if (!initiator) onGuestMessage(msg);
    },
    onClose() {
      if (onlineCtl !== ctl || ctl.peer !== peer) return;
      peer.close();
      if (!ctl.matched && S.online?.peer) noDirectLine(ctl);
      else if (initiator) onlineHostLost(ctl);
      else onlineGuestLost(ctl);
    },
  });
  return peer;
}
function openOnline() {
  closeOnline();
  const o = ensureOnlineState();
  if (!window.RTCPeerConnection) { o.status = 'error'; S.notice = 'error'; return; }
  newOnlineCtl();
  refresh();
}
// skip: who the random search leaves out for a while · matched: the direct line is open
// strangers: who we invited by username, or who invited us like that, as long as they are online
function newOnlineCtl() {
  ensureOnlineState();
  onlineCtl = { lobby: null, probes: new Map(), peer: null, skip: new Map(), strangers: new Set(), matched: false };
}
function closeOnline() {
  const ctl = onlineCtl;
  onlineCtl = null;
  if (ctl) {
    clearTimeout(ctl.timeout);
    clearTimeout(ctl.foundTimer);
    for (const [, probe] of ctl.probes) {
      if (probe.timer) clearInterval(probe.timer);
      probe.close();
    }
    ctl.probes.clear();
    if (ctl.peer) ctl.peer.close();
    ctl.lobby?.close();
  }
  cleanupOnlinePlayer();
  book.offline();
  S.online = null;
}
function onlineInvite() {
  if (!onlineCtl || !S.online?.outgoing) return;
  checkInvitation();                                          // they may have left since their name was on the screen
  if (!S.online.outgoing) return;
  line(onlineCtl, S.online.outgoing.to)?.invite(S.online.outgoing.to, { game: gameKey(S.game) });
  S.notice = '';
  refresh();
}
function onlineCancel() {
  const out = S.online?.outgoing;
  if (!onlineCtl || !out) return;
  if (out.to !== null) line(onlineCtl, out.to)?.cancel(out.to);
  S.online.outgoing = null;
  S.cursor = 0;
  S.notice = '';
  refresh();
}
function onlineAccept() {
  const inv = S.online?.incoming;
  if (!onlineCtl || !inv) return;
  S.online.incoming = null;
  line(onlineCtl, inv.from.id)?.reply(inv.from.id, true);
  startOnlinePeer(onlineCtl, inv.from.id, inv.from.name, false);
}
function onlineDecline() {
  const inv = S.online?.incoming;
  if (!onlineCtl || !inv) return;
  line(onlineCtl, inv.from.id)?.reply(inv.from.id, false);
  endInvitation();
}
function onlineLeave() {
  const ctl = onlineCtl;
  if (!ctl) return;
  clearTimeout(ctl.timeout);
  if (S.online?.peer) line(ctl, S.online.peer.id)?.cancel(S.online.peer.id);
  const peer = ctl.peer;
  ctl.peer = null;
  if (peer) peer.close();
  cleanupOnlinePlayer();
  if (S.online) { S.online.peer = null; S.online.incoming = null; S.online.outgoing = null; S.online.swap = null; }
  S.cursor = 0;
  S.notice = '';
  refresh();
}
function beginOnlineMatch(ctl, id, name) {
  if (onlineCtl !== ctl) return;
  const game = S.game || S.games[S.index];
  if (!game) { closeOnline(); return; }
  S.game = game;
  changeScreen(S, 'sides');
  const number = S.players.reduce((n, p) => Math.max(n, p.number + 1), 2);
  const p = resetPlayer({
    key: 'online-' + id, name, number, connId: ONLINE, local: false, connected: true, rtt: null, online: true,
  });
  S.players.push(p);
  refresh();
}
function onlineHostLost(ctl) {
  if (onlineCtl !== ctl) return;
  stopLoop();
  sim = null;
  for (const a of matchAudio()) a.stopMusic(0.2);
  cleanupOnlinePlayer();
  S.cpu = null;
  S.practice = false;
  S.results = null;
  S.players.forEach(p => resetPlayer(p));
  if (S.online) { S.online.peer = null; S.online.incoming = null; S.online.outgoing = null; }
  S.cursor = 0;
  changeScreen(S, S.game?.multiplayer ? 'multi' : 'online');
  openOnline();
  S.notice = 'onlineLost';
  refresh();
}
function onlineGuestLost(ctl) {
  if (onlineCtl !== ctl) return;
  S.cursor = 0;
  clearTimeout(guestTimer);
  guestTimer = null;
  if (guestMode) {
    guestMode = false;
    if (streamCv) streamCv.hidden = false;
    guestUi = guestShown = null;
    if (guestStage) { guestStage.destroy(); guestStage = null; }
  }
  openOnline();
  S.notice = 'onlineLost';
  refresh();
}
// A number made from the code of the game (scripts/content.mjs): only two phones with the same version play together
const rulesOf = game => game?.rules || 1;
// ---------- Invited phone: guest over the data channel ----------
function enterGuestMode() {
  if (guestMode) return;
  guestMode = true;
  if (streamCv) streamCv.hidden = true;
  menuAudio.enable(false);
  syncOnline();
  guestUi = guestShown = null;
  guestLatest = { x: 0, y: 0, b: 0 };
  S.notice = '';
  if (!guestStage) guestStage = createGuestStage(controller.stage, controller.picture);
}
function onGuestMessage(msg) {
  if (!msg || typeof msg.t !== 'string') return;
  if (msg.t === 'ui') {
    if (!['sides','characters','arenas','loading','game','paused','results'].includes(msg.screen)
        || !Array.isArray(msg.players) || !msg.players.some(p => p.number === msg.number)
        || msg.players.some(p => !Number.isInteger(p.number) || !PALETTE.includes(p.color))) return;
    const mine = S.games.find(g => g.id === msg.gameId);
    if (!mine || rulesOf(mine) !== (msg.rules || 1)) {
      const ctl = onlineCtl;
      ctl?.peer?.send({ t: 'ready', phase: msg.phase, rules: rulesOf(mine) });      // so the host can say why
      setTimeout(() => { if (onlineCtl !== ctl) return; onlineGuestLost(ctl); S.notice = 'otherVersion'; checkAgain(); refresh(); }, 250);
      return;
    }
    if (!guestMode) enterGuestMode();
    if (guestUi && guestUi.phase !== msg.phase) guestLatest = { x: 0, y: 0, b: 0 };
    guestUi = msg;
    const ui = { ...msg, tv: false, dev: S.info.platform === 'dev', game: S.games.find(g => g.id === msg.gameId) || S.game || S.games[0], lang: S.lang, res: S.res, gfx: S.gfx, adapt: S.adapt };
    guestShown = ui;
    controller.update({ ...ui, voice: voiceLook() });
    menuAudio.enable(!['loading', 'game'].includes(ui.screen) && !document.hidden, false);
    const ctl = onlineCtl;
    guestStage?.onState(ui).then(() => {
      if (ui.screen === 'loading' && onlineCtl === ctl) ctl.peer?.send({ t: 'ready', phase: ui.phase, rules: rulesOf(ui.game) });
    }).catch(error => {
      console.error(error);
      if (onlineCtl === ctl) onlineGuestLost(ctl);
    });
  } else if (msg.t === 'snap') {
    guestStage?.onSnap(msg);
  } else if (msg.t === 'pad') {
    if (msg.phase === guestUi?.phase) controller.hint(msg.v);
  } else if (msg.t === 'finisher') {
    controller.finisher?.(msg.on);
  } else if (msg.t === 'buzz') {
    controller.feel?.(msg);
  }
}
function guestNavigate(key) {
  if (!guestMode || !guestUi) return;
  if (!key.startsWith('turn')) menuAudio.play(['ok', 'back'].includes(key) ? key : 'move');
  onlineCtl?.peer?.send({ t: 'nav', key, phase: guestUi.phase });
}
function guestActive() {
  if (!guestMode || !guestUi || guestUi.screen !== 'game') return false;
  return !!guestUi.players?.some(p => p.number === guestUi.number && p.side !== null);
}
function guestFlush() {
  clearTimeout(guestTimer);
  guestTimer = null;
  guestLastSent = performance.now();
  if (!guestActive()) return;
  onlineCtl?.peer?.send({ t: 'in', phase: guestUi.phase, ...guestLatest });
}
function guestQueue() {
  const now = performance.now();
  if (now - guestLastSent >= 15) { guestFlush(); return; }
  if (!guestTimer) guestTimer = setTimeout(guestFlush, 15 - (now - guestLastSent));
}
function guestInput(value) {
  if (!guestMode) return;
  const changed = value.b !== guestLatest.b || value.g !== guestLatest.g;
  guestLatest = value;
  if (changed) guestFlush();
  else guestQueue();
}
setInterval(() => { if (guestActive()) guestFlush(); }, 200);
window.addEventListener('pagehide', () => { if (onlineCtl) closeOnline(); });

const controller = createController({
  host: true,
  navigate: key => guestMode ? guestNavigate(key) : command(me, key),
  input: value => guestMode ? guestInput(value) : receiveInput(me, value, performance.now()),
  voice() { onlineCtl?.peer?.voice?.press(); },
  resized() { if (guestMode) guestStage?.resize(); else if (handheld()) syncPicture(); },
  toggleStats() {
    S.stats = !S.stats;
    localStorage.setItem('mc.stats', S.stats ? '1' : '0');
    refresh();
  },
  addFriend,
  setLobbyAddress(raw) {
    if (!onlineShown() || S.online?.peer) return false;
    try {
      let next = '';
      if (raw) {
        const url = new URL(raw.includes('://') ? raw : 'ws://' + raw);
        if (!['ws:', 'wss:'].includes(url.protocol) || url.username || url.password || url.hash) return false;
        if (!raw.includes('://') && !url.port) url.port = '8787';
        if (url.pathname === '/') url.pathname = '/ws';
        next = url.href;
      }
      if (next !== (localStorage.getItem('mc.onlineUrl') || '')) {
        if (next) localStorage.setItem('mc.onlineUrl', next);
        else localStorage.removeItem('mc.onlineUrl');
        S.cursor = 0;
        S.notice = '';
        openOnline();
      }
      return true;
    } catch { return false; }
  },
  rename,
});
// In the background nothing plays and no match goes on: it waits on the pause page. The connections stay, so a friend can still
// answer an invitation
document.addEventListener('visibilitychange', () => {
  const on = away();
  for (const a of matchAudio()) a.setAway?.(on);
  guestStage?.setAway(on);
  onlineCtl?.peer?.voice?.setAway(document.hidden);
  syncMenuAudio();
  if (guestMode && guestUi) menuAudio.enable(!['loading', 'game'].includes(guestUi.screen) && !on, false);
  if (!on) return;
  if (guestMode) { if (guestUi?.screen === 'game') guestNavigate('pause'); }
  else if (S.screen === 'game') command(me, 'pause');
});
refresh();
watchGamepads(list => gamepads.update(list));
window.__hostReady = true;
document.getElementById('boot').style.display = 'none';
window.AndroidBridge?.ready?.();

async function load() {
  S.info = await getInfo();
  if (S.info.platform !== 'dev' && usePublicServer()) S.server = true;
  const now = await current();
  const index = await (await fetch('/games/index.json', { cache: 'no-store' })).json();
  S.games = await Promise.all(index.games.map(async id =>
    ({ ...await (await fetch('/games/' + id + '/manifest.json', { cache: 'no-store' })).json(), rules: now.games[id] })));
  S.index = Math.max(0, S.games.findIndex(g => g.id === localStorage.getItem('mc.recent')));
  if (!comeBack()) changeScreen(S, 'catalog');
  refresh();
  // This page works. From here on the app keeps the update it came with
  ready();
  // The downloads of apps before 0.27: all of it is in the app now
  try { indexedDB.deleteDatabase('consolak-content'); } catch { /* private mode */ }
  afterUpdate();
  lookForUpdate();
}
// The page was loaded again for an update: back to the same game
function afterUpdate() {
  let at;
  try { at = JSON.parse(sessionStorage.getItem('mc.updated')); sessionStorage.removeItem('mc.updated'); } catch { /* nothing to go back to */ }
  if (!at || S.screen !== 'catalog') return;
  S.index = Math.max(0, S.games.findIndex(g => g.id === at.game));
  changeScreen(S, 'catalog');
  S.notice = at.console ? 'updatedConsole' : 'updated';
  refresh();
}
// After the phone ended this page in a match (recover.js): the same match again, or its sides when friends played too.
// false: there is none
function comeBack() {
  const m = recovered(), game = m && S.games.find(g => g.id === m.game);
  if (!game) return false;
  S.index = S.games.indexOf(game);
  if (m.tries > 1 && S.gfx !== 'low') {
    S.gfx = 'low';
    localStorage.setItem('mc.gfx', 'low');
    saveChoice(game.id, 'low', S.res);
  }
  changeScreen(S, 'hub');
  S.game = game;
  const start = m.solo && m.tries < 4;
  if (start) {
    S.cpu = { ...resetPlayer({ key: 'cpu', name: 'CPU', number: 0, connected: true }), cpu: true };
    changeScreen(S, 'characters');
    Object.assign(me, m.me, { locked: true });
    Object.assign(S.cpu, m.cpu, { locked: true });
    S.practice = m.practice;
    S.dummy = { low: false, guard: false };
    S.arena = m.arena;
    changeScreen(S, 'loading');
  } else if (!m.solo) changeScreen(S, 'sides');
  S.notice = m.tries > 1 ? 'recoveredLow' : 'recovered';
  syncPicture();
  refresh();
  if (start) startGame();
  return true;
}
load().catch(error => window.__report(String(error)));
// Wi-Fi or hotspot came, went or changed
setInterval(async () => {
  if (!menuActive() || guestMode || !S.info) return;
  try {
    const next = await getInfo();
    if (next.ip === S.info.ip) return;
    S.info = next;
    if (S.screen === 'catalog' && S.cursor >= S.games.length + homeKeys(S).length) S.cursor = S.index;     // the code is gone
    refresh();
  } catch { /* Network is changing. */ }
}, 2000);
