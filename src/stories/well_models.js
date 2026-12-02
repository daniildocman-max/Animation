// Models for «Убежище в колодце»: stone well (cutaway-ready lining), winch, fire, smoke pipe, underground rooms furniture, garden.
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ---- well geometry ----
export const WELL = { rIn: 0.78, rOut: 1.05, bottom: -7.0, rim: 0.75, course: 0.3, n: 12 };

// stone lining as one InstancedMesh: courses from the bottom to the rim; blocks have {theta, y, front}
export function makeLining() {
  const { rIn, rOut, bottom, rim, course, n } = WELL; const rm = (rIn + rOut) / 2;
  const nc = Math.round((rim - bottom) / course);
  const geo = RB(2 * Math.PI * rm / n - 0.03, course - 0.025, rOut - rIn, 0.05);
  const stoneT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b8b0a2'; g.fillRect(0, 0, w, h); const r = rng(31); for (let i = 0; i < 900; i++) { g.fillStyle = ['#a39a8a', '#cac2b4', '#958d80', '#bdb4a0'][i % 4]; g.globalAlpha = 0.5; g.fillRect(r() * w, r() * h, 3 + r() * 6, 3 + r() * 6); } g.globalAlpha = 1; for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(90,110,60,0.25)'; g.beginPath(); g.arc(r() * w, r() * h, 8 + r() * 20, 0, 7); g.fill(); } });
  const mat = new THREE.MeshStandardMaterial({ map: stoneT, roughness: 0.85, color: 0xffffff });
  const blocks = [];
  for (let c = 0; c < nc; c++) for (let k = 0; k < n; k++) {
    const th = (k + 0.5) * 2 * Math.PI / n + (c % 2 ? 0.0 : 0.0); const y = bottom + (c + 0.5) * course; const z = Math.sin(th) * rm;
    blocks.push({ th, y, c, front: z > 0, x: Math.cos(th) * rm, z, col: new THREE.Color().setHSL(0.09 + hash(c * 13 + k) * 0.03, 0.12, 0.62 + (hash(c * 7 + k * 3) - 0.5) * 0.16) });
  }
  const back = new THREE.InstancedMesh(geo, mat, blocks.length); back.castShadow = true; back.receiveShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  const set = (hidden = () => false, off = () => null) => {
    blocks.forEach((b, i) => {
      const o = off(b); const hid = hidden(b);
      q.setFromEuler(new THREE.Euler(o ? o.rx : 0, -b.th + Math.PI / 2, o ? o.rz : 0));
      m4.compose(V3(b.x + (o ? o.dx : 0), b.y + (o ? o.dy : 0), b.z + (o ? o.dz : 0)), q, hid ? V3(0, 0, 0) : V3(1, 1, 1));
      back.setMatrixAt(i, m4); back.setColorAt(i, b.col);
    });
    back.instanceMatrix.needsUpdate = true; if (back.instanceColor) back.instanceColor.needsUpdate = true;
  };
  set(); back.userData = { blocks, set, mat }; return back;
}

