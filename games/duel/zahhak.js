// Zahhak: the king of the old legend with a serpent on each shoulder. Bare to the waist, gold pauldrons, a lion on the belt. He stands
// straight and hardly moves: the open hand commands, the serpents bite, hold and lift (serpent.js, table SNAKES below). A silk of red light
// (redlight.js) lives on his hands and along a serpent that strikes; it also makes what he calls up: the serpent he throws, his cape when
// he runs or turns his back, the throne and the great serpent of the finisher. No smoke and no flames.
// Look: the owner's concept sheets. Model: art/zahhak/make.sh · moves: art/moves11/zahhak.py
import { ownTable } from './moves.js';
import { GETUP, moveData } from './sim.js';
import { createMane } from './mane.js';
import { createSerpents } from './serpent.js';
import { createFistlight } from './fistlight.js';
import { clamp, defineKind, lerp, smooth, withParents } from './rig.js';

const DIR = '/games/duel/assets/zahhak/', PI = Math.PI;

// Shipped with the app, like Kaveh: not part of the downloadable packs.
export async function loadZahhak() {
  const [glb, cloth] = await Promise.all(['zahhak.glb', 'zahhak2.jpg'].map(async (f) => {
    const r = await fetch(DIR + f);
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return r.arrayBuffer();
  }));
  return { glb, cloth };
}

