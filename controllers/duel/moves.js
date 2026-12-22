// Each fighter's own move list, in groups. Arrows face right; the game mirrors them when facing left.
// Shown on the TV "How to play" pages and in the pad's pause help.
const M = (i, name) => { const [en, fa] = name.split('|'); return { i, en, fa }; };
const G = (name) => { const [en, fa] = name.split('|'); return { g: true, en, fa }; };
const always = (finisher, grab) => [
  G('Always|همیشه'),
  M('L1', finisher), M('R1 · 1+3', grab), M('R2', 'Guard (↓ R2 low)|دفاع (↓ R2 پایین)'),
  M('R2+L1', 'Combo breaker (full meter)|شکستن کمبو (نوار پر)'),
  M('→ → · ← ←', 'Dash · evade|جهش · جاخالی'), M('→ → 3 / 4', 'Dash strikes|ضربه‌ی جهشی'),
  M('↑ 1 2 3 4', 'Air attacks|ضربه‌های هوایی'), M('↑ · 1 · 2 · 3', 'After a launch: air string|بعد از پرتاب: رشته‌ی هوایی'),
];

export const FIGHTER_MOVES = {
  kratos: [
    G('Specials|حرکات ویژه'),
    M('← → 1', 'Twin chain pull|کشیدن با دو زنجیر'), M('← → 2', 'Axe throw and recall|پرتاب و بازگشت تبر'),
    M('↓ → 2', 'Executioner|ضربه تبر از بالا'), M('↓ → 1', 'Crossed blades|تیغه‌های متقاطع'),
    M('↓ → 4', 'Chaos cyclone|گردباد آتش'), M('↓ ← 2', 'Frozen ground|زمین یخی'),
    M('↓ ← 1', 'Chain trip|زنجیر زیر پا'), M('← → 3', 'Spartan charge|یورش اسپارت'),
    M('↓ ← 3', 'Earth crusher|زمین‌کوب'), M('↓ ← 4', 'Rising chaos|تیغه صعودی'),
    M('↑ ↓ → 2', 'Aerial axe|تبر هوایی'), M('↑ ↓ ← 4', 'Aerial grapple|زنجیر هوایی'),
    G('Strings|رشته‌ها'),
    M('1 · 1 · 2', 'Spartan fury|خشم اسپارت'), M('1 · 1 · 3', 'Knee breaker|زانو شکن'),
    M('2 · 1 · 2', 'Gods wrath|خشم خدایان'), M('2 · 1 · 2+4', 'Titan crusher|تایتان‌شکن'),
    M('← 1 · 4 · 1', 'Chaos combo|تیغه‌های آشوب'), M('← 1 · 4 · 3', 'Spartan kick|لگد اسپارت'),
    M('→ 2 · 2 · 1', 'Axe massacre|رگبار تبر'), M('→ 3 · 4', 'Double impact|ضربه دوتایی'),
    M('← 2 · 1 · 2', 'Sky destroyer|شکاف آسمان'),
    ...always('Spartan rage|خشم اسپارت', 'Spartan punishment|مجازات اسپارت'),
  ],
  ember: [
    G('Specials|حرکات ویژه'),
    M('← → 1', 'Molten chain|زنجیر گداخته'), M('↓ → 1', 'Fire pillar|ستون آتش'), M('↓ → 3', 'Flame palm|کف آتشین'),
    M('← → 2', 'Sword rush|هجوم تیغ'), M('↓ → 4', 'Chain whirl|چرخش زنجیر'), M('↓ ← 3', 'Ash step|گام خاکستر'),
    M('↓ ← 3', 'Air ash step (jumping)|گام خاکستر هوایی (در پرش)'),
    G('Strings|رشته‌ها'),
    M('1 · 1 · 4', 'Blade wheel|چرخ تیغ'), M('3 · 3 · 2', 'Sky cut|برش آسمان'), M('4 · 2', 'Kick and wheel|لگد و چرخ تیغ'), M('↓ 4 · 2', 'Low to sky|از پایین به آسمان'),
    M('1 · 1 · 2', 'Spark burst|انفجار جرقه'), M('2 · 1 · 2', 'Ember trio|سه‌ضرب اخگر'), M('2 · 1 · 2+4', 'Sword wrath|خشم شمشیر'),
    M('← 1 · 4 · 1', 'Cut, kick, jab|برش، لگد، مشت'), M('← 1 · 4 · 3', 'Cut, kick, kick|برش، لگد، لگد'),
    M('→ 3 · 4', 'Falling cinders|خاکستر سوزان'), M('→ 3 · 2', 'Kick and slash|لگد و برش'), M('→ 4 · 2 · 3', 'Shin, fist, kick|ساق، مشت، لگد'),
    G('Strikes|ضربه‌ها'),
    M('← 1', 'Gut cut|برش شکم'), M('← 2', 'Rising sword|شمشیر صعودی'), M('← 3', 'Flip kick (overhead)|لگد پشتک (از بالا)'),
    M('→ 3', 'Step kick|لگد گام'), M('→ 4', 'Shin strike (low)|ضربه‌ی ساق (پایین)'), M('↓ 2', 'Uppercut|آپرکات'),
    M('↓ 4', 'Quick low kick|لگد سریع پایین'), M('← 4', 'Ember sweep|جاروی اخگر'),
    G('Getting up|بلند شدن'),
    M('↑ 2', 'Rising blade|تیغ برخاستن'), M('↑ 3', 'Low blade|تیغ پایین'),
    ...always('Inferno|دوزخ', 'Blade grab|گرفتن با تیغ'),
  ],
  frost: [
    G('Specials|حرکات ویژه'),
    M('↓ → 1', 'Ice ball|گوی یخ'), M('← → 3', 'Ice slide|سُر خوردن'), M('↓ → 4', 'Creeping ice|یخ خزنده'),
    M('↓ ← 1', 'Ground ice|یخ‌فشان'), M('↓ ← 3', 'Rising ice|نیزه‌ی صعودی'), M('↓ → 2', 'Frost storm|کولاک'),
    M('↓ ← 2', 'Icicle barrage|رگبار قندیل'), M('↓ ← 2', 'Air ice axe (jumping)|تبر یخی هوایی (در پرش)'),
    G('Strings|رشته‌ها'),
    M('1 · 1 · 4', 'Axe wheel|چرخ تبر'), M('3 · 3 · 4', 'Heel turn (overhead)|پاشنه‌ی چرخان (از بالا)'), M('↓ 3 · 2', 'Ice rise|خیز یخ'), M('2 · 4', 'Fist and round kick|مشت و لگد چرخشی'),
    M('1 · 2 · 4', 'Cold trio|سه‌ضرب سرد'), M('2 · 1 · 2', 'Snow trio|سه‌ضرب برف'), M('3 · 3', 'Double kick|لگد دوگانه'),
    M('← 1 · 4 · 3', 'Axe, kick, kick|تبر، لگد، لگد'), M('← 2 · 1', 'Axe rise and chop|تبر صعودی و ضربه'),
    M('→ 2 · 4', 'Slam and kick|کوبش و لگد'), M('← 3 · 2 · 1', 'Low, high, chop|پایین، بالا، ضربه'),
    G('Strikes|ضربه‌ها'),
    M('← 1', 'Axe bash|ضربه‌ی تبر'), M('← 2', 'Rising axe|تبر صعودی'), M('→ 2', 'Twin axe slam (overhead)|کوبش دو تبر (از بالا)'),
    M('← 3', 'Shin shatter (low)|ساق‌شکن (پایین)'), M('→ 4', 'Push kick|لگد هل'), M('↓ 2', 'Uppercut|آپرکات'),
    M('↓ 4', 'Low swing kick|لگد چرخان پایین'), M('← 4', 'Chilled sweep|جاروی سرد'),
    G('Getting up|بلند شدن'),
    M('↑ 2', 'Axe getup|برخاستن با تبر'), M('↑ 3', 'Heel getup|برخاستن با پاشنه'),
    ...always('Absolute zero|صفر مطلق', 'Ice slam|کوبش یخ'),
  ],
  shadow: [
    G('Specials|حرکات ویژه'),
    M('↓ ↑', 'Portal slam|دروازه‌ی سقوط'), M('← → 2', 'Shadow tackle|هجوم سایه'), M('← → 3', 'Shadow slide (low)|سُر سایه (پایین)'),
    M('← → 1', 'Ghost orb (duck it)|گوی روح (بنشین)'), M('↓ ← 1', 'Sickle snag|قلاب داس'), M('↓ ← 2', 'Sickle toss|پرتاب داس'),
    M('↓ ← 4', 'Rising shade kick|لگد صعودی سایه'), M('↓ ← 4', 'Air shadow dive (jumping)|شیرجه‌ی سایه (در پرش)'),
    G('Strings|رشته‌ها'),
    M('1 · 1 · 4', 'Dusk wheel|چرخ غروب'), M('3 · 4', 'Night twist|پیچ شب'), M('↓ 3 · 2', 'Night rise|خیز شب'),
    M('1 · 1 · 2', 'Dusk trio|سه‌ضرب غروب'), M('1 · 1 · 3', 'Dusk kick|لگد غروب'), M('2 · 1 · 2', 'Night trio|سه‌ضرب شب'),
    M('← 1 · 1+3 · 2', 'Twin shadows|دو سایه'), M('← 3 · 1+3', 'Low silhouette|سایه‌ی پایین'),
    M('→ 2 · 2 · 1 · 2', 'Into the dark|به تاریکی'),
    G('Strikes|ضربه‌ها'),
    M('← 1', 'Long poke|ضربه‌ی بلند'), M('← 2', 'Shadow push|هل سایه'), M('→ 2', 'Turning chop (overhead)|ضربه‌ی چرخشی (از بالا)'),
    M('← 3', 'Low slice|برش پایین'), M('↓ 3', 'Boot slide|سُر پا'), M('→ 4', 'Sneak kick|لگد پنهان'),
    M('↓ 2', 'Sickle uppercut|آپرکات داس'), M('↓ 4', 'Low sickle|داس پایین'), M('← 4', 'Sickle sweep|جاروی داس'),
    G('Getting up|بلند شدن'),
    M('↑ 2', 'Sickle getup|برخاستن با داس'), M('↑ 3', 'Heel getup|برخاستن با پاشنه'),
    ...always('Abyss|مغاک', 'Night slam|کوبش شب'),
  ],
};

// Two columns for the TV guide and the pause help: the cut falls on a group heading near the middle.
export function splitMoves(list) {
  const cut = list.findIndex((m, k) => m.g && k >= list.length / 2 - 3);
  return cut > 0 ? [list.slice(0, cut), list.slice(cut)] : [list];
}
