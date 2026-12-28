# Звук «Убежище от зомби»: эффекты + музыка + голос. python3 sfx_zombie_tree.py audio/zombie_tree_voice.mp3 frames/zombie_tree_mix.wav  (нужны numpy, scipy)
import numpy as np, wave, sys, subprocess
from scipy.signal import lfilter
from scipy.ndimage import uniform_filter1d
SR = 48000; DUR = 34.0; N = int(SR * DUR); L = np.zeros(N); R = np.zeros(N); rs = np.random.RandomState(7)
def tt(d): return np.arange(int(SR * d)) / SR
def env(n, a=0.005, r=0.1):
    e = np.ones(n); na = min(n, max(1, int(a * SR))); nr = min(n, max(1, int(r * SR))); e[:na] = np.linspace(0, 1, na); e[-nr:] *= np.linspace(1, 0, nr) ** 2; return e
def add(t0, sig, vol=1.0, pan=0.0):
    i = int(t0 * SR); sig = sig[:max(0, N - i)]
    if i < 0 or len(sig) == 0: return
    L[i:i + len(sig)] += sig * vol * np.cos((pan + 1) * np.pi / 4) * 1.41; R[i:i + len(sig)] += sig * vol * np.sin((pan + 1) * np.pi / 4) * 1.41
def noise(d): return rs.randn(int(SR * d))
def lpf(x, fc): a = 1 - np.exp(-2 * np.pi * fc / SR); return lfilter([a], [1, a - 1], x)
def hp(x, fc): return x - lpf(x, fc)
def bp(x, lo, hi): return lpf(hp(x, lo), hi)
def tone(f, d, dec=6, harm=(1,)): t = tt(d); return sum(np.sin(2 * np.pi * f * h * t) / (i + 1) for i, h in enumerate(harm)) * np.exp(-t * dec)
def M(*xs):
    o = np.zeros(max(len(x) for x in xs))
    for x in xs: o[:len(x)] += x
    return o
def thud(d=0.35, f=70): t = tt(d); return np.sin(2 * np.pi * f * t * (1 - t)) * np.exp(-t * 14) + lpf(noise(d), 600) * np.exp(-t * 25) * 0.8
def knock(f=240): t = tt(0.16); return sum(np.sin(2 * np.pi * f * m * t) * np.exp(-t * (30 + 14 * m)) for m in (1, 2.3, 3.9)) * 0.6 + bp(noise(0.16), 600, 4000) * np.exp(-t * 90) * 0.7
def clank(f=900): t = tt(0.35); return sum(np.sin(2 * np.pi * f * m * t) * np.exp(-t * (14 + m * 4)) for m in (1, 2.76, 5.4)) * 0.3 + hp(noise(0.35), 3000) * np.exp(-t * 70) * 0.4
def whoosh(d=0.5, lo=300, hi=2500): t = tt(d); return bp(noise(d), lo, hi) * np.sin(np.pi * t / d) ** 2
def step(): t = tt(0.16); return bp(noise(0.16), 250, 2600) * np.exp(-t * 26) * 0.9 + thud(0.16, 85) * 0.4
def crack():  # треск ветки
    o = np.zeros(int(SR * 0.7))
    for k in range(16): i = int((0.0 if k == 0 else rs.rand() ** 1.8 * 0.5) * SR); s = bp(noise(0.05), 700, 6000) * np.exp(-tt(0.05) * 110) * (2.2 if k == 0 else 0.5 + rs.rand()); o[i:i + len(s)] += s[:len(o) - i]
    return M(o, thud(0.3, 110) * 0.8)
def creak(d=0.5, f=170): t = tt(d); ph = 2 * np.pi * np.cumsum(f * (1 + 0.35 * np.sin(2 * np.pi * 2.4 * t))) / SR; return lpf(np.sign(np.sin(ph)) * (np.sin(ph * 0.5) > 0), 1500) * env(len(t), 0.05, 0.15) * 0.45
def groan(d=1.2, f=95):  # рык: голосовые связки + две форманты, хрипотца
    t = tt(d); f0 = f * (1 + 0.16 * np.sin(np.pi * t / d) + 0.05 * np.sin(2 * np.pi * (4 + rs.rand() * 3) * t + rs.rand() * 6)); ph = np.cumsum(f0) / SR; x = 2 * (ph % 1) - 1; x = x * (1 + 0.6 * np.sign(np.sin(2 * np.pi * 27 * t))) + noise(d) * 0.35
    out = 0
    for fc, bw, g in ((430 + rs.rand() * 180, 110, 1.0), (980 + rs.rand() * 250, 160, 0.55), (2300, 300, 0.2)): r_ = np.exp(-np.pi * bw / SR); w = 2 * np.pi * fc / SR; out = out + lfilter([(1 - r_) * 1.4], [1, -2 * r_ * np.cos(w), r_ * r_], x) * g
    return out * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 0.7
