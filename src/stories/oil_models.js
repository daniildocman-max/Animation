// Models for «Нефть на даче»: frog hero (big frog head, eyes on top, hoodie), greenhouse, hand pump, pot still, jerry cans,
// mangal with skewers, fuel dispenser, oak with a hollow, fuel nozzle, oil reservoir, banknotes, crown.
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ================= FROG HERO =================
// frog face texture on a UV sphere: u = 0.25 faces +z, canvas y = θ/π (top → bottom)
const frogCache = new Map();
function frogTex(mouth, skin) {
  const key = mouth; if (frogCache.has(key)) return frogCache.get(key);
  const W = 1024, H = 512; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = skin; g.fillRect(0, 0, W, H);
  // subtle tone variation (lighter belly / darker top)
  { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(0,40,0,0.10)'); gr.addColorStop(0.55, 'rgba(255,255,200,0.0)'); gr.addColorStop(1, 'rgba(255,255,180,0.10)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  const cx = 256; g.lineCap = 'round'; g.lineJoin = 'round';
  const SY = 1.5; // vertical px are physically ~1.5x shorter → stretch features vertically
  // blush
  g.fillStyle = 'rgba(240,120,130,0.9)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 140, 290, 30, 11 * SY * 0.9, 0, 0, 7); g.fill(); }
  // nostrils
  g.fillStyle = '#2a1a10'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 14, 228, 5, 5 * SY, 0, 0, 7); g.fill(); }
  // mouth
  const D = '#3a1f12'; g.strokeStyle = D; g.fillStyle = D; g.lineWidth = 11;
  const my = 262;
  const openM = (w, h, tongue = true) => { g.fillStyle = '#5a1a14'; g.beginPath(); g.ellipse(cx, my + h * 0.5, w, h, 0, 0, 7); g.fill();
    if (tongue) { g.save(); g.clip(); g.fillStyle = '#e8606a'; g.beginPath(); g.ellipse(cx, my + h * 1.25, w * 0.7, h * 0.6, 0, 0, 7); g.fill(); g.restore(); }
    g.lineWidth = 8; g.strokeStyle = D; g.beginPath(); g.ellipse(cx, my + h * 0.5, w, h, 0, 0, 7); g.stroke(); };
  switch (mouth) {
    case 'grin': { g.fillStyle = '#5a1a14'; g.beginPath(); g.moveTo(cx - 80, my - 4); g.quadraticCurveTo(cx, my + 95, cx + 80, my - 4); g.quadraticCurveTo(cx, my + 14, cx - 80, my - 4); g.fill();
      g.save(); g.clip(); g.fillStyle = '#e8606a'; g.beginPath(); g.ellipse(cx, my + 58, 40, 22, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(cx - 60, my - 4, 120, 16); g.restore();
      g.lineWidth = 9; g.beginPath(); g.moveTo(cx - 80, my - 4); g.quadraticCurveTo(cx, my + 95, cx + 80, my - 4); g.quadraticCurveTo(cx, my + 14, cx - 80, my - 4); g.stroke(); break; }
    case 'open': openM(30, 26); break;
    case 'o': openM(17, 22, false); break;
    case 'scream': openM(40, 42); break;
    case 'frown': g.beginPath(); g.moveTo(cx - 60, my + 34); g.quadraticCurveTo(cx, my - 6, cx + 60, my + 34); g.stroke(); break;
    case 'wavy': g.beginPath(); g.moveTo(cx - 64, my + 18); for (let k = 1; k <= 8; k++) g.lineTo(cx - 64 + k * 16, my + 18 + (k % 2 ? -10 : 10)); g.stroke(); break;
    case 'flat': g.beginPath(); g.moveTo(cx - 50, my + 18); g.lineTo(cx + 50, my + 18); g.stroke(); break;
    case 'smirk': g.beginPath(); g.moveTo(cx - 60, my + 20); g.quadraticCurveTo(cx + 10, my + 34, cx + 70, my - 2); g.stroke(); break;
    case 'cough': openM(22, 16, false); break;
    default: // the reference smile: wide thin curve with little hooks at the corners
      g.beginPath(); g.moveTo(cx - 86, my - 6); g.quadraticCurveTo(cx - 80, my + 4, cx - 74, my + 2); g.quadraticCurveTo(cx, my + 58, cx + 74, my + 2); g.quadraticCurveTo(cx + 80, my + 4, cx + 86, my - 6); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; frogCache.set(key, t); return t;
}

export function frogify(ch) {
  const skinHex = ch.o.skin;
  for (const c of ch.head.children) c.visible = false;
  for (const c of ch.spine.children) if (c.isMesh && Math.abs(c.position.y - 0.72) < 1e-3) c.visible = false; // neck
  const F = new THREE.Group(); ch.head.add(F);
  // head: wide ellipsoid, slightly fuller at the bottom
  const hg = new THREE.SphereGeometry(1, 72, 44); { const p = hg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const w = 1 + Math.max(0, -y) * 0.07 - Math.max(0, y) * 0.04; p.setXYZ(i, x * 0.39 * w, y * 0.255, z * 0.31 * w); } hg.computeVertexNormals(); }
  const headMat = new THREE.MeshStandardMaterial({ map: frogTex('smile', skinHex), roughness: 0.55 });
  const head = new THREE.Mesh(hg, headMat); head.position.y = 0.255; head.castShadow = true; head.receiveShadow = true; F.add(head);
  // eyes
  const whiteM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const pupilM = new THREE.MeshPhysicalMaterial({ color: 0x0c0a0a, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.1 });
  const hiM = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyes = [], lids = [], pupils = [];
  for (const s of [-1, 1]) {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.108, 32, 20), ch.M.skin); mound.position.set(s * 0.18, 0.478, 0.035); mound.castShadow = true; F.add(mound);
    const eg = new THREE.Group(); eg.position.set(s * 0.18, 0.505, 0.1); F.add(eg);
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.098, 32, 22), whiteM); ew.castShadow = true; eg.add(ew);
    const look = new THREE.Group(); eg.add(look);
    const pg = new THREE.SphereGeometry(0.0995, 32, 8, 0, Math.PI * 2, 0, 0.6); pg.rotateX(Math.PI / 2);
    const pu = new THREE.Mesh(pg, pupilM); look.add(pu); pupils.push(pu);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), hiM); hl.position.set(-0.024, 0.028, 0.095); look.add(hl);
    const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 6), hiM); hl2.position.set(0.022, -0.024, 0.096); look.add(hl2);
    const lg = new THREE.SphereGeometry(0.103, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2); const lid = new THREE.Mesh(lg, ch.M.skin); lid.castShadow = true; eg.add(lid);
    // lower lid for the happy "^ ^" squint
    const lg2 = new THREE.SphereGeometry(0.102, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); const lid2 = new THREE.Mesh(lg2, ch.M.skin); eg.add(lid2);
    eyes.push({ g: eg, look, lid, lid2, s }); lids.push(lid);
  }
  // hoodie: hood roll, drawstrings, hem
  const C = ch.M.coat;
  const hood = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.085, 18, 36), C); hood.rotation.x = Math.PI / 2 - 0.12; hood.position.set(0, 0.655, -0.01); hood.scale.set(1.12, 0.95, 1); hood.castShadow = true; ch.spine.add(hood);
  const strM = sm(0xf4f0e6);
  for (const s of [-1, 1]) { const st = cyl(ch.spine, 0.011, 0.011, 0.13, strM, s * 0.055, 0.535, 0.175, 8); st.rotation.x = -0.18; const ag = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.03, 4, 8), strM); ag.position.set(s * 0.055, 0.46, 0.188); ch.spine.add(ag); }
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.247, 0.25, 0.085, 40), sm(new THREE.Color(ch.o.coat).multiplyScalar(0.93).getHex())); hem.position.y = -0.035; hem.scale.z = 0.76; ch.hips.add(hem);
  // shoes: red underside
  for (const ft of ch.feet) { const rp = new THREE.Mesh(new THREE.BoxGeometry(0.236, 0.014, 0.382), sm(0xe0322a)); rp.position.set(0, -0.123, 0.06); ft.add(rp); }
  ch.frog = { head, headMat, eyes, pupils, pupilM, F };
  const skin = skinHex;
  ch.setFace = (f) => {
    Object.assign(ch.face, f); const e = ch.face.eyes || 'open';
    headMat.map = frogTex(ch.face.mouth || 'smile', skin); headMat.needsUpdate = true;
    const lidA = { open: -0.72, wide: -1.0, half: 0.45, closed: 1.62, squeeze: 1.62, happy: 1.62, dollar: -0.8, x: 1.62 }[e] ?? -0.72;
    const low = e === 'happy' ? -0.55 : e === 'squeeze' ? -0.2 : 0.75;
    const ps = e === 'wide' ? 0.82 : e === 'dollar' ? 1.0 : 1.0;
    const lk = ch.face.look || [0, 0];
    for (const E of eyes) { E.lid.rotation.x = lidA; E.lid2.rotation.x = low; E.look.rotation.set(-lk[1] * 0.5 + 0.06, lk[0] * 0.6, 0); E.look.scale.setScalar(ps); }
    pupilM.color.setHex(e === 'dollar' ? 0x1f8a2a : 0x0c0a0a);
  };
  ch.setFace({ eyes: 'open', mouth: 'smile' });
  return ch;
}

