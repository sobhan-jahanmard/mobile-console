// Help for the football tests: a quiet pitch with a man on the ball, and two thumbs that play through the real recogniser.
import { createSim } from '../games/football/sim.js';
import { createGestures, BITS } from '../controllers/football/gestures.js';

export const STEP = 1 / 60, MS = 1000 / 60;
export const man = (id, cpu = false, ch = 'atash') => ({ id, name: id, color: '#fff', ch, cpu });
const BUTTONS = ['p', 's', 't', 'c'];

/** One person's thumbs. Every call is a moment of the match's own clock */
export function hands(clock) {
  let list = [];
  const g = createGestures({ emit: x => list.push(x) }), s = { x: 0, y: 0, u: 0, v: 0, k: false };
  return {
    g, s,
    down: k => k === 'k' ? (s.k = true, g.press(clock.t)) : g.down(k, clock.t),
    up: k => k === 'k' ? (s.k = false, s.u = s.v = 0, g.release(clock.t)) : g.up(k, clock.t),
    swipe(k, dir) { g.swipe(k, dir); },
    walk(x, y = 0) { s.x = x; s.y = y; },
    r3(x, y = 0) { s.u = x; s.v = y; },
    take() {
      g.walk(s.x, s.y, clock.t); g.stick(s.u, s.v, clock.t); g.tick(clock.t);
      let b = g.sprint ? BITS.r : 0;
      for (const id of BUTTONS) if (g.holds(id)) b |= BITS[id];
      if (s.k) b |= BITS.k;
      const out = { x: s.x, y: s.y, u: s.u, v: s.v, b, g: list };
      list = [];
      return out;
    },
  };
}

/**
 * Open play with everybody far away from the action. Team a attacks to the right (dir 1), b to the left.
 * put: { '0.9': [x, z], ... } team.number in the team list; 0.9 is a's centre forward
 */
export function stage({ seed = 7, owner = '0.9', at = [10, 0], put = {}, cpu = false, stars = 5, practice = false } = {}) {
  const sim = createSim({ lang: 'en', seed, practice, players: [man('a', false, 'moj'), man('b', cpu, 'sarv')] }), d = sim.debug, clock = { t: 0 };
  d.teams[0].dir = 1; d.teams[1].dir = -1;
  d.M.set = null; d.ph = 'play';
  const get = key => { const [t, n] = key.split('.'); return d.teams[t].men[n]; };
  d.all.forEach((p, i) => { const s = p.team ? -1 : 1; p.st = p.mv = 'run'; p.x = p.role === 'GK' ? -49 * s : -s * (30 + p.n % 4 * 3); p.z = (p.n - 5.5) * 5; p.vx = p.vz = p.wx = p.wz = 0; p.f = s > 0 ? 0 : Math.PI; p.stars = stars; p.cool = 0; });
  for (const [key, [x, z]] of Object.entries({ [owner]: at, ...put })) { const p = get(key); p.x = x; p.z = z; }
  const me = get(owner);
  Object.assign(d.ball, { x: me.x + Math.cos(me.f) * 0.5, y: 0.11, z: me.z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, in: false });
  d.take(me);
  d.teams[me.team].ctl = me.n;
  const a = hands(clock), b = hands(clock), log = [];
  const S = {
    sim, d, M: d.M, ball: d.ball, me, a, b, log, get, clock,
    /** steps of the match; events are kept in log */
    run(n = 1, each) {
      const out = [];
      for (let i = 0; i < n; i++) {
        clock.t += MS;
        a.g.setMode(sim.pad('a').m); b.g.setMode(sim.pad('b').m);
        const inputs = { a: a.take(), b: b.take() };
        for (const e of sim.step(STEP, inputs)) { e.at = d.M.frame; out.push(e); log.push(e); }
        each?.(i);
      }
      return out;
    },
    /** A tap: down for 5 steps */
    tap(k, times = 1, who = a) { for (let i = 0; i < times; i++) { if (i) S.run(4); who.down(k); S.run(4); who.up(k); } },
    hold(k, steps, who = a) { who.down(k); S.run(steps); who.up(k); },
    kicks: () => log.filter(e => e.type === 'kick').map(e => e.kind),
    did: type => log.filter(e => e.type === type),
  };
  S.run(1);
  log.length = 0;
  return S;
}
