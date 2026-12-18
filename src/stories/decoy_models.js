// Models for «Обманка солдата»: TT-style pistol, ruined brick wall, loose bricks, shell crater, barbed-wire posts,
// birch trees, ammo crate «ПОДПИШИСЬ», the fake raised arm (clone of a Char3D arm + harness).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, rng, canvasTex } from '../lib.js';
import * as TX from '../tex.js';
import { V3, sm, metal, box, cyl, sph, shadowAll, woodM } from './spy_models.js';
export { V3, sm, metal, box, cyl, sph, shadowAll, woodM };

// ---------- pistol (TT-style): barrel along +z, grip down (-y), origin at the grip centre ----------
export function makePistol() {
  const g = new THREE.Group(); const S = metal(0x3a3e46, 0.32), D = metal(0x24262c, 0.4), Gr = sm(0x4a2a18, { roughness: 0.45 });
  box(g, 0.034, 0.042, 0.205, S, 0, 0.052, 0.058, 0.006);                   // slide
  for (let k = 0; k < 6; k++) box(g, 0.036, 0.03, 0.004, D, 0, 0.052, -0.02 + k * 0.009); // slide serrations
  box(g, 0.03, 0.024, 0.13, D, 0, 0.022, 0.062, 0.005);                     // frame
  const grip = box(g, 0.033, 0.115, 0.052, Gr, 0, -0.03, -0.018, 0.01); grip.rotation.x = -0.22;
  for (const sx of [-1, 1]) { const st = new THREE.Mesh(new THREE.CircleGeometry(0.011, 5), sm(0xb8282a, { roughness: 0.4 })); st.position.set(sx * 0.0175, -0.018, -0.02); st.rotation.y = sx * Math.PI / 2; st.rotation.z = Math.PI / 2; g.add(st); }
  const tg = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 6, 16, Math.PI), D); tg.rotation.set(0, Math.PI / 2, Math.PI); tg.position.set(0, 0.01, 0.04); g.add(tg);
  box(g, 0.006, 0.02, 0.006, D, 0, 0.008, 0.036);                           // trigger
  const bar = cyl(g, 0.009, 0.009, 0.02, D, 0, 0.052, 0.163, 10); bar.rotation.x = Math.PI / 2;
  box(g, 0.006, 0.01, 0.01, D, 0, 0.078, 0.15); box(g, 0.02, 0.01, 0.01, D, 0, 0.078, -0.035); // sights
  const ham = box(g, 0.012, 0.028, 0.016, D, 0, 0.07, -0.052); ham.rotation.x = -0.4;
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.052, 0.18); g.add(muzzle); g.userData.muzzle = muzzle;
  shadowAll(g); return g;
}

