// Models for «Бункер из автобуса»: school bus (cutaway-ready), excavator, truck crane, houses, fences, junkyard props.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, hash, rng, canvasTex } from '../lib.js';

export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const sm = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.65, ...extra });
export const metal = (color, r = 0.35) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: 0.75 });
export const RB = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const shadowAll = (g, recv = true) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = recv; } }); return g; };
export function box(parent, w, h, d, mat, x, y, z, r = 0) { const m = new THREE.Mesh(r ? RB(w, h, d, r) : new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; }
export function cyl(parent, r0, r1, h, mat, x, y, z, seg = 20) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat); m.position.set(x, y, z); parent.add(m); return m; }

// rust / dirt blotches on a canvas
function rust(g, w, h, r, n, scale = 1) {
  for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, rr = (8 + r() * 34) * scale; g.fillStyle = ['rgba(120,60,25,0.75)', 'rgba(150,80,30,0.6)', 'rgba(90,45,20,0.7)'][i % 3]; g.beginPath(); for (let k = 0; k < 11; k++) { const a = k / 11 * 6.283; const q = rr * (0.5 + r() * 0.7); k ? g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.7) : g.moveTo(x + q, y); } g.closePath(); g.fill();
    g.fillStyle = 'rgba(70,35,15,0.5)'; for (let k = 0; k < 8; k++) g.fillRect(x + (r() - 0.5) * rr * 1.6, y + (r() - 0.5) * rr, 2 + r() * 3, 2 + r() * 3); }
}
function scratches(g, w, h, r, n, col = 'rgba(60,40,20,0.35)') { g.strokeStyle = col; for (let i = 0; i < n; i++) { g.lineWidth = 1 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 120, y + (r() - 0.5) * 20); g.stroke(); } }

