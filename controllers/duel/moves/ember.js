import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('↓ → 1', 'Blazing coal|زغال گداخته'), M('← → 1', 'Molten chain (pulls)|زنجیر مذاب (می‌کشد)'), M('← → 2', 'Burning cut|برش سوزان'),
  M('↓ → 2', 'Ember rises|برخاستن اخگر'), M('↓ → 3', 'The earth opens|شکافتن زمین'), M('↓ ← 1', 'Breath of the furnace|نفس کوره'),
  M('↓ ← 4', 'Outburst (both sides)|فوران (هر دو سو)'), M('↓ ← 3', 'Falling ember (jumping)|سقوط اخگر (در پرش)'),
  G('Strings|رشته‌ها'),
  M('1 · 1 · 2', 'Back fist, elbow, hook|پشت مشت، آرنج، هوک'), M('1 · 1 · 3', 'Back fist, elbow, leaping knee|پشت مشت، آرنج، زانوی جهشی'), M('1 · 2 · 4', 'Back fist, rising elbow, high shin|پشت مشت، آرنج بالارو، ساق بلند'),
  M('2 · 1 · 4', 'Two elbows, high shin|دو آرنج و ساق بلند'), M('2 · 2 · 3', 'Elbow, hook, leaping knee|آرنج، هوک، زانوی جهشی'), M('3 · 3 · 2', 'Two knees, bull horns (launch)|دو زانو و شاخ گاو (پرتاب)'),
  M('3 · 4', 'Knee, high shin|زانو و ساق بلند'), M('4 · 3', 'Shin, leaping knee|ساق و زانوی جهشی'), M('← 1 · 3', 'Turning elbow, leaping knee|آرنج چرخان و زانوی جهشی'),
  M('↓ 1 · 2', 'Body stab, liver hook|مشت شکم و هوک کبد'), M('↓ 3 · 2', 'Calf chop, bull horns (launch)|تبر ساق و شاخ گاو (پرتاب)'), M('→ 4 · 2 · 2', 'Inside kick, elbow, hook|ضربه‌ی درون پا، آرنج، هوک'),
  G('Strikes|ضربه‌ها'),
  M('← 1', 'Turning elbow|آرنج چرخان'), M('← 2', 'Bull horns (launch)|شاخ گاو (پرتاب)'), M('← 3', 'Heel on the knee (low)|پاشنه روی زانو (پایین)'), M('← 4', 'Scythe (low)|داس (پایین)'),
  M('→ 2', 'Falling elbow (overhead)|آرنج فرودی (از بالا)'), M('→ 3', 'Flying knee|زانوی پرنده'), M('→ 4', 'Inside kick (low)|ضربه‌ی درون پا (پایین)'), M('↓ 2', 'Liver hook|هوک کبد'), M('↓ 4', 'Seated sweep (low)|جاروی نشسته (پایین)'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Rising elbow|آرنج برخاستن'), M('↑ 3', 'Low getup|برخاستن از پایین'),
  ...always('The furnace|کوره', 'The clinch|گلاویز'),
];
