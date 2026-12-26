import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('↓ → 1', 'Thrown dagger|پرتاب خنجر'), M('← → 1', 'Run in, crossing moon|دویدن و ماه متقاطع'), M('↓ → 2', 'Eagle rises|برخاستن عقاب'),
  M('↓ → 3', 'Under the wall (low)|از زیر دیوار (پایین)'), M('← → 2', 'The vow (three cuts)|پیمان (سه برش)'), M('↓ ← 1', 'Smoke (from anywhere, other side)|دود (از هر جا، آن سوی حریف)'),
  M('↓ ← 4', 'Eagle on its prey (overhead)|عقاب روی سینه‌ی شکار (از بالا)'), M('↓ ← 3', 'Eagle falls (jumping)|فرود عقاب (در پرش)'),
  G('Strings|رشته‌ها'),
  M('1 · 1 · 2', 'Two fingers twice, fist under the ribs|دو بار دو انگشت، مشت زیر دنده'), M('1 · 2 · 4', 'Two fingers, straight to the belly, trip (low)|دو انگشت، مشت به شکم، زیرپا (پایین)'), M('2 · 1 · 4', 'Straight to the belly, back fist, flying wheel|مشت به شکم، پشت مشت، چرخ هوایی'), M('2 · 2', 'Turning palm, handstand kick|کف دست چرخان و لگد وارونه'),
  M('3 · 3 · 4', 'Heel over the hands, kick, flying wheel|پاشنه از روی دست، لگد، چرخ هوایی'), M('← 1 · 1 · 4', 'Under the ribs, back fist, trip|زیر دنده، پشت مشت، زیرپا'), M('← 3 · 2', 'Foot hook, handstand kick|قلاب پا و لگد وارونه'),
  M('→ 3 · 4', 'Leaping kick, flying wheel|لگد پرشی و چرخ هوایی'), M('→ 2 · 1 · 1', 'Somersault heel, two fingers twice|پاشنه‌ی معلق و دو بار دو انگشت'), M('4 · 4', 'Scissors and trip (low)|قیچی و زیرپا (پایین)'),
  G('Strikes|ضربه‌ها'),
  M('← 1', 'Fist under the ribs|مشت زیر دنده'), M('← 2', 'Backflip kick|لگد پشتک'), M('← 3', 'Foot hook (low)|قلاب پا (پایین)'), M('→ 2', 'Somersault heel (overhead)|پاشنه‌ی معلق (از بالا)'),
  M('→ 3', 'Leaping kick|لگد پرشی'), M('→ 4', 'Butterfly kick|لگد پروانه‌ای'), M('4', 'Scissors on one hand|قیچی روی یک دست'), M('↓ 2', 'Palm to the sky|کف دست صعودی'), M('↓ 3', 'Rolling heel (low)|پاشنه‌ی غلتان (پایین)'), M('↓ 4', 'Spider sweep (low)|جاروی عنکبوتی (پایین)'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Kip-up kick|برخاستن با لگد'), M('↑ 3', 'Low getup|برخاستن از پایین'),
  ...always('The night of Alamut|شب الموت', 'The noose|حلقه‌ی دار'),
];
