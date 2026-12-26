// The billboard behind the fighters: what the server may send, what happens without it, and a place for it in every arena
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cleanAd, cleanBoard, nextBillboard } from '../web/shared/ads.js';
import { HOUSE, SPOTS } from '../games/duel/billboard.js';
import { ARENAS } from '../games/duel/arena.js';

const at = path => new URL('../' + path.replace(/^\//, ''), import.meta.url), json = path => JSON.parse(fs.readFileSync(at(path), 'utf8'));
const film = { id: 'f', kind: 'video', src: 'https://cdn.example/f.mp4' };

test('every arena has a place for it, and Consolak\'s own billboard is in the app', () => {
  assert.deepEqual(Object.keys(SPOTS), Object.keys(ARENAS));
  for (const { z } of Object.values(SPOTS)) assert.ok(z >= 1.5 && z <= 2, 'inside the arena, a step behind the fighters');
  assert.equal(json('games/duel/manifest.json').billboard, true);
  for (const file of [HOUSE.board.model, HOUSE.ad('fa').src, HOUSE.ad('en').src]) assert.ok(fs.existsSync(at(file)), file);
  const glb = fs.readFileSync(at(HOUSE.board.model)), model = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
  assert.ok(model.nodes.some(n => n.name === 'screen' && n.mesh !== undefined), 'the mesh that shows the ad');
});

test('the lists of the server are usable, and the files of the app they name exist', () => {
  const boards = json('server/billboards.json'), ads = json('server/ads.json');
  for (const b of boards) assert.ok(cleanBoard(b), b.id);
  for (const a of ads) assert.ok(cleanAd(a), a.id);
  for (const src of [...boards.map(b => b.model), ...ads.map(a => a.src)]) if (src.startsWith('/')) assert.ok(fs.existsSync(at(src)), src);
  assert.match(fs.readFileSync(at('server/Dockerfile'), 'utf8'), /billboards\.json ads\.json/);
});

test('an answer is used only if it is right', () => {
  assert.deepEqual(cleanAd({ ...film, poster: 'https://cdn.example/f.webp', onclick: 'x' }), { ...film, poster: 'https://cdn.example/f.webp' });
  assert.deepEqual(cleanAd({ ...film, poster: 'javascript:1' }), film);
  for (const bad of [null, {}, { ...film, id: '' }, { ...film, kind: 'html' }, { ...film, src: 'http://cdn.example/f.mp4' }, { ...film, src: 'data:video/mp4,x' },
    { ...film, src: '/games/duel/assets/f.mp4' }, { id: 'i', kind: 'image', src: '/api/content' }, { id: 'i', kind: 'image', src: '/games/duel/assets/../../x.webp' }]) assert.equal(cleanAd(bad), null, JSON.stringify(bad));
  assert.equal(cleanBoard({ id: 'x', model: '//evil.example/x.glb' }), null);
});

test('every match asks for a new ad; without an answer the game shows its own, and does not wait again right away', async () => {
  const asked = [], real = globalThis.fetch;
  let up = true, ad = film;
  globalThis.fetch = async url => {
    asked.push(String(url));
    if (!up) throw Error('offline');
    return { ok: true, json: async () => String(url).includes('/api/ads') ? { ad } : { billboards: [{ id: 'neon', model: '/games/duel/assets/billboards/neon.glb' }, { id: 'bad' }] } };
  };
  try {
    const next = () => nextBillboard({ arena: 'temple', lang: 'fa' }), board = { id: 'neon', model: '/games/duel/assets/billboards/neon.glb' };
    assert.deepEqual(await next(), { board, ad: film });
    ad = null;
    assert.deepEqual(await next(), { board, ad: null });
    assert.deepEqual(asked.map(url => new URL(url).pathname), ['/api/billboards', '/api/ads', '/api/ads'], 'the list of billboards is kept for a while');
    assert.equal(new URL(asked[1]).search, '?billboard=neon&arena=temple&lang=fa', 'nothing about the players');
    up = false;
    assert.equal(await next(), null);
    assert.equal(await next(), null);
    assert.equal(asked.length, 4);
  } finally { globalThis.fetch = real; }
});
