# Alamut arena, after the owner's picture art/alamut/concept.webp: a paved terrace high over a valley at sunset, a stair up to the gate of the castle on its
# crags, towers with tiled roofs, a red canvas on timber, banners with the white eagle, fire bowls, a table with a lantern and scrolls, snowy mountains.
#
#   blender -b --factory-startup -P scripts/blender/build_alamut.py -- <art_dir> <out_dir> [preview|lay] [samples] [shots]
#
# art_dir: art/alamut (textures, plants and sky, made by the scripts in it; order in docs/art.md). preview renders what the game will show;
# lay joins everything and lays out the pictures of the light (fit/ready.blend), which bake_alamut.py then bakes, several groups at once.
#
# Blender axes: X = fight axis, Y = depth (away from the camera), Z = up. Fighters stand on y = 0, the game camera is near (0, -7, 1.72).

import bpy, bmesh, math, os, sys, random, json, time, hashlib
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
def rockface(name):
    """the crags: warm grey stone in tilted beds, dark in the clefts, dry grass where earth can lie (baked whole, so nodes are free)"""
    m = bpy.data.materials.new(name); m.use_nodes = True; MATINFO[name] = {'color': (0.4, 0.32, 0.26)}
    nt = m.node_tree; N, L = nt.nodes, nt.links; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = 0.88; b.inputs['Specular IOR Level'].default_value = 0.2; g = N.new('ShaderNodeNewGeometry')
    def noise(scale, stretch=(1, 1, 1), detail=6, rot=(0, 0, 0)):
        mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; mp.inputs['Rotation'].default_value = rot; L.new(g.outputs['Position'], mp.inputs[0]); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; L.new(mp.outputs[0], n.inputs['Vector']); return n.outputs[0]
    def ramp(x, lo, hi, a=0.0, c=1.0): r = N.new('ShaderNodeMapRange'); [setattr(r.inputs[i], 'default_value', v) for i, v in ((1, lo), (2, hi), (3, a), (4, c))]; L.new(x, r.inputs[0]); return r.outputs[0]
    def mix(f, a, c, mode='MIX'):
        x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = mode
        for s, v in (('Factor', f), ('A', a), ('B', c)):
            if isinstance(v, (tuple, float, int)): x.inputs[s].default_value = (*v, 1) if isinstance(v, tuple) else v
            else: L.new(v, x.inputs[s])
        return x.outputs['Result']
    def mul(a, c): x = N.new('ShaderNodeMath'); x.operation = 'MULTIPLY'; L.new(a, x.inputs[0]); L.new(c, x.inputs[1]); return x.outputs[0]
    c = mix(ramp(noise(0.35), 0.35, 0.65), (0.235, 0.168, 0.128), (0.30, 0.236, 0.192)); c = mix(ramp(noise(1.1, (1, 1, 2.6), 7, (0.2, 0.15, 0)), 0.42, 0.62, 0, 0.6), c, (0.160, 0.115, 0.092)); c = mix(ramp(noise(2.4), 0.55, 0.72, 0, 0.55), c, (0.37, 0.305, 0.255))
    c = mix(1.0, c, mix(ramp(noise(3.0, (1, 1, 0.14)), 0.36, 0.62), (0.68, 0.66, 0.66), (1.05, 1.03, 1.0)), 'MULTIPLY')
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 0.7; ao.samples = 6; c = mix(1.0, c, mix(ramp(ao.outputs['AO'], 0.25, 0.95), (0.26, 0.21, 0.20), (1.06, 1.04, 1.0)), 'MULTIPLY')
    sp = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Normal'], sp.inputs[0]); grass = mul(ramp(sp.outputs[2], 0.62, 0.86), ramp(noise(0.8, detail=8), 0.47, 0.60)); c = mix(grass, c, mix(ramp(noise(9.0), 0.35, 0.65), (0.10, 0.095, 0.035), (0.21, 0.175, 0.075))); L.new(c, b.inputs['Base Color'])
    h = N.new('ShaderNodeMath'); h.operation = 'ADD'; L.new(noise(2.2, (1, 1, 0.5), 10, (0.2, 0.1, 0)), h.inputs[0]); q = N.new('ShaderNodeTexVoronoi'); q.feature = 'DISTANCE_TO_EDGE'; q.inputs['Scale'].default_value = 0.6; wp = N.new('ShaderNodeVectorMath'); wp.operation = 'ADD'; w2 = N.new('ShaderNodeTexNoise'); w2.inputs['Scale'].default_value = 1.6; w2.inputs['Detail'].default_value = 5; L.new(g.outputs['Position'], w2.inputs['Vector']); L.new(g.outputs['Position'], wp.inputs[0]); L.new(w2.outputs['Color'], wp.inputs[1]); L.new(wp.outputs[0], q.inputs['Vector']); L.new(ramp(q.outputs[0], 0, 0.05, -0.16, 0), h.inputs[1])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.8; bp.inputs['Distance'].default_value = 0.22; L.new(h.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); return m
