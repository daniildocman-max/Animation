// Models for «Зимнее убежище»: Квакс (frog hero built on Char3D: frog head, 3D eyes with lids, hoodie), wooden hatch with a
// paint-sweep shader, hinged steel hatch, artillery shell, cut-away vent pipe, snow drift with a section cap, rifle.
import * as THREE from 'three';
import { rng, hash, canvasTex, clamp } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ---------- Квакс ----------
const mouthCache = new Map();
function frogFaceTex(mouth) {
  if (mouthCache.has(mouth)) return mouthCache.get(mouth);
  // full-sphere UV canvas (2048×1024): front (+z) at x = 512, equator at y = 512; 326 px per radian both ways
  const W = 2048, H = 1024, PX = W / (2 * Math.PI); const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const cx = 512, at = (a, th) => [cx + a * PX, th * H / Math.PI];
  g.lineCap = 'round'; g.lineJoin = 'round';
  // blush
  for (const s of [-1, 1]) { const [x, y] = at(s * 0.86, 0.585 * Math.PI); const gr = g.createRadialGradient(x, y, 0, x, y, 70); gr.addColorStop(0, 'rgba(255,120,140,0.95)'); gr.addColorStop(0.55, 'rgba(255,120,140,0.75)'); gr.addColorStop(1, 'rgba(255,120,140,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 72, 30, 0, 0, 7); g.fill(); }
  // nostrils
  g.fillStyle = '#1a2a10'; for (const s of [-1, 1]) { const [x, y] = at(s * 0.1, 0.45 * Math.PI); g.beginPath(); g.ellipse(x, y, 9, 8, 0, 0, 7); g.fill(); }
  const [mx, my] = at(0, 0.585 * Math.PI); g.strokeStyle = '#1c120c'; g.fillStyle = '#1c120c'; g.lineWidth = 17;
  const open = (w, h, tongue = true) => { g.fillStyle = '#5a1418'; g.beginPath(); g.ellipse(mx, my + h * 0.3, w, h, 0, 0, 7); g.fill(); if (tongue) { g.save(); g.clip(); g.fillStyle = '#f07080'; g.beginPath(); g.ellipse(mx, my + h * 1.05, w * 0.7, h * 0.6, 0, 0, 7); g.fill(); g.restore(); } g.lineWidth = 12; g.beginPath(); g.ellipse(mx, my + h * 0.3, w, h, 0, 0, 7); g.stroke(); };
  switch (mouth) {
    case 'smile': g.beginPath(); g.moveTo(mx - 175, my - 30); g.quadraticCurveTo(mx, my + 95, mx + 175, my - 30); g.stroke(); for (const s of [-1, 1]) { g.lineWidth = 12; g.beginPath(); g.moveTo(mx + s * 168, my - 44); g.lineTo(mx + s * 185, my - 18); g.stroke(); } break;
    case 'grin': { g.fillStyle = '#5a1418'; g.beginPath(); g.moveTo(mx - 170, my - 34); g.quadraticCurveTo(mx, my + 170, mx + 170, my - 34); g.quadraticCurveTo(mx, my + 10, mx - 170, my - 34); g.fill(); g.save(); g.clip(); g.fillStyle = '#f07080'; g.beginPath(); g.ellipse(mx, my + 85, 70, 36, 0, 0, 7); g.fill(); g.restore();
      g.lineWidth = 13; g.beginPath(); g.moveTo(mx - 170, my - 34); g.quadraticCurveTo(mx, my + 170, mx + 170, my - 34); g.quadraticCurveTo(mx, my + 10, mx - 170, my - 34); g.stroke(); break; }
    case 'open': open(70, 52); break;
    case 'o': open(36, 44, false); break;
    case 'scream': open(92, 80); break;
    case 'frown': g.beginPath(); g.moveTo(mx - 110, my + 40); g.quadraticCurveTo(mx, my - 30, mx + 110, my + 40); g.stroke(); break;
    case 'wavy': g.beginPath(); g.moveTo(mx - 120, my); for (let k = 1; k <= 10; k++) g.lineTo(mx - 120 + k * 24, my + (k % 2 ? -16 : 16)); g.stroke(); break;
    case 'chatter': { g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(mx - 110, my - 26, 220, 56, 18); g.fill(); g.lineWidth = 10; g.stroke(); g.beginPath(); g.moveTo(mx - 108, my + 2); g.lineTo(mx + 108, my + 2); for (let k = -3; k <= 3; k++) { g.moveTo(mx + k * 30, my - 24); g.lineTo(mx + k * 30, my + 28); } g.lineWidth = 6; g.stroke(); break; }
    case 'blow': g.lineWidth = 12; g.beginPath(); g.ellipse(mx + 10, my + 6, 22, 20, 0, 0, 7); g.stroke(); break;
    default: g.beginPath(); g.moveTo(mx - 90, my + 4); g.lineTo(mx + 90, my + 4); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; mouthCache.set(mouth, t); return t;
}
const eyeCache = new Map();
function eyeTex(kind) {
  if (eyeCache.has(kind)) return eyeCache.get(kind);
  const W = 512, H = 256, PX = W / (2 * Math.PI); const t = canvasTex(W, H, (g) => { g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, W, H);
    const x = W * 0.25, y = H * 0.5 + 6;
    if (kind === 'dizzy') { g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); for (let k = 0; k < 46; k++) { const a = k * 0.42, r = 2 + k * 1.55; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); return; }
    const r = (kind === 'wide' ? 0.36 : 0.56) * PX; g.fillStyle = '#0e0e10'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x - r * 0.36, y - r * 0.4, r * 0.3, 0, 7); g.fill(); g.beginPath(); g.arc(x + r * 0.32, y + r * 0.35, r * 0.12, 0, 7); g.fill(); });
  eyeCache.set(kind, t); return t;
}
// Char3D-based frog. Face API matches Char3D: setFace({ eyes, mouth, brow }); extra: ch.look = [yaw, pitch] for the pupils.
export function makeFrog(Char3D) {
  const ch = new Char3D({ smooth: true, skin: '#62c93c', hair: '#62c93c', coat: '#f6b52a', pants: '#169a90', shoes: '#f4efe4', sole: '#e8402a', cuff: '#e9a21e', coatLen: 0 });
  for (const o of ch.head.children) o.visible = false;
  const skin = ch.M.skin; const coat = ch.M.coat;
  const F = new THREE.Group(); F.position.y = 0.27; ch.head.add(F); ch.frogHead = F;
  // head: wide, slightly pear-shaped
  const hg = new THREE.SphereGeometry(0.3, 72, 48); { const p = hg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const low = clamp(-y / 0.3); p.setXYZ(i, x * 1.24 * (1 + 0.07 * low), y * 0.86, z * (1.0 + 0.04 * low)); } hg.computeVertexNormals(); }
  const head = new THREE.Mesh(hg, skin); head.castShadow = true; head.receiveShadow = true; F.add(head);
  const face = new THREE.Mesh(hg.clone().scale(1.006, 1.006, 1.006), new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.6, alphaTest: 0.04, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  face.renderOrder = 2; F.add(face); ch.faceMesh = face; ch.faceMat = face.material;
  // eyes
  const eyes = [], lidsU = [], lidsL = [], brows = [];
  const browM = sm(0x2c6a1c, { roughness: 0.6 });
  for (const s of [-1, 1]) {
    const bump = new THREE.Mesh(new THREE.SphereGeometry(0.128, 40, 28), skin); bump.position.set(s * 0.185, 0.2, -0.02); bump.scale.set(1, 0.95, 0.95); bump.castShadow = true; F.add(bump);
    const eg = new THREE.Group(); eg.position.set(s * 0.188, 0.225, 0.045); F.add(eg);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.112, 40, 28), new THREE.MeshStandardMaterial({ map: eyeTex('open'), roughness: 0.25 })); ball.castShadow = true; eg.add(ball); eyes.push({ g: eg, ball });
    const up = new THREE.Mesh(new THREE.SphereGeometry(0.119, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), skin); up.material.side = THREE.DoubleSide; eg.add(up); lidsU.push(up);
    const lo = new THREE.Mesh(new THREE.SphereGeometry(0.118, 40, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), skin); eg.add(lo); lidsL.push(lo);
    const br = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.09, 6, 12), browM); br.position.set(s * 0.188, 0.375, 0.09); br.visible = false; F.add(br); brows.push(br);
  }
  // hoodie: rolled hood collar, drawstrings, hem band, kangaroo pocket
  const hood = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.088, 18, 40), coat); hood.rotation.x = Math.PI / 2 - 0.12; hood.position.set(0, 0.63, -0.02); hood.scale.set(1.05, 0.95, 1); hood.castShadow = true; ch.spine.add(hood);
  const strM = sm(0xfaf7ef); for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.15, 8), strM); st.position.set(s * 0.05, 0.5, 0.168); st.rotation.z = s * 0.06; ch.spine.add(st); const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.025, 4, 8), strM); tip.position.set(s * 0.055, 0.415, 0.17); ch.spine.add(tip); }
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.236, 0.04, 12, 36), ch.o.cuff ? sm(ch.o.cuff) : coat); hem.rotation.x = Math.PI / 2; hem.scale.set(1, 0.74, 1); hem.position.y = -0.05; ch.hips.add(hem);
  const pocket = new THREE.Mesh(RB(0.27, 0.13, 0.03, 0.012), sm(0xeaa520)); pocket.position.set(0, 0.13, 0.162); ch.spine.add(pocket);
  ch.look = [0, 0];
  ch.setFace = (f) => {
    Object.assign(ch.face, f); const e = ch.face.eyes || 'open';
    face.material.map = frogFaceTex(ch.face.mouth || 'flat'); face.material.needsUpdate = true;
    const kind = e === 'wide' ? 'wide' : e === 'dizzy' ? 'dizzy' : 'open';
    let u = -1.62, l = 1.62, sq = 1;
    if (e === 'closed' || e === 'x') { u = 1.58; }
    else if (e === 'squeeze') { u = 1.58; sq = 0.86; }
    else if (e === 'happy') { u = 1.3; l = -0.05; }
    else if (e === 'half') { u = 0.12; }
    else if (e === 'wide') { u = -1.8; l = 1.8; }
    eyes.forEach((E, i) => { E.ball.material.map = eyeTex(kind); E.ball.material.needsUpdate = true; E.ball.rotation.set(-ch.look[1], ch.look[0], 0); lidsU[i].rotation.x = u; lidsL[i].rotation.x = l; E.g.scale.set(1, sq, 1); });
    const b = ch.face.brow; brows.forEach((br, i) => { const s = i ? 1 : -1; br.visible = !!b; br.rotation.set(0, 0, Math.PI / 2 + (b === 'angry' ? s * 0.5 : b === 'worried' ? -s * 0.45 : 0)); br.position.y = b === 'up' ? 0.405 : b === 'angry' ? 0.36 : 0.375; });
  };
  ch.setFace({ eyes: 'open', mouth: 'smile' });
  return ch;
}

