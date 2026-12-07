// Models for «Битва снайперов»: sniper rifle (flip-up lens cap, bipod), ghillie suit strips, binoculars, helmet on a stick,
// bullet with trail, bottles on a log, boulder, rocky ridge, light bulb, plasters, glint / sun / flash textures.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ---------- textures ----------
export const puffTex = () => canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
export const glowTex = (c0 = '255,255,255', c1 = '255,220,150') => canvasTex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, `rgba(${c0},1)`); gr.addColorStop(0.18, `rgba(${c0},0.9)`); gr.addColorStop(0.4, `rgba(${c1},0.35)`); gr.addColorStop(1, `rgba(${c1},0)`); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
// 4/8-ray lens glint star
export const glintTex = () => canvasTex(512, 512, (g, w, h) => { const cx = w / 2, cy = h / 2;
  const gr = g.createRadialGradient(cx, cy, 0, cx, cy, w * 0.22); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,250,220,0.8)'); gr.addColorStop(1, 'rgba(255,230,160,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (const [a, L, wd] of [[0, 0.5, 14], [Math.PI / 2, 0.5, 14], [Math.PI / 4, 0.3, 7], [-Math.PI / 4, 0.3, 7]]) { g.save(); g.translate(cx, cy); g.rotate(a); const lg = g.createLinearGradient(-w * L, 0, w * L, 0); lg.addColorStop(0, 'rgba(255,240,200,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,1)'); lg.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = lg; g.beginPath(); g.moveTo(-w * L, 0); g.lineTo(0, -wd); g.lineTo(w * L, 0); g.lineTo(0, wd); g.closePath(); g.fill(); g.restore(); } });
export const flashTex = () => canvasTex(256, 256, (g, w, h) => { const cx = w / 2, cy = h / 2; const r = rng(3);
  const gr = g.createRadialGradient(cx, cy, 0, cx, cy, w / 2); gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.25, 'rgba(255,220,120,0.95)'); gr.addColorStop(0.6, 'rgba(255,140,40,0.5)'); gr.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = gr;
  g.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; const q = (i % 2 ? 0.22 : 0.5) * w * (0.7 + r() * 0.3); g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } g.closePath(); g.fill(); });
export const trailTex = () => canvasTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.85)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const gx = g.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, 'rgba(0,0,0,1)'); gx.addColorStop(0.5, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = gx; g.fillRect(0, 0, w, h); }, [1, 1]);

// ---------- sniper rifle ----------
// local frame: barrel along +y (stock butt at y = 0), scope on the -z side ("top"), grip toward +z
export function makeRifle(body = 0x4a5a32, dark = 0x1d1f1c) {
  const g = new THREE.Group(); const bm = sm(body, { roughness: 0.6 }); const dm = metal(dark, 0.45); const blk = sm(0x151515, { roughness: 0.5 });
  box(g, 0.07, 0.3, 0.13, bm, 0, 0.15, 0.02, 0.025);                      // stock
  box(g, 0.06, 0.06, 0.09, blk, 0, 0.02, 0.03, 0.02);                     // butt pad
  box(g, 0.075, 0.42, 0.09, bm, 0, 0.5, 0.0, 0.02);                       // receiver + forend
  box(g, 0.045, 0.07, 0.11, bm, 0, 0.34, 0.08, 0.02).rotation.x = 0.35;   // pistol grip
  cyl(g, 0.016, 0.018, 0.62, dm, 0, 0.98, -0.015, 12);                     // barrel
  const mz = cyl(g, 0.026, 0.026, 0.07, dm, 0, 1.3, -0.015, 12);           // muzzle brake
  cyl(g, 0.012, 0.012, 0.05, dm, 0.05, 0.42, -0.01, 8).rotation.z = Math.PI / 2; // bolt
  // scope
  const sc = new THREE.Group(); sc.position.set(0, 0.47, -0.095); g.add(sc);
  cyl(sc, 0.026, 0.026, 0.3, blk, 0, 0, 0, 16); cyl(sc, 0.038, 0.03, 0.08, blk, 0, 0.17, 0, 16); cyl(sc, 0.034, 0.028, 0.06, blk, 0, -0.17, 0, 16);
  cyl(sc, 0.018, 0.018, 0.05, blk, 0, 0, -0.03, 10).rotation.x = Math.PI / 2;
  for (const y of [-0.08, 0.08]) box(sc, 0.03, 0.025, 0.06, dm, 0, y, 0.045);
  const lensM = new THREE.MeshPhysicalMaterial({ color: 0x6ab0ff, roughness: 0.02, metalness: 0.3, clearcoat: 1, emissive: 0x1a3a6a, emissiveIntensity: 0.4 });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.033, 20), lensM); lens.position.set(0, 0.212, 0); lens.rotation.x = -Math.PI / 2; sc.add(lens);
  // flip-up cap (hinge on the -z side of the objective)
  const capP = new THREE.Group(); capP.position.set(0, 0.215, -0.04); sc.add(capP);
  const cap = cyl(capP, 0.041, 0.041, 0.02, sm(0x2a2a2a), 0, 0.0, 0.04, 16);
  // bipod
  const bip = new THREE.Group(); bip.position.set(0, 0.68, 0.05); g.add(bip);
  for (const s of [-1, 1]) { const l = cyl(bip, 0.008, 0.008, 0.22, dm, s * 0.03, 0, 0.11, 6); l.rotation.x = Math.PI / 2; l.rotation.z = s * 0.25; }
  shadowAll(g); lens.castShadow = false;
  g.userData = { scope: sc, lens, lensM, cap: capP, muzzle: mz };
  return g;
}

