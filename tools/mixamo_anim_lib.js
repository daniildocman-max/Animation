// Общая библиотека Mixamo-анимаций: один .glb со скелетом (без меша) и всеми клипами — подходит любому Mixamo-персонажу.
//   node tools/mixamo_anim_lib.js out.glb skeleton.fbx anim1.fbx anim2.fbx ...
//   npx @gltf-transform/cli optimize out.glb src/assets/characters/anims/mixamo_anims.glb --compress meshopt
// Имя клипа = имя файла без пробелов и скобок: «Sneak Walk (2).fbx» → SneakWalk2. Кости → 'mixamorig<Кость>'.
// Рядом пишется out.json: [{name, dur, drift:[dx,dz]/с в единицах скелета}] — для списка анимаций в docs.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const [out, skel, ...anims] = process.argv.slice(2);
const rel = (f) => '/' + path.relative(ROOT, path.resolve(f)).split(path.sep).map(encodeURIComponent).join('/');
const clipName = (f) => path.basename(f).replace(/\.fbx$/i, '').replace(/\s*\((\d+)\)/g, '$1').replace(/[^A-Za-z0-9]+(.)?/g, (m, c) => (c ? c.toUpperCase() : ''));
const PAGE = `<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>`;
(async () => {
  const srv = http.createServer((req, res) => { if (req.url === '/') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(PAGE); return; }
    fs.readFile(path.join(ROOT, decodeURIComponent(req.url.split('?')[0])), (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': req.url.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); res.end(d); }); }).listen(0);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--max-old-space-size=8192'] });
  const page = await browser.newPage(); page.on('console', (m) => { if (!/skinning weights|not supported/.test(m.text())) console.log('[page]', m.text()); });
  await page.goto(`http://localhost:${srv.address().port}/`);
  const res = await page.evaluate(async ([skelUrl, list]) => {
    const THREE = await import('three'); const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js'); const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    const norm = (n) => n.replace(/^mixamorig\d*:?/, 'mixamorig'); const ld = new FBXLoader();
    const sk = await ld.loadAsync(skelUrl); const drop = []; sk.traverse((o) => { o.name = norm(o.name); if (o.isMesh) drop.push(o); }); for (const m of drop) m.parent.remove(m);
    const hips = sk.getObjectByName('mixamorigHips'); const hy = hips.position.y;
    const clips = [], info = [], seen = new Set();
    for (const [url, name] of list) { let o; try { o = await ld.loadAsync(url); } catch (e) { console.log('FAILED', name, e.message); continue; }
      const c = o.animations.reduce((a, b) => (b.duration > a.duration ? b : a), o.animations[0] || null); if (!c || !c.tracks.length) { console.log('no anim', name); continue; }
      if (c.duration < 0.05) { // поза из одного кадра → статичный клип 1 с
        c.tracks = c.tracks.map((tr) => { const n = tr.getValueSize(); const T = tr.constructor; return new T(tr.name, [0, 1], [...tr.values.slice(0, n), ...tr.values.slice(0, n)]); }); c.duration = 1; }
      let h0 = null; o.traverse((q) => { if (!h0 && /Hips$/.test(norm(q.name)) && q.isBone) h0 = q; }); const k = h0 ? hy / h0.position.y : 1;
      c.name = name; c.tracks = c.tracks.filter((tr) => { tr.name = norm(tr.name); return sk.getObjectByName(tr.name.split('.')[0]); });
      for (const tr of c.tracks) if (/Hips\.position$/.test(tr.name) && Math.abs(k - 1) > 1e-3) for (let i = 0; i < tr.values.length; i++) tr.values[i] *= k;
      const hp = c.tracks.find((tr) => /Hips\.position$/.test(tr.name)); const v = hp ? hp.values : [0, 0, 0]; const L = v.length;
      if (seen.has(name)) continue; seen.add(name); clips.push(c); info.push({ name, dur: +c.duration.toFixed(2), drift: [+((v[L - 3] - v[0]) / c.duration).toFixed(1), +((v[L - 1] - v[2]) / c.duration).toFixed(1)], dy: +((v[L - 2] - v[1])).toFixed(1) }); }
    const buf = await new GLTFExporter().parseAsync(sk, { binary: true, animations: clips, onlyVisible: false });
    let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return { b64: btoa(s), info, hy };
  }, [rel(skel), anims.map((f) => [rel(f), clipName(f)])]);
  fs.writeFileSync(out, Buffer.from(res.b64, 'base64')); fs.writeFileSync(out.replace(/\.glb$/, '.json'), JSON.stringify(res.info, null, 0));
  console.log('wrote', out, (fs.statSync(out).size / 1e6).toFixed(1), 'MB,', res.info.length, 'clips, hipsY', res.hy.toFixed(1));
  await browser.close(); srv.close();
})();
