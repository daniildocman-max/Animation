// Models for «Спасение от цунами»: open parking garage (cutaway-ready, stairs, rebar columns), apartment tower, beach café,
// umbrellas, towels, lamp posts, breaking-wave lip, debris.
import * as THREE from 'three';
import { clamp, hash, rng, canvasTex } from '../lib.js';
import * as TX from '../tex.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ================= PARKING GARAGE =================
// local frame: x ∈ [-4, 4] (right = +x faces the sea), z ∈ [-3, 3] (+z faces the camera), y up from the ground
export const GAR = { W: 8, D: 6, FH: 2.6, slab: 0.3, levels: 3, hole: [0.75, 3.25, 0.6, 2.6], laneA: 2.05, laneB: 1.1, sx0: 3.4, sx1: 0.6, cols: [-3.75, -1.4, 0.4, 3.75], colZ: [-2.75, 2.75] };
export const roofY = () => GAR.FH * GAR.levels;
const levelTex = (n) => canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#f2c21e'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.font = '800 92px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, w / 2, h / 2 + 6); });
export function makeGarage() {
  const g = new THREE.Group(); const G = GAR; const { W, D, FH, slab } = G; const top = roofY();
  const tc = TX.concrete(21, '#b8b2a6'); tc.map.repeat.set(2, 2); tc.map.wrapS = tc.map.wrapT = THREE.RepeatWrapping; tc.bump.wrapS = tc.bump.wrapT = THREE.RepeatWrapping; tc.bump.repeat.set(2, 2);
  const conc = new THREE.MeshStandardMaterial({ map: tc.map, bumpMap: tc.bump, bumpScale: 1.2, roughness: 0.92, color: 0xf0ece4 });
  const concDark = new THREE.MeshStandardMaterial({ map: tc.map, roughness: 0.95, color: 0xc8c2b6 });
  const deckT = canvasTex(1024, 768, (c, w, h) => { c.fillStyle = '#8a8882'; c.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.06})`; c.fillRect(r() * w, r() * h, 2 + r() * 6, 2 + r() * 6); }
    c.strokeStyle = '#f4f2e8'; c.lineWidth = 8; for (let k = 0; k <= 5; k++) { const x = 30 + k * 115; c.beginPath(); c.moveTo(x, 20); c.lineTo(x, 290); c.stroke(); } for (let k = 0; k < 6; k++) { c.fillStyle = 'rgba(0,0,0,0.12)'; c.beginPath(); c.ellipse(85 + k * 115, 160, 30, 60, 0, 0, 7); c.fill(); } });
  const deck = new THREE.MeshStandardMaterial({ map: deckT, roughness: 0.85 });
  const yel = sm(0xf2c21e, { roughness: 0.6 }); const rail = metal(0x5a6a78, 0.4);
  const [hx0, hx1, hz0, hz1] = G.hole;
  const slabAt = (y, full = false) => { // slab top at y; hole for the stairs unless full
    const t = slab; const parts = full ? [[-W / 2, W / 2, -D / 2, D / 2]] : [[-W / 2, hx0, -D / 2, D / 2], [hx1, W / 2, -D / 2, D / 2], [hx0, hx1, -D / 2, hz0], [hx0, hx1, hz1, D / 2]];
    for (const [x0, x1, z0, z1] of parts) { if (x1 - x0 < 0.01 || z1 - z0 < 0.01) continue; const m = box(g, x1 - x0, t, z1 - z0, conc, (x0 + x1) / 2, y - t / 2, (z0 + z1) / 2); const d = box(g, x1 - x0 - 0.02, 0.012, z1 - z0 - 0.02, deck, (x0 + x1) / 2, y + 0.006, (z0 + z1) / 2); d.material = deck; d.receiveShadow = true; }
    box(g, W + 0.06, 0.08, 0.06, yel, 0, y - t - 0.02, D / 2 + 0.01); // yellow edge band
  };
  box(g, W + 0.3, 0.12, D + 0.3, concDark, 0, 0.06, 0); // ground pad
  for (let l = 1; l <= G.levels; l++) slabAt(l * FH, false);
  // columns (concrete shell + hidden rebar for the strength reveal)
  const colMat = new THREE.MeshStandardMaterial({ map: tc.map, bumpMap: tc.bump, bumpScale: 1.2, roughness: 0.9, color: 0xf4f0e8, transparent: true, opacity: 1 });
  const rebarM = new THREE.MeshStandardMaterial({ color: 0xc8662a, roughness: 0.5, metalness: 0.6, emissive: 0xff6a1a, emissiveIntensity: 0 });
  const cols = [], rebars = [];
  for (const x of G.cols) for (const z of G.colZ) { const c = box(g, 0.46, top, 0.46, colMat, x, top / 2, z); c.userData.front = z > 0; cols.push(c);
    const rb = new THREE.Group(); rb.position.set(x, 0, z); g.add(rb); rb.visible = false; rebars.push(rb);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(rb, 0.028, 0.028, top, rebarM, sx * 0.13, top / 2, sz * 0.13, 8);
    for (let k = 0; k < Math.floor(top / 0.35); k++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.012, 4, 4), rebarM); ring.rotation.set(Math.PI / 2, 0, Math.PI / 4); ring.position.y = 0.2 + k * 0.35; ring.scale.set(1, 1, 1); rb.add(ring); } }
  // back wall (lower half) + side walls with openings feel: horizontal spandrel bands at the back and the left side
  for (let l = 1; l <= G.levels; l++) { const y = l * FH; box(g, W, 0.85, 0.18, conc, 0, y + 0.42, -D / 2 + 0.09); box(g, 0.18, 0.85, D, conc, -W / 2 + 0.09, y + 0.42, 0); }
  box(g, W, 1.0, 0.18, conc, 0, 0.5 + 0.12, -D / 2 + 0.09); box(g, 0.18, 1.0, D, conc, -W / 2 + 0.09, 0.62, 0);
  // front: concrete parapets on the parking bay, metal rail along the stair bay; right side rail
  for (let l = 1; l <= G.levels; l++) { const y = l * FH;
    box(g, hx0 + W / 2, 0.85, 0.16, conc, (-W / 2 + hx0) / 2, y + 0.42, D / 2 - 0.08);
    for (const yy of [0.95, 0.5]) { const r = box(g, W / 2 - hx0, 0.05, 0.05, rail, (hx0 + W / 2) / 2, y + yy, D / 2 - 0.05); }
    for (let k = 0; k <= 6; k++) box(g, 0.04, 0.95, 0.04, rail, hx0 + k * (W / 2 - hx0) / 6, y + 0.47, D / 2 - 0.05);
    box(g, 0.16, 0.85, D - hz1 + 0.2, conc, W / 2 - 0.08, y + 0.42, (-D / 2 + 0.6) / 2 - 0.2);
    for (const yy of [0.95, 0.5]) box(g, 0.05, 0.05, 2.6, rail, W / 2 - 0.05, y + yy, 1.6);
    // level signs on the front parapet
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), new THREE.MeshStandardMaterial({ map: levelTex(l === G.levels ? 'P3' : 'P' + l), roughness: 0.6 })); s.position.set(-2.6, y + 0.42, D / 2 + 0.005); g.add(s); }
  { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), new THREE.MeshStandardMaterial({ map: levelTex('P0'), roughness: 0.6 })); s.position.set(-2.6, 0.62, -D / 2 + 0.19); g.add(s); }
  // stairs: flight k climbs from level k to k+1; even k: lane A going -x (sx0 -> sx1), odd k: lane B going +x
  const stepM = conc; const N = 13;
  for (let k = 0; k < G.levels; k++) { const z = k % 2 ? G.laneB : G.laneA; const xa = k % 2 ? G.sx1 : G.sx0, xb = k % 2 ? G.sx0 : G.sx1; const y0 = k * FH;
    for (let i = 0; i < N; i++) { const u0 = i / N, u1 = (i + 1) / N; const x0 = xa + (xb - xa) * u0, x1 = xa + (xb - xa) * u1; const h = (i + 1) * FH / N; box(g, Math.abs(x1 - x0) + 0.01, 0.16, 0.9, stepM, (x0 + x1) / 2, y0 + h - 0.08, z); }
    const len = Math.hypot(xb - xa, FH); const ang = Math.atan2(FH, xb - xa);
    const st = box(g, len, 0.18, 0.9, concDark, (xa + xb) / 2, y0 + FH / 2 - 0.22, z); st.rotation.z = ang;
    const hr = box(g, len, 0.05, 0.05, rail, (xa + xb) / 2, y0 + FH / 2 + 0.85, z - 0.47); hr.rotation.z = ang; for (let j = 0; j <= 4; j++) { const u = j / 4; box(g, 0.04, 0.85, 0.04, rail, xa + (xb - xa) * u, y0 + FH * u + 0.42, z - 0.47); } }
  // roof: full parapet, light poles, a big P sign, "ПОДПИШИСЬ" painted on the deck
  { const y = top; box(g, 0.16, 1.0, D, conc, -W / 2 + 0.08, y + 0.5, 0); box(g, W, 1.0, 0.16, conc, 0, y + 0.5, -D / 2 + 0.08);
    box(g, hx0 + W / 2, 1.0, 0.16, conc, (-W / 2 + hx0) / 2, y + 0.5, D / 2 - 0.08); box(g, 0.16, 1.0, D, conc, W / 2 - 0.08, y + 0.5, 0);
    for (const yy of [1.0, 0.55]) box(g, W / 2 - hx0 - 0.16, 0.05, 0.05, rail, (hx0 + W / 2 - 0.16) / 2, y + yy, D / 2 - 0.05);
    for (let k = 0; k <= 4; k++) box(g, 0.04, 1.0, 0.04, rail, hx0 + k * (W / 2 - 0.16 - hx0) / 4, y + 0.5, D / 2 - 0.05);
    for (const yy of [1.0, 0.55]) box(g, hx1 - hx0, 0.05, 0.05, rail, (hx0 + hx1) / 2, y + yy, hz0 - 0.03); // rail around the stair hole
    for (const [x, z] of [[-3.5, -2.5], [-0.5, -2.5]]) { cyl(g, 0.05, 0.06, 3.2, metal(0x6a7480), x, y + 1.6, z, 10); const l = box(g, 0.5, 0.08, 0.2, metal(0x4a5460), x + 0.2, y + 3.2, z, 0.02); }
    const pT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#1f5ac8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 12; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = '#fff'; c.font = '800 190px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('P', w / 2, h / 2 + 12); });
    cyl(g, 0.06, 0.06, 2.4, metal(0x6a7480), -3.6, y + 1.2, -2.6, 10); const ps = new THREE.Mesh(RB(1.1, 1.1, 0.08, 0.04), [sm(0x1f5ac8), sm(0x1f5ac8), sm(0x1f5ac8), sm(0x1f5ac8), new THREE.MeshStandardMaterial({ map: pT, roughness: 0.5 }), sm(0x1f5ac8)]); ps.position.set(-3.6, y + 2.75, -2.6); g.add(ps);
    const subT = canvasTex(1024, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.font = '800 150px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(255,255,255,0.92)'; c.fillText('ПОДПИШИСЬ', w / 2, h / 2 + 8);
      c.globalCompositeOperation = 'destination-out'; const r = rng(9); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.6})`; c.beginPath(); c.arc(r() * w, r() * h, 1 + r() * 4, 0, 7); c.fill(); } });
    const sub = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05), new THREE.MeshStandardMaterial({ map: subT, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    sub.rotation.x = -Math.PI / 2; sub.position.set(-1.7, y + 0.016, 0.9); g.add(sub); g.userData.sub = sub; }
  shadowAll(g);
  g.userData.cols = cols; g.userData.rebars = rebars; g.userData.colMat = colMat; g.userData.rebarM = rebarM;
  return g;
}
// world-local position on the stairs: flight k (0..levels-1), u ∈ [0,1] -> {x, y, z, dir}
export function stairPos(k, u) { const G = GAR; const z = k % 2 ? G.laneB : G.laneA; const xa = k % 2 ? G.sx1 : G.sx0, xb = k % 2 ? G.sx0 : G.sx1; return { x: xa + (xb - xa) * u, y: k * G.FH + G.FH * u, z, dir: Math.sign(xb - xa) }; }