// ================= WORLD PROPS =================
export function makeGreenhouse(w = 2.1, L = 2.3, h = 1.85) { // origin at the floor centre, arch along z (front end at z = +L/2)
  const g = new THREE.Group(); const ribM = metal(0xdfe6ea, 0.3); const ribs = []; const n = 5;
  const arch = (z) => { const pts = []; for (let i = 0; i <= 24; i++) { const a = Math.PI * i / 24; pts.push(V3(Math.cos(a) * w / 2, Math.sin(a) * h, z)); } return new THREE.CatmullRomCurve3(pts); };
  for (let i = 0; i < n; i++) { const z = -L / 2 + L * i / (n - 1); const r = new THREE.Mesh(new THREE.TubeGeometry(arch(z), 40, 0.025, 6), ribM); r.castShadow = true; g.add(r); ribs.push(r); }
  const rails = []; for (const a of [0.25, 0.6, 1.0, 1.4, 1.75, 2.15, 2.55, 2.9]) { const x = Math.cos(a) * w / 2, y = Math.sin(a) * h; const rl = cyl(g, 0.015, 0.015, L, ribM, x, y, 0, 6); rl.rotation.x = Math.PI / 2; rails.push(rl); }
  const base = []; for (const s of [-1, 1]) { const b = box(g, 0.1, 0.12, L + 0.1, sm(0x8a5a32), s * w / 2, 0.06, 0, 0.01); base.push(b); }
  // polycarbonate skin (half-cylinder, stretched) + end panels
  const skinM = new THREE.MeshPhysicalMaterial({ color: 0xdff2ff, roughness: 0.15, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 });
  const cg = new THREE.CylinderGeometry(1, 1, L, 40, 1, true, -Math.PI / 2, Math.PI); cg.rotateZ(Math.PI / 2); cg.rotateY(0); cg.scale(1, 1, 1);
  { const p = cg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, z * w / 2, Math.abs(y) * h, x); } cg.computeVertexNormals(); }
  const skin = new THREE.Mesh(cg, skinM); skin.renderOrder = 3; g.add(skin);
  const sh = new THREE.Shape(); sh.moveTo(w / 2, 0); for (let i = 1; i <= 24; i++) { const a = Math.PI * i / 24; sh.lineTo(Math.cos(a) * w / 2, Math.sin(a) * h); } sh.closePath();
  const back = new THREE.Mesh(new THREE.ShapeGeometry(sh), skinM); back.position.z = -L / 2; back.renderOrder = 3; g.add(back);
  const front = new THREE.Mesh(new THREE.ShapeGeometry(sh), skinM.clone()); front.material.opacity = 0.12; front.position.z = L / 2; front.renderOrder = 3; g.add(front);
  // door frame on the front
  for (const s of [-1, 1]) cyl(g, 0.02, 0.02, 1.6, ribM, s * 0.4, 0.8, L / 2 + 0.01, 6); { const t = cyl(g, 0.02, 0.02, 0.8, ribM, 0, 1.6, L / 2 + 0.01, 6); t.rotation.z = Math.PI / 2; }
  // sheen stripes (sell the plastic)
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false });
  for (const a of [1.15, 1.25]) { const x = Math.cos(a) * w / 2 * 1.005, y = Math.sin(a) * h * 1.005; const s2 = new THREE.Mesh(new THREE.PlaneGeometry(0.04, L * 0.9), shine); s2.position.set(x, y, 0); s2.rotation.set(-Math.PI / 2, a - Math.PI / 2, 0, 'YXZ'); s2.rotation.set(-Math.PI / 2, 0, 0); s2.rotateY(-(Math.PI / 2 - a)); g.add(s2); }
  shadowAll(g); skin.castShadow = false; back.castShadow = false; front.castShadow = false;
  g.userData = { ribs, rails, base, skin, back, front, skinM };
  return g;
}

