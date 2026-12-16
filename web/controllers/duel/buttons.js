// دکمه‌های دسته‌ی «نبرد عناصر». جای هر دکمه در این لیست = بیت اون در ورودی بازی
// (BTN در games/duel/sim.js)، پس ترتیب رو عوض نکن؛ ظاهر، متن و جا آزاده.
// at = جای دکمه:
//   left/top/bottom/right   چهار مثلث مربع ضربه‌ها
//   hub                     دایره‌ی وسط مربع؛ لبه‌اش با مثلث کنارش با هم زده می‌شه (ضربه‌ی قوی با یک شست)
//   side                    دکمه‌ی گرد کنار جوی‌استیک، برای شست چپ
//   edge                    نوار نازک چسبیده به لبه‌ی راست صفحه
export const BUTTONS = [
  { at: 'left', label: '1', sub: 'مشت جلو', color: '#ff8f70' },
  { at: 'top', label: '2', sub: 'مشت عقب', color: '#f3c969' },
  { at: 'bottom', label: '3', sub: 'لگد جلو', color: '#86d9a3' },
  { at: 'right', label: '4', sub: 'لگد عقب', color: '#b3a2ff' },
  { at: 'edge', label: 'دفاع', color: '#6fcdf0' },
  { at: 'side', label: 'پرتاب', color: '#d5dbe8' },
  { at: 'hub', label: 'قدرت', color: '#ffffff' },
];
