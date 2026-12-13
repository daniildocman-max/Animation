// Models for «Как выжить в лифте»: building section with an elevator shaft (40 floors), elevator cabin with a cutaway front,
// ropes (main + safety) that can snap, guide rails, spring buffers in the pit, landing doors, rooms, props (coffee cup, crowbar,
// sunglasses, tie, popcorn), rescuer gear.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, hash, rng, canvasTex } from '../lib.js';
import * as TX from '../tex.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
import { makePhone } from './tornado_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll, makePhone };

// ---------- layout ----------
export const L = {
  FH: 3.0, NF: 40, SLAB: 0.3,           // floor height, number of floors, slab thickness
  SX: 1.35, SW: 0.25, SD: 2.6,          // shaft inner half-width, wall thickness, depth (z from -SD to 0)
  CX: 1.05, CZ0: -2.3, CZ1: -0.12, CH: 2.3, CT: 0.05, CF: 0.12, // cabin inner half-width, inner z range, inner height, wall + floor thickness
  DZ0: -1.75, DZ1: -0.75, DH: 2.1,      // door opening (z range) and height (cabin + landing, right side)
  BX0: -7.6, BX1: 8.6, BZ: -5.2,        // building section extent, room back wall
  PIT: -1.7, BUF: -0.32, TOP: 121,      // pit floor, spring buffer rest top, shaft ceiling
  RAILX: 1.24, RAILZL: -1.2, RAILZR: -2.15,
};
export const floorY = (k) => (k - 1) * L.FH;

// ---------- small helpers ----------
const lbl = (str, w, h, bg, fg, font = 800, pad = 0.8) => canvasTex(w, h, (c) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.font = `${font} ${Math.floor(h * pad)}px Mont`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(str, w / 2, h / 2 + h * 0.04); });
function addG(bucket, key, geo) { (bucket[key] ||= []).push(geo); }
const bx = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
function worldUV(g, s = 2) { // box-projected world UVs (for merged static geometry)
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ay > 0.5) uv.setXY(i, x / s, z / s); else if (ax > 0.5) uv.setXY(i, z / s, y / s); else uv.setXY(i, x / s, y / s); }
  return g;
}

