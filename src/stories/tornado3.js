// «Торнадо Тест» — стиль 3 (кинореализм) по docs/reference_style3_5_videos.md.
// Цепляющее начало: первый кадр — огромный неподвижный торнадо за спиной героя (dolly-zoom), молния, «огромный» снизу,
// «неподвижный» с дрона, лицо героя, бег от воронки + штамп «БЕГИТЕ!»; белая вспышка-облако → «за 10 минут до»: солнечная
// дорога → небо резко темнеет → ветер и пыль → летит мусор → самое страшное: воронка опускается из тучи и касается земли.
// Герой — Mixamo Remy через castMember('hero') (Idle, Walk, Run, Terrified).
// Рендер: node render.js video --story stories/tornado3 --from 0 --to 12 --w 1080 --h 1920 --q final --workers 4 --audio frames/tornado3_mix.wav --out renders/tornado3_1080x1920.mp4
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov", nodof=1, noao=1
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, rng, hash, canvasTex } from '../lib.js';
import { HUDBase } from '../hud2d.js';
import { realEnv, pbr, realReady, makeRealTree, realHouse, RealGrade, WhipShader } from '../real.js';
import { makeHouse, makeTornado, TOR } from './tornado_models.js';
import { castMember } from '../cast.js';
import { charactersReady } from '../characters.js';
import { loadModel, modelReady } from '../models.js';

export const DURATION = 12.0;
const QS = new URLSearchParams(location.search);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const L3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

// ---------------- timeline (секунды слов озвучки, frames/tornado3_words.json) ----------------
const T_HUGE = 0.82, T_STILL = 1.3, T_TOR = 1.74, T_RUN = 2.38, T_CUT = 3.02, T_SKY = 4.14, T_DARK = 4.42, T_WIND = 5.46, T_DUST = 6.4, T_JUNK = 7.08,
  T_SCARY = 8.0, T_IF = 8.96, T_TORN = 9.68, T_TOUCH = 10.55;
const WORDS = [[0.0, 'Если'], [0.3, 'вы'], [0.48, 'увидели'], [0.82, 'огромный'], [1.3, 'неподвижный'], [1.74, 'торнадо,'], [2.38, 'сразу'], [2.52, 'бегите!'],
  [3.14, 'Сначала'], [3.34, 'вы'], [3.52, 'заметите,'], [3.9, 'как'], [4.14, 'небо'], [4.42, 'резко'], [4.7, 'стало'], [4.92, 'тёмным,'], [5.46, 'а'], [5.56, 'сильный'],
  [5.82, 'ветер'], [6.12, 'начнёт'], [6.4, 'поднимать'], [6.82, 'пыль'], [7.08, 'и'], [7.22, 'небольшой'], [7.58, 'мусор.'], [8.0, 'Но'], [8.2, 'самое'], [8.44, 'страшное,'],
  [8.96, 'если'], [9.14, 'вы'], [9.34, 'заметите'], [9.68, 'торна-'], [10.1, '']];
const KEY = new Set(['огромный', 'неподвижный', 'торнадо,', 'бегите!', 'небо', 'тёмным,', 'ветер', 'пыль', 'мусор.', 'страшное,', 'торна-']);
// свип-переходы: камера уходит в сторону d (экранные оси) в момент T
const WHIPS = [{ T: T_HUGE, d: [0, 1] }, { T: T_STILL, d: [1, 0] }, { T: T_SKY, d: [0, 1] }, { T: T_WIND, d: [0, -1] }, { T: T_JUNK, d: [-1, 0] }];
// бури: 1 — полная гроза (флешфорвард 0–3 с и финал), до T_DARK — ясно
const storm = (t) => (t < T_CUT ? 1 : 0.06 + 0.94 * smooth(seg(t, T_DARK - 0.1, 5.3)));
const windK = (t) => (t < T_CUT ? 1 : 0.1 + 0.9 * smooth(seg(t, T_WIND - 0.1, 6.1)));
const torCut = (t) => (t < T_CUT ? 0 : t < T_TORN - 0.1 ? 2 : lerp(0.78, 0, smoother(seg(t, T_TORN - 0.1, T_TOUCH)))); // 2 = скрыт
const BOLTS = [{ T: 0.04, p: [70, -380], s: 3 }, { T: 5.22, p: [-120, -420], s: 5 }, { T: 10.12, p: [40, -300], s: 9 }, { T: 11.35, p: [-150, -360], s: 12 }];
const boltK = (t) => { let k = 0; for (const b of BOLTS) { const x = t - b.T; if (x >= 0 && x < 0.22) k = Math.max(k, (x < 0.04 || (x > 0.08 && x < 0.12)) ? 1 : 0.35 * (1 - x / 0.22)); } return k; };

