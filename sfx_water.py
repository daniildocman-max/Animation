# Sound for «Гайд на воду»: procedural SFX + soft music + voice-over mix. Usage: python3 sfx_water.py audio/water_voice.mp3 frames/water_mix.wav
import numpy as np, wave, sys
SR = 48000; DUR = 48.7
N = int(SR * DUR); L = np.zeros(N); R = np.zeros(N)
rs = np.random.RandomState(7)
def tt(d): return np.arange(int(SR * d)) / SR
def env(n, a=0.005, r=0.1):
    e = np.ones(n); na = min(n, max(1, int(a * SR))); nr = min(n, max(1, int(r * SR)))
    e[:na] = np.linspace(0, 1, na); e[-nr:] *= np.linspace(1, 0, nr) ** 2; return e
def add(t0, sig, vol=1.0, pan=0.0):
    i = int(t0 * SR); sig = sig[:max(0, N - i)]
    if i < 0 or len(sig) == 0: return
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
    L[i:i + len(sig)] += sig * vol * l * 1.41; R[i:i + len(sig)] += sig * vol * r * 1.41
def hash_(n): x = np.sin(n * 127.1 + 311.7) * 43758.5453; return x - np.floor(x)
def noise(d): return rs.randn(int(SR * d))
from scipy.signal import lfilter
def lp(x, a):
    return lfilter([a], [1, -(1 - a)], x)
def lp_slow(x, a):  # one-pole lowpass, a in (0,1): smaller = darker
    y = np.empty_like(x); acc = 0.0
    for i in range(len(x)): acc += a * (x[i] - acc); y[i] = acc
    return y
def lpf(x, fc):
    a = 1 - np.exp(-2 * np.pi * fc / SR); return lp(x, a)
def hp(x, fc): return x - lpf(x, fc)
def bp(x, lo, hi): return lpf(hp(x, lo), hi)
def sweep(f0, f1, d, kind='sin'):
    t = tt(d); f = np.geomspace(f0, f1, len(t)); ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) if kind == 'sin' else 2 * ((ph / (2 * np.pi)) % 1) - 1
def tone(f, d, dec=6, harm=(1,)):
    t = tt(d); s = sum(np.sin(2 * np.pi * f * h * t) / (i + 1) for i, h in enumerate(harm)); return s * np.exp(-t * dec)

def M(*xs):
    n = max(len(x) for x in xs); o = np.zeros(n)
    for x in xs: o[:len(x)] += x
    return o
# --- library ---
def thud(d=0.35, f=70): t = tt(d); return (np.sin(2 * np.pi * f * t * (1 - t)) * np.exp(-t * 14) + lpf(noise(d), 600) * np.exp(-t * 25) * 0.8)
def clank(f=900): t = tt(0.6); return sum(np.sin(2 * np.pi * f * m * t) * np.exp(-t * (6 + m * 3)) for m in (1, 2.76, 5.4, 8.9)) * 0.4 + hp(noise(0.6), 3000) * np.exp(-t * 60) * 0.5
def dirt(d=0.25): t = tt(d); return bp(noise(d), 200, 2500) * np.exp(-t * 12)
def whoosh(d=0.5, lo=300, hi=2500): t = tt(d); e = np.sin(np.pi * t / d) ** 2; return bp(noise(d), lo, hi) * e
def creak(d=0.5, f=180): t = tt(d); f0 = f * (1 + 0.3 * np.sin(2 * np.pi * 3 * t)); ph = 2 * np.pi * np.cumsum(f0) / SR; x = np.sign(np.sin(ph)) * (np.sin(ph * 0.5) > 0); return lpf(x, 1800) * env(len(t), 0.03, 0.1) * 0.5
def sparkle(d=0.8):
    out = np.zeros(int(SR * d))
    for k in range(10):
        f = 1800 + rs.rand() * 3000; s = tone(f, 0.25, 18, (1, 2.01)); i = int(k / 10 * d * 0.8 * SR); out[i:i + len(s)] += s[:len(out) - i] * 0.3
    return out
def boom(d=3.0):
    t = tt(d); n = noise(d)
    low = lpf(n, 120) * 9 * np.exp(-t * 1.6); mid = lpf(n, 900) * 1.2 * np.exp(-t * 3.5); hi = hp(n, 2000) * 0.6 * np.exp(-t * 9)
    sub = np.sin(2 * np.pi * 45 * t * (1 - t * 0.15)) * np.exp(-t * 2.2) * 1.2
    x = low + mid + hi + sub; x[:200] *= np.linspace(0, 1, 200); return np.tanh(x * 1.4) * 0.9
