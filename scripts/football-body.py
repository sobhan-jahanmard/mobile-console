# Makes Football's player: games/football/assets/player.bin. Clothes, boots, legs and hair are our own formulas (distance to rounded
# cones and ellipsoids, melted together), turned into meshes here. Head, neck, arms and hands start from the realistic male body of
# Blender Studio's Human Base Meshes (CC0, docs/asset-licences.md): moved onto our joints, joined to our neck, made lighter. Everything
# is bound to the joints of games/football/rig.js.
#
#   "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" -b --factory-startup --disable-autoexec -P scripts/football-body.py
#
# The base mesh is not in the repository. Unpack human-base-meshes-bundle-v1.4.1.zip and give its .blend in HUMAN_BASE, or keep it at
# the place below. About a minute.
import json, os, re, struct, sys, time
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RIG = json.loads(re.search(r'JOINTS = (\{.*?\});', open(ROOT + '/games/football/rig.js', encoding='utf8').read(), re.S).group(1))
NAMES = list(RIG)
J = {k: np.array(v[1:], float) for k, v in RIG.items()}
A = np.array

# ---------- Distances. p: (n, 3) ----------
def cone(p, a, b, r1, r2):
    a, b = A(a, float), A(b, float); ab = b - a; h = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - a - h[:, None] * ab, axis=1) - (r1 + (r2 - r1) * h)
def ball(p, c, r, rot=None):
    q = p - A(c, float)
    if rot is not None: q = q @ rot
    r = A(r, float); k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def melt(k, *d):
    r = d[0]
    for e in d[1:]: r = smin(r, e, k)
    return r
