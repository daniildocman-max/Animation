# Sound for «Битва снайперов»: procedural SFX + soft music + voice-over mix. Usage: python3 sfx_sniper.py audio/sniper_voice.mp3 frames/sniper_mix.wav
import numpy as np, wave, sys
SR = 48000; DUR = 54.0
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


# ---------------- sniper library ----------------
def gunshot(far=False):
    d = 1.6; t = tt(d); n = noise(d)
    crack = hp(n, 1500) * np.exp(-t * 60) * 1.4; body = lpf(n, 700) * np.exp(-t * 9) * 2.2; sub = np.sin(2 * np.pi * 60 * t) * np.exp(-t * 12) * 0.9
    tail = lpf(n, 300) * np.exp(-t * 2.2) * 0.8  # echo over the field
    x = crack * (0.5 if far else 1) + body + sub + tail; x[:60] *= np.linspace(0, 1, 60); x = np.tanh(x * 1.3) * 0.9
    if far: x = lpf(x, 2500) * 0.6
    return x
def whiz(d=0.35): t = tt(d); f = np.geomspace(3800, 1800, len(t)); ph = 2 * np.pi * np.cumsum(f) / SR; return (np.sin(ph) * 0.15 + bp(noise(d), 2500, 8000) * 0.4) * np.sin(np.pi * t / d) ** 2
def shatter(): return M(hp(noise(0.5), 3000) * np.exp(-tt(0.5) * 9) * 0.6, clink() * 0.6)
def rustle(d): t = tt(d); return bp(noise(d), 1200, 6000) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 6 * t))) * env(len(t), 0.03, 0.1) * 0.35
def ricochet(): t = tt(0.6); f = np.geomspace(4200, 1200, len(t)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5) * 0.25
def cap_click(): return M(click(2600), tone(1400, 0.08, 40) * 0.3)
def yawn(): t = tt(1.0); f = 260 - 90 * t; ph = 2 * np.pi * np.cumsum(f) / SR; x = (np.sin(ph) + 0.4 * np.sin(2 * ph)) * np.sin(np.pi * t) ** 1.5; return bp(x + 0.4 * bp(noise(1.0), 400, 2000), 150, 2500) * 0.25
def tiptoe(): return M(pluck(784, 0.25, 0.2), click(3000) * 0.2)
def heartbeat2(t0, n, gap=0.5):
    for k in range(n): add(t0 + k * gap, thud(0.18, 50) * 0.9, 0.8); add(t0 + k * gap + 0.16, thud(0.15, 45) * 0.6, 0.6)
def sadtrombone(): return trombone([(311, 0.3), (293, 0.3), (277, 0.3), (261, 0.9)])

# ---------------- music ----------------
def music():
    bpm = 120; e = 60 / bpm / 2
    A = [261.63, 329.63, 392.0, 329.63, 293.66, 349.23, 440.0, 349.23]
    Tn = [220.0, 261.63, 311.13, 261.63, 207.65, 246.94, 293.66, 246.94]
    Cz = [261.63, 329.63, 392.0, 523.25, 349.23, 440.0, 523.25, 440.0]
    t = 0.0; k = 0
    while t < DUR - 0.3:
        if t < 1.0 or 10.5 < t < 12.2 or 25.2 < t < 26.5 or 44.8 < t < 47.1: k += 1; t += e; continue
        seq = Tn if (t < 4.1 or 18.6 < t < 25.2 or 43.6 < t < 49.9) else Cz if t > 49.9 or 26.5 < t < 28.6 else A
        add(t, pluck(seq[k % 8], 0.6, 0.12), 1.0, -0.25 if k % 2 else 0.25)
        if k % 8 == 0: add(t, tone(seq[0] / 2, 1.5, 1.3, (1, 2)) * 0.13, 1.0)
        if k % 2 == 1: add(t, hp(noise(0.05), 5000) * np.exp(-tt(0.05) * 70) * 0.18, 1.0, 0.3)
        k += 1; t += e
music()

# ---------------- ambience ----------------
add(0.0, wind(54.0) * 0.35, 0.5); add(4.2, birds(6.0), 0.4); add(13.8, birds(4.5), 0.4); add(28.6, birds(7.0), 0.35); add(38.0, birds(5.0), 0.35); add(50.0, birds(4.0), 0.4)

