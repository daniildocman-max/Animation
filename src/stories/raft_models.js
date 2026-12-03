// Models for «Гайд на плот»: logs, ropes, cross beams, bottles, rudder, mast + sail, leaf canopy, palm trees, shark fin, fish, seaweed, sun.
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ---------- raft geometry (local frame: x along the raft, +x = bow; logs lie along z) ----------
export const RAFT = { n: 7, r: 0.19, gap: 0.385, len: 2.3, beamR: 0.13, beamZ: [-0.72, 0.72], beamY: 0.3 };
export const logX = (i) => (i - (RAFT.n - 1) / 2) * RAFT.gap;

// ---------- textures ----------
let _bark, _end, _rope;
export function barkTex() {
  return _bark || (_bark = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#8a5a30'; g.fillRect(0, 0, w, h); const r = rng(12);
    for (let i = 0; i < 260; i++) { const x = r() * w; g.strokeStyle = ['rgba(60,35,15,0.55)', 'rgba(150,100,55,0.45)', 'rgba(90,55,25,0.6)'][i % 3]; g.lineWidth = 2 + r() * 5; g.beginPath(); g.moveTo(x, -10); let xx = x; for (let y = 0; y <= h + 20; y += 30) { xx += (r() - 0.5) * 8; g.lineTo(xx, y); } g.stroke(); }
    for (let i = 0; i < 14; i++) { const x = r() * w, y = r() * h; g.fillStyle = 'rgba(50,28,12,0.75)'; g.beginPath(); g.ellipse(x, y, 7 + r() * 6, 12 + r() * 8, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(160,110,60,0.5)'; g.lineWidth = 3; g.stroke(); }
  }, [1, 1]));
}
export function endTex() {
  return _end || (_end = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e8c890'; g.fillRect(0, 0, w, h); for (let k = 14; k > 0; k--) { g.strokeStyle = k % 2 ? 'rgba(170,120,60,0.55)' : 'rgba(200,150,90,0.35)'; g.lineWidth = 4; g.beginPath(); g.arc(w / 2 + Math.sin(k) * 3, h / 2, k * 8.5, 0, 7); g.stroke(); }
    g.strokeStyle = '#6a4220'; g.lineWidth = 16; g.beginPath(); g.arc(w / 2, h / 2, 122, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(120,70,30,0.5)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { const a = i * 1.7; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.cos(a) * 100, h / 2 + Math.sin(a) * 100); g.stroke(); }
  }));
}
export function ropeTex() {
  return _rope || (_rope = canvasTex(128, 32, (g, w, h) => { g.fillStyle = '#d8b878'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a07a40'; g.lineWidth = 5; for (let x = -40; x < w + 40; x += 14) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 18, h); g.stroke(); } }, [8, 1]));
}
export const ropeMat = () => new THREE.MeshStandardMaterial({ map: ropeTex(), roughness: 0.9 });

// a log along local z (length L, radius r) with bark sides and end-grain caps
export function makeLog(L = RAFT.len, r = RAFT.r, seed = 1) {
  const g = new THREE.CylinderGeometry(r * (0.96 + hash(seed) * 0.06), r, L, 20, 6);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const x = p.getX(i), z = p.getZ(i); const k = 1 + 0.035 * Math.sin(y * 3.1 + seed) + 0.02 * Math.sin(Math.atan2(z, x) * 5 + seed); if (Math.abs(y) < L / 2 - 0.001) { p.setX(i, x * k); p.setZ(i, z * k); } }
  g.computeVertexNormals();
  const bark = barkTex().clone(); bark.needsUpdate = true; bark.repeat.set(1, L / 1.2); bark.offset.set(hash(seed * 3), 0);
  const m = new THREE.Mesh(g, [new THREE.MeshStandardMaterial({ map: bark, roughness: 0.85, color: new THREE.Color().setHSL(0.08, 0.35, 0.72 + hash(seed * 7) * 0.12) }), new THREE.MeshStandardMaterial({ map: endTex(), roughness: 0.8 }), new THREE.MeshStandardMaterial({ map: endTex(), roughness: 0.8 })]);
  m.rotation.x = Math.PI / 2; m.castShadow = true; m.receiveShadow = true;
  const o = new THREE.Group(); o.add(m);
  // a stub of a cut branch
  if (hash(seed * 11) > 0.4) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.1, 8), m.material[0]); b.position.set(0, r * 0.95, (hash(seed * 5) - 0.5) * L * 0.6); b.castShadow = true; o.add(b); const c = new THREE.Mesh(new THREE.CircleGeometry(0.035, 10), m.material[1]); c.rotation.x = -Math.PI / 2; c.position.set(0, r * 0.95 + 0.051, b.position.z); o.add(c); }
  return o;
}

