// Models for «Броня Средневековья»: medieval battlefield (grass, castle, tents, palisade, banners), forge (anvil, furnace),
// weapons (sword, mace, bow, arrow, hammer), layered armour for the Char3D hero: torn shirt, 10 sweaters (cutaway-ready shells),
// chainmail of ~1000 instanced rings, plate armour (breastplate, pauldrons, arm & leg plates, sabatons), great helm, shield, banner.
// All armour is built around Char3D proportions (spine / arms / elbows / hands / legs / knees / feet groups) with radii chosen so
// that layers never intersect each other or the body.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, hash, rng, canvasTex } from '../lib.js';

export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const sm = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.65, ...extra });
export const metal = (color, r = 0.35, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: 0.75, ...extra });
export const RB = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const shadowAll = (g, recv = true) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = recv; } }); return g; };
export function box(parent, w, h, d, mat, x, y, z, r = 0) { const m = new THREE.Mesh(r ? RB(w, h, d, r) : new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; }
export function cyl(parent, r0, r1, h, mat, x, y, z, seg = 20) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat); m.position.set(x, y, z); parent.add(m); return m; }
const mk = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };

// Char3D torso: cylinder r 0.2 (y 0.64) → 0.235 (y 0.02), z-scale 0.72
export const torsoR = (y) => lerp(0.235, 0.2, clamp((y - 0.02) / 0.62));
export const TORSO_Z = 0.72;

// ================= textures =================
export const shirtTex = (torn) => canvasTex(1024, 512, (g, w, h) => {
  g.fillStyle = '#f4efe2'; g.fillRect(0, 0, w, h); const r = rng(5);
  for (let i = 0; i < 1600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(150,130,100,0.10)'; g.fillRect(r() * w, r() * h, 2, 2); }
  for (let y = 0; y < h; y += 6) { g.fillStyle = 'rgba(160,140,110,0.06)'; g.fillRect(0, y, w, 2); }
  // front is at u = 0.5 (texture offset 0.5): lacing at the collar
  g.strokeStyle = '#8a6a44'; g.lineWidth = 6; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(w / 2 - 22, 20 + i * 26); g.lineTo(w / 2 + 22, 34 + i * 26); g.stroke(); }
  if (!torn) return;
  // diagonal tear across the chest: ragged hole showing skin + a pink scratch
  const pts = []; const N = 26; for (let i = 0; i <= N; i++) { const u = i / N; pts.push([w * (0.36 + 0.3 * u), h * (0.14 + 0.62 * u)]); }
  g.fillStyle = '#f2c49b'; g.beginPath();
  pts.forEach(([x, y], i) => { const o = 22 + 18 * Math.sin(i * 1.7) + (i % 2 ? 10 : -6); i ? g.lineTo(x - o, y + o * 0.3) : g.moveTo(x - o, y + o * 0.3); });
  for (let i = N; i >= 0; i--) { const [x, y] = pts[i]; const o = 22 + 18 * Math.cos(i * 1.3) + (i % 2 ? -8 : 10); g.lineTo(x + o, y - o * 0.3); }
  g.closePath(); g.fill(); g.strokeStyle = 'rgba(120,100,70,0.55)'; g.lineWidth = 5; g.stroke();
  g.strokeStyle = 'rgba(225,110,110,0.75)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(pts[5][0], pts[5][1]); g.lineTo(pts[21][0], pts[21][1]); g.stroke();
  for (let i = 0; i < 20; i++) { const [x, y] = pts[1 + Math.floor(r() * (N - 1))]; g.strokeStyle = '#f4efe2'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + (r() - 0.5) * 40, y); g.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 30); g.stroke(); }
}, [1, 1]);
function knitTex(col, seed) {
  const c = new THREE.Color(col); const hex = (k) => '#' + c.clone().multiplyScalar(k).getHexString();
  return canvasTex(256, 256, (g, w, h) => { g.fillStyle = hex(1); g.fillRect(0, 0, w, h); const r = rng(seed);
    for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { g.fillStyle = hex(0.8); g.beginPath(); g.ellipse(x + 4, y + 8, 4, 8, 0.5, 0, 7); g.ellipse(x + 12, y + 8, 4, 8, -0.5, 0, 7); g.fill(); g.fillStyle = hex(1.12); g.beginPath(); g.ellipse(x + 4, y + 6, 2, 5, 0.5, 0, 7); g.ellipse(x + 12, y + 6, 2, 5, -0.5, 0, 7); g.fill(); }
    g.fillStyle = hex(0.7); for (let y = 0; y < h; y += 64) g.fillRect(0, y, w, 6); g.fillStyle = 'rgba(255,255,255,0.5)'; for (let i = 0; i < 12; i++) { const x = r() * w; g.fillRect(x, 30, 10, 10); g.fillRect(x, 94, 10, 10); }
  }, [3, 2]);
}

