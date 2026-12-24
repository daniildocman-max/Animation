# Sound for «Бункер под партой»: procedural SFX + soft music + voice-over mix. Usage: python3 sfx_desk.py audio/desk_voice.mp3 frames/desk_mix.wav
import numpy as np, wave, sys
SR = 48000; DUR = 43.5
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

# ---------------- music (quiet pizzicato) ----------------
def music():
    bpm = 120; e = 60 / bpm / 2
    A = [261.63, 329.63, 392.0, 329.63, 293.66, 349.23, 440.0, 349.23]   # playful
    Bq = [220.0, 261.63, 329.63, 261.63, 196.0, 246.94, 293.66, 246.94]  # sneaky
    Sd = [196.0, 233.08, 293.66, 233.08, 174.61, 220.0, 261.63, 220.0]   # sad what-if
    Fn = [261.63, 329.63, 392.0, 523.25, 349.23, 440.0, 523.25, 440.0]   # triumphant
    t = 0.0; k = 0
    while t < DUR - 0.3:
        if t < 0.4: k += 1; t += e; continue
        seq = Sd if 17.7 < t < 20.0 else (Fn if t > 37.1 or t < 2.5 else (Bq if (2.8 < t < 6.4 or 9.3 < t < 17.7 or 33.9 < t < 36.3) else A))
        add(t, pluck(seq[k % 8], 0.6, 0.12), 1.0, -0.25 if k % 2 else 0.25)
        if k % 8 == 0: add(t, tone(seq[0] / 2, 1.5, 1.3, (1, 2)) * 0.13, 1.0)
        if k % 2 == 1: add(t, hp(noise(0.05), 5000) * np.exp(-tt(0.05) * 70) * 0.18, 1.0, 0.3)
        k += 1; t += e
music()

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

# ---------------- events (времена = desk.js) ----------------
def tv_game(d):  # музыка игры из телевизора: глухая восьмибитная петля
    t = tt(d); f = np.array([392, 523, 659, 523, 440, 587, 698, 587])[(t * 6).astype(int) % 8]; ph = 2 * np.pi * np.cumsum(f) / SR
    return lpf(np.sign(np.sin(ph)), 1400) * 0.12 * env(len(t), 0.1, 0.3) + lpf(noise(d), 200) * 0.05 * (np.sin(2 * np.pi * 2 * t) > 0.6)
def rewind(d): t = tt(d); f = 600 + 900 * np.abs(np.sin(2 * np.pi * 7 * t)); return (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.15 + bp(noise(d), 1200, 6000) * 0.35) * env(len(t), 0.02, 0.05)
def growl(d=0.9): t = tt(d); f = 70 + 25 * np.sin(2 * np.pi * 3 * t); return lpf(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)), 300) * env(len(t), 0.1, 0.3) * 0.5
def bell(d):  # школьный звонок
    t = tt(d); x = sum(np.sin(2 * np.pi * f * t) / (i + 1) for i, f in enumerate((1450, 2310, 3640))); return x * (0.55 + 0.45 * np.sign(np.sin(2 * np.pi * 22 * t))) * env(len(t), 0.01, 0.25) * 0.22
