# Sound for «Ты останавливаешь время»: procedural SFX + soft music + voice-over mix. Usage: python3 sfx_timestop.py audio/timestop_voice.mp3 frames/timestop_mix.wav
import numpy as np, wave, sys
SR = 48000; DUR = 47.0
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
def snowpoof(): return M(lpf(noise(0.6), 900) * np.exp(-tt(0.6) * 7) * 1.4, thud(0.4, 80) * 0.8, bp(noise(0.3), 1500, 6000) * np.exp(-tt(0.3) * 14) * 0.4)
def stab(): return M(bp(noise(0.12), 400, 3000) * np.exp(-tt(0.12) * 30), thud(0.15, 160) * 0.5)
def clink(): return M(tone(2900, 0.9, 5, (1, 2.4, 4.1)) * 0.5, tone(4300, 0.6, 7) * 0.3, click(3800) * 0.6)
def pour(d): t = tt(d); return (bp(noise(d), 300, 2500) * (0.6 + 0.4 * np.sin(2 * np.pi * 7 * t)) * 0.4 + lpf(noise(d), 500) * 0.2) * env(len(t), 0.08, 0.2)
def freeze(d):  # crackling ice growth
    t = tt(d); return crackle(d) * 0.4 + hp(noise(d), 5000) * 0.05 * env(len(t), 0.3, 0.3)
def owl():
    out = np.zeros(int(SR * 1.2))
    for k, (t0, d) in enumerate([(0, 0.25), (0.45, 0.5)]):
        t = tt(d); f = 420 * (1 - 0.08 * t / d); s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** 2 * 0.25; i = int(t0 * SR); out[i:i + len(s)] += s
    return out
def rooster(): t = tt(0.9); f = 520 + 380 * np.sin(np.pi * np.clip(t / 0.9, 0, 1)) ** 0.5 * (1 - t); ph = 2 * np.pi * np.cumsum(f) / SR; x = (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.3 * np.sin(3 * ph)) * env(len(t), 0.03, 0.2); return bp(x, 400, 3500) * 0.25


# ---------------- time-stop specific ----------------
FZ = [(0.85, 0.95, 5.1), (7.7, 7.85, 9.85), (11.5, 11.6, 14.4), (18.45, 18.55, 27.25), (29.9, 30.0, 31.45), (34.15, 34.25, 36.55), (36.85, 36.95, 38.3), (38.7, 38.8, 40.55), (45.25, 45.35, 99)]
def frozen(t): return any(s <= t < e for _, s, e in FZ)
def vwoom():  # time freezes: pitch dive + sub hit + shimmer tail
    d = 1.4; t = tt(d)
    dive = sweep(1400, 60, 0.7) * env(int(0.7 * SR), 0.005, 0.3) * 0.5
    sub = np.sin(2 * np.pi * 42 * t) * np.exp(-t * 3) * 0.9
    air = bp(noise(d), 200, 3000) * np.exp(-t * 4) * 0.5; air[:int(0.02 * SR)] *= np.linspace(0, 1, int(0.02 * SR))
    shim = M(tone(2637, 1.2, 2.2) * 0.12, tone(3520, 1.0, 2.6) * 0.1)
    return np.tanh(M(dive, sub, air, shim) * 1.3)
def unfreeze():  # time resumes: reverse-ish rise + pop
    d = 0.55; t = tt(d); r = sweep(80, 1600, d) * (t / d) ** 2 * 0.45
    sw = bp(noise(d), 300, 4000) * (t / d) ** 3 * 0.7
    return M(r, sw, np.zeros(int(0.05 * SR)))
def clocktick(hi=True): return M(tone(3100 if hi else 2500, 0.05, 90) * 0.35, hp(noise(0.02), 3000) * np.exp(-tt(0.02) * 300) * 0.4)
def alarm(d):
    t = tt(d); g = (np.sin(2 * np.pi * 16 * t) > 0) * 1.0; return (np.sin(2 * np.pi * 2300 * t) + 0.5 * np.sin(2 * np.pi * 3400 * t)) * g * 0.18 * env(len(t), 0.005, 0.05)
