// Модели для «Бункер под партой» (стиль 4): школьный класс в разрезе + фасад школы, парта, стул, рюкзак с землёй,
// рулон линолеума, люк-задвижка, кукла (худи + джинсы + мяч со скотчем), бункер под партой, телефон, мелочи.
// Герой и парты смотрят вправо (+x), доска — на правой стене; плоскость разреза z = 0, земля y = 0.
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, box, cyl, shadowAll } from './bus_models.js';
import { BlockyChar, block } from '../blocky.js';
import * as TX from '../tex.js';
export { V3, sm, metal, box, cyl, shadowAll };

export const FL = 0.05;                                         // верх пола (линолеум)
export const ROOM = { x0: -4.4, x1: 5.3, zb: -5.6, h: 3.1 };
export const HOLE = { x0: -0.52, x1: 0.32, z0: -1.05 };         // лаз под партой героя
export const BUNK = { x0: -2.5, x1: 2.3, y0: -2.95, y1: -0.75, zd: 3.0 };
export const SEAT = -0.9;                                       // x сиденья относительно парты
export const DESKTOP = 0.66;                                    // высота столешницы
const M3 = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.8, ...o });

// линолеум: крупная шашка с крапинкой; uv считаются в мировых метрах (период 1,2 м)
let linoT = null;
export const linoTex = () => linoT || (linoT = canvasTex(512, 512, (c, W, H) => { const r = rng(12); const q = W / 4;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = (x + y) % 2 ? '#e2bd84' : '#c99a5e'; c.fillRect(x * q, y * q, q, q); c.strokeStyle = 'rgba(90,55,20,0.35)'; c.lineWidth = 3; c.strokeRect(x * q, y * q, q, q); }
  for (let i = 0; i < 2600; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,245,220,0.22)' : 'rgba(80,45,15,0.16)'; c.fillRect(r() * W, r() * H, 3, 3); } }));
export const LINO_S = 1.2;
export function linoSlab(x0, x1, z0, z1, y0, y1, side) { // плита с линолеумом сверху, uv — мировые
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / LINO_S, -p.getZ(i) / LINO_S);
  const s = side || sm(0x8a5a32); const t = M3(linoTex(), { roughness: 0.55 }); const m = new THREE.Mesh(g, [s, s, t, s, s, s]); m.castShadow = m.receiveShadow = true; return m;
}
// отворачиваемый кусок линолеума: k = 0 лежит ровно, 1 — скатан в рулон у дальнего (правого) края
export function makeRoll() {
  const L = HOLE.x1 - HOLE.x0, N = 70, z0 = HOLE.z0, z1 = -0.004, g = new THREE.BufferGeometry(); const pos = new Float32Array((N + 1) * 6), uv = new Float32Array((N + 1) * 4), idx = [];
  for (let i = 0; i <= N; i++) { const s = i / N * L; for (let j = 0; j < 2; j++) { uv[(i * 2 + j) * 2] = (HOLE.x1 - s) / LINO_S; uv[(i * 2 + j) * 2 + 1] = -(j ? z1 : z0) / LINO_S; } if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  const G = new THREE.Group(); const top = new THREE.Mesh(g, M3(linoTex(), { roughness: 0.55, side: THREE.FrontSide })), bot = new THREE.Mesh(g, sm(0x9a5a34, { side: THREE.BackSide, roughness: 0.9 })); G.add(top, bot); shadowAll(G);
  for (const m of [top, bot]) m.frustumCulled = false;
  G.userData.set = (k) => { const flat = L * (1 - k), R = 0.045 + 0.05 * k;
    for (let i = 0; i <= N; i++) { const s = i / N * L; let x, y; if (s <= flat) { x = HOLE.x1 - s; y = FL; } else { const th = (s - flat) / R, r = R * (1 - 0.022 * th); x = HOLE.x1 - flat - r * Math.sin(th); y = FL + R - r * Math.cos(th); }
      for (let j = 0; j < 2; j++) { pos[(i * 2 + j) * 3] = x; pos[(i * 2 + j) * 3 + 1] = y; pos[(i * 2 + j) * 3 + 2] = j ? z1 : z0; } }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.attributes.normal.needsUpdate = true; };
  G.userData.set(0); return G;
}

// ---------- парта (опоры только с правого края — лаз под ней свободен) и стул ----------
export function makeDesk(col = 0xe0a45a, stuff = true, seed = 1) {
  const g = new THREE.Group(); const leg = sm(0x3f6fa8, { roughness: 0.4, metalness: 0.2 }); const D = DESKTOP;
  box(g, 0.92, 0.04, 1.06, sm(col, { roughness: 0.5 }), -0.01, D - 0.02, 0);
  for (const s of [-1, 1]) { box(g, 0.05, D - 0.04 - FL, 0.045, leg, 0.4, (D - 0.04 + FL) / 2, s * 0.5); box(g, 0.44, 0.035, 0.045, leg, 0.58, FL + 0.018, s * 0.5); }
  box(g, 0.025, 0.24, 0.94, sm(0xc98a44), 0.4, D - 0.17, 0);
  if (stuff) { const nb = makeNotebook(seed); nb.position.set(-0.27, D + 0.002, 0); g.add(nb);
    const bk = new THREE.Group(); box(bk, 0.22, 0.05, 0.3, sm([0xd8402a, 0x3a8ad8, 0x4aa84a, 0x8a4ac8][seed % 4]), 0, 0.025, 0); box(bk, 0.2, 0.035, 0.27, sm(0xf4c02a), 0.01, 0.068, 0.0); bk.position.set(0.26, D, -0.34); bk.rotation.y = 0.2; g.add(bk); }
  shadowAll(g); return g;
}
export function makeNotebook(seed = 1) { const g = new THREE.Group(); const t = canvasTex(256, 192, (c, W, H) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.strokeStyle = '#a8c8f0'; c.lineWidth = 1.5; for (let y = 14; y < H; y += 13) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } c.strokeStyle = '#e88'; c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke(); const r = rng(seed); c.strokeStyle = '#2a4ab8'; c.lineWidth = 3; for (let y = 26; y < H * 0.75; y += 13) for (let s = 0; s < 2; s++) { c.beginPath(); let x = s * W / 2 + 10; const e = x + 50 + r() * 45; c.moveTo(x, y); while (x < e) { x += 5; c.lineTo(x, y - 7 * r()); } c.stroke(); } });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.012, 0.32), [sm(0xffffff), sm(0xffffff), M3(t), sm(0x2a8a5a), sm(0xffffff), sm(0xffffff)]); m.rotation.y = -Math.PI / 2; m.position.y = 0.006; m.scale.set(1, 1, 1); g.add(m); return g; }
export function makeChair(col = 0xe0a45a) { const g = new THREE.Group(); const leg = sm(0x3f6fa8, { roughness: 0.4, metalness: 0.2 }), w = sm(col, { roughness: 0.5 });
  box(g, 0.4, 0.035, 0.42, w, 0, 0.345, 0); box(g, 0.035, 0.2, 0.42, w, -0.215, 0.78, 0);
  for (const s of [-1, 1]) { box(g, 0.035, 0.84 - FL, 0.035, leg, -0.215 - 0.03, (0.84 + FL) / 2, s * 0.17); box(g, 0.035, 0.33 - FL, 0.035, leg, 0.17, (0.33 + FL) / 2, s * 0.17); }
  shadowAll(g); return g; }

