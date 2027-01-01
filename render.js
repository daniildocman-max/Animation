// Usage:
//  node render.js stills  --times 1,2.5,10 [--w 540 --h 960] [--out dir] [--page test]
//  add --story stories/<name> to render src/stories/<name>.js instead of src/story.js
//  node render.js video   --out out.mp4 [--w 1080 --h 1920] [--from 0 --to 35] [--q final] [--workers 2] [--seed N] [--frames dir]
//  --ss 2 — суперсэмплинг: кадр рендерится в 2× размере и уменьшается (гладкие края, без ряби мелких деталей; ≈3–4× дольше); в стиле 5 включён по умолчанию
//  --fps 60 — плавное видео: вдвое больше кадров (по умолчанию 30)
//  --seed N — зерно случайных нарядов стиля 3 (по умолчанию новое при каждом запуске, печатается в консоль)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const mode = args[0];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const W = +opt('w', 540), H = +opt('h', 960), FPS = +opt('fps', 30);
const SS = Math.max(1, +opt('ss', /(^|&)style=5(&|$)/.test(opt('extra', '')) ? 2 : 1));   // суперсэмплинг: рендер в W·SS × H·SS, затем уменьшение до W × H
const Q = opt('q', 'draft');
// случайные наряды стиля 3: одно зерно на весь запуск (все потоки получают одно и то же) — повторить: --seed N
const SEED = opt('seed') != null ? +opt('seed') : Math.floor(Math.random() * 100000);
const ROOT = __dirname;

const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg' };
function serve() {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
      fs.readFile(p, (e, d) => { if (e) { rsp.writeHead(404); rsp.end(); return; } rsp.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); rsp.end(d); });
    }).listen(0, () => res(srv));
  });
}

async function openPage(browser, port) {
  const page = await browser.newPage({ viewport: { width: W * SS, height: H * SS } });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(`http://localhost:${port}/src/index.html?w=${W * SS}&h=${H * SS}&q=${Q}${opt("page") ? "&test=" + opt("page") : ""}${opt("story") ? "&story=" + opt("story") : ""}${opt("extra") ? "&" + opt("extra") : ""}&outfitSeed=${SEED}`);
  await page.waitForFunction(() => window.READY === true, null, { timeout: 120000 });
  return page;
}
async function grab(page, t, fmt = 'jpeg') {
  const url = await page.evaluate(async ([t, fmt, W, H, SS]) => { await window.renderFrame(t); const cv = document.querySelector('canvas');
    if (SS === 1) return cv.toDataURL('image/' + fmt, 0.98);
    // уменьшение по шагам ×2 с высоким качеством сглаживания
    let src = cv, w = cv.width, h = cv.height;
    while (w > W) { const nw = Math.max(W, Math.round(w / 2)), nh = Math.max(H, Math.round(h / 2)); const c2 = document.createElement('canvas'); c2.width = nw; c2.height = nh;
      const g = c2.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, nw, nh); src = c2; w = nw; h = nh; }
    return src.toDataURL('image/' + fmt, 0.98); }, [t, fmt, W, H, SS]);
  return Buffer.from(url.split(',')[1], 'base64');
}

(async () => {
  const srv = await serve(); const port = srv.address().port;
  console.log(`Наряды: зерно ${SEED} (повторить этот вариант: --seed ${SEED})`);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  if (mode === 'stills') {
    const out = opt('out', path.join(ROOT, 'frames'));
    fs.mkdirSync(out, { recursive: true });
    const page = await openPage(browser, port);
    const times = opt('times', '0').split(',').map(Number);
    for (const t of times) {
      const t0 = Date.now();
      const buf = await grab(page, t, 'png');
      const f = path.join(out, `t_${t.toFixed(2).padStart(6, '0')}.png`);
      fs.writeFileSync(f, buf); console.log(f, Date.now() - t0, 'ms');
    }
  } else if (mode === 'video') {
    const out = opt('out', path.join(ROOT, 'out.mp4'));
    const from = +opt('from', 0), to = +opt('to', 63.5);
    const workers = +opt('workers', 2);
    const dir = opt('frames') ? path.resolve(opt('frames')) : path.join(ROOT, 'frames', 'seq'); /* свой каталог — для параллельных процессов */ fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const n0 = Math.round(from * FPS), n1 = Math.round(to * FPS);
    let next = n0; const t0 = Date.now(); let done = 0;
    await Promise.all(Array.from({ length: workers }, async () => {
      const page = await openPage(browser, port);
      while (next < n1) {
        const f = next++;
        const buf = await grab(page, f / FPS, 'jpeg');
        fs.writeFileSync(path.join(dir, `f_${String(f - n0).padStart(5, '0')}.jpg`), buf);
        if (++done % 30 === 0) { const el = (Date.now() - t0) / 1000; console.log(`${done}/${n1 - n0} frames, ${(el / done).toFixed(2)} s/frame, eta ${((n1 - n0 - done) * el / done / 60).toFixed(1)} min`); }
      }
      await page.close();
    }));
    const audio = opt('audio');
    const ff = ['-y', '-framerate', String(FPS), '-i', path.join(dir, 'f_%05d.jpg')];
    if (audio) ff.push('-i', audio, '-c:a', 'aac', '-b:a', '192k', '-shortest');
    ff.push('-c:v', 'libx264', '-preset', 'slow', '-crf', Q === 'final' ? '16' : '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out);
    await new Promise((r) => spawn('ffmpeg', ff, { stdio: 'inherit' }).on('close', r));
    console.log('wrote', out);
  }
  await browser.close(); srv.close();
})();
