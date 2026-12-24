// یخ‌زاد: جدول حرکت‌ها و جلوه‌های خودش (بخار سرد کف دست‌ها، تیر یخ بین دو کف دست، ردّ یخ زیر سُر خوردن). مدل و انیمیشن: rig.js ، یخ: ice.js
// مدل از art/ice_hashashin (حشاشین یخ) → models/frost. دورش همیشه یخه: مه سرد، بلورهای چرخان، زمین یخ‌زده (پایین، aura). فریم‌های کلیپ‌ها با فریم‌های sim.js یکی‌اند.

import { moveData } from './sim.js';
import { FROST_DIR } from './fire.js';
import { iceAxe } from './props.js';
import { clamp, defineKind, loadFiles, smooth, withParents } from './rig.js';

export const loadFrost = (part) => loadFiles(FROST_DIR, part === 'body' ? { glb: 'frost.glb', cloth: 'frost_light.jpg' } : { bin: 'frost_anim.bin', anim: 'frost_anim.json', cold: 'cold.json' });

// Every blow is a clip of his own (moves.js) that lasts as long as the move. limb: the hand or foot that strikes, it trails cold vapour
const same = (n) => () => [[0, 0], [n, n]];
const by = (limb, names) => Object.fromEntries(names.split(' ').map((n) => [n, { clip: 'fz_' + n, limb }]));
const ATK = {
  ...by('hand_l', 'jab cjab shot barrage'),
  ...by('hand_r', 'straight dashatk axebash hammer axewheel icerise wakeAxe riseaxe gust spire creep glacier'),
  ...by('ball_l', 'fkick lowkick slide'),
  ...by('ball_r', 'round swingkick sweep shinshatter pushkick heelturn dashknee dashspin wakeHeel'),
  upper: { clip: 'fz_upper', limb: 'hand_r', reach: 0.75 },
  apunch: { clip: 'fz_apunch', limb: 'hand_r' }, astraight: { clip: 'fz_astraight', limb: 'hand_r' }, akick: { clip: 'fz_akick', limb: 'ball_l' },
  airaxe: { clip: 'fz_airaxe', limb: 'hand_r', map: same(40) },
  throw: { clip: 'fr30_throw', map: same(43) },
  ult: { clip: 'fz_ult', map: same(74) },
};

export const frostKind = (ice) => defineKind('frost', {
  body: 'FrostBody', drape: { f: 0.14, b: 0.10, thigh: 0.115, lift: 1.3 }, edge: 0.4, atk: ATK, own: 'fz_', idle: 'fz_idle', intro: 'fz_intro', win: 'fz_win', throwing: 'fr31_winter_lock', thrown: 'fr32_locked', before: { throwing: ['fr31_throw_pair', 66], thrown: ['fr32_thrown', 66] }, flips: false, airTime: 47,
  look: (body) => iceLook(body, ice),
});

/** Crystals that hang in the air round him: a ring of [at, direction, length, radius, tail], points up. low: the ring at his knees */
function haloOf(low) {
  let seed = low ? 71 : 23; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, out = [], n = low ? 7 : 6;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.7 * r()) / n * 2 * Math.PI, d = (low ? 0.58 : 0.52) + 0.14 * r(), y = (r() - 0.5) * (low ? 0.4 : 0.72), l = 0.05 + 0.13 * r() ** 1.6, w = 0.013 + 0.10 * l;
    // it leans along its way round, with a point at both ends
    out.push([[Math.cos(a) * d, y, Math.sin(a) * d], [-Math.sin(a) * 0.5 + 0.7 * (r() - 0.5), 1, Math.cos(a) * 0.5 + 0.7 * (r() - 0.5)], l, w, 0.6 + 0.4 * r()]);
  }
  return out;
}

const BEHIND = 0.17, BEFORE = 0.15;      // metres from the palm: a hand with its claws fits between the two

