// Models for «Убежище от уроков» (стиль 4): квартира в разрезе — слева вентшахта дома и тайная комната, в стене — шкаф
// с задней стенкой-дверью на скрытых петлях, справа спальня со столом и горой учебников; этажи сверху и снизу, двор.
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, box, cyl, shadowAll } from './bus_models.js';
import * as TX from '../tex.js';
export { V3, sm, metal, box, cyl, shadowAll };

export const FL = 0.05;                         // верх пола
export const CEIL = 2.75;                       // потолок
export const ZB = -4.0;                         // задняя стена (внутренняя грань)
export const X = { shaft0: -4.0, shaft1: -3.4, sec0: -3.2, sec1: -0.9, part1: -0.7, bed1: 4.0 };
export const SHAFT_Z = -0.9;                    // глубина шахты (от среза)
export const DOOR = { x: 3.0, x1: 3.85 };       // дверь спальни в задней стене
export const WIN = { x0: 0.35, x1: 1.65, y0: 1.05, y1: 2.2 };
// шкаф у перегородки: корпус x −0.7..0, z −2.4..−0.8; проём/потайная дверь в задней стенке
export const WR = { x0: -0.7, x1: 0.02, z0: -2.4, z1: -0.8, y0: FL, y1: 2.3 };
export const HOLE = { z0: -2.12, z1: -1.08, y0: 0.2, y1: 1.95 };
export const GRILLE = { y: 2.38, z: -0.45 };

