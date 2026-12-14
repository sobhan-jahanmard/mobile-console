export const sides = ['چپ', 'راست'];
export const menuItems = s => ({
  catalog: ['انتخاب بازی', 'راهنمای بازی', 'کیفیت تصویر · ' + s.res],
  paused: ['ادامه‌ی بازی', 'خروج به منوی اصلی'],
  results: ['بازی دوباره', 'منوی اصلی'],
})[s.screen];

export function title(s) {
  return {
    catalog: s.game?.name, guide: 'راهنمای بازی', sides: 'انتخاب سمت',
    characters: 'انتخاب مبارز', ready: 'آماده‌ای؟', loading: 'در حال بارگذاری…',
    game: s.game?.name, paused: 'توقف بازی', results: s.results?.winner ? s.results.winner.name + ' برنده شد' : 'پایان بازی',
  }[s.screen] || 'کنسول موبایل';
}
