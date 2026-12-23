// The camera: from the side like television, close for free kicks and penalties, with the scorer after a goal, low and near for the replay.
import { PITCH } from './ball.js';
import { clamp, lerp } from './maths.js';

const { L, W, GOAL } = PITCH;

/** How long the teams stand in a row, in steps */
export const LINED = 190;

export function createCamera(B, scene) {
  const V = (x, y, z) => new B.Vector3(x, y, z), cam = new B.FreeCamera('cam', V(0, 18, -60), scene);
  cam.minZ = 0.3; cam.maxZ = 260; cam.inputs.clear();
  const eye = V(0, 18, -60), aim = V(0, 0, 0), wantEye = V(0, 0, 0), wantAim = V(0, 0, 0), focus = { x: 0, z: 0, vx: 0 };
  let cut = true, count = -1, mode = '', fov = 0.42, last = null, slow = 0;

  /** s: snapshot, o: {phones, aspect, replay: {side, k} or null} */
  function update(s, dt, o) {
    const [bx, by, bz] = s.b, aspect = o.aspect;
    let speed = 4, wide = o.phones ? 24 : 34, next = 'tv', want;           // wide: metres of pitch from left to right at the ball
    if (s.c !== count) { count = s.c; cut = true; }
    // The ball's own speed, smooth: the picture looks ahead of the play
    const vx = last && Math.abs(bx - last) < 2 ? (bx - last) / dt : 0; last = bx;
    if (cut) { focus.x = bx; focus.z = bz; focus.vx = 0; }
    focus.vx += (clamp(vx, -18, 18) - focus.vx) * Math.min(1, dt * 1.6);
    const owner = s.b[4], way = owner >= 0 ? (owner < 11 ? s.dr : -s.dr) : 0;
    slow += (way - slow) * Math.min(1, dt * 0.9);
    const fx = clamp(bx + focus.vx * 0.42 + slow * 3.4, -L + 13, L - 13), fz = clamp(bz, -W + 5, W - 9);
    focus.x += (fx - focus.x) * Math.min(1, dt * 3.4); focus.z += (fz - focus.z) * Math.min(1, dt * 2.6);
    const tv = () => {
      const near = clamp((Math.abs(focus.x) - 22) / 14, 0, 1);
      wide -= near * 2;
      wantAim.set(focus.x, 0.6 + Math.min(by, 12) * 0.16, focus.z * 0.80 + (o.phones ? -1.0 : 0.2));
      wantEye.set(focus.x * 0.80, 17.5, -W - 27 + focus.z * 0.16);
    };
    tv();
    const taker = s.by >= 0 ? s.a[s.by] : null;
    if (o.replay) {
      // From behind the goal's corner, then from the side of the box
      next = 'replay' + o.replay.shot; const e = o.replay.side;
      if (o.replay.shot === 0) { wantEye.set(e * (L - 17), 3.2, -W + 5); wantAim.set(lerp(bx, e * L, 0.35), 0.9 + by * 0.4, bz * 0.8); wide = 21; } else { wantEye.set(e * (L + 7.5), 4.6, (o.replay.z > 0 ? -1 : 1) * 9); wantAim.set(lerp(bx, e * L, 0.4), 0.8 + by * 0.3, bz * 0.75); wide = 15; }
      speed = 7;
    } else if (s.ph === 'intro') {
      // Along the row of players, then down from the roof to the middle
      if (s.lined) { const e = clamp(s.pt / LINED, 0, 1), x = lerp(-10.5, 10.5, e); next = 'row'; wantEye.set(x * 0.9 - 1.6, 1.75, 1.1); wantAim.set(x + 0.5, 1.22, 8); wide = 0; want = 0.62; speed = 60; }
      else {
      next = 'intro'; const k = clamp((s.pt - LINED) / (270 - LINED), 0, 1), e = k * k * (3 - 2 * k);
      wantEye.set(lerp(-34, 5, e), lerp(23, 5.5, e), lerp(-44, -24, e)); wantAim.set(lerp(12, 0, e), lerp(6, 1.4, e), lerp(26, 2, e)); wide = lerp(74, 30, e); speed = 60;
      }
    } else if (s.ph === 'set' && taker && (s.k === 'pen' || s.k === 'free' && L - bx * (s.by < 11 ? s.dr : -s.dr) < 33 && Math.abs(bz) < 24)) {
      next = 'close'; const e = Math.sign(bx) || 1, a = Math.atan2(-bz * 0.85, e * L - bx), d = s.k === 'pen' ? 7.8 : 6.6, side = s.k === 'pen' ? 1.4 : 1.1 * (bz > 0 ? 1 : -1);
      wantEye.set(bx - Math.cos(a) * d - Math.sin(a) * side, s.k === 'pen' ? 2.7 : 2.5, bz - Math.sin(a) * d + Math.cos(a) * side); wantAim.set(e * L, 1.25, 0); wide = 0; want = o.phones ? 0.62 : 0.66;
    } else if (s.ph === 'set' && s.k === 'corner' && taker) {
      next = 'corner'; const e = Math.sign(bx), z = Math.sign(bz);
      wantEye.set(e * (L + 2.6), 5.0, z * (W + 9)); wantAim.set(e * (L - 4.2), 0.2, z * 13); wide = 0; want = 0.60;
    } else if (s.ph === 'goal' && s.sc >= 0 && s.pt > 34) {
      next = 'joy'; const [x, z, f] = s.a[s.sc], a = f + 0.45 + s.pt * 0.004;
      wantAim.set(x, 1.15, z); wantEye.set(x + Math.cos(a) * 5.4, 1.75, z + Math.sin(a) * 5.4); wide = 0; want = 0.62; speed = o.phones ? 6 : 3.5;
    } else if (s.ph === 'half' || s.ph === 'end') { next = 'over'; const a = -Math.PI / 2 + Math.sin(s.pt * 0.0016) * 0.7; wantEye.set(Math.cos(a) * 56, 21, Math.sin(a) * 48); wantAim.set(0, 0, 4); wide = 66; speed = 1.4; }
    // A new kind of picture is a cut. From the close picture back to the wide one as well, but the ball must not get lost: after a kick it glides
    if (next !== mode) { if (!(mode === 'close' && next === 'tv' || mode === 'corner' && next === 'tv' || mode === '')) cut = true; else speed = 5; mode = next; }
    if (cut && next === 'tv') { focus.x = fx; focus.z = fz; tv(); }
    const k = cut ? 1 : 1 - Math.exp(-dt * speed);
    B.Vector3.LerpToRef(eye, wantEye, k, eye); B.Vector3.LerpToRef(aim, wantAim, k, aim);
    const D = B.Vector3.Distance(wantEye, wantAim), f = want ? 2 * Math.atan(Math.tan(want / 2) * clamp(1.9 / aspect, 1, 1.7) ** 0.6) : 2 * Math.atan(wide / aspect / 2 / D);       // a narrow picture between the strips sees less to the sides: wider
    fov += (f - fov) * (cut ? 1 : 1 - Math.exp(-dt * 3));
    cut = false;
    const j = s.sk > 0 ? s.sk * 0.004 : 0;
    cam.position.set(eye.x + (Math.random() - 0.5) * j, eye.y + (Math.random() - 0.5) * j, eye.z);
    cam.fov = fov; cam.setTarget(aim);
    scene.updateTransformMatrix(true);
  }
  return { cam, update, cut() { cut = true; }, get aim() { return aim; }, get mode() { return mode; }, get eye() { return cam.position; } };
}
