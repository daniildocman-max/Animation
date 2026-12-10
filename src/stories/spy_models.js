// Props for «Раскрыли шпиона»: dugout furniture, bread & butter (slices with live butter texture), knife, hand insert, soldier kit.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, lerp, rng, smooth, canvasTex } from '../lib.js';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const sm = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
export const metal = (c, r = 0.35) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.7 });
export function box(p, w, h, d, m, x = 0, y = 0, z = 0, r = 0) { const g = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; }
export function cyl(p, r0, r1, h, m, x = 0, y = 0, z = 0, seg = 16) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; }
export function sph(p, r, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; }
export const shadowAll = (g) => g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

// ---------- wood ----------
const woodTex = (() => { let t; return () => t || (t = canvasTex(256, 256, (g, w, h) => { const r = rng(5); g.fillStyle = '#9a6a3c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${r() > 0.5 ? '70,40,20' : '190,140,90'},${0.15 + r() * 0.25})`; g.lineWidth = 1 + r() * 3; g.beginPath(); const y = r() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 4); g.stroke(); }
  for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(60,30,15,0.5)'; g.beginPath(); g.ellipse(r() * w, r() * h, 6, 3, 0, 0, 7); g.fill(); } }, [1, 1])); })();
export const woodM = (c = 0xffffff) => { const m = sm(c, { map: woodTex(), roughness: 0.8 }); return m; };

export function makeTable(w = 2.3, d = 0.95, h = 0.74) {
  const g = new THREE.Group(); const m = woodM(0xd8b890), lm = woodM(0xa88060);
  const nb = 5; for (let i = 0; i < nb; i++) box(g, w, 0.05, d / nb - 0.008, m, 0, h - 0.025, -d / 2 + (i + 0.5) * d / nb, 0.008);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.08, h - 0.05, 0.08, lm, sx * (w / 2 - 0.12), (h - 0.05) / 2, sz * (d / 2 - 0.1));
  for (const sz of [-1, 1]) box(g, w - 0.3, 0.08, 0.04, lm, 0, h - 0.1, sz * (d / 2 - 0.1)); for (const sx of [-1, 1]) box(g, 0.04, 0.08, d - 0.3, lm, sx * (w / 2 - 0.12), h - 0.1, 0);
  box(g, w - 0.3, 0.05, 0.05, lm, 0, 0.16, 0); shadowAll(g); return g;
}
export function makeStool(h = 0.44) { const g = new THREE.Group(); const m = woodM(0xc09870); box(g, 0.42, 0.05, 0.36, m, 0, h - 0.025, 0, 0.01);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = box(g, 0.05, h - 0.04, 0.05, m, sx * 0.15, (h - 0.04) / 2, sz * 0.12); l.rotation.z = sx * 0.06; l.rotation.x = -sz * 0.06; }
  shadowAll(g); g.userData.h = h; return g; }
export function makeChair() { const g = new THREE.Group(); const m = woodM(0xb08860); box(g, 0.46, 0.05, 0.44, m, 0, 0.445, 0, 0.01);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.05, 0.43, 0.05, m, sx * 0.19, 0.21, sz * 0.18);
  for (const sx of [-1, 1]) box(g, 0.05, 0.6, 0.05, m, sx * 0.19, 0.75, -0.2); for (let i = 0; i < 3; i++) box(g, 0.4, 0.05, 0.03, m, 0, 0.62 + i * 0.16, -0.2);
  shadowAll(g); return g; }

// ---------- bread slice with live butter texture ----------
// shape coords u,v in [-0.5,0.5] (v up). Canvas px = (u+0.5)*N, py = (0.5-v)*N.
export function sliceShape() { const s = new THREE.Shape(); const r = 0.07; const x0 = -0.4, x1 = 0.4, y0 = -0.44, y1 = 0.16;
  s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1);
  s.bezierCurveTo(0.56, 0.22, 0.52, 0.46, 0.2, 0.47); s.bezierCurveTo(0.05, 0.49, -0.05, 0.49, -0.2, 0.47); s.bezierCurveTo(-0.52, 0.46, -0.56, 0.22, x0, y1);
  s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s; }
const N = 256;
let crumbCanvas = null;
function crumb() { if (crumbCanvas) return crumbCanvas; const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); const r = rng(77);
  g.fillStyle = '#efd9a8'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.55 ? `rgba(170,120,60,${0.15 + r() * 0.3})` : `rgba(255,245,215,${0.2 + r() * 0.4})`; g.beginPath(); g.ellipse(r() * N, r() * N, 1 + r() * 3.5, 1 + r() * 2.5, r() * 3, 0, 7); g.fill(); }
  // crust ring drawn along the outline
  const sh = sliceShape().getPoints(60); g.save(); g.beginPath(); sh.forEach((p, i) => { const x = (p.x + 0.5) * N, y = (0.5 - p.y) * N; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath();
  g.strokeStyle = '#a0582a'; g.lineWidth = 22; g.stroke(); g.strokeStyle = '#c8803e'; g.lineWidth = 12; g.stroke(); g.restore();
  crumbCanvas = c; return c; }
// spy pattern: rounded-square spiral from the edge to the centre; German: dollop at centre then 8 sectors outward
export const CEN = [0, -0.06];
// spy: a lump of butter on ONE edge, then long strokes dragged across the whole slice (thick at the edge, patchy far side)
export const SPY_LUMP = [-0.3, -0.03], SPY_ROWS = [0.22, 0.08, -0.06, -0.2, -0.33], SPY_X1 = 0.31, SPY_PUT = 0.12;
// knife tip [u, v, lift(m)] for progress s
export function spyPath(s) { if (s < SPY_PUT) { const k = s / SPY_PUT; return [SPY_LUMP[0] + Math.sin(k * 18) * 0.02, SPY_LUMP[1] + Math.cos(k * 14) * 0.02, 0.0]; }
  const n = SPY_ROWS.length; const k = (s - SPY_PUT) / (1 - SPY_PUT) * n; const i = Math.min(n - 1, Math.floor(k)), f = Math.min(1, k - i);
  const y0 = i === 0 ? SPY_LUMP[1] : SPY_ROWS[i]; const yy = SPY_ROWS[i];
  if (f < 0.8) { const g = f / 0.8; const x = lerp(SPY_LUMP[0] + 0.02, SPY_X1, smooth(g)); return [x, lerp(SPY_LUMP[1], yy, Math.min(1, g * 4)) + Math.sin(g * 9 + i) * 0.012, 0]; }
  const g = (f - 0.8) / 0.2; const ny = i + 1 < n ? SPY_ROWS[i + 1] : yy; return [lerp(SPY_X1, SPY_LUMP[0] + 0.02, smooth(g)), lerp(yy, SPY_LUMP[1], smooth(g)), Math.sin(g * Math.PI) * 0.025]; }
// pre-generated smear blobs per stroke: [u, v, r(px), alpha]
const SMEARS = (() => { const r = rng(91); return SPY_ROWS.map((yy, i) => { const out = []; for (let j = 0; j <= 46; j++) { const g = j / 46; const x = lerp(SPY_LUMP[0] + 0.02, SPY_X1, g);
  const skip = r() < g * g * 0.75; const y = lerp(SPY_LUMP[1], yy, Math.min(1, g * 4)) + Math.sin(g * 9 + i) * 0.012 + (r() - 0.5) * 0.04; out.push([x, y, lerp(19, 8, g) * (0.7 + r() * 0.6), skip ? 0 : lerp(1, 0.55, g) * (0.75 + r() * 0.25), g]); } return out; }); })();
export const DOLLOP_END = 0.16;
const ORDER = [0, 4, 2, 6, 1, 5, 3, 7];
export function germanTip(u) { if (u < DOLLOP_END) return [CEN[0], CEN[1]]; const k = (u - DOLLOP_END) / (1 - DOLLOP_END) * 8; const i = Math.min(7, Math.floor(k)), f = Math.min(1, k - i); const ang = ORDER[i] * Math.PI / 4;
  const R = 0.36 * Math.sin(Math.PI * f * 0.5) * 0.92; return [CEN[0] + Math.cos(ang) * R, CEN[1] + Math.sin(ang) * R]; }
export function makeSliceTex() { const c = document.createElement('canvas'); c.width = c.height = N; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.offset.set(0.5, 0.5); t.anisotropy = 8; t.userData = { c, key: null }; return t; }
// mode: 'spy' | 'german' ; u: progress 0..1
export function drawSliceTex(t, mode, u) { u = clamp(u); const key = mode + ':' + u.toFixed(3); if (t.userData.key === key) return; t.userData.key = key; const g = t.userData.c.getContext('2d');
  g.clearRect(0, 0, N, N); g.drawImage(crumb(), 0, 0); const P = (q) => [(q[0] + 0.5) * N, (0.5 - q[1]) * N];
  const butter = (fn, alpha = 1) => { g.save(); g.globalAlpha = alpha; fn('#ffd84a', 0); g.restore(); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (mode === 'spy') {
    const lumpAt = (r, q = SPY_LUMP) => { if (r < 1) return; const [x, y] = P(q); const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r); gr.addColorStop(0, '#fff6b8'); gr.addColorStop(0.5, '#ffe060'); gr.addColorStop(1, '#e8b828'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * 0.8, r * 1.1, 0.1, 0, 7); g.fill(); g.strokeStyle = 'rgba(180,120,20,0.55)'; g.lineWidth = 2; g.stroke(); };
    const n = SPY_ROWS.length; const k = u < SPY_PUT ? -1 : (u - SPY_PUT) / (1 - SPY_PUT) * n;
    for (let i = 0; i < n; i++) { const f = clamp(k - i); const g1 = clamp(f / 0.8); if (g1 <= 0) continue;
      for (const [x, y, r, a, gg] of SMEARS[i]) { if (gg > g1 || a <= 0) continue; const [px, py] = P([x, y]); g.globalAlpha = a; g.fillStyle = gg < 0.25 ? '#ffd84a' : '#ffe27a'; g.beginPath(); g.ellipse(px, py, r * 1.5, r, 0, 0, 7); g.fill();
        g.globalAlpha = a * 0.5; g.fillStyle = '#fff2b0'; g.beginPath(); g.ellipse(px - r * 0.3, py - r * 0.3, r * 0.6, r * 0.3, 0, 0, 7); g.fill(); } }
    g.globalAlpha = 1;
    // the lump on the edge: grows while he puts it on, then is dragged out but a thick excess stays at the edge
    const lr = u < SPY_PUT ? 30 * smooth(u / SPY_PUT) : lerp(30, 17, smooth(k / n)); lumpAt(lr);
  } else {
    const k = u < DOLLOP_END ? 0 : (u - DOLLOP_END) / (1 - DOLLOP_END) * 8; const [cx, cy] = P(CEN);
    for (let i = 0; i < 8; i++) { const f = clamp(k - i); if (f <= 0) continue; const ang = ORDER[i] * Math.PI / 4; const R = 0.36 * N * Math.sin(Math.PI * f * 0.5);
      g.save(); g.beginPath(); sliceShape().getPoints(40).forEach((p, j) => { const [x, y] = P([p.x * 0.86, p.y * 0.86 - 0.01]); j ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.clip();
      g.fillStyle = '#ffe066'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, -ang - Math.PI / 8 - 0.03, -ang + Math.PI / 8 + 0.03); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,248,190,0.5)'; g.lineWidth = 3; for (let q = -2; q <= 2; q++) { const a = -ang + q * 0.07; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.stroke(); } g.restore(); }
    // dollop: drops in, then thins out as it is spread
    const dr = u < DOLLOP_END ? 30 * smooth(u / (DOLLOP_END * 0.6)) : 30 * (1 - smooth(k / 8)) ; if (dr > 1) { const gr = g.createRadialGradient(cx - dr * 0.3, cy - dr * 0.35, dr * 0.1, cx, cy, dr); gr.addColorStop(0, '#fff6b8'); gr.addColorStop(0.5, '#ffe060'); gr.addColorStop(1, '#e8b828'); g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, dr, dr * 0.9, 0.3, 0, 7); g.fill(); }
  }
  t.needsUpdate = true; }
export function makeSlice(tex, S = 0.26, depth = 0.14) {
  const geo = new THREE.ExtrudeGeometry(sliceShape(), { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 24 }); geo.rotateX(-Math.PI / 2);
  const crustM = sm(0xb8743a, { roughness: 0.85 }); const topM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
  const m = new THREE.Mesh(geo, [topM, crustM]); m.castShadow = m.receiveShadow = true; const g = new THREE.Group(); g.add(m); g.scale.setScalar(S); g.userData = { top: depth + 0.02, S, topM };
  return g; }
// point on the slice top in world space (u,v shape coords)
export const slicePoint = (slice, q, up = 0) => { slice.updateMatrixWorld(true); return slice.localToWorld(V3(q[0], slice.userData.top + (up + (q[2] || 0)) / slice.userData.S, -q[1])); };

export function makeLoaf() { const g = new THREE.Group(); const crust = sm(0xa8622c, { roughness: 0.8 }); const geo = new THREE.SphereGeometry(0.15, 32, 20); geo.scale(1.9, 0.75, 1); const m = new THREE.Mesh(geo, crust); m.position.y = 0.07; g.add(m);
  for (let i = 0; i < 4; i++) { const sc = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 16, Math.PI), sm(0xe0b070)); sc.position.set(-0.18 + i * 0.12, 0.155, 0); sc.rotation.set(-Math.PI / 2, 0, 0.5); sc.scale.set(0.5, 1.2, 1); g.add(sc); }
  // cut face
  const cf = new THREE.Mesh(new THREE.CircleGeometry(0.11, 24), sm(0xf0d8a8)); cf.rotation.y = Math.PI / 2; cf.position.set(0.282, 0.07, 0); cf.scale.set(1, 0.72, 1); g.add(cf);
  shadowAll(g); return g; }
