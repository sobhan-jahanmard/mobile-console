// The laws of the match: out, throw-in, corner, goal kick, offside, fouls, cards, free kick, penalty, the clock, and a storm of random input.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../games/football/sim.js';
import { PITCH } from '../games/football/ball.js';
import { squad, TEAMS } from '../games/football/teams.js';
import { man, stage, STEP } from './football-stage.mjs';

const { L, W, SPOT, BOX, R10 } = PITCH, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** The ball rolls out, last touched by team `by` */
function out(by, ball, o = {}) {
  const s = stage(o);
  s.run(10); s.M.owner = null; s.M.flight = null; Object.assign(s.ball, { y: 0.11, vy: 0 }, ball); s.M.last = { p: s.d.teams[by].men[5], team: by, frame: s.M.frame };
  s.run(40);
  return s;
}
const wait = (s, ph, most = 400) => { for (let i = 0; i < most && s.d.ph !== ph; i++) s.run(1); assert.equal(s.d.ph, ph); return s; };

test('over the side line: a throw-in for the other team, with the hands, and never offside', () => {
  const s = out(1, { x: 12, z: W - 1, vx: 0, vz: 9 });
  assert.equal(s.M.set.kind, 'throw'); assert.equal(s.M.set.team, 0);
  wait(s, 'set');
  assert.deepEqual(s.sim.pad('a').w, 'throw'); assert.equal(s.sim.pad('b').w, '');
  assert.ok(s.ball.y > 1.8 && Math.abs(s.ball.z) >= W - 0.3);
  const mate = s.get('0.9'); mate.x = 40; mate.z = W - 6; for (const o of s.d.teams[1].men) if (o.role !== 'GK') o.x = 20;
  s.a.walk(0.9, 0.3); s.tap('p'); s.run(14);
  assert.deepEqual(s.kicks(), ['throwin']); assert.equal(s.d.ph, 'play'); assert.ok(!s.M.flight?.offside);
});

test('over the goal line: corner when a defender touched it last, else a goal kick', () => {
  const c = out(1, { x: L - 1, z: 9, vx: 9, vz: 0 });
  assert.equal(c.M.set.kind, 'corner'); assert.equal(c.M.set.team, 0); wait(c, 'set');
  assert.ok(Math.abs(c.ball.x) > L - 1 && Math.abs(c.ball.z) > W - 1); assert.equal(c.sim.pad('a').w, 'corner');
  const inBox = c.d.teams[0].men.filter(p => p.x > L - BOX && Math.abs(p.z) < 20).length; assert.ok(inBox >= 5, inBox + ' in the box');
  c.a.walk(0); c.tap('c'); c.run(20); assert.deepEqual(c.kicks(), ['cross']); assert.ok(c.M.flight.x > L - 15, 'in front of the goal');
  const g = out(0, { x: L - 1, z: 9, vx: 9, vz: 0 });
  assert.equal(g.M.set.kind, 'goal'); assert.equal(g.M.set.team, 1); wait(g, 'set'); assert.equal(g.M.set.p.role, 'GK');
  assert.ok(g.d.teams[0].men.every(p => dist(p, g.ball) > 8), 'the others stay away');
  g.b.walk(-1, 0); g.tap('c', 1, g.b); g.run(24); assert.deepEqual(g.kicks(), ['punt']);
});

test('nobody waits: a restart nobody takes is taken after six seconds, and one at once is allowed', () => {
  const s = wait(out(1, { x: 0, z: W - 1, vx: 0, vz: 9 }), 'set');
  Object.assign(s.get('0.7'), { x: 3, z: W - 9 });
  s.run(330); assert.equal(s.d.ph, 'set'); s.run(48); assert.equal(s.d.ph, 'play');
});

const offside = { put: { '0.8': [36, 6], '1.3': [30, -4], '1.4': [28, 8], '1.2': [27, 0] } };
test('offside counts at the moment of the pass: the flag goes up and the others get a free kick', () => {
  const s = stage(offside); s.a.walk(1, -0.3); s.run(1);
  for (const p of s.d.teams[1].men) if (p.role !== 'GK' && p.x > 32) p.x = 30;
  s.d.A.kick(s.me, 'pass', { to: s.get('0.8') }); s.run(60);
  assert.equal(s.did('whistle')[0]?.kind, 'offside'); assert.equal(s.M.set?.kind ?? 'free', 'free'); assert.equal(s.d.teams[0].stats.offsides, 1);
  assert.equal(s.sim.snapshot().nw[0], 'off');
  // Behind the ball, or level with the last defender: play on
  const q = stage({ put: { ...offside.put, '0.8': [26, 6] } });
  q.d.A.kick(q.me, 'pass', { to: q.get('0.8') }); q.get('0.8').vx = 0; q.run(60);
  assert.equal(q.did('whistle').length, 0);
});

