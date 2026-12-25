# Sound for «Наглый сосед»: procedural SFX + evolving music (sneaky pizzicato -> march -> space -> sad tuba) + voice-over mix. Usage: python3 sfx_sosed.py audio/sosed_voice.mp3 frames/sosed_mix.wav
import numpy as np, wave, sys
SR = 48000; DUR = 83.3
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
    try: from scipy.signal import lfilter; return lfilter([a], [1, a - 1], x)
    except ImportError: pass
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

# ---------------- sosed library ----------------
def car_roar(d): t = tt(d); f = np.interp(t, [0, d * 0.5, d], [95, 130, 48]); ph = 2 * np.pi * np.cumsum(f) / SR; return lpf(np.sin(ph) + 0.6 * np.sin(2 * ph) + 0.5 * np.sign(np.sin(ph * 0.5)), 900) * 0.35 * env(len(t), 0.01, 0.2)
def screech(d): t = tt(d); f = 1250 + 180 * np.sin(2 * np.pi * 9 * t) - 300 * t / d; ph = 2 * np.pi * np.cumsum(f) / SR; return (lpf(2 * ((ph / (2 * np.pi)) % 1) - 1, 3000) * 0.3 + bp(noise(d), 900, 4000) * 0.35) * env(len(t), 0.02, 0.2)
def stamp(): return M(thud(0.25, 110), click(1200) * 0.3, paper(0.08) * 0.8)
def theremin(d, f0, f1): t = tt(d); f = np.geomspace(f0, f1, len(t)) * (1 + 0.02 * np.sin(2 * np.pi * 6 * t)); ph = 2 * np.pi * np.cumsum(f) / SR; return (np.sin(ph) + 0.2 * np.sin(2 * ph)) * env(len(t), 0.12, 0.25) * 0.2
def ufo_hum(d): t = tt(d); return (np.sin(2 * np.pi * 92 * t) + 0.6 * np.sin(2 * np.pi * 138 * t)) * (0.6 + 0.4 * np.sin(2 * np.pi * 7 * t)) * env(len(t), 0.3, 0.3) * 0.25
def jet_pass(d): t = tt(d); e = np.exp(-((t - d * 0.45) / (d * 0.22)) ** 2); return (lpf(noise(d), 900) * 1.4 + bp(noise(d), 900, 3500) * 0.4) * e
def tank_roll(d): return lpf(engine_loop(d, 30, 0.8), 500) * 1.2 + clatter(d, 9, (0.12, 0.12)) * 0.5
def snare(v=1.0): t = tt(0.14); return (hp(noise(0.14), 1400) * np.exp(-t * 30) * 0.5 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 34) * 0.4) * v
def megaphone(d): # blah-blah through a horn
    t = tt(d); f = 210 + 60 * np.sign(np.sin(2 * np.pi * 3.1 * t)) + 30 * np.sin(2 * np.pi * 7 * t); ph = 2 * np.pi * np.cumsum(f) / SR; return bp(np.sign(np.sin(ph)), 700, 2600) * np.abs(np.sin(2 * np.pi * 4.7 * t)) * env(len(t), 0.03, 0.1) * 0.3
