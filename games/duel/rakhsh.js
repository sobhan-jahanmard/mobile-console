// Rakhsh, the white horse of Rostam: he comes when he is called (L1). A lean horse of the steppe with the gleam of metal on his coat, a golden saddle on a lapis cloth,
// and round his forehead the golden band of his master. Model, movements and sounds: art/rakhsh/make.sh
// Everything he does follows from the snapshot (state, frame, place of the rival), so a guest online sees the same.
import { edgeLight } from './cinema.js';
import { hairLight } from './hairlight.js';
import { clamp, lerp, smooth } from './rig.js';

const FILE = '/games/duel/assets/rostam/rakhsh.glb', PI = Math.PI;
const SIZE = 1.15, REACH = 1.38;        // how far his fore hooves are in front of him when they strike
const COME = 9, LEAP = 36, HIT = 46;    // gallops into the picture at this frame of the call, leaves the floor, strikes (`s` of the move `ult`)
const PACE = 9 / 60;                    // metres a frame; the clip `charge` is made for it
const GATE = 4.7;                       // so far behind the rival he comes out of the light
const PLACE = [4.2, 1.0, 0.36];       // after the first cut of the scene: x from Rostam, depth, turned towards the camera

export const loadRakhsh = () => fetch(FILE).then((r) => { if (!r.ok) throw new Error('rakhsh.glb ' + r.status); return r.arrayBuffer(); });

/** The model, once per match. body: the container of Rostam, whose hair the mane is made of */
export async function rakhshProp({ B, scene, data, body }) {
  const c = await B.SceneLoader.LoadAssetContainerAsync('', new Uint8Array(data.rakhsh), scene, undefined, '.glb'), veils = [];
  const hair = body.materials.find((m) => /Locks$/.test(m.name)), old = c.materials.find((m) => /Locks$/.test(m.name));
  const mane = hair.clone('RakhshLocks'); mane.albedoColor = new B.Color3(1.5, 1.42, 1.28); mane.twoSidedLighting = false; mane.directIntensity = 0.7; mane.maxSimultaneousLights = 7;
  for (const m of c.meshes) if (m.material === old) m.material = mane;
  const strands = hairLight(B, mane, scene);
  for (const m of c.materials) if (m !== old) {
    m.maxSimultaneousLights = 7; m.environmentIntensity = m.name === 'RakhshCoat' ? 0.95 : 1.1; if (m.name === 'RakhshCoat') m.albedoColor = new B.Color3(0.74, 0.73, 0.72);      // white, but dark enough for the light to model the muscles
    edgeLight(B, m).edge([0.86, 0.86, 1.0], m.name === 'RakhshCoat' ? 0.34 : 0.4); veils.push(veil(B, m));
  }
  edgeLight(B, mane).edge([0.9, 0.88, 1.0], 0.12); veils.push(veil(B, mane));
  return { container: c, strands, mane, veils, dispose() { c.dispose(); mane.dispose(); } };
}

/** He comes out of light and goes back into it: what lies beyond a plane is not there yet, and burns gold where it begins. One plane for each horse in the scene */
function veil(B, material) {
  let own = null;
  class Veil extends B.MaterialPluginBase {
    constructor(m) { super(m, 'RakhshVeil', 210, { RAKHSHVEIL: false }); this._enable(true); }
    prepareDefines(d) { d.RAKHSHVEIL = true; }
    getClassName() { return 'RakhshVeil'; }
    getUniforms() { return { ubo: [{ name: 'veilAt', size: 4, type: 'vec4' }], fragment: 'uniform vec4 veilAt;' }; }
    bindForSubMesh(ubo) { const v = own || [0, 1, -99, 0]; ubo.updateFloat4('veilAt', v[0], v[1], v[2], v[3]); }
    getCustomCode(type) {
      return type !== 'fragment' ? null : {
        CUSTOM_FRAGMENT_MAIN_BEGIN: `
          vec3 veilP = vPositionW * 9.; float veilN = sin(veilP.x * 1.7 + sin(veilP.y * 1.3 + veilP.z) * 1.6) * sin(veilP.y * 2.1 + sin(veilP.z * 1.9 + veilP.x) * 1.4) * .5 + sin(veilP.x * 4.3 + veilP.y * 3.7 + veilP.z * 5.1) * .22;
          float veilD = vPositionW.x * veilAt.x + vPositionW.y * veilAt.y - veilAt.z + veilN * .16;
          if (veilAt.w > .5 && veilD > 0.) discard;`,
        CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: 'if (veilAt.w > .5) finalEmissive += vec3(1.5, .72, .12) * (exp(veilD * 13.) * 1.6 + exp(veilD * 3.) * .35);',
      };
    }
  }
  new Veil(material);
  return (v) => { own = v; };
}