M = {
    'slab': stone('M_Slab', 'slab', 4.0, (0.60, 0.555, 0.555), wet=True, rough=0.5),
    'sigil': stone('M_Sigil', 'sigil', 1.0, (0.74, 0.69, 0.66), wet=True, rough=0.5),
    'dirt': flat('M_Dirt', (0.05, 0.04, 0.034), 0.95),
    'stone': stone('M_Stone', 'stone', 2.0, (0.68, 0.61, 0.56)),
    'trim': stone('M_Trim', 'stone', 1.6, (0.76, 0.69, 0.63)),
    'wall': stone('M_Wall', 'wall', 3.0, (0.78, 0.70, 0.635), bump=1.0),
    'step': stone('M_Step', 'stone', 2.4, (0.66, 0.60, 0.56)),
    'tiles': stone('M_Tiles', 'tiles', 2.2, (0.95, 0.90, 0.86), bump=1.0),
    'timber': stone('M_Timber', 'planks', 1.6, (0.80, 0.74, 0.70), bump=1.0),
    'door': stone('M_Door', 'door', 1.5, (0.95, 0.9, 0.85), bump=1.0),
    'cloth': stone('M_Cloth', 'cloth', 2.0, (0.62, 0.52, 0.52), bump=0, rough=0.95, clean=True),
    'banner': stone('M_Banner', 'banner', 1.0, (0.62, 0.55, 0.55), bump=0, rough=0.9, clean=True),
    'rope': flat('M_Rope', (0.26, 0.18, 0.10), 0.95),
    'void': flat('M_Void', (0.018, 0.013, 0.012), 0.95),
    'iron': flat('M_Iron', (0.050, 0.042, 0.038), 0.45, 0.8),
    'brass': flat('M_Brass', (0.30, 0.17, 0.07), 0.35, 1.0),
    'paper': flat('M_Paper', (0.52, 0.40, 0.25), 0.9),
    'glass': flat('M_Glass', (0.9, 0.5, 0.2), 0.4, 0, emit=(1.0, 0.46, 0.12), strength=3.2),
    'coal': flat('M_Coal', (0.05, 0.03, 0.02), 0.9, 0, emit=(1.0, 0.25, 0.03), strength=5),
    'rock': rockface('M_Rock'),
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
            l[uvl].uv = ((co.y if n.x > 0 else -co.y), co.z) if ax == 0 else ((co.x if n.y < 0 else -co.x), co.z) if ax == 1 else (co.x, co.y)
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

# ---- the fine sculptures and their light copies
def decimate(ob, tris):
    if MODE == 'preview': return
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons); bpy.context.view_layer.objects.active = ob
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / n); bpy.ops.object.modifier_apply(modifier='d')
def twin(hi, tris):
    """a light copy for the game; the fine one keeps the stone and gives the picture"""
    me = hi.data; co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); key = os.path.join(FIT, 'light', f'{hi.name}_{tris}_{len(co)}_{int(abs(np.float64(co) @ np.arange(1, len(co) + 1) % 977) * 1000)}.npz')      # reducing takes a minute: kept until the shape or place changes
    if MODE != 'preview' and os.path.exists(key):
        z = np.load(key); me2 = bpy.data.meshes.new('t'); me2.from_pydata(z['v'].tolist(), [], z['f'].tolist()); me2.polygons.foreach_set('use_smooth', [True] * len(me2.polygons)); me2.materials.append(M['rock']); lo = bpy.data.objects.new(hi.name + '_lo', me2); scene.collection.objects.link(lo)
    else:
        lo = hi.copy(); lo.data = me.copy(); lo.name = hi.name + '_lo'; scene.collection.objects.link(lo); decimate(lo, tris)
        if MODE != 'preview':
            bm = bmesh.new(); bm.from_mesh(lo.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(lo.data); bm.free(); os.makedirs(os.path.dirname(key), exist_ok=True); v = np.empty(len(lo.data.vertices) * 3, np.float32); lo.data.vertices.foreach_get('co', v); f = np.empty(len(lo.data.loops), np.int32); lo.data.loops.foreach_get('vertex_index', f); np.savez(key, v=v.reshape(-1, 3), f=f.reshape(-1, 3))
    if not lo.data.uv_layers: lo.data.uv_layers.new(name='UVMap')
    GROUPS.setdefault('rock', []).append(lo); HIGH.append(hi)
T = Matrix.Translation
R = lambda a: Matrix.Rotation(math.radians(a), 4, 'Z')
FIRES, LAMPS = [], []

# ---- timber: every beam has its grain along it; rope where two of them meet
def beam(bm, a, b, r, k=7, mat=0, wob=0.012):
    a, b = Vector(a), Vector(b); d = (b - a); L = d.length; d /= L; s = d.cross(Vector((0.31, 0.2, 0.93)) if abs(d.z) < 0.9 else Vector((1, 0.2, 0))).normalized(); t = d.cross(s); uvl = bm.loops.layers.uv.verify(); n = max(1, int(L / 0.7)); rr = random.Random(int((a.x * 31 + b.y * 17 + a.z * 7 + L * 101) * 100)); ph = rr.random() * 6; v0 = rr.random() * 3; rings = []
    for i in range(n + 1):
        c = a + d * (L * i / n) + (s * (rr.random() - 0.5) + t * (rr.random() - 0.5)) * wob * 2 * (0 < i < n); q = r * (1 + 0.10 * (rr.random() - 0.5)) * (0.93 if i in (0, n) else 1); rings.append([bm.verts.new(c + (s * math.cos(ph + math.tau * j / k) + t * math.sin(ph + math.tau * j / k)) * q * (1 + 0.05 * math.sin(j * 2.1 + ph))) for j in range(k)])
    for i in range(n):
        for j in range(k):
            f = bm.faces.new((rings[i][j], rings[i][(j + 1) % k], rings[i + 1][(j + 1) % k], rings[i + 1][j])); f.material_index = mat; f.smooth = k > 6
            for l, uv in zip(f.loops, ((L * i / n, j), (L * i / n, j + 1), (L * (i + 1) / n, j + 1), (L * (i + 1) / n, j))): l[uvl].uv = (uv[0], v0 + uv[1] * math.tau * r / k)
    for ring, up in ((rings[0], False), (rings[-1], True)):
        f = bm.faces.new(ring if up else ring[::-1]); f.material_index = mat
        for l in f.loops: l[uvl].uv = ((l.vert.co - a).dot(s) * 0.4, (l.vert.co - a).dot(t))
def lash(bm, c, axis, r, turns=4):
    axis = Vector(axis).normalized()
    for i in range(turns): p = Vector(c) + axis * (i - (turns - 1) / 2) * 0.034; beam(bm, p - axis * 0.016, p + axis * 0.016, r * (1.10 + 0.04 * (i % 2)), 9, 1, 0)
def timber(name, build, mw=I4):
    bm = bmesh.new(); build(bm); return mesh_obj(name, bm, ['timber', 'rope'], 'arch', uv=False, mw=mw)
def rail(bm, a, b, h=1.0, z=0.0, step=1.5, cross=False, low=True):
    a, b = Vector((*a, z)), Vector((*b, z)); L = (b - a).length; n = max(1, round(L / step)); u = (b - a) / L; up = Vector((0, 0, 1))
    for i in range(n + 1): p = a + u * (L * i / n); beam(bm, p - up * 0.2, p + up * (h + 0.10 + 0.04 * (i % 2)), 0.062); lash(bm, p + up * (h - 0.06), up, 0.062, 3)
    for hh, r in ((h - 0.06, 0.050),) + (((h * 0.60, 0.040),) if low else ()): beam(bm, a - u * 0.15 + up * hh, b + u * 0.15 + up * hh, r)
    if cross:
        for i in range(n): p, q = a + u * (L * i / n), a + u * (L * (i + 1) / n); beam(bm, p + up * 0.10, q + up * (h - 0.12), 0.030, 5); beam(bm, q + up * 0.10, p + up * (h - 0.12), 0.030, 5)
def banner(name, x, y, z0, h, face=0.0, w=0.86, sway=0.0, pole=True):
    """cross bar with rings and the cloth, 2.7 times as long as wide, its point and fringe cut out; on a timber pole or hung on a wall"""
    mw = T((x, y, z0)) @ Matrix.Rotation(face, 4, 'Z'); L = w * 2.7
    def frame(bm):
        if pole: beam(bm, (0, 0.12, -0.1), (0, 0.12, h + 0.34), 0.055, 8); lash(bm, (0, 0.12, h + 0.02), (0, 0, 1), 0.055, 5)
        beam(bm, (-w * 0.66, 0.03, h), (w * 0.66, 0.03, h + 0.02), 0.034, 7)
        for k in range(5): xx = (k / 4 - 0.5) * w * 0.9; lash(bm, (xx, 0.03, h), (1, 0, 0), 0.034, 2)
    timber(name + '_pole', frame, mw)
    bm = bmesh.new(); uvl = bm.loops.layers.uv.verify(); nx, ny = 16, 26; P = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            u = i / nx; end = 1.98 + 0.42 * (1 - abs(u - 0.5) * 2) + 0.27 + 0.02 * math.sin(i * 2.3); t = j / ny * end / 2.7
            yy = (-0.040 * math.sin(u * math.tau * 2.2 + 0.6 + t * 1.2) - 0.03 * math.sin(u * math.tau * 1.4 + 2)) * (0.35 + 0.65 * t) - 0.10 * sway * t * t
            row.append((bm.verts.new(((u - 0.5) * w * (1 - 0.05 * math.sin(t * math.pi)), yy, h - 0.05 - t * L)), (u, 1 - t)))
        P.append(row)
    for j in range(ny):
        for i in range(nx):
            q = (P[j][i], P[j + 1][i], P[j + 1][i + 1], P[j][i + 1]); f = bm.faces.new([a for a, _ in q]); f.smooth = True
            for l, (_, uv) in zip(f.loops, q): l[uvl].uv = uv
    mesh_obj(name, bm, ['banner'], 'arch', uv=False, mw=mw)
def bowl(name, x, y, z0, s):
    """an iron bowl with a riveted rim on a drum of stone and iron hoops"""
    bm = bmesh.new(); c = (x, y, z0); lathe(bm, c, [(0.40 * s, 0), (0.41 * s, 0.05 * s), (0.36 * s, 0.09 * s), (0.30 * s, 0.30 * s), (0.29 * s, 0.46 * s), (0.35 * s, 0.62 * s), (0.36 * s, 0.68 * s)], 10, 0, smooth=False); mesh_obj(name + '_drum', bm, ['trim'], 'arch')
    bm = bmesh.new()
    for z, r in ((0.12, 0.365), (0.56, 0.345)): lathe(bm, c, [(r * s, z * s), ((r + 0.022) * s, (z + 0.005) * s), ((r + 0.022) * s, (z + 0.06) * s), (r * s, (z + 0.065) * s)], 20, 0)
    lathe(bm, c, [(0.20 * s, 0.67 * s), (0.36 * s, 0.70 * s), (0.50 * s, 0.79 * s), (0.565 * s, 0.90 * s), (0.60 * s, 0.905 * s), (0.60 * s, 0.965 * s), (0.545 * s, 0.97 * s), (0.50 * s, 0.90 * s), (0.28 * s, 0.86 * s)], 36, 0)
    for k in range(18): a = math.tau * k / 18; box(bm, (x + math.cos(a) * 0.605 * s, y + math.sin(a) * 0.605 * s, z0 + 0.935 * s), (0.035 * s, 0.035 * s, 0.035 * s), 0)
    r = random.Random(4)
    for k in range(26): a = r.random() * math.tau; q = 0.46 * math.sqrt(r.random()); box(bm, (x + math.cos(a) * q * s, y + math.sin(a) * q * s, z0 + (0.90 + 0.05 * r.random()) * s), (0.13 * s, 0.09 * s, 0.07 * s), 1, 0.01, 1)
    mesh_obj(name, bm, ['iron', 'coal'], 'props'); FIRES.append((x, y, z0 + 0.95 * s, 1.15 * s))

# ---- masonry
def pillar(bm, x, y, s=0.84, h=1.08, a=0.0, seed=0.0, z0=0.0):
    g = bmesh.new(); z = 0; k = 0
    while z < h - 0.22:
        bh = min((0.30, 0.25, 0.33)[k % 3], h - 0.18 - z); cut = (0.36, 0.60, 0.46)[(k + int(seed * 7)) % 3]
        for x0, x1 in ((-0.5, cut - 0.5), (cut - 0.5, 0.5)): hewn(g, ((x0 + x1) / 2 * s, 0, z + bh / 2), ((x1 - x0) * s - 0.012, s * (0.98 if k % 2 else 1.0), bh - 0.012), 0, 0.17, 0.05, seed=seed * 5 + k + x0)
        z += bh; k += 1
    hewn(g, (0, 0, h - 0.08), (s + 0.12, s + 0.12, 0.17), 1, 0.17, 0.05, seed=seed * 3 + 9); g.transform(T((x, y, z0)) @ R(a)); me = bpy.data.meshes.new('t'); g.to_mesh(me); g.free(); bm.from_mesh(me)
def along(a, b, z=0.0): a, b = Vector((*a, z)), Vector((*b, z)); d = b - a; return T(a) @ Matrix.Rotation(math.atan2(d.y, d.x), 4, 'Z'), d.length
def lowwall(name, a, b, courses=((0.26, 0.42), (0.22, 0.38)), near=True, seed=1):
    """two rows of rough blocks along the edge of the terrace"""
    mw, L = along(a, b); bm = bmesh.new(); r = random.Random(seed); z = 0.0
    for i, (h, t) in enumerate(courses):
        x = -r.random() * 0.4
        while x < L: w = r.uniform(0.42, 0.95); x0, x1 = max(0, x), min(L, x + w); x += w; (hewn if near else box)(bm, ((x0 + x1) / 2, r.uniform(-0.02, 0.02), z + h / 2), (max(0.1, x1 - x0) - 0.014, t, h - 0.012 + r.uniform(-0.02, 0.02)), i % 2, *((0.17, 0.05, seed + x) if near else (0.02, 1)))
        z += h
    mesh_obj(name, bm, ['stone', 'trim'], 'arch', mw=mw)
def highwall(name, a, b, h=1.35, t=0.5, seed=1, drop=0.0):
    """a rough wall that holds the slope back, its crown broken"""
    mw, L = along(a, b); bm = bmesh.new(); r = random.Random(seed); x = 0.0; box(bm, (L / 2, 0, (h - 0.26) / 2), (L, t, h - 0.26), 0)
    while x < L: w = min(r.uniform(0.45, 0.95), L - x); hh = 0.26 + r.choice((0, 0, 0.10, -0.08)) ; hewn(bm, (x + w / 2, 0, h - 0.27 + hh / 2), (w - 0.014, t + 0.08, hh), 1, 0.17, 0.05, seed=seed + x); x += max(w, 0.05)
    for _ in range(int(L * 1.6)): w, q = r.uniform(0.25, 0.55), r.uniform(0.16, 0.28); box(bm, (r.uniform(0.3, max(0.31, L - 0.3)), 0, r.uniform(0.15, h - 0.4)), (w, t + r.uniform(0.03, 0.08), q), 1, 0.02, 1)
    mesh_obj(name, bm, ['wall', 'trim'], 'arch', mw=mw)
def merlons(bm, x0, x1, y, z, t=0.36, w=0.52, h=0.56, gap=0.36, seed=0):
    """along x, on top of a wall"""
    n = max(1, round((x1 - x0 + gap) / (w + gap))); st = (x1 - x0 - w) / max(1, n - 1) if n > 1 else 0; r = random.Random(seed + n)
    for i in range(n): c = x0 + w / 2 + i * st; q = h * r.choice((1, 1, 1, 0.94, 0.72)); box(bm, (c, y, z + q / 2), (w, t, q), 0, 0.03, 1); box(bm, (c, y, z + q + 0.035), (w + 0.07, t + 0.07, 0.08), 1, 0.02, 1)
    box(bm, ((x0 + x1) / 2, y, z + 0.09), (x1 - x0, t * 0.96, 0.18), 0)
def curtain(name, a, b, z0, z1, t=1.0, seed=1):
    """a castle wall with battlements, a band under them, odd blocks that stand out"""
    mw, L = along(a, b); bm = bmesh.new(); r = random.Random(seed); box(bm, (L / 2, 0, (z0 + z1) / 2 - 1.5), (L, t, z1 - z0 + 3), 0); box(bm, (L / 2, 0, z1 - 0.10), (L, t + 0.16, 0.16), 1, 0.02, 1); merlons(bm, 0, L, -t / 2 + 0.18, z1, seed=seed)
    for _ in range(int(L * (z1 - z0) * 0.5)): w, q = r.uniform(0.3, 0.7), r.uniform(0.2, 0.34); box(bm, (r.uniform(0.4, L - 0.4), -t / 2, r.uniform(z0, z1 - 0.5)), (w, r.uniform(0.06, 0.16), q), 1, 0.02, 1)
    for i in range(int(L / 2.6)): xx = (i + 0.7) * 2.6; box(bm, (xx, -t / 2, z0 + (z1 - z0) * 0.62), (0.13, 0.03, 0.62), 2); box(bm, (xx, -t / 2, z0 + (z1 - z0) * 0.62 + 0.38), (0.42, 0.10, 0.14), 1, 0.01, 1)
    mesh_obj(name, bm, ['wall', 'trim', 'void'], 'arch', mw=mw)
def hip(name, mw, w, d, z, rise, over=0.45):
    """a low tiled roof on dark rafters; the tiles run down each side"""
    W2, D2 = w / 2 + over, d / 2 + over; rd = max(0.0, W2 - D2); rw = max(0.0, D2 - W2); bm = bmesh.new(); uvl = bm.loops.layers.uv.verify(); A = [Vector(p) for p in ((-W2, -D2, z), (W2, -D2, z), (W2, D2, z), (-W2, D2, z))]; r0, r1 = Vector((-rd, -rw, z + rise)), Vector((rd, rw, z + rise)); r = random.Random(int(w * 100))
    faces = ((A[0], A[1], Vector((rd, -rw, z + rise)), r0), (A[1], A[2], r1, Vector((rd, -rw, z + rise))), (A[2], A[3], Vector((-rd, rw, z + rise)), r1), (A[3], A[0], r0, Vector((-rd, rw, z + rise))))
    for p, q, t1, t0 in faces:
        n = 14; m = 6; e = (q - p).normalized(); G = []
        for j in range(m + 1):
            a, b = p.lerp(t0, j / m), q.lerp(t1, j / m); G.append([a.lerp(b, i / n) + Vector((0, 0, (r.random() - 0.5) * 0.035 + (0.035 if i % 2 else 0) - 0.05 * math.sin(math.pi * j / m))) for i in range(n + 1)])
        for j in range(m):
            for i in range(n):
                c = [G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]]
                if (c[2] - c[3]).length < 1e-3: c = c[:3]
                f = bm.faces.new([bm.verts.new(v) for v in c])
                for l in f.loops: v = l.vert.co - p; l[uvl].uv = (v.dot(e), (v - e * v.dot(e)).length)
    mesh_obj(name + '_roof', bm, ['tiles'], 'arch', uv=False, mw=mw)
    def under(b):
        for sx in range(int(2 * W2 / 0.45) + 1): x = -W2 + 0.06 + sx * (2 * W2 - 0.12) / int(2 * W2 / 0.45); beam(b, (x, -D2 - 0.03, z - 0.06), (x, -D2 + 0.75, z + 0.16), 0.045, 4, 0, 0)
        for sy in range(int(2 * D2 / 0.45) + 1): y = -D2 + 0.06 + sy * (2 * D2 - 0.12) / int(2 * D2 / 0.45); [beam(b, (s * (W2 + 0.03), y, z - 0.06), (s * (W2 - 0.75), y, z + 0.16), 0.045, 4, 0, 0) for s in (-1, 1)]
        for a, c in ((A[0], A[1]), (A[1], A[2]), (A[3], A[0])): beam(b, a - Vector((0, 0, 0.02)), c - Vector((0, 0, 0.02)), 0.055, 5, 0, 0)
    timber(name + '_rafters', under, mw)
