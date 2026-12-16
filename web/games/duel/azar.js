// آتشبان: مدل، اسکلت ۹۸ استخوانی و حرکت‌هایی که در Blender ساخته شدن (art/azar/pack_game.py → models/azar).
// حرکت‌ها به شکل فریم خام (۳۰ در ثانیه) در azar_anim.bin هستن. این‌جا برای هر وضعیت sim.js یه کلیپ انتخاب
// می‌شه و زمانش طوری کش میاد که لحظه‌ی برخورد کلیپ دقیقاً روی فریم‌های فعال sim بیفته.
// جابه‌جایی مبارز فقط دست sim ـه؛ حرکت ریشه‌ی کلیپ‌ها کنار گذاشته می‌شه.

import { moveData, GRAB } from './sim.js';
import { AZAR_DIR } from './fire.js';

const PI = Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export async function loadAzar() {
  const get = async (f) => {
    const r = await fetch(AZAR_DIR + f);
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return r;
  };
  const [glb, bin, anim, fire, red] = await Promise.all([
    get('azar.glb').then((r) => r.arrayBuffer()), get('azar_anim.bin').then((r) => r.arrayBuffer()),
    get('azar_anim.json').then((r) => r.json()), get('fire.json').then((r) => r.json()),
    get('azar_red.jpg').then((r) => r.arrayBuffer()),     // لباس دوم: همون بافت با پارچه‌ی زرشکی
  ]);
  return { glb, bin, anim, fire, red };
}

// ---------------- کدوم کلیپ برای کدوم حرکت ----------------
// clip: نام کلیپ · reach: نقطه‌ی برخورد جلوی بدن (متر؛ اگه نباشه از خود کلیپ)
// map(m): جفت‌های [فریم sim ، فریم کلیپ] · mute: آتش کف دست کلیپ خاموش · turn: از این فریم بدن کلیپ پشت‌ورو شده
const ATK = {
  jab: { clip: 'n01_straight' },
  jab2: { clip: 'cs01_double' },
  hook: { clip: 'cs02_double_finish' },
  cross: { clip: 'n04_rear_strike' },
  crossJab: { clip: 'cs06_rear_front' },
  spin: { clip: 'cs10_low_hand_kick' },
  kick: { clip: 'n07_hinge_kick' },
  kickRound: { clip: 'cs08_advance_finish' },
  round: { clip: 'n11_step_kick' },
  cjab: { clip: 'n03_crouch_jab' },
  upper: { clip: 'n06_uppercut', reach: 0.75 },
  lowkick: { clip: 'n10_crouch_side_kick' },
  sweep: { clip: 'n12_low_sweep' },
  hammer: { clip: 'sp09b_heavy_cut' },
  bupper: { clip: 'n05_rising_cut' },
  lunge: { clip: 'n09_advancing_kick' },
  dashatk: { clip: 'cs12_advance_blade' },
  apunch: { clip: 'ar02_air_stab' },
  akick: { clip: 'ar03_air_kick' },
  throw: { clip: 'th04_blade_grab', map: (m) => [[0, 0], [m.s, 6], [m.s + m.a, 9], [m.s + m.a + m.r, 0]] },
  // گوی آتش: فقط هل دادن کف دست؛ شعله‌ی پیوسته‌ی کلیپ خاموشه
  special: { clip: 'sp05_palm_fire', mute: true, map: (m) => [[0, 2], [m.s, 20], [m.s + 8, 30], [m.s + m.a + m.r, 70]] },
  sig: { clip: 'ct01_rising_blade', map: (m) => [[0, 3], [m.s, 11], [m.s + m.a, 21], [m.s + m.a + 22, 40]] },
  tele: { clip: 'sp02_ash_step', reach: 0.9, turn: 17, map: (m) => [[0, 4], [4, 12], [m.tele, 21], [m.s, 27], [m.s + m.a, 32], [m.s + m.a + m.r, 62]] },
  lash: { clip: 'sp01_fire_lash', chain: true, map: (m) => [[0, 2], [m.s, 17], [m.s + m.a, 26], [m.s + m.a + 20, 46], [m.s + m.a + m.r, 86]] },
  palm: { clip: 'sp05_palm_fire', map: (m) => [[0, 0], [m.s, 22], [m.s + m.a, 46], [m.s + m.a + m.r, 70]] },
  pillar: { clip: 'sp04_hearth_mid', map: (m) => [[0, 0], [m.s, 20], [m.s + m.a, 36], [m.s + m.a + m.r, 58]] },
  comet: { clip: 'sp06_comet_rush', map: (m) => [[0, 0], [m.vxFrom, 12], [m.s, 25], [m.s + m.a, 31], [m.s + m.a + m.r, 71]] },
  ult: { clip: 'sp06_comet_rush', map: (m) => [[0, 0], [m.s, 12], [m.s + m.a, 24], [m.s + m.a + m.r, 71]] },
};
const atkOf = (mv) => ATK[mv] || ATK[mv.replace(/EX$/, '')] || ATK.jab;

