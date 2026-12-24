// frost: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/frost.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, CHARS, PROJ } from '../../games/duel/sim.js';
import { N, F, B, D, DB, btn, run, P1, P2, K1, K2, ICE, SLIDE, GUARD, LOW, repeatShot, iceFight, lost, DMG, near, fight, grabRun } from './kit.mjs';

test('ice fighter: dash, meter, motion specials', () => {
  const sim = iceFight(3);
  run(sim, [[F, 2], [N, 2], [F, 2]]);
  assert.equal(sim.snapshot().p[0].st, 'dashF');
  assert.equal(sim.snapshot().p[0].m, 0);
  assert.deepEqual(run(iceFight(3), [[D, 4], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 50]]), ['spire']);
});

test('ice fighter: the combos and their damage', () => {
  const jumpIn = [[{ x: 0, y: -1, b: 0 }, 3], [N, 30], [K2, 2], [N, 18]];
  const BF = (b) => btn(B, b), FF = (b) => btn(F, b);
  const combos = [
    [0.85, [[P1, 2], [N, 7], [P2, 2], [N, 16], [K2, 2], [N, 40]], ['jab', 'straight', 'round'], DMG.frost[0]],
    [0.85, [[P2, 2], [N, 13], [P1, 2], [N, 9], [P2, 2], [N, 40]], ['straight', 'jab', 'straight'], DMG.frost[1]],
    [0.85, [[K1, 2], [N, 12], [K1, 2], [N, 40]], ['fkick'], DMG.frost[2]],
    [0.85, [[BF(BTN.FP), 2], [N, 12], [K2, 2], [N, 16], [K1, 2], [N, 40]], ['chop', 'crescent', 'fkick'], DMG.frost[3]],
    [0.85, [[FF(BTN.BP), 2], [N, 18], [K2, 2], [N, 40]], ['avalanche', 'round'], DMG.frost[4]],
    [0.85, [[BF(BTN.FK), 2], [N, 11], [P2, 2], [N, 13], [P1, 2], [N, 40]], ['skate', 'straight', 'jab'], DMG.frost[5]],
    [1.1, [...jumpIn, [P1, 2], [N, 10], [P2, 2], [N, 40]], ['akick', 'jab', 'straight'], DMG.frost[6]],
    [1.1, [...ICE, [N, 50], [P2, 2], [N, 13], [P1, 2], [N, 40]], ['shot', 'straight', 'jab'], DMG.frost[7]],
  ];
  for (const [gap, steps, moves, dmg] of combos) {
    const sim = iceFight(gap);
    assert.deepEqual(run(sim, steps), moves);
    assert.equal(lost(sim), dmg, moves.join(' '));
  }
});

test('ice fighter: a blocked hit never continues into the combo', () => {
  const sim = iceFight(0.85);
  assert.deepEqual(run(sim, [[P1, 2], [N, 7], [P2, 2], [N, 10]], GUARD), ['jab']);
  assert.equal(lost(sim), 0);
});

test('ice shot: freezes for three quarters of a second, only one in the air, block and crouch beat it', () => {
  let sim = iceFight(3), frozen = 0, most = 0;
  for (let i = 0; i < 200; i++) {
    sim.step(1 / 60, { a: repeatShot(i%46) });
    const s = sim.snapshot();
    if (s.p[1].st === 'frozen') { frozen++; if (frozen === 1) assert.ok(s.p[1].fr > 38 && s.p[1].fr <= 46); }
    most = Math.max(most, s.pr.length);
    if (frozen && s.p[1].st !== 'frozen') break;
  }
  assert.equal(most, 1);
  assert.ok(frozen >= 10 && frozen <= 65, 'frozen ' + frozen);
  sim = iceFight(3); run(sim, [...ICE, [N, 50]], GUARD);
  assert.ok(lost(sim) === 0 && sim.snapshot().p[1].st !== 'frozen');
  sim = iceFight(3); run(sim, [...ICE, [N, 50]], D);
  assert.equal(lost(sim), 0);
});

test('ice shot: one freeze per combo', () => {
  const sim = iceFight(2.5);
  let times = 0, was = false;
  for (let i = 0; i < 170; i++) {
    sim.step(1 / 60, { a: repeatShot(i%46) });
    const now = sim.snapshot().p[1].st === 'frozen';
    if (now && !was) times++;
    was = now;
  }
  assert.equal(times, 1);
});

