// Models for «Грабители» (стиль 4): зимний дом в разрезе (подвал + 2 этажа + чердак), ночь, гирлянды.
// Крыльцо справа (ступени → лёд), входная дверь в правой стене (ручки, утюг), спуск в подвал слева (ступени → смола),
// лестница внутри дома (гвоздь), окно гостиной в левой стене (битые игрушки), банки с краской на верёвках над лестницей.
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, box, cyl, shadowAll } from './bus_models.js';
import { block } from '../blocky.js';
import * as TX from '../tex.js';
export { V3, sm, metal, box, cyl, shadowAll };

// ---------- раскладка (срез — плоскость z = 0, земля y = 0) ----------
export const FL1 = 0.6, FL2 = 3.65, BF = -2.3, CEIL2 = 6.25;      // пол 1-го этажа, пол 2-го, пол подвала, потолок 2-го
export const HX0 = -4.5, HX1 = 4.5, HZ0 = -5.0, WT = 0.25;        // внутренние грани стен
export const WIN = { z0: -2.4, z1: -1.2, y0: 1.5, y1: 2.7 };        // окно гостиной (левая стена)
export const DOOR = { z0: -1.25, z1: -0.25, y0: FL1, y1: 2.75 };     // входная дверь (правая стена)
export const BDOOR = { z0: -1.55, z1: -0.55, y0: BF, y1: -0.2 };     // дверь подвала (левая стена)
// внутренняя лестница: низ у x = ST.x0, поднимается влево до пола 2-го этажа
export const ST = { x0: 3.75, n: 13, z0: -2.35, z1: -1.35 }; ST.run = 3.75 / ST.n; ST.rise = (FL2 - FL1) / ST.n;
export const stairTop = (i) => FL1 + (i + 1) * ST.rise;                // верх i-й ступени
export const stairX = (i) => ST.x0 - (i + 0.5) * ST.run;               // центр i-й ступени
export const stairY = (x) => { const i = Math.floor((ST.x0 - x) / ST.run); return i < 0 ? FL1 : i >= ST.n ? FL2 : stairTop(i); };
// крыльцо справа: площадка + 3 ступени вниз
export const PORCH = { x0: 4.75, xl: 5.2, n: 3, z0: -1.45, z1: -0.05 }; PORCH.run = 0.32; PORCH.rise = FL1 / 3;
export const porchY = (x) => { if (x < PORCH.xl) return FL1; const i = Math.floor((x - PORCH.xl) / PORCH.run); return i >= PORCH.n ? 0 : FL1 - (i + 1) * PORCH.rise; };
// спуск в подвал слева: 9 ступеней от земли до пола подвала
export const CEL = { x0: -7.3, x1: -4.75, n: 9, z0: -1.7, z1: -0.4 }; CEL.run = (CEL.x1 - CEL.x0) / CEL.n; CEL.rise = -BF / CEL.n;
export const celY = (x) => { if (x < CEL.x0) return 0; const i = Math.floor((x - CEL.x0) / CEL.run); return i >= CEL.n ? BF : -(i + 1) * CEL.rise; };
export const celX = (i) => CEL.x0 + (i + 0.5) * CEL.run;
// маятник: крюк под потолком 2-го этажа
export const PEND = { x: 3.15, y: 6.1, L: 3.85, z: [-0.34, -0.9] };

const pl = (c, e = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...e });

// ---------- лампочки гирлянд: один InstancedMesh на всю сцену ----------
export class Bulbs {
  constructor(max = 2600) {
    this.mesh = new THREE.InstancedMesh(block(0.07, 0.09, 0.07, 0.025), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), max);
    this.mesh.frustumCulled = false; this.n = 0; this.base = []; this.ph = []; this.m4 = new THREE.Matrix4(); this.c = new THREE.Color();
    this.wire = []; this.wireM = sm(0x1f3a22, { roughness: 0.6 });
  }
  static COLS = [0xff3a3a, 0xffd23a, 0x3aff6a, 0x3a9aff, 0xff7ad8, 0xffa23a];
  add(p, col) { if (this.n >= this.mesh.count) return; this.m4.makeTranslation(p.x, p.y, p.z); this.mesh.setMatrixAt(this.n, this.m4); const c = new THREE.Color(col); this.base.push(c); this.ph.push(hash(this.n * 1.7)); this.mesh.setColorAt(this.n, c); this.n++; }
  // провисающая гирлянда между точками (sag — провис, step — шаг лампочек)
  line(pts, parent, { sag = 0.12, step = 0.22, cols = Bulbs.COLS, seed = 1, wire = true } = {}) {
    const all = []; for (let k = 0; k < pts.length - 1; k++) { const a = pts[k], b = pts[k + 1]; const L = a.distanceTo(b); const n = Math.max(2, Math.round(L / 0.08));
      for (let i = 0; i <= n; i++) { const u = i / n; const p = a.clone().lerp(b, u); p.y -= Math.sin(u * Math.PI) * sag * Math.min(1, L / 1.5); if (i || !k) all.push(p); } }
    if (wire && parent) { const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(all), Math.max(8, all.length), 0.008, 4), this.wireM); parent.add(tube); }
    let acc = 0, ci = seed; for (let i = 1; i < all.length; i++) { acc += all[i].distanceTo(all[i - 1]); if (acc >= step) { acc = 0; const p = all[i].clone(); p.y -= 0.045; this.add(p, cols[ci++ % cols.length]); } }
  }
  update(t, k = 1) { for (let i = 0; i < this.n; i++) { const ph = this.ph[i]; const on = 0.55 + 0.45 * Math.max(0, Math.sin(t * 2.2 + ph * 6.28 + Math.floor(i % 3) * 2.1)); this.c.copy(this.base[i]).multiplyScalar((0.35 + 1.4 * on) * k); this.mesh.setColorAt(i, this.c); } this.mesh.instanceColor.needsUpdate = true; }
}

