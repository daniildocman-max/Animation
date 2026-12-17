// Models for «Бункер дома»: дом в разрезе (спальня + кухня), люк с электрозамком и ковром, обустроенный бункер
// (телевизор с игрой, приставка, кресло-мешок, полка с припасами, лампа, лестница), вентиляция с кустом,
// холодильник с дверью на петле, полками, фальшивой задней стенкой и вырезаемым дном, еда, инструменты.
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
import * as TX from '../tex.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

export const FL = 0.05; // верх пола в доме

// ---------- дом: стены с обоями, срез спереди (z = 0), окна, двери, потолок и крыша ----------
export function makeHouse() {
  const g = new THREE.Group();
  const paper = (c1, c2, seed) => canvasTex(512, 512, (c, W, H) => { c.fillStyle = c1; c.fillRect(0, 0, W, H); const r = rng(seed); c.fillStyle = c2;
    for (let y = 0; y < H; y += 64) for (let x = (y / 64) % 2 ? 32 : 0; x < W; x += 64) { c.beginPath(); c.arc(x + 16, y + 16, 7, 0, 7); c.fill(); }
    for (let i = 0; i < 2000; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'; c.fillRect(r() * W, r() * H, 2, 2); } }, [3, 3]);
  const bedP = new THREE.MeshStandardMaterial({ map: paper('#8ec0e6', '#b6d8f2', 3), roughness: 0.9 });   // спальня — голубые обои
  const kitP = new THREE.MeshStandardMaterial({ map: paper('#f4e2a8', '#e8cf86', 5), roughness: 0.9 });   // кухня — тёплые
  const cut = sm(0xf2ece0, { roughness: 0.9 }); const outer = sm(0xe8d6b8, { roughness: 0.85 });
  const brickT = TX.brick(4); brickT.map.repeat.set(2, 2); const outerB = new THREE.MeshStandardMaterial({ map: brickT.map, roughness: 0.9 });
  const W = (x0, x1, y0, y1, z0, z1, mats) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mats); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const H = 2.9, ZB = -4.2, T = 0.25;
  // [px, nx, py, ny, pz, nz]
  W(-4.3 - T, -4.3, 0, H, ZB - T, 0, [bedP, outerB, cut, cut, cut, outerB]);              // левая наружная
  W(6.9, 6.9 + T, 0, H, ZB - T, 0, [outerB, kitP, cut, cut, cut, outerB]);               // правая наружная
  W(1.5, 1.7, 0, H, ZB, 0, [kitP, bedP, cut, cut, cut, cut]);                              // перегородка
  // задняя стена с проёмами: дверь спальни x 0.3..1.2, окно спальни x -2.1..-0.8; дверь кухни x 2.0..2.8, окно кухни x 4.9..6.3
  const back = (x0, x1, y0, y1, P) => W(x0, x1, y0, y1, ZB - T, ZB, [cut, cut, cut, cut, P, outerB]);
  back(-4.3, -2.1, 0, H, bedP); back(-2.1, -0.8, 0, 1.1, bedP); back(-2.1, -0.8, 2.2, H, bedP); back(-0.8, 0.3, 0, H, bedP); back(0.3, 1.2, 2.15, H, bedP); back(1.2, 1.5, 0, H, bedP);
  back(1.7, 2.0, 0, H, kitP); back(2.0, 2.8, 2.15, H, kitP); back(2.8, 4.9, 0, H, kitP); back(4.9, 6.3, 0, 1.2, kitP); back(4.9, 6.3, 2.2, H, kitP); back(6.3, 6.9, 0, H, kitP);
  // плинтусы
  for (const [x0, x1] of [[-4.3, 0.3], [1.2, 1.5], [1.7, 2.0], [2.8, 6.9]]) W(x0, x1, FL, FL + 0.1, ZB, ZB + 0.03, sm(0xf4f0e8));
  // окна: рама, стекло, небо за окном
  const win = (x0, x1, y0, y1) => { const sky = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4aa4ff'); gr.addColorStop(1, '#cfefff'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#5aa04a'; c.fillRect(0, h * 0.78, w, h); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(w * 0.3, h * 0.3, 26, 10, 0, 0, 7); c.fill(); }), toneMapped: true }));
    sky.position.set((x0 + x1) / 2, (y0 + y1) / 2, ZB - T - 0.01); g.add(sky); const fr = sm(0xffffff, { roughness: 0.5 });
    for (const x of [x0, (x0 + x1) / 2, x1]) box(g, 0.06, y1 - y0, T + 0.04, fr, x, (y0 + y1) / 2, ZB - T / 2);
    for (const y of [y0, (y0 + y1) / 2, y1]) box(g, x1 - x0 + 0.06, 0.06, T + 0.04, fr, (x0 + x1) / 2, y, ZB - T / 2);
    box(g, x1 - x0 + 0.2, 0.05, 0.22, fr, (x0 + x1) / 2, y0 - 0.02, ZB + 0.08); };
  win(-2.1, -0.8, 1.1, 2.2); win(4.9, 6.3, 1.2, 2.2);
  // потолок и крыша
  W(-4.3 - T, 6.9 + T, H, H + 0.22, ZB - T, 0, [cut, cut, sm(0x8a5a3a), sm(0xf8f6f0), cut, cut]);
  { const sh = new THREE.Shape(); const x0 = -4.3 - T - 0.45, x1 = 6.9 + T + 0.45, xm = (x0 + x1) / 2; sh.moveTo(x0, 0); sh.lineTo(x1, 0); sh.lineTo(xm, 1.9); sh.closePath();
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 4.9, bevelEnabled: false }), [sm(0xb04a32, { roughness: 0.8 }), sm(0xe8d6b8)]); roof.position.set(0, H + 0.22, -4.9); roof.castShadow = true; g.add(roof); }
  // двери (полотно на петле, открывается внутрь комнаты)
  const door = (x0, x1, col) => { const piv = new THREE.Group(); piv.position.set(x0, FL, ZB + 0.02); g.add(piv); const d = new THREE.Group(); piv.add(d); const m = sm(col, { roughness: 0.55 });
    box(d, x1 - x0 - 0.02, 2.08, 0.05, m, (x1 - x0) / 2, 1.04, 0.0); for (const y of [0.55, 1.45]) box(d, x1 - x0 - 0.2, 0.6, 0.02, sm(new THREE.Color(col).multiplyScalar(0.85).getHex()), (x1 - x0) / 2, y, 0.03);
    const kn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), metal(0xd8b040)); kn.position.set(x1 - x0 - 0.12, 1.0, 0.06); d.add(kn);
    for (const x of [x0 - 0.05, x1 + 0.05]) box(g, 0.08, 2.15, 0.06, sm(0xf4f0e8), x, 2.15 / 2, ZB + 0.01); box(g, x1 - x0 + 0.18, 0.08, 0.06, sm(0xf4f0e8), (x0 + x1) / 2, 2.17, ZB + 0.01);
    shadowAll(piv); return piv; };
  g.userData.bedDoor = door(0.3, 1.2, 0xc8884a); g.userData.kitDoor = door(2.0, 2.8, 0xe8e2d4);
  // за дверями — коридор (чтобы проём не светился небом)
  box(g, 3.0, 2.4, 0.05, sm(0xd8c8a8), 1.5, 1.2, ZB - 1.4);
  for (const x of [-0.2, 3.3]) box(g, 0.05, 2.4, 1.2, sm(0xd8c8a8), x, 1.2, ZB - 0.8);
  box(g, 3.5, 0.05, 1.2, sm(0x8a6a4a), 1.55, 0.02, ZB - 0.8);
  shadowAll(g); return g;
}

