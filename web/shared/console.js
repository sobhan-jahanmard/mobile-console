import { mountController } from './controller.js';
import { menuItems, title, sides } from './labels.js';

const $ = id => document.getElementById(id);
const keys = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Enter: 'ok', Space: 'ok', KeyJ: 'ok', KeyK: 'back', Backspace: 'back', Escape: 'back', KeyP: 'pause',
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';
const arrow = icon('m6 14 6-6 6 6');
const expand = 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5';
const shrink = 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5';

export function createController({ host = false, navigate, input, rename, toggleStats }) {
  let ui, pad;
  const root = $('console');
  root.innerHTML = `
    <div id="pad" hidden></div>
    <div id="nav" dir="ltr">
      <div class="cross">${['up','right','down','left'].map((dir,i) =>
        '<button aria-label="' + dir + '" data-key="' + dir + '" style="--turn:' + i * 90 + 'deg">' + arrow + '</button>').join('')}<i></i></div>
      <div class="ab">
        <button data-key="back"><b>B</b><span>بازگشت</span></button>
        <button data-key="ok"><b>A</b><span id="action">تأیید</span></button>
      </div>
    </div>
    <header>
      <button id="identity" aria-label="تغییر نام" dir="ltr"><strong id="number"></strong><span id="name" dir="auto"></span>${icon('m4 16 12-12 4 4-12 12-5 1zM13 7l4 4')}</button>
      <div id="tools">
        <button id="fs" aria-label="تمام‌صفحه"></button>
        <div class="link"><i></i><span id="link"></span></div>
      </div>
    </header>
    <button id="pause" aria-label="توقف بازی" data-key="pause" hidden>${icon('M9 6v12m6-12v12')}</button>
    <button id="statsBtn" aria-label="نمایش FPS و تأخیر روی تلویزیون" hidden>${icon('M4 19h16M6 15l4-5 3 3 5-7')}<span>ms</span></button>
    <div class="center">
      <img src="/shared/brand.svg" alt="">
      <small id="step"></small>
      <strong id="title"></strong>
      <div id="detail" aria-live="polite"></div>
      <span id="note"></span>
    </div>
    <footer id="address"></footer>
    <div id="moves" hidden></div>
    <div id="edit" hidden>
      <form><label for="newName">نام بازیکن</label>
        <input id="newName" dir="auto" maxlength="12" autocomplete="off">
        <div><button id="save">ذخیره</button><button type="button" id="cancel">انصراف</button></div>
      </form>
    </div>`;

  // Use pointer events on phones even when Safari's synthetic clicks are suppressed.
  function tap(el, fn) {
    el.addEventListener('pointerdown', e => {
      el.setPointerCapture(e.pointerId);
      el.classList.add('pressed');
    });
    el.addEventListener('lostpointercapture', () => el.classList.remove('pressed'));
    el.addEventListener('pointerup', e => {
      if (el.classList.contains('pressed') && el.contains(document.elementFromPoint(e.clientX, e.clientY))) fn();
      el.classList.remove('pressed');
    });
    el.addEventListener('click', e => {
      e.preventDefault();
      if (e.detail === 0) fn();
    });
  }
  function send(key) {
    if (!ui || !$('edit').hidden) return;
    if (key === 'pause' && $('pause').hidden && ui.screen !== 'paused') return;
    if (key !== 'pause' && $('nav').hidden) return;
    if (window.AndroidBridge) window.AndroidBridge.vibrate(12);
    else if (window.webkit?.messageHandlers?.haptic) window.webkit.messageHandlers.haptic.postMessage(12);
    else navigator.vibrate?.(10);
    navigate(key);
  }
  root.querySelectorAll('[data-key]').forEach(el => tap(el, () => send(el.dataset.key)));
  window.addEventListener('keydown', e => {
    if (!$('edit').hidden) {
      if (e.code === 'Escape') closeEdit();
      return;
    }
    const key = keys[e.code];
    if (!key || (ui?.screen === 'game' && key !== 'pause')) return;
    e.preventDefault();
    if (!e.repeat) send(key);
  });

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
  if (host && toggleStats) tap($('statsBtn'), () => toggleStats());
  tap($('save'), save);
  $('edit').querySelector('form').onsubmit = e => { e.preventDefault(); save(); };

  const doc = document.documentElement;
  const fullscreen = () => document.fullscreenElement || document.webkitFullscreenElement;
  const updateFs = () => { $('fs').innerHTML = icon(fullscreen() ? shrink : expand); };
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
  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, updateFs);
  updateFs();

  function reset() {
    pad?.destroy();
    pad = ui = null;
    closeEdit();
  }
  function update(s) {
    ui = s;
    const me = s.players.find(p => p.number === s.number);
    const seated = me.side !== null;
    const live = s.screen === 'game', paused = s.screen === 'paused';
    const watching = !seated && (['characters', 'ready', 'loading'].includes(s.screen) || (live || paused) && !host);
    const fighter = s.game?.characters[me.character];
    root.classList.toggle('live', live);
    root.style.setProperty('--player', me.color);
    $('nav').hidden = live || watching || s.screen === 'loading';
    $('pad').hidden = !live || !seated;
    $('pause').hidden = !live || !(host || seated);
    $('statsBtn').hidden = !host || !toggleStats;
    // در توقف، هر بازیکن لیست حرکات مبارز خودش رو روی گوشی خودش می‌بینه
    const moves = paused && seated && fighter ? [...(fighter.moves || []), ...(s.game.moves || [])] : [];
    root.classList.toggle('with-moves', moves.length > 0);
    $('moves').hidden = !moves.length;
    if (moves.length) {
      const key = fighter.id + moves.length;
      if ($('moves').dataset.key !== key) {
        $('moves').dataset.key = key;
        $('moves').innerHTML = '<h2>حرکات ' + esc(fighter.name) + '</h2><dl>' + moves.map(m => m.g
          ? '<dt class="g">' + esc(m.g) + '</dt>'
          : '<dt>' + esc(m.n) + '</dt><dd dir="ltr">' + esc(m.i) + '</dd>').join('') + '</dl>';
      }
    }
    $('statsBtn').classList.toggle('on', !!s.stats);
    $('identity').disabled = live || paused;
    if (live || paused) closeEdit();
    $('name').textContent = me.name;
    $('number').textContent = 'P' + me.number;
    $('link').textContent = s.tv ? 'متصل به تلویزیون' : 'بدون تلویزیون';
    $('tools').classList.toggle('offline', !s.tv);
    $('address').textContent = host && !live && s.address ? 'TV   /   ' + s.address + '/tv' : '';
    $('title').textContent = title(s);
    $('step').textContent = live ? 'P' + me.number + '  ·  ' + me.name : '';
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
    } else if (live || paused) {
      if (live) detail = seated ? fighter.name + ' · ' + sides[me.side] : 'تماشاچی';
      if (paused && s.players.some(x => !x.connected)) note = 'یکی از دسته‌ها قطع است';
    } else if (s.screen === 'guide') {
      detail = 'راهنما روی تلویزیون است';
      action = 'بازگشت';
    }
    $('action').textContent = action;
    $('detail').textContent = watching ? 'تماشاچی' : detail || '';
    $('note').textContent = watching ? 'این دور را روی تلویزیون ببین' : note || '';
    if (live && seated) {
      if (!pad) pad = mountController($('pad'), { ...s.game.controller, color: me.color, onInput: input });
    } else if (pad) {
      pad.destroy();
      pad = null;
    }
  }
  return { update, reset };
}