// ================= sweaters: 10 lathe shells (+ cutaway variants with cut faces) =================
export const SW_COLS = ['#8a5a3a', '#e85aa8', '#a05ad8', '#5a5ad8', '#3a8ee8', '#2fb7a8', '#6cc04a', '#f5d33a', '#f39c32', '#e84a3c']; // inner → outer
function swProfile(k) { // outer profile (r, y) from neck down to hem, in spine coords
  const neckR = 0.115 + 0.012 * k, neckY = 0.69 + 0.008 * k;
  return [[neckR, neckY], [0.235 + 0.024 * k, 0.68 + 0.006 * k], [0.245 + 0.024 * k, 0.58], [0.275 + 0.024 * k, -0.13 + 0.011 * k]];
}
function shellGeos(outer, th, phiStart, phiLen, seg = 40) {
  const inner = outer.map(([r, y], i) => [r - th, i < 2 ? y - th : y]);
  const loop = [...outer, ...inner.slice().reverse(), outer[0]].map(([r, y]) => new THREE.Vector2(r, y));
  const lathe = new THREE.LatheGeometry(loop, seg, phiStart, phiLen); lathe.computeVertexNormals();
  const faces = [];
  if (phiLen < Math.PI * 2 - 0.01) for (const phi of [phiStart, phiStart + phiLen]) { const sh = new THREE.Shape(loop.slice(0, -1)); const fg = new THREE.ShapeGeometry(sh); fg.rotateY(phi - Math.PI / 2); faces.push(fg); }
  return { lathe, faces };
}
export function makeSweaters(hero) {
  const layers = [];
  for (let k = 0; k < 10; k++) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: knitTex(SW_COLS[k], 30 + k), roughness: 0.85 });
    const cutMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(SW_COLS[k]).multiplyScalar(0.85), roughness: 0.9, side: THREE.DoubleSide });
    const full = new THREE.Group(), cut = new THREE.Group(); full.scale.z = cut.scale.z = 0.74;
    const prof = swProfile(k); const th = 0.019;
    const A = shellGeos(prof, th, 0, Math.PI * 2); mk(A.lathe, mat, full);
    const B = shellGeos(prof, th, Math.PI / 2, Math.PI * 1.5); mk(B.lathe, mat, cut); for (const f of B.faces) mk(f, cutMat, cut);
    hero.spine.add(full); hero.spine.add(cut); cut.visible = false;
    // sleeves: upper arm + forearm, each outer layer a bit shorter (rainbow cuffs)
    const sleeves = [];
    for (let i = 0; i < 2; i++) {
      const up = mk(new THREE.CylinderGeometry(0.105 + 0.013 * k, 0.1 + 0.013 * k, 0.36 - 0.006 * k, 24), mat, hero.arms[i], 0, -0.16 + 0.003 * k, 0);
      const cap = mk(new THREE.SphereGeometry(0.105 + 0.013 * k, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat, hero.arms[i], 0, 0.02 - 0.0 * k, 0);
      const lo = mk(new THREE.CylinderGeometry(0.096 + 0.012 * k, 0.09 + 0.012 * k, 0.27 - 0.009 * k, 24), mat, hero.elbows[i], 0, -0.13 + 0.0045 * k, 0);
      const el = mk(new THREE.SphereGeometry(0.098 + 0.0125 * k, 20, 12), mat, hero.elbows[i], 0, 0, 0);
      sleeves.push(up, cap, lo, el);
    }
    layers.push({ full, cut, sleeves, k });
  }
  return layers;
}

// ================= chainmail: instanced rings on the torso + upper arms =================
export function makeChainmail(hero) {
  const ringG = new THREE.TorusGeometry(0.0125, 0.0036, 5, 10);
  const ringM = metal(0xa8acb2, 0.38, { envMapIntensity: 1.2 });
  const under = new THREE.MeshStandardMaterial({ color: 0x4a4a50, roughness: 0.9 }); // dark padding seen between rings
  const items = []; // {mesh, base: Matrix4[], from: Vector3[], delay[]}
  const r = rng(91); const q = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), s1 = V3(1, 1, 1);
  // torso: rows along y, columns around phi
  const torsoPts = [];
  for (let row = 0; row < 26; row++) { const y = 0.0 + row * 0.0262; if (y > 0.665) break; const rad = torsoR(Math.min(y, 0.64)) + 0.022 - (y > 0.6 ? (y - 0.6) * 0.9 : 0); const n = Math.round(2 * Math.PI * rad * 0.86 / 0.025);
    for (let c = 0; c < n; c++) { const phi = (c + (row % 2) * 0.5) / n * Math.PI * 2; torsoPts.push([phi, y, rad, row]); } }
  const torso = new THREE.InstancedMesh(ringG, ringM, torsoPts.length); const tb = [];
  torsoPts.forEach(([phi, y, rad, row], i) => { const p = V3(Math.sin(phi) * rad, y, Math.cos(phi) * rad * TORSO_Z * 1.04); q.setFromEuler(e.set(0, phi, 0)); q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (row % 2 ? 0.55 : -0.55), 0))); m4.compose(p, q, s1); tb.push(m4.clone()); torso.setMatrixAt(i, m4); });
  hero.spine.add(torso); torso.castShadow = true; items.push({ mesh: torso, base: tb });
  const pad = mk(new THREE.CylinderGeometry(0.2 + 0.012, 0.235 + 0.012, 0.66, 32, 1, true), under, hero.spine, 0, 0.33, 0); pad.scale.z = TORSO_Z * 1.03; pad.material.side = THREE.DoubleSide;
  // upper-arm sleeves
  const pads = [pad];
  for (let a = 0; a < 2; a++) { const pts = []; for (let row = 0; row < 11; row++) { const y = 0.03 - row * 0.026; const rad = 0.098; const n = 20; for (let c = 0; c < n; c++) pts.push([(c + (row % 2) * 0.5) / n * Math.PI * 2, y, rad, row]); }
    const im = new THREE.InstancedMesh(ringG, ringM, pts.length); const bb = [];
    pts.forEach(([phi, y, rad, row], i) => { const p = V3(Math.sin(phi) * rad, y, Math.cos(phi) * rad); q.setFromEuler(e.set(0, phi, 0)); q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (row % 2 ? 0.55 : -0.55), 0))); m4.compose(p, q, s1); bb.push(m4.clone()); im.setMatrixAt(i, m4); });
    hero.arms[a].add(im); im.castShadow = true; items.push({ mesh: im, base: bb });
    const ap = mk(new THREE.CylinderGeometry(0.093, 0.093, 0.28, 20, 1, true), under, hero.arms[a], 0, -0.1, 0); ap.material.side = THREE.DoubleSide; pads.push(ap); }
  for (const it of items) { it.from = it.base.map((b, i) => { const p = new THREE.Vector3().setFromMatrixPosition(b); const d = p.clone().setY(0).normalize(); return p.clone().add(d.multiplyScalar(0.5 + hash(i) * 0.9)).add(V3((hash(i * 3) - 0.5) * 0.6, (hash(i * 7) - 0.3) * 0.9, (hash(i * 5)) * 0.5)); });
    it.delay = it.base.map((_, i) => hash(i * 13 + it.base.length)); }
  const count = items.reduce((a, b) => a + b.base.length, 0);
  // k: 0..1 assembly progress (each ring flies in with its own delay)
  function set(k, t) { const p = new THREE.Vector3(), qq = new THREE.Quaternion(), sc = new THREE.Vector3(), from = new THREE.Vector3();
    for (const it of items) { it.mesh.visible = k > 0; if (k <= 0) continue; for (let i = 0; i < it.base.length; i++) { const u = clamp((k - it.delay[i] * 0.6) / 0.4); const e2 = 1 - Math.pow(1 - u, 3);
      it.base[i].decompose(p, qq, sc); from.copy(it.from[i]); p.lerpVectors(from, p, e2); const spin = (1 - e2) * 6; const qs = new THREE.Quaternion().setFromEuler(new THREE.Euler(spin, spin * 0.7, 0)); qq.multiply(qs); sc.setScalar(u > 0 ? 0.3 + 0.7 * Math.min(1, u * 2) : 0.0001); m4.compose(p, qq, sc); it.mesh.setMatrixAt(i, m4); }
      it.mesh.instanceMatrix.needsUpdate = true; }
    for (const pd of pads) pd.visible = k > 0.55; }
  return { items, pads, set, count, ringM };
}

