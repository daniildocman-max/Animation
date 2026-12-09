// Models for «Ограбление банка через туннель»: frog hero (Char3D + frog head, 3D eyes with lids, hoodie),
// bank with portico / cameras / flag, rented house-«lawn shop» (dollhouse cut), van, grass rolls, soil bags,
// blue barrels, cash bundles / pallets / flying bills, winch, air conditioner + duct, drill, vault door, bulbs.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, hash, rng, canvasTex } from '../lib.js';
import { Char3D } from '../char3d.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ================= FROG =================
// mouth-only face texture (eyes are 3D); canvas 1024×512 maps to the front of the frog head
const mouthCache = new Map();
function frogFaceTex(mouth) {
  if (mouthCache.has(mouth)) return mouthCache.get(mouth);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  const cx = 512, my = 268; g.lineCap = 'round'; g.lineJoin = 'round';
  // cheeks
  for (const s of [-1, 1]) { const gr = g.createRadialGradient(cx + s * 270, my - 6, 4, cx + s * 270, my - 6, 46); gr.addColorStop(0, 'rgba(255,120,140,0.95)'); gr.addColorStop(0.7, 'rgba(255,130,150,0.8)'); gr.addColorStop(1, 'rgba(255,140,160,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(cx + s * 270, my - 6, 52, 26, 0, 0, 7); g.fill(); }
  // nostrils
  g.fillStyle = '#1a1210'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 30, 196, 9, 8, 0, 0, 7); g.fill(); }
  g.strokeStyle = '#2a1410'; g.fillStyle = '#2a1410'; g.lineWidth = 15;
  const open = (w, h, y = my + 8, tongue = true) => { g.fillStyle = '#5a1414'; g.beginPath(); g.ellipse(cx, y, w, h, 0, 0, 7); g.fill(); if (tongue) { g.save(); g.clip(); g.fillStyle = '#ff6a7a'; g.beginPath(); g.ellipse(cx, y + h * 0.75, w * 0.7, h * 0.55, 0, 0, 7); g.fill(); g.restore(); } g.lineWidth = 11; g.strokeStyle = '#2a1410'; g.beginPath(); g.ellipse(cx, y, w, h, 0, 0, 7); g.stroke(); };
  switch (mouth) {
    case 'grin': { g.fillStyle = '#5a1414'; g.beginPath(); g.moveTo(cx - 175, my - 26); g.quadraticCurveTo(cx, my + 120, cx + 175, my - 26); g.quadraticCurveTo(cx, my + 10, cx - 175, my - 26); g.fill(); g.save(); g.clip(); g.fillStyle = '#ff6a7a'; g.beginPath(); g.ellipse(cx, my + 70, 70, 34, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(cx - 120, my - 30, 240, 26); g.restore();
      g.lineWidth = 13; g.beginPath(); g.moveTo(cx - 175, my - 26); g.quadraticCurveTo(cx, my + 120, cx + 175, my - 26); g.quadraticCurveTo(cx, my + 10, cx - 175, my - 26); g.stroke(); break; }
    case 'open': open(60, 46); break;
    case 'o': open(30, 36, my + 10, false); break;
    case 'scream': open(80, 70, my + 20); break;
    case 'frown': g.beginPath(); g.moveTo(cx - 120, my + 30); g.quadraticCurveTo(cx, my - 30, cx + 120, my + 30); g.stroke(); break;
    case 'wavy': g.beginPath(); g.moveTo(cx - 130, my); for (let k = 1; k <= 10; k++) g.lineTo(cx - 130 + k * 26, my + (k % 2 ? -14 : 14)); g.stroke(); break;
    case 'flat': g.beginPath(); g.moveTo(cx - 90, my); g.lineTo(cx + 90, my); g.stroke(); break;
    case 'blow': g.beginPath(); g.ellipse(cx + 10, my, 22, 20, 0, 0, 7); g.stroke(); break;
    case 'smirk': g.beginPath(); g.moveTo(cx - 120, my + 4); g.quadraticCurveTo(cx + 20, my + 50, cx + 150, my - 34); g.stroke(); break;
    default: g.beginPath(); g.moveTo(cx - 165, my - 22); g.quadraticCurveTo(cx, my + 80, cx + 165, my - 22); g.stroke(); // smile
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; mouthCache.set(mouth, t); return t;
}
const SKIN = '#5ec43c';
// hoodie colours: hero yellow, helper red
export function makeFrog({ coat = '#f6b42c', cuff = '#e9a21e', pants = '#1fa096', sole = '#e2442e', shoes = '#f4efe2' } = {}) {
  const ch = new Char3D({ smooth: true, skin: SKIN, hair: SKIN, coat, cuff, pants, shoes, sole, coatLen: 0 });
  const H = ch.head; const skinM = ch.M.skin;
  ch.hair.visible = false; ch.skull.visible = false; ch.faceMesh.visible = false;
  for (const o of [...H.children]) if (o.isMesh && Math.abs(Math.abs(o.position.x) - 0.29) < 1e-3) o.visible = false; // ears
  const SX = 1.42, SY = 0.9, SZ = 1.06, HY = 0.31;
  const hg = new THREE.IcosahedronGeometry(0.3, 6); hg.scale(SX, SY, SZ); const head = new THREE.Mesh(hg, skinM); head.position.y = HY; head.castShadow = true; H.add(head);
  const fg = new THREE.SphereGeometry(0.3035, 96, 48, Math.PI, Math.PI, Math.PI * 0.25, Math.PI * 0.6); fg.scale(SX, SY, SZ);
  const faceMat = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.8, alphaTest: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const face = new THREE.Mesh(fg, faceMat); face.position.y = HY; face.rotation.y = Math.PI; face.renderOrder = 2; H.add(face);
  // eyes: green socket bump + white ball + pupil + highlight + lid
  const white = new THREE.MeshStandardMaterial({ color: 0xfbfaf4, roughness: 0.35 }); const black = new THREE.MeshStandardMaterial({ color: 0x0d0b0b, roughness: 0.15 }); black.userData.noClay = true;
  const hiM = new THREE.MeshBasicMaterial({ color: 0xffffff }); hiM.userData.noClay = true;
  const eyes = [];
  for (const s of [-1, 1]) {
    const E = new THREE.Group(); E.position.set(s * 0.2, HY + 0.205, 0.1); H.add(E);
    const sock = new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 20), skinM); sock.position.set(0, -0.02, -0.035); sock.castShadow = true; E.add(sock);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.135, 32, 20), white); ball.position.z = 0.01; E.add(ball);
    const look = new THREE.Group(); look.position.z = 0.01; E.add(look);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(0.072, 24, 16), black); pup.position.z = 0.11; pup.scale.set(1, 1.08, 0.5); look.add(pup);
    const hi = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), hiM); hi.position.set(-0.025, 0.03, 0.147); look.add(hi);
    const hi2 = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), hiM); hi2.position.set(0.022, -0.022, 0.148); look.add(hi2);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.143, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), skinM); lid.position.z = 0.01; E.add(lid);
    const lidLo = new THREE.Mesh(new THREE.SphereGeometry(0.141, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), skinM); lidLo.position.z = 0.01; E.add(lidLo);
    eyes.push({ E, look, pup, lid, lidLo, s });
  }
  // hood collar + back of the hood + drawstrings
  const coatM = ch.M.coat;
  const col = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.085, 20, 40), coatM); col.rotation.x = Math.PI / 2 - 0.12; col.position.set(0, 0.64, -0.01); col.scale.set(1.12, 1, 0.92); col.castShadow = true; ch.spine.add(col);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), coatM); hood.position.set(0, 0.68, -0.17); hood.scale.set(1.15, 0.75, 0.6); ch.spine.add(hood);
  const strM = new THREE.MeshStandardMaterial({ color: 0xf6f2e6, roughness: 0.6 });
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.11, 8), strM); st.position.set(s * 0.045, 0.53, 0.175); ch.spine.add(st); const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 8), strM); tip.position.set(s * 0.045, 0.47, 0.178); ch.spine.add(tip); }
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.07, 32), new THREE.MeshStandardMaterial({ color: cuff, roughness: 0.7 })); hem.scale.z = 0.76; hem.position.y = -0.04; ch.hips.add(hem);
  const pocket = new THREE.Mesh(RB(0.26, 0.09, 0.03, 0.012), coatM); pocket.position.set(0, 0.16, 0.165); ch.spine.add(pocket);
  // expression state
  ch.faceMesh = face; ch.frog = { eyes, look: [0, 0] };
  ch.setFace = function (f) {
    Object.assign(this.face, f); const F = this.face;
    let lid = -0.95, lo = 0.25, tilt = 0, ps = 1;
    switch (F.eyes) {
      case 'closed': lid = 1.35; lo = -0.2; break;
      case 'half': lid = 0.35; break;
      case 'wide': lid = -1.25; ps = 0.72; lo = 0.5; break;
      case 'happy': lid = 0.55; lo = -0.6; break;
      case 'squeeze': lid = 1.35; lo = -0.4; tilt = 0.35; break;
      case 'x': lid = 1.35; lo = -0.2; break;
    }
    if (F.brow === 'angry') { tilt = 0.4; lid = Math.max(lid, 0.15); } else if (F.brow === 'worried') { tilt = -0.35; lid = Math.max(lid, -0.1); } else if (F.brow === 'up') { lid = Math.min(lid, -1.15); }
    for (const e of this.frog.eyes) { e.lid.rotation.set(lid, 0, -e.s * tilt, 'ZXY'); e.lidLo.rotation.set(lo, 0, 0); e.pup.scale.set(ps, ps * 1.08, 0.5); }
    if (this._mouth !== F.mouth) { faceMat.map = frogFaceTex(F.mouth || 'smile'); faceMat.needsUpdate = true; this._mouth = F.mouth; }
  };
  ch.lookAt2 = function (x, y) { for (const e of this.frog.eyes) e.look.rotation.set(-y * 0.45, x * 0.5, 0); };
  ch.face = { eyes: 'open', mouth: 'smile', brow: null }; ch.setFace({});
  shadowAll(ch.group); face.castShadow = false;
  return ch;
}

