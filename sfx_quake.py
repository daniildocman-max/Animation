# Sound for «Выживание при землетрясении»: procedural SFX + music + voice-over mix. Usage: python3 sfx_quake.py audio/quake_voice.mp3 frames/quake_mix.wav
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

def flap(d): t = tt(d); return bp(noise(d), 600, 4000) * (0.4 + 0.6 * (np.sin(2 * np.pi * 14 * t) > 0)) * env(len(t), 0.02, 0.1) * 0.35
def slap(): return M(hp(noise(0.08), 1200) * np.exp(-tt(0.08) * 50), thud(0.12, 200) * 0.4, paper(0.25) * 1.2)
def splat(): return M(lpf(noise(0.2), 900) * np.exp(-tt(0.2) * 20) * 1.2, thud(0.15, 120) * 0.5)
def crash(): return M(thud(0.6, 60) * 1.3, clank(300) * 0.4, clank(520) * 0.3, bp(noise(0.8), 500, 5000) * np.exp(-tt(0.8) * 5) * 0.7)
def wood(): return M(crackle(0.5) * 0.8, thud(0.4, 90) * 0.7, creak(0.4, 140) * 0.5)
def whee(d): t = tt(d); f = 500 + 500 * np.sin(np.pi * t / d); ph = 2 * np.pi * np.cumsum(f) / SR; return np.sin(ph) * 0.15 * env(len(t), 0.05, 0.2)
def phonebuzz(d): t = tt(d); return lpf(np.sign(np.sin(2 * np.pi * 180 * t)), 600) * (np.sin(2 * np.pi * 4 * t) > 0) * 0.25 * env(len(t), 0.01, 0.05)


# ---------------- extra ----------------
def twang(f=110, d=1.2): t = tt(d); fr = f * (1 + 0.6 * np.exp(-t * 8)); ph = 2 * np.pi * np.cumsum(fr) / SR; x = (np.sin(ph) + 0.5 * np.sin(2.01 * ph) + 0.3 * np.sin(3.03 * ph)) * np.exp(-t * 3.5); return M(x * 0.5, hp(noise(0.05), 2000) * np.exp(-tt(0.05) * 60) * 0.8)
def muzak(t0, t1):
    notes = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 698.46]; e = 0.28; t = t0; k = 0
    while t < t1: add(t, tone(notes[k % 8], 0.5, 5, (1, 2, 4)) * 0.15, 1.0, 0.2 * np.sin(k)); k += 1; t += e
def alarm(d): t = tt(d); f = 880 * (np.sin(2 * np.pi * 2.5 * t) > 0) + 660 * (np.sin(2 * np.pi * 2.5 * t) <= 0); ph = 2 * np.pi * np.cumsum(f) / SR; return np.sign(np.sin(ph)) * 0.05 * env(len(t), 0.02, 0.1)
def fallwind(d): t = tt(d); return (bp(noise(d), 150, 900) * 0.7 + bp(noise(d), 900, 3500) * 0.2) * env(len(t), 0.3, 0.2)
def grind(d): t = tt(d); return (bp(noise(d), 2500, 8000) * 0.5 * (0.6 + 0.4 * np.sin(2 * np.pi * 13 * t)) + crackle(d) * 0.4) * env(len(t), 0.05, 0.1)
def bonk(): return M(tone(420, 0.35, 12, (1, 2.4)) * 0.6, thud(0.2, 160) * 0.8, sweep(900, 300, 0.2) * env(int(0.2 * SR), 0.005, 0.1) * 0.3)
def projector2(d): return projector(d) * 2.5
def elevator_ding(): return M(tone(1318.5, 1.4, 2.5, (1, 2, 3)) * 0.4, tone(1046.5, 1.4, 2.5, (1, 2)) * 0.3)
def blip(): return tone(1800, 0.08, 40) * 0.3

# ---------------- quake-specific ----------------
def quake_amp(t):
    sm = lambda x: x * x * (3 - 2 * x); seg = lambda t, a, b: np.clip((t - a) / (b - a), 0, 1)
    pulse = lambda t, c, w, k=1: np.exp(-((t - c) / w) ** 2 * k)
    a = np.zeros_like(t)
    m = t < 4.22; a[m] = 0.45 + 0.55 * sm(seg(t[m], 0.15, 1.28)) + pulse(t[m], 3.28, 0.3)
    m = (t >= 4.22) & (t < 6.46); a[m] = 0.05 + 0.19 * sm(seg(t[m], 4.6, 6.3))
    m = (t >= 6.46) & (t < 9.16); a[m] = 0.32
    m = (t >= 9.16) & (t < 10.62); a[m] = 0.42
    m = (t >= 10.62) & (t < 15.2); a[m] = 0.5
    m = (t >= 15.2) & (t < 16.32); a[m] = 0.4
    m = (t >= 16.32) & (t < 22.82); a[m] = 0.6
    m = (t >= 22.82) & (t < 28.62); a[m] = 0.6 + 0.35 * sm(seg(t[m], 24.2, 25.0))
    m = (t >= 28.62) & (t < 32.0); a[m] = 0.95 * (1 - sm(seg(t[m], 28.7, 30.2))) + pulse(t[m], 30.38, 0.75, 3) + pulse(t[m], 30.96, 0.45, 4) + pulse(t[m], 31.32, 0.28, 5)
    return a
