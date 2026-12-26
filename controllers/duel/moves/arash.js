import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('↓ → 1', 'Straight arrow|تیر راست'), M('← → 1', 'Run in, bow swung up|دویدن و ضربه‌ی کمان'), M('↓ → 2', 'Arrow to the sky|تیر آسمان'),
  M('↓ → 3', 'Slide and low arrow (low)|سُر خوردن و تیر خاک (پایین)'), M('← → 2', 'Arrow of light (through other shots)|تیر نور (از تیرهای دیگر رد می‌شود)'), M('↓ ← 1', 'Rain of arrows (overhead)|باران تیر (از بالا)'),
  M('↓ ← 4', 'Leap back and shoot|پرش به عقب و تیر'), M('↓ ← 3', 'Two arrows down (jumping)|دو تیر رو به زمین (در پرش)'),
  G('Strings|رشته‌ها'),
  M('1 · 1 · 2', 'Tip, lower limb, arrow|نوک کمان، ته کمان، تیر'), M('1 · 2 · 4', 'Tip, arrow in the fist, snare (low)|نوک کمان، تیر در مشت، کمند زه (پایین)'), M('2 · 2', 'Arrow in the fist, turn|تیر در مشت و چرخش کمان'), M('3 · 4', 'Mule kick, staff|لگد پشت و چرخ کمان'),
  M('← 1 · 1 · 2', 'Bow, bow, arrow|دو ضربه‌ی کمان و تیر'), M('← 1 · 1 · 4', 'Bow, bow, snare (low)|دو ضربه‌ی کمان و کمند زه (پایین)'), M('→ 2 · 2', 'Down and up|از بالا تا آسمان'), M('→ 3 · 4', 'Sole, both feet|کف پا و جفت‌پا'),
  M('← 3 · 2', 'Stamp and arrow|کوبش پا و تیر'), M('→ 4 · 1 · 2', 'Hooked heel, bow, arrow|پاشنه‌ی برگشتی، کمان، تیر'),
  G('Strikes|ضربه‌ها'),
  M('← 1', 'Backhand with the bow|پشت‌دست کمان'), M('← 2', 'Over the shoulder|پرتاب از روی شانه'), M('← 3', 'Stamp on the shin (low)|کوبش بر ساق (پایین)'), M('→ 2', 'Bow from above (overhead)|کمان از بالا'),
  M('→ 3', 'Sole under the drawn bow|کف پا زیر کمان کشیده'), M('→ 4', 'Hooked heel|پاشنه‌ی برگشتی'), M('4', 'Staff round the body|چرخ کمان'), M('↓ 2', 'Bow from the floor|کمان از زمین'), M('↓ 4', 'Slide over the floor|سُر خوردن روی زمین'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Bow getup|برخاستن با کمان'), M('↑ 3', 'Low getup|برخاستن از پایین'),
  ...always('Three arrows of the border|سه تیر مرز', 'The rival is the arrow|حریف، تیر کمان'),
];
