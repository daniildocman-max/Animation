# Sound for «Обманка солдата»: procedural SFX + quiet military pizzicato + voice-over mix. Usage: python3 sfx_decoy.py audio/decoy_voice.mp3 frames/decoy_mix.wav
import numpy as np, wave, sys
SR = 48000; DUR = 30.2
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


def splat_s(): t = tt(0.3); return M(lpf(noise(0.3), 900) * np.exp(-t * 18) * 0.8, thud(0.2, 90) * 0.4)
def gush_loop(d):
    t = tt(d); x = lpf(noise(d), 500) * 1.2 + bp(noise(d), 300, 1800) * 0.5
    bub = np.zeros(len(t))
    for k in range(int(d * 14)):
        i = rs.randint(0, max(1, len(t) - 4000)); f = 150 + rs.rand() * 250; s = np.sin(2 * np.pi * np.cumsum(np.linspace(f, f * 1.8, 3000)) / SR) * np.exp(-tt(3000 / SR) * 40); bub[i:i + 3000] += s * 0.5
    return (x + bub) * env(len(t), 0.05, 0.4)
def glug(d):
    x = np.zeros(int(SR * d)); g = 0.0
    while g < d - 0.2: s = gulp(); i = int(g * SR); x[i:i + len(s)] += s[:len(x) - i]; g += 0.13 + rs.rand() * 0.08
    return x
def cough(): t = tt(0.22); return M(bp(noise(0.22), 300, 2500) * np.exp(-t * 14) * 0.9, sweep(260, 160, 0.22) * np.exp(-t * 12) * 0.3)
def sizzle(d): t = tt(d); x = hp(noise(d), 3500) * (0.6 + 0.4 * (rs.rand(len(t)) > 0.5)); return x * env(len(t), 0.2, 0.3) * 0.22
def crickets(d):
    x = np.zeros(int(SR * d)); g = 0.0
    while g < d - 0.2:
        for j in range(3): s = tone(4400, 0.03, 60) * 0.25; i = int((g + j * 0.05) * SR); x[i:i + len(s)] += s[:len(x) - i]
        g += 0.35 + rs.rand() * 0.2
    return x
def honk(f=420): t = tt(0.32); x = np.sign(np.sin(2 * np.pi * f * t)) * 0.5 + np.sign(np.sin(2 * np.pi * f * 1.26 * t)) * 0.5; return lpf(x, 2200) * env(len(t), 0.01, 0.06) * 0.35
def brake(): t = tt(0.4); return sweep(2600, 2200, 0.4) * env(len(t), 0.02, 0.15) * 0.15
def whistle(notes):
    out = np.zeros(int(SR * (len(notes) * 0.16 + 0.4)))
    for k, f in enumerate(notes): t = tt(0.16); s = np.sin(2 * np.pi * f * t * (1 + 0.01 * np.sin(2 * np.pi * 6 * t))) * env(len(t), 0.02, 0.04) * 0.22; i = int(k * 0.16 * SR); out[i:i + len(s)] += s
    return out
def ratchet(d):
    x = np.zeros(int(SR * d)); g = 0.0
    while g < d - 0.05: s = click(1800 + rs.rand() * 600) * 0.5; i = int(g * SR); x[i:i + len(s)] += s[:len(x) - i]; g += 0.045
    return x
def bubbling(d): return gush_loop(d) * 0.25
def buzz(): t = tt(0.5); return lpf(np.sign(np.sin(2 * np.pi * 110 * t)), 1200) * env(len(t), 0.01, 0.1) * 0.25

# ---------------- train-specific library ----------------
def horn(d, f=(311.1, 370.0, 466.2)):
    t = tt(d); x = np.zeros(len(t))
    for fr in f: ph = 2 * np.pi * fr * t * (1 + 0.004 * np.sin(2 * np.pi * 4 * t)); x += np.sign(np.sin(ph)) * 0.5 + np.sin(2 * ph) * 0.3
    return lpf(x / len(f), 1800) * env(len(t), 0.06, 0.25) * 0.5