const paper = (c1, c2, seed, star = false) => canvasTex(512, 512, (c, W, H) => { c.fillStyle = c1; c.fillRect(0, 0, W, H); const r = rng(seed); c.fillStyle = c2;
  for (let y = 0; y < H; y += 64) for (let x = (y / 64) % 2 ? 32 : 0; x < W; x += 64) { c.save(); c.translate(x + 16, y + 16); if (star) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 4 : 10; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); } else { c.beginPath(); c.arc(0, 0, 7, 0, 7); c.fill(); } c.restore(); }
  for (let i = 0; i < 2000; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'; c.fillRect(r() * W, r() * H, 2, 2); } }, [3, 3]);

// ---------- дом: три этажа в разрезе, шахта, стены, двери, окна ----------
export function makeFlat() {
  const g = new THREE.Group();
  const bedP = new THREE.MeshStandardMaterial({ map: paper('#a8dcc4', '#cdeedd', 3, true), roughness: 0.9 });
  const conc = TX.concrete(3, '#8e8a82'); conc.map.repeat.set(1.5, 1.5); const secW = new THREE.MeshStandardMaterial({ map: conc.map, roughness: 0.95, color: 0xb8b4ac });
  const shaftM = new THREE.MeshStandardMaterial({ map: conc.map, roughness: 1, color: 0x8a8680 });
  const cut = sm(0xf2ece0, { roughness: 0.9 }); const brickT = TX.brick(4); brickT.map.repeat.set(3, 3); const outerB = new THREE.MeshStandardMaterial({ map: brickT.map, roughness: 0.9 });
  const lowP = new THREE.MeshStandardMaterial({ map: paper('#f0d8a8', '#e6c888', 5), roughness: 0.9 }); const upP = new THREE.MeshStandardMaterial({ map: paper('#c8d0f0', '#b0bce6', 7), roughness: 0.9 });
  const W = (x0, x1, y0, y1, z0, z1, mats) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mats); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const T = 0.22, XL = -4.4, XR = X.bed1 + 0.25, Y0 = -3.0, Y1 = 5.75;
  // [px, nx, py, ny, pz, nz]
  // перекрытия: низ (пол нашего этажа), потолок, крыша
  const pl = TX.planks(4); pl.map.repeat.set(1.6, 1.6); const parquet = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.75 });
  const slabCut = sm(0xd8d2c4, { roughness: 0.95 });
  W(XL, XR, -0.3, FL, ZB - T, 0, [slabCut, slabCut, parquet, sm(0xf4f2ec), slabCut, slabCut]);
  W(XL, XR, CEIL, CEIL + 0.25, ZB - T, 0, [slabCut, slabCut, parquet, sm(0xf8f6f0), slabCut, slabCut]);
  W(XL - 0.1, XR + 0.1, Y1, Y1 + 0.25, ZB - T - 0.1, 0, [slabCut, slabCut, sm(0x6a6e78), sm(0xf8f6f0), slabCut, slabCut]);
  for (const [x0, x1] of [[XL - 0.1, XR + 0.1]]) { W(x0, x0 + 0.15, Y1 + 0.25, Y1 + 0.6, ZB - T - 0.1, 0, sm(0xd8d2c4)); W(x1 - 0.15, x1, Y1 + 0.25, Y1 + 0.6, ZB - T - 0.1, 0, sm(0xd8d2c4)); }
  // фундамент
  W(XL - 0.2, XR + 0.2, Y0 - 0.35, Y0 + 0.05, ZB - T - 0.2, 0, [slabCut, slabCut, sm(0xc8b896), slabCut, slabCut, slabCut]);
  // наружные стены
  W(XL, X.shaft0, Y0, Y1, ZB - T, 0, [cut, outerB, cut, cut, cut, outerB]);
  W(X.bed1, XR, Y0, Y1, ZB - T, 0, [outerB, cut, cut, cut, cut, outerB]);
  // шахта: глухой массив за шахтой, стенка шахта/комната с отверстием под решётку
  W(X.shaft0, X.sec0, Y0, Y1, ZB - T, SHAFT_Z, [cut, cut, cut, cut, shaftM, cut]);
  const SC0 = X.shaft1, SC1 = X.sec0, gy0 = GRILLE.y - 0.17, gy1 = GRILLE.y + 0.17, gz0 = GRILLE.z - 0.2, gz1 = GRILLE.z + 0.2;
  W(SC0, SC1, Y0, gy0, SHAFT_Z, 0, [secW, shaftM, cut, cut, cut, cut]); W(SC0, SC1, gy1, Y1, SHAFT_Z, 0, [secW, shaftM, cut, cut, cut, cut]);
  W(SC0, SC1, gy0, gy1, SHAFT_Z, gz0, [secW, shaftM, cut, cut, cut, cut]); W(SC0, SC1, gy0, gy1, gz1, 0, [secW, shaftM, cut, cut, cut, cut]);
  // задние стены нашего этажа
  W(X.sec0, X.sec1, FL, CEIL, ZB - T, ZB, [cut, cut, cut, cut, secW, outerB]);
  W(X.sec1, X.part1, FL, CEIL, ZB - T, ZB, [cut, cut, cut, cut, cut, outerB]);
  const back = (x0, x1, y0, y1) => W(x0, x1, y0, y1, ZB - T, ZB, [cut, cut, cut, cut, bedP, outerB]);
  back(X.part1, WIN.x0, FL, CEIL); back(WIN.x0, WIN.x1, FL, WIN.y0); back(WIN.x0, WIN.x1, WIN.y1, CEIL); back(WIN.x1, DOOR.x, FL, CEIL); back(DOOR.x, DOOR.x1, 2.18, CEIL); back(DOOR.x1, X.bed1, FL, CEIL);
  // перегородка спальня / тайная комната — с проёмом за шкафом (его закрывает потайная дверь)
  const PX0 = X.sec1, PX1 = X.part1; const part = (z0, z1, y0, y1) => W(PX0, PX1, y0, y1, z0, z1, [bedP, secW, cut, cut, cut, cut]);
  part(ZB, HOLE.z0, FL, CEIL); part(HOLE.z1, 0, FL, CEIL); part(HOLE.z0, HOLE.z1, FL, HOLE.y0); part(HOLE.z0, HOLE.z1, HOLE.y1, CEIL);
  // этаж снизу и сверху (соседи): стены, перегородки, немного мебели и свет
  W(X.sec0, X.bed1, Y0 + 0.05, -0.3, ZB - T, ZB, [cut, cut, cut, cut, lowP, outerB]);
  W(X.sec0, X.bed1, CEIL + 0.25, Y1, ZB - T, ZB, [cut, cut, cut, cut, upP, outerB]);
  W(0.4, 0.6, Y0 + 0.05, -0.3, ZB, 0, [lowP, lowP, cut, cut, cut, cut]); W(1.2, 1.4, CEIL + 0.25, Y1, ZB, 0, [upP, upP, cut, cut, cut, cut]);
  const fl2 = TX.planks(5, ['#b0805a', '#a0704a', '#bc8c64', '#946840']); fl2.map.repeat.set(2, 2); const fl2M = new THREE.MeshStandardMaterial({ map: fl2.map, roughness: 0.8 });
  W(X.sec0, X.bed1, Y0 + 0.05, Y0 + 0.08, ZB, 0, [fl2M, fl2M, fl2M, fl2M, fl2M, fl2M]);
  { // соседи снизу: диван, торшер, ТВ; сверху: стол, лампа, растение, кровать
    const sofa = new THREE.Group(); box(sofa, 1.7, 0.42, 0.8, sm(0x5a7ad8), 0, 0.25, 0); box(sofa, 1.7, 0.5, 0.2, sm(0x4a6ac8), 0, 0.6, -0.32); for (const s of [-1, 1]) box(sofa, 0.18, 0.55, 0.8, sm(0x4a6ac8), s * 0.85, 0.32, 0); sofa.position.set(-1.6, Y0 + 0.08, -3.4); g.add(sofa);
    const fl = new THREE.Group(); cyl(fl, 0.02, 0.02, 1.4, sm(0x333333), 0, 0.7, 0, 8); cyl(fl, 0.12, 0.22, 0.25, sm(0xf4e0b0, { emissive: 0xffd080, emissiveIntensity: 0.5 }), 0, 1.45, 0, 16); fl.position.set(-2.8, Y0 + 0.08, -3.5); g.add(fl);
    const tv = new THREE.Group(); box(tv, 0.9, 0.42, 0.4, sm(0x6a4a2a), 0, 0.21, 0); box(tv, 1.1, 0.62, 0.05, sm(0x111111), 0, 0.85, 0); tv.position.set(2.4, Y0 + 0.08, -3.7); g.add(tv);
    const tb = new THREE.Group(); box(tb, 1.2, 0.05, 0.7, sm(0xc8884a), 0, 0.76, 0); for (const [x, z] of [[-0.55, -0.3], [0.55, -0.3], [-0.55, 0.3], [0.55, 0.3]]) box(tb, 0.05, 0.76, 0.05, sm(0x8a5a2a), x, 0.38, z); tb.position.set(-1.8, CEIL + 0.25, -3.0); g.add(tb);
    const pot = new THREE.Group(); box(pot, 0.3, 0.3, 0.3, sm(0xc86a3a), 0, 0.15, 0); const lf = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), sm(0x4f8a3a)); lf.position.y = 0.55; pot.add(lf); pot.position.set(0.7, CEIL + 0.25, -3.6); g.add(pot);
    const bd = new THREE.Group(); box(bd, 1.9, 0.4, 1.1, sm(0x8a5a32), 0, 0.2, 0); box(bd, 1.8, 0.16, 1.0, sm(0xf0f0f0), 0, 0.48, 0); box(bd, 1.2, 0.1, 1.04, sm(0xe85a7a), 0.3, 0.58, 0); bd.position.set(2.7, CEIL + 0.25, -3.3); g.add(bd);
  }
  // окна: спальня (задняя стена), соседи, торцы
  const sky = (w, h) => new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (c, cw, ch) => { const gr = c.createLinearGradient(0, 0, 0, ch); gr.addColorStop(0, '#4aa4ff'); gr.addColorStop(1, '#cfefff'); c.fillStyle = gr; c.fillRect(0, 0, cw, ch); c.fillStyle = '#7a8ca8'; for (let i = 0; i < 5; i++) c.fillRect(i * 28, ch * (0.55 + hash(i) * 0.2), 22, ch); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(cw * 0.3, ch * 0.25, 24, 9, 0, 0, 7); c.fill(); }) });
  const win = (x0, x1, y0, y1) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), sky()); s.position.set((x0 + x1) / 2, (y0 + y1) / 2, ZB - T - 0.01); g.add(s); const fr = sm(0xffffff, { roughness: 0.5 });
    for (const x of [x0, (x0 + x1) / 2, x1]) box(g, 0.06, y1 - y0, T + 0.04, fr, x, (y0 + y1) / 2, ZB - T / 2);
    for (const y of [y0, y1]) box(g, x1 - x0 + 0.06, 0.06, T + 0.04, fr, (x0 + x1) / 2, y, ZB - T / 2);
    box(g, x1 - x0 + 0.2, 0.05, 0.2, fr, (x0 + x1) / 2, y0 - 0.02, ZB + 0.07); };
  win(WIN.x0, WIN.x1, WIN.y0, WIN.y1);
  // плинтусы
  for (const [x0, x1] of [[X.part1, DOOR.x - 0.06], [DOOR.x1 + 0.06, X.bed1]]) box(g, x1 - x0, 0.1, 0.03, sm(0xf4f0e8), (x0 + x1) / 2, FL + 0.05, ZB + 0.015);
  // дверь спальни (полотно на петле у x, открывается внутрь)
  const piv = new THREE.Group(); piv.position.set(DOOR.x, FL, ZB + 0.02); g.add(piv); const dm = sm(0xc8884a, { roughness: 0.55 });
  box(piv, DOOR.x1 - DOOR.x - 0.02, 2.08, 0.05, dm, (DOOR.x1 - DOOR.x) / 2, 1.04, 0); for (const y of [0.55, 1.45]) box(piv, DOOR.x1 - DOOR.x - 0.2, 0.6, 0.02, sm(0xb07440), (DOOR.x1 - DOOR.x) / 2, y, 0.03);
  const kn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), metal(0xd8b040)); kn.position.set(DOOR.x1 - DOOR.x - 0.12, 1.0, 0.06); piv.add(kn);
  for (const x of [DOOR.x - 0.05, DOOR.x1 + 0.05]) box(g, 0.08, 2.15, 0.06, sm(0xf4f0e8), x, 2.15 / 2 + FL, ZB + 0.01); box(g, DOOR.x1 - DOOR.x + 0.18, 0.08, 0.06, sm(0xf4f0e8), (DOOR.x + DOOR.x1) / 2, 2.2, ZB + 0.01);
  // коридор за дверью
  box(g, 2.2, 2.4, 0.05, sm(0xd8c8a8), (DOOR.x + DOOR.x1) / 2, 1.2, ZB - T - 1.3); for (const x of [DOOR.x - 0.6, DOOR.x1 + 0.6]) box(g, 0.05, 2.4, 1.3, sm(0xd8c8a8), x, 1.2, ZB - T - 0.65); box(g, 2.2, 0.05, 1.3, sm(0x8a6a4a), (DOOR.x + DOOR.x1) / 2, FL - 0.02, ZB - T - 0.65);
  // плафоны (люстры) и розетки
  const lamp = (x, y) => { cyl(g, 0.006, 0.006, 0.3, sm(0x222222), x, y - 0.15, -2.0, 4); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.26, 0.2, 16, 1, true), sm(0xf4f0e0, { side: THREE.DoubleSide, emissive: 0xffe0a0, emissiveIntensity: 0.35 })); sh.position.set(x, y - 0.38, -2.0); g.add(sh); };
  lamp(1.9, CEIL); lamp(-1.6, -0.3); lamp(1.6, Y1);
  // шахта: скобы-лестница внутри, тёмный низ
  for (let y = Y0 + 0.4; y < Y1 - 0.2; y += 0.35) box(g, 0.32, 0.03, 0.03, metal(0x7a7e84), (X.shaft0 + X.shaft1) / 2, y, SHAFT_Z + 0.08);
  // решётка вентиляции в стене шахта/комната (со стороны комнаты)
  const gr = new THREE.Group(); box(gr, 0.03, 0.4, 0.44, metal(0xd0d4d8, 0.4), 0, 0, 0); for (let i = 0; i < 5; i++) box(gr, 0.035, 0.035, 0.36, metal(0x6a7078), 0.002, -0.14 + i * 0.07, 0); gr.position.set(X.sec0 + 0.02, GRILLE.y, GRILLE.z); g.add(gr);
  shadowAll(g); return g;
}

