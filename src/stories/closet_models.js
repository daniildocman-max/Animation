// Models for «Чулан под лестницей» (стиль 4): двухэтажный дом в разрезе (плоскость разреза z = 0), лестница вдоль разреза
// с самой широкой ступенькой-люком (крышка на скрытых мебельных петлях, стальные уголки, выдвижной деревянный упор,
// магнитный замок, щели под воском), чулан под лестницей (хлам, матрас, удлинитель, лампа), спальня наверху (кровать,
// шкаф с дверцами, дверь), гостиная внизу, телефон, лобзик, отвёртка, восковой карандаш, ящик с инструментами.
import * as THREE from 'three';
import { rng, canvasTex } from '../lib.js';
import { V3, sm, metal, box, cyl, shadowAll } from './bus_models.js';
import * as TX from '../tex.js';
export { V3, sm, metal, box, cyl, shadowAll };

export const FL = 0.05;            // верх пола 1-го этажа
export const H1 = 2.85, F2 = 3.05;  // потолок 1-го этажа, пол 2-го
export const HOUSE = { x0: -4.6, x1: 5.6, zb: -4.0, T: 0.25, roof: 5.95 };
export const ZS = -1.28;           // задняя стенка чулана (ширина лестницы z ∈ [ZS, 0])
export const RISE = 0.25;
// ступеньки: [x0, x1, верх]; №6 — самая широкая (люк)
export const STEPS = (() => { const a = []; let x = -2.4; for (let i = 0; i < 11; i++) { const run = i === 6 ? 0.9 : 0.3; a.push({ x0: x, x1: x + run, y: FL + (i + 1) * RISE }); x += run; } return a; })();
export const WIDE = 6;
export const STAIR_X1 = 1.5;       // верх лестницы (дальше — пол 2-го этажа)
export const stepY = (x) => { if (x < STEPS[0].x0) return FL; for (const s of STEPS) if (x < s.x1) return s.y; return F2; };
// люк: крышка внутри широкой ступеньки, петли у правого края (у подступенка №7)
const SW = STEPS[WIDE];
export const LID = { x0: SW.x0 + 0.06, x1: SW.x1 - 0.06, z0: ZS + 0.08, z1: -0.07, y: SW.y };
export const CL = { x0: STEPS[0].x0, x1: STAIR_X1, z0: ZS, z1: 0 }; // чулан

const woodTex = (seed, cols) => { const t = TX.planks(seed, cols); return t.map; };

