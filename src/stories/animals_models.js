// Модели для «Тест: Утка и Лис» (стиль 4): звериные головы на BlockyChar, очки, кепка, наушники, хвост, геймпад,
// комната геймера (неон, мониторы, ПК, полки, окно в ночной город) и луг (забор, кубические деревья, блоки земли).
import * as THREE from 'three';
import { block, makeBlockyTree, makeBlockyBush } from '../blocky.js';
import { canvasTex, hash, rng } from '../lib.js';

export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mcache = new Map();
export const pl = (color, extra = {}) => { const k = color + JSON.stringify(extra); if (!mcache.has(k)) mcache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0, ...extra })); return mcache.get(k); };
export const glow = (color, k = 1.6) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 });
export function mesh(geo, mat, parent, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m; }
const B = (w, h, d, r = 0.02) => block(w, h, d, Math.min(r, w * 0.45, h * 0.45, d * 0.45));

// ---------- лицо зверя: только глаза (брови — объёмные), рисуются за очками; eyes: open | wink | happy ----------
const faceC = new Map();
export function animalFace(ch, eyes = 'open') {
  if (!faceC.has(eyes)) faceC.set(eyes, canvasTex(256, 256, (g) => {
    g.lineCap = 'round'; const ink = '#141414';
    for (const s of [-1, 1]) { const x = 128 + s * 58, y = 75; g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = 9;
      const shut = eyes === 'happy' || (eyes === 'wink' && s > 0);
      if (shut) { g.beginPath(); g.moveTo(x - 17, y + 6); g.quadraticCurveTo(x, y - 14, x + 17, y + 6); g.stroke(); }
      else { g.beginPath(); g.ellipse(x, y, 13, 20, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - 4, y - 8, 4.5, 5.5, 0, 0, 7); g.fill(); } }
  }));
  ch.faceMat.map = faceC.get(eyes); ch.faceMat.needsUpdate = true;
}

// ---------- тёмные очки (группа: центр линз; ставить на head в (0, 0.375, 0.25)) ----------
let lensT = null;
export function makeShades(frameCol = '#151517') {
  lensT = lensT || canvasTex(160, 100, (g) => { const gr = g.createLinearGradient(0, 0, 0, 100); gr.addColorStop(0, '#3a3d46'); gr.addColorStop(1, '#14151a'); g.fillStyle = gr; g.fillRect(0, 0, 160, 100);
    g.fillStyle = 'rgba(255,255,255,0.22)'; for (const [x, w] of [[52, 22], [92, 12]]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, 0); g.lineTo(x + w - 60, 100); g.lineTo(x - 60, 100); g.closePath(); g.fill(); } });
  const G = new THREE.Group(); const fm = pl(frameCol, { roughness: 0.3 });
  const lm = new THREE.MeshStandardMaterial({ map: lensT, roughness: 0.12, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const s of [-1, 1]) {
    mesh(B(0.2, 0.135, 0.035, 0.012), fm, G, s * 0.115, 0, 0);
    const l = mesh(new THREE.PlaneGeometry(0.16, 0.095), lm, G, s * 0.115, -0.004, 0.0185); l.castShadow = false;
    mesh(B(0.07, 0.035, 0.035, 0.01), fm, G, s * 0.235, 0.03, -0.005);       // шарнир
    mesh(B(0.024, 0.032, 0.36, 0.01), fm, G, s * 0.268, 0.03, -0.19);       // дужка вдоль виска
  }
  mesh(B(0.06, 0.03, 0.03, 0.01), fm, G, 0, 0.035, 0); // перемычка
  return G;
}
// объёмные брови (над очками); пара мешей, чтобы двигать
export function makeBrows(head, col = '#5a3a22', y = 0.475) {
  return [-1, 1].map((s) => { const b = mesh(B(0.13, 0.038, 0.03, 0.012), pl(col), head, s * 0.11, y, 0.235); b.rotation.z = s * -0.12; b.userData.s = s; b.userData.y = y; return b; });
}
export function setBrows(brows, up = 0, tilt = 0) { for (const b of brows) { b.position.y = b.userData.y + up; b.rotation.z = b.userData.s * (-0.12 + tilt); } }