// ---------- класс ----------
export function makeRoom() {
  const g = new THREE.Group(); const R = ROOM; const T = 0.28;
  const wallT = canvasTex(64, 512, (c, W, H) => { c.fillStyle = '#fbeecb'; c.fillRect(0, 0, W, H); c.fillStyle = '#58b0a6'; c.fillRect(0, H * 0.62, W, H); c.fillStyle = '#ffffff'; c.fillRect(0, H * 0.612, W, 9); });
  const wall = M3(wallT, { roughness: 0.9 }), cut = sm(0xf2ece0, { roughness: 0.9 }), white = sm(0xffffff, { roughness: 0.5 }), brick = M3(TX.brick(4, [186, 92, 62]).map); brick.map.repeat.set(2, 2);
  const W = (x0, x1, y0, y1, z0, z1, mats) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mats); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; m.userData.shell = true; /* стены и потолок не бросают тень — солнце светит в класс */ g.add(m); return m; };
  // стены: у каждого куска uv.y = высота, чтобы панель совпадала
  const fixV = (m, y0, y1) => { const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, (y0 + uv.getY(i) * (y1 - y0)) / R.h); return m; };
  const H = R.h, Z = R.zb;
  fixV(W(R.x0 - T, R.x0, 0, H, Z - T, 0, [wall, brick, cut, cut, cut, brick]), 0, H); fixV(W(R.x1, R.x1 + T, 0, H, Z - T, 0, [brick, wall, cut, cut, cut, brick]), 0, H);
  const wins = [[-3.5, -1.9], [-1.0, 0.6], [1.5, 3.1]], WY = [1.35, 2.65]; let px = R.x0;
  const back = (x0, x1, y0, y1) => fixV(W(x0, x1, y0, y1, Z - T, Z, [cut, cut, cut, cut, wall, brick]), y0, y1);
  for (const [a, b] of wins) { back(px, a, 0, H); back(a, b, 0, WY[0]); back(a, b, WY[1], H); px = b; } back(px, R.x1, 0, H);
  const skyT = canvasTex(256, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4aa4ff'); gr.addColorStop(1, '#cfefff'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; for (const [x, y, s] of [[70, 70, 1], [100, 58, 0.8], [190, 110, 0.9]]) { c.beginPath(); c.roundRect(x - 34 * s, y - 12 * s, 68 * s, 24 * s, 8); c.fill(); } c.fillStyle = '#5aa04a'; c.fillRect(0, h * 0.84, w, h); c.fillStyle = '#3f8a3a'; c.fillRect(20, h * 0.6, 60, 70); c.fillRect(180, h * 0.68, 50, 50); });
  for (const [a, b] of wins) { const s = new THREE.Mesh(new THREE.PlaneGeometry(b - a, WY[1] - WY[0]), new THREE.MeshBasicMaterial({ map: skyT })); s.position.set((a + b) / 2, (WY[0] + WY[1]) / 2, Z - T * 0.8); g.add(s);
    for (const x of [a, (a + b) / 2, b]) box(g, 0.07, WY[1] - WY[0], 0.1, white, x, (WY[0] + WY[1]) / 2, Z - 0.03); for (const y of [WY[0], WY[0] + 0.85, WY[1]]) box(g, b - a + 0.07, 0.07, 0.1, white, (a + b) / 2, y, Z - 0.03);
    box(g, b - a + 0.25, 0.05, 0.28, white, (a + b) / 2, WY[0] - 0.05, Z + 0.1);
    const pot = new THREE.Group(); box(pot, 0.18, 0.16, 0.16, sm(0xc8603a), 0, 0.08, 0); for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 1), sm(0x4f9a3e)); l.position.set(Math.cos(i * 1.7) * 0.07, 0.24 + (i % 2) * 0.08, Math.sin(i * 1.7) * 0.04); pot.add(l); } pot.position.set(a + 0.4, WY[0] - 0.02, Z + 0.12); g.add(pot); }
  for (const [x0, x1] of [[R.x0, R.x1]]) box(g, x1 - x0, 0.1, 0.03, white, (x0 + x1) / 2, FL + 0.05, Z + 0.015);
  // потолок + лампы
  W(R.x0 - T, R.x1 + T, H, H + 0.25, Z - T, 0, [brick, brick, cut, sm(0xfbf8f0, { emissive: 0xfff4e0, emissiveIntensity: 0.42 }), cut, brick]);
  for (const x of [-2.6, 0.4, 3.4]) for (const z of [-1.4, -4]) box(g, 1.3, 0.06, 0.22, sm(0xffffff, { emissive: 0xfff6e0, emissiveIntensity: 0.55 }), x, H - 0.05, z);
  // плакаты на задней стене (в простенках) и часы над окнами
  const poster = (w, h, x, y, draw) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M3(canvasTex(384, Math.round(384 * h / w), draw))); m.position.set(x, y, Z + 0.02); m.receiveShadow = true; g.add(m); };
  poster(0.62, 0.82, -1.45, 1.95, (c, w, h) => { c.fillStyle = '#ffd21f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1d2230'; c.lineWidth = 14; c.strokeRect(7, 7, w - 14, h - 14); c.fillStyle = '#1d2230'; c.textAlign = 'center'; c.font = '800 130px Mont, sans-serif'; c.fillText('2×2', w / 2, h * 0.45); c.fillText('=4', w / 2, h * 0.75); });
  poster(0.62, 0.82, 1.05, 1.95, (c, w, h) => { c.fillStyle = '#7ad0ff'; c.fillRect(0, 0, w, h); c.fillStyle = '#4aa84a'; for (const [x, y, a, b] of [[60, 120, 120, 100], [200, 90, 130, 90], [110, 270, 90, 130], [250, 280, 90, 80]]) { c.beginPath(); c.roundRect(x, y, a, b, 26); c.fill(); } c.strokeStyle = '#fff'; c.lineWidth = 16; c.strokeRect(8, 8, w - 16, h - 16); });
  poster(1.3, 0.8, 4.2, 1.95, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8402a'; c.fillRect(0, 0, w, h * 0.3); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '800 46px Mont, sans-serif'; c.fillText('НЕ СПАТЬ!', w / 2, h * 0.21); c.fillStyle = '#1d2230'; c.fillRect(w * 0.3, h * 0.45, w * 0.4, 14); c.fillRect(w * 0.3, h * 0.6, w * 0.4, 14); c.fillRect(w * 0.3, h * 0.75, w * 0.25, 14); });
  // доска на правой стене, полочка с мелом
  const bw = 3.3, bh = 1.4, bz = -2.35, by = 1.75; const bc = document.createElement('canvas'); bc.width = 1024; bc.height = 434; const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 8;
  const bd = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), M3(bt, { roughness: 0.75 })); bd.rotation.y = -Math.PI / 2; bd.position.set(R.x1 - 0.05, by, bz); bd.receiveShadow = true; g.add(bd);
  const fr = sm(0xc98a44); for (const s of [-1, 1]) { box(g, 0.08, 0.09, bw + 0.16, fr, R.x1 - 0.04, by + s * (bh / 2 + 0.03), bz); box(g, 0.08, bh + 0.12, 0.09, fr, R.x1 - 0.04, by, bz + s * (bw / 2 + 0.03)); } box(g, 0.16, 0.03, bw, fr, R.x1 - 0.1, by - bh / 2 - 0.06, bz); box(g, 0.04, 0.03, 0.1, white, R.x1 - 0.12, by - bh / 2 - 0.03, bz + 0.6);
  let last = -1; const lines = ['E = mc²    F = ma', 'a² + b² = c²', '2x + 7 = 1984', 'x = ?!']; const total = lines.join('').length;
  g.userData.board = (k) => { const n = Math.round(k * total); if (n === last) return; last = n; const c = bc.getContext('2d'); c.fillStyle = '#1f5a48'; c.fillRect(0, 0, 1024, 434); const r = rng(4); for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(255,255,255,0.03)'; c.fillRect(r() * 900, r() * 400, 100 + r() * 200, 14); }
    c.fillStyle = '#ffffff'; c.font = '800 74px Mont, sans-serif'; let q = n; lines.forEach((l, i) => { const s = l.slice(0, Math.max(0, q)); q -= l.length; c.fillText(s, 60, 96 + i * 98); }); bt.needsUpdate = true; };
  // стол учителя с глобусом (дальний правый угол)
  const td = new THREE.Group(); box(td, 0.75, 0.05, 1.5, sm(0xa8683a), 0, 0.72, 0); for (const s of [-1, 1]) box(td, 0.65, 0.68, 0.05, sm(0x8a5230), 0, 0.37, s * 0.68); box(td, 0.03, 0.5, 1.36, sm(0x9a5e34), -0.3, 0.44, 0); const gl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), sm(0x3a9ad8)); gl.position.set(0, 1.0, 0.4); td.add(gl); box(td, 0.14, 0.03, 0.14, sm(0x333333), 0, 0.76, 0.4); cyl(td, 0.015, 0.015, 0.12, sm(0x333333), 0, 0.82, 0.4, 8); for (let i = 0; i < 4; i++) box(td, 0.24, 0.04, 0.32, sm([0xd8402a, 0x3a8ad8, 0xf4c02a, 0x4aa84a][i]), 0, 0.77 + i * 0.04, -0.35); td.position.set(3.9, FL, -4.55); g.add(td);
  shadowAll(g); g.userData.globe = gl; for (const o of g.children) if (o.userData.shell) o.castShadow = false; return g;
}
// фасад школы вокруг разреза: крылья, второй этаж, вывеска, крыша
export function makeFacade() {
  const g = new THREE.Group(); const R = ROOM; const x0 = R.x0 - 0.28, x1 = R.x1 + 0.28, y1 = R.h + 0.25, Y = 6.4; const bT = TX.brick(4, [186, 92, 62]).map;
  const wallAt = (a, b, c, d) => { const G = new THREE.BoxGeometry(b - a, d - c, 6); const p = G.attributes.position, uv = G.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + p.getZ(i)) / 3, p.getY(i) / 3); const m = new THREE.Mesh(G, M3(bT)); m.position.set((a + b) / 2, (c + d) / 2, -3.02); m.castShadow = m.receiveShadow = true; g.add(m); };
  const L = x0 - 3.4, Rr = x1 + 3.4; wallAt(L, x0, 0, Y); wallAt(x1, Rr, 0, Y); wallAt(x0, x1, y1, Y);
  const white = sm(0xffffff, { roughness: 0.5 }), glass = sm(0x8ad0ff, { roughness: 0.15, emissive: 0x3a8ad8, emissiveIntensity: 0.25 });
  const win = (x, y) => { box(g, 1.3, 1.5, 0.08, white, x, y, 0.0); for (const a of [-0.3, 0.3]) for (const b of [-0.35, 0.35]) box(g, 0.52, 0.6, 0.06, glass, x + a, y + b, 0.03); box(g, 1.5, 0.08, 0.2, white, x, y - 0.8, 0.05); };
  for (const x of [L + 1.7, Rr - 1.7]) { win(x, 1.75); win(x, 4.9); } for (const x of [-3.2, 4.1]) win(x, 4.9);
  box(g, Rr - L + 0.5, 0.3, 6.5, sm(0xf2ece0), (L + Rr) / 2, Y + 0.15, -3); box(g, Rr - L + 0.1, 0.35, 6.2, sm(0xb04a32), (L + Rr) / 2, Y + 0.45, -3);
  const sg = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.25, 0.12), [white, white, white, white, M3(canvasTex(1024, 290, (c, w, h) => { c.fillStyle = '#2a6ab8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 16; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 190px Mont, sans-serif'; c.fillText('ШКОЛА', w / 2, h / 2 + 10); })), white]); sg.position.set(0.45, 4.9, 0.06); g.add(sg);
  shadowAll(g); g.traverse((o) => { if (o.isMesh) o.castShadow = false; }); return g;
}