// ---------- ёлка из мягких кубов-ярусов (+ снег, игрушки, звезда) ----------
export function makeFir(h, seed = 1, { snow = true, deco = false, bulbs = null } = {}) {
  const g = new THREE.Group(); const r = rng(seed); const green = [0x2f7a3a, 0x3a8a44, 0x2a6e34];
  const tr = new THREE.Mesh(block(h * 0.09, h * 0.22, h * 0.09, 0.02), sm(0x6b4426, { roughness: 0.9 })); tr.position.y = h * 0.11; g.add(tr);
  const tiers = 4; const snowM = sm(0xf4f8ff, { roughness: 0.8 });
  for (let i = 0; i < tiers; i++) { const u = i / tiers; const w = h * (0.62 - u * 0.42), th = h * 0.24; const y = h * 0.18 + i * h * 0.19;
    const t = new THREE.Mesh(block(w, th, w, Math.min(w, th) * 0.22), sm(green[i % 3], { roughness: 0.75 })); t.position.y = y + th / 2; t.rotation.y = (r() - 0.5) * 0.4 + i * 0.25; g.add(t);
    if (snow) { const s = new THREE.Mesh(block(w * 0.86, th * 0.18, w * 0.86, th * 0.08), snowM); s.position.y = y + th + th * 0.03; s.rotation.y = t.rotation.y; g.add(s); }
    if (deco) { const cols = [0xe8302a, 0xffc21f, 0x3a7ad8, 0xc83ad8, 0xf4f4f4]; for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283 + r(); const b = new THREE.Mesh(block(0.11, 0.11, 0.11, 0.035), sm(cols[(k + i) % 5], { roughness: 0.25, metalness: 0.35 })); b.position.set(Math.cos(a) * w * 0.52, y + th * (0.15 + r() * 0.5), Math.sin(a) * w * 0.52); g.add(b); } }
    if (bulbs) { const n = 9; const pts = []; for (let k = 0; k <= n; k++) { const a = k / n * 6.283 + i; pts.push(V3(Math.cos(a) * w * 0.53, y + th * (0.25 + 0.5 * k / n), Math.sin(a) * w * 0.53)); } g.userData.bulbLines = (g.userData.bulbLines || []).concat([pts]); }
  }
  if (deco) { const st = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(h * 0.07, h * 0.03), { depth: 0.04, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0xffd23a, emissive: 0xffb21f, emissiveIntensity: 1.4 })); st.position.set(0, h * 0.97, -0.02); g.add(st); g.userData.star = st; }
  shadowAll(g); return g;
}
function starShape(r1, r2) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5; const q = i % 2 ? r2 : r1; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return s; }

