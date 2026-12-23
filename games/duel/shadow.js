// شبگرد: جدول حرکت‌ها و جلوه‌های خودش (دود سیاه کف دست، تیر سایه، غیب شدن در دود، شنل شناور). مدل و انیمیشن: rig.js ، دود: fire.js ، شنل: cape.js
// فایل‌ها از art/shadow/pack_shadow.py → models/shadow. فریم‌های کلیپ‌ها با فریم‌های sim.js یکی‌اند.

import { moveData } from './sim.js';
import { SHADOW_DIR } from './fire.js';
import { sickle } from './props.js';
import { createCape, CAPE_NODES } from './cape.js';
import { defineKind, loadFiles, smooth, withParents } from './rig.js';

export const loadShadow = (part) => loadFiles(SHADOW_DIR, part === 'body' ? { glb: 'shadow.glb', cloth: 'shadow_grey.jpg' } : { bin: 'shadow_anim.bin', anim: 'shadow_anim.json' });

// Every blow is a clip of his own (moves.js) that lasts as long as the move. limb: the hand or foot that strikes, smoke stays behind it
const same = (n) => () => [[0, 0], [n, n]];
const by = (limb, names) => Object.fromEntries(names.split(' ').map((n) => [n, { clip: 'sd_' + n, limb }]));
const ATK = {
  ...by('hand_l', 'jab cjab'),
  ...by('hand_r', 'straight lowsickle longpoke darkpush lowslice turnchop twin nightrise dashchop apunch asickle wakeSickle tackle shslide tether orb'),
  ...by('ball_l', 'bootslide dive'),
  ...by('ball_r', 'fkick round lowkick sweep sneakkick dashatk duskwheel twist akick wakeHeel eclipse'),
  upper: { clip: 'sd_upper', limb: 'hand_r', reach: 0.75 },
  toss: { clip: 'sd_toss', limb: 'hand_r', map: same(40) },
  throw: { clip: 'sh30_throw', map: same(43) },
  portal: { clip: 'sd_portal' },
  ult: { clip: 'sd_ult', map: same(74) },
};

// His double (view.js draws it as a ghost) does not copy him: beside him it brings the sickle down while he tears his claws open, sent
// ahead it runs on hands and feet and leaps, the low one mows along the floor
const DOUBLE = { twin: 'sd_twin_b', sneakkick: 'sd_rush', bootslide: 'sd_slide_b' };
const double = (s) => s.ghost && s.st === 'atk' && DOUBLE[s.mv] ? { id: DOUBLE[s.mv], f: s.t, b: 2, atk: ATK[s.mv], m: moveData('shadow', s.mv) } : null;

export const shadowKind = (fire) => defineKind('shadow', {
  body: 'ShadowBody', drape: { f: 0.05, b: 0.13 }, edge: 0.35, atk: ATK, own: 'sd_', idle: 'sd_idle', intro: 'sd_intro', win: 'sd_win', throwing: 'sh31_two_of_me', thrown: 'sh32_twinned', twin: 'sh34_twin', before: { throwing: ['sh31_throw_pair', 66], thrown: ['fr32_thrown', 66] }, flips: false, airTime: 47, pose: double, double: Object.values(DOUBLE),
  look: (body) => darkLook(body, fire),
});

