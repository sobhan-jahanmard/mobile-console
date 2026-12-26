# Persepolis arena, after the owner's picture art/persepolis/concept.webp: a terrace of worn limestone at sunset, winged bulls on carved pedestals,
# fluted columns, ruined gates over a stair with a red runner, crimson banners with the golden Faravahar, fire bowls, cypresses and flowers.
#
#   blender -b --factory-startup -P scripts/blender/build_persepolis.py -- <art_dir> <out_dir> [preview|bake] [samples] [shots or groups]
#
# art_dir: art/persepolis (sculptures, reliefs, textures and the sky, all made by the scripts in it; order in docs/art.md)
# preview: renders of what the game will show.  bake: arena.glb, arena.json, lm_*.jpg, plants.webp, sky.jpg and tex/. Several runs may bake one
# group each at the same time (groups after the samples); `glb` as a group writes the model and the small files.
#
# Blender axes: X = fight axis, Y = depth (away from the camera), Z = up. Fighters stand on y = 0, the game camera is near (0, -7, 1.72).

import bpy, bmesh, math, os, sys, random, json, time
import numpy as np
from mathutils import Vector, Matrix, noise as mnoise

argv = sys.argv[sys.argv.index('--') + 1:]
ART, OUT = os.path.abspath(argv[0]), os.path.abspath(argv[1])
MODE = argv[2] if len(argv) > 2 else 'preview'
SAMPLES = int(argv[3]) if len(argv) > 3 else 32
ONLY = argv[4].split(',') if len(argv) > 4 else None
os.makedirs(os.path.join(OUT, 'tex'), exist_ok=True)
T0 = time.time()
def log(*a): print('ARENA %6.1f' % (time.time() - T0), *a, flush=True)
rnd = random.Random(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
FIT, TEX = os.path.join(ART, 'fit'), os.path.join(ART, 'tex')

# ---------------------------------------------------------------- materials
MATINFO = {}
def stain():
    """age: dark hollows and joints, streaks where rain runs down, large pale and dark patches. It goes into the baked light, so no two stones look alike"""
    g = bpy.data.node_groups.new('Stain', 'ShaderNodeTree'); g.interface.new_socket('Color', in_out='OUTPUT', socket_type='NodeSocketColor'); N, L = g.nodes, g.links
    geo = N.new('ShaderNodeNewGeometry'); ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 0.30; ao.samples = 6
    def noise(scale, stretch, lo, hi, a, b, detail=5):
        mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; L.new(geo.outputs['Position'], mp.inputs[0]); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; L.new(mp.outputs[0], n.inputs['Vector'])
        m = N.new('ShaderNodeMapRange'); [setattr(m.inputs[i], 'default_value', v) for i, v in ((1, lo), (2, hi), (3, a), (4, b))]; L.new(n.outputs[0], m.inputs[0]); return m.outputs[0]
    def mul(a, b): m = N.new('ShaderNodeMath'); m.operation = 'MULTIPLY'; L.new(a, m.inputs[0]); L.new(b, m.inputs[1]); return m.outputs[0]
    v = mul(noise(0.55, (1, 1, 1), 0.33, 0.66, 0.66, 1.16), mul(noise(3.0, (1, 1, 0.12), 0.36, 0.62, 0.70, 1.06), noise(5.0, (1, 1, 1), 0.35, 0.65, 0.80, 1.10)))
    p = N.new('ShaderNodeMapRange'); [setattr(p.inputs[i], 'default_value', q) for i, q in ((1, 0.15), (2, 0.92), (3, 0.0), (4, 1.0))]; L.new(ao.outputs['AO'], p.inputs[0])
    x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs['A'].default_value = (0.36, 0.29, 0.25, 1); x.inputs['B'].default_value = (1, 1, 1, 1); L.new(p.outputs[0], x.inputs['Factor'])
    o = N.new('NodeGroupOutput'); sc = N.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'; L.new(x.outputs['Result'], sc.inputs[0]); L.new(v, sc.inputs['Scale']); L.new(sc.outputs[0], o.inputs[0]); return g
STAIN = stain()
def stone(name, tex, scale, tint=(1, 1, 1), bump=0.7, rough=0.85, clean=False, wet=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    MATINFO[name] = {'tex': tex, 'scale': scale, 'tint': tint, 'wet': wet, 'level': wet, 'thin': clean}
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough
    uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / scale, 1 / scale, 1); nt.links.new(uv.outputs[0], mp.inputs[0])
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(TEX, tex + '_Diffuse.jpg'), check_existing=True); nt.links.new(mp.outputs[0], t.inputs[0])
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1; mx.inputs['B'].default_value = (*tint, 1)
    nt.links.new(t.outputs[0], mx.inputs['A']); 
    if clean: nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
    else:
        g = nt.nodes.new('ShaderNodeGroup'); g.node_tree = STAIN; g.name = 'STAIN'; m2 = nt.nodes.new('ShaderNodeMix'); m2.data_type = 'RGBA'; m2.blend_type = 'MULTIPLY'; m2.inputs['Factor'].default_value = 1
        nt.links.new(mx.outputs['Result'], m2.inputs['A']); nt.links.new(g.outputs[0], m2.inputs['B']); nt.links.new(m2.outputs['Result'], b.inputs['Base Color'])
    np_ = os.path.join(TEX, tex + '_nor_gl.jpg')
    if bump and os.path.exists(np_):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(np_, check_existing=True); n.image.colorspace_settings.name = 'Non-Color'; nt.links.new(mp.outputs[0], n.inputs[0])
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.uv_map = 'UVMap'; nm.inputs['Strength'].default_value = bump; nt.links.new(n.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    return m
def flat(name, color, rough=0.6, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; MATINFO[name] = {'color': color, 'emit': emit or (0, 0, 0), 'strength': strength}
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    return m
def carved(name, tint=(1, 1, 1)):
    """statues and reliefs: limestone laid on from three sides, dark in the hollows, pale on worn edges (baked whole, so nodes are free)"""
    m = bpy.data.materials.new(name); m.use_nodes = True; MATINFO[name] = {'color': (0.5, 0.42, 0.34)}
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.72; b.inputs['Specular IOR Level'].default_value = 0.35
    g = nt.nodes.new('ShaderNodeNewGeometry'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.6, 0.6, 0.6); nt.links.new(g.outputs['Position'], mp.inputs[0])
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(TEX, 'limestone_Diffuse.jpg'), check_existing=True); t.projection = 'BOX'; t.projection_blend = 0.3; nt.links.new(mp.outputs[0], t.inputs[0])
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 0.13; ao.samples = 8
    pw = nt.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 1.5; nt.links.new(ao.outputs['AO'], pw.inputs[0])
    dk = nt.nodes.new('ShaderNodeMix'); dk.data_type = 'RGBA'; dk.inputs['A'].default_value = (0.17, 0.125, 0.10, 1); dk.inputs['B'].default_value = (*[v for v in tint], 1); nt.links.new(pw.outputs[0], dk.inputs['Factor'])
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1; nt.links.new(t.outputs[0], mx.inputs['A']); nt.links.new(dk.outputs['Result'], mx.inputs['B'])
    nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 26; nz.inputs['Detail'].default_value = 6; bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.012
    nt.links.new(g.outputs['Position'], nz.inputs['Vector']); nt.links.new(nz.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    return m
M = {
    'slab': stone('M_Slab', 'slab', 4.0, (0.66, 0.625, 0.62), wet=True, rough=0.5),
    'sigil': stone('M_Sigil', 'sigil', 1.0, (0.76, 0.70, 0.67), wet=True, rough=0.5),
    'dirt': flat('M_Dirt', (0.055, 0.042, 0.034), 0.95),
    'stone': stone('M_Stone', 'limestone', 2.0, (0.70, 0.64, 0.58)),
    'trim': stone('M_Trim', 'limestone', 1.6, (0.78, 0.71, 0.64)),
    'far': stone('M_Far', 'limestone', 2.0, (0.40, 0.33, 0.29)),
    'wall': stone('M_Wall', 'ashlar', 3.2, (0.70, 0.64, 0.58)),
    'step': stone('M_Step', 'limestone', 2.4, (0.68, 0.62, 0.57)),
    'runner': stone('M_Runner', 'runner', 1.0, (0.50, 0.42, 0.42), bump=0, rough=0.95, clean=True),
    'banner': stone('M_Banner', 'banner', 1.0, (0.27, 0.19, 0.20), bump=0, rough=0.9, clean=True),
    'earth': stone('M_Earth', 'limestone', 5.0, (0.55, 0.46, 0.33)),
    'gilt': flat('M_Gilt', (0.62, 0.38, 0.12), 0.35, 1.0),
    'wood': flat('M_Wood', (0.13, 0.075, 0.04), 0.7),
    'bronze': flat('M_Bronze', (0.20, 0.125, 0.065), 0.42, 0.9),
    'coal': flat('M_Coal', (0.05, 0.03, 0.02), 0.9, 0, emit=(1.0, 0.25, 0.03), strength=5),
    'carved': carved('M_Carved', (0.66, 0.59, 0.53)),
}

# ---------------------------------------------------------------- geometry
GROUPS, HIGH = {}, []        # bake group → objects; high: the fine sculptures the light ones take their picture from
I4 = Matrix.Identity(4)
def world_uv(bm):
    uvl = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            co = l.vert.co
            # u always runs so that the light painted into the stone comes from the right
            l[uvl].uv = ((-co.y if n.x > 0 else co.y), co.z) if ax == 0 else ((co.x if n.y < 0 else -co.x), co.z) if ax == 1 else (co.x, co.y)
def mesh_obj(name, bm, mats, group, uv=True, mw=I4):
    bm.normal_update()
    if uv: world_uv(bm)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    me.uv_layers[0].name = 'UVMap'; me.transform(mw)
    ob = bpy.data.objects.new(name, me)
    for m in mats: me.materials.append(M[m])
    scene.collection.objects.link(ob); GROUPS.setdefault(group, []).append(ob)
    return ob
def faces_of(vs): return list({f for v in vs for f in v.link_faces})
def box(bm, c, s, mat=0, bevel=0.0, seg=2):
    vs = bmesh.ops.create_cube(bm, size=1.0)['verts']
    for v in vs: v.co = Vector((c[0] + v.co.x * s[0], c[1] + v.co.y * s[1], c[2] + v.co.z * s[2]))
    for f in faces_of(vs): f.material_index = mat
    if bevel: bmesh.ops.bevel(bm, geom=list({e for v in vs for e in v.link_edges}), offset=bevel, segments=seg, affect='EDGES', profile=0.6)
def hewn(bm, c, s, mat=0, cell=0.16, chip=0.035, seed=0.0):
    """a block of old stone: its edges are worn and chipped"""
    n = [max(2, min(26, int(round(v / cell)))) for v in s]; h = [v / 2 for v in s]; idx = {}
    # rows close to an edge so that a chip stays small
    ax = [sorted({-h[i] + s[i] * k / n[i] for k in range(n[i] + 1)} | {-h[i] + min(0.045, h[i] * 0.5), h[i] - min(0.045, h[i] * 0.5)}) for i in range(3)]
    def vert(p):
        k = tuple(round(q, 5) for q in p)
        if k in idx: return idx[k]
        q = Vector(p); w = Vector((q.x + c[0], q.y + c[1], q.z + c[2])); near = sorted(h[i] - abs(q[i]) for i in range(3))
        nz = mnoise.noise(w * 3.1 + Vector((seed, 0, 0))) * 0.6 + mnoise.noise(w * 8.3 + Vector((0, seed, 0))) * 0.4
        # the second nearest side says how close the edge is
        e = max(0.0, 1 - near[1] / 0.09); d = e * (0.010 + chip * max(0.0, nz * 1.6 - 0.05) * 1.6)
        r = Vector([math.copysign(1, q[i]) if h[i] - abs(q[i]) < 0.09 else 0 for i in range(3)])
        q = q - r * d
        idx[k] = bm.verts.new((q.x + c[0], q.y + c[1], q.z + c[2])); return idx[k]
    for a in range(3):
        b, d = (a + 1) % 3, (a + 2) % 3
        for sg in (-1, 1):
            for i in range(len(ax[b]) - 1):
                for j in range(len(ax[d]) - 1):
                    pts = []
                    for (u, w) in ((ax[b][i], ax[d][j]), (ax[b][i + 1], ax[d][j]), (ax[b][i + 1], ax[d][j + 1]), (ax[b][i], ax[d][j + 1])):
                        p = [0, 0, 0]; p[a] = sg * h[a]; p[b] = u; p[d] = w; pts.append(vert(p))
                    try: f = bm.faces.new(pts if sg > 0 else pts[::-1]); f.material_index = mat
                    except ValueError: pass
    vs = list(idx.values()); bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(3), use_dissolve_boundaries=False, verts=vs, edges=list({e for v in vs for e in v.link_edges}), delimit=set())
def lathe(bm, c, prof, seg=32, mat=0, flute=None, smooth=True):
    """prof: [(r, z)...]; flute(z_index) → depth of the channels there"""
    rings = []
    for i, (r, z) in enumerate(prof):
        d = flute[i] if flute else 0
        ring = []
        for k in range(seg):
            a = math.tau * k / seg; rr = r - (d * abs(math.sin(a * FL / 2)) ** 0.8 if d else 0)
            ring.append(bm.verts.new((c[0] + math.cos(a) * rr, c[1] + math.sin(a) * rr, c[2] + z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for k in range(seg):
            f = bm.faces.new((rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k])); f.material_index = mat; f.smooth = smooth
    for ring, up in ((rings[0], False), (rings[-1], True)):
        f = bm.faces.new(ring if up else ring[::-1]); f.material_index = mat
FL = 16
def column(name, x, y, h, r=0.45, z0=0.0, near=False, broken=False, group='arch'):
    """fluted shaft on a stepped base; bell, rings and a block as capital"""
    bm = bmesh.new(); w = r * 3.5; sd = x * 3.7 + y
    f = hewn if near else (lambda b, c, s, m=0, **k: box(b, c, s, m, 0.03))
    f(bm, (x, y, z0 + 0.22), (w, w, 0.44), 1, seed=sd); f(bm, (x, y, z0 + 0.44 + 0.13), (w * 0.86, w * 0.86, 0.26), 1, seed=sd + 1)
    zb = z0 + 0.70
    lathe(bm, (x, y, zb), [(r * 1.42, 0), (r * 1.50, 0.05), (r * 1.50, 0.13), (r * 1.40, 0.19), (r * 1.24, 0.21), (r * 1.24, 0.26), (r * 1.30, 0.30), (r * 1.26, 0.36), (r * 1.08, 0.40), (r * 1.02, 0.46)], 36 if near else 20, 1)
    seg = FL * (6 if near else 3 if group == 'arch' else 2); top = h - 0.95 if not broken else h; zs = [0.44, 0.52]; dr = []
    n = 6 if near else 3 if group == 'arch' else 1
    for i in range(1, n): z = 0.52 + (top - 0.70 - 0.6) * i / n; zs += [z - 0.012, z, z + 0.012]; dr.append(len(zs) - 2)
    zs += [top - 0.70 - 0.08, top - 0.70]; H_ = zs[-1]
    prof = [(r * (1.0 - 0.13 * (z / H_) ** 1.3) - (0.016 if i in dr else 0), z) for i, z in enumerate(zs)]
    dep = [0.0] + [r * 0.17] * (len(zs) - 2) + [r * 0.02]
    lathe(bm, (x, y, zb), prof, seg, 0, dep)
    if not broken:
        rt = r * 0.87; zc = z0 + top
        lathe(bm, (x, y, zc), [(rt * 1.02, 0), (rt * 1.16, 0.03), (rt * 1.16, 0.08), (rt * 1.0, 0.11), (rt * 1.02, 0.16), (rt * 1.14, 0.30), (rt * 1.42, 0.40), (rt * 1.56, 0.45), (rt * 1.50, 0.51), (rt * 1.2, 0.53)], FL * (4 if near else 2), 1, [0, 0, 0, 0, 0.02, 0.05, 0.06, 0.03, 0, 0])
        f(bm, (x, y, zc + 0.62), (rt * 2.75, rt * 2.75, 0.20), 1, seed=sd + 2); f(bm, (x, y, zc + 0.83), (rt * 3.25, rt * 3.25, 0.24), 1, seed=sd + 3)
    return mesh_obj(name, bm, ['far', 'far'] if group == 'land' else ['stone', 'trim'], group)

# ---- the fine sculptures and their light copies
def decimate(ob, tris):
    if MODE == 'preview': return
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons); bpy.context.view_layer.objects.active = ob
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / n); bpy.ops.object.modifier_apply(modifier='d')
def twin(hi, tris):
    """a light copy for the game; the fine one keeps the stone and gives the picture"""
    me = hi.data; co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); key = os.path.join(FIT, 'light', f'{hi.name}_{tris}_{len(co)}_{int(abs(np.float64(co) @ np.arange(1, len(co) + 1) % 977) * 1000)}.npz')      # reducing takes a minute: kept until the shape or place changes
    if MODE != 'preview' and os.path.exists(key):
        z = np.load(key); me2 = bpy.data.meshes.new('t'); me2.from_pydata(z['v'].tolist(), [], z['f'].tolist()); me2.polygons.foreach_set('use_smooth', [True] * len(me2.polygons)); me2.materials.append(M['carved']); lo = bpy.data.objects.new(hi.name + '_lo', me2); scene.collection.objects.link(lo)
    else:
        lo = hi.copy(); lo.data = me.copy(); lo.name = hi.name + '_lo'; scene.collection.objects.link(lo); decimate(lo, tris)
        if MODE != 'preview':
            bm = bmesh.new(); bm.from_mesh(lo.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(lo.data); bm.free(); os.makedirs(os.path.dirname(key), exist_ok=True); v = np.empty(len(lo.data.vertices) * 3, np.float32); lo.data.vertices.foreach_get('co', v); f = np.empty(len(lo.data.loops), np.int32); lo.data.loops.foreach_get('vertex_index', f); np.savez(key, v=v.reshape(-1, 3), f=f.reshape(-1, 3))
    if not lo.data.uv_layers: lo.data.uv_layers.new(name='UVMap')
    GROUPS.setdefault('statue', []).append(lo); HIGH.append(hi)
_bull = {}
def bull(name, mw, tris):
    if not _bull:
        with bpy.data.libraries.load(os.path.join(FIT, 'bull.blend')) as (src, dst): dst.objects = ['Bull', 'WingL', 'WingR']
        for o in dst.objects: o.data.materials.clear(); o.data.materials.append(M['carved']); _bull[o.name.split('.')[0]] = o
    for part, k in (('Bull', 0.62), ('WingL', 0.19), ('WingR', 0.19)):
        hi = bpy.data.objects.new(f'{name}_{part}', _bull[part].data.copy()); hi.data.transform(mw)
        if mw.determinant() < 0: hi.data.flip_normals()
        scene.collection.objects.link(hi); twin(hi, int(tris * k))
G = np.load(os.path.join(FIT, 'guards.npy'))
def procession(name, first, w, h, mw, tris, flip=False):
    """a panel w wide and h high of people walking to +x (flip: to -x); local: x, z in the panel, looking to -y"""
    s = 620 * (1.0 / h) * 1.10; px = int(w * s); x0 = int(first * 0.40 * 620) % (G.shape[1]); row = np.take(G, np.arange(x0, x0 + px), axis=1, mode='wrap')
    k = 3 if w > 2 else 2; row = row[::k, ::k]; row = row[:, ::-1] if flip else row
    ny, nx = row.shape; xs = np.linspace(-w / 2, w / 2, nx); zs = np.linspace(h, 0, ny); X, Z = np.meshgrid(xs, zs); e = np.minimum(np.minimum(X + w / 2, w / 2 - X), np.minimum(Z, h - Z)); Y = -row * h * 0.78 * np.clip(e / 0.02, 0, 1)
    co = np.stack([X, Y, Z], -1).reshape(-1, 3).astype(np.float32); i = np.arange(ny * nx).reshape(ny, nx); f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name); me.vertices.add(len(co)); me.vertices.foreach_set('co', co.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(len(f)) * 4); me.polygons.foreach_set('use_smooth', [True] * len(f)); me.update(calc_edges=True)
    me.transform(mw); me.materials.append(M['carved']); hi = bpy.data.objects.new(name, me); scene.collection.objects.link(hi); twin(hi, tris)
