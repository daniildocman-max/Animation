// Модели для «Выживание в тайге» (стиль 4): кубические ели со снежными шапками (одиночные и лес одним мешем),
// лапник (панели и ветки), костёр с языками-кубиками, отражатель из брёвен, банка, кружка с марлей, пень,
// вязаная шапка с помпоном, рюкзак, блочный вертолёт спасателей с надписью «ПОДПИШИСЬ», верёвочная лестница.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, hash, canvasTex } from '../lib.js';
import { block } from '../blocky.js';
import { V3, sm, metal, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, box, cyl, shadowAll };

const pl = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...extra });
const M = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

// ---------- текстуры ----------
export const needleTex = () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#2f6e3c'; g.fillRect(0, 0, w, h); const r = rng(17);
  for (let row = 0; row < 6; row++) { const y0 = row * 44 + 20; g.strokeStyle = '#5a3a22'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, y0); g.lineTo(w, y0); g.stroke();
    for (let x = 0; x < w; x += 7) for (const s of [-1, 1]) { const c = r() > 0.5 ? '#4f9a52' : (r() > 0.5 ? '#3d8044' : '#24552d'); g.strokeStyle = c; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + 9, y0 + s * (14 + r() * 6)); g.stroke(); } } }, [1, 1]);
export const gauzeTex = () => canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#f4efe2'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(150,140,120,0.55)'; g.lineWidth = 1.4;
  for (let i = 0; i <= w; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } }, [2, 2]);

// ---------- ель: квадратный ствол + ярусы-плиты из мягких кубов со снежными шапками ----------
// spec(h, seed) → список ящиков {w,h,d,x,y,z,ry,kind} (kind: trunk | leaf | snow)
function spruceSpec(h, seed, low = 0.18, rot = true) {
  const r = rng(seed * 7 + 3); const out = []; const tw = Math.max(0.2, h * 0.06);
  out.push({ w: tw, h: h * 0.55, d: tw, x: 0, y: h * 0.275, z: 0, ry: 0, kind: 'trunk' });
  const n = 5; const base = h * low, top = h * 0.97; const W0 = h * 0.62;
  for (let i = 0; i < n; i++) { const u = i / (n - 1); const y = base + (top - base) * Math.pow(u, 0.9) * 0.86; const w = W0 * (1 - u * 0.8) * (0.92 + r() * 0.12); const th = h * 0.13 * (1 - u * 0.35);
    const ry = rot ? r() * 1.2 : (r(), i * 0.08); out.push({ w, h: th, d: w, x: 0, y: y + th / 2, z: 0, ry, kind: 'leaf' });
    out.push({ w: w * 0.8, h: th * 0.28, d: w * 0.8, x: 0, y: y + th + th * 0.1, z: 0, ry: ry + 0.1, kind: 'snow' }); }
  out.push({ w: W0 * 0.16, h: h * 0.1, d: W0 * 0.16, x: 0, y: top + h * 0.02, z: 0, ry: 0.4, kind: 'leaf' });
  out.push({ w: W0 * 0.12, h: h * 0.03, d: W0 * 0.12, x: 0, y: top + h * 0.085, z: 0, ry: 0.4, kind: 'snow' });
  return out;
}
const MAT = { trunk: () => pl(0x6b4426, { roughness: 0.9 }), leaf: () => pl(0x2f6e3c, { roughness: 0.8 }), snow: () => pl(0xf4f8ff, { roughness: 0.85 }) };
export function makeSpruce(h, seed = 1, low = 0.18, leafCol = 0x2f6e3c, rot = true) {
  const g = new THREE.Group(); const mats = { trunk: MAT.trunk(), leaf: pl(leafCol, { roughness: 0.8 }), snow: MAT.snow() };
  for (const b of spruceSpec(h, seed, low, rot)) { const m = M(block(b.w, b.h, b.d, Math.min(b.w, b.h, b.d) * 0.22), mats[b.kind], g, b.x, b.y, b.z); m.rotation.y = b.ry; }
  g.userData.lowY = h * low; g.userData.width = h * 0.62; return g;
}
// лес одним мешем на материал (быстро): trees = [[x, z, h, seed]]
export function makeForest(trees) {
  const parts = { trunk: [], leaf: [], leaf2: [], snow: [] }; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  const cache = new Map(); const geo = (w, h, d) => { const k = [w, h, d].map((v) => v.toFixed(2)).join(); if (!cache.has(k)) cache.set(k, new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.2)); return cache.get(k); };
  for (const [x, z, h, seed] of trees) { const alt = hash(seed * 1.7) > 0.5;
    for (const b of spruceSpec(h, seed)) { const gg = geo(b.w, b.h, b.d).clone(); m4.compose(V3(x + b.x, b.y, z + b.z), q.setFromEuler(new THREE.Euler(0, b.ry, 0)), V3(1, 1, 1)); gg.applyMatrix4(m4);
      parts[b.kind === 'leaf' && alt ? 'leaf2' : b.kind].push(gg); } }
  const g = new THREE.Group();
  const mats = { trunk: MAT.trunk(), leaf: MAT.leaf(), leaf2: pl(0x3a7a44, { roughness: 0.8 }), snow: MAT.snow() };
  for (const k in parts) if (parts[k].length) { const m = new THREE.Mesh(mergeGeometries(parts[k]), mats[k]); m.receiveShadow = true; g.add(m); }
  return g;
}

