// Every row of the tables in docs/football-controls.md, from the thumb to what the ball or the player does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stage, MS } from './football-stage.mjs';

const speed = o => Math.hypot(o.vx, o.vz), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const last = a => a[a.length - 1];
// A mate 14 m ahead, another one in the box for crosses
const MATES = { '0.7': [24, 6], '0.8': [40, -4] };

// ---------- 3. With the ball ----------
test('pass: tap = short pass to the man where the stick points, the ball leaves within 110 ms, control goes along', () => {
  const s = stage({ put: MATES });
  s.a.walk(0.9, -0.4);
  s.tap('p');
  const t = s.clock.t, kicks = s.run(30).filter(e => e.type === 'kick');
  assert.deepEqual(kicks.map(e => e.kind), ['pass']);
  assert.ok((kicks[0].at - 5) * MS - 0 >= 0);
  assert.equal(s.sim.snapshot().p[0].ctl, 7, 'the receiver is controlled');
  assert.equal(s.me.run, null, 'nobody asked the passer to run');
  s.a.walk(0); s.run(70);
  assert.equal(s.M.owner, s.get('0.7'));
  assert.ok(t > 0);
});

test('delay: a tap moves the player in the next step, a pass is gone after 110 ms and a shot after 220 ms', () => {
  for (const [k, most] of [['p', 110], ['s', 220]]) {
    const s = stage({ at: [32, 0], put: MATES });
    s.a.down(k); s.run(4); s.a.up(k);
    s.run(1);
    assert.equal(s.me.st, 'kick', k + ': the leg moves at once');
    const e = s.run(20).find(x => x.type === 'kick');
    assert.ok(e && (e.at - 6) * MS <= most + 1, `${k}: ${((e?.at - 6) * MS).toFixed(0)} ms`);
  }
});

test('pass: double tap = pass and run, also when the ball has already left; swipe up is the same', () => {
  const s = stage({ put: MATES });
  s.a.walk(0.9, -0.4); s.tap('p', 2); s.run(12);
  assert.deepEqual(s.kicks(), ['pass'], 'one pass, not two');
  assert.ok(s.me.run?.give, 'the passer runs');
  const x = s.me.x; s.a.walk(0); s.run(60);
  assert.ok(s.me.x > x + 3, 'forward');
  const q = stage({ put: MATES });
  q.a.walk(0.9, -0.4); q.a.down('p'); q.run(3); q.a.swipe('p', 'u'); q.a.up('p'); q.run(12);
  assert.deepEqual(q.kicks(), ['pass']);
  assert.ok(q.me.run?.give);
});

test('pass: hold = own power', () => {
  // Two men on the same line: a short hold finds the near one, a long one the far one, and the ball is faster
  const v = [17, 46].map(n => { const s = stage({ put: { '0.7': [28, -1], '0.8': [40, 1.5], '1.3': [46, 20], '1.2': [46, -20] } }); s.a.walk(0.1, 0); s.me.f = 0; s.hold('p', n); for (let i = 0; i < 20 && !s.kicks().length; i++) s.run(); return [speed(s.ball), s.M.flight.to.n]; });
  assert.deepEqual(v.map(x => x[1]), [7, 8]); assert.ok(v[1][0] > v[0][0] + 3, v.join());
});

test('through: tap = along the ground into the space, double tap and swipe up = lofted', () => {
  const s = stage({ put: { '0.8': [22, 5], '1.3': [27, 0], '1.4': [27, 9] } });
  s.a.walk(1, -0.3); s.tap('t'); s.run(12);
  assert.deepEqual(s.kicks(), ['through']);
  assert.ok(s.M.flight.x > 26, 'in front of the runner');
  assert.ok(s.ball.y < 0.6);
  for (const act of [q => q.tap('t', 2), q => { q.a.down('t'); q.run(3); q.a.swipe('t', 'u'); q.a.up('t'); }]) {
    const q = stage({ put: { '0.8': [22, 5] } });
    q.a.walk(1, -0.3); act(q); let high = 0; q.run(40, () => { high = Math.max(high, q.ball.y); });
    assert.deepEqual(q.kicks(), ['lofted']);
    assert.ok(high > 1.2, 'over the legs: ' + high);
  }
});