def splash(): d = 1.0; t = tt(d); return M(lpf(noise(d), 1500) * np.exp(-t * 4) * 1.2, bp(noise(d), 2000, 8000) * np.exp(-t * 6) * 0.6, thud(0.3, 90) * 0.5)
def flap(n=6):
    out = np.zeros(int(SR * (n * 0.07 + 0.2)))
    for k in range(n): s = bp(noise(0.05), 500, 3000) * np.exp(-tt(0.05) * 50) * 0.6; i = int(k * 0.07 * SR); out[i:i + len(s)] += s
    return out
def coo(): t = tt(0.5); f = 330 * (1 + 0.12 * np.sin(np.pi * t / 0.5)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / 0.5) ** 2 * (0.6 + 0.4 * np.sin(2 * np.pi * 22 * t)) * 0.12
def chalk(d): t = tt(d); return bp(noise(d), 2500, 8000) * (0.4 + 0.6 * (np.sin(2 * np.pi * 6 * t) > 0)) * env(len(t), 0.02, 0.05) * 0.3
def beep(): return tone(1760, 0.14, 8, (1, 3)) * 0.35
def coins(n=8):
    out = np.zeros(int(SR * (n * 0.06 + 0.6)))
    for k in range(n): s = tone(2600 + rs.rand() * 1800, 0.4, 12, (1, 2.7)) * 0.2; i = int(k * 0.06 * SR); out[i:i + len(s)] += s
    return out
def roar(d):
    t = tt(d); rpm = 1 + 2.5 * (1 - np.exp(-t * 2.5)) + 0.4 * np.sin(2 * np.pi * 1.3 * t); return engine(d, rpm) * 1.6 * env(len(t), 0.05, 0.3)
def horn(d=0.5): t = tt(d); return (np.sign(np.sin(2 * np.pi * 400 * t)) * 0.5 + np.sign(np.sin(2 * np.pi * 500 * t)) * 0.5) * 0.12 * env(len(t), 0.01, 0.05)
def skid(d=0.8): t = tt(d); f = 1100 + 200 * np.sin(2 * np.pi * 7 * t); return (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.15 + bp(noise(d), 1500, 5000) * 0.3) * env(len(t), 0.02, 0.2)
def cheer(d):
    t = tt(d); x = np.zeros(len(t))
    for k in range(10): x += bp(noise(d), 500 + k * 150, 900 + k * 220) * (0.6 + 0.4 * np.sin(2 * np.pi * (2 + rs.rand() * 3) * t + rs.rand() * 6))
    return x * 0.12 * env(len(t), 0.25, 0.8)
def clap(d):
    x = np.zeros(int(SR * d))
    for k in range(int(d * 30)): i = rs.randint(0, len(x) - 3000); s = bp(noise(0.03), 800, 5000) * np.exp(-tt(0.03) * 120) * rs.rand(); x[i:i + len(s)] += s
    return x * 0.4 * env(len(x), 0.2, 0.6)
def evil(): return M(tone(110, 1.6, 1.2, (1, 2, 3)) * 0.4, tone(116.5, 1.6, 1.2, (1, 2)) * 0.3, sweep(300, 90, 1.0) * env(int(SR), 0.01, 0.4) * 0.15)
def rope(d=0.5): t = tt(d); return bp(noise(d), 400, 2500) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * t)) * np.sin(np.pi * t / d) * 0.5

# ---------------- music (quiet pizzicato, dips while time is stopped) ----------------
MUS = np.zeros((N, 2))
def music():
    global L, R
    L0, R0 = L.copy(), R.copy(); L[:] = 0; R[:] = 0
    bpm = 132; e = 60 / bpm / 2
    Hk = [220.0, 261.63, 329.63, 261.63, 246.94, 293.66, 349.23, 293.66]   # hook / mystery
    A = [261.63, 329.63, 392.0, 329.63, 293.66, 349.23, 440.0, 349.23]    # playful
    Ev = [220.0, 261.63, 311.13, 261.63, 207.65, 246.94, 311.13, 246.94]  # sneaky / evil
    Sd = [196.0, 233.08, 293.66, 233.08, 174.61, 207.65, 261.63, 207.65]  # shame
    Hr = [261.63, 329.63, 392.0, 523.25, 349.23, 440.0, 523.25, 440.0]    # hero
    t = 0.0; k = 0
    while t < DUR - 0.5:
        seq = Hk if t < 5.4 else A if t < 16.2 else Ev if t < 27.3 else Sd if t < 31.5 else Hr
        add(t, pluck(seq[k % 8], 0.6, 0.12), 1.0, -0.25 if k % 2 else 0.25)
        if k % 8 == 0: add(t, tone(seq[0] / 2, 1.5, 1.3, (1, 2)) * 0.13, 1.0)
        if k % 2 == 1 and not 27.3 < t < 31.5: add(t, hp(noise(0.05), 5000) * np.exp(-tt(0.05) * 70) * 0.18, 1.0, 0.3)
        if t > 41.2 and k % 4 == 2: add(t, tone(seq[k % 8] * 2, 0.8, 3, (1, 2.01)) * 0.05, 1.0, 0.4)
        k += 1; t += e
    g = np.ones(N); ts = np.arange(N) / SR
    for p, s, e2 in FZ: g[(ts >= s) & (ts < e2)] = 0.35
    g = np.convolve(g, np.ones(int(0.1 * SR)) / int(0.1 * SR), 'same')
    m = np.stack([L * g, R * g], 1); L[:] = L0; R[:] = R0; return m