// ---------- лапник: плоская «лапа» с хвоей ----------
let _nt = null; export const lapnikMat = () => { if (!_nt) _nt = new THREE.MeshStandardMaterial({ map: needleTex(), roughness: 0.85 }); return _nt; };
export function makeLapnikPanel(w, h) { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.07, 2, 0.03), lapnikMat()); m.castShadow = m.receiveShadow = true; return m; }

// ---------- костёр ----------
export function makeFire() {
  const g = new THREE.Group(); const stoneM = sm(0x8e9096, { roughness: 0.9 });
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const s = M(new THREE.SphereGeometry(0.075 + hash(i) * 0.02, 10, 8), stoneM, g, Math.cos(a) * 0.3, 0.05, Math.sin(a) * 0.3); s.scale.y = 0.75; }
  const ash = M(new THREE.CylinderGeometry(0.24, 0.26, 0.02, 20), sm(0x3a3430, { roughness: 1 }), g, 0, 0.01, 0);
  const sticks = new THREE.Group(); g.add(sticks); const stM = sm(0x8a6a44, { roughness: 0.9 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const p = new THREE.Group(); p.rotation.y = a; sticks.add(p); const s = M(new THREE.CylinderGeometry(0.016, 0.02, 0.48, 6), stM, p, 0.1, 0.19, 0); s.rotation.z = 0.45; }
  const logs = new THREE.Group(); g.add(logs); const lgM = sm(0x7a4e2a, { roughness: 0.85 }); const endM = sm(0xd8b07a, { roughness: 0.8 });
  for (let i = 0; i < 3; i++) { const p = new THREE.Group(); p.rotation.y = i * 2.1 + 0.3; logs.add(p); const l = M(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8), lgM, p, 0, 0.07, 0.12); l.rotation.x = Math.PI / 2; l.rotation.z = 0.15;
    for (const s of [-1, 1]) { const e = M(new THREE.CircleGeometry(0.045, 8), endM, l, 0, s * 0.251, 0); e.rotation.x = s * -Math.PI / 2; } }
  const flame = new THREE.Group(); flame.position.y = 0.06; g.add(flame); const fl = [];
  const cols = [0xff4a12, 0xff7a1a, 0xffa31f, 0xffd23a, 0xfff07a];
  for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(block(1, 1, 1, 0.22), new THREE.MeshBasicMaterial({ color: cols[i % 5], toneMapped: false })); flame.add(c); fl.push({ c, ph: hash(i * 3.3) * 6.28, r: hash(i * 5.1), k: i }); }
  g.userData = { sticks, logs, flame, fl };
  return g;
}
// языки пламени: k — сила 0..1
export function animFire(F, t, k) {
  const U = F.userData; U.flame.visible = k > 0.01;
  U.fl.forEach((f, i) => { const u = ((t * 1.6 + f.r) % 1); const base = 0.24 * (1 - i / 12) * k; const s = base * (1 - u * 0.75) * (0.85 + 0.15 * Math.sin(t * 13 + f.ph));
    f.c.scale.setScalar(Math.max(0.001, s)); f.c.position.set(Math.sin(f.ph + t * 3) * 0.07 * (1 - u), u * 0.55 * k + 0.08, Math.cos(f.ph * 1.3 + t * 2.6) * 0.07 * (1 - u)); f.c.rotation.set(t * 2 + i, t * 1.5 + i, 0); });
}