// rope band wrapped around the bundle of logs at local z (rounded rectangle in the xy-plane)
export function makeBand(w, h, rr = 0.045) {
  const s = new THREE.Shape(); const x0 = -w / 2, y0 = -h / 2, R = Math.min(h / 2, 0.2);
  s.moveTo(x0 + R, y0); s.lineTo(-x0 - R, y0); s.quadraticCurveTo(-x0, y0, -x0, y0 + R); s.lineTo(-x0, -y0 - R); s.quadraticCurveTo(-x0, -y0, -x0 - R, -y0); s.lineTo(x0 + R, -y0); s.quadraticCurveTo(x0, -y0, x0, -y0 - R); s.lineTo(x0, y0 + R); s.quadraticCurveTo(x0, y0, x0 + R, y0);
  const pts = s.getSpacedPoints(120).map((p) => V3(p.x, p.y, 0));
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, rr, 8, true), ropeMat()); m.castShadow = true; return m;
}
// a short lashing (cross of rope) at an intersection
export function makeLashing(r = 0.24) {
  const g = new THREE.Group(); const m = ropeMat();
  for (let k = 0; k < 3; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.028, 8, 24), m); t.rotation.y = Math.PI / 2 + (k - 1) * 0.18; t.position.x = (k - 1) * 0.055; t.scale.set(1, 1.0, 0.75); g.add(t); }
  for (let k = 0; k < 2; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(r * 0.95, 0.026, 8, 24), m); t.rotation.y = (k - 0.5) * 0.3; t.scale.set(0.75, 1, 1); g.add(t); }
  shadowAll(g); return g;
}
// knot with two dangling ends
export function makeKnot() { const g = new THREE.Group(); const m = ropeMat(); const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), m); g.add(b); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.22, 6), m); e.geometry.translate(0, -0.11, 0); e.rotation.z = s * 0.4; g.add(e); g.userData[s < 0 ? 'e0' : 'e1'] = e; } shadowAll(g); return g; }