export function makeBoard(w = 0.62, d = 0.36) { const g = new THREE.Group(); box(g, w, 0.03, d, woodM(0xe8c8a0), 0, 0.015, 0, 0.012); return g; }

// butter on a dish + wrapper with the «ПОДПИШИСЬ» easter egg
export function makeButter() { const g = new THREE.Group(); cyl(g, 0.17, 0.15, 0.025, sm(0xf2f2ea, { roughness: 0.3 }), 0, 0.012, 0, 32);
  const wrapT = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#f4f0e4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a6ad8'; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#2a6ad8'; c.font = '800 34px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', w / 2, h * 0.38); c.font = '800 24px Mont'; c.fillStyle = '#d83a2a'; c.fillText('МАСЛО', w / 2, h * 0.72); });
  const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.13), new THREE.MeshStandardMaterial({ map: wrapT, roughness: 0.9 })); wrap.position.set(0.0, 0.03, 0.0); wrap.rotation.y = 0.15; g.add(wrap);
  const b = box(g, 0.17, 0.08, 0.09, sm(0xffe070, { roughness: 0.35 }), -0.01, 0.075, 0.0, 0.015); b.rotation.y = 0.15; g.userData.block = b;
  shadowAll(g); return g; }
export function makeKnife() { const g = new THREE.Group(); const h = box(g, 0.026, 0.11, 0.03, sm(0x5a3418), 0, 0, 0, 0.008);
  const bl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.17, 0.006), metal(0xdfe4ea, 0.25)); bl.position.set(0.004, 0.14, 0); bl.castShadow = true; g.add(bl);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0, 0.015, 0.03, 3), metal(0xdfe4ea, 0.25)); tip.position.set(0.004, 0.24, 0); tip.scale.z = 0.2; g.add(tip);
  const bt = sph(g, 0.014, sm(0xffe066), 0.004, 0.19, 0.004); bt.scale.set(1.4, 1.6, 0.4); g.userData.butter = bt; return g; }