// فریم sim → فریم کلیپ، خطی بین نقطه‌های map
function warp(map, t) {
  if (t <= map[0][0]) return map[0][1];
  for (let i = 1; i < map.length; i++) if (t <= map[i][0]) {
    const [a, x] = map[i - 1], [b, y] = map[i];
    return b === a ? y : x + (y - x) * (t - a) / (b - a);
  }
  return map[map.length - 1][1];
}

const LINKS = 150, LINK_GAP = 0.062;                // زنجیر: تعداد حلقه‌ها و فاصله‌شون
const EDGE = [0.71, -0.704];                       // لبه‌ی تیغ در فضای weapon_r (x ، z)

export function createAzarFactory(B, scene, data, fire, opts = {}) {
  const { anim, bin } = data;
  const CLIPS = anim.clips;
  const track = (k) => {
    const t = anim.tracks[k], w = k === 'r' ? 4 : 3;
    return { w, k: 1 / t.scale, nodes: t.nodes, d: new Int16Array(bin, t.offset, anim.frames * t.nodes.length * w) };
  };
  const TR = track('r'), TT = track('t'), TS = track('s');
  const isLash = (n) => n.startsWith('lash_');
  const KNIFE = TT.nodes.filter(isLash).sort().pop();   // حلقه‌ی آخر زنجیر: چاقو
  const free = [];
  let container = null, redCloth = null;
  // حلقه‌های زنجیر گداخته: یه حلقه‌ی کشیده که برای هر مبارز چندتا نمونه ازش کشیده می‌شه
  const linkMat = new B.StandardMaterial('azarLink', scene);
  linkMat.diffuseColor = new B.Color3(0.25, 0.07, 0.03); linkMat.specularColor = new B.Color3(0.5, 0.3, 0.2);
  linkMat.emissiveColor = new B.Color3(0.95, 0.24, 0.03); linkMat.maxSimultaneousLights = 2;

  const ready = B.SceneLoader.LoadAssetContainerAsync('', new Uint8Array(data.glb), scene, undefined, '.glb').then((c) => {
    for (const m of c.materials) {
      m.maxSimultaneousLights = 7;                 // پنج نور میدان + دو نور آتش
      m.environmentIntensity = 0.7;
    }
    container = c;
    const body = c.materials.find((m) => m.name === 'AzarBody');
    redCloth = body.clone('AzarBodyRed');
    const t = body.albedoTexture, u = URL.createObjectURL(new Blob([data.red], { type: 'image/jpeg' }));
    // همون تنظیمات بافت اصلی (sRGB، بدون برعکس کردن) تا شیدر هم یکی باشه و وسط بازی کامپایل نشه
    const n = new B.Texture(u, scene, { invertY: false, samplingMode: t.samplingMode, useSRGBBuffer: !t.gammaSpace, onLoad: () => URL.revokeObjectURL(u) });
    n.wrapU = t.wrapU; n.wrapV = t.wrapV; n.coordinatesIndex = t.coordinatesIndex; n.anisotropicFilteringLevel = t.anisotropicFilteringLevel;
    redCloth.albedoTexture = n;
  });

  // یک نسخه از مدل (در بازی آتشبان با آتشبان دو نسخه با هندسه و بافت مشترک)
  function build() {
    const inst = container.instantiateModelsToScene((n) => n, false, { doNotInstantiate: true });
    const top = inst.rootNodes[0];
    const outer = new B.TransformNode('azar', scene);
    const turn = new B.TransformNode('azarTurn', scene); turn.parent = outer;
    top.parent = turn;
    // جلوی مدل در glTF به سمت +Z ـه؛ این‌جا باید به سمت +X نگاه کنه
    top.rotationQuaternion = B.Quaternion.RotationYawPitchRoll(-PI / 2, 0, 0);
    top.scaling.set(1, 1, -1);
    const N = {};
    for (const n of top.getDescendants(false)) if (n.name && !N[n.name]) N[n.name] = n;
    const meshes = top.getChildMeshes().filter((m) => m.getTotalVertices() > 0);
    for (const m of meshes) {
      m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; m.overlayAlpha = 0.14;
      if (opts.shadow) opts.shadow.addShadowCaster(m);
    }
    const bodyMeshes = meshes.filter((m) => m.material && m.material.name === 'AzarBody'), black = bodyMeshes.length ? bodyMeshes[0].material : null;
    const link = B.MeshBuilder.CreateTorus('azarLink', { diameter: 0.05, thickness: 0.017, tessellation: 8 }, scene);
    link.material = linkMat; link.isPickable = false; link.alwaysSelectAsActiveMesh = true; link.doNotSyncBoundingInfo = true;
    const LM = new Float32Array(LINKS * 16);
    link.thinInstanceSetBuffer('matrix', LM, 16, false); link.thinInstanceCount = 0; link.isVisible = false;
    const nr = TR.nodes.map((n) => N[n]), nt = TT.nodes.map((n) => N[n]), ns = TS.nodes.map((n) => N[n]);
    for (const n of nr) if (!n.rotationQuaternion) n.rotationQuaternion = B.Quaternion.Identity();
    const iRoot = TT.nodes.indexOf('root') * 3, iLash0 = TT.nodes.indexOf('lash_01') * 3, iHipUp = TT.nodes.indexOf('pelvis') * 3 + 2;
    const lashT = TT.nodes.map((n, i) => (isLash(n) ? i * 3 : -1)).filter((i) => i >= 0);
    const lashS = TS.nodes.map((n, i) => (isLash(n) && n !== KNIFE ? i * 3 : -1)).filter((i) => i >= 0);
    const iBurst = TS.nodes.indexOf('fx_burst_01') * 3, iBreath = TS.nodes.indexOf('fx_breath_01') * 3, iGround = TS.nodes.indexOf('fx_ground_01') * 3;

    // گره‌هایی که آتش بهشون وصله، همراه والدهاشون (والد اول)
    const chain = [];
    const TIPS = [['hand_l', 0.09], ['hand_r', 0.09], ['ball_l', 0.07], ['ball_r', 0.07], ['lowerleg_l', 0.05], ['lowerleg_r', 0.05]].filter(([n]) => N[n]);
    for (const name of ['plume_01', 'weapon_r', 'fx_breath_01', 'fx_ground_01', 'lowerarm_l', KNIFE, ...TIPS.map((t) => t[0])]) {
      const up = [];
      for (let n = N[name]; n; n = n.parent) up.unshift(n);
      for (const n of up) if (!chain.includes(n)) chain.push(n);
    }

    const size = { r: nr.length * 4, t: nt.length * 3, s: ns.length * 3 };
    const pose = () => ({ r: new Float32Array(size.r), t: new Float32Array(size.t), s: new Float32Array(size.s) });
    const cur = pose(), from = pose(), tgt = pose();
    let key = '', clip = null, blend = 0, blendLen = 1;
    let lastX = 0, lastFace = 0, turned = false, shift = 0, jumpDir = 0, aim = 'mid', flash = -1, heat = 1, jetT = -1;
    let skin = 0, reel = 0, chainOn = false, groundX = 0, groundT = -1;

    function sample(tr, out, c, f, n) {
      const x = f / anim.step, a = Math.min(c.n - 1, Math.floor(x)), b = Math.min(c.n - 1, a + 1), k = x - a;
      const d = tr.d, sc = tr.k, A = (c.o + a) * n, Z = (c.o + b) * n;
      if (tr.w === 4) {
        for (let i = 0; i < n; i += 4) {
          const dot = d[A + i] * d[Z + i] + d[A + i + 1] * d[Z + i + 1] + d[A + i + 2] * d[Z + i + 2] + d[A + i + 3] * d[Z + i + 3];
          const kk = dot < 0 ? -k : k;
          for (let j = 0; j < 4; j++) out[i + j] = (d[A + i + j] * (1 - k) + d[Z + i + j] * kk) * sc;
        }
      } else for (let i = 0; i < n; i++) out[i] = (d[A + i] * (1 - k) + d[Z + i] * k) * sc;
    }

    // وضعیت sim → { id کلیپ ، f فریم ، b طول آمیختن }. همه‌چیز از s.t میاد، پس مکث ضربه و حرکت آهسته خودبه‌خود درسته.
    function choose(s, opp, cin) {
      const t = s.t;
      const loop = (id, b, speed = 1, off = 0) => ({ id, f: Math.max(0, t * speed + off) % CLIPS[id].len, b });
      const once = (id, b, speed = 1) => ({ id, f: Math.min(CLIPS[id].len, t * speed), b });
      if (cin) {
        // ضربه‌ی نهایی: رقص شعله‌ها؛ کوبش آخرش روی پایان صحنه میفته
        if (cin.mine) return { id: 'ul01_dance_of_embers', f: warp([[0, 22], [96, 84]], cin.t), b: 6, lift: true, fx: true };
        return { id: 'rx15_stagger', f: (cin.t * 1.1) % 40, b: 4 };
      }
      // کلیپ‌های پرتاب دور کمر می‌چرخن (۹۰ سانت بالاتر از پا)؛ نزدیک زمین کمر پایین میاد تا روی هوا نخوابه
      const inAir = () => ({ ...(t < 20 ? once('rx05_launch', 3, 1.1) : loop('rx06_tumble', 5, 1, -20)), drop: 0.72 * clamp(1 - s.y, 0, 1) * clamp((t - 8) / 12, 0, 1) });
      const lying = () => (s.pn ? loop('rx21_prone_hold', 0) : loop('rx08_knockdown_hold', 7));
      switch (s.st) {
        case 'intro': return t < 60 ? { id: 'sp08_kindle_blade', f: t, b: 0, fx: true } : loop('mv01_idle', 10, 1, -60);
        case 'walkF': return loop('mv02_walk_fwd', 7, 1.25);
        case 'walkB': return loop('mv03_walk_back', 7, 1.25);
        case 'crouch': return t < 8 ? once('mv04_crouch_down', 4, 1.5) : loop('mv04_crouch_hold', 4);
        case 'block': return t < 5 ? once('df01_guard_in', 3, 1.2) : loop('df01_guard', 3);
        case 'cblock': return loop('df02_crouch_guard', 5);
        case 'bstun': return once('rx09_block_stand', 2);
        case 'cbstun': return once('rx10_block_crouch', 2);
        case 'dashF': return once('mv08_dash_fwd', 2, 28 / 16);
        case 'dashB': return once('mv09_dash_back', 2, 28 / 18);
        case 'jump': return { id: jumpDir > 0 ? 'mv06_jump_fwd' : jumpDir < 0 ? 'mv07_jump_back' : 'mv05_jump', f: warp([[0, 5], [43, 50]], t), b: 3 };
        case 'land': return { id: 'mv05_jump', f: Math.min(64, 49 + t), b: 4 };
        case 'hit': {
          const m = opp && opp.st === 'atk' ? moveData(opp.ch, opp.mv) : null;
          const heavy = m && m.heavy;
          return once(m && m.h === 'low' ? 'rx03_hit_low' : m && m.h === 'over' ? 'rx04_hit_overhead' : s.hh && !heavy ? 'rx01_hit_light' : 'rx02_hit_heavy', 2);
        }
        case 'cin': return loop('rx15_stagger', 4);
        case 'fly': return inAir();
        case 'thrown': return { id: 'rx20_grabbed', f: t, b: 4 };
        case 'ko': return s.y > 0.02 ? inAir() : lying();
        case 'down': return lying();
        case 'getup': return once(s.pn ? 'df10_wake_prone' : 'df08_wake', s.pn ? 0 : 4, 40 / 22);
        case 'throwing': return { id: 'th04_blade_grab', f: Math.max(8, t), b: 3 };
        case 'win': return loop('rx18_victory', 12);
        case 'atk': {
          const a = atkOf(s.mv), m = moveData(s.ch, s.mv), c = CLIPS[a.clip], end = m.s + m.a;
          const map = a.map ? a.map(m) : [[0, 0], [m.s, c.ev.hit_on], [end, c.ev.hit_off], [end + (m.r || 20), c.len]];
          const f = warp(map, t);
          return { id: a.clip === 'sp04_hearth_mid' ? 'sp04_hearth_' + aim : a.clip, f, b: 3, atk: a, m, fx: !a.mute && s.mv !== 'ult', turn: !!a.turn && f >= a.turn };
        }
        default: return loop('mv01_idle', 8);
      }
    }

    // کلیپ یا ضربه‌ی تازه که وسط ضربه خوردن قبلی شروع شده، نباید وسط راه عوض بشه
    let hitClip = '';
    function pick(s, opp, cin) {
      const c = choose(s, opp, cin);
      if (s.st === 'hit' && !cin) { if (s.t <= 1 || !hitClip) hitClip = c.id; c.id = hitClip; c.f = Math.min(c.f, CLIPS[c.id].len); } else hitClip = '';
      return c;
    }

    function applyPose() {
      for (let i = 0, j = 0; i < nr.length; i++, j += 4) nr[i].rotationQuaternion.set(cur.r[j], cur.r[j + 1], cur.r[j + 2], cur.r[j + 3]);
      for (let i = 0, j = 0; i < nt.length; i++, j += 3) nt[i].position.set(cur.t[j], cur.t[j + 1], cur.t[j + 2]);
      for (let i = 0, j = 0; i < ns.length; i++, j += 3) ns[i].scaling.set(cur.s[j], cur.s[j + 1], cur.s[j + 2]);
    }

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
      for (const n of chain) n.computeWorldMatrix(true);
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

    // رنگ پوشش: یخ‌زده ، حرکت قدرتی. موقع ضربه خوردن رنگی روی بدن نمیاد: لباس سیاهش هم‌رنگ کف میدان می‌شد و انگار
    // تکه‌هایی از بدنش غیب می‌شدن
    const OVERLAY = { ice: new B.Color3(0.15, 0.35, 0.55), ex: new B.Color3(0.28, 0.02, 0.01) };
    const off = (i) => { for (let j = 0; j < 3; j++) tgt.s[i + j] = 0.001; };

    const ice = opts.ice ? opts.ice(outer) : null;
    const self = {
      outer, meshes, N, extra: [link],
      clip: () => (clip ? `${clip.id}@${clip.f.toFixed(1)}` : ''),
      update(s, now, dtFrames, opp, cin, index) {
        const hidden = !!s.hd, frozen = s.st === 'frozen';
        if (black && skin !== (s.sk | 0)) { skin = s.sk | 0; for (const m of bodyMeshes) m.material = skin ? redCloth : black; }
        if (outer.isEnabled() === hidden) outer.setEnabled(!hidden);
        if (ice) { ice.setEnabled(frozen); ice.rotation.y = Math.sin(now * 2) * 0.05; }
        const dist = opp ? (opp.x - s.x) * s.f : 9;
        if (s.st === 'jump' && s.t <= 3) jumpDir = Math.abs(s.x - lastX) < 0.012 ? 0 : Math.sign((s.x - lastX) * s.f);
        lastX = s.x;
        if (s.st === 'atk' && s.t <= 1) aim = dist < 1.05 ? 'near' : dist < 1.75 ? 'mid' : 'far';
        if (!frozen) {
          const c = pick(s, opp, cin ? { mine: cin.a === index, t: cin.t } : null), C = CLIPS[c.id];
          const k = c.id + '|' + (c.atk ? s.mv : s.st === 'hit' ? 'hit' : '');
          // کلیپ تازه (یا همون کلیپ از اول): از ژست فعلی آمیخته می‌شه
          if (k !== key || (clip && !C.loop && c.f < clip.f - 4)) {
            from.r.set(cur.r); from.t.set(cur.t); from.s.set(cur.s);
            blendLen = c.b || 1;
            // بعد از برگشتن کامل بدن، جهت مبارز هم عوض شده: آمیختن یه چرخش اضافه می‌سازه
            blend = key && c.b && !(turned && s.f !== lastFace) ? blendLen : 0;
            key = k;
          }
          turned = c.id === 'rx20_grabbed' && c.f > 46;
          lastFace = s.f; clip = c;
          sample(TR, tgt.r, C, c.f, size.r); sample(TT, tgt.t, C, c.f, size.t); sample(TS, tgt.s, C, c.f, size.s);
          tgt.t[iRoot] = 0; tgt.t[iRoot + 2] = 0;
          if (!c.lift) { tgt.t[iRoot + 1] = 0; off(iBurst); }
          if (c.drop) tgt.t[iHipUp] -= c.drop;
          if (!c.fx) { off(iBreath); off(iGround); }
          if (!(c.atk && c.atk.chain)) for (const i of lashS) tgt.s[i] = tgt.s[i + 1] = tgt.s[i + 2] = 0.001;
          const u = blend > 0 ? 1 - blend / (blendLen + 1) : 1, e = u * u * (3 - 2 * u);
          if (blend > 0) blend -= dtFrames;
          const a = from.r, b = tgt.r;
          for (let i = 0; i < size.r; i += 4) {
            let x = b[i], y = b[i + 1], z = b[i + 2], w = b[i + 3];
            if (e < 1) {
              const o = 1 - e, g = a[i] * x + a[i + 1] * y + a[i + 2] * z + a[i + 3] * w < 0 ? -e : e;
              x = a[i] * o + x * g; y = a[i + 1] * o + y * g; z = a[i + 2] * o + z * g; w = a[i + 3] * o + w * g;
            }
            const l = 1 / (Math.hypot(x, y, z, w) || 1);
            cur.r[i] = x * l; cur.r[i + 1] = y * l; cur.r[i + 2] = z * l; cur.r[i + 3] = w * l;
          }
          for (let i = 0; i < size.t; i++) cur.t[i] = e < 1 ? lerp(from.t[i], tgt.t[i], e) : tgt.t[i];
          for (let i = 0; i < size.s; i++) cur.s[i] = e < 1 ? lerp(from.s[i], tgt.s[i], e) : tgt.s[i];
          applyPose();
          // گرفته شده: مهاجم می‌چرخوندش. sim جهتش رو وسط چرخش عوض می‌کنه، این‌جا نرم می‌شه
          const [g0, g1] = GRAB.turn;
          turn.rotation.y = c.turn ? PI : s.st === 'thrown' && s.t > g0 && s.t < g1 ? PI * Math.abs(smooth((s.t - g0) / (g1 - g0)) - (s.t < (g0 + g1) / 2 ? 0 : 1)) : 0;
          // ضربه‌ای که از فاصله‌ی دو نفر بلندتره: بدن کمی عقب‌تر نشون داده می‌شه تا از حریف رد نشه
          let want = 0;
          const strike = c.atk && c.m.reach && s.mv !== 'throw' && s.mv !== 'pillar' && dist > 0 && dist < 2.2;
          if (strike && !c.m.air && !c.m.cast) {
            const reach = c.atk.reach || C.reach || 1, over = clamp(reach * (C.sword ? 0.72 : 1) - (dist - 0.16), -0.22, 0.55);
            want = -over * clamp(s.t / c.m.s, 0, 1) * clamp((c.m.s + c.m.a + (c.m.r || 12) - s.t) / 8, 0, 1);
          }
          shift = lerp(shift, want, 1 - Math.pow(0.55, dtFrames));
          // و در هر فریم، دست و پای واقعی اندازه گرفته می‌شه: هیچ‌کدوم نباید وارد بدن حریف بشه
          if (strike && !c.turn && opp.st !== 'down' && opp.st !== 'ko' && Math.abs(opp.y - s.y) < 1.2) {
            outer.position.set(s.x, s.y, 0); outer.scaling.x = s.f;
            for (const n of chain) n.computeWorldMatrix(true);
            let tip = 0;
            for (const [n, e] of TIPS) tip = Math.max(tip, (N[n].getAbsolutePosition().x - s.x) * s.f + e);
            shift = Math.min(shift, Math.max(-0.75, dist - 0.13 - tip));
          }
        }
        outer.position.set(s.x + shift * s.f, s.y, 0);
        outer.scaling.x = s.f;

        const tint = frozen ? 'ice' : s.ex ? 'ex' : '';
        if (tint !== flash) {
          flash = tint;
          for (const m of meshes) { m.renderOverlay = !!tint; if (tint) m.overlayColor = OVERLAY[tint]; }
        }
        // یخ‌زده: آتش خاموش می‌شه؛ ناک‌اوت: کم‌کم می‌میره
        heat = lerp(heat, frozen ? 0 : s.st === 'ko' ? 0.25 : 1, 1 - Math.pow(0.9, dtFrames));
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
        if (!hidden) burn(Math.max(0.004, dtFrames / 60), heat);
      },
      // برگشت به انبار برای مسابقه‌ی بعد (ساختن دوباره کنده)
      release() {
        outer.setEnabled(false);
        key = ''; blend = 0; flash = -1; shift = 0; heat = 1; jetT = -1; link.isVisible = false;
        for (const m of meshes) m.renderOverlay = false;
        free.push(self);
      },
    };
    return self;
  }

  return {
    ready,
    loaded: () => !!container,
    get() { const a = free.pop() || build(); a.outer.setEnabled(true); return a; },
  };
}
