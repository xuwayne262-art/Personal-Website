"""The pool of shade under the car, from tools/models/car-raw.glb: python tools/models/car_shadow.py -> public/img/car-shadow.webp (56 x 44 cm, car at the centre, nose to +x)."""
import os, math
import numpy as np, trimesh
from PIL import Image
from scipy.ndimage import gaussian_filter
from trimesh.ray.ray_pyembree import RayMeshIntersector
H = os.path.dirname(os.path.abspath(__file__)); m = trimesh.load(os.path.join(H, "car-raw.glb")).to_geometry(); ray = RayMeshIntersector(m)
W, D, q = 56, 44, 6; w, h = W * q, D * q; x, z = np.meshgrid((np.arange(w) + .5) / q - W / 2, (np.arange(h) + .5) / q - D / 2); o = np.stack([x.ravel(), np.full(w * h, .01), z.ravel()], 1)
n = 420; i = np.arange(n) + .5; s = np.sqrt(i / n); a = math.pi * (1 + 5 ** .5) * i; d = np.stack([s * np.cos(a), np.sqrt(1 - s * s), s * np.sin(a)], 1)  # cosine-weighted sky
acc = np.zeros(len(o))
for v in d: acc += ~ray.intersects_any(o, np.repeat(v[None], len(o), 0))
l = gaussian_filter((acc / n).reshape(h, w), 1.2); e = np.clip(np.minimum(np.minimum(np.arange(w), np.arange(w)[::-1])[None] / (w * .16), np.minimum(np.arange(h), np.arange(h)[::-1])[:, None] / (h * .16)), 0, 1); e = e * e * (3 - 2 * e)
l = 1 - (1 - l ** 1.25) * e; g = np.clip(l, 0, 1) ** (1 / 2.2)
Image.fromarray((g * 255 + np.random.default_rng(1).random(g.shape) - .5).clip(0, 255).astype(np.uint8)).save(os.path.join(H, "../../public/img/car-shadow.webp"), quality=94); print(l.min(), l.mean())
