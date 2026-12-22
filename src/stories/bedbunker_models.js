// Models for «Бункер в кровати»: one-storey house in section (bedroom | hall | porch), transformer bed with hatch, shaft,
// riveted steel bunker, vent pipe, shutters, burglars, police car. Front cut plane z = 0, bedroom floor y = 0.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, hash, rng, canvasTex } from '../lib.js';
import * as TX from '../tex.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
import { makeTree, makeCar, makeLamp as makeStreetLamp } from './tornado_models.js';
import { Char3D } from '../char3d.js';
import { putHat } from '../style1.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

export const R = {
  X0: -3.0, X1: 2.0, PX: 2.15, HX: 4.2, OX: 4.4, OL: -3.2, H: 2.6, ZB: -4.0, ZO: -4.2, SL: 0.25,
  DZ0: -2.8, DZ1: -1.85, DH: 2.0,                         // both doorways (partition and front door)
  WX0: -0.75, WX1: 0.65, WY0: 0.95, WY1: 2.0,             // bedroom window
  BX: -0.7, HX0: -1.82, HX1: 0.42, BZ0: -1.6,             // bed centre, hole in the floor (x, back z; front is open)
  MT: 0.58, MB: 0.38, LID: 0.77,                          // mattress top / bottom, armoured lid
  BY0: -4.6, BY1: -2.1, BX0: -3.0, BX1: 2.4, BZB: -3.2,   // bunker inner box
  MAT: 0.38,                                              // landing mat height
  PIPEX: -3.85, PIPEY: -2.6, PIPEZ: -0.22,
};
const bx = (x0, x1, y0, y1, z0, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g; };
function worldUV(g, s = 2) { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (ay > 0.5) uv.setXY(i, x / s, z / s); else if (ax > 0.5) uv.setXY(i, z / s, y / s); else uv.setXY(i, x / s, y / s); } return g; }
const WB = (s, ...a) => worldUV(bx(...a), s);
// plane with rectangular holes facing `dir` ('z+', 'x+', 'x-') at coordinate c; u along x or z
function lining(dir, c, u0, u1, y0, y1, holes, us, vs) { const s = new THREE.Shape(); s.moveTo(u0, y0); s.lineTo(u1, y0); s.lineTo(u1, y1); s.lineTo(u0, y1); s.closePath();
  for (const [a, b, d, e] of holes) { const h = new THREE.Path(); h.moveTo(a, d); h.lineTo(a, e); h.lineTo(b, e); h.lineTo(b, d); h.closePath(); s.holes.push(h); }
  const g = new THREE.ShapeGeometry(s); const p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / us, (p.getY(i) - y0) / vs);
  if (dir !== 'z+') { for (let i = 0; i < p.count; i++) { p.setXYZ(i, c, p.getY(i), p.getX(i)); n.setXYZ(i, dir === 'x+' ? 1 : -1, 0, 0); } if (dir === 'x+') { const ix = g.index; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } } } else g.translate(0, 0, c);
  return g; }

// ---------- textures ----------
function wallpaper() { const r = rng(5); return canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#6f8fd0'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 128) { c.fillStyle = '#6484c6'; c.fillRect(x, 0, 64, h); }
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = x * 128 + 64 + (y % 2) * 64, Y = y * 128 + 64; c.fillStyle = '#ffe08a'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - 1.57, q = i % 2 ? 8 : 19; c.lineTo((X % 512) + Math.cos(a) * q, Y + Math.sin(a) * q); } c.fill(); }
  for (let i = 0; i < 1500; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(20,20,60,0.05)'; c.fillRect(r() * w, r() * h, 3, 3); } }); }
function steelTex(a = '#8c98a8', seam = '#5c6674', rv = '#c2ccd8') { const r = rng(8); return canvasTex(512, 512, (c, w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,10,30,0.05)'; c.fillRect(r() * w, r() * h, 10 + r() * 50, 1.5); }
  for (let y = 0; y < h; y += 256) for (let x = 0; x < w; x += 256) { c.strokeStyle = seam; c.lineWidth = 7; c.strokeRect(x, y, 256, 256); c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 3; c.strokeRect(x + 6, y + 6, 244, 244);
    for (let k = 0; k < 4; k++) for (const [px, py] of [[x + 32 + k * 64, y + 20], [x + 32 + k * 64, y + 236], [x + 20, y + 32 + k * 64], [x + 236, y + 32 + k * 64]]) { c.fillStyle = seam; c.beginPath(); c.arc(px + 1.5, py + 2, 7, 0, 7); c.fill(); c.fillStyle = rv; c.beginPath(); c.arc(px, py, 5.5, 0, 7); c.fill(); } } }); }
function hazardTex() { return canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#ffc81f'; c.fillRect(0, 0, w, h); c.fillStyle = '#1c1c20'; for (let i = -1; i < 5; i++) { c.beginPath(); c.moveTo(i * 64, h); c.lineTo(i * 64 + 32, h); c.lineTo(i * 64 + 96, 0); c.lineTo(i * 64 + 64, 0); c.fill(); } }); }
export const steelT = steelTex(); const darkSteelT = steelTex('#5f6b7c', '#3c4552', '#98a4b4'); const hazT = hazardTex();
const steelM = (o = {}) => new THREE.MeshStandardMaterial({ map: steelT, roughness: 0.42, metalness: 0.35, ...o });
const darkSteelM = (o = {}) => new THREE.MeshStandardMaterial({ map: darkSteelT, roughness: 0.45, metalness: 0.35, ...o });
const label = (str, col = '#fff', px = 90, w = 512, h = 128, bg = null) => canvasTex(w, h, (c) => { if (bg) { c.fillStyle = bg; c.fillRect(0, 0, w, h); } c.font = `800 ${px}px Mont`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(str, w / 2, h / 2 + 4); });
const decal = (tex, w, h, o = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.7, ...o })); m.renderOrder = 1; return m; };

// roll shutter: slats slide out of a slot; the part still inside the housing is hidden
export function makeShutter(w, h, n = Math.round(h / 0.11)) { // origin: top centre of the opening, slats go down, face +z
  const g = new THREE.Group(); const sh = h / n; const m = darkSteelM({ color: 0xe4ebf4 }), hz = new THREE.MeshStandardMaterial({ map: hazT, roughness: 0.5 }); const sl = [];
  for (let i = 0; i < n; i++) { const b = new THREE.Mesh(RB(w, sh - 0.008, 0.045, 0.012), i === 0 ? hz : m); b.castShadow = b.receiveShadow = true; g.add(b); sl.push(b); }
  box(g, w + 0.14, 0.2, 0.13, metal(0x55606e, 0.4), 0, 0.11, 0, 0.02);
  g.userData.setK = (k) => sl.forEach((b, i) => { const y = -k * h + (i + 0.5) * sh; b.position.y = y; b.visible = y < 0.05; });
  g.userData.setK(0); shadowAll(g); return g; }
export function makeDoor(col, w, h) { // hinge at the origin, leaf extends +z, thickness along x
  const g = new THREE.Group(); const m = sm(col, { roughness: 0.55 }); const leaf = box(g, 0.05, h, w, m, 0, h / 2 + 0.01, w / 2, 0.01); g.userData.leaf = leaf;
  const c = new THREE.Color(col).multiplyScalar(0.8); for (const s of [-1, 1]) for (const [y, hh] of [[0.55, 0.7], [1.45, 0.75]]) box(g, 0.012, hh, w - 0.26, sm(c), s * 0.03, y, w / 2, 0.005);
  const hm = metal(0xe0b040, 0.3); const hs = []; for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(s * 0.055, 1.0, w - 0.09); const rr = cyl(p, 0.022, 0.022, 0.05, hm, 0, 0, 0, 12); rr.rotation.z = Math.PI / 2; box(p, 0.022, 0.025, 0.14, hm, s * 0.028, 0, -0.05, 0.008); g.add(p); hs.push(p); } g.userData.handles = hs; shadowAll(g); return g; }

