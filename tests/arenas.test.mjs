// Every arena on the menu can be played: its light, its model, its pictures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ARENAS } from '../games/duel/arena.js';

const root = new URL('../', import.meta.url), at = (path) => new URL(path.replace(/^\//, ''), root);
const { arenas } = JSON.parse(fs.readFileSync(at('games/duel/manifest.json'), 'utf8'));

test('the menu and arena.js know the same arenas', () => {
  assert.deepEqual(arenas.map((a) => a.id), Object.keys(ARENAS));
  for (const a of arenas) assert.ok(a.name && a.nameEn && fs.existsSync(at(`games/duel/assets/images/${a.id}.webp`)), a.id);
});

for (const [id, { dir, look }] of Object.entries(ARENAS)) test(id + ': the files its model asks for exist', () => {
  const meta = JSON.parse(fs.readFileSync(at(dir + 'arena.json'), 'utf8')), need = ['arena.glb'];
  for (const [group, kind] of Object.entries(meta.kind)) if (!['coins', 'far'].includes(group)) need.push(kind === 'cards' ? group + '.webp' : `lm_${group}.jpg`);
  for (const m of Object.values(meta.materials)) if (m.tex) need.push(`tex/${m.tex}_Diffuse.jpg`, ...(m.wet ? [`tex/${m.tex}_nor_gl.jpg`] : []));
  need.push(meta.sky ? 'sky.jpg' : 'vista.jpg');
  assert.deepEqual(need.filter((f) => !fs.existsSync(at(dir + f))), []);
  assert.ok(meta.fires.filter((f) => f.k >= 1).length >= 2, 'two large fires light the fighters');
  assert.ok(look.power.hemi && look.motes.length === 3);
});
