# میدان «نبرد عناصر»: حیاط معبد آتش. ساخت + نورپردازی + bake با Cycles + خروجی glb برای Babylon.
#
#   blender -b --factory-startup -P scripts/blender/build_arena.py -- <assets_dir> <out_dir> [preview|bake] [samples]
#
# assets_dir: بافت‌ها و مدل‌های CC0 از Poly Haven (tex/<name>/Diffuse.jpg ، nor_gl ، Rough ؛ mod/<name>/*.gltf)
# preview: فقط یه رندر از دید دوربین بازی (out_dir/preview.png) ، bake: نور رو داخل بافت‌ها می‌پزه و arena.glb می‌سازه.
#
# مختصات Blender: X = محور مبارزه (چپ/راست)، Y = عمق (دور از دوربین)، Z = بالا. مبارزها روی y = 0 ان.
# دوربین بازی حدوداً در (0, -6.5, 1.72) و رو به (0, 0, 1.12) ـه. نور براق (خیسی زمین) از دید همین دوربین پخته می‌شه.

import bpy, bmesh, math, os, sys, random, json, time
from mathutils import Vector, Matrix, Euler

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ASSETS = argv[0]
OUT = argv[1]
MODE = argv[2] if len(argv) > 2 else 'preview'
SAMPLES = int(argv[3]) if len(argv) > 3 else 96
os.makedirs(OUT, exist_ok=True)
T0 = time.time()
def log(*a): print('ARENA %6.1f' % (time.time() - T0), *a, flush=True)
rnd = random.Random(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'

# ---------------------------------------------------------------- مواد
MATINFO = {}   # تنظیمات هر ماده برای ساختن دوباره‌اش در Babylon (arena.json)
def tex_node(nt, path, colorspace='sRGB'):
    n = nt.nodes.new('ShaderNodeTexImage')
    n.image = bpy.data.images.load(path, check_existing=True)
    n.image.colorspace_settings.name = colorspace
    return n

def pbr(name, tex, scale=1.0, tint=None, rough_mul=1.0, rough_add=0.0, bump=1.0, wet=None):
    """بافت Poly Haven با مختصات جهانی (UV به متر؛ scale = چند متر برای یک تکرار)"""
    m = bpy.data.materials.new(name)
    MATINFO[name] = {'tex': tex, 'scale': scale, 'tint': tint or (1, 1, 1), 'rough_mul': rough_mul, 'rough_add': rough_add, 'bump': bump, 'wet': bool(wet)}
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    d = os.path.join(ASSETS, 'tex', tex)
    uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / scale, 1 / scale, 1)
    nt.links.new(uv.outputs['UV'], mp.inputs['Vector'])
    col = tex_node(nt, os.path.join(d, 'Diffuse.jpg'))
    nt.links.new(mp.outputs['Vector'], col.inputs['Vector'])
    c = col.outputs['Color']
    if tint:
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        mix.inputs['B'].default_value = (*tint, 1)
        nt.links.new(c, mix.inputs['A']); c = mix.outputs['Result']
    nt.links.new(c, bsdf.inputs['Base Color'])
    rp = os.path.join(d, 'Rough.jpg')
    if os.path.exists(rp):
        r = tex_node(nt, rp, 'Non-Color')
        nt.links.new(mp.outputs['Vector'], r.inputs['Vector'])
        mth = nt.nodes.new('ShaderNodeMath'); mth.operation = 'MULTIPLY_ADD'
        mth.inputs[1].default_value = rough_mul; mth.inputs[2].default_value = rough_add
        nt.links.new(r.outputs['Color'], mth.inputs[0])
        out = mth.outputs[0]
        if wet:
            # خیسی: جاهای گود (روشن‌تر در نقشه‌ی زبری = زبرتر نیستن) با نویز بزرگ صاف‌تر می‌شن
            nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = wet
            ramp = nt.nodes.new('ShaderNodeMapRange')
            ramp.inputs['From Min'].default_value = 0.45; ramp.inputs['From Max'].default_value = 0.6
            ramp.inputs['To Min'].default_value = 1.0; ramp.inputs['To Max'].default_value = 0.12
            nt.links.new(nz.outputs['Fac'], ramp.inputs['Value'])
            mm = nt.nodes.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'
            nt.links.new(out, mm.inputs[0]); nt.links.new(ramp.outputs[0], mm.inputs[1])
            out = mm.outputs[0]
        nt.links.new(out, bsdf.inputs['Roughness'])
    np_ = os.path.join(d, 'nor_gl.jpg')
    if os.path.exists(np_):
        n = tex_node(nt, np_, 'Non-Color')
        nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = bump
        nt.links.new(n.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    return m

def flat(name, color, rough=0.5, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.new(name)
    MATINFO[name] = {'color': color, 'rough': rough, 'metal': metal, 'emit': emit or (0, 0, 0), 'strength': strength}
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = strength
    return m

def coin_mound_mat():
    """تپه‌ی سکه: طلای زبرتر با برجستگی سلولی (هر سلول یه سکه)"""
    m = flat('M_CoinMound', (0.95, 0.52, 0.1), 0.42, 1.0)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 26
    vo.feature = 'DISTANCE_TO_EDGE'
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.7; bump.inputs['Distance'].default_value = 0.02
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Max'].default_value = 0.08
    nt.links.new(vo.outputs['Distance'], mr.inputs['Value']); nt.links.new(mr.outputs[0], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    dk = nt.nodes.new('ShaderNodeMix'); dk.data_type = 'RGBA'
    dk.inputs['A'].default_value = (0.3, 0.14, 0.02, 1); dk.inputs['B'].default_value = (1.0, 0.6, 0.14, 1)
    nt.links.new(mr.outputs[0], dk.inputs['Factor']); nt.links.new(dk.outputs['Result'], b.inputs['Base Color'])
    return m

def gold_mat():
    m = flat('M_Gold', (1.0, 0.62, 0.18), 0.28, 1.0)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 60
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = 0.12; mr.inputs['To Max'].default_value = 0.4
    nt.links.new(nz.outputs['Fac'], mr.inputs['Value']); nt.links.new(mr.outputs[0], b.inputs['Roughness'])
    return m

M = {
    'floor': pbr('M_Floor', 'monastery_stone_floor', 2.6, tint=(0.55, 0.5, 0.48), rough_mul=0.9, wet=0.35),
    'path': pbr('M_Path', 'cobblestone_floor_08', 1.8, tint=(0.5, 0.47, 0.45), rough_mul=0.8, wet=0.5),
    'stone': pbr('M_Stone', 'japanese_stone_wall', 2.2, tint=(0.62, 0.58, 0.54), bump=1.2),
    'wall': pbr('M_Wall', 'rock_wall_08', 3.0, tint=(0.55, 0.5, 0.48), bump=1.2),
    'trim': pbr('M_Trim', 'stone_wall_04', 1.6, tint=(0.6, 0.56, 0.52)),
    'wood': pbr('M_Wood', 'dark_wooden_planks', 2.0, tint=(0.55, 0.42, 0.36)),
    'door': pbr('M_Door', 'medieval_wood', 2.4, tint=(0.6, 0.45, 0.35)),
    'cobble': pbr('M_Cobble', 'patterned_cobblestone', 2.0, tint=(0.5, 0.48, 0.46), rough_mul=0.85, wet=0.4),
    'gold': gold_mat(),
    'mound': coin_mound_mat(),
    'bronze': flat('M_Bronze', (0.32, 0.17, 0.07), 0.42, 1.0),
    'iron': flat('M_Iron', (0.16, 0.15, 0.15), 0.55, 1.0),
    'cloth': flat('M_Banner', (0.17, 0.012, 0.008), 0.85),
    'clothgold': flat('M_BannerTrim', (0.8, 0.5, 0.12), 0.45, 0.6),
    'fire': flat('M_Fire', (1, 0.5, 0.1), 0.5, 0, emit=(1.0, 0.42, 0.08), strength=30),
    'coal': flat('M_Coal', (0.05, 0.03, 0.02), 0.9, 0, emit=(1.0, 0.22, 0.02), strength=1.5),
    'glow': flat('M_GateGlow', (1, 1, 1), 1, 0, emit=(1.0, 0.86, 0.62), strength=14),
    'roof': flat('M_RoofTile', (0.09, 0.085, 0.08), 0.6, 0.2),
    'far': flat('M_Far', (0.1, 0.085, 0.075), 0.9),
}

# ---------------------------------------------------------------- هندسه
GROUPS = {}   # گروه bake → لیست شیءها
def link(ob, group):
    scene.collection.objects.link(ob)
    GROUPS.setdefault(group, []).append(ob)
    return ob

def world_uv(bm, scale=1.0):
    """UV جعبه‌ای به متر (مثل triplanar): هر وجه بر اساس محور غالب نرمالش"""
    uvl = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            co = l.vert.co
            if ax == 0: u, v = co.y, co.z
            elif ax == 1: u, v = co.x, co.z
            else: u, v = co.x, co.y
            l[uvl].uv = (u / scale, v / scale)

def mesh_obj(name, bm, mats, group, uv=True):
    if uv: world_uv(bm)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    me.uv_layers[0].name = 'UVMap'
    ob = bpy.data.objects.new(name, me)
    for m in mats: me.materials.append(m)
    return link(ob, group)

def box(bm, c, s, mat=0, bevel=0.0):
    r = bmesh.ops.create_cube(bm, size=1.0)
    vs = r['verts']
    for v in vs: v.co = Vector((c[0] + v.co.x * s[0], c[1] + v.co.y * s[1], c[2] + v.co.z * s[2]))
    faces = list({f for v in vs for f in v.link_faces})
    for f in faces: f.material_index = mat
    if bevel:
        edges = list({e for v in vs for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=2, affect='EDGES', profile=0.6)
    return vs

def cyl(bm, c, r1, r2, h, seg=24, mat=0):
    res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h)
    for v in res['verts']: v.co += Vector(c) + Vector((0, 0, h / 2))
    for f in {f for v in res['verts'] for f in v.link_faces}: f.material_index = mat
    return res['verts']

def pillar(name, x, y, h, w=1.0, group='arch'):
    bm = bmesh.new()
    box(bm, (x, y, 0.25), (w * 1.5, w * 1.5, 0.5), 1, 0.04)           # پایه
    box(bm, (x, y, 0.62), (w * 1.32, w * 1.32, 0.24), 1, 0.03)
    box(bm, (x, y, 0.74 + (h - 1.6) / 2), (w, w, h - 1.6), 0, 0.05)    # بدنه
    box(bm, (x, y, h - 0.75), (w * 1.28, w * 1.28, 0.2), 1, 0.03)     # سرستون
    box(bm, (x, y, h - 0.42), (w * 1.5, w * 1.5, 0.46), 1, 0.04)
    return mesh_obj(name, bm, [M['stone'], M['trim']], group)

def finalize(ob):
    """اعمال modifier ها و UV جهانی دوباره"""
    bpy.context.view_layer.objects.active = ob
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    world_uv(bm); bm.to_mesh(ob.data); bm.free()
    return ob

def arch_wall(name, p0, p1, z0, span_h, top, thick, group='arch', mat='stone', ring=True):
    """دیوار بین دو نقطه با دهانه‌ی قوسی صاف (boolean) + حلقه‌ی سنگ‌های قوس"""
    a, b = Vector((*p0, 0)), Vector((*p1, 0))
    L = (b - a).length
    d = (b - a).normalized()
    nrm = Vector((-d.y, d.x, 0))
    R = L / 2
    mid = (a + b) / 2
    spring = z0 + span_h
    rot = Matrix((d, nrm, Vector((0, 0, 1)))).transposed().to_4x4()   # محلی: x در امتداد دیوار، y ضخامت
    # اسپندرل: نوار بین نیم‌دایره و بالای دیوار، ساخته‌شده مستقیم (بدون boolean)
    bm = bmesh.new()
    n = 48
    h = thick / 2
    fr, bk, tf, tb = [], [], [], []
    for i in range(n + 1):
        t = math.pi * (1 - i / n)
        x, z = math.cos(t) * R, spring + math.sin(t) * R
        fr.append(bm.verts.new((x, -h, z))); bk.append(bm.verts.new((x, h, z)))
        tf.append(bm.verts.new((x, -h, top))); tb.append(bm.verts.new((x, h, top)))
    for i in range(n):
        bm.faces.new((fr[i], fr[i + 1], tf[i + 1], tf[i]))
        bm.faces.new((bk[i + 1], bk[i], tb[i], tb[i + 1]))
        bm.faces.new((fr[i + 1], fr[i], bk[i], bk[i + 1]))        # زیر قوس
        bm.faces.new((tf[i], tf[i + 1], tb[i + 1], tb[i]))        # بالا
    bm.faces.new((fr[0], tf[0], tb[0], bk[0])); bm.faces.new((fr[n], bk[n], tb[n], tf[n]))
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.transform(Matrix.Translation(mid) @ rot)
    panel = mesh_obj(name, bm, [M[mat], M['trim']], group)
    if ring:
        # سنگ‌های قوس (کمی بیرون‌زده از دو طرف دیوار)
        bm = bmesh.new()
        nseg = max(9, int(R * 4) | 1)
        def P(t, rr): return Vector((math.cos(t) * rr, 0, spring + math.sin(t) * rr))
        ro = R + min(0.55, 0.12 + R * 0.12)
        for i in range(nseg):
            g = 0.01
            t0, t1 = math.pi * i / nseg + g, math.pi * (i + 1) / nseg - g
            quad = [P(t0, R - 0.02), P(t1, R - 0.02), P(t1, ro), P(t0, ro)]
            vs = [bm.verts.new(q + Vector((0, -thick * 0.56, 0))) for q in quad] + [bm.verts.new(q + Vector((0, thick * 0.56, 0))) for q in quad]
            for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
                bm.faces.new([vs[k] for k in f])
        # کلید قوس بزرگ‌تر
        box(bm, (0, 0, spring + R + 0.12), (0.42, thick * 1.2, 0.62), 0, 0.02)
        bm.normal_update()
        bm.transform(Matrix.Translation(mid) @ rot)
        mesh_obj(name + '_ring', bm, [M['trim']], group)
    # کتیبه‌ی بالای دیوار
    bm = bmesh.new()
    box(bm, (0, 0, top + 0.2), (L + 0.6, thick + 0.25, 0.4), 0, 0.03)
    bm.transform(Matrix.Translation(mid) @ rot)
    mesh_obj(name + '_cap', bm, [M['trim']], group)
    return panel

def coin_pile(name, cx, cy, r, h, n, group='props'):
    """تپه‌ی سکه: گنبد طلایی + سکه‌های پراکنده روش + چند سکه‌ی افتاده دورش"""
    bm = bmesh.new()
    res = bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=28, radius=1.0)
    keep = []
    for v in res['verts']:
        if v.co.z < -0.02: continue
        keep.append(v)
    bmesh.ops.delete(bm, geom=[v for v in res['verts'] if v not in keep], context='VERTS')
    for v in bm.verts:
        z = max(0.0, v.co.z)
        k = 1 + 0.06 * math.sin(v.co.x * 5 + cx) * math.cos(v.co.y * 4 + cy)
        v.co = Vector((cx + v.co.x * r * k, cy + v.co.y * r * k, z ** 1.25 * h * k))
    bm.normal_update()
    for f in bm.faces: f.material_index = 1
    mound = [(f.calc_center_median(), f.normal.copy()) for f in bm.faces]
    for f in bm.faces: f.smooth = True
    mesh_obj(name, bm, [M['gold'], M['mound']], group)
    # سکه‌ها (گروه جدا: lightmap با تصویر از بالا، نه هزاران جزیره‌ی UV)
    bm = bmesh.new()
    for i in range(n):
        p, fn = rnd.choice(mound)
        if rnd.random() < 0.25:   # بعضی سکه‌ها روی زمین دور تپه
            ang = rnd.random() * math.tau; dist = r * (1.0 + rnd.random() * 0.7)
            p = Vector((cx + math.cos(ang) * dist, cy + math.sin(ang) * dist, 0.003)); nrm = Vector((rnd.uniform(-.2, .2), rnd.uniform(-.2, .2), 1)).normalized()
        else:
            nrm = (fn + Vector((rnd.uniform(-.5, .5), rnd.uniform(-.5, .5), rnd.uniform(-.2, .3)))).normalized()
        cr = rnd.uniform(0.032, 0.042)
        cres = bmesh.ops.create_circle(bm, cap_ends=True, segments=7, radius=cr)
        vs = cres['verts']
        ext = bmesh.ops.extrude_face_region(bm, geom=list({f2 for v in vs for f2 in v.link_faces}))
        nv = [e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)]
        for v in nv: v.co.z += 0.006
        rot = Vector((0, 0, 1)).rotation_difference(nrm).to_matrix().to_4x4()
        allv = vs + nv
        for v in allv: v.co = rot @ v.co + p + nrm * 0.002
        for f2 in {f2 for v in allv for f2 in v.link_faces}: f2.material_index = 0
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for f in bm.faces: f.smooth = True
    return mesh_obj(name + '_coins', bm, [M['gold']], 'coins')

def brazier(name, x, y, group='props', scale=1.0):
    """منقل ایستاده‌ی برنزی با زغال افروخته (شعله‌ی واقعی رو Babylon با ذره می‌سازه)"""
    bm = bmesh.new()
    s = scale
    cyl(bm, (x, y, 0), 0.32 * s, 0.26 * s, 0.12 * s, 20, 1)
    cyl(bm, (x, y, 0.12 * s), 0.07 * s, 0.06 * s, 0.85 * s, 16, 0)
    cyl(bm, (x, y, 0.95 * s), 0.12 * s, 0.42 * s, 0.26 * s, 24, 0)
    cyl(bm, (x, y, 1.21 * s), 0.43 * s, 0.43 * s, 0.05 * s, 24, 1)
    # پایه‌های سه‌گانه
    for k in range(3):
        a = k * math.tau / 3
        box(bm, (x + math.cos(a) * 0.2 * s, y + math.sin(a) * 0.2 * s, 0.35 * s), (0.04 * s, 0.04 * s, 0.6 * s), 0)
    # زغال
    cyl(bm, (x, y, 1.18 * s), 0.38 * s, 0.3 * s, 0.06 * s, 20, 2)
    return mesh_obj(name, bm, [M['bronze'], M['iron'], M['coal']], group)

def decimate(o, budget):
    """کم کردن تعداد مثلث‌ها (مدل‌های Poly Haven برای فیلم ساخته شدن، نه گوشی)"""
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if tris <= budget: return
    if o.data.shape_keys: o.shape_key_clear()
    m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = budget / tris
    bpy.context.view_layer.objects.active = o
    with bpy.context.temp_override(object=o, active_object=o):
        bpy.ops.object.modifier_apply(modifier=m.name)

def import_model(asset, loc, rot_z=0.0, scale=1.0, group='props', name=None, budget=2500):
    d = os.path.join(ASSETS, 'mod', asset)
    f = [x for x in os.listdir(d) if x.endswith('.gltf')][0]
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(d, f))
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == 'MESH']
    for o in new:
        if o.parent is None:
            o.matrix_world = Matrix.Translation(loc) @ Matrix.Rotation(rot_z, 4, 'Z') @ Matrix.Scale(scale, 4) @ o.matrix_world
    bpy.context.view_layer.update()
    out = []
    for o in meshes:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
        for c in list(o.users_collection): c.objects.unlink(o)
        o.name = (name or asset) + '_' + o.name
        if o.data.uv_layers: o.data.uv_layers[0].name = 'UVMap'
        out.append(link(o, group))
    for o in new:
        if o.type != 'MESH': bpy.data.objects.remove(o, do_unlink=True)
    for o in out: decimate(o, budget // max(1, len(out)))
    return out

# ---------------------------------------------------------------- چیدمان
log('build')
# زمین: نزدیک (پرجزئیات) و دور
bm = bmesh.new()
box(bm, (0, 7, -0.1), (30, 30, 0.2), 0)
mesh_obj('Floor_Near', bm, [M['floor']], 'floor')
bm = bmesh.new()
box(bm, (0, 40, -0.1), (60, 36, 0.2), 0)
box(bm, (-30, 7, -0.1), (30, 30, 0.2), 0); box(bm, (30, 7, -0.1), (30, 30, 0.2), 0)
mesh_obj('Floor_Far', bm, [M['cobble']], 'far')
# راه سنگ‌فرش وسط به سمت دروازه + لبه‌ها
bm = bmesh.new()
box(bm, (0, 13.5, 0.01), (6.0, 15, 0.04), 0)
for sx in (-1, 1): box(bm, (sx * 3.12, 13.5, 0.05), (0.26, 15, 0.12), 1, 0.02)
mesh_obj('Path', bm, [M['path'], M['trim']], 'floor')

# ستون‌های داخلی (دو ردیف) و قوس‌های بینشون
COL_X, COL_YS, COL_H = 7.2, [3.5, 8.5, 13.5, 18.5], 7.4
for sx in (-1, 1):
    for i, y in enumerate(COL_YS):
        pillar(f'Pillar_{sx}_{i}', sx * COL_X, y, COL_H, 1.05)
    for i in range(len(COL_YS) - 1):
        arch_wall(f'Arch_{sx}_{i}', (sx * COL_X, COL_YS[i] + 0.55), (sx * COL_X, COL_YS[i + 1] - 0.55), 0, 3.6, COL_H, 0.9)
    # ستون جلویی بزرگ (نمای کناری قاب تصویر)
    pillar(f'PillarFront_{sx}', sx * 8.6, 0.2, 9.0, 1.4)
# پشت دوربین (برای نماهای سینمایی): ستون‌ها و دیوار
for i, x in enumerate([-7.2, -3.6, 0, 3.6, 7.2]):
    pillar(f'PillarBack_{i}', x, -8.2, 7.4, 1.0)
bm = bmesh.new(); box(bm, (0, -9.6, 4.5), (26, 0.8, 9), 0); mesh_obj('BackWall', bm, [M['wall']], 'arch')
# تیرهای چوبی سقف رواق‌ها و بام
for sx in (-1, 1):
    bm = bmesh.new()
    box(bm, (sx * COL_X, 11, COL_H + 0.25), (1.6, 17, 0.5), 0)
    for y in [1, 3, 5.5, 8.5, 11, 13.5, 16, 18.5]:
        box(bm, (sx * (COL_X + 2.6), y, COL_H + 0.3), (5.4, 0.35, 0.45), 0)
    mesh_obj(f'Beams_{sx}', bm, [M['wood']], 'arch')
    bm = bmesh.new()
    # بام شیب‌دار سفالی با لبه‌ی برگشته (حس معبد شرقی)
    for k in range(14):
        t = k / 13
        y = -1 + t * 21
        box(bm, (sx * (COL_X + 2.4), y, COL_H + 1.4 + 0.0), (6.4, 21 / 13 * 0.98, 0.18), 0)
    mesh_obj(f'Roof_{sx}', bm, [M['roof']], 'arch')
# دیوارهای بیرونی رواق با درهای چوبی و طاقچه
for sx in (-1, 1):
    bm = bmesh.new()
    box(bm, (sx * 12.2, 10, COL_H / 2 + 0.5), (0.8, 24, COL_H + 1), 0)
    mesh_obj(f'OuterWall_{sx}', bm, [M['wall']], 'arch')
    for i, y in enumerate([6, 11, 16]):
        bm = bmesh.new()
        box(bm, (sx * 11.75, y, 1.6), (0.12, 1.9, 3.2), 0, 0.02)
        for zz in (0.6, 1.6, 2.6): box(bm, (sx * 11.68, y, zz), (0.05, 1.95, 0.1), 1)
        mesh_obj(f'Door_{sx}_{i}', bm, [M['door'], M['iron']], 'arch')

# پله‌ها و دیوار دروازه‌ی بزرگ
bm = bmesh.new()
for k in range(7):
    box(bm, (0, 20.4 + k * 0.42, 0.11 + k * 0.22), (12 - k * 0.3, 0.44 + (6 - k) * 0.42 * 2, 0.22), 0, 0.015)
mesh_obj('Stairs', bm, [M['trim']], 'arch')
GATE_Y, GATE_W, GATE_H = 23.6, 7.4, 6.4
for sx in (-1, 1):
    bm = bmesh.new()
    xin = GATE_W / 2 + 0.6
    box(bm, (sx * (xin + 12) / 2 + sx * 0.0, GATE_Y, 7.5), (12 - xin + 0.6, 1.6, 15), 0)
    mesh_obj(f'GateWall_{sx}', bm, [M['wall']], 'arch')
    pillar(f'GatePillar_{sx}', sx * (GATE_W / 2 + 0.6), GATE_Y - 0.9, 11.5, 1.3)
arch_wall('GateArch', (-GATE_W / 2, GATE_Y), (GATE_W / 2, GATE_Y), 1.54, GATE_H - 1.54, 15, 1.6, mat='wall')
# سردر و بام بزرگ دروازه
bm = bmesh.new()
box(bm, (0, GATE_Y - 0.6, 15.2), (26, 3.4, 0.5), 0)
box(bm, (0, GATE_Y - 0.4, 15.7), (24, 3.0, 0.5), 0)
mesh_obj('GateRoof', bm, [M['roof']], 'arch')
# پشت دروازه: نور مه‌آلود + سایه‌ی معبد دوردست
bm = bmesh.new()
box(bm, (0, 60, 15), (80, 0.5, 40), 0)
glow = mesh_obj('GateGlow', bm, [M['glow']], 'far')
bm = bmesh.new()
z = 1.5
for k, (w, h) in enumerate([(12, 4), (9.5, 3.2), (7.2, 2.6), (5, 2.2)]):
    box(bm, (0, 46, z + h / 2), (w * 0.7, w * 0.5, h), 0)
    # بام با لبه‌ی برگشته
    ew, ed = w * 1.25, w * 0.95
    r = bmesh.ops.create_grid(bm, x_segments=12, y_segments=8, size=0.5)
    for v in r['verts']:
        u, t = v.co.x * 2, v.co.y * 2
        lift = (abs(u) ** 3 + abs(t) ** 3) * 0.55
        v.co = Vector((u * ew / 2, 46 + t * ed / 2, z + h + 0.1 + lift - (1 - max(abs(u), abs(t))) * -0.6))
    for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = 1
    z += h + 0.4
cyl(bm, (0, 46, z), 0.08, 0.02, 2.5, 8, 1)
box(bm, (0, 46, 0.75), (16, 12, 1.5), 0)
mesh_obj('FarTemple', bm, [M['far'], M['roof']], 'far')

# پرچم‌های آویزون در قوس‌ها
for sx in (-1, 1):
    for i in range(len(COL_YS) - 1):
        yc = (COL_YS[i] + COL_YS[i + 1]) / 2
        bm = bmesh.new()
        w, top, h = 1.3, COL_H - 0.6, 2.6
        grid = bmesh.ops.create_grid(bm, x_segments=6, y_segments=10, size=0.5)
        for v in grid['verts']:
            u, t = v.co.x + 0.5, v.co.y + 0.5      # 0..1
            z = top - (1 - t) * h
            yy = yc + (u - 0.5) * w
            v.co = Vector((sx * (COL_X - 0.55) + sx * math.sin(u * math.pi) * 0.06 * (1 - t), yy, z))
            if t < 0.02: v.co.z -= abs(u - 0.5) * 0.4     # نوک پایین
        for f in bm.faces: f.material_index = 0
        mesh_obj(f'Banner_{sx}_{i}', bm, [M['cloth'], M['clothgold']], 'props')

# گنج: تپه‌های سکه، صندوق، گلدون‌ها
log('treasure')
for (x, y, r, h, n) in [(-5.6, 3.2, 1.3, 0.55, 220), (-6.6, 5.6, 1.0, 0.4, 150), (5.8, 3.6, 1.4, 0.6, 240), (6.4, 6.6, 0.9, 0.35, 120),
                        (-4.2, 9.5, 0.9, 0.3, 90), (4.6, 10.5, 1.0, 0.35, 100), (-2.6, 18.6, 1.1, 0.4, 120), (2.8, 18.8, 1.2, 0.45, 140)]:
    coin_pile(f'Coins_{x}_{y}', x, y, r, h, n)
import_model('treasure_chest', Vector((-6.2, 4.3, 0.25)), 0.6, 1.0, budget=5000)
import_model('treasure_chest', Vector((6.5, 4.8, 0.3)), -0.7, 1.0, budget=5000)
import_model('brass_vase_01', Vector((-4.6, 3.4, 0.0)), 0.2, 1.2)
import_model('brass_vase_03', Vector((4.9, 2.6, 0.0)), 1.0, 1.4)
import_model('brass_vase_02', Vector((-6.9, 7.2, 0.0)), 0.5, 1.3)
import_model('brass_vase_04', Vector((6.9, 7.9, 0.0)), 2.0, 1.3)
import_model('brass_pot_01', Vector((-5.0, 6.4, 0.0)), 0.3, 1.6)
import_model('antique_ceramic_vase_01', Vector((5.1, 8.3, 0.0)), 0.4, 1.5)
import_model('ceramic_vase_02', Vector((-5.4, 10.2, 0.0)), 1.1, 1.6)
import_model('kite_shield', Vector((-7.0, 3.0, 0.45)), 0.9, 1.2)
import_model('antique_katana_01', Vector((6.0, 2.4, 0.42)), 0.3, 1.0)
import_model('wooden_barrels_01', Vector((-10.4, 12.5, 0.0)), 0.0, 1.0)
import_model('wooden_crate_01', Vector((10.3, 13.2, 0.0)), 0.4, 1.4)
for sx in (-1, 1):
    bm = bmesh.new(); box(bm, (sx * 2.7, 22.0, 2.0), (1.3, 1.3, 1.0), 0, 0.03); mesh_obj(f'Pedestal_{sx}', bm, [M['trim']], 'arch')
    import_model('horse_statue_01', Vector((sx * 2.7, 22.0, 2.5)), math.pi + sx * 0.5, 7.0, budget=4000)

# منقل‌ها (جای آتیششون برای Babylon در arena.json نوشته می‌شه)
FIRES = []
for sx in (-1, 1):
    brazier(f'Brazier_{sx}_0', sx * 5.0, 1.0, scale=1.05); FIRES.append((sx * 5.0, 1.0, 1.32 * 1.05, 1.0))
    brazier(f'Brazier_{sx}_1', sx * 3.9, 19.4, scale=1.3); FIRES.append((sx * 3.9, 19.4, 1.32 * 1.3, 1.2))
    # مشعل‌های دیواری روی ستون‌ها
    for i, y in enumerate(COL_YS):
        bm = bmesh.new()
        x = sx * (COL_X - 0.62)
        box(bm, (x, y, 3.2), (0.16, 0.16, 0.5), 0)
        cyl(bm, (x - sx * 0.12, y, 3.45), 0.1, 0.16, 0.22, 12, 0)
        cyl(bm, (x - sx * 0.12, y, 3.64), 0.14, 0.14, 0.04, 12, 1)
        mesh_obj(f'Sconce_{sx}_{i}', bm, [M['iron'], M['coal']], 'props')
        FIRES.append((x - sx * 0.12, y, 3.72, 0.55))

# ---------------------------------------------------------------- نور
log('lights')
world = bpy.data.worlds.new('W'); scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs['Color'].default_value = (0.12, 0.13, 0.17, 1); bg.inputs['Strength'].default_value = 0.08

def add_light(name, kind, loc, energy, color, size=0.2, rot=None):
    ld = bpy.data.lights.new(name, kind)
    ld.energy = energy; ld.color = color
    if kind in ('POINT', 'SPOT'): ld.shadow_soft_size = size
    if kind == 'AREA': ld.size = size
    ob = bpy.data.objects.new(name, ld)
    ob.location = loc
    if rot: ob.rotation_euler = rot
    scene.collection.objects.link(ob)
    return ob
for (x, y, z, k) in FIRES:
    add_light('Fire', 'POINT', (x, y, z + 0.35), 650 * k * k, (1.0, 0.46, 0.14), 0.25)
# نور مه‌آلود پشت دروازه که از دهانه به داخل می‌تابه
add_light('GateSun', 'AREA', (0, 30, 9), 4500, (1.0, 0.88, 0.7), 14, Euler((math.radians(-72), 0, 0)))
add_light('Sky', 'SUN', (0, 0, 20), 1.1, (0.75, 0.8, 1.0), 0, Euler((math.radians(38), math.radians(-14), math.radians(165))))
bpy.data.lights['Sky'].angle = math.radians(8)
# پرکننده‌ی ملایم از سمت دوربین (رو به صحنه) تا جلوی ستون‌ها سیاه نباشه
add_light('Fill', 'AREA', (0, -9, 6), 260, (0.8, 0.82, 1.0), 12, Euler((math.radians(65), 0, 0)))
# نوری که از دهانه‌ی دروازه روی پله‌ها و وسط حیاط پهن می‌شه
add_light('GateSpill', 'AREA', (0, 25.5, 6.5), 1800, (1.0, 0.86, 0.66), 6.5, Euler((math.radians(-58), 0, 0)))

# ---------------------------------------------------------------- دوربین بازی
cam_d = bpy.data.cameras.new('GameCam')
cam_d.sensor_fit = 'VERTICAL'; cam_d.angle_y = 0.72; cam_d.clip_end = 200
cam = bpy.data.objects.new('GameCam', cam_d)
scene.collection.objects.link(cam)
cam.location = (0, -6.5, 1.72)
direction = Vector((0, 0, 1.12)) - cam.location
cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam
scene.render.resolution_x, scene.render.resolution_y = 1280, 720

scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Punchy'
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6

# دوربین‌های کمکی برای دیدن کل صحنه (فقط پیش‌نمایش)
if MODE == 'preview':
    scene.cycles.samples = SAMPLES
    for o in GROUPS.get('far', []): pass
    scene.render.filepath = os.path.join(OUT, 'preview.png')
    bpy.ops.render.render(write_still=True)
    log('preview done')
    cam.location = (-9, -9, 6)
    direction = Vector((0, 8, 1.5)) - cam.location
    cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = os.path.join(OUT, 'preview_wide.png')
    bpy.ops.render.render(write_still=True)
    log('wide done')
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'arena_src.blend'))
    sys.exit(0)

