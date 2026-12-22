// Five-a-side football: rules, players and computer teams. 60 steps a second, no graphics, runs in tests.
// x: along the pitch (side 0 attacks to +x), z: across it (away from the camera), y: up. Metres and seconds.
import { crossing, moveBall, newBall, PITCH, R, reach, rollSpeed } from './ball.js';

// The order is the bit order of controllers/football/buttons.js
export const BTN = { PASS: 1, SHOOT: 2, THROUGH: 4, LOB: 8, FINESSE: 16, SKILL: 32, SPRINT: 64 };
export const HALF = 120;                       // seconds of play in one half, shown as 45 minutes
const { L, W, GOAL, BAR } = PITCH;
const HOME = [[-20.8, 0], [-11, 0], [-2, 7], [-2, -7], [7, 0]];      // keeper, back, two wings, striker
const CHARGE = 50;                             // frames until a held kick is at full power
const DIVE = 4.6;                              // how fast a keeper dives (m/s)
const HIT = { pass: 6, through: 6, lob: 9, shot: 9, finesse: 10, chip: 8, throw: 14, header: 5 };    // frame the foot meets the ball
const LEN = { pass: 20, through: 20, lob: 26, shot: 30, finesse: 32, chip: 26, throw: 30, header: 24, stand: 26, slide: 58,
  stepover: 28, elastico: 22, roulette: 34, rainbow: 34 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turn = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const round = (v, k = 100) => Math.round(v * k) / k + 0;           // + 0: no -0 in snapshots

export function createSim({ players, lang = 'fa', practice = false, seed = 0 }) {
  const say = (en, fa) => lang === 'en' ? en : fa;
  let random = Math.random;
  if (seed) { let n = seed; random = () => (n = (n * 16807) % 2147483647) / 2147483647; }
  const noise = s => (random() + random() + random() - 1.5) * s;

  const teams = players.map((p, side) => ({
    ...p, side, dir: side ? -1 : 1, score: 0, ctl: 4, prev: 0, charge: null, queue: null, skillAt: 0, stick: { x: 0, z: 0 }, b: 0,
    press: false, switched: 0, shots: 0, think: 0, plan: null,
  }));
  const all = teams.flatMap(t => HOME.map((h, n) => ({
    team: t.side, n, x: h[0] * t.dir, z: h[1], vx: 0, vz: 0, f: t.dir > 0 ? 0 : Math.PI, st: 'run', t: 0, mv: '', act: null,
    cool: 0, shield: 0, boost: 0, rest: 0, run: 0, stride: 0, wob: random() * 6,
  })));
  const mates = side => all.slice(side * 5, side * 5 + 5);
  const ball = newBall();
  let owner = null, last = null, target = null, shot = null, before = null;    // shot: {by, at frame, side}; target: who a pass is for
  let ph = 'intro', pt = 0, half = 1, clock = 0, frame = 0, msg = '', sub = '', shake = 0, scorer = null, stopped = 0;
  let events = [];
  const emit = (type, o = {}) => events.push({ type, ...o });

  function place(first) {
    for (const p of all) {
      const t = teams[p.team], own = Math.min(HOME[p.n][0], -1.2);
      Object.assign(p, { x: own * t.dir, z: HOME[p.n][1], vx: 0, vz: 0, f: t.dir > 0 ? 0 : Math.PI, st: 'run', t: 0, mv: '', act: null, cool: 0, shield: 0, boost: 0, run: 0 });
    }
    const p = mates(first)[4], o = mates(1 - first)[4];
    p.x = -0.5 * teams[first].dir; p.z = 0;
    o.x = 5 * teams[first].dir;
    Object.assign(ball, newBall());
    owner = last = p; target = shot = null;
    for (const t of teams) { t.ctl = t.side === first ? 4 : 1; t.charge = t.queue = t.plan = null; t.skillAt = 0; t.think = 30; }
  }
  function phase(next, text = '', small = '') { ph = next; pt = 0; msg = text; sub = small; }

  // ---------- Kicking ----------
  function start(p, kind, o = {}) {
    p.st = 'kick'; p.mv = kind; p.t = 0; p.act = o;
  }
  // The team mate the stick points at; `power` prefers one further away
  function receiver(p, dx, dz, power, ahead = 0) {
    const t = teams[p.team], none = Math.hypot(dx, dz) < 0.3;
    const a = none ? p.f : Math.atan2(dz, dx);
    let best = null, top = -Infinity;
    for (const m of mates(p.team)) {
      if (m === p || (m.n === 0 && (none || dx * t.dir > -0.2))) continue;
      const mx = m.x + ahead * t.dir - p.x, mz = m.z - p.z, d = Math.hypot(mx, mz), off = Math.abs(turn(Math.atan2(mz, mx) - a));
      let s = -off * (none ? 1.1 : 3.2) - Math.abs(d - (6 + power * 20)) * 0.05 - (m.st === 'run' ? 0 : 2);
      for (const e of mates(1 - p.team)) if (between(p, m, e) < 1.1) s -= 0.7;
      if (s > top) { top = s; best = m; }
    }
    return best;
  }
  // How far e stands from the line a-b (large when he is not between them)
  function between(a, b, e) {
    const dx = b.x - a.x, dz = b.z - a.z, len = dx * dx + dz * dz || 1, k = ((e.x - a.x) * dx + (e.z - a.z) * dz) / len;
    return k < 0.05 || k > 1 ? 99 : Math.hypot(a.x + dx * k - e.x, a.z + dz * k - e.z);
  }
  const pressure = p => mates(1 - p.team).reduce((n, e) => n + (dist(p, e) < 2 ? 1 : 0), 0);

  function release(p) {
    const t = teams[p.team], { power = 0.4, dx = 0, dz = 0 } = p.act, kind = p.mv;
    if (owner !== p && dist(p, ball) > 1.5) return;
    const from = { x: ball.x, y: Math.max(R, ball.y), z: ball.z };
    owner = null; last = p; target = shot = null;
    p.cool = 16;
    ball.wx = ball.wy = ball.wz = 0;
    const go = v => Object.assign(ball, v);
    if (kind === 'shot' || kind === 'finesse' || kind === 'chip' || kind === 'header') {
      const gx = L * t.dir, far = Math.abs(gx - ball.x), d = Math.hypot(far, ball.z), keeper = mates(1 - p.team)[0];
      // The stick picks the corner; without it the ball goes to the side the keeper leaves open
      const corner = Math.abs(dz) > 0.3 ? Math.sign(dz) : keeper.z > 0.15 ? -1 : keeper.z < -0.15 ? 1 : ball.z > 0 ? -1 : 1;
      const miss = (0.12 + d * 0.022 + pressure(p) * 0.16 + Math.max(0, power - 0.75) * 1.5) * (kind === 'finesse' ? 0.75 : 1) * (p.act.skill ?? 1);
      const to = { x: gx, z: corner * (GOAL - 0.55) + noise(miss), y: 0 };
      if (kind === 'finesse') {
        to.y = 0.7 + power * 1.25 + noise(miss * 0.6);
        // Around the keeper: starts outside the post and bends back in
        ball.wy = corner * t.dir * 70;
        go(reach(from, to, Math.max(0.35, d / (16.5 + power * 7)), [0, ball.wy, 0]));
      } else if (kind === 'chip') {
        // High enough to clear the keeper's hands, and down again under the bar: easy when he is off his line
        to.z *= 0.5; to.y = 0.5 + power * 1.7 + noise(0.3 + d * 0.06);
        for (let T = clamp(d / 12, 0.7, 1.5); T < 2; T += 0.08) {
          go(reach(from, to, T));
          const over = crossing(ball, keeper.x);
          if (!over || over.y > 2.6) break;
        }
      } else {
        const speed = kind === 'header' ? 13 : 18 + power * 11;
        to.y = Math.max(0.2, 0.15 + power * power * 2.05 + noise(miss * 0.7));
        ball.wz = -t.dir * 12; go(reach(from, to, Math.max(0.22, d / speed), [0, 0, ball.wz]));
      }
      shot = { by: p, at: frame, side: p.team, chip: kind === 'chip' }; t.shots++;
      emit('kick', { power: 0.6 + power * 0.4, kind, team: p.team });
      if (kind === 'shot' && power > 0.7) shake = 5;
      return;
    }
    const through = kind === 'through', m = receiver(p, dx, dz, power, through ? 4 : 0);
    if (!m) { ball.vx = Math.cos(p.f) * 10; ball.vz = Math.sin(p.f) * 10; return; }
    target = m; last = p;
    if (kind === 'lob' || kind === 'throw') {
      const to = { x: m.x + m.vx * 0.7 + t.dir * (kind === 'lob' ? 1 : 0), y: 0.5, z: m.z + m.vz * 0.7 };
      go(reach(from, to, clamp(dist(p, m) / 13, 0.7, 1.5)));
    } else {
      const d0 = dist(ball, m), lead = through ? 0.55 : 0.28, ahead = through ? 4.5 + power * 4 : 0;
      const run = Math.hypot(m.vx, m.vz) > 1 && through ? Math.atan2(m.vz * 0.6, Math.abs(m.vx) * t.dir + t.dir * 2) : t.dir > 0 ? 0 : Math.PI;
      const to = { x: clamp(m.x + m.vx * lead * d0 / 10 + Math.cos(run) * ahead, -L + 1, L - 1.5), z: clamp(m.z + m.vz * lead * d0 / 10 + Math.sin(run) * ahead, -W + 0.8, W - 0.8) };
      const d = Math.hypot(to.x - ball.x, to.z - ball.z) || 1, v = Math.min(21, rollSpeed(d, through ? 4 : 6.5) + power * 2.5);
      ball.vx = (to.x - ball.x) / d * v; ball.vz = (to.z - ball.z) / d * v; ball.vy = 0;
      if (through) m.run = 90;
    }
    t.ctl = m.n; t.switched = frame;
    emit('kick', { power: 0.35 + power * 0.25, kind, team: p.team });
  }

  // ---------- Skills ----------
  function skill(p, kind, side = 1) {
    if (p.rest > 0 || p.st !== 'run') return;
    Object.assign(p, { st: 'skill', mv: kind, t: 0, act: { side }, rest: LEN[kind] + 22 });
    p.shield = { stepover: 16, elastico: 18, roulette: 32, rainbow: 14 }[kind];
    emit('skill', { kind, team: p.team });
    // A defender close by may fall for it and step the wrong way
    for (const e of mates(1 - p.team)) {
      if (e.n && e.st === 'run' && dist(p, e) < 3.2 && random() < { stepover: 0.42, elastico: 0.5, roulette: 0.3, rainbow: 0.35 }[kind]) {
        Object.assign(e, { st: 'fooled', t: 0, mv: '', act: { side: -side } });
      }
    }
  }
  function tackle(p, kind) {
    if (p.st !== 'run' || p.rest > 0) return;
    const a = Math.atan2(ball.z - p.z, ball.x - p.x);
    if (dist(p, ball) < 4) p.f = a;
    Object.assign(p, { st: kind, t: 0, mv: '', act: { done: false }, rest: LEN[kind] + (kind === 'slide' ? 24 : 10) });
    emit('lunge', { kind });
  }
  function lose(p, by, hard) {
    owner = null; p.cool = 34; p.shield = 0; p.act = null;
    teams[p.team].charge = teams[p.team].queue = null;
    Object.assign(p, hard ? { st: 'down', t: 0, mv: '' } : { st: 'fooled', t: 0, mv: '', act: { side: 1 } });
    emit('tackle', { team: by.team });
    const id = teams[p.team].id;
    if (!teams[p.team].cpu && teams[p.team].ctl === p.n) emit('hit', { ids: [id], power: hard ? 0.9 : 0.4, heavy: hard });
  }

  // ---------- Who has the ball ----------
  function take(p) {
    const t = teams[p.team], fresh = owner !== p;
    owner = last = p; target = shot = null;
    t.ctl = p.n; t.switched = frame;
    if (fresh) {
      emit('touch', {});
      const o = teams[1 - p.team];
      o.charge = o.queue = null;
      if (before !== p.team) { o.ctl = nearest(1 - p.team); t.plan = null; t.think = 14; }
      before = p.team;
    }
    if (p.n === 0) { p.st = 'hold'; p.t = 0; p.mv = ''; }
    if (t.queue && frame - t.queue.at < 45) { const q = t.queue; t.queue = null; if (p.n) start(p, q.kind, q); }
  }
  function nearest(side, skip = null) {
    let best = 1, d = Infinity;
    for (const p of mates(side)) {
      if (!p.n || p === skip || p.st === 'down') continue;
      // Between the ball and the own goal counts as closer
      const e = dist(p, ball) + ((ball.x - p.x) * teams[side].dir < 0 ? 2 : 0);
      if (e < d) { d = e; best = p.n; }
    }
    return best;
  }

  function contacts() {
    const speed = Math.hypot(ball.vx, ball.vy, ball.vz);
    let best = null, near = Infinity;
    for (const p of all) {
      if (p.cool > 0 || p.st === 'down' || p.st === 'slide' || p.st === 'fooled') continue;
      const d = dist(p, ball), keeper = p.n === 0 && Math.abs(p.x) > L - 7;
      if (keeper) { if (save(p, speed)) return; continue; }
      // A defender in the way of a shot blocks it
      if (shot && speed > 13) {
        if (p.team !== shot.side && d < 0.42 && ball.y < 1.75) {
          const k = 0.25 + random() * 0.25;
          ball.vx = -ball.vx * k; ball.vz = ball.vz * k + noise(7); ball.vy = Math.abs(ball.vy) * 0.4 + random() * 3; ball.wy = 0;
          shot = null; last = p; p.cool = 12;
          emit('block', {});
          return;
        }
        continue;
      }
      const high = ball.y > 1.35, want = teams[p.team].queue && teams[p.team].ctl === p.n && frame - teams[p.team].queue.at < 45;
      if (high && ball.y < 2.35 && d < 0.8 && (want || (teams[p.team].cpu && Math.abs(L * teams[p.team].dir - p.x) < 9))) {
        const q = teams[p.team].queue;
        start(p, 'header', { power: 0.35, dx: q?.dx ?? 0, dz: q?.dz ?? 0 }); p.t = HIT.header - 1; teams[p.team].queue = null;
        last = p;
        return;
      }
      if (ball.y > 1.35) continue;
      const reachR = p === target ? 1.05 : 0.72 - Math.min(0.25, speed * 0.012);
      if (d < reachR && d < near) { near = d; best = p; }
    }
    if (best) take(best);
  }

  function save(p, speed) {
    const reachZ = p.st === 'dive' ? 0.8 : 0.5, free = !shot && last && last.team === p.team && !p.act?.rush;
    if (Math.abs(ball.x - p.x) > 0.6 + speed / 120 || Math.abs(ball.z - p.z) > reachZ || ball.y > (p.st === 'dive' ? 2.2 : 2.3)) return false;
    if (free && speed > 3) return false;
    if (speed < 15 || (Math.abs(ball.z - p.z) < 0.4 && speed < 22 && random() < 0.7)) {
      if (shot) emit('save', { team: p.team, held: true });
      Object.assign(ball, { vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 });
      take(p);
    } else {
      const side = Math.sign(ball.z - p.z) || 1;
      ball.vx = -Math.sign(p.x) * (3 + random() * 4); ball.vz = side * (5 + random() * 4); ball.vy = 1 + random() * 3; ball.wy = 0;
      p.cool = 30; last = p; shot = null; shake = 4;
      emit('save', { team: p.team, held: false });
    }
    return true;
  }

  // ---------- Moving ----------
  function steer(p, dx, dz, top, dt) {
    const len = Math.hypot(dx, dz), own = owner === p, frozen = p.st !== 'run';
    let gx = 0, gz = 0;
    if (len > 0.08 && !frozen) {
      const a = Math.atan2(dz, dx), v = Math.hypot(p.vx, p.vz), rate = (own ? 9 : 12) - Math.min(4, v * 0.45), d = turn(a - p.f);
      p.f = turn(p.f + clamp(d, -rate * dt, rate * dt));
      const s = top * Math.min(1, len) * (Math.abs(d) > 1.4 ? 0.35 : 1);
      gx = Math.cos(own ? p.f : a) * s; gz = Math.sin(own ? p.f : a) * s;
    }
    if (!frozen) push(p, gx, gz, len > 0.08 ? 26 : 20, dt);
  }
  function push(p, gx, gz, acc, dt) {
    const dx = gx - p.vx, dz = gz - p.vz, d = Math.hypot(dx, dz), k = d > 0 ? Math.min(1, acc * dt / d) : 0;
    p.vx += dx * k; p.vz += dz * k;
  }
  const topSpeed = (p, sprint) => (sprint ? 7.7 : 5.3) * (owner === p ? 0.92 : 1) * (p.boost > 0 ? 1.15 : 1);

  // Everything that is not plain running: the body follows the move, the stick has little to say
  function act(p, dt) {
    p.t++;
    const c = Math.cos(p.f), s = Math.sin(p.f), side = p.act?.side || 1;
    switch (p.st) {
      case 'kick':
        push(p, c * (p.t < HIT[p.mv] ? 2.6 : 1.8), s * (p.t < HIT[p.mv] ? 2.6 : 1.8), 16, dt);
        if (p.t === HIT[p.mv]) release(p);
        if (p.t >= LEN[p.mv]) done(p);
        break;
      case 'skill': {
        const v = { stepover: 4, elastico: 3.6, roulette: 5, rainbow: 6.4 }[p.mv], out = p.mv === 'elastico' && p.t < 15 ? 6.6 * side : 0;
        push(p, c * v - s * out, s * v + c * out, 60, dt);
        if (p.mv === 'rainbow' && p.t === 13 && owner === p) {
          owner = null; last = target = p; p.cool = 14;
          Object.assign(ball, { vx: c * 6.6, vz: s * 6.6, vy: 6.2, y: 0.4 });
          emit('kick', { power: 0.3, kind: 'flick', team: p.team });
        }
        if (p.t >= LEN[p.mv]) { p.boost = 34; done(p); }
        break;
      }
      case 'stand': case 'slide': {
        const slide = p.st === 'slide', on = slide ? p.t > 3 && p.t < 34 : p.t > 3 && p.t < 13;
        push(p, c * (slide ? (p.t < 30 ? 8.6 : 0) : p.t < 12 ? 5 : 1), s * (slide ? (p.t < 30 ? 8.6 : 0) : p.t < 12 ? 5 : 1), slide ? 24 : 40, dt);
        if (on && !p.act.done) win(p, slide);
        if (p.t >= LEN[p.st]) done(p);
        break;
      }
      case 'fooled': push(p, -s * 2.4 * side, c * 2.4 * side, 18, dt); if (p.t > 26) done(p); break;
      case 'down': push(p, 0, 0, 9, dt); if (p.t > 62) done(p); break;
      case 'dive': push(p, 0, (p.act.vz || 0) * (p.t < p.act.n ? 1 : 0), p.t < p.act.n ? 90 : 14, dt); if (p.t > p.act.n + 34) done(p); break;
      case 'hold': push(p, 0, 0, 20, dt); break;
      case 'joy': push(p, c * 4.5 * (p.t < 70 ? 1 : 0), s * 4.5 * (p.t < 70 ? 1 : 0), 14, dt); break;
    }
  }
  function done(p) { p.st = 'run'; p.t = 0; p.mv = ''; p.act = null; }

  function win(p, slide) {
    const front = { x: p.x + Math.cos(p.f) * (slide ? 0.9 : 0.6), z: p.z + Math.sin(p.f) * (slide ? 0.9 : 0.6) };
    const o = owner && owner.team !== p.team && owner.n ? owner : null;
    if (Math.hypot(front.x - ball.x, front.z - ball.z) < (slide ? 0.95 : 0.62) && ball.y < 0.7 && !(o && o.shield > 0 && !slide)) {
      p.act.done = true;
      if (o) lose(o, p, slide);
      last = p; target = shot = null;
      if (slide) {
        ball.vx = Math.cos(p.f) * 7 + noise(4); ball.vz = Math.sin(p.f) * 7 + noise(4); ball.vy = 1;
        p.cool = 20;
      } else take(p);
    } else if (slide && o && dist(p, o) < 0.75) { p.act.done = true; ball.vx = o.vx * 0.5; ball.vz = o.vz * 0.5; lose(o, p, true); }
  }

  function keeper(p, dt) {
    const t = teams[p.team], gx = -L * t.dir;
    if (p.st === 'hold') {
      // The hands: a throw to a free team mate, by the player's button or by itself after a while
      if (owner === p && (t.cpu ? p.t > 55 : p.t > 130)) start(p, 'throw', { power: random() * 0.7, dx: t.dir, dz: noise(1.6) });
      return;
    }
    if (p.st !== 'run') return;
    if (shot && shot.side !== p.team && ball.vx * t.dir < 0) {
      // He reads a bent shot late, so the curve carries it past him
      const c = crossing({ ...ball, wy: ball.wy * 0.45 }, p.x), seen = frame - shot.at;
      if (c && Math.abs(c.z) < GOAL + 0.9 && c.y < BAR + 0.5 && seen > 13) {
        const dz = c.z - p.z, n = Math.max(3, Math.round(c.t * 60));
        if (Math.abs(dz) > 0.5 || c.y > 1.7) {
          if (c.t < 0.48) Object.assign(p, { st: 'dive', t: 0, mv: (dz > 0 ? 'up' : 'down') + (c.y > 1.05 ? '+' : ''), act: { vz: clamp(dz * 60 / n, -DIVE, DIVE), n } });
        } else steer(p, 0, clamp(dz * 3, -1, 1), 3.4, dt);
        p.f = ball.x > p.x ? 0 : Math.PI;
        return;
      }
      if (seen <= 13) { push(p, 0, 0, 12, dt); return; }
    }
    // Loose ball near the goal: come out for it. Otherwise stay on the line between the ball and the goal
    const loose = !owner && Math.abs(ball.x - gx) < 6 && Math.abs(ball.z) < 6 && ball.y < 1.2 && !(target && target.team === p.team);
    const alone = owner && owner.team !== p.team && Math.abs(owner.x - gx) < 8.5 && mates(p.team).every(m => !m.n || dist(m, owner) > 2.2);
    const far = Math.hypot(ball.x - gx, ball.z) || 1, out = loose ? far : clamp(far * 0.17, 0.7, alone ? 3.8 : 2.4);
    const x = loose ? ball.x : gx + (ball.x - gx) / far * out, z = loose ? ball.z : clamp(ball.z / far * out, -GOAL + 0.5, GOAL - 0.5);
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    steer(p, d > 0.1 ? dx / Math.max(0.5, d) : 0, d > 0.1 ? dz / Math.max(0.5, d) : 0, loose ? 6.8 : shot?.chip ? 2 : 4.2, dt);       // running backwards under a chip is slow
    p.f = turn(p.f + clamp(turn(Math.atan2(ball.z - p.z, ball.x - p.x) - p.f), -14 * dt, 14 * dt));
  }

  // Players nobody controls: keep the shape, offer a pass, mark, or go for a loose ball
  function drift(p, dt) {
    const t = teams[p.team], h = HOME[p.n], bx = ball.x * t.dir, mine = (owner || last)?.team === p.team;
    let x, z, fast = false;
    const chase = (!owner && nearest(p.team) === p.n && !(target && target.team === p.team)) || target === p;
    if (chase) { [x, z] = meet(p); fast = true; }
    else if (mine) {
      x = h[0] + clamp(bx * 0.8, -11, 12) + 3.5; z = h[1] + ball.z * 0.22 + Math.sin(frame / 70 + p.wob) * 1.6;
      if (p.run > 0) { x += 8; fast = true; }
      if (p.n === 1) x = Math.min(x, bx - 5);
      if (owner && dist({ x: x * t.dir, z }, owner) < 5) z += Math.sign(z - owner.z || 1) * 4;
      x = clamp(x, -L + 4, L - 4) * t.dir; z = clamp(z, -W + 1.5, W - 1.5);
    } else {
      const presser = nearest(p.team) === p.n, human = !t.cpu;
      const helper = human && t.press && p.n === nearest(p.team, mates(p.team)[t.ctl]);
      if (owner && ((presser && (!human || !helperBusy(t))) || helper)) {
        // Stand in the way to the goal first, then close in
        const gx = -L * t.dir - ball.x, d = Math.hypot(gx, ball.z) || 1, gap = human && !helper ? 2.6 : practice ? 5 : 0.7;
        x = ball.x + gx / d * gap; z = ball.z - ball.z / d * gap; fast = dist(p, ball) > 3;
      } else {
        const mark = mates(1 - p.team)[[0, 4, 3, 2, 1][p.n]];
        x = (h[0] + clamp(bx * 0.7, -10, 10) - 3.5) * t.dir; z = h[1] * 0.75 + ball.z * 0.3;
        x = x * 0.45 + (mark.x - 1.6 * t.dir) * 0.55; z = z * 0.4 + mark.z * 0.6;
        fast = Math.abs(x - p.x) > 5;
      }
    }
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), k = d < 0.35 ? 0 : Math.min(1, d / 1.4) / d;
    steer(p, dx * k, dz * k, topSpeed(p, fast), dt);
    if (d < 0.35) p.f = turn(p.f + clamp(turn(Math.atan2(ball.z - p.z, ball.x - p.x) - p.f), -7 * dt, 7 * dt));
  }
  const helperBusy = t => t.ctl === nearest(t.side);
  // Where p can meet the moving ball
  function meet(p) {
    let k = 0;
    for (; k < 1.4; k += 0.1) if (Math.hypot(ball.x + ball.vx * k * 0.85 - p.x, ball.z + ball.vz * k * 0.85 - p.z) < 6.8 * k + 0.4) break;
    return [clamp(ball.x + ball.vx * k * 0.85, -L, L), clamp(ball.z + ball.vz * k * 0.85, -W, W)];
  }

  // ---------- A player's buttons ----------
  function human(t, dt) {
    const p = mates(t.side)[t.ctl], { x, z } = t.stick, b = t.b, down = b & ~t.prev, up = ~b & t.prev;
    t.prev = b;
    const sprint = !!(b & BTN.SPRINT), attack = owner ? owner.team === t.side : last?.team === t.side && !!(target || shot);
    t.press = !attack && !!(b & (BTN.THROUGH | BTN.FINESSE));
    if (attack || !owner) {
      // Skills: L1 with the stick forward or still is a step-over, a flick to the side or back picks another one
      if (owner === p && p.n) {
        if (down & BTN.SKILL) t.skillAt = frame;
        if (t.skillAt && b & BTN.SKILL && down & BTN.LOB) { t.skillAt = 0; skill(p, 'rainbow'); return act(p, dt); }
        if (t.skillAt && (t.charge || down & BTN.SHOOT)) t.skillAt = 0;
        if (t.skillAt) {
          const off = Math.hypot(x, z) > 0.4 ? turn(Math.atan2(z, x) - p.f) : 0, late = frame - t.skillAt > 11 || !(b & BTN.SKILL);
          if (Math.abs(off) > 2.2) { t.skillAt = 0; skill(p, 'roulette', Math.sign(off)); }
          else if (Math.abs(off) > 0.8) { t.skillAt = 0; skill(p, 'elastico', Math.sign(off)); }
          else if (late) { t.skillAt = 0; skill(p, 'stepover'); }
        }
      } else t.skillAt = 0;
      for (const [bit, kind] of [[BTN.PASS, 'pass'], [BTN.THROUGH, 'through'], [BTN.LOB, 'lob'], [BTN.SHOOT, 'shot']]) {
        if (down & bit && p.st !== 'skill') t.charge = { bit, kind, t: 0, finesse: false, chip: false };
      }
      const c = t.charge;
      if (c) {
        c.t++;
        if (b & BTN.FINESSE) c.finesse = true;
        if (b & BTN.SKILL) c.chip = true;
        if (up & c.bit || c.t >= CHARGE) {
          t.charge = null;
          const kind = c.kind !== 'shot' ? c.kind : c.chip ? 'chip' : c.finesse ? 'finesse' : 'shot';
          const o = { kind, power: clamp(c.t / CHARGE, 0.08, 1), dx: x, dz: z, at: frame };
          if (owner === p && p.st === 'hold') start(p, 'throw', o);
          else if (owner === p && p.st === 'run') start(p, kind, o);
          else if (owner !== p) t.queue = o;             // hit it first time when it arrives
        }
      }
    } else {
      t.charge = t.queue = null; t.skillAt = 0;
      if (down & BTN.SHOOT) tackle(p, 'stand');
      else if (down & BTN.LOB) tackle(p, 'slide');
      if (down & BTN.SKILL) { t.ctl = nearest(t.side, p); t.switched = frame; }
    }
    if (p.st !== 'run') return act(p, dt);
    let dx = x, dz = z;
    if (target === p && !owner) {
      // Help to receive: the player goes to meet the pass, the stick can bend that
      const [mx, mz] = meet(p), d = Math.hypot(mx - p.x, mz - p.z), w = Math.hypot(x, z) > 0.3 ? 0.65 : 1;
      if (d > 0.3) { dx = x * (1 - w) + (mx - p.x) / Math.max(d, 1) * w; dz = z * (1 - w) + (mz - p.z) / Math.max(d, 1) * w; }
    } else if (!attack && owner && b & BTN.PASS) {
      // Hold to contain: stay between the ball and the goal, at arm's length
      const gx = -L * t.dir - ball.x, d = Math.hypot(gx, ball.z) || 1, tx = ball.x + gx / d * 1.5 - p.x, tz = ball.z - ball.z / d * 1.5 - p.z, e = Math.hypot(tx, tz);
      dx = tx / Math.max(1, e); dz = tz / Math.max(1, e);
    }
    if (t.skillAt) push(p, Math.cos(p.f) * 4.6, Math.sin(p.f) * 4.6, 20, dt);
    else steer(p, dx, dz, topSpeed(p, sprint || (target === p && !owner)), dt);
  }

  // ---------- A computer team ----------
  function computer(t, dt) {
    const p = mates(t.side)[t.ctl];
    if (practice && t.side) { if (p.st !== 'run') act(p, dt); else if (owner === p) start(p, 'pass', { power: 0.3, dx: t.dir }); else drift(p, dt); return; }
    if (p.st !== 'run') return act(p, dt);
    if (owner !== p) {
      t.plan = null;
      if (owner && owner.team !== t.side) {
        t.ctl = nearest(t.side);
        const d = dist(p, ball);
        if (d < 1.35 && p.rest <= 0 && random() < 0.022) tackle(p, 'stand');
        else if (d > 1.4 && d < 2.8 && p.rest <= 0 && random() < 0.0035) tackle(p, 'slide');
      }
      return drift(p, dt);
    }
    if (!p.n) return;
    const gx = L * t.dir, far = Math.hypot(gx - p.x, p.z), foes = mates(1 - t.side), close = Math.min(...foes.map(e => dist(p, e)));
    if (--t.think <= 0) {
      t.think = 9 + Math.floor(random() * 10);
      const blocked = foes.filter(e => e.n && between(p, { x: gx, z: 0 }, e) < 0.9).length;
      if (far < 15 && Math.abs(gx - p.x) > 1.2 && random() < (far < 9 ? 0.45 : 0.16) * (blocked ? 0.35 : 1)) {
        const wide = Math.abs(p.z) > 2.5 && far > 7;
        return start(p, wide && random() < 0.7 ? 'finesse' : 'shot', { power: clamp(0.3 + far * 0.022 + noise(0.25), 0.2, 0.92), dz: random() < 0.5 ? 1 : -1, skill: 1.6 });
      }
      const ahead = foes.some(e => e.n && dist(p, e) < 2.6 && Math.abs(turn(Math.atan2(e.z - p.z, e.x - p.x) - p.f)) < 0.8);
      if (ahead && random() < 0.16) return skill(p, ['stepover', 'elastico', 'roulette'][Math.floor(random() * 3)], random() < 0.5 ? 1 : -1);
      if (close < 2 ? random() < 0.5 : random() < 0.1) {
        const options = mates(t.side).filter(m => m !== p && m.n && !foes.some(e => between(p, m, e) < 1)).sort((a, c) => (c.x - a.x) * t.dir);
        const m = options[random() < 0.7 ? 0 : options.length - 1];
        if (m) return start(p, random() < 0.25 && (m.x - p.x) * t.dir > 2 ? 'through' : 'pass', { power: clamp((dist(p, m) - 6) / 20, 0.1, 1), dx: m.x - p.x, dz: m.z - p.z });
      }
      // Dribble towards the goal, around whoever stands in the way
      let a = Math.atan2(-p.z * (far < 12 ? 0.9 : 0.4), gx - p.x), best = -Infinity;
      for (const o of [0, 0.5, -0.5, 1, -1]) {
        const q = { x: p.x + Math.cos(a + o) * 3, z: p.z + Math.sin(a + o) * 3 };
        const s = Math.min(3, ...foes.map(e => dist(q, e))) - Math.abs(o) * 0.8 - (Math.abs(q.z) > W - 1 ? 3 : 0);
        if (s > best) { best = s; t.plan = a + o; }
      }
    }
    const a = t.plan ?? (t.dir > 0 ? 0 : Math.PI);
    steer(p, Math.cos(a), Math.sin(a), topSpeed(p, close > 4), dt);
  }

  // ---------- Bodies and the ball at the feet ----------
  function bodies(dt) {
    for (const p of all) {
      p.x += p.vx * dt; p.z += p.vz * dt;
      p.stride += Math.hypot(p.vx, p.vz) * dt;
      p.x = clamp(p.x, -L + 0.35, L - 0.35); p.z = clamp(p.z, -W + 0.35, W - 0.35);
      for (const k of ['cool', 'shield', 'boost', 'rest', 'run']) if (p[k] > 0) p[k]--;
    }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, min = 0.62;
      if (d >= min || a.st === 'slide' || b.st === 'slide' || a.st === 'down' || b.st === 'down') continue;
      const k = (min - d) / d / 2;
      // Shielding: whoever has the ball gives way less
      const wa = owner === a ? 0.6 : 1, wb = owner === b ? 0.6 : 1;
      a.x -= dx * k * wa; a.z -= dz * k * wa; b.x += dx * k * wb; b.z += dz * k * wb;
    }
  }
  function carry(p, dt) {
    const c = Math.cos(p.f), s = Math.sin(p.f), v = Math.hypot(p.vx, p.vz);
    let d = 0.48 + Math.max(0, v - 2) * 0.05 + Math.max(0, v - 5.6) * 0.3 * Math.abs(Math.sin(p.stride * 1.25)), y = R, side = 0.1, k = 20;
    if (p.st === 'hold' || p.mv === 'throw') { d = 0.34; y = p.mv === 'throw' ? 1.5 : 1.12; side = 0; k = 40; }
    else if (p.mv === 'elastico') { side = p.t < 7 ? -0.35 * p.act.side : 0.4 * p.act.side; k = 26; }
    else if (p.mv === 'roulette') { const a = p.t / LEN.roulette * Math.PI * 2 * p.act.side; d = 0.42 * Math.cos(a * 0.35) + 0.05; side = 0.3 * Math.sin(a); k = 30; }
    else if (p.mv === 'rainbow') { d = -0.25; y = R + Math.max(0, p.t - 6) * 0.045; k = 30; }
    const x = clamp(p.x + c * d - s * side, -L + R, L - R), z = clamp(p.z + s * d + c * side, -W + R, W - R), q = 1 - Math.exp(-k * dt);
    const ox = ball.x, oz = ball.z;
    ball.x += (x - ball.x) * q; ball.z += (z - ball.z) * q; ball.y += (y - ball.y) * q;
    ball.vx = (ball.x - ox) / dt; ball.vz = (ball.z - oz) / dt; ball.vy = 0;
  }

  function goal(side) {
    const t = teams[side];
    t.score++;
    scorer = last && last.team === side ? last : mates(side)[4];
    shake = 12;
    const own = last && last.team !== side;
    phase('goal', say('GOAL!', 'گل!'), own ? say('Own goal', 'گل به خودی') : t.name);
    for (const p of all) { p.act = null; p.st = p.team === side && p.n ? 'joy' : 'run'; p.t = p === scorer ? 0 : -20 - p.n * 4; p.mv = ''; }
    scorer.f = Math.atan2((scorer.z >= 0 ? W : -W) * 0.7 - scorer.z, L * 0.8 * t.dir - scorer.x);
    owner = target = shot = null;
    emit('goal', { side, n: scorer.n });
    for (const o of teams) if (!o.cpu && o.side !== side) emit('hit', { ids: [o.id], power: 0.6, heavy: false });
  }

  function play(dt) {
    for (const t of teams) {
      if (t.cpu) computer(t, dt); else human(t, dt);
    }
    for (const p of all) {
      const t = teams[p.team];
      if (p.n === t.ctl) {                          // moved above; only a keeper with the ball still needs his own mind
        if (p.n) continue;
        if (p.st === 'run' || p.st === 'hold') keeper(p, dt);
        if (owner !== p && !target) t.ctl = nearest(t.side);
        continue;
      }
      if (p.st !== 'run') { act(p, dt); if (!p.n) keeper(p, dt); } else if (p.n === 0) keeper(p, dt); else drift(p, dt);
    }
    bodies(dt);
    if (owner) { carry(owner, dt); return; }
    const hit = moveBall(ball, dt);
    if (hit === 'goal') return goal(ball.x > 0 ? 0 : 1);
    if (hit === 'post') { emit('post', {}); shake = 4; shot = null; }
    else if (hit === 'wall') { emit('wall', { power: Math.min(1, Math.hypot(ball.vx, ball.vz) / 12) }); if (shot) emit('near', {}); shot = target = null; }
    else if (hit === 'bounce') emit('bounce', { power: Math.min(1, Math.abs(ball.vy) / 5) });
    if (shot && frame - shot.at > 100) shot = null;
    if (target && Math.hypot(ball.vx, ball.vz) < 0.6) target = null;
    contacts();
    // Nobody may wait forever for a ball that lies still
    stopped = Math.hypot(ball.vx, ball.vz) < 0.2 ? stopped + 1 : 0;
    if (stopped > 240 && !owner) take(all.filter(p => p.n && p.st === 'run').sort((a, b) => dist(a, ball) - dist(b, ball))[0] || mates(0)[4]);
  }

  const opening = random() < 0.5 ? 0 : 1;
  place(opening);
  phase('intro', '', '');

  return {
    get over() { return ph === 'end'; },
    get winner() { return teams[0].score === teams[1].score ? null : teams[+(teams[1].score > teams[0].score)]; },
    // For tests and the review script only
    debug: { all, ball, teams, take, start, skill, set ph(v) { ph = v; }, get owner() { return owner; } },
    step(dt, inputs = {}) {
      events = []; frame++; pt++;
      if (shake > 0) shake--;
      for (const t of teams) {
        const i = t.cpu ? null : inputs[t.id];
        t.b = !i ? 0 : i.g ? i.b & 47 | (i.b & 16 ? BTN.SPRINT : 0) : i.b; t.stick.x = i ? i.x : 0; t.stick.z = i ? -i.y : 0;
      }
      switch (ph) {
        case 'intro': case 'ready':
          bodies(dt); carry(owner, dt);
          for (const t of teams) t.prev = t.b;
          if (pt > (ph === 'intro' ? 150 : 55)) { phase('play'); emit('whistle', { n: 1 }); }
          break;
        case 'play':
          if (!practice) {
            clock += dt;
            // Never in the middle of an attack: a shot in the air may still go in
            if (clock >= HALF * half && !shot) {
              emit('whistle', { n: half === 1 ? 2 : 3 });
              if (half === 1) phase('half', say('HALF TIME', 'پایان نیمه‌ی اول'), `${teams[0].score} - ${teams[1].score}`);
              else phase('end', say('FULL TIME', 'پایان بازی'), `${teams[0].score} - ${teams[1].score}`);
              break;
            }
          }
          play(dt);
          break;
        case 'goal':
          for (const p of all) {
            if (p.st !== 'joy') push(p, 0, 0, 8, dt);
            else if (p.t >= 0) act(p, dt);
            else { p.t++; push(p, (scorer.x - p.x) * 0.8, (scorer.z - p.z) * 0.8, 12, dt); }      // the others run to the scorer
          }
          bodies(dt); moveBall(ball, dt);
          if (pt > 230) { place(ball.x > 0 ? 1 : 0); phase('ready'); }          // the team that let it in starts
          break;
        case 'half':
          for (const p of all) push(p, 0, 0, 10, dt);
          bodies(dt);
          if (pt > 200) { half = 2; clock = HALF; place(1 - opening); phase('ready'); }
          break;
        case 'end': for (const p of all) push(p, 0, 0, 10, dt); bodies(dt); break;
      }
      return events;
    },
    pad(id) { const t = teams.find(t => t.id === id), a = owner || last; return t && { m: a && a.team !== t.side ? 'd' : 'a', w: '', z: 0 }; },
    snapshot() {
      const min = Math.min(90, Math.floor(clock / HALF * 45));
      return {
        ph, pt, msg, sub, sk: shake, hf: half, tm: practice ? null : min,
        // The two seats, in the form the host reads for every game (id, name, colour, score)
        p: teams.map(t => ({ id: t.id, n: t.name, c: t.color, s: t.score, m: 0, x: t.side, ch: t.ch, sk: t.skin || 0, cpu: t.cpu ? 1 : 0, ctl: t.ctl, pw: t.charge ? round(Math.min(1, t.charge.t / CHARGE)) : 0, fin: t.charge?.finesse ? 1 : 0 })),
        b: [round(ball.x, 1000), round(ball.y, 1000), round(ball.z, 1000), round(ball.wy, 1), owner ? all.indexOf(owner) : -1],
        // One row for each body: x, z, facing, state, frame, move, side, speed, distance run
        a: all.map(p => [round(p.x, 1000), round(p.z, 1000), round(p.f), p.st, p.t, p.mv, p.act?.side || 0, round(Math.hypot(p.vx, p.vz)), round(p.stride)]),
        sc: ph === 'goal' && scorer ? all.indexOf(scorer) : -1,
      };
    },
  };
}
