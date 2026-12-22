// Models for «Гайд на воду»: solar still in a sand pit (leaves lining, cup, bucket, plastic film, pebble), sail boat, rock, sun, crate.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
// icosahedra are non-indexed (faceted normals): weld the vertices so clay stones look smooth
const weld = (g) => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); const q = mergeVertices(g, 1e-4); q.computeVertexNormals(); return q; };
import { rng, hash, canvasTex, lerp, clamp } from '../lib.js';
import { V3, sm, metal, box, cyl, shadowAll, makePalm, makeStarfish, makeShell, makeCrab, makeFlatFrond, frondMat } from './help_models.js';
import { makeBottle, makeFin } from './raft_models.js';
export function makeStone(s = 0.12, seed = 1) { const r = rng(seed + 3); const g = weld(new THREE.IcosahedronGeometry(s, 5)); const p = g.attributes.position; const k = [0.9 + r() * 0.35, 0.6 + r() * 0.2, 0.85 + r() * 0.3]; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / s, y = p.getY(i) / s, z = p.getZ(i) / s; const n = 1 + 0.07 * Math.sin(x * 3 + seed) * Math.sin(z * 4 + seed * 2) + 0.04 * Math.sin(y * 6 + x * 5 + seed); p.setXYZ(i, x * s * k[0] * n, y * s * k[1] * n, z * s * k[2] * n); } g.computeVertexNormals();
  const m = new THREE.Mesh(g, sm([0x8a8a86, 0x9a948a, 0x7a7e80, 0xa8a298][seed % 4], { roughness: 0.85 })); m.castShadow = true; m.receiveShadow = true; return m; }
export { V3, sm, metal, box, cyl, shadowAll, makePalm, makeStarfish, makeShell, makeCrab, makeFlatFrond, frondMat, makeBottle, makeFin };

// everything that is cut by the front section plane shares this clipping plane (z <= constant is kept)
export const CLIP = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1000);
const clip = (m) => { m.clippingPlanes = [CLIP]; m.clipShadows = false; return m; };

// ---------- cup (enamel mug): origin = bottom centre, axis +y ----------
export const CUP = { h: 0.40, r0: 0.125, r1: 0.16, th: 0.018 };
export const cupR = (y) => lerp(CUP.r0, CUP.r1, clamp(y / CUP.h)); // outer radius at height y above the bottom
export function makeCup(clipped = false) {
  const g = new THREE.Group(); const { h, r0, r1, th } = CUP; const c = (m) => (clipped ? clip(m) : m);
  const red = c(sm(0xe8402a, { roughness: 0.35, side: THREE.DoubleSide })), white = c(sm(0xf4f1ea, { roughness: 0.4, side: THREE.DoubleSide }));
  const v = (a) => a.map(([x, y]) => new THREE.Vector2(x, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(v([[0, 0], [r0, 0], [r1, h]]), 40), red));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(v([[0, th], [r0 - th, th], [r1 - th, h], [r1, h]]), 40), white));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r1 - th / 2, th * 0.62, 8, 40), white); rim.rotation.x = Math.PI / 2; rim.position.y = h; g.add(rim);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.017, 10, 24, Math.PI), red); hd.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0, 1, 0), V3(0, 0, -1), V3(-1, 0, 0))); hd.position.set(0, h * 0.52, -(r0 + r1) / 2 + 0.004); if (!clipped) g.add(hd); // handle to the back (-z)
  if (clipped) { // cut face of the walls: U-shape in the section plane
    const e = 0.0025, ri = th + e, s = new THREE.Shape(); s.moveTo(-r1 - e, h); s.lineTo(-r0 - e, -e); s.lineTo(r0 + e, -e); s.lineTo(r1 + e, h); s.lineTo(r1 - ri, h); s.lineTo(r0 - ri, ri); s.lineTo(-r0 + ri, ri); s.lineTo(-r1 + ri, h); /* e: overlaps the shell edges, no red specks */ s.closePath();
    const cap = new THREE.Mesh(new THREE.ShapeGeometry(s), sm(0xffe9dc, { roughness: 0.6 })); cap.position.z = 0.002; g.add(cap); g.userData.cap = cap;
    for (const sx of [-1, 1]) { const d = new THREE.Mesh(new THREE.CircleGeometry(th * 0.66, 20), cap.material); d.position.set(sx * (r1 - th / 2), h, 0.0005); cap.add(d); } } // rim cut faces
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g;
}
// ---------- bucket: origin = bottom centre ----------
export const BUCKET = { h: 0.30, r0: 0.13, r1: 0.18 };
export function makeBucket() {
  const g = new THREE.Group(); const { h, r0, r1 } = BUCKET; const m = sm(0xff8a1f, { roughness: 0.4, side: THREE.DoubleSide }), d = sm(0xd8660a, { roughness: 0.5 });
  g.add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [r0, 0], [r1, h], [r1 - 0.012, h], [r0 - 0.012, 0.012], [0, 0.012]].map(([x, y]) => new THREE.Vector2(x, y)), 36), m));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r1, 0.013, 8, 36), d); rim.rotation.x = Math.PI / 2; rim.position.y = h; g.add(rim);
  const water = new THREE.Mesh(new THREE.CircleGeometry(r1 - 0.025, 32), sm(0x35c4d8, { roughness: 0.15 })); water.rotation.x = -Math.PI / 2; water.position.y = h * 0.84; g.add(water);
  shadowAll(g); g.userData = { water }; return g;
}
// folded plastic bag
export function makeBag() {
  const g = weld(new THREE.IcosahedronGeometry(0.17, 10)); const p = g.attributes.position; const v = V3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x); const n = 1 + 0.10 * Math.sin(a * 5 + v.y * 20) + 0.07 * Math.sin(v.x * 45 + v.z * 31); p.setXYZ(i, v.x * n * 1.15, v.y * n * 0.6, v.z * n * 0.9); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xdff2ff, roughness: 0.18, metalness: 0.05 })); m.castShadow = true; return m;
}
// driftwood shovel along +y (blade at the origin, handle up), length 1.0
export function makeShovel() {
  const g = new THREE.Group(); const m = sm(0x9a6c40, { roughness: 0.9 }), m2 = sm(0x7a5230, { roughness: 0.9 });
  const h = cyl(g, 0.022, 0.026, 0.86, m, 0, 0.57, 0, 10); h.castShadow = true; const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), m2); b.scale.set(1.0, 1.35, 0.22); b.position.y = 0.1; g.add(b);
  for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.008, 6, 14), sm(0xd8c08a)); r.rotation.x = Math.PI / 2; r.position.y = 0.24 + k * 0.022; g.add(r); }
  shadowAll(g); return g;
}
const woodT = (seed, c1, c2) => canvasTex(512, 256, (g, w, h) => { const r = rng(seed); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? c1 : c2; g.fillRect(0, i * h / 6, w, h / 6); g.fillStyle = 'rgba(40,20,5,0.55)'; g.fillRect(0, i * h / 6, w, 4); }
  for (let i = 0; i < 160; i++) { g.strokeStyle = `rgba(60,30,10,${0.08 + r() * 0.15})`; g.lineWidth = 1 + r() * 2; const y = r() * h, x = r() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40 + r() * 120, y + (r() - 0.5) * 4); g.stroke(); } });