export function makePump() { // cast-iron pitcher pump; origin at the ground, lever pivot at userData.pivot, spout towards +x
  const g = new THREE.Group(); const iron = sm(0x2f6a3a, { roughness: 0.45, metalness: 0.3 });
  cyl(g, 0.11, 0.13, 0.06, iron, 0, 0.03, 0, 20);
  cyl(g, 0.045, 0.045, 0.35, iron, 0, 0.22, 0, 14);
  cyl(g, 0.09, 0.08, 0.42, iron, 0, 0.58, 0, 20);
  cyl(g, 0.1, 0.1, 0.04, iron, 0, 0.8, 0, 20); const cap = new THREE.Mesh(new THREE.SphereGeometry(0.08, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), iron); cap.position.y = 0.82; g.add(cap);
  const sp = cyl(g, 0.035, 0.03, 0.26, iron, 0, 0.6, -0.15, 12); sp.rotation.x = -(Math.PI / 2 - 0.35);
  const pivot = new THREE.Group(); pivot.position.set(-0.06, 0.86, 0); g.add(pivot);
  const lev = cyl(pivot, 0.018, 0.018, 0.62, sm(0x1a1a1a, { roughness: 0.5 }), -0.31, 0, 0, 10); lev.rotation.z = Math.PI / 2;
  const grip = cyl(pivot, 0.03, 0.03, 0.14, sm(0x8a5a32), -0.6, 0, 0, 10); grip.rotation.z = Math.PI / 2;
  const rod = cyl(g, 0.012, 0.012, 0.2, metal(0x888888), 0.0, 0.92, 0, 6);
  shadowAll(g); g.userData = { pivot, spoutTip: V3(0, 0.55, -0.27), rod }; return g;
}

