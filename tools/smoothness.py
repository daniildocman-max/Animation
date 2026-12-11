#!/usr/bin/env python3
"""Проверка плавности ролика: насколько резко меняется картинка между соседними кадрами.

    python3 tools/smoothness.py renders/<name>.mp4 [--top 8] [--limit 18]

Печатает среднюю разницу кадров и самые резкие скачки (время, величина). Скачок выше --limit
(по умолчанию 18 из 255) — это склейка, вспышка или рывок камеры. В плавном режиме стиля 3 такие скачки
допустимы только на сюжетном действии (удар, взрыв). Нужен только ffmpeg, без сторонних библиотек.
"""
import subprocess, sys

def main():
    a = sys.argv[1:]
    if not a: print(__doc__); sys.exit(1)
    path = a[0]; top = int(a[a.index('--top') + 1]) if '--top' in a else 8; limit = float(a[a.index('--limit') + 1]) if '--limit' in a else 18
    w, h = 54, 96
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-vf', f'scale={w}:{h}', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True, check=True).stdout
    n = len(raw) // (w * h); fr = [raw[i * w * h:(i + 1) * w * h] for i in range(n)]
    fps = 30.0
    d = [sum(abs(x - y) for x, y in zip(fr[i], fr[i + 1])) / (w * h) for i in range(n - 1)]
    print(f'кадров: {n}, средняя разница: {sum(d) / len(d):.1f}, максимум: {max(d):.1f}')
    print('самые резкие переходы (время, разница):')
    for v, i in sorted(((v, i) for i, v in enumerate(d)), reverse=True)[:top]:
        print(f'  {(i + 1) / fps:6.2f} с  {v:5.1f}' + ('   <-- скачок (склейка/вспышка/рывок?)' if v > limit else ''))
    bad = [i for i, v in enumerate(d) if v > limit]
    print('скачков выше порога:', len(bad))

if __name__ == '__main__':
    main()
