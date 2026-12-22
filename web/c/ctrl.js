// دسته‌ی بازی مهمان — در مرورگر گوشی (بدون نصب) اجرا می‌شه.
import { connect } from '/shared/net.js';
import { createController } from '/controllers/index.js';
import { createClock } from '/shared/clock.js';
import { createVideo } from '/shared/video.js';

const $ = (id) => document.getElementById(id);

// ---------- قفل حرکت‌های مرورگر ----------
// جایی که تمام‌صفحه نیست (مثلاً iPhone)، مرورگر نباید با دو بار زدن یا دو انگشت زوم کنه،
// صفحه رو اسکرول/رفرش کنه یا با نگه داشتن منو باز کنه. Safari روی iPhone «user-scalable=no» رو
// نادیده می‌گیره، برای همین اینجا با رویدادها جلوش گرفته می‌شه.
(function lockGestures() {
  const editable = (t) => t && t.closest && t.closest('input, textarea');
  const stop = (e) => { if (e.cancelable) e.preventDefault(); };
  const opt = { passive: false, capture: true };
  // همه‌ی رویدادهای لمسی پیش‌فرض ندارن: نه زوم (دو بار زدن، دو انگشت، چند انگشت با هم)،
  // نه اسکرول، نه رفرش. جوی‌استیک و دکمه‌های دسته با pointer کار می‌کنن که از این جدان؛
  // فقط فیلد اسم آزاده تا کیبورد باز بشه.
  for (const t of ['touchstart', 'touchmove']) {
    document.addEventListener(t, (e) => { if (e.touches.length > 1 || !editable(e.target)) stop(e); }, opt);
  }
  document.addEventListener('touchend', (e) => {
    if (editable(e.target) && e.touches.length === 0) return;
    stop(e);
    const touch = e.changedTouches[0];
    const el = touch && document.elementFromPoint(touch.clientX, touch.clientY);
    if (document.activeElement && editable(document.activeElement) && !editable(el)) document.activeElement.blur();
  }, opt);
  document.addEventListener('touchcancel', stop, opt);
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, stop, opt);
  document.addEventListener('dblclick', stop, opt);
  document.addEventListener('wheel', (e) => { if (e.ctrlKey) stop(e); }, opt);
  // منوی نگه داشتن، انتخاب متن، کشیدن تصویر
  document.addEventListener('contextmenu', stop, opt);
  document.addEventListener('selectstart', (e) => { if (!editable(e.target)) stop(e); }, opt);
  document.addEventListener('dragstart', stop, opt);

  // اگه با این حال زوم شد (مثلاً کیبورد فیلد اسم)، برگردون به اندازه‌ی عادی.
  // iOS وقتی محتوای viewport عوض بشه، زوم رو تا maximum-scale (=1) برمی‌گردونه.
  const vv = window.visualViewport;
  const meta = document.querySelector('meta[name=viewport]');
  const base = meta ? meta.content : '';
  let flip = false;
  function unzoom(force) {
    if (!meta || editable(document.activeElement)) return;
    const zoomed = vv ? vv.scale > 1.01 || vv.offsetTop > 1 || vv.offsetLeft > 1 : false;
    if (!zoomed && !force) return;
    flip = !flip;
    meta.content = (flip ? 'initial-scale=1.0, ' : 'initial-scale=1, ') + base.replace(/initial-scale=[\d.]+,?\s*/, '');
    window.scrollTo(0, 0);
  }
  // اگه مرورگر باز هم زوم کرد و برنگشت (بعضی iPhone ها با تنظیم دسترس‌پذیری، محدودیت زوم رو نادیده
  // می‌گیرن): کل صفحه خودش رو به اندازه‌ی بخش دیده‌شده کوچیک و جابه‌جا می‌کنه، پس دسته کامل و درست
  // دیده می‌شه و کار می‌کنه، حتی وقتی زوم مونده.
  let fitKey = '';
  function fitToVisual() {
    if (!vv) return;
    const s = vv.scale;
    const zoomed = s > 1.01 && !editable(document.activeElement);
    const key = zoomed ? `${s.toFixed(3)},${vv.offsetLeft.toFixed(1)},${vv.offsetTop.toFixed(1)}` : '';
    if (key === fitKey) return;
    fitKey = key;
    const st = document.body.style;
    if (zoomed) {
      st.transformOrigin = '0 0';
      st.transform = `translate(${vv.offsetLeft}px, ${vv.offsetTop}px) scale(${1 / s})`;
      window.__uiScale = s;
    } else {
      st.transform = '';
      window.__uiScale = 1;
    }
  }
  const onView = () => { unzoom(); fitToVisual(); };
  if (vv) { vv.addEventListener('resize', onView); vv.addEventListener('scroll', onView); }
  document.addEventListener('focusout', () => setTimeout(() => { unzoom(true); fitToVisual(); }, 60));
  window.addEventListener('orientationchange', () => setTimeout(() => { unzoom(true); fitToVisual(); }, 300));
  setInterval(onView, 500);   // پشتیبان
})();

