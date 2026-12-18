# Fire Temple arena, built after the approved concept art/Fire-Temple-Cinematic/concept-01.png:
# night courtyard, stone gate with the concept's own view (moon, temple on the cliff, mist) behind it,
# rearing bronze horses, carved pillars, tiled roofs, red banners, gold braziers, chests and real coins.
# Build + light + Cycles bake + glb for Babylon.
#
#   blender -b --factory-startup -P scripts/blender/build_arena.py -- <assets_dir> <out_dir> [preview|bake] [samples] [shots]
#
# assets_dir: CC0 Poly Haven textures and models (tex/<name>/Diffuse.jpg, nor_gl, Rough; mod/<name>/*.gltf)
# preview: renders preview_game/wide/side/high.png (flames drawn with the game's own fire flipbooks)
# bake: bakes light into textures and writes arena.glb, arena.json, lm_*.jpg, vista.jpg and tex/.
#
# Blender axes: X = fight axis, Y = depth (away from the camera), Z = up. Fighters stand on y = 0.
# The game camera is near (0, -6.2, 1.72) looking at (0, 0, 1.12).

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

def pbr(name, tex, scale=1.0, tint=None, rough_mul=1.0, rough_add=0.0, bump=1.0, wet=None, sat=None):
    """بافت Poly Haven با مختصات جهانی (UV به متر؛ scale = چند متر برای یک تکرار)"""
    m = bpy.data.materials.new(name)
    MATINFO[name] = {'tex': tex, 'scale': scale, 'tint': tint or (1, 1, 1), 'rough_mul': rough_mul, 'rough_add': rough_add, 'bump': bump, 'wet': bool(wet), 'sat': 1.0 if sat is None else sat}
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
    if sat is not None:
        hs = nt.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = sat
        nt.links.new(c, hs.inputs['Color']); c = hs.outputs['Color']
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

import numpy as np

