// Models for «Убежище в колодце»: log well (сруб) with roof and windlass, campfire, chimney, furniture, garden.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// wood texture (logs / planks)
export const woodTex = (seed = 1, base = '#9a6a3c', rep = [1, 1]) => canvasTex(512, 256, (g, w, h) => { const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${r() > 0.5 ? '60,35,15' : '200,150,100'},${0.15 + r() * 0.2})`; g.lineWidth = 1 + r() * 3; g.beginPath(); const y = r() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 4); g.stroke(); }
  for (let i = 0; i < 6; i++) { const x = r() * w, y = r() * h; g.fillStyle = 'rgba(50,28,12,0.5)'; g.beginPath(); g.ellipse(x, y, 10 + r() * 8, 5 + r() * 3, 0, 0, 7); g.fill(); } }, rep);

// ================= WELL (сруб) =================
// local origin = centre of the shaft at ground level; opening |x|,|z| < WELL.in
export const WELL = { in: 0.65, out: 0.9, h: 0.84, postX: 1.0, crankY: 2.05, crankR: 0.1, roofY: 2.95 };
export function makeWell() {
  const g = new THREE.Group(); const W = WELL;
  const logT = woodTex(3, '#8a5a30', [3, 1]); const logM = new THREE.MeshStandardMaterial({ map: logT, roughness: 0.85 });
  const endM = sm(0xc89a62, { roughness: 0.9 });
  const lr = 0.105, n = 4; const front = [];
  for (let k = 0; k < n; k++) {
    const y = lr + k * lr * 1.95; const c = (W.in + W.out) / 2;
    for (const [axis, s] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]]) {
      const len = 2 * W.out + 0.22 + ((k + (axis === 'x' ? 0 : 1)) % 2) * 0.1;
      const lg = new THREE.Mesh(new THREE.CylinderGeometry(lr, lr * 1.05, len, 14), [logM, endM, endM]);
      if (axis === 'x') { lg.rotation.z = Math.PI / 2; lg.position.set(0, y + ((k % 2) ? 0 : 0.03), s * c); }
      else { lg.rotation.x = Math.PI / 2; lg.position.set(s * c, y + ((k % 2) ? 0.03 : 0), 0); }
      g.add(lg); if (axis === 'x' && s > 0) front.push(lg);
    }
  }
  // top boards
  const plankM = new THREE.MeshStandardMaterial({ map: woodTex(5, '#a87444', [2, 1]), roughness: 0.8 });
  for (const s of [-1, 1]) { const pf = box(g, 2 * W.out + 0.1, 0.05, W.out - W.in + 0.06, plankM, 0, W.h + 0.02, s * (W.in + W.out) / 2); if (s > 0) front.push(pf); box(g, W.out - W.in + 0.06, 0.05, 2 * W.in, plankM, s * (W.in + W.out) / 2, W.h + 0.02, 0); }
  // posts + roof
  const postM = new THREE.MeshStandardMaterial({ map: woodTex(7, '#7a4e2a', [1, 3]), roughness: 0.85 });
  for (const s of [-1, 1]) { box(g, 0.13, W.roofY + 0.05, 0.13, postM, s * W.postX, (W.roofY + 0.05) / 2, 0, 0.02); }
  const roofM = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { const r = rng(9); c.fillStyle = '#9a4a2a'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = -(y % 64) / 2; x < w; x += 32) { c.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.14})`; c.fillRect(x, y, 30, 30); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x, y + 29, 32, 3); c.fillRect(x + 29, y, 3, 32); } }, [2, 1]), roughness: 0.8 });
  for (const s of [-1, 1]) { const rf = box(g, 2.5, 0.06, 1.05, roofM, 0, W.roofY - 0.3, s * 0.42, 0.02); rf.rotation.x = s * 0.62; }
  box(g, 2.55, 0.1, 0.1, postM, 0, W.roofY + 0.0, 0, 0.02);
  // windlass
  const crank = new THREE.Group(); crank.position.set(0, W.crankY, 0); g.add(crank);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(W.crankR, W.crankR, 2 * W.postX - 0.14, 16), logM); drum.rotation.z = Math.PI / 2; crank.add(drum);
  const ropeM = sm(0xc8a868, { roughness: 0.95 });
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(W.crankR + 0.025, W.crankR + 0.025, 0.7, 16), ropeM); wrap.rotation.z = Math.PI / 2; wrap.position.x = 0.15; crank.add(wrap);
  const handle = new THREE.Group(); handle.position.x = W.postX + 0.08; crank.add(handle);
  { const ax = cyl(handle, 0.025, 0.025, 0.12, metal(0x4a4a4a), 0.04, 0, 0, 8); ax.rotation.z = Math.PI / 2; box(handle, 0.04, 0.42, 0.04, metal(0x4a4a4a), 0.1, -0.2, 0); const hg = cyl(handle, 0.035, 0.035, 0.18, postM, 0.18, -0.4, 0, 10); hg.rotation.z = Math.PI / 2; }
  // rope + bucket (set by setBucket)
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 6), ropeM); g.add(rope);
  const bucket = new THREE.Group(); g.add(bucket);
  { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.28, 16, 1, true), new THREE.MeshStandardMaterial({ map: woodTex(11, '#8a6a42', [2, 1]), roughness: 0.8, side: THREE.DoubleSide })); b.position.y = -0.2; bucket.add(b);
    for (const y of [-0.1, -0.3]) { const hoop = new THREE.Mesh(new THREE.TorusGeometry(y > -0.2 ? 0.165 : 0.14, 0.012, 6, 20), metal(0x3a3a3a)); hoop.rotation.x = Math.PI / 2; hoop.position.y = y; bucket.add(hoop); }
    const bot = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), sm(0x6a4a2a)); bot.rotation.x = -Math.PI / 2; bot.position.y = -0.33; bucket.add(bot);
    const hd = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.01, 6, 16, Math.PI), metal(0x3a3a3a)); hd.position.y = -0.06; bucket.add(hd); }
  const ropeTop = V3(0.15, W.crankY - W.crankR - 0.02, 0);
  g.userData = { crank, handle, rope, bucket, front,
    setBucket(local, crankAng = 0) { crank.rotation.x = crankAng; bucket.position.copy(local); const a = ropeTop, b = local; const d = b.clone().sub(a); const L = d.length(); rope.scale.set(1, Math.max(0.01, L), 1); rope.position.copy(a).add(b).multiplyScalar(0.5); rope.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); },
    ropeTop };
  g.userData.setBucket(V3(-0.55, W.h + 0.36, -0.55));
  shadowAll(g); return g;
}

