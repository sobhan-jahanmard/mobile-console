// Each fighter's own move list, in groups. Arrows face right; the game mirrors them when facing left.
// Shown while paused, on the TV and on the player's own phone (web/shared/menu-view.js).
import frost from './moves/frost.js';
import ember from './moves/ember.js';
import shadow from './moves/shadow.js';
import kaveh from './moves/kaveh.js';
import zahhak from './moves/zahhak.js';
import rostam from './moves/rostam.js';
import sohrab from './moves/sohrab.js';
import arash from './moves/arash.js';
import hashashin from './moves/hashashin.js';

export const FIGHTER_MOVES = { frost, ember, shadow, kaveh, zahhak, rostam, sohrab, arash, hashashin };

// The pages of a list, from easy to hard. groups: the headings of the fighter's own list that are on it
export const MOVE_TABS = [
  { en: 'Basics', fa: 'پایه', groups: ['Always', 'Getting up'] },
  { en: 'Strikes', fa: 'ضربه‌ها', groups: ['Strikes'] },
  { en: 'Strings', fa: 'رشته‌ها', groups: ['Strings'] },
  { en: 'Specials', fa: 'ویژه', groups: ['Specials'] },
];
// What a beginner needs first. The rest of the basics (the full meter) comes after it
const FIRST = ['R2', 'R1 · 1+3', '→ → · ← ←', '→ → 3 / 4', '↑ 1 2 3 4', '↑ · 1 · 2 · 3'];
const rank = m => FIRST.indexOf(m.i) < 0 ? FIRST.length : FIRST.indexOf(m.i);
/** One page: the moves of its groups. A second group keeps its heading */
export function movePage(list, tab) {
  const page = [];
  MOVE_TABS[tab].groups.forEach((name, k) => {
    const at = list.findIndex(m => m.g && m.en === name);
    if (at < 0) return;
    const next = list.findIndex((m, i) => m.g && i > at), moves = list.slice(at + 1, next < 0 ? list.length : next);
    if (k) page.push(list[at]);
    page.push(...(name === 'Always' ? moves.map((m, i) => ({ m, i })).sort((a, b) => rank(a.m) - rank(b.m) || a.i - b.i).map(x => x.m) : moves));
  });
  return page;
}