def relief_mat(name='M_Relief', tex='rock_wall_08', scale=1.6, tint=(0.62, 0.62, 0.66)):
    """سنگ حکاکی‌شده: بافت سنگ + برجستگی پیچکی (موج حلقوی با اعوجاج) که توی گودی‌ها تیره‌تره"""
    m = pbr(name, tex, scale, tint=tint, sat=0.5)
    MATINFO[name]['relief'] = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'
    wv = nt.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'RINGS'
    wv.inputs['Scale'].default_value = 2.4; wv.inputs['Distortion'].default_value = 7.0
    wv.inputs['Detail'].default_value = 2.0; wv.inputs['Detail Scale'].default_value = 1.4
    nt.links.new(uv.outputs['UV'], wv.inputs['Vector'])
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = 0.35; mr.inputs['From Max'].default_value = 0.65
    nt.links.new(wv.outputs['Fac'], mr.inputs['Value'])
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.9; bump.inputs['Distance'].default_value = 0.04
    nt.links.new(mr.outputs[0], bump.inputs['Height'])
    old = b.inputs['Normal'].links[0].from_socket if b.inputs['Normal'].links else None
    if old: nt.links.new(old, bump.inputs['Normal'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    # گودی‌ها تیره‌تر
    col_in = b.inputs['Base Color'].links[0].from_socket
    dk = nt.nodes.new('ShaderNodeMix'); dk.data_type = 'RGBA'; dk.blend_type = 'MULTIPLY'
    sh = nt.nodes.new('ShaderNodeMapRange'); sh.inputs['To Min'].default_value = 0.45; sh.inputs['To Max'].default_value = 1.0
    nt.links.new(mr.outputs[0], sh.inputs['Value'])
    cmb = nt.nodes.new('ShaderNodeCombineColor')
    for k in ('Red', 'Green', 'Blue'): nt.links.new(sh.outputs[0], cmb.inputs[k])
    dk.inputs['Factor'].default_value = 1.0
    nt.links.new(col_in, dk.inputs['A']); nt.links.new(cmb.outputs[0], dk.inputs['B'])
    nt.links.new(dk.outputs['Result'], b.inputs['Base Color'])
    return m

def bronze_mat(name='M_Bronze', nor_img=None, color=(0.3, 0.18, 0.075), rough=(0.3, 0.55), metal=1.0):
    """برنز با زنگار تیره توی گودی‌ها (AO) و زبری نویزی"""
    m = flat(name, color, 0.35, metal)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 0.25
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    mix.inputs['A'].default_value = (0.05, 0.045, 0.035, 1); mix.inputs['B'].default_value = (*color, 1)
    pw = nt.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 2.2
    nt.links.new(ao.outputs['AO'], pw.inputs[0]); nt.links.new(pw.outputs[0], mix.inputs['Factor'])
    nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 18
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = rough[0]; mr.inputs['To Max'].default_value = rough[1]
    nt.links.new(nz.outputs['Fac'], mr.inputs['Value']); nt.links.new(mr.outputs[0], b.inputs['Roughness'])
    if nor_img:
        uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = nor_img; nor_img.colorspace_settings.name = 'Non-Color'
        nt.links.new(uv.outputs['UV'], t.inputs['Vector'])
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 1.0
        nt.links.new(t.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    return m

def image_from(name, arr):
    h, w = arr.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    rgba = np.ones((h, w, 4), dtype=np.float32); rgba[:, :, :3] = arr[::-1]   # Blender: سطر اول پایینه
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    return img

def flame_mask(x, y, w=1.0, h=1.6, sway=0.12):
    """شعله‌ی تخت: y از پایین (0) تا نوک (h)؛ x وسط 0. ماسک بولی روی آرایه‌های numpy"""
    r = w / 2
    s = np.clip((y - r) / (h - r), 0, 1)
    cx = sway * w * np.sin(s * np.pi * 1.5) * s
    hw = r * (1 - s) ** 0.9
    body = (y >= r) & (y <= h) & (np.abs(x - cx) <= hw)
    cap = (y < r) & ((x ** 2 + (y - r) ** 2) <= r * r)
    return body | cap

def banner_image():
    W, H = 256, 1024
    v, u = np.mgrid[0:H, 0:W].astype(np.float32)
    u /= W; v /= H
    rng = np.random.default_rng(3)
    weave = 0.9 + 0.1 * np.sin(u * W * 1.7) * np.sin(v * H * 1.1) + rng.normal(0, 0.03, (H, W))
    red = np.array([0.42, 0.018, 0.022]); gold = np.array([0.8, 0.5, 0.14]); dark = np.array([0.12, 0.006, 0.008])
    img = red[None, None, :] * weave[:, :, None]
    # کناره‌ی تیره‌تر و نوار طلایی دور
    ax = np.minimum(u, 1 - u) * (W / H)          # فاصله تا لبه به نسبت ارتفاع
    edge = np.minimum(ax, v)
    img = np.where((edge < 0.012)[:, :, None], dark, img)
    band = ((ax > 0.018) & (ax < 0.026)) | ((v > 0.02) & (v < 0.028) & (ax > 0.018))
    img = np.where(band[:, :, None], gold * weave[:, :, None], img)
    # نقش شعله‌ی طلایی (سه زبانه) و توخالی قرمز وسطش
    fx = (u - 0.5) / 0.34; fy = (0.78 - v) / 0.34     # y رو به بالا
    outer = flame_mask(fx, fy, 1.0, 1.6) | flame_mask((fx + 0.62) / 0.55, (fy - 0.05) / 0.55, 1.0, 1.4, -0.2) | flame_mask((fx - 0.62) / 0.55, (fy - 0.05) / 0.55, 1.0, 1.4, 0.2)
    inner = flame_mask(fx / 0.62, (fy - 0.12) / 0.62, 1.0, 1.55, 0.18)
    core = flame_mask(fx / 0.3, (fy - 0.16) / 0.3, 1.0, 1.4, -0.1)
    img = np.where((outer & ~inner)[:, :, None] | core[:, :, None], gold * weave[:, :, None], img)
    # نوار پایین
    low = (v > 0.86) & (v < 0.875) & (ax > 0.018)
    img = np.where(low[:, :, None], gold * weave[:, :, None], img)
    return image_from('BannerTex', img.astype(np.float32))

def banner_mat():
    m = flat('M_Banner', (0.36, 0.03, 0.025), 0.82)
    MATINFO['M_Banner']['image'] = 'banner'
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = banner_image()
    nt.links.new(uv.outputs['UV'], t.inputs['Vector']); nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Sheen Weight'].default_value = 0.4
    return m

def glow_mix(name, color, strength, kind='mist', scale=3.0, density=1.0, lo=0.42, hi=0.75):
    """مه/ابر: ترکیب شفاف و تابش با ماسک نویز؛ پایین پرتراکم‌تر"""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = 8; nz.inputs['Roughness'].default_value = 0.6
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 4 if kind == 'mist' else 2)
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = lo; mr.inputs['From Max'].default_value = hi
    nt.links.new(nz.outputs['Fac'], mr.inputs['Value'])
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'], sep.inputs['Vector'])
    grad = nt.nodes.new('ShaderNodeMapRange')
    if kind == 'mist':
        grad.inputs['From Min'].default_value = 0.0; grad.inputs['From Max'].default_value = 1.0
        grad.inputs['To Min'].default_value = 1.0; grad.inputs['To Max'].default_value = 0.0
        nt.links.new(sep.outputs['Z'], grad.inputs['Value'])
    else:   # ابر: لبه‌ها محو
        grad.inputs['From Min'].default_value = 0.0; grad.inputs['From Max'].default_value = 0.5
        d = nt.nodes.new('ShaderNodeVectorMath'); d.operation = 'DISTANCE'; d.inputs[1].default_value = (0.5, 0.5, 0.5)
        nt.links.new(tc.outputs['Generated'], d.inputs[0])
        grad.inputs['To Min'].default_value = 1.0; grad.inputs['To Max'].default_value = 0.0
        nt.links.new(d.outputs['Value'], grad.inputs['Value'])
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'
    nt.links.new(mr.outputs[0], mul.inputs[0]); nt.links.new(grad.outputs[0], mul.inputs[1])
    mul2 = nt.nodes.new('ShaderNodeMath'); mul2.operation = 'MULTIPLY'; mul2.inputs[1].default_value = density; mul2.use_clamp = True
    nt.links.new(mul.outputs[0], mul2.inputs[0])
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (*color, 1); em.inputs['Strength'].default_value = strength
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(mul2.outputs[0], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs['Surface'])
    return m

def flame_fx_mat():
    """فقط پیش‌نمایش: شعله‌ی تابشی، هسته‌ی زرد و لبه‌ی نارنجیِ محو (بازی شعله رو با ذره می‌سازه)"""
    m = bpy.data.materials.new('FX_Flame'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.5
    f2 = nt.nodes.new('ShaderNodeMath'); f2.operation = 'SUBTRACT'; f2.inputs[0].default_value = 1.0
    nt.links.new(lw.outputs['Facing'], f2.inputs[1])            # 1 = رو به دوربین
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (0.9, 0.12, 0.01, 1); ramp.color_ramp.elements[1].color = (1.0, 0.78, 0.38, 1)
    ramp.color_ramp.elements[0].position = 0.25
    nt.links.new(f2.outputs[0], ramp.inputs['Fac'])
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = 5.0
    nt.links.new(ramp.outputs['Color'], em.inputs['Color'])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.5; nz.inputs['Detail'].default_value = 5
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'
    pw = nt.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 1.6
    nt.links.new(f2.outputs[0], pw.inputs[0])
    nt.links.new(pw.outputs[0], mul.inputs[0]); nt.links.new(nz.outputs['Fac'], mul.inputs[1])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.08; mr.inputs['From Max'].default_value = 0.4
    mr.inputs['To Max'].default_value = 0.85
    nt.links.new(mul.outputs[0], mr.inputs['Value'])
    tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(mr.outputs[0], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs['Surface'])
    return m

def moon_mat():
    m = bpy.data.materials.new('M_Moon'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2.2; nz.inputs['Detail'].default_value = 6
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (0.62, 0.66, 0.74, 1); ramp.color_ramp.elements[1].color = (1.0, 0.98, 0.93, 1)
    ramp.color_ramp.elements[0].position = 0.42; ramp.color_ramp.elements[1].position = 0.6
    nt.links.new(nz.outputs['Fac'], ramp.inputs['Fac'])
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = 9
    nt.links.new(ramp.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs[0], out.inputs['Surface'])
    return m


# منظره‌ی پشت دروازه از خود کانسپت تأییدشده (ماه، پاگودا روی صخره، مه): داخل قوس بریده می‌شه،
# بیرونش با رنگ نزدیک‌ترین پیکسل‌ها پر می‌شه (pull-push) و روی یه کارت دور پشت دروازه می‌شینه.
CONCEPT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art', 'Fire-Temple-Cinematic', 'concept-01.png')
def vista_image():
    src = bpy.data.images.load(CONCEPT)
    w, h = src.size
    px = np.empty(w * h * 4, dtype=np.float32); src.pixels.foreach_get(px)
    img = px.reshape(h, w, 4)[::-1, :, :3]                     # سطر اول = بالای تصویر
    cx0, cy0, cw, ch = 686, 95, 300, 270                          # برش دور دهانه (پیکسل کانسپت)
    crop = img[cy0:cy0 + ch, cx0:cx0 + cw]
    yy, xx = np.mgrid[0:ch, 0:cw].astype(np.float32)
    R = 128.0; acx, acy = 150.0, 147.0                            # نیم‌دایره‌ی داخل قوس
    inside = np.where(yy < acy, (xx - acx) ** 2 + (yy - acy) ** 2 < R * R, (xx > acx - R) & (xx < acx + R))
    PADX, PADT, PADB = 110, 70, 90
    H2, W2 = ch + PADT + PADB, cw + 2 * PADX
    big = np.zeros((H2, W2, 3), np.float32); m = np.zeros((H2, W2), np.float32)
    big[PADT:PADT + ch, PADX:PADX + cw] = crop * inside[:, :, None]; m[PADT:PADT + ch, PADX:PADX + cw] = inside
    # بیرون برش: رنگ میانگین همون ردیف از داخل دهانه (آسمان و مه صاف، بدون لکه)، بعد لبه‌ی نرم
    rows = np.array([big[y][m[y] > 0].mean(axis=0) if (m[y] > 0).any() else np.full(3, np.nan) for y in range(H2)], np.float32)
    ok = ~np.isnan(rows[:, 0])
    idx = np.arange(H2)
    for c in range(3): rows[:, c] = np.interp(idx, idx[ok], rows[ok, c])
    for _ in range(400): rows[1:-1] = (rows[:-2] + rows[1:-1] + rows[2:]) / 3
    fill = np.repeat(rows[:, None, :], W2, axis=1)
    soft = m.copy()
    for _ in range(60):
        soft = (np.roll(soft, 1, 0) + np.roll(soft, -1, 0) + np.roll(soft, 1, 1) + np.roll(soft, -1, 1) + soft) / 5
    soft = (soft * m)[:, :, None] ** 0.6
    out = big * soft + fill * (1 - soft)
    bpy.data.images.remove(src)
    return image_from('VistaTex', out.astype(np.float32)), (W2, H2, PADX, PADT, cw, ch, acx, acy, R)

M = {
    'floor': pbr('M_Floor', 'monastery_stone_floor', 3.2, tint=(0.22, 0.22, 0.24), rough_mul=0.28, wet=0.3, sat=0.4),
    'terrace': pbr('M_Terrace', 'cobblestone_floor_08', 1.3, tint=(0.42, 0.42, 0.44), rough_mul=0.6, wet=0.45, sat=0.5),
    'stone': pbr('M_Stone', 'japanese_stone_wall', 2.0, tint=(0.5, 0.5, 0.53), bump=1.3, sat=0.7),
    'wall': pbr('M_Wall', 'rock_wall_08', 4.2, tint=(0.56, 0.58, 0.64), bump=1.4, sat=0.6),
    'trim': pbr('M_Trim', 'stone_wall_04', 1.6, tint=(0.36, 0.36, 0.38), sat=0.6),
    'stair': pbr('M_Stair', 'japanese_stone_wall', 1.7, tint=(0.4, 0.4, 0.43), rough_mul=0.6, wet=0.7, sat=0.6),
    'relief': relief_mat(),
    'wood': pbr('M_Wood', 'dark_wooden_planks', 2.0, tint=(0.38, 0.27, 0.22)),
    'door': pbr('M_Door', 'medieval_wood', 2.2, tint=(0.42, 0.3, 0.24)),
    'roof': pbr('M_Roof', 'roof_tiles_14', 1.4, tint=(0.42, 0.5, 0.62), rough_mul=0.6, sat=0.0),
    'ridge': flat('M_RoofRidge', (0.075, 0.09, 0.12), 0.32, 0.15),
    'gold': gold_mat(),
    'mound': coin_mound_mat(),
    'bronze': bronze_mat(),
    'inlay': bronze_mat('M_Inlay', None, (0.42, 0.24, 0.09), (0.55, 0.8), 0.25),
    'brass': bronze_mat('M_Brass', None, (0.62, 0.4, 0.12), (0.2, 0.4)),
    'iron': flat('M_Iron', (0.08, 0.075, 0.075), 0.5, 1.0),
    'interior': flat('M_Interior', (0.012, 0.01, 0.01), 0.9),
    'cloth': banner_mat(),
    'coal': flat('M_Coal', (0.05, 0.03, 0.02), 0.9, 0, emit=(1.0, 0.22, 0.02), strength=2.5),
    'window': flat('M_Window', (1, 0.6, 0.25), 0.5, 0, emit=(1.0, 0.55, 0.2), strength=8),
    'pagoda': flat('M_Pagoda', (0.035, 0.035, 0.045), 0.8),
    'rock': flat('M_Rock', (0.02, 0.024, 0.032), 0.9),
    'pine': flat('M_Pine', (0.012, 0.022, 0.02), 0.9),
    'moon': moon_mat(),
    'halo': glow_mix('M_Halo', (0.55, 0.65, 0.95), 1.6, 'cloud', 1.0, 1.6, 0.0, 1.0),
    'mist': glow_mix('M_Mist', (0.3, 0.38, 0.58), 0.2, 'mist', 3.0, 0.7),
    'mistlow': glow_mix('M_MistLow', (0.36, 0.46, 0.7), 0.26, 'mist', 2.0, 0.6, 0.45, 0.8),
    'cloud': glow_mix('M_Cloud', (0.3, 0.36, 0.52), 0.5, 'cloud', 2.5, 1.4, 0.45, 0.8),
    'flame': flame_fx_mat(),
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

def arch_wall(name, p0, p1, z0, span_h, top, thick, group='arch', mat='stone', ring=True, ring_w=None):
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
        ro = R + (ring_w or min(0.55, 0.12 + R * 0.12))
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

# ---------------------------------------------------------------- کمک‌های هندسه‌ی تازه
def plate(bm, polys, to3d, thick, mat=0):
    """چندضلعی‌های دوبعدی (لیست نقطه) → صفحه‌ی ضخیم؛ to3d(x, y) نقطه‌ی سه‌بعدی، thick بردار ضخامت"""
    for poly in polys:
        vs = [bm.verts.new(to3d(x, y)) for (x, y) in poly]
        f = bm.faces.new(vs)
        f.material_index = mat
        r = bmesh.ops.extrude_face_region(bm, geom=[f])
        nv = [e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)]
        for v in nv: v.co += thick
        for e in r['geom']:
            if isinstance(e, bmesh.types.BMFace): e.material_index = mat
        for f2 in {f2 for v in vs + nv for f2 in v.link_faces}: f2.material_index = mat

def ring_quads(r0, r1, seg=64, a0=0.0, a1=math.tau):
    out = []
    for i in range(seg):
        t0 = a0 + (a1 - a0) * i / seg; t1 = a0 + (a1 - a0) * (i + 1) / seg
        out.append([(math.cos(t0) * r0, math.sin(t0) * r0), (math.cos(t0) * r1, math.sin(t0) * r1),
                    (math.cos(t1) * r1, math.sin(t1) * r1), (math.cos(t1) * r0, math.sin(t1) * r0)])
    return out

def flame_outline(w=1.0, h=1.6, sway=0.12, n=18):
    r = w / 2
    right, left = [], []
    for i in range(n + 1):
        s = i / n
        y = r + s * (h - r)
        cx = sway * w * math.sin(s * math.pi * 1.5) * s
        hw = r * (1 - s) ** 0.9
        right.append((cx + hw, y)); left.append((cx - hw, y))
    cap = [(math.cos(a) * r, r + math.sin(a) * r) for a in [math.pi + math.pi * k / 12 for k in range(1, 12)]]
    return right + left[::-1][1:] + cap

def tri_fill(bm):
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4], quad_method='BEAUTY', ngon_method='EAR_CLIP')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])        # صفحه‌ها بسته‌ان: همه‌ی نرمال‌ها رو به بیرون

