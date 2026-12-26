# Second half of build_alamut.py: bakes the light of the groups it laid out (fit/ready.blend) and writes arena.glb, arena.json, plants.webp, sky.jpg and tex/.
#
#   blender -b --factory-startup -P scripts/blender/bake_alamut.py -- <art_dir> <out_dir> <samples> [floor,arch,rock,props,glb]
#
# Several runs may bake one group each at the same time.
import bpy, os, sys, json, time, shutil
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:]
ART, OUT, SAMPLES = os.path.abspath(argv[0]), os.path.abspath(argv[1]), int(argv[2]); ONLY = argv[3].split(',') if len(argv) > 3 else None
FIT, TEX = os.path.join(ART, 'fit'), os.path.join(ART, 'tex'); os.makedirs(os.path.join(OUT, 'tex'), exist_ok=True); T0 = time.time()
def log(*a): print('ARENA %6.1f' % (time.time() - T0), *a, flush=True)
bpy.ops.wm.open_mainfile(filepath=os.path.join(FIT, 'ready.blend')); scene = bpy.context.scene; S = json.load(open(os.path.join(FIT, 'ready.json'))); D = bpy.data
joined = {g: D.objects[n] for g, n in S['joined'].items()}; HIGH = [D.objects[n] for n in S['high']]; PL = D.objects[S['plants'][0]]; pm = D.materials[S['plants'][1]]; PIMG, SKY = D.images[S['plants'][2]], D.images[S['plants'][3]]
MATINFO, FIRES, LAMPS, SUN, (SKY0, SKY1) = S['materials'], S['fires'], S['lamps'], S['sun'], S['sky']
LM_SCALE = 4.0
KIND = {'floor': 'lm', 'arch': 'lm', 'props': 'full', 'rock': 'full'}
SIZES = {'floor': 4096, 'arch': 4096, 'props': 2048, 'rock': 4096}; KEEP = {'floor': 2048, 'arch': 2048, 'props': 1024, 'rock': 2048}
scene.cycles.samples = SAMPLES
def select(objs, active):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = active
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
    if g == 'rock':
        for a_ in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_shadow'): setattr(ob, a_, False)
        m = bpy.data.materials.new('T'); m.use_nodes = True; n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n; ob.data.materials.clear(); ob.data.materials.append(m)
        for h in HIGH: h.hide_render = False
        select(HIGH + [ob], ob); bpy.ops.object.bake(type='COMBINED', use_selected_to_active=True, cage_extrusion=0.30, max_ray_distance=0.9, margin=10, use_clear=True)
    elif KIND[g] == 'lm': select([ob], ob); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=10, use_clear=True)
    else: select([ob], ob); bpy.ops.object.bake(type='COMBINED', margin=10, use_clear=True)
    px = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(size, size, 4)[..., :3]
    if KIND[g] == 'lm':                                              # the age of the stone, laid over the light
        for m in {s.material for s in ob.material_slots if s.material}:
            nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Emission Strength'].default_value = 1; b.inputs['Emission Color'].default_value = (1, 1, 1, 1); b.inputs['Base Color'].default_value = (0, 0, 0, 1); [nt.links.remove(l) for l in list(b.inputs['Base Color'].links)]
            if 'STAIN' in nt.nodes: nt.links.new(nt.nodes['STAIN'].outputs[0], b.inputs['Emission Color'])
        n_ = scene.cycles.samples; scene.cycles.samples = 12; bpy.ops.object.bake(type='EMIT', margin=10, use_clear=True); scene.cycles.samples = n_; q = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(q); px = px * q.reshape(size, size, 4)[..., :3]
    if KIND[g] == 'full': top = np.maximum(px.max(-1, keepdims=True), 1e-6); px = px * np.where(top > 0.6, 0.6 + 0.55 * (1 - np.exp(-(top - 0.6) / 0.55)), top) / top          # what glows keeps its colour instead of burning out to white
    k = size // KEEP[g]; s = KEEP[g]
    if k > 1: px = px.reshape(s, k, s, k, 3).mean((1, 3))
    save(srgb(np.clip(px / LM_SCALE, 0, 1)), s, os.path.join(OUT, f'lm_{g}.jpg')); log('baked', g, '%.0fs' % (time.time() - t), 'mean', px.mean().round(3), 'max', px.max().round(2))
# the others see the light copies with a plain stone, the picture is taken from the fine ones
joined['rock'].hide_render = True
todo = [g for g in joined if not ONLY or g in ONLY]
for g in [g for g in todo if KIND[g] == 'full']:
    if g == 'rock': joined[g].hide_render = False
    bake(g)
if any(KIND[g] == 'lm' for g in todo):
    joined['rock'].hide_render = True
    for m in bpy.data.materials:
        if m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type == 'BSDF_PRINCIPLED': n.inputs['Metallic'].default_value = 0.0
    for g in [g for g in sorted(todo) if KIND[g] == 'lm']: bake(g)
if ONLY and 'glb' not in ONLY: sys.exit(0)

# ---------------------------------------------------------------- the model and the small files
log('export')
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
PIMG.file_format = 'WEBP'; PIMG.save(filepath=os.path.join(OUT, 'plants.webp'), quality=88); SKY.file_format = 'JPEG'; SKY.save(filepath=os.path.join(OUT, 'sky.jpg'), quality=84)
json.dump({'lmScale': LM_SCALE, 'kind': {**KIND, 'plants': 'cards'}, 'cards': 0.76, 'sky': {'low': SKY0, 'high': SKY1, 'span': 180, 'glow': [282, 0.55], 'radius': 82, 'gain': 1.0}, 'bird': True, 'lamps': [{'x': round(x, 3), 'y': round(z, 3), 'z': round(y, 3), 'k': round(k, 3)} for (x, y, z, k) in LAMPS], 'fires': [{'x': round(x, 3), 'y': round(z, 3), 'z': round(y, 3), 'k': round(k, 3)} for (x, y, z, k) in FIRES], 'materials': info, 'sun': [SUN[0], SUN[2], SUN[1]]}, open(os.path.join(OUT, 'arena.json'), 'w'), indent=1)
log('done')
