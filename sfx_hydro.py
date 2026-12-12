# Звук для «Гидроэлектростанция» (hydro.js, стиль 3): шум воды по планам, заслонка, струя, гул турбины, ток, импульсы, музыка.
# Usage: python3 sfx_hydro.py audio/hydro_voice.mp3 frames/hydro_mix.wav
import numpy as np, wave, sys, subprocess
SR = 48000; DUR = 48.5
N = int(SR * DUR); L = np.zeros(N); R = np.zeros(N)
rs = np.random.RandomState(11)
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
def lpf(x, fc):  # быстрый ФНЧ через FFT (мягкий срез)
    n = len(x); X = np.fft.rfft(x); f = np.fft.rfftfreq(n, 1 / SR); X *= 1 / np.sqrt(1 + (f / fc) ** 4); return np.fft.irfft(X, n)
def hp(x, fc):
    n = len(x); X = np.fft.rfft(x); f = np.fft.rfftfreq(n, 1 / SR); X *= (f / fc) ** 2 / np.sqrt(1 + (f / fc) ** 4); return np.fft.irfft(X, n)
def bp(x, lo, hi): return lpf(hp(x, lo), hi)
def sweep(f0, f1, d):
    t = tt(d); f = np.geomspace(f0, f1, len(t)); return np.sin(2 * np.pi * np.cumsum(f) / SR)
def tone(f, d, dec=6, harm=(1,)):
    t = tt(d); s = sum(np.sin(2 * np.pi * f * h * t) / (i + 1) for i, h in enumerate(harm)); return s * np.exp(-t * dec)
def M(*xs):
    n = max(len(x) for x in xs); o = np.zeros(n)
    for x in xs: o[:len(x)] += x
    return o
def curve(keys):
    tg = np.arange(N) / SR; return np.interp(tg, [k[0] for k in keys], [k[1] for k in keys])
def thud(d=0.35, f=70): t = tt(d); return np.sin(2 * np.pi * f * t * (1 - t)) * np.exp(-t * 14) + lpf(noise(d), 600) * np.exp(-t * 25) * 0.8
def clank(f=900): t = tt(0.6); return sum(np.sin(2 * np.pi * f * m * t) * np.exp(-t * (6 + m * 3)) for m in (1, 2.76, 5.4, 8.9)) * 0.4 + hp(noise(0.6), 3000) * np.exp(-t * 60) * 0.5
def whoosh(d=0.5, lo=300, hi=2500): t = tt(d); e = np.sin(np.pi * t / d) ** 2; return bp(noise(d), lo, hi) * e
def pluck(f, d=0.6, v=0.2):
    t = tt(d); x = sum(np.sin(2 * np.pi * f * h * t) * np.exp(-t * (5 + h * 2.5)) / h for h in (1, 2, 3, 4)); return x * env(len(t), 0.003, 0.08) * v
def choir(d, chord):
    t = tt(d); x = np.zeros(len(t))
    for f in chord:
        for dt in (-0.6, 0, 0.6): x += np.sin(2 * np.pi * (f + dt) * t + rs.rand() * 6) * (1 + 0.3 * np.sin(2 * np.pi * 5 * t))
    return lpf(x, 2500) / len(chord) / 3 * env(len(t), 0.6, 1.0) * 0.45
def harp(notes, gap=0.06):
    out = np.zeros(int(SR * (len(notes) * gap + 1.5)))
    for k, f in enumerate(notes): s = tone(f, 1.4, 3, (1, 2, 3)); i = int(k * gap * SR); out[i:i + len(s)] += s * 0.25
    return out
def click(f=2500): t = tt(0.05); return (hp(noise(0.05), 2000) * np.exp(-t * 160) + np.sin(2 * np.pi * f * t) * np.exp(-t * 120) * 0.6) * 0.8
def zap(d=0.35): t = tt(d); return M(hp(noise(d), 3000) * np.exp(-t * 10) * 0.4 * (0.5 + 0.5 * (rs.rand(len(t)) > 0.6)), sweep(180, 2400, d) * np.exp(-t * 6) * 0.18)
def birds(d):
    x = np.zeros(int(SR * d))
    for k in range(int(d * 1.2)):
        t0 = rs.rand() * (d - 0.5)
        for j in range(rs.randint(2, 5)):
            s = sweep(2500 + rs.rand() * 1500, 3500 + rs.rand() * 2000, 0.07) * env(int(0.07 * SR), 0.01, 0.03); i = int((t0 + j * 0.1) * SR); x[i:i + len(s)] += s * 0.08
    return x

