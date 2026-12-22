// A light copy of a fighter for the wet floor. The mirror is half the size, blurred and dim, so it gets a fifth of the
// triangles; the camera never sees this copy. Made once per model while it loads.
// Points of the same texture island that share a cell of a few centimetres become one point. Islands never mix,
// so the colours stay right.

/** pos: xyz per point · idx: triangles · returns { points: old index of every point that stays, idx } */
export function coarseTriangles(pos, idx, cell) {
  const n = pos.length / 3, up = new Uint32Array(n);
  for (let i = 0; i < n; i++) up[i] = i;
  const root = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  for (let t = 0; t < idx.length; t += 3) {
    const a = root(idx[t]), b = root(idx[t + 1]), c = root(idx[t + 2]), m = Math.min(a, b, c);
    up[a] = m; up[b] = m; up[c] = m;
  }
  const at = new Map(), points = [], to = new Uint32Array(n), Q = 1024;
  for (let i = 0, j = 0; i < n; i++, j += 3) {
    const x = Math.round(pos[j] / cell) + Q / 2, y = Math.round(pos[j + 1] / cell) + Q / 2, z = Math.round(pos[j + 2] / cell) + Q / 2;
    const key = ((root(i) * Q + x) * Q + y) * Q + z;      // below 2^53 for fewer than 8 million points
    let p = at.get(key);
    if (p === undefined) { p = points.length; points.push(i); at.set(key, p); }
    to[i] = p;
  }
  const out = [], seen = new Set(), k = points.length;
  for (let t = 0; t < idx.length; t += 3) {
    const a = to[idx[t]], b = to[idx[t + 1]], c = to[idx[t + 2]];
    if (a === b || b === c || a === c) continue;
    const lo = Math.min(a, b, c), hi = Math.max(a, b, c), key = (lo * k + (a + b + c - lo - hi)) * k + hi;
    if (seen.has(key)) continue;
    seen.add(key); out.push(a, b, c);
  }
  const place = new Int32Array(k).fill(-1), used = [];                 // points without a triangle go
  for (let t = 0; t < out.length; t++) { const p = out[t]; if (place[p] < 0) { place[p] = used.length; used.push(points[p]); } out[t] = place[p]; }
  return { points: used, idx: out };
}

const made = new WeakMap();       // geometry of the model → geometry of its light copy

/** The light copy of a skinned mesh, or null if it is not worth one. It hangs beside the mesh and shares skeleton and material. */
export function coarseCopy(B, mesh, cell = 0.035, least = 6000) {
  const src = mesh.geometry, K = B.VertexBuffer;
  if (!src || !mesh.skeleton || src.getTotalIndices() < least * 3) return null;
  let data = made.get(src);
  if (!data) {
    const pos = src.getVerticesData(K.PositionKind), idx = src.getIndices();
    if (!pos || !idx) return null;
    const c = coarseTriangles(pos, idx, cell), kinds = [];
    for (const kind of src.getVerticesDataKinds()) {
      const from = src.getVerticesData(kind), size = src.getVertexBuffer(kind).getSize();
      if (!from) return null;
      const to = new Float32Array(c.points.length * size);
      c.points.forEach((p, i) => { for (let s = 0; s < size; s++) to[i * size + s] = from[p * size + s]; });
      kinds.push([kind, to, size]);
    }
    made.set(src, data = { kinds, idx: c.idx });
  }
  const m = new B.Mesh(mesh.name + '_mirror', mesh.getScene());
  for (const [kind, to, size] of data.kinds) m.setVerticesData(kind, to, false, size);
  m.setIndices(data.idx);
  m.parent = mesh.parent;
  m.position.copyFrom(mesh.position); m.scaling.copyFrom(mesh.scaling);
  m.rotationQuaternion = mesh.rotationQuaternion ? mesh.rotationQuaternion.clone() : null; m.rotation.copyFrom(mesh.rotation);
  m.skeleton = mesh.skeleton; m.numBoneInfluencers = mesh.numBoneInfluencers; m.material = mesh.material;
  m.sideOrientation = mesh.sideOrientation;
  m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; m.receiveShadows = mesh.receiveShadows;
  m.layerMask = 0;                // no camera; the mirror draws whatever is on its list
  return m;
}