def engine(d, rpm):  # rpm array per sample
    t = tt(d); f = 30 + rpm[:len(t)] * 40; ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.3 * np.sign(np.sin(ph * 0.5)); return lpf(x, 700) * 0.35
def step(soft=False): t = tt(0.12); return (lpf(noise(0.12), 900 if soft else 1600) * np.exp(-t * 45)) * (0.4 if soft else 0.7)
def squeak(): return sweep(900, 1500, 0.18) * env(int(0.18 * SR), 0.01, 0.06) * 0.25
def ding(f=1318): return tone(f, 1.6, 2.5, (1, 2.0, 3.0, 4.2)) * 0.35
def pop(): t = tt(0.08); return hp(noise(0.08), 800) * np.exp(-t * 70) * 0.8
def crackle(d):
    x = np.zeros(int(SR * d)); n = int(d * 40)
    for k in range(n): i = rs.randint(0, len(x) - 400); x[i:i + 400] += hp(noise(400 / SR), 1500) * np.exp(-tt(400 / SR) * 200) * rs.rand()
    return x * 0.5 + lpf(noise(d), 300) * 0.15
def siren(d): t = tt(d); f = 700 + 250 * np.sign(np.sin(2 * np.pi * 1.3 * t)); ph = 2 * np.pi * np.cumsum(f) / SR; return (np.sin(ph) + 0.3 * np.sin(3 * ph)) * 0.18
def gulp(): t = tt(0.25); return np.sin(2 * np.pi * np.cumsum(np.linspace(300, 120, len(t))) / SR) * np.exp(-((t - 0.08) / 0.05) ** 2) * 0.5
def choir(d, chord=(261.6, 329.6, 392.0, 523.2)):
    t = tt(d); x = np.zeros(len(t))
    for f in chord:
        for dt in (-0.6, 0, 0.6): x += np.sin(2 * np.pi * (f + dt) * t + rs.rand() * 6) * (1 + 0.3 * np.sin(2 * np.pi * 5 * t))
    x = lpf(x, 2500); return x / len(chord) / 3 * env(len(t), 0.6, 1.0) * 0.45
def harp(notes, gap=0.06):
    out = np.zeros(int(SR * (len(notes) * gap + 1.5)))
    for k, f in enumerate(notes): s = tone(f, 1.4, 3, (1, 2, 3)); i = int(k * gap * SR); out[i:i + len(s)] += s * 0.25
    return out
def birds(d):
    x = np.zeros(int(SR * d)); k = 0
    while True:
        t0 = rs.rand() * (d - 0.5); k += 1
        if k > int(d * 1.5): break
        for j in range(rs.randint(2, 5)):
            s = sweep(2500 + rs.rand() * 1500, 3500 + rs.rand() * 2000, 0.07) * env(int(0.07 * SR), 0.01, 0.03)
            i = int((t0 + j * 0.1) * SR); x[i:i + len(s)] += s * 0.08
    return x


def trombone(notes):
    out = np.zeros(int(SR * (sum(d for _, d in notes) + 0.5))); i0 = 0
    for k, (f, d) in enumerate(notes):
        t = tt(d); vib = 1 + (0.012 * np.sin(2 * np.pi * 5.5 * t) * (t / d) if k == len(notes) - 1 else 0)
        ff = f * vib * (1 - 0.03 * (t / d) * (k == len(notes) - 1)); ph = 2 * np.pi * np.cumsum(ff) / SR
        x = sum(np.sin(ph * h) / h ** 0.9 for h in range(1, 9)); x = lpf(x, 1400) * env(len(t), 0.04, 0.12)
        out[i0:i0 + len(x)] += x * 0.28; i0 += len(x)
    return out
def steps(t0, t1, n, vol=0.6, pan=0.0, soft=False):
    D = t1 - t0
    for k in range(n + 1): add(t0 + (k + 0.6) * D / (n + 1), step(soft), vol, pan)
def scrape(d): t = tt(d); x = bp(noise(d), 1500, 6000) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 3 * t))); return x * env(len(t), 0.05, 0.1) * 0.4
def slurp(): t = tt(0.4); return bp(noise(0.4), 400, 2500) * np.sin(np.pi * t / 0.4) ** 2 * (0.5 + 0.5 * np.sin(2 * np.pi * 18 * t)) * 0.4

