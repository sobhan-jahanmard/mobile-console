// What the pages of the app are made of: a list of every file with its hash, in two parts that are updated as a whole.
//   consolak  the console itself: web/, controllers/, football and the list of games
//   duel      Kombat: games/duel and controllers/duel, so code, moves, fighters, arenas and sounds together
// The list is content.json. The one in the app says what the app came with (sync-web.mjs), the published one what phones
// should have now (publish-update.mjs). A phone downloads the files whose hash it does not have (web/host/updates.js).
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readVersion } from './version.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FOLDERS = ['web', 'games', 'controllers'];
// Count this up, here and in ContentStore.java and ContentStore.swift, when the pages need something new from the native apps. Phones
// with an older app then hear that they need a new one, instead of getting pages that don't work there.
export const SHELL = 1;
export const BRANCH = 'consolak-updates';
export const ORIGIN = 'https://raw.githubusercontent.com/sobhan-jahanmard/mobile-console/';
// Where phones ask for the newest version, in this order: the server says the hashes and where the list is; if it does not
// answer, the same list on GitHub
export const SERVER = 'https://consolak.vercel.app';
export const PUBLISHED = 'server/content.json';
export const FEED = [SERVER + '/api/version', ORIGIN + BRANCH + '/content.json'];

export const partOf = file => /^(games|controllers)\/duel\//.test(file) ? 'duel' : 'consolak';
/** 'web/host/host.js' in the project is served as 'host/host.js'; games/ and controllers/ keep their names */
export const served = file => file.replace(/^web\//, '');
export const source = file => /^(games|controllers)\//.test(file) ? file : 'web/' + file;
const sha = data => createHash('sha256').update(data).digest('hex');

const TEXT = /\.(js|mjs|css|html|json|svg|md|txt)$/;
/** Git keeps text files with LF. A checkout on Windows may have CRLF, and that must not look like another file */
export function clean(file, data) {
  return TEXT.test(file) && data.includes('\r\n') ? Buffer.from(data.toString('utf8').replace(/\r\n/g, '\n')) : data;
}

/** The files of the working folder: [path as it is served, content] */
export function* workingFiles(root = ROOT) {
  for (const folder of FOLDERS) {
    for (const entry of fs.readdirSync(path.join(root, folder), { recursive: true, withFileTypes: true })) {
      if (!entry.isFile() || entry.name.startsWith('.')) continue;
      const full = path.join(entry.parentPath || entry.path, entry.name);
      const file = path.relative(root, full).split(path.sep).join('/');
      yield [served(file), clean(file, fs.readFileSync(full))];
    }
  }
}

/** Time of the last commit: of two lists the later one is newer */
export const commitTime = (cwd = ROOT) => Number(execFileSync('git', ['show', '-s', '--format=%ct', 'HEAD'], { cwd, encoding: 'utf8' }));

/** The names people see: { consolak: '0.28.002', duel: '0.28.001' }. A new app brings its own version, 0.28.0; every update of a
 *  part counts on from 001 in the line of that app, always with three digits. A part that did not change keeps its name. The
 *  hashes decide, not these. Until 2026-12-26 the count began at 101: 0.28.101 was the first of its line, so 0.28.002 follows it.
 *  old: the list published last */
export function versionsOf(parts, old, app, update) {
  const line = app.replace(/\.\d+$/, '.');
  return Object.fromEntries(Object.entries(parts).map(([part, hash]) => {
    const last = old && (old.versions?.[part] || old.app);
    if (last && old.parts[part] === hash) return [part, last];
    const own = !last?.startsWith(line) ? '' : last === '0.28.101' ? '001' : last.slice(line.length);
    const count = /^\d{3,}$/.test(own) ? Number(own) : 0;                      // 0.28.5 is an app, not the fifth update
    return [part, update ? line + String(count + 1).padStart(3, '0') : app];
  }));
}
/** What an app built from the working folder brings */
export function ownContent(files, options) {
  const content = contentOf(files, { time: commitTime(), ...options });
  const old = JSON.parse(fs.readFileSync(path.join(ROOT, PUBLISHED), 'utf8'));
  return { ...content, versions: versionsOf(content.parts, old, readVersion().version, false) };
}

/** files: [path, content] of all of them. from: where a phone can download them, app: the version of the apps then; both for a
 *  published list */
export function contentOf(files, { time, feed = FEED, from, app } = {}) {
  const list = {};
  for (const [file, data] of files) list[file] = [data.length, sha(data)];
  const names = Object.keys(list).sort();
  const hash = wanted => sha(names.filter(wanted).map(file => file + ' ' + list[file][1] + '\n').join(''));
  const parts = { consolak: hash(file => partOf(file) === 'consolak').slice(0, 12), duel: hash(file => partOf(file) === 'duel').slice(0, 12) };
  // Two phones play a game together only if its code is the same on both: a number made from that code
  const games = {};
  for (const id of new Set(names.map(file => /^games\/([^/]+)\/manifest\.json$/.exec(file)?.[1]).filter(Boolean))) {
    const code = new RegExp(`^(games|controllers)/${id}/(.*\\.js|manifest\\.json)$`);
    games[id] = parseInt(hash(file => code.test(file)).slice(0, 7), 16) || 1;
  }
  return { format: 1, shell: SHELL, time, batch: sha(parts.consolak + parts.duel).slice(0, 12), parts, games, feed, ...from && { from }, ...app && { app },
    files: Object.fromEntries(names.map(file => [file, list[file]])) };
}
export const contentText = content => JSON.stringify(content).replace(/(\],)(?=")/g, '$1\n') + '\n';
