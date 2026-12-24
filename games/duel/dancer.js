// Ember Dancer: the fire dancer with two burning rings. His body stands on the shared skeleton; every clip is his own
// (art/moves11/dancer.py, dancer_two.py), and so are the move table, the rings, the flying cloth and the braid. Model: art/ember2/game1-4.py
import { ownTable } from './moves.js';
import { moveData } from './sim.js';
import { GRABS, middleOf, sideOf } from './grabs.js';
import { clamp, defineKind, lerp, smooth, withParents } from './rig.js';
import { CAPE_NODES } from './cape.js';
import { createRibbon, ribbonTexture } from './ribbon.js';

const DIR = '/games/duel/assets/dancer/';
export const RING = 0.188;                         // radius of a ring (art/ember2/game2.py)

// Shipped with the app, like Kaveh: not part of the downloadable packs.
export async function loadDancer() {
  const [glb, cloth] = await Promise.all(['dancer.glb', 'dancer2.jpg'].map(async (f) => {
    const r = await fetch(DIR + f);
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return r.arrayBuffer();
  }));
  return { glb, cloth };
}

// Every move is a clip of his own (moves.js) that lasts as long as the move. reach: how far a turning ring comes, which the picture of a single frame
// doesn't tell · run: he leaps along on his clip `run`
const ATK = ownTable('da_', 'jab jab2 hook cross crossJab crossEnd kick kick2 lift round cjab upper lowkick qlow sweep arc arcKick arcEnd rising flipkick crown stepkick stepEnd '
  + 'shin shinHand dashkick dashsweep apunch astab akick wakeRing wakeLow skyfall sunrise', {
  twirl: { clip: 'da_twirl', reach: 0.8 }, spin: { clip: 'da_spin', reach: 0.8 }, carousel: { clip: 'da_carousel', reach: 0.8 }, aspin: { clip: 'da_aspin', reach: 0.8 }, dashatk: { clip: 'da_dashatk', reach: 0.8 },
  riposte: { clip: 'da_riposte', reach: 0.72 },
  disc: { clip: 'da_disc', mute: true }, orbit: { clip: 'da_orbit', mute: true }, roll: { clip: 'da_roll', mute: true }, breath: { clip: 'da_breath', mute: true },
  ult: { clip: 'da_ult', run: [12, 46] },
  throw: { clip: 'th01_throw_fwd', map: (m) => [[0, 0], [m.s, 6], [m.s + m.a, 9], [m.s + m.a + m.r, 0]] },
});

export const dancerKind = (fire) => defineKind('dancer', {
  body: 'DancerBody', atk: ATK, own: 'da_', idle: 'da_idle', intro: 'da_intro', win: 'da_win',
  throwing: 'da_lead', thrown: 'da_led', before: { throwing: ['th01_throw_fwd', 60], thrown: ['rx16_thrown', 60] }, flips: true, airTime: 50, limbs: 0,
  tips: [['ring_l', RING * 0.85], ['ring_r', RING * 0.85]],
  look: (body) => danceLook(body, fire),
});

// Cloth and hair, one set for both outfits
let mats = null;
function materials(B, scene) {
  if (mats && mats.scene === scene) return mats;
  const cloth = (name, base, trim, line) => {
    const m = new B.PBRMaterial(name, scene);
    m.albedoTexture = ribbonTexture(B, scene, 64, 256, (u, v) => {
      const e = Math.min(u, 1 - u), zig = Math.abs(((v * 26) % 1) * 2 - 1) * 0.09 + 0.17;
      return e < 0.05 || v > 0.985 ? trim : Math.abs(e - zig) < 0.022 && v < 0.93 ? line : (v > 0.93 && v < 0.945) || (v > 0.96 && v < 0.97) ? trim : base.map((c) => c * (0.82 + 0.18 * Math.sin(u * 19 + v * 5)));
    });
    m.metallic = 0; m.roughness = 0.72; m.environmentIntensity = 0.9; m.maxSimultaneousLights = 7; m.backFaceCulling = false; m.twoSidedLighting = true;
    return m;
  };
  const hair = new B.PBRMaterial('dancerHair', scene);
  hair.albedoTexture = ribbonTexture(B, scene, 32, 32, (u) => { const k = 26 + 14 * Math.sin(u * 60); return [k, k * 0.8, k * 0.68]; });
  hair.metallic = 0; hair.roughness = 0.42; hair.maxSimultaneousLights = 7; hair.environmentIntensity = 1;
  mats = { scene, hip: [cloth('dancerSash', [22, 120, 124], [196, 150, 74], [214, 188, 132]), cloth('dancerSash2', [134, 24, 28], [196, 150, 74], [224, 196, 150])],
    neck: [cloth('dancerScarf', [198, 118, 36], [132, 60, 18], [226, 160, 76]), cloth('dancerScarf2', [202, 192, 172], [134, 24, 28], [176, 160, 132])], hair: [hair, hair] };
  return mats;
}