// ---------- двор вокруг дома ----------
export function makeYard(G, makeBlockyTree, makeBlockyBush) {
  const tGrass = TX.grass(8); const grassM = new THREE.MeshStandardMaterial({ map: tGrass.map, roughness: 0.9 });
  const g = new THREE.PlaneGeometry(600, 600); g.rotateX(-Math.PI / 2); g.translate(0, -3.0, -300 + 6); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3);
  const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; G.add(m);
  for (const [x, z, h, s] of [[-7.5, -2.5, 6.5, 2], [-10.5, -6.5, 7.3, 4], [-8.0, -11.5, 6.5, 6], [-13.0, -2.6, 7.0, 7], [7.5, -2.0, 6.8, 3], [10.5, -6.0, 7.5, 5], [8.6, -11.0, 7.0, 8], [2.0, -12.5, 7.5, 9], [-3.0, -13.0, 7.0, 10], [14.5, -2.8, 6.5, 11]]) { const tr = makeBlockyTree(h, s, 0x3f7a2e); tr.position.set(x, -3.0, z); G.add(tr); }
  for (const [x, z, s, sd] of [[-6.0, -1.2, 1.0, 11], [5.8, -1.4, 1.1, 13], [-9.0, -1.0, 0.9, 15], [9.8, -1.2, 0.9, 12]]) { const b = makeBlockyBush(sd, s); b.position.set(x, -3.0, z); G.add(b); }
  // соседние дома вдали
  const r = rng(17); for (let i = 0; i < 9; i++) { const w = 4 + r() * 4, h = 8 + r() * 14; const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 5), sm([0xe8d6b8, 0xd8c0a0, 0xc8d4e0, 0xf0e2c8][i % 4], { roughness: 0.9 })); b.position.set(-34 + i * 8.5, -3 + h / 2, -30 - r() * 12); b.castShadow = false; G.add(b);
    const wm = sm(0x6a8ab8, { roughness: 0.3 }); for (let yy = 1.5; yy < h - 1; yy += 2.2) for (let xx = -w / 2 + 0.8; xx < w / 2 - 0.5; xx += 1.3) box(G, 0.7, 1.0, 0.05, wm, b.position.x + xx, -3 + yy, b.position.z + 2.53); }
}

