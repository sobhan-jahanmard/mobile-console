// The front and rear cloth of the armour (games/duel/drape.js): hangs, stays in one piece, lies over a lifted thigh.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import B from 'babylonjs';
import { createDrape } from '../games/duel/drape.js';
import { coarseTriangles } from '../games/duel/coarse.js';

const glb = fs.readFileSync(new URL('../games/duel/assets/models/azar/azar.glb', import.meta.url));
const { nodes } = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8'));

function body() {
  const scene = new B.Scene(new B.NullEngine()), outer = new B.TransformNode('outer', scene), N = {};
  const all = nodes.map((n) => {
    const t = new B.TransformNode(n.name, scene); N[n.name] ??= t;
    if (n.translation) t.position.set(...n.translation);
    t.rotationQuaternion = n.rotation ? new B.Quaternion(...n.rotation) : B.Quaternion.Identity();
    return t;
  });
  nodes.forEach((n, i) => { for (const c of n.children || []) all[c].parent = all[i]; });
  const top = all.find((t, i) => !nodes.some((n) => n.children?.includes(i)) && nodes[i].children); top.parent = outer;
  top.rotationQuaternion = B.Quaternion.RotationYawPitchRoll(-Math.PI / 2, 0, 0); top.scaling.set(1, 1, -1);
  return { N, outer, drape: createDrape(B, N, { f: 0.07, b: 0.13 }), pelvis: N.pelvis };
}
const world = (n) => { n.computeWorldMatrix(true); return n.getAbsolutePosition().clone(); };
const chain = (N, s) => [1, 2, 3, 4].map((i) => world(N[`skirt_${s}_0${i}`]));
const local = (N, p) => B.Vector3.TransformCoordinates(p, B.Matrix.Invert(N.pelvis.computeWorldMatrix(true)));

test('the cloth hangs down and keeps its length while the fighter runs, turns and jumps', () => {
  const { N, outer, drape } = body(), len = [];
  for (let f = 0; f < 400; f++) {
    outer.position.set(Math.sin(f / 20) * 2, Math.max(0, Math.sin(f / 13)) * 1.2, 0); outer.scaling.x = Math.floor(f / 70) % 2 ? -1 : 1;
    N.thigh_l.rotationQuaternion = B.Quaternion.RotationAxis(B.Axis.X, Math.sin(f / 9) * 0.7).multiply(new B.Quaternion(...nodes.find((n) => n.name === 'thigh_l').rotation));
    drape.update(1 / 60, false);
    for (const s of ['f', 'b']) {
      const c = chain(N, s);
      for (const p of c) assert.ok([p.x, p.y, p.z].every(Number.isFinite), `a number in frame ${f}`);
      for (let i = 0; i < 3; i++) { const d = B.Vector3.Distance(c[i], c[i + 1]); len[i] ??= d; assert.ok(Math.abs(d - len[i]) < 0.01, `one piece in frame ${f}: ${d} and ${len[i]}`); }
      for (const p of c.slice(1)) assert.ok(local(N, p).z * (s === 'f' ? 1 : -1) > 0.02, `on its side of the hips in frame ${f}`);
    }
  }
  outer.position.set(0, 0, 0); outer.scaling.x = 1; N.thigh_l.rotationQuaternion = new B.Quaternion(...nodes.find((n) => n.name === 'thigh_l').rotation);
  for (let f = 0; f < 200; f++) drape.update(1 / 60, false);
  const c = chain(N, 'f'); assert.ok(c[0].y - c[3].y > 0.21, `hangs down at rest: ${c[0].y - c[3].y}`);
});

test('a lifted knee carries the front cloth, and a frozen body keeps its folds', () => {
  const { N, drape } = body(), rest = new B.Quaternion(...nodes.find((n) => n.name === 'thigh_l').rotation);
  for (let f = 0; f < 60; f++) drape.update(1 / 60, false);
  const before = local(N, chain(N, 'f')[3]).z;
  for (const n of ['thigh_l', 'thigh_r']) {
    const r = new B.Quaternion(...nodes.find((q) => q.name === n).rotation), knee = (a) => { N[n].rotationQuaternion = B.Quaternion.RotationAxis(B.Axis.X, a).multiply(r); return local(N, world(N[n.replace('thigh', 'calf')])).z; };
    const a = knee(1.2) > knee(-1.2) ? 1.2 : -1.2; knee(a);
  }
  for (let f = 0; f < 90; f++) drape.update(1 / 60, false);
  const lifted = local(N, chain(N, 'f')[3]).z; assert.ok(lifted > before + 0.08, `${lifted} lies further forward than ${before}`);
  const held = chain(N, 'f'); for (let f = 0; f < 30; f++) drape.update(1 / 60, true);
  chain(N, 'f').forEach((p, i) => assert.ok(B.Vector3.Distance(p, held[i]) < 0.004, 'frozen'));
  assert.ok(rest);
});

test('the light copy for the wet floor joins close points, but never two texture islands', () => {
  // two sheets of 20 x 20 squares, 1 cm each, 5 mm apart: two islands
  const pos = [], idx = [], N = 21;
  for (const z of [0, 0.005]) {
    const at = pos.length / 3;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) pos.push(x * 0.01, y * 0.01, z);
    for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) { const a = at + y * N + x; idx.push(a, a + 1, a + N, a + 1, a + N + 1, a + N); }
  }
  const { points, idx: out } = coarseTriangles(new Float32Array(pos), idx, 0.035);
  assert.ok(out.length > 0 && out.length < idx.length / 5, `${out.length / 3} of ${idx.length / 3} triangles`);
  assert.equal(Math.max(...out), points.length - 1);
  const island = (i) => (points[i] < N * N ? 0 : 1);
  for (let t = 0; t < out.length; t += 3) assert.ok(island(out[t]) === island(out[t + 1]) && island(out[t]) === island(out[t + 2]));
  assert.ok(out.some((i) => island(i) === 0) && out.some((i) => island(i) === 1));
});

test('thrown on the face, the rear cloth comes down with the body and does not stand up from it', () => {
  const { N, outer, drape } = body(), stand = outer.position.y;
  for (let f = 0; f < 60; f++) drape.update(1 / 60, false);
  // Which way round does he fall forwards? The way that turns his back to the sky
  const tip = (a) => { outer.rotationQuaternion = B.Quaternion.RotationAxis(B.Axis.Z, a); const m = N.pelvis.computeWorldMatrix(true).m; return -m[9]; };
  const way = tip(Math.PI / 2) > 0 ? 1 : -1; assert.ok(tip(way * Math.PI / 2) > 0.7, 'his back looks up');
  for (let f = 1; f <= 10; f++) { tip(way * Math.PI / 2 * f / 10); outer.position.y = stand - 0.1 * f; drape.update(1 / 60, false); }
  const c = chain(N, 'b'), high = Math.max(...c.map((p) => p.y - c[0].y));
  assert.ok(high < 0.12, `the cloth stands ${high.toFixed(2)} m over the hips`);
});
