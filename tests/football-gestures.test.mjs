// Football's gestures on an artificial clock, and their way to the match: messages, repeats, late ones, bad ones, gamepads
import test from 'node:test';
import assert from 'node:assert/strict';
import { BITS, createGamepadInput, createGestures, createInput, SETTINGS, swipeDistance } from '../controllers/football/gestures.js';
import { cleanInput, nextInputs, queueInput } from '../web/host/inputs.js';

// A finger and a clock. log(): what came out since the last call, without the numbers
function rig(mode = 'a') {
  const out = [], g = createGestures({ mode, emit: e => out.push(e) });
  const r = {
    g, t: 1000, all: out,
    wait(ms) { for (const end = r.t + ms; r.t < end;) { r.t = Math.min(end, r.t + 8); g.tick(r.t); } return r; },
    tap(key, ms = 70) { g.down(key, r.t); r.wait(ms); g.up(key, r.t); return r; },
    swipe(key, dx, dy, { hold = 0, ms = 60 } = {}) {
      g.down(key, r.t); r.wait(hold);
      for (let i = 1; i <= 4; i++) { r.wait(ms / 4); g.move(key, dx * i / 4, dy * i / 4, r.t); }
      g.up(key, r.t);
      return r;
    },
    // R3 through a list of [angle, radius] in steps of `ms`
    stick(list, ms = 16) { for (const [a, d] of list) { g.stick(Math.cos(a * Math.PI / 180) * d, Math.sin(a * Math.PI / 180) * d, r.t); r.wait(ms); } return r; },
    flick(a) { return r.stick([[a, 0.4], [a, 0.9], [a, 0.95], [a, 0.4], [a, 0]]); },
    arc(from, by, ms = 12) { const steps = Math.ceil(Math.abs(by) / 15); r.stick([[from, 0.5]], ms); return r.stick(Array.from({ length: steps + 1 }, (_, i) => [from + by * i / steps, 1]), ms).stick([[from + by, 0]], ms); },
    log: () => out.splice(0).map(([, key, kind, m, count, value]) => key + kind + (count > 1 ? count : '') + (value && 'eunofqw'.includes(kind) ? ':' + value : '') + (m === mode ? '' : '!' + m)),
  };
  return r;
}
const KICKS = ['p', 't', 's', 'c'];

test('a tap, two taps and three taps: each touch says at once what it is, and no row plays twice', () => {
  for (const key of KICKS) {
    const r = rig().tap(key);
    assert.deepEqual(r.log(), [key + 'd', key + 't']);
    r.wait(100).tap(key);
    assert.deepEqual(r.log(), [key + 'd2', key + 't2']);
    r.wait(100).tap(key);
    assert.deepEqual(r.log(), key === 's' ? ['sd3', 'st3'] : [key + 'd', key + 't'], 'only shoot has a third tap');
    r.wait(SETTINGS.multi + 20).tap(key);
    assert.deepEqual(r.log(), [key + 'd', key + 't'], 'later is a new row');
  }
  const four = rig().tap('s').wait(90).tap('s').wait(90).tap('s').wait(90).tap('s').log();
  assert.deepEqual(four, ['sd', 'st', 'sd2', 'st2', 'sd3', 'st3', 'sd', 'st']);
});

test('a hold says when it starts and how long it was, and letting go never taps', () => {
  for (const key of KICKS) {
    const r = rig();
    r.g.down(key, r.t); r.wait(SETTINGS.hold - 10);
    assert.deepEqual(r.log(), [key + 'd']);
    r.wait(20);
    assert.deepEqual(r.log(), [key + 'h']);
    r.wait(390); r.g.up(key, r.t);
    assert.deepEqual(r.log(), [key + 'e:650']);
    r.wait(50).tap(key);
    assert.deepEqual(r.log(), [key + 'd', key + 't'], 'a tap after a hold is a first tap');
  }
  // The clock stood still while it was held (a busy page): still a hold
  const late = rig();
  late.g.down('s', 1000); late.g.up('s', 1600);
  assert.deepEqual(late.log(), ['sd', 'sh', 'se:600']);
});

