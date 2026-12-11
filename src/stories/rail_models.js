// Models for «Заглох на переезде»: frog hero (Char3D + frog head), boxy hatchback with an opening driver door,
// freight diesel locomotive and wagons (baked per material), crossing signals, barriers, blue dispatcher plate, key, props.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, hash, rng, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
import { Char3D } from '../char3d.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

export const RAIL = { top: 0.46, gauge: 1.52, ballast: 0.25 };

// ---------- bake: merge all meshes of a group per material (fewer draw calls) ----------
export function bake(group) {
  group.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(); const by = new Map();
  group.traverse((o) => { if (!o.isMesh || o.userData.keep) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const push = (m, gg) => { gg.clearGroups(); if (!by.has(m)) by.set(m, []); by.get(m).push(gg); };
    if (Array.isArray(o.material)) { for (const gr of g.groups) { const sub = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) { const a = g.attributes[k]; sub.setAttribute(k, new THREE.BufferAttribute(a.array.slice(gr.start * a.itemSize, (gr.start + gr.count) * a.itemSize), a.itemSize)); } push(o.material[gr.materialIndex], sub); } }
    else push(o.material, g); });
  const out = new THREE.Group(); out.position.copy(group.position); out.rotation.copy(group.rotation); out.scale.copy(group.scale);
  for (const [m, list] of by) { const mm = new THREE.Mesh(mergeGeometries(list), m); mm.castShadow = true; mm.receiveShadow = true; out.add(mm); }
  group.traverse((o) => { if (o.isMesh && o.userData.keep) { const c = o; const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld).decompose(p, q, s); const cl = c.clone(); cl.position.copy(p); cl.quaternion.copy(q); cl.scale.copy(s); out.add(cl); if (c.userData.name) out.userData[c.userData.name] = cl; } });
  return out;
}

