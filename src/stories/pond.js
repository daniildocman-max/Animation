// «Пруд — умная экосистема двора» — стиль 3 (кинореализм).
// Цепляющее начало: первый кадр — готовый вечерний оазис (водопад, огни, герой в кресле); на «пустой двор» мир
// перематывается назад (stateS), дальше — стройка шаг за шагом. По просьбе пользователя переходов мало и они мягкие:
// одна непрерывная камера, планы перетекают друг в друга плавными пролётами (без свипов и вспышек).
// Разрез грунта (clipping-плоскость z = 0 + крышка-шейдер) показывает плёнку, корни, капельный полив и мульчу.
// Герой — Mixamo Remy через castMember('hero').
// Рендер: node render.js video --story stories/pond --from 0 --to 49 --w 1080 --h 1920 --q final --workers 4 --audio frames/pond_mix.wav --out renders/pond_1080x1920.mp4
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov", st=<время состояния мира>, nodof=1, noao=1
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
import { makeHouse } from './tornado_models.js';
import { castMember } from '../cast.js';
import { charactersReady } from '../characters.js';
import { loadModel, modelReady } from '../models.js';

export const DURATION = 49.0;
const QS = new URLSearchParams(location.search);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const L3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const win = (t, a, b, fi = 0.25, fo = 0.25) => smooth(seg(t, a, a + fi)) * (1 - smooth(seg(t, b - fo, b)));

// ---------------- озвучка: слова (frames/pond_words.json), текст — из сценария ----------------
const WORDS = [[0.0, 'Хотите'], [0.5, 'превратить'], [0.98, 'пустой'], [1.36, 'двор'], [1.6, 'в'], [1.9, 'настоящий'], [2.46, 'оазис?'],
  [3.1, 'Вот'], [3.36, 'как'], [3.56, 'работает'], [4.0, 'умная'], [4.48, 'экосистема'], [5.32, 'шаг'], [5.66, 'за'], [5.86, 'шагом.'],
  [6.42, 'Сначала'], [6.88, 'выкапываем'], [7.48, 'чашу'], [7.9, 'под'], [8.14, 'пруд'], [8.36, 'и'], [8.6, 'стелем'], [8.94, 'гидроизоляцию,'],
  [9.94, 'маскируя'], [10.42, 'края'], [10.78, 'камнями.'], [11.42, 'Теперь'], [11.82, 'вода'], [12.2, 'не'], [12.36, 'уйдёт'], [12.7, 'в'], [12.9, 'грунт.'],
  [13.2, 'Высаживаем'], [13.74, 'зелень'], [14.1, 'вокруг,'], [14.64, 'но'], [14.86, 'из-за'], [15.2, 'плёнки'], [15.6, 'влага'], [15.98, 'не'], [16.14, 'доходит'],
  [16.5, 'до'], [16.72, 'корней.'], [17.2, 'Решаем'], [17.62, 'это'], [17.82, 'капельным'], [18.3, 'поливом'], [18.82, 'и'], [19.0, 'мульчей'], [19.42, 'из'], [19.6, 'коры,'],
  [20.02, 'чтобы'], [20.18, 'солнце'], [20.6, 'не'], [20.76, 'сушило'], [21.24, 'землю.'], [21.74, 'От'], [21.9, 'жары'], [22.18, 'на'], [22.36, 'террасе'],
  [22.76, 'спасёт'], [23.16, 'деревянная'], [23.78, 'пергола'], [24.24, 'с'], [24.4, 'вьющимися'], [24.98, 'растениями.'], [25.84, 'Она'], [26.04, 'даёт'],
  [26.28, 'густую'], [26.82, 'тень,'], [27.16, 'но'], [27.34, 'не'], [27.5, 'мешает'], [27.92, 'ветерку.'], [28.52, 'Буду'], [28.78, 'рад'], [28.92, 'подписке.'],
  [29.54, 'Чтобы'], [29.86, 'вода'], [30.2, 'в'], [30.32, 'пруду'], [30.6, 'не'], [30.72, 'цвела'], [31.02, 'от'], [31.16, 'опавших'], [31.62, 'листьев,'],
  [32.3, 'ставим'], [32.52, 'насос'], [32.9, 'с'], [33.08, 'фильтром'], [33.48, 'и'], [33.66, 'выводим'], [34.06, 'поток'], [34.36, 'через'], [34.64, 'каскад'],
  [35.08, 'камней.'], [35.62, 'Получается'], [36.24, 'замкнутый'], [36.86, 'водопад.'], [37.38, 'На'], [37.52, 'случай'], [37.8, 'ливня'], [38.22, 'делаем'],
  [38.62, 'дренажный'], [39.2, 'перелив'], [39.64, 'в'], [39.84, 'сторону'], [40.06, 'клумб,'], [40.62, 'чтобы'], [40.76, 'не'], [40.98, 'затопить'], [41.38, 'дом.'],
  [41.78, 'Добавляем'], [42.22, 'шаговые'], [42.7, 'дорожки,'], [43.54, 'мягкий'], [43.9, 'свет'], [44.16, 'и'], [44.52, 'ваш'], [44.72, 'идеальный'],
  [45.38, 'уголок'], [45.74, 'для'], [45.96, 'отдыха'], [46.52, 'готов!'], [47.4, '']];
const KEY = new Set(['пустой', 'оазис?', 'экосистема', 'чашу', 'гидроизоляцию,', 'камнями.', 'грунт.', 'зелень', 'корней.', 'капельным', 'поливом', 'мульчей',
  'солнце', 'пергола', 'тень,', 'ветерку.', 'подписке.', 'цвела', 'насос', 'фильтром', 'каскад', 'водопад.', 'ливня', 'перелив', 'клумб,', 'дом.', 'дорожки,', 'свет', 'готов!']);

// ---------------- события (секунды «времени мира» s) ----------------
const T_REW0 = 0.98, T_REW1 = 1.78, FINAL = 48.5;              // тизер: финал → перемотка назад к пустому двору
const T_DIG0 = 6.88, T_DIG1 = 8.45, T_LIN0 = 8.6, T_LIN1 = 9.85, T_ROCK0 = 9.94, T_ROCK1 = 11.25, T_FILL0 = 11.42, T_FILL1 = 12.9;
const T_SEC0 = 11.55, T_SEC1 = 12.35, T_SECX0 = 21.25, T_SECX1 = 22.15;    // разрез: открыть / закрыть
const T_PLANT0 = 13.2, T_PLANT1 = 14.55, T_DRY0 = 14.7, T_DRY1 = 16.9, T_DRIP0 = 17.82, T_DRIP1 = 18.6, T_WET0 = 18.1, T_WET1 = 20.2, T_MUL0 = 18.85, T_MUL1 = 19.9, T_SUN = 20.05;
const T_PG0 = 23.1, T_PG1 = 24.1, T_VINE0 = 24.35, T_VINE1 = 26.2, T_WIND = 27.3, T_WAVE = 28.45;
const T_LEAF0 = 29.85, T_LEAF1 = 31.5, T_ALG0 = 30.55, T_ALG1 = 31.7, T_PUMP = 32.45, T_FILT = 33.05, T_CAS0 = 33.6, T_CAS1 = 34.5, T_FLOW = 34.6, T_LOOP = 35.62, T_CLEAN1 = 37.2;
const T_RAIN0 = 37.4, T_RAIN1 = 41.7, T_OVER = 39.15, T_PATH0 = 42.2, T_PATH1 = 43.45, T_LIGHT0 = 43.55, T_LIGHT1 = 44.35, T_SIT = 44.6;
// время состояния мира: тизер (финал) → перемотка → реальное время
const stateS = (t) => { if (QS.get('st')) return +QS.get('st'); if (t < T_REW0) return FINAL; if (t < T_REW1) { const k = seg(t, T_REW0, T_REW1); return lerp(FINAL, 0, smoother(k)); } return t; };
const rewK = (t) => (t > T_REW0 - 0.05 && t < T_REW1 + 0.1 ? Math.sin(Math.PI * seg(t, T_REW0 - 0.05, T_REW1 + 0.1)) : 0);
const rainK = (t) => (t < 30 ? 0 : smooth(seg(t, T_RAIN0, T_RAIN0 + 0.7)) * (1 - smooth(seg(t, T_RAIN1 - 0.4, T_RAIN1 + 0.4))));
const duskK = (s) => smooth(seg(s, 42.0, 44.6));

// ---------------- геометрия двора ----------------
const PC = V(1.5, 0, 0), PRX = 2.3, PRZ = 1.7, PD = 0.9, PP = 2.6;  // пруд: центр, полуоси, глубина, профиль дна
const rnAt = (x, z) => Math.hypot((x - PC.x) / PRX, (z - PC.z) / PRZ);
const bowlY = (rn, d) => (rn < 1 ? -d * (1 - Math.pow(rn, PP)) : 0);
const rimP = (phi, k = 1) => V(PC.x + Math.cos(phi) * PRX * k, 0, PC.z + Math.sin(phi) * PRZ * k);
const D2R = Math.PI / 180;
const PHI_CAS = -55 * D2R, PHI_OVER = 38 * D2R, PHI_PATH = 150 * D2R;
const inSector = (phi, c, w) => { let d = Math.atan2(Math.sin(phi - c), Math.cos(phi - c)); return Math.abs(d) < w; };
const isBedAngle = (phi) => !inSector(phi, PHI_CAS, 24 * D2R) && !inSector(phi, PHI_OVER, 15 * D2R) && !inSector(phi, PHI_PATH, 22 * D2R);
const DECK = { x0: -6.6, x1: -2.2, z0: -6.9, z1: -3.5, h: 0.3 };
const CHAIR = V(-4.75, DECK.h, -5.35), CHAIR_YAW = 0.85;
const HOUSE_Z = -7.0;
// дорожка из шаговых камней: от террасы к пруду
const PATH = [V(-3.05, 0, -3.15), V(-3.0, 0, -2.35), V(-2.95, 0, -1.55), V(-2.8, 0, -0.75), V(-2.55, 0, 0.0), V(-2.2, 0, 0.6), V(-1.75, 0, 1.0), V(-1.3, 0, 1.3)];
// перелив: от выемки в бортике к клумбе
const BED2 = V(6.4, 0, 4.4);
const OVER = [rimP(PHI_OVER, 1.02), rimP(PHI_OVER, 1.35), V(4.6, 0, 2.0), V(5.3, 0, 2.9), V(5.9, 0, 3.7)];