// ---------- мебель спальни и кухни ----------
export function makeBedroom() {
  const g = new THREE.Group();
  // кровать у задней стены слева
  const bed = new THREE.Group(); box(bed, 1.9, 0.32, 1.05, sm(0x8a5a32), 0, 0.26, 0); box(bed, 1.8, 0.18, 0.98, sm(0xf4f4f4), 0, 0.5, 0); box(bed, 1.3, 0.12, 1.0, sm(0x3a7ad8), 0.28, 0.62, 0.0);
  box(bed, 0.42, 0.12, 0.62, sm(0xffffff), -0.68, 0.64, 0); box(bed, 0.08, 0.9, 1.05, sm(0x7a4a22), -0.95, 0.45, 0); for (const [x, z] of [[-0.9, -0.48], [0.9, -0.48], [-0.9, 0.48], [0.9, 0.48]]) box(bed, 0.08, 0.12, 0.08, sm(0x6a4020), x, 0.06, z);
  bed.position.set(-3.25, FL, -3.55); bed.rotation.y = 0; g.add(bed); bed.rotation.y = Math.PI / 2; bed.position.set(-3.65, FL, -3.1);
  // тумбочка с лампой, постеры, полка с игрушками
  const ns = new THREE.Group(); box(ns, 0.45, 0.5, 0.4, sm(0xa06a3a), 0, 0.25, 0); box(ns, 0.05, 0.3, 0.05, sm(0x333333), 0, 0.65, 0); box(ns, 0.22, 0.16, 0.22, sm(0xffe08a, { emissive: 0xffc04a, emissiveIntensity: 0.3 }), 0, 0.86, 0); ns.position.set(-2.55, FL, -3.85); g.add(ns);
  const poster = (txt, col, x, y, w = 0.7, h = 0.9) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: canvasTex(256, 330, (c, W, H) => { c.fillStyle = col; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.moveTo(W * 0.2, H * 0.75); c.lineTo(W * 0.5, H * 0.2); c.lineTo(W * 0.8, H * 0.75); c.fill(); c.fillStyle = '#111'; c.font = '800 44px Mont, sans-serif'; c.textAlign = 'center'; c.fillText(txt, W / 2, H * 0.9); c.strokeStyle = '#fff'; c.lineWidth = 10; c.strokeRect(5, 5, W - 10, H - 10); }), roughness: 0.7 })); m.position.set(x, y, -4.19); g.add(m); };
  poster('ROCK', '#e8502a', -3.4, 1.85); poster('GAME', '#7a3ad8', -0.35, 1.6, 0.55, 0.7);
  // письменный стол справа
  const desk = new THREE.Group(); box(desk, 1.1, 0.05, 0.55, sm(0xf4f0e8), 0, 0.75, 0); for (const x of [-0.5, 0.5]) box(desk, 0.05, 0.75, 0.5, sm(0xd8d4cc), x, 0.375, 0); box(desk, 0.5, 0.32, 0.03, sm(0x222222), 0, 1.0, -0.15); box(desk, 0.46, 0.28, 0.01, new THREE.MeshStandardMaterial({ color: 0x3a8ad8, emissive: 0x2a6ab8, emissiveIntensity: 0.6 }), 0, 1.0, -0.133);
  desk.position.set(1.05, FL, -2.2); desk.rotation.y = -Math.PI / 2; g.add(desk);
  const chair = new THREE.Group(); box(chair, 0.42, 0.06, 0.42, sm(0xe8402a), 0, 0.46, 0); box(chair, 0.42, 0.45, 0.05, sm(0xe8402a), 0, 0.72, -0.2); cyl(chair, 0.03, 0.03, 0.42, sm(0x333333), 0, 0.23, 0, 8); chair.position.set(0.5, FL, -2.2); chair.rotation.y = -Math.PI / 2; g.add(chair);
  shadowAll(g); return g;
}
export function makeKitchen() {
  const g = new THREE.Group(); const cab = sm(0xf4f0e8, { roughness: 0.5 }), top = sm(0x5a5a60, { roughness: 0.4 });
  const counter = new THREE.Group(); box(counter, 2.1, 0.86, 0.6, cab, 0, 0.43, 0); box(counter, 2.14, 0.05, 0.64, top, 0, 0.885, 0);
  for (let i = 0; i < 3; i++) { box(counter, 0.66, 0.76, 0.02, sm(0x6ab0c8, { roughness: 0.5 }), -0.7 + i * 0.7, 0.43, 0.305); box(counter, 0.18, 0.03, 0.03, metal(0xcccccc), -0.7 + i * 0.7, 0.72, 0.325); }
  // плита с конфорками и кастрюлей, мойка
  box(counter, 0.6, 0.02, 0.5, sm(0x222222), 0.62, 0.92, 0); for (const [x, z] of [[0.48, -0.12], [0.76, -0.12], [0.48, 0.12], [0.76, 0.12]]) cyl(counter, 0.08, 0.08, 0.012, sm(0x444444), x, 0.935, z, 16);
  const pot = new THREE.Group(); cyl(pot, 0.13, 0.12, 0.18, metal(0xc8ccd0, 0.3), 0, 0.09, 0, 18); cyl(pot, 0.135, 0.135, 0.02, sm(0xd8302a), 0, 0.19, 0, 18); pot.position.set(0.48, 0.94, 0.1); counter.add(pot);
  box(counter, 0.5, 0.03, 0.38, metal(0xb8bcc0, 0.25), -0.55, 0.91, 0); cyl(counter, 0.02, 0.02, 0.3, metal(0xc8ccd0), -0.55, 1.05, -0.2, 8);
  counter.position.set(5.8, FL, -3.85); g.add(counter);
  // навесные шкафы
  const up = new THREE.Group(); box(up, 0.6, 0.7, 0.36, cab, 0, 0, 0); box(up, 0.56, 0.66, 0.02, sm(0x6ab0c8), 0, 0, 0.19); up.position.set(4.6, 1.95, -4.0); g.add(up); const up2 = up.clone(); up2.position.x = 6.6; g.add(up2);
  // стол со стульями и вазой
  const table = new THREE.Group(); box(table, 1.2, 0.05, 0.8, sm(0xc8884a), 0, 0.76, 0); for (const [x, z] of [[-0.52, -0.32], [0.52, -0.32], [-0.52, 0.32], [0.52, 0.32]]) box(table, 0.05, 0.76, 0.05, sm(0x8a5a2a), x, 0.38, z);
  const fruit = new THREE.Group(); cyl(fruit, 0.16, 0.1, 0.08, sm(0xffffff), 0, 0.82, 0, 16); for (let i = 0; i < 4; i++) { const a = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), sm([0xd8302a, 0x7ac83a, 0xffb21f, 0xd8302a][i])); a.position.set(Math.cos(i * 1.6) * 0.07, 0.9, Math.sin(i * 1.6) * 0.07); fruit.add(a); } table.add(fruit);
  table.position.set(5.6, FL, -1.9); g.add(table);
  for (const x of [5.0, 6.2]) { const ch = new THREE.Group(); box(ch, 0.4, 0.05, 0.4, sm(0xc8884a), 0, 0.45, 0); box(ch, 0.05, 0.45, 0.4, sm(0xc8884a), x < 5.5 ? -0.18 : 0.18, 0.7, 0); for (const [a, b] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) box(ch, 0.04, 0.45, 0.04, sm(0x8a5a2a), a, 0.225, b); ch.position.set(x, FL, -1.9); g.add(ch); }
  // часы на стене
  const clk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 24), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#222'; c.lineWidth = 6; c.beginPath(); c.moveTo(64, 64); c.lineTo(64, 24); c.moveTo(64, 64); c.lineTo(94, 70); c.stroke(); }) })); clk.rotation.x = Math.PI / 2; clk.position.set(3.4, 2.2, -4.17); g.add(clk);
  shadowAll(g); return g;
}