// ================= FROG =================
const frogFaceCache = new Map();
function frogFace(mouth, blush = true) {
  const key = mouth + blush; if (frogFaceCache.has(key)) return frogFaceCache.get(key);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  const cx = 512, my = 300; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#2a120c'; g.fillStyle = '#2a120c';
  // nostrils
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 22, 238, 7, 5, 0, 0, 7); g.fill(); }
  if (blush) { g.fillStyle = 'rgba(240,120,140,0.75)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 215, 300, 48, 20, 0, 0, 7); g.fill(); } }
  const open = (w, h, y0 = my, tongue = true) => { g.fillStyle = '#5a1414'; g.beginPath(); g.ellipse(cx, y0, w, h, 0, 0, 7); g.fill(); if (tongue) { g.save(); g.clip(); g.fillStyle = '#e8606a'; g.beginPath(); g.ellipse(cx, y0 + h * 0.75, w * 0.6, h * 0.5, 0, 0, 7); g.fill(); g.restore(); } g.lineWidth = 9; g.strokeStyle = '#2a120c'; g.beginPath(); g.ellipse(cx, y0, w, h, 0, 0, 7); g.stroke(); };
  g.lineWidth = 13;
  switch (mouth) {
    case 'grin': { g.fillStyle = '#5a1414'; g.beginPath(); g.moveTo(cx - 150, my - 22); g.quadraticCurveTo(cx, my + 110, cx + 150, my - 22); g.quadraticCurveTo(cx, my + 10, cx - 150, my - 22); g.fill(); g.save(); g.clip(); g.fillStyle = '#e8606a'; g.beginPath(); g.ellipse(cx, my + 60, 60, 30, 0, 0, 7); g.fill(); g.restore(); g.lineWidth = 10; g.beginPath(); g.moveTo(cx - 150, my - 22); g.quadraticCurveTo(cx, my + 110, cx + 150, my - 22); g.quadraticCurveTo(cx, my + 10, cx - 150, my - 22); g.stroke(); break; }
    case 'open': open(60, 40, my + 12); break;
    case 'o': open(26, 30, my + 10, false); break;
    case 'scream': open(80, 70, my + 26); break;
    case 'frown': g.beginPath(); g.moveTo(cx - 110, my + 30); g.quadraticCurveTo(cx, my - 30, cx + 110, my + 30); g.stroke(); break;
    case 'wavy': g.beginPath(); g.moveTo(cx - 110, my + 6); for (let k = 1; k <= 10; k++) g.lineTo(cx - 110 + k * 22, my + (k % 2 ? -12 : 12)); g.stroke(); break;
    case 'flat': g.beginPath(); g.moveTo(cx - 90, my + 8); g.lineTo(cx + 90, my + 8); g.stroke(); break;
    case 'blow': g.beginPath(); g.ellipse(cx + 10, my + 8, 18, 15, 0, 0, 7); g.stroke(); break;
    default: g.beginPath(); g.moveTo(cx - 150, my - 20); g.quadraticCurveTo(cx, my + 75, cx + 150, my - 20); g.stroke(); // smile
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; frogFaceCache.set(key, t); return t;
}
export function makeFrog() {
  const ch = new Char3D({ smooth: true, skin: '#5cc23a', coat: '#f4b62c', pants: '#1f9e93', shoes: '#f4f1e6', sole: '#e0402a', coatLen: 0, hair: '#5cc23a', cuff: '#f4b62c' });
  ch.head.children.forEach((o) => { if (o !== ch.hair) o.visible = false; }); ch.hair.visible = false;
  const H = new THREE.Group(); H.position.y = 0.3; ch.head.add(H); ch.frogHead = H;
  const skin = ch.M.skin; const SX = 1.55, SY = 0.95, SZ = 1.12;
  const hg = new THREE.SphereGeometry(0.3, 64, 40); hg.scale(SX, SY, SZ); const head = new THREE.Mesh(hg, skin); head.position.y = 0.03; head.castShadow = true; H.add(head); ch.frogSkull = head;
  // chin / jaw bulge
  const jg = new THREE.SphereGeometry(0.28, 48, 24); jg.scale(1.35, 0.55, 1.0); const jaw = new THREE.Mesh(jg, skin); jaw.position.set(0, -0.08, 0.02); jaw.castShadow = true; H.add(jaw);
  // face decal
  const fg = new THREE.SphereGeometry(0.303, 64, 32, Math.PI, Math.PI, Math.PI * 0.25, Math.PI * 0.6); fg.scale(SX, SY, SZ);
  const fm = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.8, alphaTest: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const face = new THREE.Mesh(fg, fm); face.position.y = 0.03; face.rotation.y = Math.PI; face.renderOrder = 2; H.add(face); ch.frogFaceMesh = face; ch.faceMesh = face;
  // eyes
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }); white.userData.noClay = true;
  const black = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.15 }); black.userData.noClay = true;
  const lidM = new THREE.MeshStandardMaterial({ color: 0x4aa82e, roughness: 0.6 });
  ch.eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.215, 0.255, 0.1); H.add(e);
    const bump = new THREE.Mesh(new THREE.SphereGeometry(0.14, 40, 24), skin); bump.castShadow = true; e.add(bump);
    const ball = new THREE.Group(); ball.position.set(0, 0.02, 0.05); e.add(ball);
    ball.add(new THREE.Mesh(new THREE.SphereGeometry(0.118, 40, 24), white));
    const pupil = new THREE.Group(); ball.add(pupil);
    const pm = new THREE.Mesh(new THREE.SphereGeometry(0.068, 32, 20), black); pm.position.z = 0.072; pm.scale.z = 0.7; pupil.add(pm);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), white); hl.position.set(-0.025, 0.03, 0.12); pupil.add(hl);
    const tilt = new THREE.Group(); ball.add(tilt); const lid = new THREE.Group(); tilt.add(lid);
    const lg = new THREE.SphereGeometry(0.124, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2); const lm = new THREE.Mesh(lg, lidM); lid.add(lm);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.012, 8, 40), new THREE.MeshStandardMaterial({ color: 0x2f7a1c, roughness: 0.6 })); rim.rotation.x = Math.PI / 2; lid.add(rim);
    ch.eyes.push({ e, ball, pupil, tilt, lid, s });
  }
  // hood collar + drawstrings
  const coat = ch.M.coat; const col = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.085, 16, 40), coat); col.rotation.x = Math.PI / 2; col.position.set(0, 0.66, -0.01); col.scale.set(1.18, 1.0, 1.1); col.castShadow = true; ch.spine.add(col);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), coat); hood.position.set(0, 0.62, -0.13); hood.scale.set(1.2, 0.7, 0.8); hood.rotation.x = -0.4; ch.spine.add(hood);
  const strM = new THREE.MeshStandardMaterial({ color: 0xf6f2e8, roughness: 0.6 });
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.13, 8), strM); st.position.set(s * 0.055, 0.55, 0.175); ch.spine.add(st); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), strM); kn.position.set(s * 0.055, 0.48, 0.178); ch.spine.add(kn); }
  // hem + pocket seam
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 32), coat); hem.scale.z = 0.76; hem.position.y = -0.05; ch.hips.add(hem);
  const pk = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.1, 0.025, 2, 0.01), coat); pk.position.set(0, 0.14, 0.163); ch.spine.add(pk);
  ch.face = { eyes: 'open', mouth: 'smile', brow: null }; ch.gaze = [0, 0];
  ch.setFace = (f) => {
    Object.assign(ch.face, f); const F = ch.face;
    let lidA = -1.25, tiltA = 0, pup = 1, ballS = 1;
    switch (F.eyes) { case 'closed': case 'squeeze': case 'happy': case 'x': case 'dizzy': lidA = 1.5; break; case 'half': lidA = -0.15; break; case 'wide': lidA = -1.7; pup = 0.62; ballS = 1.14; break; }
    if (F.brow === 'angry' && lidA < 0) { lidA = Math.max(lidA, -0.55); tiltA = 0.45; }
    if (F.brow === 'worried' && lidA < 0) { lidA = Math.max(lidA, -0.6); tiltA = -0.45; }
    if (F.brow === 'up' && lidA < 0) lidA = Math.min(lidA, -1.6);
    for (const E of ch.eyes) { E.lid.rotation.x = lidA; E.tilt.rotation.z = -E.s * tiltA; E.pupil.scale.setScalar(pup); E.ball.scale.setScalar(ballS); E.pupil.rotation.set(-ch.gaze[1], ch.gaze[0], 0); }
    fm.map = frogFace(F.mouth || 'smile'); fm.needsUpdate = true;
  };
  ch.setFace({});
  return ch;
}

