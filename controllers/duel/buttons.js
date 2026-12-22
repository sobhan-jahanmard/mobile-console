// دکمه‌های دسته‌ی «نبرد عناصر». جای هر دکمه در این لیست = بیت اون در ورودی بازی
// (BTN در games/duel/sim.js)، پس ترتیب رو عوض نکن؛ ظاهر، متن و جا آزاده.
// at = جای دکمه:
//   left/top/bottom/right   چهار مثلث مربع ضربه‌ها
//   l1/r1                   دو دکمه‌ی پهن چسبیده به لبه‌ی بالا، زیر انگشت اشاره‌ی چپ و راست
//   hub                     دایره‌ی وسط چهار ضربه: شست همون‌جا می‌مونه و به هر چهار ضربه یک اندازه نزدیکه
// pad = همین دکمه روی دسته‌ی بلوتوثی (شماره‌ها: web/host/gamepads.js). چهار ضربه همون جای خودشون، دفاع روی R2
export const BUTTONS = [
  { at: 'left', pad: 2, label: '1', sub: 'مشت جلو', en: 'Front punch', color: '#ff8f70' },
  { at: 'top', pad: 3, label: '2', sub: 'مشت عقب', en: 'Back punch', color: '#f3c969' },
  { at: 'bottom', pad: 0, label: '3', sub: 'لگد جلو', en: 'Front kick', color: '#86d9a3' },
  { at: 'right', pad: 1, label: '4', sub: 'لگد عقب', en: 'Back kick', color: '#b3a2ff' },
  { at: 'hub', pad: 7, label: 'R2', sub: 'دفاع', en: 'Guard', color: '#6fcdf0' },
  { at: 'r1', pad: 5, label: 'R1', sub: 'گرفتن', en: 'Grab', color: '#f2a7c3' },
  { at: 'l1', pad: 4, label: 'L1', sub: 'ضربه نهایی', en: 'Finisher', color: '#ffffff' },
];
