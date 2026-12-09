// Mixamo-FBX → .glb (меш + скелет + анимации). Файлы должны лежать внутри репозитория (их раздаёт локальный сервер).
//  Один персонаж:  node tools/mixamo_to_glb.js out.glb base.fbx Idle.fbx Walk.fbx ...   (меш из первого файла, клип = имя файла)
//  Пакетно:        node tools/mixamo_to_glb.js --out dir/ --anims Idle.fbx Walk.fbx ... --bases Ch01.fbx Ch02.fbx ...
//                  (каждый base получает свои клипы (если есть) + все --anims; анимации грузятся один раз)
// Имена костей приводятся к 'mixamorig<Кость>' (у разных персонажей Mixamo префиксы mixamorig:, mixamorig1:, mixamorig12: …),
// перемещение Hips в чужих клипах масштабируется под рост персонажа. Затем сжать:
//   npx @gltf-transform/cli optimize out.glb src/assets/characters/<Имя>.glb --compress meshopt --texture-compress webp --texture-size 1024
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2);
let outDir = null, anims = [], bases = [], single = null;
if (argv[0] === '--out') { let cur = null; for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a === '--out') outDir = argv[++i]; else if (a === '--anims') cur = anims; else if (a === '--bases') cur = bases; else cur.push(a); } }
else { single = argv[0]; bases = [argv[1]]; anims = argv.slice(2); }
const rel = (f) => '/' + path.relative(ROOT, path.resolve(f)).split(path.sep).join('/');
const PAGE = `<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>`;
(async () => {
  const srv = http.createServer((req, res) => { if (req.url === '/') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(PAGE); return; }
    fs.readFile(path.join(ROOT, decodeURIComponent(req.url.split('?')[0])), (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': req.url.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); res.end(d); }); }).listen(0);
  const port = srv.address().port; const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--max-old-space-size=8192'] });
  const page = await browser.newPage(); page.on('console', (m) => { if (!/skinning weights|not supported/.test(m.text())) console.log('[page]', m.text()); });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(`http://localhost:${port}/`);
  await page.evaluate(async (animList) => {
    const THREE = await import('three'); const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js'); const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    const norm = (n) => n.replace(/^mixamorig\d*:?/, 'mixamorig');
    const ld = new FBXLoader();
    const hipsY = (root) => { let h = null; root.traverse((o) => { if (!h && o.isBone && /Hips$/.test(norm(o.name))) h = o; }); return h ? h.position.y : 1; };
    const clipOf = (o, name) => { const c = o.animations.reduce((a, b) => (b.duration > a.duration ? b : a), o.animations[0] || null); if (!c || c.duration < 0.1 || !c.tracks.length) return null;
      c.name = name; for (const tr of c.tracks) tr.name = norm(tr.name); return c; };
    const A = []; for (const f of animList) { const o = await ld.loadAsync(f); const c = clipOf(o, f.split('/').pop().replace(/\.fbx$/i, '')); if (c) A.push({ c, hy: hipsY(o) }); }
    window.__anims = A; window.__THREE = THREE; window.__ld = ld; window.__exp = new GLTFExporter(); window.__norm = norm; window.__clipOf = clipOf; window.__hipsY = hipsY;
    console.log('anims loaded:', A.map((a) => a.c.name + '/' + a.c.duration.toFixed(2)).join(' '));
  }, anims.map(rel));
  for (const b of bases) {
    const name = path.basename(b).replace(/\.fbx$/i, '').replace(/_nonPBR$/i, '');
    const out = single || path.join(outDir, name + '_raw.glb');
    if (outDir && fs.existsSync(out)) { console.log('skip (exists)', out); continue; }
    let b64; try { b64 = await page.evaluate(async (f) => {
      const THREE = window.__THREE, norm = window.__norm; const base = await window.__ld.loadAsync(f);
      base.traverse((o) => { o.name = norm(o.name); });
      const own = window.__clipOf(base, 'Own'); const clips = own ? [own] : []; const hy = window.__hipsY(base);
      for (const { c, hy: sy } of window.__anims) { const k = hy / sy; const cc = c.clone(); for (const tr of cc.tracks) if (/Hips\.position$/.test(tr.name) && Math.abs(k - 1) > 1e-3) for (let i = 0; i < tr.values.length; i++) tr.values[i] *= k; clips.push(cc); }
      const mats = []; base.traverse((m) => { if (!m.isMesh) return; const arr = Array.isArray(m.material) ? m.material : [m.material];
        const conv = arr.map((p) => { const s = new THREE.MeshStandardMaterial({ name: p.name, map: p.map, normalMap: p.normalMap, color: p.map ? 0xffffff : p.color, roughness: 0.8, metalness: 0 });
          if (p.alphaMap || p.transparent || /Hair|Eyelash|Lash|Brow/i.test(m.name + p.name)) { s.alphaMap = p.alphaMap; s.transparent = false; s.alphaTest = 0.4; s.side = THREE.DoubleSide; } return s; });
        m.material = Array.isArray(m.material) ? conv : conv[0]; mats.push(m.name); });
      // встроенные текстуры декодируются асинхронно — ждём (до 20 с), битые убираем
      const ok = (t) => t && t.image && (t.image.complete !== false) && (t.image.width || t.image.naturalWidth) > 0;
      const allTex = []; base.traverse((m) => { if (!m.isMesh) return; for (const mt of [].concat(m.material)) for (const k of ['map', 'normalMap', 'alphaMap']) if (mt[k]) allTex.push([mt, k]); });
      for (let i = 0; i < 200 && !allTex.every(([mt, k]) => ok(mt[k])); i++) await new Promise((r) => setTimeout(r, 100));
      for (const [mt, k] of allTex) if (!ok(mt[k])) { console.log('drop texture', mt.name, k); mt[k] = null; if (k === 'map') mt.color.set(0xb0a090); }
      console.log(f.split('/').pop(), 'meshes:', mats.join(','), 'clips:', clips.map((c) => c.name).join(','), 'hipsK:', (hy / (window.__anims[0]?.hy || hy)).toFixed(2));
      const buf = await window.__exp.parseAsync(base, { binary: true, animations: clips, onlyVisible: false });
      let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s);
    }, rel(b)); } catch (e) { console.log('FAILED', b, String(e.message).split('\n')[0]); continue; }
    fs.writeFileSync(out, Buffer.from(b64, 'base64')); console.log('wrote', out, (fs.statSync(out).size / 1e6).toFixed(1), 'MB');
  }
  await browser.close(); srv.close();
})();
