// Low-poly 3D cartoon character (style: faceted big head, spiky hair, oval eyes, chunky shoes).
// Faces +z. Units ~ metres, total height ~1.9.
import * as THREE from 'three';

import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
// Q: segment multiplier, SM: smooth style (set per character in the constructor, read while building)
let Q = 1, SM = false;
const lp = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: SM ? 0.7 : 0.85, metalness: 0, flatShading: !SM, ...extra });

function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
// tapered low-poly limb from (0,0,0) down to (0,-len,0)
function limbGeo(r0, r1, len, seg = 6) { const g = new THREE.CylinderGeometry(r0, r1, len, seg * Q, 1); g.translate(0, -len / 2, 0); return g; }

// ---------- face texture ----------
const faceCache = new Map();
function faceTex(f, opt) {
  const key = JSON.stringify([f, opt.stubble, opt.mustache, opt.beard, opt.skinDirt, opt.frogFace]);
  if (faceCache.has(key)) return faceCache.get(key);
  const S = 512; const c = document.createElement('canvas'); c.width = S * 2; c.height = S;
  const g = c.getContext('2d');
  // UV: sphere segment covering front; u in [0,1] across, v top->bottom. We draw in a 1024x512 canvas, face centre at (512, 250)
  const cx = S, cy = S * 0.5;
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (opt.skinDirt) { g.fillStyle = 'rgba(90,60,30,0.16)'; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(cx - 230 + ((i * 97) % 460), cy - 120 + ((i * 53) % 300), 9 + (i % 4) * 4, 6 + (i % 3) * 3, i, 0, 7); g.fill(); } }
  if (opt.stubble) { g.fillStyle = 'rgba(60,40,30,0.55)'; for (let i = 0; i < 260; i++) { const a = (i * 2.39996) % (Math.PI); const r = 60 + ((i * 37) % 120); const x = cx + Math.cos(a) * r * 1.25, y = cy + 95 + Math.sin(a) * r * 0.55; g.fillRect(x, y, 4, 4); } }
  if (opt.beard) { g.fillStyle = opt.beard; g.beginPath(); g.moveTo(cx - 180, cy + 60); g.quadraticCurveTo(cx - 170, cy + 250, cx, cy + 250); g.quadraticCurveTo(cx + 170, cy + 250, cx + 180, cy + 60); g.quadraticCurveTo(cx, cy + 150, cx - 180, cy + 60); g.fill(); }
  const ex = 128, ey = cy - 12; // eye offsets
  const eyeH = f.eyes === 'wide' ? 118 : 100, eyeW = f.eyes === 'wide' ? 56 : 46;
  g.fillStyle = '#141010'; g.strokeStyle = '#141010';
  if (!opt.frogFace) for (const s of [-1, 1]) {
    const x = cx + s * ex;
    switch (f.eyes) {
      case 'closed': g.lineWidth = 17; g.beginPath(); g.moveTo(x - 44, ey + 10); g.quadraticCurveTo(x, ey + 34, x + 44, ey + 10); g.stroke(); break;
      case 'x': g.lineWidth = 18; g.beginPath(); g.moveTo(x - 38, ey - 36); g.lineTo(x + 38, ey + 36); g.moveTo(x + 38, ey - 36); g.lineTo(x - 38, ey + 36); g.stroke(); break;
      case 'squeeze': g.lineWidth = 18; g.beginPath(); g.moveTo(x - s * 42, ey - 34); g.lineTo(x + s * 34, ey); g.lineTo(x - s * 42, ey + 34); g.stroke(); break;
      case 'happy': g.lineWidth = 18; g.beginPath(); g.moveTo(x - 42, ey + 18); g.quadraticCurveTo(x, ey - 44, x + 42, ey + 18); g.stroke(); break;
      case 'dizzy': g.lineWidth = 9; g.beginPath(); for (let k = 0; k < 40; k++) { const a = k * 0.45, r = 3 + k * 0.85; const px = x + Math.cos(a) * r, py = ey + Math.sin(a) * r; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); break;
      case 'half': g.beginPath(); g.ellipse(x, ey + 10, eyeW, eyeH * 0.5, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = opt.skin; g.fillRect(x - 50, ey - 60, 100, 60); g.fillStyle = '#141010'; g.lineWidth = 10; g.beginPath(); g.moveTo(x - 40, ey + 2); g.lineTo(x + 40, ey + 2); g.stroke(); break;
      default: { g.beginPath(); g.ellipse(x, ey, eyeW, eyeH * 0.5, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x - 13, ey - 24, 13, 17, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#141010'; }
    }
  }
  // brows
  g.lineWidth = 15;
  const bw = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  if (!opt.frogFace) for (const s of [-1, 1]) {
    const x = cx + s * ex; const by = ey - eyeH * 0.5 - 34; g.lineWidth = 18;
    if (f.brow === 'angry') bw(x - s * 40, by - 14, x + s * 30, by + 18);
    else if (f.brow === 'worried') bw(x - s * 40, by + 14, x + s * 34, by - 12);
    else if (f.brow === 'up') bw(x - 36, by - 16, x + 36, by - 16);
    else if (f.brow === 'flat') bw(x - 36, by + 4, x + 36, by + 4);
  }
  if (opt.mustache) { g.fillStyle = opt.mustache; g.beginPath(); g.ellipse(cx - 46, cy + 92, 58, 22, 0.25, 0, 7); g.ellipse(cx + 46, cy + 92, 58, 22, -0.25, 0, 7); g.fill(); }
  // frog face (option frogFace): eyes are 3D bulbs on top of the head; draw nostrils + blush cheeks
  if (opt.frogFace) { g.fillStyle = '#1a2a12'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 26, cy + 40, 9, 7, 0, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(255,120,140,0.75)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 200, cy + 112, 46, 20, 0, 0, 7); g.fill(); } }
  // mouth
  const my = cy + (opt.frogFace ? 100 : 132); const MS = opt.frogFace ? 2.2 : 1.35; g.save(); g.translate(cx, my); g.scale(MS, MS); g.translate(-cx, -my); g.fillStyle = '#141010'; g.lineWidth = 12;
  const openMouth = (w, h, tongue = true) => {
    g.fillStyle = '#5a1414'; g.beginPath(); g.ellipse(cx, my, w, h, 0, 0, Math.PI * 2); g.fill();
    if (tongue) { g.save(); g.clip(); g.fillStyle = '#e0605a'; g.beginPath(); g.ellipse(cx, my + h * 0.8, w * 0.7, h * 0.55, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
    g.lineWidth = 9; g.strokeStyle = '#141010'; g.beginPath(); g.ellipse(cx, my, w, h, 0, 0, Math.PI * 2); g.stroke();
  };
  switch (f.mouth) {
    case 'smile': g.beginPath(); g.moveTo(cx - 50, my - 6); g.quadraticCurveTo(cx, my + 40, cx + 50, my - 6); g.stroke(); break;
    case 'grin': g.fillStyle = '#5a1414'; g.beginPath(); g.moveTo(cx - 62, my - 14); g.quadraticCurveTo(cx, my + 80, cx + 62, my - 14); g.closePath(); g.fill(); g.save(); g.clip(); g.fillStyle = '#e0605a'; g.beginPath(); g.ellipse(cx, my + 44, 36, 22, 0, 0, 7); g.fill(); g.restore(); g.lineWidth = 9; g.beginPath(); g.moveTo(cx - 62, my - 14); g.quadraticCurveTo(cx, my + 80, cx + 62, my - 14); g.closePath(); g.stroke(); break;
    case 'open': openMouth(34, 30); break;
    case 'o': openMouth(20, 26, false); break;
    case 'scream': openMouth(42, 52); break;
    case 'frown': g.beginPath(); g.moveTo(cx - 40, my + 16); g.quadraticCurveTo(cx, my - 18, cx + 40, my + 16); g.stroke(); break;
    case 'wavy': g.beginPath(); g.moveTo(cx - 48, my); for (let k = 1; k <= 8; k++) g.lineTo(cx - 48 + k * 12, my + (k % 2 ? -9 : 9)); g.stroke(); break;
    case 'blow': g.beginPath(); g.ellipse(cx + 8, my, 14, 12, 0, 0, 7); g.stroke(); break;
    default: g.beginPath(); g.moveTo(cx - 34, my); g.lineTo(cx + 34, my); g.stroke();
  }
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  faceCache.set(key, t); return t;
}

// ---------- character ----------
export class Char3D {
  constructor(o = {}) {
    SM = !!o.smooth; Q = SM ? 4 : 1;
    this.o = o = {
      skin: '#f2c49b', hair: '#5a2d22', coat: '#8a5a34', coat2: null, pants: '#3a3430', shoes: '#4a2f1f', sole: '#2a1d14',
      hat: null, hatColor: '#4b4b4f', coatLen: 0.32, skirt: null, patches: [], ...o,
    };
    const M = {
      skin: lp(o.skin), hair: lp(o.hair), coat: lp(o.coat), pants: lp(o.pants), shoes: lp(o.shoes), sole: lp(o.sole), hat: lp(o.hatColor),
      dark: lp('#1d1a18'), white: lp('#e9e4da'),
    };
    this.M = M;
    const root = this.group = new THREE.Group();
    this.hips = new THREE.Group(); this.hips.position.y = 0.98; root.add(this.hips);
    // torso
    this.spine = new THREE.Group(); this.hips.add(this.spine);
    const torso = mesh(new THREE.CylinderGeometry(0.2, 0.235, 0.62, 7 * Q), M.coat, this.spine, 0, 0.33, 0); torso.scale.z = 0.72;
    mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.14, 7 * Q), M.coat, this.hips, 0, 0.02, 0).scale.z = 0.74;
    if (o.coatLen > 0) { // coat skirt (front/back flaps so legs can swing)
      const fl = (z, rx) => { const m = mesh(new THREE.BoxGeometry(0.46, o.coatLen, 0.05), M.coat, this.hips, 0, -o.coatLen / 2 + 0.02, z); m.userData.rx = rx; return m; };
      this.flaps = [fl(0.15, 1), fl(-0.15, -1)];
      this.flaps.forEach((f) => { f.geometry.translate(0, -o.coatLen / 2 + 0.02, 0); f.position.y = 0; });
    }
    if (o.skirt) { this.skirt = mesh(new THREE.CylinderGeometry(0.22, 0.42, 0.95, 8 * Q, 1), lp(o.skirt), this.hips, 0, -0.42, 0); }
    // lapels / scarf
    if (o.scarf) { const sc = mesh(new THREE.TorusGeometry(0.15, 0.06, 5 * Q, 8 * Q), lp(o.scarf), this.spine, 0, 0.62, 0); sc.rotation.x = Math.PI / 2; sc.scale.set(1, 0.8, 1); }
    if (o.buttons) for (let i = 0; i < 3; i++) mesh(new THREE.IcosahedronGeometry(0.022, 0 + (SM ? 3 : 0)), lp(o.buttons), this.spine, 0, 0.5 - i * 0.14, 0.17);
    for (const p of o.patches) { const m = mesh(new THREE.BoxGeometry(p[2], p[3], 0.02), lp(p[4]), this.spine, p[0], p[1], 0.165); m.rotation.z = p[5] || 0; }
    // neck + head
    mesh(limbGeo(0.07, 0.08, 0.12, 6), M.skin, this.spine, 0, 0.72, 0).rotation.x = Math.PI;
    this.head = new THREE.Group(); this.head.position.y = 0.7; this.spine.add(this.head);
    const hg = new THREE.IcosahedronGeometry(0.3, 2 + (SM ? 3 : 0)); hg.scale(1, 1.07, 0.96);
    this.skull = mesh(hg, M.skin, this.head, 0, 0.3, 0);
    // face decal: front sphere segment
    const fg = new THREE.SphereGeometry(0.305, 24 * Q, 16 * Q, Math.PI, Math.PI, Math.PI * 0.12, Math.PI * 0.76); fg.scale(1, 1.07, 0.96);
    this.faceMat = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.9, alphaTest: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.faceMesh = new THREE.Mesh(fg, this.faceMat); this.faceMesh.position.y = 0.3; this.faceMesh.rotation.y = Math.PI; this.faceMesh.renderOrder = 2; this.head.add(this.faceMesh);
    // ears
    for (const s of [-1, 1]) mesh(new THREE.IcosahedronGeometry(0.07, 0 + (SM ? 3 : 0)), M.skin, this.head, s * 0.29, 0.28, -0.02).scale.set(0.5, 1, 0.8);
    // hair: spiky clusters
    const hairG = new THREE.Group(); hairG.position.y = 0.3; this.head.add(hairG); this.hair = hairG;
    const cap = mesh(new THREE.SphereGeometry(0.325, 9 * Q, 5 * Q, 0, Math.PI * 2, 0, Math.PI * 0.43), M.hair, hairG, 0, 0, -0.01); cap.rotation.x = -0.5; cap.scale.set(1.04, 1.1, 1.02);
    const spikes = [[0, 0.33, -0.05, 0.13, 0.24, -0.3, 0], [0.14, 0.3, -0.02, 0.11, 0.22, -0.2, -0.7], [-0.14, 0.3, -0.02, 0.11, 0.22, -0.2, 0.7], [0.0, 0.3, 0.1, 0.12, 0.2, 0.5, 0.1], [0.25, 0.16, -0.06, 0.09, 0.2, 0, -1.3], [-0.25, 0.16, -0.06, 0.09, 0.2, 0, 1.3], [0, 0.16, -0.27, 0.13, 0.22, -1.4, 0], [0.17, 0.12, -0.22, 0.1, 0.2, -1.1, -0.8], [-0.17, 0.12, -0.22, 0.1, 0.2, -1.1, 0.8], [0.1, 0.0, -0.28, 0.09, 0.2, -1.9, -0.4], [-0.1, 0.0, -0.28, 0.09, 0.2, -1.9, 0.4]];
    for (const [x, y, z, r, h, rx, rz] of spikes) { const s = mesh(new THREE.ConeGeometry(r, h, 4 * (SM ? 3 : 1)), M.hair, hairG, x, y, z); s.rotation.set(rx, 0.4, rz); }
    for (const [x, rz] of [[-0.15, 0.35], [-0.03, 0.05], [0.1, -0.25], [0.2, -0.6]]) { const s = mesh(new THREE.ConeGeometry(0.07, 0.17, 4 * (SM ? 3 : 1)), M.hair, hairG, x, 0.2, 0.23); s.rotation.set(2.1, 0, rz); }
    // hats
    if (o.hat === 'flatcap') {
      const h = mesh(new THREE.CylinderGeometry(0.33, 0.32, 0.12, 8 * Q), M.hat, this.head, 0, 0.56, -0.02); h.scale.z = 1.05; h.rotation.x = 0.12;
      const b = mesh(new THREE.BoxGeometry(0.34, 0.035, 0.18), M.hat, this.head, 0, 0.5, 0.3); b.rotation.x = 0.25;
      hairG.scale.y = 0.8;
    } else if (o.hat === 'tophat') {
      mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.03, 10 * Q), M.hat, this.head, 0, 0.56, 0);
      mesh(new THREE.CylinderGeometry(0.24, 0.23, 0.42, 10 * Q), M.hat, this.head, 0, 0.78, 0);
      mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.06, 10 * Q), lp('#7a1f2b'), this.head, 0, 0.6, 0);
      hairG.scale.y = 0.7;
    } else if (o.hat === 'bonnet') {
      const h = mesh(new THREE.SphereGeometry(0.36, 9 * Q, 6 * Q, 0, Math.PI * 2, 0, Math.PI * 0.55), M.hat, this.head, 0, 0.32, -0.04); h.rotation.x = -0.35;
      const r = mesh(new THREE.TorusGeometry(0.3, 0.05, 4 * Q, 10 * Q), lp('#f0d3e0'), this.head, 0, 0.38, 0.12); r.rotation.x = -0.25;
      hairG.scale.set(1.05, 0.9, 1);
    } else if (o.hat === 'peaked') {
      mesh(new THREE.CylinderGeometry(0.32, 0.31, 0.16, 9 * Q), M.hat, this.head, 0, 0.56, 0);
      const b = mesh(new THREE.BoxGeometry(0.34, 0.03, 0.17), M.dark, this.head, 0, 0.49, 0.3); b.rotation.x = 0.3;
      mesh(new THREE.BoxGeometry(0.1, 0.06, 0.03), lp('#d8b040', { metalness: 0.6, roughness: 0.4 }), this.head, 0, 0.58, 0.31);
      hairG.scale.y = 0.75;
    }
    if (o.hat === 'helmet') {
      const h = mesh(new THREE.SphereGeometry(0.37, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), M.hat, this.head, 0, 0.42, -0.01); h.scale.set(1, 0.85, 1.02); h.rotation.x = -0.12;
      const rim = mesh(new THREE.CylinderGeometry(0.4, 0.41, 0.035, 12), M.hat, this.head, 0, 0.42, 0.0); rim.rotation.x = -0.12;
      hairG.visible = false;
      for (const [x, rz] of [[-0.15, 0.35], [-0.03, 0.05], [0.1, -0.25]]) { const sp = mesh(new THREE.ConeGeometry(0.06, 0.14, 4 * (SM ? 3 : 1)), M.hair, this.head, x, 0.47, 0.25); sp.rotation.set(2.2, 0, rz); }
    }
    this.hatGroup = null;
    // arms
    this.arms = []; this.elbows = []; this.hands = [];
    for (const s of [-1, 1]) { // s=-1 right (x<0), +1 left
      const sh = new THREE.Group(); sh.position.set(s * 0.25, 0.58, 0); this.spine.add(sh);
      mesh(new THREE.IcosahedronGeometry(0.095, 0 + (SM ? 3 : 0)), M.coat, sh, 0, 0, 0);
      mesh(limbGeo(0.085, 0.075, 0.34, 6), M.coat, sh);
      const el = new THREE.Group(); el.position.y = -0.33; sh.add(el);
      if (SM) mesh(new THREE.SphereGeometry(0.076, 16, 10), M.coat, el);
      mesh(limbGeo(0.075, 0.07, 0.3, 6), M.coat, el);
      mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 6 * Q), o.cuff ? lp(o.cuff) : M.coat, el, 0, -0.28, 0);
      const hd = new THREE.Group(); hd.position.y = -0.33; el.add(hd);
      const fist = mesh(new THREE.BoxGeometry(0.11, 0.13, 0.1), M.skin, hd, 0, -0.04, 0); fist.geometry = new THREE.IcosahedronGeometry(0.075, 0 + (SM ? 3 : 0)); fist.scale.set(1, 1.2, 0.95);
      mesh(new THREE.BoxGeometry(0.035, 0.07, 0.04), M.skin, hd, -s * 0.06, -0.01, 0.03).rotation.z = s * 0.5;
      this.arms.push(sh); this.elbows.push(el); this.hands.push(hd);
    }
    // legs
    this.legs = []; this.knees = []; this.feet = [];
    for (const s of [-1, 1]) {
      const th = new THREE.Group(); th.position.set(s * 0.12, -0.02, 0); this.hips.add(th);
      mesh(limbGeo(0.105, 0.09, 0.47, 6), M.pants, th);
      const kn = new THREE.Group(); kn.position.y = -0.46; th.add(kn);
      if (SM) { mesh(new THREE.SphereGeometry(0.093, 16, 10), M.pants, kn); mesh(new THREE.SphereGeometry(0.104, 16, 10), M.pants, th); }
      mesh(limbGeo(0.09, 0.1, 0.44, 6), M.pants, kn);
      const ft = new THREE.Group(); ft.position.y = -0.44; kn.add(ft);
      const shoe = mesh(SM ? new RoundedBoxGeometry(0.22, 0.15, 0.36, 3, 0.05) : roundedBlock(0.22, 0.15, 0.36), M.shoes, ft, 0, -0.03, 0.06);
      mesh(SM ? new RoundedBoxGeometry(0.235, 0.05, 0.38, 2, 0.02) : new THREE.BoxGeometry(0.235, 0.045, 0.38), M.sole, ft, 0, -0.1, 0.06);
      if (o.shoeStripe) mesh(new THREE.BoxGeometry(0.12, 0.03, 0.06), lp(o.shoeStripe), ft, 0, 0.01, 0.17);
      this.legs.push(th); this.knees.push(kn); this.feet.push(ft);
    }
    if (o.patchLeg) mesh(new THREE.BoxGeometry(0.1, 0.1, 0.02), lp(o.patchLeg), this.knees[0], 0.01, -0.05, 0.095);
    this.face = { eyes: 'open', mouth: 'flat', brow: null };
    this.setFace({});
    this.pose({});
  }
  setFace(f) {
    Object.assign(this.face, f);
    this.faceMat.map = faceTex(this.face, this.o); this.faceMat.needsUpdate = true;
  }
  // pose angles in radians. arms: [fwd, out, twist] ; elbow: bend ; legs: [fwd, out] ; knee: bend ; spine: [fwdLean, twist, side]; head: [nod, turn, tilt]
  pose(p) {
    const d = { armR: [0, 0.08, 0], armL: [0, 0.08, 0], elbowR: 0.15, elbowL: 0.15, legR: [0, 0.02], legL: [0, 0.02], kneeR: 0, kneeL: 0, footR: 0, footL: 0, spine: [0, 0, 0], head: [0, 0, 0], hipY: 0, ...p };
    const A = [d.armR, d.armL], E = [d.elbowR, d.elbowL], L = [d.legR, d.legL], K = [d.kneeR, d.kneeL], F = [d.footR, d.footL];
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      this.arms[i].rotation.set(-A[i][0], A[i][2] || 0, s * A[i][1], 'ZXY');
      this.elbows[i].rotation.set(-E[i], 0, 0);
      this.legs[i].rotation.set(-L[i][0], 0, s * (L[i][1] || 0), 'ZXY');
      this.knees[i].rotation.set(K[i], 0, 0);
      this.feet[i].rotation.set(-F[i] + 0, 0, 0);
    }
    this.spine.rotation.set(d.spine[0], d.spine[1], d.spine[2]);
    this.head.rotation.set(d.head[0], d.head[1], d.head[2]);
    this.hips.position.y = 0.98 + d.hipY;
    if (this.flaps) { const a = Math.max(-L[0][0], -L[1][0], 0), b = Math.max(L[0][0], L[1][0], 0); this.flaps[0].rotation.x = -b * 0.8; this.flaps[1].rotation.x = a * 0.8; }
  }
}
function roundedBlock(w, h, d) { const g = new THREE.BoxGeometry(w, h, d, 1, 1, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); if (z > d * 0.3 && y > 0) p.setY(i, y - h * 0.45); } g.computeVertexNormals(); return g; }