// ---------- шкаф ----------
const fabric = (col, seed) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.75 });
export function makeWardrobe() {
  const g = new THREE.Group(); const W = WR; const wood = sm(0xe8c89a, { roughness: 0.55 }), woodD = sm(0xd0aa7a, { roughness: 0.6 }), inner = sm(0xf0dcb8, { roughness: 0.7 });
  const B = (x0, x1, y0, y1, z0, z1, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const th = 0.03;
  B(W.x0, W.x1, W.y1 - th, W.y1, W.z0, W.z1, wood); B(W.x0, W.x1, W.y0, W.y0 + 0.08, W.z0, W.z1, woodD);   // верх, цоколь
  B(W.x0, W.x1, W.y0, W.y1, W.z0, W.z0 + th, wood);                                                    // дальняя боковина
  const side = B(W.x0, W.x1, W.y0, W.y1, W.z1 - th, W.z1, wood);                                        // ближняя боковина (срез — скрывается)
  // задняя стенка = рамка вокруг потайной двери (сама дверь — отдельный объект)
  const bx0 = W.x0, bx1 = W.x0 + 0.02; const bk = [inner, inner, inner, inner, inner, inner];
  B(bx0, bx1, W.y0, HOLE.y0, W.z0, W.z1, inner); B(bx0, bx1, HOLE.y1, W.y1, W.z0, W.z1, inner); B(bx0, bx1, HOLE.y0, HOLE.y1, W.z0, HOLE.z0, inner); B(bx0, bx1, HOLE.y0, HOLE.y1, HOLE.z1, W.z1, inner);
  // полка сверху с коробками, штанга
  B(W.x0 + 0.02, W.x1 - 0.03, 1.98, 2.01, W.z0 + th, W.z1 - th, wood);
  const boxes = new THREE.Group(); g.add(boxes); for (const [z, c, h] of [[-2.2, 0xd8302a, 0.2], [-1.85, 0x3a8ae8, 0.24], [-1.45, 0xffb21f, 0.18], [-1.1, 0x7ac83a, 0.22]]) box(boxes, 0.42, h, 0.3, sm(c), -0.33, 2.01 + h / 2, z);
  const rod = cyl(g, 0.015, 0.015, W.z1 - W.z0 - 0.06, metal(0xc8ccd0, 0.3), -0.33, 1.86, (W.z0 + W.z1) / 2, 10); rod.rotation.x = Math.PI / 2;
  // двери на петлях (по краям z0 и z1), открываются наружу (+x)
  const doors = []; const DW = (W.z1 - W.z0) / 2;
  for (const s of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(W.x1, 0, s < 0 ? W.z0 : W.z1); g.add(piv);
    const d = new THREE.Group(); piv.add(d); const L = s < 0 ? 1 : -1;  // дверь тянется от петли к середине
    box(d, 0.03, W.y1 - W.y0 - 0.12, DW - 0.01, wood, 0.015, (W.y0 + W.y1) / 2 + 0.03, L * DW / 2);
    for (const y of [0.6, 1.6]) box(d, 0.012, 0.7, DW - 0.16, woodD, 0.034, y, L * DW / 2);
    box(d, 0.03, 0.22, 0.03, metal(0xc8b060, 0.3), 0.05, 1.2, L * (DW - 0.08));
    doors.push({ piv, s }); }
  // вешалки с одеждой (сдвигаются вдоль штанги)
  const clothes = []; const cols = [0xe8502a, 0x3a7ad8, 0xffd21f, 0x7a3ad8, 0x2aa87a, 0xf4f4f4, 0xe85aa8, 0x2c4a78, 0xff8a3a];
  cols.forEach((c, i) => { const h = new THREE.Group(); const hook = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 12, Math.PI * 1.3), metal(0xb8bcc0)); hook.position.y = 0.03; h.add(hook);
    box(h, 0.42, 0.025, 0.02, sm(0x8a5a32), 0, -0.02, 0);                                                 // плечики
    const long = i % 3 === 1; const len = long ? 0.95 : 0.62; const m = fabric(c);
    box(h, 0.44, len, 0.09, m, 0, -0.04 - len / 2, 0); for (const sd of [-1, 1]) { const sl = box(h, 0.12, len * 0.62, 0.085, m, sd * 0.25, -0.1 - len * 0.31, 0); sl.rotation.z = sd * 0.18; }
    box(h, 0.14, 0.04, 0.095, sm(new THREE.Color(c).multiplyScalar(0.75).getHex()), 0, -0.07, 0);           // воротник
    h.position.set(-0.33, 1.84, 0); g.add(h); clothes.push(h); });
  // обувь и коробка внизу
  const shoes = new THREE.Group(); g.add(shoes); for (const [z, c] of [[-2.25, 0x333333], [-1.95, 0xe8302a], [-0.95, 0xf4f4f4]]) for (const d of [-0.06, 0.06]) box(shoes, 0.26, 0.09, 0.1, sm(c), -0.3, FL + 0.125, z + d);
  shadowAll(g); g.userData = { side, doors, clothes, boxes, shoes };
  return g;
}
// расставить вешалки: k = 0 — плотно по центру (закрывают стенку), 1 — раздвинуты к боковинам
export function layoutClothes(clothes, k, t = 0) {
  const n = clothes.length, z0 = WR.z0 + 0.12, z1 = WR.z1 - 0.12, zc = -1.6;
  clothes.forEach((h, i) => { const u = i / (n - 1); const closed = zc + (u - 0.5) * 1.0; const left = i < n / 2; const open = left ? z0 + i * 0.07 : z1 - (n - 1 - i) * 0.07;
    h.position.z = closed + (open - closed) * k; h.rotation.x = Math.sin(t * 9 + i) * 0.06 * Math.sin(Math.PI * Math.min(1, Math.max(0, k))) ; });
}

