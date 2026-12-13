// Models for «Троянский конь»: the giant wooden horse on a wheeled platform (hollow lathe hull with a cutaway variant and
// solid cut faces, a belly hatch, rope ladder, interior deck/bench/lantern, creepy painted eyes with moving pupils and lids,
// carved grin), the walls of Troy (stone blocks with world-scaled UVs, towers, merlons, gate leaves on hinges, «ТРОЯ» plaque,
// flags), the city (houses, temple), the outside (sand, olives, Greek camp, beach, sea, ships), and props for the people
// (Greek helmet with crest, round shield, spear, torch, ladder, ram, amphora, stool, gift bow and tag, nightcap, scroll).
// Parts that touch the horse's hull (neck, legs, tail) have their end rings snapped INTO the hull wall, so nothing pokes
// into the hollow cabin in the cutaway.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, lerp, hash, rng, canvasTex } from '../lib.js';

export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const sm = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
export const metal = (color, r = 0.35, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: 0.7, ...extra });
export const RB = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const shadowAll = (g, recv = true) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = recv; } }); return g; };
export const mk = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m; };
export function box(parent, w, h, d, mat, x, y, z, r = 0) { return mk(r ? RB(w, h, d, r) : new THREE.BoxGeometry(w, h, d), mat, parent, x, y, z); }
export function cyl(parent, r0, r1, h, mat, x, y, z, seg = 20) { return mk(new THREE.CylinderGeometry(r0, r1, h, seg), mat, parent, x, y, z); }
// box with world-scaled UVs (texture tile = S metres), so stone blocks keep their size on every face
export function wbox(w, h, d, S = 4) {
  const g = new THREE.BoxGeometry(w, h, d); const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    if (ax > 0.5) uv.setXY(i, z / S, y / S); else if (ay > 0.5) uv.setXY(i, x / S, z / S); else uv.setXY(i, x / S, y / S); }
  return g;
}
// thin cylinder between two points (ropes, poles)
export function beam(m, a, b, r = null) { const d = V3().subVectors(b, a); const L = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); m.scale.set(r ?? 1, L, r ?? 1); }

// ================= textures =================
export const T = {};
export function makeTextures() {
  T.stone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#d8c39a'; g.fillRect(0, 0, w, h); const r = rng(3);
    const rows = 8; for (let j = 0; j < rows; j++) { const y = j * h / rows; let x = -(j % 2) * 48; while (x < w) { const bw = 70 + r() * 70; const c = 200 + Math.floor(r() * 34);
      g.fillStyle = `rgb(${c},${c - 22 - Math.floor(r() * 10)},${c - 60 - Math.floor(r() * 12)})`; g.fillRect(x + 3, y + 3, bw - 6, h / rows - 6);
      for (let k = 0; k < 40; k++) { g.fillStyle = r() > 0.5 ? 'rgba(255,250,235,0.18)' : 'rgba(110,85,50,0.16)'; g.fillRect(x + 3 + r() * (bw - 8), y + 3 + r() * (h / rows - 8), 3, 3); }
      g.fillStyle = 'rgba(255,245,220,0.35)'; g.fillRect(x + 3, y + 3, bw - 6, 3); g.fillStyle = 'rgba(90,70,40,0.35)'; g.fillRect(x + 3, y + h / rows - 6, bw - 6, 3); x += bw; } }
    g.strokeStyle = 'rgba(120,95,60,0.5)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 30; y += 10 + r() * 14; g.lineTo(x, y); } g.stroke(); } });
  const plank = (base, seed, n = 8, nails = true) => canvasTex(512, 512, (g, w, h) => { const r = rng(seed); const pw = w / n;
    for (let i = 0; i < n; i++) { const c = new THREE.Color(base).offsetHSL((r() - 0.5) * 0.02, (r() - 0.5) * 0.08, (r() - 0.5) * 0.08); g.fillStyle = '#' + c.getHexString(); g.fillRect(i * pw, 0, pw, h);
      for (let k = 0; k < 26; k++) { g.strokeStyle = r() > 0.5 ? 'rgba(80,45,20,0.22)' : 'rgba(255,220,170,0.14)'; g.lineWidth = 1 + r() * 2.5; g.beginPath(); const x0 = i * pw + 4 + r() * (pw - 8); g.moveTo(x0, 0); g.bezierCurveTo(x0 + (r() - 0.5) * 10, h * 0.3, x0 + (r() - 0.5) * 10, h * 0.6, x0 + (r() - 0.5) * 6, h); g.stroke(); }
      if (r() > 0.4) { const ky = r() * h; g.fillStyle = 'rgba(70,38,16,0.55)'; g.beginPath(); g.ellipse(i * pw + pw / 2, ky, 7, 13, 0, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(40,20,8,0.75)'; g.fillRect(i * pw, 0, 3, h); g.fillStyle = 'rgba(255,225,180,0.25)'; g.fillRect(i * pw + 3, 0, 2, h);
      if (nails) for (const ny of [h * 0.08, h * 0.58]) { const yy = ny + i * 13 % 40; g.fillStyle = '#3a3230'; g.beginPath(); g.arc(i * pw + pw * 0.3, yy, 4, 0, 7); g.arc(i * pw + pw * 0.7, yy, 4, 0, 7); g.fill(); }
      const sy = (r() * h) | 0; g.fillStyle = 'rgba(40,20,8,0.6)'; g.fillRect(i * pw, sy, pw, 2); } });
  T.plankHull = plank('#b07a44', 11); T.plankHull.repeat.set(4, 2);
  T.plankHalf = T.plankHull.clone(); T.plankHalf.repeat.set(2, 2); T.plankHalf.needsUpdate = true;
  T.plank = plank('#a87240', 12); T.plankDark = plank('#7a5030', 13); T.plankDoor = plank('#7a4a28', 14, 6, false);
  T.endGrain = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d8ad74'; g.fillRect(0, 0, w, h); const r = rng(21); for (let i = 0; i < 18; i++) { g.strokeStyle = 'rgba(140,90,45,0.35)'; g.lineWidth = 2; g.beginPath(); g.arc(r() * w, r() * h, 10 + r() * 60, 0, 7); g.stroke(); }
    for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,235,200,0.2)' : 'rgba(120,75,35,0.18)'; g.fillRect(r() * w, r() * h, 2, 2); } }, [3, 3]);
  T.sand = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#d9bd86'; g.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 9000; i++) { g.fillStyle = ['rgba(255,240,200,0.35)', 'rgba(150,115,65,0.25)', 'rgba(200,170,110,0.4)'][i % 3]; g.fillRect(r() * w, r() * h, 2, 2); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(150,120,70,0.12)'; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 50, 8 + r() * 20, r() * 3, 0, 7); g.fill(); } }, [80, 80]);
  T.pave = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#8a7a64'; g.fillRect(0, 0, w, h); const r = rng(6); const n = 6;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = 175 + Math.floor(r() * 40); g.fillStyle = `rgb(${c},${c - 14},${c - 36})`; const x = i * w / n + (j % 2) * w / n / 2; g.beginPath(); g.roundRect(x + 4, j * h / n + 4, w / n - 8, h / n - 8, 10); g.fill(); g.roundRect(x + 4 - w, j * h / n + 4, w / n - 8, h / n - 8, 10); g.fill();
      for (let k = 0; k < 20; k++) { g.fillStyle = r() > 0.5 ? 'rgba(255,250,230,0.2)' : 'rgba(80,60,40,0.15)'; g.fillRect(x + 6 + r() * (w / n - 14), j * h / n + 6 + r() * (h / n - 14), 3, 3); } } }, [30, 30]);
  T.plaster = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#f1e6cf'; g.fillRect(0, 0, w, h); const r = rng(8); for (let i = 0; i < 1600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.3)' : 'rgba(170,140,100,0.12)'; g.fillRect(r() * w, r() * h, 3, 3); } }, [1, 1]);
  T.roof = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b8563a'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = (y / 32 % 2) * 16; x < w; x += 32) { g.fillStyle = 'rgba(255,190,150,0.25)'; g.beginPath(); g.arc(x + 16, y + 10, 14, Math.PI, 0); g.fill(); g.fillStyle = 'rgba(80,25,15,0.35)'; g.fillRect(x, y + 28, 32, 4); } }, [3, 3]);
  T.sea = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#2f8fc2'; g.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 260; i++) { g.strokeStyle = r() > 0.4 ? 'rgba(255,255,255,0.35)' : 'rgba(20,70,120,0.35)'; g.lineWidth = 2 + r() * 2; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y - 6, x + 28 + r() * 20, y); g.stroke(); } }, [40, 40]);
  return T;
}