// ================= plate armour =================
const steel = () => metal(0xc9ced6, 0.28, { envMapIntensity: 1.3 });
export function makePlate(hero) {
  const M = steel(), D = metal(0x8a8f98, 0.35), G = metal(0xd8b040, 0.3); const P = {};
  // breastplate (lathe around torso, over chainmail)
  { const g = new THREE.Group(); g.scale.z = 0.76; const prof = [[0.13, 0.665], [0.262, 0.625], [0.276, 0.42], [0.29, 0.15], [0.305, -0.005]];
    const { lathe } = shellGeos(prof, 0.014, 0, Math.PI * 2, 48); mk(lathe, M, g);
    // ridge + gold trim at the neck and hem
    const ridge = mk(new THREE.CylinderGeometry(0.012, 0.012, 0.56, 8), M, g, 0, 0.33, 0.288); ridge.rotation.x = -0.04;
    const t1 = mk(new THREE.TorusGeometry(0.30, 0.012, 6, 48), G, g, 0, 0.0, 0); t1.rotation.x = Math.PI / 2;
    const t2 = mk(new THREE.TorusGeometry(0.134, 0.012, 6, 32), G, g, 0, 0.665, 0); t2.rotation.x = Math.PI / 2;
    hero.spine.add(g); P.chest = [g]; }
  // shoulders (pauldrons) + upper arm + couter + vambrace + gauntlet
  P.arms = [];
  for (let i = 0; i < 2; i++) { const s = i === 0 ? -1 : 1; const parts = [];
    const pa = new THREE.Group(); hero.arms[i].add(pa);
    for (let j = 0; j < 3; j++) { const r0 = 0.165 - j * 0.012; const m = mk(new THREE.SphereGeometry(r0, 28, 14, 0, Math.PI * 2, 0, Math.PI * (0.42 + j * 0.05)), M, pa, 0, 0.015 - j * 0.03, 0); m.material = M; m.scale.set(1, 0.9, 1); }
    const rim = mk(new THREE.TorusGeometry(0.158, 0.01, 6, 32), G, pa, 0, -0.01, 0); rim.rotation.x = Math.PI / 2; rim.scale.set(1, 1, 1); rim.position.y = 0.015 - 0.0 + Math.cos(Math.PI * 0.42) * 0.165 * 0.9;
    rim.scale.setScalar(Math.sin(Math.PI * 0.42) * 1.0);
    const up = mk(new THREE.CylinderGeometry(0.128, 0.12, 0.2, 24), M, hero.arms[i], 0, -0.19, 0);
    const cou = mk(new THREE.SphereGeometry(0.105, 24, 14), M, hero.elbows[i], 0, 0, 0);
    const vb = mk(new THREE.CylinderGeometry(0.098, 0.106, 0.22, 24), M, hero.elbows[i], 0, -0.165, 0);
    const gl = mk(RB(0.14, 0.15, 0.125, 0.04), D, hero.hands[i], 0, -0.045, 0);
    const cuffG = mk(new THREE.CylinderGeometry(0.11, 0.1, 0.05, 24), M, hero.hands[i], 0, 0.0, 0);
    parts.push(pa, up, cou, vb, gl, cuffG); P.arms.push(parts); }
  // legs: cuisse, poleyn, greave, sabaton
  P.legs = [];
  for (let i = 0; i < 2; i++) { const parts = [];
    const cu = mk(new THREE.CylinderGeometry(0.135, 0.118, 0.34, 24), M, hero.legs[i], 0, -0.23, 0);
    const po = mk(new THREE.SphereGeometry(0.118, 24, 14), M, hero.knees[i], 0, 0.0, 0.0); po.scale.set(1, 0.9, 1.05);
    const wing = mk(new THREE.SphereGeometry(0.05, 14, 10), G, hero.knees[i], 0, 0, 0.115);
    const gr = mk(new THREE.CylinderGeometry(0.113, 0.123, 0.3, 24), M, hero.knees[i], 0, -0.22, 0);
    const sb = mk(RB(0.255, 0.13, 0.41, 0.05), M, hero.feet[i], 0, -0.005, 0.06);
    parts.push(cu, po, wing, gr, sb); P.legs.push(parts); }
  shadowAll(hero.group);
  P.mats = [M, D, G];
  return P;
}
// great helm with a visor slit, breathing holes, plume; two cartoon eyes glow in the slit
export function makeGreatHelm() {
  const g = new THREE.Group();
  const T = canvasTex(1024, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e6eaf0'); gr.addColorStop(1, '#a9b0ba'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    // front = u 0.5: eye slit + breathing holes + cross; rivets all around
    c.fillStyle = '#0c0d10'; c.beginPath(); c.roundRect(w * 0.37, h * 0.33, w * 0.26, h * 0.075, 12); c.fill();
    c.fillStyle = '#d8b040'; c.fillRect(w * 0.494, h * 0.1, w * 0.012, h * 0.85); c.fillRect(w * 0.43, h * 0.47, w * 0.14, h * 0.02);
    c.fillStyle = '#16181c'; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { c.beginPath(); c.arc(w * (0.535 + j * 0.022), h * (0.56 + i * 0.07), 6, 0, 7); c.fill(); }
    for (let i = 0; i < 40; i++) { c.fillStyle = '#8a8f98'; c.beginPath(); c.arc(i / 40 * w, h * 0.06, 6, 0, 7); c.fill(); c.beginPath(); c.arc(i / 40 * w, h * 0.94, 6, 0, 7); c.fill(); }
  }, [1, 1]); T.offset.x = 0.5;
  const M = new THREE.MeshStandardMaterial({ map: T, metalness: 0.75, roughness: 0.3, envMapIntensity: 1.3 }), G = metal(0xd8b040, 0.3);
  const body = mk(new THREE.CylinderGeometry(0.352, 0.365, 0.62, 40, 1, true), M, g, 0, 0.31, 0); body.material.side = THREE.DoubleSide; body.scale.z = 1.02;
  const top = mk(new THREE.SphereGeometry(0.352, 40, 10, 0, Math.PI * 2, 0, Math.PI * 0.22), metal(0xd6dbe2, 0.3), g, 0, 0.62 - Math.cos(Math.PI * 0.22) * 0.352, 0); top.scale.z = 1.02;
  const ring = mk(new THREE.TorusGeometry(0.364, 0.016, 8, 48), G, g, 0, 0.005, 0); ring.rotation.x = Math.PI / 2; ring.scale.y = 1.02;
  const ring2 = mk(new THREE.TorusGeometry(0.353, 0.012, 8, 48), G, g, 0, 0.62, 0); ring2.rotation.x = Math.PI / 2; ring2.scale.y = 1.02;
  // eyes in the slit (inside the helmet surface, seen through the black slit area)
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }); const eyes = [];
  for (const s of [-1, 1]) { const e = mk(new THREE.SphereGeometry(0.03, 14, 10), eyeM, g, s * 0.085, 0.405, 0.355); e.scale.set(1, 0.65, 0.35); e.castShadow = false; eyes.push(e); }
  // plume
  const pM = sm(0xd8302a, { roughness: 0.8 }); const plume = new THREE.Group(); plume.position.set(0, 0.66, -0.02); g.add(plume);
  for (let i = 0; i < 7; i++) { const f = mk(new THREE.SphereGeometry(0.07, 14, 10), pM, plume, 0, 0.06 + i * 0.045, -i * 0.05 - i * i * 0.012); f.scale.set(0.8, 1.2, 1.4); }
  mk(new THREE.CylinderGeometry(0.03, 0.04, 0.06, 12), G, g, 0, 0.65, -0.02);
  g.userData = { eyes, plume };
  return g;
}
// heraldry: blue/gold field with a golden lion-ish star and «Д»
export const crestTex = (col1 = '#2a5ad8', col2 = '#f2c21f') => canvasTex(512, 512, (c, w, h) => {
  c.fillStyle = col1; c.fillRect(0, 0, w, h); c.fillStyle = col2; c.fillRect(0, 0, w / 2, h / 2); c.fillRect(w / 2, h / 2, w / 2, h / 2);
  c.save(); c.translate(w / 2, h * 0.48); c.fillStyle = '#ffffff'; c.strokeStyle = '#111'; c.lineWidth = 14; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const q = i % 2 ? 70 : 170; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.stroke(); c.fill();
  c.fillStyle = '#d8302a'; c.font = '800 150px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Д', 0, 12); c.restore();
}, [1, 1]);
export function makeShield(tex) {
  const g = new THREE.Group(); const sh = new THREE.Shape(); sh.moveTo(-0.26, 0.3); sh.lineTo(0.26, 0.3); sh.lineTo(0.26, 0.02); sh.quadraticCurveTo(0.24, -0.26, 0, -0.38); sh.quadraticCurveTo(-0.24, -0.26, -0.26, 0.02); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.015, bevelSegments: 3, curveSegments: 14 });
  // planar UVs for the front face
  const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 0.28) / 0.56, (p.getY(i) + 0.4) / 0.72);
  const front = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }); const rim = metal(0xd8b040, 0.3);
  mk(geo, [front, rim], g);
  return g;
}
export function makeBanner(tex) {
  const g = new THREE.Group(); const wood = sm(0x7a4e2a, { roughness: 0.8 }); const G = metal(0xd8b040, 0.3);
  mk(new THREE.CylinderGeometry(0.022, 0.022, 2.5, 12), wood, g, 0, 0.9, 0);
  mk(new THREE.ConeGeometry(0.05, 0.14, 12), G, g, 0, 2.2, 0); mk(new THREE.SphereGeometry(0.04, 12, 8), G, g, 0, 2.13, 0);
  mk(new THREE.CylinderGeometry(0.016, 0.016, 0.82, 8), wood, g, -0.4, 2.02, 0).rotation.z = Math.PI / 2;
  const cloth = new THREE.PlaneGeometry(0.8, 1.0, 16, 12); cloth.translate(-0.4, -0.5, 0);
  const T = canvasTex(512, 640, (c, w, h) => { c.drawImage(tex.image, 0, 0, w, w); c.fillStyle = '#2a5ad8'; c.fillRect(0, w, w, h - w);
    c.fillStyle = '#f2c21f'; c.beginPath(); for (let i = 0; i <= 6; i++) c.lineTo(i / 6 * w, h - (i % 2 ? 0 : 50)); c.lineTo(w, w); c.lineTo(0, w); c.fill();
    c.fillStyle = '#111'; c.font = '800 66px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ!', w / 2, w + 42); });
  const cm = mk(cloth, new THREE.MeshStandardMaterial({ map: T, roughness: 0.8, side: THREE.DoubleSide }), g, 0.0, 2.0, 0);
  const base = cloth.attributes.position.array.slice();
  g.userData = { cloth: cm, wave(t, k = 1, unf = 1) { const p = cloth.attributes.position; for (let i = 0; i < p.count; i++) { const x = base[i * 3], y = base[i * 3 + 1]; const u = -x / 0.8; p.setZ(i, Math.sin(-x * 7 - t * 6 + y * 2) * 0.06 * u * k); p.setY(i, lerp(-0.02 + y * 0.04, y, unf)); } p.needsUpdate = true; cloth.computeVertexNormals(); } };
  return g;
}

