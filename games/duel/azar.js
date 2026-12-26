// آتشبان: جدول حرکت‌ها و جلوه‌های خودش (آتش دست و شمشیر، زنجیر گداخته، پرتاب آتش، ستون آتش). مدل و انیمیشن: rig.js
// فایل‌ها از art/azar/pack_game.py → models/azar

import { GRABS } from './grabs.js';
import { moveData } from './sim.js';
import { AZAR_DIR } from './fire.js';
import { clamp, defineKind, lerp, loadFiles, smooth, withParents } from './rig.js';
import { ownTable } from './moves.js';
import { CHAIN_AIM, WHEEL_LAG, createChain } from './chain.js';

const PI = Math.PI;

// part: 'clips' (every match needs them, the other fighters play them too) or 'body'
export const loadAzar = (part) => loadFiles(AZAR_DIR, part === 'body' ? { glb: 'azar.glb', cloth: 'azar_red.jpg' } : { bin: 'azar_anim.bin', anim: 'azar_anim.json', fire: 'fire.json' });

// ---------------- کدوم کلیپ برای کدوم حرکت ----------------
// clip: نام کلیپ · reach: نقطه‌ی برخورد جلوی بدن (متر؛ اگه نباشه از خود کلیپ)
// map(m): جفت‌های [فریم sim ، فریم کلیپ] · mute: آتش کف دست کلیپ خاموش · turn: از این فریم بدن کلیپ پشت‌ورو شده
// Every blow is a clip of his own (moves.js) that lasts as long as the move, so most need no details here
const same = (n) => () => [[0, 0], [n, n]];
const ATK = ownTable('em_', `jab jab2 hook cross crossJab emberFist wrath kick kick2 round cjab lowkick qlow sweep gutcut cutkick cutjab cutkick2 risesword skycut flipkick
  stepkick cinder slash shin shinFist shinKick dashatk bladewheel bladewheel2 dashkick dashsweep apunch astab akick wakeBlade wakeLow whirl comet pillar`, {
  coal: { clip: 'em_coal', mute: true, reach: 0.4 },
  upper: { clip: 'em_upper', reach: 0.75 },
  throw: { clip: 'em_grab', map: (m) => [[0, 0], [m.s, 6], [m.s + m.a, 8], [m.s + m.a + m.r, 0]] },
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
  body: 'AzarBody', edge: 0.7, drape: { f: 0.14, b: 0.10, thigh: 0.115, lift: 1.3 }, atk: ATK, own: 'em_', idle: 'em_idle', intro: 'em_intro', win: 'em_win', throwing: 'em_grab', holdFrom: 8, thrown: 'em_held', before: { throwing: ['th04_blade_grab', 180], thrown: ['rx20_grabbed', 180] }, flips: true, airTime: 50,
  look: (body) => fireLook(body, fire),
});

const WHEEL = { turn: 11, len: 1.2 };              // frames for one round (the hits in roster/ember.js are as far apart), metres
const COAL = { from: 6, go: 20, r: 0.105 };        // em_coal: the frame in which he has torn it off, and in which it leaves the hand

/** A lump of coal with glowing cracks */
function makeCoal(B, scene, name) {
  const m = B.MeshBuilder.CreateIcoSphere(name, { radius: COAL.r, subdivisions: 3, flat: true }, scene), V = m.getVerticesData('position'), C = [], n = [];
  for (let i = 0; i < V.length; i += 3) {
    const x = V[i] / COAL.r, y = V[i + 1] / COAL.r, z = V[i + 2] / COAL.r, k = 1 + 0.17 * Math.sin(x * 4.1 + y * 2.3) * Math.sin(z * 3.7 - x * 1.9) + 0.08 * Math.sin(y * 9 + z * 5);
    V[i] *= k * 1.12; V[i + 1] *= k * 0.9; V[i + 2] *= k;
    const crack = Math.abs(Math.sin(x * 3.3 + Math.sin(y * 4.6) * 1.1 + z * 2.4)) < 0.34; C.push(crack ? 1 : 0.13, crack ? 0.40 : 0.035, crack ? 0.06 : 0.02, 1);
  }
  B.VertexData.ComputeNormals(V, m.getIndices(), n); m.setVerticesData('position', V); m.setVerticesData('normal', n); m.setVerticesData('color', C);
  const mat = new B.StandardMaterial(name + 'M', scene); mat.emissiveColor = new B.Color3(1.25, 1.1, 1.0); mat.disableLighting = true;
  Object.assign(m, { material: mat, isPickable: false, alwaysSelectAsActiveMesh: true, rotationQuaternion: B.Quaternion.Identity() }); m.setEnabled(false);
  return m;
}