// roof + winch over the well. Drum axis along x at y = 1.75
export function makeWellTop() {
  const g = new THREE.Group(); const wood = sm(0x8a5a32, { roughness: 0.8 }), dark = sm(0x5a3a1e);
  for (const s of [-1, 1]) { box(g, 0.14, 2.6, 0.14, wood, s * 1.15, 1.3, -0.6, 0.02); }
  const drum = new THREE.Group(); drum.position.set(0, 2.05, -0.6); g.add(drum);
  const dr = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 2.1, 16), sm(0x9a6a3a)); dr.rotation.z = Math.PI / 2; drum.add(dr);
  for (let i = 0; i < 6; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.018, 6, 18), sm(0xc8b080)); ring.rotation.y = Math.PI / 2; ring.position.x = -0.35 + i * 0.07; drum.add(ring); }
  const crank = new THREE.Group(); crank.position.set(1.25, 2.05, -0.6); g.add(crank);
  box(crank, 0.05, 0.4, 0.05, metal(0x555555), 0.0, -0.2, 0); box(crank, 0.2, 0.05, 0.05, metal(0x555555), 0.1, -0.4, 0); cyl(crank, 0.035, 0.035, 0.16, dark, 0.2, -0.4, 0, 8).rotation.z = Math.PI / 2;
  // gable roof
  const sh = new THREE.Shape(); sh.moveTo(-1.0, 0); sh.lineTo(0, 0.75); sh.lineTo(1.0, 0); sh.closePath();
  const rg = new THREE.ExtrudeGeometry(sh, { depth: 2.7, bevelEnabled: false }); rg.translate(0, 0, -1.35); rg.rotateY(Math.PI / 2);
  const shT = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#7a4a2a'; c.fillRect(0, 0, W, H); const r = rng(4); for (let x = 0; x < W; x += 26) { c.fillStyle = `rgba(0,0,0,${0.1 + r() * 0.15})`; c.fillRect(x, 0, 3, H); c.fillStyle = `rgba(255,220,180,${r() * 0.12})`; c.fillRect(x + 4, 0, 18, H); } }, [2, 2]);
  const roof = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: shT, roughness: 0.85 })); roof.position.set(0, 2.55, -0.6); g.add(roof);
  // ПОДПИШИСЬ carved into the right post (small easter egg)
  shadowAll(g); g.userData = { drum, crank }; return g;
}
export function makeBucket() {
  const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.3, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.8, side: THREE.DoubleSide })); b.position.y = 0.15; g.add(b);
  const bt = new THREE.Mesh(new THREE.CircleGeometry(0.16, 18), sm(0x6a4424)); bt.rotation.x = -Math.PI / 2; bt.position.y = 0.01; g.add(bt);
  for (const y of [0.05, 0.25]) { const h = new THREE.Mesh(new THREE.TorusGeometry(y < 0.1 ? 0.165 : 0.195, 0.012, 6, 20), metal(0x555555)); h.rotation.x = Math.PI / 2; h.position.y = y; g.add(h); }
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.01, 6, 20, Math.PI), metal(0x555555)); hd.position.y = 0.3; g.add(hd);
  shadowAll(g); return g;
}

// campfire: logs + flame cones (flicker via userData.update(t, k))
export function makeFire() {
  const g = new THREE.Group(); const logM = sm(0x6a4424, { roughness: 0.9 }), endM = sm(0xd8b080);
  for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.5, 8), logM); l.rotation.set(Math.PI / 2 - 0.35, i * Math.PI / 2 + 0.4, 0); l.position.set(Math.cos(i * Math.PI / 2 + 0.4) * 0.1, 0.09, Math.sin(i * Math.PI / 2 + 0.4) * 0.1); g.add(l); }
  for (let i = 0; i < 7; i++) { const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07, 0), sm(0x8a8478, { flatShading: true })); const a = i / 7 * 6.28; st.position.set(Math.cos(a) * 0.3, 0.04, Math.sin(a) * 0.3); g.add(st); }
  const flames = [];
  const fm = (col, op) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, toneMapped: false, depthWrite: false });
  for (const [r, h, col, op, x, z] of [[0.17, 0.55, 0xff5a14, 0.9, 0, 0], [0.12, 0.42, 0xffa020, 0.95, 0.05, 0.03], [0.07, 0.3, 0xfff0a0, 1, 0.0, 0.05], [0.09, 0.32, 0xff7a1a, 0.9, -0.09, -0.02]]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 14, 1), fm(col, op)); f.geometry.translate(0, h / 2, 0); f.position.set(x, 0.08, z); g.add(f); flames.push(f); }
  const embers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffb040, toneMapped: false }), 14); embers.frustumCulled = false; g.add(embers);
  const m4 = new THREE.Matrix4();
  g.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.update = (t, k) => { // k: 0 none .. 1 full
    flames.forEach((f, i) => { const fl = 0.8 + 0.25 * Math.sin(t * (17 + i * 3) + i) * Math.sin(t * (7.3 + i)) ; f.visible = k > 0.02; f.scale.set(k * (0.9 + 0.1 * Math.sin(t * 13 + i)), Math.max(0.01, k * fl), k * (0.9 + 0.1 * Math.cos(t * 11 + i))); f.rotation.z = Math.sin(t * 6 + i) * 0.12; });
    for (let i = 0; i < 14; i++) { const u = (t * 0.9 + hash(i * 3.3)) % 1; m4.makeTranslation((hash(i) - 0.5) * 0.3 + Math.sin(t * 3 + i) * 0.05, 0.2 + u * 0.9, (hash(i * 2) - 0.5) * 0.2); if (k < 0.5) m4.makeScale(0, 0, 0); embers.setMatrixAt(i, m4); } embers.instanceMatrix.needsUpdate = true;
  };
  return g;
}