// ================= HOUSE + GROUND =================
export function makeWorld() {
  const G = new THREE.Group(), U = {}; const B = {}; const add = (k, g) => (B[k] ||= []).push(g);
  const { X0, X1, PX, HX, OX, OL, H, ZB, ZO, SL, DZ0, DZ1, DH, WX0, WX1, WY0, WY1, HX0, HX1, BZ0, BY0, BY1, BX0, BX1, BZB } = R;
  // floor slab with the hatch opening (open to the cut plane)
  add('conc', WB(2, OL, HX0, -SL, 0, ZO, 0)); add('conc', WB(2, HX1, OX, -SL, 0, ZO, 0)); add('conc', WB(2, HX0, HX1, -SL, 0, ZO, BZ0));
  // parquet / hall tiles (12 mm boards)
  for (const [a, b, c, d] of [[X0, HX0, ZB, 0], [HX1, X1, ZB, 0], [HX0, HX1, ZB, BZ0]]) add('par', WB(2.4, a, b, 0, 0.012, c, d)); add('tile', WB(1.6, X1, HX, 0, 0.012, ZB, 0));
  // walls
  add('conc', WB(2, OL, X0, 0, H, ZO, 0)); // left
  for (const [a, b] of [[X1, PX], [HX, OX]]) { const k = a === HX ? 'ext' : 'conc'; add(k, WB(2, a, b, 0, H, ZB, DZ0)); add(k, WB(2, a, b, 0, H, DZ1, 0)); add(k, WB(2, a, b, DH, H, DZ0, DZ1)); }
  add('conc', WB(2, X0, WX0, 0, H, ZO, ZB)); add('conc', WB(2, WX1, OX, 0, H, ZO, ZB)); add('conc', WB(2, WX0, WX1, 0, WY0, ZO, ZB)); add('conc', WB(2, WX0, WX1, WY1, H, ZO, ZB));
  // linings (8 mm in front of the walls)
  const L = 0.008; const y0 = 0.012;
  add('paper', lining('z+', ZB + L, X0 + L, X1 - L, y0, H - L, [[WX0, WX1, WY0, WY1]], 1.7, 1.7)); add('paper', lining('x+', X0 + L, ZB + L, 0, y0, H - L, [], 1.7, 1.7));
  for (const [a, b, c] of [[ZB + L, DZ0, y0], [DZ1, 0, y0], [DZ0, DZ1, DH]]) { const vo = (g) => { const uv = g.attributes.uv; if (c > 1) for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) + (DH - y0) / 1.7); return g; };
    add('paper', vo(lining('x-', X1 - L, a, b, c, H - L, [], 1.7, 1.7))); add('hall', lining('x+', PX + L, a, b, c, H - L, [], 2, 2)); add('hall', lining('x-', HX - L, a, b, c, H - L, [], 2, 2)); }
  add('hall', lining('z+', ZB + L, PX + L, HX - L, y0, H - L, [], 2, 2));
  // ceiling + roof
  add('conc', WB(2, OL, OX, H, H + 0.2, ZO, 0)); add('ceil', bx(X0, X1, H - L, H - 0.001, ZB, 0)); add('ceil', bx(PX, HX, H - L, H - 0.001, ZB, 0));
  { const s = new THREE.Shape(); const yb = H + 0.2, yt = H + 1.75, xm = (OL + OX) / 2; s.moveTo(OL, yb); s.lineTo(OX, yb); s.lineTo(xm, yt); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: -ZO - 0.01, bevelEnabled: false }); g.translate(0, 0, ZO); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: TX.planks(9, ['#b8875a', '#a87a4e', '#c49466', '#9c6e44']).map, roughness: 0.8 })); m.material.map.repeat.set(0.4, 0.4); m.castShadow = m.receiveShadow = true; G.add(m);
    const len = Math.hypot(OX - xm, yt - yb) + 0.45, a = Math.atan2(yt - yb, OX - xm); const rm = sm(0xc8483a, { roughness: 0.6 });
    for (const sd of [-1, 1]) { const o = new THREE.Group(); o.position.set(xm, yt + 0.02, 0); o.rotation.z = sd < 0 ? a : -a; G.add(o); const n = 12; for (let i = 0; i < n; i++) { const t = box(o, len / n + 0.03, 0.09, -ZO + 0.5, rm, sd * (i + 0.5) * len / n, 0.075 + 0.012 * (i % 2), ZO / 2 + 0.02, 0.03); t.castShadow = t.receiveShadow = true; } } }
  // cut faces (front 6 mm)
  const cut = (x0, x1, a, b) => add('cut', WB(1.2, x0, x1, a, b, 0.0005, 0.008)); cut(OL, X0, 0.001, H); cut(X1, PX, 0.013, H); cut(HX, OX, 0.001, H); cut(OL, HX0, -SL, -0.001); cut(HX1, OX, -SL, -0.001); cut(OL, OX, H + 0.001, H + 0.199);
  // skirting
  for (const [a, b] of [[X0 + L, X1 - L]]) add('trim', bx(a, b, y0, 0.11, ZB + L, ZB + 0.035)); add('trim', bx(X0 + L, X0 + 0.035, y0, 0.11, ZB + 0.035, -0.002)); add('trim', bx(X1 - 0.035, X1 - L, y0, 0.11, DZ1 + 0.09, -0.002));
  // door casings
  for (const x of [X1 - 0.03, PX + 0.03, HX - 0.03]) { add('trim', bx(x - 0.021, x + 0.021, 0.012, DH + 0.08, DZ0 - 0.08, DZ0)); add('trim', bx(x - 0.021, x + 0.021, 0.012, DH + 0.08, DZ1, DZ1 + 0.08)); add('trim', bx(x - 0.021, x + 0.021, DH, DH + 0.08, DZ0, DZ1)); }
  // ---- shaft + bunker shell (steel, 0.15 thick) ----
  const T = 0.15; const sh0 = BY1 + T; // shaft from the slab to the bunker ceiling top
  add('steel', WB(1, HX0 - T, HX0, sh0, -SL - 0.001, BZ0 - T, 0)); add('steel', WB(1, HX1, HX1 + T, sh0, -SL - 0.001, BZ0 - T, 0)); add('steel', WB(1, HX0, HX1, sh0, -SL - 0.001, BZ0 - T, BZ0));
  add('steel', WB(1, BX0 - T, HX0, BY1, BY1 + T, BZB - T, 0)); add('steel', WB(1, HX1, BX1 + T, BY1, BY1 + T, BZB - T, 0)); add('steel', WB(1, HX0, HX1, BY1, BY1 + T, BZB - T, BZ0));
  add('steel', WB(1, BX0, BX1, BY0, BY1, BZB - T, BZB)); add('steel', WB(1, BX1, BX1 + T, BY0, BY1, BZB - T, 0));
  // left wall with the vent hole (y PIPEY ± .17, z −.42…0 is open to the cut)
  const vy0 = R.PIPEY - 0.17, vy1 = R.PIPEY + 0.17, vz = -0.42; add('steel', WB(1, BX0 - T, BX0, BY0, vy0, BZB - T, 0)); add('steel', WB(1, BX0 - T, BX0, vy1, BY1, BZB - T, 0)); add('steel', WB(1, BX0 - T, BX0, vy0, vy1, BZB - T, vz));
  add('dsteel', WB(0.8, BX0 - T, BX1 + T, BY0 - T, BY0, BZB - T, 0));
  // hazard frame at the shaft mouth (bunker ceiling)
  add('haz', WB(0.5, HX0 - 0.1, HX0 - 0.002, BY1 - 0.03, BY1 - 0.001, BZ0 - 0.1, -0.002)); add('haz', WB(0.5, HX1 + 0.002, HX1 + 0.1, BY1 - 0.03, BY1 - 0.001, BZ0 - 0.1, -0.002)); add('haz', WB(0.5, HX0 - 0.002, HX1 + 0.002, BY1 - 0.03, BY1 - 0.001, BZ0 - 0.1, BZ0 - 0.002));
  // ---- soil (front face z = 0; niches for the pipe) ----
  const Y = -8, Z = -5.2, gT = -0.07; const S = (...a) => add('soil', WB(3, ...a)); const cx0 = R.PIPEX - 0.27, cx1 = R.PIPEX + 0.27, cy0 = R.PIPEY - 0.27, cy1 = R.PIPEY + 0.27, cz = -0.5;
  S(-16, cx0, Y, gT, Z, 0); S(cx0, cx1, Y, cy0, Z, 0); S(cx0, cx1, cy0, gT, Z, cz); S(cx1, OL, cy1, gT, Z, 0); S(cx1, BX0 - T, cy0, cy1, Z, cz); S(cx1, BX0 - T, Y, cy0, Z, 0); S(OL, BX0 - T, cy1, -SL, Z, 0);
  S(BX0 - T, HX0 - T, BY1 + T, -SL, Z, 0); S(HX1 + T, OX, BY1 + T, -SL, Z, 0); S(BX1 + T, OX, Y, BY1 + T, Z, 0); S(BX0 - T, BX1 + T, Y, BY0 - T, Z, 0); S(OX, 22, Y, gT, Z, 0);
  const conc = TX.concrete(3, '#b8b2a8'), par = TX.planks(4, ['#c8945a', '#bc8650', '#d09e66', '#b47e4a']), so = TX.soil(7, '#94603a'), til = TX.tiles(11, '#d8cdb8', '#a89a88');
  const cutT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#d2ccc0'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(90,84,76,0.45)'; c.lineWidth = 5; for (let i = -h; i < w; i += 32) { c.beginPath(); c.moveTo(i, h); c.lineTo(i + h, 0); c.stroke(); } });
  const hallT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#efc98a'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { c.fillStyle = '#e8bd78'; c.fillRect(x, 0, 28, h); } });
  const M = { conc: new THREE.MeshStandardMaterial({ map: conc.map, bumpMap: conc.bump, bumpScale: 0.6, roughness: 0.9 }), ext: new THREE.MeshStandardMaterial({ map: conc.map, color: 0xffe2b8, roughness: 0.9 }), cut: new THREE.MeshStandardMaterial({ map: cutT, roughness: 0.9 }),
    par: new THREE.MeshStandardMaterial({ map: par.map, roughness: 0.55 }), tile: new THREE.MeshStandardMaterial({ map: til.map, roughness: 0.6 }), paper: new THREE.MeshStandardMaterial({ map: wallpaper(), roughness: 0.85 }), hall: new THREE.MeshStandardMaterial({ map: hallT, roughness: 0.85 }),
    ceil: sm(0xf0ece4, { roughness: 0.9 }), trim: sm(0xf4f0e6, { roughness: 0.5 }), steel: steelM({ color: 0xffffff }), dsteel: darkSteelM(), haz: new THREE.MeshStandardMaterial({ map: hazT, roughness: 0.5 }), soil: new THREE.MeshStandardMaterial({ map: so.map, bumpMap: so.bump, bumpScale: 1.2, roughness: 0.95 }) };
  U.mats = M;
  for (const k in B) { const m = new THREE.Mesh(mergeGeometries(B[k].map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { g.deleteAttribute('uv1'); return g; })), M[k]); m.receiveShadow = true; m.castShadow = !['cut', 'paper', 'hall', 'soil'].includes(k); m.name = k; G.add(m); }
  // stones and roots in the soil cut
  { const r = rng(21); const sg = []; const free = (x, y) => !(x > BX0 - 0.45 && x < BX1 + 0.45 && y > BY0 - 0.4 && y < BY1 + 0.45) && !(x > HX0 - 0.45 && x < HX1 + 0.45 && y > BY1) && !(x > cx0 - 0.25 && x < BX0 && y > cy0 - 0.25);
    for (let i = 0; i < 110; i++) { const x = -9 + r() * 20, y = -0.6 - r() * 6.6; if (!free(x, y)) continue; const g = new THREE.IcosahedronGeometry(0.05 + r() * 0.13, 1); g.scale(1, 0.7, 0.5); g.rotateZ(r() * 3); g.translate(x, y, 0); sg.push(g); }
    const m = new THREE.Mesh(mergeGeometries(sg), sm(0xb0a290, { flatShading: true })); m.castShadow = m.receiveShadow = true; G.add(m); }
  // ---- grass (pieces: never crosses the house or the shaft) ----
  const gr = TX.grass(8).map; const gM = new THREE.MeshStandardMaterial({ map: gr, roughness: 0.95 }); U.grassM = gM;
  for (const [a, b, c, d] of [[-60, cx0, -60, 0], [cx1, OL, ZO, 0], [cx0, cx1, -60, cz], [cx1, OL, -60, ZO], [OL, OX, -60, ZO], [OX, 60, -60, 0]]) { const nx = Math.max(1, Math.round((b - a) / 3)), nz = Math.max(1, Math.round((d - c) / 3)); const g = new THREE.PlaneGeometry(b - a, d - c, nx, nz); g.rotateX(-Math.PI / 2); g.translate((a + b) / 2, -0.03, (c + d) / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2, p.getZ(i) / 2); const m = new THREE.Mesh(g, gM); m.receiveShadow = true; G.add(m); }
  { const lip = (a, b) => { const m = box(G, b - a, 0.05, 0.03, sm(0x5f9a3c), (a + b) / 2, -0.054, 0.014); m.receiveShadow = true; }; lip(-16, cx0); lip(cx1, OL); lip(OX, 22); }
  { const n = 1500, r = rng(3); const g = new THREE.ConeGeometry(0.014, 0.16, 3); g.translate(0, 0.08, 0); const im = new THREE.InstancedMesh(g, sm(0x6fae44, { roughness: 0.9 }), n); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); let k = 0; while (k < n) { const left = r() < 0.4; const x = left ? -9 + r() * 5.7 : 4.6 + r() * 9; const z = -0.05 - r() * 6; if (!left && z < -1.0 && z > -3.6) { { m4.makeScale(0, 0, 0); im.setMatrixAt(k++, m4); continue; } } if (x > cx0 - 0.1 && x < cx1 + 0.1 && z > cz - 0.1) continue; const s = 0.6 + r() * 0.9; m4.compose(V3(x, -0.03, z), q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5)), V3(s, s, s)); im.setMatrixAt(k++, m4); } im.receiveShadow = true; G.add(im); }
  // path + porch + driveway on the right
  { const pm = new THREE.MeshStandardMaterial({ map: conc.map, color: 0xb8bcc8, roughness: 0.9 }); const d = new THREE.Mesh(WB(2, 5.35, 40, -0.028, 0.0, -3.7, -0.9), pm); d.receiveShadow = true; G.add(d); const p = box(G, 0.92, 0.09, 1.5, pm, OX + 0.47, 0.018, (DZ0 + DZ1) / 2, 0.02); p.receiveShadow = true;
    const cn = box(G, 0.9, 0.07, 1.4, sm(0xc8483a), OX + 0.46, DH + 0.28, (DZ0 + DZ1) / 2, 0.02); cn.castShadow = true; const lm = new THREE.MeshStandardMaterial({ color: 0xfff2cc, emissive: 0xffd890, emissiveIntensity: 1.2 }); const l = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), lm); l.position.set(OX + 0.14, 1.75, DZ1 + 0.26); G.add(l); box(G, 0.06, 0.05, 0.05, metal(0x404550), OX + 0.035, 1.75, DZ1 + 0.26); }
  // ---- window ----
  { const f = sm(0xf6f4ee, { roughness: 0.5 }); const w = WX1 - WX0, h = WY1 - WY0, x = (WX0 + WX1) / 2, y = (WY0 + WY1) / 2, z = ZB - 0.1; for (const [ww, hh, dx, dy] of [[w, 0.07, 0, h / 2 - 0.035], [w, 0.07, 0, -h / 2 + 0.035], [0.07, h - 0.14, w / 2 - 0.035, 0], [0.07, h - 0.14, -w / 2 + 0.035, 0], [0.06, h - 0.14, 0, 0]]) box(G, ww, hh, 0.07, f, x + dx, y + dy, z);
    box(G, w + 0.2, 0.05, 0.24, f, x, WY0 - 0.026, ZB + 0.1, 0.01); const gl = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.14, h - 0.14), new THREE.MeshPhysicalMaterial({ color: 0xbfe0ff, roughness: 0.05, transparent: true, opacity: 0.18, depthWrite: false })); gl.position.set(x, y, z - 0.02); G.add(gl);
    const cm = sm(0xd8504a, { roughness: 0.8, side: THREE.DoubleSide }); U.curt = []; for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(0.42, 1.62, 24, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 62) * 0.028); g.computeVertexNormals(); const c = new THREE.Mesh(g, cm); c.position.set(x + s * (w / 2 + 0.2), 1.42, ZB + 0.25); c.castShadow = true; G.add(c); } const rod = cyl(G, 0.016, 0.016, w + 1.0, metal(0xc8a040), x, 2.26, ZB + 0.25, 10); rod.rotation.z = Math.PI / 2; }
  // doors + shutters
  U.door = makeDoor(0xb06a3a, DZ1 - DZ0 - 0.02, DH - 0.02); U.door.position.set(X1 + 0.035, 0.012, DZ0 + 0.01); G.add(U.door);
  U.front = makeDoor(0x2f8f6a, DZ1 - DZ0 - 0.02, DH - 0.02); U.front.position.set(HX + 0.1, 0.012, DZ0 + 0.01); G.add(U.front);
  U.shD = makeShutter(DZ1 - DZ0 + 0.24, DH + 0.06); U.shD.position.set(X1 - 0.12, DH + 0.075, (DZ0 + DZ1) / 2); U.shD.rotation.y = -Math.PI / 2; G.add(U.shD);
  U.shF = makeShutter(DZ1 - DZ0 + 0.24, DH + 0.06); U.shF.position.set(HX - 0.12, DH + 0.075, (DZ0 + DZ1) / 2); U.shF.rotation.y = -Math.PI / 2; G.add(U.shF);
  U.shW = makeShutter(WX1 - WX0 + 0.14, WY1 - WY0 + 0.05); U.shW.position.set((WX0 + WX1) / 2, WY1 + 0.06, ZB + 0.1); G.add(U.shW);
  // ---- hall ----
  { const lm = new THREE.MeshStandardMaterial({ color: 0xfff2cc, emissive: 0xffe0a0, emissiveIntensity: 1.1 }); const l = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 10, 0, 6.3, 0, Math.PI / 2), lm); l.rotation.x = Math.PI; l.position.set(3.15, H - L - 0.002, -2.2); G.add(l); U.hallLampM = lm;
    const rug = new THREE.Mesh(RB(1.3, 0.016, 0.8, 0.007), sm(0x7a9a4a, { roughness: 0.95 })); rug.position.set(3.2, 0.021, -2.3); rug.receiveShadow = true; G.add(rug); }
  // ---- vent pipe: half shell (front removed), elbows, cap, fan ----
  { const pm = new THREE.MeshStandardMaterial({ color: 0xc8d2de, roughness: 0.35, metalness: 0.45, side: THREE.DoubleSide }); const r0 = 0.15; const half = (len) => new THREE.CylinderGeometry(r0, r0, len, 28, 1, true, Math.PI / 2, Math.PI); const yt = 0.62, z = R.PIPEZ - 0.02;
    const v = new THREE.Mesh(half(yt - R.PIPEY - 0.3), pm); v.position.set(R.PIPEX, (yt + R.PIPEY + 0.3) / 2, z); G.add(v);
    const el = new THREE.TorusGeometry(0.3, r0, 28, 20, Math.PI / 2); { const p = el.attributes.position, ix = el.index, keep = []; for (let i = 0; i < ix.count; i += 3) { const zc = (p.getZ(ix.getX(i)) + p.getZ(ix.getX(i + 1)) + p.getZ(ix.getX(i + 2))) / 3; if (zc < 0) keep.push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)); } el.setIndex(keep); } const e = new THREE.Mesh(el, pm); e.rotation.z = Math.PI; e.position.set(R.PIPEX + 0.3, R.PIPEY + 0.3, z); G.add(e);
    const hl = R.BX0 - (R.PIPEX + 0.3); const h = new THREE.Mesh(half(hl), pm); h.rotation.z = Math.PI / 2; h.position.set(R.PIPEX + 0.3 + hl / 2, R.PIPEY, z); G.add(h); for (const m of [v, e, h]) { m.castShadow = m.receiveShadow = true; }
    const ring = (x, y, rz) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r0 + 0.012, 0.02, 10, 24, Math.PI), metal(0x7a8696)); t.rotation.set(Math.PI / 2, 0, 0); const o = new THREE.Group(); t.rotation.x = -Math.PI / 2; o.add(t); o.rotation.z = rz; o.position.set(x, y, z); G.add(o); }; ring(R.PIPEX, -0.4, 0); ring(R.PIPEX, -1.4, 0); ring(R.PIPEX, 0.35, 0); 
    const whole = cyl(G, r0 + 0.012, r0 + 0.012, 0.26, metal(0xb0bcc8), R.PIPEX, 0.7, z, 28); whole.castShadow = true; for (const a of [0, 1, 2, 3]) cyl(G, 0.012, 0.012, 0.16, metal(0x7a8696), R.PIPEX + Math.cos(a * 1.57) * 0.12, 0.9, z + Math.sin(a * 1.57) * 0.12, 8); const cap = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.17, 28), sm(0xe8603a, { roughness: 0.45 })); cap.position.set(R.PIPEX, 1.05, z); cap.castShadow = true; G.add(cap);
    const fan = new THREE.Group(); fan.position.set(R.BX0 + 0.045, R.PIPEY, z); const fr = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.028, 10, 32), metal(0x3c4654)); fr.rotation.y = Math.PI / 2; fan.add(fr); const bl = new THREE.Group(); fan.add(bl); const bm = sm(0xffc81f, { roughness: 0.4 }); for (let i = 0; i < 4; i++) { const a = new THREE.Group(); a.rotation.x = i * Math.PI / 2; const b = box(a, 0.012, 0.13, 0.085, bm, 0, 0.09, 0, 0.005); b.rotation.y = 0.5; bl.add(a); } const hub = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), metal(0x3c4654)); bl.add(hub); shadowAll(fan); G.add(fan); U.fan = bl; }
  // ---- trees, fence, neighbours ----
  for (const [x, z, h, s] of [[-6.5, -7, 4.6, 2], [-9.5, -9, 5.4, 5], [7.5, -9.5, 5, 7], [11.5, -8, 4.4, 9], [1, -11, 5.2, 4], [15, -11, 5.4, 12]]) { const t = makeTree(h, s, 0x4f9a3a); t.position.set(x, -0.03, z); G.add(t); }
  { const g = []; for (let x = -15; x < 19; x += 0.3) if (x < -3.8 || x > 4.8) { g.push(bx(x, x + 0.2, 0.05, 1.05 + 0.04 * Math.sin(x * 9), -5.62, -5.58)); } g.push(bx(-15, -3.8, 0.3, 0.4, -5.66, -5.625), bx(4.8, 19, 0.3, 0.4, -5.66, -5.625), bx(-15, -3.8, 0.8, 0.9, -5.66, -5.625), bx(4.8, 19, 0.8, 0.9, -5.66, -5.625)); const m = new THREE.Mesh(mergeGeometries(g), sm(0xf2ecdc)); m.castShadow = m.receiveShadow = true; G.add(m); }
  { const l = makeStreetLamp(); l.position.set(8.9, -0.03, -4.6); G.add(l); U.lampPos = V3(8.9, 3.9, -3.7); }
  G.userData = U; return G; }