// ================= weapons & props =================
export function makeSword() { const g = new THREE.Group(); const S = metal(0xe8edf4, 0.22, { metalness: 0.55, envMapIntensity: 1.4 }), G = metal(0xb08a30, 0.35), L = sm(0x3a2416, { roughness: 0.9 });
  const sh = new THREE.Shape(); sh.moveTo(-0.028, 0); sh.lineTo(0.028, 0); sh.lineTo(0.022, 0.78); sh.lineTo(0, 0.86); sh.lineTo(-0.022, 0.78); sh.closePath();
  const bl = mk(new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }), S, g, 0, 0.1, -0.003);
  mk(RB(0.2, 0.03, 0.035, 0.012), G, g, 0, 0.09, 0); mk(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 10), L, g, 0, 0.0, 0); mk(new THREE.SphereGeometry(0.03, 12, 8), G, g, 0, -0.08, 0);
  return shadowAll(g); }
export function makeMace() { const g = new THREE.Group(); const W = sm(0x6a4424, { roughness: 0.85 }), I = metal(0x5a5e66, 0.4);
  mk(new THREE.CylinderGeometry(0.022, 0.026, 0.7, 10), W, g, 0, 0.25, 0); const head = mk(new THREE.SphereGeometry(0.1, 18, 12), I, g, 0, 0.62, 0);
  for (let i = 0; i < 14; i++) { const d = new THREE.Vector3(Math.sin(i * 2.4) * Math.sqrt(1 - ((i + 0.5) / 14 * 2 - 1) ** 2), (i + 0.5) / 14 * 2 - 1, Math.cos(i * 2.4) * Math.sqrt(1 - ((i + 0.5) / 14 * 2 - 1) ** 2)); const s = mk(new THREE.ConeGeometry(0.03, 0.09, 8), I, g); s.position.copy(d.clone().multiplyScalar(0.12)).add(V3(0, 0.62, 0)); s.quaternion.setFromUnitVectors(V3(0, 1, 0), d); }
  return shadowAll(g); }