// ---------- дом ----------
export function makeHouse() {
  const g = new THREE.Group();
  const paper = (c1, c2, seed, kind = 0) => canvasTex(512, 512, (c, W, H) => { c.fillStyle = c1; c.fillRect(0, 0, W, H); const r = rng(seed); c.fillStyle = c2;
    if (kind === 0) for (let y = 0; y < H; y += 64) for (let x = (y / 64) % 2 ? 32 : 0; x < W; x += 64) { c.beginPath(); c.arc(x + 16, y + 16, 7, 0, 7); c.fill(); }
    else for (let x = 0; x < W; x += 64) c.fillRect(x, 0, 22, H);
    for (let i = 0; i < 2000; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'; c.fillRect(r() * W, r() * H, 2, 2); } }, [3, 3]);
  const up = new THREE.MeshStandardMaterial({ map: paper('#8ec0e6', '#b6d8f2', 3), roughness: 0.9 });          // спальня — голубые обои
  const down = new THREE.MeshStandardMaterial({ map: paper('#f4e2a8', '#ead290', 5, 1), roughness: 0.9 });     // 1-й этаж — тёплые полосы
  const cut = sm(0xf2ece0, { roughness: 0.9 });
  const brickT = TX.brick(4); brickT.map.repeat.set(2, 2); const outerB = new THREE.MeshStandardMaterial({ map: brickT.map, roughness: 0.9 });
  const W = (x0, x1, y0, y1, z0, z1, mats) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mats); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const { x0: X0, x1: X1, zb: ZB, T } = HOUSE;
  // [px, nx, py, ny, pz, nz]
  for (const [y0, y1, P] of [[0, H1, down], [H1, F2 + 2.7, up]]) {
    W(X0 - T, X0, y0, y1, ZB - T, 0, [P, outerB, cut, cut, cut, outerB]);
    W(X1, X1 + T, y0, y1, ZB - T, 0, [outerB, P, cut, cut, cut, outerB]);
  }
  // задняя стена: внизу — окна гостиной и прихожей; вверху — дверь спальни (x 2.3..3.2) и окно (x -3.6..-2.2)
  const back = (x0, x1, y0, y1, P) => W(x0, x1, y0, y1, ZB - T, ZB, [cut, cut, cut, cut, P, outerB]);
  back(X0, -3.7, 0, H1, down); back(-3.7, -2.5, 0, 1.0, down); back(-3.7, -2.5, 2.1, H1, down); back(-2.5, 3.4, 0, H1, down); back(3.4, 4.8, 0, 1.0, down); back(3.4, 4.8, 2.1, H1, down); back(4.8, X1, 0, H1, down);
  const U0 = F2, U1 = F2 + 2.7;
  back(X0, -3.6, H1, U1, up); back(-3.6, -2.2, H1, U0 + 1.0, up); back(-3.6, -2.2, U0 + 2.1, U1, up); back(-2.2, 2.3, H1, U1, up); back(2.3, 3.2, U0 + 2.1, U1, up); back(3.2, X1, H1, U1, up);
  // перекрытие между этажами с проёмом над лестницей (x -2.4..1.5, z ZS..0)
  const slabM = [cut, cut, sm(0x9a6a3a), sm(0xf8f6f0), cut, cut];
  W(X0, -2.4, H1, F2 - 0.05, ZB, 0, slabM); W(STAIR_X1 + 0.01, X1, H1, F2 - 0.05, ZB, 0, slabM); W(-2.4, STAIR_X1, H1, F2 - 0.05, ZB, ZS, slabM); // верх перекрытия под паркетом — без совпадающих плоскостей (мерцание)
  // полы: паркет вверху, плитка-ламинат внизу
  const pl = TX.planks(4); pl.map.repeat.set(2, 2); const parquet = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.75 });
  const pl2 = TX.planks(9, ['#c89a62', '#b88a56', '#d2a46c', '#a87a4a']); pl2.map.repeat.set(2, 2); const lam = new THREE.MeshStandardMaterial({ map: pl2.map, roughness: 0.7 });
  const cutF = sm(0x8a5a32);
  const floor = (x0, x1, z0, z1, y, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.05, z1 - z0), [m, m, m, m, cutF, m]); o.position.set((x0 + x1) / 2, y - 0.025, (z0 + z1) / 2); o.receiveShadow = true; g.add(o); return o; };
  floor(X0, X1, ZB, 0, FL, lam);
  floor(X0, -2.4, ZB, 0, F2, parquet); floor(STAIR_X1, X1, ZB, 0, F2, parquet); floor(-2.4, STAIR_X1, ZB, ZS, F2, parquet);
  // потолок 2-го этажа и крыша
  W(X0 - T, X1 + T, U1, U1 + 0.22, ZB - T, 0, [cut, cut, sm(0x8a5a3a), sm(0xf8f6f0), cut, cut]);
  { const sh = new THREE.Shape(); const x0 = X0 - T - 0.45, x1 = X1 + T + 0.45, xm = (x0 + x1) / 2; sh.moveTo(x0, 0); sh.lineTo(x1, 0); sh.lineTo(xm, 2.1); sh.closePath();
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 4.75, bevelEnabled: false }), [sm(0xb04a32, { roughness: 0.8 }), sm(0xe8d6b8)]); roof.position.set(0, U1 + 0.22, -4.7); roof.castShadow = true; g.add(roof); }
  // плинтусы
  for (const [x0, x1, y] of [[X0, -3.7, FL], [-2.5, 3.4, FL], [4.8, X1, FL], [X0, 2.3, F2], [3.2, X1, F2]]) W(x0, x1, y, y + 0.1, ZB, ZB + 0.03, sm(0xf4f0e8));
  // окна: рама + небо за окном
  const win = (x0, x1, y0, y1) => { const sky = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4aa4ff'); gr.addColorStop(1, '#cfefff'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#5aa04a'; c.fillRect(0, h * 0.78, w, h); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(w * 0.3, h * 0.3, 26, 10, 0, 0, 7); c.fill(); }) }));
    sky.position.set((x0 + x1) / 2, (y0 + y1) / 2, ZB - T - 0.01); g.add(sky); const fr = sm(0xffffff, { roughness: 0.5 });
    for (const x of [x0, (x0 + x1) / 2, x1]) box(g, 0.06, y1 - y0, T + 0.04, fr, x, (y0 + y1) / 2, ZB - T / 2);
    for (const y of [y0, (y0 + y1) / 2, y1]) box(g, x1 - x0 + 0.06, 0.06, T + 0.04, fr, (x0 + x1) / 2, y, ZB - T / 2);
    box(g, x1 - x0 + 0.2, 0.05, 0.22, fr, (x0 + x1) / 2, y0 - 0.02, ZB + 0.08); };
  win(-3.7, -2.5, 1.0, 2.1); win(3.4, 4.8, 1.0, 2.1); win(-3.6, -2.2, U0 + 1.0, U0 + 2.1);
  // дверь спальни (полотно на петле, открывается в комнату) + коридор за ней
  const piv = new THREE.Group(); piv.position.set(2.3, F2, ZB + 0.02); g.add(piv); const d = new THREE.Group(); piv.add(d); const dm = sm(0xc8884a, { roughness: 0.55 });
  box(d, 0.88, 2.08, 0.05, dm, 0.45, 1.04, 0); for (const y of [0.55, 1.45]) box(d, 0.7, 0.6, 0.02, sm(0xa86a34), 0.45, y, 0.03);
  const kn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), metal(0xd8b040)); kn.position.set(0.78, 1.0, 0.06); d.add(kn);
  for (const x of [2.25, 3.25]) box(g, 0.08, 2.15, 0.06, sm(0xf4f0e8), x, F2 + 1.075, ZB + 0.01); box(g, 1.08, 0.08, 0.06, sm(0xf4f0e8), 2.75, F2 + 2.17, ZB + 0.01);
  box(g, 2.0, 2.4, 0.05, sm(0xd8c8a8), 2.75, F2 + 1.2, ZB - 1.6); for (const x of [1.8, 3.7]) box(g, 0.05, 2.4, 1.4, sm(0xd8c8a8), x, F2 + 1.2, ZB - 0.9); box(g, 2.0, 0.05, 1.4, sm(0x8a6a4a), 2.75, F2 + 0.02, ZB - 0.9);
  g.userData.door = piv;
  shadowAll(g); return g;
}

