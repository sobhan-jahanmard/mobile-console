# The banner with the ad that two fighters hold (games/duel/billboard.js): a cloth between two poles.
#   blender -b --factory-startup -P scripts/blender/build_banner.py -- games/duel/assets/billboards/banner.glb [preview.png]
#
# A billboard is a .glb with a mesh `screen` (UVs from 0 to 1) that shows the ad; the rest is drawn as it is and stands with its lowest point on the
# floor. If it has the points `pole_l` and `pole_r` (left and right in the picture, on the ground), a fighter stands at each and holds it there; then
# the screen is cloth, and the game lets it move. Its sizes are metres in the arena.
#
# Blender axes: X = along the fight, Y = depth (away from the camera), Z = up. The origin is on the ground, in the middle.
import bpy, math, os, sys

argv = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(argv[0])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
W, H, LOW = 2.24, 1.26, 1.07                 # the ad, and how high it hangs
POLE, TALL = 1.27, 2.50                      # a hand fits between the pole and the cloth
HEM = 0.045

def material(name, color, metal=0.0, rough=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    return m
WOOD = material('wood', (0.115, 0.050, 0.022), 0, 0.58)
GOLD = material('gold', (0.80, 0.50, 0.16), 0.85, 0.36)
ROPE = material('rope', (0.56, 0.36, 0.13), 0, 0.8)
parts = []

def lathe(x, profile, mat, n=14, y=0.0):
    """turned round a standing axis: (height, radius) from the bottom up"""
    v = [(x + math.cos(i / n * math.tau) * r, y + math.sin(i / n * math.tau) * r, z) for z, r in profile for i in range(n)]
    f = [(a * n + i, a * n + (i + 1) % n, (a + 1) * n + (i + 1) % n, (a + 1) * n + i) for a in range(len(profile) - 1) for i in range(n)]
    return put(v, f + [tuple(range(n))[::-1], tuple((len(profile) - 1) * n + i for i in range(n))], mat)
def tube(points, r, mat, n=8):
    from mathutils import Vector
    p = [Vector(q) for q in points]; v = []; f = []
    for i, q in enumerate(p):
        d = (p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]).normalized(); a = d.cross(Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0))).normalized(); b = d.cross(a)
        v += [q + (a * math.cos(k / n * math.tau) + b * math.sin(k / n * math.tau)) * r for k in range(n)]
    for i in range(len(p) - 1): f += [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for k in range(n)]
    return put(v, f, mat)
def put(v, f, mat, smooth=True):
    me = bpy.data.meshes.new('part'); me.from_pydata([tuple(q) for q in v], [], f); me.materials.append(mat); me.validate()
    for p in me.polygons: p.use_smooth = smooth
    ob = bpy.data.objects.new('part', me); scene.collection.objects.link(ob); parts.append(ob); return ob

for s in (-1, 1):
    x = s * POLE
    lathe(x, [(0.0, 0.010), (0.05, 0.026), (0.10, 0.030), (0.105, 0.022)], GOLD)                      # shoe
    lathe(x, [(0.10, 0.0215), (TALL - 0.16, 0.0195)], WOOD)
    for z in (0.62, 1.02, 1.62): lathe(x, [(z - 0.022, 0.021), (z - 0.016, 0.027), (z + 0.016, 0.027), (z + 0.022, 0.021)], GOLD)
    # the head: a collar, a ball and a leaf-shaped point
    lathe(x, [(TALL - 0.17, 0.020), (TALL - 0.155, 0.036), (TALL - 0.14, 0.022), (TALL - 0.12, 0.034), (TALL - 0.095, 0.040), (TALL - 0.07, 0.030), (TALL - 0.055, 0.016), (TALL + 0.0, 0.031), (TALL + 0.05, 0.020), (TALL + 0.11, 0.002)], GOLD)
    # ropes tie the cloth to the pole; none where the hand is
    for z in (LOW + 0.03, LOW + 0.52, LOW + 0.78, LOW + 1.02, LOW + H - 0.03):
        ring = [(x + math.cos(a) * 0.028, math.sin(a) * 0.028, z) for a in [k / 10 * math.tau for k in range(11)]]; tube(ring, 0.007, ROPE, 6)
        tube([(x - s * 0.026, 0, z), (s * (W / 2 + HEM * 0.5), 0.004, z)], 0.007, ROPE, 6)
    # tassels under the heads
    for dy in (-0.03,):
        lathe(x + s * 0.035, [(TALL - 0.42, 0.024), (TALL - 0.30, 0.017), (TALL - 0.285, 0.020), (TALL - 0.265, 0.018), (TALL - 0.255, 0.006)], ROPE, 10, dy)
        tube([(x + s * 0.035, dy, TALL - 0.26), (x + s * 0.03, dy * 0.9, TALL - 0.20), (x, -0.024, TALL - 0.15)], 0.005, ROPE, 6)

bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); frame = parts[0]; frame.name = 'poles'

# The cloth. Its hem and fringe are a mesh of their own, `hem`, with UVs that go on beyond 0 and 1: so the game moves both as one piece
CLOTH = material('screen', (0.02, 0.03, 0.05), 0, 0.8); TRIM = material('hem', (0.86, 0.60, 0.22), 0, 0.7)
def sheet(name, xs, zs, mat, keep=lambda i, j: True, y=0.0):
    me = bpy.data.meshes.new(name); n = len(xs)
    v = [(x, y, z) for z in zs for x in xs]; f = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(len(zs) - 1) for i in range(n - 1) if keep(i, j)]
    me.from_pydata(v, [], f); me.materials.append(mat); uv = me.uv_layers.new(name='UVMap')
    for loop in me.loops: q = me.vertices[loop.vertex_index].co; uv.data[loop.index].uv = ((q.x + W / 2) / W, (q.z - LOW) / H)
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me); scene.collection.objects.link(ob); return ob
NX, NZ = 32, 12
xs = [-W / 2 + W * i / NX for i in range(NX + 1)]; zs = [LOW + H * j / NZ for j in range(NZ + 1)]
screen = sheet('screen', xs, zs, CLOTH)
XS = [-W / 2 - HEM, *xs, W / 2 + HEM]; ZS = [LOW - HEM, *zs, LOW + H + HEM]
hem = sheet('hem', XS, ZS, TRIM, lambda i, j: i in (0, NX + 1) or j in (0, NZ + 1))
# the fringe: narrow tongues along the lower hem
me = hem.data; import bmesh
bm = bmesh.new(); bm.from_mesh(me); layer = bm.loops.layers.uv.active; N = 72; z0 = LOW - HEM
for i in range(N):
    a = -W / 2 - HEM + (W + 2 * HEM) * i / N; b = a + (W + 2 * HEM) / N * 0.72; z1 = z0 - 0.075 - 0.008 * (i * 7 % 3)
    f = bm.faces.new([bm.verts.new(q) for q in ((a + 0.004, 0, z1), (b - 0.004, 0, z1), (b, 0, z0 + 0.002), (a, 0, z0 + 0.002))])
    for l in f.loops: l[layer].uv = ((l.vert.co.x + W / 2) / W, (l.vert.co.z - LOW) / H)
bm.to_mesh(me); bm.free()

for s, name in ((-1, 'pole_l'), (1, 'pole_r')):
    e = bpy.data.objects.new(name, None); e.location = (s * POLE, 0, 0); scene.collection.objects.link(e); e.select_set(True)
for o in (frame, screen, hem): o.select_set(True)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_format='GLB', export_materials='EXPORT', export_texcoords=True, export_normals=True)
print('BANNER', os.path.getsize(OUT), 'bytes,', sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in (frame, screen, hem)), 'triangles')
