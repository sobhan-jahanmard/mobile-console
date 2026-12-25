// Sends the last commit to the phones, without a new app: Consolak, Kombat, or both, whichever changed.
//   npm run update            says what phones would get
//   npm run update -- --send  publishes it
// The files themselves come from this commit on GitHub, so it must be pushed first. What is published is only the list
// (content.json) on the branch consolak-updates; the apps look there. Nothing else reaches the phones: not an ordinary push.
// To take an update back: revert the commit and publish again.
import { execFileSync, spawnSync } from 'node:child_process';
import { BRANCH, commitTime, contentOf, contentText, FOLDERS, ORIGIN, ROOT, served, source } from './content.mjs';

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
const content = contentOf(files, { time: commitTime(), from: ORIGIN + commit + '/' });

const tip = spawnSync('git', ['fetch', '-q', 'origin', `+refs/heads/${BRANCH}:refs/remotes/origin/${BRANCH}`], { cwd: ROOT }).status === 0
  ? git(['rev-parse', `origin/${BRANCH}`]).trim() : null;
const old = tip && JSON.parse(git(['show', tip + ':content.json']));
const names = { consolak: 'Consolak', duel: 'Kombat' };
console.log(`Commit ${commit.slice(0, 7)} · batch ${content.batch}`);
for (const part in content.parts) console.log(`  ${names[part]}  ${content.parts[part]}${!old ? '' : old.parts[part] === content.parts[part] ? '  (the same as now)' : `  (now ${old.parts[part]})`}`);
if (old) {
  const changed = Object.entries(content.files).filter(([file, [, sha]]) => old.files[file]?.[1] !== sha);
  console.log(`  ${changed.length} files, ${(changed.reduce((n, [, [size]]) => n + size, 0) / 1048576).toFixed(1)} MB since the last update`);
  for (const [file] of changed.slice(0, 12)) console.log('    ' + source(file));
  if (changed.length > 12) console.log('    …');
  if (old.batch === content.batch) { console.log('Phones have this already.'); process.exit(0); }
  if (old.time >= content.time) stop('The published update is not older than this commit: phones would ignore it.');
}
if (!pushed) stop('This commit is not on origin/main yet. Push it first: phones download the files from there.');
if (!send) { console.log('Nothing sent. To publish: npm run update -- --send'); process.exit(0); }

// A commit with this one file, made without touching the folder or the current branch
const blob = git(['hash-object', '-w', '--stdin'], { input: contentText(content) }).trim();
const tree = git(['mktree'], { input: `100644 blob ${blob}\tcontent.json\n` }).trim();
const next = git(['commit-tree', tree, ...tip ? ['-p', tip] : [], '-m', `Update ${content.batch} from ${commit.slice(0, 7)}`]).trim();
git(['push', '-q', 'origin', `${next}:refs/heads/${BRANCH}`]);
console.log('Published. Phones see it within about 5 minutes.');