// ================= CAMPFIRE =================
export function makeCampfire() {
  const g = new THREE.Group(); const r = rng(4);
  const logM = new THREE.MeshStandardMaterial({ map: woodTex(13, '#6a4426'), roughness: 0.9 });
  const charM = sm(0x2a1a12, { roughness: 1 });
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.42, 8), [logM, charM, charM]); lg.position.set(Math.cos(a) * 0.08, 0.1, Math.sin(a) * 0.08); lg.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); g.add(lg); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06 + r() * 0.03, 0), sm(0x8a8478, { flatShading: true })); st.position.set(Math.cos(a) * 0.26, 0.03, Math.sin(a) * 0.26); st.scale.y = 0.6; g.add(st); }
  const ember = new THREE.Mesh(new THREE.CircleGeometry(0.17, 16), new THREE.MeshBasicMaterial({ color: 0xff5a10, toneMapped: false })); ember.rotation.x = -Math.PI / 2; ember.position.y = 0.012; g.add(ember);
  const flames = new THREE.Group(); flames.position.y = 0.05; g.add(flames);
  const fl = []; const cols = [0xff4a08, 0xff8a10, 0xffd040];
  for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.16 - i * 0.04, 0.5 - i * 0.12, 12, 1, true), new THREE.MeshBasicMaterial({ color: cols[i], toneMapped: false, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })); f.geometry.translate(0, (0.5 - i * 0.12) / 2, 0); f.renderOrder = 3 + i; flames.add(f); fl.push(f); }
  const tongues = []; for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.25, 8), new THREE.MeshBasicMaterial({ color: 0xffb030, toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false })); f.geometry.translate(0, 0.12, 0); flames.add(f); tongues.push(f); }
  shadowAll(g); [ember, ...fl, ...tongues].forEach((m) => { m.castShadow = false; m.receiveShadow = false; });
  g.userData = { flames, ember, setFire(k, t) { flames.visible = k > 0.01; ember.material.color.setHex(k > 0.01 ? 0xff5a10 : 0x3a2a22); if (!flames.visible) return;
    fl.forEach((f, i) => { f.scale.set(k * (1 + Math.sin(t * 17 + i) * 0.08), k * (1 + Math.sin(t * 23 + i * 2) * 0.18), k * (1 + Math.cos(t * 19 + i) * 0.08)); f.rotation.y = t * (1 + i); });
    tongues.forEach((f, i) => { const u = (t * 2.3 + i / 4) % 1; f.position.set(Math.sin(i * 2.1) * 0.08, u * 0.35 * k, Math.cos(i * 2.1) * 0.08); f.scale.setScalar(k * (1 - u) * 1.2); }); } };
  return g;
}