// ================= BEDROOM FURNITURE =================
export function makeRoom() { const g = new THREE.Group(), U = {}; const F = 0.012;
  const wood = sm(0x9a5e34, { roughness: 0.55 }), wood2 = sm(0xb4723f, { roughness: 0.55 });
  { const w = new THREE.Group(); w.position.set(-2.18, F, R.ZB + 0.36); box(w, 1.2, 2.05, 0.6, wood, 0, 1.03, 0, 0.02); for (const s of [-1, 1]) { box(w, 0.54, 1.85, 0.03, wood2, s * 0.285, 1.05, 0.31, 0.01); box(w, 0.025, 0.2, 0.03, metal(0xe0b040), s * 0.06, 1.05, 0.342, 0.008); } box(w, 1.28, 0.06, 0.66, wood2, 0, 2.09, 0, 0.02); shadowAll(w); g.add(w); }
  { const n = new THREE.Group(); n.position.set(-2.45, F, -0.95); box(n, 0.5, 0.5, 0.46, wood, 0, 0.26, 0, 0.02); box(n, 0.4, 0.17, 0.02, wood2, 0, 0.37, 0.236, 0.006); const k = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), metal(0xe0b040)); k.position.set(0, 0.37, 0.258); n.add(k);
    cyl(n, 0.07, 0.09, 0.03, metal(0xc8a040), -0.08, 0.526, -0.04); cyl(n, 0.014, 0.014, 0.2, metal(0xc8a040), -0.08, 0.63, -0.04, 10); const sm2 = new THREE.MeshStandardMaterial({ color: 0xffe6b0, emissive: 0xffc060, emissiveIntensity: 0.9, side: THREE.DoubleSide }); const s = cyl(n, 0.08, 0.14, 0.17, sm2, -0.08, 0.78, -0.04, 24); s.geometry = new THREE.CylinderGeometry(0.08, 0.14, 0.17, 24, 1, true); shadowAll(n); s.castShadow = false; U.lampM = sm2;
    const c = new THREE.Group(); c.position.set(0.13, 0.512, 0.08); const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 20), sm(0xe8483a)); cb.rotation.x = Math.PI / 2; cb.position.y = 0.075; c.add(cb); const fc = new THREE.Mesh(new THREE.CircleGeometry(0.054, 20), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (q) => { q.fillStyle = '#fff'; q.fillRect(0, 0, 128, 128); q.lineCap = 'round'; q.strokeStyle = '#111'; q.lineWidth = 9; q.beginPath(); q.moveTo(64, 64); q.lineTo(64, 26); q.moveTo(64, 64); q.lineTo(88, 78); q.stroke(); }) })); fc.position.set(0, 0.075, 0.027); c.add(fc); for (const sd of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 8), metal(0xe0b040)); b.position.set(sd * 0.045, 0.142, 0); c.add(b); } shadowAll(c); n.add(c); g.add(n); }
  { const rug = new THREE.Mesh(RB(1.2, 0.016, 1.3, 0.007), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#e8703a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffe0a0'; c.lineWidth = 14; c.strokeRect(22, 22, w - 44, h - 44); }), roughness: 0.95 })); rug.position.set(1.2, F + 0.009, -2.35); rug.receiveShadow = true; g.add(rug); }
  { const t = canvasTex(256, 192, (c, w, h) => { c.fillStyle = '#8fd0f4'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(195, 46, 22, 0, 7); c.fill(); c.fillStyle = '#5aa84a'; c.beginPath(); c.moveTo(0, h); c.lineTo(80, 70); c.lineTo(150, h); c.fill(); c.fillStyle = '#3f8a3a'; c.beginPath(); c.moveTo(90, h); c.lineTo(180, 90); c.lineTo(256, h); c.fill(); }); const p = new THREE.Group(); box(p, 0.03, 0.56, 0.72, sm(0xe0b040, { roughness: 0.4 }), 0, 0, 0, 0.01); const im = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.46), new THREE.MeshStandardMaterial({ map: t })); im.rotation.y = Math.PI / 2; im.position.x = 0.019; p.add(im); p.position.set(R.X0 + 0.026, 1.65, -1.5); shadowAll(p); g.add(p); }
  // motion sensor on the back wall
  { const s = new THREE.Group(); s.position.set(1.32, 2.12, R.ZB + 0.05); s.rotation.y = 0.0; box(s, 0.3, 0.22, 0.08, sm(0xf2f4f8, { roughness: 0.35 }), 0, 0, 0, 0.03); const lens = new THREE.MeshStandardMaterial({ color: 0x40ff70, emissive: 0x20ff50, emissiveIntensity: 1.2, roughness: 0.2 }); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.014, 10, 28), metal(0x303844)); ring.position.z = 0.045; s.add(ring); const e = new THREE.Mesh(new THREE.SphereGeometry(0.056, 20, 14), lens); e.position.z = 0.042; e.scale.z = 0.7; s.add(e); const an = cyl(s, 0.008, 0.008, 0.16, metal(0x303844), 0.12, 0.18, 0, 8); an.castShadow = true; shadowAll(s); g.add(s); U.sensor = s; U.lens = lens; }
  // cctv camera in the corner
  { const s = new THREE.Group(); s.position.set(-2.8, 2.36, -3.0); box(s, 0.12, 0.12, 0.24, sm(0xf2f4f8), 0, 0, 0, 0.03); const l = cyl(s, 0.042, 0.05, 0.06, sm(0x14161c, { roughness: 0.1 }), 0, 0, 0.14); l.rotation.x = Math.PI / 2; s.rotation.set(0.35, 0.9, 0, 'YXZ'); shadowAll(s); g.add(s); const arm = cyl(g, 0.018, 0.018, 0.16, metal(0x7a8696), -2.8, 2.51, -3.0, 8); arm.castShadow = true; }
  g.userData = U; return g; }

