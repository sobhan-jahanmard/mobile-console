// منطق مبارزه: رشته‌ها، حرکت‌های ویژه، دَش و جدا موندن بدن‌ها
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, BTN } from '../games/duel/sim.js';
import { CHARS } from '../games/duel/sim.js';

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

test('every move has a clip and the clip files are complete', async () => {
  const fs = await import('node:fs');
  const dir = new URL('../games/duel/', import.meta.url);
  const anims = ['azar', 'frost', 'shadow'].map((n) => {
    const anim = JSON.parse(fs.readFileSync(new URL(`assets/models/${n}/${n}_anim.json`, dir), 'utf8'));
    const bytes = anim.tracks.s.offset + anim.frames * anim.tracks.s.nodes.length * 3 * 2;
    assert.equal(fs.statSync(new URL(`assets/models/${n}/${n}_anim.bin`, dir)).size, bytes);
    return anim.clips;
  });
  const clips = Object.assign({}, ...anims);
  const src = ['rig.js', 'azar.js', 'frost.js', 'shadow.js'].map((f) => fs.readFileSync(new URL(f, dir), 'utf8')).join('\n');
  const used = new Set([...src.matchAll(/'((?:mv|df|n|ar|ct|cs|sp|th|rx|ul|fr|sh)\d\d[a-z]?_[a-z_]+)'/g)].map((m) => m[1]).filter((n) => n !== 'sp04_hearth_'));
  assert.ok(used.size > 45);
  for (const n of used) assert.ok(clips[n], `missing clip ${n}`);
  for (const n of [...Object.keys(anims[1]), ...Object.keys(anims[2])]) assert.ok(used.has(n), `clip ${n} is never shown`);
  for (const f of ['frost.glb', 'frost_light.jpg', 'ice.jpg', 'mist.jpg', 'cold.jpg', 'cold.json']) assert.ok(fs.existsSync(new URL('assets/models/frost/' + f, dir)), f);
  for (const f of ['shadow.glb', 'shadow_grey.jpg']) assert.ok(fs.existsSync(new URL('assets/models/shadow/' + f, dir)), f);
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

test('the grab of the fire fighter takes about three seconds, ends face down, and nobody can be hurt twice by it', () => {
  for (const [a, b] of [['ember', 'frost'], ['ember', 'ember']]) {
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
  assert.deepEqual(fight('shadow', 'shadow').snapshot().p.map(p => p.sk || 0), [0, 1]);
  assert.deepEqual(fight('ember', 'frost').snapshot().p.map(p => p.sk || 0), [0, 0]);
});

test('every fighter has a full-body picture for both outfits', async () => {
  const { readFile, stat } = await import('node:fs/promises');
  const root = new URL('..', import.meta.url);
  const game = JSON.parse(await readFile(new URL('../games/duel/manifest.json', import.meta.url), 'utf8'));
  for (const c of game.characters) for (const src of [c.image, c.image2]) assert.ok((await stat(new URL('.' + src, root))).size > 10000, src);
});

// ---------------- یخ‌زاد ----------------
const P1 = btn(N, BTN.FP), P2 = btn(N, BTN.BP), K1 = btn(N, BTN.FK), K2 = btn(N, BTN.BK), L1 = BTN.POWER;
const ICE = [[B, 2], [btn(F, BTN.FP), 2]], SLIDE = [[B, 2], [btn(F, BTN.BP), 2]], GUARD = btn(N, BTN.BLOCK), LOW = btn(D, BTN.BLOCK);
const repeatShot = i => i < 2 ? B : i < 4 ? btn(F, BTN.FP) : N;
const near = (sim, want) => {
  for (let i = 0; i < 300; i++) {
    const [a, b] = sim.snapshot().p, d = b.x - a.x - want;
    if (Math.abs(d) < 0.05) break;
    sim.step(1 / 60, d > 0 ? { a: F, b: B } : { a: B, b: F });
  }
  run(sim, [[N, 6]]);
  return sim;
};
const iceFight = (gap = 0.9) => near(fight('frost', 'ember'), gap);
const lost = (sim) => Math.round((100 - sim.snapshot().p[1].hp) * 10) / 10;

test('all three fighters accept the seven directional specials and a full-meter L1 without R1', () => {
  for (const ch of ['ember','frost','shadow']) {
    for (const [dir, end, button] of [[B,F,1],[B,F,2],[D,B,4],[D,B,1],[D,F,1],[D,F,2],[D,F,8]]) {
      const sim = fight(ch);
      const inputs = [[dir,3],[btn(end,button),2]];
      const [name] = run(sim,inputs);
      const motion = dir === B ? 'BF' : end === B ? 'DB' : 'DF';
      assert.equal(name,CHARS[ch].specials.find(sp => sp.motion === motion && sp.btn === button).move);
    }
    const sim = near(fight(ch),1);
    assert.deepEqual(run(sim,[[btn(N,L1),1],[N,10]]),[]);
    sim._debugMeter(0,200);
    assert.deepEqual(run(sim,[[btn(N,L1),2]]),['ult']);
    assert.equal(sim.snapshot().p[0].m,0);
    run(sim,[[N,180]]);
    assert.equal(lost(sim),30);
  }
});

test('portal drops through the floor, reappears overhead, then lands once', () => {
  const sim = fight('shadow');
  run(sim, [[D,3],[btn(F,BTN.BK),2]]);
  const heights = [];
  for (let i=0; i<80; i++) { sim.step(1/60,{}); heights.push(sim.snapshot().p[1].y); }
  assert.ok(Math.min(...heights)<-1 && Math.max(...heights)>2.9);
  assert.equal(sim.snapshot().p[1].st, 'down');
  assert.equal(lost(sim),10);
});

test('grab contacts use one timer and maintain torso clearance in both directions', () => {
  for (const ch of ['ember','frost','shadow']) for (const index of [0,1]) {
    const sim = near(fight(ch,ch),.85);
    sim.step(1/60,{[index ? 'b':'a']:btn(N,BTN.THROW)});
    let paired = 0;
    for (let i=0;i<240;i++) {
      sim.step(1/60,{});
      const a=sim.snapshot().p;
      if (a[index].st !== 'throwing') continue;
      paired++;
      assert.equal(a[0].t,a[1].t);
      assert.ok(a[1].x-a[0].x >= .69);
    }
    assert.ok(paired>=66);
  }
});

test('ice fighter: every button gives its own move, and only those', () => {
  const cases = [[P1, 'jab'], [P2, 'straight'], [K1, 'lowkick'], [K2, 'round'], [btn(D, BTN.BP), 'upper'], [btn(D, BTN.BK), 'sweep'], [btn(N, BTN.THROW), 'throw'],
    [btn(D, BTN.FP), 'cjab'], [btn(D, BTN.FK), 'lowkick'], [btn(N, L1 | BTN.THROW), null]];
  for (const [inp, want] of cases) assert.deepEqual(run(iceFight(3), [[{ ...inp, b: 0 }, 5], [inp, 2], [N, 60]]), want ? [want] : [], want || 'nothing');
  assert.equal(run(iceFight(3), [[P1, 1], [btn(N,L1), 3], [N, 60]]).pop(), 'jab');
});

test('ice fighter: dash, meter, motion specials', () => {
  const sim = iceFight(3);
  run(sim, [[F, 2], [N, 2], [F, 2]]);
  assert.equal(sim.snapshot().p[0].st, 'dashF');
  assert.equal(sim.snapshot().p[0].m, 0);
  assert.deepEqual(run(iceFight(3), [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.BP), 2], [N, 50]]), ['spire']);
});

test('ice fighter: the six combos and their damage', () => {
  const jumpIn = [[{ x: 1, y: -1, b: 0 }, 3], [N, 20], [K2, 2], [N, 18]];
  const combos = [
    [0.85, [[P1, 2], [N, 7], [P1, 2], [N, 8], [K1, 2], [N, 40]], ['jab', 'lowkick'], 7.8],
    [0.85, [[P2, 2], [N, 13], [K2, 2], [N, 40]], ['straight', 'round'], 11.1],
    [0.85, [[K1, 2], [N, 10], [K1, 2], [N, 12], [P1, 2], [N, 40]], ['lowkick', 'jab'], 9],
    [0.85, [[P1, 2], [N, 7], [P2, 2], [N, 16], [K2, 2], [N, 40]], ['jab', 'straight', 'round'], 11.6],
    [1.5, [...jumpIn, [P1, 2], [N, 10], [P2, 2], [N, 40]], ['akick', 'jab', 'straight'], 12.2],
    [1.1, [...ICE, [N, 42], [P2, 2], [N, 18], [K2, 2], [N, 40]], ['shot', 'straight', 'round'], 13.6],
  ];
  for (const [gap, steps, moves, dmg] of combos) {
    const sim = iceFight(gap);
    assert.deepEqual(run(sim, steps), moves);
    assert.equal(lost(sim), dmg, moves.join(' '));
  }
});

test('ice fighter: a blocked hit never continues into the combo', () => {
  const sim = iceFight(0.85);
  assert.deepEqual(run(sim, [[P2, 2], [N, 13], [K2, 2], [N, 10]], GUARD), ['straight']);
  assert.equal(lost(sim), 0);
});

test('ice shot: freezes for 1.5 s, only one in the air, block and crouch beat it', () => {
  let sim = iceFight(3), frozen = 0, most = 0;
  for (let i = 0; i < 200; i++) {
    sim.step(1 / 60, { a: repeatShot(i%46) });
    const s = sim.snapshot();
    if (s.p[1].st === 'frozen') { frozen++; if (frozen === 1) assert.ok(s.p[1].fr > 80 && s.p[1].fr <= 90); }
    most = Math.max(most, s.pr.length);
    if (frozen && s.p[1].st !== 'frozen') break;
  }
  assert.equal(most, 1);
  assert.ok(frozen >= 10 && frozen <= 100, 'frozen ' + frozen);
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

test('slide: at most 3 m, low, knocks down; a blocked slide stops in front of the guard', () => {
  let sim = iceFight(4.5); const x0 = sim.snapshot().p[0].x;
  run(sim, [...SLIDE, [N, 70]]);
  const went = sim.snapshot().p[0].x - x0;
  assert.ok(went > 2.3 && went <= 3.2, 'went ' + went);
  sim = iceFight(2.4); run(sim, [...SLIDE, [N, 28]]);
  assert.equal(sim.snapshot().p[1].st, 'down'); assert.equal(lost(sim), 8);
  sim = iceFight(2.4); run(sim, [...SLIDE, [N, 28]], GUARD);
  assert.equal(lost(sim), 8, 'a standing guard does not stop it');
  sim = iceFight(2.4); run(sim, [...SLIDE, [N, 24]], LOW);
  const [a, b] = sim.snapshot().p;
  assert.equal(a.st, 'recoil'); assert.equal(lost(sim), 0); assert.ok(b.x - a.x > 0.8);
});

test('ice fighter: his throw is short, beats the guard and leaves the opponent on the back', () => {
  for (const guard of [N, GUARD, LOW]) {
    const sim = iceFight(0.8); run(sim, [[btn(N, BTN.THROW), 2], [N, 12]], guard);
    assert.equal(sim.snapshot().p[0].st, 'throwing');
    let n = 0;
    while (sim.snapshot().p[0].st === 'throwing' && n < 200) { sim.step(1 / 60, {}); n++; }
    const v = sim.snapshot().p[1];
    assert.ok(n > 50 && n < 90, n + ' frames'); assert.equal(v.st, 'down'); assert.equal(v.pn, 0); assert.equal(v.hp, 90);
  }
});

test('ice fighter: jump is 4 frames of take-off, 1.2 m high, one attack per jump', () => {
  const sim = iceFight(3); let top = 0, air = 0;
  sim.step(1 / 60, { a: { x: 0, y: -1, b: 0 } });
  assert.equal(sim.snapshot().p[0].st, 'prejump');
  const moves = [];
  for (let i = 0; i < 70; i++) {
    sim.step(1 / 60, { a: i % 6 < 2 && i < 34 ? K2 : N });
    const p = sim.snapshot().p[0]; top = Math.max(top, p.y); if (p.y > 0) air++;
    if (p.st === 'atk' && moves[moves.length - 1] !== p.mv) moves.push(p.mv);
  }
  assert.ok(top > 1.1 && top < 1.3, 'top ' + top); assert.ok(air > 32 && air < 40, 'air ' + air);
  assert.equal(moves[0], 'akick');
});

// ---------------- شبگرد ----------------
const BOLT = ICE, STRIKE = [[D, 2], [btn(B, BTN.FK), 2]];
const darkFight = (gap = 0.9, foe = 'ember') => near(fight('shadow', foe), gap);

test('shadow fighter: every button gives its own move, and only those', () => {
  const cases = [[P1, 'jab'], [P2, 'straight'], [K1, 'lowkick'], [K2, 'round'], [btn(D, BTN.BP), 'upper'], [btn(D, BTN.BK), 'sweep'], [btn(N, BTN.THROW), 'throw'],
    [btn(D, BTN.FP), 'cjab'], [btn(N, L1 | BTN.THROW), null]];
  for (const [inp, want] of cases) assert.deepEqual(run(darkFight(3), [[{ ...inp, b: 0 }, 5], [inp, 2], [N, 60]]), want ? [want] : [], want || 'nothing');
  assert.equal(darkFight().snapshot().p[0].m, 0);
});

test('shadow bolt: one in the air, no freeze, a guard stops it, and it opens a combo', () => {
  let sim = darkFight(3), most = 0;
  for (let i = 0; i < 160; i++) { sim.step(1 / 60, { a: repeatShot(i%46) }); const s = sim.snapshot(); most = Math.max(most, s.pr.length); assert.notEqual(s.p[1].st, 'frozen'); }
  assert.equal(most, 1);
  sim = darkFight(3); run(sim, [...BOLT, [N, 60]]); assert.equal(lost(sim), 5);
  sim = darkFight(3); run(sim, [...BOLT, [N, 60]], GUARD); assert.equal(lost(sim), 0);
  sim = darkFight(1.1);
  assert.deepEqual(run(sim, [...BOLT, [N, 22], [P2, 2], [N, 18], [K2, 2], [N, 40]]), ['bolt', 'straight', 'round']);
  assert.equal(lost(sim), 13.6);
});

test('shadow strike: he is gone for a moment, comes out behind and launches', () => {
  const sim = darkFight(2.4), x0 = sim.snapshot().p[0].x, fx = [];
  run(sim, STRIKE);
  for (let i = 0; i < 40; i++) { sim.step(1 / 60, {}); fx.push(...sim.snapshot().fx.map((f) => f.k)); }
  const [a, b] = sim.snapshot().p;
  assert.ok(x0 < b.x && a.x > b.x, `a=${a.x} b=${b.x}`);
  assert.ok(fx.includes('vanish') && fx.includes('appear'));
  assert.equal(b.st, 'fly'); assert.equal(lost(sim), 9);
});

test('shadow strike: the guard still works, a far opponent is out of reach, and at the wall he stays in front', () => {
  let sim = darkFight(2.4); run(sim, [...STRIKE, [N, 30]], GUARD);
  assert.equal(lost(sim), 0);
  sim = fight('shadow', 'ember'); apart(sim, 6); const far = sim.snapshot().p[0].x;
  run(sim, [...STRIKE, [N, 50]]);
  assert.ok(Math.abs(sim.snapshot().p[0].x - far) < 1 && lost(sim) === 0);
  sim = darkFight(1.6);
  for (let i = 0; i < 500; i++) sim.step(1 / 60, { a: F, b: F.x > 0 ? { x: 1, y: 0, b: 0 } : N });
  near(sim, 1.6); run(sim, [...STRIKE, [N, 40]]);
  const [a, b] = sim.snapshot().p;
  assert.ok(Number.isFinite(a.x) && Math.abs(a.x - b.x) > 0.3);
});

test('random play never throws (landing after an air hit, all fighter pairs)', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dirs = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]];
  const pick = () => { const d = dirs[(rnd() * 9) | 0]; return { x: d[0], y: d[1], b: rnd() < 0.5 ? 1 << ((rnd() * 7) | 0) : 0 }; };
  for (const a of Object.keys(CHARS)) for (const b of Object.keys(CHARS)) for (let r = 0; r < 8; r++) {
    const sim = createSim({ players: [{ id: 'a', ch: a }, { id: 'b', ch: b }] });
    let ia = pick(), ib = pick();
    for (let i = 0; i < 3000; i++) {
      if (rnd() < 0.15) ia = pick();
      if (rnd() < 0.15) ib = pick();
      sim.step(1 / 60, { a: ia, b: ib });
    }
  }
});
