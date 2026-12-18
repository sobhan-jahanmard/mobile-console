// Run after publishing art changes. Only immutable game data (never scripts) is downloaded.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const dir = 'games/duel/assets/';
const files = execFileSync('git', ['ls-files', dir + 'audio', dir + 'models'], { encoding: 'utf8' });
const packs = { duel: [], shadow: [], temple: [] };
for (const file of files.trim().split('\n')) {
  if (!/\.(mp3|glb|bin|json|jpg)$/.test(file)) continue;
  const pack = file.includes('/shadow/') ? 'shadow' : file.includes('/arena/') ? 'temple' : 'duel';
  const data = execFileSync('git', ['show', `${revision}:${file}`], { maxBuffer: 64 << 20 });
  packs[pack].push([file.slice(dir.length), data.length, createHash('sha256').update(data).digest('hex')]);
}
fs.writeFileSync('games/duel/packs.json', JSON.stringify({ revision, packs }, null, 2) + '\n');
