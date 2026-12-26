// The page every version has on GitHub (Releases), with both apps to download and what is new in it.
//   npm run release            says what would be published
//   npm run release -- --send  publishes it, for the version in package.json
// The .apk is the one built on this PC (dist/), never the one from GitHub Actions: every cloud build is signed with another
// key, and Android refuses to install it over the app people already have. The .ipa comes from the "Mobile build" run of the
// same version, and is downloaded into dist/ when it is not there yet. The tag stands on the commit of that run.
// Updates without a new app (npm run update -- --send) add their own lines to the page of the version they belong to.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readVersion } from './version.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (cmd, args, options = {}) => execFileSync(cmd, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'pipe'], ...options });
const git = args => run('git', args).trim();
const quiet = f => { try { return f(); } catch { return null; } };
export const APPS = { android: 'Consolak-android.apk', ios: 'Consolak-ios.ipa' };
export const UPDATES = '## Updates inside the app';

// Commit titles as a list. Titles that say nothing to a player are left out
export const listOf = titles => titles.filter(t => t && !/^(Publish update|Version \d|Merge |Docs: )/.test(t)).map(t => '- ' + t).join('\n');
const titles = (from, to, folders = []) => git(['log', '--format=%s', from ? `${from}..${to}` : to, '--', ...folders]).split('\n');

export function notesOf(changes) {
  return `**Android:** download \`Consolak-android.apk\` and open it on the phone. It installs over the older app.
**iPhone:** \`Consolak-ios.ipa\` is not signed. Sign and install it from a computer, for example with Impactor.

## What is new
${changes || '- Small fixes'}
`;
}

// The newest update stands first, under its own heading at the end of the page. The same update is never written twice
export function withUpdate(body, title, changes) {
  const text = body.replace(/\r\n/g, '\n').trimEnd(), head = `### ${title}`;
  if (text.split('\n').includes(head)) return text + '\n';
  const block = `${head}\n${changes || '- Small fixes'}`;
  const [before, after] = text.split('\n' + UPDATES + '\n');
  return `${before.trimEnd()}\n\n${UPDATES}\nThe app takes these by itself when it opens.\n\n${block}\n`
    + (after ? '\n' + after.replace(/^The app takes these.*\n+/, '').trim() + '\n' : '');
}

// Called by publish-update.mjs once an update is out. Says what it did
export function addUpdate({ app, title, from, to, folders }) {
  const tag = 'v' + app;
  const body = quiet(() => JSON.parse(run('gh', ['release', 'view', tag, '--json', 'body'])).body);
  if (body === null) return `${tag} has no release on GitHub: npm run release -- --send`;
  // What the app itself brought is on the page already: the first update after a new app starts at its tag
  git(['fetch', '-q', '--tags', 'origin']);
  if (!from || quiet(() => git(['merge-base', '--is-ancestor', from, tag])) !== null) from = tag;
  const changes = listOf(titles(from, to, folders));
  if (!changes) return `Nothing to add to the release ${tag} on GitHub.`;
  run('gh', ['release', 'edit', tag, '--notes-file', '-'], { input: withUpdate(body, title, changes) });
  return `Added to the release ${tag} on GitHub.`;
}

function main() {
  const stop = text => { console.error(text); process.exit(1); };
  const { version } = readVersion(), tag = 'v' + version, send = process.argv.includes('--send');
  const versionAt = commit => quiet(() => JSON.parse(git(['show', commit + ':package.json'])).version);
  if (quiet(() => run('gh', ['release', 'view', tag]))) stop(`${tag} is on GitHub already. A new release needs a new version.`);

  git(['fetch', '-q', '--tags', 'origin', '+refs/heads/main:refs/remotes/origin/main']);
  const runs = JSON.parse(run('gh', ['run', 'list', '--workflow', 'mobile-build.yml', '--branch', 'main', '--status', 'success', '--limit', '20', '--json', 'databaseId,headSha']));
  const build = runs.find(r => versionAt(r.headSha) === version);
  if (!build) stop(`No finished "Mobile build" for ${version} yet. Push it, or wait until the run is done.`);

  // Since the release before this one on GitHub (old tags on this PC don't count), or since the version before it when there is none
  const before = JSON.parse(run('gh', ['release', 'list', '--limit', '1', '--json', 'tagName']))[0]?.tagName;
  const last = before || git(['log', '--format=%H', '-G', '"version":', build.headSha, '--', 'package.json']).split('\n').find(c => versionAt(c) !== version);
  const notes = notesOf(listOf(titles(last, build.headSha)));

  const apk = path.join(ROOT, 'dist', `Consolak-${version}-android.apk`), ipa = path.join(ROOT, 'dist', `Consolak-${version}-ios.ipa`);
  if (!fs.existsSync(apk)) stop(`${path.relative(ROOT, apk)} is missing. Build it first: npm run build:mobile`);
  console.log(`${tag} on ${build.headSha.slice(0, 7)}\n  ${path.relative(ROOT, apk)}\n  ${path.relative(ROOT, ipa)}${fs.existsSync(ipa) ? '' : '  (will be downloaded)'}\n\n${notes}`);
  if (!send) return console.log('Nothing published. To publish: npm run release -- --send');

  if (!fs.existsSync(ipa)) run('gh', ['run', 'download', String(build.databaseId), '--name', `Consolak-${version}-ios`, '--dir', path.dirname(ipa)], { stdio: 'inherit' });
  // Without the version in their names, releases/latest/download/<name> is always the newest file: the site's /download uses it
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'consolak-release-'));
  const files = [[apk, APPS.android], [ipa, APPS.ios]].map(([from, name]) => { const to = path.join(folder, name); fs.copyFileSync(from, to); return to; });
  // gh keeps it a draft until both files are up, so nobody sees a page without the apps
  console.log(run('gh', ['release', 'create', tag, ...files, '--target', build.headSha, '--title', `Consolak ${version}`, '--notes-file', '-', '--latest'], { input: notes }).trim());
  fs.rmSync(folder, { recursive: true });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
