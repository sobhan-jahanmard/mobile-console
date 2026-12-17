# ساخت مدل قطعه‌ای دو مبارز «نبرد عناصر» با Blender (بدون رابط گرافیکی):
#   "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" -b -P scripts/blender/build_fighters.py -- games/duel/assets/models/fighters.json [preview.png]
#
# هر قطعه به یه مفصل اسکلت (همون اسکلت view.js) وصل می‌شه و با انیمیشن کدی حرکت می‌کنه.
# مختصات خروجی = مختصات محلی Babylon: Y بالا، Z جلو. داخل Blender: Z بالا، -Y جلو.
# جنس‌ها: suit (لباس زیر)، armor (زره اصلی)، armor2 (زره دوم)، trim (لبه‌ی فلزی)، glow (نورانی)، ice (کریستال)، cloth (پارچه)

import bpy, bmesh, json, math, sys
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else 'fighters.json'
PREVIEW = argv[1] if len(argv) > 1 else None

# ---------- ابزارها ----------
def B(x, y, z):
    """مختصات Babylon → Blender"""
    return Vector((x, -z, y))

def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def new_obj(name, bm, mat, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob['mat'] = mat
    return ob

def mods(ob, sub=1, bevel=0.0, split=35):
    if bevel:
        m = ob.modifiers.new('bev', 'BEVEL'); m.width = bevel; m.segments = 2; m.limit_method = 'ANGLE'
    if sub:
        m = ob.modifiers.new('sub', 'SUBSURF'); m.levels = sub; m.render_levels = sub
    if split:
        m = ob.modifiers.new('es', 'EDGE_SPLIT'); m.split_angle = math.radians(split)
    return ob

def shaped_cube(name, size, loc, mat, fn=None, sub=2, bevel=0.0, cuts=1, split=50):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    if cuts:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    sx, sy, sz = size
    for v in bm.verts:
        x, y, z = v.co.x * sx, -v.co.y * sz, v.co.z * sy   # x, Babylon-z (جلو), Babylon-y (بالا)
        # v.co در Blender: (x, -bz, by) ؛ اینجا (x,by,bz) Babylon می‌سازیم
        bx, by, bz = v.co.x * sx, v.co.z * sy, -v.co.y * sz
        if fn: bx, by, bz = fn(bx, by, bz, sx, sy, sz)
        v.co = B(bx + loc[0], by + loc[1], bz + loc[2])
    return mods(new_obj(name, bm, mat), sub=sub, bevel=bevel, split=split)

def sphere(name, r, loc, mat, scale=(1, 1, 1), seg=16, ring=10, fn=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=1.0)
    for v in bm.verts:
        bx, by, bz = v.co.x * r * scale[0], v.co.z * r * scale[1], -v.co.y * r * scale[2]
        if fn: bx, by, bz = fn(bx, by, bz)
        v.co = B(bx + loc[0], by + loc[1], bz + loc[2])
    return mods(new_obj(name, bm, mat), sub=0, split=0)

def tube(name, r1, r2, y1, y2, loc, mat, seg=14, scale=(1, 1), fn=None, caps=True, sub=0, split=60):
    """استوانه‌ی مخروطی در امتداد Y (از y1 تا y2)"""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=seg, radius1=1.0, radius2=1.0, depth=1.0)
    for v in bm.verts:
        t = v.co.z + 0.5          # 0 پایین، 1 بالا (در امتداد محور)
        r = r1 + (r2 - r1) * t
        bx, bz = v.co.x * r * scale[0], -v.co.y * r * scale[1]
        by = y1 + (y2 - y1) * t
        if fn: bx, by, bz = fn(bx, by, bz, t)
        v.co = B(bx + loc[0], by + loc[1], bz + loc[2])
    return mods(new_obj(name, bm, mat), sub=sub, split=split)

def capsule(name, r, y1, y2, loc, mat, scale=(1, 1), seg=14):
    """کپسول عمودی از y1 تا y2"""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=10, radius=1.0)
    mid = (y1 + y2) / 2; half = abs(y2 - y1) / 2 - r
    for v in bm.verts:
        bx, by, bz = v.co.x * r * scale[0], v.co.z * r, -v.co.y * r * scale[1]
        by += half if v.co.z > 0 else -half
        v.co = B(bx + loc[0], by + mid + loc[1], bz + loc[2])
    return mods(new_obj(name, bm, mat), sub=0, split=0)

