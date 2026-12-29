// Models for «Брат Мажор»: falling mansion, parking spot, junk (tables, fridge, frames, sheets), house made of junk, jacuzzi, bank claw.
import * as THREE from 'three';
import { clamp, lerp, hash, rng, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll, makeHouse, makeFence, makeTree } from './bus_models.js';
import { puffTex } from './train_models.js';
import { glassTex, causticTex, detailMansion, detailCar } from './bro_world.js';
export { V3, sm, metal, RB, box, cyl, shadowAll, makeHouse, makeFence, makeTree, puffTex };

const GOLD = () => new THREE.MeshStandardMaterial({ color: 0xf2b62a, roughness: 0.28, metalness: 0.55, emissive: 0x5a3a00, emissiveIntensity: 0.35 });
export const goldM = GOLD();
const mesh = (p, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); p.add(m); return m; };
export function textTex(str, { w = 512, h = 256, bg = '#fff', fg = '#111', size = 120, border = null, y = 0 } = {}) {
  return canvasTex(w, h, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); if (border) { c.strokeStyle = border; c.lineWidth = 18; c.strokeRect(12, 12, W - 24, H - 24); } c.fillStyle = fg; c.font = `800 ${size}px Mont`; c.textAlign = 'center'; c.textBaseline = 'middle'; const L = str.split('\n'); L.forEach((s, i) => c.fillText(s, W / 2, H / 2 + y + (i - (L.length - 1) / 2) * size * 1.05)); });
}
const texM = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.65, ...o });

// ---------- wood ----------
export function woodTex(seed, base, line = 'rgba(50,25,8,0.35)', n = 4) {
  return canvasTex(512, 512, (c, w, h) => { const r = rng(seed); c.fillStyle = base; c.fillRect(0, 0, w, h);
    for (let k = 0; k < n; k++) { const x = k * w / n; c.fillStyle = `rgba(${r() > 0.5 ? '255,230,190' : '40,20,5'},${0.06 + r() * 0.1})`; c.fillRect(x, 0, w / n, h);
      for (let i = 0; i < 16; i++) { c.strokeStyle = line; c.globalAlpha = 0.25 + r() * 0.4; c.lineWidth = 1 + r() * 2; const xx = x + r() * w / n; c.beginPath(); c.moveTo(xx, 0); c.bezierCurveTo(xx + (r() - 0.5) * 24, h * 0.3, xx + (r() - 0.5) * 24, h * 0.7, xx, h); c.stroke(); }
      c.globalAlpha = 1; c.fillStyle = 'rgba(30,14,4,0.6)'; c.fillRect(x, 0, 4, h); }
    for (let i = 0; i < 26; i++) { c.strokeStyle = 'rgba(255,240,215,0.25)'; c.lineWidth = 1 + r() * 2; const x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 90, y + (r() - 0.5) * 40); c.stroke(); } });
}
// tabletop looks (all clearly «tables»)
const TOPS = [
  () => texM(woodTex(1, '#b9793f')), () => texM(woodTex(2, '#8a4f28')), () => texM(woodTex(3, '#e2c08a')),
  () => texM(canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#1f7a58'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f4f4f0'; c.lineWidth = 16; c.strokeRect(8, 8, w - 16, h - 16); c.lineWidth = 7; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke(); })), // ping-pong table
  () => texM(woodTex(5, '#5f9fc4', 'rgba(20,50,80,0.4)')), () => texM(woodTex(6, '#c8553a', 'rgba(70,10,5,0.4)')), () => texM(woodTex(7, '#f0ead8', 'rgba(90,80,60,0.3)')),
];
let TM = null; const topMat = (i) => { TM ||= TOPS.map((f) => f()); return TM[i % TM.length]; };
const legMats = [0x6a3f1e, 0x4a2a14, 0xa87a44, 0x2c3440, 0x3a6a86, 0x7a2c1c, 0xb8ae94].map((c) => sm(c));
// table standing as a WALL panel: top in the XY plane (w × h), centre at the origin, legs stick out to +z
export function makeWallTable(w, h, kind = 0, leg = 0.42) {
  const g = new THREE.Group(); const m = topMat(kind), lm = legMats[kind % 7];
  mesh(g, RB(w - 0.02, h - 0.02, 0.09, 0.025), m);
  if (leg) { const ix = w / 2 - 0.14, iy = h / 2 - 0.14;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = mesh(g, new THREE.CylinderGeometry(0.032, 0.05, leg, 12), lm, sx * ix, sy * iy, 0.045 + leg / 2); l.rotation.x = Math.PI / 2; }
    for (const sy of [-1, 1]) box(g, w - 0.36, 0.07, 0.07, lm, 0, sy * iy, 0.08); for (const sx of [-1, 1]) box(g, 0.07, h - 0.36, 0.07, lm, sx * ix, 0, 0.08); }
  return shadowAll(g);
}
// normal standing table (junk): origin on the floor
export function makeTable(kind = 0, w = 1.8, d = 1.1, h = 0.8) { const g = new THREE.Group(); const t = makeWallTable(w, d, kind, h - 0.05); t.rotation.x = Math.PI / 2; t.position.y = h; g.add(t); return g; }

