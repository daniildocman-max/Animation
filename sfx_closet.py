# Sound for «Убежище от уроков»: procedural SFX + soft music + voice-over mix. Usage: python3 sfx_closet.py audio/closet_voice.mp3 frames/closet_mix.wav
import numpy as np, wave, sys
SR = 48000; DUR = 41.0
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
        seq = Sd if 24.0 < t < 25.8 else (Fn if t > 31.0 else (Bq if (7.2 < t < 18.5) else A))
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

# ---------------- events (времена = closet.js) ----------------
def tv_game(d):  # музыка игры с монитора: глухая восьмибитная петля
    t = tt(d); f = np.array([392, 523, 659, 523, 440, 587, 698, 587])[(t * 6).astype(int) % 8]; ph = 2 * np.pi * np.cumsum(f) / SR
    return lpf(np.sign(np.sin(ph)), 1400) * 0.12 * env(len(t), 0.1, 0.3) + lpf(noise(d), 200) * 0.05 * (np.sin(2 * np.pi * 2 * t) > 0.6)
def rewind(d): t = tt(d); f = 600 + 900 * np.abs(np.sin(2 * np.pi * 7 * t)); return (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.15 + bp(noise(d), 1200, 6000) * 0.35) * env(len(t), 0.02, 0.05)
def jigsaw(d): t = tt(d); f = 95 + 10 * np.sin(2 * np.pi * 2 * t); ph = 2 * np.pi * np.cumsum(f) / SR; x = lpf(np.sign(np.sin(ph)), 2500) * 0.3 + bp(noise(d), 1500, 6000) * (0.5 + 0.5 * np.sin(ph)) * 0.6; return x * env(len(t), 0.03, 0.1) * 0.5
def screw(d): x = ratchet(d) * 0.6 + bp(noise(d), 2000, 7000) * 0.05; return x
def fan_loop(d): t = tt(d); return (lpf(noise(d), 500) * 0.4 + np.sin(2 * np.pi * 48 * t) * 0.08) * env(len(t), 0.3, 0.5)
def beep_alarm(n=3):
    out = np.zeros(int(SR * (n * 0.18 + 0.2)))
    for k in range(n): s = tone(1760, 0.1, 10, (1, 3)) * 0.35; i = int(k * 0.18 * SR); out[i:i + len(s)] += s
    return out