// ---------- потайная дверь: кусок перегородки + задняя стенка шкафа; петли со стороны тайной комнаты ----------
export function makeSecretDoor() {
  const g = new THREE.Group(); const inner = sm(0xf0dcb8, { roughness: 0.7 }); const conc = TX.concrete(3, '#8e8a82'); conc.map.repeat.set(0.6, 0.6);
  const secW = new THREE.MeshStandardMaterial({ map: conc.map, roughness: 0.95, color: 0xb8b4ac }); const cutM = sm(0xe8d8b8, { roughness: 0.9 });
  const piv = new THREE.Group(); piv.position.set(X.sec1, 0, HOLE.z0); g.add(piv);    // ось петель: дальний край проёма, сторона комнаты
  const pan = new THREE.Group(); piv.add(pan);
  const w = X.part1 + 0.02 - X.sec1, d = HOLE.z1 - HOLE.z0 - 0.008, h = HOLE.y1 - HOLE.y0 - 0.008;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [inner, secW, cutM, cutM, cutM, cutM]); m.position.set(w / 2, (HOLE.y0 + HOLE.y1) / 2, d / 2 + 0.004); m.castShadow = m.receiveShadow = true; pan.add(m);
  // ручка-скоба со стороны комнаты, скрытые петли (на торце у оси)
  const hinges = new THREE.Group(); piv.add(hinges);
  for (const y of [0.45, 1.7]) { cyl(hinges, 0.022, 0.022, 0.16, metal(0x4a5058, 0.4), -0.01, y, 0.0, 10); box(hinges, 0.012, 0.12, 0.09, metal(0x6a7078, 0.35), -0.012, y, 0.05); }
  const handle = new THREE.Group(); box(handle, 0.04, 0.03, 0.03, metal(0xc8ccd0), -0.02, 0, -0.06); box(handle, 0.04, 0.03, 0.03, metal(0xc8ccd0), -0.02, 0, 0.06); box(handle, 0.03, 0.03, 0.15, metal(0xc8ccd0), -0.045, 0, 0); handle.position.set(0, 1.05, d - 0.15); pan.add(handle);
  // линия реза (растёт по периметру) — на стороне комнаты
  const cutLine = []; const ln = new THREE.MeshBasicMaterial({ color: 0xffe2a0, toneMapped: false }); // щель реза светится — из спальни бьёт свет
  const P = [[0.0, 0], [0, 1], [1, 1], [1, 0], [0, 0]]; // в долях (z, y) проёма
  for (let i = 0; i < 4; i++) { const a = P[i], b = P[i + 1]; const seg = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), ln); g.add(seg); cutLine.push({ seg, a, b }); }
  shadowAll(g); g.userData = { piv, pan, hinges, handle, cutLine, cutMesh: m }; return g;
}
// точка периметра реза по доле u (0..1): мировые координаты на поверхности стены со стороны комнаты
export function cutPoint(u) { const P = [[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]]; const k = Math.min(3.999, Math.max(0, u * 4)); const i = Math.floor(k), f = k - i; const a = P[i], b = P[i + 1];
  const zz = a[0] + (b[0] - a[0]) * f, yy = a[1] + (b[1] - a[1]) * f; return V3(X.sec1 - 0.005, HOLE.y0 + yy * (HOLE.y1 - HOLE.y0), HOLE.z0 + zz * (HOLE.z1 - HOLE.z0)); }

