// Everybody on the pitch: takes the match's rows, lets moves.js pose each man and players.js draw them. The referee and his two
// assistants only exist here, the match knows nothing about them: they follow the play and show what was given.
import { PITCH } from './ball.js';
import { clamp } from './maths.js';
import { createMan, move } from './moves.js';
import { createPlayers, REF, ROWS } from './players.js';
import { MOVE } from './tune.js';

const { L, W } = PITCH, OFF = MOVE.off;

export function createSquads(B, scene, opts) {
  const pl = createPlayers(B, scene, opts), men = Array.from({ length: ROWS }, (_, i) => createMan(i)), spots = Array.from({ length: ROWS }, () => [0, 0, 0, 1]);
  const crew = [[4, -9], [-20, W + 1.1], [20, -W - 1.1]].map(([x, z], i) => ({ x, z, vx: 0, vz: 0, f: i === 1 ? -Math.PI / 2 : Math.PI / 2 }));
  let count = -1, notice = 0, news = '';
  const c = { ball: null, owner: false, keeper: false, tall: 1, ready: 0, joy: 0, time: 0, sign: '' };

  /** They run after the play and never faster than people do */
  function officials(s, dt, cut) {
    const [bx, , bz] = s.b, second = side => { const xs = s.a.slice(side * 11, side * 11 + 11).filter(r => Math.abs(r[3]) !== OFF).map(r => r[0] * (side ? -s.dr : s.dr)).sort((a, b) => a - b); return (xs[1] ?? 0) * (side ? -s.dr : s.dr); };
    const goals = [[clamp(bx * 0.86 - Math.sign(bx || 1) * 3, -L + 14, L - 14), clamp(bz + (bz > 0 ? -9 : 9), -W + 9, W - 9)]];
    // One assistant for each half, level with the last but one defender or the ball
    for (const k of [0, 1]) { const right = k === 1, side = (s.dr > 0) === right ? 1 : 0, x = second(side), far = right ? Math.max(x, bx, 0) : Math.min(x, bx, 0); const out = right ? -1 : 1, corner = s.k === 'corner' && s.ph === 'set' && Math.sign(bz) === out && Math.abs(bx - far) < 9; goals.push(corner ? [Math.sign(bx) * (L + 1.6), out * (W - 11)] : [clamp(far, -L, L), out * (W + 1.1)]); }     // at a corner he makes room and stands on the goal line
    if (s.ph === 'intro') goals[0] = [0, -7];
    if (s.lined) [[0, 8], [-0.95, 8], [0.95, 8]].forEach((g, i) => { goals[i] = g; });
    crew.forEach((m, i) => {
      const [gx, gz] = goals[i]; if (cut) { m.x = gx; m.z = gz; m.vx = m.vz = 0; }
      const dx = gx - m.x, dz = gz - m.z, d = Math.hypot(dx, dz), v = d < 0.8 ? 0 : clamp(d * 0.9, 0, i ? 7.2 : 6.6), k = Math.min(1, dt * 3.2);
      m.vx += ((d > 0.1 ? dx / d : 0) * v - m.vx) * k; m.vz += ((d > 0.1 ? dz / d : 0) * v - m.vz) * k; m.x += m.vx * dt; m.z += m.vz * dt;
      const see = Math.atan2(bz - m.z, bx - m.x), go = Math.atan2(m.vz, m.vx), sp = Math.hypot(m.vx, m.vz), to = sp > 3.4 && i === 0 ? go : see; let a = (to - m.f + Math.PI * 3) % (Math.PI * 2) - Math.PI; if (s.lined) a = (-Math.PI / 2 - m.f + Math.PI * 3) % (Math.PI * 2) - Math.PI; else if (i && sp < 3) a = ((i === 1 ? -Math.PI / 2 : Math.PI / 2) - m.f + Math.PI * 3) % (Math.PI * 2) - Math.PI;
      m.f += a * Math.min(1, dt * 7);
    });
  }

  function update(s, dt, { eye, aim, tall, time }) {
    pl.dress(s.p);
    const cut = s.c !== count; count = s.c; officials(s, dt, cut);
    const [bx, by, bz, , owner] = s.b, ball = c.ball = [bx, by, bz], sign = s.nw ? s.nw.join() : s.ph === 'goal' && s.pt < 100 ? 'goal' : ''; if (sign !== news) { news = sign; notice = 0; } notice += dt;
    c.time = time;
    s.a.forEach((row, i) => {
      const off = Math.abs(row[3]) === OFF; spots[i][3] = off ? 1 : 0; if (off) return;
      const side = i < 11 ? 0 : 1, keeper = i % 11 === 0, d = Math.hypot(row[0] - bx, row[1] - bz), live = s.ph === 'play' || s.ph === 'set', theirs = owner >= 0 && (owner < 11 ? 0 : 1) !== side;
      c.owner = owner === i; c.keeper = keeper; c.tall = pl.men[i].tall; c.ready = !live ? 0 : keeper ? clamp((34 - d) / 14, 0, 1) : theirs ? clamp((9 - d) / 5, 0, 0.75) : clamp((7 - d) / 10, 0, 0.25); c.sign = s.lined ? 'line' + i % 3 : '';
      c.joy = i === s.sc ? (i * 5 + s.p[0].s + s.p[1].s) % 4 : (i * 3) % 4 === 2 ? 0 : 1 + (i % 2) * 2;
      move(men[i], row, c, dt, pl.data, i * pl.WIDTH * 4); spots[i][0] = men[i].x; spots[i][2] = men[i].z;
    });
    crew.forEach((m, k) => {
      const i = REF + k, off = s.nw && s.nw[0] === 'off', card = s.nw && s.nw[0] !== 'off'; c.owner = false; c.keeper = false; c.tall = pl.men[i].tall; c.ready = 0; c.joy = 0;
      c.sign = s.lined ? 'line0' : k === 0 && notice < 2.4 && (card || off || sign === 'goal') ? 'call' : k > 0 && off && (k === 2) === (bx > 0) ? 'flag' : '';
      move(men[i], [m.x, m.z, m.f, 0, notice * 60, Math.hypot(m.vx, m.vz), Math.atan2(m.vz, m.vx)], c, dt, pl.data, i * pl.WIDTH * 4); spots[i][0] = m.x; spots[i][2] = m.z; spots[i][3] = 0;
    });
    const far = Math.hypot(eye.x - aim.x, eye.y - aim.y, eye.z - aim.z);
    pl.draw({ eye, tall, count: REF + 3, spots, focus: aim, wide: clamp(far * 1.15, 26, 70) });
  }
  const api = { update, spots, get shade() { return pl.map; }, get area() { return pl.area; }, quality(q) { pl.quality = q; }, get more() { return 0; }, get triangles() { return pl.triangles; }, get simple() { return pl.simple; }, ready: pl.ready };
  return api;
}
