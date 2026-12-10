// «Дом» — стиль 3 (кинореализм) по docs/reference_style3_5_videos.md.
// Цепляющее начало: с первого кадра в объектив сыплется дождь из кирпичей — коробка дома собирается за 2,8 с.
// Дальше «попытки»: дождь → просадка и трещина; траншея + фундамент (разрез грунта); землетрясение → стены разъезжаются;
// колонны + армопояс (рентген каркаса); плоская крыша проваливается под снегом; двускатная с профлистом — снег съезжает;
// минвата, стеклопакеты, штукатурка → «КРЕПОСТЬ», проверка толчком и сугробом.
// Герой — Mixamo-строитель через castMember('builder').
// Рендер: node render.js video --story stories/house --from 0 --to 50 --w 1080 --h 1920 --q final --workers 4 --audio frames/house_mix.wav --out renders/house_1080x1920.mp4
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov", nodof=1, noao=1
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
import { realEnv, pbr, realReady, makeRealTree, realHouse, RealGrade, WhipShader } from '../real.js';
import { makeHouse } from './tornado_models.js';
import { castMember } from '../cast.js';
import { charactersReady } from '../characters.js';
import { loadModel, modelReady } from '../models.js';

export const DURATION = 50.0;
const QS = new URLSearchParams(location.search);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const L3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const UP = V(0, 1, 0);

// ---------------- озвучка (frames/house_words.json) ----------------
const WORDS = [[0.0, 'Если'], [0.36, 'сложить'], [0.8, 'коробку'], [1.22, 'из'], [1.34, 'кирпича'], [1.94, 'прямо'], [2.18, 'на'], [2.38, 'земле,'], [2.92, 'у'], [2.96, 'тебя'], [3.24, 'вроде'], [3.62, 'бы'], [3.9, 'появится'], [4.36, 'дом,'],
  [4.82, 'но'], [5.08, 'после'], [5.46, 'первого'], [5.98, 'же'], [6.12, 'дождя'], [6.52, 'грунт'], [6.86, 'просядет'], [7.44, 'и'], [7.62, 'стены'], [7.92, 'пойдут'], [8.32, 'трещинами.'],
  [9.26, 'Тогда'], [9.56, 'ты'], [9.82, 'выкапываешь'], [10.34, 'траншею'], [11.02, 'и'], [11.18, 'заливаешь'], [11.62, 'глубокий'], [12.22, 'бетонный'], [12.72, 'фундамент'], [13.24, 'с'], [13.38, 'арматурой,'],
  [14.1, 'но'], [14.3, 'при'], [14.6, 'первом'], [14.94, 'же'], [15.12, 'землетрясении'], [15.88, 'кирпичные'], [16.54, 'стены'], [16.86, 'разъезжаются'], [17.58, 'в'], [17.9, 'стороны.'],
  [18.42, 'Поэтому'], [18.9, 'по'], [19.12, 'углам'], [19.44, 'ты'], [19.64, 'заливаешь'], [20.06, 'железобетонные'], [20.96, 'колонны'], [21.48, 'и'], [21.7, 'связываешь'], [22.2, 'их'], [22.36, 'сверху'], [22.84, 'армопоясом.'],
  [23.84, 'Теперь'], [24.18, 'у'], [24.34, 'дома'], [24.54, 'есть'], [24.88, 'жёсткий'], [25.48, 'каркас.'], [26.2, 'Буду'], [26.46, 'рад'], [26.62, 'подписке!'],
  [27.26, 'Дальше'], [28.08, 'ты'], [28.24, 'кладёшь'], [28.58, 'плоскую'], [29.08, 'крышу,'], [29.74, 'но'], [29.88, 'зимой'], [30.32, 'под'], [30.62, 'тоннами'], [31.06, 'снега'], [31.56, 'она'], [31.78, 'проваливается'], [32.46, 'внутрь.'],
  [33.14, 'Ты'], [33.32, 'переделываешь'], [33.92, 'её'], [34.08, 'в'], [34.3, 'крутую'], [34.66, 'двускатную'], [35.38, 'с'], [35.54, 'гладким'], [36.02, 'профлистом.'], [36.94, 'Снег'], [37.28, 'сам'], [37.58, 'съезжает'], [38.14, 'вниз.'],
  [38.76, 'Остаётся'], [39.2, 'утеплить'], [39.76, 'стены'], [40.02, 'минватой'], [40.56, 'и'], [40.82, 'поставить'], [41.3, 'стеклопакеты.'],
  [42.38, 'Поздравляю!'], [43.1, 'Теперь'], [43.44, 'у'], [43.56, 'тебя'], [43.86, 'настоящая'], [44.7, 'крепость,'], [45.44, 'которой'], [45.56, 'не'], [45.8, 'страшны'], [46.18, 'ни'], [46.4, 'толчки,'], [47.04, 'ни'], [47.18, 'сугробы.'], [47.9, '']];
const KEY = new Set(['кирпича', 'земле,', 'дом,', 'дождя', 'просядет', 'трещинами.', 'траншею', 'фундамент', 'арматурой,', 'землетрясении', 'разъезжаются', 'углам', 'колонны', 'армопоясом.', 'каркас.', 'подписке!',
  'плоскую', 'снега', 'проваливается', 'двускатную', 'профлистом.', 'съезжает', 'минватой', 'стеклопакеты.', 'Поздравляю!', 'крепость,', 'толчки,', 'сугробы.']);

// ---------------- таймлайн ----------------
const T_FLASH1 = 9.26, T_FLASH2 = 18.42;
const T_SINK = 6.86, T_CRACK = 7.62, T_DIG0 = 9.45, T_DIG1 = 10.95, T_POUR0 = 11.15, T_POUR1 = 12.3, T_CUT0 = 12.22, T_CUT1 = 14.1, T_REB0 = 13.3;
const T_QUAKE = 15.12, T_SPLIT = 16.86, T_COL0 = 19.7, T_COL1 = 20.95, T_RING0 = 21.75, T_RING1 = 22.6, T_BEAM0 = 22.9, T_BEAM1 = 23.8, T_XRAY0 = 23.84, T_XRAY1 = 26.15, T_TEST = 25.2;
const T_SLAB0 = 27.3, T_SLAB1 = 28.58, T_WINTER = 29.8, T_SNOW0 = 30.5, T_SNOW1 = 31.6, T_SAG = 31.3, T_BREAK = 31.85, T_FLASH3 = 33.14;
const T_TRUSS0 = 33.25, T_SHEET0 = 35.4, T_ROOFSNOW = 36.95, T_SLIDE = 37.58, T_WOOL0 = 38.85, T_WIN0 = 40.9, T_PLASTER = 42.38, T_QUAKE2 = 46.18, T_SNOW2 = 46.95, T_SLIDE2 = 47.3;
const WHIPS = [[0.8, [0, 1]], [1.94, [0, -1]], [4.82, [1, 0]], [6.12, [0, -1]], [7.62, [-1, 0]], [10.34, [0, 1]], [11.18, [0, -1]], [14.1, [1, 0]], [15.88, [-1, 0]], [16.86, [0, 1]],
  [19.64, [1, 0]], [20.96, [0, -1]], [21.7, [0, 1]], [22.84, [1, 0]], [26.2, [-1, 0]], [27.26, [0, 1]], [28.58, [0, 1]], [29.74, [-1, 0]], [30.62, [0, 1]], [33.14, [1, 0]], [34.3, [1, 0]],
  [35.38, [0, 1]], [36.94, [0, -1]], [38.76, [-1, 0]], [40.02, [1, 0]], [40.82, [-1, 0]], [42.38, [0, 1]], [45.44, [1, 0]], [46.92, [0, 1]], [47.66, [0, -1]]].map(([T, d]) => ({ T, d }));
// фазы погоды
const stormK = (t) => (t < 4.85 || t >= T_FLASH1 ? 0 : smooth(seg(t, 4.85, 5.5)));
const rainK = (t) => (t < 6.0 || t >= T_FLASH1 ? 0 : smooth(seg(t, 6.0, 6.3)));
const winterK = (t) => smooth(seg(t, T_WINTER, T_WINTER + 0.7));
const overK = (t) => (t < T_WINTER || t >= T_FLASH3 ? 0 : smooth(seg(t, T_WINTER - 0.05, T_WINTER + 0.5)));
const goldK = (t) => smooth(seg(t, 42.2, 43.3));
const snowfallK = (t) => (t < T_WINTER ? 0 : t < T_FLASH3 ? 0.3 + 0.7 * smooth(seg(t, T_WINTER, 30.4)) * (1 - 0.6 * seg(t, 31.8, 32.4)) : 0.12 + (t > T_ROOFSNOW - 0.2 && t < T_SLIDE ? 0.9 : 0) + (t > T_SNOW2 - 0.25 && t < T_SLIDE2 + 0.1 ? 0.9 : 0));
const boltK = (t) => { let k = 0; for (const b of [5.62, 8.05]) { const x = t - b; if (x >= 0 && x < 0.25) k = Math.max(k, (x < 0.05 || (x > 0.09 && x < 0.13)) ? 1 : 0.3 * (1 - x / 0.25)); } return k; };
const shakeK = (t) => {
  let k = 0; const imp = (t0, a, d = 6) => { if (t > t0) k += a * Math.exp(-(t - t0) * d); };
  if (t < 0.9) k += 0.25 * (0.5 + 0.5 * Math.sin(t * 60)); imp(T_SINK, 0.45, 3); imp(T_CRACK + 0.1, 0.3, 5);
  if (t > T_QUAKE && t < T_FLASH2) k += 1.1 * (1 - seg(t, 17.9, 18.4)) * (0.6 + 0.4 * Math.sin(t * 9));
  if (t > T_TEST && t < T_TEST + 0.9) k += 0.55 * Math.sin(seg(t, T_TEST, T_TEST + 0.9) * Math.PI);
  imp(T_SLAB1, 0.5, 7); imp(T_BREAK, 0.6, 3); imp(32.35, 0.8, 5);
  if (t > T_QUAKE2 && t < T_QUAKE2 + 1.1) k += 0.9 * Math.sin(seg(t, T_QUAKE2, T_QUAKE2 + 1.1) * Math.PI);
  return k; };
// дрожание дома (только землетрясения)
const houseJit = (t) => { let a = 0; if (t > T_QUAKE && t < T_FLASH2) a = 0.035 * (1 - seg(t, 17.9, 18.4)); if (t > T_TEST && t < T_TEST + 0.9) a = 0.02 * Math.sin(seg(t, T_TEST, T_TEST + 0.9) * Math.PI);
  if (t > T_QUAKE2 && t < T_QUAKE2 + 1.1) a = 0.03 * Math.sin(seg(t, T_QUAKE2, T_QUAKE2 + 1.1) * Math.PI); return [Math.sin(t * 41) * a, Math.sin(t * 33 + 1) * a]; };

// ---------------- дом: геометрия ----------------
const HW = 3, HD = 2.5, WT = 0.25, BL = 0.25, BH = 0.065, CH = 0.077, JT = 0.01, PL = 0.3;
const WALLS = [
  { o: V(-HW, 0, HD), dir: V(1, 0, 0), n: V(0, 0, 1), L: 6 },
  { o: V(HW, 0, HD), dir: V(0, 0, -1), n: V(1, 0, 0), L: 5 },
  { o: V(HW, 0, -HD), dir: V(-1, 0, 0), n: V(0, 0, -1), L: 6 },
  { o: V(-HW, 0, -HD), dir: V(0, 0, 1), n: V(-1, 0, 0), L: 5 },
];
const OPEN = [[[0.8, 1.7, 0, 27], [3.4, 4.8, 12, 27]], [[1.8, 3.2, 12, 27]], [[1.2, 2.6, 12, 27], [3.6, 5.0, 12, 27]], [[1.8, 3.2, 12, 27]]];
const ROWS_FULL = 36, ROWS_FRAME = 33;
const TOP_FRAME = PL + ROWS_FRAME * CH, TOP_BEAM = TOP_FRAME + 0.3; // 2.841, 3.141
const PITCH = THREE.MathUtils.degToRad(50), RIDGE_Y = TOP_BEAM + HD * Math.tan(PITCH), EAVE_Z = 2.85, SLOPE_L = EAVE_Z / Math.cos(PITCH);
const wallPoint = (w, u, y, d = 0) => WALLS[w].o.clone().addScaledVector(WALLS[w].dir, u).addScaledVector(UP, y).addScaledVector(WALLS[w].n, d);

function layoutBricks(frame, rows) {
  const out = [];
  for (let w = 0; w < 4; w++) { const { L } = WALLS[w]; const long = w % 2 === 0;
    for (let r = 0; r < rows; r++) {
      let a = 0, b = L; if (frame) { a = 0.4; b = L - 0.4; } else if ((r % 2 === 0) !== long) { a = 0.25; b = L - 0.25; }
      let segs = [[a, b]];
      for (const [u0, u1, r0, r1] of OPEN[w]) if (r >= r0 && r < r1) segs = segs.flatMap(([s, e]) => [[s, Math.min(e, u0)], [Math.max(s, u1), e]]).filter(([s, e]) => e - s > 0.04);
      const off = (r % 2) * (BL + JT) / 2 + (w % 2) * 0.07;
      for (const [s0, e0] of segs) for (let k = -2; k < 40; k++) { const g0 = off + k * (BL + JT), g1 = g0 + BL + JT; const s = Math.max(s0, g0 + JT / 2), e = Math.min(e0, g1 - JT / 2); if (e - s > 0.045) out.push({ w, u: (s + e) / 2, len: e - s, r }); }
    } }
  return out;
}

