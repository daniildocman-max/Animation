# Sound for «Фальшивая Армия»: procedural SFX + music + voice-over mix. Uarmy: python3 sfx_army.py audio/army_voice.mp3 frames/army_mix.wav
import numpy as np, wave, sys
SR = 48000; DUR = 26.3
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

# ---------------- extra (armour) ----------------
def sword_whoosh(d=0.35): t = tt(d); return M(bp(noise(d), 600, 5000) * np.sin(np.pi * t / d) ** 2 * 0.8, sweep(1800, 600, d) * env(len(t), 0.05, 0.1) * 0.05)
def rip(d=0.45): t = tt(d); x = bp(noise(d), 1200, 7000) * (0.4 + 0.6 * (rs.rand(len(t)) > 0.55)); return x * env(len(t), 0.01, 0.12) * 0.8
def poof(): t = tt(0.4); return lpf(noise(0.4), 1500) * np.exp(-t * 9) * 0.9
def thwip(): t = tt(0.25); return M(bp(noise(0.25), 800, 4000) * np.exp(-t * 10) * 0.4, sweep(900, 300, 0.25) * env(len(t), 0.005, 0.1) * 0.2)
def arrow_hit(): return M(thud(0.2, 160) * 0.8, bp(noise(0.08), 1000, 5000) * np.exp(-tt(0.08) * 60) * 0.7)
def soft_hit(): return M(thud(0.3, 110) * 0.9, lpf(noise(0.25), 700) * np.exp(-tt(0.25) * 14) * 0.8)
def ting(f=2400): return M(tone(f, 1.0, 4, (1, 2.76, 5.4)) * 0.45, click(3500) * 0.5)
def rattle(d):
    x = np.zeros(int(SR * d)); r = np.random.RandomState(5)
    for k in range(int(d * 55)): i = r.randint(0, len(x) - 3000); x[i:i + 3000] += tone(2500 + r.rand() * 3000, 3000 / SR, 60) * (0.3 + 0.7 * r.rand())
    return x * 0.25
def crunch(): return M(crackle(0.35) * 1.4, thud(0.35, 70) * 1.0, bp(noise(0.2), 300, 3000) * np.exp(-tt(0.2) * 15))
def anvil(f=1100): return M(clank(f) * 1.0, tone(f * 1.5, 0.9, 5, (1, 2.3)) * 0.3, thud(0.15, 200) * 0.5)
def bonk_metal(): return M(clank(520) * 1.0, tone(260, 0.6, 6, (1, 2.4)) * 0.5, thud(0.3, 90) * 0.8)
def helm_drop(): return M(clank(340) * 1.1, thud(0.4, 80) * 1.0, tone(170, 1.0, 3, (1, 2.1, 3.3)) * 0.4)
def gong(f=420): return M(tone(f, 1.6, 2.5, (1, 1.48, 2.1, 2.9)) * 0.5, clank(f * 2) * 0.4)
def bow_creak(d): return creak(d, 120) * 0.6
def twang_bow(): return twang(160, 0.5)
def cheer(d):
    t = tt(d); x = np.zeros(len(t))
    for v in range(8): f0 = 180 + v * 35; f = f0 * (1 + 0.15 * np.sin(2 * np.pi * (2 + v * 0.3) * t + v)); ph = 2 * np.pi * np.cumsum(f) / SR; x += bp(np.sign(np.sin(ph)) + 0.3 * noise(d), 300, 2500) * (0.5 + 0.5 * np.sin(2 * np.pi * (1.1 + v * 0.2) * t + v) ** 2)
    return x / 8 * env(len(t), 0.2, 0.6) * 0.5
def horn(d=1.6, f=196):
    t = tt(d); vib = 1 + 0.008 * np.sin(2 * np.pi * 5 * t); ph = 2 * np.pi * np.cumsum(f * vib) / SR
    x = sum(np.sin(ph * h) / h ** 1.1 for h in range(1, 10)); return lpf(x, 1600) * env(len(t), 0.12, 0.4) * 0.3
def march_drum(t0, t1, gap=0.46):
    t = t0; k = 0
    while t < t1: add(t, thud(0.25, 90 if k % 2 == 0 else 120) * (0.8 if k % 4 == 0 else 0.5), 0.5); t += gap; k += 1

