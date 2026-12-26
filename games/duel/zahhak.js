// Zahhak: the king of the old legend with a serpent on each shoulder. Bare to the waist, gold pauldrons, a lion on the belt. He stands
// straight and hardly moves: the open hand commands, the serpents bite, hold and lift (serpent.js, table SNAKES below). A silk of red light
// (redlight.js) lives on his hands and along a serpent that strikes; it also makes what he calls up: the serpent he throws, his cape when
// he runs or turns his back. Whenever he sits, his throne stands under him, and in the finisher the serpents become a dragon (court.js).
// No smoke and no flames.
// Look: the owner's concept sheets. Model: art/zahhak/make.sh · moves: art/moves11/zahhak.py
import { ownTable } from './moves.js';
import { GETUP, moveData } from './sim.js';
import { scene as FEAST } from './roster/zahhak.js';
import { createMane } from './mane.js';
import { courtProp, createCourt, loadCourt } from './court.js';
import { createSerpents } from './serpent.js';
import { createFistlight } from './fistlight.js';
import { clamp, defineKind, lerp, smooth, withParents } from './rig.js';

const DIR = '/games/duel/assets/zahhak/', PI = Math.PI;

export async function loadZahhak() {
  const [glb, cloth, court] = await Promise.all([...['zahhak.glb', 'zahhak2.jpg'].map(async (f) => {
    const r = await fetch(DIR + f);
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return r.arrayBuffer();
  }), loadCourt()]);
  return { glb, cloth, court };
}

const ATK = ownTable('za_', 'jab jab2 hook cross cross2 slam crossEnd kick kick2 kickEnd round scissor cjab lowkick sweep verdict stomp stepkick stepEnd shin trample fang fang2 bothfangs coil '
  + 'dashatk dashkick apunch abite akick wakeLow riposte loose strike fountain crawl crescent plunge', {
  upper: { clip: 'za_upper', reach: 0.75 }, verdictEnd: { clip: 'za_verdictEnd', reach: 0.8 }, lift: { clip: 'za_lift', reach: 0.8 }, rearing: { clip: 'za_rearing', reach: 0.8 },
  wakeRise: { clip: 'za_wakeRise', reach: 0.75 }, wrath: { clip: 'za_wrath', reach: 0.75 },
  // Long strides that become a run. For his finisher he does not run: he takes his seat and reaches out
  charge: { clip: 'za_charge', reach: 0.9, run: [7, 18] }, ult: { clip: 'za_ult', sits: true },
  throw: { clip: 'za_grab', map: (m) => [[0, 0], [m.s, 7], [m.s + m.a, 11], [m.s + m.a + m.r, 0]] },
});

// He does not jump up: the serpents push against the floor and set him on his feet
function pose(s, cin) {
  if (s.st !== 'getup' || cin) return null;
  const e = (a, b) => smooth((s.t - a) / (b - a)), sg = s.pn ? -1 : 1;
  return { id: 'za_crouchIn', f: 12 * (1 - 0.98 * e(17, GETUP)), b: 4, yaw: s.pn ? PI * (1 - e(8, 21)) : 0, pitch: sg * 90 * (1 - e(5, 19)), rise: 0.2 * Math.sin(PI * clamp((s.t - 4) / 16, 0, 1)) };
}

export const zahhakKind = (fire, red) => defineKind('zahhak', {
  body: 'ZahhakBody', edge: 0.4, drape: { f: 0.1, b: 0.07, thigh: 0.115, lift: 0.6 }, atk: ATK, pose, own: 'za_', idle: 'za_idle', intro: 'za_intro', win: 'za_win',
  throwing: 'za_grab', thrown: 'za_held', airTime: 50, limbs: 0,
  prop: courtProp, look: (body) => kingLook(body, fire, red),
});

const LOCKS = [
  { bones: ['hair_b_1', 'hair_b_2', 'hair_b_3'], stiff: [0.10, 0.035], fall: 0.5, damp: 0.90 },
  { bones: ['hair_l_1', 'hair_l_2', 'hair_l_3'], stiff: [0.12, 0.045], fall: 0.5, damp: 0.89 },
  { bones: ['hair_r_1', 'hair_r_2', 'hair_r_3'], stiff: [0.12, 0.045], fall: 0.5, damp: 0.89 },
  { bones: ['beard_1', 'beard_2'], stiff: [0.30, 0.14], fall: 0.4, damp: 0.86 },
];
const BODY = [['spine_02', 'neck_01', 0.17], ['upperarm_l', 'upperarm_r', 0.12], ['neck_01', 'head', 0.09]];
const SNAKE = { fwd: [0.1085, -0.2824, 0.9531], up: [-0.0501, 0.956, 0.289], gape: 38 };      // printed by art/zahhak/g4.py

// Which hands carry the light in a blow
const HANDS = { jab: 'l', jab2: 'r', hook: 'l', lift: 'lr', cross: 'r', cross2: 'l', slam: 'lr', crossEnd: 'l', scissor: 'lr', kickEnd: 'r', stomp: 'lr', coil: 'lr', upper: 'lr', verdict: 'r', verdictEnd: 'r', apunch: 'r', charge: 'r', crawl: 'r', fountain: 'lr', loose: 'l', wrath: 'lr', crescent: 'lr', stepEnd: 'r' };
const STRONG = new Set(['cross', 'slam', 'lift', 'scissor', 'kickEnd', 'stomp', 'crossEnd', 'verdict', 'verdictEnd', 'charge', 'fountain', 'crawl', 'wrath', 'loose']);
// What the serpents do in a blow: side → [what, frames after the others]
//   bite: straight at the chest · head: at the face · up: from below past the chin · fall: from above, with the palm · side: whips across from the outside
//   floor: along the ground to the feet · reins: the same, and pulled back · low: along the floor in an arc · prop: against the floor, they carry him
//   jaw, maw: the lower and the upper half of one bite · ring: round him · hold: winds round the rival's wrist · drag: round a wrist, and it pulls
const SNAKES = {
  jab: { l: ['head'] }, jab2: { r: ['head'] }, hook: { l: ['side'] }, cjab: { l: ['bite'] }, round: { l: ['head', 0], r: ['bite', 1] }, stepEnd: { r: ['bite'] },
  fang: { l: ['bite'] }, fang2: { r: ['bite'] }, bothfangs: { l: ['jaw'], r: ['maw'] }, rearing: { l: ['up', 0], r: ['up', 1] }, upper: { l: ['up', 0], r: ['up', 0] }, verdictEnd: { l: ['up', 1], r: ['up', 0] },
  verdict: { l: ['fall', 1], r: ['fall', 0] }, lowkick: { l: ['floor'] }, sweep: { l: ['reins'], r: ['reins'] }, trample: { l: ['prop'], r: ['prop'] }, wakeRise: { l: ['up', 0], r: ['up', 0] }, wakeLow: { l: ['low'] },
  dashatk: { l: ['bite', 0], r: ['head', 0] }, abite: { l: ['bite', 0], r: ['bite', 1] }, strike: { l: ['bite'] }, charge: { l: ['bite', 0], r: ['head', 1] }, crescent: { l: ['ring'], r: ['ring'] }, wrath: { l: ['prop'], r: ['prop'] },
  lift: { l: ['up', 0], r: ['up', 1] }, cross2: { r: ['head', 1] }, slam: { l: ['fall', 0], r: ['fall', 0] }, kick2: { l: ['head', 2] }, kickEnd: { l: ['side', 1], r: ['bite', 0] }, scissor: { l: ['side', 0], r: ['cut', 0] }, coil: { l: ['drag'], r: ['drag'] },
  plunge: { l: ['bite', 0], r: ['bite', 2] }, riposte: { l: ['hold'], r: ['head'] },
};
// The limbs of a rival, as lines a coil can wind round
const LIMBS = [['lowerarm_l', 'hand_l'], ['lowerarm_r', 'hand_r'], ['calf_l', 'foot_l'], ['calf_r', 'foot_r']];