// ---------- люк: металлическая рама + крышка на петле (слева) с электрозамком; ковёр клеится сверху ----------
export const HATCH = { x0: -1.45, x1: -0.55, z0: -1.0, z1: 0.0 };
export function makeHatch() {
  const g = new THREE.Group(); const steel = metal(0x7a828c, 0.35), dark = metal(0x4a5058, 0.45);
  const { x0, x1, z0, z1 } = HATCH; const w = x1 - x0, d = z1 - z0;
  // рама (кольцо из 4 брусков) — врезана в пол
  box(g, w + 0.1, 0.06, 0.05, steel, (x0 + x1) / 2, FL - 0.02, z0 - 0.0); box(g, w + 0.1, 0.06, 0.05, steel, (x0 + x1) / 2, FL - 0.02, z1 - 0.025);
  box(g, 0.05, 0.06, d, steel, x0 - 0.0, FL - 0.02, (z0 + z1) / 2); box(g, 0.05, 0.06, d, steel, x1, FL - 0.02, (z0 + z1) / 2);
  // крышка: пивот на левой кромке
  const piv = new THREE.Group(); piv.position.set(x0 + 0.03, FL, (z0 + z1) / 2); g.add(piv); const lid = new THREE.Group(); piv.add(lid);
  const lw = w - 0.06, ld = d - 0.08;
  box(lid, lw, 0.05, ld, steel, lw / 2, -0.005, 0);
  for (const s of [-1, 1]) { box(lid, lw - 0.06, 0.012, 0.05, dark, lw / 2, 0.022, s * ld * 0.3); }
  for (const [a, b] of [[0.05, -1], [lw - 0.05, -1], [0.05, 1], [lw - 0.05, 1]]) { const r = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), dark); r.position.set(a, 0.022, b * (ld / 2 - 0.04)); lid.add(r); }
  // петли
  for (const s of [-1, 1]) cyl(g, 0.025, 0.025, 0.12, dark, x0 + 0.02, FL + 0.01, (z0 + z1) / 2 + s * 0.3, 10).rotation.x = Math.PI / 2;
  // электрозамок: панель с кнопками + светодиод (у передней кромки крышки), ригели
  const pad = new THREE.Group(); box(pad, 0.16, 0.025, 0.11, sm(0x1a1c20, { roughness: 0.4 }), 0, 0, 0);
  for (let i = 0; i < 9; i++) box(pad, 0.026, 0.01, 0.02, sm(0xd8dce0), -0.04 + (i % 3) * 0.035, 0.015, -0.03 + Math.floor(i / 3) * 0.027);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.02), new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff2a2a, emissiveIntensity: 2.5 })); led.position.set(0.055, 0.016, -0.03); pad.add(led);
  pad.position.set(lw - 0.14, 0.03, ld / 2 - 0.1); lid.add(pad);
  const bolts = []; for (const s of [-1, 1]) { const b = box(lid, 0.1, 0.03, 0.04, metal(0xc8b060, 0.3), lw - 0.02, -0.01, s * 0.22); bolts.push(b); }
  // ковёр (появляется позже, лежит на крышке и поднимается вместе с ней)
  const rugT = canvasTex(512, 512, (c, W, H) => { c.fillStyle = '#b8302a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#f2d08a'; c.lineWidth = 18; c.strokeRect(30, 30, W - 60, H - 60); c.strokeStyle = '#2a3a7a'; c.lineWidth = 12; c.strokeRect(62, 62, W - 124, H - 124);
    c.fillStyle = '#f2d08a'; c.save(); c.translate(W / 2, H / 2); c.rotate(Math.PI / 4); c.fillRect(-90, -90, 180, 180); c.fillStyle = '#2a3a7a'; c.fillRect(-55, -55, 110, 110); c.fillStyle = '#b8302a'; c.fillRect(-25, -25, 50, 50); c.restore();
    c.fillStyle = '#f2d08a'; for (const [x, y] of [[110, 110], [W - 110, 110], [110, H - 110], [W - 110, H - 110]]) { c.beginPath(); c.arc(x, y, 22, 0, 7); c.fill(); }
    const r = rng(3); for (let i = 0; i < 4000; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)'; c.fillRect(r() * W, r() * H, 2, 3); } });
  const rug = new THREE.Group(); const rm = new THREE.MeshStandardMaterial({ map: rugT, roughness: 0.95 });
  // ковёр больше люка: вправо и назад (вперёд нельзя — плоскость разреза z = 0)
  const RX0 = -0.02, RX1 = lw + 0.32, RZ0 = -(ld / 2 + 0.45), RZ1 = ld / 2 + 0.03;
  const rg = new THREE.Mesh(new THREE.BoxGeometry(RX1 - RX0, 0.025, RZ1 - RZ0), [sm(0xa02820), sm(0xa02820), rm, sm(0xa02820), sm(0xa02820), sm(0xa02820)]); rg.position.set((RX0 + RX1) / 2, 0.062, (RZ0 + RZ1) / 2); rug.add(rg);
  for (const x of [RX0 - 0.02, RX1 + 0.02]) for (let i = 0; i < 18; i++) box(rug, 0.05, 0.008, 0.012, sm(0xf2e0b0), x, 0.057, RZ0 + 0.05 + i * (RZ1 - RZ0 - 0.1) / 17);
  lid.add(rug);
  shadowAll(g); g.userData = { piv, lid, led, bolts, rug, pad, lw, ld }; return g;
}

// ---------- бункер ----------
export const BUNK = { x0: -3.6, x1: 1.6, y0: -2.9, y1: -0.75, zd: 3.3 };
export function gameTex() { // экран игры (рисуется каждый кадр: dynamic)
  const c = document.createElement('canvas'); c.width = 384; c.height = 216; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.userData = { draw(time, on) { const g = c.getContext('2d'), W = c.width, H = c.height;
    if (!on) { g.fillStyle = '#0a0c10'; g.fillRect(0, 0, W, H); t.needsUpdate = true; return; }
    const sky = g.createLinearGradient(0, 0, 0, H * 0.55); sky.addColorStop(0, '#5a2a8a'); sky.addColorStop(0.6, '#ff6a5a'); sky.addColorStop(1, '#ffc46a'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(W * 0.5, H * 0.5, 30, Math.PI, 0); g.fill();
    for (let i = 0; i < 14; i++) { const bx = ((i * 37 - time * 18) % (W + 60) + W + 60) % (W + 60) - 30; const bh = 30 + hash(i) * 60; g.fillStyle = i % 2 ? '#2a1a4a' : '#3a2458'; g.fillRect(bx, H * 0.55 - bh, 26, bh); g.fillStyle = '#ffd86a'; for (let k = 0; k < 4; k++) g.fillRect(bx + 5 + (k % 2) * 10, H * 0.55 - bh + 8 + Math.floor(k / 2) * 14, 5, 6); }
    g.fillStyle = '#3a3a48'; g.beginPath(); g.moveTo(0, H); g.lineTo(W * 0.42, H * 0.55); g.lineTo(W * 0.58, H * 0.55); g.lineTo(W, H); g.fill();
    g.fillStyle = '#2a7a3a'; g.beginPath(); g.moveTo(0, H * 0.55); g.lineTo(W * 0.42, H * 0.55); g.lineTo(0, H); g.fill(); g.beginPath(); g.moveTo(W, H * 0.55); g.lineTo(W * 0.58, H * 0.55); g.lineTo(W, H); g.fill();
    g.fillStyle = '#f4f0d0'; for (let k = 0; k < 8; k++) { const u = ((k / 8 + time * 1.4) % 1); const y = H * 0.55 + u * u * H * 0.45; const w = 2 + u * 10, h = 3 + u * 16; g.fillRect(W / 2 - w / 2, y, w, h); }
    // пальмы
    for (const [px, s] of [[40, 1], [W - 50, -1]]) { g.strokeStyle = '#1a1030'; g.lineWidth = 5; g.beginPath(); g.moveTo(px, H * 0.62); g.quadraticCurveTo(px + s * 8, H * 0.4, px + s * 4, H * 0.25); g.stroke(); g.fillStyle = '#1a1030'; for (let k = 0; k < 5; k++) { g.save(); g.translate(px + s * 4, H * 0.25); g.rotate(-1.4 + k * 0.7); g.beginPath(); g.ellipse(18, 0, 20, 5, 0, 0, 7); g.fill(); g.restore(); } }
    // машина игрока
    const cx = W / 2 + Math.sin(time * 1.3) * 30; g.fillStyle = '#e8302a'; g.beginPath(); g.roundRect(cx - 34, H - 52, 68, 30, 8); g.fill(); g.fillStyle = '#ff5a4a'; g.beginPath(); g.roundRect(cx - 24, H - 68, 48, 20, 6); g.fill();
    g.fillStyle = '#1a1a22'; g.fillRect(cx - 36, H - 26, 14, 10); g.fillRect(cx + 22, H - 26, 14, 10); g.fillStyle = '#ffec8a'; g.fillRect(cx - 30, H - 46, 10, 6); g.fillRect(cx + 20, H - 46, 10, 6);
    // интерфейс: мини-карта и звёзды
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(34, H - 34, 26, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#7ad8ff'; g.fillRect(31, H - 38, 6, 8);
    g.fillStyle = '#fff'; for (let k = 0; k < 5; k++) { g.save(); g.translate(W - 20 - k * 18, 18); g.beginPath(); for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? 3 : 7; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.globalAlpha = k < 2 ? 1 : 0.3; g.fill(); g.restore(); }
    g.globalAlpha = 1; t.needsUpdate = true; } };
  return t;
}
export function makeBunkerInterior() {
  const g = new THREE.Group(); const B = BUNK;
  const pl = TX.planks(6); pl.map.repeat.set(2, 2);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(B.x1 - B.x0, 0.05, B.zd), new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.8 })); floor.position.set((B.x0 + B.x1) / 2, B.y0 + 0.025, -B.zd / 2); floor.receiveShadow = true; g.add(floor);
  const wpl = TX.planks(9, ['#b88a5a', '#a87a4a', '#c4966a', '#9a6e44']); wpl.map.repeat.set(2.5, 1.2);
  const backW = new THREE.Mesh(new THREE.PlaneGeometry(B.x1 - B.x0, B.y1 - B.y0), new THREE.MeshStandardMaterial({ map: wpl.map, roughness: 0.85 })); backW.position.set((B.x0 + B.x1) / 2, (B.y0 + B.y1) / 2, -B.zd + 0.01); backW.receiveShadow = true; g.add(backW);
  // балки потолка (кроме шахты)
  for (const x of [-3.3, -2.3, -0.1, 0.9]) box(g, 0.14, 0.12, B.zd - 0.02, sm(0x7a4a22), x, B.y1 - 0.06, -B.zd / 2);
  for (const x of [-3.5, 1.5]) box(g, 0.12, B.y1 - B.y0, 0.12, sm(0x7a4a22), x, (B.y0 + B.y1) / 2, -B.zd + 0.08);
  // коврик
  const rug = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.02, 1.5), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#2a6ab8'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ffd21f'; c.lineWidth = 10; c.strokeRect(14, 14, W - 28, H - 28); for (let i = 0; i < 6; i++) { c.strokeStyle = i % 2 ? '#7ad8ff' : '#1a4a8a'; c.lineWidth = 6; c.beginPath(); c.moveTo(30, 50 + i * 30); c.lineTo(W - 30, 50 + i * 30); c.stroke(); } }) }));
  rug.position.set(-0.6, B.y0 + 0.06, -1.9); rug.receiveShadow = true; g.add(rug);
  // ТВ-тумба + ТВ (экран развёрнут к креслу и камере)
  const tvG = new THREE.Group(); box(tvG, 1.0, 0.42, 0.42, sm(0x2a2a30), 0, 0.21, 0); box(tvG, 0.96, 0.02, 0.38, sm(0x3a3a44), 0, 0.2, 0.0);
  const tvTex = gameTex(); const scr = new THREE.MeshStandardMaterial({ map: tvTex, emissive: 0xffffff, emissiveMap: tvTex, emissiveIntensity: 1.0, roughness: 0.3 });
  const tv = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.74, 0.06), [sm(0x111111), sm(0x111111), sm(0x111111), sm(0x111111), scr, sm(0x111111)]); tv.position.set(0, 0.95, -0.05); tvG.add(tv);
  box(tvG, 0.06, 0.2, 0.06, sm(0x111111), 0, 0.5, -0.05);
  tvG.position.set(1.05, B.y0 + 0.05, -2.35); tvG.rotation.y = -1.0; g.add(tvG);
  // приставка (место на тумбе) и колонки
  for (const s of [-1, 1]) box(tvG, 0.14, 0.42, 0.14, sm(0x1a1a1e), s * 0.62, 0.21 + 0.0, 0.0).position.y = 0.21;
  // кресло-мешок
  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), sm(0xe8a02a, { roughness: 0.7 })); bag.scale.set(1.15, 0.62, 1.05); bag.position.set(-1.65, B.y0 + 0.33, -1.85); bag.castShadow = bag.receiveShadow = true; g.add(bag);
  // полка с припасами (пустеет)
  const shelf = new THREE.Group(); for (const y of [0.0, 0.42, 0.84]) box(shelf, 0.95, 0.04, 0.32, sm(0x8a5a32), 0, y, 0); for (const x of [-0.46, 0.46]) box(shelf, 0.04, 0.9, 0.32, sm(0x7a4a22), x, 0.43, 0);
  shelf.position.set(-2.85, B.y0 + 0.55, -B.zd + 0.2); g.add(shelf);
  const snacks = []; { const cols = [0xd8302a, 0xffb21f, 0x3a8ae8, 0x7ac83a, 0xe85aa8, 0xffffff]; for (let i = 0; i < 10; i++) { const row = Math.floor(i / 5); const m = box(shelf, 0.13, 0.22, 0.1, sm(cols[i % 6], { roughness: 0.5 }), -0.36 + (i % 5) * 0.18, 0.15 + row * 0.42, 0.02); snacks.push(m); } }
  // матрас + подушка слева, плакат «ПОДПИШИСЬ», часы, вешалка
  box(g, 0.95, 0.2, 1.9, sm(0x5a8a4a), -3.05, B.y0 + 0.15, -1.25); box(g, 0.75, 0.12, 0.4, sm(0xf4f4f4), -3.05, B.y0 + 0.31, -0.55);
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.62), new THREE.MeshStandardMaterial({ map: canvasTex(512, 334, (c, W, H) => { c.fillStyle = '#ffd21f'; c.fillRect(0, 0, W, H); c.strokeStyle = '#111'; c.lineWidth = 16; c.strokeRect(8, 8, W - 16, H - 16); c.fillStyle = '#e8302a'; c.beginPath(); c.roundRect(W / 2 - 70, 40, 140, 100, 24); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(W / 2 - 22, 62); c.lineTo(W / 2 + 34, 90); c.lineTo(W / 2 - 22, 118); c.fill(); c.fillStyle = '#111'; c.font = '800 70px Mont, sans-serif'; c.textAlign = 'center'; c.font = '800 60px Mont, sans-serif'; c.fillText('ПОДПИШИСЬ', W / 2, 250); }), roughness: 0.7 }));
  poster.position.set(-0.55, B.y0 + 1.42, -B.zd + 0.02); g.add(poster);
  // лампа под потолком (тёплая), мини-холодильник-ящик со снеками и гирлянда
  cyl(g, 0.006, 0.006, 0.35, sm(0x222222), -1.9, B.y1 - 0.2, -1.6, 4); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c0, toneMapped: false })); bulb.position.set(-1.9, B.y1 - 0.42, -1.6); g.add(bulb);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.2, 0.14, 16, 1, true), sm(0x2a6a4a, { side: THREE.DoubleSide })); shade.position.set(-1.9, B.y1 - 0.36, -1.6); g.add(shade);
  const garland = []; for (let i = 0; i < 16; i++) { const x = B.x0 + 0.3 + i * 0.3; const y = B.y1 - 0.18 - 0.08 * Math.sin((i / 15) * Math.PI * 3) ** 2; const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: [0xff4a4a, 0xffd21f, 0x4ad86a, 0x4aa4ff][i % 4], toneMapped: false })); b.position.set(x, y, -B.zd + 0.08); g.add(b); garland.push(b); }
  // лестница в шахте люка
  const lad = new THREE.Group(); const w = sm(0x9aa0a8, { metalness: 0.5, roughness: 0.4 }); for (const s of [-1, 1]) box(lad, 0.04, 2.95, 0.04, w, s * 0.22, 2.95 / 2, 0); for (let y = 0.25; y < 2.9; y += 0.3) box(lad, 0.44, 0.035, 0.035, w, 0, y, 0);
  lad.position.set(-1.405, B.y0 + 0.02, -0.5); lad.rotation.y = Math.PI / 2; g.add(lad); // вдоль левой стенки шахты — из камеры видна ребром
  // решётка вентиляции слева
  const grille = new THREE.Group(); box(grille, 0.04, 0.34, 0.34, metal(0x9aa0a8), 0, 0, 0); for (let i = 0; i < 4; i++) box(grille, 0.05, 0.03, 0.3, metal(0x5a6068), 0.0, -0.12 + i * 0.08, 0); grille.position.set(B.x0 + 0.03, -1.05, -0.35); g.add(grille);
  shadowAll(g); bulb.castShadow = false; poster.castShadow = false;
  g.userData = { tvTex, scr, snacks, shelf, bag, tvG, lad, bulb, garland, grille, floor };
  return g;
}