# ---------------- extra (дворец, рис) ----------------
def piece(f=520): return M(thud(0.12, 210) * 0.5, tone(f, 0.12, 40, (1, 2.7)) * 0.45, click(1800) * 0.3)          # деревянная фигура о доску
def grain(f=2100): return M(tone(f, 0.09, 60, (1, 2.6)) * 0.4, click(3600) * 0.35)                                 # зёрнышко
def pour(d, a=0.15, r=0.3): t = tt(d); return (bp(noise(d), 2500, 9000) * 0.5 + bp(noise(d), 700, 2500) * 0.3) * (0.75 + 0.25 * np.sin(2 * np.pi * 9 * t)) * env(len(t), a, r)   # сыплется рис
def avalanche(d): t = tt(d); return M(pour(d, 0.4, 0.5) * 0.8, rumble(d) * 1.0) * (0.35 + 0.65 * t / d)
def crickets(d): t = tt(d); return np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 28 * t) > 0) * (np.sin(2 * np.pi * 2.2 * t) > 0.1) * 0.05 * env(len(t), 0.1, 0.1)
def cartroll(d): t = tt(d); return M(lpf(noise(d), 260) * 1.6 * (0.6 + 0.4 * np.abs(np.sin(2 * np.pi * 4 * t))) * env(len(t), 0.1, 0.2), creak(d, 210) * 0.12)
def beads(n, gap=0.09):
    out = np.zeros(int(SR * (n * gap + 0.2)))
    for k in range(n): s = piece(900 + (k * 137) % 500) * 0.7; i = int(k * gap * SR * (1 + 0.15 * np.sin(k * 2.3))); out[i:i + len(s)] += s[:len(out) - i]
    return out
def crowd(d, f=150): t = tt(d); return sum(bp(2 * ((t * f * (1 + 0.13 * v) * (1 + 0.02 * np.sin(2 * np.pi * (2 + v) * t))) % 1) - 1, 250, 1100) * (0.5 + 0.5 * np.sin(2 * np.pi * (2.3 + v * 0.7) * t + v)) for v in range(6)) / 6 * env(len(t), 0.1, 0.25) * 0.5