test('eight swipes, only far enough, also at the end of a hold with its power', () => {
  const dirs = { r: [1, 0], nr: [0.7, 0.7], n: [0, 1], nl: [-0.7, 0.7], l: [-1, 0], ul: [-0.7, -0.7], u: [0, -1], ur: [0.7, -0.7] };
  for (const [dir, [x, y]] of Object.entries(dirs)) {
    const r = rig().swipe('s', x * 40, y * 40);
    assert.deepEqual(r.log(), ['sd', 's' + dir], dir);
    r.wait(50).tap('s');
    assert.deepEqual(r.log(), ['sd', 'st'], 'a tap after a swipe is a first tap');
  }
  assert.deepEqual(rig().swipe('s', 0, -12).log(), ['sd', 'st'], 'a small shake is a tap');
  assert.deepEqual(rig().swipe('s', 0, -40, { hold: 500 }).log(), ['sd', 'sh', 'su:560']);
  // The same with the few points a phone really sends: a thumb at rest is silent
  const rest = rig();
  rest.g.down('s', rest.t); rest.wait(400);
  for (const y of [14, 28]) { rest.wait(16); rest.g.move('s', 0, y, rest.t); }
  rest.g.up('s', rest.t);
  assert.deepEqual(rest.log(), ['sd', 'sh', 'sn:432']);
  // A thumb that drifts slowly while loading did not swipe
  const slow = rig();
  slow.g.down('s', slow.t);
  for (let i = 0; i < 50; i++) { slow.wait(20); slow.g.move('s', 0, -i * 0.8, slow.t); }
  slow.g.up('s', slow.t);
  assert.deepEqual(slow.log(), ['sd', 'sh', 'se:1000']);
  // Up, and back to where it began: changed his mind
  const back = rig();
  back.g.down('s', back.t);
  for (const y of [-15, -40, -20, -4]) { back.wait(30); back.g.move('s', 0, y, back.t); }
  back.g.up('s', back.t);
  assert.deepEqual(back.log(), ['sd', 'st']);
  assert.equal(swipeDistance(390), 20); assert.equal(swipeDistance(200), 16); assert.equal(swipeDistance(900), 34);
});

test('two fingers at once do not disturb each other', () => {
  const r = rig();
  r.g.down('r', r.t); r.wait(60); r.g.down('p', r.t); r.wait(60); r.g.up('p', r.t); r.wait(40); r.g.down('p', r.t); r.wait(200);
  r.g.move('p', 0, -30, r.t); r.wait(10); r.g.up('p', r.t); r.g.up('r', r.t);
  assert.deepEqual(r.log(), ['rd', 'pd', 'pt', 'pd2', 'rh', 'pu2', 're:370']);
});

test('a gesture keeps the mode it began in, and a change of mode starts a new row of taps', () => {
  const r = rig();
  r.g.down('s', r.t); r.wait(300); r.g.setMode('d'); r.wait(100); r.g.up('s', r.t);
  assert.deepEqual(r.log(), ['sd', 'sh', 'se:400']);
  assert.ok(r.all.every(g => g[3] === 'a'));
  r.tap('s');
  r.g.setMode('a'); r.wait(50).tap('s');
  assert.deepEqual(r.log(), ['sd!d', 'st!d', 'sd', 'st']);
  assert.deepEqual(rig('d').tap('c').wait(60).tap('c').log(), ['cd', 'ct', 'cd', 'ct'], 'slide has no double tap');
});

