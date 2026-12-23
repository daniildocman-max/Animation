// Models for «Атомная бомба» (стиль 4): бомба, улица с пробкой, подвал-бункер в разрезе (бетон 50 см, окна, дверь со стальными
// листами, пеной и резиной, вентиляция с трёхслойным фильтром), мешки, кирпичи, хлам, припасы, руины дома, кубический гриб.
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { block } from '../blocky.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
import { makeMushroom, makeCan, makeRadio, makeFlashlight } from './fridge_models.js';
import { makeCar } from './tornado_models.js';
import { makeCanister } from './azs_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll, makeCan, makeRadio, makeFlashlight, makeCar, makeCanister };

// ---------- раскладка подвала (плоскость разреза z = 0, земля y = 0) ----------
export const B = { x0: -4.05, x1: 2.4, y0: -2.0, y1: 0.5, z: -3.7, wall: 0.5 };       // внутренний объём подвала
export const HY = 0.8;                                                                 // низ дома (верх плиты перекрытия)
export const LW = { y0: 0.02, y1: 0.42, z0: -1.3 };                                    // окно в левой стене (в разрезе)
export const BW = { x0: -2.4, x1: -1.2, y0: 0.02, y1: 0.42 };                          // окно в задней стене
export const DOOR = { z0: -1.75, z1: -0.75, y1: 0.0 };                                 // дверь в правой стене
export const COR = { x0: 2.9, x1: 4.5, z: -3.0 };                                      // тамбур за дверью
export const HT = { x0: 0.3, x1: 1.2, z0: -1.0 };                                      // люк в перекрытии
export const PIPE = { y: -0.6, z: -0.35, x: -5.95, top: 0.95, r: 0.09 };
export const FB = { x0: -4.02, x1: -3.12, y0: -0.93, y1: -0.27, z0: -0.72 };           // короб фильтра

export function trefoil(c, x, y, r, col = '#111') { c.fillStyle = col; c.beginPath(); c.arc(x, y, r * 0.2, 0, 7); c.fill(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 3 + Math.PI; c.beginPath(); c.arc(x, y, r, a - Math.PI / 6, a + Math.PI / 6); c.arc(x, y, r * 0.3, a + Math.PI / 6, a - Math.PI / 6, true); c.closePath(); c.fill(); } }
export const radTex = () => canvasTex(256, 256, (c) => { c.fillStyle = '#ffd21f'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#111'; c.lineWidth = 14; c.strokeRect(12, 12, 232, 232); trefoil(c, 128, 132, 86); });

// ---------- бомба: нос вниз (−y), длина ≈ 3.4 ----------
export function makeBomb() {
  const g = new THREE.Group(); const body = sm(0x4a5a34, { roughness: 0.38, metalness: 0.25 }), dark = sm(0x2c3622, { roughness: 0.5 }), yel = sm(0xffc91a, { roughness: 0.4 });
  const P = (w, h, y, m, r = 0.12) => { const o = new THREE.Mesh(block(w, h, w, r), m); o.position.y = y; g.add(o); return o; };
  P(0.5, 0.35, -1.62, sm(0xe8302a, { roughness: 0.35 }), 0.12); P(0.95, 0.4, -1.36, dark, 0.14); P(1.25, 1.75, -0.4, body, 0.2); P(1.29, 0.16, -0.98, yel, 0.05); P(1.29, 0.16, 0.2, yel, 0.05);
  P(0.95, 0.45, 0.62, dark, 0.14); P(0.62, 0.6, 0.98, body, 0.1);
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(block(0.09, 0.85, 0.75, 0.03), yel); const a = i * Math.PI / 2; f.position.set(Math.sin(a) * 0.55, 1.25, Math.cos(a) * 0.55); f.rotation.y = a; g.add(f); }
  const t = new THREE.MeshStandardMaterial({ map: radTex(), roughness: 0.45 });
  for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.74), t); const a = i * Math.PI / 2; p.position.set(Math.sin(a) * 0.632, -0.39, Math.cos(a) * 0.632); p.rotation.y = a; g.add(p); }
  shadowAll(g); return g;
}
// гриб из мягких кубов (стиль 4): готовый гриб «Холодильника», клубы — скруглённые кубы
export function makeCubeMushroom() {
  const g = makeMushroom(); const cube = new THREE.BoxGeometry(1.5, 1.5, 1.5, 7, 7, 7);
  { const p = cube.attributes.position, n = cube.attributes.normal; for (let i = 0; i < p.count; i++) { const v = V3(p.getX(i), p.getY(i), p.getZ(i)); const c = v.clone().clampScalar(-0.42, 0.42); const d = v.clone().sub(c).normalize(); v.copy(c).addScaledVector(d, 0.33); p.setXYZ(i, v.x, v.y, v.z); n.setXYZ(i, d.x, d.y, d.z); } }
  let big = 0; g.traverse((o) => { if (o.isMesh && o.material.isShaderMaterial && o.material.uniforms.heat) { o.geometry = cube; big++; } }); return g;
}
export const cloudCube = (seed, s = 1) => { const g = new THREE.Group(), r = rng(seed); const m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.45, roughness: 1, fog: false }); for (let k = 0; k < 7; k++) { const w = (3 + r() * 4) * s; const b = new THREE.Mesh(block(w * 1.3, w * 0.6, w, w * 0.14), m); b.position.set((k - 3) * 2.6 * s + r() * s, r() * 1.8 * s, (r() - 0.5) * 4 * s); g.add(b); } return g; };

