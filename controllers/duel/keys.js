// شکل چهار دکمه‌ی مثلثی: یه مربع که دو قطرش کشیده شده، با یه دایره (R2، دفاع) وسطش.
// هر دکمه داخل یه گودی توی بدنه نشسته: گودی ثابته و خود دکمه موقع فشار می‌ره توش.
const AROUND = 70;                         // how far outside the square a touch still counts
export const BESIDE = 28;                  // the same on the side of the stick, while no thumb is on the stick yet (pad.js)
export const SIZE = 344, HUB = 60;          // ضلع مربع و شعاع دکمه‌ی گرد وسط (همون واحد --u در style.css)
const M = SIZE / 2;
const TURN = { left: 0, top: 1, right: 2, bottom: 3 };

// خط دور مثلث چپ، inset واحد رو به داخل، بعد چرخش ۹۰ درجه‌ای برای بقیه
function outline(at, inset = 0) {
  const r = 15 - inset * 0.6, e = inset + r, d = (5 + inset + r), ring = HUB + 8 + inset + r;
  const h = Math.SQRT1_2, n = [-h, h];                         // n: از قطر به طرف داخل مثلث (نیمه‌ی بالا)
  const on = (L) => [M - L * h + d * n[0], M - L * h + d * n[1]];
  const A = on((M - e) * Math.SQRT2 - d), C = on(Math.sqrt(ring * ring - d * d));
  const flip = ([x, y]) => [x, SIZE - y];
  const off = ([x, y], [a, b]) => [x + a * r, y + b * r];
  const toHub = (p) => { const l = Math.hypot(M - p[0], M - p[1]); return [(M - p[0]) / l, (M - p[1]) / l]; };
  const up = [h, -h];
  const top = [off(A, [-1, 0]), off(A, up), off(C, up), off(C, toHub(C))];
  const pts = [...top, ...top.map(flip).reverse()].map(([x, y]) => {
    for (let i = 0; i < TURN[at]; i++) [x, y] = [SIZE - y, x];
    return x.toFixed(1) + ' ' + y.toFixed(1);
  });
  const arc = (p, rad = r, sweep = 1) => `A${rad.toFixed(1)} ${rad.toFixed(1)} 0 0 ${sweep} ${p}`;
  return `M${pts[0]}${arc(pts[1])}L${pts[2]}${arc(pts[3])}${arc(pts[4], ring - r, 0)}${arc(pts[5])}L${pts[6]}${arc(pts[7])}Z`;
}

export function mix(a, b, t) {
  const v = (s, i) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(v(a, i) * t + v(b, i) * (1 - t)).toString(16).padStart(2, '0')).join('');
}

const TEXT = { left: [54, M - 4], top: [M, 44], right: [SIZE - 54, M - 4], bottom: [M, SIZE - 62] };
const DARK = '#1b212c';

const circle = (r) => `M${M - r} ${M}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`;