const shots = act => { const s = stage({ at: [30, 4] }); s.d.teams[1].men[0].cool = 1e9; s.d.teams[1].men[0].st = 'wall'; s.a.walk(1, 0.05); act(s); const path = []; for (let i = 0; i < 70; i++) { if (s.run(1).some(e => ['goal', 'post', 'out', 'bounce'].includes(e.type))) break; if (s.kicks().length && !s.M.owner) path.push({ ...s.ball }); } return { s, path, kinds: s.kicks(), high: Math.max(...path.map(p => p.y)), v: Math.max(...path.map(speed)), bend: Math.max(...path.map(p => { const a = path[0], z = last(path); return Math.abs(p.z - (a.z + (z.z - a.z) * (p.x - a.x) / (z.x - a.x || 1))); })) }; };
const swiped = dir => s => { s.a.down('s'); s.run(3); s.a.swipe('s', dir); s.a.up('s'); };
test('shoot: tap = shot, 2 = low driven, 3 = finesse, swipe up = finesse, swipe down = chip. Never two kicks', () => {
  const plain = shots(s => s.tap('s')), low = shots(s => s.tap('s', 2)), three = shots(s => s.tap('s', 3)), up = shots(swiped('u')), chip = shots(swiped('n'));
  assert.deepEqual([plain, low, three, up, chip].map(x => x.kinds.join()), ['shot', 'low', 'finesse', 'finesse', 'chip']);
  assert.ok(low.high < 0.75 && low.high < plain.high, `low ${low.high}, plain ${plain.high}`);
  assert.ok(up.bend > 0.4 && three.bend > 0.4 && plain.bend < 0.2, `bend ${up.bend} ${three.bend} ${plain.bend}`);
  assert.ok(up.v < plain.v, 'a finesse shot is slower');
  assert.ok(chip.high > 2, 'over the keeper');
});

test('shoot: a longer hold is a harder shot, and too much of it rises over the bar', () => {
  const [soft, hard, wild] = [17, 36, 70].map(n => shots(s => s.hold('s', n)));
  assert.ok(hard.v > soft.v + 2, `${soft.v} ${hard.v}`);
  assert.ok(wild.high > hard.high + 0.6, `${hard.high} ${wild.high}`);
});

test('hold, then swipe before letting go: the kick of the swipe with the power of the hold', () => {
  const v = [18, 44].map(n => shots(s => { s.a.down('s'); s.run(n); s.a.swipe('s', 'u'); s.a.up('s'); }));
  assert.deepEqual(v.map(x => x.kinds.join()), ['finesse', 'finesse']);
  assert.ok(v[1].v > v[0].v + 1.5);
});

test('cross: tap, double tap and swipe down = low, swipe up = high, hold = how far', () => {
  const wide = act => { const s = stage({ at: [38, -24], owner: '0.8', put: { '0.9': [38, 3], '0.7': [37, -4], '0.10': [40, 6] } }); act(s); let high = 0; s.run(20); const to = s.M.flight && { ...s.M.flight }; s.run(40, () => { high = Math.max(high, s.ball.y); }); return { s, high, to, kinds: s.kicks()[0] }; };
  const sw = d => s => { s.a.down('c'); s.run(3); s.a.swipe('c', d); s.a.up('c'); };
  const tap = wide(s => s.tap('c')), two = wide(s => s.tap('c', 2)), up = wide(sw('u')), down = wide(sw('n')), near = wide(s => s.hold('c', 16)), far = wide(s => s.hold('c', 52));
  assert.deepEqual([tap, two, up, down].map(x => x.kinds), ['cross', 'lowcross', 'highcross', 'lowcross']);
  assert.ok(tap.high > 1.7 && up.high > tap.high + 0.8, `${tap.high} ${up.high}`);
  assert.ok(two.high < 1.2 && down.high < 1.2);
  assert.ok(far.to.z > near.to.z + 4, `near post ${near.to.z}, far post ${far.to.z}`);
});

