// Увеличить цветовые текстуры персонажа вдвое (Real-ESRGAN x2, нейросеть) и пересобрать .glb.
//   Подготовка (один раз, во временной папке TMP):
//     python3 -m venv $TMP/esr && $TMP/esr/bin/pip install torch --index-url https://download.pytorch.org/whl/cpu && $TMP/esr/bin/pip install numpy pillow
//     curl -L -o $TMP/x2.pth https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.1/RealESRGAN_x2plus.pth
//     (в папке со скриптом) npm i @gltf-transform/core @gltf-transform/extensions meshoptimizer
//   Запуск: PY=$TMP/esr/bin/python WEIGHTS=$TMP/x2.pth node tools/texture_upscale/upscale_glb.mjs in.glb out.glb
//   Карты нормалей не трогаются; цветовые 1024 → 2048, webp q90. ~1 мин на текстуру (CPU).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { execFileSync } from 'child_process';
import fs from 'fs'; import path from 'path';
const [, , inp, out] = process.argv; const PY = process.env.PY || 'python3', W = process.env.WEIGHTS, UP = new URL('./esrgan_x2.py', import.meta.url).pathname; import os from 'os';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(inp); const root = doc.getRoot();
const color = new Set(); for (const m of root.listMaterials()) { const t = m.getBaseColorTexture(); if (t) color.add(t); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'up-'));
for (const [i, t] of [...color].entries()) {
  const src = path.join(tmp, i + '.' + (t.getMimeType().split('/')[1] || 'png')), up = path.join(tmp, i + '_x2.png'), enc = path.join(tmp, i + '.webp');
  fs.writeFileSync(src, t.getImage());
  execFileSync(PY, ['-I', UP, W, src, up], { stdio: 'inherit' });
  execFileSync(PY, ['-I', '-c', 'import sys;from PIL import Image;im=Image.open(sys.argv[1]);im.save(sys.argv[2],"WEBP",quality=90,method=6)', up, enc]);
  t.setImage(new Uint8Array(fs.readFileSync(enc))).setMimeType('image/webp');
  console.log(path.basename(inp), t.getName() || i, (fs.statSync(enc).size / 1024 | 0) + 'k');
}
await io.write(out, doc); fs.rmSync(tmp, { recursive: true, force: true });
console.log('done', out, (fs.statSync(out).size / 1e6).toFixed(1) + 'MB');
