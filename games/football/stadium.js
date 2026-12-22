// The pitch, goals, boards, stands and floodlights. Everything is drawn in code; no files.
import { PITCH } from './ball.js';

const { L, W, GOAL, BAR, DEPTH } = PITCH, EDGE = 3;
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function createStadium(B, scene) {
  seed = 7;
  const texture = (name, w, h, draw, mip = true) => { const t = new B.DynamicTexture(name, { width: w, height: h }, scene, mip); draw(t.getContext(), w, h); t.update(true); t.wrapU = t.wrapV = B.Texture.WRAP_ADDRESSMODE; return t; };
  const material = (name, o) => { const m = new B.StandardMaterial(name, scene); m.specularColor = B.Color3.Black(); Object.assign(m, o); return m; };
  const flat = [];           // never moves: its matrices are worked out once

  // ---------- Grass and lines ----------
  const gw = (L + EDGE) * 2, gh = (W + EDGE) * 2, PX = 2048 / gw;
  const grass = texture('grass', 2048, Math.round(gh * PX), (g, w, h) => {
    const X = x => (x + L + EDGE) * PX, Z = z => (W + EDGE - z) * PX;
    g.fillStyle = '#3f7a3a'; g.fillRect(0, 0, w, h);
    const band = L * 2 / 12;
    for (let i = -1; i < 13; i++) { g.fillStyle = i % 2 ? '#47823f' : '#3a7236'; g.fillRect(X(-L + i * band), 0, band * PX + 1, h); }
    for (let i = 0; i < 26000; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(170,205,120,.09)' : 'rgba(10,35,5,.11)';
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 2 + rnd() * 5);
    }
    // Worn grass in front of the goals
    for (const s of [-1, 1]) for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(140,125,70,.05)'; g.beginPath(); g.arc(X(s * (L - rnd() * 3)), Z((rnd() - 0.5) * 6), 6 + rnd() * 22, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(245,250,245,.92)'; g.lineWidth = 0.11 * PX; g.lineJoin = 'round';
    g.strokeRect(X(-L), Z(W), L * 2 * PX, W * 2 * PX);
    g.beginPath(); g.moveTo(X(0), Z(W)); g.lineTo(X(0), Z(-W)); g.stroke();
    g.beginPath(); g.arc(X(0), Z(0), 3.5 * PX, 0, 7); g.stroke();
    g.fillStyle = 'rgba(245,250,245,.92)';
    for (const x of [0, -L + 7, L - 7]) { g.beginPath(); g.arc(X(x), Z(0), 0.14 * PX, 0, 7); g.fill(); }
    for (const s of [-1, 1]) {
      // The area: two quarter circles around the posts and a straight line
      g.beginPath();
      const r = 6 * PX, a = X(s * L), top = Z(GOAL), low = Z(-GOAL);
      g.moveTo(a, top - r); g.arc(a, top, r, -Math.PI / 2, s > 0 ? -Math.PI : 0, s > 0); g.lineTo(a - s * r, low); g.arc(a, low, r, s > 0 ? Math.PI : 0, Math.PI / 2, s > 0);
      g.stroke();
    }
  });
  grass.anisotropicFilteringLevel = 8;
  const pitch = B.MeshBuilder.CreateGround('pitch', { width: gw, height: gh }, scene);
  pitch.material = material('grass', { diffuseTexture: grass, specularColor: new B.Color3(0.05, 0.07, 0.05), specularPower: 12 });
  pitch.receiveShadows = true;
  const around = B.MeshBuilder.CreateGround('around', { width: 170, height: 130 }, scene);
  around.position.y = -0.03; around.material = material('around', { diffuseColor: new B.Color3(0.07, 0.09, 0.12) });
  flat.push(pitch, around);

  // ---------- Goals ----------
  const post = material('post', { diffuseColor: new B.Color3(1, 1, 1), emissiveColor: new B.Color3(0.25, 0.25, 0.27) });
  const netTex = texture('net', 128, 128, (g, w) => {
    g.clearRect(0, 0, w, w); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 5;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, w); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); }
  });
  netTex.hasAlpha = true;
  const netMat = material('net', { diffuseTexture: netTex, emissiveColor: new B.Color3(0.35, 0.35, 0.38), backFaceCulling: false, alpha: 0.62, useAlphaFromDiffuseTexture: true });
  const nets = [];
  for (const s of [-1, 1]) {
    const bars = [];
    const bar = (len, x, y, z, axis) => { const m = B.MeshBuilder.CreateCylinder('bar', { height: len, diameter: 0.12, tessellation: 10 }, scene); m.position.set(x, y, z); if (axis) m.rotation[axis] = Math.PI / 2; bars.push(m); };
    for (const z of [-GOAL, GOAL]) bar(BAR, s * L, BAR / 2, z);
    bar(GOAL * 2 + 0.12, s * L, BAR, 0, 'x');
    const frame = B.Mesh.MergeMeshes(bars, true); frame.material = post; frame.name = 'post'; flat.push(frame);
    // The net: roof, back and two sides in one mesh. It bulges when the ball goes in
    const pos = [], uv = [], idx = [], N = 6;
    const sheet = (a, b, c, d, u, v) => {
      const f = pos.length / 3;
      for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
        const p = i / N, q = j / N;
        for (let k = 0; k < 3; k++) pos.push((a[k] * (1 - p) + b[k] * p) * (1 - q) + (d[k] * (1 - p) + c[k] * p) * q);
        uv.push(p * u, q * v);
      }
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const o = f + i * (N + 1) + j; idx.push(o, o + 1, o + N + 1, o + 1, o + N + 2, o + N + 1); }
    };
    const f = s * L, t = s * (L + 0.7), e = s * (L + DEPTH), g = GOAL;
    sheet([f, BAR, -g], [f, BAR, g], [t, BAR, g], [t, BAR, -g], 11, 1.4);
    sheet([t, BAR, -g], [t, BAR, g], [e, 0, g], [e, 0, -g], 11, 5);
    for (const z of [-g, g]) sheet([f, 0, z], [f, BAR, z], [t, BAR, z], [e, 0, z], 5, 3);
    const net = new B.Mesh('net', scene), data = new B.VertexData(), normals = [];
    B.VertexData.ComputeNormals(pos, idx, normals);
    Object.assign(data, { positions: pos, indices: idx, normals, uvs: uv });
    data.applyToMesh(net, true);
    net.material = netMat; net.alwaysSelectAsActiveMesh = true;
    nets.push({ net, base: Float32Array.from(pos), now: Float32Array.from(pos), side: s, t: 99, z: 0, y: 0 });
  }

  // ---------- Boards with adverts of things that don't exist ----------
  const ads = texture('ads', 2048, 128, (g, w, h) => {
    const list = [['CONSOLAK', '#0c1830', '#7fd4ff'], ['VELORA', '#d3202f', '#ffffff'], ['Nimbo·Cola', '#ffd23c', '#1b1b1f'], ['ORBITEL', '#12966a', '#ffffff'], ['KOMBAT', '#1b1b1f', '#ff8a3c'], ['PIXELFOOT', '#5a35b0', '#ffffff']];
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 74px system-ui, sans-serif';
    list.forEach(([text, back, ink], i) => { const x = i * w / 6; g.fillStyle = back; g.fillRect(x, 0, w / 6 + 1, h); g.fillStyle = ink; g.fillText(text, x + w / 12, h / 2 + 4, w / 6 - 26); });
  });
  ads.anisotropicFilteringLevel = 4;
  const adMat = material('ads', { diffuseTexture: ads, emissiveColor: new B.Color3(0.42, 0.42, 0.45), backFaceCulling: false });
  const board = (len, h, x, z, turn, from, to) => {
    const m = B.MeshBuilder.CreatePlane('board', { width: len, height: h, frontUVs: new B.Vector4(from, 0, to, 1) }, scene);
    const uv = m.getVerticesData('uv'); for (let i = 0; i < 4; i++) uv[i * 2] = from + (to - from) * uv[i * 2]; m.setVerticesData('uv', uv);
    m.position.set(x, h / 2, z); m.rotation.y = turn; m.material = adMat; flat.push(m);
  };
  board(L * 2, 0.95, 0, W + 0.12, 0, 0, 2);
  for (const s of [-1, 1]) for (const z of [-1, 1]) board(W - GOAL - 0.1, 0.95, s * (L + 0.1), z * (W + GOAL) / 2, s * Math.PI / 2, z > 0 ? 0 : 0.5, z > 0 ? 0.5 : 1);
  const kerb = B.MeshBuilder.CreateBox('kerb', { width: L * 2, height: 0.16, depth: 0.1 }, scene);
  kerb.position.set(0, 0.08, -W - 0.15); kerb.material = post; flat.push(kerb);

  // ---------- Stands: two layers of people, so half the crowd can jump while the other half lands ----------
  const step = material('step', { diffuseColor: new B.Color3(0.13, 0.15, 0.2) });
  const shirtColors = ['#c9ced8', '#d3202f', '#1d5fd1', '#ffd23c', '#22262e', '#f2f2f2', '#12966a', '#f07f1a', '#6d7685', '#39414f'];
  const crowdTex = [0, 1].map(layer => {
    const t = texture('crowd' + layer, 1024, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      for (let r = 0; r < 8; r++) for (let c = 0; c < 64; c++) {
        if ((r + c) % 2 !== layer || rnd() < 0.07) continue;
        const x = c * 16 + 8 + (rnd() - 0.5) * 3, y = r * 32 + 5 + rnd() * 2;
        g.fillStyle = shirtColors[Math.floor(rnd() * shirtColors.length)];
        g.beginPath(); g.roundRect(x - 6, y + 9, 12, 18, 4); g.fill();
        if (rnd() < 0.22) { g.fillRect(x - 8, y + 1, 3, 12); g.fillRect(x + 5, y + 1, 3, 12); }
        g.fillStyle = ['#e0ac86', '#8d5a3b', '#c98d63', '#efc4a2'][Math.floor(rnd() * 4)];
        g.beginPath(); g.arc(x, y + 5, 4.6, 0, 7); g.fill();
        g.fillStyle = '#1b1512'; g.beginPath(); g.arc(x, y + 3.6, 4.7, Math.PI, 0); g.fill();
      }
    });
    t.hasAlpha = true;
    return t;
  });
  const crowdMat = crowdTex.map((t, i) => material('crowd' + i, { diffuseTexture: t, emissiveColor: new B.Color3(0.2, 0.2, 0.24), backFaceCulling: false }));
  const crowd = [];
  const stand = (len, x, z, turn, rows) => {
    const depth = rows * 0.85, rise = rows * 0.5, slope = Math.atan2(rise, depth), size = Math.hypot(rise, depth);
    const root = new B.TransformNode('stand', scene);
    root.position.set(x, 1, z); root.rotation.y = turn;
    const make = (name, mat, lift) => {
      const m = B.MeshBuilder.CreatePlane(name, { width: len, height: size }, scene);
      m.parent = root; m.position.set(0, rise / 2 + lift, depth / 2 - lift * 0.4); m.rotation.x = Math.PI / 2 - slope; m.material = mat;
      return m;
    };
    flat.push(make('step', step, 0));
    crowdMat.forEach((mat, i) => {
      const m = make('crowd', mat, 0.3 + i * 0.03), uv = m.getVerticesData('uv');
      for (let k = 0; k < 4; k++) { uv[k * 2] *= len / 40; uv[k * 2 + 1] *= rows / 8; }
      m.setVerticesData('uv', uv);
      crowd.push({ m, y: m.position.y, i });
    });
    const wall = B.MeshBuilder.CreateBox('wall', { width: len, height: 2.2, depth: 0.2 }, scene);
    wall.parent = root; wall.position.set(0, -0.1, -0.1); wall.material = step; flat.push(wall);
  };
  stand(64, 0, W + 3.4, 0, 16);
  for (const s of [-1, 1]) stand(44, s * (L + 5.5), 0, s * Math.PI / 2, 16);

  // ---------- Floodlights ----------
  const glow = texture('glow', 128, 128, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.16, 'rgba(225,238,255,.75)'); r.addColorStop(0.45, 'rgba(150,185,255,.16)'); r.addColorStop(1, 'rgba(120,160,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
  glow.hasAlpha = true;
  const glowMat = material('glow', { diffuseTexture: glow, emissiveTexture: glow, disableLighting: true, useAlphaFromDiffuseTexture: true, alphaMode: B.Engine.ALPHA_ADD, disableDepthWrite: true });
  for (const x of [-26, -9, 9, 26]) {
    const m = B.MeshBuilder.CreatePlane('glow', { size: 9 }, scene);
    m.position.set(x, 14.5, W + 18.5); m.billboardMode = 7; m.material = glowMat;
  }

  for (const m of scene.meshes) m.isPickable = false;
  for (const m of flat) { m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; }
  for (const m of [step, adMat, ...crowdMat, glowMat, around.material]) m.freeze();

  let cheer = 0, time = 0;
  return {
    pitch, glowMat,
    /** The ball hit the net */
    score(ball) { const n = nets[ball[0] > 0 ? 1 : 0]; n.t = 0; n.z = ball[2]; n.y = ball[1]; cheer = 1; },
    update(dt) {
      time += dt; cheer = Math.max(0, cheer - dt / 5);
      for (const c of crowd) c.m.position.y = c.y + Math.max(0, Math.sin(time * 9 + c.i * Math.PI + c.m.uniqueId)) * 0.42 * Math.min(1, cheer * 2.5) + Math.sin(time * 1.7 + c.i * 2) * 0.03;
      for (const n of nets) {
        if (n.t > 1.6) continue;
        n.t += dt;
        const push = Math.exp(-n.t * 3) * Math.cos(n.t * 11) * 0.55;
        for (let i = 0; i < n.base.length; i += 3) {
          const back = Math.max(0, (Math.abs(n.base[i]) - L) / DEPTH), d2 = (n.base[i + 1] - n.y) ** 2 + (n.base[i + 2] - n.z) ** 2;
          n.now[i] = n.base[i] + n.side * push * back * Math.exp(-d2 * 0.7);
        }
        n.net.updateVerticesData('position', n.now);
      }
    },
  };
}