def quake_bed():
    t = np.arange(N) / SR; a = quake_amp(t)
    m = (t >= 10.62) & (t < 13.76); a[m] *= 0.35   # the movie: quieter
    x = lpf(noise(DUR), 70) * 4.0 + lpf(noise(DUR), 260) * 0.9 * (0.6 + 0.4 * np.sin(2 * np.pi * 5.3 * t) ** 2)
    rattle = bp(noise(DUR), 1800, 6000) * 0.12 * (rs.rand(N) > 0.85)
    sig = (x + rattle * (a > 0.3)) * a
    add(0, sig, 1.0)
def dishbreak(): return M(hp(noise(0.35), 2500) * np.exp(-tt(0.35) * 14) * 0.7, tone(2900, 0.4, 9, (1, 1.7, 2.9)) * 0.35, tone(4100, 0.3, 12) * 0.2, thud(0.12, 220) * 0.3)
def glassbreak(): return M(dishbreak() * 1.2, hp(noise(0.9), 3500) * np.exp(-tt(0.9) * 5) * 0.5, sparkle(0.9) * 0.6)
def rubble(d=0.6): t = tt(d); return M(thud(0.4, 60) * 0.9, bp(noise(d), 200, 3000) * np.exp(-t * 6) * 0.8 * (0.5 + 0.5 * (rs.rand(len(t)) > 0.5)))
def tinkle(): return M(tone(2637, 0.9, 5, (1, 2.7)) * 0.2, tone(3136, 0.8, 6) * 0.15)
def music():
    bpm = 128; e = 60 / bpm / 2
    Tn = [220.0, 261.63, 311.13, 261.63, 207.65, 246.94, 293.66, 246.94]; A = [261.63, 329.63, 392.0, 329.63, 293.66, 349.23, 440.0, 349.23]; Cz = [261.63, 329.63, 392.0, 523.25, 349.23, 440.0, 523.25, 440.0]
    t = 4.22; k = 0
    while t < DUR - 0.3:
        if 10.62 < t < 13.76 or 9.1 < t < 9.6: k += 1; t += e; continue
        seq = Cz if t > 38.0 else A if (15.2 < t < 22.8 or 32.0 < t) else Tn
        add(t, pluck(seq[k % 8], 0.6, 0.12), 1.0, -0.25 if k % 2 else 0.25)
        if k % 8 == 0: add(t, tone(seq[0] / 2, 1.5, 1.3, (1, 2)) * 0.13, 1.0)
        if seq is Tn and k % 2 == 0: add(t, tone(seq[0] / 4, 0.25, 9, (1, 2, 3)) * 0.12, 1.0)
        if k % 2 == 1: add(t, hp(noise(0.05), 5000) * np.exp(-tt(0.05) * 70) * 0.18, 1.0, 0.3)
        k += 1; t += e
quake_bed(); music()