// ---------- corrugated metal sheet: lies in XZ, ridges along z ----------
const rustT = (seed, base) => canvasTex(256, 512, (c, w, h) => { const r = rng(seed); c.fillStyle = base; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, q = 6 + r() * 34; const gr = c.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, 'rgba(150,72,26,0.75)'); gr.addColorStop(1, 'rgba(150,72,26,0)'); c.fillStyle = gr; c.fillRect(x - q, y - q, q * 2, q * 2); }
  for (let i = 0; i < 40; i++) { c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 1 + r(); c.beginPath(); const x = r() * w, y = r() * h; c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 60); c.stroke(); } });
let SHM = null;
export function makeSheet(w = 1.05, l = 3.9, i = 0) {
  SHM ||= ['#9fb0bd', '#b0bcc4', '#7f95a6', '#a8a49a'].map((c, k) => new THREE.MeshStandardMaterial({ map: rustT(k + 3, c), roughness: 0.42, metalness: 0.35, side: THREE.DoubleSide }));
  const n = 48; const geo = new THREE.PlaneGeometry(w, l, n, 1); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position;
  for (let k = 0; k < p.count; k++) p.setY(k, 0.035 * Math.sin((p.getX(k) / w + 0.5) * Math.PI * 2 * 6)); geo.computeVertexNormals();
  const g = new THREE.Group(); const m = mesh(g, geo, SHM[i % 4]); m.castShadow = m.receiveShadow = true;
  for (const z of [-l / 2 + 0.12, l / 2 - 0.12]) for (const x of [-0.35, 0, 0.35]) { const b = mesh(g, new THREE.SphereGeometry(0.03, 8, 6), metal(0x555b62), x * w, 0.045, z); b.scale.y = 0.6; }
  return g;
}

// ---------- old window frames: centre at the origin, visible from both sides ----------
const GT = []; const glassM = (k = 0) => { const [a, b, c] = [['#ffe9c4', '#3a78a8', '#a8dcf6'], ['#ffd0c0', '#2f7090', '#a0dcf0'], ['#d8f0d0', '#3a78a8', '#b0e0f8'], ['#f6d4ea', '#3f74a8', '#a8d8f6'], ['#cfe6f4', '#3a7aa0', '#c0ecfa']][k % 5]; const map = GT[k % 5] ||= glassTex(a, b, c); return new THREE.MeshStandardMaterial({ map, roughness: 0.12, metalness: 0.05, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.12 }); };
export function makeWindow(w, h, kind = 0) {
  const g = new THREE.Group(); const col = [0xf4efe2, 0x3f8a6a, 0xd8892f, 0xe8e2f0, 0xc23b36][kind % 5]; const fm = sm(col), gl = glassM(kind); g.userData.glass = gl;
  if (kind === 4) { // porthole made of a washing-machine door
    const R = Math.min(w, h) / 2; const t = mesh(g, new THREE.TorusGeometry(R, 0.09, 14, 40), metal(0xd8dee4, 0.25)); t.scale.z = 1.3; const c = mesh(g, new THREE.CylinderGeometry(R, R, 0.16, 40), gl); c.rotation.x = Math.PI / 2; return shadowAll(g); }
  box(g, w, h, 0.13, gl, 0, 0, 0); const D = 0.22, F = 0.1;
  for (const s of [-1, 1]) { box(g, F, h + F, D, fm, s * w / 2, 0, 0, 0.02); box(g, w + F, F, D, fm, 0, s * h / 2, 0, 0.02); }
  box(g, 0.055, h, 0.18, fm, 0, 0, 0); if (kind !== 1) box(g, w, 0.055, 0.18, fm, 0, h * 0.12, 0);
  box(g, w + 0.24, 0.06, 0.32, fm, 0, -h / 2 - 0.06, 0.04, 0.02);
  return shadowAll(g);
}