// ---------- спальня: стол, стул, лампа, учебники, кровать, полка ----------
const BOOKS = [['АЛГЕБРА', '#e8302a'], ['ФИЗИКА', '#3a7ad8'], ['ХИМИЯ', '#2aa87a'], ['ИСТОРИЯ', '#c88a2a'], ['ГЕОМЕТРИЯ', '#7a3ad8'], ['РУССКИЙ', '#e85aa8'], ['БИОЛОГИЯ', '#5ab83a'], ['АНГЛИЙСКИЙ', '#2a4a8a'], ['ЛИТЕРАТУРА', '#d8502a'], ['ГЕОГРАФИЯ', '#2a98c8']];
export function bookMesh(i, w = 0.42, h = 0.07, d = 0.3) {
  const [name, col] = BOOKS[i % BOOKS.length];
  const spine = canvasTex(512, 80, (c, W, H) => { c.fillStyle = col; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(0, 8, W, 5); c.fillRect(0, H - 13, W, 5); c.fillStyle = '#fff'; c.font = '800 44px Mont, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, W / 2, H / 2 + 2); });
  const cov = sm(col, { roughness: 0.6 }), pages = sm(0xf8f4e8, { roughness: 0.9 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [pages, cov, cov, cov, new THREE.MeshStandardMaterial({ map: spine, roughness: 0.6 }), pages]); m.castShadow = m.receiveShadow = true; return m;
}
export const DESK = { x: 1.0, z: -2.75, top: 0.78 };
export function makeBedroom() {
  const g = new THREE.Group(); const D = DESK;
  const desk = new THREE.Group(); box(desk, 1.5, 0.05, 0.7, sm(0xf4f0e8), 0, D.top - 0.025, 0); for (const x of [-0.7, 0.7]) box(desk, 0.05, D.top - 0.05, 0.64, sm(0xd8d4cc), x, (D.top - 0.05) / 2, 0); box(desk, 1.36, 0.1, 0.03, sm(0xd8d4cc), 0, D.top - 0.1, -0.3); // узкая царга: колени сидящего проходят под ней
  // лампа на столе
  const lp = new THREE.Group(); box(lp, 0.16, 0.03, 0.16, sm(0x2a8ae8), 0, 0.015, 0); const a = box(lp, 0.03, 0.4, 0.03, sm(0x2a8ae8), 0, 0.2, 0); a.rotation.z = 0.2; box(lp, 0.16, 0.1, 0.12, sm(0x2a8ae8), -0.08, 0.42, 0); lp.position.set(-0.58, D.top, -0.15); desk.add(lp);
  // тетрадь и ручка, глобус
  box(desk, 0.36, 0.012, 0.26, sm(0xffffff), 0.35, D.top + 0.006, 0.08); box(desk, 0.14, 0.012, 0.012, sm(0x2a4ad8), 0.42, D.top + 0.018, 0.1);
  const glob = new THREE.Group(); cyl(glob, 0.07, 0.09, 0.03, sm(0x333333), 0, 0.015, 0, 12); const sp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), sm(0x3a8ae8)); sp.position.y = 0.2; glob.add(sp); glob.position.set(0.6, D.top, -0.2); desk.add(glob);
  desk.position.set(D.x, FL, D.z); g.add(desk);
  const chair = new THREE.Group(); box(chair, 0.46, 0.06, 0.44, sm(0xe8402a), 0, 0.46, 0); box(chair, 0.46, 0.5, 0.05, sm(0xe8402a), 0, 0.75, -0.21); for (const [x, z] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) box(chair, 0.04, 0.44, 0.04, sm(0x333333), x, 0.22, z);
  chair.position.set(D.x, FL, D.z - 0.62); g.add(chair);
  // кровать у правой стены, полка с игрушками над ней, ковёр
  const bed = new THREE.Group(); box(bed, 1.0, 0.3, 1.9, sm(0x8a5a32), 0, 0.2, 0); box(bed, 0.94, 0.16, 1.84, sm(0xf4f4f4), 0, 0.42, 0); box(bed, 0.96, 0.1, 1.3, sm(0xffb21f), 0, 0.53, 0.28); box(bed, 0.62, 0.12, 0.4, sm(0xffffff), 0, 0.56, -0.68); box(bed, 1.0, 0.8, 0.08, sm(0x7a4a22), 0, 0.4, -0.95);
  bed.position.set(3.45, FL, -1.9); g.add(bed);
  const shelf = new THREE.Group(); box(shelf, 0.3, 0.04, 1.2, sm(0xa06a3a), 0, 0, 0); for (let i = 0; i < 4; i++) { const b = bookMesh(i + 4, 0.26, 0.05, 0.2); b.rotation.set(0, Math.PI / 2, Math.PI / 2); b.position.set(0, 0.15, -0.45 + i * 0.07); shelf.add(b); } const cube = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), sm(0x3ac86a)); cube.position.set(0, 0.1, 0.3); shelf.add(cube);
  shelf.position.set(X.bed1 - 0.16, 1.55, -1.9); g.add(shelf);
  const rugT = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#3a6ad8'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ffd21f'; c.lineWidth = 10; c.strokeRect(14, 14, W - 28, H - 28); c.fillStyle = '#ffffff'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(50 + i * 40, H / 2, 10, 0, 7); c.fill(); } });
  const rug = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.015, 1.2), new THREE.MeshStandardMaterial({ map: rugT, roughness: 0.95 })); rug.position.set(1.4, FL + 0.008, -1.3); rug.receiveShadow = true; g.add(rug);
  // плакат
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8), new THREE.MeshStandardMaterial({ map: canvasTex(240, 320, (c, W, H) => { c.fillStyle = '#ff8a3a'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.beginPath(); c.arc(W / 2, H * 0.4, 60, 0, 7); c.fill(); c.fillStyle = '#111'; c.font = '800 40px Mont, sans-serif'; c.textAlign = 'center'; c.fillText('5+', W / 2, H * 0.44); c.strokeStyle = '#fff'; c.lineWidth = 10; c.strokeRect(5, 5, W - 10, H - 10); }) }));
  poster.position.set(2.35, 1.65, ZB + 0.01); g.add(poster);
  shadowAll(g); poster.castShadow = false; g.userData = { desk, chair }; return g;
}
// гора учебников
export function makeBookStack(n = 12) { const g = new THREE.Group(); const books = []; let y = 0; for (let i = 0; i < n; i++) { const h = 0.06 + hash(i * 3.1) * 0.04; const b = bookMesh(i, 0.36 + hash(i) * 0.12, h, 0.27 + hash(i * 2) * 0.06); b.position.set((hash(i * 5) - 0.5) * 0.06, y + h / 2, 0); b.rotation.y = (hash(i * 7) - 0.5) * 0.25; g.add(b); books.push({ b, y0: y + h / 2 }); y += h; } g.userData = { books, H: y }; return g; }

