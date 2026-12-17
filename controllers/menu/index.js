// دسته‌ی منو: چهارجهته + تأیید/بازگشت و اسم بازیکن. زمینه مشکیه و وسط خالی می‌مونه؛
// نوشته‌ی وسط فقط وقتی میاد که دکمه‌ای نیست (تماشاچی، در حال بارگذاری، منتظر صدای تلویزیون) و راهنما فقط در توقف.
import { haptic, icon, ICONS, listeners, tap } from '../kit.js';
import { title } from '/shared/labels.js';
import { layout, players } from '/shared/menu-view.js';
import { qrSvg } from '/shared/qr.js';
import { drawCross } from './cross.js';

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Enter: 'ok', Space: 'ok', KeyJ: 'ok', KeyK: 'back', Backspace: 'back', Escape: 'back', KeyP: 'pause',
};

export function mount(root, { host = false, navigate, rename, toggleStats }) {
  root.innerHTML = `
    <div id="view" hidden></div>
    <div id="nav" dir="ltr">
      <div class="cross">${drawCross()}${['up', 'right', 'down', 'left'].map(dir =>
        `<button class="${dir}" aria-label="${dir}" data-key="${dir}"></button>`).join('')}</div>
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
    <div class="center" hidden><strong id="title"></strong><span id="note"></span></div>
    <div id="address"></div>
    <div id="tvAddress" hidden>تلویزیون <bdi dir="ltr"></bdi></div>
    <div id="help" hidden></div>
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
  root.querySelectorAll('[data-key]').forEach(el => tap(el, () => send(el.dataset.key), el.parentNode === cross
    // صلیب یک‌تکه‌ست: به همون سمتی که زده می‌شه کج می‌شه
    ? on => { if (on) cross.dataset.down = el.dataset.key; else delete cross.dataset.down; }
    : undefined));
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
  $('fs').hidden = !!window.AndroidBridge || !(doc.requestFullscreen || doc.webkitRequestFullscreen);
  tap($('fs'), async () => {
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
    const on = s.tv === false && !!s.game;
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
    const watching = !seated && (['characters', 'ready', 'loading'].includes(s.screen) || paused && !host);
    const busy = watching || s.screen === 'loading' || s.soundWait;
    if (s.soundWait) help = '';
    const phones = s.tv === false;
    showView(s);
    $('nav').hidden = busy;
    root.querySelector('.center').hidden = !busy || phones;
    root.classList.toggle('with-help', !!help);
    $('help').hidden = !help;
    if (help !== shownHelp) $('help').innerHTML = shownHelp = help;
    $('statsBtn').classList.toggle('on', !!s.stats);
    $('identity').disabled = paused;
    if (paused) closeEdit();
    $('name').textContent = me.name;
    $('number').textContent = 'P' + me.number;
    $('address').textContent = phones && watching && !host ? 'تماشاچی' : '';
    // نشانی‌ای که مرورگر تلویزیون باید باز کنه؛ در توقف جاش مال لیست حرکاته
    $('tvAddress').hidden = !host || !s.joinUrl || !!help;
    $('tvAddress').lastElementChild.textContent = s.joinUrl.replace('http://', '') + 'tv';
    $('action').textContent = s.screen === 'ready' ? 'آماده' : 'تأیید';
    $('title').textContent = s.soundWait ? 'صدای تلویزیون خاموش است' : watching ? 'تماشاچی' : title(s);
    $('note').textContent = s.soundWait ? 'دکمه‌ی OK ریموت تلویزیون را بزن تا بازی ادامه پیدا کند' : watching ? 'این دور را روی تلویزیون ببین' : '';
  }
  return { update, destroy: off };
}
