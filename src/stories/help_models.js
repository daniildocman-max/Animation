// Models for «Знак о помощи»: flat palm fronds for the HELP letters, letter strokes, sand grooves, seaplane (prop plane + floats),
// stones, message-in-a-bottle «ПОДПИШИСЬ», stick.
import * as THREE from 'three';
import { rng, hash, canvasTex, lerp } from '../lib.js';
import { V3, sm, metal, box, cyl, shadowAll, makePlane } from './plane_models.js';
import { makePalm, makeFrond, makeStarfish, makeShell, makeCrab } from './raft_models.js';
export { V3, sm, metal, box, cyl, shadowAll, makePalm, makeFrond, makeStarfish, makeShell, makeCrab };

// ---------- letters: strokes in letter space (u right, v up), metres ----------
const LW = 2.2, LH = 3.2, GAP = 0.65;
function arcPts(cx, cy, r, a0, a1, n = 10) { const o = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return o; }
const GLYPH = {
  H: [[[0, 0], [0, LH]], [[0, LH / 2], [LW, LH / 2]], [[LW, LH], [LW, 0]]],
  E: [[[LW - 0.15, LH], [0, LH], [0, 0], [LW - 0.15, 0]], [[0, LH / 2], [LW - 0.5, LH / 2]]],
  L: [[[0, LH], [0, 0], [LW - 0.2, 0]]],
  P: [[[0, 0], [0, LH], [1.25, LH], ...arcPts(1.25, LH - 0.82, 0.82, Math.PI / 2, -Math.PI / 2, 12), [0, LH - 1.64]]],
  S: null, O: null,
};
// word -> list of strokes (world xz polylines). origin: (x0, z0) = bottom-left of the word; v grows toward -z.
export function wordStrokes(word, x0, z0, scale = 1, glyphs = GLYPH) {
  const out = []; let cx = x0;
  for (const ch of word) { for (const st of glyphs[ch]) out.push(st.map(([u, v]) => [cx + u * scale, z0 - v * scale])); cx += (LW + GAP) * scale; }
  return out;
}
export const HELP_W = 4 * LW + 3 * GAP, HELP_H = LH;
// small SOS glyphs (drawn with a stick): S as a smooth curve, O as an ellipse
export function sosStrokes(x0, z0, h = 0.9) {
  const w = h * 0.62, S = [];
  const sPts = (cx) => { const o = []; for (let i = 0; i <= 24; i++) { const u = i / 24; const a = lerp(-0.6, Math.PI * 2.6, u) ; // param of an S: two arcs
      const top = u < 0.5; const k = top ? u / 0.5 : (u - 0.5) / 0.5; const ang = top ? lerp(0.15 * Math.PI, 1.5 * Math.PI, k) : lerp(0.5 * Math.PI, -0.85 * Math.PI, k);
      const cy = top ? h * 0.75 : h * 0.25; o.push([cx + w / 2 + Math.cos(ang) * w / 2, cy + Math.sin(ang) * h / 4]); void a; } return o; };
  const oPts = (cx) => { const o = []; for (let i = 0; i <= 28; i++) { const a = Math.PI / 2 + i / 28 * Math.PI * 2; o.push([cx + w / 2 + Math.cos(a) * w / 2, h / 2 + Math.sin(a) * h / 2]); } return o; };
  let cx = 0; for (const ch of 'SOS') { S.push((ch === 'S' ? sPts(cx) : oPts(cx)).map(([u, v]) => [x0 + u, z0 - v])); cx += w + h * 0.3; }
  return S;
}
// resample strokes into a single path with pen flags: [{x, z, pen, d}] (d = cumulative distance incl. pen-up moves)
export function strokePath(strokes, step = 0.1) {
  const out = []; let d = 0, prev = null;
  for (const st of strokes) {
    if (prev) { const [x, z] = st[0]; const L = Math.hypot(x - prev[0], z - prev[1]); const n = Math.max(1, Math.round(L / step)); for (let i = 1; i <= n; i++) { const u = i / n; d += L / n; out.push({ x: lerp(prev[0], x, u), z: lerp(prev[1], z, u), pen: false, d }); } }
    else out.push({ x: st[0][0], z: st[0][1], pen: true, d });
    for (let k = 1; k < st.length; k++) { const [ax, az] = st[k - 1], [bx, bz] = st[k]; const L = Math.hypot(bx - ax, bz - az); const n = Math.max(1, Math.round(L / step)); for (let i = 1; i <= n; i++) { const u = i / n; d += L / n; out.push({ x: lerp(ax, bx, u), z: lerp(az, bz, u), pen: true, d }); } }
    prev = st[st.length - 1];
  }
  return out;
}
export function pathAt(P, k) { // k in [0,1] of total length -> point
  const D = P[P.length - 1].d * Math.min(1, Math.max(0, k)); let lo = 0, hi = P.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].d < D) lo = m; else hi = m; }
  const a = P[lo], b = P[hi]; const u = b.d > a.d ? (D - a.d) / (b.d - a.d) : 0; return { x: lerp(a.x, b.x, u), z: lerp(a.z, b.z, u), pen: b.pen, dx: b.x - a.x, dz: b.z - a.z };
}