// ================= TEXTURES =================
export function billTex() {
  return canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#9fc48a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a6a3a'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#d8ecc8'; g.beginPath(); g.ellipse(w / 2, h / 2, 34, 42, 0, 0, 7); g.fill(); g.fillStyle = '#2a5a2a'; g.font = '800 54px Mont, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', w / 2, h / 2 + 3); g.font = '800 28px Mont, sans-serif'; g.fillText('100', 40, 30); g.fillText('100', w - 40, h - 28); });
}
function bundleSideTex() { // stacked bills seen from the side + paper band
  return canvasTex(256, 128, (g, w, h) => { for (let y = 0; y < h; y += 3) { g.fillStyle = y % 6 ? '#a9cc92' : '#88b070'; g.fillRect(0, y, w, 3); } g.fillStyle = '#f2e6b8'; g.fillRect(w * 0.42, 0, w * 0.16, h); g.fillStyle = '#c8302a'; g.fillRect(w * 0.42, h * 0.45, w * 0.16, h * 0.1); });
}
export function brazilFlagTex() {
  return canvasTex(320, 224, (g, w, h) => { g.fillStyle = '#1f9a3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd21f'; g.beginPath(); g.moveTo(w / 2, 18); g.lineTo(w - 22, h / 2); g.lineTo(w / 2, h - 18); g.lineTo(22, h / 2); g.closePath(); g.fill(); g.fillStyle = '#1a3a8a'; g.beginPath(); g.arc(w / 2, h / 2, 54, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(w / 2 + 40, h / 2 + 110, 130, -2.2, -1.25); g.stroke(); g.fillStyle = '#fff'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(w / 2 - 35 + hash(i) * 70, h / 2 + 5 + hash(i * 3) * 40, 3, 0, 7); g.fill(); } });
}
const textTex = (str, { w = 1024, h = 256, bg = '#1a2a3a', fg = '#ffd21f', font = 150, border = null } = {}) => canvasTex(w, h, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); if (border) { g.strokeStyle = border; g.lineWidth = 18; g.strokeRect(12, 12, W - 24, H - 24); } g.fillStyle = fg; g.font = `800 ${font}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, W / 2, H / 2 + font * 0.05); });
export { textTex };

// ================= CASH =================
export function makeBundle() { // one cash bundle 0.17 × 0.06 × 0.08
  const side = bundleSideTex(); const top = billTex();
  const ms = new THREE.MeshStandardMaterial({ map: side, roughness: 0.8 }), mt = new THREE.MeshStandardMaterial({ map: top, roughness: 0.8 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.06, 0.08), [ms, ms, mt, mt, ms, ms]); m.castShadow = true; return m;
}
export function makeCashStack(nx = 6, ny = 8, nz = 4, seed = 1) { // pallet with stacked bundles (merged into 1 instanced mesh)
  const g = new THREE.Group(); const r = rng(seed);
  const pal = new THREE.Group(); const wM = sm(0xb08850, { roughness: 0.85 }); for (const z of [-1, 0, 1]) box(pal, nx * 0.17 + 0.1, 0.05, 0.1, wM, 0, 0.13, z * (nz * 0.08) * 0.42); for (const x of [-1, 0, 1]) box(pal, 0.1, 0.1, nz * 0.08 + 0.1, wM, x * nx * 0.17 * 0.42, 0.05, 0); for (let i = 0; i < 5; i++) box(pal, nx * 0.17 + 0.1, 0.03, 0.08, wM, 0, 0.17, -nz * 0.04 + (i + 0.5) * nz * 0.08 / 5); g.add(pal);
  const b = makeBundle(); const n = nx * ny * nz; const im = new THREE.InstancedMesh(b.geometry, b.material, n); let k = 0; const m4 = new THREE.Matrix4();
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) for (let z = 0; z < nz; z++) { const top = y === ny - 1 && r() < 0.3; if (top) continue; m4.makeRotationY((r() - 0.5) * 0.06); m4.setPosition((x - (nx - 1) / 2) * 0.172 + (r() - 0.5) * 0.01, 0.215 + y * 0.061, (z - (nz - 1) / 2) * 0.082); im.setMatrixAt(k++, m4); }
  im.count = k; im.castShadow = true; im.receiveShadow = true; g.add(im); shadowAll(pal); return g;
}

// ================= BANK =================
// local: origin = ground at the middle of the façade wall; façade faces +z; width 13, depth 9
export function makeBank() {
  const g = new THREE.Group(); const r = rng(5);
  const stoneT = canvasTex(512, 512, (c, W, H) => { c.fillStyle = '#efe4cc'; c.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 64) { c.fillStyle = 'rgba(120,100,70,0.35)'; c.fillRect(0, y, W, 4); for (let x = (y / 64) % 2 * 96; x < W; x += 192) c.fillRect(x, y, 4, 64); } for (let i = 0; i < 1500; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '90,70,40'},${r() * 0.07})`; c.fillRect(r() * W, r() * H, 2 + r() * 8, 2 + r() * 5); } }, [3, 2]);
  const wallM = new THREE.MeshStandardMaterial({ map: stoneT, roughness: 0.8 }); const trimM = sm(0xf6efe0, { roughness: 0.6 }); const darkM = sm(0x2a3440);
  const W = 12, D = 9, Hh = 6.2;
  box(g, W, Hh, D, wallM, 0, Hh / 2, -D / 2); box(g, W + 0.4, 0.4, D + 0.4, trimM, 0, Hh + 0.2, -D / 2); box(g, W + 0.2, 0.5, D + 0.2, sm(0xbfb39a), 0, 0.25, -D / 2);
  // portico: steps, columns, entablature, pediment
  for (let i = 0; i < 3; i++) box(g, 8.6 - i * 0.4, 0.18, 2.4 - i * 0.5, trimM, 0, 0.09 + i * 0.18, 1.2 - i * 0.25);
  const colG = new THREE.CylinderGeometry(0.26, 0.3, 4.9, 24); for (let i = 0; i < 6; i++) { const x = -3.5 + i * 1.4; const c = new THREE.Mesh(colG, trimM); c.position.set(x, 0.54 + 2.45, 1.45); g.add(c); box(g, 0.72, 0.2, 0.72, trimM, x, 0.64, 1.45); box(g, 0.72, 0.22, 0.72, trimM, x, 5.5, 1.45); for (let k = 0; k < 8; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.05, 4.7, 0.05), sm(0xd8cfb8)); const a = k / 8 * Math.PI * 2; f.position.set(x + Math.cos(a) * 0.27, 3.0, 1.45 + Math.sin(a) * 0.27); g.add(f); } }
  box(g, 8.8, 0.7, 2.2, trimM, 0, 5.96, 0.95);
  const nameT = textTex('БАНК', { w: 1024, h: 192, bg: '#26323e', fg: '#ffcf3a', font: 140 }); const name = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.6), new THREE.MeshStandardMaterial({ map: nameT, roughness: 0.5, emissive: 0xffcf3a, emissiveMap: nameT, emissiveIntensity: 0 })); name.position.set(0, 5.96, 2.06); g.add(name);
  { const s = new THREE.Shape(); s.moveTo(-4.5, 0); s.lineTo(0, 1.5); s.lineTo(4.5, 0); s.closePath(); const pg = new THREE.ExtrudeGeometry(s, { depth: 2.2, bevelEnabled: false }); pg.translate(0, 0, -0.15); const p = new THREE.Mesh(pg, trimM); p.position.set(0, 6.31, -0.15); g.add(p);
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 32), new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 0.8, roughness: 0.3 })); coin.rotation.x = Math.PI / 2; coin.position.set(0, 6.85, 2.1); g.add(coin); }
  // door (two leaves on pivots)
  box(g, 2.2, 3.3, 0.12, trimM, 0, 1.65 + 0.54, 0.02);
  const doorM = new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.5 }); const brass = new THREE.MeshStandardMaterial({ color: 0xd8a83a, metalness: 0.8, roughness: 0.3 });
  const doors = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.9, 0.54, 0.1); g.add(p); const d = box(p, 0.9, 3.0, 0.1, doorM, -s * 0.45, 1.5, 0); for (let k = 0; k < 2; k++) box(p, 0.6, 1.0, 0.04, sm(0x5a3a20), -s * 0.45, 0.8 + k * 1.4, 0.06); box(p, 0.06, 0.4, 0.06, brass, -s * 0.82, 1.5, 0.09); return p; });
  const winM = new THREE.MeshStandardMaterial({ color: 0x8ab0d0, roughness: 0.15, metalness: 0.3, emissive: 0xffd890, emissiveIntensity: 0 });
  const wins = [];
  for (const x of [-5.4, -4.4, 4.4, 5.4]) for (const y of [2.0, 4.4]) { box(g, 0.75, 1.5, 0.1, trimM, x, y, 0.03); const w = box(g, 0.6, 1.3, 0.06, winM, x, y, 0.08); wins.push(w); for (let k = 0; k < 4; k++) box(g, 0.035, 1.3, 0.04, darkM, x - 0.22 + k * 0.146, y, 0.13); }
  // lamps by the door
  const lampM = new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffd070, emissiveIntensity: 0 }); const lamps = [];
  for (const s of [-1, 1]) { box(g, 0.08, 0.4, 0.2, darkM, s * 1.45, 3.6, 0.15); const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), lampM); l.position.set(s * 1.45, 3.9, 0.32); g.add(l); lamps.push(l); }
  // security cameras on the façade corners (pivot looks along +z by default)
  const cams = [-1, 1].map((s) => makeSecCam(s)); cams.forEach((c, i) => { const s = i ? 1 : -1; c.position.set(s * 4.15, 4.9, 0.25); g.add(c); });
  // flag
  const pole = cyl(g, 0.05, 0.05, 3.2, metal(0xcfd4d8), -4.6, Hh + 1.6, -1.5, 10); const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1, 12, 4), new THREE.MeshStandardMaterial({ map: brazilFlagTex(), side: THREE.DoubleSide, roughness: 0.8 })); fl.position.set(-3.75, Hh + 2.6, -1.5); g.add(fl);
  shadowAll(g); fl.castShadow = false;
  g.userData = { doors, cams, wins, lamps, flag: fl, name, nameMat: name.material, winM, lampM };
  return g;
}
export function makeSecCam(s = 1) { // wall bracket + camera body; userData.pivot (rotate y to pan), userData.led
  const g = new THREE.Group(); const wM = sm(0xeef0f2, { roughness: 0.4 }), dM = sm(0x22262a, { roughness: 0.3 });
  box(g, 0.08, 0.08, 0.4, dM, 0, 0, -0.12); const pv = new THREE.Group(); pv.position.z = 0.1; g.add(pv);
  box(pv, 0.26, 0.24, 0.55, wM, 0, -0.05, 0.18, 0.05); box(pv, 0.32, 0.04, 0.62, wM, 0, 0.1, 0.2); const lens = cyl(pv, 0.085, 0.085, 0.06, dM, 0, -0.05, 0.47, 20); lens.rotation.x = Math.PI / 2;
  const gl = cyl(pv, 0.06, 0.06, 0.02, new THREE.MeshStandardMaterial({ color: 0x3050a0, roughness: 0.05, metalness: 0.6 }), 0, -0.05, 0.5, 20); gl.rotation.x = Math.PI / 2;
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff2020, emissiveIntensity: 2 })); led.position.set(0.09, 0.03, 0.46); pv.add(led);
  shadowAll(g); g.userData = { pivot: pv, led }; return g;
}