def breath(d, up=True): t = tt(d); x = bp(noise(d), 500, 2600); e = np.sin(np.pi * t / d) ** 1.5; return x * e * 0.22
# ---------------- helpers ----------------
def pluck(f, d=0.6, v=0.2):
    t = tt(d); x = sum(np.sin(2 * np.pi * f * h * t) * np.exp(-t * (5 + h * 2.5)) / h for h in (1, 2, 3, 4)); return x * env(len(t), 0.003, 0.08) * v
def click(f=2500): t = tt(0.05); return (hp(noise(0.05), 2000) * np.exp(-t * 160) + np.sin(2 * np.pi * f * t) * np.exp(-t * 120) * 0.6) * 0.8
def metal_snap(): return M(click(3200), clank(1800) * 0.3)
def hiss(d): t = tt(d); return bp(noise(d), 2500, 9000) * env(len(t), 0.02, 0.1) * 0.35
def fuse(d): t = tt(d); x = bp(noise(d), 1500, 7000) * (0.6 + 0.4 * (rs.rand(len(t)) > 0.7)); return x * env(len(t), 0.03, 0.08) * 0.35
def thump(): return M(thud(0.5, 55) * 1.2, lpf(noise(0.3), 400) * np.exp(-tt(0.3) * 12))
def heartbeat(t0, n, gap=0.55):
    for k in range(n): add(t0 + k * gap, thud(0.18, 50) * 0.9, 0.6); add(t0 + k * gap + 0.16, thud(0.15, 45) * 0.6, 0.5)
def projector(d): t = tt(d); x = (np.sin(2 * np.pi * 24 * t) > 0.6) * 1.0; return bp(noise(d), 800, 4000) * x * 0.12 + lpf(noise(d), 300) * 0.03
def record_scratch(): t = tt(0.4); f = 900 * np.exp(-t * 6); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.005, 0.1) * 0.3 + bp(noise(0.4), 800, 5000) * 0.2


def gavel(): return M(thud(0.25, 180) * 0.9, bp(noise(0.06), 600, 4000) * np.exp(-tt(0.06) * 60) * 0.9, tone(320, 0.3, 14, (1, 2.3)) * 0.3)
def bars_clank(): return M(clank(420) * 0.8, clank(610) * 0.5, thud(0.3, 90) * 0.6)
def chip(): t = tt(0.09); return (hp(noise(0.09), 1500) * np.exp(-t * 70) + np.sin(2 * np.pi * 2300 * t) * np.exp(-t * 90) * 0.4) * 0.6
def tick(): return tone(2600, 0.03, 120) * 0.35
def cash(): t = tt(0.5); return M(tone(2093, 0.5, 6, (1, 2)) * 0.25, tone(2637, 0.5, 6) * 0.2, bp(noise(0.12), 2000, 8000) * np.exp(-tt(0.12) * 30) * 0.4)
def paper(d=0.3): t = tt(d); return bp(noise(d), 1500, 7000) * (0.5 + 0.5 * (rs.rand(len(t)) > 0.6)) * env(len(t), 0.02, 0.1) * 0.3
def thunder(d=3.0): t = tt(d); x = lpf(noise(d), 160) * 6 * np.exp(-t * 1.0) + lpf(noise(d), 700) * 1.2 * np.exp(-t * 3) + hp(noise(d), 2000) * 0.4 * np.exp(-t * 12); x[:300] *= np.linspace(0, 1, 300); return np.tanh(x) * 0.9
def rainloop(d): t = tt(d); return (hp(noise(d), 2500) * 0.16 + bp(noise(d), 400, 2000) * 0.08) * env(len(t), 0.5, 0.6)
def siren2(d): t = tt(d); f = 650 + 300 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.9 * t)); ph = 2 * np.pi * np.cumsum(f) / SR; return (np.sin(ph) + 0.25 * np.sin(2 * ph)) * 0.16 * env(len(t), 0.1, 0.3)
def waves(d): t = tt(d); return lpf(noise(d), 700) * (0.35 + 0.65 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.18 * t)) ** 2) * 0.22 * env(len(t), 0.6, 0.4)
def gull(): t = tt(0.35); f = 1500 + 500 * np.sin(np.pi * t / 0.35); return np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.5 + 0.5 * np.sin(2 * np.pi * 30 * t)) * env(len(t), 0.02, 0.1) * 0.08
def ice(): return M(tone(3200, 0.25, 25) * 0.2, tone(4100, 0.2, 30) * 0.15)
def whistle(f): t = tt(0.2); return np.sin(2 * np.pi * f * t + 0.5 * np.sin(2 * np.pi * 6 * t)) * np.sin(np.pi * t / 0.2) ** 0.7 * 0.3