test('a foul: free kick at the place, a wall at 9.15 m when the goal is near, R3 bends the kick around it', () => {
  const s = stage({ at: [26, 4], put: { '1.3': [27, 4], '1.4': [44, 0], '1.2': [40, 8] } });
  s.d.foul(s.get('1.3'), s.me, 0.4);
  assert.equal(s.did('whistle').length + s.run(1).filter(e => e.type === 'whistle').length, 1);
  assert.equal(s.M.set.kind, 'free'); assert.equal(s.d.teams[1].stats.fouls, 1);
  wait(s, 'set');
  const wall = s.d.teams[1].men.filter(p => p.st === 'wall');
  assert.ok(wall.length >= 3); for (const p of wall) assert.ok(Math.abs(dist(p, s.ball) - R10) < 0.6, dist(p, s.ball).toFixed(2));
  assert.ok(s.d.teams[1].men.every(p => dist(p, s.ball) > 8.5));
  s.a.r3(-1, 0); s.run(40); assert.ok(Math.abs(s.M.set.bend) > 0.9); s.a.r3(0, 0);
  const side = Math.sign(s.M.set.bend); s.hold('s', 24); s.run(13); assert.deepEqual(s.kicks(), ['shot']); assert.equal(Math.sign(s.ball.wy), side);
});

test('advantage: his team keeps the ball and the whistle waits, but comes when it is lost', () => {
  const mk = () => stage({ at: [10, 0], put: { '0.7': [12, 3], '1.3': [10.8, -1] } });
  const s = mk(); s.d.foul(s.get('1.3'), s.get('0.7'), 0.4);
  assert.equal(s.d.ph, 'play'); s.run(1); assert.equal(s.did('advantage').length, 1); s.run(80); assert.equal(s.did('whistle').length, 0);
  const q = mk(); q.d.foul(q.get('1.3'), q.get('0.7'), 0.4); q.run(5); const o = q.get('1.4'); Object.assign(q.ball, { x: o.x, z: o.z }); q.d.take(o); q.run(2);
  assert.equal(q.did('whistle')[0]?.kind, 'foul');
});

test('cards: yellow, a second one is red and he leaves, the last man sees red at once, a keeper never leaves', () => {
  const s = stage({ at: [0, 0], put: { '1.3': [1, 0], '1.4': [20, 0] } }), bad = s.get('1.3');
  s.d.foul(bad, s.me, 0.7); s.run(1); assert.equal(bad.card, 1); assert.equal(s.sim.snapshot().nw[0], 'yel');
  s.M.set = null; s.d.ph = 'play'; s.d.foul(bad, s.me, 0.7); s.run(1); assert.equal(bad.st, 'off'); assert.equal(s.sim.snapshot().nw[0], 'red');
  wait(s, 'set'); s.run(400); assert.equal(bad.st, 'off');
  const q = stage({ at: [28, 0], put: { '1.3': [28.5, 1] } }); for (const p of q.d.teams[1].men) if (p !== q.get('1.3') && p.role !== 'GK') p.x = 0;
  q.d.foul(q.get('1.3'), q.me, 0.6); assert.equal(q.get('1.3').st, 'off');
});

test('penalty: a foul in the area, taken from the spot, everybody else outside, a person can save it', () => {
  const s = stage({ at: [40, 4], put: { '1.3': [41, 4] } }); s.d.foul(s.get('1.3'), s.me, 0.3); s.run(1);
  assert.equal(s.M.set.kind, 'pen'); wait(s, 'set');
  assert.ok(Math.abs(s.ball.x - (L - SPOT)) < 0.01); assert.equal(s.sim.pad('a').w, 'pen'); assert.equal(s.sim.pad('b').w, 'save');
  for (const p of s.d.all) if (p !== s.M.set.p && p !== s.get('1.0') && p.st !== 'off') assert.ok(Math.abs(p.x) < L - BOX, 'outside');
  s.a.walk(0.7, 0.7); s.hold('s', 24); s.run(14); assert.deepEqual(s.kicks(), ['shot']); assert.ok(s.ball.vz < 0, 'where the stick pointed');
  // The keeper's stick chooses the side
  for (const z of [1, -1]) { const q = stage({ at: [40, 4], put: { '1.3': [41, 4] } }); q.d.foul(q.get('1.3'), q.me, 0.3); wait(q, 'set'); q.b.walk(0, -z); q.a.walk(1, 0); q.hold('s', 20); q.run(16); assert.equal(q.get('1.0').st, 'dive'); assert.equal(Math.sign(q.get('1.0').dz), z); }
});

test('the keeper with the ball: rolls it, throws it far, kicks it, and does not keep it for ever', () => {
  const mk = () => { const s = stage({ put: { '0.3': [-36, 8] } }), k = s.get('0.0'); s.M.owner = null; k.x = -46; Object.assign(s.ball, { x: -45.6, y: 0.8, z: 0 }); s.M.catch(k); s.run(4); assert.equal(s.M.held, k); assert.equal(s.sim.pad('a').w, 'hands'); return s; };
  for (const [key, kind] of [['p', 'bowl'], ['t', 'bowl'], ['c', 'punt']]) { const s = mk(); s.a.walk(1, -0.3); s.tap(key); s.run(20); assert.deepEqual(s.kicks(), [kind]); assert.equal(s.M.held, null); }
  const s = mk(); s.run(380); assert.equal(s.M.held, null);
});