// ================= horse =================
export const HB = { BY: 4.95, L: 3.2, R: 1.6, TH: 0.14, PL: 1.15, DECK: 4.95 - 0.85 };
const sup = (u) => Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(u)), 3)), 1 / 3);
export const hullR = (zl, inner = false) => (inner ? (HB.R - HB.TH) * sup(zl / (HB.L - HB.TH)) : HB.R * sup(zl / HB.L));
// height of the hull surface above (top=true) or below the axis at local (x, zl)
const hullY = (x, zl, top, inset = 0.05) => { const r = hullR(zl) - inset; const q = Math.sqrt(Math.max(0, r * r - x * x)); return HB.BY + (top ? q : -q); };
function hullLoop() {
  const N = 40, out = [], inn = [];
  for (let i = 0; i <= N; i++) { const u = -1 + 2 * i / N; const y = u * HB.L; out.push([hullR(y), y]); }
  for (let i = N; i >= 0; i--) { const u = -1 + 2 * i / N; const y = u * (HB.L - HB.TH); inn.push([Math.max(0.0, hullR(y, true)), y]); }
  out[0][0] = 0.0001; out[N][0] = 0.0001; inn[0][0] = 0.0001; inn[N][0] = 0.0001;
  return [...out, ...inn, out[0]].map(([r, y]) => new THREE.Vector2(r, y));
}
// creepy painted eye texture (white, red veins) — pupil and lid are separate meshes
const eyeTex = () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#fbf6ea'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); const r = rng(31);
  g.strokeStyle = 'rgba(200,40,30,0.55)'; g.lineWidth = 2.5; for (let i = 0; i < 9; i++) { const a = r() * 6.28; g.beginPath(); let x = 128 + Math.cos(a) * 120, y = 128 + Math.sin(a) * 120; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (128 - x) * 0.22 + (r() - 0.5) * 16; y += (128 - y) * 0.22 + (r() - 0.5) * 16; g.lineTo(x, y); } g.stroke(); }
  g.strokeStyle = '#2a1a10'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.stroke(); }, [1, 1]);
const grinTex = () => canvasTex(512, 256, (g, w, h) => { g.clearRect(0, 0, w, h);
  g.fillStyle = '#2a140a'; g.beginPath(); g.moveTo(20, 60); g.quadraticCurveTo(w * 0.5, 230, w - 20, 40); g.quadraticCurveTo(w * 0.5, 160, 20, 60); g.fill();
  g.fillStyle = '#fff4d8'; g.strokeStyle = '#2a140a'; g.lineWidth = 4; for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9; const x = lerp(40, w - 40, u); const yTop = 60 + (u < 0.5 ? 0 : -16 * (u - 0.5) * 2) + Math.sin(u * Math.PI) * 58; g.beginPath(); g.rect(x - 20, yTop - 4, 40, 34 - Math.sin(u * Math.PI) * 6); g.fill(); g.stroke(); }
}, [1, 1]);

