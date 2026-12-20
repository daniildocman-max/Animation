// Models for «Отмыв денег» (стиль 4): деньги (пачки, купюры, куча), спортивная сумка, банк, спорткар-кабриолет,
// полицейская машина, ряд бизнесов в разрезе (автомойка, прачечная, кофейня, офис), аукционный зал, крипто-обменник
// с билбордом, календарь, договор, карты, телефон, касса, коробка «НАЛОГИ».
import * as THREE from 'three';
import { rng, hash, canvasTex, clamp } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
import * as TX from '../tex.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ---------- текстуры-надписи ----------
export function textTex(lines, { w = 512, h = 128, bg = '#2a4a8a', fg = '#ffffff', size = 72, border = null, font = 'Mont' } = {}) {
  return canvasTex(w, h, (c) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); if (border) { c.strokeStyle = border; c.lineWidth = h * 0.08; c.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1); }
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; const L = [].concat(lines);
    L.forEach((s, i) => { c.font = `800 ${size}px ${font}`; let k = 1; const mw = c.measureText(s).width; if (mw > w * 0.9) k = w * 0.9 / mw; c.font = `800 ${size * k}px ${font}`; c.fillText(s, w / 2, h / 2 + (i - (L.length - 1) / 2) * size * 1.08 + size * 0.05); }); });
}
export const signM = (lines, o = {}) => { const t = textTex(lines, o); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: o.glow ?? 0.12 }); };
export function plane(parent, w, h, mat, x, y, z, ry = 0) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m; }
// динамическая текстура (перерисовка по ключу)
export function dynTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData.draw = (key, ...a) => { if (t.userData.key === key) return; t.userData.key = key; draw(c.getContext('2d'), w, h, ...a); t.needsUpdate = true; }; return t; }

// ---------- деньги ----------
export const BILL = { w: 0.16, h: 0.07 };
let billT = null;
export function billTex() { if (billT) return billT; billT = canvasTex(256, 112, (c, w, h) => {
  const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#a8dca0'); gr.addColorStop(1, '#7cc07a'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#2e6a36'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); c.lineWidth = 2; c.strokeRect(14, 14, w - 28, h - 28);
  c.fillStyle = '#e8f4dc'; c.beginPath(); c.ellipse(w / 2, h / 2, 34, 36, 0, 0, 7); c.fill(); c.strokeStyle = '#2e6a36'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#2e6a36'; c.font = '800 52px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', w / 2, h / 2 + 3);
  c.font = '800 26px Mont'; c.fillText('100', 40, 30); c.fillText('100', w - 40, h - 28); }); return billT; }
let stackMs = null;
function stackMats() { if (stackMs) return stackMs;
  const edge = canvasTex(128, 32, (c, w, h) => { c.fillStyle = '#e6eed8'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) { c.fillStyle = y % 6 ? '#b8ccb0' : '#cfdcc4'; c.fillRect(0, y, w, 1.5); } });
  const top = new THREE.MeshStandardMaterial({ map: billTex(), roughness: 0.75 }), side = new THREE.MeshStandardMaterial({ map: edge, roughness: 0.85 });
  stackMs = [side, side, top, top, side, side]; return stackMs; }
const bandM = new THREE.MeshStandardMaterial({ color: 0xf4d36a, roughness: 0.6 });
// одна пачка: 16×4.5×7 см, бумажная лента посередине
export function makeStack(s = 1) { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(BILL.w * s, 0.045 * s, BILL.h * s), stackMats()); m.castShadow = m.receiveShadow = true; g.add(m);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.03 * s, 0.047 * s, BILL.h * s + 0.003), bandM); g.add(b); return g; }
// куча пачек: InstancedMesh (пачка + лента); grow(k) — сколько пачек видно (снизу вверх)
export function makePile(n = 160, R = 0.75, H = 0.6, seed = 3, s = 1) {
  const g = new THREE.Group(); const r = rng(seed);
  const geo = new THREE.BoxGeometry(BILL.w * s, 0.045 * s, BILL.h * s), bgeo = new THREE.BoxGeometry(0.03 * s, 0.047 * s, BILL.h * s + 0.003);
  const im = new THREE.InstancedMesh(geo, stackMats(), n), ib = new THREE.InstancedMesh(bgeo, bandM, n); im.castShadow = im.receiveShadow = true; ib.castShadow = true;
  const items = []; for (let i = 0; i < n * 4 && items.length < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R; const hgt = H * Math.max(0, 1 - (d / R) ** 1.6); const y = r() * hgt; items.push({ x: Math.cos(a) * d, z: Math.sin(a) * d * 0.8, y, rx: (r() - 0.5) * 0.5, ry: r() * 6.28, rz: (r() - 0.5) * 0.5 }); }
  items.sort((a, b) => a.y - b.y); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  items.forEach((it, i) => { m4.compose(V3(it.x, it.y + 0.022 * s, it.z), q.setFromEuler(e.set(it.rx * (it.y > 0.02 ? 1 : 0.1), it.ry, it.rz * (it.y > 0.02 ? 1 : 0.1))), V3(1, 1, 1)); im.setMatrixAt(i, m4); ib.setMatrixAt(i, m4); });
  g.add(im, ib); g.userData.grow = (k) => { const c = Math.round(clamp(k) * items.length); im.count = c; ib.count = c; im.visible = ib.visible = c > 0; }; return g;
}
// летящие купюры: InstancedMesh плоскостей
export function makeBills(n) { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(BILL.w * 1.15, BILL.h * 1.15), new THREE.MeshStandardMaterial({ map: billTex(), roughness: 0.7, side: THREE.DoubleSide }), n); m.frustumCulled = false; m.castShadow = true; return m; }

