// shadow: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/shadow.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN } from '../../games/duel/sim.js';
import { N, F, B, D, btn, fight, run, P1, P2, UP, GUARD, lost, ORB, darkFight } from './kit.mjs';

test('portal (down, up) drops the opponent through the floor, reappears overhead, then lands once', () => {
  const sim = fight('shadow');
  assert.deepEqual(run(sim, [[D,3],[UP,2]]), ['portal']);
  const heights = [];
  for (let i=0; i<80; i++) { sim.step(1/60,{}); heights.push(sim.snapshot().p[1].y); }
  assert.ok(Math.min(...heights)<-1 && Math.max(...heights)>2.9);
  assert.equal(sim.snapshot().p[1].st, 'down');
  assert.equal(lost(sim),7.5);
  // بالا تنها هنوز پرشه
  assert.deepEqual(run(fight('shadow'), [[UP, 3], [N, 50]]), []);
});

test('ghost orb: slow, one in the air, a guard does not stop it, ducking does', () => {
  let sim = darkFight(3), most = 0;
  for (let i = 0; i < 160; i++) { sim.step(1 / 60, { a: i % 80 < 2 ? B : i % 80 < 4 ? btn(F, BTN.FP) : N }); most = Math.max(most, sim.snapshot().pr.length); }
  assert.equal(most, 1);
  sim = darkFight(3); run(sim, [...ORB, [N, 90]]); assert.equal(lost(sim), 2);
  sim = darkFight(3); run(sim, [...ORB, [N, 90]], GUARD); assert.equal(lost(sim), 2, 'unblockable');
  sim = darkFight(3); run(sim, [...ORB, [N, 90]], D); assert.equal(lost(sim), 0, 'duck it');
});

test('shadow: twin shadows only inside a string; 1+3 alone is still a grab', () => {
  let sim = darkFight(0.85);
  assert.deepEqual(run(sim, [[btn(B, BTN.FP), 2], [N, 11], [btn(N, BTN.FP | BTN.FK), 2], [N, 14], [P2, 2], [N, 40]]), ['longpoke', 'twin', 'straight']);
  sim = darkFight(0.85);
  assert.deepEqual(run(sim, [[btn(N, BTN.FP | BTN.FK), 2], [N, 10]]), ['throw']);
  sim = darkFight(0.85);
  assert.deepEqual(run(sim, [[btn(B, BTN.FK), 2], [N, 11], [btn(N, BTN.FP | BTN.FK), 2], [N, 30]]), ['lowslice', 'twin']);
});

test('shadow: four-hit string, clone tackle, clone slide is low, air dive', () => {
  let sim = darkFight(0.85);
  assert.deepEqual(run(sim, [[btn(F, BTN.BP), 2], [N, 17], [P2, 2], [N, 12], [P1, 2], [N, 8], [P2, 2], [N, 40]]), ['turnchop', 'straight', 'jab', 'straight']);
  sim = darkFight(3); run(sim, [[B, 3], [btn(F, BTN.BP), 2], [N, 60]]);
  assert.equal(lost(sim), 5);
  sim = darkFight(3); run(sim, [[B, 3], [btn(F, BTN.FK), 2], [N, 60]], GUARD);
  assert.equal(lost(sim), 7, 'a standing guard does not stop the low clone');
  sim = darkFight(2.2);
  assert.deepEqual(run(sim, [[UP, 2], [N, 8], [D, 3], [btn(B, BTN.BK), 2], [N, 60]]), ['dive']);
  assert.ok(lost(sim) > 0);
});