export function makeArrow() { const g = new THREE.Group(); const W = sm(0xb88a50, { roughness: 0.8 }), I = metal(0x8a8e96, 0.3), F = sm(0xf2f2ea, { side: THREE.DoubleSide });
  // along +z, tip at z = 0
  const sh = mk(new THREE.CylinderGeometry(0.008, 0.008, 0.72, 6), W, g, 0, 0, -0.4); sh.rotation.x = Math.PI / 2;
  const tip = mk(new THREE.ConeGeometry(0.022, 0.08, 4), I, g, 0, 0, -0.035); tip.rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) { const f = mk(new THREE.PlaneGeometry(0.045, 0.12), F, g, 0, 0, -0.7); f.rotation.set(0, Math.PI / 2, 0); const p = new THREE.Group(); p.rotation.z = i * Math.PI * 2 / 3; p.position.z = -0.7; g.add(p); f.position.set(0, 0.024, 0); p.add(f); }
  return shadowAll(g); }
export function makeBow() { // local frame: grip at origin, +z = shooting direction, limbs bend back toward -z; setDraw(d) pulls the string to z = -(BRACE + d)
  const g = new THREE.Group(); const W = sm(0x6a3a1a, { roughness: 0.7 }); const R = 0.62, HA = 0.72; const BRACE = R * (1 - Math.cos(HA));
  const pts = []; for (let i = 0; i <= 24; i++) { const a = -HA + (2 * HA * i) / 24; pts.push(V3(0, R * Math.sin(a), R * Math.cos(a) - R)); }
  const limb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.014, 8), W); g.add(limb);
  mk(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 10), sm(0x3a2414, { roughness: 0.9 }), g, 0, 0, 0);
  const tipY = R * Math.sin(HA), tipZ = -BRACE; const SM = sm(0xeeeeee);
  const strs = [1, -1].map(() => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 4), SM); g.add(c); return c; });
  const seg = (m, a, b) => { m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(1, a.distanceTo(b), 1); m.quaternion.setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize()); };
  g.userData.BRACE = BRACE;
  g.userData.setDraw = (d) => { const n = V3(0, 0, tipZ - Math.max(0, d)); seg(strs[0], V3(0, tipY, tipZ), n); seg(strs[1], V3(0, -tipY, tipZ), n); return n; };
  g.userData.setDraw(0);
  return shadowAll(g); }
