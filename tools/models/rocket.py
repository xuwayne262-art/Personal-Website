"""Starship V3 on its pad, 1:500, in centimetres, y up. Modelled from published dimensions (124.4 m stack, 9 m wide,
33 + 6 engines, three grid fins at 90/90/180, vented hot-stage section); surface detail is drawn in the shader.

  python tools/models/rocket.py    -> tools/models/rocket-raw.glb

Nodes: pad (tower, mount, tanks) / carriage, arm_l, arm_r (the catching arms) / booster, fin_0..2 / ship, flap_fl, flap_fr, flap_al, flap_ar.
Hinges go to src/scene/rocket-hinges.json, because compressing the mesh moves node origins.
"""
import os, math, json
import numpy as np
import bpy, trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "rocket-raw.glb")
K, R, pi = .2, 4.5, math.pi
MESH = {}  # (node, material) -> list of (verts, faces, smooth)
ORG = {}

def add(node, mat, v, f, smooth=False): MESH.setdefault((node, mat), []).append((np.asarray(v, float), np.asarray(f, int), smooth))
def rot(a, ax):
    c, s = math.cos(a), math.sin(a)
    return np.array({"x": [[1, 0, 0], [0, c, -s], [0, s, c]], "y": [[c, 0, s], [0, 1, 0], [-s, 0, c]], "z": [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax])
def lathe(node, mat, prof, n=96, M=np.eye(3), at=(0, 0, 0), cap=False):
    """prof: (radius, height) pairs, outside when read upward."""
    p = np.array(prof, float); a = np.arange(n) * 2 * pi / n; m = len(p)
    v = np.stack([np.outer(p[:, 0], np.cos(a)), np.repeat(p[:, 1:2], n, 1), np.outer(p[:, 0], np.sin(a))], -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing="ij"); i, j = i.ravel(), j.ravel(); k = (j + 1) % n
    q = np.stack([i * n + j, (i + 1) * n + j, (i + 1) * n + k, i * n + k], 1); f = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    add(node, mat, v @ np.asarray(M).T + at, f, True)
def box(node, mat, c, s, M=np.eye(3), b=0):
    """A box with an optional chamfer b on every edge."""
    s = np.array(s, float) / 2
    if not b:
        v = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]) * s; q = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        f = [t for a in q for t in ((a[0], a[1], a[2]), (a[0], a[2], a[3]))]; add(node, mat, v @ np.asarray(M).T + c, f); return
    pts = [np.array(sg) * (s - b * (1 - np.eye(3)[ax])) for sg in [(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)] for ax in range(3)]
    h = trimesh.Trimesh(pts).convex_hull; add(node, mat, h.vertices @ np.asarray(M).T + c, h.faces)
def bar(node, mat, a, b, r, n=6):
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d); d /= L; u = np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); w = np.cross(d, u)
    t = np.arange(n) * 2 * pi / n + pi / n; c = np.outer(np.cos(t), u) * r + np.outer(np.sin(t), w) * r; v = np.concatenate([a + c, b + c])
    f = [q for i in range(n) for q in ((i, i + n, (i + 1) % n), ((i + 1) % n, i + n, (i + 1) % n + n))]; add(node, mat, v, f, n > 6)
def plate(node, mat, outline, t, M, at, chamfer=.0):
    """A flat outline in (x, y) given thickness along z, with thinned edges."""
    o = np.array(outline, float); n = len(o); c = o.mean(0); inn = c + (o - c) * (1 - chamfer)
    v = np.concatenate([np.c_[inn, np.full(n, t / 2)], np.c_[o, np.full(n, t * .16)], np.c_[o, np.full(n, -t * .16)], np.c_[inn, np.full(n, -t / 2)]]); f = []
    for k in range(3):
        for i in range(n): j = (i + 1) % n; f += [(k * n + i, (k + 1) * n + i, (k + 1) * n + j), (k * n + i, (k + 1) * n + j, k * n + j)]
    f += [(0, i, i + 1) for i in range(1, n - 1)] + [(3 * n, 3 * n + i + 1, 3 * n + i) for i in range(1, n - 1)]
    add(node, mat, v @ np.asarray(M).T + at, f)