// ---------- спортивная сумка (лежит вдоль x, молния сверху) ----------
export function makeDuffel(col = 0x1d2a3a) {
  const g = new THREE.Group(); const m = sm(col, { roughness: 0.55 }), st = sm(0xe8b020, { roughness: 0.4 });
  box(g, 0.78, 0.3, 0.4, m, 0, 0.15, 0, 0.12);
  for (const s of [-1, 1]) { box(g, 0.05, 0.31, 0.405, sm(0x2f4560), s * 0.33, 0.15, 0, 0.02); box(g, 0.02, 0.2, 0.41, st, s * 0.2, 0.14, 0, 0.005); }
  const flap = new THREE.Group(); flap.position.set(0, 0.3, -0.2); g.add(flap); box(flap, 0.74, 0.06, 0.4, m, 0, 0.0, 0.2, 0.03); box(flap, 0.7, 0.012, 0.03, st, 0, 0.032, 0.36);
  const hm = sm(0x2f4560, { roughness: 0.5 }); for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 6, 14, Math.PI), hm); h.position.set(s * 0.13, 0.34, 0); flap.add(h); h.position.set(s * 0.13, 0.03, 0.2); }
  // деньги внутри (видны, когда клапан открыт)
  const fill = new THREE.Group(); fill.position.set(0, 0.24, 0); g.add(fill); for (let i = 0; i < 8; i++) { const s = makeStack(1); s.position.set(-0.24 + (i % 4) * 0.16, 0.0 + Math.floor(i / 4) * 0.02, (Math.floor(i / 4) - 0.5) * 0.12); s.rotation.y = 0.1 * Math.sin(i * 3); fill.add(s); }
  shadowAll(g); g.userData = { flap, fill }; return g;
}

// ---------- банк: фасад с колоннами и вывеской, ступени ----------
export function makeBank() {
  const g = new THREE.Group(); const wall = sm(0xf1e6cf, { roughness: 0.85 }), col = sm(0xfaf6ec, { roughness: 0.6 }), dark = sm(0x3a4a5a, { roughness: 0.4 }), gold = metal(0xe2b23a, 0.35);
  box(g, 7.0, 5.0, 6.0, wall, 0, 2.5, -4.0); // корпус (фасад z = -1)
  for (let i = 0; i < 3; i++) box(g, 7.6 - i * 0.3, 0.18, 1.2 - i * 0.32, sm(0xd8d0c0), 0, 0.09 + i * 0.18, -0.4 - i * 0.16);
  box(g, 7.4, 0.5, 1.2, col, 0, 4.0, -0.5); box(g, 7.6, 0.18, 1.3, col, 0, 4.32, -0.5);
  const ped = new THREE.Shape(); ped.moveTo(-3.7, 0); ped.lineTo(3.7, 0); ped.lineTo(0, 1.15); ped.closePath(); const pg = new THREE.ExtrudeGeometry(ped, { depth: 1.1, bevelEnabled: false }); const pm = new THREE.Mesh(pg, col); pm.position.set(0, 4.41, -1.05); g.add(pm);
  for (const x of [-3.0, -1.8, 1.8, 3.0]) { cyl(g, 0.22, 0.25, 3.3, col, x, 2.2, -0.35, 16); box(g, 0.6, 0.14, 0.6, col, x, 0.6, -0.35); box(g, 0.6, 0.14, 0.6, col, x, 3.82, -0.35); }
  box(g, 1.5, 2.4, 0.1, dark, 0, 1.75, -0.99); box(g, 0.04, 2.3, 0.04, gold, 0, 1.75, -0.92);
  for (const x of [-2.4, 2.4]) { box(g, 0.9, 1.3, 0.06, sm(0x6aa0c8, { roughness: 0.15, metalness: 0.3 }), x, 2.3, -0.99); }
  const sign = plane(g, 3.2, 0.62, signM('БАНК', { w: 640, h: 124, bg: '#1e3a6a', fg: '#ffd24a', size: 96 }), 0, 4.0, 0.11);
  // знак $ на фронтоне
  plane(g, 0.7, 0.7, new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#e2b23a'; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill(); c.fillStyle = '#7a5a10'; c.font = '800 90px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 64, 70); }), transparent: true, alphaTest: 0.5 }), 0, 4.85, 0.06);
  // камеры наблюдения
  for (const s of [-1, 1]) { const cg = new THREE.Group(); cg.position.set(s * 3.4, 4.6, -0.95); g.add(cg); box(cg, 0.1, 0.1, 0.25, sm(0xe8e8e8), 0, 0, 0.12); box(cg, 0.08, 0.06, 0.03, sm(0x111111), 0, 0, 0.26); const led = box(cg, 0.03, 0.03, 0.02, new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false }), 0.03, 0.04, 0.26); }
  shadowAll(g); return g;
}

