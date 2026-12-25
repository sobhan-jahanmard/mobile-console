// The part of the apps that keeps updates (ContentStore.java, ContentStore.swift), for the dev host and the tests: it stores files by
// their hash, serves them instead of those of the app, and goes back if the page never says that the new ones work.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { commitTime, contentOf, contentText, SHELL, workingFiles } from './content.mjs';

export function createContent({ feed, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'consolak-content-')) }) {
  const store = path.join(dir, 'files'), stateFile = path.join(dir, 'state.json');
  let own, text, state, job = null;
  const base = () => own ??= contentOf(workingFiles(), { time: commitTime(), feed });
  const save = () => { fs.writeFileSync(stateFile + '.new', JSON.stringify(state)); fs.renameSync(stateFile + '.new', stateFile); };
  const has = sha => /^[0-9a-f]{64}$/.test(sha) && fs.existsSync(path.join(store, sha));
  const whole = using => !!using && Object.values(using.files).every(has);

  // The start of the app
  function begin() {
    if (state) return;
    try { state = JSON.parse(fs.readFileSync(stateFile, 'utf8')); } catch { state = {}; }
    if (state.base !== base().batch) {                       // a new app: what it brings is newer than what was downloaded for the old one
      fs.rmSync(store, { recursive: true, force: true });
      state = { base: base().batch, sure: true };
    } else if (!state.sure) {                                // the last update never got as far as ready
      const { batch } = state.using;
      state.failed = { batch, times: state.failed?.batch === batch ? state.failed.times + 1 : 1 };
      state.using = state.old;
      state.old = undefined;
      state.sure = true;
    }
    if (!whole(state.using)) state.using = undefined;
    fs.mkdirSync(store, { recursive: true });
    save();
  }

  async function fetchFile(run, [url, sha, size]) {
    const out = createHash('sha256'), chunks = [];
    const response = await fetch(url, { signal: run.abort.signal });
    if (!response.ok) throw Error('HTTP ' + response.status);
    let got = 0;
    for await (const chunk of response.body) { out.update(chunk); chunks.push(chunk); run.busy[sha] = got += chunk.length; }
    if (got !== size || out.digest('hex') !== sha) throw Error('not the file it should be');
    fs.writeFileSync(path.join(store, sha), Buffer.concat(chunks));
  }
  async function work(run) {
    for (let file; job === run && (file = run.queue.shift());) {
      const sha = file[1];
      try { if (!has(sha)) await fetchFile(run, file); } catch (e) { run.errors[sha] = String(e.message); }
      delete run.busy[sha];
    }
  }

  return {
    batch() { begin(); return state.using?.batch || base().batch; },
    bundled: () => text ??= contentText(base()),
    owns: file => file.startsWith(store + path.sep),
    /** The file of an update for this path, or null: then the app's own */
    open(file) { begin(); const sha = state.using?.files[file]; return sha ? path.join(store, sha) : null; },
    status() {
      begin();
      return { shell: SHELL, base: base().batch, using: state.using, failed: state.failed, have: fs.readdirSync(store),
        job: job?.id, busy: job?.busy || {}, errors: job?.errors || {} };
    },
    command(json) {
      begin();
      const m = JSON.parse(json);
      if (m.do === 'fetch') {
        job?.abort.abort();
        job = { id: m.job, queue: [...m.files], busy: {}, errors: {}, abort: new AbortController() };
        for (let i = 0; i < 4; i++) work(job);
      } else if (m.do === 'use' && whole(m.using)) {
        if (state.sure) state.old = state.using;
        Object.assign(state, { using: m.using, sure: false });
        save();
      } else if (m.do === 'ready' && !state.sure) {
        Object.assign(state, { sure: true, old: undefined, failed: undefined });
        save();
        const keep = new Set(Object.values(state.using?.files || {}));
        for (const sha of fs.readdirSync(store)) if (!keep.has(sha)) fs.rmSync(path.join(store, sha));
      }
    },
  };
}