MUS = music()

# ---------------- ticking while frozen ----------------
for p, s, e in FZ:
    t = s + 0.25; k = 0
    while t < min(e, DUR) - 0.1: add(t, clocktick(k % 2 == 0), 0.35, 0.2); t += 0.5; k += 1
    add(p - 0.02, vwoom(), 1.0)
    if e < DUR: add(e - 0.45, unfreeze(), 0.8)

# ---------------- ambience ----------------
add(0.0, M(lpf(noise(0.9), 400) * 0.15), 0.6)
add(5.1, M(lpf(noise(0.8), 400) * 0.12 * env(int(0.8 * SR), 0.1, 0.4)), 0.6)
add(15.3, wind(2.6) * 0.5, 0.4); add(27.4, wind(2.4) * 0.5, 0.4); add(31.5, birds(2.6), 0.4)
add(41.3, birds(3.0), 0.3)

# ---------------- events ----------------
# opener: car rushes into the puddle, pigeons, freeze right before the splash hits
add(0.0, roar(0.85) * 0.7, 0.7, -0.4); add(0.3, whoosh(0.5, 200, 1800), 0.7, -0.2); add(0.55, horn(0.25), 0.4, -0.3)
add(0.2, flap(8), 0.6, 0.4); add(0.4, coo(), 0.5, 0.5)
add(0.62, splash(), 0.9, 0.1)
add(1.0, M(sparkle(1.2) * 0.6), 0.4)
for k in range(5): add(2.2 + k * 0.4, step(soft=True), 0.4, 0.2)
add(3.4, M(pop(), whoosh(0.2, 600, 3000)), 0.5); add(4.0, gulp(), 0.6); add(4.4, gulp(), 0.5)
add(5.05, splash(), 0.8); add(5.15, M(thud(0.4, 80), lpf(noise(0.3), 800) * np.exp(-tt(0.3) * 10)), 0.8)
add(5.2, flap(10), 0.6, 0.4); add(5.35, M(tone(330, 0.3, 6) * 0.25, tone(262, 0.4, 6) * 0.25), 0.5)  # "huh?"
add(5.6, whoosh(0.45, 300, 3000), 0.8)
# bedroom: alarm, freeze, snore, +10h
add(6.9, alarm(0.8), 0.7, -0.3); add(9.85, alarm(0.6), 0.5, -0.3)
add(8.0, snore(1.8), 0.9); add(9.55, M(sparkle(0.6), ding(1568) * 0.4), 0.5)
add(10.2, whoosh(0.45, 300, 3000), 0.8)
# classroom: chalk, boredom, pages, 5+
add(10.6, chalk(0.5), 0.4, -0.4); add(11.0, M(tone(196, 0.8, 2, (1, 2)) * 0.2), 0.4)
for k in range(10): add(12.1 + k * 0.14, paper(0.14), 0.8, (k % 3 - 1) * 0.3)
add(13.4, M(sparkle(0.6), ding(1760) * 0.3), 0.5)
add(14.5, M(tone(523, 0.2, 6) * 0.3, tone(659, 0.2, 6) * 0.3, tone(784, 0.5, 4) * 0.3), 0.6)
add(14.85, M(pop(), ding(2093) * 0.4), 0.6)
add(15.2, whoosh(0.45, 300, 3000), 0.7)
# evil turn
add(16.3, evil(), 0.7); add(17.5, laugh(6, 220), 0.6, 0.1)
# shop + spree
add(18.3, M(tone(2000, 0.12, 20) * 0.2), 0.3)  # shop door chime
add(19.2, M(whoosh(0.2, 800, 4000), click(2600)), 0.6); add(19.45, M(paper(0.15)), 0.6)
add(21.0, roller(1.6), 0.8, -0.2); add(21.3, roller(1.4), 0.6, 0.2); add(21.7, roller(1.2), 0.5, 0.4)
add(22.2, M(clank(2400) * 0.2), 0.4); add(22.5, M(pop(), tone(988, 0.2, 10) * 0.2), 0.5); add(22.8, M(pop(), tone(1175, 0.2, 10) * 0.2), 0.5)
add(23.4, beep(), 0.6); add(23.6, beep(), 0.6); add(23.75, cash(), 0.7)
add(23.9, whoosh(0.4, 300, 2500), 0.7); add(24.3, M(thud(0.3, 110) * 0.8), 0.6)
add(24.5, roar(1.4), 1.0, 0.1); add(24.9, whoosh(0.6, 200, 1600), 0.7)
add(25.6, M(metal_snap(), clank(380) * 0.4), 0.6); add(25.8, coins(14), 0.7); add(26.0, cash(), 0.6)
add(26.4, roar(0.9), 0.8, -0.2); add(26.5, coins(6), 0.5); add(26.85, M(bleep(1500), bleep(1900)), 0.5); add(27.0, coins(6), 0.5)
add(27.3, siren2(1.8), 0.4, 0.5)
# shame, rewind
add(27.9, trombone([(392.0, 0.35), (370.0, 0.35), (349.2, 0.35), (329.6, 1.0)]), 0.6)
add(28.4, M(rainloop(1.5) * 0.6), 0.4)
add(30.0, rewind(1.4), 0.7); add(31.35, M(sparkle(0.6), ding(1318) * 0.3), 0.5)
# hero transformation
add(31.6, whoosh(0.4, 300, 2500), 0.6); add(32.4, M(whoosh(0.35, 400, 3000), sparkle(0.8)), 0.6); add(32.6, M(ding(1568) * 0.4, click(3000)), 0.5)
add(33.2, fanfare(), 0.6)
# fire rescue
add(33.9, crackle(0.4), 0.8); add(36.55, crackle(1.4), 0.6)
add(34.6, M(rumble(0.6) * 0.3), 0.3)
add(34.9, whoosh(0.4, 300, 2500), 0.7); add(35.5, whoosh(0.5, 200, 2000), 0.7); add(36.0, M(thud(0.3, 100)), 0.7)
add(36.3, M(stab(), sparkle(0.6)), 0.6)
# bank robbers
add(37.1, rope(0.6), 0.8); add(37.6, rope(0.6), 0.7, 0.3); add(38.35, M(thud(0.4, 90), thud(0.3, 70) * 0.8), 0.9); add(38.5, M(clank(900) * 0.3), 0.5)
# crosswalk
add(38.45, horn(0.3), 0.6, -0.3); add(38.55, skid(0.25), 0.6, -0.3)
add(39.0, whoosh(0.4, 300, 2500), 0.6)
add(40.55, skid(0.9), 0.7, -0.2); add(40.6, whoosh(0.7, 200, 1800), 0.8); add(40.65, horn(0.4), 0.5, -0.2)
add(40.9, M(tone(392, 0.25, 6) * 0.25, tone(330, 0.35, 6) * 0.25), 0.5)
# new superhero!
add(41.3, fanfare(), 0.9); add(41.3, cheer(3.6), 0.9); add(41.4, clap(3.2), 0.7)
for i in range(8): add(41.35 + i * 0.09, pop(), 0.4, -0.6 + (i % 5) * 0.3)
add(43.2, M(tone(523, 0.15, 8) * 0.3, tone(698, 0.25, 6) * 0.3), 0.4)
add(44.3, M(pop(), tone(1046, 0.2, 10) * 0.3), 0.6)

# ---------------- mix with voice ----------------
import subprocess
sfx = np.stack([L, R], 1) + MUS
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
    out = sys.argv[1] if len(sys.argv) > 1 else 'sfx_timestop.wav'
pk = np.abs(sfx).max(); sfx = sfx / pk * 0.14
vp = np.abs(voice).max() or 1; voice = voice / vp * 0.9
mx = np.tanh((sfx + voice) * 1.05)
mx[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