test('sprint: on and off by taps, only while held, knock-on, and off by itself', () => {
  const r = rig(), on = () => r.g.sprint;
  r.g.walk(1, 0, r.t);
  r.g.down('r', r.t); assert.equal(on(), true, 'at once'); r.wait(80); r.g.up('r', r.t); assert.equal(on(), true);
  r.wait(500).tap('r'); assert.equal(on(), false);
  r.wait(100).tap('r'); assert.equal(on(), true, 'the second tap is a knock-on and leaves it on');
  assert.deepEqual(r.log(), ['rd', 'rt', 'rd', 'rt', 'rd2', 'rt2']);
  for (const before of [true, false]) {
    if (on() !== before) r.wait(400).tap('r');
    r.wait(400); r.g.down('r', r.t); r.wait(100); assert.equal(on(), true); r.wait(300); assert.equal(on(), true); r.g.up('r', r.t);
    assert.equal(on(), false, 'off after a hold, whatever it was before');
  }
  r.wait(400).tap('r');
  r.g.walk(0, 0, r.t); r.wait(380); assert.equal(on(), true); r.wait(40); assert.equal(on(), false, 'the stick was let go');
  r.g.walk(1, 0, r.t); r.tap('r').wait(3000); assert.equal(on(), true, 'running straight on without moving the thumb');
  r.g.calm(); assert.equal(on(), false);
});

test('R3: a flick counts back in the middle or after a rest at the edge, in every direction', () => {
  for (let a = 0; a < 360; a += 45) {
    const r = rig().flick(a);
    assert.deepEqual(r.log(), ['kf' + (a ? ':' + a : '')]);
    r.wait(600).stick([[a, 1]], 200);
    assert.deepEqual(r.log(), ['kf' + (a ? ':' + a : '')], 'rest at the edge');
    r.stick([[a + 90, 1]], 300);
    assert.deepEqual(r.log(), [], 'once for each push');
  }
  assert.deepEqual(rig().stick([[0, 0.3], [0, 0.34], [0, 0]]).wait(200).log(), [], 'not pushed far enough');
});

test('R3: opposite flicks, half and whole circles both ways', () => {
  assert.deepEqual(rig().flick(180).flick(0).log(), ['kf:180', 'ko:180']);
  assert.deepEqual(rig().flick(0).flick(180).log(), ['kf', 'ko']);
  assert.deepEqual(rig().flick(90).flick(270).log(), ['kf:90', 'ko:90']);
  assert.deepEqual(rig().flick(180).wait(SETTINGS.sequence + 40).flick(0).log(), ['kf:180', 'kf'], 'too late for a pair');
  assert.deepEqual(rig().flick(180).flick(90).log(), ['kf:180', 'kf:90']);
  // So fast through the middle that the screen never saw it there
  assert.deepEqual(rig().stick([[180, 0.9], [180, 1], [0, 0.9], [0, 1], [0, 0]]).log(), ['kf:180', 'ko:180']);
  for (const by of [1, -1]) {
    const turn = by < 0 ? 1000 : 0;
    assert.deepEqual(rig().arc(90, 190 * by).log(), ['kq:' + (90 + turn)]);
    assert.deepEqual(rig().arc(90, 340 * by).log(), ['kq:' + (90 + turn), 'kw:' + (90 + turn)]);
  }
  assert.deepEqual(rig().arc(0, 100).log().length, 1, 'less than half a circle is a flick');
});

test('R3: tap and hold only in the middle', () => {
  const r = rig();
  const thumb = (ms, list) => { r.g.press(r.t); if (list) r.stick(list); r.wait(ms); r.g.release(r.t); return r.log(); };
  assert.deepEqual(thumb(80), ['kt']);
  r.wait(80); assert.deepEqual(thumb(80), ['kt2']);
  r.wait(300); assert.deepEqual(thumb(500), ['kh', 'ke:500']);
  r.wait(300); assert.deepEqual(thumb(10, [[0, 0.1], [0, 0.6], [0, 0.9], [0, 0.1]]), ['kf'], 'a stick that left the middle does not tap');
  r.wait(300); r.g.press(r.t); r.wait(300); r.stick([[90, 0.5], [90, 1], [90, 0]]); r.g.release(r.t);
  assert.deepEqual(r.log(), ['kh', 'ke:300', 'kf:90'], 'a hold ends when the stick is pushed');
});