def tower(name, x, y, a, w, d, z0, z1, roof=True, slits=2, gallery=0.62):
    mw = T((x, y, 0)) @ R(a); bm = bmesh.new(); r = random.Random(int(x * 10 + y)); box(bm, (0, 0, (z0 + z1) / 2 - 1.5), (w, d, z1 - z0 + 3), 0); z = z0 - 0.6; k = 0
    while z < z1 - 0.3:
        h = r.uniform(0.32, 0.46)
        for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)): lx, ly = ((0.62, 0.34) if (k + (sx > 0)) % 2 else (0.34, 0.62)); box(bm, (sx * (w / 2 - lx / 2 + 0.035), sy * (d / 2 - ly / 2 + 0.035), z + h / 2), (lx, ly, h - 0.02), 1, 0.025, 1)
        z += h; k += 1
    for _ in range(int(w * (z1 - z0) * 0.55)): box(bm, (r.uniform(-w / 2 + 0.5, w / 2 - 0.5), -d / 2, r.uniform(z0, z1 - 0.5)), (r.uniform(0.3, 0.6), r.uniform(0.05, 0.12), r.uniform(0.18, 0.32)), 1, 0.02, 1)
    for i in range(slits):
        xx = (i - (slits - 1) / 2) * w * 0.42; zz = z0 + (z1 - z0) * (0.70 if i % 2 else 0.52)
        for f in (0, 1, -1):
            c, s = ((xx, -d / 2), (0.24, 0.03)) if not f else ((f * w / 2, xx * d / w), (0.03, 0.24)); box(bm, (*c, zz), (*s, 0.58), 2); box(bm, (*c, zz + 0.36), (s[0] + 0.24 if not f else 0.10, s[1] + 0.24 if f else 0.10, 0.15), 1, 0.01, 1); box(bm, (*c, zz - 0.33), (s[0] + 0.16 if not f else 0.10, s[1] + 0.16 if f else 0.10, 0.08), 1, 0.01, 1)
    box(bm, (0, 0, z1 - 0.08), (w + 0.18, d + 0.18, 0.18), 1, 0.02, 1)
    if roof:                                                        # an open gallery of timber under the roof
        g = gallery; box(bm, (0, 0, z1 + g / 2), (w - 0.34, d - 0.34, g), 2); mesh_obj(name, bm, ['wall', 'trim', 'void'], 'arch', mw=mw)
        def posts(b):
            for n, L, ax in ((max(3, round(w / 0.75)), w, 0), (max(3, round(d / 0.75)), d, 1)):
                for i in range(n + 1):
                    q = -L / 2 + 0.07 + (L - 0.14) * i / n
                    for s in (-1, 1): p = (q, s * (d / 2 - 0.07)) if ax == 0 else (s * (w / 2 - 0.07), q); beam(b, (*p, z1 - 0.02), (*p, z1 + g + 0.05), 0.065, 4, 0, 0)
            for s in (-1, 1):
                for hh in (0.26, g): beam(b, (-w / 2, s * (d / 2 - 0.05), z1 + hh), (w / 2, s * (d / 2 - 0.05), z1 + hh), 0.05, 4, 0, 0); beam(b, (s * (w / 2 - 0.05), -d / 2, z1 + hh), (s * (w / 2 - 0.05), d / 2, z1 + hh), 0.05, 4, 0, 0)
        timber(name + '_gallery', posts, mw); hip(name, mw, w, d, z1 + g + 0.02, min(w, d) * 0.27)
    else:
        for q in (0, 90, 180, 270):
            L = w if q % 180 == 0 else d; o = d if q % 180 == 0 else w; g = bmesh.new(); merlons(g, -L / 2, L / 2, -o / 2 + 0.16, z1, seed=q); g.transform(R(q)); me = bpy.data.meshes.new('t'); g.to_mesh(me); g.free(); bm.from_mesh(me)
        mesh_obj(name, bm, ['wall', 'trim', 'void'], 'arch', mw=mw)
def bastion(name, c, rad, z0, z1):
    """eight-sided, with battlements"""
    bm = bmesh.new(); mw = c
    for i in range(8):
        g = bmesh.new(); L = 2 * rad * math.tan(math.pi / 8); box(g, (0, -rad + 0.5, (z0 + z1) / 2 - 1.5), (L, 1.0, z1 - z0 + 3), 0); box(g, (0, -rad + 0.2, z1 - 0.1), (L + 0.10, 0.56, 0.17), 1, 0.02, 1); merlons(g, -L / 2 + 0.03, L / 2 - 0.03, -rad + 0.2, z1, w=0.5, gap=0.3, seed=i); z = z0 - 0.6; k = 0
        while z < z1 - 0.3: h = 0.40; box(g, (-L / 2 + 0.1, -rad + 0.22, z + h / 2), (0.44 if (k + i) % 2 else 0.26, 0.50, h - 0.02), 1, 0.02, 1); z += h; k += 1
        g.transform(R(45 * i)); me = bpy.data.meshes.new('t'); g.to_mesh(me); g.free(); bm.from_mesh(me)
    mesh_obj(name, bm, ['wall', 'trim'], 'arch', mw=mw)

# ---------------------------------------------------------------- the place
log('build')
RIM = [(-9.9, -11.7), (-9.9, 0.2), (-9.0, 2.9), (-6.9, 4.3), (-4.0, 4.85), (-1.0, 5.0), (1.0, 4.95), (2.35, 5.15), (5.35, 3.55), (7.6, 3.9), (9.6, 2.8), (10.3, 0.5), (10.3, -11.7)]
def inside(x, y):
    r = False
    for (x0, y0), (x1, y1) in zip(RIM, RIM[1:] + RIM[:1]):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0: r = not r
    return r
SR, CY = 1.95, -0.35                                                 # the medallion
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
slabs('Slabs', -10.0, 10.4, -11.8, 5.6, 0.0, 3, skip=lambda x, y: not (inside(x, y) or inside(x * 0.96, y - 0.35)), big=0.94)
bm = bmesh.new(); box(bm, (0.2, -3.4, -0.12), (20.6, 16.8, 0.1), 0); mesh_obj('Bed', bm, ['dirt'], 'props')
bm = bmesh.new(); uvl = bm.loops.layers.uv.verify(); n = 96
rim = [(bm.verts.new((math.cos(math.tau * k / n) * SR, CY + math.sin(math.tau * k / n) * SR, 0.004)), k) for k in range(n)]; low = [bm.verts.new((v.co.x * 1.004, CY + (v.co.y - CY) * 1.004, -0.02)) for v, _ in rim]; mid = bm.verts.new((0, CY, 0.004))
for k in range(n): bm.faces.new((mid, rim[k][0], rim[(k + 1) % n][0])); bm.faces.new((rim[k][0], low[k], low[(k + 1) % n], rim[(k + 1) % n][0]))
for f in bm.faces:
    for l in f.loops: l[uvl].uv = (0.5 + l.vert.co.x / 3.9, 0.5 + (l.vert.co.y - CY) / 3.9)
mesh_obj('Medallion', bm, ['sigil'], 'floor', uv=False)