function darkLook({ B, scene, N }, fire) {
  const nodes = withParents(N, ['plume_01', 'hand_l', 'hand_r', 'upperarm_l', 'upperarm_r', 'ball_l', 'ball_r', 'skirt_b_01', 'skirt_b_03', 'skirt_b_04', ...CAPE_NODES]);
  const blade = sickle(B, scene, N.weapon_r);
  const cape = createCape(B, scene, N), v = new B.Vector3(), tip = new B.Vector3(), was = new B.Vector3(), lag = {};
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
    meshes: [cape.mesh, blade],
    update({ s, hidden, frozen, dtFrames, index }) {
      for (const n of nodes) n.computeWorldMatrix(true);
      const dt = Math.max(0.001, dtFrames / 60), air = s.y > 0.05 || s.st === 'fly', run = s.st === 'walkF' ? 1.4 : s.st === 'walkB' ? 2.6 : 0;
      // Going through the floor the cloth would stay behind on top of it
      const under = N.spine_03.getAbsolutePosition().y < 0.25 && (s.st === 'throwing' || s.st === 'twin' || s.y < 0);
      cape.update(dt, s.f, { skin: s.sk ? 1 : 0, hidden: hidden || under, frozen, wind: 3.8 + run, lift: air ? 3.4 : 1.8 });
      if (hidden) return;
      // The sickle: seen while the clip holds it out, smoke where it appears and goes
      const out = N.weapon_r.scaling.y;
      if (blade.isEnabled(false) !== out > 0.05) blade.setEnabled(out > 0.05);      // (view.js switches the extras of his double off)
      blade.isVisible = !under;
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
      if (out > 0.05 && !under) {
        v.set(0, 0.42, 0); B.Vector3.TransformCoordinatesToRef(v, N.weapon_r.computeWorldMatrix(true), v);
        const w = drag('b', v, dt, 0.12);
        f('shade', v.x, v.y - 0.04, v.z - 0.05, 0, 1, 0, out < 0.95 ? 1.0 : 0.6, w[0] * 1.5, w[1], 0, T + 23, (out < 0.95 ? 1 : 0.55) * grow, false);
      } else delete lag.b;
      // تیر سایه در کف دست راست جمع می‌شه تا sim پرتابش کنه
      if (a && (s.mv === 'orb' || s.mv === 'toss') && s.t > 3 && s.t < m.s) {
        const k = smooth((s.t - 3) / 12);
        fire.darkbolt(r.x + s.f * 0.06, r.y, r.z - 0.02, s.f, s.t, 0.3 + 0.35 * k, k);
        f('shade', r.x, r.y - 0.05, r.z - 0.07, 0, 1, 0, 0.8, e[0], e[1], 0, T + 5, 0.9 * k, false);
      }
      // Smoke that comes off the cloth: it lets go of the shoulders, the hood and the hem of the cape in turn, more of it when he moves fast
      const speed = Math.min(1, Math.hypot(p.x - was.x, p.y - was.y) / dt / 6); was.copyFrom(p);
      if (!s.ghost) for (let i = 0; i < 5; i++) {
        const u = (T / 62 + i * 0.37) % 1, k = Math.sin(Math.PI * u), q = i < 2 ? N[i ? 'upperarm_r' : 'upperarm_l'].getAbsolutePosition() : cape.point(i === 2 ? 0.2 : i === 3 ? 0.8 : 0.5, i === 4 ? 0.55 : 0.97, v);
        f('shade', q.x - s.f * 0.12 * u, Math.max(0.03, q.y + (i < 2 ? 0.02 : -0.08) + 0.12 * u), q.z + (i < 2 ? 0.02 : 0.05), -s.f * 0.35, 0.94, 0, 0.42 + 0.3 * u, -s.f * (0.05 + 0.25 * speed), 0.05, 0, T * 0.7 + i * 23, (0.34 + 0.3 * speed) * k * grow, i & 1);
      }
      // The rift in the air: smoke gathers between his crossed wrists, he tears it in two and throws it to the floor
      if (a && s.mv === 'portal' && s.t > 3 && s.t < 34) {
        const k = smooth((s.t - 3) / 7) * smooth((34 - s.t) / 7), l = N.hand_l.getAbsolutePosition();
        for (let i = 0; i < 5; i++) { const w = i / 4; f('shade', l.x + (r.x - l.x) * w, Math.max(0.03, l.y + (r.y - l.y) * w - 0.1), l.z + (r.z - l.z) * w - 0.08, 0, s.t < 22 ? 1 : 0.6, 0, 0.8 + 0.5 * k, d[0] * 2, d[1] * 2, 0, T * 1.2 + i * 13, 1.1 * k, i & 1); }
        fire.lamp(1, (l.x + r.x) / 2, (l.y + r.y) / 2, -0.35, 2.4 * k, 'violet');
      }
    },
    release() { grow = 0; fire.hue(0); for (const k in lag) delete lag[k]; cape.release(); },
  };
}
