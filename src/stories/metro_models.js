// Models for «Как выжить в метро»: metro station in section (platform with an overhang, niche with the contact rail,
// track bed with a drainage tray «лоток» between the rails, tunnels), metro train (3 cars, cutaway-ready interior, cab with
// a windshield, bogies with rotating wheels, current collector shoes), striped stop board, dispatcher room, props.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, hash, rng, canvasTex } from '../lib.js';
import * as TX from '../tex.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
import { makeHangLamp, makeClock, makeStationSign, makePoster, makePhone } from './tornado_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll, makePhone, makeClock };

// ---------- layout (rail top y = 0, track along x, train moves to +x) ----------
export const M = {
  RAIL: 0.76,            // rails at z = ±RAIL
  BED: -0.17,            // concrete track bed top
  TRZ: 0.42, TRY: -0.75, // tray half-width and bottom
  PY: 1.1, PE: -1.55,    // platform top, platform edge z
  NZ: -2.35, NY: 0.88,   // niche back wall z, overhang bottom y
  CRZ: -1.95, CRY: 0.25, // contact rail centre z, top y
  BW: -8.0, FZ: 2.0,     // back wall z, front cut z
  CEIL: 5.4, GY: -3.0,   // ceiling, ground cut bottom
  X0: -48, X1: 8,        // station end walls
  XEND: 0, XS: -2.6,     // stop mark (train head stops here), section plane for the tray shot
  CAR: 19.2, GAP: 1.0,   // car length, gap between cars
};

const lbl = (lines, w, h, bg, fg, pad = 0.62) => canvasTex(w, h, (c) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; const n = lines.length; lines.forEach((s, i) => { c.font = `800 ${Math.floor(h * pad / n)}px Mont`; c.fillText(s, w / 2, h * (i + 0.5) / n + 3); }); });
const bxg = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
function worldUV(g, s = 2) { // box-projected world UVs (for merged static geometry)
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ay > 0.5) uv.setXY(i, x / s, z / s); else if (ax > 0.5) uv.setXY(i, z / s, y / s); else uv.setXY(i, x / s, y / s); }
  return g;
}
const merged = (geos, mat, s = 2) => { const m = new THREE.Mesh(mergeGeometries(geos.map((g) => worldUV(g.toNonIndexed ? g : g, s))), mat); m.castShadow = true; m.receiveShadow = true; return m; };

function marbleTex(seed, base, vein, n = 26) {
  return canvasTex(1024, 1024, (g, w, h) => { const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, rr = 60 + r() * 220; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    g.strokeStyle = vein; for (let i = 0; i < n; i++) { g.lineWidth = 1 + r() * 3; g.globalAlpha = 0.25 + r() * 0.4; g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 14; k++) { x += (r() - 0.3) * 70; y += (r() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); }
    g.globalAlpha = 1; g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 4; for (let k = 0; k <= 2; k++) { g.beginPath(); g.moveTo(0, k * h / 2); g.lineTo(w, k * h / 2); g.moveTo(k * w / 2, 0); g.lineTo(k * w / 2, h); g.stroke(); } }, [1, 1]);
}
const rep = (t, x, y) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t; };