# the edge of the terrace: low walls and rails over the valley, high ones where the mountain begins
for i, (a, b) in enumerate(zip(RIM[:6], RIM[1:7])): lowwall(f'Low{i}', a, b, near=i > 0, seed=i + 2)
lowwall('LowB', (-9.9, -11.7), (10.3, -11.7), near=False, seed=20)
highwall('High0', (0.95, 4.98), (2.45, 5.2), 1.32, seed=3); highwall('High1', (5.15, 3.70), (7.6, 3.9), 1.38, seed=4); highwall('High2', (7.6, 3.9), (9.6, 2.8), 1.30, seed=5); highwall('High3', (9.6, 2.8), (10.3, 0.5), 1.42, seed=6); highwall('High4', (10.3, 0.5), (10.3, -11.9), 1.36, seed=7)
bm = bmesh.new()
for i, (x, y, s, h, a) in enumerate(((-6.9, 4.3, 0.92, 1.05, 20), (-4.05, 4.85, 0.62, 0.86, 8), (-0.95, 5.0, 0.90, 1.12, 0), (1.05, 4.98, 0.66, 1.42, 0), (-9.2, 2.6, 0.9, 1.05, 50), (-9.9, -1.6, 0.85, 1.0, 0), (-9.9, -6.4, 0.85, 1.0, 0), (-9.9, -11.7, 0.95, 1.15, 0), (-4.8, -11.7, 0.85, 1.0, 0), (0.2, -11.7, 0.85, 1.0, 0), (5.2, -11.7, 0.85, 1.0, 0), (10.3, -11.7, 0.95, 1.6, 0), (7.65, 3.85, 0.88, 1.5, -10), (10.3, 0.4, 0.88, 1.6, 0), (10.3, -5.4, 0.88, 1.6, 0))): pillar(bm, x, y, s, h, a, seed=i * 1.3)
mesh_obj('Pillars', bm, ['stone', 'trim'], 'arch')
def rails(bm):
    for a, b in (((-6.4, 4.42), (-4.4, 4.8)), ((-3.65, 4.88), (-1.45, 5.0)), ((-0.45, 5.0), (0.7, 4.98)), ((-8.9, 3.0), (-7.4, 4.0)), ((-9.9, 0.3), (-9.35, 2.1)), ((-9.9, -5.9), (-9.9, -2.1)), ((-9.9, -11.2), (-9.9, -6.9)), ((-9.4, -11.7), (-5.3, -11.7)), ((-4.3, -11.7), (-0.3, -11.7)), ((0.7, -11.7), (4.7, -11.7)), ((5.7, -11.7), (9.8, -11.7))): rail(bm, a, b, 0.92, 0.0, 1.1, low=False)
timber('Rails', rails)
# a timber stage over the drop, left behind the wall
def stage(bm):
    x0, x1, y0, y1, z = -10.6, -5.5, 5.4, 7.4, 0.62
    for i in range(9): y = y0 + (y1 - y0) * i / 8; beam(bm, (x0, y, z), (x1 + 0.1 * (i % 3), y, z), 0.125, 4, 0, 0.004)
    for x in (-10.2, -8.4, -6.9, -5.7): beam(bm, (x, y0 + 0.1, -3.4), (x, y0 + 0.1, z + 1.12), 0.095); beam(bm, (x, y1, -4), (x, y1, z + 1.1), 0.08); beam(bm, (x - 0.2, y0 + 0.02, z - 0.14), (x + 0.2, y1 + 0.2, z - 0.14), 0.09); lash(bm, (x, y0 + 0.1, z - 0.05), (0, 0, 1), 0.095, 5); beam(bm, (x, y0 + 0.1, -1.3), (x + 0.9, y0 + 0.1, z - 0.1), 0.055)
    for y in (y0 + 0.1, y1): rail(bm, (x0, y), (x1, y), 0.95, z, 1.25, cross=True)
    beam(bm, (x0, y0 - 0.02, z - 0.16), (x1 + 0.35, y0 - 0.02, z - 0.16), 0.12)
timber('Stage', stage)
# the red canvas on its frame
def frame(bm):
    B0, B1, F0, F1 = (-9.7, 3.35, 4.25), (-2.85, 3.75, 4.12), (-9.9, 0.2, 4.0), (-2.55, 1.10, 3.86)
    beam(bm, (-6.15, 3.45, -0.1), (-6.10, 3.50, 4.75), 0.105, 9); beam(bm, (-9.35, 2.05, -0.1), (-9.3, 2.0, 4.6), 0.10, 9); beam(bm, (-9.55, 0.15, -0.1), (-9.5, 0.2, 4.4), 0.09, 9)
    beam(bm, B0, B1, 0.075); beam(bm, F0, F1, 0.062); beam(bm, (-9.6, 0.0, 4.02), (-9.45, 3.7, 4.30), 0.07); beam(bm, (-6.12, 3.8, 4.22), (-6.0, 0.5, 3.96), 0.066); beam(bm, (-2.75, 4.0, 4.14), (-2.62, 0.9, 3.88), 0.055)
    beam(bm, (-6.12, 3.48, 2.55), (-4.35, 3.66, 4.10), 0.060); beam(bm, (-6.12, 3.48, 2.70), (-7.7, 3.44, 4.18), 0.060); beam(bm, (-6.12, 3.46, 2.9), (-6.05, 1.9, 4.04), 0.055); beam(bm, (-7.6, 3.7, 0.0), (-6.12, 3.5, 2.3), 0.06)
    for p in ((-6.12, 3.48, 2.58), (-6.12, 3.48, 4.16), (-9.3, 2.0, 4.12), (-9.5, 0.2, 4.0), (-6.12, 3.48, 1.25)): lash(bm, p, (0, 0, 1), 0.105, 6)
    for p in ((-4.35, 3.66, 4.15), (-2.78, 3.75, 4.12), (-2.6, 1.10, 3.86), (-6.02, 0.66, 3.93)): lash(bm, p, (1, 0.03, 0), 0.075, 5)
timber('Frame', frame)
bm = bmesh.new(); uvl = bm.loops.layers.uv.verify(); nx, ny = 44, 26; Q = [Vector(p) for p in ((-9.8, 3.45, 4.36), (-2.95, 3.82, 4.22), (-9.95, 0.15, 4.10), (-2.62, 1.02, 3.95))]; V = []; rr = random.Random(5)
for j in range(ny + 1):
    row = []
    for i in range(nx + 1):
        u = i / nx; v = min(1, j / (ny - 5)); p = Q[0].lerp(Q[1], u).lerp(Q[2].lerp(Q[3], u), v); bays = abs(math.sin(math.pi * (u * 1.95 + 0.02))); p.z += -0.30 * math.sin(math.pi * v) * bays ** 0.7 - 0.05 * bays * v + 0.05 * mnoise.noise(Vector((u * 9, v * 4, 1))); drop = max(0, j - (ny - 5)) / 5
        p.z -= drop * (0.40 + 0.16 * mnoise.noise(Vector((u * 7, 3, 0))) + 0.18 * rr.random() * (drop > 0.99)); p.y -= 0.05 * math.sin(drop * 2.6) + drop * 0.05 * math.sin(u * 60); p.x += 0.05 * mnoise.noise(Vector((u * 5, v * 5, 7)))
        if i == nx: p.x += 0.10 * rr.random(); p.z -= 0.10 * rr.random()
        row.append((bm.verts.new(p), (u * 7.1, v * 3.2 + drop * 0.45)))
    V.append(row)
for j in range(ny):
    for i in range(nx):
        if j == ny - 1 and mnoise.noise(Vector((i * 0.6, 2.2, 0))) > 0.12 or (i > nx - 2 and mnoise.noise(Vector((j * 0.7, 9.2, 0))) > 0.25): continue
        q = (V[j][i], V[j + 1][i], V[j + 1][i + 1], V[j][i + 1]); f = bm.faces.new([a for a, _ in q]); f.smooth = True
        for l, (_, uv) in zip(f.loops, q): l[uvl].uv = uv
mesh_obj('Awning', bm, ['cloth'], 'arch', uv=False)
banner('BannerL', -5.05, 3.42, 0, 3.72, math.radians(6), 0.84, 0.5, pole=False); banner('BannerR', 6.75, 3.28, 0, 3.95, math.radians(-12), 0.90, 0.3)
timber('BannerL_post', lambda bm: (beam(bm, (-5.05, 3.56, -0.1), (-5.06, 3.56, 4.2), 0.06, 8), lash(bm, (-5.05, 3.56, 3.74), (0, 0, 1), 0.06, 5)))

# the stair, turned to the right, with its sloping parapets
C = T((3.85, 4.42, 0)) @ R(-28); RISE, TREAD, NS = 0.168, 0.36, 13; LAND = RISE * NS; RUN = TREAD * NS; HW = 1.28
bm = bmesh.new()
for k in range(NS): hewn(bm, (0, k * TREAD + (RUN + 0.5 - k * TREAD) / 2, (k + 0.5) * RISE), (HW * 2, RUN + 0.5 - k * TREAD, RISE), 0, 0.24, 0.035, seed=k * 2.3)
hewn(bm, (0, -0.42, 0.055), (HW * 2 + 1.0, 0.95, 0.12), 0, 0.24, 0.035, seed=77)
for i in range(4): hewn(bm, ((i - 1.5) * 1.62, RUN + 1.95, LAND - 0.10), (1.60, 3.8, 0.20), 0, 0.3, 0.035, seed=40 + i)
mesh_obj('Stairs', bm, ['step'], 'arch', mw=C)
bm = bmesh.new(); box(bm, (0, RUN + 1.95, LAND / 2 - 1.6), (6.4, 3.9, LAND + 2.8), 0); mesh_obj('Landing', bm, ['wall'], 'arch', mw=C)
bm = bmesh.new(); SL = RISE / TREAD
for sx in (-1, 1):
    x = sx * (HW + 0.24); y = -0.25; k = 0
    while y < RUN - 0.05:
        L = min(0.92, RUN + 0.1 - y)
        for z0, h, w, mt in ((-0.9, 1.42, 0.44, 0), (0.52, 0.17, 0.56, 1)):
            g = bmesh.new(); hewn(g, (0, L / 2, z0 + h / 2), (w, L - 0.014, h), mt, 0.2, 0.05, seed=k * 3 + sx + z0)
            for v in g.verts: v.co.z += (v.co.y + max(0, y)) * SL + 0.12
            g.transform(T((x, y, 0))); me = bpy.data.meshes.new('t'); g.to_mesh(me); g.free(); bm.from_mesh(me)
        y += L; k += 1
    pillar(bm, sx * (HW + 0.26), -0.42, 0.66, 1.05, 0, seed=sx + 3); pillar(bm, sx * (HW + 0.30), RUN + 0.30, 0.74, 1.0, 0, seed=sx + 5, z0=LAND)
    hewn(bm, (sx * (HW + 0.30), RUN + 0.30, LAND - 1.0), (0.80, 0.80, 2.0), 0, 0.24, 0.05, seed=sx + 12); hewn(bm, (sx * (HW + 1.0), RUN + 0.3, LAND + 0.22), (0.9, 0.42, 0.44), 0, 0.2, 0.05, seed=sx + 14)