export async function init(renderer, W, H) {
  const scene = new THREE.Scene();
  await realEnv(renderer, scene, { bg: 'sky_partly_cloudy_2k.hdr', bgIntensity: 1.0, exposure: 1.0 });
  renderer.localClippingEnabled = true;
  scene.fog = new THREE.Fog(0xc4d0dc, 70, 520);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 3000);
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 80 }); scene.add(sun); scene.add(sun.target);
  const R = rng(3);

  // ---------- материалы ----------
  const boxUV = (geo, w, h, d, tile = 1) => { const uv = geo.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); } return geo; };
  const boxW = (w, h, d, tile, base = false, sg = 1) => { const g = sg > 1 ? new THREE.BoxGeometry(w, h, d, sg, 1, sg) : boxUV(new THREE.BoxGeometry(w, h, d), w, h, d, tile); if (base) g.translate(0, h / 2, 0); return g; };
  const grassM = pbr('leafy_grass', [1 / 4.5, 1 / 4.5], { normalScale: 1.5, color: 0xa8d488 });
  const dirtM = pbr('forest_ground_04', [1, 1], { normalScale: 1.4, color: 0xb09070 });
  const concM = pbr('concrete_floor_worn_001', [1, 1], { color: 0xc4c0b8, normalScale: 1.2 });
  const frameM = concM.clone(); frameM.emissive = new THREE.Color(0xff8a1a); frameM.emissiveIntensity = 0;
  const woodM = pbr('brown_planks_03', [1, 1], { color: 0xd8b088 });
  const rebarM = new THREE.MeshStandardMaterial({ color: 0x6a3a22, roughness: 0.55, metalness: 0.65 });
  const snowT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e8eef4'; g.fillRect(0, 0, w, h); const r = rng(77); for (let i = 0; i < 2600; i++) { const v = 200 + r() * 55; g.fillStyle = `rgba(${v},${v + 4},${v + 10},0.5)`; const s = 1 + r() * 4; g.fillRect(r() * w, r() * h, s, s); } });
  snowT.wrapS = snowT.wrapT = THREE.RepeatWrapping;
  const snowM = new THREE.MeshStandardMaterial({ color: 0xf6f9ff, map: snowT, bumpMap: snowT, bumpScale: 1.2, roughness: 0.78 });

  // ---------- земля до горизонта (с дырой под траншею фундамента) ----------
  const FO = [-3.125, 3.125, -2.625, 2.625], FI = [-2.625, 2.625, -2.125, 2.125]; // внешний и внутренний контур ленты
  const rectShape = (x0, x1, z0, z1) => { const s = new THREE.Shape(); s.moveTo(x0, -z0); s.lineTo(x1, -z0); s.lineTo(x1, -z1); s.lineTo(x0, -z1); s.closePath(); return s; };
  const groundPatch = (shape, mat = grassM, y = 0) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; scene.add(m); return m; };
  { const s = rectShape(-700, 700, -700, 700); const hole = new THREE.Path(); hole.moveTo(FO[0], -FO[2]); hole.lineTo(FO[0], -FO[3]); hole.lineTo(FO[1], -FO[3]); hole.lineTo(FO[1], -FO[2]); hole.closePath(); s.holes.push(hole); groundPatch(s); }
  groundPatch(rectShape(FI[0], FI[1], FI[2], FI[3]));
  // крышки траншеи (исчезают при копке): обход по кругу от передне-левого угла
  const fillTiles = []; { const add = (x0, x1, z0, z1) => fillTiles.push(groundPatch(rectShape(x0, x1, z0, z1)));
    for (let i = 0; i < 10; i++) add(lerp(FO[0], FO[1], i / 10), lerp(FO[0], FO[1], (i + 1) / 10), FI[3], FO[3]);
    for (let i = 0; i < 8; i++) add(FI[1], FO[1], lerp(FI[3], FI[2], (i + 1) / 8), lerp(FI[3], FI[2], i / 8));
    for (let i = 0; i < 10; i++) add(lerp(FO[1], FO[0], (i + 1) / 10), lerp(FO[1], FO[0], i / 10), FO[2], FI[2]);
    for (let i = 0; i < 8; i++) add(FO[0], FI[0], lerp(FI[2], FI[3], i / 8), lerp(FI[2], FI[3], (i + 1) / 8)); }
  // грунт (виден в траншее и в разрезе): блоки разбиты по z = 0, чтобы срез имел «крышку»
  const soil = []; { const B = (x0, x1, y0, y1, z0, z1) => { for (const [a, b] of [[z0, Math.min(z1, 0)], [Math.max(z0, 0), z1]]) { if (b - a < 1e-3) continue; const m = new THREE.Mesh(boxW(x1 - x0, y1 - y0, b - a, 1.6), dirtM); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (a + b) / 2); m.receiveShadow = true; scene.add(m); soil.push(m); } };
    B(-16, FO[0], -3, -0.004, -10, 10); B(FO[1], 16, -3, -0.004, -10, 10); B(FI[0], FI[1], -3, -0.004, FI[2], FI[3]); B(FO[0], FO[1], -3, -0.004, -10, FO[2]); B(FO[0], FO[1], -3, -0.004, FO[3], 10); B(FO[0], FO[1], -3, -1.2, FO[2], FO[3]);
    // слои грунта в срезе: тёмная полоса дёрна и светлые прослойки
    const band = (y, h, col) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(32, h), new THREE.MeshStandardMaterial({ color: col, roughness: 1, transparent: true, opacity: 0.55 })); m.position.set(0, y, 0.004); m.userData.cutOnly = true; scene.add(m); soil.push(m); };
    band(-0.1, 0.2, 0x2a1e12); }
  // кучи вынутого грунта
  const piles = []; { const pg = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2); { const p = pg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 1 + 0.12 * Math.sin(x * 9 + z * 7) * Math.cos(z * 11 - x * 3) + 0.06 * Math.sin(x * 23 + z * 19); p.setXYZ(i, x * n, y * n, z * n); } pg.computeVertexNormals(); }
    for (const [x, z, sx, sz] of [[-0.9, 3.7, 1.2, 0.5], [4.1, -1.4, 0.45, 1.0], [0.2, -3.45, 1.6, 0.45], [-3.95, -0.6, 0.45, 1.4]]) {
      const m = new THREE.Mesh(pg, dirtM); m.position.set(x, 0, z); m.userData.s = [sx, sz]; m.castShadow = m.receiveShadow = true; scene.add(m); piles.push(m); } }
  // трава пучками
  const tuftT = canvasTex(256, 256, (g, w, h) => { const r = rng(5); for (let i = 0; i < 70; i++) { const x = w / 2 + (r() - 0.5) * w * 0.8; const hh = h * (0.35 + r() * 0.6); g.strokeStyle = `hsl(${80 + r() * 30},${40 + r() * 20}%,${22 + r() * 20}%)`; g.lineWidth = 3 + r() * 3; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (r() - 0.5) * 40, h - hh * 0.6, x + (r() - 0.5) * 70, h - hh); g.stroke(); } });
  const tuftM = new THREE.MeshStandardMaterial({ map: tuftT, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
  const tufts = (() => { const N = 12000; const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 0.3).translate(0, 0.21, 0), tuftM, N); const r = rng(11); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (let i = 0; i < N; i++) { let x, z; do { const a = r() * Math.PI * 2, d = 3 + Math.pow(r(), 0.8) * 36; x = Math.cos(a) * d; z = Math.sin(a) * d; } while ((Math.abs(x) < 4.4 && Math.abs(z) < 3.9) || (Math.abs(x + 4.0) < 1.4 && Math.abs(z - 4.9) < 1.5));
      q.setFromAxisAngle(UP, r() * Math.PI); const k = 0.55 + r() * 0.7; s.set(k, k, k); m.compose(V(x, 0, z), q, s); im.setMatrixAt(i, m); } im.receiveShadow = true; scene.add(im); return im; })();
  // снег на земле: проявляется пятнами (alphaTest по шуму)
  const snowAlpha = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h, rr = 8 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(255,255,255,${0.25 + r() * 0.3})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); } }, [1, 1], false);
  snowAlpha.wrapS = snowAlpha.wrapT = THREE.RepeatWrapping; snowAlpha.repeat.set(60, 60);
  const gsnowM = snowM.clone(); gsnowM.alphaMap = snowAlpha; gsnowM.alphaTest = 0.99; gsnowM.map = snowT.clone(); gsnowM.map.repeat.set(160, 160); gsnowM.bumpMap = gsnowM.map;
  const gsnow = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), gsnowM); gsnow.rotation.x = -Math.PI / 2; gsnow.position.y = 0.015; gsnow.receiveShadow = true; scene.add(gsnow);
  // лужи
  const puddleM = new THREE.MeshStandardMaterial({ color: 0x2a2a26, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.85 });
  const puddles = [[3.6, 2.9, 1.1, 0.6], [1.6, 3.3, 0.8, 0.45], [-1.2, 3.1, 0.7, 0.35], [3.5, 0.2, 0.5, 0.9], [-3.6, 1.2, 0.4, 0.8]].map(([x, z, a, b]) => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 32), puddleM); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.008, z); m.userData.s = [a, b]; scene.add(m); return m; });

  // ---------- деревья, деревня, холмы, лесополосы ----------
  const trees = []; { const r = rng(4); const spots = [[-11, -9, 7], [12, -8, 6.4], [-14, 6, 6], [15, 4, 6.8], [-9, -16, 5.8], [8, -18, 6.2], [-18, -3, 6.5], [19, -14, 7]];
    for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2, d = 24 + r() * 110; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (z > 0 && Math.abs(x) < 25) continue; spots.push([x, z, 5 + r() * 3.5]); }
    spots.forEach(([x, z, h], i) => { const t = makeRealTree(h, i + 2); t.position.set(x, 0, z); t.rotation.y = i * 1.3; scene.add(t); trees.push(t); }); }
  const leafMats = new Set(); trees.forEach((t) => t.traverse((o) => { if (o.isInstancedMesh) leafMats.add(o.material); }));
  [[-22, -24, 0.4, '#e8dcc0', 1], [21, -28, -0.5, '#d8e4e8', 2], [-34, -40, 0.2, '#f0e0d0', 3], [30, -46, -0.3, '#e0d8c8', 4], [-46, 10, 1.6, '#e8e0d0', 5], [44, 14, -1.4, '#d8d0c0', 6], [-8, -52, 0.1, '#e8e4d8', 7]]
    .forEach(([x, z, ry, wc, sd]) => { const h = realHouse(makeHouse(7 + (sd % 2) * 1.5, 6, 3.3, wc, '#8a3a2a', sd, 1), wc); h.position.set(x, 0, z); h.rotation.y = ry; scene.add(h); });
  { const hm = pbr('leafy_grass', [60, 30], { color: 0x7aa060 }); const r = rng(9); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + r() * 0.3, d = 250 + r() * 120; const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), hm); hl.scale.set(90 + r() * 80, 10 + r() * 16, 60 + r() * 50); hl.position.set(Math.cos(a) * d, -2, Math.sin(a) * d); hl.rotation.y = r() * 3; hl.userData.hill = true; scene.add(hl); } }
  const beltM = new THREE.MeshStandardMaterial({ color: 0x3f6a32, roughness: 1 });
  { const r = rng(14); const N = 900; const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), beltM, N); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (let i = 0; i < N; i++) { const a = r() * Math.PI * 2, d = 95 + r() * 150; const h = 4 + r() * 5; s.set(h * (0.5 + r() * 0.3), h * 0.75, h * (0.5 + r() * 0.3)); m.compose(V(Math.cos(a) * d, h * 0.7, Math.sin(a) * d), q, s); im.setMatrixAt(i, m); im.setColorAt(i, new THREE.Color().setHSL(0.25 + r() * 0.06, 0.4, 0.2 + r() * 0.1)); } scene.add(im); }

  // ---------- облачная «палуба» (гроза / зима) ----------
  const NOISE2 = `float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * vn(p); p = p * 2.03 + vec2(1.3, 7.1); a *= 0.5; } return s; }`;
  const SU = { time: { value: 0 }, amt: { value: 0 }, flash: { value: 0 }, col: { value: new THREE.Color(0x3a3e42) } };
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: SU,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float time, amt, flash; uniform vec3 col; varying vec3 vW; ${NOISE2}
      void main(){ vec2 q = vW.xz; float n = fbm(q / 240.0 + vec2(time * 0.03, 0.0)); float n2 = fbm(q / 60.0 - vec2(0.0, time * 0.05));
        vec3 c = col * (0.7 + 0.6 * n2) * (0.8 + 0.4 * n) + flash * vec3(0.9, 0.92, 1.0) * (0.4 + 0.6 * n2);
        float al = amt * (0.7 + 0.3 * smoothstep(0.3, 0.7, n * 0.7 + n2 * 0.45)); float far = length(vW.xz - cameraPosition.xz); al *= 1.0 - smoothstep(2200.0, 2900.0, far);
        gl_FragColor = vec4(c, clamp(al, 0.0, 1.0)); }` }));
  deck.rotation.x = Math.PI / 2; deck.position.y = 260; deck.renderOrder = 1; scene.add(deck);

  // ---------- кирпичи ----------
  const brickT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e8e2dc'; g.fillRect(0, 0, w, h); const r = rng(31); for (let i = 0; i < 3000; i++) { const v = 150 + r() * 105; g.fillStyle = `rgba(${v},${v * 0.95},${v * 0.9},${0.25 + r() * 0.4})`; const s = 1 + r() * 3; g.fillRect(r() * w, r() * h, s, s); }
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(60,40,30,${0.15 + r() * 0.25})`; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 2.5, 0, 7); g.fill(); }
    const e = g.createLinearGradient(0, 0, 0, h); e.addColorStop(0, 'rgba(0,0,0,0.25)'); e.addColorStop(0.08, 'rgba(0,0,0,0)'); e.addColorStop(0.92, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,0.25)'); g.fillStyle = e; g.fillRect(0, 0, w, h); });
  const brickM = new THREE.MeshStandardMaterial({ map: brickT, bumpMap: brickT, bumpScale: 2.5, roughness: 0.88 });
  const mortT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#d8d2c6'; g.fillRect(0, 0, w, h); const r = rng(8); for (let i = 0; i < 900; i++) { const v = 150 + r() * 90; g.fillStyle = `rgba(${v},${v},${v * 0.95},0.5)`; g.fillRect(r() * w, r() * h, 2, 2); } });
  const mortM = new THREE.MeshStandardMaterial({ map: mortT, bumpMap: mortT, bumpScale: 1.5, color: 0xc0b8a8, roughness: 1 });
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const qWall = WALLS.map((w) => new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(-w.dir.z, w.dir.x)));
  const mkLayer = (frame, rows, seed) => { const list = layoutBricks(frame, rows); const N = list.length;
    const bIM = new THREE.InstancedMesh(unitBox, brickM, N), mIM = new THREE.InstancedMesh(unitBox, mortM, N); bIM.castShadow = bIM.receiveShadow = mIM.receiveShadow = mIM.castShadow = true; bIM.frustumCulled = mIM.frustumCulled = false;
    const r = rng(seed); const c = new THREE.Color();
    list.forEach((b, i) => { const burnt = r() < 0.08; c.setHSL(0.02 + r() * 0.022, 0.55 + r() * 0.15, burnt ? 0.14 + r() * 0.05 : 0.22 + r() * 0.08); bIM.setColorAt(i, c); b.j = r(); b.j2 = r(); b.j3 = r();
      const W0 = WALLS[b.w]; b.per = (b.w === 0 ? b.u : b.w === 1 ? 6 + b.u : b.w === 2 ? 11 + b.u : 17 + b.u) / 22; });
    scene.add(bIM); scene.add(mIM); return { list, bIM, mIM, N }; };
  // чёрная «сердцевина» стены: видна только сквозь раскрытую трещину
  const crackCore = new THREE.Mesh(mergeGeometries([new THREE.PlaneGeometry(1.16, 2.9).translate(2.41, 1.45, 0), new THREE.PlaneGeometry(1.6, 0.75).translate(1.0, 2.08 + 0.37, 0)]), new THREE.MeshBasicMaterial({ color: 0x0b0806 })); crackCore.matrixAutoUpdate = false; crackCore.userData.m0 = new THREE.Matrix4().makeTranslation(0, 0, HD - WT / 2); scene.add(crackCore);
  const L1 = mkLayer(false, ROWS_FULL, 41), L2 = mkLayer(true, ROWS_FRAME, 42);
  // трещина (L1): правый «клин» передней стены + вся правая стена поворачиваются вокруг низа трещины
  const ucrack = (r) => (r < 12 ? 4.8 + (12 - r) * 0.067 : r < 27 ? 4.8 : 4.8 - (r - 26) * 0.13);
  for (const b of L1.list) b.piece = b.w === 1 || (b.w === 0 && b.u > ucrack(b.r));
  // осыпающиеся углы при землетрясении (L1 на цоколе)
  for (const b of L1.list) { const ue = Math.min(b.u, WALLS[b.w].L - b.u); b.loose = b.r >= 17 && ue < 0.5 && b.j < 0.75; b.tl = 17.0 + b.j2 * 0.55 + (ROWS_FULL - b.r) * 0.01; }
  const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const rotAbout = (out, axis, ang, px, py, pz) => out.makeTranslation(px, py, pz).multiply(_m2.makeRotationAxis(axis, ang)).multiply(new THREE.Matrix4().makeTranslation(-px, -py, -pz));
  const Gh = new THREE.Matrix4(), Gc = new THREE.Matrix4(), Gw = WALLS.map(() => new THREE.Matrix4()), Gtmp = new THREE.Matrix4();
  const AXZ = V(0, 0, 1);
  // падение кирпича при «стройке дождём»: приземление в tl, свободное падение до этого
  const dropY = (t, tl) => { const x = tl - t; if (x > 1.25) return null; if (x > 0) return 4.9 * x * x; const a = -x; return a < 0.12 ? Math.abs(Math.sin(a / 0.12 * Math.PI)) * 0.018 * (1 - a / 0.12) : 0; };
  const placeLayer = (Ly, t, o) => { const { list, bIM, mIM } = Ly;
    if (!o.vis) { bIM.visible = mIM.visible = false; return; } bIM.visible = mIM.visible = true;
    for (let i = 0; i < list.length; i++) { const b = list[i]; const W0 = WALLS[b.w];
      let tl = o.build ? o.build(b) : -1; const dy = dropY(t, tl); if (dy === null) { bIM.setMatrixAt(i, ZERO); mIM.setMatrixAt(i, ZERO); continue; }
      _p.copy(W0.o).addScaledVector(W0.dir, b.u).addScaledVector(W0.n, -WT / 2); _p.y = o.base + b.r * CH + 0.0385 + dy;
      _q.copy(qWall[b.w]); if (dy > 0.05) { _q2.setFromAxisAngle(W0.n, (b.j - 0.5) * dy * 0.25); _q.premultiply(_q2); }
      if (o.loose && b.loose && t > b.tl) { // вылетает наружу и падает
        Gtmp.copy(Gh).multiply(Gw[b.w]); const p0 = _p.clone().applyMatrix4(o.looseG(b)); const tau = t - b.tl; const v = W0.n.clone().multiplyScalar(1.2 + b.j3).addScaledVector(W0.dir, (b.j2 - 0.5) * 1.4); v.y = 0.6 + b.j * 0.8;
        const yl = 0.0325; const tg = (v.y + Math.sqrt(v.y * v.y + 2 * 9.8 * Math.max(0, p0.y - yl))) / 9.8; const tt = Math.min(tau, tg);
        _p.copy(p0).addScaledVector(v, tt); _p.y = p0.y + v.y * tt - 4.9 * tt * tt; if (tau > tg) { _p.addScaledVector(v.setY(0), Math.min(0.15, (tau - tg) * 0.5)); _p.y = yl; }
        _e.set(tt * (4 + b.j * 6), tt * 3 * b.j2, tt * 5 * (b.j3 - 0.5)); _q2.setFromEuler(_e); _q.premultiply(_q2); if (tau > tg) { _q.copy(qWall[b.w]); _q2.setFromAxisAngle(UP, b.j * 2); _q.premultiply(_q2); }
        _m.compose(_p, _q, _s.set(b.len, BH, WT)); bIM.setMatrixAt(i, _m); mIM.setMatrixAt(i, ZERO); continue; }
      // цепочка: дом (осадка/дрожь) · стена (разъезд) · клин трещины
      Gtmp.copy(Gh).multiply(Gw[b.w]); if (o.crack && b.piece) Gtmp.multiply(Gc);
      _m.compose(_p, _q, _s.set(b.len, BH, WT)); _m.premultiply(Gtmp); bIM.setMatrixAt(i, _m);
      _p.y -= 0.0045; _m.compose(_p, _q, _s.set(b.len + JT, CH, WT - 0.02)); _m.premultiply(Gtmp); mIM.setMatrixAt(i, dy > 0.03 ? ZERO : _m); }
    bIM.instanceMatrix.needsUpdate = mIM.instanceMatrix.needsUpdate = true; };
  // расписание «стройки дождём»
  const build1 = (b) => 0.05 + b.r * 0.074 + b.per * 0.14 + b.j * 0.05;
  const build1b = (b) => T_REB0 + b.r * 0.028 + b.per * 0.06 + b.j * 0.03;

  // ---------- фундамент, арматура, колонны, армопояс ----------
  const site = new THREE.Group(); scene.add(site);
  const fnd = []; { const S = (x0, x1, z0, z1) => { for (const [a, b] of [[z0, Math.min(z1, 0)], [Math.max(z0, 0), z1]]) { if (b - a < 1e-3) continue; const m = new THREE.Mesh(boxW(x1 - x0, 1.5, b - a, 1.2, true), frameM); m.position.set((x0 + x1) / 2, -1.2, (a + b) / 2); m.castShadow = m.receiveShadow = true; site.add(m); fnd.push(m); } };
    S(FO[0], FO[1], FI[3], FO[3]); S(FO[0], FO[1], FO[2], FI[2]); S(FO[0], FI[0], FI[2], FI[3]); S(FI[1], FO[1], FI[2], FI[3]); }
  const bar = (a, b, r = 0.007) => { const d = b.clone().sub(a); const g = new THREE.CylinderGeometry(r, r, d.length(), 5); g.translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); g.translate(a.x, a.y, a.z); return g; };
  const ringPath = (cx0, cx1, cz0, cz1) => [[V(cx0, 0, cz1), V(cx1, 0, cz1)], [V(cx1, 0, cz1), V(cx1, 0, cz0)], [V(cx1, 0, cz0), V(cx0, 0, cz0)], [V(cx0, 0, cz0), V(cx0, 0, cz1)]];
  // каркас ленты: 4 продольных прутка + хомуты каждые 0.4 м
  const mkCage = (w, h, y0, centerRing, step) => { const geos = []; const [cx0, cx1, cz0, cz1] = centerRing; const hw = w / 2 - 0.05;
    for (const [a, b] of ringPath(cx0, cx1, cz0, cz1)) { const d = b.clone().sub(a); const L = d.length(); const dn = d.clone().normalize(); const side = V(-dn.z, 0, dn.x);
      for (const sx of [-hw, hw]) for (const yy of [y0 + 0.06, y0 + h - 0.06]) geos.push(bar(a.clone().addScaledVector(side, sx).addScaledVector(dn, -hw).setY(yy), b.clone().addScaledVector(side, sx).addScaledVector(dn, hw).setY(yy)));
      for (let s = 0.2; s < L - 0.1; s += step) { const c = a.clone().addScaledVector(dn, s); const p1 = c.clone().addScaledVector(side, -hw), p2 = c.clone().addScaledVector(side, hw);
        geos.push(bar(p1.clone().setY(y0 + 0.06), p2.clone().setY(y0 + 0.06), 0.004), bar(p1.clone().setY(y0 + h - 0.06), p2.clone().setY(y0 + h - 0.06), 0.004), bar(p1.clone().setY(y0 + 0.06), p1.clone().setY(y0 + h - 0.06), 0.004), bar(p2.clone().setY(y0 + 0.06), p2.clone().setY(y0 + h - 0.06), 0.004)); } }
    return geos; };
  const fcage = new THREE.Mesh(mergeGeometries(mkCage(0.5, 1.45, -1.18, [-2.875, 2.875, -2.375, 2.375], 0.4)), rebarM); fcage.castShadow = true; site.add(fcage);
  // точки арматуры в срезе
  const dots = new THREE.Group(); { const dm = new THREE.MeshStandardMaterial({ color: 0x3a1e10, roughness: 0.5, metalness: 0.5 }); for (const cx of [-2.875, 2.875]) for (const sx of [-0.2, 0.2]) for (const yy of [-1.12, 0.21]) { const c = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), dm); c.position.set(cx + sx, yy, 0.003); dots.add(c); }
    for (const cx of [-2.875, 2.875]) for (const [w, h, x, y] of [[0.4, 0.01, 0, -1.12], [0.4, 0.01, 0, 0.21], [0.01, 1.33, -0.2, -0.455], [0.01, 1.33, 0.2, -0.455]]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(w, h), dm); r.position.set(cx + x, y, 0.0025); dots.add(r); }
    dots.visible = false; site.add(dots); }
  // колонны по углам
  const CORN = [[2.8, 2.3], [2.8, -2.3], [-2.8, -2.3], [-2.8, 2.3]];
  const cols = CORN.map(([x, z]) => { const m = new THREE.Mesh(boxW(0.4, TOP_FRAME - PL, 0.4, 1.2, true), frameM); m.position.set(x, PL, z); m.castShadow = m.receiveShadow = true; site.add(m); return m; });
  const ccages = CORN.map(([x, z]) => { const geos = []; for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) geos.push(bar(V(x + sx * 0.14, PL, z + sz * 0.14), V(x + sx * 0.14, TOP_BEAM - 0.04, z + sz * 0.14), 0.008));
    for (let y = PL + 0.15; y < TOP_FRAME; y += 0.25) { const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => V(x + a * 0.14, y, z + b * 0.14)); for (let k = 0; k < 4; k++) geos.push(bar(pts[k], pts[(k + 1) % 4], 0.004)); }
    const m = new THREE.Mesh(mergeGeometries(geos), rebarM); m.castShadow = true; site.add(m); return m; });
  // армопояс: 4 отрезка (растут вдоль длины по порядку обхода)
  const beamSegs = [[V(-HW, 0, HD - WT / 2), V(HW, 0, HD - WT / 2)], [V(HW - WT / 2, 0, HD), V(HW - WT / 2, 0, -HD)], [V(HW, 0, -HD + WT / 2), V(-HW, 0, -HD + WT / 2)], [V(-HW + WT / 2, 0, -HD), V(-HW + WT / 2, 0, HD)]];
  const beams = beamSegs.map(([a, b]) => { const L = a.distanceTo(b); const g = boxW(L, 0.3, WT, 1.2); g.translate(L / 2, 0.15, 0); const m = new THREE.Mesh(g, frameM); m.position.set(a.x, TOP_FRAME, a.z); m.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x); m.castShadow = m.receiveShadow = true; site.add(m); m.userData.L = L; return m; });
  const rcages = beamSegs.map(([a, b]) => { const L = a.distanceTo(b); const geos = []; for (const sz of [-0.08, 0.08]) for (const yy of [0.05, 0.25]) geos.push(bar(V(0, yy, sz), V(L, yy, sz), 0.007));
    for (let s = 0.1; s < L; s += 0.35) { const p = [V(s, 0.05, -0.08), V(s, 0.05, 0.08), V(s, 0.25, 0.08), V(s, 0.25, -0.08)]; for (let k = 0; k < 4; k++) geos.push(bar(p[k], p[(k + 1) % 4], 0.004)); }
    const m = new THREE.Mesh(mergeGeometries(geos), rebarM); m.position.set(a.x, TOP_FRAME, a.z); m.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x); site.add(m); return m; });
  // струя бетона
  const concStream = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1, 12, 1, true).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x6e6a64, roughness: 0.3 })); site.add(concStream);
  const chute = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1, 16).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5 })); chute.castShadow = true; site.add(chute); // шланг бетононасоса

  // ---------- плоская плита и снег на ней ----------
  const slab = new THREE.Group(); site.add(slab);
  const rimG = [[0, 2.625, 6.5, 0.25 + 0.25], [0, -2.625, 6.5, 0.5], [2.875, 0, 0.5, 4.75], [-2.875, 0, 0.5, 4.75]];
  const rims = rimG.map(([x, z, w, d]) => { const m = new THREE.Mesh(boxW(w, 0.2, d, 1.5), concM); m.position.set(x, 0.1, z); m.castShadow = m.receiveShadow = true; slab.add(m); const s = new THREE.Mesh(boxW(w, 1, d, 1.5, true), snowM); s.position.set(x, 0.2, z); s.castShadow = s.receiveShadow = true; slab.add(s); return s; });
  const halves = [-1, 1].map((sd) => { const g = new THREE.Group(); g.position.set(sd * 2.625, 0, 0); slab.add(g); // шарнир у внутренней грани стены
    const m = new THREE.Mesh(boxW(2.625, 0.2, 4.75, 1.5), concM); m.position.set(-sd * 2.625 / 2, 0.1, 0); m.castShadow = m.receiveShadow = true; g.add(m);
    const s = new THREE.Mesh(boxW(2.625, 1, 4.75, 1.5, true), snowM); s.position.set(-sd * 2.625 / 2, 0.2, 0); s.castShadow = s.receiveShadow = true; g.add(s); g.userData = { sd, s }; return g; });

  // ---------- двускатная крыша: фермы, профлист, фронтоны ----------
  const roof = new THREE.Group(); site.add(roof);
  const slopeFrame = (side) => { const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.rotation.set(PITCH, side > 0 ? 0 : Math.PI, 0); g.position.set(0, RIDGE_Y, 0); return g; };
  const trusses = []; for (let i = 0; i <= 10; i++) { const x = -3.0 + i * 0.6; const tg = new THREE.Group(); tg.position.set(x, TOP_BEAM, 0); roof.add(tg);
    for (const sd of [1, -1]) { const f = slopeFrame(sd); f.position.set(0, RIDGE_Y - TOP_BEAM, 0); const r = new THREE.Mesh(boxW(0.05, 0.16, SLOPE_L, 1), woodM); r.position.set(0, -0.08, SLOPE_L / 2); r.castShadow = true; f.add(r); tg.add(f); }
    const ch = new THREE.Mesh(boxW(0.05, 0.12, 5.4, 1), woodM); ch.position.y = 0.06; ch.castShadow = true; tg.add(ch);
    const kp = new THREE.Mesh(boxW(0.05, RIDGE_Y - TOP_BEAM, 0.1, 1, true), woodM); kp.castShadow = true; tg.add(kp); trusses.push(tg); }
  const sheetGeo = (() => { const g = new THREE.PlaneGeometry(0.92, SLOPE_L + 0.1, 46, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); const w = Math.sin(x / 0.2 * Math.PI * 2); p.setZ(i, 0.022 * clamp(w * 1.8, -1, 1)); } g.computeVertexNormals(); g.rotateX(-Math.PI / 2); g.translate(0, 0, SLOPE_L / 2); return g; })();
  const sheetM = new THREE.MeshStandardMaterial({ color: 0x7a1e1c, metalness: 0.55, roughness: 0.3, side: THREE.DoubleSide });
  const sheets = []; for (const sd of [1, -1]) for (let i = 0; i < 8; i++) { const f = slopeFrame(sd); roof.add(f); const m = new THREE.Mesh(sheetGeo, sheetM); m.position.set(-3.22 + i * 0.92, 0.04, 0); m.castShadow = m.receiveShadow = true; f.add(m); sheets.push({ m, f, i, sd }); }
  const ridgeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 7.4, 3, 1, false), sheetM); ridgeCap.rotation.z = Math.PI / 2; ridgeCap.position.set(0, RIDGE_Y + 0.07, 0); roof.add(ridgeCap);
  const gables = [-1, 1].map((sd) => { const s = new THREE.Shape(); s.moveTo(-HD, 0); s.lineTo(HD, 0); s.lineTo(0, RIDGE_Y - TOP_BEAM); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }); const m = new THREE.Mesh(g, pbr('weathered_brown_planks', [0.5, 0.5], { color: 0xc8b090 })); m.rotation.y = Math.PI / 2; m.position.set(sd * (HW - 0.02), TOP_BEAM, 0); m.castShadow = m.receiveShadow = true; roof.add(m); return m; });
  // снег на скатах: куски, скользят по скату, срываются с карниза и падают
  const SA = 9.8 * (Math.sin(PITCH) - 0.12 * Math.cos(PITCH));
  const lumpG = (() => { const g = boxW(1.62, 1, 0.92, 1.5, true, 4); const sub = g.toNonIndexed ? g : g; const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.5) p.setY(i, 1 + 0.15 * Math.sin(p.getX(i) * 5 + p.getZ(i) * 9)); g.computeVertexNormals(); return g; })();
  const mkRoofSnow = (t0, tSlide, seed) => { const r = rng(seed); const pcs = []; for (const sd of [1, -1]) for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) {
      const m = new THREE.Mesh(lumpG, snowM); m.castShadow = true; scene.add(m); pcs.push({ m, sd, x: -2.88 + i * 1.44, z: 0.37 + j * 0.74, ts: tSlide + j * 0.015 + r() * 0.03, sp: r() }); }
    return { pcs, t0, tSlide }; };
  const roofSnow = [mkRoofSnow(T_ROOFSNOW, T_SLIDE, 51), mkRoofSnow(T_SNOW2, T_SLIDE2, 52)];
  const roofSnowPiles = []; for (const sd of [1, -1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 7.4, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), snowM); m.position.set(0, 0, sd * (EAVE_Z + 0.55)); m.castShadow = m.receiveShadow = true; scene.add(m); roofSnowPiles.push(m); }

  // ---------- минвата, штукатурка, окна, дверь ----------
  const wallShape = (w, ext) => { const L = WALLS[w].L; const s = new THREE.Shape(); const a = w % 2 === 0 ? -ext : 0, b = w % 2 === 0 ? L + ext : L; s.moveTo(a, PL); s.lineTo(b, PL); s.lineTo(b, TOP_BEAM); s.lineTo(a, TOP_BEAM); s.closePath();
    for (const [u0, u1, r0, r1] of OPEN[w]) { const h = new THREE.Path(); h.moveTo(u0, PL + r0 * CH); h.lineTo(u0, PL + r1 * CH); h.lineTo(u1, PL + r1 * CH); h.lineTo(u1, PL + r0 * CH); h.closePath(); s.holes.push(h); } return s; };
  const placeOnWall = (m, w, d) => { const W0 = WALLS[w]; m.matrixAutoUpdate = false; m.matrix.makeBasis(W0.dir, UP, W0.n).setPosition(W0.o.clone().addScaledVector(W0.n, d)); };
  const woolT = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#d9b860'; g.fillRect(0, 0, w, h); const r = rng(13); for (let i = 0; i < 5000; i++) { const x = r() * w, y = r() * h, a = (r() - 0.5) * 0.8, l = 4 + r() * 14; g.strokeStyle = `rgba(${200 + r() * 55},${160 + r() * 60},${60 + r() * 50},0.55)`; g.lineWidth = 0.7 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    g.strokeStyle = 'rgba(90,60,20,0.55)'; g.lineWidth = 3; g.strokeRect(1, 1, w - 2, h - 2); });
  woolT.wrapS = woolT.wrapT = THREE.RepeatWrapping; woolT.repeat.set(1 / 1.2, 1 / 0.6);
  const wool = [], plaster = []; const plT = pbr('painted_plaster_wall', [1 / 2.5, 1 / 2.5], { color: 0xf0dcc0 });
  for (let w = 0; w < 4; w++) {
    const wm = new THREE.MeshStandardMaterial({ map: woolT, bumpMap: woolT, bumpScale: 3, roughness: 1, clippingPlanes: [new THREE.Plane(V(0, -1, 0), 0)] });
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(wallShape(w, 0.1), { depth: 0.1, bevelEnabled: false }), wm); placeOnWall(m, w, 0); m.castShadow = m.receiveShadow = true; site.add(m); wool.push(m);
    const pm = plT.clone(); pm.clippingPlanes = [new THREE.Plane(V(0, 1, 0), 0)];
    const p = new THREE.Mesh(new THREE.ExtrudeGeometry(wallShape(w, 0.12), { depth: 0.02, bevelEnabled: false }), pm); placeOnWall(p, w, 0.1); p.castShadow = p.receiveShadow = true; site.add(p); plaster.push(p); }
  // летящие плиты минваты (акцент на фронте заполнения)
  const flyWool = []; { const r = rng(61); const g = boxW(1.2, 0.6, 0.1, 1); const wm = new THREE.MeshStandardMaterial({ map: woolT, bumpMap: woolT, bumpScale: 3, roughness: 1 }); for (let w = 0; w < 4; w++) for (let k = 0; k < 7; k++) { const m = new THREE.Mesh(g, wm); m.castShadow = true; scene.add(m); flyWool.push({ m, w, u: 0.6 + r() * (WALLS[w].L - 1.2), y: PL + 0.3 + k / 7 * (TOP_BEAM - PL - 0.6), k }); } }
  const pvcM = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.35 }); const glassM = new THREE.MeshStandardMaterial({ color: 0x1a2630, metalness: 0.85, roughness: 0.04, envMapIntensity: 1.6 });
  const windows = []; for (let w = 0; w < 4; w++) for (const [u0, u1, r0, r1] of OPEN[w]) { const isDoor = r0 === 0; const g = new THREE.Group(); const ww = u1 - u0, hh = (r1 - r0) * CH; const fr = 0.07;
    if (isDoor) { const d = new THREE.Mesh(boxW(ww - 0.02, hh - 0.01, 0.07, 1), new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.5, metalness: 0.3 })); g.add(d); const hd = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.04), new THREE.MeshStandardMaterial({ color: 0xd0c8b8, metalness: 0.9, roughness: 0.2 })); hd.position.set(ww * 0.32, 0, 0.06); g.add(hd); }
    else { for (const [x, y, sw, sh] of [[0, hh / 2 - fr / 2, ww, fr], [0, -hh / 2 + fr / 2, ww, fr], [-ww / 2 + fr / 2, 0, fr, hh], [ww / 2 - fr / 2, 0, fr, hh], [0, 0, fr * 0.8, hh]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.08), pvcM); b.position.set(x, y, 0); b.castShadow = true; g.add(b); }
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(ww - fr, hh - fr), glassM); gl.position.z = 0.005; g.add(gl); const sill = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.1, 0.03, 0.28), pvcM); sill.position.set(0, -hh / 2 - 0.015, 0.2); g.add(sill); }
    const c = wallPoint(w, (u0 + u1) / 2, PL + (r0 + r1) / 2 * CH, -WT / 2 + 0.02); g.userData = { c, w, rest: qWall[w].clone(), isDoor, k: windows.length }; scene.add(g); windows.push(g); }

  // ---------- реквизит стройки ----------
  const [crate, bag1, bag2, toolbox, hammer, truck, fence, crate2] = await Promise.all([loadModel('wooden_crate_01'), loadModel('cement_bag'), loadModel('cement_bag'), loadModel('metal_toolbox'), loadModel('sledgehammer_01'), loadModel('hand_truck'), loadModel('modular_chainlink_fence'), loadModel('wooden_crate_02')]);
  crate.position.set(-3.6, 0, 5.3); crate.rotation.y = 0.08; scene.add(crate);
  bag1.position.set(-5.6, 0, 3.2); bag1.rotation.y = 0.2; scene.add(bag1); bag2.position.set(-5.57, 0.18, 3.22); bag2.rotation.y = Math.PI / 2 - 0.15; scene.add(bag2);
  { const t = canvasTex(512, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = '800 62px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(200,40,30,0.92)'; g.fillText('ПОДПИШИСЬ', w / 2, h / 2 + 6); const r = rng(3); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.6})`; g.fillRect(r() * w, r() * h, 2 + r() * 6, 2 + r() * 4); } });
    const st = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.185), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 })); st.position.set(0, 0.17, 0.207); crate.add(st); }
  toolbox.position.set(6.3, 0, 0.6); toolbox.rotation.y = -0.5; scene.add(toolbox); hammer.position.set(6.4, 0, 1.3); hammer.rotation.set(0, 0.3, 1.45); hammer.position.y = 0.05; scene.add(hammer);
  truck.position.set(5.4, 0, 2.6); truck.rotation.y = -0.9; scene.add(truck); crate2.position.set(-5.6, 0, -2.4); crate2.rotation.y = 0.6; scene.add(crate2);
  for (const x of [-8.1, 0, 8.1]) { const f = fence.clone(); f.position.set(x, 0, -8.5); scene.add(f); }
  // поддон кирпича
  { const pal = new THREE.Mesh(boxW(1.0, 0.14, 1.0, 1), woodM); pal.position.set(6.2, 0.07, -1.6); pal.castShadow = true; scene.add(pal); const im = new THREE.InstancedMesh(unitBox, brickM, 4 * 3 * 10); const c = new THREE.Color(); const r = rng(5); let n = 0;
    for (let y = 0; y < 10; y++) for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) { _m.compose(V(6.2 - 0.38 + a * 0.255, 0.14 + 0.035 + y * 0.07, -1.6 - 0.25 + b * 0.25 + (y % 2) * 0.01), _q.identity(), _s.set(0.245, 0.064, 0.24)); im.setMatrixAt(n, _m); c.setHSL(0.03, 0.55, 0.28 + r() * 0.08); im.setColorAt(n++, c); }
    im.castShadow = true; im.receiveShadow = true; scene.add(im); }

  // ---------- копка: комья земли летят из «головы» траншеи ----------
  const tileC = fillTiles.map((m) => { const b = new THREE.Box3().setFromObject(m); return b.getCenter(new THREE.Vector3()); });
  const digPt = (t) => { const f = clamp(seg(t, T_DIG0, T_DIG1)) * (tileC.length - 1); const i = Math.floor(f), k = f - i; return tileC[i].clone().lerp(tileC[Math.min(i + 1, tileC.length - 1)], k); };
  const CL = 260; const clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 1 }), CL); clods.castShadow = true; clods.frustumCulled = false; scene.add(clods);
  const clodD = []; { const r = rng(71); for (let i = 0; i < CL; i++) { const tl = T_DIG0 + (i / CL) * (T_DIG1 - T_DIG0 - 0.05); const a = r() * Math.PI * 2; clodD.push({ tl, p: null, v: V(Math.cos(a) * (0.8 + r() * 1.6), 2.4 + r() * 2.2, Math.sin(a) * (0.8 + r() * 1.6)), s: 0.6 + r() * 1.4, sp: r() * 8 }); } }
  const placeClods = (t) => { clods.visible = t > T_DIG0 && t < T_DIG1 + 1.5; if (!clods.visible) return; for (let i = 0; i < CL; i++) { const c = clodD[i]; const tau = t - c.tl; if (tau < 0 || tau > 1.6) { clods.setMatrixAt(i, ZERO); continue; }
      if (!c.p) c.p = digPt(c.tl).setY(-0.3); _p.copy(c.p).addScaledVector(c.v, tau); _p.y = c.p.y + c.v.y * tau - 4.9 * tau * tau; if (_p.y < 0.03 && tau > 0.3) { clods.setMatrixAt(i, ZERO); continue; }
      _q.setFromEuler(_e.set(tau * c.sp, tau * c.sp * 0.7, 0)); _m.compose(_p, _q, _s.setScalar(c.s)); clods.setMatrixAt(i, _m); } clods.instanceMatrix.needsUpdate = true; };

  // ---------- частицы: пыль/снег-клубы, дождь, снегопад ----------
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 10; i++) { const x = w / 2 + (r() - 0.5) * 90, y = h / 2 + (r() - 0.5) * 90, rr = 45 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; const PUFF = (t0, p, n, o = {}) => { const r = rng(Math.floor(t0 * 100) + n); for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: o.col ?? 0xb8a48a, transparent: true, depthWrite: false, opacity: 0 })); s.renderOrder = 20; scene.add(s);
      const a = r() * Math.PI * 2; const sp = o.spread ?? 0.5; puffs.push({ s, t0: t0 + r() * (o.dt ?? 0.15), o: V(p[0] + (r() - 0.5) * (o.sx ?? sp), p[1] + r() * (o.sy ?? 0.2), p[2] + (r() - 0.5) * (o.sz ?? sp)), v: V(Math.cos(a) * (o.v ?? 1.2), (o.vy ?? 0.4) + r() * 0.5, Math.sin(a) * (o.v ?? 1.2)), sz: (o.size ?? 0.6) * (0.6 + r() * 0.8), life: o.life ?? 1.6, a: o.alpha ?? 0.35, rot: r() * 6 }); } };
  // стройка дождём: удары нижних рядов
  for (let w = 0; w < 4; w++) for (let k = 0; k < 4; k++) { const u = (k + 0.5) / 4 * WALLS[w].L; const p = wallPoint(w, u, 0.05, 0.1); PUFF(0.06 + (w * 6 + u) / 22 * 0.14, [p.x, p.y, p.z], 3, { size: 0.5, v: 0.8, alpha: 0.3 }); }
  for (let w = 0; w < 4; w++) for (let k = 0; k < 3; k++) { const p = wallPoint(w, (k + 0.5) / 3 * WALLS[w].L, PL, 0.1); PUFF(T_REB0 + 0.02 + k * 0.03, [p.x, p.y, p.z], 2, { size: 0.45, v: 0.7, alpha: 0.25 }); }
  for (let k = 0; k < 14; k++) { const tt = T_DIG0 + k / 14 * (T_DIG1 - T_DIG0); const p = digPt(tt); PUFF(tt, [p.x, 0.1, p.z], 2, { col: 0x8a6a4a, size: 0.6, v: 0.6, vy: 0.8, alpha: 0.35, life: 1.2 }); }
  PUFF(T_SINK + 0.1, [2.5, 0.1, 2.9], 6, { col: 0x6a5a48, size: 0.7, v: 0.9, spread: 2 }); for (let k = 0; k < 6; k++) { const y = 0.8 + k * 0.33; PUFF(T_CRACK + 0.15 + k * 0.08, [-3 + ucrack(Math.round((y) / CH)) + 0.05, y, 2.6], 2, { size: 0.12, v: 0.3, vy: -0.3, alpha: 0.4, life: 1.2 }); }
  PUFF(T_QUAKE + 0.05, [0, 0.1, 3.0], 10, { spread: 7, size: 1.0, v: 1.2, alpha: 0.3, dt: 0.5 }); PUFF(T_QUAKE + 0.05, [0, 0.1, -3.0], 6, { spread: 7, size: 1.0, alpha: 0.25 });
  for (const [x, z] of CORN) PUFF(T_SPLIT + 0.1, [x * 1.08, 1.8, z * 1.08], 5, { size: 0.7, v: 0.8, vy: -0.2, alpha: 0.35, spread: 0.6, sy: 1.2 });
  for (const [x, z] of CORN) PUFF(17.45, [x * 1.25, 0.1, z * 1.25], 5, { size: 0.6, v: 1.0, alpha: 0.35, dt: 0.4 });
  PUFF(T_SLAB1, [0, TOP_BEAM + 0.1, 0], 14, { sx: 7, sz: 6, size: 0.8, v: 1.4, vy: 0.2, alpha: 0.3 });
  PUFF(T_BREAK + 0.45, [0, 0.6, 0], 16, { col: 0xf4f6fa, sx: 5, sz: 4, size: 1.2, v: 1.6, vy: 1.4, alpha: 0.5, life: 2.2 }); PUFF(T_BREAK + 0.1, [0, TOP_BEAM + 0.6, 0], 8, { col: 0xf4f6fa, sx: 5, sz: 4, size: 0.9, v: 0.8, vy: 0.6, alpha: 0.45 });
  for (const sd of [1, -1]) for (const [t0] of [[T_SLIDE + 0.45], [T_SLIDE2 + 0.45]]) PUFF(t0, [0, 0.4, sd * (EAVE_Z + 0.5)], 12, { col: 0xf4f6fa, sx: 7, sz: 0.6, size: 1.0, v: 1.0, vy: 0.8, alpha: 0.5, dt: 0.35, life: 1.8 });
  const placePuffs = (t) => { for (const p of puffs) { const u = t - p.t0; if (u < 0 || u > p.life) { p.s.visible = false; continue; } p.s.visible = true; const e = 1 - Math.exp(-u * 2.2);
      p.s.position.copy(p.o).addScaledVector(p.v, e * 0.9); p.s.position.y = Math.max(0.1, p.s.position.y); const k = p.sz * (0.5 + e * 2.0); p.s.scale.set(k, k, 1); p.s.material.rotation = p.rot + u * 0.3; p.s.material.opacity = p.a * Math.min(1, u * 8) * (1 - u / p.life); } };
  // дождь
  const RN = 3500; const rainG = new THREE.BufferGeometry(); rainG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RN * 6), 3)); const rainM = new THREE.LineBasicMaterial({ color: 0xc8d4e0, transparent: true, opacity: 0.45, depthWrite: false });
  const rain = new THREE.LineSegments(rainG, rainM); rain.frustumCulled = false; scene.add(rain); const rainD = []; { const r = rng(91); for (let i = 0; i < RN; i++) rainD.push([r() * 24 - 12, r() * 14, r() * 24 - 12, 0.8 + r() * 0.4]); }
  const placeRain = (t, c) => { const k = rainK(t); rain.visible = k > 0.01; if (!rain.visible) return; const a = rainG.attributes.position.array; const n = Math.floor(RN * k);
    for (let i = 0; i < RN; i++) { const [x, y0, z, s] = rainD[i]; const y = 14 - ((14 - y0 + t * 13 * s) % 14) - 1; const j = i * 6; if (i >= n) { a.fill(0, j, j + 6); continue; } a[j] = c.x + x; a[j + 1] = y; a[j + 2] = c.z + z; a[j + 3] = c.x + x - 0.05; a[j + 4] = y - 0.45; a[j + 5] = c.z + z + 0.02; } rainG.attributes.position.needsUpdate = true; };
  // снегопад
  const SN = 6000; const snowG = new THREE.BufferGeometry(); snowG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SN * 3), 3));
  const flakeT = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const flakes = new THREE.Points(snowG, new THREE.PointsMaterial({ size: 0.07, map: flakeT, transparent: true, depthWrite: false, color: 0xffffff, sizeAttenuation: true })); flakes.frustumCulled = false; scene.add(flakes);
  const snowD = []; { const r = rng(93); for (let i = 0; i < SN; i++) snowD.push([r() * 30 - 15, r() * 14, r() * 30 - 15, 0.7 + r() * 0.6, r() * 6]); }
  const placeSnow = (t, c) => { const k = snowfallK(t); flakes.visible = k > 0.01; if (!flakes.visible) return; snowG.setDrawRange(0, Math.floor(SN * Math.min(1, k)));
    const a = snowG.attributes.position.array; for (let i = 0; i < SN; i++) { const [x, y0, z, s, ph] = snowD[i]; const y = 14 - ((14 - y0 + t * 1.3 * s) % 14); a[i * 3] = c.x + x + Math.sin(t * 0.9 + ph) * 0.4; a[i * 3 + 1] = y; a[i * 3 + 2] = c.z + z + Math.cos(t * 0.7 + ph) * 0.3; const dx = a[i * 3] - cam.position.x, dy = y - cam.position.y, dz = a[i * 3 + 2] - cam.position.z; if (dx * dx + dy * dy + dz * dz < 2.5) a[i * 3 + 1] = -50; } snowG.attributes.position.needsUpdate = true; };

  // ---------- герой: строитель ----------
  const hero = await castMember('builder'); scene.add(hero);
  const B = (n) => { let r = null; hero.traverse((o) => { if (!r && o.isSkinnedMesh) r = o.skeleton.bones.find((x) => x.name === 'mixamorig' + n) || null; }); return r || hero.getObjectByName('mixamorig' + n); }; const bHead = B('Head'), bRH = B('RightHand');
  const H1 = V(-4.4, 0, 4.2), HD1 = V(-1.6, 0, 3.4);
  // анимации по времени: [t0, клип, смещение клипа]
  const ACTS = [[-9, 'Idle', 0], [2.92, 'Walk', 0], [3.55, 'Victory', 0.6], [5.0, 'Idle', 1], [6.86, 'Terrified', 0.5], [9.26, 'Pointing', 0.3], [10.9, 'Idle', 2], [11.4, 'Pointing', 0.6], [13.3, 'Idle', 3],
    [T_QUAKE, 'Terrified', 0.2], [T_FLASH2, 'Idle', 0], [19.6, 'Thinking', 0.5], [23.84, 'Idle', 1.5], [26.15, 'Waving1', 0.1], [27.3, 'Idle', 2], [T_BREAK, 'Terrified', 0.4], [T_FLASH3, 'Idle', 3], [37.7, 'Clapping', 0],
    [38.76, 'Idle', 4], [42.38, 'Cheering', 0.2], [44.5, 'Victory', 0.8], [46.1, 'Idle', 1], [47.2, 'Victory1', 0.5]];
  const heroAt = (t) => { // позиция и курс
    if (t < 2.92) return [V(-6.4, 0, 4.6), 0.9]; if (t < 3.55) { const u = seg(t, 2.92, 3.55); return [V(lerp(-6.4, H1.x, u), 0, lerp(4.6, H1.z, u)), lerp(1.4, 0.35, smooth(u))]; }
    return [H1.clone(), t > T_FLASH1 && t < 13.3 ? 0.95 : 0.35]; };
  const placeHero = (t) => { const [p, yaw] = heroAt(t); hero.position.copy(p); hero.rotation.y = yaw;
    let i = 0; while (i + 1 < ACTS.length && t >= ACTS[i + 1][0]) i++; const [t0, clip, off] = ACTS[i]; const prev = i > 0 ? ACTS[i - 1] : null; const k = prev ? 1 - smooth(seg(t, t0, t0 + 0.25)) : 0;
    const walkT = clip === 'Walk' ? (t - t0) * 1.0 : 0; hero.anim(clip, clip === 'Walk' ? walkT : t - t0 + off, { mix: prev && k > 0 ? prev[1] : null, mixT: prev ? t - prev[0] + prev[2] : 0, k, speed: clip === 'Digging' ? 1.6 : 1 });
  };
  // снеговик-«лопата» для копки не нужен в остальное время

  // ---------- камера ----------
  const C = (t0, t1, p0, p1, g0, g1, f0, f1 = f0, o = {}) => ({ t0, t1, f: (u) => { const e = (o.ease || easeOut)(u); return { p: L3(p0, p1, e), tg: L3(g0, g1, o.tgEase ? o.tgEase(u) : e), fov: lerp(f0, f1, u), roll: lerp(o.r0 || 0, o.r1 ?? o.r0 ?? 0, u) }; } });
  const orbit = (t0, t1, a0, a1, rad, h0, h1, tg, f0, f1 = f0) => ({ t0, t1, f: (u) => { const a = lerp(a0, a1, smooth(u)); return { p: [tg[0] + Math.sin(a) * rad, lerp(h0, h1, u), tg[2] + Math.cos(a) * rad], tg, fov: lerp(f0, f1, u) }; } });
  const SHOTS = [
    C(0, 0.8, [4.6, 0.16, 4.9], [4.1, 0.3, 4.5], [1.6, 0.9, 2.3], [1.2, 1.2, 2.2], 62, 56, { r0: -0.08, r1: -0.04 }),          // земля: кирпичи бьют в грунт перед объективом
    C(0.8, 1.94, [1.2, 17, 4.5], [0.8, 15.5, 3.2], [0, 0.5, 0.3], [0, 0.8, 0], 52, 48, { r0: 0.0, r1: 0.06 }),                   // дрон: стены растут рядами
    C(1.94, 2.92, [2.4, 0.3, 4.4], [2.2, 0.32, 4.0], [0.8, 0.1, 2.5], [0.6, 0.14, 2.5], 48, 44, { r0: 0.05 }),            // у основания: прямо на траве
    C(2.92, 4.82, [-8.6, 1.5, 10.2], [-7.4, 1.6, 8.8], [-2.4, 1.5, 1.2], [-2.2, 1.6, 1.4], 46, 42),                              // герой и «дом»
    C(4.82, 6.12, [-3.2, 0.5, 8.8], [-2.6, 2.0, 10.0], [0, 4.5, -6], [0, 5.5, -6], 58, 54, { r0: 0.04 }),                         // небо темнеет
    C(6.12, 6.86, [3.7, 0.4, 4.3], [3.5, 0.35, 4.0], [2.6, 0.1, 2.8], [2.5, 0.1, 2.7], 46, 42, { r0: -0.04 }),                    // ливень, лужи у стены
    C(T_SINK, 7.62, [1.6, 1.4, 16.5], [1.5, 1.35, 15.7], [0.4, 0.9, 0], [0.4, 0.9, 0], 52, 50),                                    // дом оседает
    C(7.62, 8.32, [3.3, 1.5, 5.0], [3.1, 1.5, 4.6], [2.1, 1.4, 2.5], [2.1, 1.4, 2.5], 44, 40),                                    // трещина
    C(8.32, T_FLASH1, [2.75, 2.15, 3.75], [2.6, 2.1, 3.35], [1.85, 2.0, 2.5], [1.85, 2.0, 2.5], 40, 36, { r0: 0.03 }),             // трещина крупно
    C(T_FLASH1, 10.34, [5.8, 6.2, 8.4], [5.0, 5.6, 7.4], [-0.3, -0.4, 0.3], [-0.3, -0.4, 0.3], 50, 48),                          // траншея копается (таймлапс)
    C(10.34, 11.18, [0.6, 15.5, 2.8], [0.4, 14.2, 2.0], [0, -0.3, 0], [0, -0.3, 0], 50, 47, { r0: 0.05, r1: 0.1 }),                // траншея сверху
    C(11.18, T_CUT0, [4.1, 0.9, 4.0], [3.8, 0.75, 3.7], [1.0, -0.6, 2.38], [0.6, -0.5, 2.38], 52, 48, { r0: -0.05 }),              // заливка
    C(T_CUT0, 13.24, [-1.0, -0.15, 5.8], [-1.3, -0.25, 5.0], [-2.2, -0.45, 0], [-2.4, -0.5, 0], 46, 42),                         // разрез
    C(13.24, T_CUT1, [-2.3, -0.2, 2.9], [-2.4, -0.25, 2.5], [-2.875, -0.45, 0], [-2.875, -0.5, 0], 44, 40),                  // разрез крупно: арматура
    C(T_CUT1, T_QUAKE, [7.4, 2.1, 9.6], [6.6, 2.0, 8.6], [0, 1.4, 0], [0, 1.4, 0], 44, 42),                                       // дом на фундаменте
    C(T_QUAKE, 15.88, [-1.4, 0.35, 7.6], [-1.3, 0.4, 7.1], [0, 1.9, 0], [0, 1.9, 0], 56, 54, { r0: 0.06 }),                      // землетрясение
    C(15.88, T_SPLIT, [4.7, 1.8, 4.5], [4.5, 1.8, 4.2], [3.0, 1.7, 2.5], [3.0, 1.7, 2.5], 46, 44),                               // угол
    C(T_SPLIT, T_FLASH2, [5.5, 12, 11.5], [4.5, 13, 10], [0, 0.8, 0], [0, 0.6, 0], 50, 48, { r0: 0.02 }),                        // стены разъезжаются
    orbit(T_FLASH2, 19.64, 0.9, 0.55, 12, 7.5, 7.0, [0, 1.2, 0], 48, 46),                                                          // угловые каркасы
    C(19.64, 20.96, [4.3, 1.0, 4.2], [4.1, 1.6, 3.9], [2.8, 1.2, 2.3], [2.8, 1.7, 2.3], 48, 46),                                 // колонна растёт
    C(20.96, 21.7, [6.8, 4.6, 8.6], [6.2, 4.4, 7.9], [0, 1.2, 0], [0, 1.3, 0], 48, 46),                                          // все колонны
    C(21.7, 22.84, [2.6, 9.5, 6.4], [2.0, 10, 5.4], [0, 2.8, 0], [0, 2.8, 0], 46, 44),                                           // арматура пояса
    C(22.84, T_XRAY0, [3.8, 3.75, 3.9], [3.6, 3.7, 3.6], [-1.5, 2.9, 2.35], [-1.8, 2.9, 2.35], 52, 50),                           // заливка пояса
    orbit(T_XRAY0, T_TEST, 0.55, 1.15, 12.5, 4.6, 4.2, [0, 1.6, 0], 44, 42),                                                       // рентген каркаса
    C(T_TEST, 26.2, [5.9, 0.6, 7.9], [5.5, 0.7, 7.3], [0, 2.0, 0], [0, 2.0, 0], 50, 48, { r0: -0.04 }),                        // проверка толчком
    C(26.2, T_SLAB0 - 0.04, [-3.45, 0.85, 7.9], [-3.5, 0.85, 7.4], [-3.8, 0.7, 4.7], [-3.8, 0.7, 4.7], 54, 52),                   // ПОДПИШИСЬ
    C(27.26, T_SLAB1, [5.4, 0.7, 8.6], [5.0, 0.9, 8.0], [0, 3.4, 0], [0, 3.2, 0], 50, 48),                                       // плита опускается
    C(T_SLAB1, 29.74, [5.6, 10.5, 9.4], [5.0, 11, 8.4], [0, 2.9, 0], [0, 2.9, 0], 46, 44),                                       // плоская крыша
    C(29.74, 30.62, [-8.6, 2.6, 10.6], [-7.6, 2.5, 9.4], [0, 2.2, 0], [0, 2.2, 0], 44, 42),                                      // зима
    C(30.62, 31.78, [6.4, 7.6, 8.8], [5.8, 7.2, 8.0], [0, 3.2, 0], [0, 3.2, 0], 46, 44),                                         // тонны снега
    C(31.78, 32.46, [7.0, 6.4, 9.2], [6.6, 6.2, 8.7], [0, 2.0, 0], [0, 2.0, 0], 46, 44),                                        // проваливается
    C(32.46, T_FLASH3, [0.7, 14.5, 2.6], [0.5, 13.5, 2.0], [0, 0, 0], [0, 0, 0], 50, 48, { r0: 0.1, r1: 0.16 }),                  // внутрь
    C(T_FLASH3, 34.3, [-6.8, 3.2, 7.6], [-6.0, 3.4, 6.8], [0, 4.0, 0], [0, 4.2, 0], 50, 48),                                     // фермы
    C(34.3, 35.38, [14, 4.0, 0.8], [13, 4.1, 0.5], [0, 4.0, 0], [0, 4.0, 0], 46, 44),                                            // крутая двускатная
    C(35.38, 36.94, [2.9, 3.9, 5.6], [2.5, 4.3, 5.0], [0.4, 4.6, 1.3], [0.2, 4.8, 1.0], 50, 46),                                 // профлист
    C(36.94, 37.58, [3.4, 1.0, 6.6], [3.2, 1.1, 6.3], [1.0, 4.0, 2.0], [1.0, 4.1, 2.0], 54, 52, { r0: -0.03 }),                  // снег на скате
    C(37.58, 38.76, [7.6, 2.4, 10.2], [7.0, 2.2, 9.4], [0, 2.8, 0], [0, 2.6, 0], 46, 44),                                        // снег съезжает
    C(38.76, 40.02, [-6.4, 2.0, 8.0], [-5.8, 1.9, 7.3], [-0.8, 1.5, 1.5], [-0.8, 1.5, 1.5], 46, 44),                             // минвата
    C(40.02, 40.82, [-1.2, 1.5, 4.3], [-1.3, 1.45, 4.0], [-2.15, 1.2, 2.55], [-2.15, 1.2, 2.55], 44, 42),                           // минвата крупно
    C(40.82, T_PLASTER, [1.4, 1.7, 6.6], [1.2, 1.7, 5.6], [1.0, 1.6, 2.5], [1.0, 1.6, 2.5], 46, 44),                             // окна
    C(T_PLASTER, 43.1, [-7.4, 1.5, 8.6], [-7.0, 1.5, 8.0], [-3.2, 1.6, 3.0], [-3.0, 1.7, 2.8], 46, 44),                         // поздравляю
    C(43.1, 45.44, [-6.2, 0.4, 7.4], [-5.6, 1.0, 8.8], [-3.0, 2.0, 1.5], [-2.6, 2.4, 1.0], 58, 52, { ease: smoother }),         // крепость
    C(45.44, 46.92, [9.6, 2.3, 13.2], [9.0, 2.2, 12.4], [0, 2.6, 0], [0, 2.6, 0], 46, 44),                                         // толчки
    C(46.92, 47.66, [6.6, 2.4, 10.0], [6.2, 2.4, 9.4], [0, 3.8, 0.5], [0, 3.7, 0.5], 46, 44),                                     // сугробы
    C(47.66, 50.2, [-6.5, 2.8, 14.5], [-12, 9, 25], [0, 2.6, 0], [0, 2.2, 0], 44, 42, { ease: smoother }),                     // финал
  ];
  const shotAt = (t) => SHOTS.find((s) => t >= s.t0 && t < s.t1) || SHOTS[SHOTS.length - 1];
  const whipAt = (t) => { for (const w of WHIPS) { const x = t - w.T; if (x >= -0.12 && x < 0) { const k = (x + 0.12) / 0.12; return { w, a: easeIn(k) * 0.75, spd: 0.75 * 3 * k * k / 0.12 }; }
      if (x >= 0 && x < 0.2) { const k = x / 0.2; return { w, a: -(1 - easeOut(k)) * 0.75, spd: 0.75 * 3 * (1 - k) * (1 - k) / 0.2 }; } } return null; };
  let focusD = 5;
  const setCam = (t) => { const s = shotAt(t); const u = (t - s.t0) / (s.t1 - s.t0); const c = s.f(u, t);
    const dist = Math.hypot(c.p[0] - c.tg[0], c.p[1] - c.tg[1], c.p[2] - c.tg[2]); const dr = 0.01 * Math.min(30, dist);
    cam.position.set(c.p[0] + Math.sin(t * 1.1) * dr, c.p[1] + Math.sin(t * 1.5 + 1) * dr * 0.7, c.p[2]); cam.up.set(0, 1, 0); cam.lookAt(...c.tg); cam.fov = c.fov; cam.rotateZ(c.roll || 0); focusD = dist;
    if (QS.get('cam')) { const q = QS.get('cam').split(',').map(Number); cam.position.set(q[0], q[1], q[2]); cam.lookAt(q[3], q[4], q[5]); cam.fov = q[6]; focusD = Math.hypot(q[0] - q[3], q[1] - q[4], q[2] - q[5]); }
    const ks = shakeK(t); if (ks > 0.01) { cam.rotateX(Math.sin(t * 71) * 0.012 * ks + Math.sin(t * 23) * 0.006 * ks); cam.rotateY(Math.sin(t * 53 + 1) * 0.012 * ks); cam.rotateZ(Math.sin(t * 37) * 0.006 * ks); }
    const wh = whipAt(t); let vel = [0, 0], white = 0;
    if (wh) { const [dx, dy] = wh.w.d; cam.rotateY(-dx * wh.a); cam.rotateX(dy * wh.a); const m = Math.min(0.22, wh.spd / 30 / THREE.MathUtils.degToRad(c.fov) * 0.9); vel = [dx * m, dy * m * (W / H)]; white = 0.35 * Math.max(0, 1 - Math.abs(t - wh.w.T) / 0.09); }
    cam.updateProjectionMatrix(); return { vel, white, tg: c.tg }; };

  // ---------- пост-обработка ----------
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, H); ao.updateGtaoMaterial({ radius: 0.3, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.blendIntensity = 0.7; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...a) => { scene.traverse((o) => { if (o.visible && (o.isSprite || o.isPoints || o.isLineSegments || (o.material && o.material.transparent))) { o.visible = false; hid.push(o); } }); aoRender(...a); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bokeh = QS.get('nodof') ? null : new BokehPass(scene, cam, { focus: 3, aperture: 0.0003, maxblur: 0.008 }); if (bokeh) composer.addPass(bokeh);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.22, 0.5, 0.88); composer.addPass(bloom);
  const whip = new ShaderPass(WhipShader); whip.uniforms.aspect.value = W / H; composer.addPass(whip);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(RealGrade); grade.uniforms.res.value.set(W, H); composer.addPass(grade);

  // ---------- HUD ----------
  class HouseHUD extends HUDBase {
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
    arc(cx, cy, r, a0, a1, k, label) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; const a = lerp(a0, a1, easeOut(clamp(k * 2)));
      for (const [lw, c] of [[11 * s, '#111'], [6 * s, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(cx, cy, r, a0, a, a < a0); g.stroke(); } g.restore();
      const am = (a0 + a1) / 2; this.text(label, cx + Math.cos(am) * (r + 70 * s), cy + Math.sin(am) * (r + 70 * s), 64 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.14 }); }
    check(x, y, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = '#22b14c'; g.strokeStyle = '#111'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 44, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = 12; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-20, 2); g.lineTo(-5, 18); g.lineTo(22, -14); g.stroke(); g.restore(); }
    draw(t) { this.begin(); const P = (v) => this.proj(v, cam); const win = (a, b, f = 0.12) => seg(t, a, a + 0.15) * (1 - seg(t, b - f, b)); const s = this.s;
      if (t > 0.95 && t < 1.94) { const n = Math.round(clamp(seg(t, 0.8, 2.8)) * L1.N); const [x, y] = P(V(0, 2.4, 0)); this.plaque(`${n.toLocaleString('ru-RU')} КИРПИЧЕЙ`, x, y, x, y - 300 * s, win(0.95, 1.94)); }
      if (t > 2.1 && t < 2.92) { const [x, y] = P(V(0.4, 0.02, 2.5)); this.plaque('БЕЗ ФУНДАМЕНТА', x, y, x + 60 * s, y - 380 * s, win(2.1, 2.92)); this.ringWaves(x, y, t, win(2.15, 2.92)); }
      if (t > 4.36 && t < 4.82) { const [x, y] = P(V(0, 3.2, 0)); this.question(x, y, seg(t, 4.36, 4.82)); }
      if (t > 7.0 && t < 7.62) { const [x, y] = P(V(3, 0.3, 2.5)); this.plaque('ГРУНТ ПРОСЕЛ', x, y, x - 120 * s, y - 420 * s, win(7.0, 7.62)); this.arrowDashed([[x + 70 * s, y - 260 * s], [x + 70 * s, y - 40 * s]], t * 2, win(7.0, 7.62)); }
      if (t > 8.45 && t < T_FLASH1) { const [x, y] = P(V(-3 + 4.75, 2.45, 2.5)); this.plaque('ТРЕЩИНА', x, y, x - 200 * s, y - 280 * s, win(8.45, T_FLASH1)); }
      this.stamp('ПРОВАЛ', win(8.75, T_FLASH1 - 0.02, 0.06), '#e8302a', 0.24, 130, -0.12);
      this.timePlate('ПОПЫТКА №2', win(T_FLASH1 + 0.08, 10.9, 0.15));
      if (t > 10.5 && t < 11.18) { const [x, y] = P(V(3.0, -0.4, -1.0)); this.plaque('ТРАНШЕЯ', x, y, x - 120 * s, y + 320 * s, win(10.5, 11.18)); }
      if (t > 11.5 && t < T_CUT0) { const [x, y] = P(V(0.6, -0.3, 2.375)); this.plaque('БЕТОН', x, y, x - 140 * s, y - 360 * s, win(11.5, T_CUT0)); }
      if (t > 12.4 && t < 13.24) { const [x0, y0] = P(V(-3.3, 0.0, 0)), [x1, y1] = P(V(-3.3, -1.2, 0)); const k = win(12.4, 13.24); const g = this.g; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round';
        for (const [lw, c] of [[10 * s, '#111'], [5 * s, '#fff']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, lerp(y0, y1, easeOut(clamp(k * 2)))); g.stroke(); for (const yy of [y0, y1]) { g.beginPath(); g.moveTo(x0 - 18 * s, yy); g.lineTo(x0 + 18 * s, yy); g.stroke(); } } g.restore();
        this.plaque('1,2 М', x0, (y0 + y1) / 2, x0 - 170 * s, (y0 + y1) / 2, k); }
      if (t > 13.4 && t < T_CUT1) { const [x, y] = P(V(-2.675, -1.12, 0)); this.plaque('АРМАТУРА', x, y, x + 160 * s, y + 300 * s, win(13.4, T_CUT1)); this.ringWaves(x, y, t, win(13.45, T_CUT1)); }
      if (t > 15.25 && t < 15.88) this.stamp('7 БАЛЛОВ', win(15.25, 15.88, 0.08), '#e8302a', 0.2, 110, 0.08);
      if (t > 17.05 && t < T_FLASH2) { const k = win(17.05, T_FLASH2); for (const [a, b] of [[V(0, 2.8, 2.5), V(0, 2.8, 4.3)], [V(0, 2.8, -2.5), V(0, 2.8, -4.3)], [V(3, 2.8, 0), V(4.8, 2.8, 0)], [V(-3, 2.8, 0), V(-4.8, 2.8, 0)]]) { const [ax, ay] = P(a), [bx, by] = P(b); this.arrowDashed([[ax, ay], [bx, by]], t * 2, k); } }
      this.stamp('ПРОВАЛ', win(17.75, T_FLASH2 - 0.02, 0.06), '#e8302a', 0.24, 130, -0.12);
      this.timePlate('ПОПЫТКА №3', win(T_FLASH2 + 0.08, 19.9, 0.15));
      if (t > 19.12 && t < 19.64) for (const [x, z] of CORN) { const [px, py] = P(V(x, 1.5, z)); this.ringWaves(px, py, t, win(19.12, 19.64)); }
      if (t > 21.05 && t < 21.7) { const [x, y] = P(V(2.8, 1.8, 2.3)); this.plaque('КОЛОННЫ', x, y, x - 220 * s, y - 330 * s, win(21.05, 21.7)); }
      if (t > 23.0 && t < T_XRAY0) { const [x, y] = P(V(-0.5, TOP_BEAM, 2.375)); this.plaque('АРМОПОЯС', x, y, x + 60 * s, y - 330 * s, win(23.0, T_XRAY0)); }
      if (t > 24.88 && t < T_TEST) { const [x, y] = P(V(2.8, 2.9, 2.3)); this.plaque('ЖЁСТКИЙ КАРКАС', x, y, x - 120 * s, y - 330 * s, win(24.88, T_TEST)); }
      if (t > T_TEST + 0.4 && t < 26.2) { const [x, y] = P(V(0, 3.4, 0)); this.check(x, y - 120 * s, win(T_TEST + 0.4, 26.2)); }
      if (t > 28.7 && t < 29.74) { const [x, y] = P(V(0.5, TOP_BEAM + 0.2, 0.5)); this.plaque('ПЛОСКАЯ КРЫША', x, y, x - 60 * s, y - 300 * s, win(28.7, 29.74)); }
      this.timePlate('ЗИМА', win(29.9, 31.0, 0.15));
      if (t > 30.75 && t < 31.78) { const n = Math.round(lerp(1, 18, smooth(seg(t, 30.75, 31.6)))); const [x, y] = P(V(0, TOP_BEAM + 1.1, 0)); this.plaque(`${n} ТОНН СНЕГА`, x, y, x + 40 * s, y - 330 * s, win(30.75, 31.78)); }
      this.stamp('ПРОВАЛ', win(32.5, T_FLASH3 - 0.02, 0.06), '#e8302a', 0.24, 130, -0.12);
      this.timePlate('ПОПЫТКА №4', win(T_FLASH3 + 0.08, 34.3, 0.15));
      if (t > 34.5 && t < 35.38) { const k = win(34.5, 35.38); const ez = EAVE_Z, ey = TOP_BEAM - (EAVE_Z - HD) * Math.tan(PITCH); const [bx, by] = P(V(HW + 0.1, ey, ez)), [hx, hy] = P(V(HW + 0.1, ey, 0)), [rx, ry] = P(V(HW + 0.1, RIDGE_Y, 0));
        let a0 = Math.atan2(hy - by, hx - bx), a1 = Math.atan2(ry - by, rx - bx); if (a1 - a0 > Math.PI) a1 -= Math.PI * 2; if (a0 - a1 > Math.PI) a1 += Math.PI * 2; this.arc(bx, by, 150 * s, a0, a1, k, '50°'); }
      if (t > 35.8 && t < 36.94) { const [x, y] = P(V(0.2, RIDGE_Y - 1.2, 1.5)); this.plaque('ГЛАДКИЙ ПРОФЛИСТ', x, y, x - 80 * s, y + 360 * s, win(35.8, 36.94)); }
      if (t > 40.12 && t < 40.82) { const [x, y] = P(V(-2.25, 1.3, 2.56)); this.plaque('МИНВАТА 10 СМ', x, y, x + 60 * s, y - 330 * s, win(40.12, 40.82)); }
      if (t > 41.3 && t < T_PLASTER) { const [x, y] = P(V(1.1, 1.6, 2.4)); this.plaque('СТЕКЛОПАКЕТ', x, y, x - 40 * s, y - 360 * s, win(41.3, T_PLASTER)); }
      { const k = win(44.6, 46.9); this.stamp('КРЕПОСТЬ', k, '#1e9e4a', 0.2, 130, -0.08); }
      if (t > 46.4 && t < 47.66) { const [x, y] = P(V(0, 4.2, 0)); this.check(x, y - 60 * s, win(46.5, 47.66)); }
      if (t > 47.4 && t < DURATION) { const [x, y] = P(V(0, RIDGE_Y + 0.6, 0)); this.check(x, y - 60 * s, win(47.5, DURATION)); }
      this.subtitles(t); this.end(); }
  }
  const hud = new HouseHUD();
  await Promise.all([realReady(), charactersReady(), modelReady()]);

  // ---------- кадр ----------
  const cutPlane = new THREE.Plane(V(0, 0, -1), 0.006); const NOCUT = [];
  const fogClear = new THREE.Color(0xc4d0dc), fogStorm = new THREE.Color(0x5a6066), fogWinter = new THREE.Color(0xd8dde4), fogGold = new THREE.Color(0xe8c8a8), tmpC = new THREE.Color();
  const leafCol = new THREE.Color(0xffffff), leafFrost = new THREE.Color(0xc8ccd4);
  return {
    render(t) {
      const st = stormK(t), wk = winterK(t), ok = overK(t), gk = goldK(t), bk = boltK(t);
      const cut = t >= T_CUT0 && t < T_CUT1; renderer.clippingPlanes = cut ? [cutPlane] : NOCUT; for (const m of soil) if (m.userData.cutOnly) m.visible = cut; dots.visible = cut;
      // --- дом: матрицы деформаций
      const [jx, jz] = houseJit(t); Gh.makeTranslation(jx, 0, jz); site.position.set(jx, 0, jz);
      const phase = t < T_FLASH1 ? 1 : t < T_REB0 ? 0 : t < T_FLASH2 ? 2 : 3;
      if (phase === 1) { const sk = smoother(seg(t, T_SINK, T_SINK + 0.7)) + Math.sin(seg(t, T_SINK, T_SINK + 0.9) * Math.PI) * 0.06; rotAbout(Gtmp, AXZ, -0.055 * sk, -HW, 0, 0); Gh.multiply(Gtmp).multiply(_m.makeTranslation(0, -0.06 * sk, 0));
        const ck = easeOut(seg(t, T_CRACK + 0.1, T_CRACK + 0.9)); rotAbout(Gc, AXZ, -0.032 * ck, -HW + 5.6, 0, HD); }
      crackCore.visible = phase === 1 && t > T_CRACK; crackCore.matrix.copy(Gh).multiply(crackCore.userData.m0);
      for (let w = 0; w < 4; w++) { Gw[w].identity(); if (phase === 2 && t > 15.9) { const W0 = WALLS[w]; const a = 0.012 * smooth(seg(t, 15.9, 16.6)) + 0.1 * easeOut(seg(t, T_SPLIT, T_SPLIT + 0.9)) + Math.sin(t * 17 + w) * 0.006 * (1 - seg(t, 17.8, 18.3));
          const ax = UP.clone().cross(W0.n); const o = W0.o.clone().setY(PL); rotAbout(Gw[w], ax, a, o.x, o.y, o.z); Gw[w].premultiply(_m.makeTranslation(W0.n.x * 0.18 * a / 0.11, 0, W0.n.z * 0.18 * a / 0.11)); } }
      placeLayer(L1, t, phase === 1 ? { vis: true, base: 0, build: build1, crack: true } : phase === 2 ? { vis: true, base: PL, build: build1b, loose: true, looseG: (b) => { const tl = b.tl; const W0 = WALLS[b.w]; const a = 0.012 + 0.1 * easeOut(seg(tl, T_SPLIT, T_SPLIT + 0.9)); const ax = UP.clone().cross(W0.n); const o = W0.o.clone().setY(PL); const M = rotAbout(new THREE.Matrix4(), ax, a, o.x, o.y, o.z); return M.premultiply(new THREE.Matrix4().makeTranslation(W0.n.x * 0.18 * a / 0.11, 0, W0.n.z * 0.18 * a / 0.11)); } } : { vis: false });
      placeLayer(L2, t, { vis: phase === 3, base: PL });
      // --- фундамент
      const dig = seg(t, T_DIG0, T_DIG1); fillTiles.forEach((m, i) => { m.visible = t < T_FLASH1 || dig < (i + 0.5) / fillTiles.length; });
      piles.forEach((m, i) => { const k = t < T_FLASH1 ? 0 : smooth(seg(dig, i / 6 * 0.8, i / 6 * 0.8 + 0.3)) * (1 - smooth(seg(t, 12.6, 13.2))); m.visible = k > 0.01; m.scale.set(m.userData.s[0] * k + 0.01, 0.35 * k + 0.01, m.userData.s[1] * k + 0.01); });
      const fill = t < T_FLASH1 ? 0 : smooth(seg(t, T_POUR0, T_POUR1)); fnd.forEach((m) => { m.visible = fill > 0.002; m.scale.y = Math.max(0.002, fill); });
      fcage.visible = t >= 10.95 && t < T_FLASH2 + 99; fcage.position.y = t < 11.35 ? (1 - easeOut(seg(t, 10.95, 11.35))) * 1.6 : 0; fcage.visible = fcage.visible && t >= T_FLASH1;
      const pour = t > T_POUR0 && t < T_POUR1; concStream.visible = chute.visible = pour && !cut; if (pour) { const lvl = -1.2 + fill * 1.5; concStream.position.set(1.9, lvl, 2.375); concStream.scale.set(1 + Math.sin(t * 40) * 0.05, 0.45 - lvl, 1); chute.position.set(1.9, 0.45, 2.375); chute.scale.y = 8; }
      const colK = t < T_FLASH2 ? 0 : smoother(seg(t, T_COL0, T_COL1)); cols.forEach((m, i) => { m.visible = colK > 0.003; m.scale.y = Math.max(0.003, clamp(colK * 1.15 - i * 0.05)); });
      ccages.forEach((m, i) => { const k = t < T_FLASH2 ? 0 : easeOut(seg(t, 18.9 + i * 0.1, 19.25 + i * 0.1)); m.visible = k > 0; m.position.y = (1 - k) * 2.5; });
      rcages.forEach((m, i) => { const k = t < T_FLASH2 ? 0 : smooth(seg(t, T_RING0 + i * 0.2, T_RING0 + i * 0.2 + 0.25)); m.visible = k > 0.005; m.scale.x = Math.max(0.005, k); });
      beams.forEach((m, i) => { const k = t < T_FLASH2 ? 0 : smooth(seg(t, T_BEAM0 + i * 0.22, T_BEAM0 + i * 0.22 + 0.25)); m.visible = k > 0.005; m.scale.x = Math.max(0.005, k); });
      // рентген каркаса
      const xr = t < T_XRAY0 || t >= T_TEST ? 0 : smooth(seg(t, T_XRAY0, T_XRAY0 + 0.3));
      brickM.transparent = mortM.transparent = xr > 0.01; brickM.opacity = mortM.opacity = 1 - 0.85 * xr; brickM.depthWrite = mortM.depthWrite = xr < 0.01;
      frameM.emissiveIntensity = xr * (0.9 + 0.3 * Math.sin(t * 8)); L2.bIM.castShadow = xr < 0.01;
      // --- плита и снег на ней
      const slabOn = t >= T_SLAB0 && t < T_FLASH3; slab.visible = slabOn; if (slabOn) { const k = easeIn(seg(t, T_SLAB0, T_SLAB1)); slab.position.set(0, TOP_BEAM + (1 - k) * 4.5, 0);
        const sn = smooth(seg(t, T_SNOW0, T_SNOW1)) * 0.9 + 0.08 * smooth(seg(t, T_WINTER, T_SNOW0)); for (const s of rims) { s.visible = sn > 0.005; s.scale.y = Math.max(0.005, sn); }
        for (const h of halves) { h.userData.s.visible = sn > 0.005; h.userData.s.scale.y = Math.max(0.005, sn); const sd = h.userData.sd; const sag = 0.035 * smooth(seg(t, T_SAG, T_BREAK)); const fk = easeIn(seg(t, T_BREAK, T_BREAK + 0.5)); const bounce = t > T_BREAK + 0.5 ? Math.sin(seg(t, T_BREAK + 0.5, T_BREAK + 0.75) * Math.PI) * 0.04 : 0;
          h.rotation.z = sd * (sag + fk * 0.72 - bounce); h.position.y = -fk * 1.2; h.position.x = sd * (2.625 - fk * 0.05); } }
      // --- двускатная крыша
      const roofOn = t >= T_FLASH3; roof.visible = roofOn;
      if (roofOn) { trusses.forEach((tr, i) => { const k = easeOutBack(seg(t, T_TRUSS0 + i * 0.075, T_TRUSS0 + i * 0.075 + 0.3), 1.4); tr.visible = k > 0.001; tr.rotation.z = (1 - k) * (i % 2 ? 1 : -1) * Math.PI / 2; });
        sheets.forEach((s, j) => { const t0 = T_SHEET0 + s.i * 0.1 + (s.sd < 0 ? 0.05 : 0); const k = easeOut(seg(t, t0, t0 + 0.35)); s.m.visible = k > 0.001; s.m.position.z = (1 - k) * 4.5; s.m.position.y = 0.04 + (1 - k) * 0.4; });
        ridgeCap.visible = t > T_SHEET0 + 1.0; gables.forEach((g) => { const k = easeOutBack(seg(t, T_SHEET0 - 0.25, T_SHEET0 + 0.1), 1.6); g.visible = k > 0.01; g.scale.set(1, Math.max(0.01, k), 1); }); }
      // снег на скатах
      const n3 = V(0, 0, 0), d3 = V(0, 0, 0);
      for (const ev of roofSnow) { const grow = smooth(seg(t, ev.t0, ev.t0 + 0.55)); for (const p of ev.pcs) { const vis = roofOn && t > ev.t0 && grow > 0.01; if (!vis) { p.m.visible = false; continue; }
          const sd = p.sd; d3.set(0, -Math.sin(PITCH), sd * Math.cos(PITCH)); n3.set(0, Math.cos(PITCH), sd * Math.sin(PITCH)); const R0 = V(0, RIDGE_Y, 0);
          const tau = Math.max(0, t - p.ts); let s = 0.5 * SA * tau * tau; const zc = p.z + s; const tauE = Math.sqrt(2 * Math.max(0, SLOPE_L - p.z) / SA);
          p.m.visible = true; p.m.scale.y = 0.24 * grow + 0.001; _q.setFromEuler(_e.set(sd > 0 ? PITCH : -PITCH, 0, 0));
          if (tau < tauE) { p.m.position.copy(R0).addScaledVector(d3, zc).addScaledVector(n3, 0.07); p.m.position.x = p.x; p.m.quaternion.copy(_q); }
          else { const tf = tau - tauE; const ve = SA * tauE; const pe = R0.clone().addScaledVector(d3, SLOPE_L).addScaledVector(n3, 0.07); pe.x = p.x; p.m.position.copy(pe).addScaledVector(d3, ve * tf); p.m.position.y -= 4.9 * tf * tf;
            _q2.setFromEuler(_e.set(tf * 3 * sd, 0, (p.sp - 0.5) * tf * 2)); p.m.quaternion.copy(_q).premultiply(_q2); if (p.m.position.y < 0.3) p.m.visible = false; } } }
      roofSnowPiles.forEach((m) => { const k = 0.55 * smooth(seg(t, T_SLIDE + 0.5, T_SLIDE + 1.0)) + 0.3 * smooth(seg(t, T_SLIDE2 + 0.5, T_SLIDE2 + 1.0)); m.visible = k > 0.01; m.scale.set(1, Math.max(0.01, k), 0.7 * Math.max(0.01, k) + 0.3); });
      // --- утепление, штукатурка, окна
      wool.forEach((m, w) => { const lvl = PL + (TOP_BEAM - PL + 0.05) * smooth(seg(t, T_WOOL0 + w * 0.3, T_WOOL0 + w * 0.3 + 0.75)); m.visible = lvl > PL + 0.01; m.material.clippingPlanes[0].constant = lvl; });
      flyWool.forEach((f) => { const t0 = T_WOOL0 + f.w * 0.3 + (f.y - PL) / (TOP_BEAM - PL) * 0.7 - 0.05; const k = seg(t, t0 - 0.3, t0); f.m.visible = k > 0 && k < 1; if (!f.m.visible) return; const W0 = WALLS[f.w];
        f.m.position.copy(wallPoint(f.w, f.u, f.y, 0.05 + (1 - easeOut(k)) * 2.2)); f.m.position.y += (1 - easeOut(k)) * 0.6; f.m.quaternion.copy(qWall[f.w]); _q2.setFromAxisAngle(W0.dir, (1 - k) * 0.8); f.m.quaternion.premultiply(_q2); });
      plaster.forEach((m) => { const lvl = TOP_BEAM + 0.05 - (TOP_BEAM - PL + 0.1) * smooth(seg(t, T_PLASTER - 0.05, T_PLASTER + 0.6)); m.visible = t > T_PLASTER - 0.05; m.material.clippingPlanes[0].constant = -lvl; });
      windows.forEach((g) => { const { c, w, isDoor, k: idx } = g.userData; const t0 = T_WIN0 + (isDoor ? 0.95 : idx * 0.17); const k = easeOutBack(seg(t, t0, t0 + 0.35), 1.3); g.visible = k > 0.001; if (!g.visible) return;
        const W0 = WALLS[w]; g.position.copy(c).addScaledVector(W0.n, (1 - k) * 3).addScaledVector(UP, (1 - k) * 0.8); g.quaternion.copy(qWall[w]); _q2.setFromAxisAngle(UP, (1 - k) * 1.2); g.quaternion.premultiply(_q2); });
      // --- погода и свет
      grassM.roughness = lerp(1, 0.35, st); grassM.color.setHex(0xa8d488).multiplyScalar(lerp(1, 0.7, st)); tufts.visible = wk < 0.95;
      puddles.forEach((m) => { const k = smooth(seg(t, 6.3, 7.4)) * (t < T_FLASH1 ? 1 : 0); m.visible = k > 0.01; m.scale.set(m.userData.s[0] * k, m.userData.s[1] * k, 1); });
      gsnow.visible = wk > 0.001; gsnowM.alphaTest = lerp(0.98, 0.02, wk); for (const lm of leafMats) lm.visible = wk < 0.5; beltM.color.setHex(0x3f6a32).lerp(tmpC.setHex(0xd0d4da), wk * 0.7);
      SU.time.value = t; SU.amt.value = Math.max(st, ok * 0.92); SU.col.value.setHex(st > ok ? 0x34383c : 0x9aa0a8); SU.flash.value = bk;
      sun.position.set(lerp(-8, -14, gk), lerp(14, 6, gk), lerp(12, 10, gk)); sun.target.position.set(0, 0, 0);
      sun.intensity = lerp(2.6, 0.25, Math.max(st, ok * 0.85)) + bk * 1.5 + gk * 0.6; sun.color.setHex(0xfff1dc).lerp(tmpC.setHex(0xffb878), gk).lerp(tmpC.setHex(0xb8c4cc), st);
      scene.backgroundIntensity = lerp(1.0, 0.25, st) * lerp(1, 0.85, ok) * lerp(1, 0.85, gk) + bk * 0.5; scene.environmentIntensity = lerp(1.0, 0.4, st) * lerp(1, 0.8, ok) + bk * 0.8 + (cut ? 0.2 : 0);
      scene.fog.color.copy(fogClear).lerp(fogStorm, st).lerp(fogWinter, Math.max(ok, wk * 0.5)).lerp(fogGold, gk * 0.3); scene.fog.near = lerp(70, 30, Math.max(st, ok)); scene.fog.far = lerp(520, 260, Math.max(st, ok));
      // частицы
      const fx = setCam(t); const tc = V(fx.tg[0], 0, fx.tg[2]);
      placePuffs(t); placeClods(t); placeRain(t, tc); placeSnow(t, tc); placeHero(t);
      for (const tr of trees) { const c = tr.userData.crown; c.rotation.z = Math.sin(t * 1.3 + tr.position.x) * (0.015 + 0.04 * st) + (shakeK(t) > 0.3 ? Math.sin(t * 19 + tr.position.z) * 0.03 : 0); }
      // переходы
      const cf = (T) => (t < T ? smooth(seg(t, T - 0.15, T - 0.03)) : 1 - smooth(seg(t, T + 0.05, T + 0.2)));
      whip.uniforms.cloud.value = Math.max(cf(T_FLASH1), cf(T_FLASH2), cf(T_FLASH3) * 0.9); whip.uniforms.time.value = t; whip.uniforms.vel.value.set(...fx.vel); whip.uniforms.white.value = fx.white;
      grade.uniforms.time.value = t; grade.uniforms.flash.value = bk * 0.35 + (t < 0.1 ? 0.25 * (1 - t / 0.1) : 0) + (t > T_BREAK + 0.45 && t < T_BREAK + 0.6 ? 0.15 : 0);
      grade.uniforms.sat.value = lerp(1.04, 0.85, st) * lerp(1, 0.92, ok) * lerp(1, 1.06, gk); grade.uniforms.contrast.value = lerp(1.04, 1.1, st);
      grade.uniforms.tint.value.set(lerp(1, 0.95, st) * lerp(1, 1.04, gk), 1, lerp(1, 1.02, st) * lerp(1, 0.94, gk) * lerp(1, 1.03, ok));
      grade.uniforms.vignette.value = lerp(0.22, 0.4, st); grade.uniforms.fade.value = t > DURATION - 0.3 ? seg(t, DURATION - 0.3, DURATION) : 0;
      if (bokeh) { bokeh.uniforms.focus.value = focusD; bokeh.uniforms.aperture.value = focusD < 2.5 ? 0.0006 : focusD > 12 ? 0.0001 : 0.0003; }
      composer.render(); hud.draw(t);
    },
  };
}
