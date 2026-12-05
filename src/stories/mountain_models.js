// Models for «Бункер в горе»: rock texture, pines, cavern buildings (open front) on spring foundations, blast door, generators,
// portal canopy, masts, pickaxe, aquarium, football field, wave "train", cot, mug.
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll, mergeGeo } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ---------- rock (section face) ----------
export function rockTex() {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(31); g.fillStyle = '#8a7a6c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { const x = r() * w, y = r() * h, rr = 30 + r() * 110; const gr = g.createRadialGradient(x, y, 0, x, y, rr); const c = ['120,104,92', '150,134,120', '104,90,80', '138,122,106'][i % 4]; gr.addColorStop(0, `rgba(${c},0.55)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,240,220,0.06)' : 'rgba(40,30,20,0.08)'; g.fillRect(r() * w, r() * h, 2 + r() * 4, 2 + r() * 3); }
    // cracks (wrap-friendly: drawn 3x3 offset)
    const cr = []; for (let i = 0; i < 26; i++) { let x = r() * w, y = r() * h; const pts = [[x, y]]; const a0 = r() * 6.28; for (let k = 0; k < 6; k++) { x += Math.cos(a0 + (r() - 0.5) * 1.6) * (20 + r() * 40); y += Math.sin(a0 + (r() - 0.5) * 1.6) * (20 + r() * 40); pts.push([x, y]); } cr.push(pts); }
    for (const [ox, oy] of [[0, 0], [-w, 0], [w, 0], [0, -h], [0, h]]) for (const pts of cr) { for (const [lw, c] of [[5, 'rgba(60,46,36,0.55)'], [2, 'rgba(40,30,24,0.8)']]) { g.lineWidth = lw; g.strokeStyle = c; g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x + ox, y + oy) : g.moveTo(x + ox, y + oy))); g.stroke(); } g.lineWidth = 2; g.strokeStyle = 'rgba(200,184,166,0.35)'; g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x + ox + 2, y + oy + 2) : g.moveTo(x + ox + 2, y + oy + 2))); g.stroke(); }
    // pebbles
    for (let i = 0; i < 120; i++) { const x = r() * w, y = r() * h, rr = 4 + r() * 12; g.fillStyle = ['#a29282', '#6c5e52', '#b8a898', '#7a6a5e'][i % 4]; g.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; const q = rr * (0.7 + r() * 0.4); k ? g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.8) : g.moveTo(x + q, y); } g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x - rr * 0.3, y - rr * 0.45, rr * 0.5, rr * 0.22); }
  });
}

// ---------- pine (merged geometry with vertex colours, for InstancedMesh) ----------
export function pineGeo() {
  const parts = []; const col = (geo, c) => { const n = geo.attributes.position.count; const a = new Float32Array(n * 3); const cc = new THREE.Color(c); for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };
  const tr = new THREE.CylinderGeometry(0.08, 0.12, 0.8, 6); tr.translate(0, 0.4, 0); parts.push(col(tr, 0x5a3a22));
  [[0.95, 1.4, 1.0], [0.75, 1.25, 1.75], [0.55, 1.1, 2.4], [0.32, 0.9, 3.0]].forEach(([r, hh, y], i) => { const c = new THREE.ConeGeometry(r, hh, 8); c.translate(0, y, 0); parts.push(col(c, [0x2f6a3a, 0x357a40, 0x3a8446, 0x44904c][i])); });
  const pos = [], nor = [], cl = [], idx = []; let off = 0;
  for (const g of parts) { const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); cl.push(c.getX(i), c.getY(i), c.getZ(i)); } for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off); off += p.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); out.setIndex(idx); return out;
}

// ---------- spring foundation: n springs + base plate; set(h) sets spring height ----------
export function makeSprings(w, d, h0 = 0.8) {
  const g = new THREE.Group(); const m = metal(0xe8302a, 0.35); const springs = [];
  const pts = []; const turns = 6; for (let i = 0; i <= turns * 24; i++) { const a = i / 24 * Math.PI * 2; pts.push(V3(Math.cos(a) * 0.22, i / (turns * 24), Math.sin(a) * 0.22)); }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 24, 0.045, 6);
  const nx = Math.max(2, Math.round(w / 1.4)), nz = 2;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const s = new THREE.Mesh(geo, m); s.position.set(-w / 2 + 0.45 + i * (w - 0.9) / (nx - 1), 0, -d / 2 + 0.5 + k * (d - 1.0)); s.castShadow = true; g.add(s); springs.push(s); }
  const plate = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.12, d + 0.1), metal(0x5a6068, 0.4)); plate.position.y = 0.06; plate.receiveShadow = true; g.add(plate);
  g.userData = { springs, set: (h) => springs.forEach((s) => { s.scale.y = Math.max(0.01, h); s.position.y = 0.1; }) };
  return g;
}