# ---------------- музыка: военный марш (ре минор), малый барабан, бас, «валторны» ----------------
def snare(v=1.0): return (hp(noise(0.12), 1800) * np.exp(-tt(0.12) * 34) * 0.5 + thud(0.12, 190) * 0.3) * v
def brass(f, d, v=0.12): t = tt(d); ph = 2 * np.pi * np.cumsum(f * (1 + 0.004 * np.sin(2 * np.pi * 5 * t))) / SR; return lpf(sum(np.sin(ph * h) / h for h in range(1, 7)), 1100) * env(len(t), 0.03, 0.1) * v
def music():
    e = 60 / 112 / 2; root = [146.83, 146.83, 116.54, 110.0]; mel = [293.66, 0, 293.66, 349.23, 440, 0, 392, 349.23, 329.63, 0, 329.63, 349.23, 293.66, 0, 220, 0]; t = 0.0; k = 0
    while t < DUR - 0.5:
        r = root[(k // 8) % 4]; ghost = 20.2 < t < 21.95; stop = 7.1 < t < 7.75
        if stop: pass
        elif ghost:
            if k % 8 == 0: add(t, brass(r / 2, e * 8, 0.1)); add(t, tone(r * 4, 1.6, 1.6, (1, 2.02)) * 0.05)
        else:
            if k % 2 == 0: add(t, tone(r / 2 if k % 4 == 0 else r * 0.75, 0.3, 8, (1, 2, 3)) * 0.2); add(t, thud(0.2, 75) * 0.25)
            else: add(t, pluck(r * 2, 0.25, 0.08)); add(t, snare(0.5), 0.6)
            if k % 8 in (6, 7): add(t + e / 2, snare(0.35), 0.6)
            f = mel[k % 16]
            if f: add(t, brass(f, e * 0.9, 0.055), 1.0, 0.2)
        k += 1; t += e
music(); ML, MR = L.copy(), R.copy(); L[:] = 0; R[:] = 0

# ---------------- события ----------------
def moto(d): t = tt(d); return engine(d, 1.4 + 0.5 * t / d) * 1.3 + lpf(np.sign(np.sin(2 * np.pi * 47 * t)), 500) * 0.12
def tankroll(d): t = tt(d); return M(engine_loop(d, 30, 0.8), rumble(d) * 0.5, bp(noise(d), 900, 3500) * (np.sin(2 * np.pi * 15 * t) > 0.3) * 0.1)
def inflate(d): t = tt(d); return M(hiss(d) * 0.9, sweep(140, 420, d) * 0.12 * env(len(t), 0.05, 0.08), creak(d, 260) * 0.12)
def plane(d): t = tt(d); f = 92 + 5 * np.sin(2 * np.pi * 0.5 * t); ph = 2 * np.pi * np.cumsum(f) / SR; return lpf(np.sign(np.sin(ph)) * 0.5 + np.sin(2 * ph) * 0.5, 900) * 0.3 * env(len(t), 0.3, 0.35)
def shutter(): return M(click(2600), clank(2100) * 0.15, paper(0.1))
add(0.0, wind(3.2), 0.5); add(0.05, M(boom(1.6) * 0.5), 0.5, 0.5); add(0.1, whoosh(0.5), 0.4); add(0.72, metal_snap(), 0.5); add(0.95, metal_snap(), 0.4)
add(1.1, M(ding(988), pop()), 0.6); add(1.5, whoosh(1.0, 200, 1500), 0.6); add(2.1, paper(), 0.7); add(2.2, boom(1.4) * 0.3, 0.5, -0.5)
add(2.95, moto(2.3) * env(int(2.3 * SR), 0.15, 1.5), 0.9, -0.2); add(3.3, paper(), 0.7)
for k in range(5): add(4.72 + k * 0.1, soft_hit(), 0.55, -0.4 + k * 0.2); add(4.95 + k * 0.1, M(clank(500 + 60 * k) * 0.3, thud(0.2, 90)), 0.6, 0.4 - k * 0.2)
for k in range(12): add(5.35 + k * 0.07, pop(), 0.4, -0.5 + k * 0.09)
for k in range(6): add(4.95 + k * 0.27, paper(0.2), 0.9)
add(6.2, whoosh(0.3), 0.5); add(6.62, paper(), 0.7)
add(7.45, record_scratch(), 0.8); add(7.5, radio_static(1.4), 0.6, 0.5)
for k in range(5): add(7.9 + k * 0.13, bleep(880), 0.3, 0.5)
add(7.9, whoosh(0.9, 200, 1400), 0.5); add(9.12, M(whoosh(0.35), horn(0.5, 196) * 0.6), 0.9, -0.3); add(9.52, M(whoosh(0.35), horn(0.6, 220) * 0.6), 0.9, 0.5); add(9.62, rattle(0.5), 0.6)
add(9.95, tankroll(1.7), 1.2); add(10.3, M(boom(1.2) * 0.5), 0.6, 0.4); add(10.75, siren2(0.9), 0.5); add(10.9, crowd(0.6, 220), 0.7); add(10.95, helm_drop(), 0.5)
add(11.5, paper(), 0.6); add(12.3, knock() * 0.5, 0.6); add(13.36, M(ding(1318), sparkle(0.6)), 0.7); add(14.3, whoosh(0.9, 200, 1500), 0.5)
add(15.05, inflate(1.05), 1.1); add(16.2, M(pop(), bonk() * 0.4), 0.7); add(16.3, inflate(0.8), 1.0, -0.3); add(17.05, pop(), 0.8, -0.3); add(16.9, inflate(0.72), 1.0, 0.4); add(17.6, M(pop(), squeak()), 0.8, 0.4)
for k in range(9): add(14.95 + k * 0.3, M(squeak() * 0.35, hiss(0.1) * 0.6), 0.6, 0.4 * (-1) ** k)
add(17.7, plane(2.5), 1.1); add(18.95, shutter(), 1.3); add(19.42, shutter(), 1.0); add(19.66, ding(1568), 0.6)
add(20.25, wind(3.1), 0.9); add(20.45, horn(1.2, 98) * 0.7, 0.6); add(20.4, rumble(1.7), 0.5); add(21.05, M(soft_hit(), rattle(0.3)), 0.7); add(21.35, rattle(0.7) * 0.5, 0.5); heartbeat(21.2, 2, 0.45)
add(22.1, M(pop(), squeak()), 0.7); add(22.35, laugh(5, 190, 0.11, 0.15), 0.6, 0.3)
for k in range(4): add(22.15 + k * 0.3, M(squeak() * 0.5, step(True)), 0.6, 0.3 * (-1) ** k)
for t0, p in ((10.05, -0.5), (10.4, 0.5), (10.85, 0.7), (11.15, -0.3)): add(t0, boom(1.3) * 0.6, 0.7, p)
add(10.2, plane(1.3), 0.7, -0.2); add(1.7, plane(1.5), 0.5, 0.2)
add(23.4, whoosh(1.2, 200, 1600), 0.6); add(23.5, birds(2.4), 1.1); add(24.35, paper(), 0.6); add(24.8, swish(0.3), 0.5); add(25.25, hp(hiss(0.5), 3500) * 1.2, 0.8); add(25.3, ding(1568), 0.45)

# ---------------- сведение: эффекты на 25% тише, музыка отдельно ----------------
import subprocess
FX_GAIN = 0.75
fx = np.stack([L, R], 1); mus = np.stack([ML, MR], 1); fx = fx / np.abs(fx).max(); mus = mus / np.abs(mus).max() * 0.55
voice = np.zeros_like(fx); raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-f', 's16le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout
v = np.frombuffer(raw, '<i2').reshape(-1, 2) / 32768.0; n = min(len(v), N); voice[:n] = v[:n]
e = np.abs(voice).mean(1); win = int(0.08 * SR); c = np.cumsum(np.concatenate([np.zeros(win), e, ])); e = (c[win:] - c[:-win]) / win; e = e / (e.max() + 1e-9)
sfx = (fx * FX_GAIN * 0.17 + mus * 0.14) * (1 - 0.45 * np.clip(e * 4, 0, 1))[:, None]; voice = voice / (np.abs(voice).max() or 1) * 0.9
mx = np.tanh((sfx + voice) * 1.05); mx[-int(0.4 * SR):] *= np.linspace(1, 0, int(0.4 * SR))[:, None]
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', sys.argv[2], 'fx rms', np.sqrt((sfx ** 2).mean()).round(4), 'voice rms', np.sqrt((voice ** 2).mean()).round(4))
