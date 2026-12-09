// «Стиль 3»: полу-реалистичный человек-NPC (реальные пропорции, ~1,8 м) — контраст с условным героем.
// Та же схема суставов и тот же pose({...}), что у Char3D (arms/elbows/hands/legs/knees/feet/spine/head/hips),
// поэтому работают walkPose/mixPose из char3d.js. Лицо — рисованная текстура с реалистичными чертами (setFace).
// opts: { skin, hair, hairStyle:'short'|'bald'|'long', jacket, shirt, tie, pants, shoes, beard }
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const M = (color, r = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: 0, ...extra });
function mesh(geo, mat, parent, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; }
function limb(r0, r1, len, seg = 14) { const g = new THREE.CylinderGeometry(r0, r1, len, seg, 1); g.translate(0, -len / 2, 0); return g; }

const faceCache = new Map();
function faceTex(f, o) {
  const key = JSON.stringify([f, o.skin, o.beard]); if (faceCache.has(key)) return faceCache.get(key);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  const cx = 512, ey = 236, ex = 74; g.lineCap = 'round'; g.lineJoin = 'round';
  // soft cheek tint
  for (const s of [-1, 1]) { const gr = g.createRadialGradient(cx + s * 95, 330, 4, cx + s * 95, 330, 70); gr.addColorStop(0, 'rgba(210,110,90,0.18)'); gr.addColorStop(1, 'rgba(210,110,90,0)'); g.fillStyle = gr; g.fillRect(cx + s * 95 - 70, 260, 140, 140); }
  if (o.beard) { g.fillStyle = o.beard; g.globalAlpha = 0.55; for (let i = 0; i < 1400; i++) { const a = Math.random() * Math.PI, r = 70 + Math.random() * 70; g.fillRect(cx + Math.cos(a) * r * 1.4, 350 + Math.sin(a) * r * 0.75, 3, 3); } g.globalAlpha = 1; }
  for (const s of [-1, 1]) {
    const x = cx + s * ex;
    if (f.eyes === 'closed') { g.strokeStyle = '#3a2620'; g.lineWidth = 7; g.beginPath(); g.moveTo(x - 30, ey + 4); g.quadraticCurveTo(x, ey + 16, x + 30, ey + 4); g.stroke(); }
    else { const hgt = f.eyes === 'wide' ? 22 : 15;
      g.fillStyle = '#f6f2ee'; g.beginPath(); g.moveTo(x - 34, ey); g.quadraticCurveTo(x, ey - hgt * 1.6, x + 34, ey); g.quadraticCurveTo(x, ey + hgt * 1.1, x - 34, ey); g.fill();
      g.save(); g.clip(); g.fillStyle = '#5a3d26'; g.beginPath(); g.arc(x + (f.look || 0) * 10, ey - 2, f.eyes === 'wide' ? 15 : 14, 0, 7); g.fill(); g.fillStyle = '#120c08'; g.beginPath(); g.arc(x + (f.look || 0) * 10, ey - 2, 7, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(x - 4 + (f.look || 0) * 10, ey - 7, 3.5, 0, 7); g.fill(); g.restore();
      g.strokeStyle = '#2a1a14'; g.lineWidth = 6; g.beginPath(); g.moveTo(x - 36, ey + 1); g.quadraticCurveTo(x, ey - hgt * 1.65, x + 36, ey + 1); g.stroke();
      g.strokeStyle = 'rgba(120,70,50,0.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 28, ey + 12); g.quadraticCurveTo(x, ey + hgt * 1.25, x + 28, ey + 12); g.stroke(); }
    // brows
    g.strokeStyle = o.hair === '#d8d0c4' ? '#9a948c' : '#2e2018'; g.lineWidth = 11; g.beginPath(); const by = ey - 40 - (f.brow === 'up' ? 14 : 0);
    if (f.brow === 'angry') { g.moveTo(x - s * 42, by - 8); g.lineTo(x + s * 30, by + 10); } else if (f.brow === 'worried') { g.moveTo(x - s * 42, by + 8); g.lineTo(x + s * 32, by - 10); } else { g.moveTo(x - 42, by + 4); g.quadraticCurveTo(x, by - 8, x + 40, by + 2); }
    g.stroke();
  }
  // nose shadow + mouth
  g.strokeStyle = 'rgba(120,60,40,0.35)'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 18, 320); g.quadraticCurveTo(cx, 330, cx + 18, 320); g.stroke();
  const my = 386; g.fillStyle = '#b05a50';
  switch (f.mouth) {
    case 'o': g.fillStyle = '#3a1210'; g.beginPath(); g.ellipse(cx, my, 20, 26, 0, 0, 7); g.fill(); g.strokeStyle = '#a8524a'; g.lineWidth = 7; g.stroke(); break;
    case 'open': g.fillStyle = '#3a1210'; g.beginPath(); g.ellipse(cx, my + 4, 36, 20, 0, 0, 7); g.fill(); g.fillStyle = '#f2ece4'; g.fillRect(cx - 26, my - 14, 52, 9); g.strokeStyle = '#a8524a'; g.lineWidth = 6; g.beginPath(); g.ellipse(cx, my + 4, 36, 20, 0, 0, 7); g.stroke(); break;
    case 'smile': g.strokeStyle = '#8a3c34'; g.lineWidth = 8; g.beginPath(); g.moveTo(cx - 44, my - 6); g.quadraticCurveTo(cx, my + 26, cx + 44, my - 6); g.stroke(); break;
    case 'sip': g.fillStyle = '#9a4a42'; g.beginPath(); g.ellipse(cx, my, 16, 11, 0, 0, 7); g.fill(); break;
    default: g.beginPath(); g.moveTo(cx - 40, my); g.quadraticCurveTo(cx, my - 8, cx + 40, my); g.quadraticCurveTo(cx, my + 14, cx - 40, my); g.fill(); g.strokeStyle = '#7a342e'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - 40, my); g.quadraticCurveTo(cx, my + 3, cx + 40, my); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; faceCache.set(key, t); return t;
}

export class Human3 {
  constructor(o = {}) {
    this.o = o = { skin: '#d9a07c', hair: '#2b2018', hairStyle: 'short', jacket: '#3a4150', shirt: '#eef0f2', tie: '#9a2430', pants: '#353a44', shoes: '#1c1a18', beard: null, ...o };
    const skin = M(o.skin, 0.55), jacket = M(o.jacket, 0.75), pants = M(o.pants, 0.8), shoes = M(o.shoes, 0.35), hairM = M(o.hair, 0.8);
    this.mats = { skin, jacket, pants, shoes, hair: hairM };
    const root = this.group = new THREE.Group();
    this.HIP = 0.97; this.hips = new THREE.Group(); this.hips.position.y = this.HIP; root.add(this.hips);
    const pelvis = mesh(new THREE.SphereGeometry(0.17, 20, 14), pants, this.hips, 0, 0.0, 0); pelvis.scale.set(1.05, 0.62, 0.72);
    this.spine = new THREE.Group(); this.spine.position.y = 0.02; this.hips.add(this.spine);
    // torso: capsule, broad shoulders
    const tg = new THREE.CapsuleGeometry(0.15, 0.3, 8, 20); const torso = mesh(tg, jacket, this.spine, 0, 0.27, 0); torso.scale.set(1.2, 1, 0.68);
    const chest = mesh(new THREE.SphereGeometry(0.17, 20, 14), jacket, this.spine, 0, 0.42, 0); chest.scale.set(1.25, 0.62, 0.7);
    if (o.shirt) { // shirt V + tie (suit)
      const v = new THREE.Shape(); v.moveTo(-0.06, 0); v.lineTo(0.06, 0); v.lineTo(0, -0.2); v.closePath();
      const vm = mesh(new THREE.ShapeGeometry(v), M(o.shirt, 0.6), this.spine, 0, 0.535, 0.107); vm.rotation.x = -0.12;
      if (o.tie) { const tie = new THREE.Shape(); tie.moveTo(-0.018, 0); tie.lineTo(0.018, 0); tie.lineTo(0.026, -0.16); tie.lineTo(0, -0.19); tie.lineTo(-0.026, -0.16); tie.closePath(); const tm = mesh(new THREE.ShapeGeometry(tie), M(o.tie, 0.5), this.spine, 0, 0.53, 0.112); tm.rotation.x = -0.12; }
      for (const s of [-1, 1]) { const lap = mesh(new THREE.BoxGeometry(0.05, 0.22, 0.012), jacket, this.spine, s * 0.055, 0.44, 0.106); lap.rotation.set(-0.1, 0, s * 0.35); }
      for (let i = 0; i < 2; i++) mesh(new THREE.SphereGeometry(0.008, 8, 6), M('#202020', 0.4), this.spine, 0.012, 0.25 - i * 0.08, 0.103);
    }
    // neck + head
    mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.12, 14), skin, this.spine, 0, 0.6, -0.005);
    if (o.shirt) mesh(new THREE.CylinderGeometry(0.066, 0.07, 0.05, 16), M(o.shirt, 0.6), this.spine, 0, 0.565, 0);
    this.head = new THREE.Group(); this.head.position.set(0, 0.64, 0.0); this.spine.add(this.head);
    const sk = new THREE.SphereGeometry(0.1, 28, 20); sk.scale(0.88, 1.12, 1.0); this.skull = mesh(sk, skin, this.head, 0, 0.11, 0);
    const jaw = mesh(new THREE.SphereGeometry(0.07, 20, 14), skin, this.head, 0, 0.055, 0.03); jaw.scale.set(1.0, 0.85, 1.0);
    const nose = mesh(new THREE.ConeGeometry(0.018, 0.05, 10), skin, this.head, 0, 0.1, 0.1); nose.rotation.x = Math.PI / 2 + 0.35; nose.scale.set(1, 1, 0.7);
    for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.022, 12, 10), skin, this.head, s * 0.088, 0.11, -0.005); e.scale.set(0.45, 1, 0.75); }
    // face decal
    const fg = new THREE.SphereGeometry(0.1015, 48, 32, Math.PI, Math.PI, Math.PI * 0.2, Math.PI * 0.62); fg.scale(0.88, 1.12, 1.0);
    this.faceMat = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.6, alphaTest: 0.04, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.faceMesh = new THREE.Mesh(fg, this.faceMat); this.faceMesh.position.y = 0.11; this.faceMesh.rotation.y = Math.PI; this.faceMesh.renderOrder = 2; this.head.add(this.faceMesh);
    // hair
    if (o.hairStyle !== 'bald') { const hg = new THREE.SphereGeometry(0.106, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5); hg.scale(0.9, 1.1, 1.05); const hm = mesh(hg, hairM, this.head, 0, 0.12, -0.008); hm.rotation.x = -0.32;
      const back = mesh(new THREE.SphereGeometry(0.1, 20, 14), hairM, this.head, 0, 0.1, -0.03); back.scale.set(0.9, 1.02, 0.95);
      if (o.hairStyle === 'long') { const lh = mesh(new THREE.CapsuleGeometry(0.085, 0.16, 6, 14), hairM, this.head, 0, 0.0, -0.05); lh.scale.set(1.15, 1, 0.6); } }
    // arms
    this.arms = []; this.elbows = []; this.hands = [];
    for (const s of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(s * 0.2, 0.49, 0); this.spine.add(sh);
      mesh(new THREE.SphereGeometry(0.062, 16, 12), jacket, sh);
      mesh(limb(0.056, 0.047, 0.29), jacket, sh);
      const el = new THREE.Group(); el.position.y = -0.29; sh.add(el); mesh(new THREE.SphereGeometry(0.047, 14, 10), jacket, el);
      mesh(limb(0.046, 0.04, 0.25), jacket, el);
      if (o.shirt) mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.025, 12), M(o.shirt, 0.6), el, 0, -0.255, 0);
      const hd = new THREE.Group(); hd.position.y = -0.27; el.add(hd);
      const palm = mesh(new RoundedBoxGeometry(0.075, 0.09, 0.03, 2, 0.012), skin, hd, 0, -0.035, 0);
      const fing = mesh(new RoundedBoxGeometry(0.07, 0.06, 0.026, 2, 0.011), skin, hd, 0, -0.1, 0.006); fing.rotation.x = 0.35;
      const th = mesh(new THREE.CapsuleGeometry(0.012, 0.035, 4, 8), skin, hd, -s * 0.04, -0.04, 0.018); th.rotation.z = s * 0.6;
      this.arms.push(sh); this.elbows.push(el); this.hands.push(hd);
    }
    // legs
    this.legs = []; this.knees = []; this.feet = [];
    for (const s of [-1, 1]) {
      const th = new THREE.Group(); th.position.set(s * 0.095, -0.02, 0); this.hips.add(th);
      mesh(limb(0.082, 0.062, 0.45), pants, th);
      const kn = new THREE.Group(); kn.position.y = -0.45; th.add(kn); mesh(new THREE.SphereGeometry(0.062, 14, 10), pants, kn);
      mesh(limb(0.06, 0.046, 0.43), pants, kn);
      const ft = new THREE.Group(); ft.position.y = -0.44; kn.add(ft);
      mesh(new RoundedBoxGeometry(0.1, 0.08, 0.27, 3, 0.03), shoes, ft, 0, -0.03, 0.05);
      this.legs.push(th); this.knees.push(kn); this.feet.push(ft);
    }
    this.face = { eyes: 'open', mouth: 'flat', brow: null, look: 0 }; this.setFace({}); this.pose({});
  }
  setFace(f) { Object.assign(this.face, f); this.faceMat.map = faceTex(this.face, this.o); this.faceMat.needsUpdate = true; }
  pose(p) {
    const d = { armR: [0, 0.08, 0], armL: [0, 0.08, 0], elbowR: 0.15, elbowL: 0.15, legR: [0, 0.02], legL: [0, 0.02], kneeR: 0, kneeL: 0, footR: 0, footL: 0, spine: [0, 0, 0], head: [0, 0, 0], hipY: 0, ...p };
    const A = [d.armR, d.armL], E = [d.elbowR, d.elbowL], L = [d.legR, d.legL], K = [d.kneeR, d.kneeL], F = [d.footR, d.footL];
    for (let i = 0; i < 2; i++) { const s = i === 0 ? -1 : 1;
      this.arms[i].rotation.set(-A[i][0], A[i][2] || 0, s * A[i][1], 'ZXY'); this.elbows[i].rotation.set(-E[i], 0, 0);
      this.legs[i].rotation.set(-L[i][0], 0, s * (L[i][1] || 0), 'ZXY'); this.knees[i].rotation.set(K[i], 0, 0); this.feet[i].rotation.set(-F[i], 0, 0); }
    this.spine.rotation.set(d.spine[0], d.spine[1], d.spine[2]); this.head.rotation.set(d.head[0], d.head[1], d.head[2]); this.hips.position.y = this.HIP + d.hipY;
  }
}