// ---------- fridge as a front door: origin on the floor, centre; door hinge at -x, opens to +z ----------
export function makeFridge(w = 0.98, h = 2.08) {
  const g = new THREE.Group(); const D = 0.5; const paint = texM(canvasTex(256, 512, (c, W, H) => { const r = rng(9); c.fillStyle = '#dff0ea'; c.fillRect(0, 0, W, H); for (let i = 0; i < 16; i++) { const x = r() * W, y = r() > 0.5 ? r() * 50 : H - r() * 60, q = 5 + r() * 18; c.fillStyle = 'rgba(160,85,35,0.4)'; c.beginPath(); c.ellipse(x, y, q, q * 0.6, 0, 0, 7); c.fill(); } }), { roughness: 0.3, color: 0xffffff });
  const inside = sm(0xf4f8fa, { roughness: 0.4 });
  for (const s of [-1, 1]) box(g, 0.07, h, D, paint, s * (w / 2 - 0.035), h / 2, 0, 0.02);
  box(g, w, 0.08, D, paint, 0, h - 0.04, 0, 0.02); box(g, w, 0.05, D, paint, 0, 0.025, 0);
  const door = new THREE.Group(); door.position.set(-w / 2, 0, D / 2); g.add(door); g.userData.door = door;
  const dw = w, dd = 0.13; box(door, dw, h - 0.6, dd, paint, dw / 2, (h - 0.6) / 2 + 0.02, dd / 2 + 0.01, 0.05); box(door, dw, 0.54, dd, paint, dw / 2, h - 0.27, dd / 2 + 0.01, 0.05);
  const ch = metal(0xc6ccd2, 0.22); box(door, 0.05, 0.42, 0.07, ch, dw - 0.13, 1.12, dd + 0.05, 0.02); box(door, 0.05, 0.22, 0.07, ch, dw - 0.13, h - 0.3, dd + 0.05, 0.02);
  // magnets + ПОДПИШИСЬ sticker
  const st = mesh(door, new THREE.PlaneGeometry(0.62, 0.2), texM(textTex('ПОДПИШИСЬ', { w: 512, h: 164, bg: '#e8302a', fg: '#fff', size: 64, border: '#fff' }), { roughness: 0.5 }), 0.42, 1.22, dd + 0.018); st.rotation.z = 0.07;
  for (const [x, y, c] of [[0.22, 0.95, 0xffd21f], [0.4, 0.8, 0x3a8ee8], [0.62, 0.92, 0x6cc04a]]) { const m = mesh(door, new THREE.CylinderGeometry(0.04, 0.04, 0.03, 16), sm(c), x, y, dd + 0.025); m.rotation.x = Math.PI / 2; }
  // shelves on the inner side of the door
  for (const y of [0.35, 0.8, 1.6]) { box(door, dw - 0.24, 0.12, 0.1, inside, dw / 2, y, -0.05, 0.02); for (let i = 0; i < 4; i++) { const b = mesh(door, new THREE.CylinderGeometry(0.035, 0.04, 0.2, 12), sm([0xffffff, 0xd8302a, 0x4aa84a, 0xf2a51e][(i + Math.round(y * 5)) % 4]), 0.22 + i * 0.18, y + 0.12, -0.05); b.castShadow = true; } }
  return shadowAll(g);
}

// ---------- junk ----------
export function makeSofa(col = 0xb8403a) { const g = new THREE.Group(); const m = sm(col, { roughness: 0.85 }), d = sm(new THREE.Color(col).multiplyScalar(0.8), { roughness: 0.85 });
  box(g, 1.7, 0.3, 0.8, d, 0, 0.25, 0, 0.08); for (const s of [-1, 1]) { box(g, 0.76, 0.18, 0.7, m, s * 0.38, 0.46, 0.04, 0.07); box(g, 0.76, 0.55, 0.22, m, s * 0.38, 0.75, -0.3, 0.09); box(g, 0.22, 0.5, 0.82, d, s * 0.86, 0.42, 0, 0.09); }
  const p = box(g, 0.26, 0.2, 0.02, sm(0x4a78c0), 0.42, 0.72, -0.18, 0.005); p.rotation.x = -0.05; for (const x of [-0.75, 0.75]) for (const z of [-0.3, 0.3]) cyl(g, 0.04, 0.03, 0.12, sm(0x3a2412), x, 0.06, z, 10); return shadowAll(g); }
export function makeTV() { const g = new THREE.Group(); box(g, 0.95, 0.72, 0.5, texM(woodTex(8, '#7a4a28')), 0, 0.36, 0, 0.05); const t = canvasTex(128, 96, (c, w, h) => { ['#e8e8e8', '#e8d83a', '#3ad8d8', '#3ad84a', '#d83ad8', '#d83a3a', '#3a4ad8'].forEach((k, i) => { c.fillStyle = k; c.fillRect(i * w / 7, 0, w / 7 + 1, h); }); });
  const scr = mesh(g, RB(0.62, 0.5, 0.06, 0.03), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.0, roughness: 0.2 }), -0.1, 0.38, 0.24); g.userData.scr = scr; for (const y of [0.5, 0.36]) { const k = cyl(g, 0.045, 0.045, 0.05, sm(0x222222), 0.35, y, 0.26, 14); k.rotation.x = Math.PI / 2; }
  for (const s of [-1, 1]) { const a = cyl(g, 0.01, 0.012, 0.55, metal(0xb0b6bc), s * 0.16, 0.95, 0, 6); a.rotation.z = -s * 0.55; } return shadowAll(g); }
