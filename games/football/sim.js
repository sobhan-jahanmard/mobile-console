// Football, eleven against eleven: the match, its laws, its clock and the hands of the people. 60 steps a second, no graphics.
// x: along the pitch, z: across it (away from the camera), y: up. Metres and seconds. The first team attacks to +x in the first half.
// What a player can do is in actions.js, what he decides by himself in brain.js, all timings in tune.js, the teams in teams.js.
import { crossing, moveBall, newBall, PITCH, R } from './ball.js';
import { createActions } from './actions.js';
import { createBrain } from './brain.js';
import { angle, clamp, dist, turn } from './maths.js';
import { squad } from './teams.js';
import { ADDED, HALF, KICK, KEEP_BUTTON, MOVE, PRESS, RESTART, SKILL, SPEED, STAMINA, powerAt } from './tune.js';
export { HALF } from './tune.js';

const { L, W, GOAL, BOX, BOXW, SIX, SPOT, R10 } = PITCH;
const round = (v, k = 100) => Math.round(v * k) / k + 0;           // + 0: no -0 in snapshots
// Whole kicks of the buttons, by the tap that made them. u and n: swiped up and down
const TAPS = { p: ['pass'], t: ['through', 'lofted'], s: ['shot', 'low', 'finesse'], c: ['cross', 'lowcross'] };
const SWIPES = { p: { u: 'pass' }, t: { u: 'lofted' }, s: { u: 'finesse', n: 'chip' }, c: { u: 'highcross', n: 'lowcross' } };
const OUT = { throw: 34, goal: 50, corner: 60, free: 66, pen: 110, kick: 1 };          // steps between the whistle and the placed ball

