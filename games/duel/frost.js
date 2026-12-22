// یخ‌زاد: جدول حرکت‌ها و جلوه‌های خودش (بخار سرد کف دست‌ها، تیر یخ بین دو کف دست، ردّ یخ زیر سُر خوردن). مدل و انیمیشن: rig.js ، یخ: ice.js
// فایل‌ها از art/frost/pack_frost.py → models/frost. فریم‌های کلیپ‌ها با فریم‌های sim.js یکی‌اند.

import { moveData } from './sim.js';
import { FROST_DIR } from './fire.js';
import { clamp, defineKind, loadFiles, smooth, withParents } from './rig.js';

export const loadFrost = (part) => loadFiles(FROST_DIR, part === 'body' ? { glb: 'frost.glb', cloth: 'frost_light.jpg' } : { bin: 'frost_anim.bin', anim: 'frost_anim.json', cold: 'cold.json' });

// limb: دست یا پایی که می‌زنه (ازش بخار سرد می‌ریزه)
const same = (n) => () => [[0, 0], [n, n]];
const ATK = {
  jab: { clip: 'fr10_jab', limb: 'hand_l' },
  straight: { clip: 'fr11_straight', limb: 'hand_r' },
  fkick: { clip: 'n07_hinge_kick', limb: 'ball_r' },
  round: { clip: 'fr13_roundhouse', limb: 'ball_r' },
  cjab: { clip: 'n03_crouch_jab', limb:'hand_l' },
  upper: { clip: 'fr14_uppercut', limb: 'hand_r', reach: 0.75 },
  lowkick: { clip: 'fr12_low_kick', limb: 'ball_l' },
  swingkick: { clip: 'n10_crouch_side_kick', limb: 'ball_r' },
  axebash: { clip: 'n02_body_slice', limb: 'hand_r' },
  riseaxe: { clip: 'n05_rising_cut', limb: 'hand_r' },
  shinshatter: { clip: 'n13_shin_strike', limb: 'ball_r' },
  sweep: { clip: 'fr15_sweep', limb: 'ball_r' },
  // دو تبر از بالا (ایستاده دفاع می‌شه)
  hammer: { clip: 'sp09b_heavy_cut', limb: 'hand_r' },
  pushkick: { clip: 'n09_advancing_kick', limb: 'ball_r' },
  dashatk: { clip:'fr11_straight', limb:'hand_r' },
  axewheel: { clip: 'sp09d_blade_sweep', limb: 'hand_r' },
  heelturn: { clip: 'ar05_hop_spin_kick', limb: 'ball_r' },
  icerise: { clip: 'n05_rising_cut', limb: 'hand_r' },
  dashknee: { clip: 'n09_advancing_kick', limb: 'ball_r' },
  dashspin: { clip: 'ar05_hop_spin_kick', limb: 'ball_r' },
  apunch: { clip: 'fr20_jump_punch', limb: 'hand_l', map: same(40) },
  astraight: { clip: 'ar02_air_stab', limb: 'hand_r' },
  akick: { clip: 'fr21_jump_kick', limb: 'ball_r', map: same(40) },
  wakeAxe: { clip: 'ct01_rising_blade', limb: 'hand_r' },
  wakeHeel: { clip: 'ct02_recovery_sweep', limb: 'ball_r' },
  throw: { clip: 'fr30_throw', map: same(43) },
  shot: { clip: 'fr40_ice_shot', map: same(42) },
  slide: { clip: 'fr41_slide', limb: 'ball_l', map: same(54) },
  gust: { clip:'fr11_straight', limb:'hand_r', map:m => [[0,0],[m.s,11],[m.s+m.a,14],[m.s+m.a+m.r,31]] },
  spire: { clip:'fr14_uppercut', limb:'hand_r' },
  glacier: { clip:'fr02_victory', map:m => [[0,6],[m.s,37],[m.s+m.a+m.r,69]] },
  // یخ خزنده: دست رو به زمین می‌کوبه
  creep: { clip: 'sp04_hearth_mid', mute: true, map: (m) => [[0, 0], [m.s, 20], [m.s + m.a + 8, 36], [m.s + m.a + m.r, 58]] },
  // رگبار: سه بار پرتاب پشت هم
  barrage: { clip: 'fr40_ice_shot', map: (m) => [[0, 0], [m.s, 18], [m.s + m.volley[2], 24], [m.s + m.a + m.r, 42]] },
  airaxe: { clip: 'ar06_descending_blade', limb: 'hand_r', map: (m) => [[0, 0], [m.s, 12], [m.s + 8, 21], [m.s + 40, 56]] },
  ult: { clip:'fr41_slide', map:m => [[0,0],[m.s,14],[m.s+m.a,26],[m.s+m.a+m.r,54]] },
};

export const frostKind = (ice) => defineKind('frost', {
  body: 'FrostBody', atk: ATK, idle: 'fr00_idle', intro: 'fr01_intro', win: 'fr02_victory', throwing: 'fr31_winter_lock', thrown: 'fr32_locked', before: { throwing: ['fr31_throw_pair', 66], thrown: ['fr32_thrown', 66] }, flips: false, airTime: 47,
  look: (body) => iceLook(body, ice),
});