# ---------------------------------------------------------------- bake
# دو نوع گروه:
#  lm   (floor, arch): فقط «نورِ رسیده» (irradiance، بدون رنگ ماده) در UV دوم پخته می‌شه؛ Babylon بافت‌های
#        تکرارشونده‌ی اصلی (جزئیات بالا) رو × این lightmap نمایش می‌ده.
#  full (props, far): رنگ + نور + براقی (از دید دوربین بازی) کامل پخته می‌شه؛ Babylon بدون نور نمایشش می‌ده
#        (هر گروه = یک ماده = یک draw call).
# رمزگذاری هر دو: مقدار خطی / LM_SCALE ، بعد sRGB → JPG. در Babylon: texture.level = LM_SCALE.
import numpy as np
LM_SCALE = 4.0
KIND = {'floor': 'lm', 'arch': 'lm', 'props': 'full', 'far': 'full', 'coins': 'full'}
SIZES = {'floor': 2048, 'arch': 4096, 'props': 4096, 'far': 1024, 'coins': 2048}
scene.cycles.samples = SAMPLES
scene.render.bake.target = 'IMAGE_TEXTURES'
try:
    scene.render.bake.view_from = 'ACTIVE_CAMERA'
except Exception as e:
    log('view_from unavailable', e)

def select_only(objs, active):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = active

