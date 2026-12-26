// What an update is (scripts/content.mjs) and which one a phone takes (web/host/updates.js). The whole way in a browser:
// tests/updates.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { clean, contentOf, contentText, FEED, ORIGIN, partOf, PUBLISHED, served, SERVER, source, versionsOf, workingFiles } from '../scripts/content.mjs';
import { plan } from '../web/host/updates.js';

const app = { 'host/host.js': 'host 1', 'controllers/index.js': 'pads', 'games/football/manifest.json': '{}', 'games/football/sim.js': 'ball',
  'games/duel/manifest.json': '{}', 'games/duel/sim.js': 'rules 1', 'games/duel/assets/kaveh/kaveh.glb': 'model 1', 'controllers/duel/moves.js': 'moves' };
const list = (changes = {}, time = 1) => contentOf(Object.entries({ ...app, ...changes }).filter(([, text]) => text !== null)
  .map(([file, text]) => [file, Buffer.from(text)]), { time, from: 'https://files/' });
const base = list(), idle = { shell: 1, have: [], base: base.batch };

test('Consolak and Kombat are each one whole with one hash', () => {
  assert.deepEqual(['web/host/host.js', 'games/duel/sim.js', 'controllers/duel/moves.js', 'games/football/sim.js', 'controllers/index.js'].map(partOf),
    ['consolak', 'duel', 'duel', 'consolak', 'consolak']);
  for (const file of ['web/host/host.js', 'games/duel/sim.js']) assert.equal(source(served(file)), file);
  const fighter = list({ 'games/duel/new.js': 'a new fighter' }), page = list({ 'host/host.js': 'host 2' });
  assert.equal(fighter.parts.consolak, base.parts.consolak); assert.notEqual(fighter.parts.duel, base.parts.duel);
  assert.equal(page.parts.duel, base.parts.duel); assert.notEqual(page.parts.consolak, base.parts.consolak);
  assert.equal(new Set([base, fighter, page].map(c => c.batch)).size, 3);
  assert.deepEqual(list(), base, 'the same files give the same hash');
  assert.deepEqual(JSON.parse(contentText(base)), base);
});

test('the versions people see: the app 0.27.0, its updates 0.27.001, 0.27.002, each part by itself', () => {
  const first = { app: '0.27.0', parts: { consolak: 'a', duel: 'b' } };                 // published before there were names
  assert.deepEqual(versionsOf({ consolak: 'a2', duel: 'b' }, first, '0.27.0', true), { consolak: '0.27.001', duel: '0.27.0' });
  const second = { app: '0.27.0', parts: { consolak: 'a2', duel: 'b' }, versions: { consolak: '0.27.001', duel: '0.27.0' } };
  assert.deepEqual(versionsOf({ consolak: 'a3', duel: 'b2' }, second, '0.27.0', true), { consolak: '0.27.002', duel: '0.27.001' });
  assert.deepEqual(versionsOf(second.parts, second, '0.27.1', true), second.versions, 'what did not change keeps its name');
  assert.deepEqual(versionsOf({ consolak: 'a3', duel: 'b2' }, { ...second, versions: { consolak: '0.27.099', duel: '0.26.150' } }, '0.27.1', true), { consolak: '0.27.100', duel: '0.27.001' });
  assert.deepEqual(versionsOf({ consolak: 'a2', duel: 'b2' }, second, '0.28.0', false), { consolak: '0.27.001', duel: '0.28.0' }, 'a new app');
  assert.deepEqual(versionsOf({ consolak: 'a4', duel: 'b' }, null, '0.27.0', true), { consolak: '0.27.001', duel: '0.27.001' });
  const now = (consolak, duel) => ({ app: '0.28.0', parts: { consolak: 'a', duel: 'b' }, versions: { consolak, duel } });
  assert.deepEqual(versionsOf({ consolak: 'a2', duel: 'b2' }, now('0.28.101', '0.28.999'), '0.28.0', true), { consolak: '0.28.002', duel: '0.28.1000' }, 'the count once began at 101');
  assert.deepEqual(versionsOf({ consolak: 'a2', duel: 'b2' }, now('0.28.101', '0.28.004'), '0.29.0', true), { consolak: '0.29.001', duel: '0.29.001' }, 'a new line begins again');
  assert.deepEqual(versionsOf({ consolak: 'a2', duel: 'b2' }, now('0.28.5', '0.28.0'), '0.28.5', true), { consolak: '0.28.001', duel: '0.28.001' }, '0.28.5 is an app, not the fifth update');
});