// ---------- rifle (slung on the back of a soldier) ----------
export function makeRifle() {
  const g = new THREE.Group(); const wood = sm(0x6a4424, { roughness: 0.7 }), steel = metal(0x2a2c30, 0.45);
  box(g, 0.05, 0.5, 0.06, wood, 0, -0.1, 0, 0.012); cyl(g, 0.016, 0.016, 0.55, steel, 0, 0.42, 0.0, 8); box(g, 0.04, 0.2, 0.08, steel, 0, 0.2, 0.0, 0.01); box(g, 0.03, 0.1, 0.05, steel, 0, 0.12, 0.05, 0.005);
  shadowAll(g); return g;
}

// ---------- wooden hatch: planks + battens, paint sweep (world x < paintX → snow white) ----------
export function makeWoodHatch(PU, clip) {
  const g = new THREE.Group(); const S = 1.16; const plankT = canvasTex(256, 64, (c, w, h) => { const r = rng(3); c.fillStyle = '#9a6634'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.strokeStyle = `rgba(${r() > 0.5 ? '60,34,14' : '190,130,70'},0.35)`; c.lineWidth = 1 + r() * 2; c.beginPath(); const y = r() * h; c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 10, w * 0.6, y + (r() - 0.5) * 10, w, y + (r() - 0.5) * 6); c.stroke(); }
    c.fillStyle = '#3a2410'; c.beginPath(); c.arc(30, h / 2, 4, 0, 7); c.arc(w - 30, h / 2, 4, 0, 7); c.fill(); });
  const mat = new THREE.MeshStandardMaterial({ map: plankT, roughness: 0.8, side: THREE.DoubleSide, clippingPlanes: clip });
  mat.onBeforeCompile = (sh) => { sh.uniforms.paintX = PU.paintX; sh.uniforms.paintOn = PU.paintOn;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float paintX, paintOn;').replace('#include <map_fragment>', `#include <map_fragment>
      float pk = paintOn * (1.0 - smoothstep(paintX - 0.03, paintX + 0.03, vWP.x));
      vec3 snowC = vec3(0.95, 0.97, 1.0) * (0.93 + 0.07 * sin(vWP.x * 41.0 + vWP.z * 37.0) * sin(vWP.z * 23.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, snowC, pk);`); };
  mat.customProgramCacheKey = () => 'woodPaint';
  const n = 5, pw = S / n; for (let i = 0; i < n; i++) { const p = new THREE.Mesh(RB(pw - 0.012, 0.06, S, 0.01), mat); p.position.set(-S / 2 + pw / 2 + i * pw, 0.03, 0); g.add(p); }
  for (const z of [-0.36, 0.36]) { const b = new THREE.Mesh(RB(S - 0.06, 0.04, 0.12, 0.01), mat); b.position.set(0, 0.075, z); g.add(b); }
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 16, Math.PI), mat); hd.position.set(0, 0.095, 0); g.add(hd);
  shadowAll(g); g.userData.mat = mat; return g;
}

// ---------- steel hatch on a hinge (hinge axis along z at the group origin; plate extends to +x) ----------
export function makeSteelHatch(clip) {
  const g = new THREE.Group(); const S = 1.2;
  const plateT = canvasTex(256, 256, (c, w, h) => { const r = rng(5); c.fillStyle = '#8d969f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '30,30,30'},0.05)`; c.fillRect(r() * w, r() * h, 2 + r() * 6, 1); }
    c.strokeStyle = 'rgba(40,44,50,0.5)'; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28); c.lineWidth = 3; c.beginPath(); c.moveTo(24, 24); c.lineTo(w - 24, h - 24); c.moveTo(w - 24, 24); c.lineTo(24, h - 24); c.stroke(); });
  const m = new THREE.MeshStandardMaterial({ map: plateT, metalness: 0.7, roughness: 0.38, side: THREE.DoubleSide, clippingPlanes: clip }); const dark = new THREE.MeshStandardMaterial({ color: 0x4a5058, metalness: 0.7, roughness: 0.4, clippingPlanes: clip });
  const plate = new THREE.Mesh(RB(S, 0.08, S, 0.02), m); plate.position.set(S / 2, 0.04, 0); g.add(plate);
  for (let i = 0; i < 16; i++) { const a = i / 16; const side = Math.floor(a * 4), u = (a * 4) % 1; const x = [u, 1, 1 - u, 0][side] * (S - 0.12) + 0.06, z = [0, u, 1, 1 - u][side] * (S - 0.12) + 0.06 - S / 2;
    const rv = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), dark); rv.position.set(x, 0.08, z); g.add(rv); }
  // hand-wheel on top
  const wh = new THREE.Group(); const tor = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 10, 28), new THREE.MeshStandardMaterial({ color: 0xc8302a, roughness: 0.45, metalness: 0.3, clippingPlanes: clip })); tor.rotation.x = Math.PI / 2; wh.add(tor);
  for (let i = 0; i < 3; i++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 6), dark); sp.rotation.set(Math.PI / 2, 0, i * Math.PI / 3); wh.add(sp); } cyl(wh, 0.04, 0.04, 0.06, dark, 0, -0.02, 0, 10);
  wh.position.set(S / 2, 0.13, 0); g.add(wh);
  // underside handle + hinges
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 8, 14, Math.PI), dark); hd.rotation.set(Math.PI, 0, 0); hd.position.set(S / 2 + 0.25, -0.0, 0.0); g.add(hd);
  for (const z of [-0.38, 0.38]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.18, 12), dark); h.rotation.x = Math.PI / 2; h.position.set(0, 0.04, z); g.add(h); }
  shadowAll(g); g.userData = { wheel: wh, plate, mat: m }; return g;
}

