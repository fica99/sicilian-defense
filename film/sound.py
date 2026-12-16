"""Cuts the music to the film and lays the sound effects on what happens in the picture.
Usage: python film/sound.py <folder with sounds> <out.wav>   (times follow film/film.js)
Music: film/assets/sicilian-defense-suno.m4a, made in Suno. Effects: OpenGameArt (CC0) and Pixabay. See film/CREDITS.md."""
import sys, pathlib, subprocess
import numpy as np, librosa, soundfile as sf, pyloudnorm as pyln
from scipy.signal import butter, sosfilt
from scipy.interpolate import CubicSpline
from scipy.ndimage import minimum_filter1d, uniform_filter1d

src, out = pathlib.Path(sys.argv[1]), sys.argv[2]
SR, DUR = 48000, 58.5
N = int(SR * DUR)
mix, fxbus = np.zeros((2, N)), np.zeros((2, N))
cache, rng = {}, np.random.default_rng(5)


def load(name, rate=1.0):
    key = (name, rate)
    if key not in cache:
        hits = [p for p in src.rglob('*') if p.name == name and not p.name.startswith('._')]
        if not hits: raise SystemExit('missing sound: ' + name)
        y, _ = librosa.load(hits[0], sr=int(SR / rate), mono=False)  # reading at another rate changes the pitch
        cache[key] = np.atleast_2d(y) if y.ndim > 1 else np.stack([y, y])
    return cache[key]


def filt(y, kind, f): return sosfilt(butter(2, f, kind, fs=SR, output='sos'), y)