// groove in the sand: ribbon along pen-down segments of a path; reveal by fraction (setDrawRange). terrainY(x,z) gives the sand height.
export function makeGroove(P, width, terrainY, color = 0x9a7a50) {
  const pos = [], col = [], idx = [], dist = []; let v = 0; const c0 = new THREE.Color(color), c1 = new THREE.Color(0xf6e8c8);
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if (!b.pen) continue; const dx = b.x - a.x, dz = b.z - a.z; const L = Math.hypot(dx, dz) || 1; const nx = -dz / L * width / 2, nz = dx / L * width / 2;
    // 4 verts per segment: left rim, centre (dark), right rim ... use 2 quads: rim->centre->rim
    for (const p of [a, b]) for (const [s, c] of [[1, c1], [0, c0], [-1, c1]]) { pos.push(p.x + nx * s, terrainY(p.x, p.z) + 0.012 - (s === 0 ? 0.004 : 0), p.z + nz * s); col.push(c.r, c.g, c.b); dist.push(p.d); }
    idx.push(v, v + 3, v + 1, v + 1, v + 3, v + 4, v + 1, v + 4, v + 2, v + 2, v + 4, v + 5); v += 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.receiveShadow = true; m.renderOrder = 1;
  // segment end distances, for reveal by path distance
  const segD = []; for (let i = 1; i < P.length; i++) if (P[i].pen) segD.push(P[i].d);
  m.userData.reveal = (D) => { let n = 0; while (n < segD.length && segD[n] <= D) n++; g.setDrawRange(0, n * 12); m.visible = n > 0; };
  return m;
}

// flat palm frond lying on the ground, along +x from the origin, slightly arched; ~L long
let _frondTex = null;
function frondTex() {
  if (_frondTex) return _frondTex;
  _frondTex = canvasTex(256, 96, (c, w, h) => { c.clearRect(0, 0, w, h); const r = rng(5);
    for (let i = 0; i < 26; i++) { const x = 8 + i * 9.2; const L = Math.sin(Math.min(1, (x / w) * 1.12) * Math.PI) * h * 0.47 + 4; for (const s of [-1, 1]) { c.strokeStyle = ['#2f8a2e', '#3c9c36', '#2a7a28'][i % 3]; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, h / 2); c.quadraticCurveTo(x + 6, h / 2 + s * L * 0.5, x + 14 + r() * 4, h / 2 + s * L); c.stroke(); c.strokeStyle = 'rgba(190,230,120,0.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 1, h / 2); c.quadraticCurveTo(x + 6, h / 2 + s * L * 0.5, x + 13, h / 2 + s * L * 0.95); c.stroke(); } }
    c.strokeStyle = '#c8b860'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); });
  _frondTex.anisotropy = 8; return _frondTex;
}
let _frondGeo = null;
export function makeFlatFrond(L = 1.25, W = 0.62) {
  if (!_frondGeo) { const g = new THREE.PlaneGeometry(1, 1, 10, 2); g.rotateX(-Math.PI / 2); g.translate(0.5, 0, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, Math.sin(x * Math.PI) * 0.06 + Math.abs(z) * 0.08); } g.computeVertexNormals(); _frondGeo = g; }
  const m = new THREE.Mesh(_frondGeo, new THREE.MeshStandardMaterial({ map: frondTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75 }));
  m.scale.set(L, 1, W); m.castShadow = true; m.receiveShadow = true; return m;
}
export const frondMat = () => new THREE.MeshStandardMaterial({ map: frondTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75 });