// ---------- спорткар-кабриолет: нос +x, правый борт +z, начало координат — на земле под центром ----------
export const SC = { seatY: 0.42, seatX: -0.35, seatZ: 0.42 };
export function makeSportsCar(col = 0xe8302a, plate = 'ПОДПИШИСЬ') {
  const g = new THREE.Group(); const paint = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.15 });
  const dark = sm(0x1a1a1e, { roughness: 0.8 }), chrome = metal(0xd8dce0, 0.22), seatM = sm(0x2a2a2e, { roughness: 0.6 }), glass = new THREE.MeshStandardMaterial({ color: 0x9ac8e8, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.45, depthWrite: false });
  box(g, 4.1, 0.42, 1.86, paint, 0, 0.45, 0, 0.16); // низ кузова
  box(g, 1.35, 0.2, 1.8, paint, 1.3, 0.72, 0, 0.1); // капот
  box(g, 1.2, 0.22, 1.8, paint, -1.45, 0.74, 0, 0.1); // багажник
  for (const s of [-1, 1]) box(g, 1.8, 0.2, 0.12, paint, -0.2, 0.74, s * 0.84, 0.05); // борта салона
  const ws = box(g, 0.04, 0.36, 1.6, glass, 0.62, 1.0, 0); ws.rotation.z = 0.5; // лобовое стекло в тонкой рамке
  box(g, 0.05, 0.05, 1.66, dark, 0.53, 1.17, 0, 0.02); for (const s of [-1, 1]) { const pst = box(g, 0.05, 0.4, 0.05, dark, 0.62, 0.99, s * 0.81, 0.02); pst.rotation.z = 0.5; }
  box(g, 1.75, 0.08, 1.6, sm(0x5a2a1a, { roughness: 0.8 }), -0.2, 0.52, 0); // пол салона
  for (const s of [-1, 1]) { box(g, 0.5, 0.12, 0.55, seatM, SC.seatX, SC.seatY - 0.05, s * SC.seatZ, 0.04); const b = box(g, 0.12, 0.6, 0.52, seatM, SC.seatX - 0.32, SC.seatY + 0.28, s * SC.seatZ, 0.05); b.rotation.z = 0.2; }
  const wheel = new THREE.Group(); wheel.position.set(0.25, 0.95, SC.seatZ); g.add(wheel); const st = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 20), dark); st.rotation.y = Math.PI / 2 + 0.0; st.rotation.x = 0; wheel.add(st); wheel.rotation.z = 0.5;
  box(g, 0.16, 0.12, 1.9, dark, 2.02, 0.36, 0, 0.05); box(g, 0.16, 0.12, 1.9, dark, -2.02, 0.36, 0, 0.05);
  box(g, 0.2, 0.06, 1.9, dark, -1.95, 0.98, 0); for (const s of [-1, 1]) box(g, 0.06, 0.16, 0.06, dark, -1.95, 0.9, s * 0.7); // спойлер
  for (const s of [-1, 1]) { box(g, 0.05, 0.1, 0.42, new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xfff0c0, emissiveIntensity: 0.5 }), 2.06, 0.58, s * 0.6); box(g, 0.05, 0.08, 0.45, new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xc00000, emissiveIntensity: 0.4 }), -2.06, 0.62, s * 0.58); }
  const wheels = []; const tire = sm(0x18181a, { roughness: 0.85 });
  for (const x of [-1.35, 1.35]) for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(x, 0.36, s * 0.84); g.add(w); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.3, 28), tire); t.rotation.x = Math.PI / 2; w.add(t); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.31, 20), chrome); hub.rotation.x = Math.PI / 2; w.add(hub); for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.02), dark); sp.position.z = s * 0.16; sp.rotation.z = k * 1.2566; w.add(sp); } wheels.push(w); }
  const plT = textTex(plate, { w: 256, h: 64, bg: '#ffffff', fg: '#111111', size: 40, border: '#111' }); for (const [x, ry] of [[2.11, Math.PI / 2], [-2.11, -Math.PI / 2]]) plane(g, 0.5, 0.125, new THREE.MeshStandardMaterial({ map: plT, roughness: 0.5 }), x, 0.4, 0, ry);
  shadowAll(g); g.userData = { wheels, paint }; return g;
}

// ---------- полицейская машина: нос +x ----------
export function makePoliceCar() {
  const g = new THREE.Group(); const white = new THREE.MeshPhysicalMaterial({ color: 0xf4f6fa, roughness: 0.3, clearcoat: 0.8 }), blue = sm(0x1e4ab8, { roughness: 0.4 }), dark = sm(0x1a1a1a, { roughness: 0.9 }), chrome = metal(0xd0d4d8, 0.25);
  const glass = new THREE.MeshStandardMaterial({ color: 0x24344a, roughness: 0.1, metalness: 0.5 });
  box(g, 4.0, 0.62, 1.8, white, 0, 0.66, 0, 0.18); box(g, 2.1, 0.62, 1.6, white, -0.2, 1.25, 0, 0.18); box(g, 1.95, 0.5, 1.63, glass, -0.2, 1.27, 0, 0.12);
  for (const s of [-1, 1]) { box(g, 3.9, 0.16, 0.03, blue, 0, 0.66, s * 0.905); }
  const sideT = textTex('ПОЛИЦИЯ', { w: 512, h: 96, bg: '#f4f6fa', fg: '#1e4ab8', size: 70 }); for (const s of [-1, 1]) plane(g, 1.5, 0.28, new THREE.MeshStandardMaterial({ map: sideT, roughness: 0.4 }), -0.1, 0.86, s * 0.912, s > 0 ? 0 : Math.PI);
  box(g, 0.5, 0.08, 1.2, dark, -0.2, 1.6, 0, 0.02);
  const red = new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff0000, emissiveIntensity: 0.3 }), bl = new THREE.MeshStandardMaterial({ color: 0x2a6aff, emissive: 0x0040ff, emissiveIntensity: 0.3 });
  box(g, 0.42, 0.16, 0.55, red, -0.2, 1.72, -0.3, 0.05); box(g, 0.42, 0.16, 0.55, bl, -0.2, 1.72, 0.3, 0.05);
  for (const x of [-1.25, 1.25]) for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 24), dark); w.rotation.x = Math.PI / 2; w.position.set(x, 0.34, s * 0.8); g.add(w); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.27, 16), chrome); hub.rotation.x = Math.PI / 2; hub.position.copy(w.position); g.add(hub); }
  for (const s of [-1, 1]) { box(g, 0.05, 0.14, 0.32, new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xfff0c0, emissiveIntensity: 0.4 }), 2.0, 0.78, s * 0.58); box(g, 0.05, 0.12, 0.3, sm(0xc81a1a), -2.0, 0.8, s * 0.6); }
  box(g, 0.1, 0.12, 1.82, chrome, 2.0, 0.44, 0); box(g, 0.1, 0.12, 1.82, chrome, -2.0, 0.44, 0);
  shadowAll(g); g.userData = { red, blue: bl }; return g;
}
// обычная машина (на автомойке)
export function makeHatchback(col = 0x3a8ae8) {
  const g = new THREE.Group(); const pm = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.32, clearcoat: 0.8 }); const glass = new THREE.MeshStandardMaterial({ color: 0x24344a, roughness: 0.1, metalness: 0.5 }), dark = sm(0x1a1a1a, { roughness: 0.9 }), chrome = metal(0xd0d4d8, 0.25);
  box(g, 3.4, 0.6, 1.66, pm, 0, 0.62, 0, 0.2); box(g, 1.9, 0.58, 1.5, pm, -0.25, 1.18, 0, 0.2); box(g, 1.75, 0.46, 1.53, glass, -0.25, 1.2, 0, 0.13);
  for (const x of [-1.1, 1.1]) for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 24), dark); w.rotation.x = Math.PI / 2; w.position.set(x, 0.32, s * 0.76); g.add(w); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.25, 16), chrome); hub.rotation.x = Math.PI / 2; hub.position.copy(w.position); g.add(hub); }
  for (const s of [-1, 1]) box(g, 0.05, 0.13, 0.3, new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xfff0c0, emissiveIntensity: 0.3 }), 1.7, 0.72, s * 0.55);
  shadowAll(g); return g;
}