def clatter(d, rate, grow=(0.3, 1.0)):
    x = np.zeros(int(SR * d)); g = 0.0; n = len(x)
    while g < d - 0.1:
        a = grow[0] + (grow[1] - grow[0]) * g / d
        for dd in (0.0, 0.09):
            s = M(thud(0.12, 110) * 0.6, clank(600) * 0.15) * a; i = int((g + dd) * SR); x[i:i + len(s)] += s[:n - i]
        g += 1.0 / rate
    return x + lpf(noise(d), 160) * np.linspace(grow[0], grow[1], n) * 1.2
def bell(t0, t1, vol=0.3, gap=0.5):
    k = 0
    while t0 + k * gap < t1: add(t0 + k * gap, tone(1250, 0.45, 9, (1, 2.4)) * 0.4, vol, 0.5); k += 1
def sputter(n=4, gap=0.12):
    out = np.zeros(int(SR * (n * gap + 0.4)))
    for k in range(n): s = M(thud(0.12, 60 + rs.rand() * 30), lpf(noise(0.08), 900) * np.exp(-tt(0.08) * 40) * 0.6); i = int((k * gap + rs.rand() * 0.03) * SR); out[i:i + len(s)] += s[:len(out) - i] * (1 - k / (n + 1))
    return out
def starter(d=0.5):
    t = tt(d); f = 18 + 4 * np.sin(2 * np.pi * 2 * t); ph = 2 * np.pi * np.cumsum(f) / SR
    x = (np.sin(ph) > 0.3) * 1.0; return M(lpf(x * bp(noise(d), 300, 3000), 2000) * 0.6, sweep(500, 420, d) * 0.08) * env(len(t), 0.02, 0.08)
def squeal(d): t = tt(d); f = 2400 + 160 * np.sin(2 * np.pi * 1.7 * t) + 80 * np.sin(2 * np.pi * 7.3 * t); ph = 2 * np.pi * np.cumsum(f) / SR; return (np.sin(ph) + 0.4 * np.sin(1.5 * ph)) * env(len(t), 0.2, 0.4) * 0.12 + hp(noise(d), 4000) * 0.04 * env(len(t), 0.2, 0.4)

def glass_shatter(d=1.0):
    x = hp(noise(d), 3000) * np.exp(-tt(d) * 6) * 0.5
    for k in range(18): s = tone(2500 + rs.rand() * 4000, 0.3, 20 + rs.rand() * 20) * 0.25; i = int(rs.rand() * d * 0.7 * SR); x[i:i + len(s)] += s[:len(x) - i]
    return x
def door_open(): return M(click(1500) * 0.6, thud(0.2, 120) * 0.4, creak(0.25, 260) * 0.4)
def dtmf(f1, f2): t = tt(0.16); return (np.sin(2 * np.pi * f1 * t) + np.sin(2 * np.pi * f2 * t)) * env(len(t), 0.005, 0.03) * 0.15
def ringback(t0, n):
    for k in range(n): t = tt(0.8); add(t0 + k * 1.2, np.sin(2 * np.pi * 425 * t) * env(len(t), 0.01, 0.05) * 0.18, 0.6, 0.3)
def water(d): t = tt(d); return (bp(noise(d), 600, 5000) * 0.5 + lpf(noise(d), 400) * 0.4) * env(len(t), 0.1, 0.3) * 0.6

# ---------------- dog / bike library ----------------
def bark(f=420, d=0.16):
    t = tt(d); f0 = f * (1.25 - 0.5 * t / d); ph = 2 * np.pi * np.cumsum(f0) / SR
    x = 2 * ((ph / (2 * np.pi)) % 1) - 1 + 0.5 * hp(noise(d), 1500); x = bp(x, 350, 3200) * np.sin(np.pi * np.minimum(1, t / d * 1.4)) ** 0.6 * np.exp(-t * 6)
    return np.tanh(x * 2.5) * 0.6
def woof(): return M(bark(430), np.concatenate([np.zeros(int(0.19 * SR)), bark(400, 0.14)]))
def growl(d):
    t = tt(d); f = 95 + 10 * np.sin(2 * np.pi * 3 * t); ph = 2 * np.pi * np.cumsum(f) / SR
    x = (np.sign(np.sin(ph)) * 0.5 + lpf(noise(d), 600)) * (0.6 + 0.4 * np.sin(2 * np.pi * 23 * t)); return lpf(x, 900) * env(len(t), 0.08, 0.2) * 0.5
