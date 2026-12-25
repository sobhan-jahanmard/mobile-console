// The select page: each fighter stands whole on a stage beside the list and turns under a finger, on every screen alike.
// He is not drawn in 3D here: a TV browser and the host phone could not carry that next to the game. The game's renderer
// photographed him from all sides once (scripts/duel-stands.mjs), and turning goes through those pictures.
// No syntax newer than Chrome 73: TV browsers load this page too.
export const FRAMES = 32, COLS = 8;
/** The first view: a little toward the middle of the page. [left stage, right stage] */
export const START = [28, 4];
/** Where he stands in a picture: this share of its height above its lower edge */
export const FOOT = .08;
/** A finger that goes this share of the stage's width has turned him once */
const ONCE = 1.15;

export const wrapTurn = n => (n % FRAMES + FRAMES) % FRAMES;
export const standPicture = (game, c, skin, side) => `/games/${game.id}/assets/stands/${c.id}${skin ? '2' : ''}${side === undefined ? '' : side ? '-r' : '-l'}.webp`;
/** One stage. c.stand: [height of the picture in metres, its width for a height of 1]. inner: what is written on it */
export function stand(game, c, side, skin, cls, inner) {
  return `<div class="stand p${side} ${cls}" data-stage="${side}" data-sheet="${standPicture(game, c, skin)}" style="--c:${c.color};--tall:${c.stand[0]};--wide:${c.stand[1]};--foot:${FOOT}">
    <div class="disc"></div><div class="body"><img src="${standPicture(game, c, skin, side)}" alt=""><i hidden></i></div><div class="spin"></div>${inner}</div>`;
}

// ---------- The page that shows them ----------
/** root: where the page is drawn. After every change of the page or of the players: show(players) */
export function createStages(root) {
  const seats = [0, 1].map(() => ({ sheet: '', at: 0, want: 0, own: null, timer: 0 })), sheets = new Map();
  let frame = 0;
  const find = side => root.querySelector('.stand[data-stage="' + side + '"]');
  // The few sheets seen last stay decoded; one is large in memory
  function load(src) {
    let sheet = sheets.get(src);
    if (sheet) { sheets.delete(src); sheets.set(src, sheet); return sheet; }
    sheet = { ready: false, img: new Image() };
    sheet.img.onload = () => { sheet.ready = true; draw(); };
    sheet.img.src = src;
    sheets.set(src, sheet);
    if (sheets.size > 4) sheets.delete(sheets.keys().next().value);
    return sheet;
  }
  function paint(side) {
    const el = find(side), seat = seats[side];
    if (!el) return;
    const still = el.querySelector('img'), turned = el.querySelector('i'), sheet = sheets.get(seat.sheet);
    // Seen from the front it is the sharp picture. So it is while the sheet is still on its way
    const on = seat.at !== 0 && !!sheet && sheet.ready;
    if (on) {
      const n = wrapTurn(START[side] + seat.at);
      if (!turned.style.backgroundImage) turned.style.backgroundImage = 'url(' + seat.sheet + ')';
      turned.style.backgroundPosition = n % COLS * 100 / (COLS - 1) + '% ' + Math.floor(n / COLS) * 100 / (FRAMES / COLS - 1) + '%';
    }
    turned.hidden = !on;
    still.hidden = on;
  }
  // Another screen hears of a turn in steps: go through the views between them
  function draw() {
    cancelAnimationFrame(frame);
    let moving = false;
    seats.forEach((seat, side) => {
      const way = wrapTurn(seat.want - seat.at + FRAMES / 2) - FRAMES / 2;
      if (way) { seat.at = wrapTurn(seat.at + Math.sign(way) * Math.ceil(Math.abs(way) / 4)); moving = moving || seat.at !== seat.want; }
      paint(side);
    });
    if (moving) frame = requestAnimationFrame(draw);
  }
  return {
    show(players) {
      seats.forEach((seat, side) => {
        const el = find(side), p = players.find(x => x.side === side);
        clearTimeout(seat.timer);
        if (!el || !p) { seat.sheet = ''; seat.own = null; return; }
        const src = el.dataset.sheet, turn = wrapTurn(Number(p.turn) || 0);
        if (src !== seat.sheet) { seat.sheet = src; seat.own = null; seat.at = turn; }      // somebody else: no turning from the last one
        seat.want = seat.own === null ? turn : seat.own;
        // Whoever goes through the list quickly loads nothing but the first views
        if (seat.want || sheets.has(src)) load(src); else seat.timer = setTimeout(() => load(src), 350);
      });
      draw();
    },
    /** A finger on this page turns him at once and waits for nobody. dx: from where it began, in widths of the stage */
    hold(side) { const seat = seats[side]; seat.own = seat.want; seat.from = seat.want; if (seat.sheet) load(seat.sheet); },
    drag(side, dx) {
      const seat = seats[side];
      if (seat.own === null) return null;                    // another fighter came under the finger
      const turn = wrapTurn(Math.round(seat.from - dx / ONCE * FRAMES));
      if (turn === seat.own) return null;
      seat.own = seat.want = seat.at = turn;
      paint(side);
      return turn;
    },
    /** From here on the host's word counts again */
    release(side) { seats[side].own = null; },
  };
}