// ---------- ghillie suit: shaggy strips merged per body part ----------
const GH = [0x5f7a34, 0x6f8a3c, 0x4f6a2c, 0x7a8a44, 0x5a5a30, 0x8a9a4c, 0x6a7a2a];
function stripGeo(r, len, seed) { const g = new THREE.ConeGeometry(r, len, 4, 1); g.translate(0, -len / 2, 0); g.scale(1, 1, 0.35); const c = new THREE.Color(GH[seed % GH.length]).offsetHSL(0, 0, (hash(seed) - 0.5) * 0.08);
  const cols = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < g.attributes.position.count; i++) cols.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.deleteAttribute('uv'); return g; }
// parts: [parent, cy0, cy1, radius, count, hanging-axis-down?]; strips stick out from a cylinder around the part's local y axis
export function addGhillie(ch, seed = 1, mat = null) {
  const m = mat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }); const r = rng(seed); const parts = [];
  const cylStrips = (parent, y0, y1, rad, n, len = 0.16, sz = 0.72) => { const gs = []; for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, y = y0 + r() * (y1 - y0); const g = stripGeo(0.028 + r() * 0.02, len * (0.7 + r() * 0.6), Math.floor(r() * 1000));
      const o = new THREE.Object3D(); o.position.set(Math.sin(a) * rad, y, Math.cos(a) * rad * sz); o.rotation.set((r() - 0.5) * 0.6 + Math.cos(a) * 0.5, a, -Math.sin(a) * 0.5 + (r() - 0.5) * 0.4); o.updateMatrix(); g.applyMatrix4(o.matrix); gs.push(g); }
    const mesh = new THREE.Mesh(mergeGeometries(gs), m); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); parts.push(mesh); return mesh; };
  cylStrips(ch.spine, 0.05, 0.68, 0.22, 70, 0.2); cylStrips(ch.hips, -0.12, 0.08, 0.24, 26, 0.2);
  for (let i = 0; i < 2; i++) { cylStrips(ch.arms[i], -0.3, 0.02, 0.09, 16, 0.13, 1); cylStrips(ch.elbows[i], -0.28, 0.0, 0.08, 14, 0.12, 1); cylStrips(ch.legs[i], -0.45, 0.0, 0.11, 18, 0.14, 1); cylStrips(ch.knees[i], -0.42, 0.0, 0.1, 16, 0.13, 1); }
  // hood: strips over the skull top/back
  { const gs = []; for (let i = 0; i < 46; i++) { const a = r() * Math.PI * 2, el = 0.15 + r() * 1.15; if (Math.cos(a) > 0.55 && el < 0.9) continue; const n = V3(Math.sin(a) * Math.sin(el), Math.cos(el), Math.cos(a) * Math.sin(el)); const g = stripGeo(0.03 + r() * 0.02, 0.15 + r() * 0.12, Math.floor(r() * 1000));
      const o = new THREE.Object3D(); o.position.copy(n.clone().multiplyScalar(0.32)).add(V3(0, 0.3, 0)); o.lookAt(o.position.clone().add(V3(n.x, -1.6, n.z))); o.rotateX(Math.PI / 2); o.updateMatrix(); g.applyMatrix4(o.matrix); gs.push(g); }
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.335, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), sm(0x5a7032, { roughness: 0.9 })); hood.position.y = 0.3; hood.rotation.x = -0.35; hood.castShadow = true; ch.head.add(hood); parts.push(hood);
    const mesh = new THREE.Mesh(mergeGeometries(gs), m); mesh.castShadow = true; ch.head.add(mesh); parts.push(mesh); }
  return parts;
}