export function makeBarrelOil(label = null) { // steel drum; sits on y=0
  const g = new THREE.Group(); const M = sm(0x2a4a8a, { roughness: 0.45, metalness: 0.3 }); cyl(g, 0.28, 0.28, 0.86, M, 0, 0.43, 0, 28);
  for (const y of [0.29, 0.57]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.014, 6, 32), M); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
  const top = new THREE.Mesh(new THREE.CircleGeometry(0.27, 28), sm(0x101010, { roughness: 0.1 })); top.rotation.x = -Math.PI / 2; top.position.y = 0.84; g.add(top); g.userData.top = top;
  if (label) { const t = canvasTex(512, 256, (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,0.92)'; c.font = '800 86px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, W / 2, H / 2); });
    const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.282, 0.282, 0.3, 28, 1, true, -0.9, 1.8), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6 })); lb.position.y = 0.43; g.add(lb); }
  shadowAll(g); return g;
}

export function makeJerry(col = 0xd8302a, label = 'БЕНЗИН') { // 20 L jerry can; sits on y = 0, front +z
  const g = new THREE.Group(); const M = sm(col, { roughness: 0.4, metalness: 0.2 });
  box(g, 0.32, 0.42, 0.16, M, 0, 0.21, 0, 0.03);
  for (const x of [-0.07, 0, 0.07]) box(g, 0.04, 0.05, 0.13, M, x, 0.45, 0, 0.01);
  const sp = cyl(g, 0.025, 0.03, 0.06, metal(0xb0b0b0), 0.11, 0.45, 0, 10); sp.rotation.z = -0.4;
  const xm = sm(new THREE.Color(col).multiplyScalar(0.8).getHex()); for (const s of [-1, 1]) { const b = box(g, 0.02, 0.36, 0.005, xm, 0, 0.21, 0.081); b.rotation.z = s * 0.72; }
  if (label) { const t = canvasTex(256, 128, (c, W, H) => { c.fillStyle = '#ffd21f'; c.fillRect(0, 0, W, H); c.fillStyle = '#111'; c.font = `800 ${label.length > 7 ? 34 : 44}px Mont`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, W / 2, H / 2 + 2); });
    const lb = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.12), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); lb.position.set(0, 0.2, 0.084); g.add(lb); }
  shadowAll(g); return g;
}

