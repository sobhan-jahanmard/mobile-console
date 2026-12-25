// The page before a game marks one quality and one resolution as recommended for this phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chipClass, createFit, phoneName, readChoice, readFit, recommend, saveChoice, socClass, speedClass, stepOf, STEPS } from '../web/host/hardware.js';
import { GRAPHICS, SIZES } from '../web/shared/labels.js';

const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const pick = o => { const { gfx, res } = recommend(o); return gfx + ' ' + res; };
const chip = (renderer, speed = 0) => ({ renderer: `ANGLE (Vendor, ${renderer}, OpenGL ES 3.2)`, speed });

test('known chips have a class, newer and larger ones never a lower one', () => {
  const order = [['Adreno (TM) 506', 'Adreno (TM) 619', 'Adreno (TM) 640', 'Adreno (TM) 660', 'Adreno (TM) 740', 'Adreno (TM) 830'],
    ['Mali-T880', 'Mali-G52 MC2', 'Mali-G68 MC4', 'Mali-G76 MC16', 'Mali-G78 MP14'], ['Mali-G310', 'Mali-G610 MC6', 'Mali-G715']];
  for (const list of order) list.map(r => chipClass(r)).forEach((c, i, all) => assert.ok(c !== null && (!i || c >= all[i - 1]), list[i]));
  assert.equal(chipClass('Apple GPU', 'iPhone17,1'), 4);
  assert.ok(chipClass('Apple GPU', 'iPhone11,8') < chipClass('Apple GPU', 'iPhone13,2'));
  assert.equal(chipClass('Apple GPU'), null, 'WebKit hides the chip: without the app the measurement decides');
  assert.equal(chipClass('Google SwiftShader'), 0);
});

test('a strong phone gets the best picture, a weak one a picture it can hold', () => {
  assert.equal(pick({ gpu: chip('Adreno (TM) 750'), device: { memory: 11500 } }), 'high 1080p');
  assert.equal(pick({ gpu: chip('Mali-G52 MC2'), device: { memory: 3700 } }), 'low 480p');
  assert.equal(pick({ gpu: chip('Mali-G57 MC2'), device: { memory: 5600 } }), 'low 720p');
  assert.equal(pick({ gpu: { renderer: 'Apple GPU', speed: 900 }, device: { model: 'iPhone16,1', memory: 7600 } }), 'high 1080p');
});

test('the newest iPhone is never told to use a weak picture, whatever happened before', () => {
  const pro = { gpu: { renderer: 'Apple GPU', speed: 900 }, device: { model: 'iPhone18,2', memory: 11400 }, cores: 6, short: 1320 };
  assert.equal(pick(pro), 'high 1080p');
  const worst = { ...pro, gpu: { renderer: 'Apple GPU', speed: 60 }, device: { ...pro.device, saver: true, hot: true }, stream: true, fit: { 4: 'slow', 3: 'slow', 2: 'slow', 1: 'slow' } };
  assert.equal(pick(worst), 'high 720p');
});

test('processor, graphics and memory decide together', () => {
  const order = [['SM4350', 'SM7325', 'SM8250', 'SM8650'], ['MT6765', 'MT6833', 'MT6877', 'MT6893', 'MT6989'], ['s5e8535', 's5e8835', 's5e9840', 's5e9945'], ['Tensor', 'Tensor G4']];
  for (const list of order) list.map(n => socClass(n)).forEach((c, i, all) => assert.ok(c !== null && (!i || c > all[i - 1]), list[i]));
  for (const name of ['', undefined, 'unknown']) assert.equal(socClass(name), null);
  const gpu = chip('Adreno (TM) 740');
  assert.ok(recommend({ gpu, device: { chip: 'SM4350', memory: 11500 } }).step < recommend({ gpu, device: { chip: 'SM8550', memory: 11500 } }).step);
  assert.ok(recommend({ gpu, device: { chip: 'SM8550', memory: 3000 } }).step < recommend({ gpu, device: { chip: 'SM8550', memory: 11500 } }).step);
  // Nobody knows the names: a poor measurement alone does not make a phone with 12 GB a weak one, nor a good one 2 GB a strong one
  assert.equal(recommend({ gpu: chip('Nova 9000', 10), device: { memory: 11500 }, cores: 8 }).step, 2);
  assert.equal(recommend({ gpu: chip('Nova 9000', 900), device: { memory: 1900 }, cores: 4 }).step, 1);
});

