# Sound for «Тест новых самолётов»: procedural SFX + soft music + voice-over mix. Usage: python3 sfx_plane.py audio/plane_voice.mp3 frames/plane_mix.wav
import numpy as np, wave, sys
SR = 48000; DUR = 37.0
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


# ---------------- music (quiet pizzicato) ----------------
def music():
    bpm = 128; e = 60 / bpm / 2
    A = [261.63, 329.63, 392.0, 329.63, 293.66, 349.23, 440.0, 349.23]   # playful
    Tn = [220.0, 261.63, 311.13, 261.63, 207.65, 246.94, 293.66, 246.94]  # tense
    Cz = [261.63, 329.63, 392.0, 523.25, 349.23, 440.0, 523.25, 440.0]   # win
    Fl = [293.66, 369.99, 440.0, 587.33, 392.0, 493.88, 587.33, 493.88]  # flight (D major)
    t = 0.0; k = 0
    while t < DUR - 0.3:
        if t < 1.3 or 17.35 < t < 17.9 or 28.95 < t < 29.3: k += 1; t += e; continue
        seq = Tn if (15.3 < t < 17.4 or 12.6 < t < 15.3) else Fl if 26.5 < t < 31.3 else Cz if (t > 34.3 or 20.4 < t < 22.0) else A
        add(t, pluck(seq[k % 8], 0.6, 0.12), 1.0, -0.25 if k % 2 else 0.25)
        if k % 8 == 0: add(t, tone(seq[0] / 2, 1.5, 1.3, (1, 2)) * 0.13, 1.0)
        if k % 2 == 1: add(t, hp(noise(0.05), 5000) * np.exp(-tt(0.05) * 70) * 0.18, 1.0, 0.3)
        k += 1; t += e
music()

# ---------------- extra sounds ----------------
def cannon():  # pneumatic: sharp air release + body thump
    t = tt(0.9); burst = hp(noise(0.9), 600) * np.exp(-t * 9) * 1.2; low = thud(0.5, 60) * 1.4; pop_ = lpf(noise(0.06), 3000) * np.exp(-tt(0.06) * 50) * 1.5
    return np.tanh(M(burst, low, pop_) * 1.3) * 0.9
def splat():
    t = tt(0.5); wet = bp(noise(0.5), 300, 2500) * np.exp(-t * 10) * (0.6 + 0.4 * np.sin(2 * np.pi * 37 * t)); return M(wet * 1.2, thud(0.3, 110) * 1.1, bp(noise(0.15), 2000, 7000) * np.exp(-tt(0.15) * 30) * 0.4)
def flyby(d, f0=900, f1=300):
    t = tt(d); x = bp(noise(d), 400, 3500) * np.sin(np.pi * t / d) ** 2; return x * 0.7 + sweep(f0, f1, d) * np.sin(np.pi * t / d) ** 2 * 0.08
def jet(d, spool=0.0, down=None):  # turbofan: whine + roar; spool = seconds to spin up
    t = tt(d); k = np.clip(t / max(spool, 1e-3), 0, 1) if spool > 0 else np.ones(len(t))
    if down is not None: k *= np.clip((d - t) / down, 0, 1)
    f = 300 + 1700 * k ** 1.5; ph = 2 * np.pi * np.cumsum(f) / SR; whine = (np.sin(ph) * 0.12 + np.sin(ph * 2.03) * 0.05) * k
    roar = (lpf(noise(d), 500) * 0.8 + bp(noise(d), 800, 4000) * 0.3) * k ** 1.2
    return (whine + roar) * env(len(t), 0.05, 0.2)