// приставка (белые панели + чёрный корпус, без логотипов) и геймпад
export function makeConsole() { const g = new THREE.Group(); box(g, 0.09, 0.4, 0.26, sm(0x18181c, { roughness: 0.35 }), 0, 0.2, 0); for (const s of [-1, 1]) box(g, 0.025, 0.44, 0.3, sm(0xf4f4f6, { roughness: 0.3 }), s * 0.055, 0.22, 0);
  const l = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.3, 0.01), new THREE.MeshBasicMaterial({ color: 0x5ab8ff, toneMapped: false })); l.position.set(0, 0.22, 0.131); g.add(l); shadowAll(g); return g; }
export function makeGamepad() { const g = new THREE.Group(); const m = sm(0x22242a, { roughness: 0.4 }); box(g, 0.2, 0.05, 0.1, m, 0, 0, 0); for (const s of [-1, 1]) { box(g, 0.06, 0.05, 0.1, m, s * 0.09, -0.01, 0.05); const b = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), sm(s > 0 ? 0xe8302a : 0x3a8ae8)); b.position.set(s * 0.06, 0.03, 0); g.add(b); } shadowAll(g); return g; }

// ---------- вентиляция: труба из бункера под двором и вверх, грибок-оголовок ----------
export const VENT_PTS = [V3(-3.55, -1.05, -0.35), V3(-5.6, -1.05, -0.35), V3(-5.6, 0.55, -0.35)];
export function makeVent() { const g = new THREE.Group(); const m = metal(0x8a929c, 0.35);
  const cp = new THREE.CurvePath(); for (let i = 0; i < VENT_PTS.length - 1; i++) cp.add(new THREE.LineCurve3(VENT_PTS[i], VENT_PTS[i + 1]));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(cp, 120, 0.09, 12), m); tube.castShadow = tube.receiveShadow = true; g.add(tube);
  const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), m); elbow.position.copy(VENT_PTS[1]); g.add(elbow);
  const head = new THREE.Group(); cyl(head, 0.2, 0.2, 0.06, m, 0, 0.18, 0, 16); cyl(head, 0.1, 0.1, 0.16, m, 0, 0.08, 0, 12); head.position.copy(VENT_PTS[2]); g.add(head);
  shadowAll(g); g.userData = { tube, elbow, head, len: VENT_PTS[0].distanceTo(VENT_PTS[1]) + VENT_PTS[1].distanceTo(VENT_PTS[2]) }; return g; }