// chimney pipe along a polyline (x,y) at depth z; colour gradient hot (red) -> cold (blue) via vertex colours
export function makePipe(pts, z, r = 0.1) {
  const segs = []; let L = 0;
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push({ a, b, l, s0: L }); L += l; }
  const g = new THREE.Group(); const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.35, metalness: 0.6 });
  const hot = new THREE.Color(0xd8603a), cold = new THREE.Color(0x8aa8c8);
  const meshes = segs.map((sg) => { const geo = new THREE.CylinderGeometry(r, r, sg.l + r * 1.2, 16, 4, true); const p = geo.attributes.position; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const u = (sg.s0 + (p.getY(i) / (sg.l + r * 1.2) + 0.5) * sg.l) / L; const c = hot.clone().lerp(cold, Math.min(1, u * 1.6)); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const m = new THREE.Mesh(geo, mat); m.position.set((sg.a[0] + sg.b[0]) / 2, (sg.a[1] + sg.b[1]) / 2, z); m.rotation.z = Math.atan2(sg.b[1] - sg.a[1], sg.b[0] - sg.a[0]) - Math.PI / 2; m.castShadow = true; m.receiveShadow = true; g.add(m);
    // joint collar
    const jc = new THREE.Mesh(new THREE.SphereGeometry(r * 1.18, 14, 10), mat); jc.position.set(sg.b[0], sg.b[1], z); m.userData.joint = jc; g.add(jc);
    return m; });
  // cap at the exit
  const last = pts[pts.length - 1]; const cap = new THREE.Group(); const c1 = new THREE.Mesh(new THREE.ConeGeometry(r * 2.4, r * 1.4, 16), metal(0x7a8a9a)); c1.position.y = r * 2.2; cap.add(c1); cap.position.set(last[0], last[1], z); g.add(cap);
  const at = (s) => { s = Math.max(0, Math.min(L, s)); for (const sg of segs) if (s <= sg.s0 + sg.l + 1e-6) { const k = (s - sg.s0) / sg.l; return V3(sg.a[0] + (sg.b[0] - sg.a[0]) * k, sg.a[1] + (sg.b[1] - sg.a[1]) * k, z); } return V3(last[0], last[1], z); };
  g.userData = { segs, meshes, L, at, cap, mat };
  return g;
}

