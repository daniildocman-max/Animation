// Models for «Домашняя АЗС»: frog hero «Квакс» (frog head, yellow hoodie), greenhouse, hand pump, distillation still,
// mangal with shashlik, cars, tree with a hollow, fuel nozzle, jerrycans, barrels, banknotes, pipes/hoses with reveal.
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { Char3D } from '../char3d.js';
import { V3, sm, metal, RB, box, cyl, shadowAll, makeTree } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll, makeTree };

export const oilMat = () => new THREE.MeshPhysicalMaterial({ color: 0x0b0b0e, roughness: 0.12, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 });
export const copper = () => new THREE.MeshStandardMaterial({ color: 0xd8864a, roughness: 0.28, metalness: 0.85 });

// ================= FROG HERO «КВАКС» =================
const frogFaceCache = new Map();
function frogFaceTex(f) {
  const key = f.mouth + '|' + (f.blush ?? 1); if (frogFaceCache.has(key)) return frogFaceCache.get(key);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); const cx = 512, my = 300;
  g.lineCap = 'round'; g.lineJoin = 'round';
  // blush
  g.fillStyle = 'rgba(240,120,130,0.85)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 108, my + 6, 26, 13, 0, 0, 7); g.fill(); }
  // nostrils
  g.fillStyle = '#2a1a10'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 13, 236, 4.5, 6, 0, 0, 7); g.fill(); }
  const ink = '#2a140c'; g.strokeStyle = ink; g.lineWidth = 11;
  const openM = (w, h, y = my + 8, tongue = true) => { g.fillStyle = '#4a1010'; g.beginPath(); g.ellipse(cx, y, w, h, 0, 0, 7); g.fill(); if (tongue) { g.save(); g.clip(); g.fillStyle = '#e8606a'; g.beginPath(); g.ellipse(cx, y + h * 0.8, w * 0.7, h * 0.55, 0, 0, 7); g.fill(); g.restore(); } g.lineWidth = 8; g.beginPath(); g.ellipse(cx, y, w, h, 0, 0, 7); g.stroke(); };
  switch (f.mouth) {
    case 'grin': g.fillStyle = '#4a1010'; g.beginPath(); g.moveTo(cx - 92, my - 10); g.quadraticCurveTo(cx, my + 80, cx + 92, my - 10); g.closePath(); g.fill(); g.save(); g.clip(); g.fillStyle = '#e8606a'; g.beginPath(); g.ellipse(cx, my + 44, 44, 22, 0, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.fillRect(cx - 80, my - 14, 160, 12); g.restore(); g.lineWidth = 9; g.beginPath(); g.moveTo(cx - 92, my - 10); g.quadraticCurveTo(cx, my + 80, cx + 92, my - 10); g.closePath(); g.stroke(); break;
    case 'open': openM(30, 28); break;
    case 'o': openM(16, 20, my + 10, false); break;
    case 'scream': openM(40, 46, my + 14); break;
    case 'frown': g.beginPath(); g.moveTo(cx - 70, my + 26); g.quadraticCurveTo(cx, my - 18, cx + 70, my + 26); g.stroke(); break;
    case 'wavy': g.beginPath(); g.moveTo(cx - 64, my + 6); for (let k = 1; k <= 8; k++) g.lineTo(cx - 64 + k * 16, my + 6 + (k % 2 ? -9 : 9)); g.stroke(); break;
    case 'flat': g.beginPath(); g.moveTo(cx - 54, my + 8); g.lineTo(cx + 54, my + 8); g.stroke(); break;
    case 'smirk': g.beginPath(); g.moveTo(cx - 70, my + 10); g.quadraticCurveTo(cx + 10, my + 36, cx + 84, my - 12); g.stroke(); break;
    default: g.beginPath(); g.moveTo(cx - 96, my - 6); g.quadraticCurveTo(cx, my + 50, cx + 96, my - 6); g.stroke(); // smile
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; frogFaceCache.set(key, t); return t;
}
export function makeFrog() {
  const SK = '#5ccf3c';
  const h = new Char3D({ smooth: true, skin: SK, coat: '#f2b02c', pants: '#18a39a', shoes: '#f4efe2', sole: '#e8382a', coatLen: 0, cuff: '#e8a020', hair: SK });
  // head: wide frog ellipsoid, no hair / ears
  h.head.children.forEach((o) => { if (o !== h.skull && o !== h.faceMesh) o.visible = false; });
  const HS = [1.6, 0.96, 1.1]; h.skull.scale.set(...HS); h.faceMesh.scale.set(HS[0] * 1.004, HS[1] * 1.004, HS[2] * 1.004); h.skull.position.y = h.faceMesh.position.y = 0.27;
  // big white eyeballs sitting ON TOP of the head (like the reference): green socket behind, white ball, black pupil + highlight
  const skinM = h.M.skin; const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28 }); const black = new THREE.MeshPhysicalMaterial({ color: 0x080808, roughness: 0.15, clearcoat: 1 });
  const eyes = []; for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * 0.215, 0.575, 0.075); e.rotation.y = s * 0.14; h.head.add(e);
    const sock = new THREE.Mesh(new THREE.SphereGeometry(0.152, 32, 24), skinM); sock.position.set(0, -0.03, -0.05); sock.scale.set(1.0, 0.96, 0.92); e.add(sock);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.142, 32, 24), white); ball.position.set(0, 0, 0.012); e.add(ball);
    const pup = new THREE.Group(); pup.position.copy(ball.position); e.add(pup);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 18), black); p.position.set(0, -0.004, 0.112); p.scale.z = 0.55; pup.add(p);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); hl.position.set(-0.026, 0.026, 0.146); pup.add(hl);
    const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); hl2.position.set(0.022, -0.028, 0.146); pup.add(hl2);
    const lp = new THREE.Group(); lp.position.copy(ball.position); e.add(lp);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), skinM); lp.add(lid);
    eyes.push({ e, pup, lp, lid, s }); }
  // hoodie: hood roll around the neck, drawstrings, hem band
  const coat = h.M.coat; const hood = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.085, 16, 32), coat); hood.rotation.x = Math.PI / 2 + 0.25; hood.position.set(0, 0.63, -0.03); hood.scale.set(1.15, 1, 0.85); h.spine.add(hood);
  const cord = sm(0xffffff); for (const s of [-1, 1]) { cyl(h.spine, 0.009, 0.009, 0.13, cord, s * 0.05, 0.5, 0.17, 6); const a = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), cord); a.position.set(s * 0.05, 0.43, 0.17); h.spine.add(a); }
  const hem = cyl(h.spine, 0.215, 0.24, 0.09, coat, 0, 0.04, 0, 28); hem.scale.z = 0.74;
  const pocket = box(h.spine, 0.26, 0.12, 0.02, sm(0xe8a422), 0, 0.17, 0.165, 0.01);
  h.frogEyes = eyes; h.face = { eyes: 'open', mouth: 'smile' };
  h.setFace = function (f) {
    Object.assign(this.face, f); const F = this.face; this.faceMat.map = frogFaceTex(F); this.faceMat.needsUpdate = true;
    // lid angle: hidden when the eye is open; 0 = upper half covered; PI/2 = fully closed
    let lidA = { half: 0.15, dizzy: 0.15, closed: 1.57, happy: 1.57, squeeze: 1.57, x: 1.57 }[F.eyes]; const slant = F.brow === 'angry' ? 0.5 : F.brow === 'worried' ? -0.45 : 0;
    if (lidA === undefined && slant) lidA = -0.45;
    for (const E of eyes) { E.lp.rotation.set(0, 0, 0); E.lid.visible = lidA !== undefined; if (E.lid.visible) { E.lp.rotateZ(-E.s * slant); E.lid.rotation.x = lidA; }
      const ps = F.eyes === 'wide' ? 0.78 : 1; E.pup.scale.setScalar(ps); E.pup.rotation.set(-(F.look?.[1] ?? 0) * 0.45, (F.look?.[0] ?? 0) * 0.55, 0); }
  };
  h.setFace({}); shadowAll(h.group); return h;
}