test('two phones play together with the same code, whatever the pictures look like', () => {
  assert.notEqual(list({ 'games/duel/sim.js': 'rules 2' }).games.duel, base.games.duel);
  assert.equal(list({ 'games/duel/sim.js': 'rules 2' }).games.football, base.games.football);
  assert.equal(list({ 'games/duel/assets/kaveh/kaveh.glb': 'model 2' }).games.duel, base.games.duel);
  assert.ok(`football@${base.games.football}`.length <= 24, 'the server takes no longer names');
});

test('a checkout with Windows line ends is the same version', () => {
  assert.equal(clean('a.js', Buffer.from('a\r\nb\r\n')).toString(), 'a\nb\n');
  const glb = Buffer.from('a\r\nb'); assert.equal(clean('a.glb', glb), glb);
});

test('a phone takes what is newer and downloads only what changed', () => {
  assert.equal(plan(base, base, idle), null);
  const next = list({ 'games/duel/sim.js': 'rules 2', 'games/duel/new.glb': 'new', 'host/host.js': 'host 2' }, 2), update = plan(next, base, idle);
  assert.deepEqual([update.batch, update.parts, update.app], [next.batch, ['consolak', 'duel'], false]);
  assert.deepEqual(update.need.map(f => f[0]).sort(), ['https://files/games/duel/new.glb', 'https://files/games/duel/sim.js', 'https://files/web/host/host.js']);
  assert.equal(update.total, 'rules 2'.length + 'new'.length + 'host 2'.length);
  assert.deepEqual(Object.keys(update.using.files).sort(), ['games/duel/new.glb', 'games/duel/sim.js', 'host/host.js']);
  // An app that is newer than what was published last
  assert.equal(plan(list({ 'games/duel/sim.js': 'rules 0' }, 0), base, idle), null);
  // Half of it arrived earlier
  assert.equal(plan(next, base, { ...idle, have: [next.files['games/duel/new.glb'][1]] }).done, 3);
});

test('Consolak first, when the app opens; Kombat later, when it is opened', () => {
  const older = plan(list({ 'games/duel/sim.js': 'rules 1b' }, 2), base, idle).using, has = using => ({ ...idle, using, have: Object.values(using.files) });
  const next = list({ 'games/duel/sim.js': 'rules 2', 'controllers/duel/moves.js': 'moves 2', 'host/host.js': 'host 2' }, 3);
  for (const state of [idle, has(older)]) {
    const now = state.using || base, { first, ...whole } = plan(next, base, state);
    assert.deepEqual([whole.parts, first.parts], [['consolak', 'duel'], ['consolak']]);
    assert.deepEqual(first.need.map(f => f[0]), ['https://files/web/host/host.js']);
    // Kombat stays exactly as it is, also when it came with an update
    const { using } = first;
    assert.deepEqual(using.parts, { consolak: next.parts.consolak, duel: now.parts.duel });
    assert.deepEqual(using.games, { football: next.games.football, duel: now.games.duel });
    assert.equal(using.files['games/duel/sim.js'], state.using?.files['games/duel/sim.js']);
    assert.ok(![next.batch, now.batch].includes(using.batch));
    // Then only Kombat waits, known from the list that was kept
    const rest = plan(using.later, base, has(using));
    assert.deepEqual([rest.parts, rest.first, rest.batch, rest.need.length], [['duel'], undefined, next.batch, 2]);
    assert.deepEqual([rest.using.parts, rest.using.later], [next.parts, undefined]);
    assert.deepEqual(rest.using.files, whole.using.files, 'the same as both at once');
    assert.equal(plan(next, base, has(rest.using)), null);
    // A newer list takes the place of the one that was kept
    assert.deepEqual(plan(list({ 'games/duel/sim.js': 'rules 3', 'host/host.js': 'host 2' }, 4), base, has(using)).parts, ['duel']);
  }
  assert.equal(plan(next, base, { ...idle, failed: { batch: plan(next, base, idle).first.batch, times: 2 } }), null, 'Kombat does not come without its Consolak');
});

