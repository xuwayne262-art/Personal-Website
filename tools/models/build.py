"""Builds every physical object on the desk, in centimetres, and bakes its light.

  python tools/models/build.py models             -> tools/models/desk-raw.glb (compressed later)
  python tools/models/build.py shadows <layout>   -> public/img/shadow-<layout>.webp and night-<layout>.webp
                                                     (needs rocket-raw.glb; "day" or "night" at the end bakes one of them, a width and a sample count give a quick look: shadows wide 640 48 night)

Places come from src/scene/layouts.json, lamps from src/scene/lights.json. The page reads both too.

Dimensions come from Apple's published specifications (iPad Pro 13-inch,
iPhone 18 Pro, AirPods Pro 3). The geometry itself is original.
Axes match three.js: X right, Y up, Z toward the viewer.
"""
import sys, math, json, os
import numpy as np
import bpy, bmesh
from mathutils import Matrix, Vector
from skimage import measure

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = {}

# ---------------------------------------------------------------- helpers
def rrect(w, h, r, seg=14, n=2.35):
    """Rounded rectangle with a softer, continuous-curvature corner."""
    r = min(r * 1.12, w / 2 - 1e-4, h / 2 - 1e-4)
    pts = []
    for cx, cy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(seg + 1):
            t = math.radians(a0 + 90 * i / seg)
            c, s = math.cos(t), math.sin(t)
            x = math.copysign(abs(c) ** (2 / n), c); y = math.copysign(abs(s) ** (2 / n), s)
            pts.append((cx * (w / 2 - r) + r * x, cy * (h / 2 - r) + r * y))
    return pts

def mesh(name, verts, faces, mat, smooth=35):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces); me.validate()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if smooth: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(smooth))
    me.materials.append(material(mat)); OUT[name] = ob
    return ob

def loft(name, w, h, r, prof, mat, seg=14, smooth=35, at=(0, 0, 0), axis="z"):
    """Stack of rounded rects; prof = [(inset, z), ...] back to front."""
    V, F, m = [], [], None
    for ins, z in prof:
        ring = rrect(w - 2 * ins, h - 2 * ins, max(r - ins, 0.004), seg)
        m = len(ring); V += [(x, y, z) for x, y in ring]
    for k in range(len(prof) - 1):
        for i in range(m):
            j = (i + 1) % m; a, b = k * m, (k + 1) * m
            F.append((a + i, a + j, b + j, b + i))
    F.append(tuple(reversed(range(m)))); F.append(tuple(range((len(prof) - 1) * m, len(prof) * m)))
    V = [orient(v, axis, at) for v in V]
    return mesh(name, V, F, mat, smooth)

def orient(v, axis, at):
    x, y, z = v
    p = {"z": (x, y, z), "-z": (-x, y, -z), "x": (z, y, -x), "-x": (-z, y, x), "y": (x, z, -y), "-y": (x, -z, y)}[axis]
    return (p[0] + at[0], p[1] + at[1], p[2] + at[2])

def edge(d, c, steps=5, lo=None):
    """Depth profile for a slab of thickness d whose edges round over by c."""
    hd = d / 2; b = lo or c
    back = [(b * (1 - math.sin(t)), -hd + b * (1 - math.cos(t))) for t in np.linspace(0, math.pi / 2, steps + 1)]
    front = [(c * (1 - math.cos(t)), hd - c * (1 - math.sin(t))) for t in np.linspace(0, math.pi / 2, steps + 1)]
    return [(max(i, 0), z) for i, z in back + front]

def lathe(name, prof, mat, seg=48, at=(0, 0, 0), axis="y", radial=None, smooth=35):
    V, F = [], []
    for r, y in prof:
        for i in range(seg):
            a = 2 * math.pi * i / seg; rr = radial(r, a) if radial else r
            v = (rr * math.cos(a), y, rr * math.sin(a))
            v = v if axis == "y" else ((v[1], v[0], v[2]) if axis == "x" else (v[0], v[2], v[1]))
            V.append((v[0] + at[0], v[1] + at[1], v[2] + at[2]))
    for k in range(len(prof) - 1):
        for i in range(seg):
            j = (i + 1) % seg; F.append((k * seg + i, k * seg + j, (k + 1) * seg + j, (k + 1) * seg + i))
    F.append(tuple(range(seg))); F.append(tuple(range((len(prof) - 1) * seg, len(prof) * seg)))
    return mesh(name, V, F, mat, smooth)

MATS = {"alu": (.8, 1, .3), "aluDark": (.05, 1, .3), "aluSpace": (.06, 1, .3), "chamfer": (.7, 1, .15), "bandDark": (.05, 0, .5), "iris": (.02, .2, .1), "glass": (.004, 0, .05), "black": (.01, 0, .5), "white": (.86, 0, .12),
        "silicone": (.82, 0, .5), "matte": (.86, 0, .5), "steel": (.7, 1, .15), "gold": (.8, 1, .2), "led": (1, 0, .4), "lens": (.01, 0, .03), "mesh": (.012, 0, .55), "screen": (0, 0, .1), "band": (.55, 0, .45)}