// ---------- лестница + чулан ----------
export function makeStairs() {
  const g = new THREE.Group();
  const tread = new THREE.MeshStandardMaterial({ map: woodTex(12, ['#b5773e', '#a86c36', '#bd7f44', '#9e6532']), roughness: 0.6 });
  tread.map.repeat.set(0.6, 0.6);
  const riserM = sm(0xf2ece0, { roughness: 0.7 }), cutM = sm(0x8a5a32);
  const D = -ZS; // ширина лестницы
  // ступеньки: проступь (с выступом-носиком влево) + подступенок
  STEPS.forEach((s, i) => {
    if (i !== WIDE) { const m = new THREE.Mesh(new THREE.BoxGeometry(s.x1 - s.x0 + 0.04, 0.05, D), [tread, tread, tread, tread, cutM, tread]); m.position.set((s.x0 + s.x1) / 2 - 0.02, s.y - 0.025, ZS / 2); g.add(m); }
    box(g, 0.035, RISE - 0.05, D, riserM, s.x0 + 0.018, s.y - 0.05 - (RISE - 0.05) / 2, ZS / 2);
  });
  box(g, 0.035, F2 - 0.05 - STEPS[10].y, D, riserM, STAIR_X1 + 0.018, (F2 - 0.05 + STEPS[10].y) / 2, ZS / 2);
  // широкая ступенька: цельная доска (до выпиливания) / рамка + крышка
  const s = STEPS[WIDE]; const sw = s.x1 - s.x0 + 0.04, scx = (s.x0 + s.x1) / 2 - 0.02;
  const full = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.05, D), [tread, tread, tread, tread, cutM, tread]); full.position.set(scx, s.y - 0.025, ZS / 2); g.add(full);
  const frame = new THREE.Group(); g.add(frame); const L = LID;
  box(frame, L.x0 - (s.x0 - 0.04), 0.05, D, tread, (L.x0 + s.x0 - 0.04) / 2, s.y - 0.025, ZS / 2);          // левая часть рамки (носик)
  box(frame, s.x1 - L.x1, 0.05, D, tread, (L.x1 + s.x1) / 2, s.y - 0.025, ZS / 2);                          // правая
  box(frame, L.x1 - L.x0, 0.05, L.z0 - ZS, tread, (L.x0 + L.x1) / 2, s.y - 0.025, (ZS + L.z0) / 2);        // задняя
  { const m = new THREE.Mesh(new THREE.BoxGeometry(L.x1 - L.x0, 0.05, -L.z1), [tread, tread, tread, tread, cutM, tread]); m.position.set((L.x0 + L.x1) / 2, s.y - 0.025, L.z1 / 2); frame.add(m); } // передняя (в разрезе)
  // крышка люка на пивоте у правого края (петли), открывается вверх-вправо: rotation.z < 0
  const lidPiv = new THREE.Group(); lidPiv.position.set(L.x1 - 0.004, s.y, (L.z0 + L.z1) / 2); g.add(lidPiv);
  const lid = new THREE.Group(); lidPiv.add(lid); const lw = L.x1 - L.x0 - 0.01, ld = L.z1 - L.z0 - 0.01;
  { const m = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.05, ld), [tread, tread, tread, tread, tread, tread]); m.position.set(-lw / 2 - 0.004, -0.025, 0); lid.add(m); }
  // скрытые мебельные петли (чашка в крышке + плечо на подступенке/рамке), снизу
  const hinges = new THREE.Group(); g.add(hinges); const hm = metal(0xb8bec6, 0.3);
  for (const zz of [L.z0 + 0.18, L.z1 - 0.18]) { const h = new THREE.Group(); h.position.set(L.x1, s.y - 0.05, zz);
    cyl(h, 0.035, 0.035, 0.014, hm, -0.06, -0.007, 0, 16); box(h, 0.14, 0.022, 0.05, hm, 0.0, -0.02, 0); box(h, 0.04, 0.09, 0.06, hm, 0.065, -0.03, 0); hinges.add(h); }
  // стальные уголки (4 шт.) под рамкой проёма — на них ложится крышка
  const brackets = []; const bm = metal(0x8a929c, 0.35);
  for (const [x, z, ry] of [[L.x0 + 0.04, L.z0 + 0.12, 0], [L.x0 + 0.04, L.z1 - 0.12, 0], [L.x1 - 0.12, L.z0 + 0.04, Math.PI / 2], [L.x1 - 0.18, L.z1 - 0.04, -Math.PI / 2]]) {
    const b = new THREE.Group(); box(b, 0.12, 0.012, 0.07, bm, 0, -0.006, 0); box(b, 0.012, 0.12, 0.07, bm, -0.055, -0.06, 0);
    for (const y of [-0.04, -0.09]) cyl(b, 0.008, 0.008, 0.016, metal(0x5a6068), -0.045, y, 0, 8).rotation.z = Math.PI / 2;
    b.position.set(x, s.y - 0.05, z); b.rotation.y = ry; g.add(b); brackets.push(b); }
  // выдвижной деревянный упор: Т-образный (стойка в направляющих на задней стенке + брус вдоль крышки), выдвигается вверх
  const propG = new THREE.Group(); g.add(propG); const pw = sm(0xd8a060, { roughness: 0.7 }), pd = sm(0x8a5a32);
  const PX = (L.x0 + L.x1) / 2 - 0.05;
  for (const y of [s.y - 0.62, s.y - 0.98]) { box(propG, 0.16, 0.06, 0.07, pd, PX, y, ZS + 0.035); }  // скобы-направляющие
  for (const sx of [-1, 1]) box(propG, 0.03, 0.5, 0.07, pd, PX + sx * 0.065, s.y - 0.8, ZS + 0.035);
  const prop = new THREE.Group(); propG.add(prop); box(prop, 0.09, 0.8, 0.07, pw, 0, -0.4, 0.0); box(prop, 0.1, 0.09, -ZS - 0.12, pw, 0, -0.045 + 0.0, (-ZS - 0.12) / 2 - 0.02);
  box(prop, 0.05, 0.05, 0.06, sm(0x6a4020), 0, -0.5, 0.065); // ручка
  prop.position.set(PX, s.y - 0.06, ZS + 0.035); // выдвинут (верх бруса касается крышки); история опускает y на 0.3, когда убран
  // магнитный замок: магнит на крышке снизу + ответная пластина на рамке (у левого края)
  const magM = sm(0xe8302a, { roughness: 0.4 }), magS = metal(0xc8ccd0, 0.3);
  const magLid = new THREE.Group(); box(magLid, 0.07, 0.03, 0.1, magM, 0, 0, 0); box(magLid, 0.072, 0.012, 0.102, magS, 0, -0.018, 0); magLid.position.set(-lw + 0.05, -0.067, 0); lid.add(magLid);
  const magFrame = new THREE.Group(); box(magFrame, 0.05, 0.12, 0.12, sm(0x5a6068), 0, -0.06, 0); box(magFrame, 0.052, 0.012, 0.122, magS, 0, 0.004, 0); magFrame.position.set(L.x0 - 0.03, s.y - 0.062, (L.z0 + L.z1) / 2); g.add(magFrame);
  // щели по контуру (тёмные полоски) — 4 стороны; линии разметки/пропила при выпиливании — те же полоски
  const gapM = new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.9 });
  const gaps = []; const gw = 0.012, gy = s.y + 0.0015;
  for (const [x0, x1, z0, z1] of [[L.x0, L.x1, L.z1 - gw / 2, L.z1 + gw / 2], [L.x0 - gw / 2, L.x0 + gw / 2, L.z0, L.z1], [L.x0, L.x1, L.z0 - gw / 2, L.z0 + gw / 2], [L.x1 - gw / 2, L.x1 + gw / 2, L.z0, L.z1]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), gapM.clone()); m.userData.b = { x0, x1, z0, z1 }; m.scale.set(x1 - x0, 0.003, z1 - z0); m.position.set((x0 + x1) / 2, gy, (z0 + z1) / 2); g.add(m); gaps.push(m); }
  // задняя стенка чулана (по профилю лестницы) и правая стенка
  { const sh = new THREE.Shape(); sh.moveTo(STEPS[0].x0, 0); sh.lineTo(STAIR_X1 + 0.035, 0); sh.lineTo(STAIR_X1 + 0.035, H1);
    for (let i = STEPS.length - 1; i >= 0; i--) { const q = STEPS[i]; sh.lineTo(q.x1, q.y - 0.05); sh.lineTo(q.x0, q.y - 0.05); } sh.closePath();
    const pt = TX.planks(15, ['#8a6440', '#7e5a38', '#946c46', '#74522f']); pt.map.repeat.set(0.5, 0.5);
    const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false }), [new THREE.MeshStandardMaterial({ map: pt.map, roughness: 0.85 }), sm(0xf2ece0)]);
    wall.position.z = ZS - 0.06; g.add(wall); }
  box(g, 0.1, H1 - FL, -ZS + 0.06, new THREE.MeshStandardMaterial({ color: 0xf4e2a8, roughness: 0.9 }), STAIR_X1 + 0.085, (H1 + FL) / 2, ZS / 2 - 0.03);
  // перила: со стороны зала (z ≈ ZS) по наклону + стойки
  const railM = sm(0x7a4a22, { roughness: 0.5 }), balM = sm(0xf4f0e8, { roughness: 0.5 });
  { const a = V3(STEPS[0].x0 + 0.15, STEPS[0].y + 0.9, ZS + 0.05), b = V3(STAIR_X1, F2 + 0.9, ZS + 0.05); const len = a.distanceTo(b); const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.07), railM); r.position.copy(a).add(b).multiplyScalar(0.5); r.rotation.z = Math.atan2(b.y - a.y, b.x - a.x); g.add(r);
    STEPS.forEach((q) => { const xm = (q.x0 + q.x1) / 2; const yr = a.y + (xm - a.x) * (b.y - a.y) / (b.x - a.x); for (const xx of q.x1 - q.x0 > 0.5 ? [q.x0 + 0.15, q.x1 - 0.15] : [xm]) { const yy = a.y + (xx - a.x) * (b.y - a.y) / (b.x - a.x); box(g, 0.035, yy - q.y, 0.035, balM, xx, (yy + q.y) / 2, ZS + 0.05); } });
    box(g, 0.1, 1.05, 0.1, railM, STEPS[0].x0 + 0.1, FL + 0.55 + 0.25, ZS + 0.05); }
  // перила у проёма наверху
  { const y0 = F2; box(g, STAIR_X1 + 2.4, 0.06, 0.07, railM, (STAIR_X1 - 2.4) / 2, y0 + 0.9, ZS - 0.05); for (let x = -2.35; x <= STAIR_X1; x += 0.25) box(g, 0.035, 0.9, 0.035, balM, x, y0 + 0.45, ZS - 0.05);
    box(g, 0.07, 0.06, -ZS, railM, -2.4, y0 + 0.9, ZS / 2); for (let z = ZS + 0.25; z < 0; z += 0.25) box(g, 0.035, 0.9, 0.035, balM, -2.4, y0 + 0.45, z); }
  shadowAll(g);
  for (const m of gaps) { m.castShadow = false; }
  g.userData = { full, frame, lidPiv, lid, hinges, brackets, propG, prop, magLid, magFrame, gaps, tread, lw, ld, PX };
  return g;
}

