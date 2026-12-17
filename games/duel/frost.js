// یخ‌زاد: جدول حرکت‌ها و جلوه‌های خودش (بلور دست‌ها، تیر یخ بین دو کف دست، ردّ یخ زیر سُر خوردن). مدل و انیمیشن: rig.js ، یخ: ice.js
// فایل‌ها از art/frost/pack_frost.py → models/frost. فریم‌های کلیپ‌ها با فریم‌های sim.js یکی‌اند.

import { moveData } from './sim.js';
import { FROST_DIR } from './ice.js';
import { clamp, defineKind, lerp, loadFiles, smooth, withParents } from './rig.js';

export const loadFrost = () => loadFiles(FROST_DIR, { glb: 'frost.glb', bin: 'frost_anim.bin', anim: 'frost_anim.json', cloth: 'frost_light.jpg' });

// limb: دست یا پایی که می‌زنه (ازش بخار سرد می‌ریزه)
const same = (n) => () => [[0, 0], [n, n]];
const ATK = {
  jab: { clip: 'fr10_jab', limb: 'hand_l' },
  straight: { clip: 'fr11_straight', limb: 'hand_r' },
  lowkick: { clip: 'fr12_low_kick', limb: 'ball_l' },
  round: { clip: 'fr13_roundhouse', limb: 'ball_r' },
  upper: { clip: 'fr14_uppercut', limb: 'hand_r', reach: 0.75 },
  sweep: { clip: 'fr15_sweep', limb: 'ball_r' },
  apunch: { clip: 'fr20_jump_punch', limb: 'hand_l', map: same(40) },
  akick: { clip: 'fr21_jump_kick', limb: 'ball_r', map: same(40) },
  throw: { clip: 'fr30_throw', map: same(43) },
  shot: { clip: 'fr40_ice_shot', map: same(42) },
  slide: { clip: 'fr41_slide', limb: 'ball_l', map: same(54) },
};

export const frostKind = (ice) => defineKind('frost', {
  body: 'FrostBody', atk: ATK, idle: 'fr00_idle', intro: 'fr01_intro', win: 'fr02_victory', throwing: 'fr31_throw_pair', holdFrom: 0, thrown: 'fr32_thrown', flips: false, airTime: 36,
  look: (body) => iceLook(body, ice),
});

function iceLook({ B, N, outer }, ice) {
  const nodes = withParents(N, ['hand_l', 'hand_r', 'ball_l', 'ball_r']);
  const left = ice.mesh('iceHandL', ice.hands.l, ice.handMat, N.hand_l), right = ice.mesh('iceHandR', ice.hands.r, ice.handMat, N.hand_r);
  const arm = ice.mesh('iceArm', ice.hands.arm, ice.handMat, N.lowerarm_r), fan = ice.mesh('iceFan', ice.hands.fan, ice.handMat, outer);
  fan.setEnabled(false);
  const meshes = [left, right, arm, fan], pl = new B.Vector3(), pr = new B.Vector3(), v = new B.Vector3();
  const palm = (n, y, out) => { v.set(0, y, 0); B.Vector3.TransformCoordinatesToRef(v, N[n].getWorldMatrix(), out); return out; };
  let kl = 1, kr = 1, slideX = 0, lastT = 0, kf = 0;
  return {
    meshes,
    update({ s, hidden, frozen, dtFrames, now, index }) {
      for (const n of nodes) n.computeWorldMatrix(true);
      palm('hand_l', 0.08, pl); palm('hand_r', 0.08, pr);
      const a = s.st === 'atk' ? ATK[s.mv] : null, m = a ? moveData('frost', s.mv) : null;
      const active = !!m && s.t >= m.s - 2 && s.t <= m.s + (m.a || 1) + 2;
      // بلورهای مشتی که می‌زنه یا سرما جمع می‌کنه بزرگ می‌شن
      const gather = s.mv === 'shot' && a ? clamp(s.t / 14, 0, 1) * (s.t < m.s + 6 ? 1 : 0) : 0;
      const u = 1 - Math.pow(0.7, dtFrames);
      kl = lerp(kl, 1 + (active && a.limb === 'hand_l' ? 0.55 : 0) + gather * 0.5, u); kr = lerp(kr, 1 + (active && a.limb === 'hand_r' ? 0.75 : 0) + gather * 0.5, u);
      left.scaling.setAll(kl); right.scaling.setAll(kr);
      if (hidden) return;
      // بخار سرد: کمی همیشه از دست‌ها، بیشتر از دست و پایی که ضربه می‌زنه
      if (!frozen) { ice.chill(pl.x, pl.y, pl.z, 0.07, 0.9); ice.chill(pr.x, pr.y, pr.z, 0.06, 0.6); }
      if (active && a.limb) { const p = palm(a.limb, 0.05, v.clone()); ice.chill(p.x, p.y, p.z, 0.09, 5); }
      // بلور بزرگ بالای کف دست: شروع راند و پیروزی
      const show = s.st === 'intro' ? smooth((s.t - 18) / 16) * smooth((62 - s.t) / 10) : s.st === 'win' ? smooth((s.t - 12) / 20) : 0;
      kf = show; if (fan.isEnabled() !== kf > 0.01) fan.setEnabled(kf > 0.01);
      if (kf > 0.01) {
        fan.position.set((pl.x - outer.position.x) * outer.scaling.x, pl.y - outer.position.y + 0.035 + Math.sin(now * 2.2) * 0.008, pl.z);
        fan.rotation.y = now * 0.7; fan.scaling.setAll(kf);
        ice.chill(pl.x, pl.y + 0.15, pl.z, 0.16, 3 * kf);
      }
      // تیر یخ: بین دو دست جمع می‌شه و همراه دست‌ها جلو می‌ره تا sim پرتابش کنه
      if (a && s.mv === 'shot' && s.t > 3 && s.t < m.s) {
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
    release() { kl = kr = 1; lastT = 0; fan.setEnabled(false); },
  };
}
