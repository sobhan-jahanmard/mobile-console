# The fighters who are not in the match hold the banner with the ad (games/duel/holders.js). A whole fighter costs a phone about 80 MB, so each of
# them has a light copy for this: a fifth of the triangles, small pictures, and two movements of his own, standing and holding a pole.
#
#   blender -b --factory-startup -P scripts/blender/build_holders.py -- <fighter> <out.glb> [preview.png]
#
# All fighters have the same skeleton, so one pose fits everybody. The clips: `left`, the pole is in his left hand, and `right`. The middle of the pole
# is at GRIP from the point between his feet (metres of the skeleton; games/duel/holders.js has the same numbers).
# Blender axes: X = his left, -Y = where he looks, Z = up. Run it again after the look of a fighter changed.
import bpy, sys, math
from mathutils import Vector, Matrix, Quaternion

WHO, OUT, *more = sys.argv[sys.argv.index('--') + 1:]
DIR = 'games/duel/assets/'
FILE = {'ember': 'models/azar/azar.glb', 'frost': 'models/frost/frost.glb', 'shadow': 'models/shadow/shadow.glb'}.get(WHO, f'{WHO}/{WHO}.glb')
LEAVE = ('Azar_Sword', 'Azar_Blade')                 # what he only draws in a fight; the sword on his back stays
GRIP = (0.50, -0.27, 1.30)                           # to his side, in front of him, height of the hand
SECONDS, FPS, STEP = 5.6, 30, 6
BUDGET = {'body': 8500, 'skin': 4200, 'hair': 5200}  # triangles

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene; scene.render.fps = FPS; scene.frame_start = 0; scene.frame_end = round(SECONDS * FPS / STEP) * STEP
bpy.ops.import_scene.gltf(filepath=DIR + FILE, merge_vertices=True)      # seams would tear open
rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
worn = [o for o in bpy.data.objects if o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers) and o.name not in LEAVE]
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o not in worn: bpy.data.objects.remove(o, do_unlink=True)
for o in list(bpy.data.objects):                     # the empty holders of the weapons
    if o.type == 'EMPTY' and not o.children: bpy.data.objects.remove(o, do_unlink=True)

