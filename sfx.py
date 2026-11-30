# Procedural sound effects for the animation. Writes sfx.wav (48k stereo).
import numpy as np, wave, sys
SR = 48000; DUR = 35.0
N = int(SR * DUR); L = np.zeros(N); R = np.zeros(N)
rs = np.random.RandomState(7)
def tt(d): return np.arange(int(SR * d)) / SR
def env(n, a=0.005, r=0.1):
    e = np.ones(n); na = max(1, int(a * SR)); nr = max(1, int(r * SR))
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

# --- ambience ---
amb = lpf(noise(29.5), 400) * 0.06 + birds(29.5)
amb *= np.minimum(1, np.linspace(0, 29.5, len(amb)) / 1.0); amb[-SR:] *= np.linspace(1, 0, SR)
add(0, amb, 1.0)
add(0.0, whoosh(1.8, 200, 900), 0.4)
# digging
for t0 in (0.22, 1.47): add(t0, dirt(0.25), 0.8); add(t0 + 0.38, whoosh(0.25, 800, 3000), 0.25)
for t0 in (0.7, 1.95): add(t0, dirt(0.2), 0.4, 0.3)
add(2.55, clank(780), 1.0); add(2.55, clank(1240), 0.5)
add(3.4, creak(0.8, 140), 0.6); add(4.3, thud(0.3, 90), 0.6)
add(4.45, creak(0.4, 260), 0.6); add(4.8, sparkle(1.0), 0.8); add(4.82, harp([523, 659, 784, 1046], 0.05), 0.6)
# wrench
for k in range(9): add(5.95 + k * 0.14, squeak() if k % 3 == 2 else clank(2200) * 0.3, 0.5)
add(7.2, clank(1500), 0.6); add(7.3, whoosh(0.3, 1000, 4000), 0.3); add(7.95, clank(1900), 0.4, -0.2)
add(7.7, whoosh(0.35, 500, 2500), 0.3); add(8.15, thud(0.25, 110), 0.6); add(8.15, clank(600), 0.25)
for k in range(4): add(7.95 + k * 0.19, step(), 0.6, -0.5)
# car
def carx(t):
    legs = [(8.7, 9.9, -16, -3.4), (10.1, 11.0, -3.4, -9.0), (11.2, 12.0, -9.0, -4.5)]
    x = -16
    for a, b, x0, x1 in legs:
        if t >= a: k = min(1, (t - a) / (b - a)); k = k * k * k * (k * (k * 6 - 15) + 10); x = x0 + (x1 - x0) * k
    return x
ts = np.arange(int(8.3 * SR), int(12.6 * SR)) / SR
xs = np.array([carx(t) for t in ts[::100]]); xs = np.repeat(xs, 100)[:len(ts)]
spd = np.abs(np.gradient(xs) * SR); rpm = 0.25 + spd / 10
eng = engine(len(ts) / SR, rpm) * env(len(ts), 0.3, 0.5)
add(8.3, eng, 0.9, -0.2)
for wx in (1.15, -1.2):
    prev = None
    for t in np.arange(8.6, 12.2, 0.005):
        d = carx(t) + wx - (-6.6)
        if prev is not None and np.sign(d) != np.sign(prev): add(t, thud(0.3, 85), 0.9); add(t, squeak(), 0.7); add(t, creak(0.25, 300), 0.3)
        prev = d
for t0 in (9.85, 10.95, 11.95): add(t0, sweep(1800, 1500, 0.3) * env(int(0.3 * SR), 0.02, 0.1) * 0.12, 1.0)
add(12.0, M(clank(400) * 0.5, thud(0.2, 150)), 0.5)
for k in range(4): add(12.62 + k * 0.225, step(), 0.6)
add(14.6, clank(500), 0.25); add(15.0, whoosh(0.8, 200, 1200), 0.5)
# customer
add(15.02, bp(noise(0.35), 600, 5000) * env(int(0.35 * SR), 0.005, 0.2), 0.6, -0.4)
add(15.35, clank(2600) * 0.4, 0.4, -0.4)
add(15.55, sweep(1200, 300, 0.4) * env(int(0.4 * SR), 0.01, 0.15) * 0.3 + whoosh(0.4, 1500, 6000), 0.8, -0.8)
add(16.0, tone(220, 0.5, 4, (1, 3, 5)) * 0.25, 0.4)   # tension
add(16.5, whoosh(0.3, 400, 3000), 0.9)
# BOOM
add(16.75, boom(4.0), 1.0)
add(16.75, clank(300), 0.5)
for k, t0 in enumerate((19.4, 19.72, 20.04, 20.36, 20.7)): add(t0, M(thud(0.5, 60), clank(250 + k * 60) * 0.6), 0.7, (k - 2) * 0.3)
for t0 in np.arange(17.6, 19.8, 0.23): add(t0 + rs.rand() * 0.1, clank(400 + rs.rand() * 1500) * 0.4, 0.4, rs.rand() * 2 - 1)
add(18.3, crackle(12.0) * np.minimum(1, np.linspace(0, 12, int(12 * SR)) / 1.0) * np.minimum(1, np.linspace(12, 0, int(12 * SR)) / 1.5), 0.6)
add(22.4, thud(0.15, 160) * 0.5, 0.4)
# ghost
add(21.9, sweep(300, 600, 1.2) * env(int(1.2 * SR), 0.3, 0.5) * 0.15, 1.0)
add(22.6, ding(1568), 0.6); add(22.6, harp([523, 659, 784, 1046, 1318], 0.045), 0.5)
# police
sir = siren(3.0) * np.linspace(0.2, 1.0, 3 * SR) ; sir[-int(0.6 * SR):] *= np.linspace(1, 0, int(0.6 * SR))
add(22.4, sir, 0.6, 0.6)
add(24.4, sweep(2000, 1500, 0.3) * env(int(0.3 * SR), 0.02, 0.1) * 0.15, 1.0, 0.5)
add(24.7, clank(450) * 0.5, 0.4, 0.4)
for k in range(4): add(25.2 + k * 0.225, step(), 0.6, 0.3)
add(26.15, creak(0.45, 320), 0.6); add(26.7, M(ding(2093) * 0.6, sparkle(0.5)), 0.6)
add(27.45, gulp(), 0.9)
add(27.9, creak(1.0, 120), 0.45); add(28.9, clank(1600) * 0.4, 0.4)
for k in range(4): add(29.0 + k * 0.35, step(True), 0.5, 0.3)
# rise to heaven
add(29.2, whoosh(2.6, 150, 1200), 0.5)
add(30.8, choir(4.2), 1.0)
add(32.9, ding(1760), 0.7); add(32.9, sparkle(0.8), 0.6)
add(33.15, harp([523, 659, 784, 1046, 1318, 1568, 2093], 0.05), 0.8)
for k in range(10): add(33.15 + k * 0.05 + rs.rand() * 0.03, pop(), 0.5, rs.rand() * 2 - 1)

# master
mx = np.stack([L, R], 1); peak = np.abs(mx).max(); mx = np.tanh(mx / peak * 1.3) * 0.89
mx[-int(0.4 * SR):] *= np.linspace(1, 0, int(0.4 * SR))[:, None]
out = sys.argv[1] if len(sys.argv) > 1 else 'sfx.wav'
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
