// The team: kits, players and how they play. One for now, more come later as another line in KITS, STYLE and PLAYERS. Both sides can take
// it, the second one plays in the away kit. Nobody here exists: no real club, name, badge or player. No graphics and no rules in this file.
// pattern: plain | stripes | hoops | half | sash
export const KITS = {
  anar: { home: { shirt: '#17388f', alt: '#8c1034', pattern: 'stripes', shorts: '#132a6b', socks: '#132a6b', ink: '#f6c945' }, away: { shirt: '#dedacd', alt: '#8c1034', pattern: 'sash', shorts: '#dedacd', socks: '#dedacd', ink: '#17388f' } },
};
export const kitOf = (id, second) => (KITS[id] || Object.values(KITS)[0])[second ? 'away' : 'home'];
export const KEEPERS = [
  { shirt: '#c9e23a', alt: '#a6bd1f', pattern: 'plain', shorts: '#22262c', socks: '#c9e23a', ink: '#22262c' },
  { shirt: '#ff7ac0', alt: '#d94f99', pattern: 'plain', shorts: '#22262c', socks: '#ff7ac0', ink: '#22262c' },
];
export const SKINS = ['#c98f68', '#7d4c31', '#b57a52', '#4d2f20', '#d6a37c', '#935e3c'];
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
  anar: { formation: 433, add: [0, 1, 1, 3, 3, -3, -3, 0, -3, 1], press: 0.7, line: 0.62, wide: 0.45, direct: 0.28, dare: 0.65 },
};
// number, name, Persian name, then what is special about him: ratings +/-, stars, look [skin, hair colour, hair style, height, build]
const P = (n, en, fa, look, o = {}) => ({ n, en, fa, look, ...o });
const PLAYERS = {
  anar: [
    P(1, 'Barzin', 'برزین', [0, 2, 0, 1.05, 1.04]), P(2, 'Navdar', 'ناودار', [2, 0, 2, 0.98, 0.96]), P(4, 'Lengar', 'لنگر', [5, 1, 0, 1.04, 1.07]), P(5, 'Sakhreh', 'صخره', [1, 1, 3, 1.05, 1.08]), P(3, 'Torang', 'تورنگ', [4, 4, 2, 0.97, 0.96]),
    P(6, 'Gordan', 'گردان', [0, 0, 4, 1, 1.02]), P(8, 'Badban', 'بادبان', [2, 3, 0, 1, 1], { stars: 4 }), P(10, 'Azarak', 'آذرک', [0, 2, 2, 0.96, 0.94], { stars: 5, add: { pass: 5, dribble: 5, shot: 3, defence: -12, strength: -8 } }),
    P(7, 'Tondar', 'تندر', [3, 1, 1, 0.98, 0.97], { stars: 5, add: { pace: 5, dribble: 3, pass: -6 } }), P(11, 'Partov', 'پرتو', [4, 4, 5, 0.97, 0.95], { stars: 5, add: { shot: 3 } }), P(9, 'Akhgar', 'اخگر', [2, 0, 0, 1.03, 1.04], { add: { shot: 5, pass: -4 } }),
  ],
};

export const TEAMS = Object.keys(PLAYERS);
/** A team ready to play: {formation, style, players: [{n, en, fa, role, u, w, stars, look, r: {pace: 0-1, ...}}]} */
export function squad(id, formation) {
  const team = PLAYERS[id] ? id : TEAMS[0], style = STYLE[team], places = FORMATIONS[formation || style.formation];
  const players = PLAYERS[team].map((p, i) => {
    const place = places[i], r = {};
    RATINGS.forEach((name, k) => { r[name] = Math.max(0.05, Math.min(0.99, (ROLE[place.role][k] + style.add[k] + (p.add?.[name] || 0) + (i * 7 + k * 5) % 5 - 2) / 100)); });
    return { ...p, ...place, stars: p.stars || Math.min(5, STARS[place.role]), r };
  });
  return { id: team, formation: formation || style.formation, style, players };
}