def turn(axis, a):
    c, s = np.cos(a), np.sin(a)
    return {'x': A([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': A([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 'z': A([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[axis]
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def side(p): q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return q                                   # the body is the same on both sides
_r = np.random.RandomState(7); _grid = _r.rand(32, 32, 32)
def noise(p):
    i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); i &= 31; j = (i + 1) & 31; g = _grid
    def at(a, b, c): return g[a, b, c]
    x0 = at(i[:, 0], i[:, 1], i[:, 2]) * (1 - f[:, 0]) + at(j[:, 0], i[:, 1], i[:, 2]) * f[:, 0]; x1 = at(i[:, 0], j[:, 1], i[:, 2]) * (1 - f[:, 0]) + at(j[:, 0], j[:, 1], i[:, 2]) * f[:, 0]
    y0 = at(i[:, 0], i[:, 1], j[:, 2]) * (1 - f[:, 0]) + at(j[:, 0], i[:, 1], j[:, 2]) * f[:, 0]; y1 = at(i[:, 0], j[:, 1], j[:, 2]) * (1 - f[:, 0]) + at(j[:, 0], j[:, 1], j[:, 2]) * f[:, 0]
    return ((x0 * (1 - f[:, 1]) + x1 * f[:, 1]) * (1 - f[:, 2]) + (y0 * (1 - f[:, 1]) + y1 * f[:, 1]) * f[:, 2]) * 2 - 1
def ridge(p): return 1 - np.abs(noise(p)) * 2

# ---------- The body ----------
SH, EL, WR = J['armR'], J['foreR'], J['handR']
ARM = (EL - SH) / np.linalg.norm(EL - SH); FORE = (WR - EL) / np.linalg.norm(WR - EL)
HIPJ, KN, AN, TOE = J['thighR'], J['shinR'], J['footR'], J['toeR']
CR = A([0, 1.713, -0.012]); CRR = A([0.0765, 0.087, 0.0965])

def simple_head(p):                                                                                 # from far away: a formula, a few triangles are enough
    q = side(p)
    d = melt(0.03, ball(q, CR, CRR), ball(q, [0, 1.655, 0.020], [0.0605, 0.080, 0.070]))
    d = smin(d, cone(q, [0.050, 1.632, -0.004], [0.012, 1.590, 0.066], 0.021, 0.017), 0.026)          # jaw
    d = smin(d, ball(q, [0, 1.589, 0.071], [0.021, 0.015, 0.016]), 0.014)                             # chin
    d = smin(d, ball(q, [0.046, 1.668, 0.050], [0.021, 0.013, 0.021]), 0.018)                         # cheekbones
    d = smin(d, ball(q, [0.048, 1.652, 0.030], [0.0205, 0.028, 0.036]), 0.020)                         # cheeks, between the bone and the jaw
    d = smin(d, cone(q, [0.012, 1.7015, 0.0805], [0.046, 1.7035, 0.060], 0.0085, 0.0085), 0.014)      # brows
    d = smax(d, -ball(q, [0.0325, 1.6835, 0.0935], [0.0190, 0.0110, 0.0135]), 0.013)                  # eye sockets
    d = smin(d, ball(q, [0.0325, 1.6835, 0.0672], [0.0148, 0.0132, 0.0140]), 0.0035)                  # eyes behind their lids
    d = smin(d, cone(q, [0, 1.697, 0.0845], [0, 1.660, 0.1045], 0.0066, 0.0098), 0.012)               # nose
    d = smin(d, ball(q, [0.0110, 1.6545, 0.0925], [0.0078, 0.0068, 0.0100]), 0.007)
    d = smin(d, ball(q, [0, 1.626, 0.0785], [0.026, 0.015, 0.0115]), 0.014)                           # mouth
    d = smin(d, ball(q, [0, 1.6305, 0.0870], [0.0205, 0.0045, 0.0070]), 0.005); d = smin(d, ball(q, [0, 1.6195, 0.0855], [0.0175, 0.0054, 0.0075]), 0.005)
    d = smax(d, -ball(q, [0, 1.6252, 0.0990], [0.025, 0.0014, 0.009]), 0.0028)
    ear = ball(q, [0.0800, 1.676, -0.006], [0.0085, 0.0310, 0.0185], turn('y', -0.35)); ear = smax(ear, -ball(q, [0.0890, 1.680, 0.000], [0.0060, 0.0185, 0.0095]), 0.005)
    d = smin(d, ear, 0.008)
    return smin(d, throat(p), 0.022)
def throat(p):                                                                                       # neck and shoulders, as far as the collar leaves them free
    q = side(p)
    n = melt(0.02, cone(q, [0, 1.475, -0.022], [0, 1.62, -0.012], 0.0565, 0.0525), cone(q, [0.052, 1.645, -0.024], [0.014, 1.492, 0.030], 0.013, 0.011))     # neck and its two cords
    n = smin(n, ball(q, [0, 1.553, 0.040], [0.010, 0.013, 0.010]), 0.014)
    n = smin(n, cone(q, [0.02, 1.545, -0.036], [0.150, 1.462, -0.022], 0.034, 0.036), 0.03)
    n = smin(n, cone(q, [0, 1.40, 0.0], [0.12, 1.440, -0.004], 0.075, 0.046), 0.04)                   # what the collar leaves free
    return n

def leg(p):
    q = side(p); h, k, a = HIPJ, KN, AN
    d = melt(0.04, cone(q, h + A([0.004, -0.04, 0.0]), k + A([0, 0.05, 0]), 0.086, 0.052), ball(q, h + A([0.014, -0.20, 0.026]), [0.058, 0.17, 0.052]), ball(q, h + A([-0.004, -0.19, -0.030]), [0.056, 0.17, 0.046]))
    d = smin(d, ball(q, k + A([-0.026, 0.066, 0.022]), [0.023, 0.044, 0.026]), 0.02); d = smin(d, ball(q, k + A([0.030, 0.080, 0.018]), [0.021, 0.056, 0.026]), 0.02)   # the drops over the knee
    d = smin(d, melt(0.02, cone(q, k + A([0, 0.04, -0.004]), k + A([0, -0.05, -0.004]), 0.047, 0.044), ball(q, k + A([0, 0.002, 0.034]), [0.025, 0.030, 0.021]), ball(q, k + A([0, -0.052, 0.030]), [0.017, 0.022, 0.016])), 0.022)
    return smin(d, calf(q, 0), 0.025)
def calf(q, o):
    k, a = KN, AN
    d = melt(0.03, cone(q, k + A([0, -0.05, -0.002]), a + A([0, 0.05, 0.002]), 0.045 + o, 0.031 + o), ball(q, k + A([-0.017, -0.125, -0.024]), [0.033 + o, 0.083, 0.036 + o]), ball(q, k + A([0.018, -0.115, -0.022]), [0.031 + o, 0.078, 0.034 + o]))
    d = smin(d, cone(q, k + A([0, -0.06, 0.022]), a + A([0, 0.08, 0.018]), 0.026 + o, 0.022 + o), 0.02)
    return smin(d, cone(q, a + A([0, 0.06, -0.012]), a + A([0, -0.01, -0.016]), 0.027 + o, 0.031 + o), 0.02)

# ---------- Clothes ----------
def trunk(q):
    d = melt(0.06, ball(q, [0, 1.315, -0.008], [0.172, 0.190, 0.118]), ball(q, [0, 1.10, 0.0], [0.146, 0.20, 0.104]), ball(q, [0, 0.95, -0.006], [0.168, 0.14, 0.126]))
    d = smin(d, ball(q, [0.075, 1.345, 0.062], [0.082, 0.062, 0.048]), 0.04)                          # chest
    d = smin(d, ball(q, [0.098, 1.33, -0.070], [0.085, 0.125, 0.045]), 0.05)                          # shoulder blades
    d = smin(d, cone(q, [0.02, 1.452, -0.018], SH + A([-0.01, -0.006, 0.0]), 0.064, 0.058), 0.05)
    return smin(d, ball(q, SH + ARM * 0.045, [0.058, 0.076, 0.062], turn('z', 0.66)), 0.03)
def folds(p, k, s=1.0): return ridge(p * k + noise(p * 5)[:, None] * 0.55 * s)
def shirt(p):
    q = side(p); sg = np.where(p[:, 0] < 0, 13.7, 0)[:, None]
    d = trunk(q) - 0.013
    d = smin(d, melt(0.05, cone(q, [0.03, 1.16, 0.002], [0.055, 0.86, 0.0], 0.128, 0.136), cone(q, [0, 1.16, 0.004], [0, 0.86, 0.006], 0.122, 0.134)), 0.05)       # hangs over the hips
    s = (q - SH) @ ARM; sleeve = smax(cone(q, SH + ARM * 0.0, SH + ARM * 0.24, 0.073, 0.074), s - 0.205, 0.004)
    d = smin(d, sleeve, 0.045)
    low = step(1.18, 0.9, p[:, 1]); r = p + sg
    d = d - 0.0046 * low * folds(r * A([1, 0.34, 1]), 9) - 0.0026 * step(1.30, 1.12, p[:, 1]) * folds(r * A([0.55, 1.5, 0.55]) + 3, 12) - 0.0030 * step(0.05, 0.16, s) * folds(r * A([1.2, 1, 1.2]) + 9, 12) - 0.0012 * folds(r + 5, 7)
    d = smax(d, 0.862 - p[:, 1] + 0.006 * noise(p * 6), 0.005)
    neck = ball(q, [0, 1.535, 0.010], [0.083, 0.070, 0.092], turn('x', 0.32))
    return smax(d, -neck, 0.007)
def shorts(p):
    q = side(p); sg = np.where(p[:, 0] < 0, 5.3, 0)[:, None]
    d = melt(0.05, ball(q, [0, 0.955, -0.006], [0.166, 0.13, 0.126]), ball(q, [0.075, 0.895, -0.048], [0.086, 0.088, 0.085]))
    d = smin(d, cone(q, HIPJ + A([0.012, -0.03, 0.002]), KN + A([0.030, 0.14, 0.004]), 0.108, 0.110), 0.028)
    d = d - 0.0052 * step(0.9, 0.68, p[:, 1]) * folds((p + sg) * A([1, 0.24, 1]), 10) - 0.0016 * folds((p + sg) * A([0.8, 1.1, 0.8]), 10)
    return smax(smax(d, 0.632 - p[:, 1] + 0.10 * (q[:, 0] - 0.1), 0.005), p[:, 1] - 1.03, 0.01)
def sock(p):
    q = side(p); d = calf(q, 0.0045)
    d = smin(d, cone(q, KN + A([0, -0.05, -0.002]), KN + A([0, -0.080, -0.002]), 0.0565, 0.0565), 0.010)
    top = KN[1] - 0.038; d = d - 0.0016 * folds(p * A([0.7, 1.6, 0.7]), 13) * step(AN[1] + 0.14, AN[1] + 0.03, p[:, 1])
    return smax(d, p[:, 1] - top, 0.004)
def boot(p):
    q = side(p); a = AN; o = lambda x, y, z: A([a[0] + x, y, a[2] + z])
    d = melt(0.03, cone(q, o(0, 0.055, -0.022), o(0.002, 0.050, 0.060), 0.036, 0.034), cone(q, o(0.002, 0.044, 0.060), o(0.004, 0.034, 0.152), 0.037, 0.026), ball(q, o(0.006, 0.030, 0.128), [0.043, 0.024, 0.062]), ball(q, o(0, 0.040, -0.030), [0.034, 0.036, 0.036]))
    d = smin(d, cone(q, o(0, 0.080, 0.022), o(0, 0.066, 0.070), 0.027, 0.024), 0.02)
    d = smin(d, cone(q, o(0, 0.092, -0.012), o(0, 0.112, -0.012), 0.0420, 0.0405), 0.012)
    d = d + 0.0012 * np.cos(np.clip((q[:, 2] - a[2] - 0.028) / 0.012, 0, 6) * 2 * np.pi) * step(0.018, 0.0, np.abs(q[:, 0] - a[0])) * step(0.055, 0.075, q[:, 1])      # laces
    sole = ball(q, o(0.005, 0.016, 0.050), [0.047, 0.012, 0.138]); d = smin(d, sole, 0.008)
    return smax(smax(d, 0.004 - q[:, 1], 0.003), q[:, 1] - 0.116, 0.004)
# ---------- Hair ----------
def hairline(p, back=1.605, front=1.757, temple=1.700):
    # How far above the edge of the hair: high over the forehead, down in front of the ear, lowest in the neck
    a = np.degrees(np.arctan2(np.abs(p[:, 0]), p[:, 2] - CR[2]))
    line = np.interp(a, [0, 34, 52, 64, 78, 90, 104, 118, 140, 180], [front, front - 0.004, front - 0.022, temple + 0.018, temple - 0.034, temple - 0.006, temple + 0.004, temple - 0.030, back + 0.012, back])
    return p[:, 1] - line
def shell(p, thick, **k):
    q = side(p); base = smin(cranium(q), ball(q, [0, 1.640, -0.030], [0.058, 0.060, 0.060]), 0.03); e = hairline(p, **k)
    return smax(base - thick * step(-0.004, 0.022, e), -e, 0.006)
def hair(style):
    def f(p):
        u = step(1.70, 1.79, p[:, 1]); q = p - CR; a = np.arctan2(p[:, 0], p[:, 2]); strands = lambda f1, w: ridge(np.stack([q[:, 0] * f1 + noise(p * 22) * w, q[:, 1] * 9, q[:, 2] * 14], 1))
        if style == 0: return shell(p, 0.0075 + 0.008 * u) - 0.0022 * noise(p * 95) - 0.0028 * noise(p * 48)
        if style == 2:                                                                              # combed over to one side, longer on top
            d = shell(p, 0.0065 + 0.010 * u, front=1.762); top = ball(p, [0.010, 1.772, 0.030], [0.066, 0.030, 0.070], turn('z', 0.16)); top = smax(top, -hairline(p, front=1.762), 0.008)
            return smin(d, top, 0.018) - 0.0030 * strands(52, 1.4) * step(1.69, 1.76, p[:, 1])
        if style == 3: return shell(p, 0.013 + 0.017 * u + 0.004 * step(0.05, -0.08, p[:, 2])) - 0.0065 * noise(p * 62) - 0.0048 * noise(p * 118 + 4)
        if style == 4:                                                                              # tied at the back
            d = shell(p, 0.0085 + 0.004 * u, back=1.640) - 0.0024 * ridge(np.stack([np.arctan2(p[:, 0], p[:, 1] - 1.70) * 9, q[:, 2] * 4 + 3, q[:, 1] * 3], 1))
            return smin(d, ball(p, [0, 1.772, -0.112], [0.033, 0.031, 0.030]) - 0.003 * noise(p * 70), 0.010)
        if style == 5:                                                                              # to the neck, waves
            d = shell(p, 0.014 + 0.010 * u, back=1.575, temple=1.672); back = smax(ball(side(p), [0.030, 1.628, -0.066], [0.052, 0.076, 0.036]), 1.562 - p[:, 1] + 0.012 * noise(p * 60), 0.008)
            return smin(d, back, 0.02) - 0.0042 * noise(np.stack([q[:, 0] * 60, q[:, 1] * 30, q[:, 2] * 60], 1)) - 0.0030 * strands(44, 2)
    return f
def band(p): q = side(p); tilt = p[:, 1] - 1.742 - (p[:, 2]) * 0.22; return np.maximum(cranium(q) - 0.0185, np.abs(tilt) - 0.0095)

# ---------- From a distance to a mesh: surface nets ----------
def polygons(f, lo, hi, h, mirror=False):
    lo, hi = A(lo, float), A(hi, float); n = np.ceil((hi - lo) / h).astype(int) + 1
    axes = [lo[i] + np.arange(n[i]) * h for i in range(3)]; V = np.empty(n, np.float32)
    yz = np.stack(np.meshgrid(axes[1], axes[2], indexing='ij'), -1).reshape(-1, 2)
    for a in range(0, n[0], 12):
        xs = axes[0][a:a + 12]; pts = np.concatenate([np.repeat(xs, len(yz))[:, None], np.tile(yz, (len(xs), 1))], 1); V[a:a + 12] = f(pts).reshape(len(xs), n[1], n[2])
    inside = V < 0; c = [inside[i:n[0] - 1 + i, j:n[1] - 1 + j, k:n[2] - 1 + k] for i in (0, 1) for j in (0, 1) for k in (0, 1)]; s = sum(x.astype(int) for x in c); cell = (s > 0) & (s < 8)
    idx = -np.ones(cell.shape, int); at = np.argwhere(cell); idx[cell] = np.arange(len(at)); acc = np.zeros((len(at), 3)); cnt = np.zeros(len(at))
    corner = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]; val = {o: V[at[:, 0] + o[0], at[:, 1] + o[1], at[:, 2] + o[2]] for o in corner}
    for a in corner:
        for ax in range(3):
            if a[ax]: continue
            b = tuple(1 if i == ax else a[i] for i in range(3)); va, vb = val[a], val[b]; m = (va < 0) != (vb < 0); t = np.where(m, va / np.where(m, va - vb, 1), 0)
            p = np.tile(A(a, float), (len(at), 1)); p[:, ax] += t; acc[m] += p[m]; cnt[m] += 1
    pos = lo + (at + acc / cnt[:, None]) * h; quads = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3; sl = [slice(None)] * 3; a = inside[tuple(slice(0, n[i] - 1) if i == ax else slice(1, n[i] - 1) for i in range(3))]; b = inside[tuple(slice(1, n[i]) if i == ax else slice(1, n[i] - 1) for i in range(3))]
        e = np.argwhere(a != b); flip = a[a != b]; g = e.copy()
        for i in range(3):
            if i != ax: g[:, i] += 1
        def cellat(du, dv): q = g.copy(); q[:, u] -= du; q[:, v] -= dv; return idx[q[:, 0], q[:, 1], q[:, 2]]
        Q = np.stack([cellat(1, 1), cellat(0, 1), cellat(0, 0), cellat(1, 0)], 1); Q[~flip] = Q[~flip][:, ::-1]; quads.append(Q)
    return pos, np.concatenate(quads)
def grad(f, p, e=0.0012):
    g = np.stack([f(p + A(d) * e) - f(p - A(d) * e) for d in ([1, 0, 0], [0, 1, 0], [0, 0, 1])], 1); return g / np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]
