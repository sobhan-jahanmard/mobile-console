import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('↓ → 1', 'Three knives|سه چاقو'), M('← → 1', 'Crossing moon|ماه متقاطع'), M('↓ → 2', 'Eagle rises|برخاستن عقاب'),
  M('↓ → 3', 'Under the wall (low)|از زیر دیوار (پایین)'), M('← → 2', 'The vow (three cuts)|پیمان (سه برش)'), M('↓ ← 1', 'Smoke (behind the rival)|دود (پشت حریف)'),
  M('↓ ← 4', 'Leap from the wall (overhead)|پرش از دیوار (از بالا)'), M('↓ ← 3', 'Eagle falls (jumping)|فرود عقاب (در پرش)'),
  G('Strings|رشته‌ها'),
  M('1 · 1 · 2', 'Two palms, elbow|دو کف دست و آرنج'), M('1 · 2 · 4', 'Palms and trip (low)|کف دست و زیرپا (پایین)'), M('2 · 1 · 4', 'Palm, back fist, flying wheel|کف دست، پشت مشت، چرخ هوایی'), M('2 · 2', 'Palm and handstand kick|کف دست و لگد وارونه'),
  M('3 · 3 · 4', 'Two kicks, flying wheel|دو لگد و چرخ هوایی'), M('← 1 · 1 · 4', 'Elbow, back fist, trip|آرنج، پشت مشت، زیرپا'), M('← 3 · 2', 'Shin and handstand kick|ساق و لگد وارونه'),
  M('→ 3 · 4', 'Leaping kick, flying wheel|لگد پرشی و چرخ هوایی'), M('→ 2 · 1 · 1', 'Somersault heel, two palms|پاشنه‌ی معلق و دو کف دست'), M('4 · 4', 'High and low|از بالا به پایین'),
  G('Strikes|ضربه‌ها'),
  M('← 1', 'Elbow|آرنج'), M('← 2', 'Backflip kick|لگد پشتک'), M('← 3', 'Shin kick (low)|لگد ساق (پایین)'), M('→ 2', 'Somersault heel (overhead)|پاشنه‌ی معلق (از بالا)'),
  M('→ 3', 'Leaping kick|لگد پرشی'), M('→ 4', 'Butterfly kick|لگد پروانه‌ای'), M('↓ 2', 'Palm to the sky|کف دست صعودی'), M('↓ 4', 'Spinning sweep|جاروی چرخان'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Kip-up kick|برخاستن با لگد'), M('↑ 3', 'Low getup|برخاستن از پایین'),
  ...always('The night of Alamut|شب الموت', 'Hand over the mouth|دست بر دهان'),
];