// ---------- дом ----------
export function makeHouse(bulbs) {
  const g = new THREE.Group();
  const paper = (c1, c2, seed, kind = 0) => canvasTex(512, 512, (c, W, H) => { c.fillStyle = c1; c.fillRect(0, 0, W, H); const r = rng(seed); c.fillStyle = c2;
    if (kind === 0) { for (let x = 0; x < W; x += 64) c.fillRect(x, 0, 18, H); } else { for (let y = 0; y < H; y += 64) for (let x = (y / 64) % 2 ? 32 : 0; x < W; x += 64) { c.save(); c.translate(x + 16, y + 16); c.rotate(0.6); c.fillRect(-6, -6, 12, 12); c.restore(); } }
    for (let i = 0; i < 2000; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'; c.fillRect(r() * W, r() * H, 2, 2); } }, [3, 3]);
  const liv = new THREE.MeshStandardMaterial({ map: paper('#2f7a5a', '#3a8a68', 3, 0), roughness: 0.9 });   // гостиная — зелёные обои в полоску
  const hall = new THREE.MeshStandardMaterial({ map: paper('#c8463a', '#b83a30', 5, 1), roughness: 0.9 }); // прихожая — красные
  const up = new THREE.MeshStandardMaterial({ map: paper('#3a6ab8', '#4a7ac8', 7, 1), roughness: 0.9 });   // детская — синие
  const bsm = TX.concrete(3, '#8e8a82'); bsm.map.repeat.set(2, 1); const conc = new THREE.MeshStandardMaterial({ map: bsm.map, roughness: 0.95 });
  const cut = sm(0xf2ece0, { roughness: 0.9 });
  const brickT = TX.brick(4, [150, 62, 48]); brickT.map.repeat.set(2.5, 2.5); const outerB = new THREE.MeshStandardMaterial({ map: brickT.map, roughness: 0.9 });
  const stoneT = TX.concrete(9, '#7a7670'); stoneT.map.repeat.set(3, 1); const stone = new THREE.MeshStandardMaterial({ map: stoneT.map, roughness: 0.95 });
  const W = (x0, x1, y0, y1, z0, z1, mats) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mats); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const L0 = HX0 - WT, R1 = HX1 + WT, ZB = HZ0, ZBB = HZ0 - WT;
  // [px, nx, py, ny, pz, nz]
  // левая стена: подвал (дверь), 1-й этаж (окно), 2-й этаж
  const LW = (y0, y1, z0, z1, inner, out) => W(L0, HX0, y0, y1, z0, z1, [inner, out, cut, cut, cut, cut]);
  LW(BF - 0.25, 0.35, ZBB, BDOOR.z0, conc, stone); LW(BF - 0.25, 0.35, BDOOR.z1, 0, conc, stone); LW(BDOOR.y1, 0.35, BDOOR.z0, BDOOR.z1, conc, stone);
  LW(0.35, FL1, ZBB, 0, cut, stone);
  LW(FL1, CEIL2 + 0.2, ZBB, WIN.z0, liv, outerB); LW(FL1, CEIL2 + 0.2, WIN.z1, 0, liv, outerB); LW(FL1, WIN.y0, WIN.z0, WIN.z1, liv, outerB); LW(WIN.y1, FL2 - 0.25, WIN.z0, WIN.z1, liv, outerB);
  LW(FL2 - 0.25, CEIL2 + 0.2, WIN.z0, WIN.z1, up, outerB);
  // правая стена: дверь на 1-м этаже
  const RW = (y0, y1, z0, z1, inner, out) => W(HX1, R1, y0, y1, z0, z1, [out, inner, cut, cut, cut, cut]);
  RW(BF - 0.25, FL1, ZBB, 0, conc, stone); RW(FL1, CEIL2 + 0.2, ZBB, DOOR.z0, hall, outerB); RW(FL1, CEIL2 + 0.2, DOOR.z1, 0, hall, outerB); RW(DOOR.y1, CEIL2 + 0.2, DOOR.z0, DOOR.z1, hall, outerB);
  // задняя стена: окна 1-го этажа (гостиная) и 2-го этажа
  const BW = (x0, x1, y0, y1, inner) => W(x0, x1, y0, y1, ZBB, ZB, [cut, cut, cut, cut, inner, outerB]);
  BW(HX0, HX1, BF - 0.25, FL1, conc);
  BW(HX0, -1.0, FL1, FL2 - 0.25, liv); BW(-1.0, HX1, FL1, FL2 - 0.25, hall);
  BW(HX0, -3.6, FL2 - 0.25, CEIL2 + 0.2, up); BW(-2.2, HX1, FL2 - 0.25, CEIL2 + 0.2, up); BW(-3.6, -2.2, FL2 - 0.25, FL2 + 0.9, up); BW(-3.6, -2.2, FL2 + 2.1, CEIL2 + 0.2, up);
  // перекрытия: потолок подвала / пол 1-го этажа
  const pk = TX.planks(4); pk.map.repeat.set(2.4, 2.4); const parquet = new THREE.MeshStandardMaterial({ map: pk.map, roughness: 0.7 });
  const pk2 = TX.planks(6, ['#b07a4a', '#a06a3a', '#b8865a', '#946238']); pk2.map.repeat.set(2, 2); const parquet2 = new THREE.MeshStandardMaterial({ map: pk2.map, roughness: 0.7 });
  const cutW = sm(0xd8c8a8, { roughness: 0.9 }), ceilW = sm(0xf8f4ec, { roughness: 0.9 });
  W(HX0, HX1, 0.35, FL1, ZB, 0, [cutW, cutW, parquet, ceilW, cutW, cutW]);
  W(HX0, HX1, BF - 0.25, BF, ZBB, 0, [cutW, cutW, conc, conc, cut, cut]);
  // перекрытие 2-го этажа с проёмом над лестницей (маятник проходит сквозь)
  const slab = (x0, x1, z0, z1) => W(x0, x1, FL2 - 0.25, FL2, z0, z1, [cutW, cutW, parquet2, ceilW, cutW, cutW]);
  slab(HX0, -0.95, ZB, 0); slab(-0.95, HX1, ZB, ST.z0); slab(-0.95, 0.0, ST.z0, 0); slab(3.9, HX1, ST.z0, 0);
  // потолок 2-го этажа + балка с крюками
  W(L0, R1, CEIL2, CEIL2 + 0.2, ZBB, 0, [cut, cut, cut, ceilW, cut, cut]);
  box(g, 0.14, 0.12, 2.3, sm(0x7a4a2a), PEND.x, CEIL2 - 0.06, -1.15);
  for (const z of PEND.z) { const hk = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 12), metal(0xb0b4b8)); hk.position.set(PEND.x, PEND.y + 0.02, z); g.add(hk); }
  // крыша: двускатная, торец-срез спереди, снег на скатах
  { const x0 = L0 - 0.55, x1 = R1 + 0.55, xm = 0, Hr = 2.5, y0 = CEIL2 + 0.2; const sh = new THREE.Shape(); sh.moveTo(x0, 0); sh.lineTo(x1, 0); sh.lineTo(xm, Hr); sh.closePath();
    const roofT = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#7a2f2a'; c.fillRect(0, 0, w, h); c.fillStyle = '#6a2622'; for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? 16 : 0; x < w; x += 32) c.fillRect(x, y, 30, 4); });
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 5.85, bevelEnabled: false }), [sm(0x8a5a3a, { roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: roofT, roughness: 0.8 })]); roof.position.set(0, y0, ZBB - 0.35); g.add(roof);
    const ang = Math.atan2(Hr, (x1 - x0) / 2), len = Math.hypot(Hr, (x1 - x0) / 2); const snow = sm(0xf4f8ff, { roughness: 0.85 });
    for (const s of [-1, 1]) { const m = new THREE.Mesh(block(len, 0.2, 5.85, 0.09), snow); m.position.set(s * (x1 - x0) / 4, y0 + Hr / 2 + 0.1 / Math.cos(ang), (ZBB - 0.35) + 5.85 / 2); m.rotation.z = -s * ang; g.add(m); }
    // гирлянда по краю крыши (спереди) и по карнизам вдоль боков
    if (bulbs) { bulbs.line([V3(x0 + 0.05, y0 + 0.02, 0.12), V3(xm, y0 + Hr + 0.08, 0.12), V3(x1 - 0.05, y0 + 0.02, 0.12)], g, { sag: 0.18, step: 0.2, seed: 1 });
      for (const x of [x0 + 0.05, x1 - 0.05]) bulbs.line([V3(x, y0 - 0.02, 0.12), V3(x, y0 - 0.02, ZBB - 0.3)], g, { sag: 0.22, step: 0.2, seed: x > 0 ? 3 : 5 });
      bulbs.line([V3(x0 + 0.05, y0 - 0.02, ZBB - 0.3), V3(x1 - 0.05, y0 - 0.02, ZBB - 0.3)], g, { sag: 0.25, step: 0.2, seed: 2 }); }
    // сосульки по карнизам
    const ice = new THREE.MeshStandardMaterial({ color: 0xcfeeff, roughness: 0.1, metalness: 0.1, emissive: 0x2a4a6a, emissiveIntensity: 0.3 }); const r = rng(5);
    for (const x of [x0 + 0.1, x1 - 0.1]) for (let z = -0.1; z > ZBB - 0.3; z -= 0.28 + r() * 0.12) { const L = 0.15 + r() * 0.3; const c = new THREE.Mesh(new THREE.ConeGeometry(0.035, L, 4), ice); c.rotation.x = Math.PI; c.position.set(x, y0 - 0.06 - L / 2, z); g.add(c); }
    // труба
    box(g, 0.6, 1.6, 0.6, outerB, -2.6, y0 + 1.6, -3.4); box(g, 0.72, 0.16, 0.72, sm(0xf4f8ff), -2.6, y0 + 2.42, -3.4); }
  // ---------- окна ----------
  const nightTex = canvasTex(256, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0c1838'); gr.addColorStop(1, '#2a3e70'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#e8f0ff'; for (let i = 0; i < 40; i++) c.fillRect(hash(i) * w, hash(i * 3) * h * 0.7, 2, 2); c.fillStyle = '#dfe8f4'; c.fillRect(0, h * 0.8, w, h); c.fillStyle = '#1a3a2a'; for (let i = 0; i < 5; i++) { const x = 20 + i * 50; c.beginPath(); c.moveTo(x, h * 0.82); c.lineTo(x + 18, h * 0.5); c.lineTo(x + 36, h * 0.82); c.fill(); } });
  const frameM = sm(0xf4f0e8, { roughness: 0.5 }); const glassM = new THREE.MeshStandardMaterial({ color: 0x9ac8ff, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.18, depthWrite: false });
  const backWin = (x0, x1, y0, y1) => { const sky = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), new THREE.MeshBasicMaterial({ map: nightTex })); sky.position.set((x0 + x1) / 2, (y0 + y1) / 2, ZBB - 0.02); g.add(sky);
    for (const x of [x0, (x0 + x1) / 2, x1]) box(g, 0.06, y1 - y0, WT + 0.04, frameM, x, (y0 + y1) / 2, ZB - WT / 2);
    for (const y of [y0, (y0 + y1) / 2, y1]) box(g, x1 - x0 + 0.06, 0.06, WT + 0.04, frameM, (x0 + x1) / 2, y, ZB - WT / 2);
    box(g, x1 - x0 + 0.2, 0.05, 0.2, frameM, (x0 + x1) / 2, y0 - 0.02, ZB + 0.08);
    if (bulbs) bulbs.line([V3(x0 - 0.05, y1 + 0.08, ZB + 0.06), V3(x1 + 0.05, y1 + 0.08, ZB + 0.06)], g, { sag: 0.15, step: 0.17, seed: Math.round(x0 * 7) }); };
  // окно гостиной в задней стене не делаем (камин), окно детской
  backWin(-3.6, -2.2, FL2 + 0.9, FL2 + 2.1);
  // окно гостиной в левой стене: рама без стекла в нижней створке (грабитель залезает), подоконник
  { const zc = (WIN.z0 + WIN.z1) / 2; for (const z of [WIN.z0, WIN.z1]) box(g, WT + 0.04, WIN.y1 - WIN.y0, 0.06, frameM, HX0 - WT / 2, (WIN.y0 + WIN.y1) / 2, z);
    for (const y of [WIN.y0, WIN.y1]) box(g, WT + 0.04, 0.06, WIN.z1 - WIN.z0 + 0.06, frameM, HX0 - WT / 2, y, zc);
    box(g, 0.24, 0.05, WIN.z1 - WIN.z0 + 0.2, frameM, HX0 + 0.08, WIN.y0 - 0.02, zc); box(g, 0.2, 0.05, WIN.z1 - WIN.z0 + 0.2, frameM, HX0 - WT - 0.06, WIN.y0 - 0.02, zc);
    if (bulbs) { bulbs.line([V3(HX0 - WT - 0.05, WIN.y1 + 0.1, WIN.z0 - 0.05), V3(HX0 - WT - 0.05, WIN.y1 + 0.1, WIN.z1 + 0.05)], g, { sag: 0.12, step: 0.17, seed: 4 });
      bulbs.line([V3(HX0 + 0.04, WIN.y1 + 0.1, WIN.z0 - 0.05), V3(HX0 + 0.04, WIN.y1 + 0.1, WIN.z1 + 0.05)], g, { sag: 0.12, step: 0.17, seed: 2 }); } }
  // ---------- входная дверь (правая стена): полотно на петле, ручки снаружи и внутри ----------
  const piv = new THREE.Group(); piv.position.set(HX1 + 0.02, FL1, DOOR.z0); g.add(piv); const dw = DOOR.z1 - DOOR.z0 - 0.02;
  const dM = sm(0x2f6a3a, { roughness: 0.5 }); box(piv, 0.07, DOOR.y1 - DOOR.y0 - 0.02, dw, dM, 0.1, (DOOR.y1 - DOOR.y0) / 2, dw / 2 + 0.01);
  for (const y of [0.55, 1.5]) for (const s of [-1, 1]) box(piv, 0.02, 0.6, dw - 0.2, sm(0x245a30), 0.1 + s * 0.045, y, dw / 2 + 0.01);
  const handles = []; const hM = new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.25, metalness: 0.85, emissive: 0xff4a10, emissiveIntensity: 0 });
  for (const s of [-1, 1]) { const h = new THREE.Group(); box(h, 0.03, 0.05, 0.05, hM, s * 0.03, 0, 0); box(h, 0.03, 0.035, 0.17, hM, s * 0.06, 0, 0.07); h.position.set(0.1 + s * 0.035, 1.0, dw - 0.1); piv.add(h); handles.push(h); }
  // венок на двери снаружи
  { const wr = new THREE.Group(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; const c = new THREE.Mesh(block(0.1, 0.1, 0.06, 0.03), sm(i % 2 ? 0x2a7a3a : 0x1f6a30)); c.position.set(0, Math.sin(a) * 0.18, Math.cos(a) * 0.18); wr.add(c); } for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(block(0.05, 0.05, 0.05, 0.015), sm(0xe8302a)); const a = i * 1.57 + 0.4; b.position.set(0.04, Math.sin(a) * 0.18, Math.cos(a) * 0.18); wr.add(b); } box(wr, 0.03, 0.1, 0.14, sm(0xd8202a), 0.05, -0.2, 0); wr.position.set(0.16, 1.62, dw / 2); piv.add(wr); }
  // наличник
  for (const z of [DOOR.z0 - 0.05, DOOR.z1 + 0.05]) box(g, 0.06, 2.2, 0.08, frameM, R1 + 0.02, FL1 + 1.1, z); box(g, 0.06, 0.08, 1.18, frameM, R1 + 0.02, DOOR.y1 + 0.02, (DOOR.z0 + DOOR.z1) / 2);
  if (bulbs) bulbs.line([V3(R1 + 0.08, FL1 + 0.1, DOOR.z0 - 0.12), V3(R1 + 0.08, DOOR.y1 + 0.18, DOOR.z0 - 0.12), V3(R1 + 0.08, DOOR.y1 + 0.18, DOOR.z1 + 0.12), V3(R1 + 0.08, FL1 + 0.1, DOOR.z1 + 0.12)], g, { sag: 0.04, step: 0.16, seed: 0 });
  // фонарь над дверью
  { const lamp = new THREE.Group(); box(lamp, 0.16, 0.24, 0.16, sm(0x2a2a2a), 0, 0, 0); box(lamp, 0.12, 0.18, 0.12, new THREE.MeshBasicMaterial({ color: 0xffd890, toneMapped: false }), 0, 0, 0.0); lamp.position.set(R1 + 0.12, DOOR.y1 + 0.45, DOOR.z0 - 0.3); g.add(lamp); }
  // ---------- дверь подвала (левая стена), открывается внутрь ----------
  const bpiv = new THREE.Group(); bpiv.position.set(HX0 - 0.02, BF, BDOOR.z0); g.add(bpiv); const bdw = BDOOR.z1 - BDOOR.z0 - 0.02;
  box(bpiv, 0.07, BDOOR.y1 - BDOOR.y0 - 0.02, bdw, sm(0x7a5032, { roughness: 0.7 }), -0.1, (BDOOR.y1 - BDOOR.y0) / 2, bdw / 2 + 0.01);
  for (const y of [0.4, 1.0, 1.6]) box(bpiv, 0.02, 0.06, bdw, sm(0x5a3a22), -0.145, y, bdw / 2 + 0.01);
  // ---------- крыльцо справа: площадка + ступени (материал ступеней меняется на лёд) ----------
  const wood = sm(0x9a6a42, { roughness: 0.8 }), snowM = sm(0xf4f8ff, { roughness: 0.85 });
  const steps = []; box(g, PORCH.xl - PORCH.x0, FL1, PORCH.z1 - PORCH.z0, stone, (PORCH.x0 + PORCH.xl) / 2, FL1 / 2, (PORCH.z0 + PORCH.z1) / 2);
  const porchTop = box(g, PORCH.xl - PORCH.x0 + 0.02, 0.05, PORCH.z1 - PORCH.z0 + 0.02, wood, (PORCH.x0 + PORCH.xl) / 2, FL1 - 0.02, (PORCH.z0 + PORCH.z1) / 2);
  for (let i = 0; i < PORCH.n; i++) { const xa = PORCH.xl + i * PORCH.run, top = FL1 - (i + 1) * PORCH.rise;
    box(g, PORCH.run, top, PORCH.z1 - PORCH.z0, stone, xa + PORCH.run / 2, top / 2, (PORCH.z0 + PORCH.z1) / 2);
    const tread = box(g, PORCH.run + 0.04, 0.05, PORCH.z1 - PORCH.z0 + 0.02, wood, xa + PORCH.run / 2 + 0.02, top - 0.02, (PORCH.z0 + PORCH.z1) / 2); steps.push(tread); }
  // перила крыльца
  for (const z of [PORCH.z0 - 0.04]) { for (const x of [PORCH.x0 + 0.05, PORCH.xl, PORCH.xl + PORCH.run * 3]) box(g, 0.06, 0.9, 0.06, frameM, x, porchY(x - 0.01) + 0.45, z);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1), frameM); rail.scale.z = 1; g.add(rail); const a = V3(PORCH.x0 + 0.05, FL1 + 0.9, z), b = V3(PORCH.xl, FL1 + 0.9, z), c = V3(PORCH.xl + PORCH.run * 3, 0.9, z);
    const seg = (p, q) => { const m = new THREE.Mesh(new THREE.BoxGeometry(p.distanceTo(q), 0.06, 0.06), frameM); m.position.copy(p).lerp(q, 0.5); m.rotation.z = Math.atan2(q.y - p.y, q.x - p.x); g.add(m); }; seg(a, b); seg(b, c); g.remove(rail);
    if (bulbs) bulbs.line([a.clone().add(V3(0, 0.05, 0)), b.clone().add(V3(0, 0.05, 0)), c.clone().add(V3(0, 0.05, 0))], g, { sag: 0.06, step: 0.15, seed: 3 }); }
  // коврик «ПОДПИШИСЬ» на площадке
  { const mt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.015, 1.0), [sm(0x7a2a22), sm(0x7a2a22), new THREE.MeshStandardMaterial({ map: canvasTex(128, 300, (c, w, h) => { c.fillStyle = '#9a2f26'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f2d08a'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); c.save(); c.translate(w / 2, h / 2); c.rotate(Math.PI / 2); c.fillStyle = '#f2d08a'; c.font = '800 34px Mont, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', 0, 0); c.restore(); }), roughness: 0.95 }), sm(0x7a2a22), sm(0x7a2a22), sm(0x7a2a22)]);
    mt.position.set((PORCH.x0 + PORCH.xl) / 2 + 0.02, FL1 + 0.012, (PORCH.z0 + PORCH.z1) / 2); g.add(mt); }
  // ---------- спуск в подвал слева: ступени (материал → смола), подпорные стенки ----------
  const celSteps = []; const conc2 = sm(0x9a968e, { roughness: 0.9 });
  for (let i = 0; i < CEL.n; i++) { const xa = CEL.x0 + i * CEL.run, top = -(i + 1) * CEL.rise;
    box(g, CEL.run, top - BF + 0.25, CEL.z1 - CEL.z0, conc2, xa + CEL.run / 2, (top + BF - 0.25) / 2, (CEL.z0 + CEL.z1) / 2);
    const tr = box(g, CEL.run + 0.02, 0.03, CEL.z1 - CEL.z0, conc2, xa + CEL.run / 2, top - 0.01, (CEL.z0 + CEL.z1) / 2); celSteps.push(tr); }
  box(g, 0.6, 0.03, CEL.z1 - CEL.z0, conc2, HX0 - WT - 0.3, BF - 0.01, (CEL.z0 + CEL.z1) / 2);
  // ---------- внутренняя лестница ----------
  const stepM = sm(0x8a5a32, { roughness: 0.7 }), riserM = sm(0xf2ece0, { roughness: 0.8 }); const runner = sm(0xa8302a, { roughness: 0.95 });
  const istep = [];
  for (let i = 0; i < ST.n; i++) { const xr = ST.x0 - i * ST.run, xl = xr - ST.run, top = stairTop(i);
    const s = new THREE.Mesh(new THREE.BoxGeometry(ST.run, top - FL1, ST.z1 - ST.z0), [riserM, riserM, stepM, stepM, riserM, riserM]); s.position.set((xl + xr) / 2, (top + FL1) / 2, (ST.z0 + ST.z1) / 2); g.add(s);
    const rn = box(g, ST.run + 0.005, 0.012, 0.6, runner, (xl + xr) / 2, top + 0.006, (ST.z0 + ST.z1) / 2); istep.push(s); }
  // перила лестницы (со стороны зрителя) с гирляндой-«ёлочной лапой»
  { const p0 = V3(ST.x0 - 0.1, FL1 + 0.95, ST.z1 - 0.06), p1 = V3(0.05, FL2 + 0.95, ST.z1 - 0.06); const m = new THREE.Mesh(new THREE.BoxGeometry(p0.distanceTo(p1), 0.07, 0.07), sm(0x6a3a1a)); m.position.copy(p0).lerp(p1, 0.5); m.rotation.z = Math.atan2(p1.y - p0.y, p1.x - p0.x); g.add(m);
    for (let i = 0; i <= ST.n; i += 2) { const x = ST.x0 - (i + 0.5) * ST.run; const y0 = stairY(x); const post = box(g, 0.04, p0.y + (p1.y - p0.y) * ((ST.x0 - 0.1 - x) / (ST.x0 - 0.15)) - y0, 0.04, sm(0xf4f0e8), x, 0, ST.z1 - 0.06); post.position.y = y0 + post.geometry.parameters.height / 2; }
    const pts = []; for (let k = 0; k <= 8; k++) { const u = k / 8; pts.push(p0.clone().lerp(p1, u).add(V3(0, 0.02, 0.03))); }
    const gl = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.06, 6), sm(0x2a7a3a, { roughness: 0.9 })); g.add(gl);
    if (bulbs) bulbs.line(pts, null, { sag: 0.0, step: 0.17, seed: 5, wire: false }); }
  g.userData = { piv, handles, hM, steps, porchTop, celSteps, bpiv, istep };
  shadowAll(g); return g;
}

// ---------- гостиная, прихожая, детская, подвал ----------
export function makeInterior(bulbs) {
  const g = new THREE.Group(); const U = {};
  // ёлка в гостиной
  const tree = makeFir(2.5, 7, { snow: false, deco: true, bulbs: true }); tree.position.set(-2.55, FL1, -3.7); g.add(tree); U.tree = tree;
  if (bulbs) for (const L of tree.userData.bulbLines) bulbs.line(L.map((p) => p.clone().add(tree.position)), null, { sag: 0, step: 0.14, seed: 2, wire: false });
  // подарки под ёлкой
  const gift = (x, z, s, c1, c2, label) => { const p = new THREE.Group(); const top = label ? new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#' + new THREE.Color(c1).getHexString(); c.fillRect(0, 0, w, h); c.fillStyle = '#' + new THREE.Color(c2).getHexString(); c.fillRect(w * 0.43, 0, w * 0.14, h); c.fillStyle = '#fff8e0'; c.fillRect(20, h * 0.62, w - 40, 70); c.fillStyle = '#c82a2a'; c.font = '800 34px Mont, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, w / 2, h * 0.62 + 36); }), roughness: 0.5 }) : sm(c1, { roughness: 0.5 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.8, s), [sm(c1, { roughness: 0.5 }), sm(c1, { roughness: 0.5 }), sm(c1, { roughness: 0.5 }), sm(c1, { roughness: 0.5 }), top, sm(c1, { roughness: 0.5 })]); b.position.y = s * 0.4; p.add(b);
    box(p, s * 0.16, s * 0.82, s + 0.01, sm(c2, { roughness: 0.4 }), 0, s * 0.4, 0); box(p, s + 0.01, s * 0.82, s * 0.16, sm(c2, { roughness: 0.4 }), 0, s * 0.4, 0); box(p, s * 0.3, s * 0.14, s * 0.14, sm(c2), 0, s * 0.85, 0);
    p.position.set(x, FL1, z); g.add(p); return p; };
  gift(-3.2, -2.9, 0.42, 0xe8302a, 0xffd23a); gift(-2.0, -2.75, 0.5, 0x3a7ad8, 0xf4f4f4, 'ПОДПИШИСЬ'); gift(-2.7, -2.6, 0.3, 0x2fa84a, 0xe8302a); gift(-1.55, -3.2, 0.34, 0xffc21f, 0xc83ad8);
  // камин с огнём и носками
  { const f = new THREE.Group(); const br = TX.brick(12, [170, 70, 52]); br.map.repeat.set(1.2, 1.2); const bm = new THREE.MeshStandardMaterial({ map: br.map, roughness: 0.9 });
    box(f, 1.5, 1.25, 0.5, bm, 0, 0.625, 0); box(f, 1.7, 0.1, 0.62, sm(0xf2ece0), 0, 1.3, 0.03); box(f, 0.8, 0.6, 0.12, sm(0x1a1412), 0, 0.42, 0.2);
    const fire = new THREE.Group(); for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(block(0.14 + (i % 2) * 0.05, 0.22 + hash(i) * 0.15, 0.1, 0.04), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffb21f : 0xff6a1f, toneMapped: false })); c.position.set(-0.24 + i * 0.12, 0.25, 0.25); fire.add(c); } f.add(fire); U.fire = fire;
    box(f, 0.6, 0.06, 0.1, sm(0x5a3a22), 0, 0.15, 0.24);
    for (let i = 0; i < 3; i++) { const st = new THREE.Group(); box(st, 0.16, 0.3, 0.06, sm([0xe8302a, 0x2fa84a, 0xe8302a][i]), 0, -0.15, 0); box(st, 0.18, 0.08, 0.07, sm(0xf4f4f4), 0, -0.02, 0); box(st, 0.12, 0.08, 0.06, sm([0xe8302a, 0x2fa84a, 0xe8302a][i]), 0.08, -0.29, 0); st.position.set(-0.45 + i * 0.45, 1.22, 0.33); f.add(st); }
    f.position.set(-0.9, FL1, -4.75); g.add(f);
    if (bulbs) bulbs.line([V3(-1.75, FL1 + 1.36, -4.42), V3(-0.05, FL1 + 1.36, -4.42)], g, { sag: 0.12, step: 0.14, seed: 1 }); }
  // кресло и столик с какао
  { const a = new THREE.Group(); const m = sm(0x8a2a3a, { roughness: 0.8 }); box(a, 0.8, 0.4, 0.75, m, 0, 0.3, 0); box(a, 0.8, 0.75, 0.18, m, 0, 0.75, -0.3); for (const s of [-1, 1]) box(a, 0.15, 0.55, 0.75, m, s * 0.4, 0.45, 0); a.position.set(-3.7, FL1, -2.85); a.rotation.y = 0.5; g.add(a); }
  // гирлянды под потолком гостиной и прихожей
  if (bulbs) { bulbs.line([V3(HX0 + 0.05, FL2 - 0.35, -4.9), V3(-1.0, FL2 - 0.3, -4.9)], g, { sag: 0.3, step: 0.2, seed: 2 });
    bulbs.line([V3(HX0 + 0.05, FL2 - 0.35, -4.9), V3(HX0 + 0.05, FL2 - 0.35, -0.1)], g, { sag: 0.3, step: 0.2, seed: 6 });
    bulbs.line([V3(0.2, FL2 - 0.4, -4.9), V3(HX1 - 0.05, FL2 - 0.4, -4.9)], g, { sag: 0.3, step: 0.2, seed: 3 });
    bulbs.line([V3(HX1 - 0.05, FL2 - 0.4, -4.9), V3(HX1 - 0.05, FL2 - 0.4, -2.5)], g, { sag: 0.2, step: 0.2, seed: 1 }); }
  // прихожая: вешалка, коврик, тумба
  { const r = new THREE.Group(); box(r, 0.06, 1.8, 0.06, sm(0x5a3a22), 0, 0.9, 0); for (const s of [-1, 1]) box(r, 0.25, 0.04, 0.04, sm(0x5a3a22), s * 0.1, 1.7, 0); box(r, 0.4, 0.04, 0.4, sm(0x5a3a22), 0, 0.02, 0); box(r, 0.3, 0.5, 0.12, sm(0x3a5aa8), 0.12, 1.4, 0.05); r.position.set(4.2, FL1, -3.6); g.add(r); }
  { const rug = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.015, 1.3), sm(0x3a5a8a, { roughness: 1 })); rug.position.set(3.2, FL1 + 0.008, -0.75); g.add(rug); }
  // детская (2-й этаж): кровать, полка, маленькая ёлка, носок-гирлянда
  { const bed = new THREE.Group(); box(bed, 1.9, 0.3, 1.0, sm(0x8a5a32), 0, 0.25, 0); box(bed, 1.8, 0.16, 0.95, sm(0xf4f4f4), 0, 0.47, 0); box(bed, 1.25, 0.12, 0.98, sm(0xd8302a), 0.3, 0.58, 0); box(bed, 0.4, 0.12, 0.6, sm(0xffffff), -0.66, 0.6, 0); box(bed, 0.08, 0.8, 1.0, sm(0x7a4a22), -0.95, 0.4, 0);
    bed.position.set(-3.45, FL2, -4.3); g.add(bed);
    const small = makeFir(1.1, 3, { snow: false, deco: true, bulbs: true }); small.position.set(-1.6, FL2, -4.5); g.add(small); if (bulbs) for (const L of small.userData.bulbLines) bulbs.line(L.map((p) => p.clone().add(small.position)), null, { sag: 0, step: 0.12, seed: 4, wire: false });
    if (bulbs) { bulbs.line([V3(HX0 + 0.05, CEIL2 - 0.3, -4.9), V3(-1.0, CEIL2 - 0.25, -4.9)], g, { sag: 0.25, step: 0.2, seed: 5 }); bulbs.line([V3(HX0 + 0.05, CEIL2 - 0.3, -4.9), V3(HX0 + 0.05, CEIL2 - 0.3, -0.1)], g, { sag: 0.3, step: 0.2, seed: 1 });
      bulbs.line([V3(-0.9, CEIL2 - 0.3, -4.9), V3(HX1 - 0.05, CEIL2 - 0.3, -4.9)], g, { sag: 0.3, step: 0.2, seed: 2 }); }
    const shelf = new THREE.Group(); box(shelf, 0.9, 0.04, 0.25, sm(0xf4f0e8), 0, 0, 0); for (let i = 0; i < 4; i++) box(shelf, 0.14, 0.2 + hash(i) * 0.1, 0.14, sm([0x3a7ad8, 0xffc21f, 0x2fa84a, 0xe8302a][i]), -0.32 + i * 0.21, 0.13, 0); shelf.position.set(-4.3, FL2 + 1.5, -2.2); shelf.rotation.y = Math.PI / 2; g.add(shelf); }
  // подвал: полки, коробки, банки, лампочка, санки
  { const sh = new THREE.Group(); for (const y of [0.4, 1.0, 1.6]) box(sh, 1.6, 0.04, 0.45, sm(0x8a6a4a), 0, y, 0); for (const x of [-0.78, 0.78]) box(sh, 0.05, 1.9, 0.45, sm(0x6a4a2a), x, 0.95, 0);
    for (let i = 0; i < 8; i++) box(sh, 0.18, 0.22, 0.18, sm([0x5a8a3a, 0xc8a05a, 0xa83a2a, 0x3a6ab8][i % 4]), -0.6 + (i % 4) * 0.4, 0.53 + Math.floor(i / 4) * 0.6, 0); sh.position.set(1.5, BF, -4.6); g.add(sh);
    for (let i = 0; i < 4; i++) box(g, 0.5, 0.4, 0.45, sm(0xc8a06a, { roughness: 0.9 }), 3.2 + (i % 2) * 0.55, BF + 0.2 + Math.floor(i / 2) * 0.4, -4.4);
    const sled = new THREE.Group(); box(sled, 0.9, 0.05, 0.4, sm(0xd83a2a), 0, 0.15, 0); for (const s of [-1, 1]) box(sled, 1.0, 0.04, 0.04, metal(0x9aa0a8), 0.05, 0.03, s * 0.17); sled.position.set(-1.8, BF, -4.5); g.add(sled);
    const bulb = new THREE.Mesh(block(0.1, 0.14, 0.1, 0.04), new THREE.MeshBasicMaterial({ color: 0xffe0a0, toneMapped: false })); bulb.position.set(0, -0.1, -2.5); g.add(bulb); box(g, 0.02, 0.35, 0.02, sm(0x222222), 0, 0.15, -2.5); }
  shadowAll(g); g.userData = U; return g;
}