mesh_obj('Cheeks', bm, ['stone', 'trim'], 'arch', mw=C)
bowl('Bowl_-1', 1.72, 3.75, 0, 1.0); bowl('Bowl_1', 5.55, 2.72, 0, 1.0)
for sx in (-1, 1): q = C @ Vector((sx * (HW + 0.95), RUN + 1.55, LAND)); bowl(f'BowlU_{sx}', q.x, q.y, q.z, 0.74)

# the gate between two bastions
GY, GT, HALF, SPR = RUN + 3.35, LAND + 3.75, 1.02, 1.30; RAD = HALF * 1.55
arch_z = lambda x: LAND + SPR + math.sqrt(max(0, RAD ** 2 - (abs(x) + RAD - HALF) ** 2))
bm = bmesh.new()
for sx in (-1, 1): box(bm, (sx * (2.5 + HALF) / 2, GY + 1.0, (LAND - 3 + GT) / 2), (2.5 - HALF, 2.0, GT - LAND + 3), 0)
n = 20
for i in range(n):
    x0, x1 = (-1 + 2 * i / n) * HALF, (-1 + 2 * (i + 1) / n) * HALF; z0_, z1_ = arch_z(x0), arch_z(x1)
    for q in (((x0, GY, z0_), (x1, GY, z1_), (x1, GY, GT), (x0, GY, GT)), ((x0, GY, z0_), (x0, GY + 0.9, z0_), (x1, GY + 0.9, z1_), (x1, GY, z1_))): bm.faces.new([bm.verts.new(p) for p in q]).material_index = 0
box(bm, (0, GY + 1.5, GT - 0.4), (2 * HALF, 1.0, 0.8), 0); box(bm, (0, GY - 0.02, GT - 0.12), (5.0, 0.20, 0.18), 1, 0.02, 1); merlons(bm, -2.5, 2.5, GY + 0.16, GT, seed=3); r_ = random.Random(8)
for _ in range(22): xx = r_.uniform(1.5, 2.3) * r_.choice((-1, 1)); box(bm, (xx, GY, r_.uniform(LAND + 0.3, GT - 0.5)), (r_.uniform(0.3, 0.6), r_.uniform(0.06, 0.14), r_.uniform(0.2, 0.32)), 1, 0.02, 1)
mesh_obj('Gate', bm, ['wall', 'trim'], 'arch', mw=C)
bm = bmesh.new()                                                     # wedge stones round the arch, blocks at its sides
for sx in (-1, 1):
    for k in range(4): h = SPR / 4; hewn(bm, (sx * (HALF + 0.17 + 0.03 * (k % 2)), GY + 0.02, LAND + (k + 0.5) * h), (0.36 + 0.10 * (k % 2), 0.34, h - 0.012), 0, 0.16, 0.035, seed=k + sx * 7)
    a1 = math.acos((RAD - HALF) / RAD); m_ = 7
    for k in range(m_): a = a1 * (k + 0.5) / m_; g = bmesh.new(); hewn(g, (0.17, 0, 0), (0.38, 0.34, a1 / m_ * (RAD + 0.17) - 0.012), 0, 0.16, 0.035, seed=k + sx * 3 + 20); g.transform(T((sx * -(RAD - HALF), GY + 0.02, LAND + SPR)) @ Matrix.Scale(sx, 4, (1, 0, 0)) @ Matrix.Rotation(-a, 4, 'Y') @ T((RAD, 0, 0))); [bmesh.ops.reverse_faces(g, faces=g.faces[:]) if sx < 0 else None]; me = bpy.data.meshes.new('t'); g.to_mesh(me); g.free(); bm.from_mesh(me)
hewn(bm, (0, GY - 0.02, arch_z(0) + 0.22), (0.34, 0.44, 0.50), 0, 0.16, 0.03, seed=2); mesh_obj('Voussoirs', bm, ['trim'], 'arch', mw=C)
bm = bmesh.new(); box(bm, (0, GY + 0.72, LAND + 1.4), (2 * HALF, 0.10, 2.8), 0); mesh_obj('Door', bm, ['door'], 'arch', mw=C)
bm = bmesh.new(); box(bm, (0, GY + 0.655, LAND + 1.4), (0.05, 0.05, 2.8), 0)
for z in (0.45, 1.25, 2.0): box(bm, (0, GY + 0.66, LAND + z), (2 * HALF, 0.03, 0.11), 0, 0.005, 1)
for sx in (-1, 1): lathe(bm, (sx * 0.22, GY + 0.62, LAND + 1.12), [(0.02, -0.09), (0.10, -0.02), (0.10, 0.02), (0.02, 0.09)], 10, 0)
mesh_obj('DoorIron', bm, ['iron'], 'props', mw=C)
bastion('BastL', C @ T((-3.75, GY + 0.75, 0)), 1.72, 0.6, LAND + 4.05); bastion('BastR', C @ T((3.85, GY + 0.75, 0)), 1.72, 0.8, LAND + 4.25)
q = C @ Vector((-3.75, GY - 1.05, 0)); banner('BannerG', q.x, q.y, 0, LAND + 3.75, math.radians(-28), 0.92, 0, pole=False)
# the walls of the castle and its towers
BL_, BR_ = C @ Vector((-4.6, GY + 1.6, 0)), C @ Vector((5.0, GY + 1.0, 0))
curtain('CurtL', (4.0, 23.6), (BL_.x, BL_.y), 2.4, 5.9, 1.0, 2); curtain('CurtR', (BR_.x, BR_.y), (15.2, 7.0), 2.6, 6.2, 1.0, 3); curtain('CurtR2', (15.2, 7.0), (15.9, -4.0), 2.6, 6.0, 1.0, 4); curtain('CurtR3', (15.9, -4.0), (15.4, -15.0), 1.8, 5.4, 1.0, 5)
tower('Keep', 3.6, 25.6, -14, 3.8, 3.6, 5.0, 9.5, slits=2); tower('Wing', 8.9, 27.4, -14, 7.2, 3.0, 6.0, 9.0, slits=5, gallery=0.5); tower('TowerR', 13.2, 20.0, -22, 3.9, 3.4, 5.6, 8.1, slits=2, gallery=0.7)
tower('TowerS', 15.6, 2.2, 82, 3.2, 3.0, 2.6, 7.4, slits=2); tower('TowerS2', 16.0, -9.5, 92, 3.0, 3.0, 2.0, 7.0, roof=False, slits=1); tower('TowerLow', -8.4, 42.5, 8, 4.7, 4.4, 0.2, 5.4, slits=3, gallery=0.8); curtain('CurtLow', (-6.2, 42.6), (1.2, 37.0), 0.6, 2.9, 0.9, 6)
tower('Watch', -8.6, -18.5, 160, 3.4, 3.2, -3.0, 3.3, slits=2, gallery=0.8); curtain('CurtB', (9.6, -17.5), (3.4, -20.5), -2.4, 0.3, 0.9, 8)
q = T((3.6, 25.6, 0)) @ R(-14) @ Vector((0.25, -1.98, 0)); banner('BannerK', q.x, q.y, 0, 9.0, math.radians(-14), 1.05, 0, pole=False)
q = T((-8.4, 42.5, 0)) @ R(8) @ Vector((-0.6, -2.4, 0)); banner('BannerT', q.x, q.y, 0, 5.1, math.radians(8), 1.35, 0, pole=False)
q = T((15.6, 2.2, 0)) @ R(82) @ Vector((0, 1.7, 0)); banner('BannerS', 13.95, 2.1, 0, 7.0, math.radians(-98), 1.0, 0, pole=False)
banner('BannerB0', -4.8, -11.15, 0, 3.6, math.radians(180), 0.86, 0.4); banner('BannerB1', 5.2, -11.15, 0, 3.6, math.radians(180), 0.86, 0.3); banner('BannerS1', 9.75, -5.4, 0, 3.8, math.radians(-90), 0.86, 0.3); banner('BannerW', -9.3, -6.4, 0, 3.7, math.radians(90), 0.86, 0.4)

# what people have left here
def crate(bm, x, y, a, s, h, z=0.0):
    g = bmesh.new(); box(g, (0, 0, h / 2), (s * 1.3 - 0.05, s - 0.05, h - 0.02), 0)
    for sx in (-1, 1):
        for sy in (-1, 1): box(g, (sx * (s * 0.65 - 0.04), sy * (s / 2 - 0.04), h / 2), (0.09, 0.09, h), 0, 0.01, 1)
        for zz in (0.05, h - 0.05): box(g, (0, sx * (s / 2 - 0.02), zz), (s * 1.3, 0.05, 0.10), 0, 0.01, 1); box(g, (sx * (s * 0.65 - 0.02), 0, zz), (0.05, s, 0.10), 0, 0.01, 1)
    g.transform(T((x, y, z)) @ R(a)); me = bpy.data.meshes.new('t'); g.to_mesh(me); g.free(); bm.from_mesh(me)
bm = bmesh.new()
for c in ((-7.35, 3.15, 12, 0.72, 0.62), (-8.35, 2.2, 48, 0.60, 0.52), (-1.95, 4.30, 4, 0.60, 0.52), (0.42, 4.42, -8, 0.42, 0.40), (8.7, 2.3, -35, 0.7, 0.62), (8.75, 2.35, -15, 0.5, 0.4, 0.62), (-9.0, -10.4, 10, 0.8, 0.66), (-7.6, -10.7, -8, 0.6, 0.5), (9.2, -9.8, 80, 0.8, 0.66)): crate(bm, *c)
mesh_obj('Crates', bm, ['timber'], 'arch')
bm = bmesh.new()                                                     # great hewn stones on the left, as in the picture
for x, y, a, s, z in ((-6.9, 0.7, 14, (1.7, 1.0, 0.62), 0), (-7.3, 1.0, 5, (1.2, 0.8, 0.42), 0.62), (-6.35, -0.5, -8, (1.3, 0.9, 0.44), 0), (-7.9, -0.6, 22, (1.4, 1.1, 0.74), 0), (8.2, -2.6, 70, (1.5, 0.8, 0.5), 0), (8.6, -8.4, 30, (1.2, 0.9, 0.55), 0)):
    g = bmesh.new(); hewn(g, (0, 0, s[2] / 2), s, 0, 0.13, 0.09, seed=x + y); g.transform(T((x, y, z)) @ R(a)); me = bpy.data.meshes.new('t'); g.to_mesh(me); g.free(); bm.from_mesh(me)
