// Input, then the equivalent Ember, Frost and Shadow actions. Arrows face right.
export const moveRows = [
  ['← → 1','Fireball|گوی آتش','Ice bolt|تیر یخ','Shadow orb|گوی سایه'],
  ['↓ ← 1','Molten chain|زنجیر گداخته','Ice harpoon|نیزه یخی','Night tether|کمند شب'],
  ['↓ → 1','Flame palm|کف آتشین','Cold front|کولاک','Dark veil|پرده تاریک'],
  ['↓ → 2','Rising blade|تیغ صعودی','Ice spire|نیزه صعودی','Eclipse|کسوف'],
  ['← → 2','Sword rush|هجوم تیغ','Ice slide|سر خوردن','Phantom rush|هجوم شبح'],
  ['↓ → 4','Fire pillar|ستون آتش','Glacier|یخ‌فشان','Portal slam|دروازه سقوط'],
  ['↓ ← 3','Ash step|گام خاکستر','Frost blink|جهش یخی','Back strike|حمله از پشت'],
  ['L1','Inferno|دوزخ','Absolute zero|صفر مطلق','Abyss|مغاک'],
  ['R1','Blade grab|گرفتن با تیغ','Ice slam|کوبش یخ','Night slam|کوبش شب'],
  ['R2','Guard|دفاع'],
  ['1 · 1 · 2','Triple hit|سه‌ضرب','Ice hammer|چکش یخ','Dusk fist|مشت شب'],
  ['2 · 1 · 4','Spin heel|پاشنه چرخان','Snowstorm|توفان برف','Dark spin|چرخش سایه'],
  ['3 · 4','Double kick|لگد دوگانه','Cold snap|ضربه سرد','Dark crescent|هلال شب'],
  ['← 2 · 2','Slam & rise|کوبش و صعود','Ice crush|خردکننده','Moonfall|سقوط ماه'],
  ['→ 4','Advancing kick|لگد پیشرو','Glide kick|لگد لغزشی','Shade kick|لگد سایه'],
  ['→ → / ← ←','Dash / evade|جهش و جاخالی'],
  ['↓ 2','Uppercut|آپرکات'],
  ['↓ 4','Sweep|جارو'],
  ['↑ 1 / ↑ 4','Air attack|حمله هوایی'],
  ['↓ 1 / ↓ 3','Low strikes|ضربه پایین'],
];
export const FIGHTER_MOVES = Object.fromEntries(['ember','frost','shadow'].map((id, i) =>
  [id, moveRows.map(row => {
    const [en, fa] = (row[i + 1] || row[1]).split('|');
    return { i:row[0], en, fa };
  })]));