let phase, active = false, lastSent = 0, sendTimer;
const text = (en, fa) => localStorage.getItem('mc.lang') === 'en' ? en : fa;
let latest = { x: 0, y: 0, b: 0 };
let pressedAt = null;   // زمان آخرین تغییر ورودی (ساعت این گوشی)
const pad = createController({
  navigate: key => net.send({ t: 'nav', key, phase }),
  input(value) {
    const buttonsChanged = value.b !== latest.b || value.g !== latest.g;
    latest = value;
    pressedAt = performance.now();
    // Only stick motion can be coalesced. Both edges of even a sub-frame tap must reach the host.
    if (buttonsChanged) flush();
    else queueSend();
  },
  rename(name) {
    localStorage.setItem('mc.name', name);
    net.name = name;
    net.send({ t: 'name', name });
  },
});

const net = connect({
  role: 'ctrl',
  name: localStorage.getItem('mc.name') || '',
  onStatus: s => {
    if (s === 'closed') { video.close(); clock.stop(); offline(text('Reconnecting…', 'در حال اتصال دوباره…')); }
    else clock.start();
  },
  onMessage(m) {
    switch (m.t) {
      // میزبان جدید ساعت (performance.now) تازه‌ای داره: هم‌گام‌سازی از اول
      case 'hostgone': video.close(); video.presses.clear(); clock.start(); offline(text('Host disconnected', 'اتصال میزبان قطع شد')); break;
      case 'welcome': if (!m.hasHost) offline(text('Waiting for the host', 'میزبان وصل نیست')); else clock.start(); break;
      case 'ui':
        if (m.lang) localStorage.setItem('mc.lang', m.lang);
        if (m.screen === 'offline') { video.close(); return offline(text('Host offline. Scan the QR again when online.', 'میزبان آفلاین است. پس از اتصال دوباره کد را اسکن کنید.')); }
        if (m.screen === 'full') return offline(text('Room full. Refresh when a slot opens.', 'اتاق پر است. بعد از خالی شدن جا، صفحه را تازه کن.'));
        if (m.screen === 'replaced') return offline(text('Controller active in another tab', 'این دسته در صفحه‌ی دیگری فعال است'));
        $('overlay').hidden = true;
        if (phase !== m.phase) latest = { x: 0, y: 0, b: 0 };
        phase = m.phase;
        active = m.screen === 'game' && m.players.some(p => p.number === m.number && p.side !== null);
        ui = m;
        pad.update(m);
        if (onStage()) video.ask();
        break;
      case 'ping': net.send({ t: 'pong', ts: m.ts }); break;
      case 'sync': clock.onSync(m); break;
      case 'buzz': pad.feel(m); break;
      case 'finisher': if (m.phase === phase) pad.finisher(m.on); break;
      case 'pad': if (m.phase === phase) pad.hint(m.v); break;
      case 'vf': video.onFrame(m); break;
      case 'rtc-offer': case 'rtc-ice': case 'rtc-stop': video.onRtc(m); break;
    }
  },
});

const clock = createClock(msg => net.send(msg));

// ---------- بدون تلویزیون: تصویر بازی روی همین گوشی، پشت دسته ----------
// همون ویدیویی که به تلویزیون می‌رفت، بدون صدا: صدا فقط از گوشی میزبانه.
let ui = null;
const onStage = () => !!ui && ui.tv === false && ['game', 'paused', 'results'].includes(ui.screen);
const vid = document.createElement('video');
vid.autoplay = vid.muted = vid.playsInline = vid.disablePictureInPicture = vid.disableRemotePlayback = true;
vid.setAttribute('muted', ''); vid.setAttribute('playsinline', '');
pad.stage.append(vid);
const video = createVideo({ vid, clock, send: msg => net.send(msg) });
// iPhone در حالت کم‌مصرف تا اولین لمس، ویدیوی بی‌صدا رو هم پخش نمی‌کنه
for (const t of ['pointerup', 'touchend']) addEventListener(t, () => { if (vid.srcObject && vid.paused) video.play(); }, true);
setInterval(() => {
  if (onStage()) video.ask();
  const playing = onStage() && ui.screen === 'game', now = video.second(playing);
  const press = video.presses.get(ui?.number)?.at(-1);
  pad.stats(playing && ui.stats ? `${now.fps} fps · video ${now.avg ?? '–'} ms · btn ${press == null ? '–' : Math.round(press)} ms` : '');
}, 1000);

function offline(text) {
  active = false;
  pad.reset();
  $('overlay').textContent = text;
  $('overlay').hidden = false;
}
// تغییر جهت جوی‌استیک، حداکثر هر ۱۵ms یک بار
function queueSend() {
  const now = performance.now();
  if (now - lastSent >= 15) { flush(); return; }
  if (!sendTimer) sendTimer = setTimeout(flush, 15 - (now - lastSent));
}
function flush() {
  clearTimeout(sendTimer); sendTimer = null;
  lastSent = performance.now();
  if (!active) return;
  // زمان ارسال و زمان فشار دکمه، به ساعت میزبان (برای اندازه‌گیری تأخیر)
  const msg = { t: 'in', phase, ...latest };
  const ts = clock.host(lastSent);
  if (ts != null) {
    msg.ts = Math.round(ts * 10) / 10;
    if (pressedAt != null) msg.at = Math.round(clock.host(pressedAt) * 10) / 10;
  }
  pressedAt = null;
  net.send(msg);
}
// تکرار آخرین وضعیت، برای اطمینان
setInterval(() => { if (active) flush(); }, 200);