// ---------- предметы ----------
export function makeBucket(col = 0x3a7ad8, fill = 0x7ac8ff) { const g = new THREE.Group(); const m = sm(col, { roughness: 0.4 }); box(g, 0.26, 0.28, 0.26, m, 0, 0.14, 0, 0.04); const top = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.02, 0.21), new THREE.MeshStandardMaterial({ color: fill, roughness: 0.1, emissive: fill, emissiveIntensity: 0.15 })); top.position.y = 0.25; g.add(top);
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.008, 4, 12, Math.PI), metal(0x9aa0a8)); h.position.y = 0.28; g.add(h); shadowAll(g); g.userData.top = top; return g; }
export function makeIron() { const g = new THREE.Group(); const sole = new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.3, metalness: 0.8, emissive: 0xff3a0a, emissiveIntensity: 0 });
  box(g, 0.14, 0.04, 0.26, sole, 0, 0, 0); box(g, 0.12, 0.08, 0.22, sm(0x3a8ad8, { roughness: 0.3 }), 0, 0.06, -0.01); box(g, 0.04, 0.05, 0.14, sm(0x222222), 0, 0.13, -0.02); box(g, 0.03, 0.08, 0.03, sm(0x222222), 0, 0.1, -0.08);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.01, 0.02), new THREE.MeshBasicMaterial({ color: 0xff3a1a, toneMapped: false })); led.position.set(0, 0.105, 0.06); g.add(led);
  const cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0, 0.06, -0.12), V3(0, 0.0, -0.3), V3(0.05, -0.2, -0.4)]), 12, 0.008, 4), sm(0x222222)); g.add(cord);
  shadowAll(g); g.userData.sole = sole; return g; }