// ================= STATION (static) =================
export function makeStation() {
  const G = new THREE.Group(); const U = {};
  const { RAIL, BED, TRZ, TRY, PY, PE, NZ, NY, CRZ, CRY, BW, FZ, CEIL, GY, X0, X1 } = M;
  const XA = X0 - 70, XB = X1 + 40; // track extends into the tunnels
  const conc = TX.concrete(3, '#a8a298'); const concM = new THREE.MeshStandardMaterial({ map: conc.map, bumpMap: conc.bump, bumpScale: 0.8, roughness: 0.92 });
  const concD = TX.concrete(5, '#6e6a64'); const concDM = new THREE.MeshStandardMaterial({ map: concD.map, bumpMap: concD.bump, bumpScale: 0.8, roughness: 0.95 });
  const cutM = new THREE.MeshStandardMaterial({ map: rep(canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c9bfae'; g.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? 'rgba(90,80,70,0.25)' : 'rgba(255,255,255,0.2)'; g.fillRect(r() * w, r() * h, 2 + r() * 5, 2 + r() * 4); } g.strokeStyle = 'rgba(120,105,90,0.35)'; g.lineWidth = 3; for (let i = -h; i < w; i += 32) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); } }), 1, 1), roughness: 0.95 });
  const soilM = new THREE.MeshStandardMaterial({ map: rep(canvasTex(512, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8a6242'); gr.addColorStop(1, '#5a3e2a'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 1600; i++) { g.fillStyle = ['rgba(60,40,25,0.4)', 'rgba(160,120,80,0.35)', 'rgba(120,110,100,0.5)'][i % 3]; g.beginPath(); g.ellipse(r() * w, r() * h, 2 + r() * 7, 2 + r() * 5, r() * 3, 0, 7); g.fill(); } }), 1, 1), roughness: 1 });
  U.cutM = cutM; U.soilM = soilM;
  // --- track bed: two concrete strips + tray bottom (merged) ---
  const bedG = [];
  bedG.push(bxg(XB - XA, BED + 1.3, -TRZ - (NZ - 0.6), (XA + XB) / 2, (BED - 1.3) / 2, (-TRZ + NZ - 0.6) / 2));
  bedG.push(bxg(XB - XA, BED + 1.3, FZ - TRZ, (XA + XB) / 2, (BED - 1.3) / 2, (FZ + TRZ) / 2));
  bedG.push(bxg(XB - XA, TRY + 1.3, 2 * TRZ, (XA + XB) / 2, (TRY - 1.3) / 2, 0));
  const bed = merged(bedG, concDM, 2.2); G.add(bed);
  // front section faces (z = FZ) of the bed: a thin cap with the cut material + soil below
  { const cap = new THREE.Mesh(new THREE.PlaneGeometry(XB - XA, BED + 1.3), cutM); cap.position.set((XA + XB) / 2, (BED - 1.3) / 2, FZ + 0.002); cap.material = cutM.clone(); cap.material.map = rep(cutM.map.clone(), (XB - XA) / 2.5, 0.6); G.add(cap);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(XB - XA, -1.3 - GY), soilM.clone()); sg.material.map = rep(soilM.map.clone(), (XB - XA) / 4, 0.45); sg.position.set((XA + XB) / 2, (GY - 1.3) / 2, FZ + 0.002); G.add(sg);
    const sb = new THREE.Mesh(new THREE.BoxGeometry(XB - XA, -1.3 - GY, FZ - BW + 0.4), soilM); sb.position.set((XA + XB) / 2, (GY - 1.3) / 2, (FZ + BW - 0.4) / 2 - 0.01); G.add(sb); }
  // tray bottom: wet dark strip + small drain grates
  { const w = new THREE.Mesh(new THREE.PlaneGeometry(XB - XA, 0.5), new THREE.MeshStandardMaterial({ color: 0x3c3a36, roughness: 0.25, metalness: 0.1 })); w.rotation.x = -Math.PI / 2; w.position.set((XA + XB) / 2, TRY + 0.004, 0); w.receiveShadow = true; G.add(w);
    const gr = []; for (let x = X0; x < X1; x += 7) gr.push(bxg(0.5, 0.01, 0.4, x, TRY + 0.008, 0)); const gm = new THREE.Mesh(mergeGeometries(gr), metal(0x2a2a2a, 0.5)); G.add(gm); }
  // --- sleeper blocks + rails ---
  { const n = Math.floor((XB - XA) / 0.62); const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 0.07, 0.5), concM, n * 2); const m4 = new THREE.Matrix4(); let k = 0;
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { m4.makeTranslation(XA + i * 0.62, BED + 0.03, s * (RAIL + 0.02)); sl.setMatrixAt(k++, m4); } sl.receiveShadow = true; sl.castShadow = true; G.add(sl);
    const railM = new THREE.MeshStandardMaterial({ color: 0x8a8c90, roughness: 0.32, metalness: 0.85 }); const rg = [];
    for (const s of [-1, 1]) { const z = s * RAIL; rg.push(bxg(XB - XA, 0.05, 0.075, (XA + XB) / 2, -0.025, z), bxg(XB - XA, 0.08, 0.022, (XA + XB) / 2, -0.09, z), bxg(XB - XA, 0.022, 0.15, (XA + XB) / 2, -0.135, z)); }
    const rails = new THREE.Mesh(mergeGeometries(rg), railM); rails.castShadow = true; rails.receiveShadow = true; G.add(rails); U.railM = railM; }
  // --- contact rail on insulators (in the niche under the platform overhang) ---
  { const crM = new THREE.MeshStandardMaterial({ color: 0x9a9ca0, roughness: 0.3, metalness: 0.85, emissive: 0xff5a1a, emissiveIntensity: 0 });
    const cr = new THREE.Mesh(new THREE.BoxGeometry(XB - XA, 0.13, 0.12), crM); cr.position.set((XA + XB) / 2, CRY - 0.065, CRZ); cr.castShadow = true; G.add(cr); U.crM = crM; U.cr = cr;
    const ins = []; const brk = []; for (let x = XA + 1; x < XB; x += 2.4) { ins.push(bxg(0.14, 0.04, 0.14, x, CRY - 0.15, CRZ)); for (let i = 0; i < 3; i++) ins.push(bxg(0.1 - i * 0.012, 0.022, 0.1 - i * 0.012, x, BED + 0.04 + i * 0.03, CRZ)); brk.push(bxg(0.08, CRY - 0.15 - BED - 0.12, 0.06, x, (CRY - 0.15 + BED + 0.12) / 2 + 0.02, CRZ)); }
    const im = new THREE.Mesh(mergeGeometries(ins), sm(0xf0eadc, { roughness: 0.3 })); im.castShadow = true; G.add(im); const bm = new THREE.Mesh(mergeGeometries(brk), metal(0x4a4a4e, 0.5)); G.add(bm);
    // warning stripes on the niche back wall above the rail
    const st = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, 0.16), new THREE.MeshStandardMaterial({ map: rep(canvasTex(128, 32, (g, w, h) => { g.fillStyle = '#f2c21f'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a1a1a'; for (let i = -h; i < w; i += 32) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + 16, h); g.lineTo(i + 16 + h, 0); g.lineTo(i + h, 0); g.fill(); } }), (X1 - X0) / 0.6, 1), roughness: 0.6 }));
    st.position.set((X0 + X1) / 2, 0.62, NZ + 0.006); G.add(st); }
  // --- platform: base behind the niche + overhang slab; marble faces, granite top ---
  const mar = marbleTex(21, '#e6dfd0', '#8a7f70'); const marM = new THREE.MeshStandardMaterial({ map: rep(mar, 1, 1), roughness: 0.35 });
  const gran = TX.tiles(11, '#b8b0a2', '#8e877c'); const granM = new THREE.MeshStandardMaterial({ map: gran.map, roughness: 0.45 });
  { const pg = [bxg(X1 - X0, PY - BED, NZ - BW, (X0 + X1) / 2, (PY + BED) / 2, (NZ + BW) / 2), bxg(X1 - X0, PY - NY, PE - NZ, (X0 + X1) / 2, (PY + NY) / 2, (PE + NZ) / 2)];
    const sideM = new THREE.MeshStandardMaterial({ map: rep(marbleTex(23, '#9a9284', '#4a4238'), 1, 1), roughness: 0.5 });
    const p0 = merged(pg, sideM, 2.0); G.add(p0);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, PE - BW), granM); top.rotation.x = -Math.PI / 2; top.position.set((X0 + X1) / 2, PY + 0.003, (PE + BW) / 2); top.receiveShadow = true; granM.map.repeat.set((X1 - X0) / 3, (PE - BW) / 3); G.add(top);
    // safety line + rubber edge
    const yl = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, 0.3), new THREE.MeshStandardMaterial({ map: rep(canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#f2c21f'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(8 + i * 16, 8 + j * 16, 4, 0, 7); g.fill(); } }), (X1 - X0) / 0.3, 1), roughness: 0.6 }));
    yl.rotation.x = -Math.PI / 2; yl.position.set((X0 + X1) / 2, PY + 0.006, PE - 0.32); yl.receiveShadow = true; G.add(yl);
    { const eb = box(G, X1 - X0, 0.06, 0.09, new THREE.MeshLambertMaterial({ color: 0x2a2a2a }), (X0 + X1) / 2, PY - 0.016, PE - 0.045); if (eb) { eb.castShadow = false; eb.receiveShadow = false; } } }
  // --- back wall with pilasters, signs, lamps; ceiling; end walls with tunnel portals ---
  { const wM = new THREE.MeshStandardMaterial({ map: rep(marbleTex(31, '#ece6d8', '#b0a48e', 16), (X1 - X0) / 4, 1.2), roughness: 0.4 });
    box(G, X1 - X0, CEIL - PY + 0.5, 0.4, wM, (X0 + X1) / 2, (PY + CEIL + 0.5) / 2, BW - 0.2).receiveShadow = true;
    const dado = new THREE.MeshStandardMaterial({ map: rep(marbleTex(33, '#7a3a2e', '#3a1a12', 20), (X1 - X0) / 3, 0.4), roughness: 0.35 });
    box(G, X1 - X0, 0.9, 0.06, dado, (X0 + X1) / 2, PY + 0.45, BW + 0.03);
    const pilM = new THREE.MeshStandardMaterial({ map: rep(marbleTex(35, '#9c4a36', '#4a1a10', 14), 1, 2), roughness: 0.3 }); const capM = metal(0xc8a050, 0.3); const pg = [], cg = [];
    for (let x = X0 + 3; x < X1 - 1; x += 6) { pg.push(bxg(0.9, CEIL - PY, 0.35, x, (PY + CEIL) / 2, BW + 0.17)); cg.push(bxg(1.1, 0.16, 0.45, x, CEIL - 0.08, BW + 0.2), bxg(1.05, 0.12, 0.42, x, PY + 0.06, BW + 0.2)); }
    G.add(merged(pg, pilM, 2.0)); const cm = new THREE.Mesh(mergeGeometries(cg), capM); cm.castShadow = true; G.add(cm);
    // ceiling slab (front edge is a section) + lamp rails
    const ceil = box(G, X1 - X0, 0.5, FZ - BW + 0.4, new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.8 }), (X0 + X1) / 2, CEIL + 0.25, (FZ + BW - 0.4) / 2); ceil.receiveShadow = true;
    const cc = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, 0.5), cutM); cc.position.set((X0 + X1) / 2, CEIL + 0.25, FZ + 0.003); G.add(cc);
    U.lamps = []; for (let x = X0 + 6; x < X1 - 1; x += 6) for (const z of [-4.6]) { const l = makeHangLamp(); l.position.set(x, CEIL, z); l.scale.setScalar(1.25); G.add(l); U.lamps.push(l); }
    // station names + posters + clock
    U.signs = []; for (const x of [-39, -21, -15, 3]) { const s = makeStationSign('СПАСИТЕЛЬНАЯ'); s.scale.setScalar(0.62); s.position.set(x, PY + 2.75, BW + 0.04); G.add(s); U.signs.push(s); }
    const pst = makePoster(['ПОДПИШИСЬ!', 'НА КАНАЛ'], '#ffd21f'); pst.scale.setScalar(1.3); pst.position.set(-6.0, PY + 1.95, BW + 0.06); G.add(pst); U.poster = pst;
    const pst2 = makePoster(['ЛЕТО', 'В ПАРКЕ'], '#8fd0f0'); pst2.scale.setScalar(1.3); pst2.position.set(-12.0, PY + 1.95, BW + 0.06); G.add(pst2);
    const pst3 = makePoster(['ПОДПИШИСЬ!', 'ВЫЖИВЕШЬ'], '#ffb0a0'); pst3.scale.setScalar(1.3); pst3.position.set(6.0, PY + 1.95, BW + 0.06); G.add(pst3);
    // service door near the far end
    { const d = new THREE.Group(); box(d, 1.1, 2.1, 0.08, sm(0x5a6a7a, { roughness: 0.5 }), 0, 1.05, 0); box(d, 0.08, 0.04, 0.06, metal(0xc8c8c8), 0.4, 1.0, 0.06); const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.22), new THREE.MeshBasicMaterial({ map: lbl(['СЛУЖЕБНЫЙ ВХОД'], 512, 140, '#f4f0e6', '#1a1a1a') })); pl.position.set(0, 1.75, 0.05); d.add(pl); d.position.set(3.0, PY, BW + 0.05); shadowAll(d); G.add(d); U.door = d; }
    // end walls with tunnel portals (arch shape with a hole)
    const wallShape = () => { const s = new THREE.Shape(); s.moveTo(-(BW - 0.4), -1.3); s.lineTo(-FZ, -1.3); s.lineTo(-FZ, CEIL + 0.5); s.lineTo(-(BW - 0.4), CEIL + 0.5); s.closePath();
      const h = new THREE.Path(); const zc = -0.1, r = 1.85, yb = 2.9; h.moveTo(-zc + r, BED - 0.01); h.lineTo(-zc + r, yb); h.absarc(-zc, yb, r, 0, Math.PI, false); h.lineTo(-zc - r, BED - 0.01); h.closePath(); s.holes.push(h); return s; };
    const ewM = new THREE.MeshStandardMaterial({ map: rep(marbleTex(37, '#e2dccc', '#a09480', 12), 0.4, 0.4), roughness: 0.45 });
    for (const [xw, dir] of [[X1, 1], [X0, -1]]) { const g = new THREE.ExtrudeGeometry(wallShape(), { depth: 0.5, bevelEnabled: false, curveSegments: 24 }); g.rotateY(Math.PI / 2); // shape.x = -z
      const m = new THREE.Mesh(g, ewM); m.position.x = xw + (dir > 0 ? 0 : -0.5); m.castShadow = true; m.receiveShadow = true; G.add(m);
      // portal frame ring (dark granite)
      const fr = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.09, 8, 32, Math.PI), sm(0x3a3a3e, { roughness: 0.4 })); fr.rotation.y = Math.PI / 2; fr.position.set(xw + (dir > 0 ? -0.02 : 0.02), 2.9, -0.1); G.add(fr); }
    // tunnels (inside faces) beyond both ends
    const tT = TX.concrete(13, '#5a5852'); const tM = new THREE.MeshBasicMaterial({ map: rep(tT.map, 8, 2), color: 0x2e2e2e, side: THREE.BackSide });
    for (const [xa, xb] of [[XA, X0 - 0.5], [X1 + 0.5, XB]]) { const L = xb - xa; const t = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, L, 28, 1, true, 0, Math.PI), tM); t.rotation.z = Math.PI / 2; t.position.set((xa + xb) / 2, 2.9, -0.1); t.receiveShadow = true; G.add(t);
      { const cap = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 6), new THREE.MeshBasicMaterial({ color: 0x050505 })); const xe = xa < X0 ? xa + 0.2 : xb - 0.2; cap.position.set(xe, 2.0, -0.1); cap.rotation.y = xa < X0 ? Math.PI / 2 : -Math.PI / 2; G.add(cap); }
      for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(L, 2.9 - BED), new THREE.MeshBasicMaterial({ map: rep(tT.map, 8, 1), color: 0x2a2a2a })); w.position.set((xa + xb) / 2, (2.9 + BED) / 2, -0.1 - s * 1.95); w.rotation.y = s > 0 ? 0 : Math.PI; G.add(w); }
      // cables + small lamps
      const cg = []; for (let k = 0; k < 4; k++) cg.push(bxg(L, 0.035, 0.035, (xa + xb) / 2, 1.4 + k * 0.12, 1.82)); G.add(new THREE.Mesh(mergeGeometries(cg), sm(0x1a1a1a, { roughness: 0.6 })));
      for (let x = xa + 4; x < xb; x += 9) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffc870, emissiveIntensity: 2 })); l.position.set(x, 2.4, 1.8); G.add(l); } }
  }
  // --- far track wall (z = FZ + 0.3), shown only when the camera is inside the station (along-track views) ---
  { const fw = new THREE.Group(); const fM = new THREE.MeshStandardMaterial({ map: rep(marbleTex(41, '#e4ddcc', '#a89a82', 14), (X1 - X0) / 4, 1.2), roughness: 0.45 });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, CEIL - BED), fM); pl.rotation.y = Math.PI; pl.position.set((X0 + X1) / 2, (CEIL + BED) / 2, FZ + 0.3); fw.add(pl);
    const dd = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, 1.1), new THREE.MeshStandardMaterial({ map: rep(marbleTex(43, '#7a3a2e', '#3a1a12', 20), (X1 - X0) / 3, 0.4), roughness: 0.35 })); dd.rotation.y = Math.PI; dd.position.set((X0 + X1) / 2, BED + 0.55, FZ + 0.29); fw.add(dd);
    for (const x of [-30, -18, -9, 3]) { const s = makeStationSign('СПАСИТЕЛЬНАЯ'); s.scale.setScalar(0.62); s.rotation.y = Math.PI; s.position.set(x, 2.6, FZ + 0.28); fw.add(s); }
    const sl = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, FZ + 0.3 - FZ + 0.01), concDM); sl.rotation.x = -Math.PI / 2; sl.position.set((X0 + X1) / 2, BED, FZ + 0.15); fw.add(sl);
    fw.traverse((o) => { if (o.isMesh) o.receiveShadow = true; }); G.add(fw); U.farWall = fw; }
  // --- striped stop mark at XEND: board on a post at the platform edge, facing the arriving train (-x), stripes on the bed ---
  { const sT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8302a'; for (let i = -h; i < w + h; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 32, 0); g.lineTo(i + 32 - h, h); g.lineTo(i - h, h); g.fill(); } g.strokeStyle = '#111'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14); });
    const sg = new THREE.Group(); cyl(sg, 0.035, 0.035, 2.2, metal(0x3a3a3e, 0.4), 0, 1.1, 0, 10); const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.6, 0.7), [sm(0x111111), new THREE.MeshStandardMaterial({ map: sT, roughness: 0.5 }), sm(0x111111), sm(0x111111), sm(0x111111), sm(0x111111)]); b.position.y = 2.2; sg.add(b);
    sg.position.set(M.XEND, PY, PE - 0.45); shadowAll(sg); G.add(sg); U.stopBoard = b; U.stopPost = sg;
    const bs = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 2 * RAIL + 0.6), new THREE.MeshStandardMaterial({ map: rep(canvasTex(64, 256, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#1a1a1a' : '#f4f0e6'; g.fillRect(0, i * h / 8, w, h / 8 + 1); } }), 1, 1), roughness: 0.7 }));
    bs.geometry = new THREE.PlaneGeometry(0.45, FZ - RAIL - 0.12); bs.rotation.x = -Math.PI / 2; bs.position.set(M.XEND, BED + 0.004, (RAIL + 0.1 + FZ) / 2); bs.visible = false; G.add(bs); U.stopLine = bs; }
  G.traverse((o) => { if (o.isMesh && o.castShadow === false && !o.material.transparent) o.receiveShadow = true; });
  G.userData = U; return G;
}

// ---------- section caps (shown at x = XS in the tray shot) ----------
export function makeSectionCaps(cutM, soilM) {
  const { TRZ, TRY, BED, PY, PE, NZ, NY, BW, FZ, CEIL, GY, RAIL, CRZ, CRY } = M; const G = new THREE.Group();
  const S = (pts) => { const s = new THREE.Shape(); s.moveTo(-pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(-pts[i][0], pts[i][1]); s.closePath(); return s; };
  const mk = (shape, mat) => { const g = new THREE.ShapeGeometry(shape); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.6, uv.getY(i) / 1.6); g.rotateY(Math.PI / 2); const m = new THREE.Mesh(g, mat); G.add(m); return m; };
  const cm = new THREE.MeshStandardMaterial({ map: cutM.map, roughness: 0.95 }); cm.map = cutM.map.clone(); cm.map.repeat.set(1, 1); cm.map.needsUpdate = true;
  // concrete: bed + tray + niche + platform (+ back wall)
  mk(S([[FZ + 0.6, -1.3], [FZ + 0.6, BED], [TRZ, BED], [TRZ, TRY], [-TRZ, TRY], [-TRZ, BED], [NZ, BED], [NZ, NY], [PE, NY], [PE, PY], [BW, PY], [BW, CEIL], [BW - 0.4, CEIL], [BW - 0.4, -1.3]]), cm);
  mk(S([[FZ + 0.5, CEIL], [FZ + 0.5, CEIL + 0.5], [BW - 0.4, CEIL + 0.5], [BW - 0.4, CEIL]]), cm);
  mk(S([[FZ + 0.3, BED], [FZ + 0.6, BED], [FZ + 0.6, CEIL], [FZ + 0.3, CEIL]]), cm);
  const sm2 = new THREE.MeshStandardMaterial({ map: soilM.map.clone(), roughness: 1 }); sm2.map.repeat.set(1, 1); sm2.map.needsUpdate = true;
  mk(S([[FZ + 0.6, GY], [FZ + 0.6, -1.3], [BW - 0.4, -1.3], [BW - 0.4, GY]]), sm2);
  // rails + contact rail profiles (dark steel), granite top line, yellow safety line
  const st = metal(0x5a5c60, 0.4); for (const s of [-1, 1]) { const z = s * RAIL; mk(S([[z - 0.0375, 0], [z + 0.0375, 0], [z + 0.0375, -0.05], [z + 0.011, -0.05], [z + 0.011, -0.124], [z + 0.075, -0.124], [z + 0.075, -0.146], [z - 0.075, -0.146], [z - 0.075, -0.124], [z - 0.011, -0.124], [z - 0.011, -0.05], [z - 0.0375, -0.05]]), st).position.x = 0.001; }
  const crCap = mk(S([[CRZ - 0.06, CRY], [CRZ + 0.06, CRY], [CRZ + 0.06, CRY - 0.13], [CRZ - 0.06, CRY - 0.13]]), new THREE.MeshStandardMaterial({ color: 0x6a6c70, emissive: 0xff5a1a, emissiveIntensity: 0, roughness: 0.4 })); crCap.position.x = 0.001;
  mk(S([[PE, PY], [PE - 0.32, PY], [PE - 0.32, PY - 0.03], [PE, PY - 0.03]]), sm(0xf2c21f)).position.x = 0.001;
  mk(S([[PE - 0.32, PY], [BW, PY], [BW, PY - 0.04], [PE - 0.32, PY - 0.04]]), sm(0x8e877c)).position.x = 0.001;
  // dark outline lines along the cut edges
  G.position.x = M.XS - 0.002; G.userData.crCap = crCap; G.visible = false; return G;
}

// ================= TRAIN =================
const BODY = { W: 1.35, Y0: 0.92, Y1: 3.45, ROOF: 3.72, FL: 1.12 }; // half width, body bottom, wall top, roof top, floor top
function carSideTex(head, num) {
  return canvasTex(2048, 300, (g, w, h) => { const sx = w / M.CAR; const y = (v) => h * (1 - (v - BODY.Y0) / (BODY.Y1 - BODY.Y0));
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3f80d0'); gr.addColorStop(1, '#2a5ea8'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2f4f6'; g.fillRect(0, y(1.62), w, y(1.42) - y(1.62)); g.fillStyle = '#e8302a'; g.fillRect(0, y(1.42), w, 6);
    const doors = [2.6, 7.0, 12.2, 16.6]; // from head end (car local: x = -d)
    const win = (x0, x1) => { g.fillStyle = '#1a2a44'; g.beginPath(); g.roundRect(x0 * sx, y(3.05), (x1 - x0) * sx, y(2.0) - y(3.05), 16); g.fill(); const hl = g.createLinearGradient(0, y(3.05), 0, y(2.0)); hl.addColorStop(0, 'rgba(255,240,200,0.55)'); hl.addColorStop(0.5, 'rgba(255,240,200,0.25)'); hl.addColorStop(1, 'rgba(255,240,200,0.45)'); g.fillStyle = hl; g.beginPath(); g.roundRect(x0 * sx + 6, y(3.05) + 6, (x1 - x0) * sx - 12, y(2.0) - y(3.05) - 12, 12); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x0 * sx + 20, y(3.0), 18, y(2.1) - y(3.0)); };
    const segs = [[head ? 2.4 : 0.5, doors[0] - 0.75], [doors[0] + 0.75, doors[1] - 0.75], [doors[1] + 0.75, doors[2] - 0.75], [doors[2] + 0.75, doors[3] - 0.75], [doors[3] + 0.75, M.CAR - 0.5]];
    for (const [a, b] of segs) { if (b - a > 1.6) { const n = Math.round((b - a) / 1.6); for (let i = 0; i < n; i++) win(a + (b - a) * i / n + 0.08, a + (b - a) * (i + 1) / n - 0.08); } }
    for (const d of doors) { const x0 = (d - 0.65) * sx, x1 = (d + 0.65) * sx; g.fillStyle = '#9aa4b0'; g.fillRect(x0, y(3.2), x1 - x0, y(1.0) - y(3.2)); g.fillStyle = '#2f6fbf'; g.fillRect(x0 + 6, y(3.15), (x1 - x0) / 2 - 9, y(1.05) - y(3.15)); g.fillRect((x0 + x1) / 2 + 3, y(3.15), (x1 - x0) / 2 - 9, y(1.05) - y(3.15));
      for (const xx of [x0 + 14, (x0 + x1) / 2 + 10]) { g.fillStyle = '#1a2a44'; g.beginPath(); g.roundRect(xx, y(3.0), (x1 - x0) / 2 - 30, y(2.1) - y(3.0), 10); g.fill(); g.fillStyle = 'rgba(255,240,200,0.35)'; g.fillRect(xx + 6, y(2.95), (x1 - x0) / 2 - 42, y(2.15) - y(2.95)); } g.fillStyle = '#111'; g.fillRect((x0 + x1) / 2 - 2, y(3.15), 4, y(1.05) - y(3.15)); }
    if (head) { g.fillStyle = '#1a2a44'; g.beginPath(); g.roundRect(0.7 * sx, y(3.0), 1.1 * sx, y(2.1) - y(3.0), 14); g.fill(); g.fillStyle = 'rgba(255,240,200,0.3)'; g.fillRect(0.7 * sx + 8, y(2.95), 1.1 * sx - 16, y(2.15) - y(3.0)); }
    g.fillStyle = '#ffffff'; g.font = '800 46px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, (M.CAR - 1.8) * sx, y(1.25));
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y(1.0), w, h - y(1.0)); });
}
export function makeTrain(n = 3) {
  const T = new THREE.Group(); const U = { cars: [], wheels: [], shoes: [], glows: [] }; const { W, Y0, Y1, ROOF, FL } = BODY;
  const roofM = sm(0x9aa2aa, { roughness: 0.5, metalness: 0.3 }); const underM = sm(0x2a2c30, { roughness: 0.7, side: THREE.DoubleSide }); const inM = sm(0xd8d2c0, { roughness: 0.7, side: THREE.DoubleSide });
  const seatM = sm(0x6a3a2a, { roughness: 0.6 }); const poleM = metal(0xd0d4d8, 0.25); const floorM = sm(0x6a6a62, { roughness: 0.8 });
  const wheelM = metal(0x4a4c50, 0.4);
  for (let c = 0; c < n; c++) {
    const car = new THREE.Group(); car.position.x = -c * (M.CAR + M.GAP); T.add(car); const L = M.CAR; const head = c === 0; const xs = head ? 0 : 0;
    const sideT = carSideTex(head, String(1000 + c * 7 + 3)); const sideM = new THREE.MeshStandardMaterial({ map: sideT, roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide });
    const sideT2 = carSideTex(head, String(1000 + c * 7 + 3)); sideT2.wrapS = THREE.RepeatWrapping; sideT2.repeat.x = -1; sideT2.offset.x = 1; const sideM2 = new THREE.MeshStandardMaterial({ map: sideT2, roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide });
    // side walls (+z wall: texture reads from head (x=0) leftwards)
    for (const s of [-1, 1]) { const wl = new THREE.Mesh(new THREE.PlaneGeometry(L, Y1 - Y0), s > 0 ? sideM2 : sideM); wl.position.set(-L / 2, (Y0 + Y1) / 2, s * W); if (s < 0) wl.rotation.y = Math.PI; car.add(wl);
      const iw = new THREE.Mesh(new THREE.PlaneGeometry(L, Y1 - FL), inM); iw.position.set(-L / 2, (FL + Y1) / 2, s * (W - 0.07)); iw.rotation.y = s > 0 ? Math.PI : 0; car.add(iw); }
    // roof (curved) + floor + underframe skirt
    const rg = new THREE.CylinderGeometry(1, 1, L, 24, 1, false, -Math.PI / 2, Math.PI); rg.rotateZ(Math.PI / 2); const roof = new THREE.Mesh(rg, roofM); roof.scale.set(1, (ROOF - Y1), W); roof.position.set(-L / 2, Y1, 0); roof.material = roofM.clone(); roof.material.side = THREE.DoubleSide; car.add(roof);
    box(car, L, 0.2, 2 * W, floorM, -L / 2, FL - 0.1, 0); box(car, L - 0.6, 0.12, 2 * W - 0.1, underM, -L / 2, Y0 + 0.04, 0);
    // interior: seats along walls, poles, handrails, ceiling light strips
    const doors = [2.6, 7.0, 12.2, 16.6]; const segs = [[head ? 2.3 : 0.4, doors[0] - 0.75], [doors[0] + 0.75, doors[1] - 0.75], [doors[1] + 0.75, doors[2] - 0.75], [doors[2] + 0.75, doors[3] - 0.75], [doors[3] + 0.75, L - 0.4]];
    for (const [a, b] of segs) for (const s of [-1, 1]) { box(car, b - a, 0.12, 0.5, seatM, -(a + b) / 2, FL + 0.42, s * (W - 0.33), 0.04); box(car, b - a, 0.5, 0.1, seatM, -(a + b) / 2, FL + 0.72, s * (W - 0.12), 0.04); box(car, b - a, 0.36, 0.46, inM, -(a + b) / 2, FL + 0.18, s * (W - 0.33)); }
    for (const d of doors) for (const s of [-1, 1]) { const p = cyl(car, 0.02, 0.02, Y1 - FL, poleM, -d - s * 0.8, (FL + Y1) / 2, 0.0, 8); p.castShadow = true; }
    for (const s of [-1, 1]) { const hr = cyl(car, 0.018, 0.018, L - 1, poleM, -L / 2, Y1 - 0.45, s * 0.75, 8); hr.rotation.z = Math.PI / 2; }
    const lit = new THREE.Mesh(new THREE.BoxGeometry(L - 1, 0.04, 0.22), new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xfff0c8, emissiveIntensity: 1.2 })); lit.position.set(-L / 2, Y1 + 0.05, 0); car.add(lit);
    // ends
    if (!head) box(car, 0.08, Y1 - Y0, 2 * W, sm(0x2f6fbf, { roughness: 0.5 }), -0.04, (Y0 + Y1) / 2, 0);
    box(car, 0.08, Y1 - Y0, 2 * W, sm(0x2f6fbf, { roughness: 0.5 }), -L + 0.04, (Y0 + Y1) / 2, 0);
    // bogies with wheels, springs; shoe for the contact rail on the -z side
    for (const bx0 of [-3.0, -L + 3.0]) { const b = new THREE.Group(); b.position.set(bx0, 0, 0); car.add(b);
      box(b, 2.6, 0.22, 1.9, underM, 0, 0.5, 0, 0.04); box(b, 0.5, 0.3, 2.3, underM, 0, 0.62, 0, 0.04);
      for (const s of [-1, 1]) for (const sp of [-0.7, 0.7]) cyl(b, 0.09, 0.09, 0.22, sm(0xd8a020, { roughness: 0.5 }), sp, 0.72, s * 0.9, 10);
      for (const wx of [-1.05, 1.05]) for (const s of [-1, 1]) { const wg = new THREE.Group(); wg.position.set(wx, 0.39, s * M.RAIL); b.add(wg); const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.1, 22), wheelM); wh.rotation.x = Math.PI / 2; wg.add(wh); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 10), metal(0x7a7c80, 0.3)); hub.rotation.x = Math.PI / 2; wg.add(hub); const sp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.11), sm(0x3a3c40)); wg.add(sp); U.wheels.push(wg);
        const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.02, 22), wheelM); fl.rotation.x = Math.PI / 2; fl.position.z = -s * 0.05; wg.add(fl); }
      const ax = cyl(b, 0.05, 0.05, 2 * M.RAIL, metal(0x5a5c60), -1.05, 0.39, 0, 8); ax.rotation.x = Math.PI / 2; const ax2 = cyl(b, 0.05, 0.05, 2 * M.RAIL, metal(0x5a5c60), 1.05, 0.39, 0, 8); ax2.rotation.x = Math.PI / 2;
      const sh = new THREE.Group(); box(sh, 0.1, 0.06, 0.55, underM, 0, 0.42, -1.2); box(sh, 0.3, 0.05, 0.12, metal(0x8a6a3a, 0.4), 0, CRY_SHOE, M.CRZ); box(sh, 0.05, 0.16, 0.05, underM, 0, 0.36, M.CRZ + 0.1); b.add(sh); U.shoes.push(sh); }
    // equipment boxes between bogies
    for (const [a, w] of [[-6.5, 2.2], [-9.6, 1.6], [-12.3, 2.0]]) box(car, w, 0.45, 1.6, underM, a, 0.62, 0, 0.03);
    // couplers
    if (c < n - 1) box(car, M.GAP + 0.4, 0.14, 0.2, underM, -L - M.GAP / 2, 0.85, 0);
    if (head) buildCab(car, U);
    U.cars.push(car);
  }
  shadowAll(T); T.traverse((o) => { if (o.userData.noShadow) o.castShadow = false; }); U.lit = true;
  T.userData = U; return T;
}
const CRY_SHOE = M.CRY + 0.03;
function buildCab(car, U) {
  const { W, Y0, Y1, ROOF } = BODY; const blue = sm(0x2f6fbf, { roughness: 0.45, metalness: 0.15 }); const white = sm(0xf2f4f6, { roughness: 0.5 }); const red = sm(0xe8302a, { roughness: 0.5 });
  // front face: lower panel, pillars, roof brow; windshield is an opening with tinted glass
  const F = new THREE.Group(); car.add(F);
  box(F, 0.14, 1.12, 2 * W, blue, 0.07, Y0 + 0.56, 0, 0.05);       // lower panel (y 0.92..2.04)
  box(F, 0.16, 0.12, 2 * W, white, 0.09, 1.52, 0, 0.03); box(F, 0.17, 0.05, 2 * W, red, 0.09, 1.43, 0);
  box(F, 0.14, 0.45, 2 * W, blue, 0.07, Y1 - 0.2, 0, 0.05);        // brow (y 3.0..3.45)
  for (const s of [-1, 1]) box(F, 0.14, 1.0, 0.22, blue, 0.07, 2.52, s * (W - 0.11), 0.04);  // pillars
  box(F, 0.14, 1.0, 0.12, blue, 0.07, 2.52, -0.1, 0.03);           // middle bar
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(2 * W - 0.4, 1.0), new THREE.MeshStandardMaterial({ color: 0x9ac8e8, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.22, depthWrite: false })); glass.rotation.y = Math.PI / 2; glass.position.set(0.04, 2.52, 0); glass.userData.noShadow = true; F.add(glass);
  // headlights + marker lights + route board
  for (const s of [-1, 1]) { const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 20), new THREE.MeshStandardMaterial({ color: 0xfff8e0, emissive: 0xfff2c0, emissiveIntensity: 3.0 })); hl.rotation.z = Math.PI / 2; hl.position.set(0.16, 1.2, s * 0.85); F.add(hl); U.glows.push(hl);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 8, 20), metal(0xb8bcc0, 0.3)); rim.rotation.y = Math.PI / 2; rim.position.set(0.16, 1.2, s * 0.85); F.add(rim);
    const mk = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0d0, emissiveIntensity: 2 })); mk.position.set(0.15, 3.2, s * 1.0); F.add(mk); }
  const rb = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.26), new THREE.MeshBasicMaterial({ map: lbl(['1'], 128, 64, '#111', '#ffb21f', 0.9) })); rb.rotation.y = Math.PI / 2; rb.position.set(0.15, 3.2, 0); F.add(rb);
  box(F, 0.3, 0.16, 1.6, sm(0x1a1a1a, { roughness: 0.7 }), 0.2, 1.0, 0, 0.04); // bumper
  // roof front rounding
  const rf = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI, 0, Math.PI / 2), sm(0x9aa2aa, { roughness: 0.5, metalness: 0.3 })); rf.rotation.y = Math.PI / 2; rf.scale.set(W, ROOF - Y1, 0.14); rf.position.set(0, Y1, 0); F.add(rf);
  // cab interior: back partition, console, seat
  box(car, 0.06, Y1 - 1.12, 2 * W - 0.1, sm(0xb8b0a0, { roughness: 0.7 }), -2.2, (1.12 + Y1) / 2, 0);
  box(car, 0.7, 0.75, 2 * W - 0.25, sm(0x5a6068, { roughness: 0.6 }), -0.4, 1.5, 0, 0.05);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.22), new THREE.MeshBasicMaterial({ color: 0x4ad890 })); scr.rotation.set(-0.5, Math.PI / 2, 0, 'YXZ'); scr.position.set(-0.1, 1.92, 0.45); car.add(scr);
  box(car, 0.5, 0.12, 0.55, sm(0x3a3a40), -1.25, 1.55, 0.5, 0.04); box(car, 0.12, 0.7, 0.55, sm(0x3a3a40), -1.55, 1.95, 0.5, 0.04);
  const mic = new THREE.Group(); cyl(mic, 0.012, 0.012, 0.3, sm(0x1a1a1a), 0, 0.15, 0, 6); box(mic, 0.06, 0.1, 0.04, sm(0x1a1a1a), 0, 0.32, 0, 0.015); mic.position.set(-0.25, 1.9, -0.2); car.add(mic); U.mic = mic;
}

