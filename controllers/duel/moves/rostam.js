import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('↓ → 1', 'Earthshaker (low)|زمین‌لرزه (پایین)'), M('← → 1', "Lion's charge|یورش شیر"), M('↓ → 2', 'Sky breaker|آسمان‌شکن'),
  M('↓ → 3', 'Stamp (low, both sides)|پاکوب (پایین، هر دو طرف)'), M('← → 2', 'Great circle (both sides)|چرخ گرز (هر دو طرف)'), M('↓ ← 1', "Lion's roar (stops shots)|نعره‌ی شیر (پرتابه را می‌شکند)"),
  M('↓ ← 3', 'Falling mountain (jumping)|کوه افتان (در پرش)'),
  G('Strings|رشته‌ها'),
  M('1 · 1 · 2', 'Two fists and the mace|دو مشت و گرز'), M('1 · 2 · 4', 'Fist, mace, topple (low)|مشت، گرز، زیرپا (پایین)'), M('2 · 1', 'There and back|رفت و برگشت گرز'), M('3 · 4', 'Two kicks|دو لگد'),
  M('← 1 · 1', 'Backhand twice|دو پشت‌دست گرز'), M('← 1 · 1 · 4', 'Backhands and topple|پشت‌دست و زیرپا'), M('→ 2 · 2', 'Crusher to the sky|کوبش تا آسمان'), M('→ 3 · 4', 'Two steps|دو گام'),
  M('← 3 · 2', 'Shin and mace|ساق و گرز'),
  G('Strikes|ضربه‌ها'),
  M('← 1', 'Backhand|پشت‌دست گرز'), M('← 2', 'Hoist|گرز صعودی'), M('← 3', 'Shin stamp (low)|لگد ساق (پایین)'), M('→ 2', 'Crusher (overhead)|کوبش گرز (از بالا)'),
  M('→ 3', 'Step kick|لگد گام'), M('→ 4', 'Tread|لگد پهلوان'), M('↓ 2', 'Rising mace|گرز از زمین'), M('↓ 4', 'Mace along the floor|جاروی گرز'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Mace getup|برخاستن با گرز'), M('↑ 3', 'Low getup|برخاستن از پایین'),
  ...always('Seven labours|هفت‌خان', 'Over the head|بر سر دست'),
];