def chalk(): t = tt(0.12); return bp(noise(0.12), 2500, 7000) * np.sin(np.pi * t / 0.12) * 0.4
def tape(d): t = tt(d); return bp(noise(d), 900, 6500) * (0.55 + 0.45 * np.sign(np.sin(2 * np.pi * 55 * t))) * env(len(t), 0.03, 0.05) * 0.5
def snore(d): t = tt(d); return lpf(np.sign(np.sin(2 * np.pi * (75 + 15 * np.sin(np.pi * t / d)) * t)), 500) * np.sin(np.pi * t / d) ** 2 * 0.35
def slam(): return M(thud(0.4, 110) * 1.3, bp(noise(0.08), 700, 5000) * np.exp(-tt(0.08) * 45) * 1.3, tone(420, 0.25, 18, (1, 2.4)) * 0.4)
# хук: училка несётся, нырок, кукла, бункер
add(0.0, M(slam() * 0.7, record_scratch() * 0.6), 0.9, 0.3); steps(0.0, 0.6, 5, 0.8, 0.3); add(0.05, whoosh(0.35, 300, 2600), 0.8, 0.3)
add(0.4, whoosh(0.55, 200, 2200), 0.9); add(0.82, M(pop(), sweep(300, 1100, 0.18) * 0.3), 0.8, -0.2); add(0.95, M(scrape(0.12), thud(0.2, 120)), 0.7)
add(1.04, thud(0.4, 70), 0.9); add(1.0, whoosh(0.35, 200, 2500), 0.7); add(1.25, M(harp([523, 659, 784, 1046], 0.05), sparkle(0.6)), 0.5); add(1.5, laugh(3, 260), 0.45)
add(1.92, whoosh(0.3, 300, 2500), 0.6); add(2.15, trombone([(196, 0.16), (185, 0.26)]), 0.5); add(2.55, rewind(0.24), 0.9)
# вот-вот вызовут
heartbeat(2.85, 4, 0.42); add(3.55, whoosh(0.3, 300, 2500), 0.5); add(3.85, paper(0.3), 0.7, 0.3); add(4.2, M(ding(622) * 0.6, thud(0.3, 80)), 0.6, 0.3)
add(4.75, whoosh(0.3, 300, 2500), 0.4); add(5.02, snore(0.55), 0.7, -0.2); add(5.7, snore(0.45), 0.6, -0.2); steps(5.0, 5.95, 4, 0.55, 0.3)
add(6.2, whoosh(0.16, 500, 4000), 0.6); add(6.34, slam(), 1.4); add(6.5, M(thud(0.35, 60), ding(415) * 0.5), 0.7)
# план бункера
add(7.35, whoosh(0.4, 200, 1800), 0.5); add(7.7, harp([330, 392, 494, 587, 784], 0.08), 0.5)
for k in range(6): add(7.8 + k * 0.2, tick(), 0.3)
# доска, линолеум, доски пола
add(9.25, whoosh(0.3, 300, 2500), 0.4)
for k in range(9): add(9.5 + k * 0.13 + rs.rand() * 0.04, chalk(), 0.6, 0.35)
add(10.6, whoosh(0.3, 300, 2500), 0.4); add(10.95, M(tape(0.9) * 0.5, scrape(0.9) * 0.6), 0.6)
add(12.2, creak(0.35, 240), 0.6)
for k in range(4): add(12.55 + k * 0.17, M(pop(), creak(0.12, 320) * 0.5, thud(0.15, 200) * 0.5), 0.7, -0.1 + k * 0.08)
for k in range(9): add(13.55 + k * 0.27 + rs.rand() * 0.03, dirt(0.28), 0.8, -0.1); add(13.7 + k * 0.27, thud(0.12, 130) * 0.4, 0.5, -0.4)
# подметает проход
add(15.98, whoosh(0.25, 300, 2500), 0.4)
for k in range(4): add(16.15 + k * 0.22, swish(0.2), 0.7)
for k in range(8): add(16.45 + k * 0.05, pop() * 0.5, 0.35, -0.3)
add(17.05, M(sparkle(0.7), ding(1568) * 0.5), 0.6)
# парта опустела
add(17.75, whoosh(0.3, 300, 2500), 0.5); add(18.15, M(ding(466) * 0.6, thud(0.4, 60)), 0.8, 0.3); add(18.8, whoosh(0.3, 300, 2500), 0.4); add(19.25, trombone([(311, 0.16), (294, 0.16), (277, 0.34)]), 0.6); add(19.3, thud(0.4, 60), 0.7)
# кукла
add(20.02, whoosh(0.3, 200, 2200), 0.5); add(20.35, paper(0.4), 0.6)
for k in range(6): add(21.3 + k * 0.32, swish(0.14), 0.5); add(21.6 + k * 0.32, M(thud(0.15, 170) * 0.7, paper(0.12)), 0.7, 0.2)
add(23.28, whoosh(0.3, 200, 2600), 0.6); add(23.67, M(thud(0.35, 85), creak(0.15, 260) * 0.5), 0.8, -0.1)
add(24.3, pop(), 0.5, -0.3); add(24.8, swish(0.3), 0.6); add(25.15, M(thud(0.25, 150), tone(210, 0.3, 12) * 0.4), 0.8); add(25.3, tape(0.8), 0.9)
add(26.15, whoosh(0.3, 200, 1800), 0.5); add(26.45, M(thud(0.35, 90), paper(0.15)), 0.9); add(26.85, laugh(4, 250), 0.5, -0.3)
# «пишет», нитка
add(27.55, whoosh(0.3, 300, 2500), 0.4); add(28.0, ding(784), 0.4, 0.3); add(28.6, whoosh(0.25, 300, 2500), 0.4)
for k in range(5): add(28.75 + k * 0.17, creak(0.07, 420) * 0.5, 0.4, -0.2)
add(28.95, laugh(4, 300), 0.45)
# вниз, люк, телефон
for k in range(5): add(29.68 + k * 0.14, M(thud(0.12, 200) * 0.6, creak(0.06, 300) * 0.3), 0.6)
add(30.68, scrape(0.65), 1.0, 0.2); add(31.33, M(thud(0.35, 100), click()), 0.9)
add(32.3, whoosh(0.3, 200, 2200), 0.5); add(32.55, tv_game(1.5), 0.45)
for k in range(3): add(32.8 + k * 0.45, bleep(1318 + 220 * k) * 0.6, 0.4)
# обход
add(33.9, whoosh(0.35, 200, 1800), 0.4); steps(33.95, 35.15, 4, 0.75, 0.2); heartbeat(35.2, 2, 0.4); add(35.85, M(harp([659, 784, 1046], 0.06), ding(1318) * 0.4), 0.6); steps(36.4, 37.1, 3, 0.55, -0.2)
# финал
add(37.12, M(harp([523, 659, 784, 1046, 1318, 1568], 0.05), sparkle(1.2)), 0.8); add(37.15, choir(2.4), 0.5)
for k in range(10): add(37.2 + k * 0.07, pop(), 0.35, -0.5 + k * 0.1)
add(39.6, whoosh(0.8, 150, 1800), 0.6); add(40.2, bell(1.1), 0.6); add(40.4, birds(0.9), 0.3)
add(41.3, whoosh(0.3, 200, 2500), 0.6); add(41.62, M(ding(2093) * 0.6, click()), 0.7); add(41.7, choir(1.7), 0.35)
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
    out = sys.argv[1] if len(sys.argv) > 1 else 'sfx_bunker.wav'
pk = np.abs(sfx).max(); sfx = sfx / pk * 0.14
vp = np.abs(voice).max() or 1; voice = voice / vp * 0.9
mx = np.tanh((sfx + voice) * 1.05)
mx[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
