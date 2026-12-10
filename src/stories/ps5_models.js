// Models for «Защита PS5 от брата»: frog characters (from the user's picture), cutaway house, door with brace, PS5, TV, bed, secret bookshelf, tree.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, hash, canvasTex, clamp } from '../lib.js';
import { Char3D } from '../char3d.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ---------------- layout (section plane z = 0; 2nd floor at y = 0; ground y = -3.3) ----------------
export const L = {
  ceil: 2.8, back: -3.6, ground: -3.3,
  xL: -7.2, xBH: -3.2, xHR: -0.2, xHR1: 0.0, xR: 5.0, // wall planes (inner faces); exterior walls 0.2 thick outside
  door: { z0: -2.35, z1: -1.4, h: 2.1 }, // door opening in the hall/hero wall (x ∈ [-0.2, 0])
  bdoor: { z0: -2.4, z1: -1.4, h: 2.1 },  // open doorway hall/brother room
  win: { z0: -2.45, z1: -1.05, y0: 0.95, y1: 2.25 },
};

// ---------------- frog character ----------------
const frogFaceCache = new Map();
function frogFaceTex(mouth, o) {
  const key = mouth + (o.lip || '') + (o.cheek || '');
  if (frogFaceCache.has(key)) return frogFaceCache.get(key);
  const W = 1024, H = 512; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.lineCap = 'round'; g.lineJoin = 'round';
  const cx = W / 2, my = 300;
  // cheeks
  g.fillStyle = o.cheek || 'rgba(255,120,140,0.85)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 300, my + 30, 52, 22, 0, 0, 7); g.fill(); }
  // nostrils
  g.fillStyle = '#1a2a12'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 26, 205, 9, 7, 0, 0, 7); g.fill(); }
  const ink = '#2a160c'; g.strokeStyle = ink; g.fillStyle = ink;
  const lipW = o.lip ? 20 : 15; g.lineWidth = lipW; if (o.lip) g.strokeStyle = o.lip;
  const open = (w, h, tongue = true, y = my + 10) => { g.fillStyle = '#5a1414'; g.beginPath(); g.ellipse(cx, y, w, h, 0, 0, 7); g.fill(); if (tongue) { g.save(); g.clip(); g.fillStyle = '#ff7a8a'; g.beginPath(); g.ellipse(cx, y + h * 0.75, w * 0.7, h * 0.55, 0, 0, 7); g.fill(); g.restore(); } g.lineWidth = 12; g.strokeStyle = o.lip || ink; g.beginPath(); g.ellipse(cx, y, w, h, 0, 0, 7); g.stroke(); };
  switch (mouth) {
    case 'smile': g.beginPath(); g.moveTo(cx - 150, my - 22); g.quadraticCurveTo(cx, my + 60, cx + 150, my - 22); g.stroke(); break;
    case 'grin': { g.fillStyle = '#5a1414'; g.beginPath(); g.moveTo(cx - 150, my - 26); g.quadraticCurveTo(cx, my + 120, cx + 150, my - 26); g.quadraticCurveTo(cx, my + 10, cx - 150, my - 26); g.fill(); g.save(); g.clip(); g.fillStyle = '#ff7a8a'; g.beginPath(); g.ellipse(cx, my + 60, 70, 30, 0, 0, 7); g.fill(); g.restore(); g.lineWidth = 12; g.strokeStyle = o.lip || ink; g.beginPath(); g.moveTo(cx - 150, my - 26); g.quadraticCurveTo(cx, my + 120, cx + 150, my - 26); g.quadraticCurveTo(cx, my + 10, cx - 150, my - 26); g.stroke(); break; }
    case 'open': open(60, 46); break;
    case 'o': open(30, 36, false); break;
    case 'scream': open(80, 72); break;
    case 'frown': g.beginPath(); g.moveTo(cx - 110, my + 40); g.quadraticCurveTo(cx, my - 30, cx + 110, my + 40); g.stroke(); break;
    case 'wavy': g.beginPath(); g.moveTo(cx - 110, my + 10); for (let k = 1; k <= 10; k++) g.lineTo(cx - 110 + k * 22, my + 10 + (k % 2 ? -14 : 14)); g.stroke(); break;
    case 'smirk': g.beginPath(); g.moveTo(cx - 120, my + 6); g.quadraticCurveTo(cx + 10, my + 40, cx + 140, my - 40); g.stroke(); break;
    default: g.beginPath(); g.moveTo(cx - 90, my + 10); g.lineTo(cx + 90, my + 10); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; frogFaceCache.set(key, t); return t;
}