export function drawKeys(keys, [hub, h]) {
  const grad = (id, a, b) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${M * 0.6}" y1="0" x2="${M * 1.4}" y2="${SIZE}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  return `<svg class="keys" viewBox="0 0 ${SIZE} ${SIZE}"><defs>
    ${grad('kEdge', '#8a96ac', '#2b3240')}
    <filter id="kSoft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="7"/></filter>
    ${keys.map(([b, i]) => `
      ${grad('kFace' + i, mix(b.color, '#313946', 0.07), mix(b.color, '#171c25', 0.04))}
      ${grad('kLit' + i, mix(b.color, '#12161e', 0.30), mix(b.color, '#12161e', 0.66))}
      <clipPath id="kWell${i}"><path d="${outline(b.at, -2)}"/></clipPath>
      <clipPath id="kCap${i}"><path d="${outline(b.at, -2)}"/><path d="${outline(b.at, -2)}" transform="translate(0 -9)"/></clipPath>`).join('')}
      ${grad('kFace' + h, mix(hub.color, '#313946', 0.24), mix(hub.color, '#171c25', 0.14))}
      ${grad('kLit' + h, mix(hub.color, '#12161e', 0.45), mix(hub.color, '#12161e', 0.8))}
      <clipPath id="kWell${h}"><path d="${circle(HUB + 2)}"/></clipPath>
      <clipPath id="kCap${h}"><path d="${circle(HUB + 2)}"/><path d="${circle(HUB + 2)}" transform="translate(0 -9)"/></clipPath>
    </defs>
    ${keys.map(([b, i]) => {
      const [x, y] = TEXT[b.at], body = outline(b.at), dish = outline(b.at, 7);
      return `<g class="key" data-i="${i}" style="--bc:${b.color}">
        <path class="line dark" d="${outline(b.at, 2)}"/><path class="line" d="${outline(b.at, 2)}"/>
        <path class="lip" d="${outline(b.at, -3)}"/><path class="well" d="${outline(b.at, -2)}"/>
        <g clip-path="url(#kCap${i})">
          <g class="cap">
            <path d="${body}" transform="translate(0 7)" fill="${mix(b.color, '#0b0e14', 0.2)}"/>
            <path d="${body}" fill="url(#kEdge)"/><path d="${outline(b.at, 1.4)}" fill="url(#kFace${i})"/>
            <path class="lit" d="${outline(b.at, 1.4)}" fill="url(#kLit${i})"/>
            <path class="dish" d="${dish}"/>
            <text class="num" x="${x}" y="${y + 9}">${b.label}</text><text class="sub" x="${x}" y="${y + 31}">${b.sub}</text>
          </g>
        </g>
        <g clip-path="url(#kWell${i})"><path class="shade" d="M-40-40H${SIZE + 40}V${SIZE + 40}H-40Z${outline(b.at, -2)}" transform="translate(0 15)" fill-rule="evenodd" filter="url(#kSoft)"/></g></g>`;
    }).join('')}
      <g class="key hub" data-i="${h}" style="--bc:${hub.color}">
        <path class="line dark" d="${circle(HUB - 2)}"/><path class="line" d="${circle(HUB - 2)}"/>
        <path class="lip" d="${circle(HUB + 3)}"/><path class="well" d="${circle(HUB + 2)}"/>
        <g clip-path="url(#kCap${h})"><g class="cap">
          <path d="${circle(HUB)}" transform="translate(0 7)" fill="${mix(hub.color, '#0b0e14', 0.2)}"/>
          <path d="${circle(HUB)}" fill="url(#kEdge)"/><path d="${circle(HUB - 1.6)}" fill="url(#kFace${h})"/>
          <path class="lit" d="${circle(HUB - 1.6)}" fill="url(#kLit${h})"/>
          <path class="ring" d="${circle(HUB - 9)}"/>
          <text class="num" x="${M}" y="${M + 9}">${hub.label}</text><text class="sub" x="${M}" y="${M + 30}">${hub.sub}</text>
        </g></g>
        <g clip-path="url(#kWell${h})"><path class="shade" d="M-40-40H${SIZE + 40}V${SIZE + 40}H-40Z${circle(HUB + 2)}" transform="translate(0 12)" fill-rule="evenodd" filter="url(#kSoft)"/></g></g></svg>`;
}

// کدوم بخش مربع زیر انگشته؟ x و y نسبت به مرکز، half = نصف ضلع.
export function hitKeys(x, y, half, left = AROUND) {
  const ax = Math.abs(x), ay = Math.abs(y), unit = half / M;
  // A thumb that lands a little outside still means the nearest button. 1 needs it most: beside it lies the zone of the stick
  if (Math.max(ax, ay) > half + AROUND * unit || -x > half + left * unit) return [];
  if (Math.hypot(x, y) < (HUB - 2) * unit) return ['hub'];
  const h = x < 0 ? 'left' : 'right', v = y < 0 ? 'top' : 'bottom';
  // روی خط بین دو مثلث: هر دو با هم (مثلاً ۱+۳ = گرفتن)
  if (Math.abs(ax - ay) < 15 * unit) return [h, v];
  return [ax > ay ? h : v];
}
