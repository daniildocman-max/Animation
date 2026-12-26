# Sound for «Зыбучий песок»: procedural SFX + soft music + voice-over mix. Usage: python3 sfx_quicksand.py audio/quicksand_voice.mp3 frames/quicksand_mix.wav
import numpy as np, wave, sys
SR = 48000; DUR = 42.0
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
def noise(d): return rs.randn(int(SR * d))
def lp(x, a):  # one-pole lowpass, a in (0,1): smaller = darker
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
def slurp2(): return slurp()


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

# ---------------- quicksand extras ----------------
def squelch(d=0.7, f=130):  # thick wet «хлюп»
    t = tt(d); f0 = f * (1 + 1.6 * np.exp(-t * 9)); x = np.sin(2 * np.pi * np.cumsum(f0) / SR) * np.exp(-t * 6) * 0.8
    return M(x + bp(noise(d), 250, 1800) * np.exp(-t * 7) * (0.6 + 0.4 * np.sin(2 * np.pi * 19 * t)) * 0.9, bubbles(d) * 0.5)
def sand_pour(d): t = tt(d); return bp(noise(d), 1800, 7000) * (0.7 + 0.3 * np.sin(2 * np.pi * 5 * t)) * env(len(t), 0.15, 0.25) * 0.28
def cork(): return M(pop(), sweep(220, 900, 0.16) * env(int(0.16 * SR), 0.005, 0.06) * 0.5)

# ---------------- music (quiet pizzicato: walk / suspense / waltz of the date) ----------------
def music():
    e = 60 / 116 / 2; A = [261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 329.63]; Bm = [220.0, 261.63, 329.63, 261.63, 207.65, 246.94, 329.63, 246.94]; C = [349.23, 440.0, 523.25, 440.0, 392.0, 493.88, 587.33, 493.88]
    t = 0.0; k = 0
    while t < DUR - 0.3:
        if 3.5 < t < 4.1 or 8.65 < t < 8.95: k += 1; t += e; continue
        seq = Bm if (0.4 < t < 3.5 or 4.86 < t < 8.7) else (C if t > 36.3 else A)
        add(t, pluck(seq[k % 8], 0.55, 0.12), 1.0, -0.25 if k % 2 else 0.25)
        if k % 8 == 0: add(t, tone(seq[0] / 2, 1.5, 1.3, (1, 2)) * 0.13, 1.0)
        if k % 2 == 1 and t > 8.9: add(t, hp(noise(0.05), 5000) * np.exp(-tt(0.05) * 70) * 0.13, 1.0, 0.3)
        k += 1; t += e
music(); MUS = (L.copy(), R.copy())
add(0.0, sea(DUR), 0.7)
for t0 in (9.6, 17.2, 32.0, 40.2): add(t0, gull(), 0.6, 0.4); add(t0 + 0.35, gull(), 0.5, 0.3)

# ---------------- events ----------------
add(0.0, bleep(1318), 0.8); add(0.14, bleep(1318), 0.8); steps(0.0, 0.36, 2, 0.7, 0, True)
add(0.38, squelch(0.9, 110), 1.6); add(0.42, thump(), 0.9); add(0.45, sand_pour(0.8), 1.0); add(0.5, shout(0.55, 380), 0.5); add(0.75, bubbles(0.9), 0.9)
add(1.55, whoosh(0.4, 300, 2500), 0.7); add(1.75, shout(0.5, 620), 0.35, -0.4)
for t0 in (2.0, 2.5, 3.0): add(t0, squelch(0.45, 150), 0.8)
add(3.5, record_scratch(), 0.8); add(4.1, M(thud(0.4, 80) * 0.8, click(1500)), 0.7); add(4.2, breath(0.6), 0.9)
add(4.86, projector(3.9), 0.9); add(4.95, M(click(1800), thud(0.15, 300) * 0.5), 0.7)
for t0, f in ((6.58, 880), (7.1, 880), (7.62, 1174)): add(t0, bleep(f), 0.8)
add(5.6, squelch(0.8, 100), 0.8); add(6.6, squelch(0.7, 95), 0.9); add(7.4, squelch(0.8, 85), 1.0); add(8.15, bubbles(0.5), 1.1); add(8.12, trombone([(196.0, 0.5)]), 0.35)
add(8.75, tear(), 1.0); add(8.85, cork(), 1.0); add(8.86, sand_pour(0.6), 0.8); add(9.68, M(ding(1318) * 0.5, thud(0.3, 90) * 0.6), 0.6)
add(10.5, whoosh(0.4, 300, 2000), 0.5); add(10.55, clank(1200), 0.25); add(11.8, creak(0.5, 240), 0.5); add(12.3, clank(700), 0.35)
add(14.5, sweep(260, 520, 0.4) * 0.15 * env(int(0.4 * SR), 0.05, 0.15), 0.7); add(14.8, squelch(0.6, 120), 0.9); add(15.68, cork(), 1.1); add(15.72, squelch(0.4, 220), 0.6); add(16.24, M(thud(0.4, 80) * 0.8, ding(784) * 0.3), 0.7)
for i in range(3): add(17.6 + i * 0.3, M(pop(), tone([523, 659, 784][i], 0.3, 9) * 0.35), 0.7)
for t0 in (18.88, 23.94, 31.54): add(t0, M(pop(), ding(1318) * 0.5), 0.6)
add(19.65, creak(0.6, 160), 0.4); add(19.8, squelch(1.0, 140), 0.8); add(20.95, whoosh(0.5, 200, 1500), 0.4); add(22.5, whoosh(0.5, 200, 2200), 0.6); add(23.0, M(ding(1568) * 0.4, sparkle(0.5)), 0.5); add(23.9, whoosh(0.45, 200, 2200), 0.6)
add(25.1, squelch(1.0, 90), 0.6); add(26.2, bubbles(0.8), 0.6)
for i in range(4): add(27.1 + i * 0.33, squelch(0.32, 150 + 20 * (i % 2)), 0.6, -0.15 + 0.3 * (i % 2))
add(28.4, sand_pour(3.0), 1.1); add(29.95, cork(), 0.9); add(30.05, ding(1318), 0.5); add(31.15, cork(), 1.0); add(31.2, ding(1568), 0.5)
for t0 in (33.88, 34.48, 35.08, 35.66): add(t0 + 0.05, squelch(0.5, 130), 0.7); add(t0 + 0.08, sand_pour(0.45), 0.9)
add(36.4, fanfare(), 0.75); add(36.6, sparkle(1.0), 0.5); steps(36.45, 37.3, 3, 0.4, 0, True); add(37.5, M(thud(0.3, 90) * 0.6, choir(1.2) * 0.7), 0.6)
add(38.1, whoosh(0.5, 200, 2200), 0.5); add(38.5, M(harp([523, 659, 784, 1046, 1318], 0.07), sparkle(1.0)), 0.55); add(40.4, harp([784, 1046, 1318, 1568], 0.09), 0.5)

# ---------------- mix with voice ----------------
import subprocess
sfx = np.stack([L, R], 1); mus = np.stack(MUS, 1); FX_GAIN = 0.75; ref = np.abs(sfx).max(); sfx = mus + FX_GAIN * (sfx - mus)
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
    out = sys.argv[1] if len(sys.argv) > 1 else 'sfx_quicksand.wav'
pk = ref; sfx = sfx / pk * 0.14
vp = np.abs(voice).max() or 1; voice = voice / vp * 0.9
mx = np.tanh((sfx + voice) * 1.05)
mx[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