def material(n):
    m = bpy.data.materials.get(n)
    if m: return m
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; c, me, ro = MATS[n]
    b.inputs["Base Color"].default_value = (c, c, c, 1); b.inputs["Metallic"].default_value = me; b.inputs["Roughness"].default_value = ro
    return m

def join(name, obs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join()
    ob = obs[0]; ob.name = name; ob.data.name = name
    for k in [k for k, v in list(OUT.items()) if k in [n for n in OUT] and not _alive(v)]: OUT.pop(k)
    OUT[name] = ob; return ob
def _alive(o):
    try: o.name; return True
    except ReferenceError: return False

def pill(name, l, t, h, mat, at, axis):
    """A raised or flush button: length l, thickness t, standing h proud."""
    return loft(name, l, t, t / 2, [(0, -.03), (0, h - .012), (.004, h - .004), (.014, h)], mat, 6, 30, at, axis)

def holes(prefix, n, pitch, r, at, axis, along):
    obs = []
    for i in range(n):
        o = (i - (n - 1) / 2) * pitch
        p = list(at); p[along] += o
        ring = [(r, 0), (r * .86, .0025)]
        pts = [(0 * 1, 0)]
        ob = loft(f"{prefix}{i}", 2 * r, 2 * r, r * .9, [(0, -.004), (0, .0018)], "black", 4, 30, p, axis)
        obs.append(ob)
    return obs

# ---------------------------------------------------------------- devices
def ipad():
    """13-inch iPad Pro: a flat slab, a polished diamond-cut chamfer, then glass sitting just proud of it."""
    W, H, D = 28.16, 21.55, .51
    z = D / 2
    parts = [loft("b", W, H, 1.78, [(.07, -z), (.03, -z + .012), (.008, -z + .034), (0, -z + .07), (0, z - .062), (.004, z - .056)], "aluSpace", 22, 30)]
    # the bright line you see round the edge of the real thing
    parts += [loft("ch", W - .008, H - .008, 1.776, [(0, z - .056), (.052, z - .004), (.06, z)], "chamfer", 22, 20)]
    parts += [loft("gk", W - .128, H - .128, 1.716, [(0, z - .03), (0, z + .001)], "black", 22, 30)]
    loft("ipad_glass", W - .15, H - .15, 1.71, [(0, z - .02), (0, z + .012), (.006, z + .021), (.02, z + .026)], "glass", 22)
    loft("ipad_screen", 26.48, 19.86, .96, [(0, z + .0268), (0, z + .0274)], "screen", 18, 0)
    top = lambda name, l, x, mat="aluSpace", t=.25, h=.03: pill(name, l, t, h, mat, (x, H / 2, -.02), "y")
    for i, (l, x) in enumerate(((1.35, -11.1), (1.35, -9.35))): parts += [top(f"pg{i}", l + .05, x, "black", .3, .002), top(f"p{i}", l, x)]
    for i, (l, m, t, h) in enumerate(((1.55, "black", .3, .002), (1.5, "aluSpace", .25, .03))):
        o = pill(f"q{i}", l, t, h, m, (0, 0, 0), "z"); o.data.transform(Matrix.Translation((-W / 2, 8.75, -.02)) @ Matrix.Rotation(math.pi / 2, 4, "X") @ Matrix.Rotation(-math.pi / 2, 4, "Y")); parts += [o]
    parts += [loft("mag", 5.6, .17, .08, [(0, -.004), (0, .0025)], "band", 6, 30, (0, H / 2, -.02), "y")]
    # antenna breaks, let into both ends
    for sx in (1, -1):
        for sy in (1, -1): parts += [loft(f"an{sx}{sy}", .06, .372, .01, [(0, -.004), (0, .0015)], "bandDark", 3, 30, (sx * (W / 2 - 2.6), sy * H / 2, -.004), "y" if sy > 0 else "-y")]
    parts += [loft("usb", .92, .31, .155, [(0, -.02), (0, .003), (.012, .003)], "black", 8, 30, (W / 2, 0, -.01), "x")]
    parts[-1].data.transform(Matrix.Translation((W / 2, 0, -.01)) @ Matrix.Rotation(math.pi / 2, 4, "X") @ Matrix.Translation((-W / 2, 0, .01)))
    for sx, ax in ((1, "x"), (-1, "-x")):
        for y in (7.2, -7.2): parts += holes("h", 9, .24, .062, (sx * W / 2, y, -.01), ax, 1)
    y = H / 2 - .47; g = z + .026
    parts += [lathe("c0", [(.17, 0), (.17, .0012), (.13, .0018)], "lens", 32, (0, y, g), "z"), lathe("c1", [(.06, 0), (.06, .003), (.02, .0045)], "iris", 24, (0, y, g), "z"),
              lathe("s0", [(.05, 0), (.05, .001)], "lens", 20, (-1.15, y, g), "z"), lathe("s1", [(.05, 0), (.05, .001)], "lens", 20, (1.15, y, g), "z")]
    join("ipad_body", parts)

def ipad_stand():
    """One folded sheet of aluminium: foot, bend, back plate, and a lip that holds the iPad."""
    t, w, tilt = .34, 11.5, math.radians(20)
    def path(angle, rb=.9, foot=(-10.5, 1.6), length=13.0):
        P = [(foot[0], t / 2), (foot[0] / 2, t / 2), (foot[1], t / 2)]
        cz, cy = foot[1], t / 2 + rb
        sweep = math.pi / 2 + angle
        for i in range(1, 15):
            a = -math.pi / 2 + sweep * i / 14; P.append((cz + rb * math.cos(a), cy + rb * math.sin(a)))
        d = (-math.sin(angle), math.cos(angle)); e = P[-1]
        for s in (.33, .66, 1): P.append((e[0] + d[0] * length * s, e[1] + d[1] * length * s))
        return P
    def ribbon(name, P, w, r):
        # cross-section swept along P in the YZ plane, with rounded sheet edges
        V, F = [], []; L = np.cumsum([0] + [math.dist(a, b) for a, b in zip(P, P[1:])]); n = len(P)
        # resample densely near the ends so the sheet corners can be rounded
        S = sorted(set(list(L) + [r * (1 - math.cos(a)) for a in np.linspace(0, math.pi / 2, 9)] + [L[-1] - r * (1 - math.cos(a)) for a in np.linspace(0, math.pi / 2, 9)] + list(np.linspace(0, L[-1], 40))))
        PZ = np.interp(S, L, [p[0] for p in P]); PY = np.interp(S, L, [p[1] for p in P])
        for i, s in enumerate(S):
            a, b = max(i - 1, 0), min(i + 1, len(S) - 1); tz, ty = PZ[b] - PZ[a], PY[b] - PY[a]; l = math.hypot(tz, ty) or 1
            nz, ny = -ty / l, tz / l
            e = min(s, L[-1] - s); hw = w / 2 - (r - math.sqrt(max(r * r - (r - e) ** 2, 0)) if e < r else 0)
            c = .05
            sec = [(-hw, -t / 2 + c), (-hw + c, -t / 2), (0, -t / 2), (hw - c, -t / 2), (hw, -t / 2 + c), (hw, t / 2 - c), (hw - c, t / 2), (0, t / 2), (-hw + c, t / 2), (-hw, t / 2 - c)]
            V += [(x, PY[i] + ny * o, PZ[i] + nz * o) for x, o in sec]
        m = 10
        for k in range(len(S) - 1):
            for i in range(m):
                j = (i + 1) % m; F.append((k * m + i, k * m + j, (k + 1) * m + j, (k + 1) * m + i))
        F += [tuple(range(m)), tuple(range((len(S) - 1) * m, len(S) * m))]
        return mesh(name, V, F, "alu", 40)
    P = path(tilt)
    a = ribbon("s0", P, w, 1.3)
    # lip: leaves the back plate square to it, then turns up in front of the iPad
    e = P[2 + 14]; up = (-math.sin(tilt), math.cos(tilt)); out = (math.cos(tilt), math.sin(tilt))
    o = (e[0] + up[0] * .55, e[1] + up[1] * .55)
    L = [(o[0] + out[0] * s, o[1] + out[1] * s) for s in (0, .5, .9)]
    for i in range(1, 9):
        th = math.pi / 2 * i / 8; rr = .3
        c = (L[2][0] + up[0] * rr, L[2][1] + up[1] * rr)
        L.append((c[0] + out[0] * rr * math.sin(th) - up[0] * rr * math.cos(th), c[1] + out[1] * rr * math.sin(th) - up[1] * rr * math.cos(th)))
    q = L[-1]; L.append((q[0] + up[0] * .28, q[1] + up[1] * .28))
    b = ribbon("s1", L, 8.5, .2)
    join("ipad_stand", [a, b])
    # where the iPad's bottom-back edge rests, in stand space
    rest = (o[0] + out[0] * t / 2 + up[0] * t / 2, o[1] + out[1] * t / 2 + up[1] * t / 2)
    return rest, tilt

def iphone():
    W, H, D = 7.19, 15.0, .875
    parts = [loft("b", W, H, 1.18, edge(D, .2, 9, .22), "aluDark", 18)]
    z = D / 2
    loft("iphone_glass", W - .17, H - .17, 1.1, [(0, z - .03), (0, z + .002), (.012, z + .016), (.045, z + .022)], "glass", 18)
    loft("iphone_screen", 6.66, 14.48, .95, [(0, z + .0225), (0, z + .023)], "screen", 18, 0)
    L, R = -W / 2, W / 2
    def side(l, y, sx, h=.035, mat="aluDark"):
        o = pill("s", l, .27, h, mat, (0, 0, 0), "z")
        o.data.transform(Matrix.Translation((sx * W / 2, y, 0)) @ Matrix.Rotation(sx * math.pi / 2, 4, "Y") @ Matrix.Rotation(math.pi / 2, 4, "Z")); return o
    parts += [side(.72, 4.55, -1), side(1.12, 3.1, -1), side(1.12, 1.55, -1), side(1.75, 2.6, 1), side(1.6, -2.0, 1, .003, "glass")]
    parts += [loft("usb", .9, .29, .145, [(0, -.02), (0, .003)], "black", 6, 30, (0, -H / 2, 0), "-y")]
    parts += holes("h", 5, .27, .075, (1.65, -H / 2, 0), "-y", 0) + holes("g", 5, .27, .075, (-1.65, -H / 2, 0), "-y", 0)
    # camera plateau, which props the phone up when it lies flat
    parts += [loft("pl", 7.0, 3.7, 1.0, [(0, .2), (0, .02), (.05, 0)], "aluDark", 12, 35, (0, 5.4, -z - .22), "z")]
    for x, y in ((-2.2, 6.2), (-2.2, 4.4), (-.5, 5.3)): parts += [lathe("l", [(.78, 0), (.78, .16), (.72, .19)], "lens", 32, (x, y, -z - .4), "z")]
    join("iphone_body", parts)

def phone_stand():
    a = lathe("d", [(3.35, 0), (3.5, .08), (3.5, .62), (3.38, .74), (0.01, .74)], "alu", 72)
    n = loft("n", 1.5, 11.2, .3, edge(.5, .12, 3), "alu", 8, 35)
    n.data.transform(Matrix.Translation((0, 5.6, -1.9)) @ Matrix.Rotation(math.radians(-9), 4, "X"))
    p = lathe("p", [(0.01, 0), (2.7, 0), (2.8, .1), (2.8, .42), (2.72, .52), (.01, .52)], "white", 64, axis="z")
    p.data.transform(Matrix.Translation((0, 10.4, -1.75)) @ Matrix.Rotation(math.radians(-16), 4, "X"))
    join("iphone_stand", [a, n, p])

def monitor():
    W, H, D = 17.6, 11.0, .62
    parts = [loft("b", W, H, .62, edge(D, .07, 4, .22), "alu", 12)]
    z = D / 2
    loft("monitor_glass", W - .16, H - .16, .56, [(0, z - .02), (0, z + .006), (.02, z + .018)], "glass", 12)
    loft("monitor_screen", 16.7, 10.1, .3, [(0, z + .0185), (0, z + .019)], "screen", 10, 0)
    join("monitor_body", parts)
    neck = loft("n", 2.2, 6.6, .28, edge(.55, .14, 4), "alu", 8)
    neck.data.transform(Matrix.Translation((0, 3.6, -1.55)) @ Matrix.Rotation(math.radians(10), 4, "X"))
    base = loft("f", 9.2, 6.4, 1.5, edge(.42, .1, 4), "alu", 14, 35)
    base.data.transform(Matrix.Translation((0, .21, -.9)) @ Matrix.Rotation(-math.pi / 2, 4, "X"))
    join("monitor_stand", [neck, base])

def pencil():
    R, L = .445, 16.6
    flat = lambda r, a: min(r, (R - .055) / max(math.cos(a), 1e-3)) if r > .3 else r
    x0 = -L / 2
    x1, x2 = 5.9, L / 2 - .02
    cone = lambda x: R - (R - .062) * max((x - x1) / (x2 - x1), 0) ** 1.3
    prof = [(.02, x0), (.3, x0 + .02), (.39, x0 + .07), (.432, x0 + .15), (R, x0 + .28), (R, 5.2)] + [(cone(x), x) for x in np.linspace(x1, 6.75, 9)]
    body = lathe("pb", prof, "matte", 72, axis="x", radial=lambda r, a: flat(r, a - math.pi / 2), smooth=50)
    tip = lathe("pt", [(cone(6.75) - .012, 6.75), (cone(6.77), 6.77)] + [(cone(x), x) for x in np.linspace(6.9, x2, 12)] + [(.045, L / 2 - .006), (.01, L / 2)], "matte", 48, axis="x", smooth=60)
    ring = lathe("pr", [(R + .0006, 5.18), (R + .0006, 5.2)], "band", 72, axis="x", radial=lambda r, a: flat(r, a - math.pi / 2) + .0006)
    join("pencil", [body, tip, ring])

# ---------------------------------------------------------------- AirPods (implicit surfaces)
def grid(lo, hi, h):
    ax = [np.arange(a, b + h, h, dtype=np.float32) for a, b in zip(lo, hi)]
    return ax, np.meshgrid(*ax, indexing="ij", sparse=True)
def smax(a, b, k): h = np.clip(.5 - .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h + k * h * (1 - h)
def smin(a, b, k): return -smax(-a, -b, k)
def iso(name, F, ax, h, mat, target, extra=None):
    F = np.broadcast_to(F, tuple(len(a) for a in ax)).astype(np.float32)
    v, f, n, _ = measure.marching_cubes(F, 0, spacing=(h, h, h))
    v = v + np.array([a[0] for a in ax]); f = f[:, ::-1]
    ob = mesh(name, v, [tuple(int(i) for i in t) for t in f], mat, 0)
    if len(f) > target:
        m = ob.modifiers.new("d", "DECIMATE"); m.ratio = target / len(f)
        bpy.context.view_layer.objects.active = ob; bpy.ops.object.modifier_apply(modifier="d")
    # exact shading normals from the field's gradient
    from scipy.ndimage import map_coordinates
    P = np.array([p.co for p in ob.data.vertices]); I = (P - np.array([a[0] for a in ax])) / h
    G = np.stack([map_coordinates(F, (I + e).T, order=1, mode="nearest") - map_coordinates(F, (I - e).T, order=1, mode="nearest") for e in np.eye(3)], 1)
    G /= np.linalg.norm(G, axis=1, keepdims=True) + 1e-9
    ob.data.shade_smooth(); ob.data.normals_split_custom_set_from_vertices([tuple(g) for g in G])
    return ob

def shell(X, Y, Z, t=0.0):
    """The case: a pebble. t insets it. Scaled to read as centimetres near the surface."""
    a, b, c, R, Rz, n = 3.11 - t, 2.36 - t, 1.09 - t, 2.08, 1.02, 2.3
    dx, dy, dz = np.maximum(np.abs(X) - (a - R + 0 * t), 0), np.maximum(np.abs(Y) - (b - R), 0), np.maximum(np.abs(Z) - max(c - Rz, 0), 0)
    Rz = min(Rz, c)
    q = ((dx * dx + dy * dy) / (R * R)) ** (n / 2) + (dz / Rz) ** n
    return (q ** (1 / n) - 1) * 1.0
SEAM = .74
BUD = 1.52
def ell(X, Y, Z, c, r):
    k = np.sqrt(((X - c[0]) / r[0]) ** 2 + ((Y - c[1]) / r[1]) ** 2 + ((Z - c[2]) / r[2]) ** 2); return (k - 1) * min(r)
def cap(X, Y, Z, a, b, r):
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = d @ d
    t = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1] + (Z - a[2]) * d[2]) / L, 0, 1)
    return np.sqrt((X - a[0] - t * d[0]) ** 2 + (Y - a[1] - t * d[1]) ** 2 + (Z - a[2] - t * d[2]) ** 2) - r