// ---------- бункер под партой ----------
export function makeBunker() {
  const g = new THREE.Group(); const B = BUNK, y = B.y0 + 0.05; const pl = TX.planks(6); pl.map.repeat.set(2, 1.4);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(B.x1 - B.x0, 0.05, B.zd), M3(pl.map)); fl.position.set((B.x0 + B.x1) / 2, B.y0 + 0.025, -B.zd / 2); g.add(fl);
  const wp = TX.planks(9, ['#c89a66', '#b88a56', '#d4a676', '#aa7e4e']); wp.map.repeat.set(2.3, 1.1); const bw = new THREE.Mesh(new THREE.PlaneGeometry(B.x1 - B.x0, B.y1 - B.y0), M3(wp.map)); bw.position.set((B.x0 + B.x1) / 2, (B.y0 + B.y1) / 2, -B.zd + 0.01); g.add(bw);
  const beam = sm(0x8a5a2e); for (const x of [-2.1, -1.1, 0.9, 1.9]) box(g, 0.13, 0.11, B.zd - 0.04, beam, x, B.y1 - 0.06, -B.zd / 2); for (const x of [B.x0 + 0.07, B.x1 - 0.07]) for (const z of [-0.12, -B.zd + 0.09]) box(g, 0.12, B.y1 - B.y0 - 0.06, 0.12, beam, x, (B.y0 + B.y1) / 2 + 0.02, z);
  const rug = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.02, 1.5), M3(canvasTex(256, 160, (c, W, H) => { c.fillStyle = '#7a3ac8'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ffd21f'; c.lineWidth = 9; c.strokeRect(12, 12, W - 24, H - 24); c.fillStyle = '#ff7ad8'; for (let i = 0; i < 5; i++) { c.save(); c.translate(38 + i * 45, H / 2); c.rotate(Math.PI / 4); c.fillRect(-14, -14, 28, 28); c.restore(); } }))); rug.position.set(-0.55, y + 0.012, -1.35); g.add(rug);
  const bag = new THREE.Mesh(block(1.05, 0.58, 0.95, 0.2), sm(0xf08a2a, { roughness: 0.75 })); bag.position.set(-1.35, y + 0.22, -1.75); g.add(bag); const bagB = new THREE.Mesh(block(0.95, 0.72, 0.36, 0.16), sm(0xf08a2a, { roughness: 0.75 })); bagB.position.set(-1.5, y + 0.5, -2.18); bagB.rotation.y = 0.5; g.add(bagB);
  // полка со снеками, ящик-столик, мини-вентилятор, учебники
  const sh = new THREE.Group(); for (const yy of [0, 0.42]) box(sh, 1.15, 0.04, 0.3, beam, 0, yy, 0); for (const s of [-1, 1]) box(sh, 0.04, 0.46, 0.3, beam, s * 0.56, 0.21, 0); const cols = [0xe8302a, 0xffb21f, 0x3a8ae8, 0x7ac83a, 0xff5aa8, 0xf4f4f4]; for (let i = 0; i < 12; i++) box(sh, 0.13, 0.2 + hash(i) * 0.08, 0.1, sm(cols[i % 6]), -0.45 + (i % 6) * 0.18, 0.14 + Math.floor(i / 6) * 0.42, 0.03); sh.position.set(1.45, y + 0.95, -B.zd + 0.18); g.add(sh);
  const cr = new THREE.Group(); box(cr, 0.7, 0.42, 0.5, sm(0xc48a4a), 0, 0.21, 0); for (const yy of [0.1, 0.32]) box(cr, 0.72, 0.05, 0.52, sm(0x9a6430), 0, yy, 0); cr.position.set(1.5, y, -1.9); g.add(cr);
  const cup = new THREE.Group(); box(cup, 0.13, 0.18, 0.13, sm(0xe8302a), 0, 0.09, 0); box(cup, 0.02, 0.14, 0.02, sm(0xffffff), 0.02, 0.24, 0); cup.position.set(1.35, y + 0.42, -1.85); g.add(cup); box(g, 0.3, 0.1, 0.22, sm(0xffc83a), 1.65, y + 0.47, -1.85);
  const post = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.72), M3(canvasTex(512, 320, (c, W, H) => { c.fillStyle = '#ffd21f'; c.fillRect(0, 0, W, H); c.strokeStyle = '#1d2230'; c.lineWidth = 14; c.strokeRect(7, 7, W - 14, H - 14); c.fillStyle = '#e8302a'; c.beginPath(); c.roundRect(W / 2 - 70, 42, 140, 98, 24); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(W / 2 - 22, 62); c.lineTo(W / 2 + 34, 91); c.lineTo(W / 2 - 22, 120); c.fill(); c.fillStyle = '#1d2230'; c.font = '800 66px Mont, sans-serif'; c.textAlign = 'center'; c.fillText('ПОДПИШИСЬ', W / 2, 238); }))); post.position.set(-0.05, y + 1.5, -B.zd + 0.03); g.add(post);
  const gar = []; for (let i = 0; i < 17; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: [0xff4a4a, 0xffd21f, 0x4ad86a, 0x4aa4ff][i % 4], toneMapped: false })); b.position.set(B.x0 + 0.3 + i * 0.265, B.y1 - 0.2 - 0.1 * Math.sin(i / 16 * Math.PI * 3) ** 2, -B.zd + 0.1); g.add(b); gar.push(b); }
  // лампа под потолком
  box(g, 0.012, 0.22, 0.012, sm(0x222222), -1.05, B.y1 - 0.2, -1.3); box(g, 0.3, 0.1, 0.3, sm(0x2a8a6a), -1.05, B.y1 - 0.34, -1.3); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c0, toneMapped: false })); bulb.position.set(-1.05, B.y1 - 0.42, -1.3); g.add(bulb);
  shadowAll(g); bulb.castShadow = false; for (const b of gar) b.castShadow = false; g.userData = { gar }; return g;
}
export function makeLadder() { const g = new THREE.Group(); const w = sm(0xb07a42); const h = -BUNK.y0 - 0.08; for (const s of [-1, 1]) box(g, 0.05, h, 0.05, w, 0, h / 2, s * 0.2); for (let y = 0.25; y < h; y += 0.3) box(g, 0.04, 0.04, 0.42, w, 0, y, 0); g.position.set(HOLE.x1 - 0.04, BUNK.y0 + 0.05, -0.6); shadowAll(g); return g; }

