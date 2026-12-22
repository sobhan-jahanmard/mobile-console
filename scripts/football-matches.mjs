// The numbers of many computer matches at once: goals, shots, passes, fouls, offsides, who wins, and how fast a step is.
//   node scripts/football-matches.mjs [matches = 40] [first seed = 1]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
import { createSim } from '../games/football/sim.js';
import { TEAMS } from '../games/football/teams.js';

export function match(seed, a = TEAMS[seed % 4], b = TEAMS[(seed * 3 + 1 + (seed >> 2)) % 4]) {
  const sim = createSim({ lang: 'en', seed: seed * 7919 + 13, players: [a, b].map((ch, i) => ({ id: 'ab'[i], name: ch, color: '#fff', ch, cpu: true })) });
  const count = {}, t0 = performance.now();
  let n = 0, big = 0, slow = 0;
  for (; !sim.over && n < 60 * 900; n++) {
    const t = performance.now();
    for (const e of sim.step(1 / 60, {})) { const k = e.type + (e.kind ? ':' + e.kind : ''); count[k] = (count[k] || 0) + 1; }
    slow = Math.max(slow, performance.now() - t);
    if (n % 97 === 0) big = Math.max(big, JSON.stringify(sim.snapshot()).length);
  }
  const t = sim.debug.teams;
  return { seed, over: sim.over, a, b, secs: n / 60, ms: (performance.now() - t0) / n, slow, big, score: t.map(x => x.score), stats: t.map(x => x.stats), count };
}
if (!isMainThread) { for (const seed of workerData) parentPort.postMessage(match(seed)); } else if (process.argv[1]?.endsWith('football-matches.mjs')) {
  const total = +process.argv[2] || 40, from = +process.argv[3] || 1, cores = Math.min(8, Math.max(1, os.cpus().length - 2)), all = [];
  await Promise.all(Array.from({ length: cores }, (_, c) => new Promise((ok, no) => {
    const seeds = Array.from({ length: total }, (_, i) => from + i).filter((_, i) => i % cores === c);
    if (!seeds.length) return ok();
    const w = new Worker(new URL(import.meta.url), { workerData: seeds }); w.on('message', m => all.push(m)); w.on('error', no); w.on('exit', ok);
  })));
  const avg = f => +(all.reduce((s, m) => s + f(m), 0) / all.length).toFixed(2), both = k => avg(m => m.stats[0][k] + m.stats[1][k]);
  const win = {}; for (const m of all) { win[m.a] ||= [0, 0, 0, 0]; win[m.b] ||= [0, 0, 0, 0]; const d = Math.sign(m.score[0] - m.score[1]); win[m.a][1 - d]++; win[m.b][1 + d]++; }
  console.log(`${all.length} matches, finished ${all.filter(m => m.over).length}, ${avg(m => m.secs)} s each`);
  console.log('goals', avg(m => m.score[0] + m.score[1]), '(2-4)  shots', both('shots'), '(10-24)  on goal', both('on'), ' saves', both('saves'));
  console.log('passes', both('passes'), ' arrive', (100 * both('good') / both('passes')).toFixed(1) + '%', '(70-88)');
  console.log('offsides', both('offsides'), '(1-5)  fouls', both('fouls'), '(2-10)  corners', both('corners'), ' tackles won', both('won'));
  console.log('left', all.filter(m => m.score[0] > m.score[1]).length, 'draw', all.filter(m => m.score[0] === m.score[1]).length, 'right', all.filter(m => m.score[0] < m.score[1]).length, ' possession', avg(m => m.stats[0].time / (m.stats[0].time + m.stats[1].time)));
  console.log('teams [won, draw, lost]', JSON.stringify(win));
  const ev = {}; for (const m of all) for (const [k, v] of Object.entries(m.count)) ev[k] = (ev[k] || 0) + v / all.length;
  console.log(Object.entries(ev).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v.toFixed(1)).join(', '));
  console.log('step', avg(m => m.ms), 'ms, slowest', Math.max(...all.map(m => m.slow)).toFixed(1), 'ms, snapshot', Math.max(...all.map(m => m.big)), 'bytes');
}
