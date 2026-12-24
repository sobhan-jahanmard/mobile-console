import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('↓ → 1', 'The third serpent (thrown)|مار سوم (پرتابی)'), M('↓ ← 1', 'Serpent spear|نیزه‌ی مار'), M('← → 1', "The king's charge|تاخت شاه"), M('↓ → 2', 'Red pillars|ستون‌های سرخ'),
  M('↓ → 3', 'Crawling light (low)|نور خزنده (پایین)'), M('← → 2', 'Ring of serpents (both sides)|حلقه‌ی مارها (هر دو طرف)'), M('↓ ← 2', 'Carried by serpents|بر دوش مارها'),
  M('↓ ← 3', 'Cobra dive (jumping)|شیرجه‌ی کبرا (در پرش)'),
  G('Strings|رشته‌ها'),
  M('1 · 1 · 2', 'Three orders|سه فرمان'), M('1 · 2 · 4', "Order, contempt, the jaws|فرمان، تحقیر، آرواره"), M('2 · 1', 'Out of my sight|از جلوی چشمم'), M('3 · 4', 'The stair and the turned back|پله و پشت کردن'),
  M('← 1 · 1', 'Bite and alms|نیش و صدقه'), M('← 1 · 1 · 4', 'Bite, alms, the jaws|نیش، صدقه، آرواره'), M('→ 2 · 2', 'Verdict and rise|حکم و برخیز'), M('→ 3 · 4', 'Parade and dismissal|سان و مرخصی'),
  M('← 3 · 1', 'Crushed and pushed away|له کردن و راندن'),
  G('Strikes|ضربه‌ها'),
  M('← 1', "Serpent's bite (far)|نیش مار (دور)"), M('← 2', 'Open arms (launch)|آغوش باز (پرتاب بالا)'), M('← 3', 'Like an insect (low)|مثل حشره (پایین)'), M('→ 2', 'Verdict (overhead)|حکم (از بالا)'),
  M('→ 3', 'Parade step|گام سان'), M('→ 4', 'Seat of serpents|تخت مارها'), M('↓ 2', 'The king rises (launch)|برخاستن شاه (پرتاب بالا)'), M('↓ 3', 'Along the floor (low)|خزیدن روی زمین (پایین)'), M('↓ 4', 'Reins (low)|افسار (پایین)'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Serpent getup|برخاستن با مارها'), M('↑ 3', 'From the cushions (low)|از روی بالش (پایین)'),
  ...always("The serpents' feast|ضیافت مارها", 'Untouched|بی‌آن‌که دست بزند'),
];