// ---------- ruined brick wall along z (x = const), ragged broken top, brick texture in world units ----------
export function makeRuinWall(z0, z1, { thick = 0.38, hMax = 2.2, seed = 5, prof: profZ = null, nLoose = 26, avoid = null } = {}) {
  const g = new THREE.Group(); const r = rng(seed); const tb = TX.brick(4, [158, 78, 56]);
  const mat = new THREE.MeshStandardMaterial({ map: tb.map, bumpMap: tb.bump, bumpScale: 2.5, roughness: 0.9, color: 0xf0e0d8 });
  const BW = 0.25, BH = 0.11; // brick in metres (texture: 8 × 18 bricks)
  const geos = []; const n = Math.round((z1 - z0) / BW);
  const prof = (u) => hMax * (0.55 + 0.45 * Math.sin(u * 2.4 + 0.6)) * (u > 0.82 ? lerp(1, 0.35, (u - 0.82) / 0.18) : 1) * (u < 0.1 ? lerp(0.5, 1, u / 0.1) : 1);
  for (let i = 0; i < n; i++) {
    const za = z0 + i * BW, u = (i + 0.5) / n; const h = Math.max(0.3, Math.round(((profZ ? profZ(za + BW / 2) : prof(u)) + (r() - 0.5) * 0.18) / BH) * BH);
    const bg = new THREE.BoxGeometry(thick, h, BW); bg.translate(0, h / 2, za + BW / 2);
    const p = bg.attributes.position, nn = bg.attributes.normal, uv = bg.attributes.uv;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); if (Math.abs(nn.getX(k)) > 0.5) uv.setXY(k, z / 2.0, y / (18 * BH)); else if (Math.abs(nn.getY(k)) > 0.5) uv.setXY(k, z / 2.0, x / 1.0); else uv.setXY(k, x / 2.0, y / (18 * BH)); }
    geos.push(bg);
    // a few protruding bricks on the broken top
    if (r() > 0.45) { const b = new THREE.BoxGeometry(thick * (0.5 + r() * 0.4), BH, BW * (0.5 + r() * 0.5)); b.translate((r() - 0.5) * 0.1, h + BH / 2, za + BW / 2 + (r() - 0.5) * 0.1); geos.push(b); }
  }
  const m = new THREE.Mesh(mergeGeometries(geos.map((q) => q.toNonIndexed())), mat); m.castShadow = m.receiveShadow = true; g.add(m);
  // loose bricks on the ground on both sides
  const bm = new THREE.MeshStandardMaterial({ color: 0xa8583c, roughness: 0.9 });
  // rejection sampling: no two bricks closer than 0.3 (no overlaps), none where `avoid(x, z)` says so (wall-local x)
  const placed = []; for (let tries = 0; placed.length < nLoose && tries < 600; tries++) { const side = r() > 0.5 ? 1 : -1; const x = side * (0.4 + r() * 0.85), z = lerp(z0, z1, r()), ry = r() * 3, rz = (r() - 0.5) * 0.12;
    if (avoid && avoid(x, z)) continue; if (placed.some((q) => Math.hypot(q.x - x, q.z - z) < 0.3)) continue; placed.push({ x, z });
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.11), bm); b.position.set(x, 0.036, z); b.rotation.set(0, ry, rz); b.castShadow = b.receiveShadow = true; g.add(b); }
  g.userData.loose = placed;
  g.userData.mat = mat; return g;
}

// ---------- shell crater: dark ring of earth on the ground ----------
export function makeCrater(R = 1.2, seed = 3) {
  const g = new THREE.Group(); const r = rng(seed);
  const pts = [[0, -0.18], [R * 0.4, -0.15], [R * 0.75, -0.04], [R * 0.95, 0.1], [R * 1.12, 0.12], [R * 1.4, 0.02], [R * 1.6, 0.0]].map(([x, y]) => new THREE.Vector2(x, y));
  const geo = new THREE.LatheGeometry(pts, 40); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, p.getY(i) * (1 + 0.25 * Math.sin(a * 5 + seed))); } geo.computeVertexNormals();
  const ts = TX.soil(9, '#6a5038'); ts.map.repeat.set(2, 2);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: ts.map, color: 0x9a8068, roughness: 1 })); m.receiveShadow = true; g.add(m);
  for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06 + r() * 0.08, 0), sm(0x6a5a48, { flatShading: true })); const a = r() * 6.28, d = R * (0.9 + r() * 0.5); s.position.set(Math.cos(a) * d, 0.06, Math.sin(a) * d); g.add(s); }
  shadowAll(g); m.castShadow = false; return g;
}

