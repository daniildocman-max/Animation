# Sound for «Похоронен заживо»: procedural SFX + soft music + voice-over mix. Usage: python3 sfx_buried.py voice.mp3 out.wav
import numpy as np, wave, sys
SR = 48000; DUR = 34.5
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

# ---------------- music: soft plucked arpeggio ----------------
def pluck(f, d=0.6, v=0.2):
    t = tt(d); x = sum(np.sin(2 * np.pi * f * h * t) * np.exp(-t * (5 + h * 2.5)) / h for h in (1, 2, 3, 4)); return x * env(len(t), 0.003, 0.08) * v
def music():
    bpm = 104; e = 60 / bpm / 2  # eighth
    minor = [110.0, 164.81, 220.0, 261.63, 329.63, 261.63, 220.0, 164.81]
    minor2 = [98.0, 146.83, 196.0, 233.08, 293.66, 233.08, 196.0, 146.83]
    major = [130.81, 196.0, 261.63, 329.63, 392.0, 329.63, 261.63, 196.0]
    major2 = [174.61, 261.63, 349.23, 440.0, 523.25, 440.0, 349.23, 261.63]
    t = 0.0; k = 0
    while t < DUR - 0.5:
        if t < 2.0: k += 1; t += e; continue
        bar = int(t / (8 * e))
        if t < 18.4: seq = minor if bar % 2 == 0 else minor2
        else: seq = major if bar % 2 == 0 else major2
        f = seq[k % 8]; v = 0.11 if t < 14.4 else 0.09
        if 14.4 <= t < 18.4: f *= 0.5 ** (1 / 12)  # darker, detuned feel underground
        add(t, pluck(f, 0.7, v), 1.0, -0.3 if k % 2 else 0.3)
        if k % 8 == 0: add(t, tone(f / 2, 1.6, 1.2, (1, 2)) * 0.1, 1.0)
        k += 1; t += e
music()

# ---------------- ambience ----------------
day = lpf(noise(12.0), 500) * 0.05 + birds(12.0)
day *= env(len(day), 0.6, 1.5); add(1.95, day, 0.9)
murmur = bp(noise(9.0), 300, 1100) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.7 * tt(9.0))) * 0.05; murmur *= env(len(murmur), 0.8, 1.2); add(2.2, murmur, 1.0, -0.2)
def crickets(d):
    x = np.zeros(int(SR * d)); t = 0.0
    while t < d - 0.3:
        f = 4200 + rs.rand() * 600
        for j in range(3): s = tone(f, 0.03, 60) * 0.06; i = int((t + j * 0.045) * SR); x[i:i + len(s)] += s[:len(x) - i]
        t += 0.35 + rs.rand() * 0.6
    return x
nightA = crickets(21.0) + lpf(noise(21.0), 220) * 0.06; nightA *= env(len(nightA), 1.5, 0.8); add(13.4, nightA, 0.8, 0.2)
drone = tone(55, 2.2, 0.5, (1, 2, 3)) * 0.25 * env(int(2.2 * SR), 0.2, 0.6); add(0.0, drone, 0.9)
under = tone(65.4, 4.2, 0.4, (1, 1.5, 2)) * 0.18 * env(int(4.2 * SR), 0.4, 1.0); add(14.4, under, 0.8)

# ---------------- events ----------------
def knock(): return M(thud(0.22, 140) * 0.9, bp(noise(0.08), 300, 2500) * np.exp(-tt(0.08) * 50) * 0.6)
def bell(f=1568): t = tt(1.8); return sum(np.sin(2 * np.pi * f * m * t) * np.exp(-t * (2.2 + i * 1.5)) * a for i, (m, a) in enumerate(((1, 0.5), (2.0, 0.25), (2.76, 0.2), (5.4, 0.1)))) * env(len(t), 0.002, 0.3)
def dizzy(d): t = tt(d); f = 900 * np.exp(-t * 0.9) * (1 + 0.06 * np.sin(2 * np.pi * 7 * t)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.02, 0.2) * 0.12
def breath(d, up=True): t = tt(d); x = bp(noise(d), 500, 2600); e = np.sin(np.pi * t / d) ** 1.5; return x * e * 0.22
def fanfare():
    out = np.zeros(int(SR * 2.2))
    for k, (f, t0, d) in enumerate([(523.25, 0, 0.14), (659.25, 0.14, 0.14), (783.99, 0.28, 0.14), (1046.5, 0.42, 1.2)]):
        t = tt(d); ph = 2 * np.pi * f * t * (1 + 0.004 * np.sin(2 * np.pi * 6 * t))
        x = sum(np.sin(ph * h) / h ** 1.1 for h in range(1, 7)); x = lpf(x, 3000) * env(len(t), 0.02, 0.15) * 0.18
        i = int(t0 * SR); out[i:i + len(x)] += x
    return out