def whimper(): t = tt(0.5); return sweep(1300, 700, 0.5) * env(len(t), 0.03, 0.2) * 0.25 * (0.7 + 0.3 * np.sin(2 * np.pi * 14 * t))
def yawn(): t = tt(0.8); f = 500 - 250 * t / 0.8; ph = 2 * np.pi * np.cumsum(f) / SR; return bp(np.sin(ph) + 0.4 * noise(0.8), 300, 1800) * np.sin(np.pi * t / 0.8) * 0.3
def snap(): return M(click(1800) * 0.9, thud(0.1, 300) * 0.4)
def chain(d, rate):
    x = np.zeros(int(SR * d)); g = 0.0
    while g < d - 0.02: s = click(3500 + rs.rand() * 800) * 0.12; i = int(g * SR); x[i:i + len(s)] += s[:len(x) - i]; g += 1.0 / rate
    return x + bp(noise(d), 800, 3000) * 0.03
def bikebell(): return M(tone(2600, 0.7, 5, (1, 2.4, 3.9)) * 0.3, np.concatenate([np.zeros(int(0.16 * SR)), tone(2600, 0.8, 5, (1, 2.4, 3.9)) * 0.3]))
def paws(t0, t1, rate, vol=0.25):
    k = 0
    while t0 + k / rate < t1: add(t0 + k / rate, step(True) * 0.6, vol, -0.2); k += 1
def tyre(d): t = tt(d); return bp(noise(d), 200, 1200) * env(len(t), 0.05, 0.2) * 0.25

# ---------------- western library ----------------
def gunshot(d=1.2, dark=1.0):
    t = tt(d); n = noise(d)
    crack = hp(n, 1500) * np.exp(-t * 60) * 1.4; body = lpf(n, 1200 * dark) * np.exp(-t * 14) * 2.2
    low = np.sin(2 * np.pi * 70 * t * (1 - t * 0.3)) * np.exp(-t * 9) * 1.2; tail = lpf(n, 500) * np.exp(-t * 3.2) * 0.5
    x = crack + body + low + tail; x[:60] *= np.linspace(0, 1, 60); return np.tanh(x * 1.3) * 0.9
def muffled_shot(): t = tt(0.6); return np.tanh((lpf(noise(0.6), 350) * np.exp(-t * 16) * 3 + np.sin(2 * np.pi * 60 * t) * np.exp(-t * 14)) * 1.2) * 0.7
def slow_shot(d=2.4):
    t = tt(d); x = lpf(noise(d), 260) * np.exp(-t * 1.8) * 4 + np.sin(2 * np.pi * 38 * t) * np.exp(-t * 2.0) * 1.2
    x[:400] *= np.linspace(0, 1, 400); return np.tanh(x) * 0.9
def church_bell(f=196, d=4.0, dec=0.9):
    t = tt(d); parts = ((0.5, 0.6), (1, 1.0), (1.19, 0.5), (1.5, 0.35), (2.0, 0.45), (2.52, 0.2), (3.0, 0.15))
    x = sum(a * np.sin(2 * np.pi * f * m * t + m) * np.exp(-t * dec * (0.6 + m * 0.5)) for m, a in parts)
    x += hp(noise(d), 2000) * np.exp(-t * 40) * 0.4; return x * 0.35
def bullet_slow(d): t = tt(d); return (bp(noise(d), 120, 700) * 0.8 + sweep(160, 90, d) * 0.25) * np.sin(np.pi * t / d) ** 1.2 * 0.6
def ricochet(): t = tt(0.7); f = 2600 * np.exp(-t * 1.6) + 900; return M(np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.003, 0.3) * 0.35, click(3000) * 0.6)
def bonk(): t = tt(0.35); return M(np.sin(2 * np.pi * np.cumsum(np.linspace(520, 260, len(t))) / SR) * np.exp(-t * 9) * 0.5, thud(0.2, 150) * 0.5)
def spin_click(d):
    x = np.zeros(int(SR * d)); g = 0.0
    while g < d - 0.03: s = click(2200 + rs.rand() * 500) * 0.35; i = int(g * SR); x[i:i + len(s)] += s[:len(x) - i]; g += 0.055
    return x + whoosh(d, 400, 2200) * 0.5
