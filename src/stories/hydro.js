// «Гидроэлектростанция» (стиль 3 — кинореализм). Камера — планы-пролёты (эталон house_test.js): 4 плана, 3 мягких растворения.
//   A 0–9.75   макро вертушки на парапете плотины → непрерывный отъезд, раскрывающий плотину и водосброс (хук)
//   B 9.75–33  разрез: вода копится и давит → заслонка → струя по водоводу → турбина → вал → генератор (магнит, катушка, ток)
//   D 33–38.3  трансформатор с трафаретом «ПОДПИШИСЬ» → импульсы по проводам → розетка на веранде
//   E 38.3–end вода выходит из станции и течёт дальше по реке → веранда: телефон заряжается, рядом крутится вертушка
// Озвучка — audio/hydro_voice.mp3 (46.5 с), слова — frames/hydro_words.json.
// Рендер: node render.js video --story stories/hydro --from 0 --to 48.5 --w 1080 --h 1920 --q final --workers 4 --audio frames/hydro_mix.wav --out renders/hydro_1080x1920.mp4
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov" (своя камера), "cut=1" (разрез), nodof=1, noao=1
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, rng, hash, canvasTex } from '../lib.js';
import { HUDBase } from '../hud2d.js';
import { realEnv, pbr, realReady, makeRealTree, realHouse, RealGrade, smoothCamera, makeDissolve, renderShots } from '../real.js';
import { makeHouse } from './tornado_models.js';
import { loadModel, modelReady } from '../models.js';

export const DURATION = 48.5;
const QS = new URLSearchParams(location.search);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// ---------------- озвучка ----------------
const WORDS = [[0.0, 'Знаете,'], [0.64, 'что'], [0.88, 'общего'], [1.28, 'между'], [1.56, 'детской'], [2.02, 'вертушкой'], [2.64, 'и'], [3.06, 'огромной'], [3.58, 'гидроэлектростанцией?'], [5.1, 'Всё.'],
  [5.68, 'Чтобы'], [5.92, 'добыть'], [6.26, 'электричество,'], [7.2, 'реку'], [7.38, 'перегораживают'], [8.1, 'бетонной'], [8.68, 'стеной —'], [9.2, 'плотиной.'],
  [9.94, 'Вода'], [10.2, 'копится,'], [10.92, 'поднимается'], [11.44, 'вверх'], [11.9, 'и'], [12.08, 'с'], [12.16, 'чудовищной'], [13.0, 'силой'], [13.3, 'давит'], [13.68, 'вниз,'], [14.2, 'словно'], [14.48, 'сжатая'], [14.98, 'пружина.'],
  [15.68, 'Внизу'], [16.1, 'стены'], [16.42, 'открывают'], [17.0, 'заслонку.'], [17.84, 'Мощная'], [18.3, 'струя'], [18.7, 'бьёт'], [19.04, 'по'], [19.22, 'лопастям'], [19.66, 'турбины —'],
  [20.34, 'по'], [20.5, 'сути,'], [20.84, 'гигантского'], [21.48, 'железного'], [22.02, 'вентилятора,'], [22.86, 'который'], [23.0, 'крутит'], [23.38, 'не'], [23.58, 'воздух,'], [24.12, 'а'], [24.28, 'поток.'],
  [24.7, 'Турбина'], [25.22, 'вращает'], [25.7, 'генератор,'], [26.54, 'внутри'], [26.64, 'которого'], [27.16, 'огромный'], [27.78, 'магнит'], [28.2, 'крутится'], [28.64, 'в'], [28.76, 'катушке'], [29.24, 'медных'], [29.66, 'проводов.'],
  [30.18, 'По'], [30.24, 'законам'], [30.64, 'физики'], [31.26, 'это'], [31.36, 'мгновенно'], [32.02, 'рождает'], [32.6, 'ток.'],
  [33.08, 'Дальше'], [33.42, 'не'], [33.64, 'забудь'], [33.94, 'подписаться'], [34.5, 'на'], [34.7, 'канал.'],
  [35.12, 'Электричество'], [35.72, 'по'], [35.94, 'проводам'], [36.34, 'летит'], [36.82, 'прямо'], [37.14, 'в'], [37.44, 'вашу'], [37.68, 'розетку.'],
  [38.4, 'Вода'], [38.66, 'не'], [38.88, 'сгорает'], [39.36, 'и'], [39.54, 'не'], [39.68, 'дымит —'], [40.18, 'она'], [40.4, 'просто'], [40.8, 'толкнула'], [41.32, 'колесо'], [41.82, 'и'], [42.0, 'потекла'], [42.42, 'дальше.'],
  [43.02, 'Так'], [43.28, 'обычная'], [43.8, 'гравитация'], [44.48, 'и'], [44.7, 'река'], [45.1, 'заряжают'], [45.7, 'ваш'], [45.88, 'телефон.'], [46.5, '']];
const KEY = new Set(['вертушкой', 'гидроэлектростанцией?', 'Всё.', 'электричество,', 'реку', 'плотиной.', 'копится,', 'вверх', 'чудовищной', 'силой', 'пружина.', 'заслонку.', 'струя', 'турбины —',
  'вентилятора,', 'поток.', 'генератор,', 'магнит', 'катушке', 'медных', 'ток.', 'подписаться', 'Электричество', 'розетку.', 'сгорает', 'дымит —', 'колесо', 'гравитация', 'река', 'телефон.']);

// ---------------- таймлайн ----------------
const T_B = 9.75, T_D = 33.0, T_E = 38.3;                  // стыки планов (растворение 0.7 с)
const T_RISE0 = 9.9, T_RISE1 = 12.0;                        // вода поднимается
const T_PRESS = 12.16, T_SPRING = 14.2;
const T_GATE0 = 16.42, T_GATE1 = 17.1, T_JET1 = 18.7;      // заслонка, струя доходит до турбины
const T_GEN = 25.7, T_MAG = 27.78, T_COIL = 28.76, T_CUR = 31.3, T_TOK = 32.6;
const T_PULSE = 35.0, T_SOCKET = 37.68;
const WL0 = 28, WL = 41;                                    // уровень водохранилища: начало разреза → полный
const wlAt = (t, cut) => (cut ? lerp(WL0, WL, smoother(seg(t, T_RISE0, T_RISE1))) : WL);
// вращение турбины и ротора (угол = интеграл скорости, детерминированно)
const OMEGA = 1.9;
const spinAngle = (t) => { const t0 = T_JET1 - 0.05, D = 1.6; if (t < t0) return 0; const u = (t - t0) / D; return u < 1 ? OMEGA * D * u * u * u / 3 : OMEGA * (D / 3 + (t - t0 - D)); };

// ---------------- геометрия ГЭС (река течёт вдоль +z; ось x поперёк долины) ----------------
// профиль плотины (z, y): верховая грань z=-22, гребень y=44 (z -22…-13), низовая грань до подошвы z=17; основание y=-12
const CREST = 44, Z_UP = -22, Z_CR = -13, Z_TOE = 17, Y_BASE = -12;
const faceY = (z) => CREST * (Z_TOE - z) / (Z_TOE - Z_CR);            // низовая грань
// водовод: прямая от водоприёмника к спиральной камере
const P_IN = V(0, 12, Z_UP - 0.6), P_OUT = V(0, -5, 21.2), PIPE_R = 2.2;
const pipeY = (z) => P_IN.y + (P_OUT.y - P_IN.y) * (z - P_IN.z) / (P_OUT.z - P_IN.z);
const PIPE_RV = PIPE_R / Math.cos(Math.atan2(P_IN.y - P_OUT.y, P_OUT.z - P_IN.z)); // вертикальная полутолщина
const TURB = V(0, -5, 25.2);                                           // ось турбины и генератора
const SPILL = [16, 30];                                                // водосброс (x)
const PH = { x0: -14, x1: 14, z0: 17, z1: 34, h: 22 };               // машинный зал
const GEN_Y = 0.6;                                                     // низ статора генератора
// дом на левом берегу, веранда к реке
const HOUSE = V(-29.5, 0, 70), PORCH_X = -26.0;
const TH = 0.549, TABLE = V(-23.9, 0.35, 70.4), SOCKET = V(PORCH_X + 0.03, 0.95, 69.0);
const XF = V(-20.0, 0, 27.5);                                         // трансформатор
const TOWER = V(-24.0, 0, 47.5), POLE = V(-22.8, 0, 62.5);

// рельеф долины
function riverEdges(z) { const R = z < 60 ? 30 : z > 90 ? 14 : lerp(30, 14, smooth((z - 60) / 30)); return [-14, R]; }
function bedY(z) { if (z < 34) return -4; if (z < 60) return -10.5; if (z < 80) return lerp(-10.5, -4, smooth((z - 60) / 20)); return -4; }
function terrainH(x, z) {
  const w0 = 30 + 0.12 * Math.max(0, z - 30);
  const d = Math.max(0, Math.abs(x) - w0);
  let h = 82 * (1 - Math.exp(-(d * d) * 0.05 / 82));
  const n = Math.sin(x * 0.11 + z * 0.07) * Math.cos(z * 0.09 - x * 0.05) + 0.5 * Math.sin(x * 0.31 - z * 0.23) * Math.sin(z * 0.27 + x * 0.13);
  h += n * (0.25 + Math.min(1, d / 15) * 3.5);
  // речное русло ниже плотины (и в водохранилище)
  const [L, R] = riverEdges(z);
  if (z > Z_TOE - 0.5 || z < Z_UP) {
    const inside = Math.min(x - L, R - x); // >0 — в русле
    const k = smooth((inside + 3) / 4.5);
    const bed = z > Z_TOE ? bedY(z) : -4;
    h = lerp(h, bed, k);
  }
  // площадка у дома и у трансформатора — ровная
  const flat = (cx, cz, r) => { const q = Math.hypot(x - cx, z - cz); return 1 - smooth((q - r) / 6); };
  h = lerp(h, 0.02, Math.max(flat(HOUSE.x + 1.5, HOUSE.z, 9), flat(XF.x - 1, XF.z, 6), flat(-20, 40, 7)));
  return h;
}

