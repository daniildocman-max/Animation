// Набор людей в стиле мобильных инди-игр: генератор Person (мужчина/женщина/ребёнок/пожилой, разная одежда, причёски, головные уборы)
// и готовые пресеты PEOPLE. Та же иерархия и pose()/setFace(), что у Char3D/LowPolyMan → работают walkPose, mixPose и все позы историй.
//   import { makePerson, PEOPLE } from '../people.js';
//   const p = makePerson('girl'); scene.add(p.group); p.pose(walkPose(ph)); p.setFace({ mouth: 'smile' });
//   const custom = new Person({ sex: 'f', top: { kind: 'hoodie', color: '#3a7ad8' }, bottom: { kind: 'skirt', color: '#222' } });
import * as THREE from 'three';
import { rng } from './lib.js';
import { loft, canvas, noise, shade, skinTex, tankTex, denimTex, shoeTex, laceTex, faceTex } from './lowpoly_man.js';

// ---------------- textures ----------------
const fabric = (g, w, h, base, seed, knit = true) => { g.fillStyle = base; g.fillRect(0, 0, w, h); if (knit) { g.strokeStyle = 'rgba(0,0,0,0.05)'; g.lineWidth = 2; for (let x = 0; x < w; x += 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } }
  noise(g, w, h, Math.round(w * h / 60), ['#000', '#fff'], 0.02, 0.06, 1, 3, seed);
  const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0.06)'); gr.addColorStop(0.25, 'rgba(0,0,0,0.08)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.16)'); gr.addColorStop(0.75, 'rgba(0,0,0,0.08)'); gr.addColorStop(1, 'rgba(255,255,255,0.06)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
