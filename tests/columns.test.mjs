// The match between the two strips of the pad, without a TV
import test from 'node:test';
import assert from 'node:assert/strict';
import { canvasFor, columns, fitPicture, SEEN } from '../controllers/columns.js';

const PHONES = [[667, 375, 0], [812, 375, 44], [844, 390, 0], [844, 390, 47], [852, 393, 59], [874, 402, 62], [896, 414, 48], [932, 430, 59], [956, 440, 62]];
// Distance of a point from the camera's place in the middle of the left edge
const cameraOf = (h, i) => i >= 55 ? [i - 48, i - 11, h / 2 - 63, h / 2 + 63] : [0, 32, h / 2 - h * 0.27, h / 2 + h * 0.27];
const away = ([l, r, t, b], x, y) => Math.hypot(Math.max(l - x, 0, x - r), Math.max(t - y, 0, y - b));

test('the match gets most of the width and nothing overlaps', () => {
  for (const [w, h, i] of PHONES) {
    const c = columns(w, h, { a: i, b: i, bottom: i ? 21 : 0 }), name = w + ' ' + i;
    assert.equal(c.left + c.w + c.right, w);
    assert.ok(c.w / w >= (w < 700 ? 0.59 : i && i < 55 ? 0.58 : 0.66), name + ': ' + c.w / w);
    assert.ok(c.walk[0] - 57.5 >= 5 && c.walk[0] + 57.5 <= c.left);
    assert.ok(c.keys[0] - 65 >= w - c.right && c.keys[0] + 65 <= w - 5);
    assert.ok(c.skill[1] + 26.5 + 8 <= c.keys[1] - 67);
    assert.ok(c.skill[1] - 26.5 - 24 > 46, name + ': R3 and its words stay below the ms button');
  }
});

test('no control is under the notch or the Dynamic Island, whichever side it is on', () => {
  for (const [w, h, i] of PHONES.filter(p => p[2])) {
    const c = columns(w, h, { a: i, b: i }), cam = cameraOf(h, i);
    assert.ok(away(cam, c.walk[0], c.walk[1]) >= 57.5, `${w}: stick`);
    assert.ok(away(cam, w - c.skill[0], c.skill[1]) >= 26.5, `${w}: R3`);
    // the outer button: 65 px from the middle, 56 up and down
    for (let y = -56; y <= 56; y += 4) assert.ok(away(cam, w - c.keys[0] - 65 + Math.max(0, Math.abs(y) - 48), c.keys[1] + y) > 0, `${w}: right button at ${y}`);
  }
});

test('a hole on one side only costs width on that side', () => {
  const none = columns(915, 412), a = columns(915, 412, { a: 30 }), b = columns(915, 412, { b: 30 });
  assert.equal(a.right, none.right); assert.ok(a.left > none.left);
  assert.equal(b.left, none.left); assert.ok(b.right > none.right);
});

test('the canvas has the shape of the column, a picture of another phone is shown whole', () => {
  const c = columns(844, 390), o = canvasFor({ w: 1280, h: 720 }, c);
  assert.ok(o.w % 16 === 0 && o.h % 16 === 0 && o.w * o.h <= 1280 * 720 && o.w * o.h > 0.93 * 1280 * 720);
  assert.deepEqual(fitPicture(c, o.w / (o.h * SEEN)), { x: c.left, y: 0, w: c.w, h: c.h });
  for (const shape of [1, 1.2, 1.7, 2.1]) {
    const p = fitPicture(c, shape);
    assert.ok(Math.abs(p.w / p.h - shape) < 1e-9 && p.w <= c.w + 1e-9 && p.h <= c.h + 1e-9 && p.x >= c.left - 1e-9 && p.y >= 0);
    assert.ok(Math.abs(p.w - c.w) < 1e-6 || Math.abs(p.h - c.h) < 1e-6);
  }
});