// ---------- тайная комната: подсветка, уют, монитор с игрой, тревожная лампа, вентиляция ----------
export function gameTex() { // блочная игра-полоса препятствий (без логотипов), рисуется каждый кадр
  const c = document.createElement('canvas'); c.width = 384; c.height = 240; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.userData = { draw(time, on) { const g = c.getContext('2d'), W = c.width, H = c.height;
    if (!on) { g.fillStyle = '#0a0c10'; g.fillRect(0, 0, W, H); t.needsUpdate = true; return; }
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#5ab4ff'); sky.addColorStop(1, '#d8f2ff'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,0.9)'; for (let i = 0; i < 4; i++) { const cx = ((i * 120 - time * 12) % (W + 120) + W + 120) % (W + 120) - 60; g.fillRect(cx, 24 + (i % 2) * 20, 60, 16); g.fillRect(cx + 12, 14 + (i % 2) * 20, 36, 12); }
    const cols = ['#ff4a4a', '#ffd21f', '#4ad86a', '#4aa4ff', '#ff7ad8']; const sp = 90, off = (time * 60) % sp;
    for (let i = -1; i < 6; i++) { const x = i * sp - off, y = 150 + Math.sin(i * 1.7 + Math.floor((time * 60) / sp) * 1.7) * 26; const col = cols[((i + Math.floor((time * 60) / sp)) % 5 + 5) % 5];
      g.fillStyle = col; g.fillRect(x, y, 60, 18); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, y + 14, 60, 4); }
    // лава внизу
    g.fillStyle = '#ff5a1a'; g.fillRect(0, H - 22, W, 22); g.fillStyle = '#ffb21f'; for (let i = 0; i < 12; i++) g.fillRect(((i * 37 + time * 30) % W), H - 22 + Math.sin(time * 5 + i) * 3, 14, 5);
    // блочный герой прыгает
    const ph = (time * 60 % sp) / sp; const hy = 150 - 30 - Math.sin(ph * Math.PI) * 46; const hx = 120;
    g.fillStyle = '#2a4a8a'; g.fillRect(hx - 7, hy + 18, 6, 14); g.fillRect(hx + 1, hy + 18, 6, 14); g.fillStyle = '#3a7ae8'; g.fillRect(hx - 9, hy, 18, 20); g.fillStyle = '#f2c49b'; g.fillRect(hx - 8, hy - 16, 16, 16); g.fillStyle = '#111'; g.fillRect(hx - 4, hy - 11, 3, 4); g.fillRect(hx + 2, hy - 11, 3, 4);
    // монетки и счёт
    g.fillStyle = '#ffd21f'; for (let i = 0; i < 4; i++) { const x = ((i * 95 + 60 - time * 60) % (W + 40) + W + 40) % (W + 40) - 20; g.beginPath(); g.arc(x, 112, 7, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(8, 8, 104, 26); g.fillStyle = '#fff'; g.font = '800 18px Mont, sans-serif'; g.fillText('★ ' + (120 + Math.floor(time * 7)), 16, 28);
    t.needsUpdate = true; } };
  return t;
}
export function makeSecretRoom() {
  const g = new THREE.Group(); const x0 = X.sec0, x1 = X.sec1;
  // подсветка: светящиеся ленты (растут по длине), сначала выключены
  const leds = []; const ledMat = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
  const strip = (a, b, c) => { const len = a.distanceTo(b); const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.035, 0.035), ledMat(c)); const grp = new THREE.Group(); grp.position.copy(a); const dir = b.clone().sub(a).normalize(); grp.quaternion.setFromUnitVectors(V3(1, 0, 0), dir); m.position.x = len / 2; grp.add(m); g.add(grp); leds.push({ grp, m, len }); };
  const yT = CEIL - 0.06;
  strip(V3(x0 + 0.05, yT, ZB + 0.05), V3(x1 - 0.05, yT, ZB + 0.05), 0xff3ad8);             // потолок у задней стены
  strip(V3(x0 + 0.04, yT, -0.05), V3(x0 + 0.04, yT, ZB + 0.06), 0x3ae8ff);                  // потолок у левой стены
  strip(V3(x1 - 0.04, yT, ZB + 0.06), V3(x1 - 0.04, yT, -0.05), 0x3ae8ff);                  // над перегородкой
  strip(V3(x0 + 0.05, FL + 0.08, ZB + 0.04), V3(x1 - 0.05, FL + 0.08, ZB + 0.04), 0x7a5aff); // у пола
  strip(V3(x0 + 0.05, FL + 0.08, ZB + 0.04), V3(x0 + 0.05, yT, ZB + 0.04), 0xff3ad8);         // угол
  strip(V3(x1 - 0.05, FL + 0.08, ZB + 0.04), V3(x1 - 0.05, yT, ZB + 0.04), 0xff3ad8);         // угол
  // уют (каждый предмет «выпрыгивает» в свою секунду)
  const cozy = [];
  const rug = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.016, 1.7), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#2a2a5a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#3ae8ff'; c.lineWidth = 8; c.strokeRect(14, 14, W - 28, H - 28); for (let i = 0; i < 4; i++) { c.strokeStyle = i % 2 ? '#ff3ad8' : '#7a5aff'; c.lineWidth = 6; c.beginPath(); c.moveTo(34, 60 + i * 44); c.lineTo(W - 34, 60 + i * 44); c.stroke(); } }), roughness: 0.95 }));
  rug.position.set(-2.05, FL + 0.009, -1.9); rug.receiveShadow = true; g.add(rug); cozy.push(rug);
  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), sm(0xe8402a, { roughness: 0.7 })); bag.scale.set(1.15, 0.6, 1.05); const bagG = new THREE.Group(); bag.position.y = 0.3; bagG.add(bag); bagG.position.set(-1.95, FL, -2.75); g.add(bagG); cozy.push(bagG);
  // столик + монитор (экран к креслу и камере)
  const tv = new THREE.Group(); box(tv, 0.9, 0.05, 0.5, sm(0x2a2a30), 0, 0.62, 0); for (const [x, z] of [[-0.4, -0.2], [0.4, -0.2], [-0.4, 0.2], [0.4, 0.2]]) box(tv, 0.04, 0.6, 0.04, sm(0x1a1a1e), x, 0.3, z);
  const gt = gameTex(); const scr = new THREE.MeshStandardMaterial({ map: gt, emissive: 0xffffff, emissiveMap: gt, emissiveIntensity: 1.0, roughness: 0.3 });
  const mon = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.54, 0.04), [sm(0x111111), sm(0x111111), sm(0x111111), sm(0x111111), scr, sm(0x111111)]); mon.position.set(0, 1.0, -0.05); tv.add(mon); box(tv, 0.05, 0.18, 0.05, sm(0x111111), 0, 0.72, -0.08); box(tv, 0.22, 0.02, 0.14, sm(0x111111), 0, 0.655, -0.08);
  for (const s of [-1, 1]) { const sp = box(tv, 0.1, 0.2, 0.1, sm(0x1a1a1e), s * 0.56, 0.75, -0.05); const cone = new THREE.Mesh(new THREE.CircleGeometry(0.03, 12), sm(0x444444)); cone.position.set(s * 0.56, 0.77, 0.001); tv.add(cone); }
  tv.position.set(-2.75, FL, -2.3); tv.rotation.y = 1.2; g.add(tv); cozy.push(tv);
  // мини-холодильник с газировкой, растение, гирлянда-плакат «ПОДПИШИСЬ», полка с чипсами
  const fr = new THREE.Group(); box(fr, 0.5, 0.62, 0.48, sm(0xf4f4f6, { roughness: 0.35 }), 0, 0.31, 0); box(fr, 0.03, 0.22, 0.03, metal(0xc8ccd0), 0.18, 0.42, 0.25); const can = new THREE.Group(); cyl(can, 0.04, 0.04, 0.13, sm(0xe8302a), 0, 0.065, 0, 12); can.position.set(-0.08, 0.62, 0.05); fr.add(can); fr.position.set(-1.35, FL, -3.55); g.add(fr); cozy.push(fr);
  const plant = new THREE.Group(); box(plant, 0.28, 0.3, 0.28, sm(0xd8783a), 0, 0.15, 0); for (const [x, y, z, s] of [[0, 0.55, 0, 0.32], [0.12, 0.75, 0.05, 0.22], [-0.1, 0.72, -0.05, 0.24]]) { const lf = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 8), sm(0x4f9a3a)); lf.position.set(x, y, z); plant.add(lf); } plant.position.set(-2.95, FL, -3.6); g.add(plant); cozy.push(plant);
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.68), new THREE.MeshStandardMaterial({ map: canvasTex(512, 332, (c, W, H) => { c.fillStyle = '#ffd21f'; c.fillRect(0, 0, W, H); c.strokeStyle = '#111'; c.lineWidth = 16; c.strokeRect(8, 8, W - 16, H - 16); c.fillStyle = '#e8302a'; c.beginPath(); c.roundRect(W / 2 - 70, 36, 140, 100, 24); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(W / 2 - 22, 58); c.lineTo(W / 2 + 34, 86); c.lineTo(W / 2 - 22, 114); c.fill(); c.fillStyle = '#111'; c.font = '800 62px Mont, sans-serif'; c.textAlign = 'center'; c.fillText('ПОДПИШИСЬ', W / 2, 250); }), roughness: 0.7 }));
  poster.position.set(-2.05, 1.65, ZB + 0.012); g.add(poster); cozy.push(poster);
  const pillow = new THREE.Group(); box(pillow, 0.45, 0.14, 0.4, sm(0x3ae8c8), 0, 0.07, 0); pillow.position.set(-2.5, FL + 0.016, -1.05); pillow.rotation.y = 0.4; g.add(pillow); cozy.push(pillow);
  const snack = new THREE.Group(); box(snack, 0.2, 0.26, 0.07, new THREE.MeshStandardMaterial({ map: canvasTex(128, 160, (c) => { c.fillStyle = '#ffb21f'; c.fillRect(0, 0, 128, 160); c.fillStyle = '#e8302a'; c.beginPath(); c.ellipse(64, 70, 46, 30, -0.2, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '800 28px Mont, sans-serif'; c.textAlign = 'center'; c.fillText('ЧИПСЫ', 64, 80); }), roughness: 0.4 }), 0, 0.13, 0); snack.position.set(-2.1, FL + 0.016, -1.15); snack.rotation.set(-1.45, 0.3, 0); snack.position.y = FL + 0.05; g.add(snack); cozy.push(snack);
  // тревожная лампа (горит от датчика у двери спальни) — на перегородке над входом
  const alarm = new THREE.Group(); box(alarm, 0.06, 0.12, 0.2, sm(0x333333), 0, 0, 0); const bulbM = new THREE.MeshStandardMaterial({ color: 0x7a1a1a, emissive: 0xff2a2a, emissiveIntensity: 0 }); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), bulbM); bulb.position.set(-0.07, 0, 0); alarm.add(bulb);
  alarm.position.set(X.sec1 - 0.03, 2.25, -1.6); g.add(alarm);
  // вентилятор под потолком + гибкий воздуховод до решётки шахты
  const fan = new THREE.Group(); box(fan, 0.36, 0.2, 0.36, sm(0xd8dce0, { roughness: 0.4 }), 0, 0, 0); const blades = new THREE.Group(); for (let i = 0; i < 4; i++) { const b = box(blades, 0.14, 0.01, 0.04, sm(0x333333), 0.07, 0, 0); b.parent.rotation.y = 0; const pv = new THREE.Group(); pv.rotation.y = i * Math.PI / 2; pv.add(b); blades.add(pv); } blades.position.y = -0.11; fan.add(blades);
  fan.position.set(-1.65, CEIL - 0.13, GRILLE.z); g.add(fan);
  const DP = [V3(-1.85, GRILLE.y, GRILLE.z), V3(-2.6, GRILLE.y, GRILLE.z), V3(X.sec0 + 0.03, GRILLE.y, GRILLE.z)];
  const curve = new THREE.CatmullRomCurve3(DP); const duct = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.11, 14), new THREE.MeshStandardMaterial({ color: 0xd8dce4, roughness: 0.35, metalness: 0.6 })); g.add(duct);
  const rings = []; for (let i = 0; i <= 10; i++) { const p = curve.getPoint(i / 10); const r = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.012, 6, 16), metal(0xa8acb4)); r.position.copy(p); r.rotation.y = Math.PI / 2; g.add(r); rings.push(r); }
  // фонарик телефона (тёплый луч) — для сцены «темно»
  shadowAll(g); for (const L of leds) L.m.castShadow = false; poster.castShadow = false;
  g.userData = { leds, cozy, rug, bagG, tv, gt, scr, fr, plant, poster, pillow, snack, alarm, bulbM, fan, blades, duct, rings, ductLen: curve.getLength() };
  return g;
}