add(0.55, M(thud(0.4, 60), pop()), 0.8); add(0.55, sweep(300, 900, 0.18) * env(int(0.18 * SR), 0.005, 0.08) * 0.2, 0.8)
add(1.75, whoosh(1.0, 300, 2500), 0.9)
for k, t0 in enumerate(np.arange(2.5, 4.6, 0.5)): add(t0, thud(0.12, 300 + 40 * (k % 2)) * 0.25, 0.4, -0.7); add(t0 + 0.14, thud(0.12, 340) * 0.2, 0.4, -0.7)
add(2.55, pop(), 0.6)
add(3.45, whoosh(0.35, 800, 4000), 0.5); add(3.9, whoosh(0.4, 600, 3000), 0.35)
add(4.75, sweep(180, 420, 1.0) * env(SR, 0.2, 0.3) * 0.12, 0.8)
add(5.0, dizzy(1.4), 0.9)
add(6.12, M(thud(0.6, 55), dirt(0.4)), 1.0)
steps(6.2, 7.6, 5, 0.5, -0.5); steps(6.55, 7.9, 6, 0.35, 0.5, True)
add(7.55, pop(), 0.5); add(7.95, squeak(), 0.8, 0.4); add(8.12, M(pop(), tone(392, 0.6, 3, (1, 2)) * 0.2), 0.7)
add(8.3, whoosh(0.3, 1000, 4000), 0.35); add(8.6, pop(), 0.6)
add(9.75, M(pop(), thud(0.3, 90) * 0.7), 0.8); add(9.95, slurp(), 0.7, -0.3); add(10.3, slurp(), 0.6, 0.4)
add(10.0, whoosh(0.4, 400, 2000), 0.5); add(10.72, M(knock(), thud(0.4, 80)), 1.0)
add(10.4, pop(), 0.6)
add(10.9, whoosh(1.3, 200, 2200), 1.0)
add(12.3, creak(0.85, 140), 0.5); add(13.12, M(thud(0.5, 70), dirt(0.3)), 0.9)
for k, t0 in enumerate(np.linspace(12.95, 14.0, 7)): add(t0, dirt(0.3), 0.6, (k % 3 - 1) * 0.3)
add(13.75, tone(98, 1.2, 1.5, (1, 2, 3)) * 0.35, 0.7); add(14.0, pop(), 0.5); add(14.15, knock(), 0.5)
add(14.9, M(pop(), thud(0.3, 60)), 0.8); add(14.95, breath(0.35), 1.0)
for t0 in (15.66, 15.87, 16.08, 16.3): add(t0, knock(), 1.0)
add(16.35, whoosh(1.0, 250, 1800), 0.6); add(16.75, pop(), 0.5); add(16.95, scrape(0.9), 0.5, -0.4)
add(18.5, M(ding(1568), sparkle(0.9)), 0.7); add(18.55, harp([523, 659, 784, 1046, 1318], 0.05), 0.5)
add(18.95, sweep(200, 700, 0.6) * env(int(0.6 * SR), 0.05, 0.2) * 0.2, 0.7); add(19.6, pop(), 0.8); add(19.65, clank(700) * 0.4, 0.5)
add(21.75, pop(), 0.6); add(22.3, whoosh(1.9, 200, 1200) * 0.6, 0.6); add(22.6, breath(0.7), 1.0); add(23.35, breath(0.9) * 0.8, 0.8)
add(23.0, pop(), 0.4); add(24.5, creak(0.9, 520), 0.25); add(24.9, pop(), 0.6)
add(25.7, whoosh(1.6, 300, 2500), 0.6); add(26.75, pop(), 0.6)
for k, t0 in enumerate(np.arange(28.8, 30.25, 0.31)): add(t0, bell(1568 if k % 2 == 0 else 1480), 0.9 * (1 - k * 0.06))
steps(29.7, 30.75, 8, 0.55, 0.6)
add(30.75, M(pop(), sweep(500, 1200, 0.12) * 0.2), 0.7); add(31.0, pop(), 0.5)
for k, t0 in enumerate(np.arange(31.1, 32.3, 0.31)): add(t0, M(dirt(0.3), clank(900 + k * 50) * 0.25), 0.7, 0.2)
add(32.2, creak(0.4, 260), 0.6); add(32.45, whoosh(0.4, 500, 3000), 0.6)
add(32.5, fanfare(), 1.0); add(32.5, sparkle(1.0), 0.6); add(32.55, harp([784, 988, 1175, 1568], 0.06), 0.4)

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