// ================= SMALL PROPS =================
export function makeShovel() { // grip at origin, blade along -y
  const g = new THREE.Group(); cyl(g, 0.018, 0.018, 0.85, sm(0xb07a42), 0, -0.3, 0, 10);
  const bl = new THREE.Mesh(RB(0.2, 0.26, 0.03, 0.012), metal(0x8a96a2, 0.35)); bl.position.y = -0.84; g.add(bl);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.1, 4), metal(0x8a96a2, 0.35)); tip.rotation.set(Math.PI, Math.PI / 4, 0); tip.scale.z = 0.15; tip.position.y = -1.0; g.add(tip);
  cyl(g, 0.02, 0.02, 0.14, sm(0x222222), 0, 0.12, 0, 8).rotation.z = Math.PI / 2; shadowAll(g); return g;
}
export function makeBucketOil() { // bucket, rim centre at origin
  const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.24, 20, 1, true), metal(0x9aaab8, 0.35)); b.material.side = THREE.DoubleSide; b.position.y = -0.12; g.add(b);
  const bt = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), metal(0x8a9aa8, 0.4)); bt.rotation.x = -Math.PI / 2; bt.position.y = -0.24; g.add(bt);
  const o = new THREE.Mesh(new THREE.CircleGeometry(0.135, 20), oilMat()); o.rotation.x = -Math.PI / 2; o.position.y = -0.03; g.add(o);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.007, 6, 20, Math.PI), metal(0x555555)); g.add(hd); shadowAll(g); return g;
}
export function makeWrench() { const g = new THREE.Group(); const m = metal(0x9aa4ae, 0.3); box(g, 0.03, 0.22, 0.012, m, 0, -0.08, 0); const hd = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.014, 6, 14, Math.PI * 1.5), m); hd.position.y = -0.2; hd.rotation.z = Math.PI * 0.25; g.add(hd); shadowAll(g); return g; }
export function makeFan() { const g = new THREE.Group(); cyl(g, 0.012, 0.012, 0.12, sm(0x6a4a2a), 0, -0.04, 0, 6); const s = new THREE.Shape(); s.moveTo(0, 0); s.absarc(0, 0, 0.17, Math.PI * 0.2, Math.PI * 0.8, false); s.closePath();
  const f = new THREE.Mesh(new THREE.ShapeGeometry(s), sm(0xe8402a, { side: THREE.DoubleSide })); f.rotation.z = Math.PI; f.position.y = -0.1; g.add(f); shadowAll(g); return g; }
export function makeShades() { const g = new THREE.Group(); const gm = new THREE.MeshPhysicalMaterial({ color: 0x0a0a0a, roughness: 0.05, clearcoat: 1, metalness: 0.3 });
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), gm); l.position.set(s * 0.13, 0, 0); l.scale.y = 0.72; g.add(l); } box(g, 0.1, 0.015, 0.01, gm, 0, 0.03, 0); return g; }
export function makeChain() { const g = new THREE.Group(); const gold = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 0.9, roughness: 0.25 });
  for (let i = 0; i < 18; i++) { const a = -Math.PI * 0.9 + i / 17 * Math.PI * 0.8; const l = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.006, 6, 10), gold); l.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.22, 0); l.rotation.set(0, i % 2 ? Math.PI / 2 : 0, a); g.add(l); }
  const md = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 20), gold); md.rotation.x = Math.PI / 2; md.position.set(0, -0.25, 0.005); g.add(md); return g; }

