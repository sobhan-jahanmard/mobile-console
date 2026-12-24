// A grab or a finisher rolls the camera. After it the horizon must be level again, whatever the shots before it were.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { levelCamera } from '../games/duel/cinema.js';

const B = createRequire(import.meta.url)('babylonjs');
const roll = m => Math.atan2(m.m[1], Math.hypot(m.m[0], m.m[2])) * 180 / Math.PI;       // the camera's right side against the ground

test('the picture is as tilted as the camera’s own roll, on every frame', () => {
  const scene = new B.Scene(new B.NullEngine()), cam = new B.FreeCamera('cam', new B.Vector3(0, 1.6, -6.5), scene);
  let seed = 7;
  const r = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5;
  for (let i = 0; i < 1500; i++) {
    cam.position.set(r() * 8, r() * 3 + 1.8, r() * 6 - 4);
    cam.setTarget(new B.Vector3(r(), r() * 2 + 1, 0));
    if (i % 3 === 0) cam.rotation.z += r() * .4;                  // a grab: this frame has a roll, the next one none
    levelCamera(B, cam);
    const seen = B.Matrix.Invert(cam.getViewMatrix(true)), want = B.Matrix.RotationYawPitchRoll(cam.rotation.y, cam.rotation.x, cam.rotation.z);
    assert.ok(Math.abs(roll(seen) - roll(want)) < 1e-3, `frame ${i}: ${roll(seen)} instead of ${roll(want)}`);
    if (i % 3) assert.ok(Math.abs(roll(seen)) < 1e-3, `frame ${i} is still tilted by ${roll(seen)}`);
  }
});

test('the game levels its camera after the last turn of each frame', () => {
  const view = readFileSync(new URL('../games/duel/view.js', import.meta.url), 'utf8');
  assert.ok(view.indexOf('levelCamera(B, cam)') > view.lastIndexOf('cam.rotation.z +='));
});
