"""Original audio for the site, synthesised from scratch (no samples).
   python tools/audio/compose.py  ->  public/audio/*.m4a   (needs numpy, scipy, ffmpeg)"""
import numpy as np, subprocess, os
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; rng = np.random.default_rng(7); OUT = os.path.join(os.path.dirname(__file__), "../../public/audio")
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def note(m, dur, vel):
    """A soft felted piano: slightly stretched partials, each fading at its own rate, two detuned strings."""
    n = int(SR * dur); t = np.arange(n) / SR; f = hz(m); y = np.zeros(n)
    for k in range(1, 11):
        fk = f * k * np.sqrt(1 + 0.00038 * k * k)
        if fk > 9000: break
        amp = np.exp(-0.62 * (k - 1)) * (1 + 0.35 * (k == 2)); rate = (0.55 + 0.34 * k) * (f / 262) ** 0.42
        for d in (-0.00045, 0.0005): y += amp * np.sin(2 * np.pi * fk * (1 + d) * t + rng.random() * 6.28) * (0.72 * np.exp(-rate * 2.6 * t) + 0.28 * np.exp(-rate * 0.62 * t))
    a = int(SR * 0.012); y[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    h = sosfilt(butter(2, [180, 1300], "band", fs=SR, output="sos"), rng.standard_normal(n)) * np.exp(-t * 55) * 0.22
    r = int(SR * 0.35); y[-r:] *= np.linspace(1, 0, r); return (y + h) * vel * 0.16

def room(x, secs=3.4, mix=0.3):
    n = int(SR * secs); t = np.arange(n) / SR; o = []
    for c in range(2):
        ir = rng.standard_normal(n) * np.exp(-t * 6.9 / secs) * (1 - np.exp(-t * 120)); ir = sosfilt(butter(2, [160, 4200], "band", fs=SR, output="sos"), ir); ir /= np.sqrt((ir ** 2).sum())
        o.append(x[c] * (1 - mix) + fftconvolve(x[c], ir)[: x.shape[1]] * mix)
    return np.stack(o)

def render(events, length, name, pad=None):
    x = np.zeros((2, int(SR * (length + 5))))
    for at, m, d, v in events:
        at += rng.normal(0, 0.008); y = note(m, d, v * rng.uniform(0.9, 1.08)); i = max(0, int(at * SR)); y = y[: x.shape[1] - i]; p = np.clip((m - 60) / 60, -0.35, 0.35)
        x[0, i:i + len(y)] += y * np.sqrt(0.5 - p); x[1, i:i + len(y)] += y * np.sqrt(0.5 + p)
    if pad is not None: x[:, : pad.shape[1]] += pad[:, : x.shape[1]]
    save(room(x), name)

def save(x, name, peak=0.72):
    f = int(SR * 3); x[:, -f:] *= np.linspace(1, 0, f) ** 1.5; x = np.tanh(x / np.abs(x).max() * 1.05) * peak
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "aac", "-b:a", "112k", "-movflags", "+faststart", f"{OUT}/{name}.m4a"], stdin=subprocess.PIPE)
    p.communicate(x.T.astype("<f4").tobytes()); print(name, x.shape[1] / SR, "s")

def pad(chords, bar, total):
    n = int(SR * total); out = np.zeros((2, n)); t = np.arange(int(SR * bar * 1.5)) / SR; env = np.sin(np.pi * np.clip(t / (bar * 1.5), 0, 1)) ** 1.4
    for i, c in enumerate(chords):
        s = int(i * bar * SR)
        for m in c:
            for ch in range(2):
                y = sum(np.sin(2 * np.pi * hz(m) * k * (1 + (ch - .5) * .0012) * t + k) / k ** 2.2 for k in (1, 2, 3)) * env * 0.011; e = min(n, s + len(y)); out[ch, s:e] += y[: e - s]
    return out