// пальцы «мир/peace» (V) на кисти: видны только в этой позе
export function addPeace(ch, i, col) {
  const G = new THREE.Group(); ch.hands[i].add(G); const m = pl(col);
  for (const s of [-1, 1]) { const f = mesh(B(0.055, 0.17, 0.06, 0.02), m, G, s * 0.04, -0.1, 0.03); f.rotation.z = s * 0.2; }
  G.visible = false; return G;
}
// золотая цепь буквой V на груди (spine)
export function addChain(ch) {
  const m = pl('#f2c230', { metalness: 0.55, roughness: 0.28 }); const g = B(0.036, 0.036, 0.02, 0.008);
  for (let k = 0; k <= 12; k++) { const u = k / 12; const x = (u - 0.5) * 0.26, y = 0.66 - (1 - Math.abs(u - 0.5) * 2) * 0.15; const c = mesh(g, m, ch.spine, x, y, 0.166); c.rotation.z = k % 2 ? 0.6 : 0; c.castShadow = false; }
}
// чашка наушников: сторона s (ось x), цвет корпуса, цвет подсветки
function cup(parent, s, x, y, z, body, ring, w = 0.08, h = 0.2) {
  mesh(B(w, h, h, 0.03), pl(body), parent, x, y, z);
  mesh(B(0.016, h * 0.68, h * 0.68, 0.012), glow(ring, 1.5), parent, x + s * (w / 2 + 0.004), y, z);
  mesh(B(0.02, h * 0.4, h * 0.4, 0.01), pl('#111114'), parent, x + s * (w / 2 + 0.008), y, z);
}
// наушники на шее (лежат на плечах), spine
export function neckPhones(ch, body = '#1c1c20', ring = '#2ad6d0') {
  mesh(B(0.62, 0.05, 0.06, 0.02), pl(body), ch.spine, 0, 0.72, -0.17);
  for (const s of [-1, 1]) { mesh(B(0.05, 0.05, 0.2, 0.02), pl(body), ch.spine, s * 0.3, 0.72, -0.08); cup(ch.spine, s, s * 0.31, 0.75, 0.04, body, ring, 0.09, 0.18); }
}
// наушники на голове (дуга за ушами)
export function headPhones(head, body = '#6a3fb5', band = '#1c1c22', ring = '#2ae0ff') {
  mesh(B(0.5, 0.05, 0.07, 0.02), pl(band), head, 0, 0.57, -0.1);
  for (const s of [-1, 1]) { mesh(B(0.05, 0.2, 0.07, 0.02), pl(band), head, s * 0.272, 0.48, -0.1); mesh(B(0.05, 0.12, 0.12, 0.02), pl(band), head, s * 0.285, 0.39, -0.05); cup(head, s, s * 0.295, 0.31, 0.0, body, ring, 0.085, 0.21); }
}