# хук: БАХ учебниками, мама ругается, рывок в шкаф, потайная дверь, неон, кресло
add(0.0, whoosh(0.15, 300, 3000), 0.6); add(0.12, M(thump() * 1.3, thud(0.5, 60), clank(300) * 0.15), 1.0); add(0.16, paper(0.4), 0.8)
for k in range(5): add(0.25 + k * 0.07, thud(0.12, 200 + k * 30) * 0.4, 0.4, 0.2)
steps(1.65, 3.2, 6, 0.4, 0.4, True)
add(2.0, whoosh(0.4, 300, 2500), 0.7); steps(2.0, 2.75, 6, 0.6, -0.1)
add(2.78, M(creak(0.25, 300), thud(0.2, 160) * 0.5), 0.6, -0.2); add(3.0, M(swish(0.35), metal_snap() * 0.3), 0.6, -0.2)
add(3.42, M(creak(0.5, 140), thud(0.3, 90) * 0.6), 0.7, -0.3); add(3.45, M(harp([523, 659, 784, 1046], 0.05), sparkle(0.8), choir(1.2) * 0.5), 0.7)
add(3.5, tv_game(3.3) * 0.6, 0.6, -0.4)
steps(4.0, 4.5, 4, 0.5, -0.3); add(4.55, whoosh(0.4, 300, 2500), 0.6); add(5.05, M(thud(0.4, 70) * 0.8, lpf(noise(0.3), 500) * np.exp(-tt(0.3) * 10)), 0.8, -0.3)
add(4.7, M(creak(0.3, 160) * 0.6, thud(0.2, 120) * 0.5), 0.5, -0.2)
for k in range(8): add(5.3 + k * 0.17, click(2600) * 0.4, 0.3, -0.3)
add(6.75, rewind(0.5), 0.9)
# история: мама уходит, шкаф, вешалки
steps(7.25, 8.2, 6, 0.45, 0.4, True); add(8.2, M(thud(0.2, 140) * 0.6, click()), 0.5, 0.5)
steps(8.5, 9.0, 4, 0.3, 0.0, True); add(9.0, M(creak(0.3, 300), thud(0.15, 180) * 0.4), 0.6, -0.2)
for k in range(9): add(9.6 + k * 0.06, M(metal_snap() * 0.2, swish(0.08)), 0.35, -0.3 + k * 0.07)
# рез лобзиком, кусок падает
add(10.85, jigsaw(0.95), 1.0, -0.2); add(11.86, M(thud(0.2, 150) * 0.6, creak(0.3, 200) * 0.6), 0.6, -0.3)
add(12.2, M(thump() * 1.2, lpf(noise(0.5), 600) * np.exp(-tt(0.5) * 6) * 0.8), 1.0, -0.3)
steps(12.4, 13.0, 4, 0.4, -0.3); add(12.9, whistle([880, 660]) * 0.8, 0.4, -0.3)
add(13.5, M(ding(659) * 0.4, tone(220, 0.6, 3) * 0.3), 0.5)
# петли и вещи
add(15.0, M(swish(0.4), thud(0.3, 110) * 0.5), 0.6, -0.3); add(15.5, M(thud(0.2, 130) * 0.6, click()), 0.6, -0.3)
add(15.65, screw(0.75), 0.7, -0.3); add(16.45, creak(0.45, 200), 0.6, -0.3); add(16.9, thud(0.2, 140) * 0.6, 0.5, -0.3)
for k in range(9): add(17.25 + k * 0.06, M(metal_snap() * 0.2, swish(0.08)), 0.35, 0.3 - k * 0.07)
add(17.97, M(creak(0.3, 260), thud(0.25, 120) * 0.7), 0.7); add(18.3, M(thud(0.2, 160) * 0.6, click()), 0.6); add(18.35, ding(1318) * 0.4, 0.5)
# темно, душно
add(18.7, whoosh(0.4, 300, 2500), 0.5); add(18.8, M(tone(110, 1.5, 1.5) * 0.3, lpf(noise(1.5), 200) * 0.1), 0.5)
for k in range(5): add(19.55 + k * 0.17 + rs.rand() * 0.03, cough(), 0.6, -0.2)
# подсветка
for k in range(6): add(20.45 + k * 0.19, M(click(3000) * 0.5, tone(1046 * (1.12 ** k), 0.25, 10) * 0.3), 0.6, -0.4 + k * 0.1)
add(21.6, M(harp([523, 659, 784, 1046, 1318], 0.05), sparkle(0.8)), 0.6)
# вентиляция в шахту
add(22.05, M(pop(), thud(0.2, 160) * 0.5), 0.6, -0.3); add(22.25, scrape(0.8), 0.5, -0.4)
for k in range(6): add(22.3 + k * 0.12, metal_snap() * 0.3, 0.4, -0.4)
add(22.4, fan_loop(1.6), 0.6, -0.4); add(23.0, wind(1.0) * 0.6, 0.5, -0.6); add(23.15, breath(0.8), 0.7)
# проверка (а если)
add(24.05, M(click(), creak(0.35, 300) * 0.6), 0.6, 0.4); steps(24.05, 24.5, 3, 0.5, 0.3)
add(24.55, trombone([(311, 0.22), (294, 0.22), (277, 0.22), (247, 0.6)]), 0.6); add(25.25, M(thud(0.3, 90), clank(400) * 0.3), 0.7)
# манекен
add(25.82, creak(0.4, 160), 0.5, -0.2); steps(25.95, 27.45, 7, 0.5, 0.0)
add(27.8, whoosh(0.4, 300, 2500), 0.7); add(28.12, M(thud(0.3, 100), creak(0.3, 250) * 0.5), 0.8); add(28.3, paper(0.3), 0.6)
add(28.65, laugh(4, 300), 0.4)
# датчик
steps(29.16, 29.5, 2, 0.4, 0.3); add(29.9, M(click(), thud(0.12, 200) * 0.5), 0.6, 0.3); add(30.25, M(bleep(1760), bleep(2093) * 0.7), 0.6, 0.3)
add(30.5, beep_alarm(2), 0.5, -0.4)
# уют
for k in range(len([0]*8)): add(31.15 + k * 0.17, M(pop(), tone(784 * (1.06 ** k), 0.2, 12) * 0.3), 0.6, -0.4 + k * 0.1)
add(31.8, sparkle(0.8), 0.5)
# играет
add(32.9, M(thud(0.4, 70) * 0.7, lpf(noise(0.3), 500) * np.exp(-tt(0.3) * 10)), 0.7, -0.3)
add(33.1, M(bleep(1046), bleep(1318)), 0.5, -0.3); add(33.2, tv_game(5.4), 0.9, -0.3)
for k in range(10): add(33.4 + k * 0.17, click(2800) * 0.4, 0.3, -0.3)
# под носом: мама, датчик, ТСС
add(34.75, M(click(), creak(0.35, 300) * 0.6), 0.6, 0.4); steps(34.9, 35.5, 4, 0.5, 0.4)
add(34.98, beep_alarm(3), 0.6, -0.4); add(35.3, hiss(0.5) * 0.8, 0.5, -0.4); add(35.4, M(harp([784, 988, 1175], 0.07)), 0.4, 0.4)
add(36.15, M(thud(0.1, 300) * 0.3, thud(0.1, 300) * 0.3), 0.4, 0.3); steps(37.0, 37.85, 5, 0.45, 0.4, True); add(37.85, M(thud(0.2, 140) * 0.6, click()), 0.4, 0.5)
# финал
add(36.1, M(harp([523, 659, 784, 1046, 1318, 1568], 0.05), ding(1568) * 0.5, sparkle(1.2)), 0.8)
for k in range(10): add(36.2 + k * 0.06, pop(), 0.35, -0.5 + k * 0.1)
add(37.4, choir(2.6), 0.5); add(38.46, M(ding(2093) * 0.6, click()), 0.6)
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
    out = sys.argv[1] if len(sys.argv) > 1 else 'sfx_closet.wav'
pk = np.abs(sfx).max(); sfx = sfx / pk * 0.14
vp = np.abs(voice).max() or 1; voice = voice / vp * 0.9
mx = np.tanh((sfx + voice) * 1.05)
mx[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