export function makeHammer() { const g = new THREE.Group(); box(g, 0.035, 0.32, 0.035, sm(0xc8884a), 0, -0.14, 0); box(g, 0.05, 0.06, 0.16, metal(0x7a8088, 0.3), 0, -0.3, 0.02); shadowAll(g); return g; }
export function makeNail(s = 1) { const g = new THREE.Group(); const m = metal(0xc8ccd4, 0.25); cyl(g, 0.012 * s, 0.012 * s, 0.14 * s, m, 0, 0.07 * s, 0, 6); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.014 * s, 0.05 * s, 6), m); tip.position.y = 0.165 * s; g.add(tip); box(g, 0.05 * s, 0.008 * s, 0.05 * s, m, 0, 0.002, 0); shadowAll(g); return g; }
export function makeOrnBox() { const g = new THREE.Group(); box(g, 0.34, 0.16, 0.26, sm(0xd8302a), 0, 0.08, 0); for (let i = 0; i < 6; i++) box(g, 0.07, 0.07, 0.07, sm([0xffd23a, 0x3a7ad8, 0x2fa84a, 0xf4f4f4, 0xc83ad8, 0xffa23a][i], { roughness: 0.2, metalness: 0.4 }), -0.1 + (i % 3) * 0.1, 0.18, -0.05 + Math.floor(i / 3) * 0.1); shadowAll(g); return g; }
// осколки ёлочных игрушек (острые треугольные кусочки + колпачки)
export function makeShards(n = 40, seed = 3) { const g = new THREE.Group(); const r = rng(seed); const cols = [0xe8302a, 0xffd23a, 0x3a7ad8, 0x2fa84a, 0xc83ad8, 0xf4f4f4];
  for (let i = 0; i < n; i++) { const sh = new THREE.Shape(); const s = 0.05 + r() * 0.06; sh.moveTo(0, 0); sh.lineTo(s, r() * 0.02); sh.lineTo(s * (0.3 + r() * 0.4), s * (0.8 + r() * 0.6)); sh.closePath();
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: cols[i % 6], roughness: 0.15, metalness: 0.5, side: THREE.DoubleSide }));
    m.rotation.set(-Math.PI / 2 + (r() - 0.5) * 0.9, r() * 6.28, (r() - 0.5) * 0.5); m.userData.p = V3((r() - 0.5) * 0.85, 0.02, (r() - 0.5) * 1.05); m.userData.d = r(); g.add(m); }
  shadowAll(g); return g; }
