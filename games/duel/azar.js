// آتشبان: جدول حرکت‌ها و جلوه‌های خودش (آتش دست و شمشیر، زنجیر گداخته، ستون آتش). مدل و انیمیشن: rig.js
// فایل‌ها از art/azar/pack_game.py → models/azar

import { moveData } from './sim.js';
import { AZAR_DIR } from './fire.js';
import { clamp, defineKind, lerp, loadFiles, smooth, withParents } from './rig.js';
import { ownTable } from './moves.js';
import { CHAIN_AIM, createChain } from './chain.js';

const PI = Math.PI;

// part: 'clips' (every match needs them, the other fighters play them too) or 'body'
export const loadAzar = (part) => loadFiles(AZAR_DIR, part === 'body' ? { glb: 'azar.glb', cloth: 'azar_red.jpg' } : { bin: 'azar_anim.bin', anim: 'azar_anim.json', fire: 'fire.json' });

// ---------------- کدوم کلیپ برای کدوم حرکت ----------------
// clip: نام کلیپ · reach: نقطه‌ی برخورد جلوی بدن (متر؛ اگه نباشه از خود کلیپ)
// map(m): جفت‌های [فریم sim ، فریم کلیپ] · mute: آتش کف دست کلیپ خاموش · turn: از این فریم بدن کلیپ پشت‌ورو شده
// Every blow is a clip of his own (moves.js) that lasts as long as the move, so most need no details here
const same = (n) => () => [[0, 0], [n, n]];
const ATK = ownTable('em_', `jab jab2 hook cross crossJab emberFist wrath kick kick2 round cjab lowkick qlow sweep gutcut cutkick cutjab cutkick2 risesword skycut flipkick
  stepkick cinder slash shin shinFist shinKick dashatk bladewheel bladewheel2 dashkick dashsweep apunch astab akick wakeBlade wakeLow whirl comet pillar palm`, {
  upper: { clip: 'em_upper', reach: 0.75 },
  throw: { clip: 'th04_blade_grab', map: (m) => [[0, 0], [m.s, 6], [m.s + m.a, 9], [m.s + m.a + m.r, 0]] },
  tele: { clip: 'em_tele', reach: 0.9 },
  airtele: { clip: 'em_airtele', reach: 0.9, map: same(46) },
  // The haul starts when the chain has caught, near or far: from then on the clip follows the time since the catch
  lash: { clip: 'em_lash', chain: true, map: (m, c, s, opp) => { const at = caughtAt(s, opp, m); return at < 0 ? [[0, 0], [60, 60]] : [[0, 0], [at, at], [at + 2, 29], [at + 13, 40], [Math.max(at + 20, 48), 48], [60, 60]]; } },
  ult: { clip: 'em_ult', map: same(74) },
});

// the frame of the throw in which the chain caught him (both clocks stop together in the hit freeze), or -1
function caughtAt(s, opp, m) {
  if (!opp || (opp.st !== 'hit' && opp.st !== 'ko')) return -1;
  const at = s.t - opp.t; return at >= m.s - 1 && at <= m.s + m.a + 1 ? at : -1;
}
const EDGE = [0.71, -0.704];                       // لبه‌ی تیغ در فضای weapon_r (x ، z)

export const azarKind = (fire) => defineKind('ember', {
  body: 'AzarBody', edge: 0.7, drape: { f: 0.14, b: 0.10, thigh: 0.115, lift: 1.3 }, atk: ATK, own: 'em_', idle: 'em_idle', intro: 'em_intro', win: 'em_win', throwing: 'th04_blade_grab', holdFrom: 8, thrown: 'rx20_grabbed', flips: true, airTime: 50,
  look: (body) => fireLook(body, fire),
});

