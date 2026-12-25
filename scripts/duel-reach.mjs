// What the eye sees of every blow, for the rules: how far it touches a rival on the screen, and how far the one who strikes
// leans forward. The game's own renderer plays each move in Chrome; the result is games/duel/roster/seen.js, which sim.js reads.
// Run it after a clip, a weapon, a model or a move changed:
//   node scripts/duel-reach.mjs [ember,frost]      only these fighters; the others keep what they have
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'games/duel/roster/seen.js');
const port = process.env.MC_SHOT_PORT || '18671';
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/dev-host.mjs')], { cwd: ROOT, env: { ...process.env, PORT: port }, stdio: ['ignore', 'pipe', 'inherit'] });
await once(server.stdout, 'data');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH, channel: process.env.CHROMIUM_PATH ? undefined : 'chrome',
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'],
});
try {
  const { ROSTER } = await import(pathToFileURL(path.join(ROOT, 'games/duel/sim.js'))), was = fs.existsSync(OUT) ? (await import(pathToFileURL(OUT))).SEEN : {};
  const todo = process.argv[2] ? process.argv[2].split(',') : [...ROSTER], found = {};
  // One page for each fighter, four at a time: all ten take about a minute
  await Promise.all([0, 1, 2, 3].map(async () => { for (let ch; (ch = todo.shift());) found[ch] = await one(ch); }));
  const now = Object.fromEntries(ROSTER.filter((ch) => found[ch] || was[ch]).map((ch) => [ch, found[ch] || was[ch]]));
  const text = Object.entries(now).map(([ch, list]) => `  ${ch}: {\n${Object.entries(list).map(([mv, r]) => `    ${mv}: ${JSON.stringify(r).replace(/"/g, "'")},`).join('\n')}\n  },`).join('\n');
  fs.writeFileSync(OUT, `// Made by scripts/duel-reach.mjs from what the renderer draws. Don't edit: run it again after a clip, a weapon or a move changed.
// move: [reach, lean, up]
//   reach  how far in front of him the blow touches a rival on the screen, counted like \`reach\` in the tables (0: it is no blow of the body)
//   lean   how far his chest and head are in front of the place where he stands: one sign for every 4 frames, 5 cm each, in base 36
//   up     moves with \`crouch\`: from this frame his head is up again, so high blows meet it (0: he never ducks far, the table alone decides)
export const SEEN = {\n${text}\n};\n`);
  console.log('Wrote', path.relative(ROOT, OUT));
} finally {
  await browser.close();
  server.kill();
}

async function one(ch) {
  const page = await browser.newPage({ viewport: { width: 800, height: 460 } });
  page.setDefaultTimeout(0);
  page.on('pageerror', (e) => { console.error(ch, String(e)); process.exitCode = 1; });
  page.on('console', (m) => { if (m.text().startsWith('#')) console.log(m.text().slice(2)); });
  await page.route('**/shots', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><canvas id="c"></canvas>' }));
  // The working folder, not the installed content packs (as in duel-shots.mjs)
  await page.route('**/games/duel/packs.js', (r) => r.fulfill({ contentType: 'text/javascript', body:
    'export const asset = (p) => fetch(p, { cache: "no-store" }); export const texture = (p) => p; export async function prepareTextures() {}' }));
  await page.route('**/games/duel/assets/**', (r) => r.fulfill({ path: path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname)) }));
  await page.addInitScript(() => {
    let clock = -1;
    const real = performance.now.bind(performance);
    window.__tick = (ms) => { clock = (clock < 0 ? real() : clock) + ms; };
    performance.now = () => (clock < 0 ? real() : clock);
  });
  await page.goto(`http://127.0.0.1:${port}/shots`);
  try { return await page.evaluate(measure, ch); } finally { await page.close(); }
}

// ---------------------------------------------------------------- runs in the page
async function measure(ch) {
  const [view$, sim$] = await Promise.all([import('/games/duel/view.js'), import('/games/duel/sim.js')]);
  const pack = { arena: 'temple', shadow: true, content: 1, fighters: [...new Set([ch, 'hashashin', 'ember', 'frost'])] };
  await view$.preload(pack);
  const view = view$.createView(document.getElementById('c'), { width: 640, height: 360, lang: 'en', gfx: 'low', ...pack });
  await view.ready;
  const B = window.BABYLON, scene = B.EngineStore.LastCreatedScene, { CHARS, moveData } = sim$, tmp = new B.Vector3();
  const body = (id, ch, x, f, o) => ({ id, n: '', c: '#fff', ch, sk: 0, x, y: 0, f, hp: 100, st: 'idle', mv: null, t: 1, ex: false, s: 0, cb: 0, fl: 0, m: 0, fr: 0, hh: false, hd: 0, tw: 0, z: 0, j: 0, pn: 0, gl: 0, ...o });
  const draw = (a, b) => { window.__tick(1000 / 60); try { view.render({ ph: 'fight', pt: 0, rd: 1, msg: '', sub: '', tm: 90, sk: 0, zm: 0, sl: 0, fz: 0, cin: null, pr: [], fx: [], p: [a, b] }); } catch (e) { throw new Error(`${a.ch} ${a.mv || a.st} frame ${a.t}: ${e.message}`); } };
  const nodes = (o) => { const N = {}; for (const n of o.getDescendants(false)) if (n.name && !N[n.name]) N[n.name] = n; return N; };
  const pair = () => { const f = scene.transformNodes.filter((n) => n.name === 'fighter' && n.isEnabled(true)).sort((a, b) => a.position.x - b.position.x); return [f[0], f[f.length - 1]]; };
  const settle = (o) => { for (const n of o.getDescendants(false)) n.computeWorldMatrix(true); };
  const at = (N, n) => { const p = N[n].getAbsolutePosition(); return [p.x, p.y]; };

  // Everything he can strike with: [joint, how much further the limb goes], and the weapons, point by point
  const LIMBS = [['hand_l', .09], ['hand_r', .09], ['ball_l', .07], ['ball_r', .07], ['foot_l', .04], ['foot_r', .04], ['lowerarm_l', .05], ['lowerarm_r', .05], ['calf_l', .06], ['calf_r', .06], ['head', .1], ['snake_l_head', .08], ['snake_r_head', .08]];
  const WEAPON = /K_Axe_Mesh|R_Mace_Mesh|S_Spear_Mesh|A_Bow_Mesh|^ring_[lr]$|hashashin blade|^iceAxe|H_Dagger_Mesh|Azar_Blade|Azar_Sword$|sickle/i;
  function strikes(o, N) {
    const out = LIMBS.filter(([n]) => N[n]).map(([n, e]) => { const [x, y] = at(N, n); return [x + e, y]; });
    for (const m of o.getChildMeshes()) {
      if (!WEAPON.test(m.name) || !m.isEnabled() || !m.isVisible || m.visibility < .1) continue;
      const v = m.skeleton ? m.getPositionData(true) : m.getVerticesData('position'), W = m.computeWorldMatrix(true), step = v ? Math.max(1, Math.floor(v.length / 180)) * 3 : 1;
      for (let i = 0; v && i < v.length; i += step) { B.Vector3.TransformCoordinatesFromFloatsToRef(v[i], v[i + 1], v[i + 2], W, tmp); out.push([tmp.x, tmp.y]); }
    }
    return out;
  }
  // The rival as the camera sees him, from the side: [joint, joint, half the thickness]
  const BODY = [['pelvis', 'spine_03', .15], ['spine_03', 'neck_01', .13], ['head', 'head', .13], ['thigh_l', 'calf_l', .08], ['thigh_r', 'calf_r', .08], ['calf_l', 'foot_l', .06], ['calf_r', 'foot_r', .06]];
  const gap = ([x, y], [a, b, r]) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, u = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0; return Math.hypot(x - a[0] - u * dx, y - a[1] - u * dy) - r; };

  for (let i = 0; ; i++) {          // his model comes on its own time; until then a stand-in is drawn
    if (i > 400) throw new Error(ch + ' was not loaded');
    draw(body('a', ch, 0, 1, { t: i }), body('b', 'hashashin', 1.6, -1, { t: i }));
    await new Promise((r) => setTimeout(r, 25));
    if (i > 12 && pair().every((o) => nodes(o).pelvis)) break;
  }
  scene.render = () => {};          // from here on only the poses are needed
  const [me, foe] = pair(), N = nodes(me), M = nodes(foe), list = {};
  const chest = () => Math.max(at(N, 'pelvis')[0] + .15, at(N, 'spine_03')[0] + .15, at(N, 'neck_01')[0] + .13, at(N, 'head')[0] + .13);
  const crown = () => Math.max(at(N, 'head')[1] + .2, at(N, 'spine_03')[1] + .15);
  for (const mv of new Set(['jab', 'cross', 'kick', 'round', 'cjab', 'upper', 'lowkick', 'sweep', 'apunch', 'akick', 'dashatk', ...Object.keys(CHARS[ch].moves)])) {
    const m = moveData(ch, mv);
    if (!m || m.ult || m.throw) continue;
    const y = m.air ? .55 : 0, blow = m.reach && !m.proj && !m.cast, end = m.s + m.a + (m.r || 8), fronts = [];
    let far = 0, up = 0;
    for (let d = 0.9; d < 2.63; d += 0.05) {
      const full = Math.abs(d - 1.6) < .01;
      if (!blow && !full) continue;
      for (let t = 0; t < 5; t++) draw(body('a', ch, 0, 1, { t: 20 + t }), body('b', 'hashashin', d, -1, { t: 20 + t }));
      for (let t = 0; t < (full ? end : m.s + m.a); t++) {
        draw(body('a', ch, 0, 1, { st: 'atk', mv, t, y }), body('b', 'hashashin', d, -1, { t: 25 + t }));
        const active = blow && t >= m.s && t < m.s + m.a;
        if (full || active) settle(me);
        if (full) { fronts.push(chest()); if (crown() < 1.45 * (CHARS[ch].size || 1)) up = t + 1; }
        if (active) { settle(foe); const S = BODY.map(([a, b, r]) => [at(M, a), at(M, b), r]); if (strikes(me, N).some((p) => S.some((s) => gap(p, s) < .015))) far = Math.max(far, d); }
      }
    }
    let lean = '';
    for (let i = 0; i < fronts.length; i += 4) lean += Math.max(0, Math.min(35, Math.round(Math.max(...fronts.slice(i, i + 4)) / .05))).toString(36);
    list[mv] = [far ? +(far - .3).toFixed(2) : 0, lean, ...(m.crouch ? [up] : [])];      // .3: half the thickness the rules give a body
  }
  console.log('# ' + ch + ': ' + Object.keys(list).length + ' moves · weapons ' + (me.getChildMeshes().filter((m) => WEAPON.test(m.name)).map((m) => m.name).join(', ') || '-'));
  return list;
}
