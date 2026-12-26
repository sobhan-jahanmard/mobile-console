// نبرد عناصر — نمای سه‌بعدی با Babylon.js. روی گوشی میزبان رندر می‌شه و به TV استریم می‌شه.
// مبارزها: rig.js (بدن) با azar.js و frost.js و shadow.js. اگه فایل‌هاشون بار نشه، همه از قطعه‌های ساده ساخته می‌شن
// (scripts/blender/build_fighters.py → models/fighters.json) روی یه اسکلت ساده با انیمیشن کدی. منطق بازی در sim.js ـه.

import { frameCodeRects } from '/shared/rtc.js';
import { CHARS, PROJ, moveData } from './sim.js';
import { grabOf } from './grabs.js';
// صدای بازی هم از همین ماژول در دسترس میزبانه (host.js فقط view.js رو import می‌کنه)
export { createAudio } from './audio.js';
import { buildArena, ARENAS } from './arena.js';
import { createBillboard, SPOTS } from './billboard.js';
import { HOLDERS, pickHolders } from './holders.js';
import { createFire, radialTexture } from './fire.js';
import { createIce } from './ice.js';
import { createElements } from './elements.js';
import { clipLibrary, createFighters } from './rig.js';
import { TINT, createContacts, createGrabFx, createImpacts, createSceneFx, grabCamera, createTrails, levelCamera, sceneCamera, sceneLight, sceneName } from './cinema.js';
import { azarKind, loadAzar } from './azar.js';
import { kavehKind, loadKaveh } from './kaveh.js';
import { loadZahhak, zahhakKind } from './zahhak.js';
import { createRedlight, BLUE, GOLD, INK, MOON } from './redlight.js';
import { GOLDEN, loadRostam, rostamKind } from './rostam.js';
import { createEarth } from './earth.js';
import { loadSohrab, sohrabKind } from './sohrab.js';
import { createWind } from './wind.js';
import { arashKind, loadArash } from './arash.js';
import { hashashinKind, loadHashashin, smokeBall } from './hashashin.js';
import { frostKind, iceDoubles, loadFrost } from './frost.js';
import { doubles, loadShadow, shadowKind } from './shadow.js';
import { loadMoves } from './moves.js';

let loading = null;
let loadedArena = '';
let MODELS = null;
// Fighter → its files. A match loads the bodies of its own two fighters only: one body with its pictures is about 80 MB on
// the GPU, and a phone that runs out of memory throws the whole page away. Ember and Frost also hold clips and pictures
// that every match uses, so those parts are always here.
let BODIES = null;
const LOADERS = { ember: loadAzar, frost: loadFrost, shadow: loadShadow, kaveh: loadKaveh, zahhak: loadZahhak, rostam: loadRostam, sohrab: loadSohrab, arash: loadArash, hashashin: loadHashashin };
const PARTS = new Set(['ember', 'frost', 'shadow', 'kaveh', 'zahhak', 'rostam', 'sohrab', 'arash', 'hashashin']);       // loaders that split clips and body
const OWN_MOVES = new Set(['ember', 'frost', 'shadow', 'kaveh', 'zahhak', 'rostam', 'sohrab', 'arash', 'hashashin']);   // fighters with a move file of their own (moves.js)
const MAKE_KIND = { ember: (fire, ice, data, red, earth, wind, blue, gold) => azarKind(fire, red, gold), frost: (fire, ice) => frostKind(ice), shadow: (fire, ice, data, red, earth, wind, blue, gold, moon, grave) => shadowKind(fire, grave), kaveh: (fire, ice, data, red, earth) => kavehKind(fire, earth), zahhak: (fire, ice, data, red) => zahhakKind(fire, red), rostam: (fire, ice, data, red, earth, wind, blue, gold) => rostamKind(earth, fire, gold), sohrab: (fire, ice, data, red, earth, wind, blue, gold) => sohrabKind(wind, earth, fire, blue, gold), arash: (fire, ice, data, red, earth, wind, blue, gold) => arashKind(gold, earth, fire), hashashin: (fire, ice, data, red, earth, wind, blue, gold, moon) => hashashinKind(moon, earth, fire) };
async function loadBodies(ids) {
  for (const id in BODIES) if (!ids.includes(id)) { delete BODIES[id].glb; delete BODIES[id].cloth; if (!PARTS.has(id)) delete BODIES[id]; }
  await Promise.all(ids.map(async (id) => {
    if (BODIES[id]?.glb) return;
    const parts = PARTS.has(id) ? [BODIES[id]?.anim ? null : LOADERS[id]('clips'), LOADERS[id]('body')] : [LOADERS[id]()];
    const [moves, ...got] = await Promise.all([OWN_MOVES.has(id) ? BODIES[id]?.moves || loadMoves(id) : null, ...parts]);
    BODIES[id] = Object.assign(BODIES[id] || {}, ...got, moves && { moves });
  }));
}
let place = null;              // the arena of this match: { id, meta, glb }
function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src));
    document.head.appendChild(s);
  });
}
const file = async (path) => { const r = await fetch(path); if (!r.ok) throw new Error(path + ' ' + r.status); return r; };
/** fighters: the two of this match, as ['ember', 'frost']. Without it every fighter is loaded (the review scripts) */
export async function preload({ arena, fighters } = {}) {
  if (loadedArena !== arena) {
    loading = null;
    loadedArena = arena;
  }
  if (!loading) loading = (async () => {
    const [models, ember, frost] = await Promise.all([
      file('/games/duel/assets/models/fighters.json').then(r => r.json()),
      loadAzar('clips'), loadFrost('clips'),
    ]);
    if (!window.BABYLON) await loadScript('/vendor/babylon.js');
    if (!window.BABYLON.GUI) await loadScript('/vendor/babylon.gui.js');
    if (!window.BABYLON.SceneLoader.IsPluginForExtensionAvailable('.glb')) await loadScript('/vendor/babylon.gltf2.js');
    if (!window.BABYLON.SceneLoader.IsPluginForExtensionAvailable('.glb')) throw new Error('GLB loader missing');
    const dir = ARENAS[arena]?.dir;
    const ground = dir ? {
      id: arena,
      meta: await (await file(dir + 'arena.json')).json(),
      glb: await (await file(dir + 'arena.glb')).arrayBuffer(),
    } : null;
    MODELS = models;
    BODIES = { ember, frost };
    place = ground;
  })();
  const pending = loading;
  await pending.catch(error => { if (loading === pending) loading = null; throw error; });
  await loadBodies(fighters?.length ? [...new Set(fighters)] : Object.keys(LOADERS));
}

const PI = Math.PI;
const L_THIGH = 0.42, L_SHIN = 0.42, HIP_Y = 0.95, ANKLE_Y = 0.08;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// ---------------- شخصیت‌ها: رنگ‌ها ----------------
const LOOK = {
  frost: {
    suit: '#0e1626', armor: '#7d98b4', armor2: '#27496f', trim: '#b9cce0', glow: '#86ecff', ice: '#aeeeff', cloth: '#21508f',
    rim: '#5fd8ff', spec: { armor: 0.9, trim: 1, ice: 1 }, emis: { glow: 1, ice: 0.42 },
    aura: ['#d8f8ff', '#5fc8ff'],
    second: { cloth: '#54237e', armor2: '#58357f' },     // لباس دوم: فقط روپوش عوض می‌شه
  },
  ember: {
    suit: '#140c0b', armor: '#2c2524', armor2: '#7d1c11', trim: '#cf8f3e', glow: '#ff7a1a', ice: '#ff9a3a', cloth: '#8f1b10',
    rim: '#ff6a20', spec: { armor: 0.55, trim: 0.9, ice: 0.6 }, emis: { glow: 1, ice: 0.6 },
    aura: ['#fff0a0', '#ff5010'],
  },
  shadow: {
    suit: '#08080a', armor: '#1b1c20', armor2: '#111216', trim: '#4a4c55', glow: '#c9ccd4', ice: '#3a3b40', cloth: '#0d0d10',
    rim: '#85888f', spec: { armor: 0.7, trim: 0.8, ice: 0.6 }, emis: { glow: 1, ice: 0.3 },
    aura: ['#26272b', '#0c0c0e'],
    second: { cloth: '#34353b', armor2: '#2a2b30' },
  },
};
LOOK.zahhak = { ...LOOK.ember, cloth: '#1c1412', trim: '#b98240', rim: '#ff4a4a' };
LOOK.rostam = { ...LOOK.ember, cloth: '#1d2f5c', trim: '#c79a4a', rim: '#4f7fe0' };
LOOK.sohrab = { ...LOOK.ember, cloth: '#173a86', trim: '#d8a75c', rim: '#35d0c0' };
LOOK.hashashin = { ...LOOK.ember, cloth: '#d9ceb4', trim: '#b9a273', rim: '#ece2c6' };
LOOK.arash = { ...LOOK.ember, cloth: '#2f4a22', trim: '#d2a552', rim: '#8fd45a' };
LOOK.kaveh = { ...LOOK.ember, cloth: '#6b1712', trim: '#b98240', rim: '#ff8a4a' };
const PART_NODE = {
  torso: 'chest', waist: 'spine', pelvis: 'hips', neck: 'neck', head: 'head',
  lsh: 'lsh', rsh: 'rsh', lel: 'lel', rel: 'rel', lhip: 'lhip', rhip: 'rhip',
  lknee: 'lknee', rknee: 'rknee', lankle: 'lankle', rankle: 'rankle',
};

// ---------------- ژست‌ها ----------------
// زاویه‌ها به رادیان. X منفی = تاب دادن اندام به جلو؛ زانو مثبت = خم؛ آرنج منفی = خم.
// Z مثبت روی بازو = به سمت +X (برای دست چپ یعنی به داخل). برای پاها lfz/rfz → IK.
const STANCE = {
  hy: -0.08, hz: 0, hRx: 0.05, hRy: 0.55, spRx: 0.08, spRy: 0.15, hdRx: -0.05, hdRy: -0.65,
  lsX: -1.05, lsY: -0.35, lsZ: -0.1, leX: -1.75,
  rsX: -0.8, rsY: -0.3, rsZ: 0.3, reX: -2.1,
  lfz: 0.3, lfx: -0.06, rfz: -0.28, rfx: 0.08,
};
const P = (o) => Object.assign({}, STANCE, o);
const AIR = { hy: 0, lfz: undefined, rfz: undefined };

