// The football pad: the drawing and the touches are in pad.js, the words in buttons.js, the gestures in gestures.js.
import { esc, haptic, icon, ICONS, listeners, tap } from '../kit.js';
import { gesturePattern, hitPattern } from './haptics.js';
import { DEFEND, KICKS } from './moves.js';
import { mountPad } from './pad.js';
import { label, named, tr } from '/shared/labels.js';

export function mount(root, { host = false, navigate, input, toggleStats }) {
  root.innerHTML = `
    <div id="pad" hidden></div>
    <button id="pause" data-key="pause" hidden>${icon(ICONS.pause)}</button>
    <button id="statsBtn" hidden>${icon(ICONS.stats)}<span>ms</span></button>
    <div id="live" dir="ltr"></div>
    <div class="who"><b id="player"></b><span id="role"></span><span id="note"></span></div>`;
  const $ = id => root.querySelector('#' + id), { on, off } = listeners();
  let pad = null, last = null;
  function pause() {
    if ($('pause').hidden) return;
    haptic();
    navigate('pause');
  }
  tap($('pause'), pause);
  on(window, 'keydown', e => { if (e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) pause(); } });
  if (host && toggleStats) { $('statsBtn').hidden = false; tap($('statsBtn'), toggleStats); }

  return {
    update(s, me) {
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
      if (seated && !pad) {
        pad = mountPad($('pad'), { lang: s.lang === 'en' ? 'en' : 'fa', onInput: input, onGesture: g => { const p = gesturePattern(g); if (p) haptic(p); } });
        if (last) pad.hint(last);
      } else if (!seated && pad) { pad.destroy(); pad = null; }
    },
    hint(v) { last = v; pad?.hint(v); },
    finisher() {},
    feel(e) { haptic(hitPattern(e), true); },
    stats(text) { $('live').textContent = text; },
    destroy() { pad?.destroy(); off(); },
  };
}

/** The pause page on the player's own phone */
export function pauseHelp(s) {
  const en = s.lang === 'en';
  const col = list => '<dl>' + list.map(m => m.g ? `<dt class="g">${esc(en ? m.en : m.fa)}</dt>` : `<dt>${esc(en ? m.en : m.fa)}</dt><dd>${esc(en ? m.i : m.ifa)}</dd>`).join('') + '</dl>';
  return `<div class="football-moves"><h2>${en ? 'Controls' : 'دکمه‌ها'}</h2><div class="cols">${[KICKS, DEFEND].map(col).join('')}</div></div>`;
}
