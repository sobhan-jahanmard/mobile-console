// دسته‌ی منو: چهارجهته + تأیید/بازگشت و اسم بازیکن. زمینه مشکیه و وسط خالی می‌مونه؛
// نوشته‌ی وسط فقط وقتی میاد که دکمه‌ای نیست (تماشاچی یا بارگذاری) و راهنما فقط در توقف.
import { haptic, icon, ICONS, listeners, tap } from '../kit.js';
import { title, label, tr } from '/shared/labels.js';
import { layout, players } from '/shared/menu-view.js';
import { qrSvg } from '/shared/qr.js';
import { drawCross, mountCross } from './cross.js';

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  KeyX: 'info', KeyY: 'options',
  Enter: 'ok', Space: 'ok', KeyJ: 'ok', KeyK: 'back', Backspace: 'back', Escape: 'back', KeyP: 'pause',
};

export function mount(root, { host = false, navigate, rename, toggleStats }) {
  root.innerHTML = `
    <div id="view" hidden></div>
    <div id="nav" dir="ltr">
      <div class="cross">${drawCross()}</div>
      <button class="round a" data-key="ok"><span class="cap"><b>A</b><span id="action">تأیید</span></span></button>
      <button class="round b" data-key="back"><span class="cap"><b>B</b><span>بازگشت</span></span></button>
    </div>
    <header>
      <button id="identity" aria-label="تغییر نام" dir="ltr"><strong id="number"></strong><span id="name" dir="auto"></span>${icon(ICONS.edit)}</button>
      <div id="tools">
        <button id="statsBtn" aria-label="نمایش FPS و تأخیر روی تلویزیون" hidden>${icon(ICONS.stats)}<span>ms</span></button>
        <button id="fs" aria-label="تمام‌صفحه"></button>
      </div>
    </header>
    <img class="brand" src="/shared/wordmark.webp" alt="Consolak">
    <div class="center" hidden><strong id="title"></strong><span id="note"></span></div>
    <div id="address"></div>
    <div id="help" hidden></div>
    <div id="homeTip" hidden><div><p id="homeText"></p><button type="button" id="homeOk"></button></div></div>
    <div id="edit" hidden>
      <form><label for="newName">نام بازیکن</label>
        <input id="newName" dir="auto" maxlength="12" autocomplete="off">
        <div><button id="save">ذخیره</button><button type="button" id="cancel">انصراف</button></div>
      </form>
    </div>`;
  const $ = id => root.querySelector('#' + id);
  const { on, off } = listeners();
  let screenName = '', shownHelp = '', shownView = '';

  function send(key) {
    if (!$('edit').hidden) return;
    if (key === 'pause' ? screenName !== 'paused' : $('nav').hidden) return;
    haptic();
    navigate(key);
  }
  const cross = root.querySelector('.cross');
  mountCross(cross, send);
  root.querySelectorAll('.round').forEach(el => tap(el, () => send(el.dataset.key)));
  on(window, 'keydown', e => {
    if (!$('edit').hidden) {
      if (e.code === 'Escape') closeEdit();
      return;
    }
    const key = KEYS[e.code];
    if (!key) return;
    e.preventDefault();
    if (!e.repeat) send(key);
  });

  // ---------- اسم بازیکن ----------
  function closeEdit() {
    $('newName').blur();
    $('edit').hidden = true;
  }
  function save() {
    const name = $('newName').value.trim();
    closeEdit();
    if (name) rename(name);
  }
  tap($('identity'), () => {
    $('edit').hidden = false;
    $('newName').value = $('name').textContent;
    $('newName').focus();
    $('newName').select();
  });
  tap($('cancel'), closeEdit);
  tap($('save'), save);
  root.querySelector('form').onsubmit = e => { e.preventDefault(); save(); };

  // ---------- ابزارها ----------
  if (host && toggleStats) {
    $('statsBtn').hidden = false;
    tap($('statsBtn'), toggleStats);
  }
  const doc = document.documentElement;
  const fullscreen = () => document.fullscreenElement || document.webkitFullscreenElement;
  const updateFs = () => { $('fs').innerHTML = icon(fullscreen() ? ICONS.shrink : ICONS.expand); };
  // Safari on iPhone has no fullscreen for pages. A page opened from the home screen runs without Safari's bars
  // (apple-mobile-web-app-capable in /c/index.html), so there the button explains that instead.
  const native = !!(doc.requestFullscreen || doc.webkitRequestFullscreen);
  const iphone = /iPhone|iPod/.test(navigator.userAgent);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
  $('fs').hidden = !!window.AndroidBridge || standalone || !(native || iphone && !host);
  tap($('homeOk'), () => { $('homeTip').hidden = true; });
  tap($('fs'), async () => {
    if (!native) { $('homeTip').hidden = false; return; }
    try {
      if (fullscreen()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else {
        await (doc.requestFullscreen || doc.webkitRequestFullscreen).call(doc);
        await screen.orientation?.lock?.('landscape');
      }
    } catch { /* Some browsers disallow orientation lock. */ }
  });
  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) on(document, type, updateFs);
  updateFs();

  // بدون تلویزیون، خود منو (همون HTML تلویزیون) هم روی گوشیه و دسته‌ی شفاف روش می‌شینه. ظاهرش: phones.css
  function showView(s) {
    const on = !s.tv && !!s.game && s.screen !== 'setup';
    $('view').hidden = !on;
    if (!on) return;
    const html = layout(s) + '<div class="players">' + players(s) + '</div>';
    root.dataset.screen = s.screen;
    if (html === shownView) return;
    $('view').innerHTML = shownView = html;
    const qr = root.querySelector('#view .qr');
    if (qr && s.joinUrl) qrSvg(s.joinUrl).then(svg => { qr.innerHTML = svg; }).catch(console.error);
  }

  function update(s, me, help) {
    screenName = s.screen;
    const seated = me.side !== null, paused = s.screen === 'paused';
    const watching = !seated && (['characters', 'arenas', 'loading'].includes(s.screen) || paused && !host);
    const busy = watching || s.screen === 'loading';
    const t = (en, fa) => tr(s, en, fa);
    root.dir = s.lang === 'en' ? 'ltr' : 'rtl';
    root.dataset.screen = s.screen;
    const phones = s.tv === false;
    showView(s);
    $('nav').hidden = busy;
    root.querySelector('.center').hidden = !busy || phones || s.screen === 'sides';
    root.classList.toggle('with-help', !!help);
    $('help').hidden = !help;
    if (help !== shownHelp) $('help').innerHTML = shownHelp = help;
    $('statsBtn').classList.toggle('on', !!s.stats);
    $('identity').disabled = paused;
    if (paused) closeEdit();
    $('name').textContent = me.name;
    $('number').textContent = 'P' + me.number;
    $('address').textContent = phones && watching && !host ? label(s, 'spectator') : '';
    $('action').textContent = label(s, s.screen === 'sides' ? 'ready' : 'ok');
    root.querySelector('.b .cap span').textContent = label(s, 'back');
    $('title').textContent = watching ? label(s, 'spectator') : title(s);
    $('note').textContent = watching ? t('Watch this round on TV', 'این دور را روی تلویزیون ببین') : '';
    $('identity').ariaLabel = t('Rename', 'تغییر نام');
    $('fs').ariaLabel = t('Fullscreen', 'تمام‌صفحه');
    $('statsBtn').ariaLabel = t('Show FPS and latency', 'نمایش نرخ فریم و تأخیر');
    $('save').textContent = t('Save', 'ذخیره');
    $('cancel').textContent = t('Cancel', 'انصراف');
    $('homeText').innerHTML = t('Full screen on iPhone: in Safari tap <b>Share</b> <span dir="ltr">⬆︎</span>, choose <b>Add to Home Screen</b>, then open Consolak from the home screen.',
      'تمام‌صفحه روی آیفون: در Safari دکمه‌ی <b>اشتراک‌گذاری</b> <span dir="ltr">⬆︎</span> را بزنید، <b>افزودن به صفحه اصلی</b> را انتخاب کنید و کنسولک را از صفحه اصلی باز کنید.');
    $('homeOk').textContent = t('OK', 'باشه');
    root.querySelector('label').textContent = t('Player name', 'نام بازیکن');
  }
  return { update, destroy: off };
}