joined = {}
for g, objs in GROUPS.items():
    for o in objs:
        if o.data.users > 1: o.data = o.data.copy()
    select_only(objs, objs[0])
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = 'LM_' + g
    me = ob.data
    for uvl in list(me.uv_layers):
        if uvl.name != 'UVMap': me.uv_layers.remove(uvl)
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    lm = me.uv_layers.new(name='LM')
    me.uv_layers.active = lm
    if g == 'coins':
        # تصویر از بالا روی محدوده‌ی سکه‌ها
        xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]
        x0, x1, y0, y1 = min(xs) - 0.05, max(xs) + 0.05, min(ys) - 0.05, max(ys) + 0.05
        # فقط روی بالای سکه‌ها از بالا تصویر می‌شه؛ زیر و لبه‌ها (که تاریکن) یه گوشه‌ی جدا می‌گیرن
        # وگرنه روی همون پیکسل‌های روی سکه نوشته می‌شدن
        for poly in me.polygons:
            up = poly.normal.z > -0.35
            for li in poly.loop_indices:
                co = me.vertices[me.loops[li].vertex_index].co
                if up:
                    lm.data[li].uv = (0.97 * (co.x - x0) / (x1 - x0), (co.y - y0) / (y1 - y0))
                else:
                    lm.data[li].uv = (0.985, 0.5)
    else:
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(80 if g == 'props' else 66), island_margin=0.0015 if g == 'props' else 0.003,
                                 area_weight=0.0, correct_aspect=True, scale_to_bounds=True)
        bpy.ops.object.mode_set(mode='OBJECT')
    joined[g] = ob
    log('joined', g, len(me.polygons), 'tris', sum(len(p_.vertices) - 2 for p_ in me.polygons))