def add_coin(bm, p, nrm, r=0.036, mat=0):
    cres = bmesh.ops.create_circle(bm, cap_ends=True, segments=9, radius=r)
    vs = cres['verts']
    ext = bmesh.ops.extrude_face_region(bm, geom=list({f2 for v in vs for f2 in v.link_faces}))
    nv = [e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)]
    for v in nv: v.co.z += r * 0.17
    rot = Vector((0, 0, 1)).rotation_difference(nrm).to_matrix().to_4x4() @ Matrix.Rotation(rnd.random() * 6.28, 4, 'Z')
    for v in vs + nv: v.co = rot @ v.co + p
    for f2 in {f2 for v in vs + nv for f2 in v.link_faces}: f2.material_index = mat

def teardrop(bm, c, r, h, mat=0, twist=0.0):
    res = bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=1.0)
    for v in res['verts']:
        t = (v.co.z + 1) / 2              # 0 پایین ، 1 بالا
        k = (1 - t) ** 0.55 * (1 + 0.6 * t) if t > 0.5 else math.sin(t * math.pi) ** 0.6
        x, y = v.co.x * r * k, v.co.y * r * k
        x += math.sin(t * 5 + twist) * r * 0.25 * t
        v.co = Vector((c[0] + x, c[1] + y, c[2] + t * h))
    for f in {f for v in res['verts'] for f in v.link_faces}: f.material_index = mat; f.smooth = True

def carved_pillar(name, x, y, h, w=1.2, z0=0.0, group='arch'):
    bm = bmesh.new()
    box(bm, (x, y, z0 + 0.3), (w * 1.5, w * 1.5, 0.6), 1, 0.04)
    box(bm, (x, y, z0 + 0.72), (w * 1.28, w * 1.28, 0.24), 1, 0.03)
    box(bm, (x, y, z0 + 0.84 + (h - 1.7) / 2), (w, w, h - 1.7), 0, 0.05)
    for (za, zb) in ((z0 + 1.25, z0 + h * 0.46), (z0 + h * 0.5 + 0.15, z0 + h - 1.25)):
        zc, hz = (za + zb) / 2, zb - za
        for (dx, dy) in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            box(bm, (x + dx * w / 2, y + dy * w / 2, zc), (0.05 if dx else w * 0.74, 0.05 if dy else w * 0.74, hz), 2, 0.01)
        box(bm, (x, y, zb + 0.06), (w * 1.08, w * 1.08, 0.12), 1, 0.02)
    box(bm, (x, y, z0 + h - 0.75), (w * 1.22, w * 1.22, 0.22), 1, 0.03)
    box(bm, (x, y, z0 + h - 0.42), (w * 1.42, w * 1.42, 0.45), 1, 0.04)
    return mesh_obj(name, bm, [M['stone'], M['trim'], M['relief']], group)

def curved_roof(name, sx, y0, y1, xe, xr, ze, zr, lift=1.1, lift_len=3.2, ends=(True, True), group='arch'):
    """بام سفالی شرقی: مقعر، لبه‌ی برگشته در دو سر، ردیف سفال‌های لوله‌ای و سرسفال‌های گرد"""
    nu = 16
    nv = max(2, int((y1 - y0) / 0.5) + 1)
    def P(u, y):
        e0 = max(0.0, 1 - (y - y0) / lift_len) if ends[0] else 0.0
        e1 = max(0.0, 1 - (y1 - y) / lift_len) if ends[1] else 0.0
        e = e0 ** 2 + e1 ** 2
        up = lift * e * (1 - u) ** 2
        out = 0.5 * e * (1 - u) ** 2
        x = sx * (xe - out + (xr - xe) * u)
        z = ze + (zr - ze) * u ** 1.7 + up
        return Vector((x, y, z))
    bm = bmesh.new()
    G = [[bm.verts.new(P(i / nu, y0 + (y1 - y0) * j / (nv - 1))) for j in range(nv)] for i in range(nu + 1)]
    faces = []
    for i in range(nu):
        for j in range(nv - 1):
            q = (G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1])
            faces.append(bm.faces.new(q if sx > 0 else q[::-1]))
    bm.normal_update()
    if sum(f.normal.z for f in faces) < 0:
        for f in faces: f.normal_flip()
    r = bmesh.ops.solidify(bm, geom=faces, thickness=0.2)
    bm.normal_update()
    for f in bm.faces:
        f.material_index = 2 if f.normal.z < -0.2 else 0
    # ردیف سفال‌های لوله‌ای
    step = 0.34
    k = 0
    y = y0 + step / 2
    while y < y1:
        prev = None
        pts = [P(i / nu, y) for i in range(nu + 1)]
        ring = []
        for i, c in enumerate(pts):
            tng = (pts[min(i + 1, nu)] - pts[max(i - 1, 0)]).normalized()
            nrm = Vector((0, 1, 0)).cross(tng).normalized()
            if nrm.z < 0: nrm = -nrm
            ring.append([bm.verts.new(c + nrm * (0.02 + 0.09 * math.sin(a)) + Vector((0, 0.09 * math.cos(a), 0))) for a in [math.pi * q / 4 for q in range(5)]])
        for i in range(nu):
            for q in range(4):
                f = bm.faces.new((ring[i][q], ring[i][q + 1], ring[i + 1][q + 1], ring[i + 1][q]))
                f.material_index = 1; f.smooth = True
        # سرسفال گرد
        c0 = pts[0]; tng = (pts[1] - pts[0]).normalized()
        cres = bmesh.ops.create_circle(bm, cap_ends=True, segments=10, radius=0.1)
        rot = Vector((0, 0, 1)).rotation_difference(-tng).to_matrix().to_4x4()
        for v in cres['verts']: v.co = rot @ v.co + c0 + Vector((0, 0, 0.06)) - tng * 0.02
        for f in {f for v in cres['verts'] for f in v.link_faces}: f.material_index = 1
        y += step
    # تیر لبه (فاشیا) و تیرک‌های زیر لبه
    for j in range(nv - 1):
        a = P(0, y0 + (y1 - y0) * j / (nv - 1)); b = P(0, y0 + (y1 - y0) * (j + 1) / (nv - 1))
        vs = []
        for p_ in (a, b):
            for (dx, dz) in ((0, -0.05), (0, -0.4), (sx * 0.22, -0.4), (sx * 0.22, -0.05)):
                vs.append(bm.verts.new(p_ + Vector((dx, 0, dz))))
        for q in range(4):
            f = bm.faces.new((vs[q], vs[(q + 1) % 4], vs[4 + (q + 1) % 4], vs[4 + q]))
            f.material_index = 2
    # تیزه‌ی بالای بام
    box(bm, (sx * xr, (y0 + y1) / 2, zr + 0.25), (0.55, y1 - y0, 0.5), 1, 0.05)
    bm.normal_update()
    return mesh_obj(name, bm, [M['roof'], M['ridge'], M['wood']], group)

def banner(name, x, yc, top, w, h, face, group='props'):
    """پرچم آویزون رو به وسط حیاط (face = جهت نرمال روی محور x)، نوک پایین دوشاخه"""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.verify()
    nx, ny = 8, 24
    G = []
    for j in range(ny + 1):
        row = []
        t = j / ny                       # 0 بالا ← 1 پایین
        for i in range(nx + 1):
            u = i / nx
            z = top - t * h
            if t > 0.9:                  # دم دوشاخه
                z += (t - 0.9) / 0.1 * h * 0.1 * (1 - abs(u - 0.5) * 2) * 0.9
            sway = math.sin(u * math.pi) * 0.04 * t + math.sin(t * 3.0 + yc) * 0.05 * t
            row.append(bm.verts.new((x + face * sway, yc + (u - 0.5) * w * (-face), z)))
        G.append(row)
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((G[j][i], G[j + 1][i], G[j + 1][i + 1], G[j][i + 1]))
            for l, (a, b) in zip(f.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))):
                l[uvl].uv = (a / nx, 1 - b / ny)
            f.smooth = True
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.015)
    # میله‌ی بالا
    box(bm, (x, yc, top + 0.05), (0.06, w + 0.3, 0.06), 1)
    for f in bm.faces:
        if len(f.verts) == 4 and f.material_index == 1: pass
    me_mats = [M['cloth'], M['bronze']]
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    me.uv_layers[0].name = 'UVMap'
    ob = bpy.data.objects.new(name, me)
    for m in me_mats: me.materials.append(m)
    return link(ob, group)