// o: { skin, coat, pants, shoes, sole, hood, strings, lip, cheek, eyeK }
export function makeFrog(o = {}) {
  const ch = new Char3D({ smooth: true, coatLen: 0, skin: o.skin || '#5cc93a', coat: o.coat || '#f6b437', pants: o.pants || '#1c9c92', shoes: o.shoes || '#f4efe2', sole: o.sole || '#e2e0d8', cuff: o.cuff || o.coat || '#f6b437', skirt: o.skirt || null });
  // hide human head parts
  ch.skull.visible = false; ch.faceMesh.visible = false; ch.hair.visible = false;
  ch.head.children.forEach((m) => { if (m.isMesh && m !== ch.skull && m !== ch.faceMesh && m.geometry.type === 'IcosahedronGeometry') m.visible = false; });
  const skinM = ch.M.skin;
  const HX = 0.5, HY = 0.35, HZ = 0.42;
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), skinM); head.scale.set(HX, HY, HZ); head.position.set(0, 0.3, 0.02); head.castShadow = true; ch.head.add(head); ch.frogHead = head;
  // face decal (mouth, nostrils, cheeks)
  const fg = new THREE.SphereGeometry(1.012, 64, 32, Math.PI / 2 - 0.95, 1.9, Math.PI / 2 - 0.55, 1.15);
  const faceMat = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.6, alphaTest: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const face = new THREE.Mesh(fg, faceMat); face.scale.copy(head.scale); face.position.copy(head.position); face.renderOrder = 2; ch.head.add(face); ch.frogFace = face;
  // eyes
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18 }); white.userData.noClay = true;
  const black = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.12 }); black.userData.noClay = true;
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff }); shine.userData.noClay = true;
  const lidM = skinM;
  ch.eyes = [];
  for (const s of [-1, 1]) {
    const E = new THREE.Group(); E.position.set(s * 0.215, 0.62, 0.13); ch.head.add(E);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.185, 32, 24), skinM); bulb.position.set(0, -0.025, -0.04); bulb.castShadow = true; E.add(bulb);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.168, 32, 24), white); ball.position.set(0, 0.01, 0.045); E.add(ball);
    const pupG = new THREE.Group(); pupG.position.copy(ball.position); E.add(pupG);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(0.094, 24, 16), black); pup.scale.set(1, 1.05, 0.45); pup.position.set(-s * 0.014, 0.0, 0.135); pupG.add(pup);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.027, 12, 8), shine); hl.position.set(-0.035 - s * 0.014, 0.04, 0.176); pupG.add(hl);
    const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), shine); hl2.position.set(0.024 - s * 0.014, -0.035, 0.172); pupG.add(hl2);
    const lid = new THREE.Group(); lid.position.copy(ball.position); E.add(lid);
    const lidMesh = new THREE.Mesh(new THREE.SphereGeometry(0.177, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), lidM); lidMesh.castShadow = true; lid.add(lidMesh);
    const low = new THREE.Group(); low.position.copy(ball.position); E.add(low);
    const lowMesh = new THREE.Mesh(new THREE.SphereGeometry(0.176, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lidM); low.add(lowMesh);
    ch.eyes.push({ E, ball, pupG, pup, lid, low, s });
  }
  // hoodie collar + strings
  const coatM = ch.M.coat;
  if (o.hood !== false) {
    const col = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.085, 16, 40), coatM); col.rotation.x = Math.PI / 2; col.position.set(0, 0.67, -0.01); col.scale.set(1.1, 0.85, 1); ch.spine.add(col);
    const strM = sm(0xf4f2ea); for (const s of [-1, 1]) { const st = cyl(ch.spine, 0.009, 0.009, 0.13, strM, s * 0.05, 0.56, 0.2, 8); st.rotation.x = -0.15; const tip = cyl(ch.spine, 0.016, 0.016, 0.035, strM, s * 0.05, 0.49, 0.21, 10); tip.rotation.x = -0.15; }
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.07, 32), coatM); band.position.set(0, -0.05, 0); band.scale.z = 0.76; ch.hips.add(band);
  }
  if (o.lip) ch.lip = o.lip;
  // face API
  const baseSet = ch.setFace.bind(ch); const op = { lip: o.lip, cheek: o.cheek };
  ch.frogEye = { open: 1, tilt: 0, look: [0, 0], scale: 1, happy: 0, spin: 0 };
  ch.setFace = (f) => {
    Object.assign(ch.face, f); const F = ch.face;
    faceMat.map = frogFaceTex(F.mouth, op); faceMat.needsUpdate = true;
    // eyes: lid angle (open -1.35 … closed π/2), tilt by brow
    let lidA = -1.25, tilt = 0, sc = 1, lowA = Math.PI + 1.2, spin = 0;
    switch (F.eyes) {
      case 'half': lidA = 0.45; break;
      case 'closed': lidA = Math.PI / 2; lowA = Math.PI / 2 + 0.2; break;
      case 'happy': lidA = 0.6; lowA = Math.PI / 2 - 0.1 + 1.0; break;
      case 'squeeze': lidA = Math.PI / 2; lowA = Math.PI / 2 + 0.2; tilt = 0.4; break;
      case 'wide': lidA = -1.4; sc = 1.22; break;
      case 'dizzy': spin = 1; break;
      case 'x': lidA = Math.PI / 2; lowA = Math.PI / 2 + 0.2; break;
    }
    if (F.brow === 'angry') { tilt = 0.45; lidA = Math.max(lidA, 0.05); }
    if (F.brow === 'worried') { tilt = -0.4; lidA = Math.max(lidA, -0.2); }
    if (F.brow === 'flat') lidA = Math.max(lidA, 0.25);
    if (F.lidA !== undefined) lidA = F.lidA;
    for (const e of ch.eyes) {
      e.lid.rotation.set(lidA, 0, 0); e.lid.rotation.z = -e.s * tilt; e.lid.rotation.order = 'ZXY';
      e.low.rotation.set(lowA - Math.PI, 0, 0);
      e.pup.scale.set(sc, sc * 1.05, 0.45); const lk = F.look || [0, 0]; e.pupG.rotation.set(-lk[1] * 0.45, lk[0] * 0.5, 0);
      if (spin) { const a = (F.spinT || 0) * 9 * e.s; e.pupG.rotation.set(Math.sin(a) * 0.35, Math.cos(a) * 0.35, 0); }
    }
  };
  ch.face = { eyes: 'open', mouth: 'smile', brow: null };
  ch.setFace({});
  return ch;
}