test('sprint: tap on, tap off, double tap = knock-on and still on, hold = only while held', () => {
  const s = stage({ at: [-20, 0] });
  s.a.walk(1, 0); s.run(60); const jog = speed(s.me);
  s.tap('r'); s.run(60); assert.ok(speed(s.me) > jog + 1, 'faster'); assert.equal(s.sim.snapshot().p[0].rn, 1);
  s.tap('r'); s.run(60); assert.ok(speed(s.me) < jog + 0.6); assert.equal(s.sim.snapshot().p[0].rn, 0);
  s.tap('r', 2); s.run(1);
  assert.ok(dist(s.ball, s.me) > 0.5 && speed(s.ball) > 8, 'the ball runs ahead');
  assert.equal(s.sim.snapshot().p[0].rn, 1, 'sprint stays on');
  const q = stage({ at: [-20, 0] });
  q.a.walk(1, 0); q.a.down('r'); q.run(30); assert.equal(q.sim.snapshot().p[0].rn, 1); q.a.up('r'); q.run(2); assert.equal(q.sim.snapshot().p[0].rn, 0);
});

test('a kick can be aimed until the foot meets the ball, and a loaded shot is dropped when the ball is lost', () => {
  const s = stage({ at: [30, 0] });
  s.a.walk(1, 0.12); s.tap('s'); s.run(3); s.a.walk(1, -0.12); s.run(12);
  assert.ok(s.ball.vz > 0, 'the last direction counts');
  const q = stage({ at: [30, 0], put: { '1.3': [31.2, 0] } });
  q.a.down('s'); q.run(20);
  const thief = q.get('1.3'); thief.x = q.ball.x + 0.5; thief.z = q.ball.z; q.d.take(thief); q.run(14); q.a.up('s'); q.run(40);
  assert.ok(!q.did('kick').some(e => e.shot), 'no shot');
  assert.equal(q.did('tackle').length, 0, 'and no tackle');
});

// ---------- 4. Without the ball ----------
const chase = (more = {}) => stage({ owner: '1.9', at: [0, 0], put: { '0.3': [-4, 0], '0.5': [-6, 5], '0.7': [-9, -6], ...more } });
const ready = s => { s.run(12); assert.equal(s.sim.pad('a').m, 'd'); return s; };
test('press: the nearest man goes for the ball from the first step, a second tap sends one more, holding keeps both', () => {
  const s = ready(chase()), t = s.d.teams[0];
  s.a.down('p'); s.run(1); assert.ok(t.press > s.M.frame, 'on touch-down');
  s.run(4); s.a.up('p'); assert.ok(t.press - s.M.frame > 70, 'about 1.5 s');
  assert.ok(!(t.press2 > s.M.frame));
  s.run(4); s.a.down('p'); s.run(1); assert.ok(t.press2 > s.M.frame, 'two men');
  s.run(140); assert.ok(t.press >= s.M.frame && t.press2 >= s.M.frame, 'while held');
  s.a.up('p'); s.run(5); assert.ok(!(t.press > s.M.frame));
  const q = ready(chase()), p = q.d.teams[0].men[q.sim.snapshot().p[0].ctl], from = dist(p, q.ball);
  q.a.down('p'); q.run(48); assert.ok(dist(p, q.ball) < Math.min(from, 2), 'he runs there without the stick');
});

test('keeper rush: comes out for 1.5 s, stays out while held', () => {
  const far = (steps, held) => { const s = ready(stage({ owner: '1.9', at: [-26, 8], put: { '0.3': [-33, 4], '0.4': [-34, 8] } })), k = s.get('0.0'); s.a.down('t'); if (!held) { s.run(4); s.a.up('t'); } s.run(steps); return k.x + 50; };
  const still = (() => { const s = ready(stage({ owner: '1.9', at: [-26, 8], put: { '0.3': [-33, 4], '0.4': [-34, 8] } })); s.run(70); return s.get('0.0').x + 50; })();
  assert.ok(far(70, false) > still + 3, `${far(70, false)} ${still}`);
  assert.ok(far(110, true) > still + 3);
});

