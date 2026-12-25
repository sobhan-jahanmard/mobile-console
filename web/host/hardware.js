// Which picture can this phone draw smoothly, and stay cool? The page before a game (screen "video") marks the answer.
//   1. What it is: the phone's model, processor and memory from the app (window.__device: DeviceInfo.java, DeviceInfo.swift)
//      and the name of its graphics chip from WebGL. Known chips have a class from 0 (weak) to 4 (strong). The weakest of
//      processor, graphics and memory decides.
//   2. What it can do now: a short measurement of the chip (measure). It decides for a chip nobody listed, and takes a known
//      one down a class when it is far slower than it should be (hot, or held back by the system).
//   3. What it has to do: a picture sent to a TV or to friends is also recorded and encoded.
//   4. What really happened: every match on this phone is counted (createFit).
// 2, 3 and 4 together take a known phone down one step at most: a strong phone is never told to use a weak one's picture
// because it was hot or saving power for a while. During a match the picture still gets simpler when it has to (host.js).
import { SIZES, GRAPHICS } from '../shared/labels.js';

/** From light to heavy. A recommendation is always one of these. */
export const STEPS = [['low', '480p'], ['low', '720p'], ['medium', '720p'], ['high', '720p'], ['high', '1080p']];
export const stepOf = (gfx, res) => STEPS.findIndex(([g, r]) => g === gfx && r === res);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** The class of a chip by its name, or null for one that is not known here */
export function chipClass(renderer = '', model = '') {
  const phone = /^(iPhone|iPad)(\d+),/.exec(model);
  if (phone) {
    const n = +phone[2];
    if (phone[1] === 'iPad') return n >= 13 ? 4 : n >= 8 ? 3 : 1;                 // M1 and A14 · A12X, A12Z, A13 · older
    return n >= 14 ? 4 : n >= 12 ? 3 : n === 11 ? 2 : 1;                          // A15 and up · A13, A14 · A12 · older
  }
  const r = renderer.replace(/\((TM|R)\)/gi, '');
  if (/swiftshader|llvmpipe|software|basic render/i.test(r)) return 0;
  let m = /Adreno\s*(\d{3})/i.exec(r);
  if (m) {
    const n = +m[1];
    if (n >= 800) return n >= 820 ? 4 : 3;
    if (n >= 700) return n >= 730 ? 4 : n >= 720 ? 3 : 2;
    if (n >= 600) return n >= 650 ? 3 : n >= 630 ? 2 : 1;
    return n >= 540 ? 1 : 0;
  }
  if (/Immortalis/i.test(r)) return 4;
  m = /Mali-([GT])(\d+)/i.exec(r);
  if (m) {
    const n = +m[2];
    if (m[1].toUpperCase() === 'T') return 0;
    if (n >= 100) return n >= 700 ? 3 : n >= 600 ? 2 : 1;                         // G710, G715, G720, G925 · G610, G615 · G310
    return n >= 77 ? 3 : n === 76 ? 2 : n >= 57 ? 1 : 0;  // G77, G78 · G76 · G57, G68, G71, G72 · G31, G51, G52
  }
  m = /Xclipse\s*(\d+)/i.exec(r);
  if (m) return +m[1] >= 940 ? 4 : +m[1] >= 900 ? 3 : 2;
  if (/PowerVR/i.test(r)) return /D-Series|DXT/i.test(r) ? 3 : 0;
  if (/NVIDIA|GeForce|Radeon|Apple M\d/i.test(r)) return 4;                       // npm run dev on a computer
  if (/Intel/i.test(r)) return 2;
  return null;
}
/**
 * The class of a processor by the name Android gives it (Build.SOC_MODEL: 'SM8650', 'MT6989', 's5e9945', 'Tensor G4'),
 * or null. An iPhone is known by its model (chipClass)
 */
