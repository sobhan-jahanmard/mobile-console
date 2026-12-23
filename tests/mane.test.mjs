// The hair and beard of Kaveh (games/duel/mane.js): every lock keeps its length, stays near his head and comes to rest.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import B from 'babylonjs';
import { createMane } from '../games/duel/mane.js';

const glb = fs.readFileSync(new URL('../games/duel/assets/kaveh/kaveh.glb', import.meta.url));
const { nodes } = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8'));
const CHAINS = [['hair_b_1', 'hair_b_2', 'hair_b_3'], ['hair_l_1', 'hair_l_2', 'hair_l_3'], ['hair_r_1', 'hair_r_2', 'hair_r_3'], ['beard_1', 'beard_2']];
const BODY = [['spine_02', 'neck_01', 0.17], ['upperarm_l', 'upperarm_r', 0.12], ['neck_01', 'head', 0.09]];

function body() {
  const scene = new B.Scene(new B.NullEngine()), outer = new B.TransformNode('outer', scene), N = {};
  const all = nodes.map((n) => {
    const t = new B.TransformNode(n.name, scene); N[n.name] ??= t;
    if (n.translation) t.position.set(...n.translation);
    t.rotationQuaternion = n.rotation ? new B.Quaternion(...n.rotation) : B.Quaternion.Identity();
    return t;
  });
  nodes.forEach((n, i) => { for (const c of n.children || []) all[c].parent = all[i]; });
  N.pelvis.parent.parent ??= outer;
  const mane = createMane(B, N, CHAINS.map((bones) => ({ bones, stiff: [0.12, 0.05], fall: 0.6, damp: 0.93 })), BODY);
  return { N, outer, mane };
}
const world = (n) => { n.computeWorldMatrix(true); return n.getAbsolutePosition().clone(); };
const tips = (N) => CHAINS.map((c) => world(N[c.at(-1)]));

test('every lock of the model has its bones', () => {
  const { N } = body();
  for (const n of ['head', ...CHAINS.flat()]) assert.ok(N[n], n);
  for (const c of CHAINS) assert.equal(N[c[0]].parent, N.head);
});

test('the hair keeps its length and stays at the head while he runs, turns and is thrown', () => {
  const { N, outer, mane } = body(), rest = CHAINS.map((c) => B.Vector3.Distance(world(N[c[0]]), world(N[c.at(-1)])));
  for (let f = 0; f < 500; f++) {
    outer.position.set(Math.sin(f / 15) * 2, Math.max(0, Math.sin(f / 11)) * 1.5, 0);
    outer.scaling.z = Math.floor(f / 90) % 2 ? -1 : 1; outer.rotation.x = f > 300 ? (f - 300) / 20 : 0;
    if (f === 250) outer.position.x += 3;                    // a teleport must not drag the hair across the arena
    mane.update(1 / 60, false);
    CHAINS.forEach((c, i) => {
      const root = world(N[c[0]]), tip = world(N[c.at(-1)]);
      assert.ok([tip.x, tip.y, tip.z].every(Number.isFinite), `a number in frame ${f}`);
      assert.ok(B.Vector3.Distance(root, tip) < rest[i] + 0.005, `one length in frame ${f}`);
    });
  }
});

test('it swings behind a sudden step and then comes to rest; frozen it does not move', () => {
  const { N, outer, mane } = body();
  for (let f = 0; f < 200; f++) mane.update(1 / 60, false);
  const calm = tips(N);
  for (let f = 0; f < 60; f++) mane.update(1 / 60, false);
  tips(N).forEach((p, i) => assert.ok(B.Vector3.Distance(p, calm[i]) < 0.002, 'at rest'));
  let most = 0;
  for (let f = 0; f < 12; f++) {
    outer.position.x += 0.06; mane.update(1 / 60, false);
    tips(N).forEach((p, i) => { most = Math.max(most, Math.abs(p.x - outer.position.x - calm[i].x)); });
  }
  assert.ok(most > 0.015, `it trails behind: ${most}`);
  const held = CHAINS.flat().map((n) => N[n].rotationQuaternion.clone());
  for (let f = 0; f < 20; f++) mane.update(1 / 60, true);
  CHAINS.flat().forEach((n, i) => assert.ok(N[n].rotationQuaternion.equalsWithEpsilon(held[i], 1e-3), 'frozen'));
});