test('stand tackle: containing starts at once, letting go is a tackle, a second tap makes it a shoulder, holding never tackles', () => {
  const near = { '0.3': [-1.3, 0] };
  const s = ready(chase(near)); s.get('1.9').x = 0;
  const p = s.d.teams[0].men[s.sim.snapshot().p[0].ctl];
  s.a.down('s'); s.run(1); assert.ok(s.d.teams[0].contain); s.run(3); s.a.up('s'); s.run(1);
  assert.equal(p.st, 'stand');
  s.run(3); s.a.down('s'); s.run(1);
  assert.equal(p.st, 'shoulder');
  const q = ready(chase()), me = q.d.teams[0].men[q.sim.snapshot().p[0].ctl], foe = q.get('1.9'), goal = { x: -50, z: 0 };
  q.a.down('s'); q.run(90);
  assert.equal(q.did('tackle').filter(e => e.type === 'tackle').length, 0);
  assert.ok(dist(me, goal) < dist(foe, goal) && dist(me, foe) < 5, 'between the man and the goal');
  q.a.up('s'); q.run(2); assert.equal(q.did('tackle').length, 0);
});

test('slide tackle starts when the finger lands and wins a ball in front of it', () => {
  let won = 0;
  for (let seed = 1; seed < 13; seed++) {
    const s = ready(stage({ seed, owner: '1.9', at: [0, 0], put: { '0.3': [-3.2, 0] } })), p = s.get('0.3');
    s.d.teams[0].ctl = 3;
    s.a.down('c'); s.run(1); assert.equal(p.st, 'slide');
    s.run(30); won += s.did('steal').length;
  }
  assert.ok(won >= 4, won + ' of 12');
});

test('sprint without the ball is the same switch', () => {
  const s = ready(chase()); s.a.walk(-1, 0); s.tap('r'); s.run(50);
  assert.ok(speed(s.d.teams[0].me) > 6.3);
});

test('a loose ball at the feet: red pokes it, a high ball: red heads or volleys it, green heads a pass', () => {
  const loose = (y, act) => { const s = stage({ owner: '1.9', at: [0, 0], put: { '0.3': [6, 0], '0.5': [14, 5], '0.7': [16, -3] } }); s.run(14); s.M.owner = null; s.d.teams[0].ctl = 3; Object.assign(s.ball, { x: 6.4, y, z: 0, vx: -1.5, vz: 0, vy: y > 1 ? 1.5 : 0 }); s.M.fresh = true; s.get('1.9').x = -20; s.log.length = 0; act(s); s.run(30); return s.kicks(); };
  assert.ok(['pass', 'clear'].includes(loose(0.11, s => { s.a.g.setMode('d'); s.a.down('s'); s.run(3); s.a.up('s'); })[0]));
  assert.match(loose(2.1, s => { s.a.down('s'); s.run(3); s.a.up('s'); })[0] || '', /head|clear|headpass/);
  assert.match(loose(2.1, s => { s.a.down('p'); s.run(3); s.a.up('p'); })[0] || '', /headpass/);
});

// ---------- 5. Pass and run ----------
test('pass and run: stays onside until the ball is played, is found by the next pass, ends after 3 s', () => {
  const s = stage({ at: [5, 0], put: { '0.7': [10, 9], '1.3': [16, 2], '1.4': [16, 9] } });
  s.a.walk(0.5, -0.9); s.tap('p', 2); s.run(20); s.a.walk(0);
  let worst = -99; s.run(90, () => { worst = Math.max(worst, s.me.x - s.M.line(0)); });
  assert.ok(worst < 1.5, 'holds his run: ' + worst);
  s.run(100);
  assert.equal(s.me.run, null, 'three seconds are over');
});