def horde(t0, t1, vol):
    t = t0
    while t < t1 - 0.3: d = 0.7 + rs.rand() * 1.0; add(t, groan(min(d, t1 - t), 70 + rs.rand() * 65), vol * (0.5 + rs.rand() * 0.6), rs.rand() * 1.6 - 0.8); t += 0.16 + rs.rand() * 0.22
def pluck(f, d, v=0.14): t = tt(d); return (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(4 * np.pi * f * t) * np.exp(-t * 6) + 0.25 * np.sin(6 * np.pi * f * t) * np.exp(-t * 12)) * np.exp(-t * 7) * v
def drip(f=1400): t = tt(0.09); return np.sin(2 * np.pi * np.cumsum(f * (1 + 6 * t)) / SR) * np.exp(-t * 40) * 0.5
def rain(d): return (hp(noise(d), 1800) * 0.10 + bp(noise(d), 300, 1800) * 0.12) * env(int(SR * d), 0.25, 0.3)
def kick(): t = tt(0.22); return np.sin(2 * np.pi * np.cumsum(48 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 13)

# ---------- музыка: напряжение → уют → песня из колонки → победа ----------
def music():
    e = 60 / 116 / 2; t = 0; k = 0
    while t < DUR - 0.4:
        tense = t < 7.38 or 13.0 < t < 14.4; party = 16.12 < t < 19.05; win = t >= 28.42
        if tense: f = [110, 110, 130.8, 110, 103.8, 103.8, 123.5, 98][k % 8]; add(t, pluck(f, 0.3, 0.2), 1.0, -0.1); (k % 4 == 0) and add(t, kick() * 0.28)
        elif not party:
            root = [(130.8, 164.8, 196), (98, 146.8, 196), (110, 164.8, 220), (87.3, 130.8, 174.6)][(k // 8) % 4]
            if k % 2 == 0: add(t, pluck(root[(k // 2) % 3], 0.5, 0.16), 1.0, -0.2)
            else: [add(t, pluck(f * 2, 0.25, 0.05), 1.0, 0.25) for f in root]
            if win and k % 2 == 0: add(t, pluck([523.3, 659.3, 784, 1046.5, 784, 659.3, 880, 1046.5][(k // 2) % 8], 0.5, 0.09), 1.0, 0.1)
        t += e; k += 1
    b = 1 / 2.1; t = 16.12; k = 0  # бит колонки — в такт пульсу модели
    while t < 19.75:
        v = 1.0 if t < 19.05 else 0.4; add(t, kick() * 0.62, v, 0.1); add(t + b / 2, hp(noise(0.05), 6000) * np.exp(-tt(0.05) * 70) * 0.3, v, 0.2); (k % 2) and add(t, bp(noise(0.14), 900, 6000) * np.exp(-tt(0.14) * 26) * 0.4, v)
        for j in range(2): add(t + j * b / 2, pluck([220, 330, 261.6, 392, 220, 440, 349.2, 392][(k * 2 + j) % 8] * 2, 0.22, 0.16), v, -0.15); add(t + j * b / 2, pluck([110, 110, 87.3, 98][(k // 2) % 4], 0.25, 0.26), v)
        t += b; k += 1
music(); MUS = np.stack([L.copy(), R.copy()], 1)
# ---------- эффекты ----------
horde(0, 2.5, 0.75); add(0, whoosh(0.4, 200, 1500), 0.8); add(0.02, groan(0.9, 120), 1.3, -0.3)
for i in range(8): add(0.05 + i * 0.27, step(), 0.7)
add(0.95, whoosh(0.9, 200, 1300), 0.5); add(1.95, groan(0.55, 82), 1.7)
horde(2.5, 3.8, 0.45); [add(2.6 + i * 0.3, M(step() * 0.5, creak(0.18, 260) * 0.4), 0.7) for i in range(4)]
horde(3.8, 4.4, 0.25); add(4.35, creak(0.42, 130), 0.9); add(4.77, crack(), 1.5); add(5.16, whoosh(1.0, 200, 1800), 0.9); horde(5.1, 7.35, 0.9); add(6.35, thud(0.3, 80), 1.0); add(6.9, groan(0.5, 110), 1.5)
for i in range(9): add(7.52 + i * 0.16, knock(200 + rs.rand() * 140), 0.75, rs.rand() - 0.5)
add(7.4, whoosh(0.4), 0.6); horde(7.4, 9.0, 0.2); horde(9.0, 11.3, 0.17); horde(11.3, 13.0, 0.3)
t = tt(1.6); add(11.35, bp(noise(1.6), 300, 1800) * np.sin(np.pi * t / 1.6) ** 1.5 * 0.5, 0.8)
for i in range(13): add(11.35 + i * 0.125, tone(1900 if i % 2 else 1500, 0.05, 70), 0.35)
for k in range(5): add(12.05 + k * 0.11, tone(4300, 0.05, 30) * 0.3, 0.35, 0.5)
for i in range(4): add(13.32 + i * 0.13, clank(1500) * 0.4, 0.5)
add(14.05, M(pluck(196, 0.6, 0.3), pluck(185, 0.6, 0.2)), 0.8)
for i in range(4): add(14.5 + i * 0.27, M(step() * 0.4, creak(0.15, 200) * 0.4), 0.7)
add(15.5, knock(140), 0.9); add(16.08, clank(2200), 0.6); add(16.4, whoosh(0.55), 0.8); horde(17.4, 19.0, 0.4)
for i in range(4): add(19.08 + i * 0.16, creak(0.12, 300), 0.5, -0.3)
for i in range(7): add(19.74 + i * 0.15, step(), 0.75, -0.2)
for i in range(18): add(20.8 + i * 0.058 + 0.2, clank(1300 + rs.rand() * 900), 0.42, rs.rand() - 0.5)
for i in range(4): add(21.95 + i * 0.19, M(step(), clank(1700) * 0.25), 0.7)
for i in range(16): add(22.75 + i * 0.115, knock(180 + rs.rand() * 200), 0.6, rs.rand() - 0.5)
add(22.7, whoosh(0.5), 0.7); add(24.45, clank(2600), 0.35); horde(22.8, 24.7, 0.14)
for i in range(16): add(24.9 + i * 0.08, drip(1100 + rs.rand() * 900), 0.35, rs.rand() - 0.5)
for i in range(6): add(25.0 + i * 0.13, tone(500 + i * 90, 0.12, 25), 0.3)
add(26.22, rain(2.25), 1.0); [add(26.8 + i * 0.13, drip(900 + rs.rand() * 700), 0.45, 0.1) for i in range(11)]
[add(28.45 + i * 0.09, tone(f, 0.7, 5, (1, 2, 3)) * 0.35, 0.7) for i, f in enumerate((523.3, 659.3, 784, 1046.5))]; horde(29.5, 33.4, 0.18); add(32.1, tone(1318, 0.5, 9, (1, 2)) * 0.4, 0.6)

fx = np.stack([L, R], 1) - MUS; ref = MUS + fx; sfx = MUS + 0.75 * fx
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-f', 's16le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
v = np.frombuffer(raw, '<i2').reshape(-1, 2) / 32768.0; voice = np.zeros((N, 2)); n = min(len(v), N); voice[:n] = v[:n]
e = uniform_filter1d(np.abs(voice).mean(1), int(0.08 * SR)); duck = 1 - 0.45 * np.clip(e / e.max() * 4, 0, 1); sfx *= duck[:, None]; ref *= duck[:, None]
pk = np.abs(ref).max(); sfx = np.tanh(sfx / (pk * 0.35)) / np.abs(np.tanh(ref / (pk * 0.35))).max() * 0.14
voice = voice / np.abs(voice).max() * 0.9; mx = np.tanh((sfx + voice) * 1.05); k = int(0.4 * SR); mx[-k:] *= np.linspace(1, 0, k)[:, None]
with wave.open(sys.argv[2], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('ok', sys.argv[2], 'sfx rms', np.sqrt((sfx ** 2).mean()).round(4), 'voice rms', np.sqrt((voice ** 2).mean()).round(4))