// plastic bottle lying along local z (cap at +z); label optional
export function makeBottle(col = 0x9ad8f0, label = null, seed = 1) {
  const g = new THREE.Group();
  const pts = [[0, -0.2], [0.075, -0.2], [0.085, -0.185], [0.085, 0.07], [0.06, 0.13], [0.026, 0.16], [0.026, 0.2], [0, 0.2]].map(([x, y]) => new THREE.Vector2(x, y));
  const mat = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.08, metalness: 0, transmission: 0, transparent: true, opacity: 0.85, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const b = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), mat); b.rotation.x = Math.PI / 2; b.renderOrder = 3; g.add(b);
  for (let k = 0; k < 3; k++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.006, 6, 20), mat); ring.position.z = -0.12 + k * 0.035; g.add(ring); }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.035, 14), sm([0xe8302a, 0x2a7ae8, 0xf2f2f2, 0x3ab85a][seed % 4])); cap.rotation.x = Math.PI / 2; cap.position.z = 0.215; g.add(cap);
  // label
  const lt = canvasTex(512, 128, (c, w, h) => { c.fillStyle = label ? '#ffd21f' : ['#e8302a', '#3a8ae8', '#7ed957', '#ff9a1f'][seed % 4]; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.fillRect(0, 10, w, 8); c.fillRect(0, h - 18, w, 8);
    c.fillStyle = label ? '#111' : '#ffffff'; c.font = `900 ${label ? 58 : 64}px Mont, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label || ['AQUA', 'COLA', 'H2O', 'SODA'][seed % 4], w / 2, h / 2 + 4); });
  const lab = new THREE.Mesh(new THREE.CylinderGeometry(0.0875, 0.0875, 0.13, 24, 1, true), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.5 })); lab.rotation.x = Math.PI / 2; lab.rotation.y = 0; lab.position.z = -0.03; g.add(lab);
  lab.rotation.set(Math.PI / 2, 0, 0); lab.rotateY(-Math.PI / 2);
  g.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });
  return g;
}

// rudder: vertical board + tiller; pivot at the origin (top of the post), board hangs into the water toward -x
export function makeRudder() {
  const g = new THREE.Group(); const wood = sm(0x9a6a3a, { roughness: 0.8 }), dark = sm(0x6a4422);
  const post = cyl(g, 0.045, 0.045, 1.25, dark, 0, -0.35, 0, 10);
  const board = box(g, 0.5, 0.75, 0.06, wood, -0.28, -0.72, 0, 0.02); board.castShadow = true;
  for (const y of [-0.5, -0.92]) box(g, 0.52, 0.05, 0.075, dark, -0.28, y, 0);
  const tiller = cyl(g, 0.03, 0.035, 0.85, wood, 0.42, 0.22, 0, 8); tiller.rotation.z = Math.PI / 2 + 0.25;
  const grip = cyl(g, 0.04, 0.04, 0.14, dark, 0.82, 0.32, 0, 8); grip.rotation.z = Math.PI / 2 + 0.25;
  shadowAll(g); g.userData = { board, tiller }; return g;
}

// mast with a sail; sail cloth is a deformable plane (call userData.billow(k, t))
export function makeMast(h = 3.0, sw = 1.7, shh = 2.1) {
  const g = new THREE.Group(); const wood = sm(0x8a5a30, { roughness: 0.8 });
  const mast = cyl(g, 0.06, 0.075, h, wood, 0, h / 2, 0, 12);
  const yard = cyl(g, 0.04, 0.04, sw + 0.3, wood, 0, h - 0.12, 0, 8); yard.rotation.z = Math.PI / 2;
  const boom = cyl(g, 0.04, 0.04, sw + 0.2, wood, 0, h - 0.18 - shh, 0, 8); boom.rotation.z = Math.PI / 2;
  // cloth texture: patched canvas with painted text
  const ct = canvasTex(512, 640, (c, w, hh) => { c.fillStyle = '#f4ead2'; c.fillRect(0, 0, w, hh); const r = rng(4);
    for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(${150 + r() * 60},${120 + r() * 50},${80 + r() * 40},0.12)`; c.beginPath(); c.arc(r() * w, r() * hh, 20 + r() * 60, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(120,90,50,0.35)'; c.lineWidth = 3; for (let y = 64; y < hh; y += 128) { c.setLineDash([10, 8]); c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.setLineDash([]);
    // patches
    for (const [x, y, pw, ph, col] of [[60, 70, 120, 100, '#e86a4a'], [330, 420, 130, 110, '#4aa8e8']]) { c.fillStyle = col; c.fillRect(x, y, pw, ph); c.strokeStyle = '#ffffff'; c.setLineDash([8, 6]); c.lineWidth = 4; c.strokeRect(x + 6, y + 6, pw - 12, ph - 12); c.setLineDash([]); }
    // hand-painted text (easter egg)
    c.save(); c.translate(w / 2, hh * 0.5); c.rotate(-0.08); c.fillStyle = 'rgba(200,40,30,0.92)'; c.font = '900 64px Mont, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', 0, 0, w * 0.86); c.fillRect(-170, 40, 340, 8); c.restore();
    c.strokeStyle = '#c8b890'; c.lineWidth = 14; c.strokeRect(0, 0, w, hh);
  });
  const NX = 16, NY = 18; const geo = new THREE.PlaneGeometry(sw, shh, NX, NY); geo.translate(0, h - 0.15 - shh / 2, 0.08);
  const base = geo.attributes.position.array.slice();
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: ct, roughness: 0.85, side: THREE.DoubleSide })); cloth.castShadow = true; g.add(cloth);
  const billow = (k, t) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = base[i * 3], y = base[i * 3 + 1]; const u = x / sw + 0.5, v = (y - (h - 0.15 - shh / 2)) / shh + 0.5; const bulge = Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 0.95 + 0.1) * 0.55 * k; const flap = Math.sin(t * 9 + u * 6 + v * 3) * 0.03 * (0.4 + k) * Math.sin(u * Math.PI); p.setZ(i, base[i * 3 + 2] + bulge + flap); } p.needsUpdate = true; geo.computeVertexNormals(); };
  billow(0, 0);
  // furl: scale the cloth vertically from the yard
  shadowAll(g); g.userData = { cloth, billow, yard, boom, h, shh }; return g;
}