// ================= BED =================
export function makeBed() { const g = new THREE.Group(), U = {}; const wood = new THREE.MeshStandardMaterial({ map: TX.planks(31, ['#a8683a', '#9c5e34', '#b47444']).map, roughness: 0.5 }); wood.map.repeat.set(0.8, 0.8);
  const { HX0, HX1, MT, MB, LID } = R; const zf = -0.29, zb = -1.51, zc = (zf + zb) / 2; const F = 0.013;
  // boards: head (left, tall) and foot (right)
  const HB = [[HX0 - 0.09, 1.12], [HX1 + 0.09, 0.9]]; for (const [x, h] of HB) { box(g, 0.1, h, 1.3, wood, x, F + h / 2, zc, 0.03); for (const z of [zf + 0.02, zb - 0.02]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.055, 18, 12), sm(0xe0b040, { roughness: 0.4 })); k.position.set(x, F + h + 0.035, z); g.add(k); } }
  for (const z of [zf, zb]) box(g, HX1 - HX0 + 0.08, 0.3, 0.05, wood, (HX0 + HX1) / 2, 0.33, z, 0.012);
  // steel cladding of the boards (rises from the floor)
  U.clad = HB.map(([x, h]) => { const c = new THREE.Group(); c.position.set(x, F + 0.001, zc); const hh = Math.max(h, 1.0) + 0.13; const b = new THREE.Mesh(WB(0.6, -0.085, 0.085, 0, hh, -0.7, 0.7), steelM()); c.add(b); const z = new THREE.Mesh(WB(0.4, -0.092, 0.092, hh - 0.1, hh + 0.006, -0.707, 0.707), new THREE.MeshStandardMaterial({ map: hazT, roughness: 0.5 })); c.add(z); shadowAll(c); g.add(c); return c; });
  // side armour plates: hidden behind the rails, slide up
  U.plates = [[-0.345, 1], [-1.455, -1]].map(([z]) => { const p = new THREE.Mesh(WB(0.6, HX0 + 0.0, HX1 - 0.0, 0, 0.3, -0.018, 0.018), steelM()); p.position.set(0, 0.17, z); p.castShadow = p.receiveShadow = true; g.add(p); return p; });
  U.led = new THREE.MeshStandardMaterial({ color: 0x103040, emissive: 0x30c0ff, emissiveIntensity: 0, roughness: 0.4 }); const led = box(g, HX1 - HX0 - 0.1, 0.03, 0.012, U.led, (HX0 + HX1) / 2, 0.33, zf + 0.03); led.castShadow = false;
  // mattress halves on hinges
  const mm = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { c.fillStyle = '#e4ecf8'; c.fillRect(x, 0, 14, h); } }), roughness: 0.9 }); const hl = (HX1 - HX0) / 2 - 0.004;
  U.halves = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s < 0 ? HX0 + 0.004 : HX1 - 0.004, MB, 0); const m = new THREE.Mesh(RB(hl - 0.004, MT - MB, 1.04, 0.05), mm); m.position.set(-s * hl / 2, (MT - MB) / 2, zc); p.add(m); const b = box(p, hl - 0.03, 0.03, 1.0, darkSteelM(), -s * hl / 2, -0.016, zc); shadowAll(p); g.add(p); return p; });
  // armoured roller lid: slats from both boards
  U.slats = []; const n = 10, sw = hl / n; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const b = new THREE.Mesh(RB(sw - 0.006, 0.05, 1.27, 0.014), i === 0 ? new THREE.MeshStandardMaterial({ map: hazT, roughness: 0.5 }) : darkSteelM({ color: 0xe8f0f8 })); b.position.set(0, LID, zc); b.castShadow = b.receiveShadow = true; g.add(b); U.slats.push({ b, s, i }); }
  U.setLid = (k) => U.slats.forEach(({ b, s, i }) => { const d = k * hl - (i + 0.5) * sw; b.visible = d > -0.02; b.position.x = s < 0 ? HX0 + d : HX1 - d; });
  U.setMat = (k) => { U.halves[0].rotation.z = -k * Math.PI / 2; U.halves[1].rotation.z = k * Math.PI / 2; };
  U.setArm = (k) => { U.plates.forEach((p) => (p.position.y = 0.17 + 0.26 * k)); U.clad.forEach((c) => { c.visible = k > 0.01; c.scale.y = Math.max(0.01, k); }); U.led.emissiveIntensity = k * 2.2; };
  // floor hatch leaves: slide sideways into the slab
  U.leaves = [-1, 1].map((s) => { const o = new THREE.Group(); const w = (HX1 - HX0) / 2; const m = new THREE.Mesh(WB(0.6, s < 0 ? -w : 0.002, s < 0 ? -0.002 : w, -0.17, -0.07, R.BZ0 + 0.003, -0.004), darkSteelM()); o.add(m); const h = new THREE.Mesh(WB(0.3, s < 0 ? -0.09 : 0.004, s < 0 ? -0.004 : 0.09, -0.174, -0.066, R.BZ0 + 0.004, -0.003), new THREE.MeshStandardMaterial({ map: hazT, roughness: 0.5 })); o.add(h); o.position.x = R.BX; shadowAll(o); g.add(o); return o; });
  U.setLeaf = (k) => U.leaves.forEach((o, i) => (o.position.x = R.BX + (i ? 1 : -1) * k * 1.121));
  U.setLid(0); U.setMat(0); U.setArm(0); U.setLeaf(0); shadowAll(g); g.userData = U; return g; }
