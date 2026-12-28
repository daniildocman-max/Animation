// Рывки в движении (стиль 5): прогоняет все кадры без отрисовки (&probe=1) и печатает скачки костей.
//   node scripts/check_motion.js stories/duel 56 "style=5" [порог м/кадр, 0.16]
// История должна при ?probe класть в window.PROBE { 'герой кость': [x, y, z] } (пример — src/stories/duel.js).
const http = require('http'), fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const [story, dur, extra = '', lim = '0.16'] = process.argv.slice(2), ROOT = path.join(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
(async () => {
  const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': types[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, r));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 64, height: 114 } });
  p.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await p.goto(`http://localhost:${srv.address().port}/src/index.html?w=64&h=114&q=draft&story=${story}&outfitSeed=5&probe=1&${extra}`); await p.waitForFunction(() => window.READY === true, null, { timeout: 120000 });
  const ev = await p.evaluate(async ([n, lim]) => { const out = {}; let a = null, v = {}; for (let f = 0; f < n; f++) { await window.renderFrame(f / 30); const c = window.PROBE; for (const k in c) { if (c[k].some((x) => !isFinite(x))) (out[k] ||= []).push([f / 30, NaN]); if (a && a[k]) { const d = c[k].map((x, i) => x - a[k][i]), pv = v[k] || [0, 0, 0], j = Math.hypot(...d.map((x, i) => x - pv[i])); if (j > lim) (out[k] ||= []).push([f / 30, j]); v[k] = d; } else delete v[k]; } a = c; } return out; }, [Math.round(dur * 30), +lim]);
  const byT = {}; for (const [k, l] of Object.entries(ev)) for (const [t, d] of l) (byT[t.toFixed(2)] ||= []).push(`${k} ${d.toFixed(2)}`);
  for (const t of Object.keys(byT).sort((x, y) => x - y)) console.log(t, byT[t].join(', ')); console.log('готово'); await b.close(); srv.close();
})();