test('a new Consolak starts beside an older Kombat: it needs only these names of it', () => {
  // The menu opens before Kombat has its update. A name that an older Kombat does not have would stop the whole page
  const known = { 'moves.js': ['FIGHTER_MOVES', 'MOVE_TABS', 'movePage'] }, used = {};
  for (const [file, data] of workingFiles()) {
    if (!file.endsWith('.js') || partOf(file) === 'duel' || file.startsWith('vendor/')) continue;
    for (const [, names, from] of data.toString().matchAll(/^(?:import|export)\s+([^;]*?)\s+from\s+['"][^'"]*\/duel\/([^'"]+)['"]/gm))
      (used[from] ??= new Set()), names.replace(/[{}]/g, '').split(',').forEach(n => used[from].add(n.trim().split(/\s/)[0]));
  }
  assert.deepEqual(Object.fromEntries(Object.entries(used).map(([f, n]) => [f, [...n].sort()])), known);
});

test('from one update to the next, and back to a file the app came with', () => {
  const first = list({ 'games/duel/sim.js': 'rules 2', 'host/host.js': 'host 2' }, 2), using = plan(first, base, idle).using;
  const state = { ...idle, using, have: Object.values(using.files) };
  assert.equal(plan(first, base, state), null);
  const second = list({ 'games/duel/sim.js': 'rules 2', 'host/host.js': 'host 1' }, 3), update = plan(second, base, state);
  assert.deepEqual([update.parts, update.need, Object.keys(update.using.files)], [['consolak'], [], ['games/duel/sim.js']]);
});

test('no update that this app cannot run, that failed twice or that is damaged', () => {
  const next = list({ 'games/duel/sim.js': 'rules 2' }, 2);
  assert.deepEqual([plan({ ...next, shell: 2 }, base, idle).app, plan({ ...next, shell: 2 }, base, idle).need], [true, []]);
  assert.ok(plan(next, base, { ...idle, failed: { batch: next.batch, times: 1 } }));
  assert.equal(plan(next, base, { ...idle, failed: { batch: next.batch, times: 2 } }), null);
  assert.ok(plan(list({ 'games/duel/sim.js': 'rules 3' }, 3), base, { ...idle, failed: { batch: next.batch, times: 2 } }), 'the one after it is a new chance');
  for (const broken of [null, {}, { ...next, format: 2 }, { ...next, parts: {} }, { ...next, files: { '../x': [1, 'a'.repeat(64)] } }, { ...next, files: { x: [1, 'zz'] } }])
    assert.equal(plan(broken, base, idle), null);
});

test('the server and the scripts agree on where the newest version is', () => {
  const server = fs.readFileSync(new URL('../server/src/main.rs', import.meta.url), 'utf8');
  assert.equal(FEED[0], SERVER + '/api/version');
  assert.match(server, /route\("\/api\/version"/); assert.match(server, /route\("\/api\/content"/); assert.match(server, /include_str!\("\.\.\/content\.json"\)/);
  const now = JSON.parse(fs.readFileSync(new URL('../' + PUBLISHED, import.meta.url), 'utf8'));
  assert.ok(now.from.startsWith(ORIGIN) && now.batch && now.app);
  // Vercel builds main only; the branch with the copy of the list carries the same settings (publish-update.mjs)
  assert.deepEqual(JSON.parse(fs.readFileSync(new URL('../server/vercel.json', import.meta.url), 'utf8')).git.deploymentEnabled, { '**': false, main: true });
  assert.doesNotMatch(Object.keys(contentOf(workingFiles(), { time: 1 }).files).join('\n'), /server\//, 'publishing does not change what it publishes');
});

test('every file of the project can be part of an update', () => {
  const content = contentOf(workingFiles(), { time: 2, from: 'https://files/' });
  assert.ok(content.files['games/duel/assets/models/arena/arena.glb'] && content.files['games/duel/assets/audio/ann_fight.mp3'], 'the whole of Kombat is in the app');
  assert.ok(content.files['host/host.js'] && content.games.duel && content.games.football);
  const empty = { ...base, files: {} }, update = plan(content, empty, idle);
  assert.equal(Object.keys(update.using.files).length, Object.keys(content.files).length);
});
