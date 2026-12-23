// The players' moves without a picture: feet stay on the ground, the foot is at the ball when it is kicked, nothing is ever NaN
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMan, move, MOVES } from '../games/football/moves.js';
import { MV } from '../games/football/tune.js';
import { createSim } from '../games/football/sim.js';

const DT = 1 / 60, ROW = 288, bones = new Float32Array(ROW * 22), ctx = (more = {}) => ({ ball: [0, 0.11, 30], owner: false, keeper: false, tall: 1, ready: 0, joy: 0, time: 0, sign: '', ...more });

test('running at any speed: a standing foot does not slide', () => {
  for (const v of [1.2, 2, 3, 4.5, 6, 7.5, 9]) {
    const m = createMan(3); let worst = 0, stood = 0, steps = 0, was = [true, true];
    for (let i = 0; i < 400; i++) {
      const before = m.feet.map(f => [f.x, f.z, f.up]); move(m, [i * v * DT, 0, 0, 0, 0, v, 0], ctx(), DT, bones, 0);
      if (i < 90) continue;
      m.feet.forEach((f, k) => { if (!f.up && !before[k][2]) { worst = Math.max(worst, Math.hypot(f.x - before[k][0], f.z - before[k][1])); stood++; } if (f.up && !was[k]) steps++; was[k] = f.up; });
    }
    assert.ok(stood > 60, `${v} m/s: feet touch the ground`); assert.ok(steps >= 6, `${v} m/s: ${steps} steps`);
    assert.ok(worst < 0.012, `${v} m/s: ${(worst * 100).toFixed(1)} cm in one picture`);
  }
});

test('kicks: the foot is at the ball at the moment of the kick, with either foot', () => {
  for (const name of ['shot', 'pass', 'finesse', 'cross', 'chip']) for (const side of [-0.18, 0, 0.18]) for (const v of [0, 5]) {
    const m = createMan(4), from = MOVES[name].from; let near = 9;
    for (let i = -90; i <= 1; i++) {
      const x = i * v * DT, ball = [i < -12 ? x + 0.8 : 0.62 + Math.min(0, i) * v * DT * 0.9, 0.11, side];
      move(m, [x, 0, 0, i >= from ? MV.indexOf(name) : 0, i >= from ? i : 0, v, 0], ctx({ ball, owner: true }), DT, bones, 0);
      if (Math.abs(i) <= 1) { const f = m.feet[m.leg]; near = Math.min(near, Math.hypot(f.x - ball[0], f.z - ball[2])); }
    }
    assert.ok(near < 0.26, `${name}, ball ${side}, ${v} m/s: ${near.toFixed(2)} m away`);
  }
});

test('a whole match gives only finite bones', () => {
  const sim = createSim({ lang: 'en', seed: 5, players: ['a', 'b'].map(id => ({ id, name: id, color: '#fff', ch: 'anar', cpu: true })) }), men = Array.from({ length: 22 }, (_, i) => createMan(i)), used = new Set();
  for (let i = 0; i < 9000; i++) {
    sim.step(DT, {}); const s = sim.snapshot();
    s.a.forEach((r, k) => { used.add(MV[Math.abs(r[3])]); move(men[k], r, ctx({ ball: s.b, owner: s.b[4] === k, keeper: k % 11 === 0, time: i * DT, ready: 0.5 }), DT, bones, k * ROW); });
    if (i % 10 === 0) for (let j = 0; j < ROW * 22; j++) assert.ok(Number.isFinite(bones[j]), 'step ' + i);
  }
  for (const name of used) assert.ok(['run', 'off', 'joy', 'sad'].includes(name) || MOVES[name], name + ' has a move');
});
