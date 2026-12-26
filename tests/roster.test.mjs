// What makes a fighter his own (docs/kombat-moves-redesign.md), and the shared rules that carry it: the counter, whole turns in a grab, soft contact.
// A fighter is held to it once roster/<id>.js says `export const remade = true`. While you work on one: FIGHTER=rostam node --test tests/roster.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, CHARS, PROJ, ROSTER, moveData } from '../games/duel/sim.js';
import { FIGHTERS } from '../games/duel/roster/index.js';
import { GRABS } from '../games/duel/grabs.js';
import { KINDS } from '../games/duel/rig.js';
import { SAME, likeness, readMoves } from '../scripts/lib/clips.mjs';
import { N, F, btn, fight, near, run, specialInput, grabRun } from './fighters/kit.mjs';

const FILES = { ember: 'azar' };
const remade = ROSTER.filter((id) => process.env.FIGHTER ? process.env.FIGHTER.split(',').includes(id) : FIGHTERS[id].remade);
const GUARD = btn(N, BTN.BLOCK);
const FAR = 8.8;             // from one end of the arena to the other, less the room of the bodies
/** The ground specials that throw something straight ahead: [special, projectile] */
const throwsOf = (id) => CHARS[id].specials.filter((s) => !s.air).map((s) => [s, PROJ[CHARS[id].moves[s.move].proj]]).filter(([, P]) => P && !P.vy);

for (const id of remade) {
  test(`${id}: throws something that goes all the way, neither slow nor too quick to see`, () => {
    const fits = throwsOf(id).filter(([, P]) => P.speed >= 7.5 && P.speed <= 13 && !P.clone);
    assert.ok(fits.length, 'no straight projectile between 7.5 and 13 m/s');
    const hit = fits.filter(([s]) => {
      const sim = near(fight(id, id === 'arash' ? 'ember' : 'arash'), FAR), [a, b] = sim.snapshot().p;
      assert.ok(b.x - a.x > FAR - 0.2, `only ${(b.x - a.x).toFixed(2)} m apart`);
      run(sim, [...specialInput(s), [N, 150]]);
      return sim.snapshot().p[1].hp < 100;
    });
    assert.ok(hit.length, 'none of them reaches the other end of the arena');
    for (const [s, P] of throwsOf(id)) assert.ok(P.speed >= 5.5, `${s.move} creeps along at ${P.speed} m/s`);
  });

  test(`${id}: only the ice fighter freezes`, () => {
    if (id !== 'frost') for (const [k, P] of Object.entries(FIGHTERS[id].proj)) assert.ok(!P.freeze, k);
  });

  test(`${id}: a guard at the last moment answers in his own way`, () => {
    const R = CHARS[id].moves.riposte;
    assert.ok(R, 'no move called riposte');
    assert.ok(R.s <= 20 && R.reach, 'the attacker is free again after 40 frames: it has to land before that');
  });

  test(`${id}: runs on his own legs, and stands, walks, guards, grabs and strikes like nobody else`, async () => {
    const make = Object.values(await import(`../games/duel/${FILES[id] || id}.js`)).find((f) => typeof f === 'function' && /Kind$/.test(f.name));
    make(null, null, null, null, null);
    const K = KINDS[id], M = readMoves(id);
    assert.ok(M && K.own, 'no move file of his own');
    if (K.atk.ult?.calls) assert.equal(CHARS[id].moves.ult?.ult, 'call', 'the picture shows a call, the rules a run');      // he stands and calls somebody (Rostam's horse)
    else if (K.atk.ult?.sits) assert.equal(CHARS[id].moves.ult?.ult, 'seat', 'the picture shows him sitting down, the rules a run');      // he stays where he is and reaches out from his throne (Zahhak)
    else assert.ok(K.atk.ult?.run, 'the finisher (L1) does not run: give ATK.ult { run: [from, to] }');
    for (const n of ['idle', 'walkF', 'walkB', 'guard', 'guardIn', 'run', 'riposte']) assert.ok(M.clips[K.own + n], `clip ${K.own + n}`);
    for (const n of [K.throwing, K.thrown]) assert.ok(M.clips[n], `the grab still shows ${n}, a clip that is not his`);
    const copies = likeness(id).filter((r) => r.d < SAME);
    assert.deepEqual(copies.map((r) => `${r.clip} = ${r.near} (${r.d.toFixed(1)}°)`), [], 'blows that look like somebody else\'s');
  });
}

test('counter: a guard raised at the last moment turns the blow into his riposte, an early one only blocks', () => {
  const moves = CHARS.kaveh.moves, had = moves.riposte;
  moves.riposte = { s: 12, a: 4, r: 20, dmg: 7, reach: [0, 1.6], h: 'mid', hs: 0, bs: 10, push: 1, kd: 'knock', heavy: true };
  try {
    const jab = moveData('ember', 'jab').s, play = (early) => {
      const sim = near(fight('ember', 'kaveh'), 0.9), seen = new Set();
      for (let i = 0; i < 90; i++) {
        sim.step(1 / 60, { a: i >= 30 && i < 32 ? btn(N, BTN.FP) : N, b: i >= 30 + jab - early && i < 36 + jab ? GUARD : N });
        const p = sim.snapshot().p[1]; if (p.st === 'atk') seen.add(p.mv);
      }
      return { hp: sim.snapshot().p.map((p) => p.hp), seen: [...seen] };
    };
    const late = play(3), early = play(20);
    assert.deepEqual(late.seen, ['riposte']);
    assert.ok(late.hp[0] < 100 && late.hp[1] === 100, 'the attacker is hurt, the one who guards is not: ' + late.hp);
    assert.deepEqual(early.seen, []); assert.equal(early.hp[0], 100);
  } finally { if (had) moves.riposte = had; else delete moves.riposte; }
});

test('grab: with `turns` both go round several times and still end on the other sides', () => {
  const G = GRABS.rostam, had = G.turns, sides = (l) => { let n = 0, last = 0; for (const s of l.shots) { const w = Math.sign(s.p[1].x - s.p[0].x); if (w && last && w !== last) n++; if (w) last = w; } return n; };
  try {
    G.turns = 0; const once = sides(grabRun('rostam', 'ember'));
    G.turns = 2; const often = sides(grabRun('rostam', 'ember'));
    assert.equal(once, 1); assert.equal(often, 5);
  } finally { if (had === undefined) delete G.turns; else G.turns = had; }
});

test('contact: whoever lands on somebody is moved aside over a few frames, not in one', () => {
  for (const ch of ['rostam', 'ember']) {
    const sim = near(fight(ch, 'frost'), 1.2); let before = sim.snapshot().p, most = 0;
    for (let i = 0; i < 90; i++) {
      sim.step(1 / 60, { a: i < 3 ? { x: 1, y: -1, b: 0 } : N, b: i > 10 ? F : N });
      const p = sim.snapshot().p; if (p.every((q) => q.y < 0.05)) most = Math.max(most, ...p.map((q, k) => Math.abs(q.x - before[k].x))); before = p;
    }
    assert.ok(most < 0.16, `${ch} jumps ${most.toFixed(2)} m in one frame`);
  }
});