def cone(X, Y, Z, a, b, r1, r2):
    """Two spheres and everything between them: the egg that the head and nozzle are blown from."""
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = math.sqrt(d @ d); u = d / L
    px, py, pz = X - a[0], Y - a[1], Z - a[2]; t = px * u[0] + py * u[1] + pz * u[2]
    q = np.sqrt(np.maximum(px * px + py * py + pz * pz - t * t, 0)); sn = (r1 - r2) / L; cs = math.sqrt(1 - sn * sn)
    k = np.clip((t - q * sn / cs) / L, 0, 1)
    return (np.sqrt(q * q + (t - k * L) ** 2) - (r1 + (r2 - r1) * k))
STEM_N = np.array([.3, 0, .954])  # the way the pinch flat faces
def bud_field(X, Y, Z, s, grow=0.0, detail=False):
    """s=+1 right-hand bud; the ear tip points toward -s in x. Origin at the head's centre."""
    x = X * s
    head = cone(x, Y, Z, (.06, .02, -.03), (-.66, .17, .1), .79, .47)
    head = smin(head, ell(x, Y, Z, (.12, -.1, .12), (.68, .72, .72)), .2)
    stem = cap(x, Y, Z, (.36, -.1, .33), (.45, -2.3, .4), .305)
    stem = smax(stem, (x - .45) * STEM_N[0] + (Z - .4) * STEM_N[2] - .262, .09)
    f = smin(head, stem, .42)
    if detail:
        f = smax(f, -(Y + 2.2), .05)
        # force sensor: a shallow pressed pill in the flat, the same white as the rest
        c = np.array([.43, 0, .385]) + STEM_N * .34; f = smax(f, -cap(x, Y, Z, (c[0], -1.08, c[2]), (c[0] + .012, -1.72, c[2] + .01), .115), .03)
    return f - grow