export function makeHammer() { const g = new THREE.Group(); mk(new THREE.CylinderGeometry(0.018, 0.02, 0.36, 10), sm(0x7a4e2a, { roughness: 0.85 }), g, 0, 0.08, 0); mk(RB(0.16, 0.07, 0.07, 0.015), metal(0x4a4e56, 0.35), g, 0, 0.27, 0); return shadowAll(g); }
export function makeAnvil() { const g = new THREE.Group(); const I = metal(0x3a3d44, 0.45), W = sm(0x6a4424, { roughness: 0.9 });
  cyl(g, 0.24, 0.27, 0.34, W, 0, 0.17, 0, 18); mk(RB(0.26, 0.14, 0.2, 0.02), I, g, 0, 0.4, 0); mk(RB(0.5, 0.09, 0.22, 0.02), I, g, 0, 0.51, 0);
  const horn = mk(new THREE.ConeGeometry(0.08, 0.28, 14), I, g, 0.38, 0.52, 0); horn.rotation.z = -Math.PI / 2; horn.scale.z = 0.8;
  return shadowAll(g); }
export function makeForge() { const g = new THREE.Group(); const St = sm(0x8a8276, { roughness: 0.95 }), Wd = sm(0x7a4e2a, { roughness: 0.85 }), Roof = sm(0x9a4a2a, { roughness: 0.8 });
  // stone furnace with a glowing mouth
  const fs = new THREE.Group(); g.add(fs); fs.position.set(-0.9, 0, -0.9);
  const r = rng(3); for (let y = 0; y < 6; y++) for (let x = 0; x < 5; x++) { if (y >= 1 && y <= 2 && x >= 1 && x <= 3) continue; mk(RB(0.24, 0.17, 0.6, 0.03), St.clone(), fs, -0.48 + x * 0.24 + (y % 2) * 0.04, 0.085 + y * 0.17, 0).material.color.offsetHSL(0, 0, (r() - 0.5) * 0.08); }
  const fire = mk(new THREE.BoxGeometry(0.66, 0.3, 0.5), new THREE.MeshBasicMaterial({ color: 0xff8a2a, toneMapped: false }), fs, 0, 0.36, -0.06);
  mk(new THREE.CylinderGeometry(0.16, 0.22, 0.9, 12), St, fs, 0, 1.45, -0.05);
  // posts + roof
  for (const [x, z] of [[-1.5, -1.4], [1.5, -1.4], [-1.5, 0.9], [1.5, 0.9]]) cyl(g, 0.06, 0.07, 2.4, Wd, x, 1.2, z, 10);
  const rf = mk(RB(3.4, 0.08, 2.8, 0.03), Roof, g, 0, 2.45, -0.25); rf.rotation.x = -0.12;
  // tools rack + water barrel + sign
  mk(RB(1.0, 0.06, 0.06, 0.02), Wd, g, 0.9, 1.5, -1.38); for (let i = 0; i < 3; i++) { const h = makeHammer(); h.rotation.z = Math.PI; h.position.set(0.6 + i * 0.3, 1.45, -1.33); g.add(h); }
  const barrel = cyl(g, 0.24, 0.22, 0.6, Wd, 1.0, 0.3, 0.2, 16); mk(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 16), sm(0x2a5a8a, { roughness: 0.2, metalness: 0.2 }), g, 1.0, 0.58, 0.2);
  const signT = canvasTex(512, 160, (c, w, h) => { c.fillStyle = '#8a5a32'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,0.15)'; for (let y = 0; y < h; y += 40) c.fillRect(0, y, w, 4); c.fillStyle = '#f2e6c8'; c.font = '800 96px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('КУЗНЯ', w / 2, h / 2 + 6); });
  const sign = mk(new THREE.BoxGeometry(1.0, 0.31, 0.04), [Wd, Wd, Wd, Wd, new THREE.MeshStandardMaterial({ map: signT, roughness: 0.8 }), Wd], g, 0, 2.2, 0.92);
  g.userData = { fire, fireMat: fire.material };
  return shadowAll(g); }

