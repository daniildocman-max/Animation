# Sound for «Пожизненный срок»: procedural SFX + soft music + voice-over mix. Usage: python3 sfx_mine.py voice.mp3 out.wav
import numpy as np, wave, sys
SR = 48000; DUR = 45.6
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

# ---------------- music ----------------
def music():
    bpm = 100; e = 60 / bpm / 2
    A = [146.83, 220.0, 293.66, 220.0, 174.61, 220.0, 261.63, 220.0]
    N = [110.0, 164.81, 220.0, 164.81, 98.0, 146.83, 196.0, 146.83]
    B = [196.0, 293.66, 392.0, 493.88, 261.63, 392.0, 523.25, 392.0]
    t = 0.0; k = 0
    while t < DUR - 0.4:
        if T_STORM < t < 42.7: k += 1; t += e; continue
        seq = B if t > 42.7 else (N if (12.0 < t < 20.4 or 32.8 < t) else A)
        v = 0.11 if t < 42.7 else 0.13
        add(t, pluck(seq[k % 8], 0.6, v), 1.0, -0.25 if k % 2 else 0.25)
        if k % 8 == 0: add(t, tone(seq[0] / 2, 1.5, 1.3, (1, 2)) * 0.12, 1.0)
        if t > 42.7 and k % 2 == 1: add(t, hp(noise(0.06), 5000) * np.exp(-tt(0.06) * 60) * 0.25, 1.0, 0.3)  # shaker
        k += 1; t += e
T_STORM = 37.62
music()

# ---------------- ambience ----------------
court = bp(noise(6.6), 200, 1500) * 0.04 * env(int(6.6 * SR), 0.3, 0.5); add(0, court, 1.0)
night = lpf(noise(8.0), 300) * 0.05; add(12.0, night * env(len(night), 0.5, 0.5), 1.0)
for k in range(int((26.1 - 22.44) / 0.21)): add(22.44 + k * 0.21, tick(), 0.8, 0.5 if k % 2 else -0.5)
for k in range(int((31.7 - 26.4) / 0.25)): add(26.4 + k * 0.25, tick(), 0.6, 0.5 if k % 2 else -0.5)
add(37.4, rainloop(3.4), 1.0)
add(42.72, waves(2.9), 1.0); add(43.2, gull(), 0.8, -0.5); add(44.3, gull(), 0.7, 0.6)

# ---------------- events ----------------
add(0.62, gavel(), 1.1); add(1.37, gavel(), 1.1); add(1.0, pop(), 0.5)
add(1.0, M(thud(0.4, 60), clank(300) * 0.3), 0.6)  # stamp
add(2.3, pop(), 0.5); add(3.9, M(sweep(400, 250, 0.6) * env(int(0.6 * SR), 0.05, 0.3) * 0.15), 0.8)
add(5.4, M(ding(1760), sparkle(0.6)), 0.6)
add(6.4, whoosh(0.7, 200, 2500), 0.9)
add(7.45, M(thud(0.12, 200) * 0.5, pop()), 0.6); add(7.6, pop(), 0.5)
add(8.1, whoosh(0.4, 600, 3000), 0.4)
for k in range(18): add(8.4 + k * 0.17, click(1800 + (k % 3) * 300), 0.35, 0.3)   # adding machine
for k in range(6): add(9.0 + k * 0.4, paper(0.15), 0.6, -0.2)                       # counting bills
add(10.55, M(slurp(), sparkle(0.9)), 0.6); add(11.35, cash(), 0.9)
add(12.0, whoosh(0.7, 200, 2500), 0.9)
for k in range(int((15.55 - 12.35) / (np.pi / 7.5))): add(12.35 + k * np.pi / 7.5, chip(), 0.9, -0.3)
for k in range(6): add(12.8 + k * 0.45, dirt(0.15), 0.3, -0.3)
add(13.6, pop(), 0.5); add(15.5, whoosh(0.6, 300, 2000), 0.7)
add(15.9, paper(0.25), 0.8); add(16.0, pop(), 0.5); add(17.0, M(thud(0.12, 220) * 0.5, clank(1400) * 0.2), 0.7); add(17.5, M(thud(0.2, 160) * 0.8, paper(0.1)), 0.8); add(17.45, pop(), 0.5)
add(18.9, whoosh(0.5, 300, 2000), 0.5); add(19.55, paper(0.45), 1.0); add(19.95, M(click(2000), pop()), 0.8)
steps(20.45, 21.4, 4, 0.55, 0.4); steps(21.9, 22.4, 2, 0.5, -0.3)
add(21.35, pop(), 0.4); add(21.0, M(ding(1568) * 0.6, sparkle(0.5)), 0.5)
add(22.5, whoosh(0.5, 400, 3000), 0.6)
add(26.1, whoosh(0.8, 200, 2200), 0.9)
for k in range(int((31.6 - 26.5) / 0.09)): add(26.5 + k * 0.09, chip() * 0.4, 0.5, -0.1)
add(31.72, M(dirt(0.4), thud(0.3, 120)), 0.9); add(31.75, M(ding(1568), sparkle(0.9)), 0.7); add(31.8, harp([523, 659, 784, 1046], 0.06), 0.5)
add(32.9, whoosh(0.7, 200, 2500), 0.9)
for k in range(8): add(32.95 + k * 0.07, click(2600 + k * 100) * 0.6, 0.5, -0.4)      # dial
add(33.5, M(creak(0.6, 160), thud(0.3, 70)), 0.8); add(33.45, pop(), 0.5)
for i in range(12): add(34.3 + i * 0.22, paper(0.12), 0.6, -0.2 + (i % 3) * 0.2)
add(34.3, pop(), 0.5); add(36.0, cash(), 0.6)
add(37.7, whoosh(0.7, 200, 2200), 0.9)
add(38.4, thunder(3.0), 1.2); add(39.95, thunder(2.0), 1.0)
for k in range(10): add(38.1 + k * 0.17, dirt(0.12) * 0.6, 0.5, -0.3)
steps(39.95, 40.6, 4, 0.5, 0.3)
add(39.95, M(whoosh(0.5, 400, 3000), pop()), 0.6)
add(40.5, M(bars_clank(), creak(0.4, 300)), 0.8); steps(40.6, 41.3, 3, 0.5, 0.3)
add(41.55, paper(0.5), 1.0); add(41.6, M(thud(0.4, 60), clank(300) * 0.3), 0.6); add(41.6, siren2(1.15), 1.0)
add(42.0, pop(), 0.6)
add(42.75, whoosh(0.8, 300, 3000), 0.8); add(43.4, M(ding(1760), sparkle(0.9)), 0.6); add(43.45, harp([784, 988, 1175, 1568], 0.06), 0.45)
add(44.05, ice(), 0.8); add(44.25, slurp2(), 0.7); add(44.2, pop(), 0.5)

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
    out = sys.argv[1] if len(sys.argv) > 1 else 'sfx_buried.wav'
pk = np.abs(sfx).max(); sfx = sfx / pk * 0.42
vp = np.abs(voice).max() or 1; voice = voice / vp * 0.9
mx = np.tanh((sfx + voice) * 1.05)
mx[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
