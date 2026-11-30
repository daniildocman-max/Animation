# Procedural sound effects for the animation. Writes sfx.wav (48k stereo).
import numpy as np, wave, sys
SR = 48000; DUR = 63.5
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

# --- ambience ---
amb = lpf(noise(38.0), 400) * 0.06 + birds(38.0)
amb *= np.minimum(1, np.linspace(0, 38, len(amb)) / 1.0); amb[-int(0.2 * SR):] *= np.linspace(1, 0, int(0.2 * SR))
add(0, amb, 1.0)
add(0.0, whoosh(2.2, 200, 900), 0.45)
# digging
for t0 in (0.0, 1.2, 2.4): add(t0, dirt(0.25), 0.8, 0.2)
for t0 in (0.5, 1.7, 2.9): add(t0, whoosh(0.25, 800, 3000), 0.25, 0.3); add(t0 + 0.35, dirt(0.2), 0.4, 0.4)
add(3.6, clank(780), 1.0); add(3.6, clank(1240), 0.5)
add(5.05, clank(1700) * 0.6, 0.6, 0.3)
add(5.8, creak(1.1, 140), 0.6); add(7.2, thud(0.3, 90), 0.7)
add(8.15, creak(0.45, 260), 0.6); add(8.6, sparkle(1.2), 0.8); add(8.6, harp([523, 659, 784, 1046, 1318], 0.05), 0.6)
add(8.6, choir(1.6, (523.2, 659.3, 784.0)), 0.35)
add(10.25, clank(900) * 0.4, 0.3)
for k in range(12): add(11.25 + k * 0.14, squeak() if k % 3 == 2 else clank(2200) * 0.3, 0.45)
add(12.95, clank(1500), 0.6); add(13.0, whoosh(0.35, 1000, 4000), 0.35); add(13.57, clank(1900), 0.45, 0.4)
for t0 in (13.15, 13.35, 13.6, 13.8): add(t0, step(), 0.5)
add(14.7, ding(2637) * 0.5, 0.35)
steps(14.9, 16.5, 5); add(17.15, thud(0.25, 110), 0.6); add(17.15, clank(600), 0.2)
steps(17.6, 19.4, 5, 0.6, -0.3)
# car
add(19.6, clank(500) * 0.5, 0.4, -0.3); add(20.6, M(thud(0.25, 120), clank(450) * 0.4), 0.7, -0.3)
def carx(t):
    legs = [(21.4, 22.9, -14.5, -8.0), (23.6, 25.0, -8.0, -15.0), (25.6, 26.9, -15.0, -9.0)]
    x = -14.5
    for a, b, x0, x1 in legs:
        if t >= a: k = min(1, (t - a) / (b - a)); k = k * k * k * (k * (k * 6 - 15) + 10); x = x0 + (x1 - x0) * k
    return x
ts = np.arange(int(20.9 * SR), int(27.4 * SR)) / SR
xs = np.array([carx(t) for t in ts[::100]]); xs = np.repeat(xs, 100)[:len(ts)]
spd = np.abs(np.gradient(xs) * SR); rpm = 0.25 + spd / 9
eng = engine(len(ts) / SR, rpm) * env(len(ts), 0.15, 0.4)
add(20.9, eng, 0.9, -0.2)
add(20.9, M(clank(200) * 0.4, thud(0.3, 60)), 0.5)
for wx in (1.15, -1.2):
    prev = None
    for t in np.arange(21.3, 27.0, 0.004):
        d = carx(t) + wx - (-12.4)
        if prev is not None and np.sign(d) != np.sign(prev): add(t, thud(0.3, 85), 0.9); add(t, squeak(), 0.7); add(t, creak(0.25, 300), 0.3)
        prev = d
