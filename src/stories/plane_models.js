// Models for «Тест новых самолётов»: airliner (livery texture, wings, engines with cutaway nacelle + spinning fan), pneumatic
// bird-strike cannon (cutaway barrel, air tank, gauge), plucked chicken carcass, splat decal, gull, airfield props (hangar, tower,
// windsock, crates «КУРЫ» / «ПОДПИШИСЬ», cones, control box with a big red button).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ---------- plane geometry constants (plane local frame: nose +x, up +y, ground y = 0) ----------
export const PL = { L: 20, R: 1.4, FY: 3.4, NOSE: 3.2, TAIL: 6.5, EX: 0.5, EY: 1.37, EZ: 4.2, FAN: 1.0 };
const nx0 = () => PL.L / 2 - PL.NOSE, tx0 = () => -PL.L / 2 + PL.TAIL;
export function fusR(x) { const { L, R } = PL; if (x > nx0()) { const u = clamp((x - nx0()) / PL.NOSE); return R * Math.sqrt(Math.max(0, 1 - Math.pow(u, 2.2))); }
  if (x < tx0()) { const u = clamp((tx0() - x) / PL.TAIL); return R * (1 - 0.86 * Math.pow(u, 1.5)); } return R; }
export function fusC(x) { const { R } = PL; if (x > nx0()) { const u = clamp((x - nx0()) / PL.NOSE); return -0.15 * u * u; } if (x < tx0()) { const u = clamp((tx0() - x) / PL.TAIL); return R * 0.72 * Math.pow(u, 1.6); } return 0; }
// surface point / normal on the fuselage in the plane frame for a cross-section angle a (0 = top, PI/2 = +z side)
export function fusPoint(x, a) { const r = fusR(x), c = fusC(x); return V3(x, PL.FY + c + r * 1.05 * Math.cos(a), r * Math.sin(a)); }
export function fusNormal(x, a) { const e = 0.02; const p = fusPoint(x, a), px = fusPoint(x + e, a), pa = fusPoint(x, a + e); const n = px.sub(p).cross(pa.sub(p)).normalize(); if (n.dot(p.clone().sub(V3(x, PL.FY + fusC(x), 0))) < 0) n.negate(); return n; }
// wing: leading / trailing edge x and mid height for a span position z (> 0)
export const wingLE = (z) => 2.2 - (z - 1.26) / 8.74 * 5.2, wingTE = (z) => -2.6 - (z - 1.26) / 8.74 * 2.0, wingY = (z) => PL.FY - 0.703 + z * 0.07;

