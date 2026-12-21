// بدن مبارزها: مدل، اسکلت ۹۸ استخوانی و حرکت‌هایی که در Blender ساخته شدن. آتشبان (azar.js) و یخ‌زاد (frost.js) هر دو
// همین اسکلت رو دارن و هر کدوم می‌تونه کلیپ‌های اون یکی رو هم پخش کنه.
// حرکت‌ها به شکل فریم خام (۳۰ در ثانیه) در *_anim.bin هستن. این‌جا برای هر وضعیت sim.js یه کلیپ انتخاب
// می‌شه و زمانش طوری کش میاد که لحظه‌ی برخورد کلیپ دقیقاً روی فریم‌های فعال sim بیفته.
// جابه‌جایی مبارز فقط دست sim ـه؛ حرکت ریشه‌ی کلیپ‌ها کنار گذاشته می‌شه.

import { moveData, GRAB, GETUP } from './sim.js';
import { asset } from './packs.js';

const PI = Math.PI;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/** فایل‌های یک پوشه با هم: { نام: 'فایل' } → arrayBuffer یا json */
export async function loadFiles(dir, files) {
  const list = await Promise.all(Object.entries(files).map(async ([k, f]) => {
    const r = await asset(dir + f);
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return [k, await (f.endsWith('.json') ? r.json() : r.arrayBuffer())];
  }));
  return Object.fromEntries(list);
}

// فریم sim → فریم کلیپ، خطی بین نقطه‌های map
function warp(map, t) {
  if (t <= map[0][0]) return map[0][1];
  for (let i = 1; i < map.length; i++) if (t <= map[i][0]) {
    const [a, x] = map[i - 1], [b, y] = map[i];
    return b === a ? y : x + (y - x) * (t - a) / (b - a);
  }
  return map[map.length - 1][1];
}

/** کلیپ‌های همه‌ی مبارزها در یک فهرست. ترتیب استخوان‌ها در همه‌ی فایل‌ها یکیه. */
export function clipLibrary(list) {
  const CLIPS = {}, { step, tracks } = list[0].anim;
  for (const { anim, bin } of list) {
    const bank = {};
    for (const k in anim.tracks) {
      const t = anim.tracks[k], w = k === 'r' ? 4 : 3;
      bank[k] = { w, k: 1 / t.scale, d: new Int16Array(bin, t.offset, anim.frames * t.nodes.length * w) };
    }
    for (const id in anim.clips) CLIPS[id] = { ...anim.clips[id], bank };
  }
  return { CLIPS, step, r: tracks.r.nodes, t: tracks.t.nodes, s: tracks.s.nodes };
}

// هر مبارز یک «نوع» داره: atk جدول حرکت → کلیپ، نام کلیپ‌های مخصوص خودش، و look که جلوه‌هاش (آتش یا یخ) رو می‌سازه
export const KINDS = {};
export const defineKind = (ch, kind) => { KINDS[ch] = kind; return kind; };

// گره‌ها همراه والدهاشون، والد اول: برای حساب کردن دوباره‌ی جاشون وسط فریم
export function withParents(N, names) {
  const out = [];
  for (const name of names) {
    const up = [];
    for (let n = N[name]; n; n = n.parent) up.unshift(n);
    for (const n of up) if (!out.includes(n)) out.push(n);
  }
  return out;
}