FIRES = []
def brazier(name, x, y, z0=0.0, s=1.0, group='props'):
    """منقل بلند برنزی روی پایه‌ی سنگی (مثل کانسپت)"""
    bm = bmesh.new()
    box(bm, (x, y, z0 + 0.32 * s), (0.95 * s, 0.95 * s, 0.64 * s), 3, 0.03)
    box(bm, (x, y, z0 + 0.7 * s), (0.62 * s, 0.62 * s, 0.12 * s), 0, 0.02)
    box(bm, (x, y, z0 + 1.25 * s), (0.4 * s, 0.4 * s, 1.0 * s), 0, 0.03)
    for zz in (0.82, 1.25, 1.68):
        box(bm, (x, y, z0 + zz * s), (0.5 * s, 0.5 * s, 0.08 * s), 0, 0.015)
    cyl(bm, (x, y, z0 + 1.75 * s), 0.18 * s, 0.24 * s, 0.14 * s, 20, 0)
    cyl(bm, (x, y, z0 + 1.89 * s), 0.24 * s, 0.62 * s, 0.42 * s, 28, 0)
    cyl(bm, (x, y, z0 + 2.29 * s), 0.66 * s, 0.66 * s, 0.07 * s, 28, 0)
    cyl(bm, (x, y, z0 + 2.2 * s), 0.58 * s, 0.5 * s, 0.1 * s, 24, 2)
    ob = mesh_obj(name, bm, [M['brass'], M['iron'], M['coal'], M['trim']], group)
    FIRES.append((x, y, z0 + 2.3 * s, 1.5 * s))
    return ob

def sconce(name, x, y, z, face_x=0.0, face_y=0.0, k=0.5, group='props'):
    bm = bmesh.new()
    box(bm, (x, y, z - 0.25), (0.14, 0.14, 0.45), 0)
    ox, oy = x + face_x * 0.16, y + face_y * 0.16
    cyl(bm, (ox, oy, z), 0.08, 0.17, 0.2, 14, 0)
    cyl(bm, (ox, oy, z + 0.17), 0.14, 0.14, 0.04, 14, 1)
    mesh_obj(name, bm, [M['bronze'], M['coal']], group)
    FIRES.append((ox, oy, z + 0.22, k))

def import_bronze(asset, loc, rot_z, scale, name, budget=9000, group='props', drop_mat=None):
    obs = import_model(asset, loc, rot_z, scale, group, name, budget=budget)
    for o in obs:
        nor = None
        for s in o.material_slots:
            if s.material and s.material.use_nodes:
                for n in s.material.node_tree.nodes:
                    if n.type == 'TEX_IMAGE' and n.image and 'nor' in n.image.name: nor = n.image
        if drop_mat:
            bm = bmesh.new(); bm.from_mesh(o.data)
            idx = [i for i, s in enumerate(o.material_slots) if s.material and drop_mat in s.material.name]
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in idx], context='FACES')
            bm.to_mesh(o.data); bm.free()
        mat = bronze_mat('M_Bronze_' + name, nor)
        o.data.materials.clear(); o.data.materials.append(mat)
    # پایین‌ترین نقطه روی loc
    zmin = min((o.matrix_world @ v.co).z for o in obs for v in o.data.vertices)
    for o in obs: o.location.z += loc.z - zmin
    return obs

# ---------------------------------------------------------------- چیدمان
log('build')
# اندازه‌ها (Blender: x چپ/راست، y عمق، z بالا) — مبارزها روی y=0 ، دوربین بازی حدود y=-6.2
TER_Y0, TER_Y1, TER_Z = 5.95, 8.95, 0.2           # سکوی سنگ‌فرش جلوی پله‌ها
RISE, TREAD, NSTEP = 0.2, 0.34, 9
GY = TER_Y1 + NSTEP * TREAD                        # جلوی دروازه (بالای پله‌ها)
GZ = TER_Z + NSTEP * RISE                          # کف سکوی دروازه
COL_X, COL_YS, COL_H = 7.0, [-5.6, -2.2, 1.2, 4.6, 7.9, 10.9], 4.9

bm = bmesh.new(); box(bm, (0, -3.0, -0.1), (30, 17.9, 0.2), 0)
mesh_obj('Floor', bm, [M['floor']], 'floor')
bm = bmesh.new()
box(bm, (0, (TER_Y0 + 0.25 + TER_Y1) / 2 + 0.6, TER_Z / 2), (30, TER_Y1 - TER_Y0 - 0.25 + 1.2, TER_Z), 0)
mesh_obj('Terrace', bm, [M['terrace']], 'floor')
bm = bmesh.new(); box(bm, (0, TER_Y0 + 0.13, TER_Z / 2 + 0.01), (30, 0.26, TER_Z + 0.02), 0, 0.02)
mesh_obj('TerraceCurb', bm, [M['trim']], 'arch')

# خورشید برنزی کف (زیر پای مبارزها)
bm = bmesh.new()
to = lambda x, y: Vector((x * 0.74, y * 0.74 - 0.35, 0.003))
up = Vector((0, 0, 0.005))
plate(bm, ring_quads(2.28, 2.4, 96) + ring_quads(2.0, 2.06, 96) + ring_quads(0.82, 0.9, 48) + ring_quads(0.5, 0.56, 40), to, up, 0)
plate(bm, [[(math.cos(a) * 0.4, math.sin(a) * 0.4) for a in [math.tau * k / 32 for k in range(32)]]], to, up * 0.6, 0)
rays = []
for k in range(16):
    a = math.tau * k / 16
    L = 1.85 if k % 2 == 0 else 1.45
    pts = []
    for side in (1, -1):
        seq = range(0, 11) if side == 1 else range(10, -1, -1)
        for i in seq:
            t = i / 10
            rr = 0.92 + t * (L - 0.92)
            wdt = 0.13 * (1 - t) ** 0.8 * side
            ang = a + 0.16 * math.sin(t * math.pi) + wdt / rr
            pts.append((math.cos(ang) * rr, math.sin(ang) * rr))
    rays.append(pts)
plate(bm, rays, to, up, 0)
tri_fill(bm)
mesh_obj('SunSigil', bm, [M['inlay'], M['inlay']], 'props')

# پله‌ها: دو پله‌ی پایین تمام‌عرض، بقیه بین دو پایه‌ی اسب
bm = bmesh.new()
for k in range(NSTEP):
    half = 5.6 if k < 2 else 2.9
    y0 = TER_Y1 + k * TREAD
    depth = GY + 2.5 - y0
    box(bm, (0, y0 + depth / 2, TER_Z + (k + 0.5) * RISE), (half * 2, depth, RISE), 0, 0.02)
mesh_obj('Stairs', bm, [M['stair']], 'arch')
# پایه‌های اسب
PED_Y0, PED_Y1, PED_Z = TER_Y1 + 2 * TREAD, GY + 0.1, TER_Z + 2 * RISE
for sx in (-1, 1):
    bm = bmesh.new()
    xc, yc = sx * 4.05, (PED_Y0 + PED_Y1) / 2
    hgt = 1.95
    box(bm, (xc, yc, PED_Z + 0.2), (2.5, PED_Y1 - PED_Y0 + 0.2, 0.4), 1, 0.03)
    box(bm, (xc, yc, PED_Z + 0.4 + (hgt - 0.8) / 2), (2.2, PED_Y1 - PED_Y0 - 0.1, hgt - 0.8), 0, 0.03)
    box(bm, (xc, PED_Y0 + 0.02, PED_Z + 0.4 + (hgt - 0.8) / 2), (1.75, 0.08, hgt - 1.15), 2, 0.01)   # نقش برجسته‌ی جلو
    box(bm, (xc - sx * 1.1, yc, PED_Z + 0.4 + (hgt - 0.8) / 2), (0.08, PED_Y1 - PED_Y0 - 0.5, hgt - 1.15), 2, 0.01)
    box(bm, (xc, yc, PED_Z + hgt - 0.3), (2.45, PED_Y1 - PED_Y0 + 0.15, 0.2), 1, 0.03)
    box(bm, (xc, yc, PED_Z + hgt - 0.1), (2.6, PED_Y1 - PED_Y0 + 0.3, 0.2), 1, 0.03)
    mesh_obj(f'Pedestal_{sx}', bm, [M['stone'], M['trim'], M['relief']], 'arch')
    # اسب برنزی روی دو پا
    import_bronze('horse_statue_01', Vector((xc - sx * 0.05, yc + 0.1, PED_Z + hgt)), math.pi - 0.42 if sx < 0 else 0.42, 15.5,
                  f'Horse_{sx}', budget=12000, drop_mat='base')

