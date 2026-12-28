"""Turns an LDraw model into one light mesh with baked shading.

  LDRAW=/path/to/ldraw python tools/models/car.py model.mpd    -> tools/models/car-raw.glb

The car is LEGO set 10248 (Ferrari F40), modelled for the LDraw Official Model
Repository by Magnus Forsberg, from the LDraw parts library. Doors, nose, engine cover, headlights and wheels are
separate nodes with their origin on the hinge. Both are
redistributable under the LDraw Contributor Agreement (CC BY). See README.
"""
import sys, os, re, math
import numpy as np
import bpy, trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
sys.path.insert(0, os.path.dirname(__file__))
LD = os.environ["LDRAW"]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "car-raw.glb")
CM = .04  # one LDraw unit is 0.4 mm

idx = {}
for sub in ("p", "parts"):
    for d, _, fs in os.walk(os.path.join(LD, sub)):
        for f in fs: idx[os.path.relpath(os.path.join(d, f), os.path.join(LD, sub)).lower().replace(os.sep, "/")] = os.path.join(d, f)
col = {}
for l in open(os.path.join(LD, "LDConfig.ldr"), errors="ignore"):
    m = re.search(r"CODE\s+(\d+)\s+VALUE\s+#(\w{6})", l)
    if m: col[int(m[1])] = (tuple(int(m[2][i:i + 2], 16) / 255 for i in (0, 2, 4)), "ALPHA" in l, "metal" if re.search("CHROME|METAL|PEARL", l) else "rubber" if "RUBBER" in l else "")

files, cache = {}, {}
for b in re.split(r"(?m)^0 FILE ", open(sys.argv[1], encoding="utf8", errors="ignore").read())[1:]:
    n, _, r = b.partition("\n"); files[n.strip().lower()] = r.splitlines()
def lines(n):
    if n in files: return files[n]
    if n not in cache: cache[n] = open(idx[n], errors="ignore").read().splitlines() if n in idx else print("missing", n) or []
    return cache[n]
def parse(n):
    refs, tris = [], []
    for l in lines(n):
        p = l.split(None, 14)
        if not p: continue
        if p[0] == "1" and len(p) == 15:
            v = [float(x) for x in p[2:14]]; M = np.eye(4); M[:3, 3] = v[:3]; M[:3, :3] = np.array(v[3:]).reshape(3, 3); refs.append((int(p[1], 0), M, p[14].strip().lower().replace("\\", "/")))
        elif p[0] in "34":
            q = l.split(); k = int(q[0]); v = np.array([float(x) for x in q[2:2 + 3 * k]]).reshape(k, 3); tris.append((int(q[1], 0), v[[0, 1, 2]]))
            if k == 4: tris.append((int(q[1], 0), v[[0, 2, 3]]))
    return refs, tris
parsed, flat = {}, {}
def get(n):
    if n not in parsed: parsed[n] = parse(n)
    return parsed[n]
def geometry(n):
    """A part's triangles in its own space, with 16 meaning 'whatever colour the part is'."""
    if n in flat: return flat[n]
    refs, tris = get(n); C = [np.array([c for c, _ in tris], int)]; V = [np.array([v for _, v in tris]).reshape(-1, 3, 3)]
    for c, M, r in refs:
        cc, vv = geometry(r); C.append(np.where(cc == 16, c, cc)); V.append(vv @ M[:3, :3].T + M[:3, 3])
    flat[n] = (np.concatenate(C), np.concatenate(V)); return flat[n]
parts, hinge = [], {}
MOVES = {"door left": "door_l", "door right": "door_r", "engine hood": "cover", "front": "nose", "headlight": "lamp", "wheel": "wheel"}
def walk(n, c, M, g="body"):
    for cc, m, r in get(n)[0]:
        cc = c if cc == 16 else cc; W = M @ m; k = MOVES.get(r.replace("10248 - ", "").replace(".ldr", "")); h = g
        if k: h = k + (f"_{sum(x.startswith(k) for x in hinge)}" if k in ("lamp", "wheel") else ""); hinge[h] = W[:3, 3] * [1, -1, -1] * CM
        if r == "stud.dat": r = "stud-logo4.dat"
        walk(r, cc, W, h) if r in files and not r.startswith("s/") else parts.append((r, cc, W, h))
walk(next(iter(files)), 4, np.eye(4)); print(hinge); print(len(parts), "parts")

T, K, P, Q = [], [], [], []
GN = list(dict.fromkeys(p[3] for p in parts))
for i, (n, c, M, g) in enumerate(parts):
    cc, v = geometry(n)
    if not len(v): continue
    lo, hi = v.reshape(-1, 3).min(0), v.reshape(-1, 3).max(0); size = np.maximum(hi - lo, 1)
    v = (v - (lo + hi) / 2) * (1 - np.minimum(.14 / size, .04)) + (lo + hi) / 2  # the hairline between real bricks; wider and the desk shows through it
    T.append(v @ M[:3, :3].T + M[:3, 3]); K.append(np.where(cc == 16, c, cc)); P.append(np.full(len(cc), i)); Q.append(np.full(len(cc), GN.index(g)))
T, K, P, Q = np.concatenate(T), np.concatenate(K), np.concatenate(P), np.concatenate(Q)
T = T * np.array([1, -1, -1]) * CM  # LDraw's y points down
a = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); ok = a > 1e-7; T, K, P, Q = T[ok], K[ok], P[ok], Q[ok]
lo, hi = T.reshape(-1, 3).min(0), T.reshape(-1, 3).max(0); off = np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]); T -= off; hinge = {k: v - off for k, v in hinge.items()}; print("size", hi - lo, len(T), "triangles")