def pedestal(name, mw, w, d, h, near, first, tris, flip=False, side=0):
    """plinth, panels with people on the front and one end, a moulded top; the statue stands on z = h"""
    bm = bmesh.new(); H_ = hewn if near else (lambda b, c, s, m=0, **k: box(b, c, s, m, 0.02)); foot, cap = 0.20 * h, 0.17 * h
    H_(bm, (0, 0, foot / 2), (w + 0.16, d + 0.16, foot), 1, seed=w); H_(bm, (0, 0, h - cap / 2 - 0.10 * h), (w + 0.10, d + 0.10, cap), 1, seed=w + 2); H_(bm, (0, 0, h - 0.05 * h), (w - 0.10, d - 0.06, 0.10 * h), 1, seed=w + 4)
    ph = h * 0.90 - cap - foot; zc = foot + ph / 2; box(bm, (0, 0, zc), (w - 0.10, d - 0.10, ph + 0.02), 0)
    fr = 0.13 if near else 0.10                                       # the frame round each panel
    for sx in (-1, 1): box(bm, (sx * (w / 2 - fr / 2), 0, zc), (fr, d, ph), 1, 0.012)
    if near: box(bm, (0, -d / 2 + 0.03, foot + 0.02), (w, 0.06, 0.04), 1, 0.01)
    mesh_obj(name, bm, ['stone', 'trim'], 'arch', mw=mw)
    procession(name + '_F', first, w - 2 * fr, ph, mw @ Matrix.Translation((0, -d / 2 + 0.045, foot)), tris, flip)
    if side: procession(name + '_S', first + 3, d - 0.24, ph, mw @ Matrix.Translation((side * (w / 2 + 0.002), 0, foot)) @ Matrix.Rotation(side * math.pi / 2, 4, 'Z'), tris // 3, flip)
FIRES = []
def bowl(name, x, y, z0, s):
    bm = bmesh.new(); c = (x, y, z0)
    lathe(bm, c, [(0.50 * s, 0), (0.52 * s, 0.03 * s), (0.50 * s, 0.10 * s), (0.42 * s, 0.13 * s), (0.40 * s, 0.19 * s), (0.22 * s, 0.22 * s)], 12, 0, smooth=False)
    for k in range(6):                                                # six little columns carry it
        a = math.tau * (k + 0.5) / 6; lathe(bm, (x + math.cos(a) * 0.31 * s, y + math.sin(a) * 0.31 * s, z0 + 0.18 * s), [(0.060 * s, 0), (0.048 * s, 0.03 * s), (0.036 * s, 0.05 * s), (0.036 * s, 0.38 * s), (0.055 * s, 0.42 * s)], 8, 0)
    lathe(bm, c, [(0.17 * s, 0.18 * s), (0.13 * s, 0.30 * s), (0.17 * s, 0.42 * s), (0.13 * s, 0.52 * s), (0.17 * s, 0.60 * s)], 16, 0)
    lathe(bm, c, [(0.40 * s, 0.58 * s), (0.44 * s, 0.61 * s), (0.44 * s, 0.66 * s), (0.30 * s, 0.68 * s), (0.34 * s, 0.72 * s), (0.52 * s, 0.80 * s), (0.62 * s, 0.91 * s), (0.66 * s, 0.93 * s), (0.66 * s, 0.98 * s), (0.60 * s, 0.985 * s), (0.56 * s, 0.92 * s), (0.3 * s, 0.88 * s)], 40, 0)
    for k in range(20): a = math.tau * k / 20; box(bm, (x + math.cos(a) * 0.60 * s, y + math.sin(a) * 0.60 * s, z0 + 0.865 * s), (0.05 * s, 0.05 * s, 0.035 * s), 0)
    r = random.Random(k)
    for k in range(26): a = r.random() * math.tau; q = 0.5 * math.sqrt(r.random()); box(bm, (x + math.cos(a) * q * s, y + math.sin(a) * q * s, z0 + (0.93 + 0.05 * r.random()) * s), (0.13 * s, 0.09 * s, 0.07 * s), 1, 0.01, 1)
    mesh_obj(name, bm, ['bronze', 'coal'], 'props'); FIRES.append((x, y, z0 + 0.97 * s, 1.15 * s))
def banner(name, x, y, z0, h, face=0.0, w=1.05, sway=0.0):
    """pole, cross bar with rings and the cloth, 2.7 times as long as wide"""
    mw = Matrix.Translation((x, y, z0)) @ Matrix.Rotation(face, 4, 'Z'); bm = bmesh.new(); L = w * 2.7
    lathe(bm, (0, 0.10, 0), [(0.045, 0), (0.042, h)], 10, 0); lathe(bm, (0, 0.10, h), [(0.03, 0), (0.075, 0.05), (0.085, 0.11), (0.05, 0.17), (0.012, 0.25)], 12, 1); box(bm, (0, 0.10, 0.30), (0.30, 0.30, 0.60), 0, 0.02); box(bm, (0, 0.10, 0.06), (0.62, 0.62, 0.12), 0, 0.02)
    b2 = bmesh.new(); lathe(b2, (0, 0, -w * 0.68), [(0.030, 0), (0.030, w * 1.36)], 10, 0)
    for sg in (-1, 1): lathe(b2, (0, 0, sg * w * 0.70 - 0.05), [(0.02, 0), (0.065, 0.02), (0.075, 0.05), (0.065, 0.08), (0.02, 0.10)], 12, 1)
    for k in range(5): lathe(b2, (0, 0, (k / 4 - 0.5) * w * 0.92 - 0.02), [(0.042, 0), (0.048, 0.02), (0.042, 0.04)], 10, 1)
    b2.transform(Matrix.Translation((0, 0.02, h - 0.10)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')); tmp = bpy.data.meshes.new('t'); b2.to_mesh(tmp); b2.free(); bm.from_mesh(tmp)
    mesh_obj(name + '_pole', bm, ['wood', 'gilt'], 'props', mw=mw)
    bm = bmesh.new(); uvl = bm.loops.layers.uv.verify(); nx, ny = 16, 30; P = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            u = i / nx; low = 1 - (0.42 / 2.7) * (1 - abs((u * 2) % 1 - 0.5) * 2) if 0 < i < nx else 1; t = j / ny * low
            yy = (-0.045 * math.sin(u * math.tau * 2.5 + 0.6 + t * 1.2) - 0.03 * math.sin(u * math.tau * 1.5 + 2)) * (0.45 + 0.55 * t) - 0.10 * sway * t * t
            row.append((bm.verts.new(((u - 0.5) * w * (1 - 0.05 * math.sin(t * math.pi)), yy, h - 0.15 - t * L)), (u, 1 - t)))
        P.append(row)
    for j in range(ny):
        for i in range(nx):
            q = (P[j][i], P[j + 1][i], P[j + 1][i + 1], P[j][i + 1]); f = bm.faces.new([a for a, _ in q]); f.smooth = True
            for l, (_, uv) in zip(f.loops, q): l[uvl].uv = uv
    mesh_obj(name, bm, ['banner'], 'arch', uv=False, mw=mw)
def gate(bm, c, w, d, h, open_w=0.0, z0=0.0, lintel=0.75, far=False):
    """a door frame of great blocks under a hollow cornice; without an opening it is a pier"""
    x, y = c; H_ = (lambda b, c, s, m=0, *a, **k: box(b, c, s, m)) if far else hewn
    if open_w:
        jw = (w - open_w) / 2
        for sx in (-1, 1):
            z = z0; k = 0
            while z < z0 + h - lintel - 0.05: bh = min([1.05, 0.8, 1.2][k % 3], z0 + h - lintel - z); H_(bm, (x + sx * (open_w / 2 + jw / 2), y, z + bh / 2), (jw + (0.03 if k % 2 else 0), d, bh), 0, 0.24, 0.05, seed=x + k * 3 + sx); z += bh; k += 1
        H_(bm, (x, y, z0 + h - lintel / 2), (w + 0.06, d + 0.02, lintel), 0, 0.24, 0.05, seed=x + 9)
        box(bm, (x, y - d / 2 - 0.02, z0 + h - lintel + 0.05), (open_w + 0.22, 0.06, 0.10), 1, 0.01)
    else:
        z = z0; k = 0
        while z < z0 + h - 0.05: bh = min([1.0, 1.25, 0.85][k % 3], z0 + h - z); H_(bm, (x, y, z + bh / 2), (w * (1 if k % 2 else 0.985), d, bh), 0, 0.24, 0.05, seed=x * 2 + k); z += bh; k += 1
    for i, (gw, gh) in enumerate(((0.05, 0.10), (0.16, 0.16), (0.30, 0.18))): z = z0 + h + sum((0.10, 0.16, 0.18)[:i]); H_(bm, (x, y, z + gh / 2), (w + gw * 2, d + gw * 2, gh), 1, 0.22, 0.05, seed=x + i)
def crenel(bm, a, b, z0, h, t=0.42, mat=0):
    """a parapet with the stepped battlements of Persepolis"""
    a, b = Vector((*a, 0)), Vector((*b, 0)); L = (b - a).length; d = (b - a) / L; ang = math.atan2(d.y, d.x); n = max(1, int(L / 1.25)); st = L / n; g = bmesh.new()
    box(g, (L / 2, 0, h / 2), (L, t, h), mat, 0.02); box(g, (L / 2, 0, h + 0.04), (L, t + 0.10, 0.08), 1, 0.015)
    for i in range(n):
        for k, wd in enumerate((0.92, 0.62, 0.30)): box(g, ((i + 0.5) * st, 0, h + 0.08 + 0.13 * (k + 0.5)), (st * wd, t * 0.8, 0.13), mat, 0.012, 1)
    g.transform(Matrix.Translation((a.x, a.y, z0)) @ Matrix.Rotation(ang, 4, 'Z')); me = bpy.data.meshes.new('t'); g.to_mesh(me); g.free(); bm.from_mesh(me)

# ---------------------------------------------------------------- the place
log('build')
TER = 0.13                                                          # the terrace behind the fight, one low step up
edge = lambda x: 2.45 + 0.011 * x * x
SR = 1.95                                                           # radius of the medallion
def slabs(name, x0, x1, y0, y1, z, seed, skip=None, clip=None, big=1.0):
    r = random.Random(seed); bm = bmesh.new(); col = bm.loops.layers.color.new('Col'); y = y0; row = 0
    while y < y1 - 0.05:
        dy = min(r.uniform(0.75, 1.30) * big, y1 - y); dy = dy if y1 - y - dy > 0.4 else y1 - y; x = x0 - r.uniform(0, 1.2)
        while x < x1:
            dx = r.uniform(1.0, 2.5) * big; g = r.uniform(0.004, 0.010); X0, X1, Y0, Y1 = x + g, x + dx - g, y + g, y + dy - g; x += dx
            if skip and skip((X0 + X1) / 2, (Y0 + Y1) / 2): continue
            top = z - 0.002 - r.random() * 0.010; t = r.uniform(0.74, 1.0); tone = (t, t * r.uniform(0.95, 1.0), t * r.uniform(0.90, 1.0), 1)
            # outline with small notches where the stone has broken
            pts = []
            for (ax, ay, bx, by) in ((X0, Y0, X1, Y0), (X1, Y0, X1, Y1), (X1, Y1, X0, Y1), (X0, Y1, X0, Y0)):
                n = max(2, int(math.hypot(bx - ax, by - ay) / 0.28))
                for i in range(n):
                    u = i / n; px, py = ax + (bx - ax) * u, ay + (by - ay) * u; nz = mnoise.noise(Vector((px * 2.7, py * 2.7, seed))); cut = 0.007 + 0.05 * max(0, nz - 0.18) + (0.03 * r.random() if i == 0 else 0)
                    inx, iny = -(by - ay), bx - ax; ln = math.hypot(inx, iny); q = Vector((px + inx / ln * cut, py + iny / ln * cut))
                    if i == 0: q += Vector(((X0 + X1) / 2 - px, (Y0 + Y1) / 2 - py)).normalized() * cut * 0.8
                    pts.append(q)
            if clip: pts = [Vector((p.x, max(p.y, clip(p.x) + 0.02))) for p in pts] if z > 0.05 else [Vector((p.x, min(p.y, clip(p.x) - 0.012))) for p in pts]
            c = sum(pts, Vector((0, 0))) / len(pts); area = sum(pts[i].x * pts[(i + 1) % len(pts)].y - pts[(i + 1) % len(pts)].x * pts[i].y for i in range(len(pts))) / 2
            if area < 0.06: continue
            A = [bm.verts.new((p.x, p.y, top - 0.075)) for p in pts]; Bv = [bm.verts.new((p.x, p.y, top - 0.012)) for p in pts]; Cv = [bm.verts.new(((p + (c - p).normalized() * 0.015).x, (p + (c - p).normalized() * 0.015).y, top)) for p in pts]; n = len(pts); fs = []
            for i in range(n): j = (i + 1) % n; fs.append(bm.faces.new((A[i], A[j], Bv[j], Bv[i]))); fs.append(bm.faces.new((Bv[i], Bv[j], Cv[j], Cv[i])))
            fs.append(bm.faces.new(Cv)); ox, oy = r.random() * 4, r.random() * 4
            for f in fs:
                for l in f.loops: l[col] = tone
        y += dy; row += 1
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    return mesh_obj(name, bm, ['slab'], 'floor')
slabs('Slabs', -9.6, 9.9, -11.6, 5.0, 0.0, 3, skip=lambda x, y: False, clip=edge)
slabs('SlabsT', -10.5, 10.5, 2.3, 9.4, TER, 5, skip=lambda x, y: False, clip=lambda x: edge(x) + 0.24)
bm = bmesh.new(); box(bm, (0, -3.7, -0.12), (21, 16.5, 0.1), 0); box(bm, (0, 7.0, -0.12), (22, 5.0, 0.1), 0); mesh_obj('Bed', bm, ['dirt'], 'props')
# the medallion: a disc laid over the slabs, its picture seen the right way up from the camera
bm = bmesh.new(); uvl = bm.loops.layers.uv.verify(); n = 96; CY = -0.35
rim = [(bm.verts.new((math.cos(math.tau * k / n) * SR, CY + math.sin(math.tau * k / n) * SR, 0.004)), k) for k in range(n)]; low = [bm.verts.new((v.co.x * 1.004, CY + (v.co.y - CY) * 1.004, -0.02)) for v, _ in rim]; mid = bm.verts.new((0, CY, 0.004))
for k in range(n):
    bm.faces.new((mid, rim[k][0], rim[(k + 1) % n][0])); bm.faces.new((rim[k][0], low[k], low[(k + 1) % n], rim[(k + 1) % n][0]))
for f in bm.faces:
    for l in f.loops: l[uvl].uv = (0.5 + l.vert.co.x / 3.9, 0.5 + (l.vert.co.y - CY) / 3.9)
mesh_obj('Medallion', bm, ['sigil'], 'floor', uv=False)
# kerb stones along the low step
bm = bmesh.new(); x = -10.2; k = 0
while x < 10.4:
    w = rnd.uniform(0.9, 1.9); xc = x + w / 2; a = math.atan(0.022 * xc); g = bmesh.new(); hewn(g, (0, 0, 0), (w - 0.015, 0.34, 0.20), 0, 0.16, 0.05, seed=k * 1.7); g.transform(Matrix.Translation((xc, edge(xc) + 0.13, TER - 0.085)) @ Matrix.Rotation(a, 4, 'Z')); me = bpy.data.meshes.new('t'); g.to_mesh(me); g.free(); bm.from_mesh(me); x += w; k += 1
mesh_obj('Kerb', bm, ['trim'], 'arch')
# loose slabs in front, as in the picture
bm = bmesh.new(); hewn(bm, (0, 0, 0.05), (1.5, 0.8, 0.11), 0, 0.14, 0.06, seed=3); mesh_obj('LooseL', bm, ['trim'], 'arch', mw=Matrix.Translation((-4.6, -2.75, 0)) @ Matrix.Rotation(0.12, 4, 'Z'))
bm = bmesh.new(); hewn(bm, (0, 0, 0.05), (1.7, 0.9, 0.12), 0, 0.14, 0.06, seed=5); hewn(bm, (0.5, 0.75, 0.04), (0.6, 0.45, 0.10), 0, 0.12, 0.05, seed=8); mesh_obj('LooseR', bm, ['trim'], 'arch', mw=Matrix.Translation((4.9, -2.7, 0)) @ Matrix.Rotation(-0.10, 4, 'Z'))

T = Matrix.Translation
R = lambda a: Matrix.Rotation(math.radians(a), 4, 'Z')
S = lambda k: Matrix.Scale(k, 4)
FLIP = Matrix.Rotation(math.pi, 4, 'Z')
# left: the great bull
P1 = T((-6.05, 4.35, TER)) @ R(-5); pedestal('Ped1', P1, 3.30, 1.50, 1.62, True, 0, 8000, side=1); bull('Bull1', P1 @ T((-0.05, 0, 1.62)) @ S(0.95), 25000)
# columns
column('Col4', -2.50, 5.0, 5.30, 0.36, TER, True); column('Col5', 6.0, 4.1, 5.75, 0.46, TER, True)
for i, (x, y, h, r) in enumerate(((-9.4, 8.1, 7.2, 0.52), (-7.35, 9.3, 7.4, 0.55), (-7.3, 13.0, 7.6, 0.42))): column(f'ColB{i}', x, y, h, r, TER)
# banners and bowls
banner('BannerL', -3.86, 3.95, TER, 4.15, math.radians(8), 1.06, 0.6); banner('BannerR', 7.75, 3.9, TER, 4.15, math.radians(-10), 1.06, 0.3); banner('BannerFL', -8.35, 3.3, TER, 4.1, math.radians(34), 1.06, 0.4)
bowl('Bowl_-1', -3.1, 3.2, TER, 1.0); bowl('Bowl_1', 4.25, 3.2, TER, 1.0)
# low wall with its own procession
bm = bmesh.new(); W0 = T((-0.72, 6.0, TER)) @ R(-4); hewn(bm, (0, 0, 0.09), (2.5, 0.75, 0.18), 1, seed=1); box(bm, (0, 0.02, 0.50), (2.36, 0.62, 0.68), 0); hewn(bm, (0, 0, 0.95), (2.5, 0.78, 0.22), 1, seed=6)
for sx in (-1, 1): box(bm, (sx * 1.13, 0, 0.51), (0.13, 0.70, 0.66), 1, 0.012)
mesh_obj('LowWall', bm, ['stone', 'trim'], 'arch', mw=W0); procession('LowWall_F', 5, 2.12, 0.66, W0 @ T((0, -0.305, 0.18)), 5000)

# the stairs, turned a little to the right, with the two smaller bulls beside them
ST = T((2.55, 6.25, TER)) @ R(-13); RISE, TREAD = 0.135, 0.34; LAND = 4 * RISE; TOP = 9 * RISE
bm = bmesh.new()
for k in range(4): hewn(bm, (0, k * TREAD + 3.0, (k + 0.5) * RISE), (5.7, 6.0, RISE), 0, 0.30, 0.03, seed=k * 2.3)
for k in range(5): hewn(bm, (0.35, 2.9 + k * TREAD + 1.5, LAND + (k + 0.5) * RISE), (3.5, 3.0, RISE), 0, 0.26, 0.03, seed=20 + k)
mesh_obj('Stairs', bm, ['step'], 'arch', mw=ST)
# the red runner follows every step
bm = bmesh.new(); uvl = bm.loops.layers.uv.verify(); path = [(-1.15, 0.012), (-0.012, 0.012)]; y = 0.0
for k in range(4): path += [(k * TREAD - 0.012, (k + 1) * RISE + 0.012)] + ([((k + 1) * TREAD - 0.012, (k + 1) * RISE + 0.012)] if k < 3 else [(2.888, LAND + 0.012)])
for k in range(5): path += [(2.888 + k * TREAD, LAND + (k + 1) * RISE + 0.012)] + ([(2.888 + (k + 1) * TREAD, LAND + (k + 1) * RISE + 0.012)] if k < 4 else [(9.6, TOP + 0.012)])
s = 0.0; prev = None; cx, cw = 0.35, 0.68
for i, (py, pz) in enumerate(path):
    if i: s += math.hypot(py - path[i - 1][0], pz - path[i - 1][1])
    cur = (bm.verts.new((cx - cw, py, pz)), bm.verts.new((cx + cw, py, pz)), s / 1.36)
    if prev:
        f = bm.faces.new((prev[0], prev[1], cur[1], cur[0]))
        for l, uv in zip(f.loops, ((0, prev[2]), (1, prev[2]), (1, cur[2]), (0, cur[2]))): l[uvl].uv = uv
    prev = cur
mesh_obj('Runner', bm, ['runner'], 'arch', uv=False, mw=ST)
P2 = ST @ T((-2.55, 2.75, LAND)); pedestal('Ped2', P2, 2.2, 1.2, 1.12, False, 2, 3400, side=1); bull('Bull2', P2 @ T((-0.03, 0, 1.12)) @ S(0.83), 11000)
P3 = ST @ T((3.25, 2.75, LAND)); pedestal('Ped3', P3, 2.2, 1.2, 1.12, False, 7, 3400, flip=True, side=-1); bull('Bull3', P3 @ T((0.03, 0, 1.12)) @ FLIP @ S(0.83), 11000)
# the upper terrace and its wall
bm = bmesh.new(); box(bm, (0, 11.4, TOP / 2), (26, 14.0, TOP - 0.02), 0); mesh_obj('Upper', bm, ['wall'], 'arch', mw=ST)
bm = bmesh.new()
for x0, x1 in ((-13, -1.45), (2.15, 13)): hewn(bm, ((x0 + x1) / 2, 4.55, TOP + 0.10), (x1 - x0, 0.42, 0.24), 0, 0.5, 0.05, seed=x0)
mesh_obj('UpperKerb', bm, ['trim'], 'arch', mw=ST)
for sx in (-1, 1): q = ST @ Vector((0.35 + sx * 2.05, 5.15, TOP)); bowl(f'BowlU_{sx}', q.x, q.y, q.z, 0.74)
# gates and piers
bm = bmesh.new(); gate(bm, (0.05, 7.0), 1.35, 1.25, 4.30, z0=TOP); gate(bm, (3.35, 8.2), 3.0, 1.15, 3.55, 1.45, z0=TOP, lintel=0.72); gate(bm, (4.55, 8.25), 1.10, 1.3, 4.5, z0=TOP); mesh_obj('GateR', bm, ['stone', 'trim'], 'arch', mw=ST)
bm = bmesh.new(); gate(bm, (0, 0), 3.6, 1.7, 4.3, 1.15, z0=0, lintel=1.0); gate(bm, (2.2, 0.8), 0.9, 1.1, 3.3, z0=0); mesh_obj('GateL', bm, ['stone', 'trim'], 'arch', mw=T((-2.1, 14.0, TER + TOP)) @ R(-24))
for i, (x, y, h, r) in enumerate(((1.75, 9.6, 3.7, 0.27), (6.2, 9.2, 5.2, 0.34), (-6.6, 9.5, 4.6, 0.34), (9.2, 12.5, 4.8, 0.33))): q = ST @ Vector((x, y, TOP)); column(f'ColU{i}', q.x, q.y, h, r, q.z, broken=i == 2)
# planters for the flowers
bm = bmesh.new(); hewn(bm, (-4.45, 6.75, 0.34), (3.0, 0.9, 0.68), 0, 0.24, 0.05, seed=2); hewn(bm, (9.3, 6.6, 0.36), (3.6, 1.0, 0.72), 0, 0.24, 0.05, seed=4); mesh_obj('Planters', bm, ['wall'], 'arch', mw=T((0, 0, TER)))

# both sides and behind the camera: columns, battlements, banners. The sun comes in low between them
bm = bmesh.new()
crenel(bm, (-10.3, 3.6), (-10.3, -11.6), 0, 0.95, mat=0); crenel(bm, (10.6, -11.6), (10.6, 3.2), 0, 0.55, mat=0); crenel(bm, (-10.3, -11.9), (-1.9, -11.9), 0, 0.85, mat=0); crenel(bm, (1.9, -11.9), (10.6, -11.9), 0, 0.85, mat=0)
mesh_obj('Battlements', bm, ['wall', 'trim'], 'arch')
for i, (x, y, h, r, br) in enumerate(((-8.7, -1.1, 6.6, 0.46, 0), (-8.7, -5.4, 6.6, 0.46, 0), (-8.7, -9.7, 4.2, 0.46, 1), (9.2, -2.6, 6.4, 0.44, 0), (9.2, -7.4, 6.4, 0.44, 0), (-3.4, -10.6, 6.0, 0.42, 0), (3.4, -10.6, 6.0, 0.42, 0))): column(f'ColS{i}', x, y, h, r, 0, broken=bool(br))
banner('BannerS0', -9.35, -3.2, 0, 4.1, math.radians(90), 1.06, 0.4); banner('BannerS1', -9.35, -7.5, 0, 4.1, math.radians(90), 1.06, 0.4); banner('BannerS2', 6.4, -11.0, 0, 4.1, math.radians(180), 1.06, 0.4); banner('BannerS3', -6.4, -11.0, 0, 4.1, math.radians(180), 1.06, 0.4)
bm = bmesh.new(); gate(bm, (0, -12.6), 4.0, 1.3, 4.4, 2.2, lintel=0.9); mesh_obj('GateS', bm, ['stone', 'trim'], 'arch')
# far away: more ruins on the plain
bm = bmesh.new()
for (x, y, w, h, o) in ((17, 24, 3.2, 3.6, 1.4), (13, 30, 1.4, 4.4, 0), (-16, 23, 3.4, 3.4, 1.5), (-20, 27, 1.5, 4.2, 0), (22, 8, 3.2, 3.6, 1.4), (-22, 2, 3.2, 3.8, 1.4), (21, -14, 1.5, 4.2, 0), (-18, -20, 3.2, 3.6, 1.4), (8, -26, 3.2, 3.6, 1.4)): gate(bm, (x, y), w, 1.2, h, o, far=True)
mesh_obj('RuinsFar', bm, ['far', 'far'], 'land')
for i, (x, y, h) in enumerate(((19.5, 27, 5), (15, 26, 5.4), (24, 24, 5), (-13, 28, 5.6), (-24, 21, 5), (23, -3, 5.2), (-22, -8, 5.6), (13, -24, 5.4), (-8, -25, 5.2))): column(f'ColF{i}', x, y, h, 0.40, 0, group='land', broken=i % 3 == 2)
bm = bmesh.new(); g = bmesh.ops.create_grid(bm, x_segments=34, y_segments=34, size=78)
for v in g['verts']: d = math.hypot(v.co.x, v.co.y); v.co.z = -0.22 + (mnoise.noise(v.co * 0.05) * 1.3 * min(1, max(0, (d - 26) / 20)))
bmesh.ops.delete(bm, geom=[f for f in bm.faces if abs(f.calc_center_median().x) < 9 and -11 < f.calc_center_median().y < 7], context='FACES'); mesh_obj('Land', bm, ['earth'], 'land')

# ---- plants: cards that look at the middle of the fight (atlas: x, y, w, h in pixels of 2048 x 1024)
ATLAS = {'cypA': (0, 0, 280, 1024), 'cypB': (284, 0, 280, 1024), 'olive': (570, 380, 640, 640), 'bougA': (1216, 0, 830, 484), 'bougB': (1216, 520, 830, 484)}
SIZE = {'cypA': (1.2, 4.2), 'cypB': (1.2, 4.2), 'olive': (3.6, 3.6), 'bougA': (3.6, 2.1), 'bougB': (3.6, 2.1)}
def pack():
    A = np.zeros((1024, 2048, 4), np.float32)
    for k, (x, y, w, h) in ATLAS.items():
        im = bpy.data.images.load(os.path.join(FIT, f'plant_{k}.png')); im.colorspace_settings.name = 'Non-Color'; im.alpha_mode = 'CHANNEL_PACKED'; im.scale(w, h); a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)
        if k.startswith('boug'): a[..., :3] += (a[..., :3].mean(-1, keepdims=True) - a[..., :3]) * 0.28          # sun-bleached flowers
        # colour runs on under the clear parts, or the edges would turn black
        c = a[..., :3].copy(); m = a[..., 3].copy(); q = c * m[..., None]; s = m.copy()
        for _ in range(24): q = sum(np.roll(q, d, i) for d, i in ((1, 0), (-1, 0), (1, 1), (-1, 1))) / 4 + q * 0.2; s = sum(np.roll(s, d, i) for d, i in ((1, 0), (-1, 0), (1, 1), (-1, 1))) / 4 + s * 0.2
        f = q / np.maximum(s, 1e-5)[..., None]; k_ = np.clip(m * 1.2, 0, 1)[..., None]; a[..., :3] = c * k_ + f * (1 - k_); A[1024 - y - h:1024 - y, x:x + w] = a
    im = bpy.data.images.new('Plants', 2048, 1024, alpha=True); im.pixels.foreach_set(A.ravel()); im.alpha_mode = 'CHANNEL_PACKED'; im.pack(); return im
PIMG = pack()
pm = bpy.data.materials.new('M_Plants'); pm.use_nodes = True; nt = pm.node_tree; nt.nodes.clear(); o_ = nt.nodes.new('ShaderNodeOutputMaterial'); t_ = nt.nodes.new('ShaderNodeTexImage'); t_.image = PIMG; e_ = nt.nodes.new('ShaderNodeEmission'); x_ = nt.nodes.new('ShaderNodeMixShader'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
nt.links.new(t_.outputs[0], e_.inputs[0]); nt.links.new(t_.outputs[1], x_.inputs[0]); nt.links.new(tr.outputs[0], x_.inputs[1]); nt.links.new(e_.outputs[0], x_.inputs[2]); nt.links.new(x_.outputs[0], o_.inputs[0]); M['plants'] = pm
bm = bmesh.new(); uvl = bm.loops.layers.uv.verify(); rp = random.Random(3)
def plant(k, x, y, z, s, flip=False, cross=False):
    X, Y, W_, H_ = ATLAS[k]; w, h = SIZE[k][0] * s, SIZE[k][1] * s; u0, u1, v0, v1 = X / 2048, (X + W_) / 2048, 1 - (Y + H_) / 1024, 1 - Y / 1024
    if flip: u0, u1 = u1, u0
    a0 = math.atan2(-(x - 0), (y + 3))                                # looks at the camera's place, or outwards from the middle for those behind it
    for a in ((a0, a0 + math.pi / 2) if cross else (a0,)):
        d = Vector((math.cos(a), math.sin(a), 0)) * w / 2; c = Vector((x, y, z)); vs = [bm.verts.new(p) for p in (c - d, c + d, c + d + Vector((0, 0, h)), c - d + Vector((0, 0, h)))]; f = bm.faces.new(vs)
        for l, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))): l[uvl].uv = uv
