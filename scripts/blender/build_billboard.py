# The billboard behind the fighters: a dark steel frame with cyan light strips on two legs, after the owner's picture.
#
#   blender -b --factory-startup -P scripts/blender/build_billboard.py -- games/duel/assets/billboards/neon.glb [preview.png]
#
# Any other billboard works the same way (games/duel/billboard.js): a GLB with one mesh called `screen`, a flat 16:9 rectangle with UVs from 0 to 1
# that shows the ad. The rest is drawn as it is. The game makes the screen as wide as the arena wants and stands the lowest point of the model on the
# floor, so the legs decide how high the screen is: its bottom at the fighters' chests, its top between their heads and the health bars.
#
# Blender axes as in the arenas: X = along the fight, Y = depth (away from the camera), Z = up. The origin is the middle of the screen's bottom edge.
import bpy, bmesh, math, os, sys

argv = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(argv[0])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
W, H = 3.2, 1.8                              # the screen
FLOOR = -1.45                                # the ground under it

def material(name, color, metal=0.0, rough=0.5, glow=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if glow: b.inputs['Emission Color'].default_value = (*color, 1); b.inputs['Emission Strength'].default_value = glow
    return m
STEEL = material('steel', (0.050, 0.062, 0.085), 0.25, 0.72)
EDGE = material('edge', (0.13, 0.155, 0.20), 0.30, 0.74)      # dull: the light behind the fighters would make mirrors of the feet
NEON = material('neon', (0.05, 0.62, 1.0), 0, 0.5, 1.0)
SCREEN = material('screen', (0.02, 0.03, 0.05), 0, 0.4)
parts = []

def solid(outline, y0, y1, mat, bevel=0.0):
    """A plate: outline in X and Z, from depth y0 to y1"""
    bm = bmesh.new()
    front = [bm.verts.new((x, y0, z)) for x, z in outline]; back = [bm.verts.new((x, y1, z)) for x, z in outline]
    bm.faces.new(front); bm.faces.new(back[::-1])
    for i in range(len(outline)): j = (i + 1) % len(outline); bm.faces.new((front[j], front[i], back[i], back[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, profile=0.6, affect='EDGES')
    me = bpy.data.meshes.new('part'); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    ob = bpy.data.objects.new('part', me); scene.collection.objects.link(ob); parts.append(ob); return ob
def box(x0, x1, z0, z1, y0, y1, mat, bevel=0.0): return solid([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], y0, y1, mat, bevel)
def cut(x, z, c): return [(-x + c, z[0]), (x - c, z[0]), (x, z[0] + c), (x, z[1] - c), (x - c, z[1]), (-x + c, z[1]), (-x, z[1] - c), (-x, z[0] + c)]

# ---- the frame: four bars round the screen with cut corners, a closed back
F, X = 0.13, W / 2
solid(cut(X + F, (-F, H + F), 0.16), 0.03, 0.24, STEEL, 0.012)                                      # back plate
box(-X - 0.02, X + 0.02, H, H + F - 0.01, -0.10, 0.05, STEEL, 0.014); box(-X - 0.02, X + 0.02, -F + 0.01, 0, -0.10, 0.05, STEEL, 0.014)
for s in (-1, 1):
    a, b = sorted((s * X, s * (X + F - 0.01))); box(a, b, 0.05, H - 0.05, -0.10, 0.05, STEEL, 0.014)
    # corners: a lighter clamp over each, as on a stage screen
    for z0, z1, t in ((H - 0.30, H + F + 0.03, 1), (-F - 0.03, 0.30, -1)):
        x0, x1, c = s * (X + 0.012), s * (X + F + 0.04), 0.10
        ends = [(x0, z0), (x1, z0), (x1, z1 - c), (x1 - s * c, z1), (x1 - s * 0.46, z1), (x1 - s * 0.40, z1 - F - 0.015), (x0, z1 - F - 0.015)] if t > 0 else \
               [(x0, z1), (x1, z1), (x1, z0 + c), (x1 - s * c, z0), (x1 - s * 0.46, z0), (x1 - s * 0.40, z0 + F + 0.015), (x0, z0 + F + 0.015)]
        solid(ends, -0.135, 0.26, EDGE, 0.010)
    # light: a short strip on every clamp and one on each side
    for z in (0.16, H - 0.16): a, b = sorted((s * (X + 0.075), s * (X + 0.105))); box(a, b, z - 0.11, z + 0.11, -0.150, -0.12, NEON)
    a, b = sorted((s * (X + 0.052), s * (X + 0.074))); box(a, b, 0.52, H - 0.52, -0.112, -0.09, NEON)
    # legs: a collar under the frame, a post with two strips of light, and a heavy foot on the ground
    lx = s * 0.98
    solid([(lx - 0.26, -F + 0.01), (lx + 0.26, -F + 0.01), (lx + 0.15, -0.44), (lx - 0.15, -0.44)], -0.07, 0.25, EDGE, 0.012)
    box(lx - 0.12, lx + 0.12, FLOOR + 0.05, -0.42, -0.02, 0.20, STEEL, 0.012)
    box(lx - 0.085, lx - 0.055, FLOOR + 0.34, -0.52, -0.032, 0.0, NEON); box(lx + 0.055, lx + 0.085, FLOOR + 0.34, -0.52, -0.032, 0.0, NEON)
    solid([(lx - 0.36, FLOOR), (lx + 0.36, FLOOR), (lx + 0.36, FLOOR + 0.06), (lx + 0.28, FLOOR + 0.11), (lx - 0.28, FLOOR + 0.11), (lx - 0.36, FLOOR + 0.06)], -0.34, 0.52, EDGE, 0.012)
    solid([(lx - 0.24, FLOOR + 0.10), (lx + 0.24, FLOOR + 0.10), (lx + 0.14, FLOOR + 0.28), (lx - 0.14, FLOOR + 0.28)], -0.10, 0.28, STEEL, 0.012)
    box(lx - 0.22, lx + 0.22, FLOOR + 0.040, FLOOR + 0.062, -0.352, -0.33, NEON)
for x in (-0.72, 0.72):
    box(x - 0.26, x + 0.26, H + 0.055, H + 0.080, -0.112, -0.09, NEON); box(x - 0.26, x + 0.26, -0.080, -0.055, -0.112, -0.09, NEON)
box(-0.30, 0.30, H + 0.02, H + F + 0.045, -0.125, 0.10, EDGE, 0.012)                                 # the middle of the top, with its lamp
box(-0.16, 0.16, H + 0.075, H + 0.10, -0.137, -0.11, NEON)
for z in (0.35, 0.9, 1.45): box(-1.2, 1.2, z - 0.04, z + 0.04, 0.23, 0.29, EDGE, 0.01)              # ribs on the back

bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); frame = parts[0]; frame.name = 'frame'
for p in frame.data.polygons: p.use_smooth = False

me = bpy.data.meshes.new('screen')
me.from_pydata([(-X, -0.02, 0), (X, -0.02, 0), (X, -0.02, H), (-X, -0.02, H)], [], [(0, 1, 2, 3)]); me.materials.append(SCREEN)
uv = me.uv_layers.new(name='UVMap')
for loop, co in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))): loop.uv = co
screen = bpy.data.objects.new('screen', me); scene.collection.objects.link(screen); screen.select_set(True)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_format='GLB', export_materials='EXPORT', export_texcoords=True, export_normals=True)
print('BILLBOARD', os.path.getsize(OUT), 'bytes,', sum(len(p.vertices) - 2 for p in frame.data.polygons), 'triangles')

if len(argv) > 1:
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam
    cam.location = (1.8, -6.6, 0.6); cam.rotation_euler = (math.radians(88), 0, math.radians(16)); cam.data.lens = 38
    for loc, e, c in (((-3, -5, 5), 500, (1, 0.8, 0.6)), ((4, -4, 2), 250, (0.6, 0.7, 1))):
        l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); l.data.energy = e; l.data.color = c; l.data.size = 3; l.location = loc; scene.collection.objects.link(l)
        l.rotation_euler = (-l.location).to_track_quat('-Z', 'Y').to_euler()
    scene.world = bpy.data.worlds.new('w'); scene.world.color = (0.05, 0.05, 0.07)
    scene.render.engine = 'CYCLES'; scene.cycles.samples = 24; scene.render.resolution_x, scene.render.resolution_y = 960, 640; scene.render.filepath = os.path.abspath(argv[1]); bpy.ops.render.render(write_still=True)