// ---------- ряд бизнесов в разрезе: модуль x0..x1, глубина z D..0, высота H; передняя стена срезана (z = 0) ----------
export const SHOP = { D: -4.0, H: 3.0 };
export function makeShopShell(x0, x1, { wallTex, floorMat, sign, signBg, signFg = '#ffffff', leftWall = true, rightWall = true, D = SHOP.D, H = SHOP.H }) {
  const g = new THREE.Group(); const cx = (x0 + x1) / 2, W = x1 - x0; const cut = sm(0xf4efe4, { roughness: 0.9 }), outer = sm(0xd8cbb4, { roughness: 0.85 });
  const wallM = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 });
  const wb = (a0, a1, y0, y1, z0, z1, mats) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a1 - a0, y1 - y0, z1 - z0), mats); m.position.set((a0 + a1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const T = 0.2;
  wb(x0, x1, 0, H, D - T, D, [cut, cut, cut, cut, wallM, outer]); // задняя
  if (leftWall) wb(x0 - T / 2, x0 + T / 2, 0, H, D - T, 0, [wallM, wallM, cut, cut, cut, outer]);
  if (rightWall) wb(x1 - T / 2, x1 + T / 2, 0, H, D - T, 0, [wallM, wallM, cut, cut, cut, outer]);
  const fl = wb(x0, x1, -0.12, 0.02, D, 0, [cut, cut, floorMat, cut, sm(0x9a8a72), cut]); fl.castShadow = false;
  const ceil = wb(x0 - T / 2, x1 + T / 2, H, H + 0.22, D - T, 0, [cut, cut, sm(0xe8e2d4), sm(0xf2eee6), cut, cut]); ceil.castShadow = false; // потолок не затеняет зал
  // вывеска на козырьке над срезом
  const head = wb(x0 - T / 2, x1 + T / 2, H + 0.22, H + 0.95, -0.25, 0.05, sm(0x3a3f48)); head.castShadow = false;
  if (sign) plane(g, W - 0.25, 0.62, signM(sign, { w: 768, h: 128, bg: signBg, fg: signFg, size: 84, glow: 0.2 }), cx, H + 0.585, 0.056);
  // лампы под потолком
  for (const x of [cx - W / 4, cx + W / 4]) box(g, 0.6, 0.05, 0.25, new THREE.MeshStandardMaterial({ color: 0xfff8e8, emissive: 0xfff4d8, emissiveIntensity: 0.9 }), x, H - 0.03, D / 2);
  return g;
}
// рулонная штора (поднимается: setOpen(k))
export function makeShutter(x0, x1, H = SHOP.H) {
  const g = new THREE.Group(); const t = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#b8bec6'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { c.fillStyle = '#8a929c'; c.fillRect(0, y, w, 4); c.fillStyle = '#d8dde2'; c.fillRect(0, y + 5, w, 2); } }, [1, 6]);
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - 0.1, 1, 0.05), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, metalness: 0.3 })); m.castShadow = true; g.add(m);
  const roll = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.22, 0.24), sm(0x8a929c, { metalness: 0.3, roughness: 0.5 })); roll.position.set((x0 + x1) / 2, H - 0.11, 0.1); g.add(roll);
  g.userData.setOpen = (k) => { const h = Math.max(0.001, (H - 0.2) * (1 - clamp(k))); m.scale.y = h; m.position.set((x0 + x1) / 2, H - 0.2 - h / 2, 0.08); m.visible = h > 0.01; }; g.userData.setOpen(0); return g;
}
// стиральная машина (фронтальная загрузка): дверца на петле слева, барабан с купюрами вращается
export function makeWasher(big = false) {
  const g = new THREE.Group(); const s = big ? 1.25 : 1; const body = sm(0xf4f6f8, { roughness: 0.35 });
  box(g, 0.7 * s, 0.9 * s, 0.65 * s, body, 0, 0.45 * s, 0, 0.05); box(g, 0.66 * s, 0.14 * s, 0.02, sm(0xd8dde4), 0, 0.81 * s, 0.33 * s);
  const knob = cyl(g, 0.05 * s, 0.05 * s, 0.03, sm(0x5a6a7a), 0.22 * s, 0.81 * s, 0.345 * s, 16); knob.rotation.x = Math.PI / 2;
  const disp = box(g, 0.14 * s, 0.05 * s, 0.01, new THREE.MeshBasicMaterial({ color: 0x3aff8a, toneMapped: false }), -0.12 * s, 0.81 * s, 0.343 * s);
  const R = 0.21 * s, cy = 0.4 * s, cz = 0.33 * s;
  const hole = new THREE.Mesh(new THREE.CircleGeometry(R * 1.02, 32), sm(0x2a2e34, { roughness: 0.6 })); hole.position.set(0, cy, cz + 0.002); g.add(hole);
  const drum = new THREE.Group(); drum.position.set(0, cy, cz + 0.006); g.add(drum);
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(BILL.w * 0.9 * s, BILL.h * 0.9 * s), new THREE.MeshStandardMaterial({ map: billTex(), roughness: 0.7 })); const a = i * 0.7, d = (0.3 + 0.6 * hash(i)) * R * 0.75; b.position.set(Math.cos(a) * d, Math.sin(a) * d, 0.001 * i); b.rotation.z = a * 1.7; drum.add(b); }
  drum.visible = false; const foam = []; for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(new THREE.CircleGeometry(R * (0.12 + 0.1 * hash(i * 3)), 14), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })); const a = i * 0.9; f.position.set(Math.cos(a) * R * 0.55, Math.sin(a) * R * 0.55, 0.012); drum.add(f); foam.push(f); }
  const door = new THREE.Group(); door.position.set(-R * 1.25, cy, cz + 0.03); g.add(door);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 1.05, 0.04 * s, 8, 32), metal(0xb8c0c8, 0.3)); ring.position.x = R * 1.25; door.add(ring);
  const glassD = new THREE.Mesh(new THREE.CircleGeometry(R, 32), new THREE.MeshStandardMaterial({ color: 0x9ad0f0, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.35, depthWrite: false })); glassD.position.x = R * 1.25; glassD.position.z = 0.005; door.add(glassD);
  shadowAll(g); g.userData = { drum, door, disp, foam }; return g;
}
// касса: ящик выдвигается (setOpen)
export function makeRegister() {
  const g = new THREE.Group(); const body = sm(0x2a2e36, { roughness: 0.4 });
  box(g, 0.5, 0.14, 0.42, body, 0, 0.07, 0, 0.03); const top = box(g, 0.44, 0.16, 0.3, body, 0, 0.2, -0.04, 0.03); top.rotation.x = -0.35;
  for (let i = 0; i < 9; i++) box(g, 0.06, 0.02, 0.05, sm(i === 8 ? 0x3ac86a : 0xe8e8e8), -0.12 + (i % 3) * 0.08, 0.26 + 0.0, -0.06 + Math.floor(i / 3) * 0.06 * 0.94).rotation.x = -0.35;
  const scr = new THREE.Group(); scr.position.set(0, 0.36, -0.15); g.add(scr); box(scr, 0.06, 0.16, 0.04, body, 0, -0.06, 0); const sT = dynTex(256, 96, () => {}); box(scr, 0.3, 0.12, 0.05, body, 0, 0.06, 0, 0.01); const sc = plane(scr, 0.26, 0.09, new THREE.MeshBasicMaterial({ map: sT, toneMapped: false }), 0, 0.06, 0.027);
  const drawer = new THREE.Group(); g.add(drawer); box(drawer, 0.46, 0.08, 0.36, sm(0x3a3e46), 0, 0.045, 0.02, 0.01);
  for (let i = 0; i < 4; i++) { const st = makeStack(0.9); st.position.set(-0.15 + i * 0.1, 0.09, 0.03); st.rotation.y = Math.PI / 2; drawer.add(st); }
  g.userData = { drawer, setOpen: (k) => { drawer.position.z = 0.26 * clamp(k); }, screenTex: sT }; shadowAll(g); return g;
}
// календарь на стене: dynTex рисует число; flip — листок слетает
export function makeCalendar() {
  const g = new THREE.Group(); const t = dynTex(256, 300, (c, w, h, day, mon, year) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8302a'; c.fillRect(0, 0, w, 80); c.fillStyle = '#fff'; c.font = '800 46px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(mon, w / 2, 44);
    c.fillStyle = '#1d2230'; c.font = '800 150px Mont'; c.fillText(String(day), w / 2, 180); c.font = '800 34px Mont'; c.fillStyle = '#6a7080'; c.fillText(String(year), w / 2, 272); });
  box(g, 0.56, 0.66, 0.03, sm(0x8a5a32), 0, 0, -0.016); const page = plane(g, 0.5, 0.58, new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }), 0, -0.02, 0.002);
  const fly = plane(g, 0.5, 0.58, new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, side: THREE.DoubleSide }), 0, -0.02, 0.004); fly.visible = false;
  for (const s of [-1, 1]) box(g, 0.04, 0.06, 0.03, metal(0x9aa0a8), s * 0.15, 0.3, 0.01);
  g.userData = { tex: t, fly }; return g;
}
// кофемашина + чашки
export function makeEspresso() {
  const g = new THREE.Group(); const st = metal(0xc8ccd2, 0.25); box(g, 0.7, 0.55, 0.45, st, 0, 0.28, 0, 0.04); box(g, 0.66, 0.06, 0.3, sm(0x2a2a2e), 0, 0.03, 0.12);
  for (const x of [-0.18, 0.18]) { box(g, 0.08, 0.1, 0.08, sm(0x2a2a2e), x, 0.32, 0.25); const cup = cyl(g, 0.045, 0.035, 0.08, sm(0xffffff), x, 0.1, 0.22, 14); }
  box(g, 0.5, 0.1, 0.02, new THREE.MeshBasicMaterial({ color: 0x3ac8ff, toneMapped: false }), 0, 0.45, 0.226);
  shadowAll(g); return g;
}
export function makeCup(col = 0xffffff) { const g = new THREE.Group(); cyl(g, 0.05, 0.04, 0.11, sm(col), 0, 0.055, 0, 14); cyl(g, 0.052, 0.052, 0.02, sm(0x8a5a32), 0, 0.105, 0, 14); shadowAll(g); return g; }
// офис: стол, ноутбук, терминал, стул
export function makeDesk() {
  const g = new THREE.Group(); const wd = sm(0xb07a48, { roughness: 0.7 }); box(g, 1.7, 0.06, 0.8, wd, 0, 0.75, 0, 0.02); for (const x of [-0.8, 0.8]) box(g, 0.06, 0.72, 0.74, wd, x, 0.37, 0);
  box(g, 1.5, 0.5, 0.03, wd, 0, 0.45, 0.32);
  const lap = new THREE.Group(); lap.position.set(-0.12, 0.78, 0.05); g.add(lap); box(lap, 0.5, 0.025, 0.34, sm(0xb8bcc4, { metalness: 0.4, roughness: 0.35 }), 0, 0.012, 0);
  const lid = new THREE.Group(); lid.position.set(0, 0.025, 0.17); lap.add(lid); const lidB = box(lid, 0.5, 0.26, 0.02, sm(0xb8bcc4, { metalness: 0.4, roughness: 0.35 }), 0, 0.13, 0); lid.rotation.x = 0.42;
  // лого на крышке (к зрителю): «$»
  plane(lid, 0.09, 0.09, new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, (c) => { c.fillStyle = '#b8bcc4'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#ffffff'; c.font = '800 54px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 32, 36); }) }), 0, 0.13, 0.012);
  const term = new THREE.Group(); term.position.set(0.55, 0.78, 0.15); g.add(term); box(term, 0.12, 0.05, 0.2, sm(0x2a2e36), 0, 0.025, 0, 0.02); const tl = box(term, 0.08, 0.01, 0.06, new THREE.MeshBasicMaterial({ color: 0x3aff8a, toneMapped: false }), 0, 0.055, -0.05);
  const plant = new THREE.Group(); plant.position.set(-0.65, 0.78, -0.15); g.add(plant); cyl(plant, 0.08, 0.06, 0.14, sm(0xd8783a), 0, 0.07, 0, 12); for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), sm(0x3a9a3a)); l.position.set(Math.sin(i * 1.6) * 0.05, 0.2 + i * 0.04, Math.cos(i * 1.6) * 0.04); plant.add(l); }
  shadowAll(g); g.userData = { lid, termLed: tl }; return g;
}
export function makeChair(col = 0x2a2e36, back = true) { const g = new THREE.Group(); const m = sm(col, { roughness: 0.6 }); box(g, 0.48, 0.06, 0.46, m, 0, 0.42, 0, 0.02); if (back) box(g, 0.46, 0.5, 0.06, m, 0, 0.7, -0.22, 0.02); for (const x of [-0.2, 0.2]) for (const z of [-0.19, 0.19]) box(g, 0.04, 0.4, 0.04, metal(0x6a6e76), x, 0.2, z); shadowAll(g); return g; }
// банковская карта
const CARD_COLS = [['#2a6ad8', '#7ab0ff'], ['#e8302a', '#ffa07a'], ['#1d1d22', '#8a8a96'], ['#e8b020', '#fff0a0'], ['#3ab86a', '#b0f0c0']];
export function makeCard(i = 0) { const [a, b] = CARD_COLS[i % CARD_COLS.length]; const t = canvasTex(256, 160, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, a); gr.addColorStop(1, b); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#e8c86a'; c.fillRect(26, 50, 44, 34); c.fillStyle = 'rgba(255,255,255,0.9)'; c.font = '800 22px Mont'; c.fillText('**** ' + (1000 + i * 1234) % 9999, 26, 120); });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.006), [sm(0xdddddd), sm(0xdddddd), sm(0xdddddd), sm(0xdddddd), new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 }), sm(0x333333)]); m.castShadow = true; return m; }
export function makePhone() { const g = new THREE.Group(); box(g, 0.08, 0.15, 0.012, sm(0x1a1a1e, { roughness: 0.3 }), 0, 0, 0, 0.01); const t = canvasTex(64, 120, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5a3aff'); gr.addColorStop(1, '#3ac8ff'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(32, 50, 18, 0, 7); c.fill(); c.fillStyle = '#7a5a10'; c.font = '800 24px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('₿', 32, 52); });
  plane(g, 0.07, 0.135, new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), 0, 0, 0.007); shadowAll(g); return g; }
// аукцион: трибуна, мольберт, ваза на постаменте, молоток, табличка с номером
export function makePodium() { const g = new THREE.Group(); const wd = sm(0x7a3a1a, { roughness: 0.6 }); box(g, 0.8, 1.1, 0.6, wd, 0, 0.55, 0, 0.04); box(g, 0.9, 0.06, 0.7, wd, 0, 1.12, 0, 0.02);
  plane(g, 0.5, 0.5, new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (c) => { c.fillStyle = '#7a3a1a'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#e2b23a'; c.lineWidth = 8; c.beginPath(); c.arc(64, 64, 50, 0, 7); c.stroke(); c.fillStyle = '#e2b23a'; c.font = '800 70px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('A', 64, 68); }), roughness: 0.6 }), 0, 0.65, 0.302);
  shadowAll(g); return g; }
export function makeGavel() { const g = new THREE.Group(); cyl(g, 0.015, 0.018, 0.26, sm(0x6a3a1a), 0, -0.1, 0, 8); const hd = cyl(g, 0.045, 0.045, 0.14, sm(0x6a3a1a), 0, -0.24, 0, 14); hd.rotation.z = Math.PI / 2; shadowAll(g); return g; }
export function makePaddle(n = 7) { const g = new THREE.Group(); cyl(g, 0.012, 0.012, 0.22, sm(0x8a5a32), 0, -0.05, 0, 6); const t = textTex(String(n), { w: 128, h: 128, bg: '#ffffff', fg: '#1d2230', size: 90, border: '#e8302a' });
  const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.012), [sm(0xffffff), sm(0xffffff), sm(0xffffff), sm(0xffffff), new THREE.MeshStandardMaterial({ map: t }), new THREE.MeshStandardMaterial({ map: t })]); p.position.y = 0.15; g.add(p); shadowAll(g); return g; }
export function makeEasel(paintTex) { const g = new THREE.Group(); const wd = sm(0x9a6a3a, { roughness: 0.7 });
  for (const s of [-1, 1]) { const l = box(g, 0.05, 1.8, 0.05, wd, s * 0.32, 0.9, 0); l.rotation.z = -s * 0.12; } const bl = box(g, 0.05, 1.7, 0.05, wd, 0, 0.85, -0.35); bl.rotation.x = 0.22; box(g, 0.8, 0.05, 0.1, wd, 0, 0.72, 0.05);
  const fr = new THREE.Group(); fr.position.set(0, 1.25, 0.06); g.add(fr); box(fr, 0.95, 0.8, 0.05, metal(0xc8962a, 0.4), 0, 0, 0, 0.01); plane(fr, 0.82, 0.67, new THREE.MeshStandardMaterial({ map: paintTex, roughness: 0.8 }), 0, 0, 0.027);
  shadowAll(g); g.userData = { frame: fr }; return g; }
export function paintingTex() { return canvasTex(400, 330, (c, w, h) => { c.fillStyle = '#f6eed8'; c.fillRect(0, 0, w, h); // «шедевр»: каракули — домик, солнце, человечек
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#e8302a'; c.lineWidth = 10; c.strokeRect(120, 150, 130, 110); c.beginPath(); c.moveTo(110, 155); c.lineTo(185, 85); c.lineTo(262, 155); c.stroke();
  c.fillStyle = '#ffc81f'; c.beginPath(); c.arc(330, 70, 36, 0, 7); c.fill(); c.strokeStyle = '#ffc81f'; c.lineWidth = 6; for (let i = 0; i < 8; i++) { const a = i * 0.785; c.beginPath(); c.moveTo(330 + Math.cos(a) * 46, 70 + Math.sin(a) * 46); c.lineTo(330 + Math.cos(a) * 64, 70 + Math.sin(a) * 64); c.stroke(); }
  c.strokeStyle = '#2a6ad8'; c.lineWidth = 8; c.beginPath(); c.arc(60, 190, 16, 0, 7); c.moveTo(60, 206); c.lineTo(60, 250); c.moveTo(38, 222); c.lineTo(82, 222); c.moveTo(60, 250); c.lineTo(44, 285); c.moveTo(60, 250); c.lineTo(76, 285); c.stroke();
  c.fillStyle = '#3ab86a'; c.fillRect(0, 290, w, 40); c.strokeStyle = '#1d2230'; c.lineWidth = 4; c.font = '800 20px Mont'; c.fillStyle = '#1d2230'; c.fillText('Вася, 5 лет', 280, 316); }); }
export function makeVase() { const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#e8e2d4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a4ab8'; c.lineWidth = 8; for (let y = 40; y < h; y += 70) { c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, y + Math.sin(x * 0.06) * 14); c.stroke(); } c.fillStyle = '#2a4ab8'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(20 + i * 44, 72, 8, 0, 7); c.fill(); } }), roughness: 0.3 });
  box(g, 0.5, 0.9, 0.5, sm(0xf2ede0), 0, 0.45, 0, 0.03); box(g, 0.26, 0.36, 0.26, m, 0, 1.08, 0, 0.08); box(g, 0.14, 0.14, 0.14, m, 0, 1.31, 0, 0.03); box(g, 0.2, 0.04, 0.2, m, 0, 1.39, 0, 0.015);
  // трещина-склейка (антиквариат)
  plane(g, 0.12, 0.2, new THREE.MeshBasicMaterial({ map: canvasTex(64, 96, (c) => { c.strokeStyle = '#5a4a3a'; c.lineWidth = 3; c.beginPath(); c.moveTo(30, 0); c.lineTo(36, 30); c.lineTo(26, 52); c.lineTo(34, 96); c.stroke(); }), transparent: true, alphaTest: 0.3 }), 0.02, 1.08, 0.132);
  shadowAll(g); return g; }
// договор (бумага в руках): белый лист с текстом и печатью; setStamp(k)
export function makeContract() { const g = new THREE.Group(); const t = dynTex(256, 340, (c, w, h, st) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d2230'; c.font = '800 26px Mont'; c.textAlign = 'center'; c.fillText('ДОГОВОР', w / 2, 44); c.font = '800 15px Mont'; c.fillText('КУПЛИ-ПРОДАЖИ', w / 2, 68);
    c.fillStyle = '#9aa0aa'; for (let i = 0; i < 9; i++) c.fillRect(26, 92 + i * 20, w - 52 - (i % 3) * 30, 6); c.strokeStyle = '#1d2230'; c.lineWidth = 2; c.beginPath(); c.moveTo(30, 300); c.bezierCurveTo(60, 270, 80, 320, 110, 290); c.stroke();
    if (st > 0) { c.save(); c.globalAlpha = Math.min(1, st); c.translate(180, 280); c.rotate(-0.25); c.strokeStyle = '#2a8a3a'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 46, 0, 7); c.stroke(); c.fillStyle = '#2a8a3a'; c.font = '800 20px Mont'; c.fillText('ЧИСТО', 0, 7); c.restore(); } });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.004), [sm(0xffffff), sm(0xffffff), sm(0xffffff), sm(0xffffff), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }), sm(0xf4f4f4)]); m.castShadow = true; g.add(m); g.userData = { tex: t }; t.userData.draw('0', 0); return g; }