# ---------------- events ----------------
add(0.0, M(boom(2.5)), 0.7); add(0.05, crash(), 0.6); add(0.9, alarm(3.2), 0.35, 0.6); add(1.28, M(thunder(2.2)), 0.7)
for i, tb in enumerate([0.95, 1.3, 1.66, 2.02, 2.38, 2.74]): add(tb, rubble(0.4), 0.45, -0.6 + i * 0.25)   # plaster bits
add(1.3, M(dishbreak()), 0.4, 0.5); add(1.32, M(tone(392, 0.4, 4, (1, 2)) * 0.25), 0.5)
steps(2.5, 3.2, 6, 0.6, 0.1); add(2.55, M(slam() * 0.5, creak(0.3, 200)), 0.5)
add(3.05, fallwind(0.25), 0.6); add(3.28, M(crash(), boom(1.4)), 0.6); add(3.28, rubble(0.9), 0.5)
for i in range(6): add(3.35 + i * 0.09, thud(0.2, 120 + i * 15), 0.45, -0.4 + i * 0.15)   # bricks
add(3.62, M(bonk(), splat()), 1.0); add(3.7, M(sparkle(0.8)), 0.35)
for k in range(4): add(3.75 + k * 0.12, tone(1500 + k * 200, 0.2, 15) * 0.2, 0.35, -0.5 + k * 0.3)
add(4.22, rewind(0.45), 1.0); add(4.2, M(record_scratch()), 0.6)
add(5.24, M(creak(1.6, 120) * 0.8), 0.5); add(5.9, M(tinkle()), 0.5, -0.3); add(6.7, M(tinkle()), 0.4, -0.3)
add(6.75, swish(0.3), 0.6)
for i, td in enumerate([7.42, 7.6, 7.75, 7.95, 8.12, 8.25, 8.4, 8.55]): add(td + 0.38, dishbreak(), 0.75, -0.6 + (i % 4) * 0.35)
add(9.16, M(record_scratch()), 0.5); add(9.4, swish(0.3), 0.6); add(9.3, whee(0.6), 0.6); add(9.95, dishbreak(), 0.8, 0.3)
add(10.25, breath(0.6), 0.6)
add(10.62, M(click(1500), tone(300, 0.1, 20) * 0.3), 0.8); add(10.62, projector2(3.14), 0.9)
add(11.6, M(rubble(0.4) * 0.5), 0.3); add(13.26, M(harp([523, 659, 784, 1046], 0.06), sparkle(0.6)), 0.5)
add(13.76, rewind(0.3), 0.9); add(13.76, M(record_scratch()), 0.5)
add(14.24, M(slam(), thud(0.3, 140)), 1.0); add(14.54, M(bonk(), rubble(0.3)), 1.0)
for k in range(4): add(14.7 + k * 0.13, tone(1500 + k * 200, 0.2, 15) * 0.2, 0.35, -0.5 + k * 0.3)
add(14.75, M(trombone([(392, 0.18), (370, 0.18), (349, 0.18), (330, 0.5)])), 0.45)
add(15.2, rewind(0.3), 0.8)
add(16.32, M(ding(1568), pop()), 0.6); steps(16.5, 17.45, 7, 0.55)
add(17.55, M(thud(0.2, 120)), 0.5); add(17.9, M(scrape(0.8)), 0.4)
add(19.16, M(ding(1760), pop()), 0.6); add(20.18, M(knock(), thud(0.2, 110)), 0.7); add(20.72, M(clank(900) * 0.4), 0.4)
add(21.9, M(click(2600), metal_snap() * 0.5), 0.6)
add(22.82, M(alarm(0.9) * 1.5), 0.5); add(23.6, swish(0.35), 0.6); add(24.3, M(thunder(2.0)), 0.6)
for i in range(6): add(25.4 + i * 0.28, rubble(0.35), 0.5, -0.3 + i * 0.1)
add(26.0, swish(0.3), 0.5); add(26.02, rubble(0.6), 0.7); add(26.5, glassbreak(), 1.0, 0.4)
add(27.5, M(crash(), rubble(0.8)), 0.95); heartbeat(27.2, 3, 0.45)
add(28.62, M(ding(1975), pop()), 0.6); add(28.9, swish(0.3), 0.5)
add(30.38, M(thunder(1.6)), 0.6); add(30.96, M(thunder(1.0)), 0.4); add(31.32, rubble(0.3), 0.3); add(31.6, M(harp([523, 659, 784], 0.07)), 0.4)
add(32.02, M(phonebuzz(0.4)), 0.6); add(32.86, M(click(3000) * 1.2, ding(1760) * 0.8, sparkle(0.8)), 0.9); add(33.0, M(cash() * 0.6), 0.5)
add(33.5, M(scrape(0.5)), 0.3); add(34.2, M(dishbreak() * 0.3), 0.3, 0.3)
steps(34.4, 35.1, 5, 0.35, 0, True)
add(35.2, swish(0.35), 0.6); steps(35.5, 37.9, 16, 0.5, 0.3)
add(35.3, M(crackle(2.4) * 0.6), 0.35, -0.5); add(36.66, M(zap(), buzz(1.2)), 0.6, -0.4); add(37.32, M(zap()), 0.5, -0.4)
add(38.0, M(slam() * 0.5, creak(0.4, 180)), 0.5); add(38.16, M(fanfare(), sparkle(1.0)), 0.9); add(38.4, birds(3.6), 0.35)
for i in range(10): add(38.3 + i * 0.12, M(pop() * 0.6, tone(523 * 2 ** (i / 12), 0.15, 14) * 0.2), 0.5, -0.6 + (i % 5) * 0.3)
for k in range(4): add(39.2 + k * 0.5, thud(0.15, 140), 0.35)
add(41.0, M(gavel() * 0.6), 0.5); add(41.3, laugh(4, 280), 0.4, 0.2)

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
    out = sys.argv[1] if len(sys.argv) > 1 else 'sfx_quake.wav'
pk = np.abs(sfx).max(); sfx = sfx / pk * 0.14
vp = np.abs(voice).max() or 1; voice = voice / vp * 0.9
mx = np.tanh((sfx + voice) * 1.05)
mx[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