export function makeWasher() { const g = new THREE.Group(); const w = sm(0xeef2f4, { roughness: 0.3 }); box(g, 0.72, 0.86, 0.66, w, 0, 0.43, 0, 0.04); const t = mesh(g, new THREE.TorusGeometry(0.22, 0.04, 12, 32), metal(0xb8c0c8, 0.25), 0, 0.4, 0.34); t.castShadow = true; const c = cyl(g, 0.21, 0.21, 0.04, new THREE.MeshStandardMaterial({ color: 0x35536a, roughness: 0.08 }), 0, 0.4, 0.33, 28); c.rotation.x = Math.PI / 2; box(g, 0.66, 0.1, 0.02, sm(0xb9c6d0), 0, 0.76, 0.335); const k = cyl(g, 0.035, 0.035, 0.04, sm(0xe8302a), 0.24, 0.76, 0.35, 12); k.rotation.x = Math.PI / 2; return shadowAll(g); }
export function makeChair(col = 0x9a6234) { const g = new THREE.Group(); const m = sm(col); box(g, 0.46, 0.05, 0.44, m, 0, 0.46, 0, 0.02); for (const x of [-0.19, 0.19]) { for (const z of [-0.18, 0.18]) box(g, 0.05, 0.46, 0.05, m, x, 0.23, z); box(g, 0.05, 0.55, 0.05, m, x, 0.74, -0.2); } for (const y of [0.68, 0.84, 0.98]) box(g, 0.4, 0.07, 0.03, m, 0, y, -0.2); return shadowAll(g); }
export function makeShade(col = 0xe86a9a) { const g = new THREE.Group(); mesh(g, new THREE.CylinderGeometry(0.17, 0.36, 0.3, 28, 1, true), sm(col, { side: THREE.DoubleSide, roughness: 0.8 }), 0, 0, 0); for (const [r, y] of [[0.17, 0.15], [0.36, -0.15]]) { const t = mesh(g, new THREE.TorusGeometry(r, 0.014, 8, 28), sm(0xffe6b0), 0, y, 0); t.rotation.x = Math.PI / 2; } return shadowAll(g); }
export function makeToilet() { const g = new THREE.Group(); const w = sm(0xf6f8fa, { roughness: 0.2 }); const b = cyl(g, 0.22, 0.15, 0.4, w, 0, 0.2, 0.05, 24); b.scale.z = 1.25; const s = mesh(g, new THREE.TorusGeometry(0.17, 0.05, 10, 28), w, 0, 0.42, 0.06); s.rotation.x = Math.PI / 2; s.scale.y = 1.25; box(g, 0.44, 0.42, 0.18, w, 0, 0.62, -0.26, 0.04); return shadowAll(g); }
export function makeFolding() { const g = new THREE.Group(); const f = metal(0xaab2ba, 0.3), c = sm(0x2f7ad0, { roughness: 0.8 }); box(g, 0.56, 0.04, 0.5, c, 0, 0.46, 0, 0.015); const bk = box(g, 0.56, 0.5, 0.04, c, 0, 0.8, -0.27, 0.015); bk.rotation.x = -0.15; for (const s of [-1, 1]) { const a = box(g, 0.035, 0.035, 0.72, f, s * 0.29, 0.24, 0); a.rotation.x = 0.7; const b = box(g, 0.035, 0.035, 0.72, f, s * 0.29, 0.24, 0); b.rotation.x = -0.7; box(g, 0.05, 0.035, 0.5, f, s * 0.3, 0.68, 0); box(g, 0.035, 0.62, 0.035, f, s * 0.29, 0.76, -0.26); } return shadowAll(g); }
export function makeHammer() { const g = new THREE.Group(); const h = cyl(g, 0.02, 0.024, 0.42, sm(0xc08a4a), 0, -0.14, 0, 10); h.castShadow = true; const hd = box(g, 0.09, 0.09, 0.24, metal(0x6a727a, 0.3), 0, -0.36, 0.02, 0.015); hd.castShadow = true; return g; }
export function makeHardHat(col = 0xffc21f) { const g = new THREE.Group(); const m = sm(col, { roughness: 0.35 }); const d = mesh(g, new THREE.SphereGeometry(0.36, 36, 18, 0, 6.2832, 0, Math.PI / 2), m); d.scale.set(1, 0.92, 1.02); const b = cyl(g, 0.4, 0.41, 0.035, m, 0, 0.01, 0.03, 36); b.scale.z = 1.08; for (const x of [-0.09, 0, 0.09]) { const r = mesh(g, new THREE.TorusGeometry(0.355, 0.02, 8, 28, Math.PI), m, x, 0, 0); r.rotation.y = Math.PI / 2; r.scale.set(1.02, 0.94, 1); } return shadowAll(g); }
export function makeCocktail() { const g = new THREE.Group(); const gl = new THREE.MeshStandardMaterial({ color: 0xe8f6ff, roughness: 0.05, transparent: true, opacity: 0.45, side: THREE.DoubleSide }); cyl(g, 0.012, 0.012, 0.14, gl, 0, 0.02, 0, 8); cyl(g, 0.07, 0.07, 0.012, gl, 0, -0.05, 0, 20); mesh(g, new THREE.CylinderGeometry(0.12, 0.02, 0.14, 24, 1, true), gl, 0, 0.16, 0); cyl(g, 0.1, 0.02, 0.11, sm(0xff5a3a, { emissive: 0x802010, emissiveIntensity: 0.4 }), 0, 0.15, 0, 24); const u = mesh(g, new THREE.ConeGeometry(0.1, 0.05, 10), sm(0xffd21f), 0.06, 0.33, 0); u.rotation.z = -0.35; const s = cyl(g, 0.006, 0.006, 0.24, sm(0xd8b070), 0.03, 0.24, 0, 6); s.rotation.z = -0.35; return g; }
export function makeSuitcase() { const g = new THREE.Group(); box(g, 0.8, 0.52, 0.26, sm(0x8a4a24), 0, 0.27, 0, 0.05); for (const x of [-0.24, 0.24]) box(g, 0.07, 0.54, 0.28, sm(0x4a2410), x, 0.27, 0, 0.01); const h = mesh(g, new THREE.TorusGeometry(0.09, 0.018, 8, 16, Math.PI), sm(0x2a1408), 0, 0.53, 0); return shadowAll(g); }
export function makeDuck() { const g = new THREE.Group(); const y = sm(0xffd21f, { roughness: 0.3 }); const b = mesh(g, new THREE.SphereGeometry(0.11, 18, 14), y); b.scale.set(1, 0.75, 1.25); mesh(g, new THREE.SphereGeometry(0.075, 16, 12), y, 0, 0.12, 0.07); const k = mesh(g, new THREE.ConeGeometry(0.03, 0.06, 10), sm(0xff7a1a), 0, 0.11, 0.16); k.rotation.x = Math.PI / 2; for (const s of [-1, 1]) mesh(g, new THREE.SphereGeometry(0.013, 8, 6), sm(0x111111), s * 0.035, 0.14, 0.13); return shadowAll(g); }

