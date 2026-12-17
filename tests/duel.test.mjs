// منطق مبارزه: رشته‌ها، حرکت‌های ویژه، دَش و جدا موندن بدن‌ها
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, BTN } from '../games/duel/sim.js';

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

test('ember: chain, palm fire, pillar and blade rush have their own inputs', () => {
  const cases = [[[D, DB, B], BTN.FP, 'lash'], [[D, DF, F], BTN.FP, 'palm'], [[D, DF, F], BTN.BK, 'pillar'], [[B, N, F], BTN.BP, 'comet']];
  for (const [[p, q, r], b, want] of cases) {
    assert.deepEqual(run(fight(), [[p, 4], [q, 2], [r, 2], [btn(r, b), 2], [N, 60]]), [want]);
    assert.notDeepEqual(run(fight('frost', 'ember'), [[p, 4], [q, 2], [r, 2], [btn(r, b), 2], [N, 60]]), [want]);
  }
});

test('the chain pulls the opponent in front of the fist', () => {
  const sim = fight();
  for (let i = 0; i < 60 && Math.abs(sim.snapshot().p[0].x - sim.snapshot().p[1].x) > 2.4; i++) sim.step(1 / 60, { a: F });
  run(sim, [[N, 6], [D, 4], [DB, 2], [B, 1], [btn(B, BTN.FP), 2], [N, 48]]);
  const [a, b] = sim.snapshot().p;
  const gap = Math.abs(a.x - b.x);
  assert.equal(b.st, 'hit');
  assert.ok(b.hp < 100 && gap > 0.65 && gap < 1.0, `gap=${gap} hp=${b.hp}`);
});

test('a blocked chain does not pull', () => {
  const sim = fight();
  for (let i = 0; i < 60 && Math.abs(sim.snapshot().p[0].x - sim.snapshot().p[1].x) > 2.4; i++) sim.step(1 / 60, { a: F });
  run(sim, [[N, 6], [D, 4], [DB, 2], [B, 1], [btn(B, BTN.FP), 2], [N, 48]], btn(N, BTN.BLOCK));
  const [a, b] = sim.snapshot().p;
  assert.ok(Math.abs(a.x - b.x) > 2 && b.hp === 100);
});

test('the blade rush stops after the hit and stays on its own side', () => {
  const sim = fight();
  run(sim, [[B, 4], [N, 1], [F, 3], [btn(F, BTN.BP), 2], [N, 60]]);
  const [a, b] = sim.snapshot().p;
  assert.ok(b.hp < 100 && a.x < b.x, `a=${a.x} b=${b.x} hp=${b.hp}`);
});

