// بدن مبارزها: مدل، اسکلت ۹۸ استخوانی و حرکت‌هایی که در Blender ساخته شدن. آتشبان (azar.js) و یخ‌زاد (frost.js) هر دو
// همین اسکلت رو دارن و هر کدوم می‌تونه کلیپ‌های اون یکی رو هم پخش کنه.
// حرکت‌ها به شکل فریم خام (۳۰ در ثانیه) در *_anim.bin هستن. این‌جا برای هر وضعیت sim.js یه کلیپ انتخاب
// می‌شه و زمانش طوری کش میاد که لحظه‌ی برخورد کلیپ دقیقاً روی فریم‌های فعال sim بیفته.
// جابه‌جایی مبارز فقط دست sim ـه؛ حرکت ریشه‌ی کلیپ‌ها کنار گذاشته می‌شه.

import { moveData, GETUP } from './sim.js';
import { grabOf, gripAt } from './grabs.js';
import { SCENES, clipAt, within } from './scenes.js';
import { EDGE, edgeLight } from './cinema.js';
import { createDrape } from './drape.js';
import { hairLight } from './hairlight.js';
import { coarseCopy } from './coarse.js';

const PI = Math.PI;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/** فایل‌های یک پوشه با هم: { نام: 'فایل' } → arrayBuffer یا json */
export async function loadFiles(dir, files) {
  const list = await Promise.all(Object.entries(files).map(async ([k, f]) => {
    const r = await fetch(dir + f);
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
  const CLIPS = {}, { step, tracks } = list[0].anim, seen = new Set();
  function add(data) {
    const { anim, bin } = data;
    if (!anim || seen.has(anim)) return;
    seen.add(anim);
    const bank = {};
    for (const k in anim.tracks) {
      const t = anim.tracks[k], w = k === 'r' ? 4 : 3;
      bank[k] = { w, k: 1 / t.scale, d: new Int16Array(bin, t.offset, anim.frames * t.nodes.length * w) };
    }
    for (const id in anim.clips) CLIPS[id] = { ...anim.clips[id], bank };
  }
  list.forEach(add);
  return { CLIPS, add, step, r: tracks.r.nodes, t: tracks.t.nodes, s: tracks.s.nodes };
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

/** lib: کلیپ‌ها · data: { glb, cloth } · kind: defineKind · opts: { shadow, encase(outer, meshes) → پوسته‌ی یخ, second: false when nobody
 * wears the second outfit in this match (its picture is not loaded then) } */
export function createFighters(B, scene, lib, data, kind, opts = {}) {
  const { CLIPS } = lib, ATK = kind.atk, BIG = kind.size || 1;      // BIG: how much larger than the skeleton he is drawn (sim.js has the same number)
  const isLash = (n) => n.startsWith('lash_');
  const free = [];
  let container = null, second = null, dye = null, closed = false, prop = null;      // prop: a second model that belongs to him (Rostam's horse)
  const made = [];               // everything build() put into the scene, for dispose()
  const dyed = new Map();        // material → the same one for the second outfit
  const locks = new Map();       // hair material → its light (hairlight.js)
  const edges = new Map();       // material → its edge light (cinema.js)

  const ready = B.SceneLoader.LoadAssetContainerAsync('', new Uint8Array(data.glb), scene, undefined, '.glb').then(async (c) => {
    if (kind.prop && !closed) prop = await kind.prop({ B, scene, data, body: c }).catch((e) => { console.warn('prop', e); return null; });
    if (closed) { c.dispose(); prop?.dispose(); return; }
    for (const m of c.materials) {
      m.maxSimultaneousLights = 7;                 // پنج نور میدان + دو نور آتش و یخ
      m.environmentIntensity = 1.05 * (kind.sheen ?? 1);
      if (kind.sheen) m.metallicF0Factor = kind.sheen;      // black cloth: what it throws back would make it grey
      if (kind.deep) m.albedoColor.set(kind.deep, kind.deep, kind.deep);      // darker than its picture; the second outfit has `dye`
      if (kind.fades) m.transparencyMode = null;      // the file says opaque, and then a ghost would stay whole to the end however low its visibility is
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
      light();
      return;
    }
    if (opts.second === false) { light(); return; }
    const t = body.albedoTexture, u = URL.createObjectURL(new Blob([data.cloth], { type: 'image/jpeg' }));
    // همون تنظیمات بافت اصلی (sRGB، بدون برعکس کردن) تا شیدر هم یکی باشه و وسط بازی کامپایل نشه
    const n = new B.Texture(u, scene, { invertY: false, samplingMode: t.samplingMode, useSRGBBuffer: !t.gammaSpace, onLoad: () => URL.revokeObjectURL(u) });
    n.wrapU = t.wrapU; n.wrapV = t.wrapV; n.coordinatesIndex = t.coordinatesIndex; n.anisotropicFilteringLevel = t.anisotropicFilteringLevel;
    second.albedoTexture?.dispose();
    second.albedoTexture = dye = n;
    if (kind.dye) second.albedoColor = B.Color3.FromHexString(kind.dye).toLinearSpace();
    light();
  });
  // Every material gets the edge light. The second outfit has its own copies, so two equal fighters differ all over.
  function light() {
    const body = container.materials.find((m) => m.name === kind.body);
    dyed.set(body, second);
    for (const m of container.materials) if (m !== body && m !== second && m.getClassName() === 'PBRMaterial') dyed.set(m, m.clone(m.name + '2'));
    const tone = EDGE[Object.keys(KINDS).find((k) => KINDS[k] === kind)] || EDGE.ember;
    for (const [a, b] of dyed) for (const [m, i] of [[a, 0], [b, 1]]) {
      m.maxSimultaneousLights = 7;
      try {
        const e = edgeLight(B, m), hair = /Locks2?$/.test(m.name);
        if (hair) { m.twoSidedLighting = false; m.directIntensity = kind.hair?.direct ?? 0.32; if (kind.hair) m.albedoColor = new B.Color3(...kind.hair.tint); locks.set(m, hairLight(B, m, scene)); }      // strands have a light of their own
        e.edge(tone[i], (kind.edge ?? 1) * (hair ? 0.15 : 1)); edges.set(m, e);
      } catch (err) { console.warn('edge light', err); }
    }
  }

  // یک نسخه از مدل (وقتی هر دو بازیکن یک مبارز رو بردارن، دو نسخه با هندسه و بافت مشترک)
  function build() {
    const had = ['meshes', 'transformNodes', 'particleSystems', 'skeletons'].map((k) => new Set(scene[k]));
    const self = assemble();
    ['meshes', 'transformNodes', 'particleSystems', 'skeletons'].forEach((k, i) => made.push([k, scene[k].filter((x) => !had[i].has(x))]));
    return self;
  }
  function assemble() {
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
      if (locks.has(m.material)) locks.get(m.material).wear(m);
    }
    const light = opts.mirror ? meshes.map((m) => [m, coarseCopy(B, m)]).filter((p) => p[1]) : [];      // what the wet floor shows
    const both = [...meshes, ...light.map((p) => p[1])];
    const outfits = both.map((m) => ({ m, a: m.material, b: dyed.get(m.material) || m.material }));
    const nr = lib.r.map((n) => N[n]), nt = lib.t.map((n) => N[n]), ns = lib.s.map((n) => N[n]);
    for (const n of nr) if (!n.rotationQuaternion) n.rotationQuaternion = B.Quaternion.Identity();
    const jHip = lib.r.indexOf('pelvis') * 4, iHip = lib.t.indexOf('pelvis') * 3, iRoot = lib.t.indexOf('root') * 3, iHipUp = lib.t.indexOf('pelvis') * 3 + 2;
    const lashS = lib.s.map((n, i) => (isLash(n) ? i * 3 : -1)).filter((i) => i >= 0);
    const iBurst = lib.s.indexOf('fx_burst_01') * 3, iBreath = lib.s.indexOf('fx_breath_01') * 3, iGround = lib.s.indexOf('fx_ground_01') * 3;
    // نوک دست و پا، و این‌که چقدر جلوتر از گره‌شون هستن (سومی: چقدر بالاتر روی محور خودِ گره، برای سلاح)
    const TIPS = [['hand_l', 0.09], ['hand_r', 0.09], ['ball_l', 0.07], ['ball_r', 0.07], ['lowerleg_l', 0.05], ['lowerleg_r', 0.05], ...(kind.tips || [])].filter(([n]) => N[n]);
    const limbs = withParents(N, TIPS.map((t) => t[0])), far = new B.Vector3();
    const look = kind.look({ B, scene, N, outer, lib, prop, shadow: opts.shadow });       // بعد از limbs: بلورهای یخ نباید جزو گره‌های بدن بیان
    const drape = kind.drape ? createDrape(B, N, kind.drape) : null;      // the cloths that hang from the belt
    const shell = opts.encase ? opts.encase(outer, meshes) : null;

    const size = { r: nr.length * 4, t: nt.length * 3, s: ns.length * 3 };
    const pose = () => ({ r: new Float32Array(size.r), t: new Float32Array(size.t), s: new Float32Array(size.s) });
    const cur = pose(), from = pose(), tgt = pose();
    // Blending by inertia: when the clip changes, the new one plays at full speed from its first frame, and the distance
    // to the old pose fades out on top of it, starting with the speed the limb had. One quintic curve per bone.
    const past = pose(), offR = new Float32Array(nr.length * 10), offT = new Float32Array(size.t * 7);
    let blendT = 0, pastDt = 1, sway = 0, swayV = 0, twist = 0, flashed = 0, wasHit = 0;
    let key = '', clip = null, blendLen = 0;
    let lastX = 0, lastFace = 0, turned = false, shift = 0, jumpDir = 0, aim = 'mid', tinted = '', skin = 0, pitch = 0;

    // Fills o[i..] with the curve from distance x0 and speed v0 to rest: [frames, A, B, C, D/2, v0, x0]
    function decay(o, i, x0, v0, len) {
      if (x0 < 0 ? v0 > 0 : v0 < 0) { const T = -5 * x0 / v0; if (T < len) len = Math.max(1, T); } else v0 = 0;
      const a = Math.abs(x0) < 1e-6 ? 0 : (-8 * v0 * len - 20 * x0) / (len * len), acc = x0 * a > 0 ? a : 0, t2 = len * len, t3 = t2 * len;
      o[i] = len; o[i + 1] = -(acc * t2 + 6 * v0 * len + 12 * x0) / (2 * t3 * t2); o[i + 2] = (3 * acc * t2 + 16 * v0 * len + 30 * x0) / (2 * t2 * t2);
      o[i + 3] = -(3 * acc * t2 + 12 * v0 * len + 20 * x0) / (2 * t3); o[i + 4] = acc / 2; o[i + 5] = v0; o[i + 6] = x0;
    }
    const rest = (o, i, t) => (t >= o[i] ? 0 : ((((o[i + 1] * t + o[i + 2]) * t + o[i + 3]) * t + o[i + 4]) * t + o[i + 5]) * t + o[i + 6]);
    function startBlend(len) {
      blendLen = len; blendT = 0;
      for (let b = 0, i = 0, o = 0; b < nr.length; b++, i += 4, o += 10) {
        // cur · tgt⁻¹ as an axis and an angle, and the angle of the frame before along the same axis
        const x = -tgt.r[i], y = -tgt.r[i + 1], z = -tgt.r[i + 2], w = tgt.r[i + 3], g = cur.r, p = past.r;
        let dx = g[i + 3] * x + g[i] * w + g[i + 1] * z - g[i + 2] * y, dy = g[i + 3] * y - g[i] * z + g[i + 1] * w + g[i + 2] * x;
        let dz = g[i + 3] * z + g[i] * y - g[i + 1] * x + g[i + 2] * w, dw = g[i + 3] * w - g[i] * x - g[i + 1] * y - g[i + 2] * z;
        if (dw < 0) { dx = -dx; dy = -dy; dz = -dz; dw = -dw; }
        const n = Math.hypot(dx, dy, dz), a0 = 2 * Math.atan2(n, dw);
        if (n < 1e-5) { offR[o] = 0; continue; }
        dx /= n; dy /= n; dz /= n;
        let qx = p[i + 3] * x + p[i] * w + p[i + 1] * z - p[i + 2] * y, qy = p[i + 3] * y - p[i] * z + p[i + 1] * w + p[i + 2] * x;
        const qz = p[i + 3] * z + p[i] * y - p[i + 1] * x + p[i + 2] * w, qw = p[i + 3] * w - p[i] * x - p[i + 1] * y - p[i + 2] * z;
        let a1 = 2 * Math.atan2(qx * dx + qy * dy + qz * dz, qw);
        if (a1 > PI) a1 -= 2 * PI; else if (a1 < -PI) a1 += 2 * PI;
        decay(offR, o, a0, clamp((a0 - a1) / pastDt, -0.35, 0.35), len);
        offR[o + 7] = dx; offR[o + 8] = dy; offR[o + 9] = dz;
      }
      for (let i = 0, o = 0; i < size.t; i++, o += 7) { const d = cur.t[i] - tgt.t[i]; if (Math.abs(d) < 1e-5) { offT[o] = 0; continue; } decay(offT, o, d, clamp((cur.t[i] - past.t[i]) / pastDt, -0.05, 0.05), len); }
    }

    function sample(k3, out, c, f, n) {
      const tr = c.bank[k3];
      const x = f / (c.st || lib.step), a = Math.min(c.n - 1, Math.floor(x)), b = Math.min(c.n - 1, a + 1), k = x - a;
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
      const scene = cin && SCENES[cin.k];
      if (scene) {
        const list = cin.mine ? scene.att : scene.def;
        if (list) return { ...clipAt(list, cin.t, (id) => CLIPS[id].len), fx: cin.mine, flip: !cin.mine && scene.blow?.prone === true && cin.t > scene.len - 12 };
      }
      // کلیپ‌های پرتاب دور کمر می‌چرخن (۹۰ سانت بالاتر از پا)؛ نزدیک زمین کمر پایین میاد تا روی هوا نخوابه
      const inAir = () => ({ ...(t < 20 ? once('rx05_launch', 3, 1.1) : loop('rx06_tumble', 5, 1, -20)), drop: 0.72 * clamp(1 - s.y, 0, 1) * clamp((t - 8) / 12, 0, 1) });
      // The clip of a grab. An older content pack, or an online host with other rules, doesn't match the new clips:
      // then the short clip from before runs, stretched to the length of that grab.
      const grabClip = (K, holder, side, len) => {
        const G = grabOf(holder), own = G?.clips?.[side] || K[side], fits = !G?.path || (len === G.len && CLIPS[own]);
        if (fits) return { id: own, f: Math.max(side === 'throwing' && K.holdFrom || 0, t), b: side === 'thrown' ? 4 : 3, flip: !!G?.path && t > G.len - 12 && !(G.stay && side === 'thrown') };
        const [id, n] = K.before[side];
        return { id, f: t * n / (len || n), b: 3 };
      };
      // The fighter's own stance, steps and guard, when his move file has them (moves.js)
      const mine = (name, id) => (kind.own && CLIPS[kind.own + name] ? kind.own + name : id);
      const lying = () => (s.pn === 2 && CLIPS.ro_prey ? { id: 'ro_prey', f: CLIPS.ro_prey.len, b: 0 } : s.pn ? loop(opp?.ch === 'shadow' && CLIPS.sh33_prone_hold ? 'sh33_prone_hold' : 'rx21_prone_hold', 0) : loop('rx08_knockdown_hold', 7));
      // بلند شدن. pitch: چرخش کل بدن دور کمر به درجه (۹۰ = طاق‌باز، سر عقب؛ منفی = دمر) · rise: بالا رفتن
      // Everyone lies with the head behind him. Face down is the forward pitch seen from the other side, so he also turns
      // round (yaw) while he rises. The body lies from the first frame: `lieDown` takes the turn out of the old pose.
      const getUp = () => {
        const sg = s.pn ? -1 : 1, u = (a, b) => clamp((t - a) / (b - a), 0, 1), e = (a, b) => smooth(u(a, b)), yaw = s.pn ? PI * (1 - e(8, 21)) : 0, push = s.pn ? Math.sin(PI * u(1, 13)) : 0;      // face down he first pushes himself off the floor
        if (s.ch === 'frost') {
          // کیپ‌آپ: روی شونه‌ها عقب می‌ره، پاها رو جمع می‌کنه و با یه جهش رو به جلو روی پا میاد
          const p = t < 8 ? 90 + 25 * e(3, 8) : 115 * (1 - e(8, 17));
          return { id: 'mv05_jump', f: t < 8 ? 30 : t < 17 ? 30 + 16 * u(8, 17) : 46 + 18 * u(17, GETUP), b: 4, yaw, pitch: sg * p, rise: 0.5 * Math.sin(PI * u(8, 19)) + 0.36 * push };
        }
        if (s.ch === 'shadow') {
          // انرژی سیاه صاف و خوابیده بلندش می‌کنه، تو هوا راست می‌شه و آروم فرود میاد
          const rise = t < 15 ? 0.95 * e(3, 15) : 0.95 * (1 - e(15, GETUP));
          return { id: kind.idle, f: t, b: 4, yaw, pitch: sg * 90 * (1 - e(13, 25)), rise };
        }
        // آتشبان: پشتک از روی زمین؛ به عقب می‌غلته، یه دور کامل می‌چرخه و روی پا میاد (دمر: با یه جهش از روی دست‌ها)
        if (s.pn) return { id: 'mv05_jump', f: 30 + 34 * u(6, GETUP), b: 4, yaw, pitch: -90 * (1 - e(6, 18)), rise: 0.4 * Math.sin(PI * u(6, 20)) + 0.28 * push };
        return { id: 'mv05_jump', f: t < 19 ? 30 : 46 + 18 * u(19, GETUP), b: 4, pitch: 90 + 270 * e(4, 20), rise: 0.55 * Math.sin(PI * u(5, 21)) };
      };
      switch (s.st) {
        case 'intro': return t < 60 ? { id: kind.intro, f: t, b: 0, fx: true } : loop(kind.idle, 10, 1, -60);
        case 'walkF': return kind.own ? loop(mine('walkF'), 7) : loop('mv02_walk_fwd', 7, 1.25);
        case 'walkB': return kind.own ? loop(mine('walkB'), 7) : loop('mv03_walk_back', 7, 1.25);
        case 'crouch': return t < 8 ? once(mine('crouchIn', 'mv04_crouch_down'), 4, 1.5) : loop(mine('crouch', 'mv04_crouch_hold'), 4);
        case 'block': return t < 5 ? once(mine('guardIn', 'df01_guard_in'), 3, kind.own ? 1.6 : 1.2) : loop(mine('guard', 'df01_guard'), 3);
        case 'cblock': return loop(mine('cguard', 'df02_crouch_guard'), 5);
        case 'bstun': return once(mine('gjolt', 'rx09_block_stand'), 2);
        case 'cbstun': return once(mine('cgjolt', 'rx10_block_crouch'), 2);
        case 'dashF': return kind.own ? once(mine('dashF'), 2, 22 / 16) : once('mv08_dash_fwd', 2, 28 / 16);
        case 'dashB': return kind.own ? once(mine('dashB'), 2, 22 / 18) : once('mv09_dash_back', 2, 28 / 18);
        case 'prejump': return { id: mine('jump', 'mv05_jump'), f: t * 1.25, b: 2 };
        case 'jump': return { id: kind.flips && jumpDir > 0 ? mine('flipF', 'mv06_jump_fwd') : kind.flips && jumpDir < 0 ? mine('flipB', 'mv07_jump_back') : mine('jump', 'mv05_jump'), f: warp([[0, 5], [kind.airTime, 50]], t), b: 3 };
        case 'land': return { id: mine('jump', 'mv05_jump'), f: Math.min(64, 49 + t), b: 4 };
        case 'hit': {
          if (s.dz && t > 24) return loop('rx15_stagger', 7, 1, 22);      // pulled in and dizzy: he sinks forward and sways
          const m = opp && opp.st === 'atk' ? moveData(opp.ch, opp.mv) : null;
          const heavy = m && m.heavy;
          return once(m && m.h === 'low' ? 'rx03_hit_low' : m && m.h === 'over' ? 'rx04_hit_overhead' : s.hh && !heavy ? 'rx01_hit_light' : 'rx02_hit_heavy', 2);
        }
        case 'cin': return loop('rx15_stagger', 4);
        case 'portal': return t < 12 ? once('rx05_launch', 2) : CLIPS.sd_skyPrey ? { id: 'sd_skyPrey', f: Math.min(t, 40), b: t < 14 ? 0 : 2 } : loop('rx06_tumble', 2, 1.5, -18);
        case 'fly': return inAir();
        case 'thrown': return grabClip(KINDS[opp && opp.ch] || kind, opp, 'thrown', s.gl);
        case 'ko': return s.y > 0.02 ? inAir() : lying();
        case 'down': return lying();
        // Each fighter rises his own way; all take GETUP frames, the same as the simulation (no weak spot)
        case 'getup': return getUp();
        case 'throwing': return grabClip(kind, s, 'throwing', s.gl);
        case 'recoil': return once('fr42_slide_recoil', 2);
        case 'win': return loop(kind.win, 12);
        case 'atk': {
          const go = ATK[s.mv]?.run;      // [from, to, rate]: in these frames he really runs, on his own clip `run`; the blow comes after it
          if (go && kind.own && s.t >= go[0] && s.t < go[1]) return loop(kind.own + 'run', 3, go[2] || 1, -go[0] * (go[2] || 1));
          const a = ATK[s.mv] || ATK[s.mv.replace(/EX$/, '')] || ATK.jab, m = moveData(s.ch, s.mv), c = CLIPS[a.clip], end = m.s + m.a;
          const map = a.map ? a.map(m, c, s, opp) : [[0, 0], [m.s, c.ev.hit_on], [end, c.ev.hit_off], [end + (m.r || 20), c.len]];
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
      if (s.pn === 2 && s.st === 'getup') c.yaw = 0;      // he lies with the head towards the rival and gets up as he lies: no half turn
      if (s.st === 'hit' && !cin) { if (s.t <= 1 || !hitClip || s.dz && c.id === 'rx15_stagger') hitClip = c.id; c.id = hitClip; c.f = Math.min(c.f, CLIPS[c.id].len); } else hitClip = '';
      return c;
    }

    // The whole body turned round the hips: pitch in the plane of the fight, then yaw
    function layBody(pitch, yaw) {
      const sn = Math.sin(pitch), H = 0.95;
      turn.rotation.z = pitch; turn.rotation.y = yaw;
      turn.position.set(H * sn * Math.cos(yaw), H * (1 - Math.cos(pitch)) - (H - 0.17) * Math.abs(sn), -H * sn * Math.sin(yaw));
    }
    // Lying clips lie by themselves, rising is done by `layBody`. This writes the lying pose as a pose inside the leaning body, so
    // the change can't be seen and the blend has only a small way to go.
    function lieDown(pitch, yaw) {
      const hip = N.pelvis, was = hip.computeWorldMatrix(true).clone(), up = hip.parent.computeWorldMatrix(true).multiply(B.Matrix.Invert(turn.computeWorldMatrix(true)));
      layBody(pitch, yaw);
      const q = new B.Quaternion(), v = new B.Vector3();
      was.multiply(B.Matrix.Invert(up.multiply(turn.computeWorldMatrix(true)))).decompose(undefined, q, v);
      for (const p of [cur, past]) { q.toArray(p.r, jHip); v.toArray(p.t, iHip); }
    }
    function applyPose() {
      for (let i = 0, j = 0; i < nr.length; i++, j += 4) nr[i].rotationQuaternion.set(cur.r[j], cur.r[j + 1], cur.r[j + 2], cur.r[j + 3]);
      for (let i = 0, j = 0; i < nt.length; i++, j += 3) nt[i].position.set(cur.t[j], cur.t[j + 1], cur.t[j + 2]);
      for (let i = 0, j = 0; i < ns.length; i++, j += 3) ns[i].scaling.set(cur.s[j], cur.s[j + 1], cur.s[j + 2]);
    }

    // رنگ پوشش: یخ‌زده ، حرکت قدرتی. موقع ضربه خوردن رنگی روی بدن نمیاد: لباس سیاهش هم‌رنگ کف میدان می‌شد و انگار
    // تکه‌هایی از بدنش غیب می‌شدن
    const OVERLAY = { ice: new B.Color3(0.15, 0.35, 0.55), ex: new B.Color3(0.28, 0.02, 0.01) };
    const off = (i) => { for (let j = 0; j < 3; j++) tgt.s[i + j] = 0.001; };

    const self = {
      outer, meshes, N, extra: look.meshes || [], light: new Map(light),
      clip: () => (clip ? `${clip.id}@${clip.f.toFixed(1)}` : ''),
      update(s, now, dtFrames, opp, cin, index, pr) {
        const iced = !!cin && cin.a !== index && within(SCENES[cin.k]?.ice, cin.t);
        const hidden = !!s.hd, frozen = s.st === 'frozen' || iced;
        if (skin !== (s.sk | 0)) { skin = s.sk | 0; tinted = ''; for (const o of outfits) o.m.material = skin ? o.b : o.a; }
        if (outer.isEnabled() === hidden) outer.setEnabled(!hidden);
        const dist = opp ? (opp.x - s.x) * s.f : 9;
        if (s.st === 'jump' && s.t <= 3) jumpDir = Math.abs(s.x - lastX) < 0.012 ? 0 : Math.sign((s.x - lastX) * s.f);
        lastX = s.x;
        if (s.st === 'atk' && s.t <= 1) aim = dist < 1.05 ? 'near' : dist < 1.75 ? 'mid' : 'far';
        if (!frozen) {
          let fresh = 0;
          const c = pick(s, opp, cin ? { mine: cin.a === index, t: cin.t, k: cin.k } : null), C = CLIPS[c.id];
          const k = c.id + '|' + (c.atk ? s.mv : s.st === 'hit' ? 'hit' : '');
          // کلیپ تازه (یا همون کلیپ از اول): از ژست فعلی آمیخته می‌شه
          if (k !== key || (clip && !C.loop && c.f < clip.f - 4)) {
            // بعد از برگشتن کامل بدن، جهت مبارز هم عوض شده: آمیختن یه چرخش اضافه می‌سازه
            fresh = key && c.b && !(turned && s.f !== lastFace) ? (c.atk ? Math.min(Math.max(4, c.m.s - 1), 7) : c.b * 1.9 + 1) : -1;
            key = k;
          }
          turned = c.id === 'rx20_grabbed' && c.f > 46 || !!c.flip;
          lastFace = s.f; clip = c;
          sample('r', tgt.r, C, c.f, size.r); sample('t', tgt.t, C, c.f, size.t); sample('s', tgt.s, C, c.f, size.s);
          tgt.t[iRoot] = 0; tgt.t[iRoot + 2] = 0;
          if (!c.lift) { tgt.t[iRoot + 1] = 0; off(iBurst); }
          if (c.drop) tgt.t[iHipUp] -= c.drop;
          if (!c.fx) { off(iBreath); off(iGround); }
          if (!(c.atk && c.atk.chain)) for (const i of lashS) tgt.s[i] = tgt.s[i + 1] = tgt.s[i + 2] = 0.001;
          if (fresh > 0 && s.st === 'getup' && c.pitch !== undefined) lieDown(c.pitch * PI / 180, c.yaw || 0);
          if (fresh) { from.s.set(cur.s); if (fresh > 0) startBlend(fresh); else blendLen = 0; }
          past.r.set(cur.r); past.t.set(cur.t); pastDt = dtFrames;
          blendT += dtFrames;
          const on = blendT < blendLen, e = on ? smooth(blendT / blendLen) : 1, b = tgt.r;
          for (let i = 0, o = 0; i < size.r; i += 4, o += 10) {
            let x = b[i], y = b[i + 1], z = b[i + 2], w = b[i + 3];
            const half = on ? rest(offR, o, blendT) / 2 : 0;
            if (half) {
              const n = Math.sin(half), g = Math.cos(half), p = offR[o + 7] * n, q = offR[o + 8] * n, r = offR[o + 9] * n;
              const X = g * x + p * w + q * z - r * y, Y = g * y - p * z + q * w + r * x, Z = g * z + p * y - q * x + r * w;
              w = g * w - p * x - q * y - r * z; x = X; y = Y; z = Z;
            }
            const l = 1 / (Math.hypot(x, y, z, w) || 1);
            cur.r[i] = x * l; cur.r[i + 1] = y * l; cur.r[i + 2] = z * l; cur.r[i + 3] = w * l;
          }
          for (let i = 0, o = 0; i < size.t; i++, o += 7) cur.t[i] = on ? tgt.t[i] + rest(offT, o, blendT) : tgt.t[i];
          for (let i = 0; i < size.s; i++) cur.s[i] = e < 1 ? lerp(from.s[i], tgt.s[i], e) : tgt.s[i];
          applyPose();
          // Secondary motion layered over the fighter-specific captured strikes.
          if (c.atk && !kind.own && s.ch !== 'ember' && !kind.pose) {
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
          const [g0, g1] = [36, 56];      // the frames of the clip rx20_grabbed in which he is turned round
          turn.rotation.y = c.turn ? PI : s.st === 'thrown' && c.id === 'rx20_grabbed' && s.t > g0 && s.t < g1 ? PI * Math.abs(smooth((s.t - g0) / (g1 - g0)) - (s.t < (g0 + g1) / 2 ? 0 : 1)) : 0;
          // ضربه‌ای که از فاصله‌ی دو نفر بلندتره: بدن کمی عقب‌تر نشون داده می‌شه تا از حریف رد نشه
          let want = 0;
          const strike = c.atk && c.m.reach && !c.m.throw && s.mv !== 'pillar' && dist > 0 && dist < 2.2;
          if (strike && !c.m.air && !c.m.cast && !c.m.still) {      // still: what strikes is not his body (Zahhak's serpents), so he stays where he stands
            const reach = c.atk.reach || C.reach || 1, over = clamp(reach * BIG * (C.sword ? 0.72 : 1) - (dist - 0.16), kind.own ? -0.36 : -0.22, 0.55);
            want = -over * clamp(s.t / c.m.s, 0, 1) * clamp((c.m.s + c.m.a + (c.m.r || 12) - s.t) / 8, 0, 1);
          } else if (kind.own && !c.atk && dist > 0 && !s.y && ['idle', 'walkF', 'walkB', 'crouch', 'block', 'cblock'].includes(s.st)) {
            // Chest to chest the long guards would cross: both stand a hand's width further back than the rules say
            want = -0.13 * clamp((1.15 - dist) / 0.3, 0, 1);
          }
          shift = s.st === 'thrown' || s.st === 'throwing' || cin ? 0 : lerp(shift, want, 1 - Math.pow(0.55, dtFrames));
          // و در هر فریم، دست و پای واقعی اندازه گرفته می‌شه: هیچ‌کدوم نباید وارد بدن حریف بشه
          if (strike && !c.turn && opp.st !== 'down' && opp.st !== 'ko' && Math.abs(opp.y - s.y) < 1.2) {
            outer.position.set(s.x, s.y, 0); outer.scaling.set(s.f * BIG, BIG, BIG);
            for (const n of limbs) n.computeWorldMatrix(true);
            let tip = 0;
            for (const [n, e, up] of TIPS) {
              if (up) B.Vector3.TransformCoordinatesToRef(far.set(0, up, 0), N[n].getWorldMatrix(), far); else far.copyFrom(N[n].getAbsolutePosition());
              tip = Math.max(tip, (far.x - s.x) * s.f + e * BIG);
            }
            shift = Math.min(shift, Math.max(-0.75, dist - 0.13 - tip));
          }
        }
        // Offset the shoulders in depth through the close turn, not the feet in X.
        const hold = s.st === 'throwing' || s.st === 'thrown';
        const held = hold && grabOf(s.st === 'throwing' ? s : opp);
        const depth = held && !(held.path && s.gl === held.len) ? Math.sin(PI * clamp(s.t / (s.gl || (held.path ? 66 : held.len)), 0, 1)) * (s.st === 'throwing' ? -.105 : .105) : 0;
        // The grab turns both bodies half a circle (sim: x, z, tw); the small depth offset turns with them
        const tw = s.tw || 0;
        // Held by one point (`grip`): a body larger than the others has it at the same place
        const grip = s.st === 'thrown' && BIG !== 1 && held?.grip ? gripAt(held, s.t) : null;
        outer.position.set(s.x + shift * s.f + depth * Math.sin(tw) - (grip ? grip[0] * (BIG - 1) * s.f : 0), s.y + (s.st === 'getup' && clip?.rise * BIG || 0) - (grip ? grip[1] * (BIG - 1) : 0), (s.z || 0) + depth * Math.cos(tw));
        outer.rotation.y = tw;
        // چرخش بدن دور کمر (بلند شدن)؛ بعدش نرم به صفر برمی‌گرده
        pitch = clip?.pitch !== undefined && s.st === 'getup' ? clip.pitch * PI / 180 : lerp(Math.atan2(Math.sin(pitch), Math.cos(pitch)), 0, 1 - Math.pow(0.6, dtFrames));      // who rolled all the way round (360°) stands: without this he would turn back once more
        if (pitch) {
          layBody(pitch, s.st === 'getup' && clip?.yaw || 0);
          if (Math.abs(pitch) < 0.002) { pitch = 0; turn.position.set(0, 0, 0); }
        }
        const tall = s.big || BIG;      // a double can be as large as the one it holds (frost.js)
        outer.scaling.set(s.f * tall, tall, tall);
        // Weight: a blow knocks the whole body back like a spring, a dash leans into its direction
        if (s.fl > flashed && (s.st === 'hit' || s.st === 'cin' || s.st === 'bstun')) { const big = opp && opp.st === 'atk' && moveData(opp.ch, opp.mv)?.heavy ? 1.7 : 1; swayV += (s.hh === false ? -0.022 : 0.03) * big; wasHit = (Math.random() < 0.5 ? -1 : 1) * 0.16 * big; }
        flashed = s.fl;
        const lean = s.y > 0.02 ? 0 : s.st === 'dashF' ? -0.17 * smooth(s.t / 4) * smooth((16 - s.t) / 8) : s.st === 'dashB' ? 0.13 * smooth(s.t / 4) * smooth((18 - s.t) / 9) : s.st === 'walkF' ? -0.035 : 0;
        for (let k = dtFrames; k > 0; k -= 1) { const h = Math.min(1, k); swayV += (lean - sway) * 0.09 * h; swayV *= Math.pow(0.74, h); sway += swayV * h; twist += (wasHit - twist) * 0.45 * h; wasHit *= Math.pow(0.8, h); }
        if (!pitch && Math.abs(sway) > 0.0005) turn.rotation.z = clamp(sway, -0.3, 0.3);
        else if (!pitch) turn.rotation.z = 0;
        if (Math.abs(twist) > 0.001) turn.rotation.y += twist;

        // Hit flash and edge light. A ghost wears the very materials of its owner, so the flash and the depth pass are his to reset: he is drawn first.
        // The depth pass is for a ghost that fades: without it one looks through the cloth at the arms and legs inside
        const glow = s.fl > 0 ? 0.2 * s.fl / 6 : 0, fades = s.ghost <= 0.98;
        if (!s.ghost) for (const o of outfits) { edges.get(o.m.material)?.flash(glow); if (kind.double) o.m.material.needDepthPrePass = false; }
        else if (fades) for (const o of outfits) o.m.material.needDepthPrePass = true;

        const tint = frozen ? 'ice' : s.ex ? 'ex' : '';
        if (tint !== tinted) {
          tinted = tint;
          for (const m of both) { m.renderOverlay = !!OVERLAY[tint]; if (OVERLAY[tint]) m.overlayColor = OVERLAY[tint]; m.overlayAlpha = 0.14; }
          for (const m of [...both, ...self.extra]) m.visibility = 1;
          for (const o of outfits) o.m.material = skin ? o.b : o.a;
        }
        if (s.ghost) for (const m of [...both, ...self.extra]) m.visibility = fades ? s.ghost : 1;      // 1 = whole; on its way to 0 it comes apart
        if (shell && s.ice) shell.statue(s.ice.grown, s.ice.crack);
        else if (shell) shell.set(frozen && !hidden, iced ? (cin.t - SCENES[cin.k].ice[0]) / 60 : s.t / 60, iced ? 9 : (s.fr || 0) / 60);
        drape?.update(dtFrames / 60, frozen);
        look.update({ s, opp, rival: self.rival?.N, dist, hidden, frozen, dtFrames, now, clip, index, pr, cin });
      },
      // برگشت به انبار برای مسابقه‌ی بعد (ساختن دوباره کنده)
      release() {
        outer.setEnabled(false);
        key = ''; blendLen = 0; tinted = ''; shift = 0; pitch = 0; sway = swayV = twist = wasHit = flashed = 0;
        outer.rotation.y = 0;
        turn.rotation.z = 0; turn.position.set(0, 0, 0);
        for (const m of both) { m.renderOverlay = false; m.overlayAlpha = 0.14; }
        for (const m of [...both, ...self.extra]) m.visibility = 1;
        if (shell) { shell.set(false); shell.statue(0); }
        look.release();
        drape?.reset();
        self.rival = null;
        free.push(self);
      },
    };
    return self;
  }

  return {
    ready,
    loaded: () => !!container,
    // The next match has other fighters: give all the memory back. What is shared by the scene (glow pictures, ice) stays.
    dispose() {
      closed = true;
      free.length = 0;
      for (const [k, list] of made) for (const x of list) if (k === 'particleSystems') x.dispose(false); else if (k === 'skeletons') x.dispose(); else x.dispose(true, false);
      made.length = 0;
      for (const m of dyed.values()) m.dispose(false, true);        // the copies hold copies of the textures
      dye?.dispose(); prop?.dispose();
      container?.dispose();
      container = null;
    },
    get() { const a = free.pop() || build(); a.outer.setEnabled(true); return a; },
  };
}
