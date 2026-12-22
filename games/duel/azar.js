// آتشبان: جدول حرکت‌ها و جلوه‌های خودش (آتش دست و شمشیر، زنجیر گداخته، ستون آتش). مدل و انیمیشن: rig.js
// فایل‌ها از art/azar/pack_game.py → models/azar

import { moveData } from './sim.js';
import { AZAR_DIR } from './fire.js';
import { clamp, defineKind, lerp, loadFiles, smooth, withParents } from './rig.js';

const PI = Math.PI;

// part: 'clips' (every match needs them, the other fighters play them too) or 'body'
export const loadAzar = (part) => loadFiles(AZAR_DIR, part === 'body' ? { glb: 'azar.glb', cloth: 'azar_red.jpg' } : { bin: 'azar_anim.bin', anim: 'azar_anim.json', fire: 'fire.json' });

// ---------------- کدوم کلیپ برای کدوم حرکت ----------------
// clip: نام کلیپ · reach: نقطه‌ی برخورد جلوی بدن (متر؛ اگه نباشه از خود کلیپ)
// map(m): جفت‌های [فریم sim ، فریم کلیپ] · mute: آتش کف دست کلیپ خاموش · turn: از این فریم بدن کلیپ پشت‌ورو شده
const ATK = {
  jab: { clip: 'n01_straight' },
  jab2: { clip: 'cs01_double' },
  hook: { clip: 'cs02_double_finish' },
  cross: { clip: 'n04_rear_strike' },
  crossJab: { clip: 'cs06_rear_front' },
  emberFist: { clip: 'cs07_rear_finish' },
  // خشم شمشیر: ضربه‌ی سنگین دو دستی
  wrath: { clip: 'sp09b_heavy_cut' },
  kick: { clip: 'n07_hinge_kick' },
  round: { clip: 'n11_step_kick' },
  cjab: { clip: 'n03_crouch_jab' },
  upper: { clip: 'n06_uppercut', reach: 0.75 },
  lowkick: { clip: 'n10_crouch_side_kick' },
  qlow: { clip: 'n14_quick_low' },
  sweep: { clip: 'n12_low_sweep' },
  gutcut: { clip: 'n02_body_slice' },
  cutkick: { clip: 'cs03_slice_kick' },
  cutjab: { clip: 'cs04_slice_hand' },
  cutkick2: { clip: 'cs05_slice_leg' },
  risesword: { clip: 'n05_rising_cut' },
  flipkick: { clip: 'n08_flip_kick' },
  stepkick: { clip: 'n09_advancing_kick' },
  cinder: { clip: 'cs08_advance_finish' },
  slash: { clip: 'cs11_lash_finish' },
  shin: { clip: 'n13_shin_strike' },
  shinFist: { clip: 'cs09_low_hand' },
  shinKick: { clip: 'cs10_low_hand_kick' },
  dashatk: { clip: 'cs12_advance_blade' },
  bladewheel: { clip: 'sp09d_blade_sweep' },
  bladewheel2: { clip: 'sp09d_blade_sweep' },
  kick2: { clip: 'cs10_low_hand_kick' },
  skycut: { clip: 'n05_rising_cut' },
  dashkick: { clip: 'n09_advancing_kick' },
  dashsweep: { clip: 'n12_low_sweep' },
  apunch: { clip: 'ar01_air_hook' },
  astab: { clip: 'ar02_air_stab' },
  akick: { clip: 'ar03_air_kick' },
  wakeBlade: { clip: 'ct01_rising_blade' },
  wakeLow: { clip: 'ct02_recovery_sweep' },
  throw: { clip: 'th04_blade_grab', map: (m) => [[0, 0], [m.s, 6], [m.s + m.a, 9], [m.s + m.a + m.r, 0]] },
  tele: { clip: 'sp02_ash_step', reach: 0.9, turn: 17, map: (m) => [[0, 4], [4, 12], [m.tele, 21], [m.s, 27], [m.s + m.a, 32], [m.s + m.a + m.r, 62]] },
  airtele: { clip: 'sp03_air_ash_step', reach: 0.9, map: (m) => [[0, 0], [m.hide, 8], [m.tele, 16], [m.s, 22], [m.s + m.a, 34], [m.s + m.a + 30, 58]] },
  lash: { clip: 'sp01_fire_lash', chain: true, map: (m) => [[0, 2], [m.s, 17], [m.s + m.a, 26], [m.s + m.a + 20, 46], [m.s + m.a + m.r, 86]] },
  palm: { clip: 'sp05_palm_fire', map: (m) => [[0, 0], [m.s, 22], [m.s + m.a, 46], [m.s + m.a + m.r, 70]] },
  pillar: { clip: 'sp04_hearth_mid', map: (m) => [[0, 0], [m.s, 20], [m.s + m.a, 36], [m.s + m.a + m.r, 58]] },
  comet: { clip: 'sp06_comet_rush', map: (m) => [[0, 0], [m.vxFrom, 12], [m.s, 25], [m.s + m.a, 31], [m.s + m.a + m.r, 71]] },
  // چرخش زنجیر: کلیپ دو ضربه‌ی اولش روی دو ضربه‌ی حرکت میفته
  whirl: { clip: 'sp07_ring_of_fire', map: (m) => [[0, 0], [m.s, 18], [m.hits[0], 34], [m.s + m.a, 44], [m.s + m.a + m.r, 92]] },
  ult: { clip: 'sp06_comet_rush', map: (m) => [[0, 0], [m.s, 12], [m.s + m.a, 24], [m.s + m.a + m.r, 71]] },
};