def bake_group(g, ob):
    size = SIZES.get(g, 2048)
    img = bpy.data.images.new('LMI_' + g, size, size, alpha=False, float_buffer=True)
    for slot in ob.material_slots:
        m = slot.material
        if not m: continue
        nt = m.node_tree
        for nn in nt.nodes: nn.select = False
        n = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE'; n.image = img
        uvn = nt.nodes.get('BAKEUV') or nt.nodes.new('ShaderNodeUVMap'); uvn.name = 'BAKEUV'; uvn.uv_map = 'LM'
        nt.links.new(uvn.outputs['UV'], n.inputs['Vector'])
        n.select = True; nt.nodes.active = n
    select_only([ob], ob)
    t = time.time()
    if KIND[g] == 'lm':
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=12, use_clear=True)
    else:
        bpy.ops.object.bake(type='COMBINED', margin=12, use_clear=True)
    log('baked', g, KIND[g], size, '%.0fs' % (time.time() - t))
    px = np.empty(size * size * 4, dtype=np.float32); img.pixels.foreach_get(px)
    px = px.reshape(-1, 4)
    v = np.clip(px[:, :3] / LM_SCALE, 0, 1)
    v = np.where(v <= 0.0031308, v * 12.92, 1.055 * np.power(v, 1 / 2.4) - 0.055)
    out = bpy.data.images.new('LMO_' + g, size, size, alpha=False)
    out.colorspace_settings.name = 'Non-Color'
    o4 = np.ones((size * size, 4), dtype=np.float32); o4[:, :3] = v
    out.pixels.foreach_set(o4.ravel())
    path = os.path.join(OUT, f'lm_{g}.jpg')
    out.filepath_raw = path; out.file_format = 'JPEG'
    out.save(filepath=path, quality=90)
    for slot in ob.material_slots:
        if slot.material and 'BAKE' in slot.material.node_tree.nodes:
            slot.material.node_tree.nodes.remove(slot.material.node_tree.nodes['BAKE'])