// ================= BUILDING (static, merged) =================
export function makeBuilding() {
  const G = new THREE.Group(); const B = {}; const r = rng(5);
  const { FH, NF, SLAB, SX, SW, SD, BX0, BX1, BZ, DZ0, DZ1, DH, PIT, TOP } = L; const xw = SX + SW;
  const conc = TX.concrete(3, '#b4ada2'); const concM = new THREE.MeshStandardMaterial({ map: conc.map, bumpMap: conc.bump, bumpScale: 0.8, roughness: 0.9 });
  const shaftT = TX.concrete(9, '#8e8a84'); const shaftM = new THREE.MeshStandardMaterial({ map: shaftT.map, bumpMap: shaftT.bump, bumpScale: 1.2, roughness: 0.92 });
  // section-face hatch (cut concrete): light grey with diagonal hatching
  const cutT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#c9c3b8'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(90,84,76,0.45)'; c.lineWidth = 5; for (let i = -h; i < w; i += 36) { c.beginPath(); c.moveTo(i, h); c.lineTo(i + h, 0); c.stroke(); } const q = rng(2); for (let i = 0; i < 220; i++) { c.fillStyle = `rgba(80,74,66,${0.2 + q() * 0.3})`; c.beginPath(); c.arc(q() * w, q() * h, 1 + q() * 3, 0, 7); c.fill(); } });
  const cutM = new THREE.MeshStandardMaterial({ map: cutT, roughness: 0.9 });
  const parT = TX.planks(4, ['#b07a48', '#a06a3a', '#ba8452', '#9a6436'], true); const parM = new THREE.MeshStandardMaterial({ map: parT.map, roughness: 0.7 });
  const tileT = TX.tiles(11, '#d8d2c6', '#b8b0a2'); const tileM = new THREE.MeshStandardMaterial({ map: tileT.map, roughness: 0.6 });
  const ceilM = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.9 });
  const papers = [['#f2d9a8', '#e2c088'], ['#bfe0d0', '#a2ccb8'], ['#f0c0b8', '#e0a8a0'], ['#c8d4f0', '#aebce0'], ['#f4e6a0', '#e2d080']].map(([a, b], i) => new THREE.MeshStandardMaterial({ roughness: 0.85, map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = b; for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 12, h); c.fillStyle = 'rgba(255,255,255,0.35)'; for (let y = 16; y < h; y += 64) for (let x = (y / 64 % 2) * 16 + 10; x < w; x += 32) { c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); } }) }));
  const corT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#e8e2d2'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a8a6a'; c.fillRect(0, h * 0.62, w, h * 0.38); c.fillStyle = '#c8a050'; c.fillRect(0, h * 0.6, w, 10); const q = rng(8); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${q() > 0.5 ? '255,255,255' : '0,0,0'},0.05)`; c.fillRect(q() * w, q() * h, 3, 3); } });
  const corM = new THREE.MeshStandardMaterial({ map: corT, roughness: 0.8 });
  const doorM = metal(0xb8bcc2, 0.3); const doorFrameM = metal(0x7a7e86, 0.35);
  // slabs between floors (left and right of the shaft) + ground below floor 1
  for (let k = 1; k <= NF + 1; k++) { const y = floorY(k);
    addG(B, 'conc', worldUV(bx(-xw - BX0, SLAB, -BZ, (BX0 - xw) / 2, y - SLAB / 2, BZ / 2)));
    addG(B, 'conc', worldUV(bx(BX1 - xw, SLAB, -BZ, (BX1 + xw) / 2, y - SLAB / 2, BZ / 2)));
    addG(B, 'cut', worldUV(bx(-xw - BX0, SLAB, 0.01, (BX0 - xw) / 2, y - SLAB / 2, 0.005), 1.2));
    addG(B, 'cut', worldUV(bx(BX1 - xw, SLAB, 0.01, (BX1 + xw) / 2, y - SLAB / 2, 0.005), 1.2));
    if (k <= NF) { // floors and ceilings of rooms
      addG(B, k % 2 ? 'par' : 'tile', worldUV(bx(-xw - BX0, 0.01, -BZ, (BX0 - xw) / 2, y + 0.005, BZ / 2), 2.5));
      addG(B, 'tile', worldUV(bx(BX1 - xw, 0.01, -BZ, (BX1 + xw) / 2, y + 0.005, BZ / 2), 2));
      addG(B, 'ceil', bx(-xw - BX0, 0.01, -BZ, (BX0 - xw) / 2, y + FH - SLAB - 0.005, BZ / 2)); addG(B, 'ceil', bx(BX1 - xw, 0.01, -BZ, (BX1 + xw) / 2, y + FH - SLAB - 0.005, BZ / 2));
      // back walls: apartment wallpaper (left), corridor paint (right)
      const pw = new THREE.PlaneGeometry(-xw - BX0, FH - SLAB); pw.translate((BX0 - xw) / 2, y + (FH - SLAB) / 2, BZ); addG(B, 'paper' + (k * 7 % 5), pw);
      const cw = new THREE.PlaneGeometry(BX1 - xw, FH - SLAB); { const uv = cw.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (BX1 - xw) / 2.7, uv.getY(i)); } cw.translate((BX1 + xw) / 2, y + (FH - SLAB) / 2, BZ); addG(B, 'cor', cw);
      // outer walls
      addG(B, 'conc', worldUV(bx(0.3, FH, -BZ, BX0 - 0.15, y + FH / 2 - SLAB, BZ / 2))); addG(B, 'conc', worldUV(bx(0.3, FH, -BZ, BX1 + 0.15, y + FH / 2 - SLAB, BZ / 2)));
      addG(B, 'cut', worldUV(bx(0.3, FH - SLAB, 0.01, BX0 - 0.15, y + (FH - SLAB) / 2, 0.005), 1.2)); addG(B, 'cut', worldUV(bx(0.3, FH - SLAB, 0.01, BX1 + 0.15, y + (FH - SLAB) / 2, 0.005), 1.2));
    }
  }
  // ground under floor 1 (section) and the pit
  addG(B, 'cut', worldUV(bx(BX0 - 10 - (-xw), 12, 0.01, (BX0 - 10 - xw) / 2, -SLAB - 6, 0.005), 1.2));
  addG(B, 'cut', worldUV(bx(BX1 + 10 - xw, 12, 0.01, (BX1 + 10 + xw) / 2, -SLAB - 6, 0.005), 1.2));
  addG(B, 'cut', worldUV(bx(2 * xw, 12 + PIT, 0.01, 0, PIT - (12 + PIT) / 2, 0.005), 1.2));
  addG(B, 'shaft', worldUV(bx(2 * SX, 0.2, SD, 0, PIT - 0.1, -SD / 2)));
  // shaft walls: left full height, back full height, right with door openings per floor; cut faces
  const H0 = PIT - 0.3, H1 = TOP + 0.3;
  addG(B, 'shaft', worldUV(bx(SW, H1 - H0, SD + SW, -SX - SW / 2, (H0 + H1) / 2, -(SD + SW) / 2)));
  addG(B, 'shaft', worldUV(bx(2 * xw, H1 - H0, SW, 0, (H0 + H1) / 2, -SD - SW / 2)));
  addG(B, 'cut', worldUV(bx(SW, H1 - H0, 0.01, -SX - SW / 2, (H0 + H1) / 2, 0.005), 1.2));
  addG(B, 'cut', worldUV(bx(SW, H1 - H0, 0.01, SX + SW / 2, (H0 + H1) / 2, 0.005), 1.2));
  addG(B, 'shaft', worldUV(bx(2 * xw, 0.4, SD, 0, TOP + 0.2, -SD / 2)));
  for (let k = 0; k <= NF; k++) { // right wall around the doors: from floor k level (or pit) to next floor
    const y0 = k === 0 ? H0 : floorY(k), y1 = k === NF ? H1 : floorY(k + 1); const dTop = k === 0 ? y0 : y0 + DH;
    addG(B, 'shaft', worldUV(bx(SW, y1 - y0, -DZ1, SX + SW / 2, (y0 + y1) / 2, DZ1 / 2)));                // front pier
    addG(B, 'shaft', worldUV(bx(SW, y1 - y0, SD + SW + DZ0, SX + SW / 2, (y0 + y1) / 2, (DZ0 - SD - SW) / 2))); // back pier
    if (y1 > dTop) addG(B, 'shaft', worldUV(bx(SW, y1 - dTop, DZ1 - DZ0, SX + SW / 2, (dTop + y1) / 2, (DZ0 + DZ1) / 2)));      // lintel
  }
  const mats = { conc: concM, cut: cutM, par: parM, tile: tileM, ceil: ceilM, cor: corM, shaft: shaftM }; papers.forEach((m, i) => (mats['paper' + i] = m));
  for (const k in B) { const m = new THREE.Mesh(mergeGeometries(B[k]), mats[k]); m.receiveShadow = true; m.castShadow = k === 'conc' || k === 'shaft'; G.add(m); }

  // ---- per-floor details ----
  const landing = []; // floor 1 landing door panels (animated)
  const lampM = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xfff0c8, emissiveIntensity: 1.2 });
  const winT = canvasTex(256, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6ab0f0'); gr.addColorStop(1, '#cfe8fa'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.85)'; for (const [x, y, s] of [[60, 70, 30], [90, 60, 40], [130, 75, 28], [190, 150, 24], [215, 142, 30]]) { c.beginPath(); c.arc(x, y, s, 0, 7); c.fill(); } });
  const winGlass = new THREE.MeshBasicMaterial({ map: winT, toneMapped: true }); const frameM = sm(0xf6f4ee, { roughness: 0.5 });
  const furn = { wood: sm(0x9a6a3e), dark: sm(0x5a4a40), sofa: [sm(0xd8584a), sm(0x4a8ad8), sm(0x5ab86a), sm(0xe8a23a)], white: sm(0xf2f0ea), green: sm(0x4f9a3a), pot: sm(0xc8683a), tv: sm(0x1a1a1e, { roughness: 0.3 }), screen: new THREE.MeshBasicMaterial({ color: 0x3a6ab8 }), lamp: lampM };
  const numM = (k) => new THREE.MeshStandardMaterial({ map: lbl(String(k), 256, 256, 'rgba(0,0,0,0)', '#2a5a48'), transparent: true, roughness: 0.8 });
  const sx0 = BX0, sx1 = -xw, cx0 = xw, cx1 = BX1;
  for (let k = 1; k <= NF; k++) { const y = floorY(k); const v = k % 4; const F = new THREE.Group(); F.position.y = y; G.add(F);
    // apartment window on the back wall
    { const wx = lerpN(sx0, sx1, 0.38); const w = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), winGlass); w.position.set(wx, 1.5, BZ + 0.01); F.add(w);
      for (const [ww, hh, dx, dy] of [[1.56, 0.08, 0, 0.64], [1.56, 0.08, 0, -0.64], [0.08, 1.36, 0.74, 0], [0.08, 1.36, -0.74, 0], [0.06, 1.2, 0, 0]]) box(F, ww, hh, 0.06, frameM, wx + dx, 1.5 + dy, BZ + 0.03); box(F, 1.7, 0.06, 0.2, frameM, wx, 0.86, BZ + 0.1); }
    // furniture variants (left apartment)
    if (v === 0) { const c = furn.sofa[k % 4]; box(F, 2.0, 0.42, 0.85, c, -4.3, 0.21, BZ + 0.6, 0.06); box(F, 2.0, 0.55, 0.22, c, -4.3, 0.6, BZ + 0.2, 0.06); for (const s of [-1, 1]) box(F, 0.22, 0.6, 0.85, c, -4.3 + s * 1.0, 0.3, BZ + 0.6, 0.06); cyl(F, 0.03, 0.03, 1.5, furn.dark, -2.6, 0.75, BZ + 0.4, 8); cyl(F, 0.22, 0.3, 0.3, furn.white, -2.6, 1.55, BZ + 0.4, 16); }
    if (v === 1) { box(F, 1.3, 0.06, 0.8, furn.wood, -4.0, 0.76, -2.4); for (const [x, z] of [[-4.55, -2.1], [-3.45, -2.1], [-4.55, -2.7], [-3.45, -2.7]]) box(F, 0.06, 0.74, 0.06, furn.wood, x, 0.37, z); box(F, 0.75, 1.8, 0.7, furn.white, -2.3, 0.9, BZ + 0.4, 0.05); box(F, 0.04, 0.4, 0.04, metal(0xaaaaaa), -2.0, 1.2, BZ + 0.77); for (const x of [-4.6, -3.4]) { box(F, 0.42, 0.05, 0.42, furn.sofa[(k + 1) % 4], x, 0.45, -2.4); box(F, 0.42, 0.45, 0.05, furn.sofa[(k + 1) % 4], x, 0.7, x < -4 ? -2.4 : -2.4); } }
    if (v === 2) { box(F, 1.6, 0.4, 2.0, furn.wood, -4.4, 0.2, BZ + 1.0, 0.05); box(F, 1.5, 0.15, 1.6, furn.white, -4.4, 0.47, BZ + 1.15, 0.06); box(F, 1.5, 0.12, 0.6, furn.sofa[(k + 2) % 4], -4.4, 0.57, BZ + 1.6, 0.05); box(F, 1.6, 0.9, 0.08, furn.wood, -4.4, 0.65, BZ + 0.04); box(F, 0.45, 0.5, 0.4, furn.wood, -3.2, 0.25, BZ + 0.3); cyl(F, 0.1, 0.14, 0.3, furn.sofa[k % 4], -3.2, 0.65, BZ + 0.3, 12); }
    if (v === 3) { box(F, 1.2, 2.0, 0.35, furn.wood, -5.6, 1.0, BZ + 0.2); for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) box(F, 0.12, 0.34, 0.24, furn.sofa[(i + j) % 4], -6.05 + j * 0.17, 0.25 + i * 0.48, BZ + 0.24); box(F, 1.2, 0.5, 0.4, furn.dark, -3.0, 0.25, BZ + 0.3); box(F, 1.1, 0.65, 0.06, furn.tv, -3.0, 0.9, BZ + 0.25); const s = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.55), furn.screen); s.position.set(-3.0, 0.9, BZ + 0.29); F.add(s); }
    // ceiling lamps
    for (const x of [-4.3, 4.6]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 20), lampM); l.position.set(x, FH - SLAB - 0.04, -2.4); F.add(l); }
    // corridor (right): floor number, a plant, apartment door
    { const n = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), numM(k)); n.position.set(3.0, 1.55, BZ + 0.012); F.add(n);
      box(F, 1.0, 2.1, 0.06, sm(['#8a4a2a', '#5a3a2a', '#3a5a7a', '#7a2a2a'][k % 4]), 6.6, 1.05, BZ + 0.03); box(F, 0.06, 0.06, 0.08, metal(0xd8b040), 6.25, 1.0, BZ + 0.08);
      const plant = new THREE.Group(); cyl(plant, 0.2, 0.15, 0.4, furn.pot, 0, 0.2, 0, 14); for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), furn.green); b.position.set(Math.cos(i * 1.3) * 0.12, 0.6 + i * 0.12, Math.sin(i * 1.3) * 0.1); plant.add(b); } plant.position.set(4.6, 0, BZ + 0.5); F.add(plant); }
    // landing doors (right shaft wall) + frame
    { const p0 = new THREE.Mesh(RB(0.05, DH, (DZ1 - DZ0) / 2, 0.01), doorM), p1 = p0.clone(); p0.position.set(SX + SW + 0.03, DH / 2, DZ0 + (DZ1 - DZ0) * 0.25); p1.position.set(SX + SW + 0.03, DH / 2, DZ0 + (DZ1 - DZ0) * 0.75); F.add(p0, p1);
      box(F, 0.06, 0.1, DZ1 - DZ0 + 0.2, doorFrameM, SX + SW + 0.04, DH + 0.05, (DZ0 + DZ1) / 2); for (const z of [DZ0 - 0.05, DZ1 + 0.05]) box(F, 0.06, DH + 0.1, 0.1, doorFrameM, SX + SW + 0.04, DH / 2, z);
      // call button
      box(F, 0.04, 0.2, 0.12, metal(0x9a9ea6), SX + SW + 0.03, 1.1, DZ1 + 0.3); box(F, 0.05, 0.05, 0.05, new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xff9a20, emissiveIntensity: 0.6 }), SX + SW + 0.05, 1.1, DZ1 + 0.3);
      if (k === 1) landing.push(p0, p1); }
    // section-cut room partition between apartment and corridor? (shaft walls already)
  }
  // shaft details: rails, wall numbers inside the shaft (stencil), cable anchor plates at the top
  { const railM = metal(0x5a5e66, 0.4); const rails = []; for (const [x, z] of [[-L.RAILX, L.RAILZL], [L.RAILX, L.RAILZR]]) { const s = Math.sign(x); rails.push(bx(0.06, H1 - H0, 0.12, x, (H0 + H1) / 2, z), bx(0.14, H1 - H0, 0.025, x + s * 0.05, (H0 + H1) / 2, z)); }
    const rm = new THREE.Mesh(mergeGeometries(rails), railM); rm.receiveShadow = true; G.add(rm);
    const brk = []; for (let y = 0; y < TOP; y += 1.5) for (const [x, z] of [[-L.RAILX, L.RAILZL], [L.RAILX, L.RAILZR]]) brk.push(bx(0.14, 0.08, 0.14, x + Math.sign(x) * 0.07, y, z)); G.add(new THREE.Mesh(mergeGeometries(brk), metal(0x4a4e56, 0.5)));
    for (let k = 1; k <= NF; k++) { const n = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.5), new THREE.MeshStandardMaterial({ map: lbl(String(k), 256, 160, 'rgba(0,0,0,0)', '#f2d21f'), transparent: true, roughness: 0.9 })); n.position.set(-0.6, floorY(k) + 2.5, -SD + 0.01); G.add(n); } }
  // pit: spring buffers
  const buffers = [];
  for (const x of [-0.55, 0.55]) { const b = makeBuffer(); b.position.set(x, PIT, -1.25); G.add(b); buffers.push(b); }
  G.userData = { landing, buffers };
  return G;
}
const lerpN = (a, b, t) => a + (b - a) * t;

