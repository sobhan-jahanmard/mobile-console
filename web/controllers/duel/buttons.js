// دکمه‌های دسته‌ی «نبرد عناصر». جای هر دکمه در این لیست = بیت اون در ورودی بازی
// (BTN در games/duel/sim.js)، پس ترتیب رو عوض نکن؛ ظاهر، متن و جا آزاده.
// at = جای دکمه:
//   left/top/bottom/right   چهار مثلث مربع ضربه‌ها
//   l1/r1                   دو دکمه‌ی پهن چسبیده به لبه‌ی بالا، زیر انگشت اشاره‌ی چپ و راست
//   edge                    نوار نازک چسبیده به لبه‌ی راست صفحه
export const BUTTONS = [
  { at: 'left', label: '1', sub: 'مشت جلو', color: '#ff8f70' },
  { at: 'top', label: '2', sub: 'مشت عقب', color: '#f3c969' },
  { at: 'bottom', label: '3', sub: 'لگد جلو', color: '#86d9a3' },
  { at: 'right', label: '4', sub: 'لگد عقب', color: '#b3a2ff' },
  { at: 'edge', label: 'دفاع', color: '#6fcdf0' },
  { at: 'r1', label: 'R1', sub: 'گرفتن', color: '#f2a7c3' },
  { at: 'l1', label: 'L1', sub: 'قدرت', color: '#ffffff' },
];