for a in ((-7.1, 18, 0.2, 1.45), (-4.75, 21, 0.2, 1.25), (-3.75, 19, 0.2, 1.42), (3.2, 31, 0, 1.15), (4.6, 34, 0, 1.25), (9.9, 27, 0, 1.4), (12.5, 22, 0, 1.2), (14.6, 20, 0, 1.45), (-11.8, 17, 0, 1.5), (-14, 14, 0, 1.3), (17, 14, 0, 1.4), (19, 4, 0, 1.4), (17.5, -1, 0, 1.25), (18.5, -9, 0, 1.45), (-16, 5, 0, 1.4), (-15.5, -3, 0, 1.3), (-17, -6, 0, 1.5), (-15, -13, 0, 1.35), (-5.5, -20, 0, 1.4), (-2.8, -22, 0, 1.25), (4.5, -21, 0, 1.45), (12.5, -17, 0, 1.3), (-9.5, -18, 0, 1.3)): plant('cypA' if rp.random() < 0.5 else 'cypB', *a, rp.random() < 0.5)
for a in ((-2.7, 21.5, 0.6, 1.0), (13.2, 12.5, 0, 1.15), (-13.5, 8.5, 0, 1.2), (15, -5.5, 0, 1.2), (-14, -9, 0, 1.2), (9, -17, 0, 1.1), (7.5, 24, 0.3, 0.9)): plant('olive', *a, rp.random() < 0.5)
for k, a in (('bougA', (-4.2, 6.6, TER + 0.50, 1.0)), ('bougB', (-6.2, 7.0, TER + 0.45, 0.8)), ('bougB', (8.9, 6.4, TER + 0.50, 1.05)), ('bougA', (11.6, 6.3, 0.2, 1.0)), ('bougA', (11.7, 1.0, -0.1, 0.85)), ('bougB', (11.8, -4.8, -0.1, 0.9)), ('bougA', (11.7, -9.5, -0.1, 0.8)), ('bougB', (-11.6, 1.2, 0, 1.0)), ('bougA', (-11.6, -7.5, 0, 0.95)), ('bougA', (-7.7, -13, 0, 0.95)), ('bougB', (5.4, -13.1, 0, 0.9))): plant(k, *a, rp.random() < 0.5)
me = bpy.data.meshes.new('Plants'); bm.to_mesh(me); bm.free(); me.uv_layers[0].name = 'UVMap'; me.materials.append(pm); PL = bpy.data.objects.new('LM_plants', me); scene.collection.objects.link(PL)
for a_ in ('visible_diffuse', 'visible_shadow'): setattr(PL, a_, False)