// fuel nozzle «пистолет»: grip at origin, spout forward (+x)
export function makeNozzle() {
  const g = new THREE.Group(); const blk = sm(0x1a1a1a, { roughness: 0.5 }), yel = sm(0xffc81f, { roughness: 0.45 });
  box(g, 0.05, 0.16, 0.05, blk, 0, -0.04, 0, 0.015); const bd = box(g, 0.2, 0.08, 0.06, yel, 0.08, 0.06, 0, 0.02);
  const sp = cyl(g, 0.016, 0.014, 0.22, metal(0xb8bcc0, 0.3), 0.28, 0.05, 0, 10); sp.rotation.z = Math.PI / 2 + 0.25;
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 12, Math.PI), blk); guard.position.set(0.06, -0.0, 0); guard.rotation.z = Math.PI; g.add(guard);
  shadowAll(g); g.userData.hoseEnd = V3(-0.03, -0.12, 0); return g;
}
export function makeJerrycan(col = 0xd8302a, label = 'БЕНЗИН') {
  const g = new THREE.Group(); const m = sm(col, { roughness: 0.45 }); box(g, 0.34, 0.44, 0.16, m, 0, 0.22, 0, 0.03);
  box(g, 0.14, 0.04, 0.05, m, -0.04, 0.47, 0, 0.012); cyl(g, 0.025, 0.025, 0.07, sm(0x222222), 0.11, 0.47, 0, 10).rotation.z = -0.5;
  if (label) { const t = canvasTex(256, 128, (c, W, H) => { c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, W, H); c.fillStyle = '#ffffff'; c.font = `800 ${label.length > 7 ? 30 : 44}px Mont`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, W / 2, H / 2); });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6 })); p.position.set(0, 0.22, 0.082); g.add(p); }
  shadowAll(g); return g;
}
export function makeBarrel(col = 0x2a5aa8, label = null) {
  const g = new THREE.Group(); const t = label ? canvasTex(512, 256, (c, W, H) => { c.fillStyle = '#' + new THREE.Color(col).getHexString(); c.fillRect(0, 0, W, H); const r = rng(5); for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(0,0,0,0.06)'; c.fillRect(r() * W, r() * H, 6, 2); }
    c.fillStyle = 'rgba(245,240,220,0.92)'; c.font = '800 50px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, W * 0.5, H / 2); }) : null;
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.82, 28), new THREE.MeshStandardMaterial({ color: label ? 0xffffff : col, map: t, roughness: 0.45, metalness: 0.3 })); b.position.y = 0.41; b.rotation.y = -Math.PI / 2; g.add(b);
  for (const y of [0.2, 0.62]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.014, 6, 28), metal(new THREE.Color(col).multiplyScalar(0.7).getHex(), 0.4)); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
  shadowAll(g); return g;
}
export function makeJarShelf() {
  const g = new THREE.Group(); const w = sm(0x8a5a32); for (const x of [-0.55, 0.55]) box(g, 0.05, 1.4, 0.3, w, x, 0.7, 0); for (const y of [0.3, 0.75, 1.2]) box(g, 1.15, 0.04, 0.3, w, 0, y, 0);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.35 }); const cols = [0xd8302a, 0xe89a2a, 0x4a9a3a, 0x9a3a8a];
  let k = 0; for (const y of [0.32, 0.77, 1.22]) for (let i = 0; i < 4; i++) { const x = -0.38 + i * 0.25; const c = cyl(g, 0.075, 0.075, 0.2, sm(cols[(k++) % 4], { roughness: 0.6 }), x, y + 0.1, 0, 12); const j = cyl(g, 0.085, 0.085, 0.24, glass, x, y + 0.12, 0, 14); const lid = cyl(g, 0.07, 0.07, 0.03, metal(0xc8c8c8, 0.3), x, y + 0.255, 0, 12); }
  shadowAll(g); return g;
}