test('R3 without the ball: one flick for one player, no circles, and nothing when the ball changed sides meanwhile', () => {
  assert.deepEqual(rig('d').flick(180).flick(0).log(), ['kf:180', 'kf']);
  assert.deepEqual(rig('d').arc(90, 340).log().length, 1);
  const r = rig('d');
  r.g.press(r.t); r.stick([[0, 0.4]]); r.g.setMode('a'); r.stick([[0, 1], [0, 1]], 200);
  assert.deepEqual(r.log(), []);
  r.stick([[0, 0], [0, 0.6], [0, 1]], 100);
  assert.deepEqual(r.log(), ['kf!a'], 'again after the middle');
});

test('R3 without the ball is a button too: a slow press and a thumb that rolls a little still count', () => {
  const thumb = (ms, list = []) => { const r = rig('d'); r.g.press(r.t); r.stick(list); r.wait(ms); r.g.release(r.t); return r.log(); };
  assert.deepEqual(thumb(80), ['kt']);
  assert.deepEqual(thumb(450), ['kt'], 'slow');
  assert.deepEqual(thumb(60, [[40, 0.2], [40, 0.32], [40, 0.3]]), ['kt'], 'rolled');
  assert.deepEqual(thumb(60, [[180, 0.3], [180, 0.8], [180, 0.9]]), ['kf:180'], 'pushed: only the direction');
  assert.deepEqual(thumb(900), [], 'a thumb that only rests there');
});

test('a cancelled touch plays nothing and leaves nothing on', () => {
  const r = rig();
  r.g.walk(1, 0, r.t); r.g.down('r', r.t); r.g.down('s', r.t); r.g.press(r.t); r.wait(300); r.stick([[0, 0.9]]);
  r.log();
  r.g.reset();
  assert.deepEqual(r.log().sort(), ['kx', 'rx', 'sx']);
  assert.equal(r.g.sprint, false);
  r.g.up('s', r.t); r.g.up('r', r.t); r.g.release(r.t); r.wait(500);
  assert.deepEqual(r.log(), []);
  r.g.down('p', r.t); r.g.cancel('p'); r.wait(50).tap('p');
  assert.deepEqual(r.log(), ['pd', 'px', 'pd', 'pt']);
});

test('numbers only go up, and random fingers never break it', () => {
  let seed = 5;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, keys = ['p', 't', 's', 'c', 'r'];
  const r = rig(); let last = 0;
  for (let i = 0; i < 20000; i++) {
    const key = keys[Math.floor(rnd() * 5)];
    [() => r.g.down(key, r.t), () => r.g.up(key, r.t), () => r.g.move(key, rnd() * 90 - 45, rnd() * 90 - 45, r.t), () => r.g.stick(rnd() * 2 - 1, rnd() * 2 - 1, r.t),
      () => r.g.press(r.t), () => r.g.release(r.t), () => r.g.walk(rnd() * 2 - 1, 0, r.t), () => rnd() < 0.1 && r.g.reset(), () => rnd() < 0.3 && r.g.setMode(rnd() < 0.5 ? 'a' : 'd'), () => r.wait(rnd() * 120)][Math.floor(rnd() * 10)]();
    for (const g of r.all.splice(0)) { assert.equal(g[0], last + 1); last = g[0]; assert.ok(g.slice(4).every(Number.isInteger), g.join()); }
  }
  assert.ok(last > 1000);
});

// ---------- The way to the match ----------
test('the message repeats its latest gestures, and the host plays every number once, all of them in one step', () => {
  const sent = [], input = createInput({ onInput: v => sent.push(v) }), g = input.gestures;
  input.walk(1, 0, 0);
  input.act(10, () => g.down('p', 10)); input.act(60, () => g.up('p', 60)); input.act(65, () => g.down('s', 65)); input.act(90, () => g.up('s', 90));
  const inputs = {};
  for (const m of [sent[2], sent[1], sent[4], sent[4], sent[3]]) queueInput(inputs, 'a', cleanInput(JSON.parse(JSON.stringify(m))));     // late and repeated
  assert.deepEqual(nextInputs(inputs).a.g.map(e => e[1] + e[2]), ['pd', 'pt', 'sd', 'st']);
  queueInput(inputs, 'a', cleanInput(sent[4]));
  assert.deepEqual(nextInputs(inputs).a.g, []);
  input.tick(3000);
  input.walk(0.5, 0, 3010);
  assert.deepEqual(sent.at(-1).g, [], 'old ones are not repeated for ever');
  // A lost message: the next one still brings its gestures
  input.act(3100, () => g.down('t', 3100)); input.act(3150, () => g.up('t', 3150));
  queueInput(inputs, 'a', cleanInput(sent.at(-1)));
  assert.deepEqual(nextInputs(inputs).a.g.map(e => e[1] + e[2]), ['td', 'tt']);
});

