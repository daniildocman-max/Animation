# Sound for «Акула во дворе»: procedural SFX + soft music + voice-over mix (needs numpy, scipy). Usage: python3 sfx_shark.py audio/shark_voice.mp3 frames/shark_mix.wav
import numpy as np, wave, sys
SR = 48000; DUR = 41.5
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
from scipy.signal import lfilter
def lp(x, a): return lfilter([a], [1, a - 1], x)  # one-pole lowpass (scipy: seconds instead of minutes)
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

def fire_loop(d): return crackle(d) * 0.7 + lpf(noise(d), 250) * 0.12 * env(int(d * SR), 0.3, 0.4)
def shovel(): return M(dirt(0.22) * 0.9, clank(1400) * 0.12)
def splat(): t = tt(0.5); return M(lpf(noise(0.5), 700) * np.exp(-t * 9) * 1.2, thud(0.4, 60) * 1.0)
def shout(d, f0=420):
    t = tt(d); f = f0 * (1 + 0.15 * np.sin(2 * np.pi * 5 * t)); ph = 2 * np.pi * np.cumsum(f) / SR; x = 2 * ((ph / (2 * np.pi)) % 1) - 1
    return bp(x, 400, 2400) * env(len(t), 0.03, 0.2) * 0.35
def echo(x, n=4, gap=0.22, dec=0.5):
    out = np.zeros(len(x) + int(SR * gap * n))
    for k in range(n): i = int(k * gap * SR); out[i:i + len(x)] += x * dec ** k
    return out
def chatter(d): t = tt(d); x = (np.sin(2 * np.pi * 28 * t) > 0.3) * 1.0; return bp(noise(d), 1500, 5000) * x * 0.3

# ---------------- raft extras ----------------
def splash(sz=1.0):
    d = 0.9; t = tt(d); x = M(bp(noise(d), 300, 6000) * np.exp(-t * 5) * 0.9 + lpf(noise(d), 400) * np.exp(-t * 7) * 0.8, thud(0.4, 60) * 0.6 * sz)
    for k in range(int(8 * sz)):
        i = int(rs.rand() * 0.5 * SR); s = tone(900 + rs.rand() * 1400, 0.08, 40) * 0.2; x[i:i + len(s)] += s[:len(x) - i]
    return x * sz
def plop(): t = tt(0.25); return np.sin(2 * np.pi * np.cumsum(np.linspace(220, 700, len(t))) / SR) * np.exp(-t * 18) * 0.5 + bp(noise(0.25), 500, 3000) * np.exp(-t * 20) * 0.3
def bubbles(d):
    x = np.zeros(int(SR * d))
    for k in range(int(d * 14)):
        i = rs.randint(0, max(1, len(x) - 3000)); f0 = 500 + rs.rand() * 900; s = np.sin(2 * np.pi * np.cumsum(np.linspace(f0, f0 * 1.8, 2400)) / SR) * np.exp(-tt(0.05) * 60) * 0.25; x[i:i + len(s)] += s
    return x
def wood(f=180): return M(thud(0.3, f) * 0.9, tone(f * 2.3, 0.25, 14, (1, 2.7)) * 0.25)
def rope_creak(d=0.4): return creak(d, 260)
def snap(): return M(click(1800) * 1.2, whoosh(0.25, 800, 5000) * 0.8, tone(400, 0.2, 20) * 0.3)
def tighten(): t = tt(0.3); return M(sweep(300, 900, 0.3) * env(len(t), 0.02, 0.1) * 0.15, bp(noise(0.3), 1500, 5000) * env(len(t), 0.01, 0.1) * 0.3)
def flap(d): t = tt(d); return bp(noise(d), 200, 1800) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 6 * t))) * env(len(t), 0.05, 0.2) * 0.5
def sea(d):
    t = tt(d); g = 0.5 + 0.5 * np.sin(2 * np.pi * 0.16 * t) ** 2
    return (lpf(noise(d), 500) * 0.8 + bp(noise(d), 1500, 5000) * 0.12 * g) * (0.5 + 0.5 * g) * env(len(t), 0.4, 0.6) * 0.35
