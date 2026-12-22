// دسته‌ی «نبرد عناصر»: جوی‌استیک، چهار ضربه، دفاع، گرفتن، قدرت و دکمه‌ی توقف.
import { esc, haptic, icon, ICONS, listeners, tap } from '../kit.js';
import { BUTTONS } from './buttons.js';
import { FIGHTER_MOVES, splitMoves } from './moves.js';
import { hitPattern, pressPattern } from './haptics.js';
import { mountPad } from './pad.js';
import { label, named, tr } from '/shared/labels.js';

// Football uses the same pad with its own buttons (controllers/football/index.js).
// far: the button that is also pressed by pulling the stick well beyond its edge
export const createMount = ({ buttons, hitPattern, pressPattern, far }) => (root, { host = false, navigate, input, toggleStats }) => {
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
    $('pause').ariaLabel = label(s, 'pause');
    $('statsBtn').ariaLabel = tr(s, 'Show FPS and latency', 'نمایش نرخ فریم و تأخیر');
    $('statsBtn').classList.toggle('on', !!s.stats);
    $('player').textContent = 'P' + me.number;
    $('role').textContent = seated ? named(s, s.game.characters[me.character]) : label(s, 'spectator');
    $('note').textContent = !seated && !host && s.tv ? tr(s, 'Watch on TV', 'این دور را روی تلویزیون ببین') : '';
    if (seated) pad ||= mountPad($('pad'), {
      far, buttons: buttons.map(b => ({ ...b, sub: tr(s, b.en, b.sub) })),
      onInput: input, onPress: list => haptic(pressPattern(list)),
    });
    else { pad?.destroy(); pad = null; }
  }
  return {
    update,
    finisher(on) { root.classList.toggle('charged', on); },
    feel(e) { haptic(hitPattern(e), true); },   // این بازیکن ضربه خورد
    stats(text) { $('live').textContent = text; },      // فقط بدون تلویزیون؛ وگرنه خود تلویزیون نشونش می‌ده
    destroy() { pad?.destroy(); off(); },
  };
};
const mountDuel = createMount({ buttons: BUTTONS, hitPattern, pressPattern });
export function mount(root, actions) { return mountDuel(root, actions); }

// لیست حرکات مبارز خود بازیکن؛ دسته‌ی منو در توقف نشونش می‌ده.
// The fighter standing on the right faces left, so the arrows turn around (s.flip: the seats swapped places).
export function pauseHelp(s, me) {
  const fighter = s.game.characters[me.character];
  const right = (me.side === 0) === !!s.flip;
  const arrows = i => right ? i.replace(/[←→]/g, c => c === '←' ? '→' : '←') : i;
  return moveList(s, tr(s, 'Moves · ', 'حرکات ') + named(s, fighter), splitMoves(FIGHTER_MOVES[fighter.id]), arrows);
}
export function moveList(s, title, columns, arrows = i => i) {
  const name = m => esc(tr(s, m.en, m.fa));
  const col = list => '<dl>' + list.map(m => m.g ? '<dt class="g">' + name(m) + '</dt>' :
    '<dt>' + name(m) + '</dt><dd dir="ltr">' + esc(arrows(m.i)) + '</dd>').join('') + '</dl>';
  return '<div class="duel-moves"><h2>' + esc(title) + '</h2><div class="cols">' + columns.map(col).join('') + '</div></div>';
}
