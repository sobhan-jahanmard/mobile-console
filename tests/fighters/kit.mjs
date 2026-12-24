// Helpers for the tests of the fights: a match, scripted input, distances
import { createSim, BTN } from '../../games/duel/sim.js';
import { createStick } from '../../controllers/duel/stick.js';

// منطق مبارزه: رشته‌ها، حرکت‌های ویژه، دَش و جدا موندن بدن‌ها
export const N = { x: 0, y: 0, b: 0 };
export const F = { x: 1, y: 0, b: 0 }, B = { x: -1, y: 0, b: 0 }, D = { x: 0, y: 1, b: 0 };
export const DF = { x: 0.8, y: 0.8, b: 0 }, DB = { x: -0.8, y: 0.8, b: 0 };
export const btn = (dir, b) => ({ ...dir, b });
export function fight(chA = 'ember', chB = 'frost') {
  const sim = createSim({ players: [{ id: 'a', ch: chA }, { id: 'b', ch: chB }] });
  for (let i = 0; i < 200 && sim.snapshot().ph !== 'fight'; i++) sim.step(1 / 60, {});
  return sim;
}
// هر قدم: [ورودی بازیکن a ، تعداد فریم]. حرکت‌های a ثبت می‌شن.
export function run(sim, steps, bIn = N) {
  const moves = [];
  for (const [inp, n] of steps) for (let i = 0; i < n; i++) {
    sim.step(1 / 60, { a: inp, b: bIn });
    const p = sim.snapshot().p[0];
    if (p.st === 'atk' && moves[moves.length - 1] !== p.mv) moves.push(p.mv);
  }
  return moves;
}
export const walkIn = (sim) => {
  for (let i = 0; i < 120; i++) {
    const [a, b] = sim.snapshot().p;
    if (Math.abs(a.x - b.x) < 0.8) break;
    sim.step(1 / 60, { a: F });
  }
  run(sim, [[N, 4]]);
};
// ---------------- کمک‌ها ----------------
export const P1 = btn(N, BTN.FP), P2 = btn(N, BTN.BP), K1 = btn(N, BTN.FK), K2 = btn(N, BTN.BK), L1 = BTN.POWER;
export const UP = { x: 0, y: -1, b: 0 };
export const ICE = [[D, 2], [btn(F, BTN.FP), 2]], SLIDE = [[B, 2], [btn(F, BTN.FK), 2]], GUARD = btn(N, BTN.BLOCK), LOW = btn(D, BTN.BLOCK);
export const repeatShot = i => i < 2 ? D : i < 4 ? btn(F, BTN.FP) : N;
export const near = (sim, want) => {
  for (let i = 0; i < 300; i++) {
    const [a, b] = sim.snapshot().p, d = b.x - a.x - want;
    if (Math.abs(d) < 0.05) break;
    sim.step(1 / 60, d > 0 ? { a: F, b: B } : { a: B, b: F });
  }
  run(sim, [[N, 6]]);
  return sim;
};
export const iceFight = (gap = 0.9) => near(fight('frost', 'ember'), gap);
export const lost = (sim) => Math.round((100 - sim.snapshot().p[1].hp) * 10) / 10;
// ورودی هر حرکت ویژه از روی جدول خودش
export const specialInput = (sp) => sp.motion === 'DU' ? [[D, 3], [UP, 2]]
  : [[sp.motion === 'BF' ? B : D, 3], [btn(sp.motion === 'DB' ? B : F, sp.btn), 2]];

// 3,3: دو ضربه با یک اسم پشت هم (run فقط یک بار می‌نویسه)
export const DMG = { frost: [10.6, 10.4, 9, 12.8, 12.8, 9.8, 11.9, 7.8] };
// A thumb on the glass, in pixels from where it touched: every point is one frame
export const thumb = (...points) => {
  const stick = createStick(), out = [];
  stick.down(0, 0);
  let [px, py] = [0, 0];
  for (const [x, y] of points) {
    for (let i = 1; i <= 5; i++) out.push([{ ...stick.move(px + (x - px) * i / 5, py + (y - py) * i / 5), b: 0 }, 1]);
    [px, py] = [x, y];
  }
  return out;
};
export const withPress = (steps, b, hold = 3) => { const last = steps.at(-1)[0]; return [...steps, [last, hold], [btn(last, b), 2], [last, 20]]; };
export const LASH = [[N, 6], [B, 4], [N, 1], [F, 2], [btn(F, BTN.FP), 2]];
// فاصله رو با عقب رفتن هر دو بازیکن زیاد می‌کنه
export const apart = (sim, want) => {
  for (let i = 0; i < 400; i++) {
    const [a, b] = sim.snapshot().p;
    if (Math.abs(a.x - b.x) >= want) return;
    sim.step(1 / 60, { a: B, b: F });
  }
};
export const buttonCases = (C) => {
  const rows = { 5: N, 2: D, 4: B, 6: F };
  const out = [];
  for (const [row, map] of Object.entries(C.normals)) for (const [b, name] of Object.entries(map)) out.push([btn(rows[row], +b), name]);
  return out.concat([[btn(N, BTN.THROW), 'throw'], [btn(N, L1 | BTN.THROW), null]]);
};
// Runs a grab to its end → every snapshot while it lasted
export const grabRun = (a, b, { index = 0, wall = 0, guard = N, gap = 0.85 } = {}) => {
  const sim = near(fight(a, b), gap);
  if (wall) { for (let i = 0; i < 260; i++) sim.step(1 / 60, { a: { x: wall, y: 0, b: 0 }, b: { x: wall, y: 0, b: 0 } }); near(sim, gap); }
  const me = index ? 'b' : 'a', foe = index ? 'a' : 'b', shots = [];
  for (let i = 0; i < 14 && sim.snapshot().p[index].st !== 'throwing'; i++) sim.step(1 / 60, { [me]: i < 2 ? btn(N, BTN.THROW) : N, [foe]: guard });
  while (sim.snapshot().p[index].st === 'throwing') { shots.push(structuredClone(sim.snapshot())); sim.step(1 / 60, {}); }
  return { sim, shots, end: sim.snapshot() };
};
// ---------------- شبگرد ----------------
export const ORB = [[B, 2], [btn(F, BTN.FP), 2]];
export const darkFight = (gap = 0.9, foe = 'ember') => near(fight('shadow', foe), gap);