// ---------- parking sign ----------
export function makePSign() { const g = new THREE.Group(); cyl(g, 0.035, 0.035, 2.1, metal(0x9aa2aa), 0, 1.05, 0, 12); const s = new THREE.Group(); s.position.y = 1.95; g.add(s); const edge = sm(0xf4f6f8);
  box(s, 0.7, 0.7, 0.05, [edge, edge, edge, edge, texM(textTex('P', { w: 256, h: 256, bg: '#1f62c8', fg: '#fff', size: 210, border: '#fff', y: 8 })), edge], 0, 0, 0.03); return shadowAll(g); }
export function makeCone() { const g = new THREE.Group(); const o = sm(0xff6a1a); box(g, 0.36, 0.04, 0.36, o, 0, 0.02, 0, 0.01); cyl(g, 0.03, 0.14, 0.46, o, 0, 0.27, 0, 20); cyl(g, 0.075, 0.1, 0.1, sm(0xffffff), 0, 0.3, 0, 20); return shadowAll(g); }

// ---------- dirt clump under things torn out of / dropped into the ground ----------
export function makeClump(w, d, h, mat, seed = 1) { const geo = new THREE.SphereGeometry(1, 40, 14, 0, 6.2832, Math.PI / 2, Math.PI / 2); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(z, x), sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); const k = lerp(1, sq, 0.75) * (0.94 + hash(Math.round(a * 9) + seed + Math.round(y * 6)) * 0.12 * -y); p.setXYZ(i, x * w / 2 * k, y * h * (0.8 + 0.25 * hash(Math.round(a * 7) + 3)), z * d / 2 * k); } geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.castShadow = true; return m; }