// ================= GREENHOUSE (arched, along z) =================
// local: x across (±W/2), y up, z from 0 (front, faces the camera) to -L
export function makeGreenhouse(W = 2.7, Hh = 2.1, L = 3.1) {
  const g = new THREE.Group(); const fr = sm(0xf2f2ee, { roughness: 0.5 }); const rx = W / 2;
  const arc = (z) => { const pts = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI; pts.push(V3(Math.cos(a) * rx, Math.sin(a) * Hh, z)); } return new THREE.CatmullRomCurve3(pts); };
  const ribs = []; for (let i = 0; i <= 4; i++) { const z = -i * L / 4; const m = new THREE.Mesh(new THREE.TubeGeometry(arc(z), 40, 0.035, 8), fr); g.add(m); ribs.push(m); }
  for (const a of [0.0, 0.35, 0.8, 1.2, Math.PI / 2, Math.PI - 1.2, Math.PI - 0.8, Math.PI - 0.35, Math.PI]) { const m = cyl(g, 0.022, 0.022, L, fr, Math.cos(a) * rx, Math.sin(a) * Hh, -L / 2, 8); m.rotation.x = Math.PI / 2; }
  const pM = new THREE.MeshStandardMaterial({ color: 0xe8f6ff, roughness: 0.15, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false });
  const sk = new THREE.CylinderGeometry(1, 1, L, 40, 1, true, -Math.PI / 2, Math.PI); sk.rotateX(Math.PI / 2); sk.rotateZ(0); sk.scale(rx, Hh, 1); sk.translate(0, 0, -L / 2);
  const skin = new THREE.Mesh(sk, pM); skin.renderOrder = 3; g.add(skin);
  const sh = new THREE.Shape(); sh.moveTo(rx, 0); for (let i = 1; i <= 24; i++) { const a = i / 24 * Math.PI; sh.lineTo(Math.cos(a) * rx, Math.sin(a) * Hh); } sh.closePath();
  const back = new THREE.Mesh(new THREE.ShapeGeometry(sh), pM); back.position.z = -L; back.renderOrder = 3; g.add(back);
  const front = new THREE.Group();
  // door frame on the front
  for (const s of [-1, 1]) cyl(g, 0.025, 0.025, 1.75, fr, s * 0.45, 0.875, 0.01, 8); cyl(g, 0.025, 0.025, 0.9, fr, 0, 1.75, 0.01, 8).rotation.z = Math.PI / 2;
  // wooden base frame
  const wd = sm(0x9a6a3a); for (const s of [-1, 1]) box(g, 0.1, 0.14, L, wd, s * (rx - 0.02), 0.07, -L / 2); box(g, W, 0.14, 0.1, wd, 0, 0.07, -L);
  shadowAll(g); skin.castShadow = false; back.castShadow = false; skin.receiveShadow = false;
  g.userData = { skin, front, back }; return g;
}
export function makeTomato(h = 1.1, seed = 1) {
  const g = new THREE.Group(); const r = rng(seed); const leaf = sm(0x3f8a2e, { roughness: 0.7, flatShading: true }); const red = sm(0xe83a2a, { roughness: 0.3 });
  cyl(g, 0.012, 0.012, h + 0.15, sm(0xb08a5a), 0.06, (h + 0.15) / 2, 0, 6); cyl(g, 0.018, 0.022, h, sm(0x4a8a2a), 0, h / 2, 0, 6);
  for (let i = 0; i < 7; i++) { const y = 0.25 + i / 7 * (h - 0.2); const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09 + r() * 0.05, 1), leaf); l.position.set((r() - 0.5) * 0.25, y, (r() - 0.5) * 0.25); l.scale.y = 0.6; g.add(l); }
  for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.SphereGeometry(0.045 + r() * 0.02, 14, 10), red); t.position.set((r() - 0.5) * 0.22, 0.3 + r() * (h - 0.4), 0.05 + r() * 0.08); g.add(t); }
  shadowAll(g); return g;
}

// ================= HAND PUMP (pitcher pump) =================
// base at origin, lever pivot userData.lever (rotate z), spout toward +x
export function makeHandPump() {
  const g = new THREE.Group(); const iron = new THREE.MeshStandardMaterial({ color: 0x2f6a4a, roughness: 0.45, metalness: 0.5 }); const dk = metal(0x3a3a3a, 0.4);
  cyl(g, 0.16, 0.2, 0.08, dk, 0, 0.04, 0, 20); cyl(g, 0.07, 0.09, 0.45, iron, 0, 0.3, 0, 18); cyl(g, 0.1, 0.1, 0.32, iron, 0, 0.66, 0, 20); cyl(g, 0.11, 0.11, 0.04, dk, 0, 0.83, 0, 20);
  const sp = cyl(g, 0.035, 0.03, 0.26, iron, 0.17, 0.62, 0, 12); sp.rotation.z = Math.PI / 2 + 0.25; cyl(g, 0.04, 0.04, 0.05, dk, 0.29, 0.585, 0, 12).rotation.z = Math.PI / 2 + 0.25;
  const piv = new THREE.Group(); piv.position.set(-0.1, 0.9, 0); g.add(piv); box(g, 0.04, 0.16, 0.05, dk, -0.1, 0.84, 0);
  const lv = cyl(piv, 0.02, 0.018, 0.6, dk, -0.3, 0, 0, 10); lv.rotation.z = Math.PI / 2; const kn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), sm(0x8a5a32)); kn.position.x = -0.6; piv.add(kn);
  const rod = cyl(piv, 0.012, 0.012, 0.12, dk, 0.1, -0.06, 0, 6);
  shadowAll(g); g.userData = { lever: piv, grip: kn }; return g;
}