test('every ember move has an Azar clip and the clip files are complete', async () => {
  const fs = await import('node:fs');
  const dir = new URL('../games/duel/', import.meta.url);
  const anim = JSON.parse(fs.readFileSync(new URL('assets/models/azar/azar_anim.json', dir), 'utf8'));
  const src = fs.readFileSync(new URL('azar.js', dir), 'utf8');
  const used = new Set([...src.matchAll(/'((?:mv|df|n|ar|ct|cs|sp|th|rx|ul)\d\d[a-z]?_[a-z_]+)'/g)].map((m) => m[1]).filter((n) => n !== 'sp04_hearth_'));
  assert.ok(used.size > 30);
  for (const n of used) assert.ok(anim.clips[n], `missing clip ${n}`);
  const bytes = anim.tracks.s.offset + anim.frames * anim.tracks.s.nodes.length * 3 * 2;
  assert.equal(fs.statSync(new URL('assets/models/azar/azar_anim.bin', dir)).size, bytes);
  for (const f of ['azar.glb', 'fire.json', 'fire_torch.jpg', 'fire_line.jpg', 'fire_jet.jpg']) assert.ok(fs.existsSync(new URL('assets/models/azar/' + f, dir)), f);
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

test('forward, forward = dash; POWER + THROW without meter does nothing', () => {
  const sim = fight();
  let seen = false;
  for (const [inp, n] of [[F, 2], [N, 2], [F, 2]]) for (let i = 0; i < n; i++) { sim.step(1 / 60, { a: inp }); if (sim.snapshot().p[0].st === 'dashF') seen = true; }
  assert.ok(seen);
  const s2 = fight();
  assert.deepEqual(run(s2, [[btn(N, BTN.THROW | BTN.POWER), 3], [N, 20]]), []);
});

test('THROW throws, bodies never overlap while walking into each other', () => {
  const sim = fight();
  let minGap = 9;
  for (let i = 0; i < 120; i++) {
    sim.step(1 / 60, { a: F, b: B });
    const [a, b] = sim.snapshot().p;
    minGap = Math.min(minGap, Math.abs(a.x - b.x));
  }
  assert.ok(minGap > 0.6, 'gap ' + minGap);
  assert.deepEqual(run(sim, [[btn(N, BTN.THROW), 2], [N, 10]]), ['throw']);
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

// فاصله رو با عقب رفتن هر دو بازیکن زیاد می‌کنه
const apart = (sim, want) => {
  for (let i = 0; i < 400; i++) {
    const [a, b] = sim.snapshot().p;
    if (Math.abs(a.x - b.x) >= want) return;
    sim.step(1 / 60, { a: B, b: F });
  }
};

test('the chain reaches across most of the arena and pulls the opponent in', () => {
  const sim = fight(); apart(sim, 7);
  const gap = () => Math.abs(sim.snapshot().p[0].x - sim.snapshot().p[1].x);
  const before = gap();
  assert.ok(before >= 6.9, 'started ' + before);
  run(sim, [[D, 4], [DB, 2], [B, 2], [btn(B, BTN.FP), 2], [N, 70]]);
  assert.ok(sim.snapshot().p[1].hp < 100);
  assert.ok(gap() < 1.6, 'still ' + gap() + ' m away');
});

test('the fire from the ground reaches 5.5 m, but not the whole arena', () => {
  for (const [dist, hit] of [[5.5, true], [7.5, false]]) {
    const sim = fight(); apart(sim, dist);
    run(sim, [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.BK), 2], [N, 70]]);
    assert.equal(sim.snapshot().p[1].hp < 100, hit, dist + ' m');
  }
});

test('a grab takes about three seconds, ends face down, and nobody can be hurt twice by it', () => {
  for (const [a, b] of [['ember', 'frost'], ['frost', 'ember'], ['ember', 'ember']]) {
    const sim = fight(a, b); walkIn(sim);
    run(sim, [[btn(N, BTN.THROW), 2], [N, 8]]);
    assert.equal(sim.snapshot().p[0].st, 'throwing');
    let n = 0;
    while (sim.snapshot().p[0].st === 'throwing' && n < 400) { sim.step(1 / 60, {}); n++; }
    assert.ok(n > 150 && n < 220, n + ' frames');
    const v = sim.snapshot().p[1];
    assert.equal(v.st, 'down');
    assert.ok(v.pn, 'face down');
    assert.ok(v.hp < 90 && v.hp > 75, 'hp ' + v.hp);
  }
});

test('the second player gets the second outfit only when both picked the same fighter', () => {
  assert.deepEqual(fight('ember', 'ember').snapshot().p.map(p => p.sk || 0), [0, 1]);
  assert.deepEqual(fight('frost', 'frost').snapshot().p.map(p => p.sk || 0), [0, 1]);
  assert.deepEqual(fight('ember', 'frost').snapshot().p.map(p => p.sk || 0), [0, 0]);
});

test('every fighter has a full-body picture for both outfits', async () => {
  const { readFile, stat } = await import('node:fs/promises');
  const root = new URL('..', import.meta.url);
  const game = JSON.parse(await readFile(new URL('../games/duel/manifest.json', import.meta.url), 'utf8'));
  for (const c of game.characters) for (const src of [c.image, c.image2]) assert.ok((await stat(new URL('.' + src, root))).size > 10000, src);
});