# ---------------------------------------------------------------- light: the painted sky all round, and the low sun from the right
log('lights')
SKY = bpy.data.images.load(os.path.join(FIT, 'sky_round.png')); sw, sh = SKY.size; a = np.empty(sw * sh * 4, np.float32); SKY.pixels.foreach_get(a); a = a.reshape(sh, sw, 4)[..., :3]         # rows from below: -6..54 degrees
EW, EH = 1024, 512; el = (np.arange(EH) + 0.5) / EH * 180 - 90; az = ((np.arange(EW) + 0.5) / EW - 0.5) * 360; q = ((az + 45) / 90) % 1
row = np.clip((el + 6) / 60 * sh, 0, sh - 1).astype(int); col = np.clip(q * sw, 0, sw - 1).astype(int); env = a[row][:, col]; env = np.where(env <= 0.04045, env / 12.92, ((env + 0.055) / 1.055) ** 2.4); env[el < -6] = (0.16, 0.115, 0.085)
E_ = bpy.data.images.new('Env', EW, EH, float_buffer=True); E_.colorspace_settings.name = 'Linear Rec.709'; rgba = np.ones((EH, EW, 4), np.float32); rgba[..., :3] = env; E_.pixels.foreach_set(rgba.ravel()); E_.pack()
w = bpy.data.worlds.new('W'); scene.world = w; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear(); o_ = nt.nodes.new('ShaderNodeOutputWorld'); b_ = nt.nodes.new('ShaderNodeBackground'); t_ = nt.nodes.new('ShaderNodeTexEnvironment'); t_.image = E_; nt.links.new(t_.outputs[0], b_.inputs[0]); nt.links.new(b_.outputs[0], o_.inputs[0])
SUN = Vector((0.88, -0.38, 0.35)).normalized()
def light(name, kind, loc, energy, color, size=0.2):
    ld = bpy.data.lights.new(name, kind); ld.energy = energy; ld.color = color
    if kind == 'POINT': ld.shadow_soft_size = size
    ob = bpy.data.objects.new(name, ld); ob.location = loc; scene.collection.objects.link(ob); return ob