// ---------- улица с пробкой (свой мир, начало координат — машина героя; машины едут на камеру, +z) ----------
export function makeStreet() {
  const g = new THREE.Group(); const r = rng(77);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(500, 400, 20, 20).rotateX(-Math.PI / 2), sm(0x6fae3e, { roughness: 1 })); grass.position.set(0, -0.03, -110); grass.receiveShadow = true; g.add(grass);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 260, 4, 60).rotateX(-Math.PI / 2), sm(0x4c5058, { roughness: 0.95 })); road.position.set(0, 0, -100); road.receiveShadow = true; g.add(road);
  const wm = sm(0xf4f4ee, { roughness: 0.8 }); const n = 60; const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.02, 1.9), wm, n * 2); const m4 = new THREE.Matrix4(); for (let i = 0; i < n; i++) for (const s of [0, 1]) dash.setMatrixAt(i * 2 + s, m4.makeTranslation(s ? 1.75 : -1.75, 0.012, 26 - i * 4)); dash.receiveShadow = true; g.add(dash);
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 250), sm(0xc8c8c0)); c.position.set(s * 5.4, 0.06, -98); c.receiveShadow = true; g.add(c); const w = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 250), sm(0xb4b0a6, { roughness: 1 })); w.position.set(s * 6.75, 0.02, -98); w.receiveShadow = true; g.add(w); }
  // город на горизонте + ближние дома по бокам
  const facade = (col, seed) => canvasTex(128, 256, (c, W, H) => { c.fillStyle = col; c.fillRect(0, 0, W, H); const q = rng(seed); for (let y = 10; y < H - 12; y += 24) for (let x = 10; x < W - 12; x += 24) { c.fillStyle = q() > 0.3 ? '#8fd0f4' : '#fff0b0'; c.fillRect(x, y, 14, 15); } });
  const mats = [['#e8a070', 1], ['#d8d2c4', 2], ['#7aa0c8', 3], ['#e0c070', 4], ['#c87868', 5]].map(([c, s]) => new THREE.MeshStandardMaterial({ map: facade(c, s), roughness: 0.8 })); const roofM = sm(0x6a6a70);
  const bld = (x, z, w, h, d, i) => { const m = mats[i % 5]; const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [m, m, roofM, roofM, m, m]); o.position.set(x, h / 2 - 0.05, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const city = []; for (let i = 0; i < 46; i++) { const x = -75 + r() * 150; const h = 12 + r() * 34 * Math.exp(-Math.abs(x) / 60); city.push(bld(x, -135 - r() * 45, 8 + r() * 7, h, 8 + r() * 6, i)); }
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) bld(s * (16 + r() * 5), -8 - i * 14, 8, 6 + r() * 7, 9, i * 2 + (s > 0));
  // машины: 3 ряда; ближние — детальные, дальние — простые (InstancedMesh)
  const cols = [0xe8402a, 0x3a8ae8, 0xf4f4f0, 0x2faa5a, 0xff8a1f, 0x8a4ad8, 0x2a2e38, 0x28b8c8]; const cars = [];
  for (const l of [-1, 0, 1]) for (let i = -2; i < 8; i++) { if (l === 0 && i <= 0) continue; const c = makeCar(cols[Math.floor(r() * 8)], 1); const w = new THREE.Group(); c.rotation.y = -Math.PI / 2; w.add(c); w.userData = { x: l * 3.5 + (r() - 0.5) * 0.25, z: -i * 5.3 + (l ? (r() - 0.5) * 1.6 + 1.2 : 0), ph: r() }; g.add(w); cars.push(w); }
  const N = 51; const bodyI = new THREE.InstancedMesh(block(1.7, 0.7, 3.6, 0.2), sm(0xffffff, { roughness: 0.4 }), N), cabI = new THREE.InstancedMesh(block(1.5, 0.55, 2.0, 0.18), sm(0x1e2a38, { roughness: 0.2 }), N); const cc = new THREE.Color();
  for (let i = 0; i < N; i++) { const l = (i % 3) - 1, k = Math.floor(i / 3) + 8; const x = l * 3.5, z = -k * 5.3 + (l ? 1.2 : 0); bodyI.setMatrixAt(i, m4.makeTranslation(x, 0.62, z)); cabI.setMatrixAt(i, m4.makeTranslation(x, 1.18, z)); bodyI.setColorAt(i, cc.setHex(cols[Math.floor(r() * 8)])); }
  bodyI.castShadow = true; const far = new THREE.Group(); far.add(bodyI, cabI); g.add(far);
  g.userData = { cars, city, far }; return g;
}

