// Models for «Спасение с корабля»: cruise liner in cutaway (half-hull, section at z = 0), stairs, pool, sunbeds,
// lifeboat on davits, life vest, cocktail, wooden door, crate, barrel, deck chair, seagull, rescue helicopter, reef rock.
import * as THREE from 'three';
import { clamp, lerp, rng, hash, canvasTex } from '../lib.js';
import * as TX from '../tex.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
import { makePalm, makeFish, makeSeaweed, makeStarfish, makeShell } from './raft_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll, makePalm, makeFish, makeSeaweed, makeStarfish, makeShell };

// ---------- liner geometry (ship-local: x along the ship, +x = bow, y up, waterline y = 0; hull spans z ∈ [-halfW, 0]) ----------
export const SH = { x0: -17, x1: 17, W: 4.2, D: [0.5, 2.6, 4.7], slab: 0.2, keel: -2.4,
  st1: [4.6, 1.4], st2: [0.0, -3.2], stZ: [-2.15, -0.75], // stairs: deck0 → deck1 (x from st1[0] down-to-up to st1[1]), deck1 → top
  sup: [-11.5, 2.2, -4.0, -2.4, 2.4], pool: [5.2, 9.2, -3.7, -2.0], boat: [-12.2, -8.4] };
export const halfW = (x) => { const b = x > 11 ? Math.sqrt(clamp(1 - ((x - 11) / 6) ** 2)) : x < -15 ? Math.sqrt(clamp(1 - ((-15 - x) / 2.2) ** 2)) * 0.25 + 0.75 : 1; return SH.W * Math.max(0.0, b); };
export const keelY = (x) => SH.keel + (x > 9 ? ((x - 9) / 8) ** 2 * 2.2 : 0) + (x < -13 ? ((-13 - x) / 4) ** 2 * 1.6 : 0);
export const topY = (x) => SH.D[2] + (x > 13 ? ((x - 13) / 4) ** 2 * 0.5 : 0);