# acoustic openings, each a capsule laid across the shell: the long outer vent, a small rear one, and the inner sensor window
VENTS = [((.33, .66, .42), (.6, .12, .6), .15), ((.12, .72, -.42), (.36, .58, -.5), .085), ((-.3, -.5, .52), (-.18, -.62, .5), .1)]

def airpods():
    h = .03
    ax, (X, Y, Z) = grid((-3.2, -2.45, -1.2), (3.2, 2.45, 1.2), h)
    Xf, Yf, Zf = X, Y, Z
    outer = shell(X, Y, Z)
    inner = shell(X, Y, Z, .2)
    # base: solid pebble, cut at the seam, with a recessed deck and two moulded wells
    base = smax(outer, Y - (SEAM - .012), .05)
    deck = smax(inner, (SEAM - .3) - Y, .05)
    base = smax(base, -deck, .05)
    for s in (-1, 1):
        well = bud_field(X - s * BUD, Y - 1.0, Z, s, .055)
        base = smax(base, -well, .07)
    iso("case_base", base, ax, h, "white", 30000)
    lid = smax(outer, (SEAM + .012) - Y, .05)
    lid = smax(lid, -shell(X, Y, Z, .17), .05)
    iso("case_lid", lid, ax, h, "white", 14000)
    # hinge: a brushed strip let into the back, split at the seam
    zb = -1.075
    a = loft("h0", 2.1, .3, .06, [(0, -.12), (0, .01), (.015, .022)], "steel", 6, 35, (0, SEAM - .16, zb), "-z")
    a.name = "case_hinge"; a.data.name = "case_hinge"; OUT["case_hinge"] = OUT.pop("h0")
    b = loft("h1", 2.1, .3, .06, [(0, -.12), (0, .01), (.015, .022)], "steel", 6, 35, (0, SEAM + .16, zb), "-z")
    b.name = "lid_hinge"; b.data.name = "lid_hinge"; OUT["lid_hinge"] = OUT.pop("h1")
    lathe("case_led", [(.055, -.02), (.055, .004), (.03, .008)], "led", 20, (0, .1, 1.09), "z")
    loft("case_port", .95, .34, .17, [(0, -.02), (0, .012)], "black", 6, 30, (0, -2.36, 0), "-y")
    h = .02
    ax, (X, Y, Z) = grid((-1.5, -2.35, -1.05), (1.5, 1.05, 1.15), h)
    for s, n in ((-1, "l"), (1, "r")):
        iso(f"bud_{n}", bud_field(X, Y, Z, s, 0, True), ax, h, "white", 20000)
        parts = []
        for i, (p, q, r) in enumerate(VENTS):
            fine = .0075; lo, hi = np.minimum(p, q) - r - .06, np.maximum(p, q) + r + .06
            if s < 0: lo[0], hi[0] = -hi[0], -lo[0]
            ax2, (U, V, W) = grid(tuple(lo), tuple(hi), fine)
            parts.append(iso(f"v{i}{n}", smax(np.abs(bud_field(U, V, W, s)) - .005, cap(U * s, V, W, p, q, r), .003), ax2, fine, "mesh", 5200))
        for i in range(3): OUT.pop(f"v{i}{n}", None)
        join(f"vent_{n}", parts)
        # the hairline where the two halves of the shell meet
        fine = .011; ax2, (U, V, W) = grid((-1.0, -1.0, -1.0), (1.0, .95, 1.0), fine); x = U * s
        plane = np.abs((x + .33) * .93 - (V - .1) * .24 - (W - .05) * .2) - .0065
        iso(f"seam_{n}", smax(np.abs(bud_field(U, V, W, s) + .002) - .008, plane, .002), ax2, fine, "band", 2600)
        # charging contact: a polished band wrapped round the end of the stem, with the microphone mesh inside it
        fine = .0125; ax2, (U, V, W) = grid((min(s * .1, s * .82), -2.26, .02), (max(s * .1, s * .82), -1.95, .78), fine)
        g = bud_field(U, V, W, s, .004); g = smax(g, -(V + 2.206), .045)
        iso(f"foot_{n}", smax(g, np.abs(V + 2.13) - .085, .008), ax2, fine, "steel", 2600)
        m = lathe(f"mic_{n}", [(.17, 0), (.165, .012), (.01, .014)], "mesh", 32, axis="y"); m.data.transform(Matrix.Translation((s * .445, -2.206, .37)) @ Matrix.Diagonal((1.1, -1, .8, 1)))
        # silicone tip: a soft dome that rolls into a thin skirt, with the nozzle and its grille inside
        prof = [(.185, -.02), (.19, .16), (.2, .32), (.225, .4), (.275, .435), (.35, .405), (.44, .3), (.515, .14), (.565, -.05), (.585, -.22), (.575, -.31), (.55, -.325), (.525, -.28), (.5, -.12), (.42, .06), (.3, .1)]
        pr = []
        for k in range(len(prof) - 1):
            q = [np.array(prof[min(max(j, 0), len(prof) - 1)]) for j in (k - 1, k, k + 1, k + 2)]
            for u in (0, .25, .5, .75): pr.append(tuple(.5 * (2 * q[1] + (q[2] - q[0]) * u + (2 * q[0] - 5 * q[1] + 4 * q[2] - q[3]) * u * u + (3 * q[1] - q[0] - 3 * q[2] + q[3]) * u ** 3)))
        pr.append(prof[-1])
        t = lathe(f"tip_{n}", pr, "silicone", 72, axis="z", smooth=80)
        d = Vector((-s * .95, .24, .17)).normalized()
        M = Matrix.Translation(Vector((-s * .96, .245, .155))) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4() @ Matrix.Diagonal((1.0, .88, 1, 1))
        t.data.transform(M)
        m = lathe(f"mesh_{n}", [(.2, .23), (.19, .275), (.01, .285)], "mesh", 32, axis="z"); m.data.transform(M)

