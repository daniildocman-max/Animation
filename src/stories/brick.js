// «Жёсткий каркас дома» (тест стиля 3): окружение и модели — стиль 3, камера и переходы — как в стиле 1 (keyCamera + 'whip').
// Хук: трещина ползёт по кирпичной стене под дождём → перелёт → дом строится на голой земле → дождь, грунт проседает (разрез)
// → трещины → траншея, арматура, бетон (разрез) → дом заново → землетрясение, стены разъезжаются → колонны по углам → армопояс
// → «рентген» каркаса и контрольное землетрясение: дом стоит.
// Рендер: node render.js video --story stories/brick --from 0 --to 28.2 --w 1080 --h 1920 --audio frames/brick_mix.wav --out renders/brick.mp4
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { clamp, lerp, seg, smooth, smoother, easeOut, easeOutBack, rng, canvasTex } from '../lib.js';
import { HUDBase } from '../hud2d.js';
import { realEnv, pbr, realReady, makeRealTree, realHouse, RealGrade, WhipShader, keyCamera } from '../real.js';
import { castMember } from '../cast.js';
import { makeHouse } from './tornado_models.js';

export const DURATION = 28.2;
const QS = new URLSearchParams(location.search);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const io = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

// ---------------- субтитры ----------------
const WORDS = [[0.0, 'Если'], [0.4, 'сложить'], [0.8, 'коробку'], [1.22, 'из'], [1.34, 'кирпича'], [1.94, 'прямо'], [2.18, 'на'], [2.38, 'земле,'], [2.96, 'у'], [2.96, 'тебя'], [3.26, 'вроде'], [3.62, 'бы'], [3.9, 'появится'], [4.34, 'дом,'], [4.84, 'но'], [5.06, 'после'], [5.44, 'первого'], [5.94, 'же'], [6.12, 'дождя'], [6.52, 'грунт'], [6.84, 'просядет'], [7.42, 'и'], [7.66, 'стены'], [7.92, 'пойдут'], [8.32, 'трещинами.'], [9.34, 'Тогда'], [9.54, 'ты'], [9.8, 'выкапываешь'], [10.36, 'траншею'], [10.98, 'и'], [11.18, 'заливаешь'], [11.62, 'глубокий'], [12.22, 'бетонный'], [12.72, 'фундамент'], [13.22, 'с'], [13.36, 'арматурой,'], [14.12, 'но'], [14.3, 'при'], [14.58, 'первом'], [14.94, 'же'], [15.12, 'землетрясении'], [15.88, 'кирпичные'], [16.52, 'стены'], [16.86, 'разъезжаются'], [17.58, 'в'], [17.9, 'стороны.'], [18.44, 'Поэтому'], [18.9, 'по'], [19.12, 'углам'], [19.42, 'ты'], [19.62, 'заливаешь'], [20.06, 'железобетонные'], [20.94, 'колонны'], [21.48, 'и'], [21.68, 'связываешь'], [22.2, 'их'], [22.36, 'сверху'], [22.84, 'армопоясом.'], [23.84, 'Теперь'], [24.18, 'у'], [24.34, 'дома'], [24.52, 'есть'], [24.88, 'жесткий'], [25.46, 'каркас.']];
const KEYW = new Set(['кирпича', 'дождя', 'грунт', 'трещинами', 'траншею', 'бетонный', 'фундамент', 'арматурой', 'землетрясении', 'разъезжаются', 'колонны', 'армопоясом', 'жесткий', 'каркас']);
const KEY = new Set(WORDS.map(([, w]) => w).filter((w) => KEYW.has(w.toLowerCase().replace(/[.,!?]/g, ''))));

// ---------------- сюжетное время: хук показывает трещину из середины истории ----------------
const T_HOOK = 1.45;
const S = (t) => (t < T_HOOK ? 7.95 + t * 0.6 : t);

// ---------------- геометрия площадки ----------------
const HW = 2.0, HD = 1.6, WT = 0.3, WH = 2.6;   // оси стен x=±2, z=±1.6; толщина, высота
const TR = 0.25;                                 // полуширина траншеи
const DEPTH = 1.1;                               // глубина фундамента
const ROW = 0.075;                               // высота ряда кирпича
const ZCUT = HD + TR;                            // плоскость разреза (передний край траншеи)

// бокс с UV в метрах (мировые координаты) — текстура не тянется и стыкуется между деталями
function mbox(x0, x1, y0, y1, z0, z1, mat) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0, c = V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const g = new THREE.BoxGeometry(w, h, d); const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + c.x, y = p.getY(i) + c.y, z = p.getZ(i) + c.z;
    if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, x, -z); else if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, z * Math.sign(n.getX(i)), y); else uv.setXY(i, x * Math.sign(n.getZ(i)), y); }
  const m = new THREE.Mesh(g, mat); m.position.copy(c); m.castShadow = m.receiveShadow = true; return m;
}