const POSES = {
  stance: STANCE,
  crouch: P({ hy: -0.4, hRx: 0.25, spRx: 0.3, hdRx: -0.3, lfz: 0.35, rfz: -0.25, lsX: -1.2, rsX: -1.0 }),
  block: P({ hRy: 0.25, spRy: 0.05, hdRx: 0.25, hdRy: -0.3, lsX: -1.45, lsY: 0, lsZ: 0.45, leX: -2.35, rsX: -1.4, rsY: 0, rsZ: -0.35, reX: -2.35 }),
  cblock: P({ hy: -0.4, hRx: 0.3, hRy: 0.25, spRx: 0.35, hdRx: 0.1, hdRy: -0.3, lfz: 0.35, rfz: -0.25,
    lsX: -1.5, lsY: 0, lsZ: 0.45, leX: -2.35, rsX: -1.45, rsY: 0, rsZ: -0.35, reX: -2.35 }),
  // مشت عقب (دست راست) صاف، با چرخش کامل بالاتنه
  cross: P({ hRy: 0.05, spRy: -0.75, spRx: 0.18, hdRy: 0.15, rsX: -1.55, rsY: 0, rsZ: -0.12, reX: -0.05,
    lsX: -1.15, lsY: -0.2, lsZ: 0.35, leX: -2.25, lfz: 0.42, rfz: -0.36, hz: 0.1 }),
  // هوک: دست راست خم و از کنار
  hook: P({ hRy: -0.1, spRy: -0.95, spRx: 0.12, hdRy: 0.25, rsX: -1.35, rsY: 0.1, rsZ: -0.95, reX: -1.45,
    lsX: -1.2, lsZ: 0.35, leX: -2.2, lfz: 0.42, rfz: -0.38, hz: 0.06 }),
  // لگد چرخشی بلند
  round: P({ hRy: 1.15, spRy: -0.5, spRx: -0.42, hdRy: -0.7, hdRx: 0.25, hy: 0, lfz: 0.04, lfx: 0,
    rfz: undefined, rhX: -1.9, rhZ: 0.3, rkX: 0.08, lsX: -0.6, lsZ: -0.6, leX: -1.5, rsX: 0.35, rsZ: 0.7, reX: -0.5 }),
  // پاشنه‌ی چرخان (آخر رشته‌ی ۲،۱،۴)
  spin: P({ hRy: 1.2, spRy: -0.45, spRx: -0.55, hdRy: -0.8, hdRx: 0.3, hy: 0.02, lfz: 0.02, lfx: 0,
    rfz: undefined, rhX: -2.15, rhZ: 0.35, rkX: 0.02, lsX: -0.3, lsZ: -0.9, leX: -0.9, rsX: 0.5, rsZ: 0.9, reX: -0.4 }),
  // مشت نشسته
  cjab: P({ hy: -0.4, hRx: 0.25, spRx: 0.3, hdRx: -0.3, lfz: 0.35, rfz: -0.25, hRy: 0.3, spRy: -0.2,
    lsX: -1.45, lsY: 0.05, lsZ: 0.05, leX: -0.1, rsX: -1.0, reX: -2.2 }),
  // لگد پایین از حالت نشسته
  lowkick: P({ hy: -0.42, hRx: 0.3, hRy: 0.85, spRx: 0.4, spRy: -0.3, hdRx: -0.35, hdRy: -0.5, lfz: 0.18, lfx: -0.1,
    rfz: undefined, rhX: -1.25, rhZ: 0.25, rkX: 0.1, lsX: -1.1, lsZ: 0.2, leX: -1.9, rsX: -0.8, rsZ: 0.5, reX: -1.6 }),
  // لگد پیش‌رونده
  lunge: P({ hRy: 1.0, spRy: -0.45, spRx: -0.15, hdRy: -0.55, hdRx: 0.1, hy: -0.04, hz: 0.18, lfz: 0.1, lfx: 0,
    rfz: undefined, rhX: -1.55, rhZ: 0.2, rkX: 0.05, lsX: -1.0, lsZ: -0.3, leX: -1.7, rsX: 0.2, rsZ: 0.6, reX: -0.7 }),
  jab: P({ hRy: 0.3, spRy: -0.2, hdRy: -0.15, lsX: -1.55, lsY: 0.05, lsZ: 0.05, leX: -0.05, rsX: -1.0, reX: -2.2, spRx: 0.15, hz: 0.05 }),
  kick: P({ hRy: 1.1, spRy: -0.5, spRx: -0.35, hdRy: -0.6, hdRx: 0.2, hy: -0.02, lfz: 0.05, lfx: 0,
    rfz: undefined, rhX: -1.65, rhZ: 0.25, rkX: 0.1, lsX: -0.8, lsZ: -0.5, leX: -1.6, rsX: 0.3, rsZ: 0.6, reX: -0.6 }),
  upper: P({ hy: 0.05, hRy: 0.15, spRy: -0.15, spRx: -0.25, hdRx: 0.3, hdRy: -0.2, rsX: -2.9, rsY: 0.2, rsZ: -0.1, reX: -0.5,
    lsX: -0.6, leX: -1.8, lfz: 0.15, rfz: -0.15 }),
  sweep: P({ hy: -0.55, hRx: 0.4, hRy: 0.9, spRx: 0.45, spRy: -0.3, hdRx: -0.4, hdRy: -0.5, lfz: 0.15, lfx: -0.15,
    rfz: undefined, rhX: -1.45, rhZ: 0.35, rkX: 0.05, lsX: 0.2, lsZ: -0.9, leX: -0.4, rsX: -0.7, rsZ: 0.8, reX: -0.6 }),
  cast: P({ hRy: 0.15, spRy: -0.1, spRx: 0.1, hdRy: -0.1, lsX: -1.5, lsY: 0.25, lsZ: 0.1, leX: -0.15, rsX: -1.5, rsY: -0.2, rsZ: -0.1, reX: -0.15, lfz: 0.38, rfz: -0.38 }),
  castWind: P({ hRy: 0.9, spRy: 0.3, spRx: -0.05, hdRy: -0.9, lsX: -0.3, lsZ: 0.4, leX: -1.8, rsX: -0.2, rsZ: 0.4, reX: -1.9, lfz: 0.35, rfz: -0.35 }),
  throwIce: P({ hRy: 0.05, spRy: -0.35, spRx: 0.2, hdRy: -0.2, lsX: -1.7, lsY: 0.1, lsZ: 0.05, leX: -0.1, rsX: -0.6, rsZ: 0.5, reX: -1.6, lfz: 0.4, rfz: -0.32 }),
  throwIceWind: P({ hRy: 1.0, spRy: 0.35, spRx: -0.1, hdRy: -0.95, lsX: -2.6, lsZ: -0.3, leX: -1.5, rsX: -1.2, rsZ: 0.2, reX: -1.8, lfz: 0.3, rfz: -0.36 }),
  parry: P({ hRy: 0.35, spRy: 0, spRx: 0.12, hdRx: 0.15, hdRy: -0.35, lsX: -1.25, lsY: 0, lsZ: 0.75, leX: -1.55, rsX: -1.3, rsY: 0, rsZ: -0.7, reX: -1.5, lfz: 0.36, rfz: -0.36, hy: -0.15 }),
  palm: P({ hRy: 0.0, spRy: -0.4, spRx: 0.05, hdRy: -0.2, lsX: -1.6, lsZ: 0.2, leX: -0.1, rsX: -1.55, rsZ: -0.25, reX: -0.15, lfz: 0.45, rfz: -0.4, hz: 0.1 }),
  jump: P(Object.assign({}, AIR, { lhX: -1.1, lkX: 1.6, rhX: -0.4, rkX: 1.4, lsX: -1.2, rsX: -1.0 })),
  apunch: P(Object.assign({}, AIR, { lhX: -1.0, lkX: 1.5, rhX: -0.5, rkX: 1.5,
    hRy: 0.3, spRy: -0.2, lsX: -1.9, lsY: 0.05, leX: -0.1, rsX: -1.0, reX: -2.2, spRx: 0.3, hdRx: 0.1, hdRy: -0.15 })),
  akick: P(Object.assign({}, AIR, { lhX: -0.6, lkX: 1.7, rhX: -1.05, rhZ: 0.2, rkX: 0.05,
    hRy: 0.9, spRy: -0.4, spRx: -0.2, hdRy: -0.5, lsX: -0.6, lsZ: -0.6, leX: -1.2, rsX: 0.2, rsZ: 0.6, reX: -0.5 })),
  rise: P(Object.assign({}, AIR, { lhX: -1.3, lkX: 1.7, rhX: -0.2, rkX: 0.5, hRy: 0.2, spRy: -0.2, spRx: -0.3, hdRx: 0.35,
    rsX: -3.0, rsY: 0.2, rsZ: -0.15, reX: -0.2, lsX: -0.5, lsZ: -0.4, leX: -1.6 })),
  dashF: P({ hy: -0.12, hz: 0.06, spRx: 0.42, hdRx: -0.35, hRx: 0.15, lsX: -1.4, leX: -1.9, rsX: -0.4, rsZ: 0.5, reX: -1.8, lfz: 0.48, rfz: -0.42 }),
  dashB: P({ hy: -0.06, hz: -0.05, spRx: -0.22, hdRx: 0.15, lsX: -0.9, lsZ: -0.4, leX: -1.6, rsX: -0.4, rsZ: 0.6, reX: -1.5, lfz: 0.1, rfz: -0.45 }),
  elbow: P({ hRy: -0.2, spRy: -0.7, spRx: 0.25, hdRy: 0.1, lsX: -1.5, lsY: 0.4, lsZ: 0.6, leX: -2.5, rsX: -0.5, rsZ: 0.4, reX: -1.8, lfz: 0.5, rfz: -0.32, hz: 0.12 }),
  grab: P({ hRy: 0.1, spRy: -0.1, spRx: 0.2, hdRy: -0.15, lsX: -1.5, lsZ: 0.25, leX: -0.5, rsX: -1.45, rsZ: -0.2, reX: -0.55, lfz: 0.4, rfz: -0.3, hz: 0.06 }),
  toss2: P({ hRy: 0.5, spRy: 0.3, spRx: 0.1, hdRy: -0.6, lsX: -1.5, lsY: -0.3, lsZ: 0.1, leX: -0.8, rsX: -1.5, rsZ: -0.3, reX: -0.5, lfz: 0.36, rfz: -0.3 }),
  toss: P({ hRy: -0.9, spRy: -0.8, spRx: -0.3, hdRy: 0.6, hdRx: 0.2, lsX: -2.6, lsZ: 0.2, leX: -0.6, rsX: -2.4, rsZ: -0.3, reX: -0.6, lfz: 0.15, rfz: -0.45 }),
  slamWind: P({ hy: 0.02, spRx: -0.3, hdRx: 0.35, hRy: 0.1, spRy: 0, hdRy: -0.2, lsX: -3.0, lsZ: 0.3, leX: -0.4, rsX: -3.0, rsZ: -0.3, reX: -0.4, lfz: 0.3, rfz: -0.3 }),
  slam: P({ hy: -0.5, hRx: 0.4, spRx: 0.65, hdRx: -0.4, hRy: 0.1, spRy: 0, hdRy: -0.2, lsX: -1.0, lsZ: 0.25, leX: -0.15, rsX: -1.0, rsZ: -0.25, reX: -0.15, lfz: 0.45, rfz: -0.35 }),
  hit: P({ hz: -0.08, spRx: -0.45, hdRx: -0.5, hRx: -0.1, lsX: -0.5, lsZ: -0.5, leX: -1.0, rsX: -0.3, rsZ: 0.6, reX: -1.2, lfz: 0.35, rfz: -0.35 }),
  hitMid: P({ hz: -0.1, hy: -0.12, spRx: 0.55, hdRx: 0.35, hRx: 0.1, lsX: -0.9, lsZ: 0.3, leX: -1.8, rsX: -0.8, rsZ: -0.2, reX: -1.9, lfz: 0.3, rfz: -0.4 }),
  fly: P(Object.assign({}, AIR, { lhX: -0.5, lkX: 0.6, rhX: -0.2, rkX: 0.4, spRx: -0.5, hdRx: -0.6,
    lsX: 0.6, lsZ: -1.2, leX: -0.3, rsX: 0.7, rsZ: 1.2, reX: -0.3 })),
  // گرفتن: از پشت نگه داشتن ، عقب بردن تیغه ، فرو کردن
  choke: P({ hRy: 0.35, spRy: 0, spRx: 0.02, hdRy: -0.3, lsX: -1.6, lsY: 0.1, lsZ: 0.35, leX: -1.15, rsX: -1.15, rsZ: -0.1, reX: -1.5, lfz: 0.3, rfz: -0.3 }),
  stabWind: P({ hRy: 1.0, spRy: 0.35, spRx: -0.05, hdRy: -1.0, lsX: -1.55, lsY: -0.5, lsZ: 0.1, leX: -0.2, rsX: 0.35, rsY: 0, rsZ: 0.35, reX: -1.75, lfz: 0.38, rfz: -0.4, hy: -0.12 }),
  stab: P({ hRy: 0.05, spRy: -0.75, spRx: 0.2, hdRy: 0.2, rsX: -1.5, rsY: 0, rsZ: -0.12, reX: -0.05, lsX: -0.7, lsZ: -0.2, leX: -1.9, lfz: 0.52, rfz: -0.46, hy: -0.16, hz: 0.12 }),
  held: P({ hRy: 0.15, spRy: 0, spRx: -0.22, hdRx: -0.45, hdRy: 0, hy: -0.01, lsX: -1.75, lsY: 0, lsZ: 0.35, leX: -2.2, rsX: -1.7, rsY: 0, rsZ: -0.35, reX: -2.2, lfz: 0.14, rfz: -0.12 }),
  stumble: P({ hRy: 0.1, spRy: 0, spRx: 0.4, hdRx: 0.15, hdRy: 0, hy: -0.14, lsX: -1.3, lsZ: -0.3, leX: -0.8, rsX: -1.1, rsZ: 0.4, reX: -0.8, lfz: 0.34, rfz: -0.34 }),
  arch: P({ hRy: 0.05, spRy: 0, spRx: -0.6, hdRx: -0.65, hdRy: 0, hy: -0.1, hz: 0.06, lsX: 0.2, lsZ: -1.15, leX: -0.7, rsX: 0.2, rsZ: 1.15, reX: -0.7, lfz: 0.2, rfz: -0.24 }),
  slump: P({ hRy: 0.05, spRy: 0, spRx: 0.3, hdRx: 0.5, hdRy: 0, hy: -0.2, lsX: -0.5, lsZ: 0.15, leX: -1.5, rsX: -0.45, rsZ: -0.15, reX: -1.5, lfz: 0.16, rfz: -0.2 }),
  kneel: P(Object.assign({}, AIR, { hRy: 0, spRy: 0, spRx: 0.35, hdRx: 0.55, hdRy: 0, hy: -0.45, lhX: -0.06, lkX: 1.62, lhZ: -0.05, rhX: 0.02, rkX: 1.55, rhZ: 0.05, lsX: -0.35, lsZ: -0.1, leX: -0.9, rsX: -0.3, rsZ: 0.1, reX: -0.9 })),
  prone: P(Object.assign({}, AIR, { hRy: 0, spRy: 0, spRx: -0.06, hdRx: -0.15, hdRy: 0.7, hy: 0, lhX: 0.04, lkX: 0.12, lhZ: -0.14, rhX: 0.0, rkX: 0.3, rhZ: 0.18, lsX: -2.5, lsZ: -0.5, leX: -0.9, rsX: -0.2, rsZ: 0.6, reX: -0.5 })),
  down: P(Object.assign({}, AIR, { lhX: -0.3, lkX: 0.5, rhX: 0.1, rkX: 0.3, spRx: 0, hRx: 0, hRy: 0, spRy: 0, hdRx: -0.1, hdRy: 0,
    lsX: 0.4, lsZ: -1.4, leX: -0.3, rsX: 0.3, rsZ: 1.3, reX: -0.4 })),
  win: P({ hy: 0, hRy: 0.9, spRy: 0.3, spRx: -0.15, hdRy: -0.6, hdRx: -0.25, rsX: -0.4, rsZ: 2.9, rsY: 0, reX: -0.4,
    lsX: -0.3, lsZ: -0.4, leX: -1.9, lfz: 0.2, rfz: -0.2 }),
  introFrost: P({ hy: 0, hRy: 0.15, spRy: 0, spRx: -0.05, hdRx: 0.1, hdRy: -0.3, lsX: -1.35, lsY: 0, lsZ: 0.95, leX: -1.9, rsX: -1.35, rsY: 0, rsZ: -0.95, reX: -1.9, lfz: 0.12, rfz: -0.12, lfx: -0.1, rfx: 0.1 }),
  introEmber: P({ hy: -0.05, hRy: 0.4, spRy: 0.1, spRx: 0.05, hdRx: -0.2, hdRy: -0.5, lsX: -1.6, lsZ: 0.5, leX: -2.2, rsX: -1.6, rsZ: -0.5, reX: -2.2, lfz: 0.3, rfz: -0.3, lfx: -0.15, rfx: 0.15 }),
};

function legIK(hipH, fz) {
  const dy = -(hipH - ANKLE_Y);
  let d = Math.hypot(fz, dy);
  d = clamp(d, 0.2, L_THIGH + L_SHIN - 0.002);
  const knee = PI - Math.acos(clamp((L_THIGH * L_THIGH + L_SHIN * L_SHIN - d * d) / (2 * L_THIGH * L_SHIN), -1, 1));
  const a = Math.atan2(fz, -dy) + Math.acos(clamp((L_THIGH * L_THIGH + d * d - L_SHIN * L_SHIN) / (2 * L_THIGH * d), -1, 1));
  return [-a, knee];
}
function resolvePose(p) {
  const out = Object.assign({}, p);
  const hipH = HIP_Y + p.hy - 0.05;
  if (p.lfz !== undefined) { const [h, k] = legIK(hipH, p.lfz); out.lhX = h; out.lkX = k; out.lhZ = p.lfx || 0; }
  if (p.rfz !== undefined) { const [h, k] = legIK(hipH, p.rfz); out.rhX = h; out.rkX = k; out.rhZ = p.rfx || 0; }
  for (const k of ['lhX', 'lkX', 'lhZ', 'rhX', 'rkX', 'rhZ']) if (out[k] === undefined) out[k] = 0;
  return out;
}
const R = {};
for (const k in POSES) R[k] = resolvePose(POSES[k]);
const KEYS = Object.keys(R.stance).filter((k) => typeof R.stance[k] === 'number');
function mix(a, b, t) { const o = {}; for (const k of KEYS) o[k] = lerp(a[k], b[k], t); return o; }

// ژست‌های پشت سر هم: [[فریم, ژست], …]
function keyed(t, list) {
  for (let i = 1; i < list.length; i++) if (t < list[i][0]) return mix(list[i - 1][1], list[i][1], ease((t - list[i - 1][0]) / (list[i][0] - list[i - 1][0])));
  return mix(list[list.length - 1][1], list[list.length - 1][1], 0);
}
// انیمیشن یه حرکت: شروع → اوج در فریم‌های فعال → برگشت
function strike(p, mv, base, key, wind) {
  if (p.t < mv.s) return wind ? mix(base, wind, ease(p.t / mv.s)) : mix(base, key, ease(p.t / mv.s) * 0.95);
  if (p.t < mv.s + mv.a || mv.air) return key;
  return mix(key, R.stance, ease((p.t - mv.s - mv.a) / Math.max(1, mv.r)));
}

// نام حرکت → ژست کلیدی و ژست پایه
const MOVE_POSE = {
  jab: ['jab'], jab2: ['jab'], crossJab: ['jab'], cross: ['cross'], hook: ['hook'],
  kick: ['kick'], kickRound: ['round'], round: ['round'], spin: ['spin', 'stance', 'castWind'],
  cjab: ['cjab', 'crouch'], upper: ['upper', 'crouch'], lowkick: ['lowkick', 'crouch'], sweep: ['sweep', 'crouch'],
  hammer: ['slam', 'stance', 'slamWind'], bupper: ['upper'], lunge: ['lunge', 'dashF'],
  straight: ['cross'], shot: ['throwIce', 'stance', 'throwIceWind'], slide: ['sweep', 'crouch'],
  apunch: ['apunch', 'jump'], akick: ['akick', 'jump'],
};

function targetPose(p, now) {
  switch (p.st) {
    case 'intro': {
      const w = Object.assign({}, p.ch === 'ember' ? R.introEmber : R.introFrost);
      w.spRx += Math.sin(now * 3) * 0.03;
      return w;
    }
    case 'crouch': case 'land': case 'prejump': case 'recoil': return R.crouch;
    case 'block': case 'bstun': return R.block;
    case 'cblock': case 'cbstun': return R.cblock;
    case 'jump': return R.jump;
    case 'hit': return p.hh ? R.hit : R.hitMid;
    case 'cin': { const w = Object.assign({}, R.hit); w.spRx += Math.sin(now * 40) * 0.12; w.hdRx += Math.sin(now * 33) * 0.2; return w; }
    case 'fly': return R.fly;
    case 'thrown': {
      // یقه‌اش رو گرفتن → چرخید → از پشت گیر افتاد → تیغ → زانو → با صورت زمین
      const w = keyed(p.t, [[0, R.hitMid], [8, R.held], [36, R.held], [46, R.stumble], [58, R.held], [86, R.held], [97, R.stumble], [107, R.slump], [111, R.arch], [122, R.slump], [128, R.arch], [140, R.slump], [156, R.kneel], [163, R.kneel], [174, R.prone]]);
      if (p.t < 90) { const k = Math.sin(p.t * 0.55); w.lhX += k * 0.12; w.rhX -= k * 0.12; w.hdRy += k * 0.12; w.spRx += k * 0.04; }
      return w;
    }
    case 'down': case 'ko': return p.pn ? R.prone : R.down;
    case 'getup': return p.pn ? keyed(p.t, [[0, R.prone], [9, R.kneel], [22, R.stance]]) : mix(R.down, R.stance, ease(p.t / 22));
    case 'dashF': return R.dashF;
    case 'dashB': return R.dashB;
    case 'throwing': return keyed(p.t, [[0, R.grab], [34, R.grab], [46, R.toss2], [60, R.choke], [86, R.choke], [100, R.stabWind], [104, R.stabWind], [108, R.stab], [123, R.stab], [126, R.palm], [138, R.stab], [150, R.stabWind], [178, R.stance]]);
    case 'win': {
      const w = mix(R.stance, R.win, ease(p.t / 20));
      w.hy += Math.abs(Math.sin(now * 5)) * 0.06 * ease(p.t / 20);
      return w;
    }
    case 'atk': {
      const mv = moveData(p.ch, p.mv);
      if (!mv) return R.stance;
      const m = p.mv.replace('EX', '');
      switch (m) {
        case 'special':
          return strike(p, mv, R.stance, R.cast, R.castWind);
        case 'sig':
          return p.t < mv.s ? mix(R.crouch, R.rise, ease(p.t / mv.s)) : R.rise;
        case 'tele':
          // قبل از ظاهر شدن: آماده‌ی کوبیدن از بالا ؛ بعد: کوبش
          return p.t < mv.tele ? R.slamWind : strike(Object.assign({}, p, { t: p.t - mv.tele }), Object.assign({}, mv, { s: mv.s - mv.tele }), R.slamWind, R.slam);
        case 'dashatk': return strike(p, mv, R.dashF, R.elbow);
        case 'throw': return R.grab;
        case 'ult':
          return p.t < mv.s ? mix(R.stance, R.castWind, ease(p.t / mv.s)) : p.t < mv.s + mv.a ? R.dashF : mix(R.jab, R.stance, ease((p.t - mv.s - mv.a) / mv.r));
        default: {
          const mp = MOVE_POSE[m];
          const key = R[mp ? mp[0] : m];
          if (!key) return R.stance;
          const base = mp && mp[1] ? R[mp[1]] : mv.air ? R.jump : R.stance;
          return strike(p, mv, base, key, mp && mp[2] ? R[mp[2]] : null);
        }
      }
    }
    case 'walkF': case 'walkB': {
      const w = Object.assign({}, R.stance);
      const ph = p.x * 6 * (p.st === 'walkF' ? 1 : -1) * p.f;
      const s = Math.sin(ph);
      const legs = resolvePose(Object.assign({}, POSES.stance, { lfz: 0.3 + s * 0.17, rfz: -0.28 - s * 0.17 }));
      w.lhX = legs.lhX; w.lkX = legs.lkX + Math.max(0, Math.cos(ph)) * 0.35;
      w.rhX = legs.rhX; w.rkX = legs.rkX + Math.max(0, -Math.cos(ph)) * 0.35;
      w.hy += Math.abs(Math.cos(ph)) * 0.02;
      w.spRx += p.st === 'walkF' ? 0.06 : -0.04;
      return w;
    }
    default: {
      const w = Object.assign({}, R.stance);
      const b = Math.sin(now * 3.6 + (p.ch === 'ember' ? 1.3 : 0));
      const legs = resolvePose(Object.assign({}, POSES.stance, { hy: STANCE.hy - 0.025 + b * 0.025 }));
      w.hy = STANCE.hy - 0.025 + b * 0.025;
      w.lhX = legs.lhX; w.lkX = legs.lkX; w.rhX = legs.rhX; w.rkX = legs.rkX;
      w.spRx += b * 0.03; w.leX += b * 0.06; w.reX -= b * 0.05;
      return w;
    }
  }
}