/** lib: کلیپ‌ها · data: { glb, cloth } · kind: defineKind · opts: { shadow, encase(outer, meshes) → پوسته‌ی یخ } */
export function createFighters(B, scene, lib, data, kind, opts = {}) {
  const { CLIPS } = lib, ATK = kind.atk;
  const isLash = (n) => n.startsWith('lash_');
  const free = [];
  let container = null, second = null;

  const ready = B.SceneLoader.LoadAssetContainerAsync('', new Uint8Array(data.glb), scene, undefined, '.glb').then((c) => {
    for (const m of c.materials) {
      m.maxSimultaneousLights = 7;                 // پنج نور میدان + دو نور آتش و یخ
      m.environmentIntensity = 0.7;
    }
    container = c;
    const body = c.materials.find((m) => m.name === kind.body);
    second = body.clone(kind.body + '2');          // لباس دوم: همون بافت با رنگ دیگه
    if (kind.tint) {
      for (const m of [body, second]) {
        m.backFaceCulling = false;
        m.twoSidedLighting = true;
        m.directIntensity = 1.45;
      }
      second.albedoColor = B.Color3.FromHexString(kind.tint);
      return;
    }
    const t = body.albedoTexture, u = URL.createObjectURL(new Blob([data.cloth], { type: 'image/jpeg' }));
    // همون تنظیمات بافت اصلی (sRGB، بدون برعکس کردن) تا شیدر هم یکی باشه و وسط بازی کامپایل نشه
    const n = new B.Texture(u, scene, { invertY: false, samplingMode: t.samplingMode, useSRGBBuffer: !t.gammaSpace, onLoad: () => URL.revokeObjectURL(u) });
    n.wrapU = t.wrapU; n.wrapV = t.wrapV; n.coordinatesIndex = t.coordinatesIndex; n.anisotropicFilteringLevel = t.anisotropicFilteringLevel;
    second.albedoTexture = n;
  });

  // یک نسخه از مدل (وقتی هر دو بازیکن یک مبارز رو بردارن، دو نسخه با هندسه و بافت مشترک)
  function build() {
    const inst = container.instantiateModelsToScene((n) => n, false, { doNotInstantiate: true });
    const top = inst.rootNodes[0];
    const outer = new B.TransformNode('fighter', scene);
    const turn = new B.TransformNode('fighterTurn', scene); turn.parent = outer;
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
    const bodyMeshes = meshes.filter((m) => m.material && m.material.name === kind.body), first = bodyMeshes[0].material;
    const nr = lib.r.map((n) => N[n]), nt = lib.t.map((n) => N[n]), ns = lib.s.map((n) => N[n]);
    for (const n of nr) if (!n.rotationQuaternion) n.rotationQuaternion = B.Quaternion.Identity();
    const iRoot = lib.t.indexOf('root') * 3, iHipUp = lib.t.indexOf('pelvis') * 3 + 2;
    const lashS = lib.s.map((n, i) => (isLash(n) ? i * 3 : -1)).filter((i) => i >= 0);
    const iBurst = lib.s.indexOf('fx_burst_01') * 3, iBreath = lib.s.indexOf('fx_breath_01') * 3, iGround = lib.s.indexOf('fx_ground_01') * 3;
    // نوک دست و پا، و این‌که چقدر جلوتر از گره‌شون هستن
    const TIPS = [['hand_l', 0.09], ['hand_r', 0.09], ['ball_l', 0.07], ['ball_r', 0.07], ['lowerleg_l', 0.05], ['lowerleg_r', 0.05]].filter(([n]) => N[n]);
    const limbs = withParents(N, TIPS.map((t) => t[0]));
    const look = kind.look({ B, scene, N, outer, lib });       // بعد از limbs: بلورهای یخ نباید جزو گره‌های بدن بیان
    const shell = opts.encase ? opts.encase(outer, meshes) : null;

    const size = { r: nr.length * 4, t: nt.length * 3, s: ns.length * 3 };
    const pose = () => ({ r: new Float32Array(size.r), t: new Float32Array(size.t), s: new Float32Array(size.s) });
    const cur = pose(), from = pose(), tgt = pose();
    let key = '', clip = null, blend = 0, blendLen = 1;
    let lastX = 0, lastFace = 0, turned = false, shift = 0, jumpDir = 0, aim = 'mid', tinted = '', skin = 0, pitch = 0;

    function sample(k3, out, c, f, n) {
      const tr = c.bank[k3];
      const x = f / lib.step, a = Math.min(c.n - 1, Math.floor(x)), b = Math.min(c.n - 1, a + 1), k = x - a;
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
      const custom = kind.pose?.(s, cin);
      if (custom) return custom;
      const loop = (id, b, speed = 1, off = 0) => ({ id, f: Math.max(0, t * speed + off) % CLIPS[id].len, b });
      const once = (id, b, speed = 1) => ({ id, f: Math.min(CLIPS[id].len, t * speed), b });
      if (cin) {
        if (cin.mine && s.ch === 'frost') return cin.t < 52
          ? { id:'fr40_ice_shot', f:cin.t * .56, b:4 }
          : { id:'fr14_uppercut', f:(cin.t - 52) * .94, b:4 };
        if (cin.mine && s.ch === 'shadow') return cin.t < 46
          ? { id:'sh41_shadow_strike', f:cin.t, b:3 }
          : { id:'sh13_roundhouse', f:(cin.t - 46) * .81, b:4 };
        // ضربه‌ی نهایی: رقص شعله‌ها؛ کوبش آخرش روی پایان صحنه میفته
        if (cin.mine) return { id: 'ul01_dance_of_embers', f: warp([[0, 22], [96, 84]], cin.t), b: 6, lift: true, fx: true };
        return { id: 'rx15_stagger', f: (cin.t * 1.1) % 40, b: 4 };
      }
      // کلیپ‌های پرتاب دور کمر می‌چرخن (۹۰ سانت بالاتر از پا)؛ نزدیک زمین کمر پایین میاد تا روی هوا نخوابه
      const inAir = () => ({ ...(t < 20 ? once('rx05_launch', 3, 1.1) : loop('rx06_tumble', 5, 1, -20)), drop: 0.72 * clamp(1 - s.y, 0, 1) * clamp((t - 8) / 12, 0, 1) });
      const lying = () => (s.pn ? loop('rx21_prone_hold', 0) : loop('rx08_knockdown_hold', 7));
      // بلند شدن. pitch: چرخش کل بدن دور کمر به درجه (۹۰ = طاق‌باز، سر عقب؛ منفی = دمر) · rise: بالا رفتن
      // ۴ فریم اول، چرخش هم‌پای آمیختن از ژست خوابیده بالا میاد تا بدن نپره
      const getUp = () => {
        const sg = s.pn ? -1 : 1, u = (a, b) => clamp((t - a) / (b - a), 0, 1), e = (a, b) => smooth(u(a, b)), lie = 90 * e(0, 4);
        if (s.ch === 'frost') {
          // کیپ‌آپ: روی شونه‌ها عقب می‌ره، پاها رو جمع می‌کنه و با یه جهش رو به جلو روی پا میاد
          const p = t < 8 ? lie + 25 * e(3, 8) : 115 * (1 - e(8, 17));
          return { id: 'mv05_jump', f: t < 8 ? 30 : t < 17 ? 30 + 16 * u(8, 17) : 46 + 18 * u(17, GETUP), b: 4, pitch: sg * p, rise: 0.5 * Math.sin(PI * u(8, 19)) };
        }
        if (s.ch === 'shadow') {
          // انرژی سیاه صاف و خوابیده بلندش می‌کنه، تو هوا راست می‌شه و آروم فرود میاد
          const rise = t < 15 ? 0.95 * e(3, 15) : 0.95 * (1 - e(15, GETUP));
          return { id: kind.idle, f: t, b: 4, pitch: sg * (t < 13 ? lie : 90 * (1 - e(13, 25))), rise };
        }
        // آتشبان: پشتک از روی زمین؛ به عقب می‌غلته، یه دور کامل می‌چرخه و روی پا میاد (دمر: با یه جهش از روی دست‌ها)
        if (s.pn) return { id: 'mv05_jump', f: 30 + 34 * u(6, GETUP), b: 4, pitch: -(t < 6 ? lie : 90 * (1 - e(6, 18))), rise: 0.4 * Math.sin(PI * u(6, 20)) };
        return { id: 'mv05_jump', f: t < 19 ? 30 : 46 + 18 * u(19, GETUP), b: 4, pitch: lie + 270 * e(4, 20), rise: 0.55 * Math.sin(PI * u(5, 21)) };
      };
      switch (s.st) {
        case 'intro': return t < 60 ? { id: kind.intro, f: t, b: 0, fx: true } : loop(kind.idle, 10, 1, -60);
        case 'walkF': return loop('mv02_walk_fwd', 7, 1.25);
        case 'walkB': return loop('mv03_walk_back', 7, 1.25);
        case 'crouch': return t < 8 ? once('mv04_crouch_down', 4, 1.5) : loop('mv04_crouch_hold', 4);
        case 'block': return t < 5 ? once('df01_guard_in', 3, 1.2) : loop('df01_guard', 3);
        case 'cblock': return loop('df02_crouch_guard', 5);
        case 'bstun': return once('rx09_block_stand', 2);
        case 'cbstun': return once('rx10_block_crouch', 2);
        case 'dashF': return once('mv08_dash_fwd', 2, 28 / 16);
        case 'dashB': return once('mv09_dash_back', 2, 28 / 18);
        case 'prejump': return { id: 'mv05_jump', f: t * 1.25, b: 2 };
        case 'jump': return { id: kind.flips && jumpDir > 0 ? 'mv06_jump_fwd' : kind.flips && jumpDir < 0 ? 'mv07_jump_back' : 'mv05_jump', f: warp([[0, 5], [kind.airTime, 50]], t), b: 3 };
        case 'land': return { id: 'mv05_jump', f: Math.min(64, 49 + t), b: 4 };
        case 'hit': {
          const m = opp && opp.st === 'atk' ? moveData(opp.ch, opp.mv) : null;
          const heavy = m && m.heavy;
          return once(m && m.h === 'low' ? 'rx03_hit_low' : m && m.h === 'over' ? 'rx04_hit_overhead' : s.hh && !heavy ? 'rx01_hit_light' : 'rx02_hit_heavy', 2);
        }
        case 'cin': return loop('rx15_stagger', 4);
        case 'portal': return t < 12 ? once('rx05_launch', 2) : loop('rx06_tumble', 2, 1.5, -18);
        case 'fly': return inAir();
        case 'thrown': return { id: (KINDS[opp && opp.ch] || kind).thrown, f: t, b: 4 };
        case 'ko': return s.y > 0.02 ? inAir() : lying();
        case 'down': return lying();
        // Each fighter rises his own way; all take GETUP frames, the same as the simulation (no weak spot)
        case 'getup': return getUp();
        case 'throwing': return { id: kind.throwing, f: Math.max(kind.holdFrom, t), b: 3 };
        case 'recoil': return once('fr42_slide_recoil', 2);
        case 'win': return loop(kind.win, 12);
        case 'atk': {
          const a = ATK[s.mv] || ATK[s.mv.replace(/EX$/, '')] || ATK.jab, m = moveData(s.ch, s.mv), c = CLIPS[a.clip], end = m.s + m.a;
          const map = a.map ? a.map(m, c) : [[0, 0], [m.s, c.ev.hit_on], [end, c.ev.hit_off], [end + (m.r || 20), c.len]];
          const f = warp(map, t);
          return { id: a.clip === 'sp04_hearth_mid' ? 'sp04_hearth_' + aim : a.clip, f, b: 3, atk: a, m, fx: !a.mute && s.mv !== 'ult', turn: !!a.turn && f >= a.turn };
        }
        default: return loop(kind.idle, 8);
      }
    }

    // کلیپ یا ضربه‌ی تازه که وسط ضربه خوردن قبلی شروع شده، نباید وسط راه عوض بشه
    let hitClip = '';
    function pick(s, opp, cin) {
      const c = choose(s, opp, cin);
      if (s.ch === 'kratos' && !cin && s.st==='atk' && ['jab','cross','kick','round'].includes(s.mv)) {
        c.b = s.mv==='jab' ? 4 : 5;
      }
      if (s.st === 'hit' && !cin) { if (s.t <= 1 || !hitClip) hitClip = c.id; c.id = hitClip; c.f = Math.min(c.f, CLIPS[c.id].len); } else hitClip = '';
      return c;
    }

    function applyPose() {
      for (let i = 0, j = 0; i < nr.length; i++, j += 4) nr[i].rotationQuaternion.set(cur.r[j], cur.r[j + 1], cur.r[j + 2], cur.r[j + 3]);
      for (let i = 0, j = 0; i < nt.length; i++, j += 3) nt[i].position.set(cur.t[j], cur.t[j + 1], cur.t[j + 2]);
      for (let i = 0, j = 0; i < ns.length; i++, j += 3) ns[i].scaling.set(cur.s[j], cur.s[j + 1], cur.s[j + 2]);
    }

    // رنگ پوشش: یخ‌زده ، حرکت قدرتی. موقع ضربه خوردن رنگی روی بدن نمیاد: لباس سیاهش هم‌رنگ کف میدان می‌شد و انگار
    // تکه‌هایی از بدنش غیب می‌شدن
    const OVERLAY = { ice: new B.Color3(0.15, 0.35, 0.55), ex: new B.Color3(0.28, 0.02, 0.01), ghost: new B.Color3(0, 0, 0) };
    const off = (i) => { for (let j = 0; j < 3; j++) tgt.s[i + j] = 0.001; };

    const self = {
      outer, meshes, N, extra: look.meshes || [],
      clip: () => (clip ? `${clip.id}@${clip.f.toFixed(1)}` : ''),
      update(s, now, dtFrames, opp, cin, index) {
        const hidden = !!s.hd, frozen = s.st === 'frozen';
        if (skin !== (s.sk | 0)) { skin = s.sk | 0; for (const m of bodyMeshes) m.material = skin ? second : first; }
        if (outer.isEnabled() === hidden) outer.setEnabled(!hidden);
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
          sample('r', tgt.r, C, c.f, size.r); sample('t', tgt.t, C, c.f, size.t); sample('s', tgt.s, C, c.f, size.s);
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
          // Secondary motion layered over the fighter-specific captured strikes.
          if (c.atk && s.ch !== 'ember' && !kind.pose) {
            const envelope = smooth(s.t / c.m.s) * smooth((c.m.s + c.m.a + (c.m.r || 8) - s.t) / 12);
            const dark = s.ch === 'shadow';
            if (['round','lowkick','lunge','akick','sweep','rush'].includes(s.mv)) {
              const leg = c.atk.limb === 'ball_l' ? 'l' : 'r';
              N['thigh_' + leg].rotate(B.Axis.Z, envelope * (dark ? -.19 : .12), B.Space.LOCAL);
              N['calf_' + leg].rotate(B.Axis.X, envelope * (dark ? .21 : -.11), B.Space.LOCAL);
            }
            if (s.mv === 'cjab' && dark) N.pelvis.position.y -= .34 * envelope;
            if (['veil','tether','eclipse','spire','gust','harpoon'].includes(s.mv)) {
              N.spine_03.rotate(B.Axis.Y, envelope * (dark ? -.28 : .22), B.Space.LOCAL);
            }
          }
          // گرفته شده: مهاجم می‌چرخوندش. sim جهتش رو وسط چرخش عوض می‌کنه، این‌جا نرم می‌شه
          const [g0, g1] = GRAB.turn;
          turn.rotation.y = c.turn ? PI : s.st === 'thrown' && c.id === 'rx20_grabbed' && s.t > g0 && s.t < g1 ? PI * Math.abs(smooth((s.t - g0) / (g1 - g0)) - (s.t < (g0 + g1) / 2 ? 0 : 1)) : 0;
          // ضربه‌ای که از فاصله‌ی دو نفر بلندتره: بدن کمی عقب‌تر نشون داده می‌شه تا از حریف رد نشه
          let want = 0;
          const strike = c.atk && c.m.reach && !c.m.throw && s.mv !== 'pillar' && dist > 0 && dist < 2.2;
          if (strike && !c.m.air && !c.m.cast) {
            const reach = c.atk.reach || C.reach || 1, over = clamp(reach * (C.sword ? 0.72 : 1) - (dist - 0.16), -0.22, 0.55);
            want = -over * clamp(s.t / c.m.s, 0, 1) * clamp((c.m.s + c.m.a + (c.m.r || 12) - s.t) / 8, 0, 1);
          }
          shift = s.st === 'thrown' || s.st === 'throwing' || cin ? 0 : lerp(shift, want, 1 - Math.pow(0.55, dtFrames));
          // و در هر فریم، دست و پای واقعی اندازه گرفته می‌شه: هیچ‌کدوم نباید وارد بدن حریف بشه
          if (strike && !c.turn && opp.st !== 'down' && opp.st !== 'ko' && Math.abs(opp.y - s.y) < 1.2) {
            outer.position.set(s.x, s.y, 0); outer.scaling.x = s.f;
            for (const n of limbs) n.computeWorldMatrix(true);
            let tip = 0;
            for (const [n, e] of TIPS) tip = Math.max(tip, (N[n].getAbsolutePosition().x - s.x) * s.f + e);
            shift = Math.min(shift, Math.max(-0.75, dist - 0.13 - tip));
          }
        }
        // Offset the shoulders in depth through the close turn, not the feet in X.
        const hold = s.st === 'throwing' || s.st === 'thrown';
        const holder = (s.st === 'throwing' ? s : opp)?.ch;
        const duration = holder === 'ember' ? GRAB.len : holder === 'kratos' ? 90 : 66;
        const depth = hold ? Math.sin(PI * clamp(s.t/duration,0,1)) * (s.st === 'throwing' ? -.105 : .105) : 0;
        outer.position.set(s.x + shift * s.f, s.y + (s.st === 'getup' && clip?.rise || 0), depth);
        // چرخش بدن دور کمر (بلند شدن)؛ بعدش نرم به صفر برمی‌گرده
        pitch = clip?.pitch !== undefined && s.st === 'getup' ? clip.pitch * PI / 180 : lerp(pitch, 0, 1 - Math.pow(0.6, dtFrames));
        if (pitch || turn.rotation.z) {
          turn.rotation.z = pitch;
          const sn = Math.sin(pitch), H = 0.95;
          turn.position.set(H * sn, H * (1 - Math.cos(pitch)) - (H - 0.17) * Math.abs(sn), 0);
          if (Math.abs(pitch) < 0.002) { pitch = 0; turn.rotation.z = 0; turn.position.set(0, 0, 0); }
        }
        outer.scaling.x = s.f;

        const tint = frozen ? 'ice' : s.ghost ? 'ghost' : s.ex ? 'ex' : '';
        if (tint !== tinted) {
          tinted = tint;
          for (const m of meshes) { m.renderOverlay = !!tint; if (tint) m.overlayColor = OVERLAY[tint]; m.overlayAlpha = tint === 'ghost' ? 0.9 : 0.14; }
          for (const m of [...meshes, ...self.extra]) m.visibility = tint === 'ghost' ? 0.55 : 1;
        }
        if (shell) shell.set(frozen && !hidden, s.t / 60, (s.fr || 0) / 60);
        look.update({ s, opp, dist, hidden, frozen, dtFrames, now, clip, index });
      },
      // برگشت به انبار برای مسابقه‌ی بعد (ساختن دوباره کنده)
      release() {
        outer.setEnabled(false);
        key = ''; blend = 0; tinted = ''; shift = 0; pitch = 0;
        turn.rotation.z = 0; turn.position.set(0, 0, 0);
        for (const m of meshes) { m.renderOverlay = false; m.overlayAlpha = 0.14; }
        for (const m of [...meshes, ...self.extra]) m.visibility = 1;
        if (shell) shell.set(false);
        look.release();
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