export async function init(renderer, W, H) {
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene();
  await realEnv(renderer, scene, { bg: 'sky_partly_cloudy_2k.hdr', bgIntensity: 1.0, exposure: 1.05, intensity: 1.3 });
  const FOG0 = new THREE.Color(0xc8d6e2), FOG1 = new THREE.Color(0x8a949c);
  scene.fog = new THREE.Fog(FOG0.clone(), 80, 430);
  const cam = new THREE.PerspectiveCamera(46, W / H, 0.05, 900);
  const world = new THREE.Group(); scene.add(world);   // всё, что трясётся при землетрясении (камера — нет)

  // ---------- мягкий свет ----------
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.1); sun.position.set(-7, 11, 9); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 }); scene.add(sun); scene.add(sun.target);
  const fill = new THREE.HemisphereLight(0xdfeeff, 0x6a5a3a, 0.35); scene.add(fill);

  // ---------- материалы ----------
  const grassTop = pbr('leafy_grass', [0.5, 0.5], { normalScale: 1.4, color: 0xa0dc78 });
  const soil = pbr('brown_mud_02', [0.45, 0.45], { normalScale: 1.6, color: 0xc89a70 });
  const soilTop = pbr('brown_mud_02', [0.5, 0.5], { normalScale: 1.6, color: 0xb08860 });
  const brick = pbr('red_brick_03', [1 / 1.33, 1 / 1.05], { normalScale: 1.3, color: 0xffeee6 });
  const clip = new THREE.Plane(V(0, -1, 0), 10); brick.clippingPlanes = [clip]; brick.clipShadows = true;
  const brickFly = pbr('red_brick_03', [1 / 1.33, 1 / 1.05], { color: 0xffeee6 });
  const concrete = pbr('concrete_floor_worn_001', [0.6, 0.6], { color: 0xf2eee6 });
  const rebarM = new THREE.MeshStandardMaterial({ color: 0x8a5236, metalness: 0.55, roughness: 0.5 });
  const soilMats = [soil, soil, grassTop, soil, soil, soil];
  const soilIn = pbr('brown_mud_02', [0.45, 0.45], { normalScale: 1.6, color: 0x7a5638 });   // стенки траншеи — темнее среза
  const mats = (...inF) => { const a = [...soilMats]; for (const i of inF) a[i] = soilIn; return a; };

  // ---------- земля до горизонта (с вырезом под площадку) ----------
  const SX = 4.5, SZ0 = -4, SZ1 = 12;
  { const sh = new THREE.Shape(); sh.moveTo(-600, -600); sh.lineTo(600, -600); sh.lineTo(600, 600); sh.lineTo(-600, 600); sh.closePath();
    const hole = new THREE.Path(); hole.moveTo(-SX, -SZ1); hole.lineTo(SX, -SZ1); hole.lineTo(SX, -SZ0); hole.lineTo(-SX, -SZ0); hole.closePath(); sh.holes.push(hole);
    const g = new THREE.ShapeGeometry(sh); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getY(i));
    const gm = pbr('leafy_grass', [0.5, 0.5], { normalScale: 1.4, color: 0xa0dc78 }); const m = new THREE.Mesh(g, gm); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; world.add(m); }
  // площадка: блоки грунта (верх — трава), траншея — отдельные полосы, которые «выкапываются»
  const site = new THREE.Group(); world.add(site);
  const BOT = -2.6;
  site.add(mbox(-SX, SX, BOT, 0, SZ0, -HD - TR, mats(4)));                // зад
  site.add(mbox(-SX, -HW - TR, BOT, 0, -HD - TR, ZCUT, mats(0)));         // лево
  site.add(mbox(HW + TR, SX, BOT, 0, -HD - TR, ZCUT, mats(1)));           // право
  const inner = new THREE.Group(); site.add(inner);                        // то, что проседает под домом
  const core = mbox(-HW + TR, HW - TR, BOT, 0, -HD + TR, HD - TR, mats(0, 1, 4, 5)); inner.add(core);
  const strips = [mbox(-HW - TR, HW + TR, BOT, 0, HD - TR, HD + TR, [...soilMats]), mbox(-HW - TR, HW + TR, BOT, 0, -HD - TR, -HD + TR, [...soilMats]),
    mbox(-HW - TR, -HW + TR, BOT, 0, -HD + TR, HD - TR, [...soilMats]), mbox(HW - TR, HW + TR, BOT, 0, -HD + TR, HD - TR, [...soilMats])];
  for (const s of strips) inner.add(s);
  const setStripTop = (m, top) => { const h0 = -BOT; const h = Math.max(0.01, top - BOT); m.scale.y = h / h0; m.position.y = BOT + h / 2; m.material[2] = top < -0.02 ? soilTop : grassTop; };
  // передний «срез»: блок грунта перед домом; в кадрах-разрезах его нет — видно, что под землёй
  const front = new THREE.Group(); world.add(front);
  front.add(mbox(-SX, SX, BOT, 0, ZCUT, SZ1, soilMats));
  // стенки и дно выемки разреза (видны, только когда front скрыт)
  world.add(mbox(-SX - 2, -SX, BOT, -0.003, ZCUT, SZ1, soil)); world.add(mbox(SX, SX + 2, BOT, -0.003, ZCUT, SZ1, soil));
  { const f = mbox(-SX - 2, SX + 2, BOT - 0.3, BOT, ZCUT, SZ1, soil); world.add(f); }
  // кучи грунта у траншеи (растут при копке)
  const mounds = [[-3.4, -2.9, 1.2], [3.45, -2.6, 1.0], [-3.5, 0.9, 0.9]].map(([x, z, s]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), soilTop); m.position.set(x, 0, z); m.userData.s = s; m.castShadow = m.receiveShadow = true; world.add(m); return m; });

  // ---------- трава, деревья, соседние дома, холмы ----------
  const tuftT = canvasTex(256, 256, (g, w, h) => { const r = rng(5); for (let i = 0; i < 70; i++) { const x = w / 2 + (r() - 0.5) * w * 0.8; const hh = h * (0.35 + r() * 0.6); g.strokeStyle = `hsl(${85 + r() * 30},${50 + r() * 20}%,${24 + r() * 20}%)`; g.lineWidth = 3 + r() * 3; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (r() - 0.5) * 40, h - hh * 0.6, x + (r() - 0.5) * 70, h - hh); g.stroke(); } });
  const tuftM = new THREE.MeshStandardMaterial({ map: tuftT, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
  const tufts = (N, seed, parent, pick) => { const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 0.3).translate(0, 0.21, 0), tuftM, N); const r = rng(seed); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (let i = 0; i < N; i++) { const [x, z] = pick(r); q.setFromAxisAngle(V(0, 1, 0), r() * Math.PI); const k = 0.55 + r() * 0.7; s.set(k, k, k); m.compose(V(x, 0, z), q, s); im.setMatrixAt(i, m); } im.receiveShadow = true; parent.add(im); };
  tufts(12000, 11, world, (r) => { let x, z; do { const a = r() * Math.PI * 2, d = 4 + Math.pow(r(), 0.7) * 34; x = Math.cos(a) * d; z = 2 + Math.sin(a) * d; } while (Math.abs(x) < SX + 0.2 && z > SZ0 - 0.2 && z < SZ1 + 0.2); return [x, z]; });
  tufts(900, 12, front, (r) => [(r() - 0.5) * 2 * (SX - 0.2), ZCUT + 0.5 + r() * (SZ1 - ZCUT - 0.7)]);
  { const r = rng(4); const spots = [[-7, -6, 6.5], [7.5, -7, 5.8], [-8.5, 5, 6.2], [9, 4, 5.4], [-12, 16, 6], [12, 20, 6.4], [-5.5, -12, 7], [4, -13, 6]];
    for (let i = 0; i < 46; i++) { const a = r() * Math.PI * 2, d = 20 + r() * 120; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) < 10 && z > 0 && z < 40) continue; spots.push([x, z, 5 + r() * 3.5]); }
    spots.forEach(([x, z, h], i) => { const t = makeRealTree(h, i + 2); t.position.set(x, 0, z); t.rotation.y = i * 1.3; world.add(t); }); }
  [[-14, -14, 0.4, '#f2e2c2', 1], [15, -16, -0.5, '#dce8ee', 2], [-24, -30, 0.2, '#f4dcc8', 3], [26, -34, -0.3, '#e6dcc8', 4], [-36, 6, 1.3, '#ece4d2', 5], [38, 12, -1.4, '#dcd2c0', 6]]
    .forEach(([x, z, ry, wc, sd]) => { const h = realHouse(makeHouse(7 + (sd % 2) * 1.5, 6, 3.3, wc, '#9a3a26', sd, 1), wc); h.position.set(x, 0, z); h.rotation.y = ry; world.add(h); });
  { const hm = pbr('leafy_grass', [60, 30], { color: 0x80b060 }); const r = rng(9); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + r() * 0.3, d = 230 + r() * 120; const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), hm); hl.scale.set(90 + r() * 80, 10 + r() * 16, 60 + r() * 50); hl.position.set(Math.cos(a) * d, -2, Math.sin(a) * d); hl.rotation.y = r() * 3; scene.add(hl); } }
  { const r = rng(14); const N = 900; const cm = new THREE.MeshStandardMaterial({ color: 0x3f6a32, roughness: 1 }); const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), cm, N); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (let i = 0; i < N; i++) { const a = r() * Math.PI * 2, d = 95 + r() * 150; const h = 4 + r() * 5; s.set(h * (0.5 + r() * 0.3), h * 0.75, h * (0.5 + r() * 0.3)); m.compose(V(Math.cos(a) * d, h * 0.7, Math.sin(a) * d), q, s); im.setMatrixAt(i, m); im.setColorAt(i, new THREE.Color().setHSL(0.26 + r() * 0.06, 0.5, 0.2 + r() * 0.1)); } scene.add(im); }
  // поддон с кирпичом у строителя
  { const pal = pbr('weathered_brown_planks', [1, 1], { color: 0xd8c0a0 }); world.add(mbox(3.0, 4.0, 0, 0.14, -2.1, -1.3, pal)); world.add(mbox(3.08, 3.92, 0.14, 0.74, -2.02, -1.38, brickFly)); }

  // ---------- дом ----------
  const house = new THREE.Group(); world.add(house);
  const panel = () => { const g = new THREE.Group(); house.add(g); return g; };
  const X0 = HW - WT / 2, Z0 = HD - WT / 2;     // внутренняя грань угловых блоков
  const fP = panel(), bP = panel(), lP = panel(), rP = panel();
  const DX = 0.45, DH = 2.0;                    // дверь
  fP.add(mbox(-X0, -DX, 0, WH, HD - WT / 2, HD + WT / 2, brick)); fP.add(mbox(DX, X0, 0, WH, HD - WT / 2, HD + WT / 2, brick)); fP.add(mbox(-DX, DX, DH, WH, HD - WT / 2, HD + WT / 2, brick));
  bP.add(mbox(-X0, X0, 0, WH, -HD - WT / 2, -HD + WT / 2, brick));
  lP.add(mbox(-HW - WT / 2, -HW + WT / 2, 0, WH, -Z0, Z0, brick));
  const WZ = 0.5, WY0 = 0.9, WY1 = 1.8;         // окно в правой стене
  rP.add(mbox(HW - WT / 2, HW + WT / 2, 0, WY0, -WZ, WZ, brick)); rP.add(mbox(HW - WT / 2, HW + WT / 2, WY1, WH, -WZ, WZ, brick));
  rP.add(mbox(HW - WT / 2, HW + WT / 2, 0, WH, -Z0, -WZ, brick)); rP.add(mbox(HW - WT / 2, HW + WT / 2, 0, WH, WZ, Z0, brick));
  const CORN = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
  const corners = CORN.map(([sx, sz]) => { const g = panel(); g.position.set(sx * HW, 0, sz * HD); const m = mbox(sx * HW - WT / 2, sx * HW + WT / 2, 0, WH, sz * HD - WT / 2, sz * HD + WT / 2, brick); m.position.sub(g.position); g.add(m); return g; });
  // трещины: alphaMap, где яркость = момент появления (ранние участки ярче) → alphaTest открывает трещину по ходу
  const crackTex = (w, h, draw) => canvasTex(w, h, (g, W2, H2) => { g.fillStyle = '#000'; g.fillRect(0, 0, W2, H2); draw(g, W2, H2); }, [1, 1], false);
  const crackPath = (g, toPx, x, y, dir, n, seed, w0, t0, t1) => { const r = rng(seed); let px = x, py = y; const pts = [[px, py]];
    for (let i = 0; i < n; i++) { if (r() < 0.55) py += ROW * (0.9 + r() * 0.3); else px += dir * (0.06 + r() * 0.1); pts.push([px + (r() - 0.5) * 0.015, py]); }
    for (let i = 1; i < pts.length; i++) { const u = i / pts.length; const v = Math.round(255 * (1 - lerp(t0, t1, u))); g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = w0 * (1 - u * 0.6); g.lineCap = 'round';
      g.beginPath(); g.moveTo(...toPx(pts[i - 1])); g.lineTo(...toPx(pts[i])); g.stroke(); } return pts; };
  const crackMat = (tex) => new THREE.MeshStandardMaterial({ color: 0x1a0f0a, alphaMap: tex, alphaTest: 1.01, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false, transparent: false, clippingPlanes: [clip] });
  const crFront = crackMat(crackTex(1024, 720, (g, W2, H2) => { const toPx = ([x, y]) => [(x + X0) / (2 * X0) * W2, (1 - y / WH) * H2];
    crackPath(g, toPx, DX, DH, 1, 14, 3, 9, 0.0, 0.55); crackPath(g, toPx, -DX, DH, -1, 12, 4, 8, 0.15, 0.7); crackPath(g, toPx, 1.35, 0.02, -1, 16, 5, 10, 0.05, 0.8);
    crackPath(g, toPx, -1.5, 0.02, 1, 10, 6, 7, 0.35, 0.95); crackPath(g, toPx, 0.9, 1.1, 1, 6, 7, 5, 0.5, 1.0); }));
  const crSide = crackMat(crackTex(720, 720, (g, W2, H2) => { const toPx = ([z, y]) => [(Z0 - z) / (2 * Z0) * W2, (1 - y / WH) * H2];
    crackPath(g, toPx, -WZ, WY1, -1, 9, 8, 9, 0.1, 0.6); crackPath(g, toPx, WZ, WY0, 1, 9, 9, 9, 0.2, 0.75); crackPath(g, toPx, -WZ, WY0, -1, 7, 10, 7, 0.4, 1.0); }));
  // Трещина на канвасе идёт сверху вниз в пикселях, а y растёт вверх: ступеньки рисуем от проёмов вверх/вниз как есть
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * X0, WH), crFront); m.position.set(0, WH / 2, HD + WT / 2 + 0.004); fP.add(m);
    const m2 = new THREE.Mesh(new THREE.PlaneGeometry(2 * Z0, WH), crSide); m2.rotation.y = Math.PI / 2; m2.position.set(HW + WT / 2 + 0.004, WH / 2, 0); rP.add(m2); }
  // летящие кирпичи при кладке
  const NFB = 44; const flyIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 0.068, 0.12), brickFly, NFB); flyIM.castShadow = true; house.add(flyIM);
  const flyR = rng(41); const flySpec = Array.from({ length: NFB }, (_, i) => { const side = i % 4; const u = flyR() * 2 - 1;
    const p = side === 0 ? V(u * X0 * 0.9, 0, HD) : side === 1 ? V(u * X0 * 0.9, 0, -HD) : side === 2 ? V(HW, 0, u * Z0 * 0.9) : V(-HW, 0, u * Z0 * 0.9);
    const out = side === 0 ? V(0.3, 0, 1) : side === 1 ? V(-0.3, 0, -1) : side === 2 ? V(1, 0, 0.3) : V(-1, 0, -0.3);
    return { p, out: out.normalize(), rotY: side < 2 ? 0 : Math.PI / 2, spin: V(flyR() * 6 - 3, flyR() * 6 - 3, flyR() * 6 - 3), d: flyR() }; });

  // ---------- фундамент, колонны, армопояс ----------
  const frameMat = concrete.clone(); frameMat.emissive = new THREE.Color(0xff8c2a); frameMat.emissiveIntensity = 0;
  const fnd = [mbox(-HW - TR, HW + TR, 0, 1, HD - TR, HD + TR, frameMat), mbox(-HW - TR, HW + TR, 0, 1, -HD - TR, -HD + TR, frameMat),
    mbox(-HW - TR, -HW + TR, 0, 1, -HD + TR, HD - TR, frameMat), mbox(HW - TR, HW + TR, 0, 1, -HD + TR, HD - TR, frameMat)];
  for (const m of fnd) { m.geometry.translate(0, -0.5, 0); m.position.y = 0; world.add(m); }
  // арматура: оси-бары из тонких боксов
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const cage = (bars) => { const im = new THREE.InstancedMesh(unitBox, rebarM, bars.length); const m = new THREE.Matrix4(); bars.forEach(([a, b], i) => { const c = a.clone().add(b).multiplyScalar(0.5), d = b.clone().sub(a);
    m.compose(c, new THREE.Quaternion(), V(Math.max(0.022, Math.abs(d.x)), Math.max(0.022, Math.abs(d.y)), Math.max(0.022, Math.abs(d.z)))); im.setMatrixAt(i, m); }); im.castShadow = true; return im; };
  // клетка вдоль отрезка (по оси x или z) в сечении s×(y0..y1)
  const lineCage = (ax, a0, a1, c, y0, y1, w, step) => { const bars = []; const P = (u, off, y) => (ax === 'x' ? V(u, y, c + off) : V(c + off, y, u));
    for (const off of [-w, w]) for (const y of [y0, y1]) bars.push([P(a0, off, y), P(a1, off, y)]);
    for (let u = a0 + 0.05; u < a1; u += step) { bars.push([P(u, -w, y0), P(u, w, y0)]); bars.push([P(u, -w, y1), P(u, w, y1)]); bars.push([P(u, -w, y0), P(u, -w, y1)]); bars.push([P(u, w, y0), P(u, w, y1)]); } return bars; };
  const fCage = cage([...lineCage('x', -HW - 0.18, HW + 0.18, HD, -DEPTH + 0.1, -0.15, 0.15, 0.3), ...lineCage('x', -HW - 0.18, HW + 0.18, -HD, -DEPTH + 0.1, -0.15, 0.15, 0.3),
    ...lineCage('z', -HD + 0.15, HD - 0.15, -HW, -DEPTH + 0.1, -0.15, 0.15, 0.3), ...lineCage('z', -HD + 0.15, HD - 0.15, HW, -DEPTH + 0.1, -0.15, 0.15, 0.3)]);
  const fCageG = new THREE.Group(); fCageG.add(fCage); world.add(fCageG);
  const colCages = CORN.map(([sx, sz]) => { const bars = []; const cx = sx * HW, cz = sz * HD, w = 0.1; for (const ox of [-w, w]) for (const oz of [-w, w]) bars.push([V(cx + ox, -0.3, cz + oz), V(cx + ox, WH + 0.25, cz + oz)]);
    for (let y = 0.05; y < WH + 0.2; y += 0.2) { bars.push([V(cx - w, y, cz - w), V(cx + w, y, cz - w)]); bars.push([V(cx - w, y, cz + w), V(cx + w, y, cz + w)]); bars.push([V(cx - w, y, cz - w), V(cx - w, y, cz + w)]); bars.push([V(cx + w, y, cz - w), V(cx + w, y, cz + w)]); }
    const g = new THREE.Group(); g.add(cage(bars)); world.add(g); return g; });
  const cols = CORN.map(([sx, sz]) => { const m = mbox(sx * HW - WT / 2, sx * HW + WT / 2, 0, 1, sz * HD - WT / 2, sz * HD + WT / 2, frameMat); m.geometry.translate(0, 0.5, 0); m.position.y = 0; world.add(m); return m; });
  const BY0 = WH, BY1 = WH + 0.3;
  const beamCage = new THREE.Group(); world.add(beamCage);
  beamCage.add(cage([...lineCage('x', -HW - 0.12, HW + 0.12, HD, BY0 + 0.06, BY1 - 0.06, 0.1, 0.25), ...lineCage('x', -HW - 0.12, HW + 0.12, -HD, BY0 + 0.06, BY1 - 0.06, 0.1, 0.25),
    ...lineCage('z', -HD - 0.12, HD + 0.12, -HW, BY0 + 0.06, BY1 - 0.06, 0.1, 0.25), ...lineCage('z', -HD - 0.12, HD + 0.12, HW, BY0 + 0.06, BY1 - 0.06, 0.1, 0.25)]));
  // армопояс заливается по периметру: перед (слева→направо), правая, зад (справа→налево), левая
  const beamSegs = [['x', -HW - WT / 2, HW + WT / 2, HD], ['z', HD + WT / 2, -HD - WT / 2, HW], ['x', HW + WT / 2, -HW - WT / 2, -HD], ['z', -HD - WT / 2, HD + WT / 2, -HW]].map(([ax, a0, a1, c]) => {
    const L = Math.abs(a1 - a0), dir = Math.sign(a1 - a0); const g = new THREE.BoxGeometry(ax === 'x' ? 1 : WT, BY1 - BY0, ax === 'x' ? WT : 1); g.translate(ax === 'x' ? 0.5 * dir : 0, 0, ax === 'z' ? 0.5 * dir : 0);
    const m = new THREE.Mesh(g, frameMat); m.castShadow = m.receiveShadow = true; m.position.set(ax === 'x' ? a0 : c, (BY0 + BY1) / 2, ax === 'x' ? c : a0); m.userData = { ax, L }; world.add(m); return m; });

  // ---------- строитель ----------
  const builder = await castMember('builder'); world.add(builder);
  builder.position.set(3.2, 0, 1.25); builder.rotation.y = -Math.PI / 2 + 0.55;
  // [начало, клип, loop, скорость]
  const BCLIPS = [[-1, 'Idle', true], [4.9, 'LookingAround', true], [7.0, 'Scared', true], [9.55, 'Pointing', false], [13.2, 'Idle', true], [15.15, 'Terrified', true], [18.4, 'Talking1', true], [24.0, 'Idle', true], [25.6, 'Cheering', false]];
  const placeBuilder = (s, t) => { let i = 0; while (i + 1 < BCLIPS.length && s >= BCLIPS[i + 1][0]) i++; const [a, n, lp] = BCLIPS[i]; const k = i > 0 ? smooth(seg(s, a, a + 0.35)) : 1;
    if (k < 1) { const [a0, n0, lp0] = BCLIPS[i - 1]; builder.anim(n0, s - a0, { loop: lp0, mix: n, k, mixT: s - a }); } else builder.anim(n, s - a, { loop: lp });
    builder.rotation.y = -Math.PI / 2 + 0.55 + (s > 18.4 && s < 24 ? 0.5 * smooth(seg(s, 18.4, 18.9)) * (1 - smooth(seg(s, 23.5, 24))) : 0); };

  // ---------- дождь ----------
  const NR = 2600; const rainPos = new Float32Array(NR * 6); const rainG = new THREE.BufferGeometry(); rainG.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainM = new THREE.LineBasicMaterial({ color: 0xdfe8f0, transparent: true, opacity: 0, depthWrite: false, fog: false }); const rain = new THREE.LineSegments(rainG, rainM); rain.frustumCulled = false; scene.add(rain);
  const rr = rng(77); const rainSeed = Array.from({ length: NR }, () => [rr() * 2 - 1, rr() * 2 - 1, rr()]);
  const placeRain = (t, k, center) => { rain.visible = k > 0.01; if (!rain.visible) return; rainM.opacity = 0.6 * k; const HB = 7, R = 7;
    for (let i = 0; i < NR; i++) { const [a, b, o] = rainSeed[i]; const x = center.x + a * R, z = center.z + b * R; const y = center.y - 3 + (HB - ((t * 11 + o * HB) % HB));
      rainPos.set([x, y, z, x - 0.04, y - 0.38, z - 0.02], i * 6); } rainG.attributes.position.needsUpdate = true; };

  // ---------- пыль ----------
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 10; i++) { const x = w / 2 + (r() - 0.5) * 90, y = h / 2 + (r() - 0.5) * 90, rr2 = 45 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr2); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; { const r = rng(33); for (let i = 0; i < 28; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xb8a48a, transparent: true, depthWrite: false, opacity: 0 })); world.add(s);
    const [sx, sz] = CORN[i % 4]; const a = r() * Math.PI * 2; puffs.push({ s, o: V(sx * HW, 0.2 + r() * 2.2, sz * HD), v: V(Math.cos(a) * 0.8 + sx * 0.5, 0.2 + r() * 0.4, Math.sin(a) * 0.8 + sz * 0.5), sz: 0.4 + r() * 0.6, d: 15.4 + r() * 2.2, rot: r() * 6 }); } }
  const placeDust = (s) => { for (const p of puffs) { const u = s - p.d; if (u < 0 || u > 3) { p.s.visible = false; continue; } p.s.visible = true; const e = 1 - Math.exp(-u * 1.8);
    p.s.position.copy(p.o).addScaledVector(p.v, e); const k = p.sz * (0.5 + e * 2.0); p.s.scale.set(k, k, 1); p.s.material.rotation = p.rot + u * 0.3; p.s.material.opacity = 0.3 * Math.min(1, u * 6) * Math.exp(-u * 1.1); } };

  // ---------- сюжет в функции времени ----------
  const wallH = (s) => { if (s < 1.3) return 0; if (s < 9.35) return WH * io(seg(s, 1.3, 4.3)); if (s < 12.9) return WH * (1 - smooth(seg(s, 9.35, 9.7))); return WH * io(seg(s, 12.9, 14.0)); };
  const buildWin = (s) => (s < 9 ? [1.3, 4.3] : [12.9, 14.0]);
  const quakeAmp = (s) => 0.075 * smooth(seg(s, 15.1, 15.5)) * (1 - smooth(seg(s, 17.5, 18.2))) + 0.065 * smooth(seg(s, 26.2, 26.45)) * (1 - smooth(seg(s, 27.0, 27.5)));
  const spread = (s) => smooth(seg(s, 15.4, 17.6)) * (1 - smooth(seg(s, 18.45, 19.0)));
  const rainK = (s) => smooth(seg(s, 4.85, 5.4)) * (1 - smooth(seg(s, 9.3, 9.6)));
  // срез уходит вниз/поднимается за ~0.35 с посреди перелёта (без резкого исчезновения)
  const sectionK = (t) => { const r = (a) => smooth(seg(t, a - 0.18, a + 0.18)); return r(5.0) - r(7.75) + r(9.6) - r(14.4); };

  const placeWorld = (s, t) => {
    // землетрясение
    const A = quakeAmp(s); world.position.set(A * (Math.sin(s * 47) + 0.6 * Math.sin(s * 71 + 1)), A * 0.25 * Math.sin(s * 63), A * 0.7 * (Math.sin(s * 53 + 2) + 0.5 * Math.sin(s * 83)));
    // проседание грунта и крен дома (до разборки)
    const sink = s < 9.5 ? 0.16 * smooth(seg(s, 6.84, 7.45)) : 0; inner.position.y = -sink;
    house.position.y = -sink; house.rotation.z = s < 9.5 ? -0.028 * smooth(seg(s, 6.9, 7.5)) : 0; house.rotation.x = s < 9.5 ? 0.012 * smooth(seg(s, 6.9, 7.5)) : 0;
    // траншея
    const dig = s < 9.6 ? 0 : smooth(seg(s, 9.8, 11.0)); for (const m of strips) setStripTop(m, -DEPTH * dig);
    mounds.forEach((m, i) => { const k = Math.max(0.001, smooth(seg(s, 9.9 + i * 0.15, 11.0)) * m.userData.s); m.scale.set(k * 1.1, k * 0.55, k * 0.9); m.visible = k > 0.01 && t < 14.4; });
    const fk = sectionK(t); front.position.y = -2.9 * fk; front.visible = fk < 0.999;
    // фундамент: клетка опускается, бетон поднимается
    const cd = easeOut(seg(s, 10.4, 11.15)); fCageG.visible = s > 10.4; fCageG.position.y = (1 - cd) * 2.2;
    const pour = smooth(seg(s, 11.6, 12.8)); for (const m of fnd) { m.visible = pour > 0.002; m.scale.y = Math.max(0.001, DEPTH * pour); m.position.y = -DEPTH * (1 - pour); }
    // стены
    const h = t < T_HOOK ? wallH(s) * (1 - io(seg(t, 1.12, T_HOOK))) : wallH(s); const hq = Math.floor(h / ROW + 1e-6) * ROW; clip.constant = (h >= WH - 1e-4 ? WH + 1 : hq) + house.position.y; house.visible = h > 0.01;
    // летящие кирпичи
    const [b0, b1] = buildWin(s); const mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), e = new THREE.Euler(); let nVis = 0;
    flySpec.forEach((f, i) => { const ti = b0 + (b1 - b0) * (0.05 + 0.88 * (i + f.d * 0.5) / NFB), u = (s - ti) / 0.34; if (u <= 0 || u >= 1 || h >= WH - 1e-4) { mm.makeScale(0, 0, 0); flyIM.setMatrixAt(i, mm); return; }
      const land = f.p.clone(); land.y = Math.floor(wallH(ti + 0.34) / ROW) * ROW + 0.034; const k = easeOut(u); const start = land.clone().addScaledVector(f.out, 1.1); start.y += 1.4;
      const p = start.lerp(land, k); p.y += Math.sin(k * Math.PI) * 0.35; e.set(f.spin.x * (1 - k), f.rotY + f.spin.y * (1 - k), f.spin.z * (1 - k)); qq.setFromEuler(e); mm.compose(p, qq, V(1, 1, 1)); flyIM.setMatrixAt(i, mm); nVis++; });
    flyIM.instanceMatrix.needsUpdate = true; flyIM.visible = nVis > 0;
    // трещины (только первый дом)
    const cp = s < 9.5 ? seg(s, 7.85, 8.65) : 0; crFront.alphaTest = 1.01 - cp * 1.0; crSide.alphaTest = 1.01 - seg(s, 7.95, 8.7) * 1.0;
    crFront.visible = crSide.visible = cp > 0;
    // землетрясение: стены разъезжаются, углы кренятся
    const sp = spread(s); const wob = Math.sin(s * 9) * 0.02 * quakeAmp(s) / 0.075;
    fP.position.set(0, 0, 0.22 * sp); fP.rotation.x = 0.05 * sp + wob; bP.position.set(0, 0, -0.22 * sp); bP.rotation.x = -0.05 * sp - wob;
    rP.position.set(0.28 * sp, 0, 0); rP.rotation.z = -0.05 * sp + wob; lP.position.set(-0.28 * sp, 0, 0); lP.rotation.z = 0.05 * sp - wob;
    const fly = smooth(seg(s, 19.1, 19.5));
    corners.forEach((g, i) => { const [sx, sz] = CORN[i]; g.position.set(sx * (HW + 0.35 * sp), 0, sz * (HD + 0.3 * sp)); g.rotation.set(sz * 0.12 * sp, 0, -sx * 0.12 * sp);
      g.position.y += fly * 4.5; g.rotation.y = fly * 2.5 * sx; g.scale.setScalar(1 - fly * 0.999); g.visible = fly < 0.995; });
    // колонны
    colCages.forEach((g, i) => { const u = smooth(seg(s, 19.4 + i * 0.08, 20.0 + i * 0.08)); g.visible = u > 0.001; g.scale.y = Math.max(0.001, u); });
    cols.forEach((m, i) => { const u = smooth(seg(s, 20.06 + i * 0.12, 21.2 + i * 0.05)); m.visible = u > 0.002; m.scale.y = Math.max(0.001, WH * u); m.position.y = 0; });
    // армопояс
    const bc = easeOut(seg(s, 21.7, 22.3)); beamCage.visible = s > 21.7; beamCage.position.y = (1 - bc) * 2.5;
    const bp = seg(s, 22.36, 23.4) * 4; beamSegs.forEach((m, i) => { const u = smooth(clamp(bp - i)); m.visible = u > 0.002; const L = m.userData.L * u; if (m.userData.ax === 'x') m.scale.set(Math.max(0.001, L), 1, 1); else m.scale.set(1, 1, Math.max(0.001, L)); });
    // «рентген»: кирпич прозрачный, каркас светится
    const xr = smooth(seg(s, 24.3, 24.9)); const tr = xr > 0.001; if (brick.transparent !== tr) { brick.transparent = tr; brick.depthWrite = !tr; brick.needsUpdate = true; }
    brick.opacity = 1 - 0.62 * xr; frameMat.emissiveIntensity = xr * (0.32 + 0.08 * Math.sin(s * 5));
    // мокрая кладка
    const rk = rainK(s) * (t < T_HOOK ? 1 - smooth(seg(t, 1.1, T_HOOK)) : 1); brick.roughness = 1 - 0.45 * rk; brick.color.setHex(0xffeee6).multiplyScalar(1 - 0.18 * rk);
    placeDust(s);
  };

  // ---------- камера: ключи как в стиле 1 ----------
  const CK = [
    [0.0, [2.3, 1.65, 6.0], [0.7, 1.45, HD + 0.15], 42],                    // хук: трещина ползёт по мокрой стене
    [1.2, [1.9, 1.6, 5.1], [0.7, 1.5, HD + 0.15], 40],                     // наезд
    [1.85, [7.2, 4.7, 9.0], [0, 0.8, 0], 44, 'whip'],                        // перелёт: голая площадка, кладка начинается
    [4.6, [5.6, 3.5, 7.3], [0, 1.1, 0], 44],                                 // медленный наезд, дом готов
    [5.45, [3.2, 1.9, 11.8], [0.4, 0.5, ZCUT], 54, 'whip'],                 // перелёт в разрез: дом на голой земле
    [7.45, [2.4, 1.5, 10.6], [0.5, 0.35, ZCUT], 52],                         // дождь, грунт проседает
    [8.05, [2.3, 1.7, 5.6], [0.7, 1.5, HD + 0.15], 44, 'whip'],             // перелёт к трещинам
    [9.25, [1.9, 1.6, 4.9], [0.7, 1.5, HD + 0.15], 42],
    [9.95, [2.8, 2.6, 10.6], [0.4, -0.6, ZCUT], 54, 'whip'],                  // перелёт в разрез: траншея
    [12.0, [0.6, 2.0, 9.8], [-0.1, -0.5, ZCUT], 52],                         // арматура, бетон
    [14.0, [-1.6, 2.2, 9.8], [-0.4, 0.3, ZCUT], 52],                         // дом заново на фундаменте
    [14.75, [6.4, 5.9, 8.6], [0, 0.9, 0], 46, 'whip'],                       // перелёт: общий план
    [16.6, [4.2, 4.4, 8.6], [0, 1.0, 0], 46],                                // землетрясение, медленный облёт
    [18.4, [2.2, 3.3, 7.8], [0, 1.1, 0], 46],
    [19.0, [4.6, 2.4, 5.2], [HW, 1.3, HD], 48, 'whip'],                      // перелёт к углу: колонна
    [21.4, [4.1, 2.0, 4.6], [HW, 1.4, HD], 46],
    [22.0, [4.0, 6.0, 5.8], [0, 2.3, 0], 48, 'whip'],                        // перелёт наверх: армопояс
    [23.7, [3.2, 5.2, 5.0], [0, 2.4, 0], 48],
    [24.3, [6.2, 3.5, 8.0], [0, 1.25, 0], 46, 'whip'],                       // перелёт: каркас целиком
    [26.2, [3.4, 3.1, 8.7], [0, 1.3, 0], 46],
    [28.2, [0.9, 2.9, 9.0], [0, 1.4, 0], 46],
  ];
  const camAt = keyCamera(CK, { beats: [6.84, 15.12, 26.2] });

  // ---------- пост ----------
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, H); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.blendIntensity = 0.6; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...a) => { scene.traverse((o) => { if (o.visible && (o.isSprite || o.isLine || (o.material && o.material.transparent))) { o.visible = false; hid.push(o); } }); aoRender(...a); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bokeh = QS.get('nodof') ? null : new BokehPass(scene, cam, { focus: 5, aperture: 0.0002, maxblur: 0.006 }); if (bokeh) composer.addPass(bokeh);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.22, 0.5, 0.88); composer.addPass(bloom);
  const blur = new ShaderPass(WhipShader); blur.uniforms.aspect.value = W / H; composer.addPass(blur);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(RealGrade); grade.uniforms.res.value.set(W, H); grade.uniforms.sat.value = 1.2; grade.uniforms.contrast.value = 1.03; composer.addPass(grade);

  // ---------- HUD ----------
  class BrickHUD extends HUDBase {
    constructor() { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: DURATION, subY: 0.74 }); }
    plaque(str, v, dx, dy, k) { const [x, y] = this.proj(v, cam); this.callout(str, x, y, x + dx * this.s, y + dy * this.s, k, { color: '#ffffff', textCol: '#111', size: 40 }); }
    check(x, y, r, k) { if (k <= 0) return; const g = this.g, sc = easeOutBack(clamp(k * 2.5), 2.2); g.save(); g.translate(x, y); g.scale(sc, sc);
      g.fillStyle = '#2fbf4f'; g.strokeStyle = '#111'; g.lineWidth = r * 0.14; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = r * 0.22; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-r * 0.45, r * 0.02); g.lineTo(-r * 0.12, r * 0.35); g.lineTo(r * 0.5, -r * 0.32); g.stroke(); g.restore(); }
    draw(t, s) { this.begin(); this.subtitles(t); const K = (a, b, f = 0.3, o = 0.25) => seg(t, a, a + f) * (1 - seg(t, b - o, b));
      if (t < 1.25) { this.title('ПОЧЕМУ ДОМ', this.H * 0.11, K(0.1, 1.25, 0.25, 0.2), 92, '#ffffff'); this.title('ТРЕСНУЛ?', this.H * 0.11 + 105 * this.s, K(0.25, 1.25, 0.25, 0.2), 104, '#ffd21f'); }
      if (t > 2.3 && t < 4.5) this.plaque('БЕЗ ФУНДАМЕНТА', V(-1.2, 0.05, HD + 0.2), -60, 330, K(2.3, 4.5));
      if (t > 6.95 && t < 7.75) this.plaque('ГРУНТ ПРОСЕЛ', V(1.6, -0.12, ZCUT), -140, 330, K(6.95, 7.75));
      if (t > 8.3 && t < 9.3) this.plaque('ТРЕЩИНЫ', V(0.95, 2.25, HD + 0.16), -200, -300, K(8.3, 9.3));
      if (t > 10.2 && t < 11.3) this.plaque('ТРАНШЕЯ', V(1.0, -0.6, ZCUT), -120, 330, K(10.2, 11.3));
      if (t > 11.3 && t < 12.3) this.plaque('АРМАТУРА', V(-0.5, -0.4, ZCUT - 0.1), 160, -380, K(11.3, 12.3));
      if (t > 12.3 && t < 13.7) this.plaque('БЕТОН', V(-0.8, -0.5, ZCUT), 160, -330, K(12.3, 13.7));
      if (t > 15.3 && t < 16.6) this.title('ЗЕМЛЕТРЯСЕНИЕ', this.H * 0.13, K(15.3, 16.6, 0.25, 0.2), 80, '#ffd21f');
      if (t > 16.9 && t < 18.3) this.plaque('СТЕНЫ РАЗЪЕХАЛИСЬ', V(HW + 0.3, 1.6, HD + 0.3), -80, -420, K(16.9, 18.3));
      if (t > 20.3 && t < 21.4) this.plaque('КОЛОННА', V(HW, 1.6, HD + 0.16), -220, -360, K(20.3, 21.4));
      if (t > 22.7 && t < 23.7) this.plaque('АРМОПОЯС', V(0.4, BY1, HD), -80, -330, K(22.7, 23.7));
      if (t > 24.9) { this.title('ЖЁСТКИЙ КАРКАС', this.H * 0.13, seg(t, 24.9, 25.3), 84, '#ffd21f'); this.check(this.W / 2, this.H * 0.13 + 150 * this.s, 52 * this.s, seg(t, 27.2, 27.5)); }
      this.end(); }
  }
  const hud = new BrickHUD();
  await realReady();

  const tgt = V(0, 0, 0), fwd = V(0, 0, 0);
  return {
    render(t) {
      const s = S(t);
      placeWorld(s, t); placeBuilder(s, t);
      // погода: дождь гасит солнце и небо, туман сереет (в конце хука дождь стихает плавно)
      const rk = rainK(s) * (t < T_HOOK ? 1 - smooth(seg(t, 1.1, T_HOOK)) : 1); sun.intensity = lerp(2.1, 0.6, rk); scene.environmentIntensity = lerp(1.3, 0.8, rk); scene.backgroundIntensity = lerp(1.0, 0.5, rk);
      scene.fog.color.copy(FOG0).lerp(FOG1, rk); scene.fog.near = lerp(80, 25, rk); scene.fog.far = lerp(430, 160, rk);
      grade.uniforms.time.value = t;
      const c = camAt(t, cam, blur);
      tgt.set(...c.target); fwd.copy(tgt).sub(cam.position).setLength(3).add(cam.position); placeRain(t, rk, fwd);
      if (bokeh) { const d = cam.position.distanceTo(tgt); bokeh.uniforms.focus.value = d; bokeh.uniforms.aperture.value = d < 3 ? 0.0005 : 0.00018; }
      composer.render();
      hud.draw(t, s);
    },
  };
}