export function makeHorse() {
  const G = new THREE.Group(); G.userData.parts = {};
  const P = G.userData.parts;
  const hullM = new THREE.MeshStandardMaterial({ map: T.plankHull, roughness: 0.75, side: THREE.DoubleSide });
  const hullHalfM = new THREE.MeshStandardMaterial({ map: T.plankHalf, roughness: 0.75, side: THREE.DoubleSide });
  const woodM = new THREE.MeshStandardMaterial({ map: T.plank, roughness: 0.75 });
  const darkM = new THREE.MeshStandardMaterial({ map: T.plankDark, roughness: 0.8 });
  const cutM = new THREE.MeshStandardMaterial({ map: T.endGrain, roughness: 0.85, side: THREE.DoubleSide });
  const ropeM = sm(0xc8a46a, { roughness: 0.95 }); const ironM = metal(0x4a4642, 0.45);
  P.mats = { hullM, hullHalfM, woodM, darkM, cutM };
  // ---- platform + wheels ----
  const plat = new THREE.Group(); G.add(plat); P.platform = plat;
  box(plat, 3.1, 0.5, 7.6, darkM, 0, 0.9, 0, 0.06);
  for (const x of [-1.45, 0, 1.45]) box(plat, 0.16, 0.1, 7.62, woodM, x, 1.2, 0, 0.03); // deck battens (clear of the hooves)
  const ring = mk(new THREE.TorusGeometry(0.16, 0.04, 8, 18), ironM, plat, 0, 0.9, -3.86); ring.rotation.y = Math.PI / 2; P.ringFront = V3(0, 0.9, -3.86);
  P.wheels = [];
  for (const [x, z] of [[-1.76, -2.7], [1.76, -2.7], [-1.76, 2.7], [1.76, 2.7]]) { const w = new THREE.Group(); w.position.set(x, 0.62, z); plat.add(w);
    const disc = mk(new THREE.CylinderGeometry(0.62, 0.62, 0.26, 28), darkM, w); disc.rotation.z = Math.PI / 2;
    const tire = mk(new THREE.TorusGeometry(0.6, 0.05, 8, 32), ironM, w); tire.rotation.y = Math.PI / 2;
    for (let k = 0; k < 4; k++) { const s = mk(new THREE.BoxGeometry(0.06, 1.1, 0.09), woodM, w, Math.sign(x) * 0.15, 0, 0); s.rotation.x = k * Math.PI / 4; }
    mk(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 16), ironM, w).rotation.z = Math.PI / 2; P.wheels.push(w); }
  // ---- legs (top ring snapped into the hull wall) ----
  P.legs = [];
  for (const [x, z] of [[-0.85, -2.05], [0.85, -2.05], [-0.85, 2.05], [0.85, 2.05]]) { const lg = new THREE.Group(); lg.position.set(x, 0, z); G.add(lg);
    const geo = new THREE.CylinderGeometry(0.3, 0.34, 1, 20, 3, true); geo.translate(0, 0.5, 0); const p = geo.attributes.position;
    const y0 = HB.PL + 0.3, yTop = (xx, zz) => hullY(x + xx, z + zz, false, 0.06);
    for (let i = 0; i < p.count; i++) { const v = p.getY(i); const xx = p.getX(i), zz = p.getZ(i); p.setY(i, lerp(y0, yTop(xx, zz), v)); }
    geo.computeVertexNormals(); const leg = mk(geo, woodM, lg); leg.material = woodM;
    const hoof = mk(new THREE.CylinderGeometry(0.4, 0.44, 0.36, 22), darkM, lg, 0, HB.PL + 0.18, 0); // stands on the platform top
    mk(new THREE.TorusGeometry(0.4, 0.04, 8, 24), ironM, lg, 0, HB.PL + 0.35, 0).rotation.x = Math.PI / 2;
    P.legs.push(lg); }
  // ---- hull: full lathe + cutaway half (x <= 0 kept) with solid cut faces ----
  const loop = hullLoop();
  const fixGeo = (g) => { g.rotateX(Math.PI / 2); g.translate(0, HB.BY, 0); return g; };
  const full = mk(fixGeo(new THREE.LatheGeometry(loop, 64)), hullM, G); P.full = full;
  const cut = new THREE.Group(); G.add(cut); P.cut = cut; cut.visible = false;
  mk(fixGeo(new THREE.LatheGeometry(loop, 40, Math.PI, Math.PI)), hullHalfM, cut);
  for (const phi of [Math.PI, Math.PI * 2]) { const sh = new THREE.Shape(loop.slice(0, -1)); const fg = new THREE.ShapeGeometry(sh, 2); fg.rotateY(phi - Math.PI / 2); fixGeo(fg);
    const uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.6, uv.getY(i) * 0.6); const f = mk(fg, cutM, cut); f.castShadow = false; }
  // interior (only seen in the cutaway): deck, bench, lantern, ribs, shields hanging on the wall
  const inside = new THREE.Group(); G.add(inside); P.inside = inside;
  const deckHW = 1.0; box(inside, deckHW, 0.08, 3.8, woodM, -deckHW / 2, HB.DECK - 0.04, 0);
  box(inside, 0.3, 0.06, 3.7, darkM, -0.8, HB.DECK + 0.39, 0, 0.02); // bench top (top at DECK + 0.42)
  for (const z of [-1.75, -0.6, 0.6, 1.75]) box(inside, 0.24, 0.36, 0.08, darkM, -0.8, HB.DECK + 0.18, z, 0.01);
  for (const zl of [-2.3, -1.15, 0, 1.15, 2.3]) { const r = hullR(zl, true) - 0.01; const rib = mk(new THREE.TorusGeometry(r - 0.05, 0.05, 6, 30, Math.PI), darkM, inside, 0, HB.BY, zl); rib.rotation.z = Math.PI / 2; rib.castShadow = false; }
  { const lan = new THREE.Group(); lan.position.set(-0.35, HB.BY + 1.05, 0.4); inside.add(lan); mk(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 6), ironM, lan, 0, 0.18, 0);
    mk(new THREE.CylinderGeometry(0.09, 0.11, 0.2, 12), ironM, lan, 0, 0, 0); const glow = mk(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd080, toneMapped: false }), lan, 0, -0.02, 0); glow.castShadow = false;
    const L = new THREE.PointLight(0xffb060, 0, 5, 1.6); L.position.set(0, -0.1, 0); lan.add(L); P.lantern = L; }
  inside.visible = false;
  // ---- neck: sheared open cylinder, bottom ring snapped into the hull top ----
  { const geo = new THREE.CylinderGeometry(0.62, 0.78, 1, 28, 8, true); geo.translate(0, 0.5, 0); const p = geo.attributes.position; const z0 = -2.0, lean = -1.0, top = HB.BY + 2.75;
    for (let i = 0; i < p.count; i++) { const v = p.getY(i); const x = p.getX(i), z = p.getZ(i) + z0 + lean * v; const yb = hullY(x, z - lean * v + 0, true, 0.07); p.setXYZ(i, x, lerp(yb, top, v), z); }
    geo.computeVertexNormals(); P.neck = mk(geo, woodM, G); P.neckTop = V3(0, top, z0 + lean); mk(new THREE.SphereGeometry(0.66, 24, 16), woodM, G, 0, top, z0 + lean);
    P.neckLine = (v, side = 0) => { const zc = z0 + lean * v; const r = lerp(0.78, 0.62, v); return V3(0, lerp(hullY(0, z0 + r * 0.98, true, 0.07), top, v), zc + r); }; }
  // mane: slats along the back of the neck
  P.mane = new THREE.Group(); G.add(P.mane);
  for (let i = 0; i < 9; i++) { const u = 0.08 + i / 8 * 0.9; const q = P.neckLine(u); const s = mk(RB(0.16, 0.6 - u * 0.15, 0.34, 0.04), darkM, P.mane, 0, q.y + 0.12, q.z + 0.06); s.rotation.x = 0.9; }
  // ---- head ----
  const head = new THREE.Group(); head.position.set(0, HB.BY + 2.75, -3.3); G.add(head); P.head = head;
  { const SKR = -0.2, SNR = -0.45;
    const skull = mk(RB(1.16, 1.2, 1.5, 0.2), woodM, head, 0, 0.35, -0.1); skull.rotation.x = SKR;
    const snout = mk(RB(0.98, 0.92, 1.5, 0.16), woodM, head, 0, -0.05, -1.1); snout.rotation.x = SNR;
    const nose = mk(RB(0.9, 0.56, 0.34, 0.1), darkM, snout, 0, -0.1, -0.78);
    for (const s of [-1, 1]) { const nos = mk(new THREE.SphereGeometry(0.09, 14, 10), new THREE.MeshStandardMaterial({ color: 0x1a0c06, roughness: 0.9 }), nose, s * 0.22, 0.02, -0.15); nos.scale.set(1, 1.2, 0.45); }
    for (const s of [-1, 1]) { const ear = mk(new THREE.ConeGeometry(0.2, 0.62, 4), darkM, head, s * 0.34, 1.08, 0.1); ear.rotation.set(-0.2, 0.78, s * -0.25); }
    // grin decals on both sides of the snout (flat side faces at x = ±0.49)
    const gm = new THREE.MeshBasicMaterial({ map: grinTex(), transparent: true, alphaTest: 0.3, polygonOffset: true, polygonOffsetFactor: -4 });
    for (const s of [-1, 1]) { const gp = mk(new THREE.PlaneGeometry(1.02, 0.5), gm, snout); gp.castShadow = false; gp.position.set(s * 0.494, -0.12, -0.05); gp.rotation.y = s * Math.PI / 2; }
    // eyes: white disc + pupil + lid on each side of the skull (side faces at x = ±0.58)
    P.eyes = []; const em = new THREE.MeshStandardMaterial({ map: eyeTex(), roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 });
    const pm = new THREE.MeshStandardMaterial({ color: 0x0c0806, roughness: 0.25, polygonOffset: true, polygonOffsetFactor: -4 });
    const lm = new THREE.MeshStandardMaterial({ color: 0x8a5a30, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -6, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const eg = new THREE.Group(); eg.position.set(s * 0.583, 0.1, -0.12); eg.rotation.y = s * Math.PI / 2; skull.add(eg);
      const white = mk(new THREE.CircleGeometry(0.28, 32), em, eg); white.castShadow = false;
      const pup = mk(new THREE.CircleGeometry(0.075, 20), pm, eg, 0, 0, 0.004); pup.castShadow = false;
      const glint = mk(new THREE.CircleGeometry(0.022, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -8 }), pup, -0.025, 0.03, 0.002); glint.castShadow = false;
      const lid = mk(new THREE.CircleGeometry(0.29, 32, 0, Math.PI), lm, eg, 0, 0, 0.008); lid.castShadow = false;
      const lidF = mk(new THREE.CircleGeometry(0.29, 32), lm, eg, 0, 0, 0.009); lidF.castShadow = false;
      const brow = mk(RB(0.62, 0.11, 0.1, 0.04), darkM, eg, 0, 0.36, 0.0);
      P.eyes.push({ eg, pup, lid, lidF, brow, s }); } }
  // ---- tail: rope strands from the rump (roots inside the hull wall) ----
  P.tail = new THREE.Group(); G.add(P.tail);
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.12; const root = V3(Math.sin(a) * 0.25, hullY(0, 3.02, true, 0.12) - 0.05 - Math.abs(i - 3) * 0.03, 3.02);
    const pts = [root, root.clone().add(V3(a * 0.6, 0.25, 0.5)), root.clone().add(V3(a * 1.2, -0.6, 1.0)), root.clone().add(V3(a * 1.6, -2.0, 1.15 + hash(i) * 0.2))];
    mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.07 - Math.abs(i - 3) * 0.006, 8), ropeM, P.tail); }
  // ---- belly hatch (center of the belly), dark opening, rope ladder ----
  { const hz = 0.0, hy = HB.BY - HB.R; const hole = mk(new THREE.CircleGeometry(0.42, 28), new THREE.MeshBasicMaterial({ color: 0x120a05, side: THREE.DoubleSide }), G, 0, hy - 0.025, hz); hole.rotation.x = Math.PI / 2; hole.scale.set(1, 1.15, 1); hole.castShadow = false; P.hole = hole;
    const hp = new THREE.Group(); hp.position.set(0, hy - 0.05, hz - 0.46); G.add(hp); P.hatch = hp; // hinge at the front edge
    mk(RB(0.86, 0.06, 0.96, 0.02), darkM, hp, 0, 0, 0.48); mk(new THREE.TorusGeometry(0.07, 0.015, 6, 12), ironM, hp, 0, -0.04, 0.8).rotation.x = Math.PI / 2;
    const lad = new THREE.Group(); lad.position.set(0, hy - 0.04, hz); G.add(lad); P.ladder = lad;
    const sideL = mk(new THREE.CylinderGeometry(0.025, 0.025, 1, 6), ropeM, lad, -0.22, -0.5, 0), sideR = mk(new THREE.CylinderGeometry(0.025, 0.025, 1, 6), ropeM, lad, 0.22, -0.5, 0);
    const rungs = []; for (let i = 0; i < 8; i++) rungs.push(mk(new THREE.CylinderGeometry(0.03, 0.03, 0.46, 8), woodM, lad, 0, -0.3 - i * 0.32, 0)); rungs.forEach((r) => (r.rotation.z = Math.PI / 2));
    P.ladderLen = (hy - 0.04) - (HB.PL + 0.12); P.ladderParts = { sideL, sideR, rungs }; }
  // gift: bow on the back + tag on the neck (ПОДПИШИСЬ)
  { const bow = new THREE.Group(); bow.position.set(0, HB.BY + hullR(1.3) - 0.02, 1.3); G.add(bow); P.bow = bow; const red = sm(0xd8202a, { roughness: 0.45 });
        for (const s of [-1, 1]) { const loopM = mk(new THREE.TorusGeometry(0.42, 0.13, 12, 28), red, bow, s * 0.45, 0.36, 0); loopM.scale.set(1.15, 0.8, 0.55); loopM.rotation.z = s * 0.35; }
    mk(new THREE.SphereGeometry(0.2, 16, 12), red, bow, 0, 0.18, 0);
    for (const s of [-1, 1]) { const tl = mk(RB(0.22, 0.9, 0.06, 0.03), red, bow, s * 0.28, -0.25, 0.1); tl.rotation.set(0.3, 0, s * 0.5); }
    // ribbon around the belly: an elliptic band slightly outside the hull
    P.band = [-1, 1].map((s) => { const b = mk(new THREE.TorusGeometry(hullR(1.3) + 0.06, 0.05, 6, 40, Math.PI), red, G, 0, HB.BY, 1.3); b.rotation.z = s * Math.PI / 2; b.scale.z = 3.0; b.userData.side = -s; return b; }); // [x<0 half, x>0 half]
    const tag = new THREE.Group(); G.add(tag); P.tag = tag; tag.position.set(0.98, HB.BY + 1.95, -2.95);
    const tagT = canvasTex(512, 300, (g, w, h) => { g.fillStyle = '#f4e4b8'; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 30); g.fill(); g.strokeStyle = '#8a5a2a'; g.lineWidth = 10; g.stroke();
      g.fillStyle = '#d8202a'; g.font = '800 64px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ПОДАРОК', w / 2, 92); g.fillStyle = '#2a1a10'; g.font = '800 54px Mont'; g.fillText('ПОДПИШИСЬ!', w / 2, 196); g.fillStyle = '#5a3a1a'; g.beginPath(); g.arc(46, h / 2, 16, 0, 7); g.fill(); });
    const card = mk(new THREE.BoxGeometry(1.4, 0.82, 0.03), [sm(0xe8d8a8), sm(0xe8d8a8), sm(0xe8d8a8), sm(0xe8d8a8), new THREE.MeshStandardMaterial({ map: tagT, roughness: 0.8 }), sm(0xe8d8a8)], tag, 0, -0.75, 0);
    const string = mk(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 6), red, tag, 0, -0.12, -0.17); string.rotation.x = -0.9; P.tagCard = card;
    tag.rotation.y = Math.PI / 2; // card faces +x (camera side)
  }
  shadowAll(G); P.hole.castShadow = false;
  return G;
}
// horse helpers
export function setHorseCut(G, on) { const P = G.userData.parts; P.full.visible = !on; P.cut.visible = on; P.inside.visible = on; P.lantern.intensity = on ? 2.2 : 0;
  // legs/wheels on the camera side (+x) are hidden in the cutaway so the cabin reads clearly
  P.legs.forEach((l) => (l.visible = !(on && l.position.x > 0))); }