# ---------------- events ----------------
heartbeat2(0.0, 2, 0.5); add(0.62, M(bleep(1500), bleep(1500)), 0.6); add(0.75, bleep(1800), 0.5)
add(1.0, whoosh(0.45, 300, 2500), 0.8); add(1.58, M(sparkle(0.5), ding(1568) * 0.3), 0.5)
for s0, pan in [(2.8, -0.2), (3.15, -0.25), (3.5, -0.3)]: add(s0, gunshot(), 1.0, 0.3); add(s0 + 0.05, shatter(), 0.8, pan)
add(3.5, M(harp([784, 988, 1175], 0.06)), 0.3)
add(3.95, whoosh(0.35, 300, 2500), 0.6)
add(4.5, M(tone(330, 0.2, 8) * 0.3, tone(294, 0.3, 6) * 0.3), 0.3)
add(5.8, M(whoosh(0.4, 400, 4000), rustle(0.5), pop()), 1.0); add(6.25, ding(1568), 0.4)
add(6.75, M(rustle(0.6), thud(0.3, 80) * 0.6), 0.9)
add(8.24, cap_click(), 0.9)
add(9.4, whoosh(0.3, 600, 3000), 0.5); add(10.0, M(sparkle(0.6), ding(2637) * 0.4), 0.9)
add(10.5, M(click(2000), whoosh(0.2, 600, 3000)), 0.6); add(10.9, M(bleep(1500), bleep(1500)), 0.6)
add(11.38, gunshot(), 1.2); add(11.5, whiz(0.25), 0.8, -0.3); add(11.74, M(shatter(), thud(0.4, 90)), 1.0)
add(11.9, M(thud(0.3, 70)), 0.8); add(12.2, sadtrombone(), 0.7)
add(12.74, M(harp([523, 659, 784, 1046], 0.05)), 0.4)
add(13.74, whoosh(0.35, 300, 2500), 0.6); steps(13.8, 14.45, 5, 0.6)
add(14.5, M(rustle(0.3), thud(0.2, 90) * 0.5), 0.6)
add(15.6, whoosh(0.2, 800, 3000), 0.4); add(15.86, M(clank(800) * 0.4, pop()), 0.7)
add(16.8, whoosh(0.4, 400, 2500), 0.6); add(17.6, laugh(4, 260), 0.4, -0.2)
add(18.68, M(click(2000), whoosh(0.2, 600, 3000)), 0.6)
add(19.6, yawn(), 0.8, 0.2); add(19.88, M(tone(196, 0.6, 3) * 0.3, tone(185, 0.7, 3) * 0.3), 0.4)
add(21.0, M(tone(330, 0.15, 10) * 0.3, tone(262, 0.25, 8) * 0.3), 0.5)
for k in range(10): add(21.6 + k * 0.13, tiptoe(), 0.5, -0.4 + (k % 2) * 0.8)
add(23.3, gunshot(), 1.1, -0.3); add(23.38, whiz(0.15), 0.6); add(23.45, M(thud(0.4, 110), whoosh(0.2, 300, 2000)), 1.0)
add(23.55, M(sweep(900, 300, 0.4) * env(int(0.4 * SR), 0.01, 0.2) * 0.3), 0.6); add(23.65, sadtrombone(), 0.6)
add(24.0, M(bp(noise(1.0), 600, 3000) * env(int(1.0 * SR), 0.2, 0.4) * 0.3), 0.5)
add(26.56, M(tone(1046, 0.15, 10) * 0.3), 0.6); add(27.68, M(cap_click(), sparkle(0.8)), 0.8); add(28.1, M(ding(2093) * 0.5, harp([1046, 1318, 1568, 2093], 0.05)), 0.7)
add(28.6, whoosh(0.35, 300, 2500), 0.6)
for k in range(8): add(28.75 + k * 0.13, shovel(), 0.7, -0.3 + (k % 3) * 0.2)
add(29.85, whoosh(0.4, 300, 1500), 0.6); add(30.2, M(thud(0.4, 70), rustle(0.4)), 1.0)
add(31.3, M(harp([523, 659, 784], 0.06)), 0.4)
add(32.4, whoosh(0.3, 400, 2500), 0.4); add(33.05, M(pop(), clank(1500) * 0.2), 0.6)
add(33.8, M(sparkle(0.8), ding(2637) * 0.4), 0.9); add(34.5, M(sparkle(0.8), ding(3136) * 0.4), 0.9)
add(35.88, whoosh(0.35, 300, 2500), 0.6)
for k in range(8): add(36.6 + k * 0.15, rustle(0.15), 0.6, -0.2)
add(37.9, whoosh(0.35, 300, 2500), 0.5)
for k in range(14): add(39.0 + k * 0.33, rustle(0.12), 0.5, 0.2)
add(41.96, M(whoosh(0.3, 600, 3000), sparkle(0.4)), 0.6); add(42.4, laugh(4, 270), 0.4)
add(43.7, whoosh(0.35, 300, 2500), 0.6); add(44.8, M(click(2000), whoosh(0.2, 600, 3000)), 0.6)
heartbeat2(44.9, 3, 0.55); add(45.6, M(bleep(1500), bleep(1500)), 0.6)
add(46.66, gunshot(), 1.2); add(46.75, whiz(0.18), 0.6); add(46.92, M(snowpoof() * 0.8, pop(), thud(0.3, 100)), 1.0)
add(47.12, M(click(2000), whoosh(0.2, 600, 3000)), 0.6); add(47.8, M(bleep(1700), bleep(1700)), 0.6)
add(48.72, gunshot(), 1.2); add(48.85, M(whiz(0.5), whoosh(0.5, 800, 5000)), 0.9)
add(49.32, M(shatter(), ricochet(), thud(0.3, 120)), 1.1); add(49.5, M(sweep(900, 250, 0.5) * env(int(0.5 * SR), 0.01, 0.2) * 0.3), 0.6)
add(49.88, M(whoosh(0.35, 300, 2500), dirt(0.3)), 0.8); add(50.0, fanfare(), 0.9); add(50.5, M(sparkle(1.2)), 0.6)
add(51.2, laugh(5, 240), 0.4)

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
    out = sys.argv[1] if len(sys.argv) > 1 else 'sfx_sniper.wav'
pk = np.abs(sfx).max(); sfx = sfx / pk * 0.14
vp = np.abs(voice).max() or 1; voice = voice / vp * 0.9
mx = np.tanh((sfx + voice) * 1.05)
mx[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