// ================= HOUSE (dollhouse cut, open to +z) =================
// local: origin = front-centre at ground; floor top at y = FL; hole in the floor for the shaft at local x ∈ [hx0, hx1], z ∈ [-hz, 0]
export function makeShopHouse({ w = 7, d = 5, h = 3.0, hx0 = 1.4, hx1 = 2.6, hz = 1.8, door = [-2.7, -1.5], dh = 2.15 } = {}) {
  const g = new THREE.Group(); const FL = 0.22; const r = rng(3);
  const wallT = canvasTex(512, 512, (c, W, H) => { c.fillStyle = '#f2d6a2'; c.fillRect(0, 0, W, H); for (let i = 0; i < 1200; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '120,80,40'},${r() * 0.06})`; c.fillRect(r() * W, r() * H, 2 + r() * 10, 2 + r() * 6); } }, [2, 1]);
  const inT = canvasTex(512, 512, (c, W, H) => { c.fillStyle = '#cfe6d4'; c.fillRect(0, 0, W, H); for (let x = 0; x < W; x += 64) { c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x, 0, 22, H); } for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(80,110,90,${r() * 0.08})`; c.fillRect(r() * W, r() * H, 4, 4); } }, [3, 1.2]);
  const wallM = new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.85 }), inM = new THREE.MeshStandardMaterial({ map: inT, roughness: 0.9 });
  const pl = canvasTex(512, 512, (c, W, H) => { const cols = ['#a8743e', '#9a6a36', '#b07c46', '#94622f']; for (let y = 0; y < H; y += 64) { c.fillStyle = cols[(y / 64) % 4]; c.fillRect(0, y, W, 64); c.fillStyle = 'rgba(60,30,10,0.5)'; c.fillRect(0, y, W, 3); for (let x = ((y / 64) % 2) * 170; x < W; x += 340) c.fillRect(x, y, 3, 64); for (let k = 0; k < 6; k++) { c.strokeStyle = 'rgba(70,40,15,0.15)'; c.beginPath(); c.moveTo(0, y + 10 + k * 9); c.lineTo(W, y + 12 + k * 9); c.stroke(); } } }, [3, 2]);
  const floorM = new THREE.MeshStandardMaterial({ map: pl, roughness: 0.75 }); const baseM = sm(0x9a9488);
  // platform + floor with a hole
  const T = 0.08; const fx0 = -w / 2, fx1 = w / 2;
  const slab = (x0, x1, z0, z1) => { box(g, x1 - x0, FL - T, z1 - z0, baseM, (x0 + x1) / 2, (FL - T) / 2, (z0 + z1) / 2); box(g, x1 - x0, T, z1 - z0, floorM, (x0 + x1) / 2, FL - T / 2, (z0 + z1) / 2); };
  slab(fx0, hx0, -d, 0); slab(hx1, fx1, -d, 0); slab(hx0, hx1, -d, -hz);
  // walls: back + sides (outer stucco, inner paint); front edges show the cut
  const t = 0.18;
  const wall = (x, z, ww, dd) => { box(g, ww, h, dd, wallM, x, FL + h / 2, z); };
  wall(0, -d - t / 2, w + 2 * t, t); wall(-w / 2 - t / 2, -d / 2, t, d);
  // right wall with a side door (z ∈ door)
  const [dz0, dz1] = door; wall(w / 2 + t / 2, (-d + dz0) / 2, t, dz0 + d); wall(w / 2 + t / 2, dz1 / 2, t, -dz1);
  box(g, t, h - dh, dz1 - dz0, wallM, w / 2 + t / 2, FL + dh + (h - dh) / 2, (dz0 + dz1) / 2);
  const frM = sm(0xf4efe2); box(g, t + 0.06, 0.08, dz1 - dz0 + 0.16, frM, w / 2 + t / 2, FL + dh + 0.04, (dz0 + dz1) / 2); for (const z of door) box(g, t + 0.06, dh, 0.08, frM, w / 2 + t / 2, FL + dh / 2, z);
  const inner = (x, z, ww, ry, hh = h, y = FL + h / 2) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(ww, hh), inM); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); };
  inner(0, -d + 0.005, w, 0); inner(-w / 2 + 0.005, -d / 2, d, Math.PI / 2); inner(w / 2 - 0.005, (-d + dz0) / 2, dz0 + d, -Math.PI / 2); inner(w / 2 - 0.005, dz1 / 2, -dz1, -Math.PI / 2); inner(w / 2 - 0.005, (dz0 + dz1) / 2, dz1 - dz0, -Math.PI / 2, h - dh, FL + dh + (h - dh) / 2);
  box(g, w, 0.1, 0.04, sm(0xf4efe2), 0, FL + 0.05, -d + 0.03);
  // back window
  const winM = new THREE.MeshStandardMaterial({ color: 0xa8d0f0, roughness: 0.1, emissive: 0xffd890, emissiveIntensity: 0 });
  box(g, 1.5, 1.2, 0.06, sm(0xf4efe2), -1.6, FL + 1.7, -d + 0.02); box(g, 1.3, 1.0, 0.05, winM, -1.6, FL + 1.7, -d + 0.05);
  // ceiling + roof (gable along x)
  box(g, w + 2 * t, 0.12, d + t, sm(0xf4efe2), 0, FL + h + 0.06, -d / 2 - t / 2);
  const s = new THREE.Shape(); s.moveTo(-(d + t) / 2 - 0.45, 0); s.lineTo(0, 1.5); s.lineTo((d + t) / 2 + 0.45, 0); s.closePath(); const rg = new THREE.ExtrudeGeometry(s, { depth: w + 0.9, bevelEnabled: false }); rg.translate(0, 0, -(w + 0.9) / 2); rg.rotateY(Math.PI / 2);
  const shT = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#c4553a'; c.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 24) for (let x = -(y % 48); x < W; x += 32) { c.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.12})`; c.fillRect(x, y, 30, 22); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x, y + 21, 32, 3); } }, [3, 2]);
  const roof = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: shT, roughness: 0.85 })); roof.position.set(0, FL + h + 0.12, -d / 2 - t / 2); g.add(roof);
  // ceiling lamp
  const bulbM = new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xffd890, emissiveIntensity: 0.8 }); cyl(g, 0.01, 0.01, 0.5, sm(0x222222), -0.5, FL + h - 0.25, -d / 2, 6); const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 20, 1, true), sm(0x2a6a4a, { side: THREE.DoubleSide })); shade.position.set(-0.5, FL + h - 0.55, -d / 2); g.add(shade); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), bulbM); bulb.position.set(-0.5, FL + h - 0.62, -d / 2); g.add(bulb);
  shadowAll(g);
  g.userData = { FL, winM, w, d, h };
  return g;
}
// standing sign on a post; userData.set(text, bg, fg)
export function makeYardSign() {
  const g = new THREE.Group(); const wM = sm(0x8a5a32); box(g, 0.08, 1.3, 0.08, wM, 0, 0.65, -0.05);
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.05), [wM, wM, wM, wM, new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }), wM]); b.position.y = 1.25; g.add(b);
  g.userData.set = (str, bg = '#ffffff', fg = '#d8302a') => { const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 512, 256); x.strokeStyle = fg; x.lineWidth = 16; x.strokeRect(10, 10, 492, 236); x.fillStyle = fg; x.font = '800 96px Mont'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(str, 256, 134); t.needsUpdate = true; };
  g.userData.board = b; shadowAll(g); return g;
}
export function makeShopSign() { // big «ГАЗОНЫ» board with grass trim
  const g = new THREE.Group(); const t = canvasTex(1024, 300, (c, W, H) => { c.fillStyle = '#fff7d6'; c.fillRect(0, 0, W, H); c.fillStyle = '#3aa23a'; for (let x = 0; x < W; x += 14) { c.beginPath(); c.moveTo(x, H); c.lineTo(x + 7, H - 40 - (x * 7 % 23)); c.lineTo(x + 14, H); c.fill(); c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 7, 40 + (x * 5 % 19)); c.lineTo(x + 14, 0); c.fill(); }
    c.fillStyle = '#1f7a2a'; c.font = '800 150px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ГАЗОНЫ', W / 2, H / 2 + 6); });
  const m = new THREE.Mesh(RB(4.2, 1.25, 0.14, 0.05), [sm(0x2f8a3a), sm(0x2f8a3a), sm(0x2f8a3a), sm(0x2f8a3a), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), sm(0x2f8a3a)]); g.add(m);
  // RoundedBox has one group → use plain box with materials for the face
  m.geometry = new THREE.BoxGeometry(4.2, 1.25, 0.14);
  for (const s of [-1, 1]) box(g, 0.08, 1.2, 0.08, sm(0x6a6a6a), s * 1.6, -1.0, -0.05);
  shadowAll(g); return g;
}