# دروازه‌ی بزرگ
GD, GX, OW, SPRING = 2.6, 3.9, 1.8, 1.75
for sx in (-1, 1):
    bm = bmesh.new()
    box(bm, (sx * (OW + GX) / 2, GY + GD / 2, GZ + 5.5), (GX - OW, GD, 11), 0)
    mesh_obj(f'GatePier_{sx}', bm, [M['wall']], 'arch')
    bm = bmesh.new()
    for xc, wdt in ((OW + 0.3, 0.6), (GX - 0.3, 0.6)):
        box(bm, (sx * xc, GY - 0.22, GZ + 0.25), (wdt + 0.2, 0.65, 0.5), 1, 0.03)
        box(bm, (sx * xc, GY - 0.2, GZ + 2.9), (wdt, 0.45, 4.9), 0, 0.03)
        box(bm, (sx * xc, GY - 0.24, GZ + 5.45), (wdt + 0.2, 0.55, 0.3), 1, 0.03)
        box(bm, (sx * xc, GY - 0.12, GZ + 2.9), (0.04, 0.3, 3.6), 2)          # شیار حکاکی
    mesh_obj(f'GatePilasters_{sx}', bm, [M['stone'], M['trim'], M['relief']], 'arch')
    sconce(f'GateLamp_{sx}', sx * (OW + 0.3), GY - 0.5, GZ + 2.2, face_y=-1, k=0.6)
arch_wall('GateArch', (-OW, GY + GD / 2), (OW, GY + GD / 2), GZ, SPRING, GZ + 11, GD, mat='wall', ring_w=0.62)
# قاب حکاکی دور قوس و پنل‌های کنار دروازه
bm = bmesh.new()
nseg = 40
for i in range(nseg):
    t0, t1 = math.pi * i / nseg, math.pi * (i + 1) / nseg
    quad = [(math.cos(t0) * (OW + 0.66), math.sin(t0) * (OW + 0.66)), (math.cos(t0) * (OW + 1.0), math.sin(t0) * (OW + 1.0)),
            (math.cos(t1) * (OW + 1.0), math.sin(t1) * (OW + 1.0)), (math.cos(t1) * (OW + 0.66), math.sin(t1) * (OW + 0.66))]
    plate(bm, [quad], lambda x, y: Vector((x, GY - 0.02, GZ + SPRING + y)), Vector((0, -0.12, 0)), 0)
for sx in (-1, 1):
    box(bm, (sx * 2.85, GY - 0.05, GZ + 2.6), (0.85, 0.14, 4.0), 0, 0.02)
    box(bm, (sx * 2.85, GY - 0.03, GZ + 0.45), (1.05, 0.12, 0.2), 1, 0.02)
    box(bm, (sx * 2.85, GY - 0.03, GZ + 4.7), (1.05, 0.12, 0.2), 1, 0.02)
mesh_obj('GateCarving', bm, [M['relief'], M['trim']], 'arch')
bm = bmesh.new()
box(bm, (0, GY - 0.3, GZ + 5.85), (GX * 2 + 0.8, 0.7, 0.36), 0, 0.03)        # قرنیز اول
box(bm, (0, GY - 0.08, GZ + 6.95), (GX * 2 - 0.4, 0.2, 1.8), 1, 0.02)        # کتیبه‌ی حکاکی
box(bm, (0, GY - 0.35, GZ + 8.05), (GX * 2 + 1.0, 0.8, 0.4), 0, 0.03)        # قرنیز دوم
box(bm, (0, GY + GD / 2, GZ + 9.9), (GX * 2 - 0.6, GD - 0.4, 3.3), 2)       # طبقه‌ی بالا
box(bm, (0, GY - 0.02, GZ + 9.9), (2.2, 0.1, 2.2), 1, 0.02)
mesh_obj('GateUpper', bm, [M['trim'], M['relief'], M['wall']], 'arch')
# بام دروازه: یک بام شیب‌دار رو به جلو با دو سر برگشته (دوران 90 درجه از bam کناری)
r = curved_roof('GateRoof', 1, -GX - 1.4, GX + 1.4, GY - 1.0, GY + GD / 2, GZ + 11.6, GZ + 13.4, lift=0.9, lift_len=2.0)
for v in r.data.vertices:
    x, y, z = v.co
    v.co = Vector((y, x, z))       # محور x و y جابه‌جا: شیب رو به دوربین
r.data.flip_normals()
# نشان شعله‌ی بالای دروازه
bm = bmesh.new()
toG = lambda x, y: Vector((x, GY - 0.36, GZ + 6.95 + y))
th = Vector((0, -0.08, 0))
plate(bm, ring_quads(0.78, 0.92, 64), toG, th, 0)
plate(bm, [[(x * 0.85, y * 0.85 - 0.62) for (x, y) in flame_outline(0.9, 1.5, 0.1)]], toG, th * 1.6, 1)
for sx in (-1, 1):
    plate(bm, [[(sx * 0.42 + x * 0.42, y * 0.42 - 0.5) for (x, y) in flame_outline(0.9, 1.4, -0.25 * sx)]], toG, th * 1.3, 1)
tri_fill(bm)
mesh_obj('GateEmblem', bm, [M['bronze'], M['gold']], 'props')
# سکوی پشت دروازه و دیوارهای کناری تا ساختمان‌ها
bm = bmesh.new()
box(bm, (0, GY + 2.2, GZ / 2), (GX * 2, 4.4, GZ), 0)
for sx in (-1, 1):
    box(bm, (sx * (GX + 3.3), GY + 1.0, 5.0), (6.6, 1.4, 10), 0)
mesh_obj('GateBase', bm, [M['wall']], 'arch')

# ساختمان‌های دو طرف
for sx in (-1, 1):
    for i, y in enumerate(COL_YS):
        carved_pillar(f'Col_{sx}_{i}', sx * COL_X, y, COL_H, 1.25)
        sconce(f'Torch_{sx}_{i}', sx * (COL_X - 0.62), y, 2.55, face_x=-sx, k=0.5)
    bm = bmesh.new()
    y0w, y1w = -12.0, GY + 0.4
    box(bm, (sx * (COL_X + 0.0), (y0w + y1w) / 2, COL_H + 0.3), (0.9, y1w - y0w, 0.6), 0, 0.02)          # تیر اصلی
    box(bm, (sx * (COL_X + 1.3), (y0w + y1w) / 2, COL_H + 0.66), (3.2, y1w - y0w, 0.12), 0)            # سقف رواق
    for y in COL_YS:                                                                             # براکت‌ها
        box(bm, (sx * (COL_X - 0.1), y, COL_H + 0.75), (1.0, 0.9, 0.3), 0, 0.02)
        box(bm, (sx * (COL_X - 0.35), y, COL_H + 1.05), (1.6, 0.6, 0.3), 0, 0.02)
    box(bm, (sx * (COL_X - 0.95), (y0w + y1w) / 2, COL_H + 1.3), (0.35, y1w - y0w, 0.35), 0)          # پرلین لبه
    for k_ in range(int((y1w - y0w) / 0.55)):                                                     # تیرک‌های زیر لبه
        yy = y0w + 0.3 + k_ * 0.55
        box(bm, (sx * (COL_X - 0.9), yy, COL_H + 1.05), (2.9, 0.12, 0.14), 0)
    mesh_obj(f'Beams_{sx}', bm, [M['wood']], 'arch')
    # دیوار پشت رواق: پایه‌ی سنگی، درهای میله‌دار، پنل‌های چوبی
    bm = bmesh.new()
    box(bm, (sx * (COL_X + 2.6), (y0w + y1w) / 2, COL_H / 2 + 0.4), (0.7, y1w - y0w, COL_H + 0.8), 0)
    mesh_obj(f'BackWall_{sx}', bm, [M['wall']], 'arch')
    for i in range(len(COL_YS) - 1):
        yc = (COL_YS[i] + COL_YS[i + 1]) / 2
        bm = bmesh.new()
        xw = sx * (COL_X + 2.22)
        box(bm, (xw, yc, 1.75), (0.06, 2.3, 3.5), 3)                         # تاریکی داخل
        box(bm, (xw - sx * 0.05, yc - 1.25, 1.8), (0.22, 0.22, 3.6), 0, 0.02)   # چارچوب
        box(bm, (xw - sx * 0.05, yc + 1.25, 1.8), (0.22, 0.22, 3.6), 0, 0.02)
        box(bm, (xw - sx * 0.05, yc, 3.6), (0.24, 2.72, 0.26), 0, 0.02)
        for b_ in range(11):
            yy = yc - 1.05 + b_ * 0.21
            cyl(bm, (xw - sx * 0.1, yy, 0.1), 0.028, 0.028, 3.45, 8, 1)
        for zz in (0.8, 1.8, 2.8):
            box(bm, (xw - sx * 0.1, yc, zz), (0.06, 2.3, 0.07), 1)
        box(bm, (xw - sx * 0.02, yc, 4.35), (0.12, 2.4, 1.1), 2, 0.02)        # پنل چوبی بالای در
        mesh_obj(f'Door_{sx}_{i}', bm, [M['wood'], M['iron'], M['door'], M['interior']], 'arch')
        banner(f'Banner_{sx}_{i}', sx * (COL_X - 0.8), yc, COL_H + 0.45, 1.35, 3.4, -sx)
    curved_roof(f'Roof_{sx}', sx, y0w - 0.6, y1w + 0.9, COL_X - 2.3, COL_X + 4.2, COL_H + 0.95, COL_H + 4.4,
                lift=1.25, lift_len=3.6, ends=(False, True))
    # منقل‌های بزرگ جلو
    brazier(f'Brazier_{sx}', sx * 5.95, TER_Y0 + 0.45, TER_Z, 1.08)

