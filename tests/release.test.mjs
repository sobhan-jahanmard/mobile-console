import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { APPS, listOf, notesOf, UPDATES, withUpdate } from '../scripts/release.mjs';

test('the list of changes leaves out titles that say nothing to a player', () => {
  assert.equal(listOf(['Arash: a new kick', 'Version 0.28.0', 'Publish update: Consolak 0.27.107, Kombat 0.27.108', '', "Merge branch 'x'"]), '- Arash: a new kick');
  assert.match(notesOf(''), /Consolak-android\.apk[\s\S]*Small fixes/);
});

test('the download page of the site links to the files of the newest release', () => {
  const page = fs.readFileSync(new URL('../server/site/download.html', import.meta.url), 'utf8');
  for (const name of Object.values(APPS)) assert.equal(page.split(`/releases/latest/download/${name}"`).length, 2, name);
  assert.ok(page.includes("fetch('/api/version'") && page.includes(UPDATES), 'the newest version and its news count updates too');
});

test('updates are added to the page of their version, newest first and once', () => {
  const page = notesOf('- Voice chat');
  const one = withUpdate(page, 'Kombat 0.28.101', '- First');
  const two = withUpdate(one.replace(/\n/g, '\r\n'), 'Kombat 0.28.102', '- Second'); // GitHub may answer with \r\n
  assert.ok(two.startsWith(page.trimEnd()));
  assert.equal(two.split(UPDATES).length, 2);
  assert.equal(two.split('The app takes these').length, 2);
  assert.ok(two.indexOf('- Second') < two.indexOf('- First') && two.indexOf('- First') > 0);
  assert.equal(withUpdate(two, 'Kombat 0.28.101', '- First'), two);
});