export function createRakhsh({ B, scene, prop, shadow }, { earth, fire, gold, pillar }) {
  const inst = prop.container.instantiateModelsToScene((n) => n, false, { doNotInstantiate: true }), top = inst.rootNodes[0], outer = new B.TransformNode('rakhsh', scene), N = {};
  for (const g of inst.animationGroups) g.stop();
  top.parent = outer; top.rotationQuaternion = B.Quaternion.RotationYawPitchRoll(-PI / 2, 0, 0); top.scaling.set(1, 1, -1);
  for (const n of top.getDescendants(false)) if (n.name && !N[n.name]) N[n.name] = n;
  const meshes = top.getChildMeshes().filter((m) => m.getTotalVertices() > 0), plane = [0, 0, 0, 0];
  for (const m of meshes) {
    m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; shadow?.addShadowCaster(m);
    if (m.material === prop.mane) prop.strands.wear(m);
    m.onBeforeRenderObservable.add(() => { for (const v of prop.veils) v(plane); });
  }
  const clips = Object.fromEntries(inst.animationGroups.map((g) => [g.name, g.targetedAnimations.map(({ target, animation }) => ({ target, animation, turn: animation.targetProperty === 'rotationQuaternion' }))]));
  const hooves = ['past_l', 'past_r', 'hpast_l', 'hpast_r'].map((n) => N[n]).filter(Boolean), up = hooves.map(() => true), beat = hooves.map(() => [0, 0, 0]);
  const back = N.chest, head = N.head;
  outer.setEnabled(false);
  let on = false, last = -1, gate = 0, lost = null, kept = null;

  function pose(name, f) {
    for (const { target, animation, turn } of clips[name] || []) { const v = animation.evaluate(f); if (turn) target.rotationQuaternion.copyFrom(v); else target[animation.targetProperty].copyFrom(v); }
  }
  function put(x, z, f, yaw = 0) { outer.position.set(x, 0, z); outer.scaling.set(-f * SIZE, SIZE, SIZE); outer.rotation.y = yaw; }
  /** v: [nx, ny, distance]; nothing: he is whole */
  function show(v) { if (v) { plane[0] = v[0]; plane[1] = v[1]; plane[2] = v[2]; plane[3] = 1; } else plane[3] = 0; }
  const away = (t) => (t < LEAP ? 0.75 + PACE * (LEAP - t) : 0.75 * (1 - Math.min(1, (t - LEAP) / (HIT - LEAP))) ** 2);

  /** The gate he comes out of: a tall lens of light that opens, and closes behind him */
  function portal(x, k, T, f) {
    if (k < 0.03) return;
    for (let i = 0; i < 12; i++) gold.silk((u, o) => { const w = i / 12 * 6.283 + u * 2.2 + T * 3, r = 1.32 * k; o[0] = x + Math.sin(w * 2 + i) * 0.10 + f * 0.10 * Math.cos(w); o[1] = 1.32 + Math.sin(w) * r; o[2] = Math.cos(w) * r * 0.75; }, 0.24, k * 1.3, i + 300, { fine: 1.6 });
    for (let i = 0; i < 6; i++) gold.silk((u, o) => { const w = i * 1.05 + T * 2; o[0] = x + f * 0.5 * u * Math.sin(w * 0.7 + i); o[1] = 0.05 + 2.5 * u * k; o[2] = Math.sin(w) * 0.7; }, (u) => 0.26 * Math.sin(PI * (0.08 + 0.84 * u)), k, i + 320, { fine: 1.8 });
    gold.glow(x, 1.2, -0.1, 1.25 * k, 0.75 * k); pillar(x, 0, 2.6 * k, k * 0.8, T, 6); fire.lamp(1, x - f * 0.4, 1.3, -0.7, 5 * k, 'gold');
  }
  /** Light torn off his back and his hooves while he runs */
  function stream(k, T, f) {
    if (k < 0.03) return;
    const p = back.getAbsolutePosition(), h = head.getAbsolutePosition();
    for (let i = 0; i < 9; i++) gold.silk((u, o) => { const b = 1 - u, w = i * 0.8 + b * 2.6 + T * 9, r = 0.16 + 0.34 * b; o[0] = lerp(h.x, p.x, 0.5) + f * (0.2 + b * (1.9 + 0.12 * i)); o[1] = lerp(h.y, p.y, 0.6) - 0.05 + Math.sin(w) * r - 0.25 * b; o[2] = p.z + Math.cos(w) * r; }, (u) => 0.17 * (0.3 + 0.7 * u), k, i + 330, { fine: 1.8 });
    hooves.forEach((n, i) => { const q = n.getAbsolutePosition(); if (up[i]) gold.silk((u, o) => { o[0] = q.x + f * (1 - u) * 0.55; o[1] = q.y + 0.10 * (1 - u); o[2] = q.z; }, (u) => 0.09 * u, k * 0.8, i + 345, { fine: 1.8 }); });
    fire.lamp(1, p.x, p.y + 0.3, -0.9, 2.6 * k, 'gold');
  }
  /** Every hoof that comes down raises dust */
  function steps(f, hard) {
    hooves.forEach((n, i) => {
      const p = n.getAbsolutePosition(), high = p.y > 0.21 * SIZE, [x, , z] = beat[i];
      if (up[i] && !high && hard > 0.05) {
        for (let j = 0; j < 2; j++) earth.puff(p.x, 0.07, p.z, { vx: f * (0.6 + Math.random()), vy: 0.4, size: 0.20 * hard + 0.06, grow: 0.6, life: 34, thick: 0.55 * hard });
        for (let j = 0; j < 4 * hard; j++) earth.chip(p.x, 0.06, p.z, f * Math.random() * 2, 1.2 + Math.random() * 1.8, Math.random() - 0.5, 0.03 + Math.random() * 0.03);
      }
      up[i] = high; beat[i][0] = x; beat[i][2] = z;
    });
  }
  const step = () => { for (const n of [outer, top]) n.computeWorldMatrix(true); for (const n of [...hooves, back, head]) { const line = []; for (let q = n; q && q !== top; q = q.parent) line.unshift(q); for (const q of line) q.computeWorldMatrix(true); } };
  const leave = () => { if (on) outer.setEnabled(false); on = false; lost = null; kept = null; up.fill(true); last = -1; };
  const enter = () => { if (!on) { on = true; outer.setEnabled(true); up.fill(true); } };

  return {
    meshes,
    update({ s, opp, cin, index, dtFrames, frozen }) {
      const T = gold.time, f = s.f, mine = cin && cin.a === index && cin.k === s.ch, called = s.st === 'atk' && s.mv === 'ult' && !cin;
      if (mine) {
        // ---- the scene: the blow, down on all fours, then behind the one who lies there
        const t = cin.t, g = cin.f, stands = t >= 24, end = cin.len - 20; enter(); lost = null; kept = null;
        pose('scene', t);
        if (!stands) put(cin.x + g * (cin.d + REACH), 0, g); else put(cin.x + g * PLACE[0], PLACE[1], g, g * PLACE[2]);
        show(t >= end ? [0, 1, lerp(2.9, -0.3, (t - end) / 18)] : null); step();
        if (t !== last && !frozen) {
          steps(g, t < 24 ? 1 : 0.8);
          if (t === 142) { earth.slam(outer.position.x - g * 0.9, PLACE[1], 1.1, 6); }
        }
        const rears = smooth((t - 108) / 14) * (1 - smooth((t - 138) / 10)); stream(t < 14 ? 1 - t / 14 : 0, T, g);
        if (rears > 0.03) {      // while he rears the light stands round him
          const p = back.getAbsolutePosition(); for (let i = 0; i < 8; i++) gold.silk((u, o) => { const w = i * 0.79 + u * 3.4 + T * 3, r = 0.75 + 0.25 * Math.sin(u * 4 + i); o[0] = p.x + Math.cos(w) * r; o[1] = 0.05 + u * 2.9 * rears; o[2] = p.z + Math.sin(w) * r * 0.7; }, (u) => 0.20 * (1 - 0.6 * u), rears * 0.8, i + 350, { fine: 1.7 });
        }
        if (t >= end) { const y = lerp(2.9, 0, (t - end) / 18), p = back.getAbsolutePosition(); for (let i = 0; i < 9; i++) gold.silk((u, o) => { const w = i * 0.7 + T * 3; o[0] = p.x + g * 0.5 + Math.cos(w) * 1.1 + 0.2 * Math.sin(u * 5 + i); o[1] = Math.max(0.05, y - 0.2 + u * 1.3); o[2] = p.z + Math.sin(w) * 0.5; }, (u) => 0.22 * (1 - u), 0.9, i + 360, { fine: 1.8 }); }
        last = t; return;
      }
      if (called && s.t >= COME && s.t <= HIT + 2 && opp && !lost) {
        // ---- he runs. Where he is follows from the frame and from the rival, so he always strikes in the same moment
        const t = Math.min(s.t, HIT); if (!on || !kept) { gate = opp.x + f * GATE; kept = { x: 0, f }; } enter();
        const g = kept.f, x = opp.x + g * (REACH + away(t)); kept.x = x;
        pose('charge', t); put(x, 0, g); const open = smooth((s.t - COME) / 5) * (1 - smooth((s.t - 31) / 7));
        show(open > 0 || t < 34 ? [g, 0, g * gate] : null); step();
        portal(gate, open, T, g); stream(smooth((t - COME - 5) / 8), T, g);
        if (s.t !== last && !frozen) steps(g, 1);
        last = s.t; return;
      }
      if (called && s.t < COME && opp) { portal(opp.x + f * GATE, 0.6 * smooth((s.t - 2) / 8), T, f); return; }
      if (!on || !kept && !lost) { if (on) leave(); return; }
      // ---- the rival has guarded or was not there: he rears and goes back into the light. Rostam was struck before: he is gone at once
      if (!lost) lost = { t: 0, x: kept.x, f: kept.f, late: called && s.t > HIT, at: s.t };
      lost.t += dtFrames; const l = lost, g = l.f, from = l.late ? 24 : 0, k = clamp((l.t - from) / (l.late ? 22 : 12), 0, 1);
      if (l.late) { pose('balk', Math.min(60, l.t)); put(l.x, 0, g); } else { pose('charge', Math.min(HIT, last + l.t)); l.x -= g * PACE * 0.6 * dtFrames; put(l.x, 0, g); }
      show(k > 0 ? [0, 1, lerp(3.4, -0.3, k)] : null); step(); if (!frozen) steps(g, 0.7);
      if (k > 0) { const y = lerp(3.2, 0, k); for (let i = 0; i < 8; i++) gold.silk((u, o) => { const w = i * 0.8 + T * 3; o[0] = l.x + Math.cos(w) * 1.1; o[1] = Math.max(0.05, y - 0.2 + u * 1.2); o[2] = Math.sin(w) * 0.5; }, (u) => 0.22 * (1 - u), 1 - 0.4 * k, i + 360, { fine: 1.8 }); }
      if (k >= 1) leave();
    },
    hide: leave,
  };
}
