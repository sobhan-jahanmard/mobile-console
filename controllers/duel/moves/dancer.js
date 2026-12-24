import { G, M, always } from './common.js';

export default [
  G('Solos|تک‌رقص‌ها'),
  M('↓ → 1', 'Ring of fire (flies all the way)|حلقه‌ی آتش (تا ته میدان)'), M('← → 1', 'Encore (out and back)|دوباره (می‌رود و برمی‌گردد)'), M('↓ ← 1', 'Rolling hoop (low)|حلقه‌ی غلتان (پایین)'),
  M('↓ → 3', 'Breath through the ring|نفس آتش از میان حلقه'), M('← → 2', 'Leap and wheel|پرش و چرخ'), M('↓ → 4', 'Carousel|چرخ‌وفلک آتش'), M('↓ ← 2', 'Sunrise|طلوع'),
  M('↓ ← 3', 'Falling sun (jumping)|خورشید افتان (در پرش)'),
  G('Dances|رقص‌ها'),
  M('1 · 2 · 4', 'Half turn, frame, twirl|نیم‌چرخ، قاب، چرخ'), M('1 · 1 · 2', 'Three beats|سه‌ضرب'), M('2 · 1 · 2', 'Down on one knee|زانو بر زمین'),
  M('2 · 4 · 4', 'Cartwheel dance|رقص چرخ‌وفلک'), M('4 · 4', 'Cartwheel and twirl|چرخ‌وفلک و چرخ'), M('3 · 3 · 2', 'Pirouettes to the sky|پیروئت تا آسمان'),
  M('← 1 · 4 · 3', 'Sash and butterfly|شال و پروانه'), M('← 1 · 4 · 2', 'Sash to the sky|شال تا آسمان'), M('→ 2 · 1 · 1', 'Crown and two beats|تاج و دو ضرب'),
  M('→ 3 · 4', 'Arabesque and scissors|آرابسک و قیچی'), M('→ 4 · 2 · 2', 'Low, high, sky|پایین، بالا، آسمان'), M('↓ 4 · 4', 'Floor twirl|چرخ روی زمین'),
  G('Steps|گام‌ها'),
  M('← 1', 'Sash of fire|شال آتش'), M('← 2', 'Backbend ring (throws up)|حلقه از کمرخم (به هوا)'), M('→ 2', 'Falling crown (overhead)|تاج افتان (از بالا)'), M('← 3', 'Scorpion (overhead)|عقرب (از بالا)'),
  M('→ 3', 'Arabesque|آرابسک'), M('→ 4', 'Crossed heel (low)|پاشنه‌ی ضربدری (پایین)'), M('↓ 2', 'Spiral (throws up)|مارپیچ (به هوا)'),
  M('↓ 4', 'Turn on one hand (low)|چرخ روی یک دست (پایین)'), M('← 4', 'Sitting spin (sweeps)|چرخ نشسته (جارو)'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Rising coil|پیچ صعودی'), M('↑ 3', 'Floor fan|بادبزن زمین'),
  ...always('Last dance|آخرین رقص', 'The last waltz|آخرین والس'),
];