// crate with the stencil «ПОДПИШИСЬ» on the front (+z)
export function makeCrate2(s = 0.62) {
  const g = new THREE.Group(); const wt = woodT(3, '#b88848', '#c89858'); const m = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.85 });
  const front = canvasTex(512, 512, (c, w, h) => { const im = wt.image; c.drawImage(im, 0, 0, w, h / 2); c.drawImage(im, 0, h / 2, w, h / 2); c.save(); c.translate(w / 2, h / 2); c.rotate(-0.12); c.fillStyle = '#a81812'; c.font = '900 76px Mont, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', 0, 0, 440); c.lineWidth = 9; c.strokeStyle = '#a81812'; c.strokeRect(-228, -58, 456, 116); c.restore(); });
  const fm = new THREE.MeshStandardMaterial({ map: front, roughness: 0.85 }); const b = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), [m, m, m, m, fm, m]); b.position.y = s / 2; g.add(b);
  const e = sm(0x8a5c2c, { roughness: 0.9 }); const w = 0.055; for (const x of [-1, 1]) for (const z of [-1, 1]) box(g, w, s + 0.02, w, e, x * s / 2, s / 2, z * s / 2);
  for (const y of [0, s]) for (const k of [-1, 1]) { box(g, s, w, w, e, 0, y, k * s / 2); box(g, w, w, s, e, k * s / 2, y, 0); }
  shadowAll(g); return g;
}
// small sail boat, bow = +x, origin at the water line; userData.sail/mast; broken = wreck version
export function makeBoat(broken = false) {
  const g = new THREE.Group(); const wt = woodT(9, '#a8642e', '#b87438'); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(2, 1);
  const hg = new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); const p = hg.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * 1.55 + (x > 0 ? x * x * 0.3 : 0), 0.42 + y * 0.72 + Math.max(0, x) ** 2 * 0.22 * (1 + y), z * 0.62 * (1 - Math.max(0, x) ** 3 * 0.55)); }
  hg.computeVertexNormals(); g.add(new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ map: wt, roughness: 0.75, side: THREE.DoubleSide })));
  const rail = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); rail.push(V3(x * 1.55 + (x > 0 ? x * x * 0.3 : 0), 0.43 + Math.max(0, x) ** 2 * 0.22, z * 0.62 * (1 - Math.max(0, x) ** 3 * 0.55))); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail, true), 96, 0.045, 8, true), sm(0xf2ead8, { roughness: 0.6 })));
  const deck = new THREE.Mesh(new THREE.CircleGeometry(1, 40), sm(0x8a5428, { roughness: 0.9 })); deck.rotation.x = -Math.PI / 2; deck.scale.set(1.3, 0.5, 1); deck.position.y = 0.12; g.add(deck);
  const wd = sm(0x7a4a22, { roughness: 0.8 }); const mh = broken ? 0.9 : 2.5; const mast = cyl(g, 0.045, 0.055, mh, wd, 0.35, 0.12 + mh / 2, 0, 10);
  const mk = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); const sg = new THREE.ShapeGeometry(s, 1); return sg; };
  if (!broken) { const sail = new THREE.Mesh(mk([[0.28, 0.75], [0.28, 2.5], [-1.25, 0.75]]), sm(0xfbf3e0, { side: THREE.DoubleSide, roughness: 0.8 })); g.add(sail); const st = new THREE.Mesh(mk([[0.28, 1.2], [0.28, 1.5], [-0.38, 1.5 - 0.0], [-0.64, 1.2]].map(([x, y]) => [Math.max(x, 0.28 - (2.5 - y) / 1.75 * 1.53 + 0.02), y])), sm(0xe8302a, { side: THREE.DoubleSide })); st.position.z = 0.012; g.add(st); const boom = cyl(g, 0.03, 0.03, 1.6, wd, -0.45, 0.72, 0, 8); boom.rotation.z = Math.PI / 2; }
  else { const top = cyl(g, 0.045, 0.05, 1.5, wd, -0.25, 0.95, 0.18, 10); top.rotation.set(0.25, 0, 1.15); const hole = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 1), sm(0x2a1608)); hole.scale.set(1.2, 0.9, 0.25); hole.position.set(0.35, 0.12, 0.55); g.add(hole);
    const rag = new THREE.Mesh(mk([[0, 0], [0.9, 0.15], [0.7, -0.5], [0.45, -0.3], [0.2, -0.62]]), sm(0xfbf3e0, { side: THREE.DoubleSide })); rag.position.set(-0.75, 1.1, 0.25); rag.rotation.z = -0.3; g.add(rag); }
  shadowAll(g); g.userData = { mast }; return g;
}
export function makeRock(s = 1, seed = 1) {
  const g = weld(new THREE.IcosahedronGeometry(1, 16)); const p = g.attributes.position; const v = V3(); const n = (q) => Math.sin(q.x * 3.1 + seed) * Math.sin(q.y * 2.7 + seed * 2) * Math.sin(q.z * 3.3 + seed * 3) * 0.28 + Math.sin(q.x * 7 + q.y * 6 + seed) * 0.05;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + n(v)); p.setXYZ(i, v.x * s, v.y * s * 1.15, v.z * s * 0.85); } g.computeVertexNormals();
  const m = new THREE.Mesh(g, sm(0x7a7672, { roughness: 0.95 })); m.castShadow = true; m.receiveShadow = true; return m;
}
// clay sun with rays, faces +z
export function makeSun() {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0xffc21a, emissive: 0xffa800, emissiveIntensity: 0.55, roughness: 0.6, fog: false }), m2 = new THREE.MeshStandardMaterial({ color: 0xff9a1a, emissive: 0xff7a00, emissiveIntensity: 0.5, roughness: 0.6, fog: false }), k = new THREE.MeshBasicMaterial({ color: 0x3a1a08, fog: false });
  const b = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), m); b.scale.z = 0.45; g.add(b); const rays = new THREE.Group(); g.add(rays);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const c = new THREE.Mesh(new THREE.ConeGeometry(0.17, i % 2 ? 0.4 : 0.58, 16), m2); c.position.set(Math.cos(a) * 1.4, Math.sin(a) * 1.4, 0); c.rotation.z = a - Math.PI / 2; c.scale.z = 0.5; rays.add(c); }
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), k); e.scale.set(0.8, 1.25, 0.35); e.position.set(s * 0.32, 0.15, 0.43); g.add(e); const ch = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), new THREE.MeshBasicMaterial({ color: 0xff7a3a, fog: false })); ch.scale.set(1, 0.7, 0.2); ch.position.set(s * 0.55, -0.12, 0.365); g.add(ch); }
  const mo = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.04, 8, 24, Math.PI), k); mo.rotation.z = Math.PI; mo.position.set(0, -0.1, 0.45); g.add(mo);
  g.userData = { rays }; return g;
}