export async function init(renderer, W, H) {
  const scene = new THREE.Scene();
  renderer.localClippingEnabled = true;
  await realEnv(renderer, scene, { bg: 'sky_partly_cloudy_2k.hdr', bgIntensity: 1.0, exposure: 1.0 });
  scene.fog = new THREE.Fog(0xc4d0dc, 70, 520);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 1500);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

  // разрез: всё «земляное» обрезается плоскостью z = clipZ (остаётся z <= clipZ)
  const clipPlane = new THREE.Plane(V(0, 0, -1), 1e4); const CLIP = [clipPlane];
  const clipped = (m) => { m.clippingPlanes = CLIP; m.clipShadows = true; return m; };

  // ---------- свет ----------
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 70 }); scene.add(sun); scene.add(sun.target);

  // ---------- земля до горизонта (с отверстием под пруд) ----------
  const grassM = clipped(pbr('leafy_grass', [0.22, 0.22], { normalScale: 1.4, color: 0xb0d088 }));
  { const sh = new THREE.Shape(); sh.moveTo(-700, -700); sh.lineTo(700, -700); sh.lineTo(700, 700); sh.lineTo(-700, 700); sh.closePath();
    const hole = new THREE.Path(); hole.absellipse(PC.x, -PC.z, PRX, PRZ, 0, Math.PI * 2, true, 0); sh.holes.push(hole);
    const g = new THREE.ShapeGeometry(sh, 96); g.rotateX(-Math.PI / 2); const ground = new THREE.Mesh(g, grassM); ground.receiveShadow = true; scene.add(ground); }
  // пятно «пустого двора»: сухая земля, на которой потом появляются клумбы
  const dirtM = clipped(pbr('forest_ground_04', [3, 3], { normalScale: 1.2, color: 0xd8c8b0 })); dirtM.transparent = true; dirtM.depthWrite = false;
  dirtM.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec2 vLoc; varying vec3 vWq;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vLoc = position.xz; vWq = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n varying vec2 vLoc; varying vec3 vWq;').replace('#include <alphamap_fragment>', `#include <alphamap_fragment>\n if (length(vec2((vWq.x - ${PC.x.toFixed(3)}) / ${PRX.toFixed(3)}, (vWq.z - ${PC.z.toFixed(3)}) / ${PRZ.toFixed(3)})) < 1.0) discard; float rr = length(vLoc); diffuseColor.a *= smoothstep(1.0, 0.62, rr + 0.25 * (texture2D(map, vLoc * 1.7).g - 0.5));`); };
  { const g = new THREE.CircleGeometry(1, 64); g.rotateX(-Math.PI / 2); const pm = new THREE.Mesh(g, dirtM); pm.scale.set(PRX * 2.1, 1, PRZ * 2.3); pm.position.set(PC.x - 0.2, 0.006, PC.z); pm.receiveShadow = true; pm.renderOrder = 1; scene.add(pm);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i)); }
  // кромка: полоса грунта вокруг чаши (видна, пока нет камней)
  // ---------- чаша пруда (полярная сетка, глубина растёт при копании) ----------
  const NR = 26, NA = 96;
  const bowlGeo = (() => { const pos = [], uv = [], idx = []; for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) { const r = i / NR, a = j / NA * Math.PI * 2; pos.push(PC.x + Math.cos(a) * PRX * r, 0, PC.z + Math.sin(a) * PRZ * r); uv.push(Math.cos(a) * r * PRX * 0.7, Math.sin(a) * r * PRZ * 0.7); }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; })();
  const bowlM = clipped(pbr('forest_ground_04', [1, 1], { normalScale: 1.4, color: 0xb8a088 }));
  const bowl = new THREE.Mesh(bowlGeo, bowlM); bowl.receiveShadow = true; scene.add(bowl);
  let lastDepth = -1;
  const setBowl = (d) => { if (Math.abs(d - lastDepth) < 1e-4) return; lastDepth = d; const p = bowlGeo.attributes.position;
    for (let i = 0; i < p.count; i++) { const rn = rnAt(p.getX(i), p.getZ(i)); p.setY(i, bowlY(rn, d) + (rn > 0.98 ? 0.002 : 0)); } p.needsUpdate = true; bowlGeo.computeVertexNormals(); };
  // плёнка-гидроизоляция: та же сетка чуть выше дна + край на земле (rn до 1.14); раскатывается вдоль x
  const linerGeo = (() => { const pos = [], idx = []; const NR2 = 30; for (let i = 0; i <= NR2; i++) for (let j = 0; j <= NA; j++) { const r = i / NR2 * 1.14, a = j / NA * Math.PI * 2; const rr = Math.min(r, 1); const y = r < 1 ? bowlY(rr, PD) + 0.025 : 0.012 + (r - 1) * 0.02;
      pos.push(PC.x + Math.cos(a) * PRX * r, y, PC.z + Math.sin(a) * PRZ * r); }
    for (let i = 0; i < NR2; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; })();
  const linerU = { uncover: { value: -99 } };
  const linerM = clipped(new THREE.MeshPhysicalMaterial({ color: 0x141618, roughness: 0.38, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.3, side: THREE.DoubleSide }));
  linerM.onBeforeCompile = (sh) => { sh.uniforms.uncover = linerU.uncover; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vWp;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vWp; uniform float uncover;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (vWp.x > uncover + sin(vWp.z * 7.0) * 0.03) discard;'); };
  const liner = new THREE.Mesh(linerGeo, linerM); liner.receiveShadow = true; scene.add(liner);
  // рулон плёнки, который катится по краю раскрытия
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, PRZ * 2.4, 20), clipped(new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.5 }))); roll.rotation.x = Math.PI / 2; roll.castShadow = true; scene.add(roll);

  // ---------- вода ----------
  const wNorm = canvasTex(512, 512, (g, w, h) => { const r = rng(77); const img = g.createImageData(w, h); const H0 = new Float32Array(w * h);
      for (let k = 0; k < 60; k++) { const cx = r() * w, cy = r() * h, rr = 20 + r() * 90, a = r() * 0.6 + 0.2; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let dx = Math.abs(x - cx), dy = Math.abs(y - cy); dx = Math.min(dx, w - dx); dy = Math.min(dy, h - dy); const d = Math.hypot(dx, dy) / rr; if (d < 1) H0[y * w + x] += a * Math.cos(d * Math.PI * 0.5) ** 2; } }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; const hx = H0[y * w + (x + 1) % w] - H0[y * w + (x - 1 + w) % w], hy = H0[((y + 1) % h) * w + x] - H0[((y - 1 + h) % h) * w + x]; const n = V(-hx * 2, -hy * 2, 1).normalize();
        img.data[i * 4] = (n.x * 0.5 + 0.5) * 255; img.data[i * 4 + 1] = (n.y * 0.5 + 0.5) * 255; img.data[i * 4 + 2] = (n.z * 0.5 + 0.5) * 255; img.data[i * 4 + 3] = 255; } g.putImageData(img, 0, 0); }, [3, 3], false);
  const waterM = clipped(new THREE.MeshPhysicalMaterial({ color: 0x2a5a5a, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.86, normalMap: wNorm, envMapIntensity: 1.25, clearcoat: 1, clearcoatRoughness: 0.05, specularIntensity: 1 }));
  waterM.normalScale.set(0.5, 0.5);
  const water = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), waterM); water.renderOrder = 3; scene.add(water);
  const waterClean = new THREE.Color(0x24585a), waterGreen = new THREE.Color(0x4a6a24), waterDusk = new THREE.Color(0x1a3a44);
  const setWater = (lvl, t, alg, rain, dusk) => { if (lvl < -PD + 0.02) { water.visible = false; return; } water.visible = true; const rn = Math.min(1.035, Math.pow(Math.max(0, 1 + lvl / PD), 1 / PP)) + 0.006;
    water.scale.set(PRX * rn, 1, PRZ * rn); water.position.set(PC.x, lvl, PC.z); wNorm.offset.set(t * 0.012, t * 0.007); waterM.normalScale.setScalar(0.45 + rain * 0.9);
    waterM.color.copy(waterClean).lerp(waterGreen, alg).lerp(waterDusk, dusk * 0.6); waterM.roughness = 0.04 + alg * 0.25; waterM.opacity = 0.84 + alg * 0.12; };

  // ---------- крышка разреза (грунт в сечении) ----------
  const capU = { clipZ: { value: 0 }, depth: { value: PD }, liner: { value: 0 }, water: { value: -99 }, dry: { value: 0 }, wet: { value: 0 }, mulch: { value: 0 }, light: { value: 1 }, beds: { value: 0 },
    wetC: { value: [new THREE.Vector2(-1.55, -0.32), new THREE.Vector2(-2.3, -0.28), new THREE.Vector2(4.55, -0.32), new THREE.Vector2(5.3, -0.28)] } };
  const capM = new THREE.ShaderMaterial({ uniforms: capU, transparent: true, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float clipZ, depth, liner, water, dry, wet, mulch, light, beds; uniform vec2 wetC[4]; varying vec3 vW;
      float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p *= 2.07; a *= 0.5; } return s; }
      float rnOf(float x){ return length(vec2((x - ${PC.x.toFixed(3)}) / ${PRX.toFixed(3)}, (clipZ - ${PC.z.toFixed(3)}) / ${PRZ.toFixed(3)})); }
      float bowlOf(float x, float d){ float rn = rnOf(x); return rn < 1.0 ? -d * (1.0 - pow(rn, ${PP.toFixed(2)})) : 0.0; }
      void main(){ float x = vW.x, y = vW.y; float rn = rnOf(x); float by = bowlOf(x, depth);
        float bed = beds * step(1.15, rn) * (1.0 - step(1.8, rn)) * step(-0.5, -abs(clipZ));
        if (y > 0.0) { if (mulch > 0.0 && bed > 0.5 && y < 0.055 * mulch) { float c = vn(vec2(x, y) * vec2(60.0, 140.0)); gl_FragColor = vec4(vec3(0.30, 0.17, 0.08) * (0.55 + 0.7 * c) * light, 1.0); return; } discard; }
        // воздух и вода внутри чаши
        if (rn < 1.0 && y > by - 0.004) { if (y < water) { float cs = 0.5 + 0.5 * sin(x * 9.0 + y * 14.0 + fbm(vec2(x, y) * 3.0) * 6.0);
            gl_FragColor = vec4(mix(vec3(0.05, 0.22, 0.25), vec3(0.12, 0.38, 0.40), smoothstep(water - 0.6, water, y) * 0.6 + cs * 0.15) * light, 0.55); return; } discard; }
        float n = fbm(vec2(x, y) * vec2(3.0, 5.0)); float n2 = vn(vec2(x, y) * 22.0);
        vec3 top = vec3(0.22, 0.14, 0.085), sub = vec3(0.40, 0.28, 0.18), clay = vec3(0.48, 0.36, 0.24);
        float dd = -y + (n - 0.5) * 0.12; vec3 c = mix(top, sub, smoothstep(0.25, 0.5, dd)); c = mix(c, clay, smoothstep(1.2, 1.9, dd));
        c *= 0.82 + 0.36 * n2; float st = smoothstep(0.7, 0.74, fbm(vec2(x, y) * 9.0 + 3.0)); c = mix(c, vec3(0.5, 0.48, 0.44) * (0.7 + 0.5 * n2), st * 0.7);
        // сухая потрескавшаяся земля у корней
        if (dry > 0.0 && bed > 0.5 && y > -0.75) { float k = dry * smoothstep(-0.75, -0.2, y); c = mix(c, vec3(0.62, 0.52, 0.38) * (0.85 + 0.3 * n2), k * 0.75);
          float cr = abs(fbm(vec2(x * 6.0, y * 3.0)) - 0.5); c *= 1.0 - k * 0.7 * (1.0 - smoothstep(0.0, 0.025, cr)); }
        // влажные зоны от капельного полива
        if (wet > 0.0) for (int i = 0; i < 4; i++) { vec2 q = vec2(x, y) - wetC[i]; q.y *= 1.25; float r = wet * 0.48 * (0.85 + 0.3 * fbm(q * 4.0 + float(i))); float w = 1.0 - smoothstep(r * 0.55, r, length(q));
          c = mix(c, vec3(0.13, 0.085, 0.055) + vec3(0.0, 0.015, 0.03), w * 0.85); }
        // стенка вокруг чаши — плотнее и темнее
        if (rn < 1.12) c *= 0.85 + 0.15 * smoothstep(0.02, 0.2, y - by + 0.2);
        // гидроизоляция: чёрная полоса по профилю дна + край по земле
        if (liner > 0.0) { float g = (bowlOf(x + 0.01, depth) - bowlOf(x - 0.01, depth)) / 0.02; float dl = abs(y - by) / sqrt(1.0 + g * g);
          float on = rn < 1.0 ? 1.0 - smoothstep(0.022, 0.03, dl) : (rn < 1.14 ? 1.0 - smoothstep(0.012, 0.02, abs(y + 0.005)) : 0.0);
          c = mix(c, vec3(0.02), on * liner); }
        // кромка газона
        if (y > -0.035 && rn > 1.0) c = mix(c, vec3(0.16, 0.24, 0.07), 0.8);
        gl_FragColor = vec4(c * light, 1.0); }` });
  const cap = new THREE.Mesh(new THREE.PlaneGeometry(40, 6.2), capM); cap.position.set(PC.x, -3.0, 0); cap.renderOrder = 2; scene.add(cap);
  // корни растений в плоскости разреза
  const rootM = new THREE.MeshStandardMaterial({ color: 0x9a7a52, roughness: 0.9 });
  const rootSys = []; { const r = rng(61); for (const c of capU.wetC.value) { const g = new THREE.Group(); const ox = c.x; for (let k = 0; k < 9; k++) { const pts = [V(0, 0, 0)]; let x = 0, y = 0; const dir = (r() - 0.5) * 1.6; for (let j = 0; j < 6; j++) { x += dir * 0.06 + (r() - 0.5) * 0.06; y -= 0.06 + r() * 0.05; pts.push(V(x, y, 0)); }
        const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.007 + r() * 0.006, 5), rootM); g.add(m); } g.position.set(ox, 0, 0.012); g.visible = false; scene.add(g); rootSys.push(g); } }

  // ---------- камни по краю ----------
  const rockSrc = await Promise.all([loadModel('boulder_01_lod')]);
  const rockMats = []; rockSrc.forEach((m) => m.traverse((o) => { if (o.isMesh) { clipped(o.material); o.material.color.setHex(0xcfc8c0); rockMats.push(o.material); } }));
  const mkRock = (i, w) => { const src = rockSrc[0]; const o = src.clone(true); const sz = src.userData.size; const k = w / Math.max(sz.x, sz.z); o.scale.setScalar(k); const g = new THREE.Group(); g.add(o); o.position.y = -sz.y * k * 0.28; g.userData.top = sz.y * k * 0.72; return g; };
  const rimRocks = []; { const r = rng(23); const N = 40; for (let i = 0; i < N; i++) { const phi = i / N * Math.PI * 2 + 0.08; if (inSector(phi, PHI_OVER, 6 * D2R)) continue; const p = rimP(phi, 1.07 + r() * 0.05); const w = 0.5 + r() * 0.3;
      const g = mkRock(i, w * (0.7 + r() * 0.6)); g.position.copy(p); g.rotation.set((r() - 0.5) * 0.5, -phi + Math.PI / 2 + (r() - 0.5) * 1.6, (r() - 0.5) * 0.5); g.scale.y = 0.55 + r() * 0.35; scene.add(g); rimRocks.push({ g, t0: T_ROCK0 + (i / N) * (T_ROCK1 - T_ROCK0 - 0.25) + r() * 0.08, y0: p.y, sy: g.scale.y }); } }
  const placeRimRocks = (s) => { for (const k of rimRocks) { const u = s - k.t0; if (u < 0) { k.g.visible = false; continue; } k.g.visible = true; const fall = Math.max(0, 1 - u / 0.22); const b = u > 0.22 ? Math.abs(Math.sin((u - 0.22) * 18)) * Math.exp(-(u - 0.22) * 14) * 0.06 : 0;
      k.g.position.y = k.y0 + fall * fall * 1.6 + b; } };

  // ---------- растения на клумбах вокруг пруда ----------
  const plantSrc = await Promise.all([loadModel('fern_02'), loadModel('shrub_02'), loadModel('grass_medium_02')]);
  const plantMats = new Set(); plantSrc.forEach((m) => m.traverse((o) => { if (o.isMesh) { clipped(o.material); plantMats.add(o.material); o.material.userData.c0 = o.material.color.clone(); } }));
  const pieces = (src) => { const out = []; src.updateMatrixWorld(true); src.traverse((o) => { if (!o.isMesh) return; const b = new THREE.Box3().setFromObject(o); const c = b.getCenter(V(0, 0, 0)); const m = o.clone(); m.matrix.copy(o.matrixWorld); m.matrix.decompose(m.position, m.quaternion, m.scale);
      m.position.x -= c.x; m.position.z -= c.z; m.position.y -= b.min.y; const g = new THREE.Group(); g.add(m); g.userData.h = b.max.y - b.min.y; g.userData.w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z); out.push(g); }); return out; };
  const P_FERN = pieces(plantSrc[0]), P_SHRUB = pieces(plantSrc[1]), P_GRASS = pieces(plantSrc[2]);
  // процедурные цветы (кусты с цветками) — яркие пятна на клумбах
  const petalT = canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 6; i++) { g.save(); g.translate(w / 2, h / 2); g.rotate(i * Math.PI / 3); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, -h * 0.22, w * 0.11, h * 0.22, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#f0c030'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.09, 0, 7); g.fill(); });
  const flowerM = clipped(new THREE.MeshStandardMaterial({ map: petalT, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 }));
  const leafCardT = canvasTex(256, 256, (g, w, h) => { const r = rng(12); g.clearRect(0, 0, w, h); for (let i = 0; i < 60; i++) { const x = w / 2 + (r() - 0.5) * w * 0.75, y = h * 0.95 - r() * h * 0.8; g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 2.2); g.fillStyle = `hsl(${95 + r() * 30},${40 + r() * 20}%,${20 + r() * 18}%)`; g.beginPath(); g.ellipse(0, -14, 7, 16, 0, 0, 7); g.fill(); g.restore(); } });
  const bushLeafM = clipped(new THREE.MeshStandardMaterial({ map: leafCardT, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75 })); plantMats.add(bushLeafM); bushLeafM.userData.c0 = bushLeafM.color.clone();
  const makeFlowerBush = (seed, hue, size = 1) => { const g = new THREE.Group(); const r = rng(seed); const nL = 16, nF = 22;
    const lm = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.34).translate(0, 0.15, 0), bushLeafM, nL); for (let i = 0; i < nL; i++) { _e.set((r() - 0.5) * 0.5, r() * Math.PI, (r() - 0.5) * 0.5); _q.setFromEuler(_e); const k = (0.7 + r() * 0.5) * size; _m.compose(_p.set((r() - 0.5) * 0.25 * size, 0, (r() - 0.5) * 0.25 * size), _q, _s.set(k, k, k)); lm.setMatrixAt(i, _m); } lm.castShadow = true; lm.receiveShadow = true; g.add(lm);
    const fm = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.075, 0.075), flowerM, nF); const col = new THREE.Color(); for (let i = 0; i < nF; i++) { _e.set(-Math.PI / 2 + (r() - 0.5) * 0.9, 0, r() * 6); _q.setFromEuler(_e); const k = (0.8 + r() * 0.5) * size; _m.compose(_p.set((r() - 0.5) * 0.36 * size, (0.18 + r() * 0.2) * size, (r() - 0.5) * 0.36 * size), _q, _s.set(k, k, k)); fm.setMatrixAt(i, _m);
      col.setHSL(hue + (r() - 0.5) * 0.04, 0.75, 0.55 + r() * 0.15); fm.setColorAt(i, col); } g.add(fm); return g; };
  const HUES = [0.92, 0.78, 0.13, 0.0, 0.6, 0.85];
  const plants = []; // { g, t0, k, kind }
  const addPlant = (g, x, z, size, t0, rot = 0) => { g.position.set(x, 0, z); g.rotation.y = rot; g.userData.k = size; g.visible = false; scene.add(g); plants.push({ g, t0, k: size }); return g; };
  { const r = rng(31); let n = 0;
    for (let i = 0; i < 64; i++) { const phi = i / 64 * Math.PI * 2 + (r() - 0.5) * 0.08; if (!isBedAngle(phi)) continue; const ring = 1.27 + r() * 0.42; const p = rimP(phi, ring);
      const t0 = T_PLANT0 + 0.05 + ((phi + Math.PI * 1.5) % (Math.PI * 2)) / (Math.PI * 2) * (T_PLANT1 - T_PLANT0 - 0.45) + r() * 0.05; const kind = i % 5;
      let g, sz; if (kind === 0) { g = P_FERN[n % P_FERN.length].clone(true); sz = 0.85 / g.userData.w * (0.8 + r() * 0.4); } else if (kind === 1) { g = P_SHRUB[n % P_SHRUB.length].clone(true); sz = 0.62 / g.userData.h * (0.8 + r() * 0.4); }
      else if (kind === 2) { g = makeFlowerBush(100 + i, HUES[n % HUES.length], 1.0 + r() * 0.4); sz = 1; } else if (kind === 3) { g = P_GRASS[4].clone(true); sz = 1.4 + r() * 0.6; } else { g = makeFlowerBush(300 + i, HUES[(n + 3) % HUES.length], 0.9 + r() * 0.3); sz = 1; }
      n++; addPlant(g, p.x, p.z, sz, t0, r() * 6); }
    // растения ровно у плоскости разреза (их корни видны в сечении)
    capU.wetC.value.forEach((c, i) => { const g = i % 2 ? P_FERN[1].clone(true) : makeFlowerBush(900 + i, HUES[i], 1.2); addPlant(g, c.x, -0.12, i % 2 ? 0.8 / P_FERN[1].userData.w : 1, T_PLANT0 + 0.15 + i * 0.12, i); }); }
  // низкая трава-кочки по всему двору (оживает к финалу)
  const tuftT = canvasTex(256, 256, (g, w, h) => { const r = rng(5); for (let i = 0; i < 70; i++) { const x = w / 2 + (r() - 0.5) * w * 0.8; const hh = h * (0.35 + r() * 0.6); g.strokeStyle = `hsl(${80 + r() * 30},${40 + r() * 20}%,${22 + r() * 20}%)`; g.lineWidth = 3 + r() * 3; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (r() - 0.5) * 40, h - hh * 0.6, x + (r() - 0.5) * 70, h - hh); g.stroke(); } });
  const tuftM = clipped(new THREE.MeshStandardMaterial({ map: tuftT, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }));
  { const N = 9000; const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.42, 0.26).translate(0, 0.12, 0), tuftM, N); const r = rng(11); let n = 0;
    for (let i = 0; i < N * 3 && n < N; i++) { const x = (r() - 0.5) * 60, z = (r() - 0.5) * 60 - 2; if (rnAt(x, z) < 1.9 || (x > DECK.x0 - 0.3 && x < DECK.x1 + 0.3 && z > DECK.z0 - 1 && z < DECK.z1 + 0.2) || (z < HOUSE_Z && Math.abs(x + 3.5) < 6) || Math.hypot(x - BED2.x, z - BED2.z) < 1.4) continue;
      _q.setFromAxisAngle(V(0, 1, 0), r() * Math.PI); const k = 0.5 + r() * 0.7; _m.compose(_p.set(x, 0, z), _q, _s.set(k, k, k)); im.setMatrixAt(n++, _m); }
    im.count = n; im.receiveShadow = true; scene.add(im); }

  // ---------- клумбы: земля, капельный шланг, мульча ----------
  const bedRing = (() => { const pos = [], idx = []; const NA2 = 128; for (let j = 0; j <= NA2; j++) { const a = j / NA2 * Math.PI * 2; for (const k of [1.12, 1.82]) pos.push(PC.x + Math.cos(a) * PRX * k, 0.008, PC.z + Math.sin(a) * PRZ * k); }
    for (let j = 0; j < NA2; j++) { const a = j * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] * 0.8, pos[i + 2] * 0.8); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; })();
  const bedSoilM = clipped(pbr('forest_ground_04', [1, 1], { normalScale: 1.3, color: 0x8a7058 })); bedSoilM.transparent = true;
  const bedSoil = new THREE.Mesh(bedRing, bedSoilM); bedSoil.receiveShadow = true; bedSoil.renderOrder = 1; scene.add(bedSoil);
  // капельный шланг вдоль клумб (кольцо rn = 1.42), растёт по длине
  const hosePts = []; for (let j = 0; j <= 200; j++) { const a = PHI_PATH + 0.42 + j / 200 * (Math.PI * 2 - 0.84); hosePts.push(V(PC.x + Math.cos(a) * PRX * 1.44, 0.025, PC.z + Math.sin(a) * PRZ * 1.44)); }
  const hoseGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hosePts), 400, 0.016, 6); const hoseIdxN = hoseGeo.index.count;
  const hose = new THREE.Mesh(hoseGeo, clipped(new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.55 }))); hose.castShadow = true; scene.add(hose);
  const drops = []; { const dm = clipped(new THREE.MeshPhysicalMaterial({ color: 0x88c8ff, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.85, emissive: 0x2a5a88, emissiveIntensity: 0.4 }));
    for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), dm); m.scale.y = 1.4; m.visible = false; scene.add(m); const c = capU.wetC.value[i % 4]; drops.push({ m, x: c.x + ((i >> 2) % 3 - 1) * 0.12, z: -0.05 - (i % 3) * 0.25, ph: hash(i) }); } }
  // мульча: тысячи кусочков коры
  const MULN = 7000; const mulchM = clipped(pbr('bark_brown_02', [0.2, 0.2], { color: 0xc89870 })); const mulch = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.012, 0.035), mulchM, MULN);
  const mulchD = []; { const r = rng(81); while (mulchD.length < MULN) { const phi = r() * Math.PI * 2; if (!isBedAngle(phi)) continue; const k = 1.16 + r() * 0.62; const p = rimP(phi, k); mulchD.push([p.x, p.z, r() * 6, r() * 0.6, 0.012 + r() * 0.03, 0.7 + r() * 0.8, ((phi + Math.PI * 1.5) % (Math.PI * 2)) / (Math.PI * 2)]); } }
  { const c = new THREE.Color(); for (let i = 0; i < MULN; i++) { c.setHSL(0.07 + hash(i) * 0.03, 0.45, 0.22 + hash(i * 3) * 0.16); mulch.setColorAt(i, c); } }
  mulch.receiveShadow = true; mulch.castShadow = false; scene.add(mulch); let lastMul = -1;
  const placeMulch = (s) => { const k = seg(s, T_MUL0, T_MUL1); if (k === lastMul) return; lastMul = k; let n = 0;
    for (let i = 0; i < MULN; i++) { const d = mulchD[i]; const u = clamp((k - d[6] * 0.7) / 0.3); if (u <= 0) continue; const fall = (1 - easeOut(u)) * 0.5; _e.set(d[3] * 0.4, d[2], d[3] * 0.3); _q.setFromEuler(_e); _m.compose(_p.set(d[0], d[4] + fall, d[1]), _q, _s.set(d[5], d[5], d[5])); mulch.setMatrixAt(n++, _m); }
    mulch.count = n; mulch.instanceMatrix.needsUpdate = true; };

  // ---------- каскад, фильтр, насос ----------
  const casN = V(Math.cos(PHI_CAS) / PRX, 0, Math.sin(PHI_CAS) / PRZ).normalize(); // нормаль к краю
  const casP = (k) => rimP(PHI_CAS, k);
  const casYaw = Math.atan2(casN.x, casN.z);
  const casStones = []; { const r = rng(91); const steps = [[1.0, 0.16, 1.0], [1.22, 0.38, 0.95], [1.44, 0.6, 0.9], [1.68, 0.82, 0.85]];
    steps.forEach(([k, h, w], i) => { const p = casP(k); const slab = mkRock(0, w); slab.scale.set(1, (h + 0.07) / slab.userData.top, 1); const g = new THREE.Group(); g.add(slab); g.position.copy(p); g.rotation.y = casYaw + (r() - 0.5) * 0.3; g.userData = { t0: T_CAS0 + i * 0.18, h }; scene.add(g); casStones.push(g);
      for (const sd of [-1, 1]) { const q = p.clone().add(V(casN.z * sd * (w * 0.55 + 0.12), 0, -casN.x * sd * (w * 0.55 + 0.12))); const sr = mkRock(i + sd + 3, 0.6 + r() * 0.25 + h * 0.3); sr.scale.y = Math.min(0.85, (h + 0.15) / sr.userData.top); const g2 = new THREE.Group(); g2.add(sr); g2.position.copy(q); g2.rotation.y = r() * 6; g2.userData = { t0: T_CAS0 + i * 0.18 + 0.08, h }; scene.add(g2); casStones.push(g2); } }); }
  const placeCascade = (s) => { for (const g of casStones) { const u = s - g.userData.t0; g.visible = u > 0; if (!g.visible) continue; const k = easeOutBack(clamp(u / 0.3), 1.6); g.scale.set(1, Math.max(0.01, k), 1); } };
  // вода по ступеням: полосы с бегущими струями
  const flowU = { time: { value: 0 }, amt: { value: 0 }, dusk: { value: 0 } };
  const flowM = new THREE.ShaderMaterial({ uniforms: flowU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float time, amt, dusk; varying vec2 vUv; float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
      void main(){ if (vUv.y > amt) discard; float s = vn(vec2(vUv.x * 26.0, vUv.y * 2.5 - time * 4.5)) * 0.6 + vn(vec2(vUv.x * 60.0, vUv.y * 5.0 - time * 7.0)) * 0.4;
        float edge = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x); float st = pow(s, 2.2); vec3 c = mix(vec3(0.42, 0.62, 0.66), vec3(1.0), smoothstep(0.2, 0.7, st)); c *= mix(1.0, 0.6, dusk);
        gl_FragColor = vec4(c, edge * (0.14 + 0.8 * st) * smoothstep(amt, amt - 0.05, vUv.y)); }` });
  const flows = []; { const steps = [[1.68, 0.82], [1.44, 0.6], [1.22, 0.38], [1.0, 0.16], [0.86, -0.1]];
    for (let i = 0; i < 4; i++) { const [k0, h0] = steps[i], [k1, h1] = steps[i + 1]; const a = casP(k0 - 0.12), b = casP(k1 + 0.02); const pts = []; for (let j = 0; j <= 12; j++) { const u = j / 12; const fu = Math.min(1, u * 1.6); const y = lerp(h0 + 0.03, h1 + 0.02, u < 0.35 ? 0 : easeIn((u - 0.35) / 0.65)); pts.push(V(lerp(a.x, b.x, u), y, lerp(a.z, b.z, u))); }
      const wd = 0.32 - i * 0.03; const geo = new THREE.BufferGeometry(); const pos = [], uv = [], idx = []; const side = V(casN.z, 0, -casN.x).multiplyScalar(wd / 2);
      pts.forEach((p, j) => { pos.push(p.x - side.x, p.y, p.z - side.z, p.x + side.x, p.y, p.z + side.z); uv.push(0, j / 12, 1, j / 12); if (j < 12) { const o = j * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } });
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); const m = new THREE.Mesh(geo, flowM.clone()); m.material.uniforms = { time: flowU.time, amt: { value: 0 }, dusk: flowU.dusk }; m.renderOrder = 5; scene.add(m); flows.push(m); } }
  const puffT = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.8)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const foam = []; for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xf0f8ff, transparent: true, depthWrite: false, opacity: 0 })); s.renderOrder = 6; scene.add(s); foam.push({ s, i, ph: hash(i * 3.3) }); }
  const placeFlow = (s, t) => { const k = smooth(seg(s, T_FLOW, T_FLOW + 0.5)); flows.forEach((m, i) => { m.material.uniforms.amt.value = clamp(k * 4 - i); m.visible = k > 0; });
    const base = casP(0.86); for (const f of foam) { const step = f.i % 4; const p = step === 3 ? base : casP([1.4, 1.18, 0.96][step]); const u = (t * 1.6 + f.ph) % 1; f.s.position.set(p.x + Math.sin(f.i * 2.1) * 0.15, (step === 3 ? -0.08 : [0.4, 0.18, -0.02][step]) + u * 0.12, p.z + Math.cos(f.i * 1.3) * 0.12);
      const sz = 0.18 + u * 0.22; f.s.scale.set(sz, sz, 1); f.s.material.opacity = (k > 0.6 ? 0.5 : 0) * Math.sin(u * Math.PI) * (step === 3 ? 1 : 0.6); } };
  // фильтр (за верхним камнем) и насос на дне
  const filt = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.42), new THREE.MeshStandardMaterial({ color: 0x2f6a3a, roughness: 0.5 })); b.position.y = 0.21; filt.add(b); const lid = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.44), new THREE.MeshStandardMaterial({ color: 0x1f3a24, roughness: 0.5 })); lid.position.y = 0.44; filt.add(lid);
    filt.traverse((o) => { o.castShadow = true; }); filt.position.copy(casP(1.95)); filt.rotation.y = casYaw; scene.add(filt); }
  const pump = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.24), new THREE.MeshStandardMaterial({ color: 0x3a3e44, roughness: 0.4, metalness: 0.4 })); b.position.y = 0.1; pump.add(b); const g = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.26), new THREE.MeshStandardMaterial({ color: 0x15181a, roughness: 0.7 })); g.position.y = 0.06; pump.add(g); scene.add(pump); }
  const PUMP_P = V(PC.x + 0.55, -PD + 0.05, PC.z - 0.35);
  const pumpHosePts = [V(PUMP_P.x + 0.1, PUMP_P.y + 0.12, PUMP_P.z), V(PC.x + 0.95, -0.55, PC.z - 0.6), V(casP(0.97).x, -0.05, casP(0.97).z), V(casP(1.15).x, 0.06, casP(1.15).z), V(casP(1.7).x, 0.1, casP(1.7).z), V(casP(1.9).x, 0.25, casP(1.9).z)];
  const pumpHose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pumpHosePts), 80, 0.025, 6), new THREE.MeshStandardMaterial({ color: 0x111316, roughness: 0.5 })); pumpHose.castShadow = true; scene.add(pumpHose);
  const placePump = (s) => { const u = seg(s, T_PUMP, T_PUMP + 0.5); pump.visible = s > T_PUMP; pump.position.set(PUMP_P.x, lerp(1.2, PUMP_P.y, easeIn(u)), PUMP_P.z); pump.rotation.y = 0.4 + (1 - u) * 1.2;
    pumpHose.visible = s > T_PUMP + 0.35; filt.visible = s > T_FILT; filt.scale.setScalar(easeOutBack(seg(s, T_FILT, T_FILT + 0.3), 1.8) || 0.001); };

  // ---------- листья на воде ----------
  const leafT = canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2, 4); g.bezierCurveTo(w * 0.95, h * 0.3, w * 0.8, h * 0.8, w / 2, h - 4); g.bezierCurveTo(w * 0.2, h * 0.8, w * 0.05, h * 0.3, w / 2, 4); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2, 6); g.lineTo(w / 2, h - 6); g.stroke(); });
  const LEAVES = 46; const leavesM = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.11), new THREE.MeshStandardMaterial({ map: leafT, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 }), LEAVES); leavesM.frustumCulled = false; scene.add(leavesM);
  { const c = new THREE.Color(); for (let i = 0; i < LEAVES; i++) { c.setHSL(0.06 + hash(i) * 0.08, 0.7, 0.32 + hash(i * 2) * 0.18); leavesM.setColorAt(i, c); } }
  const leafD = []; { const r = rng(55); for (let i = 0; i < LEAVES; i++) { const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * 0.85; leafD.push({ x: PC.x + Math.cos(a) * PRX * rr, z: PC.z + Math.sin(a) * PRZ * rr, t0: T_LEAF0 + r() * (T_LEAF1 - T_LEAF0 - 0.6), h: 2.5 + r() * 2.5, sw: r() * 6, sp: 0.6 + r() * 0.8, out: r() * 0.5 }); } }
  const placeLeaves = (s, t, lvl) => { let n = 0; if (s > T_LEAF0 && s < T_CLEAN1 + 0.3) for (const L of leafD) { const u = s - L.t0; if (u < 0) continue; const fall = 1.1; let x = L.x, z = L.z, y;
      if (u < fall) { const k = u / fall; y = lvl + 0.01 + (1 - k) * L.h; x += Math.sin(u * 5 + L.sw) * 0.25 * (1 - k); z += Math.cos(u * 4 + L.sw) * 0.2 * (1 - k); } else y = lvl + 0.01;
      // фильтр вытягивает листья к каскаду
      const cl = seg(s, T_LOOP + L.out, T_LOOP + L.out + 1.0); const cp = casP(0.75); x = lerp(x, cp.x, easeIn(cl)); z = lerp(z, cp.z, easeIn(cl)); const sc = 1 - cl;
      if (sc <= 0.02) continue; _e.set(u < fall ? Math.sin(u * 7 + L.sw) * 1.2 : -Math.PI / 2, L.sw + t * 0.1, u < fall ? Math.cos(u * 6) * 0.8 : 0); _q.setFromEuler(_e); _m.compose(_p.set(x, y, z), _q, _s.set(sc, sc, sc)); leavesM.setMatrixAt(n++, _m); }
    leavesM.count = n; leavesM.instanceMatrix.needsUpdate = true; };

  // ---------- перелив: канава из гальки к клумбе ----------
  const overCurve = new THREE.CatmullRomCurve3(OVER.map((p) => p.clone()));
  { const r = rng(44); const N = 260; const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 1), new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: 0.8 }), N); const c = new THREE.Color();
    for (let i = 0; i < N; i++) { const u = r(); const p = overCurve.getPointAt(u); const tg = overCurve.getTangentAt(u); const side = (r() - 0.5) * 0.42; _q.setFromEuler(_e.set(r() * 3, r() * 3, r() * 3)); const k = 0.5 + r() * 0.9;
      _m.compose(_p.set(p.x + tg.z * side, 0.0 + r() * 0.015, p.z - tg.x * side), _q, _s.set(k, k * 0.55, k)); im.setMatrixAt(i, _m); c.setHSL(0.08, 0.06, 0.45 + r() * 0.25); im.setColorAt(i, c); }
    im.receiveShadow = true; im.castShadow = true; scene.add(im); }
  const overFlowGeo = (() => { const pos = [], uv = [], idx = []; const N = 40; for (let j = 0; j <= N; j++) { const u = j / N; const p = overCurve.getPointAt(u), tg = overCurve.getTangentAt(u); const wd = 0.16; pos.push(p.x + tg.z * wd, 0.03, p.z - tg.x * wd, p.x - tg.z * wd, 0.03, p.z + tg.x * wd); uv.push(0, u, 1, u); if (j < N) { const o = j * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; })();
  const overM = flowM.clone(); overM.uniforms = { time: flowU.time, amt: { value: 0 }, dusk: flowU.dusk }; const overFlow = new THREE.Mesh(overFlowGeo, overM); overFlow.renderOrder = 5; scene.add(overFlow);
  // клумба, куда уходит вода
  { const ring = new THREE.Group(); const r = rng(71); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const g = mkRock(i, 0.3 + r() * 0.12); g.scale.y = 0.5; g.position.set(BED2.x + Math.cos(a) * 1.1, 0, BED2.z + Math.sin(a) * 1.1); g.rotation.y = r() * 6; ring.add(g); }
    const soil = new THREE.Mesh(new THREE.CircleGeometry(1.05, 48).rotateX(-Math.PI / 2), pbr('forest_ground_04', [2, 2], { color: 0x7a5a40 })); soil.position.set(BED2.x, 0.02, BED2.z); soil.receiveShadow = true; ring.add(soil); scene.add(ring);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + r(), d = r() * 0.75; const g = makeFlowerBush(500 + i, HUES[i % HUES.length], 1.1 + r() * 0.4); g.position.set(BED2.x + Math.cos(a) * d, 0.02, BED2.z + Math.sin(a) * d); scene.add(g); } }

  // ---------- терраса, дом, пергола ----------
  const house = realHouse(makeHouse(9.5, 7, 3.3, '#ece2d0', '#6a4030', 3, 1), '#ece2d0'); house.position.set(-3.6, 0, HOUSE_Z - 3.5); scene.add(house);
  const plankM = pbr('brown_planks_03', [3, 2], { color: 0xc8a882, normalScale: 1.2 });
  { const deck = new THREE.Mesh(new THREE.BoxGeometry(DECK.x1 - DECK.x0, DECK.h, DECK.z1 - DECK.z0), plankM); deck.position.set((DECK.x0 + DECK.x1) / 2, DECK.h / 2, (DECK.z0 + DECK.z1) / 2); deck.castShadow = deck.receiveShadow = true; scene.add(deck);
    const st = new THREE.Mesh(new THREE.BoxGeometry(1.2, DECK.h / 2, 0.4), plankM); st.position.set(-3.05, DECK.h / 4, DECK.z1 + 0.2); st.castShadow = st.receiveShadow = true; scene.add(st); }
  const [chairSet, potA, potB, lantern, gnome, can] = await Promise.all([loadModel('outdoor_table_chair_set_01'), loadModel('potted_plant_02_lod'), loadModel('potted_plant_02_lod'), loadModel('Lantern_01_lod'), loadModel('garden_gnome_lod'), loadModel('watering_can_metal_01')]);
  chairSet.position.set(CHAIR.x, DECK.h, CHAIR.z); chairSet.rotation.y = CHAIR_YAW + Math.PI; scene.add(chairSet);
  potA.position.set(-6.2, DECK.h, -6.5); potA.scale.setScalar(1.1); scene.add(potA); potB.position.set(-2.5, DECK.h, -6.5); scene.add(potB);
  lantern.position.set(-4.2, DECK.h + 0.73, -5.05); lantern.scale.setScalar(1.1); scene.add(lantern);
  gnome.position.set(PC.x - 2.75, 0, PC.z - 1.1); gnome.rotation.y = 0.9; gnome.scale.setScalar(0.8); scene.add(gnome);
  can.position.set(-2.2, DECK.h, -3.85); can.rotation.y = 2.2; scene.add(can);
  const woodM = pbr('weathered_brown_planks', [0.4, 2], { color: 0xd8b890 });
  const perg = new THREE.Group(); scene.add(perg); const pergParts = [];
  const PX = [-6.35, -2.45], PZ = [-6.65, -3.75], PH = 2.55;
  for (const x of PX) for (const z of PZ) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, PH, 0.14), woodM); m.geometry.translate(0, PH / 2, 0); m.position.set(x, DECK.h, z); m.castShadow = m.receiveShadow = true; perg.add(m); pergParts.push({ m, t0: T_PG0 + pergParts.length * 0.09, kind: 'post' }); }
  for (const z of PZ) { const m = new THREE.Mesh(new THREE.BoxGeometry(PX[1] - PX[0] + 0.7, 0.2, 0.08), woodM); m.position.set((PX[0] + PX[1]) / 2, DECK.h + PH + 0.08, z); m.castShadow = true; perg.add(m); pergParts.push({ m, t0: T_PG0 + 0.45 + pergParts.length * 0.03, kind: 'beam', y: m.position.y }); }
  for (let i = 0; i < 10; i++) { const x = PX[0] - 0.2 + i * (PX[1] - PX[0] + 0.4) / 9; const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, PZ[1] - PZ[0] + 0.6), woodM); m.position.set(x, DECK.h + PH + 0.25, (PZ[0] + PZ[1]) / 2); m.castShadow = true; perg.add(m); pergParts.push({ m, t0: T_PG0 + 0.6 + i * 0.035, kind: 'beam', y: m.position.y }); }
  // табличка-пасхалка «ПОДПИШИСЬ» на балке перголы
  const signT = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#7a5434'; g.fillRect(0, 0, w, h); const r = rng(8); for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(${r() > 0.5 ? '40,24,12' : '160,120,80'},${0.15 + r() * 0.2})`; g.lineWidth = 1 + r() * 2; g.beginPath(); const y = r() * h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 10, w * 0.7, y + (r() - 0.5) * 10, w, y + (r() - 0.5) * 8); g.stroke(); }
    g.font = '800 70px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(30,16,6,0.85)'; g.fillText('ПОДПИШИСЬ', w / 2 + 2, h / 2 + 4); g.fillStyle = '#f2e2c4'; g.fillText('ПОДПИШИСЬ', w / 2, h / 2);
    g.strokeStyle = 'rgba(30,16,6,0.6)'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.27, 0.035), [woodM, woodM, woodM, woodM, new THREE.MeshStandardMaterial({ map: signT, roughness: 0.8 }), woodM]); sign.position.set(-3.85, DECK.h + PH - 0.18, PZ[1] + 0.06); sign.castShadow = true; perg.add(sign);
  const chainM = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: 0.6, roughness: 0.4 }); for (const sx of [-0.45, 0.45]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 4), chainM); c.position.set(-3.85 + sx, DECK.h + PH + 0.0, PZ[1] + 0.06); perg.add(c); }
  const placePerg = (s) => { for (const p of pergParts) { const u = seg(s, p.t0, p.t0 + 0.3); p.m.visible = u > 0; if (p.kind === 'post') p.m.scale.set(1, Math.max(0.001, easeOutBack(u, 1.2)), 1); else p.m.position.y = p.y + (1 - easeOut(u)) * 1.2; }
    sign.visible = s > T_PG1 + 0.1; };
  // вьющиеся растения: листья растут по столбам и по балкам
  const vineT = canvasTex(256, 256, (g, w, h) => { const r = rng(19); g.clearRect(0, 0, w, h); for (let i = 0; i < 26; i++) { const x = w / 2 + (r() - 0.5) * w * 0.7, y = h / 2 + (r() - 0.5) * h * 0.7; g.save(); g.translate(x, y); g.rotate(r() * 6); const L = 34 + r() * 18; g.fillStyle = `hsl(${92 + r() * 30},${45 + r() * 20}%,${22 + r() * 16}%)`;
      g.beginPath(); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.55; g.ellipse(Math.cos(a) * L * 0.3, Math.sin(a) * L * 0.3, L * 0.22, L * 0.34, a + Math.PI / 2, 0, 7); } g.fill(); g.restore(); } });
  const vineM = new THREE.MeshStandardMaterial({ map: vineT, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.7 });
  const VN = 2800; const vines = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.27, 0.27), vineM, VN); vines.castShadow = true; vines.receiveShadow = true; vines.frustumCulled = false; scene.add(vines);
  const vineD = []; { const r = rng(29); for (let i = 0; i < VN; i++) { let p, g; const q = r();
      if (q < 0.3) { const x = PX[i % 2], z = PZ[(i >> 1) % 2]; const h = r() * PH; const a = h * 4 + r() * 1.5; p = V(x + Math.cos(a) * 0.12, DECK.h + h, z + Math.sin(a) * 0.12); g = h / PH * 0.45; }
      else { const x = PX[0] - 0.3 + r() * (PX[1] - PX[0] + 0.6), z = PZ[0] - 0.25 + r() * (PZ[1] - PZ[0] + 0.5); p = V(x, DECK.h + PH + 0.22 + (r() - 0.4) * 0.22, z); const d = Math.min(Math.hypot(x - PX[0], z - PZ[0]), Math.hypot(x - PX[1], z - PZ[0]), Math.hypot(x - PX[0], z - PZ[1]), Math.hypot(x - PX[1], z - PZ[1])); g = 0.45 + d / 2.6 * 0.55; }
      vineD.push({ p, g: clamp(g + (r() - 0.5) * 0.08), r: [r() * 6, r() * 6, r() * 6], k: 0.6 + r() * 0.7, hang: q > 0.88 ? r() * 0.5 : 0 }); } }
  const vcol = new THREE.Color(); for (let i = 0; i < VN; i++) { vcol.setHSL(0.26 + hash(i) * 0.06, 0.45, 0.42 + hash(i * 5) * 0.2); vines.setColorAt(i, vcol); }
  let lastVine = -1;
  const placeVines = (s, t) => { const gr = seg(s, T_VINE0, T_VINE1); const wind = s > T_WIND ? 1 : 0; if (gr === lastVine && !wind && gr < 1) return; lastVine = gr; let n = 0;
    for (const d of vineD) { const k = smooth(clamp((gr - d.g) * 6)); if (k <= 0.01) continue; const sw = Math.sin(t * 2.2 + d.r[0]) * 0.12 * wind; _e.set(d.r[0] + sw, d.r[1], d.r[2] + sw); _q.setFromEuler(_e); const sc = d.k * k; _m.compose(_p.set(d.p.x, d.p.y - d.hang * k, d.p.z), _q, _s.set(sc, sc, sc)); vines.setMatrixAt(n++, _m); }
    vines.count = n; vines.instanceMatrix.needsUpdate = true; };
  // гирлянда на перголе
  const bulbM = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffc870, emissiveIntensity: 0 });
  const garland = new THREE.Group(); scene.add(garland); { const wireM = new THREE.MeshBasicMaterial({ color: 0x222222 });
    for (const [a, b] of [[V(PX[0], DECK.h + PH, PZ[1]), V(PX[1], DECK.h + PH, PZ[1])], [V(PX[0], DECK.h + PH, PZ[0]), V(PX[1], DECK.h + PH, PZ[1])], [V(PX[1], DECK.h + PH, PZ[0]), V(PX[0], DECK.h + PH, PZ[1])]]) { const pts = []; for (let k = 0; k <= 16; k++) { const u = k / 16; pts.push(V(lerp(a.x, b.x, u), lerp(a.y, b.y, u) - Math.sin(u * Math.PI) * 0.35, lerp(a.z, b.z, u))); }
      garland.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.006, 4), wireM)); for (let k = 1; k < 16; k += 1.5) { const p = pts[Math.floor(k)]; const bl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), bulbM); bl.position.copy(p).add(V(0, -0.04, 0)); garland.add(bl); } } }
  // садовые фонарики вдоль дорожки и у пруда
  const lampM = new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: 0xffc070, emissiveIntensity: 0 }); const lampPostM = new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.4, metalness: 0.6 });
  const lamps = []; [[-3.6, -2.0], [-3.35, -0.2], [-2.9, 1.3], [-0.3, 2.3], [3.5, 2.6], [4.9, -0.2], [2.6, -2.8], [6.4, 3.0]].forEach(([x, z], i) => { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.5, 10), lampPostM); p.position.y = 0.25; g.add(p);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), lampM); h.position.y = 0.56; g.add(h); const cp = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.08, 12), lampPostM); cp.position.y = 0.66; g.add(cp); g.position.set(x, 0, z); g.traverse((o) => { o.castShadow = true; }); scene.add(g); lamps.push({ g, t0: T_LIGHT0 + i * 0.1 }); });
  const lampMs = lamps.map(() => lampM.clone()); lamps.forEach((l, i) => l.g.children[1].material = lampMs[i]);
  const pondLight = new THREE.PointLight(0x7ad0ff, 0, 4.5, 1.6); pondLight.position.set(PC.x, -0.35, PC.z); scene.add(pondLight);
  const deckLight = new THREE.PointLight(0xffb868, 0, 7, 1.6); deckLight.position.set(-4.4, DECK.h + PH - 0.3, -5.2); scene.add(deckLight);
  const pathLight = new THREE.PointLight(0xffc070, 0, 6, 1.6); pathLight.position.set(-3.0, 0.7, 0.4); scene.add(pathLight);
  // шаговые камни дорожки
  const pathStones = PATH.map((p, i) => { const g = mkRock(0, 0.5); g.scale.y = 0.1; g.children[0].position.y = -0.02; g.position.copy(p); g.rotation.y = i * 1.7; scene.add(g); return { g, t0: T_PATH0 + i * 0.13 }; });
  const placePath = (s) => { for (const p of pathStones) { const u = seg(s, p.t0, p.t0 + 0.28); p.g.visible = u > 0; if (u > 0) { const k = easeOutBack(u, 2); p.g.scale.set(k, 0.1 * k, k); } } };

  // ---------- забор, соседи, деревья до горизонта ----------
  const fenceM = pbr('weathered_brown_planks', [0.25, 1], { color: 0xd0bca0 });
  { const N = 260; const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 1.6, 0.025), fenceM, N); let n = 0; const add = (x, z, ry) => { _q.setFromAxisAngle(V(0, 1, 0), ry); _m.compose(_p.set(x, 0.8, z), _q, _s.set(1, 1 + hash(n) * 0.03, 1)); im.setMatrixAt(n++, _m); };
    for (let z = -13; z < 13; z += 0.14) { add(-11, z, Math.PI / 2); if (n >= N) break; } for (let z = -13; z < 13 && n < N; z += 0.14) add(11, z, Math.PI / 2);
    im.count = n; im.castShadow = true; im.receiveShadow = true; scene.add(im);
    const im2 = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 1.6, 0.025), fenceM, 170); n = 0; for (let x = -11; x < 11 && n < 170; x += 0.14) { _m.compose(_p.set(x, 0.8, -13), _q.identity(), _s.set(1, 1, 1)); im2.setMatrixAt(n++, _m); } im2.count = n; im2.castShadow = true; scene.add(im2); }
  const trees = []; { const r = rng(4); const spots = [[5.4, -4.1, 5.4], [-9.2, 3.5, 6.2], [9.0, -7.5, 6.8], [9.8, -2.2, 5.6], [-13.0, -17.0, 6.6], [3.5, -11.5, 7.0]];
    for (let i = 0; i < 46; i++) { const a = r() * Math.PI * 2, d = 18 + r() * 110; spots.push([Math.cos(a) * d, Math.sin(a) * d, 5 + r() * 4]); }
    spots.forEach(([x, z, h], i) => { const tr = makeRealTree(h, i + 3); tr.position.set(x, 0, z); tr.rotation.y = i * 1.3; scene.add(tr); trees.push(tr); }); }
  [[-16, -20, 0.2, '#e8dcc0', 1], [10, -22, -0.3, '#d8e4e8', 2], [-24, 6, 1.4, '#f0e0d0', 3], [22, 4, -1.3, '#e0d8c8', 4], [-20, 26, 2.8, '#e8e0d0', 5], [18, 28, 3.3, '#d8d0c0', 6], [0, 34, 3.1, '#ece4d4', 7]]
    .forEach(([x, z, ry, wc, sd]) => { const h = realHouse(makeHouse(7 + (sd % 2) * 1.5, 6, 3.2, wc, '#8a3a2a', sd, 1), wc); h.position.set(x, 0, z); h.rotation.y = ry; scene.add(h); });
  { const hm = pbr('leafy_grass', [60, 30], { color: 0x7aa060 }); const r = rng(9); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + r() * 0.3, d = 260 + r() * 120; const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), hm); hl.scale.set(90 + r() * 80, 12 + r() * 18, 60 + r() * 50); hl.position.set(Math.cos(a) * d, -2, Math.sin(a) * d); hl.rotation.y = r() * 3; scene.add(hl); } }
  { const r = rng(14); const N = 900; const cm = new THREE.MeshStandardMaterial({ color: 0x3f6a32, roughness: 1 }); const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), cm, N);
    for (let i = 0; i < N; i++) { const a = r() * Math.PI * 2, d = 110 + r() * 150; const h = 4 + r() * 5; _s.set(h * (0.5 + r() * 0.3), h * 0.75, h * (0.5 + r() * 0.3)); _m.compose(V(Math.cos(a) * d, h * 0.7, Math.sin(a) * d), _q.identity(), _s); im.setMatrixAt(i, _m); im.setColorAt(i, new THREE.Color().setHSL(0.25 + r() * 0.06, 0.4, 0.2 + r() * 0.1)); } scene.add(im); }

  // ---------- куча земли ----------
  const pile = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), clipped(pbr('forest_ground_04', [2, 2], { normalScale: 1.5, color: 0xa08068 }))); pile.position.set(PC.x - 0.9, 0, PC.z - 3.0); pile.castShadow = pile.receiveShadow = true; scene.add(pile);
  { const p = pile.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) * (1 + 0.22 * Math.sin(x * 7 + z * 5) * Math.cos(z * 6 - x * 3)) * (0.9 + 0.2 * hash(Math.floor(x * 9) + Math.floor(z * 9) * 31))); } pile.geometry.computeVertexNormals(); }

  // ---------- дождь ----------
  const RN = 1400; const rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.006, 0.42, 0.006), new THREE.MeshBasicMaterial({ color: 0xc8d4e0, transparent: true, opacity: 0.5, depthWrite: false }), RN); rain.frustumCulled = false; scene.add(rain);
  const rainD = []; { const r = rng(3); for (let i = 0; i < RN; i++) rainD.push([(r() - 0.5) * 16, r() * 9, (r() - 0.5) * 16, 8 + r() * 4]); }
  const splashes = []; { for (let i = 0; i < 30; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.02, 0.035, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xdfe8f0, transparent: true, opacity: 0, depthWrite: false })); scene.add(m); splashes.push({ m, x: PC.x + (hash(i) - 0.5) * PRX * 1.4, z: PC.z + (hash(i * 7) - 0.5) * PRZ * 1.4, ph: hash(i * 3) }); } }
  const placeRain = (t, k, lvl) => { rain.visible = k > 0.01; splashes.forEach((sp) => { sp.m.visible = k > 0.01 && water.visible; }); if (!rain.visible) return; const c = cam.position; let n = 0;
    for (const d of rainD) { if (Math.abs(d[0]) < 1.6 && Math.abs(d[2] - 4) < 2.5) continue; const y = ((d[1] - t * d[3]) % 9 + 9) % 9; _m.compose(_p.set(c.x + d[0], y - 0.5, c.z - 4 + d[2]), _q.setFromEuler(_e.set(0.08, 0, 0.05)), _s.set(1, 1, 1)); rain.setMatrixAt(n++, _m); }
    rain.count = Math.floor(n * k); rain.instanceMatrix.needsUpdate = true;
    for (const sp of splashes) { const u = (t * 2.2 + sp.ph) % 1; sp.m.position.set(sp.x, lvl + 0.01, sp.z); sp.m.scale.setScalar(1 + u * 4); sp.m.material.opacity = (1 - u) * 0.6 * k; } };

  // ---------- герой ----------
  const hero = await castMember('hero'); scene.add(hero);
  const spade = await loadModel('rusted_spade_01'); scene.add(spade);
  const vW = hero.speed('Walk') || 1.5, vR = hero.speed('Run') || 3.5;
  const B = (n) => hero.getObjectByName('mixamorig' + n);
  const bHead = B('Head'), bNeck = B('Neck'), bHandR = B('RightHand'), bHandL = B('LeftHand');
  const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const pathLen = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += pts[i].distanceTo(pts[i - 1]); return L; };
  const alongPath = (pts, d) => { for (let i = 1; i < pts.length; i++) { const l = pts[i].distanceTo(pts[i - 1]); if (d <= l || i === pts.length - 1) { const u = clamp(d / l); return { p: pts[i - 1].clone().lerp(pts[i], u), yaw: yawTo(pts[i - 1], pts[i]) }; } d -= l; } return { p: pts[pts.length - 1].clone(), yaw: 0 }; };
  const HA = V(-1.28, 0, 0.12), HB = V(-0.15, 0, -2.2), HD = V(-3.3, DECK.h, -4.45), HE = V(-1.15, 0, 1.28), HC = (() => { const a = CHAIR_YAW + Math.PI, lx = 0.03, lz = 0.57; return V(CHAIR.x + lx * Math.cos(a) + lz * Math.sin(a) + Math.sin(CHAIR_YAW) * 0.06, DECK.h, CHAIR.z - lx * Math.sin(a) + lz * Math.cos(a) + Math.cos(CHAIR_YAW) * 0.06); })();
  const HC0 = HC.clone().add(V(Math.sin(CHAIR_YAW) * 0.45, 0, Math.cos(CHAIR_YAW) * 0.45));
  const W1 = [HA, V(-0.9, 0, -1.2), HB];                                   // к месту посадки
  const W2 = [HB, V(-1.8, 0, -2.6), V(-3.05, 0, -3.05), V(-3.2, DECK.h, -3.95), HD];   // на террасу
  const W3 = [HD, V(-3.2, DECK.h, -3.95), V(-3.05, 0, -3.05), V(-2.95, 0, -1.4), V(-2.6, 0, 0.0), V(-2.0, 0, 0.85), HE]; // к пруду
  const W4 = [HE, V(-2.0, 0, 0.85), V(-2.6, 0, 0.0), V(-2.95, 0, -1.4), V(-3.05, 0, -3.05), V(-3.3, DECK.h, -3.95), V(-3.9, DECK.h, -4.6), HC0]; // бегом под перголу
  const L1 = pathLen(W1), L2 = pathLen(W2), L3w = pathLen(W3), L4 = pathLen(W4);
  const S_W1 = 11.45, S_W2 = 21.45, S_W3 = 29.6, S_W4 = 37.75;
  let spadeInHand = false;
  const heroAt = (s, t) => {
    let p = HA.clone(), yaw = 0.45, look = 0; spadeInHand = false;
    const deckY = (q) => { if (q.x < DECK.x1 + 0.05 && q.z < DECK.z1 + 0.05) q.y = DECK.h; else if (q.x < DECK.x1 + 0.05 && q.z < DECK.z1 + 0.42) q.y = DECK.h / 2; else q.y = 0; return q; };
    if (s < 6.4) { hero.anim('Idle', s + 1.0); yaw = 0.45; }
    else if (s < T_DIG0) { hero.anim('Idle', s + 1.0); yaw = lerp(0.45, Math.PI / 2, smooth(seg(s, 6.4, 6.85))); spadeInHand = s > 6.6; }
    else if (s < T_DIG1 + 0.15) { hero.anim('Digging', (s - T_DIG0) * 1.25 + 0.4, { mix: 'Idle', mixT: s, k: 1 - smooth(seg(s, T_DIG0, T_DIG0 + 0.3)) }); yaw = Math.PI / 2; spadeInHand = true; }
    else if (s < S_W1) { hero.anim('Idle', s, { mix: 'Digging', mixT: (T_DIG1 + 0.15 - T_DIG0) * 1.25 + 0.4, k: 1 - smooth(seg(s, T_DIG1 + 0.15, T_DIG1 + 0.5)) }); yaw = Math.PI / 2 - 0.5 * smooth(seg(s, 9.0, 9.6)); look = 0; }
    else if (s < S_W1 + L1 / vW) { const d = (s - S_W1) * vW; const a = alongPath(W1, d); p = a.p; yaw = a.yaw; hero.anim('Walk', d / vW, { mix: 'Idle', mixT: s, k: 1 - smooth(seg(s, S_W1, S_W1 + 0.25)) }); }
    else if (s < 18.65) { p = HB.clone(); yaw = yawTo(HB, PC); const u = s - (S_W1 + L1 / vW); hero.anim('DigAndPlantSeeds', Math.min(u, 5.45), { mix: 'Walk', mixT: L1 / vW, k: 1 - smooth(seg(u, 0, 0.3)) }); }
    else if (s < S_W2) { p = HB.clone(); yaw = yawTo(HB, PC); hero.anim('Idle', s, { mix: 'KneelingIdle', mixT: s, k: 1 - smooth(seg(s, 19.6, 20.4)) }); }
    else if (s < S_W2 + L2 / vW) { const d = (s - S_W2) * vW; const a = alongPath(W2, d); p = deckY(a.p); yaw = a.yaw; hero.anim('Walk', d / vW, { mix: 'Idle', mixT: s, k: 1 - smooth(seg(s, S_W2, S_W2 + 0.25)) }); }
    else if (s < T_WAVE) { p = HD.clone(); const a0 = yawTo(W2[W2.length - 2], HD); yaw = lerp(a0, 0.9, smooth(seg(s, S_W2 + L2 / vW, S_W2 + L2 / vW + 0.6))); hero.anim('Idle', s, { mix: 'Walk', mixT: L2 / vW, k: 1 - smooth(seg(s, S_W2 + L2 / vW, S_W2 + L2 / vW + 0.3)) });
      look = smooth(seg(s, 25.0, 25.6)) * (1 - smooth(seg(s, 27.0, 27.6))); }
    else if (s < S_W3) { p = HD.clone(); yaw = lerp(0.9, 0.45, smooth(seg(s, T_WAVE, T_WAVE + 0.3))); hero.anim('Waving1', (s - T_WAVE) * 1.1 + 0.3, { mix: 'Idle', mixT: s, k: 1 - smooth(seg(s, T_WAVE, T_WAVE + 0.25)) }); }
    else if (s < S_W3 + L3w / vW) { const d = (s - S_W3) * vW; const a = alongPath(W3, d); p = deckY(a.p); yaw = a.yaw; hero.anim('Walk', d / vW, { mix: 'Waving1', mixT: (S_W3 - T_WAVE) * 1.1 + 0.3, k: 1 - smooth(seg(s, S_W3, S_W3 + 0.3)) }); }
    else if (s < T_LOOP) { p = HE.clone(); yaw = yawTo(HE, PC); const u = s - (S_W3 + L3w / vW); hero.anim('KneelingIdle', u + 1, { mix: 'Walk', mixT: L3w / vW, k: 1 - smooth(seg(u, 0, 0.45)) }); }
    else if (s < S_W4) { p = HE.clone(); yaw = yawTo(HE, PC); hero.anim('Clapping', (s - T_LOOP - 0.6) * 1.0, { mix: 'KneelingIdle', mixT: s, k: 1 - smooth(seg(s, T_LOOP, T_LOOP + 0.6)) }); if (s < T_LOOP + 0.6) hero.anim('Idle', s, { mix: 'KneelingIdle', mixT: s, k: 1 - smooth(seg(s, T_LOOP, T_LOOP + 0.6)) }); }
    else if (s < S_W4 + L4 / vR) { const d = (s - S_W4) * vR; const a = alongPath(W4, d); p = deckY(a.p); yaw = a.yaw; hero.anim('Run', d / vR, { mix: 'Idle', mixT: s, k: 1 - smooth(seg(s, S_W4, S_W4 + 0.2)) }); if (a.p.x < -3.2 && a.p.z < -3.6) p.y = DECK.h; }
    else if (s < T_SIT) { p = HC0.clone(); yaw = lerp(yawTo(W4[W4.length - 2], HC0), CHAIR_YAW, smooth(seg(s, S_W4 + L4 / vR, S_W4 + L4 / vR + 0.5))); hero.anim('Idle', s, { mix: 'Run', mixT: L4 / vR, k: 1 - smooth(seg(s, S_W4 + L4 / vR, S_W4 + L4 / vR + 0.25)) }); look = 0.3 * rainK(t); }
    else if (s < T_SIT + 2.15) { p = HC0.clone().lerp(HC, smooth(seg(s, T_SIT + 0.3, T_SIT + 1.6))); yaw = CHAIR_YAW; hero.anim('StandToSit', s - T_SIT, { loop: false }); }
    else { p = HC.clone(); yaw = CHAIR_YAW; hero.anim('SittingIdle', s - T_SIT - 2.15, { mix: 'StandToSit', mixT: 2.2, k: 1 - smooth(seg(s, T_SIT + 2.15, T_SIT + 2.5)) }); }
    hero.position.copy(p); hero.rotation.y = yaw;
    if (look > 0 && bHead) { bHead.rotation.x -= 0.5 * look; bNeck.rotation.x -= 0.25 * look; }
  };
  const SPADE_GROUND = V(HA.x - 0.25, 0, HA.z - 0.6);
  const placeSpade = () => { if (spadeInHand && bHandR) { hero.updateMatrixWorld(true); const hp = bHandR.getWorldPosition(V(0, 0, 0)), lp = bHandL.getWorldPosition(V(0, 0, 0)); const dir = hp.clone().sub(lp); if (dir.length() < 0.05) dir.set(0, -1, 0); dir.normalize();
      // черенок от левой руки к правой и дальше вниз к лопате
      const up = V(0, 1, 0); _q.setFromUnitVectors(up, dir); spade.quaternion.copy(_q); spade.position.copy(hp).addScaledVector(dir, 0.0).addScaledVector(dir.clone().negate(), -0.0); spade.position.addScaledVector(dir, -1.0 * 0.0);
      // точка хвата (низ = лезвие) : модель стоит на y=0, черенок вверх; хват правой рукой на высоте ~0.95
      const off = V(0, 0.95, 0).applyQuaternion(spade.quaternion); spade.position.copy(hp).sub(off); }
    else { spade.position.copy(SPADE_GROUND).add(V(0, -0.18, 0)); spade.quaternion.setFromEuler(_e.set(0.12, 0.6, -0.08)); } };

  // ---------- камера: планы с плавными перетеканиями ----------
  const headP = () => { hero.updateMatrixWorld(true); const v = V(0, 0.08, 0); (bHead || hero).localToWorld(v); return v; };
  const SHOTS = [
    // 0. тизер: вечер, низко над водой к водопаду, огни
    { t0: 0, t1: 1.05, f: (u) => ({ p: L3([2.05, 0.55, 0.9], [1.35, 0.8, 1.9], easeOut(u)), tg: L3([2.95, 0.42, -1.5], [2.6, 0.5, -1.6], u), fov: lerp(46, 50, u) }) },
    // 1. перемотка: подъём и отъезд — весь двор
    { t0: 1.05, t1: 2.9, blend: 0.6, f: (u) => ({ p: L3([5.0, 6.5, 9.0], [4.2, 9.0, 9.6], easeOut(u)), tg: [0.4, 0, -1.6], fov: 50 }) },
    // 2. «умная экосистема шаг за шагом»: почти сверху, медленный разворот — схема-план
    { t0: 2.9, t1: 6.35, blend: 1.4, f: (u) => { const a = lerp(0.35, 0.05, u); return { p: [0.3 + Math.sin(a) * 4, 13.5 - u * 0.8, -0.6 + Math.cos(a) * 4.5], tg: [0.1, 0, -1.4], fov: lerp(56, 52, u) }; } },
    // 3. копаем: средний план героя у края
    { t0: 6.35, t1: 8.55, blend: 1.3, f: (u) => ({ p: L3([5.9, 2.7, 2.6], [5.4, 2.6, 2.3], smooth(u)), tg: [-0.4, 0.1, -0.1], fov: 48 }) },
    // 4. плёнка и камни: выше, вся чаша
    { t0: 8.55, t1: 11.5, blend: 1.2, f: (u) => ({ p: L3([3.6, 4.4, 4.9], [2.9, 3.8, 4.6], smooth(u)), tg: [1.4, -0.35, -0.2], fov: 50 }) },
    // 5. разрез: фронтально, весь пруд в сечении
    { t0: 11.5, t1: 14.6, blend: 1.3, f: (u) => ({ p: L3([1.55, 0.7, 10.6], [1.5, 0.5, 9.6], smooth(u)), tg: [1.5, -0.55, 0], fov: 46 }) },
    // 6. корни слева, крупнее
    { t0: 14.6, t1: 17.6, blend: 1.2, f: (u) => ({ p: L3([-1.0, 0.25, 4.6], [-1.2, 0.2, 4.2], smooth(u)), tg: [-1.35, -0.42, 0], fov: 46 }) },
    // 7. капельный полив и мульча
    { t0: 17.6, t1: 20.0, blend: 1.0, f: (u) => ({ p: L3([-1.85, 0.45, 3.5], [-1.95, 0.5, 3.3], smooth(u)), tg: [-1.95, -0.25, 0], fov: 46 }) },
    // 8. солнце не сушит землю: камера приподнимается
    { t0: 20.0, t1: 21.6, blend: 0.9, f: (u) => ({ p: L3([-1.9, 0.9, 4.3], [-1.6, 1.3, 4.8], smooth(u)), tg: [-1.7, 0.05, 0], fov: 50 }) },
    // 9. терраса: пергола строится
    { t0: 21.6, t1: 25.9, blend: 1.6, f: (u) => ({ p: L3([0.9, 2.3, 0.3], [0.2, 2.1, -0.6], smooth(u)), tg: L3([-4.2, 1.4, -5.0], [-4.3, 1.8, -5.2], u), fov: 50 }) },
    // 10. снизу сквозь листву — густая тень, ветерок
    { t0: 25.9, t1: 28.2, blend: 1.2, f: (u) => ({ p: L3([-3.5, 0.9, -1.75], [-3.7, 0.9, -2.05], smooth(u)), tg: [-3.85, 2.05, -5.6], fov: 58, roll: -0.03 }) },
    // 11. герой машет, табличка «ПОДПИШИСЬ»
    { t0: 28.2, t1: 29.9, blend: 0.9, f: (u) => ({ p: L3([-2.0, 1.75, -1.0], [-2.15, 1.7, -1.3], smooth(u)), tg: [-3.6, 1.95, -4.2], fov: 50 }) },
    // 12. листья, цветение, насос
    { t0: 29.9, t1: 33.5, blend: 1.4, f: (u) => ({ p: L3([2.2, 2.4, 4.2], [2.0, 2.0, 3.6], smooth(u)), tg: [1.6, -0.3, -0.4], fov: 50 }) },
    // 13. каскад крупно (через пруд)
    { t0: 33.5, t1: 35.7, blend: 1.2, f: (u) => ({ p: L3([1.2, 2.5, 1.0], [1.45, 2.3, 0.75], smooth(u)), tg: [3.0, 0.35, -1.65], fov: 48 }) },
    // 14. замкнутый цикл: выше
    { t0: 35.7, t1: 37.45, blend: 1.0, f: (u) => ({ p: L3([7.0, 2.0, 1.4], [7.4, 2.2, 1.1], smooth(u)), tg: [2.6, 0.05, -1.0], fov: 50 }) },
    // 15. ливень: перелив к клумбе, дом позади
    { t0: 37.45, t1: 41.75, blend: 1.4, f: (u) => ({ p: L3([7.6, 3.9, 8.6], [7.0, 3.5, 7.8], smooth(u)), tg: [2.2, 0.2, -1.4], fov: 52 }) },
    // 16. дорожки и свет
    { t0: 41.75, t1: 44.5, blend: 1.4, f: (u) => ({ p: L3([0.4, 1.9, 3.4], [0.0, 1.8, 3.0], smooth(u)), tg: [-2.6, 0.2, -1.6], fov: 52 }) },
    // 17. финал: от героя в кресле — подъём крана на весь вечерний двор
    { t0: 44.5, t1: 49.2, blend: 1.4, f: (u) => ({ p: L3([-1.9, 1.5, -2.4], [3.6, 5.2, 7.4], smoother(seg(u, 0.25, 1))), tg: L3([-4.6, 0.9, -5.2], [-0.6, 0.2, -1.6], smoother(seg(u, 0.25, 1))), fov: lerp(46, 50, u) }) },
  ];
  const evalShot = (s, t) => { const u = clamp((t - s.t0) / (s.t1 - s.t0)); return s.f(u, t); };
  let curShot = 0;
  const setCam = (t) => { let i = SHOTS.findIndex((s) => t >= s.t0 && t < s.t1); if (i < 0) i = SHOTS.length - 1; curShot = i;
    let c = evalShot(SHOTS[i], t);
    // мягкое перетекание: на стыке планов камера едет от одного ракурса к другому (blend секунд)
    const nx = SHOTS[i + 1]; if (nx) { const b = nx.blend ?? 1.0; const k = seg(t, nx.t0 - b * 0.5, nx.t0 + b * 0.5); if (k > 0) { const c2 = evalShot(nx, t); const e = smoother(k); c = { p: L3(c.p, c2.p, e), tg: L3(c.tg, c2.tg, e), fov: lerp(c.fov, c2.fov, e), roll: lerp(c.roll || 0, c2.roll || 0, e) }; } }
    const pv = SHOTS[i - 1]; if (pv) { const b = SHOTS[i].blend ?? 1.0; const k = seg(t, SHOTS[i].t0 - b * 0.5, SHOTS[i].t0 + b * 0.5); if (k < 1) { const c0 = evalShot(pv, t); const e = smoother(k); c = { p: L3(c0.p, c.p, e), tg: L3(c0.tg, c.tg, e), fov: lerp(c0.fov, c.fov, e), roll: lerp(c0.roll || 0, c.roll || 0, e) }; } }
    const dr = 0.006 * Math.min(12, Math.hypot(c.p[0] - c.tg[0], c.p[1] - c.tg[1], c.p[2] - c.tg[2]));
    cam.position.set(c.p[0] + Math.sin(t * 0.9) * dr, c.p[1] + Math.sin(t * 1.3 + 1) * dr * 0.6, c.p[2] + Math.cos(t * 0.7) * dr * 0.5); cam.up.set(0, 1, 0); cam.lookAt(...c.tg); cam.fov = c.fov; cam.rotateZ(c.roll || 0);
    if (QS.get('cam')) { const q = QS.get('cam').split(',').map(Number); cam.position.set(q[0], q[1], q[2]); cam.lookAt(q[3], q[4], q[5]); cam.fov = q[6]; }
    cam.updateProjectionMatrix(); return c; };

  // ---------- пост-обработка ----------
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, H); ao.updateGtaoMaterial({ radius: 0.3, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.blendIntensity = 0.65; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...a) => { scene.traverse((o) => { if (o.visible && (o.isSprite || (o.material && o.material.transparent))) { o.visible = false; hid.push(o); } }); aoRender(...a); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bokeh = QS.get('nodof') ? null : new BokehPass(scene, cam, { focus: 3, aperture: 0.0003, maxblur: 0.007 }); if (bokeh) composer.addPass(bokeh);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.22, 0.5, 0.88); composer.addPass(bloom);
  const whip = new ShaderPass(WhipShader); whip.uniforms.aspect.value = W / H; composer.addPass(whip);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(RealGrade); grade.uniforms.res.value.set(W, H); composer.addPass(grade);

  // ---------- HUD ----------
  const P3 = (x, y, z) => V(x, y, z);
  class PondHUD extends HUDBase {
    constructor() { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: DURATION, subY: 0.72 }); }
    subtitles(t) { const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return; const k = easeOutBack(seg(t, p.t, p.t + 0.1), 2.2); const sc = 0.4 + 0.6 * k; const w = p.words[0];
      this.text(w.replace(/[.,!]+$/, ''), this.W / 2, this.H * this.subY, 86 * this.s, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc, stroke: 0.12 }); }
    plaque(str, ax, ay, bx, by, k) { this.callout(str, ax, ay, bx, by, k, { color: '#ffffff', textCol: '#111', size: 38 }); }
    P(v) { return this.proj(v, cam); }
    at(str, v, dx, dy, k) { if (k <= 0) return; const [x, y, z] = this.P(v); if (z > 1) return; this.plaque(str, x, y, x + dx * this.s, y + dy * this.s, k); }
    poly(pts3, k, col = '#ffffff', dash = true, w = 7) { if (k <= 0) return; const g = this.g, s = this.s; const pts = pts3.map((v) => this.P(v)); const n = Math.max(2, Math.floor(pts.length * clamp(k))); g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; g.lineJoin = 'round';
      for (const [lw, c] of [[w * 1.9 * s, 'rgba(0,0,0,0.35)'], [w * s, col]]) { g.strokeStyle = c; g.lineWidth = lw; g.setLineDash(dash ? [22 * s, 16 * s] : []); g.beginPath(); for (let i = 0; i < n; i++) i ? g.lineTo(pts[i][0], pts[i][1]) : g.moveTo(pts[i][0], pts[i][1]); g.stroke(); } g.restore(); }
    badge(n, v, k) { if (k <= 0) return; const [x, y] = this.P(v); const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 2.5), 2.4); g.save(); g.translate(x, y); g.scale(sc, sc); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(4 * s, 6 * s, 38 * s, 0, 7); g.fill();
      g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.arc(0, 0, 38 * s, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#111'; g.font = `800 ${44 * s}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 0, 3 * s); g.restore(); }
    xmark(x, y, k, r = 34) { if (k <= 0) return; const g = this.g, s = this.s * easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = 'round'; for (const [lw, c] of [[22, '#111'], [13, '#ff3b30']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
    check(x, y, k, r = 34) { if (k <= 0) return; const g = this.g, s = this.s * easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = 'round'; g.lineJoin = 'round'; for (const [lw, c] of [[22, '#111'], [13, '#34c759']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(-r, 0); g.lineTo(-r * 0.3, r * 0.7); g.lineTo(r, -r * 0.6); g.stroke(); } g.restore(); }
    arrow3(pts3, t, k, col) { if (k <= 0) return; this.arrowDashed(pts3.map((v) => this.P(v).slice(0, 2)), t * 1.4, k, col); }
    drop(x, y, sc, a = 1) { const g = this.g, s = this.s * sc; g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(s, s); g.fillStyle = '#5ec8ff'; g.strokeStyle = '#111'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(16, 0, 0, 12); g.quadraticCurveTo(-16, 0, 0, -24); g.fill(); g.stroke(); g.restore(); }
    rewind(k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 2); g.translate(this.W / 2, this.H * 0.16); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s;
      for (const ox of [-36, 30]) { g.beginPath(); g.moveTo((ox + 34) * s, -34 * s); g.lineTo((ox - 22) * s, 0); g.lineTo((ox + 34) * s, 34 * s); g.closePath(); g.fill(); g.stroke(); } g.restore(); }
    sunRays(x, y, tx, ty, t, k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 2); g.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const u = clamp((t * 1.3 + i * 0.25) % 1); const ox = (i - 1.5) * 70 * s; const ax = x + ox, ay = y, bx = tx + ox * 0.6, by = ty; const mx = lerp(ax, bx, u), my = lerp(ay, by, u);
        for (const [lw, c] of [[16 * s, '#111'], [9 * s, '#ffd21f']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(ax, ay); g.lineTo(mx, my); g.stroke(); }
        if (u > 0.85) { for (const [lw, c] of [[16 * s, '#111'], [9 * s, '#ffd21f']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + (u - 0.85) * 400 * s * (i < 2 ? -1 : 1), by - (u - 0.85) * 500 * s); g.stroke(); } } }
      g.restore(); }
    draw(t, s) { this.begin();
      const ell = (k, y = 0.02, a0 = 0, a1 = Math.PI * 2, n = 64) => { const out = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); out.push(P3(PC.x + Math.cos(a) * PRX * k, y, PC.z + Math.sin(a) * PRZ * k)); } return out; };
      this.rewind(rewK(t));
      // 2. схема «шаг за шагом»
      if (t > 3.0 && t < 6.6) { const f = (a) => smooth(seg(t, a, a + 0.6)) * (1 - smooth(seg(t, 6.2, 6.6)));
        this.poly(ell(1.0), f(3.1)); this.poly(ell(1.8), f(3.5), '#9cff7a'); this.poly([P3(PX[0], 0.05, PZ[0]), P3(PX[1], 0.05, PZ[0]), P3(PX[1], 0.05, PZ[1]), P3(PX[0], 0.05, PZ[1]), P3(PX[0], 0.05, PZ[0])], f(3.9), '#ffd27a');
        this.poly(PATH.map((p) => P3(p.x, 0.05, p.z)), f(4.3), '#ffffff'); this.poly(OVER.map((p) => P3(p.x, 0.05, p.z)), f(4.6), '#7ad0ff');
        const B = [[P3(PC.x - 0.6, 0, PC.z + 0.3), 5.32], [P3(PC.x - PRX * 1.45, 0, PC.z - 0.2), 5.5], [P3(-4.4, 0.1, -5.2), 5.66], [casP(1.4), 5.86], [P3(BED2.x - 1.0, 0, BED2.z - 1.2), 6.0], [P3(-3.0, 0, -1.5), 6.12]];
        B.forEach(([v, a], i) => this.badge(i + 1, v, f(a))); }
      // копаем / плёнка / камни
      this.at('ГЛУБИНА 90 СМ', P3(PC.x, -PD * seg(s, T_DIG0, T_DIG1) - 0.05, PC.z), 150, -330, win(t, 7.55, 8.55));
      this.at('ГИДРОИЗОЛЯЦИЯ', P3(PC.x - 0.5, -0.6, PC.z), -40, -360, win(t, 9.0, 9.95));
      { const rk = rimRocks[Math.floor(rimRocks.length * 0.42)].g; this.at('КАМНИ ПРЯЧУТ КРАЙ', rk.position.clone().add(V(0, 0.2, 0)), -120, -330, win(t, 10.55, 11.5)); }
      // разрез: вода не уходит
      if (t > 12.3 && t < 13.25) { const k = win(t, 12.3, 13.25, 0.15, 0.2); for (let i = 0; i < 5; i++) { const x = PC.x + (i - 2) * 0.55; const yb = bowlY(rnAt(x, 0), PD); const u = (t * 1.2 + i * 0.27) % 1; const y = lerp(-0.25, yb + 0.05, Math.min(1, u * 1.3));
          const [sx, sy] = this.P(P3(x, y, 0.02)); this.drop(sx, sy, 0.8, k * (u < 0.77 ? 1 : 1 - (u - 0.77) * 4)); } const [cx, cy] = this.P(P3(PC.x, -PD - 0.05, 0.02)); this.check(cx + 130 * this.s, cy + 20 * this.s, k); this.plaque('ВОДА ОСТАЁТСЯ В ЧАШЕ', cx, cy, cx, cy + 260 * this.s, k); }
      this.at('КОРНИ', P3(capU.wetC.value[0].x, -0.28, 0.03), 60, 260, win(t, 13.9, 14.65));
      if (t > 15.4 && t < 17.3) { const k = win(t, 15.4, 17.3, 0.2, 0.2); const x0 = PC.x - PRX * 0.8, y0 = -0.35; this.arrow3([P3(x0, y0, 0.03), P3(x0 - 0.5, y0 + 0.05, 0.03), P3(-1.55, -0.3, 0.03)], t, k, '#7ad0ff'); const [xx, xy] = this.P(P3(PC.x - PRX * 0.97, -0.3, 0.03)); this.xmark(xx, xy, seg(t, 15.75, 16.0) * k);
        this.at('КОРНЯМ СУХО', P3(-1.9, -0.15, 0.03), -30, -360, k); }
      this.at('КАПЕЛЬНЫЙ ПОЛИВ', hosePts[Math.floor(hosePts.length * 0.86)].clone(), 60, -330, win(t, 17.95, 18.95));
      this.at('МУЛЬЧА ИЗ КОРЫ', P3(-2.15, 0.04, -0.05), -40, -300, win(t, 19.15, 20.05));
      if (t > 20.15 && t < 21.4) { const k = win(t, 20.15, 21.4, 0.2, 0.2); const [ax, ay] = this.P(P3(-1.7, 1.25, 0)); const [bx, by] = this.P(P3(-1.9, 0.06, -0.05)); this.sunRays(ax, Math.max(60 * this.s, ay - 300 * this.s), bx, by, t, k); this.plaque('ВЛАГА ОСТАЁТСЯ', bx, by + 40 * this.s, bx + 60 * this.s, by + 260 * this.s, k); }
      // терраса
      { const k = win(t, 22.0, 23.1); if (k > 0) { const [x, y] = this.P(P3(-3.4, 2.2, -4.5)); this.plaque('ЖАРА +35°', x, y, x + 140 * this.s, y - 200 * this.s, k); } }
      this.at('ДЕРЕВЯННАЯ ПЕРГОЛА', P3(PX[1], DECK.h + PH * 0.7, PZ[1]), 150, -260, win(t, 23.6, 24.45));
      this.at('ВЬЮЩИЙСЯ ВИНОГРАД', P3(PX[1] - 0.6, DECK.h + PH + 0.25, PZ[1] + 0.1), 120, -280, win(t, 24.7, 25.9));
      this.at('В ТЕНИ −8°', P3(-4.0, DECK.h + 0.05, -5.0), 160, 260, win(t, 26.35, 27.4));
      if (t > 27.4 && t < 28.45) { const k = win(t, 27.4, 28.45, 0.2, 0.2); for (let i = 0; i < 3; i++) { const y = DECK.h + 0.9 + i * 0.55; this.arrow3([P3(-0.8, y, -2.2), P3(-3.4, y + 0.1, -4.2), P3(-6.0, y, -6.2)], t + i * 0.3, k, '#ffffff'); } this.at('ВЕТЕРОК ПРОХОДИТ', P3(-3.4, DECK.h + 1.6, -4.4), -60, 330, k); }
      // пруд: цветение, насос, фильтр, каскад, цикл
      this.at('ЦВЕТЕНИЕ ВОДЫ', P3(PC.x + 0.3, lvlNow, PC.z + 0.3), 80, -330, win(t, 30.75, 32.35));
      if (t > T_PUMP && t < 33.4) { const [x, y] = this.P(pump.position.clone().add(V(0, 0.2, 0))); this.plaque('НАСОС', x, y, x + 150 * this.s, y + 240 * this.s, win(t, T_PUMP + 0.15, 33.4, 0.2, 0.15)); if (t > T_PUMP + 0.45 && t < T_PUMP + 1.0) this.ringWaves(x, y - 30 * this.s, t, 1); }
      this.at('ФИЛЬТР', filt.position.clone().add(V(0, 0.45, 0)), -160, -260, win(t, 33.15, 34.0));
      this.at('КАСКАД КАМНЕЙ', casP(1.3).add(V(0, 0.55, 0)), -60, -320, win(t, 34.7, 35.6));
      if (t > T_LOOP && t < 37.4) { const k = win(t, T_LOOP, 37.4, 0.3, 0.25); const loop = [P3(PUMP_P.x, -0.25, PUMP_P.z), ...pumpHosePts.slice(1).map((p) => P3(p.x, Math.max(p.y, 0.05) + 0.12, p.z)), P3(casP(1.7).x, 0.95, casP(1.7).z), P3(casP(1.2).x, 0.55, casP(1.2).z), P3(casP(0.75).x, 0.08, casP(0.75).z), P3(PC.x + 0.3, 0.05, PC.z + 0.1)];
        this.arrow3(loop, t, k, '#7ad0ff'); const [x, y] = this.P(P3(PC.x - 0.3, 0.1, PC.z + 0.4)); this.plaque('ЗАМКНУТЫЙ ЦИКЛ', x, y, x - 40 * this.s, y + 300 * this.s, k); }
      // ливень: перелив
      this.at('ДРЕНАЖНЫЙ ПЕРЕЛИВ', OVER[1].clone().add(V(0, 0.05, 0)), -60, -330, win(t, 38.7, 39.7));
      if (t > 39.65 && t < 41.8) { const k = win(t, 39.65, 41.8, 0.25, 0.25); this.arrow3(OVER.map((p) => P3(p.x, 0.15, p.z)).concat([P3(BED2.x, 0.2, BED2.z)]), t, k, '#34c759'); const [bx, by] = this.P(P3(BED2.x, 0.4, BED2.z)); this.plaque('В КЛУМБЫ', bx, by, bx - 60 * this.s, by - 240 * this.s, k);
        const k2 = win(t, 40.6, 41.8, 0.2, 0.25); if (k2 > 0) { const a = P3(PC.x - 1.2, 0.3, PC.z - 1.6), b = P3(-2.0, 0.6, HOUSE_Z + 0.6); this.arrow3([a, b], t, k2, '#ff3b30'); const [hx, hy] = this.P(b); this.xmark(hx, hy, k2, 40); } }
      this.at('ШАГОВЫЕ ДОРОЖКИ', PATH[3].clone().add(V(0, 0.1, 0)), 140, -300, win(t, 42.45, 43.5));
      this.at('МЯГКИЙ СВЕТ', lamps[1].g.position.clone().add(V(0, 0.6, 0)), 120, -280, win(t, 43.7, 44.6));
      this.subtitles(t); this.end(); }
  }
  const hud = new PondHUD();
  await Promise.all([realReady(), charactersReady(), modelReady()]);

  let lvlNow = -PD;
  const fogDay = new THREE.Color(0xc4d0dc), fogRain = new THREE.Color(0x6a7478), fogDusk = new THREE.Color(0x8a7a88), tmpC = new THREE.Color();
  return {
    render(t) {
      const s = stateS(t); const rk = rainK(t); const dk = duskK(s);
      // --- состояние мира ---
      const depth = PD * smoother(seg(s, T_DIG0 + 0.15, T_DIG1)); setBowl(Math.max(0.0001, depth));
      bowl.visible = true; linerU.uncover.value = s < T_LIN0 ? -99 : lerp(PC.x - PRX * 1.2, PC.x + PRX * 1.2, smooth(seg(s, T_LIN0, T_LIN1))); liner.visible = s > T_LIN0;
      roll.visible = s > T_LIN0 && s < T_LIN1 + 0.05; roll.position.set(linerU.uncover.value, 0.12, PC.z);
      pile.visible = s > T_DIG0 && s < T_PLANT0 + 0.6; { const k = smooth(seg(s, T_DIG0, T_DIG1)) * (1 - smooth(seg(s, T_PLANT0, T_PLANT0 + 0.6))); pile.scale.set(0.95 * k + 0.001, 0.4 * k + 0.001, 0.75 * k + 0.001); }
      placeRimRocks(s);
      // уровень воды
      let lvl = s < T_FILL0 ? -PD - 0.1 : lerp(-PD + 0.03, -0.12, smooth(seg(s, T_FILL0, T_FILL1)));
      if (t > 30) lvl += 0.09 * smooth(seg(t, 38.0, 39.1)) * (1 - smooth(seg(t, 41.6, 43.0)));
      lvlNow = lvl; const alg = smooth(seg(s, T_ALG0, T_ALG1)) * (1 - smooth(seg(s, T_LOOP + 0.3, T_CLEAN1)));
      setWater(lvl, t, alg, rk, dk);
      // растения
      const dry = smooth(seg(s, T_DRY0, T_DRY1)) * (1 - smooth(seg(s, T_WET0 + 0.3, T_WET1)));
      for (const p of plants) { const u = s - p.t0; p.g.visible = u > 0; if (!p.g.visible) continue; const k = easeOutBack(clamp(u / 0.4), 1.8) * p.k; p.g.scale.set(k, k * (1 - dry * 0.18), k); p.g.rotation.z = Math.sin(t * 1.6 + p.t0 * 9) * 0.03 * (1 + rk * 2); }
      for (const m of plantMats) { m.color.copy(m.userData.c0).lerp(tmpC.setHex(0xc8a860), dry * 0.55); }
      bedSoil.visible = s > T_PLANT0 - 0.2; bedSoilM.opacity = smooth(seg(s, T_PLANT0 - 0.2, T_PLANT0 + 0.4));
      grassM.color.setHex(0xc8c088).lerp(tmpC.setHex(0xa8d088), smooth(seg(s, T_PLANT0, 22)));
      dirtM.opacity = 1 - 0.75 * smooth(seg(s, T_PLANT0, T_PLANT1 + 1));
      // шланг, капли, мульча
      { const k = smooth(seg(s, T_DRIP0, T_DRIP1)); hose.visible = k > 0; hoseGeo.setDrawRange(0, Math.floor(hoseIdxN * k / 6) * 6); }
      for (const d of drops) { const on = s > T_DRIP1 - 0.2 && s < 21.5; d.m.visible = on && t < 23; if (!on) continue; const u = (t * 1.5 + d.ph) % 1; d.m.position.set(d.x, 0.04 - u * 0.05, d.z); d.m.scale.setScalar(1 - u * 0.4); }
      placeMulch(s);
      // каскад, насос, листья
      placeCascade(s); placeFlow(s, t); placePump(s); placeLeaves(s, t, lvl);
      // перелив
      overM.uniforms.amt.value = t > 30 ? smooth(seg(t, T_OVER, T_OVER + 1.0)) * (1 - smooth(seg(t, 42.0, 43.0))) : 0; overFlow.visible = overM.uniforms.amt.value > 0.001;
      flowU.time.value = t; flowU.dusk.value = dk * 0.4;
      // терраса
      placePerg(s); placeVines(s, t); placePath(s);
      const lightK = (t0) => smooth(seg(s, t0, t0 + 0.25));
      lamps.forEach((l, i) => { lampMs[i].emissiveIntensity = 3.2 * lightK(l.t0); const u = seg(s, l.t0 - 0.35, l.t0 - 0.05); l.g.visible = u > 0; l.g.scale.setScalar(Math.max(0.001, easeOutBack(u, 2))); }); bulbM.emissiveIntensity = 3.5 * lightK(T_LIGHT0 + 0.5); garland.visible = s > T_PG1 + 0.5;
      pondLight.intensity = 2.5 * lightK(T_LIGHT0 + 0.3); deckLight.intensity = 3.0 * lightK(T_LIGHT0 + 0.5); pathLight.intensity = 1.6 * lightK(T_LIGHT0);
      // разрез
      const secIn = t > 30 ? 0 : smoother(seg(s, T_SEC0, T_SEC1)) * (1 - smoother(seg(s, T_SECX0, T_SECX1)));
      const clipZ = secIn > 0.001 ? lerp(14, 0, secIn) : 1e4; clipPlane.constant = clipZ;
      cap.visible = secIn > 0.001; capU.clipZ.value = Math.min(clipZ, 50); cap.position.z = capU.clipZ.value + 0.001; capU.depth.value = Math.max(0.0001, depth); capU.liner.value = s > T_LIN1 ? 1 : 0; capU.water.value = lvl;
      capU.dry.value = dry; capU.wet.value = smooth(seg(s, T_WET0, T_WET1)); capU.mulch.value = smooth(seg(s, T_MUL0 + 0.3, T_MUL1)); capU.beds.value = s > T_PLANT0 ? 1 : 0;
      rootSys.forEach((g, i) => { const pl = plants[plants.length - 4 + i]; const k = clamp((s - pl.t0) / 0.6); g.visible = secIn > 0.97 && k > 0; g.scale.set(1, 0.3 + 0.7 * easeOut(k), 1); });
      // герой
      heroAt(s, t); placeSpade();
      // --- свет: день → ливень → вечер ---
      const st = Math.max(rk, 0);
      capU.light.value = lerp(1.1, 0.55, st) * lerp(1, 0.7, dk);
      sun.position.set(lerp(7, 9, dk), lerp(14, 4.5, dk), lerp(9, 3, dk)); sun.target.position.set(-1, 0, -1.5);
      sun.intensity = lerp(2.7, 0.35, st) * lerp(1, 0.75, dk); sun.color.setHex(0xfff1dc).lerp(tmpC.setHex(0xffa050), dk);
      scene.backgroundIntensity = lerp(1.0, 0.3, st) * lerp(1, 0.62, dk); scene.environmentIntensity = lerp(1.0, 0.45, st) * lerp(1, 0.55, dk);
      scene.fog.color.copy(fogDay).lerp(fogRain, st).lerp(fogDusk, dk * 0.6); scene.fog.near = lerp(70, 25, st); scene.fog.far = lerp(520, 180, st);
      for (const tr of trees) { const c = tr.userData.crown; c.rotation.z = Math.sin(t * 1.2 + tr.position.x) * 0.012 * (1 + rk * 3); }
      const c = setCam(t);
      placeRain(t, rk, lvl);
      // --- пост ---
      const rw = rewK(t); whip.uniforms.vel.value.set(0, rw * 0.035); whip.uniforms.white.value = rw * 0.12; whip.uniforms.cloud.value = 0; whip.uniforms.time.value = t;
      grade.uniforms.time.value = t; grade.uniforms.flash.value = 0;
      grade.uniforms.sat.value = lerp(1.06, 0.8, st) * (1 - rw * 0.35); grade.uniforms.contrast.value = lerp(1.04, 1.08, st);
      grade.uniforms.tint.value.set(lerp(1, 1.1, dk) * lerp(1, 0.94, st), lerp(1, 0.97, dk) * lerp(1, 0.98, st), lerp(1, 0.84, dk) * lerp(1, 1.04, st));
      grade.uniforms.vignette.value = 0.22 + dk * 0.12 + st * 0.12; grade.uniforms.vhs.value = rw * 0.6;
      grade.uniforms.fade.value = t > DURATION - 0.35 ? seg(t, DURATION - 0.35, DURATION) : 0;
      if (bokeh) { const d = cam.position.distanceTo(V(...c.tg)); bokeh.uniforms.focus.value = d; bokeh.uniforms.aperture.value = d < 3 ? 0.00045 : 0.00025; }
      composer.render(); hud.draw(t, s); if (QS.get('info')) console.warn('INFO tris=' + renderer.info.render.triangles + ' calls=' + renderer.info.render.calls);
    },
  };
}
