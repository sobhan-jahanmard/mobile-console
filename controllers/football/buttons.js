// Football's pad: places, shapes and colours never change (docs/images/football-pad-*.svg), only the words do.
// The order of BUTTONS is the bit order of the message (BITS in gestures.js); pad: the same place on a gamepad.
export { createGamepadInput } from './gestures.js';

export const BUTTONS = [
  { id: 'p', at: 'bottom', pad: 0, en: 'Pass', fa: 'پاس', fill: '#28764f', line: '#62b88a' },
  { id: 's', at: 'left', pad: 2, en: 'Shoot', fa: 'شوت', fill: '#9d3a43', line: '#db7a82' },
  { id: 't', at: 'top', pad: 3, en: 'Through', fa: 'عمقی', fill: '#285ca0', line: '#6299dd' },
  { id: 'c', at: 'right', pad: 1, en: 'Cross', fa: 'سانتر', fill: '#946122', line: '#d8a65f' },
  { id: 'r', at: 'hub', pad: 7, en: 'Sprint', fa: 'سرعت', fill: '#475569', line: '#cbd5e1' },
  { id: 'k', at: 'stick', pad: 11, en: 'R3', fa: 'R3', fill: '#644596', line: '#b69ae3' },
];

// The words, one or two lines: mode a (with the ball), d (without it), then the restarts (sim.pad().w).
// A restart only names what is different; '' is a button that does nothing now and goes dark.
const W = (en, fa) => ({ en: en.split('|'), fa: fa.split('|') }), NONE = W('', '');
export const WORDS = {
  a: { p: W('PASS', 'پاس'), s: W('SHOOT|FINESSE', 'شوت|کات‌دار'), t: W('THROUGH', 'پاس عمقی'), c: W('CROSS|LOB', 'سانتر|بلند'), k: W('SKILL|MOVES', 'حرکات|تکنیکی') },
  d: { p: W('PRESS', 'پرس'), s: W('STAND|TACKLE', 'تکل|ایستاده'), t: W('GK RUSH', 'خروج گلر'), c: W('SLIDE|TACKLE', 'تکل|سُر'), k: W('PLAYER|SWITCH', 'تعویض|بازیکن') },
  throw: { p: W('THROW', 'پرتاب'), s: NONE, t: W('THROW|SPACE', 'پرتاب|عمقی'), c: W('LONG|THROW', 'پرتاب|بلند'), k: NONE },
  goal: { p: W('SHORT', 'کوتاه'), s: NONE, t: W('DRIVEN', 'محکم'), c: W('LONG|KICK', 'شوت|بلند'), k: W('BEND', 'کات') },
  corner: { p: W('SHORT', 'کوتاه'), s: NONE, t: W('LOW|BALL', 'توپ|زمینی'), c: W('CORNER', 'ارسال'), k: W('BEND', 'کات') },
  free: { p: W('SHORT', 'کوتاه'), s: W('SHOOT|DIRECT', 'شوت|مستقیم'), c: W('CROSS', 'سانتر'), k: W('BEND', 'کات') },
  kick: { p: W('KICK OFF', 'شروع'), s: NONE, t: NONE, c: NONE, k: NONE },
  hands: { p: W('ROLL|THROW', 'پرتاب|دستی'), s: NONE, t: W('FAST|THROW', 'پرتاب|سریع'), c: W('LONG|KICK', 'شوت|بلند'), k: NONE },
  pen: { p: NONE, s: W('SHOOT', 'شوت'), t: NONE, c: NONE, k: NONE },
  save: { p: NONE, s: W('DIVE', 'شیرجه'), t: NONE, c: NONE, k: NONE },
};
export const wordOf = (id, mode, restart) => WORDS[restart]?.[id] || WORDS[mode]?.[id] || WORDS.a[id];