glassy = np.array([col.get(k, ((0, 0, 0), False, ""))[1] for k in K])
OPEN = {"door_l": ("y", -62), "door_r": ("y", 62), "cover": ("z", -48), "nose": ("z", -52), "lamp_0": ("z", -52), "lamp_1": ("z", -52)}
def turn(ax, deg): c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg)); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]] if ax == "y" else [[c, -s, 0], [s, c, 0], [0, 0, 1]])
def opened(T, Q):
    """The same triangles with everything that opens standing open."""
    U = T.copy()
    for g, (ax, d) in OPEN.items():
        i = Q == GN.index(g); h = hinge["nose" if g.startswith("lamp") else g]; U[i] = (U[i] - h) @ turn(ax, d).T + h
    return U
FLOOR = np.array([[[-99, -.01, -99], [99, -.01, 99], [99, -.01, -99]], [[-99, -.01, -99], [-99, -.01, 99], [99, -.01, 99]]])
def rays(T): return RayMeshIntersector(trimesh.Trimesh(np.concatenate([T[~glassy], FLOOR]).reshape(-1, 3), np.arange((~glassy).sum() * 3 + 6).reshape(-1, 3), process=False))
def sphere(n):
    i = np.arange(n) + .5; y = 1 - 2 * i / n; r = np.sqrt(1 - y * y); t = math.pi * (1 + 5 ** .5) * i; return np.stack([r * np.cos(t), y, r * np.sin(t)], 1)
# keep only what some outside eye could see, shut or open
D = sphere(180); D = D[D[:, 1] > -.02]; seen = np.zeros(len(T), bool); To = opened(T, Q); ray = rays(To)
def blocked(o, d): return ray.intersects_any(o, d)
for X, Y in ((T, rays(T)), (To, ray)):
    N = np.cross(X[:, 1] - X[:, 0], X[:, 2] - X[:, 0]); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    for w in ([1 / 3] * 3, [.8, .1, .1], [.1, .8, .1], [.1, .1, .8]):
        o = np.einsum("j,ijk->ik", np.array(w), X)
        for d in D:
            i = np.flatnonzero(~seen); s = np.sign(N[i] @ d); seen[i] |= ~Y.intersects_any(o[i] + N[i] * (s * .002)[:, None], np.repeat(d[None], len(i), 0))
print("visible", seen.sum()); T, To, K, P, Q = T[seen], To[seen], K[seen], P[seen], Q[seen]

def finish(k): c, al, f = col.get(k, ((.5, .5, .5), False, "")); return "lens" if al else {"metal": "chrome", "rubber": "rubber"}.get(f, "rubber" if k == 256 else "brick")
lin = lambda c: np.where(np.array(c) <= .04045, np.array(c) / 12.92, ((np.array(c) + .055) / 1.055) ** 2.4)
F = np.array([finish(k) for k in K]); total = 0
bpy.ops.wm.read_factory_settings(use_empty=True)
for grp, mat in sorted(set(zip([GN[q] for q in Q], F))):
    s = (F == mat) & (Q == GN.index(grp)); t, k, p = To[s], K[s], P[s]; org = hinge.get(grp, np.zeros(3))
    # weld inside a part, never across two
    key = np.concatenate([np.round(t.reshape(-1, 3) * 2000), np.repeat(p, 3)[:, None], np.repeat(k, 3)[:, None]], 1).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); f = inv.reshape(-1, 3); v = t.reshape(-1, 3)[first]
    good = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2]); f = f[good]; k = k[good]
    me = bpy.data.meshes.new(mat); me.from_pydata(v.tolist(), [], f.tolist()); ob = bpy.data.objects.new(f"{grp}__{mat}", me); bpy.context.collection.objects.link(ob)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38)); m = bpy.data.materials.get(mat) or bpy.data.materials.new(mat); me.materials.append(m)
    # light reaching each corner, cast from just inside its triangle so neighbours don't bleed
    n = len(me.polygons); L = np.zeros(n * 3, int); me.loops.foreach_get("vertex_index", L); V = np.array([q.co for q in me.vertices]); tri = V[L].reshape(-1, 3, 3)
    nn = np.array([q.normal for q in me.polygons]); o = (tri * .9 + tri.mean(1, keepdims=True) * .1).reshape(-1, 3); nr = np.repeat(nn, 3, 0)
    # LDraw faces are not reliably wound: light the side that sees more sky
    H = sphere(96); acc = np.zeros((2, len(o)))
    for d in H:
        c = nr @ d
        for j, sg in enumerate((1, -1)):
            i = np.flatnonzero(c * sg > .05)
            if len(i): acc[j, i] += np.abs(c[i]) * ~blocked(o[i] + nr[i] * sg * .004, np.repeat(d[None], len(i), 0))
    ao = np.clip(acc.max(0) / (96 / 4), 0, 1); ao = .1 + .9 * ao ** .75
    base = np.repeat(np.array([lin(col.get(int(x), ((.5, .5, .5),))[0]) for x in k]), 3, 0)
    ca = me.color_attributes.new("Color", "BYTE_COLOR", "CORNER"); rgba = np.ones((n * 3, 4), np.float32); rgba[:, :3] = base * ao[:, None]; rgba[:, 3] = ao; ca.data.foreach_set("color", rgba.ravel()); me.color_attributes.active_color = ca
    # light was cast with everything open; now shut it and put the origin on the hinge
    if grp in OPEN: h = hinge["nose" if grp.startswith("lamp") else grp]; V = (V - h) @ turn(*OPEN[grp]) + h
    me.vertices.foreach_set("co", (V - org).ravel()); me.update(); ob.location = org
    total += n; print(grp, mat, n)
print("total", total)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=False, export_materials="EXPORT", export_vertex_color="ACTIVE", export_apply=True, export_texcoords=False); print(os.path.getsize(OUT))
