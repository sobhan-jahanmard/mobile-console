// What the fighters share: buttons, the plain blows and the helpers of their tables. Only the tables of one fighter are his own (roster/<id>.js).
// Change nothing here for one fighter's sake: copy the row into his file and change it there.
export const BTN = { FP: 1, BP: 2, FK: 4, BK: 8, BLOCK: 16, THROW: 32, POWER: 64 };
const { BP, BK, FP, FK } = BTN;
export const METER_MAX = 200;
export const FINISHER = { s: 12, a: 34, r: 28, ult: 'rush', cost: METER_MAX, inv: [0, 18] };

// ---------------- حرکات ----------------
// s: شروع ، a: فعال ، r: برگشت (فریم) · h: ارتفاع ضربه — high (از روی نشسته رد می‌شه) ، mid ،
// low (باید نشسته دفاع کرد) ، over/air (باید ایستاده دفاع کرد) · hs/bs: گیجی بعد از خوردن/دفاع
// k: دکمه‌ی این ضربه وسط رشته (دو بیت = دو دکمه با هم) · crouch: بدن پایینه · around: دو طرف رو می‌زنه
// up: the frame a `rise` leaves the floor, when that is before it hits · about: the frame he turns round in the air
// hits: فریم‌هایی که ضربه‌ی بعدی همون حرکت باز می‌شه · hang: تا این فریم تو هوا می‌مونه · dive: سرعت شیرجه
export const COMMON = {
  jab:     { s: 6,  a: 3, r: 10, dmg: 3,  reach: [0.2, 1.0],  h: 'high', hs: 14, bs: 8,  push: 0.6 },
  cross:   { s: 8,  a: 3, r: 14, dmg: 6,  reach: [0.2, 1.08], h: 'high', hs: 16, bs: 10, push: 0.9 },
  kick:    { s: 9,  a: 3, r: 16, dmg: 7,  reach: [0.25, 1.3], h: 'mid',  hs: 17, bs: 11, push: 1.2 },
  round:   { s: 12, a: 4, r: 20, dmg: 9,  reach: [0.3, 1.42], h: 'mid',  hs: 19, bs: 12, push: 1.6, vx: 1.2, heavy: true },
  cjab:    { s: 5,  a: 3, r: 10, dmg: 3,  reach: [0.2, 0.95], h: 'mid',  hs: 13, bs: 7,  push: 0.5, crouch: true },
  upper:   { s: 9,  a: 4, r: 28, dmg: 12, reach: [0.15, 0.98], h: 'mid', hs: 0,  bs: 16, push: 0.4, kd: 'launch', crouch: true, heavy: true },
  lowkick: { s: 7,  a: 3, r: 12, dmg: 4,  reach: [0.25, 1.25], h: 'low', hs: 14, bs: 8,  push: 0.6, crouch: true },
  sweep:   { s: 11, a: 4, r: 26, dmg: 7,  reach: [0.25, 1.4], h: 'low',  hs: 0,  bs: 14, push: 0.6, kd: 'trip', crouch: true, heavy: true },
  hammer:  { s: 16, a: 3, r: 16, dmg: 8,  reach: [0.2, 1.05], h: 'over', hs: 18, bs: 12, push: 0.9, heavy: true },
  apunch:  { s: 4,  a: 7, r: 0,  dmg: 6,  reach: [0.15, 0.95], h: 'air', hs: 15, bs: 9,  push: 0.7, air: true },
  akick:   { s: 6,  a: 9, r: 0,  dmg: 9,  reach: [0.2, 1.15],  h: 'air', hs: 17, bs: 10, push: 1.0, air: true },
  dashatk: { s: 6,  a: 4, r: 16, dmg: 9,  reach: [0.2, 1.2],   h: 'mid', hs: 18, bs: 12, push: 1.6, vx: 2.5 },
  throw:   { s: 5,  a: 3, r: 22, reach: [0, 0.95], throw: true },
};

