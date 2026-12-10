// Модели для «Убежище в диване» (стиль 3): диван с разрезом (пружины, жёсткий короб, поролон, скрытый разрез сзади с молнией),
// комната (стены с дверью и окном, пол, ковёр), телефон с экраном, канцелярский нож, фонарик.
// Диван — в своих координатах: пол y = 0, перед дивана +z, центр по x = 0. Разрез (cutaway) — плоскость z = SOFA.ZC.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, canvasTex } from '../lib.js';
import { pbr } from '../real.js';

export const SOFA = {
  W: 2.5, D: 1.0, ARM: 0.2, BACK: 0.22, BASE: 0.45, SEAT: 0.57, TOP: 0.92, ARMH: 0.66, ZC: 0.26,
  // полость внутри (где лежит герой) и короб (открыт сзади — к скрытому разрезу)
  BX: 0.95, BZ0: -0.28, BZ1: 0.42, BY0: 0.07, BY1: 0.375, LID: 0.02, FOAM: 0.05,
  // разрез сзади (по ширине и высоте)
  SX: 0.95, SY0: 0.1, SY1: 0.4,
};

// ---------------- textures ----------------
function fabricTex(base, seed = 3) {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.06})`; g.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.05})`; g.fillRect(x, 0, 1, h); }
    for (let i = 0; i < 2500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.05)'; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1); }
  });
}
function plywoodTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rng(12); g.fillStyle = '#d8b88a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const y = r() * h; g.strokeStyle = `rgba(${120 + r() * 40},${80 + r() * 30},${40},${0.12 + r() * 0.2})`; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 6 + (r() - 0.5) * 3); g.stroke(); }
    for (let i = 0; i < 6; i++) { const x = r() * w, y = r() * h; const gr = g.createRadialGradient(x, y, 1, x, y, 10 + r() * 10); gr.addColorStop(0, 'rgba(90,50,20,0.55)'); gr.addColorStop(1, 'rgba(90,50,20,0)'); g.fillStyle = gr; g.fillRect(x - 25, y - 25, 50, 50); }
  });
}
function foamTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rng(21); g.fillStyle = '#e9d27c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const x = r() * w, y = r() * h, s = 0.6 + r() * 2.2; g.fillStyle = r() < 0.7 ? `rgba(150,110,30,${0.25 + r() * 0.35})` : 'rgba(255,250,210,0.5)'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); }
  });
}
function rugTex() {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(8); g.fillStyle = '#7a2e2a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d8c6a0'; g.lineWidth = 18; g.strokeRect(40, 40, w - 80, h - 80); g.strokeStyle = '#2a3a4a'; g.lineWidth = 30; g.strokeRect(90, 90, w - 180, h - 180);
    g.fillStyle = '#c89a50'; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { g.save(); g.translate(200 + i * 156, 200 + j * 156); g.rotate(Math.PI / 4); g.fillRect(-34, -34, 68, 68); g.fillStyle = '#2a3a4a'; g.fillRect(-14, -14, 28, 28); g.fillStyle = '#c89a50'; g.restore(); }
    for (let i = 0; i < 40000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? 0 : 255},${r() < 0.5 ? 0 : 255},${r() < 0.5 ? 0 : 255},0.05)`; g.fillRect(r() * w, r() * h, 2, 2); }
  });
}
// подушка с вышивкой «ПОДПИШИСЬ» (пасхалка)
function pillowTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rng(5); g.fillStyle = '#d9cbb0'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.04})`; g.fillRect(0, y, w, 1); }
    g.strokeStyle = '#8a3a2a'; g.lineWidth = 6; g.setLineDash([10, 8]); g.strokeRect(40, 40, w - 80, h - 80); g.setLineDash([]);
    g.font = '800 64px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#8a3a2a'; g.fillText('ПОДПИШИСЬ', w / 2, h / 2 - 10);
    g.fillStyle = '#c0392b'; g.beginPath(); const x = w / 2, y = h / 2 + 80; g.moveTo(x, y + 26); g.bezierCurveTo(x - 50, y - 10, x - 20, y - 40, x, y - 14); g.bezierCurveTo(x + 20, y - 40, x + 50, y - 10, x, y + 26); g.fill();
  });
}