// ---------- холодильник: x — глубина (дверь на x0, слева), z — ширина; срез: боковая стенка +z снимается ----------
export const FR = { x0: 3.575, x1: 4.425, z0: -0.95, z1: -0.15, y0: FL + 0.06, y1: FL + 1.92, fake: 3.88 };
export function foodTex() { return canvasTex(512, 900, (c, W, H) => { // «нарисованная» полная полка (фальшивая стенка)
  c.fillStyle = '#eef6fa'; c.fillRect(0, 0, W, H); const sh = [180, 400, 620, 820];
  for (const y of sh) { c.fillStyle = '#c8d8e0'; c.fillRect(0, y, W, 14); c.fillStyle = 'rgba(0,0,0,0.08)'; c.fillRect(0, y + 14, W, 22); }
  const r = rng(11); const items = (y0) => { let x = 16; while (x < W - 60) { const k = Math.floor(r() * 6); const w = 60 + r() * 50, h = 80 + r() * 90; const y = y0 - h;
      const col = ['#e8302a', '#ffb21f', '#7ac83a', '#f4f4f4', '#e85aa8', '#c8884a'][k]; c.fillStyle = col;
      if (k === 0) { c.beginPath(); c.roundRect(x, y, w * 0.6, h, 10); c.fill(); c.fillStyle = '#fff'; c.fillRect(x, y + h * 0.35, w * 0.6, h * 0.25); x += w * 0.6 + 12; continue; }
      if (k === 1) { c.beginPath(); c.moveTo(x, y0); c.lineTo(x + w, y0); c.lineTo(x + w, y0 - h * 0.5); c.closePath(); c.fill(); c.fillStyle = '#e89a10'; for (let j = 0; j < 4; j++) { c.beginPath(); c.arc(x + w * (0.4 + j * 0.15), y0 - 12 - (j % 2) * 10, 5, 0, 7); c.fill(); } x += w + 12; continue; }
      if (k === 2) { for (let j = 0; j < 3; j++) { c.beginPath(); c.arc(x + 22 + j * 30, y0 - 22, 20, 0, 7); c.fill(); } x += 110; continue; }
      if (k === 3) { c.fillRect(x, y, w * 0.7, h); c.fillStyle = '#3a8ae8'; c.fillRect(x, y + h * 0.3, w * 0.7, h * 0.3); x += w * 0.7 + 12; continue; }
      if (k === 4) { c.beginPath(); c.roundRect(x, y0 - h * 0.55, w * 1.3, h * 0.55, 18); c.fill(); c.fillStyle = '#fff'; c.fillRect(x + 6, y0 - h * 0.55 + 8, w * 1.3 - 12, 10); x += w * 1.3 + 12; continue; }
      c.beginPath(); c.ellipse(x + w / 2, y0 - 24, w / 2, 24, 0, 0, 7); c.fill(); x += w + 12; } };
  for (const y of sh) items(y);
  c.fillStyle = '#d8e8f0'; c.fillRect(0, 0, 14, H); c.fillRect(W - 14, 0, 14, H); }); }
