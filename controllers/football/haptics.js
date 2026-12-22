// Football's vibration. Same form as controllers/duel/haptics.js: [start ms, length ms, strength, sharpness]
export const PRESS = {
  p: [[0, 12, 0.5, 0.9]],                           // pass: a tick
  t: [[0, 12, 0.5, 0.9], [62, 12, 0.6, 0.9]],       // through ball: two ticks
  c: [[0, 26, 0.5, 0.2]],                           // cross: soft and low
  s: [[0, 30, 0.75, 0.3]],                          // shot: a thump
  r: [[0, 10, 0.35, 0.4]],
  k: [[0, 12, 0.45, 0.6]],
};
const SWIPE = [[0, 10, 0.6, 1], [55, 16, 0.7, 0.5]];                        // the swipe was understood
const MOVE = [[0, 12, 0.5, 0.6], [62, 12, 0.6, 0.6]];                       // so was the skill move
const SWITCHED = [[0, 12, 0.6, 0.9]];

/** What a gesture feels like under the thumb, or undefined for nothing */
export function gesturePattern([, button, kind, mode, count]) {
  if (kind === 'd') return PRESS[button];
  if (button === 'k') return kind === 'f' || kind === 't' ? mode === 'a' ? PRESS.k : SWITCHED : 'oqw'.includes(kind) ? MOVE : undefined;
  if (kind === 'u' || kind === 'n') return SWIPE;
  return undefined;
}
// Which buttons of a gamepad went down (their place, see BUTTONS): the host asks for this
const AT = { bottom: 'p', left: 's', top: 't', right: 'c', hub: 'r', stick: 'k' };
export const pressPattern = list => PRESS[AT[list[list.length - 1]]];

// Won off this player with a tackle: hard. kind 'ko': a goal
export function hitPattern({ kind, power = 0.5, heavy = false }) {
  if (kind === 'ko') return [[0, 40, 1, 0.8], [60, 40, 0.9, 0.8], [120, 420, 1, 0.3], [560, 240, 0.5, 0.1]];
  const p = Math.max(0, Math.min(1, power));
  return heavy ? [[0, 30, 1, 1], [30, Math.round(120 + 100 * p), 1, 0.3]] : [[0, 30, 0.9, 0.9], [30, Math.round(50 + 80 * p), 0.7, 0.3]];
}