const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
const rbox = (w, h, d, r, mat) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
// box with explicit bounds
const bb = (x0, x1, y0, y1, z0, z1, mat, round = 0) => { const m = round ? rbox(x1 - x0, y1 - y0, z1 - z0, round, mat) : box(x1 - x0, y1 - y0, z1 - z0, mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return sh(m); };

// ---------------- the sofa ----------------
export function makeSofa() {
  const S = SOFA; const g = new THREE.Group();
  const fT = fabricTex('#9a4e34'); fT.repeat.set(3, 3);
  const fabric = new THREE.MeshPhysicalMaterial({ map: fT, bumpMap: fT, bumpScale: 1.2, roughness: 0.92, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xe8a080) });
  const lining = new THREE.MeshStandardMaterial({ color: 0x2a2624, roughness: 1 });
  const frameWood = pbr('brown_planks_03', [0.6, 0.6], { color: 0xc09070 });
  const pT = plywoodTex(); pT.repeat.set(1, 1); const ply = new THREE.MeshStandardMaterial({ map: pT, roughness: 0.75, bumpMap: pT, bumpScale: 0.6 });
  const plyEdge = new THREE.MeshStandardMaterial({ color: 0xc8a070, roughness: 0.8 });
  const foT = foamTex(); foT.repeat.set(2, 2); const foam = new THREE.MeshStandardMaterial({ map: foT, bumpMap: foT, bumpScale: 2.0, roughness: 1 });
  const legM = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.5 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.9, roughness: 0.35 });
  const hx = S.W / 2, ix = hx - S.ARM, zb = -S.D / 2, zf = S.D / 2, zi = zb + S.BACK;
  const parts = { full: new THREE.Group(), cut: new THREE.Group(), always: new THREE.Group() }; g.add(parts.full, parts.cut, parts.always);
  const A = parts.always, F = parts.full, C = parts.cut;
  // legs
  for (const x of [-hx + 0.08, hx - 0.08]) for (const z of [zb + 0.08, zf - 0.08]) { const l = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.018, 0.05, 10), legM)); l.position.set(x, 0.025, z); A.add(l); }
  // --- backrest frame: built around the hidden slot (slot plug hidden when the slit is open) ---
  const sx = S.SX, sy0 = S.SY0, sy1 = S.SY1;
  A.add(bb(-ix, ix, 0.05, sy0, zb, zi, fabric));                 // below slot
  A.add(bb(-ix, -sx, sy0, sy1, zb, zi, fabric)); A.add(bb(sx, ix, sy0, sy1, zb, zi, fabric));
  A.add(bb(-ix, ix, sy1, S.TOP - 0.04, zb, zi, fabric));          // above slot
  A.add(bb(-ix - 0.02, ix + 0.02, S.TOP - 0.1, S.TOP, zb - 0.01, zi + 0.02, fabric, 0.05)); // rounded top rail
  const plug = bb(-sx, sx, sy0, sy1, zb, zi, fabric); A.add(plug);
  // slot interior lining (visible when open)
  const slotIn = new THREE.Group(); slotIn.add(bb(-sx, sx, sy0 - 0.005, sy0, zb, zi, lining), bb(-sx, sx, sy1, sy1 + 0.005, zb, zi, lining)); slotIn.visible = false; A.add(slotIn);
  // flaps of the slit + zipper (on the back face z = zb)
  const flapT = new THREE.Group(), flapB = new THREE.Group(); const fh = (sy1 - sy0) / 2;
  { const m = sh(box(sx * 2, fh, 0.012, fabric)); m.position.set(0, -fh / 2, 0); flapT.add(m); flapT.position.set(0, sy1, zb - 0.008);
    const n = sh(box(sx * 2, fh, 0.012, fabric)); n.position.set(0, fh / 2, 0); flapB.add(n); flapB.position.set(0, sy0, zb - 0.008); A.add(flapT, flapB); }
  const zipM = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 });
  const zipLine = sh(box(sx * 2, 0.014, 0.006, zipM)); zipLine.position.set(0, (sy0 + sy1) / 2, zb - 0.016); A.add(zipLine);
  const pull = new THREE.Group(); { const p1 = sh(box(0.03, 0.02, 0.012, steel)); const p2 = sh(box(0.016, 0.05, 0.004, steel)); p2.position.set(0, -0.03, -0.006); pull.add(p1, p2); }
  pull.position.set(-sx, (sy0 + sy1) / 2, zb - 0.022); A.add(pull);
  // --- armrests ---
  for (const s of [-1, 1]) { F.add(bb(s > 0 ? ix : -hx, s > 0 ? hx : -ix, 0.05, S.ARMH, zb, zf, fabric, 0.06));
    const cut = new THREE.Mesh(new THREE.BoxGeometry(S.ARM, S.ARMH - 0.05, S.ZC - zb), [fabric, fabric, fabric, fabric, foam, fabric]); cut.position.set(s * (ix + S.ARM / 2), (S.ARMH + 0.05) / 2, (zb + S.ZC) / 2); C.add(sh(cut)); }
  // --- base shell (front panel, deck) ---
  F.add(bb(-ix, ix, 0.05, S.BASE, zf - 0.03, zf, fabric));
  const deckF = bb(-ix, ix, S.BASE - 0.025, S.BASE, zi, zf - 0.03, lining); F.add(deckF);
  const deckC = new THREE.Mesh(new THREE.BoxGeometry(ix * 2, 0.025, S.ZC - zi), [lining, lining, lining, lining, frameWood, lining]); deckC.position.set(0, S.BASE - 0.0125, (zi + S.ZC) / 2); C.add(sh(deckC));
  const bottom = bb(-ix, ix, 0.05, 0.07, zi, S.ZC, lining); A.add(bottom);
  // frame rails visible in the section
  for (const s of [-1, 1]) { const r = bb(s * ix - (s > 0 ? 0.05 : 0), s * ix + (s > 0 ? 0 : 0.05), 0.07, S.BASE - 0.025, zi, S.ZC, frameWood); C.add(r); }
  // --- seat cushions (2) ---
  const seat = new THREE.Group(); g.add(seat); const seatF = [], seatC = [];
  for (const s of [-1, 1]) { const x0 = s < 0 ? -ix : 0.005, x1 = s < 0 ? -0.005 : ix;
    const f = bb(x0, x1, S.BASE, S.SEAT, zi, zf + 0.02, fabric, 0.05); seat.add(f); seatF.push(f);
    const c = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, S.SEAT - S.BASE, S.ZC - zi), [fabric, fabric, fabric, fabric, foam, fabric]); c.position.set((x0 + x1) / 2, (S.BASE + S.SEAT) / 2, (zi + S.ZC) / 2); seat.add(sh(c)); seatC.push(c); }
  // --- back cushions (2) + pillow ---
  for (const s of [-1, 1]) { const c = rbox(ix - 0.01, 0.4, 0.2, 0.07, fabric); c.position.set(s * ix / 2, S.SEAT + 0.19, zi + 0.08); c.rotation.x = -0.12; A.add(sh(c)); }
  const pillow = rbox(0.42, 0.42, 0.12, 0.05, new THREE.MeshPhysicalMaterial({ map: pillowTex(), roughness: 0.9, sheen: 0.6, sheenColor: new THREE.Color(0xffffff) }));
  pillow.position.set(-ix + 0.32, S.SEAT + 0.2, zi + 0.22); pillow.rotation.set(-0.25, 0.35, 0.08); A.add(sh(pillow));
  // --- coil springs ---
  const springs = [];
  { const turns = 6, r = 0.062, h = S.BASE - 0.025 - 0.07; const pts = []; for (let i = 0; i <= turns * 24; i++) { const a = i / 24 * Math.PI * 2; const y = i / (turns * 24); const rr = r * (0.85 + 0.15 * Math.cos(y * Math.PI * 2)); pts.push(new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr)); }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 40, 0.0055, 6);
    for (let i = 0; i < 9; i++) for (const z of [-0.14, 0.12]) { const x = -1.0 + i * 0.25; const m = new THREE.Mesh(geo, steel.clone()); m.castShadow = true; const grp = new THREE.Group(); grp.add(m); grp.position.set(x, 0.07, z); grp.userData = { x, z, h, center: Math.abs(x) < 0.8 }; m.scale.y = h; g.add(grp); springs.push(grp); } }
  // --- rigid plywood box + foam ---
  const boxParts = [];
  { const t = 0.02, X = S.BX, z0 = S.BZ0, z1 = S.BZ1, y0 = S.BY0, y1 = S.BY1;
    const add = (m) => { m.userData.home = m.position.clone(); g.add(m); boxParts.push(m); };
    add(bb(-X, X, y0, y0 + t, z0, z1, ply));                                   // 0 bottom
    add(bb(-X, -X + t, y0 + t, y1, z0, z1, ply)); add(bb(X - t, X, y0 + t, y1, z0, z1, ply)); // 1,2 ends
    add(bb(-X + t, X - t, y0 + t, y1, z1 - t, z1, ply));                       // 3 front (hidden in the section)
    add(bb(-X, X, y1, y1 + S.LID, z0, z1, ply)); }                             // 4 lid
  const foamSlab = bb(-ix + 0.01, ix - 0.01, S.BY1 + S.LID, S.BY1 + S.LID + S.FOAM, zi + 0.01, zf - 0.04, foam);
  foamSlab.userData.home = foamSlab.position.clone(); g.add(foamSlab);
  // cut in the front fabric (the «wrong way» slit) — dark gash on the front panel
  const gash = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.05), new THREE.MeshBasicMaterial({ color: 0x0c0806 })); gash.position.set(0, 0.27, zf + 0.002); g.add(gash);
  return { group: g, parts, plug, slotIn, flapT, flapB, pull, zipLine, seat, seatF, seatC, deckF, deckC, springs, boxParts, foamSlab, gash, fabric };
}