// ---------- люк: щит из досок с куском линолеума сверху; начало координат — закрытое положение ----------
export function makeLid() { const g = new THREE.Group(); g.add(linoSlab(HOLE.x0 - 0.04, HOLE.x1 + 0.04, HOLE.z0 - 0.0, -0.14, FL + 0.012, FL + 0.03)); box(g, HOLE.x1 - HOLE.x0 - 0.02, 0.035, 0.1, sm(0xb07a42), (HOLE.x0 + HOLE.x1) / 2, FL - 0.012, -0.35); box(g, HOLE.x1 - HOLE.x0 - 0.02, 0.035, 0.1, sm(0xb07a42), (HOLE.x0 + HOLE.x1) / 2, FL - 0.012, -0.85); shadowAll(g); return g; }

// ---------- рюкзак: открыт сверху, земля внутри растёт (fill 0..1) ----------
export function makeBackpack() { const g = new THREE.Group(); const m = sm(0xd8402a), d = sm(0x9a2a1e); const body = new THREE.Group(); g.add(body);
  for (const s of [-1, 1]) { box(body, 0.05, 0.46, 0.34, m, s * 0.2, 0.23, 0); box(body, 0.45, 0.46, 0.05, m, 0, 0.23, s * 0.16); } box(body, 0.42, 0.05, 0.32, m, 0, 0.03, 0); box(body, 0.32, 0.22, 0.07, d, 0, 0.15, 0.2); box(body, 0.1, 0.03, 0.02, sm(0xf4c02a), 0, 0.2, 0.245);
  for (const s of [-1, 1]) box(body, 0.07, 0.36, 0.05, d, s * 0.11, 0.24, -0.2); const flap = box(g, 0.42, 0.04, 0.3, d, 0, 0.5, -0.3); flap.rotation.x = 0.9;
  const soil = new THREE.Group(); const sM = sm(0x8a5230, { roughness: 1 }); box(soil, 0.35, 0.3, 0.27, sM, 0, -0.05, 0); for (let i = 0; i < 7; i++) { const c = box(soil, 0.12, 0.1, 0.12, i % 3 ? sM : sm(0xb07a42), (hash(i) - 0.5) * 0.24, 0.1 + hash(i * 3) * 0.06, (hash(i * 5) - 0.5) * 0.16); c.rotation.set(i, i * 2, 0); } g.add(soil);
  shadowAll(g); g.userData.fill = (k) => { soil.visible = k > 0.02; soil.position.y = 0.12 + 0.3 * k; const w = 1 + 0.14 * k; body.scale.set(w, 1, w); }; g.userData.fill(0); return g; }