def shred(d=0.7): t = tt(d); x = crackle(d) * 1.5 + bp(noise(d), 500, 4000) * (0.5 + 0.5 * (np.sin(2 * np.pi * 60 * t) > 0)) * 0.7; return x * np.exp(-t * 3) * 1.2
def squawk(f=900): t = tt(0.22); fr = f * (1 + 0.25 * np.sin(np.pi * t / 0.22)); ph = 2 * np.pi * np.cumsum(fr) / SR; x = np.sign(np.sin(ph)) * 0.4 + np.sin(2 * ph) * 0.3; return bp(x, 500, 3500) * env(len(t), 0.01, 0.08) * 0.35
def flap(n=6, gap=0.09):
    out = np.zeros(int(SR * (n * gap + 0.2)))
    for k in range(n): s = bp(noise(0.06), 300, 1500) * np.exp(-tt(0.06) * 40) * 0.6; i = int(k * gap * SR); out[i:i + len(s)] += s
    return out
def stamp(): return M(thud(0.3, 85) * 1.3, bp(noise(0.08), 500, 3000) * np.exp(-tt(0.08) * 40) * 0.7)
def buzzer(): t = tt(0.45); return bp(np.sign(np.sin(2 * np.pi * 110 * t)), 100, 2000) * env(len(t), 0.01, 0.05) * 0.3
def roll(d): t = tt(d); return (lpf(noise(d), 180) * 1.5 + creak(d, 140) * 0.4 + bp(noise(d), 1500, 5000) * 0.08) * env(len(t), 0.1, 0.2)
def cheer(d=1.5):
    t = tt(d); x = bp(noise(d), 600, 3500) * (0.6 + 0.4 * np.sin(2 * np.pi * 6 * t)) * env(len(t), 0.1, 0.5) * 0.4; return M(x, laugh(6, 280) * 0.8, laugh(5, 220) * 0.6)

# ---------------- ambience ----------------
add(0.0, wind(15.3) * 0.35, 0.4); add(18.0, wind(8.5) * 0.35, 0.4); add(31.3, wind(5.7) * 0.35, 0.4)
add(3.4, birds(5.0), 0.25, 0.4)