// ---------- MANSION: origin at the ground centre, front = +z ----------
export const MAN = { w: 10, d: 6, bal: 4.02, balZ: 4.0, top: 12.6 };
export function makeMansion() {
  const g = new THREE.Group(); const { w, d } = MAN; const zf = d / 2;
  const wallT = canvasTex(1024, 1024, (c, W, H) => { const r = rng(4); c.fillStyle = '#f6ead0'; c.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 128) for (let x = (y / 128 % 2) * -128; x < W; x += 256) { c.fillStyle = `rgba(${r() > 0.5 ? '255,250,235' : '190,160,110'},${0.1 + r() * 0.12})`; c.fillRect(x + 3, y + 3, 250, 122); c.strokeStyle = 'rgba(150,120,80,0.35)'; c.lineWidth = 4; c.strokeRect(x, y, 256, 128); } }, [3, 2]);
  const wall = texM(wallT, { roughness: 0.75 }), trim = sm(0xffffff, { roughness: 0.4 }), stone = sm(0xc9bfae), gmap = glassTex(), glass = new THREE.MeshStandardMaterial({ map: gmap, roughness: 0.1, metalness: 0.05, emissive: 0xffffff, emissiveMap: gmap, emissiveIntensity: 0.1 });
  g.userData.glass = glass; g.userData.wall = wall;
  const roofT = canvasTex(512, 512, (c, W, H) => { const r = rng(6); c.fillStyle = '#2f5f8f'; c.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 32) for (let x = (y / 32 % 2) * -20; x < W; x += 40) { c.fillStyle = `rgba(${r() > 0.5 ? '120,180,230' : '10,25,50'},${0.1 + r() * 0.18})`; c.beginPath(); c.roundRect(x + 1, y + 1, 38, 34, [0, 0, 18, 18]); c.fill(); c.strokeStyle = 'rgba(10,20,40,0.5)'; c.lineWidth = 2; c.stroke(); } }, [4, 1]); const roof = texM(roofT, { roughness: 0.5 });
  box(g, w + 0.4, 0.5, d + 0.4, stone, 0, 0.25, 0, 0.05); box(g, w, 6.8, d, wall, 0, 3.8, 0);
  // side wings (towers) for a palace silhouette
  for (const s of [-1, 1]) { cyl(g, 1.25, 1.3, 7.6, wall, s * (w / 2 - 0.1), 4.2, zf - 0.4, 40); for (const y of [3.9, 8.0]) cyl(g, 1.42, 1.42, 0.22, trim, s * (w / 2 - 0.1), y, zf - 0.4, 40); const cn = mesh(g, new THREE.ConeGeometry(1.6, 2.6, 40), roof, s * (w / 2 - 0.1), 9.4, zf - 0.4); cn.castShadow = true; mesh(g, new THREE.SphereGeometry(0.17, 16, 12), goldM, s * (w / 2 - 0.1), 10.8, zf - 0.4);
    for (const y of [2.3, 6.0]) for (const a of [-0.5, 0.5]) { const q = new THREE.Group(); q.position.set(s * (w / 2 - 0.1) + Math.sin(a) * 1.27, y, zf - 0.4 + Math.cos(a) * 1.27); q.rotation.y = a; box(q, 0.72, 1.7, 0.08, trim, 0, 0, 0, 0.02); box(q, 0.56, 1.54, 0.1, glass, 0, 0, 0.01); box(q, 0.05, 1.54, 0.12, trim, 0, 0, 0.02); g.add(q); } }
  // cornices
  for (const y of [3.75, 7.15]) box(g, w + 0.25, 0.24, d + 0.3, trim, 0, y, 0, 0.04);
  // mansard roof
  { const sh = new THREE.CylinderGeometry(0.62, 1, 2.3, 4, 1); sh.rotateY(Math.PI / 4); const m = mesh(g, sh, roof, 0, 8.4, 0); m.scale.set((w + 0.3) / Math.SQRT2, 1, (d + 0.3) / Math.SQRT2); box(g, w * 0.66, 0.14, d * 0.66, trim, 0, 9.6, 0, 0.03); }
  // central dome with a golden $ 
  cyl(g, 1.15, 1.25, 0.9, wall, 0, 10.05, 0.3, 40); cyl(g, 1.32, 1.32, 0.14, trim, 0, 10.5, 0.3, 40); const dm = mesh(g, new THREE.SphereGeometry(1.2, 40, 20, 0, 6.2832, 0, Math.PI / 2), goldM, 0, 10.55, 0.3); dm.scale.y = 1.05; cyl(g, 0.05, 0.07, 0.8, goldM, 0, 12.1, 0.3, 10); mesh(g, new THREE.SphereGeometry(0.16, 16, 12), goldM, 0, 12.5, 0.3);
  // windows
  const win = (x, y, h = 1.75) => { box(g, 1.02, h + 0.24, 0.12, trim, x, y, zf + 0.04, 0.02); box(g, 0.8, h, 0.12, glass, x, y, zf + 0.07); box(g, 0.05, h, 0.14, trim, x, y, zf + 0.09); box(g, 0.8, 0.05, 0.14, trim, x, y + h * 0.18, zf + 0.09); box(g, 1.25, 0.12, 0.26, trim, x, y - h / 2 - 0.14, zf + 0.12, 0.02); };
  for (const x of [-2.9, 2.9]) { win(x, 2.2); win(x, 5.6); } for (const x of [-1.25, 1.25]) win(x, 5.6);
  for (const x of [-2.6, 0, 2.6]) { box(g, 1.0, 1.1, 0.7, trim, x, 8.35, zf - 0.3, 0.04); box(g, 0.66, 0.76, 0.1, glass, x, 8.35, zf + 0.06); const r = mesh(g, new THREE.CylinderGeometry(0.5, 0.5, 0.9, 24, 1, false, -Math.PI / 2, Math.PI), roof, x, 8.88, zf - 0.32); r.rotation.x = Math.PI / 2; }
  // portico with balcony
  for (const x of [-2.1, -0.95, 0.95, 2.1]) { cyl(g, 0.17, 0.2, 3.0, trim, x, 2.05, zf + 1.75, 24); box(g, 0.5, 0.16, 0.5, trim, x, 3.6, zf + 1.75, 0.03); box(g, 0.5, 0.2, 0.5, trim, x, 0.62, zf + 1.75, 0.03); }
  box(g, 5.0, 0.5, 2.2, stone, 0, 0.25, zf + 1.1, 0.03); for (let i = 0; i < 3; i++) box(g, 3.4, 0.16 * (3 - i), 0.35, stone, 0, 0.08 * (3 - i), zf + 2.35 + i * 0.33, 0.02);
  box(g, 5.1, 0.3, 2.3, trim, 0, 3.85, zf + 1.1, 0.04);
  const rail = new THREE.Group(); g.add(rail); box(rail, 5.0, 0.1, 0.16, trim, 0, 4.92, zf + 2.1, 0.03); for (let i = 0; i <= 16; i++) { const b = cyl(rail, 0.05, 0.07, 0.84, trim, -2.4 + i * 0.3, 4.44, zf + 2.1, 10); b.scale.set(1, 1, 1); } for (const s of [-1, 1]) { box(rail, 0.14, 0.1, 2.1, trim, s * 2.42, 4.92, zf + 1.1, 0.03); for (let i = 0; i < 6; i++) cyl(rail, 0.05, 0.07, 0.84, trim, s * 2.42, 4.44, zf + 0.2 + i * 0.32, 10); }
  // doors
  box(g, 1.9, 2.75, 0.16, trim, 0, 1.85, zf + 0.05, 0.03); const dr = texM(woodTex(12, '#7a3a18')); for (const s of [-1, 1]) { box(g, 0.74, 2.5, 0.16, dr, s * 0.39, 1.77, zf + 0.09, 0.02); const k = mesh(g, new THREE.SphereGeometry(0.06, 14, 10), goldM, s * 0.13, 1.7, zf + 0.22); k.castShadow = true; }
  box(g, 1.1, 2.4, 0.12, glass, 0, 5.35, zf + 0.07); // balcony door
  // wall lamps, crest
  for (const s of [-1, 1]) { const l = mesh(g, new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffd070, emissiveIntensity: 0.8 }), s * 1.25, 2.5, zf + 0.25); box(g, 0.05, 0.2, 0.3, goldM, s * 1.25, 2.3, zf + 0.15); }
  shadowAll(g); detailMansion(g, MAN, goldM); return g;
}