def first_light():
    # D major, slow 6/8: rising broken chords, a melody that answers itself
    beat = 0.46; bar = beat * 6
    ch = [[38, 57, 62, 66], [35, 54, 62, 66], [43, 55, 59, 66], [45, 57, 61, 64], [38, 57, 62, 69], [42, 57, 61, 66], [43, 59, 62, 66], [45, 55, 61, 64]]
    mel = {8: [(0, 78), (3, 76), (5, 74)], 9: [(0, 73), (3, 74)], 10: [(0, 71), (2, 74), (4, 78)], 11: [(0, 76)], 12: [(0, 81), (3, 78)], 13: [(0, 76), (3, 73)], 14: [(0, 74), (2, 71), (4, 69)], 15: [(0, 73)],
           16: [(0, 78), (2, 81), (4, 83)], 17: [(0, 81), (3, 78)], 18: [(0, 79), (3, 74)], 19: [(0, 76), (4, 73)], 20: [(0, 78), (3, 74)], 21: [(0, 73), (3, 69)], 22: [(0, 71), (3, 74)], 23: [(0, 69)], 24: [(0, 74)], 25: [(0, 69)], 26: [(0, 66)], 27: [(0, 62)]}
    ev = []
    for b in range(28):
        c = ch[b % 8]; s = b * bar; soft = 0.62 if b < 4 or b > 23 else 0.8; ev.append((s, c[0], 5, soft))
        if b >= 26: [ev.append((s + i * 0.12, m, 5, 0.4)) for i, m in enumerate(c[1:])]; continue
        for i, q in enumerate([1, 2, 3, 2, 1, 2] if b % 2 else [1, 2, 3, 1, 3, 2]): ev.append((s + i * beat, c[q], 3, soft * (0.62 - 0.1 * (i % 3 != 0))))
        for o, m in mel.get(b, []): ev.append((s + o * beat, m, 4.2, 0.92))
    render(ev, 28 * bar, "first-light", pad([ch[b % 8][1:] for b in range(28)], bar, 28 * bar))

def low_tide():
    # A minor / F: sparse, wide, unhurried
    bar = 4.6; ch = [[33, 52, 60, 64, 71], [29, 53, 57, 64, 69], [36, 52, 55, 62, 67], [31, 50, 59, 62, 69], [33, 52, 57, 64, 72], [26, 53, 57, 60, 64], [29, 52, 57, 60, 67], [28, 50, 56, 59, 64]]
    top = [76, 74, 72, 74, 79, 77, 76, 71, 72, 69, 67, 71, 76, 74, 72, 68]; ev = []
    for b in range(20):
        c = ch[b % 8]; s = b * bar; ev += [(s, c[0], 6, 0.7), (s + 0.02, c[0] + 12, 6, 0.4)]
        for i, m in enumerate(c[1:]): ev.append((s + 0.5 + i * 0.34, m, 5.5, 0.5 - 0.04 * i))
        if b >= 2 and b < 18: ev.append((s + 2.3, top[(b - 2) % 16], 5, 0.72)); (b % 2) and ev.append((s + 3.35, top[(b - 2) % 16] - (2 if b % 4 == 1 else 5), 4, 0.5))
    render(ev, 20 * bar, "low-tide", pad([c[1:4] for c in (ch * 3)[:20]], bar, 20 * bar))

def shoreline():
    # filtered noise breathing at three unrelated tempos; the ends are crossfaded so it loops
    n = SR * 48; f = SR * 4; t = np.arange(n + f) / SR; out = []
    for c in range(2):
        w = rng.standard_normal(n + f); low = sosfilt(butter(2, 420, fs=SR, output="sos"), w) * 1.6; hi = sosfilt(butter(2, [900, 5200], "band", fs=SR, output="sos"), rng.standard_normal(n + f))
        sw = lambda p, o: (0.5 + 0.5 * np.sin(2 * np.pi * (t / p + o))) ** 3; a = 0.35 + 0.6 * sw(12, 0.0) + 0.4 * sw(8, 0.3 + 0.03 * c); y = low * a + hi * 0.34 * (sw(12, -0.06) + 0.5 * sw(8, 0.24)) + hi * 0.03
        x = np.linspace(0, 1, f); y[:f] = y[:f] * np.sqrt(x) + y[n:n + f] * np.sqrt(1 - x); out.append(y[:n])
    x = np.stack(out); x = np.tanh(x / np.abs(x).max() * 1.2) * 0.4
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "aac", "-b:a", "80k", "-movflags", "+faststart", f"{OUT}/shoreline.m4a"], stdin=subprocess.PIPE); p.communicate(x.T.astype("<f4").tobytes()); print("shoreline", n / SR)
if __name__ == "__main__": first_light(); low_tide(); shoreline()