// ================= SCHOOL BUS =================
// local frame: x along the bus (front = +x), y up from the ground, z across (+z = side facing the camera)
export const BUS = { x0: -3.8, x1: 2.8, hx: 3.9, W: 2.4, floor: 0.82, wall0: 0.55, roof0: 2.72, roof1: 2.95, HX: -1.75, HS: 0.82, shaftTop: 4.1, ribs: [-3.35, -2.55, -0.85, -0.05, 0.75, 1.55, 2.35] };
export function makeBus() {
  const B = BUS; const g = new THREE.Group(); const L = B.x1 - B.x0, H = B.roof0 - B.wall0, Z = B.W / 2;
  const yellow = sm(0xf2b01e, { roughness: 0.55 }), black = sm(0x1c1c1e, { roughness: 0.6 }), chrome = metal(0xc8ccd0, 0.25), rubber = sm(0x1a1a1a, { roughness: 0.9 });
  // side texture: yellow paint, rubrails, windows, lettering, rust
  const sideT = canvasTex(1536, 512, (c, w, h) => { const r = rng(11); const Y = (y) => (B.roof0 - y) / H * h; const X = (x) => (x - B.x0) / L * w;
    c.fillStyle = '#f2b01e'; c.fillRect(0, 0, w, h); const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.12)'); gr.addColorStop(0.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(60,40,10,0.35)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 9; k++) { c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(X(B.x0 + k * L / 8), 0, 3, h); for (let j = 0; j < 14; j++) { c.fillStyle = 'rgba(80,50,0,0.35)'; c.beginPath(); c.arc(X(B.x0 + k * L / 8) + 8, 10 + j * h / 14, 2.5, 0, 7); c.fill(); } }
    // windows
    const wy0 = Y(2.45), wy1 = Y(1.55); const n = 8; const ww = (w - 60) / n;
    for (let i = 0; i < n; i++) { const x0 = 30 + i * ww + 8, x1 = x0 + ww - 16; c.fillStyle = '#2a2a2c'; c.beginPath(); c.roundRect(x0 - 6, wy0 - 6, x1 - x0 + 12, wy1 - wy0 + 12, 14); c.fill();
      const gg = c.createLinearGradient(0, wy0, 0, wy1); gg.addColorStop(0, '#4a5e74'); gg.addColorStop(1, '#1e2a38'); c.fillStyle = gg; c.beginPath(); c.roundRect(x0, wy0, x1 - x0, wy1 - wy0, 10); c.fill();
      c.save(); c.clip(); c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.moveTo(x0 + 20, wy1); c.lineTo(x0 + 60, wy0); c.lineTo(x0 + 85, wy0); c.lineTo(x0 + 45, wy1); c.fill(); c.restore();
      c.fillStyle = '#2a2a2c'; c.fillRect(x0, (wy0 + wy1) / 2 - 4, x1 - x0, 8); if (i === 2) { c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x0 + 10, wy0 + 12); c.lineTo(x0 + 70, wy1 - 20); c.lineTo(x0 + 40, wy1 - 6); c.moveTo(x0 + 70, wy1 - 20); c.lineTo(x1 - 8, wy0 + 30); c.stroke(); } }
    // rubrails
    for (const y of [1.42, 1.08, 0.78]) { c.fillStyle = '#151515'; c.fillRect(0, Y(y) - 9, w, 18); c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(0, Y(y) - 9, w, 3); }
    c.fillStyle = '#151515'; c.font = '800 64px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ШКОЛЬНЫЙ АВТОБУС', w * 0.5, Y(1.25));
    // wheel arch (rear wheel)
    c.fillStyle = '#121212'; c.beginPath(); c.arc(X(-2.4), h + 6, 0.62 / H * h, Math.PI, 0); c.fill();
    rust(c, w, h, r, 26); scratches(c, w, h, r, 60);
    const dg = c.createLinearGradient(0, h * 0.75, 0, h); dg.addColorStop(0, 'rgba(90,60,30,0)'); dg.addColorStop(1, 'rgba(90,60,30,0.55)'); c.fillStyle = dg; c.fillRect(0, h * 0.75, w, h * 0.25);
  });
  const sideM = new THREE.MeshStandardMaterial({ map: sideT, roughness: 0.55, metalness: 0.1 });
  // interior wall textures (old & cozy)
  const inOld = canvasTex(1536, 512, (c, w, h) => { const r = rng(4); c.fillStyle = '#d8d2c0'; c.fillRect(0, 0, w, h); const Y = (y) => (B.roof0 - y) / H * h; const n = 8, ww = (w - 60) / n; for (let i = 0; i < n; i++) { const x0 = 30 + i * ww + 8; c.fillStyle = '#6a4a2e'; c.fillRect(x0, Y(2.45), ww - 16, Y(1.55) - Y(2.45)); } rust(c, w, h, r, 10, 0.6); });
  const inCozy = canvasTex(1536, 512, (c, w, h) => { const r = rng(5); for (let x = 0; x < w; x += 48) { c.fillStyle = ['#a8703e', '#9a6434', '#b37a44', '#8f5c30'][(x / 48) % 4]; c.fillRect(x, 0, 48, h); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x, 0, 3, h); for (let k = 0; k < 6; k++) { c.strokeStyle = 'rgba(60,30,10,0.25)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 8 + r() * 30, r() * h); c.quadraticCurveTo(x + r() * 48, r() * h, x + 8 + r() * 30, r() * h); c.stroke(); } }
    const Y = (y) => (B.roof0 - y) / H * h; const n = 8, ww = (w - 60) / n; for (let i = 0; i < n; i++) { if (i === 3 || i === 4) continue; const x0 = 30 + i * ww + 8, x1 = x0 + ww - 16; c.fillStyle = '#c0392b'; c.fillRect(x0 - 6, Y(2.5), x1 - x0 + 12, Y(1.5) - Y(2.5)); for (let k = 0; k < 8; k++) { c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x0 - 6, Y(2.5) + k * 16, x1 - x0 + 12, 4); c.fillRect(x0 - 6 + k * 22, Y(2.5), 4, Y(1.5) - Y(2.5)); } c.fillStyle = 'rgba(0,0,0,0.25)'; for (let k = 1; k < 5; k++) c.fillRect(x0 - 6 + k * (x1 - x0 + 12) / 5, Y(2.5), 3, Y(1.5) - Y(2.5)); }
    // framed picture between curtains
    const px = 30 + 3 * ww + 30, pw = ww * 2 - 60; c.fillStyle = '#5a3a1a'; c.fillRect(px - 10, Y(2.4) - 10, pw + 20, Y(1.7) - Y(2.4) + 20); c.fillStyle = '#9fd4ff'; c.fillRect(px, Y(2.4), pw, Y(1.7) - Y(2.4)); c.fillStyle = '#5f9a3c'; c.beginPath(); c.moveTo(px, Y(1.85)); c.quadraticCurveTo(px + pw / 2, Y(2.15), px + pw, Y(1.9)); c.lineTo(px + pw, Y(1.7)); c.lineTo(px, Y(1.7)); c.fill(); c.fillStyle = '#ffd21f'; c.beginPath(); c.arc(px + pw * 0.75, Y(2.25), 18, 0, 7); c.fill();
    c.fillStyle = '#5a3a1a'; c.font = '800 30px Mont'; c.textAlign = 'center'; c.fillText('ДОМ, МИЛЫЙ БУНКЕР', px + pw / 2, Y(1.62));
  });
  const inM = new THREE.MeshStandardMaterial({ map: inOld, roughness: 0.8 }); g.userData.inTex = [inOld, inCozy]; g.userData.inM = inM;
  // walls
  const near = new THREE.Mesh(new THREE.BoxGeometry(L, H, 0.06), [yellow, yellow, yellow, yellow, sideM, inM]); near.position.set((B.x0 + B.x1) / 2, (B.wall0 + B.roof0) / 2, Z - 0.03); g.add(near);
  const far = new THREE.Mesh(new THREE.BoxGeometry(L, H, 0.06), [yellow, yellow, yellow, yellow, inM, sideM]); far.position.set((B.x0 + B.x1) / 2, (B.wall0 + B.roof0) / 2, -Z + 0.03); g.add(far);
  // rear wall with emergency door
  const rearT = canvasTex(512, 512, (c, w, h) => { const r = rng(8); c.fillStyle = '#f2b01e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1a1a1a'; c.lineWidth = 8; c.strokeRect(w * 0.3, h * 0.1, w * 0.4, h * 0.82); c.fillStyle = '#26323e'; c.fillRect(w * 0.34, h * 0.14, w * 0.32, h * 0.3); for (const sx of [0.12, 0.88]) { c.fillStyle = '#d82a1a'; c.beginPath(); c.arc(w * sx, h * 0.2, 30, 0, 7); c.fill(); } c.fillStyle = '#151515'; c.font = '800 34px Mont'; c.textAlign = 'center'; c.fillText('АВАРИЙНЫЙ', w / 2, h * 0.56); c.fillText('ВЫХОД', w / 2, h * 0.63); rust(c, w, h, r, 8); });
  const rearM = new THREE.MeshStandardMaterial({ map: rearT, roughness: 0.55 });
  const rear = new THREE.Mesh(new THREE.BoxGeometry(0.06, H, B.W), [yellow, rearM, yellow, yellow, yellow, yellow]); rear.position.set(B.x0 + 0.03, (B.wall0 + B.roof0) / 2, 0); g.add(rear);
  // front wall: windshield + route sign
  const frontT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#f2b01e'; c.fillRect(0, 0, w, h); const gg = c.createLinearGradient(0, 0, 0, h); gg.addColorStop(0, '#5a7088'); gg.addColorStop(1, '#1e2a38'); c.fillStyle = '#1a1a1a'; c.beginPath(); c.roundRect(w * 0.05, h * 0.18, w * 0.9, h * 0.42, 20); c.fill(); c.fillStyle = gg; c.beginPath(); c.roundRect(w * 0.07, h * 0.2, w * 0.86, h * 0.38, 16); c.fill(); c.fillStyle = '#1a1a1a'; c.fillRect(w * 0.49, h * 0.2, w * 0.02, h * 0.38); c.fillStyle = 'rgba(255,255,255,0.2)'; c.beginPath(); c.moveTo(w * 0.15, h * 0.58); c.lineTo(w * 0.3, h * 0.2); c.lineTo(w * 0.38, h * 0.2); c.lineTo(w * 0.23, h * 0.58); c.fill(); });
  const frontM = new THREE.MeshStandardMaterial({ map: frontT, roughness: 0.4 });
  const front = new THREE.Mesh(new THREE.BoxGeometry(0.06, H, B.W), [frontM, yellow, yellow, yellow, yellow, yellow]); front.position.set(B.x1 - 0.03, (B.wall0 + B.roof0) / 2, 0); g.add(front);
  const routeT = canvasTex(512, 96, (c, w, h) => { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffb21f'; c.shadowColor = '#ff9a1f'; c.shadowBlur = 12; c.font = '800 62px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', w / 2, h / 2 + 3); c.shadowBlur = 0; c.fillStyle = 'rgba(0,0,0,0.35)'; for (let x = 0; x < w; x += 5) c.fillRect(x, 0, 1, h); for (let y = 0; y < h; y += 5) c.fillRect(0, y, w, 1); });
  const route = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 1.5), [new THREE.MeshStandardMaterial({ map: routeT, emissive: 0xffffff, emissiveMap: routeT, emissiveIntensity: 0.6 }), black, black, black, black, black]); route.position.set(B.x1 + 0.01, 2.5, 0); g.add(route);
  // floor + roof (roof split around the hatch)
  const floorT = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#3a3c3a'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 10) { c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(0, y, w, 3); } }, [4, 2]);
  const floorM = new THREE.MeshStandardMaterial({ map: floorT, roughness: 0.9 }); g.userData.floorM = floorM;
  box(g, L, 0.14, B.W - 0.08, floorM, (B.x0 + B.x1) / 2, B.floor - 0.07, 0);
  const roofM = sm(0xf3ecd8, { roughness: 0.6 }); const RY = (B.roof0 + B.roof1) / 2, RT = B.roof1 - B.roof0; const hs = B.HS / 2;
  box(g, B.HX - hs - B.x0 + 0.05, RT, B.W + 0.04, roofM, (B.x0 - 0.05 + B.HX - hs) / 2, RY, 0, 0.06);
  box(g, B.x1 + 0.05 - (B.HX + hs), RT, B.W + 0.04, roofM, (B.x1 + 0.05 + B.HX + hs) / 2, RY, 0, 0.06);
  for (const s of [-1, 1]) box(g, B.HS, RT, Z + 0.02 - hs, roofM, B.HX, RY, s * (hs + (Z + 0.02 - hs) / 2));
  const plug = box(g, B.HS, RT, B.HS, roofM, B.HX, RY, 0); g.userData.plug = plug;
  const cutM = new THREE.MeshBasicMaterial({ color: 0xffa030, toneMapped: false }); g.userData.cutM = cutM; const cuts = [];
  for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(1, 0.012, 0.025), cutM); c.geometry.translate(0.5, 0, 0); const P = [[-hs, -hs], [hs, -hs], [hs, hs], [-hs, hs]][k]; c.position.set(B.HX + P[0], B.roof1 + 0.004, P[1]); c.rotation.y = -k * Math.PI / 2; g.add(c); cuts.push(c); } g.userData.cuts = cuts;
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, L + 0.08, 16), yellow); e.rotation.z = Math.PI / 2; e.position.set((B.x0 + B.x1) / 2, B.roof0 + 0.02, s * (Z - 0.02)); g.add(e); }
  // roof lights (amber/red)
  for (const [x, col] of [[B.x1 - 0.15, 0xffa020], [B.x0 + 0.15, 0xd82a1a]]) for (const s of [-0.6, 0.6]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.25 })); l.position.set(x, B.roof0 - 0.1, s); l.scale.set(0.6, 1, 1); g.add(l); }
  // hood + grille + bumper + lights
  const hoodL = B.hx - B.x1; const hood = new THREE.Group(); g.add(hood);
  box(hood, hoodL, 0.95, 2.04, yellow, B.x1 + hoodL / 2, 1.05, 0, 0.14);
  const grilleT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#1a1a1a'; c.fillRect(0, 0, w, h); for (let y = 20; y < h - 10; y += 22) { c.fillStyle = '#9aa0a6'; c.fillRect(20, y, w - 40, 9); } c.strokeStyle = '#c8ccd0'; c.lineWidth = 12; c.strokeRect(10, 10, w - 20, h - 20); });
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.62), new THREE.MeshStandardMaterial({ map: grilleT, roughness: 0.4, metalness: 0.4 })); grille.rotation.y = Math.PI / 2; grille.position.set(B.hx + 0.005, 1.02, 0); hood.add(grille);
  for (const s of [-1, 1]) { const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 20), chrome); hl.rotation.z = Math.PI / 2; hl.position.set(B.hx, 1.08, s * 0.72); hood.add(hl); const gl = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), new THREE.MeshStandardMaterial({ color: 0xfff6d0, emissive: 0xfff0c0, emissiveIntensity: 0.3 })); gl.rotation.y = Math.PI / 2; gl.position.set(B.hx + 0.045, 1.08, s * 0.72); hood.add(gl); }
  const bumper = new THREE.Group(); box(bumper, 0.2, 0.24, 2.36, black, 0, 0, 0, 0.05); bumper.position.set(B.hx + 0.06, 0.6, 0); g.add(bumper); g.userData.bumper = bumper;
  box(g, 0.2, 0.24, 2.36, black, B.x0 - 0.08, 0.6, 0, 0.05);
  // stop arm (folded) + mirrors
  const stopT = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#d0201a'; c.beginPath(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; c.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); } c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke(); c.fillStyle = '#fff'; c.font = '800 34px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('СТОП', 64, 66); });
  const stop = new THREE.Mesh(new THREE.CircleGeometry(0.2, 8), new THREE.MeshStandardMaterial({ map: stopT, side: THREE.DoubleSide })); stop.position.set(B.x1 - 0.5, 1.75, Z + 0.02); g.add(stop);
  for (const s of [-1, 1]) { const arm = box(g, 0.04, 0.04, 0.35, black, B.x1 + 0.15, 2.2, s * (Z + 0.15)); const mr = box(g, 0.06, 0.32, 0.2, black, B.x1 + 0.2, 2.1, s * (Z + 0.33), 0.03); }
  // wheels
  const wheels = []; const hubM = metal(0xb8bcc0, 0.3);
  for (const x of [-2.4, 3.2]) for (const s of [-1, 1]) { const w = new THREE.Group(); const tire = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.15, 14, 32), rubber); w.add(tire); const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 24), rubber); disc.rotation.x = Math.PI / 2; w.add(disc); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.24, 20), hubM); hub.rotation.x = Math.PI / 2; w.add(hub);
    for (let k = 0; k < 6; k++) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), metal(0x666666)); n.position.set(Math.cos(k * 1.047) * 0.12, Math.sin(k * 1.047) * 0.12, 0.12 * s); w.add(n); }
    w.position.set(x, 0.5, s * (Z - 0.12)); g.add(w); wheels.push(w);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.07, 8, 20, Math.PI), black); arch.position.set(x, 0.55, s * (Z + 0.01)); if (x > B.x1) arch.position.z = s * 1.03; g.add(arch); }
  g.userData.wheels = wheels;
  // ------- hatch: shaft (installed later), lid, ladder -------
  const steel = metal(0x6a7078, 0.45); const hatch = new THREE.Group(); g.add(hatch); g.userData.hatch = hatch; const SH = B.shaftTop - B.roof1 + 0.05, sy = B.roof1 - 0.05 + SH / 2;
  for (const [w, d, x, z] of [[0.06, 0.92, -0.43, 0], [0.06, 0.92, 0.43, 0], [0.92, 0.06, 0, -0.43], [0.92, 0.06, 0, 0.43]]) box(hatch, w, SH, d, steel, B.HX + x, sy, z);
  const collar = box(hatch, 1.06, 0.1, 1.06, steel, B.HX, B.shaftTop - 0.02, 0, 0.02);
  const lidPivot = new THREE.Group(); lidPivot.position.set(B.HX, B.shaftTop + 0.04, -0.5); hatch.add(lidPivot); g.userData.lid = lidPivot;
  { const lid = box(lidPivot, 1.0, 0.07, 1.0, metal(0x5a6068, 0.4), 0, 0, 0.5, 0.02); const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 24), metal(0xb03a2a, 0.4)); wheel.rotation.x = Math.PI / 2; wheel.position.set(0, 0.07, 0.5); lidPivot.add(wheel); const sp = box(lidPivot, 0.32, 0.03, 0.03, metal(0xb03a2a, 0.4), 0, 0.07, 0.5); const sp2 = box(lidPivot, 0.03, 0.03, 0.32, metal(0xb03a2a, 0.4), 0, 0.07, 0.5); for (const sx of [-0.35, 0.35]) box(lidPivot, 0.12, 0.06, 0.08, steel, sx, 0, 0.02); }
  const ladder = new THREE.Group(); hatch.add(ladder); for (const s of [-0.22, 0.22]) box(ladder, 0.05, B.shaftTop - B.floor, 0.05, steel, B.HX + s, (B.shaftTop + B.floor) / 2, -0.36); for (let y = B.floor + 0.3; y < B.shaftTop - 0.1; y += 0.32) box(ladder, 0.44, 0.035, 0.035, steel, B.HX, y, -0.36);
  // ------- steel ribs (arched frames over the roof) -------
  const ribM = metal(0x55606a, 0.5); const ribs = [];
  for (const x of B.ribs) { const r = new THREE.Group(); const top = box(r, 0.14, 0.16, B.W + 0.5, ribM, 0, B.roof1 + 0.1, 0); for (const s of [-1, 1]) { box(r, 0.14, B.roof1 + 0.18 - 2.45, 0.14, ribM, 0, (B.roof1 + 0.18 + 2.45) / 2, s * (Z + 0.17)); const gus = box(r, 0.1, 0.42, 0.1, ribM, 0, B.roof1 - 0.08, s * (Z + 0.04)); gus.rotation.x = s * 0.75; }
    for (const s of [-1, 1]) for (const y of [2.6]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 8), metal(0x888888)); b.rotation.x = Math.PI / 2; b.position.set(0, y, s * (Z + 0.25)); r.add(b); }
    r.position.x = x; g.add(r); ribs.push(r); }
  g.userData.ribs = ribs;
  // ------- cozy interior -------
  const cozy = new THREE.Group(); g.add(cozy); g.userData.cozy = cozy; const FY = B.floor;
  const lamT = canvasTex(512, 256, (c, w, h) => { const r = rng(3); for (let y = 0; y < h; y += 32) for (let x = -(y % 64) * 2; x < w; x += 128) { c.fillStyle = ['#c89058', '#b8804a', '#d49a62', '#a87040'][Math.floor(r() * 4)]; c.fillRect(x, y, 126, 30); c.fillStyle = 'rgba(80,40,10,0.2)'; for (let k = 0; k < 3; k++) c.fillRect(x + r() * 120, y + 4 + r() * 20, 30 + r() * 40, 2); } }, [3, 1.2]);
  g.userData.lamT = lamT; g.userData.floorOld = floorT;
  const rugT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#2f5a7a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e8d8b0'; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28); for (let k = 0; k < 5; k++) { c.strokeStyle = k % 2 ? '#c0392b' : '#e8d8b0'; c.lineWidth = 6; c.strokeRect(40 + k * 16, 40 + k * 16, w - 80 - k * 32, h - 80 - k * 32); } });
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), new THREE.MeshStandardMaterial({ map: rugT, roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0.8, FY + 0.006, 0.1); cozy.add(rug);
  // sofa (against the far wall, facing +z)
  const sofaM = sm(0x7a3a2a, { roughness: 0.85 }); const sofa = new THREE.Group(); cozy.add(sofa); sofa.position.set(0.55, FY, -0.72);
  box(sofa, 1.9, 0.42, 0.75, sofaM, 0, 0.21, 0, 0.08); box(sofa, 1.9, 0.7, 0.22, sofaM, 0, 0.62, -0.3, 0.09); for (const s of [-1, 1]) box(sofa, 0.22, 0.6, 0.78, sofaM, s * 1.0, 0.35, 0, 0.09); for (const s of [-1, 1]) box(sofa, 0.82, 0.14, 0.62, sm(0x8e4632, { roughness: 0.9 }), s * 0.43, 0.48, 0.05, 0.06);
  const pillow = box(sofa, 0.34, 0.34, 0.12, sm(0xe8c84a), -0.72, 0.68, -0.12, 0.06); pillow.rotation.z = 0.3;
  g.userData.sofaSeatY = FY + 0.55;
  // TV on a stand at the front end, turned toward the sofa
  const tv = new THREE.Group(); cozy.add(tv); tv.position.set(2.25, FY, 0.0); tv.rotation.y = -1.05;
  box(tv, 0.9, 0.5, 0.4, sm(0x4a3020), 0, 0.25, 0, 0.03); const scr = new THREE.Group(); scr.position.y = 0.95; tv.add(scr); box(scr, 1.1, 0.66, 0.06, sm(0x111111, { roughness: 0.3 }), 0, 0, 0, 0.02);
  const scrM = new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false }); const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.58), scrM); screen.position.z = 0.032; scr.add(screen); g.userData.screen = scrM;
  const consoleB = box(tv, 0.36, 0.08, 0.26, sm(0x1a1a1a, { roughness: 0.3 }), 0, 0.54, 0.02, 0.02); const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0x2a6aff, toneMapped: false })); led.position.set(0.15, 0.54, 0.16); tv.add(led); g.userData.led = led; g.userData.consoleBox = consoleB;
  // coffee table with popcorn + soda
  const tbl = new THREE.Group(); cozy.add(tbl); tbl.position.set(0.7, FY, 0.25); box(tbl, 0.9, 0.05, 0.45, sm(0x6a4424), 0, 0.38, 0, 0.02); for (const [x, z] of [[-0.4, -0.18], [0.4, -0.18], [-0.4, 0.18], [0.4, 0.18]]) box(tbl, 0.04, 0.36, 0.04, sm(0x4a2e18), x, 0.18, z);
  const pop = new THREE.Group(); tbl.add(pop); pop.position.set(-0.2, 0.41, 0); { const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.2, 16, 1, true), new THREE.MeshStandardMaterial({ map: canvasTex(128, 64, (c, w, h) => { for (let x = 0; x < w; x += 16) { c.fillStyle = (x / 16) % 2 ? '#d82a1a' : '#ffffff'; c.fillRect(x, 0, 16, h); } }), side: THREE.DoubleSide })); bk.position.y = 0.1; pop.add(bk); for (let k = 0; k < 14; k++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03, 0), sm(0xfff2c0)); p.position.set((hash(k) - 0.5) * 0.15, 0.2 + hash(k * 3) * 0.05, (hash(k * 7) - 0.5) * 0.15); pop.add(p); } }
  for (const [x, col] of [[0.15, 0xd82a1a], [0.28, 0x2a8a3a]]) cyl(tbl, 0.035, 0.035, 0.13, sm(col, { metalness: 0.5, roughness: 0.3 }), x, 0.47, 0.05, 14);
  // bunk at the rear + shelf with supplies + fridge
  const bunk = new THREE.Group(); cozy.add(bunk); bunk.position.set(-3.15, FY, -0.55); for (const y of [0.45, 1.45]) { box(bunk, 1.1, 0.08, 0.95, sm(0x6a4424), 0, y, 0); box(bunk, 1.0, 0.14, 0.88, sm(0xe8e2d0), 0, y + 0.11, 0, 0.05); box(bunk, 0.95, 0.06, 0.86, sm(0x3a6a8a), 0.08, y + 0.2, 0, 0.03); box(bunk, 0.3, 0.12, 0.5, sm(0xf4f0e4), -0.35, y + 0.24, 0, 0.05); } for (const [x, z] of [[-0.52, -0.44], [0.52, -0.44], [-0.52, 0.44], [0.52, 0.44]]) box(bunk, 0.06, 1.9, 0.06, sm(0x5a3a1a), x, 0.95, z);
  const shelf = new THREE.Group(); cozy.add(shelf); shelf.position.set(-2.35, FY, -0.95); for (const y of [0.35, 0.85, 1.35, 1.85]) box(shelf, 0.9, 0.04, 0.32, sm(0x8a6038), 0, y, 0); for (const s of [-1, 1]) box(shelf, 0.04, 1.9, 0.32, sm(0x6a4424), s * 0.45, 0.95, 0);
  const canCols = [0xc0392b, 0x2a6a9a, 0xe8b01e, 0x3a8a3a, 0xd8d8d8];
  for (const y of [0.37, 0.87, 1.37]) for (let k = 0; k < 6; k++) cyl(shelf, 0.05, 0.05, 0.14, sm(canCols[(k + y * 10) % 5 | 0], { metalness: 0.5, roughness: 0.4 }), -0.33 + k * 0.13, y + 0.09, 0.02, 12);
  for (let k = 0; k < 4; k++) { const b = cyl(shelf, 0.06, 0.06, 0.3, new THREE.MeshStandardMaterial({ color: 0x8ac8ff, transparent: true, opacity: 0.7, roughness: 0.1 }), -0.3 + k * 0.2, 1.87 + 0.15, 0.0, 14); }
  const fridge = new THREE.Group(); cozy.add(fridge); fridge.position.set(2.1, FY, -0.85); box(fridge, 0.6, 0.9, 0.5, sm(0xe8e8e8, { roughness: 0.3 }), 0, 0.45, 0, 0.05); box(fridge, 0.03, 0.4, 0.03, metal(0x999999), 0.22, 0.6, 0.26);
  // ceiling lamps + string lights (emissive), lit via cozy lights in the story
  const lampM = new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0xffd890, emissiveIntensity: 0 }); g.userData.lampM = lampM;
  for (const x of [-2.6, -0.4, 1.6]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.05, 20), lampM); l.position.set(x, B.roof0 - 0.03, 0); cozy.add(l); }
  const bulbM = new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffb050, emissiveIntensity: 0 }); g.userData.bulbM = bulbM; const bulbCols = [0xffb050, 0xff6a6a, 0x6ad0ff, 0x9aff6a];
  for (let k = 0; k < 26; k++) { const x = B.x0 + 0.3 + k * (L - 0.6) / 25; const y = B.roof0 - 0.12 - Math.abs(Math.sin(k * Math.PI / 4)) * 0.12; const m = bulbM.clone(); m.color.setHex(bulbCols[k % 4]); m.emissive.setHex(bulbCols[k % 4]); const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), m); b.position.set(x, y, -Z + 0.1); cozy.add(b); m.userData.string = true; }
  g.userData.bulbMats = []; cozy.traverse((o) => { if (o.isMesh && o.material.userData.string) g.userData.bulbMats.push(o.material); });
  // gamepad (attached to the hero's hands in the story)
  const pad = new THREE.Group(); { const b = new THREE.Mesh(RB(0.17, 0.045, 0.09, 0.02), sm(0x222226, { roughness: 0.4 })); pad.add(b); for (const s of [-1, 1]) { const gp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), sm(0x222226)); gp.position.set(s * 0.07, -0.005, -0.03); pad.add(gp); } for (const [x, col] of [[0.04, 0xd82a1a], [0.055, 0x2a8a3a], [-0.045, 0x888888]]) { const bt = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 4), sm(col)); bt.position.set(x, 0.025, 0.005); pad.add(bt); } }
  g.userData.pad = pad;
  // price sign (junkyard)
  const priceT = canvasTex(256, 160, (c, w, h) => { c.fillStyle = '#c8a26a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a6a3a'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#d0201a'; c.font = '800 86px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$150', w / 2, h / 2 + 4); c.fillStyle = 'rgba(200,200,200,0.7)'; c.fillRect(20, 4, 50, 18); c.fillRect(w - 70, h - 22, 50, 18); });
  const price = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.47), new THREE.MeshStandardMaterial({ map: priceT, roughness: 0.9 })); price.position.set(-1.4, 2.0, Z + 0.012); price.rotation.z = 0.06; g.add(price); g.userData.price = price;
  shadowAll(g); [rug, screen].forEach((m) => (m.castShadow = false));
  g.userData.near = near; g.userData.front = front;
  return g;
}

