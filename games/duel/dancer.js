// Ember Dancer: the fire dancer with two burning rings. His body stands on the shared skeleton, so he plays the clips of the
// common library; the move table, the rings, the flying cloth and the braid are his own. Model: art/ember2/game1-4.py
import { moveData } from './sim.js';
import { GRABS } from './grabs.js';
import { clamp, defineKind, lerp, smooth, withParents } from './rig.js';
import { CAPE_NODES } from './cape.js';
import { createRibbon, ribbonTexture } from './ribbon.js';

const DIR = '/games/duel/assets/dancer/';
export const RING = 0.188;                         // radius of a ring (art/ember2/game2.py)

// Shipped with the app, like Kratos: not part of the downloadable packs.
export async function loadDancer() {
  const [glb, cloth] = await Promise.all(['dancer.glb', 'dancer2.jpg'].map(async (f) => {
    const r = await fetch(DIR + f);
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return r.arrayBuffer();
  }));
  return { glb, cloth };
}

// Move → clip (see azar.js for the fields)
const ATK = {
  jab: { clip: 'n01_straight' }, jab2: { clip: 'cs01_double' }, hook: { clip: 'cs02_double_finish' },
  cross: { clip: 'n04_rear_strike' }, crossJab: { clip: 'cs06_rear_front' }, crossEnd: { clip: 'cs07_rear_finish' },
  kick: { clip: 'n07_hinge_kick' }, kick2: { clip: 'cs10_low_hand_kick' }, round: { clip: 'n11_step_kick' },
  cjab: { clip: 'n03_crouch_jab' }, upper: { clip: 'n06_uppercut', reach: 0.75 }, lowkick: { clip: 'n10_crouch_side_kick' }, sweep: { clip: 'n12_low_sweep' },
  arc: { clip: 'n02_body_slice' }, rising: { clip: 'n05_rising_cut' }, flipkick: { clip: 'n08_flip_kick' }, qlow: { clip: 'n14_quick_low' },
  crown: { clip: 'sp09b_heavy_cut' }, stepkick: { clip: 'n09_advancing_kick' }, shin: { clip: 'n13_shin_strike' },
  arcKick: { clip: 'cs03_slice_kick' }, arcEnd: { clip: 'cs05_slice_leg' }, twirl: { clip: 'sp09d_blade_sweep' }, stepEnd: { clip: 'cs08_advance_finish' },
  shinHand: { clip: 'cs09_low_hand' }, shinRise: { clip: 'n05_rising_cut' },
  dashatk: { clip: 'cs12_advance_blade' }, dashkick: { clip: 'n09_advancing_kick' }, dashsweep: { clip: 'n12_low_sweep' },
  apunch: { clip: 'ar01_air_hook' }, astab: { clip: 'ar02_air_stab' }, akick: { clip: 'ar03_air_kick' }, aspin: { clip: 'ar05_hop_spin_kick' },
  wakeRing: { clip: 'ct01_rising_blade' }, wakeLow: { clip: 'ct02_recovery_sweep' },
  throw: { clip: 'th01_throw_fwd', map: (m) => [[0, 0], [m.s, 6], [m.s + m.a, 9], [m.s + m.a + m.r, 0]] },
  // Specials
  orbit: { clip: 'cs11_lash_finish', mute: true, map: (m, c) => [[0, 0], [m.s, c.ev.hit_on], [m.s + m.a, c.ev.hit_on + 8], [m.s + m.a + m.r, c.len]] },
  roll: { clip: 'n10_crouch_side_kick', mute: true },
  breath: { clip: 'sp05_palm_fire', mute: true, map: (m) => [[0, 0], [m.s, 22], [m.s + m.a, 46], [m.s + m.a + m.r, 70]] },
  carousel: { clip: 'sp07_ring_of_fire', map: (m) => [[0, 0], [m.s, 18], [m.hits[0], 34], [m.s + m.a, 44], [m.s + m.a + m.r, 92]] },
  spin: { clip: 'cs12_advance_blade' },
  sunrise: { clip: 'ct01_rising_blade' },
  skyfall: { clip: 'ar06_descending_blade' },
  ult: { clip: 'sp07_ring_of_fire', map: (m) => [[0, 0], [m.s, 18], [m.s + m.a, 34], [m.s + m.a + m.r, 92]] },
};

