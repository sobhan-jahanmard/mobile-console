// منطق مبارزه: رشته‌ها، حرکت‌های ویژه، دَش و جدا موندن بدن‌ها
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, BTN } from '../web/games/duel/sim.js';

const N = { x: 0, y: 0, b: 0 };
const F = { x: 1, y: 0, b: 0 }, B = { x: -1, y: 0, b: 0 }, D = { x: 0, y: 1, b: 0 };
const DF = { x: 0.8, y: 0.8, b: 0 }, DB = { x: -0.8, y: 0.8, b: 0 };
const btn = (dir, b) => ({ ...dir, b });

function fight(chA = 'ember', chB = 'frost') {
  const sim = createSim({ players: [{ id: 'a', ch: chA }, { id: 'b', ch: chB }] });
  for (let i = 0; i < 200 && sim.snapshot().ph !== 'fight'; i++) sim.step(1 / 60, {});
  return sim;
}
// هر قدم: [ورودی بازیکن a ، تعداد فریم]. حرکت‌های a ثبت می‌شن.
function run(sim, steps, bIn = N) {
  const moves = [];
  for (const [inp, n] of steps) for (let i = 0; i < n; i++) {
    sim.step(1 / 60, { a: inp, b: bIn });
    const p = sim.snapshot().p[0];
    if (p.st === 'atk' && moves[moves.length - 1] !== p.mv) moves.push(p.mv);
  }
  return moves;
}
const walkIn = (sim) => {
  for (let i = 0; i < 120; i++) {
    const [a, b] = sim.snapshot().p;
    if (Math.abs(a.x - b.x) < 0.8) break;
    sim.step(1 / 60, { a: F });
  }
  run(sim, [[N, 4]]);
};

test('1,1,2 string', () => {
  const sim = fight(); walkIn(sim);
  const m = run(sim, [[btn(N, BTN.FP), 2], [N, 10], [btn(N, BTN.FP), 2], [N, 10], [btn(N, BTN.BP), 2], [N, 40]]);
  assert.deepEqual(m, ['jab', 'jab2', 'hook']);
});

test('2,1,4 string ends in a knockdown', () => {
  const sim = fight(); walkIn(sim);
  const m = run(sim, [[btn(N, BTN.BP), 2], [N, 10], [btn(N, BTN.FP), 2], [N, 10], [btn(N, BTN.BK), 2], [N, 20]]);
  assert.deepEqual(m, ['cross', 'crossJab', 'spin']);
  assert.equal(sim.snapshot().p[1].st, 'fly');
});

test('back, forward + 1 = projectile', () => {
  const sim = fight();
  const m = run(sim, [[B, 4], [N, 1], [F, 3], [btn(F, BTN.FP), 2], [N, 30]]);
  assert.deepEqual(m, ['special']);
});

test('down, forward + 2 = rising flame, down + 2 alone = uppercut', () => {
  let sim = fight();
  assert.deepEqual(run(sim, [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.BP), 2], [N, 50]]), ['sig']);
  sim = fight();
  assert.deepEqual(run(sim, [[D, 6], [btn(D, BTN.BP), 2], [N, 50]]), ['upper']);
});

test('down, back + 3 = teleport behind the opponent', () => {
  const sim = fight();
  const x0 = sim.snapshot().p[0].x;
  const m = run(sim, [[D, 4], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 16]]);
  assert.deepEqual(m, ['tele']);
  const [a, b] = sim.snapshot().p;
  assert.ok(x0 < b.x && a.x > b.x, `ember should end up behind: a=${a.x} b=${b.x}`);
});

test('special cancels a string only when it connected', () => {
  const sim = fight(); walkIn(sim);
  const m = run(sim, [[btn(N, BTN.FP), 2], [B, 3], [N, 1], [F, 2], [btn(F, BTN.FP), 2], [N, 40]]);
  assert.deepEqual(m, ['jab', 'special']);
});

test('forward, forward = dash; R1 + L1 without meter does nothing', () => {
  const sim = fight();
  let seen = false;
  for (const [inp, n] of [[F, 2], [N, 2], [F, 2]]) for (let i = 0; i < n; i++) { sim.step(1 / 60, { a: inp }); if (sim.snapshot().p[0].st === 'dashF') seen = true; }
  assert.ok(seen);
  const s2 = fight();
  assert.deepEqual(run(s2, [[btn(N, BTN.L1 | BTN.R1), 3], [N, 20]]), []);
});

test('L1 throws, bodies never overlap while walking into each other', () => {
  const sim = fight();
  let minGap = 9;
  for (let i = 0; i < 120; i++) {
    sim.step(1 / 60, { a: F, b: B });
    const [a, b] = sim.snapshot().p;
    minGap = Math.min(minGap, Math.abs(a.x - b.x));
  }
  assert.ok(minGap > 0.6, 'gap ' + minGap);
  assert.deepEqual(run(sim, [[btn(N, BTN.L1), 2], [N, 10]]), ['throw']);
});

test('block button stops mid hits, crouch-block stops sweeps', () => {
  const sim = fight(); walkIn(sim);
  run(sim, [[btn(N, BTN.FK), 2], [N, 30]], btn(N, BTN.BLOCK));
  assert.equal(sim.snapshot().p[1].hp, 100);
  run(sim, [[btn(D, BTN.BK), 2], [D, 40]], btn(D, BTN.BLOCK));
  assert.equal(sim.snapshot().p[1].hp, 100);
});

test('walking into a knocked-down opponent does not pass through them', () => {
  const sim = fight(); walkIn(sim);
  run(sim, [[btn(N, BTN.BP), 2], [N, 10], [btn(N, BTN.FP), 2], [N, 10], [btn(N, BTN.BK), 2], [N, 10]]);
  let minGap = 9;
  for (let i = 0; i < 150; i++) {
    sim.step(1 / 60, { a: F });
    const [a, b] = sim.snapshot().p;
    minGap = Math.min(minGap, Math.abs(a.x - b.x));
  }
  assert.ok(minGap > 0.55, 'gap ' + minGap);
});