export function socClass(name = '') {
  let m = /^SM(\d{4})/i.exec(name);                                                // Snapdragon 8, 7, 6 and 4
  if (m) { const n = +m[1]; return n >= 8450 ? 4 : n >= 8150 ? 3 : n >= 8000 ? 2 : n >= 7450 ? 3 : n >= 7000 ? 2 : n >= 6350 ? 2 : 1; }
  m = /^MT(\d{4})/i.exec(name);                                                    // Dimensity 9000 · 8000 and 1000 · 7000 and 900 · Helio
  if (m) { const n = +m[1]; return n >= 6980 ? 4 : n >= 6885 ? 3 : n >= 6873 ? 2 : n >= 6781 ? 1 : 0; }
  m = /^s5e(\d{4})/i.exec(name);                                                   // Exynos 2200 · 990, 2100 · 1280 to 1580 · 850
  if (m) { const n = +m[1]; return n >= 9925 ? 4 : n >= 9820 ? 3 : n >= 8825 ? 2 : 1; }
  m = /^Tensor(?: G(\d+))?/i.exec(name);
  return m ? (+m[1] >= 3 ? 4 : 3) : null;
}
/** Without a name: about what a phone with so much memory (MB) and so many processor cores is. null when nothing is known */
const sizeClass = (mb, cores) => mb ? clamp((mb >= 7000 ? 3 : mb >= 5000 ? 2 : mb >= 3300 ? 1 : 0) - (cores && cores < 6 ? 1 : 0), 0, 4) : null;
/** speed: billions of calculations a second from measure(). The limits follow the published speed of the chips above. */
export const speedClass = speed => speed >= 700 ? 4 : speed >= 350 ? 3 : speed >= 170 ? 2 : speed >= 70 ? 1 : 0;

/**
 * gpu: { renderer, speed } from measure() · device: window.__device or null · memory: MB when the app did not say · cores: of the processor
 * stream: the picture is also encoded · short: the short side of this phone's screen in real pixels, when it shows the game
 * fit: what earlier matches showed, { step: 'ok' | 'slow' }
 * → { gfx, res, step }
 */
export function recommend({ gpu = {}, device = null, memory = 0, cores = 0, stream = false, short = 0, fit = {} }) {
  const known = chipClass(gpu.renderer, device?.model), measured = gpu.speed > 0 ? speedClass(gpu.speed) : null;
  const mb = device?.memory || memory, soc = socClass(device?.chip), size = sizeClass(mb, cores);
  let base = known ?? measured ?? soc ?? size ?? 2;
  // A strong graphics chip waits for a weak processor, but Kombat asks more of the graphics
  if (soc !== null) base = clamp(base, known === null ? soc - 1 : 0, soc + 1);
  else if (known === null && size !== null) base = clamp(base, size - 1, size + 1);
  // The page gets only a part of the memory. Full HD needs the most: a phone that runs out ends the match.
  if (mb) base = Math.min(base, mb < 2600 ? 1 : mb < 3300 ? 2 : mb < 5000 ? 3 : 4);
  if (short && short < 900) base = Math.min(base, 3);                             // no pixels to show Full HD on
  base = clamp(base, 0, STEPS.length - 1);
  const lowest = known === null && soc === null ? 0 : Math.max(0, base - 1);
  let step = base;
  if (known !== null && measured !== null && measured <= known - 2) step--;
  if (stream) step--;
  if (device?.hot || device?.saver) step--;
  step = Math.max(step, lowest);
  // A heavier picture that already ran well here is fine, and one that did not is not
  for (let i = STEPS.length - 1; i > step; i--) if (fit[i] === 'ok') { step = i; break; }
  while (step > lowest && fit[step] === 'slow') step--;
  const [gfx, res] = STEPS[step];
  return { gfx, res, step };
}

/** "iPhone · 12 GB", "samsung SM-S928B · Adreno 750 · 12 GB" */
export function phoneName(gpu, device) {
  const chip = /(Adreno|Mali|Xclipse|PowerVR|GeForce|Radeon|Immortalis|Intel|SwiftShader)[^,()/]*/i.exec((gpu?.renderer || '').replace(/\((TM|R)\)/gi, '').replace(/\s+/g, ' '));
  const model = /^(iPhone|iPad)/.exec(device?.model || '');
  return [model ? model[1] : device?.model, chip && chip[0].replace(/\b(Direct3D|OpenGL).*$/, '').trim(), device?.memory && Math.ceil(device.memory / 1024) + ' GB'].filter(Boolean).join(' · ');
}