// ---------- спальня (2-й этаж) ----------
export function makeBedroom() {
  const g = new THREE.Group(); const y = F2;
  // кровать: изголовье у задней стены, вдоль z
  const bed = new THREE.Group(); box(bed, 1.15, 0.3, 2.0, sm(0x8a5a32), 0, 0.25, 0); box(bed, 1.08, 0.16, 1.95, sm(0xf4f4f4), 0, 0.47, 0);
  box(bed, 1.2, 0.95, 0.08, sm(0x7a4a22), 0, 0.5, -1.02); box(bed, 0.6, 0.14, 0.38, sm(0xffffff), 0, 0.62, -0.72);
  for (const [a, b] of [[-0.52, -0.92], [0.52, -0.92], [-0.52, 0.92], [0.52, 0.92]]) box(bed, 0.08, 0.12, 0.08, sm(0x6a4020), a, 0.06, b);
  bed.position.set(4.4, y, -3.0); g.add(bed);
  // одеяло — отдельно (его сдёргивает мама)
  const blanket = new THREE.Group(); box(blanket, 1.14, 0.1, 1.3, sm(0x3a7ad8), 0, 0, 0); box(blanket, 1.15, 0.02, 0.2, sm(0xffffff), 0, 0.045, -0.54); blanket.position.set(4.4, y + 0.6, -2.35); g.add(blanket);
  // шкаф у задней стены: две дверцы на петлях
  const wd = new THREE.Group(); const wm = sm(0xe8e0d0, { roughness: 0.55 }); box(wd, 1.1, 2.2, 0.62, wm, 0, 1.1, 0); box(wd, 1.0, 2.0, 0.02, sm(0x2a2420), 0, 1.1, 0.316);
  const doors = []; for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(s * 0.54, 0.1, 0.32); wd.add(p); box(p, 0.53, 2.0, 0.04, sm(0xd8a868, { roughness: 0.5 }), -s * 0.265, 1.0, 0); box(p, 0.03, 0.25, 0.04, metal(0xd8b040), -s * 0.47, 1.05, 0.04); doors.push(p); }
  wd.position.set(1.15, y, -3.66); g.add(wd);
  // ковёр, тумбочка, постер, полка
  box(g, 1.6, 0.02, 1.4, sm(0x7ed0c0), 3.0, y + 0.01, -2.2);
  const ns = new THREE.Group(); box(ns, 0.45, 0.5, 0.4, sm(0xa06a3a), 0, 0.25, 0); box(ns, 0.05, 0.3, 0.05, sm(0x333333), 0, 0.65, 0); box(ns, 0.22, 0.16, 0.22, sm(0xffe08a, { emissive: 0xffc04a, emissiveIntensity: 0.3 }), 0, 0.86, 0); ns.position.set(5.25, y, -3.7); g.add(ns);
  const poster = (txt, col, x, yy, w = 0.7, h = 0.9) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: canvasTex(256, 330, (c, W, H) => { c.fillStyle = col; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.moveTo(W * 0.2, H * 0.75); c.lineTo(W * 0.5, H * 0.2); c.lineTo(W * 0.8, H * 0.75); c.fill(); c.fillStyle = '#111'; c.font = '800 44px Mont, sans-serif'; c.textAlign = 'center'; c.fillText(txt, W / 2, H * 0.9); c.strokeStyle = '#fff'; c.lineWidth = 10; c.strokeRect(5, 5, W - 10, H - 10); }), roughness: 0.7 })); m.position.set(x, yy, HOUSE.zb + 0.01); g.add(m); };
  poster('GAME', '#7a3ad8', 4.35, y + 1.75, 0.6, 0.75); poster('ROCK', '#e8502a', -0.6, y + 1.6);
  shadowAll(g); g.userData = { bed, blanket, wdDoors: doors, wd }; return g;
}