export function makeFood(kind, s = 1) { const g = new THREE.Group();
  if (kind === 0) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.18, 4, 10), sm(0xc8483a, { roughness: 0.5 })); m.rotation.z = Math.PI / 2; m.position.y = 0.04; g.add(m); }       // колбаса
  else if (kind === 1) { cyl(g, 0.035, 0.035, 0.2, sm(0xe8302a, { roughness: 0.3 }), 0, 0.1, 0, 12); cyl(g, 0.036, 0.036, 0.06, sm(0xffffff), 0, 0.1, 0, 12); }                         // газировка
  else if (kind === 2) { box(g, 0.14, 0.09, 0.1, sm(0xf2d06a), 0, 0.045, 0); box(g, 0.14, 0.02, 0.1, sm(0xf4f0e0), 0, 0.1, 0); const ch = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), sm(0xd8302a)); ch.position.set(0, 0.125, 0); g.add(ch); } // торт
  else if (kind === 3) { box(g, 0.08, 0.18, 0.08, sm(0xf4f4f4), 0, 0.09, 0); box(g, 0.082, 0.06, 0.082, sm(0x3a8ae8), 0, 0.08, 0); }                                                   // молоко
  else if (kind === 4) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), sm(0xc8884a)); b.scale.set(1, 0.8, 1); b.position.y = 0.05; g.add(b); cyl(g, 0.012, 0.012, 0.1, sm(0xf4f0e0), 0.07, 0.07, 0, 6).rotation.z = 1.0; } // курица
  else { box(g, 0.13, 0.07, 0.09, sm(0xffc83a), 0, 0.035, 0); }                                                                                                                 // сыр
  g.scale.setScalar(s); shadowAll(g); return g; }