export const dancerKind = (fire) => defineKind('dancer', {
  body: 'DancerBody', atk: ATK, idle: 'mv01_idle', intro: 'sp07_ring_of_fire', win: 'rx18_victory',
  throwing: 'th01_throw_fwd', holdFrom: 9, thrown: 'rx16_thrown', flips: true, airTime: 50, limbs: 0,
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
    return { s, n, hand: N['hand_' + s], pos: n.position.clone(), rot: q, away: 0, spin: 0, size: 1, x: 0, y: 0, z: 0 };
  });
  const W = new B.Matrix(), L = new B.Matrix(), one = new B.Vector3(1, 1, 1), sc = new B.Vector3(), rq = new B.Quaternion(), wp = new B.Vector3(), goal = new B.Vector3(), gq = new B.Quaternion(), v = new B.Vector3(), c = new B.Vector3(), ax = new B.Vector3(), ay = new B.Vector3();
  const X = new B.Vector3(1, 0, 0), Y = new B.Vector3(0, 1, 0), Z = new B.Vector3(0, 0, 1);
  function carry(r, way, dt) {
    // way: null (in the hand) or { x, y, z, flat, spin }
    r.away = way ? Math.min(1, r.away + dt * (way.fast ? 0.5 : 0.12)) : Math.max(0, r.away - dt * 0.16);
    if (!r.away) {
      if (r.n.parent !== r.hand) { r.n.parent = r.hand; r.n.scaling.copyFrom(one); }
      r.n.position.copyFrom(r.pos); r.n.rotationQuaternion.copyFrom(r.rot);
    } else {
      B.Matrix.ComposeToRef(one, r.rot, r.pos, L); L.multiplyToRef(r.hand.getWorldMatrix(), W); W.decompose(sc, rq, wp);
      if (way) { r.x = way.x; r.y = way.y; r.z = way.z; r.flat = way.flat; r.spin = way.spin; }
      B.Quaternion.RotationAxis(X, r.flat).multiplyToRef(B.Quaternion.RotationAxis(Z, r.spin), gq);
      const k = smooth(r.away);
      r.n.parent = null; r.n.scaling.copyFrom(sc);
      B.Vector3.LerpToRef(wp, goal.set(r.x, r.y, r.z), k, r.n.position);
      B.Quaternion.SlerpToRef(rq, gq, k, r.n.rotationQuaternion ??= new B.Quaternion());
    }
    if (r.size !== 1 || !r.n.scaling.equals(one)) { if (!r.away) r.n.scaling.setAll(Math.max(0.001, r.size)); else r.n.scaling.scaleInPlace(Math.max(0.001, r.size)); }
    r.n.computeWorldMatrix(true);
  }
  const old = [{}, {}];
  function burn(r, i, T, power, big, dt) {
    if (power < 0.03 || r.size < 0.1) return;
    const M = r.n.getWorldMatrix();
    B.Vector3.TransformCoordinatesToRef(B.Vector3.ZeroReadOnly, M, c);
    B.Vector3.TransformNormalToRef(X, M, ax); B.Vector3.TransformNormalToRef(Y, M, ay);
    // The flames stay behind the way the ring moves
    const o = old[i]; let dx = 0, dy = 0, dz = 0;
    if (o.x !== undefined) { const k = 0.09 / Math.max(dt, 0.004); dx = clamp((o.x - c.x) * k, -0.4, 0.4); dy = clamp((o.y - c.y) * k, -0.4, 0.4); dz = clamp((o.z - c.z) * k, -0.4, 0.4); }
    o.vx = lerp(o.vx || 0, dx, 0.35); o.vy = lerp(o.vy || 0, dy, 0.35); o.vz = lerp(o.vz || 0, dz, 0.35); o.x = c.x; o.y = c.y; o.z = c.z;
    const n = big ? 9 : 7, a0 = 0.7, span = 6.283 - 2 * a0;       // not at the grip
    for (let j = 0; j < n; j++) {
      const a = Math.PI + a0 + span * (j + 0.5) / n, R = (RING - 0.012) * r.size, x = c.x + (ax.x * Math.cos(a) + ay.x * Math.sin(a)) * R, y = c.y + (ax.y * Math.cos(a) + ay.y * Math.sin(a)) * R, z = c.z + (ax.z * Math.cos(a) + ay.z * Math.sin(a)) * R;
      fire.flame('torch', x, y - 0.015, z, 0, 1, 0, (big ? 0.46 : 0.27) * (0.85 + 0.25 * Math.sin(j * 2.7 + i)) * r.size, o.vx, o.vy, o.vz, T + j * 17.3 + i * 31, 0.85 * power, j & 1);
    }
    fire.spark(c.x, c.y, c.z, RING * 1.6);
    fire.lamp(i, c.x + outer.scaling.x * 0.12, c.y - 0.05, c.z - 0.22, (big ? 2.8 : 0.75) * fire.flicker() * power);      // away from his own face
  }

  let heat = 1, jet = -1, held = 1;
  return {
    meshes: cloth.map((q) => q.mesh),
    update({ s, opp, hidden, frozen, dtFrames, index, pr }) {
      for (const n of nodes) n.computeWorldMatrix(true);
      const dt = dtFrames / 60, T = fire.frame(), skin = s.sk | 0, m = s.st === 'atk' ? moveData(s.ch, s.mv) : null;
      for (const q of cloth) q.update(dt, s.f, { skin, hidden, frozen });
      heat = lerp(heat, frozen ? 0 : s.st === 'ko' ? 0.25 : s.st === 'thrown' && opp?.ch === 'frost' && s.t > 8 ? 0 : 1, 1 - Math.pow(0.9, dtFrames));
      // His own grab: the rings leave the hands and circle the two like a carousel, until the throw. In somebody else's grab they go out
      const circle = s.st === 'throwing' && s.t > 2 && s.t < GRABS.dancer.release - 2, lost = s.st === 'thrown';
      held = lerp(held, lost ? 0 : 1, 1 - Math.pow(lost ? 0.7 : 0.86, dtFrames));
      const ball = pr?.find((q) => q.k === 'hoop' && q.o === index), down = (s.st === 'ko' || s.st === 'down') && s.y < 0.05 && s.t > 4;
      rings.forEach((r, i) => {
        let way = null;
        if (i === 1 && m && s.mv === 'orbit' && s.t >= m.s && s.t < m.s + m.a) {
          const u = (s.t - m.s) / (m.a - 1);
          way = { x: s.x + s.f * (0.6 + 2.6 * Math.sin(Math.PI * Math.min(1, u)) ** 1.2), y: 1.3 + 0.12 * Math.sin(u * 6.28), z: -0.25 * Math.sin(u * 6.28), flat: 1.25, spin: -s.f * s.t * 0.55, fast: true };
        } else if (!i && ball) way = { x: ball.x, y: RING + 0.045, z: 0, flat: 0, spin: -ball.f * ball.a * 0.42, fast: true };
        else if (circle && opp) {
          const a = s.t * 0.21 * -s.f + i * Math.PI, R = 0.95 * smooth(s.t / 14);
          way = { x: (s.x + opp.x) / 2 + Math.cos(a) * R, y: 1.05 + 0.32 * Math.sin(a * 1.5 + i), z: Math.sin(a) * R * 0.85, flat: 0.5 * Math.sin(a), spin: s.t * 0.5 };
        }
        else if (down && !frozen) { const h = r.hand.getAbsolutePosition(); way = { x: h.x, y: 0.03, z: h.z, flat: Math.PI / 2, spin: r.spin }; }
        r.size = hidden ? 0 : held;
        carry(r, way, dtFrames);
        const big = !!way && !down || !!m && (['twirl', 'carousel', 'spin', 'sunrise', 'crown', 'rising', 'skyfall', 'ult', 'shinRise', 'wakeRing'].includes(s.mv)) && s.t > m.s - 8 && s.t < m.s + m.a + 8;
        if (!hidden) burn(r, i, T, heat * held * (down ? 0.5 : 1), big, dt);
      });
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
    release() { heat = held = 1; jet = -1; for (const q of cloth) q.release(); for (const r of rings) { r.away = 0; r.size = 1; r.n.parent = r.hand; r.n.scaling.copyFrom(one); r.n.position.copyFrom(r.pos); r.n.rotationQuaternion = r.rot.clone(); } for (const o of old) for (const k in o) delete o[k]; },
  };
}