// ---- furniture ----
export function makeSofa(col = 0xc8483a) {
  const g = new THREE.Group(); const m = sm(col, { roughness: 0.8 }), dark = sm(0x3a2a1a);
  box(g, 1.5, 0.22, 0.62, m, 0, 0.3, 0, 0.08); box(g, 1.5, 0.5, 0.18, m, 0, 0.62, -0.24, 0.08);
  for (const s of [-1, 1]) box(g, 0.18, 0.4, 0.62, m, s * 0.75, 0.42, 0, 0.07);
  for (const s of [-1, 1]) box(g, 0.66, 0.1, 0.5, sm(new THREE.Color(col).offsetHSL(0, 0, 0.06).getHex()), s * 0.33, 0.46, 0.04, 0.05);
  for (const [x, z] of [[-0.68, -0.25], [0.68, -0.25], [-0.68, 0.25], [0.68, 0.25]]) cyl(g, 0.03, 0.025, 0.2, dark, x, 0.1, z, 8);
  const pil = new THREE.Mesh(RB(0.3, 0.3, 0.1, 0.05), sm(0xffd24a)); pil.position.set(-0.52, 0.62, -0.1); pil.rotation.z = 0.3; g.add(pil);
  shadowAll(g); return g;
}
export function makeArmchair(col = 0x3a7ac8) {
  const g = new THREE.Group(); const m = sm(col, { roughness: 0.8 });
  box(g, 0.8, 0.24, 0.66, m, 0, 0.3, 0, 0.08); box(g, 0.8, 0.62, 0.18, m, 0, 0.66, -0.26, 0.08);
  for (const s of [-1, 1]) box(g, 0.16, 0.42, 0.66, m, s * 0.42, 0.44, 0, 0.07);
  box(g, 0.56, 0.1, 0.5, sm(new THREE.Color(col).offsetHSL(0, 0, 0.07).getHex()), 0, 0.46, 0.04, 0.05);
  shadowAll(g); return g;
}
export function makeLamp() {
  const g = new THREE.Group(); cyl(g, 0.14, 0.16, 0.04, metal(0x333333), 0, 0.02, 0); cyl(g, 0.015, 0.015, 1.25, metal(0x333333), 0, 0.64, 0, 8);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.22, 0.26, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffc870, emissiveIntensity: 0, side: THREE.DoubleSide, roughness: 0.6 })); sh.position.y = 1.32; g.add(sh);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff2c0, toneMapped: false })); bulb.position.y = 1.27; g.add(bulb);
  g.userData = { shade: sh.material, bulb }; shadowAll(g); return g;
}
export function makeRug(r = 0.75) {
  const t = canvasTex(256, 256, (g, w, h) => { const cx = w / 2; for (let i = 8; i > 0; i--) { g.fillStyle = ['#c8483a', '#f0d070', '#3a7ac8', '#f4efe0'][i % 4]; g.beginPath(); g.arc(cx, cx, i * 16, 0, 7); g.fill(); } });
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); m.rotation.x = -Math.PI / 2; m.scale.y = 0.6; m.receiveShadow = true; return m;
}
// cross-stitch picture «ПОДПИШИСЬ» (easter egg)
export function makePicture() {
  const g = new THREE.Group();
  const t = canvasTex(512, 300, (c, w, h) => { c.fillStyle = '#f4ecd8'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,0.05)'; for (let x = 0; x < w; x += 8) c.fillRect(x, 0, 1, h); for (let y = 0; y < h; y += 8) c.fillRect(0, y, w, 1);
    c.strokeStyle = '#c83a3a'; c.lineWidth = 6; c.setLineDash([10, 6]); c.strokeRect(22, 22, w - 44, h - 44); c.setLineDash([]);
    c.fillStyle = '#e8302a'; c.beginPath(); const hx = w / 2, hy = 92; c.moveTo(hx, hy + 34); c.bezierCurveTo(hx - 60, hy - 6, hx - 28, hy - 46, hx, hy - 16); c.bezierCurveTo(hx + 28, hy - 46, hx + 60, hy - 6, hx, hy + 34); c.fill();
    c.fillStyle = '#2a4a8a'; c.font = '800 76px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', w / 2, 200); });
  box(g, 0.98, 0.6, 0.04, sm(0x7a4a22), 0, 0, -0.01, 0.01);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.5), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); p.position.z = 0.015; g.add(p);
  shadowAll(g); return g;
}
export function makeShelf() {
  const g = new THREE.Group(); const w = sm(0x9a6a3a); box(g, 0.7, 0.04, 0.22, w, 0, 0, 0); const r = rng(3);
  let x = -0.3; while (x < 0.28) { const bw = 0.04 + r() * 0.04, bh = 0.18 + r() * 0.1; box(g, bw, bh, 0.16, sm(new THREE.Color().setHSL(r(), 0.5, 0.45).getHex()), x + bw / 2, bh / 2 + 0.02, 0); x += bw + 0.01; }
  shadowAll(g); return g;
}
export function makeToilet() {
  const g = new THREE.Group(); const wh = sm(0xf4f4f0, { roughness: 0.25 });
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.4, 20), wh); bowl.position.set(0, 0.2, 0.05); bowl.scale.z = 1.25; g.add(bowl);
  const seat = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 8, 22), sm(0x8a5a32)); seat.rotation.x = Math.PI / 2; seat.scale.y = 1.25; seat.position.set(0, 0.42, 0.06); g.add(seat);
  box(g, 0.44, 0.42, 0.18, wh, 0, 0.62, -0.22, 0.04); box(g, 0.48, 0.05, 0.22, wh, 0, 0.85, -0.22, 0.02);
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 14), sm(0xffffff)); roll.rotation.z = Math.PI / 2; roll.position.set(0.42, 0.65, -0.05); g.add(roll);
  shadowAll(g); return g;
}
export function makeLadder(h) {
  const g = new THREE.Group(); const w = sm(0x9a6a3a);
  for (const s of [-1, 1]) box(g, 0.05, h, 0.05, w, s * 0.2, h / 2, 0);
  for (let y = 0.25; y < h; y += 0.3) box(g, 0.4, 0.04, 0.04, w, 0, y, 0);
  shadowAll(g); return g;
}
export function makeTrophy() {
  const g = new THREE.Group(); const gold = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 0.85, roughness: 0.25, emissive: 0x4a3000, emissiveIntensity: 0.4 });
  box(g, 0.12, 0.04, 0.12, sm(0x3a2a1a), 0, -0.02, 0); cyl(g, 0.02, 0.03, 0.08, gold, 0, 0.04, 0, 10);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.03, 0.12, 16), gold); cup.position.y = 0.14; g.add(cup);
  for (const s of [-1, 1]) { const hd = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 12), gold); hd.position.set(s * 0.085, 0.15, 0); g.add(hd); }
  shadowAll(g); return g;
}
export function makeShovel() {
  const g = new THREE.Group(); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.7, 8), sm(0x9a6a3a)); h.position.y = -0.25; g.add(h);
  const bl = new THREE.Mesh(RB(0.16, 0.2, 0.025, 0.01), metal(0x6a7a6a, 0.4)); bl.position.y = -0.68; g.add(bl);
  const grip = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 12), sm(0x2a2a2a)); grip.position.y = 0.12; g.add(grip);
  shadowAll(g); return g;
}
export function makeCarrot(scale = 1) {
  const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.2, 10), sm(0xf07a1a)); c.rotation.x = Math.PI; c.position.y = -0.1; g.add(c);
  for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.12, 5), sm(0x3aa03a)); l.position.set((i - 1) * 0.015, 0.05, 0); l.rotation.z = (i - 1) * 0.35; g.add(l); }
  g.scale.setScalar(scale); shadowAll(g); return g;
}
// garden bed with plants: returns group + plants (each with grow(k))
export function makeGardenBed(w, seed) {
  const g = new THREE.Group(); const r = rng(seed);
  box(g, w, 0.16, 0.7, sm(0x9a6a3a), 0, 0.08, 0, 0.02);
  const soilTop = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.03, 0.64), sm(0x4a3020, { roughness: 1 })); soilTop.position.y = 0.16; g.add(soilTop);
  const plants = [];
  const n = Math.floor(w / 0.28);
  for (let i = 0; i < n; i++) { const p = new THREE.Group(); const x = -w / 2 + (i + 0.5) * w / n; p.position.set(x, 0.17, (r() - 0.5) * 0.15); g.add(p);
    const kind = (i + seed) % 3;
    if (kind === 0) { // carrot top
      for (let k = 0; k < 4; k++) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.22, 5), sm(0x4ab03a)); l.position.y = 0.11; l.rotation.set((r() - 0.5) * 0.6, 0, (k - 1.5) * 0.3); p.add(l); }
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.03, 10), sm(0xf07a1a)); top.position.y = 0.01; p.add(top);
    } else if (kind === 1) { // cabbage
      const cb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 2), sm(0x8ad05a, { flatShading: true })); cb.position.y = 0.1; cb.scale.y = 0.8; p.add(cb);
      for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), sm(0x5aa83a)); const a = k / 5 * 6.28; l.position.set(Math.cos(a) * 0.1, 0.05, Math.sin(a) * 0.1); l.scale.y = 0.4; p.add(l); }
    } else { // tomato bush
      cyl(p, 0.012, 0.015, 0.4, sm(0x3a8a2a), 0, 0.2, 0, 6); for (let k = 0; k < 4; k++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 1), sm(0x4a9a3a, { flatShading: true })); l.position.set((r() - 0.5) * 0.15, 0.15 + k * 0.08, (r() - 0.5) * 0.1); p.add(l); }
      for (let k = 0; k < 3; k++) { const tm = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), sm(0xe83a2a, { roughness: 0.3 })); tm.position.set((r() - 0.5) * 0.16, 0.14 + k * 0.09, 0.06); p.add(tm); }
    }
    plants.push(p); }
  shadowAll(g); g.userData.plants = plants; return g;
}
export function makeGrowLamp(w) {
  const g = new THREE.Group(); box(g, w, 0.06, 0.2, metal(0x444444), 0, 0, 0, 0.02);
  const led = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.02, 0.12), new THREE.MeshBasicMaterial({ color: 0xff70e0, toneMapped: false })); led.position.y = -0.035; g.add(led);
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.5, 4), metal(0x444444)); c.position.set(s * (w / 2 - 0.1), 0.25, 0); g.add(c); }
  g.userData.led = led; return g;
}
export function makeGarland(x0, x1, y, z, n) {
  const g = new THREE.Group(); const pts = []; for (let i = 0; i <= 20; i++) { const k = i / 20; pts.push(V3(x0 + (x1 - x0) * k, y - Math.sin(k * Math.PI * 3) ** 2 * 0.12, z)); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.006, 4), sm(0x2a2a2a)));
  const bulbs = []; const cols = [0xff4a4a, 0xffd24a, 0x4ad0ff, 0x7aff6a];
  for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshStandardMaterial({ color: cols[i % 4], emissive: cols[i % 4], emissiveIntensity: 0 })); b.position.set(x0 + (x1 - x0) * k, y - Math.sin(k * Math.PI * 3) ** 2 * 0.12 - 0.04, z); g.add(b); bulbs.push(b.material); }
  g.userData.bulbs = bulbs; return g;
}
export function makeBush(seed, s = 1) {
  const b = new THREE.Group(); const r = rng(seed);
  for (let k = 0; k < 5; k++) { const s2 = (0.3 + r() * 0.3) * s; const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(s2, 1), sm(new THREE.Color(0x4f7d32).offsetHSL(0, 0, (r() - 0.5) * 0.1).getHex(), { flatShading: true })); bl.position.set((r() - 0.5) * 0.8 * s, s2 * 0.8, (r() - 0.5) * 0.5 * s); bl.castShadow = true; b.add(bl); }
  return b;
}
export function makeBarrel() {
  const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.85, 20), sm(0x8a5a32)); b.position.y = 0.43; b.scale.set(1, 1, 1); g.add(b);
  for (const y of [0.15, 0.43, 0.71]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.015, 6, 24), metal(0x555555)); h.rotation.x = Math.PI / 2; h.position.y = y; g.add(h); }
  shadowAll(g); return g;
}
