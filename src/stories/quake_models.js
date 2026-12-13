// Models for «Выживание при землетрясении»: 3-storey apartment block in section (front cut at z = 0), apartment on floor 2
// (table, chandelier, dish cabinet, window, doorway), stairwell with two flights per floor, lift doors, exterior facade with
// balconies / canopy / entrance door (shown only in the exterior shots), street props, debris, shards, cracks.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, hash, rng, canvasTex } from '../lib.js';
import * as TX from '../tex.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
import { makePhone, makeTree, makeCar, makeLamp, makeBlock } from './tornado_models.js';
import { makeSign } from './lift_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll, makePhone, makeSign };

// ---------- layout (building-local coordinates; ground = 0, front cut plane z = 0) ----------
export const Q = {
  FH: 3, SLAB: 0.25, X0: -5.4, X1: 5.6, ZB: -4.0, ZO: -4.2,      // floor height, slab, outer x, back wall inner / outer face
  PX0: 1.5, PX1: 1.7, DZ0: -1.9, DZ1: -0.9, DH: 2.1,               // partition (apartment | stairwell) + apartment doorway
  LX0: 1.7, LX1: 2.7, MX0: 4.6, MX1: 5.4,                           // landing and mid-landing x ranges
  ZA0: -1.95, ZA1: -0.25, ZB0: -3.8, ZB1: -2.05,                    // front flight (A) / back flight (B) z ranges
  NS: 9, RUN: 1.9 / 9, RISE: 1.5 / 9,                               // steps per flight
  TX: -1.5, TZ: -2.15, TW: 1.2, TD: 0.8, TH: 1.1, TT: 0.07,         // table centre, size, height, top thickness
  WX0: -0.6, WX1: 0.6, WY0: 0.95, WY1: 2.3,                         // apartment window (relative to the floor)
  EX0: 1.75, EX1: 2.65, EH: 2.2, FZ: 0.2,                           // entrance door (ground floor) + facade thickness
  BAL: { x0: 1.0, x1: 3.4, z1: 1.45 },                              // balconies above the entrance
};
export const F2 = Q.FH; // floor 2 level
// stair helpers: y of the step top under x for a flight (A: up toward +x from LX1; B: up toward -x from MX0)
export function stepTop(x, flight, base) { const { RUN, RISE, NS, LX1, MX0 } = Q; const u = flight === 'A' ? (x - LX1) / RUN : (MX0 - x) / RUN; const i = clamp(Math.floor(u), -1, NS - 1); return base + (flight === 'A' ? 0 : 1.5) + (i + 1) * RISE; }
// smooth version for walking (steps eased between treads)
export function stairY(x, flight, base) { const { RUN, RISE, NS, LX1, MX0 } = Q; const u = flight === 'A' ? (x - LX1) / RUN : (MX0 - x) / RUN; const uc = clamp(u, 0, NS); const i = Math.floor(uc); const f = uc - i; const e = f < 0.75 ? 0 : (f - 0.75) / 0.25; return base + (flight === 'A' ? 0 : 1.5) + clamp(i + 1 + e * e * (3 - 2 * e), 0, NS) * RISE * (u <= 0 ? 0 : 1); }

// ---------- helpers ----------
function addG(bucket, key, geo) { (bucket[key] ||= []).push(geo); }
const bx = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const bxr = (x0, x1, y0, y1, z0, z1) => bx(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
function worldUV(g, s = 2) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ay > 0.5) uv.setXY(i, x / s, z / s); else if (ax > 0.5) uv.setXY(i, z / s, y / s); else uv.setXY(i, x / s, y / s); }
  return g;
}
// wall slab (x0..x1, y0..y1, z0..z1) with rectangular holes [hx0, hx1, hy0, hy1] (holes split along x)
function wallHoles(B, key, x0, x1, y0, y1, z0, z1, holes, s = 2) {
  const hs = [...holes].sort((a, b) => a[0] - b[0]); let x = x0;
  for (const [hx0, hx1, hy0, hy1] of hs) { if (hx0 > x) addG(B, key, worldUV(bxr(x, hx0, y0, y1, z0, z1), s)); if (hy0 > y0) addG(B, key, worldUV(bxr(hx0, hx1, y0, hy0, z0, z1), s)); if (hy1 < y1) addG(B, key, worldUV(bxr(hx0, hx1, hy1, y1, z0, z1), s)); x = hx1; }
  if (x < x1) addG(B, key, worldUV(bxr(x, x1, y0, y1, z0, z1), s));
}
// lining plane with holes (shape) facing +z (back wall) or +x/-x (side walls)
function lining(x0, x1, y0, y1, holes, uScale = 1.6, vScale = 0) { const s = new THREE.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath();
  for (const [a, b, c, d] of holes) { const h = new THREE.Path(); h.moveTo(a, c); h.lineTo(a, d); h.lineTo(b, d); h.lineTo(b, c); h.closePath(); s.holes.push(h); }
  const g = new THREE.ShapeGeometry(s); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / uScale, vScale ? (p.getY(i) - y0) / vScale : p.getY(i) / uScale); return g; }