# اول گروه‌های کامل (با فلز واقعی)، بعد فلزی بودن صفر می‌شه (فلز جزء پخش نداره) و گروه‌های lightmap
for g, ob in joined.items():
    if KIND[g] == 'full': bake_group(g, ob)
for m in bpy.data.materials:
    if m.use_nodes:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                for l in list(n.inputs['Metallic'].links): m.node_tree.links.remove(l)
                n.inputs['Metallic'].default_value = 0.0
for g, ob in joined.items():
    if KIND[g] == 'lm': bake_group(g, ob)

# خروجی: گروه‌های full یه ماده‌ی «BAKED_<g>» می‌گیرن؛ گروه‌های lm ماده‌های «M_» رو (بی‌بافت) نگه می‌دارن و Babylon
# از روی arena.json می‌سازدشون. هیچ بافتی داخل glb نمی‌ره.
log('export')
for g, ob in joined.items():
    if KIND[g] == 'full':
        me = ob.data
        me.materials.clear()
        me.materials.append(bpy.data.materials.new('BAKED_' + g))
        for p_ in me.polygons: p_.material_index = 0
used = {s.material for ob in joined.values() for s in ob.material_slots if s.material}
for m in used:
    m.use_nodes = True
    m.node_tree.nodes.clear()
    o = m.node_tree.nodes.new('ShaderNodeOutputMaterial')
    b = m.node_tree.nodes.new('ShaderNodeBsdfPrincipled')
    m.node_tree.links.new(b.outputs[0], o.inputs[0])
select_only(list(joined.values()), list(joined.values())[0])
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'arena.glb'), use_selection=True, export_format='GLB',
                          export_image_format='NONE', export_materials='EXPORT', export_texcoords=True,
                          export_normals=True, export_tangents=False, export_yup=True, export_apply=True)
json.dump({'lmScale': LM_SCALE, 'kind': KIND,
           'fires': [{'x': x, 'y': z, 'z': y, 'k': k} for (x, y, z, k) in FIRES],
           'materials': {k: v for k, v in MATINFO.items() if any(m.name == k for m in used)}},
          open(os.path.join(OUT, 'arena.json'), 'w'), indent=1)
log('done')