// ---------- бетонная коробка подвала: слитая геометрия (мировые UV), окна, проём двери, тамбур, плита с люком ----------
export function makeConcrete(boxGeo, mat) {
  const c = (x, y) => { const k = new THREE.Color(0xd8d6d0); if (y < -1.7) k.multiplyScalar(0.86); return k; };
  const L = B.x0 - B.wall, R = B.x1 + B.wall, zb = B.z - B.wall; const G = []; const a = (x0, x1, y0, y1, z0, z1) => G.push(boxGeo(x0, x1, y0, y1, z0, z1, 1.6, c));
  a(L, COR.x1 + 0.2, B.y0 - 0.2, B.y0, zb, 0);                                                              // пол
  // левая стена: проём окна и канал трубы (в разрезе)
  const py0 = PIPE.y - 0.13, py1 = PIPE.y + 0.13;
  a(L, B.x0, B.y0, py0, B.z, 0); a(L, B.x0, py0, py1, B.z, -0.52); a(L, B.x0, py1, LW.y0, B.z, 0); a(L, B.x0, LW.y0, LW.y1, B.z, LW.z0); a(L, B.x0, LW.y1, B.y1, B.z, 0);
  // задняя стена с окном
  a(L, BW.x0, B.y0, B.y1, zb, B.z); a(BW.x1, R, B.y0, B.y1, zb, B.z); a(BW.x0, BW.x1, B.y0, BW.y0, zb, B.z); a(BW.x0, BW.x1, BW.y1, B.y1, zb, B.z);
  // правая стена с проёмом двери
  a(B.x1, R, B.y0, B.y1, B.z, DOOR.z0); a(B.x1, R, B.y0, B.y1, DOOR.z1, 0); a(B.x1, R, DOOR.y1, B.y1, DOOR.z0, DOOR.z1);
  // тамбур: стенка, задник, ступени вглубь-вверх
  a(COR.x1, COR.x1 + 0.2, B.y0, 0, COR.z, 0); a(R, COR.x1 + 0.2, B.y0, 0, COR.z - 0.2, COR.z);
  for (let i = 0; i < 5; i++) a(R, COR.x1, B.y0, B.y0 + 0.26 * (i + 1), -1.9 - (i + 1) * 0.22 - (i === 4 ? 0.2 : 0), -1.9 - i * 0.22);
  // цоколь под кухней и плита перекрытия с люком
  a(R, 7.15, 0, B.y1, -4.45, 0);
  a(L, HT.x0, B.y1, HY, -4.45, 0); a(HT.x1, 7.15, B.y1, HY, -4.45, 0); a(HT.x0 - 0.02, HT.x1 + 0.02, B.y1, HY, -4.45, HT.z0); /* нахлёст, чтобы стык не светился */
  const m = new THREE.Mesh(mergeGeometries(G), mat); m.castShadow = m.receiveShadow = true; return m;
}