mesh_obj('Boulders', bm, ['stone'], 'arch')
TB = T((7.35, 1.15, 0)) @ R(-62)                                      # the table with the lantern and the scrolls
def table(bm):
    for i in range(5): beam(bm, (-0.95, (i - 2) * 0.17, 0.80), (0.95 + 0.03 * (i % 2), (i - 2) * 0.17, 0.80), 0.098, 4, 0, 0.002)
    for sx in (-0.78, 0.78):
        for sy in (-0.32, 0.32): beam(bm, (sx, sy, -0.02), (sx * 0.98, sy, 0.72), 0.06, 5)
        beam(bm, (sx, -0.42, 0.70), (sx, 0.42, 0.70), 0.05, 5); beam(bm, (sx, -0.32, 0.20), (sx, 0.32, 0.20), 0.035, 5)
    beam(bm, (-0.78, 0, 0.20), (0.78, 0, 0.20), 0.035, 5); beam(bm, (-0.78, -0.32, 0.15), (0.1, -0.32, 0.68), 0.032, 5); beam(bm, (0.78, -0.32, 0.15), (0.0, -0.32, 0.68), 0.032, 5)
timber('Table', table, TB)
def lantern(name, mw, s=1.0):
    bm = bmesh.new(); c = (0, 0, 0); P_ = lambda pr: [(r * s, z * s) for r, z in pr]
    lathe(bm, c, P_([(0.150, 0), (0.155, 0.02), (0.135, 0.05), (0.120, 0.06)]), 16, 0); lathe(bm, c, P_([(0.105, 0.06), (0.112, 0.20), (0.105, 0.34)]), 12, 1); lathe(bm, c, P_([(0.13, 0.34), (0.150, 0.355), (0.120, 0.40), (0.070, 0.44), (0.066, 0.48), (0.085, 0.49), (0.030, 0.53), (0.012, 0.56)]), 16, 0)
    for k in range(6): a = math.tau * k / 6; beam(bm, (math.cos(a) * 0.125 * s, math.sin(a) * 0.125 * s, 0.05 * s), (math.cos(a) * 0.125 * s, math.sin(a) * 0.125 * s, 0.35 * s), 0.008 * s, 4, 0, 0); b = a + math.tau / 6; [beam(bm, (math.cos(a) * 0.122 * s, math.sin(a) * 0.122 * s, z * s), (math.cos(b) * 0.122 * s, math.sin(b) * 0.122 * s, w * s), 0.005 * s, 4, 0, 0) for z, w in ((0.08, 0.33), (0.33, 0.08))]
    for k in range(10): a, b = math.pi * k / 10, math.pi * (k + 1) / 10; beam(bm, (math.cos(a) * 0.06 * s, 0, (0.56 + math.sin(a) * 0.07) * s), (math.cos(b) * 0.06 * s, 0, (0.56 + math.sin(b) * 0.07) * s), 0.006 * s, 4, 0, 0)
    mesh_obj(name, bm, ['brass', 'glass'], 'props', mw=mw); p = mw @ Vector((0, 0, 0.2 * s)); LAMPS.append((p.x, p.y, p.z, 0.42 * s))
lantern('Lantern', TB @ T((0.35, 0.10, 0.87))); lantern('Lantern2', T((-0.95, 4.98, 1.13)), 0.9); lantern('Lantern3', T((-7.35, 3.15, 0.63)), 0.9)
bm = bmesh.new()
for x, y, a, L, r in ((-0.35, -0.10, 12, 0.62, 0.048), (-0.25, 0.12, 24, 0.55, 0.040), (-0.05, -0.24, -6, 0.50, 0.036)):
    g = bmesh.new(); lathe(g, (0, 0, -L / 2), [(r * 0.7, 0), (r, 0.005), (r * 0.96, L * 0.5), (r, L - 0.005), (r * 0.7, L)], 14, 0); g.transform(T((x, y, 0.865 + r)) @ R(a) @ Matrix.Rotation(math.pi / 2, 4, 'Y')); me = bpy.data.meshes.new('t'); g.to_mesh(me); g.free(); bm.from_mesh(me)
g = bmesh.ops.create_grid(bm, x_segments=14, y_segments=4, size=0.5)
for v in g['verts']: x, y = v.co.x, v.co.y; v.co = Vector((x * 0.80 - 0.36, y * 0.42 + 0.02, 0.872 + 0.05 * max(0, abs(x) - 0.36) / 0.14 + 0.006 * math.sin(x * 14 + y * 5)))
mesh_obj('Scrolls', bm, ['paper'], 'props', mw=TB)

# ---------------------------------------------------------------- the mountain: single crags piled over a slope, melted together, then worn
def rbf(pts):
    P_ = np.array(pts, float); K = np.linalg.norm(P_[:, None, :2] - P_[None, :, :2], axis=-1); n = len(P_); A_ = np.zeros((n + 3, n + 3)); A_[:n, :n] = K + np.eye(n) * 0.02; A_[:n, n] = 1; A_[:n, n + 1:] = P_[:, :2]; A_[n:, :n] = A_[:n, n:].T; c = np.linalg.solve(A_, np.r_[P_[:, 2], 0, 0, 0])
    return lambda x, y: float(np.hypot(P_[:, 0] - x, P_[:, 1] - y) @ c[:n] + c[n] + c[n + 1] * x + c[n + 2] * y)
NEAR = [(-16, 6, -11), (-11, 10, -9), (-5, 9, -6), (-1.5, 7.4, -2.6), (1.0, 7.0, -0.2), (1.9, 9.0, 0.7), (3.0, 11.6, 1.6), (0.4, 11.5, -1.4), (-3.5, 14, -6), (-1, 18, -2.6), (2.2, 17, 2.2), (4.6, 17.5, 3.6), (1.6, 23.5, 3.8), (4, 23, 5.2), (0.0, 26, 2.2), (-2.2, 27, 0.2), (-5, 29, -2.8), (-9, 31, -6), (-15, 32, -11), (-4, 22, -4.4), (-10, 21, -9), (6.5, 22, 5.4), (9.5, 23, 5.8), (13, 16, 5.0), (17, 17, 6.5), (7.8, 6.3, 1.25), (9.6, 7.2, 1.7), (12, 6.0, 1.9), (11.8, 2.5, 1.5), (12.6, -2, 1.7), (12.4, -8, 1.3), (12, -14, 0.4), (12.5, 10.5, 2.6), (19, 8, 4.6), (19, -4, 4.4), (19, -14, 2.8), (6, 30, 6.5), (13, 30, 8), (18, 26, 9)]
FARP = [(-13, 43, -3.6), (-8.4, 40, 0.3), (-8.4, 45, 0.6), (-4, 40, 1.2), (0.5, 36.5, 2.2), (-2, 33, -1.5), (-9, 34, -3.5), (-8.4, 38, -0.4), (-18, 44, -10), (3, 38, 4.5), (5, 34, 6), (-1, 45, 0), (4, 46, 6), (-13, 37, -5), (-6, 50, -1), (10, 42, 9)]
BIG = [(2, 58, 6), (9, 50, 11.5), (12, 44, 13), (18, 50, 21), (24, 58, 30), (31, 50, 31), (20, 36, 13), (27, 38, 21), (36, 36, 25), (28, 24, 14), (38, 22, 22), (26, 12, 9), (36, 6, 17), (26, -2, 8), (36, -10, 13), (27, -16, 5), (36, -26, 7), (24, -28, -2), (-6, 62, 0), (12, 66, 17), (46, 20, 30), (45, 44, 36), (46, -4, 21)]
hn, hf, hb = rbf(NEAR), rbf(FARP), rbf(BIG); Ci = C.inverted()
def cap(x, y, rad):
    """how high rock may stand here: not on the terrace, on the stair or before the gate"""
    top = 99.0; m = 0.25 + rad * 0.55
    if inside(x, y) or min((Vector((x, y)) - Vector(a)).length if L_ == 0 else abs((Vector((x, y)) - Vector(a)).cross((Vector(b) - Vector(a)) / L_)) if 0 < (Vector((x, y)) - Vector(a)).dot(Vector(b) - Vector(a)) < L_ * L_ else 9 for a, b in zip(RIM, RIM[1:]) for L_ in ((Vector(b) - Vector(a)).length,)) < m: top = -0.5
    p = Ci @ Vector((x, y, 0))
    if abs(p.x) < HW + 0.45 + rad * 0.55 and -1.2 < p.y < GY + 1: top = min(top, max(-0.6, min(LAND, p.y * SL) - 0.35))
    elif abs(p.x) < 2.7 + rad * 0.4 and RUN < p.y < GY + 1: top = min(top, LAND + 0.1)
    return top
