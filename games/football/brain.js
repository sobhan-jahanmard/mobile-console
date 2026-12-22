// The heads of the players nobody controls: the shape of a team, runs, marking, pressing, the keeper, and what the computer does with
// the ball. It only sets where a player wants to go (p.wx, p.wz, p.look) and calls the same actions as a person (actions.js).
// u, v: a team's own directions. u grows towards the goal it attacks, v is its left side.
import { crossing, moveBall, PITCH, R } from './ball.js';
import { angle, beside, clamp, dist, lerp, turn } from './maths.js';
import { SPEED } from './tune.js';

const { L, W, GOAL, BOX, BOXW, SPOT } = PITCH;
const DEPTH = { att: { CB: -19, FB: -7, DM: -8, CM: 4, AM: 12, W: 17, ST: 22 }, def: { CB: 0, FB: 0.6, DM: 8, CM: 12.5, AM: 21, W: 15, ST: 31 } };

export function createBrain(M, A) {
  const { ball, random, noise } = M;
  const every = (p, n) => (M.frame + p.n * 7 + p.team * 3) % n === 0;
  const path = Array.from({ length: 31 }, (_, i) => ({ t: i / 10, x: 0, y: 0, z: 0 })), ghost = { ...ball };
  const goalOf = team => ({ x: -M.teams[team].dir * L, z: 0 }), target = team => ({ x: M.teams[team].dir * L, z: 0 });
  const active = p => p.st !== 'off';

  // ---------- Reading the game ----------
  function predict() {
    Object.assign(ghost, ball);
    for (const s of path) {
      s.x = ghost.x; s.y = ghost.y; s.z = ghost.z;
      for (let i = 0; i < 3; i++) moveBall(ghost, 1 / 30);
    }
  }
  /** Where p can first get the ball: {x, z, t} */
  function meet(p, high = 1) {
    const v = SPEED.top[0] + SPEED.top[1] * p.r.pace - 0.4;
    for (const s of path) if (s.y < high && dist(p, s) < 0.6 + v * Math.max(0, s.t - 0.12)) return s;
    return path[path.length - 1];
  }
  const nearest = (list, o) => { let best = null, low = 1e9; for (const p of list) if (active(p)) { const d = dist(p, o); if (d < low) { low = d; best = p; } } return [best, low]; };
  /** How likely a shot from here goes in, roughly */
  function chance(p, o = p) {
    const g = target(p.team), d = Math.hypot(g.x - o.x, o.z), open = Math.abs(turn(Math.atan2(GOAL - o.z, Math.abs(g.x - o.x)) - Math.atan2(-GOAL - o.z, Math.abs(g.x - o.x))));
    let x = open * Math.exp(-d / 14);
    for (const f of M.teams[1 - p.team].men) { if (f.role === 'GK' || !active(f)) continue; const b = beside(f, o, g); if (b.d < 0.9 && b.k > 0.03 && b.k * d < 9) x *= 0.6; }
    return x;
  }
  const threat = (p, o) => { const u = o.x * M.teams[p.team].dir; return 0.62 * ((u + L) / (2 * L)) ** 1.6 + 1.5 * chance(p, o) - (Math.abs(o.z) > 24 ? 0.03 : 0); };
  /** 0 to 1: does a ball along the ground from p arrive at o? */
  function lane(p, o, v = 14) {
    let safe = 1;
    const d = dist(p, o);
    for (const f of M.teams[1 - p.team].men) {
      if (!active(f)) continue;
      const b = beside(f, p, o);
      if (b.k < 0.04) continue;
      const time = b.k * d / v, room = b.d - 0.6 - time * 4.6;          // he starts running when the ball is on its way
      safe = Math.min(safe, clamp(0.5 + room * 0.22, 0.02, 1));
    }
    return safe;
  }

  // ---------- Going somewhere ----------
  function go(p, x, z, fast = 0.5, look = null) {
    const d = Math.hypot(x - p.x, z - p.z), top = fast > 0.8 ? A.topSpeed(p, true) : fast > 0.3 ? SPEED.jog : SPEED.walk + 0.8, v = d < 0.35 ? 0 : Math.min(top, d * 2.6);
    p.wx = (x - p.x) / (d || 1) * v; p.wz = (z - p.z) / (d || 1) * v;
    p.look = look ?? (v < 1.6 ? angle(p, ball) : null);
  }
  const goLocal = (p, u, v, fast, look) => { const s = M.teams[p.team].dir; go(p, clamp(u, -L + 0.5, L - 0.5) * s, clamp(v, -W + 0.8, W - 0.8) * s, fast, look); };

  // ---------- The shape of a team ----------
  function shape(t) {
    const bu = ball.x * t.dir, style = t.style, att = t.has;
    // The back line: higher when the ball is far or the team has it, never behind its own penalty spot
    let want = att ? clamp(bu - 21, -33, 4) : clamp(bu - lerp(27, 19, style.line), -L + 11, -8);
    if (!att && bu < -L + 22) want = Math.max(-L + 7, Math.min(want, bu - 1.5));
    t.line += clamp(want - t.line, -0.115, 0.075);
  }
  function home(p, t) {
    if (p.role === 'GK') return [ball.x * t.dir > 5 ? -L + 8 : -L + 1.5, 0];
    const bu = ball.x * t.dir, bv = ball.z * t.dir, w = p.w * W;
    if (t.has) {
      const limit = Math.min(M.line(p.team) - 0.7, L - 5), sameSide = bv * p.w > 0;
      let u = bu + DEPTH.att[p.role], v = w * 0.96 + (bv - w) * 0.16;
      if (p.role === 'CB') { u = Math.max(t.line, Math.min(bu - 14, 6)); v = w * 1.05 + bv * 0.18; }
      if (p.role === 'FB') { u = sameSide ? bu - 6 + 5 * t.style.wide : t.line + 6; u = clamp(u, t.line, 26); v = w * (sameSide ? 1.12 : 0.85); }
      if (p.role === 'DM') u = clamp(u, t.line + 6, 20);
      if (p.role === 'W') { v = Math.sign(p.w) * W * (0.72 + 0.14 * t.style.wide); if (!sameSide && bu > 18) v *= 0.45; }
      if (p.role === 'ST' || p.role === 'AM' && bu > 0) { if (every(p, 100)) p.sneak = random() < 0.65 ? 1.3 + random() * 1.9 : 0; u = p.role === 'AM' ? u : Math.max(limit - 0.5, bu + 6); v = clamp(w + bv * 0.35, -15, 15); }
      return [Math.min(u, limit + (p.sneak || 0)), v];
    }
    const u = Math.min(t.line + DEPTH.def[p.role], Math.max(bu + 9, t.line + DEPTH.def[p.role] * 0.6)), tight = bu < -18 ? 0.5 : 0.62;
    return [u, w * tight + bv * (p.role === 'ST' ? 0.3 : 0.44)];
  }

  // ---------- Without the ball ----------
  function assign(t) {
    // Who takes which opponent: the most dangerous first, each to the nearest free defender
    const own = goalOf(t.side), foes = M.teams[1 - t.side].men.filter(o => active(o) && o.role !== 'GK' && o !== M.owner).sort((a, b) => dist(a, own) - dist(b, own));
    for (const p of t.men) p.mark = null;
    for (const o of foes.slice(0, 7)) {
      let best = null, low = 11;
      for (const p of t.men) {
        if (p.role === 'GK' || p.mark || !active(p) || p === t.first || p === t.second || p === t.me) continue;
        const d = Math.hypot(p.x - o.x, p.z - o.z) + (p.role === 'ST' || p.role === 'AM' ? 6 : 0);
        if (d < low) { low = d; best = p; }
      }
      if (best) best.mark = o;
    }
  }
  function hold(p, t) {
    let [u, v] = home(p, t), fast = 0.5;
    const o = p.mark, bu = ball.x * t.dir;
    if (o) {
      const ou = o.x * t.dir, ov = o.z * t.dir, danger = clamp((-ou - 8) / 26, 0, 1), k = lerp(0.35, 0.92, danger), gu = -L, l = Math.hypot(gu - ou, ov) || 1, gap = lerp(3, 1.1, danger);
      let mu = ou + (gu - ou) / l * gap, mv = ov - ov / l * gap;
      if ((p.role === 'CB' || p.role === 'FB') && bu > -L + 20) mu = Math.max(mu, t.line - 1.2);        // the line stays a line
      u = lerp(u, mu, k); v = lerp(v, mv, k);
      if (danger > 0.4 && dist(p, o) > 3) fast = 1;
    }
    const away = Math.hypot(u - p.x * t.dir, v - p.z * t.dir);
    if (away > 11 && bu < p.x * t.dir + 8) fast = 1;                          // the ball is behind him: back, quickly
    goLocal(p, u, v, away < 1 ? 0.2 : fast, away < 5 ? angle(p, ball) : null);
  }
  /** On the man with the ball. tight: win it, otherwise only stay in front of him */
  function press(p, t, o, tight) {
    const own = goalOf(t.side), a = angle(o, own), d = dist(p, o), gap = tight ? (d < 5 ? 0.95 : 1.4) : 3.1, lead = clamp(d / 9, 0.1, 0.8);
    const x = o.x + o.vx * lead + Math.cos(a) * gap, z = o.z + o.vz * lead + Math.sin(a) * gap;
    go(p, x, z, d > 2.4 || A.speedOf(o) > 5 ? 1 : 0.5, d < 4 ? angle(p, ball) : null);
    if (!tight || p.rest > M.frame || !A.free(p)) return;
    const reach = dist(p, ball), loose = dist(o, ball), last = t.men.filter(m => active(m) && m.role !== 'GK').every(m => m === p || m.x * t.dir > p.x * t.dir + 1);
    const box = Math.abs(o.x - own.x) < BOX + 1 && Math.abs(o.z) < BOXW + 1, hard = 0.6 + 0.8 * t.style.press;
    if (reach < 1.75 && every(p, 5)) {
      // The best moment is when the ball is away from his foot. The last man waits for it
      const try1 = (loose > 0.95 ? 0.42 : 0.08) * hard * (box ? 0.6 : 1) * (last && loose < 1 ? 0.15 : 1);
      if (random() < try1) { A.tackle(p, reach < 1.1 && random() < 0.22 ? 'shoulder' : 'stand'); p.rest = M.frame + 40; }
    } else if (!last && !box && reach > 1.7 && reach < 3.1 && loose > 1.05 && every(p, 9) && random() < 0.10 * hard) { A.tackle(p, 'slide'); p.rest = M.frame + 90; }
  }
  function defend(p, t) {
    p.run = null;
    const o = M.owner;
    if (o && o.team !== p.team) {
      const human = !!t.stick.on, pressing = t.press > M.frame, two = t.press2 > M.frame;
      if (p === t.first) return press(p, t, o, !human || pressing || dist(p, o) < 1.6);
      if (p === t.second && (two || !human && t.style.press > 0.8 && o.x * t.dir > 0 && dist(p, o) < 12)) return press(p, t, o, true);
      if (p === t.second) {
        // Cover: behind the first one, on the way to the goal
        const a = angle(o, goalOf(t.side)), x = o.x + Math.cos(a) * 6.5, z = o.z + Math.sin(a) * 6.5;
        return go(p, x, z, dist(p, { x, z }) > 4 ? 1 : 0.5, angle(p, ball));
      }
    }
    hold(p, t);
  }

  // ---------- With the ball, but not at his feet ----------
  const NEAR = [[-5.5, 3.2], [-6, -4], [-11, 0.6], [-17, 4], [-19, -7]];
  function support(p, t) {
    const o = M.owner, bu = ball.x * t.dir, bv = ball.z * t.dir, limit = M.line(p.team) - 0.4;
    if (p.run && (M.frame > p.run.until || p.st === 'off')) p.run = null;
    if (p.run) {
      const r = p.run;
      if (r.give) {
        // Pass and run: forward into the space, on the line until the ball is played
        const pu = p.x * t.dir, pv = p.z * t.dir;
        if (every(p, 12)) { let best = r.v ?? pv, low = 1e9; for (const c of [-9, -4, 0, 4, 9]) { const q = { x: Math.min(pu + 11, L - 6) * t.dir, z: clamp(pv + c, -W + 3, W - 3) * t.dir }, f = nearest(M.teams[1 - t.side].men, q)[1], s = -Math.min(f, 8) + Math.abs(c) * 0.2; if (s < low) { low = s; best = pv + c; } } r.v = clamp(best, -W + 3, W - 3); }
        r.late = pu > M.line(p.team) + 0.2 ? (r.late || 0) + 1 : 0;
        if (r.late > 42 || pu > L - 7) p.run = null;
        return goLocal(p, Math.min(pu + 9, limit, L - 6), r.v ?? pv, 1);
      }
      if (r.ball && !(M.flight && M.flight.to === p) && !M.flight && !(r.soon > M.frame)) { p.run = null; } else {
        const u = r.x * t.dir, held = !r.ball && u > limit ? limit + (r.early ??= random() < 0.4 ? 2 : 0.2) : u;
        return goLocal(p, held, r.z * t.dir, 1);
      }
    }
    // The ball is wide and near the end: into the box, everybody to his place
    if (t.box && t.box.includes(p)) {
      const [du, dv] = NEAR[t.box.indexOf(p)], side = Math.sign(bv || 1);
      return goLocal(p, Math.min(L + du, Math.max(limit, bu)), dv * side, 1);
    }
    let [u, v] = home(p, t);
    if (every(p, 26) || !p.spot) {
      // A little better place near his own: free of opponents, and the passer can see him
      let best = null, low = 1e9;
      for (let i = 0; i < 6; i++) {
        const cu = Math.min(u + (i ? (random() - 0.45) * 11 : 0), limit + (p.sneak || 0)), cv = clamp(v + (i ? (random() - 0.5) * 13 : 0), -W + 1.5, W - 1.5), q = { x: cu * t.dir, z: cv * t.dir };
        const s = -Math.min(6, nearest(M.teams[1 - t.side].men, q)[1]) * 0.55 - (o ? lane(o, q) * 2.2 : 0) + Math.hypot(cu - u, cv - v) * 0.14;
        if (s < low) { low = s; best = [cu - u, cv - v]; }
      }
      p.spot = best;
      if (o && o !== p && o.team === p.team && bu > -24) {
        const forward = p.role === 'ST' || p.role === 'W' || p.role === 'AM', gap = limit - p.x * t.dir, looks = Math.cos(o.f) * t.dir > 0.1;
        if (forward && looks && gap < 9 && bu < L - 20 && random() < 0.2) p.run = { until: M.frame + 130, x: Math.min(limit + 14, L - 7) * t.dir, z: clamp(p.z * (p.role === 'W' ? 0.7 : 1) + noise(5), -W + 4, W - 4) };
        else if (p.role === 'FB' && bu > -6 && p.w * bv > 0 && Math.abs(bv) > 10 && random() < 0.10 + 0.14 * t.style.wide) p.run = { until: M.frame + 200, x: Math.min(bu + 13, L - 6) * t.dir, z: Math.sign(p.w) * t.dir * (W - 3) };
        else if (p.role === 'CM' && bu > 10 && random() < 0.08) p.run = { until: M.frame + 150, x: Math.min(limit + 4, L - 12) * t.dir, z: clamp(p.z, -14, 14) };
      }
    }
    u += p.spot[0]; v += p.spot[1];
    // The passer is in trouble: come and help him
    if (o && o !== p && o.team === p.team && A.pressure(o) > 0.55 && t.near === p) { const a = angle(o, p); return go(p, o.x + Math.cos(a) * 7, o.z + Math.sin(a) * 7, 0.6, angle(p, ball)); }
    const away = Math.hypot(u - p.x * t.dir, v - p.z * t.dir);
    goLocal(p, u, v, away > 12 ? 1 : away < 1.2 ? 0.2 : 0.5, away < 3 ? angle(p, ball) : null);
  }

  // ---------- The keeper ----------
  function keeper(p, t, dt) {
    const goal = goalOf(t.side), o = M.owner, f = M.flight, s = t.dir, db = dist(ball, goal);
    if (M.held === p) return;
    const vx = ball.vx * -s, inBox = (q, m = 0) => Math.abs(q.x - goal.x) < BOX - m && Math.abs(q.z) < BOXW - m;
    // A ball on its way into the goal
    if (!o && vx > 5 && (!f || f.team !== p.team || !f.to)) {
      const c = crossing(ball, p.x + s * 0.2, 1.7), g = crossing(ball, goal.x, 1.9);
      if (c && g && Math.abs(g.z) < GOAL + 0.7 && g.y < 3.1) {
        const react = 15 - 6 * p.r.keeping + (f?.first || f?.head ? 3 : 0) + (f?.kind === 'finesse' ? 2 : 0) + (f?.hid || 0);
        if (M.frame - (f?.frame ?? M.frame - 99) >= react) {
          const need = Math.max(0, Math.abs(c.z - p.z) - 0.6), when = need / (4.4 + 1.9 * p.r.keeping);
          if (c.t < Math.max(0.2, when + 0.07) && A.free(p)) { const err = noise(0.22 + 0.25 * (1 - p.r.keeping)); if (Math.abs(c.z - p.z) < 3.5) return A.dive(p, { ...c, z: c.z + err }); }
          return go(p, p.x, c.z, 1, s > 0 ? 0 : Math.PI);
        }
        p.wx = p.wz = 0; p.look = angle(p, ball);
        return;
      }
    }
    // A free ball in his box that he gets first, or a cross he can reach
    if (!o && !(f && f.team === p.team && f.to && f.to !== p)) {
      const m = meet(p, 2.5), foe = M.teams[1 - t.side].first, other = foe ? meet(foe, 1.9).t : 9;
      if (inBox(m, 1) && m.t < other - (m.y > 1.2 ? 0.25 : 0.05)) return go(p, m.x, m.z, 1);
    }
    const rush = t.rush > M.frame;
    if (o && o.team !== p.team) {
      const alone = !t.men.some(m => m !== p && active(m) && dist(m, goal) < dist(o, goal) + 0.5 && beside(m, o, goal).d < 4), d = dist(o, goal);
      if (rush || alone && d < 23 && d > 5) {
        // One against one: come out, make the goal small, then wait
        const far = dist(p, ball);
        if (far < 1.6 && inBox(ball) && dist(o, ball) > 0.75 && A.free(p)) { A.dive(p, { z: ball.z, y: 0.2, t: 0.2 }); return; }
        const k = rush ? 0.1 : clamp((far - 3.2) / far, 0.05, 1);
        return go(p, lerp(p.x, ball.x + o.vx * 0.2, k), lerp(p.z, ball.z + o.vz * 0.2, k), far > 4 ? 1 : 0.5, angle(p, ball));
      }
    }
    if (rush && !o) { const m = meet(p, 1.2); return go(p, m.x, m.z, 1); }
    // On the line between the ball and the middle of the goal, further out when the ball is far away
    const out = db > 55 ? 11 : db > 32 ? lerp(4.2, 11, (db - 32) / 23) : clamp(db * 0.16, 0.7, 4.2), a = Math.atan2(ball.z, Math.abs(ball.x - goal.x));
    go(p, goal.x + s * Math.max(0.6, out * Math.cos(a)), clamp(Math.sin(a) * out, -GOAL + 0.5, GOAL - 0.5), db < 30 ? 0.8 : 0.5, angle(p, ball));
  }
  /** The ball is in his hands: who gets it. Used when nobody controls the keeper, or waits too long */
  function distribute(p, t) {
    let best = null, top = 0.45;
    for (const m of t.men) {
      if (m === p || !active(m)) continue;
      const d = dist(p, m), space = Math.min(9, nearest(M.teams[1 - t.side].men, m)[1]);
      if (d > 36 || d < 6) continue;
      const s = space / 9 * 0.8 + (m.x * t.dir + L) / 100 * 0.35 + noise(0.1);
      if (s > top) { top = s; best = m; }
    }
    if (best && random() > t.style.direct * 0.55) A.kick(p, 'bowl', { to: best });
    else A.kick(p, 'punt', { power: 0.7 + random() * 0.3, aim: { x: t.dir, z: noise(0.5) } });
  }

  // ---------- The computer has the ball ----------
  /** The runner starts, the pass comes a moment later. Too late is offside */
  function early(p, m, to, kind) {
    const wait = Math.floor(random() * 26);
    m.run = { until: M.frame + 170, x: to.x, z: to.z, ball: true, soon: M.frame + wait + 22 };
    p.later = { at: M.frame + wait, m, kind }; p.think = M.frame + 40;
  }
  function decide(p, t) {
    const s = t.dir, u = p.x * s, squeeze = A.pressure(p), g = target(p.team), d = dist(p, g), dare = t.style.dare, facing = Math.abs(turn(angle(p, g) - p.f));
    p.think = M.frame + 9 + Math.floor(random() * 10) + (squeeze > 0.5 ? 0 : 5);
    if (M.frame - p.since < 7) return;
    const here = threat(p, p), options = [];
    // Shoot
    if (d < 32 && facing < 1.7) {
      const x = chance(p), long = d > 17 ? 0.05 + 0.09 * dare * p.r.shot : 0.03;
      const kp = M.teams[1 - p.team].men[0], off = dist(kp, g) > 7 && d > 14 && d < 30;
      options.push([x * 4.6 + long - 0.10, () => {
        const z = random() < 0.72 ? 0 : 1, wide = Math.abs(p.z) > 6, kind = off && random() < 0.6 ? 'chip' : ball.y < 0.5 && wide && d < 24 && random() < 0.35 + 0.3 * dare ? 'finesse' : random() < 0.24 ? 'low' : 'shot';
        const corner = (z ? Math.sign(p.z || noise(1)) : -Math.sign(kp.z - p.z * 0.1 || p.z || 1)) * (GOAL - 0.7);
        A.kick(p, kind, { aim: { x: g.x - p.x, z: corner - p.z }, power: clamp(0.46 + d / 75 + noise(0.18), 0.35, 0.98) });
      }]);
    }
    // Pass
    for (const m of t.men) {
      if (m === p || !active(m) || m.st === 'down') continue;
      const far = dist(p, m);
      if (far < 4 || far > 46) continue;
      const lost = m.x * s > M.line(p.team) + 0.8 + random() * 3.2,     // half a metre is hard to see from there
         space = Math.min(8, nearest(M.teams[1 - t.side].men, m)[1]), back = m.role === 'GK';
      if (lost) continue;
      const q = { x: m.x + m.vx * 0.5, z: m.z + m.vz * 0.5 }, safe = lane(p, q), gain = threat(p, q) - here;
      const v = safe ** 1.6 * (0.24 + gain * 3 + space * 0.02) - 0.1 + squeeze * 0.2 * safe - (back ? 0.25 : 0) - (far > 28 ? 0.08 : 0) - Math.abs(turn(angle(p, m) - p.f)) * 0.02 - (p.from1 === m ? 0.05 : 0);
      options.push([v, () => { A.kick(p, 'pass', { to: m }); if (gain > -0.02 && random() < 0.3 && u > -20) p.run = { until: M.frame + 180, give: true }; }]);
      // Into the space behind them
      const mu = m.x * s, line = M.line(p.team);
      if (!back && mu > line - 9 && mu < line + 1.6 && line < L - 12 && far < 38) {
        const to = { x: Math.min(line + 9, L - 9) * s, z: m.z + m.vz * 0.6 + (0 - m.z) * 0.12 }, k = lane(p, to, 13), keep = M.teams[1 - p.team].men[0], race = dist(m, to) - dist(keep, to) * 0.9;
        const gainT = threat(p, to) - here;
        options.push([k * (0.34 + gainT * 3 + (m.run ? 0.18 : 0)) - 0.05 - Math.max(0, race) * 0.03, () => early(p, m, to, k > 0.45 || random() < 0.4 ? 'through' : 'lofted')]);
        if (far > 16) options.push([0.02 + t.style.direct * 0.14 + gainT * 0.8 - Math.max(0, race) * 0.035 - (squeeze > 0.6 ? 0.1 : 0), () => early(p, m, to, 'lofted')]);
      }
      // To the other side
      if (far > 27 && Math.abs(m.z - p.z) > 26 && space > 6) options.push([0.12 + gain * 1.5 + t.style.direct * 0.08, () => A.kick(p, 'cross', { to: m })]);
    }
    // Cross
    if (u > L - 24 && Math.abs(p.z) > 11) {
      const inside = t.men.filter(m => m !== p && active(m) && m.x * s > L - 19 && Math.abs(m.z) < 12).length;
      if (inside) options.push([0.05 + inside * 0.09 + 0.12 * t.style.wide + (u > L - 12 ? 0.12 : 0), () => A.kick(p, random() < 0.3 ? 'lowcross' : random() < 0.2 ? 'highcross' : 'cross')]);
    }
    // Run with it: how much room is there, straight on and to both sides
    let dir = angle(p, g), room = 0;
    for (const a of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
      const b = angle(p, g) + a, q = { x: p.x + Math.cos(b) * 8, z: p.z + Math.sin(b) * 8 };
      if (Math.abs(q.z) > W - 1 || Math.abs(q.x) > L - 2) continue;
      let r = 8; for (const f of M.teams[1 - p.team].men) if (active(f)) { const e = beside(f, p, q); if (e.k > 0) r = Math.min(r, e.d + e.k * 5); }
      r -= Math.abs(a) * 1.3;
      if (r > room) { room = r; dir = b; }
    }
    options.push([0.12 + room * 0.046 + (u > -5 ? 0.07 : 0) + dare * 0.03 - squeeze * 0.16, () => { p.dir = dir; p.quick = room > 4.5; }]);
    // A trick when somebody is right in front of him
    const [o, od] = nearest(M.teams[1 - t.side].men.filter(f => f.role !== 'GK'), p);
    if (o && od < 2.6 && od > 0.9 && u > -12 && p.stars > 1 && Math.cos(turn(angle(p, o) - p.f)) > 0.45 && p.rest < M.frame) options.push([0.06 + 0.055 * p.stars * (0.35 + dare) + noise(0.08), () => {
      const names = ['stepover', 'feint', 'roll', 'fake', 'heel', 'roulette', 'elastico', 'spin'].filter((_, i) => p.stars >= [2, 2, 1, 1, 3, 3, 4, 5][i]), side = Math.sign(turn(angle(p, o) - p.f)) > 0 ? -1 : 1;
      const name = names[Math.floor(random() * names.length)];
      A.trick(p, name === 'elastico' ? 'roll' : name, side);
      if (name === 'elastico') p.next = ['elastico', side];
    }]);
    // Danger near the own goal: away with it
    if (u < -L + 20 && squeeze > 0.45) options.push([0.12 + squeeze * 0.2, () => A.kick(p, 'clear', { power: 0.6 })]);
    let best = null, top = -1;
    for (const [v, fn] of options) { const x = v + noise(0.05); if (x > top) { top = x; best = fn; } }
    best?.();
  }
  function carry(p, t) {
    if (p.next && p.st === 'trick' && p.t === 7) { A.trick(p, ...p.next); p.next = null; }
    if (p.later && M.frame >= p.later.at) { const { m, kind } = p.later; p.later = null; if (A.free(p) && active(m)) A.kick(p, kind, { to: m }); }
    if (M.frame >= (p.think || 0) && A.free(p) && ball.y < 1) { p.later = null; decide(p, t); }
    if (!A.free(p)) return;
    const dir = p.dir ?? angle(p, target(p.team)), v = p.quick ? A.topSpeed(p, true) : SPEED.jog * 0.95;
    p.wx = Math.cos(dir) * v; p.wz = Math.sin(dir) * v; p.look = null; p.close = !p.quick && A.pressure(p) > 0.5;
    // Never over the line on his own
    const e = 1.2;
    if (Math.abs(p.z + p.wz * 0.5) > W - e) { p.wz = -Math.sign(p.z) * 1.5; }
    if (p.x * t.dir + p.wx * t.dir * 0.5 > L - e) { p.wx = -t.dir * 1; p.wz = -Math.sign(p.z || 1) * 4; }
  }
  /** Is a high ball about to pass him? Then he goes up for it */
  function air(p, t) {
    if (M.owner || M.set || !A.free(p) || p.role === 'GK' || ball.y < 1.2) return false;
    const s = path[1], d = dist(p, s);
    if (d > 1 || s.y > 2.7 || s.y < 1.6 || p.jump > M.frame) return false;
    // With time and room he lets it drop and takes it down
    if (M.flight?.to === p && A.pressure(p) < 0.35 && L - Math.abs(p.x) > 18) return false;
    p.jump = M.frame + 40;
    const u = p.x * t.dir, near = L - u < 17 && Math.abs(p.z) < 14;
    A.kick(p, near ? 'head' : u < -L + 24 ? 'head' : 'headpass', { first: true, aim: near ? null : { x: t.dir, z: noise(0.6) } });
    return true;
  }

  // ---------- One step ----------
  function think(dt, busy) {
    if (!M.owner && !M.held) { if (M.frame % 3 === 0 || M.fresh) { predict(); M.fresh = false; } }
    const o = M.owner || M.held;
    for (const t of M.teams) {
      t.has = o ? o.team === t.side : M.flight ? M.flight.team === t.side : M.last?.team === t.side;
      shape(t);
      // First and second to the ball
      let a = null, b = null, x = 1e9, y = 1e9;
      const own = goalOf(t.side);
      for (const p of t.men) {
        p.eta = 99;
        if (p.role === 'GK' || !active(p) || p.st === 'down') continue;
        let e;
        if (o) { e = dist(p, o) + (o.team !== t.side && dist(p, own) > dist(o, own) + 1 ? 3.5 : 0) - (p === t.first ? 1.2 : 0); } else { const m = meet(p, 1.1); e = m.t + dist(p, m) * 0.02 - (M.flight?.to === p ? 0.35 : 0) - (p.chase > M.frame ? 0.4 : 0); }
        p.eta = e;
        if (e < x) { b = a; y = x; a = p; x = e; } else if (e < y) { b = p; y = e; }
      }
      // The person's own man counts as the first one only when he is really there
      if (t.me && a === t.me && o && o.team !== t.side && t.stick.on && !(t.press > M.frame)) { t.first = a; t.second = b; } else { t.first = a; t.second = b; }
      t.near = null;
      if (M.owner && M.owner.team === t.side) { let low = 1e9; for (const p of t.men) if (p !== M.owner && active(p) && p.role !== 'GK') { const d = dist(p, M.owner); if (d < low) { low = d; t.near = p; } } }
      if (!t.has && M.frame % 14 === t.side * 7) assign(t);
      const bu = ball.x * t.dir;
      t.box = null;
      if (t.has && bu > L - 27 && Math.abs(ball.z) > 9 && M.ph === 'play') t.box = t.men.filter(p => p !== M.owner && active(p) && ['ST', 'W', 'AM', 'CM'].includes(p.role) && !(p.run && p.run.give)).sort((p, q) => q.x * t.dir - p.x * t.dir).slice(0, 4);
    }
    for (const t of M.teams) for (const p of t.men) {
      if (!active(p) || busy(p)) continue;
      if (p.role === 'GK' && M.owner !== p) { keeper(p, t, dt); continue; }
      if (M.owner === p) { carry(p, t); continue; }
      if (M.practice && t.cpu && !t.has) { hold(p, t); continue; }
      if (!M.owner && !M.held) {
        if (air(p, t)) continue;
        const mine = M.flight?.to === p, m = meet(p, 1.2);
        if (mine || p === t.first && !(M.flight?.team === t.side && M.flight.to && M.flight.to.st !== 'down' && !M.flight.shot)) {
          if (!(M.isOff(p) && M.flight?.team === t.side)) { go(p, m.x, m.z, dist(p, m) > 1.2 ? 1 : 0.5); if (dist(p, m) < 0.5) p.look = angle(p, ball); continue; }
        }
      }
      if (t.has) support(p, t); else defend(p, t);
    }
  }
  return { think, meet, distribute, chance, lane, go, goLocal, nearest, predict, path, home, crossing };
}
