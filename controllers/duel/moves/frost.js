import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('↓ → 1', 'Ice shard (freezes)|تیغه‌ی یخ (یخ می‌زند)'), M('← → 3', 'Ice slide (low)|سُر روی یخ (پایین)'), M('↓ → 4', 'Splitting floor (low)|شکاف یخ (پایین)'),
  M('↓ ← 1', 'Pillar under the rival|ستون زیر پای حریف'), M('↓ ← 3', 'Rising pillar|ستون صعودی'), M('↓ → 2', 'Breath of winter|نفس زمستان'),
  M('↓ ← 2', 'Three icicles|سه قندیل'), M('↓ ← 2', 'Ice stake (jumping)|نیزه‌ی یخ (در پرش)'),
  G('Strings|رشته‌ها'),
  M('1 · 1 · 4', 'Two spear hands, the door|دو نوک دست و درِ گردان'), M('1 · 2 · 4', 'Hand, palm, falling leg|نوک دست، کف دست، پای فرودآینده'), M('2 · 1 · 2', 'Palm, hand, palm|کف دست، نوک دست، کف دست'),
  M('2 · 4', 'Palm and falling leg|کف دست و پای فرودآینده'), M('3 · 3 · 4', 'Two beams, heel from the sky|دو لگد تیر و پاشنه از آسمان'), M('↓ 3 · 2', 'Heel and ice bowl|پاشنه و جام یخ'),
  M('← 1 · 4 · 3', 'Blade, crescent, beam|تیغ دست، هلال، لگد تیر'), M('← 2 · 1', 'Gate and spear hand|دروازه و نوک دست'), M('→ 2 · 4', 'Avalanche and falling leg|بهمن و پای فرودآینده'),
  M('← 3 · 2 · 1', 'Skate, palm, hand|لبه‌ی اسکیت، کف دست، نوک دست'), M('↓ 1 · 4', 'Low palm and sweep|کف دست پایین و جارو'),
  G('Strikes|ضربه‌ها'),
  M('← 1', 'Blade of the hand|تیغ دست'), M('← 2', 'The gate (launches)|دروازه (به هوا می‌برد)'), M('→ 2', 'Avalanche (overhead)|بهمن (از بالا)'),
  M('← 3', 'Skate edge (low)|لبه‌ی اسکیت (پایین)'), M('→ 4', 'Gliding lunge|لگد سُرنده'), M('← 4', 'Crescent kick|لگد هلالی'),
  M('↓ 2', 'Drawn blade|تیغ از نیام'), M('↓ 4', 'Skating sweep|جاروی اسکیت'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Two palms|دو کف دست'), M('↑ 3', 'Sitting spin (low)|چرخش نشسته (پایین)'),
  ...always('Absolute zero|صفر مطلق', 'Ring of ice|حلقه‌ی یخ'),
];