// spring buffer: base + piston + helix; set height via userData.setTop(yWorldTop)
export function makeBuffer() {
  const g = new THREE.Group(); const base = cyl(g, 0.18, 0.2, 0.12, metal(0x3a3a40, 0.5), 0, 0.06, 0, 18); base.castShadow = true;
  const pts = []; for (let i = 0; i <= 200; i++) { const a = i / 200 * Math.PI * 2 * 9; pts.push(V3(Math.cos(a) * 0.12, i / 200, Math.sin(a) * 0.12)); }
  const spring = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, 0.018, 6), metal(0xe8c21f, 0.4)); spring.position.y = 0.12; g.add(spring);
  const cap = cyl(g, 0.16, 0.16, 0.06, metal(0x2a2a30, 0.5), 0, 0, 0, 18); const pad = cyl(g, 0.13, 0.13, 0.04, sm(0x1a1a1a), 0, 0, 0, 18);
  const restH = -L.PIT + L.BUF - 0.22; // spring height at rest
  g.userData.setTop = (yTop) => { const h = Math.max(0.12, Math.min(restH, yTop - L.PIT - 0.22)); spring.scale.y = h; cap.position.y = 0.12 + h + 0.03; pad.position.y = cap.position.y + 0.05; };
  g.userData.setTop(99); shadowAll(g); return g;
}