// ---------- barbed-wire line between wooden posts (along x) ----------
export function makeBarbedWire(x0, x1, z, y0 = 0, seed = 2) {
  const g = new THREE.Group(); const r = rng(seed); const wm = metal(0x5a5048, 0.6); const pm = sm(0x5a4030, { roughness: 0.9 });
  const n = Math.max(2, Math.round((x1 - x0) / 2.2));
  for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); const p = box(g, 0.08, 1.0, 0.08, pm, x, y0 + 0.5, z); p.rotation.z = (r() - 0.5) * 0.18; p.rotation.x = (r() - 0.5) * 0.1; }
  for (const y of [0.3, 0.6, 0.88]) { const pts = []; for (let i = 0; i <= 80; i++) { const x = lerp(x0, x1, i / 80); pts.push(V3(x, y0 + y + Math.sin(i * 1.7) * 0.02 - Math.sin(((i % (80 / n)) / (80 / n)) * Math.PI) * 0.06, z + Math.cos(i * 2.3) * 0.02)); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.006, 4), wm));
    for (let i = 0; i < 40; i++) { const x = lerp(x0, x1, (i + 0.5) / 40); const k = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.05, 0.004), wm); k.position.set(x, y0 + y - Math.sin((((x - x0) / (x1 - x0) * n) % 1) * Math.PI) * 0.06, z); k.rotation.set(r() * 3, 0, r() * 3); g.add(k); } }
  shadowAll(g); return g;
}

// ---------- birch tree ----------
export function makeBirch(h = 5, seed = 1) {
  const g = new THREE.Group(); const r = rng(seed);
  const bark = canvasTex(64, 256, (c, w, H) => { c.fillStyle = '#ece8de'; c.fillRect(0, 0, w, H); for (let i = 0; i < 40; i++) { c.fillStyle = r() > 0.3 ? '#2a2622' : '#8a8478'; c.fillRect(r() * w, r() * H, 6 + r() * 26, 2 + r() * 4); } }, [1, 2]);
  const tr = cyl(g, 0.07, 0.12, h * 0.75, sm(0xffffff, { map: bark, roughness: 0.8 }), 0, h * 0.375, 0, 10); tr.rotation.z = (r() - 0.5) * 0.06;
  const lm = [sm(0x7aac3c, { roughness: 0.85 }), sm(0x8ab848, { roughness: 0.85 }), sm(0x6a9a34, { roughness: 0.85 })];
  for (let k = 0; k < 7; k++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(h * (0.13 + r() * 0.06), 2), lm[k % 3]); s.position.set((r() - 0.5) * h * 0.3, h * (0.6 + r() * 0.38), (r() - 0.5) * h * 0.3); s.scale.y = 1.25; g.add(s); }
  shadowAll(g); return g;
}

// ---------- wooden ammo crate with a stencilled label ----------
export function makeStencilCrate(w, h, d, label, col = 0x7a7a4a) { const g = new THREE.Group(); const m = woodM(col); box(g, w, h, d, m, 0, h / 2, 0, 0.01);
  for (const y of [0.05, h - 0.05]) box(g, w + 0.012, 0.045, d + 0.012, woodM(0x5a5a36), 0, y, 0);
  if (label) { const t = canvasTex(512, 160, (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(245,240,220,0.9)'; c.font = '800 70px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, W / 2, H / 2); });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.88, w * 0.275), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9 })); p.position.set(0, h * 0.5, d / 2 + 0.008); g.add(p); }
  shadowAll(g); return g; }

// ---------- fake arm: a deep clone of the character's right arm (shares materials) + a harness on the back ----------
// returns { arm (Group, goes to ch.spine at the right shoulder), elbow, hand, harness (Group on ch.spine) }
export function makeFakeArm(ch) {
  const arm = ch.arms[0].clone(true); const elbow = arm.children.find((c) => c.isGroup); const hand = elbow.children.find((c) => c.isGroup);
  // harness: a leather band hugging the back half of the torso (radius just above the torso's at that height) + a buckle
  const harness = new THREE.Group(); const L = sm(0x5a3418, { roughness: 0.55, side: THREE.DoubleSide }), Bk = metal(0xb8a060, 0.3);
  const y = 0.47, rT = 0.235 - 0.035 * (y - 0.02) / 0.62 + 0.01;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(rT, rT + 0.001, 0.055, 40, 1, true, Math.PI / 2 - 0.35, Math.PI + 0.7), L); band.position.y = y; band.scale.z = 0.74; harness.add(band);
  box(harness, 0.075, 0.075, 0.03, Bk, 0, y, -rT * 0.74 - 0.008, 0.008);
  shadowAll(harness); return { arm, elbow, hand, harness };
}
