// دسته‌ی «نبرد عناصر»: جوی‌استیک، چهار ضربه، دفاع، گرفتن، قدرت و دکمه‌ی توقف.
import { haptic, icon, ICONS, listeners, tap } from '../kit.js';
import { BUTTONS } from './buttons.js';
import { hitPattern, pressPattern } from './haptics.js';
import { mountPad } from './pad.js';
import { voiceButton, voiceHtml } from '../voice.js';
import { label, named, tr } from '/shared/labels.js';
import { moveTabs } from '/shared/menu-view.js';

// Practice: how the opponent stands and whether he guards. Each button shows what he does now
const HEAD = (x, y) => `M${x + 2.1} ${y}a2.1 2.1 0 1 1-4.2 0 2.1 2.1 0 0 1 4.2 0`, SHIELD = 'M12 2.8 19 5.4v5.4c0 4.9-3 8.2-7 10.4-4-2.2-7-5.5-7-10.4V5.4z';
const DUMMY = {
  stand: HEAD(12, 4) + 'M12 8v7M7.5 12.5 12 9l4.5 3.5M9 21.5 12 15l3 6.5',
  crouch: HEAD(13.5, 8.2) + 'M12.5 12 8.5 17H15l-1 4.5h2.5M8.5 17l.5 4.5h2M12 12.7l5 1.8',
  guard: SHIELD,
  open: SHIELD + 'M9 8.5l6 6M15 8.5l-6 6',
};

export function mount(root, { host = false, navigate, input, toggleStats, voice }) {
  root.innerHTML = `
    <div id="pad" hidden></div>
    <button id="pause" aria-label="توقف بازی" data-key="pause" hidden>${icon(ICONS.pause)}</button>
    ${voiceHtml}
    <button id="statsBtn" aria-label="نمایش FPS و تأخیر روی تلویزیون" hidden>${icon(ICONS.stats)}<span>ms</span></button>
    <div id="dummy" dir="ltr" hidden><button id="stance"></button><button id="guard"></button></div>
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
  const showVoice = voiceButton($('voice'), voice);
  on(window, 'keydown', e => {
    if (e.code !== 'KeyP') return;
    e.preventDefault();
    if (!e.repeat) pause();
  });
  if (host && toggleStats) {
    $('statsBtn').hidden = false;
    tap($('statsBtn'), toggleStats);
  }

  for (const key of ['stance', 'guard']) tap($(key), () => { haptic(); navigate(key); });
  function showDummy(s, on) {
    $('dummy').hidden = !on;
    if (!on) return;
    const { low, guard } = s.dummy;
    for (const [id, name, text] of [
      ['stance', low ? 'crouch' : 'stand', low ? tr(s, 'Opponent: crouching', 'حریف: نشسته') : tr(s, 'Opponent: standing', 'حریف: ایستاده')],
      ['guard', guard ? 'guard' : 'open', guard ? tr(s, 'Opponent: guard up', 'حریف: گارد بالا') : tr(s, 'Opponent: guard down', 'حریف: گارد پایین')],
    ]) {
      const b = $(id);
      if (b.dataset.now !== name) { b.dataset.now = name; b.innerHTML = icon(DUMMY[name]); }
      b.ariaLabel = text;
    }
  }

  function update(s, me) {
    const seated = me.side !== null;
    root.classList.toggle('watching', !seated);
    $('pad').hidden = !seated;
    $('pause').hidden = !(host || seated);
    $('pause').ariaLabel = label(s, 'pause');
    showVoice(s);
    showDummy(s, !!s.dummy && (host || seated));
    $('statsBtn').ariaLabel = tr(s, 'Show FPS and latency', 'نمایش نرخ فریم و تأخیر');
    $('statsBtn').classList.toggle('on', !!s.stats);
    $('player').textContent = 'P' + me.number;
    $('role').textContent = seated ? named(s, s.game.characters[me.character]) : label(s, 'spectator');
    $('note').textContent = !seated && !host && s.tv ? tr(s, 'Watch on TV', 'این دور را روی تلویزیون ببین') : '';
    if (seated) pad ||= mountPad($('pad'), {
      buttons: BUTTONS.map(b => ({ ...b, sub: tr(s, b.en, b.sub) })),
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
}

// لیست حرکات مبارز خود بازیکن؛ دسته‌ی منو در توقف نشونش می‌ده.
// The fighter standing on the right faces left, so the arrows turn around (s.flip: the seats swapped places).
export function pauseHelp(s, me) {
  const right = (me.side === 0) === !!s.flip;
  return `<div class="duel-moves">${moveTabs(s, me, right)}</div>`;
}