def bigwave(): d = 1.6; t = tt(d); return bp(noise(d), 150, 3000) * np.sin(np.pi * t / d) ** 2 * 0.8 + lpf(noise(d), 200) * np.exp(-((t - 1.0) / 0.2) ** 2) * 1.5
def sizzle(d): t = tt(d); return bp(noise(d), 3000, 9000) * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * t)) * env(len(t), 0.1, 0.2) * 0.25

# ---------------- shark extras ----------------
def chomp(): return M(thud(0.3, 85) * 1.2, click(900) * 1.1, bp(noise(0.18), 500, 4500) * np.exp(-tt(0.18) * 28) * 1.1, np.concatenate([np.zeros(int(0.07 * SR)), click(700)]) * 0.8)
def growl(d=0.9): t = tt(d); f = 62 + 18 * np.sin(2 * np.pi * 7 * t); ph = 2 * np.pi * np.cumsum(f) / SR; return (lpf(np.sign(np.sin(ph)) * (0.6 + 0.4 * np.sin(2 * np.pi * 27 * t)), 700) + lpf(noise(d), 500) * 0.6) * np.sin(np.pi * t / d) ** 0.6 * 0.8
def jaws(t0, n, gap=0.34, acc=0.9, v=0.8):  # two-note semitone motif, speeding up
    t = t0
    for k in range(n): f = 82.4 if k % 2 == 0 else 87.3; add(t, tone(f, 0.34, 7, (1, 2, 3, 4, 5)) * 0.5, v); t += gap; gap *= acc
def slab(): return M(thud(0.8, 42) * 1.6, lpf(noise(0.8), 260) * np.exp(-tt(0.8) * 6) * 2.2, clank(210) * 0.25)
def crumble(d=1.0):
    x = np.zeros(int(SR * (d + 0.4)))
    for k in range(34): i = int((rs.rand() ** 1.3) * d * SR); q = M(thud(0.16, 90 + rs.rand() * 120) * 0.6, dirt(0.14) * 0.7); x[i:i + len(q)] += q[:len(x) - i] * (0.4 + rs.rand() * 0.6)
    return x
def glassring(): return M(ding(2093) * 0.6, ding(2637) * 0.4, sparkle(0.9) * 0.8)
def hose(d): t = tt(d); return bp(noise(d), 600, 5000) * (0.8 + 0.2 * np.sin(2 * np.pi * 13 * t)) * env(len(t), 0.06, 0.15) * 0.55
def reel(d): t = tt(d); return bp(noise(d), 2000, 7000) * (np.sin(2 * np.pi * 38 * t) > 0.5) * env(len(t), 0.02, 0.1) * 0.5
def underwater(d): return lpf(noise(d), 220) * 0.9 * env(int(d * SR), 0.15, 0.2) * 0.5 + bubbles(d) * 0.35

# ---------------- music (quiet surf pizzicato; written to its own bus) ----------------
def music():
    e = 60 / 126 / 2; A = [261.63, 329.63, 392.0, 493.88, 440.0, 392.0, 329.63, 392.0]; F = [349.23, 440.0, 523.25, 440.0, 392.0, 493.88, 587.33, 493.88]; Bm = [220.0, 261.63, 311.13, 261.63, 207.65, 246.94, 311.13, 246.94]
    t = 0.0; k = 0
    while t < DUR - 0.3:
        quiet = 1.15 < t < 1.7 or 13.0 < t < 13.5 or 28.98 < t < 31.6
        if not quiet:
            seq = Bm if (10.86 < t < 13.0 or 17.2 < t < 19.8 or 26.2 < t < 29.0) else F if (22.2 < t < 26.2 or t > 34.9) else A
            add(t, pluck(seq[k % 8], 0.5, 0.12), 1.0, -0.25 if k % 2 else 0.25)
            if k % 4 == 0: add(t, tone(seq[0] / 2, 0.9, 2.4, (1, 2)) * 0.13)
            if k % 2: add(t, hp(noise(0.05), 5000) * np.exp(-tt(0.05) * 70) * 0.14, 1.0, 0.3)
            if t > 34.9 and k % 4 == 2: add(t, M(thud(0.12, 160) * 0.12, tone(seq[2] * 2, 0.3, 8) * 0.06), 1.0, 0.4)
        k += 1; t += e