export function makePaintCan(col) { const g = new THREE.Group(); const m = metal(0xc8ccd0, 0.35); box(g, 0.22, 0.24, 0.22, m, 0, -0.18, 0, 0.03); const lab = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.12, 0.225), sm(col, { roughness: 0.5 })); lab.position.y = -0.18; g.add(lab);
  box(g, 0.2, 0.02, 0.2, sm(col, { roughness: 0.3 }), 0, -0.05, 0); const h = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.007, 4, 12, Math.PI), metal(0x9aa0a8)); h.position.y = -0.06; g.add(h); shadowAll(g); return g; }
export function makePhone() { const g = new THREE.Group(); box(g, 0.08, 0.15, 0.015, sm(0x1a1a1e, { roughness: 0.3 }), 0, 0, 0); const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.13), new THREE.MeshBasicMaterial({ color: 0x6ad0ff, toneMapped: false })); scr.position.z = 0.009; g.add(scr); g.userData.scr = scr; return g; }
export function makeMug() { const g = new THREE.Group(); box(g, 0.1, 0.11, 0.1, sm(0xe8302a, { roughness: 0.4 }), 0, 0.055, 0, 0.02); box(g, 0.08, 0.01, 0.08, sm(0x6a3a1a), 0, 0.106, 0); box(g, 0.02, 0.06, 0.05, sm(0xe8302a), 0.06, 0.06, 0); for (let i = 0; i < 3; i++) box(g, 0.025, 0.025, 0.025, sm(0xffffff), -0.02 + i * 0.02, 0.115, (i - 1) * 0.015); shadowAll(g); return g; }
export function makeBoot(col = 0x3a2a22) { const g = new THREE.Group(); box(g, 0.2, 0.22, 0.2, sm(col, { roughness: 0.7 }), 0, 0.11, 0, 0.03); box(g, 0.2, 0.1, 0.32, sm(col, { roughness: 0.7 }), 0, 0.05, 0.06, 0.03); box(g, 0.21, 0.03, 0.33, sm(0x1a1a1a), 0, 0.015, 0.06); shadowAll(g); return g; }
// блочная шапка-бини (на head BlockyChar, без смещений)
export function makeBeanie(col, stripe = null) { const g = new THREE.Group(); const m = sm(col, { roughness: 0.8 }); const b = new THREE.Mesh(block(0.56, 0.22, 0.52, 0.07), m); b.position.set(0, 0.58, -0.005); g.add(b);
  const rim = new THREE.Mesh(block(0.575, 0.08, 0.535, 0.03), stripe ? sm(stripe, { roughness: 0.8 }) : m); rim.position.set(0, 0.49, -0.005); g.add(rim); shadowAll(g); return g; }