// ================= CAR (boxy hatchback) =================
// local: front = +x, left (driver) = -z, wheels on y = 0. Origin = centre of the footprint.
export const CAR = { L: 4.0, W: 1.86, wheelR: 0.36, wx: 1.32, seatX: -0.12, seatY: 0.78, drvZ: -0.42, belt: 1.1, roof: 1.92 };
export function makeCar(col = 0x3f9ae0) {
  const C = CAR; const g = new THREE.Group(); const paint = new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.05 });
  const dark = sm(0x232326, { roughness: 0.8 }), chrome = metal(0xd0d4d8, 0.3), seatM = sm(0x3a3a42, { roughness: 0.9 }), tire = sm(0x1a1a1c, { roughness: 0.9 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe0f4, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.22, depthWrite: false }); glass.userData.noClay = true;
  const body = new THREE.Group(); g.add(body); g.userData.body = body;
  const Z = C.W / 2, y0 = 0.42, yb = C.belt;
  // front & rear blocks, floor, passenger side wall
  box(body, 1.5, yb - y0, C.W, paint, 1.25, (y0 + yb) / 2, 0, 0.12);
  box(body, 1.35, yb - y0, C.W, paint, -1.325, (y0 + yb) / 2, 0, 0.12);
  box(body, 1.3, 0.12, C.W - 0.04, dark, -0.05, y0 + 0.06, 0);
  box(body, 1.3, yb - y0, 0.08, paint, -0.05, (y0 + yb) / 2, Z - 0.04);
  // hood top slightly lower + grille + lights + bumpers
  box(body, 0.1, 0.32, 1.3, dark, 2.0, 0.72, 0, 0.03);
  for (const s of [-1, 1]) { const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 20), new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: 0.6 })); hl.rotation.z = Math.PI / 2; hl.position.set(2.0, 0.78, s * 0.66); body.add(hl); hl.userData.noClay = true;
    box(body, 0.06, 0.16, 0.3, sm(0xd8201a, { emissive: 0x600000 }), -2.0, 0.86, s * 0.68); box(body, 0.06, 0.08, 0.14, sm(0xf2a020), 2.0, 0.6, s * 0.72); }
  box(body, 0.18, 0.2, C.W + 0.06, dark, 2.02, 0.5, 0, 0.06); box(body, 0.18, 0.2, C.W + 0.06, dark, -2.02, 0.5, 0, 0.06);
  // number plate
  const plT = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#111'; c.lineWidth = 5; c.strokeRect(3, 3, w - 6, h - 6); c.fillStyle = '#111'; c.font = '800 40px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('К777ВА', w / 2 - 22, h / 2 + 2); c.font = '800 24px Mont'; c.fillText('77', w - 30, h / 2); });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.13), new THREE.MeshStandardMaterial({ map: plT, roughness: 0.5 })); p.position.set(s * 2.115, 0.5, 0); p.rotation.y = s * Math.PI / 2; body.add(p); }
  // cabin: pillars + roof + glass
  const rx0 = -1.95, rx1 = 0.42; box(body, rx1 - rx0, 0.09, C.W - 0.06, paint, (rx0 + rx1) / 2, C.roof, 0, 0.04);
  const pillar = (x0, x1, z) => { const len = Math.hypot(x1 - x0, C.roof - yb); const m = box(body, 0.1, len, 0.08, paint, (x0 + x1) / 2, (yb + C.roof) / 2, z); m.rotation.z = -Math.atan2(x1 - x0, C.roof - yb); return m; };
  for (const s of [-1, 1]) { pillar(1.0, rx1, s * (Z - 0.05)); pillar(-1.95, -1.95, s * (Z - 0.05)); if (s > 0) pillar(-0.62, -0.62, s * (Z - 0.05)); }
  box(body, 0.1, C.roof - yb, 0.08, paint, -0.62, (yb + C.roof) / 2, -(Z - 0.05)); // B pillar driver side (door closes on it)
  // windshield (sloped) + rear glass + side glass (passenger side, rear)
  { const ws = new THREE.Mesh(new THREE.PlaneGeometry(C.W - 0.16, Math.hypot(0.58, C.roof - yb)), glass); ws.position.set((1.0 + rx1) / 2, (yb + C.roof) / 2, 0); ws.rotation.set(0, Math.PI / 2, Math.atan2(0.58, C.roof - yb), 'ZYX'); ws.userData.glass = true; body.add(ws); }
  { const rg = new THREE.Mesh(new THREE.PlaneGeometry(C.W - 0.16, C.roof - yb - 0.06), glass); rg.position.set(-1.98, (yb + C.roof) / 2, 0); rg.rotation.y = Math.PI / 2; rg.userData.glass = true; body.add(rg); }
  for (const [x0, x1, z] of [[-0.62, 1.0, Z - 0.03], [-1.95, -0.62, Z - 0.03], [-1.95, -0.62, -(Z - 0.03)]]) { const sg = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 0.06, C.roof - yb - 0.08), glass); sg.position.set((x0 + x1) / 2 - (x1 > 0.5 ? 0.12 : 0), (yb + C.roof) / 2, z); sg.userData.glass = true; body.add(sg); }
  // interior
  const seat = (x, z) => { box(body, 0.55, 0.16, 0.52, seatM, x, C.seatY - 0.08, z, 0.05); const b = box(body, 0.16, 0.78, 0.5, seatM, x - 0.32, C.seatY + 0.32, z, 0.06); b.rotation.z = 0.15; box(body, 0.12, 0.16, 0.3, seatM, x - 0.38, C.seatY + 0.8, z, 0.04); box(body, 0.4, C.seatY - 0.5, 0.4, dark, x, (C.seatY + 0.5) / 2 - 0.04, z); };
  seat(C.seatX, C.drvZ); seat(C.seatX, -C.drvZ); box(body, 0.5, 0.16, C.W - 0.25, seatM, -1.35, C.seatY - 0.1, 0, 0.05); box(body, 0.16, 0.7, C.W - 0.25, seatM, -1.62, C.seatY + 0.28, 0, 0.05);
  box(body, 0.42, 0.28, C.W - 0.1, dark, 0.82, 1.02, 0, 0.06);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 10, 32), dark); wheel.position.set(0.5, 1.16, C.drvZ); wheel.rotation.set(0, Math.PI / 2, 0); wheel.rotateX(0.45); body.add(wheel);
  const colm = cyl(body, 0.03, 0.04, 0.3, dark, 0.64, 1.08, C.drvZ); colm.rotation.z = 1.1;
  box(body, 0.06, 0.12, 0.12, sm(0xe8e0c8, { emissive: 0x302010 }), 0.62, 1.2, C.drvZ - 0.0); // gauges
  g.userData.keySlot = V3(0.6, 1.04, C.drvZ + 0.2); g.userData.wheel = wheel;
  // driver door (hinge at the front edge, swings outward to -z)
  const door = new THREE.Group(); door.position.set(0.62, 0, -Z); body.add(door); g.userData.door = door;
  box(door, 1.22, yb - y0, 0.08, paint, -0.61, (y0 + yb) / 2, 0.04, 0.03);
  box(door, 0.08, C.roof - yb - 0.05, 0.07, paint, -1.2, (yb + C.roof) / 2 - 0.02, 0.04);
  box(door, 1.22, 0.07, 0.07, paint, -0.61, C.roof - 0.06, 0.04);
  { /* window rolled down */ }
  box(door, 0.16, 0.035, 0.03, chrome, -1.0, 0.98, -0.01);
  const mir = box(door, 0.08, 0.13, 0.22, paint, -0.05, 1.18, -0.14, 0.03);
  // wheels
  g.userData.wheels = [];
  for (const x of [C.wx, -C.wx]) for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(x, C.wheelR, s * (Z - 0.12)); body.add(w); const tm = new THREE.Mesh(new THREE.CylinderGeometry(C.wheelR, C.wheelR, 0.26, 28), tire); tm.rotation.x = Math.PI / 2; w.add(tm); const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.27, 20), chrome); hb.rotation.x = Math.PI / 2; w.add(hb); g.userData.wheels.push(w);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(C.wheelR + 0.06, 0.05, 8, 24, Math.PI), dark); arch.position.set(x, C.wheelR, s * (Z + 0.005)); body.add(arch); }
  // exhaust
  const ex = cyl(body, 0.045, 0.045, 0.2, metal(0x6a6a6a), -2.05, 0.4, 0.55, 12); ex.rotation.z = Math.PI / 2; g.userData.exhaust = V3(-2.18, 0.4, 0.55);
  shadowAll(g); body.traverse((o) => { if (o.isMesh && o.material === glass) { o.castShadow = false; o.renderOrder = 3; } });
  g.userData.glassMat = glass; g.userData.paint = paint;
  return g;
}