// ================= DISTILLATION STILL «перегонный куб» =================
// parts (pop in one by one): burner, pot (куб), dome+gauge, swan neck, condenser barrel + coil, tap, jerrycan
export function makeStill() {
  const g = new THREE.Group(); const cu = copper(); const P = {};
  const burner = new THREE.Group(); box(burner, 0.75, 0.32, 0.6, new THREE.MeshStandardMaterial({ color: 0x9a4a32, roughness: 0.9 }), 0, 0.16, 0, 0.02); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 6, 24), metal(0x333333)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.33; burner.add(ring);
  const fl = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0x4aa0ff, transparent: true, opacity: 0.85, toneMapped: false, side: THREE.DoubleSide })); fl.position.y = 0.38; burner.add(fl); burner.userData.flame = fl;
  P.burner = burner; g.add(burner);
  const pot = new THREE.Group(); pot.position.y = 0.34; cyl(pot, 0.3, 0.27, 0.5, cu, 0, 0.25, 0, 32); for (const y of [0.06, 0.44]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.015, 6, 32), cu); r.rotation.x = Math.PI / 2; r.position.y = y; pot.add(r); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const rv = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), metal(0x8a4a2a)); rv.position.set(Math.cos(a) * 0.3, 0.44, Math.sin(a) * 0.3); pot.add(rv); }
  P.pot = pot; g.add(pot);
  const dome = new THREE.Group(); dome.position.y = 0.84; const dm = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), cu); dm.scale.y = 0.6; dome.add(dm); cyl(dome, 0.05, 0.06, 0.16, cu, 0, 0.22, 0, 14);
  const gauge = new THREE.Group(); gauge.position.set(-0.17, 0.14, 0.17); const gf = cyl(gauge, 0.065, 0.065, 0.03, metal(0x9a9a9a), 0, 0, 0, 20); gf.rotation.x = Math.PI / 2; const gt = canvasTex(128, 128, (c) => { c.fillStyle = '#f8f4e8'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.strokeStyle = '#222'; c.lineWidth = 4; for (let i = 0; i <= 8; i++) { const a = Math.PI * 0.75 + i / 8 * Math.PI * 1.5; c.beginPath(); c.moveTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); c.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); c.stroke(); } c.strokeStyle = '#e8302a'; c.lineWidth = 8; c.beginPath(); c.arc(64, 64, 52, Math.PI * 1.9, Math.PI * 2.25); c.stroke(); });
  const gfc = new THREE.Mesh(new THREE.CircleGeometry(0.058, 20), new THREE.MeshBasicMaterial({ map: gt })); gfc.position.z = 0.017; gauge.add(gfc); const needle = box(gauge, 0.006, 0.05, 0.004, sm(0x111111), 0, 0.02, 0.02); needle.geometry.translate(0, 0.0, 0); gauge.userData.needle = needle; dome.add(gauge); gauge.rotation.y = -0.6;
  P.dome = dome; P.gauge = gauge; g.add(dome);
  // swan neck: from dome top over to the condenser
  const neckC = new THREE.CatmullRomCurve3([V3(0, 1.14, 0), V3(0.05, 1.34, 0), V3(0.35, 1.45, 0), V3(0.8, 1.32, 0), V3(1.05, 1.05, 0)]);
  const neck = new THREE.Mesh(new THREE.TubeGeometry(neckC, 40, 0.035, 10), cu); P.neck = neck; g.add(neck);
  const cond = new THREE.Group(); cond.position.x = 1.1; const bm = new THREE.MeshStandardMaterial({ color: 0x5aa0d8, roughness: 0.3, metalness: 0.2, transparent: true, opacity: 0.55, depthWrite: false });
  const bar = cyl(cond, 0.27, 0.27, 0.85, bm, 0, 0.43, 0, 28); bar.renderOrder = 2; for (const y of [0.05, 0.43, 0.82]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.015, 6, 28), metal(0x3a5a8a)); r.rotation.x = Math.PI / 2; r.position.y = y; cond.add(r); }
  const hp = []; for (let i = 0; i <= 120; i++) { const u = i / 120; const a = u * Math.PI * 2 * 4.5; hp.push(V3(Math.cos(a) * 0.17, 0.95 - u * 0.75, Math.sin(a) * 0.17)); } const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 240, 0.022, 8), cu); cond.add(coil);
  const out = cyl(cond, 0.022, 0.022, 0.3, cu, 0.3, 0.2, 0, 10); out.rotation.z = Math.PI / 2; const tap = box(cond, 0.05, 0.08, 0.05, metal(0xc8a040), 0.44, 0.17, 0, 0.01);
  P.cond = cond; g.add(cond);
  const can = makeJerrycan(0xd8302a, 'БЕНЗИН'); can.position.set(1.56, 0, 0.05); can.rotation.y = -0.3; P.can = can; g.add(can);
  g.userData = { P, drip: V3(1.56, 0.6, 0), fuelFrom: V3(1.56, 0.17, 0) };
  shadowAll(g); bar.castShadow = false; return g;
}

// ================= MANGAL with shashlik =================
export function makeMangal() {
  const g = new THREE.Group(); const st = metal(0x3a3a3e, 0.5); const W = 0.95, D = 0.34;
  box(g, W, 0.02, D, st, 0, 0.55, 0); for (const s of [-1, 1]) { box(g, W, 0.22, 0.02, st, 0, 0.66, s * D / 2); box(g, 0.02, 0.22, D, st, s * W / 2, 0.66, 0); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = cyl(g, 0.015, 0.015, 0.56, st, sx * (W / 2 - 0.03), 0.28, sz * (D / 2 - 0.03), 6); }
  for (let i = 0; i < 6; i++) { const hole = new THREE.Mesh(new THREE.CircleGeometry(0.018, 10), sm(0x111111)); hole.position.set(-0.36 + i * 0.145, 0.6, D / 2 + 0.012); g.add(hole); }
  const coalM = new THREE.MeshStandardMaterial({ color: 0x2a1a14, emissive: 0xff5a1a, emissiveIntensity: 1.2, roughness: 0.9, flatShading: true }); const r = rng(3);
  for (let i = 0; i < 26; i++) { const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.04 + r() * 0.03, 0), coalM); c.position.set((r() - 0.5) * (W - 0.1), 0.6 + r() * 0.04, (r() - 0.5) * (D - 0.08)); g.add(c); }
  const skew = []; const meat = sm(0x8a3a22, { roughness: 0.6 }), onion = sm(0xf4ecd8, { roughness: 0.5 }), pep = sm(0x3a9a2a, { roughness: 0.5 });
  for (let i = 0; i < 5; i++) { const sk = new THREE.Group(); sk.position.set(-0.34 + i * 0.17, 0.79, 0); const rod = cyl(sk, 0.006, 0.006, 0.62, metal(0xc8c8c8, 0.25), 0, 0, 0.06, 6); rod.rotation.x = Math.PI / 2; const hd = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.005, 6, 12), metal(0xc8c8c8, 0.25)); hd.position.z = 0.4; sk.add(hd);
    for (let k = 0; k < 5; k++) { const z = -0.13 + k * 0.07; const p = new THREE.Mesh(k % 2 ? RB(0.055, 0.05, 0.03, 0.012) : new THREE.IcosahedronGeometry(0.035, 1), k % 2 ? (k === 3 ? pep : onion) : meat); p.position.z = z; p.scale.set(1, 1.1, k % 2 ? 1 : 1.2); sk.add(p); }
    g.add(sk); skew.push(sk); }
  shadowAll(g); g.userData = { skew, coalM }; return g;
}