// ---------- кукла: худи и джинсы героя, вместо головы — мяч, примотанный скотчем ----------
export function makeDoll(o) {
  const d = new BlockyChar({ ...o, top: 'hoodie' }); d.skull.visible = d.faceMesh.visible = d.hair.visible = false; d.head.children.forEach((c) => (c.visible = false));
  d.spine.children.forEach((c) => { if (c.isMesh && c.material === d.M.skin) c.visible = false; });
  const paper = sm(0xf4f1ea, { roughness: 0.95 });
  for (const h of d.hands) { h.children.forEach((c) => (c.visible = false)); for (let i = 0; i < 4; i++) { const p = box(h, 0.09, 0.07, 0.09, paper, (hash(i * 3) - 0.5) * 0.07, 0.05 - hash(i) * 0.05, (hash(i * 7) - 0.5) * 0.08); p.rotation.set(i, i * 2, i); } }
  const neck = new THREE.Group(); d.spine.add(neck); const dk = box(neck, 0.26, 0.012, 0.18, sm(0x0c3a38), 0, 0.694, 0); // ворот
  const hood = new THREE.Group(); d.spine.add(hood); const hM = sm(o.coat, { roughness: 0.5 }); const hm = new THREE.Mesh(block(0.42, 0.2, 0.14, 0.06), hM); hm.position.set(0, 0.64, -0.19); hood.add(hm);
  const stuff = new THREE.Group(); d.spine.add(stuff); for (let i = 0; i < 6; i++) { const p = box(stuff, 0.1, 0.09, 0.09, i === 2 ? sm(0x3a8ad8) : i === 4 ? sm(0xf4c02a) : paper, (hash(i * 3) - 0.5) * 0.18, 0.7 + hash(i) * 0.03, (hash(i * 7) - 0.5) * 0.12); p.rotation.set(i, i * 2, i); }
  // мяч: баскетбольный, с нарисованным маркером лицом (+z)
  const ball = new THREE.Group(); d.head.add(ball); ball.position.set(0, 0.27, 0.02);
  const bt = canvasTex(1024, 512, (c, W, H) => { c.fillStyle = '#ee7a24'; c.fillRect(0, 0, W, H); const r = rng(3); for (let i = 0; i < 5000; i++) { c.fillStyle = 'rgba(120,45,5,0.2)'; c.fillRect(r() * W, r() * H, 3, 3); }
    c.strokeStyle = '#3a1a0a'; c.lineWidth = 11; c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W * 0.12, H / 2); c.moveTo(W * 0.38, H / 2); c.lineTo(W, H / 2); c.stroke(); for (const x of [0, 0.5, 0.75]) { c.beginPath(); c.moveTo(x * W, 0); c.lineTo(x * W, H); c.stroke(); }
    // лицо по центру u = 0.25 (направление +z)
    const x = W * 0.25, y = H * 0.47; c.strokeStyle = c.fillStyle = '#16161a'; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * 48, y - 24, 14, 20, 0, 0, 7); c.fill(); c.lineWidth = 11; c.beginPath(); c.moveTo(x + s * 70, y - 66); c.lineTo(x + s * 26, y - 60); c.stroke(); } c.lineWidth = 12; c.beginPath(); c.moveTo(x - 48, y + 30); c.quadraticCurveTo(x, y + 78, x + 48, y + 30); c.stroke(); });
  const bm = new THREE.Mesh(new THREE.SphereGeometry(0.265, 40, 28), M3(bt, { roughness: 0.6 })); ball.add(bm);
  const tapes = new THREE.Group(); d.head.add(tapes); tapes.position.set(0, 0.27, 0.02); const tM = sm(0xb8c0c8, { roughness: 0.35, metalness: 0.3, side: THREE.DoubleSide }); const strips = [];
  for (const [rx, rz, w] of [[1.57, 0, 0.085], [1.57, 0.0, 0.075], [1.2, 0.0, 0.075]]) { const g = new THREE.CylinderGeometry(0.271, 0.271, w, 48, 1, true); const m = new THREE.Mesh(g, tM); m.rotation.set(rx, 0, rz); m.rotation.x += strips.length === 1 ? 0.42 : strips.length === 2 ? -0.1 : 0; m.scale.setScalar(1 + strips.length * 0.006); tapes.add(m); strips.push(m); }
  const nt = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.09, 24, 1, true), tM); nt.position.y = -0.25; tapes.add(nt); strips.push(nt);
  shadowAll(d.group);
  d.group.traverse((o2) => { if (o2.userData.decal) o2.castShadow = false; });
  d.ball = ball; d.tapes = tapes; d.stuff = stuff; d.setTape = (k) => strips.forEach((m, i) => { const u = Math.min(1, Math.max(0, k * strips.length - i)); m.visible = u > 0.02; const n = m.geometry.index.count; m.geometry.setDrawRange(0, Math.floor(u * n / 6) * 6); });
  return d;
}

