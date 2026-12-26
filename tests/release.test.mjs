import test from 'node:test';
import assert from 'node:assert/strict';
import { listOf, notesOf, UPDATES, withUpdate } from '../scripts/release.mjs';

test('the list of changes leaves out titles that say nothing to a player', () => {
  assert.equal(listOf(['Arash: a new kick', 'Version 0.28.0', 'Publish update: Consolak 0.27.107, Kombat 0.27.108', '', "Merge branch 'x'"]), '- Arash: a new kick');
  assert.match(notesOf('1.2.3', ''), /Consolak-1\.2\.3-android\.apk[\s\S]*Small fixes/);
});

test('updates are added to the page of their version, newest first and once', () => {
  const page = notesOf('0.28.0', '- Voice chat');
  const one = withUpdate(page, 'Kombat 0.28.101', '- First');
  const two = withUpdate(one.replace(/\n/g, '\r\n'), 'Kombat 0.28.102', '- Second'); // GitHub may answer with \r\n
  assert.ok(two.startsWith(page.trimEnd()));
  assert.equal(two.split(UPDATES).length, 2);
  assert.equal(two.split('The app takes these').length, 2);
  assert.ok(two.indexOf('- Second') < two.indexOf('- First') && two.indexOf('- First') > 0);
  assert.equal(withUpdate(two, 'Kombat 0.28.101', '- First'), two);
});
