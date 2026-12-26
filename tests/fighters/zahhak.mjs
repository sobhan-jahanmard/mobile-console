// zahhak: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/zahhak.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, CHARS } from '../../games/duel/sim.js';
import { N, F, B, D, DF, DB, btn, fight, run, walkIn, UP, near, lost, grabRun } from './kit.mjs';

test('zahhak: every string of the move list, and every special', () => {
  const S = (d, b) => btn(d, BTN[b]);
  const strings = [
    [[S(N, 'FP'), S(N, 'FP'), S(N, 'BP'), S(N, 'BP')], ['jab', 'jab2', 'hook', 'lift']],
    [[S(N, 'FP'), S(N, 'FP'), S(N, 'BK')], ['jab', 'jab2', 'round']],
    [[S(N, 'FP'), S(N, 'BP'), S(N, 'BK')], ['jab', 'cross', 'bothfangs']],
    [[S(N, 'BP'), S(N, 'FP')], ['cross', 'crossEnd']],
    [[S(N, 'BP'), S(N, 'BP'), S(N, 'BP')], ['cross', 'cross2', 'slam']],
    [[S(N, 'FK'), S(N, 'BK'), S(N, 'BK')], ['kick', 'round']],
    [[S(N, 'BK'), S(N, 'BK')], ['round', 'scissor']],
    [[S(N, 'FK'), S(N, 'FK'), S(N, 'BK')], ['kick', 'kick2', 'kickEnd']],
    [[S(B, 'FP'), S(N, 'FP'), S(N, 'BK')], ['fang', 'fang2', 'bothfangs']],
    [[S(B, 'FP'), S(N, 'FP'), S(N, 'BP')], ['fang', 'fang2', 'coil']],
    [[S(F, 'BP'), S(N, 'BP')], ['verdict', 'verdictEnd']],
    [[S(F, 'BP'), S(N, 'BK')], ['verdict', 'stomp']],
    [[S(F, 'FK'), S(N, 'BK')], ['stepkick', 'stepEnd']],
    [[S(F, 'FK'), S(N, 'FK'), S(N, 'BK')], ['stepkick', 'kick2', 'kickEnd']],
    [[S(B, 'FK'), S(N, 'FP')], ['shin', 'crossEnd']],
    [[S(B, 'FK'), S(N, 'BP')], ['shin', 'lift']],
    [[S(D, 'FP'), S(D, 'FK'), S(D, 'BK')], ['cjab', 'lowkick', 'sweep']],
  ];
  assert.equal(strings.length, CHARS.zahhak.routes.length);
  for (const [presses, want] of strings) {
    const sim = near(fight('zahhak'), 0.85);
    assert.deepEqual(run(sim, presses.flatMap((p) => [[p, 2], [N, p.x > 0 && p.b === BTN.BP || p.x < 0 && p.b === BTN.FP ? 20 : 13]]).concat([[N, 34]])), want);
  }
  const specials = [[[D, DF, F], 'FP', 'loose'], [[D, DB, B], 'FP', 'strike'], [[B, N, F], 'FP', 'charge'], [[D, DF, F], 'BP', 'fountain'], [[D, DF, F], 'FK', 'crawl'], [[B, N, F], 'BP', 'crescent'], [[D, DB, B], 'BP', 'wrath']];
  for (const [[p, q, r], b, want] of specials) assert.deepEqual(run(fight('zahhak'), [[p, 4], [q, 2], [r, 2], [btn(r, BTN[b]), 2], [N, 90]]), [want]);
  assert.deepEqual(run(fight('zahhak'), [[UP, 2], [N, 10], [D, 3], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 50]]), ['plunge']);
});

test('zahhak: a serpent bites where no fist reaches, and the crawling light must be guarded low', () => {
  const at = (x, keys, other) => { const sim = near(fight('zahhak'), x); run(sim, [...keys, [N, 60]], other); return sim; };
  const spear = [[D, 4], [DB, 2], [B, 2], [btn(B, BTN.FP), 2]], crawl = [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.FK), 2]];
  assert.ok(lost(at(2.4, spear)) > 2, 'spear from 2.4 m');
  assert.equal(lost(at(3.6, spear)), 0, 'spear out of reach');
  assert.ok(lost(at(2.5, crawl, btn(N, BTN.BLOCK))) > 3, 'standing guard');
  assert.ok(lost(at(2.5, crawl, btn(D, BTN.BLOCK))) < 2, 'low guard');
});

test('zahhak: the grab strikes the floor with them five times and throws them over his head, 15.5 in all, with the rival on the other side', () => {
  for (const o of [{}, { index: 1 }, { wall: 1 }, { wall: -1 }]) {
    const { shots, end } = o.index ? grabRun('ember', 'zahhak', o) : grabRun('zahhak', 'ember', o), me = o.index || 0, hp = [];
    for (const s of shots) if (hp.at(-1) !== s.p[1 - me].hp) hp.push(s.p[1 - me].hp);
    assert.deepEqual(hp, [100, 99, 97, 95, 93, 91, 87.5, 84.5], JSON.stringify(o));
    const first = Math.sign(shots[0].p[1 - me].x - shots[0].p[me].x), last = Math.sign(end.p[1 - me].x - end.p[me].x);
    assert.equal(last, -first, 'he throws behind himself ' + JSON.stringify(o));
  }
});

test('zahhak: for the finisher he sits down where he is, and reaches only as far as his hand', () => {
  for (const [x, hits] of [[0.9, true], [2.8, true], [4.2, false]]) {
    const sim = near(fight('zahhak'), x); sim._debugMeter(0, 200); const from = sim.snapshot().p[0].x; let seen = false;
    for (let i = 0; i < 60 && !seen; i++) { sim.step(1 / 60, { a: i < 2 ? btn(N, BTN.POWER) : N }); const s = sim.snapshot(); if (s.cin) seen = true; else assert.ok(Math.abs(s.p[0].x - from) < 0.05, 'he does not run'); }
    assert.equal(seen, hits, 'from ' + x + ' m');
  }
});

test('zahhak: the third serpent crosses the arena, and the counter answers with the serpents', () => {
  const sim = near(fight('zahhak'), 6); run(sim, [[D, 3], [DF, 2], [F, 2], [btn(F, BTN.FP), 2], [N, 100]]);
  assert.ok(lost(sim) > 3, 'thrown serpent from 6 m');
  const duel = near(fight('zahhak', 'kaveh'), 0.95), seen = new Set(), hit = CHARS.kaveh.moves.jab.s;
  for (let i = 0; i < 70; i++) { duel.step(1 / 60, { b: i < 2 ? btn(N, BTN.FP) : N, a: i >= hit - 3 && i < hit + 3 ? btn(N, BTN.BLOCK) : N }); const p = duel.snapshot().p[0]; if (p.st === 'atk') seen.add(p.mv); }
  assert.deepEqual([...seen], ['riposte']); assert.ok(lost(duel) >= 8); assert.equal(duel.snapshot().p[0].hp, 100);
});
