// Zahhak: the king of the old legend with a serpent on each shoulder. Bare to the waist, gold pauldrons, a lion on the belt. He hardly
// moves: the open hand commands, the serpents bite (serpent.js), and what his fists carry is a silk of red light (redlight.js) that lives
// only on his hands, in his blows and along a serpent that strikes. No smoke and no flames.
// Look: the owner's concept sheets. Model: art/zahhak/make.sh · moves: art/moves11/zahhak.py
import { ownTable } from './moves.js';
import { GETUP, moveData } from './sim.js';
import { createMane } from './mane.js';
import { createSerpents } from './serpent.js';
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
  + 'dashatk dashkick apunch abite akick wakeLow strike charge fountain crawl crescent plunge ult', {
  upper: { clip: 'za_upper', reach: 0.75 }, verdictEnd: { clip: 'za_verdictEnd', reach: 0.8 }, rearing: { clip: 'za_rearing', reach: 0.8 },
  wakeRise: { clip: 'za_wakeRise', reach: 0.75 }, wrath: { clip: 'za_wrath', reach: 0.75 },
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
const HANDS = { jab: 'l', jab2: 'r', hook: 'l', cross: 'r', crossEnd: 'r', dashatk: 'r', upper: 'r', verdict: 'lr', verdictEnd: 'r', cjab: 'l', apunch: 'r', wakeRise: 'r', charge: 'r', crescent: 'r', crawl: 'r', fountain: 'r', wrath: 'lr' };
const STRONG = new Set(['crossEnd', 'dashatk', 'verdict', 'verdictEnd', 'charge', 'crescent', 'fountain', 'crawl', 'wrath', 'wakeRise', 'hook']);
// Which serpents bite: side → frames after the others
const BITES = { fang: { l: 0 }, fang2: { r: 0 }, bothfangs: { l: 0, r: 1 }, rearing: { l: 0, r: 1 }, abite: { l: 0, r: 1 }, strike: { l: 0 }, plunge: { l: 0, r: 2 }, wakeRise: { l: 0, r: 0 }, wrath: { l: 0, r: 0 } };
const UPWARD = new Set(['rearing', 'wakeRise', 'wrath']);

function kingLook({ B, N, outer }, fire, red) {
  const mane = createMane(B, N, LOCKS, BODY), serpents = createSerpents(B, N, SNAKE);
  const SIDES = ['l', 'r'], nodes = withParents(N, ['lowerarm_l', 'lowerarm_r', 'middle_01_l', 'middle_01_r', 'spine_03', 'head']);
  const arms = SIDES.map((s) => ({ s, elbow: N['lowerarm_' + s], wrist: N['hand_' + s], fist: N['middle_01_' + s], p: [0, 0, 0], d: [0, 0, 0], a: [0, 0, 0], b: [0, 0, 0], past: [], k: 0 }));
  let heat = 1, seen = 0;

  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1e-6; a[0] /= l; a[1] /= l; a[2] /= l; };
  function follow(A, s, jumped) {
    const e = A.elbow.getAbsolutePosition(), w = A.wrist.getAbsolutePosition(), f = A.fist.getAbsolutePosition(), { p, d, a, b } = A;
    p[0] = lerp(w.x, f.x, 0.75); p[1] = lerp(w.y, f.y, 0.75); p[2] = lerp(w.z, f.z, 0.75);
    d[0] = w.x - e.x; d[1] = w.y - e.y; d[2] = w.z - e.z; norm(d);
    a[0] = d[1]; a[1] = -d[0]; a[2] = 0; if (Math.hypot(a[0], a[1]) < 0.1) a[0] = 1; norm(a);
    b[0] = d[1] * a[2] - d[2] * a[1]; b[1] = d[2] * a[0] - d[0] * a[2]; b[2] = d[0] * a[1] - d[1] * a[0];
    if (jumped) A.past.length = 0;
    A.past.unshift([p[0], p[1], p[2]]); if (A.past.length > 11) A.past.pop();
  }
  /** The light round a fist: strips that wind up the forearm and close over the knuckles */
  function fist(A, power, big, T) {
    const { p, d, a, b } = A, n = big ? 9 : 4, R = big ? 0.072 : 0.056;
    for (let i = 0; i < n; i++) {
      const loop = i % 3 === 2, a0 = i * 2.4 + T * (loop ? -4.2 : 5.5) * (0.8 + (i % 4) * 0.12), turns = loop ? 5.2 : 6.2, back = (big ? 0.30 : 0.17) * (0.7 + 0.3 * Math.sin(i * 1.9)), lift = 0.05 + 0.05 * Math.sin(T * 6 + i * 2);
      red.silk((u, o) => {
        const w = a0 + turns * u, r = R * (0.85 + 0.35 * Math.sin(PI * u) + 0.12 * Math.sin(T * 7 + i + u * 6)), c = Math.cos(w) * r, s = Math.sin(w) * r, x = loop ? 0.045 * Math.sin(w * 0.5 + i) : -back + (back + 0.075) * u, up = loop ? lift * u * u * 2 : 0;
        for (let k = 0; k < 3; k++) o[k] = p[k] + d[k] * x + a[k] * c + b[k] * s; o[1] += up;
      }, (u) => (big ? 0.075 : 0.048) * (0.35 + Math.sin(PI * u)), power * (0.75 + 0.35 * Math.sin(T * 9 + i * 1.7)), i + (A.s === 'l' ? 0 : 5), { fine: 1.5 });
    }
    red.glow(p[0], p[1], p[2] - 0.05, big ? 0.24 : 0.14, power * (big ? 0.62 : 0.3));
  }
  /** What a fist leaves behind it */
  function wake(A, power, wide) {
    const h = A.past, n = h.length - 1; if (n < 3) return;
    const len = Math.hypot(h[0][0] - h[n][0], h[0][1] - h[n][1], h[0][2] - h[n][2]); if (len < 0.12) return;
    for (let i = 0; i < (wide > 0.1 ? 6 : 3); i++) {
      const w0 = i * 2.1, off = 0.018 + 0.016 * (i % 3);
      red.silk((u, o) => { const x = (1 - u) * n, k = Math.min(n - 1, Math.floor(x)), q = x - k, a = h[k], b = h[k + 1], r = off * (1.6 - u), w = w0 + u * 4; o[0] = a[0] + (b[0] - a[0]) * q; o[1] = a[1] + (b[1] - a[1]) * q + Math.sin(w) * r; o[2] = a[2] + (b[2] - a[2]) * q + Math.cos(w) * r; }, (u) => wide * (0.25 + 0.75 * u), power * clamp(len * 1.6, 0.3, 1), i + 11, { fine: 2 });
    }
  }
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
  /** A pillar of silk out of the floor */
  function pillar(x, z, high, k, T, seed) {
    for (let i = 0; i < 7; i++) {
      const a0 = i * 0.9 + seed + T * 3.4 * (i & 1 ? 1 : -0.7), r0 = 0.09 + 0.035 * (i % 3);
      red.silk((u, o) => { const w = a0 + u * 4.4, r = r0 * (1.5 - 0.9 * u) * (0.7 + 0.5 * Math.sin(u * 5 + T * 8 + i)); o[0] = x + Math.cos(w) * r; o[1] = 0.01 + high * u; o[2] = z + Math.sin(w) * r; }, (u) => 0.22 * (1 - 0.7 * u), k * 1.15, i + seed * 3, { fine: 1.8 });
    }
    red.glow(x, 0.25, z - 0.1, 0.65, k * 0.75);
  }

  const acts = { l: {}, r: {} }, wind = { x: 0, y: 0, z: 0, r: 0.25, turns: 0.95, rise: 0.34, from: PI * 0.9 };
  const clear = (a) => { a.k = a.draw = a.rear = 0; a.to = a.coil = null; a.open = undefined; };
  const look = { x: 0, y: 0, z: 0 };
  const part = (t, a, b) => clamp((t - a) / (b - a), 0, 1);

  return {
    meshes: [],
    update({ s, opp, rival, dist, clip, hidden, frozen, dtFrames, index }) {
      if (hidden) return;
      mane.update(dtFrames / 60, frozen);
      for (const n of nodes) n.computeWorldMatrix(true);
      const m = s.st === 'atk' ? moveData(s.ch, s.mv) : null, t = s.t, f = s.f, T = red.time, R = rival;
      const chest = R?.spine_03?.getAbsolutePosition(), neck = R?.neck_01?.getAbsolutePosition(), ox = chest ? chest.x : opp ? opp.x : s.x + f * 2, oy = chest ? chest.y : 1.25, oz = chest ? chest.z : 0;
      look.x = ox; look.y = neck ? neck.y + 0.08 : 1.5; look.z = oz;
      for (const k of SIDES) clear(acts[k]);
      let wrap = 0, squeeze = 0, arc = 0, burst = 0;
      const lead = clip?.f ?? t;
      // ---- what the serpents do
      const bite = (a, side, k, draw, height) => {
        a.k = k; a.draw = draw; a.open = clamp(draw * 1.2 + (k > 0 && k < 0.97 ? 1 : 0), 0, 1) * (k > 0.97 ? 0.25 : 1);
        const far = m?.reach ? m.reach[1] + 0.05 : 2, d = clamp(dist - 0.10, 0.45, far);
        a.to = [s.x + f * d, height, (dist < far + 0.2 ? oz : 0) + (side === 'l' ? -0.07 : 0.07)];
      };
      if (m && !m.ult && BITES[s.mv]) {
        const end = m.s + m.a, back = Math.max(8, (m.r || 14) * 0.42);
        for (const side in BITES[s.mv]) {
          const late = BITES[s.mv][side], a = acts[side], out = part(t, m.s - 4 + late, m.s + late), k = out * out * (1 - smooth(part(t, end, end + back))), draw = smooth(part(t, 0, m.s * 0.55)) * (1 - out);
          const up = UPWARD.has(s.mv), climb = part(t, m.s, end + 4);
          bite(a, side, k, draw, up ? s.y + lerp(0.95, 1.95, climb) : dist < m.reach[1] + 0.3 ? clamp(oy + 0.08, 0.35, 2.4) : s.y + 1.3);
          if (up) { a.to[0] = s.x + f * (clamp(dist, 0.5, 0.95) + 0.1 - 0.2 * climb); a.rear = smooth(part(t, m.s, end)) * (1 - part(t, end + 6, end + 20)); }
        }
      } else if (clip?.id === 'za_grab' && s.st === 'throwing') {
        // They wind round the chest, lift, tighten twice, and let go in the throw
        wrap = smooth(part(lead, 5, 13)) * (1 - smooth(part(lead, 87, 98))); squeeze = Math.max(1 - Math.abs(lead - 48) / 8, 1 - Math.abs(lead - 66) / 8, 0);
      } else if (clip?.id === 'za_feast') {
        // One bites, the other bites, then both wind round the prey and hold it up for the fist
        const once = (a, b) => { const o = part(lead, a - 5, a); return o * o * (1 - smooth(part(lead, b - 9, b))); };
        const hit = (side, a, b) => bite(acts[side], side, once(a, b), smooth(part(lead, a - 16, a - 6)) * (1 - part(lead, a - 5, a)), oy + 0.14);
        if (lead < 48) hit('l', 30, 46); if (lead > 34 && lead < 68) hit('r', 52, 67);
        wrap = smooth(part(lead, 69, 77)) * (1 - smooth(part(lead, 139, 147))); squeeze = Math.max(0, Math.sin((lead - 84) * 0.16)) * wrap * 0.7;
        const proud = smooth(part(lead, 168, 186)); for (const k of SIDES) if (proud) acts[k].rear = proud;
      } else if (s.st === 'intro') { const up = smooth(part(t, 14, 30)) * (1 - 0.8 * smooth(part(t, 46, 60))); for (const k of SIDES) { acts[k].rear = up; acts[k].draw = 0.5 * (1 - smooth(part(t, 8, 26))); if (t > 22 && t < 46) acts[k].open = 0.95; } }
      else if (s.st === 'win') { const up = smooth(part(t, 16, 40)); for (const k of SIDES) { acts[k].rear = up; if (Math.sin(t * 0.045 + (k === 'l' ? 0 : 2)) > 0.55) acts[k].open = 0.95; } }
      else if (s.st === 'getup') { const push = smooth(part(t, 1, 6)) * (1 - smooth(part(t, 15, 23))); for (const k of SIDES) { acts[k].k = push; acts[k].to = [s.x - f * 0.55, 0.07, k === 'l' ? -0.38 : 0.38]; } }
      else if (s.st === 'block' || s.st === 'bstun' || s.st === 'cblock' || s.st === 'cbstun') for (const k of SIDES) acts[k].draw = 0.55;
      else if (s.st === 'hit' || s.st === 'cin' || s.st === 'fly' || s.st === 'thrown') for (const k of SIDES) { acts[k].draw = 0.3; acts[k].open = 0.9; }
      if (wrap > 0) { wind.x = ox; wind.y = oy - 0.05; wind.z = oz; wind.r = (R ? 0.25 : 0.27) - 0.035 * squeeze; for (const k of SIDES) { acts[k].k = wrap; acts[k].to = [ox, oy, oz]; acts[k].coil = wind; acts[k].open = 0.25 + 0.75 * squeeze; } }
      const down = s.st === 'ko' || s.st === 'down';
      serpents.update({ dt: dtFrames, still: frozen, look: down ? null : look, acts, limp: down ? smooth(part(t, 4, 26)) * (s.st === 'ko' ? 1 : 0.6) : 0, f });

      // ---- the red light
      heat = lerp(heat, frozen ? 0 : s.st === 'ko' ? 0 : s.st === 'down' || s.st === 'thrown' ? 0.35 : 1, 1 - Math.pow(0.88, dtFrames));
      const jumped = Math.abs(s.x - seen) > 0.6; seen = s.x;
      for (const A of arms) {
        follow(A, s, jumped);
        const uses = m && !m.ult && HANDS[s.mv]?.includes(A.s), strong = STRONG.has(s.mv), end = m ? m.s + m.a : 0;
        let want = uses ? smooth(part(t, m.s * 0.15, m.s * 0.8)) * (1 - smooth(part(t, end + 4, end + 18))) * (strong ? 1 : 0.6) : 0;
        if (clip?.id === 'za_feast') want = A.s === 'r' ? smooth(part(lead, 112, 134)) * (1 - smooth(part(lead, 150, 172))) * 1.15 : 0.3 * wrap;
        else if (wrap > 0) want = 0.35 + 0.4 * squeeze; else if (s.st === 'intro') want = 0.7 * smooth(part(t, 24, 34)) * (1 - part(t, 50, 60)); else if (s.st === 'win') want = 0.45 * smooth(part(t, 14, 30));
        A.k = lerp(A.k, want, 1 - Math.pow(0.55, dtFrames));
        if (heat < 0.05) continue;
        const p = A.p, big = A.k > 0.42;
        fist(A, heat * (0.42 + 0.85 * A.k) * fire.flicker(), big, T);
        if (uses && t > m.s - 4 && t < end + 5 && !frozen) wake(A, heat * (strong ? 1.15 : 0.7), strong ? 0.15 : 0.085);
        if (clip?.id === 'za_feast' && A.s === 'r' && lead > 135 && lead < 150) wake(A, 1.3, 0.2);
        fire.lamp(A.k > 0.5 ? 1 : index, p[0] + f * 0.05, p[1], p[2] - 0.25, heat * (0.16 + 2.2 * A.k * A.k) * fire.flicker(), 'red');
      }
      if (heat < 0.05 || frozen) return;
      for (const k of SIDES) { const a = acts[k], w = wrap > 0 ? wrap * (0.35 + 0.75 * squeeze) : a.to && s.st !== 'getup' ? a.k * (s.mv === 'strike' ? 1.1 : 0.8) : 0; along(k, w * heat, T, wrap > 0 ? 3 : 5); if (w > 0.3 && !wrap) fire.lamp(1, a.to[0] - f * 0.25, a.to[1], -0.45, 1.6 * w, 'red'); }
      if (wrap > 0.3) fire.lamp(1, ox - f * 0.2, oy, oz - 0.5, 0.6 + 1.9 * squeeze, 'red');
      if (!m || m.ult) return;
      const end = m.s + m.a;
      if (s.mv === 'crescent') {
        // The open hand draws it: from behind him, past the rival, to the other side
        const k = smooth(part(t, m.s - 5, m.s)) * (1 - smooth(part(t, end, end + 11))), turn = lerp(-1.9, 2.0, smooth(part(t, m.s - 4, end + 1)));
        for (let i = 0; i < 9 && k > 0.02; i++) {
          const r = 0.92 + 0.085 * i, y = 1.12 + 0.05 * Math.sin(i * 2.2), span = 2.7 - 0.12 * i;
          red.silk((u, o) => { const w = turn - span * (1 - u), q = r + 0.05 * Math.sin(u * 7 + i + T * 6); o[0] = s.x + f * Math.cos(w) * q; o[1] = y + 0.10 * Math.sin(w * 1.2 + 0.4) + 0.03 * Math.sin(u * 9 + i * 2); o[2] = Math.sin(w) * q * 0.62; }, (u) => 0.16 * (0.25 + u), k * 1.2, i + 40, { fine: 1.7 });
        }
        fire.lamp(1, s.x + f * Math.cos(turn) * 1.3, 1.2, Math.sin(turn) * 0.8 - 0.3, 3 * k, 'red');
      } else if (s.mv === 'fountain') {
        const x = s.x + f * clamp(dist, m.reach[0] + 0.4, m.reach[1]), warn = smooth(part(t, 8, m.s)) * (1 - part(t, m.s, m.s + 6)), k = smooth(part(t, m.s - 2, m.s + 2)) * (1 - smooth(part(t, end, end + 13))), high = 2.5 * (1 - (1 - part(t, m.s - 2, m.s + 6)) ** 2.5);
        if (warn > 0.02) for (let i = 0; i < 5; i++) red.silk((u, o) => { const w = i * 1.26 + u * 1.9 + T * 5, r = 0.55 * (1.15 - 0.5 * warn) * (1 - 0.25 * u); o[0] = x + Math.cos(w) * r; o[1] = 0.04 + 0.06 * u; o[2] = Math.sin(w) * r * 0.75; }, 0.09, warn * 0.9, i + 60, { fine: 1.5 });
        if (k > 0.02) { pillar(x - 0.26, 0.10, high, k, T, 1); pillar(x + 0.26, -0.12, high * 0.88, k, T, 4); }
        fire.lamp(1, x, 0.6, -0.55, 1.1 * warn + 5.5 * k, 'red');
      } else if (s.mv === 'crawl') {
        // It leaves the hand and winds along the floor like a third serpent
        const run = part(t, m.s - 1, end - 1), k = smooth(part(t, m.s - 2, m.s + 1)) * (1 - smooth(part(t, end, end + 12))), head = lerp(0.6, m.reach[1] + 0.05, run), tail = Math.max(0.5, head - 1.35);
        for (let i = 0; i < 8 && k > 0.02; i++) red.silk((u, o) => { const d = lerp(tail, head, u), w = d * 6.2 - T * 3; o[0] = s.x + f * d; o[1] = 0.07 + 0.05 * Math.sin(u * 8 + i * 1.6 + T * 9) + (u > 0.8 ? (u - 0.8) * 0.9 : 0) * (0.6 + 0.4 * Math.sin(i)); o[2] = -0.02 + 0.15 * Math.sin(w) * (1 - 0.5 * u) + 0.03 * Math.sin(i * 2.4); }, (u) => 0.10 + 0.10 * u, k * 1.25, i + 70, { fine: 1.6 });
        const hx = s.x + f * head; red.glow(hx, 0.22, -0.05, 0.36, k * 0.9); fire.lamp(1, hx, 0.35, -0.45, 3.8 * k, 'red');
      } else if (s.mv === 'wrath' || s.mv === 'wakeRise') {
        const k = smooth(part(t, m.s - 3, m.s + 1)) * (1 - smooth(part(t, end + 2, end + 16)));
        for (let i = 0; i < 9 && k > 0.02; i++) red.silk((u, o) => { const w = i * 0.7 + u * 4.8 + T * 6 * f, r = 0.42 + 0.22 * u + 0.05 * (i % 3); o[0] = s.x + Math.cos(w) * r; o[1] = s.y + 0.1 + u * 1.9 * k; o[2] = Math.sin(w) * r * 0.8; }, (u) => 0.17 * (1 - 0.5 * u), k * 1.05, i + 80, { fine: 1.7 });
        fire.lamp(1, s.x + f * 0.3, s.y + 1, -0.7, 3.4 * k, 'red');
      } else if (s.mv === 'charge') {
        // The light streams back from the fist over the whole body
        const k = smooth(part(t, 6, m.s)) * (1 - smooth(part(t, end, end + 12))), p = arms[1].p;
        for (let i = 0; i < 8 && k > 0.02; i++) red.silk((u, o) => { const b = 1 - u, w = i * 0.8 + b * 3 + T * 8, r = 0.05 + 0.24 * b; o[0] = p[0] - f * b * (0.9 + 0.35 * k) + f * 0.06; o[1] = p[1] + Math.sin(w) * r - 0.05 * b; o[2] = p[2] + Math.cos(w) * r; }, (u) => 0.13 * (0.4 + 0.6 * u), k * 1.1, i + 90, { fine: 1.8 });
      }
    },
    release() { heat = 1; for (const A of arms) { A.k = 0; A.past.length = 0; } mane.reset(); serpents.reset(); },
  };
}