// plasticine look (bump fingerprints + tone) on all character materials except face decal / eyes
export function clayify(people) {
  const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
  const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
  const done = new Set();
  for (const p of people) p.group.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; const m = o.material; if (o === p.faceMesh || o === p.frogFace || done.has(m) || m.transparent || m.userData.noClay || m.isMeshBasicMaterial) return; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
  return { clayBump, clayTone };
}

// ---------------- textures ----------------
export function wallpaper(kind) {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rng(kind.length * 17 + 3);
    if (kind === 'hero') { g.fillStyle = '#35547e'; g.fillRect(0, 0, w, h); g.lineWidth = 7; g.strokeStyle = 'rgba(255,255,255,0.13)';
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 128 + 64 + (j % 2) * 32, y = j * 128 + 64; const k = (i + j * 2) % 4; g.beginPath();
        if (k === 0) { g.arc(x, y, 20, 0, 7); } else if (k === 1) { g.moveTo(x, y - 22); g.lineTo(x + 22, y + 16); g.lineTo(x - 22, y + 16); g.closePath(); } else if (k === 2) { g.rect(x - 18, y - 18, 36, 36); } else { g.moveTo(x - 18, y - 18); g.lineTo(x + 18, y + 18); g.moveTo(x + 18, y - 18); g.lineTo(x - 18, y + 18); } g.stroke(); } }
    else if (kind === 'hall') { g.fillStyle = '#ead7b2'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(190,130,80,0.16)'; g.fillRect(x, 0, 22, h); } for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(200,120,80,0.2)'; g.beginPath(); g.arc(32 + (i % 8) * 64, (Math.floor(i / 8) + 0.5) * 102, 6, 0, 7); g.fill(); } }
    else if (kind === 'bro') { g.fillStyle = '#bfe7a2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 30; i++) { const x = r() * w, y = r() * h; g.fillStyle = ['#ffd84a', '#ff8a6a', '#6ac8ff'][i % 3]; g.save(); g.translate(x, y); g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? 7 : 16; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); g.restore(); } }
    else if (kind === 'down') { g.fillStyle = '#e9c79b'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(160,100,60,0.18)'; g.lineWidth = 4; for (let y = 0; y < h; y += 64) { g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / 40) * 8); g.stroke(); } }
    else if (kind === 'plaster') { g.fillStyle = '#f4ede2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { g.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.05)'; g.fillRect(r() * w, r() * h, 2 + r() * 5, 2 + r() * 5); } }
    else if (kind === 'siding') { g.fillStyle = '#f3d6a6'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 64) { g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(0, y + 56, w, 8); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(0, y, w, 5); } }
  });
}

// box with world-space UVs (1 tile = `sc` metres) and per-face materials [+x,-x,+y,-y,+z,-z]
export function wbox(x0, x1, y0, y1, z0, z1, mats, sc = 1.0) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    if (ay > 0.5) uv.setXY(i, x / sc, z / sc); else if (ax > 0.5) uv.setXY(i, z / sc, y / sc); else uv.setXY(i, x / sc, y / sc); }
  const m = new THREE.Mesh(g, mats); m.castShadow = true; m.receiveShadow = true; return m;
}

// ---------------- furniture & props ----------------
export function makeComod() { // dresser; front (drawers) faces +x; size x 0.5, y 0.9, z 1.0; origin at floor centre
  const g = new THREE.Group(); const wood = sm(0xc9874a, { roughness: 0.7 }), dark = sm(0x8a5a30), knobM = metal(0xd8b060, 0.3);
  box(g, 0.5, 0.86, 1.0, wood, 0, 0.47, 0, 0.03); box(g, 0.54, 0.05, 1.06, dark, 0, 0.92, 0, 0.02);
  for (let i = 0; i < 3; i++) { box(g, 0.03, 0.22, 0.88, sm(0xdc9a5a), 0.255, 0.2 + i * 0.26, 0, 0.02); for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), knobM); k.position.set(0.28, 0.2 + i * 0.26, s * 0.22); g.add(k); } }
  for (const [x, z] of [[-0.2, -0.45], [0.2, -0.45], [-0.2, 0.45], [0.2, 0.45]]) cyl(g, 0.03, 0.025, 0.06, dark, x, 0.03, z, 8);
  // lamp + photo on top
  box(g, 0.04, 0.2, 0.16, sm(0x3a2a1a), 0, 1.04, -0.25);
  return shadowAll(g);
}
export function makeDoor() { // pivot at hinge (back edge); slab extends +z by 0.95 (opening width)
  const g = new THREE.Group(); const W = L.door.z1 - L.door.z0, H = L.door.h - 0.03;
  const paint = sm(0xf6f1e6, { roughness: 0.5 }); const slab = new THREE.Group(); g.add(slab);
  box(slab, 0.05, H, W - 0.02, paint, 0, H / 2 + 0.025, W / 2, 0.01);
  for (const sx of [-1, 1]) for (const [y, h] of [[0.55, 0.7], [1.45, 0.75]]) box(slab, 0.012, h, W * 0.62, sm(0xe8e0d0), sx * 0.03, y, W / 2, 0.005);
  for (const sx of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), metal(0xd8b060, 0.3)); k.position.set(sx * 0.06, 1.0, W - 0.1); slab.add(k); cyl(slab, 0.01, 0.01, 0.05, metal(0xd8b060), sx * 0.035, 1.0, W - 0.1, 6).rotation.z = Math.PI / 2; }
  for (const y of [0.35, 1.75]) cyl(g, 0.018, 0.018, 0.14, metal(0x9a9a9a), 0, y, 0.0, 10);
  g.userData = { slab, W, H }; return shadowAll(g);
}
export function makeBracket() { // U-bracket on the wall face (x=0), opening up; beam sits at local (0.1, 0.03)
  const g = new THREE.Group(); const st = metal(0x8f969e, 0.35); const dk = metal(0x5a6068, 0.4);
  box(g, 0.02, 0.32, 0.14, st, 0.01, 0.06, 0, 0.004); box(g, 0.2, 0.03, 0.12, st, 0.1, -0.075, 0, 0.004);
  box(g, 0.025, 0.2, 0.12, st, 0.012 + 0.01, 0.02, 0, 0.004); box(g, 0.025, 0.22, 0.12, st, 0.2, 0.02, 0, 0.004);
  for (const y of [-0.06, 0.18]) { const b = cyl(g, 0.014, 0.014, 0.02, dk, 0.025, y, 0, 8); b.rotation.z = Math.PI / 2; }
  return shadowAll(g);
}
export function makeBeam(len = 1.75) { const g = new THREE.Group(); const w = sm(0x9a6634, { roughness: 0.8 }); box(g, 0.15, 0.15, len, w, 0, 0, 0, 0.015); for (const z of [-0.6, 0, 0.6]) box(g, 0.152, 0.03, 0.03, sm(0x6a4424), 0, 0.03, z * len / 1.75); return shadowAll(g); }