// disembodied hand (grey sleeve) for macro inserts: knife tip at local origin; arm comes from +z
export function makeHandProp(sleeve = 0x80847e) { const g = new THREE.Group(); const arm = new THREE.Group(); g.add(arm);
  const k = makeKnife(); k.rotation.x = -Math.PI / 2 - 0.45; k.position.set(0, 0.085, 0.31); arm.add(k);
  const sk = sm(0xf0c098); const fist = sph(arm, 0.05, sk, 0, 0.085, 0.31); fist.scale.set(1.15, 0.95, 1.1); sph(arm, 0.02, sk, 0.04, 0.1, 0.28).scale.set(1, 1.8, 1);
  const sl = cyl(arm, 0.06, 0.068, 0.6, sm(sleeve), 0, 0.12, 0.66, 20); sl.rotation.x = Math.PI / 2 - 0.2; cyl(arm, 0.066, 0.066, 0.06, sm(0x5c6159), 0, 0.1, 0.38, 20).rotation.x = Math.PI / 2 - 0.2;
  // put knife tip on origin
  g.updateMatrixWorld(true); const tip = k.localToWorld(V3(0.004, 0.25, 0)); arm.position.sub(g.worldToLocal(tip)); g.userData.knife = k; shadowAll(g); return g; }

// ---------- dugout dressing ----------
export function makeLantern() { const g = new THREE.Group(); const mt = metal(0x3a3a34, 0.5); cyl(g, 0.09, 0.1, 0.03, mt, 0, 0, 0, 16); cyl(g, 0.05, 0.09, 0.06, mt, 0, 0.27, 0, 16);
  const gl = new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffb040, emissiveIntensity: 2.5, transparent: true, opacity: 0.9, roughness: 0.2 }); const glass = cyl(g, 0.075, 0.075, 0.22, gl, 0, 0.13, 0, 16); glass.castShadow = false;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; box(g, 0.012, 0.24, 0.012, mt, Math.cos(a) * 0.08, 0.13, Math.sin(a) * 0.08); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 16), mt); ring.position.y = 0.33; g.add(ring); g.userData.glass = gl; return g; }