// ---------- мелкие предметы ----------
export function makeTapeRoll() { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.026, 8, 20), sm(0xb8c0c8, { roughness: 0.35, metalness: 0.3 })); g.add(m); shadowAll(g); return g; }
export function makePointer() { const g = new THREE.Group(); box(g, 0.03, 0.95, 0.03, sm(0xd8a45a), 0, -0.42, 0); box(g, 0.045, 0.2, 0.045, sm(0x5a2a1a), 0, 0.02, 0); box(g, 0.034, 0.05, 0.034, sm(0xe8302a), 0, -0.9, 0); shadowAll(g); return g; }
export function makeJournal() { const g = new THREE.Group(); for (const s of [-1, 1]) { const p = box(g, 0.2, 0.02, 0.32, sm(0x2a5ab8), s * 0.1, 0, 0); p.rotation.z = s * 0.15; const q = box(g, 0.18, 0.015, 0.3, sm(0xffffff), s * 0.095, 0.016, 0); q.rotation.z = s * 0.15; } shadowAll(g); return g; }
export function makePhone() { const g = new THREE.Group(); box(g, 0.13, 0.25, 0.018, sm(0x16181c, { roughness: 0.3 }), 0, 0, 0);
  const c = document.createElement('canvas'); c.width = 128; c.height = 240; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.232), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); s.position.z = 0.0102; g.add(s);
  box(g, 0.03, 0.03, 0.008, sm(0x3a3f48), 0.035, 0.085, -0.012);
  g.userData.draw = (time) => { const q = c.getContext('2d'); const u = (time * 0.7) % 1, off = (u > 0.75 ? (u - 0.75) / 0.25 : 0), n = Math.floor(time * 0.7); for (let k = 0; k < 2; k++) { const y = (k - off) * 240; q.fillStyle = ['#ff5a7a', '#3ac8d8', '#ffc83a', '#7a5af0'][(n + k) % 4]; q.fillRect(0, y, 128, 240); q.fillStyle = 'rgba(255,255,255,0.85)'; q.beginPath(); q.roundRect(34, y + 80, 60, 60, 14); q.fill(); q.fillRect(14, y + 190, 70, 9); q.fillRect(14, y + 208, 46, 9); q.fillStyle = '#fff'; q.fillRect(106, y + 120, 14, 14); q.fillRect(106, y + 150, 14, 14); } t.needsUpdate = true; };
  g.children[0].castShadow = true; return g; }
