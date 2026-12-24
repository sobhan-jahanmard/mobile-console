// shadow: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/shadow.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, moveData } from '../../games/duel/sim.js';
import { N, F, B, D, btn, fight, near, run, P1, P2, UP, GUARD, lost, ORB, darkFight } from './kit.mjs';
import { doubles } from '../../games/duel/shadow.js';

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

test('ghost orb: crosses the arena, one in the air, a guard does not stop it, ducking does', () => {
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

// What the shadows do from the moment the move starts: clip, frame and place before the rival
const sent = (sim, key) => {
  const list = []; run(sim, [[B, 3], [btn(F, BTN[key]), 1]]);
  for (let i = 0; i < 110; i++) { const s = sim.snapshot(), d = doubles(s); if (d.length) list.push({ ...d[0].s.dbl, n: d.length, gap: (s.p[1].x - d[0].s.x) * d[0].s.f, hp: s.p[1].hp }); sim.step(1 / 60, {}); }
  return list;
};

test('shadow: the shadows he sends out run, near and far: out from behind him, on moving legs, and only before the rival comes the blow', () => {
  for (const [key, blow] of [['BP', 'sd_shadeRam'], ['FK', 'sd_shadeSlide']]) for (const d of [0.8, 1.6, 3]) {
    const all = sent(darkFight(d), key), legs = all.filter((c) => c.id === 'sd_run'), at = all.findIndex((c) => c.id === blow);
    assert.ok(legs.length >= 9, `${key} ${d}: hardly runs, ${legs.length}`);
    assert.ok(new Set(legs.map((c) => Math.round(c.f))).size >= 8, 'the legs stand still');
    assert.ok(legs[0].gap - legs.at(-1).gap > 0.9, `${key} ${d}: runs on the spot`);
    assert.ok(at > 0 && all.slice(at).every((c) => c.id === blow) && all[at].gap < 1.3, `${key} ${d}: one run, then one blow close to the rival`);
    assert.ok(all.every((c) => c.n === 1));
  }
});

test('shadow: the low one ends in a slide that goes on through the legs of the rival', () => {
  for (const d of [0.8, 1.6, 3]) {
    const slide = sent(darkFight(d), 'FK').filter((c) => c.id === 'sd_shadeSlide'), hit = slide.findIndex((c) => c.hp < 100);
    assert.ok(hit >= 0 && slide.length - hit >= 20, `${d}: gone after ${slide.length - hit}`);
    assert.ok(slide[hit].gap - slide.at(-1).gap > 1.2, `${d}: slides ${slide[hit].gap - slide.at(-1).gap}`);
  }
  // One that has hit does no more harm, and then it is gone
  const sim = darkFight(3); run(sim, [[B, 3], [btn(F, BTN.FK), 2], [N, 110]]); assert.equal(lost(sim), 7); assert.equal(sim.snapshot().pr.length, 0);
});

test('shadow: in the finisher a shadow runs on each side of him', () => {
  const fin = structuredClone(darkFight(2).snapshot()); Object.assign(fin.p[0], { st: 'atk', mv: 'ult', mf: 20, t: 20 });
  const pair = doubles(fin); assert.equal(pair.length, 2); assert.ok(pair[0].z * pair[1].z < 0, 'one on each side');
  fin.cin = { a: 0, t: 5, len: 200, k: 'shadow', x: 0, f: 1 }; assert.equal(doubles(fin).length, 0, 'they are gone when the scene begins');
});