// ================= CABIN =================
export function makeCabin() {
  const g = new THREE.Group(); const { CX, CZ0, CZ1, CH, CT, CF, DZ0, DZ1, DH } = L;
  const panT = canvasTex(1024, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#c8ccd2'); gr.addColorStop(0.5, '#e4e8ec'); gr.addColorStop(1, '#bcc0c8'); c.fillStyle = gr; c.fillRect(0, 0, w, h); const q = rng(4); for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(${q() > 0.5 ? '255,255,255' : '80,84,92'},0.08)`; c.fillRect(q() * w, q() * h, 1 + q() * 60, 1); } c.strokeStyle = 'rgba(70,74,82,0.6)'; c.lineWidth = 4; for (let x = w / 3; x < w; x += w / 3) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } });
  const wallM = new THREE.MeshStandardMaterial({ map: panT, roughness: 0.35, metalness: 0.35 });
  const woodT = TX.woodPanel(6); const woodM = new THREE.MeshStandardMaterial({ map: woodT.map, roughness: 0.6, color: 0xe8c8a0 });
  const floorT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#4a4a52'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = (y / 32 % 2) * 16; x < w; x += 32) { c.fillStyle = '#5a5a62'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); } });
  const floorM = new THREE.MeshStandardMaterial({ map: floorT, roughness: 0.7 });
  const trimM = metal(0x9aa0a8, 0.3); const steelM = metal(0x6a6e76, 0.45);
  const W = 2 * CX, D = CZ1 - CZ0, zc = (CZ0 + CZ1) / 2;
  // floor slab (top at y=0) + sill
  const floor = box(g, W + 2 * CT, CF, D + CT, floorM, 0, -CF / 2, zc - CT / 2); floor.receiveShadow = true;
  box(g, W + 2 * CT + 0.04, 0.05, 0.04, trimM, 0, -CF + 0.02, CZ1 + 0.02);
  // back wall: wood lower panel + steel upper + handrail + mirror
  const back = new THREE.Group(); g.add(back);
  box(back, W, CH, CT, wallM, 0, CH / 2, CZ0 - CT / 2); box(back, W, 0.9, 0.02, woodM, 0, 0.45, CZ0 + 0.01);
  const mir = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.1), new THREE.MeshStandardMaterial({ color: 0xdce8f0, roughness: 0.05, metalness: 0.95 })); mir.position.set(-0.45, 1.5, CZ0 + 0.017); back.add(mir); box(back, 0.96, 1.16, 0.015, trimM, -0.45, 1.5, CZ0 + 0.006);
  { const hr = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, W - 0.3, 12), trimM); hr.rotation.z = Math.PI / 2; hr.position.set(0, 0.95, CZ0 + 0.09); back.add(hr); for (const x of [-0.8, 0.8]) box(back, 0.03, 0.03, 0.09, trimM, x, 0.95, CZ0 + 0.045); }
  // graffiti «ПОДПИШИСЬ» scratched on the wood panel
  { const gt = canvasTex(512, 160, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(255,240,220,0.8)'; c.lineWidth = 3; c.font = '800 72px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(w / 2, h / 2); c.rotate(-0.06); c.strokeText('ПОДПИШИСЬ', 0, 0); c.restore(); c.beginPath(); c.moveTo(60, 130); c.lineTo(440, 120); c.stroke(); c.strokeStyle = 'rgba(40,20,10,0.6)'; c.lineWidth = 2; c.font = '800 40px Mont'; c.strokeText('♥ ДОКМАН', 380, 40); });
    const gm = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.27), new THREE.MeshStandardMaterial({ map: gt, transparent: true, roughness: 0.7 })); gm.position.set(-0.45, 0.55, CZ0 + 0.022); back.add(gm); }
  // floor indicator (LED) above the mirror centre + arrow
  const indC = document.createElement('canvas'); indC.width = 256; indC.height = 128; const indT = new THREE.CanvasTexture(indC); indT.colorSpace = THREE.SRGBColorSpace;
  const ind = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshBasicMaterial({ map: indT, toneMapped: false })); ind.position.set(0.45, 2.08, CZ0 + 0.019); back.add(ind); box(back, 0.56, 0.31, 0.02, metal(0x2a2a30, 0.4), 0.45, 2.08, CZ0 + 0.005);
  let indLast = '';
  const drawInd = (str, arrow, red = 0) => { const key = str + arrow + red; if (key === indLast) return; indLast = key; const c = indC.getContext('2d'); c.fillStyle = '#120806'; c.fillRect(0, 0, 256, 128); c.fillStyle = red ? '#ff3a2a' : '#ff8a1f'; c.shadowColor = c.fillStyle; c.shadowBlur = 14; c.font = '800 96px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(str, 150, 68);
    if (arrow) { c.beginPath(); if (arrow > 0) { c.moveTo(40, 30); c.lineTo(70, 70); c.lineTo(10, 70); } else { c.moveTo(40, 100); c.lineTo(70, 56); c.lineTo(10, 56); } c.fill(); } indT.needsUpdate = true; };
  drawInd('25', 0);
  // button panel on the back wall (right)
  const panel = new THREE.Group(); panel.position.set(0.72, 1.4, CZ0 + 0.012); back.add(panel);
  box(panel, 0.3, 0.62, 0.02, metal(0xa8acb4, 0.25), 0, 0, 0.0);
  const btnM = metal(0xd8dce2, 0.3); const btnRing = new THREE.MeshStandardMaterial({ color: 0xffd080, emissive: 0xff9a20, emissiveIntensity: 0.25 });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const b = cyl(panel, 0.035, 0.035, 0.015, btnM, -0.06 + j * 0.12, 0.2 - i * 0.1, 0.012, 16); b.rotation.x = Math.PI / 2; }
  const bellBtn = cyl(panel, 0.05, 0.05, 0.02, new THREE.MeshStandardMaterial({ color: 0xffd21f, emissive: 0xffb000, emissiveIntensity: 0.2, roughness: 0.4 }), 0, -0.2, 0.015, 20); bellBtn.rotation.x = Math.PI / 2;
  { const bt = canvasTex(128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#111'; c.beginPath(); c.moveTo(34, 86); c.quadraticCurveTo(34, 30, 64, 30); c.quadraticCurveTo(94, 30, 94, 86); c.closePath(); c.fill(); c.fillRect(26, 84, 76, 10); c.beginPath(); c.arc(64, 100, 9, 0, 7); c.fill(); });
    const bi = new THREE.Mesh(new THREE.CircleGeometry(0.04, 20), new THREE.MeshBasicMaterial({ map: bt, transparent: true })); bi.position.set(0, -0.2, 0.0265); panel.add(bi); }
  const spk = new THREE.Group(); spk.position.set(0, -0.06, 0.012); panel.add(spk); for (let i = 0; i < 3; i++) box(spk, 0.16, 0.008, 0.004, sm(0x2a2a2a), 0, -i * 0.018, 0);
  // left wall
  box(g, CT, CH, D, wallM, -CX - CT / 2, CH / 2, zc); box(g, 0.02, 0.9, D, woodM, -CX + 0.01, 0.45, zc);
  // right wall with door opening + cabin door panels
  const rw = (z0, z1, y0, y1) => box(g, CT, y1 - y0, z1 - z0, wallM, CX + CT / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  rw(CZ0, DZ0, 0, CH); rw(DZ1, CZ1, 0, CH); rw(DZ0, DZ1, DH, CH); box(g, 0.02, 0.9, DZ0 - CZ0, woodM, CX - 0.01, 0.45, (CZ0 + DZ0) / 2); box(g, 0.02, 0.9, CZ1 - DZ1, woodM, CX - 0.01, 0.45, (DZ1 + CZ1) / 2);
  const dm = metal(0xc4c8ce, 0.28); const doors = [new THREE.Mesh(RB(0.035, DH, (DZ1 - DZ0) / 2, 0.008), dm), null]; doors[1] = doors[0].clone(); doors.forEach((d) => { d.position.set(CX + CT + 0.03, DH / 2, 0); g.add(d); });
  // roof + lamp + front cut trims
  const roof = box(g, W + 2 * CT, 0.08, D + CT, steelM, 0, CH + 0.04, zc - CT / 2);
  const lampM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d8, emissiveIntensity: 1.6 }); const lamp = box(g, 1.2, 0.025, 1.0, lampM, 0, CH - 0.013, zc); g.userData.lampM = lampM;
  const emM = new THREE.MeshStandardMaterial({ color: 0x601010, emissive: 0xff2010, emissiveIntensity: 0 }); const em = box(g, 0.14, 0.05, 0.14, emM, -0.75, CH - 0.03, CZ0 + 0.2); g.userData.emM = emM;
  for (const x of [-CX - CT / 2, CX + CT / 2]) box(g, CT + 0.02, CH + 0.1, 0.03, trimM, x, CH / 2, CZ1 + 0.01);
  box(g, W + 2 * CT + 0.02, 0.05, 0.03, trimM, 0, CH + 0.06, CZ1 + 0.01);
  // roof gear: rope hitch, crosshead beam, guide shoes, safety gear
  const hitch = box(g, 0.8, 0.1, 0.3, steelM, 0, CH + 0.13, -1.2); box(g, 2 * CX + 0.36, 0.14, 0.16, metal(0x3a3e46, 0.4), 0, CH + 0.28, -1.2);
  for (const [x, z] of [[-L.RAILX, L.RAILZL], [L.RAILX, L.RAILZR]]) { const s = Math.sign(x);
    box(g, Math.abs(x) - CX - 0.05, 0.12, 0.12, metal(0x3a3e46, 0.4), s * (CX + (Math.abs(x) - CX) / 2 - 0.02), CH + 0.1, z);
    box(g, Math.abs(x) - CX - 0.05, 0.12, 0.12, metal(0x3a3e46, 0.4), s * (CX + (Math.abs(x) - CX) / 2 - 0.02), -0.2, z); }
  const gearM = sm(0xf2c21f, { roughness: 0.5 }); const gears = [];
  for (const [x, z] of [[-L.RAILX, L.RAILZL], [L.RAILX, L.RAILZR]]) { const s = Math.sign(x); const gg = new THREE.Group(); gg.position.set(x - s * 0.1, -0.2, z); g.add(gg); box(gg, 0.1, 0.2, 0.24, gearM, 0, -0.1, 0); gears.push(gg); }
  // frayed rope stubs live in the rope rig; skirt under the floor (toe guard) — crumples on impact
  const skirt = box(g, W + 2 * CT, 0.25, 0.02, steelM, 0, -CF - 0.125, CZ1 - 0.02);
  shadowAll(g); lamp.castShadow = false; ind.castShadow = false;
  g.userData = { ...g.userData, doors, drawInd, panel, bellBtn, btnRing, gears, back, skirt, roof, hitch, mirror: mir };
  g.userData.setDoors = (k) => { const hw = (DZ1 - DZ0) / 2; doors[0].position.z = DZ0 + hw / 2 - k * hw * 0.95; doors[1].position.z = DZ1 - hw / 2 + k * hw * 0.95; };
  g.userData.setDoors(0);
  return g;
}