def lighter(pos, faces, goal):
    m = bpy.data.meshes.new('m'); m.from_pydata(pos.tolist(), [], faces.tolist()); m.update(); o = bpy.data.objects.new('m', m); bpy.context.scene.collection.objects.link(o)
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, goal / (len(faces) * 2)); d.use_collapse_triangulate = True
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles()
    v = np.empty(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', v); t = np.empty(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get('vertices', t)
    bpy.data.objects.remove(o); return v.reshape(-1, 3).astype(float), t.reshape(-1, 3)
def onto(f, p, n=3):                                                                                # back onto the formula after the decimation
    for _ in range(n): p = p - grad(f, p) * np.clip(f(p), -0.004, 0.004)[:, None]
    return p

# ---------- Head, arms and hands: from the base mesh ----------
BASE = os.environ.get('HUMAN_BASE', 'C:/Projects/FootballSource/human-base-meshes/human-base-meshes-bundle-v1.4.1/human_base_meshes_bundle.blend')
def base_mesh():
    names = ['GEO-body_male_realistic', 'GEO-body_male_realistic.eye.L', 'GEO-body_male_realistic.eye.R']
    with bpy.data.libraries.load(BASE, link=False) as (_, to): to.objects = list(names)
    for o in to.objects:
        bpy.context.scene.collection.objects.link(o)
        for m in o.modifiers:
            if m.type == 'MULTIRES': m.levels = 2
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); out = []
    for o in to.objects:
        e = o.evaluated_get(dg).to_mesh(); e.calc_loop_triangles(); v = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', v); t = np.empty(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get('vertices', t)
        w = np.array(o.matrix_world); v = v.reshape(-1, 3) @ w[:3, :3].T + w[:3, 3]; out.append((v, t.reshape(-1, 3)))
    mid = (out[1][0].mean(0)[0] + out[2][0].mean(0)[0]) / 2
    for o in list(to.objects): bpy.data.objects.remove(o)
    return [(np.stack([v[:, 0] - mid, v[:, 2], -v[:, 1]], 1), t) for v, t in out]                    # y up, looking along z