# ---------------- extra library ----------------
def laugh(n=5, f0=230, d=0.11, gap=0.16):
    out = np.zeros(int(SR * (n * gap + 0.3)))
    for k in range(n):
        t = tt(d); f = f0 * (1 - 0.06 * k) * (1 - 0.15 * t / d); ph = 2 * np.pi * np.cumsum(f) / SR
        x = 2 * ((ph / (2 * np.pi)) % 1) - 1; x = bp(x + 0.3 * hp(noise(d), 2000), 500, 2600) * np.sin(np.pi * t / d) ** 0.7
        i = int(k * gap * SR); out[i:i + len(x)] += x * 0.5
    return out
def engine_loop(d, base=34, rough=0.4):
    t = tt(d); f = base * (1 + 0.04 * np.sin(2 * np.pi * 0.7 * t)); ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + 0.6 * np.sin(2 * ph) + 0.4 * np.sign(np.sin(ph * 0.5)) * rough; x = lpf(x, 500) + lpf(noise(d), 200) * 0.3; return x * 0.3 * env(len(t), 0.3, 0.4)
def hydraulic(d, f0=420, f1=520): t = tt(d); return sweep(f0, f1, d) * 0.06 * env(len(t), 0.1, 0.2) + bp(noise(d), 800, 3000) * 0.05 * env(len(t), 0.1, 0.2)
def grinder_snd(d): t = tt(d); f = 3200 + 400 * np.sin(2 * np.pi * 3 * t); ph = 2 * np.pi * np.cumsum(f) / SR; return (np.sin(ph) * 0.25 + bp(noise(d), 2500, 9000) * 0.6) * env(len(t), 0.05, 0.1) * 0.45
def weld(d): x = crackle(d) * 1.2 + hp(noise(d), 4000) * 0.15; return x * env(len(x), 0.03, 0.1)
def knock(): return M(thud(0.22, 140) * 0.9, clank(700) * 0.35)
def wind(d):
    t = tt(d); g = 0.55 + 0.45 * np.sin(2 * np.pi * 0.23 * t) * np.sin(2 * np.pi * 0.11 * t + 1)
    return (bp(noise(d), 200, 1200) * 0.5 + bp(noise(d), 1200, 3000) * 0.12 * g) * g * env(len(t), 0.6, 0.6) * 0.9
def zap(): t = tt(0.25); return M(hp(noise(0.25), 3000) * np.exp(-t * 14) * 0.4, sweep(200, 2000, 0.25) * np.exp(-t * 8) * 0.15)
def bleep(f): return tone(f, 0.09, 30, (1, 3)) * 0.3
def swish(d): t = tt(d); return bp(noise(d), 300, 1500) * (0.5 + 0.5 * np.sin(np.pi * t / d)) * 0.3
def rumble(d): t = tt(d); return lpf(noise(d), 90) * 3 * env(len(t), 0.3, 0.5)

def fire_loop(d): return crackle(d) * 0.7 + lpf(noise(d), 250) * 0.12 * env(int(d * SR), 0.3, 0.4)
def shovel(): return M(dirt(0.22) * 0.9, clank(1400) * 0.12)
def splat(): t = tt(0.5); return M(lpf(noise(0.5), 700) * np.exp(-t * 9) * 1.2, thud(0.4, 60) * 1.0)
def shout(d, f0=420):
    t = tt(d); f = f0 * (1 + 0.15 * np.sin(2 * np.pi * 5 * t)); ph = 2 * np.pi * np.cumsum(f) / SR; x = 2 * ((ph / (2 * np.pi)) % 1) - 1
    return bp(x, 400, 2400) * env(len(t), 0.03, 0.2) * 0.35
def echo(x, n=4, gap=0.22, dec=0.5):
    out = np.zeros(len(x) + int(SR * gap * n))
    for k in range(n): i = int(k * gap * SR); out[i:i + len(x)] += x * dec ** k
    return out
