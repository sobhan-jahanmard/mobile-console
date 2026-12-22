// شبگرد: جدول حرکت‌ها و جلوه‌های خودش (دود سیاه کف دست، تیر سایه، غیب شدن در دود، شنل شناور). مدل و انیمیشن: rig.js ، دود: fire.js ، شنل: cape.js
// فایل‌ها از art/shadow/pack_shadow.py → models/shadow. فریم‌های کلیپ‌ها با فریم‌های sim.js یکی‌اند.

import { moveData } from './sim.js';
import { SHADOW_DIR } from './fire.js';
import { createCape, CAPE_NODES } from './cape.js';
import { defineKind, loadFiles, smooth, withParents } from './rig.js';

export const loadShadow = (part) => loadFiles(SHADOW_DIR, part === 'body' ? { glb: 'shadow.glb', cloth: 'shadow_grey.jpg' } : { bin: 'shadow_anim.bin', anim: 'shadow_anim.json' });

// limb: دست یا پایی که می‌زنه (ازش دود می‌مونه)
const same = (n) => () => [[0, 0], [n, n]];
const ATK = {
  jab: { clip: 'sh10_jab', limb: 'hand_l' },
  straight: { clip: 'sh11_straight', limb: 'hand_r' },
  fkick: { clip: 'n07_hinge_kick', limb: 'ball_r' },
  round: { clip: 'sh13_roundhouse', limb: 'ball_r' },
  cjab: { clip:'sh10_jab', limb:'hand_l' },
  upper: { clip: 'sh14_uppercut', limb: 'hand_r', reach: 0.75 },
  bootslide: { clip: 'fr41_slide', limb: 'ball_l', map: (m) => [[0, 0], [m.s, 14], [m.s + m.a, 30], [m.s + m.a + m.r, 54]] },
  lowsickle: { clip: 'cs09_low_hand', limb: 'hand_r' },
  longpoke: { clip: 'sp09c_hilt_poke', limb: 'hand_r' },
  darkpush: { clip: 'sp05_palm_fire', limb: 'hand_r', mute: true, map: (m) => [[0, 0], [m.s, 22], [m.s + m.a, 30], [m.s + m.a + m.r, 46]] },
  lowslice: { clip: 'sh12_low_kick', limb: 'ball_r' },
  lowkick: { clip: 'sh12_low_kick', limb: 'ball_r' },
  sweep: { clip: 'sh15_sweep', limb: 'ball_r' },
  // چرخش و ضربه از بالا (ایستاده دفاع می‌شه)
  turnchop: { clip: 'ar04_hop_stab', limb: 'hand_r' },
  sneakkick: { clip: 'n09_advancing_kick', limb: 'ball_r' },
  twin: { clip: 'cs07_rear_finish', limb: 'hand_r' },
  dashatk: { clip:'sh12_low_kick', limb:'ball_r' },
  duskwheel: { clip: 'ar05_hop_spin_kick', limb: 'ball_r' },
  twist: { clip: 'sh13_roundhouse', limb: 'ball_r' },
  nightrise: { clip: 'n05_rising_cut', limb: 'hand_r' },
  dashchop: { clip: 'ar04_hop_stab', limb: 'hand_r' },
  apunch: { clip: 'sh20_jump_punch', limb: 'hand_r', map: same(40) },
  asickle: { clip: 'ar06_descending_blade', limb: 'hand_r' },
  akick: { clip: 'sh21_jump_kick', limb: 'ball_l', map: same(40) },
  dive: { clip: 'ar03_air_kick', limb: 'ball_r', map: (m) => [[0, 0], [m.s, 9], [m.s + m.a, 20], [m.s + m.a + 20, 48]] },
  wakeSickle: { clip: 'ct01_rising_blade', limb: 'hand_r' },
  wakeHeel: { clip: 'ct02_recovery_sweep', limb: 'ball_r' },
  throw: { clip: 'sh30_throw', map: same(43) },
  orb: { clip: 'sh40_shadow_bolt', limb: 'hand_r', map: same(43) },
  // سایه‌ها: خودش فقط با دست می‌فرستدشون
  tackle: { clip: 'sh40_shadow_bolt', limb: 'hand_r', map: (m) => [[0, 0], [m.s, 18], [m.s + m.a + m.r, 43]] },
  shslide: { clip: 'sh40_shadow_bolt', limb: 'hand_r', map: (m) => [[0, 0], [m.s, 18], [m.s + m.a + m.r, 43]] },
  toss: { clip: 'n05_rising_cut', limb: 'hand_r', map: (m) => [[0, 0], [m.s, 15], [m.s + m.a + m.r, 50]] },
  tether: { clip:'sh40_shadow_bolt', limb:'hand_r', map:m => [[0,0],[m.s,18],[m.s+m.a,24],[m.s+m.a+m.r,43]] },
  eclipse: { clip: 'ar05_hop_spin_kick', limb: 'ball_r' },
  portal: { clip:'sh02_victory', map:m => [[0,6],[m.s,38],[m.s+m.a+m.r,80]] },
  ult: { clip:'sh41_shadow_strike', map:m => [[0,0],[m.s,12],[m.s+m.a,18],[m.s+m.a+m.r,54]] },
};

export const shadowKind = (fire) => defineKind('shadow', {
  body: 'ShadowBody', dye: '#ff4a4a', atk: ATK, idle: 'sh00_idle', intro: 'sh01_intro', win: 'sh02_victory', throwing: 'sh31_two_of_me', thrown: 'sh32_twinned', twin: 'sh34_twin', before: { throwing: ['sh31_throw_pair', 66], thrown: ['fr32_thrown', 66] }, flips: false, airTime: 47,
  look: (body) => darkLook(body, fire),
});

