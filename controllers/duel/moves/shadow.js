import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('← → 1', 'Wailing spirit (duck it)|روح شیون‌کش (بنشین)'), M('← → 2', 'A shadow runs at him|سایه‌ای که به او می‌تازد'), M('← → 3', 'A shadow dives at his feet (low)|شیرجه‌ی سایه به پاها (پایین)'),
  M('↓ ↑', 'Trapdoor|دریچه‌ی سقوط'), M('↓ ← 1', 'Sickle on a rope of smoke|داس و ریسمان دود'), M('↓ ← 2', 'Thrown sickle|پرتاب داس'),
  M('↓ ← 4', 'Rising sickle wheel|چرخ صعودی داس'), M('↓ ← 4', 'The coffin (jumping)|تابوت (در پرش)'),
  G('Strings|رشته‌ها'),
  M('1 · 1 · 2', 'Whip, whip, claw|شلاق، شلاق، پنجه'), M('1 · 1 · 3', 'Whip, whip, dead leg|شلاق، شلاق، پای مرده'), M('1 · 1 · 4', 'The gallows|چوبه‌ی دار'),
  M('2 · 1 · 2', 'Claw, whip, claw|پنجه، شلاق، پنجه'), M('3 · 4', 'The hanged man|مرد به‌دارآویخته'), M('↓ 3 · 2', 'Out of the floor|از دل زمین'),
  M('← 1 · 1+3 · 2', 'He and his shadow|او و سایه‌اش'), M('← 3 · 1+3', 'Low, then his shadow|از پایین، بعد سایه‌اش'), M('→ 2 · 2 · 1 · 2', 'Harvest|درو'),
  G('Strikes|ضربه‌ها'),
  M('← 1', 'Long sickle|داس بلند'), M('← 2', 'Falls like a plank|سقوط با پیشانی'), M('← 3', 'Low cut (low)|برش پایین (پایین)'), M('← 4', 'Sickle round the legs (low)|داس دور پاها (پایین)'),
  M('→ 2', 'Sickle from above (overhead)|داس از بالا (از بالا)'), M('→ 4', 'Swinging beam|لگد الاکلنگی'), M('4', 'Body turns, head stays|بدن می‌چرخد، سر می‌ماند'),
  M('↓ 2', 'Sickle from the floor|داس از زمین'), M('↓ 3', 'Crawling lunge (low)|خیز روی زمین (پایین)'), M('↓ 4', 'Low sickle (low)|داس پایین (پایین)'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Up with the sickle|برخاستن با داس'), M('↑ 3', 'Heel from the floor (low)|پاشنه از روی زمین (پایین)'),
  ...always('Abyss|مغاک', 'Into the grave|به درون گور'),
];
