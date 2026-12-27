# Sound for «Домашняя голограмма»: procedural SFX + soft music + voice-over mix. Usage: python3 sfx_hologram.py audio/hologram_voice.mp3 frames/hologram_mix.wav
import numpy as np, wave, sys
SR = 48000; DUR = 42.4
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

def shovel(): return M(dirt(0.22) * 0.9, clank(1400) * 0.12)
def slam(): return M(thud(0.35, 90) * 1.2, clank(380) * 0.35, lpf(noise(0.1), 1500) * np.exp(-tt(0.1) * 40) * 0.6)
def whistle(d): t = tt(d); f = np.geomspace(2600, 700, len(t)); ph = 2 * np.pi * np.cumsum(f) / SR; return np.sin(ph) * 0.25 * env(len(t), 0.1, 0.05) + hiss(d) * 0.3
def nuke(d=4.0):
    x = boom(d) * 1.0; t = tt(d); x += lpf(noise(d), 60) * 5 * np.exp(-t * 0.8) * env(len(t), 0.05, 0.5); return np.tanh(x * 1.2) * 0.95
def geiger(d, rate):
    x = np.zeros(int(SR * d)); r = np.random.RandomState(3); tc = 0.0
    while True:
        tc += r.exponential(1.0 / rate)
        if tc >= d - 0.01: break
        i = int(tc * SR); c = click(2000 + r.rand() * 1500) * (0.5 + 0.5 * r.rand()); x[i:i + len(c)] += c[:len(x) - i]
    return x * 0.6
def roller(d): t = tt(d); return bp(noise(d), 300, 2200) * (0.35 + 0.65 * np.abs(np.sin(2 * np.pi * 3.5 * t))) * env(len(t), 0.05, 0.1) * 0.45
def rewind(d): t = tt(d); f = 600 + 500 * np.sin(2 * np.pi * 9 * t); ph = 2 * np.pi * np.cumsum(f) / SR; return (np.sin(ph) * 0.15 + bp(noise(d), 1500, 6000) * 0.25 * (0.5 + 0.5 * np.sin(2 * np.pi * 18 * t))) * env(len(t), 0.03, 0.08)
def snore(d):
    t = tt(d); x = np.zeros(len(t)); per = 1.25
    for k in range(int(d / per) + 1):
        i = int(k * per * SR); n = int(0.55 * SR); s = lpf(noise(0.55), 260) * np.sin(np.pi * np.arange(n) / n) ** 2 * (1 + 0.6 * np.sin(2 * np.pi * 34 * np.arange(n) / SR)) * 1.6
        x[i:i + n] += s[:max(0, len(x) - i)]
    return x * 0.5
def radio_static(d): t = tt(d); return bp(noise(d), 1200, 5000) * 0.2 * env(len(t), 0.02, 0.1)
def buzz(d):
    t = tt(d); f = 210 + 25 * np.sin(2 * np.pi * 3.1 * t) + 15 * np.sin(2 * np.pi * 7.3 * t); ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sign(np.sin(ph)) * 0.5 + np.sin(2 * ph) * 0.3; x = bp(x, 300, 3000) * (0.6 + 0.4 * np.sin(2 * np.pi * 1.7 * t) ** 2); return x * 0.12 * env(len(t), 0.05, 0.2)
def fanfare():
    out = np.zeros(int(SR * 2.2))
    for k, (f, d0) in enumerate([(523.25, 0.0), (659.25, 0.15), (783.99, 0.3), (1046.5, 0.45)]):
        s = tone(f, 1.6 if k == 3 else 0.4, 2.0 if k == 3 else 5.0, (1, 2, 3, 4)) * 0.3; i = int(d0 * SR); out[i:i + len(s)] += s[:len(out) - i]
    return out



def crunch(): t = tt(0.14); return bp(noise(0.14), 600, 4500) * np.exp(-t * 30) * (0.6 + 0.4 * (rs.rand(len(t)) > 0.5)) * 0.8
def spread_snd(t0, t1, vol=0.5, gap=0.32):
    t = t0
    while t < t1 - 0.1: add(t, scrape(0.22) * 0.8, vol, 0.1); t += gap
def plop(): t = tt(0.25); return np.sin(2 * np.pi * np.cumsum(np.linspace(500, 160, len(t))) / SR) * np.exp(-t * 18) * 0.6 + lpf(noise(0.25), 800) * np.exp(-t * 30) * 0.4
def buzzer(): t = tt(0.45); ph = 2 * np.pi * 140 * t; return lpf(np.sign(np.sin(ph)) * 0.5 + np.sin(2 * ph) * 0.3, 1500) * env(len(t), 0.01, 0.1) * 0.5
def stamp(): return M(thud(0.3, 80) * 1.2, bp(noise(0.08), 300, 3000) * np.exp(-tt(0.08) * 50))
def sting(): return M(tone(146.8, 1.6, 1.5, (1, 2, 3, 4)) * 0.35, tone(155.6, 1.6, 1.5, (1, 2, 3)) * 0.3, tone(293.7, 1.2, 2, (1, 2)) * 0.2)