function iceLook({ B, scene, N, outer }, ice) {
  const axe = iceAxe(B, scene, N.weapon_r);
  const halo = [0, 1].map((i) => ice.make('iceHalo' + i, haloOf(i), { tile: 2.6, alpha: 0.7, glow: 0.45 }));
  const nodes = withParents(N, ['plume_01', 'hand_l', 'hand_r', 'ball_l', 'ball_r', 'pelvis', 'spine_03']);
  const axeTip = new B.Vector3(), pl = new B.Vector3(), pr = new B.Vector3(), v = new B.Vector3(), lag = {}, d1 = {}, d2 = {};
  const palm = (n, y, out) => { v.set(0, y, 0); B.Vector3.TransformCoordinatesToRef(v, N[n].getWorldMatrix(), out); return out; };
  // A sheet of vapour lies wholly behind the hand or wholly in front of it, seen from the camera: through the hand it would cut off fingers
  const eye = new B.Vector3(), at = new B.Vector3();
  const off = (x, y, z, d) => { eye.copyFrom(scene.activeCamera.globalPosition); at.set(x, y, z); eye.subtractInPlace(at).normalize(); return at.addInPlace(eye.scaleInPlace(d)); };
  let grow = 0, cold = 0, spin = 0, slideX = 0, lastT = 0, floorT = 0;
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
  /** The cold round his whole body: mist that rolls off his shoulders and lies round his feet, two rings of small crystals that turn against each other, frost under him */
  function aura(s, frozen, dtFrames, index, show) {
    const lies = s.st === 'down' || s.st === 'ko' || s.st === 'fly' || s.st === 'thrown', hits = s.st === 'atk' || s.st === 'throwing';
    cold += ((frozen || lies ? 0 : 1) - cold) * (1 - Math.pow(0.9, dtFrames)); spin += dtFrames * (0.012 + 0.03 * show);
    const on = cold > 0.03; for (const m of halo) m.setEnabled(on);
    if (!on) return;
    const hip = N.pelvis.getAbsolutePosition(), chest = N.spine_03.getAbsolutePosition(), T = ice.frame() * 1.1 + index * 41, foot = Math.max(0, s.y || 0);
    // in a blow the rings draw back a little, so that the hand or foot that strikes is seen
    halo.forEach((m, i) => {
      const k = cold * (hits ? 0.82 : 1) * (1 + 0.18 * show), turn = (i ? -1 : 1) * spin + index * 2;
      m.position.set(hip.x, (i ? hip.y * 0.42 + foot * 0.58 : (hip.y + chest.y) / 2 + 0.12) + 0.035 * Math.sin(spin * 2.6 + i * 2), hip.z); m.rotation.set(0.10 * (i ? 1 : -1), turn, 0.08); m.scaling.setAll(k);
    });
    const f = ice.flame, q = (n, x, y, z, d, ...rest) => { const p = off(x, y, z, d); f(n, p.x, p.y, p.z, ...rest); };
    q('cold', chest.x - s.f * 0.10, chest.y + 0.02, chest.z, -0.34, -s.f * 0.25, 0.97, 0, 1.25 + 0.3 * show, 0, 0, 0, T, (0.55 + 0.25 * show) * cold, false);
    q('cold', hip.x - s.f * 0.12, hip.y - 0.1, hip.z, -0.36, -s.f * 0.3, 0.95, 0, 1.15, 0, 0, 0, T + 17, 0.45 * cold, true);
    if (foot < 0.3) {
      q('cold', hip.x + 0.12, 0.02, 0, -0.3, 0.92, 0.38, 0, 0.95, 0, 0, 0, T + 9, 0.5 * cold, false);
      q('cold', hip.x - 0.12, 0.02, 0, -0.3, -0.92, 0.38, 0, 0.95, 0, 0, 0, T + 29, 0.5 * cold, true);
      if (s.st !== 'thrown') ice.floe('aura' + index, hip.x - 0.12, hip.x + 0.12, 0.38, 0.12, 0.5);
      ice.chill(hip.x, 0.12, 0, 0.42, 1.6 * cold);
    }
    ice.chill(chest.x, chest.y, chest.z, 0.34, (1.6 + 2 * show) * cold);
  }
  return {
    meshes: [axe, ...halo],
    update({ s, hidden, frozen, dtFrames, now, index }) {
      for (const n of nodes) n.computeWorldMatrix(true);
      palm('hand_l', 0.08, pl); palm('hand_r', 0.08, pr);
      const a = s.st === 'atk' ? ATK[s.mv] : null, m = a ? moveData('frost', s.mv) : null, dt = Math.max(0.001, dtFrames / 60);
      const active = !!m && s.t >= m.s - 2 && s.t <= m.s + (m.a || 1) + 2;
      if (hidden) { for (const m of halo) m.setEnabled(false); return; }
      // بخار سرد: از کف دست چپ بالا می‌ره (مثل شعله‌ی آتشبان)، از مشت راست کمی. شروع راند و پیروزی: ستون بلند
      const show = s.st === 'intro' ? smooth((s.t - 12) / 16) * smooth((66 - s.t) / 12) : s.st === 'win' ? smooth((s.t - 10) / 20) : 0;
      const gather = (s.mv === 'shot' || s.mv === 'barrage') && a ? smooth(s.t / 10) * smooth((m.s + 8 - s.t) / 8) : 0;
      aura(s, frozen, dtFrames, index, show);
      const want = frozen || s.st === 'ko' ? 0 : 1; grow += (want - grow) * (1 - Math.pow(0.88, dtFrames));
      if (grow > 0.03) {
        const p = N.plume_01.getAbsolutePosition(), T = ice.frame() * 1.5 + index * 23, f = ice.flame, px = p.x, py = p.y - 0.03, pz = p.z;
        const d = drag('l', p, dt, 0.13, d1), e = drag('r', pr, dt, 0.13, d2), H = 1.1 + 0.4 * show, hit = (n) => (active && a.limb === n ? 0.5 : 0) + gather * 0.35;
        const cold = (x, y, z, d, ...rest) => { const q = off(x, y, z, d); f('cold', q.x, q.y, q.z, ...rest); };
        cold(px, py, pz, -BEHIND, 0, 1, 0, H, d.x, d.y, 0, T, (0.95 + 0.2 * show) * grow, false);
        cold(px, py, pz, BEFORE, 0, 1, 0, H * 0.72, d.x * 1.2, d.y, 0, T + 31, 0.36 * grow, true);
        if (hit('hand_l')) cold(pl.x, pl.y - 0.02, pl.z, BEFORE + 0.02, 0, 1, 0, 1, d.x * 1.5, d.y, 0, T + 12, hit('hand_l') * grow, true);
        // دور مشت راست: هوای سرد از روی دست پایین می‌ریزه
        cold(pr.x, pr.y + 0.03, pr.z, -BEHIND, -s.f * 0.5, -0.86, 0, 0.55 + 0.3 * hit('hand_r'), e.x, e.y, 0, T + 47, (0.6 + hit('hand_r')) * grow, false);
        cold(pr.x, pr.y - 0.02, pr.z, BEFORE, 0, 1, 0, 0.45 + 0.4 * hit('hand_r'), e.x, e.y, 0, T + 19, (0.32 + hit('hand_r')) * grow, true);
        ice.chill(px, py + 0.1, pz, 0.12, 0.5 + 2 * show);
        ice.lamp(0, px + s.f * 0.15, py, pz - 0.45, (0.2 + 0.4 * show) * grow, true);      // weak: his hood is white and close to the hand
      }
      // The axe of ice: seen while the clip holds it out, breaking up in cold air when it goes
      const out = N.weapon_r.scaling.y;
      axe.isVisible = out > 0.05 && !frozen;
      if (out > 0.05) { v.set(0, 0.5, 0); B.Vector3.TransformCoordinatesToRef(v, N.weapon_r.computeWorldMatrix(true), axeTip); ice.chill(axeTip.x, axeTip.y, axeTip.z, 0.14, out < 0.95 ? 8 : 2.5); }
      if (active && a.limb) { const p = palm(a.limb, 0.05, v.clone()); ice.chill(p.x, p.y, p.z, 0.09, 4); }
      const first = !!m && lastT < m.s && s.t >= m.s && lastT > 0;
      // The axe throws splinters along its way; where it meets the floor, ice stands up around the edge
      if (active && !frozen && out > 0.5 && lastT !== s.t) {
        ice.shards(axeTip.x, axeTip.y, 2, 2.2, s.f, 0.7, 0.05);
        if (!s.y && axeTip.y < 0.4 && s.t >= m.s && floorT !== m.s) {
          floorT = m.s; ice.floe('axe' + index, axeTip.x - 0.12, axeTip.x + 0.2, 0.34, 0.3, 0.6); ice.shards(axeTip.x, 0.1, 9, 3, s.f, 1.3, 0.07);
          for (const [dx, dz, h] of [[0.02, 0.16, 0.34], [0.2, -0.1, 0.26], [-0.18, -0.14, 0.2], [0.34, 0.12, 0.17]]) ice.spike(axeTip.x + s.f * dx, dz, h, 0.3, s.f * 0.35, 0.6);
        }
      }
      if (!a || s.t < m.s) floorT = 0;
      // The ice shot: a lance grows between the drawn hands, its butt in the rear palm, until the palm drives it out
      if (a && s.mv === 'shot' && s.t > 4 && s.t < m.s) {
        const k = smooth((s.t - 4) / 9), go = smooth((s.t - 14.5) / 3), u = 0.55 + 0.4 * go;
        const x = pr.x + (pl.x - pr.x) * u, y = pr.y + (pl.y - pr.y) * u, z = pr.z + (pl.z - pr.z) * u;
        ice.dart(x + s.f * 0.1 * go, y, z, s.f, k * 1.12, k * 2.2 + go * 5, 0.22 + 0.42 * k);
        ice.chill(x, y, z, 0.26 * (1.15 - k), 9); ice.chill(pl.x, pl.y, pl.z, 0.07, 3);
      }
      if (first && s.mv === 'shot') { ice.shards(pr.x, pr.y, 8, 2.8, s.f, 0.5, 0.05); ice.cloud(pr.x + s.f * 0.1, pr.y, 0.2, 10, 0.3); }
      if (a && (s.mv === 'barrage' || s.mv === 'airaxe') && s.t > 3 && s.t < m.s) {
        const k = smooth((s.t - 3) / 12), x = (pl.x + pr.x) / 2, y = (pl.y + pr.y) / 2, z = (pl.z + pr.z) / 2;
        ice.dart(x + s.f * 0.08, y, z, s.f, k * 0.95, now * 14, 0.5 + 0.5 * k); ice.chill(x, y, z, 0.2 * (1.2 - k), 7);
      }
      // سُر خوردن: ردّ یخ تا جایی که رسیده، بلورهای ریز دو طرفش
      if (a && s.mv === 'slide' && s.t >= m.s - 2 && s.t <= m.s + m.a) {
        if (s.t < lastT || lastT < m.s - 2) slideX = s.x;
        const p = palm('ball_l', 0.05, v.clone());
        ice.floe('slide' + index, slideX - s.f * 0.15, s.x + s.f * 0.5, 0.42, 0.35, 0.7);
        ice.chill(s.x, 0.1, 0, 0.22, 7); ice.chill(p.x, p.y, p.z, 0.1, 6);
        // the bow wave at his heel, and the furrow his claws rake behind him
        if (lastT !== s.t) {
          ice.shards(p.x + s.f * 0.08, 0.06, 1, 2.6, s.f, 0.9, 0.055);
          if (s.t % 2 === 0) ice.shards(pr.x, Math.max(0.04, pr.y - 0.08), 1, 1.8, -s.f, 0.8, 0.035);
        }
        ice.chill(pr.x, 0.06, pr.z, 0.08, 5);
        if (lastT !== s.t && s.t % 3 === 0) {
          const side = s.t % 2 ? 0.26 : -0.22;
          ice.spike(s.x - s.f * 0.15, side, 0.15 + Math.random() * 0.2, 0.18, -s.f * 0.5, 0.5); ice.shards(p.x, 0.08, 2, 1.6, s.f, 0.5, 0.05);
        }
      }
      lastT = s.st === 'atk' ? s.t : 0;
    },
    release() { grow = cold = spin = 0; for (const m of halo) m.setEnabled(false); lastT = floorT = 0; for (const k in lag) delete lag[k]; },
  };
}
