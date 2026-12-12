// Модели для ролика «Заглох на переезде» (стиль 3): пути (рельсы, шпалы, щебень), переезд (шлагбаумы, светофоры, Андреевские кресты,
// синяя табличка с телефоном), тепловоз из 2 секций, полувагоны и цистерны, легковой седан с открывающейся водительской дверью,
// салоном, ключом в замке зажигания и «сминаемым» кузовом (setCrush), столбы с проводами.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, canvasTex, clamp, lerp } from '../lib.js';

export const RT = 0.68;          // высота головки рельса
export const GAUGE = 1.52;       // ширина колеи
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sh = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
const box = (w, h, d, mat, x = 0, y = 0, z = 0) => { const m = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)); m.position.set(x, y, z); return m; };
const cyl = (r0, r1, h, mat, seg = 16) => sh(new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat));

// ---------- textures ----------
function grime(base, seed, { rust = 0.5, streak = 1, w = 512, h = 512, extra = null } = {}) {
  return canvasTex(w, h, (g) => {
    const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { g.globalAlpha = 0.04 + r() * 0.08; g.fillStyle = r() < 0.5 ? '#000' : '#fff'; const s = 1 + r() * 4; g.fillRect(r() * w, r() * h, s, s); }
    for (let i = 0; i < 60 * rust; i++) { const x = r() * w, y = r() * h, rr = 6 + r() * 40; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(${110 + r() * 40},${55 + r() * 20},${25},${0.25 + r() * 0.3})`); gr.addColorStop(1, 'rgba(90,50,20,0)'); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    for (let i = 0; i < 90 * streak; i++) { const x = r() * w, y0 = r() * h * 0.6, l = 30 + r() * 200; const gr = g.createLinearGradient(0, y0, 0, y0 + l); gr.addColorStop(0, 'rgba(40,30,20,0.18)'); gr.addColorStop(1, 'rgba(40,30,20,0)'); g.fillStyle = gr; g.fillRect(x, y0, 1 + r() * 3, l); }
    g.globalAlpha = 1; if (extra) extra(g, w, h, r);
  });
}
const stripesTex = (n, a, b, vertical = false) => canvasTex(vertical ? 64 : 512, vertical ? 512 : 64, (g, w, h) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; if (vertical) g.fillRect(0, i * h / n, w, h / n + 1); else g.fillRect(i * w / n, 0, w / n + 1, h); } const r = rng(5); for (let i = 0; i < 300; i++) { g.globalAlpha = 0.06; g.fillStyle = '#000'; g.fillRect(r() * w, r() * h, 3, 3); } g.globalAlpha = 1; });

// ---------- track ----------
// returns group; tracks along x at given z list
export function makeTrack({ zs = [0], len = 4000, near = 260, gravelTex = null, sleeperMat } = {}) {
  const g = new THREE.Group();
  const gravM = new THREE.MeshStandardMaterial({ map: gravelTex.map, bumpMap: gravelTex.bump, bumpScale: 2.5, roughness: 1, color: 0xb8b0a4 });
  const railM = new THREE.MeshStandardMaterial({ color: 0x5a4a3c, roughness: 0.75, metalness: 0.4 });
  const headM = new THREE.MeshStandardMaterial({ color: 0xd8d8dc, roughness: 0.22, metalness: 1.0 });
  // rail profile (I-beam-ish), extruded along x
  const rp = new THREE.Shape(); rp.moveTo(-0.075, 0); rp.lineTo(0.075, 0); rp.lineTo(0.075, 0.015); rp.lineTo(0.012, 0.03); rp.lineTo(0.009, 0.135); rp.lineTo(0.036, 0.145); rp.lineTo(0.036, 0.175); rp.lineTo(-0.036, 0.175); rp.lineTo(-0.036, 0.145); rp.lineTo(-0.009, 0.135); rp.lineTo(-0.012, 0.03); rp.lineTo(-0.075, 0.015); rp.closePath();
  const railGeo = new THREE.ExtrudeGeometry(rp, { depth: len, bevelEnabled: false, steps: Math.round(len / 8) }); railGeo.rotateY(Math.PI / 2); railGeo.translate(-len / 2, 0, 0);
  const headGeo = new THREE.BoxGeometry(len, 0.006, 0.066, Math.round(len / 8), 1, 1);
  for (const zc of zs) {
    // ballast prism
    const bs = new THREE.Shape(); bs.moveTo(-2.7, 0); bs.lineTo(2.7, 0); bs.lineTo(1.7, 0.42); bs.lineTo(-1.7, 0.42); bs.closePath();
    const bg = new THREE.ExtrudeGeometry(bs, { depth: len, bevelEnabled: false, steps: Math.round(len / 8) }); bg.rotateY(Math.PI / 2); bg.translate(-len / 2, 0, zc);
    // world UVs for ballast
    { const p = bg.attributes.position, uv = bg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.5, (p.getZ(i) - zc + p.getY(i) * 1.5) / 2.5); }
    const ball = new THREE.Mesh(bg, gravM); ball.receiveShadow = true; g.add(ball);
    // sleepers (concrete) — instanced near the crossing, simple strip far away
    const N = Math.floor(near * 2 / 0.55); const sg = new THREE.BoxGeometry(0.28, 0.17, 2.7);
    const im = new THREE.InstancedMesh(sg, sleeperMat, N); const m = new THREE.Matrix4(); const r = rng(7 + zc * 3);
    for (let i = 0; i < N; i++) { const x = -near + i * 0.55; m.makeRotationY((r() - 0.5) * 0.02); m.setPosition(x, 0.42 + 0.085 - 0.03, zc + (r() - 0.5) * 0.03); im.setMatrixAt(i, m); }
    im.castShadow = true; im.receiveShadow = true; g.add(im);
    for (const s of [-1, 1]) { const rz = zc + s * GAUGE / 2; const rl = sh(new THREE.Mesh(railGeo, railM)); rl.position.set(0, RT - 0.175, rz); g.add(rl); const hd = new THREE.Mesh(headGeo, headM); hd.position.set(0, RT + 0.001, rz); hd.receiveShadow = true; g.add(hd); }
  }
  // loose 3D stones on the ballast near the crossing
  { const N = 9000; const geo = new THREE.IcosahedronGeometry(0.045, 0); const mat = new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: 0.95, flatShading: true });
    const im = new THREE.InstancedMesh(geo, mat, N); const r = rng(77); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(1, 1, 1), e = new THREE.Euler(); const col = new THREE.Color();
    for (let i = 0; i < N; i++) { const zc = zs[i % zs.length]; const x = (r() - 0.5) * 120; let z = (r() - 0.5) * 5.2; const az = Math.abs(z); let y = az < 1.7 ? 0.42 : 0.42 * (2.7 - az) / 1.0; if (az < 1.45 && r() < 0.6) z = Math.sign(z) * (1.45 + r() * 1.2); y = Math.abs(z) < 1.7 ? 0.43 : 0.42 * (2.7 - Math.abs(z)); e.set(r() * 6, r() * 6, r() * 6); q.setFromEuler(e); const k = 0.7 + r() * 0.9; s.set(k, k * 0.8, k);
      m.compose(V(x, y, zc + z), q, s); im.setMatrixAt(i, m); im.setColorAt(i, col.setHSL(0.08 + r() * 0.05, 0.05 + r() * 0.06, 0.32 + r() * 0.25)); }
    im.receiveShadow = true; g.add(im); }
  return g;
}

// ---------- crossing furniture ----------
export function makeBarrier() { // post at origin, arm along +x (local), pivot at top; set .arm.rotation.z for raise
  const g = new THREE.Group();
  const cab = box(0.5, 1.0, 0.4, new THREE.MeshStandardMaterial({ color: 0xc8ccc8, roughness: 0.6, metalness: 0.3 }), 0, 0.5, 0); g.add(cab);
  const strM = new THREE.MeshStandardMaterial({ map: stripesTex(8, '#e8e8e4', '#c4231c', true), roughness: 0.5 });
  const post = cyl(0.07, 0.07, 1.1, strM); post.position.set(0, 1.5, 0); g.add(post);
  const arm = new THREE.Group(); arm.position.set(0, 1.0, 0.25); g.add(arm);
  const at = stripesTex(12, '#f0f0ec', '#d0251c'); const armM = new THREE.MeshStandardMaterial({ map: at, roughness: 0.45 });
  const a = box(4.8, 0.11, 0.08, armM, 2.5, 0, 0); arm.add(a);
  const lampM = new THREE.MeshStandardMaterial({ color: 0x441010, emissive: 0xff2010, emissiveIntensity: 0, roughness: 0.3 });
  const lamps = []; for (const x of [1.0, 2.6, 4.6]) { const l = sh(new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), lampM.clone())); l.position.set(x, 0.1, 0); arm.add(l); lamps.push(l); }
  const cw = box(0.5, 0.25, 0.25, new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.7 }), -0.25, 0, 0); arm.add(cw);
  g.userData = { arm, lamps }; return g;
}
export function makeSignal() { // crossing light with two red lamps, St Andrew's cross on top; faces +z (local)
  const g = new THREE.Group();
  const postM = new THREE.MeshStandardMaterial({ map: stripesTex(10, '#efefea', '#1c1c1c', true), roughness: 0.55 });
  const post = cyl(0.07, 0.08, 3.4, postM); post.position.y = 1.7; g.add(post);
  const blk = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.6 });
  const plate = box(1.3, 0.55, 0.05, blk, 0, 2.55, 0.08); g.add(plate);
  const wstrip = box(1.36, 0.06, 0.055, new THREE.MeshStandardMaterial({ color: 0xeeeeea }), 0, 2.86, 0.08); g.add(wstrip);
  const lamps = [];
  for (const s of [-1, 1]) {
    const hz = cyl(0.17, 0.17, 0.12, blk, 20); hz.rotation.x = Math.PI / 2; hz.position.set(s * 0.4, 2.55, 0.16); g.add(hz);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.14, 24), new THREE.MeshStandardMaterial({ color: 0x400808, emissive: 0xff1a08, emissiveIntensity: 0, roughness: 0.2 })); lens.position.set(s * 0.4, 2.55, 0.225); g.add(lens); lamps.push(lens);
    const vis = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.25, 20, 1, true, -Math.PI / 2 - 1.2, 2.4), blk); vis.rotation.x = Math.PI / 2; vis.position.set(s * 0.4, 2.55, 0.33); vis.material.side = THREE.DoubleSide; g.add(vis);
  }
  // St Andrew's cross
  const ct = canvasTex(512, 64, (c, w, h) => { c.fillStyle = '#c62018'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2f2ee'; c.fillRect(6, 6, w - 12, h - 12); });
  const cm = new THREE.MeshStandardMaterial({ map: ct, roughness: 0.5 });
  for (const a of [0.62, -0.62]) { const b = box(1.6, 0.2, 0.03, cm, 0, 3.25, 0.06); b.rotation.z = a; g.add(b); }
  g.userData = { lamps }; return g;
}
export function makeBlueSign(phone = '25-14') {
  const g = new THREE.Group();
  const post = cyl(0.04, 0.04, 2.6, new THREE.MeshStandardMaterial({ color: 0x8a8e90, metalness: 0.7, roughness: 0.4 })); post.position.y = 1.3; g.add(post);
  const tx = canvasTex(1024, 720, (c, w, h) => {
    c.fillStyle = '#1554b8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f2f2f2'; c.lineWidth = 16; c.strokeRect(22, 22, w - 44, h - 44);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '800 64px Mont, sans-serif'; c.fillText('ПРИ ОСТАНОВКЕ', w / 2, 120); c.fillText('НА ПЕРЕЕЗДЕ ЗВОНИТЕ', w / 2, 200);
    c.font = '800 70px Mont, sans-serif'; c.fillText('ДЕЖУРНОМУ', w / 2, 300);
    c.font = '800 150px Mont, sans-serif'; c.fillText('☎ ' + phone, w / 2, 460);
    c.font = '800 62px Mont, sans-serif'; c.fillText('или 112', w / 2, 610);
    const r = rng(4); for (let i = 0; i < 500; i++) { c.globalAlpha = 0.05; c.fillStyle = r() < 0.5 ? '#000' : '#fff'; c.fillRect(r() * w, r() * h, 4, 4); } c.globalAlpha = 1;
  });
  const pl = box(1.1, 0.78, 0.03, [0, 0, 0, 0, 0, 0].map((_, i) => i === 4 ? new THREE.MeshStandardMaterial({ map: tx, roughness: 0.45 }) : new THREE.MeshStandardMaterial({ color: 0x9aa0a4, metalness: 0.6, roughness: 0.4 })), 0, 2.2, 0.05);
  g.add(pl); g.userData.plate = pl; return g;
}
export function makeWarnSign() { // triangle «переезд со шлагбаумом»
  const g = new THREE.Group();
  const post = cyl(0.035, 0.035, 2.4, new THREE.MeshStandardMaterial({ color: 0x8a8e90, metalness: 0.7, roughness: 0.4 })); post.position.y = 1.2; g.add(post);
  const tx = canvasTex(512, 512, (c, w, h) => { c.clearRect(0, 0, w, h); c.beginPath(); c.moveTo(w / 2, 20); c.lineTo(w - 20, h - 60); c.lineTo(20, h - 60); c.closePath(); c.fillStyle = '#d42a1e'; c.fill(); c.beginPath(); c.moveTo(w / 2, 90); c.lineTo(w - 75, h - 92); c.lineTo(75, h - 92); c.closePath(); c.fillStyle = '#fff'; c.fill();
    c.fillStyle = '#111'; for (let i = 0; i < 4; i++) c.fillRect(170 + i * 50, 300, 16, 90); c.fillRect(150, 310, 210, 14); c.fillRect(150, 350, 210, 14); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshStandardMaterial({ map: tx, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5 })); m.position.set(0, 2.35, 0.04); g.add(m);
  return g;
}
export function makePole(h = 8.5) {
  const g = new THREE.Group(); const wm = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.9 });
  const p = cyl(0.11, 0.14, h, wm, 10); p.position.y = h / 2; g.add(p);
  const arm = box(0.1, 0.1, 1.6, wm, 0, h - 0.5, 0); g.add(arm);
  const ins = new THREE.MeshStandardMaterial({ color: 0xd8dde0, roughness: 0.3 }); for (const z of [-0.65, -0.22, 0.22, 0.65]) { const i = cyl(0.04, 0.05, 0.14, ins, 8); i.position.set(0, h - 0.38, z); g.add(i); }
  return g;
}
export function makeWires(xs, z, h = 8.5) { // sagging wires between poles at given xs
  const g = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: 0x222222 });
  for (const wz of [-0.65, -0.22, 0.22, 0.65]) for (let i = 0; i + 1 < xs.length; i++) { const a = xs[i], b = xs[i + 1]; const pts = []; for (let k = 0; k <= 8; k++) { const u = k / 8; pts.push(V(lerp(a, b, u), h - 0.32 - Math.sin(u * Math.PI) * 0.7, z + wz)); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.012, 3), m)); }
  return g;
}

// ---------- rolling stock (local: front at x=0, body to +x, y=0 at rail top, facing -x) ----------
const darkM = new THREE.MeshStandardMaterial({ color: 0x1e1e1e, roughness: 0.75, metalness: 0.4 });
const steelM = new THREE.MeshStandardMaterial({ color: 0x5c5a56, roughness: 0.5, metalness: 0.8 });
function wheelset(wr = 0.48) {
  const g = new THREE.Group(); const wg = new THREE.CylinderGeometry(wr, wr, 0.13, 22); wg.rotateX(Math.PI / 2);
  const wm = new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.6, metalness: 0.7 });
  for (const s of [-1, 1]) { const w = sh(new THREE.Mesh(wg, wm)); w.position.z = s * (GAUGE / 2 + 0.02); g.add(w); const sp = box(wr * 1.2, 0.05, 0.02, darkM, 0, 0, s * (GAUGE / 2 + 0.09)); g.add(sp); }
  const ax = cyl(0.08, 0.08, GAUGE + 0.3, steelM, 10); ax.rotation.x = Math.PI / 2; g.add(ax);
  g.position.y = wr; return g;
}
function bogie(n, spacing, wr) {
  const g = new THREE.Group(); const wheels = [];
  const fr = box(spacing * (n - 1) + 1.4, 0.42, 2.3, darkM, 0, wr + 0.12, 0); g.add(fr);
  for (const s of [-1, 1]) { const sf = box(spacing * (n - 1) + 1.6, 0.36, 0.14, darkM, 0, wr + 0.05, s * 1.0); g.add(sf); }
  for (let i = 0; i < n; i++) { const w = wheelset(wr); w.position.x = (i - (n - 1) / 2) * spacing; g.add(w); wheels.push(w);
    for (const s of [-1, 1]) { const spr = cyl(0.11, 0.11, 0.32, steelM, 8); spr.position.set(w.position.x, wr + 0.38, s * 1.0); g.add(spr); const shoe = box(0.12, 0.3, 0.1, darkM, w.position.x + wr + 0.02, wr, s * 0.8); g.add(shoe); } }
  g.userData.wheels = wheels; g.userData.wr = wr; return g;
}
function glassM() { return new THREE.MeshStandardMaterial({ color: 0x1b2730, roughness: 0.06, metalness: 0.9 }); }

export function makeLoco(num = 'ТЭ-2157', front = true) {
  const g = new THREE.Group(); const L = 18;
  const bodyT = grime('#365a3e', 11, { rust: 0.3, w: 1024, h: 512, extra: (c, w, h) => { c.fillStyle = '#e2b42c'; c.fillRect(0, h * 0.56, w, h * 0.07); c.fillStyle = '#b8261c'; c.fillRect(0, h * 0.63, w, h * 0.03); } });
  const bodyM = new THREE.MeshStandardMaterial({ map: bodyT, roughness: 0.5, metalness: 0.35 });
  const roofM = new THREE.MeshStandardMaterial({ map: grime('#6a6e6a', 12, { rust: 0.6 }), roughness: 0.7, metalness: 0.4 });
  const redM = new THREE.MeshStandardMaterial({ map: grime('#b4261c', 13, { rust: 0.3 }), roughness: 0.5, metalness: 0.3 });
  const yelM = new THREE.MeshStandardMaterial({ color: 0xe2b42c, roughness: 0.5, metalness: 0.2 });
  // underframe
  g.add(box(L - 0.6, 0.3, 3.0, darkM, L / 2, 1.2, 0));
  // body with cab nose (front at x≈0.35)
  const s = new THREE.Shape(); const P = [[0.35, 1.35], [0.35, 2.5], [0.5, 2.62], [0.98, 3.92], [1.5, 4.32], [2.3, 4.45], [L - 0.35, 4.45], [L - 0.35, 1.35]];
  if (!front) { P.length = 0; P.push([0.35, 1.35], [0.35, 4.3], [0.6, 4.45], [L - 0.35, 4.45], [L - 0.35, 1.35]); }
  s.moveTo(...P[0]); for (const p of P.slice(1)) s.lineTo(...p); s.closePath();
  const bg = new THREE.ExtrudeGeometry(s, { depth: 2.9, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 4 }); bg.translate(0, 0, -1.45);
  { const p = bg.attributes.position, uv = bg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / L, (p.getY(i) - 1.35) / 3.1); }
  const body = sh(new THREE.Mesh(bg, [bodyM, bodyM])); g.add(body);
  // roof
  const roof = box(L - 2.6, 0.22, 2.7, roofM, (L + 2.2) / 2, 4.55, 0); g.add(roof);
  for (const x of [12.5, 14.6, 16.4]) { const f = cyl(0.62, 0.62, 0.18, darkM, 20); f.position.set(x, 4.7, 0); g.add(f); const grill = cyl(0.56, 0.56, 0.02, new THREE.MeshStandardMaterial({ color: 0x0c0c0c }), 20); grill.position.set(x, 4.8, 0); g.add(grill); }
  const ex = cyl(0.2, 0.22, 0.5, darkM, 12); ex.position.set(9.5, 4.85, 0.5); g.add(ex);
  const hl = []; const glare = [];
  if (front) {
    // red front lower panel + yellow stripe
    const fr = new THREE.Mesh(new THREE.PlaneGeometry(2.95, 1.1), redM); fr.position.set(0.28, 1.95, 0); fr.rotation.y = -Math.PI / 2; g.add(fr);
    const ys = new THREE.Mesh(new THREE.PlaneGeometry(2.95, 0.18), yelM); ys.position.set(0.27, 2.36, 0); ys.rotation.y = -Math.PI / 2; g.add(ys);
    // windscreens on the slope
    const a = Math.atan2(3.92 - 2.62, 0.98 - 0.5); const ws = Math.hypot(3.92 - 2.62, 0.98 - 0.5) * 0.82;
    for (const z of [-0.72, 0.72]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.25, ws), glassM()); w.position.set(0.74 - 0.05, 3.27, z); w.rotation.set(0, -Math.PI / 2, 0); w.rotateX(-(Math.PI / 2 - a)); g.add(w); }
    const mid = box(0.06, ws, 0.14, bodyM, 0.7, 3.27, 0); mid.rotation.z = -(Math.PI / 2 - a); g.add(mid);
    // headlights: top center + two lower
    const lensM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d8, emissiveIntensity: 3.0, roughness: 0.1 });
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), lensM); top.position.set(1.2, 4.12, 0); top.rotation.y = -Math.PI / 2; top.rotation.x = 0; g.add(top);
    const th = cyl(0.25, 0.25, 0.16, darkM, 20); th.rotation.z = Math.PI / 2; th.position.set(1.28, 4.12, 0); g.add(th);
    hl.push(top); glare.push(V(1.12, 4.12, 0));
    for (const z of [-1.05, 1.05]) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.12, 20), lensM); l.position.set(0.26, 2.05, z); l.rotation.y = -Math.PI / 2; g.add(l); hl.push(l); glare.push(V(0.2, 2.05, z));
      const r2 = new THREE.Mesh(new THREE.CircleGeometry(0.08, 16), new THREE.MeshStandardMaterial({ color: 0x501010, emissive: 0xff2010, emissiveIntensity: 0.2 })); r2.position.set(0.26, 1.7, z); r2.rotation.y = -Math.PI / 2; g.add(r2); }
    // number plate
    const nt = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#e8e4d8'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.font = '800 84px Mont, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(num, w / 2, h / 2 + 4); });
    const np = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.22), new THREE.MeshStandardMaterial({ map: nt, roughness: 0.5 })); np.position.set(0.26, 2.15, 0); np.rotation.y = -Math.PI / 2; g.add(np);
    // horn
    const horn = cyl(0.06, 0.12, 0.45, steelM, 10); horn.rotation.z = Math.PI / 2; horn.position.set(2.0, 4.65, 0.6); g.add(horn);
  }
  // side windows & louvers & handrails
  const louT = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#26382a'; c.fillRect(0, 0, w, h); for (let x = 6; x < w; x += 9) { c.fillStyle = '#121c14'; c.fillRect(x, 8, 5, h - 16); } c.strokeStyle = '#1a261c'; c.lineWidth = 6; for (let x = 0; x < w; x += 128) c.strokeRect(x + 3, 3, 122, h - 6); });
  const louM = new THREE.MeshStandardMaterial({ map: louT, roughness: 0.7, metalness: 0.3 });
  for (const sd of [-1, 1]) {
    const z = sd * 1.52;
    if (front) { const w1 = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.75), glassM()); w1.position.set(1.95, 3.45, z); w1.rotation.y = sd > 0 ? 0 : Math.PI; g.add(w1); const w2 = w1.clone(); w2.position.x = 3.0; g.add(w2);
      const door = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.9), new THREE.MeshStandardMaterial({ color: 0x2c4a32, roughness: 0.6 })); door.position.set(4.0, 2.55, z + sd * 0.003); door.rotation.y = sd > 0 ? 0 : Math.PI; g.add(door); }
    const lv = new THREE.Mesh(new THREE.PlaneGeometry(L - 7, 0.9), louM); lv.position.set((L + 5.5) / 2, 3.65, z); lv.rotation.y = sd > 0 ? 0 : Math.PI; g.add(lv);
    const hr = cyl(0.025, 0.025, L - 1.2, new THREE.MeshStandardMaterial({ color: 0xe8d040, roughness: 0.4 }), 6); hr.rotation.z = Math.PI / 2; hr.position.set(L / 2, 1.55, sd * 1.6); g.add(hr);
    for (let x = 1.2; x < L - 0.5; x += 2.6) { const st = cyl(0.02, 0.02, 0.25, steelM, 6); st.position.set(x, 1.45, sd * 1.6); g.add(st); }
    const lad = box(0.4, 0.04, 0.3, steelM, 3.9, 0.95, sd * 1.55); g.add(lad); const lad2 = lad.clone(); lad2.position.y = 0.6; g.add(lad2);
  }
  // fuel tank, bogies, front beam, coupler, snow plough
  g.add(box(6.0, 0.55, 2.5, new THREE.MeshStandardMaterial({ map: grime('#2a2a2a', 14, { rust: 0.2 }), roughness: 0.6, metalness: 0.4 }), 9, 0.78, 0));
  const bogies = [bogie(3, 1.85, 0.525), bogie(3, 1.85, 0.525)]; bogies[0].position.x = 4.0; bogies[1].position.x = L - 4.0; g.add(...bogies);
  if (front) {
    g.add(box(0.4, 0.55, 3.0, redM, 0.15, 1.1, 0));
    const cp = box(0.6, 0.25, 0.3, steelM, -0.15, 1.05, 0); g.add(cp);
    const pt = canvasTex(512, 128, (c, w, h) => { for (let i = -2; i < 14; i++) { c.fillStyle = i % 2 ? '#f0c020' : '#151515'; c.beginPath(); c.moveTo(i * 48, 0); c.lineTo(i * 48 + 48, 0); c.lineTo(i * 48 + 48 + 64, h); c.lineTo(i * 48 + 64, h); c.fill(); } });
    const pm = new THREE.MeshStandardMaterial({ map: pt, roughness: 0.6, metalness: 0.3 });
    for (const sd of [-1, 1]) { const p = box(0.05, 0.62, 1.7, pm, 0.05, 0.5, sd * 0.78); p.rotation.y = sd * 0.42; p.position.x = -0.1 + 0.3; g.add(p); }
  } else { g.add(box(0.4, 0.55, 3.0, darkM, 0.15, 1.1, 0)); }
  g.userData = { L, bogies, lights: hl, glare }; return g;
}
export function makeGondola(seed = 1, graffiti = null) {
  const g = new THREE.Group(); const L = 13.9; const r = rng(seed);
  const cols = ['#6e3424', '#5a2e22', '#3e4a3a', '#6a4a2a', '#4a3a36'];
  const base = cols[seed % cols.length];
  const sideT = grime(base, 30 + seed, { rust: 1.2, streak: 1.5, w: 1024, h: 256, extra: (c, w, h, rr) => {
    c.fillStyle = 'rgba(240,240,230,0.85)'; c.font = '800 44px Mont, sans-serif'; c.textBaseline = 'top'; c.fillText(String(60000000 + Math.floor(rr() * 9999999)), 40, 30); c.font = '800 28px Mont, sans-serif'; c.fillText('69,5 т   88 м³', 40, 82);
    if (graffiti) { c.save(); c.translate(w * 0.6, h * 0.55); c.rotate(-0.05); c.font = '800 92px Mont, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.lineWidth = 26; c.strokeStyle = '#151515'; c.strokeText(graffiti, 0, 0); c.lineWidth = 12; c.strokeStyle = '#ffffff'; c.strokeText(graffiti, 0, 0);
      const gr = c.createLinearGradient(-280, -50, 280, 50); gr.addColorStop(0, '#ffd21f'); gr.addColorStop(0.5, '#ff5a2a'); gr.addColorStop(1, '#ff2a6a'); c.fillStyle = gr; c.fillText(graffiti, 0, 0);
      for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(255,90,40,0.5)'; c.fillRect(-300 + rr() * 600, 40 + rr() * 30, 3, 10 + rr() * 30); } c.restore(); } } });
  const sideM = new THREE.MeshStandardMaterial({ map: sideT, roughness: 0.75, metalness: 0.35 });
  const plainM = new THREE.MeshStandardMaterial({ map: grime(base, 50 + seed, { rust: 1 }), roughness: 0.8, metalness: 0.3 });
  g.add(box(L - 0.4, 0.3, 2.9, darkM, L / 2, 1.15, 0));
  for (const sd of [-1, 1]) { const sdM = box(L - 0.5, 2.1, 0.08, [plainM, plainM, plainM, plainM, sd > 0 ? sideM : plainM, sd < 0 ? sideM : plainM], L / 2, 2.35, sd * 1.5); g.add(sdM);
    for (let i = 0; i <= 10; i++) { const st = box(0.13, 2.15, 0.1, plainM, 0.4 + i * (L - 0.8) / 10, 2.35, sd * 1.56); g.add(st); }
    g.add(box(L - 0.4, 0.12, 0.16, plainM, L / 2, 3.42, sd * 1.54)); g.add(box(L - 0.4, 0.14, 0.16, plainM, L / 2, 1.33, sd * 1.56)); }
  for (const x of [0.28, L - 0.28]) g.add(box(0.08, 2.1, 3.0, plainM, x, 2.35, 0));
  // coal load
  const cg = new THREE.PlaneGeometry(L - 0.7, 2.9, 40, 10); cg.rotateX(-Math.PI / 2); { const p = cg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const e = Math.min(1, (L / 2 - 0.35 - Math.abs(x)) / 1.2, (1.45 - Math.abs(z)) / 0.6); p.setY(i, e * (0.35 + 0.1 * Math.sin(x * 1.7 + seed) + (r() - 0.5) * 0.12)); } cg.computeVertexNormals(); }
  const coal = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0x1c1b1a, roughness: 0.6, metalness: 0.2, flatShading: true })); coal.position.set(L / 2, 3.05, 0); coal.receiveShadow = true; g.add(coal);
  const bogies = [bogie(2, 1.85, 0.475), bogie(2, 1.85, 0.475)]; bogies[0].position.x = 2.0; bogies[1].position.x = L - 2.0; g.add(...bogies);
  g.add(box(0.5, 0.2, 0.28, steelM, -0.1, 1.05, 0));
  g.userData = { L, bogies }; return g;
}
export function makeTank(seed = 1) {
  const g = new THREE.Group(); const L = 12.0;
  const tM = new THREE.MeshStandardMaterial({ map: grime('#1d1d1d', 70 + seed, { rust: 0.4, streak: 2, w: 1024, h: 256, extra: (c, w, h) => { c.fillStyle = 'rgba(230,230,220,0.8)'; c.font = '800 40px Mont, sans-serif'; c.fillText('НЕФТЬ', w * 0.45, h * 0.55); } }), roughness: 0.45, metalness: 0.5 });
  g.add(box(L - 0.4, 0.3, 2.6, darkM, L / 2, 1.15, 0));
  const c = sh(new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, L - 1.4, 32, 1, false), tM)); c.rotation.z = Math.PI / 2; c.position.set(L / 2, 2.75, 0); g.add(c);
  for (const sd of [-1, 1]) { const e = sh(new THREE.Mesh(new THREE.SphereGeometry(1.45, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), tM)); e.scale.set(1, 0.35, 1); e.rotation.z = -sd * Math.PI / 2; e.position.set(L / 2 + sd * (L - 1.4) / 2, 2.75, 0); g.add(e); }
  const dome = cyl(0.45, 0.5, 0.45, tM, 20); dome.position.set(L / 2, 4.3, 0); g.add(dome);
  for (const sd of [-1, 1]) { const b = box(0.06, 0.06, 2.9, steelM, L / 2 + sd * 2.5, 4.1, 0); b.rotation.x = 0; g.add(b); }
  const bogies = [bogie(2, 1.85, 0.475), bogie(2, 1.85, 0.475)]; bogies[0].position.x = 2.0; bogies[1].position.x = L - 2.0; g.add(...bogies);
  g.add(box(0.5, 0.2, 0.28, steelM, -0.1, 1.05, 0));
  g.userData = { L, bogies }; return g;
}
// full train: returns { group, place(frontX, dist) } — front of the locomotive at frontX, moving to -x
export function makeTrain({ wagons = 14, graffitiAt = 3, graffiti = 'ПОДПИШИСЬ' } = {}) {
  const group = new THREE.Group(); const cars = []; let x = 0; const GAP = 0.9;
  const l1 = makeLoco('ТЭ-2157', true); cars.push(l1);
  const l2 = makeLoco('ТЭ-2157', false); cars.push(l2);
  for (let i = 0; i < wagons; i++) cars.push(i % 5 === 4 ? makeTank(i) : makeGondola(i + 1, i === graffitiAt ? graffiti : null));
  for (const c of cars) { c.position.x = x; x += c.userData.L + GAP; group.add(c); }
  const length = x - GAP;
  const lights = l1.userData.lights, glare = l1.userData.glare;
  group.position.y = RT;
  const place = (frontX, dist) => { group.position.x = frontX; for (const c of cars) for (const b of c.userData.bogies) for (const w of b.userData.wheels) w.rotation.z = dist / b.userData.wr; };
  return { group, cars, length, lights, glare, loco: l1, place, wagonX: (i) => cars[i + 2].position.x };
}

// ---------- the car: compact sedan (local: forward +x, left side -z, y=0 at ground) ----------
const XW = 1.32, WR = 0.31;
function beltTop(x) { if (x > 1.05) return lerp(0.95, 0.8, Math.pow((x - 1.05) / 1.1, 1.3)); if (x < -1.5) return lerp(0.95, 0.9, (-1.5 - x) / 0.65); return 0.95; }
function sill(x) { let y = 0.13; for (const xw of [XW, -XW]) { const d = Math.abs(x - xw); if (d < 0.4) y = Math.max(y, WR + Math.sqrt(0.4 * 0.4 - d * d) * 0.95); } return y; }
function profileShape(x0, x1, n = 40) { const s = new THREE.Shape(); for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); i ? s.lineTo(x, beltTop(x)) : s.moveTo(x, beltTop(x)); } for (let i = n; i >= 0; i--) { const x = lerp(x0, x1, i / n); s.lineTo(x, sill(x)); } s.closePath(); return s; }
function extrudeZ(shape, z0, z1, bevel = 0) { const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0 - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, z0 + bevel); return g; }

export function makeCar({ color = '#8c1d1d' } = {}) {
  const root = new THREE.Group(); const g = new THREE.Group(); root.add(g); // g — shakes/crushes; root — placed in world
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.55 });
  const plastic = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.15, metalness: 1 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x26343c, roughness: 0.03, metalness: 0.85, transparent: true, opacity: 0.74, depthWrite: false, envMapIntensity: 1.4 });
  const inner = new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.9 });
  const seatM = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#3a3634'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 24) { c.fillStyle = '#2c2826'; c.fillRect(0, y, w, 6); } }), roughness: 0.95 });
  const crushables = [];
  const add = (geo, mat, parent = g) => { const m = sh(new THREE.Mesh(geo, mat)); parent.add(m); if (mat === paint) crushables.push(m); return m; };
  // front and rear blocks (full width), middle side panels
  add(extrudeZ(profileShape(1.0, 2.15), -0.86, 0.86, 0.06), paint);
  add(extrudeZ(profileShape(-2.15, -1.0), -0.86, 0.86, 0.06), paint);
  add(extrudeZ(profileShape(-1.02, 1.02), 0.79, 0.86, 0.0), paint);            // right side
  add(extrudeZ(profileShape(-1.02, -0.01), -0.86, -0.79, 0.0), paint);         // left rear door
  // floor & interior
  add(new THREE.BoxGeometry(2.1, 0.08, 1.6), inner).position.set(0, 0.14, 0);   // низкий пол — ноги сидящего не торчат из-под кузова
  add(new THREE.BoxGeometry(0.32, 0.26, 1.58), inner).position.set(0.92, 0.82, 0);   // dashboard
  const dashT = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#121212'; c.fillRect(0, 0, w, h); for (const x of [90, 200]) { c.strokeStyle = '#ddd'; c.lineWidth = 4; c.beginPath(); c.arc(x, 64, 46, 0, 7); c.stroke(); for (let k = 0; k < 9; k++) { const a = Math.PI * 0.8 + k / 8 * Math.PI * 1.4; c.beginPath(); c.moveTo(x + Math.cos(a) * 38, 64 + Math.sin(a) * 38); c.lineTo(x + Math.cos(a) * 46, 64 + Math.sin(a) * 46); c.stroke(); } c.strokeStyle = '#ff4020'; c.beginPath(); c.moveTo(x, 64); c.lineTo(x - 30, 80); c.stroke(); } });
  const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.11), new THREE.MeshStandardMaterial({ map: dashT, emissive: 0xffffff, emissiveMap: dashT, emissiveIntensity: 0.25, roughness: 0.4 })); dash.position.set(0.755, 0.88, -0.38); dash.rotation.y = -Math.PI / 2; g.add(dash);
  // warning lamps (battery / check engine) — flicker while cranking
  const warn = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.03), new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff2a10, emissiveIntensity: 0 })); warn.position.set(0.754, 0.86, -0.38); warn.rotation.y = -Math.PI / 2; g.add(warn);
  for (const z of [-0.38, 0.38]) { add(new THREE.BoxGeometry(0.52, 0.12, 0.5), seatM).position.set(0.15, 0.44, z); const b = add(new THREE.BoxGeometry(0.12, 0.66, 0.5), seatM); b.position.set(-0.18, 0.8, z); b.rotation.z = 0.2; const hr = add(new THREE.BoxGeometry(0.1, 0.16, 0.26), seatM); hr.position.set(-0.28, 1.2, z); hr.rotation.z = 0.2; }
  add(new THREE.BoxGeometry(0.5, 0.14, 1.5), seatM).position.set(-0.95, 0.5, 0); { const b = add(new THREE.BoxGeometry(0.12, 0.6, 1.5), seatM); b.position.set(-1.22, 0.84, 0); b.rotation.z = 0.25; }
  // steering wheel + column + ignition key
  const wheelG = new THREE.Group(); wheelG.position.set(0.66, 0.86, -0.38); wheelG.rotation.z = -0.45; g.add(wheelG);
  { const t = sh(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.018, 8, 28), plastic)); t.rotation.y = Math.PI / 2; wheelG.add(t); const sp = sh(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.34), plastic)); wheelG.add(sp); const hub = cyl(0.05, 0.05, 0.05, plastic, 12); hub.rotation.z = Math.PI / 2; wheelG.add(hub); }
  const col = cyl(0.035, 0.045, 0.32, plastic, 10); col.rotation.z = Math.PI / 2 - 0.45; col.position.set(0.79, 0.8, -0.38); g.add(col);
  const shroud = sh(new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.1, 0.13, 2, 0.025), new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.55 }))); shroud.position.set(0.79, 0.79, -0.38); shroud.rotation.z = -0.25; g.add(shroud);
  const ign = cyl(0.016, 0.019, 0.02, chrome, 16); ign.rotation.z = Math.PI / 2; ign.position.set(0.69, 0.79, -0.318); g.add(ign);
  const ignFace = new THREE.Mesh(new THREE.CircleGeometry(0.013, 16), new THREE.MeshStandardMaterial({ color: 0x8a8a8a, roughness: 0.3, metalness: 1 })); ignFace.rotation.y = -Math.PI / 2; ignFace.position.set(0.679, 0.79, -0.318); g.add(ignFace);
  const key = new THREE.Group(); key.position.set(0.678, 0.79, -0.318); g.add(key);
  { const head = sh(new THREE.Mesh(new RoundedBoxGeometry(0.036, 0.03, 0.009, 2, 0.004), plastic)); head.position.set(-0.02, 0, 0); key.add(head);
    const ring = sh(new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0022, 6, 18), chrome)); ring.position.set(-0.04, -0.008, 0); key.add(ring);
    const sw = new THREE.Group(); sw.position.set(-0.04, -0.02, 0); key.add(sw);
    const fob = sh(new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.046, 0.012, 2, 0.006), new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.45 }))); fob.position.set(-0.004, -0.03, 0.004); sw.add(fob);
    const k2 = sh(new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.045, 0.002), chrome)); k2.position.set(0.008, -0.03, -0.006); k2.rotation.z = 0.25; sw.add(k2);
    const k2h = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14), chrome)); k2h.rotation.x = Math.PI / 2; k2h.position.set(0.003, -0.008, -0.006); sw.add(k2h);
    key.userData.swing = sw; }
  // greenhouse: roof, windshield, rear glass, side windows, pillars
  add(new RoundedBoxGeometry(1.32, 0.06, 1.46, 2, 0.025), paint).position.set(-0.26, 1.42, 0);
  const slope = (x0, y0, x1, y1, w, mat, zc = 0) => { const L = Math.hypot(x1 - x0, y1 - y0); const m = add(new THREE.BoxGeometry(L, 0.012, w), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, zc); m.rotation.z = Math.atan2(y1 - y0, x1 - x0); return m; };
  const wsh = slope(1.06, 0.95, 0.38, 1.41, 1.42, glass); wsh.castShadow = false;
  const rg = slope(-0.9, 1.41, -1.5, 0.96, 1.4, glass); rg.castShadow = false;
  for (const z of [-0.73, 0.73]) { slope(1.06, 0.95, 0.38, 1.41, 0.06, paint, z); slope(-0.9, 1.41, -1.5, 0.96, 0.08, paint, z); }
  const winShape = (x0, x1) => { const s = new THREE.Shape(); const top = (x) => (x > 0.38 ? lerp(1.39, 0.97, (x - 0.38) / 0.66) : x < -0.9 ? lerp(1.39, 0.97, (-0.9 - x) / 0.56) : 1.39); const n = 12; s.moveTo(x0, 0.97); for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); s.lineTo(x, Math.max(0.97, top(x))); } s.lineTo(x1, 0.97); s.closePath(); return s; };
  const winR = add(extrudeZ(winShape(-1.44, 1.0), 0.72, 0.735), glass); winR.castShadow = false;
  const winLR = add(extrudeZ(winShape(-1.44, -0.04), -0.735, -0.72), glass); winLR.castShadow = false;
  for (const z of [-0.74, 0.74]) add(new THREE.BoxGeometry(0.07, 0.44, 0.03), paint).position.set(-0.02, 1.18, z);   // B pillars
  // front left door (pivot at hinge, x = 1.0, z = -0.86)
  const door = new THREE.Group(); door.position.set(1.0, 0, -0.86); g.add(door);
  { const dg = extrudeZ(profileShape(0.0, 0.99), 0.0, 0.07); dg.translate(-1.0, 0, 0); add(dg, paint, door);
    const ws = extrudeZ(winShape(0.0, 0.98), 0.12, 0.135); ws.translate(-1.0, 0, 0); const w = add(ws, glass, door); w.castShadow = false;
    const frame = add(new THREE.BoxGeometry(0.98, 0.03, 0.03), paint, door); frame.position.set(-0.5, 1.39, 0.13);
    const hnd = add(new THREE.BoxGeometry(0.14, 0.03, 0.03), chrome, door); hnd.position.set(-0.82, 0.86, -0.01);
    const inn = add(new THREE.BoxGeometry(0.95, 0.5, 0.03), inner, door); inn.position.set(-0.5, 0.65, 0.085);
    const mir = add(new RoundedBoxGeometry(0.1, 0.09, 0.16, 2, 0.02), paint, door); mir.position.set(-0.08, 1.02, -0.06); }
  { const mir = add(new RoundedBoxGeometry(0.1, 0.09, 0.16, 2, 0.02), paint); mir.position.set(0.92, 1.02, 0.92); }
  // lights, grille, bumpers, plates
  const hlM = new THREE.MeshStandardMaterial({ color: 0xeeeeee, emissive: 0xfff6e0, emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.3 });
  const tlM = new THREE.MeshStandardMaterial({ color: 0x701010, emissive: 0xff2010, emissiveIntensity: 0.25, roughness: 0.2 });
  for (const z of [-0.6, 0.6]) { add(new RoundedBoxGeometry(0.06, 0.12, 0.3, 2, 0.02), hlM).position.set(2.14, 0.73, z); add(new RoundedBoxGeometry(0.06, 0.12, 0.32, 2, 0.02), tlM).position.set(-2.14, 0.8, z); }
  add(new RoundedBoxGeometry(0.06, 0.14, 0.8, 2, 0.02), plastic).position.set(2.15, 0.62, 0);
  add(new RoundedBoxGeometry(0.16, 0.16, 1.76, 2, 0.05), plastic).position.set(2.18, 0.4, 0);
  add(new RoundedBoxGeometry(0.16, 0.16, 1.76, 2, 0.05), plastic).position.set(-2.18, 0.42, 0);
  const plT = canvasTex(256, 56, (c, w, h) => { c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#111'; c.lineWidth = 3; c.strokeRect(2, 2, w - 4, h - 4); c.fillStyle = '#111'; c.font = '800 34px Mont, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('В 517 КС', w * 0.45, h / 2 + 2); });
  for (const sx of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.11), new THREE.MeshStandardMaterial({ map: plT, roughness: 0.5 })); p.position.set(sx * 2.27, 0.42, 0); p.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2; g.add(p); }
  // wheels
  const wheels = [];
  const tyreG = new THREE.CylinderGeometry(WR, WR, 0.2, 28); tyreG.rotateX(Math.PI / 2); const rimG = new THREE.CylinderGeometry(0.19, 0.19, 0.205, 20); rimG.rotateX(Math.PI / 2);
  const tyreM = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.9 });
  for (const x of [XW, -XW]) for (const z of [-0.76, 0.76]) { const w = new THREE.Group(); w.position.set(x, WR, z); g.add(w); w.add(sh(new THREE.Mesh(tyreG, tyreM))); w.add(sh(new THREE.Mesh(rimG, chrome))); wheels.push(w); }
  // crush: dents on the left side (train side) — deform paint meshes in local space
  for (const m of crushables) { m.geometry = m.geometry.clone(); m.userData.p0 = m.geometry.attributes.position.array.slice(); }
  const r = rng(9); const dents = Array.from({ length: 7 }, () => [lerp(-1.6, 1.8, r()), lerp(0.4, 1.3, r()), 0.15 + r() * 0.25]);
  let crushK = -1;
  const setCrush = (k) => { if (Math.abs(k - crushK) < 1e-3) return; crushK = k; const wp = V(0, 0, 0), lp = V(0, 0, 0);
    for (const m of crushables) { const a = m.geometry.attributes.position, p0 = m.userData.p0; m.updateMatrix(); const M = new THREE.Matrix4().copy(m.matrix); const Mi = M.clone().invert(); let par = m.parent; const PM = new THREE.Matrix4(); if (par !== g) { par.updateMatrix(); PM.copy(par.matrix); M.premultiply(PM); Mi.copy(M).invert(); }
      for (let i = 0; i < a.count; i++) { lp.set(p0[i * 3], p0[i * 3 + 1], p0[i * 3 + 2]); wp.copy(lp).applyMatrix4(M);
        let dz = 0, dy = 0; const side = clamp((-wp.z + 0.2) / 1.0); dz += k * 0.32 * side * (0.6 + 0.4 * Math.sin(wp.x * 2.3)); for (const [dx, dyc, rr] of dents) { const d = Math.hypot(wp.x - dx, wp.y - dyc) / (rr * 2.2); if (d < 1) dz += k * rr * 0.8 * (1 - d * d) * side; }
        if (wp.y > 1.2) { dy -= k * 0.22 * (0.5 + 0.5 * Math.sin(wp.x * 3 + wp.z * 2)); dz += k * 0.12; }
        wp.z += dz; wp.y += dy; wp.applyMatrix4(Mi); a.setXYZ(i, wp.x, wp.y, wp.z); }
      a.needsUpdate = true; m.geometry.computeVertexNormals(); }
    glass.opacity = k > 0.5 ? 0.0 : 0.62; };
  root.userData = { g, door, key, wheels, warn, glassMat: glass, setCrush, wheelG, paint };
  return root;
}
