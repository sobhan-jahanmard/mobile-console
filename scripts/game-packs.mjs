// Run after committing the asset changes. The catalog points only to immutable data files.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { PACK_IDS, packFor, validCatalog } from '../games/duel/pack-catalog.js';

const dir = 'games/duel/assets/';
const catalogPath = 'games/duel/packs.json';
const previous = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const files = execFileSync('git', ['ls-tree', '-r', '--name-only', revision, dir + 'audio', dir + 'models'], { encoding: 'utf8' });
const packs = Object.fromEntries(PACK_IDS.map(id => [id, { version: 1, files: [] }]));
for (const file of files.trim().split('\n')) {
  const path = file.slice(dir.length), id = packFor(path);
  if (!id) continue;
  const data = execFileSync('git', ['show', `${revision}:${file}`], { maxBuffer: 64 << 20 });
  packs[id].files.push([path, data.length, createHash('sha256').update(data).digest('hex')]);
}
let changed = false;
for (const id of PACK_IDS) {
  const old = previous.packs[id];
  if (!previous.format) continue;
  const same = JSON.stringify(old.files) === JSON.stringify(packs[id].files);
  packs[id].version = old.version + (same ? 0 : 1);
  changed ||= !same;
}
if (previous.format && !changed) {
  console.log('No pack files changed.');
} else {
  const next = { format: 1, version: previous.format ? previous.version + 1 : 1, revision, packs };
  if (!validCatalog(next, previous.format ? previous : undefined)) throw new Error('Incompatible content catalog');
  fs.writeFileSync(catalogPath, JSON.stringify(next, null, 2) + '\n');
  console.log(`Content catalog v${next.version} from ${revision}`);
}
