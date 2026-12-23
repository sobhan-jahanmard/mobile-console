// What a player can do: run, dribble, kick, trick, tackle, dive. People (gestures, sim.js) and the computer (brain.js) call the same
// functions, so nobody can do more than the other. M is the match (createSim).
import { crossing, PITCH, R, reach, rollSpeed, rollTime, roll } from './ball.js';
import { angle, beside, clamp, dist, lerp, turn } from './maths.js';
import { GROW, GROWS, KICK, LEN, SIMPLER, SKILL, SKILL_REST, SPEED, STAMINA, TACKLE } from './tune.js';

const { L, W, GOAL, BAR } = PITCH;

export function createActions(M) {
  const { ball, noise, random } = M;
  const start = (p, st, mv = st, side = 1) => { p.st = st; p.mv = mv; p.t = 0; p.side = side; };
  const free = p => p.st === 'run';
  const mates = p => M.teams[p.team].men, foes = p => M.teams[1 - p.team].men;
  const speedOf = p => Math.hypot(p.vx, p.vz);
  const pressure = p => { let d = 9; for (const o of foes(p)) if (o.st !== 'off') d = Math.min(d, dist(o, p)); return clamp(1 - (d - 0.8) / 2.4, 0, 1); };

  // ---------- Running ----------
  const topSpeed = (p, sprint) => {
    const tired = 0.84 + 0.16 * Math.min(1, p.stam / 0.35), burst = p.fast > M.frame ? p.burst : 1, ball = M.owner === p ? SPEED.ball + 0.05 * p.r.dribble : 1;
    return (sprint ? SPEED.top[0] + SPEED.top[1] * p.r.pace : SPEED.jog) * tired * ball * burst;
  };
  /** Moves a player towards the speed he wants (p.wx, p.wz). Turning at full speed takes time, braking is quicker than starting */
  function run(p, dt) {
    const v = speedOf(p), dx = p.wx - p.vx, dz = p.wz - p.vz, d = Math.hypot(dx, dz);
    if (d > 1e-4) {
      const along = v > 0.5 ? (dx * p.vx + dz * p.vz) / (v * d) : 1, fresh = 0.75 + 0.25 * Math.min(1, p.stam / 0.35);
      const go = (SPEED.accel[0] + SPEED.accel[1] * p.r.accel) * (1 - 0.42 * v / 9) * fresh, side = 12.5;
      const a = along < 0 ? lerp(side, SPEED.brake, -along) : lerp(side, go, along), k = Math.min(1, a * dt / d);
      p.vx += dx * k; p.vz += dz * k;
    }
    p.x = clamp(p.x + p.vx * dt, -L - 2.8, L + 2.8); p.z = clamp(p.z + p.vz * dt, -W - 2.5, W + 2.5);
    const now = speedOf(p), want = p.look ?? (now > 0.5 ? Math.atan2(p.vz, p.vx) : p.f), rate = (now > 5 ? 9 : SPEED.turn) * dt;
    p.f = turn(p.f + clamp(turn(want - p.f), -rate, rate));
    const cost = now > 6.2 ? STAMINA.sprint * (1.35 - 0.7 * p.r.stamina) : now > 3.4 ? STAMINA.jog : -STAMINA.rest * (0.6 + 0.6 * p.r.stamina);
    p.stam = clamp(p.stam - cost * dt, 0.02, p.most);
    if (cost > 0) p.most = Math.max(0.55, p.most - cost * dt * 0.12);     // what a match takes does not come back
  }

  // ---------- The ball at the feet ----------
  // The ball rolls by itself; a touch pushes it to where the player will be. Longer steps, longer touches: at speed it is easier to take.
  function take(p) {
    const before = M.owner;
    if (before === p) return;
    M.owner = p; M.held = null;
    p.touch = 0; p.since = M.frame;
    p.keepTo = 0;
    M.won(p, before);
  }
  function lose() { if (M.owner) { M.owner = null; } }
  function dribble(p, dt) {
    const dir = Math.hypot(p.wx, p.wz) > 0.4 ? Math.atan2(p.wz, p.wx) : p.look ?? p.f, v = speedOf(p), d = Math.hypot(ball.x - p.x, ball.z - p.z);
    const off = Math.abs(turn(dir - Math.atan2(ball.vz, ball.vx))) > 0.45 && Math.hypot(ball.vx, ball.vz) > 1;
    p.touch -= 1;
    if (ball.y > 0.7 || d > 1.35) {
      if (d > 2.6 || ball.y > 1.6) lose();
      return;
    }
    if (p.touch > 0 && !(off && p.touch < p.gap - 6)) return;
    if (v < 0.4 && Math.hypot(p.wx, p.wz) < 0.4) {
      const x = p.x + Math.cos(p.f) * 0.5, z = p.z + Math.sin(p.f) * 0.5;
      ball.vx = (x - ball.x) * 6; ball.vz = (z - ball.z) * 6; p.touch = p.gap = 4; M.touched(p);
      return;
    }
    const quick = clamp((v - 5) / 3, 0, 1), skill = p.r.dribble;
    const T = p.close ? 0.15 : lerp(0.27, 0.52, quick) - 0.09 * skill, push = p.close ? 0.36 : lerp(0.5, 0.95, quick) - 0.15 * skill;
    // Where he will be when the ball gets there
    const nx = lerp(p.vx, p.wx, 0.55), nz = lerp(p.vz, p.wz, 0.55), slip = (p.close ? 0.02 : 0.05 + 0.07 * quick) * (1.35 - skill) * (1 + pressure(p));
    const x = p.x + nx * T + Math.cos(dir) * push + noise(slip), z = p.z + nz * T + Math.sin(dir) * push + noise(slip);
    const far = Math.hypot(x - ball.x, z - ball.z) || 1e-3, s = far / T, v0 = s + roll(s) * T / 2;
    ball.vx = (x - ball.x) / far * v0; ball.vz = (z - ball.z) / far * v0; ball.vy = 0; ball.wx = ball.wy = ball.wz = 0;
    p.touch = p.gap = Math.round(T * 60);
    M.touched(p);
  }
  /** His last touch was long: he goes after the ball, however he holds the stick */
  function follow(p) {
    const d = dist(p, ball);
    if (d < 0.95 || !free(p)) return;
    const a = angle(p, ball), v = Math.max(Math.hypot(p.wx, p.wz), Math.min(topSpeed(p, true), Math.hypot(ball.vx, ball.vz) + 1.2)), k = clamp((d - 0.95) / 0.7, 0, 1);
    p.wx = lerp(p.wx, Math.cos(a) * v, k); p.wz = lerp(p.wz, Math.sin(a) * v, k);
  }
  /** While he swings: the ball stays where the foot will meet it */
  function settle(p) {
    if (ball.y > 0.5) return;
    const x = p.x + Math.cos(p.f) * 0.62 + p.vx * 0.05, z = p.z + Math.sin(p.f) * 0.62 + p.vz * 0.05;
    ball.vx = p.vx + (x - ball.x) * 9; ball.vz = p.vz + (z - ball.z) * 9; ball.vy = 0;
  }
  function knockOn(p) {
    if (M.owner !== p || !free(p) || Math.hypot(ball.x - p.x, ball.z - p.z) > 1.5) return false;
    const dir = Math.hypot(p.wx, p.wz) > 0.4 ? Math.atan2(p.wz, p.wx) : p.f, v = Math.max(9.5, speedOf(p) + 4.6);
    ball.vx = Math.cos(dir) * v; ball.vz = Math.sin(dir) * v; ball.vy = 0.8;
    p.fast = M.frame + 70; p.burst = 1.06; p.cool = M.frame + 14; p.chase = M.frame + 100;
    lose(); M.touched(p); M.emit('touch', { power: 0.7 });
    return true;
  }

  // ---------- Kicks ----------
  // aim: the way the stick points {x, z} or null. power: 0 to 1, or null for a tap: the game chooses it from the distance
  function kick(p, kind, { aim = null, power = null, first = false, to = null, live = false } = {}) {
    if (!free(p) && p.st !== 'hold' && p.st !== 'aim' || M.set && M.set.p !== p) return false;
    const K = KICK[kind];
    start(p, 'kick', K.mv);
    p.kick = { kind, hit: K.hit, len: K.len, aim, power, first, to, live };
    p.look = null;
    return true;
  }
  /** Another tap while the leg swings: another kick with the same leg */
  function change(p, kind) {
    const k = p.kick;
    if (p.st !== 'kick' || !k || p.t >= k.hit || k.kind === kind) return false;
    k.kind = kind; k.len = KICK[kind].len; p.mv = KICK[kind].mv;
    k.hit = KICK[kind].more ? Math.max(k.hit, p.t + KICK[kind].more) : Math.max(p.t + 4, KICK[kind].hit);
    if (k.hit + 10 > k.len) k.len = k.hit + 18;
    return true;
  }
  const open = m => m.st !== 'off' && m.st !== 'down';
  /** The team mate this kick is for. want: how far the ball should go, or 0 */
  function pick(p, dir, { want = 0, max = 60, air = false, wide = 1.15 } = {}) {
    let best = null, low = 1e9;
    for (const m of mates(p)) {
      if (m === p || !open(m)) continue;
      const d = dist(p, m), a = Math.abs(turn(angle(p, m) - dir));
      if (d < 2.5 || d > max || a > wide) continue;
      let s = (a / 0.42) ** 2 + (want ? Math.abs(d - want) / 7 : Math.abs(d - 15) / 28) + (m.role === 'GK' ? 1.2 : 0);
      if (!air) for (const o of foes(p)) { const b = beside(o, p, m); if (b.k > 0.08 && b.k < 0.97 && b.d < 1 + b.k * d * 0.05) s += 0.8; }
      if (M.offside(m)) s += 1.6;
      if (m.run && m.run.give) s -= 0.7;
      if (s < low) { low = s; best = m; }
    }
    return best;
  }
  const off = (p, dir) => Math.abs(turn(dir - p.f));
  function send(p, kind, v, w, extra) {
    ball.vx = v.vx; ball.vy = v.vy || 0; ball.vz = v.vz; ball.wx = w?.[0] || 0; ball.wy = w?.[1] || 0; ball.wz = w?.[2] || 0;
    if (ball.vy > 0.5) ball.y = Math.max(ball.y, R + 0.01);
    lose();
    p.cool = M.frame + (extra.shot ? 26 : 18);
    M.kicked(p, { kind, ...extra });
  }
  function ground(p, kind, to, v0, bad, extra) {
    const a = angle(ball, to) + noise(bad);
    send(p, kind, { vx: Math.cos(a) * v0, vz: Math.sin(a) * v0, vy: v0 > 15 ? 0.6 : 0 }, null, { ...extra, x: to.x, z: to.z });
  }
  function lob(p, kind, to, T, bad, w, extra) {
    const d = dist(ball, to), t = { x: to.x + noise(bad * d), y: to.y ?? R, z: to.z + noise(bad * d) };
    send(p, kind, reach(ball, t, T, w || undefined), w, { ...extra, x: to.x, z: to.z, T });
  }
  const inPitch = (o, m = 1.5) => ({ ...o, x: clamp(o.x, -L + m, L - m), z: clamp(o.z, -W + m, W - m) });

  function pass(p, k, dir) {
    const want = k.power === null ? 0 : lerp(6, 46, k.power), m = k.to || pick(p, dir, { want });
    const bad = (0.011 + 0.065 * (1 - p.r.pass)) * (1 + 0.6 * off(p, dir) + 0.7 * pressure(p) + (k.first ? 0.6 : 0));
    if (!m) {
      const d = want || 14, to = inPitch({ x: p.x + Math.cos(dir) * d, z: p.z + Math.sin(dir) * d }, -3);
      return ground(p, 'pass', to, rollSpeed(dist(ball, to), 3), bad, { to: null });
    }
    let d = dist(ball, m), v0 = rollSpeed(d, clamp(5.5 + d * 0.12, 6, 9)), T = rollTime(d, v0);
    const lead = clamp(T, 0, 1.6) * 0.8, to = inPitch({ x: m.x + m.vx * lead, z: m.z + m.vz * lead }, 0.6);
    d = dist(ball, to); v0 = rollSpeed(d, clamp(5.5 + d * 0.12, 6, 9));
    // His own power: harder or softer than right, but still a pass
    if (k.power !== null) v0 = clamp(lerp(9, 27, k.power), rollSpeed(d, 2.2), rollSpeed(d, 19));
    ground(p, 'pass', to, v0, bad, { to: m });
  }
  function through(p, k, dir, high) {
    const s = M.teams[p.team].dir, want = k.power === null ? 0 : lerp(8, 42, k.power), m = k.to || pick(p, dir, { want, max: 50, air: high, wide: 1.3 });
    const bad = (0.012 + 0.055 * (1 - p.r.pass)) * (1 + 0.5 * off(p, dir) + 0.7 * pressure(p) + (k.first ? 0.6 : 0));
    if (!m) return ground(p, 'through', inPitch({ x: p.x + Math.cos(dir) * 20, z: p.z + Math.sin(dir) * 20 }), rollSpeed(20, 3), bad, { to: null });
    // Into the space he runs to: mostly at the goal, a little where the stick points
    const rx = s * 0.85 + Math.cos(dir) * 0.45, rz = Math.sin(dir) * 0.45 + clamp((0 - m.z) / 60, -0.25, 0.25), l = Math.hypot(rx, rz) || 1, room = Math.max(3, (L - 5) - m.x * s);
    const d0 = dist(p, m), v = 7.4 + p.r.pace, T0 = clamp(d0 / 15, 0.5, 1.5) + 0.35, far = Math.min(room, Math.max(5, v * T0 * 0.85) + (k.power === null ? 0 : (k.power - 0.4) * 8));
    const to = inPitch({ x: m.x + rx / l * far, z: m.z + rz / l * far }, 2), d = dist(ball, to);
    m.run = { until: M.frame + 170, x: to.x, z: to.z, ball: true };
    if (high) return lob(p, 'lofted', { ...to, y: R }, clamp(d / 17 + 0.35, 0.8, 2), bad * 0.8, [0, 0, 0], { to: m });
    ground(p, 'through', to, rollSpeed(d, 4), bad, { to: m });
  }
  function cross(p, k, dir, kind) {
    const s = M.teams[p.team].dir, u = p.x * s, wide = u > L - 34 && (Math.abs(p.z) > 8 || M.wasSet === 'corner' || M.wasSet === 'free');
    const bad = (0.014 + 0.05 * (1 - p.r.pass)) * (1 + 0.4 * pressure(p) + (k.first ? 0.5 : 0)), bend = M.wasSet ? M.bend * 45 : 0;
    if (wide) {
      // Where in front of goal: the power says how far across, a tap finds the best placed man
      const side = -Math.sign(p.z || 1), box = mates(p).filter(m => m !== p && open(m) && m.role !== 'GK' && m.x * s > L - 21 && Math.abs(m.z) < 14);
      let m = k.to, at;
      if (k.power !== null) { at = { x: s * (L - lerp(6, 10, k.power)), z: lerp(-side * 5, side * 9, k.power) }; m = box.sort((a, b) => dist(a, at) - dist(b, at))[0] || null; }
      else {
        const push = Math.hypot(M.teams[p.team].stick.x, M.teams[p.team].stick.z) > 0.35 && k.live ? M.teams[p.team].stick.z * 6 : 0;
        m ||= box.map(m => [m, Math.min(4, ...foes(p).filter(o => o.role !== 'GK').map(o => dist(o, m))) + m.r.heading * 2 - Math.abs(m.z - push) * 0.12]).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
        at = m ? { x: clamp((m.x + m.vx * 0.6) * s, L - 13, L - 5) * s, z: clamp(m.z + m.vz * 0.5, -10, 10) } : { x: s * (L - 9), z: side * 2 };
      }
      if (m) m.run = { until: M.frame + 130, x: at.x, z: at.z, ball: true };
      const d = dist(ball, at), w = [0, bend || -side * s * 16, 0];
      if (kind === 'lowcross') return ground(p, kind, at, Math.max(16, rollSpeed(d, 11)), bad, { to: m, cross: true });
      return lob(p, kind, { ...at, y: kind === 'highcross' ? 2.2 : 1.85 }, kind === 'highcross' ? d / 17 + 0.95 : d / 19 + 0.42, bad * 0.85, w, { to: m, cross: true });
    }
    const want = k.power === null ? 0 : lerp(14, 60, k.power), m = k.to || pick(p, dir, { want: want || 30, max: 66, air: true, wide: 1.2 });
    const to = m ? { x: m.x + m.vx * 1.1, z: m.z + m.vz * 1.1 } : { x: p.x + Math.cos(dir) * (want || 32), z: p.z + Math.sin(dir) * (want || 32) }, at = inPitch(to, 2), d = dist(ball, at);
    if (kind === 'lowcross') return ground(p, 'cross', at, rollSpeed(d, 9), bad, { to: m });
    if (m) m.run = { until: M.frame + 200, x: at.x, z: at.z, ball: true };
    lob(p, k.kind === 'punt' ? 'punt' : 'cross', { ...at, y: 0.6 }, (kind === 'highcross' ? d / 15 + 0.9 : d / 19 + 0.55), bad * 0.8, [0, bend, 0], { to: m });
  }
  /** Where a shot goes: the line of the stick up to the goal, but never past the corner. Without the stick: the corner far from the keeper */
  function corner(p, aim) {
    const s = M.teams[p.team].dir, most = GOAL - 0.5, keeper = M.teams[1 - p.team].men[0];
    if (aim && aim.x * s > 0.05) return clamp(p.z + aim.z / Math.abs(aim.x) * (L - p.x * s), -most, most);
    if (aim && Math.abs(aim.z) > 0.3) return Math.sign(aim.z) * most;
    return Math.sign(-(keeper.z - p.z * 0.12) || -p.z || 1) * most;
  }
  function shoot(p, k, kind) {
    const s = M.teams[p.team].dir, u = p.x * s, d = Math.hypot(L - u, ball.z), dead = M.wasSet, air = ball.y > 0.7;
    if (d > 46) return clear(p, k);
    const P = k.power ?? clamp(0.42 + d / 70, 0.48, 0.78), rating = air && ball.y > 1.35 ? p.r.heading : p.r.shot;
    const hard = dead ? 1 : 1 + 0.45 * off(p, angle(p, { x: s * L, z: 0 })) + 0.045 * speedOf(p) + 0.65 * pressure(p) + (k.first ? 0.45 : 0) + (P > 0.86 ? 0.5 : 0);
    let z = corner(p, k.aim), y = P < 0.86 ? 0.35 + P * 1.35 : 1.6 + (P - 0.86) * 15, speed = 18 + 13.5 * P * (0.72 + 0.28 * rating), bad = 0.03 + 0.09 * (1 - rating), w = [0, 0, 0];
    if (kind === 'low') { y = 0.25; speed += 1; }
    if (kind === 'finesse') { y = 1.1 + P * 0.75; speed = 17.5 + 6.5 * P; bad *= 0.72; const c = Math.sign(z - ball.z * 0.4 || 1); w = [0, -c * s * 62, 0]; z *= 0.97; }
    if (kind === 'chip') { const T = 0.85 + d * 0.021; return lob(p, 'chip', { x: s * L, y: 1.1, z: z * 0.75 }, T, bad * 0.8, [0, 0, s * 25], { shot: true, chip: true }); }
    if (kind === 'head') { speed = 10.5 + 7 * p.r.heading; y = 0.6 + random() * 1.3; bad *= 1.25; }
    if (dead && M.wasSet === 'free') { w = [0, (M.bend || -Math.sign(z || 1) * s * 0.7) * 55, 0]; y = Math.max(y, 1.5); speed = Math.min(speed, 25.5); }
    const to = { x: s * L, y: Math.max(0.15, y + noise(bad * hard * d * 0.55)), z: z + noise(bad * hard * d * 1.25) };
    // Low: it never leaves the grass by more than a hand
    if (kind === 'low') { const a = angle(ball, to), v0 = speed + 2; return send(p, kind, { vx: Math.cos(a) * v0, vz: Math.sin(a) * v0, vy: 1.6 + random() * 0.8 }, null, { shot: true, x: to.x, z: to.z, power: P }); }
    send(p, kind, reach(ball, to, d / speed * 1.04, w), w, { shot: true, x: to.x, z: to.z, power: P });
  }
  function clear(p, k) {
    const s = M.teams[p.team].dir, a = k.aim && Math.hypot(k.aim.x, k.aim.z) > 0.3 ? Math.atan2(k.aim.z, k.aim.x) : Math.atan2(Math.sign(p.z || 1) * 0.55, s);
    const d = lerp(26, 46, k.power ?? 0.5), to = inPitch({ x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d }, -2);
    lob(p, 'clear', { ...to, y: R }, d / 20 + 0.6, 0.05, [0, 0, 0], { to: null });
  }
  function throwing(p, k, dir, kind) {
    const far = kind === 'throwin' ? (k.long ? 24 : 15) : 38, m = k.to || pick(p, dir, { want: k.power === null ? 0 : lerp(5, far, k.power), max: far, air: true, wide: 1.6 }) || pick(p, dir, { max: 40, air: true, wide: 3.2 });
    ball.y = kind === 'throwin' ? 2 : 1.5;
    if (!m) return lob(p, kind, { x: p.x + Math.cos(dir) * 9, z: p.z + Math.sin(dir) * 9, y: 0.5 }, 0.75, 0.02, null, { to: null });
    const T = clamp(dist(p, m) / 14 + 0.25, 0.4, 2), lead = k.space ? 6 : 0, s = M.teams[p.team].dir;
    const to = inPitch({ x: m.x + m.vx * T * 0.8 + s * lead, z: m.z + m.vz * T * 0.8 }, 0.5);
    if (kind === 'bowl' && dist(p, m) < 22 && !k.space) { ball.y = R; return ground(p, 'bowl', to, rollSpeed(dist(ball, to), 6), 0.02, { to: m }); }
    lob(p, kind, { ...to, y: dist(p, m) > 9 ? 0.5 : 0.9 }, T, 0.012, null, { to: m });
  }

  /** The foot (or the head) meets the ball */
  function strike(p) {
    const k = p.kick, t = M.teams[p.team], d = Math.hypot(ball.x - p.x, ball.z - p.z), hands = M.held === p;
    if (k.live && Math.hypot(t.stick.x, t.stick.z) > 0.35) k.aim = { x: t.stick.x, z: t.stick.z };
    if (!hands && !M.set && (d > (k.first ? 1.5 : 1.9) || (M.owner && M.owner !== p))) { M.emit('miss'); return; }
    if (M.set) { M.wasSet = M.set.kind; M.bend = M.set.bend || 0; } else M.wasSet = '';
    if (hands) M.held = null;
    const dir = k.aim && Math.hypot(k.aim.x, k.aim.z) > 0.2 ? Math.atan2(k.aim.z, k.aim.x) : k.to ? angle(p, k.to) : p.f, kind = k.kind;
    if (ball.y > 1.35 && !hands && kind !== 'throwin') { k.kind = kind === 'pass' || kind === 'through' ? 'headpass' : 'head'; }
    if (k.kind === 'head' || k.kind === 'headpass') {
      const near = L - p.x * t.dir < 24 && k.kind === 'head';
      if (near) shoot(p, k, 'head');
      else {
        const m = k.kind === 'headpass' ? pick(p, dir, { max: 18, air: true }) : null, to = m ? { x: m.x + m.vx * 0.5, z: m.z + m.vz * 0.5 } : { x: p.x + Math.cos(k.aim ? dir : t.dir > 0 ? 0 : Math.PI) * 15, z: p.z + Math.sin(dir) * 9 };
        lob(p, 'headpass', { ...to, y: 0.5 }, clamp(dist(p, to) / 12, 0.45, 1.1), 0.05, null, { to: m });
      }
    } else if (kind === 'pass') pass(p, k, dir);
    else if (kind === 'through' || kind === 'lofted') through(p, k, dir, kind === 'lofted');
    else if (kind === 'cross' || kind === 'highcross' || kind === 'lowcross') cross(p, k, dir, kind);
    else if (kind === 'clear') clear(p, k);
    else if (kind === 'punt') { k.power ??= 0.75; cross(p, k, dir, 'highcross'); }
    else if (kind === 'poke') ground(p, 'pass', { x: p.x + Math.cos(dir) * 8, z: p.z + Math.sin(dir) * 8 }, 9, 0.1, { to: null });
    else if (kind === 'throwin' || kind === 'bowl') throwing(p, k, dir, kind);
    else shoot(p, k, kind);
    M.wasSet = '';
  }

  // ---------- Skills ----------
  /** side: 1 the ball goes to his left, -1 to his right */
  function trick(p, name, side = 1) {
    if (p.st === 'trick' && p.t < GROW && GROWS[p.mv]?.includes(name)) {
      while (SKILL[name].stars > p.stars && SIMPLER[name] !== p.mv && SIMPLER[name]) name = SIMPLER[name];
      if (SKILL[name].stars > p.stars || !GROWS[p.mv]?.includes(name)) return false;
      p.mv = name; if (name !== 'elastico' && name !== 'rainbow') p.side = side;
      M.emit('skill', { kind: name });
      return true;
    }
    if (M.owner !== p || !free(p) || p.rest > M.frame || ball.y > 0.6) return false;
    while (SKILL[name].stars > p.stars) name = SIMPLER[name] || 'roll';
    const S = SKILL[name];
    start(p, 'trick', name, side);
    p.from = { f: p.f, v: Math.min(speedOf(p), 6.4), sold: false }; p.look = null;
    p.stam = Math.max(0.02, p.stam - S.cost);
    // The same trick again soon: nobody believes it any more
    p.tricks = p.tricks.filter(x => M.frame - x[1] < 600); p.again = p.tricks.filter(x => x[0] === name).length; p.tricks.push([name, M.frame]);
    M.emit('skill', { kind: name });
    return true;
  }
  function doTrick(p, dt) {
    const S = SKILL[p.mv], quick = 1 + 0.18 * (p.r.dribble - 0.7) + 0.03 * (p.stars - 3), len = Math.round(S.len / quick), k = clamp(p.t / len, 0, 1), part = clamp((k - 0.3) / 0.7, 0, 1);
    const back = p.mv === 'dragback', h = p.from.f + (S.turn || 0) * (back ? 0 : p.side * part), v = back ? p.from.v * 0.6 * (1 - 2.2 * k) - k * 1.2 : Math.max(1.6, p.from.v * (0.8 + 0.2 * k));
    p.vx = Math.cos(h) * v; p.vz = Math.sin(h) * v;
    if (S.slide) { p.vx += -Math.sin(h) * p.side * S.slide / (len / 60); p.vz += Math.cos(h) * p.side * S.slide / (len / 60); }
    p.x = clamp(p.x + p.vx * dt, -L - 1, L + 1); p.z = clamp(p.z + p.vz * dt, -W - 1, W + 1);
    p.f = turn(back ? p.from.f + Math.PI * part * p.side : h);
    if (S.over && p.t === 12) {
      const go = p.from.v + 2.6;
      Object.assign(ball, { vx: Math.cos(h) * go, vz: Math.sin(h) * go, vy: 5.6, y: 0.35, wx: 0, wy: 0, wz: 0 });
      lose(); p.cool = M.frame + 34; p.chase = M.frame + 110; M.touched(p); M.emit('touch', { power: 0.6 });
    } else if (M.owner === p) {
      // The ball follows its path beside him
      let i = 0; while (i < S.ball.length - 2 && S.ball[i + 1][0] <= p.t * quick) i++;
      const [a, b] = [S.ball[i], S.ball[i + 1]], q = clamp((p.t * quick - a[0]) / (b[0] - a[0]), 0, 1), fwd = lerp(a[1], b[1], q), out = lerp(a[2], b[2], q) * p.side, e = back ? p.from.f : h;
      const x = p.x + Math.cos(e) * fwd - Math.sin(e) * out, z = p.z + Math.sin(e) * fwd + Math.cos(e) * out;
      ball.vx = p.vx + (x - ball.x) * 14; ball.vz = p.vz + (z - ball.z) * 14; ball.vy = 0; ball.y = R;
      M.touched(p);
    }
    if (!p.from.sold && k > 0.34) {
      p.from.sold = true;
      for (const o of foes(p)) {
        const d = dist(o, p), ahead = Math.cos(turn(angle(p, o) - p.from.f));
        if (d > 3.4 || ahead < -0.1 || o.role === 'GK' && d > 2 || !(free(o) || TACKLE[o.st])) continue;
        const chance = S.sell + 0.05 * (p.stars - 3) + 0.4 * (p.r.dribble - o.r.defence) - p.again * 0.2 + (TACKLE[o.st] ? 0.25 : 0);
        if (random() < chance) { start(o, 'fooled', 'fooled', p.side); M.emit('fooled'); }
      }
    }
    if (p.t >= len) {
      p.st = 'run'; p.mv = 'run'; p.rest = M.frame + SKILL_REST; p.touch = 0;
      if (S.fast) { p.fast = M.frame + 42; p.burst = S.fast; }
    }
  }

  // ---------- Tackles ----------
  function tackle(p, kind) {
    if (!free(p)) return false;
    const T = TACKLE[kind], b = { x: ball.x + ball.vx * 0.14, z: ball.z + ball.vz * 0.14 }, d = dist(p, b), go = d < 5 ? angle(p, b) : Math.hypot(p.wx, p.wz) > 0.5 ? Math.atan2(p.wz, p.wx) : p.f;
    start(p, kind, kind);
    p.tried = false; p.look = null; p.f = Math.abs(turn(go - p.f)) < 1.2 ? go : turn(p.f + Math.sign(turn(go - p.f)) * 1.2);
    p.push = kind === 'slide' ? Math.max(T.speed, speedOf(p) + 0.8) : clamp(d * 3.4, 2, T.speed);
    M.emit('tackle', { kind });
    return true;
  }
  function doTackle(p, dt) {
    const T = TACKLE[p.st], v = p.st === 'slide' ? p.push * clamp(1 - p.t / 38, 0, 1) : p.push * clamp(1 - (p.t - 6) / 12, 0, 1);
    p.vx = Math.cos(p.f) * v; p.vz = Math.sin(p.f) * v;
    p.x = clamp(p.x + p.vx * dt, -L - 2.8, L + 2.8); p.z = clamp(p.z + p.vz * dt, -W - 2.5, W + 2.5);
    const o = M.owner, foot = { x: p.x + Math.cos(p.f) * 0.55, z: p.z + Math.sin(p.f) * 0.55 };
    if (!p.tried && p.t >= T.from && p.t <= T.to && ball.y < 0.8 && !M.held) {
      const near = dist(foot, ball) < T.reach * 0.62, man = o && o.team !== p.team ? dist(p, o) : 9;
      const behind = o ? clamp(Math.cos(turn(angle(p, o) - o.f)), 0, 1) : 0;
      if (p.st === 'shoulder') {
        if (man < 1.15) {
          p.tried = true;
          const s = 0.5 + 1.5 * (p.r.strength - o.r.strength) + noise(0.35) - behind * 0.45;
          if (s > 0.45) { bump(o, p, 0.6); lose(); ball.vx += Math.cos(p.f) * 2; ball.vz += Math.sin(p.f) * 2; o.cool = M.frame + 34; M.hurt(o, 0.5, false); }
          else if (behind > 0.6 && random() < 0.55) M.foul(p, o, 0.35);
          else bump(p, o, 0.4);
        }
      } else if (o && o.team !== p.team && (near || man < 0.8)) {
        p.tried = true;
        const gap = dist(ball, o), slide = p.st === 'slide', shield = o.st === 'trick' ? 0.3 : 0;
        const chance = 0.46 + 0.75 * (p.r.defence - o.r.dribble) + clamp((gap - 0.55) * 0.55, 0, 0.4) + (slide ? 0.1 : 0) - behind * 0.34 - shield - (o.close ? 0.08 : 0);
        if (near && random() < chance) {
          M.hurt(o, slide ? 0.8 : 0.55, slide);
          if (slide || random() > 0.62 + 0.3 * p.r.defence - 0.15) { const a = p.f + noise(0.5); lose(); ball.vx = Math.cos(a) * 7.5; ball.vz = Math.sin(a) * 7.5; ball.vy = 1; M.touched(p); } else take(p);
          o.cool = M.frame + 40; p.cool = slide ? M.frame + 30 : 0;
          if (o.st === 'run' || o.st === 'trick' || o.st === 'kick') start(o, slide && man < 1.2 ? 'down' : 'stumble');
          M.stat(p, 'won'); M.emit('steal', { power: slide ? 1 : 0.6 });
        } else if (man < 1.25 && random() < (slide ? 0.5 : 0.13) + behind * 0.45) M.foul(p, o, (slide ? 0.55 : 0.25) + behind * 0.4 + random() * 0.2);
      } else if (!o && near) {
        p.tried = true; p.cool = 0;
        if (p.st === 'slide') { ball.vx = Math.cos(p.f) * 8; ball.vz = Math.sin(p.f) * 8; M.touched(p); p.cool = M.frame + 30; } else take(p);
      }
    }
    if (p.t >= T.len) { p.st = p.mv = 'run'; p.rest = M.frame + 6; }
  }
  function bump(p, from, power) {
    const a = angle(from, p);
    p.vx += Math.cos(a) * power * 2.4; p.vz += Math.sin(a) * power * 2.4;
    if (free(p) || p.st === 'trick' || p.st === 'kick') start(p, 'stumble', 'stumble', random() < 0.5 ? 1 : -1);
  }

  // ---------- The keeper's hands ----------
  function dive(p, c) {
    const along = c.z - p.z, need = Math.max(0, Math.abs(along) - 0.55);
    if (need < 0.35 && c.y < 2.1) { start(p, 'dive', c.y > 1.75 ? 'divehigh' : 'catch', 1); p.dz = clamp(along / Math.max(c.t, 0.12), -3, 3); }
    else { start(p, 'dive', c.y > 1.35 ? 'divehigh' : c.y < 0.7 ? 'divelow' : 'dive', Math.sign(along)); p.dz = Math.sign(along) * Math.min(need / Math.max(c.t, 0.16), 4.6 + 1.9 * p.r.keeping); }
    p.tried = false; p.look = null;
    M.emit('dive');
  }
  function doDive(p, dt) {
    const s = M.teams[p.team].dir, move = p.t < 26 ? 1 : Math.max(0, 1 - (p.t - 26) / 14);
    p.vx = 0; p.vz = p.dz * move; p.z += p.vz * dt; p.x += s * 0.6 * dt * move;
    p.f = s > 0 ? 0 : Math.PI;
    if (!p.tried && p.t > 1 && p.t < 40 && !M.held) {
      // The hands: over the feet at first, then stretched out to the side
      const out = p.mv === 'catch' ? 0 : clamp(p.t / 14, 0, 1) * 1.15 * Math.sign(p.dz), hz = p.z + out, dx = Math.abs(ball.x - p.x), dz = Math.abs(ball.z - hz);
      const v = Math.hypot(ball.vx, ball.vy, ball.vz), high = p.mv === 'divehigh' ? 2.75 : 2.35;
      if (dx < 0.55 + v / 60 && dz < 0.78 && ball.y < high) {
        p.tried = true;
        const clean = 1.32 + 0.35 * (p.r.keeping - 0.75) - v / 46 - dz * 0.35 - (p.mv === 'catch' ? 0 : 0.12), luck = random();
        if (luck < clean - 0.45 && v < 24) { M.catch(p); M.emit('save', { power: v / 30, caught: 1 }); }
        else if (luck < clean + 0.12) {
          const a = (s > 0 ? 0 : Math.PI) + Math.sign(p.dz || noise(1)) * s * (0.9 + random() * 0.7);
          Object.assign(ball, { vx: Math.cos(a) * (3 + v * 0.2), vz: Math.sin(a) * (4 + v * 0.22), vy: 1 + random() * 3, wx: 0, wy: 0, wz: 0 });
          if (Math.abs(ball.x) > L - 0.8) ball.x = Math.sign(ball.x) * (L - 0.8);
          if (random() < 0.42) {
            // Round the post or over the bar
            const gap = Math.max(0.3, L - Math.abs(ball.x)), T = gap / 4, over = ball.y > 1.7;
            ball.vx = -s * 4; ball.vz = over ? 0 : (Math.sign(p.dz || ball.z || 1) * (GOAL + 0.8) - ball.z) / T; ball.vy = over ? (BAR + 0.7 - ball.y) / T + 4.9 * T : 1.5;
          }
          p.cool = M.frame + 30; M.touched(p); M.flight = null; M.emit('save', { power: v / 30, caught: 0 });
        } else { ball.vx *= 0.8; ball.vz *= 0.85; M.touched(p); }
        M.stat(p, 'saves');
      }
    }
    if (p.t >= LEN[p.mv]) { p.st = p.mv = 'run'; }
  }

  /** One step of whatever he is doing. true: he is busy and nobody else moves him */
  function act(p, dt) {
    if (p.st === 'run') return false;
    p.t++;
    if (p.st === 'kick') {
      const k = p.kick, set = M.set, slow = k.kind === 'pass' || k.kind === 'through' ? 0.985 : 0.965;
      const dir = k.kind === 'throwin' && !k.aim ? p.f : k.live && Math.hypot(M.teams[p.team].stick.x, M.teams[p.team].stick.z) > 0.35 ? Math.atan2(M.teams[p.team].stick.z, M.teams[p.team].stick.x) : k.aim ? Math.atan2(k.aim.z, k.aim.x) : k.to ? angle(p, k.to) : p.f;
      if (p.t <= k.hit) {
        const shot = ['shot', 'low', 'finesse', 'chip'].includes(k.kind) && dist(p, { x: M.teams[p.team].dir * L, z: 0 }) < 46, goal = angle(p, { x: M.teams[p.team].dir * L, z: 0 });
        p.f = turn(p.f + clamp(turn((shot ? goal : dir) - p.f), -14 * dt, 14 * dt));
        if (!set) {
          // One more step to the ball, so that the foot is there when it has to be
          const d = Math.hypot(ball.x - p.x, ball.z - p.z);
          p.vx *= slow; p.vz *= slow;
          if (d > 0.8 && M.owner !== p) { const a = angle(p, ball), v = Math.min(6, (d - 0.6) * 60 / Math.max(3, k.hit - p.t)); p.vx = lerp(p.vx, Math.cos(a) * v, 0.35); p.vz = lerp(p.vz, Math.sin(a) * v, 0.35); }
          p.x += p.vx * dt; p.z += p.vz * dt;
          if (M.owner === p) settle(p);
        }
        if (M.held === p) M.carry(p);
        if (p.t === k.hit) strike(p);
      } else { p.vx *= 0.95; p.vz *= 0.95; p.x += p.vx * dt; p.z += p.vz * dt; }
      if (p.t >= k.len) { p.st = p.mv = 'run'; p.kick = null; }
      return true;
    }
    if (p.st === 'trick') doTrick(p, dt);
    else if (TACKLE[p.st]) doTackle(p, dt);
    else if (p.st === 'dive') doDive(p, dt);
    else if (p.st === 'hold' || p.st === 'aim' || p.st === 'joy' || p.st === 'sad' || p.st === 'off' || p.st === 'wall') return p.st === 'off';
    else {
      const drag = p.st === 'down' ? 0.93 : 0.95;
      p.vx *= drag; p.vz *= drag; p.x += p.vx * dt; p.z += p.vz * dt;
      if (p.t >= LEN[p.st]) p.st = p.mv = 'run';
    }
    return true;
  }

  return { act, bump, change, dive, dribble, follow, free, kick, knockOn, lose, pick, pressure, run, speedOf, start, strike, tackle, take, topSpeed, trick, crossing };
}