def brass(f, d, v=0.14): t = tt(d); ph = 2 * np.pi * f * t; return lpf(sum(np.sin(ph * h) / h for h in range(1, 7)), 1700) * env(len(t), 0.03, 0.1) * v
# ---------------- music ----------------
def music():
    A = {'Am': (110.0, 82.41, (220, 261.63, 329.63)), 'E': (82.41, 123.47, (207.65, 246.94, 329.63)), 'Dm': (146.83, 110.0, (220, 293.66, 349.23)), 'C': (130.81, 98.0, (261.63, 329.63, 392)), 'F': (87.31, 130.81, (220, 261.63, 349.23)), 'G': (98.0, 146.83, (246.94, 293.66, 392))}
    # sneaky pizzicato (4.2–22.5 and 37.3–42.5)
    def pizz(t0, t1, bpm, seq, v=1.0):
        e = 60 / bpm / 2; k = 0; t = t0
        while t < t1 - 0.05:
            b, b2, ch = A[seq[(k // 8) % len(seq)]]
            if k % 4 == 0: add(t, pluck(b, 0.5, 0.17) * v, 1, -0.2)
            elif k % 4 == 2: add(t, pluck(b2, 0.4, 0.13) * v, 1, -0.2)
            else: [add(t, pluck(f, 0.22, 0.05) * v, 1, 0.25) for f in ch]
            if k % 8 in (3, 5, 6): add(t, pluck(ch[(k // 3) % 3] * 2, 0.3, 0.06) * v, 1, 0.1)
            t += e; k += 1
    def march(t0, t1, bpm, seq, v=1.0, lead=None):
        e = 60 / bpm / 2; k = 0; t = t0
        while t < t1 - 0.05:
            b, b2, ch = A[seq[(k // 8) % len(seq)]]
            if k % 4 == 0: add(t, M(brass(b, e * 1.6, 0.15), thud(0.2, 60) * 0.35) * v)
            elif k % 4 == 2: add(t, brass(b2, e * 1.5, 0.12) * v)
            else: [add(t, brass(f, e * 0.7, 0.03) * v, 1, 0.2) for f in ch]
            add(t, snare(0.13 if k % 2 else 0.07) * v, 1, 0.15)
            if k % 8 == 7: add(t + e / 2, snare(0.1) * v, 1, 0.15)
            if lead: f = lead[k % len(lead)]; (f and add(t, brass(f, e * 1.3, 0.06) * v, 1, -0.15))
            t += e; k += 1
    march(2.62, 3.92, 150, ['Am'], 0.9)
    pizz(4.24, 20.3, 116, ['Am', 'Am', 'Dm', 'E']); pizz(20.38, 22.5, 126, ['Am', 'E'])
    T1 = [523.25, 0, 523.25, 587.33, 659.25, 0, 523.25, 0, 587.33, 0, 493.88, 523.25, 587.33, 0, 392, 0]
    march(22.52, 30.0, 122, ['C', 'G', 'C', 'F'], 0.9, T1); pizz(30.0, 33.6, 122, ['C', 'F', 'G', 'C']); march(33.62, 37.25, 122, ['C', 'G'], 0.85, T1)
    pizz(37.3, 42.45, 108, ['Am', 'Dm', 'E'], 1.1); march(42.5, 46.9, 124, ['Am', 'E', 'Am'], 0.95)
    march(46.94, 53.4, 132, ['C', 'F', 'G', 'C'], 0.95, T1)
    x = tt(4.0); add(53.5, (np.sin(2 * np.pi * 110 * x) + np.sin(2 * np.pi * 116.5 * x)) * 0.06 * env(len(x), 0.5, 0.2)); march(55.5, 57.55, 140, ['Am', 'E'], 1.0)
    march(57.62, 62.7, 116, ['C', 'G', 'F', 'C'], 1.05, T1)
    for t0, c in ((63.0, (110, 164.81, 220, 261.63)), (66.3, (130.81, 196, 261.63, 329.63)), (69.24, (98, 146.83, 246.94, 293.66)), (71.4, (110, 164.81, 220, 329.63))): add(t0, choir(3.6, c), 0.75)
    for k in range(26): add(66.4 + k * 0.28, tone([1046.5, 1318.5, 1568, 1318.5][k % 4], 0.5, 7, (1, 2)) * 0.03, 1, 0.3 * (-1) ** k)
    march(73.76, 76.5, 132, ['C', 'G'], 1.0, T1)
    pizz(76.64, 78.3, 104, ['C'], 0.9)                             # home: stops when the hero sees the empty spot
    add(81.55, trombone([(196, 0.34), (185, 0.34), (174.61, 0.34), (164.81, 0.75)]) * 0.55, 0.9)
music(); MUS = (L.copy(), R.copy())  # music only: the effects below get FX_GAIN
# ---------------- hook ----------------
add(0.0, M(car_roar(0.75), screech(0.75) * 1.1), 1.0, -0.3); add(0.18, whoosh(0.35, 400, 2600), 0.6, 0.4); add(0.42, M(bonk(), pop()), 1.0, -0.2); add(0.74, M(thud(0.3, 70), clank(500) * 0.25), 0.7); add(0.7, whoosh(0.34, 500, 3500), 0.8)
add(1.16, laugh(3, 210) * 0.7, 0.4, 0.1); add(1.12, pop(), 0.5); add(2.02, M(stinger() * 0.7, bleep(1400)), 0.8)
add(2.6, whoosh(0.5, 300, 2600), 0.9); add(2.62, tank_roll(1.32), 0.7); add(2.6, jet_pass(1.3), 0.7); add(2.95, ufo_hum(1.0), 0.8); add(2.92, boom(0.9) * 0.6, 0.7); add(3.3, M(boom(0.65) * 0.6, stinger() * 0.4), 0.7); add(3.05, zap(), 0.4)
add(3.93, rewind(0.27), 0.9)
# ---------------- committee, cake ----------------
steps(4.25, 5.05, 4, 0.5, 0.2); add(5.05, paper(0.25), 0.7, -0.2); add(5.55, stamp(), 0.9); add(5.6, crowd(0.6, 1.0), 0.5)
add(6.2, birds(2.5), 0.6); add(6.78, M(ding(1046) * 0.6, pop()), 0.6)
for k in range(9): add(6.95 + k * 0.2, tone(900 + k * 90, 0.18, 18, (1, 2)) * 0.12, 0.7, 0.2 * (-1) ** k)
add(7.3, cheer(1.5) * 0.5, 0.5)
# ---------------- election ----------------
add(8.9, crowd(1.2, 0.6), 0.5)
for k in range(10): add(9.3 + k * 0.11, paper(0.09) * 1.3, 0.6, -0.4)
add(10.08, M(cheer(2.3), sparkle(0.8) * 0.4), 0.75); add(10.08, M(pop(), whoosh(0.3)), 0.7)
for k in range(8): add(12.62 + k * 0.392, stamp() * 0.8, 0.55)
for tb in (12.85, 13.3, 13.75, 14.3, 14.85): add(tb, M(pop() * 0.6, bleep(880)), 0.45, 0.2)
for tb in (13.2, 13.65, 14.2, 14.75): steps(tb, tb + 0.5, 3, 0.35, 0.2)
# ---------------- opposition ----------------
add(16.95, M(whoosh(0.25), click(1400)), 0.6); add(17.25, squeal(0.35) * 0.9, 0.4); add(18.02, M(thud(0.25, 120), clank(400) * 0.3), 0.8); add(18.15, megaphone(2.1), 0.45, 0.1); add(18.3, crowd(2.2, 1.0), 0.6)
for tb in (20.85, 21.32, 21.79): add(tb, M(whoosh(0.4, 200, 1400) * 1.3, paper(0.3)), 0.8, (tb - 21.3)); add(tb + 0.38, thud(0.2, 110), 0.6)
# ---------------- integration, independence ----------------
for k, tb in enumerate((23.0, 23.56, 24.24, 24.62, 24.98, 25.28, 25.58, 25.88, 26.2)): add(tb, M(pop(), thud(0.25, 90), tone(440 * 2 ** (k / 12 * 1.5), 0.35, 9, (1, 2)) * 0.3), 0.7, 0.4 * np.sin(k * 2))
add(26.9, paper(0.3), 0.6); add(27.95, stamp(), 1.0); add(28.05, cheer(1.9), 0.7); add(28.0, squeak(), 0.3); add(28.4, ratchet(0.8) * 0.4, 0.4, 0.3); add(28.6, sparkle(0.8), 0.35)
for k in range(9): add(30.5 + k * 0.155, bp(noise(0.12), 1800, 5500) * env(int(0.12 * SR), 0.02, 0.05) * 0.35, 0.7, 0.1)
add(30.0, M(paper(0.3), thud(0.25, 90)), 0.7); add(31.98, M(whoosh(0.3), paper(0.2)), 0.6); add(32.4, crowd(1.2, 0.8), 0.6)
for tb in (32.3, 32.5, 32.7, 32.9): add(tb, pop(), 0.35)
# ---------------- diplomacy, the pact ----------------
for tb in (33.62, 34.72, 35.5, 36.18): add(tb, whoosh(0.25, 400, 2200), 0.5, 0.4); add(tb + 0.25, M(ding(1318) * 0.7, thud(0.15, 150) * 0.6), 0.7)
add(38.3, M(ding(1760), pop()), 0.7); add(38.5, laugh(4, 190) * 0.8, 0.4); add(39.55, M(stinger() * 0.5, whoosh(0.3)), 0.6); add(39.7, bp(noise(1.0), 1800, 5500) * (np.sin(2 * np.pi * 5 * tt(1.0)) > 0) * 0.2, 0.6)
for tb in (41.1, 41.42, 41.74, 42.06): add(tb, stamp() * 1.3, 1.0)
add(42.5, M(tank_roll(1.7)), 0.7); add(42.6, jet_pass(1.7), 0.9); add(42.5, whoosh(0.4), 0.6)
# ---------------- NATO, expansion ----------------
add(44.25, crowd(2.0, 0.3), 0.35); add(44.75, paper(0.25), 0.6); add(46.42, stamp() * 1.4, 1.0); add(46.45, crowd(0.6, 1.0), 0.6)
for k in range(22): add(47.5 + k * 0.27, M(pop() * 0.7, tone(660 * 2 ** ((k % 12) / 12), 0.2, 16) * 0.22), 0.5, 0.5 * np.sin(k * 1.7))
steps(47.0, 53.3, 20, 0.22, 0, True); add(49.3, whoosh(1.0, 200, 1200), 0.4)
# ---------------- stand-off, crisis ----------------
add(53.52, bonk(), 0.8); add(53.6, fuse(1.8), 0.5); heartbeat(53.9, 3, 0.5); add(53.6, tank_roll(1.9) * 0.5, 0.5); add(55.5, siren(2.05), 0.45)
for k in range(8): tb = 55.55 + k * 0.17; add(tb, whoosh(0.8, 400, 2600) * 0.9, 0.5, 0.6 * (-1) ** k); add(tb + 1.15, boom(0.8) * 0.45, 0.6, -0.6 * (-1) ** k)
# ---------------- years later, parade ----------------
for k in range(6): add(57.95 + k * 0.157, M(paper(0.1), tick()), 0.6, 0.3)
add(57.65, thud(0.2, 160), 0.5)
for k in range(11): add(59.24 + k * 0.349 * 0.5 * 2 / 1.0, M(step(), step(), thud(0.12, 80) * 0.5), 0.55, -0.2)
add(59.3, tank_roll(3.4), 0.55); add(60.9, jet_pass(1.8), 0.9); add(61.0, cheer(1.7) * 0.7, 0.5)
# ---------------- contact ----------------
add(62.9, theremin(1.7, 330, 660), 0.7); add(63.55, bleep(1200), 0.5); add(64.0, ufo_hum(5.2), 0.55); add(64.64, whoosh(0.8, 100, 700) * 1.2, 0.7); add(65.05, theremin(1.1, 880, 440), 0.45); add(65.34, stinger() * 0.5, 0.5)
for k, f in enumerate((1200, 1600, 900, 1400, 1100)): add(66.6 + k * 0.09, bleep(f) * 0.8, 0.5, -0.3)
add(67.3, M(ding(1568), sparkle(0.9) * 0.6), 0.75); add(68.0, M(bleep(1500), np.concatenate([np.zeros(4000), bleep(1900)])) * 0.7, 0.4, -0.3); add(68.65, sweep(300, 1500, 0.6) * env(int(0.6 * SR), 0.05, 0.1) * 0.2, 0.7); add(69.16, whoosh(0.4, 300, 3000), 0.7)
# ---------------- council, victory ----------------
add(69.35, crowd(1.3, 0.3) * 0.7, 0.35); add(70.76, M(pop(), thud(0.2, 130)), 0.6); add(71.1, thud(0.15, 160), 0.6); add(71.5, thud(0.15, 160), 0.6)
for k in range(12): add(72.1 + k * 0.12, M(bleep(700 + k * 70) * 0.8, pop() * 0.3), 0.55, 0.6 * np.sin(k * 2.3))
add(73.76, ufo_hum(2.85) * 1.2, 0.7); add(73.76, whoosh(0.8, 80, 600) * 1.6, 0.8); add(74.0, boom(1.2) * 0.4, 0.6); add(75.0, whoosh(0.35), 0.8); add(75.5, M(stamp(), pop()), 1.0); add(75.52, cheer(1.1), 0.85); add(75.5, whimper(), 0.3, 0.2)
# ---------------- home ----------------
add(76.64, ufo_hum(0.6), 0.5); add(77.0, theremin(0.6, 500, 1400) * 0.7, 0.4); add(77.05, M(thud(0.25, 90)), 0.6); add(76.8, birds(1.6) * 0.8, 0.5); steps(77.12, 77.7, 3, 0.45, 0.0)
add(77.76, record_scratch(), 0.9); add(78.42, wind(4.8) * 0.8, 0.5); add(78.55, M(pop(), bleep(1046)), 0.4); add(79.3, whoosh(0.4, 500, 2600), 0.6); add(79.95, honk(420) * 0.8, 0.45, 0.3); add(80.3, laugh(4, 210) * 0.8, 0.4, 0.3)
add(81.35, tone(2200, 0.3, 14, (1, 2.4)) * 0.3, 0.5); add(81.86, M(clank(1500) * 0.8, tone(2600, 0.5, 9, (1, 2.4)) * 0.3), 0.7); add(82.05, clank(1700) * 0.3, 0.5)
# ---------------- mix with voice ----------------
import subprocess
sfx = np.stack([L, R], 1); mus = np.stack(MUS, 1); FX_GAIN = 0.75; FX_OUT = 0.75  # FX_GAIN goes into the compressor (which hides most of the cut on loud hits), FX_OUT is applied after it: what is heard of the effects x 0.75, music untouched
sfx_ref = sfx.copy(); sfx = mus + FX_GAIN * (sfx - mus); mus_c = mus.copy()
voice = np.zeros_like(sfx)
if len(sys.argv) > 2:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-f', 's16le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout
    v = np.frombuffer(raw, '<i2').reshape(-1, 2) / 32768.0; n = min(len(v), N); voice[:n] = v[:n]
    # duck sfx/music under speech
    e = np.abs(voice).mean(1); win = int(0.08 * SR); e = np.convolve(e, np.ones(win) / win, 'same'); e = e / (e.max() + 1e-9)
    duck = 1 - 0.45 * np.clip(e * 4, 0, 1)
    sfx *= duck[:, None]; mus_c *= duck[:, None]; sfx_ref *= duck[:, None]
    out = sys.argv[2]
else:
    out = sys.argv[1] if len(sys.argv) > 1 else 'sfx_sosed.wav'
pk = np.abs(sfx_ref).max(); nrm = np.abs(np.tanh(sfx_ref / (pk * 0.35))).max(); comp = lambda x: np.tanh(x / (pk * 0.35)) / nrm * 0.14; sfx_full = comp(sfx); mus_c = comp(mus_c); sfx = mus_c + FX_OUT * (sfx_full - mus_c); np.testing.assert_allclose((sfx - mus_c).std() / (sfx_full - mus_c).std(), FX_OUT)  # same compressor settings as before the FX cut, so the cut is not normalized away  # soft-compress so music/foley are not buried under the gunshots
vp = np.abs(voice).max() or 1; voice = voice / vp * 0.9
mx = np.tanh((sfx + voice) * 1.05)
mx[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