// ---------- предметы в руках ----------
export function makeJigsaw() { const g = new THREE.Group(); box(g, 0.08, 0.14, 0.24, sm(0x2a8ae8, { roughness: 0.4 }), 0, -0.06, 0.05); box(g, 0.06, 0.05, 0.12, sm(0x222222), 0, 0.03, 0.0); box(g, 0.1, 0.02, 0.24, metal(0x9aa0a8), 0, -0.14, 0.05);
  const blade = box(g, 0.012, 0.18, 0.025, metal(0xd8dce0, 0.2), 0, -0.24, 0.12); shadowAll(g); g.userData.blade = blade; return g; }
export function makeScrewdriver() { const g = new THREE.Group(); box(g, 0.05, 0.14, 0.05, sm(0xffb21f), 0, -0.05, 0); box(g, 0.015, 0.16, 0.015, metal(0xc8ccd0), 0, -0.2, 0); shadowAll(g); return g; }
export function makePhone() { const g = new THREE.Group(); box(g, 0.08, 0.15, 0.015, sm(0x1a1a22, { roughness: 0.3 }), 0, -0.06, 0.03); const led = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.006), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); led.position.set(0.02, -0.0, 0.039); g.add(led); shadowAll(g); return g; }
export function makeGamepad() { const g = new THREE.Group(); const m = sm(0x22242a, { roughness: 0.4 }); box(g, 0.2, 0.05, 0.1, m, 0, 0, 0); for (const s of [-1, 1]) { box(g, 0.06, 0.05, 0.1, m, s * 0.09, -0.01, 0.05); const b = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), sm(s > 0 ? 0xe8302a : 0x3a8ae8)); b.position.set(s * 0.06, 0.03, 0); g.add(b); } shadowAll(g); return g; }
export function makeSensor() { const g = new THREE.Group(); box(g, 0.14, 0.1, 0.06, sm(0xf4f4f4, { roughness: 0.35 }), 0, 0, 0); const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), sm(0x222222, { roughness: 0.2 })); eye.position.set(0, 0, 0.035); g.add(eye);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.015, 0.01), new THREE.MeshStandardMaterial({ color: 0x3aff5a, emissive: 0x3aff5a, emissiveIntensity: 2 })); led.position.set(0.05, 0.03, 0.032); g.add(led); shadowAll(g); g.userData.led = led; return g; }