// ---------------- hero path (z decreases = идёт к будущей воронке) ----------------
const HZ = 7; // где герой стоит в начале и в финале
export async function init(renderer, W, H) {
  const scene = new THREE.Scene();
  await realEnv(renderer, scene, { bg: 'sky_partly_cloudy_2k.hdr', bgIntensity: 1.0, exposure: 1.0 });
  scene.fog = new THREE.Fog(0xc4d0dc, 80, 700);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 3000);

  // ---------- light ----------
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 }); scene.add(sun); scene.add(sun.target);

  // ---------- hero ----------
  const hero = await castMember('hero'); scene.add(hero);
  const vW = hero.speed('Walk') || 1.4, vR = hero.speed('Run') || 3.5;
  console.warn('hero speeds', vW.toFixed(2), vR.toFixed(2));
  const RUN0 = T_RUN + 0.12;
  // signs: walk 3.0–4.6 (к -z), стоп и смотрит в небо, идёт против ветра 5.6–8.0 медленнее, стоп
  const WK = 0.75; const Z_SIGN0 = HZ + vW * (4.6 - T_CUT + 0.15) + vW * WK * (8.0 - 5.65);
  const heroZ = (t) => {
    if (t < RUN0) return HZ;
    if (t < T_CUT) return HZ + vR * (t - RUN0);
    let z = Z_SIGN0; z -= vW * (Math.min(t, 4.6) - T_CUT); if (t > 4.6) z -= vW * 0.5 * (1 - Math.pow(1 - seg(t, 4.6, 4.9), 2)) * 0.3;
    if (t > 5.65) z -= vW * WK * (Math.min(t, 8.0) - 5.65); return z; };
  const heroYaw = (t) => (t < T_RUN ? Math.PI : t < T_CUT ? Math.PI - Math.PI * easeOut(seg(t, T_RUN, T_RUN + 0.22)) : Math.PI);
  const B = (n) => hero.getObjectByName('mixamorig' + n);
  const bHead = B('Head'), bNeck = B('Neck'), bSpine = B('Spine2') || B('Spine1');
  const placeHero = (t) => {
    hero.position.set(0, 0, heroZ(t)); hero.rotation.y = heroYaw(t);
    let lookUp = 0, lean = 0;
    if (t < T_TOR) hero.anim('Idle', t + 2.0);
    else if (t < T_RUN) hero.anim('Terrified', t - T_TOR + 0.9, { mix: 'Idle', mixT: t + 2.0, k: 1 - smooth(seg(t, T_TOR, T_TOR + 0.15)) });
    else if (t < T_CUT) hero.anim('Run', t - RUN0, { mix: 'Terrified', mixT: t - T_TOR + 0.9, k: 1 - smooth(seg(t, T_RUN, RUN0 + 0.05)) });
    else if (t < 4.6) hero.anim('Walk', t - T_CUT);
    else if (t < 5.65) { hero.anim('Idle', t, { mix: 'Walk', mixT: 4.6 - T_CUT + (t - 4.6) * 0.5, k: 1 - smooth(seg(t, 4.6, 4.9)) }); lookUp = smooth(seg(t, 4.55, 4.95)) * (1 - smooth(seg(t, 5.45, 5.7))); }
    else if (t < 8.0) { hero.anim('Walk', (t - 5.65) * WK + 0.3, { mix: 'Idle', mixT: t, k: 1 - smooth(seg(t, 5.65, 5.85)) }); lean = smooth(seg(t, 5.6, 6.0)); }
    else if (t < T_IF + 0.1) hero.anim('Idle', t, { mix: 'Walk', mixT: (8.0 - 5.65) * WK + 0.3, k: 1 - smooth(seg(t, 8.0, 8.3)) });
    else hero.anim('Terrified', t - T_IF + 0.7, { mix: 'Idle', mixT: t, k: 1 - smooth(seg(t, T_IF + 0.1, T_IF + 0.3)) });
    // доп. повороты костей поверх анимации: взгляд в небо, наклон против ветра
    if (bHead && lookUp > 0) { bHead.rotation.x -= 0.55 * lookUp; bNeck.rotation.x -= 0.35 * lookUp; }
    if (bSpine && lean > 0) { bSpine.rotation.x += 0.12 * lean * (t < 8 ? 1 : 0); bSpine.rotation.z += 0.04 * lean * Math.sin(t * 7); }
  };

  // ---------- ground to the horizon: prairie ----------
  const grassM = pbr('leafy_grass', [420, 420], { normalScale: 1.4, color: 0xb8c890 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), grassM); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2400), pbr('asphalt_02', [2, 750], { normalScale: 1.2 })); road.rotation.x = -Math.PI / 2; road.position.y = 0.02; road.receiveShadow = true; scene.add(road);
  for (const sx of [-1, 1]) { const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2400), pbr('forest_ground_04', [1, 1200], { normalScale: 1.2, color: 0xc8b8a0 })); sh.rotation.x = -Math.PI / 2; sh.position.set(sx * 4.0, 0.015, 0); sh.receiveShadow = true; scene.add(sh); }
  { const dm = new THREE.MeshStandardMaterial({ color: 0xe8c030, roughness: 0.6 }); const N = 400; const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.14, 3).rotateX(-Math.PI / 2), dm, N); const m = new THREE.Matrix4();
    for (let i = 0; i < N; i++) { m.makeTranslation(0, 0.03, -1000 + i * 6); im.setMatrixAt(i, m); } im.receiveShadow = true; scene.add(im);
    const em = new THREE.MeshStandardMaterial({ color: 0xe8e8e0, roughness: 0.6 }); for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 2400), em); e.rotation.x = -Math.PI / 2; e.position.set(sx * 3.0, 0.03, 0); scene.add(e); } }
  // grass tufts near the road (bend with the wind every frame)
  const tuftT = canvasTex(256, 256, (g, w, h) => { const r = rng(5); for (let i = 0; i < 70; i++) { const x = w / 2 + (r() - 0.5) * w * 0.8; const hh = h * (0.35 + r() * 0.6); g.strokeStyle = `hsl(${55 + r() * 40},${35 + r() * 20}%,${28 + r() * 22}%)`; g.lineWidth = 3 + r() * 3; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (r() - 0.5) * 40, h - hh * 0.6, x + (r() - 0.5) * 70, h - hh); g.stroke(); } });
  const tuftM = new THREE.MeshStandardMaterial({ map: tuftT, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
  const TN = 9000; const tufts = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.6, 0.45).translate(0, 0.22, 0), tuftM, TN); const tuftD = [];
  { const r = rng(11); for (let i = 0; i < TN; i++) { let x; do { x = (r() - 0.5) * 70; } while (Math.abs(x) < 4.9); const z = HZ + 12 - Math.pow(r(), 0.8) * 60 + (r() < 0.25 ? -40 * r() : 0); tuftD.push([x, z, r() * Math.PI, 0.6 + r() * 0.8, r() * 6]); } }
  tufts.receiveShadow = true; scene.add(tufts);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
  const placeTufts = (t) => { const w = windK(t); for (let i = 0; i < TN; i++) { const [x, z, a, k, ph] = tuftD[i]; const bend = (0.1 + 0.55 * w) + Math.sin(t * (3 + 6 * w) + ph + x * 0.4) * (0.08 + 0.22 * w);
      _e.set(0, a, 0); _q.setFromEuler(_e); const qb = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -bend); _q.premultiply(qb); _s.set(k, k * (1 - 0.2 * w), k); _m.compose(_p.set(x, 0, z), _q, _s); tufts.setMatrixAt(i, _m); } tufts.instanceMatrix.needsUpdate = true; };
  // wheat-coloured fields (distant patches) and far tree belts, hills
  { const r = rng(14); const N = 1100; const cm = new THREE.MeshStandardMaterial({ color: 0x3f6a32, roughness: 1 }); const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), cm, N); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (let i = 0; i < N; i++) { let x, z; const belt = i % 3; if (belt === 0) { x = -70 - r() * 8; z = -900 + r() * 1100; } else if (belt === 1) { x = 90 + r() * 8; z = -900 + r() * 1000; } else { const a = r() * Math.PI * 2, d = 250 + r() * 500; x = Math.cos(a) * d; z = Math.sin(a) * d; }
      const h = 5 + r() * 6; s.set(h * (0.5 + r() * 0.3), h * 0.75, h * (0.5 + r() * 0.3)); m.compose(V(x, h * 0.7, z), q, s); im.setMatrixAt(i, m); im.setColorAt(i, new THREE.Color().setHSL(0.24 + r() * 0.07, 0.35, 0.18 + r() * 0.1)); } scene.add(im); }
  { const hm = pbr('leafy_grass', [80, 40], { color: 0x90a060 }); const r = rng(9); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + r() * 0.3, d = 900 + r() * 300; const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), hm); hl.scale.set(260 + r() * 200, 25 + r() * 35, 160 + r() * 120); hl.position.set(Math.cos(a) * d, -3, Math.sin(a) * d); scene.add(hl); } }
  // near trees (windbreak) — crowns sway with the wind
  const trees = []; { const r = rng(4); const spots = [[-14, HZ - 6, 7], [-17, HZ - 14, 6.5], [-12, HZ - 25, 7.5], [-15, HZ + 8, 6], [16, HZ - 30, 6.8], [19, HZ - 44, 7.2], [-20, HZ - 50, 6.4], [24, HZ + 4, 6.2], [13, HZ - 70, 7]];
    for (let i = 0; i < 24; i++) spots.push([(r() < 0.5 ? -1 : 1) * (26 + r() * 50), HZ - 20 - r() * 260, 5.5 + r() * 3.5]);
    spots.forEach(([x, z, h], i) => { const tr = makeRealTree(h, i + 2); tr.position.set(x, 0, z); tr.rotation.y = i * 1.3; scene.add(tr); trees.push(tr); }); }
  // farm: house + red barn + silo
  { const h1 = realHouse(makeHouse(8.5, 6.5, 3.4, '#e8e0cc', '#6a4030', 3, 1), '#e8e0cc'); h1.position.set(-24, 0, HZ - 36); h1.rotation.y = Math.PI / 2 + 0.1; scene.add(h1);
    const barn = makeHouse(11, 8, 5.2, '#a8382a', '#5a5a58', 5, 1); barn.position.set(30, 0, HZ - 62); barn.rotation.y = -Math.PI / 2 - 0.2; scene.add(barn);
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 13, 28), pbr('concrete_floor_worn_001', [3, 3], { color: 0xd8d8d0 })); silo.position.set(37, 6.5, HZ - 70); silo.castShadow = true; scene.add(silo);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(2.45, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9aa0a4, metalness: 0.7, roughness: 0.4 })); cap.position.set(37, 13, HZ - 70); scene.add(cap); }
  // utility poles with sagging wires along the right side of the road
  const poleM = pbr('weathered_brown_planks', [0.3, 3], { color: 0x8a7a68 }); const wireM = new THREE.MeshBasicMaterial({ color: 0x1a1a1a });
  const poleTops = []; for (let z = HZ + 60; z > -700; z -= 38) { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 9, 10), poleM); p.position.y = 4.5; p.castShadow = true; g.add(p);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.12), poleM); arm.position.y = 8.4; arm.castShadow = true; g.add(arm); g.position.set(7.5, 0, z); g.rotation.z = hash(z) * 0.03 - 0.015; scene.add(g); poleTops.push(z); }
  const wires = []; for (let i = 0; i < poleTops.length - 1; i++) for (const dx of [-0.95, 0, 0.95]) { const z0 = poleTops[i], z1 = poleTops[i + 1]; const pts = []; for (let k = 0; k <= 10; k++) { const u = k / 10; pts.push(V(7.5 + dx, 8.5 - Math.sin(u * Math.PI) * 0.9, lerp(z0, z1, u))); }
    const w = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.018, 4), wireM); scene.add(w); wires.push(w); }
  // fence posts with wire on the left
  { const N = 70; const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.06, 1.3, 6).translate(0, 0.65, 0), poleM, N); const m = new THREE.Matrix4();
    for (let i = 0; i < N; i++) { m.makeRotationZ((hash(i) - 0.5) * 0.12); m.setPosition(-6.2, 0, HZ + 30 - i * 3.2); im.setMatrixAt(i, m); } im.castShadow = true; scene.add(im);
    for (const y of [0.55, 1.05]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, N * 3.2, 4), wireM); w.rotation.x = Math.PI / 2; w.position.set(-6.2, y, HZ + 30 - N * 1.6); scene.add(w); } }
  // mailbox
  { const mb = new THREE.Group(); const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), poleM); post.position.y = 0.55; mb.add(post); const box = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 16, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x5a6a70, metalness: 0.6, roughness: 0.45 })); box.rotation.set(Math.PI / 2, 0, -Math.PI / 2); box.position.y = 1.1; mb.add(box);
    const bb = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.17, 0.5), box.material); bb.position.y = 1.02; mb.add(bb); mb.position.set(-4.9, 0, HZ - 8); mb.traverse((o) => { o.castShadow = true; }); scene.add(mb); }

  // ---------- storm sky: cloud deck + rotating wall cloud ----------
  const TP = V(-60, 0, -330); // tornado position
  const CLOUD_Y = 330;
  const NOISE2 = `float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * vn(p); p = p * 2.03 + vec2(1.3, 7.1); a *= 0.5; } return s; }`;
  const SU = { time: { value: 0 }, storm: { value: 0 }, flash: { value: 0 }, ctr: { value: new THREE.Vector2(TP.x, TP.z) } };
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000, 1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: SU,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float time, storm, flash; uniform vec2 ctr; varying vec3 vW; ${NOISE2}
      void main(){ vec2 d = vW.xz - ctr; float r = length(d); float a = atan(d.y, d.x) + time * 0.06 * 300.0 / (r + 300.0) * 2.0;   // mesocyclone swirl
        vec2 q = vec2(cos(a), sin(a)) * r; float n = fbm(q / 260.0 + vec2(time * 0.02, 0.0)); float n2 = fbm(q / 70.0 - vec2(0.0, time * 0.03));
        float dens = smoothstep(0.25, 0.75, n * 0.7 + n2 * 0.45);
        vec3 c = mix(vec3(0.16, 0.17, 0.17), vec3(0.42, 0.44, 0.43), n2) * (0.75 + 0.5 * n);
        c = mix(c, c * vec3(0.85, 1.0, 0.92), 0.6); // зеленоватый оттенок грозы
        c += flash * vec3(0.9, 0.92, 1.0) * (0.4 + 0.6 * n2);
        float al = storm * (0.55 + 0.45 * dens);
        float far = length(vW.xz - cameraPosition.xz); al *= 1.0 - smoothstep(2200.0, 2900.0, far);
        gl_FragColor = vec4(c, clamp(al, 0.0, 1.0)); }` }));
  deck.rotation.x = Math.PI / 2; deck.position.y = CLOUD_Y; deck.renderOrder = 1; scene.add(deck);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(150, 190, 50, 64, 1, false), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: SU,
    vertexShader: 'varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float time, storm, flash; varying vec3 vW; varying vec2 vUv; ${NOISE2}
      void main(){ float n = fbm(vec2(vUv.x * 14.0 + time * 0.25, vUv.y * 2.0)); vec3 c = vec3(0.2, 0.21, 0.2) * (0.7 + 0.6 * n) + flash * 0.5;
        float al = storm * smoothstep(0.0, 0.5, vUv.y) * (0.6 + 0.4 * n); gl_FragColor = vec4(c, al); }` }));
  wall.position.set(TP.x, CLOUD_Y - 25, TP.z); wall.renderOrder = 2; scene.add(wall);

  // ---------- tornado (shader funnel from tornado_models, scaled up to a wedge) ----------
  const tor = makeTornado(); const TU = tor.userData.U; tor.position.copy(TP); tor.scale.set(6.5, CLOUD_Y / TOR.H, 6.5); scene.add(tor);
  const cutU = { value: 0 };
  for (const m of tor.userData.layerMats) { m.uniforms.cutH = cutU; m.fragmentShader = m.fragmentShader.replace('uniform float time,', 'uniform float cutH; uniform float time,').replace('gl_FragColor = vec4(col, clamp(al, 0.0, 1.0));', 'al *= smoothstep(cutH - 0.02, cutH + 0.06, h); col *= 0.75 + 0.25 * smoothstep(cutH, cutH + 0.25, h); gl_FragColor = vec4(col, clamp(al, 0.0, 1.0));'); m.needsUpdate = true; }
  // dust skirt at the base + orbiting debris
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 12; i++) { const x = w / 2 + (r() - 0.5) * 90, y = h / 2 + (r() - 0.5) * 90, rr = 45 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const skirt = []; { const r = rng(41); for (let i = 0; i < 46; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0x6a5a48, transparent: true, depthWrite: false, opacity: 0, fog: false })); s.renderOrder = 30; scene.add(s); skirt.push({ s, a: r() * 6.28, rr: 30 + r() * 70, y: 4 + r() * 40, sz: 50 + r() * 70, sp: 0.4 + r() * 0.6, ph: r() }); } }
  const DEB = 420; const debM = new THREE.MeshStandardMaterial({ color: 0x3a3028, roughness: 0.9 }); const debris = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.3, 0.6), debM, DEB); debris.frustumCulled = false; scene.add(debris);
  const placeTornado = (t, st) => {
    const cut = torCut(t); tor.visible = cut < 1.5; TU.time.value = t; TU.bend.value = 0.25; TU.light.value = lerp(1.0, 0.62, st) + boltK(t) * 0.4; TU.fogCol.value.setHex(0x5a605a); TU.haze.value = 0.25; cutU.value = cut;
    const base = tor.visible ? (t < T_CUT ? 1 : smooth(seg(t, T_TOUCH - 0.25, T_TOUCH + 0.6))) : 0;
    for (const p of skirt) { const a = p.a + t * p.sp; const grow = t < T_CUT ? 1 : smooth(seg(t, T_TOUCH - 0.2, T_TOUCH + 0.9)); const rr = p.rr * (0.5 + 0.5 * grow);
      p.s.position.set(TP.x + Math.cos(a) * rr, p.y * (0.4 + 0.6 * grow), TP.z + Math.sin(a) * rr); const k = p.sz * (0.6 + 0.6 * grow); p.s.scale.set(k, k * 0.7, 1); p.s.material.opacity = 0.55 * base; p.s.material.rotation = a; }
    let n = 0; const m = _m; if (base > 0) for (let i = 0; i < DEB; i++) { const h = (hash(i * 3.1) + t * (0.04 + hash(i) * 0.05)) % 1; const y = h * h * 200; const r = (30 + y * 0.6) * (1.0 + hash(i * 7) * 0.5); const a = i * 2.39 + t * (1.2 - h * 0.6);
      _e.set(t * 3 + i, t * 2 + i * 0.3, i); _q.setFromEuler(_e); const sc = (1 + hash(i * 5) * 3) * base; m.compose(_p.set(TP.x + Math.cos(a) * r, y + 2, TP.z + Math.sin(a) * r), _q, _s.set(sc, sc, sc)); debris.setMatrixAt(n++, m); }
    debris.count = n; debris.instanceMatrix.needsUpdate = true; };

  // ---------- lightning bolts ----------
  const boltM = new THREE.MeshBasicMaterial({ color: 0xe8eeff, toneMapped: false, fog: false });
  const bolts = BOLTS.map((b) => { const r = rng(b.s); const pts = []; let x = b.p[0], z = b.p[1]; for (let y = CLOUD_Y; y > 0; y -= 14) { pts.push(V(x, y, z)); x += (r() - 0.5) * 22; z += (r() - 0.5) * 12; } pts.push(V(x, 0, z));
    const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 120, 0.9, 5), boltM));
    for (let k = 0; k < 3; k++) { const i0 = 3 + Math.floor(r() * (pts.length - 8)); const bp = [pts[i0].clone()]; let q = pts[i0].clone(); for (let j = 0; j < 5; j++) { q = q.clone().add(V((r() - 0.5) * 30, -12, (r() - 0.5) * 14)); bp.push(q); } g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bp), 30, 0.5, 4), boltM)); }
    g.visible = false; scene.add(g); return g; });
  const placeBolts = (t) => BOLTS.forEach((b, i) => { const x = t - b.T; bolts[i].visible = x >= 0 && (x < 0.05 || (x > 0.08 && x < 0.12)); });

  // ---------- wind dust near the hero (sprites flowing toward +x) ----------
  const dust = []; { const r = rng(33); for (let i = 0; i < 90; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xa89474, transparent: true, depthWrite: false, opacity: 0 })); s.renderOrder = 25; scene.add(s); dust.push({ s, x0: r() * 60, z: (r() - 0.5) * 34, y: Math.pow(r(), 2) * 3.2, sz: 1.2 + r() * 2.8, sp: 6 + r() * 7, rot: r() * 6, ph: r() * 6 }); } }
  const placeDust = (t, zc) => { const w = windK(t); const k = smooth(seg(w, 0.25, 0.9)); for (const p of dust) { const x = ((p.x0 + t * p.sp) % 60) - 30; p.s.visible = k > 0.01; p.s.position.set(x, p.y + 0.3 + Math.sin(t * 2 + p.ph) * 0.3, zc + p.z); p.s.scale.set(p.sz * 1.6, p.sz, 1); p.s.material.rotation = p.rot + t * 0.5;
      p.s.material.opacity = 0.3 * k * Math.min(1, (30 - Math.abs(x)) / 6); } };
  // small flying litter (leaves, paper scraps) — instanced cards
  const LIT = 160; const litM = new THREE.MeshStandardMaterial({ color: 0xd8d0c0, side: THREE.DoubleSide, roughness: 0.9 }); const litter = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.1, 0.07), litM, LIT); litter.frustumCulled = false; scene.add(litter);
  { const c = new THREE.Color(); for (let i = 0; i < LIT; i++) { c.setHSL(i % 3 ? 0.1 + hash(i) * 0.08 : 0.12, i % 3 ? 0.5 : 0.05, i % 3 ? 0.3 + hash(i * 3) * 0.2 : 0.85); litter.setColorAt(i, c); } }
  const placeLitter = (t, zc) => { const w = smooth(seg(windK(t), 0.4, 1)); for (let i = 0; i < LIT; i++) { const x = ((hash(i) * 50 + t * (8 + hash(i * 2) * 6)) % 50) - 25; const y = 0.1 + hash(i * 5) * 2.5 + Math.sin(t * 5 + i) * 0.4;
      _e.set(t * (4 + hash(i) * 6), t * 3 + i, t * 5); _q.setFromEuler(_e); const sc = w > 0.02 ? 1 : 0.0001; _m.compose(_p.set(x, y, zc + (hash(i * 9) - 0.5) * 24), _q, _s.set(sc, sc, sc)); litter.setMatrixAt(i, _m); } litter.instanceMatrix.needsUpdate = true; };

  // ---------- debris props for «и небольшой мусор» (pre-simulated tumbling) ----------
  const [box1, bag, bottle, tyre, box2] = await Promise.all([loadModel('cardboard_box_01'), loadModel('trashbag'), loadModel('plastic_bottle_gallon'), loadModel('old_tyre'), loadModel('cardboard_box_01')]);
  const props = [ // старт, x0, z (относительно места героя на 7.08 с), скорость, прыжки
    { o: box1, t0: 6.95, x0: -9, z: -1.6, v: 8.5, hop: 0.9, spin: 7, h: 0.17 },
    { o: bag, t0: 7.15, x0: -10, z: -3.0, v: 7.0, hop: 0.5, spin: 4, h: 0.28 },
    { o: bottle, t0: 7.3, x0: -8, z: -0.6, v: 9.5, hop: 0.6, spin: 13, h: 0.1 },
    { o: tyre, t0: 7.45, x0: -10, z: -2.2, v: 7.5, hop: 0.25, spin: 9, h: 0.3, roll: true },
    { o: box2, t0: 7.6, x0: -11, z: -4.0, v: 9.0, hop: 1.1, spin: 6, h: 0.17 },
  ];
  for (const p of props) { const g = new THREE.Group(); scene.add(g); g.add(p.o); p.o.position.y = -p.h; p.g = g; g.visible = false; }
  const ZJ = () => heroZ(T_JUNK);
  const placeProps = (t) => { for (const p of props) { const u = t - p.t0; p.g.visible = u > 0 && u < 2.5 && t >= T_CUT; if (!p.g.visible) continue; const x = p.x0 + p.v * u; const ph = (u * p.v / 2.2) % 1; const y = p.h + p.hop * 4 * ph * (1 - ph) * (0.6 + 0.4 * hash(Math.floor(u * p.v / 2.2) + p.spin));
      p.g.position.set(x, y, ZJ() + p.z); if (p.roll) p.g.rotation.set(Math.PI / 2, 0, -u * p.v / 0.3); else p.g.rotation.set(u * p.spin * 0.6, u * p.spin * 0.3, -u * p.spin); } };

  // ---------- camera shots ----------
  const headP = () => { hero.updateMatrixWorld(true); const v = V(0, 0.08, 0); (bHead || hero).localToWorld(v); return v; };
  const hz = heroZ, TX = [TP.x * 0.45, 70, TP.z]; // точка «на воронку»
  const SHOTS = [
    // A: из-за плеча, dolly-zoom — торнадо растёт за героем (первый кадр уже с воронкой)
    { t0: 0, t1: T_HUGE, f: (u) => { const k = easeOut(u); const fov = lerp(62, 30, k); const d = 1.35 / Math.tan(THREE.MathUtils.degToRad(fov / 2)); return { p: [0.55, 1.45, HZ + d], tg: [-22, 72, TP.z], fov, foc: 'far' }; } },
    // B: снизу от земли вверх на воронку, медленный roll
    { t0: T_HUGE, t1: T_STILL, f: (u) => ({ p: L3([1.4, 0.22, HZ + 1.5], [1.3, 0.25, HZ + 1.2], easeOut(u)), tg: [TP.x * 0.6, 170, TP.z], fov: lerp(66, 62, u), roll: lerp(0.06, 0.12, u), foc: 'far' }) },
    // C: дрон сбоку — крошечный герой на дороге, воронка стоит на месте
    { t0: T_STILL, t1: T_TOR, f: (u) => ({ p: L3([60, 34, HZ + 46], [52, 30, HZ + 38], easeOut(u)), tg: [-12, 40, -140], fov: 50, roll: -0.03, foc: 'far' }) },
    // D: лицо героя крупно (прямая склейка)
    { t0: T_TOR, t1: T_RUN, f: (u) => { const h = headP(); return { p: [h.x - 0.32 + u * 0.06, h.y - 0.02, h.z - 1.25 + easeOut(u) * 0.3], tg: [h.x, h.y - 0.05, h.z], fov: 38, roll: 0.04 }; } },
    // E: бег на камеру, воронка за спиной, тряска
    { t0: T_RUN, t1: T_CUT, f: (u, t) => ({ p: [1.0, 1.0, hz(t) + 4.2 + u * 0.8], tg: [-0.3, 1.6, hz(t) - 8], fov: 56, roll: -0.05 }) },
    // F: «за 10 минут до» — солнечно, дрон над дорогой, герой идёт
    { t0: T_CUT, t1: T_SKY, f: (u, t) => ({ p: L3([12, 13, hz(t) + 14], [8, 9, hz(t) + 9], easeOut(u)), tg: [0, 0.9, hz(t) - 5], fov: 46 }) },
    // G: снизу на небо — туча наползает, небо резко темнеет
    { t0: T_SKY, t1: T_WIND, f: (u, t) => ({ p: L3([0.75, 0.55, hz(t) + 2.1], [0.6, 0.45, hz(t) + 1.7], easeOut(u)), tg: [5, 26, hz(t) - 55], fov: 62, roll: lerp(0.0, 0.05, u) }) },
    // H: у земли спереди — ветер, пыль стелется по дороге, трава ложится
    { t0: T_WIND, t1: T_DUST, f: (u, t) => ({ p: L3([-1.6, 0.3, hz(t) - 3.6], [-1.3, 0.35, hz(t) - 3.0], easeOut(u)), tg: [0, 0.7, hz(t)], fov: 52, roll: -0.04 }) },
    // I: средний план сбоку — пыль летит между камерой и героем
    { t0: T_DUST, t1: T_JUNK, f: (u, t) => ({ p: L3([3.4, 1.45, hz(t) + 0.6], [2.9, 1.4, hz(t) + 0.1], easeOut(u)), tg: [0, 1.25, hz(t) - 0.4], fov: 44 }) },
    // J: летит мусор: коробка, пакет, бутылка, шина — камера низко, ведёт коробку
    { t0: T_JUNK, t1: T_SCARY, f: (u, t) => { const bx = clamp(props[0].x0 + props[0].v * (t - props[0].t0), -6, 4); return { p: [lerp(5.5, 4.5, u), 0.7, ZJ() + 3.0], tg: [bx * 0.6 - 1, 0.45, ZJ() - 1.6], fov: 50, roll: 0.03, foc: 'box' }; } },
    // K: со спины, медленный наезд — у горизонта вращается стена-туча
    { t0: T_SCARY, t1: T_IF, f: (u, t) => ({ p: L3([0.55, 1.62, hz(t) + 3.4], [0.4, 1.6, hz(t) + 2.5], smooth(u)), tg: [TP.x * 0.4, 30, TP.z], fov: 44, foc: 'far' }) },
    // L: лицо — испуг (прямая склейка)
    { t0: T_IF, t1: T_TORN, f: (u) => { const h = headP(); return { p: [h.x + 0.3 - u * 0.08, h.y - 0.03, h.z - 1.25 + easeOut(u) * 0.35], tg: [h.x, h.y - 0.08, h.z], fov: 38, roll: -0.03 }; } },
    // M: воронка опускается из тучи и касается земли; камера отъезжает и поднимается
    { t0: T_TORN, t1: 12.1, f: (u, t) => ({ p: L3([1.4, 1.1, hz(t) + 3.0], [4.5, 3.2, hz(t) + 11], smoother(seg(u, 0, 1))), tg: L3([TP.x * 0.4, 48, TP.z], [TP.x * 0.5, 72, TP.z], u), fov: lerp(48, 40, u), roll: lerp(0.04, 0, u), foc: 'far' }) },
  ];
  const shotAt = (t) => SHOTS.find((s) => t >= s.t0 && t < s.t1) || SHOTS[SHOTS.length - 1];
  const whipAt = (t) => { for (const w of WHIPS) { const x = t - w.T; if (x >= -0.12 && x < 0) { const k = (x + 0.12) / 0.12; return { w, a: easeIn(k) * 0.75, spd: 0.75 * 3 * k * k / 0.12 }; }
      if (x >= 0 && x < 0.2) { const k = x / 0.2; return { w, a: -(1 - easeOut(k)) * 0.75, spd: 0.75 * 3 * (1 - k) * (1 - k) / 0.2 }; } } return null; };
  let focusMode = null;
  const setCam = (t) => { const s = shotAt(t); const u = (t - s.t0) / (s.t1 - s.t0); const c = s.f(u, t); focusMode = c.foc || null;
    const dr = 0.01 * Math.min(30, Math.hypot(c.p[0] - c.tg[0], c.p[1] - c.tg[1], c.p[2] - c.tg[2]));
    cam.position.set(c.p[0] + Math.sin(t * 1.1) * dr, c.p[1] + Math.sin(t * 1.5 + 1) * dr * 0.7, c.p[2]); cam.up.set(0, 1, 0); cam.lookAt(...c.tg); cam.fov = c.fov; cam.rotateZ(c.roll || 0);
    if (QS.get('cam')) { const q = QS.get('cam').split(',').map(Number); cam.position.set(q[0], q[1], q[2]); cam.lookAt(q[3], q[4], q[5]); cam.fov = q[6]; }
    // тряска: удар-стингер в начале, бег, касание земли; ветер — мелкая
    const ks = Math.exp(-t * 6) * 0.9 + (t > T_RUN && t < T_CUT ? 0.35 : 0) + (t > T_TOUCH ? Math.exp(-(t - T_TOUCH) * 3) * 0.8 : 0) + (t > T_WIND && t < T_SCARY ? 0.12 : 0) + boltK(t) * 0.2;
    if (ks > 0.01) { cam.rotateX(Math.sin(t * 71) * 0.012 * ks); cam.rotateY(Math.sin(t * 53 + 1) * 0.012 * ks); }
    const wh = whipAt(t); let vel = [0, 0], white = 0;
    if (wh) { const [dx, dy] = wh.w.d; cam.rotateY(-dx * wh.a); cam.rotateX(dy * wh.a); const m = Math.min(0.22, wh.spd / 30 / THREE.MathUtils.degToRad(c.fov) * 0.9); vel = [dx * m, dy * m * (W / H)]; white = 0.35 * Math.max(0, 1 - Math.abs(t - wh.w.T) / 0.09); }
    cam.updateProjectionMatrix(); return { vel, white }; };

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
  const grade = new ShaderPass(RealGrade); grade.uniforms.res.value.set(W, H); composer.addPass(grade);

  // ---------- HUD ----------
  class TornHUD extends HUDBase {
    constructor() { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: DURATION, subY: 0.7 }); }
    subtitles(t) { const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return; const k = easeOutBack(seg(t, p.t, p.t + 0.1), 2.2); const sc = 0.4 + 0.6 * k; const w = p.words[0];
      this.text(w.replace(/[.,!]+$/, ''), this.W / 2, this.H * this.subY, 84 * this.s, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc, stroke: 0.12 }); }
    plaque(str, ax, ay, bx, by, k) { this.callout(str, ax, ay, bx, by, k, { color: '#ffffff', textCol: '#111', size: 38 }); }
    stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
      if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
      g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
      g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
      g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore(); }
    timePlate(str, k) { if (k <= 0) return; const g = this.g, s = this.s; const S = 40 * s; g.save(); g.globalAlpha = clamp(k * 4); g.translate(lerp(-300 * s, 0, easeOut(clamp(k * 3))), 0); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 1.1;
      g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(48 * s, this.H * 0.085, w, S * 1.6, 14 * s); g.fill(); g.fillStyle = '#111'; g.textBaseline = 'middle'; g.fillText(str, 48 * s + S * 0.55, this.H * 0.085 + S * 0.82); g.restore(); }
    draw(t) { this.begin(); const P = (v) => this.proj(v, cam); const win = (a, b, f = 0.12) => seg(t, a, a + 0.15) * (1 - seg(t, b - f, b));
      // «огромный»: плашка на основании воронки
      if (t > T_HUGE + 0.12 && t < T_STILL) { const [x, y] = P(V(TP.x + 40, 30, TP.z)); this.plaque('ВЕТЕР ДО 300 КМ/Ч', x, y, x + 120 * this.s, y + 260 * this.s, seg(t, T_HUGE + 0.12, T_HUGE + 0.35)); }
      // «неподвижный»: на самом деле идёт прямо на вас
      if (t > T_STILL + 0.1 && t < T_TOR) { const [x, y] = P(V(TP.x + 30, 20, TP.z + 40)); this.plaque('ИДЁТ ПРЯМО НА ВАС', x, y, x + 40 * this.s, y + 330 * this.s, seg(t, T_STILL + 0.1, T_STILL + 0.3)); const [hx, hy] = P(V(0, 1, HZ)); this.ringWaves(hx, hy, t, seg(t, T_STILL + 0.15, T_STILL + 0.3)); }
      { const k = win(2.5, T_CUT, 0.06); this.stamp('БЕГИТЕ!', k, '#e8302a', 0.25, 150, -0.1); }
      this.timePlate('ЗА 10 МИНУТ ДО...', win(T_CUT + 0.08, T_SKY - 0.02, 0.15));
      if (t > 4.75 && t < T_WIND) { const [x, y] = P(V(-30, CLOUD_Y * 0.5, heroZ(t) - 300)); this.plaque('ГРОЗОВАЯ ТУЧА', x, y, x + 150 * this.s, y + 320 * this.s, seg(t, 4.75, 4.95) * (1 - seg(t, T_WIND - 0.1, T_WIND))); }
      if (t > 6.55 && t < T_JUNK) { const [x, y] = P(V(-1.2, 1.2, heroZ(t))); this.plaque('ВЕТЕР 60 КМ/Ч', x, y, x - 60 * this.s, y - 380 * this.s, seg(t, 6.55, 6.75) * (1 - seg(t, T_JUNK - 0.08, T_JUNK))); }
      if (t > 7.6 && t < T_SCARY) { const p = props[0]; p.g.updateMatrixWorld(); const [x, y] = P(p.g.position); this.ringWaves(x, y, t, seg(t, 7.6, 7.75) * (1 - seg(t, 7.9, T_SCARY))); }
      if (t > T_TOUCH + 0.1) { const k = win(T_TOUCH + 0.1, DURATION + 1); this.stamp('ТОРНАДО!', k, '#e8302a', 0.22, 140, -0.08); }
      this.subtitles(t); this.end(); }
  }
  const hud = new TornHUD();
  await Promise.all([realReady(), charactersReady(), modelReady()]);

  const fogClear = new THREE.Color(0xc4d0dc), fogStorm = new THREE.Color(0x4e5652), tmpC = new THREE.Color();
  return {
    render(t) {
      const st = storm(t), bk = boltK(t);
      placeHero(t); placeTufts(t); placeTornado(t, st); placeBolts(t); placeProps(t);
      const zc = heroZ(t); placeDust(t, zc); placeLitter(t, zc);
      for (const tr of trees) { const c = tr.userData.crown; const w = windK(t); c.rotation.z = -(0.03 + 0.1 * w) - Math.sin(t * (1.5 + 3 * w) + tr.position.z) * 0.04 * (0.3 + w); }
      SU.time.value = t; SU.storm.value = st; SU.flash.value = bk;
      // свет: солнце гаснет, небо темнеет, туман сгущается и зеленеет
      sun.position.set(-20, 30, zc + 18); sun.target.position.set(0, 0, zc); sun.intensity = lerp(2.6, 0.25, st) + bk * 1.5; sun.color.setHex(0xfff1dc).lerp(tmpC.setHex(0xb8c8c4), st);
      scene.backgroundIntensity = lerp(1.0, 0.22, st) + bk * 0.5; scene.environmentIntensity = lerp(1.0, 0.38, st) + bk * 0.8;
      scene.fog.color.copy(fogClear).lerp(fogStorm, st); scene.fog.near = lerp(80, 40, st); scene.fog.far = lerp(700, 520, st);
      const fx = setCam(t);
      // белая вспышка-облако на переходе во «время до»
      const cf = t < T_CUT ? smooth(seg(t, T_CUT - 0.15, T_CUT - 0.03)) : 1 - smooth(seg(t, T_CUT + 0.05, T_CUT + 0.2));
      whip.uniforms.cloud.value = cf; whip.uniforms.time.value = t; whip.uniforms.vel.value.set(...fx.vel); whip.uniforms.white.value = fx.white;
      grade.uniforms.time.value = t; grade.uniforms.flash.value = bk * 0.35 + (t < 0.12 ? 0.3 * (1 - t / 0.12) : 0);
      grade.uniforms.sat.value = lerp(1.04, 0.86, st); grade.uniforms.contrast.value = lerp(1.04, 1.12, st); grade.uniforms.tint.value.set(lerp(1, 0.94, st), lerp(1, 1.0, st), lerp(1, 0.96, st));
      grade.uniforms.vignette.value = lerp(0.22, 0.42, st) + (t > T_SCARY && t < T_TORN ? 0.12 : 0);
      grade.uniforms.fade.value = t > DURATION - 0.25 ? seg(t, DURATION - 0.25, DURATION) : 0;
      if (bokeh) { let d; if (focusMode === 'far') d = 60; else if (focusMode === 'box') d = cam.position.distanceTo(props[0].g.position); else { hero.updateMatrixWorld(true); const hp = V(0, 0, 0); (bHead || hero).localToWorld(hp); d = cam.position.distanceTo(hp); }
        bokeh.uniforms.focus.value = d; bokeh.uniforms.aperture.value = d < 2.5 ? 0.0006 : 0.0003; }
      composer.render(); hud.draw(t);
    },
  };
}