// TV screen canvas with states
export function makeTV() {
  const g = new THREE.Group(); const cv = document.createElement('canvas'); cv.width = 640; cv.height = 360; const cg = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  box(g, 1.5, 0.88, 0.06, sm(0x111114, { roughness: 0.4 }), 0, 0.44, 0, 0.02);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.8), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.set(0, 0.44, 0.032); g.add(scr);
  box(g, 0.3, 0.03, 0.18, sm(0x222226), 0, -0.04, 0.0); box(g, 0.06, 0.1, 0.05, sm(0x222226), 0, 0.0, -0.01);
  let last = '';
  const draw = (state, k = 0) => {
    const key = state + ':' + Math.round(k * 20); if (key === last) return; last = key; const W = 640, H = 360; cg.save();
    if (state === 'off') { cg.fillStyle = '#0d0f14'; cg.fillRect(0, 0, W, H); cg.fillStyle = 'rgba(255,255,255,0.06)'; cg.beginPath(); cg.moveTo(40, 0); cg.lineTo(200, 0); cg.lineTo(60, H); cg.lineTo(0, H); cg.fill(); }
    else { // neon city (game)
      const gr = cg.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2a1450'); gr.addColorStop(0.45, '#e8458a'); gr.addColorStop(0.7, '#ffb84a'); gr.addColorStop(1, '#2a1238'); cg.fillStyle = gr; cg.fillRect(0, 0, W, H);
      cg.fillStyle = '#ffd86a'; cg.beginPath(); cg.arc(W / 2, H * 0.6, 70, 0, 7); cg.fill(); cg.fillStyle = '#e8458a'; for (let i = 0; i < 6; i++) cg.fillRect(W / 2 - 80, H * 0.6 - 20 + i * 14, 160, 4 + i);
      const r = rng(5); cg.fillStyle = '#1a0d2e'; for (let x = 0; x < W; x += 30 + r() * 30) { const bh = 60 + r() * 120; cg.fillRect(x, H * 0.72 - bh, 26 + r() * 20, bh); }
      cg.fillStyle = '#ffe07a'; for (let i = 0; i < 70; i++) cg.fillRect(r() * W, H * 0.72 - r() * 160, 3, 4);
      for (const px of [90, 540]) { cg.strokeStyle = '#140a22'; cg.lineWidth = 9; cg.beginPath(); cg.moveTo(px, H * 0.8); cg.quadraticCurveTo(px + 10, H * 0.5, px + 4, H * 0.35); cg.stroke(); cg.fillStyle = '#140a22'; for (let a = 0; a < 6; a++) { cg.save(); cg.translate(px + 4, H * 0.35); cg.rotate(a * 1.05); cg.beginPath(); cg.ellipse(36, 0, 40, 9, 0.3, 0, 7); cg.fill(); cg.restore(); } }
      cg.fillStyle = '#20122e'; cg.fillRect(0, H * 0.72, W, H * 0.28); cg.strokeStyle = '#ffcc5a'; cg.setLineDash([30, 24]); cg.lineWidth = 6; cg.beginPath(); cg.moveTo(0, H * 0.86); cg.lineTo(W, H * 0.86); cg.stroke(); cg.setLineDash([]);
      const cx = 140 + ((k * 7) % 1) * 360; cg.fillStyle = '#ff3a5a'; cg.beginPath(); cg.roundRect(cx, H * 0.77, 110, 34, 10); cg.fill(); cg.fillStyle = '#ff6a8a'; cg.beginPath(); cg.roundRect(cx + 22, H * 0.735, 62, 26, 8); cg.fill(); cg.fillStyle = '#111'; for (const wx of [cx + 22, cx + 88]) { cg.beginPath(); cg.arc(wx, H * 0.77 + 34, 13, 0, 7); cg.fill(); }
      if (state === 'nobat') { cg.fillStyle = 'rgba(0,0,0,0.55)'; cg.fillRect(0, 0, W, H); cg.fillStyle = '#f4f4f8'; cg.beginPath(); cg.roundRect(110, 110, 420, 140, 18); cg.fill(); cg.fillStyle = '#e8302a'; cg.beginPath(); cg.roundRect(150, 150, 90, 50, 6); cg.fill(); cg.fillRect(240, 165, 10, 20); cg.fillStyle = '#111'; cg.font = '800 34px Mont'; cg.textBaseline = 'middle'; cg.fillText('ЗАРЯД 0%', 275, 178); }
      if (state === 'load') { cg.fillStyle = 'rgba(10,5,20,0.65)'; cg.fillRect(0, 0, W, H); cg.fillStyle = '#ffffff'; cg.font = '800 40px Mont'; cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.fillText('ЗАГРУЗКА...', W / 2, H / 2 - 20); cg.strokeStyle = '#fff'; cg.lineWidth = 4; cg.strokeRect(170, H / 2 + 20, 300, 24); cg.fillStyle = '#ff5a9a'; cg.fillRect(174, H / 2 + 24, 292 * k, 16); }
    }
    cg.restore(); tex.needsUpdate = true;
  };
  draw('off'); g.userData = { draw, scr }; return shadowAll(g);
}
export function makePS5() { // vertical console ~0.42 tall, faces +z
  const g = new THREE.Group(); const wh = sm(0xf6f6f8, { roughness: 0.3 }), bk = sm(0x15151a, { roughness: 0.35 });
  box(g, 0.075, 0.4, 0.24, bk, 0, 0.21, 0, 0.02);
  for (const s of [-1, 1]) { const shp = new THREE.Shape(); shp.moveTo(-0.13, 0); shp.lineTo(0.1, 0); shp.quadraticCurveTo(0.14, 0.22, 0.12, 0.44); shp.quadraticCurveTo(0.02, 0.46, -0.13, 0.43); shp.quadraticCurveTo(-0.11, 0.2, -0.13, 0); const geo = new THREE.ExtrudeGeometry(shp, { depth: 0.03, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 10 }); const m = new THREE.Mesh(geo, wh); m.rotation.y = Math.PI / 2; m.position.set(s * 0.055 - 0.015, 0.0, 0.0); g.add(m); }
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.006), new THREE.MeshBasicMaterial({ color: 0x4aa8ff, toneMapped: false })); led.position.set(0, 0.22, 0.123); g.add(led);
  box(g, 0.2, 0.015, 0.18, bk, 0, 0.007, 0, 0.005);
  g.userData = { led }; return shadowAll(g);
}
export function makeStand() { // TV cabinet 1.8 x 0.5 x 0.45, front +z
  const g = new THREE.Group(); const w = sm(0x2a2a30, { roughness: 0.5 }), wl = sm(0xd8d8dc, { roughness: 0.4 });
  box(g, 1.8, 0.46, 0.45, w, 0, 0.27, 0, 0.03); for (const x of [-0.6, 0, 0.6]) box(g, 0.56, 0.36, 0.02, wl, x, 0.27, 0.226, 0.01);
  const led = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.02, 0.02), new THREE.MeshBasicMaterial({ color: 0xc04aff, toneMapped: false })); led.position.set(0, 0.045, 0.22); g.add(led); g.userData.led = led;
  for (const x of [-0.85, 0.85]) cyl(g, 0.03, 0.03, 0.04, sm(0x111111), x, 0.02, 0, 8);
  return shadowAll(g);
}
export function makeGamepad() { // held: centre at origin, buttons face +y (top), front +z
  const g = new THREE.Group(); const wh = sm(0xf4f4f6, { roughness: 0.35 }), bk = sm(0x1a1a20, { roughness: 0.4 });
  box(g, 0.2, 0.05, 0.09, wh, 0, 0, 0, 0.022); for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.06, 6, 12), wh); h.rotation.x = Math.PI / 2 + 0.5; h.position.set(s * 0.075, -0.015, -0.05); g.add(h); }
  box(g, 0.08, 0.012, 0.05, bk, 0, 0.026, 0.005, 0.005); for (const s of [-1, 1]) cyl(g, 0.016, 0.016, 0.02, bk, s * 0.035, 0.03, -0.025, 12);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.008, 0.006), new THREE.MeshBasicMaterial({ color: 0x4aa8ff, toneMapped: false })); bar.position.set(0, 0.02, 0.046); g.add(bar);
  g.userData = { bar }; return shadowAll(g);
}
export function makeChair() { // gaming chair; seat height 0.5; faces +z
  const g = new THREE.Group(); const red = sm(0xd8302a, { roughness: 0.55 }), bk = sm(0x1c1c22, { roughness: 0.5 });
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const leg = box(g, 0.3, 0.03, 0.05, bk, Math.cos(a) * 0.15, 0.08, Math.sin(a) * 0.15); leg.rotation.y = -a; const wl = cyl(g, 0.03, 0.03, 0.03, bk, Math.cos(a) * 0.3, 0.035, Math.sin(a) * 0.3, 10); wl.rotation.z = Math.PI / 2; }
  cyl(g, 0.035, 0.035, 0.3, metal(0x777777), 0, 0.25, 0, 10);
  box(g, 0.55, 0.1, 0.52, bk, 0, 0.45, 0.02, 0.04); box(g, 0.45, 0.04, 0.4, red, 0, 0.51, 0.04, 0.02);
  const back = box(g, 0.56, 0.85, 0.12, bk, 0, 0.92, -0.24, 0.05); back.rotation.x = -0.12; const bs = box(g, 0.3, 0.7, 0.02, red, 0, 0.92, -0.17, 0.01); bs.rotation.x = -0.12;
  box(g, 0.24, 0.1, 0.08, red, 0, 1.25, -0.2, 0.03);
  for (const s of [-1, 1]) { box(g, 0.06, 0.03, 0.32, bk, s * 0.3, 0.7, 0.02, 0.01); box(g, 0.03, 0.2, 0.03, bk, s * 0.3, 0.6, -0.05); }
  return shadowAll(g);
}
export function makeBed() { // x-length 2.0, z-width 1.1, origin floor centre; skirt on the +z side (liftable)
  const g = new THREE.Group(); const wood = sm(0x7a4a2a), mat = sm(0xf4f0e6, { roughness: 0.8 });
  for (const [x, z] of [[-0.95, -0.5], [0.95, -0.5], [-0.95, 0.5], [0.95, 0.5]]) box(g, 0.08, 0.62, 0.08, wood, x, 0.31, z);
  box(g, 2.0, 0.1, 1.1, wood, 0, 0.62, 0, 0.02); box(g, 1.94, 0.18, 1.04, mat, 0, 0.76, 0, 0.06);
  box(g, 0.08, 0.6, 1.1, wood, -1.0, 0.95, 0, 0.02);
  const blanketT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#3a7ad8'; c.fillRect(0, 0, w, h); c.fillStyle = '#5a9af0'; for (let i = 0; i < 8; i++) c.fillRect(0, i * 32, w, 14); }, [2, 1]);
  const bl = box(g, 1.5, 0.08, 1.12, new THREE.MeshStandardMaterial({ map: blanketT, roughness: 0.85 }), 0.25, 0.88, 0, 0.04);
  const pil = box(g, 0.36, 0.12, 0.7, sm(0xffffff), -0.75, 0.91, 0, 0.05);
  const skirtT = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#2a5ab8'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 24) { c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(x, 0, 6, h); } c.fillStyle = '#ffd24a'; c.fillRect(0, h - 14, w, 6); }, [3, 1]);
  const skirt = new THREE.Group(); skirt.position.set(0.25, 0.86, 0.565); g.add(skirt);
  const sk = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.84, 0.015), new THREE.MeshStandardMaterial({ map: skirtT, roughness: 0.9 })); sk.position.y = -0.42; skirt.add(sk);
  const sideSk = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.84, 1.12), sk.material); sideSk.position.set(1.0, 0.44, 0); g.add(sideSk);
  g.userData = { skirt, blanket: bl }; return shadowAll(g);
}
export function makeBookshelf() { // hinged at local z=0, extends +z by 0.95; depth x 0.3 (x from -0.3 to 0); books face -x (hallway)
  const g = new THREE.Group(); const wd = sm(0x8a5a30, { roughness: 0.7 }); const W = 0.95, H = 2.08, D = 0.3;
  const body = new THREE.Group(); g.add(body);
  box(body, D, 0.04, W, wd, -D / 2, 0.02, W / 2); box(body, D, 0.04, W, wd, -D / 2, H - 0.02, W / 2); for (const z of [0.02, W - 0.02]) box(body, D, H, 0.04, wd, -D / 2, H / 2, z);
  box(body, 0.03, H, W, sm(0x6a4424), -0.015, H / 2, W / 2);
  const r = rng(12); const books = [];
  const cols = [0x3a6ad8, 0x2aa86a, 0xe8b43a, 0x8a3ab8, 0xd85a2a, 0x2a8ab8, 0xf0e0c0, 0x4a4a5a];
  for (let s = 0; s < 5; s++) { const y0 = 0.04 + s * 0.41; box(body, D, 0.03, W, wd, -D / 2, y0 + 0.4, W / 2); let z = 0.05;
    while (z < W - 0.08) { const bw = 0.04 + r() * 0.035, bh = 0.26 + r() * 0.1; const fake = s === 2 && books.every((b) => !b.userData.fake) && z > 0.4;
      let mat = sm(cols[Math.floor(r() * cols.length)]);
      if (fake) { const st = canvasTex(64, 512, (c, w, h) => { c.fillStyle = '#d8302a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd24a'; c.fillRect(0, 20, w, 10); c.fillRect(0, h - 30, w, 10); c.save(); c.translate(w / 2, h / 2); c.rotate(-Math.PI / 2); c.fillStyle = '#fff'; c.font = '800 34px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', 0, 2); c.restore(); }); mat = [sm(0xd8302a), new THREE.MeshStandardMaterial({ map: st, roughness: 0.6 }), sm(0xd8302a), sm(0xd8302a), sm(0xd8302a), sm(0xd8302a)]; }
      const bkG = new THREE.Group(); bkG.position.set(-0.04, y0 + 0.0, z + bw / 2); body.add(bkG);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, bh, bw), mat); b.position.set(-0.11 + 0.0, bh / 2, 0); bkG.add(b); bkG.userData.fake = fake; if (r() < 0.12 && !fake) bkG.rotation.x = 0.18;
      books.push(bkG); z += bw + 0.006; } }
  const fake = books.find((b) => b.userData.fake);
  g.userData = { body, fake, books, W, H, D }; return shadowAll(g);
}
export function makeSaw() { const g = new THREE.Group(); const bl = new THREE.Shape(); bl.moveTo(0, 0); bl.lineTo(0.5, -0.02); bl.lineTo(0.5, 0.05); bl.lineTo(0, 0.12); bl.closePath(); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(bl, { depth: 0.004, bevelEnabled: false }), metal(0xc8ccd0, 0.25)); m.position.set(0.05, -0.06, -0.002); g.add(m); box(g, 0.1, 0.13, 0.03, sm(0xd8302a), 0.0, 0.0, 0, 0.02); g.rotation.z = 0; return shadowAll(g); }
export function makeDrill() { const g = new THREE.Group(); const y = sm(0xf2b01e), b = sm(0x222222); box(g, 0.08, 0.08, 0.24, y, 0, 0.05, 0.02, 0.02); box(g, 0.06, 0.14, 0.07, b, 0, -0.04, -0.05, 0.015); cyl(g, 0.012, 0.004, 0.12, metal(0xcccccc), 0, 0.05, 0.2, 8).rotation.x = Math.PI / 2; return shadowAll(g); }
export function makeTape() { const g = new THREE.Group(); const r = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.022, 10, 20), sm(0x1a1a1a, { roughness: 0.6 })); g.add(r); return shadowAll(g); }
export function makeOnAir() { // «В ЭФИРЕ» studio sign
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160; const c = cv.getContext('2d'); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (on) => { c.fillStyle = on ? '#ff2a2a' : '#4a1a1a'; c.fillRect(0, 0, 512, 160); c.strokeStyle = on ? '#ffd0d0' : '#2a0a0a'; c.lineWidth = 10; c.strokeRect(10, 10, 492, 140); c.fillStyle = on ? '#ffffff' : '#7a3a3a'; c.font = '800 84px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('В ЭФИРЕ', 256, 84); tex.needsUpdate = true; };
  draw(false); const g = new THREE.Group(); box(g, 0.08, 0.24, 0.66, sm(0x222222), 0, 0, 0, 0.02);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.19), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); f.rotation.y = Math.PI / 2; f.position.x = 0.041; g.add(f); g.userData = { draw }; return g;
}
export function makePoster(text, bg, fg, w = 0.7, h = 1.0, sub = null) {
  const t = canvasTex(256, 360, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,0.15)'; for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(W / 2, H * 0.42, 20 + i * 18, 0, 7); c.fill(); } c.fillStyle = fg; c.font = '800 44px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, H * 0.8); if (sub) { c.font = '800 120px Mont'; c.fillText(sub, W / 2, H * 0.42); } });
  const g = new THREE.Group(); box(g, w + 0.04, h + 0.04, 0.02, sm(0x222222), 0, 0, -0.01); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 })); p.position.z = 0.002; g.add(p); return g;
}
export function makeKidBed() { const g = new THREE.Group(); const wd = sm(0xf2b01e); box(g, 1.7, 0.36, 0.9, wd, 0, 0.18, 0, 0.04); box(g, 1.64, 0.14, 0.84, sm(0xffffff), 0, 0.42, 0, 0.05); const bl = box(g, 1.2, 0.08, 0.9, sm(0xe8433a), 0.22, 0.5, 0, 0.04); box(g, 0.3, 0.1, 0.55, sm(0xfff6d0), -0.62, 0.52, 0, 0.04); box(g, 0.08, 0.7, 0.9, wd, -0.85, 0.35, 0, 0.03); g.userData = { blanket: bl }; return shadowAll(g); }
export function makeToys() { const g = new THREE.Group(); const r = rng(4); for (let i = 0; i < 6; i++) { const c = [0xe8433a, 0x3a7ad8, 0xf2b01e, 0x3aa86a][i % 4]; box(g, 0.16, 0.16, 0.16, sm(c), (i % 3) * 0.17, 0.08 + Math.floor(i / 3) * 0.16, r() * 0.05, 0.02).rotation.y = r() * 0.4; } const ball = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), sm(0xff6a6a)); ball.position.set(0.8, 0.15, 0.3); g.add(ball); return shadowAll(g); }
export function makeWindow() { // frame in the right wall plane (x = L.xR), opening L.win; sash hinged, curtains on the room side
  const g = new THREE.Group(); const W = L.win; const fr = sm(0xf6f6f2); const zc = (W.z0 + W.z1) / 2, yc = (W.y0 + W.y1) / 2, w = W.z1 - W.z0, h = W.y1 - W.y0;
  for (const z of [W.z0, W.z1]) box(g, 0.24, h + 0.1, 0.06, fr, L.xR + 0.1, yc, z);
  for (const y of [W.y0, W.y1]) box(g, 0.28, 0.06, w + 0.1, fr, L.xR + 0.1, y, zc);
  box(g, 0.34, 0.05, w + 0.2, fr, L.xR - 0.05, W.y0 - 0.03, zc);
  const sash = new THREE.Group(); sash.position.set(L.xR + 0.05, yc, W.z0 + 0.03); g.add(sash);
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe0ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.25 });
  box(sash, 0.04, h - 0.06, 0.05, fr, 0, 0, 0.025); box(sash, 0.04, h - 0.06, 0.05, fr, 0, 0, w - 0.085); for (const y of [-(h - 0.1) / 2, (h - 0.1) / 2]) box(sash, 0.04, 0.05, w - 0.06, fr, 0, y, (w - 0.06) / 2);
  const gl = new THREE.Mesh(new THREE.BoxGeometry(0.01, h - 0.1, w - 0.1), glass); gl.position.set(0, 0, (w - 0.06) / 2); sash.add(gl);
  const curtM = sm(0xe8433a, { roughness: 0.9, side: THREE.DoubleSide });
  for (const s of [0, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, h + 0.4, 12, 1, false, 0, Math.PI), curtM); c.scale.set(0.6, 1, 1.4); c.position.set(L.xR - 0.1, yc + 0.05, s ? W.z1 + 0.12 : W.z0 - 0.12); c.rotation.y = Math.PI / 2; g.add(c); }
  cyl(g, 0.015, 0.015, w + 0.7, metal(0x444444), L.xR - 0.1, W.y1 + 0.2, zc, 8).rotation.x = Math.PI / 2;
  g.userData = { sash }; return shadowAll(g);
}
// tree outside the window: trunk + branch to the window; the outer branch part (cut) is separate
export const TREE = { x: 7.4, z: -1.75, cutX: 6.6, brY: 0.75 };
export function makeTree() {
  const g = new THREE.Group(); const bark = sm(0x6a4428, { roughness: 0.95 }); const leaf = (c) => sm(c, { roughness: 0.85, flatShading: true });
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 7.2, 14), bark); tr.position.set(TREE.x, L.ground + 3.6, TREE.z); g.add(tr);
  // branch towards the window: fixed stub from trunk to cutX, and loose part from cutX to the window
  const mk = (x0, y0, x1, y1, r0, r1) => { const d = Math.hypot(x1 - x0, y1 - y0); const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d, 10), bark); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); m.rotation.z = Math.atan2(x1 - x0, y1 - y0) * -1; return m; };
  const stub = mk(TREE.x, TREE.brY - 0.15, TREE.cutX, TREE.brY, 0.13, 0.1); stub.position.z = TREE.z; g.add(stub);
  const loose = new THREE.Group(); loose.position.set(TREE.cutX, TREE.brY, TREE.z); g.add(loose);
  const lm = mk(0, 0, L.xR + 0.35 - TREE.cutX, 0.12, 0.1, 0.07); loose.add(lm);
  const cutFace = new THREE.Mesh(new THREE.CircleGeometry(0.1, 14), sm(0xe8c890)); cutFace.rotation.y = Math.PI / 2; cutFace.position.set(TREE.cutX + 0.005, TREE.brY, TREE.z); cutFace.visible = false; g.add(cutFace);
  for (let i = 0; i < 3; i++) { const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16 + i * 0.03, 1), leaf([0x5a9a3a, 0x6aaa44][i % 2])); lf.position.set(-0.15 - i * 0.2, 0.3 + (i % 2) * 0.08, -0.25); loose.add(lf); }
  // other branches & crown
  const r = rng(31);
  for (let k = 0; k < 5; k++) { const a = r() * 6.28, y = 1.6 + k * 0.6; const br = mk(0, 0, Math.cos(a) * 1.2, 0.7, 0.09, 0.05); br.position.set(TREE.x + Math.cos(a) * 0.6, y, TREE.z + Math.sin(a) * 0.5); br.rotation.y = -a; g.add(br); }
  for (let k = 0; k < 16; k++) { const s = 0.9 + r() * 0.8; const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 2), leaf(new THREE.Color(0x5a9a3a).offsetHSL(0, 0, (r() - 0.5) * 0.12).getHex())); b.position.set(TREE.x + (r() - 0.5) * 3.2, 2.6 + r() * 2.6, TREE.z + (r() - 0.85) * 2.4); if (b.position.x < L.xR + 0.9) b.position.x = L.xR + 0.9 + r() * 0.5; g.add(b); }
  g.userData = { loose, cutFace, stub }; return shadowAll(g);
}
export function makeBush(seed, s = 1) { const g = new THREE.Group(); const r = rng(seed); for (let k = 0; k < 7; k++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry((0.3 + r() * 0.25) * s, 2), sm(new THREE.Color(0x4f8f36).offsetHSL(0, 0, (r() - 0.5) * 0.1).getHex(), { flatShading: true })); b.position.set((r() - 0.5) * 0.9 * s, (0.25 + r() * 0.3) * s, (r() - 0.5) * 0.7 * s); g.add(b); } return shadowAll(g); }
export function makeFoamPanel(w, h, n, m) { // acoustic foam wedges, face +x
  const g = new THREE.Group(); const geo = new THREE.ConeGeometry(Math.min(w / n, h / m) * 0.7, 0.09, 4); geo.rotateZ(-Math.PI / 2); geo.rotateX(Math.PI / 4);
  const mat = sm(0x2a2f3a, { roughness: 0.95 }); const inst = new THREE.InstancedMesh(geo, mat, n * m); const m4 = new THREE.Matrix4(); let k = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { m4.makeTranslation(0.045, (j + 0.5) * h / m, (i + 0.5) * w / n); inst.setMatrixAt(k++, m4); }
  box(g, 0.03, h, w, sm(0x22262e, { roughness: 0.95 }), 0.0, h / 2, w / 2); inst.castShadow = true; inst.receiveShadow = true; g.add(inst); return g;
}
export function makeSofaSimple(col) { const g = new THREE.Group(); const m = sm(col, { roughness: 0.8 }); box(g, 1.8, 0.25, 0.75, m, 0, 0.3, 0, 0.08); box(g, 1.8, 0.55, 0.2, m, 0, 0.65, -0.28, 0.08); for (const s of [-1, 1]) box(g, 0.2, 0.45, 0.75, m, s * 0.9, 0.45, 0, 0.07); return shadowAll(g); }
export function makeLampFloor() { const g = new THREE.Group(); cyl(g, 0.14, 0.16, 0.04, metal(0x333333), 0, 0.02, 0); cyl(g, 0.015, 0.015, 1.4, metal(0x333333), 0, 0.72, 0, 8); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.28, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffc870, emissiveIntensity: 0.3, side: THREE.DoubleSide, roughness: 0.6 })); sh.position.y = 1.45; g.add(sh); return shadowAll(g); }