// ---------- artillery shell (nose along +y) ----------
export function makeShell() {
  const g = new THREE.Group(); const body = sm(0x4a5a3a, { roughness: 0.5, metalness: 0.3 });
  cyl(g, 0.07, 0.07, 0.28, body, 0, 0, 0, 14); const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.17, 14), body); nose.position.y = 0.22; g.add(nose);
  cyl(g, 0.074, 0.074, 0.04, metal(0xc89040, 0.3), 0, -0.1, 0, 14); for (let i = 0; i < 4; i++) { const f = box(g, 0.005, 0.09, 0.09, body, 0, -0.17, 0); f.rotation.y = i * Math.PI / 4; }
  shadowAll(g); return g;
}

// ---------- vent pipe: back half of a tube along a polyline (x,y) at z = 0; build(k) reveals it from the start ----------
export function makeHalfPipe(pts, r = 0.12) {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0xb8c0c8, metalness: 0.65, roughness: 0.32, side: THREE.DoubleSide }); const inM = new THREE.MeshStandardMaterial({ color: 0x9aa2aa, metalness: 0.3, roughness: 0.5, side: THREE.BackSide });
  const segs = []; let L = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push({ a, b, l, s0: L }); L += l; }
  for (const sg of segs) { const piv = new THREE.Group(); piv.position.set(sg.a[0], sg.a[1], 0); piv.rotation.z = Math.atan2(sg.b[1] - sg.a[1], sg.b[0] - sg.a[0]) - Math.PI / 2; g.add(piv);
    for (const [mat, rr] of [[m, r], [inM, r * 0.985]]) { const geo = new THREE.CylinderGeometry(rr, rr, sg.l + r, 24, 1, true, Math.PI / 2, Math.PI); geo.translate(0, (sg.l + r) / 2 - r / 2, 0); const c = new THREE.Mesh(geo, mat); c.receiveShadow = true; piv.add(c); }
    sg.piv = piv; }
  const end = pts[pts.length - 1]; const cap = new THREE.Group(); const cone = new THREE.Mesh(new THREE.ConeGeometry(r * 2.1, r * 1.3, 20, 1, true, Math.PI / 2, Math.PI), m); cone.position.y = r * 2.0; cap.add(cone);
  const grill = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.02, r * 1.4, 20, 1, true, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0x3a3e44, metalness: 0.5, roughness: 0.5, side: THREE.DoubleSide, wireframe: true })); grill.position.y = r * 0.9; cap.add(grill);
  cap.position.set(end[0], end[1], 0); g.add(cap);
  shadowAll(g);
  const at = (s) => { s = Math.max(0, Math.min(L, s)); for (const sg of segs) if (s <= sg.s0 + sg.l + 1e-6) { const k = (s - sg.s0) / sg.l; return V3(sg.a[0] + (sg.b[0] - sg.a[0]) * k, sg.a[1] + (sg.b[1] - sg.a[1]) * k, 0); } return V3(end[0], end[1], 0); };
  g.userData = { L, at, build: (k) => { const s = k * L; for (const sg of segs) { const kk = clamp((s - sg.s0) / sg.l); sg.piv.visible = kk > 0.001; sg.piv.scale.y = Math.max(0.001, kk); } cap.visible = k > 0.98; cap.scale.setScalar(Math.max(0.001, (k - 0.98) / 0.02)); } };
  return g;
}

