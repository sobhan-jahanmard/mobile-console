import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('↓ → 1', 'Bellows (fire)|دم آهنگری (آتش)'), M('← → 1', 'Shears|قیچی'), M('↓ → 2', 'The floor rings (low)|لرزش زمین (پایین)'),
  M('← → 2', 'Shoulder ram|تنه‌ی آهنین'), M('↓ → 4', 'Mill wheel|سنگ آسیاب'), M('↓ ← 2', 'Out of the coals|از دل زغال'),
  M('↓ ← 3', 'Drop forge (jumping)|پتک از آسمان (در پرش)'),
  G('Strings|رشته‌ها'),
  M('1 · 1 · 2', 'Jab, body, anvil|مشت، پهلو، سندان'), M('1 · 2 · 2', 'Jab, iron, anvil|مشت، آهن، سندان'), M('2 · 1 · 2', 'Three on the iron|سه ضربه بر آهن'),
  M('← 1 · 1', 'Cut and back cut|برش رفت و برگشت'), M('→ 2 · 2', 'Hammer twice|دو ضرب پتک'), M('→ 3 · 4', 'Two steps|دو گام'),
  G('Strikes|ضربه‌ها'),
  M('← 1', 'Trimming cut|برش تیغ'), M('← 2', 'Rising hammer|پتک صعودی'), M('→ 2', 'Hammer (overhead)|پتک (از بالا)'), M('← 3', 'Shin kick (low)|لگد ساق (پایین)'),
  M('→ 3', 'Step kick|لگد گام'), M('→ 4', 'Boot|لگد پوتین'), M('↓ 2', 'Uppercut|آپرکات'), M('↓ 4', 'Low sweep|جارو'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Iron getup|برخاستن با مشت آهنین'), M('↑ 3', 'Low getup|برخاستن از پایین'),
  ...always('Strike while hot|تا تنور داغ است', 'On the anvil|روی سندان'),
];