// ================= EXCAVATOR =================
// faces +z. setPose(slew, target local (y,z) relative to boom pivot) via 2-link IK
export function makeExcavator() {
  const g = new THREE.Group(); const yel = sm(0xf0a018, { roughness: 0.5 }), dark = sm(0x2a2a2c, { roughness: 0.8 }), steel = metal(0x8a8e92, 0.4);
  for (const s of [-1, 1]) { box(g, 0.55, 0.62, 2.9, dark, s * 0.85, 0.31, 0, 0.22); for (let k = 0; k < 4; k++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.58, 14), steel); w.rotation.z = Math.PI / 2; w.position.set(s * 0.85, 0.24, -1.05 + k * 0.7); g.add(w); }
    for (let k = 0; k < 16; k++) { const p = box(g, 0.6, 0.05, 0.08, sm(0x3a3a3c), s * 0.85, 0.63, -1.35 + k * 0.18); } }
  box(g, 1.3, 0.3, 1.3, dark, 0, 0.72, 0);
  const tur = new THREE.Group(); tur.position.y = 0.87; g.add(tur);
  box(tur, 2.0, 0.75, 2.3, yel, 0, 0.38, -0.25, 0.12); box(tur, 2.0, 0.5, 0.5, sm(0x3a3a3c), 0, 0.35, -1.35, 0.12);
  const cab = new THREE.Group(); cab.position.set(-0.45, 0.75, 0.35); tur.add(cab); box(cab, 0.95, 1.15, 1.05, yel, 0, 0.57, 0, 0.08);
  const glass = new THREE.MeshStandardMaterial({ color: 0x2a3a4a, roughness: 0.1, metalness: 0.4 }); box(cab, 0.8, 0.75, 0.02, glass, 0, 0.7, 0.53); box(cab, 0.02, 0.7, 0.8, glass, -0.48, 0.7, 0); box(cab, 0.02, 0.7, 0.8, glass, 0.48, 0.7, 0);
  const exh = cyl(tur, 0.05, 0.05, 0.5, dark, 0.6, 1.0, -1.0, 10);
  const txt = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#f0a018'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1a1a'; c.font = '800 40px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('КОПАЙ-КА', w / 2, h / 2 + 2); });
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.22), new THREE.MeshStandardMaterial({ map: txt })); lab.rotation.y = Math.PI / 2; lab.position.set(1.005, 0.45, -0.5); tur.add(lab);
  const boom = new THREE.Group(); boom.position.set(0.35, 0.65, 0.75); tur.add(boom); const L1 = 3.4, L2 = 2.7;
  box(boom, 0.3, 0.38, L1, yel, 0, 0, L1 / 2, 0.06); const cy1 = cyl(boom, 0.06, 0.06, 1.6, steel, 0, -0.28, 0.9); cy1.rotation.x = Math.PI / 2;
  const stick = new THREE.Group(); stick.position.z = L1; boom.add(stick); box(stick, 0.24, 0.3, L2, yel, 0, 0, L2 / 2, 0.05); const cy2 = cyl(stick, 0.05, 0.05, 1.1, steel, 0, 0.24, 0.6); cy2.rotation.x = Math.PI / 2;
  const bucket = new THREE.Group(); bucket.position.z = L2; stick.add(bucket);
  { const bm = sm(0x5a5a5c, { roughness: 0.6, metalness: 0.4 }); box(bucket, 0.75, 0.06, 0.55, bm, 0, -0.03, 0.28); box(bucket, 0.75, 0.5, 0.06, bm, 0, -0.25, 0.55); for (const s of [-1, 1]) box(bucket, 0.05, 0.5, 0.58, bm, s * 0.37, -0.25, 0.28); for (let k = 0; k < 5; k++) { const tth = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 6), steel); tth.rotation.x = Math.PI; tth.position.set(-0.3 + k * 0.15, -0.55, 0.55); bucket.add(tth); }
    const dirtIn = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), sm(0x6a4a2e, { roughness: 1 })); dirtIn.scale.set(1.1, 0.6, 0.8); dirtIn.position.set(0, -0.22, 0.3); bucket.add(dirtIn); g.userData.dirtIn = dirtIn; }
  shadowAll(g);
  g.userData = { ...g.userData, tur, boom, stick, bucket, L1, L2 };
  // pose: slew (rad), reach target (forward dist, height) relative to boom pivot in the boom plane, bucket curl
  g.userData.setPose = (slew, fwd, up, curl = 0) => {
    tur.rotation.y = slew; const d = Math.min(Math.hypot(fwd, up), L1 + L2 - 0.01); const a = Math.atan2(up, fwd);
    const c1 = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1); const th1 = a + Math.acos(c1); // elbow up
    const c2 = clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1); const th2 = -(Math.PI - Math.acos(c2));
    boom.rotation.x = -th1; stick.rotation.x = -th2; bucket.rotation.x = -(-th1 - th2 - Math.PI / 2 + curl);
  };
  return g;
}

