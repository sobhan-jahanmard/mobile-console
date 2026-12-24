// shadow: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/shadow.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, CHARS, moveData } from '../../games/duel/sim.js';
import { N, F, B, D, btn, fight, near, run, P1, P2, UP, GUARD, lost, ORB, darkFight } from './kit.mjs';
import { doubles } from '../../games/duel/shadow.js';

test('portal (down, up) drops the opponent through the floor, reappears overhead, then lands once', () => {
  const sim = fight('shadow');
  assert.deepEqual(run(sim, [[D,3],[UP,2]]), ['portal']);
  const heights = [];
  for (let i=0; i<80; i++) { sim.step(1/60,{}); heights.push(sim.snapshot().p[1].y); }
  assert.ok(Math.min(...heights)<-1 && Math.max(...heights)>2.9);
  assert.equal(sim.snapshot().p[1].st, 'down');
  assert.equal(lost(sim),6);
  // بالا تنها هنوز پرشه
  assert.deepEqual(run(fight('shadow'), [[UP, 3], [N, 50]]), []);
});

test('wailing spirit: crosses the arena at the height of the head, one in the air, a guard and ducking stop it', () => {
  let sim = darkFight(3), most = 0;
  for (let i = 0; i < 160; i++) { sim.step(1 / 60, { a: i % 80 < 2 ? B : i % 80 < 4 ? btn(F, BTN.FP) : N }); most = Math.max(most, sim.snapshot().pr.length); }
  assert.equal(most, 1);
  sim = darkFight(3); run(sim, [...ORB, [N, 90]]); assert.equal(lost(sim), 3.5);
  sim = darkFight(3); run(sim, [...ORB, [N, 90]], GUARD); assert.ok(lost(sim) < 1.5, 'the guard takes it');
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
  assert.deepEqual(run(sim, [[btn(F, BTN.BP), 2], [N, 17], [P2, 2], [N, 12], [P1, 2], [N, 14], [P2, 2], [N, 40]]), ['turnchop', 'straight', 'jab2', 'straight']);
  sim = darkFight(3); run(sim, [[B, 3], [btn(F, BTN.BP), 2], [N, 60]]);
  assert.equal(lost(sim), 4);
  sim = darkFight(3); run(sim, [[B, 3], [btn(F, BTN.FK), 2], [N, 60]], GUARD);
  assert.equal(lost(sim), 6, 'a standing guard does not stop the low clone');
  sim = darkFight(2.2);
  assert.deepEqual(run(sim, [[UP, 2], [N, 8], [D, 3], [btn(B, BTN.BK), 2], [N, 60]]), ['dive']);
  assert.ok(lost(sim) > 0);
});

test('shadow, counter: the blow goes through him, he stands behind the attacker and tears him down', () => {
  const sim = near(fight('ember', 'shadow'), 0.9), jab = moveData('ember', 'jab').s, side = Math.sign(sim.snapshot().p[1].x - sim.snapshot().p[0].x);
  let behind = false;
  for (let i = 0; i < 90; i++) {
    sim.step(1 / 60, { a: i >= 30 && i < 32 ? P1 : N, b: i >= 27 + jab && i < 36 + jab ? GUARD : N });
    const [a, b] = sim.snapshot().p; if (b.st === 'atk' && b.mv === 'riposte' && Math.sign(b.x - a.x) === -side) behind = true;
  }
  const [a, b] = sim.snapshot().p;
  assert.ok(behind, 'never behind him'); assert.ok(a.hp < 95 && b.hp === 100, `${a.hp} ${b.hp}`);
});

test('shadow: his shadows run on their own legs: the clip of the run, at the speed they move, and one on each side in the finisher', () => {
  const sim = darkFight(4); run(sim, [[B, 3], [btn(F, BTN.BP), 2]]);
  const seen = [];
  for (let i = 0; i < 60; i++) { sim.step(1 / 60, {}); const s = sim.snapshot(), d = doubles(s); if (s.pr.length) { assert.equal(d.length, 1); seen.push(d[0].s.dbl); } }
  const legs = seen.filter((c) => c.id === 'sd_run');
  assert.ok(legs.length > 12, 'hardly runs: ' + legs.length); assert.ok(new Set(legs.map((c) => Math.round(c.f))).size > 8, 'the legs stand still');
  const fin = structuredClone(sim.snapshot()); fin.pr = []; Object.assign(fin.p[0], { st: 'atk', mv: 'ult', mf: 20, t: 20 });
  const pair = doubles(fin); assert.equal(pair.length, 2); assert.ok(pair[0].z * pair[1].z < 0, 'one on each side');
  assert.equal(CHARS.shadow.grab.hide.length, 2);
});