// walk cycle pose; ph in radians (advances PI per step); amp ~0.45 ; run adds lean
export function walkPose(ph, amp = 0.45, run = 0) {
  const s = Math.sin(ph), c = Math.cos(ph);
  const leg = (x) => [Math.sin(x) * amp * (1 + run * 0.5), 0.03];
  const knee = (x) => Math.max(0, -Math.cos(x)) * (0.55 + run * 0.6) + 0.08;
  return {
    legR: leg(ph), legL: leg(ph + Math.PI), kneeR: knee(ph + 0.3), kneeL: knee(ph + Math.PI + 0.3),
    armR: [-s * amp * (0.9 + run), 0.1, 0], armL: [s * amp * (0.9 + run), 0.1, 0], elbowR: 0.35 + run * 0.9, elbowL: 0.35 + run * 0.9,
    spine: [0.04 + run * 0.25, s * 0.06, 0], hipY: -Math.abs(c) * 0.03 - run * 0.06, head: [-run * 0.15, 0, 0],
  };
}
export function mixPose(a, b, k) {
  const o = { ...a };
  for (const key in b) { const va = a[key] ?? (Array.isArray(b[key]) ? b[key].map(() => 0) : 0), vb = b[key]; o[key] = Array.isArray(vb) ? vb.map((v, i) => (va[i] ?? 0) + (v - (va[i] ?? 0)) * k) : va + (vb - va) * k; }
  return o;
}