// ---------- binoculars (eyepieces at origin, looking along +y) ----------
export function makeBinoculars() {
  const g = new THREE.Group(); const b = sm(0x2a3a22, { roughness: 0.55 }); const k = sm(0x111111);
  for (const s of [-1, 1]) { cyl(g, 0.034, 0.03, 0.17, b, s * 0.045, 0.085, 0, 16); cyl(g, 0.038, 0.038, 0.03, k, s * 0.045, 0.17, 0, 16); cyl(g, 0.022, 0.024, 0.03, k, s * 0.045, -0.005, 0, 12); }
  box(g, 0.05, 0.06, 0.03, b, 0, 0.08, 0, 0.01);
  const lensM = new THREE.MeshPhysicalMaterial({ color: 0x8ac8ff, roughness: 0.02, metalness: 0.4, clearcoat: 1, emissive: 0x2a5a9a, emissiveIntensity: 0.6 });
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.031, 18), lensM); l.position.set(s * 0.045, 0.186, 0); l.rotation.x = -Math.PI / 2; g.add(l); }
  shadowAll(g); g.userData.lensM = lensM; return g;
}
// helmet on a stick: stick bottom at origin, along +y
export function makeHelmetStick() {
  const g = new THREE.Group(); cyl(g, 0.016, 0.02, 1.5, sm(0x8a6a3a, { roughness: 0.9 }), 0, 0.75, 0, 8);
  const hm = sm(0x55663a, { roughness: 0.6 }); const h = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), hm); h.position.y = 1.42; h.scale.set(1, 0.85, 1.05); g.add(h);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.022, 8, 28), hm); rim.rotation.x = Math.PI / 2; rim.position.y = 1.42; g.add(rim);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.01, 6, 16, Math.PI), sm(0x3a2a1a)); strap.position.y = 1.4; strap.rotation.z = Math.PI; g.add(strap);
  shadowAll(g); g.userData.helmet = h; return g;
}
// bullet (tip toward +y) + trail
export function makeBullet() {
  const g = new THREE.Group(); const br = metal(0xd8a040, 0.25), cu = metal(0xc87040, 0.3);
  cyl(g, 0.012, 0.012, 0.035, br, 0, 0, 0, 14); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.03, 14), cu); tip.position.y = 0.032; g.add(tip);
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.022, 1, 12, 1, true), new THREE.MeshBasicMaterial({ map: trailTex(), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, opacity: 0.9 }));
  tr.geometry.translate(0, -0.5, 0); g.add(tr); g.userData.trail = tr;
  const rings = []; for (let i = 0; i < 3; i++) { const rg = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.004, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false })); rg.rotation.x = Math.PI / 2; g.add(rg); rings.push(rg); } g.userData.rings = rings;
  return g;
}
// glass bottle (stands on y = 0)
export function makeBottle(col = 0x3a8a3a) {
  const pts = [[0, 0], [0.045, 0], [0.05, 0.015], [0.05, 0.16], [0.03, 0.22], [0.016, 0.25], [0.016, 0.3], [0, 0.3]].map(([x, y]) => new THREE.Vector2(x, y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.85 })); m.castShadow = true;
  const g = new THREE.Group(); g.add(m); const lab = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.07, 18, 1, true), sm(0xf2e6c8)); lab.position.y = 0.09; g.add(lab); return g;
}
// lumpy rock
export function rockGeo(r, seed, det = 3, flat = 0.8) { const g = new THREE.IcosahedronGeometry(r, det); const p = g.attributes.position; const rr = rng(seed);
  const ph = [rr() * 6, rr() * 6, rr() * 6];
  for (let i = 0; i < p.count; i++) { const v = V3(p.getX(i), p.getY(i), p.getZ(i)); const n = v.clone().normalize(); const d = 1 + Math.sin(n.x * 3 + ph[0]) * Math.sin(n.y * 2.5 + ph[1]) * Math.sin(n.z * 3 + ph[2]) * 0.18 + Math.sin(n.x * 9 + n.z * 7 + ph[1]) * 0.03; v.multiplyScalar(d); v.y *= flat; p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g; }
export const rockTex = (seed = 3) => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#8f8a80'; g.fillRect(0, 0, w, h); const r = rng(seed);
  for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, rad = 20 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, r() > 0.5 ? 'rgba(160,155,145,0.5)' : 'rgba(100,95,88,0.45)'); gr.addColorStop(1, 'rgba(140,135,125,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(110,140,70,0.35)'; g.beginPath(); g.arc(r() * w, r() * h, 6 + r() * 18, 0, 7); g.fill(); }
  for (let i = 0; i < 2500; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'; g.fillRect(r() * w, r() * h, 2, 2); } }, [1, 1]);
// light bulb (base at origin, glass up)
export function makeBulb() {
  const g = new THREE.Group(); const glassM = new THREE.MeshStandardMaterial({ color: 0xfff6c0, emissive: 0xffd84a, emissiveIntensity: 0, roughness: 0.2, transparent: true, opacity: 0.92 });
  const gl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), glassM); gl.position.y = 0.2; g.add(gl);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.08, 18), glassM); neck.position.y = 0.07; g.add(neck);
  for (let i = 0; i < 3; i++) cyl(g, 0.072, 0.072, 0.022, metal(0xb8b8b8, 0.3), 0, 0.0 - i * 0.028, 0, 18);
  cyl(g, 0.03, 0.04, 0.03, sm(0x222222), 0, -0.085, 0, 12);
  const fil = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.006, 6, 16, Math.PI), new THREE.MeshBasicMaterial({ color: 0xffa020, toneMapped: false })); fil.position.y = 0.2; g.add(fil);
  g.userData.glassM = glassM; return g;
}
// plaster cross (sticks on +z)
export function makePlaster() { const g = new THREE.Group(); const m = sm(0xf0c8a0, { roughness: 0.8 }); box(g, 0.16, 0.05, 0.015, m, 0, 0, 0, 0.01).rotation.z = 0.6; box(g, 0.16, 0.05, 0.015, m, 0, 0, 0.004, 0.01).rotation.z = -0.6; return g; }
// eye patch for the enemy (on the head, in front of the left eye)
export function makeEyePatch() { const g = new THREE.Group(); const k = sm(0x111111, { roughness: 0.6 }); const p = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.35), k); p.rotation.x = Math.PI / 2; p.scale.set(1, 0.6, 1.05); g.add(p);
  const st = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.012, 6, 40), k); st.rotation.set(0, 0, 0.35); st.position.set(0.0, 0.0, -0.31); st.scale.set(1, 1, 1); g.add(st); return g; }
// wooden log
export function makeLog(len = 1.6, r = 0.14) { const g = new THREE.Group(); const l = cyl(g, r, r, len, sm(0x7a5230, { roughness: 0.95 }), 0, 0, 0, 14); l.rotation.z = Math.PI / 2; for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(r, 14), sm(0xd8b078)); e.position.x = s * len / 2; e.rotation.y = s * Math.PI / 2; g.add(e); } shadowAll(g); return g; }
