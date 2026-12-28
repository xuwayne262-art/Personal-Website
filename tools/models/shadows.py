"""16-bit Cycles render -> small WebP light map. 1.0 = open desk; edges fade to exactly 1.0."""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, percentile_filter
w = sys.argv[1]
a = np.asarray(Image.open(f"/tmp/shadow-{w}.png")).astype(np.float32); a = a / a.max()
h, k = a.shape
# divide out most of the lamp's own fall-off, so the desk stays white and only the objects darken it
small = np.asarray(Image.fromarray(a).resize((k // 24, h // 24), Image.BOX)); env = gaussian_filter(percentile_filter(small, 92, size=15, mode="nearest"), 5, mode="nearest")
env = np.asarray(Image.fromarray(env.astype(np.float32)).resize((k, h), Image.BICUBIC)); open_desk = float(np.percentile(a, 90)); a = np.clip(a / (env ** .9 * open_desk ** .1), 0, 1)
soft = gaussian_filter(a, 5); m = np.clip((soft - .72) / .2, 0, 1); a = a * (1 - m) + soft * m  # denoiser blotches only show in open light
y, x = np.mgrid[0:h, 0:k]; e = np.minimum(np.minimum(x, k - 1 - x) / (k * .12), np.minimum(y, h - 1 - y) / (h * .12))
f = np.clip(e, 0, 1); f = f * f * (3 - 2 * f); a = 1 - (1 - a) * f
a = np.clip(a ** (1 / 2.2), 0, 1)  # perceptual encoding, decoded in the shader
Image.fromarray((a * 255 + np.random.default_rng(1).random(a.shape) - .5).clip(0, 255).astype(np.uint8)).save(f"public/img/shadow-{w}.webp", quality=96)
print(w, a.shape, a.min(), open_desk)
