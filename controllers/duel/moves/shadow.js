import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('↓ ↑', 'Portal slam|دروازه‌ی سقوط'), M('← → 2', 'Ghost tackle|هجوم شبح'), M('← → 3', 'Ghost slide (low)|سُر شبح (پایین)'),
  M('← → 1', 'Ghost orb (duck it)|گوی روح (بنشین)'), M('↓ ← 1', 'Black spike|سیخ سیاه'), M('↓ ← 2', 'Sickle toss|پرتاب داس'),
  M('↓ ← 4', 'Rising ghost kick|لگد صعودی شبح'), M('↓ ← 4', 'Air ghost dive (jumping)|شیرجه‌ی شبح (در پرش)'),
  G('Strings|رشته‌ها'),
  M('1 · 1 · 4', 'Dusk wheel|چرخ غروب'), M('3 · 4', 'Night twist|پیچ شب'), M('↓ 3 · 2', 'Night rise|خیز شب'),
  M('1 · 1 · 2', 'Dusk trio|سه‌ضرب غروب'), M('1 · 1 · 3', 'Dusk kick|لگد غروب'), M('2 · 1 · 2', 'Night trio|سه‌ضرب شب'),
  M('← 1 · 1+3 · 2', 'Twin ghosts|دو شبح'), M('← 3 · 1+3', 'Low silhouette|شبح پایین'),
  M('→ 2 · 2 · 1 · 2', 'Into the dark|به تاریکی'),
  G('Strikes|ضربه‌ها'),
  M('← 1', 'Long poke|ضربه‌ی بلند'), M('← 2', 'Ghost push|هل شبح'), M('→ 2', 'Turning chop (overhead)|ضربه‌ی چرخشی (از بالا)'),
  M('← 3', 'Low slice|برش پایین'), M('↓ 3', 'Boot slide|سُر پا'), M('→ 4', 'Sneak kick|لگد پنهان'),
  M('↓ 2', 'Sickle uppercut|آپرکات داس'), M('↓ 4', 'Low sickle|داس پایین'), M('← 4', 'Sickle sweep|جاروی داس'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Sickle getup|برخاستن با داس'), M('↑ 3', 'Heel getup|برخاستن با پاشنه'),
  ...always('Abyss|مغاک', 'Night slam|کوبش شب'),
];