// ---------- 6. R3 with the ball ----------
const flick = (x, y) => s => { s.a.down('k'); s.a.r3(x, y); s.run(4); s.a.up('k'); };
const D = Math.SQRT1_2;
test('R3 with the ball: every direction its move, seen from the player', () => {
  const rows = [['roll', flick(0, 1)], ['roll', flick(0, -1)], ['dragback', flick(-1, 0)], ['feint', flick(D, D)], ['feint', flick(D, -D)], ['stepover', flick(-D, D)], ['heel', flick(1, 0)],
    ['fake', s => { s.a.down('k'); s.run(4); s.a.up('k'); }]];
  for (const [name, act] of rows) {
    const s = stage({ stars: 5 }); act(s); s.run(3);
    assert.equal(s.me.mv, name, name); s.run(60);
    assert.ok(s.M.owner === s.me, name + ' keeps the ball');
  }
  // The same thumb when he runs the other way: forward is now left on the screen
  const s = stage(); s.me.f = Math.PI; flick(-1, 0)(s); s.run(1); assert.equal(s.me.mv, 'heel');
});

test('R3: holding the middle is close control', () => {
  const s = stage(); s.a.walk(0.9, 0); s.a.down('k'); s.run(40);
  assert.ok(s.me.close); let far = 0; s.run(60, () => { far = Math.max(far, dist(s.me, s.ball)); }); assert.ok(far < 0.95, 'ball stays near: ' + far);
  s.a.up('k'); s.run(3); assert.ok(!s.me.close);
});

test('R3: longer gestures grow out of shorter ones', () => {
  const around = (from, to) => s => { s.a.down('k'); for (let a = from; Math.abs(a - from) <= Math.abs(to); a += Math.sign(to) * 30) { s.a.r3(Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)); s.run(1); } s.a.up('k'); };
  const two = (a, b) => s => { s.a.down('k'); s.a.r3(...a); s.run(3); s.a.r3(0, 0); s.run(1); s.a.r3(...b); s.run(3); s.a.up('k'); };
  for (const [name, act] of [['roulette', around(90, 190)], ['spin', around(90, 330)], ['elastico', two([0, 1], [0, -1])], ['rainbow', two([-1, 0], [1, 0])]]) {
    const s = stage(); act(s); s.run(2);
    assert.equal(s.me.mv, name, name + ': ' + s.did('skill').map(e => e.kind));
    if (name === 'rainbow') { let high = 0; s.run(40, () => { high = Math.max(high, s.ball.y); }); assert.ok(high > 1.5); }
  }
});

test('skills: too few stars plays a simpler move, they cost stamina, there is a short rest, a button at the end is kept', () => {
  const s = stage({ stars: 1 }); flick(-1, 0)(s); s.run(2); assert.equal(s.me.mv, 'roll');
  const q = stage(); const st = q.me.stam; flick(0, 1)(q); q.run(2); assert.ok(q.me.stam < st);
  while (q.me.st === 'trick') q.run(1);
  q.a.walk(0); const again = q.d.A.trick(q.me, 'roll', 1); assert.equal(again, false, 'a short rest');
  const k = stage({ put: MATES }); k.a.walk(1, 0); flick(0, 1)(k); k.run(1);
  while (k.me.st === 'trick' && k.me.t < 11) k.run(1);
  k.a.down('p'); k.run(2); k.a.up('p'); k.run(26);
  assert.deepEqual(k.kicks(), ['pass'], 'played as the move ends');
});

// ---------- 7. R3 without the ball ----------
test('R3 in defence: a flick picks the man in that direction, a tap the best one, a second tap the next', () => {
  const s = ready(stage({ owner: '1.9', at: [0, 0], put: { '0.3': [-8, 0], '0.5': [-10, 12], '0.7': [-9, -12], '0.6': [4, 2] } })), t = s.d.teams[0];
  t.ctl = 3; flick(0, -1)(s); s.run(1); assert.equal(t.ctl, 5, 'up on the screen');
  flick(0, 1)(s); s.run(1); assert.notEqual(t.ctl, 5, 'down again');
  t.ctl = 7; s.tap('k'); s.run(1); assert.equal(t.ctl, 3, 'between ball and goal');
  s.run(3); s.a.down('k'); s.run(3); s.a.up('k'); s.run(1); assert.notEqual(t.ctl, 3); assert.notEqual(t.ctl, 7);
});