export function makeJar() { // glass jar of crude; origin at the bottom
  const g = new THREE.Group(); const oil = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.15, 20), new THREE.MeshPhysicalMaterial({ color: 0x0a0806, roughness: 0.1, clearcoat: 1 })); oil.position.y = 0.08; g.add(oil);
  const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.2, 24, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xe8f4ff, roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false })); gl.position.y = 0.1; g.add(gl);
  cyl(g, 0.08, 0.08, 0.03, metal(0xd8b040), 0, 0.215, 0, 20);
  const t = canvasTex(256, 96, (c, W, H) => { c.fillStyle = '#f4ead0'; c.fillRect(0, 0, W, H); c.fillStyle = '#111'; c.font = '800 50px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('НЕФТЬ', W / 2, H / 2 + 2); });
  const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.0795, 0.0795, 0.07, 24, 1, true, -1.0, 2.0), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); lb.position.y = 0.1; g.add(lb);
  shadowAll(g); return g;
}

export function makeStill() { // pot still: brick firebox, copper kettle, dome, swan neck → coil in a cooling barrel. Origin floor centre of the kettle.
  const g = new THREE.Group(); const cu = new THREE.MeshStandardMaterial({ color: 0xd8823a, roughness: 0.3, metalness: 0.85 }); const brick = sm(0xa8483a, { roughness: 0.9 });
  const parts = {};
  parts.fire = new THREE.Group(); g.add(parts.fire); box(parts.fire, 0.75, 0.42, 0.7, brick, 0, 0.21, 0, 0.02);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) box(parts.fire, 0.17, 0.008, 0.01, sm(0xe8d8c0), -0.28 + k * 0.19 + (r % 2) * 0.09, 0.06 + r * 0.1, 0.352);
  const mouth = box(parts.fire, 0.3, 0.2, 0.02, sm(0x140c08), 0, 0.15, 0.35); parts.flame = new THREE.Group(); parts.flame.position.set(0, 0.1, 0.33); parts.fire.add(parts.flame);
  for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 8), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffd040 : 0xff7a1a, toneMapped: false })); f.position.set(-0.1 + i * 0.05, 0.06, 0); parts.flame.add(f); }
  parts.pot = new THREE.Group(); parts.pot.position.y = 0.42; g.add(parts.pot);
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 20, 0, Math.PI * 2, 0.35, Math.PI - 0.35), cu); pot.position.y = 0.3; pot.scale.y = 0.95; parts.pot.add(pot);
  for (let i = 0; i < 10; i++) { const rv = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), cu); const a = i / 10 * 6.28; rv.position.set(Math.cos(a) * 0.335, 0.3, Math.sin(a) * 0.335); parts.pot.add(rv); }
  parts.dome = new THREE.Group(); parts.dome.position.y = 0.6; parts.pot.add(parts.dome);
  const dm = new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), cu); dm.scale.y = 0.9; parts.dome.add(dm); cyl(parts.dome, 0.06, 0.08, 0.16, cu, 0, 0.24, 0, 16);
  // swan neck towards +x
  parts.neck = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0, 0.32, 0), V3(0.18, 0.4, 0), V3(0.5, 0.3, 0), V3(0.72, 0.12, 0)]), 30, 0.03, 10), cu); parts.dome.add(parts.neck);
  // cooling barrel with coil (worm)
  parts.cool = new THREE.Group(); parts.cool.position.set(0.85, 0, 0.0); g.add(parts.cool);
  const wb = sm(0x7a5a3a, { roughness: 0.8 }); cyl(parts.cool, 0.2, 0.2, 0.6, wb, 0, 0.3, 0, 22); for (const y of [0.1, 0.5]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.01, 6, 24), metal(0x555555)); r.rotation.x = Math.PI / 2; r.position.y = y; parts.cool.add(r); }
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.19, 22), sm(0x5a9ac8, { roughness: 0.1 })); water.rotation.x = -Math.PI / 2; water.position.y = 0.58; parts.cool.add(water);
  const cp = []; for (let i = 0; i <= 50; i++) { const a = i * 0.5; cp.push(V3(Math.cos(a) * 0.12, 0.95 - i * 0.012, Math.sin(a) * 0.12)); }
  parts.coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cp), 200, 0.018, 8), cu); parts.cool.add(parts.coil);
  parts.out = cyl(parts.cool, 0.02, 0.02, 0.16, cu, 0.26, 0.5, 0, 8); parts.out.rotation.z = Math.PI / 2;
  // plaque «НПЗ»
  const pt = canvasTex(256, 128, (c, W, H) => { c.fillStyle = '#1a1a1a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ffd21f'; c.lineWidth = 8; c.strokeRect(6, 6, W - 12, H - 12); c.fillStyle = '#ffd21f'; c.font = '800 66px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('НПЗ', W / 2, H / 2 + 3); });
  parts.plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.14), new THREE.MeshStandardMaterial({ map: pt, roughness: 0.5 })); parts.plaque.position.set(0, 0.3, 0.36); parts.fire.add(parts.plaque);
  shadowAll(g); g.userData = parts; return g;
}