export function makePillow() { const geo = new THREE.SphereGeometry(1, 32, 20); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const f = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e); p.setXYZ(i, f(p.getX(i), 0.55) * 0.2, p.getY(i) * 0.085, f(p.getZ(i), 0.55) * 0.36); } geo.computeVertexNormals(); const m = new THREE.Mesh(geo, sm(0xfff6e4, { roughness: 0.9 })); m.castShadow = m.receiveShadow = true; return m; }
// quilt: heightfield over the lying body; origin on the mattress top under the hips; x from −0.36 (chest) to 0.98 (past the feet)
export function makeBlanket() { const NX = 50, NZ = 34; const geo = new THREE.BufferGeometry(); const P = new Float32Array((NX + 1) * (NZ + 1) * 3), UV = new Float32Array((NX + 1) * (NZ + 1) * 2), ix = []; const X0 = -0.36, X1 = 0.98;
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) { const k = i * (NZ + 1) + j; UV[k * 2] = i / NX * 2.0; UV[k * 2 + 1] = j / NZ * 1.5; if (i < NX && j < NZ) ix.push(k, k + 1, k + NZ + 1, k + 1, k + NZ + 2, k + NZ + 1); }
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); geo.setIndex(ix);
  const t = canvasTex(512, 512, (c, w, h) => { const cs = ['#f04a3a', '#ffc83a', '#3aa0e8', '#ff8a3a']; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = cs[(x + y * 2 + (y >> 1)) % 4]; c.fillRect(x * 128, y * 128, 128, 128); c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 5; c.setLineDash([14, 10]); c.strokeRect(x * 128 + 8, y * 128 + 8, 112, 112); } });
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  m.userData.set = (br, wave, t, flat = 0) => { for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) { const k = (i * (NZ + 1) + j) * 3; const u = i / NX, x = lerp(X0, X1, u), z = (j / NZ - 0.5) * 1.02; const az = Math.abs(z) / 0.51; const body = 1 - clamp((az - 0.5) / 0.42); const bs = body * body * (3 - 2 * body) * (1 - flat); const feet = Math.exp(-Math.pow((x - 0.68) / 0.16, 2)); const end = clamp((X1 - x) / 0.14); const h = 0.02 + bs * (0.29 + 0.17 * feet + br * Math.exp(-Math.pow((x + 0.1) / 0.3, 2))) * (end * end * (3 - 2 * end));
      P[k] = x; P[k + 1] = h + 0.006 * Math.sin(x * 23 + z * 9) * bs + wave * (0.1 * Math.sin(x * 5 + t * 16) + 0.09 * Math.sin(z * 8 + t * 13)) + wave * 0.22 * az * az; P[k + 2] = z * (1 - 0.12 * wave); } geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); };
  m.userData.set(0, 0, 0); return m; }