// ---------------- room ----------------
// x ∈ [-RX, RX], z ∈ [RZ0, RZ1], height RH; door on the right wall (x = RX), window on the left wall (x = -RX)
export const ROOM = { RX: 3.4, RZ0: -2.8, RZ1: 3.4, RH: 2.7, DZ0: 0.95, DZ1: 1.9, DH: 2.1, WZ0: -0.5, WZ1: 0.9, WY0: 0.9, WY1: 2.2 };
export function makeRoom() {
  const R = ROOM; const g = new THREE.Group();
  const wallM = pbr('painted_plaster_wall', [2.5, 1.2], { color: 0xd8cbb4 });
  const floorM = pbr('brown_planks_03', [3, 3.5], { color: 0xc8a888 });
  const ceilM = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 1 });
  const W = R.RX * 2, D = R.RZ1 - R.RZ0, zc = (R.RZ0 + R.RZ1) / 2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorM); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, zc); floor.receiveShadow = true; g.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilM); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, R.RH, zc); g.add(ceil);
  // wall piece: rectangle in a wall plane (inward facing)
  const piece = (wall, a0, a1, y0, y1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(a1 - a0, y1 - y0), wallM); m.receiveShadow = true; m.castShadow = true;
    if (wall === 'back') { m.position.set((a0 + a1) / 2, (y0 + y1) / 2, R.RZ0); }
    else if (wall === 'front') { m.position.set((a0 + a1) / 2, (y0 + y1) / 2, R.RZ1); m.rotation.y = Math.PI; }
    else if (wall === 'left') { m.position.set(-R.RX, (y0 + y1) / 2, (a0 + a1) / 2); m.rotation.y = Math.PI / 2; }
    else { m.position.set(R.RX, (y0 + y1) / 2, (a0 + a1) / 2); m.rotation.y = -Math.PI / 2; }
    g.add(m); return m; };
  const walls = { back: [piece('back', -R.RX, R.RX, 0, R.RH)], front: [piece('front', -R.RX, R.RX, 0, R.RH)], left: [], right: [] };
  walls.left.push(piece('left', R.RZ0, R.WZ0, 0, R.RH), piece('left', R.WZ1, R.RZ1, 0, R.RH), piece('left', R.WZ0, R.WZ1, 0, R.WY0), piece('left', R.WZ0, R.WZ1, R.WY1, R.RH));
  walls.right.push(piece('right', R.RZ0, R.DZ0, 0, R.RH), piece('right', R.DZ1, R.RZ1, 0, R.RH), piece('right', R.DZ0, R.DZ1, R.DH, R.RH));
  // baseboards
  const bm = new THREE.MeshStandardMaterial({ color: 0xece6da, roughness: 0.6 });
  g.add(bb(-R.RX, R.RX, 0, 0.09, R.RZ0, R.RZ0 + 0.015, bm), bb(-R.RX, R.RX, 0, 0.09, R.RZ1 - 0.015, R.RZ1, bm), bb(-R.RX, -R.RX + 0.015, 0, 0.09, R.RZ0, R.RZ1, bm));
  g.add(bb(R.RX - 0.015, R.RX, 0, 0.09, R.RZ0, R.DZ0 - 0.06, bm), bb(R.RX - 0.015, R.RX, 0, 0.09, R.DZ1 + 0.06, R.RZ1, bm));
  // door frame (casing) and window frame
  const caseM = new THREE.MeshStandardMaterial({ color: 0xf0ece4, roughness: 0.5 });
  g.add(bb(R.RX - 0.03, R.RX + 0.01, 0, R.DH + 0.08, R.DZ0 - 0.07, R.DZ0, caseM), bb(R.RX - 0.03, R.RX + 0.01, 0, R.DH + 0.08, R.DZ1, R.DZ1 + 0.07, caseM), bb(R.RX - 0.03, R.RX + 0.01, R.DH, R.DH + 0.08, R.DZ0 - 0.07, R.DZ1 + 0.07, caseM));
  g.add(bb(R.RX - 0.005, R.RX + 0.12, 0, R.DH, R.DZ0 - 0.005, R.DZ0, caseM), bb(R.RX - 0.005, R.RX + 0.12, 0, R.DH, R.DZ1, R.DZ1 + 0.005, caseM));
  const frm = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.4 });
  { const X = -R.RX; const z0 = R.WZ0, z1 = R.WZ1, y0 = R.WY0, y1 = R.WY1; g.add(bb(X - 0.1, X + 0.04, y0 - 0.05, y0, z0 - 0.05, z1 + 0.05, frm), bb(X - 0.1, X + 0.04, y1, y1 + 0.05, z0 - 0.05, z1 + 0.05, frm),
      bb(X - 0.1, X + 0.04, y0, y1, z0 - 0.05, z0, frm), bb(X - 0.1, X + 0.04, y0, y1, z1, z1 + 0.05, frm), bb(X - 0.08, X - 0.04, y0, y1, (z0 + z1) / 2 - 0.025, (z0 + z1) / 2 + 0.025, frm), bb(X - 0.08, X - 0.04, (y0 + y1) / 2 - 0.02, (y0 + y1) / 2 + 0.02, z0, z1, frm));
    const sill = bb(X, X + 0.18, y0 - 0.06, y0 - 0.02, z0 - 0.1, z1 + 0.1, frm); g.add(sill); }
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(R.WZ1 - R.WZ0, R.WY1 - R.WY0), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.0, transparent: true, opacity: 0.12, metalness: 0 }));
  glass.rotation.y = Math.PI / 2; glass.position.set(-R.RX - 0.06, (R.WY0 + R.WY1) / 2, (R.WZ0 + R.WZ1) / 2); g.add(glass);
  // rug
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.9), new THREE.MeshStandardMaterial({ map: rugTex(), roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.006, -0.3); rug.receiveShadow = true; g.add(rug);
  // framed pictures on the back wall
  const picT = (seed, sky) => canvasTex(256, 192, (gg, w, h) => { const r = rng(seed); const gr = gg.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, sky[0]); gr.addColorStop(1, sky[1]); gg.fillStyle = gr; gg.fillRect(0, 0, w, h);
    gg.fillStyle = sky[2]; gg.beginPath(); gg.moveTo(0, h); for (let x = 0; x <= w; x += 16) gg.lineTo(x, h * 0.55 + Math.sin(x * 0.03 + seed) * 20 + r() * 10); gg.lineTo(w, h); gg.fill(); gg.fillStyle = 'rgba(255,240,200,0.9)'; gg.beginPath(); gg.arc(w * 0.7, h * 0.3, 16, 0, 7); gg.fill(); });
  const backDeco = []; const pics = [[-0.55, 1.75, 0.62, 0.46, 3, ['#f0b070', '#e07050', '#3a4a3a']], [0.45, 1.8, 0.5, 0.38, 6, ['#8ac0e8', '#d8e8f0', '#4a6a3a']]];
  for (const [x, y, w, h, s, c] of pics) { const fr = bb(x - w / 2 - 0.03, x + w / 2 + 0.03, y - h / 2 - 0.03, y + h / 2 + 0.03, R.RZ0, R.RZ0 + 0.025, new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.5 })); g.add(fr);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: picT(s, c), roughness: 0.6 })); p.position.set(x, y, R.RZ0 + 0.027); g.add(p); backDeco.push(fr, p); }
  backDeco.push(...g.children.filter((o) => o.geometry && o.geometry.type === 'BoxGeometry' && o.position.z < R.RZ0 + 0.02));
  return { group: g, walls, ceil, floor, glass, backDeco };
}

