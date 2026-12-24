import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('↓ → 1', 'Straight arrow|تیر راست'), M('← → 1', 'Swift step|گام تند'), M('↓ → 2', 'Arrow to the sky|تیر آسمان'),
  M('↓ → 3', 'Low arrow (low)|تیر خاک (پایین)'), M('← → 2', 'Arrow of light (through other shots)|تیر نور (از تیرهای دیگر رد می‌شود)'), M('↓ ← 1', 'Rain of arrows (overhead)|باران تیر (از بالا)'),
  M('↓ ← 4', 'Leap back and shoot|پرش به عقب و تیر'), M('↓ ← 3', 'Two arrows down (jumping)|دو تیر رو به زمین (در پرش)'),
  G('Strings|رشته‌ها'),
  M('1 · 1 · 2', 'Two fists, arrow|دو مشت و تیر'), M('1 · 2 · 4', 'Fists and snare (low)|دو مشت و زیرپا (پایین)'), M('2 · 2', 'Bow out of a turn|کمان از چرخش'), M('3 · 4', 'Two kicks|دو لگد'),
  M('← 1 · 1 · 2', 'Bow, bow, arrow|دو ضربه‌ی کمان و تیر'), M('← 1 · 1 · 4', 'Bow and snare|دو ضربه‌ی کمان و زیرپا'), M('→ 2 · 2', 'Down and up|از بالا تا آسمان'), M('→ 3 · 4', 'Step kick, tornado|لگد گام و گردباد'),
  M('← 3 · 2', 'Shin and arrow|ساق و تیر'), M('→ 4 · 1 · 2', 'Heel, bow, arrow|پاشنه، کمان، تیر'),
  G('Strikes|ضربه‌ها'),
  M('← 1', 'Limb of the bow|سر کمان'), M('← 2', 'Hook to the sky|قلاب کمان'), M('← 3', 'Shin stamp (low)|لگد ساق (پایین)'), M('→ 2', 'Bow from above (overhead)|کمان از بالا'),
  M('→ 3', 'Step kick|لگد گام'), M('→ 4', 'Heel|لگد پاشنه'), M('↓ 2', 'Bow from the floor|کمان از زمین'), M('↓ 4', 'Bow along the floor|جاروی کمان'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Bow getup|برخاستن با کمان'), M('↑ 3', 'Low getup|برخاستن از پایین'),
  ...always('The arrow of the border|تیر مرز', 'Arrow in the back|تیر از پشت'),
];