// ================= BUNKER INTERIOR =================
export function makeBunkerStuff(screenTex) { const g = new THREE.Group(), U = {}; const F = R.BY0; const F1 = F + 0.002;
  // landing mat
  { const m = new THREE.Mesh(RB(2.06, R.MAT, 1.24, 0.09), sm(0x2a78d8, { roughness: 0.6 })); m.position.set(R.BX, F1 + R.MAT / 2, -0.9); g.add(m); U.mat = m; }
  // shelves with supplies
  { const s = new THREE.Group(); s.position.set(-2.02, F1, R.BZB + 0.02); const mm = metal(0x4a5666, 0.4); const W = 1.5, D = 0.42; for (const x of [-W / 2, W / 2]) for (const z of [0.03, D - 0.03]) box(s, 0.05, 1.95, 0.05, mm, x, 0.975, z); const ys = [0.18, 0.72, 1.26, 1.76]; for (const y of ys) box(s, W - 0.052, 0.035, D - 0.004, mm, 0, y, D / 2);
    const cols = [0xe8483a, 0x4aa84a, 0xffb02a, 0x3a88e0]; const lab = cols.map((c, i) => new THREE.MeshStandardMaterial({ map: canvasTex(256, 128, (q, w, h) => { q.fillStyle = '#' + new THREE.Color(c).getHexString(); q.fillRect(0, 0, w, h); q.fillStyle = '#fff'; q.fillRect(0, 34, w, 60); q.fillStyle = '#222'; q.font = '800 42px Mont'; q.textAlign = 'center'; q.textBaseline = 'middle'; for (const x of [64, 192]) q.fillText(['МЯСО', 'ГОРОХ', 'СУП', 'РЫБА'][i], x, 66); }), roughness: 0.4 })); const tin = metal(0xc8ced6, 0.3);
    const can = (x, y, z, i) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.17, 24), [lab[i % 4], tin, tin]); c.position.set(x, y + 0.0175 + 0.086, z); c.rotation.y = 1.57 + hash(x * 9 + y) * 0.5; s.add(c); };
    for (let i = 0; i < 7; i++) { can(-0.6 + i * 0.2, ys[2], 0.3, i); can(-0.6 + i * 0.2, ys[2], 0.12, i + 1); if (i < 6) can(-0.5 + i * 0.2, ys[2] + 0.171, 0.3, i + 2); }
    const wat = new THREE.MeshStandardMaterial({ color: 0x4ab0f0, roughness: 0.12, emissive: 0x1a5a90, emissiveIntensity: 0.35 }), capM = sm(0x2a5ae0); for (let i = 0; i < 5; i++) { const x = -0.56 + i * 0.28; const b = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.1, 0], [0.105, 0.03], [0.1, 0.1], [0.105, 0.17], [0.1, 0.25], [0.05, 0.33], [0.035, 0.36], [0.035, 0.38], [0, 0.38]].map((p) => new THREE.Vector2(...p)), 24), wat); b.position.set(x, ys[1] + 0.018, 0.22); s.add(b); cyl(s, 0.04, 0.04, 0.035, capM, x, ys[1] + 0.416, 0.22, 16); }
    for (let i = 0; i < 3; i++) { const x = -0.48 + i * 0.48; box(s, 0.42, 0.36, 0.34, sm(0xc89a62, { roughness: 0.85 }), x, ys[0] + 0.2, 0.21, 0.012); const d = decal(label(['КРУПА', 'МАКАРОНЫ', 'САХАР'][i], '#5a3214', 54, 320, 100), 0.36, 0.115); d.position.set(x, ys[0] + 0.21, 0.3835); s.add(d); }
    for (let i = 0; i < 4; i++) { const j = new THREE.Group(); j.position.set(-0.51 + i * 0.34, ys[3] + 0.018, 0.22); cyl(j, 0.075, 0.075, 0.15, sm([0xd8402a, 0xe89a2a, 0x8a2a5a, 0x7aa83a][i], { roughness: 0.2 }), 0, 0.075, 0, 20); cyl(j, 0.08, 0.08, 0.03, sm(0xf0e8d0), 0, 0.166, 0, 20); s.add(j); } shadowAll(s); g.add(s); U.shelf = s; }
  // corner monitor on a desk (turned 45° towards the chair)
  { const d = new THREE.Group(); d.position.set(1.62, F1, -2.42); d.rotation.y = -Math.PI / 4; const top = sm(0xd89a58, { roughness: 0.5 }), leg = metal(0x3c4654); box(d, 1.25, 0.05, 0.5, top, 0, 0.7, 0.05, 0.012); for (const x of [-0.55, 0.55]) box(d, 0.05, 0.674, 0.42, leg, x, 0.337, 0.05); 
    box(d, 1.44, 0.92, 0.07, sm(0x20242e, { roughness: 0.35 }), 0, 1.46, -0.1, 0.03); cyl(d, 0.05, 0.05, 0.3, leg, 0, 0.865, -0.1); box(d, 0.4, 0.02, 0.22, leg, 0, 0.736, -0.1); const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.33, 0.81), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: true })); scr.position.set(0, 1.46, -0.0615); d.add(scr); U.screen = scr;
    const kb = box(d, 0.5, 0.025, 0.17, sm(0x2c323e), 0, 0.7385, 0.17, 0.008); for (let i = 0; i < 3; i++) box(d, 0.44, 0.008, 0.035, sm(0x9aa6b8), 0, 0.754, 0.12 + i * 0.048); shadowAll(d); scr.castShadow = false; g.add(d); U.desk = d; }
  // chair
  { const c = new THREE.Group(); c.position.set(0.98, F1, -1.72); c.rotation.y = 3 * Math.PI / 4; const m = sm(0xe8483a, { roughness: 0.6 }); box(c, 0.5, 0.1, 0.46, m, 0, 0.4, 0, 0.04); const b = box(c, 0.48, 0.5, 0.09, m, 0, 0.75, -0.25, 0.04); cyl(c, 0.03, 0.03, 0.26, metal(0x3c4654), 0, 0.215, 0); cyl(c, 0.2, 0.23, 0.05, metal(0x3c4654), 0, 0.03, 0, 24); shadowAll(c); g.add(c); U.chair = c; }
  // lamps
  { U.lampM = new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xffedc0, emissiveIntensity: 1.3 }); for (const x of [-2.4, 1.4]) { box(g, 0.75, 0.05, 0.14, metal(0x4a5666), x, R.BY1 - 0.027, -1.9, 0.01); const l = box(g, 0.68, 0.03, 0.09, U.lampM, x, R.BY1 - 0.066, -1.9, 0.01); l.castShadow = false; } }
  // easter egg: stencil on the back wall + crate
  { const d = decal(label('ПОДПИШИСЬ', '#ffd21f', 92, 640, 128), 1.25, 0.25, { opacity: 0.9 }); d.position.set(-0.35, F + 1.72, R.BZB + 0.006); g.add(d); const c = new THREE.Group(); c.position.set(-0.35, F1, R.BZB + 0.34); box(c, 0.72, 0.5, 0.5, sm(0x5a7a4a, { roughness: 0.7 }), 0, 0.25, 0, 0.02); for (const x of [-0.25, 0.25]) box(c, 0.05, 0.52, 0.52, metal(0x3c4654), x, 0.262, 0); const t = decal(label('SOS', '#ffffff', 90, 256, 128), 0.32, 0.16); t.position.set(0, 0.26, 0.253); c.add(t); shadowAll(c); t.castShadow = false; g.add(c); }
  // extinguisher on the right wall
  { const e = new THREE.Group(); e.position.set(R.BX1 - 0.1, F + 0.95, -0.7); cyl(e, 0.07, 0.07, 0.36, sm(0xe0302a, { roughness: 0.3 }), 0, 0, 0); const t = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 10, 0, 6.3, 0, 1.57), sm(0xe0302a, { roughness: 0.3 })); t.position.y = 0.18; e.add(t); cyl(e, 0.02, 0.02, 0.07, metal(0x202428), 0, 0.27, 0); box(e, 0.03, 0.08, 0.05, metal(0x7a8696), 0.083, 0.08, 0); shadowAll(e); g.add(e); }
  g.userData = U; return g; }