export function makeFridge() {
  const g = new THREE.Group(); const F = FR; const wh = sm(0xf6f6f2, { roughness: 0.35 }), inner = sm(0xeaf2f6, { roughness: 0.6 }), edge = sm(0xd8dcde);
  const D = F.x1 - F.x0, Wd = F.z1 - F.z0, Hh = F.y1 - F.y0, th = 0.04, cx = (F.x0 + F.x1) / 2, cz = (F.z0 + F.z1) / 2;
  const B = (x0, x1, y0, y1, z0, z1, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  B(F.x1 - th, F.x1, F.y0, F.y1, F.z0, F.z1, wh);                       // задняя (у стены справа)
  B(F.x0, F.x1, F.y1 - th, F.y1, F.z0, F.z1, wh);                       // верх
  B(F.x0, F.x1, F.y0, F.y0 + th, F.z0, F.z0 + 0.12, wh); B(F.x0, F.x1, F.y0, F.y0 + th, F.z1 - 0.12, F.z1, wh); B(F.x0, 3.9, F.y0, F.y0 + th, F.z0, F.z1, wh); // дно с местом под вырез
  const cutPiece = B(3.9, F.x1 - th, F.y0, F.y0 + th, F.z0 + 0.12, F.z1 - 0.12, wh);
  B(F.x0, F.x1, F.y0, F.y1, F.z0, F.z0 + th, wh);                       // дальняя боковая
  const side = B(F.x0, F.x1, F.y0, F.y1, F.z1 - th, F.z1, wh);          // ближняя боковая (срез — скрывается)
  // внутренняя облицовка
  const lin = new THREE.Mesh(new THREE.PlaneGeometry(Wd - 2 * th, Hh - 2 * th), inner); lin.rotation.y = -Math.PI / 2; lin.position.set(F.x1 - th - 0.002, (F.y0 + F.y1) / 2, cz); g.add(lin);
  // ножки
  for (const [x, z] of [[F.x0 + 0.05, F.z0 + 0.05], [F.x1 - 0.05, F.z0 + 0.05], [F.x0 + 0.05, F.z1 - 0.05], [F.x1 - 0.05, F.z1 - 0.05]]) B(x - 0.025, x + 0.025, FL, F.y0, z - 0.025, z + 0.025, sm(0x333333));
  // полки (стекло-матовые, непрозрачные)
  const shelves = []; for (const y of [0.55, 0.98, 1.4]) shelves.push(B(F.x0 + 0.02, F.x1 - th, y, y + 0.02, F.z0 + th, F.z1 - th, sm(0xd8e8f0, { roughness: 0.3 })));
  // морозилка-перегородка
  B(F.x0 + 0.02, F.x1 - th, 1.62, 1.66, F.z0 + th, F.z1 - th, edge);
  // дверь: пивот на дальнем ребре (z0), открывается налево-назад
  const piv = new THREE.Group(); piv.position.set(F.x0, 0, F.z0); g.add(piv); const door = new THREE.Group(); piv.add(door);
  const dm = new THREE.Mesh(new THREE.BoxGeometry(0.06, Hh, Wd), [wh, wh, wh, wh, wh, wh]); dm.position.set(-0.03, (F.y0 + F.y1) / 2, Wd / 2); dm.castShadow = true; door.add(dm);
  box(door, 0.04, 0.5, 0.04, metal(0xc8ccd0, 0.25), -0.08, 1.15, Wd - 0.08); box(door, 0.01, Hh - 0.06, Wd - 0.06, inner, 0.005, (F.y0 + F.y1) / 2, Wd / 2);
  const mag = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.12), new THREE.MeshStandardMaterial({ map: canvasTex(128, 96, (c) => { c.fillStyle = '#ffd21f'; c.fillRect(0, 0, 128, 96); c.fillStyle = '#e8302a'; c.font = '800 30px Mont, sans-serif'; c.textAlign = 'center'; c.fillText('МАМА', 64, 58); }) })); mag.rotation.y = -Math.PI / 2; mag.position.set(-0.061, 1.4, 0.25); door.add(mag);
  for (const y of [0.4, 0.85]) { box(door, 0.1, 0.03, Wd - 0.1, edge, 0.06, y, Wd / 2); box(door, 0.012, 0.07, Wd - 0.1, edge, 0.105, y + 0.035, Wd / 2); }
  // фальшивая задняя стенка (с нарисованной едой) — плоскость поперёк, лицом к двери (−x)
  const fakeM = new THREE.MeshStandardMaterial({ map: foodTex(), roughness: 0.6 });
  const fake = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.56 - F.y0 - 0.01, Wd - 2 * th - 0.004), [edge, fakeM, edge, edge, edge, edge]); fake.position.set(F.fake, (F.y0 + th + 1.6) / 2, cz); fake.castShadow = true; g.add(fake);
  // еда: спереди (немного) и сзади (основная), список с местами
  const front = [], backF = []; let k = 0;
  for (const y of [F.y0 + th, 0.57, 1.0]) for (let i = 0; i < 3; i++) { const f = makeFood((k++) % 6, 1.0); f.position.set(3.98 + (i % 2) * 0.24 + (y > 0.6 ? 0.1 : 0), y, F.z0 + 0.16 + i * 0.24); f.rotation.y = hash(k) * 2; g.add(f); backF.push(f); }
  for (const y of [0.57, 1.0, 1.42]) { const f = makeFood((k++) % 6, 0.9); f.position.set(3.72, y, cz + (hash(k) - 0.5) * 0.3); g.add(f); front.push(f); }
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.06), new THREE.MeshBasicMaterial({ color: 0xfff6d8, toneMapped: false })); bulb.position.set(F.x0 + 0.15, 1.6, cz); g.add(bulb);
  g.userData = { piv, side, fake, cutPiece, backF, front, shelves, bulb };
  return g;
}