export function makeBook(col) { const g = new THREE.Group(); box(g, 0.2, 0.05, 0.27, sm(col), 0, 0, 0); box(g, 0.19, 0.038, 0.262, sm(0xfbf6e8), 0.012, 0, 0); shadowAll(g); return g; }
export function makeCrowbar() { const g = new THREE.Group(); const m = sm(0x3a4a9a, { roughness: 0.35, metalness: 0.4 }); box(g, 0.03, 0.55, 0.03, m, 0, -0.2, 0); const h = box(g, 0.03, 0.03, 0.12, m, 0, -0.47, 0.04); h.rotation.x = 0.4; shadowAll(g); return g; }
export function makeTrowel() { const g = new THREE.Group(); box(g, 0.035, 0.22, 0.035, sm(0xe8a02a), 0, 0, 0); box(g, 0.02, 0.1, 0.02, metal(0x9aa0a8), 0, -0.15, 0); box(g, 0.15, 0.2, 0.025, metal(0xb0b8c0, 0.4), 0, -0.28, 0); shadowAll(g); return g; }
// очки и пучок училки
export function dressTeacher(ch) { const blk = sm(0x1a1a1e, { roughness: 0.3 }); const gl = new THREE.Group(); ch.head.add(gl);
  for (const s of [-1, 1]) { const x = s * 0.1, w = 0.17, h = 0.12, z = 0.25, y = 0.297; box(gl, w, 0.018, 0.018, blk, x, y + h / 2, z); box(gl, w, 0.018, 0.018, blk, x, y - h / 2, z); for (const k of [-1, 1]) box(gl, 0.018, h, 0.018, blk, x + k * w / 2, y, z); box(gl, 0.016, 0.018, 0.27, blk, s * 0.262, y + 0.03, 0.12); box(gl, 0.09, 0.018, 0.018, blk, s * 0.222, y + 0.03, z); }
  const hM = ch.M.hair; const bun = new THREE.Mesh(block(0.26, 0.24, 0.26, 0.09), hM); bun.position.set(0, 0.68, -0.08); ch.head.add(bun); const tie = new THREE.Mesh(block(0.2, 0.04, 0.2, 0.015), sm(0xd8302a)); tie.position.set(0, 0.575, -0.08); ch.head.add(tie);
  shadowAll(gl); bun.castShadow = tie.castShadow = true; }