// ---------- УТКА ----------
export function dressDuck(ch) {
  ch.faceMesh.position.y = 0.32; animalFace(ch, 'open');
  const H = ch.head, bill = pl('#f28a22');
  // клюв: верхняя часть + нижняя челюсть на шарнире
  mesh(B(0.34, 0.085, 0.23, 0.03), bill, H, 0, 0.205, 0.325);
  for (const s of [-1, 1]) mesh(B(0.03, 0.012, 0.03, 0.005), pl('#8a3a14'), H, s * 0.055, 0.249, 0.39);
  const jaw = new THREE.Group(); jaw.position.set(0, 0.165, 0.225); H.add(jaw);
  mesh(B(0.3, 0.055, 0.2, 0.02), bill, jaw, 0, -0.028, 0.1);
  mesh(B(0.26, 0.012, 0.16, 0.005), pl('#c8463a'), jaw, 0, 0.002, 0.09); // язык
  mesh(B(0.28, 0.05, 0.12, 0.01), pl('#5a1812'), H, 0, 0.165, 0.29);       // глубина рта
  // кепка козырьком назад
  const cap = new THREE.Group(); H.add(cap); const red = pl('#d8352f'), navy = pl('#23305e');
  mesh(B(0.55, 0.16, 0.51, 0.06), red, cap, 0, 0.56, -0.005);
  mesh(B(0.44, 0.035, 0.24, 0.015), navy, cap, 0, 0.5, -0.33);
  mesh(B(0.08, 0.04, 0.08, 0.015), navy, cap, 0, 0.655, 0);
  mesh(B(0.2, 0.075, 0.02, 0.008), pl('#f5c51f'), cap, 0, 0.545, 0.251);   // вырез застёжки (видно лоб)
  mesh(B(0.24, 0.032, 0.02, 0.008), navy, cap, 0, 0.5, 0.258); mesh(B(0.035, 0.03, 0.012, 0.004), pl('#9aa0b0'), cap, 0, 0.5, 0.27);
  ch.setHatMode(true);
  const brows = makeBrows(H, '#6a4424'); const shades = makeShades(); shades.position.set(0, 0.375, 0.25); H.add(shades);
  neckPhones(ch); addChain(ch); const peace = addPeace(ch, 0, '#f5c51f');
  return { jaw, brows, shades, peace };
}

// ---------- ЛИС ----------
const mouthC = new Map();
function foxMouth(open) {
  if (!mouthC.has(open)) mouthC.set(open, canvasTex(256, 128, (g) => { g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#151515'; g.lineWidth = 9;
    g.beginPath(); g.moveTo(128, 6); g.lineTo(128, 44); g.stroke();
    if (open) { g.fillStyle = '#4a1414'; g.beginPath(); g.moveTo(70, 40); g.quadraticCurveTo(128, 130, 186, 40); g.closePath(); g.fill(); g.fillStyle = '#d8505a'; g.beginPath(); g.ellipse(128, 86, 30, 16, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(70, 40); g.quadraticCurveTo(128, 130, 186, 40); g.stroke(); }
    else { g.beginPath(); g.moveTo(66, 36); g.quadraticCurveTo(96, 70, 128, 44); g.quadraticCurveTo(160, 70, 190, 36); g.stroke(); }
  }));
  return mouthC.get(open);
}
export function dressFox(ch) {
  ch.faceMesh.position.y = 0.32; animalFace(ch, 'open');
  const H = ch.head, orange = pl('#e8692a'), white = pl('#f4efe8'), dark = pl('#3a2418');
  // белые щёки-«бакенбарды» и морда
  for (const s of [-1, 1]) { const c = mesh(B(0.12, 0.17, 0.3, 0.04), white, H, s * 0.205, 0.165, 0.09); c.rotation.z = s * 0.08; }
  mesh(B(0.28, 0.14, 0.17, 0.04), white, H, 0, 0.17, 0.3);
  mesh(B(0.22, 0.06, 0.16, 0.025), orange, H, 0, 0.255, 0.295);
  mesh(B(0.1, 0.065, 0.06, 0.02), pl('#151515', { roughness: 0.25 }), H, 0, 0.25, 0.385);
  const mm = new THREE.MeshStandardMaterial({ map: foxMouth(false), transparent: true, alphaTest: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 0.5 });
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), mm); mouth.position.set(0, 0.165, 0.3865); H.add(mouth);
  // уши ступеньками
  for (const s of [-1, 1]) { const E = new THREE.Group(); E.position.set(s * 0.165, 0.52, 0.01); E.rotation.z = s * -0.18; H.add(E);
    mesh(B(0.17, 0.1, 0.09, 0.025), orange, E, 0, 0.04, 0); mesh(B(0.13, 0.1, 0.08, 0.025), orange, E, s * 0.01, 0.13, 0); mesh(B(0.08, 0.1, 0.07, 0.02), dark, E, s * 0.02, 0.22, 0);
    mesh(B(0.08, 0.13, 0.02, 0.008), white, E, s * -0.005, 0.1, 0.045); }
  headPhones(H);
  const brows = makeBrows(H, '#3a2418'); const shades = makeShades(); shades.position.set(0, 0.375, 0.25); H.add(shades);
  addChain(ch); const peace = addPeace(ch, 0, '#e8692a');
  // неоновый узор на худи
  const neon = canvasTex(256, 310, (g) => { g.lineCap = 'square'; g.lineJoin = 'miter';
    for (const [c, w] of [['rgba(42,224,255,0.35)', 22], ['#3ff0ff', 10]]) { g.strokeStyle = c; g.lineWidth = w;
      g.beginPath(); g.moveTo(30, 150); g.lineTo(80, 200); g.lineTo(80, 260); g.moveTo(226, 150); g.lineTo(176, 200); g.lineTo(176, 260); g.moveTo(96, 210); g.lineTo(160, 270); g.moveTo(160, 210); g.lineTo(96, 270); g.stroke(); }
    g.strokeStyle = '#b06bff'; g.lineWidth = 8; g.beginPath(); g.moveTo(14, 120); g.lineTo(14, 290); g.moveTo(242, 120); g.lineTo(242, 290); g.stroke(); });
  const nm = new THREE.MeshStandardMaterial({ map: neon, emissiveMap: neon, emissive: 0xffffff, emissiveIntensity: 1.3, transparent: true, alphaTest: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  const np = new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.57), nm); np.position.set(0, 0.36, 0.157); np.renderOrder = 2; ch.spine.add(np);
  for (const el of ch.elbows) { const st = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.03), glow('#3ff0ff', 1.4)); st.position.set(0, -0.06, 0.1065); st.material.polygonOffset = true; st.material.polygonOffsetFactor = -3; el.add(st); }
  // хвост: три сегмента, кончик белый
  const tail = new THREE.Group(); tail.position.set(0, -0.04, -0.16); ch.hips.add(tail);
  mesh(B(0.15, 0.15, 0.22, 0.05), orange, tail, 0, 0, -0.1);
  const j2 = new THREE.Group(); j2.position.z = -0.2; tail.add(j2); mesh(B(0.21, 0.21, 0.27, 0.07), orange, j2, 0, 0, -0.13);
  const j3 = new THREE.Group(); j3.position.z = -0.26; j2.add(j3); mesh(B(0.2, 0.2, 0.2, 0.07), white, j3, 0, 0, -0.09);
  return { brows, shades, peace, mouth, mouthMat: mm, setMouth: (o) => { const t = foxMouth(o); if (mm.map !== t) { mm.map = t; mm.needsUpdate = true; } }, tail, j2, j3 };
}