# ---------------------------------------------------------------- bake + export
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); OUT.clear()
    s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.device = "CPU"; s.render.threads_mode = "AUTO"

def bake_ao(names, dist=2.2, samples=48, partners=()):
    s = bpy.context.scene; s.cycles.samples = samples
    w = bpy.data.worlds.new("w"); s.world = w; w.light_settings.distance = dist
    for o in bpy.context.scene.objects: o.hide_render = o.name not in names and o.name not in partners
    for n in names:
        o = OUT[n]; me = o.data
        for a in list(me.color_attributes): me.color_attributes.remove(a)
        c = me.color_attributes.new("ao", "FLOAT_COLOR", "POINT"); me.color_attributes.active_color = c
        bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
        a = np.zeros(len(c.data) * 4, np.float32); c.data.foreach_get("color", a); a = a.reshape(-1, 4)
        g = np.clip(a[:, :1], 0, 1) ** .8; g = .16 + .84 * g; a[:, :3] = g; a[:, 3] = 1
        me.color_attributes.remove(c); c = me.color_attributes.new("ao", "BYTE_COLOR", "POINT")
        # stored linear; glTF COLOR_0 multiplies base colour in linear space
        c.data.foreach_set("color", a.ravel()); me.color_attributes.active_color = c
        print("ao", n, float(g.min()), float(g.mean()))
    for o in bpy.context.scene.objects: o.hide_render = False