// ignition key with a little frog keychain
export function makeKey() {
  const g = new THREE.Group(); const steel = metal(0xc8ccd2, 0.25); steel.userData.noClay = true;
  const head = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.06, 0.016, 2, 0.008), sm(0x1a1a1c, { roughness: 0.5 })); head.position.y = 0.03; g.add(head);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.07, 0.006), steel); blade.position.y = -0.035; g.add(blade);
  for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.01, 0.006), steel); t.position.set(0.01, -0.02 - i * 0.017, 0); g.add(t); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 20), steel); ring.position.y = 0.075; g.add(ring);
  const fob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), sm(0x5cc23a, { roughness: 0.4 })); fob.position.y = 0.12; fob.scale.set(1.3, 0.9, 1); g.add(fob);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.01, 10, 8), sm(0xffffff)); e.position.set(s * 0.013, 0.138, 0.012); g.add(e); }
  shadowAll(g); return g;
}
export function makeBag() {
  const g = new THREE.Group(); const m = sm(0xe86a2a, { roughness: 0.7 });
  box(g, 0.42, 0.34, 0.26, m, 0, 0.17, 0, 0.08); box(g, 0.3, 0.16, 0.06, sm(0xc8541e), 0, 0.14, 0.14, 0.03);
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 8, 16, Math.PI), sm(0x2a2a2a)); h.position.set(0, 0.34, 0); g.add(h); shadowAll(g); return g;
}
export function makePassport() {
  const t = canvasTex(128, 180, (c, w, h) => { c.fillStyle = '#8a1a1e'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8c860'; c.font = '800 18px Mont'; c.textAlign = 'center'; c.fillText('ПАСПОРТ', w / 2, 40); c.beginPath(); c.arc(w / 2, 95, 26, 0, 7); c.strokeStyle = '#e8c860'; c.lineWidth = 4; c.stroke(); c.fillText('★', w / 2, 102); });
  const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.018, 0.18), [sm(0x8a1a1e), sm(0x8a1a1e), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), sm(0x8a1a1e), sm(0xf2ead8), sm(0xf2ead8)]); g.add(b);
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.006, 0.1), sm(0x3a8ad8)); card.position.set(0.12, 0.0, 0.06); card.rotation.y = 0.4; g.add(card); shadowAll(g); return g;
}

