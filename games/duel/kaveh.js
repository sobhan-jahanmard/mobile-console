// Kaveh: the blacksmith of the old legend, who raised his leather apron on a spear and led the people. A giant in a wolf's pelt with a
// hammer of black stone that never cooled. Slow, heavy, hits hard. He fights with his fists; the hammer hangs on his back until a move
// needs it, two forge-cut blades come out from under the pelt. His banner stands behind him when he arrives and when he has won.
// Look: the owner's concept sheet. Model: art/kaveh3/make.sh
import { GETUP, moveData } from './sim.js';
import { createMane } from './mane.js';
import { clamp, defineKind, lerp, smooth, withParents } from './rig.js';

const DIR = '/games/duel/assets/kaveh/';

// Shipped with the app: not part of the downloadable packs. His own clips come from art/kaveh3/moves_kaveh.py
export async function loadKaveh() {
  const [glb, cloth, bin, anim] = await Promise.all(['kaveh.glb', 'kaveh2.jpg', 'kaveh_anim.bin', 'kaveh_anim.json'].map(async (f) => {
    const r = await fetch(DIR + f);
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return f.endsWith('.json') ? r.json() : r.arrayBuffer();
  }));
  return { glb, cloth, bin, anim };
}

// Move → clip (see azar.js for the fields)
const ATK = {
  jab: { clip: 'kv10_jab' }, jab2: { clip: 'kv12_body' }, hook: { clip: 'kv13_fall' },
  cross: { clip: 'kv11_iron' }, crossJab: { clip: 'kv12_body' }, crossEnd: { clip: 'kv13_fall' },
  kick: { clip: 'n07_hinge_kick' }, round: { clip: 'n11_step_kick' }, boot: { clip: 'kv20_boot' },
  cjab: { clip: 'n03_crouch_jab' }, upper: { clip: 'kv14_upper', reach: 0.75 }, lowkick: { clip: 'n10_crouch_side_kick' }, sweep: { clip: 'n12_low_sweep' },
  stepkick: { clip: 'n09_advancing_kick' }, stepEnd: { clip: 'cs08_advance_finish' }, shin: { clip: 'n13_shin_strike' }, dashatk: { clip: 'kv11_iron' },
  anvil: { clip: 'kv40_cut', reach: 1.05 }, anvilEnd: { clip: 'kv43_back', reach: 1.1 },
  mallet: { clip: 'kv30_mallet', reach: 1.15 }, malletEnd: { clip: 'kv31_side', reach: 1.2 }, rivet: { clip: 'kv35_rivet', reach: 1.0 },
  apunch: { clip: 'ar01_air_hook' }, astab: { clip: 'ar02_air_stab' }, akick: { clip: 'ar03_air_kick' },
  wakeRise: { clip: 'kv15_temper', reach: 0.75 }, wakeLow: { clip: 'ct02_recovery_sweep' },
  throw: { clip: 'kv50_anvil', map: (m) => [[0, 0], [m.s, 7], [m.s + m.a, 11], [m.s + m.a + m.r, 0]] },
  // Specials
  bellows: { clip: 'kv16_bellows', mute: true }, shears: { clip: 'kv41_shears', reach: 1.0 }, quake: { clip: 'kv32_quake' }, ram: { clip: 'kv42_ram' },
  mill: { clip: 'kv33_mill' }, temper: { clip: 'kv15_temper' }, dropforge: { clip: 'kv34_drop' },
  ult: { clip: 'kv11_iron' },
};
// Which weapon a move needs. Everything else is fists and feet
export const HAMMER = new Set(['mallet', 'malletEnd', 'rivet', 'quake', 'mill', 'dropforge', 'ult']);
export const BLADES = new Set(['anvil', 'anvilEnd', 'shears', 'astab']);

// He doesn't flip up like the others: he rolls onto his feet and stands up out of a crouch, one heavy push
function pose(s, cin) {
  if (s.st !== 'getup' || cin) return null;
  const e = (a, b) => smooth((s.t - a) / (b - a)), sg = s.pn ? -1 : 1, up = clamp((s.t - 17) / (GETUP - 17), 0, 1);
  return { id: 'mv05_jump', f: s.t < 17 ? 30 : 46 + 18 * up, b: 4, yaw: s.pn ? Math.PI * (1 - e(8, 21)) : 0, pitch: sg * 90 * (1 - e(4, 18)), rise: 0.16 * Math.sin(Math.PI * clamp((s.t - 4) / 15, 0, 1)) };
}

export const kavehKind = (fire) => defineKind('kaveh', {
  body: 'KavehBody', edge: 0.4, drape: { f: 0.1, b: 0.07, thigh: 0.125, lift: 0.6 }, atk: ATK, pose, idle: 'kv00_idle', intro: 'kv01_intro', win: 'kv02_victory',
  throwing: 'kv50_anvil', thrown: 'kv51_struck', airTime: 50,
  look: (body) => smithLook(body, fire),
});

