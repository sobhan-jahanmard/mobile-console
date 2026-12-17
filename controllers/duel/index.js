// دسته‌ی «نبرد عناصر»: جوی‌استیک، چهار ضربه، دفاع، گرفتن، قدرت و دکمه‌ی توقف.
import { esc, haptic, icon, ICONS, listeners, tap } from '../kit.js';
import { BUTTONS } from './buttons.js';
import { COMMON_MOVES, FIGHTER_MOVES } from './moves.js';
import { hitPattern, pressPattern } from './haptics.js';
import { mountPad } from './pad.js';

export function mount(root, { host = false, navigate, input, toggleStats }) {
  root.innerHTML = `
    <div id="pad" hidden></div>
    <button id="pause" aria-label="توقف بازی" data-key="pause" hidden>${icon(ICONS.pause)}</button>
    <button id="statsBtn" aria-label="نمایش FPS و تأخیر روی تلویزیون" hidden>${icon(ICONS.stats)}<span>ms</span></button>
    <div id="live" dir="ltr"></div>
    <div class="who"><b id="player"></b><span id="role"></span><span id="note"></span></div>`;
  const $ = id => root.querySelector('#' + id);
  const { on, off } = listeners();
  let pad = null;

  function pause() {
    if ($('pause').hidden) return;
    haptic();
    navigate('pause');
  }
  tap($('pause'), pause);
  on(window, 'keydown', e => {
    if (e.code !== 'KeyP') return;
    e.preventDefault();
    if (!e.repeat) pause();
  });
  if (host && toggleStats) {
    $('statsBtn').hidden = false;
    tap($('statsBtn'), toggleStats);
  }

  function update(s, me) {
    const seated = me.side !== null;
    root.classList.toggle('watching', !seated);
    $('pad').hidden = !seated;
    $('pause').hidden = !(host || seated);
    $('statsBtn').classList.toggle('on', !!s.stats);
    $('player').textContent = 'P' + me.number;
    $('role').textContent = seated ? s.game.characters[me.character].name : 'تماشاچی';
    $('note').textContent = !seated && !host && s.tv ? 'این دور را روی تلویزیون ببین' : s.notice || '';
    if (seated) pad ||= mountPad($('pad'), { buttons: BUTTONS, onInput: input, onPress: list => haptic(pressPattern(list)) });
    else { pad?.destroy(); pad = null; }
  }
  return {
    update,
    feel(e) { haptic(hitPattern(e), true); },   // این بازیکن ضربه خورد
    stats(text) { $('live').textContent = text; },      // فقط بدون تلویزیون؛ وگرنه خود تلویزیون نشونش می‌ده
    destroy() { pad?.destroy(); off(); },
  };
}

// لیست حرکات مبارز خود بازیکن؛ دسته‌ی منو در توقف نشونش می‌ده
export function pauseHelp(s, me) {
  const fighter = s.game.characters[me.character];
  return '<div class="duel-moves"><h2>حرکات ' + esc(fighter.name) + '</h2><dl>' +
    [...(FIGHTER_MOVES[fighter.id] || []), ...COMMON_MOVES].map(m => m.g
      ? '<dt class="g">' + esc(m.g) + '</dt>'
      : '<dt>' + esc(m.n) + '</dt><dd dir="ltr">' + esc(m.i) + '</dd>').join('') + '</dl></div>';
}