// ================= ROPES =================
// 4 main ropes (steel) + 2 safety ropes (orange) from the cabin roof up to the shaft top. Each rope can snap at time tb:
// the upper part flies up, a short frayed stub stays on the roof and swings.
export function makeRopes() {
  const g = new THREE.Group(); const steel = metal(0x8a8e94, 0.35); const safe = sm(0xff8a1f, { roughness: 0.5 });
  const R = []; const defs = [[-0.21, 0.018, steel], [-0.07, 0.018, steel], [0.07, 0.018, steel], [0.21, 0.018, steel], [-0.62, 0.014, safe], [0.62, 0.014, safe]];
  for (const [x, r, m] of defs) {
    const up = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8), m); up.geometry.translate(0, 0.5, 0); g.add(up);
    const stub = new THREE.Group(); g.add(stub); const segs = []; let par = stub;
    for (let i = 0; i < 4; i++) { const s = new THREE.Group(); s.position.y = i ? 0.32 : 0; par.add(s); const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.33, 8), m); c.position.y = 0.16; s.add(c); segs.push(s); par = s; }
    const fray = new THREE.Group(); fray.position.y = 0.32; par.add(fray); for (let k = 0; k < 6; k++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.25, r * 0.1, 0.12, 4), m); f.position.set(Math.cos(k) * r * 0.6, 0.05, Math.sin(k) * r * 0.6); f.rotation.set(Math.sin(k * 2) * 0.6, 0, Math.cos(k * 3) * 0.6); fray.add(f); }
    const upFray = fray.clone(); g.add(upFray);
    const anchor = box(g, r * 4, 0.12, r * 4, metal(0x4a4e56, 0.4), 0, 0, 0);
    R.push({ x, up, stub, segs, upFray, anchor, ph: hash(x * 13) * 6 });
  }
  shadowAll(g); R.forEach((q) => (q.up.castShadow = false));
  // update: cabin roof y, times of break (or null), current time; zr = z of the ropes
  g.userData.R = R;
  g.userData.update = (yRoof, breaks, t, zr = -1.2, sway = 1) => {
    R.forEach((q, i) => { const tb = breaks[i]; const y0 = yRoof; q.anchor.position.set(q.x, y0 + 0.06, zr);
      if (tb == null || t < tb) { q.up.visible = true; q.stub.visible = false; q.upFray.visible = false; q.up.position.set(q.x, y0 + 0.1, zr); q.up.scale.y = Math.max(0.1, L.TOP - y0); q.up.rotation.z = 0; return; }
      const u = t - tb; // stub swings, upper part recoils upwards
      q.stub.visible = true; q.stub.position.set(q.x, y0 + 0.1, zr); const sw = Math.exp(-u * 1.2) * 0.9 + 0.25 * sway;
      q.segs.forEach((s, k) => { s.rotation.set(Math.sin(t * 7 + q.ph + k) * 0.25 * sw, 0, Math.sin(t * 9 + q.ph * 2 + k * 0.7) * 0.4 * sw + (k ? 0 : (q.x < 0 ? 0.25 : -0.25))); });
      const yb = y0 + 1.4 + 16 * u + 30 * u * u; q.up.visible = yb < L.TOP; q.up.position.set(q.x + Math.sin(u * 9 + q.ph) * 0.15 * Math.exp(-u), yb, zr); q.up.scale.y = Math.max(0.01, L.TOP - yb);
      q.upFray.visible = q.up.visible; q.upFray.position.copy(q.up.position); q.upFray.rotation.set(Math.PI, 0, 0); });
  };
  return g;
}