// ---------- 1-й этаж: гостиная справа, прихожая слева ----------
export function makeGround() {
  const g = new THREE.Group();
  // диван, телевизор, торшер, растение (справа от чулана)
  const sofa = new THREE.Group(); const sc = sm(0x3a8ad8, { roughness: 0.8 }); box(sofa, 2.0, 0.42, 0.85, sc, 0, 0.21 + 0.08, 0); box(sofa, 2.0, 0.7, 0.22, sc, 0, 0.6, -0.33); for (const s of [-1, 1]) box(sofa, 0.2, 0.6, 0.85, sc, s * 1.0, 0.35, 0); for (const s of [-1, 1]) box(sofa, 0.85, 0.14, 0.62, sm(0x5aa4f0), s * 0.44, 0.55, 0.06);
  sofa.position.set(3.7, FL, -3.4); g.add(sofa);
  const tvs = new THREE.Group(); box(tvs, 1.4, 0.45, 0.45, sm(0x5a3a22), 0, 0.225, 0); box(tvs, 1.3, 0.75, 0.06, sm(0x18181c), 0, 0.85, 0); box(tvs, 1.22, 0.67, 0.01, new THREE.MeshStandardMaterial({ color: 0x2a5ab8, emissive: 0x2a5ab8, emissiveIntensity: 0.4 }), 0, 0.85, 0.035);
  tvs.position.set(3.6, FL, -0.75); tvs.rotation.y = Math.PI; g.add(tvs);
  const plant = new THREE.Group(); box(plant, 0.36, 0.4, 0.36, sm(0xd86a3a), 0, 0.2, 0); for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), sm(0x4f8a3a)); l.position.set(Math.cos(i * 1.3) * 0.15, 0.6 + (i % 2) * 0.22, Math.sin(i * 1.3) * 0.15); plant.add(l); }
  plant.position.set(5.2, FL, -3.6); g.add(plant);
  // розетка на правой стенке чулана (со стороны гостиной)
  const sock = new THREE.Group(); box(sock, 0.02, 0.14, 0.14, sm(0xffffff, { roughness: 0.4 }), 0, 0, 0); for (const z of [-0.025, 0.025]) box(sock, 0.01, 0.02, 0.02, sm(0x222222), 0.012, 0, z); sock.position.set(STAIR_X1 + 0.145, FL + 0.32, -0.55); g.add(sock);
  // прихожая: вешалка с куртками, обувница, зеркало
  const rack = new THREE.Group(); box(rack, 0.06, 1.8, 0.06, sm(0x6a4020), 0, 0.9, 0); for (let i = 0; i < 3; i++) { const c = box(rack, 0.36, 0.7, 0.2, sm([0xd8302a, 0x2a6a3a, 0xe8b030][i]), Math.cos(i * 2.1) * 0.12, 1.3, Math.sin(i * 2.1) * 0.12); c.rotation.y = i; }
  rack.position.set(-4.25, FL, -3.6); g.add(rack);
  const shoe = new THREE.Group(); box(shoe, 0.9, 0.45, 0.35, sm(0xf0e6d4), 0, 0.225, 0); for (let i = 0; i < 3; i++) box(shoe, 0.2, 0.1, 0.28, sm([0x2a2a30, 0xe8e8e8, 0xc84a3a][i]), -0.28 + i * 0.28, 0.5, 0);
  shoe.position.set(-3.1, FL, -3.75); g.add(shoe);
  const mir = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.9), new THREE.MeshStandardMaterial({ color: 0xcfe6f2, roughness: 0.15, metalness: 0.4 })); mir.position.set(-4.59, FL + 1.5, -2.2); mir.rotation.y = Math.PI / 2; g.add(mir);
  shadowAll(g); return g;
}