def crystal(name, base, tip, r, mat, sides=5, mid=0.35, twist=0.0):
    """کریستال یخ: منشور تیز بین base و tip (مختصات Babylon)"""
    base, tip = Vector(base), Vector(tip)
    axis = tip - base
    L = axis.length
    d = axis.normalized()
    # دو بردار عمود
    a = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))).normalized()
    b = d.cross(a)
    bm = bmesh.new()
    ring0, ring1 = [], []
    for i in range(sides):
        ang = 2 * math.pi * i / sides + twist
        off = a * math.cos(ang) + b * math.sin(ang)
        ring0.append(bm.verts.new(B(*(base + off * r * 0.7))))
        ring1.append(bm.verts.new(B(*(base + d * L * mid + off * r))))
    top = bm.verts.new(B(*tip))
    bot = bm.verts.new(B(*(base - d * r * 0.3)))
    for i in range(sides):
        j = (i + 1) % sides
        bm.faces.new((ring0[i], ring0[j], ring1[j], ring1[i]))
        bm.faces.new((ring1[i], ring1[j], top))
        bm.faces.new((ring0[j], ring0[i], bot))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return new_obj(name, bm, mat, smooth=False)

def horn(name, base, mat, side, length=0.22, r=0.035, seg=8, steps=7, curve=(0.6, 1.0, -0.5)):
    """شاخ خمیده (برای آتشبان)"""
    bm = bmesh.new()
    rings = []
    for k in range(steps + 1):
        t = k / steps
        rr = r * (1 - t) + 0.002
        # مسیر: بیرون، بالا، عقب
        cx = base[0] + side * length * curve[0] * t
        cy = base[1] + length * curve[1] * (t - 0.35 * t * t)
        cz = base[2] + length * curve[2] * t * t
        ring = []
        for i in range(seg):
            ang = 2 * math.pi * i / seg
            ring.append(bm.verts.new(B(cx + math.cos(ang) * rr, cy, cz + math.sin(ang) * rr)))
        rings.append(ring)
    for k in range(steps):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return new_obj(name, bm, mat)