for t0 in (22.85, 24.95, 26.85): add(t0, sweep(1800, 1500, 0.3) * env(int(0.3 * SR), 0.02, 0.1) * 0.12, 1.0)
for k in range(5): add(23.65 + k * 0.28, tone(1400, 0.14, 2) * env(int(0.14 * SR), 0.005, 0.02) * 0.12, 0.8)
add(27.3, clank(500) * 0.5, 0.4); add(28.3, M(thud(0.25, 120), clank(450) * 0.4), 0.7)
steps(28.5, 29.9, 5); add(30.45, clank(2400) * 0.5, 0.5)
steps(32.6, 33.6, 3); add(34.1, scrape(0.4), 0.6); steps(34.7, 36.0, 4, 0.7); add(34.7, scrape(1.35), 0.5)
# customer
steps(20.3, 22.3, 6, 0.35, -0.6, True); add(22.75, thud(0.15, 140), 0.35, -0.6)
for t0 in (24.4, 28.0, 31.6, 34.6): add(t0, slurp(), 0.5, -0.5)
add(36.45, bp(noise(0.35), 600, 5000) * env(int(0.35 * SR), 0.005, 0.2), 0.7, -0.5)
add(36.75, clank(2600) * 0.4, 0.4, -0.6)
add(36.95, M(sweep(1200, 300, 0.4) * env(int(0.4 * SR), 0.01, 0.15) * 0.3, whoosh(0.4, 1500, 6000)), 0.8, -0.8)
for k in range(8): add(36.97 + k * 0.1, step(True), 0.4, -0.7)
# windup + boom
add(36.3, whoosh(0.8, 200, 1200), 0.5)
add(37.1, tone(220, 0.5, 4, (1, 3, 5)) * 0.25, 0.4)
add(37.6, whoosh(0.25, 400, 3000), 0.9)
add(37.82, boom(4.5), 1.0); add(37.82, clank(300), 0.5)
for k, t0 in enumerate((38.95, 39.02, 40.47, 40.79, 41.11, 41.43, 41.77)): add(t0, M(thud(0.5, 60), clank(250 + k * 60) * 0.6), 0.7, (k - 3) * 0.25)
r2 = np.random.RandomState(3)
for t0 in np.arange(38.4, 40.6, 0.23): add(t0 + r2.rand() * 0.1, clank(400 + r2.rand() * 1500) * 0.4, 0.4, r2.rand() * 2 - 1)
cr = crackle(16.5); cr *= np.minimum(1, np.linspace(0, 16.5, len(cr)) / 1.0) * np.minimum(1, np.linspace(16.5, 0, len(cr)) / 2.0)
add(39.4, cr, 0.55)
add(41.6, whoosh(1.6, 600, 2500) * 0.3, 0.4); add(43.2, thud(0.15, 160) * 0.5, 0.4)
add(42.6, sweep(300, 600, 1.3) * env(int(1.3 * SR), 0.3, 0.5) * 0.15, 1.0)
add(44.0, ding(1568), 0.6); add(44.0, harp([523, 659, 784, 1046, 1318], 0.045), 0.5)
# police
sir = siren(3.6) * np.linspace(0.15, 1.0, int(3.6 * SR)); sir[-int(0.7 * SR):] *= np.linspace(1, 0, int(0.7 * SR))
add(42.4, sir, 0.6, 0.6)
add(45.3, sweep(2000, 1500, 0.35) * env(int(0.35 * SR), 0.02, 0.1) * 0.15, 1.0, 0.5)
add(45.6, clank(450) * 0.5, 0.4, 0.4); add(46.6, M(thud(0.25, 120), clank(450) * 0.4), 0.6, 0.4)
steps(46.45, 48.85, 6, 0.6, 0.3)
add(49.0, creak(0.5, 320), 0.6); add(49.7, M(ding(2093) * 0.6, sparkle(0.5)), 0.6)
add(49.75, tone(110, 1.2, 1.5, (1, 2, 3)) * 0.5, 0.5)
add(50.8, gulp(), 0.9)
add(51.1, creak(1.3, 110), 0.45); add(52.4, clank(1600) * 0.4, 0.4)
steps(52.7, 54.2, 5, 0.45, 0.3, True)
# rise to heaven
add(53.4, whoosh(3.3, 150, 1200), 0.5); add(54.9, whoosh(0.9, 600, 3000), 0.3)
add(56.4, choir(3.2), 1.0)
add(58.1, ding(1760), 0.7); add(58.1, sparkle(0.8), 0.5)
add(58.3, harp([784, 988, 1175], 0.08), 0.5)
add(59.4, trombone([(233.08, 0.42), (220.0, 0.42), (207.65, 0.42), (196.0, 1.3)]), 1.0)
add(60.2, lpf(noise(1.6), 90) * env(int(1.6 * SR), 0.2, 1.0) * 2.5, 0.6)
rain = hp(noise(2.8), 2500) * 0.12; rain *= env(len(rain), 0.4, 0.6); add(60.7, rain, 0.7)
add(62.2, bp(noise(1.0), 300, 1500) * np.linspace(1, 0.2, SR) * env(SR, 0.1, 0.4) * 0.35, 0.6)

# master
mx = np.stack([L, R], 1); peak = np.abs(mx).max(); mx = np.tanh(mx / peak * 1.3) * 0.89
mx[-int(0.4 * SR):] *= np.linspace(1, 0, int(0.4 * SR))[:, None]
out = sys.argv[1] if len(sys.argv) > 1 else 'sfx.wav'
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
