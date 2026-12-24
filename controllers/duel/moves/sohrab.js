import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('↓ → 1', 'Hawk on a ribbon|شاهین در بند'), M('← → 1', 'Gallop|تاخت'), M('↓ → 2', 'Rearing horse|اسب سرکش'),
  M('↓ → 3', 'Hooves (low, both sides)|کوبش سم (پایین، هر دو طرف)'), M('← → 2', 'Wind wheel (stops shots)|چرخ باد (جلوی تیر)'), M('↓ ← 1', 'Over the rival|پرش از روی حریف'),
  M('↓ ← 3', 'Falcon (jumping)|شاهین تیزپر (در پرش)'),
  G('Strings|رشته‌ها'),
  M('1 · 1 · 2', 'Fist, shaft, butt|مشت، چوب، ته نیزه'), M('1 · 2 · 4', 'Fist, thrust, topple (low)|مشت، نیزه، زیرپا (پایین)'), M('2 · 2', 'Thrust out of a turn|نیزه از چرخش'), M('3 · 4', 'Two kicks|دو لگد'),
  M('← 1 · 1 · 1', 'Three thrusts|سه نیزه'), M('← 1 · 1 · 4', 'Thrusts and topple|دو نیزه و زیرپا'), M('→ 2 · 2', 'Down and up|از بالا تا آسمان'), M('→ 3 · 4', 'Step kick, tornado|لگد گام و گردباد'),
  M('← 3 · 2', 'Shin and butt|ساق و ته نیزه'), M('→ 4 · 1 · 1', 'Heel and two thrusts|پاشنه و دو نیزه'),
  G('Strikes|ضربه‌ها'),
  M('← 1', 'Long thrust|نیزه‌ی بلند'), M('← 2', 'Gaff to the sky|نیزه‌ی صعودی'), M('← 3', 'Shin stamp (low)|لگد ساق (پایین)'), M('→ 2', 'Falling spear (overhead)|نیزه از بالا'),
  M('→ 3', 'Step kick|لگد گام'), M('→ 4', 'Heel|لگد پاشنه'), M('↓ 2', 'Spear from the floor|نیزه از زمین'), M('↓ 4', 'Spear along the floor|جاروی نیزه'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Spear getup|برخاستن با نیزه'), M('↑ 3', 'Low getup|برخاستن از پایین'),
  ...always('Son of the storm|پسر توفان', 'Pinned down|میخ بر زمین'),
];