def ting(): return M(tone(3520, 1.2, 4, (1, 2.4, 3.9)) * 0.35, tone(5274, 0.8, 6) * 0.15)
def heel(): return M(thud(0.12, 220) * 0.7, click(1800) * 0.5)
def drip(): t = tt(0.2); return np.sin(2 * np.pi * np.cumsum(np.linspace(1400, 600, len(t))) / SR) * np.exp(-t * 25) * 0.4
MUS = [np.zeros(N), np.zeros(N)]
# ---------------- music: игривое пиццикато → в темноте мягкие «подводные» арпеджио → финал ----------------
def music():
    global L, R
    sl, sr = L, R; L, R = MUS
    e = 60 / 116 / 2
    A = [261.63, 329.63, 392.0, 329.63, 293.66, 349.23, 440.0, 349.23]; B = [220.0, 261.63, 329.63, 261.63, 246.94, 293.66, 392.0, 293.66]
    Dk = [220.0, 329.63, 440.0, 523.25, 659.26, 523.25, 440.0, 329.63]; Cz = [261.63, 329.63, 392.0, 523.25, 349.23, 440.0, 523.25, 440.0]
    t = 0.72; k = 0
    while t < DUR - 1.0:
        if 28.5 < t < 29.7: k += 1; t += e; continue
        dark = 29.7 <= t < 35.6; seq = Dk if dark else Cz if t >= 35.6 else (A if (k // 16) % 2 == 0 else B)
        if dark: add(t, tone(seq[k % 8] * 2, 1.4, 3.2, (1, 2)) * 0.09, 1.0, -0.4 if k % 2 else 0.4)
        else: add(t, pluck(seq[k % 8], 0.6, 0.12), 1.0, -0.25 if k % 2 else 0.25)
        if k % 8 == 0: add(t, tone(seq[0] / 2, 1.6, 1.2, (1, 2)) * 0.13, 1.0)
        if k % 2 == 1 and not dark: add(t, hp(noise(0.05), 5000) * np.exp(-tt(0.05) * 70) * 0.16, 1.0, 0.3)
        k += 1; t += e
    add(29.6, choir(6.0, (220.0, 329.63, 440.0, 659.26)) * 0.35, 1.0); add(41.0, harp([261.63, 329.63, 392.0, 523.25, 659.26, 783.99]), 0.5)
    L, R = sl, sr
music()
def marker(d): t = tt(d); return bp(noise(d), 1800, 5200) * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * t)) * env(len(t), 0.02, 0.05) * 0.4 + squeak_line(d)
def squeak_line(d): t = tt(d); f = 1500 + 260 * np.sin(2 * np.pi * 3.1 * t); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.05, 0.08) * 0.03
def snip(): return M(hp(noise(0.09), 2500) * np.exp(-tt(0.09) * 40) * 0.5, np.concatenate([np.zeros(int(0.045 * SR)), click(3600) * 0.6, clank(2600)[:int(0.1 * SR)] * 0.15]))
def tape(d): t = tt(d); return bp(noise(d), 900, 7000) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 95 * t))) * env(len(t), 0.01, 0.03) * 0.5
def brushs(d): t = tt(d); return bp(noise(d), 500, 3200) * np.abs(np.sin(17 * t)) ** 0.7 * env(len(t), 0.05, 0.1) * 0.4
def carton(): return M(thud(0.4, 85), lpf(noise(0.25), 1400) * np.exp(-tt(0.25) * 20) * 0.8)
def bubble(f=420): return sweep(f, f * 2.4, 0.11) * env(int(0.11 * SR), 0.01, 0.05) * 0.3
# тизер
add(0.0, sparkle(0.7) * 0.6, 0.7); add(0.05, bubble(380), 0.8, -0.3); add(0.3, bubble(520), 0.8, 0.3); add(0.55, whoosh(0.35), 0.7)
# упаковка, трапеции
add(0.78, paper(0.35), 0.8); add(1.24, click(1300), 0.6); add(1.05, whoosh(0.25, 600, 3000), 0.4, 0.4)
for i, a in enumerate((1.35, 1.85, 2.35, 2.85)): add(a, marker(0.46), 0.9, -0.3 if i % 2 == 0 else 0.3); add(a + 0.4, pop(), 0.35)
for a in (3.56, 3.7, 3.85, 3.99, 4.12, 4.25, 4.38, 4.51): add(a, snip(), 0.9, 0.1)
# соединить, скотч, сложить
add(4.75, whoosh(0.4), 0.5); add(4.8, whoosh(0.4, 200, 1500), 0.4, -0.6)
for i in range(4): add(5.34 + i * 0.1, click(1500 + i * 180), 0.6, -0.3 + 0.2 * i)
for a in (5.95, 6.28, 6.61, 7.66): add(a, tape(0.3), 0.9, 0.1); add(a + 0.28, click(2200), 0.35)
add(7.0, whoosh(0.6, 250, 1800), 0.7); add(7.6, M(click(1200), thud(0.2, 160) * 0.4), 0.8); add(8.35, ding(1568), 0.45)
# коробка
add(9.3, whoosh(0.4), 0.5); add(9.75, whistle(0.5) * 0.4 if len(whistle(0.5)) else whoosh(0.5), 0.3); add(10.3, carton(), 1.2); add(11.25, whoosh(0.6, 150, 900), 0.6); add(11.85, carton(), 1.2)
add(11.8, clank(500) * 0.4, 0.5, 0.4); add(12.3, brushs(1.45), 1.1)
# сравнение и доска
add(13.92, whoosh(0.3), 0.6); add(14.9, buzzer() * 0.4, 0.35, -0.1); add(15.6, ding(1318), 0.5, 0.1); add(15.62, sparkle(0.6) * 0.5, 0.5); add(16.4, whoosh(0.3), 0.5)
for i in range(4): add(16.75 + i * 0.25, M(scrape(0.14), knock() * 0.4), 0.8, 0.0)
add(17.62, stamp() * 0.7, 0.6)
# телефон
add(18.0, whoosh(0.4), 0.6); add(18.38, thud(0.2, 140) * 0.7, 0.7); add(18.5, bleep(880), 0.4); add(19.28, click(1800), 0.8)
for i in range(4): add(19.75 + i * 0.36, bubble(360 + i * 90), 1.0, (0, 0.4, 0, -0.4)[i])
for i in range(9): add(22.0 + i * 0.12, bleep(520 + i * 70) * 0.5, 0.3)
add(23.1, ding(1760), 0.4)
# в коробку, пирамида
add(23.6, whoosh(0.9, 250, 1800), 0.6); add(24.58, thud(0.25, 110), 0.9); add(26.35, whoosh(0.8, 300, 2200), 0.5); add(27.05, whoosh(0.6, 500, 3000), 0.5); add(28.08, M(click(1700), ting() * 0.4), 0.8)
# свет
add(28.5, whoosh(0.2), 0.4); add(29.16, M(click(900) * 1.6, thud(0.12, 200) * 0.6), 1.3); add(29.25, sweep(180, 60, 0.6) * env(int(0.6 * SR), 0.02, 0.4) * 0.3, 0.8); add(29.65, sparkle(0.9) * 0.5, 0.6)
add(31.75, zap() * 0.3, 0.3); add(32.1, bleep(988), 0.4); add(32.45, pop(), 0.5)
for a, f in ((33.6, 340), (33.95, 460), (34.3, 380), (34.75, 520), (35.1, 420)): add(a, bubble(f), 0.8, np.sin(a * 5) * 0.5)
# финал
add(35.66, M(pop(), hp(noise(0.3), 1500) * np.exp(-tt(0.3) * 14) * 0.6), 0.9, -0.5); add(35.72, pop(), 0.9, 0.5); add(35.7, fanfare() * 0.7, 0.55); add(37.05, pop(), 0.5, -0.3); add(38.2, pop(), 0.5, 0.3); add(39.32, whoosh(0.3), 0.5); add(39.72, M(ding(1046), ding(1318), ding(1568)) * 0.6, 0.6); add(40.2, sparkle(1.2) * 0.5, 0.6)
# ---------------- mix with voice ----------------
import subprocess
sfx = np.stack([L, R], 1); mus = np.stack(MUS, 1); FX_GAIN = 0.75  # all sound effects 25% quieter, music untouched
sfx_ref = sfx.copy(); sfx = mus + FX_GAIN * (sfx - mus)
voice = np.zeros_like(sfx)
if len(sys.argv) > 2:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-f', 's16le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout
    v = np.frombuffer(raw, '<i2').reshape(-1, 2) / 32768.0; n = min(len(v), N); voice[:n] = v[:n]
    # duck sfx/music under speech
    e = np.abs(voice).mean(1); win = int(0.08 * SR); e = np.convolve(e, np.ones(win) / win, 'same'); e = e / (e.max() + 1e-9)
    duck = 1 - 0.45 * np.clip(e * 4, 0, 1)
    sfx *= duck[:, None]; sfx_ref *= duck[:, None]
    out = sys.argv[2]
else:
    out = sys.argv[1] if len(sys.argv) > 1 else 'sfx_hologram.wav'
pk = np.abs(sfx_ref).max(); nrm = np.abs(np.tanh(sfx_ref / (pk * 0.35))).max(); sfx = np.tanh(sfx / (pk * 0.35)) / nrm * 0.14  # same compressor settings as before the FX cut, so the cut is not normalized away  # soft-compress so music/foley are not buried under the gunshots
vp = np.abs(voice).max() or 1; voice = voice / vp * 0.9
mx = np.tanh((sfx + voice) * 1.05)
mx[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