// ---------- textures ----------
function wallpaper(seed, a, b, dot) { const r = rng(seed); return canvasTex(512, 512, (c, w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { c.fillStyle = b; c.fillRect(x, 0, 22, h); }
  for (let y = 16; y < h; y += 64) for (let x = 43; x < w; x += 64) { c.fillStyle = dot; c.beginPath(); for (let k = 0; k < 5; k++) { const an = k / 5 * 6.283 + 0.3; c.ellipse(x + Math.cos(an) * 7, y + (y / 64 % 2) * 32 + Math.sin(an) * 7, 6, 4, an, 0, 7); } c.fill(); c.fillStyle = '#f6e8c0'; c.beginPath(); c.arc(x, y + (y / 64 % 2) * 32, 4, 0, 7); c.fill(); }
  for (let i = 0; i < 1600; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '60,40,20'},0.05)`; c.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); } }, [1, 1]); }
function crackTex(seed) { const r = rng(seed); return canvasTex(512, 512, (c, w, h) => { c.clearRect(0, 0, w, h); c.lineCap = 'round'; c.lineJoin = 'round';
  const br = (x, y, a, len, wd) => { if (wd < 0.8 || len < 6) return; c.strokeStyle = 'rgba(40,28,20,0.92)'; c.lineWidth = wd; c.beginPath(); c.moveTo(x, y); let px = x, py = y; const n = 4 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) { a += (r() - 0.5) * 0.9; px += Math.cos(a) * len / n; py += Math.sin(a) * len / n; c.lineTo(px, py); if (r() < 0.35) br(px, py, a + (r() > 0.5 ? 0.8 : -0.8), len * 0.5, wd * 0.6); } c.stroke();
    c.strokeStyle = 'rgba(255,250,240,0.35)'; c.lineWidth = wd * 0.4; c.stroke(); br(px, py, a, len * 0.6, wd * 0.7); };
  for (let k = 0; k < 3; k++) br(w / 2, h / 2, k * 2.1 + r(), 200, 9); }, [1, 1]); }
export const CRACKS = [crackTex(3), crackTex(7), crackTex(11)];
export function makeCrack(i = 0, size = 1.6) { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: CRACKS[i % 3], transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4 })); m.renderOrder = 1; return m; }

// ================= BUILDING (static, merged) =================
export function makeBuilding() {
  const G = new THREE.Group(); const B = {}; const U = {};
  const { FH, SLAB, X0, X1, ZB, ZO, PX0, PX1, DZ0, DZ1, DH, LX0, LX1, MX0, MX1, ZA0, ZA1, ZB0, ZB1, NS, RUN, RISE, WX0, WX1, WY0, WY1 } = Q;
  const conc = TX.concrete(3, '#b4ada2'); const concM = new THREE.MeshStandardMaterial({ map: conc.map, bumpMap: conc.bump, bumpScale: 0.8, roughness: 0.9 });
  const cutT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#c9c3b8'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(90,84,76,0.45)'; c.lineWidth = 5; for (let i = -h; i < w; i += 36) { c.beginPath(); c.moveTo(i, h); c.lineTo(i + h, 0); c.stroke(); } const q = rng(2); for (let i = 0; i < 220; i++) { c.fillStyle = `rgba(80,74,66,${0.2 + q() * 0.3})`; c.beginPath(); c.arc(q() * w, q() * h, 1 + q() * 3, 0, 7); c.fill(); } });
  const cutM = new THREE.MeshStandardMaterial({ map: cutT, roughness: 0.9 });
  const parT = TX.planks(4, ['#c8945a', '#bc8650', '#d09e66', '#b47e4a'], false); const parM = new THREE.MeshStandardMaterial({ map: parT.map, roughness: 0.6 });
  const tileT = TX.tiles(11, '#cfc6b4', '#9e9484'); const tileM = new THREE.MeshStandardMaterial({ map: tileT.map, roughness: 0.6 });
  const ceilM = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.9 });
  const stairT = TX.cellWall(14, '#4f7f68', '#ece6d6'); const stairM = new THREE.MeshStandardMaterial({ map: stairT.map, bumpMap: stairT.bump, bumpScale: 0.6, roughness: 0.85 });
  const papers = [wallpaper(21, '#cfe3c6', '#bdd6b2', '#e89a8a'), wallpaper(22, '#f2dcae', '#e6cc96', '#c86a5a'), wallpaper(23, '#c8d6ee', '#b4c4e2', '#f2c25a')].map((m) => new THREE.MeshStandardMaterial({ map: m, roughness: 0.85, side: THREE.DoubleSide }));
  const stepM = new THREE.MeshStandardMaterial({ map: conc.map, color: 0xd8d2c8, roughness: 0.85 });
  // ---- slabs (top at floor level) ----
  for (let k = 0; k <= 3; k++) { const y = k * FH;
    const full = k === 0 || k === 3;
    addG(B, 'conc', worldUV(bxr(X0, full ? X1 : PX1, y - SLAB, y, ZO, 0)));
    if (!full) addG(B, 'conc', worldUV(bxr(PX1, LX1, y - SLAB, y, ZO, 0)));
    addG(B, 'cut', worldUV(bxr(X0, full ? X1 : LX1, y - SLAB, y, -0.005, 0.005), 1.2));
    if (k < 3) { addG(B, 'par' + k, worldUV(bxr(X0 + 0.2, PX0, y, y + 0.01, ZB, 0), 2.5)); addG(B, 'tile', worldUV(bxr(PX1, k === 0 ? X1 - 0.2 : LX1, y, y + 0.01, ZB, 0), 1.6)); }
    if (k > 0) { addG(B, 'ceil', bxr(X0 + 0.2, PX0, y - SLAB - 0.01, y - SLAB, ZB, 0)); addG(B, 'ceil', bxr(PX1, LX1, y - SLAB - 0.01, y - SLAB, ZB, 0)); }
    if (!full) { // stairwell void: close the back/side walls at slab level (no slab there)
      addG(B, 'conc', worldUV(bxr(LX1, X1 - 0.2, y - SLAB, y, ZO, ZB)));
      const band = (w, h) => { const g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 2.7, 0.97); return g; };
      const bb = band(X1 - 0.2 - LX1, SLAB + 0.02); bb.translate((LX1 + X1 - 0.2) / 2, y - SLAB / 2, ZB + 0.005); addG(B, 'stair', bb);
      const sb = band(-ZB, SLAB + 0.02); sb.rotateY(-Math.PI / 2); sb.translate(X1 - 0.205, y - SLAB / 2, ZB / 2); addG(B, 'stair', sb);
    }
  }
  // roof parapet
  addG(B, 'conc', worldUV(bxr(X0, X1, FH * 3, FH * 3 + 0.6, ZO, ZO + 0.2))); addG(B, 'conc', worldUV(bxr(X0, X0 + 0.2, FH * 3, FH * 3 + 0.6, ZO, 0))); addG(B, 'conc', worldUV(bxr(X1 - 0.2, X1, FH * 3, FH * 3 + 0.6, ZO, 0)));
  // ---- outer walls ----
  addG(B, 'conc', worldUV(bxr(X0, X0 + 0.2, -SLAB, FH * 3, ZO, 0))); addG(B, 'conc', worldUV(bxr(X1 - 0.2, X1, -SLAB, FH * 3, ZO, 0)));
  addG(B, 'cut', worldUV(bxr(X0, X0 + 0.2, -SLAB, FH * 3 + 0.6, -0.005, 0.005), 1.2)); addG(B, 'cut', worldUV(bxr(X1 - 0.2, X1, -SLAB, FH * 3 + 0.6, -0.005, 0.005), 1.2));
  // back wall with windows (apartments) and lift doors (stairwell)
  const winHoles = [], liftHoles = [];
  for (let k = 0; k < 3; k++) { const y = k * FH; winHoles.push([WX0, WX1, y + WY0, y + WY1]); liftHoles.push([1.8, 2.6, y, y + 2.05]); }
  for (let k = 0; k < 3; k++) { const y = k * FH; wallHoles(B, 'conc', X0 + 0.2, X1 - 0.2, y, y + FH - SLAB, ZO, ZB, [winHoles[k], [1.8, 2.6, y, y + 2.05]]); }
  // interior linings
  for (let k = 0; k < 3; k++) { const y = k * FH;
    const pw = lining(X0 + 0.2, PX0, y, y + FH - SLAB, [winHoles[k]]); pw.translate(0, 0, ZB + 0.005); addG(B, 'paper' + k, pw);
    const sw = lining(PX1, X1 - 0.2, y, y + FH - SLAB, [[1.8, 2.6, y, y + 2.05]], 2.7, 2.7); { const uv = sw.attributes.uv, p = sw.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 2.7, ((p.getY(i) - y) % 3) / 2.75); } sw.translate(0, 0, ZB + 0.005); addG(B, 'stair', sw);
    // window reveals
    addG(B, 'conc', worldUV(bxr(WX0 - 0.02, WX1 + 0.02, y + WY0 - 0.02, y + WY0, ZO, ZB + 0.01))); addG(B, 'conc', worldUV(bxr(WX0 - 0.02, WX1 + 0.02, y + WY1, y + WY1 + 0.02, ZO, ZB + 0.01)));
  }
  // partition with doorways (apartment door on each floor)
  for (let k = 0; k < 3; k++) { const y = k * FH; const y1 = y + FH - SLAB;
    addG(B, 'conc', worldUV(bxr(PX0, PX1, y, y1, ZB, DZ0))); addG(B, 'conc', worldUV(bxr(PX0, PX1, y, y1, DZ1, 0))); addG(B, 'conc', worldUV(bxr(PX0, PX1, y + DH, y1, DZ0, DZ1)));
    addG(B, 'cut', worldUV(bxr(PX0, PX1, y, y1, -0.005, 0.005), 1.2));
    // apartment-side lining and stair-side paint on the partition
    for (const [z0, z1] of [[ZB, DZ0], [DZ1, 0]]) { const a = new THREE.PlaneGeometry(z1 - z0, FH - SLAB); a.rotateY(-Math.PI / 2); a.translate(PX0 - 0.005, y + (FH - SLAB) / 2, (z0 + z1) / 2); { const uv = a.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (z1 - z0) / 1.6, uv.getY(i) * (FH - SLAB) / 1.6); } addG(B, 'paper' + k, a);
      const b = new THREE.PlaneGeometry(z1 - z0, FH - SLAB); b.rotateY(Math.PI / 2); b.translate(PX1 + 0.005, y + (FH - SLAB) / 2, (z0 + z1) / 2); { const uv = b.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (z1 - z0) / 2.7, uv.getY(i) * (FH - SLAB) / 2.75); } addG(B, 'stair', b); }
    // left outer wall lining
    const l = new THREE.PlaneGeometry(-ZB, FH - SLAB); l.rotateY(Math.PI / 2); l.translate(X0 + 0.205, y + (FH - SLAB) / 2, ZB / 2); { const uv = l.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * -ZB / 1.6, uv.getY(i) * (FH - SLAB) / 1.6); } addG(B, 'paper' + k, l);
    const rr = new THREE.PlaneGeometry(-ZB, FH - SLAB); rr.rotateY(-Math.PI / 2); rr.translate(X1 - 0.205, y + (FH - SLAB) / 2, ZB / 2); { const uv = rr.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * -ZB / 2.7, uv.getY(i) * (FH - SLAB) / 2.75); } addG(B, 'stair', rr);
  }
  // ---- stairs ----
  const flights = []; // separate meshes per flight (some are hidden = cut away)
  for (let k = 0; k < 3; k++) { const y = k * FH;
    const A = [], Bf = [];
    for (let i = 0; i < NS; i++) {
      A.push(worldUV(bxr(LX1 + i * RUN, LX1 + (i + 1) * RUN, Math.max(y, y + i * RISE - 0.22), y + (i + 1) * RISE, ZA0, ZA1), 1.2));
      Bf.push(worldUV(bxr(MX0 - (i + 1) * RUN, MX0 - i * RUN, y + 1.5 + i * RISE - 0.22, y + 1.5 + (i + 1) * RISE, ZB0, ZB1), 1.2));
    }
    const mA = new THREE.Mesh(mergeGeometries(A), stepM), mB = new THREE.Mesh(mergeGeometries(Bf), stepM); for (const m of [mA, mB]) { m.castShadow = m.receiveShadow = true; G.add(m); }
    mA.visible = k === 0; flights.push({ A: mA, B: mB });
    // mid landing (front part only on the ground floor: above it is cut away)
    addG(B, 'conc', worldUV(bxr(MX0, X1 - 0.2, y + 1.5 - 0.2, y + 1.5, k === 0 ? ZB : ZB, k === 0 ? ZA1 : ZB1)));
    addG(B, 'tile', worldUV(bxr(MX0, X1 - 0.2, y + 1.5, y + 1.505, ZB, k === 0 ? ZA1 : ZB1), 1.6));
    // handrail on the back flight (wall side)
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, Math.hypot(1.9, 1.5), 8), sm(0x6a3a22, { roughness: 0.5 })); rail.rotation.z = Math.atan2(1.9, 1.5); rail.position.set((MX0 + LX1) / 2, y + 2.25 + 0.9, ZB + 0.08); rail.castShadow = true; G.add(rail);
  }
  const mats = { conc: concM, cut: cutM, par0: parM, par1: parM, par2: parM, tile: tileM, ceil: ceilM, stair: stairM }; papers.forEach((m, i) => (mats['paper' + i] = m));
  for (const k in B) { const m = new THREE.Mesh(mergeGeometries(B[k]), mats[k]); m.receiveShadow = true; m.castShadow = k === 'conc'; G.add(m); }

  // ---- windows (frames + glass) ----
  const frameM = sm(0xf6f4ee, { roughness: 0.5 });
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0xcfe8ff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.28, depthWrite: false });
  U.glass = [];
  for (let k = 0; k < 3; k++) { const y = k * FH; const wx = (WX0 + WX1) / 2, wy = y + (WY0 + WY1) / 2, ww = WX1 - WX0, wh = WY1 - WY0;
    for (const [w, h, dx, dy] of [[ww, 0.07, 0, wh / 2 - 0.035], [ww, 0.07, 0, -wh / 2 + 0.035], [0.07, wh, ww / 2 - 0.035, 0], [0.07, wh, -ww / 2 + 0.035, 0], [0.06, wh, 0, 0]]) box(G, w, h, 0.07, frameM, wx + dx, wy + dy, ZB - 0.1);
    box(G, ww + 0.2, 0.05, 0.26, frameM, wx, y + WY0 - 0.02, ZB + 0.1);
    for (const s of [-1, 1]) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(ww / 2 - 0.07, wh - 0.12), glassM.clone()); gl.position.set(wx + s * ww / 4, wy, ZB - 0.1); G.add(gl); if (k === 1) U.glass.push(gl); }
  }
  // ceiling lamps in stairwell
  const lampM = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xfff0c8, emissiveIntensity: 1.0 });
  for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 8, 0, 6.3, 0, Math.PI / 2), lampM); l.rotation.x = Math.PI; l.position.set(2.2, k * FH + FH - SLAB, -1.2); G.add(l); }
  // ---- lift doors (back wall of each landing) ----
  U.lift = [];
  for (let k = 0; k < 3; k++) { const y = k * FH; const g = new THREE.Group(); g.position.set(2.2, y, ZB); G.add(g);
    const dm = metal(0xa8acb2, 0.3); const p0 = box(g, 0.4, 2.0, 0.05, dm, -0.2, 1.0, -0.08), p1 = box(g, 0.4, 2.0, 0.05, dm, 0.2, 1.0, -0.08);
    const fm = metal(0x6a6e76, 0.35); box(g, 0.98, 0.1, 0.08, fm, 0, 2.08, 0.02); box(g, 0.09, 2.1, 0.08, fm, -0.45, 1.05, 0.02); box(g, 0.09, 2.1, 0.08, fm, 0.45, 1.05, 0.02);
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 2.05), new THREE.MeshBasicMaterial({ color: 0x0a0a0c })); dark.position.set(0, 1.02, -0.15); g.add(dark);
    box(g, 0.08, 0.16, 0.05, metal(0x9a9ea6), 0.62, 1.1, 0.03); const btn = box(g, 0.04, 0.04, 0.03, new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xff9a20, emissiveIntensity: 0.6 }), 0.62, 1.1, 0.06);
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#2a5a48'; c.font = '800 100px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(k + 1), w / 2, h / 2 + 6); }), transparent: true })); num.position.set(-0.85, 1.7, 0.01); g.add(num);
    shadowAll(g); g.userData = { p0, p1, btn }; U.lift.push(g); }
  // easter egg: «ПОДПИШИСЬ» scratched on the stair wall (floor 1 → 2 back flight)
  { const t = canvasTex(512, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.font = '800 78px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = 'rgba(40,40,40,0.55)'; c.lineWidth = 3; c.strokeText('ПОДПИШИСЬ', w / 2, h / 2); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillText('ПОДПИШИСЬ', w / 2 + 2, h / 2 + 2); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.32), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.position.set(3.65, 3.15, ZB + 0.012); m.rotation.z = 0.06; G.add(m); }
  U.flights = flights;
  G.userData = U; return G;
}

// ================= APARTMENT (floor 2) =================
export function makeTable() { // origin on the floor at the table centre
  const { TW, TD, TH, TT } = Q; const g = new THREE.Group();
  const woodT = TX.planks(31, ['#8a5530', '#7e4c2a', '#94603a'], false); const w = new THREE.MeshStandardMaterial({ map: woodT.map, bumpMap: woodT.bump, bumpScale: 0.5, roughness: 0.55 });
  const top = box(g, TW, TT, TD, w, 0, TH - TT / 2, 0, 0.02);
  const legM = sm(0x6a3e20, { roughness: 0.6 }); const legs = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) legs.push(box(g, 0.08, TH - TT, 0.08, legM, sx * (TW / 2 - 0.08), (TH - TT) / 2, sz * (TD / 2 - 0.08), 0.01));
  box(g, TW - 0.16, 0.1, 0.04, legM, 0, TH - TT - 0.05, TD / 2 - 0.08); box(g, TW - 0.16, 0.1, 0.04, legM, 0, TH - TT - 0.05, -TD / 2 + 0.08);
  box(g, 0.04, 0.1, TD - 0.16, legM, TW / 2 - 0.08, TH - TT - 0.05, 0); box(g, 0.04, 0.1, TD - 0.16, legM, -TW / 2 + 0.08, TH - TT - 0.05, 0);
  // tablecloth runner + tea set
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.006, TD + 0.02), new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, (c, W, H) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#e8302a' : '#ffffff'; c.fillRect(i * 8, j * 8, 8, 8); } }, [3, 5]), roughness: 0.8 })); cloth.position.set(0.15, TH + 0.003, 0); g.add(cloth);
  const pot = new THREE.Group(); const pm = sm(0xf4f2ee, { roughness: 0.25 }); const body = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), pm); body.scale.y = 0.8; body.position.y = 0.08; pot.add(body);
  cyl(pot, 0.03, 0.04, 0.03, pm, 0, 0.165, 0, 14); const sp = cyl(pot, 0.012, 0.02, 0.12, pm, 0.11, 0.1, 0, 8); sp.rotation.z = -0.8; const hn = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 14, Math.PI), pm); hn.position.set(-0.1, 0.09, 0); hn.rotation.z = Math.PI / 2; pot.add(hn);
  const dots = sm(0x2a6ad8); for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), dots); d.position.set(Math.cos(i) * 0.098, 0.09, Math.sin(i) * 0.098); pot.add(d); }
  pot.position.set(0.25, TH, -0.12); g.add(pot);
  const plate = cyl(g, 0.11, 0.08, 0.015, pm, -0.25, TH + 0.008, 0.12, 20); const cake = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 3, 1, false, 0, 1.2), sm(0xf2c27a)); cake.position.set(-0.25, TH + 0.05, 0.12); g.add(cake);
  shadowAll(g); g.userData = { top, legs, pot, plate, cake }; return g;
}
export function makeCup(col = 0xffffff) { // origin at the grip (side of the cup)
  const g = new THREE.Group(); const m = sm(col, { roughness: 0.25 }); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.09, 18, 1, true), new THREE.MeshStandardMaterial({ color: col, roughness: 0.25, side: THREE.DoubleSide })); c.position.set(0, 0, 0.06); g.add(c);
  const bt = new THREE.Mesh(new THREE.CircleGeometry(0.04, 16), m); bt.rotation.x = -Math.PI / 2; bt.position.set(0, -0.044, 0.06); g.add(bt);
  const tea = new THREE.Mesh(new THREE.CircleGeometry(0.046, 16), sm(0x8a4a1a, { roughness: 0.1 })); tea.rotation.x = -Math.PI / 2; tea.position.set(0, 0.03, 0.06); g.add(tea);
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.008, 6, 12), m); h.position.set(0, 0, 0.005); h.rotation.y = Math.PI / 2; g.add(h);
  const st = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 4, 18), sm(0x2a6ad8)); st.rotation.x = Math.PI / 2; st.position.set(0, 0.03, 0.06); g.add(st); shadowAll(g); return g;
}
export function makeChandelier() { // pivot at the ceiling; hangs down ~0.85
  const g = new THREE.Group(); const brass = metal(0xd8a640, 0.3);
  const plate = cyl(g, 0.1, 0.1, 0.03, brass, 0, -0.015, 0, 16);
  const chain = new THREE.Group(); g.add(chain); for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.007, 5, 10), brass); l.position.y = -0.05 - i * 0.045; l.rotation.y = (i % 2) * Math.PI / 2; chain.add(l); }
  const body = new THREE.Group(); body.position.y = -0.38; g.add(body);
  cyl(body, 0.05, 0.03, 0.18, brass, 0, -0.05, 0, 14); const ball = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), brass); ball.position.y = -0.18; body.add(ball);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.018, 8, 36), brass); ring.rotation.x = Math.PI / 2; ring.position.y = -0.12; body.add(ring);
  const shadeM = new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: 0xffe2a8, emissiveIntensity: 0.9, roughness: 0.4 });
  const crystM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0.1, transmission: 0, clearcoat: 1, emissive: 0x8a8070, emissiveIntensity: 0.3 });
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const x = Math.cos(a) * 0.3, z = Math.sin(a) * 0.3;
    const arm = cyl(body, 0.012, 0.012, 0.3, brass, x / 2, -0.08, z / 2, 6); arm.rotation.set(0, -a, Math.PI / 2); arm.rotation.order = 'YXZ'; arm.rotation.set(0, -a, Math.PI / 2);
    cyl(body, 0.035, 0.035, 0.04, brass, x, -0.1, z, 10); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.12, 14, 1, true), shadeM); sh.position.set(x, -0.02, z); body.add(sh);
    const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), crystM); cr.scale.y = 1.8; cr.position.set(x * 0.85, -0.22, z * 0.85); body.add(cr); }
  shadowAll(g); g.traverse((o) => { if (o.isMesh && o.material === shadeM) o.castShadow = false; }); g.userData = { body, shadeM }; return g;
}
// dish cabinet: open shelves on the back wall; returns items with rest positions (in cabinet-local coordinates)
export function makeCabinet() {
  const g = new THREE.Group(); const wM = sm(0x7a4a2a, { roughness: 0.55 }), inM = sm(0xe8dcc0, { roughness: 0.7 });
  const W = 1.3, D = 0.42, H = 2.05; // origin: floor, centre-back
  box(g, W, H, 0.03, inM, 0, H / 2, 0.015); for (const s of [-1, 1]) box(g, 0.05, H, D, wM, s * (W / 2 - 0.025), H / 2, D / 2);
  box(g, W, 0.06, D, wM, 0, H - 0.03, D / 2); box(g, W - 0.1, 0.7, D, wM, 0, 0.35, D / 2); // closed bottom part
  for (const x of [-0.29, 0.29]) { box(g, 0.56, 0.6, 0.02, sm(0x8a5a32), x, 0.38, D + 0.01); box(g, 0.03, 0.12, 0.03, metal(0xd8b040), x * 0.2, 0.42, D + 0.03); }
  const shelves = [0.72, 1.18, 1.62]; for (const y of shelves) box(g, W - 0.1, 0.035, D, wM, 0, y, D / 2);
  // dishes
  const items = []; const china = sm(0xffffff, { roughness: 0.2 }), blue = sm(0x2a6ad8, { roughness: 0.3 }), pink = sm(0xe86a8a, { roughness: 0.3 });
  const plateG = () => { const p = new THREE.Group(); const d = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.018, 24), china); d.rotation.x = Math.PI / 2; p.add(d); const r = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.008, 4, 28), blue); r.position.z = 0.01; p.add(r); return p; };
  const cupG = (m) => { const p = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.1, 16), m); p.add(c); const h = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.009, 6, 12), m); h.position.x = 0.06; p.add(h); return p; };
  const vaseG = () => { const p = new THREE.Group(); const pts = []; for (let i = 0; i <= 12; i++) { const v = i / 12; pts.push(new THREE.Vector2(0.03 + Math.sin(v * Math.PI) * 0.07 + (v > 0.85 ? (v - 0.85) * 0.3 : 0), v * 0.32)); } const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), new THREE.MeshStandardMaterial({ color: 0x3a8ad8, roughness: 0.2, side: THREE.DoubleSide })); m.position.y = -0.16; p.add(m); return p; };
  // [kind, x, shelf, z] — plates lean against the back
  const list = [['plate', -0.42, 2], ['plate', -0.15, 2], ['plate', 0.12, 2], ['plate', 0.39, 2], ['cup', -0.4, 1, china], ['cup', -0.16, 1, pink], ['vase', 0.15, 1], ['cup', 0.42, 1, blue], ['plate', -0.35, 0], ['cup', 0.0, 0, china], ['plate', 0.33, 0]];
  for (const [kind, x, si, m] of list) { const o = kind === 'plate' ? plateG() : kind === 'cup' ? cupG(m) : vaseG(); const y0 = shelves[si] + 0.0175;
    if (kind === 'plate') { o.position.set(x, y0 + 0.13, 0.08); o.rotation.x = -0.2; } else if (kind === 'cup') o.position.set(x, y0 + 0.05, 0.2); else o.position.set(x, y0 + 0.16, 0.2);
    o.userData = { kind, rest: o.position.clone(), restR: o.rotation.clone(), h: kind === 'plate' ? 0.13 : kind === 'cup' ? 0.05 : 0.16 }; g.add(o); items.push(o); }
  shadowAll(g); g.userData = { items, W, D, H, shelves }; return g;
}
// shards for a broken dish: flat triangles
export function makeShards(n, col = 0xffffff, size = 0.05, seed = 1) { const r = rng(seed); const out = []; const m = sm(col, { roughness: 0.25, side: THREE.DoubleSide, flatShading: true });
  for (let i = 0; i < n; i++) { const s = size * (0.6 + r() * 0.8); const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(s, r() * s * 0.4); sh.lineTo(r() * s * 0.6, s * (0.6 + r() * 0.5)); sh.closePath(); const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: false }); geo.center(); const o = new THREE.Mesh(geo, m); o.castShadow = true; out.push(o); } return out; }
export function makeGlassShards(n, seed = 5) { const r = rng(seed); const out = []; const m = new THREE.MeshPhysicalMaterial({ color: 0xdff0ff, roughness: 0.05, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, emissive: 0x506070, emissiveIntensity: 0.4 });
  for (let i = 0; i < n; i++) { const s = 0.06 + r() * 0.12; const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(s, r() * s * 0.3); sh.lineTo(r() * s * 0.5, s * (0.8 + r() * 0.6)); sh.closePath(); const g = new THREE.ShapeGeometry(sh); g.center(); out.push(new THREE.Mesh(g, m)); } return out; }
export function makeChunk(size = 0.15, seed = 1, col = 0xe8e2d6) { const g = new THREE.IcosahedronGeometry(size, 0); const p = g.attributes.position; const r = rng(seed); for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.7 + r() * 0.5), p.getY(i) * (0.5 + r() * 0.4), p.getZ(i) * (0.7 + r() * 0.5)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, sm(col, { flatShading: true, roughness: 0.9 })); m.castShadow = true; m.receiveShadow = true; m.geometry.computeBoundingBox(); return m; }
export function makeBrick() { const m = new THREE.Mesh(RB(0.25, 0.07, 0.12, 0.012), sm(0xb0583a, { roughness: 0.85 })); m.castShadow = true; return m; }

export function makeApartment() { // floor-2 furniture (origin = floor 2 level)
  const g = new THREE.Group(); const U = {}; const { ZB } = Q;
  const table = makeTable(); table.position.set(Q.TX, 0, Q.TZ); g.add(table); U.table = table;
  // rug
  const rug = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.012, 1.7), new THREE.MeshStandardMaterial({ map: canvasTex(256, 192, (c, w, h) => { c.fillStyle = '#b8443a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f2d8a0'; c.lineWidth = 8; c.strokeRect(14, 14, w - 28, h - 28); c.strokeStyle = '#2a4a7a'; c.lineWidth = 5; c.strokeRect(30, 30, w - 60, h - 60); c.fillStyle = '#f2d8a0'; c.beginPath(); c.ellipse(w / 2, h / 2, 50, 34, 0, 0, 7); c.fill(); c.fillStyle = '#2a4a7a'; c.beginPath(); c.ellipse(w / 2, h / 2, 30, 18, 0, 0, 7); c.fill(); }), roughness: 0.95 }));
  rug.position.set(Q.TX, 0.006, Q.TZ + 0.1); rug.receiveShadow = true; g.add(rug);
  const cab = makeCabinet(); cab.position.set(-4.0, 0, ZB); g.add(cab); U.cab = cab;
  const chand = makeChandelier(); chand.position.set(Q.TX, Q.FH - Q.SLAB, Q.TZ + 0.1); g.add(chand); U.chand = chand;
  // picture frame above the table (pivot at the nail)
  const pic = new THREE.Group(); const fr = box(pic, 0.74, 0.56, 0.04, sm(0xc89a3a, { roughness: 0.4, metalness: 0.3 }), 0, -0.3, 0.02);
  const art = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.44), new THREE.MeshStandardMaterial({ map: canvasTex(256, 182, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8ac8f0'); gr.addColorStop(1, '#f8e0b0'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#4a7a3a'; c.beginPath(); c.moveTo(0, h); c.lineTo(70, 90); c.lineTo(140, 150); c.lineTo(200, 70); c.lineTo(w, h); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(70, 90); c.lineTo(55, 110); c.lineTo(85, 110); c.fill(); c.fillStyle = '#ffd21f'; c.beginPath(); c.arc(200, 40, 18, 0, 7); c.fill(); }), roughness: 0.6 }));
  art.position.set(0, -0.3, 0.045); pic.add(art); pic.position.set(Q.TX - 1.3, 2.15, ZB + 0.01); g.add(pic); U.pic = pic;
  // sofa (left)
  { const s = new THREE.Group(); const c = sm(0x3a7ab8, { roughness: 0.8 }); box(s, 0.85, 0.42, 1.9, c, 0, 0.21, 0, 0.06); box(s, 0.22, 0.55, 1.9, c, -0.32, 0.6, 0, 0.06); for (const z of [-0.95, 0.95]) box(s, 0.85, 0.6, 0.2, c, 0, 0.3, z, 0.06);
    const pl = sm(0xf2c25a); box(s, 0.12, 0.32, 0.32, pl, -0.16, 0.6, 0.5, 0.06).rotation.z = -0.2; s.position.set(-4.75, 0, -1.4); g.add(s); shadowAll(s); }
  // floor lamp + plant
  { const p = new THREE.Group(); cyl(p, 0.16, 0.12, 0.32, sm(0xc8683a), 0, 0.16, 0, 14); const lm = sm(0x4f9a3a); for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), lm); b.scale.set(1, 3.2, 0.5); b.position.set(Math.cos(i * 0.9) * 0.08, 0.5, Math.sin(i * 0.9) * 0.08); b.rotation.set(Math.sin(i * 0.9) * 0.6, 0, -Math.cos(i * 0.9) * 0.6); p.add(b); } p.position.set(0.95, 0, -3.6); g.add(p); shadowAll(p); }
  // TV on a stand near the window? (keep the area in front of the window free for shards) — bookshelf on the far left instead
  { const b = new THREE.Group(); const wM = sm(0x9a6a3e); box(b, 0.32, 1.9, 1.0, wM, 0, 0.95, 0); const cols = [0xd8584a, 0x4a8ad8, 0x5ab86a, 0xe8a23a, 0x8a5ad8]; for (let r = 0; r < 4; r++) { box(b, 0.3, 0.03, 0.98, wM, 0.02, 0.1 + r * 0.45, 0); for (let i = 0; i < 6; i++) box(b, 0.22, 0.28 + hash(r * 7 + i) * 0.08, 0.1, sm(cols[(r + i) % 5]), 0.08, 0.27 + r * 0.45, -0.4 + i * 0.15); } b.position.set(-5.02, 0, -2.9); g.add(b); shadowAll(b); }
  // apartment door leaf (hinge at z = DZ0 on the apartment side), swing open into the room
  { const d = new THREE.Group(); d.position.set(Q.PX0 - 0.03, 0, Q.DZ0 + 0.02); const dm = sm(0x8a4a2a, { roughness: 0.55 }); const leaf = box(d, 0.05, Q.DH - 0.04, Q.DZ1 - Q.DZ0 - 0.04, dm, 0, (Q.DH - 0.04) / 2, (Q.DZ1 - Q.DZ0 - 0.04) / 2, 0.01);
    for (const y of [0.55, 1.45]) box(d, 0.07, 0.5, 0.6, sm(0x7a3e22), 0, y, 0.48, 0.02); box(d, 0.12, 0.04, 0.04, metal(0xd8b040), -0.05, 1.0, 0.86); d.userData.leaf = leaf; shadowAll(d); g.add(d); U.door = d; }
  // door frame (casing) on the apartment side
  { const fm = sm(0xf2eee4); box(g, 0.04, Q.DH + 0.08, 0.08, fm, Q.PX0 - 0.02, (Q.DH + 0.08) / 2, Q.DZ0 - 0.04); box(g, 0.04, Q.DH + 0.08, 0.08, fm, Q.PX0 - 0.02, (Q.DH + 0.08) / 2, Q.DZ1 + 0.04); box(g, 0.04, 0.08, Q.DZ1 - Q.DZ0 + 0.16, fm, Q.PX0 - 0.02, Q.DH + 0.04, (Q.DZ0 + Q.DZ1) / 2); }
  // doormat on the landing — easter egg «ПОДПИШИСЬ»
  { const t = canvasTex(256, 160, (c, w, h) => { c.fillStyle = '#6a4a2a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 1800; i++) { c.fillStyle = `rgba(${Math.random() > 0.5 ? '30,20,10' : '150,110,60'},0.25)`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); } c.strokeStyle = '#2a1a0a'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20); c.save(); c.translate(w / 2, h / 2); c.rotate(-Math.PI / 2); c.restore(); c.fillStyle = '#e8c070'; c.font = '800 34px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', w / 2, h / 2 + 2); });
    const mat = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.015, 0.56), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); mat.position.set(2.2, 0.008, -1.4); mat.receiveShadow = true; g.add(mat); U.mat = mat; }
  // ceiling light in the hall / corridor of the apartment (near the door)
  return { g, U };
}

// ================= FACADE (exterior shots only) =================
export function makeFacade() {
  const g = new THREE.Group(); const U = {}; const { X0, X1, FH, FZ, EX0, EX1, EH } = Q;
  // facade texture: plaster panels with painted windows
  const facT = canvasTex(1024, 1024, (c, w, h) => { const r = rng(41); c.fillStyle = '#e8c9a0'; c.fillRect(0, 0, w, h); for (let i = 0; i < 6000; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '120,80,40'},0.06)`; c.fillRect(r() * w, r() * h, 2 + r() * 4, 2 + r() * 4); }
    c.strokeStyle = 'rgba(150,110,70,0.35)'; c.lineWidth = 3; for (let y = 0; y < h; y += 128) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }, [1, 1]);
  facT.wrapS = facT.wrapT = THREE.RepeatWrapping;
  const facM = new THREE.MeshStandardMaterial({ map: facT, roughness: 0.85 });
  const winT = canvasTex(256, 320, (c, w, h) => { c.fillStyle = '#f6f4ee'; c.fillRect(0, 0, w, h); const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#8ab8e0'); gr.addColorStop(0.5, '#3a5a7a'); gr.addColorStop(1, '#6a98c0'); c.fillStyle = gr; c.fillRect(16, 16, w - 32, h - 32); c.fillStyle = '#f6f4ee'; c.fillRect(w / 2 - 6, 16, 12, h - 32); c.fillRect(16, h * 0.32, w - 32, 10);
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.moveTo(30, h - 30); c.lineTo(90, 30); c.lineTo(120, 30); c.lineTo(60, h - 30); c.fill(); c.fillStyle = 'rgba(230,200,140,0.7)'; c.fillRect(16, 16, 34, h - 32); c.fillRect(w - 50, 16, 34, h - 32); });
  const winM = new THREE.MeshStandardMaterial({ map: winT, roughness: 0.3 });
  const facW = (x0, x1, y0, y1) => { const geo = worldUV(bxr(x0, x1, y0, y1, 0, FZ), 3); return geo; };
  const parts = [facW(X0, EX0, -0.25, FH * 3 + 0.6), facW(EX1, X1, -0.25, FH * 3 + 0.6), facW(EX0, EX1, EH, FH * 3 + 0.6)];
  const fm = new THREE.Mesh(mergeGeometries(parts), facM); fm.castShadow = fm.receiveShadow = true; g.add(fm); U.wall = fm;
  // plinth
  box(g, X1 - X0 + 0.1, 0.5, FZ + 0.06, sm(0x8a7a6a, { roughness: 0.9 }), (X0 + X1) / 2, 0.0, FZ / 2).receiveShadow = true;
  // windows (painted planes with sills)
  const wins = []; for (let k = 0; k < 3; k++) for (const x of [-4.1, -2.3, -0.4, 4.4]) { if (k === 0 && x === 4.4) continue; const y = k * FH + 1.6; const p = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.3), winM); p.position.set(x, y, FZ + 0.006); g.add(p); wins.push(p); box(g, 1.15, 0.06, 0.16, sm(0xf2f0ea), x, y - 0.68, FZ + 0.06); }
  // stair windows on the facade (narrow)
  for (let k = 1; k < 3; k++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.0), winM); p.position.set(2.2, k * FH + 1.05, FZ + 0.006); g.add(p); }
  // entrance: canopy, door, lamp, number
  const can = new THREE.Group(); box(can, 1.6, 0.1, 0.75, sm(0x6a6e76, { roughness: 0.5 }), 0, 0, 0.375); can.position.set((EX0 + EX1) / 2, EH + 0.22, FZ); g.add(can); shadowAll(can); U.canopy = can;
  const door = new THREE.Group(); door.position.set(EX0 + 0.02, 0, FZ - 0.03); const dm = metal(0x3a5a8a, 0.45);
  box(door, EX1 - EX0 - 0.04, EH - 0.02, 0.05, dm, (EX1 - EX0 - 0.04) / 2, (EH - 0.02) / 2, 0); const gl = box(door, 0.5, 0.8, 0.055, new THREE.MeshStandardMaterial({ color: 0x9ac0e0, roughness: 0.1, metalness: 0.3 }), (EX1 - EX0) / 2, 1.45, 0);
  box(door, 0.04, 0.3, 0.06, metal(0xd8d8d8, 0.3), EX1 - EX0 - 0.15, 1.0, 0.05); shadowAll(door); g.add(door); U.door = door;
  const fr = sm(0x2a2a2e); box(g, 0.08, EH + 0.05, FZ + 0.04, fr, EX0 - 0.04, EH / 2, FZ / 2); box(g, 0.08, EH + 0.05, FZ + 0.04, fr, EX1 + 0.04, EH / 2, FZ / 2); box(g, EX1 - EX0 + 0.16, 0.08, FZ + 0.04, fr, (EX0 + EX1) / 2, EH + 0.04, FZ / 2);
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(EX1 - EX0, EH), new THREE.MeshBasicMaterial({ color: 0x2a2620 })); dark.position.set((EX0 + EX1) / 2, EH / 2, -0.6); g.add(dark); U.doorDark = dark;
  const num = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32), new THREE.MeshStandardMaterial({ map: canvasTex(160, 100, (c, w, h) => { c.fillStyle = '#2a5aa8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#fff'; c.font = '800 58px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('№7', w / 2, h / 2 + 4); }) }));
  num.position.set(EX1 + 0.5, 2.0, FZ + 0.01); g.add(num);
  // balconies (floors 2 and 3) with railings and flower pots
  U.bal = []; U.pots = [];
  for (let k = 1; k < 3; k++) { const b = new THREE.Group(); const y = k * FH; const { x0, x1, z1 } = Q.BAL;
    box(b, x1 - x0, 0.16, z1 - FZ, sm(0xb8b2a8, { roughness: 0.9 }), (x0 + x1) / 2, y - 0.08, (FZ + z1) / 2);
    const rm = sm(0xf2f0ea, { roughness: 0.6 }); const rail = metal(0x3a3a3e, 0.5);
    box(b, x1 - x0, 0.9, 0.06, new THREE.MeshStandardMaterial({ map: canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#d8d0c0'; c.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#c8463a' : '#d8d0c0'; c.fillRect(i * w / 12, 0, w / 12, h); } }), roughness: 0.7 }), (x0 + x1) / 2, y + 0.45, z1 - 0.03);
    box(b, 0.06, 0.9, z1 - FZ, rm, x0 + 0.03, y + 0.45, (FZ + z1) / 2); box(b, 0.06, 0.9, z1 - FZ, rm, x1 - 0.03, y + 0.45, (FZ + z1) / 2);
    box(b, x1 - x0 + 0.06, 0.05, 0.1, rail, (x0 + x1) / 2, y + 0.92, z1 - 0.03);
    if (k === 1) for (const [x, c] of [[1.55, 0xd8302a], [2.2, 0xf2c21f], [2.85, 0xe86ab8]]) { const p = makeFlowerPot(c); p.position.set(x, y + 0.945, z1 - 0.03); b.add(p); U.pots.push(p); }
    shadowAll(b); g.add(b); U.bal.push(b); }
  // cornice
  box(g, X1 - X0 + 0.3, 0.2, 0.45, sm(0xd8b890), (X0 + X1) / 2, FH * 3 + 0.5, 0.1).castShadow = true;
  g.userData = U; return g;
}
export function makeFlowerPot(flower = 0xd8302a) { // origin at the bottom of the pot
  const g = new THREE.Group(); const pm = sm(0xc8683a, { roughness: 0.8 }); const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.16, 16), pm); pot.position.y = 0.08; g.add(pot); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.015, 6, 16), pm); rim.rotation.x = Math.PI / 2; rim.position.y = 0.16; g.add(rim);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.1, 14), sm(0x4a3020)); soil.rotation.x = -Math.PI / 2; soil.position.y = 0.15; g.add(soil);
  const lm = sm(0x3f8a3a); for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), lm); l.scale.set(1, 2.2, 0.5); const a = i * 1.25; l.position.set(Math.cos(a) * 0.05, 0.24, Math.sin(a) * 0.05); l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); g.add(l); }
  const fm = sm(flower); for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), fm); f.position.set(Math.cos(i * 2.1) * 0.04, 0.33 + i * 0.02, Math.sin(i * 2.1) * 0.04); g.add(f); }
  shadowAll(g); return g;
}

