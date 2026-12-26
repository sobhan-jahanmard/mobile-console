// Sends the last commit to the phones, without a new app: Consolak, Kombat, or both, whichever changed.
//   npm run update            says what phones would get
//   npm run update -- --send  publishes it
// The files themselves come from this commit on GitHub, so it must be pushed first. What is published is only the list with
// the hashes: server/content.json, committed and pushed here, so the online server starts again with it and tells the phones
// (/api/version). A copy goes to the branch consolak-updates, for when the server is down. An ordinary push reaches no phone.
// To take an update back: revert the commit and publish again.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { BRANCH, commitTime, contentOf, contentText, FOLDERS, ORIGIN, PUBLISHED, ROOT, served, SERVER, source, versionsOf } from './content.mjs';
import { addUpdate } from './release.mjs';
import { readVersion } from './version.mjs';

const git = (args, options = {}) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 30, ...options });
const stop = text => { console.error(text); process.exit(1); };
const send = process.argv.includes('--send');

git(['fetch', '-q', 'origin', '+refs/heads/main:refs/remotes/origin/main']);
const commit = git(['rev-parse', 'HEAD']).trim();
const pushed = spawnSync('git', ['merge-base', '--is-ancestor', commit, 'origin/main'], { cwd: ROOT }).status === 0;
const dirty = git(['status', '--porcelain', '--', ...FOLDERS]).trim();
if (dirty) console.log('Not in the update, because it is not committed:\n' + dirty + '\n');

// The files as they are in the commit, not in the folder
const entries = git(['ls-tree', '-r', '-z', commit, '--', ...FOLDERS]).split('\0').filter(Boolean)
  .map(line => { const [head, file] = line.split('\t'); return { file, id: head.split(' ')[2] }; }).filter(e => !/(^|\/)\./.test(e.file));
const blobs = execFileSync('git', ['cat-file', '--batch'], { cwd: ROOT, input: entries.map(e => e.id + '\n').join(''), maxBuffer: 1 << 30 });
let at = 0;
const files = entries.map(({ file }) => {
  const end = blobs.indexOf(10, at), size = Number(blobs.toString('latin1', at, end).split(' ')[2]);
  const data = blobs.subarray(end + 1, end + 1 + size);
  at = end + 1 + size + 1;
  return [served(file), data];
});
const content = contentOf(files, { time: commitTime(), from: ORIGIN + commit + '/', app: readVersion().version });

const onServer = spawnSync('git', ['show', 'origin/main:' + PUBLISHED], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
const old = onServer.status === 0 ? JSON.parse(onServer.stdout) : null;
content.versions = versionsOf(content.parts, old, content.app, true);
const names = { consolak: 'Consolak', duel: 'Kombat' };
console.log(`Commit ${commit.slice(0, 7)} · batch ${content.batch}`);
for (const part in content.parts) {
  const now = !old ? '' : old.parts[part] === content.parts[part] ? '  the same as now' : `  now ${old.versions?.[part] || old.app}`;
  console.log(`  ${names[part].padEnd(8)}  ${content.versions[part]}  (${content.parts[part]})${now}`);
}
const same = old?.batch === content.batch;
if (old && !same) {
  const changed = Object.entries(content.files).filter(([file, [, sha]]) => old.files[file]?.[1] !== sha);
  console.log(`  ${changed.length} files, ${(changed.reduce((n, [, [size]]) => n + size, 0) / 1048576).toFixed(1)} MB since the last update`);
  for (const [file] of changed.slice(0, 12)) console.log('    ' + source(file));
  if (changed.length > 12) console.log('    …');
  if (old.time >= content.time) stop('The published update is not older than this commit: phones would ignore it.');
}
if (!pushed) stop('This commit is not on origin/main yet. Push it first: phones download the files from there.');
if (!send) { console.log(same ? 'Phones have this already.' : 'Nothing sent. To publish: npm run update -- --send'); process.exit(0); }

// 1. For the server
const text = same ? onServer.stdout : contentText(content);
if (!same) {
  if (commit !== git(['rev-parse', 'origin/main']).trim()) stop('origin/main has newer commits. Pull them first.');
  if (git(['rev-parse', '--abbrev-ref', 'HEAD']).trim() !== 'main') stop('Publish from the branch main.');
  fs.writeFileSync(path.join(ROOT, PUBLISHED), text);
  git(['add', '--', PUBLISHED], { stdio: 'pipe' });
  git(['commit', '-q', '-m', `Publish update: Consolak ${content.versions.consolak}, Kombat ${content.versions.duel}`, '--', PUBLISHED], { stdio: 'pipe' });
  git(['push', '-q', 'origin', 'HEAD:refs/heads/main']);
}
// 2. The copy on GitHub: a commit with the list alone, made without touching the folder or the current branch. The server's
// vercel.json goes with it: it tells Vercel to build only main. Without it Vercel tries this branch too, and fails
const tip = spawnSync('git', ['fetch', '-q', 'origin', `+refs/heads/${BRANCH}:refs/remotes/origin/${BRANCH}`], { cwd: ROOT }).status === 0
  ? git(['rev-parse', `origin/${BRANCH}`]).trim() : null;
const blob = git(['hash-object', '-w', '--stdin'], { input: text }).trim();
const settings = git(['rev-parse', commit + ':server/vercel.json']).trim();
const folder = git(['mktree'], { input: `100644 blob ${settings}\tvercel.json\n` }).trim();
const tree = git(['mktree'], { input: `100644 blob ${blob}\tcontent.json\n040000 tree ${folder}\tserver\n` }).trim();
if (!tip || git(['rev-parse', tip + '^{tree}']).trim() !== tree) {
  const next = git(['commit-tree', tree, ...tip ? ['-p', tip] : [], '-m', `Update ${content.batch} from ${commit.slice(0, 7)}`]).trim();
  git(['push', '-q', 'origin', `${next}:refs/heads/${BRANCH}`]);
}
// 3. The version's page on GitHub says what is new. The update is out already, so a problem here stops nothing
if (!same) {
  try {
    const from = /[0-9a-f]{40}/.exec(old?.from)?.[0];
    console.log(addUpdate({ app: content.app, title: `Consolak ${content.versions.consolak}, Kombat ${content.versions.duel}`, from, to: commit, folders: FOLDERS }));
  } catch (error) { console.log('Not added to the release on GitHub: ' + (error.stderr || error.message)); }
}
// 4. Vercel builds the server again after the push, which takes a few minutes
if (process.argv.includes('--no-wait')) { console.log('Published.'); process.exit(0); }
console.log('Published. Waiting for the server…');
for (const end = Date.now() + 9 * 60000; Date.now() < end; await new Promise(resolve => setTimeout(resolve, 5000))) {
  const live = await fetch(SERVER + '/api/version', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
  if (live?.batch === content.batch) { console.log(`Live: Consolak ${content.versions.consolak}, Kombat ${content.versions.duel}`); process.exit(0); }
}
stop('The server does not say the new version yet. Look at the deployment in the Vercel panel.');
