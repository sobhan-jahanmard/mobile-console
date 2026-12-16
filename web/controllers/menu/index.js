// دسته‌ی منو: چهارجهته + تأیید/بازگشت، اسم بازیکن، وضعیت تلویزیون و تمام‌صفحه.
import { haptic, icon, ICONS, listeners, tap } from '../kit.js';
import { menuItems, title, sides } from '/shared/labels.js';

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Enter: 'ok', Space: 'ok', KeyJ: 'ok', KeyK: 'back', Backspace: 'back', Escape: 'back', KeyP: 'pause',
};

export function mount(root, { host = false, navigate, rename, toggleStats }) {
  root.innerHTML = `
    <div id="nav" dir="ltr">
      <div class="cross">${['up', 'right', 'down', 'left'].map((dir, i) =>
        `<button aria-label="${dir}" data-key="${dir}" style="--turn:${i * 90}deg">${icon(ICONS.arrow)}</button>`).join('')}<i></i></div>
      <div class="ab">
        <button data-key="back"><b>B</b><span>بازگشت</span></button>
        <button data-key="ok"><b>A</b><span id="action">تأیید</span></button>
      </div>
    </div>
    <header>
      <button id="identity" aria-label="تغییر نام" dir="ltr"><strong id="number"></strong><span id="name" dir="auto"></span>${icon(ICONS.edit)}</button>
      <div id="tools">
        <button id="fs" aria-label="تمام‌صفحه"></button>
        <div class="link"><i></i><span id="link"></span></div>
      </div>
    </header>
    <button id="statsBtn" aria-label="نمایش FPS و تأخیر روی تلویزیون" hidden>${icon(ICONS.stats)}<span>ms</span></button>
    <div class="center">
      <img src="/shared/brand.svg" alt="">
      <strong id="title"></strong>
      <div id="detail" aria-live="polite"></div>
      <span id="note"></span>
    </div>
    <footer id="address"></footer>
    <div id="help" hidden></div>
    <div id="edit" hidden>
      <form><label for="newName">نام بازیکن</label>
        <input id="newName" dir="auto" maxlength="12" autocomplete="off">
        <div><button id="save">ذخیره</button><button type="button" id="cancel">انصراف</button></div>
      </form>
    </div>`;
  const $ = id => root.querySelector('#' + id);
  const { on, off } = listeners();
  let screenName = '', shownHelp = '';

  function send(key) {
    if (!$('edit').hidden) return;
    if (key === 'pause' ? screenName !== 'paused' : $('nav').hidden) return;
    haptic();
    navigate(key);
  }
  root.querySelectorAll('[data-key]').forEach(el => tap(el, () => send(el.dataset.key)));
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

  function update(s, me, help) {
    screenName = s.screen;
    const seated = me.side !== null, paused = s.screen === 'paused';
    const watching = !seated && (['characters', 'ready', 'loading'].includes(s.screen) || paused && !host);
    const fighter = s.game?.characters[me.character];
    $('nav').hidden = watching || s.screen === 'loading';
    root.classList.toggle('with-help', !!help);
    $('help').hidden = !help;
    if (help !== shownHelp) $('help').innerHTML = shownHelp = help;
    $('statsBtn').classList.toggle('on', !!s.stats);
    $('identity').disabled = paused;
    if (paused) closeEdit();
    $('name').textContent = me.name;
    $('number').textContent = 'P' + me.number;
    $('link').textContent = s.tv ? 'متصل به تلویزیون' : 'بدون تلویزیون';
    $('tools').classList.toggle('offline', !s.tv);
    $('address').textContent = host && s.address ? 'TV   /   ' + s.address + '/tv' : '';
    $('title').textContent = title(s);
    let action = 'تأیید', detail = menuItems(s)?.[s.cursor], note = s.notice;
    if (s.screen === 'sides') {
      const busy = s.players.some(x => x.side !== null && x.side === me.aim);
      detail = seated ? 'سمت ' + sides[me.side] : me.aim === null ? 'چپ یا راست؟' : sides[me.aim];
      note = seated ? 'منتظر حریف…' : busy ? 'این سمت پر است' : 'با جهت‌ها انتخاب کن';
    } else if (s.screen === 'characters') {
      detail = fighter.name;
      note ||= me.locked ? 'منتظر حریف…' : fighter.skill;
    } else if (s.screen === 'ready') {
      detail = me.ready ? 'منتظر حریف…' : fighter.name;
      action = 'آماده';
    } else if (paused) {
      if (s.players.some(x => !x.connected)) note = 'یکی از دسته‌ها قطع است';
    } else if (s.screen === 'guide') {
      detail = 'راهنما روی تلویزیون است';
      action = 'بازگشت';
    }
    $('action').textContent = action;
    $('detail').textContent = watching ? 'تماشاچی' : detail || '';
    $('note').textContent = watching ? 'این دور را روی تلویزیون ببین' : note || '';
  }
  return { update, destroy: off };
}