// ---------- pool (raised rim), convertible car, golden statue ----------
export function makePool(w, d) { const g = new THREE.Group(); const tile = new THREE.MeshStandardMaterial({ roughness: 0.4, map: canvasTex(1024, 256, (c, W, H) => { const r = rng(3); for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { c.fillStyle = ['#f6f0e2', '#eee4d0', '#f9f5ea', '#e8dcc6'][Math.floor(r() * 4)]; c.fillRect(i * 128, j * 128, 128, 128); c.strokeStyle = 'rgba(130,110,84,0.55)'; c.lineWidth = 5; c.strokeRect(i * 128, j * 128, 128, 128); } }) }); for (const s of [-1, 1]) { box(g, w + 0.8, 0.26, 0.4, tile, 0, 0.13, s * (d / 2 + 0.2), 0.05); box(g, 0.4, 0.26, d, tile, s * (w / 2 + 0.2), 0.13, 0, 0.05); }
  const t = causticTex();
  const wt = mesh(g, new THREE.PlaneGeometry(w, d, 40, 40), new THREE.MeshStandardMaterial({ map: t, roughness: 0.12, metalness: 0.05, emissive: 0x0a5a78, emissiveIntensity: 0.35 }), 0, 0.19, 0); wt.rotation.x = -Math.PI / 2; g.userData.tex = t; shadowAll(g); wt.castShadow = false; return g; }
export function makeSportCar(col = goldM) { const g = new THREE.Group(); const dk = sm(0x18181c, { roughness: 0.4 }), gl = new THREE.MeshStandardMaterial({ color: 0x9ad0f0, transparent: true, opacity: 0.45, roughness: 0.05 });
  box(g, 1.8, 0.4, 4.1, col, 0, 0.5, 0, 0.17); box(g, 1.62, 0.26, 1.35, col, 0, 0.72, 1.1, 0.12); box(g, 1.66, 0.3, 0.95, col, 0, 0.74, -1.45, 0.12); box(g, 1.34, 0.12, 1.4, dk, 0, 0.72, -0.25, 0.04);
  for (const s of [-1, 1]) { box(g, 0.5, 0.55, 0.16, sm(0xd8302a), s * 0.36, 0.95, -0.75, 0.06); box(g, 0.5, 0.14, 0.5, sm(0xd8302a), s * 0.36, 0.78, -0.45, 0.05); box(g, 0.36, 0.1, 0.06, sm(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.6 }), s * 0.58, 0.58, 2.03, 0.02); for (const z of [-1.3, 1.3]) { const w = cyl(g, 0.36, 0.36, 0.26, dk, s * 0.82, 0.36, z, 28); w.rotation.z = Math.PI / 2; const h = cyl(g, 0.21, 0.21, 0.27, metal(0xd8dee4, 0.2), s * 0.825, 0.36, z, 10); h.rotation.z = Math.PI / 2; } }
  const ws = box(g, 1.44, 0.46, 0.05, gl, 0, 1.02, 0.42, 0.01); ws.rotation.x = -0.5; box(g, 1.5, 0.05, 0.4, col, 0, 1.05, -1.85, 0.02); for (const s of [-1, 1]) box(g, 0.05, 0.2, 0.2, col, s * 0.6, 0.95, -1.85, 0.01); shadowAll(g); detailCar(g, col); return g; }