// крипто-обменник: киоск, монета ₿ на крыше, щель для купюр, лоток для монет
export function makeKiosk() {
  const g = new THREE.Group(); const body = sm(0x2a2e40, { roughness: 0.45 }), acc = sm(0xf7a21f, { roughness: 0.4 });
  box(g, 1.9, 2.3, 1.4, body, 0, 1.15, 0, 0.06); box(g, 2.1, 0.14, 1.6, acc, 0, 2.37, 0, 0.04);
  plane(g, 1.7, 0.42, signM('ОБМЕН КРИПТЫ', { w: 640, h: 128, bg: '#f7a21f', fg: '#1d2230', size: 72, glow: 0.25 }), 0, 1.95, 0.705);
  const scr = plane(g, 0.9, 0.55, new THREE.MeshBasicMaterial({ map: canvasTex(256, 160, (c, w, h) => { c.fillStyle = '#0e1430'; c.fillRect(0, 0, w, h); c.fillStyle = '#3aff8a'; c.font = '800 34px Mont'; c.textAlign = 'center'; c.fillText('$ → ₿', w / 2, 62); c.fillStyle = '#ffd24a'; c.font = '800 24px Mont'; c.fillText('КУРС ВЫГОДНЫЙ', w / 2, 112); }), toneMapped: false }), -0.35, 1.35, 0.705);
  box(g, 0.5, 0.06, 0.06, sm(0x111111), 0.5, 1.2, 0.71); box(g, 0.56, 0.12, 0.03, acc, 0.5, 1.2, 0.7);
  plane(g, 0.5, 0.12, signM('СЮДА $', { w: 256, h: 64, bg: '#2a2e40', fg: '#ffd24a', size: 40 }), 0.5, 1.36, 0.705);
  const tray = box(g, 0.6, 0.12, 0.3, sm(0x8a929c, { metalness: 0.5, roughness: 0.4 }), 0.5, 0.72, 0.82, 0.02);
  const coin = new THREE.Group(); coin.position.set(0, 3.05, 0); g.add(coin); const cm = metal(0xf2b51f, 0.3); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 40), cm); c.rotation.x = Math.PI / 2; coin.add(c);
  const ct = canvasTex(256, 256, (cx) => { cx.fillStyle = '#f2b51f'; cx.beginPath(); cx.arc(128, 128, 126, 0, 7); cx.fill(); cx.strokeStyle = '#c88a10'; cx.lineWidth = 12; cx.beginPath(); cx.arc(128, 128, 104, 0, 7); cx.stroke(); cx.fillStyle = '#ffffff'; cx.font = '800 170px Mont'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('₿', 128, 138); });
  for (const s of [1, -1]) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.54, 40), new THREE.MeshStandardMaterial({ map: ct, metalness: 0.3, roughness: 0.35 })); f.position.z = s * 0.062; if (s < 0) f.rotation.y = Math.PI; coin.add(f); }
  box(g, 0.08, 0.5, 0.08, metal(0x6a6e76), 0, 2.6, 0);
  shadowAll(g); g.userData = { coin, slot: V3(0.5, 1.2, 0.72), tray: V3(0.5, 0.8, 0.82) }; return g;
}
// билборд-экран на столбах (dynTex)
export function makeBillboard(w = 2.8, h = 1.7, y = 2.7) {
  const g = new THREE.Group(); const m = metal(0x4a4e58, 0.45); for (const s of [-1, 1]) box(g, 0.12, y - h / 2 + 0.1, 0.12, m, s * w * 0.35, (y - h / 2) / 2, -0.1);
  box(g, w + 0.2, h + 0.2, 0.16, sm(0x1d2230, { roughness: 0.4 }), 0, y, -0.08, 0.04);
  const t = dynTex(640, 400, () => {}); const scr = plane(g, w, h, new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), 0, y, 0.002);
  shadowAll(g); g.userData = { tex: t, scr }; return g;
}
export function makeTaxBox() { const g = new THREE.Group(); box(g, 0.42, 0.36, 0.32, sm(0x5a6a7a, { roughness: 0.5 }), 0, 0, 0, 0.03); box(g, 0.24, 0.02, 0.04, sm(0x111111), 0, 0.185, 0);
  plane(g, 0.36, 0.14, signM('НАЛОГИ', { w: 256, h: 96, bg: '#ffffff', fg: '#1e3a6a', size: 58, border: '#1e3a6a' }), 0, 0.02, 0.162); shadowAll(g); return g; }