// palm leaf (frond): curved strip with notches; length L
export function makeFrond(L = 1.6, col = 0x3f9a3a, seed = 1) {
  const N = 14; const pos = [], idx = [], uv = []; const r = rng(seed);
  for (let i = 0; i <= N; i++) { const u = i / N; const w = Math.sin(Math.min(1, u * 1.15) * Math.PI) * 0.26 * L / 1.6 + 0.01; const y = -u * u * 0.55 * L; const x = u * L; const z = 0;
    pos.push(x, y + 0.04, -w * 0.15, x, y, -w, x, y, w); uv.push(u, 0.5, u, 0, u, 1); if (i < N) { const a = i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a, a + 2, a + 3, a + 2, a + 5, a + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const t = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#' + new THREE.Color(col).getHexString(); c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(20,60,15,0.6)'; c.lineWidth = 3; for (let x = 6; x < w; x += 9) { c.beginPath(); c.moveTo(x, h / 2); c.lineTo(x + 12, 0); c.moveTo(x, h / 2); c.lineTo(x + 12, h); c.stroke(); } c.strokeStyle = '#c8d86a'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
    c.globalCompositeOperation = 'destination-out'; for (let x = 20; x < w; x += 11) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 5, 0); c.lineTo(x + 2, h * 0.3); c.fill(); c.beginPath(); c.moveTo(x, h); c.lineTo(x + 5, h); c.lineTo(x + 2, h * 0.7); c.fill(); } });
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.7, alphaTest: 0.5 })); m.castShadow = true; m.receiveShadow = true; return m;
}
export function makePalm(h = 4.2, seed = 1, lean = 0.35) {
  const g = new THREE.Group(); const r = rng(seed); const tm = sm(0x9a7048, { roughness: 0.9 }), tm2 = sm(0x7a5434, { roughness: 0.9 });
  const n = 9; let p = V3(0, 0, 0); const pts = [];
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push(V3(Math.sin(u * 1.4) * lean * h * 0.5, u * h, 0)); }
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[i + 1]; const s = new THREE.Mesh(new THREE.CylinderGeometry(0.11 - i * 0.004, 0.14 - i * 0.004, a.distanceTo(b) * 1.02, 12), i % 2 ? tm : tm2); s.position.copy(a).lerp(b, 0.5); s.quaternion.setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize()); g.add(s); }
  const top = pts[n]; const crown = new THREE.Group(); crown.position.copy(top); g.add(crown);
  for (let k = 0; k < 9; k++) { const f = makeFrond(1.5 + r() * 0.5, [0x3f9a3a, 0x4aa844, 0x358a32][k % 3], seed * 10 + k); f.rotation.set((r() - 0.5) * 0.3, k / 9 * Math.PI * 2 + r() * 0.3, 0.25 + r() * 0.35); crown.add(f); }
  for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), sm(0x6a4a22)); c.position.set(Math.cos(k * 2.1) * 0.1, -0.1, Math.sin(k * 2.1) * 0.1); crown.add(c); }
  shadowAll(g); g.userData = { crown }; return g;
}
// leaf canopy: 4 posts + a roof of fronds, local origin at the raft deck, spans x∈[-w/2,w/2], z∈[-d/2,d/2]
export function makeCanopy(w = 1.3, d = 1.9, hh = 1.75) {
  const g = new THREE.Group(); const wood = sm(0x8a5a30, { roughness: 0.85 }); const posts = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const p = cyl(g, 0.04, 0.045, hh, wood, sx * w / 2, hh / 2, sz * d / 2, 8); posts.push(p); }
  for (const sz of [-1, 1]) { const b = cyl(g, 0.035, 0.035, w + 0.2, wood, 0, hh, sz * d / 2, 8); b.rotation.z = Math.PI / 2; }
  const roof = new THREE.Group(); roof.position.y = hh + 0.02; g.add(roof); const r = rng(8);
  for (let k = 0; k < 11; k++) { const f = makeFrond(1.1 + r() * 0.3, [0x4aa844, 0x3f9a3a, 0x5ab84a][k % 3], 50 + k); const zz = -d / 2 - 0.15 + k * (d + 0.3) / 10; f.position.set(-w / 2 - 0.25, 0.08 + (k % 2) * 0.03, zz); f.rotation.set(0, (r() - 0.5) * 0.2, -0.05); f.scale.set(1.15, 0.25, 1.3); roof.add(f); }
  for (let k = 0; k < 8; k++) { const f = makeFrond(1.0 + r() * 0.3, [0x358a32, 0x4aa844][k % 2], 80 + k); const zz = -d / 2 + k * d / 7; f.position.set(w / 2 + 0.2, 0.12, zz); f.rotation.set(0, Math.PI + (r() - 0.5) * 0.2, -0.05); f.scale.set(1.15, 0.25, 1.3); roof.add(f); }
  shadowAll(g); g.userData = { roof, posts }; return g;
}