// ---------- геймпад (лицевая сторона +y, длинная ось x) ----------
export function makeGamepad() {
  const G = new THREE.Group(); const body = pl('#8e929c', { roughness: 0.35 }), dk = pl('#2a2c33');
  mesh(B(0.26, 0.055, 0.12, 0.025), body, G, 0, 0, 0);
  for (const s of [-1, 1]) { const g = mesh(B(0.085, 0.06, 0.14, 0.03), body, G, s * 0.115, -0.005, -0.06); g.rotation.y = s * 0.3; }
  mesh(B(0.055, 0.014, 0.018, 0.005), dk, G, -0.07, 0.032, 0.0); mesh(B(0.018, 0.014, 0.055, 0.005), dk, G, -0.07, 0.032, 0.0);
  [['#3fbf5a', 0.07, 0.02], ['#e84a4a', 0.092, 0], ['#3a7fe0', 0.048, 0], ['#f2c230', 0.07, -0.022]].forEach(([c, x, z]) => mesh(B(0.016, 0.014, 0.016, 0.006), pl(c), G, x, 0.032, z));
  for (const s of [-1, 1]) mesh(B(0.03, 0.022, 0.03, 0.01), dk, G, s * 0.035, 0.036, -0.03);
  mesh(B(0.06, 0.008, 0.012, 0.004), glow('#3ff0ff', 1.8), G, 0, 0.03, 0.04);
  return G;
}