// ================= CAR =================
export function makeCar(col = 0xe8302a, seed = 1) {
  const g = new THREE.Group(); const body = new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.35 }); const glass = new THREE.MeshStandardMaterial({ color: 0x2a3a52, roughness: 0.1, metalness: 0.5 });
  box(g, 2.6, 0.55, 1.25, body, 0, 0.55, 0, 0.16); const cab = box(g, 1.45, 0.5, 1.1, body, -0.15, 1.0, 0, 0.16);
  box(g, 1.3, 0.38, 1.13, glass, -0.15, 1.02, 0, 0.1); box(g, 0.06, 0.4, 1.0, body, -0.12, 1.02, 0); // pillar
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = cyl(g, 0.27, 0.27, 0.2, sm(0x151515, { roughness: 0.8 }), sx * 0.85, 0.27, sz * 0.55, 20); w.rotation.x = Math.PI / 2; const hb = cyl(g, 0.13, 0.13, 0.21, metal(0xd0d4d8, 0.25), sx * 0.85, 0.27, sz * 0.55, 14); hb.rotation.x = Math.PI / 2; }
  for (const sz of [-1, 1]) { const hl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), new THREE.MeshStandardMaterial({ color: 0xfff4c8, emissive: 0xfff0b0, emissiveIntensity: 0.6 })); hl.position.set(1.3, 0.62, sz * 0.4); hl.scale.x = 0.4; g.add(hl);
    const tl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc81a1a, emissive: 0x801010, emissiveIntensity: 0.5 })); tl.position.set(-1.3, 0.66, sz * 0.42); tl.scale.x = 0.4; g.add(tl); }
  box(g, 0.08, 0.12, 2.0 * 0.55, metal(0x888888, 0.3), 1.32, 0.38, 0, 0.03); box(g, 0.08, 0.12, 2.0 * 0.55, metal(0x888888, 0.3), -1.32, 0.38, 0, 0.03);
  const cap = box(g, 0.16, 0.14, 0.02, metal(0x555555, 0.4), -0.95, 0.68, 0.635, 0.02);
  shadowAll(g); g.userData = { cap: V3(-0.95, 0.68, 0.66) }; return g;
}

// ================= TREE WITH A HOLLOW =================
export function makeHollowTree(h = 4.6) {
  const g = new THREE.Group(); const bark = canvasTex(256, 512, (c, W, H) => { c.fillStyle = '#6a4a2e'; c.fillRect(0, 0, W, H); const r = rng(9); for (let i = 0; i < 70; i++) { c.strokeStyle = r() > 0.5 ? 'rgba(40,25,12,0.6)' : 'rgba(140,100,60,0.4)'; c.lineWidth = 3 + r() * 5; c.beginPath(); const x = r() * W; c.moveTo(x, r() * H); c.lineTo(x + (r() - 0.5) * 12, r() * H); c.stroke(); } }, [2, 1]);
  const bm = new THREE.MeshStandardMaterial({ color: 0x7a5234, roughness: 0.85, flatShading: true });
  const tr = cyl(g, 0.34, 0.5, h * 0.62, bm, 0, h * 0.31, 0, 10); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3; const rt = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 8), bm); rt.position.set(Math.cos(a) * 0.45, 0.12, Math.sin(a) * 0.45); rt.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2); g.add(rt); }
  // branches + crown
  for (const [x, y, rz] of [[0.35, h * 0.55, -0.8], [-0.35, h * 0.5, 0.9]]) { const b = cyl(g, 0.07, 0.12, 1.0, bm, x, y, 0, 8); b.rotation.z = rz; }
  const r = rng(4); const leaf = [0x4f8a3a, 0x5a9a3e, 0x46803a]; const crown = new THREE.Group(); crown.position.y = h * 0.62; g.add(crown);
  for (let k = 0; k < 9; k++) { const s = 0.7 + r() * 0.5; const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 2), sm(leaf[k % 3], { flatShading: true })); b.position.set((r() - 0.5) * 2.0, r() * 1.4, (r() - 0.5) * 1.4); crown.add(b); }
  // hollow: dark hole + bark lip, facing +z, at y ≈ 1.35
  const HY = 1.35; const hole = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), new THREE.MeshBasicMaterial({ color: 0x120a06 })); hole.position.set(0, HY, 0.405); hole.scale.y = 1.35; g.add(hole);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 12, 32), sm(0x6a4428, { roughness: 0.8 })); lip.position.set(0, HY, 0.4); lip.scale.y = 1.35; g.add(lip);
  shadowAll(g); g.userData = { HY, crown, holePos: V3(0, HY, 0.42) }; return g;
}

// ================= PIPE / HOSE with reveal =================
// polyline pts (Vector3), rounded corners; returns mesh with userData.reveal(u)
export function makeTubePath(pts, r, mat, rad = 10) {
  const path = new THREE.CurvePath(); const R = Math.min(r * 3, 0.2);
  let prev = pts[0].clone();
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    if (!c) { path.add(new THREE.LineCurve3(prev, b.clone())); break; }
    const d1 = b.clone().sub(a).normalize(), d2 = c.clone().sub(b).normalize(); const p1 = b.clone().addScaledVector(d1, -R), p2 = b.clone().addScaledVector(d2, R);
    path.add(new THREE.LineCurve3(prev, p1)); path.add(new THREE.QuadraticBezierCurve3(p1, b.clone(), p2)); prev = p2; }
  const L = path.getLength(); const n = Math.max(8, Math.ceil(L / 0.04)); const geo = new THREE.TubeGeometry(path, n, r, rad, false);
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; const total = geo.index.count;
  m.userData = { path, L, n, reveal(u) { const k = Math.max(0, Math.min(1, u)); geo.setDrawRange(0, Math.floor(k * n) * rad * 6); m.visible = k > 0.001; }, at(u) { return path.getPointAt(Math.max(0, Math.min(1, u))); } };
  return m;
}

