// zahhak: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/zahhak.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, CHARS } from '../../games/duel/sim.js';
import { N, F, B, D, DF, DB, btn, fight, run, walkIn, UP, near, lost } from './kit.mjs';

test('zahhak: every string of the move list, and every special', () => {
  const S = (d, b) => btn(d, BTN[b]);
  const strings = [
    [[S(N, 'FP'), S(N, 'FP'), S(N, 'BP')], ['jab', 'jab2', 'hook']],
    [[S(N, 'FP'), S(N, 'BP'), S(N, 'BK')], ['jab', 'cross', 'bothfangs']],
    [[S(N, 'BP'), S(N, 'FP')], ['cross', 'crossEnd']],
    [[S(N, 'FK'), S(N, 'BK')], ['kick', 'round']],
    [[S(B, 'FP'), S(N, 'FP')], ['fang', 'fang2']],
    [[S(B, 'FP'), S(N, 'FP'), S(N, 'BK')], ['fang', 'fang2', 'bothfangs']],
    [[S(F, 'BP'), S(N, 'BP')], ['verdict', 'verdictEnd']],
    [[S(F, 'FK'), S(N, 'BK')], ['stepkick', 'stepEnd']],
    [[S(B, 'FK'), S(N, 'FP')], ['shin', 'crossEnd']],
  ];
  assert.equal(strings.length, CHARS.zahhak.routes.length);
  for (const [presses, want] of strings) {
    const sim = near(fight('zahhak'), 0.85);
    assert.deepEqual(run(sim, presses.flatMap((p) => [[p, 2], [N, p.x > 0 && p.b === BTN.BP || p.x < 0 && p.b === BTN.FP ? 20 : 13]]).concat([[N, 34]])), want);
  }
  const specials = [[[D, DF, F], 'FP', 'strike'], [[B, N, F], 'FP', 'charge'], [[D, DF, F], 'BP', 'fountain'], [[D, DF, F], 'FK', 'crawl'], [[B, N, F], 'BP', 'crescent'], [[D, DB, B], 'BP', 'wrath']];
  for (const [[p, q, r], b, want] of specials) assert.deepEqual(run(fight('zahhak'), [[p, 4], [q, 2], [r, 2], [btn(r, BTN[b]), 2], [N, 90]]), [want]);
  assert.deepEqual(run(fight('zahhak'), [[UP, 2], [N, 10], [D, 3], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 50]]), ['plunge']);
});

test('zahhak: a serpent bites where no fist reaches, and the crawling light must be guarded low', () => {
  const at = (x, keys, other) => { const sim = near(fight('zahhak'), x); run(sim, [...keys, [N, 60]], other); return sim; };
  const spear = [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.FP), 2]], crawl = [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.FK), 2]];
  assert.ok(lost(at(2.4, spear)) > 2, 'spear from 2.4 m');
  assert.equal(lost(at(3.6, spear)), 0, 'spear out of reach');
  assert.ok(lost(at(2.5, crawl, btn(N, BTN.BLOCK))) > 3, 'standing guard');
  assert.ok(lost(at(2.5, crawl, btn(D, BTN.BLOCK))) < 2, 'low guard');
});

test('zahhak: the serpents tighten twice and strike down once, 14 in all', () => {
  const sim = fight('zahhak'); walkIn(sim);
  run(sim, [[btn(N, BTN.THROW), 2]]);
  const seen = [];
  for (let i = 0; i < 190; i++) { sim.step(1 / 60, {}); const [a, d] = sim.snapshot().p; if (a.st === 'throwing' && seen.at(-1)?.[1] !== d.hp) seen.push([a.t, d.hp]); }
  assert.deepEqual(seen.map(([, hp]) => hp), [100, 97, 93, 86], JSON.stringify(seen));
});