def bell(node, x, z, r, h, y0, tilt=0):
    """Regeneratively cooled nozzle with its throat, manifold and stiffening rings."""
    P = [(r * .97, 0), (r, .02 * h), (r * .995, .05 * h), (r * .97, .06 * h)] + [(r * (.33 + .64 * (1 - t) ** .55), h * (.06 + .62 * t)) for t in np.linspace(.04, 1, 9)] + [(r * .42, h * .72), (r * .62, h * .77), (r * .6, h * .9), (r * .4, h * .96), (0, h)]
    lathe(node, "engine", P, 28, at=(x, y0, z)); lathe(node, "soot", [(r * .3, h * .66)] + [(r * .95 * (.33 + .64 * (1 - t) ** .55), h * (.06 + .6 * t)) for t in np.linspace(.96, .04, 7)] + [(r * .95, 0), (r * .97, 0)], 28, at=(x, y0, z))
    for a in (.4, 2.5, 4.6): bar(node, "engine", (x + r * .55 * math.cos(a), y0 + h * .55, z + r * .55 * math.sin(a)), (x + r * .5 * math.cos(a), y0 + h * 1.05, z + r * .5 * math.sin(a)), r * .1)
ring = lambda a, r, y: np.array([r * math.cos(a), y, r * math.sin(a)])

# ---------------------------------------------------------------- Super Heavy
B, H = "booster", 72.3
lathe(B, "steel", [(R - .12, 2.4), (R - .12, 0), (R, 0), (R, 1.2), (R, 66.9), (R + .1, 67), (R + .1, 67.7), (R, 67.8), (R - .3, 67.8)], 128)
lathe(B, "soot", [(0, 2.4), (R - .12, 2.4)][::-1], 64)
for n, r, t in ((3, 1.0, .3), (10, 2.45, 0), (20, 3.82, .05)):
    for i in range(n): a = t + i * 2 * pi / n; bell(B, r * math.cos(a), r * math.sin(a), .56, 2.9, -.55)
# hot-stage section: an open truss round a domed shield
lathe(B, "engine", [(R - .5, 67.8), (R - .6, 68.6), (3.2, 69.7), (1.7, 70.3), (0, 70.5)], 64)
lathe(B, "steel", [(R - .45, 71.5), (R, 71.5), (R, H), (R - .45, H), (R - .45, 71.5)], 128)
N = 24
for i in range(N):
    a, b, c = (i * 2 * pi / N, (i + .5) * 2 * pi / N, (i + 1) * 2 * pi / N)
    bar(B, "steel", ring(a, R - .22, 67.7), ring(b, R - .22, 71.6), .19, 8); bar(B, "steel", ring(b, R - .22, 71.6), ring(c, R - .22, 67.7), .19, 8)
# chines, raceway and vents
for a in (45, 135, 225, 315):
    t = math.radians(a); M = rot(-t, "y"); box(B, "steel", ring(t, R + .28, 17), (1.1, 28, 1.7), M, .34); box(B, "steel", ring(t, R + .2, 31.8), (.8, 2.2, 1.3), M @ rot(.0, "z"), .3)
    for y in (6, 11, 16, 21, 26): box(B, "dark", ring(t, R + .84, y), (.05, 2.6, .9), M)
for a, w in ((20, .5), (28, .3)): t = math.radians(a); box(B, "steel", ring(t, R + .1, 38), (.4, 56, w), rot(-t, "y"), .1)
for a in (70, 110, 250, 290):
    t = math.radians(a); box(B, "dark", ring(t, R + .02, 64.6), (.1, .9, 1.5), rot(-t, "y"))
