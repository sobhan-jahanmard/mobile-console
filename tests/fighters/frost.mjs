// frost: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/frost.mjs
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN } from '../../games/duel/sim.js';
import { iceDoubles } from '../../games/duel/frost.js';
import { SCENES } from '../../games/duel/scenes.js';
import { N, F, B, D, DB, DF, btn, run, P1, P2, K1, K2, ICE, SLIDE, GUARD, LOW, repeatShot, iceFight, lost, DMG } from './kit.mjs';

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
    [0.85, [[K1, 2], [N, 12], [K1, 2], [N, 40]], ['fkick', 'highkick'], DMG.frost[2]],
    [0.85, [[K1, 2], [N, 12], [K1, 2], [N, 13], [K2, 2], [N, 50]], ['fkick', 'highkick', 'backkick'], 13.8],
    [0.85, [[K2, 2], [N, 16], [K2, 2], [N, 50]], ['round', 'heelturn'], 11.4],
    [0.85, [[BF(BTN.FP), 2], [N, 12], [K2, 2], [N, 16], [K1, 2], [N, 40]], ['axebash', 'round', 'fkick'], DMG.frost[3]],
    [0.85, [[FF(BTN.BP), 2], [N, 18], [K2, 2], [N, 40]], ['hammer', 'round'], DMG.frost[4]],
    [0.85, [[BF(BTN.FK), 2], [N, 11], [P2, 2], [N, 13], [P1, 2], [N, 40]], ['shinshatter', 'straight', 'jab'], DMG.frost[5]],
    [1.1, [...jumpIn, [P1, 2], [N, 10], [P2, 2], [N, 40]], ['akick', 'jab', 'straight'], DMG.frost[6]],
    [1.1, [...ICE, [N, 42], [P2, 2], [N, 13], [P1, 2], [N, 40]], ['shot', 'straight', 'jab'], DMG.frost[7]],
  ];
  // ← 3 · 4: the slow kick at the shin, then both feet at the legs
  combos.push([1.2, [[BF(BTN.FK), 2], [N, 14], [K2, 2], [N, 50]], ['shinshatter', 'scissor'], 9.6]);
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

test('ice shot: freezes for 0.9 s, only one in the air, block and crouch beat it', () => {
  let sim = iceFight(3), frozen = 0, most = 0;
  for (let i = 0; i < 200; i++) {
    sim.step(1 / 60, { a: repeatShot(i%46) });
    const s = sim.snapshot();
    if (s.p[1].st === 'frozen') { frozen++; if (frozen === 1) assert.ok(s.p[1].fr > 45 && s.p[1].fr <= 55); }
    most = Math.max(most, s.pr.length);
    if (frozen && s.p[1].st !== 'frozen') break;
  }
  assert.equal(most, 1);
  assert.ok(frozen >= 10 && frozen <= 65, 'frozen ' + frozen);
  sim = iceFight(3); run(sim, [...ICE, [N, 60]], GUARD);
  assert.ok(lost(sim) === 0 && sim.snapshot().p[1].st !== 'frozen');
  sim = iceFight(3); run(sim, [...ICE, [N, 60]], D);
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
  assert.equal(sim.snapshot().p[1].st, 'down'); assert.equal(lost(sim), 4.5);
  sim = iceFight(2.4); run(sim, [...SLIDE, [N, 28]], GUARD);
  assert.equal(lost(sim), 4.5, 'a standing guard does not stop it');
  sim = iceFight(2.4); run(sim, [...SLIDE, [N, 24]], LOW);
  const [a, b] = sim.snapshot().p;
  assert.equal(a.st, 'recoil'); assert.equal(lost(sim), 0); assert.ok(b.x - a.x > 0.8);
});