# پشت دوربین (برای نماهای سینمایی)
bm = bmesh.new(); box(bm, (0, -12.4, 5.0), (30, 0.8, 10), 0)
mesh_obj('BackWallSouth', bm, [M['wall']], 'arch')
for i, x in enumerate([-3.7, 0.0, 3.7]):
    carved_pillar(f'ColSouth_{i}', x, -11.4, COL_H, 1.1)

# گنج: صندوق‌ها، گلدون‌های برنجی و سکه‌های واقعی
log('treasure')
chests = [((-4.85, 7.45), 0.22, 1.4), ((-3.45, 8.25), -0.12, 1.1), ((4.85, 7.4), -0.25, 1.45)]
for k, ((x, y), rz, sc) in enumerate(chests):
    import_model('treasure_chest', Vector((x, y, TER_Z)), rz, sc, budget=9000, name=f'Chest{k}')
import_model('brass_vase_01', Vector((-6.55, 7.6, TER_Z)), 0.3, 1.7, budget=4000, name='VaseL')
import_model('brass_vase_02', Vector((6.6, 7.5, TER_Z)), 0.8, 2.1, budget=4000, name='VaseR')
import_model('brass_pot_01', Vector((3.65, 8.1, TER_Z)), 0.4, 1.7, budget=2500, name='PotR')
bm = bmesh.new()
# تپه‌ی سکه توی صندوق باز سمت راست
(cx, cy), rz, sc = chests[2]
Mx = Matrix.Translation((cx, cy, TER_Z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Scale(sc, 4)
for i in range(520):
    while True:
        u, v = rnd.uniform(-1, 1), rnd.uniform(-1, 1)
        if u * u + v * v <= 1: break
    hgt = 0.47 + 0.16 * (1 - (u * u + v * v)) ** 0.6 + rnd.uniform(-0.012, 0.012)
    p = Mx @ Vector((u * 0.42, v * 0.22, hgt))
    n = (Vector((u * 0.6, v * 0.9, 1)) + Vector((rnd.uniform(-.5, .5), rnd.uniform(-.5, .5), 0))).normalized()
    add_coin(bm, p, n, rnd.uniform(0.03, 0.04) * 1.15)
# سکه‌های ریخته روی سکو و زمین
for (x0, y0, rad, n) in [(5.0, 6.7, 0.9, 70), (4.1, 6.3, 0.6, 30), (-4.6, 6.8, 0.8, 45), (-3.2, 7.4, 0.5, 20), (0.0, 6.1, 3.5, 30),
                         (5.6, 5.6, 0.9, 18), (-5.4, 5.7, 0.8, 14)]:
    for i in range(n):
        a = rnd.random() * math.tau; d = rad * math.sqrt(rnd.random())
        x, y = x0 + math.cos(a) * d, y0 + math.sin(a) * d
        z = TER_Z if y > TER_Y0 + 0.26 else 0.0
        if abs(x) < 5.6 and y > TER_Y1 - 0.05: continue
        add_coin(bm, Vector((x, y, z + 0.004)), Vector((rnd.uniform(-.25, .25), rnd.uniform(-.25, .25), 1)).normalized(), rnd.uniform(0.032, 0.042))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
for f in bm.faces: f.smooth = True
mesh_obj('Coins', bm, [M['gold']], 'coins')

# ---------------------------------------------------------------- پس‌زمینه: ماه، صخره و معبد دوردست، مه
log('backdrop')
def mountain(name, cx, cy, base_r, peak, z0=-40.0, seed=1, mat='rock', sharp=1.6):
    bm = bmesh.new()
    res = bmesh.ops.create_cone(bm, cap_ends=False, segments=48, radius1=base_r, radius2=0.0, depth=1.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=7, use_grid_fill=True)
    rr = random.Random(seed)
    ph = [rr.random() * 6.28 for _ in range(6)]
    for v in bm.verts:
        t = v.co.z + 0.5                       # 0 پایین ، 1 قله
        ang = math.atan2(v.co.y, v.co.x)
        k = 1 + 0.22 * math.sin(ang * 3 + ph[0]) + 0.12 * math.sin(ang * 7 + ph[1]) + 0.07 * math.sin(ang * 13 + ph[2] + t * 4)
        rad = (1 - t) ** sharp * base_r * k
        h = z0 + t * (peak - z0) * (1 + 0.05 * math.sin(ang * 5 + ph[3]))
        v.co = Vector((cx + math.cos(ang) * rad, cy + math.sin(ang) * rad, h))
    return mesh_obj(name, bm, [M[mat]], 'far')
mountain('Cliff', 0, 200, 24, 15.5, seed=3, sharp=0.5)
for (n, cx, cy, r, pk, sd) in [('MtL1', -46, 175, 30, 30, 5), ('MtL2', -95, 260, 55, 62, 7), ('MtL3', -170, 380, 90, 105, 9),
                                ('MtR1', 48, 185, 28, 26, 11), ('MtR2', 100, 270, 60, 70, 13), ('MtR3', 185, 400, 95, 115, 15),
                                ('MtC', -20, 470, 110, 85, 17)]:
    mountain(n, cx, cy, r, pk, seed=sd, sharp=1.25)
# کاج‌ها روی صخره‌ها
bm = bmesh.new()
for i in range(70):
    a = rnd.random() * math.tau; d = rnd.uniform(14, 30)
    x, y = math.cos(a) * d, 200 + math.sin(a) * d * 0.7
    if y < 186 and abs(x) < 16: continue
    hh = rnd.uniform(5, 10)
    for k in range(3):
        cyl(bm, (x, y, 12 + k * hh * 0.28 - d * 0.18), hh * 0.3 * (1 - k * 0.25), 0.0, hh * 0.45, 7, 0)
for (cx, cy, rad, base) in [(-44, 172, 16, 22), (46, 182, 14, 18)]:
    for i in range(35):
        a = rnd.random() * math.tau; d = rad * math.sqrt(rnd.random())
        hh = rnd.uniform(5, 9)
        x, y = cx + math.cos(a) * d, cy + math.sin(a) * d
        zb = base * (1 - (d / rad) ** 1.25) + 2
        for k in range(3):
            cyl(bm, (x, y, zb + k * hh * 0.28), hh * 0.3 * (1 - k * 0.25), 0.0, hh * 0.45, 7, 0)
mesh_obj('Pines', bm, [M['pine']], 'far')
# معبد دوردست (پاگودا) با پنجره‌های روشن
bm = bmesh.new()
PX, PY, z = 0.0, 196.0, 16.5
for k, (w, h) in enumerate([(20, 3.4), (15, 2.7), (11, 2.4), (7.6, 2.1)]):
    box(bm, (PX, PY, z + h / 2), (w * 0.7, w * 0.55, h), 0)
    for j in range(max(3, int(w / 3))):
        xx = PX - w * 0.3 + (j + 0.5) * (w * 0.6) / max(3, int(w / 3))
        box(bm, (xx, PY - w * 0.275 - 0.05, z + h * 0.45), (w * 0.06, 0.1, h * 0.42), 2)
    ew, ed = w * 1.18, w * 0.95
    g = bmesh.ops.create_grid(bm, x_segments=14, y_segments=10, size=0.5)
    for v in g['verts']:
        u, t = v.co.x * 2, v.co.y * 2
        lift = (abs(u) ** 6 + abs(t) ** 6) * 0.1 * w
        v.co = Vector((PX + u * ew / 2, PY + t * ed / 2, z + h + 0.1 + lift + (1 - max(abs(u), abs(t))) ** 1.6 * w * 0.16))
    for f in {f for v in g['verts'] for f in v.link_faces}: f.material_index = 1
    z += h + w * 0.1 + 0.2
cyl(bm, (PX, PY, z - 0.5), 0.35, 0.05, 6, 8, 1)
mesh_obj('Pagoda', bm, [M['pagoda'], M['rock'], M['window']], 'far')
# ماه و هاله
MOON = Vector((13.0, 250.0, 38.0))
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=8.0)
for v in bm.verts: v.co += MOON
for f in bm.faces: f.smooth = True
mesh_obj('Moon', bm, [M['moon']], 'far')
def card(name, c, w, h, mat, group='far', face=Vector((0, -1, 0))):
    bm = bmesh.new()
    g = bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    for v in g['verts']: v.co = Vector((c[0] + v.co.x * 2 * w / 2, c[1], c[2] + v.co.y * 2 * h / 2))
    return mesh_obj(name, bm, [M[mat]], group)
card('MoonHalo', MOON + Vector((0, 6, 0)), 70, 70, 'halo')
# مه و ابر (لایه‌لایه)
for k, (y, zc, h, w) in enumerate([(70, 2, 14, 140), (110, 6, 20, 220), (150, 9, 22, 300), (185, 11, 18, 360), (240, 14, 26, 480), (330, 20, 40, 700)]):
    card(f'Mist{k}', (0, y, zc), w, h, 'mistlow' if k < 2 else 'mist')
for k, (x, y, zc, w, h) in enumerate([(-60, 420, 95, 260, 70), (90, 440, 120, 300, 80), (20, 460, 60, 420, 60), (-150, 480, 150, 300, 90)]):
    card(f'Cloud{k}', (x, y, zc), w, h, 'cloud')

# کارت منظره (از دید دوربین بازی دهانه رو دقیق پر می‌کنه)
VIMG, (VW, VH, PADX, PADT, CW, CH, ACX, ACY, AR) = vista_image()
if MODE == 'vista':           # فقط منظره (بدون bake): out_dir/vista.jpg
    VIMG.filepath_raw = os.path.join(OUT, 'vista.jpg'); VIMG.file_format = 'JPEG'
    VIMG.save(filepath=os.path.join(OUT, 'vista.jpg'), quality=92)
    sys.exit(0)
VY = 60.0
VK = (VY + 6.2) / (GY + GD / 2 + 6.2)
camz = 1.72
# دهانه: x ±OW ، بالا GZ+SPRING+OW ، پایین برش (y=CH) حدود 18٪ بالاتر از کف دهانه
ztop = GZ + SPRING + OW - 0.3
zbot = ztop - (CH - (ACY - AR)) / (2 * AR) * (SPRING + OW) * 0.88
mpx = (2 * OW * VK) / (2 * AR) * 0.9
def vx(px_): return (px_ - (PADX + ACX)) * mpx
mpy = ((ztop - zbot) * VK) / (CH - (ACY - AR))
def vz(py_): return camz + (ztop - camz) * VK - (py_ - (PADT + ACY - AR)) * mpy
bm = bmesh.new(); uvl = bm.loops.layers.uv.verify()
vs = [bm.verts.new((vx(a), VY, vz(b))) for (a, b) in ((0, VH), (VW, VH), (VW, 0), (0, 0))]
f = bm.faces.new(vs)
for l, uvv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uvl].uv = uvv
me = bpy.data.meshes.new('Vista'); bm.to_mesh(me); bm.free(); me.uv_layers[0].name = 'UVMap'
vm = bpy.data.materials.new('M_Vista'); vm.use_nodes = True
MATINFO['M_Vista'] = {'image': 'vista'}
nt = vm.node_tree; nt.nodes.clear()
o_ = nt.nodes.new('ShaderNodeOutputMaterial'); t_ = nt.nodes.new('ShaderNodeTexImage'); t_.image = VIMG; t_.extension = 'EXTEND'
e_ = nt.nodes.new('ShaderNodeEmission'); e_.inputs['Strength'].default_value = 0.9
nt.links.new(t_.outputs['Color'], e_.inputs['Color']); nt.links.new(e_.outputs[0], o_.inputs['Surface'])
me.materials.append(vm)
vista_ob = bpy.data.objects.new('Vista', me); scene.collection.objects.link(vista_ob)
vista_ob.visible_diffuse = False; vista_ob.visible_shadow = False; vista_ob.visible_glossy = True