// small stone (rounded, flattened)
export function makeStone(s = 0.12, seed = 1) {
  const g = new THREE.IcosahedronGeometry(s, 2); const p = g.attributes.position; const r = rng(seed + 3);
  const k = [0.85 + r() * 0.4, 0.55 + r() * 0.2, 0.8 + r() * 0.3]; for (let i = 0; i < p.count; i++) { const n = 1 + (hash(i * 7 + seed) - 0.5) * 0.12; p.setXYZ(i, p.getX(i) * k[0] * n, p.getY(i) * k[1] * n, p.getZ(i) * k[2] * n); } g.computeVertexNormals();
  const tone = [0x8a8a86, 0x9a948a, 0x7a7e80, 0xa8a298][seed % 4];
  const m = new THREE.Mesh(g, sm(tone, { roughness: 0.85 })); m.castShadow = true; m.receiveShadow = true; return m;
}

// glass bottle with a rolled note «ПОДПИШИСЬ» (lying along +x)
export function makeMessageBottle() {
  const g = new THREE.Group();
  const pts = [[0, -0.22], [0.08, -0.22], [0.09, -0.2], [0.09, 0.06], [0.05, 0.13], [0.03, 0.17], [0.03, 0.23], [0, 0.23]].map(([x, y]) => new THREE.Vector2(x, y));
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x7ad8b0, roughness: 0.05, transparent: true, opacity: 0.3, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  const b = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), glass); b.renderOrder = 3; g.add(b);
  const cork = cyl(g, 0.028, 0.03, 0.06, sm(0xb07a48), 0, 0.25, 0, 12);
  const noteT = canvasTex(512, 160, (c, w, h) => { c.fillStyle = '#f4e8c8'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(120,90,50,0.35)'; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#b8201a'; c.font = '900 92px Mont, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', w / 2, h / 2 + 4); });
  const note = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 24, 1, true), new THREE.MeshStandardMaterial({ map: noteT, roughness: 0.8, side: THREE.DoubleSide }));
  note.position.y = -0.06; note.rotation.y = -Math.PI / 2; g.add(note);
  const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.008, 6, 20), sm(0xe8302a)); ribbon.rotation.x = Math.PI / 2; ribbon.position.y = 0.04; g.add(ribbon);
  g.rotation.z = -Math.PI / 2; const w = new THREE.Group(); w.add(g); void cork; return w;
}

// a stick for drawing in the sand (along local -y from the hand)
export function makeStick() { const g = new THREE.Group(); const m = sm(0x8a6038, { roughness: 0.9 }); const s = cyl(g, 0.018, 0.012, 1.0, m, 0, -0.42, 0, 7); s.castShadow = true; const tw = cyl(g, 0.008, 0.004, 0.16, m, 0.04, -0.05, 0, 5); tw.rotation.z = -0.6; return g; }

// seaplane: prop plane scaled down + two floats; origin at the water line under the plane centre; nose = +x
export function makeSeaplane(scale = 0.32) {
  const root = new THREE.Group();
  const p = makePlane({ type: 'prop', name: 'СПАСАТЕЛИ', stripe: '#e8302a', stripe2: '#ffd21f', letter: 'S', reg: 'SOS-911', seed: 5 });
  p.userData.gear.visible = false; p.userData.bow.visible = false; p.userData.ribbon.visible = false;
  p.scale.setScalar(scale); p.position.y = 0.2; root.add(p);
  const white = sm(0xf2f4f7, { roughness: 0.35 }), red = sm(0xe8302a, { roughness: 0.4 }), strut = metal(0x9aa2ac, 0.35);
  for (const s of [1, -1]) {
    const fl = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 3.6, 8, 18), white); fl.rotation.z = Math.PI / 2; fl.scale.set(1, 1, 0.9); fl.position.set(0.15, 0.24, s * 1.05); root.add(fl);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.205, 16, 10), red); tip.scale.set(1.6, 1, 0.9); tip.position.set(2.05, 0.26, s * 1.05); root.add(tip);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.12, 18), red); stripe.rotation.z = Math.PI / 2; stripe.position.set(-0.6, 0.24, s * 1.05); stripe.scale.set(1, 1, 0.9); root.add(stripe);
    for (const dx of [-0.55, 0.75]) { const st = cyl(root, 0.035, 0.035, 0.75, strut, dx, 0.68, s * 0.72, 8); st.rotation.x = -s * 0.55; }
  }
  shadowAll(root);
  root.userData = { plane: p, props: p.userData.props, scale };
  return root;
}