// ================= APARTMENT TOWER =================
export function makeTower(w = 7, d = 6, floors = 9, col = '#e8dcc4', seed = 3) {
  const g = new THREE.Group(); const FH = 2.6, H = floors * FH;
  const facade = (cols) => canvasTex(512, 1024, (c, W, Hh) => { const r = rng(seed + cols); c.fillStyle = col; c.fillRect(0, 0, W, Hh); for (let i = 0; i < 800; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.04})`; c.fillRect(r() * W, r() * Hh, 4 + r() * 30, 3); }
    const fh = Hh / floors, cw = W / cols; for (let f = 0; f < floors; f++) { c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(0, f * fh + fh - 6, W, 6); for (let k = 0; k < cols; k++) { const x = k * cw + cw * 0.2, y = f * fh + fh * 0.22, ww = cw * 0.6, hh = fh * 0.5; c.fillStyle = '#f8f4ec'; c.fillRect(x - 6, y - 6, ww + 12, hh + 12); const lit = r() < 0.15; c.fillStyle = lit ? '#ffe9a0' : (r() < 0.5 ? '#6a9ac8' : '#5a86b8'); c.fillRect(x, y, ww, hh); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 4, y + 4, ww * 0.3, hh - 8); c.fillStyle = '#f8f4ec'; c.fillRect(x + ww / 2 - 3, y, 6, hh); if (r() < 0.3) { c.fillStyle = ['#e85a4a', '#4ab85a', '#f2c21e'][Math.floor(r() * 3)]; c.fillRect(x - 4, y + hh * 0.75, ww + 8, hh * 0.25); } } } });
  const front = new THREE.MeshStandardMaterial({ map: facade(4), roughness: 0.85 }), side = new THREE.MeshStandardMaterial({ map: facade(3), roughness: 0.85 }), roofM = sm(0x8a8680);
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), [side, side, roofM, roofM, front, front]); b.position.y = H / 2; g.add(b);
  box(g, w + 0.3, 0.5, d + 0.3, sm(0xc8c0b0), 0, H + 0.25, 0); box(g, 1.6, 1.4, 1.6, sm(0xb8b0a0), w * 0.2, H + 1.1, -d * 0.1);
  for (let f = 1; f < floors; f++) for (const x of [-w * 0.32, w * 0.06, w * 0.38]) { if (hash(f * 7 + x) < 0.35) continue; box(g, 1.4, 0.12, 0.6, sm(0xf4f0e8), x, f * FH, d / 2 + 0.3); box(g, 1.4, 0.7, 0.05, sm(0xf4f0e8, { transparent: true, opacity: 0.9 }), x, f * FH + 0.4, d / 2 + 0.58); }
  box(g, 1.6, 2.2, 0.1, sm(0x5a3a2a), 0, 1.1, d / 2 + 0.05);
  shadowAll(g); g.userData.H = H; return g;
}

// ================= BEACH =================
export function makeCafe() {
  const g = new THREE.Group(); const pl = TX.planks(31, ['#c8925a', '#b8824a', '#d8a26a', '#a87442']); const wm = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.8 });
  box(g, 2.4, 0.2, 2.0, sm(0x8a5a32), 0, 0.1, 0); box(g, 2.4, 1.1, 0.12, wm, 0, 0.75, 0.94); box(g, 2.4, 2.4, 0.12, wm, 0, 1.4, -0.94); for (const x of [-1.14, 1.14]) box(g, 0.12, 2.4, 2.0, wm, x, 1.4, 0);
  box(g, 2.6, 0.08, 0.5, sm(0xf4e8d0), 0, 1.33, 1.1); for (const x of [-1.15, 1.15]) cyl(g, 0.05, 0.05, 1.3, sm(0x8a5a32), x, 1.95, 0.95, 8);
  const thatch = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#d8b060'; c.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 900; i++) { c.strokeStyle = ['#b88a40', '#e8c878', '#a87a38'][i % 3]; c.lineWidth = 2; c.beginPath(); const x = r() * w, y = r() * h; c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 6, y + 20 + r() * 20); c.stroke(); } });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.3, 4, 1, true), new THREE.MeshStandardMaterial({ map: thatch, roughness: 0.95, side: THREE.DoubleSide })); roof.rotation.y = Math.PI / 4; roof.scale.set(1.15, 1, 1); roof.position.y = 3.2; g.add(roof); g.userData.roof = roof;
  const signT = canvasTex(512, 160, (c, w, h) => { c.fillStyle = '#2fb0a8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 10; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = '#fff'; c.font = '800 96px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('КАФЕ', w / 2, h / 2 + 6); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.53), new THREE.MeshStandardMaterial({ map: signT, roughness: 0.6 })); sign.position.set(0, 2.82, 1.02); g.add(sign);
  for (let i = 0; i < 3; i++) { const cup = cyl(g, 0.05, 0.04, 0.12, sm([0xe8402a, 0xf2c21e, 0x2fb0a8][i]), -0.6 + i * 0.5, 1.43, 1.15, 10); }
  shadowAll(g); return g;
}
export function makeUmbrella(c1 = '#e8402a', c2 = '#ffffff', seed = 1) {
  const g = new THREE.Group(); cyl(g, 0.03, 0.03, 2.3, sm(0xe8e0d0), 0, 1.15, 0, 8);
  const t = canvasTex(512, 64, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? c2 : c1; c.fillRect(i * w / 8, 0, w / 8 + 1, h); } });
  const top = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.45, 16, 1, true), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.7 })); top.position.y = 2.25; g.add(top);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), sm(0xe8e0d0)); tip.position.y = 2.5; g.add(tip); g.rotation.z = (hash(seed) - 0.5) * 0.2;
  shadowAll(g); g.userData.top = top; return g;
}
export function makeTowel(c1 = '#2f8ae8', c2 = '#ffffff') {
  const t = canvasTex(128, 256, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? c2 : c1; c.fillRect(0, i * h / 8, w, h / 8 + 1); } });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.015, 1.7), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); m.receiveShadow = true; return m;
}
export function makeBall() { const t = canvasTex(256, 128, (c, w, h) => { const cols = ['#e8402a', '#ffffff', '#2f8ae8', '#ffffff', '#f2c21e', '#ffffff']; for (let i = 0; i < 6; i++) { c.fillStyle = cols[i]; c.fillRect(i * w / 6, 0, w / 6 + 1, h); } });
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 })); m.castShadow = true; return m; }
export function makeLampPost() { const g = new THREE.Group(); const m = metal(0x3a4450, 0.4); cyl(g, 0.06, 0.08, 4.2, m, 0, 2.1, 0, 10); const arm = cyl(g, 0.035, 0.035, 0.9, m, 0.4, 4.15, 0, 8); arm.rotation.z = Math.PI / 2;
  const h = box(g, 0.45, 0.14, 0.24, m, 0.82, 4.12, 0, 0.04); const l = box(g, 0.38, 0.03, 0.18, new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xffe9a0, emissiveIntensity: 0.3 }), 0.82, 4.04, 0); shadowAll(g); return g; }
export function makeBench() { const g = new THREE.Group(); const w = sm(0x9a6a3a); for (let k = 0; k < 3; k++) box(g, 1.6, 0.05, 0.12, w, 0, 0.45, -0.15 + k * 0.15); for (let k = 0; k < 2; k++) box(g, 1.6, 0.12, 0.04, w, 0, 0.65 + k * 0.17, -0.27); for (const x of [-0.7, 0.7]) box(g, 0.06, 0.45, 0.5, metal(0x3a4450), x, 0.22, -0.05); shadowAll(g); return g; }
export function makeBush(seed = 1, s = 1) { const g = new THREE.Group(); const r = rng(seed); for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry((0.35 + r() * 0.2) * s, 2), sm(new THREE.Color(0x4f9a3a).offsetHSL(0, 0, (r() - 0.5) * 0.1), { flatShading: true })); b.position.set((r() - 0.5) * 0.8 * s, 0.3 * s + r() * 0.2 * s, (r() - 0.5) * 0.5 * s); g.add(b); } shadowAll(g); return g; }

// ================= WAVE LIP =================
// crescent cross-section (front faces -x) extruded along z; local origin at the crest top-back point
export function makeLip(len = 30) {
  const pts = [[1.6, -0.9], [1.2, 0.35], [0.2, 1.0], [-1.0, 0.95], [-2.0, 0.35], [-2.55, -0.6], [-2.45, -1.6], [-2.1, -2.15], [-1.85, -1.55], [-1.75, -0.8], [-1.25, -0.15], [-0.4, 0.05], [0.6, -0.25], [1.3, -1.1]];
  const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); sh.splineThru(pts.slice(1).map(([x, y]) => new THREE.Vector2(x, y))); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false, curveSegments: 40, steps: 1 }); geo.translate(0, 0, -len);
  // vertex colours: deep teal inside -> light -> foam on the outer top
  const p = geo.attributes.position; const col = new Float32Array(p.count * 3); const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); const outer = y > 0.4 || x < -2.2; c.setHex(0x1aa0b8).lerp(new THREE.Color(0x7ff0ea), clamp((y + 1.5) / 2.4)); if (outer) c.lerp(new THREE.Color(0xf4ffff), clamp((y - 0.4) / 0.6) * 0.8 + (x < -2.2 ? 0.6 : 0)); col.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.05, transparent: true, opacity: 0.93, side: THREE.DoubleSide }));
  m.renderOrder = 5; const g = new THREE.Group(); g.add(m); g.userData.mesh = m; return g;
}
export function makePlank(seed = 1) { const r = rng(seed); const m = new THREE.Mesh(new THREE.BoxGeometry(0.9 + r() * 0.8, 0.07, 0.18 + r() * 0.1), sm([0x9a6a3a, 0x8a5a32, 0xb88a5a][seed % 3])); m.castShadow = true; return m; }