test('memory, the TV stream, heat and a small screen each make the picture lighter', () => {
  const strong = { gpu: chip('Adreno (TM) 740'), device: { memory: 11500 } }, best = recommend(strong).step;
  for (const o of [{ stream: true }, { short: 720 }, { device: { memory: 11500, hot: true } }, { device: { memory: 11500, saver: true } }, { device: { memory: 2900 } }])
    assert.ok(recommend({ ...strong, ...o }).step < best, JSON.stringify(o));
  assert.equal(pick({ gpu: chip('Mali-T830'), stream: true, device: { memory: 1800, hot: true, saver: true } }), 'low 480p');
});

test('a chip nobody listed goes by the measurement, and a known one far below its speed loses a step', () => {
  assert.equal(recommend({ gpu: chip('Nova 9000', 800) }).step, 4);
  assert.equal(recommend({ gpu: chip('Nova 9000', 30) }).step, 0);
  assert.equal(recommend({ gpu: { renderer: '', speed: 0 } }).step, 2, 'nothing known: the middle');
  const known = chip('Adreno (TM) 740'), normal = recommend({ gpu: known }).step;
  assert.equal(recommend({ gpu: { ...known, speed: 100 } }).step, normal - 1);
  assert.equal(recommend({ gpu: { ...known, speed: 400 } }).step, normal, 'one class off is within the error of a short test');
  [0, 80, 200, 400, 900].forEach((v, i) => assert.equal(speedClass(v), i));
});

test('what earlier matches showed beats the table', () => {
  const o = { gpu: chip('Adreno (TM) 650'), device: { memory: 7600 } }, { step } = recommend(o);
  assert.equal(recommend({ ...o, fit: { [step]: 'slow' } }).step, step - 1);
  assert.equal(recommend({ ...o, fit: { [step]: 'slow', [step - 1]: 'slow' } }).step, step - 1, 'a known phone goes down one step at most');
  const unknown = { gpu: chip('Nova 9000', 900) };
  assert.equal(recommend({ ...unknown, fit: { 4: 'slow', 3: 'slow' } }).step, 2);
  assert.equal(recommend({ ...o, fit: { [step + 1]: 'ok' } }).step, step + 1);
});

test('a match is remembered per game and per screen, for a month, and not when it was too short to tell', () => {
  const play = (seconds, slow, stream = false, lower = false) => {
    const fit = createFit('duel', stream, 'high', '720p');
    for (let i = 0; i < seconds; i++) fit.second(i < slow);
    if (lower) fit.lowered();
    fit.end();
  };
  const at = stepOf('high', '720p');
  play(10, 10); assert.deepEqual(readFit('duel', false), {});
  play(100, 1); assert.deepEqual(readFit('duel', false), { [at]: 'ok' });
  assert.deepEqual(readFit('duel', true), {}); assert.deepEqual(readFit('football', false), {});
  play(100, 40); assert.deepEqual(readFit('duel', false), { [at]: 'slow' });
  play(12, 0, true, true); assert.deepEqual(readFit('duel', true), { [at]: 'slow' });
  store.set('mc.fit2.duel.phone', JSON.stringify({ [at]: { is: 'slow', at: Date.now() - 40 * 864e5 } }));
  assert.deepEqual(readFit('duel', false), {});
});

test('a choice of the player stays; taking the recommended one follows the phone again', () => {
  const advice = { gfx: 'medium', res: '720p' };
  saveChoice('duel', 'high', '1080p', advice);
  assert.deepEqual(readChoice('duel'), { gfx: 'high', res: '1080p' });
  saveChoice('duel', 'medium', '720p', advice);
  assert.equal(readChoice('duel'), null);
  store.set('mc.video.duel', '{"gfx":"ultra","res":"4k"}');
  assert.equal(readChoice('duel'), null);
});

test('every recommendation is on the page, and the phone has a readable name', () => {
  for (const [g, r] of STEPS) assert.ok(GRAPHICS.includes(g) && SIZES.includes(r));
  assert.equal(phoneName(chip('Adreno (TM) 750'), { model: 'samsung SM-S928B', memory: 11300 }), 'samsung SM-S928B · Adreno 750 · 12 GB');
  assert.equal(phoneName({ renderer: 'Apple GPU' }, { model: 'iPhone16,1', memory: 7600 }), 'iPhone · 8 GB');
});
