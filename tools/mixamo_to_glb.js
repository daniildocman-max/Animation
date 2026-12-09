// Склейка Mixamo-FBX в один .glb: меш и скелет из первого файла, анимации из всех (имя клипа = имя файла).
// Использование: node tools/mixamo_to_glb.js out.glb base.fbx Idle.fbx Walk.fbx Run.fbx ...
// (файлы — внутри репозитория; дальше сжать: npx @gltf-transform/cli optimize out.glb out_opt.glb --compress meshopt --texture-compress webp --texture-size 1024)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const [out, ...files] = process.argv.slice(2);
const rel = (f) => '/' + path.relative(ROOT, path.resolve(f)).split(path.sep).join('/');
const PAGE = `<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>`;
(async () => {
  const srv = http.createServer((req, res) => { if (req.url === '/') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(PAGE); return; }
    fs.readFile(path.join(ROOT, decodeURIComponent(req.url.split('?')[0])), (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': req.url.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); res.end(d); }); }).listen(0);
  const port = srv.address().port; const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage(); page.on('console', (m) => { if (!/skinning weights|not supported/.test(m.text())) console.log('[page]', m.text()); });
  await page.goto(`http://localhost:${port}/`);
  const b64 = await page.evaluate(async (list) => {
    const THREE = await import('three'); const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js'); const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    const ld = new FBXLoader(); const base = await ld.loadAsync(list[0]); const clips = [];
    for (const f of list) { const o = f === list[0] ? base : await ld.loadAsync(f); const c = o.animations.reduce((a, b) => (b.duration > a.duration ? b : a)); c.name = f.split('/').pop().replace(/\.fbx$/i, ''); clips.push(c);
      const hips = c.tracks.find((t) => /Hips\.position/.test(t.name)); const v = hips.values; console.log(c.name, c.duration.toFixed(2) + 's', 'hips dx,dz', (v[v.length - 3] - v[0]).toFixed(1), (v[v.length - 1] - v[2]).toFixed(1)); }
    // materials: Phong → Standard (glTF), alpha for hair/lashes
    const imgs = []; base.traverse((m) => { if (!m.isMesh) return; const arr = Array.isArray(m.material) ? m.material : [m.material];
      const conv = arr.map((p) => { const s = new THREE.MeshStandardMaterial({ name: p.name, map: p.map, normalMap: p.normalMap, color: p.map ? 0xffffff : p.color, roughness: 0.8, metalness: 0 });
        if (p.alphaMap || p.transparent || /Hair|Eyelash/i.test(m.name)) { s.alphaMap = p.alphaMap; s.transparent = false; s.alphaTest = 0.4; s.side = THREE.DoubleSide; } return s; });
      m.material = Array.isArray(m.material) ? conv : conv[0]; imgs.push(m.name + ':' + conv.map((c) => c.name + (c.map ? '+map' : '') + (c.alphaMap ? '+alpha' : '')).join(',')); });
    console.log('meshes', imgs.join(' | '));
    const buf = await new GLTFExporter().parseAsync(base, { binary: true, animations: clips, onlyVisible: false });
    let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s);
  }, files.map(rel));
  fs.writeFileSync(out, Buffer.from(b64, 'base64')); console.log('wrote', out, (fs.statSync(out).size / 1e6).toFixed(1), 'MB');
  await browser.close(); srv.close();
})();