test('no hands for a pass from the own team, and no hands outside the area', () => {
  const s = stage({ owner: '0.3', at: [-36, 0] }); s.d.A.kick(s.me, 'pass', { to: s.get('0.0') }); s.run(70);
  assert.equal(s.did('save').length + s.did('catch').length, 0); assert.equal(s.M.held, null);
});

test('goal: counts, is shown, a replay follows that can be skipped, then the other team kicks off', () => {
  const s = stage({ at: [40, 0] }); s.M.owner = null; s.M.last = { p: s.me, team: 0, frame: s.M.frame }; Object.assign(s.ball, { x: L - 1, y: 1, z: 0, vx: 20 }); s.get('1.0').z = 9; s.get('1.0').cool = 1e9;
  s.run(10); assert.equal(s.d.ph, 'goal'); assert.equal(s.d.teams[0].score, 1); assert.ok(s.did('out').some(e => e.id === 'b'), 'the long buzz');
  wait(s, 'replay'); s.run(30); s.a.down('p'); s.run(2); s.a.up('p'); assert.notEqual(s.d.ph, 'replay');
  wait(s, 'set'); assert.equal(s.M.set.kind, 'kick'); assert.equal(s.M.set.team, 1);
  for (const p of s.d.all) if (p !== s.M.set.p) assert.ok(p.x * s.d.teams[p.team].dir <= 0.1, 'own half');
});

test('the clock: ends are changed at half-time, time is added, a draw is a result', () => {
  const s = stage({}); s.d.clock = 179; const dir = s.d.teams[0].dir;
  for (let i = 0; i < 60 * 40 && s.d.ph !== 'half'; i++) s.run(1);
  assert.equal(s.d.ph, 'half'); assert.ok(s.d.clock > 181, 'added time'); wait(s, 'set');
  assert.equal(s.d.half, 1); assert.equal(s.d.teams[0].dir, -dir); s.run(420);
  s.d.clock = 179; for (let i = 0; i < 60 * 40 && !s.sim.over; i++) s.run(1);
  assert.ok(s.sim.over);
  const [a, b] = s.sim.snapshot().p; assert.equal(s.sim.winner?.id ?? null, a.s === b.s ? null : a.s > b.s ? 'a' : 'b');
});

test('the same seed and the same input give the same match', () => {
  const play = () => { const sim = createSim({ lang: 'en', seed: 99, players: [man('a', true), man('b', true)] }); for (let i = 0; i < 5000; i++) sim.step(STEP, {}); return JSON.stringify(sim.snapshot()); };
  assert.equal(play(), play());
});

test('teams: eleven players each, different in character, equal in sum', () => {
  const sums = TEAMS.map(id => { const s = squad(id); assert.equal(s.players.length, 11); assert.equal(s.players[0].role, 'GK'); return s.players.reduce((a, p) => a + Object.values(p.r).reduce((x, y) => x + y, 0), 0); });
  assert.ok(Math.max(...sums) / Math.min(...sums) < 1.02, sums.join());
});

test('random thumbs for thousands of steps: never an error, never NaN, a small plain snapshot', () => {
  const keys = ['p', 's', 't', 'c', 'r', 'k'], kinds = ['d', 't', 'h', 'e', 'x', 'u', 'n', 'l', 'ur', 'f', 'o', 'q', 'w'];
  let seed = 5; const rnd = n => (seed = seed * 16807 % 2147483647) % n;
  let n = 1;
  for (let m = 0; m < 6; m++) {
    const sim = createSim({ lang: 'fa', seed: m + 1, practice: m === 5, players: [man('a', false, TEAMS[m % TEAMS.length]), man('b', m % 3 === 0, TEAMS[(m + 1) % TEAMS.length])] }), input = { a: { x: 0, y: 0, b: 0, u: 0, v: 0, g: [] }, b: { x: 0, y: 0, b: 0, u: 0, v: 0, g: [] } };
    for (let i = 0; i < 9000; i++) {
      for (const h of Object.values(input)) { h.g = []; if (rnd(12) === 0) h.g.push([n++, keys[rnd(6)], kinds[rnd(13)], 'ad'[rnd(2)], 1 + rnd(3), rnd(1400)]); if (rnd(20) === 0) { h.x = rnd(21) / 10 - 1; h.y = rnd(21) / 10 - 1; h.u = rnd(21) / 10 - 1; h.b = rnd(64); } }
      sim.step(STEP, input);
      if (i % 25) continue;
      const s = sim.snapshot(), text = JSON.stringify(s);
      assert.deepEqual(JSON.parse(text), s); assert.ok(!/null/.test(JSON.stringify([s.a, s.b])), 'no NaN'); assert.ok(text.length < 1500, text.length + ' bytes');
      for (const [x, z] of s.a) assert.ok(Math.abs(x) <= L + 3 && Math.abs(z) <= W + 3);
      assert.ok(Math.abs(s.b[0]) <= L + 5 && Math.abs(s.b[2]) <= W + 5);
    }
  }
});