// ---------- дверь: деревянная → стальные листы (летят и садятся на болты) → пена → резина ----------
export function makeDoor() { // нормаль двери — −x; локальные координаты: x — вдоль стены (к камере), y — вверх, z — внутрь подвала
  const g = new THREE.Group(); g.position.set(B.x1, B.y0, (DOOR.z0 + DOOR.z1) / 2); g.rotation.y = -Math.PI / 2; const W = DOOR.z1 - DOOR.z0, H = DOOR.y1 - B.y0;
  const wood = sm(0xb87a42, { roughness: 0.8 }), woodD = sm(0x8e5a2c, { roughness: 0.85 });
  for (let i = 0; i < 5; i++) box(g, W / 5 - 0.012, H - 0.06, 0.07, i % 2 ? wood : sm(0xa86e3a, { roughness: 0.8 }), -W / 2 + (i + 0.5) * W / 5, H / 2, -0.02);
  for (const y of [0.35, H - 0.35]) box(g, W - 0.08, 0.14, 0.03, woodD, 0, y, 0.03);
  for (const s of [-1, 1]) box(g, 0.1, H + 0.1, 0.12, sm(0x6a6e76, { metalness: 0.4 }), s * (W / 2 + 0.05), H / 2 + 0.05, 0.03); box(g, W + 0.3, 0.1, 0.12, sm(0x6a6e76, { metalness: 0.4 }), 0, H + 0.05, 0.03);
  const st = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#aab4c0'; c.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 900; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(30,40,60,0.08)'; c.fillRect(0, r() * h, w, 1); } });
  const sheets = []; const hs = (H - 0.1) / 3;
  for (let i = 0; i < 3; i++) { const s = new THREE.Group(); const m = new THREE.Mesh(RB(W - 0.1, hs - 0.02, 0.05, 0.015), new THREE.MeshStandardMaterial({ map: st, roughness: 0.35, metalness: 0.45 })); s.add(m);
    for (const x of [-1, -0.33, 0.33, 1]) for (const y of [-1, 1]) box(s, 0.05, 0.05, 0.03, metal(0x6a727c, 0.4), x * (W / 2 - 0.12), y * (hs / 2 - 0.08), 0.035, 0.012);
    s.position.set(0, 0.06 + hs * (i + 0.5), 0.075); s.userData.p0 = s.position.clone(); g.add(s); sheets.push(s); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), new THREE.MeshStandardMaterial({ map: radTex(), roughness: 0.6 })); sign.position.set(0, 0, 0.031); sheets[1].add(sign);
  const handle = box(g, 0.05, 0.3, 0.08, metal(0x3a4048, 0.4), -W / 2 + 0.2, 0.92, 0.14, 0.02); handle.visible = false;
  // контур (левая стойка ↑, верх →, правая стойка ↓, порог ←): точки для пены и резины
  const hw = W / 2 + 0.0, pts = []; const per = 2 * (H + W); const at = (d) => { d %= per; if (d < H) return [-hw, d]; d -= H; if (d < W) return [-hw + d, H]; d -= W; if (d < H) return [hw, H - d]; d -= H; return [hw - d, 0.03]; };
  const r = rng(9), fm = sm(0xffd36a, { roughness: 0.95 }), foam = []; const N = 96;
  for (let i = 0; i < N; i++) { const [x, y] = at(i / N * per); const s = 0.09 + r() * 0.06; const m = new THREE.Mesh(block(s, s, s, s * 0.35), fm); m.position.set(x + (r() - 0.5) * 0.03, y + (r() - 0.5) * 0.03, 0.09 + r() * 0.02); m.rotation.set(r(), r(), r()); m.castShadow = true; g.add(m); foam.push(m); }
  const rub = sm(0x16181c, { roughness: 0.55 }); const rubber = []; // четыре уплотнителя растут по очереди
  for (const [x, y, w, h, ax] of [[-hw, H / 2, 0.11, H + 0.1, 'y'], [0, H, W, 0.11, 'x'], [hw, H / 2, 0.11, H + 0.1, 'y'], [0, 0.05, W, 0.11, 'x']]) { const o = new THREE.Mesh(RB(w, h, 0.09, 0.03), rub); o.position.set(x, y, 0.155); o.castShadow = true; o.userData.ax = ax; g.add(o); rubber.push(o); }
  shadowAll(g); g.userData = { sheets, foam, rubber, handle, at: (k) => { const [x, y] = at(clampK(k) * per * 0.999); return V3(x, y, 0.15); }, W, H }; return g;
}
const clampK = (k) => Math.min(1, Math.max(0, k));