function iceLook({ B, N, outer }, ice) {
  const nodes = withParents(N, ['plume_01', 'hand_l', 'hand_r', 'ball_l', 'ball_r']);
  const pl = new B.Vector3(), pr = new B.Vector3(), v = new B.Vector3(), lag = {}, d1 = {}, d2 = {};
  const palm = (n, y, out) => { v.set(0, y, 0); B.Vector3.TransformCoordinatesToRef(v, N[n].getWorldMatrix(), out); return out; };
  let grow = 0, slideX = 0, lastT = 0;
  // بخار از حرکت دست عقب می‌مونه
  function drag(id, p, dt, k, out) {
    const L = lag[id] || (lag[id] = { x: p.x, y: p.y, vx: 0, vy: 0 }), w = Math.min(1, dt * 7);
    let x = (p.x - L.x) / dt, y = (p.y - L.y) / dt;
    if (x * x + y * y > 400) x = y = 0;
    L.vx += (x - L.vx) * w; L.vy += (y - L.vy) * w; L.x = p.x; L.y = p.y;
    const n = Math.hypot(L.vx, L.vy) * k, c = n > 0.5 ? 0.5 / n : 1;
    out.x = -L.vx * k * c; out.y = -L.vy * k * c;
    return out;
  }
  return {
    meshes: [],
    update({ s, hidden, frozen, dtFrames, now, index }) {
      for (const n of nodes) n.computeWorldMatrix(true);
      palm('hand_l', 0.08, pl); palm('hand_r', 0.08, pr);
      const a = s.st === 'atk' ? ATK[s.mv] : null, m = a ? moveData('frost', s.mv) : null, dt = Math.max(0.001, dtFrames / 60);
      const active = !!m && s.t >= m.s - 2 && s.t <= m.s + (m.a || 1) + 2;
      if (hidden) return;
      // بخار سرد: از کف دست چپ بالا می‌ره (مثل شعله‌ی آتشبان)، از مشت راست کمی. شروع راند و پیروزی: ستون بلند
      const show = s.st === 'intro' ? smooth((s.t - 12) / 16) * smooth((66 - s.t) / 12) : s.st === 'win' ? smooth((s.t - 10) / 20) : 0;
      const gather = (s.mv === 'shot' || s.mv === 'barrage') && a ? smooth(s.t / 10) * smooth((m.s + 8 - s.t) / 8) : 0;
      const want = frozen || s.st === 'ko' ? 0 : 1; grow += (want - grow) * (1 - Math.pow(0.88, dtFrames));
      if (grow > 0.03) {
        const p = N.plume_01.getAbsolutePosition(), T = ice.frame() * 1.5 + index * 23, f = ice.flame, px = p.x, py = p.y - 0.03, pz = p.z;
        const d = drag('l', p, dt, 0.13, d1), e = drag('r', pr, dt, 0.13, d2), H = 1.1 + 0.4 * show, hit = (n) => (active && a.limb === n ? 0.5 : 0) + gather * 0.35;
        f('cold', px, py, pz + 0.03, 0, 1, 0, H, d.x, d.y, 0, T, (0.95 + 0.2 * show) * grow, false);
        f('cold', px, py, pz - 0.06, 0, 1, 0, H * 0.72, d.x * 1.2, d.y, 0, T + 31, 0.7 * grow, true);
        if (hit('hand_l')) f('cold', pl.x, pl.y - 0.02, pl.z - 0.08, 0, 1, 0, 1, d.x * 1.5, d.y, 0, T + 12, hit('hand_l') * grow, true);
        // دور مشت راست: هوای سرد از روی دست پایین می‌ریزه
        f('cold', pr.x, pr.y + 0.03, pr.z - 0.04, -s.f * 0.5, -0.86, 0, 0.55 + 0.3 * hit('hand_r'), e.x, e.y, 0, T + 47, (0.6 + hit('hand_r')) * grow, false);
        f('cold', pr.x, pr.y - 0.02, pr.z - 0.06, 0, 1, 0, 0.45 + 0.4 * hit('hand_r'), e.x, e.y, 0, T + 19, (0.55 + hit('hand_r')) * grow, true);
        ice.chill(px, py + 0.1, pz, 0.12, 0.5 + 2 * show);
        ice.lamp(0, px, py + 0.2, pz - 0.25, (0.7 + 0.9 * show) * grow, true);
      }
      if (active && a.limb) { const p = palm(a.limb, 0.05, v.clone()); ice.chill(p.x, p.y, p.z, 0.09, 4); }
      // تیر یخ: بین دو دست جمع می‌شه و همراه دست‌ها جلو می‌ره تا sim پرتابش کنه
      if (a && (s.mv === 'shot' || s.mv === 'barrage' || s.mv === 'airaxe') && s.t > 3 && s.t < m.s) {
        const k = smooth((s.t - 3) / 12), x = (pl.x + pr.x) / 2, y = (pl.y + pr.y) / 2, z = (pl.z + pr.z) / 2;
        ice.dart(x + s.f * 0.08, y, z, s.f, k * 0.95, now * 14, 0.5 + 0.5 * k); ice.chill(x, y, z, 0.2 * (1.2 - k), 7);
      }
      // سُر خوردن: ردّ یخ تا جایی که رسیده، بلورهای ریز دو طرفش
      if (a && s.mv === 'slide' && s.t >= m.s - 2 && s.t <= m.s + m.a) {
        if (s.t < lastT || lastT < m.s - 2) slideX = s.x;
        const p = palm('ball_l', 0.05, v.clone());
        ice.floe('slide' + index, slideX - s.f * 0.1, s.x + s.f * 0.35, 0.36, 0.22, 0.55);
        ice.chill(s.x, 0.1, 0, 0.22, 7); ice.chill(p.x, p.y, p.z, 0.1, 5);
        if (lastT !== s.t && s.t % 3 === 0) {
          const side = s.t % 2 ? 0.26 : -0.22;
          ice.spike(s.x - s.f * 0.15, side, 0.12 + Math.random() * 0.16, 0.18, -s.f * 0.5, 0.5); ice.shards(p.x, 0.08, 2, 1.6, s.f, 0.5, 0.05);
        }
      }
      lastT = s.st === 'atk' ? s.t : 0;
    },
    release() { grow = 0; lastT = 0; for (const k in lag) delete lag[k]; },
  };
}