// ================= FURNITURE =================
export function makeSofa(col = 0xc8483a) {
  const g = new THREE.Group(); const m = sm(col, { roughness: 0.75 }), d = sm(new THREE.Color(col).multiplyScalar(0.75).getHex(), { roughness: 0.8 });
  box(g, 1.7, 0.3, 0.75, d, 0, 0.25, 0, 0.06); box(g, 1.5, 0.14, 0.62, m, 0, 0.45, 0.05, 0.06);
  box(g, 1.7, 0.55, 0.2, m, 0, 0.62, -0.3, 0.08);
  for (const s of [-1, 1]) box(g, 0.18, 0.45, 0.75, m, s * 0.82, 0.5, 0, 0.08);
  for (const s of [-1, 1]) box(g, 0.55, 0.38, 0.14, sm(0xf0d070), s * 0.4, 0.68, -0.18, 0.06).rotation.x = -0.25;
  for (const [x, z] of [[-0.75, -0.3], [0.75, -0.3], [-0.75, 0.3], [0.75, 0.3]]) cyl(g, 0.04, 0.03, 0.1, sm(0x3a2a1a), x, 0.05, z, 8);
  shadowAll(g); return g;
}
export function makeRug() { const t = canvasTex(256, 160, (c, w, h) => { c.fillStyle = '#b8402a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f0d070'; c.lineWidth = 8; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = '#2a6a8a'; c.beginPath(); c.ellipse(w / 2, h / 2, 50, 30, 0, 0, 7); c.fill(); c.strokeStyle = '#f0e0c0'; c.lineWidth = 4; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(30 + i * 40, 30); c.lineTo(50 + i * 40, 50); c.stroke(); } });
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.015, 1.1), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); m.receiveShadow = true; return m; }
export function makeLamp() { // floor lamp; userData.shadeM emissive
  const g = new THREE.Group(); cyl(g, 0.14, 0.16, 0.04, metal(0x3a3a3a), 0, 0.02, 0); cyl(g, 0.018, 0.018, 1.3, metal(0x3a3a3a), 0, 0.67, 0, 8);
  const shadeM = new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffb050, emissiveIntensity: 0, roughness: 0.7, side: THREE.DoubleSide });
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.24, 0.28, 18, 1, true), shadeM); sh.position.y = 1.35; g.add(sh);
  shadowAll(g); sh.castShadow = false; g.userData.shadeM = shadeM; return g; }