def chatter(d): t = tt(d); x = (np.sin(2 * np.pi * 28 * t) > 0.3) * 1.0; return bp(noise(d), 1500, 5000) * x * 0.3

# ---------------- raft extras ----------------
def splash(sz=1.0):
    d = 0.9; t = tt(d); x = M(bp(noise(d), 300, 6000) * np.exp(-t * 5) * 0.9 + lpf(noise(d), 400) * np.exp(-t * 7) * 0.8, thud(0.4, 60) * 0.6 * sz)
    for k in range(int(8 * sz)):
        i = int(rs.rand() * 0.5 * SR); s = tone(900 + rs.rand() * 1400, 0.08, 40) * 0.2; x[i:i + len(s)] += s[:len(x) - i]
    return x * sz
def plop(): t = tt(0.25); return np.sin(2 * np.pi * np.cumsum(np.linspace(220, 700, len(t))) / SR) * np.exp(-t * 18) * 0.5 + bp(noise(0.25), 500, 3000) * np.exp(-t * 20) * 0.3
def bubbles(d):
    x = np.zeros(int(SR * d))
    for k in range(int(d * 14)):
        i = rs.randint(0, max(1, len(x) - 3000)); f0 = 500 + rs.rand() * 900; s = np.sin(2 * np.pi * np.cumsum(np.linspace(f0, f0 * 1.8, 2400)) / SR) * np.exp(-tt(0.05) * 60) * 0.25; x[i:i + len(s)] += s
    return x
def wood(f=180): return M(thud(0.3, f) * 0.9, tone(f * 2.3, 0.25, 14, (1, 2.7)) * 0.25)
def rope_creak(d=0.4): return creak(d, 260)
def snap(): return M(click(1800) * 1.2, whoosh(0.25, 800, 5000) * 0.8, tone(400, 0.2, 20) * 0.3)
def tighten(): t = tt(0.3); return M(sweep(300, 900, 0.3) * env(len(t), 0.02, 0.1) * 0.15, bp(noise(0.3), 1500, 5000) * env(len(t), 0.01, 0.1) * 0.3)
def flap(d): t = tt(d); return bp(noise(d), 200, 1800) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 6 * t))) * env(len(t), 0.05, 0.2) * 0.5
def sea(d):
    t = tt(d); g = 0.5 + 0.5 * np.sin(2 * np.pi * 0.16 * t) ** 2
    return (lpf(noise(d), 500) * 0.8 + bp(noise(d), 1500, 5000) * 0.12 * g) * (0.5 + 0.5 * g) * env(len(t), 0.4, 0.6) * 0.35
def bigwave(): d = 1.6; t = tt(d); return bp(noise(d), 150, 3000) * np.sin(np.pi * t / d) ** 2 * 0.8 + lpf(noise(d), 200) * np.exp(-((t - 1.0) / 0.2) ** 2) * 1.5
def sizzle(d): t = tt(d); return bp(noise(d), 3000, 9000) * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * t)) * env(len(t), 0.1, 0.2) * 0.25

# ---------------- help extras ----------------
def prop_plane(d, f0=95, dopp=None, vol=None):
    # propeller drone: buzzy harmonic tone + blade chop; dopp(t) -> pitch factor, vol(t) -> gain
    t = tt(d); k = dopp(t) if dopp else np.ones(len(t)); g = vol(t) if vol else np.ones(len(t))
    ph = 2 * np.pi * np.cumsum(f0 * k) / SR
    x = sum(np.sin(ph * h) / h ** 0.8 for h in range(1, 7)) + 0.4 * np.sign(np.sin(ph * 0.5))
    chop = 0.65 + 0.35 * np.sin(ph * 0.25) ** 2
    x = lpf(x * chop, 1800) + bp(noise(d), 300, 2000) * 0.25
    return x * g * env(len(t), 0.05, 0.1) * 0.4
def flyby(d, tc, f0=95, width=0.6, vmax=1.0):
    return prop_plane(d, f0, lambda t: 1 + 0.12 * np.tanh(-(t - tc) / 0.5), lambda t: vmax / (1 + ((t - tc) / width) ** 2))
