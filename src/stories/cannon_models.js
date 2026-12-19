// Models for «Разные снаряды»: sailing ships (lofted hull with gun ports, decks, quarterdeck, masts, sails, flags, rigging),
// cannon on a carriage, four kinds of shot (round ball, chain shot, grapeshot bag, red-hot incendiary ball), ammo chest,
// brazier, bucket, tricorn hat, bandana, eye patch, telescope, white flag, water splash, flame (shader), smoke puffs.
// Ship frame: x along the hull (+x = bow), y up (y = 0 is the waterline), port side = -z.
import * as THREE from 'three';
import { clamp, lerp, rng, hash, canvasTex, smooth } from '../lib.js';
import { makeSmoothHair } from '../style1.js';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const sm = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
export const metal = (c, r = 0.35) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.6 });
export const shadowAll = (g) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };
export function box(p, w, h, d, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); p.add(o); return o; }
export function cyl(p, r0, r1, h, m, x = 0, y = 0, z = 0, seg = 16) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); o.position.set(x, y, z); p.add(o); return o; }
// stick between two points
export function rod(p, a, b, r, m, seg = 6) { const d = b.clone().sub(a); const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), seg), m); o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); p.add(o); return o; }

// ---------- textures ----------
function hullTex(seed, cols) { // horizontal strakes, 1 texture = 4 m × 2 m
  return canvasTex(1024, 512, (g, w, h) => { const r = rng(seed); const n = 8, ph = h / n;
    for (let row = 0; row < n; row++) { let x = -r() * 300; while (x < w) { const pw = 260 + r() * 300; const c = cols[Math.floor(r() * cols.length)]; g.fillStyle = c; g.fillRect(x, row * ph, pw, ph);
        for (let k = 0; k < 8; k++) { g.strokeStyle = `rgba(0,0,0,${0.05 + r() * 0.1})`; g.lineWidth = 1 + r() * 2; g.beginPath(); const yy = row * ph + r() * ph; g.moveTo(x, yy); g.lineTo(x + pw, yy + (r() - 0.5) * 6); g.stroke(); }
        g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, row * ph); g.lineTo(x, row * ph + ph); g.stroke();
        g.fillStyle = 'rgba(0,0,0,0.35)'; for (const yy of [0.3, 0.7]) { g.beginPath(); g.arc(x + 10, row * ph + ph * yy, 3, 0, 7); g.fill(); } x += pw; } }
    for (let row = 0; row <= n; row++) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, row * ph - 2, w, 4); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, row * ph + 2, w, 3); }
  }, [1, 1]);
}
function deckTex(seed = 5) {
  return canvasTex(1024, 1024, (g, w, h) => { const r = rng(seed); const n = 10, pw = h / n;
    for (let row = 0; row < n; row++) { let x = -r() * 400; while (x < w) { const L = 300 + r() * 400; const v = 0.85 + r() * 0.2; g.fillStyle = `rgb(${Math.round(196 * v)},${Math.round(150 * v)},${Math.round(98 * v)})`; g.fillRect(x, row * pw, L, pw);
        for (let k = 0; k < 7; k++) { g.strokeStyle = `rgba(90,50,20,${0.06 + r() * 0.1})`; g.lineWidth = 1 + r() * 2; const yy = row * pw + r() * pw; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + L, yy + (r() - 0.5) * 5); g.stroke(); }
        g.fillStyle = 'rgba(60,30,10,0.55)'; g.fillRect(x, row * pw, 3, pw); g.beginPath(); g.arc(x + 12, row * pw + pw / 2, 3.5, 0, 7); g.fill(); x += L; } }
    for (let row = 0; row <= n; row++) { g.fillStyle = 'rgba(40,20,8,0.75)'; g.fillRect(0, row * pw - 3, w, 6); }
  }, [1, 1]);
}
let _wood = null; export function woodTex() { return _wood || (_wood = canvasTex(256, 256, (g, w, h) => { const r = rng(3); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(80,40,10,${0.05 + r() * 0.12})`; g.lineWidth = 1 + r() * 3; const x = r() * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 20, h * 0.3, x + (r() - 0.5) * 20, h * 0.7, x + (r() - 0.5) * 10, h); g.stroke(); } })); }
export const woodM = (c) => new THREE.MeshStandardMaterial({ color: c, map: woodTex(), roughness: 0.8 });
export const ironM = () => new THREE.MeshStandardMaterial({ color: 0x2c2c30, roughness: 0.45, metalness: 0.55 });
export const ropeM = () => new THREE.MeshStandardMaterial({ color: 0xb89a68, roughness: 0.95 });

// skull & crossbones (Jolly Roger) on a canvas
export function drawSkull(g, cx, cy, s, col = '#f4f0e4', dark = '#141414') {
  g.save(); g.translate(cx, cy); g.scale(s, s); g.fillStyle = col; g.strokeStyle = col; g.lineCap = 'round';
  for (const a of [0.75, -0.75]) { g.save(); g.rotate(a); g.lineWidth = 26; g.beginPath(); g.moveTo(-150, 0); g.lineTo(150, 0); g.stroke(); for (const sx of [-1, 1]) { g.beginPath(); g.arc(sx * 155, -14, 20, 0, 7); g.arc(sx * 155, 14, 20, 0, 7); g.fill(); } g.restore(); }
  g.beginPath(); g.ellipse(0, -40, 88, 82, 0, 0, 7); g.fill(); g.beginPath(); g.roundRect(-52, 10, 104, 62, 18); g.fill();
  g.fillStyle = dark; for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 36, -38, 24, 27, sx * 0.2, 0, 7); g.fill(); }
  g.beginPath(); g.moveTo(0, -6); g.lineTo(-12, 16); g.lineTo(12, 16); g.closePath(); g.fill();
  g.lineWidth = 6; g.strokeStyle = dark; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 18, 44); g.lineTo(i * 18, 72); g.stroke(); }
  g.restore();
}
function sailTex(kind, torn = false) {
  return canvasTex(512, 512, (g, w, h) => { const r = rng(kind === 'bad' ? 21 : 11);
    const base = kind === 'bad' ? '#3a3638' : '#f6eedb'; g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 30; i++) { g.fillStyle = kind === 'bad' ? `rgba(0,0,0,${0.08 + r() * 0.1})` : `rgba(170,140,90,${0.05 + r() * 0.08})`; g.beginPath(); g.arc(r() * w, r() * h, 30 + r() * 70, 0, 7); g.fill(); }
    g.strokeStyle = kind === 'bad' ? 'rgba(0,0,0,0.45)' : 'rgba(140,110,70,0.45)'; g.lineWidth = 3; for (let x = 64; x < w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    if (kind === 'bad') drawSkull(g, w / 2, h / 2 + 10, 0.95);
    if (kind === 'good') { g.fillStyle = '#d8382a'; g.fillRect(0, h * 0.42, w, h * 0.16); }
    if (kind === 'bad') { g.fillStyle = '#8a1c1c'; g.fillRect(0, h - 22, w, 22); }
    g.strokeStyle = kind === 'bad' ? '#201c1e' : '#d8c8a0'; g.lineWidth = 16; g.strokeRect(0, 0, w, h);
    if (torn) { g.globalCompositeOperation = 'destination-out'; const rr = rng(77);
      for (const [x, y, s] of [[0.24, 0.3, 70], [0.72, 0.62, 90], [0.5, 0.86, 60], [0.82, 0.22, 50], [0.18, 0.74, 55]]) { g.beginPath(); for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, q = s * (0.55 + rr() * 0.7); g.lineTo(x * w + Math.cos(a) * q, y * h + Math.sin(a) * q * 0.8); } g.closePath(); g.fill(); }
      g.beginPath(); g.moveTo(w * 0.35, h); g.lineTo(w * 0.42, h * 0.55); g.lineTo(w * 0.47, h); g.fill(); g.globalCompositeOperation = 'source-over'; }
  }, [1, 1]);
}
function flagTex(kind) {
  return canvasTex(256, 192, (g, w, h) => { if (kind === 'bad') { g.fillStyle = '#121212'; g.fillRect(0, 0, w, h); drawSkull(g, w / 2, h / 2 + 6, 0.42); }
    else { g.fillStyle = '#2a64c8'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillRect(0, h * 0.4, w, h * 0.2); g.fillRect(w * 0.3, 0, w * 0.12, h); g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(w * 0.36, h * 0.5, 22, 0, 7); g.fill(); }
    if (kind === 'white') { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e4e0d8'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); } });
}

// ---------- hull ----------
// o: L length, B max half-beam, D draft (keel y = -D), deckY, rail (bulwark height), sheer, castleH, castleU, cols
export function hullFns(o) {
  const X = (u) => (u - 0.5) * o.L;
  const hb = (u) => (u < 0.4 ? o.B * (0.74 + 0.26 * smooth(u / 0.4)) : u < 0.6 ? o.B : o.B * Math.sqrt(Math.max(0, 1 - ((u - 0.6) / 0.4) ** 2)));
  const castle = (u) => o.castleH * smooth(clamp((o.castleU + 0.015 - u) / 0.03));
  const top = (u) => o.deckY + o.rail + o.sheer * (2 * u - 1) ** 2 + castle(u) + 0.35 * smooth(clamp((u - 0.86) / 0.06));
  const bot = (u) => -o.D * (u > 0.78 ? 1 - 0.85 * Math.pow((u - 0.78) / 0.22, 1.6) : u < 0.06 ? 0.86 + 0.14 * u / 0.06 : 1);
  const prof = (w) => (w < 0.35 ? lerp(0.92, 1.0, Math.sin(w / 0.35 * Math.PI / 2)) : Math.pow(Math.cos((w - 0.35) / 0.65 * Math.PI / 2), 0.6));
  // point on the hull at (u, y) on side s (-1 port, +1 starboard)
  const at = (u, y, s = -1) => { const t = top(u), b = bot(u); if (y <= b) return V3(X(u), b, 0); const w = clamp((t - y) / (t - b)); return V3(X(u), y, s * hb(u) * prof(w)); };
  const halfW = (u, y) => Math.abs(at(u, y, 1).z);
  const uOf = (x) => x / o.L + 0.5;
  return { X, hb, top, bot, prof, at, halfW, uOf };
}
function buildHull(o, F) {
  const NU = 220; const levels = new Set([o.deckY + o.rail - 0.02]);
  for (const y of o.cutY) levels.add(y); // band edges (pairs) and port edges
  for (let y = o.deckY; y > -o.D - 0.01; y -= 0.35) levels.add(+y.toFixed(3));
  const Ys = [...levels].filter((y) => y < o.deckY + o.rail - 0.01).sort((a, b) => b - a); Ys.push(-o.D - 0.5);
  const NV = Ys.length + 1; // row 0 = top(u)
  const pos = [], uv = [], col = [], idx = []; const c = new THREE.Color();
  for (const s of [-1, 1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= NU; i++) { const u = i / NU;
      for (let j = 0; j < NV; j++) { const y = j === 0 ? F.top(u) : Ys[j - 1]; const p = F.at(u, y, s); pos.push(p.x, p.y, p.z); uv.push(p.x / 4, p.y / 2);
        c.set(o.colorAt(j === 0 ? p.y : Ys[j - 1], u, j)); col.push(c.r, c.g, c.b); } }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV - 1; j++) {
      const um = (i + 0.5) / NU, ym = j === 0 ? F.top(um) : (Ys[j - 1] + (Ys[j] ?? Ys[j - 1])) / 2;
      if (o.hole && o.hole(F.X(um), j === 0 ? o.deckY + o.rail : Ys[j - 1], Ys[j], s)) continue;
      const a = base + i * NV + j, b = a + NV; if (s < 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  // transom (stern cap) at u = 0: fan from the centre
  { const base = pos.length / 3; const ring = []; for (let j = 0; j < NV; j++) { const y = j === 0 ? F.top(0) : Ys[j - 1]; ring.push(F.at(0, y, -1)); } const ring2 = ring.slice().reverse().map((p) => V3(p.x, p.y, -p.z)); const all = ring.concat(ring2);
    const cx = F.X(0), cy = (F.top(0) + F.bot(0)) / 2; pos.push(cx, cy, 0); uv.push(0, cy / 2); c.set(o.colorAt(cy, 0, 5)); col.push(c.r, c.g, c.b);
    for (const p of all) { pos.push(p.x, p.y, p.z); uv.push(p.z / 4, p.y / 2); c.set(o.colorAt(p.y, 0, 5)); col.push(c.r, c.g, c.b); }
    for (let k = 0; k < all.length - 1; k++) idx.push(base, base + 1 + k, base + 2 + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// deck strip between port/starboard hull lines at height y for u in [u0, u1]
function deckGeo(F, y, u0, u1, inset = 0.02) {
  const N = 80; const pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) { const u = lerp(u0, u1, i / N); const x = F.X(u); const hw = Math.max(0, F.halfW(u, y) - inset); pos.push(x, y, -hw, x, y, hw); uv.push(x / 5, -hw / 5, x / 5, hw / 5); if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// rail cap along the top edge
function railGeo(F, s, u0 = 0.0, u1 = 0.995, r = 0.07) { const pts = []; for (let i = 0; i <= 120; i++) { const u = lerp(u0, u1, i / 120); const p = F.at(u, F.top(u), s); pts.push(V3(p.x, p.y + r * 0.4, p.z)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, r, 8, false); }

// ---------- cannon (barrel along +z, axis height 0.5 above the carriage base) ----------
export function makeCannon({ carriage = true, len = 1.55, iron = null, wood = 0x8a4a24 } = {}) {
  const g = new THREE.Group(); const im = iron || ironM();
  const barrel = new THREE.Group(); barrel.position.set(0, carriage ? 0.5 : 0, 0); g.add(barrel);
  const prof = [[0, -0.3], [0.07, -0.33], [0.1, -0.3], [0.08, -0.27], [0.17, -0.22], [0.185, -0.1], [0.175, 0.2], [0.16, 0.25], [0.15, 0.6], [0.135, 1.0], [0.125, len - 0.42], [0.15, len - 0.36], [0.15, len - 0.3], [0.128, len - 0.27], [0.135, len - 0.08], [0.16, len - 0.04], [0.16, len], [0.075, len], [0.075, len - 0.3]].map(([r, y]) => new THREE.Vector2(r, y));
  const bm = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), im); bm.rotation.x = Math.PI / 2; barrel.add(bm);
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.074, 20), new THREE.MeshBasicMaterial({ color: 0x050505 })); bore.position.z = len - 0.29; barrel.add(bore);
  for (const s of [-1, 1]) { const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 12), im); tr.rotation.z = Math.PI / 2; tr.position.set(s * 0.21, 0, 0.35); barrel.add(tr); }
  if (carriage) { const wm = woodM(wood);
    for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(-0.45, 0); sh.lineTo(0.5, 0); sh.lineTo(0.5, 0.48); sh.lineTo(0.25, 0.48); sh.lineTo(0.25, 0.36); sh.lineTo(0.0, 0.36); sh.lineTo(0.0, 0.26); sh.lineTo(-0.45, 0.26); sh.closePath();
      const cheek = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false }), wm); cheek.rotation.y = -Math.PI / 2; cheek.position.set(s * 0.3 + (s > 0 ? 0.08 : 0), 0.08, 0); g.add(cheek); }
    box(g, 0.52, 0.08, 0.9, wm, 0, 0.12, 0.02);
    const whM = woodM(0x6a3818); for (const zz of [-0.32, 0.36]) for (const s of [-1, 1]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.07, 18), whM); wh.rotation.z = Math.PI / 2; wh.position.set(s * 0.425, 0.12, zz); g.add(wh);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 8), im); hub.rotation.z = Math.PI / 2; hub.position.copy(wh.position); g.add(hub); } }
  shadowAll(g); g.userData = { barrel, len, muzzle: V3(0, 0, len + 0.02) }; return g;
}
// world position of the muzzle
export function muzzleWorld(cn, out = V3()) { cn.updateMatrixWorld(true); return out.copy(cn.userData.muzzle).applyMatrix4(cn.userData.barrel.matrixWorld); }
export function muzzleDir(cn, out = V3()) { cn.updateMatrixWorld(true); return out.set(0, 0, 1).transformDirection(cn.userData.barrel.matrixWorld); }

// ---------- shot ----------
export function makeBall(r = 0.12, col = 0x1e1e22) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.5 })); m.castShadow = true; return m; }
export function makeChainShot(r = 0.11, gap = 0.55) { const g = new THREE.Group(); const im = new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.35, metalness: 0.55 });
  const balls = []; for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), im); b.position.x = s * gap / 2; g.add(b); balls.push(b); }
  const lm = new THREE.MeshStandardMaterial({ color: 0x6a6a70, roughness: 0.4, metalness: 0.7 }); const links = [];
  const n = 7; for (let i = 0; i < n; i++) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.009, 6, 12), lm); l.scale.set(1.6, 1, 1); l.rotation.x = i % 2 ? Math.PI / 2 : 0; g.add(l); links.push(l); }
  const setGap = (d, sag = 0) => { balls[0].position.x = -d / 2; balls[1].position.x = d / 2; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; links[i].position.set(lerp(-d / 2 + r * 0.8, d / 2 - r * 0.8, u), -Math.sin(u * Math.PI) * sag, 0); } };
  setGap(gap); g.userData = { setGap, balls }; shadowAll(g); return g; }
export function makeGrapeBag() { const g = new THREE.Group(); const cloth = new THREE.MeshStandardMaterial({ color: 0xd8c29a, roughness: 0.95 });
  const prof = [[0, -0.2], [0.12, -0.19], [0.15, -0.1], [0.155, 0.08], [0.13, 0.16], [0.05, 0.2], [0.045, 0.27], [0.09, 0.32], [0, 0.33]].map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(prof, 24); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(z, x); const k = 1 + 0.07 * Math.max(0, Math.sin(a * 5) * Math.sin(y * 30)) * (y < 0.16 ? 1 : 0); p.setXYZ(i, x * k, y, z * k); } geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, cloth)); const tie = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 6, 16), ropeM()); tie.rotation.x = Math.PI / 2; tie.position.y = 0.21; g.add(tie);
  const lm = ropeM(); for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.008, 4, 28), lm); t.rotation.x = Math.PI / 2; t.position.y = -0.1 + i * 0.07; g.add(t); }
  shadowAll(g); return g; }
export function makeHotBall(r = 0.12) { const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0xff6a1a, emissive: 0xff4a0a, emissiveIntensity: 1.2, roughness: 0.6 }); const b = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m); g.add(b);
  const crust = new THREE.MeshStandardMaterial({ color: 0x3a1a10, roughness: 0.9 }); const rr = rng(5); for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(r * 0.32, 8, 6), crust); const d = V3(rr() - 0.5, rr() - 0.5, rr() - 0.5).normalize(); c.position.copy(d.multiplyScalar(r * 0.86)); c.scale.set(1, 0.4, 1); c.lookAt(0, 0, 0); g.add(c); }
  g.userData = { mat: m }; return g; }

// ---------- props ----------
export function makeChest() { const g = new THREE.Group(); const wm = woodM(0x9a5a2a), bm = metal(0xc89a3a, 0.4);
  // hollow box (walls + floor) — no coplanar faces, so nothing flickers
  box(g, 1.3, 0.06, 0.8, wm, 0, 0.03, 0);
  for (const z of [-0.37, 0.37]) box(g, 1.3, 0.55, 0.06, wm, 0, 0.275, z);
  for (const x of [-0.62, 0.62]) box(g, 0.06, 0.53, 0.675, wm, x, 0.275, 0);
  box(g, 1.17, 0.02, 0.665, sm(0x3a2010), 0, 0.075, 0);
  for (const x of [-0.217, 0.217]) box(g, 0.035, 0.4, 0.66, wm, x, 0.285, 0); // dividers: 3 compartments
  box(g, 1.15, 0.4, 0.035, wm, 0, 0.285, 0);
  for (const x of [-0.42, 0.42]) for (const z of [-0.41, 0.41]) box(g, 0.08, 0.57, 0.025, bm, x, 0.285, z); // iron bands
  const lid = new THREE.Group(); lid.position.set(0, 0.55, -0.4); g.add(lid);
  const lt = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.8), wm); lt.position.set(0, 0.05, 0.4); lid.add(lt);
  for (const x of [-0.42, 0.42]) box(lid, 0.08, 0.12, 0.82, bm, x, 0.05, 0.4);
  // painted inside of the lid: «ПОДПИШИСЬ»
  const sign = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#7a4420'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,0.15)'; for (let i = 0; i < 8; i++) c.fillRect(0, i * 32, w, 2);
    c.save(); c.translate(w / 2, h / 2); c.rotate(-0.04); c.fillStyle = '#f4e8c8'; c.font = '900 66px Mont, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', 0, 0, w * 0.88); c.restore(); });
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.8 })); sp.position.set(0, -0.006, 0.4); sp.rotation.x = Math.PI / 2; lid.add(sp);
  const lock = box(g, 0.12, 0.14, 0.04, bm, 0, 0.45, 0.435);
  shadowAll(g); g.userData = { lid }; return g; }
export function makeBrazier() { const g = new THREE.Group(); const im = ironM();
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.26, 0.3, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x2c2c30, roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide })); bowl.position.y = 0.75; g.add(bowl);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20), im); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.6; g.add(bottom);
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; rod(g, V3(Math.cos(a) * 0.3, 0.62, Math.sin(a) * 0.3), V3(Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38), 0.03, im); }
  const coalM = new THREE.MeshStandardMaterial({ color: 0xff5a10, emissive: 0xff3a00, emissiveIntensity: 1.0, roughness: 0.8 }); const darkC = sm(0x2a1a14, { roughness: 0.9 }); const r = rng(9);
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, q = r() * 0.3; const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06 + r() * 0.04, 0), r() > 0.4 ? coalM : darkC); c.position.set(Math.cos(a) * q, 0.78 + r() * 0.05, Math.sin(a) * q); g.add(c); }
  shadowAll(g); return g; }
export function makeBucket(water = true) { const g = new THREE.Group(); const wm = woodM(0x9a6a3a);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.3, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0x9a6a3a, map: woodTex(), roughness: 0.8, side: THREE.DoubleSide })); b.position.y = 0.15; g.add(b);
  const bt = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), wm); bt.rotation.x = -Math.PI / 2; bt.position.y = 0.01; g.add(bt);
  for (const y of [0.05, 0.25]) { const h = new THREE.Mesh(new THREE.TorusGeometry(lerp(0.135, 0.165, y / 0.3), 0.012, 6, 24), metal(0x4a4a50)); h.rotation.x = Math.PI / 2; h.position.y = y; g.add(h); }
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.01, 6, 20, Math.PI), metal(0x4a4a50)); hd.position.y = 0.3; g.add(hd);
  let wat = null; if (water) { wat = new THREE.Mesh(new THREE.CircleGeometry(0.16, 18), sm(0x4ab0e8, { roughness: 0.2 })); wat.rotation.x = -Math.PI / 2; wat.position.y = 0.25; g.add(wat); }
  shadowAll(g); g.userData = { water: wat }; return g; }
export function makeBarrel() { const g = new THREE.Group(); const prof = []; for (let i = 0; i <= 10; i++) { const y = i / 10; prof.push(new THREE.Vector2(0.3 + Math.sin(y * Math.PI) * 0.06, y * 0.85)); }
  const m = new THREE.Mesh(new THREE.LatheGeometry(prof, 20), woodM(0x8a5a2a)); g.add(m); const top = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), woodM(0x7a4a20)); top.rotation.x = -Math.PI / 2; top.position.y = 0.85; g.add(top);
  for (const y of [0.12, 0.73]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.3 + Math.sin(y / 0.85 * Math.PI) * 0.06 + 0.005, 0.015, 6, 28), metal(0x3a3a40)); h.rotation.x = Math.PI / 2; h.position.y = y; g.add(h); }
  shadowAll(g); return g; }
export function makeTelescope() { const g = new THREE.Group(); const br = metal(0xd8a040, 0.3), lm = sm(0x5a3018);
  const a = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.32, 16), lm); a.position.y = 0; g.add(a);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.24, 16), br); b.position.y = 0.26; g.add(b);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.18, 16), br); c.position.y = -0.24; g.add(c);
  for (const y of [-0.16, 0.16, 0.38]) { const r = new THREE.Mesh(new THREE.TorusGeometry(y > 0.3 ? 0.038 : 0.047, 0.008, 6, 18), br); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
  shadowAll(g); return g; }
export function makeFlagStick(kind = 'white') { const g = new THREE.Group(); rod(g, V3(0, -0.3, 0), V3(0, 1.3, 0), 0.025, woodM(0x8a5a2a)); const geo = new THREE.PlaneGeometry(0.75, 0.5, 12, 4); geo.translate(0.375, 0, 0);
  const f = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: flagTex(kind), side: THREE.DoubleSide, roughness: 0.85 })); f.position.y = 1.02; g.add(f); g.userData = { flag: f, base: geo.attributes.position.array.slice() }; shadowAll(g); return g; }
export function waveFlag(f, base, t, amp = 0.08) { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = base[i * 3], y = base[i * 3 + 1]; p.setXYZ(i, x, y, Math.sin(x * 7 - t * 9 + y * 2) * amp * x * 1.6); } p.needsUpdate = true; f.geometry.computeVertexNormals(); }

// ---------- hats for Char3D (head frame) ----------
export function makeTricorn(col = '#1c1c22', trim = '#e8c040', skull = false) { const g = new THREE.Group(); const c = new THREE.Color(col), tc = new THREE.Color(trim);
  const crownP = [[0.325, 0], [0.325, 0.12], [0.31, 0.18], [0.24, 0.235], [0.12, 0.255], [0, 0.26]].map(([r, y]) => new THREE.Vector2(r, y));
  const crown = new THREE.Mesh(new THREE.LatheGeometry(crownP, 40), sm(c, { roughness: 0.7, side: THREE.DoubleSide })); crown.scale.z = 1.06; g.add(crown);
  const ring = new THREE.RingGeometry(0.31, 0.5, 120, 8); ring.rotateX(-Math.PI / 2); const p = ring.attributes.position; const cols = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const r = Math.hypot(x, z), a = Math.atan2(x, z); const k = clamp((r - 0.31) / 0.19, 0, 1); const lift = 0.5 - 0.5 * Math.cos(3 * a);
    const rr = r - lift * k * k * 0.09; const y = lift * Math.pow(k, 1.3) * 0.26 + 0.005; p.setXYZ(i, Math.sin(a) * rr, y, Math.cos(a) * rr * 1.06); const cc = k > 0.86 ? tc : c; cols.push(cc.r, cc.g, cc.b); }
  ring.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); ring.computeVertexNormals();
  g.add(new THREE.Mesh(ring, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide })));
  if (skull) { const st = canvasTex(256, 256, (gg, w, h) => { gg.fillStyle = '#1c1c22'; gg.fillRect(0, 0, w, h); drawSkull(gg, w / 2, h / 2, 0.5); }); const s = new THREE.Mesh(new THREE.CircleGeometry(0.09, 24), new THREE.MeshStandardMaterial({ map: st, roughness: 0.6 })); s.position.set(0, 0.11, 0.346); g.add(s); }
  else { const ck = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), sm(0xd8302a)); ck.scale.set(1, 1, 0.4); ck.position.set(0.17, 0.12, 0.29); g.add(ck); }
  shadowAll(g); return g; }
// hide the spiky hair and put a smooth cap of hair; returns the hat (added to head)
export function putTricorn(ch, opts = {}) { if (ch.hair) ch.hair.visible = false; ch.head.children.filter((m) => m.isMesh && m.geometry.type === 'ConeGeometry').forEach((m) => (m.visible = false));
  const hair = makeSmoothHair(ch.o.hair || '#4a2a18'); hair.scale.set(0.97, 0.9, 0.97); ch.head.add(hair); const hat = makeTricorn(opts.col, opts.trim, opts.skull); hat.position.set(0, 0.42, -0.01); hat.rotation.x = -0.08; ch.head.add(hat); ch.hatMesh = hat; return hat; }
export function putBandana(ch, col = '#d8302a', dots = true) { if (ch.hair) ch.hair.visible = false; ch.head.children.filter((m) => m.isMesh && m.geometry.type === 'ConeGeometry').forEach((m) => (m.visible = false));
  const b = makeSmoothHair(col, { front: 0.28, side: 0.42, back: 0.6 }); ch.head.add(b);
  if (dots) { const dm = sm(0xf8f0e0); const r = rng(col.length * 7); for (let i = 0; i < 16; i++) { const th = 0.15 + r() * 0.95, az = r() * Math.PI * 2; if (Math.cos(az) > 0.2 && th > 0.85) continue; const R = 0.314 * 1.005; const d = new THREE.Mesh(new THREE.CircleGeometry(0.022, 10), dm); const v = V3(Math.sin(th) * Math.sin(az) * R, Math.cos(th) * R * 1.08, Math.sin(th) * Math.cos(az) * R * 0.97); d.position.copy(v).add(V3(0, 0.3, 0)); d.lookAt(v.clone().multiplyScalar(3).add(V3(0, 0.3, 0))); d.position.addScaledVector(v.normalize(), 0.006); ch.head.add(d); } }
  const km = sm(new THREE.Color(col)); const knot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), km); knot.position.set(0.0, 0.42, -0.31); ch.head.add(knot);
  for (const s of [-1, 1]) { const tail = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 10), km); tail.position.set(s * 0.06, 0.3, -0.34); tail.rotation.set(-0.4, 0, Math.PI + s * 0.35); tail.scale.z = 0.4; ch.head.add(tail); }
  return b; }
export function putEyePatch(ch, side = 1) { const g = new THREE.Group(); const m = sm(0x141414, { roughness: 0.5 });
  const a = side * 0.39, el = 0.06; const n = V3(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el));
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.025, 20), m); p.position.set(n.x * 0.302, 0.3 + n.y * 0.322, n.z * 0.292).addScaledVector(n, 0.008); p.quaternion.setFromUnitVectors(V3(0, 1, 0), n); g.add(p);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.318, 0.011, 6, 40, 1.3), m); strap.position.y = 0.3; strap.rotation.set(0, side > 0 ? -0.15 : Math.PI + 0.15, side * 0.55); strap.rotation.order = 'YXZ'; g.add(strap);
  ch.head.add(g); return g; }

// ---------- splash (opaque droplets) ----------
export function makeSplash(n = 60, seed = 1, size = 1) { const g = new THREE.Group(); const r = rng(seed); const mats = [sm(0xffffff, { roughness: 0.3 }), sm(0xbfe8ff, { roughness: 0.3 }), sm(0x8fd0f4, { roughness: 0.3 })];
  const geo = new THREE.SphereGeometry(1, 10, 8); const parts = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mats[i % 3]); const a = r() * Math.PI * 2, sp = Math.pow(r(), 0.7); parts.push({ m, vx: Math.cos(a) * sp * 1.6 * size, vz: Math.sin(a) * sp * 1.6 * size, vy: (7 + r() * 5) * (1 - sp * 0.5) * Math.sqrt(size), s: (0.1 + r() * 0.17) * size, d: r() * 0.08 }); g.add(m); }
  g.userData.update = (k) => { // k = seconds since impact
    g.visible = k >= 0 && k < 2.4; if (!g.visible) return;
    for (const p of parts) { const t = Math.max(0, k - p.d); const y = p.vy * t - 4.9 * t * t; p.m.position.set(p.vx * t, Math.max(-0.3, y), p.vz * t); const sc = p.s * (y < -0.1 ? 0 : 1) * Math.min(1, t * 12 + 0.2) * (1 + 0.6 * Math.min(1, t)); p.m.scale.setScalar(Math.max(0.0001, sc)); p.m.visible = sc > 0.001; }
  };
  g.userData.update(-1); return g; }

// ---------- flame (shader, no transparency sorting issues: alpha-tested) ----------
export function makeFlameMat() { return new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, seed: { value: 0 } }, side: THREE.DoubleSide,
  vertexShader: `uniform float time, seed; varying float vY; varying vec2 vUv;
    void main(){ vUv = uv; vec3 p = position; vY = uv.y; float w = sin(p.y * 6.0 - time * 11.0 + seed * 3.1) * 0.12 * uv.y + sin(time * 7.0 + seed) * 0.05 * uv.y; p.x += w; p.z += cos(p.y * 5.0 - time * 9.0 + seed) * 0.08 * uv.y;
      p.y *= 1.0 + 0.18 * sin(time * 13.0 + seed * 5.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
  fragmentShader: `uniform float time, seed; varying float vY; varying vec2 vUv;
    void main(){ float edge = abs(vUv.x - 0.5) * 2.0; vec3 c = mix(vec3(1.0, 0.95, 0.45), vec3(1.0, 0.55, 0.08), smoothstep(0.0, 0.55, vY)); c = mix(c, vec3(0.95, 0.2, 0.05), smoothstep(0.55, 1.0, vY)); c = mix(c, vec3(1.0, 0.35, 0.05), edge * 0.5);
      gl_FragColor = vec4(c * 1.25, 1.0); }` }); }
export function makeFlame(h = 1, r = 0.35, seed = 0, mat = null) { const prof = []; for (let i = 0; i <= 12; i++) { const y = i / 12; prof.push(new THREE.Vector2(r * Math.sin(Math.PI * Math.pow(y, 0.55) * 0.98 + 0.02) * (1 - y * 0.25) * (y < 0.05 ? y / 0.05 * 0.5 + 0.5 : 1), y * h)); }
  const geo = new THREE.LatheGeometry(prof, 16); const m = mat || makeFlameMat(); const mesh = new THREE.Mesh(geo, m); mesh.userData.seed = seed; return mesh; }
export function puffTex() { return canvasTex(128, 128, (g, w, h) => { const r = rng(3); for (let i = 0; i < 9; i++) { const x = 34 + r() * 60, y = 34 + r() * 60, rr = 18 + r() * 22; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } }); }
export function flashTex() { return canvasTex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.25, 'rgba(255,220,120,0.9)'); gr.addColorStop(0.6, 'rgba(255,140,40,0.35)'); gr.addColorStop(1, 'rgba(255,100,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,240,180,0.9)'; for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a - 0.08) * 120, 128 + Math.sin(a - 0.08) * 120); g.lineTo(128 + Math.cos(a + 0.08) * 120, 128 + Math.sin(a + 0.08) * 120); g.fill(); } }); }
export function holeTex() { return canvasTex(256, 256, (g, w, h) => { const r = rng(12); g.clearRect(0, 0, w, h); g.fillStyle = '#e8c890'; g.beginPath(); for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, q = (i % 2 ? 78 : 118) + r() * 14; g.lineTo(128 + Math.cos(a) * q, 128 + Math.sin(a) * q); } g.closePath(); g.fill();
  g.fillStyle = '#0a0806'; g.beginPath(); for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2 + 0.1, q = (i % 2 ? 56 : 84) + r() * 10; g.lineTo(128 + Math.cos(a) * q, 128 + Math.sin(a) * q); } g.closePath(); g.fill(); }); }