// ---------- хлам в чулане ----------
// [тип, x, z, ry] — домашние позиции на полу чулана; куда летят — задаёт история
export function makeJunk() {
  const items = [];
  const cardboard = (w, h, d, label) => { const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (c, W, H) => { c.fillStyle = '#c89a5a'; c.fillRect(0, 0, W, H); c.fillStyle = '#d8b07a'; c.fillRect(0, H * 0.45, W, H * 0.1); if (label) { c.fillStyle = '#4a2a10'; c.font = '800 22px Mont, sans-serif'; c.textAlign = 'center'; c.fillText(label, W / 2, H * 0.8); } }), roughness: 0.9 }); box(g, w, h, d, m, 0, h / 2, 0); return g; };
  const vac = new THREE.Group(); box(vac, 0.4, 0.28, 0.28, sm(0xd8302a), 0, 0.17, 0); box(vac, 0.04, 0.9, 0.04, metal(0xb8bcc0), 0.18, 0.6, 0); box(vac, 0.24, 0.05, 0.1, sm(0x333333), 0.3, 0.05, 0);
  const bucket = new THREE.Group(); cyl(bucket, 0.17, 0.13, 0.32, sm(0x3a8ae8), 0, 0.16, 0, 16); box(bucket, 0.04, 1.1, 0.04, sm(0xe8b030), 0.02, 0.6, 0.02).rotation.z = 0.15;
  const skis = new THREE.Group(); for (const s of [-1, 1]) box(skis, 0.08, 1.5, 0.03, sm(0xe8302a), s * 0.05, 0.75, 0); skis.rotation.z = 0.25;
  const chair = new THREE.Group(); box(chair, 0.42, 0.05, 0.42, sm(0x9a6a3a), 0, 0.45, 0); box(chair, 0.42, 0.45, 0.04, sm(0x9a6a3a), 0, 0.7, -0.2); for (const [a, b] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) box(chair, 0.04, 0.45, 0.04, sm(0x7a4a22), a, 0.225, b);
  const bag = new THREE.Group(); { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), sm(0x2a2a30, { roughness: 0.5 })); m.scale.set(1, 0.8, 0.9); m.position.y = 0.17; bag.add(m); }
  const wheel = new THREE.Group(); { const t = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 8, 24), sm(0x222222)); wheel.add(t); t.position.y = 0.33; }
  const list = [[cardboard(0.5, 0.4, 0.45, 'ХЛАМ'), -1.55, -0.6, 0.2], [vac, -0.3, -0.75, 0.6], [cardboard(0.4, 0.32, 0.38), 0.5, -0.4, -0.3], [bucket, 0.15, -0.95, 0], [skis, 1.15, -1.0, 0.1], [chair, 0.85, -0.45, 0.9], [bag, -1.0, -0.4, 0], [wheel, 0.25, -0.25, 0.0], [cardboard(0.45, 0.35, 0.4), -0.9, -0.95, -0.2], [cardboard(0.36, 0.3, 0.34, 'СТАРЬЁ'), 1.25, -0.35, 0.3]];
  for (const [o, x, z, ry] of list) { shadowAll(o); o.position.set(x, FL, z); o.rotation.y = ry; o.userData.home = { x, z, ry, rz: o.rotation.z }; items.push(o); }
  return items;
}