def build_all():
    reset(); ipad(); rest, tilt = ipad_stand(); iphone(); phone_stand(); monitor(); pencil(); airpods()
    return rest, tilt

# heights of the moving pieces while the stack stands ready, as in src/scene: mount 16.2 m, booster 72.3 m, at 1:500
RISE = {"booster": 3.24, "fin": 3.24, "ship": 17.7, "flap": 17.7, "carriage": 21.6, "arm": 21.6}
def place(L, rest):
    """World matrices per object for a layout: identical maths lives in src/scene/placement.ts."""
    R = lambda d, a: Matrix.Rotation(math.radians(d), 4, a); T = Matrix.Translation
    S = lambda k: Matrix.Diagonal((k, k, k, 1)); M = {}
    for n, c in L.items():
        base = T(c["pos"]) @ R(c["yaw"], "Y") @ S(c["scale"])
        if n == "ipad":
            h = 28.16 if c["portrait"] else 21.55
            t = c["tilt"]; up = Vector((0, math.cos(math.radians(t)), -math.sin(math.radians(t)))); out = Vector((0, math.sin(math.radians(t)), math.cos(math.radians(t))))
            ctr = Vector((0, rest[1], rest[0])) + up * (h / 2) + out * .3
            dev = base @ T(ctr) @ R(-t, "X") @ (R(90, "Z") if c["portrait"] else Matrix())
            for k in ("ipad_body", "ipad_glass", "ipad_screen"): M[k] = dev
            M["ipad_stand"] = base
        elif n == "iphone":
            if c["stand"]:
                dev = base @ T((0, 10.4, -1.75)) @ R(-c["tilt"], "X") @ T((0, -1.1, 1.0)); M["iphone_stand"] = base
            else:
                dev = base @ T((0, .72, 0)) @ R(-90 + 1.9, "X")
            for k in ("iphone_body", "iphone_glass", "iphone_screen"): M[k] = dev
        elif n == "monitor":
            dev = base @ T((0, 7.9, -.9)) @ R(-c["tilt"], "X")
            for k in ("monitor_body", "monitor_glass", "monitor_screen"): M[k] = dev
            M["monitor_stand"] = base
        elif n == "airpods":
            dev = base @ T((0, 2.36, 0))
            for k in OUT:
                if k.startswith(("case_", "lid_")): M[k] = dev
        elif n == "pencil": M["pencil"] = base @ T((0, .446, 0))
        elif n == "rocket":
            for k in OUT:
                if k.startswith("rocket:"): M[k] = base @ T((0, RISE.get(k[7:].split("__")[0].split("_")[0], 0), 0)) @ R(-90, "X") @ OUT[k].matrix_basis  # the importer lays it on its back
    return M

