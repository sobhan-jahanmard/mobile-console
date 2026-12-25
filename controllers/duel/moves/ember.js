import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('← → 1', 'Molten chain|زنجیر گداخته'), M('↓ → 1', 'Fire pillar|ستون آتش'), M('↓ → 3', 'Thrown fire|پرتاب آتش'),
  M('← → 2', 'Sword rush|هجوم تیغ'), M('↓ → 4', 'Chain wheel|چرخ زنجیر'), M('↓ ← 3', 'Ash step|گام خاکستر'),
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
  ...always('Inferno|دوزخ', 'Chain vault|پرش با زنجیر'),
];