// ---------- инструменты ----------
export function makeCrowbar() { const g = new THREE.Group(); const m = sm(0xd8302a, { roughness: 0.4 }); box(g, 0.03, 0.6, 0.03, m, 0, -0.22, 0); box(g, 0.03, 0.03, 0.12, m, 0, -0.52, 0.05); shadowAll(g); return g; }
export function makeGrinder() { const g = new THREE.Group(); box(g, 0.08, 0.24, 0.08, sm(0x2a8a4a, { roughness: 0.4 }), 0, -0.08, 0); box(g, 0.1, 0.08, 0.1, sm(0x2a2a2a), 0, -0.22, 0.02);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.01, 20), metal(0xb8bcc0, 0.3)); disc.position.set(0, -0.24, 0.09); disc.rotation.x = Math.PI / 2; g.add(disc); shadowAll(g); g.userData.disc = disc; return g; }
export function makeWrench() { const g = new THREE.Group(); box(g, 0.03, 0.3, 0.015, metal(0x9aa0a8, 0.3), 0, -0.12, 0); box(g, 0.07, 0.05, 0.015, metal(0x9aa0a8, 0.3), 0, -0.28, 0); shadowAll(g); return g; }
export function makeChipsBag() { const g = new THREE.Group(); box(g, 0.2, 0.26, 0.07, new THREE.MeshStandardMaterial({ map: canvasTex(128, 160, (c) => { c.fillStyle = '#ffb21f'; c.fillRect(0, 0, 128, 160); c.fillStyle = '#e8302a'; c.beginPath(); c.ellipse(64, 70, 46, 30, -0.2, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '800 28px Mont, sans-serif'; c.textAlign = 'center'; c.fillText('ЧИПСЫ', 64, 80); }), roughness: 0.4 }), 0, -0.15, 0.02); shadowAll(g); return g; }
export function makeBasket() { const g = new THREE.Group(); const m = sm(0xc8a05a, { roughness: 0.8 }); box(g, 0.4, 0.04, 0.3, m, 0, 0.02, 0); for (const [w, d, x, z] of [[0.4, 0.03, 0, 0.14], [0.4, 0.03, 0, -0.14], [0.03, 0.3, 0.19, 0], [0.03, 0.3, -0.19, 0]]) box(g, w, 0.2, d, m, x, 0.12, z); shadowAll(g); return g; }