# ---------------------------------------------------------------- lighter
kind = lambda o: 'hair' if any(k in o.name for k in ('Hair', 'Locks')) else 'skin' if any(k in o.name for k in ('Skin', 'Head')) else 'body'
count = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
groups = {}
for o in worn: groups.setdefault(kind(o), []).append(o)
for k, list_ in groups.items():
    ratio = min(1, BUDGET[k] / sum(count(o) for o in list_))
    for o in list_:
        bpy.context.view_layer.objects.active = o
        m = o.modifiers.new('less', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True
        bpy.ops.object.modifier_move_to_index(modifier='less', index=0); bpy.ops.object.modifier_apply(modifier='less')
total = sum(count(o) for o in worn)

for mat in {s.material for o in worn for s in o.material_slots if s.material}:
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    base = {l.from_node.image for l in mat.node_tree.links if l.from_node.type == 'TEX_IMAGE' and l.to_socket.name == 'Base Color'}
    for n in mat.node_tree.nodes:
        if n.type != 'TEX_IMAGE' or not n.image: continue
        i, most = n.image, 1024 if n.image in base and 'Body' in mat.name else 512
        w, h = i.size
        if max(w, h) > most: i.scale(round(w * most / max(w, h)), round(h * most / max(w, h)))

# ---------------------------------------------------------------- the pose
P = rig.pose.bones
for b in P: b.rotation_mode = 'QUATERNION'
rest = {b.name: b.bone.matrix_local.copy() for b in P}
spot = lambda n: P[n].matrix.translation.copy()
fresh = bpy.context.view_layer.update

def turn(name, q):
    """turns a bone round its own joint, q in the space of the armature"""
    m = P[name].matrix.copy(); at = m.translation.copy()
    P[name].matrix = Matrix.Translation(at) @ q.to_matrix().to_4x4() @ Matrix.Translation(-at) @ m; fresh()
def aim(name, child, to): turn(name, (spot(child) - spot(name)).rotation_difference(to))
def reach(upper, lower, end, goal, bend):
    """two bones to a goal, the middle joint towards `bend`"""
    a = spot(upper); u = (rest[lower].translation - rest[upper].translation).length; l = (rest[end].translation - rest[lower].translation).length
    d = goal - a; n = min(d.length, (u + l) * 0.9995); d.normalize()
    side = (bend - d * bend.dot(d)).normalized(); c = (u * u + n * n - l * l) / (2 * u * n)
    aim(upper, lower, d * c + side * math.sqrt(max(0, 1 - c * c))); aim(lower, end, goal - spot(lower))
def frame(fingers, palm):
    f = fingers.normalized(); p = (palm - f * palm.dot(f)).normalized(); return Matrix((f, p, f.cross(p))).transposed()
def hand(s, fingers, palm):
    """the hand lies so: its fingers point there, its palm looks there"""
    at = lambda n: rest[f'{n}_{s}'].translation
    f = at('middle_01') - at('hand'); across = at('index_01') - at('pinky_01'); p = f.cross(across) * (1 if s == 'l' else -1)
    m = frame(fingers, palm) @ frame(f, p).transposed() @ rest[f'hand_{s}'].to_3x3()
    P[f'hand_{s}'].matrix = Matrix.Translation(spot(f'hand_{s}')) @ m.to_4x4(); fresh()
def curl(s, angles, thumb):
    across = (spot(f'index_01_{s}') - spot(f'pinky_01_{s}')).normalized() * (-1 if s == 'l' else 1)
    for finger in ('index', 'middle', 'ring', 'pinky'):
        for i, a in enumerate(angles): turn(f'{finger}_0{i + 1}_{s}', Quaternion(across, math.radians(a)))
    along = (spot(f'middle_01_{s}') - spot(f'hand_{s}')).normalized() * (1 if s == 'l' else -1)
    for i, a in enumerate(thumb): turn(f'thumb_0{i + 1}_{s}', Quaternion(along, math.radians(a)))

def stand(side, t):
    """side: 1, the pole is in his left hand, or -1 · t: 0 to 1, once round"""
    w = lambda n, late=0.0: math.sin(math.tau * (n * t + late))
    for b in P: b.matrix_basis = Matrix.Identity(4)
    fresh()
    g, o = ('l', 'r') if side > 0 else ('r', 'l'); X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
    breath = 0.5 + 0.5 * w(2)
    # The weight is on the leg away from the pole
    m = P['pelvis'].matrix.copy(); m.translation += Vector((-side * (0.030 + 0.010 * w(1)), 0.01, -0.022)); P['pelvis'].matrix = m; fresh()
    turn('pelvis', Quaternion(Y, side * math.radians(1.6)))
    for s, k in (('l', 1), ('r', -1)):
        ankle = rest[f'foot_{s}'].translation + Vector((k * (0.075 if s == g else 0.045), -0.06 if s == g else 0.02, 0))
        reach(f'thigh_{s}', f'calf_{s}', f'foot_{s}', ankle, Vector((k * 0.35, -1, 0)))
        q = rest[f'foot_{s}'].to_3x3(); P[f'foot_{s}'].matrix = Matrix.Translation(spot(f'foot_{s}')) @ (Matrix.Rotation(k * math.radians(16), 3, 'Z') @ q).to_4x4(); fresh()
    # A straight back, the chest breathes
    turn('spine_01', Quaternion(Y, -side * math.radians(1.6 + 0.5 * w(1)))); turn('spine_02', Quaternion(X, math.radians(0.8 + 1.1 * breath))); turn('spine_03', Quaternion(X, math.radians(0.8 + 1.4 * breath)))
    turn('neck_01', Quaternion(X, math.radians(-1.0 - 1.6 * breath))); turn('head', Quaternion(Z, math.radians(2.5 * w(1, 0.2))) @ Quaternion(X, math.radians(-1.0 - 1.0 * breath)))
    for s, k in (('l', 1), ('r', -1)): turn(f'clavicle_{s}', Quaternion(Y, -k * math.radians(1.4 * breath - (0 if s == g else 2.5))))
    # The hand on the pole: the pole stands still, so the arm gives way to the breath
    fingers, palm = Vector((side * 0.62, -0.78, 0.10)), Vector((-side * 0.78, -0.62, 0)); f, p = fingers.normalized(), palm.normalized()
    wrist = Vector((side * GRIP[0], GRIP[1], GRIP[2])) - f * 0.088 - p * 0.040
    reach(f'upperarm_{g}', f'lowerarm_{g}', f'hand_{g}', wrist, Vector((side * 0.55, 0.45, -1)))
    hand(g, fingers, palm); curl(g, (58, 72, 44), (18, 26, 22))
    # The other arm hangs, away from the cloth
    aim(f'upperarm_{o}', f'lowerarm_{o}', Vector((-side * (0.40 + 0.012 * breath), 0.06, -1))); aim(f'lowerarm_{o}', f'hand_{o}', Vector((-side * 0.20, -0.30 - 0.02 * w(1), -1)))
    hand(o, Vector((-side * 0.10, -0.24, -1)), Vector((side * 1, 0.25, 0))); curl(o, (30, 38, 24), (8, 10, 8))
    # What hangs and what lives by itself
    for n in P.keys():
        late = (hash_(n) % 100) / 100
        if n.startswith(('skirt_', 'sash_')): turn(n, Quaternion(X, math.radians(0.9 * w(1, late))) @ Quaternion(Y, math.radians(0.7 * w(1, late + 0.3))))
        elif n.startswith('snake_') and n[-1].isdigit(): i = int(n[-1]); turn(n, Quaternion(Z, math.radians(3.4 * w(1, i * 0.13 + (0.4 if '_r_' in n else 0)))) @ Quaternion(X, math.radians(2.2 * w(2, i * 0.11))))
def hash_(n): return sum(ord(c) * (i + 3) for i, c in enumerate(n[:7]))

bpy.context.view_layer.objects.active = rig
rig.animation_data_create()
for side, name in ((1, 'left'), (-1, 'right')):
    a = bpy.data.actions.new(name); a.use_fake_user = True; rig.animation_data.action = a
    last = {}
    for f in range(0, scene.frame_end + 1, STEP):
        scene.frame_set(f); stand(side, f / scene.frame_end)
        for b in P:
            q = b.rotation_quaternion
            if b.name in last and q.dot(last[b.name]) < 0: b.rotation_quaternion = q = -q
            last[b.name] = q.copy()
            b.keyframe_insert('rotation_quaternion', frame=f)
            if b.name == 'pelvis': b.keyframe_insert('location', frame=f)

if more:
    rig.animation_data.action = bpy.data.actions['left']; scene.frame_set(0)
    scene.render.engine = 'BLENDER_WORKBENCH'; scene.display.shading.color_type = 'SINGLE'; scene.display.shading.show_cavity = True; scene.render.film_transparent = False
    pole = bpy.ops.mesh.primitive_cylinder_add(radius=0.02, depth=2.5, location=(GRIP[0], GRIP[1], 1.25)); pole = bpy.context.object
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); scene.collection.objects.link(co); scene.camera = co; cam.type = 'ORTHO'; cam.ortho_scale = 2.4
    scene.render.resolution_x = 700; scene.render.resolution_y = 900
    for i, a in enumerate((0, 0.9)):
        co.location = (0.1 + math.sin(a) * 8, -math.cos(a) * 8, 1.1); co.rotation_euler = (math.pi / 2, 0, a); scene.render.filepath = more[0].replace('.png', f'{i}.png'); bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(pole, do_unlink=True); bpy.data.objects.remove(co, do_unlink=True)

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_image_format='WEBP', export_image_quality=80, export_tangents=False, export_influence_nb=4,
    export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_step=STEP, export_optimize_animation_size=True, export_anim_slide_to_zero=True, export_morph=False)
import os
print(f'HOLDER {WHO} {os.path.getsize(OUT)} bytes, {total} triangles')