// headlight glow sprite (additive)
export function glowSprite(col = 0xfff2d0, size = 1.2) {
  const t = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,250,230,0.8)'); gr.addColorStop(0.5, 'rgba(255,230,180,0.25)'); gr.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); s.scale.setScalar(size); return s;
}

// ================= DISPATCHER ROOM (separate set, far below the station) =================
export const DISP = { x: 0, y: -60, z: 0 };
export function makeDispatcher() {
  const G = new THREE.Group(); G.position.set(DISP.x, DISP.y, DISP.z); const U = {};
  const wallM = new THREE.MeshStandardMaterial({ map: rep(TX.officeWall ? TX.officeWall(5).map : canvasTex(64, 64, (g) => { g.fillStyle = '#c8d4dc'; g.fillRect(0, 0, 64, 64); }), 2, 1), roughness: 0.8 });
  box(G, 9, 0.2, 7, sm(0x6a6e74, { roughness: 0.7 }), 0, -0.1, -1.5); box(G, 9, 4, 0.2, wallM, 0, 2, -5); box(G, 0.2, 4, 7, wallM, -4.5, 2, -1.5); box(G, 0.2, 4, 7, wallM, 4.5, 2, -1.5);
  // big wall screen: metro map
  const mapT = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#0e1622'; g.fillRect(0, 0, w, h); g.lineCap = 'round'; const lines = [['#e8302a', [[60, 90], [300, 160], [520, 250], [760, 300], [980, 420]]], ['#2a9a3a', [[80, 420], [300, 360], [520, 250], [740, 150], [960, 80]]], ['#3aa8ff', [[500, 30], [520, 250], [540, 480]]], ['#ffb21f', [[150, 250], [520, 250], [880, 250]]]];
    for (const [c, p] of lines) { g.strokeStyle = c; g.lineWidth = 18; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); g.fillStyle = '#fff'; for (const q of p) { g.beginPath(); g.arc(q[0], q[1], 13, 0, 7); g.fill(); } }
    g.fillStyle = '#ffd21f'; g.font = '800 40px Mont'; g.fillText('СПАСИТЕЛЬНАЯ', 560, 230); });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), new THREE.MeshBasicMaterial({ map: mapT, toneMapped: false })); scr.position.set(0, 2.5, -4.88); G.add(scr); box(G, 4.6, 2.4, 0.08, sm(0x1a1a1a), 0, 2.5, -4.93);
  // desk with monitors + control panel with the power lever
  box(G, 3.6, 0.1, 1.2, sm(0xc8b090, { roughness: 0.6 }), 0, 0.85, -1.6, 0.03); box(G, 3.4, 0.8, 1.0, sm(0x8a7a6a, { roughness: 0.7 }), 0, 0.4, -1.7, 0.03);
  for (const x of [-1.2, -0.25]) { const m = new THREE.Group(); box(m, 0.85, 0.52, 0.06, sm(0x1a1a1a), 0, 0.3, 0, 0.02); const s = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.45), new THREE.MeshBasicMaterial({ map: canvasTex(256, 148, (g, w, h) => { g.fillStyle = '#10202a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#4ad890'; g.lineWidth = 4; g.beginPath(); for (let i = 0; i < w; i += 8) g.lineTo(i, h / 2 + Math.sin(i * 0.07 + x) * 30); g.stroke(); g.fillStyle = '#ffd21f'; g.fillRect(20, 20, 80, 14); }), toneMapped: false })); s.position.set(0, 0.3, 0.035); m.add(s); box(m, 0.08, 0.2, 0.08, sm(0x2a2a2a), 0, 0, -0.05); m.position.set(x, 0.9, -1.95); m.rotation.y = x * 0.3; G.add(m); }
  const panel = new THREE.Group(); box(panel, 1.0, 0.5, 0.5, sm(0x5a6068, { roughness: 0.5 }), 0, 0.25, 0, 0.03); panel.position.set(1.25, 0.9, -1.75); G.add(panel);
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.26), new THREE.MeshBasicMaterial({ map: lbl(['КОНТАКТНЫЙ', 'РЕЛЬС'], 512, 166, '#f4f0e6', '#111'), toneMapped: false })); lab.position.set(0, 0.33, 0.26); panel.add(lab);
  const lampOn = new THREE.MeshStandardMaterial({ color: 0xff3a2a, emissive: 0xff2a1a, emissiveIntensity: 2 }); const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), lampOn); lamp.position.set(-0.3, 0.11, 0.26); lamp.scale.setScalar(0.8); panel.add(lamp); U.lamp = lamp;
  const lever = new THREE.Group(); lever.position.set(0.2, 0.5, 0.05); panel.add(lever); cyl(lever, 0.025, 0.025, 0.45, metal(0xc8c8c8, 0.3), 0, 0.22, 0, 10); const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), sm(0xe8302a, { roughness: 0.3 })); knob.position.y = 0.46; lever.add(knob); U.lever = lever;
  const chair = new THREE.Group(); box(chair, 0.6, 0.1, 0.6, sm(0x2a2a30), 0, 0.5, 0, 0.04); box(chair, 0.6, 0.7, 0.1, sm(0x2a2a30), 0, 0.9, -0.3, 0.04); cyl(chair, 0.04, 0.04, 0.45, metal(0x8a8a8a), 0, 0.25, 0, 8); chair.position.set(0.6, 0, -0.55); G.add(chair);
  // mug «ПОДПИШИСЬ»
  const mug = new THREE.Group(); cyl(mug, 0.06, 0.055, 0.13, sm(0xffffff, { roughness: 0.4 }), 0, 0.065, 0, 16); const ml = new THREE.Mesh(new THREE.CylinderGeometry(0.061, 0.056, 0.06, 16, 1, true, -0.8, 1.6), new THREE.MeshStandardMaterial({ map: lbl(['ПОДПИШИСЬ'], 256, 64, '#e8302a', '#fff', 0.7) })); ml.position.y = 0.07; mug.add(ml); mug.position.set(-1.5, 0.9, -1.4); G.add(mug);
  const light = new THREE.PointLight(0xfff0d8, 30, 14, 1.4); light.position.set(0, 3.4, 0.5); G.add(light);
  shadowAll(G); G.userData = U; return G;
}