# شعله‌های پیش‌نمایش با همون flipbook آتیش بازی (فقط رندر؛ بازی خودش آتیش می‌سازه)
FIREDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'games', 'duel', 'assets', 'models', 'azar')
FB = json.load(open(os.path.join(FIREDIR, 'fire.json')))
def flip_mat(kind, frame):
    m = bpy.data.materials.new('FX_' + kind); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'
    info = FB[kind]; c, r = frame % info['cols'], frame // info['cols']
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1 / info['cols'], 1 / info['rows'], 1)
    mp.inputs['Location'].default_value = (c / info['cols'], 1 - (r + 1) / info['rows'], 0)
    nt.links.new(uv.outputs['UV'], mp.inputs['Vector'])
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(FIREDIR, f'fire_{kind}.jpg'), check_existing=True)
    t.image.colorspace_settings.name = 'Non-Color'; t.extension = 'CLIP'
    nt.links.new(mp.outputs['Vector'], t.inputs['Vector'])
    # رنگ آتیش مثل fire.js: L = s² · gain ، c = 1 - exp(-k · L^p) برای هر کانال
    sep_ = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs['Color'], sep_.inputs['Color'])
    th = nt.nodes.new('ShaderNodeMapRange'); th.inputs['From Min'].default_value = 0.3; th.inputs['From Max'].default_value = 1.0
    nt.links.new(sep_.outputs['Red'], th.inputs['Value'])
    sq = nt.nodes.new('ShaderNodeMath'); sq.operation = 'POWER'; sq.inputs[1].default_value = 2.0
    nt.links.new(th.outputs[0], sq.inputs[0])
    gl = nt.nodes.new('ShaderNodeMath'); gl.operation = 'MULTIPLY'; gl.inputs[1].default_value = 2.4
    nt.links.new(sq.outputs[0], gl.inputs[0])
    cmb = nt.nodes.new('ShaderNodeCombineColor')
    for ch, kk, pp in (('Red', 2.6, 1.15), ('Green', 0.62, 1.75), ('Blue', 0.055, 2.6)):
        a1 = nt.nodes.new('ShaderNodeMath'); a1.operation = 'POWER'; a1.inputs[1].default_value = pp
        nt.links.new(gl.outputs[0], a1.inputs[0])
        a2 = nt.nodes.new('ShaderNodeMath'); a2.operation = 'MULTIPLY'; a2.inputs[1].default_value = -kk
        nt.links.new(a1.outputs[0], a2.inputs[0])
        a3 = nt.nodes.new('ShaderNodeMath'); a3.operation = 'EXPONENT'; nt.links.new(a2.outputs[0], a3.inputs[0])
        a4 = nt.nodes.new('ShaderNodeMath'); a4.operation = 'SUBTRACT'; a4.inputs[0].default_value = 1.0
        nt.links.new(a3.outputs[0], a4.inputs[1]); nt.links.new(a4.outputs[0], cmb.inputs[ch])
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = 3.4
    nt.links.new(cmb.outputs['Color'], em.inputs['Color'])
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    add = nt.nodes.new('ShaderNodeAddShader')
    nt.links.new(tr.outputs[0], add.inputs[0]); nt.links.new(em.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], out.inputs['Surface'])
    return m, info['h'] / info['w']
fx_objs = []
for i, (x, y, z, k) in enumerate(FIRES if 'nofx' not in argv else []):
    kind = 'bowl' if k > 1 else 'torch'
    m, asp = flip_mat(kind, (i * 7) % FB[kind]['frames'])
    w = (1.2 if kind == 'bowl' else 0.8) * k
    h = w * asp
    bm = bmesh.new(); uvl = bm.loops.layers.uv.verify()
    vs = [bm.verts.new((x + dx * w / 2, y - 0.05, z - 0.08 * k + dz * h)) for (dx, dz) in ((-1, 0), (1, 0), (1, 1), (-1, 1))]
    f = bm.faces.new(vs)
    for l, uvv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uvl].uv = uvv
    me = bpy.data.meshes.new('FX'); bm.to_mesh(me); bm.free()
    me.uv_layers[0].name = 'UVMap'; me.materials.append(m)
    o = bpy.data.objects.new('FX_Fire', me); scene.collection.objects.link(o); fx_objs.append(o)
    o.visible_diffuse = False; o.visible_shadow = False; o.visible_transmission = False; o.visible_volume_scatter = False


# ---------------------------------------------------------------- آسمان شب و نور
log('lights')
world = bpy.data.worlds.new('W'); scene.world = world
world.use_nodes = True
wt = world.node_tree; wt.nodes.clear()
wout = wt.nodes.new('ShaderNodeOutputWorld')
tc = wt.nodes.new('ShaderNodeTexCoord')
sep = wt.nodes.new('ShaderNodeSeparateXYZ'); wt.links.new(tc.outputs['Generated'], sep.inputs['Vector'])
grad = wt.nodes.new('ShaderNodeMapRange'); grad.inputs['From Min'].default_value = 0.0; grad.inputs['From Max'].default_value = 0.45
wt.links.new(sep.outputs['Z'], grad.inputs['Value'])
skyc = wt.nodes.new('ShaderNodeMix'); skyc.data_type = 'RGBA'
skyc.inputs['A'].default_value = (0.055, 0.075, 0.14, 1); skyc.inputs['B'].default_value = (0.008, 0.012, 0.035, 1)
wt.links.new(grad.outputs[0], skyc.inputs['Factor'])
# درخشش دور ماه
mdir = (MOON - Vector((0, -6.2, 1.72))).normalized()
dot = wt.nodes.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; dot.inputs[1].default_value = mdir
nrm = wt.nodes.new('ShaderNodeVectorMath'); nrm.operation = 'NORMALIZE'
wt.links.new(tc.outputs['Generated'], nrm.inputs[0]); wt.links.new(nrm.outputs['Vector'], dot.inputs[0])
mg = wt.nodes.new('ShaderNodeMapRange'); mg.inputs['From Min'].default_value = 0.9; mg.inputs['From Max'].default_value = 1.0
wt.links.new(dot.outputs['Value'], mg.inputs['Value'])
mgp = wt.nodes.new('ShaderNodeMath'); mgp.operation = 'POWER'; mgp.inputs[1].default_value = 3.0
wt.links.new(mg.outputs[0], mgp.inputs[0])
glow = wt.nodes.new('ShaderNodeMix'); glow.data_type = 'RGBA'; glow.blend_type = 'ADD'
glow.inputs['B'].default_value = (0.22, 0.28, 0.42, 1)
wt.links.new(mgp.outputs[0], glow.inputs['Factor']); wt.links.new(skyc.outputs['Result'], glow.inputs['A'])
# ستاره‌ها
vo = wt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 260
wt.links.new(nrm.outputs['Vector'], vo.inputs['Vector'])
st = wt.nodes.new('ShaderNodeMapRange'); st.inputs['From Min'].default_value = 0.035; st.inputs['From Max'].default_value = 0.0
wt.links.new(vo.outputs['Distance'], st.inputs['Value'])
stp = wt.nodes.new('ShaderNodeMath'); stp.operation = 'POWER'; stp.inputs[1].default_value = 4.0
wt.links.new(st.outputs[0], stp.inputs[0])
stm = wt.nodes.new('ShaderNodeMath'); stm.operation = 'MULTIPLY'
wt.links.new(stp.outputs[0], stm.inputs[0]); wt.links.new(vo.outputs['Color'], stm.inputs[1])
up = wt.nodes.new('ShaderNodeMapRange'); up.inputs['From Min'].default_value = 0.04; up.inputs['From Max'].default_value = 0.2
wt.links.new(sep.outputs['Z'], up.inputs['Value'])
stf = wt.nodes.new('ShaderNodeMath'); stf.operation = 'MULTIPLY'
wt.links.new(stm.outputs[0], stf.inputs[0]); wt.links.new(up.outputs[0], stf.inputs[1])
sta = wt.nodes.new('ShaderNodeMix'); sta.data_type = 'RGBA'; sta.blend_type = 'ADD'
sta.inputs['B'].default_value = (1.4, 1.45, 1.6, 1)
wt.links.new(stf.outputs[0], sta.inputs['Factor']); wt.links.new(glow.outputs['Result'], sta.inputs['A'])
bgc = wt.nodes.new('ShaderNodeBackground'); wt.links.new(sta.outputs['Result'], bgc.inputs['Color'])
bgl = wt.nodes.new('ShaderNodeBackground'); bgl.inputs['Color'].default_value = (0.03, 0.04, 0.08, 1)
lp = wt.nodes.new('ShaderNodeLightPath')
wmx = wt.nodes.new('ShaderNodeMixShader')
wt.links.new(lp.outputs['Is Camera Ray'], wmx.inputs[0]); wt.links.new(bgl.outputs[0], wmx.inputs[1]); wt.links.new(bgc.outputs[0], wmx.inputs[2])
wt.links.new(wmx.outputs[0], wout.inputs['Surface'])