// ---------- ship ----------
// kind 'good' (hero: smaller, 2 masts, 4 deck guns per side behind ports) / 'bad' (pirates: bigger, 3 masts, two rows of 6 ports per side)
export function makeShip(kind) {
  const bad = kind === 'bad';
  const o = bad ? { L: 26, B: 4.3, D: 2.7, deckY: 3.3, rail: 1.0, sheer: 0.5, castleH: 1.7, castleU: 0.22 } : { L: 18, B: 3.0, D: 1.6, deckY: 1.5, rail: 0.95, sheer: 0.35, castleH: 1.3, castleU: 0.2 };
  const F = hullFns(o); const G = new THREE.Group(); const S = { o, F, G, kind };
  // colour bands by height
  const C = bad ? { hull: '#3a3236', stripe: '#b0242a', bottom: '#6a6458', boot: '#f0ece0', top: '#2a2428' } : { hull: '#a8642e', stripe: '#f0c030', bottom: '#d8d0b8', boot: '#2a2a2e', top: '#8a4a20' };
  const bands = bad ? [[-9, 0.05, C.bottom], [0.05, 0.3, C.boot], [0.3, 0.75, C.hull], [0.75, 1.65, C.stripe], [1.65, 1.95, C.hull], [1.95, 2.85, C.stripe], [2.85, 9, C.hull]]
    : [[-9, 0.05, C.bottom], [0.05, 0.25, C.boot], [0.25, 1.1, C.hull], [1.1, 1.35, C.stripe], [1.35, 9, C.hull]];
  const cut = []; for (const b of bands) { cut.push(b[0] + 0.0005, b[0] - 0.0005); } cut.push(o.deckY + 0.2, o.deckY + 0.76);
  o.cutY = cut.filter((y) => y > -o.D && y < o.deckY + o.rail - 0.05);
  o.colorAt = (y) => { for (const b of bands) if (y >= b[0] && y < b[1]) return b[2]; return C.hull; };
  // hero: gun ports (holes) in the bulwark on both sides
  const portsX = bad ? [] : [-5.0, -2.4, 2.6, 5.0];
  o.hole = bad ? null : (x, yTop, yBot) => yTop <= o.deckY + 0.761 && yBot >= o.deckY + 0.199 && portsX.some((px) => Math.abs(x - px) < 0.33);
  const hullM = new THREE.MeshStandardMaterial({ map: hullTex(bad ? 31 : 17, bad ? ['#ffffff', '#e8e8e8', '#f4f0f0'] : ['#ffffff', '#ece4dc', '#f6eee6']), vertexColors: true, roughness: 0.78, side: THREE.DoubleSide });
  const hull = new THREE.Mesh(buildHull(o, F), hullM); G.add(hull); S.hull = hull;
  const dt = deckTex(bad ? 8 : 5); dt.repeat.set(1, 1); const deckM = new THREE.MeshStandardMaterial({ map: dt, roughness: 0.85, color: bad ? 0x9a8a80 : 0xffffff });
  const mainDeck = new THREE.Mesh(deckGeo(F, o.deckY, o.castleU + 0.005, 0.995), deckM); G.add(mainDeck);
  const qY = o.deckY + o.castleH; const qDeck = new THREE.Mesh(deckGeo(F, qY, 0.004, o.castleU + 0.012), deckM); G.add(qDeck);
  // bulkhead (front wall of the quarterdeck) with a door and two windows
  { const xw = F.X(o.castleU) + 0.06; const hw = Math.min(F.halfW(o.castleU, o.deckY), F.halfW(o.castleU, qY)) - 0.03; const wm = woodM(bad ? 0x4a3a3a : 0x8a4a22);
    box(G, 0.12, o.castleH, hw * 2, wm, xw, o.deckY + o.castleH / 2, 0);
    const door = box(G, 0.04, 1.05, 0.7, woodM(bad ? 0x2a2020 : 0x5a2a10), xw + 0.08, o.deckY + 0.53, 0.0); box(G, 0.05, 0.07, 0.07, metal(0xd8a840), xw + 0.11, o.deckY + 0.55, 0.22);
    for (const s of [-1, 1]) { box(G, 0.04, 0.38, 0.42, sm(bad ? 0xffc040 : 0xfff0a0, { emissive: bad ? 0x6a3a00 : 0x3a3000, emissiveIntensity: 0.4 }), xw + 0.08, o.deckY + 0.75, s * hw * 0.55); box(G, 0.045, 0.46, 0.06, wm, xw + 0.085, o.deckY + 0.75, s * hw * 0.55); }
    // quarterdeck rail with balusters along the bulkhead
    const rm = woodM(bad ? 0x2a2224 : 0x7a3a18); box(G, 0.1, 0.08, hw * 2, rm, xw, qY + 0.85, 0); for (let i = 0; i <= 10; i++) { const z = lerp(-hw + 0.08, hw - 0.08, i / 10); const b = cyl(G, 0.035, 0.035, 0.85, rm, xw, qY + 0.425, z, 8); } }
  // stern windows on the transom
  { const x0 = F.X(0) - 0.035; const gm = sm(bad ? 0xffb030 : 0xffe890, { emissive: bad ? 0x804000 : 0x605000, emissiveIntensity: 0.5 }); const fm = woodM(bad ? 0x1a1416 : 0xe8c060);
    const ny = 3, yw = o.deckY + o.castleH * 0.55; for (let i = 0; i < ny; i++) { const z = (i - 1) * 0.8; box(G, 0.05, 0.5, 0.5, gm, x0, yw, z); box(G, 0.08, 0.6, 0.08, fm, x0, yw, z - 0.29); } box(G, 0.09, 0.08, 2.5, fm, x0, yw + 0.3, 0); box(G, 0.09, 0.08, 2.5, fm, x0, yw - 0.3, 0);
    // stern lantern
    const lan = new THREE.Group(); lan.position.set(F.X(0) + 0.1, F.top(0) + 0.2, 0); G.add(lan); cyl(lan, 0.12, 0.15, 0.35, sm(0xffe080, { emissive: 0xffa020, emissiveIntensity: 0.9 }), 0, 0.2, 0, 10); cyl(lan, 0.05, 0.16, 0.15, metal(0x2a2a2e), 0, 0.43, 0, 10); cyl(lan, 0.03, 0.03, 0.3, metal(0x2a2a2e), 0, -0.1, 0, 6); }
  // rail caps
  const capM = woodM(bad ? 0x231c1e : 0x6a3414); for (const s of [-1, 1]) G.add(new THREE.Mesh(railGeo(F, s), capM));
  // port frames (hero) — four thin boards around each hole, both sides
  S.ports = [];
  if (!bad) { const fm = woodM(0x5a2a10); for (const px of portsX) for (const s of [-1, 1]) { const u = F.uOf(px); const y0 = o.deckY + 0.2, y1 = o.deckY + 0.76; const z = s * F.halfW(u, (y0 + y1) / 2);
      box(G, 0.7, 0.06, 0.16, fm, px, y1 + 0.03, z); box(G, 0.7, 0.06, 0.16, fm, px, y0 - 0.03, z); box(G, 0.06, 0.62, 0.175, fm, px - 0.36, (y0 + y1) / 2, z); box(G, 0.06, 0.62, 0.175, fm, px + 0.36, (y0 + y1) / 2, z);
      S.ports.push({ x: px, s, y: (y0 + y1) / 2, z }); } }
  // pirate ship: two rows of dark ports with red lids and barrels (port side -z and starboard +z)
  S.portLids = []; S.barrels = [];
  if (bad) { const pm = new THREE.MeshBasicMaterial({ color: 0x0a0606 }); const lidM = sm(0xb0242a, { roughness: 0.7 }); const im = ironM();
    for (const y of [1.2, 2.4]) for (let i = 0; i < 6; i++) { const x = -7.5 + i * 3.0 + (y > 2 ? 0.6 : 0); const u = F.uOf(x);
      for (const s of [-1, 1]) { const p = F.at(u, y, s); const pu = F.at(u, y + 0.05, s), pd = F.at(u, y - 0.05, s); const tilt = Math.atan2(pu.z - pd.z, 0.1) * s; // side lean
        const port = new THREE.Group(); port.position.copy(p); port.rotation.set(-tilt * s, 0, 0); G.add(port);
        const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.5), pm); hole.position.z = s * 0.025; hole.rotation.y = s > 0 ? 0 : Math.PI; port.add(hole);
        const fr = woodM(0x1a1416); for (const [w, h, dx, dy] of [[0.68, 0.07, 0, 0.285], [0.68, 0.07, 0, -0.285], [0.07, 0.5, 0.31, 0], [0.07, 0.5, -0.31, 0]]) box(port, w, h, h > 0.3 ? 0.095 : 0.08, fr, dx, dy, s * 0.03);
        const lid = new THREE.Group(); lid.position.set(0, 0.29, s * 0.07); port.add(lid); const lm = box(lid, 0.6, 0.54, 0.06, lidM, 0, -0.27, 0); lid.userData.s = s; S.portLids.push(lid);
        const bar = makeCannon({ carriage: false, len: 1.3, iron: im }); bar.rotation.y = s > 0 ? 0 : Math.PI; bar.position.set(0, 0, s * -0.9); port.add(bar); bar.userData.s = s; bar.userData.portY = y; S.barrels.push(bar);
        // dark box behind the port so the inside never shows the hull's inner face
        const backM = new THREE.MeshBasicMaterial({ color: 0x0a0606 }); const back = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.5, 0.5), backM); back.position.z = -s * 0.24; port.add(back); } } }
  // ---------- masts, yards, sails ----------
  const mastM = woodM(bad ? 0x3a2c22 : 0x9a6030); const sailK = bad ? 'bad' : 'good';
  const sailMat = (torn) => new THREE.MeshStandardMaterial({ map: sailTex(sailK, torn), roughness: 0.9, side: THREE.DoubleSide, alphaTest: 0.5 });
  const sailM = sailMat(false), sailT = sailMat(true); S.sailM = sailM; S.sailTorn = sailT;
  const masts = bad ? [{ u: 0.74, h: 17 }, { u: 0.5, h: 20 }, { u: 0.27, h: 14.5 }] : [{ u: 0.7, h: 12.5 }, { u: 0.43, h: 14 }];
  S.masts = []; S.sails = [];
  const YAW = 0.45;
  masts.forEach((ms, mi) => { const mg = new THREE.Group(); const x = F.X(ms.u); const base = ms.u < o.castleU ? qY : o.deckY; mg.position.set(x, base, 0); G.add(mg);
    const r0 = bad ? 0.36 : 0.27; cyl(mg, r0 * 0.55, r0, ms.h, mastM, 0, ms.h / 2, 0, 16);
    // yards (rotated about y), two square sails per mast
    const sw = (bad ? 8.0 : 6.0) * (mi === 2 ? 0.8 : 1); const lv = [[ms.h * 0.42, ms.h * 0.27, sw], [ms.h * 0.75, ms.h * 0.22, sw * 0.8]];
    const sails = [];
    for (const [yy, sh, w] of lv) { const yg = new THREE.Group(); yg.position.y = yy; yg.rotation.y = YAW; mg.add(yg);
      const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, w + 0.6, 10), mastM); yard.rotation.x = Math.PI / 2; yg.add(yard);
      const geo = new THREE.PlaneGeometry(w, sh, 14, 10); geo.rotateY(Math.PI / 2); // width along z, bulge along +x
      const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); const uu = z / w + 0.5, vv = y / sh + 0.5; const bulge = Math.sin(uu * Math.PI) * Math.sin((1 - vv) * Math.PI * 0.9 + 0.15) * 0.9; p.setXYZ(i, bulge + 0.18, y - sh / 2 - 0.08, z * (1 - 0.06 * (1 - vv))); }
      geo.computeVertexNormals(); const s = new THREE.Mesh(geo, sailM); yg.add(s); sails.push(s); S.sails.push(s); }
    // crow's nest (pirates, main mast) / mast top
    if (bad && mi === 1) { const nest = new THREE.Group(); nest.position.y = ms.h * 0.62; mg.add(nest); const nm = woodM(0x2a2022); const ng = new THREE.CylinderGeometry(0.75, 0.62, 0.6, 20, 1, true); const n = new THREE.Mesh(ng, new THREE.MeshStandardMaterial({ color: 0x2a2022, map: woodTex(), side: THREE.DoubleSide })); n.position.y = 0.3; nest.add(n); const fl = new THREE.Mesh(new THREE.CircleGeometry(0.62, 20), nm); fl.rotation.x = -Math.PI / 2; nest.add(fl); }
    // pennant / flag at top
    const fl = new THREE.Group(); fl.position.y = ms.h - 0.05; mg.add(fl); cyl(fl, 0.03, 0.03, 0.9, mastM, 0, 0.45, 0, 6);
    if (mi === (bad ? 1 : 1)) { const fg = new THREE.PlaneGeometry(bad ? 2.6 : 1.8, bad ? 1.8 : 1.2, 12, 6); fg.translate(-(bad ? 1.3 : 0.9), 0, 0); const f = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: flagTex(sailK), side: THREE.DoubleSide, roughness: 0.8 })); f.position.y = 0.6 - (bad ? 0.9 : 0.6) + 0.9; fl.add(f); S.flag = f; S.flagBase = fg.attributes.position.array.slice(); }
    S.masts.push({ g: mg, x, h: ms.h, base, sails });
  });
  // bowsprit + jib
  { const bu = 0.995; const p0 = V3(F.X(0.93), F.top(0.93) - 0.1, 0); const p1 = V3(F.X(1) + (bad ? 6 : 4.5), F.top(0.93) + (bad ? 2.2 : 1.6), 0); rod(G, p0, p1, bad ? 0.2 : 0.15, mastM, 10);
    const fm = S.masts[0]; const top = V3(fm.x, fm.base + fm.h * 0.62, 0); const a = p1.clone().lerp(p0, 0.08); const lo = p1.clone().lerp(p0, 0.62);
    const geo = new THREE.BufferGeometry(); geo.setFromPoints([top.clone().lerp(a, 0.04), a, lo]); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 1, 1, 0, 0, 0], 2)); geo.computeVertexNormals();
    const jib = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: bad ? 0x3a3638 : 0xf6eedb, roughness: 0.9, side: THREE.DoubleSide })); G.add(jib); S.jib = jib;
    // rigging: stays and shrouds
    const rm = new THREE.MeshStandardMaterial({ color: bad ? 0x1a1414 : 0x3a2a1a, roughness: 0.9 }); S.rig = [];
    rod(G, top, a, 0.025, rm, 4);
    for (const m of S.masts) { const mt = V3(m.x, m.base + m.h * 0.72, 0); for (const s of [-1, 1]) for (const dx of [-0.6, 0, 0.6]) { const u = F.uOf(m.x + dx); const b = F.at(u, F.top(u), s); b.y += 0.05; const r = rod(G, mt, b, 0.02, rm, 4); r.userData.mast = m; S.rig.push(r); } }
    for (let i = 0; i < S.masts.length - 1; i++) { const a2 = S.masts[i], b2 = S.masts[i + 1]; rod(G, V3(a2.x, a2.base + a2.h * 0.95, 0), V3(b2.x, b2.base + b2.h * 0.55, 0), 0.02, rm, 4); } }
  // figurehead-ish bow ornament + anchor
  { const am = ironM(); const an = new THREE.Group(); const u = 0.9; const p = F.at(u, o.deckY - 0.3, -1); an.position.set(p.x, p.y, p.z - 0.08); G.add(an); cyl(an, 0.05, 0.05, 0.9, am, 0, -0.35, 0, 8); const arm = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 8, 20, Math.PI), am); arm.rotation.z = Math.PI; arm.position.y = -0.62; an.add(arm); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 14), am); ring.position.y = 0.15; an.add(ring); }
  shadowAll(G);
  hull.receiveShadow = true;
  S.deckY = o.deckY; S.qY = qY; S.halfW = (x, y) => F.halfW(F.uOf(x), y);
  return S;
}
