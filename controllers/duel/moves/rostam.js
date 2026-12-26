import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('↓ → 1', 'Boulder from the floor (flies across)|تخته‌سنگ (تا آن سر میدان)'), M('← → 1', "Lion's charge (runs)|یورش شیر (می‌دود)"), M('↓ → 2', 'Sky breaker|آسمان‌شکن'),
  M('↓ → 3', 'Stamp (low, both sides)|پاکوب (پایین، هر دو طرف)'), M('← → 2', 'Great circle (both sides)|چرخ گرز (هر دو طرف)'), M('↓ ← 1', "Lion's roar (stops shots)|نعره‌ی شیر (پرتابه را می‌شکند)"),
  M('↓ ← 2', 'Earthshaker (low)|زمین‌لرزه (پایین)'), M('↓ ← 3', 'Falling mountain (jumping)|کوه افتان (در پرش)'),
  M('↓ ↑', 'Fall from the sky (finds the rival)|فرود از آسمان (روی سر حریف)'),
  G('Strings|رشته‌ها'),
  M('1 · 1 · 2', 'Palm, pommel, mace|کف دست، ته گرز، گرز'), M('1 · 2 · 4', 'Palm, mace, toes (low)|کف دست، گرز، روی پا (پایین)'), M('2 · 1', 'There and back|رفت و برگشت گرز'), M('3 · 4', 'Sole and stamp|کف پا و لگد زانو'),
  M('← 1 · 1', 'Slap and back again|سیلی و پشت‌دست'), M('← 1 · 1 · 4', 'Slaps and toes|سیلی‌ها و روی پا'), M('→ 2 · 2', 'Crusher to the sky|کوبش تا آسمان'), M('→ 3 · 4', 'Leg hook and gatepost|لنگ و هل با گرز'),
  M('← 3 · 2', 'Instep and mace|روی پا و گرز'),
  G('Strikes|ضربه‌ها'),
  M('← 1', 'Slap|سیلی پهلوان'), M('→ 1', 'Headbutt|کله'), M('← 2', 'Hoist|گرز صعودی'), M('← 3', 'Instep stamp (low)|لگد روی پا (پایین)'), M('→ 2', 'Crusher (overhead)|کوبش گرز (از بالا)'),
  M('→ 3', 'Leg hook|لنگ'), M('→ 4', 'Tread|لگد پهلوان'), M('↓ 2', 'Lift of the weights|وزنه‌برداری'), M('↓ 4', 'Mace along the floor|غلت گرز روی زمین'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Palm under the chin|کف دست زیر چانه'), M('↑ 3', 'Low mace|گرز از پایین'),
  ...always('Rakhsh|رخش', 'Over the head|بر سر دست'),
];