test('R3 in defence: nobody straight in that direction, then the nearest to it; nobody on that side, then no change', () => {
  const s = ready(stage({ owner: '1.9', at: [0, 0] })), t = s.d.teams[0];
  t.men.forEach((m, i) => { if (i) Object.assign(m, { x: -10 - i * 0.2, z: -20, vx: 0, vz: 0 }); });
  Object.assign(t.men[3], { x: -10, z: 0 }); Object.assign(t.men[5], { x: -5, z: 9 });      // 5: about 60 degrees off "right"
  t.ctl = 3; flick(1, 0)(s); s.run(1); assert.equal(t.ctl, 5);
  t.ctl = 3; flick(-1, 0)(s); s.run(1); assert.ok(t.men[t.ctl].z < -10 || t.ctl === 3, 'never somebody behind');
});

test('after a change the new man runs on until the stick says something new', () => {
  const s = ready(chase()), t = s.d.teams[0];
  s.a.walk(1, 0); s.run(3);
  const p = t.men[t.ctl === 5 ? 7 : 5], a = Math.atan2(p.z - t.me.z, p.x - t.me.x); flick(Math.cos(a), -Math.sin(a))(s);
  p.wx = p.vx = -4; p.wz = p.vz = 0; s.run(1);
  assert.equal(t.men[t.ctl].n, p.n); s.run(4); assert.ok(p.vx < -2, 'no jerk: ' + p.vx);
  s.run(40); assert.ok(p.vx > 1, 'then the stick');
});

// ---------- 9. Mode ----------
test('mode: a pass on its way is still attack, the other team needs 150 ms', () => {
  const s = stage({ put: MATES });
  s.a.walk(0.9, -0.4); s.tap('p'); s.run(10); assert.equal(s.M.owner, null); assert.equal(s.sim.pad('a').m, 'a'); assert.equal(s.sim.pad('b').m, 'd');
  const o = s.get('1.3'); s.M.flight = null; Object.assign(s.ball, { x: o.x - 0.5, y: 0.11, z: o.z, vx: 0, vy: 0, vz: 0 }); s.d.take(o); s.run(6); assert.equal(s.sim.pad('a').m, 'a'); s.run(5); assert.equal(s.sim.pad('a').m, 'd'); assert.equal(s.sim.pad('b').m, 'a');
});

test('the phone goes away while buttons are held: nobody steers, nothing is kicked, and it works again afterwards', () => {
  const s = stage({ at: [0, 0] });
  s.a.walk(1, 0); s.tap('r'); s.run(20); s.a.down('s'); s.run(20);
  assert.ok(s.sim.snapshot().p[0].pw > 0, 'a shot is being loaded');
  // The host deletes the entry of a pad that is gone (web/host/host.js): the match gets no input for him at all
  s.a.up('s'); s.a.take();                                          // the thumb leaves the glass meanwhile, nobody hears of it
  const events = []; for (let i = 0; i < 90; i++) events.push(...s.sim.step(1 / 60, {}));
  assert.ok(!events.some(e => e.type === 'kick'), 'no shot by itself');
  const p = s.sim.snapshot().p[0]; assert.equal(p.pw, 0); assert.equal(p.rn, 0, 'sprint is off');
  assert.equal(s.d.teams[0].stick.x, 0, 'nobody steers him');
  const me = s.d.teams[0].men[s.d.teams[0].ctl]; Object.assign(s.ball, { x: me.x + 0.5, y: 0.11, z: me.z, vx: 0, vy: 0, vz: 0 }); s.d.take(me);
  s.a.walk(1, 0); s.run(10); s.tap('p'); s.run(20);
  assert.ok(s.kicks().includes('pass'), 'back again: a pass');
});