// outside: night/day backdrop planes behind the window and the door
export function makeOutside() {
  const R = ROOM; const g = new THREE.Group();
  const mk = (night) => canvasTex(1024, 512, (gg, w, h) => { const r = rng(night ? 4 : 9); const gr = gg.createLinearGradient(0, 0, 0, h);
    if (night) { gr.addColorStop(0, '#0a1530'); gr.addColorStop(0.7, '#1c2d52'); gr.addColorStop(1, '#2a3550'); } else { gr.addColorStop(0, '#7fb2e8'); gr.addColorStop(0.7, '#cfe2f2'); gr.addColorStop(1, '#e8eef0'); }
    gg.fillStyle = gr; gg.fillRect(0, 0, w, h);
    if (night) for (let i = 0; i < 160; i++) { gg.fillStyle = `rgba(255,255,255,${r() * 0.8})`; gg.fillRect(r() * w, r() * h * 0.5, 1.5, 1.5); }
    for (let i = 0; i < 14; i++) { const x = i * 80 + r() * 30, bw = 50 + r() * 50, bh = 120 + r() * 200; gg.fillStyle = night ? '#0a0e18' : '#8a96a4'; gg.fillRect(x, h - bh, bw, bh);
      for (let yy = h - bh + 12; yy < h - 10; yy += 22) for (let xx = x + 8; xx < x + bw - 10; xx += 16) if (r() < (night ? 0.35 : 0.9)) { gg.fillStyle = night ? (r() < 0.7 ? '#e8c070' : '#a0c0e0') : '#c8d4e0'; gg.fillRect(xx, yy, 8, 11); } }
    gg.fillStyle = night ? '#101a10' : '#5a8a4a'; for (let x = 0; x < w; x += 30) { gg.beginPath(); gg.arc(x + r() * 20, h - 10, 30 + r() * 30, 0, 7); gg.fill(); } });
  const night = mk(true), day = mk(false);
  const mat = new THREE.MeshBasicMaterial({ map: night, toneMapped: true });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), mat); win.rotation.y = Math.PI / 2; win.position.set(-R.RX - 4, 2.0, 0.2); g.add(win);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), mat); door.rotation.y = -Math.PI / 2; door.position.set(R.RX + 6, 2.0, 1.4); g.add(door);
  const groundM = pbr('asphalt_02', [6, 6], { color: 0x9a9a9a }); const gr = new THREE.Mesh(new THREE.PlaneGeometry(12, 14), groundM); gr.rotation.x = -Math.PI / 2; gr.position.set(R.RX + 6, -0.01, 1.4); gr.receiveShadow = true; g.add(gr);
  const porch = bb(R.RX, R.RX + 1.6, -0.05, 0.0, R.DZ0 - 0.6, R.DZ1 + 0.6, pbr('concrete_floor_worn_001', [1, 1])); g.add(porch);
  return { group: g, mat, night, day };
}

