// The four invented teams: kits, players and how they play. Nobody here exists. No graphics and no rules in this file.
// pattern: plain | stripes | hoops | half | sash
export const KITS = {
  atash: { home: { shirt: '#d3202f', alt: '#8e0f1d', pattern: 'stripes', shorts: '#f4f4f4', socks: '#d3202f', ink: '#ffffff' }, away: { shirt: '#f2f2f2', alt: '#d3202f', pattern: 'sash', shorts: '#8e0f1d', socks: '#f2f2f2', ink: '#8e0f1d' } },
  moj: { home: { shirt: '#1d5fd1', alt: '#0d2f78', pattern: 'hoops', shorts: '#0d2f78', socks: '#1d5fd1', ink: '#ffffff' }, away: { shirt: '#ffd23c', alt: '#e0a800', pattern: 'plain', shorts: '#0d2f78', socks: '#ffd23c', ink: '#0d2f78' } },
  sarv: { home: { shirt: '#12966a', alt: '#e9f5ef', pattern: 'half', shorts: '#e9f5ef', socks: '#12966a', ink: '#0b2e22' }, away: { shirt: '#20252d', alt: '#12966a', pattern: 'sash', shorts: '#20252d', socks: '#12966a', ink: '#ffffff' } },
  shafaq: { home: { shirt: '#f07f1a', alt: '#1b1b1f', pattern: 'sash', shorts: '#1b1b1f', socks: '#f07f1a', ink: '#ffffff' }, away: { shirt: '#6b3fb5', alt: '#4b2788', pattern: 'stripes', shorts: '#f4f4f4', socks: '#6b3fb5', ink: '#ffffff' } },
};
export const KEEPERS = [
  { shirt: '#c9e23a', alt: '#a6bd1f', pattern: 'plain', shorts: '#22262c', socks: '#c9e23a', ink: '#22262c' },
  { shirt: '#ff7ac0', alt: '#d94f99', pattern: 'plain', shorts: '#22262c', socks: '#ff7ac0', ink: '#22262c' },
];
export const SKINS = ['#e0ac86', '#8d5a3b', '#c98d63', '#5b3826', '#efc4a2', '#a66e48'];
export const HAIR = ['#1c1512', '#0f0d0d', '#4a2d18', '#14100e', '#b98a4a', '#2a1a12'];

// ---------- Formations ----------
// role, u: -1 own goal to 1 theirs, w: -1 to 1 across. Always the keeper first and the forwards last.
const F = text => text.trim().split(/\s*\n\s*/).map(l => { const [role, u, w] = l.split(' '); return { role, u: +u, w: +w }; });
export const FORMATIONS = {
  433: F(`GK -1 0
    FB -0.55 0.72
    CB -0.66 0.24
    CB -0.66 -0.24
    FB -0.55 -0.72
    DM -0.32 0
    CM -0.08 0.36
    CM -0.08 -0.36
    W 0.34 0.76
    W 0.34 -0.76
    ST 0.46 0`),
  442: F(`GK -1 0
    FB -0.56 0.72
    CB -0.66 0.24
    CB -0.66 -0.24
    FB -0.56 -0.72
    CM -0.2 0.2
    CM -0.2 -0.2
    W 0.06 0.78
    W 0.06 -0.78
    ST 0.42 0.17
    ST 0.42 -0.17`),
  4231: F(`GK -1 0
    FB -0.55 0.72
    CB -0.66 0.24
    CB -0.66 -0.24
    FB -0.55 -0.72
    DM -0.34 0.2
    DM -0.34 -0.2
    AM 0.12 0
    W 0.24 0.76
    W 0.24 -0.76
    ST 0.48 0`),
};