export function makeFin() {
  const s = new THREE.Shape(); s.moveTo(-0.35, 0); s.quadraticCurveTo(-0.1, 0.3, 0.15, 0.75); s.quadraticCurveTo(0.12, 0.35, 0.35, 0); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 16 }); g.translate(0, 0, -0.03);
  const m = new THREE.Mesh(g, sm(0x6a7a88, { roughness: 0.4 })); m.castShadow = true; const o = new THREE.Group(); o.add(m); return o;
}
export function makeFish(col = 0xff9a1f, s = 1) {
  const g = new THREE.Group(); const m = sm(col, { roughness: 0.4 });
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), m); b.scale.set(1.4, 0.9, 0.5); g.add(b);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.14, 4), m); tail.rotation.z = Math.PI / 2; tail.position.x = -0.2; tail.scale.z = 0.3; g.add(tail);
  for (const sz of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), sm(0xffffff)); e.position.set(0.1, 0.03, sz * 0.05); g.add(e); const pp = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 4), sm(0x111111)); pp.position.set(0.115, 0.03, sz * 0.065); g.add(pp); }
  const st = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.062), sm(0xffffff)); st.position.x = 0.0; g.add(st);
  g.scale.setScalar(s); g.userData.tail = tail; return g;
}
export function makeSeaweed(h = 1.0, seed = 1) {
  const g = new THREE.Group(); const r = rng(seed); const m = sm([0x3a9a4a, 0x5ab85a, 0x2a8a5a][seed % 3], { side: THREE.DoubleSide, roughness: 0.7 });
  const blades = []; for (let k = 0; k < 3; k++) { const geo = new THREE.PlaneGeometry(0.09, h * (0.7 + r() * 0.5), 1, 8); geo.translate(0, h * 0.45, 0); const b = new THREE.Mesh(geo, m); b.position.x = (k - 1) * 0.06; b.rotation.y = r() * 3; b.userData.base = geo.attributes.position.array.slice(); b.userData.ph = r() * 6; g.add(b); blades.push(b); }
  g.userData.sway = (t) => blades.forEach((b) => { const p = b.geometry.attributes.position, B = b.userData.base; for (let i = 0; i < p.count; i++) { const y = B[i * 3 + 1]; p.setX(i, B[i * 3] + Math.sin(t * 1.6 + y * 2.5 + b.userData.ph) * 0.12 * y); } p.needsUpdate = true; });
  return g;
}
export function makeStarfish(col = 0xff6a4a) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2; const q = i % 2 ? 0.05 : 0.14; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }); g.rotateX(-Math.PI / 2); return new THREE.Mesh(g, sm(col)); }
export function makeShell() { const g = new THREE.SphereGeometry(0.09, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.5, 1.1); const m = new THREE.Mesh(g, sm(0xf8d8c8)); return m; }
export function makeCrab() {
  const g = new THREE.Group(); const m = sm(0xe8402a); const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), m); b.scale.set(1.3, 0.55, 1); g.add(b);
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), m); c.position.set(s * 0.17, 0.02, 0.1); c.scale.set(1, 0.7, 1.3); g.add(c); for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.12, 5), m); l.position.set(s * 0.14, -0.03, -0.06 + k * 0.05); l.rotation.z = s * 1.1; g.add(l); }
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), sm(0xffffff)); e.position.set(s * 0.04, 0.09, 0.06); g.add(e); const pp = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), sm(0x111111)); pp.position.set(s * 0.04, 0.095, 0.083); g.add(pp); }
  shadowAll(g); return g;
}