const LINKS = 150, LINK_GAP = 0.062;                // زنجیر: تعداد حلقه‌ها و فاصله‌شون
const EDGE = [0.71, -0.704];                       // لبه‌ی تیغ در فضای weapon_r (x ، z)

export const azarKind = (fire) => defineKind('ember', {
  body: 'AzarBody', atk: ATK, idle: 'mv01_idle', intro: 'sp08_kindle_blade', win: 'rx18_victory', throwing: 'th04_blade_grab', holdFrom: 8, thrown: 'rx20_grabbed', flips: true, airTime: 50,
  look: (body) => fireLook(body, fire),
});

let linkMat = null;
function fireLook({ B, scene, N, outer, lib }, fire) {
  const KNIFE = lib.t.filter((n) => n.startsWith('lash_')).sort().pop();   // حلقه‌ی آخر زنجیر: چاقو
  if (!linkMat || linkMat.getScene() !== scene) {
    // حلقه‌های زنجیر گداخته: یه حلقه‌ی کشیده که برای هر مبارز چندتا نمونه ازش کشیده می‌شه
    linkMat = new B.StandardMaterial('azarLink', scene);
    linkMat.diffuseColor = new B.Color3(0.25, 0.07, 0.03); linkMat.specularColor = new B.Color3(0.5, 0.3, 0.2);
    linkMat.emissiveColor = new B.Color3(0.95, 0.24, 0.03); linkMat.maxSimultaneousLights = 2;
  }
  const link = B.MeshBuilder.CreateTorus('azarLink', { diameter: 0.05, thickness: 0.017, tessellation: 8 }, scene);
  link.material = linkMat; link.isPickable = false; link.alwaysSelectAsActiveMesh = true; link.doNotSyncBoundingInfo = true;
  const LM = new Float32Array(LINKS * 16);
  link.thinInstanceSetBuffer('matrix', LM, 16, false); link.thinInstanceCount = 0; link.isVisible = false;
  const nodes = withParents(N, ['plume_01', 'weapon_r', 'fx_breath_01', 'fx_ground_01', 'lowerarm_l', KNIFE]);      // جاهایی که آتش بهشون وصله
  let heat = 1, jetT = -1, reel = 0, chainOn = false, groundX = 0, groundT = -1;

  // ---------- آتش ----------
  const lag = {}, eye = {}, v = new B.Vector3(), p1 = new B.Vector3(), p2 = new B.Vector3(), ax = new B.Vector3(), d1 = {}, d2 = {};
  const at = (n, x, y, z, out) => { v.set(x, y, z); B.Vector3.TransformCoordinatesToRef(v, n.getWorldMatrix(), out); return out; };
  const axisLen = (n) => { v.set(0, 1, 0); B.Vector3.TransformNormalToRef(v, n.getWorldMatrix(), ax); return ax.length(); };
  // نوک شعله از حرکت عقب می‌مونه
  function drag(id, p, dt, k, out) {
    const L = lag[id] || (lag[id] = { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0 });
    let x = (p.x - L.x) / dt, y = (p.y - L.y) / dt, z = (p.z - L.z) / dt;
    if (x * x + y * y + z * z > 625) x = y = z = 0;
    const w = Math.min(1, dt * 9);
    L.vx += (x - L.vx) * w; L.vy += (y - L.vy) * w; L.vz += (z - L.vz) * w; L.x = p.x; L.y = p.y; L.z = p.z;
    const n = Math.hypot(L.vx, L.vy, L.vz) * k, c = n > 0.45 ? 0.45 / n : 1;
    out.x = -L.vx * k * c; out.y = -L.vy * k * c; out.z = -L.vz * k * c;
    return out;
  }
  function burn(dt, power) {
    for (const n of nodes) n.computeWorldMatrix(true);
    const T = fire.frame(), fl = fire.flicker(), f = fire.flame;
    fire.eye(eye);
    // مشت چپ: شعله‌ی اصلی، یکی پشتش و چند شعله‌ی کوچیک روی مچ
    const p = p1.copyFrom(N.plume_01.getAbsolutePosition()), d = drag('fist', p, dt, 0.11, d1);
    p.y -= 0.035;
    let vx = eye.x - p.x, vy = eye.y - p.y, vz = eye.z - p.z;
    const vl = Math.hypot(vx, vy, vz) || 1; vx /= vl; vy /= vl; vz /= vl;
    f('torch', p.x, p.y, p.z, 0, 1, 0, 0.56, d.x, d.y, d.z, T, power, false);
    f('torch', p.x - vx * 0.03, p.y - vy * 0.03, p.z - vz * 0.03, 0, 1, 0, 0.42, d.x, d.y, d.z, T + 27, 0.9 * power, true);
    f('torch', p.x + vx * 0.075, p.y - 0.05 + vy * 0.075, p.z + vz * 0.075, 0, 1, 0, 0.34, d.x, d.y, d.z, T + 44, 0.8 * power, true);
    for (let i = 0; i < 3; i++) {
      const q = at(N.lowerarm_l, 0, 0.12 + i * 0.055, 0, p2);
      f('torch', q.x, q.y + 0.01, q.z, 0, 1, 0, 0.19 + 0.04 * i, d.x * 0.6, d.y * 0.6, d.z * 0.6, T + 11 + i * 17, 0.75 * power, i & 1);
    }
    fire.spark(p.x, p.y, p.z, 0.1);
    fire.lamp(0, p.x + vx * 0.1, p.y + 0.16, p.z + vz * 0.1, 1.5 * fl * power);

    // شمشیر پهن: تیغ افقی → یه دیوار پیوسته‌ی آتش؛ تیغ عمودی → شعله‌های جدا که ازش بالا می‌رن
    const w = N.weapon_r, s = axisLen(w);
    if (s > 0.3) {
      ax.scaleInPlace(1 / s);
      const k = clamp((1 - Math.abs(ax.y) - 0.12) / 0.25, 0, 1);
      if (k > 0) {
        const q = at(w, EDGE[0] * 0.05, 0.75, EDGE[1] * 0.05, p2), m = drag('blade', q, dt, 0.06, d2);
        f('line', q.x, q.y - 0.05, q.z, 0, 1, 0, 0.78 * s, m.x, m.y, m.z, T, k * power, false, ax);
        f('line', q.x + vx * 0.07, q.y - 0.05, q.z + vz * 0.07, 0, 1, 0, 0.52 * s, m.x, m.y, m.z, T + 19, k * 0.9 * power, true, ax);
      }
      for (let i = 0; i < 9; i++) {
        const q = at(w, EDGE[0] * 0.05, 0.2 + 0.1325 * i, EDGE[1] * 0.05, p2), m = drag('s' + i, q, dt, 0.055 + 0.02 * Math.sin(i * 2.1), d2);
        f('torch', q.x, q.y, q.z, 0, 1, 0, (0.6 + 0.16 * Math.sin(i * 2.7 + 1)) * s, m.x, m.y, m.z, T + i * 23.7, (1 - k) * power, i & 1);
        if (i % 3 === 1) fire.spark(q.x, q.y, q.z, 0.12);
      }
      const q = at(w, 0, 0.75, 0, p2);
      fire.lamp(1, q.x, q.y + 0.1, q.z, 4 * fl * s * power);
    }
    // زنجیر گداخته و چاقوی سرش
    if (chainOn) {
      const q = at(N[KNIFE], 0, 0.16, 0, p2), m = drag('knife', q, dt, 0.05, d2);
      f('torch', q.x, q.y, q.z, 0, 1, 0, 0.5, m.x, m.y, m.z, T + 40, 0.9 * power, false);
      fire.spark(q.x, q.y, q.z, 0.1);
      // شعله‌های کوچیک در طول زنجیر
      const n = Math.min(10, Math.ceil(reel / 0.5));
      for (let i = 0; i < n; i++) {
        const o = Math.min(link.thinInstanceCount - 1, Math.floor((i + 0.5) / n * link.thinInstanceCount)) * 16;
        if (o >= 0) f('torch', LM[o + 12], LM[o + 13], LM[o + 14], 0, 1, 0, 0.2 + 0.07 * (i & 1), -outer.scaling.x * 0.04, 0, 0, T + i * 13, 0.7 * power, i & 1);
      }
      fire.lamp(1, q.x, q.y, q.z - 0.3, 3 * fl * power);
    }
    // آتش کف دست
    const bs = axisLen(N.fx_breath_01);
    if (bs > 0.05) {
      jetT = jetT < 0 ? 5 : jetT + dt * 62;
      const q = p2.copyFrom(N.fx_breath_01.getAbsolutePosition()), fr = jetT < 46 ? jetT : 28 + (jetT - 28) % 18;
      ax.scaleInPlace(1 / bs);
      f('jet', q.x, q.y, q.z, ax.x, ax.y, ax.z, 2.15 * Math.min(1.05, 0.35 + bs * 0.7), 0, 0.16, 0, fr, Math.min(1.2, bs * 1.5) * power, false);
      fire.lamp(1, q.x + ax.x * 0.5, q.y + ax.y * 0.5, q.z + ax.z * 0.5 - 0.2, 7 * fl * bs * power);
      fire.spark(q.x + ax.x * 0.7, q.y + ax.y * 0.7, q.z + ax.z * 0.7, 0.5);
    } else jetT = -1;
    // ستون آتش: از زیر پای حریف. قبلش یه ردیف شعله از دست مهاجم روی زمین به سمتش می‌دوه
    if (groundT >= 0) {
      const gs = axisLen(N.fx_ground_01), run = clamp(groundT, 0, 1), x0 = outer.position.x + outer.scaling.x * 0.45;
      const n = Math.min(16, Math.ceil(Math.abs(groundX - x0) / 0.32));
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, k = clamp((run - u) * 6, 0, 1) * clamp(1.15 - (run - u) * 0.9, 0, 1) * (gs > 0.05 ? 0.75 : 1);
        if (k > 0.03) f('torch', x0 + (groundX - x0) * u, 0.02, Math.sin(i * 2.3) * 0.07, 0, 1, 0, 0.42 + 0.38 * k + 0.12 * Math.sin(i * 1.7), outer.scaling.x * 0.12, 0, 0, T + i * 19, k * power, i & 1);
      }
      if (run > 0 && run < 1) { fire.lamp(1, x0 + (groundX - x0) * run, 0.3, -0.2, 3 * fl * power); fire.spark(x0 + (groundX - x0) * run, 0.05, 0, 0.3); }
      if (gs > 0.05) {
        const h = 3.3 * (0.35 + 0.65 * Math.min(1, gs));
        f('pillar', groundX, 0, 0.08, 0, 1, 0, h * 0.86, 0, 0, 0, T * 1.4 + 13, 0.8 * power * Math.min(1, gs * 1.5), true);
        f('pillar', groundX, -0.02, -0.12, 0, 1, 0, h, 0, 0, 0, T * 1.4, power * Math.min(1, gs * 1.5), false);
        fire.lamp(1, groundX, 0.7, -0.3, 9 * fl * gs * power);
        fire.spark(groundX, 0, 0, 0.5); fire.spark(groundX, 0.3, 0, 0.9);
      }
    }
  }

  // ---------- زنجیر ----------
  // حلقه‌ها خودشون استخوان ندارن: هر فریم از دست تا چاقو روی یه منحنی چیده می‌شن، پس هر چقدر لازم باشه دراز می‌شه
  const Minv = new B.Matrix(), q1 = new B.Vector3();
  function layChain(s, len, t) {
    const f = s.f, hand = N.hand_r; hand.computeWorldMatrix(true);
    const h = hand.getAbsolutePosition(), hx = h.x, hy = h.y, hz = h.z;
    const tx = s.x + f * len, ty = 1.22, L = Math.max(0.05, Math.hypot(tx - hx, ty - hy));
    // چاقو سر زنجیر
    const k = N[KNIFE]; k.parent.getWorldMatrix().invertToRef(Minv);
    B.Vector3.TransformCoordinatesToRef(q1.set(tx, ty, 0), Minv, v); k.position.copyFrom(v); k.computeWorldMatrix(true);
    const n = Math.min(LINKS, Math.max(2, Math.ceil(L / LINK_GAP))), wave = clamp(1 - t, 0, 1);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), a = u * L * 1.9 - t * 9, o = i * 16;
      const pt = (uu, aa) => [hx + (tx - hx) * uu, hy + (ty - hy) * uu - 0.05 * Math.sin(uu * PI) * Math.min(3, L) + 0.16 * wave * Math.sin(aa) * Math.sin(uu * PI), hz * (1 - uu) + 0.1 * wave * Math.cos(aa) * Math.sin(uu * PI)];
      const A = pt(u, a), e = 0.01, B_ = pt(Math.min(1, u + e), a + e * L * 1.9);
      let dx = B_[0] - A[0], dy = B_[1] - A[1], dz = B_[2] - A[2];
      if (u > 0.985) { dx = f; dy = dz = 0; }
      const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      // محور بلند حلقه = جهت زنجیر؛ حلقه‌ها یکی در میون ۹۰ درجه چرخیدن
      let sx = -dy, sy = dx, sz = 0; const sl = Math.hypot(sx, sy) || 1; sx /= sl; sy /= sl;
      let ux = dy * sz - dz * sy, uy = dz * sx - dx * sz, uz = dx * sy - dy * sx;
      if (i & 1) { const a0 = sx, b0 = sy, c0 = sz; sx = ux; sy = uy; sz = uz; ux = -a0; uy = -b0; uz = -c0; }
      LM[o] = dx * 1.75; LM[o + 1] = dy * 1.75; LM[o + 2] = dz * 1.75; LM[o + 3] = 0;
      LM[o + 4] = ux; LM[o + 5] = uy; LM[o + 6] = uz; LM[o + 7] = 0;
      LM[o + 8] = sx; LM[o + 9] = sy; LM[o + 10] = sz; LM[o + 11] = 0;
      LM[o + 12] = A[0]; LM[o + 13] = A[1]; LM[o + 14] = A[2]; LM[o + 15] = 1;
    }
    link.thinInstanceCount = n;
    link.thinInstanceBufferUpdated('matrix');
  }

  return {
    meshes: [link],
    update({ s, opp, dist, hidden, frozen, dtFrames }) {
      // یخ‌زده: آتش خاموش می‌شه؛ ناک‌اوت: کم‌کم می‌میره
      heat = lerp(heat, frozen || s.st === 'thrown' && opp?.ch === 'frost' && s.t > 8 ? 0 : s.st === 'ko' ? 0.25 : 1, 1 - Math.pow(0.9, dtFrames));
      // زنجیر: نوکش همون‌جاست که sim حساب می‌کنه؛ بعد از گرفتن، روی حریف می‌مونه و با اون برمی‌گرده
      const lm = !hidden && !frozen && s.st === 'atk' && s.mv === 'lash' ? moveData(s.ch, s.mv) : null;
      chainOn = !!lm && s.t >= lm.s - 3;
      if (chainOn) {
        const end = lm.s + lm.a, caught = opp && (opp.st === 'hit' || opp.st === 'ko' || opp.st === 'fly' || opp.st === 'bstun' || opp.st === 'cbstun');
        const out = lm.reach[1] * (0.12 + 0.88 * clamp((s.t - lm.s + 1) / lm.a, 0, 1));
        const stop = dist > 0 ? dist - 0.16 : 9;
        const back = clamp((s.t - end - 4) / (lm.r - 12), 0, 1);
        const want = s.t < lm.s ? 0.5 : caught ? stop : s.t < end ? Math.min(out, Math.max(0.5, dist > 0 && dist < out && opp.st !== 'down' ? Math.max(stop, 0.5) : out)) : lerp(reel, 0.35, smooth(back));
        reel = Math.max(0.35, want);
        if (caught && s.t > end + 12) reel = Math.max(0.35, stop * (1 - smooth((s.t - end - 12) / 14)));
        chainOn = reel > 0.36;
      } else reel = 0;
      link.isVisible = chainOn;
      N[KNIFE].scaling.setAll(chainOn ? 1.25 : 0.001);
      if (chainOn) layChain(s, reel, clamp((s.t - lm.s) / (lm.a + 4), 0, 1));
      // آتش زمین: جای حریف در لحظه‌ی کوبیدن دست
      const pm = !frozen && s.st === 'atk' && s.mv === 'pillar' ? moveData(s.ch, s.mv) : null;
      if (pm) {
        if (s.t <= pm.s) groundX = s.x + s.f * clamp(dist > 0 ? dist : 1.2, 0.7, pm.reach[1]);
        groundT = (s.t - pm.s * 0.45) / (pm.s * 0.55);
      } else groundT = -1;
      // چرخش زنجیر: حلقه‌ی آتش که دور بدن می‌چرخه (دو ضربه، دو طرف)
      const wm = !hidden && !frozen && s.st === 'atk' && s.mv === 'whirl' ? moveData(s.ch, s.mv) : null;
      if (wm && s.t >= wm.s - 6 && s.t < wm.s + wm.a + 6) {
        const k = clamp((s.t - wm.s + 6) / 6, 0, 1) * clamp((wm.s + wm.a + 6 - s.t) / 6, 0, 1), T = fire.frame();
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * 6.283 + s.t * 0.42, x = s.x + Math.cos(a) * 1.25, z = Math.sin(a) * 0.55;
          fire.flame('torch', x, 1.0 + Math.sin(a * 2) * 0.06, z, 0, 1, 0, 0.5 * k, -Math.sin(a) * 0.3, 0.1, 0, T + i * 7, 0.95 * k, i & 1);
        }
        fire.lamp(1, s.x, 1.1, -0.5, 7 * k);
      }
      if (!hidden) burn(Math.max(0.004, dtFrames / 60), heat);
    },
    release() { heat = 1; jetT = -1; link.isVisible = false; },
  };
}