s_ = light('Sun', 'SUN', (0, 0, 20), 12.5, (1.0, 0.63, 0.35)); s_.rotation_euler = (-SUN).to_track_quat('-Z', 'Y').to_euler(); s_.data.angle = math.radians(1.0)
for (x, y, z, k) in FIRES: light('Fire', 'POINT', (x, y - 0.15, z + 0.42 * k), 62 * k * k, (1.0, 0.42, 0.12), 0.25 * k)
cam_d = bpy.data.cameras.new('GameCam'); cam_d.sensor_fit = 'VERTICAL'; cam_d.clip_end = 900; cam = bpy.data.objects.new('GameCam', cam_d); scene.collection.objects.link(cam); scene.camera = cam
def aim(pos, tgt, ang=0.72): cam.location = pos; cam.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); cam_d.angle_y = ang
scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.use_denoising = True; scene.cycles.max_bounces = 5; scene.cycles.transparent_max_bounces = 12; scene.cycles.sample_clamp_indirect = 4
log('heavy', sorted(((sum(len(p.vertices) - 2 for p in o.data.polygons), o.name) for o in GROUPS['arch'] + GROUPS['land']), reverse=True)[:14]); log('triangles', {g: sum(len(p.vertices) - 2 for o in obs for p in o.data.polygons) for g, obs in GROUPS.items()})