function danceLook({ B, scene, N, outer }, fire) {
  const K = materials(B, scene), nodes = withParents(N, [...CAPE_NODES, 'hand_l', 'hand_r', 'head']);
  const ribbon = (name, at, o) => createRibbon(B, scene, { name: 'dancer cape ' + name, at: N[at], nodes: N, ...o });
  const cloth = [
    ribbon('left', 'tail_l', { materials: K.hip, length: 0.98, width: 0.12, width2: 0.17, wind: 7, weight: 7.5, phase: 0 }),
    ribbon('right', 'tail_r', { materials: K.hip, length: 0.86, width: 0.12, width2: 0.16, wind: 6.4, weight: 7.8, phase: 2.2 }),
    ribbon('neck', 'tail_n', { materials: K.neck, length: 0.78, width: 0.13, width2: 0.18, wind: 7.6, weight: 7, phase: 4.1 }),
    ribbon('braid', 'braid', { materials: K.hair, length: 0.60, width: 0.026, braid: true, wind: 3.4, weight: 10, phase: 1.3 }),
  ];

  // ---- the rings: in the hand, or on a way of their own (thrown, rolling, lying on the floor)
  const rings = ['l', 'r'].map((s) => {
    const n = N['ring_' + s], q = (n.rotationQuaternion || B.Quaternion.Identity()).clone();
    return { s, n, hand: N['hand_' + s], pos: n.position.clone(), rot: q, away: 0, size: 1, wide: 1, grow: 1, q: new B.Quaternion(), x: 0, y: 0, z: 0 };
  });
  const W = new B.Matrix(), L = new B.Matrix(), one = new B.Vector3(1, 1, 1), sc = new B.Vector3(), rq = new B.Quaternion(), wp = new B.Vector3(), goal = new B.Vector3(), v = new B.Vector3(), c = new B.Vector3(), ax = new B.Vector3(), ay = new B.Vector3();
  const X = new B.Vector3(1, 0, 0), Y = new B.Vector3(0, 1, 0), Z = new B.Vector3(0, 0, 1);
  function carry(r, way, dt) {
    // way: null (in the hand) or { x, y, z, flat, spin } or, instead of the two angles, q: a turn of its own; big: how much larger than in the hand
    r.away = way ? Math.min(1, r.away + dt * (way.fast ? 0.5 : 0.12)) : Math.max(0, r.away - dt * 0.16);
    if (!r.away) {
      if (r.n.parent !== r.hand) { r.n.parent = r.hand; r.n.scaling.copyFrom(one); }
      r.n.position.copyFrom(r.pos); r.n.rotationQuaternion.copyFrom(r.rot);
    } else {
      B.Matrix.ComposeToRef(one, r.rot, r.pos, L); L.multiplyToRef(r.hand.getWorldMatrix(), W); W.decompose(sc, rq, wp);
      if (way) { r.x = way.x; r.y = way.y; r.z = way.z; if (way.q) r.q.copyFrom(way.q); else B.Quaternion.RotationAxis(X, way.flat).multiplyToRef(B.Quaternion.RotationAxis(Z, way.spin), r.q); }
      const k = smooth(r.away);
      r.n.parent = null; r.n.scaling.copyFrom(sc);
      B.Vector3.LerpToRef(wp, goal.set(r.x, r.y, r.z), k, r.n.position);
      B.Quaternion.SlerpToRef(rq, r.q, k, r.n.rotationQuaternion ??= new B.Quaternion());
    }
    if (r.size !== 1 || !r.n.scaling.equals(one)) { if (!r.away) r.n.scaling.setAll(Math.max(0.001, r.size)); else r.n.scaling.scaleInPlace(Math.max(0.001, r.size)); }
    r.n.computeWorldMatrix(true);
  }
  const old = [{}, {}];
  function burn(r, i, T, power, big, dt) {
    if (power < 0.03 || r.size < 0.1) return;
    const M = r.n.getWorldMatrix();
    B.Vector3.TransformCoordinatesToRef(B.Vector3.ZeroReadOnly, M, c);
    B.Vector3.TransformNormalToRef(X, M, ax); B.Vector3.TransformNormalToRef(Y, M, ay); ax.normalize(); ay.normalize();
    // The flames stay behind the way the ring moves
    const o = old[i]; let dx = 0, dy = 0, dz = 0;
    if (o.x !== undefined) { const k = 0.09 / Math.max(dt, 0.004); dx = clamp((o.x - c.x) * k, -0.4, 0.4); dy = clamp((o.y - c.y) * k, -0.4, 0.4); dz = clamp((o.z - c.z) * k, -0.4, 0.4); }
    o.vx = lerp(o.vx || 0, dx, 0.35); o.vy = lerp(o.vy || 0, dy, 0.35); o.vz = lerp(o.vz || 0, dz, 0.35); o.x = c.x; o.y = c.y; o.z = c.z;
    const wide = Math.max(1, r.size), n = wide > 2 ? 16 : big ? 9 : 7, a0 = wide > 2 ? 0 : 0.7, span = 6.283 - 2 * a0;       // not at the grip
    for (let j = 0; j < n; j++) {
      const a = Math.PI + a0 + span * (j + 0.5) / n, R = (RING - 0.012) * r.size, x = c.x + (ax.x * Math.cos(a) + ay.x * Math.sin(a)) * R, y = c.y + (ax.y * Math.cos(a) + ay.y * Math.sin(a)) * R, z = c.z + (ax.z * Math.cos(a) + ay.z * Math.sin(a)) * R;
      fire.flame('torch', x, y - 0.015, z, 0, 1, 0, (wide > 2 ? 0.34 : big ? 0.46 : 0.27) * (0.85 + 0.25 * Math.sin(j * 2.7 + i)) * Math.min(1.25, r.size), o.vx, o.vy, o.vz, T + j * 17.3 + i * 31, 0.85 * power, j & 1);
    }
    fire.spark(c.x, c.y, c.z, RING * 1.6);
    fire.lamp(i, c.x + outer.scaling.x * 0.12, c.y - 0.05, c.z - 0.22, (big ? 2.8 : 0.75) * fire.flicker() * power);      // away from his own face
  }

  // turn of a ring whose plane is square to the direction n, rolled by `spin` round it
  const qa = new B.Quaternion(), qb = new B.Quaternion(), nv = new B.Vector3();
  const facing = (out, nx, ny, nz, spin) => { nv.set(nx, ny, nz).normalize(); B.Quaternion.FromUnitVectorsToRef(Z, nv, qa); B.Quaternion.RotationAxisToRef(Z, spin, qb); return qa.multiplyToRef(qb, out); };
  const wq = [new B.Quaternion(), new B.Quaternion()], thrown = [false, false];
  /** a hoop of fire: n flames on a circle round (x, y, z) whose plane is tilted by (tx, tz) */
  function hoop(x, y, z, R, n, turn, T, size, power, tx = 0, tz = 0, squash = 1) {
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + turn, px = Math.cos(a) * R, pz = Math.sin(a) * R * squash; fire.flame('torch', x + px, y + px * tx + pz * tz, z + pz, -Math.sin(a) * 0.5 * Math.sign(turn || 1), 0.9, 0, size * (0.85 + 0.25 * Math.sin(i * 2.4)), 0, 0.1, 0, T + i * 11, power, i & 1); }
  }

  const BIG = new Set(['twirl', 'carousel', 'spin', 'sunrise', 'crown', 'rising', 'skyfall', 'ult', 'lift', 'wakeRing', 'upper', 'riposte', 'dashatk', 'hook', 'crossEnd', 'arc']);
  let heat = 1, jet = -1, held = 1, shield = 0, seen = -1;
  return {
    meshes: cloth.map((q) => q.mesh),
    update({ s, opp, rival, hidden, frozen, dtFrames, index, pr, clip }) {
      for (const n of nodes) n.computeWorldMatrix(true);
      const dt = dtFrames / 60, T = fire.frame(), skin = s.sk | 0, m = s.st === 'atk' ? moveData(s.ch, s.mv) : null;
      for (const q of cloth) q.update(dt, s.f, { skin, hidden, frozen });
      heat = lerp(heat, frozen ? 0 : s.st === 'ko' ? 0.25 : s.st === 'thrown' && opp?.ch === 'frost' && s.t > 8 ? 0 : 1, 1 - Math.pow(0.9, dtFrames));
      // In somebody else's grab the rings go out. His own: the waltz (below)
      const G = GRABS.dancer, waltz = s.st === 'throwing' && s.gl === G.len, lost = s.st === 'thrown', last = clip?.id === 'da_finale' ? clip.f : -1;
      held = lerp(held, lost ? 0 : 1, 1 - Math.pow(lost ? 0.7 : 0.86, dtFrames));
      const ball = pr?.find((q) => (q.k === 'hoop' || q.k === 'disc') && q.o === index), down = (s.st === 'ko' || s.st === 'down') && s.y < 0.05 && s.t > 4;
      const guard = s.st === 'block' || s.st === 'cblock' || s.st === 'bstun' || s.st === 'cbstun';
      shield = lerp(shield, guard ? 1 : 0, 1 - Math.pow(0.72, dtFrames));
      const neck = rival?.neck_01?.getAbsolutePosition();
      rings.forEach((r, i) => {
        let way = null, big = 1, flying = false;
        if (i === 1 && m && s.mv === 'orbit' && s.t >= m.s && s.t < m.s + m.a) {
          const u = (s.t - m.s) / (m.a - 1);
          way = { x: s.x + s.f * (0.6 + 2.6 * Math.sin(Math.PI * Math.min(1, u)) ** 1.2), y: 1.3 + 0.12 * Math.sin(u * 6.28), z: -0.25 * Math.sin(u * 6.28), flat: 1.25, spin: -s.f * s.t * 0.55, fast: true }; big = 1.25;
        } else if (i && ball) {
          flying = true;
          // the hoop rolls on its edge, the disc flies flat, a little towards the camera so that it stays a ring and not a line
          way = ball.k === 'hoop' ? { x: ball.x, y: RING * 1.7 + 0.03, z: 0, flat: 0.12, spin: -ball.f * ball.a * 0.36, fast: true } : { x: ball.x, y: ball.y ?? 1.15, z: 0, q: facing(wq[i], ball.f * 0.10, 0.88, -0.46, -ball.f * ball.a * 0.6), fast: true };
          big = 1.7;
        } else if (guard) {
          // The guard: both rings leave the hands and turn crossed in front of him, one inside the other, like a burning gyroscope
          const low = s.st === 'cblock' || s.st === 'cbstun', a = T * 0.16 * (i ? 1 : -1), tilt = i ? 0.9 : -0.9;
          way = { x: s.x + s.f * 0.42, y: low ? 0.86 : 1.22, z: -0.02, q: facing(wq[i], s.f * (0.75 + 0.35 * Math.sin(a)), 0.7 * Math.cos(a) * tilt, -0.6 - 0.35 * Math.cos(a), a * 2), fast: true }; big = i ? 1.95 : 1.6;
        } else if (m && s.mv === 'riposte' && neck && i && s.t > 8 && s.t < m.s + 3) {
          const k = smooth((s.t - 8) / 6);        // it falls over the rival's head and closes round the neck
          way = { x: neck.x, y: neck.y + 0.42 * (1 - k) + 0.03, z: neck.z, q: facing(wq[i], s.f * 0.18, 1, -0.32, s.t * 0.5), fast: true }; big = 1.9 - 1.05 * k;
        } else if (waltz && s.t > 10 && neck) {
          const mx = middleOf(G, s), f = sideOf(G, s);
          if (i && s.t < G.release + 16) {
            // This one circles round the two, and in the dip it closes round the partner's neck and stays there until he has flown away
            const k = smooth((s.t - 80) / 14), a = s.t * 0.24;
            way = { x: lerp(mx, neck.x, k), y: lerp(1.12 + 0.2 * Math.sin(s.t * 0.11), neck.y + 0.02, k), z: lerp(0, neck.z, k), q: facing(wq[i], (1 - k) * 0.25 * Math.sin(a) + k * f * 0.5, 1, -0.28 - 0.2 * k, a), fast: s.t > 80 }; big = lerp(1 + 3.6 * smooth((s.t - 10) / 14), 0.8, k);
          } else if (!i && s.t < 104) { const k = smooth((s.t - 10) / 14); way = { x: mx, y: 0.05, z: 0, q: facing(wq[i], 0, 1, 0, -s.t * 0.1) }; big = 1 + 4.6 * k * smooth((108 - s.t) / 10); }
        } else if (last >= 0 && neck) {
          // Last dance: from the third blow on the rings hold the rival in the air, one falls, one climbs, and they close on the beat
          if (last > 84 && last < 157) {
            const hipY = rival.pelvis.getAbsolutePosition(), a = last * 0.16 + i * Math.PI, beat = [102, 118, 134].reduce((k, n) => Math.max(k, 1 - Math.abs(last - n) / 7), 0);
            way = { x: hipY.x, y: hipY.y + (0.55 * Math.sin(a)) * (1 - beat), z: hipY.z, q: facing(wq[i], 0.30 * Math.cos(a), 1, -0.30, last * 0.4), fast: last > 96 }; big = 1 + (3.1 - 1.3 * beat) * smooth((last - 84) / 10);
          }
        } else if (down && !frozen) { const h = r.hand.getAbsolutePosition(); way = { x: h.x, y: 0.03, z: h.z, flat: Math.PI / 2, spin: 0 }; }
        // A thrown ring is gone when it has hit; a new one grows in the hand out of the fire
        if (thrown[i] && !flying) { r.away = 0; r.wide = 1; r.grow = 0; }
        thrown[i] = flying;
        r.grow = flying ? 1 : Math.min(1, r.grow + dtFrames / 16);
        r.wide = lerp(r.wide, big, 1 - Math.pow(way?.fast ? 0.55 : 0.8, dtFrames));
        r.size = hidden ? 0 : held * smooth(r.grow) * (r.away || way ? r.wide : 1);
        carry(r, way, dtFrames);
        const strong = !!way && !down && !guard || !!m && BIG.has(s.mv) && s.t > m.s - 8 && s.t < m.s + m.a + 8;
        if (!hidden) burn(r, i, T, heat * Math.max(held * (down ? 0.5 : 1), r.grow < 1 ? 1 - r.grow : 0), strong, dt);
      });
      const now = s.st + s.mv + Math.round(s.t);
      if (waltz && !hidden && neck) {
        const mx = middleOf(G, s), k = smooth((s.t - 14) / 14) * smooth((112 - s.t) / 10);
        if (k > 0.02) { hoop(mx, 0.02, 0, 0.95, 11, -s.t * 0.10, T, 0.42 * k, 0.9 * k, 0, 0, 0.9); fire.lamp(1, mx, 0.7, -0.9, 3.2 * k); }
        const c0 = smooth((s.t - 86) / 6) * smooth((G.release + 10 - s.t) / 8);
        if (c0 > 0.02) { hoop(neck.x, neck.y - 0.03, neck.z, 0.17, 5, -s.t * 0.3, T, 0.30 * c0, 1.0 * c0); fire.lamp(1, neck.x, neck.y + 0.1, neck.z - 0.5, 5 * c0); }
        if (now !== seen && s.t === 95) fire.puff(neck.x, neck.y, 0.45);
      }
      if (m && s.mv === 'riposte' && neck && !hidden) {
        const k = smooth((s.t - 9) / 5) * smooth((m.s + 6 - s.t) / 5);
        if (k > 0.02) { hoop(neck.x, neck.y - 0.02, neck.z, 0.18, 5, -s.t * 0.4, T, 0.34 * k, 1.1 * k); fire.lamp(1, neck.x, neck.y, neck.z - 0.45, 6 * k); }
        if (now !== seen && s.t === m.s) fire.puff(neck.x, neck.y, 0.6);
      }
      // A little light runs round the crossed rings while he guards
      if (shield > 0.05 && !hidden && !frozen) fire.lamp(1, s.x + s.f * 0.55, s.st[0] === 'c' ? 0.86 : 1.22, -0.45, 1.9 * shield * fire.flicker());
      // The flat ring leaves a wake of flames
      if (ball?.k === 'disc' && !hidden) for (let i = 1; i < 6; i++) fire.flame('torch', ball.x - ball.f * (0.16 + i * 0.15), (ball.y ?? 1.15) - 0.05, (i & 1 ? 1 : -1) * 0.10, -ball.f, 0.25, 0, 0.44 - i * 0.05, 0, 0.05, 0, T + i * 9, 0.8 - i * 0.11, i & 1);
      seen = now;
      if (hidden || frozen || !m) { jet = -1; return; }
      // Fire breath: he blows through the ring, out of the mouth
      if (s.mv === 'breath' && s.t >= m.s - 2 && s.t < m.s + m.a + 5) {
        jet = jet < 0 ? 5 : jet + dtFrames * 1.03;
        const h = N.head.getAbsolutePosition(), fr = jet < 46 ? jet : 28 + (jet - 28) % 18, k = smooth((s.t - m.s + 3) / 5) * smooth((m.s + m.a + 6 - s.t) / 6);
        fire.flame('jet', h.x + s.f * 0.13, h.y + 0.035, h.z - 0.03, s.f, -0.10, 0, 2.3 * k, 0, 0.12, 0, fr, 1.15 * k, false);
        fire.lamp(1, h.x + s.f * 0.7, h.y, h.z - 0.3, 7 * k); fire.spark(h.x + s.f * 0.9, h.y, h.z, 0.5);
      } else jet = -1;
      // Carousel: a ring of fire turns round him
      if (s.mv === 'carousel' && s.t >= m.s - 6 && s.t < m.s + m.a + 6) {
        const k = clamp((s.t - m.s + 6) / 6, 0, 1) * clamp((m.s + m.a + 6 - s.t) / 6, 0, 1);
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * 6.283 + s.t * 0.42, up = 0.55 + 0.75 * (0.5 + 0.5 * Math.sin(a * 1 + s.t * 0.13));
          fire.flame('torch', s.x + Math.cos(a) * 1.2, up, Math.sin(a) * 0.55, 0, 1, 0, 0.5 * k, -Math.sin(a) * 0.35, 0.1, 0, T + i * 7, 0.95 * k, i & 1);
        }
        fire.lamp(1, s.x + s.f * 0.5, 0.8, -1.1, 3.2 * k);
      }
    },
    release() { heat = held = 1; jet = -1; shield = 0; seen = -1; thrown[0] = thrown[1] = false; for (const q of cloth) q.release(); for (const r of rings) { r.away = 0; r.size = r.wide = r.grow = 1; r.n.parent = r.hand; r.n.scaling.copyFrom(one); r.n.position.copyFrom(r.pos); r.n.rotationQuaternion = r.rot.clone(); } for (const o of old) for (const k in o) delete o[k]; },
  };
}