// dx, dy: pupil offset (-1..1, dx>0 = toward the horse's nose); lid: 0 open, 1 half-lidded, 2 closed; brow tilt (rad)
export function setHorseEyes(G, dx, dy, lid = 0, browTilt = 0) { const P = G.userData.parts; for (const e of P.eyes) { e.pup.position.set(dx * 0.16 * e.s, dy * 0.14, 0.004); e.lid.visible = lid >= 0.5 && lid < 1.5; e.lidF.visible = lid >= 1.5; e.brow.rotation.z = browTilt * e.s; } }
export function setLadder(G, k) { const P = G.userData.parts; const L = P.ladderLen * k; const { sideL, sideR, rungs } = P.ladderParts; P.ladder.visible = k > 0.01;
  for (const s of [sideL, sideR]) { s.scale.y = Math.max(0.001, L); s.position.y = -L / 2; } rungs.forEach((r, i) => (r.visible = (0.3 + i * 0.32) < L)); }

// ================= walls & gate =================
export const WALL = { H: 11, Z0: -1.5, Z1: 1.5, GX: 4.2, GH: 9.4 };
export function makeWalls(scene) {
  const G = new THREE.Group(); scene.add(G); const P = {}; G.userData = P;
  const stoneM = new THREE.MeshStandardMaterial({ map: T.stone, roughness: 0.92 });
  const dk = sm(0x2a1e14, { roughness: 1 });
  const seg = (x0, x1) => { const w = x1 - x0; const m = mk(wbox(w, WALL.H, WALL.Z1 - WALL.Z0, 4), stoneM, G, (x0 + x1) / 2, WALL.H / 2, 0); return m; };
  seg(-46, -WALL.GX); seg(WALL.GX, 46);
  mk(wbox(WALL.GX * 2, WALL.H - WALL.GH, WALL.Z1 - WALL.Z0, 4), stoneM, G, 0, (WALL.H + WALL.GH) / 2, 0); // lintel
  // merlons along the front edge (skip towers), walkway parapet at the back
  for (let x = -45.5; x <= 45.5; x += 1.6) { if (Math.abs(Math.abs(x) - 7.2) < 2.6) continue; mk(wbox(0.95, 1.0, 0.5, 4), stoneM, G, x, WALL.H + 0.5, WALL.Z1 - 0.25); }
  for (let x = -45.5; x <= 45.5; x += 1.6) { if (Math.abs(Math.abs(x) - 7.2) < 2.6) continue; mk(wbox(0.95, 0.55, 0.35, 4), stoneM, G, x, WALL.H + 0.275, WALL.Z0 + 0.175); }
  // towers
  P.towers = [];
  for (const s of [-1, 1]) { const tw = new THREE.Group(); tw.position.set(s * 7.2, 0, 1.2); G.add(tw); mk(wbox(4.4, 14, 5, 4), stoneM, tw, 0, 7, 0);
    for (const [x, z] of [[-1.8, -2.1], [-0.6, -2.1], [0.6, -2.1], [1.8, -2.1], [-1.8, 2.1], [-0.6, 2.1], [0.6, 2.1], [1.8, 2.1], [-1.8, -0.7], [-1.8, 0.7], [1.8, -0.7], [1.8, 0.7]]) mk(wbox(0.7, 1.0, 0.7, 4), stoneM, tw, x, 14.5, z);
    for (const y of [5.5, 9.5]) { mk(new THREE.BoxGeometry(0.5, 1.2, 0.06), dk, tw, 0, y, 2.53).castShadow = false; }
    P.towers.push(tw); }
  // gate frame: bronze-ish arch band on the front face (slightly proud of the wall, no coplanar faces)
  { const bronze = metal(0xa8743a, 0.4); mk(new THREE.BoxGeometry(WALL.GX * 2 + 1.2, 0.5, 0.2), bronze, G, 0, WALL.GH + 0.25, WALL.Z1 + 0.1); for (const s of [-1, 1]) mk(new THREE.BoxGeometry(0.6, WALL.GH, 0.2), bronze, G, s * (WALL.GX + 0.3), WALL.GH / 2, WALL.Z1 + 0.1); }
  // «ТРОЯ» plaque above the gate (falls at the end)
  { const tex = canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#e8d6a8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a5a2a'; g.lineWidth = 18; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#5a3a18'; g.font = '800 170px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ТРОЯ', w / 2, h / 2 + 10); });
    const pl = new THREE.Group(); pl.position.set(0, 10.25, WALL.Z1 + 0.2 + 0.09); G.add(pl); const m = sm(0xd8c49a); mk(new THREE.BoxGeometry(4.0, 1.0, 0.16), [m, m, m, m, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), m], pl); P.plaque = pl; P.plaque0 = pl.position.clone(); }
  // gate leaves on hinges (open outward, to +z)
  P.doors = [];
  { const dm = new THREE.MeshStandardMaterial({ map: T.plankDoor, roughness: 0.8 }); const band = metal(0x3a3632, 0.5); const stud = metal(0xb08040, 0.35);
    for (const s of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(s * (WALL.GX - 0.17), 0, 1.15); G.add(piv); const w = WALL.GX - 0.17 - 0.03;
      const leaf = mk(new THREE.BoxGeometry(w, WALL.GH - 0.06, 0.3), dm, piv, -s * w / 2, (WALL.GH - 0.06) / 2, 0);
      for (const y of [1.2, 4.6, 8.0]) { mk(new THREE.BoxGeometry(w - 0.1, 0.28, 0.06), band, piv, -s * w / 2, y, 0.18); mk(new THREE.BoxGeometry(w - 0.1, 0.28, 0.06), band, piv, -s * w / 2, y, -0.18); }
      const studG = new THREE.SphereGeometry(0.07, 10, 6); const N = 36; const im = new THREE.InstancedMesh(studG, stud, N * 2); const m4 = new THREE.Matrix4(); let k = 0;
      for (let i = 0; i < N; i++) { const x = -s * (0.4 + (i % 6) * (w - 0.8) / 5), y = 0.6 + Math.floor(i / 6) * 1.55; for (const z of [0.16, -0.16]) { m4.makeTranslation(x, y, z); im.setMatrixAt(k++, m4); } } im.castShadow = true; piv.add(im);
      const handle = mk(new THREE.TorusGeometry(0.22, 0.05, 8, 20), stud, piv, -s * (w - 0.5), 4.2, -0.22); handle.rotation.x = 0;
      P.doors.push(piv); } }
  // flags on the towers (Trojan: blue with a sun; Greek: red with Λ — raised at the end)
  P.flags = [];
  const flagTex = (bg, fg, sym) => canvasTex(256, 160, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; if (sym === 'sun') { g.beginPath(); g.arc(w / 2, h / 2, 36, 0, 7); g.fill(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * 44, h / 2 + Math.sin(a) * 44); g.lineTo(w / 2 + Math.cos(a + 0.12) * 64, h / 2 + Math.sin(a + 0.12) * 64); g.lineTo(w / 2 + Math.cos(a - 0.12) * 64, h / 2 + Math.sin(a - 0.12) * 64); g.fill(); } }
    else { g.font = '800 130px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Λ', w / 2, h / 2 + 8); } });
  const tT = flagTex('#2a5ad8', '#f2c21f', 'sun'), gT = flagTex('#c8302a', '#f2c21f', 'L');
  for (const tw of P.towers) { const pole = cyl(tw, 0.06, 0.06, 4.2, sm(0x5a3a20), 0, 16.1, 0, 8);
    for (const [tex, key] of [[tT, 'troy'], [gT, 'greek']]) { const geo = new THREE.PlaneGeometry(2.2, 1.3, 14, 6); geo.translate(1.1, 0, 0); const cl = mk(geo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8 }), tw, 0.06, 17.4, 0); cl.castShadow = true;
      P.flags.push({ cl, key, base: geo.attributes.position.array.slice(), tw }); } }
  P.waveFlags = (t) => { for (const f of P.flags) { const p = f.cl.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = f.base[i * 3]; p.setZ(i, Math.sin(x * 2.4 - t * 5 + (f.key === 'greek' ? 1 : 0)) * 0.12 * x); } p.needsUpdate = true; } };
  shadowAll(G);
  return G;
}