// ---------- open-front building with floors and furniture ----------
const stripeTex = () => canvasTex(256, 32, (g, w, h) => { g.fillStyle = '#ffd21f'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a1a1a'; for (let x = -32; x < w + 32; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, 0); g.lineTo(x + 32, 0); g.lineTo(x + 16, h); g.closePath(); g.fill(); } }, [1, 1]);
export function makeBuilding(w, d, floors, seed, accent = 0x3a8ae8, FH = 1.9) {
  const g = new THREE.Group(); const r = rng(seed);
  const white = sm(0xeef0f2, { roughness: 0.55 }), grey = sm(0xc8ccd2), dark = sm(0x3a3e46), glass = new THREE.MeshStandardMaterial({ color: 0x9ad0ff, transparent: true, opacity: 0.35, roughness: 0.05 });
  const wallT = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#e4e8ee'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(0,0,0,0.06)'; for (let x = 0; x < W; x += 64) c.fillRect(x, 0, 3, H); for (let y = 0; y < H; y += 64) c.fillRect(0, y, W, 2); }, [w / 1.2, FH * floors / 1.2]);
  const wallM = new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.7 });
  const H = FH * floors; const screens = [], lamps = [];
  // back + sides + slabs + roof
  box(g, w, H, 0.12, wallM, 0, H / 2, -d / 2 + 0.06);
  for (const s of [-1, 1]) box(g, 0.14, H, d, white, s * (w / 2 - 0.07), H / 2, 0);
  for (let f = 0; f <= floors; f++) { const sl = box(g, w, 0.16, d, f === 0 ? dark : white, 0, f * FH, 0); sl.receiveShadow = true; box(g, w + 0.04, 0.08, 0.06, sm(accent), 0, f * FH + 0.02, d / 2 + 0.01); }
  // roof railing / AC units
  for (let i = 0; i < 2; i++) box(g, 0.6, 0.4, 0.5, grey, -w / 4 + i * w / 2, H + 0.28, -d / 4, 0.03);
  // hazard stripe base
  const st = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.18, 0.02), new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.6 })); st.material.map.repeat.set(w / 0.6, 1); st.position.set(0, 0.09, d / 2 + 0.02); g.add(st);
  // per-floor furniture
  const emis = (c) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: 1.4, roughness: 0.3 });
  for (let f = 0; f < floors; f++) {
    const y0 = f * FH + 0.08; const kind = (f + seed) % 3;
    // back-wall windows (light panels)
    for (let i = 0; i < 2; i++) { const pn = box(g, w * 0.3, 0.7, 0.03, emis(0xbfe4ff), -w * 0.22 + i * w * 0.44, y0 + 1.05, -d / 2 + 0.14); pn.material.emissiveIntensity = 0.5; lamps.push(pn.material); }
    // ceiling lamp strip
    const lm = box(g, w * 0.7, 0.04, 0.12, emis(0xfff4d8), 0, y0 + FH - 0.18, -0.2); lamps.push(lm.material);
    if (kind === 0) { // control room: desks with monitors
      for (let i = 0; i < 2; i++) { const x = -w * 0.22 + i * w * 0.44; box(g, w * 0.36, 0.06, 0.7, sm(0xd8dce2), x, y0 + 0.72, -0.3); for (const s of [-1, 1]) box(g, 0.05, 0.7, 0.6, dark, x + s * w * 0.16, y0 + 0.36, -0.3);
        for (let k = 0; k < 2; k++) { box(g, 0.42, 0.3, 0.04, dark, x - 0.24 + k * 0.48, y0 + 1.0, -0.5, 0.01); const sc = box(g, 0.38, 0.26, 0.01, emis([0x3ac8ff, 0x7aff6a, 0xffb43a][(i + k + seed) % 3]), x - 0.24 + k * 0.48, y0 + 1.0, -0.475); screens.push(sc.material); }
        box(g, 0.42, 0.06, 0.42, sm(accent), x, y0 + 0.45, 0.3, 0.02); box(g, 0.42, 0.45, 0.06, sm(accent), x, y0 + 0.7, 0.5, 0.02); }
    } else if (kind === 1) { // bunks
      for (let i = 0; i < 2; i++) { const x = -w * 0.25 + i * w * 0.5; for (let b = 0; b < 2; b++) { box(g, w * 0.4, 0.1, 0.9, grey, x, y0 + 0.35 + b * 0.75, -0.9); box(g, w * 0.38, 0.12, 0.8, sm([0x3a8ae8, 0xe8502a, 0x3ac85a][(i + b + seed) % 3]), x, y0 + 0.46 + b * 0.75, -0.9, 0.04); box(g, 0.3, 0.1, 0.5, sm(0xffffff), x - w * 0.14, y0 + 0.55 + b * 0.75, -0.9, 0.04); }
        for (const s of [-1, 1]) box(g, 0.05, 1.5, 0.05, grey, x + s * w * 0.2, y0 + 0.75, -0.48); }
    } else { // canteen / lab
      box(g, w * 0.7, 0.06, 0.9, sm(0xd8dce2), 0, y0 + 0.72, -0.2); for (const s of [-1, 1]) box(g, 0.06, 0.7, 0.06, dark, s * w * 0.3, y0 + 0.36, -0.2);
      for (let i = 0; i < 4; i++) { const cp = cyl(g, 0.05, 0.04, 0.1, sm([0xe8302a, 0xffd21f, 0x3a8ae8, 0xffffff][i]), -w * 0.25 + i * w * 0.17, y0 + 0.8, -0.1, 10); }
      box(g, 0.7, 1.4, 0.5, sm(0xc8d0d8), w * 0.32, y0 + 0.7, -d / 2 + 0.4, 0.03); const fs = box(g, 0.2, 0.12, 0.01, emis(0x7aff6a), w * 0.32, y0 + 1.1, -d / 2 + 0.66); screens.push(fs.material);
      for (let k = 0; k < 3; k++) cyl(g, 0.12, 0.12, 0.05, sm(0xe0e0e0), -w * 0.3 + k * 0.4, y0 + 1.25 + 0.0, -d / 2 + 0.3, 12); }
    // stairs hint on the side
    box(g, 0.08, 0.04, 0.5, grey, w / 2 - 0.4, y0 + 0.6, -d / 2 + 0.6).rotation.z = 0.6;
  }
  // front glass rail on upper floors
  for (let f = 1; f < floors; f++) box(g, w - 0.3, 0.5, 0.03, glass, 0, f * FH + 0.33, d / 2 - 0.05);
  shadowAll(g); g.traverse((o) => { if (o.isMesh && o.material.transparent) o.castShadow = false; });
  g.userData = { screens, lamps, FH, H };
  return g;
}