// ================= SMALL PROPS =================
export function makeGrassRoll(seed = 1) { // lying along x, length 0.8, r 0.18; sits on y=0
  const g = new THREE.Group(); const r = rng(seed);
  const sideT = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#4f9a32'; c.fillRect(0, 0, W, H); for (let i = 0; i < 2600; i++) { c.fillStyle = ['#6fbf46', '#3f8a2a', '#88d05a', '#5aa83a'][i % 4]; c.fillRect(r() * W, r() * H, 2, 5 + r() * 6); } }, [2, 1]);
  const endT = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#7a5a36'; c.fillRect(0, 0, W, H); c.lineWidth = 12; for (let k = 0; k < 60; k++) { const a0 = k * 0.35, a1 = a0 + 0.35; const r0 = 8 + k * 2.0; c.strokeStyle = k % 2 ? '#4f9a32' : '#6a4a2a'; c.beginPath(); c.arc(W / 2, H / 2, r0, a0, a1 + 0.05); c.stroke(); } });
  const sM = new THREE.MeshStandardMaterial({ map: sideT, roughness: 0.9 }), eM = new THREE.MeshStandardMaterial({ map: endT, roughness: 0.9 });
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.8, 24), [sM, eM, eM]); c.rotation.z = Math.PI / 2; c.position.y = 0.18; g.add(c);
  shadowAll(g); return g;
}
export function makeSoilBag(label = 'ГАЗОН') { // ~0.5 × 0.3 × 0.7, sits on y=0
  const g = new THREE.Group(); const t = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#e8dcc0'; c.fillRect(0, 0, W, H); c.fillStyle = '#2f8a3a'; c.fillRect(0, H * 0.32, W, H * 0.36); c.fillStyle = '#fff'; c.font = '800 54px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, W / 2, H / 2 + 3); for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(120,90,50,0.08)'; c.fillRect(hash(i) * W, hash(i * 3) * H, 6, 3); } });
  const m = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.26, 0.62, 4, 0.1), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); m.position.y = 0.13; g.add(m);
  const tie = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), sm(0xd8c8a0)); tie.position.set(0, 0.2, -0.31); tie.scale.set(1.5, 0.8, 1); g.add(tie);
  shadowAll(g); return g;
}
export function makeBlueBarrel(stencil = null) { // h 0.9, r 0.3, sits on y=0
  const g = new THREE.Group(); const bM = new THREE.MeshStandardMaterial({ color: 0x2a62c8, roughness: 0.4 });
  let mats = bM;
  if (stencil) { const t = canvasTex(512, 256, (c, W, H) => { c.fillStyle = '#2a62c8'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,0.92)'; c.font = '800 46px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(W * 0.5, H * 0.5); c.rotate(-0.05); c.fillText(stencil, 0, 0); c.restore(); }); t.offset.x = 0.0; mats = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 }); }
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 28), [mats, bM, bM]); b.position.y = 0.45; b.rotation.y = -Math.PI / 2; g.add(b);
  for (const y of [0.3, 0.6]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.02, 8, 32), bM); h.rotation.x = Math.PI / 2; h.position.y = y; g.add(h); }
  const lid = cyl(g, 0.29, 0.29, 0.03, sm(0x1f50a8), 0, 0.915, 0, 28); for (const x of [-0.15, 0.15]) cyl(g, 0.04, 0.04, 0.03, sm(0x1f50a8), x, 0.935, 0.05, 12);
  // cash top (visible when the lid is off)
  const cash = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 24), new THREE.MeshStandardMaterial({ map: billTex(), roughness: 0.8 })); cash.position.y = 0.6; g.add(cash);
  shadowAll(g); g.userData = { lid, cash }; return g;
}
export function makeWinch() { // frame + drum (userData.drum rotates about z) + crank
  const g = new THREE.Group(); const fM = sm(0xd8a020, { roughness: 0.5 }), dM = metal(0x5a6068, 0.4);
  for (const s of [-1, 1]) { box(g, 0.08, 0.7, 0.5, fM, 0, 0.35, s * 0.32); }
  box(g, 0.6, 0.08, 0.8, fM, 0, 0.04, 0);
  const drum = new THREE.Group(); drum.position.y = 0.48; g.add(drum);
  const d = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.56, 20), dM); d.rotation.x = Math.PI / 2; drum.add(d);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.46, 20), sm(0xc8a870, { roughness: 0.9 })); rope.rotation.x = Math.PI / 2; drum.add(rope);
  for (let k = 0; k < 4; k++) box(drum, 0.02, 0.36, 0.5, sm(0xa88850), 0, 0, 0).rotation.z = k * Math.PI / 4;
  const crank = new THREE.Group(); crank.position.set(0, 0.48, 0.4); g.add(crank); box(crank, 0.05, 0.32, 0.04, dM, 0, 0.14, 0); const hd = cyl(crank, 0.03, 0.03, 0.18, sm(0xc8302a), 0, 0.3, 0.09, 10); hd.rotation.x = Math.PI / 2;
  shadowAll(g); g.userData = { drum, crank }; return g;
}
export function makeAC() { // outdoor unit, front faces +z; userData.fan spins about z
  const g = new THREE.Group(); const wM = sm(0xf2f2ee, { roughness: 0.45 }); box(g, 0.9, 0.62, 0.34, wM, 0, 0, 0, 0.04);
  const gr = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 28), sm(0x3a3e44)); gr.rotation.x = Math.PI / 2; gr.position.set(-0.12, 0, 0.17); g.add(gr);
  const fan = new THREE.Group(); fan.position.set(-0.12, 0, 0.18); g.add(fan); for (let k = 0; k < 3; k++) { const b = box(fan, 0.06, 0.2, 0.01, sm(0xbfc4c8), 0, 0.1, 0); b.position.set(Math.sin(k * 2.094) * 0.1, Math.cos(k * 2.094) * 0.1, 0); b.rotation.z = -k * 2.094; }
  for (let k = 0; k < 6; k++) box(g, 0.25, 0.015, 0.02, sm(0x9aa0a6), 0.28, -0.2 + k * 0.08, 0.17);
  shadowAll(g); g.userData = { fan }; return g;
}
export function ductMat() {
  const t = canvasTex(64, 256, (c, W, H) => { for (let y = 0; y < H; y += 16) { c.fillStyle = '#d8dde2'; c.fillRect(0, y, W, 10); c.fillStyle = '#9aa2aa'; c.fillRect(0, y + 10, W, 6); } }, [1, 60]);
  return new THREE.MeshStandardMaterial({ map: t, metalness: 0.6, roughness: 0.35 });
}
export function makeJackhammer() { // grip at origin, chisel along -y
  const g = new THREE.Group(); const yM = sm(0xf2b21f, { roughness: 0.45 }), dM = metal(0x3a3e44, 0.4);
  const h = cyl(g, 0.025, 0.025, 0.4, sm(0x222222), 0, 0, 0, 10); h.rotation.z = Math.PI / 2;
  box(g, 0.2, 0.45, 0.16, yM, 0, -0.28, 0, 0.04); cyl(g, 0.05, 0.05, 0.25, dM, 0, -0.6, 0, 12); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 10), metal(0xb8bcc0)); tip.position.y = -0.78; tip.rotation.x = Math.PI; g.add(tip);
  shadowAll(g); return g;
}
export function makePickaxe() { // grip at origin, head at -y
  const g = new THREE.Group(); cyl(g, 0.018, 0.02, 0.75, sm(0x9a6a3a), 0, -0.3, 0, 8);
  const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.012, 0.55, 8), metal(0x6a7078, 0.4)); hd.rotation.z = Math.PI / 2; hd.position.y = -0.66; g.add(hd);
  shadowAll(g); return g;
}
export function makeVaultDoor() { // round door, face +z; pivot at left edge (userData.leaf rotates y)
  const g = new THREE.Group(); const sM = metal(0xb8bec4, 0.3);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.12, 12, 48), metal(0x8a9096, 0.35)); g.add(frame);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.92, 40), new THREE.MeshBasicMaterial({ color: 0x0a0a0c })); hole.position.z = -0.02; g.add(hole);
  const leaf = new THREE.Group(); leaf.position.x = -0.92; g.add(leaf);
  const d = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.22, 48), sM); d.rotation.x = Math.PI / 2; d.position.set(0.92, 0, 0.06); leaf.add(d);
  const wheel = new THREE.Group(); wheel.position.set(0.92, 0, 0.2); leaf.add(wheel); const w = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 8, 28), metal(0xd8a83a, 0.3)); wheel.add(w); for (let k = 0; k < 3; k++) box(wheel, 0.62, 0.04, 0.04, metal(0xd8a83a, 0.3), 0, 0, 0).rotation.z = k * Math.PI / 3;
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; const b = cyl(leaf, 0.04, 0.04, 0.05, metal(0x7a8086), 0.92 + Math.cos(a) * 0.75, Math.sin(a) * 0.75, 0.18, 10); b.rotation.x = Math.PI / 2; }
  shadowAll(g); g.userData = { leaf, wheel }; return g;
}
export function makeBulb() { const g = new THREE.Group(); cyl(g, 0.006, 0.006, 0.2, sm(0x222222), 0, 0.1, 0, 5); const m = new THREE.MeshStandardMaterial({ color: 0xfff2c8, emissive: 0xffcf70, emissiveIntensity: 1.6 }); const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), m); g.add(b); g.userData.mat = m; return g; }
export function makeVan() { // delivery van along local x (front = +x), wheels on y=0
  const g = new THREE.Group(); const wM = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f0, roughness: 0.35, clearcoat: 0.6 }), dark = sm(0x1a1a1a, { roughness: 0.9 }), glass = new THREE.MeshStandardMaterial({ color: 0x1e2a38, roughness: 0.1, metalness: 0.5 });
  box(g, 3.0, 1.75, 1.8, wM, -0.45, 1.35, 0, 0.12); box(g, 1.2, 1.25, 1.75, wM, 1.6, 1.05, 0, 0.18); box(g, 0.08, 0.6, 1.5, glass, 2.15, 1.35, 0); for (const s of [-1, 1]) box(g, 0.8, 0.5, 0.04, glass, 1.6, 1.38, s * 0.88);
  const logo = canvasTex(512, 256, (c, W, H) => { c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, W, H); c.fillStyle = '#2f8a3a'; c.beginPath(); c.roundRect(20, 40, W - 40, H - 80, 30); c.fill(); c.fillStyle = '#fff'; c.font = '800 92px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ГАЗОНЫ', W / 2, H / 2 + 4); });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.1), new THREE.MeshStandardMaterial({ map: logo, roughness: 0.5 })); p.position.set(-0.45, 1.45, s * 0.905); if (s < 0) p.rotation.y = Math.PI; g.add(p); }
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.5), new THREE.MeshBasicMaterial({ color: 0x1a1612 })); hole.position.set(-1.96, 1.33, 0); hole.rotation.y = -Math.PI / 2; g.add(hole);
  for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(-1.97, 1.33, s * 0.86); g.add(p); box(p, 0.05, 1.5, 0.82, wM, -0.4, 0, -s * 0.0, 0.02).position.set(-0.41, 0, 0); p.rotation.y = s * 1.45; }
  for (const x of [-1.3, 1.5]) for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 20), dark); w.rotation.x = Math.PI / 2; w.position.set(x, 0.36, s * 0.82); g.add(w); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.27, 14), metal(0xc8ccd0, 0.3)); hub.rotation.x = Math.PI / 2; hub.position.copy(w.position); g.add(hub); }
  for (const s of [-1, 1]) { box(g, 0.05, 0.16, 0.3, new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xfff0c0, emissiveIntensity: 0.4 }), 2.2, 0.85, s * 0.6); box(g, 0.05, 0.2, 0.18, sm(0xc81a1a), -1.96, 0.75, s * 0.75); }
  shadowAll(g); return g;
}
