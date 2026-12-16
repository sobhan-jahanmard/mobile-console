// دسته‌ی «نبرد عناصر»: جوی‌استیک، چهار ضربه، دفاع، L1/R1 و دکمه‌ی توقف.
import { esc, haptic, icon, ICONS, listeners, tap } from '../kit.js';
import { sides } from '/shared/labels.js';
import { BUTTONS } from './buttons.js';
import { COMMON_MOVES, FIGHTER_MOVES } from './moves.js';
import { mountPad } from './pad.js';

export function mount(root, { host = false, navigate, input, toggleStats }) {
  root.innerHTML = `
    <div id="pad" hidden></div>
    <button id="pause" aria-label="توقف بازی" data-key="pause" hidden>${icon(ICONS.pause)}</button>
    <button id="statsBtn" aria-label="نمایش FPS و تأخیر روی تلویزیون" hidden>${icon(ICONS.stats)}<span>ms</span></button>
    <div class="who"><small id="player"></small><div id="role"></div><span id="note"></span></div>`;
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
    $('pad').hidden = !seated;
    $('pause').hidden = !(host || seated);
    $('statsBtn').classList.toggle('on', !!s.stats);
    $('player').textContent = 'P' + me.number + '  ·  ' + me.name;
    $('role').textContent = seated ? s.game.characters[me.character].name + ' · ' + sides[me.side] : 'تماشاچی';
    $('note').textContent = !seated && !host ? 'این دور را روی تلویزیون ببین' : s.notice || '';
    if (seated) pad ||= mountPad($('pad'), { buttons: BUTTONS, onInput: input });
    else { pad?.destroy(); pad = null; }
  }
  return {
    update,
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
