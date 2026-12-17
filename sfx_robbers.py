# Sound for «Грабители»: procedural SFX + soft music + voice-over mix. Usage: python3 sfx_robbers.py audio/robbers_voice.mp3 frames/robbers_mix.wav
import numpy as np, wave, sys
SR = 48000; DUR = 46.0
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

def tv_game(d):  # музыка игры из телевизора: глухая восьмибитная петля
    t = tt(d); f = np.array([392, 523, 659, 523, 440, 587, 698, 587])[(t * 6).astype(int) % 8]; ph = 2 * np.pi * np.cumsum(f) / SR
    return lpf(np.sign(np.sin(ph)), 1400) * 0.12 * env(len(t), 0.1, 0.3) + lpf(noise(d), 200) * 0.05 * (np.sin(2 * np.pi * 2 * t) > 0.6)
def rewind(d): t = tt(d); f = 600 + 900 * np.abs(np.sin(2 * np.pi * 7 * t)); return (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.15 + bp(noise(d), 1200, 6000) * 0.35) * env(len(t), 0.02, 0.05)
def growl(d=0.9): t = tt(d); f = 70 + 25 * np.sin(2 * np.pi * 3 * t); return lpf(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)), 300) * env(len(t), 0.1, 0.3) * 0.5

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


# ---------------- music: тихое новогоднее пиццикато + бубенцы (своя мелодия) ----------------
def bells(): t = tt(0.25); return (hp(noise(0.25), 6000) * np.exp(-t * 22) * 0.5 + tone(5200, 0.25, 20) * 0.15 + tone(6900, 0.25, 26) * 0.1)
def music():
    bpm = 128; e = 60 / bpm / 2
    A = [392.0, 329.63, 392.0, 523.25, 440.0, 392.0, 349.23, 329.63]   # праздничная
    Bq = [220.0, 261.63, 311.13, 261.63, 207.65, 246.94, 293.66, 246.94]  # крадущаяся (грабители)
    Fn = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 698.46]  # финал
    t = 0.0; k = 0
    while t < DUR - 0.3:
        if 3.55 < t < 4.1: k += 1; t += e; continue
        seq = Fn if t > 40.8 else (Bq if (7.4 < t < 9.0 or 17.9 < t < 21.9 or 32.1 < t < 36.7) else A)
        add(t, pluck(seq[k % 8], 0.6, 0.12), 1.0, -0.25 if k % 2 else 0.25)
        if k % 8 == 0: add(t, tone(seq[0] / 2, 1.5, 1.3, (1, 2)) * 0.13, 1.0)
        if k % 2 == 1 and seq is not Bq: add(t, bells(), 0.55, 0.3)
        k += 1; t += e
music()
def wind_amb(d): return wind(d) * 0.35
add(0.0, wind_amb(DUR), 0.6, 0.0)
def boing(): t = tt(0.5); f = 180 + 120 * np.exp(-t * 6) * np.sin(2 * np.pi * 12 * t); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5) * 0.5
def slip_s(): return M(sweep(400, 1800, 0.35) * env(int(0.35 * SR), 0.01, 0.1) * 0.25, whoosh(0.4, 600, 4000) * 0.6)
def squelch(): t = tt(0.35); return M(lpf(noise(0.35), 700) * (0.5 + 0.5 * np.sin(2 * np.pi * 25 * t)) * np.exp(-t * 6) * 0.8, gulp() * 0.6)
def pour(d): t = tt(d); return (bp(noise(d), 500, 3000) * 0.4 + gush_loop(d) * 0.2) * env(len(t), 0.1, 0.3)
def glass(): return M(tone(3500, 0.3, 18, (1, 1.6)) * 0.25, hp(noise(0.25), 4000) * np.exp(-tt(0.25) * 20) * 0.5)
def paint_can_hit(): return M(clank(620) * 0.9, thud(0.4, 80) * 1.1, splat_s() * 0.8)
def dial(digits):
    f = {'1': (697, 1209), '0': (941, 1336), '2': (697, 1336)}; out = np.zeros(int(SR * (len(digits) * 0.22 + 0.2)))
    for k, d in enumerate(digits): a, b = f[d]; t = tt(0.15); s = (np.sin(2 * np.pi * a * t) + np.sin(2 * np.pi * b * t)) * 0.12 * env(len(t), 0.005, 0.02); i = int(k * 0.22 * SR); out[i:i + len(s)] += s
    return out
def ringback(d): t = tt(d); return np.sin(2 * np.pi * 425 * t) * (np.sin(2 * np.pi * 0.5 * t) > 0) * 0.08 * env(len(t), 0.02, 0.05)