// ---------- pit linings: meshes that follow a height function ----------
// palm frond pressed to the pit surface: from the centre outwards along angle a; surf(x,z) = pit surface when fully dug
export function makePitFrond(a, L, W, lift, surf, cx, cy, cz) {
  const NU = 16, NV = 6; const pos = [], uv = [], idx = []; const c = Math.cos(a), s = Math.sin(a);
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const u = -0.12 + (L + 0.12) * i / NU, v = (j / NV - 0.5) * W; const x = c * u - s * v, z = s * u + c * v; pos.push(x, surf(cx + x, cz + z) - cy + lift, z); uv.push(1 - i / NU, j / NV);
    if (i < NU && j < NV) { const q = i * (NV + 1) + j; idx.push(q, q + 1, q + NV + 1, q + 1, q + NV + 2, q + NV + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, clip(frondMat())); m.castShadow = true; m.receiveShadow = true; m.position.set(cx, cy, cz); return m;
}
// solid leafy underlay disc (so no sand shows between the fronds)
export function makeUnderlay(R, lift, surf, cx, cy, cz) {
  const NR = 14, NA = 48; const pos = [], uv = [], idx = [];
  for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) { const a = j / NA * Math.PI * 2, r = R * i / NR * (i === NR ? 1 + 0.05 * Math.sin(a * 9) : 1); const x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, surf(cx + x, cz + z) - cy + lift, z); uv.push(x * 1.2, z * 1.2); if (i < NR && j < NA) { const q = i * (NA + 1) + j; idx.push(q, q + 1, q + NA + 1, q + 1, q + NA + 2, q + NA + 1); } }
  const t = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#2f7a2a'; g.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 240; i++) { g.strokeStyle = ['#3c9436', '#286a24', '#54a844'][i % 3]; g.lineWidth = 4 + r() * 5; const x = r() * w, y = r() * h, a = r() * 6.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 50, y + Math.sin(a) * 50); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, clip(new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, side: THREE.DoubleSide }))); m.receiveShadow = true; m.position.set(cx, cy, cz); return m;
}
// film: polar grid whose vertices are rewritten every frame by set(fn) with fn(r, a) -> [x, y, z]
export function makeFilm(R) {
  const NR = 30, NA = 72; const pos = new Float32Array((NR + 1) * (NA + 1) * 3), uv = [], idx = [];
  for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) { const a = j / NA * Math.PI * 2; uv.push(0.5 + Math.cos(a) * i / NR / 2, 0.5 + Math.sin(a) * i / NR / 2); if (i < NR && j < NA) { const q = i * (NA + 1) + j; idx.push(q, q + 1, q + NA + 1, q + 1, q + NA + 2, q + NA + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const t = canvasTex(1024, 1024, (c, w, h) => { c.fillStyle = 'rgba(222,243,255,0.36)'; c.fillRect(0, 0, w, h); const r = rng(12); c.lineCap = 'round';
    for (let i = 0; i < 46; i++) { const a = r() * 6.283, r0 = 90 + r() * 120, r1 = r0 + 90 + r() * 260; c.strokeStyle = `rgba(255,255,255,${0.2 + r() * 0.4})`; c.lineWidth = 2 + r() * 7; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * r0, h / 2 + Math.sin(a) * r0); c.quadraticCurveTo(w / 2 + Math.cos(a + 0.05) * (r0 + r1) / 2, h / 2 + Math.sin(a + 0.05) * (r0 + r1) / 2, w / 2 + Math.cos(a + 0.03) * r1, h / 2 + Math.sin(a + 0.03) * r1); c.stroke(); } });
  const m = new THREE.Mesh(g, clip(new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.12, metalness: 0, side: THREE.DoubleSide, depthWrite: false }))); m.renderOrder = 14; m.frustumCulled = false;
  m.userData.set = (fn) => { let k = 0; for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) { const p = fn(R * i / NR, j / NA * Math.PI * 2); pos[k++] = p[0]; pos[k++] = p[1]; pos[k++] = p[2]; } g.attributes.position.needsUpdate = true; g.computeVertexNormals(); };
  return m;
}
// ribbon in the section plane (n columns): set(fn) with fn(u) -> [x, yBottom, yTop]
export function makeRibbon(n, z, mat) {
  const pos = new Float32Array((n + 1) * 6), uv = new Float32Array((n + 1) * 4), idx = []; for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); const nr = new Float32Array((n + 1) * 6); for (let i = 2; i < nr.length; i += 3) nr[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false;
  m.userData.set = (fn) => { for (let i = 0; i <= n; i++) { const [x, a, b] = fn(i / n); pos.set([x, a, z, x, b, z], i * 6); uv.set([x * 3, 0, x * 3, 1], i * 4); } g.attributes.position.needsUpdate = true; g.attributes.uv.needsUpdate = true; };
  return m;
}