// ---------- вентиляция: труба, колпак, короб фильтра в разрезе, три слоя ----------
export function makeVentF() {
  const g = new THREE.Group(); const m = metal(0x9aa4b0, 0.35); const P = PIPE;
  const pipe = new THREE.Group(); g.add(pipe); // труба в разрезе: только задняя половина-жёлоб видна через спил — делаем квадратный короб без передней стенки
  const ch = (x0, x1, y0, y1) => { const w = x1 - x0, h = y1 - y0; const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, -0.46); pipe.add(o); return o; };
  const wall = (x0, x1, y0, y1) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.4), m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, -0.25); pipe.add(o); return o; };
  const y0 = P.y - 0.12, y1 = P.y + 0.12, X = P.x; ch(X - 0.12, FB.x0 + 0.02, y0, y1); ch(X - 0.12, X + 0.12, y1, P.top - 0.15);
  wall(X - 0.12, FB.x0, y0 - 0.0, y0 + 0.025); wall(X + 0.12, FB.x0, y1 - 0.025, y1); wall(X - 0.12, X - 0.095, y0, P.top - 0.15); wall(X + 0.095, X + 0.12, y1 - 0.02, P.top - 0.15);
  const head = new THREE.Group(); box(head, 0.52, 0.09, 0.5, m, 0, 0.13, 0, 0.03); for (const s of [-1, 1]) box(head, 0.04, 0.26, 0.36, m, s * 0.16, -0.02, 0); head.position.set(X, P.top, -0.28); g.add(head);
  // короб
  const F = FB, bx = new THREE.Group(); g.add(bx); const cm = metal(0x5a6674, 0.45), w = F.x1 - F.x0, h = F.y1 - F.y0, d = -F.z0; const cx = (F.x0 + F.x1) / 2, cy = (F.y0 + F.y1) / 2;
  box(bx, w, h, 0.03, sm(0x39424e), cx, cy, F.z0); box(bx, w + 0.06, 0.05, d, cm, cx, F.y1, F.z0 / 2 - 0.02, 0.015); box(bx, w + 0.06, 0.05, d, cm, cx, F.y0, F.z0 / 2 - 0.02, 0.015);
  const gr = new THREE.Group(); for (let i = 0; i < 6; i++) box(gr, 0.03, 0.05, d - 0.06, cm, 0, -h / 2 + 0.08 + i * 0.1, 0); for (const z of [-1, 1]) box(gr, 0.05, h, 0.05, cm, 0, 0, z * (d / 2 - 0.05)); gr.position.set(F.x1, cy, F.z0 / 2 - 0.02); bx.add(gr);
  // слои
  const layers = []; const lz = F.z0 / 2 - 0.01, ld = d - 0.1, lh = h - 0.07;
  { const t = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#fbfaf4'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(120,130,150,0.55)'; c.lineWidth = 3; for (let i = 0; i <= 256; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, H); c.moveTo(0, i); c.lineTo(W, i); c.stroke(); } });
    const l = new THREE.Group(); const mm = new THREE.MeshStandardMaterial({ map: t, roughness: 1 }); for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(RB(0.045, lh, ld, 0.01), mm); o.position.x = (i - 1) * 0.06; l.add(o); } l.position.set(F.x0 + 0.17, cy, lz); layers.push(l); }
  { const l = new THREE.Group(), r = rng(31), mm = sm(0xffffff, { roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.12 }); for (let a = 0; a < 2; a++) for (let j = 0; j < 5; j++) for (let k = 0; k < 5; k++) { const s = 0.14 + r() * 0.03; const o = new THREE.Mesh(block(s, s, s, s * 0.38), mm); o.position.set((a - 0.5) * 0.09, -lh / 2 + 0.07 + j * (lh - 0.14) / 4, -ld / 2 + 0.07 + k * (ld - 0.14) / 4); o.rotation.set(r(), r(), r()); l.add(o); } l.position.set(F.x0 + 0.42, cy, lz); layers.push(l); }
  { const l = new THREE.Group(), r = rng(37), ms = [sm(0x15161a, { roughness: 0.55 }), sm(0x2a2c32, { roughness: 0.45 }), sm(0x0c0d10, { roughness: 0.6 })]; box(l, 0.17, lh - 0.02, ld - 0.03, ms[2], 0, 0, 0); for (let i = 0; i < 230; i++) { const s = 0.035 + r() * 0.035; const o = new THREE.Mesh(block(s, s, s, s * 0.2), ms[i % 3]); const f = r(); const y = (r() - 0.5) * (lh - 0.04), z = (r() - 0.5) * (ld - 0.04); if (f < 0.6) o.position.set((r() - 0.5) * 0.18, y, ld / 2 - 0.015); else o.position.set((f < 0.8 ? -1 : 1) * 0.09, y, z); o.rotation.set(r() * 3, r() * 3, 0); l.add(o); } l.position.set(F.x0 + 0.68, cy, lz); layers.push(l); }
  for (const l of layers) { l.userData.p0 = l.position.clone(); g.add(l); }
  shadowAll(g); g.userData = { box: bx, layers, head, pipe }; return g;
}