// ================= TRUCK CRANE =================
export function makeCrane() {
  const g = new THREE.Group(); const red = sm(0xd8322a, { roughness: 0.5 }), yel = sm(0xf2c01e, { roughness: 0.5 }), dark = sm(0x232325), steel = metal(0x9a9ea2, 0.35);
  box(g, 6.2, 0.45, 2.2, dark, 0, 0.95, 0, 0.05); box(g, 4.6, 0.35, 2.3, red, -0.6, 1.33, 0, 0.06);
  const cab = new THREE.Group(); cab.position.set(2.55, 1.1, 0); g.add(cab); box(cab, 1.3, 1.5, 2.25, red, 0, 0.75, 0, 0.15); const gl = new THREE.MeshStandardMaterial({ color: 0x2a3a4a, roughness: 0.1, metalness: 0.4 }); box(cab, 0.02, 0.7, 1.9, gl, 0.66, 1.0, 0); box(cab, 0.8, 0.6, 0.02, gl, 0.1, 1.0, 1.13); box(cab, 0.8, 0.6, 0.02, gl, 0.1, 1.0, -1.13);
  for (const x of [-2.3, -1.2, 2.4]) for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 22), sm(0x151515, { roughness: 0.9 })); w.rotation.x = Math.PI / 2; w.position.set(x, 0.5, s * 1.05); g.add(w); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.42, 16), steel); h.rotation.x = Math.PI / 2; h.position.copy(w.position); g.add(h); }
  for (const x of [-2.9, 1.6]) for (const s of [-1, 1]) { box(g, 0.25, 0.2, 1.4, yel, x, 1.0, s * 1.7); box(g, 0.14, 1.0, 0.14, steel, x, 0.5, s * 2.3); box(g, 0.5, 0.06, 0.5, dark, x, 0.03, s * 2.3); }
  const tur = new THREE.Group(); tur.position.set(-1.6, 1.5, 0); g.add(tur); box(tur, 2.0, 0.8, 1.9, yel, -0.2, 0.4, 0, 0.1); box(tur, 0.6, 0.8, 0.8, gl, 0.6, 0.6, 0.6);
  const boom = new THREE.Group(); boom.position.set(0.3, 0.9, 0); tur.add(boom); // boom along +x
  box(boom, 4.4, 0.62, 0.62, yel, 2.0, 0, 0, 0.06); const ext = box(boom, 4.4, 0.46, 0.46, sm(0xe8e8e0, { roughness: 0.5 }), 3.0, 0, 0, 0.05); const tip = new THREE.Group(); boom.add(tip);
  const sheave = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 16), steel); sheave.rotation.x = Math.PI / 2; tip.add(sheave);
  const cylB = cyl(boom, 0.11, 0.11, 2.2, steel, 1.0, -0.55, 0); cylB.rotation.z = Math.PI / 2 + 0.3;
  const txt = canvasTex(512, 64, (c, w, h) => { c.fillStyle = '#f2c01e'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1a1a'; c.font = '800 46px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('АВТОКРАН 25 Т', w / 2, h / 2 + 2); });
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.32), new THREE.MeshStandardMaterial({ map: txt })); lab.position.set(2.0, 0, 0.315); boom.add(lab);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6), sm(0x222222)); cable.geometry.translate(0, -0.5, 0); g.add(cable);
  const hook = new THREE.Group(); { box(hook, 0.3, 0.42, 0.22, red, 0, 0.15, 0, 0.05); const hk = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 16, Math.PI * 1.4), steel); hk.position.y = -0.12; hook.add(hk); } g.add(hook);
  const slings = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6), sm(0xe8c020)); m.geometry.translate(0, 0.5, 0); g.add(m); return m; });
  shadowAll(g);
  g.userData = { tur, boom, ext, tip, cable, hook, slings };
  const tmp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  // tipW: desired boom tip (world), hookW: hook position (world), anchorsW: 4 sling anchor points (world)
  g.userData.aim = (tipW, hookW, anchorsW) => {
    g.updateMatrixWorld(true); const lt = g.worldToLocal(tipW.clone()); const p = tur.position.clone().add(V3(0.3, 0.9, 0));
    const d = lt.clone().sub(p); const yaw = Math.atan2(-d.z, d.x); tur.rotation.y = yaw; const hor = Math.hypot(d.x, d.z); const pitch = Math.atan2(d.y, hor); boom.rotation.z = pitch;
    const len = d.length(); ext.position.x = Math.max(2.4, len - 2.2); tip.position.x = len;
    const lh = g.worldToLocal(hookW.clone()); const tipL = g.worldToLocal(tipW.clone()); cable.position.copy(tipL); cable.scale.y = Math.max(0.01, tipL.y - lh.y - 0.36); hook.position.copy(lh);
    anchorsW.forEach((a, i) => { const la = g.worldToLocal(a.clone()); const s = slings[i]; s.position.copy(la); const dir = lh.clone().add(V3(0, -0.2, 0)).sub(la); s.scale.y = dir.length(); s.quaternion.setFromUnitVectors(up, dir.normalize()); s.visible = !!anchorsW.length; });
    slings.forEach((s, i) => (s.visible = i < anchorsW.length));
  };
  return g;
}