// ---------- jacuzzi: half of a huge barrel ----------
export const TUB = { R: 1.0, H: 0.86, WY: 0.7 };
export function makeTub() { const g = new THREE.Group(); const { R, H, WY } = TUB; const w1 = sm(0xb9783c), w2 = sm(0xa1642e), hoop = metal(0x6a727a, 0.35); const N = 28;
  for (let i = 0; i < N; i++) { const a = i / N * 6.2832; const s = box(g, 2 * Math.PI * R / N * 1.02, H, 0.09, i % 2 ? w1 : w2, Math.sin(a) * R, H / 2, Math.cos(a) * R, 0.015); s.rotation.y = a; }
  for (const y of [0.2, 0.62]) { const t = mesh(g, new THREE.TorusGeometry(R + 0.055, 0.03, 8, 56), hoop, 0, y, 0); t.rotation.x = Math.PI / 2; }
  const wt = canvasTex(256, 256, (c, W, H2) => { c.fillStyle = '#35c4dc'; c.fillRect(0, 0, W, H2); const r = rng(3); for (let i = 0; i < 130; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.5})`; c.beginPath(); c.arc(r() * W, r() * H2, 2 + r() * 8, 0, 7); c.fill(); } });
  const water = mesh(g, new THREE.CircleGeometry(R - 0.04, 48), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.1, emissive: 0x0a6a80, emissiveIntensity: 0.4 }), 0, WY, 0); water.rotation.x = -Math.PI / 2; water.receiveShadow = true; g.userData.water = water;
  const foam = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 12, 8), sm(0xffffff, { roughness: 0.25 }), 90); foam.frustumCulled = false; g.add(foam); g.userData.foam = foam; shadowAll(g); return g; }

// ---------- bank claw: origin = hub, prongs hang down; userData.open(k) ----------
export function makeClaw() { const g = new THREE.Group(); const st = metal(0x4a525c, 0.35), yl = sm(0xffc21f, { roughness: 0.35 }); cyl(g, 1.5, 1.9, 1.0, yl, 0, 0, 0, 40); cyl(g, 1.95, 1.95, 0.25, st, 0, -0.5, 0, 40); cyl(g, 0.6, 0.9, 0.8, st, 0, 0.85, 0, 24); cyl(g, 0.16, 0.16, 60, st, 0, 31, 0, 12);
  const pr = []; for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; const piv = new THREE.Group(); piv.rotation.y = a; g.add(piv); const p = new THREE.Group(); p.position.set(0, -0.5, 1.6); piv.add(p); const up = box(p, 0.7, 0.55, 4.4, st, 0, -0.35, 2.0, 0.1); up.rotation.x = 0.35; const dn = box(p, 0.65, 4.6, 0.5, st, 0, -3.2, 4.1, 0.1); dn.rotation.x = 0.06; const tip = box(p, 0.6, 0.45, 1.3, yl, 0, -5.4, 3.5, 0.08); tip.rotation.x = -0.35; const kn = cyl(p, 0.5, 0.5, 0.8, yl, 0, -1.1, 4.05, 20); kn.rotation.z = Math.PI / 2; pr.push(p); }
  const T = texM(textTex('БАНК', { w: 1024, h: 384, bg: '#123a7a', fg: '#ffd21f', size: 270, border: '#ffd21f', y: 12 })); const b = sm(0x123a7a); box(g, 5.0, 1.9, 0.2, [b, b, b, b, T, b], 0, 0.5, 2.1); g.userData.open = (k) => pr.forEach((p) => { p.rotation.x = -k * 0.45; }); shadowAll(g); return g; }

// ---------- paper money / debt letters ----------
export const billTex = () => canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#7fc46a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2f7a2a'; c.lineWidth = 9; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = '#d8f0c0'; c.beginPath(); c.arc(w / 2, h / 2, 40, 0, 7); c.fill(); c.fillStyle = '#1f5a1f'; c.font = '800 72px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', w / 2, h / 2 + 4); });
export const debtTex = () => canvasTex(256, 340, (c, w, h) => { c.fillStyle = '#fbf6ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8241c'; c.fillRect(0, 0, w, 96); c.fillStyle = '#fff'; c.font = '800 68px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ДОЛГ', w / 2, 52); for (let i = 0; i < 5; i++) { c.fillStyle = '#9a9488'; c.fillRect(28, 126 + i * 30, w - 56 - (i % 2) * 50, 11); } c.fillStyle = '#d8241c'; c.font = '800 46px Mont'; c.fillText('$$$', w / 2, h - 32); });