// ---------------- اسکلت ----------------
// گره‌ها با ژست‌های کدی می‌چرخن. مدل‌های پوست‌دار جای شانه/گردن رو خودشون می‌دن؛ پاها ثابت‌ان (IK به طولشون وابسته‌ست)
const DEFAULT_RIG = {
  hips: { parent: '', offset: [0, HIP_Y, 0] },
  spine: { parent: 'hips', offset: [0, 0.1, 0] },
  chest: { parent: 'spine', offset: [0, 0.26, 0] },
  neck: { parent: 'chest', offset: [0, 0.3, 0] },
  head: { parent: 'neck', offset: [0, 0.1, 0] },
  lsh: { parent: 'chest', offset: [-0.24, 0.2, 0] }, rsh: { parent: 'chest', offset: [0.24, 0.2, 0] },
  lel: { parent: 'lsh', offset: [0, -0.28, 0] }, rel: { parent: 'rsh', offset: [0, -0.28, 0] },
  lhip: { parent: 'hips', offset: [-0.11, -0.05, 0] }, rhip: { parent: 'hips', offset: [0.11, -0.05, 0] },
  lknee: { parent: 'lhip', offset: [0, -L_THIGH, 0] }, rknee: { parent: 'rhip', offset: [0, -L_THIGH, 0] },
  lankle: { parent: 'lknee', offset: [0, -L_SHIN, 0] }, rankle: { parent: 'rknee', offset: [0, -L_SHIN, 0] },
};

// قالب یخ (وقتی یخ زده)
function makeIceBlock(scene, B, outer) {
  const mat = new B.StandardMaterial('iceBlock', scene);
  mat.diffuseColor = new B.Color3(0.6, 0.85, 1); mat.emissiveColor = new B.Color3(0.1, 0.28, 0.42);
  mat.specularColor = new B.Color3(1, 1, 1); mat.specularPower = 96; mat.alpha = 0.3;
  const m = B.MeshBuilder.CreateIcoSphere('iceBlock', { radius: 0.6, subdivisions: 1, flat: true }, scene);
  m.material = mat; m.parent = outer; m.position.y = 0.95; m.scaling.set(1.02, 1.75, 0.85);
  m.setEnabled(false); m.isPickable = false;
  return m;
}

// ---------------- ساخت کاراکتر از مدل Blender ----------------
function makeFighter(scene, B, ch, shadow, spark, skinNo = 0) {
  const look = skinNo ? Object.assign({}, LOOK[ch], LOOK[ch].second) : LOOK[ch];
  const mats = {};
  const rimC = B.Color3.FromHexString(look.rim);
  for (const name of ['suit', 'armor', 'armor2', 'trim', 'glow', 'ice', 'cloth']) {
    const m = new B.StandardMaterial(ch + name, scene);
    const c = B.Color3.FromHexString(look[name]);
    const sp = (look.spec && look.spec[name]) || (name === 'suit' || name === 'cloth' ? 0.08 : 0.35);
    m.diffuseColor = c;
    m.specularColor = new B.Color3(sp, sp, sp);
    m.specularPower = name === 'armor' || name === 'trim' ? 64 : 24;
    m.maxSimultaneousLights = 5;
    const em = look.emis && look.emis[name];
    if (em) {
      m.emissiveColor = c.scale(em);
      if (em >= 1) m.disableLighting = true;
    } else {
      // لبه‌ی نورانی (fresnel) به رنگ عنصر شخصیت؛ مرکز برای برق زدن ضربه استفاده می‌شه
      m.emissiveColor = B.Color3.White();
      const fp = new B.FresnelParameters();
      fp.bias = 0.05; fp.power = name === 'cloth' || name === 'suit' ? 3.5 : 2.4;
      fp.leftColor = rimC.scale(name === 'suit' || name === 'cloth' ? 0.1 : 0.2);
      fp.rightColor = B.Color3.Black();
      m.emissiveFresnelParameters = fp;
    }
    mats[name] = m;
  }

  const outer = new B.TransformNode('fighter', scene);
  const inner = new B.TransformNode('inner', scene); inner.parent = outer; inner.rotation.y = PI / 2;
  const pivot = new B.TransformNode('pivot', scene); pivot.parent = inner;
  const N = {};
  for (const name in DEFAULT_RIG) {
    const r = DEFAULT_RIG[name];
    const n = new B.TransformNode(name, scene);
    n.parent = r.parent ? N[r.parent] : pivot;
    n.position.set(r.offset[0], r.offset[1], r.offset[2]);
    N[name] = n;
  }
  const { hips, spine, chest, head } = N;

  const meshes = [];
  // مش‌ها از داده‌ی Blender
  const data = MODELS.chars[ch] || MODELS.chars.ember;
  const sp = MODELS.scale.p, sn = MODELS.scale.n;
  for (const part in data) {
    const parent = N[PART_NODE[part]];
    for (const chunk of data[part]) {
      const mesh = new B.Mesh(ch + part + chunk.m, scene);
      const vd = new B.VertexData();
      vd.positions = Float32Array.from(chunk.p, (v) => v / sp);
      vd.normals = Float32Array.from(chunk.n, (v) => v / sn);
      // Blender راست‌گرده و Babylon چپ‌گرد: ترتیب رأس‌ها برعکس می‌شه
      const idx = new Uint32Array(chunk.i.length);
      for (let i = 0; i < chunk.i.length; i += 3) { idx[i] = chunk.i[i]; idx[i + 1] = chunk.i[i + 2]; idx[i + 2] = chunk.i[i + 1]; }
      vd.indices = idx;
      vd.applyToMesh(mesh, false);
      mesh.material = mats[chunk.m];
      mesh.parent = parent;
      mesh.isPickable = false;
      if (chunk.m !== 'glow') shadow.addShadowCaster(mesh);
      meshes.push(mesh);
    }
  }

  // هاله‌ی عنصری دور مشت‌ها (شعله برای آتشبان، بخار سرد برای یخ‌زاد)
  const auras = [];
  const fire = ch === 'ember';
  for (const s of ['l', 'r']) {
    const em = B.MeshBuilder.CreateBox('auraEm', { size: 0.01 }, scene);
    em.isVisible = false; em.parent = N[s + 'el']; em.position.set(0, -0.3, 0.02);
    const ps = new B.ParticleSystem('aura', 60, scene);
    ps.particleTexture = spark; ps.emitter = em;
    const c1 = B.Color3.FromHexString(look.aura[0]), c2 = B.Color3.FromHexString(look.aura[1]);
    ps.color1 = new B.Color4(c1.r, c1.g, c1.b, 0.9); ps.color2 = new B.Color4(c2.r, c2.g, c2.b, 0.7);
    ps.colorDead = new B.Color4(c2.r * 0.3, c2.g * 0.3, c2.b * 0.3, 0);
    ps.minEmitBox = new B.Vector3(-0.04, -0.04, -0.04); ps.maxEmitBox = new B.Vector3(0.04, 0.04, 0.04);
    ps.minSize = fire ? 0.05 : 0.035; ps.maxSize = fire ? 0.12 : 0.08;
    ps.minLifeTime = 0.15; ps.maxLifeTime = fire ? 0.4 : 0.6;
    ps.emitRate = fire ? 28 : 16;
    ps.direction1 = new B.Vector3(-0.1, fire ? 1 : -0.2, -0.1); ps.direction2 = new B.Vector3(0.1, fire ? 1.4 : 0.1, 0.1);
    ps.minEmitPower = 0.2; ps.maxEmitPower = 0.5;
    ps.gravity = new B.Vector3(0, fire ? 0.8 : -0.4, 0);
    ps.blendMode = B.ParticleSystem.BLENDMODE_ADD;
    ps.start();
    auras.push(ps);
  }

  const iceBlock = makeIceBlock(scene, B, outer);
  // تیغه‌ی یخی که موقع «گرفتن» از مشت راست بیرون می‌زنه
  const blade = B.MeshBuilder.CreateCylinder('iceBlade', { height: 1, diameterTop: 0.13, diameterBottom: 0, tessellation: 4 }, scene);
  blade.material = mats.ice; blade.parent = N.rel; blade.isPickable = false; blade.setEnabled(false);

  const lit = ['suit', 'armor', 'armor2', 'trim', 'cloth'].map((k) => mats[k]).filter((m) => m.emissiveFresnelParameters);
  const cur = Object.assign({}, R.stance);
  let flash = -1;
  const glowMat = mats.glow;
  const glowBase = glowMat.emissiveColor.clone();

  // نوک دست‌ها و پاها، و این‌که چقدر جلوتر از گره‌شون هستن
  const TIPS = [[N.lel, -0.36, 0.05], [N.rel, -0.36, 0.05], [N.lankle, -0.02, 0.14], [N.rankle, -0.02, 0.14], [N.lknee, 0, 0.07], [N.rknee, 0, 0.07]];
  const tipV = new B.Vector3(), tipW = new B.Vector3();
  let shift = 0;
  function reachNow(s) {
    for (const n of [outer, inner, pivot, hips, spine, chest, N.lsh, N.rsh, N.lel, N.rel, N.lhip, N.rhip, N.lknee, N.rknee, N.lankle, N.rankle]) n.computeWorldMatrix(true);
    let tip = 0;
    for (const [n, y, e] of TIPS) {
      B.Vector3.TransformCoordinatesToRef(tipV.set(0, y, 0), n.getWorldMatrix(), tipW);
      tip = Math.max(tip, (tipW.x - outer.position.x) * s.f + e);
    }
    return tip;
  }

  function apply(p) {
    hips.position.set(0, HIP_Y + p.hy, p.hz);
    hips.rotation.set(p.hRx, p.hRy, 0);
    spine.rotation.set(p.spRx * 0.5, p.spRy * 0.5, 0);
    chest.rotation.set(p.spRx * 0.5, p.spRy * 0.5, 0);
    head.rotation.set(p.hdRx, p.hdRy, 0);
    N.lsh.rotation.set(p.lsX, p.lsY, p.lsZ); N.lel.rotation.set(p.leX, 0, 0);
    N.rsh.rotation.set(p.rsX, p.rsY, p.rsZ); N.rel.rotation.set(p.reX, 0, 0);
    N.lhip.rotation.set(p.lhX, -p.hRy * 0.6, p.lhZ); N.lknee.rotation.set(p.lkX, 0, 0); N.lankle.rotation.set(-(p.lhX + p.lkX) * 0.85, 0, 0);
    N.rhip.rotation.set(p.rhX, -p.hRy * 0.6, p.rhZ); N.rknee.rotation.set(p.rkX, 0, 0); N.rankle.rotation.set(-(p.rhX + p.rkX) * 0.85, 0, 0);
  }
  apply(cur);
  const CENTER = [
    () => B.Color3.Black(),
    () => B.Color3.Black(),
    () => new B.Color3(0.2, 0.18, 0.16),   // ضربه خورده
    () => new B.Color3(0.15, 0.35, 0.55),   // یخ‌زده
    () => new B.Color3(0.12, 0.3, 0.45),    // حالت دفع
    () => new B.Color3(0.3, 0.12, 0.4),     // حرکت قدرتی
  ];

  return {
    outer, meshes, N,
    update(s, now, dtFrames, opp) {
      outer.position.x = s.x;
      outer.position.y = s.y; outer.position.z = s.z || 0;
      outer.scaling.x = s.f; outer.rotation.y = s.tw || 0;
      // تله‌پورت: موقع محو بودن دیده نمی‌شه
      const hidden = !!s.hd;
      if (outer.isEnabled() === hidden) outer.setEnabled(!hidden);
      const frozen = s.st === 'frozen';
      iceBlock.setEnabled(frozen);
      if (!frozen) {
        const tgt = targetPose(s, now);
        const direct = s.st === 'atk' || s.st === 'getup' || s.st === 'throwing' || s.st === 'thrown';
        const fast = s.st === 'hit' || s.st === 'bstun' || s.st === 'cbstun' || s.st === 'dashF' || s.st === 'dashB';
        const rate = direct ? 1 : fast ? 0.55 : 0.3;
        const k = 1 - Math.pow(1 - rate, dtFrames);
        for (const key of KEYS) cur[key] = lerp(cur[key], tgt[key], k);
        apply(cur);
      } else {
        iceBlock.rotation.y = Math.sin(now * 2) * 0.05;
      }
      // چرخش کامل بدن در شروع پاشنه‌ی چرخان و جارو
      let spinY = 0;
      if (s.st === 'atk' && (s.mv === 'spin' || s.mv === 'sweep')) {
        const mv = moveData(s.ch, s.mv);
        if (mv && s.t < mv.s) spinY = PI * 2 * ease(s.t / mv.s);
      }
      // گرفته شده: مهاجم می‌چرخوندش (sim جهت رو وسط چرخش عوض می‌کنه و مدل آینه می‌شه، پس زاویه از π برمی‌گرده)
      const [g0, g1] = [36, 56];
      if (s.st === 'thrown' && s.t > g0 && s.t < g1) spinY = PI * Math.abs(ease((s.t - g0) / (g1 - g0)) - (s.t < (g0 + g1) / 2 ? 0 : 1));
      // با صورت افتاده: پشتش به حریفه، موقع بلند شدن برمی‌گرده
      if (s.pn) spinY = s.st === 'getup' ? PI * (1 - ease((s.t - 8) / 13)) : PI;
      inner.rotation.y = PI / 2 + spinY;
      // ضربه از نزدیک: بدن به اندازه‌ای عقب‌تر نشون داده می‌شه که دست و پا روی بدن حریف بایسته، نه داخلش
      let room = 9, lean = 0;
      if (s.st === 'atk' && opp && opp.st !== 'down' && opp.st !== 'ko' && Math.abs(opp.y - s.y) < 1.2) {
        const mv = moveData(s.ch, s.mv), dist = (opp.x - s.x) * s.f;
        if (mv && mv.reach && s.mv !== 'throw' && dist > 0 && dist < 2.2) {
          outer.position.x = s.x;
          room = dist - 0.13 - reachNow(s);
          if (s.t >= mv.s - 2 && s.t < mv.s + mv.a + 4 && !mv.air) lean = Math.min(0.2, room); else lean = Math.min(0, room);
        }
      }
      shift = Math.max(-0.8, Math.min(lerp(shift, lean, 1 - Math.pow(0.5, dtFrames)), room));
      outer.position.x = s.x + shift * s.f;
      const bk = s.st === 'throwing' ? ease((s.t - 88) / 10) * (1 - ease((s.t - 152) / 8)) : 0;
      if (blade.isEnabled() !== bk > 0.01) blade.setEnabled(bk > 0.01);
      if (bk > 0.01) { blade.scaling.set(0.55, 0.95 * bk, 1); blade.position.set(0, -0.3 - 0.475 * bk, 0.02); }
      // افتادن / پرتاب شدن
      let pitch = 0, lift = 0;
      if (s.pn) { const k = s.st === 'getup' ? 1 - ease(s.t / 12) : 1; pitch = PI / 2 * k; lift = 0.12 * k; }
      else if (s.st === 'down' || s.st === 'ko') { pitch = -PI / 2; lift = 0.12; }
      else if (s.st === 'fly') pitch = -clamp(0.4 + s.t * 0.05, 0, 1.4);
      else if (s.st === 'thrown') { const k = clamp((s.t - 160) / 12, 0, 1); pitch = PI / 2 * k * k; lift = 0.12 * k; }
      else if (s.st === 'getup') { pitch = -PI / 2 * (1 - ease(s.t / 22)); lift = 0.12 * (1 - ease(s.t / 22)); }
      const pk = s.st === 'thrown' || s.pn ? 1 : 1 - Math.pow(0.7, dtFrames);
      pivot.rotation.x = lerp(pivot.rotation.x, pitch, pk);
      pivot.position.y = lift;
      pivot.position.z = pivot.rotation.x < -0.5 && s.st !== 'thrown' ? -0.25 * Math.min(1, -pivot.rotation.x / (PI / 2)) : 0;

      // برق زدن موقع ضربه / رنگ یخ‌زدگی / حالت دفع / حرکت قدرتی
      const want = s.fl > 0 ? 2 : frozen ? 3 : s.ex ? 5 : 0;
      if (want !== flash) {
        flash = want;
        const c = CENTER[want]();
        for (const m of lit) m.emissiveFresnelParameters.rightColor = c;
      }
      // تپش نور گدازه / کریستال
      const pulse = 0.8 + Math.sin(now * (fire ? 6 : 2.5)) * 0.2;
      glowMat.emissiveColor.copyFrom(glowBase).scaleInPlace(pulse);
      // شدت هاله‌ی مشت‌ها
      const mv = s.mv || '';
      const hot = s.st === 'atk' && (mv === 'ult' || mv.indexOf('special') === 0 || mv.indexOf('sig') === 0 || mv === 'shot');
      const rate = hidden ? 0 : hot ? (fire ? 220 : 120) : frozen || s.st === 'ko' ? 0 : (fire ? 28 : 16);
      for (const a of auras) a.emitRate = rate;
    },
    release() { this.dispose(); },
    dispose() {
      for (const a of auras) a.dispose();
      iceBlock.material.dispose(); blade.dispose();
      outer.getChildMeshes().forEach((m) => m.dispose());
      outer.dispose();
      for (const k in mats) mats[k].dispose();
    },
  };
}