// ---------- Ratings, 0 to 100 ----------
export const RATINGS = ['pace', 'accel', 'shot', 'pass', 'dribble', 'defence', 'strength', 'stamina', 'heading', 'keeping'];
const ROLE = {
  GK: [50, 55, 30, 62, 40, 30, 72, 60, 50, 80], CB: [64, 60, 38, 63, 48, 82, 82, 70, 80, 5], FB: [80, 78, 48, 70, 66, 74, 66, 84, 58, 5], DM: [66, 66, 58, 77, 66, 78, 76, 84, 66, 5],
  CM: [70, 72, 67, 81, 74, 64, 66, 84, 56, 5], AM: [74, 78, 76, 82, 82, 42, 56, 74, 52, 5], W: [86, 86, 72, 72, 83, 44, 54, 78, 48, 5], ST: [82, 80, 83, 66, 76, 34, 76, 72, 76, 5],
};
const STARS = { GK: 1, CB: 1, FB: 2, DM: 2, CM: 3, AM: 4, W: 4, ST: 3 };
// Character of a team: what it is better and worse at than the average. Every row adds up to 0. press: how early it goes for the
// ball, line: how high the defence stands, wide: how much it plays over the wings, direct: long balls, dare: skills and long shots
const STYLE = {
  //        pace acc shot pass drib def  str stam head keep
  atash: { formation: 433, add: [3, 3, 3, -5, 0, -2, 0, 3, -3, -2], press: 1, line: 0.8, wide: 0.6, direct: 0.55, dare: 0.6 },
  moj: { formation: 4231, add: [-3, 0, -2, 7, 5, -2, -4, 1, -5, 3], press: 0.6, line: 0.6, wide: 0.4, direct: 0.15, dare: 0.45 },
  sarv: { formation: 442, add: [-2, -3, 1, -3, -4, 6, 4, 0, 4, -3], press: 0.4, line: 0.35, wide: 0.8, direct: 0.7, dare: 0.2 },
  shafaq: { formation: 433, add: [0, 1, 1, 0, 5, -4, -2, -4, -1, 4], press: 0.5, line: 0.5, wide: 0.5, direct: 0.35, dare: 1 },
};
// number, name, Persian name, then what is special about him: ratings +/-, stars, look [skin, hair colour, hair style, height, build]
const P = (n, en, fa, look, o = {}) => ({ n, en, fa, look, ...o });
const PLAYERS = {
  atash: [
    P(1, 'Barzin', 'برزین', [0, 0, 1, 1.05, 1.05]), P(2, 'Tirad', 'تیراد', [2, 1, 0, 0.98, 0.98]), P(4, 'Kavir', 'کویر', [1, 1, 3, 1.04, 1.08]), P(5, 'Sangar', 'سنگر', [0, 2, 1, 1.05, 1.1]), P(3, 'Olang', 'اُلنگ', [4, 4, 2, 0.98, 0.96]),
    P(6, 'Gordan', 'گردان', [2, 0, 4, 1, 1.02]), P(8, 'Shurab', 'شوراب', [5, 1, 1, 0.99, 1]), P(10, 'Azarak', 'آذرک', [0, 0, 5, 0.97, 0.95], { stars: 4, add: { pass: 6, dribble: 6, defence: -12 } }),
    P(7, 'Tondar', 'تندر', [3, 1, 0, 0.98, 0.97], { stars: 5, add: { pace: 5, dribble: 3, pass: -8 } }), P(11, 'Sholeh', 'شعله', [2, 0, 2, 0.97, 0.94]), P(9, 'Akhgar', 'اخگر', [1, 1, 3, 1.03, 1.04], { add: { shot: 6, pass: -6 } }),
  ],
  moj: [
    P(1, 'Sahel', 'ساحل', [2, 0, 1, 1.05, 1]), P(2, 'Navdar', 'ناودار', [0, 2, 2, 0.98, 0.96]), P(4, 'Lengar', 'لنگر', [5, 1, 0, 1.04, 1.06]), P(5, 'Sakhreh', 'صخره', [1, 1, 3, 1.05, 1.06]), P(3, 'Torang', 'تورنگ', [4, 4, 1, 0.97, 0.96]),
    P(6, 'Marjan', 'مرجان', [0, 0, 5, 0.99, 0.98]), P(8, 'Badban', 'بادبان', [2, 3, 0, 1, 1]), P(10, 'Daryan', 'دریان', [0, 5, 2, 0.96, 0.93], { stars: 5, add: { pass: 7, dribble: 5, strength: -12 } }),
    P(7, 'Nasimak', 'نسیمک', [3, 1, 4, 0.97, 0.95]), P(11, 'Kaftar', 'کفتر', [2, 0, 1, 0.98, 0.96]), P(9, 'Nahang', 'نهنگ', [1, 1, 0, 1.04, 1.07], { add: { heading: 6, strength: 5, pace: -11 } }),
  ],
  sarv: [
    P(1, 'Bolandi', 'بلندی', [0, 2, 0, 1.06, 1.04]), P(2, 'Riseh', 'ریسه', [5, 1, 1, 1, 1]), P(4, 'Tanavar', 'تناور', [2, 0, 3, 1.06, 1.12], { add: { strength: 6, heading: 4, pace: -10 } }), P(5, 'Saroj', 'ساروج', [1, 1, 0, 1.05, 1.08]), P(3, 'Pichak', 'پیچک', [0, 0, 2, 0.98, 0.97]),
    P(6, 'Jangal', 'جنگل', [3, 1, 4, 1.01, 1.06]), P(8, 'Tabar', 'تبر', [2, 3, 1, 1, 1.03]), P(7, 'Barg', 'برگ', [4, 4, 5, 0.98, 0.95], { add: { pass: 5, strength: -5 } }),
    P(11, 'Chaman', 'چمن', [0, 0, 0, 0.97, 0.95]), P(9, 'Balut', 'بلوط', [5, 1, 3, 1.05, 1.1], { add: { heading: 6, pace: -6 } }), P(10, 'Afra', 'افرا', [2, 5, 2, 0.99, 0.98], { stars: 4, add: { dribble: 6, heading: -6 } }),
  ],
  shafaq: [
    P(1, 'Mahtab', 'مهتاب', [4, 4, 1, 1.05, 1]), P(2, 'Sepidar', 'سپیدار', [2, 0, 0, 0.98, 0.96]), P(4, 'Damavar', 'دماور', [3, 1, 3, 1.04, 1.07]), P(5, 'Sotun', 'ستون', [0, 2, 1, 1.05, 1.06]), P(3, 'Rangin', 'رنگین', [5, 1, 5, 0.98, 0.97]),
    P(6, 'Shabrang', 'شبرنگ', [1, 1, 0, 1, 1.03]), P(8, 'Ofogh', 'افق', [0, 0, 4, 0.99, 0.98], { stars: 4 }), P(10, 'Setareh', 'ستاره', [2, 0, 2, 0.97, 0.94], { stars: 5, add: { dribble: 6, shot: 3, defence: -9 } }),
    P(7, 'Shahab', 'شهاب', [5, 1, 1, 0.98, 0.95], { stars: 5 }), P(11, 'Partov', 'پرتو', [4, 4, 5, 0.97, 0.95], { stars: 5, add: { shot: 4, pass: -4 } }), P(9, 'Kahkesh', 'کهکش', [3, 1, 0, 1.03, 1.03]),
  ],
};

/** A team ready to play: {formation, style, players: [{n, en, fa, role, u, w, stars, look, r: {pace: 0-1, ...}}]} */
export function squad(id, formation) {
  const team = PLAYERS[id] ? id : 'atash', style = STYLE[team], places = FORMATIONS[formation || style.formation];
  const players = PLAYERS[team].map((p, i) => {
    const place = places[i], r = {};
    RATINGS.forEach((name, k) => { r[name] = Math.max(0.05, Math.min(0.99, (ROLE[place.role][k] + style.add[k] + (p.add?.[name] || 0) + (i * 7 + k * 5) % 5 - 2) / 100)); });
    return { ...p, ...place, stars: p.stars || Math.min(5, STARS[place.role]), r };
  });
  return { id: team, formation: formation || style.formation, style, players };
}
export const TEAMS = Object.keys(PLAYERS);
export const NUMBERS = PLAYERS.atash.map(p => p.n);