// ================= battlefield =================
export function makeField(scene) {
  const G = new THREE.Group(); scene.add(G);
  const grassT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#6f9a3e'; g.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 4000; i++) { g.fillStyle = ['#7fae4a', '#5f8a34', '#8aba55', '#679238'][i % 4]; g.fillRect(r() * w, r() * h, 3, 7); } for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(120,90,50,0.18)'; g.beginPath(); g.ellipse(r() * w, r() * h, 30 + r() * 40, 12 + r() * 20, r() * 3, 0, 7); g.fill(); } }, [60, 60]);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ map: grassT, roughness: 0.95 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; G.add(ground);
  // trampled dirt road
  const dirtT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#9a7a52'; g.fillRect(0, 0, w, h); const r = rng(8); for (let i = 0; i < 1500; i++) { g.fillStyle = r() > 0.5 ? 'rgba(80,60,35,0.3)' : 'rgba(190,160,120,0.3)'; g.fillRect(r() * w, r() * h, 3, 3); } }, [4, 40]);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(4, 120), new THREE.MeshStandardMaterial({ map: dirtT, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 })); road.rotation.x = -Math.PI / 2; road.rotation.z = 0.5; road.position.set(-9, 0.004, -20); road.receiveShadow = true; G.add(road);
  // grass blades (instanced)
  { const bladeG = new THREE.ConeGeometry(0.018, 1, 3); bladeG.translate(0, 0.5, 0); const bladeM = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    const N = 16000; const grass = new THREE.InstancedMesh(bladeG, bladeM, N); const m4 = new THREE.Matrix4(); const q = new THREE.Quaternion(); const col = new THREE.Color(); const r = rng(77); const greens = [0x7fae4a, 0x5f8a34, 0x8aba55, 0x6a9a3a];
    let n = 0; while (n < N) { const a = r() * Math.PI * 2, d = Math.pow(r(), 0.7) * 14; const x = Math.cos(a) * d - 2, z = Math.sin(a) * d * 0.9 - 1; if (Math.hypot(x, z) < 0.45 || (x > -9.2 && x < -6.6 && z > -3.6 && z < 0.4)) continue; const h = 0.1 + r() * 0.17;
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, 0, z), q, V3(1, h, 1)); grass.setMatrixAt(n, m4); grass.setColorAt(n, col.setHex(greens[Math.floor(r() * 4)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; }
    grass.receiveShadow = true; G.add(grass); }
  // flowers
  { const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.03, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 400); const m4 = new THREE.Matrix4(); const r = rng(9); const col = new THREE.Color();
    for (let i = 0; i < 400; i++) { const x = (r() - 0.5) * 24, z = (r() - 0.6) * 18; m4.makeTranslation(x, 0.12 + r() * 0.08, z); fl.setMatrixAt(i, m4); fl.setColorAt(i, col.setHex([0xffffff, 0xf2d33a, 0xe85a8a, 0x9a7ae8][i % 4])); } G.add(fl); }
  // castle in the distance
  const castle = new THREE.Group(); castle.position.set(4, 0, -38); G.add(castle);
  { const St = sm(0xb8ae9c, { roughness: 0.95 }), Rf = sm(0x3a5aa8, { roughness: 0.7 }), Dk = sm(0x2a2420);
    const stoneT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#b8ae9c'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 * 32; x < w; x += 64) { g.strokeStyle = 'rgba(80,70,60,0.5)'; g.lineWidth = 3; g.strokeRect(x, y, 64, 32); g.fillStyle = `rgba(${hash(x + y) > 0.5 ? '255,255,255' : '0,0,0'},0.06)`; g.fillRect(x, y, 64, 32); } }, [6, 3]);
    const SM = new THREE.MeshStandardMaterial({ map: stoneT, roughness: 0.95 });
    box(castle, 18, 7, 3, SM, 0, 3.5, 0); for (let i = 0; i < 18; i++) box(castle, 0.6, 0.7, 3.2, St, -8.7 + i * 1.02, 7.35, 0);
    for (const x of [-10, 10, -3.5, 3.5]) { const tall = Math.abs(x) < 5 ? 13 : 10; cyl(castle, 2, 2.2, tall, SM, x, tall / 2, 0.5, 20); const cone = new THREE.Mesh(new THREE.ConeGeometry(2.5, 4, 20), Rf); cone.position.set(x, tall + 2, 0.5); castle.add(cone);
      const fp = cyl(castle, 0.05, 0.05, 2, Dk, x, tall + 4.8, 0.5, 6); const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), sm(0xd8302a, { side: THREE.DoubleSide })); fl.position.set(x + 0.6, tall + 5.4, 0.5); castle.add(fl);
      for (let k = 0; k < 3; k++) { const wnd = box(castle, 0.5, 0.9, 0.1, Dk, x, tall * (0.35 + k * 0.2), 2.65); } }
    const gate = box(castle, 3, 4, 0.2, sm(0x4a3020), 0, 2, 1.55); }
  // hills
  for (const [x, z, r, h, c] of [[-30, -45, 22, 7, 0x6a9a44], [30, -50, 26, 9, 0x5f8e3c], [-5, -60, 30, 10, 0x77a44c], [45, -30, 18, 6, 0x6a9a44], [-45, -25, 18, 6, 0x5f8e3c]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), sm(c, { roughness: 1 })); m.scale.y = h / r; m.position.set(x, -0.2, z); m.receiveShadow = true; G.add(m); }
  // trees
  const tree = (x, z, s) => { const t = new THREE.Group(); cyl(t, 0.12 * s, 0.18 * s, 1.4 * s, sm(0x6a4424), 0, 0.7 * s, 0, 8); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry((0.9 - i * 0.1) * s, 2), sm([0x4a8a34, 0x5a9a3a, 0x3f7a2e][i % 3], { roughness: 0.9 })); b.position.set((hash(i + x) - 0.5) * 0.7 * s, (1.8 + i * 0.35) * s, (hash(i * 3 + z) - 0.5) * 0.7 * s); t.add(b); } t.position.set(x, 0, z); G.add(shadowAll(t)); };
  for (const [x, z, s] of [[-16, -14, 1.6], [-19, -9, 1.3], [17, -16, 1.7], [20, -10, 1.4], [-24, -22, 1.8], [25, -24, 2], [12, -26, 1.5], [-12, -28, 1.6]]) tree(x, z, s);
  // tents (striped cones)
  const tent = (x, z, c1, c2, s = 1) => { const T = canvasTex(512, 256, (g, w, h) => { for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? c1 : c2; g.fillRect(i * w / 12, 0, w / 12 + 1, h); } });
    const t = new THREE.Group(); const body = new THREE.Mesh(new THREE.CylinderGeometry(1.4 * s, 1.4 * s, 1.3 * s, 24), new THREE.MeshStandardMaterial({ map: T, roughness: 0.8 })); body.position.y = 0.65 * s; t.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.65 * s, 1.5 * s, 24), new THREE.MeshStandardMaterial({ map: T, roughness: 0.8 })); roof.position.y = 2.05 * s; t.add(roof);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(0.7 * s, 1.1 * s), sm(0x2a2018)); door.position.set(0, 0.55 * s, 1.405 * s); t.add(door);
    cyl(t, 0.03, 0.03, 0.8 * s, sm(0x5a3a20), 0, 3.1 * s, 0, 6); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), sm(c1, { side: THREE.DoubleSide })); f.position.set(0.25, 3.35 * s, 0); t.add(f);
    t.position.set(x, 0, z); G.add(shadowAll(t)); return t; };
  tent(5.5, -7, '#2a5ad8', '#f2e6c8'); tent(9, -11, '#2a5ad8', '#f2c21f', 1.2); tent(-12, -9, '#d8302a', '#f2e6c8', 1.1); tent(-15.5, -13, '#d8302a', '#2a2420', 1.2);
  // palisade fence
  { const W = sm(0x8a5a32, { roughness: 0.9 }); for (let i = 0; i < 26; i++) { const x = 3 + i * 0.36; const p = cyl(G, 0.15, 0.15, 1.6 + hash(i) * 0.3, W, x, 0.8, -15 + Math.sin(i * 0.3) * 0.5, 8); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.3, 8), W); tip.position.set(x, 1.75 + hash(i) * 0.3, p.position.z); G.add(tip); } }
  // hay bales, training dummy, banners on poles
  for (const [x, z] of [[3.2, -3.5], [4.0, -3.2], [-3.4, -4.5]]) { const b = cyl(G, 0.4, 0.4, 0.8, sm(0xd8b860, { roughness: 1 }), x, 0.4, z, 18); b.rotation.z = Math.PI / 2; b.castShadow = true; }
  const poles = [];
  for (const [x, z, c] of [[-4.2, -6, '#d8302a'], [6.5, -4.5, '#2a5ad8'], [-7.5, -10, '#d8302a'], [2.6, -10, '#2a5ad8']]) { const p = new THREE.Group(); cyl(p, 0.035, 0.035, 3.6, sm(0x5a3a20), 0, 1.8, 0, 8); const geo = new THREE.PlaneGeometry(0.9, 0.6, 10, 4); geo.translate(0.45, 0, 0); const cl = new THREE.Mesh(geo, sm(c, { side: THREE.DoubleSide, roughness: 0.8 })); cl.position.y = 3.2; p.add(cl); p.position.set(x, 0, z); G.add(shadowAll(p)); poles.push({ cl, base: geo.attributes.position.array.slice() }); }
  // stones
  for (let i = 0; i < 20; i++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08 + hash(i) * 0.14, 0), sm(0x9a948a, { flatShading: true })); s.position.set((hash(i * 3) - 0.5) * 14, 0.03, (hash(i * 7) - 0.7) * 10); s.scale.y = 0.6; if (Math.hypot(s.position.x, s.position.z) < 1.2) continue; s.castShadow = true; G.add(s); }
  // clouds (soft puffs)
  const clouds = [];
  for (let i = 0; i < 9; i++) { const c = new THREE.Group(); for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(1.6 + hash(i * 5 + k) * 1.2, 16, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.25 })); b.position.set(k * 1.8 - 3.6, Math.sin(k) * 0.5, hash(k) * 1.2); b.scale.y = 0.6; c.add(b); } c.position.set(-50 + i * 13, 18 + hash(i) * 8, -55 - hash(i * 2) * 20); G.add(c); clouds.push(c); }
  function update(t) { for (const { cl, base } of poles) { const p = cl.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = base[i * 3]; p.setZ(i, Math.sin(x * 6 - t * 5) * 0.08 * x); } p.needsUpdate = true; } clouds.forEach((c, i) => { c.position.x = -50 + i * 13 + t * 0.3; }); }
  return { G, update };
}
export function skyTex() { return canvasTex(64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4a9ae8'); gr.addColorStop(0.55, '#9fd0f5'); gr.addColorStop(1, '#e8f4e0'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, [1, 1]); }

// simple helmets for the extras (hair hidden underneath)
export function makeKettleHelm(col = 0x8a8f98) { const g = new THREE.Group(); const M = metal(col, 0.35);
  const dome = mk(new THREE.SphereGeometry(0.345, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), M, g, 0, 0.38, 0); dome.scale.set(1, 0.95, 1.0);
  const rim = mk(new THREE.CylinderGeometry(0.47, 0.49, 0.03, 32), M, g, 0, 0.4, 0);
  const nasal = mk(RB(0.05, 0.22, 0.03, 0.01), M, g, 0, 0.32, 0.33); nasal.rotation.x = -0.15;
  return g; }
export function makeHood(col) { const g = new THREE.Group(); const M = sm(col, { roughness: 0.85 });
  const h = mk(new THREE.SphereGeometry(0.36, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), M, g, 0, 0.3, -0.03); h.rotation.x = -0.5; h.scale.set(1.0, 1.08, 1.02);
  const tip = mk(new THREE.ConeGeometry(0.14, 0.32, 16), M, g, 0, 0.52, -0.3); tip.rotation.x = -1.9;
  return g; }