export function makeMangal() { // origin on the ground; grill top at y = 0.72
  const g = new THREE.Group(); const st = sm(0x2a2a2a, { roughness: 0.6, metalness: 0.4 });
  box(g, 0.9, 0.2, 0.36, st, 0, 0.62, 0, 0.01);
  for (const x of [-0.42, 0.42]) for (const z of [-0.15, 0.15]) cyl(g, 0.015, 0.015, 0.55, st, x, 0.27, z, 6);
  for (let i = 0; i < 6; i++) box(g, 0.08, 0.05, 0.005, sm(0x101010), -0.3 + i * 0.12, 0.6, 0.182);
  const coals = new THREE.Group(); coals.position.y = 0.7; g.add(coals); const cm = new THREE.MeshStandardMaterial({ color: 0x3a1a0a, emissive: 0xff5010, emissiveIntensity: 0.6, roughness: 0.9, flatShading: true });
  const r = rng(5); for (let i = 0; i < 22; i++) { const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.04 + r() * 0.02, 0), cm); c.position.set(-0.38 + r() * 0.76, 0, -0.12 + r() * 0.24); coals.add(c); }
  const skewers = []; for (let i = 0; i < 5; i++) { const s = new THREE.Group(); s.position.set(-0.32 + i * 0.16, 0.76, 0); g.add(s); const rod = cyl(s, 0.006, 0.006, 0.6, metal(0xcccccc), 0, 0, 0, 6); rod.rotation.x = Math.PI / 2; const hd = cyl(s, 0.02, 0.02, 0.06, sm(0x8a5a32), 0, 0, 0.32, 8); hd.rotation.x = Math.PI / 2;
    for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.035, 1), sm(k % 2 ? 0x8a3a1a : 0xa8542a, { roughness: 0.7, flatShading: true })); m.position.z = -0.2 + k * 0.08; m.scale.set(1, 0.85, 0.8); s.add(m); } skewers.push(s); }
  shadowAll(g); g.userData = { coals: cm, skewers }; return g;
}

export function makeSkewer() { const s = new THREE.Group(); const rod = cyl(s, 0.006, 0.006, 0.5, metal(0xcccccc), 0, -0.2, 0, 6); for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.035, 1), sm(k % 2 ? 0x8a3a1a : 0xa8542a, { flatShading: true })); m.position.y = -0.12 - k * 0.075; s.add(m); } shadowAll(s); return s; }