export function makeBulb() { const g = new THREE.Group(); cyl(g, 0.006, 0.006, 0.35, sm(0x1a1a1a), 0, -0.17, 0, 6); const bm = new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffd080, emissiveIntensity: 0 }); const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), bm); b.position.y = -0.38; g.add(b); g.userData.m = bm; return g; }
export function makeToilet() {
  const g = new THREE.Group(); const wh = sm(0xf4f4f0, { roughness: 0.25 });
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.36, 20), wh); bowl.position.y = 0.18; bowl.scale.z = 1.25; g.add(bowl);
  const seat = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.04, 8, 20), sm(0x8a5a30)); seat.rotation.x = Math.PI / 2; seat.position.y = 0.38; seat.scale.y = 1.25; g.add(seat);
  box(g, 0.42, 0.42, 0.16, wh, 0, 0.6, -0.3, 0.04);
  const roll = new THREE.Group(); cyl(roll, 0.07, 0.07, 0.11, sm(0xffffff), 0, 0, 0, 14).rotation.z = Math.PI / 2; box(roll, 0.02, 0.02, 0.18, metal(0x9a9a9a), -0.07, 0.02, -0.06); roll.position.set(0.42, 0.55, -0.32); g.add(roll);
  shadowAll(g); return g;
}
export function makeTable() { const g = new THREE.Group(); const wm = new THREE.MeshStandardMaterial({ map: woodTex(17, '#8a5a32'), roughness: 0.7 }); box(g, 0.7, 0.05, 0.45, wm, 0, 0.42, 0, 0.02); for (const [x, z] of [[-0.3, -0.18], [0.3, -0.18], [-0.3, 0.18], [0.3, 0.18]]) box(g, 0.05, 0.4, 0.05, wm, x, 0.2, z); shadowAll(g); return g; }
export function makeTV() { const g = new THREE.Group(); box(g, 0.62, 0.42, 0.34, sm(0x6a4a2a), 0, 0.21, 0, 0.04); const scr = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x3a7ad8, emissiveIntensity: 0 }); box(g, 0.48, 0.32, 0.02, scr, -0.03, 0.22, 0.17, 0.01); for (const s of [-1, 1]) { const a = cyl(g, 0.006, 0.006, 0.35, metal(0x9a9a9a), s * 0.1, 0.55, 0, 6); a.rotation.z = s * 0.5; } shadowAll(g); g.userData.scr = scr; return g; }
export function makeShelf() { const g = new THREE.Group(); const wm = new THREE.MeshStandardMaterial({ map: woodTex(19, '#9a6a3a'), roughness: 0.7 }); box(g, 0.9, 0.04, 0.22, wm, 0, 0, 0); const cols = [0xd8402a, 0x2a7ad8, 0xf0c030, 0x3a9a4a, 0x8a4ab8]; for (let i = 0; i < 6; i++) box(g, 0.08, 0.22 + (i % 3) * 0.03, 0.16, sm(cols[i % 5]), -0.35 + i * 0.1, 0.13 + (i % 3) * 0.015, 0); const jar = cyl(g, 0.06, 0.06, 0.16, new THREE.MeshStandardMaterial({ color: 0xc8e0f0, roughness: 0.1, transparent: true, opacity: 0.6 }), 0.32, 0.1, 0, 12); shadowAll(g); return g; }
export function makePoster(text = 'ПОДПИШИСЬ') {
  const t = canvasTex(512, 384, (c, w, h) => { c.fillStyle = '#f4ecd8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a5a30'; c.lineWidth = 22; c.strokeRect(11, 11, w - 22, h - 22);
    c.fillStyle = '#e83a3a'; c.beginPath(); const hx = w / 2, hy = 150; c.moveTo(hx, hy + 70); c.bezierCurveTo(hx - 120, hy - 10, hx - 70, hy - 110, hx, hy - 40); c.bezierCurveTo(hx + 70, hy - 110, hx + 120, hy - 10, hx, hy + 70); c.fill();
    c.fillStyle = '#2a2a2a'; c.font = '800 66px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, 300); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.6), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); return m;
}
export function makeLadder(h) { const g = new THREE.Group(); const wm = new THREE.MeshStandardMaterial({ map: woodTex(23, '#9a6a3a'), roughness: 0.8 }); for (const s of [-1, 1]) box(g, 0.05, h, 0.05, wm, s * 0.2, h / 2, 0); for (let y = 0.25; y < h; y += 0.3) box(g, 0.4, 0.035, 0.04, wm, 0, y, 0); shadowAll(g); return g; }

// ================= GARDEN =================
export function makeBed(len = 1.6) { const g = new THREE.Group(); const wm = new THREE.MeshStandardMaterial({ map: woodTex(29, '#8a5a30'), roughness: 0.85 });
  box(g, len, 0.18, 0.06, wm, 0, 0.09, 0.32); box(g, len, 0.18, 0.06, wm, 0, 0.09, -0.32); box(g, 0.06, 0.18, 0.7, wm, len / 2, 0.09, 0); box(g, 0.06, 0.18, 0.7, wm, -len / 2, 0.09, 0);
  box(g, len - 0.06, 0.14, 0.6, sm(0x4a3020, { roughness: 1 }), 0, 0.07, 0); shadowAll(g); return g; }
export function makePlant(kind, seed = 1) { // returns group with userData.grow(k)
  const g = new THREE.Group(); const r = rng(seed); const leafM = sm(0x4aa83a, { roughness: 0.6 }); const parts = [];
  if (kind === 'carrot') { const c = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.22, 10), sm(0xff7a1a)); c.rotation.x = Math.PI; c.position.y = 0.02; g.add(c); for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.22, 5), leafM); l.position.set((r() - 0.5) * 0.05, 0.2, (r() - 0.5) * 0.05); l.rotation.set((r() - 0.5) * 0.6, 0, (r() - 0.5) * 0.6); g.add(l); } }
  else if (kind === 'tomato') { const st = cyl(g, 0.015, 0.02, 0.5, sm(0x3a8a2a), 0, 0.25, 0, 6); for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 1), leafM); l.position.set((r() - 0.5) * 0.2, 0.15 + r() * 0.35, (r() - 0.5) * 0.15); l.scale.y = 0.5; g.add(l); } for (let i = 0; i < 3; i++) { const tm = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), sm(0xe8302a, { roughness: 0.3 })); tm.position.set((r() - 0.5) * 0.2, 0.18 + r() * 0.25, 0.06 + r() * 0.05); g.add(tm); parts.push(tm); } }
  else { const cb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 2), sm(0x8ad85a, { roughness: 0.6 })); cb.position.y = 0.1; cb.scale.y = 0.85; g.add(cb); for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), sm(0x5ab83a, { side: THREE.DoubleSide })); const a = i / 5 * 6.28; l.position.set(Math.cos(a) * 0.08, 0.06, Math.sin(a) * 0.08); l.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2); g.add(l); } }
  shadowAll(g); g.userData.grow = (k) => { g.scale.setScalar(Math.max(0.001, k)); }; return g;
}
export function makeWateringCan() { const g = new THREE.Group(); const m = sm(0x3a9ad8, { metalness: 0.3, roughness: 0.4 }); cyl(g, 0.1, 0.1, 0.2, m, 0, 0, 0, 14); const sp = cyl(g, 0.015, 0.025, 0.25, m, 0.15, 0.06, 0, 8); sp.rotation.z = -1.0; const hd = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 12, Math.PI), m); hd.position.y = 0.1; g.add(hd); shadowAll(g); return g; }
export function makeBush(seed, s = 1) { const g = new THREE.Group(); const r = rng(seed); for (let k = 0; k < 5; k++) { const s2 = (0.3 + r() * 0.3) * s; const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(s2, 1), sm(new THREE.Color(0x4f7d32).offsetHSL(0, 0, (r() - 0.5) * 0.1), { flatShading: true })); bl.position.set((r() - 0.5) * 0.8 * s, s2 * 0.8, (r() - 0.5) * 0.5 * s); bl.castShadow = true; g.add(bl); } return g; }