// ================= STREET =================
export function makeStreet() {
  const g = new THREE.Group();
  const grassT = TX.grass(8); grassT.map.repeat.set(30, 30);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ map: grassT.map, roughness: 0.95 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; g.add(ground);
  const asp = TX.concrete(12, '#5a5a5e'); asp.map.repeat.set(12, 2);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(80, 6), new THREE.MeshStandardMaterial({ map: asp.map, roughness: 0.9 })); road.rotation.x = -Math.PI / 2; road.position.set(0, -0.01, 9.5); road.receiveShadow = true; g.add(road);
  for (let x = -40; x < 40; x += 3) { const l = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.15), sm(0xf2f0e8)); l.rotation.x = -Math.PI / 2; l.position.set(x, -0.005, 9.5); g.add(l); }
  const pav = TX.tiles(13, '#b8b0a4', '#a49c90'); pav.map.repeat.set(30, 3);
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(60, 6.3), new THREE.MeshStandardMaterial({ map: pav.map, roughness: 0.85 })); walk.rotation.x = -Math.PI / 2; walk.position.set(0, -0.012, 3.35); walk.receiveShadow = true; g.add(walk);
  // trees, lamp, car, distant blocks
  for (const [x, z, h, s] of [[-8.5, 1.5, 5.5, 2], [8.8, 2.0, 5, 3], [-12, 4, 6, 4], [13, 5, 5.5, 5], [-7, -7, 6, 6], [7, -8, 6, 7]]) { const t = makeTree(h, s); t.position.set(x, 0, z); g.add(t); }
  const lamp = makeLamp(); lamp.position.set(-6.6, 0, 5.8); lamp.rotation.y = Math.PI; g.add(lamp);
  const car = makeCar(0x2a8ad8, 3); car.position.set(-4.2, 0, 8.4); g.add(car);
  const car2 = makeCar(0xe8a23a, 4); car2.position.set(9.5, 0, 10.8); car2.rotation.y = Math.PI; g.add(car2);
  for (const [x, z, w, h, c, s] of [[-24, -18, 12, 18, '#c8b8a0', 1], [-8, -24, 14, 24, '#a8b8c8', 2], [10, -22, 12, 15, '#d8c0a8', 3], [26, -16, 10, 21, '#b8c0b0', 4]]) { const b = makeBlock(w, h, 8, c, s); b.position.set(x, 0, z); g.add(b); }
  return g;
}
// sky dome
export function makeSky() { const t = canvasTex(64, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a8ae0'); gr.addColorStop(0.45, '#8ec4f2'); gr.addColorStop(0.55, '#d8ecfa'); gr.addColorStop(1, '#d8ecfa'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const m = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false })); m.renderOrder = -1; return m; }
// ground crack (hook): strip along a jagged path, revealed via drawRange; returns mesh with userData.setK(k)
export function makeGroundCrack(pts, w = 0.35, seed = 3) {
  const r = rng(seed); const pos = [], idx = []; const n = pts.length;
  for (let i = 0; i < n; i++) { const [x, z] = pts[i]; const [x2, z2] = pts[Math.min(n - 1, i + 1)]; const [x1, z1] = pts[Math.max(0, i - 1)]; let dx = x2 - x1, dz = z2 - z1; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L; const ww = w * (0.4 + r() * 0.8) * (i === 0 || i === n - 1 ? 0.1 : 1);
    pos.push(x - dz * ww, 0.005, z + dx * ww, x + dz * ww * (0.7 + r() * 0.5), 0.005, z - dx * ww * (0.7 + r() * 0.5)); if (i < n - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x16100c, polygonOffset: true, polygonOffsetFactor: -6, side: THREE.DoubleSide })); m.renderOrder = 2;
  m.userData.setK = (k) => { geo.setDrawRange(0, Math.floor(clamp(k) * (n - 1)) * 6); m.visible = k > 0; }; return m;
}