// ================= city (inside, z < -1.5) =================
export function makeCity(scene) {
  const G = new THREE.Group(); scene.add(G);
  const pave = mk(new THREE.PlaneGeometry(140, 73), new THREE.MeshStandardMaterial({ map: T.pave, roughness: 0.95 }), G, 0, 0, 1.5 - 36.5); pave.rotation.x = -Math.PI / 2; pave.castShadow = false;
  const plM = new THREE.MeshStandardMaterial({ map: T.plaster, roughness: 0.9 }); const roofM = new THREE.MeshStandardMaterial({ map: T.roof, roughness: 0.85 }); const dk = sm(0x3a2416, { roughness: 1 });
  const house = (x, z, w, h, d, ry = 0) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; G.add(g); box(g, w, h, d, plM, 0, h / 2, 0);
    const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 0.3, 0); sh.lineTo(w / 2 + 0.3, 0); sh.lineTo(0, 1.4); sh.closePath(); const rg = new THREE.ExtrudeGeometry(sh, { depth: d + 0.6, bevelEnabled: false }); rg.translate(0, 0, -(d + 0.6) / 2); mk(rg, roofM, g, 0, h, 0);
    const door = box(g, 1.0, 2.0, 0.08, dk, 0, 1.0, d / 2 + 0.04); door.castShadow = false;
    for (const sx of [-1, 1]) { if (w < 4) continue; const wn = box(g, 0.7, 0.9, 0.06, dk, sx * w * 0.3, h * 0.62, d / 2 + 0.03); wn.castShadow = false; }
    return g; };
  const r = rng(12);
  // houses around the square (faces toward the square)
  const spots = [[-14, -7, 0.5 * Math.PI], [-14, -14, 0.5 * Math.PI], [-15, -21, 0.5 * Math.PI], [14, -7, -0.5 * Math.PI], [14, -14, -0.5 * Math.PI], [15, -21, -0.5 * Math.PI],
    [-8, -28, 0], [0.5, -29, 0], [8.5, -28, 0], [-20, -31, 0], [20, -31, 0], [-26, -10, 0.5 * Math.PI], [26, -12, -0.5 * Math.PI], [-6, -36, 0], [6, -37, 0]];
  for (const [x, z, ry] of spots) house(x, z, 4.5 + r() * 2.5, 3.2 + r() * 2.4, 4.5 + r() * 1.5, ry);
  // temple on a podium (far back)
  { const tp = new THREE.Group(); tp.position.set(0, 0, -50); G.add(tp); const mm = sm(0xf2ecdc, { roughness: 0.6 });
    box(tp, 18, 1.6, 12, mm, 0, 0.8, 0); box(tp, 16.5, 0.6, 10.5, mm, 0, 1.9, 0);
    for (let i = 0; i < 8; i++) for (const z of [-4.6, 4.6]) cyl(tp, 0.45, 0.52, 6.5, mm, -7.4 + i * 2.11, 2.2 + 3.25, z, 16);
    box(tp, 17, 1.0, 11, mm, 0, 9.0, 0); const sh = new THREE.Shape(); sh.moveTo(-8.8, 0); sh.lineTo(8.8, 0); sh.lineTo(0, 2.8); sh.closePath(); const rg = new THREE.ExtrudeGeometry(sh, { depth: 11.6, bevelEnabled: false }); rg.translate(0, 0, -5.8); mk(rg, roofM, tp, 0, 9.5, 0); }
  // a few cypress trees, a well, amphorae by the houses
  for (const [x, z, s] of [[-10, -20, 1], [10, -21, 1.2], [-21, -24, 1.1], [22, -6, 1], [-22, -4, 1.1]]) { const t = new THREE.Group(); t.position.set(x, 0, z); G.add(t); cyl(t, 0.12, 0.16, 1.2 * s, sm(0x5a3a20), 0, 0.6 * s, 0, 8); const c = mk(new THREE.SphereGeometry(0.9 * s, 16, 12), sm(0x2f5a2a, { roughness: 0.9 }), t, 0, 2.6 * s, 0); c.scale.set(0.8, 2.2, 0.8); }
  shadowAll(G);
  return G;
}