def crags(name, h, region, step, size, voxel, tris, seed, wear, tall=1.5):
    """hulls of a few points, long and leaning the same way as beds of rock do"""
    key = hashlib.md5(repr((NEAR, FARP, BIG, RIM, region, step, size, voxel, seed, wear, tall, HW, 4)).encode()).hexdigest()[:12]; path = os.path.join(FIT, 'light', f'{name}_{key}.npz')
    if os.path.exists(path): z = np.load(path); v, f = z['v'], z['f']
    else:
        r = random.Random(seed); bm = bmesh.new(); x0, x1, y0, y1, ok = region
        nx, ny = int((x1 - x0) / step), int((y1 - y0) / step)
        for i in range(nx):
            for j in range(ny):
                x, y = x0 + (i + r.uniform(-0.1, 1.1)) * step, y0 + (j + r.uniform(-0.1, 1.1)) * step
                if not ok(x, y): continue
                k = size * r.choice((0.6, 0.8, 1.0, 1.0, 1.35)); z = h(x, y); st_ = math.hypot(h(x + 0.6, y) - z, h(x, y + 0.6) - z) / 0.6; ht = k * tall * (1.0 + min(1.6, st_)); top = min(z + k * r.uniform(-0.10, 0.34), cap(x, y, k)); a = r.gauss(0.5, 0.30); vs = []
                M_ = Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(r.gauss(0.20, 0.08), 4, 'Y') @ Matrix.Rotation(r.gauss(-0.06, 0.08), 4, 'X')
                for _ in range(20): p = Vector([r.uniform(-1, 1) for _ in range(3)]); m = max(abs(c) for c in p); p = p / m * (0.82 + 0.18 * r.random()); p = Vector((p.x * k * 0.62, p.y * k * 0.46, p.z * ht / 2)); q = M_ @ p; vs.append((x + q.x, y + q.y, q.z))
                hi_ = max(v[2] for v in vs); vs = [bm.verts.new((a_, b_, c_ - hi_ + top)) for a_, b_, c_ in vs]; res = bmesh.ops.convex_hull(bm, input=vs, use_existing_faces=False); dead = [g for g in set(res['geom_interior'] + res['geom_unused']) if isinstance(g, bmesh.types.BMVert)]; bmesh.ops.delete(bm, geom=dead, context='VERTS')
        g = bmesh.new(); s_ = step * 0.7; mx, my = int((x1 - x0) / s_), int((y1 - y0) / s_); top_ = [[g.verts.new((x0 + i * s_, y0 + j * s_, min(h(x0 + i * s_, y0 + j * s_) - size * 0.35, cap(x0 + i * s_, y0 + j * s_, 0.5) - 0.2))) for j in range(my + 1)] for i in range(mx + 1)]       # the slope itself, closed below
        for i in range(mx):
            for j in range(my):
                if ok(x0 + (i + 0.5) * s_, y0 + (j + 0.5) * s_): g.faces.new((top_[i][j], top_[i + 1][j], top_[i + 1][j + 1], top_[i][j + 1]))
        bmesh.ops.delete(g, geom=[v for v in g.verts if not v.link_faces], context='VERTS'); e = bmesh.ops.extrude_face_region(g, geom=g.faces[:]); [setattr(v.co, 'z', v.co.z - 3 * size) for v in e['geom'] if isinstance(v, bmesh.types.BMVert)]; bmesh.ops.recalc_face_normals(g, faces=g.faces[:]); me = bpy.data.meshes.new('t'); g.to_mesh(me); g.free(); bm.from_mesh(me)
        me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new('t', me); scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; m = ob.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m = ob.modifiers.new('s', 'SMOOTH'); m.factor = 0.5; m.iterations = 2; bpy.ops.object.modifier_apply(modifier='r'); bpy.ops.object.modifier_apply(modifier='s'); me = ob.data
        v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); nr = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('normal', nr); nr = nr.reshape(-1, 3); q = v / size; tilt = np.stack([q[:, 0] + q[:, 2] * 0.22, q[:, 1], q[:, 2]], 1)
        warp = np.stack([noise3(q * 1.7, k) for k in (6, 7, 8)], 1) * 0.22; tilt = tilt + warp
        d = 0.24 * split(tilt * (1.5, 1.5, 0.62), 1) + 0.13 * split(tilt * (3.6, 3.6, 1.7), 2) + 0.055 * split(tilt * (8.5, 8.5, 4.6), 3) + 0.030 * noise3(q * 6.0, 3) + 0.016 * noise3(q * 14.0, 4)
        v = v + nr * (d * size * wear)[:, None]; f = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', f); f = f.reshape(-1, 4); bpy.data.objects.remove(ob); os.makedirs(os.path.dirname(path), exist_ok=True); np.savez(path, v=v, f=f)
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype(np.float32).ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(len(f)) * 4); me.polygons.foreach_set('use_smooth', [True] * len(f)); me.update(calc_edges=True); me.materials.append(M['rock']); hi = bpy.data.objects.new(name, me); scene.collection.objects.link(hi); log(name, len(f)); twin(hi, tris); return hi
_tab = np.random.default_rng(3).random((64, 64, 64)).astype(np.float32) * 2 - 1
def noise3(p, seed):
    p = p + seed * 7.31; i = np.floor(p).astype(int); f = (p - i).astype(np.float32); f = f * f * (3 - 2 * f); out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): out = out + _tab[(i[:, 0] + a) & 63, (i[:, 1] + b) & 63, (i[:, 2] + c) & 63] * (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
    return out
def split(p, seed):
    """rock broken into blocks: every point belongs to the nearest seed and lies on the slanted face of that block"""
    i = np.floor(p).astype(int); best = np.full(len(p), 9.0, np.float32); out = np.zeros(len(p), np.float32)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                j = i + (a, b, c); k = [_tab[(j[:, 0] + 11 * n + seed * 5) & 63, (j[:, 1] + 23 * n) & 63, (j[:, 2] + 37 * n + seed) & 63] for n in range(7)]; r = (p - j - 0.5 - np.stack(k[:3], 1) * 0.45).astype(np.float32); d2 = (r * r).sum(1); m = d2 < best; best[m] = d2[m]; out[m] = (k[3] * 0.5 + r[:, 0] * k[4] * 0.8 + r[:, 1] * k[5] * 0.8 + r[:, 2] * k[6] * 0.5)[m]
    return out
crags('RockN', hn, (-16, 20, 3.5, 32, lambda x, y: y > 5 or x > 10.5), 1.9, 3.0, 0.10, 70000, 5, 0.62, 1.7)
crags('RockS', hn, (10.5, 20, -17, 3.5, lambda x, y: True), 1.6, 2.3, 0.11, 15000, 6, 0.7, 1.4)
crags('RockF', hf, (-18, 9, 32, 50, lambda x, y: True), 2.8, 4.6, 0.20, 20000, 7, 0.6, 1.7)
crags('RockB', hb, (-4, 46, -28, 66, lambda x, y: x > 21 or (y > 33 and x > 6 + (y - 33) * -0.1) or y > 52), 4.6, 8.0, 0.34, 26000, 8, 0.7, 1.8)

# ---- plants: cards that look at the middle of the fight (atlas: x, y, w, h in pixels of 2048 x 1024)
ATLAS = {'juniper': (0, 0, 600, 600), 'bushA': (604, 0, 420, 245), 'bushB': (604, 249, 420, 245)}
SIZE = {'juniper': (3.6, 3.6), 'bushA': (3.6, 2.1), 'bushB': (3.6, 2.1)}
def pack():
    A = np.zeros((640, 1024, 4), np.float32)
    for k, (x, y, w, h) in ATLAS.items():
        im = bpy.data.images.load(os.path.join(FIT, f'plant_{k}.png')); im.colorspace_settings.name = 'Non-Color'; im.alpha_mode = 'CHANNEL_PACKED'; im.scale(w, h); a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)
        # colour runs on under the clear parts, or the edges would turn black
        c = a[..., :3].copy(); m = a[..., 3].copy(); q = c * m[..., None]; s = m.copy()
        for _ in range(24): q = sum(np.roll(q, d, i) for d, i in ((1, 0), (-1, 0), (1, 1), (-1, 1))) / 4 + q * 0.2; s = sum(np.roll(s, d, i) for d, i in ((1, 0), (-1, 0), (1, 1), (-1, 1))) / 4 + s * 0.2
        f = q / np.maximum(s, 1e-5)[..., None]; k_ = np.clip(m * 1.2, 0, 1)[..., None]; a[..., :3] = c * k_ + f * (1 - k_); A[640 - y - h:640 - y, x:x + w] = a
    im = bpy.data.images.new('Plants', 1024, 640, alpha=True); im.pixels.foreach_set(A.ravel()); im.alpha_mode = 'CHANNEL_PACKED'; im.pack(); return im
PIMG = pack()
pm = bpy.data.materials.new('M_Plants'); pm.use_nodes = True; nt = pm.node_tree; nt.nodes.clear(); o_ = nt.nodes.new('ShaderNodeOutputMaterial'); t_ = nt.nodes.new('ShaderNodeTexImage'); t_.image = PIMG; e_ = nt.nodes.new('ShaderNodeEmission'); x_ = nt.nodes.new('ShaderNodeMixShader'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
nt.links.new(t_.outputs[0], e_.inputs[0]); nt.links.new(t_.outputs[1], x_.inputs[0]); nt.links.new(tr.outputs[0], x_.inputs[1]); nt.links.new(e_.outputs[0], x_.inputs[2]); nt.links.new(x_.outputs[0], o_.inputs[0]); M['plants'] = pm
bm = bmesh.new(); uvl = bm.loops.layers.uv.verify(); rp = random.Random(3)
def plant(k, x, y, z, s, flip=False, cross=False):
    X, Y, W_, H_ = ATLAS[k]; w, h = SIZE[k][0] * s, SIZE[k][1] * s; u0, u1, v0, v1 = X / 1024, (X + W_) / 1024, 1 - (Y + H_) / 640, 1 - Y / 640
    if flip: u0, u1 = u1, u0
    a0 = math.atan2(-(x - 0), (y + 3))                                # looks at the camera's place, or outwards from the middle for those behind it
    for a in ((a0, a0 + math.pi / 2) if cross else (a0,)):
        d = Vector((math.cos(a), math.sin(a), 0)) * w / 2; c = Vector((x, y, z)); vs = [bm.verts.new(p) for p in (c - d, c + d, c + d + Vector((0, 0, h)), c - d + Vector((0, 0, h)))]; f = bm.faces.new(vs)
        for l, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))): l[uvl].uv = uv
# (kind, x, y, size, how deep it sits in the ground): it stands on the rock, wherever that is there
from mathutils.bvhtree import BVHTree
GROUND = [BVHTree.FromPolygons([v.co for v in o.data.vertices], [p.vertices for p in o.data.polygons]) for o in GROUPS['rock']]
def ground(x, y): return max([h[0].z for h in (t.ray_cast(Vector((x, y, 60)), Vector((0, 0, -1))) for t in GROUND) if h[0]] or [-9])
for k, x, y, s_, dip in (('juniper', 0.9, 7.6, 0.62, 0.15), ('bushA', 2.0, 8.0, 0.42, 0.1), ('bushB', -0.6, 8.6, 0.5, 0.2), ('bushB', 7.9, 6.0, 0.42, 0.1), ('bushA', 9.6, 6.3, 0.5, 0.1), ('bushA', 2.6, 15.5, 0.55, 0.15), ('bushB', 3.4, 19.8, 0.6, 0.2), ('juniper', 1.6, 20.8, 0.7, 0.2), ('bushA', -1.6, 20, 0.6, 0.2), ('bushB', 0.2, 25, 0.7, 0.2), ('bushA', -4.6, 28.5, 0.8, 0.2), ('bushA', 11.8, 4.2, 0.6, 0.1), ('juniper', 12.3, -0.8, 0.85, 0.2), ('bushB', 12.4, -5.2, 0.6, 0.1), ('bushA', 12.2, -10.5, 0.7, 0.1), ('juniper', 13.0, -13.0, 0.9, 0.2), ('bushB', 12.4, 9.5, 0.6, 0.1), ('bushA', 17.5, 15, 0.9, 0.2), ('bushB', -5, 39.5, 1.1, 0.3), ('bushA', -11.5, 43, 1.2, 0.3), ('juniper', 2.2, 38, 1.3, 0.3), ('bushA', 9, 44, 1.6, 0.4), ('juniper', 19, 36, 1.6, 0.4), ('bushB', 27, 22, 1.6, 0.4), ('juniper', 27, 4, 1.5, 0.4), ('bushA', 27, -8, 1.6, 0.4)): plant(k, x, y, ground(x, y) - dip, s_, rp.random() < 0.5)
me = bpy.data.meshes.new('Plants'); bm.to_mesh(me); bm.free(); me.uv_layers[0].name = 'UVMap'; me.materials.append(pm); PL = bpy.data.objects.new('LM_plants', me); scene.collection.objects.link(PL)
for a_ in ('visible_diffuse', 'visible_shadow'): setattr(PL, a_, False)

