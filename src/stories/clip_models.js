// Props for «Скрепка выдала шпиона»: documents with a live texture (rust stain), a Gem paper clip (iron → rust / stainless),
// Soviet kit (pilotka with a star, rifle on the back), desk props for the macro inserts.
import * as THREE from 'three';
import { clamp, lerp, rng, smooth, canvasTex } from '../lib.js';
import { V3, sm, metal, box, cyl, sph, shadowAll, woodM } from './spy_models.js';

// ---------- paper clip (unit: length 1 along +x, width ~0.22 along z, wire in y=0) ----------
export const CLIP_R = 0.02; // wire radius (unit)
export function clipPoints() {
  const P = []; const line = (x0, z0, x1, z1) => { const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.02)); for (let i = 0; i < n; i++) { const k = i / n; P.push([lerp(x0, x1, k), lerp(z0, z1, k)]); } };
  const arc = (cx, cz, r, a0, a1) => { const n = 18; for (let i = 0; i < n; i++) { const a = lerp(a0, a1, i / n); P.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
  // rails: inner +0.055 / -0.055, outer +0.1 / -0.1
  line(0.12, 0.055, -0.3, 0.055); arc(-0.3, 0, 0.055, Math.PI / 2, Math.PI * 1.5);
  line(-0.3, -0.055, 0.36, -0.055); arc(0.36, 0.0225, 0.0775, -Math.PI / 2, Math.PI / 2);
  line(0.36, 0.1, -0.4, 0.1); arc(-0.4, 0, 0.1, Math.PI / 2, Math.PI * 1.5);
  line(-0.4, -0.1, 0.22, -0.1); P.push([0.22, -0.1]);
  return P.map(([x, z]) => [x + 0.04, z]); // centre the bounding box
}
export function makeClip(len = 0.12, kind = 'iron') {
  const pts = clipPoints().map(([x, z]) => V3(x * len, 0, z * len));
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 420, CLIP_R * len, 10, false);
  const mat = kind === 'steel' ? new THREE.MeshStandardMaterial({ color: 0xf2f5f8, metalness: 1.0, roughness: 0.12, envMapIntensity: 1.6 })
    : new THREE.MeshStandardMaterial({ color: 0xa8acb0, metalness: 0.8, roughness: 0.35, map: rustSpots() });
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
  // round end caps
  for (const p of [pts[0], pts[pts.length - 1]]) { const c = new THREE.Mesh(new THREE.SphereGeometry(CLIP_R * len, 10, 8), mat); c.position.copy(p); m.add(c); }
  const g = new THREE.Group(); g.add(m); g.userData = { mat, kind };
  return g;
}
let _rs = null;
function rustSpots() { if (_rs) return _rs; _rs = canvasTex(256, 32, (g, w, h) => { const r = rng(17); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${150 + r() * 60},${110 + r() * 50},${90 + r() * 30},${0.25 + r() * 0.4})`; g.beginPath(); g.ellipse(r() * w, r() * h, 2 + r() * 7, 1 + r() * 4, 0, 0, 7); g.fill(); } }, [1, 1]); return _rs; }
// rust k 0..1 : iron grey → orange-brown, shiny → matte
export function setRust(clip, k) { const m = clip.userData.mat; if (clip.userData.kind === 'steel') return;
  m.color.setRGB(lerp(0.66, 0.55, k), lerp(0.675, 0.27, k), lerp(0.69, 0.1, k)); m.metalness = lerp(0.8, 0.15, k); m.roughness = lerp(0.35, 0.95, k); }

// ---------- document (texture 512×708, 0.42 × 0.58 in the insert) ----------
export const DOC_W = 512, DOC_H = 708;
export const CLIP_PX = [112, 22], CLIP_LPX = 146; // clip centre in canvas px, px per clip-unit
export const PHOTO = [40, 34, 150, 196]; // x, y, w, h
export const STAMP = [372, 574, 74];
export const SIGN = [150, 618];
const basePaper = {};
function paperBase(kind) { if (basePaper[kind]) return basePaper[kind]; const c = document.createElement('canvas'); c.width = DOC_W; c.height = DOC_H; const g = c.getContext('2d'); const r = rng(kind === 'su' ? 3 : 4);
  g.fillStyle = kind === 'su' ? '#ddcca4' : '#e6dcc0'; g.fillRect(0, 0, DOC_W, DOC_H);
  for (let i = 0; i < 1400; i++) { g.fillStyle = r() > 0.5 ? 'rgba(160,130,80,0.05)' : 'rgba(255,255,255,0.08)'; g.beginPath(); g.arc(r() * DOC_W, r() * DOC_H, 1 + r() * 4, 0, 7); g.fill(); }
  // fold line
  g.strokeStyle = 'rgba(120,100,60,0.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, DOC_H / 2); g.lineTo(DOC_W, DOC_H / 2 + 3); g.stroke();
  // border
  g.strokeStyle = '#7a5a3a'; g.lineWidth = 3; g.strokeRect(14, 14, DOC_W - 28, DOC_H - 28);
  g.fillStyle = '#3a2a1e'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 36px Mont'; g.fillText('УДОСТОВЕРЕНИЕ', 350, 70); g.font = '800 26px Mont'; g.fillText('ЛИЧНОСТИ', 350, 108);
  g.font = '800 20px Mont'; g.fillStyle = '#8a1a14'; g.fillText('КРАСНАЯ АРМИЯ', 350, 146);
  // photo
  const [px, py, pw, ph] = PHOTO; g.fillStyle = '#d8d2c4'; g.fillRect(px - 4, py - 4, pw + 8, ph + 8); const pg = g.createLinearGradient(0, py, 0, py + ph); pg.addColorStop(0, '#b8b2a6'); pg.addColorStop(1, '#8c867a'); g.fillStyle = pg; g.fillRect(px, py, pw, ph);
  g.fillStyle = '#4a4640'; g.beginPath(); g.ellipse(px + pw / 2, py + ph + 10, 70, 60, 0, Math.PI, 0); g.fill(); // shoulders
  g.fillStyle = '#d0c8b8'; g.beginPath(); g.ellipse(px + pw / 2, py + ph * 0.48, 38, 46, 0, 0, 7); g.fill(); // face
  g.fillStyle = '#5a564c'; g.beginPath(); g.moveTo(px + pw / 2 - 46, py + ph * 0.3); g.lineTo(px + pw / 2 + 46, py + ph * 0.3); g.lineTo(px + pw / 2 + 30, py + ph * 0.17); g.lineTo(px + pw / 2 - 34, py + ph * 0.2); g.closePath(); g.fill(); // pilotka
  g.fillStyle = '#3a362e'; for (const dx of [-14, 14]) { g.beginPath(); g.arc(px + pw / 2 + dx, py + ph * 0.46, 4, 0, 7); g.fill(); } g.fillRect(px + pw / 2 - 12, py + ph * 0.6, 24, 3);
  // lines with handwriting
  const ink = '#2a3a8a'; const rows = [['Фамилия', 'Иванов'], ['Имя', 'Иван'], ['Отчество', 'Петрович'], ['Звание', 'рядовой'], ['Часть', 'п/п 1043']];
  rows.forEach(([a, b], i) => { const y = 286 + i * 52; g.fillStyle = '#3a2a1e'; g.textAlign = 'left'; g.font = '800 20px Mont'; g.fillText(a, 40, y); g.strokeStyle = 'rgba(60,40,20,0.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(160, y + 12); g.lineTo(470, y + 12); g.stroke();
    g.fillStyle = ink; g.font = 'italic 800 26px Mont'; g.save(); g.translate(176, y - 2); g.rotate(-0.02); g.fillText(b, 0, 0); g.restore(); });
  // stamp
  const [sx, sy, sr] = STAMP; g.save(); g.translate(sx, sy); g.rotate(-0.25); g.strokeStyle = 'rgba(110,50,150,0.75)'; g.fillStyle = 'rgba(110,50,150,0.75)'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, sr, 0, 7); g.stroke(); g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, sr - 18, 0, 7); g.stroke();
  g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 11 : 27; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill();
  g.font = '800 13px Mont'; g.textAlign = 'center'; const txt = 'ВОЕНКОМАТ * ВОЕНКОМАТ * '; for (let i = 0; i < txt.length; i++) { const a = -Math.PI / 2 + (i / txt.length) * Math.PI * 2; g.save(); g.rotate(a + Math.PI / 2); g.fillText(txt[i], 0, -sr + 10); g.restore(); } g.restore();
  // signature
  g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); const [qx, qy] = SIGN; g.moveTo(qx - 70, qy + 6); for (let i = 0; i <= 40; i++) { const u = i / 40; g.lineTo(qx - 70 + u * 150, qy + Math.sin(u * 20) * 12 * (1 - u * 0.5) - u * 14); } g.stroke();
  g.fillStyle = '#3a2a1e'; g.textAlign = 'left'; g.font = '800 18px Mont'; g.fillText('Подпись', 40, 622); g.fillText('М. П.', 300, 660);
  basePaper[kind] = c; return c; }
export function makeDocTex() { const c = document.createElement('canvas'); c.width = DOC_W; c.height = DOC_H; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { c, key: null }; return t; }
// kind 'su' | 'de' ; stain 0..1 — rust print of the clip on the paper
export function drawDoc(t, kind, stain = 0) { stain = clamp(stain); const key = kind + ':' + stain.toFixed(3); if (t.userData.key === key) return; t.userData.key = key; const g = t.userData.c.getContext('2d');
  g.clearRect(0, 0, DOC_W, DOC_H); g.drawImage(paperBase(kind), 0, 0);
  if (stain > 0) { const pts = clipPoints(); const [cx, cy] = CLIP_PX; const P = ([x, z]) => [cx + z * CLIP_LPX, cy - x * CLIP_LPX];
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    // halo
    g.filter = 'blur(6px)'; g.strokeStyle = `rgba(150,65,15,${0.6 * stain})`; g.lineWidth = 20; g.beginPath(); pts.forEach((p, i) => { const [x, y] = P(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
    g.filter = 'blur(1.5px)'; g.strokeStyle = `rgba(115,45,10,${0.95 * stain})`; g.lineWidth = 7; g.stroke(); g.filter = 'none';
    // drips / streaks below the clip
    const r = rng(23); for (let i = 0; i < 14; i++) { const [x, y] = P(pts[Math.floor(r() * pts.length)]); if (y < 4) continue; const L = (30 + r() * 80) * smooth(clamp(stain * 1.4 - r() * 0.4)); if (L <= 1) continue;
      const gr = g.createLinearGradient(x, y, x, y + L); gr.addColorStop(0, `rgba(140,60,18,${0.8 * stain})`); gr.addColorStop(1, 'rgba(140,60,18,0)'); g.strokeStyle = gr; g.lineWidth = 3 + r() * 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y + L); g.stroke(); }
    for (let i = 0; i < 40; i++) { const [x, y] = P(pts[Math.floor(r() * pts.length)]); if (y < 2) continue; g.fillStyle = `rgba(150,70,20,${(0.2 + r() * 0.4) * stain})`; g.beginPath(); g.arc(x + (r() - 0.5) * 16, y + (r() - 0.5) * 16, 1 + r() * 4, 0, 7); g.fill(); }
    g.restore(); }
  t.needsUpdate = true; }
// a document: group in its local XZ plane (normal +y, top edge towards -z), with the clip on the top edge over the photo
export function makeDoc(tex, w = 0.42, kind = 'iron') { const h = w * DOC_H / DOC_W; const g = new THREE.Group(); const th = w * 0.006;
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })); top.rotation.x = -Math.PI / 2; top.position.y = th * 1.3; top.receiveShadow = true; g.add(top);
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, th, h), sm(0xe8dcc0, { roughness: 0.9 })); back.position.y = th / 2; back.castShadow = true; back.receiveShadow = true; g.add(back);
  const back2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, th, h * 0.98), sm(0xd8ccae, { roughness: 0.9 })); back2.position.set(w * 0.012, -th * 0.4, h * 0.01); back2.rotation.y = 0.03; back2.castShadow = true; g.add(back2);
  const clipLen = w * CLIP_LPX / DOC_W * 1.0; const clip = makeClip(clipLen, kind); clip.rotation.y = Math.PI / 2;
  clip.position.set((CLIP_PX[0] / DOC_W - 0.5) * w, th + CLIP_R * clipLen * 0.9, (CLIP_PX[1] / DOC_H - 0.5) * h); g.add(clip);
  g.userData = { w, h, clip, th, top };
  return g; }
// doc-local point from canvas px
export const docPoint = (doc, px, py, up = 0) => { doc.updateMatrixWorld(true); const { w, h, th } = doc.userData; return doc.localToWorld(V3((px / DOC_W - 0.5) * w, th + up, (py / DOC_H - 0.5) * h)); };
// orient a doc in world: centre, normal (front face direction), top hint
const _m = new THREE.Matrix4();
export function orientDoc(doc, centre, normal, topHint) { const Y = normal.clone().normalize(); const T = topHint.clone().sub(Y.clone().multiplyScalar(topHint.dot(Y))).normalize(); const Z = T.negate(); const X = V3().crossVectors(Y, Z).normalize();
  doc.quaternion.setFromRotationMatrix(_m.makeBasis(X, Y, Z)); doc.position.copy(centre); }

// ---------- Soviet kit ----------
export function makeStar(r = 0.05, col = 0xd8241c) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.42 : r; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: r * 0.25, bevelEnabled: true, bevelThickness: r * 0.08, bevelSize: r * 0.06, bevelSegments: 1 });
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.2, emissive: col, emissiveIntensity: 0.15 })); }
// пилотка: мягкая «лодочка» вдоль головы — купол-эллипсоид со смятым гребнем сверху + отвороты по низу + звезда спереди
export function makePilotka(col, { w = 0.3, l = 0.34, h = 0.15, top = 0.42 } = {}) { const g = new THREE.Group(); const c = new THREE.Color(col);
  const geo = new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const pinch = lerp(1, top, Math.pow(y, 1.6)); p.setXYZ(i, x * w * pinch, 0.055 + y * h + z * z * 0.07 * (0.4 + y), z * l); }
  geo.computeVertexNormals(); const crown = new THREE.Mesh(geo, sm(c, { roughness: 0.8, side: THREE.DoubleSide })); g.add(crown);
  // отвороты (борт): сужаются книзу, плотно обхватывают голову
  const bg = new THREE.CylinderGeometry(1.0, 0.96, 1, 48, 1, true); bg.scale(w, 0.075, l); bg.translate(0, 0.035, 0);
  const band = new THREE.Mesh(bg, sm(c.clone().multiplyScalar(0.88), { roughness: 0.8, side: THREE.DoubleSide })); g.add(band);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 64), sm(c.clone().multiplyScalar(0.7))); lip.rotation.x = Math.PI / 2; lip.scale.set(w, l, 1); lip.position.y = 0.072; g.add(lip);
  const st = makeStar(0.036); st.position.set(0, 0.04, l + 0.008); st.rotation.x = 0.05; g.add(st);
  shadowAll(g); return g; }
// фуражка: околыш (красный), тулья шире околыша, чёрный лакированный козырёк, ремешок, звезда
export function makeFurazhka(col, { R = 0.31 } = {}) { const g = new THREE.Group(); const c = new THREE.Color(col);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(R, R - 0.01, 0.09, 48, 1, true), sm(0xb8281e, { roughness: 0.6, side: THREE.DoubleSide })); band.position.y = 0.045; g.add(band);
  const prof = [[0.0, 0.2], [0.2, 0.2], [0.33, 0.19], [0.385, 0.165], [0.37, 0.12], [R, 0.09]].map(([x, y]) => new THREE.Vector2(x, y));
  const crown = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), sm(c, { roughness: 0.75, side: THREE.DoubleSide })); crown.scale.z = 1.06; g.add(crown);
  const pip = new THREE.Mesh(new THREE.TorusGeometry(0.376, 0.008, 6, 48), sm(0xb8281e)); pip.rotation.x = Math.PI / 2; pip.position.y = 0.152; pip.scale.set(1, 1.06, 1); g.add(pip);
  const vis = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.018, 32, 1, false, -Math.PI * 0.42, Math.PI * 0.84), new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.18, metalness: 0.3 }));
  vis.scale.set(1, 1, 0.62); vis.position.set(0, 0.005, 0.12 + (R - 0.31) * 0.6); vis.rotation.x = 0.32; g.add(vis);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(R + 0.006, 0.008, 6, 32, Math.PI * 0.7), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.3 })); strap.rotation.set(Math.PI / 2, 0, Math.PI * 0.15); strap.position.y = 0.025; g.add(strap);
  for (const sx of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), metal(0xc8a040, 0.3)); b.position.set(sx * (R - 0.04), 0.03, Math.sqrt(R * R - (R - 0.04) ** 2) + 0.012); g.add(b); }
  const st = makeStar(0.042); st.position.set(0, 0.048, R + 0.006); g.add(st);
  shadowAll(g); return g; }
export function makeRifle() { const g = new THREE.Group(); const wd = woodM(0x9a6a3a), mt = metal(0x2a2a2c, 0.45);
  box(g, 0.075, 0.62, 0.05, wd, 0, 0.31, 0, 0.012); const butt = box(g, 0.1, 0.2, 0.055, wd, 0.01, 0.02, 0, 0.015); butt.rotation.z = 0.1;
  cyl(g, 0.017, 0.017, 0.62, mt, 0.0, 0.88, 0.0, 10); cyl(g, 0.026, 0.026, 0.14, mt, 0.0, 0.58, 0.0, 12); const bolt = sph(g, 0.02, mt, 0.05, 0.57, 0); box(g, 0.05, 0.012, 0.012, mt, 0.03, 0.57, 0);
  cyl(g, 0.006, 0.004, 0.42, metal(0x6a6a6c, 0.3), 0.025, 1.38, 0, 6); // bayonet
  for (const y of [0.42, 0.75]) cyl(g, 0.03, 0.03, 0.02, mt, 0, y, 0, 10);
  shadowAll(g); return g; }
export function makeInkwell() { const g = new THREE.Group(); const gl = new THREE.MeshStandardMaterial({ color: 0x8aa0b0, roughness: 0.1, metalness: 0.1 }); box(g, 0.08, 0.06, 0.08, gl, 0, 0.03, 0, 0.012); cyl(g, 0.022, 0.022, 0.02, sm(0x222222), 0, 0.07, 0, 12);
  const pen = new THREE.Group(); cyl(pen, 0.007, 0.007, 0.2, sm(0x5a2a1a), 0, 0.1, 0, 8); cyl(pen, 0.0, 0.006, 0.03, metal(0xb0a080, 0.3), 0, -0.01, 0, 8); pen.position.set(0.0, 0.05, 0); pen.rotation.z = 0.35; g.add(pen); shadowAll(g); return g; }
export function makeTeaGlass() { const g = new THREE.Group(); const hold = metal(0xb8a070, 0.35); cyl(g, 0.04, 0.035, 0.09, hold, 0, 0.045, 0, 18);
  const gl = cyl(g, 0.034, 0.032, 0.11, new THREE.MeshStandardMaterial({ color: 0x9a4a18, roughness: 0.1, metalness: 0.0 }), 0, 0.07, 0, 18); const hd = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 12, Math.PI), hold); hd.position.set(0.045, 0.05, 0); hd.rotation.z = -Math.PI / 2; g.add(hd);
  const sp = cyl(g, 0.004, 0.004, 0.16, metal(0xcfcfcf, 0.2), 0.012, 0.13, 0, 6); sp.rotation.z = 0.2; shadowAll(g); return g; }
export function makeRubberStamp() { const g = new THREE.Group(); cyl(g, 0.035, 0.035, 0.02, sm(0x2a2a2a), 0, 0.01, 0, 18); cyl(g, 0.012, 0.016, 0.06, woodM(0x8a5a30), 0, 0.05, 0, 12); sph(g, 0.022, woodM(0x8a5a30), 0, 0.09, 0); shadowAll(g); return g; }
export function makeFolder(label) { const g = new THREE.Group(); box(g, 0.34, 0.012, 0.46, sm(0xc8a060, { roughness: 0.9 }), 0, 0.006, 0, 0.004);
  const t = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#efe4c8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#5a3a20'; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8); c.fillStyle = '#3a2a1e'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 30px Mont'; c.fillText('ДЕЛО №', w / 2, h * 0.32); c.fillStyle = '#c0281e'; c.font = '800 34px Mont'; c.fillText(label, w / 2, h * 0.68); });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.11), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); p.rotation.x = -Math.PI / 2; p.position.set(0, 0.0135, -0.08); g.add(p);
  shadowAll(g); return g; }