const ATK = ownTable('za_', 'jab jab2 hook cross crossEnd kick round cjab lowkick sweep verdict stepkick stepEnd shin trample fang fang2 bothfangs '
  + 'dashatk dashkick apunch abite akick wakeLow riposte loose strike fountain crawl crescent plunge', {
  upper: { clip: 'za_upper', reach: 0.75 }, verdictEnd: { clip: 'za_verdictEnd', reach: 0.8 }, rearing: { clip: 'za_rearing', reach: 0.8 },
  wakeRise: { clip: 'za_wakeRise', reach: 0.75 }, wrath: { clip: 'za_wrath', reach: 0.75 },
  // Long strides that become a run
  charge: { clip: 'za_charge', reach: 0.9, run: [7, 18] }, ult: { clip: 'za_ult', run: [9, 46] },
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
  look: (body) => kingLook(body, fire, red),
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
const HANDS = { hook: 'l', cross: 'r', crossEnd: 'l', upper: 'lr', verdict: 'r', verdictEnd: 'r', apunch: 'r', charge: 'r', crawl: 'r', fountain: 'lr', loose: 'l', wrath: 'lr', crescent: 'lr', stepEnd: 'r' };
const STRONG = new Set(['crossEnd', 'verdict', 'verdictEnd', 'charge', 'fountain', 'crawl', 'wrath', 'loose']);
// What the serpents do in a blow: side → [what, frames after the others]
//   bite: straight at the chest · head: at the face · up: from below past the chin · fall: from above, with the palm · side: whips across from the outside
//   floor: along the ground to the feet · reins: the same, and pulled back · low: along the floor in an arc · prop: against the floor, they carry him
//   jaw, maw: the lower and the upper half of one bite · ring: round him · hold: winds round the rival's wrist
const SNAKES = {
  jab: { l: ['head'] }, jab2: { r: ['head'] }, hook: { l: ['side'] }, cjab: { l: ['bite'] }, round: { l: ['head', 0], r: ['bite', 1] }, stepEnd: { r: ['bite'] },
  fang: { l: ['bite'] }, fang2: { r: ['bite'] }, bothfangs: { l: ['jaw'], r: ['maw'] }, rearing: { l: ['up', 0], r: ['up', 1] }, upper: { l: ['up', 0], r: ['up', 0] }, verdictEnd: { l: ['up', 1], r: ['up', 0] },
  verdict: { l: ['fall', 1], r: ['fall', 0] }, lowkick: { l: ['floor'] }, sweep: { l: ['reins'], r: ['reins'] }, trample: { l: ['prop'], r: ['prop'] }, wakeRise: { l: ['up', 0], r: ['up', 0] }, wakeLow: { l: ['low'] },
  dashatk: { l: ['bite', 0], r: ['head', 0] }, abite: { l: ['bite', 0], r: ['bite', 1] }, strike: { l: ['bite'] }, charge: { l: ['bite', 0], r: ['head', 1] }, crescent: { l: ['ring'], r: ['ring'] }, wrath: { l: ['prop'], r: ['prop'] },
  plunge: { l: ['bite', 0], r: ['bite', 2] }, riposte: { l: ['hold'], r: ['head'] },
};
// The limbs of a rival, as lines a coil can wind round
const LIMBS = [['lowerarm_l', 'hand_l'], ['lowerarm_r', 'hand_r'], ['calf_l', 'foot_l'], ['calf_r', 'foot_r']];

function kingLook({ B, N, outer }, fire, red) {
  const mane = createMane(B, N, LOCKS, BODY), serpents = createSerpents(B, N, SNAKE);
  const SIDES = ['l', 'r'], nodes = withParents(N, ['lowerarm_l', 'lowerarm_r', 'middle_01_l', 'middle_01_r', 'spine_03', 'head']);
  const { arms, follow, fist, wake, pillar } = createFistlight(N, red);
  let heat = 1, seen = 0, wind = 0, cape = 0, guarded = 0;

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
  /** The throne: a high back that ends in two serpents, a seat and two arms */
  function throne(x, f, k, T) {
    if (k < 0.03) return;
    const up = 1 - (1 - k) ** 2;
    for (let i = 0; i < 9; i++) { const v = i / 4 - 1, h = (1.95 - 0.42 * v * v) * up; red.silk((u, o) => { o[0] = x - f * (0.34 + 0.16 * u); o[1] = u * h; o[2] = 0.14 + v * (0.34 + 0.20 * u * u) + 0.02 * Math.sin(u * 9 + T * 4 + i); }, (u) => 0.13 + 0.05 * u, k * 0.85, i + 140, { fine: 1.8 }); }
    for (let i = 0; i < 4; i++) red.silk((u, o) => { o[0] = x + f * (0.24 - 0.17 * i); o[1] = 0.50 + 0.02 * Math.sin(u * 7 + T * 3 + i); o[2] = 0.14 + (u - 0.5) * 0.78; }, 0.17, k * 0.8, i + 150, { fine: 1.6 });
    for (const d of [-1, 1]) for (let i = 0; i < 3; i++) red.silk((u, o) => { const w = u * 2.6; o[0] = x - f * 0.34 + f * (u < 0.75 ? u * 0.95 : 0.71); o[1] = (u < 0.75 ? 0.80 + 0.03 * Math.sin(w * 3 + i) : 0.80 - (u - 0.75) * 3.1) * up; o[2] = 0.14 + d * (0.42 + 0.02 * i); }, 0.10, k * 0.9, i + 154 + d, { fine: 1.4 });
    // the two serpents of the crest
    for (const d of [-1, 1]) for (let i = 0; i < 3; i++) red.silk((u, o) => { const w = u * 4.4; o[0] = x - f * (0.50 - 0.22 * u); o[1] = (1.62 + 0.42 * Math.sin(w * 0.55)) * up; o[2] = 0.14 + d * (0.50 + 0.20 * Math.sin(w) - 0.10 * u) + 0.02 * i; }, (u) => 0.11 - 0.05 * u, k * 1.1, i + 160 + d, { fine: 1.3 });
    red.glow(x - f * 0.3, 1.1 * up, 0.1, 1.0, k * 0.28);
  }

  const acts = { l: {}, r: {} }, coils = { l: { a: [0, 0, 0], b: [0, 0, 0], r: 0.09, turns: 1.4 }, r: { a: [0, 0, 0], b: [0, 0, 0], r: 0.11, turns: 1.4 } };
  const clear = (a) => { a.k = a.draw = a.rear = 0; a.to = a.coil = null; a.floor = false; a.open = undefined; };
  const look = { x: 0, y: 0, z: 0 };
  const part = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  /** winds the serpent of this side round a limb of the rival */
  function hold(side, V, p, q, k, r = 0.10) {
    const a = V?.[p]?.getAbsolutePosition(), b = V?.[q]?.getAbsolutePosition(); if (!a || !b || k <= 0) return false;
    const c = coils[side], A = acts[side]; c.a[0] = a.x; c.a[1] = a.y; c.a[2] = a.z; c.b[0] = b.x; c.b[1] = b.y; c.b[2] = b.z; c.r = r; A.k = k; A.to = c.a; A.coil = c; A.open = 0.3; return true;
  }

  return {
    meshes: [],
    update({ s, opp, rival, dist, clip, hidden, frozen, dtFrames, index, pr }) {
      if (hidden) return;
      mane.update(dtFrames / 60, frozen);
      for (const n of nodes) n.computeWorldMatrix(true);
      const m = s.st === 'atk' ? moveData(s.ch, s.mv) : null, t = s.t, f = s.f, T = red.time, R = rival;
      const chest = R?.spine_03?.getAbsolutePosition(), neck = R?.neck_01?.getAbsolutePosition(), ox = chest ? chest.x : opp ? opp.x : s.x + f * 2, oy = chest ? chest.y : 1.25, oz = chest ? chest.z : 0;
      look.x = ox; look.y = neck ? neck.y + 0.08 : 1.5; look.z = oz;
      for (const k of SIDES) clear(acts[k]);
      let lit = 0, tied = 0, seat = 0;
      const lead = clip?.f ?? t, running = clip?.id === 'za_run', grabbing = clip?.id === 'za_grab' && s.st === 'throwing', feast = clip?.id === 'za_feast';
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
          if (way === 'ring') {      // both heads run once round him, each on its own side of the circle
            const w = (side === 'l' ? 0 : PI) + lerp(-1.6, 4.9, smooth(part(t, m.s - 4, end + 5))), kk = smooth(part(t, m.s - 6, m.s)) * (1 - smooth(part(t, end + 4, end + 12)));
            a.k = kk; a.draw = draw * 0.6; a.open = 1; a.to = [s.x + f * Math.cos(w) * 1.3, 1.22 + 0.08 * Math.sin(w * 2), Math.sin(w) * 0.95]; continue;
          }
          bite(a, side, k, draw, way === 'head' && near && neck ? clamp(neck.y + 0.12, 0.5, 2.5) : body);
          if (way === 'up') {
            const climb = part(t, m.s, end + 4); a.to[1] = s.y + lerp(0.95, 1.95, climb); a.to[0] = s.x + f * (clamp(dist, 0.5, 0.95) + 0.1 - 0.2 * climb); a.rear = smooth(part(t, m.s, end)) * (1 - part(t, end + 6, end + 20));
          } else if (way === 'fall') { a.rear = smooth(part(t, 2, m.s * 0.6)) * (1 - out); a.draw *= 0.3; a.to[1] = lerp(2.0, body - 0.05, out); } 
          else if (way === 'side') a.to[2] += lerp(-0.75, 0.30, smooth(go));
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
        // One takes the wrist and the other the ankle; light ties the other two. They lift, strike down twice and let go
        const on = smooth(part(lead, 3, 10)) * (1 - smooth(part(lead, 139, 146)));
        hold('l', R, 'lowerarm_l', 'hand_l', on, 0.085); hold('r', R, 'calf_r', 'foot_r', on, 0.10);
        tied = smooth(part(lead, 8, 14)) * (1 - smooth(part(lead, 138, 146))); lit = 0.35 + 0.8 * Math.max(0, 1 - Math.abs(lead - 88) / 9, 1 - Math.abs(lead - 116) / 9);
        const proud = smooth(part(lead, 148, 164)) * (1 - part(lead, 168, 176)); for (const k of SIDES) if (proud) acts[k].rear = proud;
      } else if (feast) {
        const once = (a, b) => { const o = part(lead, a - 5, a); return o * o * (1 - smooth(part(lead, b - 9, b))); };
        const hit = (side, a, b, h) => { bite(acts[side], side, once(a, b), smooth(part(lead, a - 16, a - 6)) * (1 - part(lead, a - 5, a)), h); };
        // From above, on both shoulders: down on your knees. Then one after the other, behind his back
        if (lead < 48) for (const k of SIDES) { hit(k, 30, 47, lerp(2.0, oy + 0.16, part(lead, 25, 30))); acts[k].to[2] += wide(k) * 0.10; }
        else if (lead < 68) hit('l', 60, 70, oy + 0.10); else if (lead < 88) hit('r', 74, 87, oy + 0.12);
        lit = 0.8; tied = smooth(part(lead, 104, 118)) * (1 - smooth(part(lead, 156, 164))) * (0.75 + 0.6 * Math.max(0, 1 - Math.abs(lead - 141) / 9));
        seat = smooth(part(lead, 78, 96)) * (1 - smooth(part(lead, 194, 204)));
        const proud = smooth(part(lead, 94, 110)); for (const k of SIDES) if (proud) { acts[k].rear = proud * 0.8; if (lead > 136 && lead < 176) acts[k].open = 1; }
      } else if (s.st === 'intro') { const up = smooth(part(t, 14, 30)) * (1 - 0.8 * smooth(part(t, 46, 60))); for (const k of SIDES) { acts[k].rear = up; acts[k].draw = 0.5 * (1 - smooth(part(t, 8, 26))); if (t > 22 && t < 46) acts[k].open = 0.95; } }
      else if (s.st === 'win') { const up = smooth(part(t, 16, 40)); seat = smooth(part(t, 4, 24)); for (const k of SIDES) { acts[k].rear = up; if (Math.sin(t * 0.045 + (k === 'l' ? 0 : 2)) > 0.55) acts[k].open = 0.95; } }
      else if (s.st === 'getup') { const push = smooth(part(t, 1, 6)) * (1 - smooth(part(t, 15, 23))); for (const k of SIDES) { acts[k].k = push; acts[k].to = [s.x - f * 0.55, 0.07, wide(k) * 0.38]; } }
      else if (s.st === 'hit' || s.st === 'cin' || s.st === 'fly' || s.st === 'thrown') for (const k of SIDES) { acts[k].draw = 0.3; acts[k].open = 0.9; }
      // Guard: his arms stay down, the two of them cross in front of him
      const guards = s.st === 'block' || s.st === 'bstun' || s.st === 'cblock' || s.st === 'cbstun', low = s.st[0] === 'c' && guards, struck = s.st === 'bstun' || s.st === 'cbstun' ? 1 - part(t, 0, 12) : 0;
      guarded = guards ? Math.min(1, guarded + dtFrames / 5) : 0;
      if (guards) for (const k of SIDES) { const a = acts[k], z = wide(k); a.k = 0.94 * smooth(guarded); a.to = [s.x + f * (0.50 - 0.10 * struck + (k === 'l' ? 0.05 : 0)), (low ? 0.62 : 1.02) + 0.02 * Math.sin(t * 0.12 + z), -z * 0.24]; a.open = 0.25 + 0.7 * struck; lit = 0.35 + 0.8 * struck; }
      const down = s.st === 'ko' || s.st === 'down';
      serpents.update({ dt: dtFrames, still: frozen, look: down ? null : look, acts, limp: down ? smooth(part(t, 4, 26)) * (s.st === 'ko' ? 1 : 0.6) : 0, f });

      // ---- the red light
      heat = lerp(heat, frozen ? 0 : s.st === 'ko' ? 0 : s.st === 'down' || s.st === 'thrown' ? 0.35 : 1, 1 - Math.pow(0.88, dtFrames));
      const jumped = Math.abs(s.x - seen) > 0.6; if (dtFrames > 0) wind = lerp(wind, jumped ? 0 : (s.x - seen) / Math.max(0.5, dtFrames), 1 - Math.pow(0.85, dtFrames)); seen = s.x;
      for (const A of arms) {
        follow(A, s, jumped);
        const uses = m && !m.ult && HANDS[s.mv]?.includes(A.s), strong = STRONG.has(s.mv), end = m ? m.s + m.a : 0;
        let want = uses ? smooth(part(t, m.s * 0.15, m.s * 0.8)) * (1 - smooth(part(t, end + 4, end + 18))) * (strong ? 1 : 0.55) : 0;
        if (feast) want = A.s === 'r' ? Math.max(smooth(part(lead, 14, 22)) * (1 - part(lead, 34, 46)), smooth(part(lead, 110, 120)) * (1 - smooth(part(lead, 166, 180))) * (lead > 137 ? 1.1 : 0.7)) : 0;
        else if (grabbing) want = A.s === 'r' ? smooth(part(lead, 78, 86)) * (1 - part(lead, 122, 134)) * 0.8 : 0.3 * tied; else if (s.st === 'intro') want = 0.7 * smooth(part(t, 24, 34)) * (1 - part(t, 50, 60)); else if (s.st === 'win') want = 0.45 * smooth(part(t, 14, 30));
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
      throne(s.x, f, seat * heat, T); if (seat > 0.1) fire.lamp(1, s.x - f * 0.3, 1.3, -0.4, 1.5 * seat, 'red');
      // His cape is there only when it has something to do: he runs, he turns his back, he takes his seat
      const turned = s.mv === 'round' && m, bare = running || s.mv === 'charge' && m && t > 6 && t < m.s + m.a + 8;
      const show = turned ? smooth(part(t, 2, 9)) * (1 - smooth(part(t, m.s + m.a + 9, m.s + m.a + m.r - 2))) : bare ? 1 : feast ? smooth(part(lead, 44, 54)) * (1 - smooth(part(lead, 82, 94))) : grabbing ? smooth(part(lead, 140, 148)) * (1 - smooth(part(lead, 166, 176))) : s.st === 'intro' ? 1 - smooth(part(t, 34, 54)) : 0;
      cape = lerp(cape, show, 1 - Math.pow(0.7, dtFrames)); mantle(cape * heat, turned ? 1 : 0, turned ? -f : f, T);
      if (feast && lead > 146 && lead < 182) {
        // The great serpent: up behind the throne, over the king, and down with open jaws
        const fall = part(lead, 150, 160), at = fall * fall, k = smooth(part(lead, 146, 152)) * (1 - smooth(part(lead, 165, 181))), x0 = s.x - f * 0.75, x1 = ox + f * 0.02;
        const hx = lerp(s.x + f * 0.1, x1, at), hy = lerp(3.0, 0.62, at);
        lightSnake((u, o) => { const g = 1 - u, a = g * g * g, b = 3 * g * g * u, c = 3 * g * u * u, d = u * u * u; o[0] = a * x0 + b * (x0 - f * 0.25) + c * lerp(s.x + f * 0.2, x1 - f * 0.12, at) + d * hx; o[1] = a * 0 + b * 3.4 + c * lerp(3.5, 3.3, at) + d * hy; o[2] = 0.25 * g + 0.12 * Math.sin(u * 7 + lead * 0.2) * g; }, 0.26, 1.35 * k, 1 - part(lead, 158, 161), T, 200, 12);
        fire.lamp(1, hx, hy, -0.7, 5.5 * k, 'red');
      }
      if (feast && lead > 104 && lead < 150) { const k = smooth(part(lead, 106, 116)) * (1 - smooth(part(lead, 138, 150))); pillar(ox - 0.22, 0.12, 1.1, k * 0.8, T, 1); pillar(ox + 0.22, -0.10, 1.0, k * 0.8, T, 4); }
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
    release() { heat = 1; wind = cape = guarded = 0; for (const A of arms) { A.k = 0; A.past.length = 0; } mane.reset(); serpents.reset(); },
  };
}