export function makeDispenser() { // retro fuel dispenser «АЗС»; front +z; origin on the ground
  const g = new THREE.Group(); const red = sm(0xe8302a, { roughness: 0.35 }); const wh = sm(0xf4f0e6);
  box(g, 0.7, 0.12, 0.5, sm(0x8a8a8a), 0, 0.06, 0, 0.02);
  box(g, 0.55, 1.45, 0.4, red, 0, 0.84, 0, 0.06);
  const t = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#f4f0e6'; c.fillRect(0, 0, W, H); c.fillStyle = '#111'; c.font = '800 46px Mont'; c.textAlign = 'center'; c.fillText('БЕНЗИН', W / 2, 60); c.fillStyle = '#1a1a1a'; c.fillRect(30, 90, W - 60, 70); c.fillStyle = '#7aff6a'; c.font = '800 54px Mont'; c.fillText('9 9 9', W / 2, 146); c.fillStyle = '#e8302a'; c.font = '800 40px Mont'; c.fillText('92  95', W / 2, 220); });
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.44), new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 })); sc.position.set(0, 1.12, 0.202); g.add(sc);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0c0, emissiveIntensity: 0.6, roughness: 0.2 })); globe.position.y = 1.72; globe.scale.set(1, 0.8, 0.5); g.add(globe);
  const gt = canvasTex(256, 128, (c, W, H) => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = '#e8302a'; c.font = '800 80px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('АЗС', W / 2, H / 2 + 4); });
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.14), new THREE.MeshBasicMaterial({ map: gt })); gl.position.set(0, 1.72, 0.087); g.add(gl);
  const holder = box(g, 0.08, 0.16, 0.06, wh, 0.3, 0.75, 0.05, 0.01);
  const noz = makeNozzle(); noz.position.set(0.31, 0.82, 0.12); noz.rotation.z = 0.3; g.add(noz);
  const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0.28, 0.5, 0.21), V3(0.4, 0.25, 0.3), V3(0.38, 0.7, 0.22), V3(0.32, 0.78, 0.14)]), 30, 0.018, 8), sm(0x1a1a1a)); g.add(hose);
  shadowAll(g); g.userData = { globe }; return g;
}
export function makeNozzle() { // fuel nozzle; grip at origin, spout towards +y-ish
  const g = new THREE.Group(); const M = sm(0x1a1a1a, { roughness: 0.5 }); const Y = sm(0xffc81f, { roughness: 0.4 });
  box(g, 0.05, 0.16, 0.06, M, 0, 0, 0, 0.015);
  box(g, 0.08, 0.06, 0.07, Y, 0.0, 0.1, 0, 0.015);
  const sp = cyl(g, 0.012, 0.012, 0.16, metal(0xc0c0c0), 0.08, 0.14, 0, 8); sp.rotation.z = -1.2;
  const tr = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 14, Math.PI), M); tr.position.set(0.03, 0.0, 0); tr.rotation.z = -Math.PI / 2; g.add(tr);
  shadowAll(g); return g;
}

export function makeOak(seed = 3) { // big oak with a hollow on the front (+z); hollow centre at userData.hollow
  const g = new THREE.Group(); const r = rng(seed); const bark = sm(0x6a4a2e, { roughness: 0.95 });
  const tg = new THREE.CylinderGeometry(0.34, 0.5, 3.0, 20, 8); { const p = tg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(z, x); const k = 1 + Math.sin(a * 7 + y * 2) * 0.05 + Math.sin(a * 3 - y) * 0.04; p.setXYZ(i, x * k, y, z * k); } tg.computeVertexNormals(); }
  const trunk = new THREE.Mesh(tg, bark); trunk.position.y = 1.5; g.add(trunk);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + 0.3; const rt = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.6, 8), bark); rt.position.set(Math.cos(a) * 0.45, 0.12, Math.sin(a) * 0.45); rt.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2); g.add(rt); }
  // hollow: dark oval recess with a bark lip
  const hol = new THREE.Group(); hol.position.set(0, 1.15, 0.41); g.add(hol);
  const dark = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), new THREE.MeshBasicMaterial({ color: 0x120a04 })); dark.scale.y = 1.45; dark.position.z = 0.01; hol.add(dark);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.045, 10, 26), sm(0x5a3a22, { roughness: 1 })); lip.scale.y = 1.45; lip.position.z = 0.0; hol.add(lip);
  // crown
  const crown = new THREE.Group(); crown.position.y = 3.0; g.add(crown);
  for (let k = 0; k < 9; k++) { const s = 0.9 + r() * 0.6; const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 2), sm(new THREE.Color(0x4a8a32).offsetHSL(0, 0, (r() - 0.5) * 0.1).getHex(), { flatShading: true })); b.position.set((r() - 0.5) * 2.4, 0.5 + r() * 1.4, (r() - 0.5) * 1.8 - 0.3); crown.add(b); }
  for (const [a, l] of [[0.7, 1.4], [-0.8, 1.2], [2.4, 1.1]]) { const br = cyl(g, 0.08, 0.14, l, bark, Math.sin(a) * 0.3, 2.7, Math.cos(a) * 0.1 - 0.2, 8); br.rotation.z = -a * 0.7; }
  shadowAll(g); g.userData = { hollow: V3(0, 1.15, 0.41), crown }; return g;
}

