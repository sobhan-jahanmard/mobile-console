// The ball: flight with drag and spin, rolling, bounces, posts, nets and the boards far behind the lines. Shared by the match and by every aimed kick,
// so a shot is aimed with exactly the flight it will have.
// Half length, half width, half goal, bar, net depth; penalty area (depth, half width), goal area, spot, circle (m). A little smaller
// than 105 x 68: at the speed of the players a real one feels empty on a phone. The boards stand APART behind the lines.
export const PITCH = { L: 50, W: 32, GOAL: 3.66, BAR: 2.44, DEPTH: 2, BOX: 16.5, BOXW: 20.16, SIX: 5.5, SIXW: 9.16, SPOT: 11, R10: 9.15 };
export const APART = 4.2;
export const R = 0.11;
const G = 9.81, DRAG = 0.012, MAGNUS = 0.0062, POST = 0.07;

export const newBall = () => ({ x: 0, y: R, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, in: false });

// One step in the air: gravity, drag, and the sideways force of the spin (this is what bends a finesse shot)
export function fly(b, dt) {
  const v = Math.hypot(b.vx, b.vy, b.vz), k = DRAG * v;
  const ax = -k * b.vx + MAGNUS * (b.wy * b.vz - b.wz * b.vy);
  const ay = -G - k * b.vy + MAGNUS * (b.wz * b.vx - b.wx * b.vz);
  const az = -k * b.vz + MAGNUS * (b.wx * b.vy - b.wy * b.vx);
  b.vx += ax * dt; b.vy += ay * dt; b.vz += az * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
}

export const roll = v => 1.1 + 0.17 * v;       // how fast a rolling ball slows down (m/s²)

/** One step of a free ball. Returns what it touched: 'post' | 'wall' | 'bounce' | 'goal' | ''. The lines are the match's business */
export function moveBall(b, dt) {
  const { L, W, GOAL, BAR, DEPTH } = PITCH;
  let hit = '';
  const px = b.x;
  if (b.y > R + 0.002 || b.vy > 0.4) fly(b, dt);
  else {
    const v = Math.hypot(b.vx, b.vz), next = Math.max(0, v - roll(v) * dt), k = v > 0 ? next / v : 0;
    b.vx *= k; b.vz *= k; b.vy = 0; b.y = R;
    b.wx *= 0.97; b.wy *= 0.97; b.wz *= 0.97;
    b.x += b.vx * dt; b.z += b.vz * dt;
  }
  if (b.y < R) {
    b.y = R;
    if (b.vy < -1.1) { b.vy *= -0.56; b.vx *= 0.86; b.vz *= 0.86; hit = 'bounce'; } else b.vy = 0;
    b.wx *= 0.6; b.wy *= 0.6; b.wz *= 0.6;
  }
  const end = Math.sign(b.x) || 1, line = L * end;
  if (Math.abs(px) <= L + R && Math.abs(b.x) > L - R) {
    const inside = Math.abs(b.z) < GOAL && b.y < BAR;
    const side = Math.abs(Math.abs(b.z) - GOAL) < POST + R && b.y < BAR + R;
    const bar = Math.abs(b.y - BAR) < POST + R && Math.abs(b.z) < GOAL + R;
    if ((side || bar) && Math.abs(b.x) > L - R && b.vx * end > 0) {
      b.x = line - end * (R + 0.01);
      b.vx *= -0.55;
      if (side) b.vz += (Math.abs(b.z) > GOAL ? 1 : -1) * Math.sign(b.z) * 3;
      if (bar) b.vy += b.y > BAR ? 3 : -3;
      return 'post';
    }
    if (inside && b.vx * end > 0 && Math.abs(px) <= L + R && Math.abs(b.x) > L + R) { b.in = true; return 'goal'; }
  }
  if (Math.abs(b.x) <= L) b.in = false;
  if (b.in) net(b, end);
  else {
    // The net from outside, then the boards
    if (Math.abs(b.x) > L + R && Math.abs(b.x) < L + DEPTH && Math.abs(b.z) < GOAL + R && b.y < BAR) {
      if (Math.abs(b.z) > GOAL - 0.4) { b.z = Math.sign(b.z) * (GOAL + R); b.vz *= -0.2; } else { b.x = end * (L + DEPTH + R); b.vx *= -0.2; }
      b.vx *= 0.7;
    }
    if (Math.abs(b.x) > L + APART) { b.x = end * (L + APART); b.vx *= -0.4; hit = 'wall'; }
    if (Math.abs(b.z) > W + APART) { b.z = Math.sign(b.z) * (W + APART); b.vz *= -0.4; hit = 'wall'; }
  }
  return hit;

  function net(ball, e) {
    if (Math.abs(ball.x) > L + DEPTH - R) { ball.x = e * (L + DEPTH - R); ball.vx *= -0.08; ball.vz *= 0.4; }
    if (Math.abs(ball.z) > GOAL - R) { ball.z = Math.sign(ball.z) * (GOAL - R); ball.vz *= -0.1; }
    if (ball.y > BAR - R) { ball.y = BAR - R; ball.vy = Math.min(0, ball.vy); }
    ball.vx *= 0.94; ball.vz *= 0.94;
  }
}

/** The velocity that brings the ball from `from` to `to` in T seconds with spin w = [wx, wy, wz] */
export function reach(from, to, T, w = [0, 0, 0]) {
  const v = [(to.x - from.x) / T, (to.y - from.y) / T + G * T / 2, (to.z - from.z) / T], n = Math.max(4, Math.round(T * 60)), dt = T / n;
  for (let i = 0; i < 7; i++) {
    const b = { x: from.x, y: from.y, z: from.z, vx: v[0], vy: v[1], vz: v[2], wx: w[0], wy: w[1], wz: w[2] };
    for (let k = 0; k < n; k++) fly(b, dt);
    v[0] += (to.x - b.x) / T; v[1] += (to.y - b.y) / T; v[2] += (to.z - b.z) / T;
  }
  return { vx: v[0], vy: v[1], vz: v[2] };
}

/** How fast a pass along the ground must start to arrive with speed `end` */
export function rollSpeed(dist, end) {
  let v = end;
  for (let d = 0; d < dist; d += 0.5) v += roll(v) / v * 0.5;
  return v;
}
/** How long a ball that starts with speed v rolls for `dist` metres (Infinity: it stops before) */
export function rollTime(dist, v) {
  let t = 0;
  for (let d = 0; d < dist; d += 0.5) { if (v < 0.6) return Infinity; t += 0.5 / v; v -= roll(v) / v * 0.5; }
  return t;
}

/** Where and when the ball crosses the line x = at (null: it does not within `secs`) */
export function crossing(ball, at, secs = 1.6) {
  const b = { ...ball }, before = Math.sign(at - b.x);
  for (let t = 0; t < secs; t += 1 / 60) {
    if (b.y > R + 0.002 || b.vy > 0.4) fly(b, 1 / 60);
    else { b.x += b.vx / 60; b.z += b.vz / 60; }
    if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy) * 0.56; }
    if (Math.sign(at - b.x) !== before) return { t, y: b.y, z: b.z };
  }
  return null;
}