// ================= outside: sand, olives, camp, beach, sea, ships =================
export function makeOutside(scene) {
  const G = new THREE.Group(); scene.add(G); const P = {}; G.userData = P;
  const sand = mk(new THREE.PlaneGeometry(240, 37.6), new THREE.MeshStandardMaterial({ map: T.sand, roughness: 1 }), G, 0, 0, 1.5 + 18.8); sand.rotation.x = -Math.PI / 2; sand.castShadow = false;
  T.sand.repeat.set(60, 10);
  const beach = mk(new THREE.PlaneGeometry(240, 10), sm(0xe6cf98, { roughness: 1 }), G, 0, 0.0, 39.1 + 5); beach.rotation.x = -Math.PI / 2; beach.castShadow = false;
  const sea = mk(new THREE.PlaneGeometry(600, 300), new THREE.MeshStandardMaterial({ map: T.sea, roughness: 0.25, metalness: 0.1, color: 0xffffff }), G, 0, 0.12, 44 + 150); sea.rotation.x = -Math.PI / 2; sea.castShadow = false; P.sea = sea;
  // far hills behind the city
  for (const [x, z, rr, h, c] of [[-60, -80, 40, 14, 0x9aa060], [50, -90, 45, 18, 0x8a9a58], [0, -110, 60, 22, 0xa0a468], [-90, -40, 30, 10, 0x9aa060], [90, -45, 32, 12, 0x8a9a58]]) { const m = mk(new THREE.SphereGeometry(rr, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), sm(c, { roughness: 1 }), G, x, -0.3, z); m.scale.y = h / rr; m.castShadow = false; }
  // olive trees + bushes + rocks on the plain
  const olive = (x, z, s) => { const t = new THREE.Group(); t.position.set(x, 0, z); G.add(t); const tr = cyl(t, 0.14 * s, 0.24 * s, 1.6 * s, sm(0x6a5a44), 0, 0.8 * s, 0, 8); tr.rotation.z = 0.15;
    for (let i = 0; i < 5; i++) { const b = mk(new THREE.IcosahedronGeometry((0.75 - i * 0.05) * s, 2), sm([0x7a8a4a, 0x6a7a44, 0x8a9a5a][i % 3], { roughness: 0.9 }), t, (hash(i + x) - 0.5) * 1.4 * s, (1.8 + hash(i * 3 + z) * 0.6) * s, (hash(i * 5 + z) - 0.5) * 1.4 * s); b.scale.y = 0.7; } };
  for (const [x, z, s] of [[-14, 9, 1.4], [-19, 16, 1.6], [16, 7, 1.3], [21, 15, 1.7], [-28, 6, 1.5], [30, 9, 1.4], [-9, 22, 1.2], [26, 24, 1.3], [-24, 27, 1.5]]) olive(x, z, s);
  for (let i = 0; i < 26; i++) { const x = (hash(i * 3) - 0.5) * 70, z = 4 + hash(i * 7) * 30; if (Math.abs(x) < 9 && z < 20) continue; const s = mk(new THREE.DodecahedronGeometry(0.2 + hash(i) * 0.4, 0), sm(0xb8a88a, { flatShading: true }), G, x, 0.1, z); s.scale.y = 0.6; }
  // Greek camp near the beach: tents (the commander's tent is big and striped)
  P.tents = [];
  const tent = (x, z, s, c1, c2) => { const tx = canvasTex(512, 128, (g, w, h) => { for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? c1 : c2; g.fillRect(i * w / 10, 0, w / 10 + 1, h); } });
    const t = new THREE.Group(); t.position.set(x, 0, z); G.add(t); const tm = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.85 });
    mk(new THREE.CylinderGeometry(1.5 * s, 1.5 * s, 1.4 * s, 24), tm, t, 0, 0.7 * s, 0); mk(new THREE.ConeGeometry(1.8 * s, 1.6 * s, 24), tm, t, 0, 2.2 * s, 0);
    const door = mk(new THREE.PlaneGeometry(0.8 * s, 1.2 * s), sm(0x2a1a10), t, 0, 0.6 * s, 1.505 * s); door.castShadow = false; t.rotation.y = Math.PI; P.tents.push(t); return t; };
  P.cmdTent = tent(12, 21, 1.5, '#c8302a', '#f2e6c8');
  tent(18, 25, 1.1, '#f2e6c8', '#d8c090'); tent(6, 27, 1.0, '#f2e6c8', '#d8c090'); tent(-10, 26, 1.1, '#c8302a', '#f2e6c8'); tent(-16, 24, 1.0, '#f2e6c8', '#d8c090'); tent(24, 30, 1.0, '#c8302a', '#f2e6c8');
  // ships (bow toward -z, i.e. toward the shore; they sail away to +z)
  P.ships = [];
  for (const [x, z, c] of [[-10, 52, '#c8302a'], [4, 56, '#2a2a2a'], [17, 50, '#c8302a'], [-24, 58, '#2a2a2a']]) { const s = makeShip(c); s.position.set(x, 0, z); G.add(s); P.ships.push(s); }
  shadowAll(G); sand.castShadow = beach.castShadow = sea.castShadow = false;
  return G;
}
export function makeShip(col) {
  const g = new THREE.Group(); const hullM = new THREE.MeshStandardMaterial({ map: T.plankDark, roughness: 0.8 }); const stripe = sm(col);
  const hull = mk(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), hullM, g, 0, 1.05, 0); hull.scale.set(1.6, 1.1, 6.0);
  const deck = mk(new THREE.CircleGeometry(1, 28), sm(0xa87a48), g, 0, 1.02, 0); deck.rotation.x = -Math.PI / 2; deck.scale.set(1.52, 5.8, 1);
  const rim = mk(new THREE.TorusGeometry(1, 0.08, 6, 40), stripe, g, 0, 1.06, 0); rim.rotation.x = Math.PI / 2; rim.scale.set(1.6, 6.0, 1);
  const prow = mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0, 1.0, -5.6), V3(0, 1.8, -6.3), V3(0, 3.0, -6.2), V3(0, 3.4, -5.7)]), 16, 0.16, 8), hullM, g);
  const stern = mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0, 1.0, 5.6), V3(0, 1.9, 6.2), V3(0, 2.8, 5.9), V3(0, 3.0, 5.3)]), 16, 0.16, 8), hullM, g);
  for (const s of [-1, 1]) { const eye = mk(new THREE.CircleGeometry(0.22, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }), g, s * 0.62, 0.95, -4.6); eye.rotation.y = s * Math.PI / 2 - s * 0.35; const pu = mk(new THREE.CircleGeometry(0.1, 12), new THREE.MeshBasicMaterial({ color: 0x111111 }), eye, 0, 0, 0.01); eye.castShadow = pu.castShadow = false; }
  cyl(g, 0.09, 0.11, 7, sm(0x6a4424), 0, 4.5, 0.4, 10);
  const sailT = canvasTex(256, 256, (c, w, h) => { for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? col : '#f4ead2'; c.fillRect(0, i * h / 6, w, h / 6 + 1); } });
  const sg = new THREE.PlaneGeometry(4.2, 3.6, 8, 6); { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, (1 - (x / 2.1) ** 2) * 0.5 * (0.6 + 0.4 * (1 - (y / 1.8) ** 2))); } sg.computeVertexNormals(); }
  const sail = mk(sg, new THREE.MeshStandardMaterial({ map: sailT, side: THREE.DoubleSide, roughness: 0.8 }), g, 0, 5.4, 0.55); sail.rotation.y = Math.PI;
  mk(new THREE.CylinderGeometry(0.06, 0.06, 4.6, 8), sm(0x6a4424), g, 0, 7.25, 0.45).rotation.z = Math.PI / 2;
  // oars
  const oarG = new THREE.CylinderGeometry(0.035, 0.035, 2.6, 5); const om = sm(0x8a6a40); const oars = new THREE.InstancedMesh(oarG, om, 16); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  let k = 0; for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { q.setFromEuler(new THREE.Euler(0, 0, s * 1.0)); m4.compose(V3(s * 2.0, 0.55, -3.5 + i * 1.0), q, V3(1, 1, 1)); oars.setMatrixAt(k++, m4); } g.add(oars); g.userData.oars = oars;
  g.userData.deckY = 1.02; return shadowAll(g);
}

