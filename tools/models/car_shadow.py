"""How the car shades the desk. It moves, so nothing is baked: the desk's shader (src/scene/materials.ts) works it out from a few boxes.
This fits those boxes to ray-cast shadows of tools/models/car-raw.glb and prints the numbers:  python tools/models/car_shadow.py
Everything is in the car's own centimetres, nose to +x."""
import os, math
import numpy as np, trimesh
from scipy.optimize import least_squares
from trimesh.ray.ray_pyembree import RayMeshIntersector
ray = RayMeshIntersector(trimesh.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "car-raw.glb")).to_geometry())
W, D, q = 72, 64, 2; w, h = W * q, D * q; X, Z = np.meshgrid((np.arange(w) + .5) / q - W / 2, (np.arange(h) + .5) / q - D / 2)
i = np.arange(256) + .5; ring = math.pi * (1 + 5 ** .5) * i
def seen(dirs, up): return 1 - sum(ray.intersects_any(np.stack([X.ravel(), np.full(w * h, .01 - up), Z.ravel()], 1), d) for d in dirs).reshape(h, w) / len(dirs)
def sky(up): r = np.sqrt(i / 256); return 1 - seen([np.repeat([[a, b, c]], w * h, 0) for a, b, c in zip(r * np.cos(ring), np.sqrt(1 - r * r), r * np.sin(ring))], up)
def lamp(x, y, z, r): r = np.sqrt(i[:64] / 64) * r; return 1 - seen([np.stack([x + a - X.ravel(), np.full(w * h, y), z + b - Z.ravel()], 1) for a, b in zip(r * np.cos(ring[:64]), r * np.sin(ring[:64]))], 0)

# the same sums as the shader
def rect(x, z, hx, hz, r=0): ex, ez = np.abs(x) - hx + r, np.abs(z) - hz + r; return np.hypot(np.maximum(ex, 0), np.maximum(ez, 0)) + np.minimum(np.maximum(ex, ez), 0) - r
def box(L, b):
    vx, vz = [np.where(np.abs(v) < 1e-3, 1e-3, v) for v in ((L[0] - X) / L[1], (L[2] - Z) / L[1])]; x, z = X - b[0], Z - b[1]
    t0, t1 = np.maximum(-x / vx - b[2] / abs(vx), -z / vz - b[3] / abs(vz)), np.minimum(-x / vx + b[2] / abs(vx), -z / vz + b[3] / abs(vz)); n = np.sign(z * vx - x * vz)
    miss = ((-n * np.sign(vz) * (b[2] - .29 * b[6]) - x) * vx + (n * np.sign(vx) * (b[3] - .29 * b[6]) - z) * vz) / (vx * vx + vz * vz); t = np.clip(np.where(t0 > t1, miss, .5 * (t0 + t1)), b[4], b[5]); s = np.maximum(L[3] / L[1] * t, .03)
    return rect(x + vx * t, z + vz * t, b[2], b[3], b[6]), s
def join(a, b): h = np.clip(.5 + .5 * (b[0] - a[0]) / 1.6, 0, 1); return b[0] + (a[0] - b[0]) * h - 1.6 * h * (1 - h), b[1] + (a[1] - b[1]) * h
def shade(L, B): q = [box(L, b) for b in B]; d, s = join(join(q[0], q[1]), join(q[2], q[3])); u = np.clip(d / s * .5 + .5, 0, 1); return 1 - u * u * (3 - 2 * u)
def under(p, up):
    d = rect(X, Z - p[8], p[0], p[1]); g = up + p[2]; t = np.where(d < 0, g, up + p[3]); a = 2 * p[1] + d; o = np.clip(.5 * np.maximum(0, a / np.hypot(a, g) - d / np.hypot(d, t)), 0, 1) / (1 + np.maximum(d, 0) * p[4])
    return 1 - (1 - o) * (1 - .9 * np.exp(-np.maximum(rect(np.abs(X + .28) - p[5], np.abs(Z - .06) - p[6], 1.31, .6), 0) / p[7]) * max(0, 1 - up / 3))

if __name__ == "__main__":
    # the studio's key light and the lamp, as the car sees them from three places on the desk
    P = [(-133, 257, 26, 48), (-60, 257, -170, 48), (118, 257, 90, 48), (32, 112, 58, 17), (24, 112, -20, 17), (-40, 112, 26, 17)]; T = [lamp(*p) for p in P]
    # middle x z, half size x z, from and to height, corner
    B = np.array([[0, 0, 13.6, 6.4, .9, 3.2, 2.5], [-1.8, 0, 12, 6.4, 2, 5, .6], [-5.3, 0, 5.4, 4.7, 4.2, 7.7, 1], [-12.4, 0, 1.4, 6.3, 6, 7.7, .4]], float); lo, hi = B - [2, .4, 2, 1, .8, .8, .4], B + [2, .4, 1.5, .8, .8, .8, .8]
    s = least_squares(lambda v: np.concatenate([(shade(p, v.reshape(B.shape)) - t).ravel()[::3] for p, t in zip(P, T)]), B.ravel(), bounds=(lo.ravel(), hi.ravel()), diff_step=2e-2, max_nfev=20, loss="soft_l1", f_scale=.15); B = s.x.reshape(B.shape)
    for n, b in zip(("CAR", "HULL", "ROOF", "WING"), B): print(n, np.round(b, 2).tolist())
    print("mean error", round(float(np.mean([np.abs(shade(p, B) - t).mean() for p, t in zip(P, T)])), 4))
    S = [(u, sky(u)) for u in (0, 6, 20)]; s = least_squares(lambda p: np.concatenate([(under(p, u) - t).ravel() for u, t in S]), [13, 5.9, .84, 7.8, .16, 7.57, 5.3, .95, .07], bounds=([12, 5, .6, 5, .05, 7.4, 5.2, .7, 0], [14, 6.5, 1.1, 9, .3, 7.7, 5.4, 1.1, .15]), diff_step=1e-2, max_nfev=30)
    print("sky: half length and width, floor, sides, fall-off, tyres x z, tyre reach, middle", np.round(s.x, 3).tolist(), "mean error", round(float(np.abs(under(s.x, 0) - S[0][1]).mean()), 4))