test('the host trusts nothing in a message, and a message without gestures stays as it was', () => {
  assert.deepEqual(cleanInput({ x: 1, y: -0.5, b: 259 }), { x: 1, y: -0.5, b: 3 });
  assert.deepEqual(cleanInput({ x: 'a', b: null }), { x: 0, y: 0, b: 0 });
  const bad = cleanInput({ x: 99, y: -7, b: 5, u: 'x', v: 1e9, g: [[1, 'p', 't', 'a', 1, 0], [2, 'zz', 't', 'a', 1, 0], [3, 's', 'e', 'a', 1, 1e9], [4, 's', '<b>', 'a', 1, 0], 'x', [5, 's', 't', 'q', 1, 0], [6.5, 's', 't', 'a', 1, 0], [7, 'k', 'f', 'd', 1, -4], [8, 's', 't', 'a', 9, 0]] });
  assert.deepEqual(bad, { x: 1, y: -1, b: 5, u: 0, v: 1, g: [[1, 'p', 't', 'a', 1, 0]] });
  assert.equal(cleanInput({ g: Array.from({ length: 900 }, (_, i) => [i + 1, 'p', 'd', 'a', 1, 0]) }).g.length, 8);
  const flood = {};
  for (let i = 0; i < 500; i++) queueInput(flood, 'a', cleanInput({ g: [[i + 1, 'p', 'd', 'a', 1, 0]] }));
  assert.ok(nextInputs(flood).a.g.length <= 32);
});

test('a gamepad gives the same gestures as the pad', () => {
  const S = 1, E = 2, W = 4, N = 8, L1 = 16, R1 = 32, R2 = 128, R3 = 2048;
  const out = [], pad = createGamepadInput({ onInput: v => { for (const g of v.g) if (!out.some(o => o[0] === g[0])) out.push(g); pad.last = v; } });
  let t = 0;
  const put = (o, ms = 80) => { pad.read({ x: 0, y: 0, u: 0, v: 0, b: 0, ...o }, t); for (const end = t + ms; t < end; t += 8) pad.tick(t); };
  const log = () => out.splice(0, out.length).map(g => g[1] + g[2] + (g[4] > 1 ? g[4] : ''));
  for (const [b, key] of [[S, 'p'], [E, 'c'], [W, 's'], [N, 't']]) {
    put({ b }); put({}, 1200);
    assert.deepEqual(log(), [key + 'd', key + 't']);
    put({ b }, 400); put({}, 1200);
    assert.deepEqual(log(), [key + 'd', key + 'h', key + 'e']);
    put({ b: b | R1 }); put({}, 1200);
    assert.deepEqual(log(), [key + 'd', key + 'u'], 'R1: swipe up');
    put({ b }, 400); put({ b: b | L1 }); put({ b: L1 }); put({}, 1200);
    assert.deepEqual(log(), [key + 'd', key + 'h', key + 'n'], 'L1: swipe down, with the power of the hold');
  }
  put({ x: 1, b: R2 }); put({ x: 1 }, 1200);
  assert.deepEqual(log(), ['rd', 'rt']); assert.equal(pad.last.b & BITS.r, BITS.r, 'sprint stays on');
  put({ b: R3 }); put({}, 1200);
  assert.deepEqual(log(), ['kt']);
  put({ u: -1 }, 40); put({}, 40); put({ u: 1 }, 40); put({}, 1200);
  assert.deepEqual(log(), ['kf', 'ko']);
  put({ v: 1, b: W }, 100); pad.reset(t); put({}, 1200);
  assert.deepEqual(log(), ['sd', 'kf', 'sx']);
});