for y in (3.2, 35.8, 40.4): lathe(B, "steel", [(R, y), (R + .07, y + .05), (R + .07, y + .32), (R, y + .37)], 128)
# three grid fins, 90/90/180, each a real lattice
def fin(i, deg):
    n = f"fin_{i}"; t = math.radians(deg); M = rot(-t, "y"); y = 60.2; ORG[n] = ring(t, R + .35, y); W, L, C, x0 = 5.4, 5.7, 1.25, .75
    q = lambda p: np.array(p) @ M.T + ORG[n]
    box(B, "steel", ring(t, R + .12, y), (.9, 2.1, 2.7), M, .3); bar(n, "steel", q((0, 0, 0)), q((x0 + .1, 0, 0)), .52, 16)
    e = lambda a, b, th=.13: box(n, "titanium", q(((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2)), (math.hypot(b[0] - a[0], b[1] - a[1]) + th * .4, C, th), M @ rot(-math.atan2(b[1] - a[1], b[0] - a[0]), "y"))
    c = [(x0, -W * .32), (x0 + 1.1, -W / 2), (x0 + L, -W / 2), (x0 + L, W / 2), (x0 + 1.1, W / 2), (x0, W * .32)]
    for a, b in zip(c, c[1:] + c[:1]): e(a, b, .2)
    # diagonal webs clipped to the frame
    def clip(p, d):
        lo, hi = -99, 99
        for a, b in zip(c, c[1:] + c[:1]):
            nx, ny = b[1] - a[1], -(b[0] - a[0]); m = ((c[3][0] + c[0][0]) / 2 - a[0]) * nx + (0 - a[1]) * ny; s = 1 if m > 0 else -1; nx, ny = nx * s, ny * s
            den = d[0] * nx + d[1] * ny; num = (a[0] - p[0]) * nx + (a[1] - p[1]) * ny
            if abs(den) < 1e-9:
                if num > 0: return
            elif den > 0: lo = max(lo, num / den)
            else: hi = min(hi, num / den)
        return (lo, hi) if hi - lo > .15 else None
    for s in (1, -1):
        for k in range(-14, 26):
            p, d = (x0 + k * .66, 0), (math.sqrt(.5), s * math.sqrt(.5)); u = clip(p, d)
            if u: e((p[0] + d[0] * u[0], p[1] + d[1] * u[0]), (p[0] + d[0] * u[1], p[1] + d[1] * u[1]), .075)
    bar(B, "engine", ring(t, R - .1, y - 2.3), ring(t, R + 1.0, y - 2.3), .34, 14)  # catch pin
for i, d in enumerate((90, 0, 270)): fin(i, d)

# ---------------------------------------------------------------- Ship (its base at y = 0)
S, HS, Y0 = "ship", 52.1, 0
W = math.radians(32)  # heat shield faces this way
nose = lambda y: R if y < 37.6 else R * math.sqrt(max(0, 1 - ((y - 37.6) / 14.5) ** 2.15))
ys = np.concatenate([[0, 1.0], np.linspace(2, 37.6, 14), 37.6 + 14.5 * np.sin(np.linspace(.06, pi / 2, 26))])
lathe(S, "ship", [(R - .12, 3.2), (R - .12, 0)] + [(nose(y), y) for y in ys], 160)
lathe(S, "soot", [(0, 3.2), (R - .12, 3.2)][::-1], 64)
for i in range(3): a = W + i * 2 * pi / 3; bell(S, 1.15 * math.cos(a), 1.15 * math.sin(a), .58, 2.7, .2); a += pi / 3; bell(S, 2.85 * math.cos(a), 2.85 * math.sin(a), 1.2, 3.6, -.05)
# flaps: forward pair moved toward the lee side, aft pair square to the shield
def flap(n, side, y, pts, off, t):
    a = W + side * (pi / 2 + off); r = nose(y + 2.5 if "f" == n[5] else y); ORG[n] = ring(a, r - .05, y); M = np.stack([ring(a, 1, 0) * [1, 0, 1], [0, 1, 0], np.cross(ring(a, 1, 0) * [1, 0, 1], [0, 1, 0])], 1)
    plate(n, "flap", pts, t, M, ORG[n], .05)
    for q, h in ((pts[0][1] + .9, 1.5), (pts[-1][1] - .9, 1.5)): box(n, "tile", np.array([.1, q, 0]) @ M.T + ORG[n], (.9, h, t * 1.5), M, .15)
    return M
for s, k in ((1, "l"), (-1, "r")):
    flap(f"flap_a{k}", s, 1.4, [(0, 0), (4.3, .5), (4.9, 1.4), (4.6, 5.2), (1.6, 11.6), (0, 12.6)], .02, .75)
    flap(f"flap_f{k}", s, 38.2, [(-.1, 0), (2.4, .35), (2.95, 1.1), (2.6, 3.6), (.3, 6.6), (-1.0, 7.2)], .42, .55)
lee = W + pi
for d in (-.36, .36): t = lee + d; box(S, "steel", ring(t, R + .06, 14), (.3, 24, .42), rot(-t, "y"), .08)
M = rot(-lee, "y"); box(S, "dark", ring(lee, R + .005, 34.6), (.06, 1.5, 8.2), M); box(S, "steel", ring(lee, R + .02, 34.6), (.1, 1.16, 7.8), M, .02)  # satellite slot
for y in (9.5, 28): # docking hardware
    for d in (-.7, .7): t = lee + d; lathe(S, "engine", [(.62, 0), (.62, .22), (.42, .24), (.42, .1), (0, .1)], 20, rot(-t, "y") @ rot(-pi / 2, "z"), ring(t, R - .03, y))
for z in (90, 270): t = math.radians(z); bar(S, "engine", ring(t, R - .2, 35.4), ring(t, R + .75, 35.4), .34, 14)

# ---------------------------------------------------------------- pad, launch mount, tower
P, X, top = "pad", -20.5, 146
G = 16.2  # height of the booster's base above ground
def slab(w, d, h, r, b, y, mat):
    th = np.linspace(0, pi / 2, 9); o = np.array([(sx * (w / 2 - r) + r * math.cos(t + k * pi / 2), sz * (d / 2 - r) + r * math.sin(t + k * pi / 2)) for k, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))) for t in th])
    n = len(o); L = [(0, y), (0, y + h - b)] + [(b * (1 - math.cos(q)), y + h - b + b * math.sin(q)) for q in np.linspace(.3, pi / 2, 5)]; c = np.sign(o); v, f = [], []
    for ins, yy in L: s = 1 - ins / np.array([w / 2, d / 2]); v += [(p[0] * s[0], yy, p[1] * s[1]) for p in o]
    for k in range(len(L) - 1): f += [q for i in range(n) for q in ((k * n + i, (k + 1) * n + i, k * n + (i + 1) % n), (k * n + (i + 1) % n, (k + 1) * n + i, (k + 1) * n + (i + 1) % n))]
    m = (len(L) - 1) * n; f += [(m, m + i + 1, m + i) for i in range(1, n - 1)]; v = np.array(v); v[:, 0] += CX; add(P, mat, v, f, True)