music(); ML, MR = L.copy(), R.copy(); L[:] = 0; R[:] = 0

# ---------------- ambience ----------------
for a, b in ((0, 9.0), (10.86, 17.2), (26.2, 34.8)): add(a, birds(b - a) * 0.8, 1.0, 0.2)
add(5.6, sea(DUR - 5.6), 0.6)
for a, b in ((0, 2.1), (10.86, 13.45), (23.3, 26.2), (34.9, 37.6)): add(a, sizzle(b - a), 1.0)
for a, b in ((6.95, 8.1), (9.08, 10.86), (17.3, 19.8), (22.0, 23.3)): add(a, underwater(b - a), 0.8)
# ---------------- events ----------------
add(0.0, M(growl(0.55), whoosh(0.6, 200, 3000) * 0.9, splash(0.9) * 0.6), 1.0, 0.3); add(0.5, chomp(), 1.5); add(0.62, whoosh(0.55, 150, 1800), 1.0, -0.3); add(1.18, splash(1.6), 1.0, -0.6); add(1.24, M(ding(880) * 0.4, tone(440, 0.3, 8) * 0.3), 0.5)
add(1.72, whoosh(0.45, 250, 2500), 0.9); jaws(1.85, 5, 0.2, 0.92, 0.9); add(2.76, record_scratch(), 0.5); add(2.8, whoosh(0.3, 300, 2500), 0.6)
for i in range(9): add(3.62 + i * 0.19, shovel(), 0.9, -0.4 + i * 0.09)
add(3.6, rumble(1.8), 0.45); add(5.0, M(harp([523, 659, 784], 0.06), pop()), 0.5); add(5.42, whoosh(0.3, 300, 2500), 0.7)
add(5.68, hose(1.2), 1.0); add(5.75, splash(0.8), 0.6); add(5.8, sweep(250, 900, 1.0) * env(int(SR * 1.0), 0.1, 0.2) * 0.12, 0.8); add(6.76, M(whoosh(0.3, 200, 1500), plop()), 0.8)
for i in range(11): add(6.98 + i * 0.075, M(plop(), pop() * 0.3), 0.55, -0.5 + (i % 5) * 0.25)
add(7.35, M(harp([659, 784, 988, 1318], 0.07), sparkle(0.6)), 0.5); add(8.05, whoosh(0.3, 300, 2500), 0.7)
for i, q in enumerate((8.24, 8.44, 8.6, 8.74, 8.86)): add(q - 0.25, sweep(900, 350, 0.25) * 0.1, 0.8); add(q, splash(1.1), 0.75, -0.6 + i * 0.3); add(q, bleep(880 + i * 120), 0.5)
add(9.1, growl(1.0) * 0.6, 0.7); add(9.5, M(pop(), ding(1318) * 0.4), 0.6); add(9.95, harp([784, 988, 1175, 1568], 0.08), 0.6)
add(10.86, whoosh(0.25, 300, 2000), 0.5); jaws(11.0, 9, 0.3, 0.95, 0.75); add(12.85, trombone([(233.1, 0.16), (207.7, 0.35)]), 0.35); add(13.58, M(ding(1568), pop()), 0.7)
for i in range(8): add(14.08 + i * 0.16, shovel(), 0.95, -0.2 + 0.4 * (i % 2))
add(14.04, rumble(1.3), 0.5); add(14.1, sweep(500, 160, 1.2) * env(int(1.2 * SR), 0.05, 0.2) * 0.12, 0.8)
for q, pn in ((15.86, -0.5), (16.14, 0.5), (16.44, 0.0)): add(q - 0.24, sweep(900, 200, 0.24) * 0.1, 0.8, pn); add(q, slab(), 1.2, pn)
add(16.8, M(pop(), ding(1318) * 0.4), 0.6); add(17.1, whoosh(0.35, 300, 2500), 0.7); add(17.85, bleep(500), 0.5); add(18.25, bleep(420), 0.5); add(18.5, gavel(), 0.7)
for q in (19.0, 19.4): add(q, M(thud(0.3, 95) * 1.1, knock() * 0.6), 1.0, -0.3)
add(19.76, whoosh(0.35, 300, 2500), 0.7); add(20.5, whoosh(0.25, 300, 2500), 0.8); add(20.72, M(slab(), clank(500) * 0.6), 1.2); add(20.8, crumble(1.0), 0.9); add(21.35, glassring(), 0.9); add(21.6, harp([784, 988, 1175, 1568], 0.06), 0.5); add(22.65, M(harp([523, 659, 784, 1046, 1318], 0.05), sparkle(0.9)), 0.6)
add(24.9, whoosh(0.3, 300, 2500), 0.6); add(25.4, M(plop(), growl(0.5) * 0.4), 0.7); add(25.65, M(pop(), ding(1318) * 0.4), 0.6); add(26.28, whoosh(0.35, 300, 2500), 0.7); add(26.5, sweep(300, 900, 0.7) * env(int(0.7 * SR), 0.05, 0.2) * 0.12, 0.8); add(27.0, ding(1318), 0.5)
add(27.55, whoosh(0.35, 300, 2500), 0.6)
for i in range(5): add(27.75 + i * 0.24, splash(0.5), 0.6, -0.2 + i * 0.1)
jaws(27.75, 7, 0.22, 0.88, 1.1); add(28.45, growl(0.55), 0.9)
add(28.98, M(record_scratch(), slab() * 0.5), 0.9); add(29.12, M(pop(), bleep(330)), 0.8); add(30.14, gavel(), 1.0); add(30.9, gavel(), 1.0)
for i in range(4): add(29.4 + i * 0.55, bleep(440), 0.35)
add(31.6, whoosh(0.35, 300, 2500), 0.8); add(32.38, M(clank(620) * 0.7, thud(0.3, 90)), 0.9)
for i in range(7): add(32.66 + i * 0.135, clank(900 + 60 * i) * 0.3, 0.5)
for i in range(5): add(33.24 + i * 0.13, M(pop(), ding(1568 + i * 200) * 0.45), 0.6, -0.2 + i * 0.15)
for i in range(6): add(33.8 + i * 0.18, M(step(), ice() * 0.4), 0.5)
add(34.82, whoosh(0.4, 250, 2500), 0.8); add(35.0, M(harp([523, 659, 784, 1046, 1318], 0.06), sparkle(1.0)), 0.7); add(36.2, whoosh(0.3, 300, 2500), 0.6); add(36.58, M(pop(), sparkle(0.6)), 0.8)
add(36.4, laugh(5), 0.5, -0.4); add(36.75, laugh(4, 320), 0.45, 0.4); add(37.5, whoosh(0.35, 300, 2500), 0.7); add(37.9, plop(), 0.8, 0.3)
add(38.3, M(splash(0.7), plop()), 1.0, 0.3); add(38.35, reel(1.3), 0.8); add(38.42, M(pop(), bleep(1046)), 0.7); add(39.1, M(splash(0.9), plop()), 0.9, 0.3); add(39.2, whoosh(0.35, 300, 2500), 0.6); add(39.32, M(harp([523, 659, 784, 1046, 1318], 0.06), pop()), 0.8); add(39.6, laugh(4, 320), 0.4, -0.3); add(41.0, M(harp([523, 784, 1046], 0.05), sparkle(0.5)), 0.5)
# style rule: effects 25 % quieter than the music/effects balance of the old films
FX_GAIN = 0.75; L[:] = L * FX_GAIN + ML; R[:] = R * FX_GAIN + MR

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
    out = sys.argv[1] if len(sys.argv) > 1 else 'sfx_shark.wav'
pk = np.abs(sfx).max(); sfx = sfx / pk * 0.25
vp = np.abs(voice).max() or 1; voice = voice / vp * 0.66  # this recording is heavily compressed (RMS 5 dB above the older ones): same loudness ratio voice/effects as the other films
mx = np.tanh((sfx + voice) * 1.05)
mx[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