def scratch_sand(d): t = tt(d); x = bp(noise(d), 1200, 6000) * (0.55 + 0.45 * np.abs(np.sin(2 * np.pi * 7 * t))); return x * env(len(t), 0.02, 0.08) * 0.35
def rustle(d=0.3): t = tt(d); return bp(noise(d), 1500, 8000) * (0.4 + 0.6 * (rs.rand(len(t)) > 0.75)) * env(len(t), 0.02, 0.1) * 0.35
def pebble(): return M(tone(1900 + rs.rand() * 900, 0.06, 70) * 0.35, hp(noise(0.03), 2500) * np.exp(-tt(0.03) * 120) * 0.5, thud(0.1, 220) * 0.4)
def ff_whirr(d): t = tt(d); f = 600 + 200 * np.sin(2 * np.pi * 9 * t); ph = 2 * np.pi * np.cumsum(f) / SR; return (np.sin(ph) * 0.15 + bp(noise(d), 1000, 5000) * 0.3) * env(len(t), 0.05, 0.1) * 0.5
def tear(): t = tt(0.4); return M(bp(noise(0.4), 800, 7000) * np.exp(-t * 6) * (0.6 + 0.4 * (rs.rand(len(t)) > 0.5)) * 0.8, record_scratch() * 0.8)
def swash(d=1.6): t = tt(d); return (bp(noise(d), 300, 5000) * np.sin(np.pi * t / d) ** 1.5 * 0.7 + hp(noise(d), 3000) * np.exp(-((t - d * 0.6) / 0.3) ** 2) * 0.4)
def fanfare():
    out = np.zeros(int(SR * 2.2)); seq = [(523.25, 0.0, 0.18), (659.25, 0.18, 0.18), (783.99, 0.36, 0.18), (1046.5, 0.54, 1.2)]
    for f, t0, d in seq:
        t = tt(d); ph = 2 * np.pi * f * t; x = sum(np.sin(ph * h) / h for h in range(1, 7)) * env(len(t), 0.02, 0.15) * 0.3; i = int(t0 * SR); out[i:i + len(x)] += x
    return lpf(out, 3500)

# ---------------- music (quiet tropical pizzicato) ----------------
def music():
    bpm = 120; e = 60 / bpm / 2
    A = [261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 329.63]
    Bm = [220.0, 261.63, 329.63, 261.63, 196.0, 246.94, 293.66, 246.94]
    C = [349.23, 440.0, 523.25, 440.0, 392.0, 493.88, 587.33, 493.88]
    t = 0.0; k = 0
    while t < DUR - 0.3:
        if 6.25 < t < 8.4: k += 1; t += e; continue
        seq = Bm if (t < 5.3 or 8.4 < t < 13.8) else (C if t > 44.0 else A)
        add(t, pluck(seq[k % 8], 0.55, 0.12), 1.0, -0.25 if k % 2 else 0.25)
        if k % 8 == 0: add(t, tone(seq[0] / 2, 1.5, 1.3, (1, 2)) * 0.13, 1.0)
        if k % 2 == 1: add(t, hp(noise(0.05), 5000) * np.exp(-tt(0.05) * 70) * 0.15, 1.0, 0.3)
        if k % 4 == 2 and t > 44.0: add(t, tone(seq[2] * 2, 0.3, 8) * 0.06, 1.0, 0.4)
        k += 1; t += e
music()

# ---------------- ambience ----------------
add(0.0, sea(DUR), 1.0)
for t0 in (2.0, 10.0, 14.6, 19.6, 25.2, 34.4, 45.2): add(t0, gull(), 0.6, 0.4); add(t0 + 0.35, gull(), 0.5, 0.3)
FXL, FXR = L.copy(), R.copy(); L[:] = 0; R[:] = 0  # music + ambience kept apart: effects are 25 % quieter (FX_GAIN)