export function createSim({ players, lang = 'fa', practice = false, seed = 0 }) {
  const say = (en, fa) => lang === 'en' ? en : fa;
  let random = Math.random;
  if (seed) { let n = seed % 2147483647 || 1; random = () => (n = (n * 16807) % 2147483647) / 2147483647; }

  const ball = newBall(), events = [];
  const teams = players.map((p, side) => {
    const s = squad(p.ch);
    return {
      ...p, side, dir: side ? -1 : 1, squad: s, style: s.style, score: 0, ctl: 10, line: -20, has: false, first: null, second: null, near: null, box: null, me: null,
      stick: { x: 0, z: 0, u: 0, v: 0, b: 0, on: !p.cpu }, sprint: false, charge: null, queue: null, trick: null, press: 0, press2: 0, rush: 0, contain: false, tapped: -99, not: [],  switched: -99, keep: null,
      attack: true, other: 0, z: 0, stats: { shots: 0, on: 0, passes: 0, good: 0, offsides: 0, fouls: 0, corners: 0, won: 0, saves: 0, time: 0 },
      men: s.players.map((m, n) => ({
        ...m, n, no: m.n, team: side, x: 0, z: 0, vx: 0, vz: 0, f: side ? Math.PI : 0, wx: 0, wz: 0, look: null, st: 'run', mv: 'run', t: 0, side: 1,
        stam: 1, most: 1, cool: 0, rest: 0, fast: 0, burst: 1, touch: 0, gap: 10, close: false, tricks: [], again: 0, kick: null, run: null, mark: null, spot: null, card: 0, since: 0, chase: 0, jump: 0, think: 0, dir: null,
      })),
    };
  });
  const all = teams.flatMap(t => t.men);
  let ph = 'intro', pt = 0, half = 0, clock = 0, added = 0, wasted = 0, shake = 0, msg = '', sub = '', subUntil = 0, scorer = null, cut = 0, first = 0, pending = null, notice = null;

  const M = {
    ball, all, teams, random, frame: 0, owner: null, held: null, last: null, flight: null, set: null, wasSet: '', bend: 0, ph, practice, fresh: true, shootout: false,
    noise: s => (random() + random() + random() - 1.5) * s,
    emit(type, o) { events.push({ type, ...o }); },
    stat(p, k) { teams[p.team].stats[k]++; },
    /** The offside line of a team, in its own u: the second last opponent, the ball or the middle of the pitch */
    line(side) { return lines[side]; },
    offside(p) { const u = p.x * teams[p.team].dir; return u > lines[p.team] + 0.25; },
    isOff: p => !!M.flight?.offside?.has(p),
    touched(p) { M.last = { p, team: p.team, frame: M.frame }; },
    won, kicked, foul, hurt, catch: caught, carry: carryBall,
  };
  const lines = [0, 0];
  const A = createActions(M), brain = createBrain(M, A);

  function measure() {
    for (const t of teams) {
      let a = -99, b = -99;
      for (const o of teams[1 - t.side].men) { if (o.st === 'off') continue; const u = o.x * t.dir; if (u > a) { b = a; a = u; } else if (u > b) b = u; }
      lines[t.side] = Math.max(0, b, ball.x * t.dir);
    }
  }

  // ---------- Who has the ball ----------
  const human = t => !t.cpu;
  const men = t => t.men;
  function control(t, p, keepGoing = false) {
    if (!p || p.st === 'off') return;
    if (t.men[t.ctl] === p) return;
    t.ctl = p.n; t.charge = null;
    // He goes on the way he was running until the stick says something new, otherwise every change makes him jerk
    if (keepGoing) t.keep = { until: M.frame + 15, a: Math.atan2(t.stick.z, t.stick.x), on: pushed(t), wx: p.wx, wz: p.wz };
  }
  const pushed = t => Math.hypot(t.stick.x, t.stick.z) > 0.2;
  /** A player got the ball at his feet. before: who had it until now */
  function won(p, before) {
    const t = teams[p.team], f = M.flight;
    if (f && f.team === p.team && f.by !== p && !f.shot) { teams[f.team].stats.good += f.counted ? 1 : 0; }
    if (f && f.team !== p.team && f.to) M.emit('cut');
    M.flight = null; M.touched(p); p.run = null; p.spot = null; p.think = M.frame + 6 + Math.floor(random() * 8); p.dir = null; p.quick = false; p.later = null;
    if (human(t) && p.role !== 'GK') control(t, p, true);
    const o = teams[1 - p.team];
    // The other side lost it, or it changed hands there: their person gets the man who can do something about it
    if (human(o) && M.frame - o.switched > 45) { const best = defender(o, p), me = o.men[o.ctl]; if (best && (me.st === 'off' || dist(me, p) > dist(best, p) + (before?.team === o.side || f?.team === o.side ? 2.5 : 8))) control(o, best, true); }
  }
  /** The most useful defender against the ball. not: these were already chosen */
  function defender(t, o, not = []) {
    const own = { x: -t.dir * L, z: 0 };
    let best = null, low = 1e9;
    for (const p of t.men) {
      if (p.role === 'GK' || p.st === 'off' || p.st === 'down' || not.includes(p)) continue;
      const goalSide = dist(p, own) < dist(o, own), s = dist(p, o) + (goalSide ? 0 : 7);
      if (s < low) { low = s; best = p; }
    }
    return best;
  }
  /** The ball left a foot, a head or a hand */
  function kicked(p, o) {
    const t = teams[p.team], set = M.set;
    const f = M.flight = { ...o, by: p, team: p.team, frame: M.frame, first: !!p.kick?.first, head: o.kind === 'head', offside: null, counted: false };
    M.fresh = true; M.touched(p);
    // Offside counts at this moment, for everybody who is too far forward, and not from a throw, a corner or a goal kick
    if (!(set && ['throw', 'corner', 'goal'].includes(set.kind))) { const off = t.men.filter(m => m !== p && m.st !== 'off' && M.offside(m)); if (off.length) f.offside = new Set(off); }
    if (f.shot) {
      M.shot = { p, frame: M.frame };
      t.stats.shots++;
      const c = crossing(ball, t.dir * L, 2.2);
      f.on = !!c && Math.abs(c.z) < GOAL && c.y < PITCH.BAR; if (f.on) t.stats.on++;
      // Bodies in the way: the keeper sees the ball late
      const k = teams[1 - p.team].men[0]; f.hid = Math.min(4, all.filter(m => m !== p && m !== k && m.st !== 'off' && Math.abs(turn(angle(ball, m) - angle(ball, k))) < 0.06 && dist(m, ball) < dist(k, ball)).length * 2);
    } else if (f.to && !['clear', 'throwin'].includes(o.kind) && !f.cross) { t.stats.passes++; f.counted = true; }
    M.emit('kick', { kind: o.kind, power: clamp(Math.hypot(ball.vx, ball.vz) / 30, 0.15, 1), shot: f.shot ? 1 : 0 });
    if (set) begin();
    if (human(t)) {
      t.charge = null;
      if (f.to && f.to.role !== 'GK') { control(t, f.to); t.keep = { until: M.frame + 24, a: Math.atan2(t.stick.z, t.stick.x), on: pushed(t), meet: true }; }
      // Pass and run: the second tap may come later, he is remembered
      t.passer = { p, frame: M.frame };
      if (t.go) { sendRunning(t, p); t.go = false; }
    }
  }
  function sendRunning(t, p) { if (p.st !== 'off' && p.role !== 'GK') { p.run = { until: M.frame + 180, give: true }; M.emit('run'); } }

  function hurt(p, power, heavy) { const t = teams[p.team]; if (human(t) && t.men[t.ctl] === p) M.emit('hit', { ids: [t.id], power, heavy }); if (heavy) shake = 8; }
  function caught(p) {
    A.lose(); M.held = p; M.flight = null; M.touched(p); p.heldAt = M.frame; p.vx = p.vz = 0;
    if (p.st !== 'dive') A.start(p, 'hold', 'hold');
  }
  function carryBall(p) { const s = p.st === 'kick' && p.mv === 'throwin' ? 2.05 : p.st === 'dive' && p.t < 40 ? 0.35 : 1.05; ball.x = p.x + Math.cos(p.f) * 0.32; ball.z = p.z + Math.sin(p.f) * 0.32; ball.y = s; ball.vx = ball.vy = ball.vz = 0; ball.in = false; }

  // ---------- The ball meets the players ----------
  function contacts() {
    if (M.held) return;
    const o = M.owner, v = Math.hypot(ball.vx, ball.vz);
    let best = null, low = 9;
    for (const p of all) {
      if (p === o || p.st === 'off' || p.cool > M.frame || p.st === 'down' || p.st === 'dive' || p.st === 'fooled' || p.st === 'stumble') continue;
      const d = Math.hypot(ball.x - p.x, ball.z - p.z);
      if (d > 1.7) continue;
      const t = teams[p.team], keeper = p.role === 'GK' && Math.abs(p.x + t.dir * L) < BOX && Math.abs(p.z) < BOXW;
      // The keeper in his area takes it with the hands, unless a team mate passed it back to him
      if (keeper && p.st === 'run' && ball.y < 2.6 && d < 1.15 && !o && v < 21 && !(M.flight && M.flight.team === p.team && M.flight.to === p && M.flight.kind === 'pass')) { best = p; low = -1; continue; }
      if (ball.y > 1.25 && p.st !== 'kick') { if (d < 0.5 && ball.y < 1.75 && v < 15 && p.st === 'run' && !o && ball.vy < 1) { if (d < low) { low = d; best = p; } } continue; }
      if (o) {
        // Somebody else's ball: only when it rolls nearer to him than to its owner
        if (o.team === p.team || p.st !== 'run' || ball.y > 0.6) continue;
        const gap = dist(o, ball);
        if (d < 0.62 && gap > 0.62 && gap > d + 0.05 && o.st !== 'kick' && random() < (o.st === 'trick' ? 0.05 : 0.10 + (gap - 0.6) * 0.45 + 0.12 * (p.r.defence - o.r.dribble))) { best = p; low = 0; }
        continue;
      }
      const mine = M.flight?.to === p ? 0.38 : 0, reach = 0.72 + mine - clamp((v - 13) / 26, 0, 0.35);
      if (d < reach + (p.st === 'run' ? 0 : -0.1) && d - mine < low && (p.st === 'run' || p.st === 'chest')) { low = d - mine; best = p; }
    }
    if (best) control2(best, v);
  }
  /** First touch: how clean depends on the speed of the ball, on who is near and on the player */
  function control2(p, v) {
    const t = teams[p.team], f = M.flight;
    if (M.isOff(p) && f.team === p.team) return flag(p);
    if (p.role === 'GK' && Math.abs(p.x + t.dir * L) < BOX && Math.abs(p.z) < BOXW && !M.owner && !(f && f.team === p.team && f.to === p && f.kind === 'pass')) { caught(p); M.emit(v > 9 ? 'save' : 'catch', { power: v / 30, caught: 1 }); return; }
    if (t.queue && human(t) && t.men[t.ctl] === p) return;            // a kick is on its way, it takes the ball as it comes
    // A hard shot against a body
    if (v > 17 && (!f || f.team !== p.team)) {
      if (random() < 0.62) { const a = Math.atan2(ball.vz, ball.vx) + M.noise(1.5) + (random() < 0.3 ? Math.PI : 0); ball.vx = Math.cos(a) * v * 0.45; ball.vz = Math.sin(a) * v * 0.45; ball.vy = 1.5 + random() * 3.5; ball.wx = ball.wy = ball.wz = 0; M.flight = null; M.fresh = true; M.touched(p); p.cool = M.frame + 16; A.start(p, 'block', 'block'); M.emit('block', { power: v / 30 }); }
      else p.cool = M.frame + 12;
      return;
    }
    if (f && f.team !== p.team && f.to && random() < (v - 9) * 0.035 * (1.3 - p.r.defence)) { p.cool = M.frame + 10; ball.vx *= 0.7; ball.vz *= 0.7; const a = M.noise(0.8); [ball.vx, ball.vz] = [ball.vx * Math.cos(a) - ball.vz * Math.sin(a), ball.vx * Math.sin(a) + ball.vz * Math.cos(a)]; M.fresh = true; M.touched(p); return; }
    const hard = clamp((v - 7) / 16, 0, 1) + (ball.y > 0.7 ? 0.3 : 0), bad = (1.12 - p.r.dribble) * (0.35 + hard) * (1 + 0.8 * A.pressure(p));
    if (ball.y > 0.7) { A.start(p, 'chest', 'chest'); ball.vy = -1.5; }
    A.take(p);
    p.touch = 9 + Math.round(6 * hard); p.gap = 20;
    const wv = Math.hypot(p.wx, p.wz), dir = wv > 0.6 ? Math.atan2(p.wz, p.wx) : p.f, T = p.touch / 60, x = p.x + (p.vx * 0.5 + p.wx * 0.5) * T + Math.cos(dir) * 0.55 + M.noise(bad * 1.5), z = p.z + (p.vz * 0.5 + p.wz * 0.5) * T + Math.sin(dir) * 0.55 + M.noise(bad * 1.5);
    ball.vx = (x - ball.x) / T; ball.vz = (z - ball.z) / T; ball.wx = ball.wy = ball.wz = 0;
    if (ball.y <= 0.7) ball.vy = 0;
    M.emit('touch', { power: 0.3 + hard * 0.5 });
  }
  /** Two bodies cannot be in one place. Shoulders push, and the stronger one pushes more */
  function bodies() {
    for (let i = 0; i < all.length; i++) {
      const p = all[i];
      if (p.st === 'off') continue;
      for (let j = i + 1; j < all.length; j++) {
        const o = all[j], dx = o.x - p.x, dz = o.z - p.z;
        if (dx > 0.66 || dx < -0.66 || dz > 0.66 || dz < -0.66 || o.st === 'off') continue;
        const d = Math.hypot(dx, dz) || 0.01;
        if (d >= 0.66 || p.st === 'down' || o.st === 'down' || p.st === 'slide' || o.st === 'slide') continue;
        const share = clamp(0.5 + (p.r.strength - o.r.strength) * 0.8, 0.2, 0.8), k = (0.66 - d) * 0.5, a = dx / d, b = dz / d;
        p.x -= a * k * (1 - share) * 2; p.z -= b * k * (1 - share) * 2; o.x += a * k * share * 2; o.z += b * k * share * 2;
      }
    }
  }

  // ---------- The laws ----------
  const setMsg = (en, fa, steps = 100) => { sub = say(en, fa); subUntil = M.frame + steps; };
  function stop(kind, team, x, z, o = {}) {
    // kind: throw | goal | corner | free | pen | kick
    A.lose(); M.held = null; M.flight = null; pending = null;
    M.set = { kind, team, x, z, p: null, bend: 0, at: 0, ready: false, auto: 60 + Math.floor(random() * 60), ...o };
    ph = 'out'; pt = 0;
    for (const t of teams) { t.charge = null; t.queue = null; t.trick = null; t.contain = false; t.press = t.press2 = t.rush = 0; t.z++; t.passer = null; t.go = false; for (const p of t.men) { p.run = null; p.next = null; p.kick = p.st === 'kick' ? p.kick : null; } }
  }
  function flag(p) {
    const t = teams[p.team];
    t.stats.offsides++;
    setMsg('Offside', 'آفساید'); M.emit('whistle', { kind: 'offside' });
    notice = { k: 'off', p, at: M.frame };
    wasted += 1.2;
    stop('free', 1 - p.team, clamp(p.x, -L + 4, L - 4), p.z, { soft: true });
  }
  /** hard: 0 to 1, how bad it was */
  function foul(p, o, hard) {
    if (ph !== 'play' || pending) return;
    const t = teams[p.team], v = teams[o.team], own = { x: -t.dir * L, z: 0 }, spot = { x: clamp(o.x, -L + 1, L - 1), z: clamp(o.z, -W + 1, W - 1) };
    t.stats.fouls++;
    const box = Math.abs(o.x - own.x) < BOX && Math.abs(o.z) < BOXW, last = dist(o, own) < 32 && !t.men.some(m => m !== p && m.role !== 'GK' && m.st !== 'off' && dist(m, own) < dist(o, own));
    const card = last && hard > 0.45 && !box ? 2 : hard > 0.62 || last && hard > 0.3 ? 1 : 0;
    A.start(o, 'down', 'down'); hurt(o, 0.9, true); o.cool = M.frame + 60;
    pending = { p, o, spot, box, card, team: o.team, until: M.frame + 75, played: false };
    // Advantage: his team still has it and is going forward
    const near = brain.nearest(v.men.filter(m => m !== o), ball), foe = brain.nearest(t.men, ball);
    if (!box && near[1] < 2.5 && near[1] < foe[1] && ball.x * v.dir > -5) { pending.played = true; M.emit('advantage'); setMsg('Advantage', 'آوانتاژ', 60); return; }
    whistle();
  }
  function whistle() {
    const f = pending;
    pending = null; wasted += 2;
    M.emit('whistle', { kind: f.box ? 'pen' : 'foul' });
    setMsg(f.box ? 'Penalty!' : 'Foul', f.box ? 'پنالتی!' : 'خطا', f.box ? 150 : 90);
    book(f.p, f.card);
    if (f.box) stop('pen', f.team, teams[f.team].dir * (L - SPOT), 0); else stop('free', f.team, f.spot.x, f.spot.z);
  }
  function book(p, card) {
    if (!card) return;
    p.card += card === 2 ? 2 : 1;
    const red = p.card >= 2, t = teams[p.team], left = t.men.filter(m => m.st !== 'off').length;
    notice = { k: red ? 'red' : 'yel', p, at: M.frame };
    M.emit('card', { red: red ? 1 : 0 });
    wasted += 2;
    // Never fewer than eight, and the keeper stays: a phone game is not decided by that
    if (red && left > 8 && p.role !== 'GK') { p.st = p.mv = 'off'; if (t.ctl === p.n) t.ctl = t.men.findIndex(m => m.st !== 'off' && m.role !== 'GK'); }
  }
  function outside() {
    const sx = Math.sign(ball.x), sz = Math.sign(ball.z), t = M.last?.team ?? 0;
    if (Math.abs(ball.z) > W + R) { M.emit('out'); wasted += 0.4; return stop('throw', 1 - t, clamp(ball.x, -L + 0.5, L - 0.5), sz * W); }
    if (Math.abs(ball.x) > L + R && !ball.in) {
      const own = teams[t].dir * sx < 0;          // over the line of the team that touched it last
      M.emit('out'); wasted += 0.8;
      if (own) { teams[1 - t].stats.corners++; stop('corner', 1 - t, sx * (L - 0.4), (sz || 1) * (W - 0.4)); }
      else stop('goal', 1 - t, sx * (L - SIX), (sz || 1) * 4);
    }
  }
  function goal() {
    const side = teams[0].dir * Math.sign(ball.x) > 0 ? 0 : 1, t = teams[side], shot = M.shot && M.shot.p.team === side && M.frame - M.shot.frame < 150 ? M.shot.p : null;
    // A shot that the keeper or a defender only touched is still the shooter's goal
    const by = M.last?.p && M.last.p.team !== side && shot || M.last?.p, own = by && by.team !== side;
    if (M.flight?.offside?.has(by)) return;
    t.score++;
    scorer = own ? null : by; ph = 'goal'; pt = 0; pending = null; wasted += 3; shake = 10;
    msg = say('GOAL!', 'گُل!');
    sub = by ? (own ? say('Own goal: ', 'گل به خودی: ') : '') + say(by.en, by.fa) : ''; subUntil = M.frame + 1e6;
    A.lose(); M.held = null;
    M.emit('goal', { side }); M.emit('out', { id: teams[1 - side].id });
    for (const p of all) if (p.st !== 'off') { p.st = 'run'; p.kick = null; p.run = null; }
    for (const m of t.men) if (m.st !== 'off' && m !== by) m.joy = 20 + Math.floor(random() * 40);
  }

  // ---------- Restarts ----------
  /** Everybody to his place for a restart. The picture cuts, so nobody is seen jumping */
  function place() {
    const S = M.set, t = teams[S.team], foe = teams[1 - S.team], s = t.dir;
    let taker = null;
    const alive = q => q.men.filter(p => p.st !== 'off'), by = (list, score) => list.slice().sort((a, b) => score(b) - score(a))[0];
    const jump = S.kind !== 'throw' && !(S.kind === 'free' && S.soft);
    for (const p of all) { if (p.st !== 'off') { p.st = p.mv = 'run'; p.kick = null; p.cool = p.rest = 0; p.mark = null; p.spot = null; p.eta = 9; } }
    Object.assign(ball, { x: S.x, y: R, z: S.z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, in: false });
    M.last = { p: alive(t)[1], team: t.side, frame: M.frame }; t.has = true; foe.has = false;
    for (const q of teams) { q.line = clamp(q.has ? ball.x * q.dir - 21 : ball.x * q.dir - 17, -L + 9, 4); }
    measure();
    if (jump) for (const q of teams) for (const p of alive(q)) { const [u, v] = brain.home(p, q); at(p, u * q.dir, v * q.dir); }
    if (S.kind === 'kick') {
      taker = by(alive(t), p => p.role === 'ST' ? 2 : p.role === 'AM' ? 1 : 0);
      for (const q of teams) for (const p of alive(q)) at(p, (p.role === 'GK' ? -L + 1 : -L / 2 + p.u * L * 0.5 - (q === foe && Math.abs(p.w) < 0.5 && p.u > 0 ? 5 : 1)) * q.dir, p.w * W * 0.9 * q.dir);
      const mate = by(alive(t).filter(p => p !== taker), p => p.u - Math.abs(p.w) * 0.2); at(mate, -s * 1.2, s * 5);
    } else if (S.kind === 'goal') { taker = t.men[0]; for (const p of alive(foe)) if (p.role !== 'GK' && p.x * s < -L + BOX + 3) p.x = (-L + BOX + 3 + random() * 5) * s; }
    else if (S.kind === 'pen') {
      taker = by(alive(t).filter(p => p.role !== 'GK'), p => p.r.shot);
      for (const p of alive(t).concat(alive(foe))) if (p !== taker && p !== foe.men[0]) at(p, (L - BOX - 1.6 - random() * 6 - (p.role === 'CB' ? 14 : 0)) * s, clamp(p.w * 15 + M.noise(4), -18, 18));
      at(foe.men[0], s * (L - 0.25), 0);
    } else if (S.kind === 'corner') {
      const near = Math.sign(S.z);
      taker = by(alive(t).filter(p => p.role !== 'GK' && p.role !== 'CB'), p => p.r.pass * 2 - dist(p, ball) * 0.004);
      const go = alive(t).filter(p => p !== taker && p.role !== 'GK').sort((a, b) => b.r.heading - a.r.heading), spots = [[-5.5, 3], [-7, -4.5], [-10.5, 0.5], [-12, 5], [-13, -3], [-20, 2], [-17, 13]];
      go.slice(0, 7).forEach((p, i) => at(p, (L + spots[i][0] + M.noise(1)) * s, (spots[i][1] + M.noise(1)) * near));
      go.slice(7).forEach((p, i) => at(p, (2 + i * 3) * s, (i ? -9 : 9)));
      const guard = alive(foe).filter(p => p.role !== 'GK').sort((a, b) => b.r.heading - a.r.heading);
      guard.slice(0, 7).forEach((p, i) => { const o = go[i]; if (o) { at(p, o.x + s * 1.1, o.z + near * 0.5); p.mark = o; } });
      guard.slice(7, 9).forEach((p, i) => at(p, (L - 1.2) * s, (i ? -3 : 3.1) * near));
      at(foe.men[0], (L - 1.2) * s, 0.3 * near);
    } else if (S.kind === 'free') {
      const d = Math.hypot(L - S.x * s, S.z);
      S.near = d < 33 && Math.abs(S.z) < 24 && !S.soft;
      taker = by(alive(t).filter(p => p.role !== 'GK' || S.x * s < -L + 22), p => S.near ? p.r.shot + p.r.pass : -dist(p, ball) * 0.02 + p.r.pass * 0.2);
      if (S.near) {
        const a = Math.atan2(-S.z, s * L - S.x), n = d < 24 ? 4 : 3, wall = alive(foe).filter(p => p.role !== 'GK').sort((x, y) => dist(x, ball) - dist(y, ball)).slice(0, n);
        wall.forEach((p, i) => { const o = (i - (n - 1) / 2) * 0.62 + Math.sign(S.z || 1) * s * 0.5; at(p, S.x + Math.cos(a) * R10 - Math.sin(a) * o, S.z + Math.sin(a) * R10 + Math.cos(a) * o); p.st = p.mv = 'wall'; p.f = turn(a + Math.PI); });
        const go = alive(t).filter(p => p !== taker && p.role !== 'GK').sort((x, y) => y.r.heading - x.r.heading), spots = [[-9, 4], [-10, -5], [-13, 0], [-14, 7], [-18, -8]];
        go.slice(0, 5).forEach((p, i) => at(p, Math.min((L + spots[i][0]), Math.max(S.x * s + 3, L - 17)) * s, spots[i][1]));
        measure(); for (const p of go) if (p.x * s > lines[t.side]) p.x = (lines[t.side] - 0.5) * s;
      }
    } else taker = by(alive(t).filter(p => p.role !== 'GK'), p => -dist(p, ball) + (p.role === 'FB' ? 4 : 0));
    // The others keep their distance
    const free = S.kind === 'throw' ? 2.2 : S.kind === 'goal' ? 12 : R10;
    if (S.kind !== 'pen') for (const p of alive(foe)) { const d = dist(p, ball); if (d < free && p.st !== 'wall') { const a = d > 0.2 ? angle(ball, p) : Math.PI * (s > 0 ? 0 : 1); at(p, clamp(ball.x + Math.cos(a) * free, -L + 0.5, L - 0.5), clamp(ball.z + Math.sin(a) * free, -W + 0.5, W - 0.5)); } }
    S.p = taker;
    const inwards = S.kind === 'throw' ? -Math.sign(S.z) * Math.PI / 2 : S.kind === 'corner' ? angle(ball, { x: s * (L - 8), z: 0 }) : S.kind === 'kick' ? (s > 0 ? Math.PI : 0) : angle(ball, { x: s * L, z: 0 });
    S.dir = S.f = S.kind === 'goal' ? (s > 0 ? 0 : Math.PI) : inwards;
    if (jump) cut++;
    aimTaker(S, true);
    if (human(t)) { t.ctl = taker.n; t.keep = null; }
    if (human(foe)) { const d = S.kind === 'pen' ? null : defender(foe, ball); if (d) foe.ctl = d.n; }
    for (const p of all) if (p.st !== 'off') { p.vx = p.vz = p.wx = p.wz = 0; if (p !== taker && p.st !== 'wall') p.f = angle(p, ball); }
    ph = 'set'; pt = 0;
    M.emit('whistle', { kind: S.kind === 'kick' || S.kind === 'pen' ? 'start' : 'go' });
    function at(p, x, z) { p.x = clamp(x, -L - 0.5, L + 0.5); p.z = clamp(z, -W + 0.4, W - 0.4); p.vx = p.vz = 0; }
  }
  function aimTaker(S, now) {
    const p = S.p, back = S.kind === 'throw' ? 0 : S.kind === 'pen' ? 1.9 : S.near ? 1.6 : 0.75, x = S.x - Math.cos(S.dir) * back, z = S.z - Math.sin(S.dir) * back;
    p.x = now ? x : p.x + (x - p.x) * 0.3; p.z = now ? z : p.z + (z - p.z) * 0.3; p.vx = p.vz = 0; p.f = S.dir;
    if (S.kind === 'throw') { p.st = 'aim'; p.mv = 'throwin'; p.t = 0; ball.x = p.x; ball.z = p.z; ball.y = 2.05; }
  }
  /** Waiting for the kick: the taker aims, the others get into position */
  function ready() {
    const S = M.set, t = teams[S.team], p = S.p;
    if (p.st === 'kick') return;
    if (human(t)) {
      const { x, z } = t.stick;
      if (Math.hypot(x, z) > 0.35) { const a = Math.atan2(z, x), off = S.kind === 'throw' || S.kind === 'corner' ? clamp(turn(a - S.f), -1.45, 1.45) : S.kind === 'pen' ? 0 : turn(a - S.f); S.dir = turn(S.dir + clamp(turn(S.f + off - S.dir), -0.12, 0.12)); }
      if (Math.abs(t.stick.u) > 0.35) S.bend = clamp(S.bend - Math.sign(t.stick.u) * t.dir * 0.03, -1, 1);
      else if (!t.stick.b) S.bend *= 0.995;
    }
    aimTaker(S, false);
    S.at++;
    const cpu = !human(t);
    if (cpu ? S.at > S.auto : S.at > RESTART && !t.charge) auto(S, p, t);
  }
  /** Nobody took it, or the computer has it */
  function auto(S, p, t) {
    const s = t.dir, m = list => { let best = null, top = -1e9; for (const q of list) { if (q === p || q.st === 'off') continue; const d = dist(q, p), o = brain.nearest(teams[1 - t.side].men, q)[1], v = Math.min(o, 7) * 0.5 - Math.abs(d - 13) * 0.08 + q.x * s * 0.02 + M.noise(1); if (v > top && d > 3) { top = v; best = q; } } return best; };
    const d = Math.hypot(L - S.x * s, S.z);
    if (S.kind === 'throw') return A.kick(p, 'throwin', { to: m(t.men.filter(q => dist(q, p) < 22 && q.role !== 'GK')) });
    if (S.kind === 'pen') { const z = (random() < 0.5 ? 1 : -1) * (GOAL - 0.55 - random() * 0.9); return A.kick(p, random() < 0.3 ? 'low' : 'shot', { aim: { x: s * SPOT, z }, power: 0.6 + random() * 0.24 }); }
    if (S.kind === 'corner') return A.kick(p, random() < 0.16 ? 'pass' : random() < 0.2 ? 'lowcross' : 'cross');
    if (S.kind === 'free' && S.near && d < 29 && random() < 0.75) { S.bend = -Math.sign(S.z || 1) * s * (0.5 + random() * 0.4); return A.kick(p, 'shot', { aim: { x: s * L - S.x, z: Math.sign(M.noise(1)) * (GOAL - 0.7) - S.z }, power: clamp(0.5 + d / 90 + M.noise(0.12), 0.4, 0.95) }); }
    if (S.kind === 'free' && S.near) return A.kick(p, 'cross');
    if (S.kind === 'goal' && random() < 0.35 + t.style.direct * 0.4) return A.kick(p, 'punt', { power: 0.55 + random() * 0.3, aim: { x: s, z: M.noise(0.6) } });
    return A.kick(p, S.kind === 'kick' ? 'pass' : 'pass', { to: m(t.men.filter(q => dist(q, p) < 34 && (S.kind !== 'kick' || q.x * s <= 0.5))) });
  }
  /** The ball is in play again */
  function begin() {
    const S = M.set; M.set = null; ph = 'play'; pt = 0;
    for (const p of all) if (p.st === 'wall') { p.st = p.mv = 'run'; }
    if (S.kind === 'pen') {
      // The keeper has to choose before he sees it
      const k = teams[1 - S.team].men[0], h = teams[1 - S.team], c = crossing(ball, k.x, 1.5);
      if (A.free(k)) {
        const read = random() < 0.36 + 0.3 * k.r.keeping, side = human(h) && Math.abs(h.stick.z) > 0.3 ? Math.sign(h.stick.z) : read && c ? Math.sign(c.z) : random() < 0.5 ? 1 : -1;
        A.dive(k, { z: side * (1.3 + random() * 1.1), y: read && c ? c.y : 0.4 + random() * 1.4, t: 0.4 });
      }
    }
  }

  // ---------- Hands of a person ----------
  /** Whom the buttons move now: the man with the ring, the taker of a restart or the keeper with the ball in his hands */
  const actor = t => M.set?.p && M.set.team === t.side ? M.set.p : M.held && M.held.team === t.side ? M.held : t.men[t.ctl];
  const mine = (t, p) => (M.owner === p || M.held === p || M.set?.p === p);
  function gesture(t, [, key, kind, mode, count, value]) {
    const p = actor(t);
    if (!p) return;
    if (ph === 'intro' || ph === 'replay' || ph === 'goal') { if (kind === 'd' && pt > 25) t.skip = true; return; }
    if (ph !== 'play' && ph !== 'set') return;
    if (key === 'r') { if (kind === 'd' && count === 2 && mode === 'a' && ph === 'play') A.knockOn(p); return; }
    if (key === 'k') return stickGesture(t, p, kind, mode, count, value);
    if (mode === 'd') return defence(t, p, key, kind, count);
    if (t.def) {                                     // the ball was lost while he was loading: this shot is dropped
      if (kind === 'd') defence(t, p, key, kind, count); else t.charge = null;
      return;
    }
    if (kind === 'd') {
      const k = p.st === 'kick' ? p.kick : null;
      if (count === 1) { t.charge = { key, at: M.frame, p }; return; }
      if (key === 'p') { if (t.passer && M.frame - t.passer.frame < 40) sendRunning(t, t.passer.p); else t.go = true; return; }
      const to = TAPS[key][count - 1];
      if (!to) return;
      if (k && k.key === key) A.change(p, to);
      else if (t.queue && t.queue.key === key) t.queue.kind = to;
      return;
    }
    if (kind === 'x') { t.charge = null; return; }
    if (kind === 'h' || count > 1) return;
    // Let go: the kick. A swipe says which one, everything else is the plain one of the button
    t.charge = null;
    const swipe = kind[0] === 'u' ? 'u' : kind[0] === 'n' ? 'n' : '', what = swipe && SWIPES[key][swipe] || TAPS[key][0];
    if (key === 'p' && swipe === 'u') t.go = true;
    order(t, p, { key, kind: what, power: value ? powerAt(value) : null, until: M.frame + 48 });
  }
  /** Does it now, or as soon as the ball is there or the trick is over */
  function order(t, p, o) {
    const S = M.set;
    if (S) {
      if (S.p !== p || ph !== 'set' || p.st === 'kick') return;
      const map = { throw: { pass: 'throwin', through: 'throwin', lofted: 'throwin', cross: 'throwin', highcross: 'throwin', lowcross: 'throwin' }, goal: { cross: 'punt', highcross: 'punt', shot: '', low: '', finesse: '', chip: '' }, corner: { shot: '', low: '', finesse: '', chip: '', through: 'lowcross', lofted: 'cross' }, kick: { through: 'pass', lofted: 'pass', cross: '', highcross: '', lowcross: '', shot: '', low: '', finesse: '', chip: '' }, pen: { pass: '', through: '', lofted: '', cross: '', highcross: '', lowcross: '' }, free: {} }[S.kind];
      const kind = map[o.kind] ?? o.kind;
      if (!kind) return;
      const aim = Math.hypot(t.stick.x, t.stick.z) > 0.35 ? { x: t.stick.x, z: t.stick.z } : S.kind === 'pen' ? null : { x: Math.cos(S.dir), z: Math.sin(S.dir) };
      if (A.kick(p, kind, { aim, power: o.power, live: kind !== 'throwin' && S.kind !== 'corner' && S.kind !== 'throw' })) { p.kick.key = o.key; p.kick.long = o.key === 'c'; p.kick.space = o.key === 't'; }
      return;
    }
    if (M.held === p) {
      const kind = { p: 'bowl', t: 'bowl', c: 'punt' }[o.key];
      if (kind && A.kick(p, kind, { aim: pushed(t) ? { x: t.stick.x, z: t.stick.z } : null, power: o.power, live: true })) { p.kick.key = o.key; p.kick.space = o.key === 't'; }
      return;
    }
    if (M.owner === p && A.free(p) && ball.y < 0.9 && dist(p, ball) < 1.7) return fire(t, p, o, false);
    if (M.owner && M.owner.team !== t.side) return;
    const busy = p.st === 'trick' ? Math.round(SKILL[p.mv].len) - p.t : 0;
    if (busy > KEEP_BUTTON + 6) return;               // too early in the trick: only its last steps keep a button
    t.queue = o;
  }
  function fire(t, p, o, first) {
    if (A.kick(p, o.kind, { aim: pushed(t) ? { x: t.stick.x, z: t.stick.z } : null, power: o.power, live: true, first })) p.kick.key = o.key;
    t.queue = null;
  }
  function queued(t) {
    const q = t.queue, p = t.men[t.ctl];
    if (!q) return;
    if (M.frame > q.until || M.owner && M.owner.team !== t.side) { t.queue = null; return; }
    if (!A.free(p)) return;
    if (M.owner === p) { if (ball.y < 0.9 && dist(p, ball) < 1.7) fire(t, p, q, true); return; }
    if (M.owner) return;
    // First time: the leg starts so that it meets the ball
    const lead = Math.max(1, Math.round(KICK[q.kind].hit / 6)), at = brain.path[Math.min(lead, 6)], d = Math.min(dist(p, ball), Math.hypot(at.x - p.x - p.vx * lead / 10, at.z - p.z - p.vz * lead / 10));
    if (d < 1.15 && at.y < 2.7) fire(t, p, q, true);
    else q.until = Math.max(q.until, M.flight?.to === p ? M.frame + 2 : 0);
  }
  function defence(t, p, key, kind, count) {
    const loose = !M.owner && !M.held, d = dist(p, ball);
    if (key === 'p') { if (kind === 'd') { if (loose && ball.y > 1.2 && d < 3) return void (t.queue = { key, kind: 'pass', power: null, until: M.frame + 30 }); t.press = M.frame + PRESS; t.tight = true; if (count === 2) t.press2 = M.frame + PRESS; t.two = count === 2; } return; }
    if (key === 't') { if (kind === 'd') t.rush = M.frame + PRESS; return; }
    if (key === 'c') { if (kind === 'd' && M.owner?.team !== t.side && ph === 'play') A.tackle(p, 'slide'); return; }
    // The red button: containing starts at once, letting go early tackles, a second tap makes it a shoulder
    if (M.set?.kind === 'pen' || ph !== 'play') return;
    if (kind === 'd') {
      if (count === 2) { t.contain = false; if (p.st === 'stand' && p.t <= 12) { p.st = p.mv = 'shoulder'; p.t = Math.min(p.t, 3); p.tried = false; M.emit('tackle', { kind: 'shoulder' }); } else A.tackle(p, 'shoulder'); } else t.contain = true;
      return;
    }
    t.contain = kind === 'h';
    if (kind === 't' && count === 1) {
      if (M.owner?.team === t.side && M.owner !== p) return;
      if (loose && ball.y > 1 && d < 3) t.queue = { key, kind: 'clear', power: null, until: M.frame + 30 };
      else if ((loose || M.owner === p) && d < 1.4) { const own = Math.abs(p.x + t.dir * L) < 26; if (A.kick(p, own ? 'clear' : 'poke', { first: true, live: true })) p.kick.key = key; }
      else A.tackle(p, 'stand');
    }
  }
  const TRICKS = [[0.42, 'heel'], [1.13, 'feint'], [1.98, 'roll'], [2.72, 'stepover'], [9, 'dragback']];
  function stickGesture(t, p, kind, mode, count, value) {
    if (ph !== 'play') return;
    if (mode === 'd') {
      if (kind === 't') { const o = M.owner || ball; const not = M.frame - t.tapped < 60 ? [...t.not, p] : [p]; const best = defender(t, o, not) || defender(t, o, [p]); t.not = not; t.tapped = M.frame; if (best) { control(t, best, true); t.switched = M.frame; M.emit('switch', { side: t.side }); } }
      if (kind === 'f') { const best = towards(t, p, -value * Math.PI / 180); if (best) { control(t, best, true); t.switched = M.frame; M.emit('switch', { side: t.side }); } }
      return;
    }
    if (kind === 'h') { p.close = t.holdClose = true; return; }
    if (kind === 'e' || kind === 'x') { t.holdClose = false; return; }
    // Seen from the player: 0 is the way he looks, positive is his left
    const rel = turn(-(value % 1000) * Math.PI / 180 - p.f), side = rel >= 0 ? 1 : -1, a = Math.abs(rel);
    let name = '';
    if (kind === 't') name = 'fake';
    if (kind === 'f') name = TRICKS.find(x => a < x[0])[1];
    if (kind === 'o') name = a > 0.9 && a < 2.2 ? 'elastico' : a >= 2.2 ? 'rainbow' : '';
    if (kind === 'q') name = 'roulette';
    if (kind === 'w') name = 'spin';
    if (!name) return;
    const s = kind === 'q' || kind === 'w' ? (value >= 1000 ? 1 : -1) : side;
    if (!A.trick(p, name, s) && M.frame >= 0 && M.owner === p) t.trick = { name, side: s, until: M.frame + 18 };
  }
  /** The team mate in this direction of the screen */
  function towards(t, p, dir) {
    const own = { x: -t.dir * L, z: 0 }, o = M.owner || ball;
    let best = null, low = 1e9;
    for (const m of t.men) {
      if (m === p || m.role === 'GK' || m.st === 'off') continue;
      const a = Math.abs(turn(angle(p, m) - dir)), d = dist(p, m);
      // Nobody straight in that direction: the nearest to it, rather than nothing
      if (a > 1.4 || d < 0.5) continue;
      const s = (a > 0.9 ? 40 : 0) + a * 14 + d * 0.55 + dist(m, o) * 0.18 + (dist(m, own) < dist(o, own) ? 0 : 3);
      if (s < low) { low = s; best = m; }
    }
    return best;
  }
  /** The stick of a person moves his man */
  function steer(t, p) {
    const { x, z } = t.stick, r = Math.min(1, Math.hypot(x, z)), a = Math.atan2(z, x), sprint = t.sprint && r > 0.3;
    if (t.keep) {
      const moved = pushed(t) && (!t.keep.on || Math.abs(turn(a - t.keep.a)) > 0.52);
      if (moved && !t.keep.meet || M.frame > t.keep.until && !t.keep.meet || M.owner === p) t.keep = null;
      else if (t.keep.meet && (M.flight?.to !== p || M.frame > t.keep.until && moved && Math.abs(turn(a - angle(p, ball))) > 1.9)) t.keep = null;
      else if (!t.keep.meet) { p.wx = t.keep.wx; p.wz = t.keep.wz; return; }
    }
    p.look = null;
    // A pass is on its way to him: he goes to meet it, the stick bends his run
    if (M.flight?.to === p && !M.owner && t.keep?.meet) {
      const m = brain.meet(p, 1.2), d = dist(p, m), v = d > 1 ? A.topSpeed(p, d > 3 || sprint) : d * 4, k = d > 1.2 && r > 0.3 ? 0.25 : 0;
      p.wx = (m.x - p.x) / (d || 1) * v * (1 - k) + x * v * k; p.wz = (m.z - p.z) / (d || 1) * v * (1 - k) + z * v * k;
      if (d < 0.6) p.look = angle(p, ball);
      return;
    }
    const v = sprint ? A.topSpeed(p, true) : r < 0.15 ? 0 : Math.max(SPEED.walk, A.topSpeed(p, false) * Math.min(1, r * 1.12));
    p.wx = r < 0.15 ? 0 : x / r * v; p.wz = r < 0.15 ? 0 : z / r * v;
    p.close = (t.holdClose && t.stick.b & 32) || (M.owner === p && r > 0.15 && r < 0.55 && !sprint);
    if (!(t.stick.b & 32)) t.holdClose = false;
    const o = M.owner;
    if (t.contain && o && o.team !== t.side && !(t.stick.b & 2)) t.contain = false;
    if (o && o.team !== t.side && t.contain) {
      // Stay between him and the goal, facing the ball
      const g = angle(o, { x: -t.dir * L, z: 0 }), gx = o.x + o.vx * 0.3 + Math.cos(g) * 1.9 + x * 0.9, gz = o.z + o.vz * 0.3 + Math.sin(g) * 1.9 + z * 0.9, d = Math.hypot(gx - p.x, gz - p.z), s = Math.min(A.topSpeed(p, d > 3.5) * (d > 3.5 ? 1 : 1.05), d * 5);
      p.wx = (gx - p.x) / (d || 1) * s; p.wz = (gz - p.z) / (d || 1) * s; p.look = angle(p, ball);
    } else if (o && o.team !== t.side && t.press > M.frame && dist(p, o) < 15 && p === t.first) {
      const d = dist(p, ball), lead = clamp(d / 9, 0.05, 0.6), gx = ball.x + o.vx * lead, gz = ball.z + o.vz * lead, l = Math.hypot(gx - p.x, gz - p.z) || 1, s = A.topSpeed(p, d > 2), k = r > 0.3 ? 0.3 : 0;
      p.wx = (gx - p.x) / l * s * (1 - k) + x * s * k; p.wz = (gz - p.z) / l * s * (1 - k) + z * s * k;
      if (d < 1.5 && A.free(p) && p.rest < M.frame && M.frame % 6 === 0 && random() < (dist(o, ball) > 0.85 ? 0.3 : 0.07)) { A.tackle(p, 'stand'); p.rest = M.frame + 40; }
    } else if (r < 0.15 && (!o || o.team !== t.side)) p.look = angle(p, ball);
  }
  /** Attack or defence for the pad (docs/football-controls.md, chapter 9) */
  function modes() {
    for (const t of teams) {
      const o = M.set ? null : M.owner || M.held;
      if (M.set) { t.attack = M.set.team === t.side; t.other = 0; }
      else if (o ? o.team === t.side : M.flight?.team === t.side && M.frame - M.flight.frame < 150) { t.attack = true; t.other = 0; }
      else if (o) { if (++t.other >= 9) t.attack = false; }
      t.def = !t.attack && !!o;                       // loading is dropped when the others really have it
    }
  }

  // ---------- A half begins, a match ends ----------
  function kickOff(side) { stop('kick', side, 0, 0); pt = 0; }
  function whistleEnd() {
    M.emit('whistle', { kind: 'end' });
    A.lose(); M.held = null; M.set = null; M.flight = null; pending = null;
    if (half === 0) { ph = 'half'; msg = say('HALF TIME', 'پایان نیمه‌ی اول'); }
    else { ph = 'end'; msg = say('FULL TIME', 'پایان بازی'); for (const p of all) if (p.st !== 'off') { p.st = teams[p.team].score > teams[1 - p.team].score ? 'joy' : 'sad'; p.mv = p.st; p.t = 0; } }
    sub = ''; pt = 0;
  }
  function second() {
    half = 1; clock = 0; wasted = 0; added = 0; msg = ''; cut++;
    for (const t of teams) { t.dir *= -1; for (const p of t.men) { p.most = Math.min(1, p.most + STAMINA.half); p.stam = Math.min(p.most, p.stam + STAMINA.half + 0.2); } }
    kickOff(1 - first);
  }

  function step(dt, inputs) {
    M.frame++; pt++;
    if (shake > 0) shake--;
    if (sub && M.frame > subUntil) sub = '';
    for (const t of teams) {
      const i = t.cpu ? null : inputs[t.id];
      Object.assign(t.stick, { x: i ? clamp(+i.x || 0, -1, 1) : 0, z: i ? -clamp(+i.y || 0, -1, 1) : 0, u: i ? +i.u || 0 : 0, v: i ? -(+i.v || 0) : 0, b: i ? i.b | 0 : 0 });
      if (M.frame > (t.calm || 0)) t.sprint = !!(t.stick.b & 16); else if (!(t.stick.b & 16)) { t.sprint = false; t.calm = 0; }
      t.skip = false;
      if (!i && !t.cpu) { t.charge = t.queue = null; t.press = t.press2 = t.rush = 0; t.contain = t.holdClose = false; }      // his phone is gone: nothing stays pressed
      if (i?.g) for (const g of i.g) gesture(t, g);
    }
    if (ph === 'intro' && (pt > 270 || teams.some(t => t.skip))) { cut++; kickOff(first); }
    else if (ph === 'out' && pt > (OUT[M.set.kind] || 40)) place();
    else if (ph === 'goal' && pt > 170) { ph = 'replay'; pt = 0; cut++; }
    else if (ph === 'replay' && (pt > 230 || teams.some(t => t.skip) || teams.every(t => t.cpu))) { msg = sub = ''; scorer = null; cut++; kickOff(teams.findIndex((t, i) => i !== goalSide())); }
    else if (ph === 'half' && pt > 190) second();
    if (ph === 'end' || ph === 'replay') { M.ph = ph; return finish(); }

    measure();
    modes();
    if (ph === 'set') ready();
    const live = ph === 'play' || ph === 'set';
    for (const t of teams) t.me = human(t) && live ? t.men[t.ctl] : null;
    if (live || ph === 'out') brain.think(dt, p => p === M.set?.p || p === M.held || p.st === 'wall' || (live && p === teams[p.team].me) || M.set?.kind === 'pen' || (M.set && ph === 'set' && (M.set.kind === 'kick' || M.set.kind === 'corner' && p.mark)));
    else for (const p of all) celebrate(p);
    for (const t of teams) {
      if (!t.me) continue;
      const p = t.me;
      if (p !== M.set?.p && p !== M.held) {
        if (M.set?.kind === 'pen' || M.set?.kind === 'kick') { p.wx = p.wz = 0; } else if (p.st !== 'wall') steer(t, p);
        // The others see where he stands; the ball at his feet is his own business
      }
      if (ph === 'play') {
        if (t.stick.b & 1 && t.press > M.frame - 2) { t.press = Math.max(t.press, M.frame + 2); if (t.two) t.press2 = Math.max(t.press2, M.frame + 2); }
        if (t.stick.b & 4 && t.rush > M.frame - 2) t.rush = Math.max(t.rush, M.frame + 2);
        if (t.trick) { if (M.frame > t.trick.until || M.owner !== p) t.trick = null; else if (A.trick(p, t.trick.name, t.trick.side)) t.trick = null; }
        queued(t);
      }
    }
    if (M.owner && ph === 'play') A.follow(M.owner);
    for (const p of all) if (!A.act(p, dt) && !(p === M.set?.p && ph === 'set')) A.run(p, dt);
    // The keeper with the ball in his hands
    const k = M.held;
    if (k && ph === 'play') {
      if (k.st === 'run') { k.st = 'hold'; k.mv = 'hold'; k.t = 0; }
      if (k.st === 'hold') { const t = teams[k.team], a = human(t) && pushed(t) ? Math.atan2(t.stick.z, t.stick.x) : t.dir > 0 ? 0 : Math.PI; k.f = turn(k.f + clamp(turn(a - k.f), -0.12, 0.12)); k.t++; if (M.frame - k.heldAt > (human(t) ? 330 : 75) && !t.charge) brain.distribute(k, t); }
      if (M.held) carryBall(k);
    }
    bodies();
    if (M.owner && ph === 'play') {
      const p = M.owner;
      if (p.st === 'run') A.dribble(p, dt);
      else if (p.st !== 'kick' && p.st !== 'trick' && p.st !== 'chest' && p.st !== 'stand' && p.st !== 'shoulder') A.lose();
      if (M.owner) M.touched(p);
    }
    if (!M.held && !(ph === 'set')) {
      const hit = moveBall(ball, dt);
      if (hit === 'goal' && ph === 'play') goal();
      else if (hit === 'post') { M.emit('post', { power: 1 }); shake = 6; M.fresh = true; if (M.flight) M.flight.shot = false; }
      else if (hit === 'bounce') M.emit('bounce', { power: clamp(Math.abs(ball.vy) / 8, 0, 1) });
      else if (hit === 'wall') M.emit('wall');
    }
    if (ph === 'play') {
      contacts();
      const f = M.flight;
      if (f && M.frame - f.frame > 210) M.flight = null;
      // A man behind the last defender who goes for the ball: the flag goes up before he has it
      if (f?.offside?.has(f.to) && M.frame - f.frame > 20) flag(f.to);
      if (pending?.played) {
        const near = M.owner || M.held;
        if (M.frame > pending.until) { book(pending.p, pending.card); pending = null; } else if (near && near.team !== pending.team) whistle();
      }
      if (ph === 'play') outside();
      if (practice && !M.set) lend();
    }
    // The clock stops for nothing; what was lost is added at the end, and no half ends in the middle of an attack
    if (!practice && (ph === 'play' || ph === 'set' || ph === 'out')) {
      clock += dt;
      for (const t of teams) if (t.has) t.stats.time += dt;
      if (clock >= HALF && !added) { added = clamp(Math.round(wasted / 3), 2, ADDED); }
      const over = clock - HALF - added, close = M.set ? M.set.kind === 'pen' || M.set.kind === 'corner' && over < 6 : Math.abs(ball.x) > L - 24 && over < 8 || M.flight?.shot;
      if (added && over > 0 && !close) whistleEnd();
    }
    // How near a goal is, for the sound of the crowd
    if (M.frame % 20 === 0) { const v = ph === 'play' || ph === 'set' ? round(clamp((Math.abs(ball.x) - 18) / 26, 0, 1) * (M.set?.kind === 'pen' ? 1 : 0.9), 10) : 0.3; if (v !== M.mood) { M.mood = v; M.emit('mood', { v }); } }
    M.ph = ph;
    return finish();
  }
  const goalSide = () => ball.x * teams[0].dir > 0 ? 0 : 1;
  function finish() { return events.splice(0); }
  /** After a goal: the scorer runs to the corner, his team follows him, the others walk back */
  function celebrate(p) {
    if (p.st === 'off') return;
    const s = scorer, t = teams[p.team], ours = ph === 'goal' && p.team === goalSide();
    if (ph === 'intro' || ph === 'half') { const u = -L / 2 + p.u * L * 0.42; brain.goLocal(p, ph === 'half' ? p.x * t.dir * 0.9 : u, ph === 'half' ? -W * t.dir : p.w * W * 0.8, 0.1); return; }
    if (ours && s && p === s) {
      const c = { x: t.dir * (L - 5), z: Math.sign(p.z || 1) * (W - 5) };
      brain.go(p, c.x, c.z, pt < 110 ? 0.9 : 0.1); if (p.st === 'run' && pt > 14) { p.st = 'joy'; p.mv = 'joy'; p.t = 0; }
    } else if (ours && s && pt > (p.joy || 30) && p.role !== 'GK') { const d = dist(p, s); brain.go(p, s.x + (p.x - s.x) / (d || 1) * 1.5, s.z + (p.z - s.z) / (d || 1) * 1.5, 0.9); if (d < 5 && p.st === 'run') { p.st = 'joy'; p.mv = 'joy'; p.t = 0; } }
    else if (!ours) { if (p.st === 'run' && random() < 0.02) { p.st = 'sad'; p.mv = 'sad'; p.t = 0; } p.wx = p.wx * 0.9; p.wz = p.wz * 0.9; }
    else p.wx = p.wz = 0;
    if (p.st === 'joy' || p.st === 'sad') { p.t++; }
  }
  /** Practice: the other team gives the ball back */
  function lend() {
    const o = M.owner || M.held, t = teams.find(human);
    if (!o || !t || o.team === t.side) { M.lent = M.frame; return; }
    if (M.frame - (M.lent || M.frame) > 80) { setMsg('Your ball again', 'توپ دوباره برای شماست', 70); stop('free', t.side, clamp(ball.x, -L + 12, L - 18), clamp(ball.z, -W + 4, W - 4), { soft: true }); }
  }

  // ---------- What the picture and the pads get ----------
  function pad(id) {
    const t = teams.find(q => q.id === id);
    if (!t) return null;
    const S = M.set && ph === 'set' ? M.set : null, w = S ? S.team === t.side ? S.kind : S.kind === 'pen' ? 'save' : '' : M.held?.team === t.side && M.held.st === 'hold' ? 'hands' : '';
    return { m: t.attack ? 'a' : 'd', w, z: t.z };
  }
  function snapshot() {
    const index = p => p ? p.team * 11 + p.n : -1, S = M.set;
    const news = notice && M.frame - notice.at < 170 ? [notice.k, index(notice.p)] : 0;
    return {
      ph, pt, h: half, c: cut, tm: practice ? null : Math.min(45, Math.floor(clock / HALF * 45)) + half * 45, ad: added && clock >= HALF ? Math.max(1, Math.round(added / 4)) : 0,
      msg, sub, nw: news, sk: shake, sc: index(scorer), k: S ? S.kind : '', by: S?.p ? index(S.p) : -1, dr: teams[0].dir,
      p: teams.map(t => {
        const p = actor(t), c = t.charge, power = c && t.attack && M.frame > c.at + 4 ? powerAt((M.frame - c.at) * 1000 / 60) : 0;
        return { id: t.id, n: t.name ?? t.n, c: t.color ?? t.c, ch: t.ch, sk: t.skin ?? t.sk ?? 0, s: t.score, cpu: t.cpu ? 1 : 0, ctl: p.n, pw: round(power), st: round(p.stam), rn: t.sprint ? 1 : 0, at: t.attack ? 1 : 0, aim: S && S.team === t.side && ph === 'set' ? round(S.dir) : null };
      }),
      b: [round(ball.x), round(ball.y), round(ball.z), Math.round(ball.wy) + 0, index(M.owner || M.held), M.last ? Math.min(99, M.frame - M.last.frame) : 99],
      a: all.map(p => [round(p.x), round(p.z), round(p.f), (MOVE[p.mv] || 0) * (p.side < 0 ? -1 : 1) + 0, p.st === 'run' ? 0 : p.st === 'kick' && p.kick ? p.t - p.kick.hit : p.st === 'aim' && p.mv === 'throwin' ? -12 : Math.min(p.t, 9999), round(Math.hypot(p.vx, p.vz), 10), round(Math.atan2(p.vz, p.vx), 10)]),
    };
  }
  // Line up for the first picture
  for (const p of all) { const t = teams[p.team]; p.x = (p.role === 'GK' ? -L + 2 : -L / 2 + p.u * L * 0.42) * t.dir; p.z = p.w * W * 0.8 * t.dir; }
  if (random() < 0.5) first = 1;

  return {
    get over() { return ph === 'end'; },
    get winner() { return teams[0].score === teams[1].score ? null : teams[+(teams[1].score > teams[0].score)]; },
    step, snapshot, pad,
    // For tests and the review scripts only
    debug: { M, A, brain, all, ball, teams, take: A.take, stop, place, foul, goal, get ph() { return ph; }, set ph(v) { ph = v; pt = 0; }, get owner() { return M.owner; }, set clock(v) { clock = v; }, get clock() { return clock; }, get half() { return half; }, get pending() { return pending; } },
  };
}