def export():
    rest, tilt = build_all()
    # wells and lid interior get their depth from baked occlusion
    for n in ("case_base", "case_lid"): pass
    bake_ao(["case_base"], 1.6)
    bake_ao(["case_lid"], 1.6)
    for s, n in ((-1, "l"), (1, "r")): bake_ao([f"bud_{n}"], .8, 32, (f"tip_{n}",))
    bpy.ops.object.select_all(action="SELECT")
    p = os.path.join(ROOT, "tools/models/desk-raw.glb")
    bpy.ops.export_scene.gltf(filepath=p, export_format="GLB", export_yup=False, export_materials="EXPORT", export_vertex_color="ACTIVE", export_apply=True, export_texcoords=False)
    json.dump({"rest": rest}, open(os.path.join(ROOT, "src/scene/anchors.json"), "w"))
    tris = {o.name: sum(len(q.vertices) - 2 for q in o.data.polygons) for o in bpy.context.scene.objects}
    print(tris, sum(tris.values()), os.path.getsize(p))

DESK = {"wide": (122, 88, 0), "tall": (76, 84, 6), "phone": (40, 44, 3), "land": (68, 58, -2)}
FLIES = ("booster", "ship", "fin", "flap")
LIGHTS = os.path.join(ROOT, "src/scene/lights.json")
def desk_scene(which):
    """The desk as the page arranges it, without what moves: the car and the flying stages are shaded live, in src/scene/materials.ts.
    Returns light(when, lit), which sets the lamps, and share(px, samples): how much of the light that would reach an empty desk still does."""
    from scipy.ndimage import gaussian_filter, zoom
    rest, _ = build_all(); L = json.load(open(os.path.join(ROOT, "src/scene/layouts.json")))[which]
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "tools/models/rocket-raw.glb"))
    for o in list(bpy.context.selected_objects):
        if o.type == "MESH" and not o.name.startswith(FLIES): o.parent = None; o.name = "rocket:" + o.name; OUT[o.name] = o
    M = place(L, rest); things = []; w, d, cz = DESK[which]; s = bpy.context.scene
    def dull(name, v):
        m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (v, v, v, 1); b.inputs["Roughness"].default_value = 1; b.inputs["Specular IOR Level"].default_value = 0; return m
    grey = dull("thing", .3)  # bright things would light their own contact lines away
    for o in list(s.objects):
        if o.name not in M: bpy.data.objects.remove(o); continue
        o.matrix_world = M[o.name]; o.visible_camera = False; o.data.materials.clear(); o.data.materials.append(grey); things.append(o)
    bpy.ops.mesh.primitive_plane_add(size=1); pl = bpy.context.object; pl.data.materials.append(dull("desk", .8))
    pl.matrix_world = Matrix.Rotation(-math.pi / 2, 4, "X") @ Matrix.Diagonal((600, 600, 1, 1))
    wd = bpy.data.worlds.new("w"); s.world = wd; wd.use_nodes = True; sky = wd.node_tree.nodes["Background"]; sky.inputs[0].default_value = (1, 1, 1, 1); lamps = []
    def area(pos, size, power, target=(0, 0, 0)):
        l = bpy.data.lights.new("a", "AREA"); l.shape = "RECTANGLE" if len(size) > 1 else "DISK"; l.size = size[0]
        if len(size) > 1: l.size_y = size[1]
        l.energy = power; o = bpy.data.objects.new("a", l); bpy.context.collection.objects.link(o); p = Vector(pos); lamps.append(o)
        o.matrix_world = Matrix.Translation(p) @ (Vector(target) - p).to_track_quat("-Z", "Y").to_matrix().to_4x4()
    def light(when, lit):
        for o in lamps: bpy.data.objects.remove(o)
        lamps.clear(); k = lit["scale"][which]
        if when == "day":
            sky.inputs[1].default_value = lit["sky"]
            for n in ("key", "fill"): area([x * k for x in lit[n]["pos"]], [x * k for x in lit[n]["size"]], lit[n]["power"] * k * k)
        else:  # one warm lamp facing straight down; at its brightest spot a seventh of the light comes from the room
            x, y, z, r = lit["lamp"][which]; e = 4 * y * y; area((x, y, z), (2 * r,), e, (x, 0, z)); sky.inputs[1].default_value = .14 * e / (math.pi * y) ** 2 / .86
    c = bpy.data.cameras.new("c"); c.type = "ORTHO"; c.ortho_scale = max(w, d); co = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(co)
    co.matrix_world = Matrix.Translation((0, 200, cz)) @ Matrix.Rotation(-math.pi / 2, 4, "X"); c.clip_end = 1000; s.camera = co
    s.cycles.use_denoising = True; s.view_settings.view_transform = "Raw"; s.render.image_settings.file_format = "OPEN_EXR"; s.render.image_settings.color_depth = "32"
    def look(px, n, bare):
        for o in things: o.hide_render = bare
        q = px / max(w, d); s.render.resolution_x, s.render.resolution_y = round(w * q), round(d * q); s.cycles.samples = n
        s.render.filepath = f"/tmp/desk-{which}.exr"; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(s.render.filepath)
        a = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(a); a = a.reshape(im.size[1], im.size[0], -1)[::-1, :, 0].copy(); bpy.data.images.remove(im); return a
    def share(px, n):
        a = look(px, n, False); e = gaussian_filter(look(320, 384, True), 4, mode="nearest")  # an empty desk is smooth: a small picture of it is enough
        return np.clip(a / zoom(e, (a.shape[0] / e.shape[0], a.shape[1] / e.shape[1]), order=1), 0, 1.02)
    return light, share