// ---------- отражатель из брёвен: колья + брёвна вдоль z ----------
export function makeReflector(len = 1.7) {
  const g = new THREE.Group(); const lgM = sm(0x7a4e2a, { roughness: 0.85 }); const endM = sm(0xd9b37c, { roughness: 0.8 }); const stakeM = sm(0x6a4426, { roughness: 0.9 });
  const stakes = []; for (const z of [-len / 2 + 0.12, len / 2 - 0.12]) for (const x of [-0.15, 0.15]) { const s = M(new THREE.CylinderGeometry(0.035, 0.04, 1.15, 8), stakeM, g, x, 0.575, z); stakes.push(s); }
  const logs = []; for (let i = 0; i < 4; i++) { const l = M(new THREE.CylinderGeometry(0.115, 0.115, len, 12), lgM, g, 0, 0.115 + i * 0.225, 0); l.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) { const e = M(new THREE.CircleGeometry(0.1, 12), endM, l, 0, s * (len / 2 + 0.001), 0); e.rotation.x = s * -Math.PI / 2; } l.userData.y0 = l.position.y; logs.push(l); }
  g.userData = { stakes, logs }; return g;
}

// ---------- банка, кружка, марля, пень ----------
export function makeCan() {
  const g = new THREE.Group(); const m = metal(0xb8bcc4, 0.35);
  M(new THREE.CylinderGeometry(0.075, 0.075, 0.16, 20, 1, true), m, g, 0, 0.08, 0); M(new THREE.CylinderGeometry(0.075, 0.075, 0.006, 20), m, g, 0, 0.003, 0);
  const lab = sm(0xd8402a); for (const [x, z, ry] of [[0, 0.068, 0], [0, -0.068, 0], [0.068, 0, Math.PI / 2], [-0.068, 0, Math.PI / 2]]) { const b = M(new THREE.BoxGeometry(0.13, 0.07, 0.006), lab, g, x, 0.075, z); b.rotation.y = ry; }
  const snow = M(block(0.12, 0.16, 0.12, 0.04), sm(0xf6faff, { roughness: 0.9 }), g, 0, 0.1, 0); // снег с горкой
  const water = M(new THREE.BoxGeometry(0.12, 0.02, 0.12), new THREE.MeshStandardMaterial({ color: 0x5aa8e0, roughness: 0.15, emissive: 0x1a4a7a, emissiveIntensity: 0.3 }), g, 0, 0.02, 0);
  g.userData = { snow, water }; return g;
}
export function makeMug() {
  const g = new THREE.Group(); const m = sm(0x2f7fd8, { roughness: 0.35 });
  M(new THREE.CylinderGeometry(0.07, 0.07, 0.13, 20, 1, true), m, g, 0, 0.065, 0); M(new THREE.CylinderGeometry(0.07, 0.07, 0.006, 20), m, g, 0, 0.003, 0);
  const rim = M(new THREE.BoxGeometry(0.15, 0.012, 0.15), sm(0xffffff), g, 0, 0.128, 0); rim.visible = false;
  const h = M(new THREE.TorusGeometry(0.04, 0.012, 6, 12, Math.PI), m, g, 0.065, 0.065, 0); h.rotation.z = -Math.PI / 2;
  const water = M(new THREE.BoxGeometry(0.12, 0.01, 0.12), new THREE.MeshStandardMaterial({ color: 0x6ab8ea, roughness: 0.1, emissive: 0x1a4a7a, emissiveIntensity: 0.3 }), g, 0, 0.01, 0);
  g.userData = { water }; return g;
}
// марля, провисающая в кружку: sag 0..1
export function makeGauze() {
  const geo = new THREE.PlaneGeometry(0.26, 0.26, 14, 14); geo.rotateX(-Math.PI / 2); const p0 = geo.attributes.position.array.slice();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: gauzeTex(), roughness: 0.95, side: THREE.DoubleSide })); m.castShadow = true; m.receiveShadow = true;
  m.userData.setSag = (s) => { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = p0[i * 3], z = p0[i * 3 + 2]; const r = Math.max(Math.abs(x), Math.abs(z));
      const y = r < 0.07 ? -s * 0.05 * Math.cos(r / 0.07 * Math.PI / 2) : -(r - 0.07) * 0.9; P.setY(i, y); } P.needsUpdate = true; geo.computeVertexNormals(); };
  m.userData.setSag(0.3); return m;
}
export function makeStump(h = 0.35) {
  const g = new THREE.Group(); M(new THREE.CylinderGeometry(0.2, 0.24, h, 14), sm(0x6a4426, { roughness: 0.95 }), g, 0, h / 2, 0);
  const top = M(new THREE.CylinderGeometry(0.185, 0.185, 0.012, 14), sm(0xd8b07a, { roughness: 0.85 }), g, 0, h + 0.004, 0); g.userData.h = h; return g;
}
// ---------- одежда героя ----------
export function makeBeanie(col = 0xe8302a, band = 0xf4f4f4) {
  const g = new THREE.Group();
  M(block(0.565, 0.2, 0.53, 0.07), pl(col), g, 0, 0.6, -0.005);
  M(block(0.6, 0.09, 0.565, 0.035), pl(band), g, 0, 0.505, -0.005);
  M(block(0.14, 0.13, 0.14, 0.05), pl(band), g, 0, 0.74, -0.005);
  return g;
}
export function makeBackpack() {
  const g = new THREE.Group(); M(block(0.44, 0.5, 0.2, 0.06), pl(0x3f7a3a), g, 0, 0.38, -0.26); M(block(0.36, 0.16, 0.08, 0.03), pl(0x2f5e2c), g, 0, 0.26, -0.39);
  M(block(0.5, 0.1, 0.12, 0.04), pl(0x2f7fd8), g, 0, 0.68, -0.27); return g; // скатка сверху
}
// ---------- вертолёт спасателей (вдоль x, нос в +x) ----------
const labelTex = () => canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8302a'; g.fillRect(0, h - 36, w, 36); g.fillRect(0, 0, w, 20);
  g.fillStyle = '#1d2230'; g.font = '800 120px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ПОДПИШИСЬ', w / 2, h / 2 - 4); });