export function makeStove() { const g = new THREE.Group(); const mt = metal(0x2e2e2c, 0.6); cyl(g, 0.24, 0.24, 0.6, mt, 0, 0.42, 0, 24); for (const a of [0.6, 2.6, 4.6]) box(g, 0.04, 0.14, 0.04, mt, Math.cos(a) * 0.17, 0.07, Math.sin(a) * 0.17);
  const door = box(g, 0.2, 0.14, 0.03, new THREE.MeshStandardMaterial({ color: 0xff8a30, emissive: 0xff5010, emissiveIntensity: 2.0 }), 0, 0.35, 0.235); door.castShadow = false;
  cyl(g, 0.07, 0.07, 1.9, mt, 0, 1.65, 0, 14); shadowAll(g); door.castShadow = false; return g; }
export function makeCrate(w, h, d, label) { const g = new THREE.Group(); const m = woodM(0xc8a070); box(g, w, h, d, m, 0, h / 2, 0, 0.01);
  for (const y of [0.06, h - 0.06]) box(g, w + 0.01, 0.05, d + 0.01, woodM(0x9a7448), 0, y, 0);
  if (label) { const t = canvasTex(256, 96, (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(30,30,30,0.85)'; c.font = '800 40px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, W / 2, H / 2); });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, w * 0.34), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9 })); p.position.set(0, h * 0.5, d / 2 + 0.006); g.add(p); }
  shadowAll(g); return g; }