def torus(name, R, r, loc, mat, scale=(1, 1), seg=16, rseg=6):
    bm = bmesh.new()
    verts = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        row = []
        for j in range(rseg):
            b = 2 * math.pi * j / rseg
            x = (R + r * math.cos(b)) * math.cos(a) * scale[0]
            z = (R + r * math.cos(b)) * math.sin(a) * scale[1]
            y = r * math.sin(b)
            row.append(bm.verts.new(B(x + loc[0], y + loc[1], z + loc[2])))
        verts.append(row)
    for i in range(seg):
        for j in range(rseg):
            i2, j2 = (i + 1) % seg, (j + 1) % rseg
            bm.faces.new((verts[i][j], verts[i2][j], verts[i2][j2], verts[i][j2]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return new_obj(name, bm, mat)

def mirror_x(ob, name):
    """کپی آینه‌ای (برای سمت دیگه)"""
    me = ob.data.copy()
    for v in me.vertices: v.co.x = -v.co.x
    me.flip_normals()
    o2 = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o2)
    o2['mat'] = ob['mat']
    for m in ob.modifiers:
        n = o2.modifiers.new(m.name, m.type)
        for attr in ('levels', 'render_levels', 'width', 'segments', 'limit_method', 'split_angle'):
            if hasattr(m, attr):
                try: setattr(n, attr, getattr(m, attr))
                except Exception: pass
    return o2

# ---------- ابعاد اسکلت (همون view.js) ----------
L_UP, L_FORE, L_THIGH, L_SHIN = 0.28, 0.29, 0.42, 0.42

# ---------- بدنه‌ی مشترک (با تفاوت‌های هر شخصیت) ----------
def build_body(P, ch):
    parts = {}
    def put(part, ob): parts.setdefault(part, []).append(ob)
    fire = ch == 'ember'

    # ---- سینه (مفصل chest) ----
    def cuirass_fn(x, y, z, sx, sy, sz):
        t = (y + sy / 2) / sy                    # 0 پایین ، 1 بالا
        x *= 0.7 + 0.38 * t                       # بالاتنه‌ی V شکل
        if z > 0: z *= 1.0 + 0.25 * math.sin(t * math.pi) - 0.15 * (abs(x) / 0.25) ** 2
        else: z *= 0.95
        if y > sy / 2 - 0.02 and abs(x) < 0.08: y -= 0.03   # گردی یقه
        return x, y, z
    put('torso', shaped_cube('cuirass', (0.42, 0.42, 0.28), (0, 0.08, 0), 'armor', cuirass_fn, sub=1, cuts=3, split=70))
    # عضلات سینه / صفحه‌های جلو
    for s in (-1, 1):
        put('torso', sphere('pec', 0.085, (s * 0.083, 0.155, 0.118), 'armor2', scale=(1.05, 0.72, 0.45), seg=12, ring=8))
    put('torso', torus('collar', 0.095, 0.022, (0, 0.27, 0.0), 'trim', scale=(1.15, 0.95)))
    # لبه‌ی پایینی زره
    put('torso', torus('hem', 0.17, 0.016, (0, -0.12, 0.0), 'trim', scale=(1.0, 0.82), seg=24))
    # نشان وسط سینه
    if fire:
        put('torso', crystal('core', (0, 0.1, 0.16), (0, 0.1, 0.215), 0.045, 'glow', sides=4, mid=0.1))
        # ترک‌های گدازه روی زره
        for (x1, y1, x2, y2) in [(-0.14, 0.02, -0.05, 0.1), (0.05, 0.1, 0.15, 0.0), (-0.05, 0.1, -0.02, 0.22), (0.03, 0.1, 0.08, 0.2), (-0.15, 0.18, -0.06, 0.12)]:
            mx, my = (x1 + x2) / 2, (y1 + y2) / 2
            ln = math.hypot(x2 - x1, y2 - y1)
            ang = math.atan2(y2 - y1, x2 - x1)
            ob = shaped_cube('crack', (ln, 0.012, 0.012), (0, 0, 0), 'glow', sub=0, cuts=0, split=0)
            ob.data.transform(Matrix.Rotation(-ang, 4, 'Y'))          # چرخش در صفحه‌ی جلو (Blender XZ)
            ob.data.transform(Matrix.Translation(B(mx, my, 0.155 - 0.4 * mx * mx)))
            put('torso', ob)
    else:
        put('torso', crystal('core', (0, 0.06, 0.16), (0, 0.17, 0.17), 0.04, 'ice', sides=6, mid=0.5))
        # پارچه‌ی شنل کوتاه روی شانه‌ها و پشت
        def cape_fn(x, y, z, sx, sy, sz):
            t = (y + sy / 2) / sy
            x *= 0.8 + 0.5 * (1 - t)
            z = -0.15 - 0.05 * (1 - t) + z
            return x, y, z
        put('torso', shaped_cube('cape', (0.44, 0.5, 0.02), (0, -0.02, 0), 'cloth', cape_fn, sub=1, cuts=3))

    # ---- شکم (مفصل spine) ----
    put('waist', capsule('abdomen', 0.125, -0.03, 0.27, (0, 0, 0), 'suit', scale=(1.1, 0.85)))
    for k, yy in enumerate((0.05, 0.13)):
        put('waist', torus('band', 0.128, 0.012, (0, yy, 0.005), 'armor2', scale=(1.12, 0.88), seg=16, rseg=6))

    # ---- لگن (مفصل hips) ----
    put('pelvis', shaped_cube('pelvisM', (0.31, 0.17, 0.2), (0, -0.01, 0), 'suit', sub=2))
    put('pelvis', torus('belt', 0.165, 0.03, (0, 0.06, 0), 'trim' if fire else 'armor2', scale=(1.05, 0.78), seg=24))
    put('pelvis', crystal('buckle', (0, 0.06, 0.13), (0, 0.06, 0.18), 0.04, 'glow' if fire else 'ice', sides=4, mid=0.2))
    def flap_fn(x, y, z, sx, sy, sz):
        t = (y + sy / 2) / sy
        x *= 0.65 + 0.35 * t
        return x, y, z
    put('pelvis', shaped_cube('flapF', (0.2, 0.3, 0.015), (0, -0.14, 0.12), 'cloth', flap_fn, sub=1, cuts=2))
    put('pelvis', shaped_cube('flapB', (0.22, 0.32, 0.015), (0, -0.15, -0.115), 'cloth', flap_fn, sub=1, cuts=2))

    # ---- گردن و سر ----
    put('neck', tube('gorget', 0.075, 0.065, -0.02, 0.1, (0, 0, 0), 'armor2', seg=14))
    def helm_fn(x, y, z):
        if z > 0.02 and y < 0.07: z *= 0.92                      # صورت صاف‌تر
        if y < -0.02: x *= 0.92
        return x, y, z
    put('head', sphere('helm', 0.135, (0, 0.07, -0.005), 'armor', scale=(0.95, 1.08, 1.05), seg=16, ring=12, fn=helm_fn))
    # نقاب صورت
    def mask_fn(x, y, z, sx, sy, sz):
        z += -2.2 * x * x          # خمیده دور صورت
        t = (y + sy / 2) / sy
        x *= 0.75 + 0.25 * t
        return x, y, z
    put('head', shaped_cube('mask', (0.19, 0.09, 0.05), (0, 0.025, 0.105), 'armor2', mask_fn, sub=1))
    put('head', shaped_cube('eyes', (0.15, 0.022, 0.02), (0, 0.088, 0.128), 'glow', lambda x, y, z, sx, sy, sz: (x, y + (abs(x) * 0.12), z - 1.8 * x * x), sub=0, cuts=2, split=0))
    put('head', shaped_cube('brow', (0.21, 0.035, 0.05), (0, 0.115, 0.11), 'armor2' if fire else 'trim', mask_fn, sub=1))
    if fire:
        for s in (-1, 1):
            put('head', horn('horn', (s * 0.09, 0.15, -0.01), 'trim', s, length=0.2, r=0.03))
        # تاج شعله
        for k, (h, zz) in enumerate([(0.12, 0.02), (0.16, -0.04), (0.11, -0.1)]):
            put('head', crystal('flame', (0, 0.19, zz), (0, 0.19 + h, zz - 0.04), 0.03, 'glow', sides=4, mid=0.3))
    else:
        # تاج کریستال یخ
        for (x, h, z, lean) in [(0, 0.17, -0.02, 0), (-0.06, 0.12, -0.03, -0.35), (0.06, 0.12, -0.03, 0.35), (-0.1, 0.08, -0.06, -0.7), (0.1, 0.08, -0.06, 0.7)]:
            put('head', crystal('crown', (x, 0.16, z), (x + lean * 0.12, 0.16 + h, z - 0.05), 0.03, 'ice', sides=5, mid=0.3))
        # کلاه پارچه‌ای پشت سر
        put('head', sphere('hood', 0.15, (0, 0.04, -0.03), 'cloth', scale=(1.0, 1.0, 1.0), seg=16, ring=10,
                           fn=lambda x, y, z: (x, y, z if z < 0.02 else 0.02 + (z - 0.02) * 0.2)))

    # ---- بازوها (مفصل شانه: lsh/rsh) ----
    for side, s in (('l', -1), ('r', 1)):
        sh = side + 'sh'
        put(sh, capsule('upper', 0.058, -0.27, 0.0, (0, 0, 0), 'suit'))
        # سردوشی چندلایه
        for k in range(2):
            put(sh, sphere('pauldron', 0.108 - k * 0.012, (s * (0.035 + k * 0.014), 0.03 - k * 0.05, 0), 'armor' if k == 0 else 'armor2',
                           scale=(1.05, 0.62, 1.1), seg=12, ring=7, fn=lambda x, y, z: (x, max(y, -0.012), z)))
        if fire:
            put(sh, crystal('spike', (s * 0.07, 0.07, 0), (s * 0.15, 0.17, -0.02), 0.025, 'trim', sides=5))
            put(sh, shaped_cube('pcrack', (0.012, 0.012, 0.1), (s * 0.06, 0.085, 0.0), 'glow', sub=0, cuts=0, split=0))
        else:
            for (dx, h, dz) in [(0.05, 0.13, 0.03), (0.09, 0.09, -0.03), (0.02, 0.08, -0.05)]:
                put(sh, crystal('pcrys', (s * dx, 0.06, dz), (s * (dx + 0.05), 0.06 + h, dz - 0.02), 0.022, 'ice', sides=5))
        el = side + 'el'
        put(el, capsule('fore', 0.052, -0.27, 0.0, (0, 0, 0), 'suit'))
        put(el, tube('gauntlet', 0.058, 0.072, -0.23, -0.04, (0, 0, 0), 'armor2', seg=14, sub=1))
        put(el, torus('cuff', 0.074, 0.012, (0, -0.045, 0), 'trim'))
        put(el, sphere('elbow', 0.05, (0, 0, -0.02), 'trim', scale=(1, 1, 1.2), seg=10, ring=8))
        def fist_fn(x, y, z, sx, sy, sz):
            if z > 0: z *= 1.0 - 0.3 * (y / sy + 0.5) * 0
            return x, y, z
        put(el, shaped_cube('fist', (0.095, 0.1, 0.11), (0, -0.29, 0.012), 'armor', fist_fn, sub=2))
        put(el, shaped_cube('knuckle', (0.098, 0.03, 0.04), (0, -0.315, 0.055), 'glow' if fire else 'trim', sub=1))
        if not fire:
            put(el, crystal('blade', (0, -0.06, -0.06), (0, -0.25, -0.1), 0.02, 'ice', sides=4, mid=0.5))

    # ---- پاها ----
    for side, s in (('l', -1), ('r', 1)):
        hp = side + 'hip'
        put(hp, capsule('thigh', 0.083, -0.42, 0.03, (0, 0, 0), 'suit', scale=(1, 1.05)))
        put(hp, tube('cuisse', 0.096, 0.1, -0.34, -0.05, (0, 0, 0.006), 'armor2', seg=12, scale=(1.0, 1.08)))
        put(hp, shaped_cube('tasset', (0.03, 0.17, 0.14), (s * 0.085, -0.07, 0.01), 'armor', sub=2))
        kn = side + 'knee'
        put(kn, capsule('shin', 0.068, -0.4, 0.02, (0, 0, 0), 'suit'))
        put(kn, crystal('kneecop', (0, -0.02, 0.03), (0, 0.04, 0.1), 0.05, 'trim', sides=6, mid=0.4) if fire else
            sphere('kneecop', 0.055, (0, 0, 0.045), 'trim', scale=(1, 1.15, 0.9), seg=12, ring=8))
        put(kn, tube('greave', 0.074, 0.084, -0.36, -0.06, (0, 0, 0.006), 'armor', seg=12, scale=(1.0, 1.12)))
        if fire:
            put(kn, shaped_cube('gcrack', (0.012, 0.18, 0.012), (0, -0.2, 0.085), 'glow', sub=0, cuts=0, split=0))
        else:
            put(kn, crystal('gcrys', (0, -0.1, 0.07), (0, 0.0, 0.13), 0.02, 'ice', sides=4))
        an = side + 'ankle'
        def boot_fn(x, y, z, sx, sy, sz):
            t = (z + sz / 2) / sz       # 0 پاشنه ، 1 نوک
            if y > 0: y *= 1.0 - 0.6 * t
            x *= 1.0 - 0.15 * t
            return x, y, z
        put(an, shaped_cube('boot', (0.115, 0.11, 0.26), (0, -0.035, 0.055), 'armor2', boot_fn, sub=2))
        put(an, tube('cuffB', 0.07, 0.072, -0.01, 0.06, (0, 0, 0), 'trim', seg=12))
    return parts


# ---------- خروجی ----------
def export_parts(parts):
    dg = bpy.context.evaluated_depsgraph_get()
    out = {}
    tris_total = 0
    for part, objs in parts.items():
        chunks = {}
        for ob in objs:
            ev = ob.evaluated_get(dg)
            me = ev.to_mesh()
            me.calc_loop_triangles()
            normals = [Vector(n.vector) for n in me.corner_normals]
            ch = chunks.setdefault(ob['mat'], {'p': [], 'n': [], 'i': [], 'map': {}})
            for tri in me.loop_triangles:
                idx = []
                for li in tri.loops:
                    v = me.vertices[me.loops[li].vertex_index].co
                    n = normals[li]
                    # Blender → Babylon
                    P_ = (round(v.x * 1000), round(v.z * 1000), round(-v.y * 1000))
                    N_ = (round(n.x * 100), round(n.z * 100), round(-n.y * 100))
                    key = P_ + N_
                    k = ch['map'].get(key)
                    if k is None:
                        k = len(ch['p']) // 3
                        ch['map'][key] = k
                        ch['p'].extend(P_); ch['n'].extend(N_)
                    idx.append(k)
                ch['i'].extend(idx)
                tris_total += 1
            ev.to_mesh_clear()
        out[part] = [{'m': m, 'p': c['p'], 'n': c['n'], 'i': c['i']} for m, c in chunks.items()]
    return out, tris_total


# ---------- پیش‌نمایش (برای چک کردن مدل) ----------
JOINTS = {
    'pelvis': (0, 0.95, 0), 'waist': (0, 1.05, 0), 'torso': (0, 1.31, 0), 'neck': (0, 1.61, 0), 'head': (0, 1.71, 0),
    'lsh': (-0.24, 1.51, 0), 'rsh': (0.24, 1.51, 0), 'lel': (-0.24, 1.23, 0), 'rel': (0.24, 1.23, 0),
    'lhip': (-0.11, 0.9, 0), 'rhip': (0.11, 0.9, 0), 'lknee': (-0.11, 0.48, 0), 'rknee': (0.11, 0.48, 0),
    'lankle': (-0.11, 0.06, 0), 'rankle': (0.11, 0.06, 0),
}
PREVIEW_COLORS = {
    'frost': {'suit': (0.05, 0.07, 0.12), 'armor': (0.72, 0.82, 0.92), 'armor2': (0.25, 0.4, 0.6), 'trim': (0.85, 0.9, 1.0), 'glow': (0.4, 0.9, 1.0), 'ice': (0.6, 0.9, 1.0), 'cloth': (0.15, 0.35, 0.65)},
    'ember': {'suit': (0.06, 0.04, 0.04), 'armor': (0.12, 0.1, 0.1), 'armor2': (0.45, 0.08, 0.05), 'trim': (0.8, 0.55, 0.25), 'glow': (1.0, 0.45, 0.05), 'ice': (1, 0.5, 0.1), 'cloth': (0.55, 0.06, 0.04)},
}

def preview(all_parts, path):
    scn = bpy.context.scene
    for ob in list(scn.collection.objects): scn.collection.objects.unlink(ob)
    mats = {}
    for ci, (ch, parts) in enumerate(all_parts.items()):
        ox = -0.55 if ci == 0 else 0.55
        for part, objs in parts.items():
            for ob in objs:
                key = ch + ob['mat']
                if key not in mats:
                    m = bpy.data.materials.new(key)
                    m.diffuse_color = PREVIEW_COLORS[ch][ob['mat']] + (1,)
                    mats[key] = m
                if ob.name not in scn.collection.objects:
                    scn.collection.objects.link(ob)
                ob.data.materials.clear(); ob.data.materials.append(mats[key])
                j = JOINTS[part]
                ob.location = B(j[0] + ox, j[1], j[2])
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scn.collection.objects.link(cam)
    cam.location = Vector((0.9, -3.6, 1.35))
    cam.rotation_euler = (math.radians(86), 0, math.radians(14))
    cam.data.lens = 40
    scn.camera = cam
    scn.render.engine = 'BLENDER_WORKBENCH'
    scn.display.shading.light = 'STUDIO'
    scn.display.shading.color_type = 'MATERIAL'
    scn.display.shading.show_cavity = True
    scn.render.resolution_x = 900; scn.render.resolution_y = 900
    scn.render.filepath = path
    bpy.ops.render.render(write_still=True)


all_out, all_parts = {}, {}
stats = {}
clear()
for ch in ('frost', 'ember'):
    parts = build_body({}, ch)
    data, tris = export_parts(parts)
    all_out[ch] = data
    stats[ch] = tris
    if PREVIEW:
        # نگه داشتن اشیاء برای پیش‌نمایش: کپی مش‌های ارزیابی‌شده
        dg = bpy.context.evaluated_depsgraph_get()
        keep = {}
        for part, objs in parts.items():
            for ob in objs:
                me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
                o2 = bpy.data.objects.new(ob.name, me); o2['mat'] = ob['mat']
                keep.setdefault(part, []).append(o2)
        all_parts[ch] = keep
    for objs in parts.values():
        for ob in objs: bpy.data.objects.remove(ob)

with open(OUT, 'w') as f:
    json.dump({'v': 1, 'scale': {'p': 1000, 'n': 100}, 'chars': all_out}, f, separators=(',', ':'))
print('TRIS', stats)
if PREVIEW:
    preview(all_parts, PREVIEW)
    print('PREVIEW', PREVIEW)