def holster(): return M(click(1400) * 0.7, dirt(0.12) * 0.4, thud(0.12, 200) * 0.3)
def draw(): return M(whoosh(0.18, 800, 4000) * 1.2, click(2600) * 0.6)
def crowd(d, excite=0.5):
    t = tt(d); x = np.zeros(len(t))
    for k in range(14):
        f = 140 + rs.rand() * 160; ph = 2 * np.pi * np.cumsum(f * (1 + 0.06 * np.sin(2 * np.pi * (0.5 + rs.rand()) * t + rs.rand() * 6))) / SR
        a = 0.5 + 0.5 * np.sin(2 * np.pi * (0.7 + rs.rand() * 1.5) * t + rs.rand() * 6); x += (2 * ((ph / (2 * np.pi)) % 1) - 1) * np.clip(a, 0, 1) ** 2
    x = bp(x, 250, 2200) * 0.12 + bp(noise(d), 300, 2500) * 0.08 * (0.5 + excite)
    return x * env(len(t), 0.5, 0.6)
def gasp(): t = tt(0.6); return M(bp(noise(0.6), 600, 4000) * np.exp(-((t - 0.12) / 0.09) ** 2) * 0.8, crowd(0.6, 1.0) * 0.6)
def cheer(d):
    t = tt(d); x = crowd(d, 1.5) * 1.6 + bp(noise(d), 1500, 6000) * 0.12
    for k in range(int(d * 5)):
        s = sweep(700 + rs.rand() * 500, 1300 + rs.rand() * 700, 0.25) * env(int(0.25 * SR), 0.02, 0.08) * 0.08; i = rs.randint(0, len(t) - len(s)); x[i:i + len(s)] += s
    return x * env(len(t), 0.1, 0.8)
def rewind(d): t = tt(d); f = np.geomspace(300, 2400, len(t)); ph = 2 * np.pi * np.cumsum(f * (1 + 0.3 * np.sin(2 * np.pi * 22 * t))) / SR; return (np.sin(ph) * 0.2 + bp(noise(d), 1000, 6000) * 0.25) * env(len(t), 0.02, 0.08)
def steam(d): t = tt(d); return hp(noise(d), 2500) * env(len(t), 0.03, 0.3) * 0.4 + sweep(2000, 2600, d) * 0.05 * env(len(t), 0.03, 0.3)
def stinger(): return M(tone(220, 1.2, 2.5, (1, 2, 3)) * 0.4, tone(233, 1.2, 2.5, (1, 2)) * 0.3, thud(0.4, 55))

# ---------------- music: western, A minor, boom-chick + whistle ----------------

def stamp(): return M(thud(0.3, 80) * 1.2, bp(noise(0.08), 300, 3000) * np.exp(-tt(0.08) * 50))
def ting(): return M(tone(3520, 1.2, 4, (1, 2.4, 3.9)) * 0.35, tone(5274, 0.8, 6) * 0.15)
def fanfare():
    out = np.zeros(int(SR * 2.2))
    for k, (f, d0) in enumerate([(523.25, 0.0), (659.25, 0.15), (783.99, 0.3), (1046.5, 0.45)]):
        s = tone(f, 1.6 if k == 3 else 0.4, 2.0 if k == 3 else 5.0, (1, 2, 3, 4)) * 0.3; i = int(d0 * SR); out[i:i + len(s)] += s[:len(out) - i]
    return out
