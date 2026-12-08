// Models for «Бункер под кухней»: frog characters (wide head, 3D bulging eyes with lids, hoodie), bedroom (bed with
// "breathing" blanket hump, alarm clock, backpack, door), kitchen (fridge with ghost door, food, pulley; stove + hood),
// bunker props (beanbag, TV, snacks, rope elevator basket, motor, belt, school desk, textbooks, calendar).
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };
export { makeSpade, makeCrate, makeGarland, makeLantern, makePencil } from './snowman_models.js';
export { makeTree } from './bus_models.js';

const txt = (c, s, x, y, size, col = '#111', font = 'Mont') => { c.font = `800 ${size}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); };

// ================= FROG CHARACTER =================
// face decal texture (mouth, nostrils, cheeks). Canvas 1024×512 over a half-sphere strip; face centre (512, 256).
const faceCache = new Map();
function frogFaceTex(mouth, mom) {
  const key = mouth + (mom ? 'm' : ''); if (faceCache.has(key)) return faceCache.get(key);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); const cx = 512, my = 318;
  g.lineCap = 'round'; g.lineJoin = 'round';
  // cheeks
  for (const s of [-1, 1]) { const gr = g.createRadialGradient(cx + s * 250, 312, 0, cx + s * 250, 312, 52); gr.addColorStop(0, 'rgba(255,120,140,0.95)'); gr.addColorStop(0.7, 'rgba(255,130,150,0.7)'); gr.addColorStop(1, 'rgba(255,140,160,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(cx + s * 250, 312, 56, 28, 0, 0, 7); g.fill(); }
  // nostrils
  g.fillStyle = '#1e2a12'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 22, 262, 7, 6, 0, 0, 7); g.fill(); }
  const ink = mom ? '#8a1a2a' : '#3a1a10'; g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 15;
  const open = (w, h, y = my + 6) => { g.fillStyle = '#5a1414'; g.beginPath(); g.ellipse(cx, y, w, h, 0, 0, 7); g.fill(); g.save(); g.clip(); g.fillStyle = '#ff7a8a'; g.beginPath(); g.ellipse(cx, y + h * 0.85, w * 0.7, h * 0.55, 0, 0, 7); g.fill(); g.restore(); g.lineWidth = 10; g.strokeStyle = ink; g.beginPath(); g.ellipse(cx, y, w, h, 0, 0, 7); g.stroke(); };
  switch (mouth) {
    case 'smile': g.beginPath(); g.moveTo(cx - 175, my - 26); g.quadraticCurveTo(cx, my + 70, cx + 175, my - 26); g.stroke(); for (const s of [-1, 1]) { g.lineWidth = 11; g.beginPath(); g.moveTo(cx + s * 175, my - 26); g.lineTo(cx + s * 192, my - 40); g.stroke(); } break;
    case 'grin': g.fillStyle = '#5a1414'; g.beginPath(); g.moveTo(cx - 170, my - 30); g.quadraticCurveTo(cx, my + 140, cx + 170, my - 30); g.quadraticCurveTo(cx, my + 10, cx - 170, my - 30); g.fill(); g.save(); g.clip(); g.fillStyle = '#ff7a8a'; g.beginPath(); g.ellipse(cx, my + 70, 70, 34, 0, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.fillRect(cx - 120, my - 30, 240, 26); g.restore(); g.lineWidth = 11; g.beginPath(); g.moveTo(cx - 170, my - 30); g.quadraticCurveTo(cx, my + 140, cx + 170, my - 30); g.quadraticCurveTo(cx, my + 10, cx - 170, my - 30); g.stroke(); break;
    case 'open': open(64, 46); break;
    case 'o': open(30, 36); break;
    case 'scream': open(96, 78, my + 20); break;
    case 'frown': g.beginPath(); g.moveTo(cx - 120, my + 34); g.quadraticCurveTo(cx, my - 40, cx + 120, my + 34); g.stroke(); break;
    case 'wavy': g.lineWidth = 13; g.beginPath(); g.moveTo(cx - 120, my); for (let k = 1; k <= 12; k++) g.lineTo(cx - 120 + k * 20, my + (k % 2 ? -14 : 14)); g.stroke(); break;
    case 'blow': g.lineWidth = 12; g.beginPath(); g.ellipse(cx + 10, my, 20, 18, 0, 0, 7); g.stroke(); break;
    case 'chew': g.beginPath(); g.moveTo(cx - 140, my - 10); g.quadraticCurveTo(cx - 60, my + 30, cx, my); g.quadraticCurveTo(cx + 60, my + 30, cx + 140, my - 10); g.stroke(); break;
    default: g.beginPath(); g.moveTo(cx - 110, my); g.quadraticCurveTo(cx, my + 10, cx + 110, my); g.stroke();
  }
  if (mom && (mouth === 'smile' || mouth === 'flat' || mouth === 'frown')) { g.globalAlpha = 0.35; g.lineWidth = 26; g.strokeStyle = '#e8304a'; g.stroke(); g.globalAlpha = 1; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; faceCache.set(key, t); return t;
}
const LID = { open: -1.0, wide: -1.35, half: -0.15, closed: 1.68, happy: 1.68, squeeze: 1.68, x: 1.68, dizzy: 1.68 };
// turns a smooth Char3D into a frog: wide head, bulging eyes on top, drawn mouth/cheeks; replaces setFace
export function frogify(ch, o = {}) {
  const HS = [1.45, 0.9, 1.0];
  for (const m of [...ch.head.children]) if (m !== ch.faceMesh && m !== ch.skull) m.visible = false;
  ch.skull.geometry = new THREE.SphereGeometry(0.3, 56, 36).scale(...HS); ch.skull.position.y = 0.27;
  const fg = new THREE.SphereGeometry(0.304, 64, 32, Math.PI, Math.PI, Math.PI * 0.12, Math.PI * 0.76); fg.scale(HS[0] * 1.0, HS[1], HS[2]);
  ch.faceMesh.geometry = fg; ch.faceMesh.position.y = 0.27;
  const white = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, clearcoat: 0.6 }), black = new THREE.MeshPhysicalMaterial({ color: 0x0a0a0a, roughness: 0.12, clearcoat: 1 });
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff });
  ch.eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.21, 0.52, 0.06); e.scale.setScalar(1.1); ch.head.add(e);
    const sock = new THREE.Mesh(new THREE.SphereGeometry(0.14, 32, 20), ch.M.skin); sock.position.set(0, -0.02, -0.035); e.add(sock);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.112, 32, 20), white); e.add(ball);
    const piv = new THREE.Group(); e.add(piv);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(0.064, 24, 16), black); pup.scale.z = 0.32; pup.position.z = 0.094; piv.add(pup);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 8), shine); hl.scale.z = 0.3; hl.position.set(-0.024, 0.026, 0.112); piv.add(hl);
    const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), shine); hl2.scale.z = 0.3; hl2.position.set(0.02, -0.02, 0.11); piv.add(hl2);
    const lidP = new THREE.Group(); e.add(lidP);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.124, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), ch.M.skin); lidP.add(lid);
    const lowP = new THREE.Group(); e.add(lowP); const low = new THREE.Mesh(new THREE.SphereGeometry(0.121, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.32), ch.M.skin); lowP.add(low); lowP.rotation.x = Math.PI - 0.15;
    if (o.lashes) { for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.06, 0.012), black); const a = (k - 1) * 0.5 + s * 0.35; l.position.set(Math.sin(a) * 0.125, 0.0, Math.cos(a) * 0.125); l.rotation.set(0.2, 0, -a * 0.8); lid.add(l); } }
    ch.eyes.push({ e, piv, lidP, pup });
  }
  // the frog's body bits: no neck gap
  ch.o.mouthMom = !!o.mom;
  ch.look = [0, 0];
  ch.setFace = function (f) {
    Object.assign(this.face, f); const F = this.face;
    this.faceMat.map = frogFaceTex(F.mouth || 'flat', this.o.mouthMom); this.faceMat.needsUpdate = true;
    const c = LID[F.eyes] ?? -1.0; const wide = F.eyes === 'wide';
    this.eyes.forEach(({ lidP, piv, pup }, i) => { const s = i ? 1 : -1;
      const tilt = F.brow === 'angry' ? 0.42 : F.brow === 'worried' ? -0.38 : 0; const cc = F.brow === 'angry' && c < 0 ? Math.max(c, -0.35) : F.brow === 'worried' && c < 0 ? Math.max(c, -0.6) : c;
      lidP.rotation.set(cc, 0, s * tilt, 'ZYX');
      pup.scale.set(wide ? 0.72 : 1, wide ? 0.72 : 1, 0.32); piv.rotation.set(-this.look[1], this.look[0], 0); });
  };
  ch.face = { eyes: 'open', mouth: 'smile', brow: null };
  ch.setFace({});
  return ch;
}
// hoodie details for the kid (on the spine)
export function hoodie(ch, col = 0xf2b233) {
  const m = ch.M.coat; const string = sm(0xf4f0e6);
  const hood = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.075, 16, 40), m); hood.rotation.x = Math.PI / 2 - 0.15; hood.position.set(0, 0.64, -0.02); hood.scale.set(1.08, 0.82, 1); ch.spine.add(hood);
  for (const s of [-1, 1]) { cyl(ch.spine, 0.007, 0.007, 0.12, string, s * 0.045, 0.52, 0.175, 6); const b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), string); b.position.set(s * 0.045, 0.455, 0.177); ch.spine.add(b); }
  const pocket = new THREE.Mesh(RB(0.26, 0.11, 0.03, 0.012), m); pocket.position.set(0, 0.16, 0.16); pocket.rotation.x = -0.08; ch.spine.add(pocket);
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 28), m); hem.scale.z = 0.76; hem.position.y = -0.03; ch.hips.add(hem);
}
// mom details: apron, bow, beads
export function momDress(ch) {
  const ap = new THREE.Mesh(RB(0.26, 0.3, 0.02, 0.01), sm(0xffffff)); ap.position.set(0, 0.27, 0.175); ch.spine.add(ap);
  const ap2 = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.385, 0.7, 20, 1, true, -0.75, 1.5), sm(0xffffff, { side: THREE.DoubleSide })); ap2.position.set(0, -0.32, 0.0); ch.hips.add(ap2);
  const dots = sm(0xe8302a); for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), dots); d.scale.z = 0.4; d.position.set(((i % 3) - 1) * 0.07, 0.22 + Math.floor(i / 3) * 0.1, 0.186); ch.spine.add(d); }
  const bowM = sm(0xe8306a); const bow = new THREE.Group(); for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.15, 16), bowM); l.rotation.z = s * Math.PI / 2; l.position.x = s * 0.075; l.scale.z = 0.5; bow.add(l); } const k = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), bowM); bow.add(k);
  bow.position.set(0.0, 0.56, 0.05); bow.rotation.x = -0.3; ch.head.add(bow);
  for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 2.2; const b = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshPhysicalMaterial({ color: 0xfff6e8, roughness: 0.2, clearcoat: 1 })); b.position.set(Math.sin(a) * 0.17, 0.62 - Math.cos(a) * 0.04, Math.cos(a) * 0.13); ch.spine.add(b); }
}
// belt: chain of segments hanging from the hand (origin = grip), swing via userData.swing(amount, t)
export function makeBelt() {
  const g = new THREE.Group(); const lm = sm(0x5a3418, { roughness: 0.55 }); const segs = []; let parent = g;
  const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 8, 4), metal(0xd8b040, 0.3)); buckle.rotation.z = Math.PI / 4; buckle.scale.set(1.2, 0.9, 1); buckle.position.y = 0.03; g.add(buckle);
  for (let i = 0; i < 7; i++) { const s = new THREE.Group(); s.position.y = i ? -0.085 : 0; parent.add(s); const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.088, 0.008), lm); b.position.y = -0.042; s.add(b); segs.push(s); parent = s; }
  shadowAll(g); g.userData.segs = segs; return g;
}

// ================= BEDROOM =================
export function blanketTex() { return canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#3a7ad8'; c.fillRect(0, 0, w, h); const r = rng(3);
  for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, s = 10 + r() * 14; c.fillStyle = '#ffd84a'; c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? s * 0.45 : s; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); }
  for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.arc(r() * w, r() * h, 3, 0, 7); c.fill(); } }); }
// bed with headboard at -z; mattress top at y = 0.55. hump scale via userData.hump
export function makeBed() {
  const g = new THREE.Group(); const wood = sm(0xc8864a, { roughness: 0.7 }); const W = 1.1, L = 1.95, LG = 0.44;
  box(g, W + 0.08, 1.25, 0.08, wood, 0, 0.625, -L / 2, 0.03); box(g, W + 0.08, 0.36, 0.06, wood, 0, LG + 0.2, L / 2, 0.03);
  for (const s of [-1, 1]) box(g, 0.06, 0.12, L, wood, s * (W / 2), LG + 0.06, 0, 0.02);
  for (const s of [-1, 1]) for (const z of [-1, 1]) box(g, 0.08, LG + 0.1, 0.08, wood, s * (W / 2), (LG + 0.1) / 2, z * (L / 2 - 0.02), 0.02);
  box(g, W - 0.04, 0.16, L - 0.1, sm(0xf4f0ea), 0, LG + 0.17, 0, 0.05);
  const top = LG + 0.25;
  const pil = new THREE.Mesh(RB(0.7, 0.14, 0.36, 0.07), sm(0xffffff)); pil.position.set(0, top + 0.06, -L / 2 + 0.3); g.add(pil);
  const bm = new THREE.MeshStandardMaterial({ map: blanketTex(), roughness: 0.8 }); bm.map.repeat.set(1.2, 1.5);
  const bl = new THREE.Mesh(RB(W + 0.06, 0.07, 1.4, 0.03), bm); bl.position.set(0, top + 0.02, 0.24); g.add(bl);
  for (const s of [-1, 1]) { const sd = new THREE.Mesh(RB(0.04, 0.26, 1.4, 0.02), bm); sd.position.set(s * (W / 2 + 0.045), top - 0.1, 0.24); g.add(sd); }
  const hump = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), bm); hump.scale.set(0.38, 0.2, 0.6); hump.position.set(0, top + 0.03, 0.15); g.add(hump);
  shadowAll(g); g.userData = { hump, pil, W, L, top }; return g;
}
export function makeNightstand() { const g = new THREE.Group(); const w = sm(0xe8d8b8); box(g, 0.5, 0.55, 0.45, w, 0, 0.275, 0, 0.03); box(g, 0.42, 0.18, 0.02, sm(0xd8c8a4), 0, 0.38, 0.226, 0.01); cyl(g, 0.02, 0.02, 0.02, metal(0xc8a040), 0, 0.38, 0.24, 10).rotation.x = Math.PI / 2;
  const lamp = new THREE.Group(); cyl(lamp, 0.06, 0.07, 0.03, sm(0x3a8a8a), 0, 0.015, 0, 14); cyl(lamp, 0.012, 0.012, 0.22, sm(0x3a8a8a), 0, 0.13, 0, 8); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.13, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xffe8a8, side: THREE.DoubleSide, emissive: 0xffc860, emissiveIntensity: 0.3 })); sh.position.y = 0.27; lamp.add(sh); lamp.position.set(0.13, 0.55, -0.08); g.add(lamp);
  shadowAll(g); return g; }
export function makeAlarm() {
  const g = new THREE.Group(); const red = sm(0xe8302a, { roughness: 0.35, metalness: 0.2 }); const face = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#fffbe8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#111'; c.lineWidth = 8; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; c.beginPath(); c.moveTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); c.lineTo(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116); c.stroke(); }
    c.lineWidth = 12; c.beginPath(); c.moveTo(128, 128); c.lineTo(128, 50); c.stroke(); c.lineWidth = 10; c.beginPath(); c.moveTo(128, 128); c.lineTo(128, 200); c.stroke(); txt(c, '7:00', 128, 168, 40, '#e8302a'); });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 28), red); body.rotation.x = Math.PI / 2; body.position.y = 0.13; g.add(body);
  const f = new THREE.Mesh(new THREE.CircleGeometry(0.085, 28), new THREE.MeshStandardMaterial({ map: face, roughness: 0.4 })); f.position.set(0, 0.13, 0.0355); g.add(f);
  const bells = []; for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), metal(0xd8d8d8, 0.25)); b.position.set(s * 0.07, 0.225, 0); b.rotation.z = -s * 0.5; g.add(b); bells.push(b); }
  cyl(g, 0.006, 0.006, 0.05, metal(0xd8d8d8), 0, 0.245, 0, 6); for (const s of [-1, 1]) { const l = cyl(g, 0.008, 0.008, 0.07, metal(0x333333), s * 0.06, 0.04, 0, 6); l.rotation.z = s * 0.4; }
  shadowAll(g); g.userData = { bells }; return g;
}
export function makeBackpack() {
  const g = new THREE.Group(); const m = sm(0x3a6ad8, { roughness: 0.6 }); const b = new THREE.Mesh(RB(0.36, 0.44, 0.2, 0.08), m); b.position.y = 0.22; g.add(b);
  const lab = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#ffd21f'; c.fillRect(0, 0, w, h); txt(c, 'ШКОЛА', w / 2, h / 2 + 4, 60, '#1a2a6a'); });
  const p = new THREE.Mesh(RB(0.28, 0.16, 0.06, 0.03), new THREE.MeshStandardMaterial({ map: lab, roughness: 0.6 })); p.position.set(0, 0.17, 0.11); g.add(p);
  const st = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 8, 16, Math.PI), sm(0x2a4aa8)); st.position.set(0, 0.44, 0); g.add(st);
  shadowAll(g); return g;
}
// door panel hinged at local x = 0, opening toward +z (rotation.y negative)
export function makeDoor(w = 0.8, h = 2.0) {
  const g = new THREE.Group(); const p = new THREE.Group(); g.add(p); const m = sm(0xf2ece0, { roughness: 0.6 });
  box(p, w, h, 0.05, m, -w / 2, h / 2, 0, 0.01); for (const y of [0.55, 1.4]) box(p, w * 0.7, 0.55, 0.02, sm(0xe4dccc), -w / 2, y, 0.03, 0.01);
  const k = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), metal(0xd8b040, 0.3)); k.position.set(-w + 0.09, 1.0, 0.05); p.add(k);
  shadowAll(g); g.userData.panel = p; return g;
}
export function makeWindow(w, h, sky = true) {
  const g = new THREE.Group(); const fm = sm(0xffffff, { roughness: 0.5 });
  box(g, w + 0.1, 0.08, 0.26, fm, 0, -h / 2, 0.02, 0.02); box(g, w + 0.1, 0.06, 0.12, fm, 0, h / 2, 0, 0.02); for (const s of [-1, 0, 1]) box(g, 0.05, h, 0.1, fm, s * w / 2, 0, 0, 0.01); box(g, w, 0.04, 0.08, fm, 0, 0.1, 0, 0.01);
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.18, roughness: 0.05 })); gl.position.z = -0.02; g.add(gl);
  const cm = sm(0xf08a6a, { roughness: 0.9 }); for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, h + 0.3, 10, 1), cm); c.scale.z = 0.4; c.position.set(s * (w / 2 + 0.06), -0.05, 0.1); g.add(c); }
  cyl(g, 0.015, 0.015, w + 0.6, metal(0x8a6a4a), 0, h / 2 + 0.12, 0.1, 8).rotation.z = Math.PI / 2;
  shadowAll(g); return g;
}
export function makePoster() { const t = canvasTex(360, 480, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1a2a6a'); gr.addColorStop(1, '#5a3aa8'); c.fillStyle = gr; c.fillRect(0, 0, W, H); const r = rng(4); for (let i = 0; i < 40; i++) { c.fillStyle = '#fff'; c.fillRect(r() * W, r() * H * 0.7, 3, 3); }
    c.fillStyle = '#e8302a'; c.beginPath(); c.moveTo(180, 70); c.quadraticCurveTo(240, 150, 220, 270); c.lineTo(140, 270); c.quadraticCurveTo(120, 150, 180, 70); c.fill(); c.fillStyle = '#9adcff'; c.beginPath(); c.arc(180, 170, 26, 0, 7); c.fill(); c.fillStyle = '#ffb02a'; c.beginPath(); c.moveTo(145, 270); c.lineTo(180, 340); c.lineTo(215, 270); c.fill();
    txt(c, 'ПОДПИШИСЬ', W / 2, 410, 50, '#ffd21f'); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 })); m.receiveShadow = true; return m; }
export function makeRug() { const t = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#7ac85a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f4f0d0'; c.lineWidth = 14; c.strokeRect(20, 20, w - 40, h - 40); for (let i = 0; i < 6; i++) { c.fillStyle = ['#ffd21f', '#e8302a', '#3a7ad8'][i % 3]; c.beginPath(); c.arc(80 + i * 70, h / 2, 18, 0, 7); c.fill(); } });
  const m = new THREE.Mesh(RB(1.6, 0.015, 0.9, 0.006), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); m.receiveShadow = true; return m; }
export function makePillow() { const m = new THREE.Mesh(RB(0.46, 0.13, 0.3, 0.06), sm(0xffffff, { roughness: 0.9 })); m.castShadow = true; return m; }
// motor: box + gear + battery + lever arm (userData.arm rotation.z drives the breathing)
export function makeMotor() {
  const g = new THREE.Group(); box(g, 0.2, 0.14, 0.14, metal(0x6a7a8a, 0.4), 0, 0.07, 0, 0.02); const gear = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10), metal(0xd8b040, 0.3)); gear.rotation.x = Math.PI / 2; gear.position.set(0, 0.1, 0.085); g.add(gear);
  const bat = new THREE.Group(); cyl(bat, 0.045, 0.045, 0.16, sm(0xe8302a, { roughness: 0.4 }), 0, 0, 0, 16); cyl(bat, 0.046, 0.046, 0.05, sm(0x1a1a1a), 0, -0.06, 0, 16); cyl(bat, 0.015, 0.015, 0.02, metal(0xcccccc), 0, 0.09, 0, 8); bat.rotation.z = Math.PI / 2; bat.position.set(-0.2, 0.05, 0); g.add(bat);
  const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(-0.12, 0.06, 0.03), V3(-0.12, 0.12, 0.07), V3(-0.06, 0.12, 0.07)]), 8, 0.006, 5), sm(0xe8302a)); g.add(wire);
  const arm = new THREE.Group(); arm.position.set(0.08, 0.1, 0.0); g.add(arm); box(arm, 0.28, 0.025, 0.03, metal(0xaaaaaa, 0.3), 0.14, 0, 0, 0.01); const pad = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), sm(0x2a2a2a)); pad.position.x = 0.28; arm.add(pad);
  shadowAll(g); g.userData = { arm, gear }; return g;
}

// ================= KITCHEN =================
// fridge: base on the floor, front at +z; door hinged on the left; bottom hole; pulley at the top inside
export const FRG = { W: 0.82, H: 1.9, D: 0.7 };
export function makeFridge() {
  const { W, H, D } = FRG; const g = new THREE.Group(); const t = 0.05; const body = sm(0xf4f6f8, { roughness: 0.35 }); const inner = sm(0xe6f0f8, { roughness: 0.5 });
  box(g, W, H, t, body, 0, H / 2 + 0.04, -D / 2 + t / 2, 0.02); for (const s of [-1, 1]) box(g, t, H, D, body, s * (W / 2 - t / 2), H / 2 + 0.04, 0, 0.02); box(g, W, t * 1.4, D, body, 0, H + 0.04 - t * 0.7, 0, 0.03);
  // bottom with a hole (x ±0.24, z ±0.22)
  const by = 0.04 + t / 2; box(g, W, t, D / 2 - 0.22, body, 0, by, -D / 2 + (D / 2 - 0.22) / 2); box(g, W, t, D / 2 - 0.22, body, 0, by, D / 2 - (D / 2 - 0.22) / 2); for (const s of [-1, 1]) box(g, W / 2 - 0.24, t, 0.44, body, s * (W / 2 - (W / 2 - 0.24) / 2), by, 0);
  const holeCap = box(g, 0.48, t, 0.44, body, 0, by, 0);
  for (const s of [-1, 1]) for (const z of [-1, 1]) cyl(g, 0.025, 0.03, 0.04, metal(0x888888), s * (W / 2 - 0.08), 0.02, z * (D / 2 - 0.08), 10);
  box(g, W - 2 * t, H - 0.1, 0.01, inner, 0, H / 2 + 0.04, -D / 2 + t + 0.005);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xd8f0ff, transparent: true, opacity: 0.45, roughness: 0.05 });
  for (const y of [0.75, 1.15]) { const s = new THREE.Mesh(new THREE.BoxGeometry(W - 2 * t, 0.015, D - 0.1), glass); s.position.set(0, y, -0.03); g.add(s); }
  box(g, W - 2 * t, 0.04, D - t, inner, 0, 1.5, 0); // freezer floor
  // food
  const food = new THREE.Group(); g.add(food);
  const milk = new THREE.Group(); box(milk, 0.12, 0.22, 0.12, sm(0xffffff), 0, 0.11, 0, 0.01); box(milk, 0.125, 0.07, 0.125, sm(0x3a8ae8), 0, 0.1, 0, 0.005); const rf = new THREE.Mesh(new THREE.CylinderGeometry(0, 0.09, 0.06, 4), sm(0xffffff)); rf.rotation.y = Math.PI / 4; rf.position.y = 0.25; milk.add(rf); milk.position.set(-0.24, 0.76, -0.1); food.add(milk);
  const jar = new THREE.Group(); cyl(jar, 0.06, 0.06, 0.13, new THREE.MeshPhysicalMaterial({ color: 0xe8402a, roughness: 0.2, transmission: 0, clearcoat: 1 }), 0, 0.065, 0, 16); cyl(jar, 0.062, 0.062, 0.03, sm(0xd8b040), 0, 0.14, 0, 16); jar.position.set(0.0, 1.16, -0.15); food.add(jar);
  const eggs = new THREE.Group(); for (let i = 0; i < 4; i++) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), sm(0xfff4e0)); e.scale.y = 1.3; e.position.set((i % 2) * 0.08 - 0.04, 0.04, Math.floor(i / 2) * 0.08 - 0.04); eggs.add(e); } eggs.position.set(0.22, 1.16, -0.1); food.add(eggs);
  const cheese = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 3, 1, false, 0, Math.PI / 2.2), sm(0xffd23a)); cheese.position.set(-0.2, 1.2, -0.12); food.add(cheese);
  const apple = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), sm(0x5ac83a, { roughness: 0.4 })); apple.position.set(0.25, 0.81, 0.12); food.add(apple);
  // pulley under the freezer floor
  const pulley = new THREE.Group(); box(pulley, 0.04, 0.08, 0.06, metal(0x888888), 0, -0.04, 0); const wh = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.015, 8, 20), metal(0xd8b040, 0.3)); wh.position.y = -0.1; pulley.add(wh); pulley.position.set(0, 1.48, 0); g.add(pulley);
  // door (hinge at left front)
  const hinge = new THREE.Group(); hinge.position.set(-W / 2, 0, D / 2); g.add(hinge); const doorM = sm(0xf8fafc, { roughness: 0.3, transparent: true, opacity: 1 }); const doorM2 = doorM.clone();
  const dp = (h, y, m) => { const d = new THREE.Mesh(RB(W, h, 0.06, 0.03), m); d.position.set(W / 2, y, 0.03); hinge.add(d); return d; };
  dp(0.42, H - 0.17, doorM2); dp(H - 0.42 - 0.03, (H - 0.42) / 2 + 0.04, doorM);
  const chrome = metal(0xd8dde2, 0.2); for (const [y, h] of [[H - 0.2, 0.22], [1.0, 0.45]]) { const hd = new THREE.Mesh(RB(0.04, h, 0.04, 0.015), chrome); hd.position.set(W - 0.08, y, 0.09); hinge.add(hd); }
  const draw = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.25), new THREE.MeshStandardMaterial({ transparent: true, map: canvasTex(128, 160, (c, w, h) => { c.fillStyle = '#fffdf4'; c.fillRect(0, 0, w, h); c.fillStyle = '#5ac83a'; c.beginPath(); c.ellipse(64, 80, 40, 30, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; for (const s of [-1, 1]) { c.beginPath(); c.arc(64 + s * 20, 50, 12, 0, 7); c.fill(); } c.fillStyle = '#111'; for (const s of [-1, 1]) { c.beginPath(); c.arc(64 + s * 20, 50, 5, 0, 7); c.fill(); } c.fillStyle = '#e8306a'; txt(c, 'МАМА', 64, 135, 30, '#e8306a'); }) }));
  draw.position.set(0.3, 1.2, 0.065); draw.rotation.z = 0.06; hinge.add(draw);
  shadowAll(g); g.userData = { hinge, doorM: [doorM, doorM2, draw.material], food, pulley, holeCap, milk };
  return g;
}
export function makeStove() {
  const g = new THREE.Group(); box(g, 0.8, 0.88, 0.64, sm(0xf2f2f2, { roughness: 0.35 }), 0, 0.44, 0, 0.02); box(g, 0.8, 0.03, 0.64, sm(0x1a1a1a, { roughness: 0.25 }), 0, 0.895, 0, 0.01);
  const ow = new THREE.Mesh(RB(0.56, 0.32, 0.02, 0.03), new THREE.MeshPhysicalMaterial({ color: 0x1a1a1a, roughness: 0.1, clearcoat: 1 })); ow.position.set(0, 0.42, 0.325); g.add(ow); box(g, 0.5, 0.03, 0.04, metal(0xcccccc, 0.2), 0, 0.64, 0.34, 0.012);
  for (let i = 0; i < 4; i++) cyl(g, 0.025, 0.025, 0.03, sm(0x2a2a2a), -0.27 + i * 0.18, 0.78, 0.33, 12).rotation.x = Math.PI / 2;
  const burn = []; for (const [x, z] of [[-0.2, 0.14], [0.2, 0.14], [-0.2, -0.15], [0.2, -0.15]]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 24), new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0xff4a1a, emissiveIntensity: 0 })); b.rotation.x = Math.PI / 2; b.position.set(x, 0.915, z); g.add(b); burn.push(b.material); }
  const pan = new THREE.Group(); cyl(pan, 0.13, 0.11, 0.05, sm(0x2a2a2a, { roughness: 0.3, metalness: 0.4 }), 0, 0.025, 0, 24); const hd = box(pan, 0.24, 0.025, 0.04, sm(0x3a2a1a), 0.24, 0.045, 0); hd.rotation.z = 0.1;
  for (let i = 0; i < 4; i++) cyl(pan, 0.1, 0.1, 0.018, sm(0xe8b45a, { roughness: 0.7 }), (hash(i) - 0.5) * 0.02, 0.05 + i * 0.02, 0, 20);
  const syr = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), sm(0xb8601a, { roughness: 0.2 })); syr.scale.y = 0.3; syr.position.y = 0.13; pan.add(syr);
  pan.position.set(-0.2, 0.93, 0.14); g.add(pan);
  shadowAll(g); g.userData = { burn, pan }; return g;
}
// hood + duct; origin at floor under the hood centre; duct to y = top
export function makeHood(top) {
  const g = new THREE.Group(); const st = metal(0xc8ccd0, 0.3); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.48, 0.32, 4, 1), st); h.rotation.y = Math.PI / 4; h.scale.z = 0.75; h.position.y = 1.78; g.add(h);
  const d = cyl(g, 0.12, 0.12, top - 1.94, st, 0, (top + 1.94) / 2, 0, 20); const grill = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.4), sm(0x3a3a3a)); grill.rotation.x = -Math.PI / 2; grill.position.y = 1.62; g.add(grill);
  shadowAll(g); return g;
}
export function makeCounter(w) {
  const g = new THREE.Group(); const wood = sm(0x8ac0a8, { roughness: 0.55 }); box(g, w, 0.84, 0.6, wood, 0, 0.42, 0, 0.02); box(g, w + 0.04, 0.05, 0.64, sm(0xf0e8d8, { roughness: 0.4 }), 0, 0.865, 0.0, 0.01);
  const n = Math.round(w / 0.5); for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * w / n; box(g, w / n - 0.04, 0.7, 0.02, sm(0x9ad0b8), x, 0.44, 0.305, 0.015); box(g, 0.12, 0.02, 0.03, metal(0xcccccc), x, 0.7, 0.325, 0.008); }
  const sink = new THREE.Mesh(RB(0.45, 0.04, 0.36, 0.02), metal(0xcfd4d8, 0.2)); sink.position.set(w * 0.2, 0.885, 0.0); g.add(sink); const tap = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 8, 16, Math.PI), metal(0xdddddd, 0.15)); tap.position.set(w * 0.2, 0.95, -0.2); g.add(tap);
  const kettle = new THREE.Group(); const kb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 12), sm(0xe8302a, { roughness: 0.3 })); kb.scale.y = 0.85; kb.position.y = 0.09; kettle.add(kb); kettle.position.set(-w * 0.3, 0.89, -0.05); g.add(kettle);
  for (let i = 0; i < 3; i++) { const j = new THREE.Group(); cyl(j, 0.05, 0.05, 0.14 + i * 0.03, new THREE.MeshPhysicalMaterial({ color: [0xf0d8a0, 0xd8f0c8, 0xf0c8c8][i], roughness: 0.2, clearcoat: 1 }), 0, 0.07 + i * 0.015, 0, 14); cyl(j, 0.052, 0.052, 0.03, sm(0xc8482a), 0, 0.15 + i * 0.03, 0, 14); j.position.set(-w * 0.05 + i * 0.12, 0.89, -0.2); g.add(j); }
  shadowAll(g); return g;
}

// ================= BUNKER =================
export function makeBeanbag(col = 0xff7a2a) { const geo = new THREE.SphereGeometry(0.45, 32, 20); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = y > 0 ? 0.55 - 0.25 * Math.max(0, -z / 0.45) : 1.0; p.setY(i, y * k); p.setX(i, x * (1 + (y < 0 ? 0.12 : 0))); p.setZ(i, z * (1 + (y < 0 ? 0.12 : 0))); } geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, sm(col, { roughness: 0.75 })); m.position.y = 0.42; const g = new THREE.Group(); g.add(m); shadowAll(g); return g; }
export function makeTV(tex) { const g = new THREE.Group(); box(g, 0.78, 0.5, 0.08, sm(0x1a1a1a, { roughness: 0.3 }), 0, 0.32, 0, 0.02); const s = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.42), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); s.position.set(0, 0.32, 0.042); g.add(s);
  box(g, 0.2, 0.05, 0.14, sm(0x1a1a1a), 0, 0.03, 0, 0.01); cyl(g, 0.02, 0.02, 0.06, sm(0x1a1a1a), 0, 0.07, 0, 8); shadowAll(g); g.userData.screen = s; return g; }
export function makePad() { const g = new THREE.Group(); const b = new THREE.Mesh(RB(0.16, 0.035, 0.08, 0.02), sm(0x2a2a2a)); g.add(b); for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), sm(0x2a2a2a)); h.position.set(s * 0.06, -0.01, -0.03); g.add(h); }
  [[0.04, 0xe8302a], [0.06, 0x3ac85a]].forEach(([x, c]) => { const k = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), sm(c)); k.position.set(x, 0.02, 0); g.add(k); }); shadowAll(g); return g; }
export function makeChips(col = 0xffd21f, label = 'ЧИПСЫ') { const t = canvasTex(128, 160, (c, w, h) => { c.fillStyle = '#' + col.toString(16).padStart(6, '0'); c.fillRect(0, 0, w, h); c.fillStyle = '#e8302a'; c.beginPath(); c.arc(64, 70, 34, 0, 7); c.fill(); txt(c, label, 64, 130, 26, '#111'); });
  const geo = new THREE.BoxGeometry(0.2, 0.26, 0.07, 4, 4, 1); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i); p.setZ(i, p.getZ(i) * (1 - Math.abs(y) / 0.15 * 0.8) * (1 - (x / 0.12) ** 2 * 0.3)); } geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 0.3, metalness: 0.2 })); m.castShadow = true; return m; }
export function makePizzaBox() { const g = new THREE.Group(); const t = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#e8d4a8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e8302a'; c.lineWidth = 10; c.beginPath(); c.arc(128, 128, 80, 0, 7); c.stroke(); txt(c, 'ПИЦЦА', 128, 132, 42, '#e8302a'); });
  const m = new THREE.Mesh(RB(0.42, 0.06, 0.42, 0.01), [sm(0xe8d4a8), sm(0xe8d4a8), new THREE.MeshStandardMaterial({ map: t }), sm(0xe8d4a8), sm(0xe8d4a8), sm(0xe8d4a8)]); m.position.y = 0.03; g.add(m); shadowAll(g); return g; }
export function makeBasket() { const g = new THREE.Group(); const t = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#c8945a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a5a2a'; c.lineWidth = 4; for (let x = 0; x < w; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 8, h); c.stroke(); } for (let y = 8; y < h; y += 14) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }, [3, 1]);
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide }); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.16, 20, 1, true), m); b.position.y = 0.08; g.add(b); const bot = new THREE.Mesh(new THREE.CircleGeometry(0.13, 20), m); bot.rotation.x = -Math.PI / 2; bot.position.y = 0.005; g.add(bot);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 20, Math.PI), sm(0x8a5a2a)); hd.position.y = 0.16; g.add(hd); shadowAll(g); return g; }
export function makeCake() { const g = new THREE.Group(); const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 3, 1, false, 0, Math.PI / 2.5), sm(0xf8d8e8)); sl.position.y = 0.065; g.add(sl); const top = new THREE.Mesh(new THREE.CylinderGeometry(0.141, 0.141, 0.025, 3, 1, false, 0, Math.PI / 2.5), sm(0xffffff)); top.position.y = 0.13; g.add(top);
  const ch = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), sm(0xe8102a, { roughness: 0.2 })); ch.position.set(0.06, 0.16, 0.03); g.add(ch); const pl = cyl(g, 0.16, 0.16, 0.01, sm(0xffffff), 0.03, 0.005, 0.03, 20); shadowAll(g); return g; }
export function makeSausage() { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.22, 6, 12), sm(0xc8584a, { roughness: 0.45 })); m.rotation.z = Math.PI / 2; m.castShadow = true; const g = new THREE.Group(); g.add(m); return g; }
export function makeDesk() { const g = new THREE.Group(); const w = sm(0x9a6a3a); box(g, 1.0, 0.05, 0.55, w, 0, 0.62, 0, 0.01); for (const x of [-0.45, 0.45]) for (const z of [-0.22, 0.22]) box(g, 0.05, 0.62, 0.05, metal(0x3a5a8a, 0.4), x, 0.31, z);
  const lamp = new THREE.Group(); cyl(lamp, 0.07, 0.08, 0.02, sm(0x2a6a3a), 0, 0.01, 0, 12); const a = cyl(lamp, 0.012, 0.012, 0.3, sm(0x2a6a3a), 0, 0.16, 0, 8); a.rotation.z = 0.3; const sh = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.1, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a6a3a, side: THREE.DoubleSide, emissive: 0xffd080, emissiveIntensity: 0 })); sh.position.set(-0.08, 0.3, 0); sh.rotation.z = 0.5; lamp.add(sh); lamp.position.set(0.36, 0.645, -0.12); g.add(lamp); g.userData.lampM = sh.material;
  shadowAll(g); return g; }
export function makeStool() { const g = new THREE.Group(); cyl(g, 0.19, 0.19, 0.04, sm(0x9a6a3a), 0, 0.42, 0, 18); for (let i = 0; i < 3; i++) { const a = i * 2.09; const l = cyl(g, 0.018, 0.022, 0.42, metal(0x3a5a8a, 0.4), Math.cos(a) * 0.12, 0.2, Math.sin(a) * 0.12, 8); l.rotation.set(Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15); } shadowAll(g); return g; }
export function makeBooks(list) { const g = new THREE.Group(); let y = 0; list.forEach(([title, col], i) => { const t = canvasTex(256, 64, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(0, 8, w, 4); c.fillRect(0, h - 12, w, 4); txt(c, title, w / 2, h / 2 + 2, title.length > 9 ? 26 : 32, '#ffffff'); });
    const h = 0.055 + hash(i) * 0.03; const mats = [sm(0xf4f0e4), sm(0xf4f0e4), sm(col), sm(col), new THREE.MeshStandardMaterial({ map: t }), sm(col)]; const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, h, 0.25), mats); b.position.set((hash(i + 5) - 0.5) * 0.04, y + h / 2, 0); b.rotation.y = (hash(i + 9) - 0.5) * 0.2; g.add(b); y += h; }); shadowAll(g); g.userData.h = y; return g; }
export function makeCalendar() { const c = document.createElement('canvas'); c.width = 256; c.height = 320; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const draw = (n) => { const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 320); g.fillStyle = '#e8302a'; g.fillRect(0, 0, 256, 80); txt(g, 'ДЕНЬ', 128, 44, 48, '#ffffff'); txt(g, String(n), 128, 190, 150, '#1a1a1a'); txt(g, 'из 30', 128, 288, 40, '#e8302a'); for (let i = 0; i < 6; i++) { g.fillStyle = '#8a8a8a'; g.beginPath(); g.arc(30 + i * 40, 10, 6, 0, 7); g.fill(); } t.needsUpdate = true; };
  draw(1); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); m.userData.draw = draw; m.receiveShadow = true; return m; }
export function makeGrate(w, h) { const g = new THREE.Group(); const m = metal(0x5a5a62, 0.35); for (let i = 0; i <= 6; i++) cyl(g, 0.02, 0.02, h, m, -w / 2 + i * w / 6, h / 2, 0, 8); for (const y of [0.1, h - 0.1]) cyl(g, 0.025, 0.025, w, m, 0, y, 0, 8).rotation.z = Math.PI / 2;
  const lock = new THREE.Group(); box(lock, 0.14, 0.12, 0.05, metal(0xd8b040, 0.3), 0, 0, 0, 0.02); const sh = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 16, Math.PI), metal(0xcccccc, 0.2)); sh.position.y = 0.06; lock.add(sh); lock.position.set(0, h * 0.5, 0.05); g.add(lock); shadowAll(g); return g; }
export function makeDrill() { const g = new THREE.Group(); box(g, 0.08, 0.16, 0.2, sm(0xffb02a, { roughness: 0.4 }), 0, 0.0, 0.04, 0.025); box(g, 0.07, 0.09, 0.06, sm(0x2a2a2a), 0, -0.1, 0.0, 0.015); const bit = cyl(g, 0.012, 0.004, 0.22, metal(0xcccccc, 0.2), 0, 0.03, 0.25, 8); bit.rotation.x = Math.PI / 2; shadowAll(g); g.userData.bit = bit; return g; }
export function makeGrinder() { const g = new THREE.Group(); cyl(g, 0.035, 0.035, 0.26, sm(0x2a6ad8, { roughness: 0.4 }), 0, 0, 0.08, 12).rotation.x = Math.PI / 2; const disc = cyl(g, 0.09, 0.09, 0.01, metal(0x8a8a8a, 0.3), 0, 0.05, 0.2, 24); shadowAll(g); g.userData.disc = disc; return g; }
export function makeMagazine() { const t = canvasTex(128, 160, (c, w, h) => { c.fillStyle = '#ff5a8a'; c.fillRect(0, 0, w, h); txt(c, 'ИГРЫ', 64, 30, 34, '#ffffff'); c.fillStyle = '#ffd21f'; c.beginPath(); c.arc(64, 95, 34, 0, 7); c.fill(); });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.012), new THREE.MeshStandardMaterial({ map: t })); m.castShadow = true; const g = new THREE.Group(); m.position.y = -0.11; g.add(m); return g; }
export function chalkWall(w, h) { const t = canvasTex(512, 256, (c, W, H) => { c.clearRect(0, 0, W, H); c.strokeStyle = 'rgba(250,250,240,0.85)'; c.fillStyle = 'rgba(250,250,240,0.85)'; c.lineWidth = 5; c.font = '800 64px Mont'; c.textAlign = 'center'; c.fillText('ПОДПИШИСЬ', W / 2, 90);
  c.lineWidth = 4; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(60 + i * 30, 150); c.lineTo(60 + i * 30, 230); c.stroke(); } c.beginPath(); c.moveTo(45, 200); c.lineTo(175, 170); c.stroke(); c.beginPath(); c.arc(360, 190, 40, 0, 7); c.stroke(); c.beginPath(); c.arc(345, 180, 6, 0, 7); c.arc(375, 180, 6, 0, 7); c.fill(); c.beginPath(); c.arc(360, 195, 22, 0.3, 2.8); c.stroke(); }, [1, 1]);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); return m; }