if MODE == 'preview':
    for o in GROUPS['statue']: o.hide_render = True                  # the fine ones are shown
    scene.cycles.samples = SAMPLES; scene.render.resolution_x, scene.render.resolution_y = 1280, 720; scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Punchy'; scene.view_settings.exposure = 0.45; scene.render.use_persistent_data = True
    for (nm, p_, t_, a_) in (('game', (0, -7.0, 1.72), (0, 0, 1.12), 0.72), ('high', (0, -13, 9), (0, 5, 1), 0.9), ('left', (3, -3, 1.6), (-6, 2, 1.8), 0.9), ('right', (-3, -3, 1.6), (7, 1, 1.6), 0.9), ('back', (0.5, 3.6, 1.5), (0, -4, 1.6), 0.9)):
        if ONLY and nm not in ONLY: continue
        aim(p_, t_, a_); scene.render.filepath = os.path.join(OUT, f'preview_{nm}.png'); bpy.ops.render.render(write_still=True); log(nm)
    sys.exit(0)

# ---------------------------------------------------------------- bake: lm = light only, laid over the tiled stone; full = the finished picture
LM_SCALE = 4.0
KIND = {'floor': 'lm', 'arch': 'lm', 'land': 'lm', 'props': 'full', 'statue': 'full'}
SIZES = {'floor': 4096, 'arch': 4096, 'land': 2048, 'props': 1024, 'statue': 4096}; KEEP = {'floor': 2048, 'arch': 2048, 'land': 1024, 'props': 1024, 'statue': 2048}
aim((0, -7.0, 1.72), (0, 0, 1.12)); scene.cycles.samples = SAMPLES; scene.cycles.use_denoising = False; scene.render.bake.target = 'IMAGE_TEXTURES'
try: scene.render.bake.view_from = 'ACTIVE_CAMERA'
except Exception as e: log('view_from', e)
bpy.data.objects.remove(PL) if MODE == 'bake' and ONLY and 'glb' not in ONLY else None
def select(objs, active):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = active
# faces that no camera of a fight can see (undersides, stone against stone) leave: they would take half of the picture
def cull(groups):
    from mathutils.bvhtree import BVHTree
    vs, fs, n = [], [], 0
    for g, obs in GROUPS.items():
        if g == 'land': continue
        for o in obs:
            c = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', c); vs += c.reshape(-1, 3).tolist(); fs += [[i + n for i in p.vertices] for p in o.data.polygons]; n += len(o.data.vertices)
    tree = BVHTree.FromPolygons(vs, fs); r = random.Random(1)
    eyes = [Vector((x, y, z)) for x in (-6.2, -3, 0, 3, 6.2) for y in (-9.0, -6.5, -3.5, -0.5, 2.2) for z in (0.25, 1.7, 3.6)] + [Vector((x, y, 7)) for x in (-4, 4) for y in (-9, 0)]; gone = kept = 0
    for g in groups:
        for o in GROUPS[g]:
            bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); bad = []; both = o.name.startswith('Banner') and not o.name.endswith('pole'); hint = eyes[0]
            for f in bm.faces:
                c = f.calc_center_median(); v = [q.co for q in f.verts]; k = min(60, int(f.calc_area() * 12)); pts = [c] + [c.lerp(q, 0.92) for q in v] + [c.lerp(q, 0.5) for q in v]
                for _ in range(k): i = r.randrange(len(v)); a, b = r.random(), r.random(); a, b = (1 - a, 1 - b) if a + b > 1 else (a, b); pts.append(c + (v[i] - c) * a + (v[(i + 1) % len(v)] - c) * b)
                seen = False
                for e in [hint] + eyes:
                    if not both and (e - c).dot(f.normal) <= 0: continue
                    for q in pts:
                        d = q - e; L = d.length; h = tree.ray_cast(e, d / L, L - 0.012)
                        if h[0] is None: seen = True; break
                    if seen: hint = e; break
                if not seen: bad.append(f)
            gone += len(bad); kept += len(bm.faces) - len(bad); bmesh.ops.delete(bm, geom=bad, context='FACES'); bm.to_mesh(o.data); bm.free()
    log('hidden faces', gone, 'left', kept)