# ---------------- music: quiet pizzicato march (tense → sly → finale in major) ----------------
def snare(): t = tt(0.12); return bp(noise(0.12), 1500, 7000) * np.exp(-t * 35) * 0.5 + tone(190, 0.12, 30) * 0.2
def music():
    bpm = 116; e = 60 / bpm / 2
    Dm = [146.83, 174.61, 220.0, 174.61, 130.81, 164.81, 196.0, 164.81]
    sly = [146.83, 0, 174.61, 0, 155.56, 0, 146.83, 0]
    Fin = [130.81, 164.81, 196.0, 261.63, 174.61, 220.0, 261.63, 220.0]
    t = 0.0; k = 0
    while t < DUR - 0.4:
        live = not (t < 1.82 or 13.45 < t < 14.1 or 25.55 < t < 27.75)
        if live:
            fb = 14.1 < t < 18.0; fin = t >= 27.75
            seq = Fin if fin else sly if 11.5 < t < 13.45 or 23.6 < t < 25.55 else Dm
            f = seq[k % 8]
            if f: add(t, pluck(f * (2 if fb else 1), 0.55, 0.11 if not fb else 0.08), 1.0, -0.25 if k % 2 else 0.25)
            if k % 8 == 0: add(t, tone(seq[0] / 2, 1.5, 1.3, (1, 2)) * 0.12, 1.0)
            if not fb and k % 4 == 2: add(t, snare(), 0.5, 0.2)
        k += 1; t += e