def cut(v, t, keep):                                                                                # the triangles whose corners are all kept
    t = t[keep[t].all(1)]; u, i = np.unique(t, return_inverse=True); return v[u], i.reshape(-1, 3), u
def piece(v, t, at):                                                                                # what hangs together with the corner nearest to at
    g = np.arange(len(v))
    while True:
        m = g[t].min(1); h = g.copy(); np.minimum.at(h, t.ravel(), np.repeat(m, 3)); h = h[h]
        if (h == g).all(): break
        g = h
    return cut(v, t, g == g[np.linalg.norm(v - A(at), axis=1).argmin()])[:2]
def normals(v, t):
    f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); n = np.zeros_like(v)
    for i in range(3): np.add.at(n, t[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
class Grid:
    """Distance to a mesh, kept on a grid, so it can be used like one of the formulas"""
    def __init__(self, v, t, h=0.004, room=0.02, sides=False):
        self.h, self.sides, self.lo = h, sides, v.min(0) - room; n = np.ceil((v.max(0) + room - self.lo) / h).astype(int) + 1; tree = BVHTree.FromPolygons(v.tolist(), t.tolist())
        q = np.stack(np.meshgrid(*[self.lo[i] + np.arange(n[i]) * h for i in range(3)], indexing='ij'), -1).reshape(-1, 3); d = np.empty(len(q))
        for i, c in enumerate(q.tolist()):
            at, no, _, dist = tree.find_nearest(c); d[i] = dist if (c[0] - at[0]) * no[0] + (c[1] - at[1]) * no[1] + (c[2] - at[2]) * no[2] > 0 else -dist
        self.d = d.reshape(n); self.n = n
    def __call__(self, p):
        if self.sides: p = side(p)
        u = (p - self.lo) / self.h; c = np.clip(u, 0, self.n - 1.001); far = np.linalg.norm(u - c, axis=1) * self.h; i = c.astype(int); f = c - i; r = 0
        for x in (0, 1):
            for y in (0, 1):
                for z in (0, 1): r = r + self.d[i[:, 0] + x, i[:, 1] + y, i[:, 2] + z] * (f[:, 0] if x else 1 - f[:, 0]) * (f[:, 1] if y else 1 - f[:, 1]) * (f[:, 2] if z else 1 - f[:, 2])
        return r + far
def frame3(d, up): d = d / np.linalg.norm(d); u = up - d * (up @ d); u /= np.linalg.norm(u); return np.stack([d, u, np.cross(d, u)])       # rows
BODY, EYE1, EYE2 = base_mesh()

# Head: only moved, 11 cm up and a little back, until the eyes look out of the drawn ones (players.js). Its neck turns into ours
def lift(v): return v + A([0, 0.111, -0.056])
def make_head():
    v, t = lift(BODY[0]), BODY[1]; v, t, _ = cut(v, t, (v[:, 1] > 1.452) & (np.abs(v[:, 0]) < 0.158)); v, t = piece(v, t, [0, 1.80, 0])
    for _ in range(6): k = step(1.585, 1.515, v[:, 1] - 0.10 * (v[:, 2] - 0.02).clip(0)); v = v - grad(throat, v) * (throat(v) * k * 0.6)[:, None]
    k = (0.6 * step(1.585, 1.555, v[:, 1] - 0.10 * (v[:, 2] - 0.02).clip(0)))[:, None]; e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); many = np.bincount(e[:, 0], minlength=len(v))[:, None]; rim = np.zeros(len(v), bool); c, m = np.unique(np.sort(e, 1), axis=0, return_counts=True); rim[c[m == 1]] = True; k[rim] = 0
    for _ in range(60):                                                                             # what the move creased in the neck is ironed out
        a = np.zeros_like(v); np.add.at(a, e[:, 0], v[e[:, 1]]); v = v + (a / np.maximum(many, 1) - v) * k
    return v, t
HEAD = make_head(); EYES = [cut(lift(v), t, lift(v)[:, 2] > lift(v)[:, 2].mean() + 0.001)[:2] for v, t in (EYE1, EYE2)]
def bald():                                                                                         # the skull under the hair: no ears, no face
    v = HEAD[0].copy(); low = np.interp(v[:, 1], [1.60, 1.70, 1.715], [0.066, 0.0765, 0.12]); v[:, 0] = np.clip(v[:, 0], -low, low); return v, HEAD[1]
head = Grid(*HEAD); cranium = Grid(*bald())

# Arm: three stiff pieces, turned from the pose of the base mesh into ours and blended at elbow and wrist
SH0, EL0, WR0 = A([0.160, 1.355, -0.018]), A([0.284, 1.100, -0.003]), A([0.369, 0.885, 0.060])
def make_arm():
    v, t = BODY; side_ = np.cross(FORE, [0, 0, 1.0]); side_ /= np.linalg.norm(side_); back = side_ if side_[0] > 0 else -side_; hinge = np.cross(ARM, [0, 0, 1.0]); hinge = hinge if hinge[0] > 0 else -hinge
    v, t, _ = cut(v, t, (v[:, 0] > np.interp(v[:, 1], [0.73, 0.80, 0.90, 1.0, 1.1, 1.17, 1.24, 1.32], [0.29, 0.27, 0.25, 0.212, 0.193, 0.182, 0.172, 0.160])) & ((v - SH0) @ (EL0 - SH0) / np.linalg.norm(EL0 - SH0) > 0.09)); v, t = piece(v, t, [0.42, 0.78, 0.11])
    a0, f0 = (EL0 - SH0) / np.linalg.norm(EL0 - SH0), (WR0 - EL0) / np.linalg.norm(WR0 - EL0); out0 = A([0.887, 0.454, 0.091])                                            # out0: away from the back of the hand
    H0 = v[v[:, 1] < 0.80].mean(0) - WR0
    def place(d0, u0, o0, d1, u1, o1, long, thick):
        F0, F1 = frame3(d0, u0), frame3(d1, u1); q = (v - o0) @ F0.T; return (q * A([long, thick, thick])) @ F1 + o1
    up = place(a0, A([0.9, 0.44, 0]), SH0, ARM, hinge, SH, np.linalg.norm(EL - SH) / np.linalg.norm(EL0 - SH0), 0.93)
    fo = place(f0, A([0.9, 0.36, 0]), EL0, FORE, back, EL, np.linalg.norm(WR - EL) / np.linalg.norm(WR0 - EL0), 0.93)
    ha = place(H0, out0, WR0, FORE + back * 0.02, back, WR, 1.0, 1.02)
    # fingers a little closer together and bent more: a runner's hand, not a stretched one
    s = (ha - WR) @ FORE; c = (ha - WR) @ back; w = ha - WR - np.outer(s, FORE) - np.outer(c, back); mid = np.median(w[(s > 0.06) & (s < 0.09)], axis=0); k = step(0.05, 0.13, s); w = w - (w - mid) * (0.10 * k)[:, None]
    bend = np.clip(s - 0.095, 0, 1); a = bend * 7.0; s2 = np.where(bend > 0, 0.095 + np.sin(np.clip(a, 0, 1.2)) / 7.0 + np.maximum(0, a - 1.2) / 7.0 * np.cos(1.2), s); c2 = c - np.where(bend > 0, (1 - np.cos(np.clip(a, 0, 1.2))) / 7.0 + np.maximum(0, a - 1.2) / 7.0 * np.sin(1.2), 0)
    ha = WR + np.outer(s2, FORE) + np.outer(c2, back) + w
    e = step(-0.05, 0.05, (v - EL0) @ (a0 + f0) / np.linalg.norm(a0 + f0))[:, None]; h = step(-0.10, 0.015, (v - WR0) @ f0)[:, None]
    v = up * (1 - e) + fo * e * (1 - h) + ha * h * e; return cut(v, t, (v - SH) @ ARM > 0.140)[:2]
ARMS = make_arm(); arm = Grid(*ARMS, sides=True)
def make_glove():
    v, t = ARMS; v, t, _ = cut(v, t, (v - WR) @ FORE > -0.045); n = normals(v, t); v = v + n * 0.0050
    for _ in range(3): v = v + normals(v, t) * 0.0004
    return v, t
GLOVES = make_glove()

# ---------- Bones ----------
B = {k: i for i, k in enumerate(NAMES)}
def weights(kind, p):
    W = np.zeros((len(p), len(NAMES))); x, y, z = p.T; r = x >= 0; q = side(p)
    def chain(names, cuts):                                                                         # from top to bottom, blended over a stretch
        left = np.ones(len(p))
        for name, (a, b) in zip(names, cuts + [(None, None)]):
            w = left if a is None else left * step(b, a, y)
            W[:, B[name]] += w; left = left - w
    if kind in ('leg', 'sock', 'boot', 'shorts'):
        hip = step(HIPJ[1] + 0.01, HIPJ[1] - 0.14, y) if kind != 'shorts' else step(HIPJ[1] + 0.035, HIPJ[1] - 0.115, y)
        shin = step(KN[1] + 0.055, KN[1] - 0.055, y); foot = step(AN[1] + 0.055, AN[1] + 0.005, y) if kind != 'boot' else step(AN[1] + 0.045, AN[1] + 0.01, y)
        toe = step(TOE[2] - 0.022, TOE[2] + 0.022, z) * (kind == 'boot')
        mid = step(0.03, -0.03, x) if kind == 'shorts' else (~r).astype(float)
        for s, m in (('L', mid), ('R', 1 - mid)):
            W[:, B['thigh' + s]] = hip * (1 - shin) * m; W[:, B['shin' + s]] = shin * (1 - foot) * m; W[:, B['foot' + s]] = foot * (1 - toe) * m; W[:, B['toe' + s]] = foot * toe * m
        W[:, B['hips']] = 1 - hip
        return W
    if kind in ('head', 'hair'):
        chain(['head', 'neck', 'chest'], [(1.605, 1.545), (1.515, 1.455)]) if kind == 'head' else chain(['head'], [])
        if kind == 'head': jaw = step(0.012, 0.05, z) * step(1.560, 1.585, y); W[:, B['neck']] *= 1 - jaw; W[:, B['head']] = 1 - W[:, B['neck']] - W[:, B['chest']]
    if kind == 'shirt': chain(['chest', 'spine', 'hips'], [(1.29, 1.14), (1.08, 0.94)])
    if kind in ('shirt', 'head'):
        s = (q - SH) @ ARM; up = step(-0.045, 0.085, s) * step(1.18, 1.30, y + 0.9 * np.maximum(0, q[:, 0] - 0.19)) * step(0.10, 0.18, q[:, 0]); cl = step(0.05, 0.15, q[:, 0]) * step(1.33, 1.44, y) * 0.75 * (1 - up)
        W *= (1 - up - cl)[:, None]
        for sd, m in (('L', ~r), ('R', r)): W[:, B['arm' + sd]] += up * m; W[:, B['clav' + sd]] += cl * m
    if kind in ('arm', 'glove'):
        s = (q - EL) @ (ARM + FORE) / np.linalg.norm(ARM + FORE); fore = step(-0.045, 0.045, s); h = step(-0.03, 0.012, (q - WR) @ FORE)
        for sd, m in (('L', ~r), ('R', r)): W[:, B['arm' + sd]] = (1 - fore) * m; W[:, B['fore' + sd]] = fore * (1 - h) * m; W[:, B['hand' + sd]] = h * fore * m
    return W

# ---------- Everything together ----------
def noskin(f, cut): return lambda p: np.maximum(f(p), cut(p))
skin_leg = noskin(leg, lambda p: np.maximum(p[:, 1] - 0.672, KN[1] - 0.056 - p[:, 1]))
SUN = [shirt, shorts, boot, sock, head, arm, leg]
def whole(p): return np.min([f(p) for f in SUN], 0)
def shade(p, n, f=whole):
    a = np.zeros(len(p))
    for i, h in enumerate((0.012, 0.03, 0.06, 0.11, 0.17)): a += np.clip(h - f(p + n * h), 0, 1) / h * 0.5 ** i
    return np.clip(1 - a * 0.62, 0.12, 1)
# name, part number, bones, formula, box, grid, triangles in the three meshes
SKIN, SHIRT, SHORTS, SOCK, BOOT, HAIR, GLOVE, BAND = range(8)
PARTS = [
    ('leg', SKIN, 'leg', skin_leg, [0.02, 0.40, -0.13], [0.24, 0.72, 0.13], 0.005, (620, 180, 56)),
    ('shirt', SHIRT, 'shirt', shirt, [-0.42, 0.84, -0.18], [0.42, 1.56, 0.18], 0.0058, (2300, 620, 190)),
    ('shorts', SHORTS, 'shorts', shorts, [-0.26, 0.60, -0.19], [0.26, 1.05, 0.17], 0.0058, (1300, 360, 104)),
    ('sock', SOCK, 'sock', noskin(sock, lambda p: 0.088 - p[:, 1]), [0.02, 0.05, -0.12], [0.22, 0.48, 0.11], 0.0046, (620, 180, 48)),
    ('boot', BOOT, 'boot', boot, [0.02, -0.01, -0.13], [0.24, 0.13, 0.22], 0.0040, (900, 260, 64)),
]
def make(name, part, bones, f, lo, hi, h, goals, ao=whole):
    pos, quads = polygons(f, lo, hi, h); return finish(name, part, bones, [lighter(pos, quads, g / 2 if lo[0] > 0 else g) for g in goals], lo[0] > 0, ao, f)
def finish(name, part, bones, meshes, pair, ao=whole, f=None, high=None):
    out = []; tree = high and BVHTree.FromPolygons(high[0].tolist(), high[1].tolist()); hn = high and normals(*high)
    for p, t in meshes:
        if f: p = onto(f, p); n = grad(f, p)
        else:                                                                                       # the light falls as on the fine mesh
            n = np.empty_like(p)
            for i, c in enumerate(p.tolist()):
                at, _, k, _ = tree.find_nearest(c); q = high[1][k]; w = 1 / (np.linalg.norm(high[0][q] - A(at), axis=1) + 1e-5); n[i] = (hn[q] * w[:, None]).sum(0)
            n /= np.linalg.norm(n, axis=1)[:, None]
        a = shade(p, n, ao); w = weights(bones, p)
        if name == 'far head': a = np.where((p[:, 2] > 0.04) & (p[:, 1] > 1.58), np.maximum(a, 0.72), a)
        if part == SKIN and bones == 'head' and not f:                                              # inside the mouth and behind the lids it is dark, the eyes are bright
            for i, c in enumerate(p.tolist()):
                if c[2] > 0.045 and 1.59 < c[1] < 1.70 and abs(c[0]) < 0.055 and tree.ray_cast((c[0], c[1], c[2] + 0.0012), (0, 0, 1), 0.05)[0]: a[i] = 0.16; n[i] = (0, 0, 1)
            mouth = (np.abs(p[:, 0]) < 0.032) & (np.abs(p[:, 1] - 1.6138) < 0.006) & (p[:, 2] > 0.06); n[mouth, 1] *= 0.35; n /= np.linalg.norm(n, axis=1)[:, None]
            for e in EYES: a[np.linalg.norm(p - e[0].mean(0) + A([0, 0, 0.005]), axis=1) < 0.0135] = 0.9
        w = weights(bones, p)
        if part in (SHIRT, SHORTS):                                                                 # the open ends are dark inside
            s = (side(p) - SH) @ ARM; low = step(0.875, 0.858, p[:, 1]) if part == SHIRT else step(0.655, 0.630, p[:, 1] + 0.10 * (0.1 - side(p)[:, 0])); dn = -n[:, 1] if part == SHORTS else np.maximum(-n[:, 1] * low, (n * (ARM * np.where(p[:, :1] < 0, A([[-1, 1, 1]]), 1))).sum(1) * step(0.19, 0.20, s)); a *= 1 - 0.85 * step(0.75, 0.95, dn) * (low if part == SHORTS else 1)
        if pair:
            m = A([-1, 1, 1]); w2 = weights(bones, p * m); p, n, a, w, t = np.concatenate([p, p * m]), np.concatenate([n, n * m]), np.concatenate([a, a]), np.concatenate([w, w2]), np.concatenate([t, t[:, ::-1] + len(p)])
        i4 = np.argsort(-w, 1)[:, :4]; w4 = np.take_along_axis(w, i4, 1); w4 /= np.maximum(w4.sum(1, keepdims=True), 1e-9)
        out.append(dict(p=p, n=n, a=a, i=i4, w=w4, t=t, part=np.full(len(p), part)))
    print(f'{name}: {[len(o["t"]) for o in out]}', flush=True); return out
def light_mesh(v, t, goal, big=None):                                                               # big: the same corners, larger where triangles should stay
    w = v if big is None else big; p, q = lighter(w, t, goal * 2)
    if big is None: return p, q
    tree = BVHTree.FromPolygons(w.tolist(), t.tolist()); o = np.empty_like(p)
    for i, c in enumerate(p.tolist()):                                                                 # back to the real size
        at, _, k, _ = tree.find_nearest(c); a, b, c_ = w[t[k]]; e, f, g = b - a, c_ - a, A(at) - a; m = np.linalg.lstsq(np.stack([e, f], 1), g, rcond=None)[0]; o[i] = v[t[k]].T @ A([1 - m.sum(), m[0], m[1]])
    return o, q
def join(ms):
    n = 0; T = []
    for v, t in ms: T.append(t + n); n += len(v)
    return np.concatenate([v for v, _ in ms]), np.concatenate(T)
def scanned(name, part, bones, mesh, goals, pair, big=None, extra=None):
    ms = []
    for l, g in enumerate(goals):
        m = light_mesh(*mesh, g / 2 if pair else g, big); ms.append(join([m] + [light_mesh(*e, 120) for e in extra]) if extra else m)
    return finish(name, part, bones, ms, pair, high=join([mesh] + extra) if extra else mesh)

def pack(list_):
    base = 0; T = []
    for o in list_: T.append(o['t'] + base); base += len(o['p'])
    c = lambda k: np.concatenate([o[k] for o in list_]); p, n, t = c('p'), c('n'), np.concatenate(T)
    # neighbours in the index list share corners, which a phone likes
    t = t[np.lexsort((np.round(p[t[:, 0], 0] * 30), np.round(p[t[:, 0], 1] * 40)))]
    w = np.round(c('w') * 255).astype(int); w[:, 0] += 255 - w.sum(1)
    pos = np.round(p * 16000).astype('<i2'); nor = np.clip(np.round(n * 127), -127, 127).astype('i1')
    v = np.zeros(len(p), dtype=[('p', '<i2', 3), ('part', 'u1'), ('ao', 'u1'), ('n', 'i1', 4), ('i', 'u1', 4), ('w', 'u1', 4)])
    v['p'] = pos; v['part'] = c('part'); v['ao'] = np.round(c('a') * 255); v['n'][:, :3] = nor; v['i'] = c('i'); v['w'] = w
    return v.tobytes(), t[:, ::-1].astype('<u2').tobytes(), len(p), len(t)

t0 = time.time(); only = [a for a in sys.argv if a.startswith('--only=')]
made = {p[0]: make(*p) for p in PARTS}
v = HEAD[0]; q = (v - A([0, 1.655, 0.085])) / A([0.055, 0.070, 0.075]); face = np.exp(-(q * q).sum(1))
mid = A([0, 1.655, 0.0]); big = mid + (v - mid) * (1 + 1.0 * face)[:, None]
made['head'] = scanned('head', SKIN, 'head', HEAD, (4400,), False, big, EYES)
centre = [lift(v).mean(0) for v, _ in (EYE1, EYE2)]                                                 # from further away lids and lips are closed and simple
def far_head(p):                                                                                    # eyes, mouth and nostrils are filled
    q = side(p); return np.min([head(p), ball(p, centre[0], [0.0122] * 3), ball(p, centre[1], [0.0122] * 3), ball(q, [0, 1.614, 0.068], [0.027, 0.017, 0.0265]), ball(q, [0.0088, 1.6490, 0.098], [0.0070, 0.0065, 0.0110])], 0)
p, q = polygons(far_head, HEAD[0].min(0) + A([0, 0.006, -0.01]), HEAD[0].max(0) + 0.01, 0.0030); one = piece(p, np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]), [0, 1.80, 0])     # without the crumbs inside
made['head'] += finish('far head', SKIN, 'head', [light_mesh(*one, 900)], False, f=far_head) + make('simple head', SKIN, 'head', simple_head, [-0.20, 1.40, -0.13], [0.20, 1.82, 0.13], 0.0040, (150,))
v = ARMS[0]; made['arm'] = scanned('arm', SKIN, 'arm', ARMS, (2700, 480, 100), True, WR + (v - WR) * (1 + 0.9 * step(-0.01, 0.05, (v - WR) @ FORE))[:, None])
made['glove'] = scanned('glove', GLOVE, 'glove', GLOVES, (1100, 260, 64), True)
hairs = {s: make('hair%d' % s, HAIR, 'hair', hair(s), [-0.13, 1.54, -0.17], [0.13, 1.85, 0.13], 0.0036, (1000 if s in (3, 5) else 760, 230), lambda p, f=hair(s): np.minimum(np.minimum(f(p), head(p)), shirt(p))) for s in (0, 2, 3, 4, 5)}
bands = make('band', BAND, 'hair', band, [-0.13, 1.69, -0.14], [0.13, 1.80, 0.13], 0.0036, (420, 130), lambda p: np.minimum(head(p), band(p)))
for i in (0, 1): hairs[5][i] = None if hairs[5][i] is None else hairs[5][i]
blobs, head_ = [], {'joints': {k: v for k, v in RIG.items()}, 'scale': 16000, 'stride': 20, 'meshes': []}; off = 0
def add(name, parts):
    global off
    v, t, nv, nt = pack(parts); t += b'\0' * (-len(t) % 4); head_['meshes'].append({'name': name, 'at': off, 'vertices': nv, 'triangles': nt}); blobs.extend([v, t]); off += len(v) + len(t)
body = ['head', 'shirt', 'arm', 'shorts', 'leg', 'sock', 'boot']
for l in range(3): add('body%d' % l, [made[k][l] for k in body])
for l in range(2): add('gloves%d' % l, [made['glove'][l]])
for s, m in hairs.items():
    for l in range(2): add('hair%d.%d' % (s, l), [m[l], bands[l]] if s == 5 else [m[l]])
j = json.dumps(head_, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4)
os.makedirs(ROOT + '/games/football/assets', exist_ok=True); out = ROOT + '/games/football/assets/player.bin'
open(out, 'wb').write(struct.pack('<I', len(j)) + j + b''.join(blobs)); print('%s %.0f KB in %.0f s' % (out, os.path.getsize(out) / 1024, time.time() - t0)); print([(m['name'], m['triangles']) for m in head_['meshes']])