// ================= props =================
export function makeGreekHelm(crest = 0xd8302a, bronze = 0xc8903a) { const g = new THREE.Group(); const M = metal(bronze, 0.32);
  const dome = mk(new THREE.SphereGeometry(0.35, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), M, g, 0, 0.34, -0.01); dome.scale.set(1.0, 1.0, 1.02);
  const back = mk(new THREE.CylinderGeometry(0.36, 0.4, 0.22, 28, 1, true, Math.PI * 0.55, Math.PI * 0.9), M, g, 0, 0.27, -0.01); back.material = M; back.material.side = THREE.DoubleSide;
  const cr = mk(new THREE.TorusGeometry(0.36, 0.075, 10, 24, Math.PI), sm(crest, { roughness: 0.9 }), g, 0, 0.46, -0.02); cr.rotation.y = Math.PI / 2; cr.scale.set(1, 1.1, 1.6);
  const brim = mk(new THREE.TorusGeometry(0.345, 0.025, 6, 32), M, g, 0, 0.36, -0.01); brim.rotation.x = Math.PI / 2;
  return g; }
export function makeRoundShield(c1 = '#c8302a', c2 = '#2a1a10', sym = 'Λ') { const g = new THREE.Group();
  const tex = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#c8903a'; c.fillRect(0, 0, w, h); c.fillStyle = c1; c.beginPath(); c.arc(w / 2, h / 2, w * 0.4, 0, 7); c.fill(); c.fillStyle = c2; c.font = '800 130px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sym, w / 2, h / 2 + 8); });
  const disc = mk(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 32), [metal(0xc8903a, 0.35), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }), metal(0xc8903a, 0.35)], g); disc.rotation.x = Math.PI / 2;
  const rim = mk(new THREE.TorusGeometry(0.42, 0.035, 8, 36), metal(0xd8a048, 0.3), g, 0, 0, 0.0); return g; }
