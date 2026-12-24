import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('↓ → 1', 'Serpent spear|نیزه‌ی مار'), M('← → 1', 'Red charge|هجوم سرخ'), M('↓ → 2', 'Red pillars|ستون‌های سرخ'),
  M('↓ → 3', 'Crawling light (low)|نور خزنده (پایین)'), M('← → 2', 'Crescent (both sides)|هلال (هر دو طرف)'), M('↓ ← 2', "The king's wrath|خشم شاه"),
  M('↓ ← 3', 'Falling fangs (jumping)|نیش از آسمان (در پرش)'),
  G('Strings|رشته‌ها'),
  M('1 · 1 · 2', 'Two fists and a slap|دو مشت و سیلی'), M('1 · 2 · 4', 'Fists, both serpents|دو مشت و دو مار'), M('2 · 1', 'The burning fist|مشت سوزان'), M('3 · 4', 'Two kicks|دو لگد'),
  M('← 1 · 1', 'Left and right bite|نیش چپ و راست'), M('← 1 · 1 · 4', 'Three bites|سه نیش'), M('→ 2 · 2', 'Verdict and rise|حکم و خیز'), M('→ 3 · 4', 'Two steps|دو گام'),
  M('← 3 · 1', 'Stamp and burning fist|لگدکوب و مشت سوزان'),
  G('Strikes|ضربه‌ها'),
  M('← 1', "Serpent's bite|نیش مار"), M('← 2', 'Rearing serpents|خیز مارها'), M('← 3', 'Stamp (low)|لگدکوب (پایین)'), M('→ 2', 'Verdict (overhead)|حکم (از بالا)'),
  M('→ 3', 'Step kick|لگد گام'), M('→ 4', 'Trample|پایمال'), M('↓ 2', 'Uppercut|آپرکات'), M('↓ 4', 'Low sweep|جارو'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Serpent getup|برخاستن با مارها'), M('↑ 3', 'Low getup|برخاستن از پایین'),
  ...always("The serpents' feast|ضیافت مارها", 'In the coils|در حلقه‌ی مارها'),
];