# ---------------- шум воды: рёв водосброса (A), подводный гул (B), река (D/E) ----------------
roar = bp(noise(DUR), 120, 4200) * 0.55 + lpf(noise(DUR), 160) * 1.4
river = bp(noise(DUR), 400, 5000) * 0.3 * (0.75 + 0.25 * np.sin(2 * np.pi * 0.37 * np.arange(N) / SR) * np.sin(2 * np.pi * 0.11 * np.arange(N) / SR))
under = lpf(noise(DUR), 220) * 1.1
gA = curve([(0, 0.25), (1.8, 0.5), (3.4, 1.0), (9.4, 0.9), (10.1, 0), (50, 0)])
gB = curve([(0, 0), (9.4, 0), (10.1, 0.7), (16.8, 0.6), (17.3, 1.0), (24.0, 0.8), (26.0, 0.35), (32.9, 0.3), (33.4, 0), (50, 0)])
gR = curve([(0, 0), (32.8, 0), (33.5, 0.35), (37.6, 0.3), (38.6, 0.85), (42.5, 0.7), (44.5, 0.35), (50, 0.3)])
L += roar * gA + under * gB + river * gR; R += np.roll(roar, 900) * gA + np.roll(under, 500) * gB + np.roll(river, 700) * gR
add(0.0, whoosh(1.6, 300, 2500), 0.25, 0.3)                      # вертушка шелестит
add(2.6, whoosh(2.4, 150, 1800), 0.8)                             # отъезд камеры
add(5.1, thud(0.6, 50), 0.6)                                      # «Всё»
# --- водохранилище: поднимается и давит
add(10.0, lpf(noise(2.2), 300) * env(int(2.2 * SR), 0.6, 0.6) * 1.2, 0.8)
for i in range(5): add(12.2 + i * 0.12, thud(0.4, 45 + i * 4) * 0.5, 0.5)
add(13.4, sweep(90, 45, 1.6) * env(int(1.6 * SR), 0.1, 0.4) * 0.5, 0.9)     # «давит вниз»
add(14.5, M(sweep(400, 900, 0.6) * env(int(0.6 * SR), 0.05, 0.2) * 0.12, clank(1600) * 0.15), 0.6)  # сжатая пружина
add(15.15, clank(700) * 0.4, 0.6)
# --- заслонка и струя
add(16.42, M(clank(420) * 0.6, thud(0.4, 80) * 0.6), 0.9)
gw = tt(0.7); add(16.5, bp(noise(0.7), 300, 1200) * (0.6 + 0.4 * np.sin(2 * np.pi * 14 * gw)) * env(len(gw), 0.05, 0.2) * 0.6, 0.7)  # лебёдка
add(17.0, M(whoosh(1.9, 120, 3000) * 1.4, lpf(noise(1.9), 200) * env(int(1.9 * SR), 0.3, 0.2) * 1.5), 1.0)
add(18.7, M(thud(0.8, 55) * 1.2, clank(300) * 0.4, whoosh(0.6, 400, 4000)), 1.0)      # струя бьёт по лопастям
# --- турбина и генератор: гул нарастает
tg = np.arange(N) / SR; spin = np.clip((tg - 18.7) / 1.6, 0, 1) ** 2 * (tg < 33.2)
ph = 2 * np.pi * np.cumsum(42 + 26 * spin) / SR
hum = (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.25 * np.sin(3 * ph)) * 0.35 * spin + bp(noise(DUR), 600, 2500) * 0.05 * spin
whine = np.sin(2 * np.pi * np.cumsum(300 + 400 * spin) / SR) * 0.03 * spin
L += hum + whine; R += hum + whine
add(20.84, whoosh(1.2, 500, 3000), 0.3, -0.4)
add(25.7, M(clank(900) * 0.2, whoosh(1.0, 200, 1500) * 0.6), 0.6)
add(27.78, sweep(220, 330, 0.5) * env(int(0.5 * SR), 0.05, 0.2) * 0.15, 0.6)   # магнит
mag = np.sin(2 * np.pi * 100 * tg) * 0.05 * np.clip((tg - 31.3) / 1.2, 0, 1) * (tg < 33.2)                 # гудение 100 Гц — ток
L += mag; R += mag
add(31.4, zap(0.5), 0.5, -0.3); add(32.0, zap(0.4), 0.5, 0.3); add(32.6, M(zap(0.8) * 1.4, thud(0.5, 60) * 0.6), 0.9)
# --- ЛЭП: импульсы летят, щелчок в розетке
add(33.6, clank(1200) * 0.12, 0.4)
for i in range(10): add(35.0 + i * 0.27, M(zap(0.18) * 0.6, sweep(800, 2400, 0.15) * env(int(0.15 * SR), 0.01, 0.05) * 0.08), 0.45, -0.5 + i * 0.1)
add(35.0, whoosh(2.6, 400, 3500), 0.55)
add(37.68, M(click(3000), zap(0.3) * 0.7), 0.9)
# --- финал: птицы, заряд
add(38.3, birds(10.0), 0.6)
add(45.88, M(tone(1568, 0.8, 5, (1, 2)) * 0.2, tone(2093, 0.8, 5) * 0.15), 0.7)
add(46.6, harp([523.25, 659.25, 783.99, 1046.5, 1318.5]), 0.5)