// ---------- blast door: thickness th along x, height h, depth d along z (front face at z = d/2) ----------
export function makeBlastDoor(th, h, d) {
  const g = new THREE.Group(); const U = { dent: { value: 0 }, heat: { value: 0 } };
  const steel = new THREE.MeshStandardMaterial({ color: 0x8a949c, metalness: 0.7, roughness: 0.38 });
  steel.onBeforeCompile = (sh) => { sh.uniforms.dent = U.dent; sh.uniforms.heat = U.heat;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float dent; varying vec3 vLp;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vLp = position; float e = smoothstep(${(h / 2).toFixed(2)}, 0.0, abs(position.y - ${(h / 2).toFixed(2)})) * smoothstep(${(d / 2).toFixed(2)}, 0.0, abs(position.z));
      transformed.x += dent * 0.35 * e * (0.8 + 0.2 * sin(position.y * 9.0 + position.z * 7.0));`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float dent, heat; varying vec3 vLp;').replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.1, 0.09), heat * 0.6 * smoothstep(0.0, 0.4, -vLp.x + 0.3));`); };
  steel.customProgramCacheKey = () => 'blastDoor';
  const geo = new THREE.BoxGeometry(th, h, d, 6, 16, 16); geo.translate(0, h / 2, 0); const slab = new THREE.Mesh(geo, steel); g.add(slab);
  // front face plate: stencil + rivets + hazard frame
  const faceT = canvasTex(256, 512, (c, w, hh) => { c.fillStyle = '#7a848c'; c.fillRect(0, 0, w, hh); const r = rng(5); for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.08})`; c.fillRect(r() * w, r() * hh, 2 + r() * 10, 1 + r() * 2); }
    c.fillStyle = '#ffd21f'; for (let y = 0; y < hh; y += 40) { c.save(); c.translate(0, y); c.fillRect(0, 0, 26, 20); c.fillRect(w - 26, 20, 26, 20); c.restore(); } c.fillStyle = '#1a1a1a'; for (let y = 20; y < hh; y += 40) { c.fillRect(0, y, 26, 20); c.fillRect(w - 26, y - 20, 26, 20); }
    c.fillStyle = 'rgba(30,30,30,0.85)'; for (let y = 60; y < hh; y += 72) for (const x of [50, w - 50]) { c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); }
    c.save(); c.translate(w / 2, hh * 0.5); c.rotate(-Math.PI / 2); c.font = '900 30px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(240,240,230,0.55)'; c.fillText('ПОДПИШИСЬ', 0, 0); c.restore();
    c.font = '900 40px sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(255,210,31,0.9)'; c.fillText('20 Т', w / 2, 70); });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(th * 0.96, h * 0.97), new THREE.MeshStandardMaterial({ map: faceT, metalness: 0.6, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 })); face.position.set(0, h / 2, d / 2 + 0.005); g.add(face);
  // big hinges on the far (cavern) side + wheel handle facing camera
  const wheel = new THREE.Group(); wheel.position.set(0, h * 0.5, d / 2 + 0.12); g.add(wheel); const wm = metal(0xd8302a, 0.4);
  const tor = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 24), wm); wheel.add(tor); for (let i = 0; i < 3; i++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 6), wm); sp.rotation.z = i * Math.PI / 3; wheel.add(sp); } cyl(wheel, 0.05, 0.05, 0.12, wm, 0, 0, -0.05, 12).rotation.x = Math.PI / 2;
  shadowAll(g); g.userData = { U, wheel, face, slab };
  return g;
}

// ---------- generator ----------
export function makeGenerator(col = 0x3ac85a) {
  const g = new THREE.Group(); const body = sm(col, { roughness: 0.45 });
  box(g, 1.9, 0.15, 1.1, metal(0x4a4e56), 0, 0.075, 0, 0.02); box(g, 1.2, 0.9, 0.9, body, -0.25, 0.6, 0, 0.06);
  const cy = cyl(g, 0.38, 0.38, 0.7, metal(0xb8c0c8, 0.3), 0.6, 0.55, 0, 20); cy.rotation.z = Math.PI / 2;
  for (let i = 0; i < 5; i++) box(g, 0.03, 0.8, 0.82, metal(0x6a7078), -0.7 + i * 0.22, 0.6, 0.0).visible = i % 2 === 0;
  const ex = cyl(g, 0.07, 0.07, 1.1, metal(0x555a60), -0.6, 1.4, -0.25, 10); const cap = cyl(g, 0.1, 0.08, 0.08, metal(0x333333), -0.6, 1.95, -0.25, 10);
  const panel = box(g, 0.5, 0.35, 0.04, sm(0x2a2e36), -0.25, 0.75, 0.47, 0.02);
  const lights = []; for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: [0xff3a2a, 0xffd21f, 0x3aff5a][i], emissiveIntensity: 0 })); l.position.set(-0.4 + i * 0.15, 0.82, 0.5); g.add(l); lights.push(l.material); }
  const bolt = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(64, 64, (c) => { c.fillStyle = '#ffd21f'; c.strokeStyle = '#111'; c.lineWidth = 4; c.beginPath(); c.moveTo(36, 4); c.lineTo(14, 36); c.lineTo(30, 36); c.lineTo(24, 60); c.lineTo(50, 24); c.lineTo(34, 24); c.closePath(); c.fill(); c.stroke(); }) })); bolt.position.set(-0.25, 0.75, 0.455 + 0.0); bolt.position.z = 0.455; bolt.position.y = 1.02; bolt.position.z = 0.451; g.add(bolt);
  shadowAll(g); g.userData = { lights, cy, top: V3(-0.6, 2.0, -0.25) }; return g;
}

// ---------- portal canopy over a tunnel mouth (at x0..x1, y 2.6) ----------
export function makePortal(len, side = -1) {
  const g = new THREE.Group(); const c = sm(0xeceae4, { roughness: 0.8 });
  box(g, len, 0.4, 5.6, c, 0, 2.85, -2.8); box(g, len, 3.0, 0.4, c, 0, 1.5, -5.4); box(g, 0.4, 3.0, 0.5, c, side * len / 2, 1.5, -0.25);
  const st = new THREE.Mesh(new THREE.BoxGeometry(len, 0.25, 0.02), new THREE.MeshStandardMaterial({ map: stripeTex() })); st.material.map.repeat.set(len / 0.6, 1); st.position.set(0, 2.78, 0.01); g.add(st);
  shadowAll(g); return g;
}
// lattice radio mast
export function makeMast(h = 9) {
  const g = new THREE.Group(); const m = metal(0xd8d8d8, 0.5), red = sm(0xe8302a);
  const geos = []; for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3]]) { const c = new THREE.CylinderGeometry(0.04 * 0.3, 0.05, h, 5); c.translate(x * 0.4, h / 2, z * 0.4); const k = new THREE.CylinderGeometry(0.03, 0.03, h, 4); k.translate(x, h / 2, z); geos.push(k); }
  for (let y = 0.6; y < h; y += 0.6) for (const [a, b] of [[[-0.3, -0.3], [0.3, -0.3]], [[0.3, -0.3], [0.3, 0.3]], [[0.3, 0.3], [-0.3, 0.3]], [[-0.3, 0.3], [-0.3, -0.3]]]) { const L = 0.6; const k = new THREE.CylinderGeometry(0.015, 0.015, L, 3); k.rotateZ(Math.PI / 2); if (a[0] === b[0]) k.rotateY(Math.PI / 2); k.translate((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2); geos.push(k); }
  g.add(new THREE.Mesh(mergeGeo(geos), m)); const tip = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshStandardMaterial({ color: 0xff2a1a, emissive: 0xff2a1a, emissiveIntensity: 1.5 })); tip.position.y = h + 0.1; g.add(tip);
  for (let y = 1.5; y < h; y += 3) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.25, 0.66), red); b.position.y = y; g.add(b); }
  shadowAll(g); g.userData.tip = tip; return g;
}
// pickaxe: grip at origin, handle along -y, head at the end
export function makePickaxe() {
  const g = new THREE.Group(); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.8, 8), sm(0x9a6a3a)); h.position.y = -0.3; g.add(h);
  const curve = new THREE.QuadraticBezierCurve3(V3(-0.28, -0.62, 0), V3(0, -0.76, 0), V3(0.28, -0.62, 0)); const head = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.03, 8), metal(0x8a929a, 0.35)); g.add(head);
  for (const s of [-1, 1]) { const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 8), metal(0x8a929a, 0.35)); tip.position.set(s * 0.32, -0.6, 0); tip.rotation.z = s * 2.2; g.add(tip); }
  cyl(g, 0.045, 0.045, 0.1, metal(0x555555), 0, -0.71, 0, 10);
  shadowAll(g); g.userData.head = head; return g;
}
// cot + lamp + mug for the first tunnel room
export function makeCot() { const g = new THREE.Group(); box(g, 1.7, 0.08, 0.75, metal(0x5a6a5a, 0.5), 0, 0.4, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.05, 0.4, 0.05, metal(0x5a6a5a), sx * 0.8, 0.2, sz * 0.33); box(g, 1.6, 0.1, 0.68, sm(0x6a8a4a), 0, 0.48, 0, 0.04); box(g, 0.35, 0.1, 0.5, sm(0xf2f2f2), -0.6, 0.57, 0, 0.04); shadowAll(g); return g; }
export function makeMug(col = 0xe8302a) { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.11, 14), sm(col)); c.position.y = 0.055; g.add(c); const hd = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 12), sm(col)); hd.position.set(0.055, 0.06, 0); g.add(hd); const tea = new THREE.Mesh(new THREE.CircleGeometry(0.042, 14), sm(0x8a4a1a)); tea.rotation.x = -Math.PI / 2; tea.position.y = 0.1; g.add(tea); shadowAll(g); return g; }
export function makeGlass() { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.13, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0xcfefff, transparent: true, opacity: 0.45, roughness: 0.05, side: THREE.DoubleSide })); c.position.y = 0.065; g.add(c); const b = new THREE.Mesh(new THREE.CircleGeometry(0.04, 14), c.material); b.rotation.x = -Math.PI / 2; b.position.y = 0.002; g.add(b); const w = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.04, 0.1, 14), new THREE.MeshStandardMaterial({ color: 0x5ab8ff, transparent: true, opacity: 0.7 })); w.position.y = 0.052; g.add(w); g.userData.water = w; return g; }
export function makeLampBulb() { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.5, 4), sm(0x222222)); c.position.y = 0.25; g.add(c); const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xffe0a0, emissiveIntensity: 2 })); g.add(b); g.userData.mat = b.material; return g; }

// ---------- aquarium tank ----------
export function makeAquarium(w, h, d, makeFish, makeSeaweed) {
  const g = new THREE.Group(); const fr = metal(0x2a2e36, 0.4);
  box(g, w + 0.2, 0.35, d + 0.2, sm(0x3a3e46), 0, 0.175, 0, 0.03);
  const water = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: 0x4ab8ff, transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false })); water.position.y = 0.35 + h / 2; g.add(water);
  const sand = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.15, d - 0.04), sm(0xe8d49a, { roughness: 1 })); sand.position.y = 0.43; g.add(sand);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(g, 0.06, h, 0.06, fr, x * w / 2, 0.35 + h / 2, z * d / 2);
  for (const y of [0.35, 0.35 + h]) for (const z of [-1, 1]) box(g, w, 0.06, 0.06, fr, 0, y, z * d / 2);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: canvasTex(256, 128, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#5ad0ff'); gr.addColorStop(1, '#1a5a9a'); c.fillStyle = gr; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,0.15)'; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(i * 40, 0); c.lineTo(i * 40 + 20, 0); c.lineTo(i * 40 - 30, H); c.lineTo(i * 40 - 45, H); c.fill(); } }) })); back.position.set(0, 0.35 + h / 2, -d / 2 + 0.02); g.add(back);
  const weeds = []; for (let i = 0; i < 6; i++) { const s = makeSeaweed(h * 0.6, i); s.position.set(-w / 2 + 0.3 + i * (w - 0.6) / 5, 0.5, -d * 0.25 + (i % 2) * 0.2); g.add(s); weeds.push(s); }
  const fish = []; const cols = [0xff9a1f, 0xffd21f, 0xff4a6a, 0x4ad0ff, 0x7aff6a, 0xff7a3a, 0xc87aff];
  for (let i = 0; i < 9; i++) { const f = makeFish(cols[i % cols.length], 0.9 + (i % 3) * 0.3); g.add(f); fish.push({ f, ph: i * 1.3, y: 0.7 + (i % 4) * h * 0.2, z: -d / 2 + 0.3 + (i % 3) * (d - 0.6) / 2, sp: 0.4 + (i % 4) * 0.15 }); }
  const bub = []; for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.03 + (i % 3) * 0.015, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, roughness: 0.1 })); g.add(b); bub.push(b); }
  g.userData.update = (t) => { fish.forEach((o, i) => { const u = Math.sin(t * o.sp + o.ph); const x = u * (w / 2 - 0.35); const dir = Math.cos(t * o.sp + o.ph); o.f.position.set(x, 0.35 + o.y + Math.sin(t * 2 + i) * 0.06, o.z); o.f.rotation.y = dir > 0 ? 0 : Math.PI; o.f.userData.tail.rotation.y = Math.sin(t * 14 + i) * 0.5; });
    weeds.forEach((s) => s.userData.sway(t)); bub.forEach((b, i) => { const u = (t * 0.35 + hash(i)) % 1; b.position.set(-w / 2 + 0.3 + hash(i * 3) * (w - 0.6), 0.5 + u * (h - 0.2), -d / 2 + 0.25 + hash(i * 7) * (d - 0.5)); }); };
  shadowAll(g); water.castShadow = false; back.castShadow = false; return g;
}


// ---------- fish farm: two-tier rack of grow-out tanks with farmed trout, aerators, feeder ----------
function makeTrout(s = 1, seed = 1) {
  const g = new THREE.Group(); const r = rng(seed); const tone = 0.9 + r() * 0.2;
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 12), sm(new THREE.Color(0x9aa8a2).multiplyScalar(tone), { roughness: 0.3, metalness: 0.25 })); body.scale.set(2.0, 0.75, 0.48); g.add(body);
  const back = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), sm(0x4a5a46, { roughness: 0.5 })); back.scale.set(1.96, 0.78, 0.5); back.position.y = 0.004; g.add(back);
  const band = new THREE.Mesh(new THREE.SphereGeometry(0.121, 16, 6, 0, Math.PI * 2, Math.PI * 0.46, Math.PI * 0.1), sm(0xe88a9a, { roughness: 0.4 })); band.scale.set(1.98, 0.76, 0.49); g.add(band);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.16, 4), sm(0x6a7a6a)); tail.rotation.z = Math.PI / 2; tail.position.x = -0.27; tail.scale.z = 0.25; g.add(tail);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 3), sm(0x5a6a56)); fin.position.set(0.0, 0.1, 0); fin.scale.z = 0.2; g.add(fin);
  for (const sz of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), sm(0xffffff)); e.position.set(0.17, 0.02, sz * 0.045); g.add(e); const pp = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 4), sm(0x111111)); pp.position.set(0.183, 0.02, sz * 0.055); g.add(pp); }
  g.scale.setScalar(s); g.userData.tail = tail; return g;
}
export function makeFishFarm(w, d) {
  const g = new THREE.Group(); const steel = metal(0x8a9098, 0.6), dark = sm(0x2a3036), blue = sm(0x2a6ab8, { roughness: 0.5 });
  const TH = 1.15, tiers = [0.35, 2.05]; const tw = w - 0.5, td = d - 1.0; const fish = [], bub = [], pellets = [];
  // rack legs + shelves
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.1, 3.55, 0.1, steel, sx * (tw / 2 + 0.08), 1.78, sz * (td / 2 + 0.08) - 0.2);
  tiers.forEach((y0, k) => {
    box(g, tw + 0.3, 0.12, td + 0.3, steel, 0, y0 - 0.06, -0.2);
    // tank: blue plastic back/bottom/sides, glass front
    box(g, tw, 0.06, td, blue, 0, y0 + 0.03, -0.2); box(g, tw, TH, 0.06, blue, 0, y0 + TH / 2, -0.2 - td / 2); for (const sx of [-1, 1]) box(g, 0.06, TH, td, blue, sx * tw / 2, y0 + TH / 2, -0.2);
    const water = new THREE.Mesh(new THREE.BoxGeometry(tw - 0.08, TH - 0.18, td - 0.08), new THREE.MeshStandardMaterial({ color: 0x3a9a9a, transparent: true, opacity: 0.32, roughness: 0.05, depthWrite: false })); water.position.set(0, y0 + 0.06 + (TH - 0.18) / 2, -0.2); g.add(water);
    const surf = new THREE.Mesh(new THREE.PlaneGeometry(tw - 0.08, td - 0.08), new THREE.MeshStandardMaterial({ color: 0x6ad0d0, transparent: true, opacity: 0.45, roughness: 0.05, depthWrite: false })); surf.rotation.x = -Math.PI / 2; surf.position.set(0, y0 + TH - 0.12, -0.2); g.add(surf);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(tw, TH, 0.03), new THREE.MeshStandardMaterial({ color: 0xcfefff, transparent: true, opacity: 0.12, roughness: 0.02, depthWrite: false })); glass.position.set(0, y0 + TH / 2, -0.2 + td / 2); g.add(glass);
    box(g, tw + 0.06, 0.08, 0.08, dark, 0, y0 + TH, -0.2 + td / 2); box(g, tw + 0.06, 0.08, 0.08, dark, 0, y0 + 0.04, -0.2 + td / 2);
    // aeration line on the bottom + air pipe
    box(g, tw - 0.4, 0.04, 0.04, dark, 0, y0 + 0.1, -0.2 - td / 2 + 0.3);
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.34), new THREE.MeshStandardMaterial({ map: canvasTex(384, 88, (c, W, H) => { c.fillStyle = '#ffd21f'; c.fillRect(0, 0, W, H); c.fillStyle = '#111'; c.font = '900 52px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(k ? 'МАЛЬКИ' : 'ФОРЕЛЬ', W / 2, H / 2 + 3); }), roughness: 0.7 }));
    lbl.position.set(-tw / 2 + 0.95, y0 + TH + 0.2, -0.2 + td / 2 + 0.03); g.add(lbl);
    const n = k ? 14 : 10, sc = k ? 0.95 : 1.5;
    for (let i = 0; i < n; i++) { const f = makeTrout(sc * (0.9 + hash(i * 7 + k) * 0.2), i + k * 31); g.add(f); fish.push({ f, y0, ph: hash(i * 3 + k) * 6.28, lane: hash(i * 5 + k * 9), hy: hash(i * 11 + k), sp: 0.35 + hash(i * 13 + k) * 0.2, sc: sc }); }
    for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.025 + (i % 3) * 0.012, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 0.1 })); g.add(b); bub.push({ b, y0, i: i + k * 20 }); }
  });
  // top pipes + feeder hopper over the lower tank? (on the upper tier side)
  const pipe = cyl(g, 0.06, 0.06, tw + 0.4, sm(0x3a8ae8), 0, 3.45, -0.2 - td / 2 + 0.1, 10); pipe.rotation.z = Math.PI / 2;
  for (const y0 of tiers) { const v = cyl(g, 0.04, 0.04, 3.45 - y0 - TH + 0.2, sm(0x3a8ae8), tw / 2 - 0.3, (3.45 + y0 + TH) / 2, -0.2 - td / 2 + 0.1, 8); }
  const hop = new THREE.Group(); hop.position.set(tw / 2 - 0.9, 3.4, -0.4); g.add(hop); const hc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.08, 0.55, 14), sm(0xe8e8e8, { roughness: 0.4 })); hc.position.y = 0; hop.add(hc); cyl(hop, 0.33, 0.33, 0.06, sm(0xe8742a), 0, 0.29, 0, 14);
  for (let i = 0; i < 14; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 4), sm(0x8a5a2a)); g.add(p); pellets.push(p); }
  // floor props: feed sack, bucket with fish, net
  const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.7, 12), sm(0xd8c08a, { roughness: 1 })); sack.position.set(w / 2 - 0.25, 0.35, d / 2 - 0.75); sack.scale.z = 0.7; g.add(sack);
  const sl = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.22), new THREE.MeshStandardMaterial({ map: canvasTex(128, 72, (c, W, H) => { c.fillStyle = '#d8c08a'; c.fillRect(0, 0, W, H); c.fillStyle = '#7a3a1a'; c.font = '900 34px sans-serif'; c.textAlign = 'center'; c.fillText('КОРМ', W / 2, 48); }) })); sl.position.set(w / 2 - 0.25, 0.42, d / 2 - 0.75 + 0.26); g.add(sl);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.36, 14, 1, true), sm(0x3a8ae8, { side: THREE.DoubleSide })); bucket.position.set(-w / 2 + 0.35, 0.18, d / 2 - 0.65); g.add(bucket);
  for (let i = 0; i < 3; i++) { const f = makeTrout(0.75, 90 + i); f.position.set(-w / 2 + 0.35 + (i - 1) * 0.06, 0.38 + i * 0.03, d / 2 - 0.65); f.rotation.set(0, i * 1.1, 1.2 - i * 0.3); g.add(f); }
  const net = new THREE.Group(); net.position.set(-w / 2 + 0.15, 1.75, -0.2 - td / 2 + 0.6); g.add(net); const hnd = cyl(net, 0.025, 0.025, 1.4, sm(0xc8a060), 0, 0, 0, 8); hnd.rotation.z = 0.15; const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 6, 18), dark); ring.position.set(0.1, -0.85, 0); net.add(ring);
  g.userData.update = (t, feed = 0) => {
    fish.forEach((o, i) => { const L = tw / 2 - 0.45; const a = t * o.sp + o.ph; const x = Math.sin(a) * L; const dir = Math.cos(a); const z = -0.2 - td / 2 + 0.35 + o.lane * (td - 0.7);
      const yy = o.y0 + 0.3 + o.hy * (TH - 0.6) * (1 - feed * 0.6) + feed * 0.45 * (1 - o.hy * 0.3); o.f.position.set(x, Math.min(o.y0 + TH - 0.25, yy + Math.sin(t * 2 + i) * 0.04), z); o.f.rotation.set(0, dir > 0 ? 0 : Math.PI, 0); o.f.userData.tail.rotation.y = Math.sin(t * 13 + i) * 0.5; });
    bub.forEach((o) => { const u = (t * 0.45 + hash(o.i)) % 1; o.b.position.set(-tw / 2 + 0.4 + hash(o.i * 3) * (tw - 0.8), o.y0 + 0.12 + u * (TH - 0.3), -0.2 - td / 2 + 0.3 + hash(o.i * 7) * 0.2); });
    pellets.forEach((p, i) => { const u = (t * 1.2 + hash(i * 5)) % 1; p.visible = feed > 0.05; p.position.set(tw / 2 - 0.9 + (hash(i) - 0.5) * 0.5, 3.1 - u * 1.4, -0.4 + (hash(i * 3) - 0.5) * 0.5); }); };
  shadowAll(g); g.traverse((o) => { if (o.isMesh && o.material.transparent) o.castShadow = false; }); return g;
}

// ---------- football ----------
export function makeField(w, d) {
  const g = new THREE.Group();
  const t = canvasTex(1024, 512, (c, W, H) => { for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#4aa84a' : '#58b858'; c.fillRect(i * W / 12, 0, W / 12 + 1, H); } c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.strokeRect(20, 20, W - 40, H - 40); c.beginPath(); c.moveTo(W / 2, 20); c.lineTo(W / 2, H - 20); c.stroke(); c.beginPath(); c.arc(W / 2, H / 2, 70, 0, 7); c.stroke(); c.strokeRect(20, H / 2 - 120, 120, 240); c.strokeRect(W - 140, H / 2 - 120, 120, 240); });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); f.rotation.x = -Math.PI / 2; f.position.y = 0.02; f.receiveShadow = true; g.add(f);
  const wm = sm(0xffffff, { roughness: 0.4 }); const goals = [];
  for (const s of [-1, 1]) { const go = new THREE.Group(); go.position.set(s * (w / 2 - 0.5), 0, 0); g.add(go); for (const z of [-0.9, 0.9]) cyl(go, 0.04, 0.04, 1.1, wm, 0, 0.55, z, 8); const cb = cyl(go, 0.04, 0.04, 1.8, wm, 0, 1.1, 0, 8); cb.rotation.x = Math.PI / 2;
    const net = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 1.8), new THREE.MeshStandardMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.6 })); net.position.set(s * 0.3, 0.55, 0); go.add(net); goals.push(go); }
  shadowAll(g); f.castShadow = false; return g;
}
export function makeBall() {
  const t = canvasTex(256, 128, (c, W, H) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.fillStyle = '#1a1a1a'; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const x = i * W / 6 + (j % 2) * W / 12 + 20, y = j * H / 3 + 20; c.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 - 1.57; k ? c.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12) : c.moveTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); } c.fill(); } });
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })); b.castShadow = true; return b;
}

// ---------- shock "train" racing through the tunnel: glowing bullet nose + speed streaks ----------
export function makeWaveTrain() {
  const g = new THREE.Group();
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { time: { value: 0 }, op: { value: 1 } },
    vertexShader: 'varying vec3 vL; varying vec3 vN; varying vec3 vW; void main(){ vL = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float time, op; varying vec3 vL; varying vec3 vN; varying vec3 vW;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main(){ float rim = 1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW))); float band = 0.5 + 0.5 * sin(vL.y * 9.0 + time * 50.0 + vL.z * 7.0);
        float front = smoothstep(-1.0, 1.0, vL.y);
        vec3 c = mix(vec3(1.0, 0.45, 0.1), vec3(1.0, 0.95, 0.75), front * 0.8 + band * 0.2); c *= 1.3 + front * 1.2;
        float a = op * (0.35 + 0.65 * front) * (0.55 + 0.45 * rim);
        gl_FragColor = vec4(c, a); }` });
  const nose = new THREE.Mesh(new THREE.CapsuleGeometry(1.0, 3.0, 8, 20), mat); nose.rotation.z = -Math.PI / 2; nose.scale.set(1, 1, 1); g.add(nose);
  const streaks = []; const sm2 = new THREE.MeshBasicMaterial({ color: 0xfff4e0, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false });
  for (let i = 0; i < 14; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(1, 0.035, 0.035), sm2); g.add(s); streaks.push({ s, y: (hash(i) - 0.5) * 2.0, z: (hash(i * 3) - 0.5) * 3.6, L: 2 + hash(i * 5) * 5, ph: hash(i * 7) }); }
  g.userData = { mat, nose, update: (t, op) => { mat.uniforms.time.value = t; mat.uniforms.op.value = op; sm2.opacity = 0.8 * op; streaks.forEach((o) => { const u = (t * 3 + o.ph) % 1; o.s.scale.x = o.L; o.s.position.set(-3 - u * 6 - o.L / 2, o.y, o.z); }); } };
  return g;
}
