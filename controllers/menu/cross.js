// شکل صلیب چهارجهته (۲۹۶×۲۹۶ واحد). گودی ثابته و «cap» موقع فشار به همون سمت کج می‌شه (style.css).
function plus(inset, dy = 0) {
  const a = 8 + inset, r = 20 - inset * 0.6, w = 104 + inset, W = 192 - inset, E = 288 - inset;
  return `M${w + r} ${a + dy}H${W - r}q${r} 0 ${r} ${r}V${w + dy}H${E - r}q${r} 0 ${r} ${r}V${W - r + dy}q0 ${r}-${r} ${r}H${W}V${E - r + dy}q0 ${r}-${r} ${r}` +
    `H${w + r}q-${r} 0-${r}-${r}V${W + dy}H${a + r}q-${r} 0-${r}-${r}V${w + r + dy}q0-${r} ${r}-${r}H${w}V${a + r + dy}q0-${r} ${r}-${r}z`;
}
const ARROWS = { up: [148, 56, 0], right: [240, 148, 90], down: [148, 240, 180], left: [56, 148, -90] };
// سایه روی بازویی که پایین رفته
const SHADE = { up: 'x1="0" y1="1" x2="0" y2="0"', right: '', down: 'x1="0" y1="0" x2="0" y2="1"', left: 'x1="1" x2="0"' };

export function drawCross() {
  return `<svg class="well" viewBox="0 0 296 296"><path d="${plus(-4, 3)}" fill="#ffffff2b"/><path d="${plus(-4)}" fill="#0b0d11"/></svg>
    <svg class="cap" viewBox="0 0 296 296"><defs>
      <linearGradient id="mEdge" x2="0" y2="1"><stop stop-color="#8f9bb1"/><stop offset="1" stop-color="#2f3644"/></linearGradient>
      <linearGradient id="mFace" x2="0" y2="1"><stop stop-color="#3a424f"/><stop offset="1" stop-color="#1c212a"/></linearGradient>
      ${Object.entries(SHADE).map(([dir, line]) => `<linearGradient id="m-${dir}" ${line}><stop offset=".62" stop-opacity="0"/><stop offset="1" stop-opacity=".62"/></linearGradient>`).join('')}
    </defs>
    <path d="${plus(0, 9)}" fill="#161a21"/><path d="${plus(0)}" fill="url(#mEdge)"/><path d="${plus(1.6)}" fill="url(#mFace)"/>
    <path d="${plus(9)}" fill="#ffffff08" stroke="#0006" stroke-width="1.2"/>
    <circle cx="148" cy="148" r="29" fill="#171b22" stroke="#ffffff1c" stroke-width="1.5"/>
    ${Object.keys(SHADE).map(dir => `<path class="shade ${dir}" d="${plus(0)}" fill="url(#m-${dir})"/>`).join('')}
    <g class="ring"><circle cx="148" cy="148" r="145"/><circle cx="148" cy="148" r="38"/></g>
    ${Object.entries(ARROWS).map(([dir, [x, y, turn]]) => `<path class="arrow ${dir}" transform="translate(${x} ${y}) rotate(${turn})" d="M0-13 18 11H-18z"/>`).join('')}
    </svg>`;
}