export function makeMap() { const t = canvasTex(256, 192, (c, w, h) => { c.fillStyle = '#e8dcb8'; c.fillRect(0, 0, w, h); const r = rng(9); c.strokeStyle = '#6a8ac8'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 120); c.bezierCurveTo(80, 90, 140, 160, 256, 110); c.stroke();
    c.strokeStyle = 'rgba(90,120,70,0.6)'; c.lineWidth = 2; for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(40 + r() * 180, 30 + r() * 130, 14 + r() * 20, 8 + r() * 12, r() * 3, 0, 7); c.stroke(); }
    c.strokeStyle = '#d83a2a'; c.lineWidth = 5; c.beginPath(); c.moveTo(40, 60); c.lineTo(120, 80); c.lineTo(190, 50); c.stroke(); c.fillStyle = '#d83a2a'; c.beginPath(); c.moveTo(200, 45); c.lineTo(185, 40); c.lineTo(188, 58); c.fill(); c.strokeStyle = '#5a4a30'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.6), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); m.receiveShadow = true; return m; }
export function makePhone() { const g = new THREE.Group(); box(g, 0.26, 0.18, 0.18, woodM(0x6a4a2a), 0, 0.09, 0, 0.01); const rcv = box(g, 0.22, 0.04, 0.05, sm(0x1a1a1a), 0, 0.2, 0.0, 0.015); for (const s of [-1, 1]) box(g, 0.05, 0.05, 0.06, sm(0x1a1a1a), s * 0.1, 0.2, 0.0, 0.015); cyl(g, 0.03, 0.03, 0.03, metal(0x888880), 0.15, 0.1, 0.0, 12).rotation.z = Math.PI / 2; return g; }
export function makeMug() { const g = new THREE.Group(); const m = sm(0x3a5a8a, { roughness: 0.3 }); cyl(g, 0.045, 0.042, 0.1, m, 0, 0.05, 0, 18); const hd = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 12, Math.PI), m); hd.position.set(0.05, 0.05, 0); hd.rotation.z = -Math.PI / 2; g.add(hd); cyl(g, 0.046, 0.046, 0.008, sm(0xf0f0f0), 0, 0.1, 0, 18); shadowAll(g); return g; }
export function makeSandbag() { const geo = new THREE.SphereGeometry(0.3, 16, 10); geo.scale(1.3, 0.45, 0.75); return new THREE.Mesh(geo, sm(0xb0a070, { roughness: 0.95 })); }
export function makeMagnifier() { const g = new THREE.Group(); const mt = metal(0x2a2a2a, 0.4); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 24), metal(0xc8a040, 0.3)); g.add(ring);
  const gl = new THREE.Mesh(new THREE.CircleGeometry(0.07, 24), new THREE.MeshPhysicalMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.35, roughness: 0.05, side: THREE.DoubleSide })); g.add(gl);
  const h = box(g, 0.024, 0.13, 0.024, sm(0x5a3418), 0, -0.14, 0, 0.008); shadowAll(g); gl.castShadow = false; return g; }