music(); MUS = (L.copy(), R.copy())  # music only: the effects below get FX_GAIN
add(0.0, wind(30.2) * 0.3, 0.5)
# ---------------- hook: slow-motion draw + shot, freeze, rewind ----------------
add(0.0, whoosh(0.6, 150, 900), 0.8, 0.2); add(0.05, M(sweep(300, 90, 0.6) * env(int(0.6 * SR), 0.02, 0.2) * 0.15), 0.6)
add(0.5, slow_shot(1.6), 1.0, -0.1); add(0.6, stinger(), 0.8)
add(0.62, M(click(2400), tone(2600, 0.4, 8, (1, 2.4)) * 0.15), 0.6)
add(1.43, record_scratch(), 0.8); add(1.46, rewind(0.34), 0.9)
# ---------------- enemies, the hero comes out ----------------
for i, tq in enumerate((1.9, 2.02, 2.14)): add(tq, M(click(1600), clank(900) * 0.25), 0.6, -0.3 + i * 0.3)  # rifles cocked
add(2.6, whoosh(0.3, 400, 2000), 0.4)
steps(2.6, 6.3, 7, 0.55, 0.2)
add(3.38, M(ding(1568) * 0.6, harp([523.25, 659.25, 783.99, 1046.5], 0.05)), 0.4)
add(4.95, whoosh(0.3, 300, 2500), 0.5); add(5.5, M(pop(), bleep(880)), 0.5)
add(6.55, whoosh(0.25, 500, 3000), 0.5)
# for k in range(7): add(6.5 + k * 0.28, whoosh(0.22, 900, 3500) * 0.5, 0.25, 0.3)  # the rag flaps
add(6.45, M(pop(), bleep(1046)), 0.5); add(7.4, M(tick(), click(900) * 0.3), 0.4)
# ---------------- no danger, rifles down ----------------
add(8.85, whoosh(0.3, 300, 2500), 0.5)
for i, tq in enumerate((9.1, 9.25, 9.4)): add(tq, M(bleep(880 + i * 220), pop() * 0.3), 0.6)
add(9.02, harp([392.0, 493.88, 587.33, 783.99], 0.05), 0.45)
add(10.4, whoosh(0.3, 300, 2500), 0.5)
for i, tq in enumerate((10.45, 10.6, 10.75)): add(tq, M(clank(700) * 0.4, dirt(0.12) * 0.5), 0.5, -0.3 + i * 0.3)
add(10.5, sweep(800, 300, 0.8) * env(int(0.8 * SR), 0.02, 0.2) * 0.1, 0.5)
# ---------------- they don't suspect → trap ----------------
add(11.75, whoosh(0.3, 300, 2500), 0.5); heartbeat(12.2, 3, 0.45)
add(13.52, M(stamp(), stinger()), 1.0); add(13.55, boom(0.8) * 0.2, 0.6)
# ---------------- flashback: comrades strap the fake arm on ----------------
add(14.05, M(record_scratch() * 0.6, whoosh(0.5, 200, 1800)), 0.7); add(14.1, projector(3.9), 0.4)
steps(14.4, 15.3, 2, 0.45, -0.3)
add(15.6, M(scrape(0.4)), 0.5); add(15.95, M(scrape(0.3)), 0.5)
add(16.3, M(metal_snap(), click(1800)), 1.0); add(16.33, M(thud(0.15, 220) * 0.6), 0.6)
add(16.55, whoosh(0.25, 500, 3000), 0.5); add(16.6, M(ting(), sparkle(0.7)), 0.6); add(17.46, ting() * 0.6, 0.5)
add(18.0, M(whoosh(0.35, 300, 2500), record_scratch() * 0.4), 0.6)
# ---------------- real hand vs fake, reveal ----------------
add(18.55, M(pop(), bleep(660)), 0.5); add(18.9, M(pop(), bleep(990)), 0.5)
add(20.15, whoosh(1.5, 200, 1200) * 0.6, 0.5)
add(21.3, M(pop(), bleep(880)), 0.5); add(21.76, M(stamp() * 0.6), 0.6)
add(23.08, M(ting(), sparkle(0.5), click(2600)), 0.8)
# ---------------- relaxed ----------------
add(23.85, whoosh(0.3, 300, 2500), 0.5)
add(24.0, laugh(7, 230), 0.5, -0.2); add(24.3, breath(0.8) * 1.5, 0.35, 0.3)
add(24.7, M(sweep(900, 300, 0.7) * env(int(0.7 * SR), 0.02, 0.2) * 0.12), 0.5)
heartbeat(24.9, 2, 0.35)
# ---------------- draw and three shots ----------------
add(25.62, draw(), 1.0, 0.1); add(25.7, whoosh(0.25, 500, 3000), 0.5)
for i, tq in enumerate((25.7, 25.78, 25.86)): add(tq, gasp() * 0.4, 0.4, -0.3 + i * 0.3)
for tq in (26.0, 26.5, 26.98): add(tq, gunshot(1.2), 1.0, -0.1); add(tq + 0.12, M(click(3000) * 0.3), 0.4)
for i, tq in enumerate((26.08, 26.58, 27.06)): add(tq + 0.25, bonk() * 0.7, 0.6, -0.3 + i * 0.3); add(tq + 0.42, M(thump(), dirt(0.35)), 0.9, -0.3 + i * 0.3)
for i, tq in enumerate((26.3, 26.8, 27.28)): add(tq, clank(520 + i * 80) * 0.5, 0.5, 0.2)  # rifles hit the ground
# ---------------- finale ----------------
add(27.95, whoosh(0.5, 200, 1800), 0.6); add(28.05, breath(0.75) * 1.6, 0.9, 0.1)
add(28.0, M(dirt(0.3), whoosh(0.3, 400, 2000)), 0.6, 0.4); add(28.2, M(dirt(0.3), whoosh(0.3, 400, 2000)), 0.6, 0.5)
add(28.4, fanfare(), 0.6); add(28.5, cheer(1.6) * 0.6, 0.5, 0.4); add(28.9, ting() * 0.6, 0.4)
# ---------------- mix with voice ----------------
import subprocess
sfx = np.stack([L, R], 1); mus = np.stack(MUS, 1); FX_GAIN = 0.75  # sound effects 25% quieter, music untouched
sfx_ref = sfx.copy(); sfx = mus + FX_GAIN * (sfx - mus)
voice = np.zeros_like(sfx)
if len(sys.argv) > 2:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-f', 's16le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout
    v = np.frombuffer(raw, '<i2').reshape(-1, 2) / 32768.0; n = min(len(v), N); voice[:n] = v[:n]
    e = np.abs(voice).mean(1); win = int(0.08 * SR); e = np.convolve(e, np.ones(win) / win, 'same'); e = e / (e.max() + 1e-9)
    duck = 1 - 0.45 * np.clip(e * 4, 0, 1)
    sfx *= duck[:, None]; sfx_ref *= duck[:, None]
    out = sys.argv[2]
else:
    out = sys.argv[1] if len(sys.argv) > 1 else 'sfx_decoy.wav'
pk = np.abs(sfx_ref).max(); nrm = np.abs(np.tanh(sfx_ref / (pk * 0.35))).max(); sfx = np.tanh(sfx / (pk * 0.35)) / nrm * 0.14
vp = np.abs(voice).max() or 1; voice = voice / vp * 0.9
mx = np.tanh((sfx + voice) * 1.05)
mx[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