const VERTEX = `#version 300 es
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); }`;
// Each round is 4 x (multiply + add + multiply): 12 calculations that need the ones before
const ROUNDS = 64, SIDE = 512;
const FRAGMENT = `#version 300 es
precision highp float; out vec4 color; uniform float k;
void main() { vec4 v = fract(gl_FragCoord.xyxy * .013) + k; for (int i = 0; i < ${ROUNDS}; i++) v = (v.yzwx * .731 + v) * .577; color = v; }`;

/** About half a second: how fast this phone's graphics chip is right now → { renderer, speed } */
export async function measure() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIDE;
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return { renderer: '', speed: 0 };
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  try {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
    }
    gl.linkProgram(program); gl.useProgram(program);
    const k = gl.getUniformLocation(program, 'k'), pixel = new Uint8Array(4);
    const run = draws => {
      const t = performance.now();
      for (let i = 0; i < draws; i++) { gl.uniform1f(k, i * 0.01); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);                 // waits until all of it is drawn
      return Math.max(0.05, performance.now() - t);
    };
    // A resting chip runs slowly: the first part only wakes it up and finds how many draws take about 25 ms
    let draws = 1, best = 0;
    for (const t0 = performance.now(); performance.now() - t0 < 500;) {
      const ms = run(draws);
      if (performance.now() - t0 > 180) best = Math.max(best, draws / ms);
      draws = clamp(Math.round(draws * 25 / ms), 1, draws * 4);
      await new Promise(r => setTimeout(r));                                       // the page stays alive in between
    }
    return { renderer, speed: Math.round(best * SIDE * SIDE * ROUNDS * 12 / 1e6) };
  } catch (error) {
    console.warn('measure', error);
    return { renderer, speed: 0 };
  } finally {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

// ---------- What earlier matches on this phone showed ----------
const KEEP = 30 * 864e5;            // a month: the game and the system change
// 2: earlier versions also counted matches in low power mode, where an iPhone draws only 30 pictures a second
const fitKey = (game, stream) => `mc.fit2.${game}.${stream ? 'tv' : 'phone'}`;
function load(key) { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } }
export function readFit(game, stream) {
  const all = load(fitKey(game, stream));
  return Object.fromEntries(Object.entries(all).filter(([, v]) => Date.now() - v.at < KEEP).map(([k, v]) => [k, v.is]));
}
/** Counts one match: second(slow) every second of play, lowered() when the picture had to get simpler, end() after it */
export function createFit(game, stream, gfx, res) {
  const step = stepOf(gfx, res);
  let seconds = 0, slow = 0, low = false;
  return {
    second(isSlow) { seconds++; if (isSlow) slow++; },
    lowered() { low = true; },
    end() {
      if (step < 0 || seconds < 30 && !low) return;
      const is = low || slow > seconds * 0.25 ? 'slow' : slow < seconds * 0.08 ? 'ok' : '';
      if (!is) return;
      const key = fitKey(game, stream), all = load(key);
      all[step] = { is, at: Date.now() };
      try { localStorage.setItem(key, JSON.stringify(all)); } catch { /* full */ }
    },
  };
}

// ---------- The player's own choice for a game, kept only when it is not the recommended one ----------
export function readChoice(game) {
  const v = load('mc.video.' + game);
  return GRAPHICS.includes(v.gfx) && SIZES.includes(v.res) ? v : null;
}
export function saveChoice(game, gfx, res, advice) {
  if (advice && gfx === advice.gfx && res === advice.res) localStorage.removeItem('mc.video.' + game);
  else localStorage.setItem('mc.video.' + game, JSON.stringify({ gfx, res }));
}