# ---------------- events ----------------
stepon = M(pop(), ding(1318) * 0.5)
add(0.0, whoosh(0.3, 300, 2500), 0.5); add(0.22, plop(), 1.0); add(0.3, sweep(1900, 420, 0.62) * env(int(0.62 * SR), 0.03, 0.05) * 0.3, 0.8)     # the drop falls
add(0.95, plop(), 0.8); add(0.97, sizzle(0.45), 1.6)
add(1.12, whoosh(1.0, 150, 2600), 1.2); add(1.15, sweep(180, 900, 0.9) * env(int(0.9 * SR), 0.1, 0.3) * 0.12, 0.8); add(1.7, wind(1.1), 0.6); add(1.78, M(pop(), ding(1046) * 0.4), 0.5); add(2.5, whoosh(0.6, 300, 3000), 0.9)
for i in range(6): add(3.12 + i * 0.12, M(plop() * 0.35, click(1500) * 0.25), 0.5)
for i in range(6): add(3.2 + i * 0.17, bleep(880 - i * 60), 0.6)
add(4.15, tone(196, 0.4, 6, (1, 2)) * 0.4, 0.6)
add(4.5, shout(0.8, 520), 0.55); steps(4.5, 5.35, 9, 0.6, 0, True); add(4.55, siren(0.75) * env(int(0.75 * SR), 0.05, 0.1), 0.35); add(4.6, whoosh(0.4, 500, 3000), 0.5)
add(5.36, record_scratch(), 0.7); add(5.5, breath(0.7), 0.8); add(5.4, M(thud(0.3, 90) * 0.6, pop()), 0.6)
# shipwreck
add(6.3, whoosh(0.35, 300, 2500), 0.7); add(6.36, bigwave(), 0.7); add(6.72, thunder(1.8), 0.6); add(6.4, wind(1.6), 1.0); add(6.5, rope_creak(0.4), 0.6)
add(7.42, M(boom(1.6) * 0.9, wood(140), clank(300) * 0.3), 1.1); add(7.45, splash(1.5), 0.8); add(7.5, crackle(0.5), 0.6); add(7.5, shout(0.75, 560), 0.5); add(7.55, sweep(500, 1300, 0.72) * env(int(0.72 * SR), 0.05, 0.1) * 0.2, 0.6)
add(8.3, splat(), 1.1); add(8.35, sparkle(0.6), 0.4)
for i in range(5): add(8.45 + i * 0.16, squeak(), 0.35)
add(9.25, whoosh(0.8, 150, 2600), 1.0); 
for i in range(4): add(9.82 + i * 0.09, pop(), 0.6, -0.4 + i * 0.27)
add(10.52, whoosh(0.45, 300, 3000), 0.8)
# salty
add(10.72, M(pop(), ding(1568) * 0.4), 0.6); add(11.42, splash(0.5), 0.7); add(11.85, slurp(), 0.9); add(12.05, gulp(), 0.8)
add(11.95, M(thud(0.4, 80) * 0.8, tone(110, 0.5, 4) * 0.4), 0.7); add(12.4, hiss(0.55), 1.0); add(12.42, splash(0.5), 0.5); add(12.75, chatter(0.7), 0.3); add(12.9, trombone([(233.1, 0.2), (220.0, 0.2), (207.7, 0.45)]), 0.35)
# kit
add(13.75, whoosh(0.35, 300, 2500), 0.7); add(13.95, M(harp([523, 659, 784], 0.06), sparkle(0.4)), 0.5)
for i in range(5): add(14.22 + i * 0.15, M(pop(), tone([523, 587, 659, 784, 880][i], 0.25, 12) * 0.3), 0.7, -0.5 + i * 0.25)
# step 1
add(15.2, stepon, 0.6); add(15.25, whoosh(0.3, 400, 2500), 0.4)
for k in range(4): add(15.8 + (k + 0.05) / 2.6, M(shovel(), scratch_sand(0.15) * 0.6), 1.0); add(15.8 + (k + 0.4) / 2.6, whoosh(0.2, 500, 3000), 0.4); add(15.8 + (k + 1.3) / 2.6, dirt(0.2), 0.45, 0.5)
for i in range(16): add(17.4 + i * 0.075, rustle(0.25), 0.7, -0.4 + (i % 5) * 0.2)
add(18.2, M(pop(), ding(1568) * 0.3), 0.5)
# step 2
add(19.04, stepon, 0.6); add(19.15, whoosh(0.35, 300, 2500), 0.7); add(19.95, splash(0.9), 0.9); add(20.05, bubbles(0.35), 0.8); add(20.35, splash(0.35), 0.5); add(20.98, whoosh(0.35, 300, 2500), 0.7)
d = 1.2; t_ = tt(d); add(21.42, M(bp(noise(d), 400, 5000) * env(len(t_), 0.05, 0.2) * 0.35, bubbles(d) * 0.9), 1.0); add(22.05, M(pop(), ding(1318) * 0.3), 0.5)
for i in range(4): add(24.12 + i * 0.07, thud(0.15, 160) * 0.5, 0.6, -0.4 + i * 0.27)
add(23.2, bubbles(1.6) * 0.5, 0.5); add(23.4, M(pop(), ding(1175) * 0.3), 0.5)
# step 3
add(25.12, stepon, 0.6); add(25.14, whoosh(0.25, 500, 2500), 0.4); add(26.9, whoosh(0.2, 400, 1500), 0.4); add(27.05, M(splash(0.45), clank(1200) * 0.25), 0.9); add(27.12, M(pop(), ding(1318) * 0.3), 0.4)
add(28.0, paper(0.3), 0.8); add(28.65, paper(0.9), 1.3); add(28.8, flap(1.0), 0.8); add(29.85, paper(0.5), 1.0); add(30.35, paper(0.25), 0.7)
for i in range(7): add(30.95 + i * 0.19, M(dirt(0.2), thud(0.12, 120) * 0.4), 0.7, -0.4 if i % 2 else 0.4)
add(33.0, whoosh(0.35, 400, 2000), 0.5); add(33.42, M(pebble() * 1.2, thud(0.2, 130) * 0.7, paper(0.2)), 1.0); add(33.55, squeak() * 0.6, 0.4)
# waiting
for i in range(9): add(34.35 + i * 0.18, tick(), 0.7, 0.4 if i % 2 else 0.2)
add(34.25, ff_whirr(1.6) * 0.4, 0.5)
for t0, f in ((34.75, 1175), (34.95, 1319), (35.15, 1568), (35.5, 1319)): add(t0, whistle(f), 0.35)  # the hero whistles while waiting
add(36.05, M(harp([523, 659, 784, 1046], 0.08), choir(1.4) * 0.5), 0.5); add(36.2, sizzle(1.6) * 0.6, 0.5)
add(37.7, sizzle(1.3), 0.6); add(37.95, M(sweep(300, 1100, 0.9) * env(int(0.9 * SR), 0.2, 0.3) * 0.15, breath(0.9)), 0.8); add(38.0, bubbles(1.0), 0.5)
for i in range(18): add(38.9 + i * 0.12, tone(1500 + hash_(i) * 1800, 0.12, 30) * 0.3, 0.45, -0.6 + hash_(i * 3) * 1.2)
for k in range(8): add(41.1 + 0.36 * (k + 1), plop(), 0.55 + 0.03 * k, 0.05 * (-1) ** k)
add(41.5, M(ding(1568) * 0.4, sparkle(0.6)), 0.5); add(41.6, bubbles(2.3) * 0.4, 0.4)
# success
add(44.08, fanfare(), 0.8); add(44.1, M(pop(), whoosh(0.4, 500, 4000)), 0.7); add(44.3, sparkle(1.0), 0.4)
for i in range(5): add(44.45 + i * 0.419, step(True), 0.7)
add(45.45, M(pop(), thud(0.3, 90) * 0.5), 0.6); add(45.76, M(pop(), thud(0.3, 110) * 0.5), 0.7); add(46.0, M(harp([523, 659, 784, 1046, 1318], 0.06), ding(1568) * 0.4), 0.5)
add(46.5, whoosh(0.35, 300, 2500), 0.6)
for i in range(3): add(47.05 + i * 0.24, gulp(), 0.9)
add(47.98, breath(0.6), 1.3); add(48.0, M(harp([523, 659, 784, 1046, 1318], 0.05), sparkle(0.6)), 0.45)
FX_GAIN = 0.75; _pk = np.abs(np.stack([L + FXL, R + FXR])).max(); L = L * FX_GAIN + FXL; R = R * FX_GAIN + FXR

# ---------------- mix with voice ----------------
import subprocess
sfx = np.stack([L, R], 1)
voice = np.zeros_like(sfx)
if len(sys.argv) > 2:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-f', 's16le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout
    v = np.frombuffer(raw, '<i2').reshape(-1, 2) / 32768.0; n = min(len(v), N); voice[:n] = v[:n]
    # duck sfx/music under speech
    e = np.abs(voice).mean(1); win = int(0.08 * SR); e = np.convolve(e, np.ones(win) / win, 'same'); e = e / (e.max() + 1e-9)
    duck = 1 - 0.45 * np.clip(e * 4, 0, 1)
    sfx *= duck[:, None]
    out = sys.argv[2]
else:
    out = sys.argv[1] if len(sys.argv) > 1 else 'sfx_water.wav'
pk = max(_pk, np.abs(sfx).max()); sfx = sfx / pk * 0.14  # keep effects quiet: they must never compete with the voice
vp = np.abs(voice).max() or 1; voice = voice / vp * 0.9
mx = np.tanh((sfx + voice) * 1.05)
mx[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