// ---------------- small props ----------------
export function makePhone() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.072, 0.15, 0.009, 2, 0.006), new THREE.MeshStandardMaterial({ color: 0x1a1a1e, metalness: 0.6, roughness: 0.35 })); g.add(body);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.064, 0.138), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); screen.position.z = 0.0051; g.add(screen);
  // state: k — slider progress 0..1, on — screen brightness 0..1
  const draw = (k, on) => { const x = c.getContext('2d'); const w = c.width, h = c.height;
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h); if (on <= 0) { tex.needsUpdate = true; return; }
    x.globalAlpha = on; const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#24345a'); gr.addColorStop(1, '#5a2a4a'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffffff'; x.font = '700 22px Mont'; x.textAlign = 'center'; x.fillText('ВЫКЛЮЧИТЬ', w / 2, 92);
    // slider track
    x.fillStyle = 'rgba(255,255,255,0.25)'; x.beginPath(); x.roundRect(24, 120, w - 48, 64, 32); x.fill();
    const kx = 24 + 32 + k * (w - 48 - 64); x.fillStyle = '#ffffff'; x.beginPath(); x.arc(kx, 152, 27, 0, 7); x.fill();
    x.strokeStyle = '#e03030'; x.lineWidth = 5; x.beginPath(); x.arc(kx, 152, 11, -1.1, 4.25); x.stroke(); x.beginPath(); x.moveTo(kx, 136); x.lineTo(kx, 152); x.stroke();
    x.fillStyle = 'rgba(255,255,255,0.8)'; x.font = '600 15px Mont'; x.fillText('проведите для выключения', w / 2, 220);
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.beginPath(); x.arc(w / 2, 420, 34, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '700 30px Mont'; x.fillText('✕', w / 2, 431);
    x.globalAlpha = 1; tex.needsUpdate = true; };
  draw(0, 1);
  return { group: g, draw };
}
export function makeCutter() {
  const g = new THREE.Group();
  const h = new THREE.Mesh(new RoundedBoxGeometry(0.022, 0.13, 0.014, 2, 0.005), new THREE.MeshStandardMaterial({ color: 0xf0c020, roughness: 0.5 })); g.add(h);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.05, 0.002), new THREE.MeshStandardMaterial({ color: 0xd0d4d8, metalness: 0.9, roughness: 0.2 })); b.position.y = 0.088; g.add(b);
  g.traverse((o) => { o.castShadow = true; }); return g;
}
export function makeFlashlight() {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0x18181a, metalness: 0.6, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 12), m); body.rotation.x = Math.PI / 2; g.add(body);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.05, 14), m); head.rotation.x = Math.PI / 2; head.position.z = 0.12; g.add(head);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.027, 16), new THREE.MeshBasicMaterial({ color: 0xfff6e0, toneMapped: false })); lens.position.z = 0.146; g.add(lens);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g;
}