export function makeSign(text, col = '#e8302a') { // placard on a stake; origin on the ground, face +z
  const g = new THREE.Group(); cyl(g, 0.03, 0.03, 1.3, sm(0x8a5a32), 0, 0.65, 0, 8);
  const t = canvasTex(512, 256, (c, W, H) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.strokeStyle = col; c.lineWidth = 22; c.strokeRect(11, 11, W - 22, H - 22); c.fillStyle = col; c.font = `800 ${text.length > 7 ? 78 : 96}px Mont`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, H / 2 + 4); });
  box(g, 0.84, 0.44, 0.03, sm(0xffffff), 0, 1.25, 0.0, 0.01);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.4), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); f.position.set(0, 1.25, 0.017); g.add(f);
  shadowAll(g); return g;
}

export function makeBinoculars() { const g = new THREE.Group(); const M = sm(0x1a1a1a, { roughness: 0.5 }); for (const s of [-1, 1]) { const c = cyl(g, 0.035, 0.04, 0.14, M, s * 0.045, 0, 0, 14); c.rotation.x = Math.PI / 2; } box(g, 0.05, 0.03, 0.05, M, 0, 0, 0); shadowAll(g); return g; }
export function makePaper() { const t = canvasTex(256, 320, (c, W, H) => { c.fillStyle = '#fbfaf4'; c.fillRect(0, 0, W, H); c.fillStyle = '#222'; c.font = '800 34px Mont'; c.textAlign = 'center'; c.fillText('ПРОТОКОЛ', W / 2, 50); c.fillStyle = '#999'; for (let i = 0; i < 7; i++) c.fillRect(30, 80 + i * 28, W - 60 - (i % 3) * 30, 8); c.strokeStyle = '#2a5ad8'; c.lineWidth = 6; c.beginPath(); c.arc(190, 270, 34, 0, 7); c.stroke(); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.26), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.8 })); m.castShadow = true; return m; }
export function makeHammer() { const g = new THREE.Group(); cyl(g, 0.014, 0.014, 0.34, sm(0x9a6a3a), 0, -0.1, 0, 8); const h = box(g, 0.13, 0.05, 0.05, metal(0x6a6a6a, 0.4), 0, -0.28, 0, 0.01); shadowAll(g); return g; }
export function makeWrench() { const g = new THREE.Group(); const M = metal(0xb8b8c0, 0.3); box(g, 0.03, 0.28, 0.012, M, 0, -0.1, 0); const hd = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.013, 6, 14, Math.PI * 1.5), M); hd.position.y = -0.26; g.add(hd); shadowAll(g); return g; }
export function makeCrown() { const g = new THREE.Group(); const gold = new THREE.MeshStandardMaterial({ color: 0xffc81f, metalness: 0.9, roughness: 0.25, emissive: 0x3a2a00, emissiveIntensity: 0.4 });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.08, 24, 1, true), gold); band.material.side = THREE.DoubleSide; band.position.y = 0.04; g.add(band);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; const sp = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 6), gold); sp.position.set(Math.cos(a) * 0.125, 0.12, Math.sin(a) * 0.125); g.add(sp); const gem = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshStandardMaterial({ color: [0xe8302a, 0x3a8ae8, 0x3ac85a][i % 3], roughness: 0.1 })); gem.position.set(Math.cos(a) * 0.132, 0.04, Math.sin(a) * 0.132); g.add(gem); }
  shadowAll(g); return g; }
export function cashTex() { return canvasTex(256, 128, (c, W, H) => { c.fillStyle = '#8fd48a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#2f7a3a'; c.lineWidth = 10; c.strokeRect(8, 8, W - 16, H - 16); c.fillStyle = '#2f7a3a'; c.beginPath(); c.arc(W / 2, H / 2, 34, 0, 7); c.fill(); c.fillStyle = '#d8f4d0'; c.font = '800 52px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', W / 2, H / 2 + 3); c.fillStyle = '#2f7a3a'; c.font = '800 30px Mont'; c.fillText('100', 44, 34); c.fillText('100', W - 44, H - 30); }); }