// ================= HOUSE =================
export function makeHouse(w, d, wallCol, roofCol, seed = 1, opts = {}) {
  const g = new THREE.Group(); const hW = opts.h ?? 3.0;
  const siding = canvasTex(512, 512, (c, W, H) => { const r = rng(seed); c.fillStyle = wallCol; c.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 32) { c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(0, y + 28, W, 4); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(0, y, W, 3); } for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.05})`; c.fillRect(r() * W, r() * H, 3 + r() * 20, 2); } }, [w / 2.5, hW / 2.5]);
  const wm = new THREE.MeshStandardMaterial({ map: siding, roughness: 0.8 });
  box(g, w, hW, d, wm, 0, hW / 2, 0); box(g, w + 0.2, 0.3, d + 0.2, sm(0x8a8478), 0, 0.15, 0);
  // gable roof
  const sh = new THREE.Shape(); sh.moveTo(-d / 2 - 0.4, 0); sh.lineTo(0, d * 0.42); sh.lineTo(d / 2 + 0.4, 0); sh.closePath(); const rg = new THREE.ExtrudeGeometry(sh, { depth: w + 0.6, bevelEnabled: false }); rg.translate(0, 0, -(w + 0.6) / 2); rg.rotateY(Math.PI / 2);
  const shT = canvasTex(256, 256, (c, W, H) => { c.fillStyle = roofCol; c.fillRect(0, 0, W, H); const r = rng(seed + 3); for (let y = 0; y < H; y += 24) for (let x = -(y % 48); x < W; x += 32) { c.fillStyle = `rgba(0,0,0,${0.08 + r() * 0.12})`; c.fillRect(x, y, 30, 22); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x, y + 21, 32, 3); } }, [w / 2, d / 2]);
  const roof = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: shT, roughness: 0.85 })); roof.position.y = hW; g.add(roof); g.userData.roof = roof;
  box(g, 0.5, 1.2, 0.5, sm(0x8a4a3a), w * 0.28, hW + d * 0.3, -d * 0.12);
  // windows + door on the front (+z)
  const winM = new THREE.MeshStandardMaterial({ color: 0x9ac8ff, roughness: 0.1, metalness: 0.3, emissive: 0x24385a, emissiveIntensity: 0.3 }); const frM = sm(0xf4f0e8);
  const nW = Math.max(2, Math.floor(w / 2.4)); for (let i = 0; i < nW; i++) { const x = -w / 2 + (i + 0.5) * w / nW; if (Math.abs(x) < 0.7 && opts.door !== false) continue; box(g, 1.0, 1.1, 0.08, frM, x, hW * 0.55, d / 2 + 0.02); box(g, 0.86, 0.96, 0.06, winM, x, hW * 0.55, d / 2 + 0.05); box(g, 0.05, 0.96, 0.08, frM, x, hW * 0.55, d / 2 + 0.07); box(g, 1.15, 0.08, 0.2, frM, x, hW * 0.55 - 0.58, d / 2 + 0.1); }
  if (opts.door !== false) { box(g, 1.0, 2.05, 0.08, frM, 0, 1.05, d / 2 + 0.02); box(g, 0.86, 1.95, 0.08, sm(opts.doorCol ?? 0x2f5a7a), 0, 1.02, d / 2 + 0.05); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), metal(0xd8b04a)); kn.position.set(0.3, 1.0, d / 2 + 0.11); g.add(kn); }
  shadowAll(g); return g;
}

// picket fence along a line (x0,z0)->(x1,z1)
export function makeFence(x0, z0, x1, z1, h = 1.15, col = 0xf2ede0) {
  const g = new THREE.Group(); const len = Math.hypot(x1 - x0, z1 - z0); const n = Math.floor(len / 0.18); const m = sm(col, { roughness: 0.7 });
  const pk = new THREE.BoxGeometry(0.11, h, 0.03); pk.translate(0, h / 2, 0); const tipG = new THREE.ConeGeometry(0.078, 0.12, 4); tipG.rotateY(Math.PI / 4); tipG.scale(1, 1, 0.27); tipG.translate(0, h + 0.06, 0);
  const geo = mergeGeo([pk, tipG]); const inst = new THREE.InstancedMesh(geo, m, n); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.atan2(z1 - z0, x1 - x0), 0));
  for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; m4.compose(V3(x0 + (x1 - x0) * k, 0, z0 + (z1 - z0) * k), q, V3(1, 0.96 + hash(i + x0) * 0.08, 1)); inst.setMatrixAt(i, m4); }
  inst.castShadow = true; inst.receiveShadow = true; g.add(inst);
  for (const y of [0.3, h - 0.25]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.04), m); rail.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); rail.rotation.y = -Math.atan2(z1 - z0, x1 - x0); rail.position.add(V3(Math.sin(Math.atan2(z1 - z0, x1 - x0)) * 0.035, 0, -Math.cos(Math.atan2(z1 - z0, x1 - x0)) * 0.035)); rail.castShadow = true; g.add(rail); }
  return g;
}
export function mergeGeo(list) {
  const pos = [], nor = [], idx = []; let off = 0;
  for (const gg of list) { const g = gg.index ? gg : gg; const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); } if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off); else for (let i = 0; i < p.count; i++) idx.push(i + off); off += p.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setIndex(idx); return out;
}

// round tree; returns group with userData.crown for wind bending
export function makeTree(h, seed, leafCol = 0x4f8a3a) {
  const g = new THREE.Group(); const r = rng(seed); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * h / 4, 0.2 * h / 4, h * 0.55, 10), sm(0x5b3b24)); tr.position.y = h * 0.27; g.add(tr);
  const crown = new THREE.Group(); crown.position.y = h * 0.5; g.add(crown);
  for (let k = 0; k < 6; k++) { const s = h * (0.2 + r() * 0.12); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 2), sm(new THREE.Color(leafCol).offsetHSL(0, 0, (r() - 0.5) * 0.1), { flatShading: true })); b.position.set((r() - 0.5) * h * 0.35, h * (0.12 + r() * 0.25), (r() - 0.5) * h * 0.3); crown.add(b); }
  shadowAll(g); g.userData.crown = crown; return g;
}

// ================= JUNKYARD PROPS =================
export function makeWreck(seed, col) {
  const g = new THREE.Group(); const r = rng(seed); const c = new THREE.Color(col);
  const paint = canvasTex(256, 128, (cx, w, h) => { cx.fillStyle = '#' + c.getHexString(); cx.fillRect(0, 0, w, h); rust(cx, w, h, r, 14, 0.8); scratches(cx, w, h, r, 30); });
  const pm = new THREE.MeshStandardMaterial({ map: paint, roughness: 0.75, metalness: 0.2 });
  const body = box(g, 3.6, 0.7, 1.7, pm, 0, 0.62, 0, 0.18); body.rotation.z = (r() - 0.5) * 0.08; const top = box(g, 1.9, 0.6, 1.5, pm, -0.2, 1.2, 0, 0.15); top.scale.y = 0.6 + r() * 0.4; top.rotation.z = (r() - 0.5) * 0.2;
  box(g, 1.7, 0.45, 1.52, new THREE.MeshStandardMaterial({ color: 0x1e2830, roughness: 0.2 }), -0.2, 1.18, 0, 0.1).scale.y = top.scale.y;
  for (const x of [-1.2, 1.2]) for (const s of [-1, 1]) { if (r() < 0.3) continue; const w = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.11, 10, 20), sm(0x1a1a1a)); w.position.set(x, 0.3, s * 0.8); g.add(w); }
  shadowAll(g); return g;
}
export function makeTireStack(n, seed) { const g = new THREE.Group(); const r = rng(seed); const m = sm(0x1a1a1a, { roughness: 0.9 }); for (let i = 0; i < n; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.14, 10, 22), m); t.rotation.x = Math.PI / 2 + (r() - 0.5) * 0.15; t.position.set((r() - 0.5) * 0.1, 0.14 + i * 0.27, (r() - 0.5) * 0.1); g.add(t); } shadowAll(g); return g; }
export function makeScrapPile(seed, size = 2) {
  const g = new THREE.Group(); const r = rng(seed); const cols = [0x7a5a3a, 0x6a6a6a, 0x8a3a2a, 0x3a5a7a, 0x9a7a3a, 0x5a6a4a];
  for (let i = 0; i < 40; i++) { const a = r() * 6.283, d = Math.pow(r(), 0.7) * size; const y = Math.max(0, (1 - d / size) * size * 0.7 - r() * 0.3); const k = r(); let m;
    if (k < 0.4) m = new THREE.Mesh(new THREE.BoxGeometry(0.3 + r() * 0.8, 0.1 + r() * 0.4, 0.3 + r() * 0.6), sm(cols[i % 6], { metalness: 0.4, roughness: 0.6 }));
    else if (k < 0.7) m = new THREE.Mesh(new THREE.CylinderGeometry(0.1 + r() * 0.2, 0.1 + r() * 0.2, 0.4 + r() * 0.8, 12), sm(cols[(i + 2) % 6], { metalness: 0.5, roughness: 0.5 }));
    else m = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.11, 8, 16), sm(0x1a1a1a));
    m.position.set(Math.cos(a) * d, y, Math.sin(a) * d * 0.7); m.rotation.set(r() * 3, r() * 3, r() * 3); g.add(m); }
  const mound = new THREE.Mesh(new THREE.SphereGeometry(size, 20, 10, 0, 6.283, 0, Math.PI / 2), sm(0x5a4a3a, { roughness: 1 })); mound.scale.set(1, 0.45, 0.7); g.add(mound);
  shadowAll(g); return g;
}