// یخ‌زاد و شبگرد: ضربه‌های مشترک (عددهای سند حرکت‌ها؛ ۱۰۰۰ جان سند = ۱۰۰ جان بازی)
export const STREET = {
  walkF: 2.4, walkB: 1.8, buffer: 10,
  jump: { pre: 4, vy: 10.4, vx: 3.5, g: 26.7, land: 6 },       // ۴ فریم خیز، ۴۷ فریم هوا، ۲ متر
  // ادامه‌ی هر رشته ۲ فریم بعد از برخورد باز می‌شه و ۱۰ فریم باز می‌مونه
  link: [2, 12], scale: [1, 0.8, 0.6],
};
export const STRIKES = {
  ult: FINISHER,
  cjab:    { ...COMMON.cjab },
  dashatk: { ...COMMON.dashatk },
  jab:     { s: 6,  a: 3, r: 12, dmg: 3,   reach: [0.2, 0.95],  h: 'high', hs: 14, bs: 8,  push: 0.5, stop: 3 },
  straight:{ s: 11, a: 3, r: 17, dmg: 5.5, reach: [0.2, 1.1],   h: 'mid',  hs: 20, bs: 12, push: 0.8, stop: 5, heavy: true },
  fkick:   { s: 10, a: 3, r: 16, dmg: 5,   reach: [0.25, 1.3],  h: 'mid',  hs: 18, bs: 11, push: 0.9, stop: 4 },
  lowkick: { s: 9,  a: 3, r: 15, dmg: 4,   reach: [0.25, 1.15], h: 'low',  hs: 17, bs: 10, push: 0.5, stop: 3, crouch: true },
  round:   { s: 15, a: 4, r: 22, dmg: 7,   reach: [0.3, 1.45],  h: 'mid',  hs: 23, bs: 14, push: 1.6, stop: 5, heavy: true },
  upper:   { s: 13, a: 4, r: 25, dmg: 8.5, reach: [0.1, 1.05],  h: 'high', band: [1.2, 2.5], hs: 0, bs: 15, push: 0.6, stop: 6, kd: 'launch', heavy: true },
  sweep:   { s: 14, a: 4, r: 23, dmg: 6.5, reach: [0.25, 1.4],  h: 'low',  hs: 0,  bs: 14, push: 0.6, stop: 5, kd: 'trip', crouch: true, heavy: true },
  apunch:  { s: 7,  a: 4, r: 0,  dmg: 4.5, reach: [0.15, 1.1],  h: 'air',  hs: 18, bs: 10, push: 0.5, stop: 5, air: true },
  akick:   { s: 9,  a: 5, r: 0,  dmg: 6.5, reach: [0.2, 1.4],   h: 'air',  hs: 22, bs: 12, push: 0.5, stop: 5, air: true, heavy: true },
  throw:   { s: 10, a: 3, r: 30, reach: [0, 0.75], throw: true },
};
// بلند شدن با ضربه (بالا + ۲ یا بالا + ۳ موقع بلند شدن): اولش ضربه نمی‌خوره
export const wakeHigh = { s: 7, a: 5, r: 24, reach: [0.1, 1.2], h: 'mid', hs: 0, bs: 18, push: 0.5, kd: 'launch', inv: [0, 9], heavy: true };
export const wakeLow = { s: 8, a: 4, r: 22, reach: [0.2, 1.35], h: 'low', hs: 0, bs: 16, push: 0.6, kd: 'trip', inv: [0, 8], crouch: true };

