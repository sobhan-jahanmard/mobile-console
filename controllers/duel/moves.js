// Each fighter's own move list, in groups. Arrows face right; the game mirrors them when facing left.
// Shown on the TV "How to play" pages and in the pad's pause help.
import frost from './moves/frost.js';
import ember from './moves/ember.js';
import shadow from './moves/shadow.js';
import kaveh from './moves/kaveh.js';
import dancer from './moves/dancer.js';
import zahhak from './moves/zahhak.js';
import rostam from './moves/rostam.js';
import sohrab from './moves/sohrab.js';
import arash from './moves/arash.js';
import hashashin from './moves/hashashin.js';

export const FIGHTER_MOVES = { frost, ember, shadow, kaveh, dancer, zahhak, rostam, sohrab, arash, hashashin };

// Two columns for the TV guide and the pause help: the cut falls on a group heading near the middle.
export function splitMoves(list) {
  const cut = list.findIndex((m, k) => m.g && k >= list.length / 2 - 3);
  return cut > 0 ? [list.slice(0, cut), list.slice(cut)] : [list];
}