function fireLook({ B, scene, N, outer, lib }, fire) {
  const chain = createChain(B, scene, N);
  const nodes = withParents(N, ['plume_01', 'weapon_r', 'fx_breath_01', 'fx_ground_01', 'lowerarm_l', 'lowerarm_r', 'hand_r', 'pelvis']);      // جاهایی که آتش بهشون وصله
  let heat = 1, jetT = -1, reel = 0, backAt = -1, heldAt = -1, chainOn = false, groundX = 0, groundT = -1;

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
    fire.lamp(0, p.x + vx * 0.1, p.y + 0.16, p.z + vz * 0.1, 0.8 * fl * power);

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
    // The molten chain: a flame on the sun at its end and small ones along it
    if (chainOn) {
      const q = p2.set(chain.tip.x, chain.tip.y, chain.tip.z), m = drag('tip', q, dt, 0.05, d2), n = Math.min(9, Math.ceil(reel / 0.55)), all = chain.count();
      f('torch', q.x, q.y - 0.03, q.z, 0, 1, 0, 0.42, m.x, m.y, m.z, T + 40, 0.85 * power, false);
      fire.spark(q.x, q.y, q.z, 0.12);
      for (let i = 0; i < n; i++) {
        const c = chain.at(all - 4 - (i + 0.5) / n * (all - 24));
        f('torch', c[0], c[1] - 0.02, c[2], 0, 1, 0, 0.16 + 0.06 * (i & 1), -outer.scaling.x * 0.04, 0, 0, T + i * 13, 0.55 * power, i & 1);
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

  // ---------- the chain ----------
  // What the chain does in this frame of the throw. Its tip is where the simulation reaches (sim: lash).
  function throwChain(s, opp, dist) {
    const m = moveData(s.ch, s.mv), end = m.s + m.a, t = s.t, at = caughtAt(s, opp, m);
    if (t < 2) { backAt = heldAt = -1; return null; }
    if (t < m.s) return { k: 'sling', turn: Math.pow((t - 2) / (m.s - 2), 1.25), loose: smooth((t - 1) / 8) };
    if (at >= 0) {
      heldAt = at; const u = t - at; if (u > 27 || t > 50) return null;
      // taut with a jolt when it bites and when he throws his weight back
      const shake = Math.sin(u * 2.3) * Math.exp(-u * 0.22) + 0.6 * (u > 5 ? Math.sin((u - 5) * 2.6) * Math.exp(-(u - 5) * 0.3) : 0);
      return { k: 'hold', x: s.x + s.f * dist, y: opp.y + CHAIN_AIM, wrap: smooth((u + 1.5) / 4) * (1 - smooth((u - 22) / 5)), shake, loose: 1 };
    }
    if (heldAt >= 0 && backAt < 0 && (t - heldAt > 22 || t > 45)) return null;        // it caught him and is home again; he only got over the blow
    const bounced = opp && (opp.st === 'bstun' || opp.st === 'cbstun') && dist > 0 && dist < m.reach[1] ? t - opp.t : -1;
    if (backAt < 0 && (bounced >= 0 && t - bounced > 2 || t >= end)) { backAt = t; reel = Math.max(0.6, reel); }
    if (backAt >= 0) {
      const u = clamp((t - backAt) / 20, 0, 1); if (u >= 0.9) return null;
      // it drops and is pulled back in
      const x = lerp(reel, 0.4, smooth(u)); return { k: 'back', x: s.x + s.f * x, y: lerp(CHAIN_AIM, 0.35, Math.sin(PI * Math.min(1, u * 1.15))), wave: 0.35 * (1 - u), loose: 1 - 0.7 * u };
    }
    const u = clamp((t - m.s + 1) / m.a, 0, 1), out = m.reach[1] * (0.12 + 0.88 * u);
    reel = dist > 0 && opp.st !== 'down' && opp.st !== 'jump' ? Math.min(out, Math.max(0.6, dist - 0.16)) : out;
    return { k: 'fly', x: s.x + s.f * reel, y: s.y + CHAIN_AIM, wave: 1 - 0.75 * u, loose: 1 };
  }

  return {
    meshes: chain.meshes,
    update({ s, opp, dist, hidden, frozen, dtFrames }) {
      // یخ‌زده: آتش خاموش می‌شه؛ ناک‌اوت: کم‌کم می‌میره
      heat = lerp(heat, frozen || s.st === 'thrown' && opp?.ch === 'frost' && s.t > 8 ? 0 : s.st === 'ko' ? 0.25 : 1, 1 - Math.pow(0.9, dtFrames));
      const live = !hidden && !frozen && s.st === 'atk', wm = live && s.mv === 'whirl' ? moveData(s.ch, s.mv) : null;
      let what = live && s.mv === 'lash' ? throwChain(s, opp, dist) : null;
      if (wm) { const k = smooth(s.t / wm.s) * smooth((wm.s + wm.a + 14 - s.t) / 12); if (k > 0.05) what = { k: 'whirl', spin: s.f, loose: 0.85 * k }; }
      if (!live || s.mv !== 'lash') { reel = 0; backAt = heldAt = -1; }
      chainOn = !!what && s.mv === 'lash';
      if (s.st === 'intro') chain.release();
      chain.update({ what, f: s.f, shown: !hidden, heat, dt: dtFrames });
      // آتش زمین: جای حریف در لحظه‌ی کوبیدن دست
      const pm = !frozen && s.st === 'atk' && s.mv === 'pillar' ? moveData(s.ch, s.mv) : null;
      if (pm) {
        if (s.t <= pm.s) groundX = s.x + s.f * clamp(dist > 0 ? dist : 1.2, 0.7, pm.reach[1]);
        groundT = (s.t - pm.s * 0.45) / (pm.s * 0.55);
      } else groundT = -1;
      // چرخش زنجیر: حلقه‌ی آتش که دور بدن می‌چرخه (دو ضربه، دو طرف)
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
    release() { heat = 1; jetT = -1; chain.release(); },
  };
}
