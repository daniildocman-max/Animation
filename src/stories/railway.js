// «Заглох на переезде» — стиль 3 (кинореализм) по docs/reference_style3_5_videos.md.
// Цепляющее начало: обратный dolly-zoom с уровня рельсов — машина поперёк путей, за ней вырастает тепловоз с горящим прожектором,
// мигают переездные огни; водитель в панике крутит ключ; ключ болтается в замке. Дальше: ошибка (бег вдоль рельсов → машину
// сносит как таран по той же линии) → «3 правила»: выбегай сразу, беги навстречу поезду под углом, отойди и звони (синяя табличка /
// 112) → горизонт чист — всё равно сначала выйди → разбитая машина и ключ в щебне → «спасут только ноги».
// Переходы мягкие: в основном прямые склейки на движении, несколько лёгких свипов, одно облако (переход к правилам).
// Рендер: node render.js video --story stories/railway --from 0 --to 51.6 --w 1080 --h 1920 --q final --workers 4 --audio frames/railway_mix.wav --out renders/railway_1080x1920.mp4
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov", nodof=1, noao=1
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, rng, canvasTex } from '../lib.js';
import { realEnv, pbr, realReady, makeRealTree, realHouse, RealGrade, WhipShader } from '../real.js';
import { makeHouse } from './tornado_models.js';
import { castMember } from '../cast.js';
import { charactersReady } from '../characters.js';
import { loadModel, modelReady } from '../models.js';
import { gravel } from '../tex.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RT, makeTrack, makeBarrier, makeSignal, makeBlueSign, makeWarnSign, makePole, makeWires, makeTrain, makeCar } from './railway_models.js';
import { RailHUD } from './railway_hud.js';

export const DURATION = 51.6;
const QS = new URLSearchParams(location.search);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const L3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

// ---------------- timeline (слова озвучки) ----------------
const T1 = 16.54, T2 = 31.62;                 // удар: сценарий A («ударе»), сценарий B («разлетающихся»)
const EXIT_A = 12.25, EXIT_B = 23.2, EXIT_C = 42.4;
const VT = 20;                                 // скорость состава, м/с
const CAR = { x: -1.75, z: 0 };                // машина стоит поперёк пути 1 (правая полоса, едет в +z)
const XC = CAR.x + 0.87;                       // борт машины со стороны поезда
const TRACKS = [0, -4.6];
// сигналы переезда: мигают, пока сценарий не «чистый горизонт»
const trainDist = (T, t) => (t < T ? -VT * (T - t) : VT * (t - T) - 0.15 * (t - T) ** 2); // путь от точки удара
const trainX = (T, t) => XC + 0.05 - trainDist(T, t);

// свип-переходы (мягкие): камера уходит в сторону d в момент T
const WHIPS = [{ T: 3.9, d: [1, 0] }, { T: 10.54, d: [0, 1] }, { T: 26.34, d: [1, 0] }, { T: 33.22, d: [-1, 0] }, { T: 44.46, d: [0, -1] }];
const T_DARK = 7.58, T_CLOUD = 21.02;

