// Every number a designer wants to change, in one place. Times are steps, 60 a second.
export { powerAt } from '../../controllers/football/gestures.js';
export const HALF = 180;                        // seconds of play in one half, shown as 45 minutes
export const ADDED = 12;                        // most seconds of added time in a half
export const RESTART = 360;                     // a restart nobody takes is taken after this long

// What a body is doing. The number in a snapshot is the place in this list, negative when the move is mirrored.
export const MV = ['run', 'pass', 'shot', 'finesse', 'chip', 'cross', 'header', 'volley', 'throwin', 'bowl', 'punt', 'roll', 'fake', 'dragback', 'feint', 'stepover',
  'heel', 'roulette', 'elastico', 'rainbow', 'spin', 'stand', 'slide', 'shoulder', 'fooled', 'stumble', 'down', 'dive', 'divelow', 'divehigh', 'catch', 'hold', 'joy', 'sad',
  'wall', 'off', 'chest', 'block', 'keep', 'aim'];
export const MOVE = Object.fromEntries(MV.map((m, i) => [m, i]));

// Kicks. hit: the step the foot meets the ball. len: free again. mv: the move that is played. up: leaves the ground.
// A second tap changes the kick while the leg swings; `more` is how much longer the swing then waits for a third one.
export const KICK = {
  pass: { hit: 6, len: 18, mv: 'pass' },
  through: { hit: 11, len: 24, mv: 'pass' },
  lofted: { hit: 11, len: 26, mv: 'chip', up: true },
  cross: { hit: 12, len: 30, mv: 'cross', up: true },
  highcross: { hit: 12, len: 30, mv: 'cross', up: true },
  lowcross: { hit: 12, len: 28, mv: 'cross' },
  shot: { hit: 12, len: 32, mv: 'shot' },
  low: { hit: 12, len: 32, mv: 'shot', more: 12 },
  finesse: { hit: 12, len: 34, mv: 'finesse' },
  chip: { hit: 10, len: 26, mv: 'chip', up: true },
  clear: { hit: 8, len: 28, mv: 'shot', up: true },
  poke: { hit: 5, len: 20, mv: 'pass' },
  headpass: { hit: 5, len: 24, mv: 'header' },
  head: { hit: 5, len: 26, mv: 'header' },
  throwin: { hit: 12, len: 26, mv: 'throwin' },
  bowl: { hit: 12, len: 28, mv: 'bowl' },
  punt: { hit: 16, len: 36, mv: 'punt', up: true },
};

// Skills. len: how long, stars: who can, cost: stamina, sell: how often it fools a defender in front, turn: where he goes on,
// fast: burst afterwards, ball: the ball on its way, [step, forward, to the side] in metres from the player.
// Moves that can grow into another one share their first ten steps with it: dragback -> rainbow, roll -> elastico, roulette -> spin.
export const SKILL = {
  roll: { len: 18, stars: 1, cost: 0.015, sell: 0.3, slide: 1.5, ball: [[0, 0.45, 0], [9, 0.4, 0.75], [18, 0.5, 0.15]] },
  fake: { len: 20, stars: 1, cost: 0.012, sell: 0.42, fast: 1.06, ball: [[0, 0.5, 0], [12, 0.42, 0], [20, 0.55, 0.1]] },
  dragback: { len: 24, stars: 2, cost: 0.018, sell: 0.38, turn: Math.PI, ball: [[0, 0.5, 0], [10, 0.05, 0.25], [24, -0.55, 0]] },
  feint: { len: 20, stars: 2, cost: 0.018, sell: 0.46, turn: 0.75, fast: 1.1, ball: [[0, 0.5, 0], [9, 0.5, -0.12], [20, 0.55, 0.45]] },
  stepover: { len: 26, stars: 2, cost: 0.018, sell: 0.48, fast: 1.08, ball: [[0, 0.5, 0], [26, 0.62, 0.1]] },
  heel: { len: 20, stars: 3, cost: 0.022, sell: 0.52, fast: 1.2, ball: [[0, 0.5, 0], [7, 0.1, 0.1], [13, 0.55, 0], [20, 0.95, 0]] },
  roulette: { len: 32, stars: 3, cost: 0.028, sell: 0.6, whirl: 1, fast: 1.12, ball: [[0, 0.45, 0], [10, 0.32, 0.12], [20, 0.4, -0.15], [32, 0.65, 0]] },
  elastico: { len: 24, stars: 4, cost: 0.028, sell: 0.7, turn: 0.8, fast: 1.16, ball: [[0, 0.45, 0], [9, 0.4, 0.75], [15, 0.45, -0.35], [24, 0.6, -0.4]] },
  rainbow: { len: 34, stars: 4, cost: 0.035, sell: 0.75, over: true, fast: 1.1, ball: [[0, 0.5, 0], [10, 0.05, 0.25]] },
  spin: { len: 38, stars: 5, cost: 0.035, sell: 0.74, whirl: 2, fast: 1.18, ball: [[0, 0.45, 0], [10, 0.32, 0.12], [24, 0.35, -0.15], [38, 0.7, 0]] },
};
export const GROWS = { dragback: ['rainbow'], roll: ['elastico'], roulette: ['spin'], heel: ['roulette', 'spin'], stepover: ['roulette', 'spin'], feint: ['roulette', 'spin'], fake: ['roulette', 'spin'] };
export const SIMPLER = { spin: 'roulette', rainbow: 'dragback', elastico: 'roll', roulette: 'stepover', heel: 'stepover', stepover: 'roll', feint: 'roll', dragback: 'roll' };
export const GROW = 10, KEEP_BUTTON = 12, SKILL_REST = 14;

// Tackles. from/to: the steps in which the leg can win the ball, reach: metres in front
export const TACKLE = {
  stand: { len: 26, from: 4, to: 12, reach: 1.55, speed: 4.6 },
  slide: { len: 60, from: 4, to: 24, reach: 1.75, speed: 8.4 },
  shoulder: { len: 22, from: 3, to: 10, reach: 1.15, speed: 5.4 },
};
export const PRESS = 90;                        // a tap on press or keeper rush, in steps
export const LEN = { fooled: 28, stumble: 26, down: 78, dive: 62, divelow: 60, divehigh: 66, catch: 30, block: 26, chest: 16, joy: 1e9, sad: 1e9 };

export const SPEED = {
  walk: 1.7, jog: 5.3, top: [7.1, 2.0], ball: 0.93, back: 0.72,   // top: slowest + rating x this; ball: with the ball
  accel: [7.5, 5.5], brake: 17, turn: 11,
};
export const STAMINA = { sprint: 0.021, jog: 0.0025, rest: 0.012, half: 0.35 };   // a second
