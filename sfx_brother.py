# Sound for «Тайник от брата»: procedural SFX + soft music + voice-over mix. Usage: python3 sfx_brother.py audio/brother_voice.mp3 frames/brother_mix.wav
import numpy as np, wave, sys
SR = 48000; DUR = 76.45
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


def drill(d):
    t = tt(d); f = 820 + 90 * np.sin(2 * np.pi * 2.5 * t); ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sign(np.sin(ph)) * 0.25 + np.sin(2 * ph) * 0.3 + bp(noise(d), 1500, 6000) * 0.4; return bp(x, 300, 6000) * env(len(t), 0.03, 0.08) * 0.5
def saw(d):
    t = tt(d); g = np.abs(np.sin(2 * np.pi * 2.6 * t)); return (bp(noise(d), 1200, 6000) * g * 0.6 + bp(noise(d), 300, 1200) * g * 0.3) * env(len(t), 0.02, 0.08)
def crack(): return M(bp(noise(0.25), 300, 5000) * np.exp(-tt(0.25) * 18) * 1.2, thud(0.3, 120) * 0.6, click(1500))
def leaves(d): t = tt(d); return bp(noise(d), 2000, 8000) * (0.4 + 0.6 * rs.rand(len(t)) ** 4) * env(len(t), 0.05, 0.3) * 0.35
def crickets(d):
    t = tt(d); g = ((np.sin(2 * np.pi * 14 * t) > 0) * (np.sin(2 * np.pi * 0.9 * t) > -0.2)).astype(float); g = lpf(g, 200)
    return np.sin(2 * np.pi * 4300 * t) * g * 0.05 * env(len(t), 0.4, 0.4)
def game_loop(d, f0=110):  # muffled chiptune from the TV
    t = tt(d); x = np.zeros(len(t)); notes = [1, 1.5, 1.335, 1.78, 1, 1.5, 2, 1.78]; e = 0.14
    for k in range(int(d / e)):
        f = f0 * 2 * notes[k % 8]; s = 2 * ((np.arange(int(e * SR)) * f / SR) % 1) - 1; s *= np.exp(-np.arange(len(s)) / SR * 10); i = int(k * e * SR); x[i:i + len(s)] += s[:len(x) - i] * 0.12
        if k % 2 == 0: b = np.sin(2 * np.pi * f0 * np.arange(int(e * SR)) / SR) * 0.15; x[i:i + len(b)] += b[:len(x) - i]
    return lpf(x, 2200) * env(len(t), 0.1, 0.2)
def beep_dead(): return M(tone(880, 0.15, 10, (1, 3)) * 0.3, np.concatenate([np.zeros(int(0.2 * SR)), tone(587, 0.15, 10, (1, 3)) * 0.3]), np.concatenate([np.zeros(int(0.4 * SR)), tone(392, 0.5, 5, (1, 3)) * 0.35]))
def drag(d): t = tt(d); return (bp(noise(d), 120, 900) * (0.6 + 0.4 * np.sin(2 * np.pi * 11 * t)) * 0.8 + creak(d, 140) * 0.4) * env(len(t), 0.05, 0.1)
def bang(): return M(thud(0.4, 75) * 1.4, lpf(noise(0.15), 1200) * np.exp(-tt(0.15) * 30), clank(260) * 0.2)
def giggle(): return laugh(6, 520, 0.07, 0.11)
def sting():
    out = np.zeros(int(SR * 2.0))
    for k, (f, d0) in enumerate([(392.0, 0.0), (369.99, 0.25), (349.23, 0.5), (329.63, 0.75)]):
        s = tone(f, 1.2 if k == 3 else 0.3, 2 if k == 3 else 6, (1, 2, 3, 4, 5)) * 0.3; i = int(d0 * SR); out[i:i + len(s)] += s[:len(out) - i]
    return out

# ---------------- music (quiet pizzicato) ----------------
def music():
    bpm = 132; e = 60 / bpm / 2
    A = [261.63, 329.63, 392.0, 329.63, 293.66, 349.23, 440.0, 349.23]   # playful
    Tn = [220.0, 261.63, 311.13, 261.63, 207.65, 246.94, 293.66, 246.94]  # sneaky
    Ng = [196.0, 233.08, 293.66, 233.08, 174.61, 207.65, 261.63, 207.65]  # night
    Cz = [261.63, 329.63, 392.0, 523.25, 349.23, 440.0, 523.25, 440.0]    # triumphant
    t = 0.0; k = 0
    while t < DUR - 0.3:
        if 1.3 < t < 1.6 or 62.7 < t < 63.4 or 64.9 < t < 65.6 or 72.6 < t < 73.1: k += 1; t += e; continue
        seq = Ng if 17.1 < t < 39.6 else Tn if (39.6 < t < 43.4 or 47.3 < t < 51.5 or 64.9 < t < 72.6) else Cz if (14.2 < t < 17.1 or 58.6 < t < 62.7) else A
        add(t, pluck(seq[k % 8] * (0.5 if t > 72.6 else 1), 0.6, 0.12), 1.0, -0.25 if k % 2 else 0.25)
        if k % 8 == 0: add(t, tone(seq[0] / 2, 1.5, 1.3, (1, 2)) * 0.13, 1.0)
        if k % 2 == 1: add(t, hp(noise(0.05), 5000) * np.exp(-tt(0.05) * 70) * 0.18, 1.0, 0.3)
        if k % 4 == 0 and t < 64.9: add(t, thud(0.15, 60) * 0.25, 1.0)
        k += 1; t += e
