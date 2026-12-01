# Sound for «Как работает мина»: procedural SFX + soft music + voice-over mix. Usage: python3 sfx_mine.py voice.mp3 out.wav
import numpy as np, wave, sys
SR = 48000; DUR = 34.6
N = int(SR * DUR); L = np.zeros(N); R = np.zeros(N)
rs = np.random.RandomState(7)
def tt(d): return np.arange(int(SR * d)) / SR
def env(n, a=0.005, r=0.1):
    e = np.ones(n); na = min(n, max(1, int(a * SR))); nr = min(n, max(1, int(r * SR)))
    e[:na] = np.linspace(0, 1, na); e[-nr:] *= np.linspace(1, 0, nr) ** 2; return e
import json as _json
_MAP = _json.load(open(__file__.rsplit('/', 1)[0] + '/audio/mine_v2_timemap.json' if '/' in __file__ else 'audio/mine_v2_timemap.json'))
def to_voice(ta):  # original animation time -> new voice time
    for i in range(1, len(_MAP)):
        a0, b0 = _MAP[i - 1]; a1, b1 = _MAP[i]
        if ta <= b1: return a0 + (ta - b0) * (a1 - a0) / (b1 - b0)
    return _MAP[-1][0] + ta - _MAP[-1][1]
def to_anim(tv):
    for i in range(1, len(_MAP)):
        a0, b0 = _MAP[i - 1]; a1, b1 = _MAP[i]
        if tv <= a1: return b0 + (tv - a0) * (b1 - b0) / (a1 - a0)
    return _MAP[-1][1] + tv - _MAP[-1][0]
def add(t0, sig, vol=1.0, pan=0.0):  # event times are written in the original animation timeline
    add_raw(to_voice(t0), sig, vol, pan)
def add_raw(t0, sig, vol=1.0, pan=0.0):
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

# ---------------- music: tense low pulse ----------------
def music():
    bpm = 112; e = 60 / bpm / 2
    lo = [55.0, 55.0, 65.41, 55.0, 61.74, 55.0, 73.42, 65.41]
    t = 0.0; k = 0
    while t < DUR - 0.5:
        ta = to_anim(t)
        if 8.3 < ta < 11.25 or ta < 1.6: k += 1; t += e; continue  # film section: projector only
        f = lo[k % 8] * (2 if ta > 13.0 else 1) * (1.0595 if ta > 23.2 else 1)
        add_raw(t, pluck(f * 2, 0.5, 0.14 if ta < 28.6 else 0.1), 1.0, -0.2 if k % 2 else 0.2)
        if k % 4 == 0: add_raw(t, tone(f, 0.9, 2.5, (1, 2)) * 0.18, 1.0)
        if k % 2 == 1 and ta > 17.8: add_raw(t, hp(noise(0.05), 6000) * np.exp(-tt(0.05) * 80) * 0.15, 1.0, 0.4)
        k += 1; t += e
music()
amb = lpf(noise(DUR), 350) * 0.05 + birds(DUR) * 0.8; amb *= env(len(amb), 1.0, 1.0); add_raw(0, amb, 0.8)
add(8.38, projector(to_voice(11.25) - to_voice(8.38)), 1.0)