# ---------------- музыка: тихая пульсация + аккорды ----------------
def music():
    bpm = 104; e = 60 / bpm / 2; t = 0.0; k = 0
    Tn = [110.0, 130.81, 164.81, 130.81, 98.0, 123.47, 146.83, 123.47]
    while t < DUR - 1.0:
        tense = 9.9 < t < 15.6
        add(t, tone(Tn[k % 8] / 2, 0.25, 9, (1, 2, 3)) * (0.14 if tense else 0.1), 1.0)
        if k % 2 == 1: add(t, pluck(Tn[k % 8] * (2 if t < 33 else 4), 0.5, 0.06), 1.0, -0.3 if k % 4 == 1 else 0.3)
        k += 1; t += e
    for t0, d, ch in [(0.0, 5.1, (110.0, 130.81, 164.81)), (5.1, 4.7, (98.0, 123.47, 146.83)), (9.8, 5.8, (103.83, 130.81, 155.56)), (15.6, 9.1, (110.0, 138.59, 164.81)),
                      (24.7, 8.3, (98.0, 123.47, 146.83)), (33.0, 5.3, (110.0, 138.59, 164.81)), (38.3, 4.7, (98.0, 123.47, 146.83)), (43.0, 5.5, (130.81, 164.81, 196.0, 261.6))]:
        add(t0, choir(d, ch) * 0.8, 1.0)
music()

# ---------------- сведение с голосом ----------------
sfx = np.stack([L, R], 1)
voice = np.zeros_like(sfx)
if len(sys.argv) > 2:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-f', 's16le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout
    v = np.frombuffer(raw, '<i2').reshape(-1, 2) / 32768.0; n = min(len(v), N); voice[:n] = v[:n]
    e = np.abs(voice).mean(1); win = int(0.08 * SR); e = np.convolve(e, np.ones(win) / win, 'same'); e = e / (e.max() + 1e-9)
    sfx *= (1 - 0.45 * np.clip(e * 4, 0, 1))[:, None]
    out = sys.argv[2]
else:
    out = sys.argv[1] if len(sys.argv) > 1 else 'sfx_hydro.wav'
pk = np.abs(sfx).max(); sfx = sfx / pk * 0.14
vp = np.abs(voice).max() or 1; voice = voice / vp * 0.9
mx = np.tanh((sfx + voice) * 1.05)
mx[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype('<i2').tobytes())
print('wrote', out)
