// Автопроверка сцены (window.CHK, ?chk=1): пересечения персонажей с декорацией и друг с другом + совпадающие плоскости (мерцание).
//   node tools/check_story.js stories/<name> <from> <to> <step>
const http = require('http'), fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const [story, from, to, step] = process.argv.slice(2); const ROOT = path.join(__dirname, '..');
(async () => { const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': { '.html': 'text/html', '.js': 'text/javascript' }[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); r.end(d); })).listen(0);
  await new Promise((r) => setTimeout(r, 100)); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(`http://localhost:${srv.address().port}/src/index.html?w=54&h=96&story=${story}&chk=1&noao=1`); await p.waitForFunction(() => window.READY, null, { timeout: 90000 });
  for (let t = +from; t < +to; t += +step) for (const l of await p.evaluate(async (t) => { await window.renderFrame(t); return window.CHK; }, t)) console.log(l); await b.close(); srv.close(); })();