def add_light(name, kind, loc, energy, color, size=0.2, aim=None, shape=None, size_y=None):
    ld = bpy.data.lights.new(name, kind)
    ld.energy = energy; ld.color = color
    if kind in ('POINT', 'SPOT'): ld.shadow_soft_size = size
    if kind == 'AREA':
        ld.size = size
        if size_y: ld.shape = 'RECTANGLE'; ld.size_y = size_y
    ob = bpy.data.objects.new(name, ld)
    ob.location = loc
    if aim is not None:
        ob.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(ob)
    return ob
for (x, y, z, k) in FIRES:
    add_light('Fire', 'POINT', (x - (0.35 * math.copysign(1, x) if k > 1 else 0), y - (0.3 if k > 1 else 0), z + 0.45 * k), (330 if k > 1 else 360) * k * k, (1.0, 0.45, 0.13), 0.25 * k)
# مهتاب از پشت دروازه
moon = add_light('MoonSun', 'SUN', (0, 0, 30), 1.4, (0.55, 0.67, 1.0), aim=(0, -30, -5))
moon.rotation_euler = (-(MOON.normalized())).to_track_quat('-Z', 'Y').to_euler()
moon.data.angle = math.radians(1.5)
# نور سرد دهانه‌ی دروازه روی پله‌ها و حیاط
add_light('GateGlow', 'AREA', (0, GY + 10, GZ + 5.0), 2600, (0.55, 0.68, 1.0), 6.0, aim=(0, GY - 4, 0.6), size_y=4.0)
# پرکننده‌ی سرد ملایم از بالا
add_light('Fill', 'AREA', (0, -4, 12), 500, (0.55, 0.65, 1.0), 16, aim=(0, 6, 0))

# ---------------------------------------------------------------- دوربین بازی
cam_d = bpy.data.cameras.new('GameCam')
cam_d.sensor_fit = 'VERTICAL'; cam_d.angle_y = 0.72; cam_d.clip_end = 900
cam = bpy.data.objects.new('GameCam', cam_d)
scene.collection.objects.link(cam)
def aim_cam(pos, tgt, ang=0.72):
    cam.location = pos
    cam.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    cam_d.angle_y = ang
aim_cam((0, -6.5, 1.72), (0, 0, 1.12))
scene.camera = cam
scene.render.resolution_x, scene.render.resolution_y = 1280, 720

scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Punchy'
scene.view_settings.exposure = 0.3
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.cycles.transparent_max_bounces = 24
scene.render.use_persistent_data = True

if MODE == 'preview':
    scene.cycles.samples = SAMPLES
    scene.use_nodes = True
    ct = scene.compositing_node_group if hasattr(scene, 'compositing_node_group') else None
    try:
        if ct is None:
            ct = bpy.data.node_groups.new('Grade', 'CompositorNodeTree'); scene.compositing_node_group = ct
        rl = ct.nodes.new('CompositorNodeRLayers')
        cb = ct.nodes.new('CompositorNodeColorBalance')
        for k_, v_ in (('Color Lift', (0.99, 0.99, 1.03)), ('Color Gain', (1.12, 1.02, 0.88))):
            sock = next((i for i in cb.inputs if i.identifier == k_), None)
            if sock: sock.default_value = (*v_, 1)
        outn = ct.nodes.new('NodeGroupOutput') if hasattr(ct, 'interface') else ct.nodes.new('CompositorNodeComposite')
        if hasattr(ct, 'interface') and not ct.interface.items_tree:
            ct.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
        ct.links.new(rl.outputs['Image'], cb.inputs['Image']); ct.links.new(cb.outputs['Image'], outn.inputs[0])
    except Exception as e:
        log('grade skipped', e)
    shots = [('preview_game', (0, -6.2, 1.72), (0, 0, 1.12), 0.72),
             ('preview_wide', (0, -8.3, 1.72), (0, 0, 1.12), 0.72),
             ('preview_side', (2.2, -5.4, 1.72), (2.4, 0, 1.12), 0.72),
             ('preview_high', (0, -10.5, 6.0), (0, 8, 2.2), 0.9)]
    only = argv[4].split(',') if len(argv) > 4 else None
    for (nm, p_, t_, a_) in shots:
        if only and nm not in only: continue
        aim_cam(p_, t_, a_)
        scene.render.filepath = os.path.join(OUT, nm + '.png')
        bpy.ops.render.render(write_still=True)
        log(nm, 'done')
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'arena_src.blend'))
    sys.exit(0)
aim_cam((0, -6.5, 1.72), (0, 0, 1.12))
for o in fx_objs: bpy.data.objects.remove(o, do_unlink=True)

# ---------------------------------------------------------------- bake
# دو نوع گروه:
#  lm   (floor, arch): فقط «نورِ رسیده» (irradiance، بدون رنگ ماده) در UV دوم پخته می‌شه؛ Babylon بافت‌های
#        تکرارشونده‌ی اصلی (جزئیات بالا) رو × این lightmap نمایش می‌ده.
#  full (props, far): رنگ + نور + براقی (از دید دوربین بازی) کامل پخته می‌شه؛ Babylon بدون نور نمایشش می‌ده
#        (هر گروه = یک ماده = یک draw call).
# رمزگذاری هر دو: مقدار خطی / LM_SCALE ، بعد sRGB → JPG. در Babylon: texture.level = LM_SCALE.
import numpy as np
LM_SCALE = 4.0
KIND = {'floor': 'lm', 'arch': 'lm', 'props': 'full', 'coins': 'full'}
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

# پس‌زمینه‌ی مدل‌شده فقط برای پیش‌نمایش‌های باز بود؛ بازی پشت دروازه کارت منظره رو نشون می‌ده
for o in GROUPS.pop('far', []): bpy.data.objects.remove(o, do_unlink=True)
VIMG.filepath_raw = os.path.join(OUT, 'vista.jpg'); VIMG.file_format = 'JPEG'
VIMG.save(filepath=os.path.join(OUT, 'vista.jpg'), quality=92)
# بافت‌های تکرارشونده برای بازی (1024، زمین 2048)، با اشباع رنگ همون ماده
os.makedirs(os.path.join(OUT, 'tex'), exist_ok=True)
texsat = {}
for mi_ in MATINFO.values():
    if mi_.get('tex'): texsat[mi_['tex']] = (min(texsat.get(mi_['tex'], (9, False))[0], mi_.get('sat', 1.0)), texsat.get(mi_['tex'], (9, False))[1] or mi_.get('wet'))
for t_, (sat_, wet_) in texsat.items():
    for kind_ in (['Diffuse', 'nor_gl'] if wet_ else ['Diffuse']):
        im = bpy.data.images.load(os.path.join(ASSETS, 'tex', t_, kind_ + '.jpg'))
        size_ = 2048 if t_ == 'monastery_stone_floor' else 1024
        im.scale(size_, size_)
        if kind_ == 'Diffuse' and sat_ < 1:
            a_ = np.empty(size_ * size_ * 4, np.float32); im.pixels.foreach_get(a_); a_ = a_.reshape(-1, 4)
            lum = a_[:, :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32)
            a_[:, :3] = lum[:, None] + (a_[:, :3] - lum[:, None]) * sat_
            im.pixels.foreach_set(a_.ravel())
        im.filepath_raw = os.path.join(OUT, 'tex', f'{t_}_{kind_}.jpg'); im.file_format = 'JPEG'
        im.save(filepath=os.path.join(OUT, 'tex', f'{t_}_{kind_}.jpg'), quality=88)
log('textures', list(texsat))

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
           'materials': {k: v for k, v in MATINFO.items() if any(m.name == k for m in used)},
           # کارت منظره پشت دروازه (مختصات Babylon: x، بالا، عمق)
           'vista': {'x0': vx(0), 'x1': vx(VW), 'top': vz(0), 'bottom': vz(VH), 'z': VY},
           'gate': {'z': GY, 'depth': GD, 'floor': GZ, 'half': OW, 'top': GZ + SPRING + OW}},
          open(os.path.join(OUT, 'arena.json'), 'w'), indent=1)
log('done')