# ---------------- events (времена = robbers.js) ----------------
# хук: шаги, банка, БАМ, смех мальчика
steps(0.0, 0.4, 3, 0.4, 0.3, True); add(0.1, whoosh(0.4, 300, 2500), 0.7, -0.3)
add(0.44, paint_can_hit(), 1.0, 0.2); add(0.5, boing(), 0.5, 0.2); add(0.56, paint_can_hit() * 0.7, 0.8, 0.3)
add(0.95, M(thud(0.4, 70), lpf(noise(0.2), 900) * np.exp(-tt(0.2) * 15)), 0.8, 0.2); add(1.2, whoosh(0.5, 200, 2500), 0.6)
add(1.4, laugh(5, 420), 0.5, -0.3); add(1.7, sparkle(0.8), 0.4)
add(2.6, M(harp([523, 659, 784, 1046], 0.05)), 0.5); add(3.4, M(ding(1568) * 0.5, bells()), 0.6)
add(3.55, rewind(0.5), 0.9)
# лёд
add(4.4, pour(2.6), 0.8, 0.3); add(6.9, M(sparkle(1.0), ice()), 0.7, 0.3)
steps(7.45, 7.9, 3, 0.5, 0.4); add(7.9, slip_s(), 0.9, 0.3); add(8.32, M(thud(0.5, 60) * 1.2, ice() * 0.6), 1.0, 0.3); add(8.4, M(tone(1568, 0.6, 3), tone(1318, 0.6, 3)) * 0.4, 0.5); add(8.4, laugh(4, 330), 0.4, 0.5)
# утюг
add(9.3, whoosh(0.4, 300, 2500), 0.5); add(9.9, M(metal_snap(), clank(1500) * 0.3), 0.6, 0.3); add(10.2, sizzle(2.0), 0.7, 0.3)
add(12.4, whoosh(0.4, 300, 2500), 0.5); steps(12.32, 12.62, 2, 0.4, 0.3); add(12.75, M(sizzle(0.8) * 1.6, hiss(0.6)), 0.9, 0.3)
add(13.42, M(boing(), whoosh(0.3, 500, 3000)), 0.8, 0.3); add(13.66, trombone([(311, 0.18), (294, 0.18), (277, 0.18), (247, 0.5)]), 0.5)
steps(14.2, 15.4, 8, 0.4, 0.5)
# смола
add(15.75, whoosh(0.4, 300, 2500), 0.5); add(16.0, glug(1.8), 0.8, -0.3)
steps(17.4, 18.7, 7, 0.5, -0.4)
for k in range(5): add(18.75 + k * 0.18, squelch(), 0.7, -0.4)
for k in range(5): add(19.3 + k * 0.18, squelch(), 0.6, -0.3)
add(19.65, M(pop(), squelch()), 0.9, -0.4); add(20.25, M(pop(), squelch()), 0.9, -0.4)
steps(19.75, 21.3, 8, 0.25, -0.4, True); add(21.05, creak(0.5, 180), 0.6, -0.5)
add(21.4, M(harp([392, 330, 262], 0.08)), 0.4)
# гвоздь
add(22.0, whoosh(0.4, 300, 2500), 0.5); steps(21.9, 22.95, 7, 0.4, 0.2, True)
for k in range(8): add(23.6 + k * 0.143, M(clank(2200) * 0.4, click(3000) * 0.5), 0.7, 0.2)
add(24.45, ding(1760) * 0.4, 0.4)
# окно, игрушки
add(25.1, whoosh(0.4, 300, 2500), 0.5); steps(25.0, 26.0, 6, 0.4, -0.5)
add(26.3, scrape(1.0), 0.5, -0.5); add(27.5, whoosh(0.3, 300, 2500), 0.4)
for k in range(10): add(28.1 + k * 0.11 + rs.rand() * 0.03, glass(), 0.6, -0.3)
# без ботинок
add(29.85, whoosh(0.4, 300, 2500), 0.5); steps(29.45, 30.12, 5, 0.3, 0.3, True)
add(30.15, M(boing(), tone(988, 0.15, 8) * 0.3), 0.9, 0.3); add(30.2, trombone([(330, 0.12), (247, 0.4)]), 0.5)
add(30.95, whoosh(0.3, 300, 2500), 0.5); add(31.2, M(glass(), glass() * 0.6, thud(0.3, 90)), 0.8, -0.3)
for k in range(5): add(31.35 + k * 0.17, glass() * 0.6, 0.6, -0.3)
# банки
add(32.3, whoosh(0.4, 300, 2500), 0.5); add(32.6, growl(0.9), 0.6, 0.3); add(34.3, whoosh(0.4, 300, 2500), 0.5)
add(34.5, M(creak(0.4, 300), knock()), 0.5); add(35.3, M(clank(900) * 0.5, clank(1100) * 0.4), 0.5)
steps(36.2, 37.0, 5, 0.45, 0.3); add(36.65, whoosh(0.45, 200, 1800), 0.9)
add(37.0, paint_can_hit(), 1.1, 0.2); add(37.12, paint_can_hit() * 0.8, 1.0, 0.35); add(37.05, boing(), 0.6, 0.2)
add(37.45, M(thud(0.5, 60), lpf(noise(0.3), 900) * np.exp(-tt(0.3) * 15)), 1.0, 0.25); add(37.55, thud(0.5, 55) * 0.8, 0.9, 0.35)
add(37.5, laugh(5, 420), 0.45, -0.3); add(37.7, M(tone(1568, 0.8, 3), tone(1318, 0.8, 3), tone(1760, 0.8, 3)) * 0.3, 0.5)
# полиция
add(38.6, whoosh(0.4, 300, 2500), 0.5); add(39.3, dial('102'), 0.8); add(39.95, ringback(0.8), 0.6)
add(39.6, siren2(6.0), 0.8, 0.5)
# финал
add(40.86, M(harp([523, 659, 784, 1046, 1318, 1568], 0.05), ding(1568) * 0.5, sparkle(1.2)), 0.8)
for k in range(10): add(41.0 + k * 0.06, pop(), 0.35, -0.5 + k * 0.1)
add(41.2, choir(3.0), 0.5); add(43.58, M(ding(2093) * 0.6, click(), bells()), 0.6)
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
    out = sys.argv[1] if len(sys.argv) > 1 else 'sfx_robbers.wav'
pk = np.abs(sfx).max(); sfx = sfx / pk * 0.14
vp = np.abs(voice).max() or 1; voice = voice / vp * 0.9
mx = np.tanh((sfx + voice) * 1.05)
mx[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