export function makeRope() { const g = new THREE.Group(); const m = sm(0xc8a870, { roughness: 1 }); for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 8, 28), m); r.rotation.x = Math.PI / 2; r.position.y = i * 0.07; r.scale.set(1, 0.78, 1); g.add(r); } shadowAll(g); return g; }

// ---------- soldier kit (grey uniform) ----------
export function fieldCap(col) { // M43-style field cap with a short visor
  const g = new THREE.Group(); const m = sm(col); const top = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.335, 0.17, 32), m); top.position.y = 0.085; top.scale.z = 1.08; g.add(top);
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.315, 32, 8, 0, Math.PI * 2, 0, 0.35), m); crown.position.y = 0.06; crown.scale.set(1, 0.6, 1.08); g.add(crown);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.345, 0.075, 32, 1, true), sm(col, { side: THREE.DoubleSide })); band.position.y = 0.035; band.scale.z = 1.08; g.add(band);
  const vis = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.025, 24, 1, false, -Math.PI / 2.2, Math.PI / 1.1), m); vis.position.set(0, 0.0, 0.2); vis.scale.set(1, 1, 0.75); vis.rotation.x = 0.18; g.add(vis);
  for (const x of [-0.04, 0.04]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), sm(0x8a8a80)); b.position.set(x, 0.035, 0.365); g.add(b); }
  const ck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.01, 16), sm(0xe8e0d0)); ck.rotation.x = Math.PI / 2; ck.position.set(0, 0.12, 0.355); g.add(ck);
  shadowAll(g); return g; }
export function steelHelmet(col) { const pts = [[0.001, 0.36], [0.13, 0.35], [0.24, 0.3], [0.32, 0.2], [0.35, 0.08], [0.355, 0.0], [0.38, -0.06], [0.42, -0.1]].map(([x, y]) => new THREE.Vector2(x, y));
  const geo = new THREE.LatheGeometry(pts, 40); const g = new THREE.Group(); const m = new THREE.Mesh(geo, sm(col, { roughness: 0.6, side: THREE.DoubleSide })); m.scale.set(1.02, 1, 1.1); g.add(m); shadowAll(g); return g; }

// short military haircut: smooth cap of hair following the skull, hairline above the brows, sideburns, nape
let strandsT = null;
function strands() { if (strandsT) return strandsT; strandsT = canvasTex(256, 256, (g, w, h) => { const r = rng(61); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h; g.strokeStyle = r() > 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.3)'; g.lineWidth = 1 + r() * 1.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 3, y + 8, x + (r() - 0.5) * 6, y + 14 + r() * 12); g.stroke(); } }, [3, 2]); return strandsT; }
export function makeHair(col, { front = 0.3, side = 0.5, back = 0.66, R = 0.314 } = {}) {
  const geo = new THREE.SphereGeometry(R, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.7); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = V3(p.getX(i), p.getY(i), p.getZ(i)); const th = Math.acos(clamp(v.y / R, -1, 1)); const az = Math.atan2(v.x, v.z); // az 0 = front
    const fr = Math.cos(az); const lim = Math.PI * (fr > 0 ? lerp(side, front, fr * fr) : lerp(side, back, fr * fr)); const tt = Math.min(th, lim); const rr = R * (th > lim ? 0.97 : 1);
    p.setXYZ(i, Math.sin(tt) * Math.sin(az) * rr, Math.cos(tt) * rr, Math.sin(tt) * Math.cos(az) * rr); }
  geo.computeVertexNormals(); geo.scale(1.0, 1.08, 0.97);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, map: strands(), roughness: 0.75 })); m.castShadow = true; m.receiveShadow = true; m.position.y = 0.3; return m; }
