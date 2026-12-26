import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('↓ → 1', 'Throw the Derafsh spear|پرتاب نیزه‌ی درفش'), M('← → 1', 'Spear of the Derafsh|زخم نیزه‌ی درفش'), M('↓ → 2', 'The floor rings (low)|لرزش زمین (پایین)'),
  M('← → 2', 'Run and ram|دویدن و تنه‌ی آهنین'), M('↓ → 4', 'Millstone, two turns|سنگ آسیاب، دو دور'), M('↓ ← 2', 'Out of the coals|از دل زغال'),
  M('↓ ← 3', 'Drop forge (jumping)|پتک از آسمان (در پرش)'),
  G('Strings|رشته‌ها'),
  M('1 · 1 · 2', 'Straight, hook, hammer|مشت مستقیم، هوک، پتک'), M('1 · 2 · 2', 'Straight, right hook, hammer|مشت مستقیم، هوک راست، پتک'), M('2 · 1 · 2', 'Right hook, ribs, ram|هوک راست، پهلو، تنه‌ی پتک'),
  M('← 1 · 1 · 1', 'Rhythm of the smithy|ضرب آهنگری'), M('→ 2 · 2', 'Pendulum|آونگ پتک'), M('→ 3 · 4', 'Shoulder, turn, heel|شانه، چرخش و پاشنه'),
  M('3 · 4', 'Heel, then shin|پاشنه، بعد ساق پا'), M('← 3 · 2', 'Toe, then hammer|نوک پوتین، بعد پتک'),
  G('Strikes|ضربه‌ها'),
  M('← 1', 'Light stroke|ضرب سبک'), M('← 2', 'Hammer under the chin (launches)|پتک زیر چانه (به هوا)'), M('→ 2', 'Hammer over the shoulder|پتک دور شانه (از بالا)'), M('← 3', 'Toe of the boot (low)|نوک پوتین (پایین)'),
  M('→ 3', 'Shoulder step|گام با شانه'), M('→ 4', 'Boot|لگد پوتین'), M('↓ 2', 'Beam lift|بلند کردن تیر'), M('↓ 3', 'Along the floor (low)|پتک روی زمین (پایین)'), M('↓ 4', 'Hammer round the floor (slow, low)|چرخ پتک روی زمین (کند، پایین)'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Getup with the hammer|برخاستن با پتک'), M('↑ 3', 'Low getup|برخاستن از پایین'),
  ...always('While the iron is hot|تا تنور داغ است', 'Salto onto the anvil|سالتو روی سندان'),
];