// ---------- матрас, удлинитель, лампа, коробка «ПОДПИШИСЬ» ----------
export function makeMattress() { const g = new THREE.Group(); const t = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#f4f0ff'; c.fillRect(0, 0, W, H); c.strokeStyle = '#c8c0e8'; c.lineWidth = 4; for (let x = 0; x < W; x += 42) for (let y = 0; y < H; y += 42) { c.beginPath(); c.moveTo(x + 21, y + 8); c.lineTo(x + 34, y + 21); c.lineTo(x + 21, y + 34); c.lineTo(x + 8, y + 21); c.closePath(); c.stroke(); } });
  box(g, 1.15, 0.16, 0.98, new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }), 0, 0.08, 0); box(g, 1.16, 0.04, 0.99, sm(0x8a7ad8), 0, 0.02, 0);
  const pil = box(g, 0.32, 0.1, 0.55, sm(0xffd8e8), -0.38, 0.2, -0.1); shadowAll(g); g.userData.pillow = pil; return g; }
export function makeStrip() { const g = new THREE.Group(); box(g, 0.32, 0.05, 0.08, sm(0xf4f4f4, { roughness: 0.4 }), 0, 0.025, 0); for (let i = 0; i < 3; i++) box(g, 0.05, 0.01, 0.05, sm(0x333333), -0.09 + i * 0.09, 0.052, 0);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.02), new THREE.MeshStandardMaterial({ color: 0xff3a2a, emissive: 0xff3a2a, emissiveIntensity: 2 })); led.position.set(0.14, 0.052, 0); g.add(led); shadowAll(g); g.userData.led = led; return g; }
export function makeCable(pts, col = 0xff7a1a) { const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.2); const geo = new THREE.TubeGeometry(curve, 160, 0.014, 6, false);
  const m = new THREE.Mesh(geo, sm(col, { roughness: 0.5 })); m.castShadow = true; m.userData.n = 160 * 6 * 6; return m; }