// Direction strings mirror automatically with the fighter's facing. air: فقط وسط پرش · btn 0: فقط جهت‌ها
export const sp = (motion, btn, move, air) => ({ motion, btn, move, ...(air && { air: true }) });
export const pull = { s:15, a:14, r:32, dmg:6, reach:[.2,9], h:'high', hs:40, bs:14, push:0, cast:true, grow:true, pull:.9, fy:1.25 };
export const palm = { s:15, a:12, r:28, dmg:8, reach:[.2,2.3], h:'mid', hs:22, bs:15, push:1.5, cast:true, chip:2, heavy:true };
export const rise = { s:6, a:10, r:28, dmg:11, reach:[0,1], h:'mid', bs:18, kd:'launch', inv:[0,7], vx:1.6, vy:6.1, rise:true, heavy:true };
export const pillar = { s:23, a:9, r:26, dmg:10, reach:[.2,6.2], h:'mid', bs:16, kd:'launch', cast:true, chip:2, heavy:true };
export const routes = (list) => list.map((r) => r.split(' '));
// The blows of the first fire fighter, as they were on 2026-12-24. Others took theirs from here; his own are in ember.js
export const base = {
  ult: FINISHER,
  jab2:     { s: 7,  a: 3, r: 12, dmg: 3,  reach: [0.2, 1.0],  h: 'high', hs: 15, bs: 8,  push: 0.6, k: FP },
  hook:     { s: 9,  a: 3, r: 20, dmg: 8,  reach: [0.2, 1.05], h: 'mid',  hs: 22, bs: 12, push: 1.4, heavy: true, k: BP },
  crossJab: { s: 7,  a: 3, r: 12, dmg: 4,  reach: [0.2, 1.0],  h: 'high', hs: 15, bs: 8,  push: 0.6, k: FP },
  emberFist:{ s: 9,  a: 3, r: 20, dmg: 7,  reach: [0.2, 1.08], h: 'mid',  hs: 22, bs: 12, push: 1.4, heavy: true, k: BP },
  // خشم شمشیر: ۲ و ۴ با هم، ضربه‌ی دو دستی که حریف رو پرت می‌کنه
  wrath:    { s: 12, a: 4, r: 26, dmg: 12, reach: [0.2, 1.45], h: 'mid',  hs: 0,  bs: 16, push: 1.4, kd: 'knock', fire: true, heavy: true, k: BP | BK },
  qlow:     { s: 6,  a: 3, r: 11, dmg: 4,  reach: [0.25, 1.2], h: 'low',  hs: 13, bs: 7,  push: 0.5, crouch: true },
  // ضربه‌های شمشیر پهن: بلندتر از مشت‌های معمولی
  gutcut:   { s: 9,  a: 3, r: 16, dmg: 6,  reach: [0.2, 1.35], h: 'mid',  hs: 17, bs: 10, push: 0.8 },
  cutkick:  { s: 10, a: 4, r: 18, dmg: 7,  reach: [0.25, 1.35], h: 'mid', hs: 19, bs: 11, push: 1.2, k: BK },
  cutjab:   { s: 7,  a: 3, r: 16, dmg: 5,  reach: [0.2, 1.05], h: 'high', hs: 18, bs: 9,  push: 1.4, k: FP },
  cutkick2: { s: 10, a: 4, r: 22, dmg: 8,  reach: [0.25, 1.38], h: 'mid', hs: 0,  bs: 14, push: 1.5, kd: 'knock', heavy: true, k: FK },
  risesword:{ s: 11, a: 4, r: 24, dmg: 9,  reach: [0.15, 1.3], h: 'mid',  hs: 0,  bs: 16, push: 0.4, kd: 'launch', fire: true, heavy: true },
  flipkick: { s: 18, a: 4, r: 18, dmg: 8,  reach: [0.2, 1.2],  h: 'over', hs: 18, bs: 12, push: 0.9, heavy: true },
  stepkick: { s: 12, a: 4, r: 16, dmg: 7,  reach: [0.25, 1.3], h: 'mid',  hs: 18, bs: 11, push: 1.0, vx: 2.4 },
  cinder:   { s: 11, a: 4, r: 22, dmg: 9,  reach: [0.25, 1.4], h: 'mid',  hs: 0,  bs: 14, push: 1.5, kd: 'knock', heavy: true, k: BK },
  slash:    { s: 10, a: 4, r: 22, dmg: 9,  reach: [0.2, 1.45], h: 'mid',  hs: 22, bs: 13, push: 1.6, fire: true, heavy: true, k: BP },
  shin:     { s: 9,  a: 3, r: 15, dmg: 5,  reach: [0.25, 1.3], h: 'low',  hs: 15, bs: 9,  push: 0.6 },
  shinFist: { s: 8,  a: 3, r: 14, dmg: 6,  reach: [0.2, 1.08], h: 'high', hs: 16, bs: 10, push: 0.9, k: BP },
  shinKick: { s: 10, a: 4, r: 22, dmg: 8,  reach: [0.25, 1.38], h: 'mid', hs: 0,  bs: 14, push: 1.5, kd: 'knock', heavy: true, k: FK },
  astab:    { s: 6,  a: 7, r: 0,  dmg: 8,  reach: [0.15, 1.25], h: 'air', hs: 17, bs: 10, push: 0.9, air: true, heavy: true },
  wakeBlade:{ ...wakeHigh, dmg: 9, fire: true }, wakeLow: { ...wakeLow, dmg: 7 },
  // گام خاکستر: محو می‌شه، پشت سر حریف ظاهر می‌شه و از بالا می‌کوبه
  tele:     { s: 20, a: 5, r: 18, dmg: 10, reach: [0, 1.05], h: 'mid', hs: 0, bs: 16, push: 1.2, kd: 'knock', inv: [0, 17], tele: 13, heavy: true },
  // همون، از وسط پرش: پشت سر حریف بالای سرش درمیاد
  airtele:  { s: 16, a: 6, r: 0, dmg: 9, reach: [0, 1.1], h: 'air', hs: 0, bs: 14, push: 1.0, kd: 'knock', inv: [0, 15], hide: 5, tele: 13, hang: 14, ty: 1.25, tvy: 0, air: true, fire: true, heavy: true },
  // زنجیر گداخته: تقریباً تا ته میدان می‌رسه؛ کم‌کم جلو می‌ره و حریف رو می‌کشه تا دم مشت. اگه دفاع بشه یا خطا بره، برگشتش خیلی کنده
  lash:     { s: 14, a: 14, r: 32, dmg: 5,  reach: [0.2, 9.0], h: 'high', hs: 40, bs: 14, push: 0, cast: true, grow: true, pull: 0.85, fy: 1.25 },
  // نفس آتش: شعله‌ی پیوسته از کف دست
  palm:     { s: 16, a: 14, r: 28, dmg: 8, reach: [0.2, 2.3], h: 'mid', hs: 22, bs: 15, push: 1.5, cast: true, fire: true, chip: 2, heavy: true, fy: 1.3 },
  // ستون آتش که زیر پای حریف از زمین درمیاد
  pillar:   { s: 22, a: 10, r: 26, dmg: 8, reach: [0.2, 6.2], h: 'mid', hs: 0,  bs: 16, push: 0.3, kd: 'launch', cast: true, fire: true, chip: 2, heavy: true },
  // هجوم: از فریم vxFrom می‌دوه و با شمشیر می‌بره
  comet:    { s: 17, a: 6,  r: 26, dmg: 12, reach: [0.2, 1.5], h: 'mid', hs: 0,  bs: 14, push: 1.4, kd: 'knock', vx: 7, vxFrom: 7, fire: true, heavy: true },
  // چرخش زنجیر: دور بدن می‌چرخه، دو ضربه و از هر دو طرف
  whirl:    { s: 18, a: 22, r: 30, dmg: 6, reach: [0, 1.6], h: 'mid', hs: 24, bs: 12, push: 0.7, around: true, hits: [34], chip: 1, fire: true, heavy: true },
  dashatk:  { ...COMMON.dashatk, reach: [0.2, 1.4], fire: true },
  // Blade enders, and strikes out of a dash
  bladewheel:{ s: 12, a: 5, r: 24, dmg: 9, reach: [0.2, 1.6],  h: 'mid',  hs: 0,  bs: 14, push: 1.5, kd: 'knock', fire: true, heavy: true, k: BK },
  bladewheel2:{ s: 13, a: 5, r: 24, dmg: 9, reach: [0.2, 1.6], h: 'mid',  hs: 0,  bs: 14, push: 1.5, kd: 'knock', fire: true, heavy: true, k: BP },
  kick2:    { s: 9,  a: 4, r: 18, dmg: 5,  reach: [0.25, 1.36], h: 'mid', hs: 20, bs: 11, push: 0.8, k: FK },
  skycut:   { s: 12, a: 5, r: 26, dmg: 8,  reach: [0.1, 1.35], h: 'mid',  hs: 0,  bs: 16, push: 0.4, kd: 'launch', fire: true, heavy: true, k: BP },
  dashkick: { s: 8,  a: 4, r: 18, dmg: 8,  reach: [0.2, 1.35], h: 'mid',  hs: 21, bs: 12, push: 1.3, vx: 3, heavy: true },
  dashsweep:{ s: 11, a: 5, r: 24, dmg: 7,  reach: [0.2, 1.4],  h: 'low',  hs: 0,  bs: 14, push: 0.8, kd: 'trip', vx: 2.6, crouch: true, heavy: true },
};

// Clips of the one who is struck, for the scenes
export const STAGGER = 'rx15_stagger', TUMBLE = 'rx06_tumble', LYING = 'rx08_knockdown_hold';
