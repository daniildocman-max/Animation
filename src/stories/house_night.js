// «Дом: день → ночь» — короткий шоурил стиля 3 (15 с): готовый дом, рядом стоит мужчина.
// Планы-пролёты с растворением 0,7 с: общий план → дом и герой → вид с фонарём, в котором день сменяется ночью:
// солнце садится, небо темнеет, в окнах по очереди загорается тёплый свет, затем фонарь у дома.
// Свет окон — RectAreaLight (мягкий прямоугольный источник размером с окно), фонарь — SpotLight с полной полутенью
// + слабый PointLight; ничего не даёт жёстких теней. Рендер:
//   node render.js video --story stories/house_night --out renders/house_night.mp4 --from 0 --to 15 --w 1080 --h 1920 --ss 2 --q final
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, seg, smooth, rng, canvasTex } from '../lib.js';
import { realEnv, pbr, realReady, makeRealTree, realHouse, RealGrade, smoothCamera, makeDissolve, renderShots, addRimLight } from '../real.js';
import { makeHouse } from './tornado_models.js';
import { castMember } from '../cast.js';
import { charactersReady } from '../characters.js';
import { loadModel, modelReady } from '../models.js';
import { makeRealCar } from '../car.js';

export const DURATION = 15;
const QS = new URLSearchParams(location.search);
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
// день → ночь внутри третьего плана
const T_DUSK0 = 9.4, T_DUSK1 = 12.2;                // закат и сумерки
const T_WIN0 = 11.9, T_LAMP = 13.0;                 // окна загораются по очереди, затем фонарь
const nightK = (t) => smooth(seg(t, T_DUSK0, T_DUSK1));
const goldK = (t) => Math.sin(Math.PI * clamp(seg(t, T_DUSK0 - 0.4, T_DUSK1 - 0.6)));   // тёплый закатный свет посередине