// ---------- textures ----------
function hullTex() {
  return canvasTex(2048, 512, (g, w, h) => {
    const Y = (y) => h - (y - SH.keel) / (SH.D[2] + 0.6 - SH.keel) * h; const X = (x) => (x - SH.x0) / (SH.x1 - SH.x0) * w;
    g.fillStyle = '#f7f6f2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d2f5a'; g.fillRect(0, Y(0.35), w, h); g.fillStyle = '#b8302a'; g.fillRect(0, Y(-0.6), w, h);
    g.fillStyle = '#2a7ad0'; g.fillRect(0, Y(1.75), w, Y(1.45) - Y(1.75)); g.fillStyle = '#f0b020'; g.fillRect(0, Y(1.9), w, 5);
    g.fillStyle = '#1a2a3a'; for (const yy of [1.05, 3.4]) for (let x = -16; x < 15; x += 0.7) { g.beginPath(); g.arc(X(x), Y(yy), 9, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(120,200,255,0.9)'; for (let x = -15.5; x < 13; x += 1.4) g.fillRect(X(x), Y(4.35), 34, 18);
    for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(0,0,0,${0.02 + hash(i) * 0.04})`; g.fillRect(hash(i * 3) * w, hash(i * 7) * h, 2 + hash(i * 5) * 30, 2); }
  });
}
function wallTex(kind) {
  return canvasTex(1024, 256, (g, w, h) => {
    if (kind === 0) { // lower deck: cabin corridor — cream wall, wooden doors with numbers, portholes
      g.fillStyle = '#efe4cc'; g.fillRect(0, 0, w, h); g.fillStyle = '#c89a5a'; g.fillRect(0, h * 0.82, w, h * 0.18);
      for (let i = 0; i < 4; i++) { const x = 60 + i * 260; g.fillStyle = '#8a5a30'; g.fillRect(x, h * 0.2, 80, h * 0.62); g.strokeStyle = '#5a3818'; g.lineWidth = 5; g.strokeRect(x + 8, h * 0.26, 64, h * 0.24); g.strokeRect(x + 8, h * 0.54, 64, h * 0.24);
        g.fillStyle = '#e8c040'; g.beginPath(); g.arc(x + 68, h * 0.55, 6, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.font = '800 22px sans-serif'; g.textAlign = 'center'; g.fillText(String(101 + i), x + 40, h * 0.17);
        g.fillStyle = '#3a6a9a'; g.beginPath(); g.arc(x + 170, h * 0.42, 26, 0, 7); g.fill(); g.strokeStyle = '#d8b040'; g.lineWidth = 8; g.stroke(); g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(x + 162, h * 0.38, 7, 0, 7); g.fill(); }
    } else { // restaurant deck: striped wallpaper, paintings
      g.fillStyle = '#c8e0e8'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.45)'; for (let x = 0; x < w; x += 40) g.fillRect(x, 0, 18, h);
      g.fillStyle = '#4a7a9a'; g.fillRect(0, h * 0.78, w, h * 0.22);
      for (let i = 0; i < 3; i++) { const x = 120 + i * 330; g.fillStyle = '#c89a3a'; g.fillRect(x - 8, h * 0.18 - 8, 136, 96); g.fillStyle = ['#ffd27a', '#7ad0ff', '#ff9a7a'][i]; g.fillRect(x, h * 0.18, 120, 80); g.fillStyle = '#2a6a9a'; g.fillRect(x, h * 0.18 + 50, 120, 30); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x + 40, h * 0.18 + 50); g.lineTo(x + 60, h * 0.18 + 20); g.lineTo(x + 80, h * 0.18 + 50); g.fill(); }
      g.fillStyle = '#ff7a3a'; g.beginPath(); g.arc(900, h * 0.5, 34, 0, 7); g.fill(); g.fillStyle = '#c8e0e8'; g.beginPath(); g.arc(900, h * 0.5, 18, 0, 7); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 8; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(900, h * 0.5, 26, k * 1.57 + 0.3, k * 1.57 + 0.9); g.stroke(); }
    }
    for (let i = 0; i < 1500; i++) { g.fillStyle = hash(i) > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'; g.fillRect(hash(i * 3) * w, hash(i * 7) * h, 2, 2); }
  }, [1, 1]);
}
function supTex() {
  return canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a4a7a'; for (let r = 0; r < 2; r++) for (let x = 16; x < w; x += 46) { g.fillRect(x, 40 + r * 100, 34, 52); }
    g.fillStyle = 'rgba(150,220,255,0.6)'; for (let r = 0; r < 2; r++) for (let x = 16; x < w; x += 46) g.fillRect(x + 4, 44 + r * 100, 10, 44); g.fillStyle = '#2a7ad0'; g.fillRect(0, h - 22, w, 10); });
}
// section (cut) texture: cream with diagonal hatch (floors) / steel with ribs (hold)
function cutTex(dark) {
  return canvasTex(256, 256, (g, w, h) => { g.fillStyle = dark ? '#4a5260' : '#e8d4ae'; g.fillRect(0, 0, w, h); g.strokeStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(120,80,40,0.25)'; g.lineWidth = 6; for (let k = -w; k < w * 2; k += 28) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke(); } }, [1, 1]);
}

// slab in plan (x, z) with optional rectangular holes [x0, x1, z0, z1]; occupies y ∈ [y - th, y]
function slabGeo(x0, x1, y, th, holes = [], zFront = 0) {
  const s = new THREE.Shape(); const N = 60;
  s.moveTo(x0, -zFront); for (let i = 0; i <= N; i++) { const x = lerp(x0, x1, i / N); s.lineTo(x, Math.max(0.01, halfW(x) - 0.06)); } s.lineTo(x1, -zFront); s.closePath();
  for (const [a, b, c, d] of holes) { const hp = new THREE.Path(); hp.moveTo(a, -c); hp.lineTo(a, -d); hp.lineTo(b, -d); hp.lineTo(b, -c); hp.closePath(); s.holes.push(hp); }
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 4 }); g.rotateX(-Math.PI / 2); g.translate(0, y - th, 0); // (x, s, d) → (x, d, -s)
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, (p.getZ(i) + p.getY(i)) / 3);
  g.computeVertexNormals();
  return g;
}

export function makeShip() {
  const S = new THREE.Group(); const U = {};
  // ---- hull shell (outer side + bottom), DoubleSide ----
  { const NX = 120, NY = 14; const pos = [], uv = [], idx = [];
    for (let i = 0; i <= NX; i++) { const x = lerp(SH.x0, SH.x1, i / NX); const hw = halfW(x), ky = keelY(x), ty = topY(x) + 0.15;
      for (let j = 0; j <= NY; j++) { const v = j / NY; let y, z;
        if (v < 0.25) { const a = v / 0.25 * Math.PI / 2; y = ky + (1 - Math.cos(a)) * 0.9; z = -hw * Math.sin(a) * 0.98; } // rounded bilge
        else { y = lerp(ky + 0.9, ty, (v - 0.25) / 0.75); z = -hw; }
        pos.push(x, y, z); uv.push((x - SH.x0) / (SH.x1 - SH.x0), (y - SH.keel) / (SH.D[2] + 0.6 - SH.keel)); }
      if (i < NX) for (let j = 0; j < NY; j++) { const a = i * (NY + 1) + j, b = a + NY + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: hullTex(), roughness: 0.45, side: THREE.DoubleSide })); m.receiveShadow = true; m.castShadow = true; S.add(m); U.hull = m; }
  // ---- section of the hull at z = 0: thick outline of the shell + solid hold (below deck 0) ----
  const cutM = new THREE.MeshStandardMaterial({ map: cutTex(true), roughness: 0.8 }), cutL = new THREE.MeshStandardMaterial({ map: cutTex(false), roughness: 0.8 });
  { const s = new THREE.Shape(); const N = 80; s.moveTo(SH.x0 + 1.0, SH.D[0] - SH.slab); for (let i = 0; i <= N; i++) { const x = lerp(SH.x1 - 0.2, SH.x0 + 1.0, 1 - i / N); s.lineTo(x, keelY(x)); }
    s.lineTo(SH.x1 - 0.2, SH.D[0] - SH.slab); s.closePath(); const g = new THREE.ShapeGeometry(s, 4); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2, p.getY(i) / 2);
    const m = new THREE.Mesh(g, cutM); m.position.z = 0.004; S.add(m); const OFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
    // engines / shaft drawn on the hold section
    const eng = canvasTex(512, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#7a828e'; c.strokeStyle = '#22262e'; c.lineWidth = 6; for (const x of [60, 200]) { c.beginPath(); c.roundRect(x, 30, 110, 70, 10); c.fill(); c.stroke(); for (let k = 0; k < 4; k++) { c.fillStyle = '#c8a040'; c.beginPath(); c.arc(x + 20 + k * 24, 30, 9, 0, 7); c.fill(); c.stroke(); } c.fillStyle = '#7a828e'; }
      c.fillStyle = '#9aa2ae'; c.fillRect(320, 58, 190, 14); c.strokeRect(320, 58, 190, 14); c.fillStyle = '#ffd21f'; c.font = '800 26px sans-serif'; c.fillText('МАШИННОЕ', 330, 40); });
    const e = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.2), new THREE.MeshBasicMaterial({ map: eng, transparent: true, toneMapped: true, depthWrite: false, ...OFF })); e.position.set(-8.5, -1.0, 0.03); S.add(e); }
  // ---- decks ----
  const plk = TX.planks(21, ['#c8955a', '#b8844a', '#d0a066', '#be8c52']); plk.map.repeat.set(1, 1);
  const deckTop = new THREE.MeshStandardMaterial({ map: plk.map, bumpMap: plk.bump, bumpScale: 1.2, roughness: 0.7 });
  const carpet = sm(0xb83a3a, { roughness: 0.9 }), tilesT = TX.tiles(5, '#e8e2d4', '#c8bfae'); const tileM = new THREE.MeshStandardMaterial({ map: tilesT.map, roughness: 0.6 });
  const holes1 = [[SH.st1[1] - 0.2, SH.st1[0] + 0.05, SH.stZ[0], SH.stZ[1]]], holes2 = [[SH.st2[1] - 0.2, SH.st2[0] + 0.05, SH.stZ[0], SH.stZ[1]]];
  const deck = (y, holes, mat, xa = SH.x0 + 0.25, xb = SH.x1 - 0.35) => { const g = slabGeo(xa, xb, y, SH.slab, holes); const m = new THREE.Mesh(g, [mat, cutL]); m.receiveShadow = true; S.add(m); return m; };
  deck(SH.D[0], [], tileM, SH.x0 + 0.8, SH.x1 - 1.6); deck(SH.D[1], holes1, carpet, SH.x0 + 0.5, SH.x1 - 0.9); U.top = deck(SH.D[2], holes2, deckTop, SH.x0 + 0.25, SH.x1 - 0.3);
  // ---- inner walls (back) per deck ----
  for (const [k, y0, y1] of [[0, SH.D[0], SH.D[1] - SH.slab], [1, SH.D[1], SH.D[2] - SH.slab]]) { const L = 24; const t = wallTex(k); t.repeat.set(L / 6, 1); t.wrapS = THREE.RepeatWrapping;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(L, y1 - y0), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })); m.position.set(-2.6, (y0 + y1) / 2, -SH.W + 0.1); m.receiveShadow = true; S.add(m); }
  // bulkheads: stern wall and bow wall of the cabins, with section caps
  for (const [x, y0, y1] of [[SH.x0 + 0.9, SH.D[0], SH.D[2]], [11.1, SH.D[0], SH.D[1] - SH.slab], [13.2, SH.D[1], SH.D[2] - SH.slab]]) { const hw = halfW(x) - 0.05;
    box(S, 0.18, y1 - y0, hw, sm(0xe8e0cc), x, (y0 + y1) / 2, -hw / 2); if (x > SH.x0 + 1.5) box(S, 0.2, y1 - y0, 0.02, cutL, x, (y0 + y1) / 2, 0.012); }
  // ---- stern block: transom (closes the hull end) + solid section cap from the stern to the stern bulkhead ----
  { const x0 = SH.x0, xe = SH.x0 + 1.0, N = 24, yd = SH.D[0] - SH.slab; const OFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
    const capMesh = (shape, mat) => { const g = new THREE.ShapeGeometry(shape, 4); const pp = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < pp.count; i++) uv.setXY(i, pp.getX(i) / 2, pp.getY(i) / 2); const m = new THREE.Mesh(g, mat); m.position.z = 0.004; S.add(m); return m; };
    const lo = new THREE.Shape(); lo.moveTo(x0, yd); for (let i = 0; i <= N; i++) { const x = lerp(x0, xe, i / N); lo.lineTo(x, keelY(x)); } lo.lineTo(xe, yd); lo.closePath();
    capMesh(lo, new THREE.MeshStandardMaterial({ map: cutM.map, roughness: 0.8, ...OFF }));
    const hi = new THREE.Shape(); hi.moveTo(x0, yd); hi.lineTo(xe, yd); hi.lineTo(xe, topY(xe) + 0.15); hi.lineTo(x0, topY(x0) + 0.15); hi.closePath();
    capMesh(hi, new THREE.MeshStandardMaterial({ map: cutL.map, roughness: 0.8, ...OFF }));
    const hw = halfW(x0 + 0.02), ky = keelY(x0), ty = topY(x0) + 0.15; const ts = new THREE.Shape(); ts.moveTo(0, ty); ts.lineTo(0, ky + 0.9); ts.quadraticCurveTo(0, ky, -hw * 0.7, ky); ts.lineTo(-hw, ky + 0.9); ts.lineTo(-hw, ty); ts.closePath();
    const tg = new THREE.ShapeGeometry(ts, 8); const tp = tg.attributes.position, tuv = tg.attributes.uv; for (let i = 0; i < tp.count; i++) tuv.setXY(i, 0.5, (tp.getY(i) - SH.keel) / (SH.D[2] + 0.6 - SH.keel));
    const tr = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ map: U.hull.material.map, roughness: 0.45, side: THREE.DoubleSide })); tr.rotation.y = -Math.PI / 2; tr.position.x = x0 + 0.02; tr.castShadow = true; S.add(tr); }
  // ---- stairs ----
  const stairM = sm(0x8a5a32, { roughness: 0.7 }), railM = metal(0xd8b040, 0.3);
  U.stairs = [];
  for (const [[xa, xb], ya, yb] of [[SH.st1, SH.D[0], SH.D[1]], [SH.st2, SH.D[1], SH.D[2]]]) { const n = 11; const dx = (xb - xa) / n, dy = (yb - ya) / n; const zc = (SH.stZ[0] + SH.stZ[1]) / 2, zw = SH.stZ[1] - SH.stZ[0];
    for (let i = 0; i < n; i++) { const x = xa + dx * (i + 0.5), y = ya + dy * (i + 1); box(S, Math.abs(dx) + 0.02, 0.08, zw, stairM, x, y - 0.04, zc); box(S, 0.04, Math.abs(dy), zw, stairM, x + dx / 2, y - 0.04 - Math.abs(dy) / 2, zc); }
    { const sh = new THREE.Shape(); sh.moveTo(xa, ya); sh.lineTo(xb, yb); sh.lineTo(xb, yb - 0.25); sh.lineTo(xa + (xb - xa) * 0.08, ya); sh.closePath(); const st = new THREE.Mesh(new THREE.ShapeGeometry(sh), sm(0x6a4422, { side: THREE.DoubleSide })); st.position.z = SH.stZ[0] - 0.02; S.add(st); }
    // handrail on the back side
    const L = Math.hypot(xb - xa, yb - ya); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, L, 8), railM); r.position.set((xa + xb) / 2, (ya + yb) / 2 + 0.8, SH.stZ[0]); r.rotation.z = Math.atan2(xb - xa, yb - ya) * -1; S.add(r);
    U.stairs.push({ xa, xb, ya, yb }); }
  // ---- deck furniture: lower deck lamps, restaurant tables, life rings ----
  for (let x = -14; x < 10; x += 4) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffd88a, emissiveIntensity: 0.8 })); l.position.set(x, SH.D[1] - SH.slab - 0.12, -2.2); S.add(l); const l2 = l.clone(); l2.position.y = SH.D[2] - SH.slab - 0.12; S.add(l2); }
  { const tm = sm(0xffffff, { roughness: 0.6 }), lg = sm(0x6a4422); for (const x of [-13.5, -10.5, -7.5, 5.5, 8.5]) { const t = new THREE.Group(); cyl(t, 0.55, 0.55, 0.05, tm, 0, 0.78, 0, 20); cyl(t, 0.05, 0.08, 0.78, lg, 0, 0.39, 0, 8); cyl(t, 0.6, 0.6, 0.16, tm, 0, 0.68, 0, 20).material = sm(0xf4f0e8); const v = cyl(t, 0.04, 0.03, 0.18, sm(0xff4a6a), 0.15, 0.89, 0.1, 8); const g2 = cyl(t, 0.07, 0.05, 0.16, new THREE.MeshStandardMaterial({ color: 0xe8f8ff, roughness: 0.1, transparent: true, opacity: 0.7 }), -0.2, 0.89, -0.1, 10); t.position.set(x, SH.D[1], -2.4); S.add(t);
      for (const s of [-1, 1]) { const c = new THREE.Group(); box(c, 0.38, 0.06, 0.38, sm(0xb83a3a), 0, 0.45, 0, 0.02); box(c, 0.38, 0.5, 0.06, sm(0x8a5a32), 0, 0.72, -0.17 * s); for (const a of [-1, 1]) for (const b of [-1, 1]) cyl(c, 0.02, 0.02, 0.45, lg, a * 0.16, 0.22, b * 0.16, 6); c.position.set(x + s * 0.85, SH.D[1], -2.4); c.rotation.y = s * Math.PI / 2; S.add(c); } } }
  const ringTex = canvasTex(256, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ff4a2a'; g.fillRect(i * w / 8, 0, w / 8, h); } });
  const lifeRing = () => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.1, 12, 32), new THREE.MeshStandardMaterial({ map: ringTex, roughness: 0.5 })); m.castShadow = true; return m; };
  for (const x of [-9, 3, 8]) { const r = lifeRing(); r.position.set(x, SH.D[0] + 1.3, -SH.W + 0.18); S.add(r); }
  // ---- superstructure, bridge, funnel ----
  { const [xa, xb, za, zb, hh] = SH.sup; const t = supTex(); t.wrapS = THREE.RepeatWrapping; t.repeat.set((xb - xa) / 6, 1);
    const sp = new THREE.Mesh(RB(xb - xa, hh, zb - za, 0.25), [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshStandardMaterial({ color: 0xffffff, map: i === 4 || i === 5 ? t : null, roughness: 0.5 })));
    sp.position.set((xa + xb) / 2, SH.D[2] + hh / 2, (za + zb) / 2); S.add(sp);
    const sp2 = new THREE.Mesh(RB(xb - xa - 4, 1.4, zb - za - 0.4, 0.2), sm(0xffffff, { roughness: 0.5 })); sp2.position.set((xa + xb) / 2 + 1, SH.D[2] + hh + 0.7, (za + zb) / 2 - 0.1); S.add(sp2);
    const bw = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, zb - za - 0.6), sm(0x2a4a7a, { roughness: 0.2, metalness: 0.3 })); bw.position.set(xb - 1.9, SH.D[2] + hh + 0.9, (za + zb) / 2 - 0.1); S.add(bw);
    // funnel
    const fg = new THREE.CylinderGeometry(0.9, 1.1, 3.2, 28); fg.scale(1.5, 1, 0.75); const f = new THREE.Mesh(fg, sm(0x2a6ad0, { roughness: 0.4 })); f.position.set(-7.5, SH.D[2] + hh + 2.6, (za + zb) / 2 - 0.1); f.rotation.z = 0.12; S.add(f);
    const ft = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.5, 28), sm(0x1a1a22)); ft.scale.set(1.5, 1, 0.75); ft.position.set(-7.7, SH.D[2] + hh + 4.1, (za + zb) / 2 - 0.1); ft.rotation.z = 0.12; S.add(ft);
    const fb = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.0, 0.35, 28), sm(0xffffff)); fb.scale.set(1.5, 1, 0.75); fb.position.set(-7.55, SH.D[2] + hh + 2.9, (za + zb) / 2 - 0.1); fb.rotation.z = 0.12; S.add(fb);
    U.funnelTop = V3(-7.8, SH.D[2] + hh + 4.4, (za + zb) / 2 - 0.1);
    // mast with flags
    cyl(S, 0.05, 0.06, 3.2, metal(0xdddddd), 1.0, SH.D[2] + hh + 2.6, -3.1, 8);
    const flagT = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#ffd21f'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a6ad0'; g.fillRect(0, h * 0.35, w, h * 0.3); }); const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.45), new THREE.MeshStandardMaterial({ map: flagT, side: THREE.DoubleSide })); fl.position.set(0.6, SH.D[2] + hh + 3.9, -3.1); S.add(fl); U.flag = fl; }
  // ---- top deck railings (back side + stern + bow) ----
  { const rm = metal(0xf0f0f0, 0.3); const pts = []; for (let x = SH.x0 + 0.4; x <= SH.x1 - 0.5; x += 0.25) pts.push(V3(x, 0, -halfW(x) + 0.12));
    const top = (x) => topY(x) + 1.0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; for (const hh of [1.0, 0.55]) { const L = a.distanceTo(b); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, L, 6), rm); r.position.set((a.x + b.x) / 2, topY(a.x) + hh, (a.z + b.z) / 2); r.rotation.set(0, -Math.atan2(b.z - a.z, b.x - a.x), Math.PI / 2); S.add(r); } if (i % 4 === 0) cyl(S, 0.03, 0.03, 1.0, rm, a.x, topY(a.x) + 0.5, a.z, 6); }
    // stern rail across (x = x0 + 0.4), z from -W to 0
    for (const hh of [1.0, 0.55]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, halfW(SH.x0 + 0.4), 6), rm); r.rotation.x = Math.PI / 2; r.position.set(SH.x0 + 0.4, SH.D[2] + hh, -halfW(SH.x0 + 0.4) / 2); S.add(r); }
    for (let z = 0; z > -halfW(SH.x0 + 0.4); z -= 0.5) cyl(S, 0.03, 0.03, 1.0, rm, SH.x0 + 0.4, SH.D[2] + 0.5, z - 0.1, 6);
    U.sternRail = V3(SH.x0 + 0.4, SH.D[2] + 1.0, -1.0); }
  // ---- pool + sunbeds on the open bow deck ----
  { const [xa, xb, za, zb] = SH.pool; const pb = new THREE.Group(); box(pb, xb - xa + 0.3, 0.45, zb - za + 0.3, sm(0xf2f2f2), 0, 0.22, 0, 0.06);
    const wtr = new THREE.Mesh(new THREE.BoxGeometry(xb - xa - 0.1, 0.05, zb - za - 0.1), new THREE.MeshStandardMaterial({ color: 0x3ad8f0, roughness: 0.1, emissive: 0x0a5a7a, emissiveIntensity: 0.3 })); wtr.position.y = 0.42; pb.add(wtr); pb.position.set((xa + xb) / 2, SH.D[2], (za + zb) / 2); S.add(pb); U.poolWater = wtr;
    const ladder = new THREE.Group(); for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 16, Math.PI), metal(0xdddddd)); c.position.set(s * 0.18, 0.5, 0); c.rotation.y = Math.PI / 2; ladder.add(c); } ladder.position.set(xa + 0.6, SH.D[2], zb + 0.16); S.add(ladder); }
  U.sunbeds = []; for (const [x, z, col] of [[6.6, -1.05, 0x3a9ae8], [9.4, -1.05, 0xff7a3a], [3.6, -1.05, 0xffd21f]]) { const b = makeSunbed(col); b.position.set(x, SH.D[2], z); S.add(b); U.sunbeds.push(b); }
  // umbrellas
  for (const [x, z, c] of [[8.0, -1.4, 0xff4a6a], [11.6, -1.9, 0x2ab8a8]]) { const u = new THREE.Group(); cyl(u, 0.03, 0.03, 2.2, sm(0xffffff), 0, 1.1, 0, 8); const cg = new THREE.ConeGeometry(1.1, 0.45, 12, 1, true); const cm = new THREE.Mesh(cg, sm(c, { side: THREE.DoubleSide })); cm.position.y = 2.25; u.add(cm); u.position.set(x, SH.D[2], z); S.add(u); }
  // life-vest box next to the superstructure
  { const vb = new THREE.Group(); box(vb, 1.0, 0.7, 0.6, sm(0xff7a1a), 0, 0.35, 0, 0.05); const lt = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#ff7a1a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.font = '800 40px sans-serif'; g.textAlign = 'center'; g.fillText('ЖИЛЕТЫ', w / 2, 60); g.fillRect(40, 80, w - 80, 10); });
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), new THREE.MeshStandardMaterial({ map: lt })); lab.position.set(0, 0.38, 0.312); lab.material.polygonOffset = true; lab.material.polygonOffsetFactor = -2; lab.material.polygonOffsetUnits = -4; vb.add(lab); const lid = new THREE.Group(); box(lid, 1.04, 0.08, 0.64, sm(0xe8661a), 0, 0, 0.32, 0.03); lid.position.set(0, 0.72, -0.32); vb.add(lid); vb.userData.lid = lid;
    vb.position.set(-4.6, SH.D[2], -2.0); S.add(vb); U.vestBox = vb; }
  // ---- lifeboat on davits (over the cut edge) ----
  { const [xa, xb] = SH.boat; const dav = new THREE.Group(); const m = metal(0xe8e8e8, 0.4);
    for (const x of [xa, xb]) { cyl(dav, 0.07, 0.09, 1.95, m, x, SH.D[2] + 0.97, -0.55, 10); const arm = cyl(dav, 0.06, 0.06, 1.1, m, x, SH.D[2] + 1.95, -0.05, 10); arm.rotation.x = Math.PI / 2;
      const el = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), m); el.position.set(x, SH.D[2] + 1.95, -0.55); dav.add(el); const blk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 10), sm(0x333333)); blk.rotation.z = Math.PI / 2; blk.position.set(x, SH.D[2] + 1.9, 0.45); dav.add(blk); }
    S.add(dav); U.davits = dav;
    const lb = makeLifeboat(xb - xa + 0.6); lb.position.set((xa + xb) / 2, SH.D[2] + 1.15, 0.45); S.add(lb); U.boat = lb;
    U.boatRopes = [xa, xb].map((x) => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 6), sm(0xd8c8a0)); r.geometry.translate(0, -0.5, 0); r.position.set(x, SH.D[2] + 1.86, 0.45); S.add(r); return r; }); }
  // ---- the hole in the bow (inside view, lower deck): dark jagged patch on the inner shell ----
  { const ht = canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#0a1a2a'; g.beginPath(); for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; const r = (i % 2 ? 0.55 : 0.95) * w * 0.45; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r * 0.7); } g.closePath(); g.fill(); g.strokeStyle = '#8a8a8a'; g.lineWidth = 8; g.stroke(); });
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshBasicMaterial({ map: ht, transparent: true, side: THREE.DoubleSide })); const x = 13.2; hole.position.set(x, 0.95, -halfW(x) + 0.06); hole.rotation.y = 0.45; S.add(hole); U.hole = hole; U.holePos = V3(x, 0.95, -halfW(x) + 0.25); }
  S.traverse((o) => { if (o.isMesh && o !== U.hull) { o.receiveShadow = true; } });
  S.userData = U; return S;
}

export function makeSunbed(col = 0x3a9ae8) { const g = new THREE.Group(); const fr = sm(0xffffff, { roughness: 0.5 }); const c = sm(col, { roughness: 0.8 });
  box(g, 1.9, 0.08, 0.7, fr, 0, 0.38, 0, 0.03); box(g, 1.25, 0.1, 0.64, c, 0.3, 0.46, 0, 0.04);
  const back = new THREE.Group(); box(back, 0.7, 0.1, 0.64, c, 0.35, 0.05, 0, 0.04); back.position.set(-0.4, 0.44, 0); back.rotation.z = -0.65; g.add(back);
  for (const x of [-0.8, 0.8]) for (const z of [-0.3, 0.3]) cyl(g, 0.03, 0.03, 0.38, fr, x, 0.19, z, 6);
  shadowAll(g); return g; }

// open lifeboat: hollow double-ended hull (outer orange, white rim stripe, name), gunwale tube, floorboards,
// a long bench along the back side (top y = BOAT.bench) and cross thwarts. Passengers sit on the bench at z = BOAT.seatZ.
export const BOAT = { rim: 0.35, floor: -0.66, bench: -0.07, seatZ: -0.27 };
export function makeLifeboat(L = 4.6) { const g = new THREE.Group(); const NU = 48, NV = 24; const pos = [], uv = [], idx = [];
  const wOf = (u) => 0.8 * Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.45) + 0.015, rimOf = (u) => BOAT.rim + 0.16 * (2 * u - 1) ** 2;
  for (let i = 0; i <= NU; i++) { const u = i / NU; const x = (u - 0.5) * L; const w = wOf(u), rim = rimOf(u);
    for (let j = 0; j <= NV; j++) { const v = j / NV; const ph = (v - 0.5) * Math.PI; pos.push(x, rim - (rim - BOAT.floor + 0.05) * Math.cos(ph), w * Math.sin(ph)); uv.push(u, v); }
    if (i < NU) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const tex = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#ff6a1a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, 16); c.fillRect(0, h - 16, w, 16); c.fillStyle = '#d84a10'; c.fillRect(0, h * 0.5 - 4, w, 8);
    c.fillStyle = '#ffffff'; c.font = '800 44px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ШЛЮПКА 1', w / 2, 52); });
  const hull = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, side: THREE.DoubleSide })); g.add(hull);
  // inner lining (slightly inside, lighter) so the inside reads as a hollow boat
  const inner = new THREE.Mesh(geo.clone(), sm(0xf2e6d0, { roughness: 0.7, side: THREE.BackSide })); inner.scale.set(0.985, 0.97, 0.93); inner.position.y = 0.012; g.add(inner);
  // gunwale tubes along both rims
  for (const sd of [-1, 1]) { const pts = []; for (let i = 0; i <= 40; i++) { const u = i / 40; pts.push(V3((u - 0.5) * L, rimOf(u), sd * wOf(u))); } const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.04, 8), sm(0xffffff, { roughness: 0.4 })); g.add(tube); }
  // floorboards, bench along the back, thwarts
  const wood = sm(0xc89a5a, { roughness: 0.7 }); box(g, L * 0.62, 0.03, 0.46, wood, 0, BOAT.floor + 0.02, 0);
  box(g, L * 0.7, 0.06, 0.26, wood, 0, BOAT.bench - 0.03, BOAT.seatZ, 0.02); for (const x of [-1.2, 0, 1.2]) box(g, 0.06, BOAT.bench - BOAT.floor - 0.06, 0.06, wood, x, (BOAT.bench + BOAT.floor) / 2 - 0.02, BOAT.seatZ);
  for (const x of [-L * 0.36, L * 0.36]) { const u = 0.5 + x / L; box(g, 0.2, 0.05, wOf(u) * 1.7, wood, x, BOAT.rim - 0.12, 0, 0.02); }
  // lifting hooks
  for (const x of [-L / 2 + 0.25, L / 2 - 0.25]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 12), metal(0x888888)); r.position.set(x * 0.98, rimOf(0.5 + x / L) + 0.07, 0); g.add(r); }
  shadowAll(g); return g; }

// life vest: worn on Char3D spine (local frame of spine)
export function makeVest() { const g = new THREE.Group(); const or = sm(0xff6a10, { roughness: 0.6 }), wh = sm(0xf4f4f0, { roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.262, 0.282, 0.5, 28, 1, true), or); body.scale.z = 0.86; body.position.y = 0.36; body.material.side = THREE.DoubleSide; g.add(body);
  const col = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.07, 10, 24), or); col.rotation.x = Math.PI / 2; col.position.y = 0.66; col.scale.set(1.15, 0.9, 1); g.add(col);
  for (const y of [0.24, 0.44]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.287, 0.287, 0.04, 28, 1, true), wh); b.scale.z = 0.86; b.position.y = y; g.add(b); }
  for (const x of [-0.06, 0.06]) box(g, 0.03, 0.42, 0.02, sm(0x222222), x, 0.38, 0.245);
  shadowAll(g); return g; }

export function makeCocktail() { const g = new THREE.Group(); const glass = new THREE.MeshStandardMaterial({ color: 0xe8fbff, roughness: 0.05, transparent: true, opacity: 0.55 });
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.03, 0.16, 16, 1, true), glass); c.position.y = 0.2; c.material.side = THREE.DoubleSide; g.add(c);
  const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.03, 0.12, 16), sm(0xff8a2a, { roughness: 0.2 })); liq.position.y = 0.18; g.add(liq);
  cyl(g, 0.012, 0.012, 0.12, glass, 0, 0.06, 0, 6); cyl(g, 0.06, 0.06, 0.012, glass, 0, 0.0, 0, 12);
  const um = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.05, 10), sm(0xff4a8a)); um.position.set(0.05, 0.36, 0); um.rotation.z = -0.3; g.add(um); cyl(g, 0.005, 0.005, 0.18, sm(0xffffff), 0.03, 0.28, 0, 4).rotation.z = -0.3;
  const sl = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.015, 6, 12, Math.PI), sm(0xffd21f)); sl.position.set(-0.09, 0.27, 0); g.add(sl);
  const st = cyl(g, 0.008, 0.008, 0.25, sm(0x3ad85a), -0.03, 0.3, 0.02, 5); st.rotation.z = 0.25;
  return g; }

// wooden door (raft): lies flat, local y = thickness up, spans x ∈ [-L/2, L/2], z ∈ [-W/2, W/2]
export function makeDoor(L = 2.4, W = 1.15) { const g = new THREE.Group(); const t = TX.planks(33, ['#9a6438', '#8a5a30', '#a46a3c']); const m = new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump, bumpScale: 1.5, roughness: 0.75 });
  box(g, L, 0.12, W, m, 0, 0, 0, 0.03); const pm = sm(0x7a4a24, { roughness: 0.7 });
  for (const x of [-0.55, 0.55]) for (const z of [-0.25, 0.25]) box(g, 0.9, 0.04, 0.38, pm, x * (L / 2.4), 0.07, z * (W / 1.15), 0.02);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), metal(0xd8b040, 0.3)); knob.position.set(L / 2 - 0.25, 0.1, W / 2 - 0.15); g.add(knob);
  shadowAll(g); return g; }
export function makeCrate(s = 0.85) { const g = new THREE.Group(); const t = TX.planks(41, ['#c89a5a', '#b88a4a', '#d0a466']); const m = new THREE.MeshStandardMaterial({ map: t.map, roughness: 0.8 });
  box(g, s, s, s, m, 0, 0, 0, 0.03); const fm = sm(0x8a5a30); for (const a of [-1, 1]) { box(g, s + 0.04, 0.1, 0.1, fm, 0, a * (s / 2 - 0.05), s / 2 - 0.03); box(g, 0.1, s + 0.04, 0.1, fm, a * (s / 2 - 0.05), 0, s / 2 - 0.03); }
  const lt = canvasTex(256, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(30,20,10,0.85)'; c.font = '800 40px sans-serif'; c.textAlign = 'center'; c.fillText('ПОДПИШИСЬ', w / 2, 76); c.strokeStyle = 'rgba(30,20,10,0.85)'; c.lineWidth = 5; c.strokeRect(12, 22, w - 24, h - 44); });
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(s * 0.8, s * 0.4), new THREE.MeshStandardMaterial({ map: lt, transparent: true })); lab.position.set(0, 0, s / 2 + 0.012); lab.material.polygonOffset = true; lab.material.polygonOffsetFactor = -2; lab.material.polygonOffsetUnits = -4; g.add(lab);
  shadowAll(g); return g; }
export function makeBarrel() { const g = new THREE.Group(); const t = TX.planks(51, ['#a8703a', '#986434']); const m = new THREE.MeshStandardMaterial({ map: t.map, roughness: 0.8 });
  const geo = new THREE.CylinderGeometry(0.34, 0.34, 0.95, 20, 6); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = 1 + 0.12 * Math.cos(y / 0.475 * Math.PI / 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, m)); for (const y of [-0.32, 0.32]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.025, 6, 24), metal(0x555555, 0.5)); h.rotation.x = Math.PI / 2; h.position.y = y; g.add(h); }
  shadowAll(g); return g; }
export function makeDeckChair() { const g = new THREE.Group(); const w = sm(0x9a6a3a), c = sm(0x3a9ae8); box(g, 1.2, 0.06, 0.6, w, 0, 0, 0, 0.02); box(g, 1.0, 0.05, 0.5, c, 0, 0.05, 0, 0.02); const b = box(g, 0.6, 0.05, 0.5, c, -0.7, 0.2, 0, 0.02); b.rotation.z = -0.6; shadowAll(g); return g; }

export function makeSeagull() { const g = new THREE.Group(); const wht = sm(0xffffff, { roughness: 0.6 }), gry = sm(0x9aa4b0, { roughness: 0.6 });
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), wht); b.scale.set(1.6, 0.9, 0.9); g.add(b);
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), wht); h.position.set(0.23, 0.12, 0); g.add(h);
  const bk = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 8), sm(0xffa41a)); bk.rotation.z = -Math.PI / 2; bk.position.set(0.37, 0.1, 0); g.add(bk);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), sm(0x111111)); e.position.set(0.29, 0.16, s * 0.07); g.add(e); }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 4), gry); tail.rotation.z = Math.PI / 2; tail.position.set(-0.3, 0.02, 0); tail.scale.z = 0.3; g.add(tail);
  const wings = []; for (const s of [-1, 1]) { const w = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.5), gry); m.position.z = s * 0.25; w.add(m); const tip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.12), sm(0x222222)); tip.position.set(-0.05, 0, s * 0.5); w.add(tip); w.position.set(0, 0.06, s * 0.08); g.add(w); wings.push([w, s]); }
  const legs = []; for (const s of [-1, 1]) { const l = cyl(g, 0.01, 0.01, 0.14, sm(0xffa41a), 0, -0.18, s * 0.05, 4); legs.push(l); }
  shadowAll(g); g.userData = { wings, legs, flap: (a) => wings.forEach(([w, s]) => (w.rotation.x = s * a)) }; return g; }

export function makeHelicopter() { const g = new THREE.Group(); const red = sm(0xe8302a, { roughness: 0.45 }), wht = sm(0xffffff, { roughness: 0.45 }), dk = sm(0x2a2a2a);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), red); body.scale.set(1.6, 1.0, 0.95); g.add(body);
  const win = new THREE.Mesh(new THREE.SphereGeometry(0.72, 24, 16), sm(0x2a6a9a, { roughness: 0.08, metalness: 0.35 })); win.scale.set(1.1, 0.8, 1.12); win.position.set(0.95, 0.22, 0); g.add(win); // bubble windshield at the nose (+x)
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.2, 28, 1, true), wht); stripe.rotation.z = Math.PI / 2; stripe.scale.set(1.0, 1.0, 0.955); stripe.position.x = -1.12; g.add(stripe);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 3.2, 12), red); boom.rotation.z = Math.PI / 2; boom.position.set(-2.8, 0.25, 0); g.add(boom);
  const fin = box(g, 0.5, 0.9, 0.08, red, -4.3, 0.6, 0, 0.03);
  const trot = new THREE.Group(); trot.position.set(-4.3, 0.7, 0.12); for (let k = 0; k < 2; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.02), dk); b.rotation.z = k * Math.PI / 2; trot.add(b); } g.add(trot);
  cyl(g, 0.12, 0.12, 0.5, dk, 0, 1.15, 0, 10); const rot = new THREE.Group(); rot.position.y = 1.42; for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.04, 0.26), dk); b.rotation.y = k * Math.PI / 4 * 2; rot.add(b); } g.add(rot);
  const blurDisk = new THREE.Mesh(new THREE.CircleGeometry(2.8, 40), new THREE.MeshBasicMaterial({ color: 0x333333, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })); blurDisk.rotation.x = -Math.PI / 2; blurDisk.position.y = 1.44; g.add(blurDisk);
  for (const s of [-1, 1]) { const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), dk); sk.rotation.z = Math.PI / 2; sk.position.set(0.1, -1.15, s * 0.7); g.add(sk); for (const x of [-0.5, 0.7]) { const st = cyl(g, 0.04, 0.04, 0.5, dk, x, -0.9, s * 0.6, 6); st.rotation.x = s * 0.3; } }
  const lt = canvasTex(512, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.font = '800 66px sans-serif'; c.textAlign = 'center'; c.fillText('СПАСАТЕЛИ', w / 2, 86); });
  const lg = new THREE.PlaneGeometry(1.8, 0.45, 24, 1); { const pp = lg.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i) - 0.25, y = pp.getY(i) - 0.3; const r2 = 1 - (x / 1.6) ** 2 - y * y; pp.setXYZ(i, x, y, 0.95 * Math.sqrt(Math.max(0, r2)) + 0.012); } lg.computeVertexNormals(); }
  const lab = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ map: lt, transparent: true, depthWrite: false, depthTest: false })); g.add(lab);
  // rope ladder
  const lad = new THREE.Group(); const rm = sm(0xe8d8a8); for (const s of [-1, 1]) { const r = cyl(lad, 0.02, 0.02, 4.0, rm, 0, -2.0, s * 0.25, 6); } for (let k = 0; k < 10; k++) box(lad, 0.06, 0.05, 0.5, sm(0x8a5a30), 0, -0.3 - k * 0.4, 0); lad.position.set(0.4, -1.0, 0); g.add(lad);
  shadowAll(g); g.userData = { rot, trot, lad }; return g; }

export function makeReef() { const g = new THREE.Group(); const m = sm(0x7a6a5a, { flatShading: true, roughness: 0.9 }); const r = rng(9);
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8 + r() * 0.9, 1), m); s.position.set((r() - 0.5) * 2.2, -1.2 + r() * 1.2, (r() - 0.5) * 2); s.scale.y = 1.3; s.rotation.set(r(), r(), r()); g.add(s); }
  for (let i = 0; i < 8; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.5, 6), sm([0xff7a9a, 0xffa04a, 0xb07aff][i % 3])); c.position.set((r() - 0.5) * 2.4, -1.4 + r() * 0.8, (r() - 0.5) * 2); g.add(c); }
  shadowAll(g); return g; }
