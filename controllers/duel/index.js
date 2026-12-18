// دسته‌ی «نبرد عناصر»: جوی‌استیک، چهار ضربه، دفاع، گرفتن، قدرت و دکمه‌ی توقف.
import { esc, haptic, icon, ICONS, listeners, tap } from '../kit.js';
import { BUTTONS } from './buttons.js';
import { FIGHTER_MOVES } from './moves.js';
import { hitPattern, pressPattern } from './haptics.js';
import { mountPad } from './pad.js';
import { label, named, tr } from '/shared/labels.js';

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
    $('role').textContent = seated ? named(s, s.game.characters[me.character]) : label(s, 'spectator');
    $('note').textContent = !seated && !host && s.tv ? tr(s, 'Watch on TV', 'این دور را روی تلویزیون ببین') : '';
    if (seated) pad ||= mountPad($('pad'), {
      buttons: BUTTONS.map(b => b.at === 'edge' && s.lang === 'en' ? { ...b, label: 'Block' } : b),
      onInput: input, onPress: list => haptic(pressPattern(list)),
    });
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
  const name = text => esc(s.lang === 'en' ? englishMoves[text] : text);
  return '<div class="duel-moves"><h2>' + tr(s, 'Moves · ', 'حرکات ') + esc(named(s, fighter)) + '</h2><dl>' +
    (FIGHTER_MOVES[fighter.id] || []).map(m => m.g
      ? '<dt class="g">' + name(m.g) + '</dt>'
      : '<dt>' + name(m.n) + '</dt><dd dir="ltr">' + esc(m.i) + '</dd>').join('') + '</dl></div>';
}

const englishMoves = {
  'ویژه':'Specials', 'تیر یخ':'Ice bolt', 'سُر خوردن':'Slide', 'رشته‌ها (اگر ضربه بخورد)':'Combos on hit',
  'مشت و لگد پایین':'Punch & low kick', 'مشت و چرخشی':'Punch & spin', 'پایین، پایین، بالا':'Low, low, high',
  'سه‌ضرب سنگین':'Heavy triple', 'از هوا':'Air combo', 'یخ و ضربه':'Ice strike', 'ضربه‌ها':'Attacks',
  'آپرکات':'Uppercut', 'جارو':'Sweep', 'در هوا':'Air attack', 'گرفتن':'Grab', 'گوی آتش':'Fireball',
  'زنجیر گداخته':'Molten chain', 'آتش کف دست':'Flame palm', 'تیغ صعودی':'Rising blade', 'هجوم شمشیر':'Sword rush',
  'ستون آتش':'Fire pillar', 'تله‌پورت آتش':'Fire warp', 'ویژه‌ی قوی':'Enhanced special', 'ضربه‌ی نهایی':'Finisher',
  'رشته‌ها':'Combos', 'سه‌ضرب':'Triple hit', 'پاشنه‌ی چرخان':'Spinning heel', 'لگد دوگانه':'Double kick',
  'کوبش و آپرکات':'Slam & uppercut', 'لگد پیش‌رونده':'Forward kick', 'دَش / جاخالی':'Dash / evade',
  'تیر سایه':'Shadow bolt', 'ضربه از پشت':'Back strike', 'سایه و ضربه':'Shadow strike',
};