function fireLook({ B, scene, N, outer, lib }, fire) {
  const chain = createChain(B, scene, N);
  const nodes = withParents(N, ['plume_01', 'weapon_r', 'fx_breath_01', 'fx_ground_01', 'lowerarm_l', 'lowerarm_r', 'hand_r', 'pelvis']);      // جاهایی که آتش بهشون وصله
  const coals = [0, 1, 2].map((i) => makeCoal(B, scene, 'hellboundCoal' + i)), flying = new Map();      // 0 is the one in his hand
  let heat = 1, jetT = -1, reel = 0, backAt = -1, heldAt = -1, chainOn = false, hooked = false, gripping = false, groundX = 0, groundT = -1, lastT = -1;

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
    fire.lamp(0, p.x + vx * 0.1, p.y + 0.16, p.z + vz * 0.1, (gripping ? 0.25 : 0.8) * fl * power);

    // شمشیر پهن: تیغ افقی → یه دیوار پیوسته‌ی آتش؛ تیغ عمودی → شعله‌های جدا که ازش بالا می‌رن
    const w = N.weapon_r, s = axisLen(w);
    if (s > 0.3) {
      ax.scaleInPlace(1 / s);
      const k = clamp((1 - Math.abs(ax.y) - 0.12) / 0.25, 0, 1);
      if (k > 0) {
        // Low flames, a third of what they were (the owner's wish, 2026-12-26): three side by side cover the blade, two more hide the seams
        const m = drag('blade', at(w, EDGE[0] * 0.05, 0.75, EDGE[1] * 0.05, p2), dt, 0.022, d2);
        for (let i = 0; i < 5; i++) {
          const front = i > 2, q = at(w, EDGE[0] * 0.05, front ? 0.56 + 0.4 * (i - 3) : 0.35 + 0.4 * i, EDGE[1] * 0.05, p2), o = front ? 0.05 : 0;
          f('line', q.x + vx * o, q.y - 0.02, q.z + vz * o, 0, 1, 0, (front ? 0.22 : 0.28) * s, m.x, m.y, m.z, T + i * 19, k * (front ? 0.6 : 0.9) * power, i & 1, ax);
        }
      }
      for (let i = 0; i < 9; i++) {
        const q = at(w, EDGE[0] * 0.05, 0.2 + 0.1325 * i, EDGE[1] * 0.05, p2), m = drag('s' + i, q, dt, 0.022 + 0.008 * Math.sin(i * 2.1), d2);
        f('torch', q.x, q.y, q.z, 0, 1, 0, (0.27 + 0.06 * Math.sin(i * 2.7 + 1)) * s, m.x, m.y, m.z, T + i * 23.7, (1 - k) * power, i & 1);
        if (i % 3 === 1) fire.spark(q.x, q.y, q.z, 0.12);
      }
      const q = at(w, 0, 0.75, 0, p2);
      fire.lamp(1, q.x + vx * 0.4, q.y + 0.35, q.z + vz * 0.4, 1.8 * fl * s * power);      // not close to the steel: it would burn out white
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
      if (hooked) fire.lamp(1, q.x, q.y, q.z - 0.9, 1.3 * fl * power); else fire.lamp(1, q.x, q.y, q.z - 0.3, 3 * fl * power);      // against a body it would burn out the cloth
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

  // The chain in the grab: out of the fist into the belly, over the shoulder of the other while he is behind him, and over his own while he heaves
  const BELLY = [0, 0.0602, 0.1308];              // in the space of the bone spine_01 (art/moves11/em_grab.py prints it)
  function hookChain(s, V) {
    const G = GRABS.ember, c = G.chain, t = s.t; if (!V || s.gl !== G.len || t < 9 || t > c.home) return null;
    const p = (v3) => [v3.x, v3.y, v3.z], mix = (a, b, k) => a.map((q, i) => lerp(q, b[i], k)), top = (q) => { q[1] += 0.10; return q; };
    for (const n of [V.spine_01, V.upperarm_l, N.hand_r, N.upperarm_r]) n.computeWorldMatrix(true);
    const hand = p(N.hand_r.getAbsolutePosition()), belly = p(at(V.spine_01, ...BELLY, p1)), fist = [hand[0] + s.f * 0.12, hand[1] - 0.02, hand[2]];
    const k = t < c.bite ? smooth((t - c.bite + 3) / 3) : 1 - smooth((t - c.slam - 6) / (c.home - c.slam - 8)), end = mix(t < c.bite ? fist : [hand[0], 0.35, hand[2]], belly, k);
    const mine = smooth((t - c.haul) / 6) * (1 - smooth((t - c.slam) / 8)), his = smooth((t - c.over) / 8) * (1 - smooth((t - 82) / 6));
    const shake = t > c.bite && t < c.bite + 14 ? Math.sin(t * 2.3) * Math.exp((c.bite - t) * 0.22) : t > 80 && t < 98 ? 0.8 * Math.sin(t * 2.6) * Math.exp((80 - t) * 0.2) : 0;
    const pts = [mix(mix(hand, end, 0.33), top(p(N.upperarm_r.getAbsolutePosition())), mine), mix(mix(hand, end, 0.67), top(p(V.upperarm_l.getAbsolutePosition())), his), end];
    return { k: 'hook', pts, shake, loose: t < c.bite ? 0.35 * smooth((t - 8) / 6) + 0.65 * k : t > c.slam + 6 ? Math.max(0.1, k) : 1, far: Math.hypot(end[0] - hand[0], end[1] - hand[1]) };
  }

  return {
    meshes: [...chain.meshes, ...coals],
    update({ s, opp, rival, dist, hidden, frozen, dtFrames, clip, index, pr }) {
      // ---- the thrown fire: in the air it goes on, whatever becomes of him
      for (const c of coals) c.setEnabled(false);
      const there = new Set(), F0 = fire.frame();
      (pr || []).filter((p) => p.o === index && p.k === 'coal').forEach((p, i) => {
        const y = p.y + 0.06 * Math.sin(Math.min(1, p.a / 14) * PI), c = coals[1 + i]; there.add(i); flying.set(i, [p.x, y]); if (!c) return;
        c.setEnabled(true); c.position.set(p.x, y, 0); c.scaling.setAll(1.35); B.Quaternion.RotationYawPitchRollToRef(p.a * 0.21, p.a * 0.13, -p.f * p.a * 0.46, c.rotationQuaternion);
        fire.flame('torch', p.x + p.f * 0.06, y - 0.02, -0.09, -p.f, 0.12, 0, 0.72, 0, 0.05, 0, F0 * 1.4 + 7, 0.95, false); fire.flame('torch', p.x + p.f * 0.04, y, 0.08, -p.f, 0.05, 0, 1.05, 0, 0.1, 0, F0 * 1.4 + 31, 0.75, true);
        fire.flame('torch', p.x + p.f * 0.03, y + 0.02, -0.05, -p.f * 0.5, 1, 0, 0.36, -p.f * 0.2, 0, 0, F0 + 50, 0.9, true);
        fire.spark(p.x - p.f * 0.15, y, 0, 0.1); fire.spark(p.x - p.f * 0.45, y, 0, 0.16); fire.lamp(1, p.x, y + 0.1, -0.45, 4.2 * fire.flicker());
      });
      for (const [i, q] of flying) if (!there.has(i)) { fire.puff(q[0], q[1], 0.65); flying.delete(i); }

      // یخ‌زده: آتش خاموش می‌شه؛ ناک‌اوت: کم‌کم می‌میره
      heat = lerp(heat, frozen || s.st === 'thrown' && opp?.ch === 'frost' && s.t > 8 ? 0 : s.st === 'ko' ? 0.25 : 1, 1 - Math.pow(0.9, dtFrames));
      const live = !hidden && !frozen && s.st === 'atk', wm = live && s.mv === 'whirl' ? moveData(s.ch, s.mv) : null;
      let what = live && s.mv === 'lash' ? throwChain(s, opp, dist) : null;
      const turn = wm ? (wm.s - s.t) / WHEEL.turn * 2 * PI : 0;      // straight ahead on every hit
      if (wm) { const k = smooth((s.t - 8) / 7) * smooth((wm.s + wm.a + 8 - s.t) / 7);      // it runs out behind him: no round in front before the first that hits, none after the last
        if (k > 0.05) what = { k: 'wheel', turn, len: WHEEL.len, loose: k }; }
      const hook = !hidden && !frozen && s.st === 'throwing' ? hookChain(s, rival) : null; if (hook) what = hook;
      if (!live || s.mv !== 'lash') { reel = 0; backAt = heldAt = -1; }
      chainOn = !!what && (!!hook || s.st === 'atk' && s.mv === 'lash'); hooked = !!hook; gripping = s.st === 'throwing'; if (hook) reel = Math.max(0.3, hook.far);
      if (s.st === 'intro') chain.release();
      chain.update({ what, f: s.f, shown: !hidden, heat, dt: dtFrames });
      // آتش زمین: جای حریف در لحظه‌ی کوبیدن دست
      const pm = !frozen && s.st === 'atk' && s.mv === 'pillar' ? moveData(s.ch, s.mv) : null;
      if (pm) {
        if (s.t <= pm.s) groundX = s.x + s.f * clamp(dist > 0 ? dist : 1.2, 0.7, pm.reach[1]);
        groundT = (s.t - pm.s * 0.45) / (pm.s * 0.55);
      } else groundT = -1;
      // The wheel: fire hangs behind the end of the chain, most of the way round
      if (wm && what) {
        N.hand_r.computeWorldMatrix(true);
        const h = N.hand_r.getAbsolutePosition(), k = what.loose, T = fire.frame(), n = 22;
        for (let i = 0; i < n && 0.3 + i * 0.205 < (s.t - 8) / WHEEL.turn * 2 * PI; i++) {      // only where the end has been: no fire over the rival before the first round
          const a = turn + WHEEL_LAG * 0.6 + i * 0.205, g = 1 - i / n, r = WHEEL.len * k * (0.98 - 0.05 * (i & 1)), x = h.x + s.f * Math.cos(a) * r, y = h.y + Math.sin(a) * r;
          if (y > 0.05) fire.flame('torch', x, y, h.z - 0.03 + 0.05 * (i & 1), -s.f * Math.sin(a), Math.cos(a), 0, (0.24 + 0.46 * g) * k, 0, 0.06, 0, T * 1.3 + i * 7, (0.25 + 0.75 * g) * k * heat, i & 1);
        }
        for (const q of [0.35, 0.65]) fire.flame('torch', h.x + s.f * Math.cos(turn + 0.2) * WHEEL.len * q * k, h.y + Math.sin(turn + 0.2) * WHEEL.len * q * k, h.z - 0.03, -s.f * Math.sin(turn), Math.cos(turn), 0, 0.26 * k, 0, 0, 0, T + q * 60, 0.7 * k * heat, false);
        const tx = h.x + s.f * Math.cos(turn) * WHEEL.len * k, ty = h.y + Math.sin(turn) * WHEEL.len * k;
        fire.spark(tx, Math.max(0.05, ty), h.z, 0.15); fire.lamp(1, tx, Math.max(0.3, ty), h.z - 0.5, 5 * k * heat);
      }
      // The lump in his hand
      if (live && s.mv === 'coal' && s.t >= COAL.from && s.t < COAL.go) {
        N.hand_r.computeWorldMatrix(true); const q = at(N.hand_r, 0, 0.10, 0, p1), k = smooth((s.t - COAL.from + 1) / 5), c = coals[0], d = drag('coal', q, Math.max(0.004, dtFrames / 60), 0.09, d1), T = fire.frame();
        c.setEnabled(true); c.position.copyFrom(q); c.scaling.setAll(k);
        fire.flame('torch', q.x, q.y - 0.02, q.z - 0.06, 0, 1, 0, 0.44 * k, d.x, d.y, d.z, T + 9, 0.95 * heat, false); fire.flame('torch', q.x, q.y, q.z + 0.05, 0, 1, 0, 0.34 * k, d.x, d.y, d.z, T + 33, 0.8 * heat, true); fire.spark(q.x, q.y, q.z, 0.12);
      }
      // The grab: the hooks burn in the belly, and whom he tears off the feet burns while he flies
      if (hook && opp) {
        const c = GRABS.ember.chain, e = hook.pts[2], T = fire.frame(), fly = smooth((s.t - 80) / 4) * (1 - smooth((s.t - c.slam - 2) / 12)), now = s.t !== lastT;
        if (fly > 0.03) for (let i = 0; i < 3; i++) fire.flame('torch', e[0], e[1] + 0.12 * (i - 1), -0.16 + 0.1 * i, 0, 1, 0, (0.75 - 0.12 * i) * fly, -s.f * 0.12, 0.05, 0, T * 1.3 + i * 21, fly * heat, i & 1);
        if (now && s.t === c.bite) fire.puff(e[0], e[1], 0.55);
        if (now && s.t === c.slam) { fire.puff(opp.x, 0.35, 0.95); fire.puff(opp.x - s.f * 0.4, 0.25, 0.6); }
      }
      lastT = s.t;
      if (!hidden) burn(Math.max(0.004, dtFrames / 60), heat);
    },
    release() { heat = 1; jetT = -1; chain.release(); flying.clear(); for (const c of coals) c.setEnabled(false); },
  };
}