export async function init(renderer, W, H) {
  RectAreaLightUniformsLib.init();
  const scene = new THREE.Scene();
  await realEnv(renderer, scene, { bg: 'sky_partly_cloudy_2k.hdr', bgIntensity: 1.0, exposure: 1.0 });
  scene.fog = new THREE.Fog(0xb2c6dc, 45, 520);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.05, 3000);
  const sun = new THREE.DirectionalLight(0xffe9cc, 2.9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 90 }); scene.add(sun); scene.add(sun.target);
  const moon = new THREE.DirectionalLight(0x8fa8ff, 0); moon.position.set(14, 18, 10); scene.add(moon);   // лунный «заполняющий» свет без теней
  const rim = addRimLight(scene, sun, { intensity: 0.45, color: 0xe4ecff });

  // ---------- небо сумерек и ночи: сфера поверх HDRI, прозрачность растёт с nightK ----------
  const SKY = { n: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2500, 48, 24), new THREE.ShaderMaterial({ uniforms: SKY, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; varying vec2 vUv; void main(){ vD = normalize(position); vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float n; uniform sampler2D stars; varying vec3 vD; varying vec2 vUv;
      void main(){ float y = clamp(vD.y, -0.05, 1.0);
        vec3 dusk = mix(vec3(1.0, 0.55, 0.28), mix(vec3(0.55, 0.42, 0.62), vec3(0.16, 0.22, 0.42), smoothstep(0.08, 0.45, y)), smoothstep(0.0, 0.18, y));
        vec3 night = mix(vec3(0.07, 0.10, 0.18), vec3(0.012, 0.02, 0.05), smoothstep(0.0, 0.6, y));
        float k = smoothstep(0.45, 1.0, n); vec3 c = mix(dusk * (1.0 - 0.6 * k), night, k);
        vec3 d = normalize(vD) * 900.0; vec3 cell = floor(d); vec3 h = fract(sin(vec3(dot(cell, vec3(127.1, 311.7, 74.7)), dot(cell, vec3(269.5, 183.3, 246.1)), dot(cell, vec3(113.5, 271.9, 124.6)))) * 43758.5453);
        float st = step(0.993, h.x) * (1.0 - smoothstep(0.1, 0.36, length(d - cell - 0.2 - 0.6 * h))) * (0.35 + 0.65 * h.y * h.y);
        c += vec3(1.0, 0.95 + 0.05 * h.z, 0.88 + 0.12 * h.z) * st * smoothstep(0.75, 1.0, n) * smoothstep(0.05, 0.25, y) * 1.1;
        gl_FragColor = vec4(c, smoothstep(0.0, 0.55, n)); }` }));
  sky.renderOrder = -1; scene.add(sky);

  // ---------- земля, дорожка, трава ----------
  const grassM = pbr('leafy_grass', [1 / 4.5, 1 / 4.5], { normalScale: 1.5, color: 0xa8d488, res: '2k' });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), grassM); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  { const m = grassM; for (const k of ['map', 'normalMap', 'roughnessMap']) m[k].repeat.set(1400 / 4.5, 1400 / 4.5); }
  const pathM = pbr('rectangular_paving', [1, 6], { color: 0xd8d0c4 });
  const path = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 9.5), pathM); path.rotation.x = -Math.PI / 2; path.position.set(0, 0.012, 8.4); path.receiveShadow = true; scene.add(path);
  const tuftT = canvasTex(512, 512, (g, w, h) => { const r = rng(5); for (let i = 0; i < 150; i++) { const x = w / 2 + (r() - 0.5) * w * 0.85; const hh = h * (0.3 + r() * 0.65); const bw = 3 + r() * 4;
      const tx = x + (r() - 0.5) * 110, ty = h - hh, cx = x + (r() - 0.5) * 50, cy = h - hh * 0.55; const hue = 78 + r() * 32, sat = 42 + r() * 22, lit = 20 + r() * 14;
      const gr = g.createLinearGradient(0, h, 0, ty); gr.addColorStop(0, `hsl(${hue},${sat}%,${lit * 0.55}%)`); gr.addColorStop(0.6, `hsl(${hue},${sat}%,${lit + 8}%)`); gr.addColorStop(1, `hsl(${hue - 6},${sat - 8}%,${lit + 22}%)`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - bw, h); g.quadraticCurveTo(cx - bw * 0.5, cy, tx, ty); g.quadraticCurveTo(cx + bw * 0.5, cy, x + bw, h); g.closePath(); g.fill(); } });
  // трава пучками — только у дома густо у дома и плавно реже/мельче к краю (до 19 м): издалека пучки выглядят «комками»
  const tufts = (() => { const N = 22000; const tg = new THREE.PlaneGeometry(0.55, 0.34).translate(0, 0.16, 0); { const nn = tg.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 0.96, 0.28); }
    const tm = new THREE.MeshStandardMaterial({ map: tuftT, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1 });   // нормали вверх и одинаковые с обеих сторон: трава освещается мягко, без бликов от фар и фонаря
    tm.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
    const im = new THREE.InstancedMesh(tg, tm, N);
    const r = rng(11); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(0, 0, 0), col = new THREE.Color();
    for (let i = 0; i < N; i++) { let x, z; do { const a = r() * Math.PI * 2, d = 7 * Math.sqrt(-2 * Math.log(1 - r() * 0.9995)); x = Math.cos(a) * d; z = Math.sin(a) * d + 4; } while (Math.hypot(x, z - 4) > 19 || (Math.abs(x) < 5.2 && Math.abs(z) < 4.2) || (Math.abs(x) < 1.1 && z > 3.4 && z < 13.4) || (Math.abs(x - 4.3) < 1.5 && Math.abs(z - 7.2) < 3.2));
      q.setFromAxisAngle(UP, r() * Math.PI); const dd = Math.hypot(x, z - 4); const k = (0.55 + r() * 0.75) * (1 - 0.65 * smooth(seg(dd, 9, 19))); s.set(k, k * (0.8 + r() * 0.5), k); m.compose(V(x, 0, z), q, s); im.setMatrixAt(i, m); im.setColorAt(i, col.setHSL(0.22 + r() * 0.07, 0.25 + r() * 0.2, 0.5 + r() * 0.25)); }
    im.receiveShadow = true; scene.add(im); return im; })();

  // ---------- дом: два этажа, штукатурка, черепица; окна — по очереди загораются ----------
  const house = realHouse(makeHouse(9, 7, 5.6, '#efe3cc', '#8a3a2a', 3, 2), '#efe3cc'); scene.add(house);
  house.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  house.updateMatrixWorld(true);
  // «интерьер» за стеклом ночью: тёплый свет, ярче к центру и вниз (лампа в комнате), шторы по бокам
  const roomT = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w * 0.5, h * 0.75, 4, w * 0.5, h * 0.6, w * 0.8); gr.addColorStop(0, '#fff0d0'); gr.addColorStop(0.5, '#f0a860'); gr.addColorStop(1, '#8a4a28'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (const sx of [0, 1]) { const cg = g.createLinearGradient(sx ? w : 0, 0, sx ? w * 0.72 : w * 0.28, 0); cg.addColorStop(0, 'rgba(120,40,30,0.95)'); cg.addColorStop(0.7, 'rgba(160,70,40,0.75)'); cg.addColorStop(1, 'rgba(160,70,40,0)'); g.fillStyle = cg; g.fillRect(sx ? w * 0.7 : 0, 0, w * 0.3, h); }
    g.fillStyle = 'rgba(60,30,20,0.5)'; g.fillRect(0, 0, w, h * 0.08); });
  const windows = []; house.traverse((o) => { if (o.isMesh && o.material && o.material.isMeshPhysicalMaterial) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xffffff); o.material.emissiveMap = roomT; o.material.emissiveIntensity = 0; windows.push(o); } });
  // мягкий свет из окон наружу: прямоугольник размером с окно, без теней
  const winLights = windows.map((w) => { const p = w.getWorldPosition(V(0, 0, 0)); const l = new THREE.RectAreaLight(0xffb36a, 0, 1.1, 1.2); l.position.copy(p).add(V(0, 0, 0.12)); l.lookAt(p.x, p.y - 0.6, p.z + 3); scene.add(l); return { w, l, p }; });
  winLights.sort((a, b) => (a.p.y - b.p.y) || (a.p.x - b.p.x));
  // лампа над дверью
  const porch = new THREE.PointLight(0xffc07a, 0, 7, 2); porch.position.set(0, 2.45, 3.95); scene.add(porch);
  const porchBulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshStandardMaterial({ color: 0xece6da, roughness: 0.35, emissive: 0xffc07a, emissiveIntensity: 0 })); porchBulb.position.set(0, 2.42, 3.62);
  { const br = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.16), new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.5, metalness: 0.6 })); br.position.set(0, 2.52, 3.56); scene.add(br); }   // кронштейн scene.add(porchBulb);

  // ---------- фонарь у дорожки: мягкий конус света вниз + слабое свечение вокруг ----------
  const lamp = await loadModel('street_lamp_01', { height: 3.9 }); lamp.position.set(1.6, 0, 10.2); lamp.rotation.y = Math.PI / 2; scene.add(lamp);
  lamp.updateMatrixWorld(true); const lb = new THREE.Box3().setFromObject(lamp); const head = V((lb.min.x + lb.max.x) / 2, lb.max.y - 0.35, (lb.min.z + lb.max.z) / 2);
  const lampGlow = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), new THREE.MeshStandardMaterial({ color: 0x302820, emissive: 0xffc27a, emissiveIntensity: 0 })); lampGlow.position.copy(head); scene.add(lampGlow);
  const lampSpot = new THREE.SpotLight(0xffc27a, 0, 16, 1.05, 1.0, 2); lampSpot.position.copy(head); lampSpot.target.position.set(head.x - 0.5, 0, head.z - 0.8); scene.add(lampSpot); scene.add(lampSpot.target);
  lampSpot.castShadow = true; lampSpot.shadow.mapSize.set(1024, 1024); lampSpot.shadow.radius = 8; lampSpot.shadow.bias = -0.0005; lampSpot.shadow.blurSamples = 16;
  const lampFill = new THREE.PointLight(0xffc27a, 0, 9, 2); lampFill.position.copy(head).add(V(0, -0.2, 0)); scene.add(lampFill);
  if (QS.get('lampinfo')) console.warn('[lamp] head', head.toArray().map((v) => v.toFixed(2)).join(','));

  // ---------- двор: кусты, скамейка, цветы в горшках ----------
  const bench = await loadModel('painted_wooden_bench'); bench.position.set(-3.9, 0, 5.3); bench.rotation.y = 0.25; scene.add(bench);
  for (const [x, z] of [[-1.3, 4.0], [1.3, 4.0]]) { const p = await loadModel('potted_plant_01', { height: 0.9 }); p.position.set(x, 0, z); scene.add(p); }
  for (const [x, z, ry, h] of [[-4.2, 4.4, 0.3, 0.9], [4.6, 3.9, 2.0, 0.8], [-5.8, -1, 1.2, 1.1], [5.9, 0.5, 2.6, 1.0]]) { const b = await loadModel('shrub_01', { height: h }); b.position.set(x, 0, z); b.rotation.y = ry; scene.add(b); }

  // ---------- машина у дома: носом к улице, ночью включены фары ----------
  const car = makeRealCar({ color: '#1f3f6e' }); car.position.set(4.3, 0, 7.0); car.rotation.y = -Math.PI / 2 + 0.06; scene.add(car);
  { const pad = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 6.2), pbr('rectangular_paving', [2, 4], { color: 0xc8c0b4 })); pad.rotation.x = -Math.PI / 2; pad.position.set(4.3, 0.011, 7.2); pad.receiveShadow = true; scene.add(pad); }   // площадка под машину
  // ---------- мужчина у дома ----------
  const man = await castMember('hero'); man.position.set(1.55, 0, 6.3); man.rotation.y = 0.5; scene.add(man);
  man.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  // ---------- деревья, соседние дома, дальний лес, холмы ----------
  const trees = []; { const r = rng(4); const spots = [[-9.5, -4, 7], [10, -6, 6.4], [-11, 7, 6], [11.5, 6, 6.8], [-7, -14, 5.8], [8, -15, 6.2]];
    for (let i = 0; i < 34; i++) { const a = r() * Math.PI * 2, d = 26 + r() * 100; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (z > 10 && Math.abs(x) < 30) continue; spots.push([x, z, 5 + r() * 3.5]); }
    spots.forEach(([x, z, h], i) => { const t = makeRealTree(h, i + 2); t.position.set(x, 0, z); t.rotation.y = i * 1.3; scene.add(t); trees.push(t); }); }
  const nbWindows = [];
  [[-22, -18, 0.4, '#e8dcc0', 1], [21, -22, -0.5, '#d8e4e8', 2], [-34, -34, 0.2, '#f0e0d0', 4], [30, -40, -0.3, '#e0d8c8', 5], [-40, 8, 1.6, '#e8e0d0', 6], [40, 10, -1.4, '#d8d0c0', 7]]
    .forEach(([x, z, ry, wc, sd]) => { const h = realHouse(makeHouse(7 + (sd % 2) * 1.5, 6, 3.3, wc, '#8a3a2a', sd, 1), wc); h.position.set(x, 0, z); h.rotation.y = ry; scene.add(h);
      h.traverse((o) => { if (o.isMesh && o.material && o.material.isMeshPhysicalMaterial) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xffb060); o.material.emissiveIntensity = 0; nbWindows.push(o); } }); });
  { const hm = pbr('leafy_grass', [60, 30], { color: 0x7aa060 }); const r = rng(9); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + r() * 0.3, d = 250 + r() * 120; const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), hm); hl.scale.set(90 + r() * 80, 10 + r() * 16, 60 + r() * 50); hl.position.set(Math.cos(a) * d, -2, Math.sin(a) * d); hl.rotation.y = r() * 3; scene.add(hl); } }
  const beltGeo = (() => { const r = rng(21); const parts = []; for (const [ox, oy, oz, rr] of [[0, 0, 0, 1], [0.45, 0.35, 0.2, 0.7], [-0.4, 0.3, -0.25, 0.72], [0.05, 0.75, 0.05, 0.6]]) {
      const g0 = new THREE.IcosahedronGeometry(rr, 3); g0.deleteAttribute('normal'); g0.deleteAttribute('uv'); const g = mergeVertices(g0); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); const n = 1 + 0.16 * Math.sin(v.x * 9 + v.y * 7) * Math.sin(v.z * 8 - v.y * 5) + 0.1 * (r() - 0.5); v.multiplyScalar(n); p.setXYZ(i, v.x + ox, v.y + oy, v.z + oz); } parts.push(g); }
    const g = mergeGeometries(parts); g.computeVertexNormals(); const p = g.attributes.position; const c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = 0.45 + 0.55 * clamp((p.getY(i) + 0.9) / 2.0) + (r() - 0.5) * 0.12; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; })();
  { const r = rng(14); const N = 900; const im = new THREE.InstancedMesh(beltGeo, new THREE.MeshStandardMaterial({ color: 0x3f6a32, roughness: 1, vertexColors: true }), N); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(0, 0, 0);
    for (let i = 0; i < N; i++) { const a = r() * Math.PI * 2, d = 95 + r() * 150; const h = 4 + r() * 5; s.set(h * (0.5 + r() * 0.3), h * 0.75, h * (0.5 + r() * 0.3)); m.compose(V(Math.cos(a) * d, h * 0.7, Math.sin(a) * d), q, s); im.setMatrixAt(i, m); im.setColorAt(i, new THREE.Color().setHSL(0.25 + r() * 0.06, 0.4, 0.2 + r() * 0.1)); } scene.add(im); }

  // ---------- камера: три плана-пролёта ----------
  const K = (t, pos, target, fov) => ({ t, pos, target, fov });
  const SHOTS = [
    { t0: -1, t1: 4.6, cam: smoothCamera([                                   // общий план: посёлок, дом в центре
      K(0.0, [20, 7.5, 34], [1.6, 3.0, 1], 40), K(2.3, [16.5, 6.2, 29], [1.6, 2.9, 1.5], 40), K(4.9, [13, 5.0, 24], [1.4, 2.7, 2], 40)]) },
    { t0: 4.6, t1: 8.8, cam: smoothCamera([                                  // дом и мужчина у дорожки
      K(4.3, [7.6, 1.75, 14.6], [0.9, 2.1, 4.6], 44), K(6.6, [6.0, 1.7, 13.4], [0.9, 2.05, 4.7], 43), K(9.1, [4.4, 1.65, 12.4], [0.9, 2.0, 4.8], 42)]) },
    { t0: 8.8, t1: 99, cam: smoothCamera([                                   // вид с фонарём: день → ночь
      K(8.5, [6.8, 2.3, 18.0], [-0.7, 2.4, 3.4], 44), K(11.8, [5.6, 2.1, 16.3], [-0.7, 2.3, 3.5], 43), K(15.2, [4.3, 1.9, 14.8], [-0.7, 2.2, 3.6], 42)]) },
  ];
  // ?still=x,y,z,tx,ty,tz,fov — один неподвижный ракурс на всё время (для кадров-превью дня/ночи)
  if (QS.get('still')) { const v = QS.get('still').split(',').map(Number); SHOTS.splice(0, SHOTS.length, { t0: -1, t1: 99, cam: smoothCamera([K(0, v.slice(0, 3), v.slice(3, 6), v[6] || 42), K(99, v.slice(0, 3), v.slice(3, 6), v[6] || 42)]) }); }

  // ---------- постобработка ----------
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, H); ao.updateGtaoMaterial({ radius: 0.3, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.blendIntensity = 0.7; composer.addPass(ao);
    const aoR = ao.render.bind(ao); ao.render = (...a) => { const hid = []; scene.traverse((o) => { if (o.visible && (o.isSprite || o.isPoints || (o.material && (o.material.transparent || o.material.alphaTest > 0)))) { o.visible = false; hid.push(o); } }); aoR(...a); for (const o of hid) o.visible = true; }; }
  const bokeh = QS.get('nodof') ? null : new BokehPass(scene, cam, { focus: 8, aperture: 0.0002, maxblur: 0.005 });
  if (bokeh) { composer.addPass(bokeh); const bkR = bokeh.render.bind(bokeh); bokeh.render = (...a) => { tufts.visible = false; sky.visible = false; bkR(...a); tufts.visible = true; sky.visible = true; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.22, 0.5, 0.88); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const dissolve = makeDissolve(renderer, composer, W, H);
  const grade = new ShaderPass(RealGrade); grade.uniforms.res.value.set(W, H); composer.addPass(grade);

  await Promise.all([realReady(), charactersReady(), modelReady()]);

  const fogDay = new THREE.Color(0xb2c6dc), fogGold = new THREE.Color(0xe6b08a), fogNight = new THREE.Color(0x141c2c), sunDay = new THREE.Color(0xffe9cc), sunGold = new THREE.Color(0xff9a50), c = new THREE.Color();
  let focusD = 8;
  function body(T, tw, camF) {
    const t = tw;
    const cp = camF(T, cam); focusD = Math.hypot(cp.pos[0] - cp.target[0], cp.pos[1] - cp.target[1], cp.pos[2] - cp.target[2]);
    const nk = nightK(t), gk = goldK(t);
    // солнце опускается к горизонту, теплеет и гаснет; ночью светит луна
    sun.position.set(lerp(-10, -26, nk), lerp(11, 1.5, nk), lerp(13, -4, nk)); sun.target.position.set(0, 0, 0);
    sun.intensity = 2.9 * (1 - smooth(seg(nk, 0.45, 0.85))) + gk * 0.3; sun.color.copy(sunDay).lerp(sunGold, Math.max(gk, smooth(seg(nk, 0.2, 0.7))));
    moon.intensity = 0.8 * smooth(seg(nk, 0.6, 1));
    rim.update(1 - nk);
    scene.backgroundIntensity = lerp(1, 0.15, nk); scene.environmentIntensity = lerp(1.0, 0.09, smooth(seg(nk, 0.1, 1)));
    SKY.n.value = nk;
    scene.fog.color.copy(fogDay).lerp(fogGold, gk * 0.6).lerp(fogNight, smooth(seg(nk, 0.5, 1))); scene.fog.near = lerp(45, 30, nk); scene.fog.far = lerp(520, 300, nk);
    // окна: загораются по очереди (каждое плавно за 0,35 с), свет мягкий; соседние дома — чуть позже
    winLights.forEach(({ w, l }, i) => { const k = smooth(seg(t, T_WIN0 + i * 0.22, T_WIN0 + i * 0.22 + 0.35)); w.material.emissiveIntensity = 1.5 * k; l.intensity = 6 * k; });
    nbWindows.forEach((w, i) => { const k = smooth(seg(t, T_WIN0 + 0.4 + (i % 7) * 0.18, T_WIN0 + 0.75 + (i % 7) * 0.18)); w.material.emissiveIntensity = 1.3 * k; });
    const pk = smooth(seg(t, T_WIN0 + 0.6, T_WIN0 + 0.95)); porch.intensity = 2.2 * pk; porchBulb.material.emissiveIntensity = 2.5 * pk;
    // фонарь: короткое «разгорание» с лёгким подрагиванием, затем ровный свет
    const lk = smooth(seg(t, T_LAMP, T_LAMP + 0.5)) * (t < T_LAMP + 0.5 ? 0.75 + 0.25 * Math.abs(Math.sin(t * 37)) : 1);
    lampSpot.intensity = 24 * lk; lampFill.intensity = 1.2 * lk; lampGlow.material.emissiveIntensity = 3 * lk;
    { const hk = smooth(seg(t, T_LAMP + 0.5, T_LAMP + 0.8)); car.setLights(hk, hk, 0.35); }   // лучи слабее: перед машиной трава, а не асфальт
    // герой: спокойно стоит, ночью чуть поворачивает голову к окнам (через смешение Idle)
    man.anim('Idle', t);
    for (const tr of trees) tr.userData.crown.rotation.z = Math.sin(t * 1.3 + tr.position.x) * 0.012;
    // цвет: ночью — холоднее, глубже виньетка, сильнее свечение источников
    grade.uniforms.time.value = T; grade.uniforms.flash.value = 0; grade.uniforms.fade.value = 0;
    grade.uniforms.sat.value = lerp(1.15, 1.05, nk) * lerp(1, 1.08, gk); grade.uniforms.contrast.value = lerp(1.05, 1.08, nk);
    grade.uniforms.tint.value.set(lerp(1, 0.94, nk) * lerp(1, 1.05, gk), lerp(1, 0.98, nk), lerp(1, 1.08, nk) * lerp(1, 0.92, gk));
    grade.uniforms.vignette.value = lerp(0.18, 0.3, nk);
    bloom.strength = lerp(0.22, 0.42, smooth(seg(t, T_WIN0 - 0.3, T_LAMP + 0.6))); bloom.threshold = lerp(0.88, 0.82, nk); bloom.radius = lerp(0.5, 0.6, nk);
    if (bokeh) { bokeh.uniforms.focus.value = focusD; bokeh.uniforms.aperture.value = focusD > 14 ? 0.00008 : 0.00022; }
  }
  return { render(T) { renderShots(T, SHOTS, dissolve, body, composer); } };
}