const folds = (g, w, h, seed, n = 20, y0 = 0.3) => { const r = rng(seed); for (let i = 0; i < n; i++) { g.strokeStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`; g.lineWidth = 5 + r() * 9; const x = r() * w, y = h * (y0 + r() * (1 - y0)); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 30, y - 18, x + 60 + r() * 60, y + (r() - 0.5) * 28); g.stroke(); } };
const wrap = (g, w, fn) => { fn(0); fn(w); }; // draw something centred on the front seam (u = 0 / 1)

function torsoTex(o) {
  const t = o.top; if (t.kind === 'tank') return tankTex(o.skin, t.color);
  return canvas(1024, 512, (g, w, h) => {
    fabric(g, w, h, t.color, 41); folds(g, w, h, 42, 8, 0.6);
    if (t.print) { g.fillStyle = t.print; wrap(g, w, (x) => { g.beginPath(); g.arc(x, h * 0.42, 52, 0, 7); g.fill(); g.fillStyle = shade(t.print, 0.6); g.fillRect(x - 40, h * 0.42 - 8, 80, 16); g.fillStyle = t.print; }); }
    if (t.stripes) { g.fillStyle = '#d8dcd8'; for (const y of [0.45, 0.62]) g.fillRect(0, h * y, w, 22); g.fillStyle = 'rgba(255,255,255,0.5)'; for (const y of [0.45, 0.62]) g.fillRect(0, h * y + 4, w, 4); }
    if (t.kind === 'hoodie') { g.fillStyle = shade(t.color, 0.82); wrap(g, w, (x) => { g.beginPath(); g.moveTo(x - 110, h * 0.95); g.lineTo(x - 80, h * 0.62); g.lineTo(x + 80, h * 0.62); g.lineTo(x + 110, h * 0.95); g.closePath(); g.fill(); });
      g.strokeStyle = '#eee'; g.lineWidth = 5; wrap(g, w, (x) => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 22, h * 0.06); g.lineTo(x + s * 26, h * 0.3); g.stroke(); } }); }
    if (t.kind === 'shirt' || t.kind === 'polo') { const L = t.kind === 'polo' ? 0.3 : 1; g.strokeStyle = shade(t.color, 0.7); g.lineWidth = 3; wrap(g, w, (x) => { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h * L); g.stroke(); g.fillStyle = shade(t.color, 0.55); for (let y = 0.08; y < L; y += 0.14) { g.beginPath(); g.arc(x + 8, h * y, 5, 0, 7); g.fill(); } }); }
    if (t.tie) { g.fillStyle = t.tie; wrap(g, w, (x) => { g.beginPath(); g.moveTo(x - 12, h * 0.04); g.lineTo(x + 12, h * 0.04); g.lineTo(x + 20, h * 0.7); g.lineTo(x, h * 0.78); g.lineTo(x - 20, h * 0.7); g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - 1, h * 0.06, 2, h * 0.6); g.fillStyle = t.tie; }); }
    if (t.kind === 'jacket') { g.fillStyle = t.inner || '#e8e8e8'; wrap(g, w, (x) => { g.beginPath(); g.moveTo(x - 60, 0); g.lineTo(x + 60, 0); g.lineTo(x + 30, h); g.lineTo(x - 30, h); g.closePath(); g.fill(); }); g.strokeStyle = '#999'; g.lineWidth = 4; wrap(g, w, (x) => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 60, 0); g.lineTo(x + s * 30, h); g.stroke(); } }); }
    if (t.badge) { g.fillStyle = t.badge; g.beginPath(); g.moveTo(w * 0.09, h * 0.25); g.lineTo(w * 0.12, h * 0.25); g.lineTo(w * 0.12, h * 0.36); g.lineTo(w * 0.105, h * 0.4); g.lineTo(w * 0.09, h * 0.36); g.closePath(); g.fill(); }
    // crew neckline / collar at the very top (skin shows through the neck hole of the mesh anyway)
    g.fillStyle = shade(t.color, 0.75); g.fillRect(0, 0, w, 10);
    if (t.kind === 'shirt' || t.kind === 'polo') { g.fillStyle = shade(t.color, 1.05); wrap(g, w, (x) => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, h * 0.02); g.lineTo(x + s * 70, 0); g.lineTo(x + s * 60, h * 0.1); g.closePath(); g.fill(); } }); }
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, h - 14, w, 14); // hem shadow
  });
}
// limb texture: cloth covers v in [c0, c1] (v: 0 bottom .. 1 top); rest is skin
function limbTex(skin, cloth, c0, c1, { cuff = null, sock = null, seed = 5, denim = false } = {}) {
  const base = cloth && denim ? denimTex(cloth, { seed, hem: c0 > 0.001 }).image : null;
  return canvas(256, 256, (g, w, h) => { const st = skinTex(skin, seed).image; g.drawImage(st, 0, 0, w, h);
    if (cloth) { const y0 = (1 - c1) * h, y1 = (1 - c0) * h; g.save(); g.beginPath(); g.rect(0, y0, w, y1 - y0); g.clip(); if (base) g.drawImage(base, 0, 0, w, h); else fabric(g, w, h, cloth, seed); g.restore();
      if (c0 > 0.001) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y1 - 6, w, 6); } if (cuff) { g.fillStyle = cuff; g.fillRect(0, y1 - 22, w, 22); } }
    if (sock) { g.fillStyle = sock; g.fillRect(0, h * 0.82, w, h * 0.18); g.fillStyle = 'rgba(0,0,0,0.15)'; for (let x = 0; x < w; x += 5) g.fillRect(x, h * 0.82, 2, h * 0.18); } });
}
function plainPantsTex(color, belt = true, seed = 7) { return canvas(512, 512, (g, w, h) => { fabric(g, w, h, color, seed, false); for (const u of [0.25, 0.75]) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(u * w - 2, 0, 4, h); }
  wrap(g, w, (x) => { g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x - 1, 0, 2, h * 0.7); });
  if (belt) { g.fillStyle = '#1e1a18'; g.fillRect(0, 0, w, h * 0.14); wrap(g, w, (x) => { g.fillStyle = '#b8b4a8'; g.fillRect(x - 16, 5, 32, h * 0.14 - 10); g.fillStyle = '#1e1a18'; g.fillRect(x - 10, 11, 20, h * 0.14 - 22); }); } }); }
function hairTex(col, seed) { return canvas(256, 256, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); const r = rng(seed); for (let i = 0; i < 700; i++) { g.strokeStyle = r() < 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.12)'; g.lineWidth = 1 + r() * 2; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y + 14 + r() * 24); g.stroke(); } }); }

// ---------------- Person ----------------
export class Person {
  constructor(o = {}) {
    const F = o.sex === 'f';
    o = this.o = { sex: 'm', height: F ? 1.68 : 1.8, build: 1, skin: '#c8906a', hair: '#2a1a12', hairStyle: F ? 'long' : 'short', iris: '#4a2e1a', lips: F ? '#a8505a' : '#7a4a3a',
      stubble: null, top: { kind: 'tee', color: '#d84a3a' }, bottom: { kind: 'jeans', color: '#3d6296' }, shoes: { color: '#e8e6e0', stripe: '#3a3a3a', sole: '#f2f0ea' }, hat: null, glasses: null, child: false, old: false, ...o };
    o.fem = F; o.bald = o.hairStyle === 'bald';
    const M = (map, extra = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.85, flatShading: true, ...extra });
    const flat = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true, ...extra });
    const add = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const t = o.top, b = o.bottom, W = o.build * (F ? 0.88 : 1);
    const longSleeve = ['hoodie', 'shirt', 'jacket'].includes(t.kind) && !t.short, sleeve = t.kind === 'tank' ? 0 : longSleeve ? 1 : 0.55;
    const skinM = M(skinTex(o.skin, 2));
    const upperM = M(limbTex(o.skin, sleeve ? t.color : null, 1 - Math.min(1, sleeve * 1.3) + 0.0001, 1, { seed: 3 }));
    const foreM = M(limbTex(o.skin, longSleeve ? t.color : null, 0.0001, 1, { cuff: longSleeve ? shade(t.color, 0.8) : null, seed: 4 }));
    const torsoM = M(torsoTex(o));
    const jeans = b.kind === 'jeans', shorts = b.kind === 'shorts', skirt = b.kind === 'skirt';
    const pelvisM = skirt ? flat(b.color) : M(jeans ? denimTex(b.color, { belt: true, pockets: true, seed: 4 }) : plainPantsTex(b.color, !shorts || true));
    const thighM = skirt ? skinM : M(jeans ? denimTex(b.color, { seed: 5 }) : limbTex(o.skin, b.color, shorts ? 0.35 : 0, 1, { seed: 6 }));
    const shinM = skirt || shorts ? M(limbTex(o.skin, null, 0, 1, { sock: b.sock || '#f0f0ec', seed: 8 })) : M(jeans ? denimTex(b.color, { seed: 9, hem: true }) : limbTex(o.skin, b.color, 0, 1, { seed: 9 }));
    const sh = o.shoes; const shoeM = M(shoeTex(sh.color, sh.stripe, sh.sole), { roughness: 0.7 }), laceM = M(laceTex(sh.color)), soleM = flat(sh.sole);
    this.faceState = { eyes: 'open', mouth: 'flat', brow: null }; this.headM = M(faceTex(o, this.faceState), { roughness: 0.75, flatShading: false });

    const root = this.group = new THREE.Group(); const body = this.body = new THREE.Group(); body.scale.setScalar(o.height / (o.child ? 1.62 : 1.91)); root.add(body);
    const HIP = this.HIP = 1.0; this.hips = new THREE.Group(); this.hips.position.y = HIP; body.add(this.hips);
    // pelvis
    const LWp = (F ? 0.88 : 1) * o.build;
    add(loft([{ y: -0.2, rx: 0.185 * W * (F ? 1.08 : 1), rz: 0.112 * LWp, z: -0.01 }, { y: -0.06, rx: 0.188 * W * (F ? 1.1 : 1), rz: 0.125, z: -0.01 }, { y: 0.06, rx: 0.17 * W, rz: 0.118 }, { y: 0.1, rx: 0.165 * W, rz: 0.113 }], 10), pelvisM, this.hips);
    if (skirt) add(loft([{ y: -0.5, rx: 0.3 * W, rz: 0.24 }, { y: -0.2, rx: 0.22 * W, rz: 0.17 }, { y: 0.05, rx: 0.175 * W, rz: 0.12 }], 12, false), flat(b.color, { side: THREE.DoubleSide }), this.hips);
    // torso
    this.spine = new THREE.Group(); this.spine.position.y = 0.08; this.hips.add(this.spine);
    const rings = F ? [{ y: -0.02, rx: 0.14 * W, rz: 0.1 }, { y: 0.14, rx: 0.13 * W, rz: 0.095 }, { y: 0.28, rx: 0.155 * W, rz: 0.13, z: 0.022 }, { y: 0.4, rx: 0.17 * W, rz: 0.11, z: 0.006 }, { y: 0.49, rx: 0.155 * W, rz: 0.09 }, { y: 0.55, rx: 0.07, rz: 0.06 }]
      : [{ y: -0.02, rx: 0.158 * W, rz: 0.11 * o.build }, { y: 0.14, rx: 0.162 * W, rz: 0.115 * o.build, z: (o.build - 1) * 0.1 }, { y: 0.3, rx: 0.198 * W, rz: 0.13, z: 0.012 }, { y: 0.42, rx: 0.214 * W, rz: 0.122, z: 0.004 }, { y: 0.5, rx: 0.19 * W, rz: 0.1 }, { y: 0.56, rx: 0.085, rz: 0.07 }];
    add(loft(rings, 10), torsoM, this.spine);
    if (t.kind === 'hoodie') { const hood = add(new THREE.TorusGeometry(0.1, 0.04, 6, 12, Math.PI * 1.3), flat(shade(t.color, 0.9)), this.spine, 0, 0.53, -0.04); hood.rotation.set(Math.PI / 2 + 0.2, 0, Math.PI * 0.85 + Math.PI / 2); }
    if (t.kind === 'jacket') { const col = add(new THREE.TorusGeometry(0.085, 0.025, 5, 12, Math.PI * 1.4), flat(t.color), this.spine, 0, 0.54, -0.01); col.rotation.set(Math.PI / 2, 0, Math.PI * 0.8 + Math.PI / 2); }
    add(loft([{ y: 0.48, rx: F ? 0.058 : 0.074, rz: F ? 0.056 : 0.07 }, { y: 0.6, rx: F ? 0.052 : 0.064, rz: F ? 0.054 : 0.064, z: 0.008 }], 8), skinM, this.spine);
    // head (+ child: bigger head)
    this.head = new THREE.Group(); this.head.position.y = 0.555; this.spine.add(this.head); if (o.child) this.head.scale.setScalar(1.22); else if (F) this.head.scale.setScalar(0.95);
    const hg = new THREE.SphereGeometry(1, 12, 9); { const p = hg.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const jaw = y < -0.1 ? 1 - Math.min(1, (-0.1 - y) * 0.9) * (F || o.child ? 0.5 : 0.4) : 1; x *= 0.083 * jaw; z *= 0.103; y *= 0.122;
        if (y < -0.08 && z > 0) z *= 1.04; if (Math.abs(x) < 0.01 && z > 0.08 && y > -0.045 && y < 0.02) z += (F || o.child ? 0.014 : 0.022) * (1 - Math.abs(y + 0.012) / 0.035);
        if (z > 0.06 && y > 0.0 && y < 0.04 && Math.abs(x) > 0.02 && Math.abs(x) < 0.06) z -= 0.008; if (y > 0.05 && z < 0) z *= 1.05; p.setXYZ(i, x, y, z); } hg.computeVertexNormals(); }
    this.skull = add(hg, this.headM, this.head, 0, 0.12, 0.012);
    for (const s of [-1, 1]) { const e = add(new THREE.BoxGeometry(0.012, 0.048, 0.03), skinM, this.head, s * 0.079, 0.115, -0.005); e.rotation.set(0, s * 0.35, s * 0.08); }
    // hair meshes
    const hm = M(hairTex(o.hair, 3), { roughness: 0.95 }); const hs = o.hairStyle; this.hair = new THREE.Group(); this.head.add(this.hair);
    if (hs !== 'bald') { const big = hs === 'curly' ? 1.12 : hs === 'short' || hs === 'fade' ? 1.0 : 1.04; const hc = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI * (hs === 'short' || hs === 'fade' ? 0.33 : 0.42)); hc.scale(0.0865 * big, 0.127 * big, 0.107 * big);
      if (hs === 'curly') { const p = hc.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.08 * Math.sin(i * 2.7); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } }
      const cap = add(hc, hm, this.hair, 0, 0.125, hs === 'long' || hs === 'ponytail' || hs === 'bun' ? -0.004 : 0.005); cap.rotation.x = hs === 'short' || hs === 'fade' ? -0.12 : -0.32; }
    if (hs === 'long') { const back = add(loft([{ y: -0.2, rx: 0.1, rz: 0.03, z: -0.06 }, { y: -0.05, rx: 0.095, rz: 0.06, z: -0.045 }, { y: 0.1, rx: 0.092, rz: 0.09, z: -0.01 }], 10), hm, this.hair, 0, 0.12, -0.02);
      for (const s of [-1, 1]) { const st = add(new THREE.BoxGeometry(0.03, 0.2, 0.07), hm, this.hair, s * 0.083, 0.06, 0.0); st.rotation.z = s * 0.06; } this.longHair = back; }
    if (hs === 'ponytail') { const pt = add(loft([{ y: -0.24, rx: 0.012, rz: 0.012 }, { y: -0.1, rx: 0.034, rz: 0.03 }, { y: 0, rx: 0.026, rz: 0.024 }], 7), hm, this.hair, 0, 0.2, -0.1); pt.rotation.x = 0.35; add(new THREE.TorusGeometry(0.02, 0.006, 5, 10), flat('#d83a6a'), this.hair, 0, 0.2, -0.105).rotation.x = Math.PI / 2 + 0.35; }
    if (hs === 'bun') add(new THREE.IcosahedronGeometry(0.045, 1), hm, this.hair, 0, 0.235, -0.06);
    if (o.old && hs === 'bald') for (const s of [-1, 1]) { const sd = add(new THREE.BoxGeometry(0.016, 0.05, 0.1), hm, this.hair, s * 0.082, 0.13, -0.025); sd.rotation.y = s * 0.15; }
    // hats
    const hatM = flat(o.hatColor || '#c8302a');
    if (o.hat === 'cap') { const d = add(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), hatM, this.head, 0, 0.165, 0.0); d.scale.set(0.093, 0.085, 0.113); const br = add(new THREE.BoxGeometry(0.15, 0.012, 0.09), hatM, this.head, 0, 0.17, o.capBack ? -0.14 : 0.14); br.rotation.x = o.capBack ? -0.12 : 0.12; }
    if (o.hat === 'beanie') { const d = add(new THREE.SphereGeometry(1, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.55), hatM, this.head, 0, 0.175, 0.003); d.scale.set(0.095, 0.115, 0.115); const bd = add(new THREE.CylinderGeometry(0.097, 0.099, 0.035, 12), flat(shade(o.hatColor || '#c8302a', 0.85)), this.head, 0, 0.19, 0.003); bd.scale.z = 1.18; }
    if (o.hat === 'hardhat') { const d = add(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), hatM, this.head, 0, 0.17, 0.0); d.scale.set(0.1, 0.1, 0.12); const rim = add(new THREE.CylinderGeometry(0.13, 0.13, 0.01, 14), hatM, this.head, 0, 0.17, 0.02); rim.scale.z = 1.15; }
    if (o.hat === 'police') { const d = add(new THREE.CylinderGeometry(0.11, 0.092, 0.06, 12), hatM, this.head, 0, 0.215, -0.005); d.scale.z = 1.15; add(new THREE.CylinderGeometry(0.093, 0.093, 0.03, 12), flat('#111'), this.head, 0, 0.18, 0).scale.z = 1.15; const br = add(new THREE.BoxGeometry(0.13, 0.01, 0.06), flat('#111'), this.head, 0, 0.17, 0.11); br.rotation.x = 0.3; add(new THREE.BoxGeometry(0.03, 0.03, 0.01), flat('#d8b040', { metalness: 0.6 }), this.head, 0, 0.215, 0.125); }
    if (o.hat) this.hair.scale.set(1, 0.85, 1);
    if (o.glasses) { const gm = flat(o.glasses); for (const s of [-1, 1]) { const r = add(new THREE.TorusGeometry(0.019, 0.003, 4, 10), gm, this.head, s * 0.03, 0.125, 0.1); r.scale.y = 0.8; } add(new THREE.BoxGeometry(0.02, 0.004, 0.004), gm, this.head, 0, 0.127, 0.104); for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.004, 0.004, 0.09), gm, this.head, s * 0.05, 0.127, 0.06); }
    // arms
    const AW = F ? 0.82 : o.child ? 0.85 : 1; const SX = F ? 0.188 : 0.222 * W;
    this.arms = []; this.elbows = []; this.hands = []; this.fingers = [];
    for (const s of [-1, 1]) {
      const shg = new THREE.Group(); shg.position.set(s * SX, F ? 0.45 : 0.462, 0); this.spine.add(shg);
      add(new THREE.IcosahedronGeometry(0.06 * AW, 1), sleeve ? upperM : skinM, shg, s * 0.0, -0.008, 0).scale.set(0.95, 0.9, 0.92);
      add(loft([{ y: -0.3, rx: 0.045 * AW, rz: 0.044 * AW }, { y: -0.22, rx: 0.054 * AW, rz: 0.058 * AW, z: 0.006 }, { y: -0.12, rx: 0.064 * AW, rz: 0.07 * AW, z: 0.01 }, { y: -0.03, rx: 0.07 * AW, rz: 0.066 * AW }, { y: 0.02, rx: 0.06 * AW, rz: 0.06 * AW }], 7), upperM, shg);
      const el = new THREE.Group(); el.position.y = -0.295; shg.add(el); add(new THREE.IcosahedronGeometry(0.045 * AW, 1), longSleeve ? foreM : skinM, el);
      add(loft([{ y: -0.265, rx: 0.031 * AW, rz: 0.026 * AW }, { y: -0.14, rx: 0.041 * AW, rz: 0.036 * AW }, { y: -0.06, rx: 0.052 * AW, rz: 0.047 * AW }, { y: 0.0, rx: 0.046 * AW, rz: 0.044 * AW }], 7), foreM, el);
      const hd = new THREE.Group(); hd.position.y = -0.265; el.add(hd); const HS = F ? 0.88 : 1;
      add(loft([{ y: -0.085 * HS, rx: 0.04 * HS, rz: 0.014 }, { y: 0, rx: 0.03 * HS, rz: 0.02 }], 6), skinM, hd);
      const fing = new THREE.Group(); fing.position.set(0, -0.08 * HS, 0.002); hd.add(fing); this.fingers.push(fing);
      for (let k = 0; k < 4; k++) { const L = [0.07, 0.078, 0.074, 0.06][k] * HS; const f1 = add(loft([{ y: -L, rx: 0.0075, rz: 0.008 }, { y: 0, rx: 0.0095, rz: 0.01 }], 5), skinM, fing, -s * (-0.026 + k * 0.0175) * HS, 0, 0); f1.rotation.z = s * (k - 1.5) * 0.06; }
      const th = add(loft([{ y: -0.06, rx: 0.011, rz: 0.011 }, { y: 0, rx: 0.016, rz: 0.015 }], 5), skinM, hd, -s * 0.03 * HS, -0.025, 0.012); th.rotation.set(0.35, 0, s * 0.45);
      this.arms.push(shg); this.elbows.push(el); this.hands.push(hd);
    }
    // legs
    const LW = (F ? 0.88 : 1) * (jeans ? 1 : 0.9) * o.build; this.legs = []; this.knees = []; this.feet = [];
    for (const s of [-1, 1]) {
      const thg = new THREE.Group(); thg.position.set(s * 0.095 * (F ? 1.02 : 1), -0.05, 0); this.hips.add(thg);
      add(loft([{ y: -0.44, rx: 0.09 * LW, rz: 0.095 * LW }, { y: -0.25, rx: 0.1 * LW, rz: 0.104 * LW }, { y: -0.05, rx: 0.112 * LW, rz: 0.114 * LW }, { y: 0.04, rx: 0.112 * LW, rz: 0.114 * LW }], 10), thighM, thg);
      const kn = new THREE.Group(); kn.position.y = -0.43; thg.add(kn); add(new THREE.IcosahedronGeometry(0.093 * LW * (skirt || shorts ? 0.78 : 1), 1), skirt || shorts ? skinM : thighM, kn).scale.set(1, 1, 1.05);
      const SL = skirt || shorts ? 0.75 : 1;
      add(loft(!(skirt || shorts) ? [{ y: -0.43, rx: 0.106, rz: 0.115, z: 0.012 }, { y: -0.39, rx: 0.1, rz: 0.104, z: 0.006 }, { y: -0.35, rx: 0.104, rz: 0.108 }, { y: -0.3, rx: 0.097, rz: 0.1 }, { y: -0.1, rx: 0.094, rz: 0.097 }, { y: 0.0, rx: 0.092, rz: 0.095 }].map((r) => ({ ...r, rx: r.rx * LW * (jeans ? 1 : 0.96), rz: r.rz * LW * (jeans ? 1 : 0.96) }))
        : [{ y: -0.43, rx: 0.05 * SL * LW / 0.9 + (SL < 1 ? 0 : 0.03), rz: 0.055 * SL + (SL < 1 ? 0 : 0.03) }, { y: -0.25, rx: 0.068 * SL * LW / 0.9 + (SL < 1 ? 0 : 0.02), rz: 0.075 * SL + (SL < 1 ? 0 : 0.02), z: -0.01 }, { y: 0.0, rx: 0.08 * SL * LW / 0.9 + (SL < 1 ? 0 : 0.02), rz: 0.082 * SL + (SL < 1 ? 0 : 0.02) }], 10), shinM, kn);
      const ft = new THREE.Group(); ft.position.y = -0.42; kn.add(ft); const FS = F ? 0.88 : 1;
      const shoe = add(loft([{ y: -0.085, rx: 0.058 * FS, rz: 0.06 }, { y: 0.05, rx: 0.058 * FS, rz: 0.058 }, { y: 0.15, rx: 0.052 * FS, rz: 0.04 }, { y: 0.2, rx: 0.034 * FS, rz: 0.026 }], 8), shoeM, ft, 0, -0.035, 0.05); shoe.rotation.x = Math.PI / 2;
      add(new THREE.BoxGeometry(0.05 * FS, 0.004, 0.12), laceM, ft, 0, -0.002, 0.075).rotation.x = 0.28;
      add(new THREE.BoxGeometry(0.12 * FS, 0.028, 0.3), soleM, ft, 0, -0.086, 0.058);
      this.legs.push(thg); this.knees.push(kn); this.feet.push(ft);
    }
    this.pose({});
  }
  setFace(f) { const n = { ...this.faceState, ...f }; if (JSON.stringify(n) === JSON.stringify(this.faceState)) return; this.faceState = n; const old = this.headM.map; this.headM.map = faceTex(this.o, n); this.headM.needsUpdate = true; old.dispose(); }
  pose(p) {
    const d = { armR: [0, 0.08, 0], armL: [0, 0.08, 0], elbowR: 0.12, elbowL: 0.12, legR: [0, 0.02], legL: [0, 0.02], kneeR: 0, kneeL: 0, footR: 0, footL: 0, spine: [0, 0, 0], head: [0, 0, 0], hipY: 0, grip: 0, ...p };
    const A = [d.armR, d.armL], E = [d.elbowR, d.elbowL], L = [d.legR, d.legL], K = [d.kneeR, d.kneeL], Fo = [d.footR, d.footL];
    for (let i = 0; i < 2; i++) { const s = i === 0 ? -1 : 1;
      this.arms[i].rotation.set(-A[i][0], A[i][2] || 0, s * A[i][1], 'ZXY'); this.elbows[i].rotation.set(-E[i], 0, 0);
      this.legs[i].rotation.set(-L[i][0], 0, s * (L[i][1] || 0), 'ZXY'); this.knees[i].rotation.set(K[i], 0, 0); this.feet[i].rotation.set(-Fo[i], 0, 0);
      this.fingers[i].rotation.x = 0.25 + (d.grip || 0) * 1.3; }
    this.spine.rotation.set(d.spine[0], d.spine[1], d.spine[2]); this.head.rotation.set(d.head[0], d.head[1], d.head[2]);
    this.hips.position.y = this.HIP + d.hipY;
  }
}

// ---------------- presets ----------------
export const PEOPLE = {
  guy: { name: 'Парень', skin: '#c8906a', hair: '#2a1a12', hairStyle: 'short', top: { kind: 'tee', color: '#d8443a', print: '#f2d23a' }, bottom: { kind: 'jeans', color: '#3d6296' }, shoes: { color: '#ecebe6', stripe: '#2a2a2a', sole: '#f4f2ee' } },
  girl: { name: 'Девушка', sex: 'f', skin: '#e8b898', hair: '#d8b060', hairStyle: 'ponytail', top: { kind: 'tee', color: '#f08cb0' }, bottom: { kind: 'jeans', color: '#6a8cc0' }, shoes: { color: '#f4f2ee', stripe: '#f08cb0', sole: '#ffffff' } },
  businessman: { name: 'Бизнесмен', skin: '#e0b090', hair: '#3a2a20', hairStyle: 'short', glasses: '#202020', top: { kind: 'shirt', color: '#eef0f4', tie: '#2a3a7a' }, bottom: { kind: 'trousers', color: '#3a3c44' }, shoes: { color: '#1e1a18', stripe: '#1e1a18', sole: '#2a2420' } },
  grandma: { name: 'Бабушка', sex: 'f', old: true, skin: '#e8c0a0', hair: '#d8d4d0', brow: '#a8a4a0', hairStyle: 'bun', glasses: '#6a4a2a', build: 1.12, top: { kind: 'jacket', color: '#8a6aa8', inner: '#e8e0d0' }, bottom: { kind: 'skirt', color: '#4a3a5a', sock: '#c8b8a8' }, shoes: { color: '#4a3020', stripe: '#4a3020', sole: '#2a1a10' } },
  grandpa: { name: 'Дедушка', old: true, skin: '#e0b494', hair: '#c8c4c0', brow: '#b0aca8', hairStyle: 'bald', glasses: '#303030', build: 1.08, top: { kind: 'polo', color: '#c8b890' }, bottom: { kind: 'trousers', color: '#6a5440' }, shoes: { color: '#3a2a1e', stripe: '#3a2a1e', sole: '#1e1610' } },
  worker: { name: 'Рабочий', skin: '#b07850', hair: '#1e1612', hairStyle: 'short', stubble: '#1e1410', hat: 'hardhat', hatColor: '#f2c21f', build: 1.1, top: { kind: 'jacket', color: '#f07a1e', inner: '#4a5058', stripes: true, short: true }, bottom: { kind: 'jeans', color: '#2e4466' }, shoes: { color: '#5a3e22', stripe: '#5a3e22', sole: '#2a1e14' } },
  schoolboy: { name: 'Школьник', child: true, height: 1.35, skin: '#d8a07a', hair: '#5a3a22', hairStyle: 'short', hat: 'cap', hatColor: '#2a7ad8', capBack: true, top: { kind: 'hoodie', color: '#3ab06a' }, bottom: { kind: 'jeans', color: '#4a6a9a' }, shoes: { color: '#ecebe6', stripe: '#d8302a', sole: '#ffffff' } },
  schoolgirl: { name: 'Школьница', sex: 'f', child: true, height: 1.3, skin: '#f0c8a8', hair: '#3a2214', hairStyle: 'long', top: { kind: 'tee', color: '#f4f2ee' }, bottom: { kind: 'skirt', color: '#b8303a', sock: '#ffffff' }, shoes: { color: '#2a2a3a', stripe: '#2a2a3a', sole: '#ffffff' } },
  athlete: { name: 'Спортсменка', sex: 'f', skin: '#8a5a3a', hair: '#1a1210', hairStyle: 'ponytail', top: { kind: 'tank', color: '#2a2a30' }, bottom: { kind: 'shorts', color: '#5a5f6a', sock: '#ffffff' }, shoes: { color: '#c8f03a', stripe: '#2a2a30', sole: '#ffffff' } },
  police: { name: 'Полицейский', skin: '#6e4329', hair: '#141010', hairStyle: 'fade', hat: 'police', hatColor: '#1e2a44', top: { kind: 'shirt', color: '#3a5a8a', badge: '#d8b040' }, bottom: { kind: 'trousers', color: '#1e2a44' }, shoes: { color: '#111111', stripe: '#111111', sole: '#1a1a1a' } },
  hipster: { name: 'Парень в шапке', skin: '#e8c0a0', hair: '#8a4a22', hairStyle: 'short', stubble: '#6a3a1a', hat: 'beanie', hatColor: '#3a3a3a', top: { kind: 'hoodie', color: '#d8a03a' }, bottom: { kind: 'trousers', color: '#5a6a4a' }, shoes: { color: '#ecebe6', stripe: '#3a3a3a', sole: '#f4f2ee' } },
  woman: { name: 'Женщина', sex: 'f', skin: '#c88a64', hair: '#1e120c', hairStyle: 'curly', top: { kind: 'jacket', color: '#2a6a6a', inner: '#f2efe6' }, bottom: { kind: 'trousers', color: '#2a2a30' }, shoes: { color: '#7a2a2a', stripe: '#7a2a2a', sole: '#2a1a14' } },
};
export const makePerson = (key, extra = {}) => new Person({ ...PEOPLE[key], ...extra });