// ---------------- صحنه ----------------
export function createView(canvas, opts = {}) {
  const ARENA = opts.arena && place?.id === opts.arena ? place : null, LOOK_AT = ARENA && ARENAS[ARENA.id].look;
  const B = window.BABYLON;
  let W = opts.width || 1280, H = opts.height || 720;
  let phones = !!opts.phones;                      // the picture is shown on phones, under the buttons of the pad
  canvas.width = W; canvas.height = H;
  const engine = new B.Engine(canvas, false, { preserveDrawingBuffer: true, stencil: true, antialias: false, loseContextOnDispose: true, powerPreference: 'high-performance' }, false);
  engine.setSize(W, H);
  engine.enableOfflineSupport = false;
  const scene = new B.Scene(engine);
  scene.clearColor = new B.Color4(0.03, 0.03, 0.07, 1);
  scene.ambientColor = new B.Color3(0.25, 0.25, 0.3);
  scene.fogMode = B.Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.03;
  scene.fogColor = new B.Color3(0.05, 0.05, 0.11);
  scene.skipPointerMovePicking = true;

  const cam = new B.FreeCamera('cam', new B.Vector3(0, 1.6, -6.5), scene);
  cam.fov = 0.72; cam.minZ = 0.1; cam.maxZ = 90;
  cam.setTarget(new B.Vector3(0, 1.1, 0));

  // نور: آسمان + نور اصلی با سایه + نور پشت + دو آتشدان (چپ یخی، راست آتشین)
  const hemi = new B.HemisphericLight('hemi', new B.Vector3(0, 1, -0.3), scene);
  hemi.intensity = 0.42; hemi.diffuse = new B.Color3(0.65, 0.72, 1); hemi.groundColor = new B.Color3(0.14, 0.09, 0.12);
  const key = new B.DirectionalLight('key', new B.Vector3(0.35, -1, 0.55), scene);
  key.position = new B.Vector3(-4, 10, -6);
  key.intensity = 1.2; key.diffuse = new B.Color3(1, 0.93, 0.85);
  const rim = new B.DirectionalLight('rim', new B.Vector3(-0.2, -0.3, -1), scene);
  rim.intensity = 0.7; rim.diffuse = new B.Color3(0.5, 0.55, 0.9); rim.specular = new B.Color3(0.6, 0.65, 1);
  const LIGHTS = { hemi: 0.42, key: 1.2, rim: 0.7 };
  let RIM0 = rim.diffuse.clone();
  if (ARENA) {
    // The light of this arena on the fighters, and its air (arena.js)
    const L = LOOK_AT, c3 = (c) => new B.Color3(...c), v3 = (v) => new B.Vector3(...v);
    scene.clearColor = new B.Color4(...L.clear, 1);
    scene.fogDensity = L.density; scene.fogColor = c3(L.fog);
    hemi.diffuse = c3(L.hemi); hemi.groundColor = c3(L.ground);
    key.direction = v3(L.keyDir); key.diffuse = c3(L.key);
    rim.direction = v3(L.rimDir); rim.diffuse = c3(L.rim); rim.specular = c3(L.shine);
    Object.assign(LIGHTS, L.power);
    RIM0 = rim.diffuse.clone();
    key.shadowEnabled = false;   // زمین نور پخته داره؛ سایه‌ی زیر پا جداگونه کشیده می‌شه
  }

  const shadow = new B.ShadowGenerator(1024, key);
  shadow.usePercentageCloserFiltering = true;
  shadow.filteringQuality = B.ShadowGenerator.QUALITY_LOW;
  shadow.bias = 0.002; shadow.darkness = 0.3;
  key.shadowMinZ = 1; key.shadowMaxZ = 25;

  // پس‌پردازش: bloom برای آتش و جلوه‌ها، tone mapping سینمایی، vignette، MSAA
  // Graphics setting: low / medium / high stay as they are (high is the cinematic look). "auto-high" and so on, what the
  // host recommends for a phone, start there too, but may go down and back up with the phone's speed.
  const [, AUTO, LEVEL] = /^(auto)?-?(\w*)$/.exec(opts.gfx || 'auto'), TOP = { low: 1, medium: 2, high: 3 }[LEVEL] ?? 3, FIXED = AUTO ? null : TOP;
  const EXPOSURE = LOOK_AT?.exposure ?? 1.05, CONTRAST = LOOK_AT?.contrast ?? 1.1;
  let pp = null, curves = null;
  if (!opts.lowQuality) {
    pp = new B.DefaultRenderingPipeline('pp', true, scene, [cam]);
    pp.samples = engine.webGLVersion >= 2 ? 4 : 1;
    pp.fxaaEnabled = pp.samples < 2;
    pp.bloomEnabled = true; pp.bloomThreshold = 0.7; pp.bloomWeight = 0.45; pp.bloomKernel = 48; pp.bloomScale = 0.5;
    pp.imageProcessingEnabled = true;
    const ip = pp.imageProcessing;
    ip.toneMappingEnabled = true; ip.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES;
    ip.exposure = EXPOSURE; ip.contrast = CONTRAST;
    ip.vignetteEnabled = true; ip.vignetteWeight = 2.4; ip.vignetteStretch = 0.25;
    ip.vignetteColor = ARENA ? new B.Color4(...LOOK_AT.vignette, 0) : new B.Color4(0.01, 0.01, 0.04, 0); ip.vignetteCameraFov = cam.fov;
    // Film grade for the cinematic level: cool shadows, warm highlights
    curves = new B.ColorCurves();
    curves.globalSaturation = 2;
    curves.shadowsHue = 212; curves.shadowsDensity = 38; curves.shadowsSaturation = 28; curves.shadowsExposure = -12;
    curves.highlightsHue = 32; curves.highlightsDensity = 22; curves.highlightsSaturation = 8; curves.highlightsExposure = 4;
  }

  const std = (name, col, spec = 0.1) => {
    const m = new B.StandardMaterial(name, scene);
    m.diffuseColor = col; m.specularColor = new B.Color3(spec, spec, spec); m.maxSimultaneousLights = 5;
    return m;
  };
  const tex = (name, size, draw, alpha = false) => {
    const t = new B.DynamicTexture(name, { width: size, height: size }, scene, true);
    draw(t.getContext(), size); t.hasAlpha = alpha; t.update(); return t;
  };

  // ذره‌ها و هاله‌ها
  const WH = [255, 255, 255];
  const spark = radialTexture(B, scene, 'sparkTex', 64, [[0, [...WH, 1]], [0.25, [...WH, 0.8]], [1, [...WH, 0]]], true);
  const haloMats = {};
  function haloMat(color, alpha, unique) {
    const keyc = color.toHexString() + alpha;
    if (!unique && haloMats[keyc]) return haloMats[keyc];
    const m = new B.StandardMaterial('halo', scene);
    m.diffuseTexture = spark; m.opacityTexture = spark; m.emissiveColor = color;
    m.disableLighting = true; m.alpha = alpha; m.backFaceCulling = false; m.fogEnabled = false;
    m.alphaMode = B.Engine.ALPHA_ADD;
    if (!unique) haloMats[keyc] = m;
    return m;
  }
  function halo(parent, size, color, alpha = 0.8, pos = null, unique = false) {
    const h = B.MeshBuilder.CreatePlane('halo', { size }, scene);
    h.material = haloMat(color, alpha, unique); h.billboardMode = B.Mesh.BILLBOARDMODE_ALL; h.isPickable = false;
    if (parent) h.parent = parent;
    if (pos) h.position.copyFrom(pos);
    return h;
  }
  const braziers = [];
  let arena = null, billboard = null, holding = [];
  if (ARENA) {
    // میدان Blender: حیاط معبد آتش با نور پخته
    arena = buildArena(scene, B, ARENA, { spark, halo, flames: !!BODIES });
    arena.ready.catch((e) => console.warn('arena load', e));
    if (SPOTS[ARENA.id]) billboard = createBillboard(scene, B, { spot: SPOTS[ARENA.id], floor: arena, lang: opts.lang });
  } else {
    // کف و سکو
    const floorTex = tex('floorTex', 512, (g) => {
      g.fillStyle = '#26232f'; g.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
        const v = 38 + ((x * 7 + y * 13) % 5) * 6;
        g.fillStyle = `rgb(${v},${v - 3},${v + 9})`;
        g.fillRect(x * 128 + 3, y * 128 + 3, 122, 122);
        for (let i = 0; i < 50; i++) {
          g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`;
          g.fillRect(x * 128 + Math.random() * 120, y * 128 + Math.random() * 120, 2 + Math.random() * 10, 2 + Math.random() * 6);
        }
      }
    });
    floorTex.uScale = 7; floorTex.vScale = 3;
    const floorMat = std('floor', new B.Color3(1, 1, 1), 0.3);
    floorMat.diffuseTexture = floorTex; floorMat.specularPower = 40;
    const floor = B.MeshBuilder.CreateGround('floor', { width: 30, height: 14 }, scene);
    floor.position.z = 2.5; floor.material = floorMat; floor.receiveShadows = true;

    const stage = B.MeshBuilder.CreateBox('stage', { width: 11, height: 0.12, depth: 3.2 }, scene);
    stage.position.set(0, -0.055, 0.2);
    const stageMat = std('stageMat', new B.Color3(0.2, 0.18, 0.24), 0.45); stageMat.specularPower = 48;
    stage.material = stageMat; stage.receiveShadows = true;
    // نشان عناصر روی سکو: نیمه‌ی یخی و نیمه‌ی آتشین
    const sigil = B.MeshBuilder.CreateGround('sigil', { width: 3.4, height: 3.4 }, scene);
    sigil.position.set(0, 0.012, 0.25);
    const sigilMat = new B.StandardMaterial('sigilMat', scene);
    sigilMat.diffuseTexture = tex('sigilTex', 512, (g, n) => {
      g.clearRect(0, 0, n, n);
      const c = n / 2;
      const circle = (r, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(c, c, r, 0, PI * 2); g.stroke(); };
      g.save(); g.beginPath(); g.rect(0, 0, c, n); g.clip();
      circle(230, 10, 'rgba(120,220,255,0.85)'); circle(195, 4, 'rgba(120,220,255,0.6)');
      for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; g.fillStyle = 'rgba(150,230,255,0.75)'; g.fillRect(c + Math.cos(a) * 212 - 6, c + Math.sin(a) * 212 - 6, 12, 12); }
      g.restore();
      g.save(); g.beginPath(); g.rect(c, 0, c, n); g.clip();
      circle(230, 10, 'rgba(255,140,50,0.85)'); circle(195, 4, 'rgba(255,140,50,0.6)');
      for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; g.fillStyle = 'rgba(255,170,80,0.75)'; g.beginPath(); g.arc(c + Math.cos(a) * 212, c + Math.sin(a) * 212, 7, 0, PI * 2); g.fill(); }
      g.restore();
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(c, c - 230); g.bezierCurveTo(c + 120, c - 100, c - 120, c + 100, c, c + 230); g.stroke();
    }, true);
    sigilMat.useAlphaFromDiffuseTexture = true;
    sigilMat.emissiveColor = new B.Color3(0.55, 0.55, 0.55); sigilMat.specularColor = B.Color3.Black();
    sigil.material = sigilMat;

    const trimMat = std('trim', new B.Color3(0.5, 0.36, 0.2), 0.7);
    trimMat.emissiveColor = new B.Color3(0.1, 0.05, 0.02);
    for (const z of [-1.4, 1.8]) {
      const t = B.MeshBuilder.CreateBox('trim', { width: 11.1, height: 0.05, depth: 0.08 }, scene);
      t.position.set(0, 0.012, z); t.material = trimMat;
    }

    // معبد پس‌زمینه
    const stoneMat = std('stone', new B.Color3(0.23, 0.21, 0.28), 0.08);
    for (let i = -3; i <= 3; i++) {
      const px = i * 3.2, pz = 5 + Math.abs(i) * 0.4;
      const col = B.MeshBuilder.CreateCylinder('col', { height: 6, diameter: 0.7, tessellation: 12 }, scene);
      col.position.set(px, 3, pz); col.material = stoneMat;
      for (const yy of [0.15, 6.1]) {
        const c = B.MeshBuilder.CreateBox('cap', { width: 1.0, height: 0.3, depth: 1.0 }, scene);
        c.position.set(px, yy, pz); c.material = stoneMat;
      }
    }
    const beam = B.MeshBuilder.CreateBox('beam', { width: 22, height: 0.6, depth: 1.2 }, scene);
    beam.position.set(0, 6.5, 5.6); beam.material = stoneMat;
    // پرچم‌ها: آبی سمت چپ، قرمز سمت راست
    for (const [bx, colr] of [[-4.8, new B.Color3(0.12, 0.3, 0.6)], [-1.6, new B.Color3(0.12, 0.3, 0.6)], [1.6, new B.Color3(0.6, 0.12, 0.06)], [4.8, new B.Color3(0.6, 0.12, 0.06)]]) {
      const ban = B.MeshBuilder.CreatePlane('banner', { width: 1.0, height: 2.6 }, scene);
      ban.position.set(bx, 4.8, 5.05);
      const bm = std('banM', colr, 0.05); bm.backFaceCulling = false; bm.emissiveColor = colr.scale(0.25);
      ban.material = bm;
    }
    // آسمان و کوه‌ها
    const sky = B.MeshBuilder.CreatePlane('sky', { width: 90, height: 34 }, scene);
    sky.position.set(0, 9, 26);
    const skyMat = new B.StandardMaterial('skyMat', scene);
    skyMat.emissiveTexture = tex('skyTex', 512, (g, n) => {
      const gr = g.createLinearGradient(0, 0, 0, n);
      gr.addColorStop(0, '#05040d'); gr.addColorStop(0.55, '#141030'); gr.addColorStop(1, '#2a1a3a');
      g.fillStyle = gr; g.fillRect(0, 0, n, n);
      for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.7})`; g.fillRect(Math.random() * n, Math.random() * n * 0.6, 1.5, 1.5); }
      const mount = (base, amp, col, seed) => {
        g.fillStyle = col; g.beginPath(); g.moveTo(0, n);
        for (let x = 0; x <= n; x += 8) g.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(x * 0.011 + seed) * Math.cos(x * 0.027 + seed * 2)) - Math.abs(Math.sin(x * 0.05 + seed)) * amp * 0.25);
        g.lineTo(n, n); g.fill();
      };
      mount(n * 0.78, 120, '#1a1430', 1); mount(n * 0.86, 80, '#100c20', 4);
    });
    skyMat.disableLighting = true; skyMat.fogEnabled = false;
    sky.material = skyMat;
    const moon = B.MeshBuilder.CreateDisc('moon', { radius: 2.3, tessellation: 48 }, scene);
    moon.position.set(2.5, 9.5, 25);
    const moonMat = new B.StandardMaterial('moonMat', scene);
    moonMat.emissiveColor = new B.Color3(0.92, 0.85, 0.75); moonMat.disableLighting = true; moonMat.fogEnabled = false;
    moon.material = moonMat;

    halo(null, 10, new B.Color3(1, 0.85, 0.65), 0.45, new B.Vector3(2.5, 9.5, 24.9));

    // آتشدان‌ها: چپ یخ آبی، راست آتش
    for (const [tx, ice] of [[-5.3, true], [5.3, false]]) {
      const col = ice ? new B.Color3(0.45, 0.85, 1) : new B.Color3(1, 0.55, 0.15);
      const pole = B.MeshBuilder.CreateCylinder('pole', { height: 1.8, diameterTop: 0.08, diameterBottom: 0.16, tessellation: 8 }, scene);
      pole.position.set(tx, 0.9, 1.6); pole.material = trimMat;
      const bowl = B.MeshBuilder.CreateCylinder('bowl', { height: 0.22, diameterTop: 0.5, diameterBottom: 0.2, tessellation: 12 }, scene);
      bowl.position.set(tx, 1.86, 1.6); bowl.material = trimMat;
      const flames = new B.ParticleSystem('brazier', 90, scene);
      flames.particleTexture = spark; flames.emitter = new B.Vector3(tx, 2.0, 1.6);
      flames.minEmitBox = new B.Vector3(-0.12, 0, -0.12); flames.maxEmitBox = new B.Vector3(0.12, 0, 0.12);
      flames.color1 = new B.Color4(col.r, col.g, col.b, 1); flames.color2 = new B.Color4(1, 1, 1, 0.8);
      flames.colorDead = new B.Color4(col.r * 0.4, col.g * 0.2, col.b * 0.4, 0);
      flames.minSize = 0.12; flames.maxSize = 0.32; flames.minLifeTime = 0.25; flames.maxLifeTime = 0.6;
      flames.emitRate = 70; flames.blendMode = B.ParticleSystem.BLENDMODE_ADD;
      flames.direction1 = new B.Vector3(-0.1, 1, -0.1); flames.direction2 = new B.Vector3(0.1, 1.5, 0.1);
      flames.minEmitPower = 0.6; flames.maxEmitPower = 1.2; flames.gravity = new B.Vector3(0, 1.2, 0);
      flames.start();
      const light = new B.PointLight('brazierL', new B.Vector3(tx, 2.4, 1.3), scene);
      light.diffuse = col; light.specular = col.scale(0.4);
      light.intensity = 0.9; light.range = 9;
      const h = halo(null, 1.8, col, 0.8, new B.Vector3(tx, 2.15, 1.5));
      braziers.push({ light, h, seed: Math.random() * 10 });
    }

  }

  // آتش، یخ و مدل مبارزها
  const fire = BODIES ? createFire(B, scene, { ...BODIES.ember.fire, cold: BODIES.frost.cold }) : null;
  const ice = BODIES ? createIce(B, scene, fire) : null;
  const redlight = fire && createRedlight(B, scene);          // Zahhak's silk of light
  const bluelight = fire && createRedlight(B, scene, BLUE);   // and in blue for Sohrab
  const goldlight = fire && createRedlight(B, scene, GOLD);   // and in gold for Rostam, Arash and the stone on Sohrab's arm
  const moonlight = fire && createRedlight(B, scene, MOON);   // and pale as the moon for the blades of Hashashin
  const gravelight = fire && createRedlight(B, scene, INK);   // and black ink for Ghost Hashashin
  const earth = fire && createEarth(B, scene);                // Rostam's dust and stones
  const wind = fire && createWind(B, scene);                  // Sohrab's strands of air
  const elements = ice && createElements(B, scene, fire, ice);
  const bodies = {};
  const lib = BODIES ? clipLibrary([BODIES.ember, BODIES.frost]) : null;
  let cast = opts.fighters?.length ? opts.fighters : null;       // the two of this match; null: all of them
  function dress(kept = {}) {
    const second = !cast || cast[0] === cast[1];
    for (const id in BODIES) {
      if (kept[id] || !BODIES[id].glb || cast && !cast.includes(id)) continue;
      lib.add(BODIES[id]);
      if (BODIES[id].moves) lib.add(BODIES[id].moves);
      bodies[id] = createFighters(B, scene, lib, BODIES[id], MAKE_KIND[id](fire, ice, BODIES[id], redlight, earth, wind, bluelight, goldlight, moonlight, gravelight), { shadow: ARENA ? null : shadow, mirror: !!ARENA, encase: ice.encase, second });
      bodies[id].second = second;
    }
  }
  if (BODIES) dress();
  if (fire && arena) arena.reflect([...fire.meshes, redlight.mesh, bluelight.mesh, goldlight.mesh, moonlight.mesh, gravelight.mesh, ...earth.meshes, wind.mesh]);
  const trails = BODIES ? createTrails(B, scene) : null, impacts = createImpacts(B, scene, spark);
  const sceneFx = ice && createSceneFx(B, scene, fire, ice, impacts), grabFx = ice && createGrabFx(B, fire, ice, impacts);

  // ---- پله‌های کیفیت (برای GPU گوشی). میزبان وقتی استریم عقب می‌افته اول کیفیت رو کم می‌کنه، بعد نرخ فریم ----
  // 3: کامل (MSAA×4، bloom، بازتاب زمین) · 2: FXAA، بازتاب با تاری کمتر · 1: بدون بازتاب و bloom · 0: بدون پس‌پردازش
  let quality = 3, ppOn = true, cinematic = false;
  function applyQuality(q) {
    quality = q;
    if (pp) {
      const on = q >= 1;
      cinematic = q >= 3;
      pp.samples = q >= 3 && engine.webGLVersion >= 2 ? 4 : 1;
      pp.fxaaEnabled = on && q < 3;
      pp.bloomEnabled = q >= 2;
      pp.bloomWeight = cinematic ? 0.6 : 0.45; pp.bloomThreshold = cinematic ? 0.62 : 0.7;
      pp.imageProcessingEnabled = on;
      // Cinematic: grade, light film grain, a sharper image and a lens kick on heavy hits (render loop)
      pp.grainEnabled = cinematic;
      if (cinematic) { pp.grain.intensity = 6; pp.grain.animated = true; }
      pp.sharpenEnabled = cinematic;
      if (cinematic) { pp.sharpen.edgeAmount = 0.18; pp.sharpen.colorAmount = 1; }
      pp.chromaticAberrationEnabled = cinematic;
      if (cinematic) { pp.chromaticAberration.aberrationAmount = 0; pp.chromaticAberration.radialIntensity = 1.4; }
      // بدون pipeline، tone mapping داخل خود شیدر مواد انجام می‌شه
      const ipc = scene.imageProcessingConfiguration;
      ipc.toneMappingEnabled = !on; ipc.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES;
      ipc.exposure = EXPOSURE; ipc.contrast = CONTRAST;
      // The pass keeps these in the scene's configuration. It is null while switched off: the warm-up's step to 0 threw
      // on it and left the match at level 0.
      ipc.colorCurves = curves; ipc.colorCurvesEnabled = cinematic;
      ipc.vignetteWeight = cinematic ? 3.2 : 2.4;
      if (on !== ppOn) {
        ppOn = on;
        // روشن کردن دوباره‌ی جلوه‌ها گاهی خودش pipeline رو وصل می‌کنه
        if (on && !cam._postProcesses.some(Boolean)) scene.postProcessRenderPipelineManager.attachCamerasToRenderPipeline('pp', cam);
        else if (!on) scene.postProcessRenderPipelineManager.detachCamerasFromRenderPipeline('pp', cam);
      }
    }
    if (arena) arena.setMirror(q >= 3 ? 2 : q >= 2 ? 1 : 0);
    if (fire) { fire.setLinear(!!pp && q >= 1); fire.setLights(q >= 1); ice.setLinear(!!pp && q >= 1); trails.setLinear(!!pp && q >= 1); redlight.setLinear(!!pp && q >= 1); bluelight.setLinear(!!pp && q >= 1); goldlight.setLinear(!!pp && q >= 1); moonlight.setLinear(!!pp && q >= 1); gravelight.setLinear(!!pp && q >= 1); earth.setLinear(!!pp && q >= 1); wind.setLinear(!!pp && q >= 1); }
  }
  if (pp) applyQuality(TOP);
  function setQuality(q) {
    if (!pp || FIXED !== null || q < 0 || q > TOP || q === quality) return false;
    applyQuality(q);
    console.log('duel quality ->', q);
    return true;
  }

  // ذرات معلق: برف سمت چپ، خاکستر داغ سمت راست
  for (const side of [true, false]) {
    const ice = side && !ARENA;   // میدان آتش: دو طرف خاکستر داغ
    const ps = new B.ParticleSystem('motes', 70, scene);
    ps.particleTexture = spark;
    ps.emitter = new B.Vector3(side ? -4 : 4, ice ? 5 : 0.2, 2.5);
    ps.minEmitBox = new B.Vector3(-4.5, 0, -2); ps.maxEmitBox = new B.Vector3(4.5, 0, 3);
    if (ice) { ps.color1 = new B.Color4(0.8, 0.95, 1, 0.8); ps.color2 = new B.Color4(0.5, 0.8, 1, 0.5); ps.colorDead = new B.Color4(0.4, 0.6, 1, 0); }
    else [ps.color1, ps.color2, ps.colorDead] = (LOOK_AT || ARENAS.temple.look).motes.map((c) => new B.Color4(...c));
    ps.minSize = 0.02; ps.maxSize = 0.06; ps.minLifeTime = 4; ps.maxLifeTime = 7;
    ps.emitRate = 9; ps.blendMode = B.ParticleSystem.BLENDMODE_ADD;
    ps.direction1 = new B.Vector3(-0.2, ice ? -1 : 1, 0); ps.direction2 = new B.Vector3(0.2, ice ? -0.6 : 1, 0.2);
    ps.minEmitPower = 0.2; ps.maxEmitPower = 0.45; ps.gravity = new B.Vector3(0, ice ? -0.03 : 0.05, 0);
    ps.start();
  }

  // ---------- جلوه‌های ضربه ----------
  const bursts = [];
  for (let i = 0; i < 5; i++) {
    const ps = new B.ParticleSystem('hit' + i, 70, scene);
    ps.particleTexture = spark; ps.emitter = new B.Vector3(0, -10, 0);
    ps.minSize = 0.04; ps.maxSize = 0.14; ps.minLifeTime = 0.12; ps.maxLifeTime = 0.35;
    ps.minEmitPower = 3; ps.maxEmitPower = 9; ps.updateSpeed = 0.016;
    ps.direction1 = new B.Vector3(-1, -1, -1); ps.direction2 = new B.Vector3(1, 1, 1);
    ps.gravity = new B.Vector3(0, -9, 0);
    // Sparks fly as thin streaks, not as round dots
    ps.billboardMode = B.ParticleSystem.BILLBOARDMODE_STRETCHED; ps.minScaleX = 0.16; ps.maxScaleX = 0.3; ps.minScaleY = 1.4; ps.maxScaleY = 3.6;
    ps.blendMode = B.ParticleSystem.BLENDMODE_ADD;
    ps.emitRate = 0; ps.manualEmitCount = 0;
    ps.start();
    const flashM = B.MeshBuilder.CreatePlane('flash' + i, { size: 0.6 }, scene);
    const fm = new B.StandardMaterial('flashM' + i, scene);
    fm.emissiveTexture = spark; fm.opacityTexture = spark; fm.disableLighting = true; fm.backFaceCulling = false;
    fm.fogEnabled = false;   // مه روی سطح جمع‌شونده یه دایره‌ی خاکستری می‌ساخت
    fm.alphaMode = B.Engine.ALPHA_ADD;
    flashM.material = fm; flashM.isVisible = false; flashM.billboardMode = B.Mesh.BILLBOARDMODE_ALL;
    bursts.push({ ps, flash: flashM, fm, life: 0, size: 1 });
  }
  let burstIdx = 0;
  const C4 = (r, g, b, a = 1) => new B.Color4(r, g, b, a);
  const KIND = {
    hit: { c1: C4(1, 0.9, 0.5), c2: C4(1, 0.45, 0.1), n: 26, size: 0.7, flash: new B.Color3(1, 0.85, 0.55), grav: -9 },
    hitIce: { c1: C4(0.9, 1, 1), c2: C4(0.3, 0.75, 1), n: 26, size: 0.7, flash: new B.Color3(0.6, 0.9, 1), grav: -9 },
    heavy: { c1: C4(1, 1, 0.85), c2: C4(1, 0.25, 0.1), n: 50, size: 1.15, flash: new B.Color3(1, 0.6, 0.35), grav: -9 },
    heavyIce: { c1: C4(1, 1, 1), c2: C4(0.25, 0.65, 1), n: 50, size: 1.15, flash: new B.Color3(0.55, 0.85, 1), grav: -9 },
    fire: { c1: C4(1, 0.85, 0.3), c2: C4(1, 0.25, 0.02), n: 60, size: 0.6, flash: new B.Color3(1, 0.5, 0.1), grav: 3 },
    hitShade: { c1: C4(0.46, 0.47, 0.5), c2: C4(0.13, 0.133, 0.145), n: 12, size: 0.01, flash: new B.Color3(0, 0, 0), grav: -9 },
    heavyShade: { c1: C4(0.55, 0.56, 0.6), c2: C4(0.14, 0.143, 0.155), n: 22, size: 0.01, flash: new B.Color3(0, 0, 0), grav: -9 },
    silk: { c1: C4(1, 0.25, 0.22), c2: C4(0.8, 0.02, 0.05), n: 30, size: 0.34, flash: new B.Color3(0.8, 0.05, 0.07), grav: -4 },
    heavySilk: { c1: C4(1, 0.35, 0.3), c2: C4(0.85, 0.02, 0.05), n: 56, size: 0.55, flash: new B.Color3(0.9, 0.07, 0.09), grav: -4 },
    gold: { c1: C4(1, 0.86, 0.4), c2: C4(0.95, 0.5, 0.05), n: 30, size: 0.34, flash: new B.Color3(0.8, 0.44, 0.07), grav: -4 },
    heavyGold: { c1: C4(1, 0.9, 0.5), c2: C4(1, 0.54, 0.06), n: 56, size: 0.55, flash: new B.Color3(0.9, 0.5, 0.09), grav: -4 },
    azure: { c1: C4(0.3, 0.6, 1), c2: C4(0.02, 0.2, 0.9), n: 30, size: 0.34, flash: new B.Color3(0.05, 0.24, 0.85), grav: -4 },
    heavyAzure: { c1: C4(0.4, 0.7, 1), c2: C4(0.02, 0.24, 0.95), n: 56, size: 0.55, flash: new B.Color3(0.07, 0.3, 0.95), grav: -4 },
    block: { c1: C4(1, 0.95, 0.85), c2: C4(0.8, 0.7, 0.5), n: 18, size: 0.55, flash: new B.Color3(0.9, 0.8, 0.6), grav: -9 },      // steel; guardBurst gives it the colour of the one who guards
    shatter: { c1: C4(0.95, 1, 1), c2: C4(0.5, 0.85, 1), n: 70, size: 1.2, flash: new B.Color3(0.7, 0.95, 1), grav: -12 },
    flame: { c1: C4(1, 0.8, 0.25), c2: C4(1, 0.2, 0.02), n: 90, size: 0.7, flash: new B.Color3(1, 0.45, 0.08), grav: 6 },
    dust: { c1: C4(0.55, 0.5, 0.45, 0.6), c2: C4(0.3, 0.27, 0.25, 0.4), n: 30, size: 0.01, flash: new B.Color3(0, 0, 0), grav: -2 },
  };
  function spawnBurst(kind, x, y, heavy, size = 1) {
    if (ice && (kind === 'hitIce' || kind === 'heavyIce' || kind === 'shatter')) { impacts.hit(x, y, (kind === 'hitIce' ? 0.35 : 0.95) * size, [0.5, 0.95, 1.4]); return; }      // یخ خودش خرده‌یخ و بخار داره (ice.js)
    const k = KIND[kind] || KIND.hit;
    const b = bursts[burstIdx++ % bursts.length];
    b.ps.emitter = new B.Vector3(x, y, -0.1);
    b.ps.color1 = k.c1; b.ps.color2 = k.c2; b.ps.colorDead = new B.Color4(0, 0, 0, 0);
    b.ps.gravity.y = k.grav;
    b.ps.maxSize = kind === 'shatter' ? 0.2 : 0.14;
    b.ps.manualEmitCount = k.n;
    const ring = { hit: 0.35, hitIce: 0.35, fire: 0.6, silk: 0.35, heavySilk: 0.9, gold: 0.35, heavyGold: 0.9, azure: 0.35, heavyAzure: 0.9, heavy: 0.95, heavyIce: 0.95, shatter: 0.9, hitShade: 0.4, heavyShade: 1, block: 0.3 }[kind];
    if (ring) impacts.hit(x, y, (kind === 'fire' && heavy ? 1 : ring) * size, [k.c2.r + 0.25, k.c2.g + 0.25, k.c2.b + 0.25]);
    b.flash.position.set(x, y, -0.15);
    b.flash.scaling.setAll(k.size);
    b.fm.emissiveColor = k.flash;
    b.flash.isVisible = true; b.life = 6; b.size = k.size;
  }

  // A guard throws sparks in the colour of the one who holds it (cinema.js, TINT)
  const auraOf = (f) => TINT[f.ch] || [1.2, 1, 0.7];
  function guardBurst(f) {
    const [r, g, b] = auraOf(f), m = Math.max(r, g, b), k = KIND.block;
    k.c1 = C4(0.5 + 0.5 * r / m, 0.5 + 0.5 * g / m, 0.5 + 0.5 * b / m); k.c2 = C4(r / m, g / m, b / m); k.flash = new B.Color3(0.9 * r / m, 0.9 * g / m, 0.9 * b / m);
    spawnBurst('block', f.x, f.y);
  }

  // هاله‌ی بزرگ ضربه‌ی نهایی
  const ultHalo = halo(null, 1, new B.Color3(1, 1, 1), 0.9, null, true);
  ultHalo.setEnabled(false);
  let ultLife = 0;

  // ---------- پرتابه‌ها ----------
  const projs = [], creepAge = [-1, -1];
  function projVisual() {
    const root = new B.TransformNode('proj', scene);
    const shard = B.MeshBuilder.CreatePolyhedron('shard', { type: 1, size: 0.16 }, scene);
    shard.scaling.set(2.6, 0.75, 0.75);
    const shM = new B.StandardMaterial('shardM', scene);
    shM.diffuseColor = new B.Color3(0.7, 0.95, 1); shM.emissiveColor = new B.Color3(0.45, 0.85, 1); shM.specularColor = new B.Color3(1, 1, 1);
    shard.material = shM; shard.parent = root;
    const fireball = B.MeshBuilder.CreateSphere('fireball', { diameter: 0.3, segments: 10 }, scene);
    const fbM = new B.StandardMaterial('fbM', scene);
    fbM.emissiveColor = new B.Color3(1, 0.75, 0.3); fbM.disableLighting = true;
    fireball.material = fbM; fireball.parent = root;
    const em = B.MeshBuilder.CreateBox('pem', { size: 0.01 }, scene); em.isVisible = false; em.parent = root;
    const trail = new B.ParticleSystem('ptrail', 150, scene);
    trail.particleTexture = spark; trail.emitter = em;
    trail.minEmitBox = new B.Vector3(-0.06, -0.06, -0.06); trail.maxEmitBox = new B.Vector3(0.06, 0.06, 0.06);
    trail.minLifeTime = 0.15; trail.maxLifeTime = 0.4;
    trail.emitRate = 180; trail.minEmitPower = 0.1; trail.maxEmitPower = 0.5;
    trail.blendMode = B.ParticleSystem.BLENDMODE_ADD;
    trail.start();
    const h = halo(root, 1.2, new B.Color3(1, 1, 1), 0.85, null, true);
    return { root, shard, fireball, trail, h, type: null };
  }

  // صحنه‌ی ثابت: ماتریس‌ها یک بار حساب بشن (برای CPU ضعیف گوشی)
  for (const m of scene.meshes) if (m.billboardMode === B.Mesh.BILLBOARDMODE_NONE && !/^(ice|sickle|floe|rim|void|turquoise|fracture|shock)/.test(m.name)) m.freezeWorldMatrix();

  const fighters = [];
  let chars = '';
  const makeOne = (ch, sk) => (bodies[ch] && bodies[ch].loaded() ? bodies[ch].get() : makeFighter(scene, B, ch, shadow, spark, sk));
  const reflected = (f) => f.outer.getChildMeshes().filter((m) => !f.light?.has(m)).concat(f.extra || []);      // the light copies instead of the full bodies
  // سایه‌ی شبگرد: یک نسخه‌ی دیگه از همون مدل، سیاه و نیمه‌شفاف (فقط وقتی شبگرد تو مسابقه‌ست)
  const clones = [];             // [{ c: body, ch }]: the two shadows of Shadow, and one double of ice for each ice fighter
  function setFighters(list) {
    trails?.reset();
    for (const f of fighters) { if (arena) arena.unreflect(reflected(f)); f.release(); }
    for (const { c } of clones) c.release();
    clones.length = 0;
    fighters.length = 0;
    for (const p of list) fighters.push(makeOne(p.ch, p.sk | 0));
    if (fighters.length === 2) fighters.forEach((g, i) => { g.rival = fighters[1 - i]; });      // whom Zahhak's serpents look at
    if (arena) for (const f of fighters) arena.reflect(reflected(f));
    if (list.some((p) => p.ch === 'shadow') && bodies.shadow?.loaded()) for (let i = 0; i < 2; i++) { const c = bodies.shadow.get(); c.outer.setEnabled(false); clones.push({ c, ch: 'shadow' }); }      // the finisher has one on each side
    if (bodies.frost?.loaded()) for (const p of list) if (p.ch === 'frost') { const c = bodies.frost.get(); c.outer.setEnabled(false); clones.push({ c, ch: 'frost' }); }
  }
  // سایه‌ی نرم زیر پای هر مبارز (زمین میدان نورش پخته شده و سایه‌ی زنده نمی‌گیره)
  let contacts = null;
  if (ARENA) {
    const blobTex = radialTexture(B, scene, 'blobTex', 128, [[0, [0, 0, 0, 0.85]], [0.5, [0, 0, 0, 0.5]], [1, [0, 0, 0, 0]]]);
    contacts = createContacts(B, scene, blobTex);
  }

  // ---------------- HUD ----------------
  const G = B.GUI;
  const ui = G.AdvancedDynamicTexture.CreateFullscreenUI('hud', true, scene);
  ui.idealHeight = 1080; ui.renderAtIdealSize = false;
  const FONT = 'Vazirmatn, Tahoma, "Noto Sans Arabic", sans-serif';
  const HL = G.Control.HORIZONTAL_ALIGNMENT_LEFT, HR = G.Control.HORIZONTAL_ALIGNMENT_RIGHT, VT = G.Control.VERTICAL_ALIGNMENT_TOP;
  const hud = [];
  for (let i = 0; i < 2; i++) {
    const left = i === 0;
    const al = left ? HL : HR, alOpp = left ? HR : HL;
    const wrap = new G.Rectangle();
    wrap.width = '780px'; wrap.height = '170px'; wrap.thickness = 0;
    wrap.horizontalAlignment = al; wrap.verticalAlignment = VT;
    wrap.left = left ? '50px' : '-50px'; wrap.top = '34px';
    ui.addControl(wrap);
    const frame = new G.Rectangle();
    frame.height = '44px'; frame.width = '780px'; frame.cornerRadius = 4;
    frame.color = '#0a0608'; frame.thickness = 4; frame.background = '#1a0e14';
    frame.verticalAlignment = VT;
    wrap.addControl(frame);
    const trail = new G.Rectangle();
    trail.thickness = 0; trail.background = '#ff3b3b'; trail.height = 1; trail.width = 1; trail.horizontalAlignment = alOpp;
    frame.addControl(trail);
    const fill = new G.Rectangle();
    fill.thickness = 0; fill.background = '#ffd166'; fill.height = 1; fill.width = 1; fill.horizontalAlignment = alOpp;
    frame.addControl(fill);
    const shine = new G.Rectangle();
    shine.thickness = 0; shine.background = 'rgba(255,255,255,0.2)'; shine.height = '34%'; shine.verticalAlignment = VT;
    frame.addControl(shine);
    const name = new G.TextBlock();
    name.color = '#ffffff'; name.fontSize = 34; name.fontFamily = FONT; name.fontWeight = 'bold';
    name.height = '50px'; name.top = '48px'; name.outlineWidth = 5; name.outlineColor = '#000000';
    name.verticalAlignment = VT; name.textHorizontalAlignment = al;
    wrap.addControl(name);
    const winsBox = new G.StackPanel();
    winsBox.isVertical = false; winsBox.height = '34px'; winsBox.top = '54px'; winsBox.width = '90px';
    winsBox.verticalAlignment = VT; winsBox.horizontalAlignment = alOpp;
    wrap.addControl(winsBox);
    const wins = [];
    for (let k = 0; k < 2; k++) {
      const e = new G.Ellipse();
      e.width = '30px'; e.height = '30px'; e.thickness = 3; e.color = '#000000'; e.background = '#333344';
      e.paddingLeft = '4px'; e.paddingRight = '4px';
      winsBox.addControl(e); wins.push(e);
    }
    // نوار قدرت: دو خونه
    const meter = new G.StackPanel();
    meter.isVertical = false; meter.height = '20px'; meter.width = '420px'; meter.top = '104px';
    meter.verticalAlignment = VT; meter.horizontalAlignment = al;
    wrap.addControl(meter);
    const segs = [];
    for (let k = 0; k < 2; k++) {
      const seg = new G.Rectangle();
      seg.width = '210px'; seg.height = '20px'; seg.thickness = 3; seg.color = '#000000'; seg.background = '#1c1630';
      seg.paddingLeft = '3px'; seg.paddingRight = '3px'; seg.cornerRadius = 3;
      const sf = new G.Rectangle();
      sf.thickness = 0; sf.width = 0.001; sf.background = '#7b5cff'; sf.horizontalAlignment = al;
      seg.addControl(sf);
      meter.addControl(seg); segs.push({ seg, sf });
    }
    if (!left) segs.reverse();
    const meterLbl = new G.TextBlock();
    meterLbl.text = ''; meterLbl.color = '#e0d4ff'; meterLbl.fontSize = 24; meterLbl.fontFamily = FONT; meterLbl.fontWeight = 'bold';
    meterLbl.outlineWidth = 4; meterLbl.outlineColor = '#000'; meterLbl.height = '34px'; meterLbl.top = '128px';
    meterLbl.verticalAlignment = VT; meterLbl.textHorizontalAlignment = al;
    wrap.addControl(meterLbl);
    const combo = new G.TextBlock();
    combo.text = ''; combo.color = '#ffd166'; combo.fontSize = 70; combo.fontFamily = FONT; combo.fontWeight = 'bold';
    combo.outlineWidth = 9; combo.outlineColor = '#000000';
    combo.width = '520px'; combo.height = '100px'; combo.top = '-110px';
    combo.horizontalAlignment = al; combo.left = left ? '70px' : '-70px'; combo.textHorizontalAlignment = al;
    ui.addControl(combo);
    hud.push({ left, al, alOpp, wrap, frame, winsBox, meter, fill, trail, name, wins, segs, meterLbl, combo, trailW: 1, shown: {} });
  }
  const timer = new G.TextBlock();
  timer.color = '#ffffff'; timer.fontSize = 84; timer.fontWeight = 'bold'; timer.fontFamily = FONT;
  timer.outlineWidth = 8; timer.outlineColor = '#000000';
  timer.verticalAlignment = VT; timer.top = '18px'; timer.height = '110px';
  ui.addControl(timer);
  // Consolak wordmark under the timer: it is in every picture the TV and the phones show
  const brand = new G.Image('brand', '/shared/wordmark.webp');
  brand.width = '219px'; brand.height = '48px'; brand.alpha = 0.85; brand.stretch = G.Image.STRETCH_UNIFORM;
  brand.verticalAlignment = VT; brand.top = '124px'; brand.isPointerBlocker = false;
  brand.shadowColor = 'rgba(0,0,0,0.9)'; brand.shadowBlur = 10;
  ui.addControl(brand);
  const banner = new G.TextBlock();
  banner.color = '#ffd166'; banner.fontSize = 150; banner.fontWeight = 'bold'; banner.fontFamily = FONT;
  banner.outlineWidth = 14; banner.outlineColor = '#2a0a00';
  banner.shadowColor = 'rgba(255,120,0,0.8)'; banner.shadowBlur = 30; banner.top = '-40px';
  ui.addControl(banner);
  const subBanner = new G.TextBlock();
  subBanner.color = '#ffffff'; subBanner.fontSize = 56; subBanner.fontWeight = 'bold'; subBanner.fontFamily = FONT;
  subBanner.outlineWidth = 8; subBanner.outlineColor = '#000'; subBanner.top = '90px';
  ui.addControl(subBanner);
  // Finisher: two black bars and the name of the scene
  const barTop = [VT, G.Control.VERTICAL_ALIGNMENT_BOTTOM].map((v) => { const r = new G.Rectangle(); r.width = 1; r.height = 0.001; r.thickness = 0; r.background = '#000000'; r.verticalAlignment = v; r.isVisible = false; ui.addControl(r); return r; });
  const title = new G.TextBlock();
  title.color = '#f4e7d0'; title.fontSize = 58; title.fontWeight = 'bold'; title.fontFamily = FONT; title.outlineWidth = 6; title.outlineColor = 'rgba(0,0,0,.8)';
  title.verticalAlignment = G.Control.VERTICAL_ALIGNMENT_BOTTOM; title.height = '90px'; title.top = '-12px'; title.isVisible = false;
  ui.addControl(title);
  let shownAlpha = 1;
  function hudAlpha(a) { if (a === shownAlpha) return; shownAlpha = a; for (const h of hud) { h.wrap.alpha = a; h.combo.alpha = a; } timer.alpha = a; brand.alpha = (phones ? 0.6 : 0.85) * a; }
  // متن‌های شناور («ضدحمله!»، «یخ زد!» …)
  const pops = [];
  for (let i = 0; i < 6; i++) {
    const t = new G.TextBlock();
    t.text = ''; t.fontSize = 54; t.fontFamily = FONT; t.fontWeight = 'bold'; t.outlineWidth = 8; t.outlineColor = '#000';
    t.width = '700px'; t.height = '90px'; t.isVisible = false;
    ui.addControl(t);
    pops.push({ t, life: 0, x: 0, y: 0 });
  }
  let popIdx = 0;
  // Where the HUD goes. On a TV it uses the whole width. On phones the pad's L1 and R1 are in the top corners and its
  // pause button is under the timer (controllers/duel/phones.css), so everything moves between them, in one smaller row.
  function layoutHud() {
    const px = (n) => n + 'px';
    for (const h of hud) {
      const out = h.left ? 1 : -1;
      h.wrap.horizontalAlignment = phones ? G.Control.HORIZONTAL_ALIGNMENT_CENTER : h.al;
      h.wrap.left = px(out * (phones ? -353 : 50)); h.wrap.top = phones ? '36px' : '34px';
      h.wrap.width = h.frame.width = phones ? '540px' : '780px';
      h.frame.height = phones ? '34px' : '44px';
      h.name.fontSize = phones ? 30 : 34; h.name.top = phones ? '34px' : '48px';
      h.name.width = phones ? '260px' : 1; h.name.horizontalAlignment = h.al;
      h.winsBox.top = phones ? '42px' : '54px';
      h.meter.width = phones ? '180px' : '420px'; h.meter.height = phones ? '18px' : '20px'; h.meter.top = phones ? '50px' : '104px';
      h.meter.horizontalAlignment = phones ? h.alOpp : h.al; h.meter.left = px(phones ? out * -96 : 0);
      for (const { seg } of h.segs) { seg.width = phones ? '90px' : '210px'; seg.height = h.meter.height; }
      h.meterLbl.top = phones ? '76px' : '128px';
      h.combo.left = px(out * (phones ? 300 : 70)); h.combo.top = phones ? '-190px' : '-110px';
      h.shown = {};
    }
    timer.fontSize = phones ? 76 : 84; timer.top = phones ? '8px' : '18px'; timer.height = phones ? '100px' : '110px';
    // On phones the pad's pause button is under the timer, so the wordmark goes to the bottom middle (above the frame code)
    brand.verticalAlignment = phones ? G.Control.VERTICAL_ALIGNMENT_BOTTOM : VT;
    brand.top = phones ? '-84px' : '124px'; brand.width = phones ? '164px' : '219px'; brand.height = phones ? '36px' : '48px';
    brand.alpha = phones ? 0.6 : 0.85;
    banner.fontSize = phones ? 130 : 150;
  }
  layoutHud();
  const setText = (tb, v) => { if (tb.text !== v) tb.text = v; };
  const en = opts.lang === 'en';
  const fa = (n) => Number(n).toLocaleString(en ? 'en' : 'fa-IR');
  const project = (x, y) => {
    const v = B.Vector3.Project(new B.Vector3(x, y, 0), B.Matrix.Identity(), scene.getTransformMatrix(), cam.viewport.toGlobal(W, H));
    return { x: (v.x / W - 0.5) * 1080 * W / H, y: (v.y / H - 0.5) * 1080 };
  };
  function showPop(f) {
    const p = pops[popIdx++ % pops.length];
    const sc = project(f.x, f.y || 2.1);
    p.t.text = f.text; p.t.color = f.color || '#ffd166';
    p.x = clamp(sc.x, -700, 700); p.y = clamp(sc.y - 40, -300, 300);
    p.t.left = p.x + 'px'; p.t.top = p.y + 'px';
    p.t.isVisible = true; p.life = 60; p.t.alpha = 1;
  }

  // ---------------- رندر هر فریم ----------------
  let lastNow = performance.now();
  let lastFx = 0;
  const camPos = new B.Vector3(0, 1.6, -6.5), camTgt = new B.Vector3(0, 1.1, 0);
  const curTgt = new B.Vector3(0, 1.1, 0);
  let lightK = 1, edge = 1, hall = 1, kick = 0, bars = 0, lastCut = -1, wasCin = false, punchX = 0, punchY = 0, roll = 0;
  const TINT0 = [1, 1, 1], tint = [1, 1, 1];
  // A heavy blow pushes the camera the way it went
  function punch(f, k) { const o = f.o === undefined ? 0 : f.x > camTgt.x ? 1 : -1; punchX += 0.05 * k * o; punchY -= 0.03 * k; }

  function render(s) {
    if (!s) return;
    const nowMs = performance.now();
    const dtFrames = clamp((nowMs - lastNow) / (1000 / 60), 0.5, 4);
    lastNow = nowMs;
    const now = nowMs / 1000;

    const charKey = s.p.map((p) => p.ch + (p.sk | 0)).join();
    if (charKey !== chars) {
      chars = charKey;
      setFighters(s.p);
    }
    if (fire) { fire.hue(0); fire.begin(dtFrames / 60, cam.position); redlight.begin(dtFrames / 60, cam.position); bluelight.begin(dtFrames / 60, cam.position); goldlight.begin(dtFrames / 60, cam.position); moonlight.begin(dtFrames / 60, cam.position); gravelight.begin(dtFrames / 60, cam.position); earth.begin(cam.position); wind.begin(cam.position); ice.begin(dtFrames / 60, cam.position); if (arena) arena.burn(fire); }
    s.p.forEach((p, i) => {
      const g = fighters[i];
      g.update(p, now, dtFrames, s.p[1 - i], s.cin, i, s.pr);
      // Hit stop: the one who was hit shudders while everything stands still
      if (s.fz && p.fl > 0 && !p.hd) g.outer.position.x += Math.sin(nowMs * 0.11) * 0.022;
    });
    if (fire) fire.hue(0);
    const sent = clones.length ? { shadow: doubles(s), frost: ice ? iceDoubles(s) : [] } : null;
    clones.forEach(({ c, ch }, i) => {
      const cs = sent[ch].shift();
      if (c.outer.isEnabled(false) !== !!cs) { c.outer.setEnabled(!!cs); for (const m of c.extra) m.setEnabled(!!cs); }
      if (!cs) return;
      c.update(cs.s, now, dtFrames, s.p[1 - cs.o], null, 2 + i);
      c.outer.position.z += cs.z;
      // دنباله‌ی دود سیاه پشت سایه: عقب‌تر از بدن و پشتش، که پاهاش معلوم باشن
      if (fire && ch === 'shadow' && (cs.s.dbl.id === 'sd_run' || cs.s.dbl.id.startsWith('sd_shade'))) for (let j = 0; j < 4; j++) fire.flame('shade', cs.s.x - cs.s.f * (0.62 + j * 0.2), 0.5 + j * 0.28, 0.3 + cs.z, -cs.s.f, 0.15, 0, 1.0 - j * 0.12, 0, 0.1, 0, fire.frame() + j * 11 + i * 31, 0.8 * cs.s.ghost, j & 1);
    });
    elements?.(s);
    const red = s.p.find((p) => p.ch === 'shadow');
    if (fire) fire.hue(red && red.sk);
    sceneFx?.(s);
    grabFx?.(s, fighters);
    if (trails) s.p.forEach((p, i) => trails.update(i, fighters[i], p, p.st === 'atk' ? moveData(p.ch, p.mv) : null, dtFrames, cam.position));
    impacts.update(dtFrames);
    if (contacts) s.p.forEach((p, i) => contacts(i, fighters[i], p));

    // ---- جلوه‌های جدید ----
    const maxN = s.fx.length ? s.fx[s.fx.length - 1].n : 0;
    if (maxN < lastFx) lastFx = 0;                 // بازی جدید شروع شده
    for (const f of s.fx) {
      if (f.n <= lastFx) continue;
      const iceAtk = f.ch === 'frost', dark = f.ch === 'shadow', archer = f.ch === 'arash', veiled = f.ch === 'hashashin', azure = f.ch === 'sohrab', silk = (f.ch === 'zahhak' || azure) && f.fire, stone = f.ch === 'rostam', gilt = archer && f.fire || stone && s.p.some((p) => p.ch === 'rostam' && GOLDEN.has(p.mv)), gale = f.ch === 'sohrab', close = f.near ? 0.45 : 1;      // a grab is filmed from close by: smaller flashes keep the bodies visible
      if (fire && dark) {
        if (f.k === 'vanish' || f.k === 'appear') fire.smoke(f.x, f.y, 1.05, f.k === 'vanish' ? 1 : 2);
        else if (f.k === 'hit' || f.k === 'heavy' || f.k === 'slam') fire.smoke(f.x, f.k === 'slam' ? 0.25 : f.y, f.k === 'hit' ? 0.45 : f.k === 'heavy' ? 0.8 : 1.15);
      }
      if (fire && f.k === 'fade') { fire.smoke(f.x, f.y, dark ? 0.9 : 0.5); if (dark) fire.ash(f.x - Math.sign(f.x - s.p.find((p) => p.ch === 'shadow').x) * 0.3, 0.1, f.y < 0.6 ? 0.7 : 1.7, 0, 40, 0.5, 2.6); }      // a ghost comes apart: poof
      if (silk) { if (f.k === 'hit' || f.k === 'heavy') (azure ? bluelight : redlight).burst(f.x, f.y, (f.k === 'heavy' ? 0.85 : 0.5) * (0.6 + 0.4 * close), f.o === undefined ? 0 : f.x > camTgt.x ? 1 : -1); }
      else if (gilt && fire) { if (f.k === 'hit' || f.k === 'heavy') goldlight.burst(f.x, f.y, (f.k === 'heavy' ? 0.85 : 0.5) * (0.6 + 0.4 * close), f.o === undefined ? 0 : f.x > camTgt.x ? 1 : -1); }
      else if (fire && f.fire && (f.k === 'hit' || f.k === 'heavy')) fire.puff(f.x, f.y, f.k === 'heavy' ? 0.85 : 0.6);
      if (ice && iceAtk) {      // ice belongs to one fighter only
        const dir = f.o === undefined ? Math.sign(f.x - s.p[iceAtk && s.p[0].ch === 'frost' ? 0 : 1].x) : 0;
        if (iceAtk && (f.k === 'hit' || f.k === 'heavy')) ice.hit(f.x, f.y, dir, (f.k === 'heavy' ? 1 : 0.4) * close);
        else if (f.k === 'chips') ice.hit(f.x, f.y, 0, 1.5 * close);
        else if (f.k === 'shatter') ice.shatter(f.x);
        else if (f.k === 'freeze') ice.cloud(f.x, 1, 0.4, 45, 0.25);
        else if (f.k === 'slam') {
          // کوبیدن روی زمین: یخ از زیر بدنش بیرون می‌زنه
          for (let i = 0; i < 13; i++) { const a = i / 13 * PI * 2, big = Math.sin(a) > 0; ice.spike(f.x + f.dir * 0.35 + Math.cos(a) * 0.62, Math.sin(a) * 0.42, (big ? 0.32 : 0.14) + Math.random() * 0.2, 0.17, Math.cos(a) * 0.7, 0.75 + Math.random() * 0.3, Math.random() * 0.05); }
          ice.floe('slam', f.x, f.x + f.dir * 0.7, 0.7, 0.5, 0.8); ice.shards(f.x + f.dir * 0.3, 0.15, 16, 2.8, 0, 1, 0.3); ice.cloud(f.x + f.dir * 0.3, 0.3, 0.5, 45, 0.2);
        }
      }
      switch (f.k) {
        case 'hit': spawnBurst(gilt ? 'gold' : silk ? azure ? 'azure' : 'silk' : f.fire ? 'fire' : iceAtk ? 'hitIce' : dark ? 'hitShade' : 'hit', f.x, f.y, false, close); break;
        case 'heavy': spawnBurst(gilt ? 'heavyGold' : silk ? azure ? 'heavyAzure' : 'heavySilk' : f.fire ? 'fire' : iceAtk ? 'heavyIce' : dark ? 'heavyShade' : 'heavy', f.x, f.y, true, close); punch(f, 1); break;
        case 'block': guardBurst(f); break;
        case 'slam': impacts.slam(f.x, 0.8, dark ? [0.5, 0.51, 0.56] : azure ? [0.14, 0.5, 1.6] : silk ? [1.5, 0.14, 0.18] : stone || archer ? [1.5, 0.85, 0.14] : veiled ? [0.9, 0.86, 0.7] : iceAtk ? [0.5, 1, 1.6] : [1.4, 0.7, 0.3]); spawnBurst(iceAtk ? 'shatter' : 'dust', f.x, f.y); punch(f, 1.2); break;
        case 'break': { const c = auraOf(f); impacts.hit(f.x, f.y, 1.3, c); impacts.slam(f.x, 0.9, c); guardBurst(f); punch(f, 1); break; }
        case 'shatter': case 'freeze': spawnBurst(iceAtk ? 'shatter' : 'dust', f.x, f.y); break;
        case 'chips': spawnBurst(iceAtk ? 'hitIce' : dark ? 'hitShade' : 'hit', f.x, f.y); break;
        case 'text': showPop(f); break;
        case 'ult': {
          ultHalo.material.emissiveColor = iceAtk ? new B.Color3(.18,.8,1.5) : dark ? new B.Color3(.10,.102,.112) : f.ch === 'zahhak' ? new B.Color3(1.2, .06, .1) : stone || archer ? new B.Color3(1.2, .68, .1) : gale ? new B.Color3(.08, .4, 1.3) : veiled ? new B.Color3(.85, .8, .62) : new B.Color3(1, 0.45, 0.1);
          ultHalo.position.set(f.x, 1.2, -0.3); ultHalo.setEnabled(true); ultLife = 40;
          break;
        }
        case 'vanish': case 'appear':
          if (dark) break;
          if (veiled) { smokeBall(earth, f.x, 0.25, 0.9); break; }
          if (iceAtk && ice) { ice.shatter(f.x); break; }
          spawnBurst('flame', f.x, f.y); if (fire) fire.puff(f.x, f.y, 1); break;
        case 'dust': spawnBurst('dust', f.x, 0.08); impacts.slam(f.x, 0.1, [0.32, 0.27, 0.22]); break;
      }
    }
    lastFx = Math.max(lastFx, maxN);

    for (const bb of bursts) if (bb.life > 0) {
      bb.life -= dtFrames;
      bb.flash.scaling.setAll(bb.size * (1 + (6 - bb.life) * 0.22));
      bb.fm.alpha = Math.max(0, bb.life / 6);
      if (bb.life <= 0) bb.flash.isVisible = false;
    }
    if (ultLife > 0) {
      ultLife -= dtFrames * (s.fz ? 0.5 : 1);
      ultHalo.scaling.setAll(1.2 + (40 - ultLife) * 0.05);
      ultHalo.material.alpha = s.cin ? 0 : Math.max(0, ultLife / 40) * 0.5;
      if (ultLife <= 0) ultHalo.setEnabled(false);
    }
    // ---- پرتابه‌ها ----
    // یخ: تیر، قندیل، تبر · سایه: گوی روح، داس · یخ خزنده: بلورهایی که پشت سر هم از زمین درمیان · سایه‌ی شبگرد: مدل خودش
    const ICY = { iceshot: 1.1, icicle: 0.62, airaxe: 1.35 }, OWN = { hoop: 1, ...(BODIES ? { knife: 1 } : {}), creep: 1, ...(BODIES ? { arrow: 1, lowarrow: 1, skyarrow: 1, dawnarrow: 1, rainarrow: 1, leaparrow: 1, airarrow: 1 } : {}) };
    const thrown = ice ? s.pr.filter((pr) => !ICY[pr.k] && !OWN[pr.k] && !PROJ[pr.k]?.own) : s.pr;
    if (ice) for (const pr of s.pr) {
      if (ICY[pr.k]) { ice.dart(pr.x, pr.y, 0, pr.f, ICY[pr.k], pr.k === 'airaxe' ? now * 26 : now * 14, ICY[pr.k]); ice.chill(pr.x - pr.f * 0.2, pr.y, 0, 0.12, 12); }
      if (pr.k === 'creep' && pr.a !== creepAge[pr.o]) {
        creepAge[pr.o] = pr.a;
        if (pr.a % 2 === 0) ice.spike(pr.x + (Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.4, 0.22 + Math.random() * 0.28, 0.13, pr.f * (0.2 + Math.random() * 0.3), 0.45);
        ice.chill(pr.x, 0.15, 0, 0.3, 5);
      }
    }
    while (projs.length < thrown.length) projs.push(projVisual());
    projs.forEach((o, i) => {
      const pr = thrown[i];
      const on = !!pr;
      if (o.root.isEnabled() !== on) { o.root.setEnabled(on); if (on) o.trail.start(); else o.trail.stop(); }
      if (!pr) return;
      const cold = icy(pr), ex = pr.k.indexOf('EX') > 0;
      if (o.type !== pr.k) {
        o.type = pr.k;
        o.shard.setEnabled(cold); o.fireball.setEnabled(!cold && !fire);
        const c = cold ? new B.Color3(0.45, 0.85, 1) : new B.Color3(1, 0.45, 0.08);
        o.h.material.emissiveColor = c;
        o.trail.color1 = new B.Color4(c.r, c.g, c.b, 1); o.trail.color2 = new B.Color4(1, 1, 1, 0.7);
        o.trail.colorDead = new B.Color4(c.r * 0.3, c.g * 0.2, c.b * 0.2, 0);
        o.trail.minSize = cold ? 0.05 : 0.12; o.trail.maxSize = cold ? 0.16 : 0.34;
        o.trail.gravity = new B.Vector3(0, cold ? -1 : 1.5, 0);
        // گوی آتش خودش شعله‌ی واقعی داره؛ ذره‌های تار لازم نیست
        o.trail.emitRate = !cold && fire ? 0 : 180;
        o.h.material.alpha = !cold && fire ? 0.35 : 0.85;
        o.root.scaling.setAll(ex ? 1.45 : 1);
      }
      o.root.position.set(pr.x, pr.y, 0);
      o.shard.rotation.x = now * 12;
      o.shard.scaling.x = 2.6 * pr.f;
      if (!cold) o.fireball.scaling.setAll(1 + Math.sin(now * 35) * 0.1);
      if (!cold && fire) fire.fireball(pr.x, pr.y, pr.f, ex, pr.a);
    });
    if (ice) ice.end(dtFrames / 60);
    if (fire) { fire.end(); redlight.end(dtFrames / 60); bluelight.end(dtFrames / 60); goldlight.end(dtFrames / 60); moonlight.end(dtFrames / 60); gravelight.end(dtFrames / 60); earth.end(dtFrames / 60); wind.end(dtFrames / 60); }

    // ---- نورها: تاریک شدن صحنه موقع ضربه‌ی نهایی ----
    const L = sceneLight(s.cin), dim = L ? L.dim : s.zm > 0.6 ? 0.45 : 1;
    lightK = lerp(lightK, dim, 1 - Math.pow(0.85, dtFrames));
    // A dark fighter's grab gets a stronger light from behind and a darker arena, so the bodies stand out
    const own = s.p.find((p) => p.st === 'throwing' && grabOf(p)?.light), G = own && grabOf(own).light;
    edge = lerp(edge, G ? G.edge : 1, 1 - Math.pow(0.88, dtFrames)); hall = lerp(hall, G ? G.hall : 1, 1 - Math.pow(0.88, dtFrames));
    hemi.intensity = LIGHTS.hemi * (0.35 + 0.65 * lightK); key.intensity = LIGHTS.key * (0.55 + 0.45 * lightK); rim.intensity = LIGHTS.rim * (1.15 - 0.15 * lightK) * edge;
    // In a finisher the light behind the fighters takes the colour of the element
    for (let i = 0; i < 3; i++) tint[i] = lerp(tint[i], (L ? L.tint : TINT0)[i], 0.12);
    rim.diffuse.set(RIM0.r * tint[0], RIM0.g * tint[1], RIM0.b * tint[2]);
    if (arena) arena.update(now, lightK * hall);
    if (billboard) billboard.update(now, lightK * hall, (s.p[0].x + s.p[1].x) / 2);
    for (const br of braziers) {
      const f = 0.85 + Math.sin(now * 13 + br.seed) * 0.08 + Math.sin(now * 29 + br.seed * 2) * 0.06;
      br.light.intensity = 0.9 * f * lightK;
      br.h.scaling.setAll(0.9 + f * 0.2);
    }

    // ---- دوربین ----
    const [a, b] = s.p;
    let kf = 1 - Math.pow(0.86, dtFrames);
    let shot = null;
    if (s.cin) {
      shot = sceneCamera(s.cin, camPos, camTgt);
      // A cut jumps; inside a shot the camera glides
      if (shot.cut !== lastCut && shot.cut >= 0) { cam.position.copyFrom(camPos); curTgt.copyFrom(camTgt); roll = shot.roll; }
      lastCut = shot.cut;
      kf = 1 - Math.pow(0.72, dtFrames);
    } else if ([a, b].some((g) => g.st === 'throwing' && grabOf(g).shots && g.gl === grabOf(g).len)) {
      shot = grabCamera(a.st === 'throwing' ? a : b, camPos, camTgt, a.st === 'throwing' ? b : a);
    } else if (s.ph === 'intro') {
      const t = ease(s.pt / 100);
      camTgt.set(0, 1.2, 0);
      camPos.set(lerp(-3.5, 0, t), lerp(3.2, 1.75, t), lerp(-3.2, -(4.6 + Math.abs(a.x - b.x) * 0.55), t));
      kf = 0.2;
    } else {
      const mid = (a.x + b.x) / 2;
      const dist = Math.abs(a.x - b.x);
      const top = (p) => (p.st === 'atk' && moveData(p.ch, p.mv)?.sky ? 0 : p.y + clamp(p.y, 0, 1) * 3 * ((CHARS[p.ch].size || 1) - 1)), maxY = Math.max(top(a), top(b));      // a big one in the air needs more room above him; who leaps out of the picture (`sky`) is not followed
      const zm = s.zm || 0;
      let focusX = clamp(mid, -2.4, 2.4);
      const caller = [a, b].find((p) => p.st === 'atk' && moveData(p.ch, p.mv)?.ult === 'call' && p.t < 60), wide = caller ? ease((caller.t - 2) / 10) : 0;      // who is called comes from behind the rival: the picture opens to that side
      if (wide) focusX += caller.f * 1.5 * wide;
      if (s.ph === 'ko' || s.ph === 'over') {
        const loser = a.st === 'ko' ? a : b.st === 'ko' ? b : null;
        if (loser) focusX = lerp(focusX, loser.x, 0.4);
      }
      camTgt.set(focusX, 1.12 + maxY * 0.62 - zm * 0.1, 0);
      camPos.set(camTgt.x * 0.92, 1.72 + maxY * 0.36 - zm * 0.45, -Math.min(8.3, 4.6 + dist * 0.55 + 1.5 * wide) * (1 - zm * 0.3 * (1 - wide)));        // عقب‌تر از ۸.۵ متر پشت دیوار میدانه
    }
    cam.position.x = lerp(cam.position.x, camPos.x, kf);
    cam.position.y = lerp(cam.position.y, camPos.y, kf);
    cam.position.z = lerp(cam.position.z, camPos.z, kf);
    curTgt.x = lerp(curTgt.x, camTgt.x, kf); curTgt.y = lerp(curTgt.y, camTgt.y, kf); curTgt.z = lerp(curTgt.z, camTgt.z, kf);
    if (!s.cin) lastCut = -1;
    // Back from the scene at once, without flying through the arena
    if (wasCin && !s.cin) { cam.position.set(camPos.x * 0.6 + cam.position.x * 0.4, camPos.y, camPos.z * 0.85); curTgt.copyFrom(camTgt); }
    wasCin = !!s.cin;
    punchX *= Math.pow(0.8, dtFrames); punchY *= Math.pow(0.8, dtFrames);
    cam.position.x += punchX * 0.5; cam.position.y += punchY * 0.5;
    if (s.sk > 0) {
      const amp = s.sk * (s.cin ? 0.06 : 0.1);
      cam.position.x += (Math.random() - 0.5) * amp; cam.position.y += (Math.random() - 0.5) * amp;
    }
    cam.setTarget(curTgt);
    if (phones && !s.cin) cam.rotation.x += 0.085;                  // look a little lower: the fighters stand above the buttons
    roll = lerp(roll, shot ? shot.roll : 0, 1 - Math.pow(0.8, dtFrames)); if (Math.abs(roll) > 0.0005) cam.rotation.z += roll;
    levelCamera(B, cam);
    if (cinematic) {
      // Lens kick: a short colour split and a slight push-in that follow the hit shake and finisher zoom
      kick = Math.max(kick * Math.pow(0.86, dtFrames), s.sk || 0, s.cin ? 0.35 : 0);
      pp.chromaticAberration.aberrationAmount = 34 * kick;
      cam.fov = 0.72 - 0.05 * kick;
    } else if (cam.fov !== 0.72) cam.fov = 0.72;

    // ---- Finisher: black bars, the name of the scene, no HUD ----
    bars = lerp(bars, s.cin ? 1 : 0, 1 - Math.pow(0.84, dtFrames)); if (bars < 0.004) bars = 0;
    for (const b of barTop) { b.isVisible = bars > 0; b.height = Math.max(0.001, 0.105 * bars); }
    hudAlpha(1 - bars);
    const showName = s.cin && s.cin.t < 74;
    title.isVisible = !!showName; if (showName) { setText(title, sceneName(s.cin.k, en)); title.alpha = clamp(s.cin.t / 10, 0, 1) * clamp((74 - s.cin.t) / 14, 0, 1); }

    // ---- HUD ----
    s.p.forEach((p, i) => {
      const h = hud[i];
      const w = clamp(p.hp / 100, 0, 1);
      if (h.shown.hp !== p.hp) {
        h.shown.hp = p.hp;
        h.fill.width = Math.max(0.001, w);
        h.fill.background = w > 0.5 ? '#ffd166' : w > 0.25 ? '#ff9f43' : '#ff4d5e';
      }
      if (h.trailW > w) { if (!s.fz) h.trailW = Math.max(w, h.trailW - 0.005 * dtFrames); h.trail.width = Math.max(0.001, h.trailW); }
      else if (h.trailW < w) { h.trailW = w; h.trail.width = Math.max(0.001, w); }
      const label = phones ? p.n : `${p.n}  ·  ${en ? p.ch.toUpperCase() : CHARS[p.ch].name}`;
      if (h.shown.n !== label) { h.shown.n = label; h.name.text = label; h.name.color = p.c; }
      if (h.shown.s !== p.s) { h.shown.s = p.s; h.wins.forEach((e, k) => { e.background = k < p.s ? '#ffd166' : '#333344'; }); }
      const m = Math.round(p.m);
      if (h.shown.m !== m) {
        h.shown.m = m;
        h.meter.isVisible = m >= 0;                // یخ‌زاد و شبگرد نوار قدرت ندارن
        h.segs.forEach((sg, k) => {
          const v = clamp((m - k * 100) / 100, 0, 1);
          sg.sf.width = Math.max(0.001, v);
          sg.sf.background = v >= 1 ? '#c4a8ff' : '#6a4fd8';
          sg.seg.color = v >= 1 ? '#e8dcff' : '#000000';
        });
        setText(h.meterLbl, p.m >= 200 ? (en ? 'L1 · Finisher ready!' : 'ضربه‌ی نهایی آماده! · L1') : '');
      }
      setText(h.combo, p.cb >= 2 ? fa(p.cb) + (en ? ' hits!' : ' ضربه!') : '');
    });
    setText(timer, s.tm == null ? '∞' : fa(s.tm));      // تمرین: بی‌وقت
    setText(banner, s.msg || '');
    setText(subBanner, s.sub || '');
    for (const p of pops) if (p.life > 0) {
      p.life -= dtFrames;
      p.t.top = (p.y - (60 - p.life) * 1.4) + 'px';
      p.t.alpha = clamp(p.life / 20, 0, 1);
      if (p.life <= 0) p.t.isVisible = false;
    }

    engine.beginFrame();
    scene.render();
    engine.endFrame();
  }

  // ---------- گرم کردن ----------
  // اولین باری که یه ماده کشیده می‌شه شیدرش کامپایل می‌شه (روی گوشی تا چند ثانیه). قبل از شروع مسابقه
  // هر دو مبارز چند بار در صحنه‌ی پنهان کشیده می‌شن تا کسی وسط راند اول غیب نباشه.
  let closed = false;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let stop = false;                                // صحنه بسته شد یا مسابقه‌ی واقعی شروع شد
  // A move that shows the fighter's own effects, and its frame
  const WARM = { ember: ['lash', 20], frost: ['shot', 12], shadow: ['portal', 22], kaveh: ['hurl', 20], zahhak: ['cjab', 6, 'ult', 24], rostam: ['quake', 30, 'ult', 30], sohrab: ['wheel', 22], arash: ['dawn', 38], hashashin: ['vow', 24] };
  const calm = () => { ice?.calm(); fire?.calm(); redlight?.calm(); bluelight?.calm(); goldlight?.calm(); moonlight?.calm(); gravelight?.calm(); earth?.calm(); wind?.calm(); };
  let warming = 0;
  async function warmUp() {
    const me = ++warming, off = () => stop || me !== warming;
    if (arena) await arena.ready.catch(() => {});
    for (const k in bodies) await bodies[k].ready.catch((e) => console.warn('fighter model', k, e));
    if (off()) return;
    const t0 = performance.now();
    const p = (ch, x, f, sk) => ({ ch, sk, x, y: 0, f, st: 'intro', t: 30, mv: null, hp: 100, m: 0, s: 0, cb: 0, fl: 0, n: '', c: '#fff' });
    const pairs = cast ? [cast] : [['kaveh', 'ember'], ['zahhak', 'ember'], ['rostam', 'ember'], ['sohrab', 'ember'], ['arash', 'ember'], ['hashashin', 'ember'], ['ember', 'shadow'], ['ember', 'frost']].filter((c) => c.every((id) => bodies[id]));
    const snap = { ph: 'fight', pt: 0, p: [], pr: [], fx: [], tm: 90, sk: 0, zm: 0, msg: '', sub: '' };
    // fl: رنگ پوشش لحظه‌ی ضربه هم شیدر خودش رو داره
    const settle = async (limit, [a, b]) => {
      const both = snap.p = [p(a, -1, 1, 0), p(b, 1, -1, +(a === b))];
      // جلوه‌هایی که شیدر خودشون رو دارن هم گرم بشن: زنجیر، تیر یخ، پوسته‌ی یخ و خرده‌یخ
      const pose = (k) => {
        for (const f of both) {
          const w = WARM[f.ch];
          const j = w?.[2] && n % 6 === 2 ? 2 : 0;      // the second thing to see comes every other time (Rostam's horse)
          Object.assign(f, k === 1 && w ? { st: 'atk', mv: w[j], t: w[j + 1] } : k === 2 ? { st: 'frozen', mv: null, t: 20, fr: 10 } : { st: 'intro', mv: null, t: 30 });
          f.fl = k & 1;
        }
        snap.pr = k === 1 ? both.flatMap((f, o) => (f.ch === 'shadow' ? [{ k: 'clone', o, x: 0, y: 1, f: f.f, a: 20, e: 14 }] : [])) : [];      // a ghost that fades: see-through cloth has a shader of its own
        if (ice) ice.warm();
        if (fire) fire.smoke(0, 1, 0.5, 1);
        render(snap);
      };
      let n = 0;
      do { pose(n++ % 3); await wait(60); } while (!off() && performance.now() - t0 < limit && (n < 6 || !scene.isReady()));
      if (!off()) for (const k of [1, 2, 0]) pose(k);
    };
    for (const c of pairs) if (!off()) await settle(14000, c);
    // شیدرهای کمترین کیفیت هم از قبل ساخته بشن تا اگه وسط مسابقه کیفیت کم شد، کسی غیب نشه
    if (!off() && pp && FIXED === null && quality > 0) { const q = quality; applyQuality(0); for (const c of pairs) if (!off()) await settle(17000, c); if (!closed) applyQuality(q); }
    if (!stop) calm();
    console.log('duel warm-up', Math.round(performance.now() - t0), 'ms');
  }

  const codeColorOn = new B.Color4(1, 1, 1, 1), codeColorOff = new B.Color4(0, 0, 0, 1);
  function drawCode(n) {
    const rects = frameCodeRects(n, W, H);
    for (const r of rects) {
      engine.enableScissor(r.x, H - r.y - r.h, r.w, r.h);
      engine.clear(r.on ? codeColorOn : codeColorOff, true, false, false);
    }
    engine.disableScissor();
  }

  // Another match in the same arena: only the bodies change. preload() with the new fighters comes first.
  let changing = null;
  async function changeFighters(list) {
    stop = true;
    await changing;
    if (closed) return;
    trails?.reset();
    calm();
    for (const f of fighters) { if (arena) arena.unreflect(reflected(f)); f.release(); }
    for (const { c } of clones) c.release();
    clones.length = 0;
    fighters.length = 0; chars = '';
    cast = list?.length ? list : null;
    const second = !cast || cast[0] === cast[1];
    for (const id in bodies) if (cast && !cast.includes(id) || second && !bodies[id].second) { bodies[id].dispose(); delete bodies[id]; }
    const kept = { ...bodies };
    dress(kept);
    stop = false;
    await warmUp();
  }

  return {
    // The first real picture may come before the warm-up is through: what it left in the air (ice, smoke, a flame) is taken away here
    render(s) { if (changing) return; if (!stop) { stop = true; calm(); } render(s); },
    changeFighters(list) { return (changing = changeFighters(list).finally(() => { changing = null; })); },
    ready: warmUp().catch((e) => console.warn('warm-up', e)),
    drawCode,
    // What the billboard shows in this match (web/shared/ads.js); null: Consolak's own picture. Until the first call there is none
    // holders: two fighters who are not in this match; without them the view picks two and keeps them as long as it can
    setBillboard: async (item, holders) => {
      const fighting = cast || [];
      if (holders?.length) holding = holders.filter((id) => HOLDERS[id]);
      else if (!holding.length || holding.some((id) => fighting.includes(id))) holding = pickHolders(Object.keys(HOLDERS), fighting);
      return billboard?.show(item, holding);
    },
    // Same scene, other screen: the picture's size, and phones or TV. Draw a frame after it.
    setLayout(o) {
      W = o.width; H = o.height; phones = !!o.phones;
      engine.setSize(W, H);
      layoutHud();
    },
    quality: () => (pp ? quality : -1),
    lowerQuality: () => setQuality(quality - 1),
    raiseQuality: () => setQuality(quality + 1),
    destroy() { stop = closed = true; billboard?.dispose(); scene.dispose(); engine.dispose(); },
  };
}