# ---------------------------------------------------------------- light: the painted sky all round, and the low sun from the left
log('lights')
SKY = bpy.data.images.load(os.path.join(FIT, 'sky_round.png')); sw, sh = SKY.size; a = np.empty(sw * sh * 4, np.float32); SKY.pixels.foreach_get(a); a = a.reshape(sh, sw, 4)[..., :3]         # rows from below: SKY0..SKY1 degrees, half of the way round
SKY0, SKY1 = -16, 48; EW, EH = 2048, 1024; el = (np.arange(EH) + 0.5) / EH * 180 - 90; az = 90 + ((np.arange(EW) + 0.5) / EW - 0.5) * 360; q = ((az + 90) / 180) % 1
row = np.clip((el - SKY0) / (SKY1 - SKY0) * sh, 0, sh - 1).astype(int); col = np.clip(q * sw, 0, sw - 1).astype(int); env = a[row][:, col]; env = np.where(env <= 0.04045, env / 12.92, ((env + 0.055) / 1.055) ** 2.4); env[el < SKY0] = (0.17, 0.15, 0.17)
E_ = bpy.data.images.new('Env', EW, EH, float_buffer=True); E_.colorspace_settings.name = 'Linear Rec.709'; rgba = np.ones((EH, EW, 4), np.float32); rgba[..., :3] = env; E_.pixels.foreach_set(rgba.ravel()); E_.pack()
w = bpy.data.worlds.new('W'); scene.world = w; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear(); o_ = nt.nodes.new('ShaderNodeOutputWorld'); b_ = nt.nodes.new('ShaderNodeBackground'); t_ = nt.nodes.new('ShaderNodeTexEnvironment'); t_.image = E_; nt.links.new(t_.outputs[0], b_.inputs[0]); nt.links.new(b_.outputs[0], o_.inputs[0])
SUN = Vector((-0.86, -0.40, 0.33)).normalized()
def light(name, kind, loc, energy, color, size=0.2):
    ld = bpy.data.lights.new(name, kind); ld.energy = energy; ld.color = color
    if kind == 'POINT': ld.shadow_soft_size = size
    ob = bpy.data.objects.new(name, ld); ob.location = loc; scene.collection.objects.link(ob); return ob
s_ = light('Sun', 'SUN', (0, 0, 20), 12.5, (1.0, 0.63, 0.35)); s_.rotation_euler = (-SUN).to_track_quat('-Z', 'Y').to_euler(); s_.data.angle = math.radians(1.0)
for (x, y, z, k) in FIRES: light('Fire', 'POINT', (x, y - 0.15, z + 0.42 * k), 62 * k * k, (1.0, 0.42, 0.12), 0.25 * k)
for (x, y, z, k) in LAMPS: light('Lamp', 'POINT', (x, y - 0.25, z + 0.35), 5 * k, (1.0, 0.50, 0.16), 0.12)
cam_d = bpy.data.cameras.new('GameCam'); cam_d.sensor_fit = 'VERTICAL'; cam_d.clip_end = 900; cam = bpy.data.objects.new('GameCam', cam_d); scene.collection.objects.link(cam); scene.camera = cam
def aim(pos, tgt, ang=0.72): cam.location = pos; cam.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); cam_d.angle_y = ang
scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.use_denoising = True; scene.cycles.max_bounces = 5; scene.cycles.transparent_max_bounces = 12; scene.cycles.sample_clamp_indirect = 4
log('heavy', sorted(((sum(len(p.vertices) - 2 for p in o.data.polygons), o.name) for o in GROUPS['arch']), reverse=True)[:14]); log('triangles', {g: sum(len(p.vertices) - 2 for o in obs for p in o.data.polygons) for g, obs in GROUPS.items()})

if MODE == 'preview':
    for o in GROUPS['rock']: o.hide_render = True                  # the fine ones are shown
    scene.cycles.samples = SAMPLES; scene.render.resolution_x, scene.render.resolution_y = 1280, 720; [setattr(o, 'hide_render', False) for o in HIGH]; scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Punchy'; scene.view_settings.exposure = 0.45; scene.render.use_persistent_data = True
    for (nm, p_, t_, a_) in (('game', (0, -7.4, 1.72), (0, 0, 1.12), 0.72), ('high', (0, -13, 9), (0, 5, 1), 0.9), ('left', (3, -3, 1.6), (-6, 2, 1.8), 0.9), ('right', (-3, -3, 1.6), (7, 1, 1.6), 0.9), ('back', (0.5, 3.6, 1.5), (0, -4, 1.6), 0.9)):
        if ONLY and nm not in ONLY: continue
        aim(p_, t_, a_); scene.render.filepath = os.path.join(OUT, f'preview_{nm}.png'); bpy.ops.render.render(write_still=True); log(nm)
    sys.exit(0)

# ---------------------------------------------------------------- lay out for the bake: lm = light only, laid over the tiled stone; full = the finished picture
aim((0, -7.0, 1.72), (0, 0, 1.12)); scene.cycles.samples = SAMPLES; scene.cycles.use_denoising = False; scene.render.bake.target = 'IMAGE_TEXTURES'
try: scene.render.bake.view_from = 'ACTIVE_CAMERA'
except Exception as e: log('view_from', e)
def select(objs, active):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = active
# faces that no camera of a fight can see (undersides, stone against stone) leave: they would take half of the picture
def cull(groups):
    from mathutils.bvhtree import BVHTree
    vs, fs, n = [], [], 0
    for g, obs in GROUPS.items():
        for o in obs:
            c = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', c); vs += c.reshape(-1, 3).tolist(); fs += [[i + n for i in p.vertices] for p in o.data.polygons]; n += len(o.data.vertices)
    tree = BVHTree.FromPolygons(vs, fs); r = random.Random(1)
    eyes = [Vector((x, y, z)) for x in (-6.2, -3, 0, 3, 6.2) for y in (-9.0, -6.5, -3.5, -0.5, 2.2) for z in (0.25, 1.7, 3.6)] + [Vector((x, y, 7)) for x in (-4, 4) for y in (-9, 0)]; gone = kept = 0
    for g in groups:
        for o in GROUPS[g]:
            bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); bad = []; both = o.name.startswith(('Banner', 'Awning')) and not o.name.endswith('pole'); hint = eyes[0]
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
cull(('arch', 'props', 'rock'))
for g in list(GROUPS): GROUPS[g] = [o for o in GROUPS[g] if len(o.data.polygons)]
joined = {}
# how much of its picture a thing gets: more for what stands near the fight
WEIGHT = {'Bed': 0.05, 'High4': 0.7, 'LowB': 0.6, 'Curt': 0.62, 'CurtLow': 0.35, 'CurtB': 0.4, 'Keep': 0.55, 'Wing': 0.45, 'TowerR': 0.6, 'TowerS': 0.6, 'TowerLow': 0.4, 'Watch': 0.45, 'Gate': 1.0, 'Bast': 0.9, 'Door': 1.0, 'Banner': 1.0, 'BannerL': 1.7, 'BannerR': 1.7, 'BannerK': 0.6, 'BannerT': 0.5, 'Stairs': 1.3, 'Cheeks': 1.4, 'Pillars': 1.4, 'Low': 1.2, 'High': 1.4, 'Awning': 1.0, 'Rails': 0.8, 'Stage': 0.7, 'Frame': 1.0, 'Crates': 1.2, 'Boulders': 1.4, 'Bowl': 1.5, 'BowlU': 0.8, 'Lantern': 1.6, 'Scrolls': 1.4, 'RockN': 1.0, 'RockS': 0.8, 'RockF': 0.5, 'RockB': 0.30}
weight = lambda n: next((v for k, v in sorted(WEIGHT.items(), key=lambda i: -len(i[0])) if n.startswith(k)), 1.0)
for g, objs in GROUPS.items():
    if g == 'floor':
        for o in objs:
            if 'Col' not in o.data.color_attributes: a_ = o.data.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER'); a_.data.foreach_set('color', [1.0] * (len(o.data.loops) * 4))
    for o in objs: a_ = o.data.attributes.new('W', 'FLOAT', 'FACE'); a_.data.foreach_set('value', [-1.0 if o.name == 'Medallion' else weight(o.name)] * len(o.data.polygons))
    select(objs, objs[0]); bpy.ops.object.join(); ob = bpy.context.view_layer.objects.active; ob.name = 'LM_' + g; ob.data.name = 'LM_' + g; me = ob.data
    lm = me.uv_layers.new(name='LM'); me.uv_layers.active = lm; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(72 if g == 'rock' else 66), island_margin=0.0012 if g in ('rock', 'arch') else 0.002, area_weight=0.0, correct_aspect=True, scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT'); lm = me.uv_layers['LM']
    W_ = np.empty(len(me.polygons), np.float32); me.attributes['W'].data.foreach_get('value', W_); cnt = np.empty(len(me.polygons), int); me.polygons.foreach_get('loop_total', cnt); W_ = np.repeat(W_, cnt)
    if g != 'floor':
        uv = np.empty(len(me.loops) * 2, np.float32); lm.data.foreach_get('uv', uv); uv = (uv.reshape(-1, 2) * W_[:, None]).astype(np.float32); lm.data.foreach_set('uv', uv.ravel()); me.uv_layers.active = lm
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='AXIS_ALIGNED', scale=True, margin_method='FRACTION', margin=0.0012 if g != 'props' else 0.003, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT'); lm = me.uv_layers['LM']
    if g == 'floor':                                       # seen from above: one piece, nothing lost between the islands
        co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
        if g == 'floor':
            lo_, hi_ = co[:, :2].min(0) - 0.05, co[:, :2].max(0) + 0.05; vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); uv = (co[vi, :2] - lo_) / (hi_ - lo_) * (1, 0.8); d_ = W_ < 0; uv[d_] = (co[vi[d_], :2] - (0, CY)) / 21 + (0.1, 0.905); lm.data.foreach_set('uv', uv.astype(np.float32).ravel())
    joined[g] = ob; log('joined', g, sum(len(p.vertices) - 2 for p in me.polygons))
# everything laid out once: every group is baked from this one file, so the light fits the model
PIMG.pack(); SKY.pack(); joined['rock'].hide_render = True
for i in bpy.data.images: i.use_fake_user = True
state = {'joined': {g: o.name for g, o in joined.items()}, 'high': [o.name for o in HIGH], 'plants': [PL.name, pm.name, PIMG.name, SKY.name], 'materials': MATINFO, 'fires': FIRES, 'lamps': LAMPS, 'sun': SUN[:], 'sky': [SKY0, SKY1]}
json.dump(state, open(os.path.join(FIT, 'ready.json'), 'w')); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(FIT, 'ready.blend'), compress=False); log('ready')