// Hair and beard: heavy, a little stiff, they come after every turn of the head
const LOCKS = [
  { bones: ['hair_b_1', 'hair_b_2', 'hair_b_3'], stiff: [0.10, 0.035], fall: 0.5, damp: 0.90 },
  { bones: ['hair_l_1', 'hair_l_2', 'hair_l_3'], stiff: [0.12, 0.045], fall: 0.5, damp: 0.89 },
  { bones: ['hair_r_1', 'hair_r_2', 'hair_r_3'], stiff: [0.12, 0.045], fall: 0.5, damp: 0.89 },
  { bones: ['beard_1', 'beard_2'], stiff: [0.30, 0.14], fall: 0.4, damp: 0.86 },
];
const BODY = [['spine_02', 'neck_01', 0.17], ['upperarm_l', 'upperarm_r', 0.12], ['neck_01', 'head', 0.09]];

function smithLook({ B, N, outer }, fire) {
  const mane = createMane(B, N, LOCKS, BODY), banner = N.K_Banner, hide = N.K_Cloth;
  // It faces the camera, whichever way he looks: it hangs in his own mirrored space, turned like the model itself
  if (banner) { banner.parent = outer; banner.rotationQuaternion = null; banner.rotation.set(0, 0.22, 0); banner.scaling.set(1, 1, -1); hide.rotationQuaternion = null; banner.setEnabled(false); }
  let raised = 0;
  // Driven into the floor behind him: it falls the last metre, stands, and shivers from the blow
  function standard(want, dt, x) {
    if (!banner) return;
    const was = raised;
    raised = clamp(raised + (want ? dt : -dt * 1.5), 0, 60);
    if (banner.isEnabled() !== raised > 0) banner.setEnabled(raised > 0);
    if (!raised) return;
    const u = Math.min(1, raised / 9), shiver = Math.exp(-Math.max(0, raised - 9) / 14) * Math.min(1, raised / 9);
    banner.position.set(-0.62, 2.9 * (1 - u * u), 0.5);
    banner.rotation.z = 0.035 + 0.03 * shiver * Math.sin(raised * 0.9);
    hide.rotation.x = 0.05 * Math.sin(sway * 0.045) + 0.025 * Math.sin(sway * 0.11 + 1) + 0.22 * shiver * Math.sin(raised * 0.42);
    sway += dt;
    if (was < 9 && raised >= 9) { fire.spark(x, 0.05, 0.5, 1); fire.puff?.(x, 0.1, 0.5); }
  }
  let sway = 0;
  const mounts = withParents(N, ['grip_l', 'grip_r', 'hip_l', 'hip_r', 'sling', 'hand_r']);
  const arm = (node, home, hand) => ({ node, home: N[home], hand: N[hand], k: 0 });
  const hammer = arm(N.K_Axe, 'sling', 'grip_r'), blades = [arm(N.K_Left, 'hip_l', 'grip_l'), arm(N.K_Right, 'hip_r', 'grip_r')], all = [hammer, ...blades];
  for (const w of all) { w.node.rotationQuaternion ??= B.Quaternion.Identity(); w.space = w.node.parent; }
  for (const b of blades) b.node.setEnabled(false);
  const inv = new B.Matrix(), A = new B.Matrix(), s = new B.Vector3(), p0 = new B.Vector3(), p1 = new B.Vector3(), q0 = new B.Quaternion(), q1 = new B.Quaternion();

  // From the place it hangs to the hand and back: k 0 = hung, 1 = held
  function carry(w, out, dt) {
    w.k = clamp(w.k + (out ? 0.2 : -0.09) * dt, 0, 1);
    w.space.getWorldMatrix().invertToRef(inv);
    w.home.getWorldMatrix().multiplyToRef(inv, A); A.decompose(s, q0, p0);
    w.hand.getWorldMatrix().multiplyToRef(inv, A); A.decompose(s, q1, p1);
    const k = smooth(w.k);
    B.Vector3.LerpToRef(p0, p1, k, w.node.position);
    w.node.position.y += 0.12 * Math.sin(Math.PI * k);          // over the shoulder, not through it
    B.Quaternion.SlerpToRef(q0, q1, k, w.node.rotationQuaternion);
    w.node.computeWorldMatrix(true);
  }
  const at = new B.Vector3(), HEAD = new B.Vector3(0.12, 0.585, 0), EDGE = new B.Vector3(0.05, 0.34, 0);
  const hot = new B.Vector3(), low = new B.Vector3(), SHAFT = new B.Vector3(0, HEAD.y, 0);
  // The stone lands on the floor, not in it: the haft slides back through his hands
  function onFloor() {
    const n = hammer.node;
    B.Vector3.TransformCoordinatesToRef(SHAFT, n.getWorldMatrix(), low);
    const fall = (n.getAbsolutePosition().y - low.y) / SHAFT.y;
    if (low.y >= 0.15 || fall < 0.1) return;
    const back = Math.min(0.32, (0.15 - low.y) / fall);
    SHAFT.rotateByQuaternionToRef(n.rotationQuaternion, low);
    n.position.addInPlace(low.scaleInPlace(-back / SHAFT.y));
    n.computeWorldMatrix(true);
  }
  let heat = 1;
  return {
    meshes: [],
    update({ s: me, clip, hidden, frozen, dtFrames, index }) {
      if (hidden) { banner?.setEnabled(false); return; }
      mane.update(dtFrames / 60, frozen);
      const won = me.st === 'win' && me.t > 8 || me.mv === 'ult' && clip?.id === 'kv30_mallet' && clip.f > 30;
      if (!frozen) standard(won || me.st === 'intro' && me.t < 52, me.st === 'intro' && me.t < 4 ? 60 : dtFrames, outer.position.x - me.f * 0.62);
      for (const n of mounts) n.computeWorldMatrix(true);
      const m = me.st === 'atk' ? moveData(me.ch, me.mv) : null, T = fire.frame();
      // In the finisher the hammer comes out for the last blow only
      const busy = (set) => me.mv === 'ult' && m ? set === HAMMER && clip?.id === 'kv30_mallet' : !!m && set.has(me.mv) && me.t < m.s + m.a + (m.r || 12) * 0.7;
      if (!frozen) { carry(hammer, busy(HAMMER) || me.st === 'win' || me.st === 'intro' && me.t < 42, dtFrames); for (const b of blades) { const out = busy(BLADES); carry(b, out, dtFrames); if (b.node.isEnabled() !== b.k > 0) b.node.setEnabled(b.k > 0); } }
      if (!frozen && hammer.k > 0.5) onFloor();
      heat = lerp(heat, frozen ? 0 : me.st === 'ko' ? 0.3 : m && m.heavy ? 1.5 : 1, 1 - Math.pow(0.88, dtFrames));
      if (heat < 0.05) return;
      // The hammer gives off a low heat; whatever strikes burns brighter
      const blow = m ? smooth((me.t - m.s + 7) / 7) * smooth((m.s + m.a + 8 - me.t) / 8) : 0;
      const h = N.hand_r.getAbsolutePosition(), e = B.Vector3.TransformCoordinatesToRef(HEAD, hammer.node.getWorldMatrix(), hot);
      fire.lamp(index, e.x, e.y, e.z - 0.2 - 0.25 * hammer.k, (0.15 + 0.15 * hammer.k + 0.8 * blow) * heat * fire.flicker());
      if (me.mv === 'bellows' && m) {
        // One long breath out of the open palm, as far as the move reaches
        const k = smooth((me.t - m.s + 3) / 5) * smooth((m.s + m.a + 7 - me.t) / 9);
        if (k > 0.02) {
          fire.flame('jet', h.x + me.f * 0.12, h.y, h.z - 0.03, me.f, -0.04, 0, 2.2 * k, 0, 0.1, 0, Math.max(0, (me.t - m.s) * 1.6), 1.1 * k, false);
          fire.lamp(1, h.x + me.f * 0.7, h.y, h.z - 0.3, 6 * k); fire.spark(h.x + me.f * 0.9, h.y, h.z, 0.5);
        }
      }
      if (me.mv === 'quake' && m) {
        // The crack runs from the hammer to the end of the reach, low flames stand up along it one after the other
        for (let i = 0; i < 6; i++) {
          const u = me.t - m.s - i * 1.5, k = smooth(u / 3) * smooth((15 - u) / 9), x = me.x + me.f * (0.95 + i * 0.38);
          if (k < 0.02) continue;
          fire.flame('torch', x, -0.03, i & 1 ? 0.1 : -0.12, me.f * 0.25, 1, 0, (0.85 - i * 0.05) * k, 0, 0.1, 0, T + i * 23, k, i & 1);
          if (u < 4) fire.spark(x, 0.05, 0, 0.6);
          if (i === 2) fire.lamp(1, x, 0.35, -0.4, 5 * k);
        }
      }
      if (blow > 0.05 && me.mv !== 'bellows') {
        const w = HAMMER.has(me.mv) && hammer.k > 0.5 ? [hammer, HEAD] : BLADES.has(me.mv) ? [blades[1], EDGE] : null;
        if (w) B.Vector3.TransformCoordinatesToRef(w[1], w[0].node.getWorldMatrix(), at); else at.copyFrom(h);
        fire.flame('torch', at.x, at.y - 0.03, at.z, 0, 1, 0, (w ? 0.4 : 0.26) * blow, -outer.scaling.x * 0.12 * blow, 0, 0, T, 0.75 * blow, false);
        fire.spark(at.x, at.y, at.z, 0.2 * blow);
      }
    },
    release() { heat = 1; for (const w of all) w.k = 0; for (const b of blades) b.node.setEnabled(false); raised = 0; banner?.setEnabled(false); mane.reset(); },
  };
}