export async function init(renderer, W, H) {
  const scene = new THREE.Scene();
  await realEnv(renderer, scene, { bg: 'sky_partly_cloudy_2k.hdr', bgIntensity: 1.0, exposure: 1.0 });
  renderer.localClippingEnabled = true;
  scene.fog = new THREE.Fog(0xc4d0dc, 260, 1800);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.03, 5000);
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun); scene.add(sun.target);
  const SUN_DIR = V(-0.55, 0.72, 0.42).normalize();
  const CLIP = [];                                   // общий список плоскостей разреза (мутируется: [] или [cutPlane])
  const cutPlane = new THREE.Plane(V(1, 0, 0), 0.02); // оставляет x >= -0.02 (камера разреза смотрит с −x, вода течёт слева направо)
  const clipMats = new Set(); const clipM = (m) => { m.clippingPlanes = CLIP; m.clipShadows = true; clipMats.add(m); return m; };
  const hideInCut = []; const onlyInCut = [];

  // ---------- текстуры и материалы ----------
  const concM = clipM(pbr('concrete_floor_worn_001', [1 / 7, 1 / 7], { color: 0xd6d2ca, normalScale: 1.1 }));
  const concCutM = clipM(pbr('concrete_floor_worn_001', [1 / 5, 1 / 5], { color: 0xe2d6bf, normalScale: 0.7 })); // срез бетона — чуть теплее
  const concDarkM = clipM(pbr('concrete_floor_worn_001', [1 / 4, 1 / 4], { color: 0x9c9890 }));
  const asphM = pbr('asphalt_02', [1 / 5, 1 / 5], { color: 0x8a8a8a });
  const dirtM = pbr('forest_ground_04', [1 / 5, 1 / 5], { color: 0xb09070, normalScale: 1.2 });
  const plankM = pbr('weathered_brown_planks', [1 / 2, 1 / 2], { color: 0xd8c0a0 });
  const steelM = clipM(new THREE.MeshStandardMaterial({ color: 0x8c949c, roughness: 0.38, metalness: 0.85, side: THREE.DoubleSide }));
  const paintM = clipM(new THREE.MeshStandardMaterial({ color: 0x3f6f8c, roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide }));   // крашеная сталь (кожухи)
  const yellowM = clipM(new THREE.MeshStandardMaterial({ color: 0xe8b020, roughness: 0.5, metalness: 0.3 }));
  const railM = new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.45, metalness: 0.7 });
  const copperM = new THREE.MeshStandardMaterial({ color: 0xd07a3a, roughness: 0.32, metalness: 0.9, emissive: 0xff9a30, emissiveIntensity: 0 });
  const copperClipM = clipM(copperM.clone());
  const runnerM = new THREE.MeshStandardMaterial({ color: 0xb8c0c6, roughness: 0.22, metalness: 0.95 });
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0x24343c, roughness: 0.06, metalness: 0.1, reflectivity: 0.7, envMapIntensity: 1.5 });

  // нормаль-карта воды (тайлится): сумма синусов с целыми частотами
  const waterNor = (() => { const S = 256; const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); const img = g.createImageData(S, S); const r = rng(21);
    const waves = []; for (let i = 0; i < 22; i++) waves.push([Math.round((r() - 0.5) * 18) || 1, Math.round((r() - 0.5) * 18) || 2, r() * 6.28, 1 / (1 + i * 0.35)]);
    const hgt = (x, y) => waves.reduce((s, [a, b, p, A]) => s + A * Math.sin(2 * Math.PI * (a * x + b * y) / S + p), 0);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const dx = hgt(x + 1, y) - hgt(x - 1, y), dy = hgt(x, y + 1) - hgt(x, y - 1); const n = V(-dx * 0.9, -dy * 0.9, 1).normalize(); const i = (y * S + x) * 4;
      img.data[i] = (n.x * 0.5 + 0.5) * 255; img.data[i + 1] = (n.y * 0.5 + 0.5) * 255; img.data[i + 2] = (n.z * 0.5 + 0.5) * 255; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const mkWater = (rep, col = 0x2b5d68) => { const n = waterNor.clone(); n.needsUpdate = true; n.repeat.set(rep[0], rep[1]);
    const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.07, metalness: 0.15, normalMap: n, envMapIntensity: 1.25 }); m.normalScale.set(0.55, 0.55); return m; };
  const resWaterM = clipM(mkWater([90, 160], 0x1c7a94));
  const riverWaterM = clipM(mkWater([40, 90], 0x1f88a2));

  // пена/поток: текстуры с полосами
  const foamT = canvasTex(256, 512, (g, w, h) => { g.fillStyle = 'rgba(214,232,240,0.86)'; g.fillRect(0, 0, w, h); const r = rng(41);
    for (let i = 0; i < 520; i++) { const x = r() * w, y = r() * h, L = 30 + r() * 160; const a = 0.15 + r() * 0.5; g.strokeStyle = r() < 0.6 ? `rgba(255,255,255,${a})` : `rgba(90,140,165,${a * 0.6})`; g.lineWidth = 1 + r() * 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 8, y + L); g.stroke(); } }, [1, 1]);
  foamT.wrapS = foamT.wrapT = THREE.RepeatWrapping;
  const streakT = canvasTex(512, 128, (g, w, h) => { g.fillStyle = 'rgb(40,120,165)'; g.fillRect(0, 0, w, h); const r = rng(43);
    for (let i = 0; i < 380; i++) { const x = r() * w, y = r() * h, L = 30 + r() * 140; g.strokeStyle = r() < 0.55 ? `rgba(225,245,255,${0.2 + r() * 0.5})` : `rgba(10,60,100,${0.2 + r() * 0.3})`; g.lineWidth = 1 + r() * 3.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + L, y + (r() - 0.5) * 6); g.stroke(); } }, [1, 1]);
  streakT.wrapS = streakT.wrapT = THREE.RepeatWrapping;
  const flowMat = (rep) => { const t = streakT.clone(); t.needsUpdate = true; t.repeat.set(rep, 3); return clipM(new THREE.MeshStandardMaterial({ map: t, roughness: 0.15, metalness: 0.1, side: THREE.DoubleSide, emissive: 0x0a3550, emissiveIntensity: 0.6 })); };

  // ---------- рельеф ----------
  const TW = 340, TD = 760, TZ = -60; // x -170…170, z -440…320
  const tg = new THREE.PlaneGeometry(TW, TD, 300, 380); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, TZ);
  { const p = tg.attributes.position; const rk = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, terrainH(x, z)); }
    tg.computeVertexNormals(); const nn = tg.attributes.normal;
    for (let i = 0; i < p.count; i++) { const ny = nn.getY(i), y = p.getY(i); const steep = smooth((0.93 - ny) / 0.25); const wet = 1 - smooth((y + 0.2) / 1.4); rk[i] = Math.max(steep, wet * 0.85); }
    tg.setAttribute('rk', new THREE.BufferAttribute(rk, 1)); }
  const grassM = clipM(pbr('leafy_grass', [TW / 4.5, TD / 4.5], { normalScale: 1.4, color: 0x8fdc62 }));
  const rockMap = pbr('forest_ground_04', [1, 1]).map;
  const terrU = { uCut: { value: 0 }, uWL: { value: WL } };
  grassM.onBeforeCompile = (sh) => { sh.uniforms.rockMap = { value: rockMap }; sh.uniforms.uCut = terrU.uCut; sh.uniforms.uWL = terrU.uWL;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float rk; varying float vRk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRk = rk;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D rockMap; varying float vRk;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 rc = texture2D(rockMap, vMapUv * 0.55).rgb * vec3(0.95, 0.85, 0.74); float rv = texture2D(rockMap, vMapUv * 0.13).g; diffuseColor.rgb = mix(diffuseColor.rgb, rc * (0.75 + 0.5 * rv), clamp(vRk, 0.0, 1.0)); }')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (vWP.x > PHX0 && vWP.x < PHX1 && vWP.z > PHZ0 && vWP.z < PHZ1) discard; if (abs(vWP.x) < 77.0 && vWP.z > DZ0 && vWP.z < DZ1 && vWP.y < (vWP.z < ZCR ? CRY : CRY * (DZ1 - vWP.z) / (DZ1 - ZCR)) - 0.4) discard; if (uCut > 0.5 && vWP.x < 3.7 && ((vWP.z < DZ0 && vWP.y < uWL) || (vWP.z > DZ1 && vWP.y < -0.9))) discard;').replace('varying float vRk;', 'varying float vRk; varying vec3 vWP; const float PHX0 = ' + (PH.x0 + 0.5).toFixed(2) + ', PHX1 = ' + (PH.x1 - 0.5).toFixed(2) + ', PHZ0 = ' + (PH.z0 + 0.5).toFixed(2) + ', PHZ1 = ' + (PH.z1 - 0.5).toFixed(2) + ', DZ0 = ' + (Z_UP + 0.3).toFixed(2) + ', DZ1 = ' + (Z_TOE - 0.3).toFixed(2) + ', ZCR = ' + Z_CR.toFixed(2) + ', CRY = ' + CREST.toFixed(2) + '; uniform float uCut, uWL;');
    sh.vertexShader = sh.vertexShader.replace('varying float vRk;', 'varying float vRk; varying vec3 vWP;').replace('vRk = rk;', 'vRk = rk; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;'); };
  grassM.customProgramCacheKey = () => 'terrainRock';
  const terrain = new THREE.Mesh(tg, grassM); terrain.receiveShadow = true; scene.add(terrain);
  // дальние холмы
  { const hm = pbr('leafy_grass', [60, 30], { color: 0x7aa060 }); const r = rng(9); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + r() * 0.3, d = 520 + r() * 260; const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), hm); hl.scale.set(200 + r() * 160, 60 + r() * 60, 150 + r() * 100); hl.position.set(Math.cos(a) * d, -2, Math.sin(a) * d); scene.add(hl); hideInCut.push(hl); } }

  // ---------- вода ----------
  const resWater = new THREE.Mesh(new THREE.PlaneGeometry(TW, 420, 34, 42), resWaterM); resWater.rotation.x = -Math.PI / 2; resWater.position.set(0, WL, Z_UP - 210 + 0.05); resWater.receiveShadow = true; scene.add(resWater);
  const riverGeo = mergeGeometries([new THREE.PlaneGeometry(120, 290, 24, 58).translate(0, -(PH.z1 + 145), 0), new THREE.PlaneGeometry(46, PH.z1 - Z_TOE + 0.6, 8, 4).translate(14 + 23, -(Z_TOE - 0.6 + (PH.z1 - Z_TOE + 0.6) / 2), 0)]);
  const river = new THREE.Mesh(riverGeo, riverWaterM); river.rotation.x = -Math.PI / 2; river.position.y = -1; river.receiveShadow = true; scene.add(river);
  // срезы воды (видны только в разрезе): градиент глубины, лучи и пузырьки
  const NOISE = `float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }`;
  const secWaterMat = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { wl: { value: WL }, time: { value: 0 }, press: { value: 0 } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float wl, time, press; varying vec3 vW; ${NOISE}
      void main(){ float d = wl - vW.y; if (d < 0.0) discard;
        vec3 top = vec3(0.08, 0.58, 0.78), deep = vec3(0.01, 0.16, 0.38); vec3 c = mix(top, deep, smoothstep(0.0, 34.0, d));
        float ray = vn(vec2(vW.z * 0.12 + vW.y * 0.05, time * 0.25)); c += vec3(0.05, 0.10, 0.11) * ray * exp(-d * 0.08);
        float cau = vn(vec2(vW.z * 0.9, vW.y * 0.9 + time * 0.8)); c += vec3(0.03, 0.05, 0.05) * smoothstep(0.7, 0.95, cau) * exp(-d * 0.15);
        float b = hs(floor(vec2(vW.z * 3.0, vW.y * 3.0 + time * 4.0))); c += vec3(0.25) * step(0.996, b) * (1.0 - smoothstep(0.0, 40.0, d));
        c = mix(c, c * vec3(1.25, 0.9, 0.85), press * smoothstep(5.0, 40.0, d) * 0.5);
        c *= 1.0 - 0.12 * smoothstep(0.0, 0.35, 0.35 - d); // тонкая светлая кромка у поверхности
        gl_FragColor = vec4(c, 1.0); }` });
  const resSec = new THREE.Mesh(new THREE.PlaneGeometry(420, 60).rotateY(Math.PI / 2), secWaterMat()); resSec.position.set(3.4, -12 + 30, Z_UP - 210); scene.add(resSec); onlyInCut.push(resSec);
  const dnSec = new THREE.Mesh(new THREE.PlaneGeometry(300, 16).rotateY(Math.PI / 2), secWaterMat()); dnSec.material.uniforms.wl.value = -1; dnSec.position.set(3.0, -9, PH.z1 + 150); scene.add(dnSec); onlyInCut.push(dnSec);
  // срез грунта (x = 0)
  { const pts = [[-440, -4], [Z_UP, -4], [Z_UP, Y_BASE], [Z_TOE, Y_BASE], [Z_TOE, -13], [PH.z1, -13], [PH.z1, -10.5], [60, -10.5], [70, -7], [80, -4]]; for (let z = 84; z <= 320; z += 4) pts.push([z, Math.max(-4, terrainH(0, z) - 0.05)]); pts.push([320, -40], [-440, -40]);
    const s = new THREE.Shape(); s.moveTo(-pts[0][0], pts[0][1]); for (const [z, y] of pts.slice(1)) s.lineTo(-z, y); s.closePath();
    const soilT = canvasTex(512, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6a5038'); gr.addColorStop(0.3, '#5a4434'); gr.addColorStop(1, '#3a2e26'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const r = rng(5);
      for (let i = 0; i < 1600; i++) { const v = 60 + r() * 90; g.fillStyle = `rgba(${v},${v * 0.85},${v * 0.7},${0.25 + r() * 0.4})`; const q = 2 + r() * 9; g.beginPath(); g.ellipse(r() * w, r() * h, q, q * (0.5 + r() * 0.5), r() * 3, 0, 7); g.fill(); } });
    soilT.wrapS = soilT.wrapT = THREE.RepeatWrapping;
    const sg = new THREE.ShapeGeometry(s); { const p = sg.attributes.position, uv = sg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 14, p.getY(i) / 14); } sg.rotateY(Math.PI / 2);
    const soil = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: soilT, roughness: 1, color: 0xd0c0b0, side: THREE.DoubleSide })); soil.position.x = -0.012; soil.receiveShadow = true; scene.add(soil); onlyInCut.push(soil); }

  // ---------- плотина ----------
  // профиль (z, y) → ExtrudeGeometry вдоль x. Шейп в координатах (−z, y), поворот y = +π/2: локальная z → мировая x.
  const extrudeX = (pts, x0, x1, mats, holes = []) => { const s = new THREE.Shape(); s.moveTo(-pts[0][0], pts[0][1]); for (const [z, y] of pts.slice(1)) s.lineTo(-z, y); s.closePath();
    for (const h of holes) { const p = new THREE.Path(); p.moveTo(-h[0][0], h[0][1]); for (const [z, y] of h.slice(1)) p.lineTo(-z, y); p.closePath(); s.holes.push(p); }
    const g = new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false, steps: 1 }); const m = new THREE.Mesh(g, mats); m.rotation.y = Math.PI / 2; m.position.x = x0; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const topY = (z) => pipeY(z) + PIPE_RV, botY = (z) => pipeY(z) - PIPE_RV;
  const DAM_UP = [[Z_UP, topY(Z_UP)], [Z_UP, CREST], [Z_CR, CREST], [Z_TOE, 0], [Z_TOE, topY(Z_TOE)]];           // над водоводом
  const DAM_LO = [[Z_UP, Y_BASE], [Z_TOE, Y_BASE], [Z_TOE, botY(Z_TOE)], [Z_UP, botY(Z_UP)]];                   // под водоводом
  const DAM_FULL = [[Z_UP, Y_BASE], [Z_TOE, Y_BASE], [Z_TOE, 0], [Z_CR, CREST], [Z_UP, CREST]];
  const DAM_SPILL = [[Z_UP, Y_BASE], [Z_TOE, Y_BASE], [Z_TOE, 0], [-10.6, 37.6], [-12.4, 39.7], [-14.6, 40.4], [Z_UP, 40.4]];
  // срез: только цветовая карта бетона + штриховка (PBR normal/rough на торцах ExtrudeGeometry дают тёмный срез)
  const cutT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#d9cfbd'; g.fillRect(0, 0, w, h); const r = rng(17);
    for (let i = 0; i < 2200; i++) { const v = 150 + r() * 90; g.fillStyle = `rgba(${v},${v * 0.96},${v * 0.9},${0.2 + r() * 0.35})`; const q = 1 + r() * 4; g.beginPath(); g.arc(r() * w, r() * h, q, 0, 7); g.fill(); }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(90,85,78,${0.25 + r() * 0.3})`; const q = 2 + r() * 6; g.beginPath(); g.ellipse(r() * w, r() * h, q, q * 0.7, r() * 3, 0, 7); g.fill(); } }, [1, 1]);
  cutT.wrapS = cutT.wrapT = THREE.RepeatWrapping; cutT.repeat.set(1 / 6, 1 / 6);
  const capM = clipM(new THREE.MeshStandardMaterial({ map: cutT, roughness: 0.92, side: THREE.DoubleSide }));
  const damMats = [capM, concM];
  const damL = [extrudeX(DAM_UP, -3.2, 0, damMats), extrudeX(DAM_LO, -3.2, 0, damMats), extrudeX(DAM_FULL, -78, -3.2, damMats)];
  const damR = [extrudeX(DAM_UP, 0, 3.2, damMats), extrudeX(DAM_LO, 0, 3.2, damMats), extrudeX(DAM_FULL, 3.2, SPILL[0], damMats), extrudeX(DAM_SPILL, SPILL[0], SPILL[1], damMats), extrudeX(DAM_FULL, SPILL[1], 78, damMats)];
  hideInCut.push(...damL);
  // водовод внутри плотины проходит при |x| < 3.2 — справа от него сплошная плотина (только снаружи), слева — пазы в профиле
  // гребень: асфальт, парапеты, фонари, мост над водосбросом
  const crestG = []; { const road = new THREE.Mesh(new THREE.BoxGeometry(156, 0.12, Z_CR - Z_UP - 1.4), asphM); road.position.set(0, CREST + 0.06, (Z_UP + Z_CR) / 2); road.receiveShadow = true; scene.add(road); crestG.push(road);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(SPILL[1] - SPILL[0], 0.7, Z_CR - Z_UP), concM); deck.position.set((SPILL[0] + SPILL[1]) / 2, CREST - 0.35, (Z_UP + Z_CR) / 2); deck.castShadow = true; scene.add(deck); crestG.push(deck);
    for (let i = 0; i < 4; i++) { const x = lerp(SPILL[0], SPILL[1], i / 3); const pier = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.2, Z_CR - Z_UP + 2.5), concM); pier.position.set(x, CREST - 2.4, (Z_UP + Z_CR) / 2 - 1); pier.castShadow = true; scene.add(pier); crestG.push(pier); }
    const curbM = concM; for (const z of [Z_UP + 0.35, Z_CR - 0.35]) { const c = new THREE.Mesh(new THREE.BoxGeometry(156, 0.35, 0.7), curbM); c.position.set(0, CREST + 0.17, z); scene.add(c); crestG.push(c); }
    // перила (инстансы)
    const posts = []; for (let x = -76; x <= 76; x += 2.4) for (const z of [Z_UP + 0.35, Z_CR - 0.35]) posts.push([x, z]);
    const pim = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 8), railM, posts.length); posts.forEach(([x, z], i) => pim.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, CREST + 0.35 + 0.55, z))); pim.castShadow = true; scene.add(pim); crestG.push(pim);
    for (const z of [Z_UP + 0.35, Z_CR - 0.35]) for (const y of [0.55, 1.05]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 152, 8).rotateZ(Math.PI / 2), railM); r.position.set(0, CREST + 0.35 + y, z); r.castShadow = true; scene.add(r); crestG.push(r); } }
  // швы-блоки на низовой грани (вертикальные полосы вдоль откоса)
  { const sl = Math.hypot(Z_TOE - Z_CR, CREST); const ang = Math.atan2(CREST, Z_TOE - Z_CR); const jm = new THREE.MeshStandardMaterial({ color: 0x55524c, roughness: 1 });
    for (let x = -72; x <= 72; x += 12) { if (x > SPILL[0] - 1 && x < SPILL[1] + 1) continue; const j = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, sl), jm); j.position.set(x, CREST / 2 + 0.03, (Z_CR + Z_TOE) / 2); j.rotation.x = ang; scene.add(j); (x < 0 ? hideInCut : hideInCut).push(j); }
    for (let k = 1; k < 4; k++) { const y = CREST * k / 4; const z = Z_TOE - (Z_TOE - Z_CR) * k / 4; const h = new THREE.Mesh(new THREE.BoxGeometry(150, 0.04, 0.16), jm); h.position.set(0, y + 0.02, z + 0.02); h.rotation.x = ang; scene.add(h); hideInCut.push(h); } }
  // разрез: гребень слева от плоскости режем материалами
  for (const m of [asphM, railM]) clipM(m);
  // ворота водосброса (поднятые сегментные затворы) и вода через водосброс
  const spillRibbon = (pts, x0, x1, off, speedK = 1) => { // лента по профилю (z, y), v — ~ корень из длины (ускорение потока)
    const P = []; for (let i = 0; i < pts.length - 1; i++) { const [z0, y0] = pts[i], [z1, y1] = pts[i + 1]; const n = Math.max(2, Math.ceil(Math.hypot(z1 - z0, y1 - y0) / 1.2)); for (let k = 0; k < n; k++) P.push([lerp(z0, z1, k / n), lerp(y0, y1, k / n)]); } P.push(pts[pts.length - 1]);
    const pos = [], uv = [], idx = []; let s = 0; const nx = 6;
    P.forEach(([z, y], i) => { const [za, ya] = P[Math.max(0, i - 1)], [zb, yb] = P[Math.min(P.length - 1, i + 1)]; const tz = zb - za, ty = yb - ya, L = Math.hypot(tz, ty) || 1; const nz = -ty / L, ny = tz / L;
      if (i > 0) s += Math.hypot(z - P[i - 1][0], y - P[i - 1][1]);
      for (let j = 0; j <= nx; j++) { const x = lerp(x0, x1, j / nx); pos.push(x, y + ny * off, z + nz * off); uv.push(j / nx * (x1 - x0) / 7, Math.sqrt(s + 4) * 1.4 * speedK); } });
    for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < nx; j++) { const a = i * (nx + 1) + j, b = a + nx + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const SPILL_PATH = [[-32, WL + 0.05], [-16, WL - 0.15], [-13.8, 40.95], [-12.2, 40.2], [-10.4, 38.1], [Z_TOE - 1.0, 1.3], [Z_TOE + 1.5, -0.4], [Z_TOE + 7, -0.95]];
  const spillMats = [0, 1].map((k) => { const t = foamT.clone(); t.needsUpdate = true; t.repeat.set(1, 0.5); return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.35, metalness: 0.05, side: THREE.DoubleSide, depthWrite: k === 0, opacity: k ? 0.7 : 0.97, emissive: 0x405a66, emissiveIntensity: 0.35 }); });
  const spillA = new THREE.Mesh(spillRibbon(SPILL_PATH, SPILL[0] + 0.6, SPILL[1] - 0.6, 0.55), spillMats[0]); spillA.receiveShadow = true; scene.add(spillA);
  const spillB = new THREE.Mesh(spillRibbon(SPILL_PATH, SPILL[0] + 0.5, SPILL[1] - 0.5, 0.95, 1.13), spillMats[1]); scene.add(spillB);
  hideInCut.push(spillA, spillB);
  // пена на реке ниже водосброса и у выхода из станции
  const foamPlane = (x, z, w, d, rep) => { const t = foamT.clone(); t.needsUpdate = true; t.repeat.set(rep[0], rep[1]); const al = canvasTex(128, 256, (g, W2, H2) => { const gr = g.createRadialGradient(W2 / 2, H2 * 0.2, 4, W2 / 2, H2 * 0.4, H2 * 0.75); gr.addColorStop(0, '#fff'); gr.addColorStop(0.5, '#888'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, W2, H2); const hz = g.createLinearGradient(0, 0, W2, 0); hz.addColorStop(0, 'rgba(0,0,0,1)'); hz.addColorStop(0.3, 'rgba(0,0,0,0)'); hz.addColorStop(0.7, 'rgba(0,0,0,0)'); hz.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = hz; g.fillRect(0, 0, W2, H2); const vz = g.createLinearGradient(0, 0, 0, H2); vz.addColorStop(0.75, 'rgba(0,0,0,0)'); vz.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = vz; g.fillRect(0, 0, W2, H2); }, [1, 1], false);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: t, alphaMap: al, transparent: true, depthWrite: false, roughness: 0.4 })); m.rotation.x = -Math.PI / 2; m.position.set(x, -0.93, z + d / 2); scene.add(m); return m; };
  const foamSpill = foamPlane(23, Z_TOE + 1, 18, 60, [2, 4]); const foamOut = foamPlane(0, PH.z1 + 0.2, 20, 26, [2, 2]); foamOut.material.opacity = 0.45; foamOut.material.color.setHex(0xc8e4ee);
  foamOut.material = foamOut.material.clone(); clipM(foamOut.material); hideInCut.push(foamSpill);

  // ---------- водовод, заслонка, спиральная камера, турбина, отсасывающая труба ----------
  const CASE_R0 = 5.0, CASE_R1 = 4.3, CASE_TR = 1.3; // спираль: радиус витка (начало → конец) и трубы — не задевает лопатки (r ≤ 2.9)
  const pipeEnd = V(0, pipeY(16.6), 16.6); const pipeDir = P_OUT.clone().sub(P_IN).normalize(); const RED_L = 1.9; const redEnd = pipeEnd.clone().addScaledVector(pipeDir, RED_L);
  const pipeStart = V(0, pipeY(Z_UP - 0.1), Z_UP - 0.1); // водовод начинается на напорной грани (вход закрывает щит)
  const pipeCurve = new THREE.LineCurve3(pipeStart, pipeEnd);
  const pipe = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 40, PIPE_R, 32, false), steelM); pipe.castShadow = pipe.receiveShadow = true; scene.add(pipe);
  // толщина стенок труб в разрезе: внутренняя труба + торцы (полосы/кольца) в плоскости разреза x = 0
  const cutSteelM = new THREE.MeshStandardMaterial({ color: 0xc4cacf, roughness: 0.32, metalness: 0.75, side: THREE.DoubleSide });
  const cutPaintM = new THREE.MeshStandardMaterial({ color: 0x5f8eab, roughness: 0.45, metalness: 0.35, side: THREE.DoubleSide });
  const wallStrips = (curve, rOut, rIn, mat, n = 60) => { // для кривой в плоскости x = 0: две полосы стенки по обе стороны оси
    const pos = [], idx = []; for (let i = 0; i <= n; i++) { const u = i / n; const c = curve.getPoint(u), tg = curve.getTangent(u); const nr = V(0, -tg.z, tg.y).normalize();
      for (const sg of [1, -1]) for (const r of [rIn, rOut]) { const rr = typeof r === 'function' ? r(u) : r; const q = c.clone().addScaledVector(nr, sg * rr); pos.push(-0.01, q.y, q.z); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = i * 4 + k * 2, b = a + 4; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); scene.add(m); onlyInCut.push(m); return m; };
  const innerTube = (curve, r, mat, seg = 40) => { const m = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, 28, false), mat); scene.add(m); return m; };
  innerTube(pipeCurve, PIPE_R - 0.24, steelM); wallStrips(pipeCurve, PIPE_R, PIPE_R - 0.24, cutSteelM, 8);
  const ringsG = []; for (let i = 0; i <= 14; i++) { const p = pipeCurve.getPoint(i / 14); const r = new THREE.Mesh(new THREE.TorusGeometry(PIPE_R + 0.06, 0.08, 6, 40), steelM); r.position.copy(p); r.lookAt(p.clone().add(pipeCurve.getTangent(0))); scene.add(r); ringsG.push(r); }
  const pipeLen = pipeCurve.getLength();
  const pipeFlowM = flowMat(pipeLen / 7); const pipeFlow = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 60, PIPE_R - 0.3, 24, false), pipeFlowM); scene.add(pipeFlow);
  const CA0 = 3 * Math.PI - 0.5, CA1 = Math.PI + 0.6; const caseR = (a) => CASE_R0 + (CASE_R1 - CASE_R0) * (CA0 - a) / (CA0 - CA1); // спираль: от переходника вокруг колеса (конец — в срезанной половине)
  const caseCurve = new THREE.CatmullRomCurve3([redEnd.clone().addScaledVector(pipeDir, -0.3), redEnd, V(0.9, TURB.y + 0.35, 19.7), ...Array.from({ length: 22 }, (_, i) => { const a = CA0 - i / 21 * (CA0 - CA1); const R = caseR(a); return V(TURB.x + Math.sin(a) * R, TURB.y, TURB.z + Math.cos(a) * R); })], false, 'centripetal');
  const scase = new THREE.Mesh(new THREE.TubeGeometry(caseCurve, 80, CASE_TR, 28, false), paintM); scase.castShadow = true; scene.add(scase);
  innerTube(caseCurve, CASE_TR - 0.17, paintM, 80);
  { const r = new THREE.Mesh(new THREE.RingGeometry(CASE_TR - 0.17, CASE_TR, 40).rotateY(Math.PI / 2), cutPaintM); r.position.set(-0.01, TURB.y, TURB.z + caseR(2 * Math.PI)); scene.add(r); onlyInCut.push(r); } // единственное сечение спирали (со стороны выхода)
  // переходник водовод → спираль (конус), со стенкой в разрезе
  { const q = new THREE.Quaternion().setFromUnitVectors(UP, pipeDir); const mid = pipeEnd.clone().addScaledVector(pipeDir, RED_L / 2);
    for (const [r0, r1] of [[PIPE_R, CASE_TR], [PIPE_R - 0.24, CASE_TR - 0.17]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, RED_L, 32, 1, true), steelM); c.quaternion.copy(q); c.position.copy(mid); scene.add(c); }
    wallStrips(new THREE.LineCurve3(pipeEnd, redEnd), (u) => lerp(PIPE_R, CASE_TR, u), (u) => lerp(PIPE_R - 0.24, CASE_TR - 0.17, u), cutSteelM, 6); }
  const caseFlowM = flowMat(5); const caseFlow = new THREE.Mesh(new THREE.TubeGeometry(caseCurve, 80, CASE_TR - 0.22, 20, false), caseFlowM); scene.add(caseFlow);
  const draftCurve = new THREE.CatmullRomCurve3([V(0, TURB.y - 0.6, TURB.z), V(0, TURB.y - 2.2, TURB.z + 0.2), V(0, -8.3, TURB.z + 2.6), V(0, -8.3, 30), V(0, -8.3, PH.z1 + 0.8)]);
  const draft = new THREE.Mesh(new THREE.TubeGeometry(draftCurve, 50, 1.25, 24, false), steelM); scene.add(draft); innerTube(draftCurve, 1.07, steelM, 50); wallStrips(draftCurve, 1.25, 1.07, cutSteelM, 80);
  const draftFlowM = flowMat(4); const draftFlow = new THREE.Mesh(new THREE.TubeGeometry(draftCurve, 50, 1.02, 20, false), draftFlowM); scene.add(draftFlow);
  // заслонка (плоский затвор) в пазу у водоприёмника + решётка
  // заслонка — перед гранью плотины (в воде, видна в разрезе); половина x ≥ 0 — сплошной брусок, торец в плоскости разреза
  const gate = new THREE.Group(); { // толстый крашеный щит (жёлтый на синей воде), торец с рёбрами и рамкой — виден со стороны разреза
    const GH = PIPE_RV * 2 + 1.0, GT = 1.1; const gm = new THREE.MeshStandardMaterial({ color: 0xe0a81c, roughness: 0.45, metalness: 0.35 }); const edgeM = new THREE.MeshStandardMaterial({ color: 0x3a3f44, roughness: 0.5, metalness: 0.6 });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(2.8, GH, GT), gm); plate.position.x = 1.4; plate.castShadow = true; gate.add(plate);
    for (const y of [-GH / 2, GH / 2]) { const e = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.22, GT + 0.06), edgeM); e.position.set(1.4, y, 0); gate.add(e); }
    { const e = new THREE.Mesh(new THREE.BoxGeometry(0.06, GH, GT + 0.06), edgeM); e.position.set(-0.01, 0, 0); gate.add(e); const f = new THREE.Mesh(new THREE.BoxGeometry(0.07, GH - 0.5, GT - 0.4), gm); f.position.set(-0.03, 0, 0); gate.add(f); }
    for (let i = -2; i <= 2; i++) { const rib = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 0.45), edgeM); rib.position.set(1.4, i * 1.0, -GT / 2 - 0.22); gate.add(rib); }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 30, 8), gm); stem.position.set(0.4, 15 + PIPE_RV + 0.5, 0); gate.add(stem); }
  gate.position.set(0, P_IN.y, Z_UP - 0.7); scene.add(gate); onlyInCut.push(gate);
  { const gdM = new THREE.MeshStandardMaterial({ color: 0x4a5056, roughness: 0.5, metalness: 0.7 }); const y0 = P_IN.y - PIPE_RV - 1.2, y1 = CREST; // пазовые направляющие щита на грани плотины
    const gd = new THREE.Mesh(new THREE.BoxGeometry(0.45, y1 - y0, 1.5), gdM); gd.position.set(3.02, (y0 + y1) / 2, Z_UP - 0.75); scene.add(gd); onlyInCut.push(gd);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.35, 1.5), gdM); sill.position.set(1.62, y0 + 0.17, Z_UP - 0.75); scene.add(sill); onlyInCut.push(sill); }
  const rack = new THREE.Group(); { // сороудерживающая решётка: рама на консолях от грани плотины, частые прутья (половина x ≥ 0 — сплошная)
    const rm = new THREE.MeshStandardMaterial({ color: 0x5c656c, roughness: 0.45, metalness: 0.75 }); const RH = PIPE_RV * 2 + 2.0;
    for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, RH, 0.22), rm); b.position.set(0.2 + i * 0.38, 0, 0); b.castShadow = true; rack.add(b); }
    for (const y of [-RH / 2, RH / 2, 0]) { const h = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.24, 0.3), rm); h.position.set(1.5, y, 0); rack.add(h); const arm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 1.95), rm); arm.position.set(2.9, y, 0.98); rack.add(arm); }
    { const e = new THREE.Mesh(new THREE.BoxGeometry(0.06, RH, 0.3), rm); e.position.set(0.01, 0, 0); rack.add(e); } }
  rack.position.set(0, P_IN.y, Z_UP - 2.6); scene.add(rack); onlyInCut.push(rack);
  // турбина: рабочее колесо (крышка + обод + 13 изогнутых лопастей), направляющий аппарат
  const runner = new THREE.Group(); { const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.5, 40), runnerM); crown.position.y = 0.55; runner.add(crown);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.5, 24), runnerM); cone.rotation.x = Math.PI; cone.position.y = -0.3; runner.add(cone);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.45, 0.45, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xb8c0c6, roughness: 0.22, metalness: 0.95, side: THREE.DoubleSide })); band.position.y = -0.55; runner.add(band);
    const bg = new THREE.BoxGeometry(0.09, 1.1, 1.25, 1, 6, 6); { const p = bg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); const tw = (y + 0.55) * 0.9; p.setX(i, p.getX(i) + Math.sin(z * 1.3) * 0.28 + z * Math.sin(tw) * 0.25); } bg.computeVertexNormals(); }
    for (let i = 0; i < 13; i++) { const b = new THREE.Mesh(bg, runnerM); const a = i / 13 * Math.PI * 2; b.position.set(Math.sin(a) * 1.25, 0, Math.cos(a) * 1.25); b.rotation.y = a + 0.55; b.castShadow = true; runner.add(b); } }
  runner.position.copy(TURB); scene.add(runner);
  const vanes = new THREE.Group(); for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; const v = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.7, 0.55), clipM(new THREE.MeshStandardMaterial({ color: 0x7a8890, roughness: 0.45, metalness: 0.7 }))); v.position.set(Math.sin(a) * 2.55, 0, Math.cos(a) * 2.55); v.rotation.y = a + 0.9; vanes.add(v); } vanes.position.copy(TURB); scene.add(vanes);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, GEN_Y + 5.6 - TURB.y, 24), new THREE.MeshStandardMaterial({ color: 0x9aa4ac, roughness: 0.25, metalness: 0.9 })); shaft.position.set(TURB.x, (TURB.y + GEN_Y + 5.6) / 2, TURB.z); scene.add(shaft);
  const shaftMarks = new THREE.Group(); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 0.22), yellowM.clone()); m.material.clippingPlanes = null; const a = i * Math.PI / 2; m.position.set(Math.sin(a) * 0.43, -1.2 + (i % 2) * 2.4, Math.cos(a) * 0.43); m.rotation.y = a; shaftMarks.add(m); } shaftMarks.position.set(TURB.x, (TURB.y + GEN_Y) / 2, TURB.z); scene.add(shaftMarks);

  // ---------- генератор: статор (сталь + медные стержни и лобовые части), ротор с полюсами N/S ----------
  const gen = new THREE.Group(); gen.position.set(TURB.x, GEN_Y, TURB.z); scene.add(gen);
  const statorT = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#4a5258'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) { g.fillStyle = `rgba(0,0,0,${0.25 + 0.15 * Math.sin(y)})`; g.fillRect(0, y, w, 1.5); } }, [1, 1]);
  statorT.wrapS = statorT.wrapT = THREE.RepeatWrapping; statorT.repeat.set(30, 1);
  const statorM = clipM(new THREE.MeshStandardMaterial({ map: statorT, roughness: 0.45, metalness: 0.75 }));
  const ringSolid = (r0, r1, y0, y1, n = 72) => new THREE.LatheGeometry([new THREE.Vector2(r0, y0), new THREE.Vector2(r1, y0), new THREE.Vector2(r1, y1), new THREE.Vector2(r0, y1), new THREE.Vector2(r0, y0)].reverse(), n); // замкнутое кольцо — срез заполняется
  { const stayM = clipM(new THREE.MeshStandardMaterial({ color: 0x7d8a93, roughness: 0.4, metalness: 0.75 })); // кольца статора турбины: лопатки закреплены между ними, стык со спиралью
    for (const [y0, y1] of [[0.85, 1.1], [-1.1, -0.85]]) { const m = new THREE.Mesh(ringSolid(2.2, 3.05, y0, y1, 64), stayM); m.position.copy(TURB); scene.add(m); } }
  { const stator = new THREE.Mesh(ringSolid(3.98, 5.0, 0, 3.0), statorM); gen.add(stator);
    // плоский срез статора: шихтованная сталь + медные стержни в пазах у внутреннего края (u = 1)
    const secT = canvasTex(256, 768, (g, w, h) => { g.fillStyle = '#4b555c'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 5) { g.fillStyle = `rgba(0,0,0,${0.22 + 0.1 * Math.sin(y * 0.7)})`; g.fillRect(0, y, w, 1.6); g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, y + 2, w, 1); }
      const sx = w - 62; g.fillStyle = '#1c2024'; g.fillRect(sx - 6, 0, 52, h); const gr = g.createLinearGradient(sx, 0, sx + 40, 0); gr.addColorStop(0, '#b8642a'); gr.addColorStop(0.5, '#f0a060'); gr.addColorStop(1, '#a8541e'); g.fillStyle = gr; g.fillRect(sx, 0, 40, h);
      for (let y = 0; y < h; y += 64) { g.fillStyle = 'rgba(60,25,8,0.55)'; g.fillRect(sx, y, 40, 3); } g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4); }, [1, 1]);
    const secM = new THREE.MeshStandardMaterial({ map: secT, roughness: 0.5, metalness: 0.55, side: THREE.DoubleSide });
    for (const sg of [1, -1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 3.0).rotateY(sg * Math.PI / 2), secM); pl.position.set(-0.012, 1.5, sg * 4.49); gen.add(pl); onlyInCut.push(pl); }
    // медные стержни в пазах и лобовые части обмотки
    const N = 72; const barG = new THREE.BoxGeometry(0.13, 3.5, 0.2); const bars = new THREE.InstancedMesh(barG, copperClipM, N);
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; bars.setMatrixAt(i, new THREE.Matrix4().compose(V(Math.sin(a) * 4.12, 1.5, Math.cos(a) * 4.12), new THREE.Quaternion().setFromAxisAngle(UP, a), V(1, 1, 1))); } gen.add(bars);
    for (const y of [-0.35, 3.35]) { const loopG = new THREE.TorusGeometry(0.42, 0.075, 8, 16, Math.PI); const loops = new THREE.InstancedMesh(loopG, copperClipM, 36); for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; const q = new THREE.Quaternion().setFromAxisAngle(UP, a + Math.PI / 2); const q2 = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), y < 0 ? Math.PI : 0); loops.setMatrixAt(i, new THREE.Matrix4().compose(V(Math.sin(a) * 4.12, y + (y < 0 ? 0.32 : -0.32), Math.cos(a) * 4.12), q.multiply(q2), V(1, 1, 1))); } gen.add(loops);
      const band = new THREE.Mesh(new THREE.TorusGeometry(4.35, 0.16, 10, 72).rotateX(Math.PI / 2), copperClipM); band.position.y = y + (y < 0 ? -0.08 : 0.08); gen.add(band); }
    // кожух: корпус и крышка (режутся)
    const base = new THREE.Mesh(ringSolid(4.7, 5.35, -0.55, 0.0), concDarkM); gen.add(base); // опорное кольцо статора (без тонкого кожуха — срез чище)
    
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 1.3, 40), new THREE.MeshStandardMaterial({ color: 0x3f6f8c, roughness: 0.55, metalness: 0.3 })); cap.position.y = 4.7; gen.add(cap); }
  const rotor = new THREE.Group(); gen.add(rotor); rotor.position.y = 1.5;
  { const core = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 2.95, 3.0, 48), new THREE.MeshStandardMaterial({ color: 0x40464c, roughness: 0.4, metalness: 0.8 })); rotor.add(core);
    const spider = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 3.2, 24), new THREE.MeshStandardMaterial({ color: 0x2e3338, roughness: 0.5, metalness: 0.7 })); rotor.add(spider);
    const poleTex = (lab, col) => canvasTex(128, 256, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, 0, w, 18); g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, h - 18, w, 18); g.fillStyle = '#fff'; g.font = '800 92px Mont, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lab, w / 2, h / 2 + 6); });
    const poleMs = [new THREE.MeshStandardMaterial({ map: poleTex('N', '#c8282a'), roughness: 0.45, metalness: 0.25 }), new THREE.MeshStandardMaterial({ map: poleTex('S', '#2456c8'), roughness: 0.45, metalness: 0.25 })];
    const poleSide = [new THREE.MeshStandardMaterial({ color: 0x9a1e20, roughness: 0.45, metalness: 0.25 }), new THREE.MeshStandardMaterial({ color: 0x1b3f94, roughness: 0.45, metalness: 0.25 })];
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const pm = poleMs[i % 2], ps = poleSide[i % 2]; const p = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.8, 0.55), [ps, ps, ps, ps, pm, pm]); p.position.set(Math.sin(a) * 3.3, 0, Math.cos(a) * 3.3); p.rotation.y = a; p.castShadow = true; rotor.add(p);
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.1, 6, 20).scale(1, 2.2, 1), copperM); coil.position.set(Math.sin(a) * 3.05, 0, Math.cos(a) * 3.05); coil.rotation.y = a; rotor.add(coil); } }
  // шины и кабель вверх (по ним бегут импульсы тока)
  const busPath = new THREE.CatmullRomCurve3([V(4.6, GEN_Y + 2.8, TURB.z - 2.2), V(7.5, GEN_Y + 3.2, TURB.z - 2.2), V(10.5, GEN_Y + 4, TURB.z - 2.2), V(12.5, 8, TURB.z - 2.2), V(12.5, 19.5, TURB.z - 2.2), V(12.5, PH.h + 1.5, TURB.z + 1)], false, 'catmullrom', 0.1);
  const bus = new THREE.Mesh(new THREE.TubeGeometry(busPath, 80, 0.22, 10, false), copperClipM); scene.add(bus);

  // ---------- машинный зал ----------
  const FOUND_U = [[PH.z0, 0], [PH.z1, 0], [PH.z1, -7], [31.8, -7], [31.8, -1], [PH.z0, -1]];
  const FOUND_L = [[PH.z0, -7], [23.0, -7], [23.0, -9.6], [PH.z1, -9.6], [PH.z1, -13], [PH.z0, -13]];
  const phL = [extrudeX(FOUND_U, PH.x0, 0, damMats), extrudeX(FOUND_L, PH.x0, 0, damMats)];
  const phR = [extrudeX(FOUND_U, 0, PH.x1, damMats), extrudeX(FOUND_L, 0, PH.x1, damMats), extrudeX([[PH.z0, -1], [31.8, -1], [31.8, -7], [PH.z1, -7], [PH.z1, -9.6], [23.0, -9.6], [23.0, -7], [PH.z0, -7]], 9.0, PH.x1, damMats)]; hideInCut.push(...phL); // глухая стена камеры турбины (за ней — не грунт)
  // днище камеры под спиралью — бетон с нишей (низ камеры)
  const floorM = clipM(pbr('rectangular_paving', [1 / 2, 1 / 2], { color: 0xb8b4ac }));
  const walls = []; const wall = (x0, x1, y0, y1, z0, z1, mat = concM) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; scene.add(m); walls.push(m); return m; };
  wall(PH.x0, PH.x1, 0.0, 0.08, PH.z0 + 1, PH.z1 - 1, floorM);
  const wallL = wall(PH.x0, PH.x0 + 1, 0, PH.h, PH.z0, PH.z1); hideInCut.push(wallL);
  wall(PH.x1 - 1, PH.x1, 0, PH.h, PH.z0, PH.z1);
  wall(PH.x0, PH.x1, 0, PH.h, PH.z0, PH.z0 + 1);                       // к плотине
  // низовая стена с окнами (ленты стекла)
  { const z0 = PH.z1 - 1; wall(PH.x0, PH.x1, 0, 4, z0, PH.z1); wall(PH.x0, PH.x1, 17, PH.h, z0, PH.z1); for (let i = 0; i <= 6; i++) { const x = lerp(PH.x0 + 0.6, PH.x1 - 0.6, i / 6); wall(x - 0.6, x + 0.6, 4, 17, z0, PH.z1); }
    for (let i = 0; i < 6; i++) { const x0 = lerp(PH.x0 + 0.6, PH.x1 - 0.6, i / 6) + 0.6, x1 = lerp(PH.x0 + 0.6, PH.x1 - 0.6, (i + 1) / 6) - 0.6; const g = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 13, 0.1), clipM(glassM.clone())); g.position.set((x0 + x1) / 2, 10.5, PH.z1 - 0.5); scene.add(g); walls.push(g); } }
  wall(PH.x0 - 0.4, PH.x1 + 0.4, PH.h, PH.h + 0.9, PH.z0 - 0.4, PH.z1 + 0.4);   // кровля
  wall(PH.x0 - 0.4, PH.x1 + 0.4, PH.h + 0.9, PH.h + 1.6, PH.z1 - 0.1, PH.z1 + 0.4);
  // мостовой кран
  { const beam = new THREE.Mesh(new THREE.BoxGeometry(PH.x1 - PH.x0 - 2, 1.1, 0.9), yellowM); beam.position.set(0, 18.6, 29.5); scene.add(beam); walls.push(beam);
    const hook = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 1.4), yellowM); hook.position.set(4, 17.6, 29.5); scene.add(hook); walls.push(hook);
    for (const z of [PH.z0 + 1.4, PH.z1 - 1.4]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(PH.x1 - PH.x0 - 2, 0.5, 0.5), concDarkM); rail.position.set(0, 18.0, z); scene.add(rail); walls.push(rail); } }
  // ограждение вокруг генератора
  { const pts = []; for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; pts.push(V(TURB.x + Math.sin(a) * 7.2, 0, TURB.z + Math.cos(a) * 7.2)); }
    const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6), clipM(yellowM.clone()), pts.length); pts.forEach((p, i) => pm.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, 0.6, p.z))); scene.add(pm);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.045, 6, 80).rotateX(Math.PI / 2), pm.material); ring.position.set(TURB.x, 1.12, TURB.z); scene.add(ring); }

  // ---------- трансформатор (трафарет «ПОДПИШИСЬ»), ЛЭП, дом ----------
  const xfT = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#7d8a7a'; g.fillRect(0, 0, w, h); const r = rng(61); for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.06})`; g.fillRect(r() * w, r() * h, 2 + r() * 6, 2 + r() * 6); }
    for (let x = 0; x < w; x += 22) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x, 0, 3, h); }
    g.save(); g.translate(w / 2, h * 0.52); g.rotate(-0.03); g.font = '800 64px Mont, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(245,240,225,0.88)'; g.fillText('ПОДПИШИСЬ', 0, 0);
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.5})`; g.fillRect((r() - 0.5) * 420, (r() - 0.5) * 80, 1 + r() * 5, 1 + r() * 3); } g.restore();
    g.fillStyle = '#f2c200'; g.strokeStyle = '#111'; g.lineWidth = 4; g.beginPath(); g.moveTo(w - 70, 22); g.lineTo(w - 22, 104); g.lineTo(w - 118, 104); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.moveTo(w - 66, 40); g.lineTo(w - 82, 74); g.lineTo(w - 70, 74); g.lineTo(w - 76, 96); g.lineTo(w - 56, 62); g.lineTo(w - 68, 62); g.lineTo(w - 60, 40); g.closePath(); g.fill(); });
  const xfM = new THREE.MeshStandardMaterial({ map: xfT, roughness: 0.6, metalness: 0.35 }); const xfPlain = new THREE.MeshStandardMaterial({ color: 0x7d8a7a, roughness: 0.6, metalness: 0.35 });
  const xf = new THREE.Group(); xf.position.copy(XF); scene.add(xf); const XFW = 4.4, XFD = 3.0, XFH = 3.2;
  { const tank = new THREE.Mesh(new THREE.BoxGeometry(XFW, XFH, XFD), [xfPlain, xfPlain, xfPlain, xfPlain, xfM, xfPlain]); tank.position.y = 0.4 + XFH / 2; tank.castShadow = tank.receiveShadow = true; xf.add(tank);
    const base = new THREE.Mesh(new THREE.BoxGeometry(XFW + 1.2, 0.4, XFD + 1.2), concM); base.position.y = 0.2; base.receiveShadow = true; xf.add(base);
    for (const sx of [-1, 1]) for (let i = 0; i < 7; i++) { const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.6, 0.7), xfPlain); fin.position.set(sx * (XFW / 2 + 0.38), 0.4 + 1.5, -1.2 + i * 0.4); xf.add(fin); }
    const insM = new THREE.MeshStandardMaterial({ color: 0x8a4a2a, roughness: 0.3 }); for (let i = 0; i < 3; i++) { const b = new THREE.Group(); for (let k = 0; k < 6; k++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 14), insM); d.position.y = k * 0.18; b.add(d); } const core = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.2, 8), insM); core.position.y = 0.5; b.add(core); b.position.set(-1.3 + i * 1.3, 0.4 + XFH, 0); xf.add(b); } }
  hideInCut.push(xf);
  // решётчатая опора ЛЭП
  const latticeTower = (h) => { const g = []; const leg = (x0, z0, x1, z1) => { const a = V(x0, 0, z0), b = V(x1, h, z1); const L = a.distanceTo(b); const c = new THREE.BoxGeometry(0.16, L, 0.16); const q = new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()); c.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V(1, 1, 1))); g.push(c); };
    const B = 2.6, T = 0.6; for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) leg(sx * B, sz * B, sx * T, sz * T);
    const bar = (a, b, w = 0.07) => { const L = a.distanceTo(b); const c = new THREE.BoxGeometry(w, L, w); const q = new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()); c.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V(1, 1, 1))); g.push(c); };
    const at = (sx, sz, y) => { const k = y / h; const w = lerp(B, T, k); return V(sx * w, y, sz * w); };
    for (let i = 0; i < 8; i++) { const y0 = h * i / 8, y1 = h * (i + 1) / 8; for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { bar(at(a[0], a[1], y0), at(b[0], b[1], y1)); bar(at(b[0], b[1], y0), at(a[0], a[1], y1)); bar(at(a[0], a[1], y1), at(b[0], b[1], y1)); } }
    for (const y of [h * 0.72, h * 0.9]) { bar(V(-4.2, y, 0), V(4.2, y, 0), 0.22); bar(V(-4.2, y, 0), at(-1, 0, y - 1.6)); bar(V(4.2, y, 0), at(1, 0, y - 1.6)); }
    const tw = new THREE.Mesh(mergeGeometries(g), new THREE.MeshStandardMaterial({ color: 0x9aa2a8, roughness: 0.5, metalness: 0.75 })); tw.castShadow = true; return tw; };
  const tower = latticeTower(21); tower.position.copy(TOWER); tower.rotation.y = 0.12; scene.add(tower); hideInCut.push(tower);
  const woodM = pbr('bark_brown_02', [1, 3], { color: 0x9a8070 });
  const pole = new THREE.Group(); { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 9, 12), woodM); p.position.y = 4.5; p.castShadow = true; pole.add(p); const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.14), woodM); arm.position.y = 8.4; pole.add(arm); } pole.position.copy(POLE); scene.add(pole); hideInCut.push(pole);
  // провода (цепные линии) — 3 фазы трансформатор→опора→столб, 1 ввод столб→дом→розетка
  const towerArm = (dx, y) => V(TOWER.x + dx * Math.cos(0.12), y, TOWER.z - dx * Math.sin(0.12));
  const sag = (a, b, s, n = 24) => { const pts = []; for (let i = 0; i <= n; i++) { const u = i / n; const p = a.clone().lerp(b, u); p.y -= s * 4 * u * (1 - u); pts.push(p); } return pts; };
  const xfTop = (i) => V(XF.x - 1.3 + i * 1.3, 0.4 + XFH + 1.15, XF.z);
  const eave = V(PORCH_X - 0.1, 3.25, 68.2);
  const LINES = [0, 1, 2].map((i) => { const dx = (i - 1) * 3.9; const yA = i === 1 ? 21 * 0.9 - 0.5 : 21 * 0.72 - 0.5;
    const p = [...sag(xfTop(i), towerArm(dx, yA), 1.0), ...sag(towerArm(dx, yA), V(POLE.x - 1.1 + i * 1.1, 8.55, POLE.z), 1.4).slice(1)];
    if (i === 1) p.push(...sag(V(POLE.x, 8.55, POLE.z), eave, 0.4, 10).slice(1), V(eave.x + 0.02, 2.0, eave.z), V(SOCKET.x + 0.02, SOCKET.y + 0.25, SOCKET.z - 0.25), V(SOCKET.x + 0.02, SOCKET.y + 0.06, SOCKET.z));
    return new THREE.CatmullRomCurve3(p, false, 'catmullrom', 0.05); });
  const wireM = new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: 0.5, metalness: 0.5 });
  LINES.forEach((c, i) => { const m = new THREE.Mesh(new THREE.TubeGeometry(c, 400, i === 1 ? 0.035 : 0.03, 5, false), wireM); scene.add(m); hideInCut.push(m); });
  // дом с верандой
  const PHONE_ROT = -0.35; const PHONE_LOC = (ds) => ds.map((d) => V(TABLE.x - 0.05 + d * Math.sin(PHONE_ROT), 0, TABLE.z + d * Math.cos(PHONE_ROT))); // точки вдоль оси телефона (низ экрана — +d)
  const house = realHouse(makeHouse(8, 6, 3.3, '#efe4cf', '#8a3a2a', 3, 1), '#efe4cf'); house.position.copy(HOUSE); house.rotation.y = Math.PI / 2; scene.add(house); hideInCut.push(house);
  const porch = new THREE.Group(); scene.add(porch); hideInCut.push(porch);
  { const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.35, 8.6), plankM); deck.position.set(PORCH_X + 1.9, 0.175, HOUSE.z); deck.castShadow = deck.receiveShadow = true; porch.add(deck);
    for (const z of [HOUSE.z - 4.1, HOUSE.z + 4.1]) for (const x of [PORCH_X + 3.65]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.9, 0.14), plankM); p.position.set(x, 1.8, z); p.castShadow = true; porch.add(p); }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 9.0), plankM); roof.position.set(PORCH_X + 1.95, 3.25, HOUSE.z); roof.rotation.z = -0.1; roof.castShadow = true; porch.add(roof);
    const railG = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 8.3), plankM); railG.position.set(PORCH_X + 3.65, 1.25, HOUSE.z); porch.add(railG);
    for (let i = 0; i < 16; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, 0.05), plankM); b.position.set(PORCH_X + 3.65, 0.8, HOUSE.z - 4.1 + i * 8.2 / 15); porch.add(b); }
    // розетка + зарядка + кабель
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.14), new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.35 })); plate.position.copy(SOCKET); porch.add(plate);
    const holes = new THREE.MeshStandardMaterial({ color: 0x222222 }); for (const dz of [-0.025, 0.025]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.01, 8).rotateZ(Math.PI / 2), holes); h.position.set(SOCKET.x + 0.017, SOCKET.y, SOCKET.z + dz); porch.add(h); }
    const brick = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.07, 0.06), new THREE.MeshStandardMaterial({ color: 0xf8f8f6, roughness: 0.3 })); brick.position.set(SOCKET.x + 0.045, SOCKET.y - 0.005, SOCKET.z); porch.add(brick);
    const cable = new THREE.CatmullRomCurve3([V(SOCKET.x + 0.07, SOCKET.y - 0.02, SOCKET.z), V(SOCKET.x + 0.25, 0.5, SOCKET.z + 0.2), V(SOCKET.x + 0.7, 0.37, SOCKET.z + 0.6), V(TABLE.x - 0.45, 0.4, TABLE.z - 0.3), V(TABLE.x - 0.32, TABLE.y + TH - 0.12, TABLE.z - 0.22), V(TABLE.x - 0.31, TABLE.y + TH + 0.0045, TABLE.z - 0.05), V(TABLE.x - 0.2, TABLE.y + TH + 0.0045, TABLE.z + 0.16), ...PHONE_LOC([0.2, 0.135, 0.112]).map((q) => q.setY(TABLE.y + TH + 0.0045))]);
    const plug = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.006, 0.024), new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.3 })); plug.position.copy(PHONE_LOC([0.097])[0]).setY(TABLE.y + TH + 0.0045); plug.rotation.y = PHONE_ROT; porch.add(plug);
    porch.add(new THREE.Mesh(new THREE.TubeGeometry(cable, 90, 0.0042, 6, false), new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.4 })));
    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, eave.y - SOCKET.y - 0.3, 8), new THREE.MeshStandardMaterial({ color: 0xd8d4cc, roughness: 0.6 })); conduit.position.set(SOCKET.x + 0.02, (eave.y + SOCKET.y + 0.3) / 2, SOCKET.z - 0.25); porch.add(conduit); }
  // телефон: экран — холст (батарея заполняется)
  const phoneC = document.createElement('canvas'); phoneC.width = 160; phoneC.height = 320; const phoneG = phoneC.getContext('2d'); const phoneT = new THREE.CanvasTexture(phoneC); phoneT.colorSpace = THREE.SRGBColorSpace;
  const phone = new THREE.Group(); { const body = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.0085, 0.16), new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.3, metalness: 0.6 })); phone.add(body);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.152).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: phoneT, toneMapped: false })); scr.position.y = 0.0045; phone.add(scr); }
  phone.position.set(TABLE.x - 0.05, TABLE.y + TH + 0.0045, TABLE.z); phone.rotation.y = PHONE_ROT; scene.add(phone); hideInCut.push(phone);
  const drawPhone = (k, t) => { const g = phoneG, w = 160, h = 320; g.fillStyle = '#0a0c10'; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(40,90,140,0.6)'); gr.addColorStop(1, 'rgba(10,20,40,0.2)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const pct = Math.round(lerp(23, 100, k)); g.strokeStyle = '#e8eef4'; g.lineWidth = 6; g.beginPath(); g.roundRect(40, 90, 80, 150, 12); g.stroke(); g.fillStyle = '#e8eef4'; g.fillRect(62, 76, 36, 12);
    const fh = 136 * pct / 100; g.fillStyle = pct >= 100 ? '#3ad46a' : '#43c86a'; g.beginPath(); g.roundRect(47, 233 - fh, 66, fh, 6); g.fill(); if (pct < 100 && fh > 12) { const yy = 233 - (fh - 8) * ((t * 1.2) % 1); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(49, yy - 7, 62, 6); }
    g.fillStyle = '#fff'; g.font = '800 34px Mont, sans-serif'; g.textAlign = 'center'; g.fillText(pct + '%', w / 2, 285); g.font = '700 20px Mont, sans-serif'; g.fillStyle = pct >= 100 ? '#3ad46a' : `rgba(255,255,255,${0.6 + 0.4 * Math.sin(t * 6) ** 2})`; g.fillText(pct >= 100 ? 'Заряжено' : 'Зарядка…', w / 2, 46); g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 3; g.beginPath(); g.moveTo(86, 130); g.lineTo(64, 172); g.lineTo(78, 172); g.lineTo(70, 206); g.lineTo(98, 160); g.lineTo(83, 160); g.lineTo(92, 130); g.closePath(); g.fill(); g.stroke(); phoneT.needsUpdate = true; };
  const table = await loadModel('WoodenTable_01'); table.position.set(TABLE.x, TABLE.y, TABLE.z); table.rotation.y = Math.PI / 2; scene.add(table); hideInCut.push(table);
  const chair = await loadModel('plastic_monobloc_chair_01'); chair.position.set(TABLE.x + 0.15, TABLE.y, TABLE.z + 1.05); chair.rotation.y = Math.PI * 0.95; scene.add(chair); hideInCut.push(chair);
  const pot = await loadModel('potted_plant_02', { height: 0.9 }); pot.position.set(PORCH_X + 0.5, 0.35, HOUSE.z - 3.4); scene.add(pot); hideInCut.push(pot);
  const lamp = await loadModel('street_lamp_01', { height: 6 }); for (const x of [-50, -25, 0, 25, 50]) { const l = lamp.clone(); l.position.set(x + 1, CREST + 0.35, Z_UP + 0.8); scene.add(l); if (x < 0) hideInCut.push(l); }

  // ---------- вертушки ----------
  const makePinwheel = (s = 0.2) => { const g = new THREE.Group(); const head = new THREE.Group(); g.add(head);
    const cols = [0xe8302a, 0xffc61a, 0x2a7ae8, 0x2fbf4a];
    for (let k = 0; k < 4; k++) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(s, 0); sh.quadraticCurveTo(s * 1.02, s * 0.55, s * 0.98, s); sh.quadraticCurveTo(s * 0.45, s * 0.55, 0.012, 0.012); sh.closePath();
      const bg = new THREE.ShapeGeometry(sh, 12); const p = bg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.55 * (y / s) * (x / s) * s * 0.55 + 0.1 * (x / s) * s * 0.2); } bg.computeVertexNormals();
      const m = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: cols[k], roughness: 0.42, metalness: 0.05, side: THREE.DoubleSide })); m.rotation.z = k * Math.PI / 2; m.castShadow = true; head.add(m); }
    const pin = new THREE.Mesh(new THREE.SphereGeometry(s * 0.09, 16, 12), new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.3 })); pin.position.z = s * 0.06; head.add(pin);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.035, s * 0.035, s * 4.2, 10), new THREE.MeshStandardMaterial({ color: 0xe9e2d2, roughness: 0.6 })); stick.position.set(0, -s * 2.1, -s * 0.06); g.add(stick);
    g.userData.head = head; return g; };
  const PW1 = V(8, CREST + 1.78, Z_CR - 0.29); const pin1 = makePinwheel(0.2); pin1.position.copy(PW1); scene.add(pin1); hideInCut.push(pin1);
  const tape = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 16).scale(0.5, 1, 1), new THREE.MeshStandardMaterial({ color: 0xd8d0b8, roughness: 0.7 })); tape.position.set(PW1.x, CREST + 0.35 + 1.05, Z_CR - 0.326); scene.add(tape); hideInCut.push(tape);
  const pin2 = makePinwheel(0.085); pin2.position.set(TABLE.x + 0.12, TABLE.y + TH + 0.33, TABLE.z + 0.24); pin2.rotation.y = 2.1; scene.add(pin2); hideInCut.push(pin2);
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.12, 20), new THREE.MeshPhysicalMaterial({ color: 0xcfe6ea, roughness: 0.05, transmission: 0.0, transparent: true, opacity: 0.55 })); jar.position.set(TABLE.x + 0.12, TABLE.y + TH + 0.06, TABLE.z + 0.22); scene.add(jar); hideInCut.push(jar);

  // ---------- деревья, кусты, камни ----------
  const trees = []; { const r = rng(4); const spots = [];
    for (let i = 0; i < 600 && spots.length < 110; i++) { const x = (r() - 0.5) * 150, z = -60 + r() * 260; const h = terrainH(x, z); if (h < 0.4 || h > 40) continue; if (z > -30 && z < Z_TOE + 2 && Math.abs(x) < 80) continue;
      if (Math.abs(x - HOUSE.x) < 8 && Math.abs(z - HOUSE.z) < 9) continue; if (Math.abs(x - XF.x) < 6 && Math.abs(z - XF.z) < 7) continue; if (Math.abs(x - TOWER.x) < 5 && Math.abs(z - TOWER.z) < 5) continue; if (x > PH.x0 - 2 && x < PH.x1 + 2 && z < PH.z1 + 4) continue;
      const [L, R] = riverEdges(z); if (z > Z_TOE && x > L - 4 && x < R + 4) continue; if (z < Z_UP && h < WL + 1) continue; spots.push([x, z, h]); }
    spots.push([HOUSE.x - 7, HOUSE.z + 7, 0], [HOUSE.x - 6, HOUSE.z - 8, 0], [HOUSE.x + 2, HOUSE.z + 11, 0]);
    spots.forEach(([x, z], i) => { const t = makeRealTree(6 + r() * 4, i + 3); t.position.set(x, terrainH(x, z) - 0.1, z); t.rotation.y = i * 1.7; scene.add(t); trees.push(t); if (x < 1) hideInCut.push(t); }); }
  { const seen = new Set(); for (const tr of trees) tr.traverse((o) => { const m = o.material; if (o.isMesh && m && !Array.isArray(m) && !seen.has(m)) { seen.add(m); if (m.alphaTest > 0) m.color.setRGB(0.92, 1.18, 0.72); else m.color.multiplyScalar(1.0); } }); }
  // лес на склонах (дальний план) — инстансы
  { const r = rng(14); const N = 2600; const mat = new THREE.MeshStandardMaterial({ color: 0x3f6a32, roughness: 1 }); const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mat, N); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(); let n = 0;
    for (let i = 0; i < N * 4 && n < N; i++) { const x = (r() - 0.5) * 340, z = -440 + r() * 760; const h = terrainH(x, z); if (Math.abs(x) < 68) continue; if (h < 3) continue; if (z < Z_UP && h < WL + 2) continue; if (Math.abs(z) < 30 && Math.abs(x) < 80) continue;
      const hh = 3 + r() * 4; s.set(hh * (0.5 + r() * 0.3), hh * 0.8, hh * (0.5 + r() * 0.3)); m.compose(V(x, h + hh * 0.6, z), q, s); im.setMatrixAt(n, m); im.setColorAt(n, new THREE.Color().setHSL(0.25 + r() * 0.07, 0.62, 0.2 + r() * 0.1)); n++; }
    im.count = n; im.castShadow = false; im.receiveShadow = true; scene.add(im); }
  const rocks = []; { const b = await loadModel('boulder_01', { height: 1.6 }); const r7 = await loadModel('rock_07', { height: 1.2 }); const r = rng(77);
    for (let i = 0; i < 40; i++) { const z = Z_TOE + 4 + r() * 120; const [L, R] = riverEdges(z); const side = r() < 0.5 ? L - 1.5 - r() * 3 : R + 1.5 + r() * 3; if (Math.abs(side - HOUSE.x) < 6 && Math.abs(z - HOUSE.z) < 8) continue; if (side > PH.x0 - 3 && side < PH.x1 + 3 && z < PH.z1 + 2) continue; if (side < -6 && side > -30 && z < 64) continue;
      const m = (i % 2 ? b : r7).clone(); const sc = 0.6 + r() * 1.4; m.scale.setScalar(sc); m.position.set(side, terrainH(side, z) - 0.3, z); m.rotation.y = r() * 6; scene.add(m); rocks.push(m); if (side < 1) hideInCut.push(m); } }
  // трава пучками у дома и трансформатора
  const tuftT = canvasTex(256, 256, (g, w, h) => { const r = rng(5); for (let i = 0; i < 70; i++) { const x = w / 2 + (r() - 0.5) * w * 0.8; const hh = h * (0.35 + r() * 0.6); g.strokeStyle = `hsl(${85 + r() * 30},${62 + r() * 20}%,${26 + r() * 20}%)`; g.lineWidth = 3 + r() * 3; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (r() - 0.5) * 40, h - hh * 0.6, x + (r() - 0.5) * 70, h - hh); g.stroke(); } });
  { const tm = new THREE.MeshStandardMaterial({ map: tuftT, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }); const N = 9000; const im = new THREE.InstancedMesh(mergeGeometries([new THREE.PlaneGeometry(0.6, 0.36).translate(0, 0.17, 0), new THREE.PlaneGeometry(0.6, 0.36).translate(0, 0.17, 0).rotateY(Math.PI / 2)]), tm, N); const r = rng(11); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(); let n = 0;
    for (let i = 0; i < N * 3 && n < N; i++) { const x = -40 + r() * 26, z = 20 + r() * 70; const h = terrainH(x, z); const [L] = riverEdges(z); if (x > L - 2.5 || h < 0) continue; if (x > HOUSE.x - 4.5 && x < PORCH_X + 4 && Math.abs(z - HOUSE.z) < 4.6) continue; if (Math.abs(x - XF.x) < 3.4 && Math.abs(z - XF.z) < 2.6) continue;
      q.setFromAxisAngle(UP, r() * Math.PI); const k = 0.6 + r() * 0.7; s.set(k, k, k); m.compose(V(x, h, z), q, s); im.setMatrixAt(n++, m); } im.count = n; im.receiveShadow = true; scene.add(im); hideInCut.push(im); }

  // ---------- частицы: брызги/туман у водосброса, кипение у выхода, импульсы тока ----------
  const puffT = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }, [1, 1], false);
  const billboards = (N, col, additive) => { const geo = new THREE.PlaneGeometry(1, 1); const im = new THREE.InstancedMesh(geo, null, N);
    const aA = new THREE.InstancedBufferAttribute(new Float32Array(N), 1), aS = new THREE.InstancedBufferAttribute(new Float32Array(N), 1), aR = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); geo.setAttribute('aA', aA); geo.setAttribute('aS', aS); geo.setAttribute('aR', aR);
    im.material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { map: { value: puffT }, col: { value: new THREE.Color(...col) } },
      vertexShader: 'attribute float aA; attribute float aS; attribute float aR; varying vec2 vUv; varying float vA; void main(){ vUv = uv; vA = aA; vec4 mv = modelViewMatrix * instanceMatrix * vec4(0.0,0.0,0.0,1.0); float c = cos(aR), s = sin(aR); mv.xy += vec2(position.x*c - position.y*s, position.x*s + position.y*c) * aS; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D map; uniform vec3 col; varying vec2 vUv; varying float vA; void main(){ vec4 t = texture2D(map, vUv); gl_FragColor = vec4(col, t.a * vA); }' });
    im.frustumCulled = false; scene.add(im); const mtx = new THREE.Matrix4();
    return { im, set(i, p, a, s, r) { mtx.makeTranslation(p.x, p.y, p.z); im.setMatrixAt(i, mtx); aA.array[i] = a; aS.array[i] = s; aR.array[i] = r; }, done(n) { im.count = n; im.instanceMatrix.needsUpdate = true; aA.needsUpdate = aS.needsUpdate = aR.needsUpdate = true; } }; };
  const mist = billboards(420, [0.93, 0.96, 1.0], false);
  const sparks = billboards(260, [3.2, 2.5, 1.0], true);

  // ---------- камера: планы-пролёты ----------
  const K = (t, pos, target, fov, hold) => ({ t, pos, target, fov, hold });
  const pipeP = (u) => pipeCurve.getPoint(clamp(u)).toArray();
  const SHOTS = [
    { t0: -1, t1: T_B, cam: smoothCamera([                                                   // A: вертушка → плотина
      K(0.0, [PW1.x + 0.07, PW1.y + 0.03, PW1.z + 0.62], [PW1.x, PW1.y, PW1.z], 44),
      K(1.6, [PW1.x + 0.6, PW1.y + 0.35, PW1.z + 2.4], [PW1.x + 0.1, PW1.y - 0.1, PW1.z], 50, true),
      K(3.4, [14, CREST + 7, 30], [13, CREST - 14, -12], 56),
      K(5.4, [44, 46, 62], [10, 22, 0], 54),
      K(7.7, [58, 40, 112], [2, 16, 8], 50),
      K(10.4, [44, 36, 140], [-6, 14, 10], 48)]) },
    { t0: T_B, t1: T_D, cam: smoothCamera([                                                  // B: разрез — вода, заслонка, турбина, генератор
      K(9.2, [-72, 27, -12], [0, 19, -14], 50),
      K(11.8, [-58, 22, -18], [0, 16, -18], 50),
      K(14.4, [-40, 16, -24], [0, 14, -22], 50),
      K(16.6, [-19, 12.5, -16], [0, P_IN.y + 0.5, Z_UP - 0.5], 48),
      K(17.9, [-22, 9, -3], (t) => pipeP(clamp(easeIn(seg(t, T_GATE1, T_JET1)) * 0.85 + 0.05)), 48),
      K(19.3, [-17, 0.5, 14.5], [0, -4.5, 23], 48),
      K(21.6, [-10.5, -2.0, 32.5], [0, -5, 25.2], 46),
      K(24.0, [-11.5, -3.2, 19.0], [0, -4.6, 25.2], 46),
      K(26.0, [-13, 2.0, 32], [0, 1.2, 25.2], 46),
      K(28.0, [-9.5, 3.8, 31.5], [0, 2.4, 25.2], 44),
      K(30.0, [-8.5, 4.2, 19.5], [0, 2.3, 21.5], 44),
      K(33.6, [-21, 9.5, 31], [0, 6, 24], 48)]) },
    { t0: T_D, t1: T_E, cam: smoothCamera([                                                  // D: трансформатор → провода → розетка
      K(32.4, [-9.5, 3.4, 41.5], [XF.x, 2.3, XF.z + 1], 46),
      K(34.2, [-14.0, 3.0, 38.5], [XF.x, 2.2, XF.z + XFD / 2], 44),
      K(35.8, [-9, 6.5, 38], [TOWER.x, 9, TOWER.z], 50),
      K(36.8, [-16.5, 3.0, 67.0], [PORCH_X, 1.8, 68.8], 46),
      K(38.2, [PORCH_X + 1.0, 1.65, SOCKET.z + 0.85], [SOCKET.x, SOCKET.y, SOCKET.z], 42),
      K(39.0, [PORCH_X + 0.9, 1.6, SOCKET.z + 0.75], [SOCKET.x, SOCKET.y, SOCKET.z], 42)]) },
    { t0: T_E, t1: 99, cam: smoothCamera([                                                   // E: вода течёт дальше → телефон
      K(37.7, [16, 7, 66], [0, 3, 34], 50),
      K(40.3, [8, 7, 67], [-2, 0, 50], 50),
      K(42.3, [-4, 3.2, 60], [-14, 0.5, 68], 50),
      K(44.2, [-17.5, 2.2, 66.5], [TABLE.x, TABLE.y + TH, TABLE.z], 46),
      K(46.2, [TABLE.x + 1.35, TABLE.y + TH + 0.62, TABLE.z - 0.55], [TABLE.x + 0.03, TABLE.y + TH + 0.17, TABLE.z + 0.1], 42),
      K(48.5, [TABLE.x + 1.15, TABLE.y + TH + 0.52, TABLE.z - 0.45], [TABLE.x + 0.03, TABLE.y + TH + 0.16, TABLE.z + 0.1], 42)]) },
  ];
  SHOTS.forEach((s, i) => { s.cam.shot = i; });
  if (QS.get('cam')) { const c = QS.get('cam').split(',').map(Number); const f = (T, cm) => { cm.position.set(c[0], c[1], c[2]); cm.up.set(0, 1, 0); cm.lookAt(c[3], c[4], c[5]); cm.fov = c[6] || 50; cm.updateProjectionMatrix(); return { pos: c.slice(0, 3), target: c.slice(3, 6) }; }; f.shot = QS.get('cut') ? 1 : 0; SHOTS.length = 0; SHOTS.push({ t0: -1, t1: 99, cam: f }); }
  let focusD = 5;

  // ---------- пост-обработка ----------
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, H); ao.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.blendIntensity = 0.6; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...a) => { scene.traverse((o) => { if (o.visible && (o.isSprite || o.isPoints || (o.material && !Array.isArray(o.material) && o.material.transparent))) { o.visible = false; hid.push(o); } }); aoRender(...a); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bokeh = QS.get('nodof') ? null : new BokehPass(scene, cam, { focus: 3, aperture: 0.0003, maxblur: 0.008 }); if (bokeh) composer.addPass(bokeh);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.25, 0.5, 0.9); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const dissolve = makeDissolve(renderer, composer, W, H);
  const grade = new ShaderPass(RealGrade); grade.uniforms.res.value.set(W, H); composer.addPass(grade);

  // ---------- HUD ----------
  class HydroHUD extends HUDBase {
    constructor() { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: DURATION, subY: 0.72 }); }
    subtitles(t) { const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return; const k = easeOutBack(seg(t, p.t, p.t + 0.1), 2.2); const sc = 0.4 + 0.6 * k; const w = p.words[0];
      this.text(w.replace(/[.,!?—]+$/, '').trim(), this.W / 2, this.H * this.subY, 84 * this.s, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc, stroke: 0.12 }); }
    plaque(str, ax, ay, bx, by, k) { // якорь вне кадра — плашку не рисуем; сама плашка — в безопасной зоне (не у края и не на субтитрах)
      const m = 40 * this.s; if (!(ax > m && ax < this.W - m && ay > m && ay < this.H - m)) { if (k > 0.3) console.warn(`[label] «${str}»: точка вне кадра (${ax | 0}, ${ay | 0})`); return; }
      by = clamp(by, this.H * 0.07, this.H * 0.62); if (Math.abs(by - ay) < 90 * this.s) by = ay > this.H * 0.3 ? ay - 160 * this.s : ay + 160 * this.s;
      this.callout(str, ax, ay, bx, by, k, { color: '#ffffff', textCol: '#111', size: 38 }); }
    stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14, bg = 'rgba(255,255,255,0.92)') {
      if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.2, 1, easeOut(k / 0.25)) : 1; const S = size * s;
      g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
      g.fillStyle = bg; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
      g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore(); }
    arrow(x0, y0, x1, y1, k, w = 16, col = '#ffffff') { if (k <= 0) return; const g = this.g, s = this.s; const e = easeOut(clamp(k * 2)); const x = lerp(x0, x1, e), y = lerp(y0, y1, e); const a = Math.atan2(y - y0, x - x0); const L = Math.hypot(x - x0, y - y0); if (L < 4) return;
      g.save(); g.globalAlpha = clamp(k * 3); g.translate(x0, y0); g.rotate(a); const hw = w * s, hl = Math.min(L * 0.5, hw * 2.6);
      g.beginPath(); g.moveTo(0, -hw * 0.5); g.lineTo(L - hl, -hw * 0.5); g.lineTo(L - hl, -hw * 1.25); g.lineTo(L, 0); g.lineTo(L - hl, hw * 1.25); g.lineTo(L - hl, hw * 0.5); g.lineTo(0, hw * 0.5); g.closePath();
      g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore(); }
    spring(x0, y, x1, k, comp) { if (k <= 0) return; const g = this.g, s = this.s; const L = (x1 - x0) * lerp(1, 0.45, comp); const n = 9, amp = 34 * s * lerp(1, 1.25, comp);
      g.save(); g.globalAlpha = clamp(k * 3); g.lineJoin = 'round'; g.lineCap = 'round'; const pts = [[x1, y]]; for (let i = 0; i <= n * 2; i++) pts.push([x1 - L * (0.08 + 0.84 * i / (n * 2)), y + (i === 0 || i === n * 2 ? 0 : (i % 2 ? -amp : amp))]); pts.push([x1 - L, y]);
      for (const [lw, c] of [[14 * s, '#111'], [7 * s, '#d8dde2']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.stroke(); }
      g.fillStyle = '#d8dde2'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(x1 - L - 16 * s, y - amp * 1.3, 16 * s, amp * 2.6, 4 * s); g.fill(); g.stroke(); g.restore(); }
    fan(x, y, r, ang, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.globalAlpha = clamp(k * 4); g.translate(x, y); g.scale(sc, sc);
      g.fillStyle = 'rgba(255,255,255,0.95)'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.arc(0, 0, r * 1.18, 0, 7); g.fill(); g.stroke();
      for (let i = 0; i < 3; i++) { g.save(); g.rotate(ang + i * Math.PI * 2 / 3); g.fillStyle = '#4a90d8'; g.beginPath(); g.ellipse(0, -r * 0.52, r * 0.26, r * 0.48, 0.35, 0, 7); g.fill(); g.stroke(); g.restore(); }
      g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, r * 0.13, 0, 7); g.fill(); g.restore(); }
    bolt(x, y, size, k) { if (k <= 0) return; const g = this.g, s = this.s * size * easeOutBack(clamp(k * 3), 2.4); g.save(); g.translate(x, y); g.scale(s, s); g.rotate(0.12);
      g.beginPath(); g.moveTo(10, -70); g.lineTo(-34, 8); g.lineTo(-4, 8); g.lineTo(-14, 70); g.lineTo(36, -14); g.lineTo(6, -14); g.lineTo(22, -70); g.closePath(); g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 9; g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore(); }
    battery(x, y, lvl, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k), 2) * s; const pct = Math.round(lerp(23, 100, lvl)); const full = pct >= 100;
      g.save(); g.translate(x, y); g.scale(sc, sc); g.globalAlpha = clamp(k * 3); g.lineJoin = 'round';
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-96, -40, 192, 92, 18); g.fill();
      g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-100, -46, 186, 92, 18); g.fill(); g.stroke(); g.beginPath(); g.roundRect(86, -18, 16, 36, 5); g.fill(); g.stroke();
      const fw = 162 * lvl + 12 * (1 - lvl) * 0; g.fillStyle = full ? '#22b14c' : '#43c86a'; g.beginPath(); g.roundRect(-88, -34, Math.max(10, 162 * (pct / 100)), 68, 10); g.fill();
      if (!full) { const u = (t * 1.3) % 1; g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(-88 + 162 * (pct / 100) * u - 8, -34, 10, 68); }
      g.font = '800 46px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 7; g.strokeStyle = '#111'; g.strokeText(pct + '%', -2, 3); g.fillStyle = '#fff'; g.fillText(pct + '%', -2, 3);
      g.translate(-118, -50); g.scale(0.6, 0.6); g.rotate(0.12); g.beginPath(); g.moveTo(10, -70); g.lineTo(-34, 8); g.lineTo(-4, 8); g.lineTo(-14, 70); g.lineTo(36, -14); g.lineTo(6, -14); g.lineTo(22, -70); g.closePath(); g.fillStyle = '#ffd21f'; g.lineWidth = 9; g.stroke(); g.fill(); g.restore(); }
    mark(x, y, ok, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = ok ? '#22b14c' : '#e8302a'; g.strokeStyle = '#111'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 40, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = 11; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); if (ok) { g.moveTo(-18, 2); g.lineTo(-5, 16); g.lineTo(20, -13); } else { g.moveTo(-14, -14); g.lineTo(14, 14); g.moveTo(14, -14); g.lineTo(-14, 14); } g.stroke(); g.restore(); }
    draw(t, st) { this.begin(); // проекция — камерой своего плана (во время растворения общая cam принадлежит другому плану)
      const P = (v, si = t < T_B ? 0 : t < T_D ? 1 : t < T_E ? 2 : 3) => { const sh = SHOTS[Math.min(si, SHOTS.length - 1)]; sh.cam(t, hudCam); hudCam.updateMatrixWorld(true); return this.proj(v, hudCam); }; const win = (a, b, f = 0.12) => seg(t, a, a + 0.15) * (1 - seg(t, b - f, b)); const s = this.s; const W2 = this.W / 2;
      // A — хук
      if (t > 2.02 && t < 3.0) { const [x, y] = P(PW1); this.ringWaves(x, y, t, win(2.02, 3.0)); }
      if (t > 3.6 && t < 5.0) { const [x, y] = P(V(10, 26, 0)); this.plaque('ГЭС', x, y, x - 60 * s, y - 320 * s, win(3.6, 5.0)); }
      this.stamp('ВСЁ!', win(5.1, 5.9, 0.12), '#e8302a', 0.27, 150, -0.1);
      if (t > 7.2 && t < 8.6) { const [x, y] = P(V(10, -1, 44)); this.plaque('РЕКА', x, y, x + 60 * s, y + 200 * s, win(7.2, 8.6)); }
      if (t > 9.2 && t < T_B - 0.2) { const [x, y] = P(V(-6, 24, 1)); this.plaque('ПЛОТИНА', x, y, x - 40 * s, y - 330 * s, win(9.2, T_B - 0.2)); }
      // B — давление
      if (t > 10.92 && t < 12.1) { const wl = wlAt(t, true); const [x, y] = P(V(0, wl, -40)); const [, y1] = P(V(0, wl + 7, -40)); this.arrow(x, y + 40 * s, x, y1 - 10 * s, win(10.92, 12.1), 18); }
      if (t > T_PRESS && t < 15.7) { const k = win(T_PRESS, 15.7, 0.2); const wl = WL;
        [36, 29, 22, 15, 8].forEach((yy, i) => { const len = 2.0 + (wl - yy) * 0.42; const [ax, ay] = P(V(0, yy, Z_UP - 0.6)), [bx, by] = P(V(0, yy, Z_UP - 0.6 - len)); this.arrow(bx, by, ax, ay, seg(t, T_PRESS + i * 0.12, T_PRESS + i * 0.12 + 0.5) * (1 - seg(t, 15.5, 15.7)), 10 + i * 2.6); });
        const [dx, dy] = P(V(0, wl + 2, -48)), [ex, ey] = P(V(0, wl - 14, -48)); this.arrow(dx, dy, ex, ey, seg(t, 13.3, 13.8) * (1 - seg(t, 15.5, 15.7)), 22, '#ffd21f');
        if (t < 14.2) { const [x, y] = P(V(0, 22, Z_UP - 7)); this.plaque('ДАВЛЕНИЕ', x, y, x - 30 * s, y + 250 * s, seg(t, 12.4, 12.6) * (1 - seg(t, 14.05, 14.2))); } }
      if (t > T_SPRING && t < 15.75) { const [ax, ay] = P(V(0, 31, Z_UP - 0.6)), [bx] = P(V(0, 31, Z_UP - 15)); const comp = smooth(seg(t, 14.5, 15.1)) - 0.25 * Math.sin(seg(t, 15.1, 15.75) * Math.PI) * 0.4; this.spring(bx, ay, ax, win(T_SPRING, 15.75), comp); }
      if (t > 16.42 && t < 17.8) { const [x, y] = P(V(0.2, gate.position.y + 0.8, Z_UP - 0.7)); this.plaque('ЗАСЛОНКА', x, y, x + 40 * s, y - 300 * s, win(16.42, 17.8)); this.ringWaves(x, y, t, win(16.5, 17.5)); }
      if (t > 17.84 && t < 19.1) { const u = clamp(easeIn(seg(t, T_GATE1, T_JET1))); const pts = []; for (let i = 0; i <= 12; i++) pts.push(P(pipeCurve.getPoint(clamp(u - 0.25 + i / 12 * 0.25))).slice(0, 2)); this.arrowDashed(pts, t * 3, win(17.84, 19.1), '#ffffff'); }
      if (t > 19.22 && t < 20.4) { const [x, y] = P(V(0, -4.4, TURB.z)); this.plaque('ТУРБИНА', x, y, x + 40 * s, y - 320 * s, win(19.22, 20.4)); }
      if (t > 20.84 && t < 23.3) { const [x, y] = P(V(0, -4.6, TURB.z)); this.plaque('≈ ВЕНТИЛЯТОР', x, y, x, y - 340 * s, win(20.84, 23.3)); this.fan(W2 + 250 * s, this.H * 0.17, 70 * s, t * 9, win(21.0, 23.3)); }
      if (t > 23.38 && t < 24.7) { const k = win(23.38, 24.7); const y0 = this.H * 0.16; this.text('ВОЗДУХ', W2 - 190 * s, y0, 58 * s, '#ffffff', { alpha: clamp(k * 3), scale: easeOutBack(clamp(k * 3), 2) }); this.mark(W2 - 190 * s, y0 + 80 * s, false, k);
        const k2 = win(24.12, 24.7); this.text('ВОДА', W2 + 190 * s, y0, 58 * s, '#7fd4ff', { alpha: clamp(k2 * 3), scale: easeOutBack(clamp(k2 * 3), 2) }); this.mark(W2 + 190 * s, y0 + 80 * s, true, k2); }
      if (t > T_GEN && t < 26.9) { const [x, y] = P(V(0, GEN_Y + 4.2, TURB.z)); this.plaque('ГЕНЕРАТОР', x, y, x - 40 * s, y - 300 * s, win(T_GEN, 26.9)); }
      if (t > T_MAG && t < T_COIL - 0.05) { P(TURB); const cp = hudCam.position; const d = V(cp.x - TURB.x, 0, cp.z - TURB.z).normalize(); const [x, y] = P(V(TURB.x + d.x * 3.6, GEN_Y + 1.5, TURB.z + d.z * 3.6)); this.plaque('МАГНИТ', x, y, x + 40 * s, y - 330 * s, win(T_MAG, T_COIL - 0.05)); }
      if (t > T_COIL && t < 30.6) { const [x, y] = P(V(1.6, GEN_Y + 1.5, TURB.z - 3.8)); this.plaque('МЕДНАЯ КАТУШКА', x, y, x + 20 * s, y - 330 * s, win(T_COIL, 30.6)); }
      if (t > T_TOK && t < T_D + 0.2) { this.stamp('ТОК!', win(T_TOK, T_D + 0.2, 0.15), '#e8a000', 0.22, 140, -0.08); this.bolt(W2 + 260 * s, this.H * 0.22, 1.1, win(T_TOK, T_D + 0.2, 0.15)); }
      // D
      if (t > 34.0 && t < 34.95) { const [x, y] = P(V(XF.x, 2.2, XF.z + XFD / 2)); this.ringWaves(x, y, t, win(34.0, 34.95)); }
      if (t > T_SOCKET && t < T_E + 0.1) { const [x, y] = P(SOCKET, 2); this.plaque('РОЗЕТКА', x, y, x - 60 * s, y - 300 * s, win(T_SOCKET, T_E + 0.1)); this.ringWaves(x, y, t, win(T_SOCKET, T_E + 0.1)); }
      // E
      if (t > 38.88 && t < 40.4) { const y0 = this.H * 0.15; const k1 = win(38.88, 40.4), k2 = win(39.68, 40.4); this.stamp('НЕ ГОРИТ', k1, '#22a04a', 0.13, 64, -0.04); this.stamp('НЕ ДЫМИТ', k2, '#22a04a', 0.21, 64, 0.03); }
      if (t > 41.32 && t < 42.2) { const pts = [V(-9, -0.9, 56), V(-10.5, -0.9, 60.5), V(-11.5, -0.9, 65)].map((v) => P(v).slice(0, 2)); this.arrowDashed(pts, t * 2, win(41.32, 42.2)); }
      if (t > 43.8) { const k = seg(t, 43.8, 44.2); this.title('ГРАВИТАЦИЯ', this.H * 0.105, k, 82, '#ffd21f'); }
      if (t > 44.7) { const k = seg(t, 44.7, 45.1); this.title('+ РЕКА', this.H * 0.17, k, 82, '#7fd4ff'); }
      if (t > 45.88) { const [x, y] = P(V(TABLE.x - 0.05, TABLE.y + TH + 0.01, TABLE.z));  this.ringWaves(x, y, t, win(45.88, 47.2)); }
      if (t > 44.4) { const [x, y] = P(V(TABLE.x - 0.05, TABLE.y + TH + 0.01, TABLE.z)); this.battery(clamp(x + 40 * s, 170 * s, this.W - 200 * s), y - 210 * s, smooth(seg(t, 44.4, 47.6)), seg(t, 44.4, 44.8), t); }
      if (t > 47.6) { const [x, y] = P(V(TABLE.x - 0.05, TABLE.y + TH + 0.01, TABLE.z)); this.mark(clamp(x + 40 * s, 170 * s, this.W - 200 * s) + 40 * s, y - 330 * s, true, seg(t, 47.6, 48.0)); }
      this.subtitles(t); this.end(); }
  }
  const hudCam = cam.clone(); const hud = new HydroHUD();
  await Promise.all([realReady(), modelReady()]);
  // ---------- заливка срезов: у разрезанных сплошных деталей видна изнанка — красим её как сечение материала ----------
  { const hidden = new Set(hideInCut); const isHidden = (o) => { for (let p = o; p; p = p.parent) if (hidden.has(p)) return true; return false; };
    const concSet = new Set([concM, concCutM, concDarkM, floorM]); const capCache = new Map(); const frontCache = new Map();
    const capFor = (m) => { if (capCache.has(m)) return capCache.get(m); let c;
      if (concSet.has(m)) c = new THREE.MeshBasicMaterial({ map: cutT, color: 0xcfc6b8, side: THREE.BackSide });
      else if (m === statorM) c = new THREE.MeshBasicMaterial({ color: 0x3a4248, side: THREE.BackSide });
      else { const col = (m.color ? m.color.clone() : new THREE.Color(0x888888)).multiplyScalar(m.metalness > 0.5 ? 0.62 : 0.78); c = new THREE.MeshBasicMaterial({ color: col, side: THREE.BackSide }); }
      c.clippingPlanes = CLIP; capCache.set(m, c); return c; };
    const front = (m) => { if (m.side !== THREE.DoubleSide) return m; if (!frontCache.has(m)) { const f = m.clone(); f.side = THREE.FrontSide; f.clippingPlanes = CLIP; frontCache.set(m, f); } return frontCache.get(m); };
    const skipGeo = new Set(['TubeGeometry', 'PlaneGeometry', 'ShapeGeometry', 'ExtrudeGeometry', 'RingGeometry']);
    const todo = []; scene.traverse((o) => { if (!o.isMesh || Array.isArray(o.material) || !clipMats.has(o.material) && !(o.material.clippingPlanes === CLIP)) return; const m = o.material;
      if (m.transparent || m.isShaderMaterial || skipGeo.has(o.geometry.type) || o.geometry.parameters?.openEnded || isHidden(o)) return; todo.push(o); });
    for (const o of todo) { const m = o.material; o.material = front(m); const cap = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, capFor(m), o.count) : new THREE.Mesh(o.geometry, capFor(m));
      if (o.isInstancedMesh) { cap.instanceMatrix = o.instanceMatrix; cap.count = o.count; cap.frustumCulled = false; } cap.castShadow = cap.receiveShadow = false; o.add(cap); }
    console.log('[caps]', todo.length); }

  // ---------- кадр ----------
  const tmpV = V(0, 0, 0);
  let curT = 0;
  return {
    render(T) {
      curT = T;
      renderShots(T, SHOTS, dissolve, body, composer);
      CLIP.length = 0; hud.draw(T);
    },
  };
  function body(T, tw, camF) {
    const t = tw; const cut = camF.shot === 1;
    CLIP.length = 0; if (cut) CLIP.push(cutPlane);
    for (const o of hideInCut) o.visible = !cut; for (const o of onlyInCut) o.visible = cut;
    foamSpill.visible = spillA.visible = spillB.visible = camF.shot === 0; foamOut.material.opacity = cut ? 0.45 : 0.45 * (1 - seg(t, 39.6, 40.4)); foamOut.visible = foamOut.material.opacity > 0.01;
    // вода: уровень, рябь, течения
    const wl = wlAt(t, cut); resWater.position.y = wl; terrU.uCut.value = cut ? 1 : 0; terrU.uWL.value = wl - 0.05; resSec.material.uniforms.wl.value = wl; resSec.material.uniforms.time.value = t; dnSec.material.uniforms.time.value = t;
    resSec.material.uniforms.press.value = cut ? smooth(seg(t, T_PRESS, T_PRESS + 0.8)) * (1 - smooth(seg(t, 15.6, 16.4))) : 0;
    resWaterM.normalMap.offset.set(t * 0.004, t * 0.006); riverWaterM.normalMap.offset.set(t * 0.003, -t * 0.03);
    spillMats[0].map.offset.y = -t * 0.9; spillMats[1].map.offset.y = -t * 1.25; spillMats[1].map.offset.x = Math.sin(t * 0.7) * 0.03;
    foamSpill.material.map.offset.y = t * 0.12; foamOut.material.map.offset.y = t * 0.08;
    // заслонка и поток в водоводе
    const gk = cut ? smoother(seg(t, T_GATE0, T_GATE1)) : 1; gate.position.y = P_IN.y + gk * (PIPE_RV * 2 + 0.8);
    const pu = cut ? smooth(seg(t, T_GATE1 - 0.05, T_JET1 - 0.25)) : 1; const ci = pipeFlow.geometry.index.count; pipeFlow.visible = pu > 0.003; pipeFlow.geometry.setDrawRange(0, Math.ceil(ci * pu / 6) * 6);
    const cu = cut ? seg(t, T_JET1 - 0.15, T_JET1 + 0.45) : 1; caseFlow.visible = cu > 0.003; caseFlow.geometry.setDrawRange(0, Math.ceil(caseFlow.geometry.index.count * cu / 6) * 6);
    const du = cut ? seg(t, T_JET1 + 0.3, T_JET1 + 1.1) : 1; draftFlow.visible = du > 0.003; draftFlow.geometry.setDrawRange(0, Math.ceil(draftFlow.geometry.index.count * du / 6) * 6);
    if (!cut) pipeFlow.visible = caseFlow.visible = draftFlow.visible = false;
    pipeFlowM.map.offset.x = -t * 1.6; caseFlowM.map.offset.x = -t * 1.2; draftFlowM.map.offset.x = -t * 1.0;
    // вращение
    const ang = cut ? spinAngle(t) : OMEGA * t; runner.rotation.y = -ang; rotor.rotation.y = -ang; shaftMarks.rotation.y = -ang;
    // ток: свечение меди и импульсы
    const glow = cut ? smooth(seg(t, T_CUR, T_TOK)) * (0.55 + 0.45 * Math.sin(t * 11) ** 2) : 0; copperM.emissiveIntensity = glow * 0.9; copperClipM.emissiveIntensity = glow * 0.9;
    // вертушки
    pin1.userData.head.rotation.z = -t * 9.5; pin2.userData.head.rotation.z = -t * 7.5 - 1;
    // телефон
    drawPhone(smooth(seg(t, 44.4, 47.6)), t);
    // камера
    const c = camF(T, cam); focusD = Math.hypot(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]);
    const tg = V(...c.target);
    // тени: фрустум вокруг цели
    const span = clamp(focusD * 1.3, 6, 150); sun.position.copy(tg).addScaledVector(SUN_DIR, span * 2.5 + 40); sun.target.position.copy(tg);
    Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: span * 5 + 120 }); sun.shadow.camera.updateProjectionMatrix();
    // частицы
    let n = 0; const camQ = cam.quaternion;
    if (!cut) { // туман водосброса
      for (let i = 0; i < 300; i++) { const per = 2.2 + hash(i) * 1.6; const ph = (t / per + hash(i * 7.1)) % 1; const x = lerp(SPILL[0] + 0.5, SPILL[1] - 0.5, hash(i * 3.3)); const z = Z_TOE + 1 + hash(i * 5.7) * 6 + ph * 9;
        tmpV.set(x + (hash(i * 9.1) - 0.5) * 3 * ph, -0.6 + ph * (3 + hash(i * 2.2) * 7), z); mist.set(n++, tmpV, 0.42 * Math.sin(ph * Math.PI) ** 0.8, 2 + ph * 7, hash(i) * 6 + t * 0.2); }
      for (let i = 0; i < 70; i++) { const per = 1.4 + hash(i + 50) * 1.0; const ph = (t / per + hash(i * 4.4)) % 1; const s = 0.15 + hash(i * 6.6) * 0.75; const z = lerp(-10.4, Z_TOE - 1, s); const y = lerp(38.1, 1.3, s);
        tmpV.set(lerp(SPILL[0] + 0.5, SPILL[1] - 0.5, hash(i * 1.9)), y + 0.9 + ph * 1.5, z + 0.8 + ph * 1.2); mist.set(n++, tmpV, 0.25 * Math.sin(ph * Math.PI), 1.2 + ph * 2.5, hash(i) * 6); }
      for (let i = 0; i < 46; i++) { const per = 1.6 + hash(i + 90) * 1.2; const ph = (t / per + hash(i * 8.8)) % 1; const a = hash(i * 2.7) * 6.28, r = Math.sqrt(hash(i * 3.9)) * 5;
        tmpV.set(Math.sin(a) * r * 1.4, -0.9 + ph * 0.6, PH.z1 + 6 + Math.cos(a) * r * 0.8); mist.set(n++, tmpV, 0.2 * Math.sin(ph * Math.PI), 1.0 + ph * 1.6, hash(i) * 6); } }
    mist.done(n);
    let m = 0;
    if (cut && t > T_CUR - 0.3) { const L = busPath.getLength(); for (let i = 0; i < 26; i++) { const u = ((t - T_CUR) * 9 / L + i / 26) % 1; if (u < 0) continue; busPath.getPoint(u, tmpV); sparks.set(m++, tmpV, 0.9 * smooth(seg(t, T_CUR, T_CUR + 0.4)), 0.7, 0); }
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2 + t * 0.6; tmpV.set(TURB.x + Math.sin(a) * 4.12, GEN_Y + 1.5 + Math.sin(t * 7 + i) * 1.3, TURB.z + Math.cos(a) * 4.12); if (tmpV.x < -0.05) continue; sparks.set(m++, tmpV, 0.7 * glow, 0.55, 0); } }
    if (!cut && t > T_PULSE - 0.4) LINES.forEach((ln, li) => { const L = ln.getLength(); const v = 26; for (let i = 0; i < 14; i++) { const d = (t - T_PULSE) * v - i * 7; if (d < 0 || d > L) continue; ln.getPointAt(d / L, tmpV); sparks.set(m++, tmpV, 1.0, li === 1 && d > L - 12 ? 0.35 : 0.9, 0); } });
    if (!cut && t > T_SOCKET - 0.1 && t < T_E + 1) { const k = Math.exp(-Math.max(0, t - T_SOCKET) * 2.5) * smooth(seg(t, T_SOCKET - 0.1, T_SOCKET + 0.05)); tmpV.copy(SOCKET).add(V(0.05, 0, 0)); sparks.set(m++, tmpV, 0.9 * k, 0.45 * (1 + k), 0); }
    sparks.done(m);
    // деревья качаются
    for (const tr of trees) { const cr = tr.userData.crown; if (cr) cr.rotation.z = Math.sin(t * 1.1 + tr.position.x) * 0.02; }
    // свет и цвет
    scene.environmentIntensity = cut ? 1.1 : 1.0; sun.intensity = cut ? 2.3 : 2.5; if (QS.get('nosh')) sun.castShadow = false;
    scene.fog.near = cut ? 400 : 160; scene.fog.far = cut ? 2400 : 1400;
    grade.uniforms.time.value = T; grade.uniforms.flash.value = 0; grade.uniforms.fade.value = 0;
    grade.uniforms.sat.value = 1.5; grade.uniforms.contrast.value = 1.13; grade.uniforms.vignette.value = 0.18; grade.uniforms.tint.value.set(1, 1, 1);
    if (bokeh) { bokeh.uniforms.focus.value = focusD; bokeh.uniforms.aperture.value = focusD < 1.5 ? 0.0012 : focusD < 3 ? 0.0006 : focusD > 20 ? 0.00008 : 0.0002; }
  }
}