export function makeSunglasses() { const g = new THREE.Group(); const m = sm(0x111216, { roughness: 0.2, metalness: 0.4 }); for (const s of [-1, 1]) box(g, 0.17, 0.1, 0.03, m, s * 0.11, 0, 0, 0.02); box(g, 0.08, 0.025, 0.025, m, 0, 0.025, 0); for (const s of [-1, 1]) box(g, 0.02, 0.025, 0.22, m, s * 0.255, 0.02, -0.1); return g; }
export function makeMustache(col = 0x3a2214) { const g = new THREE.Group(); const m = sm(col, { roughness: 0.8 }); for (const s of [-1, 1]) { const b = box(g, 0.13, 0.05, 0.03, m, s * 0.06, 0, 0, 0.015); b.rotation.z = -s * 0.25; } return g; }
export function makeFedora(col = 0x5a4a3a) { const g = new THREE.Group(); const m = sm(col, { roughness: 0.7 }); box(g, 0.7, 0.04, 0.66, m, 0, 0.53, 0, 0.015); box(g, 0.5, 0.2, 0.48, m, 0, 0.64, -0.005, 0.06); box(g, 0.51, 0.05, 0.49, sm(0x1d1d22), 0, 0.57, -0.005, 0.015); return g; }
// пена/пузыри (InstancedMesh)
export function makeBubbles(n = 60, r = 0.05) { const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(r, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, emissive: 0xdff4ff, emissiveIntensity: 0.25 }), n); m.frustumCulled = false; return m; }
export function makeCoins(n = 30) { const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, 0.015, 20), metal(0xf2b51f, 0.3), n); m.frustumCulled = false; m.castShadow = true; return m; }
// фонарь улицы, урна, лавочка — из tornado_models