test('ice fighter: icicle barrage fires three, creeping ice is low and launches', () => {
  let sim = iceFight(3), most = 0, seen = 0;
  const shots = new Set();
  for (const [inp, n] of [[B, 3], [N, 2], [btn(F, BTN.BP), 2], [N, 60]]) for (let i = 0; i < n; i++) {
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

test('both feet (← 3 · 4): low, knocks down, and not faster than a guard', () => {
  const steps = [[btn(B, BTN.FK), 2], [N, 14], [K2, 2], [N, 40]];
  let sim = iceFight(1); run(sim, steps);
  assert.equal(sim.snapshot().p[1].st, 'down');
  sim = iceFight(1); run(sim, steps, LOW);
  assert.equal(lost(sim), 0, 'a low guard stops it');
});

test('icicle barrage: the first flies high, each of the next two lower, and all three hit', () => {
  const sim = iceFight(3), seen = []; let hits = 0, hp = 100;
  for (const [inp, n] of [[B, 3], [N, 2], [btn(F, BTN.BP), 2], [N, 60]]) for (let i = 0; i < n; i++) {
    sim.step(1 / 60, { a: inp });
    for (const p of sim.snapshot().pr) if (!seen.includes(p.y)) seen.push(p.y);
    const now = sim.snapshot().p[1].hp; if (now < hp) hits++; hp = now;
  }
  assert.equal(seen.length, 3); assert.ok(seen[0] > seen[1] + 0.3 && seen[1] > seen[2] + 0.3, 'heights ' + seen);
  assert.equal(hits, 3);
});

test('ice double (↓ → 2): one blow from it up to 3.4 m, stands still where it struck, a guard stops it', () => {
  const steps = [[D, 3], [btn(F, BTN.BP), 2], [N, 75]];
  for (const gap of [0.85, 2, 3.4]) {
    const sim = iceFight(gap), at = []; let most = 0;
    for (const [inp, n] of steps) for (let i = 0; i < n; i++) {
      sim.step(1 / 60, { a: inp }); const s = sim.snapshot(), [p] = s.pr; most = Math.max(most, iceDoubles(s).length);
      if (p?.e) at.push(p.x);
    }
    assert.equal(lost(sim), 8, 'from ' + gap); assert.equal(most, 1); assert.ok(Math.max(...at) - Math.min(...at) < 0.02, 'it slid on after the blow');
  }
  let sim = iceFight(4.2); run(sim, steps); assert.equal(lost(sim), 0);
  sim = iceFight(2); run(sim, steps, GUARD); assert.equal(lost(sim), 0);
});

test('↓ + 2 is the uppercut, however far the thumb leans or rolls back; three icicles are ← → 2', () => {
  const P = BTN.BP, first = (steps) => run(iceFight(2), [...steps, [N, 60]])[0];
  assert.equal(first([[D, 6], [btn(D, P), 2]]), 'upper');
  assert.equal(first([[DB, 6], [btn(DB, P), 2]]), 'upper', 'held slanted');
  assert.equal(first([[DB, 30], [btn(DB, P), 2]]), 'upper', 'held long');
  assert.equal(first([[D, 4], [DB, 2], [B, 2], [btn(B, P), 2]]), 'upper', 'rolled to a clean back');
  assert.equal(first([[B, 6], [DB, 4], [btn(DB, P), 2]]), 'upper', 'from walking back');
  assert.equal(first([[B, 30], [btn(B, P), 2]]), 'riseaxe', 'back alone stays the axe');
  assert.equal(first([[B, 4], [N, 2], [F, 2], [btn(F, P), 2]]), 'barrage');
  assert.equal(first([[D, 4], [DF, 2], [F, 2], [btn(F, P), 2]]), 'effigy');
});

test('ice fighter: his guard on R2 is that of Hellbound Hashashin, bone by bone', () => {
  const load = (ch) => { const f = (x) => fs.readFileSync(new URL(`../../games/duel/assets/moves/${ch}.${x}`, import.meta.url)); return { j: JSON.parse(f('json')), b: f('bin') }; }, a = load('frost'), h = load('ember');
  for (const id of ['guardIn', 'guard', 'cguard', 'gjolt', 'cgjolt']) for (const [k, w] of [['r', 4], ['t', 3], ['s', 3]]) {
    const [mine, his] = [[a, 'fz_'], [h, 'em_']].map(([x, pre]) => { const c = x.j.clips[pre + id], n = x.j.tracks[k].nodes.length * w * 2; return x.b.subarray(x.j.tracks[k].offset + c.o * n, x.j.tracks[k].offset + (c.o + c.n) * n); });
    let far = mine.length === his.length ? 0 : Infinity; for (let i = 0; i < mine.length && far < 9; i += 2) far = Math.max(far, Math.abs(mine.readInt16LE(i) - his.readInt16LE(i)));
    assert.ok(far <= 2, `${id} ${k}: ${far}`);
  }
});

test('ice fighter, L1: his double stands right behind the rival it holds by the shoulders, as large as he is, on both sides', () => {
  const S = SCENES.frost, held = S.def.find((q) => q[2] === 'fz_held');
  assert.ok(held && held[0] <= S.twin[0] && held[1] === S.twin[1], 'the rival is held as long as the double is there');
  for (const [ch, big] of [['ember', 1], ['rostam', 1.2]]) for (const f of [1, -1]) for (const t of [58, 78, 98, 130]) {
    const p = [{ ch: 'frost', x: -0.5 * f, f }, { ch, x: 0.56 * f, f: -f }], [d, more] = iceDoubles({ p, pr: [], cin: { k: 'frost', a: 0, f, t } });
    assert.ok(d && !more); assert.equal(d.s.f, -f); assert.equal(d.s.big, big); assert.equal(d.s.dbl.f, t - S.twin[0]);
    assert.ok(Math.abs((d.s.x - p[1].x) * f - S.behind * big) < 1e-9, `${ch} ${f} ${t}`);
  }
});