CX = -8; slab(66, 50, 4.2, 9, .9, -4.2, "concrete")
box(P, "matte", (0, .12, 0), (25, .24, 25), b=.1); box(P, "dark", (0, .28, 0), (11, .12, 21))  # flame trench
for s in (-1, 1): box(P, "tower", (s * 3.1, 2.4, 0), (.4, 7.4, 17), rot(s * .72, "z"))
for i in range(4):  # mount legs and deck
    a = pi / 4 + i * pi / 2; c = ring(a, 9.6, 6.2); box(P, "matte", c, (2.7, 12.4, 2.7), rot(-a, "y"), .35)
    b = a + pi / 2; bar(P, "tower", ring(a, 9.6, 3), ring(b, 9.6, 10.6), .3); bar(P, "tower", ring(a, 9.6, 10.6), ring(b, 9.6, 3), .3)
lathe(P, "matte", [(5.6, 12.3), (11.3, 12.3), (11.6, 12.7), (11.6, 15), (11.2, 15.4), (5.7, 15.4), (5.4, 15), (5.4, 12.6), (5.6, 12.3)], 48)
lathe(P, "dark", [(4.35, 15.3), (5.35, 15.3), (5.35, 16.15), (4.35, 16.15), (4.35, 15.3)], 64)
for i in range(20): a = i * 2 * pi / 20; box(P, "tower", ring(a, 5.35, 16), (1.0, 1.3, .55), rot(-a, "y"), .1)
for i in range(28): a = i * 2 * pi / 28; bar(P, "tower", ring(a, 11.3, 15.4), ring(a, 11.3, 16.9), .07, 4)
lathe(P, "tower", [(11.2, 16.85), (11.4, 16.85), (11.4, 17), (11.2, 17), (11.2, 16.85)], 48)
D = 5.6; C4 = [(X - D, -D), (X + D, -D), (X + D, D), (X - D, D)]; Y = np.linspace(0, 138, 12)
for x, z in C4: box(P, "tower", (x, 69, z), (1.35, 138, 1.35), b=.16); box(P, "matte", (x, .5, z), (3, 1, 3), b=.2)
for k, y in enumerate(Y):
    for (x0, z0), (x1, z1) in zip(C4, C4[1:] + C4[:1]):
        if k: bar(P, "tower", (x0, y, z0), (x1, y, z1), .42)
        if k < 11:
            y1 = Y[k + 1]; m = ((x0 + x1) / 2, (y + y1) / 2, (z0 + z1) / 2)
            bar(P, "tower", (x0, y, z0), (x1, y1, z1), .27); bar(P, "tower", (x1, y, z1), (x0, y1, z0), .27); box(P, "tower", m, (.8 if x0 != x1 else .3, .8, .3 if x0 != x1 else .8))
    if k: box(P, "tower", (X, y, 0), (2 * D, .16, 2 * D))