// ================= CHARACTERS =================
function clayMaps() { const bump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, q = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - q, y - q, q * 2, q * 2); }
    for (let i = 0; i < 18; i++) { const sc = 0.6 + r() * 0.7; g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 3); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); } }, [1.5, 1.5], false);
  const tone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, q = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - q, y - q, q * 2, q * 2); } }, [1.5, 1.5]); return { bump, tone }; }
export function applyClay(chars) { const { bump, tone } = clayMaps(); const done = new Set(); for (const p of chars) p.group.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; if (o === p.faceMesh || Array.isArray(o.material) || done.has(o.material) || o.material.transparent || o.material.metalness > 0.3 || o.material.emissive?.r > 0.1) return; const m = o.material; done.add(m); if (!m.map) m.map = tone; m.bumpMap = bump; m.bumpScale = 4.5; m.roughness = 0.62; m.needsUpdate = true; }); }
const maskCache = new Map();
// burglar: the head itself is the knitted mask, eye and mouth openings are painted on the face decal
export function makeBandit({ mask = '#2a2c38', coat = '#e8e4da', pants = '#2a3040', stripes = null } = {}) {
  const c = new Char3D({ smooth: true, skin: mask, hair: mask, coat, pants, shoes: '#1c1c22', sole: '#0f0f12', coatLen: 0 }); c.hair.visible = false; const M = c.M;
  if (stripes) { M.coat.map = canvasTex(64, 256, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? stripes : '#ffffff'; g.fillRect(0, i * h / 8, w, h / 8 + 1); } }, [1, 1]); M.coat.color.set('#ffffff'); }
  const kn = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.045, 12, 32), M.skin); kn.rotation.x = Math.PI / 2; kn.position.y = 0.665; c.spine.add(kn);
  const orig = c.setFace.bind(c); c.setFace = (f) => { orig(f); const base = c.faceMat.map; const key = base.uuid; if (!maskCache.has(key)) { const S = base.image; const cv = document.createElement('canvas'); cv.width = S.width; cv.height = S.height; const g = cv.getContext('2d'); const cx = 512, cy = 256; const wide = c.face.eyes === 'wide';
      const hole = (path) => { g.fillStyle = 'rgba(255,255,255,0.35)'; g.save(); path(1.08); g.fill(); g.restore(); g.fillStyle = '#f2c49b'; path(1); g.fill(); };
      hole((k) => { g.beginPath(); const w = 236 * k, h = (wide ? 106 : 92) * k; g.roundRect(cx - w, cy - 24 - h, w * 2, h * 2, h * 0.95); }); hole((k) => { g.beginPath(); g.ellipse(cx, cy + 142, 84 * k + 4, (['scream', 'grin'].includes(c.face.mouth) ? 82 : 52) * k + 4, 0, 0, 7); });
      g.drawImage(S, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; maskCache.set(key, t); } c.faceMat.map = maskCache.get(key); };
  c.setFace({}); return c; }