export function makeLamp() { const g = new THREE.Group(); box(g, 0.14, 0.03, 0.14, sm(0x2a2a30), 0, 0.015, 0); box(g, 0.025, 0.26, 0.025, sm(0x2a2a30), 0, 0.15, 0);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.13, 0.15, 16), sm(0xffc84a, { roughness: 0.6 })); shade.position.y = 0.33; g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffd880, emissiveIntensity: 0 })); bulb.position.y = 0.27; g.add(bulb); shadowAll(g); g.userData.bulb = bulb; return g; }
export function makeSubBox() { const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ map: canvasTex(256, 200, (c, W, H) => { c.fillStyle = '#c89a5a'; c.fillRect(0, 0, W, H); c.fillStyle = '#d8b07a'; c.fillRect(0, H * 0.08, W, H * 0.08);
  c.fillStyle = '#e8302a'; c.beginPath(); c.roundRect(W / 2 - 30, 52, 60, 42, 10); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(W / 2 - 9, 62); c.lineTo(W / 2 + 13, 73); c.lineTo(W / 2 - 9, 84); c.fill();
  c.fillStyle = '#3a2210'; c.font = '800 34px Mont, sans-serif'; c.textAlign = 'center'; c.fillText('ПОДПИШИСЬ', W / 2, 150); }), roughness: 0.9 });
  box(g, 0.42, 0.3, 0.36, m, 0, 0.15, 0); shadowAll(g); return g; }

// ---------- предметы в руках ----------
export function makePhone() { const g = new THREE.Group(); box(g, 0.085, 0.16, 0.012, sm(0x1a1a20, { roughness: 0.3 }), 0, 0, 0);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.145), new THREE.MeshStandardMaterial({ map: canvasTex(64, 128, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#ff5aa8'); gr.addColorStop(1, '#5a7aff'); c.fillStyle = gr; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; for (let i = 0; i < 4; i++) c.fillRect(8, 16 + i * 26, 48, 16); }), emissive: 0xffffff, emissiveIntensity: 0.9, emissiveMap: null }));
  scr.material.emissiveMap = scr.material.map; scr.position.z = 0.0065; g.add(scr); shadowAll(g); g.userData.scr = scr; return g; }
export function makeJigsaw() { const g = new THREE.Group(); box(g, 0.08, 0.13, 0.22, sm(0x2a8a4a, { roughness: 0.4 }), 0, -0.02, 0.06); box(g, 0.1, 0.03, 0.26, metal(0xb8bcc0), 0, -0.1, 0.06); const bl = box(g, 0.005, 0.12, 0.03, metal(0xd8dce0, 0.2), 0, -0.17, 0.12); shadowAll(g); g.userData.blade = bl; return g; }
export function makeScrewdriver() { const g = new THREE.Group(); box(g, 0.045, 0.13, 0.045, sm(0xffb21f, { roughness: 0.4 }), 0, -0.03, 0); box(g, 0.012, 0.14, 0.012, metal(0xc8ccd0, 0.3), 0, -0.16, 0); shadowAll(g); return g; }
export function makeWax() { const g = new THREE.Group(); box(g, 0.05, 0.16, 0.05, sm(0xb5773e, { roughness: 0.5 }), 0, -0.06, 0); box(g, 0.055, 0.06, 0.055, sm(0xf4f0e8), 0, 0.02, 0); shadowAll(g); return g; }
export function makeToolbox() { const g = new THREE.Group(); box(g, 0.5, 0.22, 0.26, sm(0xe8302a, { roughness: 0.4 }), 0, 0.11, 0); box(g, 0.3, 0.04, 0.04, sm(0x333333), 0, 0.27, 0); for (const s of [-1, 1]) box(g, 0.03, 0.06, 0.03, sm(0x333333), s * 0.14, 0.24, 0); shadowAll(g); return g; }