box(P, "tower", (X - 2.4, 69, -1.6), (3, 136, 3), b=.2)  # lift shaft
for x in (-.7, .7): bar(P, "tower", (X + D + .9, 6, x * 4.6), (X + D + .9, 137, x * 4.6), .2)  # carriage rails
box(P, "tower", (X, 139, 0), (13.4, 1.8, 13.4), b=.3); box(P, "tower", (X - 1, 142, 0), (7, 4.4, 6), b=.4); bar(P, "tower", (X - 4.5, 140, -4.5), (X - 4.5, 153, -4.5), .18); bar(P, "tower", (X + 4, 140, 4), (X + 4, 147, 4), .12)
# ship umbilical arm, parked clear of the vehicle
for z in (-1.3, 1.3):
    for y in (86, 89.5): bar(P, "tower", (X + D, y, z - 4), (X + D + 8, y, z - 11), .26)
for i in range(5): u = i / 4; p = lambda y, z: (X + D + 8 * u, y, z - 4 - 7 * u); bar(P, "tower", p(86, -1.3), p(89.5, -1.3), .17); bar(P, "tower", p(86, 1.3), p(89.5, 1.3), .17); bar(P, "tower", p(89.5, -1.3), p(89.5, 1.3), .17)
box(P, "tower", (X + D + 8.6, 87.8, -11.5), (2.2, 5, 3.6), rot(.72, "y"), .3)
# tank farm, bunker, light masts
for i in range(4): lathe(P, "concrete", [(0, 0), (2.5, 0), (2.5, 9.4), (2.2, 10.5), (1.3, 11.2), (0, 11.4)], 32, at=(X - 11.5, 0, -13.5 + i * 6.2)); lathe(P, "tower", [(2.5, 3), (2.62, 3), (2.62, 3.2), (2.5, 3.2)], 32, at=(X - 11.5, 0, -13.5 + i * 6.2))
for i in range(3): bar(P, "tower", (X - 11.5, 1, -13.5 + i * 6.2), (X - 11.5, 1, -7.3 + i * 6.2), .3, 8)
bar(P, "tower", (X - 9, 1, 2), (-10, 1, 2), .32, 8); bar(P, "tower", (X - 9, 1, 3.2), (-10, 1, 3.2), .32, 8)
box(P, "matte", (13, 2, -17), (9, 4, 6), b=.4); box(P, "dark", (13, 2.6, -13.98), (6.6, 1, .1))
for x, z in ((19.5, 19), (19.5, -8), (-34, 20)):
    bar(P, "tower", (x, 0, z), (x, 17, z), .2); box(P, "lamp", (x, 17.4, z), (2.2, 1.1, .5), rot(math.atan2(-x, -z), "y"), .1)

# carriage and catching arms; the carriage origin is the height at which the arms carry
Cn = "carriage"; ORG[Cn] = np.array([X, 0, 0]); q = lambda *p: np.array(p) + ORG[Cn]
for s in (-1, 1):
    box(Cn, "tower", q(D + 1.7, 0, s * 4.6), (1.5, 11, 2.2), b=.2); box(Cn, "tower", q(0, 3.6, s * (D + 1.6)), (2 * D + 4, 1.2, 1.1), b=.2); box(Cn, "tower", q(0, -3.6, s * (D + 1.6)), (2 * D + 4, 1.2, 1.1), b=.2)