// banknote texture
export function billTex() {
  return canvasTex(256, 128, (c, W, H) => { c.fillStyle = '#7ab85a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#3a6a2a'; c.lineWidth = 8; c.strokeRect(8, 8, W - 16, H - 16); c.fillStyle = '#4a8a3a'; c.beginPath(); c.arc(W / 2, H / 2, 34, 0, 7); c.fill();
    c.fillStyle = '#eaf6da'; c.font = '800 46px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('₽', W / 2, H / 2 + 2); c.font = '800 26px Mont'; c.fillStyle = '#2a5a1a'; c.fillText('5000', 46, 32); c.fillText('5000', W - 46, H - 30); });
}

// ================= DOLL-HOUSE (style 2: cutaway house, no front wall) =================
// x0..x1 across, floor at y = 0, open front at z = 0, back wall at z = -D. Two rooms: living room (left) + «studio» with neon (right).
export function makeDollHouse(x0 = 2.8, x1 = 6.4, D = 2.4, H = 2.3, opts = {}) {
  const g = new THREE.Group(); const T = 0.12, W = x1 - x0, xm = opts.split ?? (x0 + x1) / 2 + 0.15;
  const ext = sm(0x8ec3ea, { roughness: 0.7 }), cut = sm(0xf6f2ea, { roughness: 0.8 }), floorM = sm(0xc8925a, { roughness: 0.6 });
  const wallL = sm(0xf4d79a, { roughness: 0.85 }), wallR = sm(0x2c3a78, { roughness: 0.85 }), roofM = sm(0xd8503a, { roughness: 0.7 }), trim = sm(0xffffff, { roughness: 0.6 });
  // floor + cut face of the floor
  box(g, W, 0.08, D, floorM, (x0 + x1) / 2, 0.04, -D / 2); box(g, W, 0.08, 0.02, cut, (x0 + x1) / 2, 0.04, -0.01);
  // plank lines (clean, not noisy)
  for (let i = 1; i < 10; i++) box(g, 0.012, 0.004, D - 0.02, sm(0xa8743e), x0 + i * W / 10, 0.082, -D / 2);
  // back wall: exterior shell + interior faces per room
  box(g, W + T * 2, H, T, ext, (x0 + x1) / 2, H / 2, -D - T / 2);
  box(g, xm - x0, H, 0.02, wallL, (x0 + xm) / 2, H / 2, -D + 0.01); box(g, x1 - xm, H, 0.02, wallR, (xm + x1) / 2, H / 2, -D + 0.01);
  // side walls (exterior blue, interior coloured, white cut face at the front)
  for (const [x, s, wm] of [[x0, -1, wallL], [x1, 1, wallR]]) { box(g, T, H, D, ext, x + s * T / 2, H / 2, -D / 2); box(g, 0.02, H, D, wm, x - s * 0.01, H / 2, -D / 2); box(g, T + 0.02, H, 0.02, cut, x + s * T / 2, H / 2, -0.005); }
  // partition with a doorway
  box(g, 0.1, H, D - 1.2, cut, xm, H / 2, -D + (D - 1.2) / 2); box(g, 0.1, 0.45, 1.2, cut, xm, H - 0.225, -0.6);
  // ceiling slab + cut face
  box(g, W + T * 2, 0.1, D + T, cut, (x0 + x1) / 2, H + 0.05, -D / 2 - T / 2);
  // gable roof: two slabs + back gable (attic visible in the cut)
  const rz = -D / 2, rh = 1.05, ov = 0.25; const sl = Math.hypot(D / 2 + ov, rh);
  for (const s of [-1, 1]) { const r = box(g, W + T * 2 + 0.4, 0.12, sl, roofM, (x0 + x1) / 2, H + 0.1 + rh / 2, rz + s * (D / 4 + ov / 2)); r.rotation.x = s * Math.atan2(rh, D / 2 + ov); }
  { const sh = new THREE.Shape(); sh.moveTo(-D / 2, 0); sh.lineTo(0, rh); sh.lineTo(D / 2, 0); sh.closePath(); const gg = new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: false }); gg.rotateY(Math.PI / 2); gg.translate(x0, H + 0.1, rz);
    const att = new THREE.Mesh(gg, sm(0x6a4a3a, { roughness: 0.9, side: THREE.BackSide })); g.add(att); }
  box(g, 0.32, 0.75, 0.32, sm(0x9a5a44), x0 + W * 0.22, H + 0.75, rz - 0.4);
  // windows on the back wall (light sky)
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe4ff, emissive: 0x9ad0ff, emissiveIntensity: 0.55, roughness: 0.1 });
  for (const x of [(x0 + xm) / 2 + 0.25, (xm + x1) / 2]) { box(g, 0.86, 0.86, 0.03, trim, x, 1.35, -D + 0.03); box(g, 0.72, 0.72, 0.03, glass, x, 1.35, -D + 0.045); box(g, 0.04, 0.72, 0.035, trim, x, 1.35, -D + 0.05); box(g, 0.72, 0.04, 0.035, trim, x, 1.35, -D + 0.05); box(g, 0.95, 0.05, 0.12, trim, x, 0.9, -D + 0.07); }
  // ---- living room (left): sofa, rug, lamp, TV, plant ----
  const L = new THREE.Group(); g.add(L); const lx = (x0 + xm) / 2;
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.01, 32), sm(0xe86a5a, { roughness: 0.9 })); rug.scale.z = 0.7; rug.position.set(lx + 0.2, 0.09, -1.2); L.add(rug);
  const sofaM = sm(0xd8463a, { roughness: 0.75 }); box(L, 1.1, 0.28, 0.5, sofaM, lx + 0.35, 0.28, -D + 0.32, 0.06); box(L, 1.1, 0.45, 0.16, sofaM, lx + 0.35, 0.5, -D + 0.1, 0.06); for (const s of [-1, 1]) box(L, 0.14, 0.38, 0.5, sofaM, lx + 0.35 + s * 0.55, 0.34, -D + 0.32, 0.05);
  for (const s of [-1, 1]) box(L, 0.26, 0.24, 0.08, sm(0xffd24a), lx + 0.35 + s * 0.28, 0.52, -D + 0.24, 0.04);
  const tv = new THREE.Group(); box(tv, 0.5, 0.28, 0.32, sm(0x8a5a32), 0, 0.14, 0); box(tv, 0.62, 0.38, 0.04, sm(0x1a1a1a, { roughness: 0.3 }), 0, 0.5, 0); box(tv, 0.56, 0.32, 0.01, new THREE.MeshStandardMaterial({ color: 0x3a8ad8, emissive: 0x3a8ad8, emissiveIntensity: 0.5 }), 0, 0.5, 0.022);
  tv.position.set(x0 + 0.3, 0.08, -1.2); tv.rotation.y = Math.PI / 2; L.add(tv);
  const plant = new THREE.Group(); cyl(plant, 0.1, 0.08, 0.2, sm(0xe8e0d0), 0, 0.1, 0, 14); for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), sm(0x3aa04a, { flatShading: true })); l.position.set(Math.cos(i) * 0.08, 0.3 + (i % 3) * 0.08, Math.sin(i) * 0.08); plant.add(l); } plant.position.set(xm - 0.3, 0.08, -D + 0.3); L.add(plant);
  // ---- studio (right): neon «ПОДПИШИСЬ», bean bags, bookshelf, garland ----
  const R = new THREE.Group(); g.add(R); const rx = (xm + x1) / 2;
  const neonT = canvasTex(1024, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.font = '800 150px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#ff4ad8'; c.shadowBlur = 40; c.strokeStyle = '#ff8ae8'; c.lineWidth = 14; c.strokeText('ПОДПИШИСЬ', w / 2, h / 2); c.shadowBlur = 0; c.strokeStyle = '#ffe4fa'; c.lineWidth = 5; c.strokeText('ПОДПИШИСЬ', w / 2, h / 2); });
  const neon = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.31), new THREE.MeshBasicMaterial({ map: neonT, transparent: true, toneMapped: false, depthWrite: false })); neon.position.set(rx, 1.95, -D + 0.04); R.add(neon);
  for (const [dx, c] of [[-0.35, 0xe8302a], [0.35, 0xffb02a]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 14), sm(c, { roughness: 0.8 })); b.scale.set(1, 0.7, 1); b.position.set(rx + dx, 0.24, -1.0); R.add(b); }
  const sh = new THREE.Group(); const wd = sm(0xa87040); for (const x of [-0.3, 0.3]) box(sh, 0.04, 1.2, 0.26, wd, x, 0.6, 0); for (const y of [0.05, 0.45, 0.85, 1.2]) box(sh, 0.62, 0.03, 0.26, wd, 0, y, 0); const bc = [0xe8302a, 0x3a8ad8, 0xffc81f, 0x2a9a5a, 0x8a3ad8];
  for (const y of [0.07, 0.47, 0.87]) for (let i = 0; i < 7; i++) box(sh, 0.06, 0.26 + (i % 3) * 0.04, 0.2, sm(bc[(i + y * 10 | 0) % 5]), -0.23 + i * 0.075, y + 0.15, 0); sh.position.set(x1 - 0.16, 0.08, -1.3); sh.rotation.y = -Math.PI / 2; R.add(sh);
  const bulbs = []; for (let i = 0; i <= 12; i++) { const u = i / 12; const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshStandardMaterial({ color: [0xffd24a, 0xff6a5a, 0x6ad0ff][i % 3], emissive: [0xffd24a, 0xff6a5a, 0x6ad0ff][i % 3], emissiveIntensity: 1.6 })); b.position.set(xm + 0.12 + u * (x1 - xm - 0.24), H - 0.12 - Math.sin(u * Math.PI) * 0.18, -D + 0.08); R.add(b); bulbs.push(b); }
  // ceiling lamps
  for (const x of [lx, rx]) { cyl(g, 0.006, 0.006, 0.3, sm(0x222222), x, H - 0.15, -1.2, 4); const sh2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), sm(0xffffff, { side: THREE.DoubleSide })); sh2.position.set(x, H - 0.3, -1.2); g.add(sh2); const lb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffd890, emissiveIntensity: 2 })); lb.position.set(x, H - 0.32, -1.2); g.add(lb); }
  shadowAll(g); neon.castShadow = false; g.userData = { neon, bulbs, xm, D, H }; return g;
}
export function makeBush(r = 0.35, seed = 1, col = 0x4f9a3a) { const g = new THREE.Group(); const q = rng(seed); for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r * (0.6 + q() * 0.4), 0), sm(new THREE.Color(col).offsetHSL(0, 0, (q() - 0.5) * 0.08), { flatShading: true })); b.position.set((q() - 0.5) * r * 1.4, r * 0.5 + q() * r * 0.3, (q() - 0.5) * r * 0.8); g.add(b); } shadowAll(g); return g; }