// ---------- snow drift (lumpy dome, full) + flat section cap with a slot for the pipe ----------
export function makeDrift(rx, ry, rz, snowMat, capMat, slot, clip) {
  const geo = new THREE.SphereGeometry(1, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const d = 1 + 0.06 * Math.sin(x * 5 + 1) * Math.sin(z * 4 + 2) + 0.03 * Math.sin(x * 13 + z * 9); const tail = 1 + 0.35 * Math.max(0, x) * (1 - y); p.setXYZ(i, x * rx * d * tail, Math.pow(Math.max(y, 0), 0.8) * ry * d - 0.04, z * rz * d); }
  geo.computeVertexNormals(); const mat = snowMat.clone(); mat.clippingPlanes = clip; mat.side = THREE.DoubleSide;
  const dome = new THREE.Mesh(geo, mat); dome.castShadow = true; dome.receiveShadow = true;
  // section cap: the dome's profile at z = 0
  const sh = new THREE.Shape(); const N = 48; for (let i = 0; i <= N; i++) { const a = Math.PI * i / N; const x = Math.cos(a), y = Math.sin(a); const d = 1 + 0.06 * Math.sin(x * 5 + 1) * Math.sin(2) + 0.03 * Math.sin(x * 13); const tail = 1 + 0.35 * Math.max(0, x) * (1 - y); const px = x * rx * d * tail, py = Math.pow(y, 0.8) * ry * d - 0.04; i ? sh.lineTo(px, py) : sh.moveTo(px, py); }
  const hole = new THREE.Path(); hole.moveTo(slot[0], -0.05); hole.lineTo(slot[1], -0.05); hole.lineTo(slot[1], slot[2]); hole.lineTo(slot[0], slot[2]); hole.closePath(); sh.holes.push(hole);
  const cg = new THREE.ShapeGeometry(sh, 24); const cp = cg.attributes.position; const cols = new Float32Array(cp.count * 3); for (let i = 0; i < cp.count; i++) { const k = clamp(1 - cp.getY(i) / ry); const c = new THREE.Color(0xeaf2ff).lerp(new THREE.Color(0xa8c0e4), k * 0.8); cols.set([c.r, c.g, c.b], i * 3); } cg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const uv = cg.attributes.uv; for (let i = 0; i < cp.count; i++) uv.setXY(i, cp.getX(i) / 2.4, cp.getY(i) / 2.4);
  const cap = new THREE.Mesh(cg, capMat); cap.position.z = 0.003; cap.receiveShadow = true;
  const g = new THREE.Group(); g.add(dome); g.add(cap); g.userData = { dome, cap }; return g;
}

// ---------- tundra props ----------
export function makeShrub(seed) { // dry dwarf shrub poking out of the snow
  const g = new THREE.Group(); const r = rng(seed); const m = sm(0x5a3a26, { roughness: 0.9 });
  for (let i = 0; i < 7; i++) { const h = 0.25 + r() * 0.35; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.014, h, 5), m); st.geometry.translate(0, h / 2, 0); st.rotation.set((r() - 0.5) * 1.1, r() * 3, (r() - 0.5) * 1.1); g.add(st); }
  shadowAll(g); return g;
}
export function makeMatch() { const g = new THREE.Group(); cyl(g, 0.006, 0.006, 0.1, sm(0xe8c890), 0, -0.03, 0, 6); const h = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), sm(0xc8302a)); h.position.y = 0.025; g.add(h); return g; }