for y in (3.6, -3.6): box(Cn, "tower", q(D + 1.7, y, 0), (1.3, 1.6, 10), b=.2); box(Cn, "tower", q(-D - 1.6, y, 0), (1.1, 1.2, 2 * D + 3), b=.2)
for s, n in ((1, "arm_l"), (-1, "arm_r")):
    ORG[n] = q(D + 3, 0, s * 5.9); o = ORG[n]; L = 27; a = lambda x, y, z: (o[0] + x, o[1] + y, o[2] + z * s)
    bar(n, "tower", a(0, -5, 0), a(0, 5, 0), .9, 14)
    for y in (0, -4.2):
        for z in (0, 2.3): bar(n, "tower", a(0, y + (2.6 if y == 0 else -.6), z), a(L if y == 0 else L * .8, y if y == 0 else -1.6, z), .42, 8)
    for i in range(10):
        u, w = i / 9, (i + 1) / 9; up = lambda t: 2.6 * (1 - t); dn = lambda t: -4.8 + 3.2 * t; x0, x1 = u * L * .8, w * L * .8
        for z in (0, 2.3):
            bar(n, "tower", a(x0, up(u * .8), z), a(x0, dn(u), z), .19)
            if i < 9: bar(n, "tower", a(x0, dn(u), z), a(x1, up(w * .8), z), .19)
        bar(n, "tower", a(x0, up(u * .8), 0), a(x0, up(u * .8), 2.3), .17); bar(n, "tower", a(x0, dn(u), 0), a(x0, dn(u), 2.3), .17)
    box(n, "tower", a(16.5, 1.0, -.55), (21, .7, .9), b=.15); box(n, "dark", a(16.5, 1.42, -.55), (20.4, .18, .6))  # landing rail

# ---------------------------------------------------------------- shading and export
def merged(ns): 
    v, f, k = [], [], 0
    for (n, m), L in MESH.items():
        if n in ns:
            for a, b, _ in L: v.append(a); f.append(b + k); k += len(a)
    return trimesh.Trimesh(np.concatenate(v), np.concatenate(f), process=False)
def sphere(n): i = np.arange(n) + .5; y = 1 - 2 * i / n; r = np.sqrt(1 - y * y); t = pi * (1 + 5 ** .5) * i; return np.stack([r * np.cos(t), y, r * np.sin(t)], 1)
GROUPS = {"pad": ["pad"], "booster": ["booster"], "ship": ["ship"], "fin_0": ["fin_0"], "fin_1": ["fin_1"], "fin_2": ["fin_2"], "carriage": ["carriage", "arm_l", "arm_r"]}
bpy.ops.wm.read_factory_settings(use_empty=True); tot = 0
rays = {}
json.dump({n: [round(float(x) * K, 4) for x in o] for n, o in ORG.items()}, open(os.path.join(os.path.dirname(OUT), "../../src/scene/rocket-hinges.json"), "w"), indent=1)
for (node, mat), L in MESH.items():
    v, f, k, sm = [], [], 0, []
    for a, b, s in L: v.append(a); f.append(b + k); k += len(a); sm += [s] * len(b)
    v, f = np.concatenate(v), np.concatenate(f); o = ORG.get(node, np.zeros(3)); me = bpy.data.meshes.new(node + "_" + mat); me.from_pydata(((v - o) * K).tolist(), [], f.tolist()); ob = bpy.data.objects.new(f"{node}__{mat}", me); bpy.context.collection.objects.link(ob)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(40))
    m = bpy.data.materials.get(mat) or bpy.data.materials.new(mat); me.materials.append(m)
    grp = next((g for g, ns in GROUPS.items() if node in ns), node); g = GROUPS.get(grp, [node])
    if grp not in rays: rays[grp] = RayMeshIntersector(merged(g))
    vs = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get("co", vs); vs = vs.reshape(-1, 3) / K + o; vn = np.zeros(len(vs) * 3); me.vertices.foreach_get("normal", vn); vn = vn.reshape(-1, 3)
    acc = np.zeros(len(vs)); w = np.zeros(len(vs))
    for d in sphere(72):
        c = vn @ d; i = np.flatnonzero(c > .05)
        if len(i): acc[i] += c[i] * ~rays[grp].intersects_any(vs[i] + vn[i] * .06, np.repeat(d[None], len(i), 0)); w[i] += c[i]
    ao = np.clip(acc / np.maximum(w, 1e-6), 0, 1) ** .8; ao = .16 + .84 * ao
    ca = me.color_attributes.new("Color", "BYTE_COLOR", "POINT"); q = np.ones((len(vs), 4), np.float32); q[:, :3] = ao[:, None]; q[:, 3] = ao; ca.data.foreach_set("color", q.ravel()); me.color_attributes.active_color = ca
    ob.location = o * K; t = sum(len(p.vertices) - 2 for p in me.polygons); tot += t; print(ob.name, t)
print("total", tot); bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=False, export_materials="EXPORT", export_vertex_color="ACTIVE", export_apply=True, export_texcoords=False); print(os.path.getsize(OUT))