// ================= HERO PROPS =================
// long knitted scarf: neck ring + tail of 3 segments (tail group: rotate .tail.rotation; segs follow)
export function makeScarf() {
  const g = new THREE.Group(); const tx = canvasTex(64, 128, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f4f0e6' : '#d8302a'; c.fillRect(0, i * h / 8, w, h / 8 + 1); } c.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1); });
  const m = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.85 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.065, 10, 22), m); ring.rotation.x = Math.PI / 2; ring.scale.set(1.08, 0.82, 1); g.add(ring);
  const segs = []; let parent = g; const L = [0.26, 0.24, 0.22];
  for (let i = 0; i < 3; i++) { const j = new THREE.Group(); if (i === 0) j.position.set(0.09, -0.02, 0.17); else j.position.y = -L[i - 1]; parent.add(j); const s = new THREE.Mesh(RB(0.13, L[i] + 0.02, 0.035, 0.015), m); s.position.y = -L[i] / 2; j.add(s); segs.push(j); parent = j; }
  const fr = new THREE.Group(); for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.07, 0.015), sm(0xd8302a)); f.position.set(-0.045 + k * 0.03, -L[2] - 0.035, 0); fr.add(f); } segs[2].add(fr);
  shadowAll(g); g.userData.segs = segs; return g;
}
export function makePonytail(col) {
  const g = new THREE.Group(); const m = sm(col, { roughness: 0.75 }); const band = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 8, 16), sm(0xe8302a)); g.add(band);
  const segs = []; let parent = g; const R = [0.075, 0.068, 0.058, 0.045];
  for (let i = 0; i < 4; i++) { const j = new THREE.Group(); j.position.y = i ? -0.1 : -0.02; parent.add(j); const s = new THREE.Mesh(new THREE.SphereGeometry(R[i], 14, 10), m); s.scale.set(1.15, 1.5, 0.8); s.position.y = -0.06; j.add(s); segs.push(j); parent = j; }
  shadowAll(g); g.userData.segs = segs; return g;
}
export function makeHeadset() {
  const g = new THREE.Group(); const m = sm(0x1a1a1a, { roughness: 0.5 }); const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 8, 24, Math.PI), m); band.position.y = 0.3; g.add(band);
  for (const s of [-1, 1]) { const e = cyl(g, 0.09, 0.09, 0.06, m, s * 0.32, 0.3, 0, 16); e.rotation.z = Math.PI / 2; }
  const cv = new THREE.CatmullRomCurve3([V3(-0.35, 0.27, 0.03), V3(-0.34, 0.2, 0.2), V3(-0.21, 0.15, 0.34), V3(-0.09, 0.15, 0.37)]); g.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 20, 0.012, 6), m)); const mc = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), m); mc.position.set(-0.07, 0.15, 0.37); g.add(mc); shadowAll(g); return g;
}
// cartoon skeleton parts to attach to a Char3D (for the electric shock x-ray gag)
export function makeSkeleton(ch) {
  const bm = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }); const dk = new THREE.MeshBasicMaterial({ color: 0x0a1a40, toneMapped: false }); const parts = [];
  const add = (p, mesh) => { p.add(mesh); parts.push(mesh); return mesh; };
  const skull = add(ch.head, new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), bm)); skull.position.y = 0.32; skull.scale.set(1, 1.05, 0.95);
  for (const s of [-1, 1]) { const e = add(ch.head, new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 8), dk)); e.position.set(s * 0.085, 0.34, 0.17); }
  const jaw = add(ch.head, new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.16), bm)); jaw.position.set(0, 0.13, 0.08);
  const sp = add(ch.spine, new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.68, 8), bm)); sp.position.set(0, 0.34, -0.06);
  for (let i = 0; i < 4; i++) { const r = add(ch.spine, new THREE.Mesh(new THREE.TorusGeometry(0.15 - i * 0.012, 0.022, 6, 20, Math.PI * 1.6), bm)); r.rotation.set(Math.PI / 2, 0, Math.PI * 0.7); r.position.set(0, 0.56 - i * 0.09, 0); r.scale.set(1, 0.75, 1); }
  const pel = add(ch.hips, new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.04, 6, 16), bm)); pel.rotation.x = Math.PI / 2 - 0.3; pel.position.y = 0.0;
  for (let i = 0; i < 2; i++) { const a = add(ch.arms[i], new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.3, 6), bm)); a.position.y = -0.16; const f = add(ch.elbows[i], new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.28, 6), bm)); f.position.y = -0.15;
    const h = add(ch.hands[i], new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), bm)); h.position.y = -0.04;
    const l = add(ch.legs[i], new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.44, 6), bm)); l.position.y = -0.23; const k = add(ch.knees[i], new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 6), bm)); k.position.y = -0.22;
    const ft = add(ch.feet[i], new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.22), bm)); ft.position.set(0, -0.05, 0.05); }
  parts.forEach((p) => { p.visible = false; p.renderOrder = 3; }); return parts;
}