export function makeHeli() {
  const g = new THREE.Group(); const red = pl(0xe8302a, { roughness: 0.4 }), white = pl(0xf2f2f2, { roughness: 0.4 }), dark = pl(0x23262e, { roughness: 0.5 }), glass = pl(0x3a6a9a, { roughness: 0.15, metalness: 0.3 });
  M(block(2.2, 1.15, 1.2, 0.3), red, g, 0, 0, 0);
  M(block(0.9, 0.85, 1.1, 0.28), glass, g, 0.85, 0.05, 0); M(block(0.5, 0.5, 1.0, 0.2), red, g, 1.2, -0.25, 0);
  M(block(2.0, 0.32, 0.32, 0.1), red, g, -1.9, 0.2, 0); M(block(0.4, 0.75, 0.14, 0.06), red, g, -2.85, 0.5, 0);
  for (const s of [-1, 1]) { const lb = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.42), new THREE.MeshStandardMaterial({ map: labelTex(), roughness: 0.5 })); lb.position.set(-0.25, 0.08, s * 0.605); if (s < 0) lb.rotation.y = Math.PI; g.add(lb); }
  M(block(0.4, 0.22, 0.4, 0.08), dark, g, 0, 0.66, 0); M(block(0.12, 0.2, 0.12, 0.04), dark, g, 0, 0.84, 0);
  for (const s of [-1, 1]) { M(block(2.0, 0.07, 0.07, 0.03), dark, g, 0.05, -0.92, s * 0.55); for (const x of [-0.5, 0.6]) M(block(0.06, 0.35, 0.06, 0.02), dark, g, x, -0.73, s * 0.5); }
  const rotor = new THREE.Group(); rotor.position.y = 0.95; g.add(rotor); for (let i = 0; i < 2; i++) { const b = M(block(4.6, 0.04, 0.22, 0.02), dark, rotor, 0, 0, 0); b.rotation.y = i * Math.PI / 2; }
  const tail = new THREE.Group(); tail.position.set(-2.85, 0.55, 0.1); g.add(tail); for (let i = 0; i < 2; i++) { const b = M(block(0.07, 0.75, 0.03, 0.01), dark, tail, 0, 0, 0); b.rotation.z = i * Math.PI / 2; }
  const beacon = new THREE.Mesh(block(0.1, 0.08, 0.1, 0.03), new THREE.MeshBasicMaterial({ color: 0xff3a2a, toneMapped: false })); beacon.position.set(0, -0.6, 0); g.add(beacon);
  // верёвочная лестница (свисает из двери)
  const ladder = new THREE.Group(); ladder.position.set(0.1, -0.55, 0.62); g.add(ladder); const rope = pl(0xe8c87a, { roughness: 0.9 });
  for (const x of [-0.18, 0.18]) M(new THREE.BoxGeometry(0.03, 1, 0.03), rope, ladder, x, -0.5, 0); for (let i = 0; i < 12; i++) M(new THREE.BoxGeometry(0.4, 0.035, 0.05), pl(0x8a5a32), ladder, 0, -0.08 - i * 0.075, 0);
  g.userData = { rotor, tail, beacon, ladder }; return g;
}
