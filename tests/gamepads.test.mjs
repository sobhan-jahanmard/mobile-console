import test from 'node:test';
import assert from 'node:assert/strict';
import { createGamepads, direction, gameButtons } from '../web/host/gamepads.js';
import { BUTTONS } from '../controllers/duel/buttons.js';
import { BTN } from '../games/duel/sim.js';

const S = 1 << 0, E = 1 << 1, W = 1 << 2, N = 1 << 3, L1 = 1 << 4, R1 = 1 << 5, L2 = 1 << 6, R2 = 1 << 7, START = 1 << 9, UP = 1 << 12, RIGHT = 1 << 15;
const pad = (id, o = {}) => ({ id, uid: 'u' + id, name: 'pad', x: 0, y: 0, b: 0, ...o });

function room({ size = 3, playing = false } = {}) {
  const log = [], r = { log, playing, players: [], size };
  r.pads = createGamepads({
    join: (p) => { if (r.players.length >= r.size) return null; const x = { uid: p.uid }; r.players.push(x); return x; },
    leave: (p) => log.push(['leave', p.uid]),
    navigate: (p, key) => log.push([p.uid, key]),
    input: (p, v) => log.push([p.uid, v.x, v.y, v.b]),
    playing: () => r.playing,
  });
  r.take = () => log.splice(0);
  return r;
}

test('a gamepad keeps the places of the four buttons and guards with R2', () => {
  for (const [from, to] of [[W, BTN.FP], [N, BTN.BP], [S, BTN.FK], [E, BTN.BK], [R2, BTN.BLOCK], [R1, BTN.THROW], [L1, BTN.POWER], [L2, 0], [START, 0], [W | S, BTN.FP | BTN.FK]])
    assert.equal(gameButtons(BUTTONS, from), to);
});

test('stick and d-pad give one direction, with a dead middle', () => {
  assert.deepEqual(direction(pad(1, { x: 0.2, y: -0.1 })), { x: 0, y: 0 });
  assert.deepEqual(direction(pad(1, { x: -1 })), { x: -1, y: 0 });
  assert.deepEqual(direction(pad(1, { b: UP })), { x: 0, y: -1 });
  const d = direction(pad(1, { b: UP | RIGHT }));
  assert.ok(Math.abs(Math.hypot(d.x, d.y) - 1) < 1e-9 && d.x > 0 && d.y < 0);
});

test('each gamepad is its own player, and in menus a press or a push is one step', () => {
  const r = room();
  r.pads.update([pad(1), pad(2)]);
  assert.equal(r.players.length, 2);
  r.pads.update([pad(1, { x: 0.7 }), pad(2)]);
  r.pads.update([pad(1, { x: 1 }), pad(2, { b: S })]);
  r.pads.update([pad(1, { x: 0.5 }), pad(2, { b: S })]);
  r.pads.update([pad(1), pad(2)]);
  r.pads.update([pad(1, { x: -1 }), pad(2, { b: E })]);
  assert.deepEqual(r.take(), [['u1', 'right'], ['u2', 'ok'], ['u1', 'left'], ['u2', 'back']]);
  r.pads.update([pad(2)]);
  assert.deepEqual(r.take(), [['leave', 'u1']]);
});

test('in a match the pad plays, start pauses, and a button held from the menu does nothing until it is released', () => {
  const r = room();
  r.pads.update([pad(1)]);
  r.pads.update([pad(1, { b: S, x: 1 })]);
  r.take();
  r.playing = true; r.pads.screenChanged();
  assert.deepEqual(r.take(), [['u1', 1, 0, 0]]);
  r.pads.update([pad(1, { b: S | W, x: 1 })]);
  assert.deepEqual(r.take(), [['u1', 1, 0, W]]);
  r.pads.update([pad(1, { b: W })]);
  r.pads.update([pad(1, { b: W | S })]);
  assert.deepEqual(r.take(), [['u1', 0, 0, W], ['u1', 0, 0, W | S]]);
  r.pads.update([pad(1, { b: W | S | START })]);
  assert.deepEqual(r.take(), [['u1', 'pause']]);
});

test('a gamepad waits while the room is full and gets in with a button later', () => {
  const r = room({ size: 1 });
  r.pads.update([pad(1), pad(2)]);
  r.pads.update([pad(1), pad(2, { b: S })]);
  assert.equal(r.players.length, 1); assert.deepEqual(r.take(), []);
  r.size = 2;
  r.pads.update([pad(1), pad(2)]);
  r.pads.update([pad(1), pad(2, { b: S })]);
  assert.equal(r.players.length, 2); assert.deepEqual(r.take(), [], 'the button that joins is not a command');
});

test('in a menu the right stick, L1 and R1 say which way the fighter turns, as long as they are held', () => {
  const r = room(), ways = () => r.pads.turning().map(([p, way]) => [p.uid, way]);
  r.pads.update([pad(1), pad(2)]); assert.deepEqual(ways(), []);
  r.pads.update([pad(1, { u: 0.9 }), pad(2, { b: L1 })]); assert.deepEqual(ways(), [['u1', 1], ['u2', -1]]);
  r.pads.update([pad(1, { u: 0.2 }), pad(2, { b: R1 })]); assert.deepEqual(ways(), [['u2', 1]]);
  assert.deepEqual(r.take(), [], 'and nothing else happens');
});