function darkLook({ B, scene, N }, fire) {
  const nodes = withParents(N, ['plume_01', 'hand_l', 'hand_r', 'ball_l', 'ball_r', ...CAPE_NODES]);
  const cape = createCape(B, scene, N), v = new B.Vector3(), tip = new B.Vector3(), lag = {};
  const palm = (n, y, out) => { v.set(0, y, 0); B.Vector3.TransformCoordinatesToRef(v, N[n].getWorldMatrix(), out); return out; };
  let grow = 0;
  // دود از حرکت دست عقب می‌مونه
  function drag(id, p, dt, k) {
    const L = lag[id] || (lag[id] = { x: p.x, y: p.y, vx: 0, vy: 0 }), w = Math.min(1, dt * 7);
    let x = (p.x - L.x) / dt, y = (p.y - L.y) / dt;
    if (x * x + y * y > 400) x = y = 0;
    L.vx += (x - L.vx) * w; L.vy += (y - L.vy) * w; L.x = p.x; L.y = p.y;
    const n = Math.hypot(L.vx, L.vy) * k, c = n > 0.5 ? 0.5 / n : 1;
    return [-L.vx * k * c, -L.vy * k * c];
  }
  return {
    meshes: [cape.mesh],
    update({ s, hidden, frozen, dtFrames, index }) {
      for (const n of nodes) n.computeWorldMatrix(true);
      const dt = Math.max(0.001, dtFrames / 60), air = s.y > 0.05 || s.st === 'fly', run = s.st === 'walkF' ? 1.4 : s.st === 'walkB' ? 2.6 : 0;
      // Going through the floor the cloth would stay behind on top of it
      const under = N.spine_03.getAbsolutePosition().y < 0.25 && (s.st === 'throwing' || s.st === 'twin' || s.y < 0);
      cape.update(dt, s.f, { skin: s.sk ? 1 : 0, hidden: hidden || under, frozen, wind: 3.8 + run, lift: air ? 3.4 : 1.8 });
      if (hidden) return;
      fire.hue(s.sk);
      const a = s.st === 'atk' ? ATK[s.mv] : null, m = a ? moveData('shadow', s.mv) : null, f = fire.flame, T = fire.frame() * 1.35 + index * 29;
      grow += ((frozen || s.st === 'ko' ? 0 : 1) - grow) * (1 - Math.pow(0.88, dtFrames));
      if (grow < 0.03) return;
      // کف دست چپ: ستون دود سیاه. مشت راست و دور پاها: کمی
      const show = s.st === 'win' ? smooth((s.t - 10) / 20) : s.st === 'intro' ? smooth((62 - s.t) / 30) : 0;
      const p = N.plume_01.getAbsolutePosition(), d = drag('l', p, dt, 0.13), r = palm('hand_r', 0.08, tip), e = drag('r', r, dt, 0.13), low = s.y < 0.3 ? 1 : 0;
      f('shade', p.x, p.y - 0.03, p.z + 0.03, 0, 1, 0, 0.95 + 0.35 * show, d[0], d[1], 0, T, (0.9 + 0.2 * show) * grow, false);
      f('shade', p.x, p.y - 0.03, p.z - 0.06, 0, 1, 0, 0.66, d[0] * 1.2, d[1], 0, T + 31, 0.6 * grow, true);
      f('shade', r.x, r.y - 0.02, r.z - 0.05, 0, 1, 0, 0.5, e[0], e[1], 0, T + 19, 0.5 * grow, true);
      for (const [n, o] of [['ball_l', 7], ['ball_r', 43]]) { const q = palm(n, 0, v.clone()); f('shade', q.x - s.f * 0.06, Math.max(0.02, q.y - 0.06), q.z + 0.05, -s.f * 0.25, 0.97, 0, 0.5, 0, 0, 0, T * 0.8 + o, 0.42 * grow * low, o > 20); }
      // ردّ دود پشت دست یا پایی که می‌زنه
      if (a && a.limb && s.t >= m.s - 3 && s.t <= m.s + (m.a || 1) + 4) {
        const q = palm(a.limb, 0.05, v.clone()), w = drag('x', q, dt, 0.10);
        f('shade', q.x, q.y - 0.03, q.z - 0.08, 0, 1, 0, 0.75, w[0] * 1.6, w[1], 0, T + 11, 0.8 * grow, false);
      } else delete lag.x;
      // تیر سایه در کف دست راست جمع می‌شه تا sim پرتابش کنه
      if (a && (s.mv === 'orb' || s.mv === 'toss') && s.t > 3 && s.t < m.s) {
        const k = smooth((s.t - 3) / 12);
        fire.darkbolt(r.x + s.f * 0.06, r.y, r.z - 0.02, s.f, s.t, 0.3 + 0.35 * k, k);
        f('shade', r.x, r.y - 0.05, r.z - 0.07, 0, 1, 0, 0.8, e[0], e[1], 0, T + 5, 0.9 * k, false);
      }
      // قبل از غیب شدن، دود از زمین بالا میاد و می‌گیردش
      if (a && s.mv === 'strike' && s.t < m.hide) {
        const k = smooth((s.t - 2) / 8);
        for (let i = 0; i < 7; i++) f('shade', s.x + (i - 3) * 0.11, 0.02 + (i % 3) * 0.3 * k, i % 2 ? -0.26 : 0.16, 0, 1, 0, 1.0 + 0.9 * k, 0, 0, 0, T * 1.3 + i * 17, 1.2 * k, i & 1);
      }
    },
    release() { grow = 0; fire.hue(0); for (const k in lag) delete lag[k]; cape.release(); },
  };
}