// ---------- луг утки ----------
export function signTex(text) {
  return canvasTex(512, 256, (g) => { g.fillStyle = '#b07a46'; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#a67040' : '#b98450'; g.fillRect(0, i * 64, 512, 62); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, i * 64 + 62, 512, 2); }
    g.font = '800 70px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(40,20,8,0.85)'; g.fillText(text, 256, 132); });
}
export function makeDirtBlock(s = 0.7) {
  const G = new THREE.Group(); mesh(B(s, s * 0.78, s, s * 0.14), pl('#8a5a34', { roughness: 0.9 }), G, 0, s * 0.39, 0);
  mesh(B(s * 1.02, s * 0.24, s * 1.02, s * 0.1), pl('#5fae3a', { roughness: 0.85 }), G, 0, s * 0.82, 0);
  for (let i = 0; i < 6; i++) mesh(B(s * 0.14, s * 0.14, s * 0.02, s * 0.03), pl('#5fae3a', { roughness: 0.85 }), G, (hash(i * 3 + s) - 0.5) * s * 0.8, s * 0.66, s * 0.51);
  return G;
}
export function makeCloud(seed) { const G = new THREE.Group(); const r = rng(seed); const m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf2ff, emissiveIntensity: 0.55, roughness: 1, fog: false });
  const n = 4 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const w = 4 + r() * 5; const c = new THREE.Mesh(block(w, 2.2 + r() * 1.5, 4 + r() * 2, 0.9), m); c.position.set(i * 3.2 - n * 1.6, r() * 1.4, (r() - 0.5) * 2); G.add(c); }
  return G; }
export { makeBlockyTree, makeBlockyBush };