cull(('arch', 'props', 'land'))
for g in list(GROUPS): GROUPS[g] = [o for o in GROUPS[g] if len(o.data.polygons)]
joined = {}
# how much of its picture a thing gets: more for what stands near the fight
WEIGHT = {'Bed': 0.05, 'Upper': 0.35, 'GateS': 0.7, 'Battlements': 0.6, 'ColS': 0.75, 'ColB': 0.75, 'ColU': 0.8, 'GateL': 0.8, 'GateR': 0.9, 'Banner': 1.3, 'Ped1': 1.7, 'Col4': 1.7, 'Col5': 1.7, 'LowWall': 1.6, 'Kerb': 1.4, 'Loose': 1.6, 'Stairs': 1.2, 'Runner': 1.2, 'Bull2': 0.75, 'Bull3': 0.75, 'Ped2_': 0.8, 'Ped3_': 0.8, 'Bowl': 1.2, 'BowlU': 0.7}
WEIGHT['Land'] = 0.10
weight = lambda n: next((v for k, v in sorted(WEIGHT.items(), key=lambda i: -len(i[0])) if n.startswith(k)), 1.0)
for g, objs in GROUPS.items():
    if g == 'floor':
        for o in objs:
            if 'Col' not in o.data.color_attributes: a_ = o.data.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER'); a_.data.foreach_set('color', [1.0] * (len(o.data.loops) * 4))
    for o in objs: a_ = o.data.attributes.new('W', 'FLOAT', 'FACE'); a_.data.foreach_set('value', [-1.0 if o.name == 'Medallion' else weight(o.name)] * len(o.data.polygons))
    select(objs, objs[0]); bpy.ops.object.join(); ob = bpy.context.view_layer.objects.active; ob.name = 'LM_' + g; ob.data.name = 'LM_' + g; me = ob.data
    lm = me.uv_layers.new(name='LM'); me.uv_layers.active = lm; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(72 if g == 'statue' else 66), island_margin=0.0012 if g in ('statue', 'arch') else 0.002, area_weight=0.0, correct_aspect=True, scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT'); lm = me.uv_layers['LM']
    W_ = np.empty(len(me.polygons), np.float32); me.attributes['W'].data.foreach_get('value', W_); cnt = np.empty(len(me.polygons), int); me.polygons.foreach_get('loop_total', cnt); W_ = np.repeat(W_, cnt)
    if g != 'floor':
        uv = np.empty(len(me.loops) * 2, np.float32); lm.data.foreach_get('uv', uv); uv = (uv.reshape(-1, 2) * W_[:, None]).astype(np.float32); lm.data.foreach_set('uv', uv.ravel()); me.uv_layers.active = lm
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='AXIS_ALIGNED', scale=True, margin_method='FRACTION', margin=0.0012 if g != 'props' else 0.003, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT'); lm = me.uv_layers['LM']
    if g == 'floor':                                       # seen from above: one piece, nothing lost between the islands
        co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
        if g == 'floor':
            lo_, hi_ = co[:, :2].min(0) - 0.05, co[:, :2].max(0) + 0.05; vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); uv = (co[vi, :2] - lo_) / (hi_ - lo_) * (1, 0.8); d_ = W_ < 0; uv[d_] = (co[vi[d_], :2] - (0, CY)) / 21 + (0.1, 0.905); lm.data.foreach_set('uv', uv.astype(np.float32).ravel())
    joined[g] = ob; log('joined', g, sum(len(p.vertices) - 2 for p in me.polygons))