// ================= PROPS =================
export function makeCoffee() { // paper cup, origin at the grip (middle of the cup)
  const g = new THREE.Group(); const cup = cyl(g, 0.05, 0.038, 0.14, sm(0xf6f4ee, { roughness: 0.6 }), 0, 0, 0, 20); const slv = cyl(g, 0.049, 0.043, 0.06, sm(0xa86a3a, { roughness: 0.8 }), 0, -0.005, 0, 20); slv.scale.set(1.03, 1, 1.03);
  cyl(g, 0.053, 0.053, 0.02, sm(0x2a2a2a, { roughness: 0.5 }), 0, 0.075, 0, 20); shadowAll(g); return g;
}
export function makeBlob(col = 0x6a3a1a) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 3), sm(col, { roughness: 0.2 })); m.castShadow = true; return m; }
export function makeShades() { // sunglasses; attach to head at the eyes
  const g = new THREE.Group(); const m = sm(0x111114, { roughness: 0.15, metalness: 0.4 });
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.02, 20), m); l.rotation.x = Math.PI / 2; l.scale.set(1.2, 1, 0.8); l.position.set(s * 0.11, 0, 0); g.add(l); }
  box(g, 0.1, 0.02, 0.02, m, 0, 0.03, 0); for (const s of [-1, 1]) { const a = box(g, 0.02, 0.02, 0.28, m, s * 0.235, 0.02, -0.13); a.rotation.y = s * 0.15; } return g;
}
export function makeTie() { const g = new THREE.Group(); const m = sm(0xd8302a, { roughness: 0.5 }); box(g, 0.07, 0.06, 0.03, m, 0, 0, 0, 0.01); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.02, 0.36, 4), m); b.rotation.y = Math.PI / 4; b.scale.z = 0.4; b.position.y = -0.2; g.add(b); shadowAll(g); return g; }
export function makeCrowbar() { // grip at origin, along -y
  const g = new THREE.Group(); const m = sm(0xd8302a, { roughness: 0.45, metalness: 0.3 }); const c = cyl(g, 0.018, 0.018, 0.9, m, 0, -0.25, 0, 10); const h = cyl(g, 0.016, 0.01, 0.14, metal(0x3a3a3a), 0, 0.27, 0.05, 8); h.rotation.x = 0.8; shadowAll(g); return g;
}
export function makeFlashlight() { const g = new THREE.Group(); cyl(g, 0.03, 0.03, 0.2, sm(0x2a2a30), 0, 0, 0, 12); const hd = cyl(g, 0.045, 0.032, 0.06, sm(0xf2c21f), 0, 0.12, 0, 12); const gl = new THREE.Mesh(new THREE.CircleGeometry(0.04, 16), new THREE.MeshBasicMaterial({ color: 0xfff8d0 })); gl.rotation.x = -Math.PI / 2; gl.position.y = 0.151; g.add(gl); shadowAll(g); return g; }
export function makeSign(lines, w = 0.7, h = 0.5, bg = '#ffd21f') { const t = canvasTex(512, Math.round(512 * h / w), (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = '#111'; c.lineWidth = 16; c.strokeRect(8, 8, W - 16, H - 16); c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle'; const n = lines.length; lines.forEach((s, i) => { c.font = `800 ${Math.floor(H * 0.62 / n)}px Mont`; c.fillText(s, W / 2, H * (i + 0.5) / n + 4); }); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); return m; }
