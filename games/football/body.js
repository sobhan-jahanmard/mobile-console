// The players' bodies: one smooth mesh of about 1,900 triangles built here in code, 14 bones, no files to load.
// Every player has his own mesh (skin, hair, number) but a team shares one material and one kit texture.
import { J, SIZE, spin, strideLength, wanted } from './moves.js';
import { MV } from './tune.js';
import { HAIR, KEEPERS, KITS, NUMBERS, SKINS } from './teams.js';

const HIP = 0.95, THIGH = 0.43, SHIN = 0.42, SOLE = 0.09;
// name, parent, place of the joint while standing straight with the arms down. Faces +z, right hand at +x
const BONES = [
  ['hips', -1, 0, HIP, 0], ['spine', 0, 0, 1.08, 0], ['chest', 1, 0, 1.26, 0], ['head', 2, 0, 1.53, 0.005],
  ['armL', 2, -0.195, 1.44, 0], ['foreL', 4, -0.21, 1.16, 0], ['armR', 2, 0.195, 1.44, 0], ['foreR', 6, 0.21, 1.16, 0],
  ['thighL', 0, -0.095, HIP - 0.01, 0], ['shinL', 8, -0.1, HIP - 0.01 - THIGH, 0], ['footL', 9, -0.1, SOLE, 0],
  ['thighR', 0, 0.095, HIP - 0.01, 0], ['shinR', 11, 0.1, HIP - 0.01 - THIGH, 0], ['footR', 12, 0.1, SOLE, 0],
];
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Tubes of rings. ring: [y, rx, rz, z offset, [bone, weight, bone, weight], colour] */
function builder() {
  const positions = [], colors = [], uvs = [], indices = [], mi = [], mw = [];
  function point(x, y, z, c, u, v, w) {
    positions.push(x, y, z); colors.push(c[0], c[1], c[2], 1); uvs.push(u, v);
    mi.push(w[0], w[2] ?? 0, 0, 0); mw.push(w[1], w[3] ?? 0, 0, 0);
  }
  function tube(rings, n, cx = 0, uv = null, along = 'y') {
    const first = positions.length / 3;
    rings.forEach(([y, rx, rz, dz, w, c], r) => {
      for (let i = 0; i <= n; i++) {
        const a = i / n * Math.PI * 2 - Math.PI / 2, x = Math.cos(a) * rx, z = Math.sin(a) * rz;      // starts and ends at the back
        const [u, v] = uv ? uv(i / n, r / (rings.length - 1)) : WHITE;
        if (along === 'y') point(cx + x, y, z + dz, c, u, v, w); else point(cx + x, dz + z, y, c, u, v, w);
      }
    });
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) {
      const a = first + r * (n + 1) + i, b = a + n + 1;
      if (along === 'z') indices.push(a, b, a + 1, a + 1, b, b + 1); else indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  return { tube, data: () => ({ positions, colors, uvs, indices, mi, mw }) };
}
const COLS = 4, ROWS = 3;               // cells of the kit texture: 11 shirts, the last one is plain white
const WHITE = [0.94, 0.05];

function geometry(cell, kit, skin, hair, keeper) {
  const { tube, data } = builder(), white = [1, 1, 1], shorts = rgb(kit.shorts), socks = rgb(kit.socks), sleeve = rgb(kit.shirt), cuff = rgb(kit.alt);
  const sk = rgb(skin), hr = rgb(hair), boot = [0.08, 0.08, 0.1], glove = [0.95, 0.95, 0.95], limb = keeper ? sleeve : sk;
  const col = cell % COLS, row = Math.floor(cell / COLS);
  const shirtUv = (u, v) => [(col + 0.01 + u * 0.98) / COLS, 1 - (row + 1 - (0.02 + v * 0.96)) / ROWS];
  // Shorts and shirt
  tube([[0.80, 0.165, 0.125, 0, [0, 1], shorts], [0.86, 0.172, 0.13, 0, [0, 1], shorts], [0.95, 0.168, 0.122, 0, [0, 1], shorts], [1.01, 0.155, 0.112, 0, [0, 0.8, 1, 0.2], shorts]], 14);
  tube([[0.93, 0.172, 0.128, 0, [0, 1], white], [1.0, 0.164, 0.12, 0, [0, 0.7, 1, 0.3], white], [1.08, 0.158, 0.114, 0.004, [1, 0.9, 0, 0.1], white], [1.17, 0.17, 0.12, 0.008, [1, 0.6, 2, 0.4], white],
    [1.27, 0.188, 0.13, 0.01, [2, 0.9, 1, 0.1], white], [1.36, 0.2, 0.13, 0.008, [2, 1], white], [1.43, 0.198, 0.115, 0, [2, 1], white], [1.475, 0.15, 0.092, -0.004, [2, 1], white], [1.505, 0.075, 0.072, -0.004, [2, 1], white]], 18, 0, shirtUv);
  // Neck and head
  tube([[1.48, 0.062, 0.064, -0.004, [2, 1], sk], [1.54, 0.056, 0.06, 0.004, [3, 0.6, 2, 0.4], sk], [1.575, 0.058, 0.066, 0.014, [3, 1], sk], [1.6, 0.066, 0.084, 0.016, [3, 1], sk], [1.64, 0.074, 0.094, 0.01, [3, 1], sk],
    [1.69, 0.078, 0.096, 0.004, [3, 1], sk], [1.725, 0.077, 0.094, 0, [3, 1], sk], [1.76, 0.066, 0.08, 0, [3, 1], sk], [1.795, 0.03, 0.04, 0, [3, 1], sk]], 14);
  // Hair: a cap that leaves the face free
  tube([[1.605, 0.066, 0.045, -0.052, [3, 1], hr], [1.65, 0.086, 0.066, -0.044, [3, 1], hr], [1.7, 0.09, 0.08, -0.03, [3, 1], hr], [1.735, 0.09, 0.1, -0.012, [3, 1], hr], [1.765, 0.084, 0.102, -0.006, [3, 1], hr], [1.795, 0.062, 0.078, -0.006, [3, 1], hr], [1.818, 0.004, 0.004, -0.006, [3, 1], hr]], 12);
  tube([[1.655, 0.012, 0.012, 0.1, [3, 1], sk], [1.635, 0.016, 0.02, 0.106, [3, 1], sk], [1.625, 0.005, 0.005, 0.1, [3, 1], sk]].reverse(), 6);
  for (const s of [-1, 1]) {
    // Eye and eyebrow
    tube([[1.667, 0.004, 0.004, 0.092, [3, 1], boot], [1.675, 0.011, 0.007, 0.093, [3, 1], boot], [1.683, 0.004, 0.004, 0.092, [3, 1], boot]], 6, s * 0.031);
    tube([[1.697, 0.017, 0.006, 0.092, [3, 1], hr], [1.704, 0.015, 0.006, 0.091, [3, 1], hr]], 6, s * 0.032);
    const L = s < 0, arm = L ? 4 : 6, fore = arm + 1, thigh = L ? 8 : 11, shin = thigh + 1, foot = thigh + 2;
    // Sleeve, arm, hand
    tube([[1.487, 0.012, 0.03, 0, [2, 0.9, arm, 0.1], sleeve], [1.477, 0.05, 0.056, 0, [2, 0.7, arm, 0.3], sleeve], [1.452, 0.071, 0.071, 0, [arm, 0.5, 2, 0.5], sleeve], [1.4, 0.073, 0.071, 0, [arm, 0.85, 2, 0.15], sleeve], [1.32, 0.064, 0.064, 0, [arm, 1], sleeve], [1.255, 0.064, 0.066, 0, [arm, 1], cuff], [1.235, 0.062, 0.064, 0, [arm, 1], cuff]].reverse(), 10, s * 0.188);
    tube([[1.27, 0.046, 0.048, 0, [arm, 1], limb], [1.2, 0.042, 0.044, 0, [arm, 0.8, fore, 0.2], limb], [1.15, 0.041, 0.043, 0, [fore, 0.7, arm, 0.3], limb], [1.07, 0.042, 0.044, 0, [fore, 1], limb], [0.96, 0.031, 0.034, 0, [fore, 1], limb],
      [0.925, 0.028, 0.034, 0, [fore, 1], keeper ? glove : sk], [0.88, keeper ? 0.032 : 0.022, 0.046, 0.004, [fore, 1], keeper ? glove : sk], [0.82, keeper ? 0.03 : 0.02, 0.042, 0.01, [fore, 1], keeper ? glove : sk], [0.775, 0.01, 0.016, 0.014, [fore, 1], keeper ? glove : sk]].reverse(), 9, s * 0.208);
    // Shorts' leg, thigh, sock
    tube([[0.95, 0.075, 0.115, 0, [0, 0.7, thigh, 0.3], shorts], [0.88, 0.094, 0.118, 0, [thigh, 0.7, 0, 0.3], shorts], [0.78, 0.1, 0.114, 0, [thigh, 1], shorts], [0.66, 0.099, 0.108, 0, [thigh, 1], shorts], [0.645, 0.09, 0.1, 0, [thigh, 1], shorts]].reverse(), 12, s * 0.094);
    tube([[0.7, 0.076, 0.086, 0, [thigh, 1], sk], [0.6, 0.066, 0.074, 0.004, [thigh, 1], sk], [0.53, 0.056, 0.064, 0.008, [thigh, 0.6, shin, 0.4], sk], [0.48, 0.055, 0.062, 0.006, [shin, 0.7, thigh, 0.3], sk], [0.425, 0.056, 0.064, -0.004, [shin, 1], sk]].reverse(), 11, s * 0.099);
    tube([[0.44, 0.06, 0.068, -0.004, [shin, 1], cuff], [0.415, 0.061, 0.072, -0.008, [shin, 1], cuff], [0.36, 0.062, 0.078, -0.014, [shin, 1], socks], [0.24, 0.048, 0.056, -0.008, [shin, 1], socks], [0.13, 0.036, 0.042, 0, [shin, 1], socks], [0.075, 0.037, 0.046, 0, [foot, 0.8, shin, 0.2], socks]].reverse(), 11, s * 0.1);
    // Boot: rings along the foot
    tube([[-0.075, 0.018, 0.02, 0.05, [foot, 1], boot], [-0.055, 0.036, 0.042, 0.05, [foot, 1], boot], [0.02, 0.038, 0.048, 0.054, [foot, 1], boot], [0.1, 0.044, 0.034, 0.038, [foot, 1], boot], [0.16, 0.04, 0.024, 0.029, [foot, 1], boot], [0.195, 0.012, 0.01, 0.024, [foot, 1], boot]], 9, s * 0.102, null, 'z');
  }
  return data();
}

/** One texture for a team: every shirt with its pattern and number */
function shirts(B, scene, kit, keeperKit, count) {
  const size = 256, tex = new B.DynamicTexture('kit', { width: size * COLS, height: size * ROWS }, scene, true), g = tex.getContext();
  g.fillStyle = '#fff'; g.fillRect(0, 0, size * COLS, size * ROWS);
  for (let i = 0; i < count; i++) {
    const k = i ? kit : keeperKit, x = i % COLS * size, y = Math.floor(i / COLS) * size;
    g.save(); g.beginPath(); g.rect(x, y, size, size); g.clip(); g.translate(x, y);
    g.fillStyle = k.shirt; g.fillRect(0, 0, size, size);
    g.fillStyle = k.alt;
    if (k.pattern === 'stripes') for (let s = 0; s < 8; s++) g.fillRect(s * 32 + 8, 0, 16, size);
    if (k.pattern === 'hoops') for (let s = 0; s < 4; s++) g.fillRect(0, s * 64 + 24, size, 26);
    if (k.pattern === 'half') g.fillRect(64, 0, 128, size);
    if (k.pattern === 'sash') { g.beginPath(); g.moveTo(72, 0); g.lineTo(108, 0); g.lineTo(184, size); g.lineTo(148, size); g.fill(); }
    // Soft folds
    for (let s = 0; s < 14; s++) { g.fillStyle = s % 2 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.05)'; g.beginPath(); g.ellipse((s * 71) % size, 60 + (s * 47) % 190, 26, 7, 0.6 * ((s % 3) - 1), 0, 7); g.fill(); }
    g.fillStyle = k.alt; g.fillRect(0, 0, size, 9);
    // The seam is in the middle of the back, so the number is drawn at both edges
    const n = String(NUMBERS[i]);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = k.ink; g.strokeStyle = k.shirt; g.lineWidth = 7; g.lineJoin = 'round';
    for (const [cx, cy, px] of [[0, 110, 92], [size, 110, 92], [size / 2 + 26, 92, 34]]) { g.font = `900 ${px}px system-ui, sans-serif`; g.strokeText(n, cx, cy); g.fillText(n, cx, cy); }
    g.restore();
  }
  tex.update(true);
  tex.anisotropicFilteringLevel = 4;
  return tex;
}

export function createSquads(B, scene, onMesh) {
  let men = [], owned = [], key = '';
  for (const [x, y, z, k] of [[0.42, -1, 0.5, 1.5], [-0.35, -0.55, -0.8, 0.8]]) new B.DirectionalLight('l', new B.Vector3(x, y, z), scene).intensity = k;
  new B.HemisphericLight('h', new B.Vector3(0, 1, 0), scene).intensity = 0.6;
  const now = new Float32Array(SIZE), quat = new B.Quaternion(), one = B.Vector3.One(), at = new B.Vector3(), local = new B.Matrix();

  function clear() { for (const o of owned) o.dispose(); owned = []; men = []; }
  /** teams: [{ch, sk}], count: all players on the pitch */
  function build(teams, count) {
    const next = teams.map(t => t.ch + '.' + t.sk).join() + '.' + count;
    if (next === key) return;
    key = next;
    clear();
    const each = count / 2;
    teams.forEach((t, side) => {
      const team = KITS[t.ch] || KITS.atash, kit = t.sk ? team.away : team.home, gk = KEEPERS[side], mat = new B.StandardMaterial('team' + side, scene), tex = shirts(B, scene, kit, gk, each);
      mat.diffuseTexture = tex; mat.specularColor = new B.Color3(0.13, 0.13, 0.14); mat.specularPower = 28;
      mat.emissiveFresnelParameters = new B.FresnelParameters({ leftColor: new B.Color3(0.32, 0.37, 0.46), rightColor: B.Color3.Black(), bias: 0.25, power: 2.6 });
      mat.emissiveColor = new B.Color3(1, 1, 1); mat.maxSimultaneousLights = 3;
      owned.push(mat, tex);
      for (let i = 0; i < each; i++) {
        const tone = (Object.keys(KITS).indexOf(t.ch) * 2 + 2 + i * 5 + side) % SKINS.length, g = geometry(i, i ? kit : gk, SKINS[tone], HAIR[(tone + i) % HAIR.length], i === 0);
        const mesh = new B.Mesh(`man${side}.${i}`, scene), data = new B.VertexData(), normals = [];
        B.VertexData.ComputeNormals(g.positions, g.indices, normals);
        Object.assign(data, { positions: g.positions, indices: g.indices, normals, colors: g.colors, uvs: g.uvs, matricesIndices: g.mi, matricesWeights: g.mw });
        data.applyToMesh(mesh);
        const skeleton = new B.Skeleton('bones', 'bones', scene), bones = [];
        for (const [name, parent, x, y, z] of BONES) {
          const p = parent < 0 ? [0, 0, 0, 0, 0] : BONES[parent];
          bones.push(new B.Bone(name, skeleton, bones[parent] || null, B.Matrix.Translation(x - p[2], y - p[3], z - p[4])));
        }
        mesh.skeleton = skeleton; mesh.numBoneInfluencers = 2; mesh.material = mat;
        mesh.alwaysSelectAsActiveMesh = true; mesh.isPickable = false; mesh.doNotSyncBoundingInfo = true;
        onMesh?.(mesh);
        owned.push(mesh, skeleton);
        men.push({ mesh, bones, pose: null, ph: i * 1.3, tall: 0.97 + (i * 37 % 10) / 130 });
      }
    });
  }

  function joint(m, i, rx, ry, rz, y = null) {
    const [, parent, x, by, z] = BONES[i], p = parent < 0 ? null : BONES[parent];
    B.Quaternion.RotationYawPitchRollToRef(ry, rx, rz, quat);
    at.set(p ? x - p[2] : 0, y ?? by - p[3], p ? z - p[4] : 0);
    B.Matrix.ComposeToRef(one, quat, at, local);
    m.bones[i].updateMatrix(local, false, true);
  }
  function apply(m, p) {
    const g = k => p[J[k]];
    // Which foot is lower? That one stands on the grass, unless the move says how high the hips are
    const low = (f, out, knee) => { const a = f - g('pitch'), b = a - knee; return 0.01 + Math.cos(a) * Math.cos(out) * THIGH + Math.cos(b) * (SHIN) + SOLE - 0.005; };
    const ground = Math.max(low(g('llf'), g('llo'), g('lk')), low(g('rlf'), g('rlo'), g('rk')));
    const air = g('air'), y = ground * (1 - air) + g('y');
    joint(m, 0, g('pitch'), g('yaw'), g('roll'), y);
    joint(m, 1, g('sp') * 0.5, g('sy') * 0.5, g('sr') * 0.5);
    joint(m, 2, g('sp') * 0.5, g('sy') * 0.5, g('sr') * 0.5);
    joint(m, 3, g('hp') - g('sp') * 0.5, g('hy'), 0);
    joint(m, 4, -g('laf'), 0, -g('lao')); joint(m, 5, -g('le'), 0, 0);
    joint(m, 6, -g('raf'), 0, g('rao')); joint(m, 7, -g('re'), 0, 0);
    // The foot stays about level while the leg is on the ground
    const flat = (f, k, t) => Math.max(-0.7, Math.min(0.7, f - k)) * 0.8 - t;
    joint(m, 8, -g('llf'), 0, -g('llo')); joint(m, 9, g('lk'), 0, 0); joint(m, 10, flat(g('llf'), g('lk'), g('lt')), 0, 0);
    joint(m, 11, -g('rlf'), 0, g('rlo')); joint(m, 12, g('rk'), 0, 0); joint(m, 13, flat(g('rlf'), g('rk'), g('rt')), 0, 0);
  }

  const OLD = { pass: ['kick', 'pass'], shot: ['kick', 'shot'], finesse: ['kick', 'finesse'], chip: ['kick', 'chip'], cross: ['kick', 'lob'], volley: ['kick', 'shot'], header: ['kick', 'header'], throwin: ['hold'], bowl: ['kick', 'throw'], punt: ['kick', 'shot'], roll: ['skill', 'elastico'], fake: ['skill', 'stepover'], dragback: ['skill', 'stepover'], feint: ['skill', 'elastico'], stepover: ['skill', 'stepover'], heel: ['skill', 'stepover'], roulette: ['skill', 'roulette'], elastico: ['skill', 'elastico'], rainbow: ['skill', 'rainbow'], spin: ['skill', 'roulette'], stand: ['stand'], shoulder: ['stand'], slide: ['slide'], fooled: ['fooled'], stumble: ['fooled'], down: ['down'], dive: ['dive', 'up'], divelow: ['dive', 'up'], divehigh: ['dive', 'up+'], catch: ['hold'], hold: ['hold'], aim: ['hold'], joy: ['joy'] };
  function update(snap, dt) {
    const s = { ...snap, a: snap.a.map(([x, z, f, mv, t, v]) => { const [st, k] = OLD[MV[Math.abs(mv)]] || ['run']; return [x, z, f, st, t, k || '', Math.sign(mv) || 1, v]; }) };
    build(s.p, s.a.length);
    s.a.forEach((row, i) => {
      const m = men[i], [x, z, f, st, , , , v] = row;
      m.ph += v * dt * Math.PI * 2 / strideLength(v);
      wanted(row, m.ph, i % (s.a.length / 2) === 0, s.b, s.sc === i, now);
      if (!m.pose) m.pose = Float32Array.from(now);
      // Moves blend into each other: quick for kicks, softer for running
      const k = 1 - Math.exp(-dt * (st === 'run' || st === 'joy' ? 16 : 30));
      for (let j = 0; j < SIZE; j++) m.pose[j] += (now[j] - m.pose[j]) * k;
      apply(m, m.pose);
      m.mesh.position.set(x, 0, z);
      m.mesh.rotation.y = Math.PI / 2 - f - spin(row);
      m.mesh.scaling.setAll(m.tall);
    });
  }
  return { update, build, destroy: clear, get meshes() { return men.map(m => m.mesh); } };
}