// Whenever he sits, his throne is there. Low blows: all of the move, or up to the frame in which he rises
const LOW = { cjab: 99, lowkick: 99, sweep: 99, upper: 9 };
const SLAMS = [34, 53, 70, 85, 108], GO = 128;      // the grab: the floor five times, then let go (art/moves11/zahhak.py)

function kingLook({ B, scene, N, outer, prop, shadow }, fire, red) {
  const mane = createMane(B, N, LOCKS, BODY), serpents = createSerpents(B, N, SNAKE);
  const SIDES = ['l', 'r'], nodes = withParents(N, ['lowerarm_l', 'lowerarm_r', 'middle_01_l', 'middle_01_r', 'spine_03', 'head']);
  const { arms, follow, fist, wake, pillar } = createFistlight(N, red);
  const court = prop ? createCourt({ B, scene, prop, shadow }) : null;
  let heat = 1, seen = 0, wind = 0, cape = 0, guarded = 0, sat = 0, deep = 0, eaten = null;

  /** Threads that run along a serpent, from the shoulder to the head */
  function along(side, power, T, n = 5) {
    const W = serpents.points(side); if (!W || power < 0.03) return;
    const m = W.length - 1;
    for (let i = 0; i < n; i++) {
      const w0 = i * 6.283 / n + T * 6, r0 = 0.05 + 0.012 * (i % 3);
      red.silk((u, o) => { const x = u * m * 0.97 + 0.1, k = Math.min(m - 1, Math.floor(x)), q = x - k, a = W[k], b = W[k + 1], w = w0 + u * 7, r = r0 * (1.15 - 0.4 * u); o[0] = a[0] + (b[0] - a[0]) * q; o[1] = a[1] + (b[1] - a[1]) * q + Math.sin(w) * r; o[2] = a[2] + (b[2] - a[2]) * q + Math.cos(w) * r; }, 0.055, power * (0.7 + 0.4 * Math.sin(T * 11 + i * 2)), i + (side === 'l' ? 21 : 27), { fine: 1.6 });
    }
    const h = W[m]; red.glow(h[0], h[1], h[2] - 0.08, 0.26, power * 0.4);
  }
  // A serpent made of light only: line(u, o) from tail to head, R how thick, gape 0…1 how far the mouth is open
  const c0 = [0, 0, 0], c1 = [0, 0, 0];
  function lightSnake(line, R, power, gape, T, seed, n = 7) {
    if (power < 0.03) return;
    const thick = (u) => R * (0.25 + 0.75 * Math.sin(Math.min(1, u * 1.25) * 1.57)) * (u > 0.86 ? 1.25 : 1);
    for (let i = 0; i < n; i++) {
      const w0 = i * 6.283 / n + T * 5;
      red.silk((v, o) => {      // from the head backwards: a strip is brightest near its beginning
        const u = 1 - v; line(u, c0); line(u + 0.02, c1); let x = c1[0] - c0[0], y = c1[1] - c0[1]; const l = Math.hypot(x, y) || 1, r = thick(u), w = w0 + u * 11; x /= l; y /= l;
        o[0] = c0[0] - y * Math.cos(w) * r; o[1] = c0[1] + x * Math.cos(w) * r; o[2] = c0[2] + Math.sin(w) * r;
      }, (v) => R * (1.6 - 0.7 * v), power * (0.8 + 0.3 * Math.sin(T * 9 + i * 2)), i + seed, { fine: 1.6 });
    }
    // the head: two jaws of three strips each, and the light in its mouth
    line(1, c0); line(0.96, c1); let dx = c0[0] - c1[0], dy = c0[1] - c1[1]; const l = Math.hypot(dx, dy) || 1, hx = c0[0], hy = c0[1], hz = c0[2]; dx /= l; dy /= l;
    for (let i = 0; i < 6; i++) {
      const up = i < 3 ? 1 : -1, j = i % 3 - 1, a = up * (0.10 + 0.62 * gape) * (up > 0 ? 1 : 0.8), L = R * (up > 0 ? 4.4 : 3.7), co = Math.cos(a), si = Math.sin(a), ex = dx * co - dy * si, ey = dx * si + dy * co;
      red.silk((w, o) => { const u = 1 - w, v = u * L - R * 0.8, b = up * R * 0.75 * Math.sin(Math.PI * u) * (1 - 0.3 * Math.abs(j)) - up * R * 0.45 * u * u; o[0] = hx + ex * v - dy * b; o[1] = hy + ey * v + dx * b; o[2] = hz + j * R * 0.7 * (1 - 0.5 * u); }, (w) => R * 1.7 * (0.35 + 0.65 * w), power * 1.5, i + seed + 9, { fine: 1.2 });
    }
    // two fangs, two eyes
    for (const j of [-1, 1]) {
      const a = 0.10 + 0.62 * gape, co = Math.cos(a), si = Math.sin(a), ex = dx * co - dy * si, ey = dx * si + dy * co, fx = hx + ex * R * 2.9, fy = hy + ey * R * 2.9;
      red.silk((u, o) => { const v = u * R * 1.5; o[0] = fx + ey * v; o[1] = fy - ex * v; o[2] = hz + j * R * 0.4; }, (u) => R * 0.42 * (1 - 0.7 * u), power * 2.2, seed + 20 + j, { fine: 0.6 });
      red.glow(hx + ex * R * 1.2 - dy * R * 0.75, hy + ey * R * 1.2 + dx * R * 0.75, hz + j * R * 0.55 - 0.02, R * 0.75, power * 1.9);
    }
    red.glow(hx + dx * R, hy + dy * R, hz - R, R * 4.5, power * 0.55);
  }
  /** Bonds of light that wind round the arms and legs of the rival */
  function bonds(V, power, T) {
    if (!V || power < 0.03) return;
    LIMBS.forEach(([p, q], j) => {
      const a = V[p]?.getAbsolutePosition(), b = V[q]?.getAbsolutePosition(); if (!a || !b) return;
      for (let i = 0; i < 3; i++) red.silk((u, o) => { const w = i * 2.1 + u * 12 + T * 7, r = 0.075 + 0.012 * Math.sin(T * 8 + i), v = u * 1.1; o[0] = a.x + (b.x - a.x) * v + Math.cos(w) * r; o[1] = a.y + (b.y - a.y) * v + Math.sin(w * 0.9) * r; o[2] = a.z + (b.z - a.z) * v + Math.sin(w) * r; }, 0.07, power * (0.8 + 0.3 * Math.sin(T * 9 + i * 2 + j)), i + j * 3 + 100, { fine: 1.4 });
    });
  }
  /** The cape: light that falls from his shoulders and flies behind him. open: 0 it hangs, 1 it stands out along both arms */
  const pin = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
  function mantle(k, open, f, T) {
    if (k < 0.03) return;
    [arms[0].wrist, arms[0].elbow.parent, arms[1].elbow.parent, arms[1].wrist].forEach((n, i) => { const p = n.getAbsolutePosition(); pin[i][0] = p.x; pin[i][1] = p.y; pin[i][2] = p.z; });
    const fly = clamp(Math.abs(wind) * 8, 0, 1), n = 10;
    for (let i = 0; i < n; i++) {
      const v = i / (n - 1), x = open > 0.5 ? v * 3 : 1 + v, j = Math.min(2, Math.floor(x)), q = x - j, a = pin[j], b = pin[j + 1], L = lerp(1.05, 1.25, fly) * (1 - 0.12 * Math.abs(v - 0.5));
      const ax = a[0] + (b[0] - a[0]) * q, ay = a[1] + (b[1] - a[1]) * q + 0.02, az = a[2] + (b[2] - a[2]) * q;
      red.silk((u, o) => { const wav = Math.sin(u * 5 - T * 11 + i * 0.9) * u; o[0] = ax - f * ((0.10 + 0.95 * fly) * u * L + 0.05 * wav); o[1] = ay - u * L * lerp(1, 0.42, fly) + 0.07 * fly * wav; o[2] = az * (1 + 0.35 * u) + 0.06 * wav; }, (u) => (open > 0.5 ? 0.26 : 0.13) * (0.8 + 0.9 * u), k * (0.62 + 0.2 * Math.sin(T * 5 + i * 1.7)), i + 120, { fine: 2.4 });
    }
  }
  /** Light where the throne grows out of the air, and burns away again */
  function embers(x, k, lift, T) {
    const y = lift + 2.2 * k, p = Math.max(0.25, 4 * k * (1 - k));
    for (let i = 0; i < 6; i++) red.silk((u, o) => { const w = i * 1.05 + u * 1.4 + T * 5, r = 0.44 + 0.06 * Math.sin(u * 6 + i); o[0] = x + Math.cos(w) * r; o[1] = Math.max(0.04, y - 0.10 + 0.55 * u); o[2] = 0.05 + Math.sin(w) * r; }, (u) => 0.15 * (1 - 0.8 * u), p, i + 140, { fine: 1.6 });
    red.glow(x, Math.max(0.1, y), -0.1, 0.55, p * 0.45); fire.lamp(1, x, y + 0.2, -0.6, 2.4 * p, 'red');
  }
  /** It strikes the floor: a ring of light runs away from it */
  function ripple(x, k, T) { const r = 0.5 + 1.5 * (1 - (1 - k) ** 2); for (let i = 0; i < 8; i++) red.silk((u, o) => { const w = i * 0.785 + u * 1.0; o[0] = x + Math.cos(w) * r; o[1] = 0.05 + 0.03 * Math.sin(u * 9 + T * 6 + i); o[2] = Math.sin(w) * r * 0.8; }, 0.14 * (1 - k), (1 - k) * 1.3, i + 150, { fine: 1.5 }); }

  // ---- the dragon's way, measured from him, forward along x: out of the light above his shoulders, over to the rival, twice round from the feet up, and up behind the head
  const FAR = 1.8, WAY = [[-0.30, 1.95, 0.30], [-0.42, 2.45, 0.22], [-0.15, 2.92, 0.05], [0.42, 2.98, -0.16], [0.95, 2.45, -0.42], [1.22, 1.55, -0.56], [1.42, 0.82, -0.52]], TURNS = 2.1, WIDE = 0.45, FLOOR = 0.62, CROWN = 1.66;
  const path = [], length = [];
  {
    const put = (p) => { const q = path[path.length - 1], l = q ? Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) : 0; if (q && l < 1e-4) return; path.push(p); length.push((length[length.length - 1] || 0) + l); };
    const from = -2.2, round = (u) => { const w = from + u * TURNS * 2 * PI, r = WIDE * (1 + 0.10 * Math.sin(u * 5)); return [FAR + Math.cos(w) * r, FLOOR + (CROWN - FLOOR) * u, Math.sin(w) * r]; };
    const knots = [...WAY, ...Array.from({ length: 25 }, (_, i) => round(i / 24)), [FAR - 0.30, 2.10, 0.52], [FAR - 0.62, 2.52, 0.30], [FAR - 0.66, 2.86, 0.02], [FAR - 0.42, 3.02, -0.10]];
    for (let i = 0; i < knots.length - 1; i++) {
      const a = knots[Math.max(0, i - 1)], b = knots[i], c = knots[i + 1], d = knots[Math.min(knots.length - 1, i + 2)];
      for (let j = 0; j < 8; j++) { const t = j / 8, t2 = t * t, t3 = t2 * t; put([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); }
    }
    put([...knots[knots.length - 1]]);
  }
  const END = length[length.length - 1], aim = [0, 0, 0], jab = [0, 0, 0], bones = [0, 0, 0];
  const walk = (s, o) => { let a = 0, b = path.length - 1; s = clamp(s, 0, END); while (b - a > 1) { const c = a + b >> 1; if (length[c] > s) b = c; else a = c; } const k = (s - length[a]) / (length[b] - length[a]); for (let q = 0; q < 3; q++) o[q] = path[a][q] + (path[b][q] - path[a][q]) * k; return o; };
  /** how far its neck has come in frame t of the scene */
  const come = (t) => (t < 106 ? 2.05 * smooth(clamp((t - 90) / 14, 0, 1)) : lerp(2.05, END, smooth((t - 106) / 44)));
  function dragon(t, s, R, neck) {
    if (!court) return;
    if (t === null) { court.rest(); return; }
    const f = s.f, at = come(t), T = red.time, loose = smooth(clamp((t - 180) / 24, 0, 1)), strike = t < 160 ? -0.5 * smooth(clamp((t - 152) / 8, 0, 1)) : t < 168 ? lerp(-0.5, 1, clamp((t - 160) / 8, 0, 1) ** 2) : 1 - smooth(clamp((t - 180) / 10, 0, 1));
    const shake = t > 167 && t < 181 ? Math.sin((t - 167) * 1.35) * (1 - (t - 167) / 14) : 0, roar = clamp((t - 92) / 4, 0, 1) * (1 - clamp((t - 106) / 5, 0, 1));
    walk(at, aim); const hx = FAR + 0.02, hy = neck ? neck.y + 0.16 : 1.9;      // where its mouth has to be when it bites
    if (t < 168) { bones[0] = hx; bones[1] = hy; }
    // the head comes in from above and a little from the side the picture is taken from
    jab[0] = (bones[0] - 0.20 - aim[0]) * strike; jab[1] = (bones[1] + 0.26 - aim[1]) * strike + 0.10 * Math.max(0, -strike); jab[2] = (-0.06 - aim[2]) * strike + 0.12 * shake;
    const line = (x, o) => {
      walk(x, o); const w = clamp((x - at + 1.35) / 1.35, 0, 1), k = w * w * (3 - 2 * w), out = loose * 0.55 * clamp(x / 4, 0, 1), sway = 0.035 * Math.sin(x * 2.2 - T * 3.2) * clamp((at - x) * 2, 0, 1);
      o[0] += jab[0] * k + (o[0] - FAR) * out * (x > 5 ? 1 : 0.3) + sway; o[1] += jab[1] * k + 0.03 * Math.sin(x * 1.7 - T * 2.6) + 0.35 * loose * clamp((x - 5) / 4, 0, 1); o[2] += jab[2] * k + o[2] * out;
      o[0] = s.x + f * o[0]; return o;
    };
    const back = (p, o) => { const x = p[0] - s.x - f * FAR, z = p[2], r = Math.hypot(x, z) || 1, w = clamp((1.05 - r) * 3, 0, 1) * clamp((2.3 - p[1]) * 3, 0, 1); o[0] = x / r * w - f * 0.25 * (1 - w); o[1] = 1 - w * 0.9; o[2] = z / r * w; };
    // where it looks: ahead while it flies, at the rival once it is there, down into the bite
    const near = smooth(clamp((t - 138) / 12, 0, 1)), first = 1 - smooth(clamp((t - 104) / 8, 0, 1)), a = walk(Math.max(0, at - 0.12), [0, 0, 0]), go = [aim[0] - a[0], aim[1] - a[1], aim[2] - a[2]], gl = Math.hypot(...go) || 1, hold = Math.max(near, first), to = [FAR - aim[0] - jab[0], hy + 0.05 - aim[1] - jab[1], -aim[2] - jab[2] - 0.05], tl = Math.hypot(...to) || 1;
    if (first > near) { to[1] += 0.9; }
    const dir = [0, 1, 2].map((q) => lerp(go[q] / gl, to[q] / tl, hold)); dir[2] += shake * 0.35; dir[0] *= f;
    const gape = Math.max(0.10 + 0.05 * Math.sin(T * 5), roar, 0.45 * near * (t < 158 ? 1 : 0), t >= 154 && t < 167 ? smooth(clamp((t - 154) / 6, 0, 1)) : 0) * (t >= 167 && t < 184 ? 0.35 : 1);
    court.dragon({ line, at, back, dir, gape, gone: smooth(clamp((t - 188) / 28, 0, 1)), size: 1 });
    const mouth = court.mouth(); red.glow(mouth[0], mouth[1], mouth[2] - 0.12, 0.30, 0.55 * gape * (1 - loose)); fire.lamp(1, mouth[0], mouth[1] - 0.1, mouth[2] - 0.6, (1.2 + 2 * gape) * (1 - loose), 'red');
    // red light runs along its back
    if (heat > 0.05 && loose < 0.98) for (let i = 0; i < 6; i++) red.silk((u, o) => { const v = 0.12 + 0.86 * u, w = i * 1.05 + v * 16 + T * 5, r = 0.21 + 0.03 * Math.sin(u * 20 + i); court.along(v, o); o[0] += Math.cos(w) * r * 0.7; o[1] += Math.sin(w) * r; o[2] += Math.sin(w * 1.3) * r * 0.7; }, 0.06, 0.30 * clamp((at - 1) / 2, 0, 1) * (1 - loose), i + 300, { fine: 1.6 });
  }
  /** The light of the finisher: the serpents flow together, the dragon comes out of it; what is left of it flows back; the head that is not there */
  function rite(t, s, f, T, neck) {
    const go = smooth(clamp((t - 70) / 8, 0, 1)) * (1 - smooth(clamp((t - 98) / 10, 0, 1))), home = smooth(clamp((t - 194) / 8, 0, 1)) * (1 - smooth(clamp((t - 220) / 12, 0, 1))), px = s.x - f * 0.36, py = 2.3;
    if (go > 0.02) {
      for (const k of SIDES) { const q = serpents.points(k)?.[0]; if (q) for (let i = 0; i < 5; i++) red.silk((u, o) => { const w = i * 1.26 + u * 7 + T * 8, r = 0.10 * Math.sin(PI * clamp(u * 0.9 + 0.1, 0, 1)); o[0] = lerp(q[0], px, u) + Math.cos(w) * r; o[1] = lerp(q[1], py, u) + 0.22 * Math.sin(PI * u) + Math.sin(w) * r; o[2] = lerp(q[2], 0.26, u) + Math.sin(w * 0.8) * r; }, (u) => 0.13 * (0.5 + 0.8 * u), go * 1.2, i + (k === 'l' ? 260 : 270), { fine: 1.5 }); }
      for (let i = 0; i < 10; i++) red.silk((u, o) => { const w = i * 0.63 + u * 3.6 - T * 7, r = (0.62 - 0.42 * u) * go; o[0] = px + Math.cos(w) * r * 0.8; o[1] = py + Math.sin(w) * r; o[2] = 0.30 + 0.10 * Math.sin(w * 2); }, (u) => 0.20 * (1 - 0.6 * u), go * 1.1, i + 280, { fine: 1.5 });
      red.glow(px, py, 0.1, 0.75, go * 0.7); fire.lamp(1, px, py, -0.5, 4 * go, 'red');
    }
    if (home > 0.02) for (const k of SIDES) { const q = serpents.points(k)?.[2]; if (q) for (let i = 0; i < 5; i++) red.silk((u, o) => { const v = 1 - u, w = i * 1.26 + v * 6 - T * 7, r = 0.05 + 0.20 * v, e = clamp((t - 194) / 22, 0, 1), x = lerp(FAR, 0, e * 0.9) * v; o[0] = lerp(q[0], s.x + f * x, v) + Math.cos(w) * r * v; o[1] = q[1] + (0.55 * Math.sin(PI * v) + 0.1 * v) + Math.sin(w) * r * v; o[2] = q[2] * (1 - v * 0.4) + Math.sin(w * 0.9) * r * v; }, (u) => 0.14 * (0.4 + 0.8 * u), home * 1.1, i + (k === 'l' ? 260 : 270), { fine: 1.5 }); }
    if (eaten && neck) { const k = Math.max(1 - (t - 168) / 26, 0.35); for (let i = 0; i < 5; i++) red.silk((u, o) => { const w = i * 1.26 + u * 4 + T * 9, r = 0.05 + 0.07 * u; o[0] = neck.x + Math.cos(w) * r; o[1] = neck.y + 0.02 + u * (0.14 + 0.35 * Math.max(0, k - 0.35)); o[2] = neck.z + Math.sin(w) * r; }, (u) => 0.09 * (1 - 0.7 * u), k * 1.4, i + 310, { fine: 1.4 }); red.glow(neck.x, neck.y + 0.05, neck.z - 0.05, 0.20, k); }
  }
  /** Bitten off, and grown again out of red light when the rival lives on: the scene takes its health at the very end, so it is known before */
  function headless(node, k) { if (!node) return; if (eaten && eaten !== node) whole(); eaten = node; node.scaling.setAll(Math.max(0.001, k)); }
  function whole() { if (eaten) eaten.scaling.setAll(1); eaten = null; }

  const acts = { l: {}, r: {} }, coils = { l: { a: [0, 0, 0], b: [0, 0, 0], r: 0.09, turns: 1.4 }, r: { a: [0, 0, 0], b: [0, 0, 0], r: 0.11, turns: 1.4 } };
  const clear = (a) => { a.k = a.draw = a.rear = a.gone = 0; a.to = a.coil = null; a.floor = false; a.open = undefined; };
  const look = { x: 0, y: 0, z: 0 };
  const part = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  /** winds the serpent of this side round a limb of the rival */
  function hold(side, V, p, q, k, r = 0.10) {
    const a = V?.[p]?.getAbsolutePosition(), b = V?.[q]?.getAbsolutePosition(); if (!a || !b || k <= 0) return false;
    const c = coils[side], A = acts[side]; c.a[0] = a.x; c.a[1] = a.y; c.a[2] = a.z; c.b[0] = b.x; c.b[1] = b.y; c.b[2] = b.z; c.r = r; A.k = k; A.to = c.a; A.coil = c; A.open = 0.3; return true;
  }

  return {
    meshes: court?.meshes || [],
    update({ s, opp, rival, dist, clip, hidden, frozen, dtFrames, index, pr }) {
      const feast = clip?.id === 'za_feast';
      if (eaten && !feast && !(opp?.hp <= 0)) whole();      // the head he ate is there again as soon as the scene is over, unless it was the end
      if (hidden) { court?.hide(); return; }
      mane.update(dtFrames / 60, frozen);
      for (const n of nodes) n.computeWorldMatrix(true);
      const m = s.st === 'atk' ? moveData(s.ch, s.mv) : null, t = s.t, f = s.f, T = red.time, R = rival;
      const chest = R?.spine_03?.getAbsolutePosition(), neck = R?.neck_01?.getAbsolutePosition(), ox = chest ? chest.x : opp ? opp.x : s.x + f * 2, oy = chest ? chest.y : 1.25, oz = chest ? chest.z : 0;
      look.x = ox; look.y = neck ? neck.y + 0.08 : 1.5; look.z = oz;
      for (const k of SIDES) clear(acts[k]);
      let lit = 0, tied = 0, seat = 0, high = 0, beast = null;
      const lead = clip?.f ?? t, running = clip?.id === 'za_run', grabbing = clip?.id === 'za_grab' && s.st === 'throwing';
      // ---- what the serpents do
      const wide = (side) => (side === 'l' ? -1 : 1);
      const bite = (a, side, k, draw, height) => {
        a.k = k; a.draw = draw; a.open = clamp(draw * 1.2 + (k > 0 && k < 0.97 ? 1 : 0), 0, 1) * (k > 0.97 ? 0.25 : 1);
        const far = m?.reach ? m.reach[1] + 0.05 : 2, d = clamp(dist - 0.10, 0.45, far);
        a.to = [s.x + f * d, height, (dist < far + 0.2 ? oz : 0) + wide(side) * 0.07];
      };
      if (m && !m.ult && SNAKES[s.mv]) {
        const end = m.s + m.a, back = Math.max(8, (m.r || 14) * 0.42), near = dist < (m.reach?.[1] || 1) + 0.3;
        for (const side in SNAKES[s.mv]) {
          const [way, late = 0] = SNAKES[s.mv][side], a = acts[side], z = wide(side), out = part(t, m.s - 4 + late, m.s + late), k = out * out * (1 - smooth(part(t, end, end + back))), draw = smooth(part(t, 0, m.s * 0.55)) * (1 - out);
          const body = near ? clamp(oy + 0.08, 0.35, 2.4) : s.y + 1.3, go = part(t, m.s - 3, end + 1);
          if (way === 'prop') {      // against the floor, wide on both sides, from the moment he leaves it
            const up = smooth(part(t, m.s * (s.mv === 'wrath' ? 0.55 : 0.3), m.s * 0.9)) * (1 - smooth(part(t, end + (m.r || 8) * 0.35, end + (m.r || 8) * 0.8)));
            a.k = up; a.to = [s.x - f * (s.mv === 'wrath' ? 0.05 : 0.30), 0.07, z * 0.46]; a.open = 0.15; continue;
          }
          if (way === 'hold') {
            const on = smooth(part(t, 1, 6)) * (1 - smooth(part(t, end + 2, end + 9)));
            if (near && hold(side, R, 'lowerarm_r', 'hand_r', on, 0.085)) continue;
          }
          if (way === 'drag' && t >= m.s - 5 && opp && (opp.st === 'hit' || t < m.s) && near) {
            if (hold(side, R, 'lowerarm_' + side, 'hand_' + side, smooth(part(t, m.s - 5, m.s)) * (1 - smooth(part(t, end + 7, end + 15))), 0.09)) { tied = 0.5 * acts[side].k; continue; }
          }
          if (way === 'ring') {      // both heads run once round him, each on its own side of the circle
            const w = (side === 'l' ? 0 : PI) + lerp(-1.6, 4.9, smooth(part(t, m.s - 4, end + 5))), kk = smooth(part(t, m.s - 6, m.s)) * (1 - smooth(part(t, end + 4, end + 12)));
            a.k = kk; a.draw = draw * 0.6; a.open = 1; a.to = [s.x + f * Math.cos(w) * 1.3, 1.22 + 0.08 * Math.sin(w * 2), Math.sin(w) * 0.95]; continue;
          }
          bite(a, side, k, draw, way === 'head' && near && neck ? clamp(neck.y + 0.12, 0.5, 2.5) : body);
          if (way === 'up') {
            const climb = part(t, m.s, end + 4); a.to[1] = s.y + lerp(0.95, 1.95, climb); a.to[0] = s.x + f * (clamp(dist, 0.5, 0.95) + 0.1 - 0.2 * climb); a.rear = smooth(part(t, m.s, end)) * (1 - part(t, end + 6, end + 20));
          } else if (way === 'fall') { a.rear = smooth(part(t, 2, m.s * 0.6)) * (1 - out); a.draw *= 0.3; a.to[1] = lerp(2.0, body - 0.05, out); } 
          else if (way === 'side') a.to[2] += lerp(-0.75, 0.30, smooth(go)); else if (way === 'cut') a.to[2] += lerp(0.75, -0.30, smooth(go));
          else if (way === 'jaw') a.to[1] += lerp(-0.38, -0.05, out); else if (way === 'maw') a.to[1] += lerp(0.52, 0.10, out);
          else if (way === 'floor' || way === 'reins' || way === 'low') {
            a.floor = true; a.to[1] = 0.10; a.draw *= 0.4;
            if (way === 'low') a.to[2] = lerp(-0.6, 0.45, smooth(go));
            else { a.to[2] = z * (way === 'reins' ? 0.14 : 0.04); if (way === 'reins') a.to[0] -= f * 0.32 * smooth(part(t, m.s + 1, end + 2)); }
          }
        }
        lit = s.mv === 'strike' || s.mv === 'bothfangs' ? 1.1 : 0.8;
        if (running) for (const k of SIDES) { const a = acts[k]; a.k = 0.62; a.draw = 0; a.to = [s.x + f * 0.72, 1.55 + 0.05 * Math.sin(t * 0.6 + wide(k)), wide(k) * 0.24]; a.open = 1; }
      } else if (running) {
        // They fly ahead of him with open mouths
        for (const k of SIDES) { const a = acts[k]; a.k = 0.66; a.to = [s.x + f * 0.75, 1.55 + 0.05 * Math.sin(t * 0.6 + wide(k)), wide(k) * 0.24]; a.open = 1; } lit = 0.7;
      } else if (grabbing) {
        // One takes the wrist and the other the ankle; light ties the other two. Five times against the floor, then over his head, and they let go
        const on = smooth(part(lead, 3, 10)) * (1 - smooth(part(lead, GO - 1, GO + 6))); let blow = 0; for (const x of SLAMS) blow = Math.max(blow, 1 - Math.abs(lead - x) / 8);
        hold('l', R, 'lowerarm_l', 'hand_l', on, 0.085); hold('r', R, 'calf_r', 'foot_r', on, 0.10);
        tied = smooth(part(lead, 8, 14)) * (1 - smooth(part(lead, GO, GO + 9))); lit = (0.4 + 0.9 * blow) * tied;
        const proud = smooth(part(lead, 160, 176)) * (1 - part(lead, 184, 196)); for (const k of SIDES) if (proud) acts[k].rear = proud;
      } else if (feast) {
        // They watch, melt off his shoulders, and are the dragon; when it is gone they grow again where they were
        const away = smooth(part(lead, 74, 92)) * (1 - smooth(part(lead, 208, 230))), proud = smooth(part(lead, 44, 60)) * (1 - part(lead, 74, 90)) + smooth(part(lead, 212, 228)) * (1 - part(lead, 234, 246));
        for (const k of SIDES) { acts[k].gone = away; acts[k].rear = proud; if (lead > 50 && lead < 90 || lead > 214 && lead < 232) acts[k].open = 1; }
        tied = (0.55 + 0.5 * Math.max(0, 1 - Math.abs(lead - 56) / 8, 1 - Math.abs(lead - 70) / 8)) * (1 - smooth(part(lead, 176, 188))); lit = 0.6;
        seat = 1 - smooth(part(lead, 230, 244)); high = 1; beast = lead > 88 && lead < 220 ? lead : null;
      } else if (s.st === 'intro') { const up = smooth(part(t, 14, 30)) * (1 - 0.8 * smooth(part(t, 46, 60))); for (const k of SIDES) { acts[k].rear = up; acts[k].draw = 0.5 * (1 - smooth(part(t, 8, 26))); if (t > 22 && t < 46) acts[k].open = 0.95; } }
      else if (s.st === 'win') { const up = smooth(part(t, 16, 40)); seat = smooth(part(t, 4, 20)); high = 1; for (const k of SIDES) { acts[k].rear = up; if (Math.sin(t * 0.045 + (k === 'l' ? 0 : 2)) > 0.55) acts[k].open = 0.95; } }
      else if (s.st === 'getup') { const push = smooth(part(t, 1, 6)) * (1 - smooth(part(t, 15, 23))); for (const k of SIDES) { acts[k].k = push; acts[k].to = [s.x - f * 0.55, 0.07, wide(k) * 0.38]; } }
      else if (s.st === 'hit' || s.st === 'cin' || s.st === 'fly' || s.st === 'thrown') for (const k of SIDES) { acts[k].draw = 0.3; acts[k].open = 0.9; }
      // Guard: his arms stay down, the two of them cross in front of him
      const guards = s.st === 'block' || s.st === 'bstun' || s.st === 'cblock' || s.st === 'cbstun', low = s.st[0] === 'c' && guards, struck = s.st === 'bstun' || s.st === 'cbstun' ? 1 - part(t, 0, 12) : 0;
      guarded = guards ? Math.min(1, guarded + dtFrames / 5) : 0;
      if (guards) for (const k of SIDES) { const a = acts[k], z = wide(k); a.k = 0.94 * smooth(guarded); a.to = [s.x + f * (0.50 - 0.10 * struck + (k === 'l' ? 0.05 : 0)), (low ? 0.62 : 1.02) + 0.02 * Math.sin(t * 0.12 + z), -z * 0.24]; a.open = 0.25 + 0.7 * struck; lit = 0.35 + 0.8 * struck; }
      // ---- his throne: under him in every low stance and blow, thrown down behind him before the finisher
      const call = m?.ult && !feast;
      if (call) { seat = part(t, 4, 9) * (1 - smooth(part(t, m.s + m.a + 14, m.s + m.a + 30))); high = 1; }
      else if (!feast && s.st !== 'win') seat = s.st === 'crouch' && t > 3 || low || m && t < (LOW[s.mv] || 0) ? 1 : 0;
      if (feast || call || s.st === 'win') sat = seat; else sat = clamp(sat + clamp(seat - sat, -dtFrames / 10, dtFrames / 7), 0, 1);
      if (seat > 0.02) deep = high; if (s.st === 'ko' || s.st === 'fly' || s.st === 'thrown' || s.st === 'cin') sat = 0;
      const hung = call ? 1.5 * (1 - part(t, 8, 13) ** 2) : 0; court?.throne(s.x + f * (deep ? 0.185 : 0.135), 0, f, (deep ? 0 : -0.09) + hung, sat);
      dragon(beast, s, R, neck);
      const down = s.st === 'ko' || s.st === 'down';
      serpents.update({ dt: dtFrames, still: frozen, look: down ? null : look, acts, limp: down ? smooth(part(t, 4, 26)) * (s.st === 'ko' ? 1 : 0.6) : 0, f });

      // ---- the red light
      heat = lerp(heat, frozen ? 0 : s.st === 'ko' ? 0 : s.st === 'down' || s.st === 'thrown' ? 0.35 : 1, 1 - Math.pow(0.88, dtFrames));
      const jumped = Math.abs(s.x - seen) > 0.6; if (dtFrames > 0) wind = lerp(wind, jumped ? 0 : (s.x - seen) / Math.max(0.5, dtFrames), 1 - Math.pow(0.85, dtFrames)); seen = s.x;
      for (const A of arms) {
        follow(A, s, jumped);
        const uses = m && !m.ult && HANDS[s.mv]?.includes(A.s), strong = STRONG.has(s.mv), end = m ? m.s + m.a : 0;
        let want = uses ? smooth(part(t, m.s * 0.15, m.s * 0.8)) * (1 - smooth(part(t, end + 4, end + 18))) * (strong ? 1 : 0.55) : 0;
        if (feast) want = A.s === 'r' ? Math.max(0.9 * (1 - smooth(part(lead, 72, 84))), smooth(part(lead, 154, 162)) * (1 - smooth(part(lead, 178, 192)))) : 0.6 * smooth(part(lead, 88, 96)) * (1 - part(lead, 110, 122));
        else if (call) want = A.s === 'r' ? 0.9 * smooth(part(t, 2, 8)) * (1 - part(t, m.s + m.a + 6, m.s + m.a + 20)) : 0; else if (grabbing) want = 0.8 * tied; else if (s.st === 'intro') want = 0.7 * smooth(part(t, 24, 34)) * (1 - part(t, 50, 60)); else if (s.st === 'win') want = 0.45 * smooth(part(t, 14, 30));
        A.k = lerp(A.k, want, 1 - Math.pow(0.55, dtFrames));
        if (heat < 0.05) continue;
        const p = A.p, big = A.k > 0.42;
        fist(A, heat * (0.42 + 0.85 * A.k) * fire.flicker(), big, T);
        if (uses && t > m.s - 4 && t < end + 5 && !frozen) wake(A, heat * (strong ? 1.15 : 0.7), strong ? 0.15 : 0.085);
        fire.lamp(A.k > 0.5 ? 1 : index, p[0] + f * 0.05, p[1], p[2] - 0.25, heat * (0.16 + 2.2 * A.k * A.k) * fire.flicker(), 'red');
      }
      // The third serpent on its way: it winds as it flies
      for (const p of pr || []) if (p.o === index && p.k === 'naja') {
        const k = smooth(part(p.a, 0, 4));
        lightSnake((u, o) => { const b = 1 - u, w = b * 7.5 + p.a * 0.42; o[0] = p.x + p.f * (0.05 - b * 1.25 * k); o[1] = p.y + 0.11 * Math.sin(w) * (0.35 + b); o[2] = 0.15 * Math.cos(w * 0.8) * (0.3 + b); }, 0.068, 1.25, 0.55 + 0.45 * Math.sin(p.a * 0.5), T, 180);
        fire.lamp(1, p.x, p.y, -0.5, 3.4, 'red');
      }
      if (heat < 0.05 || frozen) return;
      for (const k of SIDES) { const a = acts[k], w = a.to && s.st !== 'getup' ? a.k * lit : 0; along(k, w * heat, T, tied ? 3 : 5); if (w > 0.3 && !a.coil) fire.lamp(1, a.to[0] - f * 0.25, a.to[1], -0.45, 1.6 * w, 'red'); }
      bonds(R, tied * heat, T);
      if (tied > 0.3) fire.lamp(1, ox - f * 0.2, oy, oz - 0.5, 0.8 + 1.6 * lit * (grabbing ? 1 : 0.5), 'red');
      if (sat > 0.02 && sat < 0.98 || hung > 0) embers(s.x - f * 0.05, sat, hung, T);
      if (call && t > 12 && t < 32) ripple(s.x, part(t, 12, 30), T);
      if (sat > 0.1 && !beast) fire.lamp(1, s.x + f * 0.15, 1.5, -0.8, 0.9 * sat, 'red');
      if (feast && lead >= 168) headless(R?.head, opp?.hp > FEAST.blow.dmg ? smooth(part(lead, 224, 242)) : 0); else if (feast) whole();
      if (feast) rite(lead, s, f, T, neck);
      else if (eaten && neck) red.glow(neck.x, neck.y + 0.04, neck.z - 0.08, 0.16, 0.45);
      // His cape is there only when it has something to do: he runs, he turns his back, he takes his seat
      const turned = s.mv === 'round' && m, bare = running || s.mv === 'charge' && m && t > 6 && t < m.s + m.a + 8;
      const show = turned ? smooth(part(t, 2, 9)) * (1 - smooth(part(t, m.s + m.a + 9, m.s + m.a + m.r - 2))) : bare ? 1 : grabbing ? smooth(part(lead, 138, 148)) * (1 - smooth(part(lead, 180, 194))) : s.st === 'intro' ? 1 - smooth(part(t, 34, 54)) : 0;
      cape = lerp(cape, show, 1 - Math.pow(0.7, dtFrames)); mantle(cape * heat, turned ? 1 : 0, turned ? -f : f, T);
      if (!m || m.ult) return;
      const end = m.s + m.a;
      if (s.mv === 'crescent') {
        // A ring of light that the two heads leave behind them
        const k = smooth(part(t, m.s - 4, m.s)) * (1 - smooth(part(t, end, end + 12))), turn = lerp(-1.6, 4.9, smooth(part(t, m.s - 4, end + 5)));
        for (let i = 0; i < 12 && k > 0.02; i++) {
          const o0 = i & 1 ? PI : 0, r = 1.16 + 0.05 * i, y = 1.16 + 0.06 * Math.sin(i * 2.2);
          red.silk((u, o) => { const w = turn + o0 - 2.5 * (1 - u), q = r + 0.05 * Math.sin(u * 7 + i + T * 6); o[0] = s.x + f * Math.cos(w) * q; o[1] = y + 0.08 * Math.sin(w * 2) + 0.03 * Math.sin(u * 9 + i * 2); o[2] = Math.sin(w) * q * 0.74; }, (u) => 0.15 * (0.25 + u), k * 1.1, i + 40, { fine: 1.7 });
        }
        fire.lamp(1, s.x + f * Math.cos(turn) * 1.3, 1.2, Math.sin(turn) * 0.8 - 0.3, 3 * k, 'red');
      } else if (s.mv === 'fountain') {
        const x = s.x + f * clamp(dist, m.reach[0] + 0.4, m.reach[1]), warn = smooth(part(t, 8, m.s)) * (1 - part(t, m.s, m.s + 6)), k = smooth(part(t, m.s - 2, m.s + 2)) * (1 - smooth(part(t, end, end + 13))), high = 2.5 * (1 - (1 - part(t, m.s - 2, m.s + 6)) ** 2.5);
        if (warn > 0.02) for (let i = 0; i < 5; i++) red.silk((u, o) => { const w = i * 1.26 + u * 1.9 + T * 5, r = 0.55 * (1.15 - 0.5 * warn) * (1 - 0.25 * u); o[0] = x + Math.cos(w) * r; o[1] = 0.04 + 0.06 * u; o[2] = Math.sin(w) * r * 0.75; }, 0.09, warn * 0.9, i + 60, { fine: 1.5 });
        if (k > 0.02) { pillar(x - 0.26, 0.10, high, k, T, 1); pillar(x + 0.26, -0.12, high * 0.88, k, T, 4); }
        fire.lamp(1, x, 0.6, -0.55, 1.1 * warn + 5.5 * k, 'red');
      } else if (s.mv === 'crawl') {
        // Out of his sleeve, down his arm and along the floor
        const go = part(t, m.s - 1, end - 1), k = smooth(part(t, m.s - 2, m.s + 1)) * (1 - smooth(part(t, end, end + 12))), head = lerp(0.62, m.reach[1] + 0.05, go), tail = Math.max(0.5, head - 1.5);
        lightSnake((u, o) => { const d = lerp(tail, head, u), w = d * 6.2 - T * 3; o[0] = s.x + f * d; o[1] = 0.09 + (u > 0.8 ? (u - 0.8) * 0.8 : 0); o[2] = -0.02 + 0.17 * Math.sin(w) * (1 - 0.5 * u); }, 0.075, k * 1.25, 0.8, T, 220);
        fire.lamp(1, s.x + f * head, 0.35, -0.45, 3.8 * k, 'red');
      } else if (s.mv === 'wrath' || s.mv === 'wakeRise') {
        const k = smooth(part(t, m.s - 3, m.s + 1)) * (1 - smooth(part(t, end + 2, end + 16)));
        for (let i = 0; i < 9 && k > 0.02; i++) red.silk((u, o) => { const w = i * 0.7 + u * 4.8 + T * 6 * f, r = 0.42 + 0.22 * u + 0.05 * (i % 3); o[0] = s.x + Math.cos(w) * r; o[1] = s.y + 0.1 + u * 1.9 * k; o[2] = Math.sin(w) * r * 0.8; }, (u) => 0.17 * (1 - 0.5 * u), k * 1.05, i + 80, { fine: 1.7 });
        fire.lamp(1, s.x + f * 0.3, s.y + 1, -0.7, 3.4 * k, 'red');
      } else if (s.mv === 'loose') {
        // It wakes on his shoulder, runs down the arm, and is gone
        const k = smooth(part(t, 5, 13)) * (1 - part(t, m.s, m.s + 3)), q = serpents.points('r')?.[5], h = arms[0].p;
        if (q && k > 0.02) lightSnake((u, o) => { const e = part(t, 12, m.s), b = lerp(u * 0.9, 0.35 + u * 0.75, e); o[0] = lerp(q[0], h[0] + f * 0.12, b); o[1] = lerp(q[1], h[1] + 0.05, b) + 0.10 * Math.sin(b * PI) + 0.03 * Math.sin(u * 8 + t * 0.6); o[2] = lerp(q[2], h[2], b) + 0.04 * Math.sin(u * 7 + t * 0.5); }, 0.05, k * 1.1, 0.4, T, 180);
      } else if (s.mv === 'riposte') {
        const k = smooth(part(t, m.s - 2, m.s + 1)) * (1 - part(t, m.s + 3, m.s + 12)); if (k > 0.02) { red.glow(ox - f * 0.1, neck ? neck.y + 0.1 : 1.6, oz - 0.2, 0.55, k); fire.lamp(1, ox - f * 0.3, 1.6, -0.5, 4 * k, 'red'); }
      }
    },
    release() { whole(); court?.hide(); heat = 1; wind = cape = guarded = sat = deep = 0; for (const A of arms) { A.k = 0; A.past.length = 0; } mane.reset(); serpents.reset(); },
  };
}