// ---------- комната геймера ----------
export function posterTex() {
  return canvasTex(400, 560, (g) => { const gr = g.createLinearGradient(0, 0, 0, 560); gr.addColorStop(0, '#5ab4ff'); gr.addColorStop(1, '#bfe6ff'); g.fillStyle = gr; g.fillRect(0, 0, 400, 560);
    const r = rng(4); for (let x = 0; x < 400; x += 40) { const h = 180 + Math.floor(r() * 4) * 40; g.fillStyle = '#7a5232'; g.fillRect(x, 560 - h, 40, h); g.fillStyle = '#5fbf3a'; g.fillRect(x, 560 - h, 40, 26); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x + 38, 560 - h, 2, h); }
    g.fillStyle = '#ffd23a'; g.fillRect(170, 250, 60, 60); g.fillStyle = '#f28a22'; g.fillRect(230, 276, 26, 16); g.fillStyle = '#d8352f'; g.fillRect(166, 240, 68, 18); g.fillStyle = '#151515'; g.fillRect(180, 268, 40, 12); // уточка-герой
    g.fillStyle = '#2f6e4c'; g.fillRect(176, 310, 48, 50); g.fillStyle = '#f08a2a'; g.fillRect(176, 360, 48, 36);
    g.font = '800 58px Mont'; g.textAlign = 'center'; g.lineWidth = 10; g.strokeStyle = '#1b1b2a'; g.strokeText('BLOCK', 200, 70); g.fillStyle = '#ffd23a'; g.fillText('BLOCK', 200, 70);
    g.strokeText('QUEST', 200, 130); g.fillStyle = '#ffffff'; g.fillText('QUEST', 200, 130);
    g.font = '800 26px Mont'; g.fillStyle = 'rgba(255,255,255,0.92)'; g.fillText('ПОДПИШИСЬ', 200, 540); });
}
export function cityTex() {
  return canvasTex(1024, 640, (g) => { const gr = g.createLinearGradient(0, 0, 0, 640); gr.addColorStop(0, '#1d1640'); gr.addColorStop(0.55, '#4a2f78'); gr.addColorStop(1, '#e88a62'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 640);
    const r = rng(11); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${0.4 + r() * 0.6})`; const x = r() * 1024, y = r() * 300, s = r() < 0.15 ? 3 : 2; g.fillRect(x, y, s, s); }
    for (const [x, y] of [[180, 90], [760, 60]]) { g.fillStyle = '#fff'; g.save(); g.translate(x, y); g.fillRect(-2, -10, 4, 20); g.fillRect(-10, -2, 20, 4); g.restore(); }
    for (let layer = 0; layer < 2; layer++) { let x = -20; while (x < 1024) { const w = 70 + r() * 110, h = (layer ? 160 : 260) + r() * (layer ? 200 : 260); const y = 640 - h;
      g.fillStyle = layer ? '#2a2050' : '#3b2d64'; g.fillRect(x, y, w, h);
      for (let wy = y + 16; wy < 630; wy += 24) for (let wx = x + 10; wx < x + w - 14; wx += 20) if (r() < (layer ? 0.45 : 0.3)) { g.fillStyle = r() < 0.5 ? '#ffd27a' : '#ffb35a'; g.fillRect(wx, wy, 10, 12); }
      x += w + 6; } }
    g.save(); g.shadowColor = '#ff4fd8'; g.shadowBlur = 18; g.strokeStyle = '#ff6ee0'; g.lineWidth = 5; g.strokeRect(612, 330, 46, 170); g.font = '800 36px Mont'; g.fillStyle = '#ffd6f6'; g.textAlign = 'center'; ['O', 'P', 'E', 'N'].forEach((c, i) => g.fillText(c, 635, 368 + i * 38)); g.restore(); });
}
// мини-фигурки на полки (свои: уточка, лисёнок, робот, слайм-кубик)
export function makeFigure(kind) {
  const G = new THREE.Group(); const s = 0.1;
  if (kind === 'duck') { mesh(B(s * 1.4, s * 1.6, s * 1.2, 0.02), pl('#2f6e4c'), G, 0, s * 0.8, 0); mesh(B(s * 1.5, s * 1.5, s * 1.4, 0.03), pl('#f5c51f'), G, 0, s * 2.35, 0); mesh(B(s * 0.9, s * 0.4, s * 0.6, 0.015), pl('#f28a22'), G, 0, s * 2.1, s * 0.9); mesh(B(s * 1.55, s * 0.45, s * 1.45, 0.02), pl('#d8352f'), G, 0, s * 3.2, 0); }
  else if (kind === 'fox') { mesh(B(s * 1.4, s * 1.6, s * 1.2, 0.02), pl('#2b2238'), G, 0, s * 0.8, 0); mesh(B(s * 1.5, s * 1.5, s * 1.4, 0.03), pl('#e8692a'), G, 0, s * 2.35, 0); mesh(B(s * 0.9, s * 0.6, s * 0.5, 0.015), pl('#f4efe8'), G, 0, s * 2.0, s * 0.8); for (const k of [-1, 1]) mesh(B(s * 0.45, s * 0.6, s * 0.3, 0.015), pl('#e8692a'), G, k * s * 0.5, s * 3.3, 0); }
  else if (kind === 'robot') { mesh(B(s * 1.4, s * 1.6, s * 1.2, 0.02), pl('#6d7a8c'), G, 0, s * 0.8, 0); mesh(B(s * 1.5, s * 1.3, s * 1.3, 0.03), pl('#9aa8bc'), G, 0, s * 2.25, 0); for (const k of [-1, 1]) mesh(B(s * 0.3, s * 0.3, s * 0.1, 0.01), glow('#3ff0ff', 2), G, k * s * 0.35, s * 2.3, s * 0.66); mesh(B(s * 0.1, s * 0.5, s * 0.1, 0.01), pl('#6d7a8c'), G, 0, s * 3.1, 0); }
  else { mesh(B(s * 2.2, s * 2.0, s * 2.0, 0.05), new THREE.MeshStandardMaterial({ color: 0x7fd0ff, roughness: 0.2 }), G, 0, s, 0); for (const k of [-1, 1]) mesh(B(s * 0.3, s * 0.4, s * 0.1, 0.01), pl('#1b1b2a'), G, k * s * 0.45, s * 1.25, s * 1.0); }
  return G;
}
// экран монитора: canvas, перерисовывается каждый кадр (draw(g, w, h, t))
export function makeScreen(w, h, px = 512) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  return { mesh: m, c, g: c.getContext('2d'), tex };
}
// игра на мониторе: неоновая дорога, машинка-кубик, монетки; win — экран «ПОБЕДА»
export function drawGame(S, t, win) {
  const g = S.g, W = S.c.width, H = S.c.height; const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#14103a'); gr.addColorStop(1, '#6a2a8a'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9; i++) { const x = ((i * 70 - t * 60) % (W + 80) + W + 80) % (W + 80) - 60; const h = 60 + hash(i) * 90; g.fillStyle = '#2a1f5a'; g.fillRect(x, H * 0.55 - h, 56, h); g.fillStyle = '#ffd27a'; for (let k = 0; k < 4; k++) if (hash(i * 7 + k) > 0.4) g.fillRect(x + 8 + (k % 2) * 24, H * 0.55 - h + 12 + Math.floor(k / 2) * 22, 12, 10); }
  g.fillStyle = '#1a1030'; g.beginPath(); g.moveTo(W * 0.42, H * 0.55); g.lineTo(W * 0.58, H * 0.55); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
  g.strokeStyle = '#3ff0ff'; g.lineWidth = 4; g.beginPath(); g.moveTo(W * 0.42, H * 0.55); g.lineTo(0, H); g.moveTo(W * 0.58, H * 0.55); g.lineTo(W, H); g.stroke();
  g.fillStyle = '#ff6ee0'; for (let i = 0; i < 6; i++) { const u = ((i / 6 + t * 0.9) % 1); const y = H * 0.55 + u * u * H * 0.45; g.fillRect(W / 2 - 2 - u * 6, y, 4 + u * 12, 6 + u * 16); }
  const cx = W / 2 + Math.sin(t * 2.3) * W * 0.16; g.fillStyle = '#ff3a5a'; g.fillRect(cx - 40, H * 0.8, 80, 34); g.fillStyle = '#ffd23a'; g.fillRect(cx - 28, H * 0.74, 56, 22); g.fillStyle = '#111'; g.fillRect(cx - 44, H * 0.88, 20, 14); g.fillRect(cx + 24, H * 0.88, 20, 14);
  g.font = '800 26px Mont'; g.fillStyle = '#ffd23a'; g.textAlign = 'left'; g.fillText('★ ' + (Math.floor(t * 37) % 1000 + 1200), 16, 34);
  if (win > 0) { g.fillStyle = `rgba(20,10,50,${0.6 * win})`; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, H / 2); const sc = 0.6 + 0.4 * win + Math.sin(t * 10) * 0.03; g.scale(sc, sc); g.font = '800 92px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14; g.strokeStyle = '#1b1030'; g.strokeText('WIN!', 0, 0); g.fillStyle = '#ffd23a'; g.fillText('WIN!', 0, 0); g.restore(); }
  S.tex.needsUpdate = true;
}
export function drawChat(S, t) {
  const g = S.g, W = S.c.width, H = S.c.height; g.fillStyle = '#1b1d2a'; g.fillRect(0, 0, W, H); g.fillStyle = '#262a3c'; g.fillRect(0, 0, W, 34); g.fillStyle = '#ff5f57'; g.fillRect(12, 12, 12, 12); g.fillStyle = '#febc2e'; g.fillRect(30, 12, 12, 12); g.fillStyle = '#28c840'; g.fillRect(48, 12, 12, 12);
  const n = 7; for (let i = 0; i < n; i++) { const k = (Math.floor(t * 1.5) + i); const y = 50 + i * 36; g.fillStyle = ['#3ff0ff', '#ff6ee0', '#ffd23a', '#7fe07f'][k % 4]; g.fillRect(16, y, 22, 22); g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(48, y + 4, 80 + hash(k) * 300, 6); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(48, y + 15, 40 + hash(k * 3) * 200, 5); }
  S.tex.needsUpdate = true;
}
