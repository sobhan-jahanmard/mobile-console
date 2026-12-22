// Football's vibration. Same form as controllers/duel/haptics.js: [start ms, length ms, strength, sharpness]
export const PRESS = {
  bottom: [[0, 12, 0.5, 0.9]],                      // pass: a tick
  top: [[0, 12, 0.5, 0.9], [62, 12, 0.6, 0.9]],     // through ball: two ticks
  left: [[0, 26, 0.5, 0.2]],                        // lob: soft and low
  right: [[0, 30, 0.75, 0.3]],                      // shot: a thump
  hub: [[0, 10, 0.35, 0.4]],
  l1: [[0, 12, 0.5, 0.6], [62, 12, 0.6, 0.6], [124, 12, 0.7, 0.6]],
  r1: [[0, 45, 0.45, 0.5]],
};
export const pressPattern = list => PRESS[list[list.length - 1]];

// The ball was won off this player, or the other team scored
export function hitPattern({ power = 0.5, heavy = false }) {
  const p = Math.max(0, Math.min(1, power));
  return heavy ? [[0, 30, 1, 1], [30, Math.round(120 + 100 * p), 1, 0.3]] : [[0, 30, 0.9, 0.9], [30, Math.round(50 + 80 * p), 0.7, 0.3]];
}