// ---------- мешки, кирпичи ----------
export function bagMat() { return new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (c, W, H) => { c.fillStyle = '#d2b27a'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(110,80,40,0.28)'; c.lineWidth = 1.5; for (let i = 0; i < 128; i += 6) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, H); c.moveTo(0, i); c.lineTo(W, i); c.stroke(); } }), roughness: 1 }); }
export function makeBag(mat) { const g = new THREE.Group(); const m = new THREE.Mesh(block(0.52, 0.2, 0.42, 0.085), mat); g.add(m); const k = new THREE.Mesh(block(0.05, 0.1, 0.16, 0.02), sm(0xa8864e, { roughness: 1 })); k.position.set(-0.27, 0.0, 0); g.add(k); shadowAll(g); return g; }
export function makeBags() { const g = new THREE.Group(), mat = bagMat(), L = B.x0 - B.wall, bags = []; for (let row = 0; row < 3; row++) for (let dx = 0; dx < (row === 2 ? 1 : 2); dx++) for (let k = 0; k < 3; k++) { const b = makeBag(mat); b.position.set(L - 0.29 - dx * 0.54 + (row === 1 ? 0.0 : 0), 0.1 + row * 0.19, -0.23 - k * 0.44); b.rotation.y = (hash(row * 7 + dx * 3 + k) - 0.5) * 0.08; b.userData.p0 = b.position.clone(); g.add(b); bags.push(b); } g.userData.bags = bags; return g; }
export function makeBricks() { const g = new THREE.Group(), ms = [0xc25a3a, 0xb04e30, 0xd06a48].map((c) => sm(c, { roughness: 0.9 })), bricks = []; const w = (BW.x1 - BW.x0) / 5, h = (BW.y1 - BW.y0) / 4;
  const mort = box(g, BW.x1 - BW.x0, BW.y1 - BW.y0, 0.1, sm(0xcfcac0, { roughness: 1 }), (BW.x0 + BW.x1) / 2, (BW.y0 + BW.y1) / 2, B.z - 0.14);
  for (let j = 0; j < 4; j++) for (let i = 0; i < (j % 2 ? 6 : 5); i++) { const half = j % 2 && (i === 0 || i === 5); const bw = half ? w / 2 : w; const x = BW.x0 + (j % 2 ? (i === 0 ? w / 4 : i === 5 ? 5 * w - w / 4 : i * w) : (i + 0.5) * w); const b = new THREE.Mesh(RB(bw - 0.018, h - 0.014, 0.2, 0.012), ms[(i * 2 + j) % 3]); b.position.set(x, BW.y0 + (j + 0.5) * h, B.z - 0.08); b.userData.p0 = b.position.clone(); b.castShadow = b.receiveShadow = true; g.add(b); bricks.push(b); }
  g.userData = { bricks, mort }; return g; }

// ---------- хлам ----------
export function makeJunk() {
  const out = []; const card = sm(0xc89a5e, { roughness: 0.95 }), tape = sm(0xe8d8a8);
  const bx = (s) => { const g = new THREE.Group(); box(g, 0.55 * s, 0.42 * s, 0.45 * s, card, 0, 0.21 * s, 0, 0.02); box(g, 0.1 * s, 0.425 * s, 0.455 * s, tape, 0, 0.213 * s, 0); return g; };
  const tire = () => { const g = new THREE.Group(); const dk = sm(0x1e1f22, { roughness: 0.9 }); for (const [x, y, w, h] of [[0, 0.07, 0.62, 0.16], [0, 0.55, 0.62, 0.16], [-0.24, 0.31, 0.16, 0.5], [0.24, 0.31, 0.16, 0.5]]) box(g, w, h, 0.2, dk, x, y, 0, 0.06); return g; };
  const tv = () => { const g = new THREE.Group(); box(g, 0.62, 0.48, 0.42, sm(0x7a4a28), 0, 0.26, 0, 0.04); box(g, 0.4, 0.34, 0.02, sm(0x2a3a40, { roughness: 0.2 }), -0.07, 0.27, 0.215, 0.01); for (const y of [0.36, 0.24]) box(g, 0.06, 0.06, 0.04, sm(0xd8c8a0), 0.22, y, 0.22, 0.02); for (const s of [-1, 1]) { const a = box(g, 0.015, 0.4, 0.015, metal(0xc8c8c8), s * 0.1, 0.66, 0); a.rotation.z = -s * 0.5; } return g; };
  const chair = () => { const g = new THREE.Group(), m = sm(0x9a5a2c); box(g, 0.42, 0.05, 0.42, m, 0, 0.42, 0); box(g, 0.42, 0.42, 0.05, m, 0, 0.68, -0.19); for (const [a, b] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) box(g, 0.05, 0.42, 0.05, m, a, 0.21, b); return g; };
  const bucket = () => { const g = new THREE.Group(); box(g, 0.28, 0.3, 0.28, sm(0xe8402a), 0, 0.15, 0, 0.04); box(g, 0.24, 0.02, 0.24, sm(0x5a1a12), 0, 0.3, 0); return g; };
  const lamp = () => { const g = new THREE.Group(); box(g, 0.26, 0.04, 0.26, sm(0x3a3a44), 0, 0.02, 0, 0.01); box(g, 0.04, 0.95, 0.04, sm(0x3a3a44), 0, 0.5, 0); box(g, 0.36, 0.26, 0.36, sm(0xe86aa0), 0, 1.05, 0, 0.05); return g; };
  const defs = [[bx(1), -3.3, -1.2, 0.3], [tv(), -3.3, -1.2, 0.2, 0.42], [bx(1.15), -2.45, -2.4, -0.2], [tire(), -1.75, -1.3, 0.5], [chair(), -1.0, -2.5, 2.6], [bx(0.8), -0.45, -1.15, 0.1], [bucket(), -0.45, -1.15, 0.4, 0.34], [lamp(), 1.75, -2.6, 0], [bx(1), 1.7, -1.2, -0.3], [tire(), 0.0, -3.0, 0.2]];
  for (const [g, x, z, ry, dy = 0] of defs) { g.position.set(x, B.y0 + dy, z); g.rotation.y = ry; shadowAll(g); g.userData = { p0: g.position.clone(), ry }; out.push(g); }
  return out;
}

// ---------- обстановка бункера ----------
export function makeBunkerRoom() {
  const g = new THREE.Group(); const sh = new THREE.Group(); const ms = metal(0x55708a, 0.5);
  for (const y of [0.12, 0.78, 1.4]) box(sh, 1.7, 0.05, 0.5, ms, 0, y, 0, 0.01); for (const x of [-0.83, 0.83]) for (const z of [-0.22, 0.22]) box(sh, 0.05, 1.9, 0.05, ms, x, 0.95, z);
  sh.position.set(-1.65, B.y0, B.z + 0.3); g.add(sh);
  const bed = new THREE.Group(); box(bed, 0.95, 0.24, 1.9, sm(0x6a4a2c), 0, 0.12, 0, 0.02); box(bed, 0.9, 0.16, 1.84, sm(0x4a7ac8, { roughness: 0.9 }), 0, 0.31, 0, 0.05); box(bed, 0.72, 0.13, 0.4, sm(0xf8f8f4, { roughness: 1 }), 0, 0.43, -0.68, 0.05); bed.position.set(-3.3, B.y0, -1.75); g.add(bed);
  const crate = new THREE.Group(); box(crate, 0.72, 0.5, 0.5, sm(0xb07a40, { roughness: 0.85 }), 0, 0.25, 0, 0.02); for (const y of [0.1, 0.4]) box(crate, 0.74, 0.07, 0.52, sm(0x8a5a2a), 0, y, 0); crate.position.set(-1.35, B.y0, -1.35); g.add(crate);
  const rug = box(g, 2.0, 0.02, 1.3, new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#e85a3a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ffd98a'; c.lineWidth = 12; c.strokeRect(16, 16, W - 32, H - 32); c.strokeStyle = '#2a4a7a'; c.lineWidth = 8; c.strokeRect(40, 40, W - 80, H - 80); }), roughness: 1 }), -0.4, B.y0 + 0.012, -1.6);
  const post = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.78), new THREE.MeshStandardMaterial({ map: canvasTex(512, 348, (c, W, H) => { c.fillStyle = '#ffd21f'; c.fillRect(0, 0, W, H); c.strokeStyle = '#111'; c.lineWidth = 16; c.strokeRect(8, 8, W - 16, H - 16); c.fillStyle = '#e8302a'; c.beginPath(); c.roundRect(W / 2 - 74, 42, 148, 106, 26); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(W / 2 - 22, 66); c.lineTo(W / 2 + 34, 95); c.lineTo(W / 2 - 22, 124); c.fill(); c.fillStyle = '#111'; c.font = '800 56px Mont, sans-serif'; c.textAlign = 'center'; c.fillText('ПОДПИШИСЬ', W / 2, 258); }), roughness: 0.7 })); post.position.set(0.75, -0.62, B.z + 0.012); g.add(post);
  shadowAll(g); post.castShadow = false; g.userData = { sh, bed, crate, rug, post }; return g;
}
export function makeLampB() { const g = new THREE.Group(); box(g, 0.015, 0.34, 0.015, sm(0x222222), 0, -0.17, 0); box(g, 0.34, 0.1, 0.34, sm(0x2f7a55), 0, -0.36, 0, 0.03); const b = new THREE.Mesh(block(0.13, 0.12, 0.13, 0.04), new THREE.MeshBasicMaterial({ color: 0xfff0c0, toneMapped: false })); b.position.y = -0.45; g.add(b); g.position.set(-1.0, B.y1, -1.7); return g; }
export function makeLad(h) { const g = new THREE.Group(), w = metal(0xb0b8c2, 0.4); for (const s of [-1, 1]) box(g, 0.05, h, 0.05, w, s * 0.22, h / 2, 0); for (let y = 0.2; y < h - 0.05; y += 0.28) box(g, 0.42, 0.04, 0.04, w, 0, y, 0); shadowAll(g); return g; }
// руины дома: кубические кирпичные стены рваной высоты
export function makeRuins(HOUSE_X) {
  const g = new THREE.Group(), r = rng(13), s = 0.42; const pos = []; const col = (x, z, h) => { for (let j = 0; j < h; j++) pos.push([x + (r() - 0.5) * 0.02, HY + s * (j + 0.5), z]); };
  const hh = (x) => Math.max(0, Math.round(2.2 + Math.sin(x * 1.3) * 1.6 + Math.cos(x * 2.9) * 1.2 + (r() - 0.5) * 1.5));
  for (let x = HOUSE_X[0] + s / 2; x < HOUSE_X[1]; x += s) col(x, -4.25, hh(x)); for (let z = -3.8; z < -0.1; z += s) { col(HOUSE_X[0] + s / 2, z, Math.round(1 + r() * 3.4 * (-z / 4))); col(HOUSE_X[1] - s / 2, z, Math.round(1 + r() * 3 * (-z / 4))); }
  for (let i = 0; i < 26; i++) { const x = -4 + r() * 10.8; if (x > -0.6 && x < 1.9) continue; pos.push([x, HY + 0.18, -1.2 - r() * 2.6, 1]); }
  const im = new THREE.InstancedMesh(block(s * 0.98, s * 0.98, s * 0.98, 0.05), sm(0xffffff, { roughness: 0.95 }), pos.length); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); const cs = [0x5a4a42, 0x4a4440, 0x6e4a3a, 0x3a3634];
  pos.forEach((p, i) => { q.setFromEuler(new THREE.Euler(p[3] ? r() * 3 : 0, p[3] ? r() * 3 : 0, 0)); m4.compose(V3(p[0], p[1], p[2]), q, V3(1, 1, 1).multiplyScalar(p[3] ? 0.8 : 1)); im.setMatrixAt(i, m4); im.setColorAt(i, c.setHex(cs[Math.floor(r() * 4)])); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; g.add(im);
  const tops = {}; pos.forEach((p) => { if (p[3]) return; const k = p[0].toFixed(1) + '|' + p[2].toFixed(1); if (!tops[k] || tops[k][1] < p[1]) tops[k] = p; }); const tl = Object.values(tops); const cap = new THREE.InstancedMesh(block(s * 1.06, 0.12, s * 1.06, 0.05), sm(0xb8b2a8, { roughness: 1 }), tl.length); tl.forEach((p, i) => cap.setMatrixAt(i, m4.makeTranslation(p[0], p[1] + s / 2 + 0.03, p[2]))); cap.castShadow = cap.receiveShadow = true; cap.frustumCulled = false; g.add(cap);
  g.userData = { cap }; return g;
}
export function makeBurntTree(h, seed) { const g = new THREE.Group(), r = rng(seed), m = sm(0x2a2422, { roughness: 1 }); box(g, 0.32, h * 0.62, 0.32, m, 0, h * 0.31, 0, 0.05); for (let i = 0; i < 4; i++) { const p = new THREE.Group(); p.position.y = h * (0.35 + i * 0.08); p.rotation.y = i * 1.7 + r(); box(p, 0.13, h * 0.26, 0.13, m, 0, h * 0.13, 0, 0.03); p.rotation.z = 0.7 + r() * 0.4; g.add(p); } shadowAll(g); return g; }
// инструменты (рукоять в начале координат, вдоль −y, как у остальных)
export function makeDrill() { const g = new THREE.Group(); box(g, 0.07, 0.16, 0.07, sm(0x22242a), 0, -0.04, 0, 0.02); box(g, 0.1, 0.11, 0.28, sm(0xffb21f), 0, 0.07, 0.06, 0.03); box(g, 0.05, 0.05, 0.08, sm(0x33363c), 0, 0.07, 0.23, 0.015); box(g, 0.016, 0.016, 0.12, metal(0xd0d4d8), 0, 0.07, 0.32); shadowAll(g); return g; }
export function makeFoamGun() { const g = new THREE.Group(); box(g, 0.07, 0.17, 0.07, sm(0x22242a), 0, -0.04, 0, 0.02); box(g, 0.17, 0.32, 0.17, sm(0xf2a81f), 0, 0.24, -0.02, 0.05); box(g, 0.175, 0.1, 0.175, sm(0xffffff), 0, 0.25, -0.02); box(g, 0.05, 0.05, 0.42, sm(0x33363c), 0, 0.06, 0.2); shadowAll(g); return g; }
export function makeTrowel() { const g = new THREE.Group(); box(g, 0.04, 0.16, 0.04, sm(0xb87a3a), 0, 0, 0, 0.015); box(g, 0.15, 0.2, 0.02, metal(0xc8ccd0), 0, 0.2, 0.0, 0.008); shadowAll(g); return g; }
export function makeSign() { const g = new THREE.Group(); const m = new THREE.Mesh(RB(1.05, 0.5, 0.05, 0.03), sm(0xb8854a)); m.position.y = 0.3; g.add(m); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.97, 0.42), new THREE.MeshStandardMaterial({ map: canvasTex(768, 332, (c, W, H) => { c.fillStyle = '#e8302a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#fff'; c.lineWidth = 16; c.strokeRect(14, 14, W - 28, H - 28); c.fillStyle = '#fff'; c.font = '800 92px Mont, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', W / 2, H / 2 + 6); }), roughness: 0.6 })); p.position.set(0, 0.3, 0.027); g.add(p); shadowAll(g); return g; }
