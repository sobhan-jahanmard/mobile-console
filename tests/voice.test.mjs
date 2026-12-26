// Voice chat with the opponent: who hears whom, and when the microphone is open (web/host/voice.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createVoice } from '../web/host/voice.js';
import { menuKeys } from '../web/shared/labels.js';

const settle = async () => { for (let i = 0; i < 40; i++) await null; };
/** Two phones. wants: what they picked · allowed: whether each phone gives the microphone */
function pair(wants, allowed = [true, true]) {
  const sides = [], queue = [];
  let clock = 0;
  wants.forEach((want, i) => {
    const side = sides[i] = { open: 0, pings: 0, heard: false, track: undefined };
    const sender = { async replaceTrack(t) { side.track = t; } };
    const line = { receiver: { track: { kind: 'audio' } }, sender, direction: 'recvonly' };
    side.pc = {
      addTransceiver: () => line, getTransceivers: () => [line], localDescription: null,
      createOffer: async () => ({ type: 'offer', sdp: 'o' }), createAnswer: async () => ({ type: 'answer', sdp: 'a' }),
      async setLocalDescription(d) { this.localDescription = d; }, async setRemoteDescription(d) { side.remote = d.type; },
    };
    side.make = () => { side.voice = createVoice({
      pc: side.pc, first: i === 0, want, now: () => clock, onChange() {}, onPing() { side.pings++; },
      send: m => queue.push([1 - i, m]), speaker: { hear(_, on) { side.heard = on; }, close() { side.heard = false; } },
      async mic() { if (!allowed[i]) throw Error('denied'); side.open++; return { track: 'mic' + i, stop() { side.open--; } }; },
    }); };
  });
  sides.forEach(s => s.make());
  const flush = async () => { do { await settle(); for (const [to, m] of queue.splice(0)) sides[to].voice.on(m); await settle(); } while (queue.length); };
  return { a: sides[0], b: sides[1], flush, tick(ms) { clock += ms; }, looks: () => sides.map(s => s.voice.look()),
    async press(s) { await s.voice.press(); await flush(); } };
}
const silent = ({ a, b }) => assert.deepEqual([a.open, b.open, a.heard, b.heard], [0, 0, false, false]);
const talking = ({ a, b }) => assert.deepEqual([a.open, b.open, a.heard, b.heard, a.track, b.track], [1, 1, true, true, 'mic0', 'mic1']);

test('voice chat starts by itself only when both turned it on before the match', async () => {
  const both = pair([true, true]);
  await both.flush();
  assert.deepEqual(both.looks(), ['on', 'on']); talking(both);
  assert.deepEqual([both.a.remote, both.b.remote], ['answer', 'offer']);
  for (const wants of [[true, false], [false, true], [false, false]]) {
    const p = pair(wants);
    await p.flush();
    assert.deepEqual(p.looks(), ['off', 'off'], String(wants)); silent(p);
    assert.deepEqual([p.a.pings, p.b.pings], [0, 0], 'who said no before the match is not asked at once');
  }
});

test('in a match one asks with a ping, and nothing is heard before the other accepts', async () => {
  for (const [from, to] of [['a', 'b'], ['b', 'a']]) {
    const p = pair([false, false]);
    await p.flush();
    await p.press(p[from]);
    assert.deepEqual([p[from].voice.look(), p[to].voice.look(), p[to].pings], ['asking', 'asked', 1]); silent(p);
    await p.press(p[from]);
    assert.deepEqual(p.looks(), ['off', 'off'], 'taken back');
    await p.press(p[from]);
    assert.equal(p[to].pings, 1, 'asking again and again does not ring again and again');
    await p.press(p[to]);
    assert.deepEqual(p.looks(), ['on', 'on']); talking(p);
    p.a.voice.close(); p.b.voice.close(); silent(p);
  }
});

test('either can silence it for both, and only who silenced it brings it back', async () => {
  const p = pair([true, true]);
  await p.flush();
  await p.press(p.b);
  assert.deepEqual(p.looks(), ['alone', 'quiet']); silent(p);
  await p.press(p.a);
  assert.deepEqual(p.looks(), ['quiet', 'quiet']);
  await p.press(p.b);
  assert.deepEqual(p.looks(), ['quiet', 'alone']); silent(p);
  await p.press(p.a);
  assert.deepEqual(p.looks(), ['on', 'on']); talking(p);
  p.a.voice.setAway(true); await p.flush();
  assert.equal(p.a.open, 0, 'no microphone in the background');
  p.a.voice.setAway(false); await p.flush(); talking(p);
});

test('both ask at the same moment, and a yes that comes too late', async () => {
  const p = pair([false, false]);
  await p.flush();
  await Promise.all([p.a.voice.press(), p.b.voice.press()]);
  await p.flush();
  assert.deepEqual(p.looks(), ['on', 'on']); talking(p);
  const q = pair([false, false]);
  await q.flush();
  await q.press(q.a);
  await Promise.all([q.a.voice.press(), q.b.voice.press()]);       // taken back while the other one accepts
  await q.flush();
  assert.deepEqual(q.looks(), ['off', 'off']); silent(q);
});

test('without the microphone nobody is asked, and an app without voice chat has no button', async () => {
  const p = pair([false, false], [false, true]);
  await p.flush();
  await p.press(p.a);
  assert.deepEqual([...p.looks(), p.b.pings], ['blocked', 'off', 0]);
  p.a.voice.close(); p.b.voice.close();
  const alone = pair([true, true]);
  assert.equal(alone.a.voice.look(), '');
  await alone.a.voice.press(); silent(alone);
});

test('voice chat is picked with Friends and Random, not with somebody on the same Wi-Fi', () => {
  const keys = online => menuKeys({ screen: 'multi', games: [], game: { characters: [] }, online });
  assert.deepEqual(keys({ mic: true, found: { mine: false } }), ['accept', 'decline', 'voice']);
  assert.deepEqual(keys({ mic: true, found: { mine: true } }), ['cancelInvite', 'voice']);
  assert.deepEqual(keys({ mic: true, incoming: { from: { id: 4 } } }), ['accept', 'decline', 'voice']);
  assert.deepEqual(keys({ mic: true, outgoing: { to: null } }), ['cancelInvite', 'voice']);
  assert.deepEqual(keys({ mic: true, incoming: { from: { id: 'lan-1' } } }), ['accept', 'decline']);
  assert.deepEqual(keys({ mic: false, found: { mine: false } }), ['accept', 'decline']);
});