// ================= RAILWAY =================
function sideTex(w, h, draw) { return canvasTex(w, h, draw); }
const bodyMats = (side, end, top, bottom) => [side.clone ? side : side, side, top, bottom, end, end];
// locomotive section; local front = +x at x = 0, extends to -18; rail top at y = 0
export function makeLoco(cab = true) {
  const g = new THREE.Group(); const L = 18;
  const red = sm(0xc8302a, { roughness: 0.5 }), grey = sm(0x8a9096, { roughness: 0.55 }), dark = sm(0x2a2c30, { roughness: 0.7 }), yel = sm(0xf2c21f, { roughness: 0.5 }), steel = metal(0x6a6e74, 0.45);
  const hoodT = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#c8302a'; c.fillRect(0, 0, w, h); c.fillStyle = '#9aa0a6'; c.fillRect(0, 0, w, h * 0.38); c.fillStyle = '#f2c21f'; c.fillRect(0, h * 0.38, w, h * 0.06); c.fillStyle = '#f2c21f'; c.fillRect(0, h * 0.86, w, h * 0.04);
    for (let x = 30; x < w; x += 120) { c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x, 0, 3, h); }
    for (let k = 0; k < 4; k++) { const x0 = 90 + k * 230; c.fillStyle = '#3a3e44'; c.fillRect(x0, 18, 150, 60); c.fillStyle = '#5a6068'; for (let y = 22; y < 74; y += 8) c.fillRect(x0 + 4, y, 142, 4); }
    c.fillStyle = 'rgba(255,255,255,0.9)'; c.font = '800 56px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ТЭ-1520', w * 0.5, h * 0.66); });
  const hood = new THREE.Mesh(new THREE.BoxGeometry(L - 3.6, 3.15, 3.0), [new THREE.MeshStandardMaterial({ map: hoodT, roughness: 0.5 }), new THREE.MeshStandardMaterial({ map: hoodT, roughness: 0.5 }), grey, dark, red, red]);
  hood.position.set(-3.6 - (L - 3.6) / 2, 1.35 + 1.575, 0); g.add(hood);
  // roof: grilles, fans, exhaust, horn
  for (let k = 0; k < 3; k++) { const f = cyl(g, 0.55, 0.55, 0.12, dark, -6 - k * 3.6, 4.54, 0, 24); }
  box(g, 0.5, 0.4, 0.6, dark, -10.8, 4.6, 0.6); box(g, 3.2, 0.25, 2.2, grey, -14.5, 4.55, 0, 0.05);
  // cab
  if (cab) {
    const cabT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#c8302a'; c.fillRect(0, 0, w, h); c.fillStyle = '#9aa0a6'; c.fillRect(0, 0, w, h * 0.42); c.fillStyle = '#f2c21f'; c.fillRect(0, h * 0.42, w, h * 0.06); c.fillStyle = '#1e2a36'; c.beginPath(); c.roundRect(w * 0.12, h * 0.1, w * 0.5, h * 0.26, 18); c.fill(); c.fillStyle = 'rgba(160,200,230,0.35)'; c.fillRect(w * 0.15, h * 0.12, w * 0.2, h * 0.08); });
    const cabM = new THREE.MeshStandardMaterial({ map: cabT, roughness: 0.5 });
    const cb = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.3, 3.1), [red, cabM, grey, dark, cabM, cabM]); cb.position.set(-2.0, 1.35 + 1.65, 0); g.add(cb);
    // nose: front face with windows + chevron
    const noseT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#c8302a'; c.fillRect(0, 0, w, h); c.fillStyle = '#9aa0a6'; c.fillRect(0, 0, w, h * 0.5);
      c.fillStyle = '#1a2430'; for (const x of [0.06, 0.53]) { c.beginPath(); c.roundRect(w * x, h * 0.1, w * 0.41, h * 0.3, 20); c.fill(); }
      c.fillStyle = 'rgba(170,210,240,0.35)'; for (const x of [0.09, 0.56]) c.fillRect(w * x, h * 0.13, w * 0.14, h * 0.08);
      c.fillStyle = '#f2c21f'; c.beginPath(); c.moveTo(0, h * 0.62); c.lineTo(w / 2, h * 0.5); c.lineTo(w, h * 0.62); c.lineTo(w, h * 0.72); c.lineTo(w / 2, h * 0.6); c.lineTo(0, h * 0.72); c.fill();
      c.fillStyle = '#f4f4f0'; c.fillRect(w * 0.36, h * 0.76, w * 0.28, h * 0.08); c.fillStyle = '#111'; c.font = '800 34px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('1520', w / 2, h * 0.8); });
    const noseM = new THREE.MeshStandardMaterial({ map: noseT, roughness: 0.45 });
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.3, 3.1), [noseM, red, grey, dark, red, red]); front.position.set(-0.2, 1.35 + 1.65, 0); g.add(front);
    box(g, 0.5, 0.25, 3.0, grey, -0.6, 4.7, 0, 0.08);
    // headlights
    const lampM = new THREE.MeshStandardMaterial({ color: 0xfffbe8, emissive: 0xfff2c8, emissiveIntensity: 2.2 }); lampM.userData.noClay = true; g.userData.lampM = lampM;
    const top = cyl(g, 0.2, 0.2, 0.12, lampM, 0.07, 4.35, 0, 24); top.rotation.z = Math.PI / 2; top.userData.keep = true;
    const tr = cyl(g, 0.27, 0.27, 0.14, dark, 0.0, 4.35, 0, 24); tr.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) { const l = cyl(g, 0.13, 0.13, 0.1, lampM, 0.04, 2.15, s * 1.15, 20); l.rotation.z = Math.PI / 2; const r2 = cyl(g, 0.18, 0.18, 0.08, dark, 0.0, 2.15, s * 1.15, 20); r2.rotation.z = Math.PI / 2; }
    // horn
    for (const s of [-1, 1]) { const hn = cyl(g, 0.05, 0.13, 0.5, steel, -0.9, 4.85, s * 0.3, 14); hn.rotation.z = -Math.PI / 2; }
    // pilot (snowplough), coupler
    const pl = new THREE.Shape(); pl.moveTo(-1.55, 0); pl.lineTo(0, 0.55); pl.lineTo(1.55, 0); pl.lineTo(1.55, -0.2); pl.lineTo(-1.55, -0.2); pl.closePath();
    const plT = canvasTex(256, 64, (c, w, h) => { for (let x = -64; x < w + 64; x += 32) { c.fillStyle = (x / 32) % 2 ? '#111' : '#f2c21f'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 32, 0); c.lineTo(x + 8, h); c.lineTo(x - 24, h); c.fill(); } }, [2, 1]);
    const pg = new THREE.ExtrudeGeometry(pl, { depth: 1.0, bevelEnabled: false }); pg.rotateX(Math.PI / 2); pg.rotateY(Math.PI / 2); const pm = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: plT, roughness: 0.6 })); pm.position.set(-0.3, 1.32, 0); g.add(pm);
    box(g, 0.5, 0.22, 0.3, steel, 0.25, 1.05, 0);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) box(g, 0.05, 0.05, 0.05, yel, -0.5 - k * 0.2, 1.5 + k * 0.32, s * 1.58); // steps
  }
  box(g, L - 0.2, 0.45, 3.05, dark, -L / 2, 1.18, 0);
  for (const s of [-1, 1]) box(g, L - 0.6, 0.06, 0.06, yel, -L / 2, 2.45, s * 1.56);
  // bogies + wheels on the rails
  const wheelM = metal(0x3a3c40, 0.5);
  for (const bx of [-3.8, -14.2]) { box(g, 4.2, 0.55, 2.4, dark, bx, 0.78, 0); for (const s of [-1, 1]) { box(g, 4.0, 0.3, 0.12, steel, bx, 0.62, s * 1.1); for (let k = -1; k <= 1; k++) { const w = cyl(g, 0.52, 0.52, 0.16, wheelM, bx + k * 1.4, 0.52, s * RAIL.gauge / 2, 24); w.rotation.x = Math.PI / 2; const sp = cyl(g, 0.24, 0.24, 0.18, steel, bx + k * 1.4, 0.52, s * (RAIL.gauge / 2 + 0.02), 16); sp.rotation.x = Math.PI / 2; } } }
  box(g, 6.0, 0.9, 2.4, dark, -9, 0.95, 0, 0.1);
  if (!cab) box(g, 0.3, 3.15, 3.0, red, -0.15, 1.35 + 1.575, 0);
  box(g, 0.3, 0.2, 0.3, steel, -L - 0.1, 1.05, 0);
  return g;
}
// freight wagons (length 14, front coupler at x = 0)
export function makeWagon(type = 'box', seed = 1, graffiti = null) {
  const g = new THREE.Group(); const r = rng(seed); const L = 14, dark = sm(0x2a2c30, { roughness: 0.75 }), steel = metal(0x5a5e64, 0.5), wheelM = metal(0x3a3c40, 0.5);
  box(g, L - 0.5, 0.35, 2.9, dark, -L / 2, 1.22, 0);
  for (const bx of [-2.4, -L + 2.4]) { box(g, 2.6, 0.45, 2.2, dark, bx, 0.72, 0); for (const s of [-1, 1]) for (const k of [-1, 1]) { const w = cyl(g, 0.46, 0.46, 0.15, wheelM, bx + k * 0.9, 0.46, s * RAIL.gauge / 2, 22); w.rotation.x = Math.PI / 2; } }
  box(g, 0.4, 0.2, 0.3, steel, -0.15, 1.05, 0); box(g, 0.4, 0.2, 0.3, steel, -L + 0.15, 1.05, 0);
  if (type === 'box') {
    const col = ['#8a4228', '#7a3a24', '#6a4a3a', '#3a5a7a'][seed % 4];
    const T = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 36) { c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(x, 0, 5, h); c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(x + 5, 0, 4, h); }
      c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(w * 0.4, 10, w * 0.2, h - 20); c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 4; c.strokeRect(w * 0.4, 10, w * 0.2, h - 20);
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.font = '800 24px Mont'; c.fillText(String(52000000 + Math.floor(r() * 999999)), 30, h - 24);
      for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '120,60,20' : '40,20,10'},${r() * 0.25})`; c.beginPath(); c.ellipse(r() * w, r() * h, 10 + r() * 30, 4 + r() * 10, 0, 0, 7); c.fill(); }
      if (graffiti) { c.save(); c.translate(w * 0.22, h * 0.52); c.rotate(-0.08); c.font = '800 72px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 16; c.strokeStyle = '#111'; c.strokeText(graffiti, 0, 0); const gr = c.createLinearGradient(-150, 0, 150, 0); gr.addColorStop(0, '#ffd21f'); gr.addColorStop(0.5, '#ff5ad0'); gr.addColorStop(1, '#3ad8ff'); c.fillStyle = gr; c.fillText(graffiti, 0, 0); c.restore(); } });
    const m = new THREE.MeshStandardMaterial({ map: T, roughness: 0.7 }); const em = sm(new THREE.Color(col).getHex(), { roughness: 0.7 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(L - 0.8, 3.0, 3.0), [em, em, sm(0x7a7a7a), dark, m, m]); b.position.set(-L / 2, 1.4 + 1.5, 0); g.add(b);
    const rf = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, L - 0.8, 24, 1, false, -0.9, 1.8), sm(0x8a8a8a)); rf.rotation.z = Math.PI / 2; rf.position.set(-L / 2, 4.4 - 1.7 + 0.25, 0); rf.scale.set(1, 1, 1); g.add(rf);
  } else if (type === 'tank') {
    const col = [0x2a2a2e, 0x3a3a40, 0xd8d8d0][seed % 3]; const tm = sm(col, { roughness: 0.4, metalness: 0.2 });
    const t = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, L - 1.6, 32), tm); t.rotation.z = Math.PI / 2; t.position.set(-L / 2, 2.95, 0); g.add(t);
    for (const s of [-1, 1]) { const cap = new THREE.Mesh(new THREE.SphereGeometry(1.45, 32, 16), tm); cap.scale.x = 0.35; cap.position.set(-L / 2 + s * (L / 2 - 0.8), 2.95, 0); g.add(cap); }
    cyl(g, 0.45, 0.45, 0.5, tm, -L / 2, 4.5, 0, 20); box(g, 3, 0.05, 1.2, steel, -L / 2, 4.42, 0);
    for (const s of [-1, 1]) box(g, L - 2, 0.12, 0.12, sm(0xf2c21f), -L / 2, 2.95, s * 1.46);
  } else { // hopper / gondola with coal
    const col = ['#3a6a4a', '#5a4a3a', '#7a5a3a'][seed % 3];
    const T = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 80) { c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(x, 0, 10, h); } c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 0, w, 14); for (let i = 0; i < 30; i++) { c.fillStyle = `rgba(90,50,20,${r() * 0.3})`; c.beginPath(); c.ellipse(r() * w, r() * h, 20, 8, 0, 0, 7); c.fill(); } });
    const m = new THREE.MeshStandardMaterial({ map: T, roughness: 0.75 }); const em = sm(new THREE.Color(col).getHex());
    const b = new THREE.Mesh(new THREE.BoxGeometry(L - 0.8, 2.3, 3.0), [em, em, dark, dark, m, m]); b.position.set(-L / 2, 1.4 + 1.15, 0); g.add(b);
    const coal = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, L - 1.2, 16, 1, false, -1.2, 2.4), sm(0x1a1a1c, { roughness: 0.95, flatShading: true })); coal.rotation.z = Math.PI / 2; coal.position.set(-L / 2, 2.95, 0); coal.scale.set(1, 0.7, 1); g.add(coal);
  }
  return g;
}
// whole train: array of baked sections, positions relative to the front (x = 0)
export function makeTrain(nWagons = 16) {
  const g = new THREE.Group(); let x = 0; const parts = [];
  const add = (obj, len) => { obj.position.x = x; g.add(obj); parts.push({ obj, x0: x, len }); x -= len; };
  const l1 = bake(makeLoco(true)); g.userData.lampM = null; l1.traverse((o) => { if (o.isMesh && o.material.emissiveIntensity > 2) g.userData.lampM = o.material; }); add(l1, 18.2);
  add(bake(makeLoco(false)), 18.2);
  const types = ['box', 'tank', 'hopper', 'box', 'tank', 'tank', 'hopper', 'box', 'hopper', 'tank', 'box', 'hopper', 'tank', 'box', 'hopper', 'tank'];
  for (let i = 0; i < nWagons; i++) add(bake(makeWagon(types[i % types.length], i + 3, i === 0 ? 'ПОДПИШИСЬ!' : i === 7 ? 'КВА!' : null)), 14.2);
  g.userData.length = -x; g.userData.parts = parts; return g;
}

// ---------- crossing equipment ----------
export function makeSignal() { // pole + St Andrew's cross + two red lamps; faces +z
  const g = new THREE.Group(); const white = sm(0xf4f2ec), red = sm(0xd8302a), dark = sm(0x1a1a1c, { roughness: 0.6 });
  const poleT = canvasTex(64, 512, (c, w, h) => { for (let y = 0; y < h; y += 64) { c.fillStyle = (y / 64) % 2 ? '#f4f2ec' : '#1a1a1c'; c.fillRect(0, y, w, 64); } });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 3.6, 16), new THREE.MeshStandardMaterial({ map: poleT, roughness: 0.6 })); pole.position.y = 1.8; g.add(pole);
  // St Andrew's cross
  for (const a of [0.7, -0.7]) { const b = box(g, 1.35, 0.2, 0.04, white, 0, 3.55, 0.08); b.rotation.z = a; const b2 = box(g, 1.38, 0.24, 0.035, red, 0, 3.55, 0.06); b2.rotation.z = a; }
  // lamps
  const back = box(g, 1.05, 0.5, 0.06, dark, 0, 2.6, 0.08, 0.1); const bw = box(g, 1.13, 0.58, 0.05, white, 0, 2.6, 0.05, 0.12);
  const lamps = [];
  for (const s of [-1, 1]) { const m = new THREE.MeshStandardMaterial({ color: 0x5a1010, emissive: 0xff2a1a, emissiveIntensity: 0, roughness: 0.3 }); m.userData.noClay = true; const l = cyl(g, 0.17, 0.17, 0.08, m, s * 0.3, 2.6, 0.13, 24); l.rotation.x = Math.PI / 2; lamps.push(m);
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.2, 20, 1, true, -Math.PI / 2 - 0.9, 1.8), dark); hood.rotation.x = Math.PI / 2; hood.position.set(s * 0.3, 2.62, 0.2); hood.material.side = THREE.DoubleSide; g.add(hood); }
  box(g, 0.3, 0.12, 0.3, sm(0x8a8a8a), 0, 0.06, 0);
  shadowAll(g); g.userData.lamps = lamps; return g;
}
export function makeBarrier(len = 4.2) { // post at origin; arm along +x, pivot g.userData.arm (rotation.z: 0 down/horizontal, ~1.45 up)
  const g = new THREE.Group(); const white = sm(0xf4f2ec), red = sm(0xd8302a);
  box(g, 0.34, 1.0, 0.34, sm(0xd8302a), 0, 0.5, 0, 0.04); box(g, 0.36, 0.12, 0.36, white, 0, 0.62, 0, 0.03);
  const arm = new THREE.Group(); arm.position.set(0, 0.95, 0.24); g.add(arm);
  const T = canvasTex(512, 32, (c, w, h) => { for (let x = 0; x < w; x += 64) { c.fillStyle = (x / 64) % 2 ? '#f4f2ec' : '#d8302a'; c.fillRect(x, 0, 64, h); } });
  const a = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.07), new THREE.MeshStandardMaterial({ map: T, roughness: 0.5 })); a.position.x = len / 2 - 0.25; arm.add(a);
  box(arm, 0.5, 0.2, 0.12, sm(0x3a3a3e), -0.45, 0, 0);
  const lampM = new THREE.MeshStandardMaterial({ color: 0x5a1010, emissive: 0xff2a1a, emissiveIntensity: 0 }); lampM.userData.noClay = true; for (const x of [len * 0.5, len - 0.4]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), lampM); l.position.set(x, 0.09, 0); arm.add(l); }
  shadowAll(g); g.userData.arm = arm; g.userData.lampM = lampM; return g;
}
export function makePlate() { // blue dispatcher plate on a post, faces +z, board centre at y 1.75
  const t = canvasTex(768, 512, (c, w, h) => { c.fillStyle = '#1f5fc8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f4f4f0'; c.lineWidth = 14; c.strokeRect(14, 14, w - 28, h - 28);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 44px Mont'; c.fillText('ПРИ ВЫНУЖДЕННОЙ', w / 2, 80); c.fillText('ОСТАНОВКЕ НА ПЕРЕЕЗДЕ', w / 2, 132);
    c.font = '800 40px Mont'; c.fillText('ЗВОНИТЕ ДИСПЕТЧЕРУ:', w / 2, 210); c.fillStyle = '#ffd21f'; c.font = '800 70px Mont'; c.fillText('☎ 8-XXX-XXX-XX-XX', w / 2, 300);
    c.fillStyle = '#fff'; c.font = '800 44px Mont'; c.fillText('ПЕРЕЕЗД № 17 · КМ 152', w / 2, 390); c.font = '800 40px Mont'; c.fillText('ЕДИНЫЙ НОМЕР 112', w / 2, 450); });
  const g = new THREE.Group(); const post = metal(0x8a8e94, 0.5);
  for (const s of [-1, 1]) cyl(g, 0.04, 0.04, 2.1, post, s * 0.4, 1.05, -0.04, 10);
  box(g, 1.24, 0.84, 0.04, sm(0xd8d8dc), 0, 1.75, -0.01);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })); p.position.set(0, 1.75, 0.012); p.userData.noClay = true; g.add(p);
  shadowAll(g); g.userData.board = p; return g;
}
export function makeWarnSign() { // triangle "railway crossing" sign
  const t = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#d8302a'; c.beginPath(); c.moveTo(w / 2, 10); c.lineTo(w - 10, h - 30); c.lineTo(10, h - 30); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w / 2, 52); c.lineTo(w - 46, h - 52); c.lineTo(46, h - 52); c.closePath(); c.fill();
    c.fillStyle = '#111'; c.fillRect(70, 150, 116, 10); for (let x = 74; x < 186; x += 22) c.fillRect(x, 128, 8, 32); c.beginPath(); c.arc(128, 128, 6, 0, 7); c.fill(); });
  const g = new THREE.Group(); cyl(g, 0.035, 0.035, 2.3, metal(0x8a8e94, 0.5), 0, 1.15, -0.03, 10);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })); p.position.y = 2.15; p.userData.noClay = true; g.add(p); shadowAll(g); return g;
}
export function makeBooth() {
  const g = new THREE.Group(); const wall = sm(0xf2e6c8), roof = sm(0x5a7a4a), frame = sm(0xf4f2ec);
  box(g, 2.4, 2.4, 2.0, wall, 0, 1.2, 0, 0.05); box(g, 2.8, 0.15, 2.4, roof, 0, 2.5, 0, 0.05);
  const win = new THREE.MeshStandardMaterial({ color: 0x8ab8e8, roughness: 0.1, emissive: 0x1a2a40, emissiveIntensity: 0.4 });
  box(g, 1.1, 0.8, 0.06, frame, 0, 1.5, 1.01); box(g, 0.95, 0.66, 0.06, win, 0, 1.5, 1.03); box(g, 0.06, 0.8, 1.0, frame, 1.21, 1.5, 0); box(g, 0.06, 0.66, 0.85, win, 1.23, 1.5, 0);
  box(g, 0.8, 1.8, 0.06, sm(0x5a7a4a), -1.21, 0.9, 0.2).rotation.y = Math.PI / 2;
  shadowAll(g); return g;
}