# ---------------- events ----------------
add(0.0, M(whoosh(1.4, 200, 1500) * 0.4, sweep(300, 1200, 1.4) * env(int(1.4 * SR), 0.2, 0.3) * 0.08), 0.8)  # scanner
for k in range(3): add(0.15 + k * 0.45, tone(1800, 0.12, 20) * 0.15, 0.6)
add(1.55, whoosh(0.9, 250, 2500), 0.9)
steps(1.7, 4.4, 7, 0.55, -0.2)
add(2.75, pop(), 0.5); add(3.7, pop(), 0.5)
add(STEP := 4.55, M(click(2600), thud(0.2, 120) * 0.5), 1.1); add(4.6, sweep(1400, 400, 0.6) * env(int(0.6 * SR), 0.01, 0.3) * 0.15, 0.8)
heartbeat(4.75, 4, 0.42)
add(4.9, creak(0.4, 200), 0.4); add(4.9, pop(), 0.4)
add(5.44, metal_snap(), 1.0); add(5.75, M(clank(2400) * 0.5, click(3000)), 1.0); add(5.5, pop(), 0.4)
add(6.24, M(hiss(0.5), pop()), 0.8); add(6.3, sweep(200, 900, 0.5) * env(int(0.5 * SR), 0.2, 0.05) * 0.2, 0.8)
add(6.76, M(whoosh(0.5, 600, 4000) * 0.5, tone(1200, 0.6, 3) * 0.2), 0.8)  # x-ray in
add(7.5, sweep(800, 1600, 0.3) * env(int(0.3 * SR), 0.01, 0.1) * 0.15, 0.7)
add(8.2, boom(2.2), 1.0)
add(8.4, record_scratch(), 0.7)
add(8.7, breath(0.6) if 'breath' in dir() else whoosh(0.6, 500, 2500) * 0.3, 0.6)
add(9.6, dirt(0.25), 0.6); add(9.95, M(thud(0.35, 90), dirt(0.3)), 0.9); add(10.42, M(thud(0.3, 100), clank(500) * 0.5), 1.0)  # stamp
add(11.2, record_scratch(), 0.7); add(11.3, whoosh(0.6, 400, 3000), 0.5)
add(12.27, click(2600), 1.0); add(12.3, boom(2.6), 1.2)
add(12.6, whoosh(1.0, 200, 2200), 0.9)
add(15.05, M(sweep(200, 900, 0.25) * env(int(0.25 * SR), 0.01, 0.1) * 0.3, pop()), 0.6)
add(15.9, M(tone(110, 1.0, 2, (1, 2, 3)) * 0.3, pop()), 0.7)
add(16.94, M(pop(), sweep(500, 260, 0.18) * 0.3, sweep(500, 260, 0.18) * 0.3), 0.8); add(17.25, sweep(600, 300, 0.15) * 0.3, 0.7)  # ribbit
steps(17.2, 17.9, 2, 0.5, 0.2)
add(18.05, M(click(2200), metal_snap()), 1.0); add(18.5, pop(), 0.5)
add(19.64, M(hiss(0.8), click(3500)), 1.0); add(19.6, pop(), 0.5)
steps(20.25, 21.5, 4, 0.45, -0.3)
add(21.2, fuse(1.55), 1.0)
add(22.75, pop(), 0.5); add(23.2, M(thump(), boom(1.2) * 0.5), 1.1); add(23.25, whoosh(0.8, 300, 3000), 0.9)
for k in range(5): add(23.45 + k * 0.12, dirt(0.2), 0.4, (k - 2) * 0.3)
add(24.0, sweep(400, 900, 0.5) * env(int(0.5 * SR), 0.02, 0.2) * 0.12, 0.6)
add(26.3, M(whoosh(0.5, 600, 4000) * 0.5, tone(1200, 0.6, 3) * 0.2), 0.8)
add(27.4, pop(), 0.5); add(27.5, sweep(150, 700, 1.1) * env(int(1.1 * SR), 0.3, 0.05) * 0.22, 0.8)
add(28.62, boom(3.5), 1.3)
for k in range(14): add(28.75 + rs.rand() * 0.8, whoosh(0.18, 2000, 8000) * 0.4, 0.5, rs.rand() * 2 - 1)
for k in range(7): add(29.25 + k * 0.05, M(thud(0.1, 400) * 0.5, clank(600 + k * 90) * 0.2), 0.5, -0.8 + k * 0.27)
add(30.4, pop(), 0.6); add(30.8, pop(), 0.5)
add(31.5, M(ding(1568), sparkle(0.9)), 0.6); add(31.55, harp([523, 659, 784, 1046], 0.06), 0.45)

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
pk = np.abs(sfx).max(); sfx = sfx / pk * 0.14  # v2: effects/music 3x quieter than v1 (0.42)
vp = np.abs(voice).max() or 1; voice = voice / vp * 0.9
mx = np.tanh((sfx + voice) * 1.05)
mx[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