test('slide: a little over 2 m, low, knocks down; a blocked slide stops in front of the guard', () => {
  let sim = iceFight(4.5); const x0 = sim.snapshot().p[0].x;
  run(sim, [...SLIDE, [N, 70]]);
  const went = sim.snapshot().p[0].x - x0;
  assert.ok(went > 2 && went <= 2.6, 'went ' + went);
  sim = iceFight(2.4); run(sim, [...SLIDE, [N, 28]]);
  assert.equal(sim.snapshot().p[1].st, 'down'); assert.equal(lost(sim), CHARS.frost.moves.slide.dmg);
  sim = iceFight(2.4); run(sim, [...SLIDE, [N, 28]], GUARD);
  assert.equal(lost(sim), CHARS.frost.moves.slide.dmg, 'a standing guard does not stop it');
  sim = iceFight(2.4); run(sim, [...SLIDE, [N, 24]], LOW);
  const [a, b] = sim.snapshot().p;
  assert.equal(a.st, 'recoil'); assert.equal(lost(sim), 0); assert.ok(b.x - a.x > 0.8);
});

test('ice fighter: three icicles, the splitting floor is low and launches', () => {
  let sim = iceFight(3), most = 0, seen = 0;
  const shots = new Set();
  for (const [inp, n] of [[D, 3], [btn(B, BTN.BP), 2], [N, 60]]) for (let i = 0; i < n; i++) {
    sim.step(1 / 60, { a: inp });
    for (const p of sim.snapshot().pr) shots.add(p.k + p.a);
    most = Math.max(most, sim.snapshot().pr.length);
  }
  assert.ok(most >= 2 && lost(sim) > 5, `most ${most} lost ${lost(sim)}`);
  sim = iceFight(3); run(sim, [[D, 3], [btn(F, BTN.BK), 2], [N, 40]]);
  assert.equal(sim.snapshot().p[1].st === 'fly' || sim.snapshot().p[1].st === 'down', true);
  sim = iceFight(3); run(sim, [[D, 3], [btn(F, BTN.BK), 2], [N, 60]], LOW);
  assert.equal(lost(sim), 0, 'a low guard stops it');
});

test('ice fighter: jump is 4 frames of take-off, 2 m high, one attack per jump', () => {
  const sim = iceFight(3); let top = 0, air = 0;
  sim.step(1 / 60, { a: { x: 0, y: -1, b: 0 } });
  assert.equal(sim.snapshot().p[0].st, 'prejump');
  const moves = [];
  for (let i = 0; i < 70; i++) {
    sim.step(1 / 60, { a: i % 6 < 2 && i < 34 ? K2 : N });
    const p = sim.snapshot().p[0]; top = Math.max(top, p.y); if (p.y > 0) air++;
    if (p.st === 'atk' && moves[moves.length - 1] !== p.mv) moves.push(p.mv);
  }
  assert.ok(top > 1.85 && top < 2.15, 'top ' + top); assert.ok(air > 42 && air < 50, 'air ' + air);
  assert.equal(moves[0], 'akick');
});

test('ice fighter: the counter breaks the sheet of ice into the face of the attacker', () => {
  const sim = near(fight('frost', 'arash'), 0.85), moves = new Set();
  for (let i = 0; i < 70; i++) { sim.step(1 / 60, { a: i >= 3 && i < 9 ? GUARD : N, b: i < 2 ? P1 : N }); const p = sim.snapshot().p[0]; if (p.st === 'atk') moves.add(p.mv); }
  assert.deepEqual([...moves], ['riposte']); assert.equal(lost(sim), CHARS.frost.moves.riposte.dmg); assert.equal(sim.snapshot().p[0].hp, 100);
});

test('ice fighter: he is the only one who freezes, and only with the shard', () => {
  assert.deepEqual(Object.keys(PROJ).filter((k) => PROJ[k].freeze), ['shard']);
  assert.ok(PROJ.shard.speed * PROJ.shard.life / 60 >= 9.4, 'it crosses the arena');
});

test('ice fighter: the grab goes round, lifts and throws forward, from both sides and at the wall', () => {
  for (const o of [{}, { index: 1 }, { wall: 1 }, { wall: -1 }]) {
    const { end, shots } = grabRun('frost', 'arash', o), me = o.index || 0, [p, v] = [end.p[me], end.p[1 - me]];
    assert.ok(shots.length >= 84, 'long enough to be a scene'); assert.ok(v.hp < 100 - 9 && v.hp > 100 - 17, 'took ' + (100 - v.hp));
    assert.ok(Math.abs(p.x - v.x) > 0.9, 'he lies away from him'); assert.ok((v.x - p.x) * p.f > 0, 'and he looks at him');
  }
});