def shadows(which, width=0, samples=0, only=("day", "night")):
    lit = json.load(open(LIGHTS)); light, share = desk_scene(which)
    for when in only:
        light(when, lit); a = share(width or (2048 if which == "wide" else 1536), samples or 96); np.save(f"/tmp/shadow-{which}-{when}.npy", a); pack(a, which, when)

def pack(a, which, when):
    """Fades to exactly 1.0 at the rim and stores it evenly to the eye; the shader undoes both."""
    from PIL import Image
    h, k = a.shape; y, x = np.mgrid[0:h, 0:k]; e = np.clip(np.minimum(np.minimum(x, k - 1 - x) / (k * .12), np.minimum(y, h - 1 - y) / (h * .12)), 0, 1); e = e * e * (3 - 2 * e)
    g = np.clip(1 - (1 - np.clip(a, 0, 1)) * e, 0, 1) ** (1 / 2.2); p = os.path.join(ROOT, f"public/img/{'shadow' if when == 'day' else 'night'}-{which}.webp")
    Image.fromarray((g * 255 + np.random.default_rng(1).random(g.shape) - .5).clip(0, 255).astype(np.uint8)).save(p, quality=96, method=6); print(which, when, a.shape, round(float(g.min()), 3), os.path.getsize(p))

if __name__ == "__main__":
    if sys.argv[1:2] == ["models"]: export()
    elif sys.argv[1:2] == ["shadows"]:
        n = [int(a) for a in sys.argv[3:] if a.isdigit()]; shadows(sys.argv[2], *n, only=[a for a in sys.argv[3:] if not a.isdigit()] or ("day", "night"))