def srgb(v): return np.where(v <= 0.0031308, v * 12.92, 1.055 * np.power(np.maximum(v, 0), 1 / 2.4) - 0.055)
def save(px, size, path, q=91):
    out = bpy.data.images.new('o', size, size, alpha=False); out.colorspace_settings.name = 'Non-Color'; a = np.ones((size * size, 4), np.float32); a[:, :3] = px.reshape(-1, 3); out.pixels.foreach_set(a.ravel()); out.filepath_raw = path; out.file_format = 'JPEG'; out.save(filepath=path, quality=q)
def bake(g):
    ob, size = joined[g], SIZES[g]; img = bpy.data.images.new('LMI', size, size, alpha=False, float_buffer=True)
    for m in {s.material for s in ob.material_slots if s.material}:
        nt = m.node_tree; n = nt.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE'; n.image = img
        for k in nt.nodes: k.select = False
        n.select = True; nt.nodes.active = n
    t = time.time(); bk = scene.render.bake; bk.margin = 10; bk.use_clear = True
    if g == 'statue':
        for a_ in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_shadow'): setattr(ob, a_, False)
        m = bpy.data.materials.new('T'); m.use_nodes = True; n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n; ob.data.materials.clear(); ob.data.materials.append(m)
        for h in HIGH: h.hide_render = False
        select(HIGH + [ob], ob); bpy.ops.object.bake(type='COMBINED', use_selected_to_active=True, cage_extrusion=0.03, max_ray_distance=0.07, margin=10, use_clear=True)
    elif KIND[g] == 'lm': select([ob], ob); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=10, use_clear=True)
    else: select([ob], ob); bpy.ops.object.bake(type='COMBINED', margin=10, use_clear=True)
    px = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(size, size, 4)[..., :3]
    if KIND[g] == 'lm':                                              # the age of the stone, laid over the light
        for m in {s.material for s in ob.material_slots if s.material}:
            nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Emission Strength'].default_value = 1; b.inputs['Emission Color'].default_value = (1, 1, 1, 1); b.inputs['Base Color'].default_value = (0, 0, 0, 1); [nt.links.remove(l) for l in list(b.inputs['Base Color'].links)]
            if 'STAIN' in nt.nodes: nt.links.new(nt.nodes['STAIN'].outputs[0], b.inputs['Emission Color'])
        n_ = scene.cycles.samples; scene.cycles.samples = 12; bpy.ops.object.bake(type='EMIT', margin=10, use_clear=True); scene.cycles.samples = n_; q = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(q); px = px * q.reshape(size, size, 4)[..., :3]
    k = size // KEEP[g]; s = KEEP[g]
    if k > 1: px = px.reshape(s, k, s, k, 3).mean((1, 3))
    save(srgb(np.clip(px / LM_SCALE, 0, 1)), s, os.path.join(OUT, f'lm_{g}.jpg')); log('baked', g, '%.0fs' % (time.time() - t), 'mean', px.mean().round(3), 'max', px.max().round(2))
# the others see the light copies with a plain stone, the picture is taken from the fine ones
joined['statue'].hide_render = True
todo = [g for g in joined if not ONLY or g in ONLY]
for g in [g for g in todo if KIND[g] == 'full']:
    if g == 'statue': joined[g].hide_render = False
    bake(g)
if any(KIND[g] == 'lm' for g in todo):
    joined['statue'].hide_render = True
    for m in bpy.data.materials:
        if m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type == 'BSDF_PRINCIPLED': n.inputs['Metallic'].default_value = 0.0
    for g in [g for g in sorted(todo) if KIND[g] == 'lm']: bake(g)
if ONLY and 'glb' not in ONLY: sys.exit(0)

# ---------------------------------------------------------------- the model and the small files
log('export')
import shutil
for g, ob in joined.items():
    if KIND[g] == 'full': ob.data.materials.clear(); ob.data.materials.append(bpy.data.materials.new('BAKED_' + g)); ob.data.polygons.foreach_set('material_index', [0] * len(ob.data.polygons))
used = {s.material for ob in joined.values() for s in ob.material_slots if s.material} | {pm}
info = {k: v for k, v in MATINFO.items() if any(m.name == k for m in used)}
for m in used:
    m.use_nodes = True; m.node_tree.nodes.clear(); o = m.node_tree.nodes.new('ShaderNodeOutputMaterial'); b = m.node_tree.nodes.new('ShaderNodeBsdfPrincipled'); m.node_tree.links.new(b.outputs[0], o.inputs[0])
objs = list(joined.values()) + [PL]; select(objs, objs[0])
for o in objs: o.hide_render = False
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'arena.glb'), use_selection=True, export_format='GLB', export_image_format='NONE', export_materials='EXPORT', export_texcoords=True, export_normals=False, export_tangents=False, export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
for i in info.values():
    if i.get('tex'):
        shutil.copy(os.path.join(TEX, f"{i['tex']}_Diffuse.jpg"), os.path.join(OUT, 'tex'))
        if i['wet']: n = bpy.data.images.load(os.path.join(TEX, f"{i['tex']}_nor_gl.jpg")); n.colorspace_settings.name = 'Non-Color'; n.scale(1024, 1024); n.file_format = 'JPEG'; n.save(filepath=os.path.join(OUT, 'tex', f"{i['tex']}_nor_gl.jpg"), quality=90)
PIMG.file_format = 'WEBP'; PIMG.save(filepath=os.path.join(OUT, 'plants.webp'), quality=88); SKY.file_format = 'JPEG'; SKY.save(filepath=os.path.join(OUT, 'sky.jpg'), quality=92)
json.dump({'lmScale': LM_SCALE, 'kind': {**KIND, 'plants': 'cards'}, 'cards': 0.76, 'sky': {'low': -6, 'high': 54, 'span': 90, 'glow': [100, 0.55], 'radius': 82, 'gain': 1.0}, 'fires': [{'x': round(x, 3), 'y': round(z, 3), 'z': round(y, 3), 'k': round(k, 3)} for (x, y, z, k) in FIRES], 'materials': info, 'sun': [SUN.x, SUN.z, SUN.y]}, open(os.path.join(OUT, 'arena.json'), 'w'), indent=1)
log('done')
