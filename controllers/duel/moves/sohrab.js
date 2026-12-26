import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('↓ → 1', 'The spear, all the way across|پرتاب نیزه تا آن سر میدان'), M('← → 1', 'Gallop|تاخت'), M('↓ → 2', 'Rearing horse|اسب سرکش'),
  M('↓ → 3', 'Hooves (low, both sides)|کوبش سم (پایین، هر دو طرف)'), M('← → 2', 'Wind wheel (blow and shield against shots)|چرخ باد (ضربه و سپر جلوی تیر)'), M('↓ ← 1', 'Over the rival|پرش از روی حریف'),
  M('↓ ← 3', 'Falcon (jumping)|شاهین تیزپر (در پرش)'),
  G('Strings|رشته‌ها'),
  M('1 · 1 · 2', 'Point, point, butt|نوک، نوک، ته نیزه'), M('1 · 2 · 4', 'Point, lunge, hooked heel (low)|نوک، خیز، قلاب پاشنه (پایین)'), M('2 · 2', 'Lunge, and round the waist|خیز و نیزه از دور کمر'), M('3 · 4', 'Leaning kick, over the shoulder|لگد با تکیه، ته نیزه از روی شانه'),
  M('← 1 · 1 · 1', 'The long thrusts|سه نیزه‌ی بلند'), M('← 1 · 1 · 4', 'Long thrusts, hooked heel|دو نیزه‌ی بلند و قلاب پاشنه'), M('→ 2 · 2', 'Flail and rising butt|از بالا، و ته نیزه رو به آسمان'), M('→ 3 · 4', 'Into the saddle, round the spear|سوار شدن و چرخ دور نیزه'),
  M('← 3 · 2', 'Shin and butt|ساق و ته نیزه'), M('→ 4 · 1 · 1', 'Horse kick and two thrusts|جفتک و دو نیزه'),
  G('Strikes|ضربه‌ها'),
  M('← 1', 'Long thrust, from far away|نیزه‌ی بلند، از راه دور'), M('← 2', 'Spear off the foot (launch)|نیزه از روی پا (پرتاب بالا)'), M('← 3', 'Shin shove (low)|هل ساق (پایین)'), M('→ 2', 'Falling flail (overhead)|نیزه از بالا'),
  M('→ 3', 'Into the saddle|سوار شدن'), M('→ 4', 'Horse kick|جفتک'), M('↓ 2', 'Spear from the knee (launch)|نیزه از زانو (پرتاب بالا)'), M('↓ 3', 'Rider at rest (low)|لگد نشسته (پایین)'), M('↓ 4', 'Through both ankles|از میان دو قوزک'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Spear getup|برخاستن با نیزه'), M('↑ 3', 'Both heels (low)|جفت پاشنه (پایین)'),
  ...always('Son of the storm|پسر توفان', 'Five thrusts|پنج نیزه'),
];