music()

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


# ---------------- ambience ----------------
add(17.1, crickets(7.0), 0.8, -0.3); add(31.4, crickets(8.2), 0.7, 0.3)
add(39.7, birds(5.0), 0.5); add(43.5, birds(3.5), 0.4)
add(19.5, game_loop(4.0), 0.5, 0.2); add(28.3, game_loop(3.3, 98), 0.35, 0.2); add(28.3, siren2(3.0), 0.35, 0.2)
add(39.8, game_loop(3.5), 0.4, 0.2); add(61.5, game_loop(1.2), 0.55, 0.2)
add(68.4, game_loop(1.1, 123), 0.45, 0.2)

# ---------------- events ----------------
add(0.0, whoosh(0.6, 200, 2000), 0.9); add(0.05, drag(1.3), 0.9, -0.1)
for k in range(5): add(0.1 + k * 0.26, step(), 0.6, -0.2)
add(1.34, slam(), 1.4); add(1.38, M(clank(240) * 0.3, sweep(400, 120, 0.3) * 0.3), 0.6)
add(2.75, M(tone(988, 0.15, 12) * 0.3), 0.4); add(3.35, M(click(2600), tone(1568, 0.3, 8) * 0.25), 0.7)
add(4.0, whoosh(0.5, 300, 2500), 0.7); add(5.1, M(ding(1318), sparkle(0.6)), 0.6)
for h in (7.7, 8.6, 9.6): add(h, bang(), 1.3, -0.3); add(h + 0.05, drag(0.35), 0.6)
add(10.62, whoosh(0.4, 300, 2500), 0.6)
add(11.6, drill(0.6), 0.9, -0.2); add(12.3, drill(0.55), 0.9, -0.2); add(12.2, metal_snap(), 0.6); add(12.9, metal_snap(), 0.6)
add(13.3, whoosh(0.4, 200, 1200), 0.6); add(14.22, M(thud(0.5, 60) * 1.3, clank(320) * 0.5), 1.4)
add(16.0, fanfare(), 0.7); add(16.45, bang(), 1.1, -0.4); add(16.5, M(clank(300) * 0.4), 0.6)
add(17.1, whoosh(0.5, 200, 1500), 0.6)
for k in range(4): add(17.4 + k * 0.2, step(soft=True), 0.4, -0.4)
add(18.2, clink(), 0.6, -0.3); add(19.42, M(sweep(400, 1200, 0.3) * env(int(0.3 * SR), 0.05, 0.1) * 0.2), 0.5)
add(21.0, M(tick(), tick()), 0.6); add(21.3, M(ding(1046) * 0.6), 0.5)
for k in range(8): add(22.05 + k * 0.13, step(), 0.6, -0.5)
add(23.1, M(tone(233, 0.6, 2.5, (1, 2)) * 0.3, tone(220, 0.7, 2.5, (1, 2)) * 0.3), 0.6)
add(23.45, whoosh(0.4, 300, 2500), 0.6)
for k in range(5): add(24.35 + k * 0.2, M(pop(), thud(0.25, 110 + k * 10) * 0.8), 0.8, -0.3 + k * 0.15)
add(25.75, M(hiss(0.8)), 0.5)
for k in range(8): add(27.0 + k * 0.1, M(pop() * 0.6, tone(600 + k * 60, 0.08, 30) * 0.15), 0.5, -0.4 + (k % 4) * 0.25)
add(27.4, M(ding(784) * 0.5), 0.5)
add(30.9, M(sweep(800, 200, 0.5) * env(int(0.5 * SR), 0.02, 0.2) * 0.2), 0.5)
add(31.5, whoosh(0.4, 200, 1500), 0.5); add(32.3, M(sparkle(0.6) * 0.6, tone(1318, 0.4, 6) * 0.2), 0.5)
add(34.58, whoosh(0.4, 300, 2500), 0.6)
for h in (35.3, 35.7, 36.1): add(h, M(knock(), click(2200) * 0.5), 1.0, -0.2)
add(37.0, M(slurp() * 0.7, thud(0.2, 160) * 0.5), 0.6); add(37.7, M(sweep(1200, 300, 0.4) * env(int(0.4 * SR), 0.02, 0.2) * 0.2), 0.5)
add(39.6, whoosh(0.5, 300, 2500), 0.7)
for k in range(6): add(40.2 + k * 0.28, M(leaves(0.2), thud(0.1, 200) * 0.3), 0.5, 0.4)
add(41.8, leaves(1.2), 0.5, 0.4); add(43.0, M(thud(0.2, 180) * 0.6, squeak()), 0.7, 0.3)
add(43.42, whoosh(0.4, 300, 2500), 0.6); add(44.1, saw(1.05), 0.9, 0.3); add(44.6, M(swish(0.3)), 0.4)
add(45.1, crack(), 1.2, 0.3); add(45.2, M(whistle(0.45) * 0.7, leaves(0.5)), 0.6, 0.3); add(45.62, M(thud(0.6, 55) * 1.5, leaves(0.8)), 1.3, 0.2)
add(46.3, M(ding(1568) * 0.4, sparkle(0.5)), 0.5)
add(47.3, whoosh(0.4, 300, 2500), 0.6); steps(47.35, 48.1, 4, 0.5, -0.4, True)
add(48.1, M(tone(330, 0.25, 8) * 0.25, tone(277, 0.4, 6) * 0.25), 0.5); add(49.1, M(click(1500), clank(800) * 0.2), 0.5)
for k in range(5): add(50.1 + k * 0.15, M(creak(0.12, 900 + k * 40) * 0.6, click(3000) * 0.4), 0.5, -0.2)
add(50.84, M(metal_snap(), click(2000)), 0.8); add(51.1, M(thud(0.3, 110), whoosh(0.4, 200, 1500)), 0.7)
add(51.55, whoosh(0.4, 300, 2500), 0.6); add(52.2, drag(1.0), 0.9); add(53.25, M(thud(0.4, 80) * 1.2, clank(400) * 0.3), 1.1)
add(54.0, M(paper(0.3), ding(1046) * 0.3), 0.5)
add(56.08, M(click(2400), tone(1975, 0.2, 12) * 0.2), 0.8); add(56.6, M(creak(0.8, 120), drag(0.8) * 0.5), 0.8)
add(57.3, whoosh(0.3, 300, 2000), 0.5); add(58.18, M(creak(0.5, 110) * 0.8, drag(0.4) * 0.5), 0.7); add(58.6, M(thud(0.3, 90), click(1800), sparkle(0.8)), 0.9)
steps(58.5, 59.6, 5, 0.4, -0.5, True)
add(60.1, whoosh(0.4, 300, 2500), 0.6); add(60.9, M(thud(0.3, 70) * 0.8, slurp() * 0.4), 0.7)
add(61.45, M(click(2200), bleep(1500)), 0.6)
add(62.74, beep_dead(), 1.0); add(63.3, M(sweep(500, 120, 0.8) * env(int(0.8 * SR), 0.02, 0.3) * 0.3), 0.6)
add(64.85, record_scratch(), 0.9); add(64.95, rewind(0.6), 1.0)
add(65.55, M(click(2000) * 0.6, projector(4.0) * 1.5), 0.5)
steps(65.6, 66.54, 5, 0.4, -0.3, True); add(66.6, giggle(), 0.5, -0.2)
add(67.3, M(tone(523, 0.2, 10) * 0.2, tone(659, 0.2, 10) * 0.2), 0.4)
add(68.0, M(whoosh(0.3, 300, 2000), thud(0.3, 80) * 0.7), 0.6)
for k in range(5): add(68.5 + k * 0.17, M(tick() * 1.5), 0.5)
add(69.15, M(whoosh(0.35, 200, 1500)), 0.6); add(69.5, thud(0.25, 140), 0.6)
add(69.54, M(click(2000) * 0.6), 0.5)
add(70.0, giggle(), 0.8, 0.2); add(70.7, giggle(), 0.6, 0.2)
add(71.44, whoosh(0.4, 300, 2500), 0.7); add(71.9, M(tone(988, 0.2, 10) * 0.25, tone(1318, 0.3, 8) * 0.25), 0.5)
add(72.62, M(bang() * 1.2, clank(220) * 0.5), 1.3); add(72.7, sting(), 0.9)
add(73.5, laugh(7, 300, 0.1, 0.15), 0.7, 0.3); add(74.6, whoosh(0.6, 200, 1500), 0.5)
add(75.2, M(ding(1568) * 0.5, sparkle(0.6)), 0.5)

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
    out = sys.argv[1] if len(sys.argv) > 1 else 'sfx_brother.wav'
pk = np.abs(sfx).max(); sfx = sfx / pk * 0.14
vp = np.abs(voice).max() or 1; voice = voice / vp * 0.9
mx = np.tanh((sfx + voice) * 1.05)
mx[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