export function makeSpear(len = 2.4) { const g = new THREE.Group(); mk(new THREE.CylinderGeometry(0.022, 0.022, len, 8), sm(0x7a5030), g, 0, len / 2 - 0.4, 0); mk(new THREE.ConeGeometry(0.05, 0.28, 8), metal(0xc8b8a0, 0.3), g, 0, len - 0.4 + 0.14, 0); return shadowAll(g); }
export function makeTorch() { const g = new THREE.Group(); mk(new THREE.CylinderGeometry(0.03, 0.035, 0.7, 8), sm(0x5a3a20), g, 0, 0.2, 0); mk(new THREE.CylinderGeometry(0.06, 0.045, 0.12, 10), sm(0x3a2a1a), g, 0, 0.58, 0);
  const fl = mk(new THREE.ConeGeometry(0.09, 0.32, 10), new THREE.MeshBasicMaterial({ color: 0xffa030, toneMapped: false }), g, 0, 0.78, 0); fl.castShadow = false; g.userData.flame = fl; return g; }
export function makeLadder(len = 10) { const g = new THREE.Group(); const W = new THREE.MeshStandardMaterial({ map: T.plank, roughness: 0.8 }); for (const x of [-0.35, 0.35]) box(g, 0.1, len, 0.12, W, x, len / 2, 0);
  for (let y = 0.4; y < len; y += 0.45) box(g, 0.62, 0.06, 0.08, W, 0, y, 0); return shadowAll(g); }
export function makeRam() { const g = new THREE.Group(); const L = mk(new THREE.CylinderGeometry(0.22, 0.25, 3.6, 16), new THREE.MeshStandardMaterial({ map: T.plankDark, roughness: 0.85 }), g); L.rotation.x = Math.PI / 2;
  const head = mk(new THREE.SphereGeometry(0.3, 16, 12), metal(0x6a6a70, 0.4), g, 0, 0, -1.85); head.scale.set(1, 1, 0.7); for (const z of [-1.2, 0, 1.2]) mk(new THREE.TorusGeometry(0.25, 0.03, 6, 16), metal(0x3a3632, 0.5), g, 0, 0, z); return shadowAll(g); }
export function makeAmphora(col = 0xc0643a) { const g = new THREE.Group(); const pts = [[0.0, 0], [0.1, 0.02], [0.2, 0.15], [0.26, 0.4], [0.22, 0.62], [0.1, 0.78], [0.08, 0.9], [0.11, 0.95]].map(([r, y]) => new THREE.Vector2(r, y));
  const tex = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#' + new THREE.Color(col).getHexString(); c.fillRect(0, 0, w, h); c.fillStyle = '#1a1010'; c.fillRect(0, h * 0.38, w, 10); c.fillRect(0, h * 0.62, w, 10); for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(i * 32 + 4, h * 0.6); c.lineTo(i * 32 + 16, h * 0.42); c.lineTo(i * 32 + 28, h * 0.6); c.fill(); } }, [1, 1]);
  mk(new THREE.LatheGeometry(pts, 24), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, side: THREE.DoubleSide }), g);
  for (const s of [-1, 1]) mk(new THREE.TorusGeometry(0.09, 0.022, 6, 12, Math.PI), sm(col), g, s * 0.13, 0.78, 0).rotation.z = s * Math.PI / 2;
  return shadowAll(g); }
export function makeStool() { const g = new THREE.Group(); const W = new THREE.MeshStandardMaterial({ map: T.plank, roughness: 0.8 }); box(g, 0.5, 0.07, 0.5, W, 0, 0.47, 0, 0.02); for (const [x, z] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) box(g, 0.06, 0.44, 0.06, W, x, 0.22, z); return shadowAll(g); }
export function makeNightcap() { const g = new THREE.Group(); const tex = canvasTex(256, 256, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#3a6ad8' : '#f4f0e6'; c.fillRect(0, i * h / 8, w, h / 8 + 1); } });
  const cm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
  const pts = []; for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push(V3(0, u * 0.62, 0).add(V3(0, 0, -Math.pow(u, 2) * 0.42))); }
  const curve = new THREE.CatmullRomCurve3(pts); const N = 24, geo = new THREE.TubeGeometry(curve, N, 1, 20, false); const p = geo.attributes.position; const tmp = new THREE.Vector3();
  // taper the tube radius from 0.3 to 0.03
  for (let i = 0; i <= N; i++) { const u = i / N; const c = curve.getPointAt(u); const rad = lerp(0.3, 0.03, Math.pow(u, 0.8)); for (let j = 0; j <= 20; j++) { const k = i * 21 + j; tmp.fromBufferAttribute(p, k).sub(c).multiplyScalar(rad).add(c); p.setXYZ(k, tmp.x, tmp.y, tmp.z); } } geo.computeVertexNormals();
  mk(geo, cm, g, 0, 0.46, 0); mk(new THREE.TorusGeometry(0.29, 0.06, 10, 28), sm(0xf4f0e6, { roughness: 0.9 }), g, 0, 0.47, 0).rotation.x = Math.PI / 2;
  const pom = mk(new THREE.SphereGeometry(0.09, 14, 10), sm(0xf4f0e6, { roughness: 0.95 }), g); pom.position.copy(curve.getPointAt(1)).add(V3(0, 0.46, 0));
  return g; }