// ---------- textures ----------
function liveryTex(o) { // u along the fuselage (tail→nose), v around (0 top, .25 +z side, .5 bottom, .75 -z side); flipY = false
  const W = 2048, H = 1024; const t = canvasTex(W, H, (g) => {
    g.fillStyle = '#f6f7f9'; g.fillRect(0, 0, W, H); const r = rng(o.seed || 3);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(120,130,150,${r() * 0.05})`; g.fillRect(r() * W, r() * H, 20 + r() * 80, 2); }
    g.fillStyle = '#d4d9e0'; g.fillRect(0, H * 0.36, W, H * 0.28); // belly
    for (const [v0, v1, c] of [[0.285, 0.315, o.stripe], [0.322, 0.334, o.stripe2], [0.685, 0.715, o.stripe], [0.666, 0.678, o.stripe2]]) { g.fillStyle = c; g.fillRect(0, H * v0, W, H * (v1 - v0)); }
    for (let x = 0; x < W; x += W / 20) { g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(x, 0, 2, H); }
    const U = (x) => (x + PL.L / 2) / PL.L * W;
    for (const vS of [0.205, 0.795]) { // passenger windows
      for (let x = -6.2; x < 6.6; x += 0.62) { if (Math.abs(x - 6.6) < 0.4) continue; g.fillStyle = '#1c2a3e'; g.beginPath(); g.roundRect(U(x) - 9, H * vS - 13, 18, 26, 8); g.fill(); g.fillStyle = 'rgba(160,200,255,0.5)'; g.fillRect(U(x) - 5, H * vS - 9, 4, 8); }
      for (const dx of [7.0, -6.9]) { g.strokeStyle = '#9aa4b2'; g.lineWidth = 3; g.beginPath(); g.roundRect(U(dx) - 22, H * vS - 34, 44, 120, 10); g.stroke(); }
    }
    // cockpit windscreen: a rounded dark visor per side, thin white pillars
    g.fillStyle = '#18263c';
    for (const sd of [1, -1]) { const v = (a) => (sd > 0 ? a : 1 - a);
      g.beginPath(); g.moveTo(U(8.5), H * v(0.185)); g.quadraticCurveTo(U(8.6), H * v(0.13), U(9.05), H * v(0.1)); g.lineTo(U(9.43), H * v(0.02)); g.lineTo(U(9.5), H * v(0.02)); g.quadraticCurveTo(U(9.55), H * v(0.14), U(9.2), H * v(0.19)); g.closePath(); g.fill();
      g.strokeStyle = '#f6f7f9'; g.lineWidth = 5; for (const x of [9.0, 9.3]) { g.beginPath(); g.moveTo(U(x), H * v(0.0)); g.lineTo(U(x), H * v(0.22)); g.stroke(); } }
    // titles: +z side upright, -z side rotated 180°
    for (const s of [1, -1]) { g.save(); g.translate(U(0.3), H * (s > 0 ? 0.135 : 0.865)); if (s < 0) g.rotate(Math.PI); g.font = '800 70px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = o.stripe; g.fillText(o.name, 0, 0); g.restore();
      g.save(); g.translate(U(-7.6), H * (s > 0 ? 0.25 : 0.75)); if (s < 0) g.rotate(Math.PI); g.font = '800 26px Mont'; g.fillStyle = '#555'; g.textAlign = 'center'; g.fillText(o.reg || 'RA-2026', 0, 0); g.restore(); }
  });
  t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
const logoTex = (o) => canvasTex(512, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = o.stripe; g.beginPath(); g.arc(256, 256, 230, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(256, 256, 190, 0, 7); g.fill();
  g.fillStyle = o.stripe2; g.save(); g.translate(256, 256); g.rotate(-0.5); g.beginPath(); g.moveTo(-150, 30); g.quadraticCurveTo(0, -60, 150, -20); g.lineTo(160, 10); g.quadraticCurveTo(0, -20, -150, 60); g.closePath(); g.fill(); g.restore();
  g.fillStyle = o.stripe; g.font = '800 150px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.letter || 'Д', 256, 300); });
export const splatTex = (seed = 1, col = [242, 196, 170]) => canvasTex(256, 256, (g, w, h) => { const r = rng(seed); g.clearRect(0, 0, w, h); const C = (a) => `rgba(${col[0]},${col[1]},${col[2]},${a})`;
  g.fillStyle = C(0.95); g.beginPath(); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, q = 70 + (i % 2 ? r() * 35 : -r() * 20); g.lineTo(128 + Math.cos(a) * q, 128 + Math.sin(a) * q); } g.closePath(); g.fill();
  for (let i = 0; i < 14; i++) { const a = r() * 6.283, d = 95 + r() * 30, rr = 5 + r() * 12; g.beginPath(); g.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, rr, 0, 7); g.fill(); g.lineWidth = rr; g.strokeStyle = C(0.9); g.beginPath(); g.moveTo(128 + Math.cos(a) * 60, 128 + Math.sin(a) * 60); g.lineTo(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,0.85)'; for (let i = 0; i < 9; i++) { g.save(); g.translate(128 + (r() - 0.5) * 110, 128 + (r() - 0.5) * 110); g.rotate(r() * 6); g.beginPath(); g.ellipse(0, 0, 18, 5, 0, 0, 7); g.fill(); g.restore(); }
  g.fillStyle = 'rgba(190,80,70,0.55)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(128 + (r() - 0.5) * 80, 128 + (r() - 0.5) * 80, 6 + r() * 10, 0, 7); g.fill(); } });

// ---------- engine ----------
function makeEngine(o, cut) {
  const g = new THREE.Group(); const shellM = sm(o.nacelle ?? 0xdfe3e8, { roughness: 0.4, metalness: 0.25, side: THREE.DoubleSide }); const inM = sm(0x4a4e56, { roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide });
  const lipM = metal(0xd0d6de, 0.2); const cutM = sm(0xff8a3a, { roughness: 0.6, side: THREE.DoubleSide });
  const prof = [[0.64, 0.35], [0.7, 1.45], [0.74, 1.6], [0.8, 1.64], [0.86, 1.5], [0.88, 0.8], [0.82, -0.3], [0.62, -1.5]].map(([r, y]) => new THREE.Vector2(r, y));
  const mk = (p0, pl, mat) => { const m = new THREE.Mesh(new THREE.LatheGeometry(prof, 48, p0, pl), mat); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const full = mk(0, Math.PI * 2, shellM); const half = mk(Math.PI / 2, Math.PI, shellM); half.visible = false;
  // inner lining (darker) — just inside the shell
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.69, 0.66, 1.1, 40, 1, true, Math.PI / 2, Math.PI), inM); inner.position.y = 0.95; g.add(inner); inner.visible = false;
  // cut faces (orange section) on the z = 0 plane at x = ±r
  const cutGeo = (() => { const sh = new THREE.Shape(prof.map((v) => new THREE.Vector2(v.x, v.y))); return new THREE.ShapeGeometry(sh); })();
  const cuts = new THREE.Group(); for (const s of [1, -1]) { const m = new THREE.Mesh(cutGeo, cutM); m.scale.x = s; cuts.add(m); } cuts.visible = false; g.add(cuts);
  // core: compressor / combustion / turbine (cutaway: half cylinders + stripe texture)
  const coreT = canvasTex(128, 512, (c, w, h) => { const cols = ['#9aa4b0', '#7d8794', '#b8c0ca', '#ff9a3a', '#ffcc4a']; for (let i = 0; i < 64; i++) { c.fillStyle = i > 34 && i < 44 ? cols[3 + (i % 2)] : cols[i % 3]; c.fillRect(0, i * 8, w, 8); } c.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 64; i++) c.fillRect(0, i * 8, w, 1); });
  const coreM = new THREE.MeshStandardMaterial({ map: coreT, roughness: 0.5, metalness: 0.3, emissive: 0x000000 });
  const coreFull = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.33, 2.0, 32), coreM); coreFull.position.y = -0.55; g.add(coreFull);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.7, 24), inM); cone.rotation.x = Math.PI; cone.position.y = -1.85; g.add(cone);
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.35, 32, 1, true, Math.PI / 2, Math.PI), new THREE.MeshBasicMaterial({ color: 0xff7a2a, toneMapped: false, side: THREE.DoubleSide })); glow.position.y = -0.5; glow.visible = false; g.add(glow);
  // fan
  const fan = new THREE.Group(); fan.position.y = PL.FAN - 0.05; g.add(fan);
  const bl = []; for (let i = 0; i < 22; i++) { const b = new THREE.BoxGeometry(0.11, 0.02, 0.5); b.translate(0, 0, 0.42); b.rotateZ(0.55); b.rotateY(i / 22 * Math.PI * 2); bl.push(b); }
  const bladesM = metal(0x8c939c, 0.3); const blades = new THREE.Mesh(mergeGeometries(bl), bladesM); blades.castShadow = true; fan.add(blades);
  const spT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#e8ecf0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1a1a1a'; c.lineWidth = 26; c.beginPath(); for (let i = 0; i <= 60; i++) { const k = i / 60; c.lineTo(k * w, h * (1 - k) * 0.95 + 6); } c.stroke(); });
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 32), new THREE.MeshStandardMaterial({ map: spT, roughness: 0.4, metalness: 0.2 })); spinner.position.y = 0.2; fan.add(spinner);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.16, 32), metal(0x9aa2ac, 0.3)); fan.add(hub);
  const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.02, 40), inM); disk.position.y = 0.55 - PL.FAN; disk.visible = true; g.add(disk); // dark back of the inlet
  disk.position.y = 0.3;
  g.rotation.z = -Math.PI / 2; // local +y → +x
  g.userData = { fan, full, half, inner, cuts, glow, disk, setCut(k) { const c = k > 0.5; full.visible = !c; half.visible = c; inner.visible = c; cuts.visible = c; glow.visible = c; } };
  return g;
}

// ---------- plane ----------
export function makePlane(o = {}) {
  o = { name: 'ДОКАВИА', stripe: '#1f5fd8', stripe2: '#ffb21f', letter: 'Д', seed: 3, ...o };
  const g = new THREE.Group(); const { L, R, FY } = PL;
  // fuselage
  const NX = 170, NA = 64; const pos = [], uv = [], idx = [];
  for (let i = 0; i <= NX; i++) { const x = -L / 2 + L * (0.5 - 0.5 * Math.cos(Math.PI * i / NX)) * 0.6 + L * (i / NX) * 0.4; const u = (x + L / 2) / L; for (let j = 0; j <= NA; j++) { const a = j / NA * Math.PI * 2; const p = fusPoint(x, a); pos.push(p.x, p.y, p.z); uv.push(u, j / NA); } }
  for (let i = 0; i < NX; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); fg.setIndex(idx); fg.computeVertexNormals();
  const bodyM = new THREE.MeshPhysicalMaterial({ map: liveryTex(o), roughness: 0.32, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const fus = new THREE.Mesh(fg, bodyM); g.add(fus);
  const tailCap = new THREE.Mesh(new THREE.SphereGeometry(fusR(-L / 2) * 1.02, 20, 12), sm(0xb8c0ca)); tailCap.position.copy(fusPoint(-L / 2, Math.PI / 2)).setZ(0); tailCap.position.y = FY + fusC(-L / 2); g.add(tailCap);
  // wings, stabilisers, fin
  const white = sm(0xf2f4f7, { roughness: 0.35, metalness: 0.1 }), grey = sm(0xb9c1cc, { roughness: 0.4, metalness: 0.2 }), accent = sm(new THREE.Color(o.stripe).getHex(), { roughness: 0.35 });
  const planform = (pts, th, bev) => { const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z))); const e = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 4 }); e.rotateX(Math.PI / 2); e.translate(0, th / 2, 0); return e; };
  const wingGeos = [], greyGeos = [];
  for (const s of [1, -1]) {
    const w = planform([[wingLE(1.1), 1.1], [wingLE(10), 10], [wingTE(10) + 0.4, 10], [wingTE(1.1), 1.1]].map(([x, z]) => [x, z * s]), 0.12, 0.09);
    const dih = new THREE.Matrix4().makeRotationX(-s * 0.07); w.applyMatrix4(dih); w.translate(0, FY - 0.7 + 1.1 * 0.07 - 0.08, 0); wingGeos.push(w);
    // winglet
    const wl = planform([[wingLE(10) - 0.12, 0], [wingTE(10) + 0.48, 0], [wingTE(10) + 0.42, 1.25], [wingTE(10) + 0.95, 1.25]], 0.07, 0.04); wl.rotateX(-Math.PI / 2); wl.rotateX(s * 0.15); wl.translate(0, wingY(10) + 0.05, 10 * s); wingGeos.push(wl);
    const hs = planform([[-7.2, 0.6], [-9.3, 4.2], [-10.2, 4.2], [-9.9, 0.6]].map(([x, z]) => [x, z * s]), 0.08, 0.06); hs.applyMatrix4(new THREE.Matrix4().makeRotationX(-s * 0.1)); if (o.ttail) { hs.scale(0.85, 1, 0.85); hs.translate(-2.0, FY + 0.95 + 4.45, 0); } else hs.translate(0, FY + 0.55, 0); wingGeos.push(hs);
    // flap track fairings
  }
  const fin = planform([[-6.6, 0], [-9.4, 4.6], [-10.7, 4.6], [-10.2, 0]], 0.18, 0.08); fin.rotateX(-Math.PI / 2); fin.translate(0, FY + 0.9, -0.09);
  const wings = new THREE.Mesh(mergeGeometries(wingGeos), white); g.add(wings); const finM = new THREE.Mesh(fin, accent); g.add(finM);
  const fairing = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14), white); fairing.scale.set(4.2, 0.75, 1.55); fairing.position.set(-0.3, FY - 0.8, 0); g.add(fairing);
  if (greyGeos.length) g.add(new THREE.Mesh(mergeGeometries(greyGeos), grey));
  // fin logo decals
  const lt = logoTex(o); for (const s of [1, -1]) { const d = new THREE.Mesh(new THREE.CircleGeometry(1.05, 40), new THREE.MeshStandardMaterial({ map: lt, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 })); d.position.set(-9.4, FY + 3.2, s * 0.22); d.rotation.y = s > 0 ? 0 : Math.PI; g.add(d); }
  // engines
  const engines = [], props = []; const type = o.type || 'liner';
  const wingEngine = (z, sc = 1) => { for (const s of [1, -1]) { const dx = wingLE(z) - wingLE(PL.EZ), dy = wingY(z) - wingY(PL.EZ); const e = makeEngine(o, s > 0); e.scale.setScalar(sc); e.position.set(PL.EX + dx, PL.EY + dy + (1 - sc) * 1.0, s * z); g.add(e); engines.push(e);
    const e0 = e.position.y + 0.72 * sc, wy = wingY(z) + 0.02; const py = new THREE.Mesh(RB(1.9 * sc, wy - e0, 0.2, 0.06), white); py.position.set(PL.EX + 0.15 * sc + dx, (e0 + wy) / 2, s * z); g.add(py); } };
  if (type === 'liner' || type === 'jumbo') wingEngine(PL.EZ);
  if (type === 'jumbo') { wingEngine(7.4, 0.9);
    // upper-deck hump
    const hump = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20), bodyM.clone()); hump.material.map = null; hump.material.color.set(0xf6f7f9); hump.scale.set(6.4, 1.35, R * 0.8); hump.position.set(4.2, FY + R * 0.6, 0); g.add(hump);
    for (const s2 of [1, -1]) for (let i = 0; i < 9; i++) { const w = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.06, 4, 8), sm(0x2a3442, { roughness: 0.2 })); w.rotation.x = Math.PI / 2; w.position.set(0.9 + i * 0.6, FY + R * 0.6 + 0.85, s2 * R * 0.62); g.add(w); }}
  if (type === 'prop') { // turboprops on the wing: nacelle + 6-blade propeller
    const bladeM = sm(0x2a2d33, { roughness: 0.5 }); const tipM = sm(0xffd21f);
    for (const s of [1, -1]) for (const z of [3.6]) { const x0 = wingLE(z), y0 = wingY(z);
      const nac = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 2.6, 8, 20), white); nac.rotation.z = Math.PI / 2; nac.position.set(x0 - 0.3, y0 - 0.05, s * z); g.add(nac);
      const prop = new THREE.Group(); prop.position.set(x0 + 1.25, y0 - 0.05, s * z); g.add(prop); props.push(prop);
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 20), accent); sp.rotation.z = -Math.PI / 2; sp.position.x = 0.25; prop.add(sp);
      for (let i = 0; i < 6; i++) { const b = new THREE.Group(); b.rotation.x = i / 6 * Math.PI * 2; prop.add(b); const bl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.55, 0.2), bladeM); bl.position.y = 0.85; bl.rotation.y = 0.5; b.add(bl); const tp = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.18, 0.21), tipM); tp.position.y = 1.55; tp.rotation.y = 0.5; b.add(tp); } } }
  if (type === 'bizjet') { // two engines on the rear fuselage
    for (const s of [1, -1]) { const x = -5.6; const r = fusR(x), yc = FY + fusC(x) + 0.35; const e = makeEngine(o, s > 0); e.scale.setScalar(0.8); e.position.set(x - 0.2, yc, s * (r + 0.88)); g.add(e); engines.push(e);
      const py = new THREE.Mesh(RB(1.4, 0.18, 0.9, 0.06), white); py.position.set(x - 0.4, yc, s * (r + 0.3)); g.add(py); } }
  // landing gear
  const gear = new THREE.Group(); g.add(gear); const tyre = sm(0x1c1c1e, { roughness: 0.85 }), strut = metal(0xbfc5cc, 0.3), hubM = sm(0x8a9098);
  const wheel = (x, z, r = 0.42, w = 0.3) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 22), tyre); t.rotation.x = Math.PI / 2; t.position.set(x, r, z); gear.add(t); const h = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, w + 0.02, 16), hubM); h.rotation.x = Math.PI / 2; h.position.set(x, r, z); gear.add(h); };
  for (const s of [1, -1]) { for (const dz of [-0.2, 0.2]) wheel(-0.8, s * 2.2 + dz * 1.6, 0.48, 0.3); cyl(gear, 0.1, 0.1, 2.0, strut, -0.8, 1.5, s * 2.2, 12); }
  for (const dz of [-0.2, 0.2]) wheel(7.6, dz, 0.32, 0.18); cyl(gear, 0.07, 0.07, 1.6, strut, 7.6, 1.2, 0, 10);
  // red "new" bow on the roof
  const bow = new THREE.Group(); { const rm = sm(0xe8202a, { roughness: 0.45 }); for (const s of [1, -1]) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 12, 28), rm); l.position.set(s * 0.45, 0.28, 0); l.rotation.set(0, 0, s * 0.35); l.scale.set(1, 0.6, 0.7); bow.add(l);
      const tl = new THREE.Mesh(RB(0.22, 0.85, 0.08, 0.03), rm); tl.position.set(s * 0.28, -0.25, 0.1); tl.rotation.z = s * 0.4; bow.add(tl); }
    bow.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), rm));
  }
  bow.position.set(2.0, FY + R * 1.05 + 0.2, 0); g.add(bow);
  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.055, R * 1.055, 0.3, 48, 1, true), sm(0xe8202a, { roughness: 0.45, side: THREE.DoubleSide })); ribbon.rotation.z = Math.PI / 2; ribbon.position.set(2.0, FY, 0); g.add(ribbon);
  { const p = ribbon.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setX(i, x * 1.05); } p.needsUpdate = true; ribbon.geometry.computeVertexNormals(); }
  shadowAll(g); for (const e of engines) e.userData.disk.castShadow = false;
  g.userData = { engines, props, gear, bow, ribbon, fus, wings, bodyM };
  return g;
}

// ---------- chicken carcass ----------
export function makeChicken() {
  const g = new THREE.Group(); // local: front (neck) → +x, breast up (+y)
  const bump = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h, rr = 1.5 + r() * 2.5; const gr = c.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(220,220,220,0.9)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); c.fillStyle = gr; c.fillRect(x - rr, y - rr, rr * 2, rr * 2); } }, [3, 3], false);
  const skin = new THREE.MeshStandardMaterial({ color: 0xf6d2ac, roughness: 0.42, bumpMap: bump, bumpScale: 2.5 });
  const bone = sm(0xfbf3e2, { roughness: 0.5 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 18), skin); body.scale.set(1.2, 0.85, 0.95); g.add(body);
  const breast = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 14), skin); breast.position.set(0.06, 0.08, 0); breast.scale.set(1.1, 0.8, 1.15); g.add(breast);
  for (const s of [1, -1]) { // drumsticks pointing back-up
    const leg = new THREE.Group(); leg.position.set(-0.12, 0.03, s * 0.11); leg.rotation.set(s * 0.25, 0, 0.95); g.add(leg);
    const th = new THREE.Mesh(new THREE.SphereGeometry(0.095, 18, 12), skin); th.scale.set(1, 1.35, 1); leg.add(th);
    const dr = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, 0.2, 14), skin); dr.position.y = 0.16; leg.add(dr);
    const kn = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 8), bone); kn.position.y = 0.27; kn.scale.set(1.2, 0.9, 1.2); leg.add(kn);
    const wi = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), skin); wi.position.set(0.08, 0.02, s * 0.17); wi.scale.set(1.5, 0.6, 0.6); wi.rotation.y = s * 0.4; g.add(wi);
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.08, 12), skin); neck.rotation.z = -Math.PI / 2; neck.position.set(0.24, 0.0, 0); g.add(neck);
  shadowAll(g); g.userData.skin = skin; return g;
}

// ---------- gull ----------
export function makeBird(col = 0xf2f2f2) {
  const g = new THREE.Group(); const w = sm(col, { roughness: 0.6 }), dk = sm(0x2a2a2a), bk = sm(0xffb020);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), w); b.scale.set(1.8, 0.8, 0.8); g.add(b);
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), w); h.position.set(0.28, 0.06, 0); g.add(h);
  const be = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 8), bk); be.rotation.z = -Math.PI / 2; be.position.set(0.41, 0.05, 0); g.add(be);
  for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), dk); e.position.set(0.34, 0.1, s * 0.06); g.add(e); }
  const wings = []; for (const s of [1, -1]) { const piv = new THREE.Group(); piv.position.set(0.02, 0.05, s * 0.08); g.add(piv); const sh = new THREE.Shape([[0.12, 0], [0.05, 0.62], [-0.12, 0.7], [-0.14, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ShapeGeometry(sh); geo.rotateX(s * Math.PI / 2); const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, side: THREE.DoubleSide })); piv.add(m);
    const tip = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[0.05, 0.5], [0.0, 0.62], [-0.12, 0.7], [-0.1, 0.52]].map(([x, y]) => new THREE.Vector2(x, y)))), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, side: THREE.DoubleSide })); tip.geometry.rotateX(s * Math.PI / 2); tip.position.y = 0.003; piv.add(tip); wings.push([piv, s]); }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 4), w); tail.rotation.z = Math.PI / 2; tail.scale.z = 0.3; tail.position.set(-0.32, 0.02, 0); g.add(tail);
  g.userData.flap = (ph) => { for (const [p, s] of wings) p.rotation.x = -s * Math.sin(ph) * 0.8; };
  shadowAll(g); return g;
}

// ---------- pneumatic cannon (local: barrel along +x, pivot at height GH) ----------
export const CAN = { GH: 1.37, MUZ: 4.4, BR: -0.6 };
export function makeCannon(col = 0x3a6ad8) {
  const g = new THREE.Group(); const paint = sm(col, { roughness: 0.45, metalness: 0.2 }), steel = metal(0x8a929c, 0.35), dark = sm(0x2a2d33), tyre = sm(0x1c1c1e, { roughness: 0.9 }), yel = sm(0xffc21f, { roughness: 0.5 });
  // trailer
  box(g, 4.6, 0.18, 1.3, yel, -1.2, 0.62, 0, 0.04); for (const x of [-3.0, 0.4]) for (const s of [1, -1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 20), tyre); w.rotation.x = Math.PI / 2; w.position.set(x, 0.36, s * 0.78); g.add(w); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 12), steel); h.rotation.x = Math.PI / 2; h.position.copy(w.position); g.add(h); }
  // hazard stripes on the trailer side
  const hz = canvasTex(256, 32, (c, w, h) => { for (let i = -2; i < 20; i++) { c.fillStyle = i % 2 ? '#111' : '#ffc21f'; c.beginPath(); c.moveTo(i * 16, 0); c.lineTo(i * 16 + 16, 0); c.lineTo(i * 16, h); c.lineTo(i * 16 - 16, h); c.fill(); } });
  for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.18), new THREE.MeshStandardMaterial({ map: hz, roughness: 0.6 })); p.position.set(-1.2, 0.62, s * 0.66); if (s < 0) p.rotation.y = Math.PI; g.add(p); }
  box(g, 0.25, 0.7, 0.25, steel, 0.0, 1.0, 0.38); box(g, 0.25, 0.7, 0.25, steel, 0.0, 1.0, -0.38); box(g, 0.25, 0.7, 0.25, steel, -2.2, 1.0, 0, 0.02);
  // gun (pivoting)
  const gun = new THREE.Group(); gun.position.y = CAN.GH; g.add(gun);
  const len = CAN.MUZ - CAN.BR; const bGeo = (th0, thl) => { const geo = new THREE.CylinderGeometry(0.3, 0.3, len, 40, 1, true, th0, thl); geo.rotateZ(-Math.PI / 2); geo.translate((CAN.MUZ + CAN.BR) / 2, 0, 0); return geo; };
  const barrelM = metal(0xa8b0ba, 0.28); barrelM.side = THREE.DoubleSide; const innerM = sm(0x2a2d33, { side: THREE.DoubleSide });
  // rotateZ(-PI/2) maps cylinder's local (x=r sinθ, z=r cosθ) → world z = r cosθ, so the camera-facing half is cosθ > 0
  const bFull = new THREE.Mesh(bGeo(0, Math.PI * 2), barrelM); gun.add(bFull);
  const inGeo = (th0) => { const geo = new THREE.CylinderGeometry(0.255, 0.255, len, 40, 1, true, th0, Math.PI); geo.rotateZ(-Math.PI / 2); geo.translate((CAN.MUZ + CAN.BR) / 2, 0, 0); return geo; };
  const bHalfs = [new THREE.Mesh(bGeo(Math.PI / 2, Math.PI), barrelM), new THREE.Mesh(bGeo(-Math.PI / 2, Math.PI), barrelM)]; bHalfs.forEach((m) => gun.add(m));
  const bIns = [new THREE.Mesh(inGeo(Math.PI / 2), innerM), new THREE.Mesh(inGeo(-Math.PI / 2), innerM)]; bIns.forEach((m) => gun.add(m));
  const cutM = sm(0xff8a3a); const bCut = new THREE.Group(); for (const s of [1, -1]) box(bCut, len, 0.045, 0.01, cutM, (CAN.MUZ + CAN.BR) / 2, s * 0.2775, 0); gun.add(bCut);
  const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.06, 10, 32), steel); muzzle.rotation.y = Math.PI / 2; muzzle.position.x = CAN.MUZ; gun.add(muzzle);
  for (const x of [0.6, 1.8, 3.0]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.04, 8, 28), paint); r.rotation.y = Math.PI / 2; r.position.x = x; gun.add(r); }
  // breech + valve block
  box(gun, 0.7, 0.8, 0.8, paint, CAN.BR - 0.3, 0, 0, 0.08); const vlv = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 16), sm(0xe8302a)); vlv.position.set(CAN.BR - 0.3, 0.55, 0); gun.add(vlv);
  // air tank
  const tank = new THREE.Group(); tank.position.set(-2.1, 0.15, 0); gun.add(tank);
  const tM = sm(col, { roughness: 0.35, metalness: 0.25 }); const tc = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.6, 36), tM); tc.rotation.z = Math.PI / 2; tank.add(tc);
  for (const s of [1, -1]) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.55, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), tM); d.rotation.z = -s * Math.PI / 2; d.position.x = s * 0.8; d.scale.y = 0.5; tank.add(d); }
  for (const x of [-0.5, 0.5]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.035, 8, 30), steel); b.rotation.y = Math.PI / 2; b.position.x = x; tank.add(b); }
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 12), steel); pipe.rotation.z = Math.PI / 2; pipe.position.set(-1.0 - (-2.1) - 0.6, -0.15, 0); tank.add(pipe);
  // gauge
  const gT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(128, 128, 120, 0, 7); c.fill(); c.lineWidth = 12; c.strokeStyle = '#222'; c.stroke(); c.lineWidth = 18; c.strokeStyle = '#e8302a'; c.beginPath(); c.arc(128, 128, 95, -0.2, 0.8); c.stroke(); c.strokeStyle = '#2aa84a'; c.beginPath(); c.arc(128, 128, 95, 2.4, 3.6); c.stroke();
    c.lineWidth = 5; c.strokeStyle = '#222'; for (let i = 0; i <= 10; i++) { const a = 2.4 + i / 10 * 4.4; c.beginPath(); c.moveTo(128 + Math.cos(a) * 80, 128 + Math.sin(a) * 80); c.lineTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104); c.stroke(); } });
  const gauge = new THREE.Group(); gauge.position.set(0, 0.25, 0.52); tank.add(gauge); { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 28), steel); f.rotation.x = Math.PI / 2; gauge.add(f); const fc = new THREE.Mesh(new THREE.CircleGeometry(0.17, 28), new THREE.MeshStandardMaterial({ map: gT, roughness: 0.3 })); fc.position.z = 0.032; gauge.add(fc); }
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.01), sm(0xe8302a)); needle.geometry.translate(0, 0.06, 0); needle.position.z = 0.04; gauge.add(needle);
  // stencil «ПТИЦЕМЁТ»
  const st = canvasTex(512, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.font = '800 84px Mont'; c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПТИЦЕМЁТ-3000', w / 2, h / 2); });
  const stM = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.32), new THREE.MeshStandardMaterial({ map: st, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })); stM.position.set(0, -0.05, 0.56); stM.scale.y = 0.85; tank.add(stM);
  shadowAll(g); bIns.forEach((m) => (m.castShadow = false)); bCut.traverse((o) => (o.castShadow = false));
  g.userData = { gun, needle, tank, setCut(k, side = 0) { const c = k > 0.5; bFull.visible = !c; bHalfs.forEach((m, i) => (m.visible = c && i === side)); bIns.forEach((m, i) => (m.visible = c && i === side)); bCut.visible = c; } };
  g.userData.setCut(0); return g;
}
// aim the cannon at world point T (cannon at ground, no parent transform)
export function aimCannon(c, T) { const P = c.position; c.rotation.y = Math.atan2(-(T.z - P.z), T.x - P.x); const hd = Math.hypot(T.x - P.x, T.z - P.z); c.userData.gun.rotation.z = Math.atan2(T.y - (P.y + CAN.GH), hd); }

// ---------- control box with a big red button ----------
export function makeControl() {
  const g = new THREE.Group(); cyl(g, 0.06, 0.06, 1.0, metal(0x8a929c), 0, 0.5, 0, 10); box(g, 0.5, 0.32, 0.4, sm(0xffc21f), 0, 1.12, 0, 0.04);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), sm(0xe8202a, { roughness: 0.3 })); b.position.set(0, 1.28, 0); g.add(b); const ring = cyl(g, 0.15, 0.15, 0.04, sm(0x222222), 0, 1.29, 0, 18);
  g.userData.button = b; shadowAll(g); return g;
}

// ---------- crate ----------
export function makeCrate(w, h, d, label, col = '#b98a52') {
  const g = new THREE.Group(); const t = canvasTex(512, 384, (c, W, H) => { c.fillStyle = col; c.fillRect(0, 0, W, H); const r = rng(w * 97 + h); for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)'; c.fillRect(0, i * H / 6, W, H / 6 - 4); c.fillStyle = 'rgba(60,35,15,0.4)'; c.fillRect(0, (i + 1) * H / 6 - 4, W, 4); }
    for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(60,30,10,0.08)'; c.fillRect(r() * W, r() * H, 3 + r() * 10, 1); } c.strokeStyle = 'rgba(70,40,15,0.8)'; c.lineWidth = 18; c.strokeRect(9, 9, W - 18, H - 18);
    if (label) { c.fillStyle = 'rgba(30,25,20,0.85)'; c.font = `800 ${label.length > 6 ? 58 : 96}px Mont`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, W / 2, H / 2); } });
  const b = new THREE.Mesh(RB(w, h, d, 0.02), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })); b.position.y = h / 2; g.add(b); shadowAll(g); return g;
}
export function makeCone() { const g = new THREE.Group(); const o = sm(0xff6a1a, { roughness: 0.5 }); box(g, 0.4, 0.04, 0.4, o, 0, 0.02, 0); const c = cyl(g, 0.03, 0.15, 0.6, o, 0, 0.33, 0, 16); const w = cyl(g, 0.085, 0.11, 0.1, sm(0xffffff), 0, 0.33, 0, 16); shadowAll(g); return g; }
export function makeWindsock() { const g = new THREE.Group(); cyl(g, 0.06, 0.08, 5, metal(0x9aa2aa), 0, 2.5, 0, 10); const sT = canvasTex(256, 64, (c, w, h) => { for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#ff5a1a'; c.fillRect(i * w / 5, 0, w / 5, h); } });
  const s = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.16, 2.2, 20, 1, true), new THREE.MeshStandardMaterial({ map: sT, side: THREE.DoubleSide, roughness: 0.7 })); s.geometry.rotateZ(Math.PI / 2); s.geometry.translate(-1.1, 0, 0); s.position.set(0, 4.9, 0); g.add(s); g.userData.sock = s; shadowAll(g); return g; }
export function makeHangar() {
  const g = new THREE.Group(); const W = 56, D = 30, H = 12; const wallT = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#c9ced6'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(x, 0, 3, h); } }, [6, 1]);
  const wm = new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.7 });
  const roofG = new THREE.CylinderGeometry(D / 2, D / 2, W, 40, 1, false, 0, Math.PI); roofG.rotateZ(Math.PI / 2); const roof = new THREE.Mesh(roofG, new THREE.MeshStandardMaterial({ map: wallT.clone(), roughness: 0.6, color: 0xb0b8c4 })); roof.scale.set(1, 0.5, 1); roof.position.y = H; g.add(roof);
  box(g, W, H, D, wm, 0, H / 2, 0); box(g, W * 0.7, H * 0.85, 0.3, sm(0x1a1d22), 0, H * 0.425, D / 2 + 0.05);
  const sT = canvasTex(1024, 160, (c, w, h) => { c.fillStyle = '#1f5fd8'; c.fillRect(0, 0, w, h); c.font = '800 96px Mont'; c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ЦЕХ СБОРКИ №1', w / 2, h / 2 + 4); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(22, 3.4), new THREE.MeshStandardMaterial({ map: sT, roughness: 0.6 })); sign.position.set(0, H + 2.2, D / 2 + 0.3); g.add(sign);
  for (const x of [-W / 2 + 4, W / 2 - 4]) box(g, 2, H, 0.5, sm(0x9aa2ae), x, H / 2, D / 2 + 0.2);
  return g;
}
export function makeTower() { const g = new THREE.Group(); cyl(g, 1.4, 1.8, 16, sm(0xe8e4dc), 0, 8, 0, 20); const cab = cyl(g, 3.0, 2.4, 2.4, new THREE.MeshStandardMaterial({ color: 0x3a6a8a, roughness: 0.1, metalness: 0.5 }), 0, 17.2, 0, 12); cyl(g, 3.3, 3.3, 0.5, sm(0xf2f0ea), 0, 18.6, 0, 12); cyl(g, 0.1, 0.1, 3, metal(0x9aa2aa), 0, 20.3, 0, 8);
  for (let i = 0; i < 6; i++) box(g, 0.7, 0.35, 0.35, sm(i % 2 ? 0xe8302a : 0xffffff), 0, 1 + i * 2.6, 1.75); return g; }