export async function init(renderer, W, H) {
  const scene = new THREE.Scene();
  await realEnv(renderer, scene, { bg: 'sky_partly_cloudy_2k.hdr', bgIntensity: 1.0, exposure: 1.0 });
  const FOG = new THREE.Fog(0xc4d0dc, 90, 650); scene.fog = FOG;
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.03, 6000);

  // ---------- light ----------
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.7); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun); scene.add(sun.target);
  const SUN_DIR = V(-0.45, 0.72, 0.53).normalize();
  const setSun = (c, R) => { sun.target.position.copy(c); sun.position.copy(c).addScaledVector(SUN_DIR, 80); Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 200 }); sun.shadow.camera.updateProjectionMatrix(); };
  const redL = new THREE.PointLight(0xff2a10, 0, 9, 1.6); scene.add(redL);

  // ---------- world: ground, road, track ----------
  const grassM = pbr('leafy_grass', [1100, 1100], { normalScale: 1.5, color: 0xa8cf88 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), grassM); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const deckY = (z) => { const a = -7.4, b = 2.7, r = 7; if (z >= a && z <= b) return RT; const d = z < a ? a - z : z - b; return d > r ? 0.02 : lerp(RT, 0.02, smooth(d / r)); };
  const ballastY = (z) => { let y = 0; for (const zc of TRACKS) { const d = Math.abs(z - zc); y = Math.max(y, d < 1.4 ? 0.5 : d < 1.7 ? 0.42 : d < 2.7 ? 0.42 * (2.7 - d) : 0); } return y; };
  const groundY = (x, z) => (Math.abs(x) < 3.6 ? Math.max(deckY(z), ballastY(z) * 0) + 0 : ballastY(z));
  {
    const roadM = pbr('asphalt_02', [2, 230], { normalScale: 1.0, color: 0xb0b0b0 });
    const rg = new THREE.PlaneGeometry(7, 800, 1, 400); rg.rotateX(-Math.PI / 2); const p = rg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, deckY(p.getZ(i)) + 0.004); rg.computeVertexNormals();
    const road = new THREE.Mesh(rg, roadM); road.receiveShadow = true; scene.add(road);
    // skirts
    const skM = pbr('concrete_floor_worn_001', [40, 0.3], { color: 0x9a948a });
    for (const sx of [-1, 1]) { const sg = new THREE.PlaneGeometry(60, 1, 120, 1); const q = sg.attributes.position; for (let i = 0; i < q.count; i++) { const z = q.getX(i) - 20; const top = q.getY(i) > 0; q.setXYZ(i, sx * 3.5, top ? deckY(z) : -0.05, z); } sg.computeVertexNormals(); const m = new THREE.Mesh(sg, skM); m.material.side = THREE.DoubleSide; m.receiveShadow = true; scene.add(m); }
    // shoulders
    const shM = pbr('forest_ground_04', [1, 120], { color: 0xb8ab98 }); for (const sx of [-1, 1]) { const sg = new THREE.PlaneGeometry(1.4, 800, 1, 400); sg.rotateX(-Math.PI / 2); const q = sg.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, Math.max(0.012, deckY(q.getZ(i)) - 0.05)); const m = new THREE.Mesh(sg, shM); m.position.x = sx * 4.15; m.receiveShadow = true; scene.add(m); }
    // markings: dashed centre, edge lines, stop lines
    const wm = new THREE.MeshStandardMaterial({ color: 0xe8e8e2, roughness: 0.6 });
    const mark = (x, z0, z1, w = 0.12) => { const zz = (z0 + z1) / 2; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, z1 - z0), wm); m.rotation.x = -Math.PI / 2; m.position.set(x, deckY(zz) + 0.012, zz); m.receiveShadow = true; scene.add(m); };
    for (let z = -300; z < 300; z += 6) if (z + 3 < -9 || z > 5) mark(0, z, z + 3);
    for (const sx of [-1, 1]) for (const [a, b] of [[-300, -9], [5, 300]]) mark(sx * 3.3, a, b, 0.14);
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 0.4), wm); m.rotation.x = -Math.PI / 2; m.position.set(-1.7, 0.03, -14); scene.add(m); const m2 = m.clone(); m2.position.set(1.7, 0.03, 10); scene.add(m2); }
    // crossing panels (concrete) on the deck between/around the rails
    const pm = pbr('concrete_floor_worn_001', [3, 0.6], { color: 0xa09a90 });
    for (const zc of TRACKS) for (const [a, b] of [[-0.7, 0.7], [-1.65, -0.84], [0.84, 1.65]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(7, b - a), pm); m.rotation.x = -Math.PI / 2; m.position.set(0, RT + 0.002, zc + (a + b) / 2); m.receiveShadow = true; scene.add(m); }
  }
  const sleeperM = pbr('concrete_floor_worn_001', [0.4, 1], { color: 0xb4ada2 });
  const track = makeTrack({ zs: TRACKS, len: 4400, near: 230, gravelTex: gravel(9), sleeperMat: sleeperM }); scene.add(track);
  const trackMovable = track.children.filter((c) => c.isInstancedMesh);
  const setTrackCenter = (x) => { const k = Math.round(x / 0.55) * 0.55; for (const m of trackMovable) m.position.x = k; };

  // ---------- crossing furniture ----------
  const barriers = [makeBarrier(), makeBarrier()];
  barriers[0].position.set(-4.4, 0, -10.5); barriers[1].position.set(4.4, 0, 6.6); barriers[1].rotation.y = Math.PI; scene.add(...barriers);
  const signals = [makeSignal(), makeSignal(), makeSignal()];
  signals[0].position.set(-4.7, 0, -12.2); signals[0].rotation.y = Math.PI; signals[1].position.set(4.7, 0, 8.2); signals[2].position.set(-4.9, 0, 8.6); signals[2].rotation.y = Math.PI * 0.92; scene.add(...signals);
  const blue = makeBlueSign('25-14'); blue.position.set(-5.7, 0, -13.6); blue.rotation.y = Math.PI; scene.add(blue);
  const BLUE_PLATE = V(-5.7, 2.2, -13.66);
  for (const [x, z, ry] of [[-4.6, -70, Math.PI], [4.6, 64, 0]]) { const w = makeWarnSign(); w.position.set(x, 0, z); w.rotation.y = ry; scene.add(w); }
  { const booth = realHouse(makeHouse(3.6, 3.0, 2.6, '#e8dcc0', '#7a3a2a', 3, 1), '#e8dcc0'); booth.position.set(10, 0, -14); booth.rotation.y = 0.0; scene.add(booth); }
  // poles with wires along the line
  { const xs = []; for (let x = -1000; x <= 1800; x += 50) xs.push(x + 25); for (const x of xs) { const p = makePole(); p.position.set(x, 0, 8.0); p.rotation.y = 0; scene.add(p); } scene.add(makeWires(xs.filter((x) => Math.abs(x) < 600), 8.0)); }

  { const pm = pbr('forest_ground_04', [1, 30], { normalScale: 1.2, color: 0xc8b8a0 }); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 60), pm); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.atan2(0.35, 0.94); m.position.set(20.5 + 0.35 * 30, 0.015, 2.5 + 0.94 * 30); m.receiveShadow = true; scene.add(m); }
  // ---------- world to the horizon: tufts, trees, belts, village, hills ----------
  const tuftT = canvasTex(256, 256, (g, w, h) => { const r = rng(5); for (let i = 0; i < 70; i++) { const x = w / 2 + (r() - 0.5) * w * 0.8; const hh = h * (0.35 + r() * 0.6); g.strokeStyle = `hsl(${78 + r() * 30},${38 + r() * 20}%,${24 + r() * 20}%)`; g.lineWidth = 3 + r() * 3; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (r() - 0.5) * 40, h - hh * 0.6, x + (r() - 0.5) * 70, h - hh); g.stroke(); } });
  const tuftM = new THREE.MeshStandardMaterial({ map: tuftT, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
  const onPathF = (x, z) => { const px = x - 20.5, pz = z - 2.5; const along = px * 0.35 + pz * 0.94, across = Math.abs(px * 0.94 - pz * 0.35); return along > 0 && along < 60 && across < 1.1; };
  const freeSpot = (x, z) => Math.abs(x) > 4.9 && !TRACKS.some((zc) => Math.abs(z - zc) < 3.0) && !(x > 6 && x < 14 && z > -17 && z < -11) && !onPathF(x, z);
  { const N = 22000; const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.55, 0.34).translate(0, 0.22, 0), tuftM, N); const r = rng(11); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(1, 1, 1);
    for (let i = 0; i < N; i++) { let x, z, k = 0; do { if (i < N * 0.55) { x = -45 + r() * 100; z = -35 + r() * 85; } else { x = 5 + r() * 50; z = 5 + r() * 50; } k++; } while (!freeSpot(x, z) && k < 20);
      q.setFromAxisAngle(V(0, 1, 0), r() * Math.PI); const kk = 0.55 + r() * 0.75; s.set(kk, kk, kk); m.compose(V(x, 0, z), q, s); im.setMatrixAt(i, m); }
    im.receiveShadow = true; scene.add(im); }
  { const r = rng(4); const spots = [[-26, 19, 6.5], [-20, -22, 7], [6, 30, 6], [22, -26, 6.8], [-30, 30, 7.2], [40, 52, 6], [-9, -30, 5.5], [55, 28, 6.5], [62, -24, 7]];
    for (let i = 0; i < 50; i++) { const a = r() * Math.PI * 2, d = 30 + r() * 150; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (!freeSpot(x, z) || Math.abs(z) < 12 || Math.abs(x) < 9) continue; spots.push([x, z, 5 + r() * 3.5]); }
    spots.forEach(([x, z, h], i) => { const t = makeRealTree(h, i + 2); t.position.set(x, 0, z); t.rotation.y = i * 1.3; scene.add(t); }); }
  // shelter belts along the railway (whole length) + scattered distant groves
  { const r = rng(14); const N = 5200; const cm = new THREE.MeshStandardMaterial({ color: 0x3f6a32, roughness: 1 }); const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), cm, N); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(1, 1, 1); const c = new THREE.Color();
    for (let i = 0; i < N; i++) { let x, z; if (i < 3800) { x = -2200 + r() * 4400; const sd = r() < 0.5 ? -1 : 1; z = sd * (34 + r() * 16) + (sd < 0 ? -4.6 : 0); if (Math.abs(x) < 70) { x += Math.sign(x || 1) * 70; } } else { const a = r() * Math.PI * 2, d = 120 + r() * 400; x = Math.cos(a) * d; z = Math.sin(a) * d; if (Math.abs(z) < 30) continue; }
      const h = 5 + r() * 6; s.set(h * (0.45 + r() * 0.3), h * 0.75, h * (0.45 + r() * 0.3)); m.compose(V(x, h * 0.65, z), q, s); im.setMatrixAt(i, m); im.setColorAt(i, c.setHSL(0.24 + r() * 0.07, 0.38, 0.18 + r() * 0.1)); } scene.add(im); }
  [[-70, 60, 0.4, '#e8dcc0', 1], [-92, 74, 1.9, '#d8e4e8', 2], [-60, 96, 0.2, '#f0e0d0', 3], [-115, 58, -0.3, '#e0d8c8', 4], [80, -70, 0.6, '#e8e0d0', 5], [104, -86, -0.2, '#d8d0c0', 6], [70, -98, 2.8, '#e8e4d8', 7]]
    .forEach(([x, z, ry, wc, sd]) => { const h = realHouse(makeHouse(7 + (sd % 2) * 1.5, 6, 3.3, wc, '#8a3a2a', sd, 1), wc); h.position.set(x, 0, z); h.rotation.y = ry; scene.add(h); });

  // ---------- train ----------
  const train = makeTrain({ wagons: 14, graffitiAt: 3 }); scene.add(train.group);
  const glareT = canvasTex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,250,1)'); gr.addColorStop(0.12, 'rgba(255,248,225,0.85)'); gr.addColorStop(0.4, 'rgba(255,230,180,0.18)'); gr.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.globalAlpha = 0.5; g.fillStyle = '#fff'; g.fillRect(0, h / 2 - 1.5, w, 3); });
  const glares = train.glare.map((p) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glareT, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, transparent: true, fog: false })); scene.add(s); return { s, p }; });
  const sigGlowT = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,90,60,1)'); gr.addColorStop(0.25, 'rgba(255,40,20,0.6)'); gr.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const sigGlows = []; for (const sg of signals) for (const l of sg.userData.lamps) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sigGlowT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.set(1.1, 1.1, 1); l.add(s); s.position.z = 0.05; sigGlows.push({ s, l }); }

  // ---------- the car ----------
  const car = makeCar({ color: '#9a1e1e' }); scene.add(car);
  const CU = car.userData; const Q0 = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.PI / 2);
  const carLocal = (lx, ly, lz) => V(CAR.x - lz, RT + ly, CAR.z + lx); // valid while the car stands still
  // things on the passenger seat
  const suit = new THREE.Group(); CU.g.add(suit); suit.position.set(0.0, 0.5, 0.42); suit.rotation.set(0, 0.25, -0.12);
  { const lm = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#8a4a22'; c.fillRect(0, 0, w, h); const r = rng(12); for (let i = 0; i < 900; i++) { c.globalAlpha = 0.08; c.fillStyle = r() < 0.5 ? '#000' : '#fff'; c.fillRect(r() * w, r() * h, 2, 2); } c.globalAlpha = 1; c.strokeStyle = '#d8b070'; c.setLineDash([6, 5]); c.lineWidth = 3; c.strokeRect(14, 14, w - 28, h - 28); }), roughness: 0.55 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.26, 0.38, 3, 0.05), lm); body.position.y = 0.13; body.castShadow = true; suit.add(body);
    const flap = new THREE.Mesh(new RoundedBoxGeometry(0.21, 0.1, 0.39, 2, 0.03), new THREE.MeshStandardMaterial({ color: 0x6a3416, roughness: 0.5 })); flap.position.set(0.01, 0.22, 0); suit.add(flap);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.035, 0.05), new THREE.MeshStandardMaterial({ color: 0xd8c070, metalness: 1, roughness: 0.25 })); buckle.position.set(0.112, 0.19, 0); suit.add(buckle);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 8, 20, Math.PI), new THREE.MeshStandardMaterial({ color: 0x5a2c12, roughness: 0.5 })); handle.position.set(0, 0.27, 0); handle.rotation.y = Math.PI / 2; suit.add(handle); }
  const docs = new THREE.Group(); CU.g.add(docs); docs.position.set(0.26, 0.505, 0.33); docs.rotation.y = 0.3;
  { const pp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.14), new THREE.MeshStandardMaterial({ color: 0x7a1414, roughness: 0.6 })); pp.position.y = 0.012; pp.castShadow = true; docs.add(pp);
    const gT = canvasTex(128, 160, (c, w, h) => { c.fillStyle = '#7a1414'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8b452'; c.beginPath(); c.arc(w / 2, h * 0.45, 22, 0, 7); c.fill(); c.font = '800 16px Mont, sans-serif'; c.textAlign = 'center'; c.fillText('ПАСПОРТ', w / 2, h * 0.8); });
    const top = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.14), new THREE.MeshStandardMaterial({ map: gT, roughness: 0.6 })); top.rotation.x = -Math.PI / 2; top.position.y = 0.0185; docs.add(top);
    const pap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.008, 0.3), new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.8 })); pap.position.set(-0.05, 0.004, -0.06); pap.rotation.y = -0.4; pap.castShadow = true; docs.add(pap); }

  // ---------- car crash simulation (shared by A and B; τ = t - T) ----------
  const HX = 2.15, HY = 0.72, HZ = 0.87;
  const SIM_DT = 1 / 240, SIM_T = 6.5, SIM_N = Math.round(SIM_T / SIM_DT), REC = 4; const carTrack = [];
  {
    const s = { p: V(CAR.x, RT + HY, CAR.z), q: Q0.clone(), v: V(-VT * 1.15, 3.0, 4.2), w: V(0.5, 1.2, 4.6) };
    const c = V(0, 0, 0), dq = new THREE.Quaternion(), tmp = new THREE.Quaternion(), ax = V(0, 0, 0);
    for (let n = 0; n <= SIM_N; n++) { const tau = n * SIM_DT; if (n % REC === 0) carTrack.push([s.p.clone(), s.q.clone()]);
      s.v.y -= 9.81 * SIM_DT; s.p.addScaledVector(s.v, SIM_DT); const wl = s.w.length(); if (wl > 1e-5) { dq.setFromAxisAngle(ax.copy(s.w).divideScalar(wl), wl * SIM_DT); s.q.premultiply(dq).normalize(); }
      let minPen = 0, maxX = -1e9, minZ = 1e9, maxZ = -1e9, contact = false;
      for (let k = 0; k < 8; k++) { c.set(k & 1 ? HX : -HX, k & 2 ? HY : -HY, k & 4 ? HZ : -HZ).applyQuaternion(s.q).add(s.p); const gy = groundY(c.x, c.z); if (gy - c.y > minPen) minPen = gy - c.y; maxX = Math.max(maxX, c.x); minZ = Math.min(minZ, c.z); maxZ = Math.max(maxZ, c.z); }
      if (minPen > 0) { contact = true; s.p.y += minPen; if (s.v.y < 0) s.v.y *= -0.22; if (tau > 0.35) { s.v.x *= 1 - 5 * SIM_DT; s.v.z *= 1 - 5 * SIM_DT; s.w.multiplyScalar(1 - 4 * SIM_DT); } const hs = Math.hypot(s.v.x, s.v.z); const dec = Math.min(hs, 9.5 * SIM_DT); if (hs > 1e-4) { s.v.x -= s.v.x / hs * dec; s.v.z -= s.v.z / hs * dec; } s.w.multiplyScalar(1 - 3.5 * SIM_DT);
        if (wl < 2.5) { const up = V(0, 1, 0).applyQuaternion(s.q), sd = V(0, 0, 1).applyQuaternion(s.q); const cands = [V(0, 1, 0), V(0, -1, 0)]; let best = up, tgt = up.y >= 0 ? V(0, 1, 0) : V(0, -1, 0); if (Math.abs(sd.y) > Math.abs(up.y)) { best = sd; tgt = sd.y >= 0 ? V(0, 1, 0) : V(0, -1, 0); } tmp.setFromUnitVectors(best, tgt); dq.identity().slerp(tmp, 0.03); s.q.premultiply(dq).normalize(); s.w.multiplyScalar(0.985); } }
      // the train front keeps pushing while the car is in its path
      const front = XC - trainDist(0, tau) * 1 + 0.0; const tf = XC - (VT * tau - 0.15 * tau * tau);
      if (maxX > tf && minZ < 1.75 && maxZ > -1.75 && tau > 0) { s.p.x -= maxX - tf; if (s.v.x > -VT * 1.02) s.v.x = -VT * 1.05; s.v.z += 16 * SIM_DT; s.w.y += 2 * SIM_DT; }
    }
  }
  const carAt = (tau) => { const f = clamp(tau / (SIM_DT * REC), 0, carTrack.length - 1); const i = Math.floor(f), u = f - i; const a = carTrack[i], b = carTrack[Math.min(i + 1, carTrack.length - 1)]; return [a[0].clone().lerp(b[0], u), a[1].clone().slerp(b[1], u)]; };
  const WRECK = carAt(SIM_T);
  // debris (glass, plastic, paint chips) — pre-simulated
  const debris = []; { const r = rng(41); const glassD = new THREE.MeshStandardMaterial({ color: 0xcfe4ee, roughness: 0.05, metalness: 0.8, transparent: true, opacity: 0.8 }); const plD = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 }); const pnD = new THREE.MeshStandardMaterial({ color: 0x9a1e1e, roughness: 0.3, metalness: 0.5 });
    for (let i = 0; i < 70; i++) { const kind = i < 34 ? 0 : i < 54 ? 1 : 2; const sz = kind === 0 ? 0.03 + r() * 0.06 : 0.06 + r() * 0.16; const geo = kind === 0 ? new THREE.PlaneGeometry(sz, sz * (0.5 + r())) : new THREE.BoxGeometry(sz, sz * 0.25, sz * (0.5 + r()));
      const m = new THREE.Mesh(geo, kind === 0 ? glassD : kind === 1 ? plD : pnD); m.castShadow = kind > 0; m.visible = false; scene.add(m);
      const st = { p: V(XC - 0.1, RT + 0.3 + r() * 1.1, (r() - 0.5) * 1.8), v: V(-(8 + r() * 24), 1 + r() * 5.5, (r() - 0.35) * 7), w: V((r() - 0.5) * 30, (r() - 0.5) * 30, (r() - 0.5) * 30), q: new THREE.Quaternion() };
      const trk = []; const dq = new THREE.Quaternion(); for (let n = 0; n <= 5 * 120; n++) { if (n % 2 === 0) trk.push([st.p.clone(), st.q.clone()]); const dt = 1 / 120; st.v.y -= 9.81 * dt; st.p.addScaledVector(st.v, dt); const gy = groundY(st.p.x, st.p.z) + 0.01; if (st.p.y < gy) { st.p.y = gy; st.v.y *= -0.3; st.v.x *= 0.6; st.v.z *= 0.6; st.w.multiplyScalar(0.5); } const wl = st.w.length(); if (wl > 1e-4) { dq.setFromAxisAngle(st.w.clone().divideScalar(wl), wl * dt); st.q.premultiply(dq); } }
      debris.push({ m, trk }); } }
  const placeDebris = (tau) => { for (const d of debris) { if (tau < 0) { d.m.visible = false; continue; } d.m.visible = true; const i = Math.min(d.trk.length - 1, Math.round(tau * 60)); d.m.position.copy(d.trk[i][0]); d.m.quaternion.copy(d.trk[i][1]); } };
  // dust / smoke puffs
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 10; i++) { const x = w / 2 + (r() - 0.5) * 90, y = h / 2 + (r() - 0.5) * 90, rr = 45 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; { const r = rng(33); for (let i = 0; i < 46; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xb8ab98, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); puffs.push({ s, d: i < 18 ? r() * 0.15 : 0.15 + (i - 18) * 0.06, sz: 1.2 + r() * 1.6, rot: r() * 6, o: V((r() - 0.5) * 2, r() * 1.2, (r() - 0.5) * 2), v: V(-3 - r() * 6, 0.4 + r() * 0.8, (r() - 0.5) * 3) }); } }
  const placePuffs = (tau) => { for (const p of puffs) { const u = tau - p.d; if (tau < 0 || u < 0 || u > 4) { p.s.visible = false; continue; } p.s.visible = true; const base = p.d < 0.15 ? V(XC, RT + 0.6, 0) : carAt(p.d)[0]; const e = 1 - Math.exp(-u * 1.6);
      p.s.position.copy(base).add(p.o).addScaledVector(p.v, e * 0.8); p.s.position.y = Math.max(0.4, p.s.position.y + u * 0.3); const k = p.sz * (0.5 + e * 2.0); p.s.scale.set(k, k, 1); p.s.material.rotation = p.rot + u * 0.25; p.s.material.opacity = 0.42 * Math.min(1, u * 6) * Math.exp(-u * 0.75); } };
  const smoke = []; { const r = rng(55); for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0x6a6662, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); smoke.push({ s, ph: i / 14, rot: r() * 6, dx: (r() - 0.5) * 0.6 }); } }
  const placeSmoke = (on, t) => { for (const p of smoke) { p.s.visible = on; if (!on) continue; const u = (t * 0.22 + p.ph) % 1; p.s.position.copy(WRECK[0]).add(V(0.6 + p.dx + u * 1.2, 0.4 + u * 4.5, 0.3 + u * 0.8)); const k = 0.6 + u * 3.2; p.s.scale.set(k, k, 1); p.s.material.opacity = 0.45 * Math.sin(u * Math.PI); p.s.material.rotation = p.rot + u; } };
  // brake sparks (screen-facing streaks near the wheels)
  const sparkT = canvasTex(64, 16, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,200,80,0)'); gr.addColorStop(0.7, 'rgba(255,220,140,0.9)'); gr.addColorStop(1, 'rgba(255,255,230,1)'); g.fillStyle = gr; g.fillRect(0, h / 2 - 3, w, 6); });
  const sparks = []; { for (let i = 0; i < 60; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.visible = false; scene.add(s); sparks.push(s); } }
  const placeSparks = (on, t, fx) => { const r = rng(3); sparks.forEach((s, i) => { s.visible = on; if (!on) return; const w = i % 6; const bx = fx + 4.0 + (w % 3 - 1) * 1.85 + 0.55, bz = (w < 3 ? 1 : -1) * 0.8; const u = (t * 3.1 + r()) % 1; s.position.set(bx + u * 1.4 + r() * 0.2, RT + 0.1 + u * 0.5 - u * u * 0.6, bz + (w < 3 ? 0.25 + u * 0.5 : -0.25)); const k = 0.42 * (1 - u * 0.6); s.scale.set(k, k * 0.22, 1); s.material.rotation = -0.2 - u * 0.5; s.material.opacity = 1 - u; }); };
  // red danger zone for the «trajectory» shot
  const zoneM = new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.0, depthWrite: false });
  const zone = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), zoneM); zone.rotation.x = -Math.PI / 2; zone.visible = false; scene.add(zone);
  // the key lying in the ballast near the wreck
  const groundKey = CU.key.clone(true); groundKey.userData = { swing: groundKey.children[2] }; scene.add(groundKey); groundKey.scale.setScalar(1); groundKey.visible = false;
  const GK = V(WRECK[0].x + 3.2, 0, WRECK[0].z - 1.6); GK.y = groundY(GK.x, GK.z) + 0.012; groundKey.position.copy(GK); groundKey.rotation.set(-Math.PI / 2, 0, 0.6); groundKey.userData.swing.rotation.set(0, 0, 1.2);
  const shards = []; { const r = rng(91); const gm = new THREE.MeshStandardMaterial({ color: 0xdff0f6, roughness: 0.04, metalness: 0.9, transparent: true, opacity: 0.85 }); for (let i = 0; i < 22; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.008 + r() * 0.018, 0.008 + r() * 0.014), gm); m.rotation.set(-Math.PI / 2 + (r() - 0.5) * 0.4, 0, r() * 6); m.position.set(GK.x + (r() - 0.5) * 0.7, GK.y + 0.004 + r() * 0.01, GK.z + (r() - 0.5) * 0.6); m.visible = false; scene.add(m); shards.push(m); } }

  // ---------- hero ----------
  const hero = await castMember('hero'); scene.add(hero);
  const vR = hero.speed('Run') || 2.9, vW = hero.speed('Walk') || 1.5; const VR = vR * 1.55; // бег в панике — быстрее клипа
  const B = (n) => hero.getObjectByName('mixamorig' + n);
  const bHead = B('Head'), bNeck = B('Neck'), bHand = B('RightHand'), bHips = B('Hips');
  const phone = new THREE.Group(); { const ph = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.155, 0.009), new THREE.MeshStandardMaterial({ color: 0x111316, roughness: 0.3, metalness: 0.6 })); ph.castShadow = true; phone.add(ph); const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.14), new THREE.MeshStandardMaterial({ color: 0x2a6ad8, emissive: 0x3a7ae8, emissiveIntensity: 0.8 })); sc.position.z = 0.0051; phone.add(sc); }
  scene.add(phone);
  const SEAT = { lx: -0.05 + Number(QS.get('sx') || 0.05), ly: 0.36 + Number(QS.get('sy') || -0.31), lz: -0.38 };
  const OUT = [CAR.x + 1.4, CAR.z + 0.35];       // точка у двери снаружи
  const pathAt = (pts, s) => { let acc = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s <= acc + L || i === pts.length - 2) { const u = (s - acc) / L; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (b[0] - a[0]) / L, (b[1] - a[1]) / L]; } acc += L; } };
  const PATH_A = [OUT, [CAR.x + 1.65, 2.2], [-400, 2.2]];
  const D45 = [Math.SQRT1_2, Math.SQRT1_2];
  const PATH_B = [OUT, [OUT[0] + D45[0] * 200, OUT[1] + D45[1] * 200]];
  const PATH_C = [OUT, [OUT[0] + 0.55 * 100, OUT[1] + 0.83 * 100]];
  const EXD = 0.5;
  // dist along path with stop: run from τ=0, decelerate in [s0, s0+dd]
  const runDist = (tau, v, stopAt = 1e9, dd = 0.7) => tau < stopAt ? v * tau : v * stopAt + v * (Math.min(tau - stopAt, dd) - Math.min(tau - stopAt, dd) ** 2 / (2 * dd));
  const yawOf = (dx, dz) => Math.atan2(dx, dz);
  const lerpAng = (a, b, u) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * u; };
  // returns { p:[x,y,z], yaw, a:[name,time,opts], phone, look }
  const seated = (t, crank) => ({ p: carLocal(SEAT.lx, SEAT.ly, SEAT.lz).toArray(), yaw: 0, a: ['SittingIdle', t * (crank ? 1.6 : 1)], phone: false, look: crank, seat: true });
  function exitTo(tau, pts, mode, v) { // tau since door opens
    const seatP = carLocal(SEAT.lx, SEAT.ly, SEAT.lz);
    if (tau < EXD) { // сначала сидя сдвигается к двери, выпрямляется только снаружи (голова не проходит сквозь крышу)
      const uL = smooth(clamp(tau / (EXD * 0.6))), uV = smooth(seg(tau, EXD * 0.45, EXD)); const [x, z, dx, dz] = pathAt(pts, 0);
      const y = lerp(seatP.y, groundY(x, z), uV); return { p: [lerp(seatP.x, x, uL), y, lerp(seatP.z, z, uL)], yaw: lerpAng(0, yawOf(dx, dz), uV), a: [mode, tau * 0.8, { mix: 'SittingIdle', k: 1 - uV, mixT: tau }], phone: false }; }
    return null;
  }
  function heroState(sc, t) {
    if (sc === 'A') {
      if (t < EXIT_A) return seated(t, t > 3.9 && t < 12.0);
      const tau = t - EXIT_A; const e = exitTo(tau, PATH_A, 'Run', VR); if (e) return e;
      const s = runDist(tau - EXD, VR); const [x, z, dx, dz] = pathAt(PATH_A, s); return { p: [x, groundY(x, z), z], yaw: yawOf(dx, dz), a: ['Run', s / vR + 0.2], phone: false };
    }
    if (sc === 'B') {
      if (t < EXIT_B) return seated(t, false);
      const tau = t - EXIT_B; const e = exitTo(tau, PATH_B, 'Run', VR); if (e) return e;
      const STOP = 29.75 - EXIT_B - EXD; const r = tau - EXD; const s = runDist(r, VR, STOP); const [x, z, dx, dz] = pathAt(PATH_B, s);
      if (r < STOP) return { p: [x, groundY(x, z), z], yaw: yawOf(dx, dz), a: ['Run', s / vR + 0.2], phone: false };
      // stopped: turn to watch the crossing, flinch at impact, then walk away & call
      const yW = yawOf(CAR.x - x, CAR.z - z); const k = smooth(seg(t, 29.9, 30.5));
      const runOut = 1 - smooth(seg(r, STOP, STOP + 0.45));
      if (t < 34.9) { const base = t < T2 ? ['Idle', t, { mix: 'Run', mixT: s / vR + 0.2, k: runOut }] : ['Terrified', t - T2 + 0.6, { mix: 'Idle', mixT: t, k: 1 - smooth(seg(t, T2, T2 + 0.25)) }];
        return { p: [x, groundY(x, z), z], yaw: lerpAng(yawOf(dx, dz), yW, k), a: base, phone: false, look: t > 30.3 }; }
      const wd = vW * Math.min(t - 34.9, 1.25) * (t < 36.15 ? 1 : 1) - (t > 36.15 ? vW * 0.5 * Math.min(t - 36.15, 0.3) ** 2 / 0.3 * 0 : 0); const WD = [0.32, 0.95];
      const x2 = x + WD[0] * wd, z2 = z + WD[1] * wd; const yaw2 = lerpAng(yW, yawOf(WD[0], WD[1]), smooth(seg(t, 34.9, 35.4)));
      if (t < 36.15) return { p: [x2, 0, z2], yaw: yaw2, a: ['Walk', (t - 34.9), { mix: 'Terrified', mixT: t - T2 + 0.6, k: 1 - smooth(seg(t, 34.9, 35.2)) }], phone: false };
      const yaw3 = lerpAng(yaw2, yawOf(-(x2 - CAR.x), -(z2 - CAR.z)) + Math.PI, 0) ; return { p: [x2, 0, z2], yaw: yaw3, a: ['TalkingOnPhone', t - 36.15 + 1.0, { mix: 'Walk', mixT: 1.25, k: 1 - smooth(seg(t, 36.15, 36.5)) }], phone: t > 36.3 };
    }
    if (sc === 'C') {
      if (t < EXIT_C) return seated(t, false);
      const tau = t - EXIT_C; const e = exitTo(tau, PATH_C, 'Walk', vW * 1.6); if (e) return e;
      const r = tau - EXD; const STOP = 43.75 - EXIT_C - EXD; const s = runDist(r, vW * 1.7, STOP, 0.5); const [x, z, dx, dz] = pathAt(PATH_C, s);
      if (r < STOP) return { p: [x, groundY(x, z), z], yaw: yawOf(dx, dz), a: ['Walk', s / (vW * 1.7) * 1.15], phone: false };
      return { p: [x, groundY(x, z), z], yaw: yawOf(dx, dz), a: ['TalkingOnPhone', t - 43.75 + 1.0, { mix: 'Walk', mixT: s / (vW * 1.7) * 1.15, k: 1 - smooth(seg(t, 43.75, 44.1)) }], phone: t > 43.9 };
    }
    if (sc === 'F') { // final: running across the field, stops and looks back at the line
      const P0 = [24, 12], D = [0.35, 0.94]; const tau = t - 47.6; const STOP = 50.0 - 47.6; const s = runDist(tau, VR, STOP, 0.8); const x = P0[0] + D[0] * s, z = P0[1] + D[1] * s;
      if (tau < STOP) return { p: [x, 0, z], yaw: yawOf(D[0], D[1]), a: ['Run', s / vR], phone: false };
      const k = smooth(seg(t, 50.2, 50.9)); return { p: [x, 0, z], yaw: lerpAng(yawOf(D[0], D[1]), yawOf(-x, -z), k * 0.85), a: ['Idle', t, { mix: 'Run', mixT: s / vR, k: 1 - smooth(seg(tau, STOP, STOP + 0.5)) }], phone: false, look: false };
    }
    return null;
  }
  const headP = () => { hero.updateMatrixWorld(true); const v = V(0, 0, 0); bHead.localToWorld(v); return v; };
  let heroNow = null;
  const placeHero = (sc, t, hide) => {
    const st = hide ? null : heroState(sc, t); heroNow = st; hero.visible = !!st; phone.visible = false; if (!st) return;
    hero.position.set(...st.p); hero.rotation.y = st.yaw; const [n, at, o] = st.a; hero.anim(n, at, o || {});
    if (st.seat) { // panic: glance at the train, hands busy
      if (bHead) { const g = st.look ? 0.75 * (0.5 + 0.5 * Math.sin(t * 2.3)) : 0.25; bHead.rotation.y -= g; bNeck.rotation.y -= g * 0.4; } }
    if (st.phone && bHand) { hero.updateMatrixWorld(true); const m = bHand.matrixWorld; phone.position.setFromMatrixPosition(m); const q = new THREE.Quaternion().setFromRotationMatrix(m); phone.quaternion.copy(q); phone.translateY(0.09); phone.translateZ(0.03); phone.rotateX(0.2); phone.visible = true; }
  };

  // ---------- shots ----------
  // sc: сценарий мира (A — ошибка, B — правила, C — горизонт чист, W — после аварии, F — финал); tr: позиция головы поезда (null — убран)
  // f(u, t) → { p, tg, fov, roll }; ts(t) — время мира (слоу-мо / стоп-кадр); focus: 'hero' | Vector3 | число
  const HIDE_TRAIN = 1e5;
  const trA = (t) => trainX(T1, t), trB = (t) => trainX(T2, t);
  const carW = (lx, ly, lz) => carLocal(lx, ly, lz).toArray();
  const heroP = (t, sc) => { const s = heroState(sc, t); return s ? s.p : [0, 0, 0]; };
  const SHOTS = [
    // 1 HOOK: обратный dolly-zoom с уровня рельсов — машина держит размер, тепловоз «вырастает»
    { t0: 0, t1: 1.12, sc: 'A', tr: (t) => 30 - 15 * t, hideHero: false, focus: 'car', center: 8,
      f: (u) => { const d = lerp(7.0, 13.5, easeOut(u)); const f = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(50) / 2) * 7.0 / d); return { p: [CAR.x - d, lerp(1.25, 1.45, u), -3.3], tg: [CAR.x + 25, 2.9, 0.4], fov: THREE.MathUtils.radToDeg(f), roll: lerp(0.07, 0.03, u) }; } },
    // 2 водитель сквозь лобовое: паника, крутит ключ; за машиной — поезд
    { t0: 1.12, t1: 2.28, sc: 'A', tr: (t) => 24 - 12 * (t - 1.12), crank: true, focus: 'hero', center: 6,
      f: (u) => ({ p: L3([CAR.x - 0.6, RT + 1.42, 5.0], [CAR.x - 0.35, RT + 1.36, 4.3], easeOut(u)), tg: [CAR.x + 0.45, RT + 1.05, 0.0], fov: lerp(40, 35, u), roll: -0.03 }) },
    // 3 ключ в замке зажигания — болтается
    { t0: 2.28, t1: 3.9, sc: 'A', tr: (t) => 12 - 3 * (t - 2.28), hideHero: true, focus: 'key', center: 4, keyShot: true,
      f: (u) => { const k = CU.key.getWorldPosition(V(0, 0, 0)); const a = carLocal(0.36, 0.76, -0.1), b = carLocal(0.42, 0.765, -0.15); const p = a.lerp(b, easeOut(u)); return { p: p.toArray(), tg: [k.x, k.y - 0.015, k.z], fov: lerp(36, 31, u), roll: 0.06 }; } },
    // 4 длинный объектив из-за шлагбаума: машина трясётся на стартере, поезд всё ближе
    { t0: 3.9, t1: 6.44, sc: 'A', tr: (t) => 105 - 20 * (t - 3.9), crank: true, focus: 'car', center: 10,
      f: (u) => ({ p: L3([CAR.x - 46, 2.1, -6.2], [CAR.x - 42, 2.0, -5.9], easeOut(u)), tg: [CAR.x + 40, 2.1, 2.2], fov: lerp(17, 14.5, u), roll: 0 }) },
    // 5 взгляд водителя в боковое окно: тепловоз в упор
    { t0: 6.44, t1: 7.58, sc: 'A', tr: (t) => 34 - 17 * (t - 6.44), hideHero: true, crank: true, focus: 60, center: 10,
      f: (u) => ({ p: carW(0.02 + u * 0.05, 1.17, -0.3), tg: [CAR.x + 30, RT + 2.6, -1.5 + u], fov: lerp(52, 47, u), roll: 0.05 }) },
    // 6 дрон: длинный грузовой состав
    { t0: 7.58, t1: 9.32, sc: 'A', tr: trA, focus: 'train', center: 250, trackC: 230,
      f: (u, t) => { const x = trA(t); return { p: [x - 22 + u * 10, 24 - u * 3, 34], tg: [x + 55, 1, -2], fov: 42, roll: 0.02 }; } },
    // 7 колёса тормозят — искры
    { t0: 9.32, t1: 10.54, sc: 'A', tr: trA, focus: 'wheel', center: 150, trackC: 140, sparks: true,
      f: (u, t) => { const x = trA(t); return { p: [x + 3.2 + u * 0.5, RT + 0.42, 3.6 - u * 0.3], tg: [x + 4.0 + u * 0.3, RT + 0.42, 0.8], fov: 44, roll: -0.03 }; } },
    // 8 1,5 км: сверху-сзади вдоль пути до переезда
    { t0: 10.54, t1: 12.08, sc: 'A', tr: (t) => 1500 - 20 * (t - 10.54), focus: 400, center: 1500, trackC: 1450, far: true,
      f: (u, t) => { const x = 1500 - 20 * (t - 10.54); return { p: [x + 72 - u * 8, 46 - u * 4, 15], tg: [x - 500, 0, 0], fov: 36, roll: 0 }; } },
    // 9 ОШИБКА: выскочил из машины
    { t0: 12.08, t1: 14.22, sc: 'A', tr: trA, focus: 'hero', center: 10,
      f: (u) => ({ p: L3([CAR.x + 4.6, 1.15, 5.2], [CAR.x + 3.9, 1.05, 4.3], easeOut(u)), tg: [CAR.x + 0.4, 1.15, 0.6], fov: lerp(44, 40, u), roll: 0.02 }) },
    // 10 бежит вдоль рельсов от поезда (камера впереди, отъезжает)
    { t0: 14.22, t1: 16.38, sc: 'A', tr: trA, focus: 'hero', center: 'hero',
      f: (u, t) => { const h = heroP(t, 'A'); return { p: [h[0] - 3.5, 1.7, 10.5], tg: [h[0] - 1.5, 1.0, 1.5], fov: 50, roll: -0.02 }; } },
    // 11 УДАР (прямая склейка на контакте) — общий план сбоку
    { t0: 16.38, t1: 18.4, sc: 'A', tr: trA, focus: 'car', center: -8,
      f: (u, t) => { const cp = t > T1 ? carAt(Math.max(0, t - T1 - 0.15))[0] : V(CAR.x, 1, 0); const tx0 = lerp(-4, Math.min(-4, cp.x + 1.5), smooth(seg(t, T1 + 0.05, T1 + 0.6))); return { p: [tx0 - 2.5, 2.6, 24], tg: [tx0, 1.3, cp.z * 0.4], fov: 56, roll: 0 }; } },
    // 12 слоу-мо: машина летит «тараном» на бегущего
    { t0: 18.4, t1: 19.38, sc: 'A', tr: null, ts: (t) => 16.82 + (t - 18.4) * 0.38, focus: 'hero', center: -18,
      f: (u, t, ts) => { const h = heroP(ts, 'A'); return { p: [h[0] - 6.5 - u * 0.4, 0.55, 4.6], tg: [h[0] + 6, 1.2, 0.8], fov: 44, roll: 0.05 }; } },
    // 13 стоп-кадр сверху: траектория машины = траектория бегущего
    { t0: 19.38, t1: 21.02, sc: 'A', tr: null, ts: () => 17.04, focus: 40, center: -14, zone: true,
      f: (u) => ({ p: [-15.2 - u * 0.6, 20 - u * 2, 1.8], tg: [-15.2 - u * 0.6, 0, 1.6], up: [-1, 0, 0], fov: 50, roll: 0 }) },
    // 14 «Запомни три правила»: спокойный облёт машины, поезд далеко
    { t0: 21.02, t1: 22.56, sc: 'B', tr: trB, focus: 'car', center: 10,
      f: (u) => { const a = lerp(2.45, 2.1, u); return { p: [CAR.x + Math.cos(a) * 14, 4.4 - u, -Math.sin(a) * 14], tg: [CAR.x + 1.5, 1.2, 0], fov: 46, roll: 0 }; } },
    // 15 правило 1: выбегай мгновенно
    { t0: 22.56, t1: 24.6, sc: 'B', tr: trB, focus: 'hero', center: 8,
      f: (u) => ({ p: L3([CAR.x + 4.2, 1.55, 3.4], [CAR.x + 3.7, 1.5, 2.9], easeOut(u)), tg: [CAR.x + 0.7, 1.15, 0.1], fov: lerp(50, 46, u), roll: 0 }) },
    // 16 вещи и документы на сиденье — оставить
    { t0: 24.6, t1: 26.34, sc: 'B', tr: trB, focus: 'seat', center: 5, docsShot: true,
      f: (u) => ({ p: L3(carW(0.32, 1.42, -1.3), carW(0.26, 1.32, -1.1), easeOut(u)), tg: carW(0.12, 0.6, 0.34), fov: lerp(44, 39, u), roll: 0.03 }) },
    // 17 правило 2: беги навстречу поезду (камера сзади)
    { t0: 26.34, t1: 28.2, sc: 'B', tr: trB, focus: 'hero', center: 'hero',
      f: (u, t) => { const h = heroP(t, 'B'); return { p: [h[0] - 3.8, 1.5, h[2] - 1.0], tg: [h[0] + 6, 1.1, h[2]], fov: 56, roll: 0.02 }; } },
    // 18 схема сверху: угол 45°
    { t0: 28.2, t1: 29.36, sc: 'B', tr: trB, focus: 60, center: 16, diagram: true,
      f: (u) => ({ p: [10, 54 - u * 4, 8], tg: [10, 0, 8], up: [1, 0, 0], fov: 48, roll: 0 }) },
    // 19 «звучит дико»: низко, герой бежит, поезд навстречу
    { t0: 29.36, t1: 31.04, sc: 'B', tr: trB, focus: 'hero', center: 'hero',
      f: (u, t) => { const h = heroP(t, 'B'); return { p: [h[0] - 2.6 - u, 0.75, h[2] + 3.6], tg: [h[0] + 12, 2.0, h[2] - 11], fov: 54, roll: -0.04 }; } },
    // 20 удар издалека: герой в безопасности, обломки летят вдоль пути
    { t0: 31.04, t1: 33.22, sc: 'B', tr: trB, focus: 'hero', center: 8,
      f: (u, t) => { const h = heroP(T2 - 0.4, 'B'); const cx = lerp(2, -8, easeOut(u)); let dx = h[0] - cx, dz = h[2]; const L = Math.hypot(dx, dz); dx /= L; dz /= L; return { p: [h[0] + dx * (4.4 + u * 0.4) + dz * 0.7, 1.8, h[2] + dz * (4.4 + u * 0.4) - dx * 0.7], tg: [cx, 1.4, 0], fov: 40, roll: 0 }; } },
    // 21 правило 3: вагон с граффити «ПОДПИШИСЬ» — камера едет рядом
    { t0: 33.22, t1: 34.92, sc: 'B', tr: trB, focus: 'wagon', center: 'wagon', wagonShot: true,
      f: (u, t) => { const wx = trB(t) + train.wagonX(3) + 8.0; return { p: [wx + 1.0 - u * 1.6, 2.3, 24], tg: [wx + 0.2 - u * 1.0, 2.4, 0], fov: 46, roll: 0 }; } },
    // 22 отойди подальше и звони
    { t0: 34.92, t1: 36.52, sc: 'B', tr: trB, focus: 'hero', center: 'hero',
      f: (u, t) => { const h = heroP(t, 'B'); return { p: [h[0] - 2.8, 2.4 - u * 0.5, h[2] - 5.0 + u], tg: [h[0] + 0.5, 1.3, h[2] + 2], fov: 46, roll: 0 }; } },
    // 23 синяя табличка у переезда
    { t0: 36.52, t1: 39.18, sc: 'B', tr: trB, focus: 'blue', center: -8,
      f: (u) => ({ p: L3([-4.7, 1.95, -19.5], [-5.35, 2.12, -15.6], easeOut(u)), tg: BLUE_PLATE.toArray(), fov: lerp(42, 38, u), roll: lerp(-0.03, 0, u) }) },
    // 24 крупно: герой звонит
    { t0: 39.18, t1: 40.58, sc: 'B', tr: trB, focus: 'hero', center: 'hero',
      f: (u, t) => { const h = heroP(t, 'B'); const s = heroState('B', t); const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw); return { p: [h[0] + fx * 1.6 - fz * 0.9, 1.62, h[2] + fz * 1.6 + fx * 0.9 + u * 0.1], tg: [h[0], 1.5, h[2]], fov: 38 - u * 3, roll: 0 }; } },
    // 25 горизонт чист: та же точка, что в начале, но тихо
    { t0: 40.58, t1: 42.34, sc: 'C', tr: null, focus: 'car', center: 8,
      f: (u) => ({ p: [CAR.x - 13 + u * 2, 1.25 + u * 1.0, -3.2], tg: [CAR.x + 40, 2.4 + u, 0.6], fov: 40, roll: 0.01 }) },
    // 26 сначала выйди, потом звони
    { t0: 42.34, t1: 44.46, sc: 'C', tr: null, focus: 'hero', center: 8,
      f: (u) => ({ p: L3([CAR.x + 6.4, 1.5, 3.2], [CAR.x + 7.2, 1.45, 4.5], easeOut(u)), tg: [CAR.x + 2.2, 1.1, 1.0 + u * 1.5], fov: 46, roll: 0 }) },
    // 27 железо можно купить новое: разбитая машина дымит
    { t0: 44.46, t1: 46.12, sc: 'W', tr: null, focus: 'wreck', center: 'wreck',
      f: (u) => { const c = WRECK[0]; const a = lerp(0.55, 0.95, u); return { p: [c.x + Math.cos(a) * 9.5, 2.8 - u * 0.4, c.z + Math.sin(a) * 9.5], tg: [c.x, 0.8, c.z], fov: 40, roll: 0 }; } },
    // 28 ключ в щебне — «не спасёт»
    { t0: 46.12, t1: 48.16, sc: 'W', tr: null, focus: 'gkey', center: 'wreck', groundKey: true,
      f: (u) => ({ p: [GK.x + lerp(0.42, 0.26, easeOut(u)), GK.y + lerp(0.2, 0.12, u), GK.z + lerp(0.2, 0.12, u)], tg: [GK.x, GK.y + 0.01, GK.z], fov: 40, roll: 0.05 }) },
    // 29 спасут только ноги: кроссовки на бегу (низко) …
    { t0: 48.16, t1: 49.44, sc: 'F', tr: (t) => 75 - VT * (t - 48.16), focus: 'feet', center: 'hero',
      f: (u, t) => { const h = heroP(t, 'F'); return { p: [h[0] + 1.1, 0.3, h[2] - 0.15], tg: [h[0], 0.32, h[2] + 0.1], fov: 46, roll: 0.03 }; } },
    // 30 … и кран вверх к герою, позади проходит поезд
    { t0: 49.44, t1: 51.7, sc: 'F', tr: (t) => 75 - VT * (t - 48.16), focus: 'hero', center: 'hero',
      f: (u, t) => { const h = heroP(Math.min(t, 50.0), 'F'); const e = smoother(u); return { p: [h[0] + 2.2 - e * 0.6, lerp(0.5, 2.2, e), h[2] + 4.2 + e * 1.4], tg: [h[0] - 1 * e, lerp(0.7, 1.4, e), h[2] - 2], fov: 46, roll: 0 }; } },
  ];
  const shotAt = (t) => SHOTS.find((s) => t >= s.t0 && t < s.t1) || SHOTS[SHOTS.length - 1];
  const whipAt = (t) => { const A = 0.42; for (const w of WHIPS) { const x = t - w.T; if (x >= -0.1 && x < 0) { const k = (x + 0.1) / 0.1; return { w, a: easeIn(k) * A, spd: A * 3 * k * k / 0.1 }; }
      if (x >= 0 && x < 0.18) { const k = x / 0.18; return { w, a: -(1 - easeOut(k)) * A, spd: A * 3 * (1 - k) * (1 - k) / 0.18 }; } } return null; };

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, H); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.blendIntensity = 0.7; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...a) => { scene.traverse((o) => { if (o.visible && (o.isSprite || (o.material && o.material.transparent))) { o.visible = false; hid.push(o); } }); aoRender(...a); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bokeh = QS.get('nodof') ? null : new BokehPass(scene, cam, { focus: 3, aperture: 0.0003, maxblur: 0.008 }); if (bokeh) composer.addPass(bokeh);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.25, 0.5, 0.88); composer.addPass(bloom);
  const whip = new ShaderPass(WhipShader); whip.uniforms.aspect.value = W / H; composer.addPass(whip);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(RealGrade); grade.uniforms.res.value.set(W, H); grade.uniforms.sat.value = 1.04; grade.uniforms.contrast.value = 1.06; composer.addPass(grade);

  const hud = new RailHUD(renderer, W, H, DURATION);
  await Promise.all([realReady(), charactersReady(), modelReady()]);

  const camOverride = QS.get('cam') ? QS.get('cam').split(',').map(Number) : null;

  return {
    render(t) {
      const S = shotAt(t); const ts = S.ts ? S.ts(t) : t; const sc = S.sc; const u = (t - S.t0) / (S.t1 - S.t0);
      // ----- world state -----
      const T = sc === 'A' ? T1 : T2; const crashed = (sc === 'A' || sc === 'B') && ts >= T; const tau = ts - T;
      const lightsOn = sc === 'A' || sc === 'B';
      // train
      let tx = S.tr === undefined ? (sc === 'A' ? trA(ts) : sc === 'B' ? trB(ts) : HIDE_TRAIN) : S.tr === null ? (sc === 'A' ? trA(ts) : sc === 'B' ? trB(ts) : HIDE_TRAIN) : S.tr(ts);
      if (sc === 'W' || sc === 'C') tx = S.tr ? S.tr(ts) : HIDE_TRAIN;
      train.group.visible = tx < HIDE_TRAIN - 1; train.place(tx, 20000 - tx);
      for (const l of train.lights) l.material.emissiveIntensity = 3.2;
      // car
      CU.g.position.set(0, 0, 0); CU.g.rotation.set(0, 0, 0);
      if (sc === 'W' || ((sc === 'F') && true)) { car.position.copy(WRECK[0]).sub(V(0, HY, 0).applyQuaternion(WRECK[1])); car.quaternion.copy(WRECK[1]); CU.setCrush(1); CU.door.rotation.y = -0.5; }
      else if (crashed) { const [p, q] = carAt(tau); car.position.copy(p).sub(V(0, HY, 0).applyQuaternion(q)); car.quaternion.copy(q); CU.setCrush(smooth(clamp(tau / 0.08))); CU.door.rotation.y = -1.1 - 0.2 * smooth(clamp(tau / 0.1)); }
      else { car.position.set(CAR.x, RT, CAR.z); car.quaternion.copy(Q0); CU.setCrush(0);
        const ex = sc === 'A' ? EXIT_A : sc === 'B' ? EXIT_B : EXIT_C; CU.door.rotation.y = -1.15 * easeOut(seg(ts, ex - 0.12, ex + 0.2)) + 0.12 * Math.sin(seg(ts, ex + 0.2, ex + 0.7) * Math.PI) * (ts > ex + 0.2 ? 1 : 0);
        const crank = (S.crank || (sc === 'A' && ts > 3.9 && ts < EXIT_A - 0.2)) && sc !== 'C'; if (crank) { const c = Math.max(0, Math.sin(ts * 6.5)); CU.g.position.y = 0.004 * Math.sin(ts * 70) * c; CU.g.rotation.x = 0.004 * Math.sin(ts * 53) * c; CU.g.rotation.z = 0.003 * Math.sin(ts * 61) * c; }
        CU.warn.material.emissiveIntensity = crank || S.keyShot ? (Math.sin(ts * 9) > -0.2 ? 2.2 : 0.3) : (sc !== 'C' && ts < (sc === 'A' ? EXIT_A : EXIT_B) ? 1.4 : 0); }
      // key swing
      CU.key.userData.swing.rotation.set(0.55 * Math.sin(t * 7.5) * Math.exp(-Math.max(0, t - 2.35) * 0.6) + 0.08 * Math.sin(t * 3), 0, 0.15 * Math.sin(t * 5.2));
      CU.key.visible = sc !== 'W'; groundKey.visible = sc === 'W'; for (const sh of shards) sh.visible = sc === 'W';
      suit.visible = docs.visible = sc !== 'W';
      placeDebris(sc === 'W' || sc === 'F' ? 4.9 : crashed ? tau : -1); placePuffs(crashed ? tau : -1); placeSmoke(sc === 'W' || sc === 'F', t);
      placeSparks(!!S.sparks, t, tx);
      // crossing lights & barriers
      const blink = Math.floor(t * 2.0) % 2; for (const sg of signals) sg.userData.lamps.forEach((l, i) => { l.material.emissiveIntensity = lightsOn ? (i === blink ? 3.5 : 0.05) : 0; });
      for (const g of sigGlows) g.s.visible = g.l.material.emissiveIntensity > 1;
      for (const b of barriers) { b.userData.arm.rotation.z = lightsOn ? 0 : 1.45; b.userData.lamps.forEach((l, i) => { l.material.emissiveIntensity = lightsOn ? ((i + blink) % 2 ? 2.5 : 0.1) : 0; }); }
      redL.intensity = lightsOn && (S.keyShot || S.crank || S.hideHero) ? (blink ? 5 : 1.2) : 0; redL.position.copy(carLocal(0.9, 1.6, -1.8));
      // zone
      zone.visible = !!S.zone; if (S.zone) { const tf = trA(ts); const x1 = tf, x0 = -70; zone.scale.set(x1 - x0, 6.2, 1); zone.position.set((x0 + x1) / 2, 0.75, 0.6); zoneM.opacity = 0.32 * smooth(seg(t, S.t0 + 0.15, S.t0 + 0.5)); }
      // hero
      placeHero(sc, ts, S.hideHero || (sc === 'W'));
      // sleepers follow the action
      setTrackCenter(S.trackC ?? 0);
      // ----- camera -----
      const c = S.f(u, t, ts); cam.up.set(...(c.up || [0, 1, 0]));
      const dr = 0.01 * Math.hypot(c.p[0] - c.tg[0], c.p[1] - c.tg[1], c.p[2] - c.tg[2]);
      cam.position.set(c.p[0] + Math.sin(t * 1.1) * dr, c.p[1] + Math.sin(t * 1.5 + 1) * dr * 0.6, c.p[2] + Math.sin(t * 0.9 + 2) * dr * 0.5); cam.lookAt(...c.tg); cam.fov = c.fov; cam.rotateZ(c.roll || 0);
      if (camOverride) { cam.up.set(0, 1, 0); cam.position.set(camOverride[0], camOverride[1], camOverride[2]); cam.lookAt(camOverride[3], camOverride[4], camOverride[5]); cam.fov = camOverride[6] || 45; }
      // shake: impact, train passing close
      const ks = crashed ? Math.exp(-tau * 6) * (S.t0 <= T && S.t1 > T ? 1 : 0.4) : 0; if (ks > 0.01) { cam.rotateX(Math.sin(t * 71) * 0.025 * ks); cam.rotateY(Math.sin(t * 53 + 1) * 0.025 * ks); }
      const near = train.group.visible ? Math.max(0, 1 - Math.abs(cam.position.z) / 12) * (cam.position.x > tx - 3 && cam.position.x < tx + train.length ? 1 : Math.max(0, 1 - Math.abs(cam.position.x - tx) / 25)) : 0;
      if (near > 0.02 && !S.wagonShot) { cam.rotateX(Math.sin(t * 43) * 0.004 * near); cam.rotateZ(Math.sin(t * 37 + 2) * 0.003 * near); }
      const wh = whipAt(t); let vel = [0, 0], white = 0;
      if (wh) { const [dx, dy] = wh.w.d; cam.rotateY(-dx * wh.a); cam.rotateX(dy * wh.a); const m = Math.min(0.12, wh.spd / 30 / THREE.MathUtils.degToRad(c.fov) * 0.6); vel = [dx * m, dy * m * (W / H)]; white = 0.18 * Math.max(0, 1 - Math.abs(t - wh.w.T) / 0.08); }
      if (S.sparks || S.wagonShot) vel = [vel[0] + (S.wagonShot ? 0 : 0.006), vel[1]];
      cam.updateProjectionMatrix();
      // ----- light, fog -----
      const ctr = S.center === 'hero' && heroNow ? V(heroNow.p[0], 0, heroNow.p[2]) : S.center === 'wreck' ? WRECK[0].clone().setY(0) : S.center === 'wagon' ? V(tx + train.wagonX(3) + 7, 0, 0) : V(typeof S.center === 'number' ? S.center : 0, 0, 0);
      setSun(ctr, S.far ? 80 : S.t0 >= 7.58 && S.t0 < 9.4 ? 70 : 22);
      FOG.near = S.far ? 600 : 90; FOG.far = S.far ? 4200 : 650;
      scene.environmentIntensity = 1.0;
      // headlight glare (stronger when the camera is in front of the train)
      train.group.updateMatrixWorld(true);
      for (const g of glares) { const wp = g.p.clone(); train.loco.localToWorld(wp); g.s.position.copy(wp); const toCam = cam.position.clone().sub(wp); const d = toCam.length(); const facing = clamp(-toCam.x / d); const k = Math.pow(facing, 3) * (train.group.visible ? 1 : 0); const sz = (1.4 + d * 0.035) * (0.4 + 0.9 * k); g.s.scale.set(sz, sz, 1); g.s.material.opacity = k; g.s.visible = k > 0.02; }
      // ----- post -----
      const cf = Math.abs(t - T_CLOUD) < 0.3 ? (t < T_CLOUD ? smooth(seg(t, T_CLOUD - 0.2, T_CLOUD - 0.03)) : 1 - smooth(seg(t, T_CLOUD + 0.04, T_CLOUD + 0.26))) : 0;
      whip.uniforms.cloud.value = cf * 0.9; whip.uniforms.time.value = t; whip.uniforms.vel.value.set(...vel); whip.uniforms.white.value = white;
      grade.uniforms.time.value = t;
      grade.uniforms.flash.value = crashed && tau < 0.09 && S.t0 <= T ? 0.22 * (1 - tau / 0.09) : 0;
      // dark dip into the explanatory part; freeze-frame: slightly desaturated
      const dk = Math.abs(t - T_DARK) < 0.3 ? (t < T_DARK ? smooth(seg(t, T_DARK - 0.22, T_DARK)) : 1 - smooth(seg(t, T_DARK, T_DARK + 0.25))) : 0;
      grade.uniforms.fade.value = dk * 0.9;
      grade.uniforms.sat.value = S.zone ? 0.55 : 1.04;
      if (bokeh) { let d = 10; const f = S.focus; if (typeof f === 'number') d = f; else if (f === 'hero' && heroNow) d = cam.position.distanceTo(headP()); else if (f === 'car') d = cam.position.distanceTo(car.position); else if (f === 'key') d = cam.position.distanceTo(CU.key.getWorldPosition(V(0, 0, 0))); else if (f === 'train') d = cam.position.distanceTo(V(tx + 20, 2, 0)); else if (f === 'wheel') d = cam.position.distanceTo(V(tx + 4.6, RT + 0.5, 0.8));
        else if (f === 'seat') d = cam.position.distanceTo(carLocal(0.0, 0.6, 0.3)); else if (f === 'wagon') d = 10.5; else if (f === 'blue') d = cam.position.distanceTo(BLUE_PLATE); else if (f === 'wreck') d = cam.position.distanceTo(WRECK[0]); else if (f === 'gkey') d = cam.position.distanceTo(GK); else if (f === 'feet' && heroNow) d = cam.position.distanceTo(V(heroNow.p[0], 0.2, heroNow.p[2]));
        bokeh.uniforms.focus.value = d; bokeh.uniforms.aperture.value = d < 1.0 ? 0.0016 : d < 3 ? 0.0007 : 0.00028; }
      composer.render();
      hud.draw(t, { S, ts, cam, car, CU, hero, heroNow, headP, train, tx, trA, trB, WRECK, GK, BLUE_PLATE, carLocal, suit, docs, CAR, XC, PATH_A, PATH_B, heroState, crashed, tau });
    },
  };
}