def put(bus, y, at, db=0.0, pan=0.0, fin=0.0, fout=0.0):
    y = y.copy(); n = y.shape[1]
    if fin: k = min(n, int(fin * SR)); y[:, :k] *= np.sin(np.linspace(0, np.pi / 2, k)) ** 2
    if fout: k = min(n, int(fout * SR)); y[:, -k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
    i = int(round(at * SR)); a, b = max(0, i), min(N, i + n)
    if b <= a: return
    g = 10 ** (db / 20) * np.array([min(1, 1 - pan), min(1, 1 + pan)])[:, None]
    bus[:, a:b] += y[:, a - i:b - i] * g


def hit(name, t, db=0.0, pan=0.0, rate=1.0, lo=None, hi=None, cut=None, rev=False, fout=0.03, peak=None):
    """Lay a sound so that its loudest point lands one frame after the picture."""
    y = load(name, rate); y = y / (np.abs(y).max() + 1e-9)
    if rev: y = y[:, ::-1]
    if lo: y = filt(y, 'low', lo)
    if hi: y = filt(y, 'high', hi)
    p = int(np.argmax(np.abs(y).max(0))) if peak is None else int(peak * SR)
    if cut: y = y[:, :p + int(cut * SR)]
    put(fxbus, y, t + 1 / 60 - p / SR, db, pan, fout=fout)


# ---------------------------------------------------------------- music
# The track speeds up from 122 to 128 BPM, the film stands at 120. Every piece is stretched with its pitch kept, then each beat is pinned to the grid.
ASSETS = pathlib.Path(__file__).parent / 'assets'
BEATS = np.loadtxt(ASSETS / 'beats.txt')  # when each beat of the track sounds, in seconds
def music(f0, f1, b0, db=0.0, tail=0.0):
    """Film beats f0..f1 (a beat is 0.5 s) play the track from beat b0 on."""
    b1 = b0 + f1 - f0; pad = 0.25; ta, tb = max(0, BEATS[b0] - pad), BEATS[b1] + pad + tail; k = (BEATS[b1] - BEATS[b0]) / (f1 - f0) / 0.5
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(ASSETS / 'sicilian-defense-suno.m4a'), '-af', f'aresample={SR},atrim={ta}:{tb},asetpts=PTS-STARTPTS,rubberband=tempo={k}:transients=crisp:pitchq=quality', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    y = np.frombuffer(raw, np.float32).reshape(-1, 2).T.astype(float)
    grid = np.arange(b0 - 1, b1 + 2); src_t = (BEATS[np.clip(grid, 0, len(BEATS) - 1)] - ta) / k; film_t = (grid - b0) * 0.5
    t = np.arange(-int(0.012 * SR), int(((f1 - f0) * 0.5 + 0.012 + tail) * SR)) / SR
    at = np.where(t > film_t[-2], src_t[-2] + (t - film_t[-2]), np.interp(t, film_t, src_t)) * SR
    put(mix, np.stack([CubicSpline(np.arange(len(c)), c)(np.clip(at, 0, len(c) - 1)) for c in y]), f0 * 0.5 + t[0], db, fin=0.012, fout=0.012)
music(0, 22, 17)               # the mandolin alone; a breath; the first drop at 4 s
music(22, 24, 63)              # 11 s: the dive into the screen
music(24, 54, 65)              # the center, the trade; its own breath at 19.5 s, on the way around the board
music(54, 56, 119)             # 27 s: the sky turns over
music(56, 88, 121)             # the two plans, how to use it; the drums stop at 43.5 s
music(88, 92, 153)             # the quiz
music(92, 96, 197)             # the pick-up
music(96, 108, 201, 0.5)       # 48 s: the right answer, the last drop, all the worlds
music(108, 112, 219, 1.0, tail=1.8) # the poster; the last note is at 56 s

# ---------------------------------------------------------------- the sounds of this world: glazed tiles, heavy pieces, a hand
CHIPS = ['chip-lay-1.ogg', 'chip-lay-2.ogg', 'chip-lay-3.ogg', 'chips-collide-1.ogg', 'chips-collide-2.ogg', 'chips-stack-1.ogg', 'chips-stack-3.ogg', 'chips-stack-5.ogg']
def tiles(t, dur, n, db=-13, p0=0.0, p1=0.0, rate=0.8):
    """A wave of tiles that turn over: a run of clicks that thins out."""
    for i in range(n):
        u = i / max(1, n - 1); hit(CHIPS[rng.integers(len(CHIPS))], t + 0.1 + dur * u ** 1.15 + rng.uniform(-0.012, 0.012), db + 8 - 4 * u + rng.uniform(-3, 1), float(np.clip(p0 + (p1 - p0) * u + rng.uniform(-0.25, 0.25), -0.8, 0.8)), rate * rng.uniform(0.82, 1.2), hi=250, cut=0.16, fout=0.08)
def land(t, db=-8, pan=0.0, rate=0.8, deep=None):
    """A piece comes down on the board."""
    hit('wooden_01.ogg', t, db, pan, rate, cut=0.3, fout=0.2); hit('chip-lay-2.ogg', t, db - 5, pan, 0.6, cut=0.2, fout=0.1)
    if deep is not None: hit('impact-bass-1.mp3', t, deep, cut=0.9, fout=0.7)
def fly(t, db=-14, rate=1.1, pan=0.0): hit('whoosh-cinematic.mp3', t, db, pan, rate, cut=0.4, fout=0.3)
def swish(t, db=-17, rate=1.0, pan=0.0): hit('whoosh-short.mp3', t, db, pan, rate, fout=0.1)
def sign(t): hit('chip-lay-3.ogg', t + 0.08, -8, rate=0.5, cut=0.2, fout=0.1)
def tap(t, db=-6): hit('click.mp3', t, db + 5)

# 1. the hit
land(0.5, -7, 0.1); tiles(2.0, 0.35, 9, -15, -0.4, 0.3); swish(2.75, -18, 0.8)
land(4.0, -4, -0.1, 0.65, deep=-5); hit('slam_01.ogg', 4.0, -9, rate=0.8, cut=0.5, fout=0.4); hit('bfh1_glass_hit_01.ogg', 4.02, -18, rate=0.6)
tiles(4.05, 1.1, 34, -11, 0.0, 0.5); fly(4.5, -13, 0.9)
# 2. the poster becomes the screen
tiles(7.75, 0.85, 26, -12, 0.0, 0.0); sign(8.35); tap(10.5); fly(11.65, -9, 1.0)
# 3. the center, the trade
land(12.45, -8, -0.2)
for i, t in enumerate([12.5, 12.6, 12.75, 12.85]): hit(CHIPS[i], t + 0.2, -13, -0.1 + i * 0.1, 0.7)
sign(13.1); swish(14.1, -17, 1.2); tiles(14.0, 0.1, 2, -14)
tiles(15.9, 0.4, 13, -14, -0.4, 0.4); land(16.0, -11, 0.3); sign(16.3); land(16.5, -10, -0.1); land(17.0, -9, 0.0)
land(17.5, -6, 0.0, 0.75, deep=-13); swish(17.6, -15, 0.9, 0.4); land(18.3, -6, 0.0, 0.7, deep=-14); swish(18.4, -15, 0.8, -0.4)
fly(19.35, -9, 0.95)
land(20.0, -9, -0.1); sign(20.1); land(20.5, -9, 0.0); land(21.0, -5, 0.25, 0.7, deep=-10); swish(20.85, -17, 1.0, 0.4)
for i in range(6): hit(CHIPS[i], 21.26 + i * 0.083, -6, 0.2, 0.7 + i * 0.07)
# 4. time
fly(23.0, -13, 1.3); swish(23.6, -18, 0.7, 0.2); sign(23.5); land(25.0, -4, 0.1, 0.65, deep=-7); tiles(25.0, 0.3, 8, -15); swish(25.4, -16, 1.2)
# 5. two plans
tiles(26.85, 0.8, 26, -12, 0.0, 0.0); land(27.5, -10, -0.2); tiles(28.0, 0.35, 9, -16, -0.4, 0.3); sign(28.3); land(28.5, -7, -0.4); tiles(29.25, 0.1, 2, -13, -0.3, -0.3)
land(30.5, -5, 0.3, 0.7, deep=-8); tiles(30.5, 0.85, 28, -11, 0.4, -0.4); sign(30.9); land(31.5, -7, 0.4); swish(31.85, -15, 0.9)
# 6. how to use it
fly(32.85, -11, 1.0); tiles(32.6, 0.85, 26, -12); tap(34.02, -8); swish(34.7, -18, 0.55, 0.2); tap(36.0, -10)
for t in (35.95, 37.95, 40.95): tiles(t, 0.3, 10, -14, -0.5, 0.5)
for i in range(9): hit('click-soft.mp3', 36.45 + i * 0.13, -10, rate=1.0 + i * 0.04)
tap(38.75); hit('pop.mp3', 38.85, -16); tap(41.4); hit('pop.mp3', 41.5, -16, rate=0.8)
# 7. the quiz
tiles(42.85, 0.6, 20, -14); tap(43.55); swish(44.1, -17, 0.8); tap(45.0, -8); hit('error.mp3', 45.08, -16); tap(46.5, -7); hit('chime.mp3', 46.58, -13)
y = load('riser.mp3'); y = y / np.abs(y).max(); p = int(np.argmax(np.abs(y).max(0))); put(fxbus, y[:, max(0, p - int(1.8 * SR)):p], 47.95 - min(p / SR, 1.8), -15, fin=1.2, fout=0.04)
# 8. the first wave again, and everybody comes back
hit('impact-bass-2.mp3', 48.0, -7, peak=0.02, cut=0.9, fout=0.8); hit('slam_01.ogg', 48.0, -11, rate=0.8, cut=0.5, fout=0.4); tiles(48.0, 1.0, 34, -11, -0.4, 0.5); fly(48.5, -13, 0.9)
for i in range(32):  # film.js, LANDS
    hit(['wooden_01.ogg', 'wooden_02.ogg', 'chip-lay-1.ogg', 'wooden_03.ogg'][i % 4], 49.0 + i * 0.039 + 0.01, -16 + (i % 3), 0.5 * (-1) ** i * i / 32, 0.75 + (i * 7 % 10) * 0.04, cut=0.2, fout=0.12)
tiles(51, 0.5, 18, -12, -0.6, 0.6); tiles(52, 0.5, 18, -12, 0.6, -0.6); tiles(53, 0.5, 18, -12, 0.0, 0.0)
tiles(54.0, 1.0, 30, -12, 0.0, 0.2); fly(54.5, -13, 0.9)
for t in (55.5, 55.75, 56.0): tiles(t - 0.38, 0.22, 8, -12, -0.6, 0.6); hit('slam_01.ogg', t, -15, rate=1.0, cut=0.3, fout=0.2)
hit('impact-bass-2.mp3', 56.0, -9, peak=0.02, cut=0.8, fout=0.75); hit('sparkle.mp3', 56.3, -20)
for t in (51, 52, 53): hit('impact-bass-1.mp3', t, -13, cut=0.5, fout=0.4)

# ---------------------------------------------------------------- balance
k = int(1.0 * SR); end = np.cos(np.linspace(0, np.pi / 2, k)) ** 1.5; mix[:, -k:] *= end; fxbus[:, -k:] *= end
duck = np.ones(N)
for t, d in [(4.0, 0.6), (25.0, 0.75), (30.5, 0.75), (48.0, 0.7)]:
    i = int(t * SR); n = int(0.4 * SR); duck[i:i + n] = np.linspace(d, 1, n)
music_l = pyln.Meter(SR).integrated_loudness(mix.T); mix *= 10 ** ((-15.5 - music_l) / 20)
fx = fxbus * 0.62; y = filt(mix * duck + fx, 'high', 28)
m = pyln.Meter(SR)
for _ in range(4):  # bring it to -14 LUFS under a look-ahead limiter
    y *= 10 ** ((-14 - m.integrated_loudness(y.T)) / 20)
    w = int(0.004 * SR); need = np.minimum(1, 10 ** (-1.6 / 20) / np.maximum(np.abs(y).max(0), 1e-9))
    y *= uniform_filter1d(minimum_filter1d(need, 2 * w + 1), 2 * w + 1)
sf.write(out, y.T.astype(np.float32), SR, subtype='PCM_24')
print('loudness', round(m.integrated_loudness(y.T), 2), 'peak dB', round(20 * np.log10(np.abs(y).max()), 2), 'fx peak', round(float(np.abs(fxbus).max()), 2))
db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
for t in range(int(DUR)): print(f'{t:2d} music {db(mix[:, t*SR:(t+1)*SR]):6.1f} fx {db(fx[:, t*SR:(t+1)*SR]):6.1f}', end='\n' if t % 4 == 3 else '  |  ')