export function makeCop(col = '#2a4a9a') { const c = new Char3D({ smooth: true, coat: col, pants: '#1e2a4a', shoes: '#1a1a1e', sole: '#101014', coatLen: 0, hair: '#4a2a18', buttons: '#ffd040' }); putHat(c, 'furazhka', { color: col, band: 0xb8281e }); const b = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.035, 10, 36), sm(0x17171c)); b.rotation.x = Math.PI / 2; b.scale.set(1.08, 0.82, 1); b.position.y = 0.04; c.hips.add(b); const bd = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), sm(0xffd040, { roughness: 0.3 })); bd.scale.z = 0.4; bd.position.set(0.1, 0.46, 0.155); c.spine.add(bd); return c; }
// ---------- tools (grip at the origin, along +y) ----------
export function makeCrowbar() { const g = new THREE.Group(); const c = new THREE.CatmullRomCurve3([[0, -0.12, 0], [0, 0.2, 0], [0, 0.62, 0], [0.0, 0.74, 0.03], [0, 0.78, 0.1], [0, 0.73, 0.17]].map((p) => V3(...p))); const m = new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.026, 12), sm(0xe03a2a, { roughness: 0.35 })); g.add(m); for (const i of [0, 1]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 8), m.material); s.position.copy(c.getPoint(i)); g.add(s); } shadowAll(g); return g; }
export function makeBat() { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.16], [0.045, -0.155], [0.045, -0.125], [0.026, -0.11], [0.028, 0.15], [0.055, 0.5], [0.062, 0.72], [0.045, 0.79], [0, 0.805]].map((p) => new THREE.Vector2(...p)), 24), sm(0xd8a05a, { roughness: 0.5 })); g.add(m); cyl(g, 0.0325, 0.0315, 0.2, sm(0x3a3a44), 0, 0.0, 0, 18); shadowAll(g); return g; }
export function makeTorch() { const g = new THREE.Group(); const m = sm(0x2c323e, { roughness: 0.4 }); cyl(g, 0.034, 0.034, 0.24, m, 0, 0.05, 0); cyl(g, 0.062, 0.036, 0.08, sm(0xffc81f, { roughness: 0.4 }), 0, 0.21, 0); const l = new THREE.Mesh(new THREE.CircleGeometry(0.054, 20), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c0, emissiveIntensity: 2 })); l.rotation.x = -Math.PI / 2; l.position.y = 0.2515; g.add(l); shadowAll(g); return g; }
export function makeWrench() { const g = new THREE.Group(); const s = new THREE.Shape(); s.moveTo(-0.03, -0.12); s.lineTo(0.03, -0.12); s.lineTo(0.03, 0.28); s.lineTo(0.085, 0.34); s.lineTo(0.085, 0.45); s.lineTo(0.035, 0.47); s.lineTo(0.035, 0.385); s.lineTo(-0.035, 0.385); s.lineTo(-0.035, 0.47); s.lineTo(-0.085, 0.45); s.lineTo(-0.085, 0.34); s.lineTo(-0.03, 0.28); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }); e.translate(0, 0, -0.015); g.add(new THREE.Mesh(e, metal(0xc8d0da, 0.3))); shadowAll(g); return g; }
export function makeFoodCan() { const g = new THREE.Group(); cyl(g, 0.09, 0.09, 0.19, sm(0xe8483a, { roughness: 0.4 }), 0, 0, 0, 24); cyl(g, 0.0915, 0.0915, 0.09, sm(0xffffff, { roughness: 0.5 }), 0, 0, 0, 24); cyl(g, 0.083, 0.083, 0.012, metal(0xc8ced6), 0, 0.095, 0, 24); shadowAll(g); return g; }
export function makePopcorn() { const g = new THREE.Group(); const t = canvasTex(256, 64, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#e8302a' : '#ffffff'; c.fillRect(i * 16, 0, 16, h); } }); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.105, 0.26, 28, 1, true), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide })); g.add(b); const bt = new THREE.Mesh(new THREE.CircleGeometry(0.105, 24), sm(0xffffff)); bt.rotation.x = Math.PI / 2; bt.position.y = -0.129; g.add(bt); const pm = sm(0xfff0b8, { roughness: 0.8 }); const r = rng(5); for (let i = 0; i < 34; i++) { const a = i * 2.4, q = Math.sqrt(i / 34) * 0.125; const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03 + r() * 0.012, 1), pm); p.position.set(Math.cos(a) * q, 0.115 + (0.125 - q) * 0.45 + r() * 0.01, Math.sin(a) * q); g.add(p); } shadowAll(g); return g; }
export function makePolice() { const g = makeCar(0xf4f6fa, 3); const U = {}; const bl = sm(0x2a5ae0, { roughness: 0.4 }); for (const s of [-1, 1]) { box(g, 3.2, 0.2, 0.02, bl, 0, 0.7, s * 0.853, 0.006); const d = decal(label('ПОЛИЦИЯ', '#ffffff', 92, 640, 128), 1.1, 0.19); d.position.set(0, 0.7, s * 0.866); if (s < 0) d.rotation.y = Math.PI; g.add(d); }
  box(g, 0.24, 0.05, 1.1, sm(0x20242e), -0.15, 1.505, 0, 0.015); U.r = new THREE.MeshStandardMaterial({ color: 0xff3020, emissive: 0xff2010, emissiveIntensity: 1 }); U.b = new THREE.MeshStandardMaterial({ color: 0x3060ff, emissive: 0x2050ff, emissiveIntensity: 1 }); box(g, 0.2, 0.13, 0.48, U.r, -0.15, 1.595, 0.28, 0.04); box(g, 0.2, 0.13, 0.48, U.b, -0.15, 1.595, -0.28, 0.04); g.userData = U; return g; }
export function makeSkies() { const mk = (st, o) => { const t = canvasTex(64, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); st.forEach(([a, b]) => gr.addColorStop(a, b)); c.fillStyle = gr; c.fillRect(0, 0, w, h); }); const m = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false })); m.renderOrder = -1; return m; };
  const day = mk([[0, '#3a8ae0'], [0.45, '#8ec4f2'], [0.55, '#d8ecfa'], [1, '#d8ecfa']]); const night = new THREE.Group(); night.add(mk([[0, '#0e1a4a'], [0.36, '#1c3478'], [0.5, '#4a62b0'], [1, '#4a62b0']]));
  const r = rng(4), p = []; for (let i = 0; i < 420; i++) { const a = r() * 6.283, e = 0.04 + r() * 1.3; p.push(Math.cos(a) * Math.cos(e) * 280, Math.sin(e) * 280, Math.sin(a) * Math.cos(e) * 280); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); night.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xfff6d8, size: 1.7, fog: false, depthWrite: false })));
  const moon = new THREE.Mesh(new THREE.CircleGeometry(13, 40), new THREE.MeshBasicMaterial({ color: 0xfff2c4, fog: false })); moon.position.set(-14, 62, -240); moon.lookAt(0, 0, 0); night.add(moon); return { day, night }; }