// полицейская машина (блочная)
export function makePoliceCar() { const g = new THREE.Group(); const w = sm(0xf4f4f4, { roughness: 0.35 }), b = sm(0x1d3a8a, { roughness: 0.35 }), gl = sm(0x2a3a4a, { roughness: 0.1, metalness: 0.4 });
  box(g, 3.6, 0.55, 1.6, w, 0, 0.55, 0, 0.12); box(g, 3.62, 0.18, 1.62, b, 0, 0.55, 0); box(g, 1.9, 0.5, 1.45, w, -0.2, 1.05, 0, 0.12); box(g, 1.8, 0.38, 1.47, gl, -0.2, 1.06, 0);
  for (const x of [-1.2, 1.2]) for (const z of [-0.78, 0.78]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.25, 16), sm(0x1a1a1a)); wh.rotation.x = Math.PI / 2; wh.position.set(x, 0.33, z); g.add(wh); }
  const lr = new THREE.Mesh(block(0.25, 0.14, 0.4, 0.04), new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false })), lb = new THREE.Mesh(block(0.25, 0.14, 0.4, 0.04), new THREE.MeshBasicMaterial({ color: 0x2a6aff, toneMapped: false }));
  lr.position.set(-0.2, 1.37, -0.25); lb.position.set(-0.2, 1.37, 0.25); g.add(lr, lb);
  const tex = canvasTex(512, 128, (c, W, H) => { c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, W, H); c.fillStyle = '#1d3a8a'; c.font = '800 80px Mont, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОЛИЦИЯ', W / 2, H / 2); });
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.4 })); lab.position.set(0.2, 0.62, 0.815); g.add(lab);
  shadowAll(g); g.userData = { lr, lb }; return g; }
export function makeSnowman() { const g = new THREE.Group(); const s = sm(0xf4f8ff, { roughness: 0.85 }); for (const [y, r] of [[0.35, 0.7], [0.95, 0.52], [1.42, 0.38]]) { const m = new THREE.Mesh(block(r, r, r, r * 0.22), s); m.position.y = y; g.add(m); }
  for (const x of [-0.07, 0.07]) box(g, 0.05, 0.05, 0.02, sm(0x111111), x, 1.48, 0.19); const nose = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.18, 4), sm(0xff7a1f)); nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.42, 0.27); g.add(nose);
  box(g, 0.3, 0.3, 0.3, sm(0x2a2a2a), 0, 1.72, 0); box(g, 0.42, 0.04, 0.42, sm(0x2a2a2a), 0, 1.59, 0); box(g, 0.56, 0.1, 0.56, sm(0xe8302a), 0, 1.18, 0); shadowAll(g); return g; }