# ---------------- events ----------------
add(0.0, M(tone(660, 0.12, 20) * 0.3), 0.4)            # tension blip
add(0.17, M(click(1800), thud(0.12, 200) * 0.6), 0.8)  # button
add(0.22, cannon(), 1.3)
add(0.27, flyby(0.65, 700, 260), 0.9, -0.2)
add(0.92, splat(), 1.4); add(0.95, M(record_scratch() * 0.6), 0.4)
add(1.35, cheer(1.8), 0.6, 0.2); add(1.5, M(tone(523, 0.3, 4) * 0.2, tone(659, 0.3, 4) * 0.2, tone(784, 0.5, 3) * 0.2), 0.5)
add(3.3, whoosh(0.4, 300, 2500), 0.7)
for k in range(5): add(3.75 + k * 0.35, M(sparkle(0.4) * 0.5), 0.3, -0.5 + k * 0.25)
add(4.46, ding(1568) * 0.6, 0.4)
steps(6.12, 7.5, 7, 0.45, 0.3)
add(6.66, stamp(), 0.9)
add(8.3, flap(10, 0.1), 0.5, -0.3); add(8.6, squawk(1000), 0.6, -0.2); add(8.95, squawk(1150), 0.5, 0.2); add(9.3, squawk(900), 0.5, 0.4)
add(9.84, whoosh(0.35, 300, 2500), 0.6)
add(10.0, M(creak(0.3, 200) * 0.5, paper(0.3)), 0.5); add(10.4, M(pop(), slurp() * 0.6), 0.6)
add(11.1, M(ding(1318) * 0.5, sparkle(0.5) * 0.5), 0.5)
add(12.35, whoosh(0.4, 400, 3000), 0.6); add(12.75, M(thud(0.25, 140), clank(700) * 0.4, slurp() * 0.5), 0.9)
add(13.62, M(hiss(1.6) * 0.8), 0.5)
for k in range(12): add(13.9 + k * 0.09, tick(), 0.5)
add(13.9, M(sweep(300, 1200, 1.1) * env(int(1.1 * SR), 0.1, 0.1) * 0.12), 0.5)
add(15.32, whoosh(0.4, 300, 2500), 0.7)
add(16.3, jet(6.3, spool=0.6, down=0.9), 0.9)
add(16.9, M(click(1800), thud(0.12, 200) * 0.6), 0.6); add(16.95, cannon(), 1.0)
add(17.0, flyby(0.4, 900, 350), 0.9)
add(17.4, M(shred(0.8), splat() * 0.7), 1.3)
add(18.04, M(whoosh(0.25, 1500, 6000), click(2500)), 0.6)
add(20.5, M(ding(1568) * 0.6), 0.5); add(21.0, M(pop(), tone(1046, 0.2, 10) * 0.3), 0.5)
add(22.06, whoosh(0.4, 300, 2500), 0.7)
add(22.2, roll(1.6), 0.7, 0.3)
add(24.8, M(click(1800), thud(0.12, 200) * 0.6), 0.6); add(24.85, cannon(), 1.1); add(24.9, flyby(0.3, 800, 300), 0.7)
add(25.18, splat(), 1.3); add(25.28, M(pop(), tone(1175, 0.2, 10) * 0.3), 0.5)
add(25.75, whoosh(0.25, 400, 3000), 0.5); add(25.8, cannon(), 1.0); add(25.85, flyby(0.25, 800, 300), 0.6)
add(26.1, splat(), 1.2); add(26.18, M(pop(), tone(1318, 0.2, 10) * 0.3), 0.5)
add(26.48, whoosh(0.5, 200, 2000), 0.8)
add(26.5, jet(4.85, spool=0.01, down=0.3) * 0.7, 0.8); add(26.5, wind(4.85) * 1.2, 0.9)
add(28.3, flap(8, 0.1), 0.5); add(28.4, squawk(800), 0.5); add(28.6, squawk(950), 0.5, 0.3)
add(29.02, M(thud(0.3, 120) * 1.2, splat() * 0.6, bp(noise(0.5), 1000, 5000) * np.exp(-tt(0.5) * 6) * 0.4), 1.2)
for k, tq in enumerate([29.4, 29.62, 29.85, 30.05, 30.25, 30.45, 30.65, 30.85]): add(tq, M(thud(0.22, 130 + k * 12) * 0.9, splat() * 0.45), 0.75, -0.4 + (k % 3) * 0.4)
add(29.85, shred(0.4) * 0.6, 0.6)
for k in range(8): add(29.25 + k * 0.2, squawk(850 + (k % 3) * 120) , 0.3, 0.3 - (k % 2) * 0.6)
add(30.68, buzzer(), 0.6); add(30.95, M(ding(1568) * 0.5), 0.5)
add(31.32, whoosh(0.5, 200, 2000), 0.8)
add(31.75, M(pop(), tone(523, 0.2, 10) * 0.3), 0.8); add(32.5, M(pop(), tone(659, 0.2, 10) * 0.3), 0.8); add(33.05, M(pop(), tone(784, 0.2, 10) * 0.3), 0.8)
for tq in (32.25, 32.85, 33.5): add(tq, whoosh(0.3, 400, 3000), 0.5)
add(32.45, M(lpf(noise(0.6), 900) * np.abs(np.sin(2 * np.pi * 18 * tt(0.6))) * 0.5), 0.5)  # propeller
add(33.4, stamp(), 1.0)
for k in range(4): add(34.0 + k * 0.04, M(click(1800) * 0.4), 0.4); add(34.02 + k * 0.04, cannon(), 0.75, -0.45 + k * 0.3)
for k in range(4): add(34.36 + k * 0.04, splat(), 0.85, -0.45 + k * 0.3)
add(35.0, fanfare(), 0.8); add(35.0, stamp(), 0.8); add(35.3, cheer(1.6), 0.5)
add(36.2, M(tone(523, 0.3, 4) * 0.2, tone(659, 0.3, 4) * 0.2, tone(784, 0.6, 3) * 0.2), 0.5)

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
    out = sys.argv[1] if len(sys.argv) > 1 else 'sfx_plane.wav'
pk = np.abs(sfx).max(); sfx = sfx / pk * 0.14
vp = np.abs(voice).max() or 1; voice = voice / vp * 0.9
mx = np.tanh((sfx + voice) * 1.05)
mx[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
