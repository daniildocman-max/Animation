// Models for «Супер Граната СССР»: grey enemy tank (no emblems), hand grenade, plastic-explosive putty, supergrenade assembly,
// ammo crates (stencil «ПОДПИШИСЬ»), sandbags, field gun, trench planks, trees.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, hash, canvasTex, starShape } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ---------- red star (uniform / helmet) ----------
export function makeStar(r = 0.07, col = 0xd82a2a) {
  const g = new THREE.ExtrudeGeometry(starShape(r, r * 0.42), { depth: r * 0.22, bevelEnabled: true, bevelThickness: r * 0.08, bevelSize: r * 0.06, bevelSegments: 2 });
  g.translate(0, 0, -r * 0.1); return new THREE.Mesh(g, sm(col, { roughness: 0.45 }));
}

// ---------- TANK (front = +x, ground y = 0) ----------
const stripesTex = (dark = '#3a3a3c', light = '#5a5a5e') => canvasTex(256, 64, (g, w, h) => { g.fillStyle = dark; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { g.fillStyle = light; g.fillRect(i * 16 + 2, 4, 10, h - 8); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(i * 16 + 12, 0, 3, h); } });
export function makeTank({ heavy = false, seed = 1 } = {}) {
  const T = new THREE.Group(); const U = { mats: [], wheels: [], trackTex: [] };
  const base = heavy ? 0x6f757c : 0x80868c;
  const mk = (c, r = 0.55, mtl = 0.25) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mtl }); U.mats.push({ m, c: new THREE.Color(c) }); return m; };
  const hullM = mk(base), darkM = mk(0x3c3e42, 0.7, 0.2), wheelM = mk(0x5c6066), rubberM = mk(0x2a2a2c, 0.9, 0), toolM = mk(0x6a4a2a, 0.8, 0);
  const L = heavy ? 4.6 : 4.2, HW = heavy ? 0.95 : 0.85; // half width of the upper hull
  // tracks: rounded blocks with scrolling link texture + road wheels outside
  for (const s of [-1, 1]) {
    const tt = stripesTex(); tt.wrapS = THREE.RepeatWrapping; tt.repeat.set(L * 1.6, 1); U.trackTex.push(tt);
    const trM = new THREE.MeshStandardMaterial({ map: tt, roughness: 0.85, metalness: 0.2 }); U.mats.push({ m: trM, c: new THREE.Color(0xffffff) });
    const tr = new THREE.Mesh(new RoundedBoxGeometry(L - 0.1, 0.74, 0.46, 4, 0.3), trM); tr.position.set(0, 0.38, s * (HW + 0.13)); T.add(tr);
    const n = heavy ? 6 : 5;
    for (let i = 0; i < n; i++) { const x = -L / 2 + 0.55 + i * (L - 1.1) / (n - 1); const w = new THREE.Group(); w.position.set(x, 0.32, s * (HW + 0.37)); T.add(w);
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.08, 28), wheelM); d.rotation.x = Math.PI / 2; w.add(d);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 14), darkM); hub.rotation.x = Math.PI / 2; hub.position.z = s * 0.03; w.add(hub);
      for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), darkM); b.position.set(Math.cos(k) * 0.15, Math.sin(k) * 0.15, s * 0.045); w.add(b); }
      U.wheels.push(w); }
    for (const x of [L / 2 - 0.18, -L / 2 + 0.18]) { const w = new THREE.Group(); w.position.set(x, 0.5, s * (HW + 0.37)); T.add(w); const d = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 20), darkM); d.rotation.x = Math.PI / 2; w.add(d); U.wheels.push(w); }
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 12), darkM); r.rotation.x = Math.PI / 2; r.position.set(-L / 2 + 0.9 + i * (L - 1.8) / 2, 0.74, s * (HW + 0.33)); T.add(r); }
    // fender
    const f = new THREE.Mesh(RB(L + 0.15, 0.05, 0.56, 0.02), hullM); f.position.set(0, 0.8, s * (HW + 0.18)); T.add(f);
    if (heavy) { const sk = new THREE.Mesh(RB(L - 0.3, 0.55, 0.05, 0.02), hullM); sk.position.set(0, 0.52, s * (HW + 0.5)); T.add(sk); } // side armour skirts
  }
  // hull: side profile extruded across
  { const sh = new THREE.Shape(); const p = [[-L / 2, 0.5], [L / 2 - 0.05, 0.5], [L / 2 + 0.15, 0.82], [L / 2 - 0.45, 1.32], [-L / 2 + 0.1, 1.32], [-L / 2 - 0.05, 1.05]];
    sh.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) sh.lineTo(p[i][0], p[i][1]); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: HW * 2 - 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3 }); g.translate(0, 0, -(HW * 2 - 0.08) / 2);
    T.add(new THREE.Mesh(g, hullM));
    // driver visor + MG ball, hatches, exhausts, tools, spare links
    box(T, 0.08, 0.1, 0.36, darkM, L / 2 - 0.36, 1.18, 0.35, 0.02).rotation.z = 0.9;
    const mg = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), hullM); mg.position.set(L / 2 - 0.2, 1.08, -0.4); T.add(mg); cyl(T, 0.022, 0.022, 0.3, darkM, L / 2 - 0.05, 1.12, -0.4, 10).rotation.z = Math.PI / 2 + 0.6;
    for (const s of [-1, 1]) { const h = cyl(T, 0.2, 0.2, 0.04, hullM, L / 2 - 0.85, 1.34, s * 0.45, 20); }
    for (const s of [-1, 1]) { const e = cyl(T, 0.09, 0.09, 0.42, darkM, -L / 2 - 0.12, 0.95, s * 0.5, 14); e.rotation.z = Math.PI / 2; }
    for (let i = 0; i < 4; i++) box(T, 0.36, 0.05, 0.2, darkM, -L / 2 + 0.9 + (i % 2) * 0.45, 1.34, (i < 2 ? -1 : 1) * 0.42, 0.015);
    for (let i = 0; i < 4; i++) { const l = box(T, 0.06, 0.03, 0.42, darkM, L / 2 - 0.05 - i * 0.05, 0.75 + i * 0.075, 0, 0.01); l.rotation.z = 1.0; }
    const sp = box(T, 1.1, 0.04, 0.08, toolM, 0.2, 0.84, HW + 0.12, 0.015); const sb = box(T, 0.22, 0.03, 0.14, metal(0x7a7e82), 0.85, 0.84, HW + 0.12, 0.01);
    for (let i = 0; i < 2; i++) { const j = cyl(T, 0.12, 0.12, 0.34, hullM, -0.6 + i * 0.5, 0.95, -(HW + 0.18), 14); j.rotation.z = Math.PI / 2; }
  }
  // turret (yaw) + gun (pitch)
  const tur = new THREE.Group(); tur.position.set(heavy ? -0.1 : -0.25, 1.32, 0); T.add(tur); U.turret = tur; U.turretHome = tur.position.clone();
  { const tw = heavy ? 1.95 : 1.7, td = heavy ? 1.75 : 1.5, th = heavy ? 0.72 : 0.6;
    const sh = new THREE.Shape(); const p = [[-tw / 2, 0], [tw / 2, 0], [tw / 2 - 0.12, th], [-tw / 2 + 0.05, th], [-tw / 2 - 0.08, th * 0.4]];
    sh.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) sh.lineTo(p[i][0], p[i][1]); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: td - 0.1, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3 }); g.translate(0, 0, -(td - 0.1) / 2);
    const tm = new THREE.Mesh(g, hullM); tur.add(tm);
    const cup = cyl(tur, 0.24, 0.26, 0.26, hullM, -tw / 2 + 0.45, th + 0.13, 0.3, 24); cyl(tur, 0.25, 0.25, 0.04, darkM, -tw / 2 + 0.45, th + 0.27, 0.3, 24);
    for (const s of [-1, 1]) box(tur, 0.5, 0.04, 0.3, hullM, 0.05, th + 0.02, -0.3 + s * 0.0, 0.015);
    box(tur, 0.6, 0.3, 0.06, hullM, -0.1, th * 0.5, td / 2 + 0.02, 0.02); // side hatch
    const ant = cyl(tur, 0.008, 0.008, 1.6, darkM, -tw / 2 + 0.15, th + 0.8, -0.55, 6); ant.rotation.x = -0.08;
    const box2 = box(tur, 0.6, 0.38, td * 0.8, hullM, -tw / 2 - 0.28, th * 0.48, 0, 0.04); // rear stowage bin
    const gun = new THREE.Group(); gun.position.set(tw / 2 - 0.02, th * 0.48, 0); tur.add(gun); U.gun = gun;
    box(gun, 0.26, 0.42, 0.62, hullM, 0.08, 0, 0, 0.06);
    const GL = heavy ? 3.4 : 2.5, gr = heavy ? 0.085 : 0.07;
    const br = cyl(gun, gr, gr * 1.15, GL, hullM, 0.2 + GL / 2, 0, 0, 18); br.rotation.z = Math.PI / 2;
    const mb = cyl(gun, gr * 1.6, gr * 1.6, 0.3, darkM, 0.2 + GL + 0.1, 0, 0, 18); mb.rotation.z = Math.PI / 2;
    U.muzzle = V3(0.2 + GL + 0.3, 0, 0); U.top = th + 0.3; }
  T.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  if (heavy) T.scale.setScalar(1.22);
  T.userData = U; return T;
}
// drive: dist travelled (m) → scroll tracks + spin wheels; burn 0..1 → charred
export function tankUpdate(T, dist, burn) {
  const U = T.userData; for (const tt of U.trackTex) tt.offset.x = -dist * 0.4;
  for (const w of U.wheels) w.rotation.z = -dist / 0.25;
  const ch = new THREE.Color(0x26231f);
  for (const { m, c } of U.mats) { m.color.copy(c).lerp(ch, burn * 0.82); }
}

// ---------- HAND GRENADE (lemon-shaped, segmented body + fuse + lever + pin ring) ----------
const grenTex = () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#5d6e34'; g.fillRect(0, 0, w, h); const r = rng(3);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { const x = i * 32, y = j * 42 + 4; const gr = g.createLinearGradient(x, y, x + 28, y + 36); gr.addColorStop(0, '#7a8c48'); gr.addColorStop(1, '#4a5a28'); g.fillStyle = gr; g.beginPath(); g.roundRect(x + 3, y + 3, 26, 34, 8); g.fill(); }
  for (let i = 0; i < 600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.1)'; g.fillRect(r() * w, r() * h, 2, 2); } });
const grenBump = () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#202020'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { g.fillStyle = '#d0d0d0'; g.beginPath(); g.roundRect(i * 32 + 4, j * 42 + 8, 24, 32, 9); g.fill(); } }, [1, 1], false);
let GT = null;
export function makeGrenade() {
  if (!GT) GT = { map: grenTex(), bump: grenBump() };
  const G = new THREE.Group();
  const bodyM = new THREE.MeshStandardMaterial({ map: GT.map, bumpMap: GT.bump, bumpScale: 3, roughness: 0.6, metalness: 0.1 });
  const bg = new THREE.SphereGeometry(0.06, 32, 24); bg.scale(1, 1.3, 1); const body = new THREE.Mesh(bg, bodyM); G.add(body);
  const fm = metal(0x9a9ea2, 0.4);
  cyl(G, 0.022, 0.026, 0.05, fm, 0, 0.09, 0, 16); cyl(G, 0.018, 0.018, 0.02, fm, 0, 0.122, 0, 16);
  const lev = box(G, 0.016, 0.13, 0.03, fm, 0.05, 0.06, 0, 0.006); lev.rotation.z = -0.32; // spoon along the side
  box(G, 0.04, 0.012, 0.03, fm, 0.025, 0.125, 0, 0.004);
  const ring = new THREE.Group(); ring.position.set(-0.03, 0.1, 0.0); G.add(ring);
  const rg = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0045, 8, 24), metal(0xc8c8c8, 0.3)); rg.position.set(-0.025, 0, 0); rg.rotation.y = Math.PI / 2; ring.add(rg);
  cyl(ring, 0.003, 0.003, 0.04, metal(0xc8c8c8, 0.3), 0.0, 0, 0, 6).rotation.z = Math.PI / 2;
  G.userData = { ring, body }; shadowAll(G); return G;
}

// ---------- PLASTIC EXPLOSIVE (putty) ----------
export const puttyBump = () => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(19);
  for (let i = 0; i < 30; i++) { const x = r() * w, y = r() * h, rad = 20 + r() * 50; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.6)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  for (let i = 0; i < 14; i++) { const x = r() * w, y = r() * h; g.save(); g.translate(x, y); g.rotate(r() * 3); for (let k = 1; k < 12; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.4)' : 'rgba(200,200,200,0.25)'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, k * 4, k * 3, 0, 0, 7); g.stroke(); } g.restore(); } }, [1, 1], false);
function lumpy(r, seed, seg = 40) { const g = new THREE.SphereGeometry(r, seg, Math.floor(seg * 0.75)); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = V3(p.getX(i), p.getY(i), p.getZ(i)); const n = v.clone().normalize(); const d = Math.sin(n.x * 6 + seed) * Math.sin(n.y * 5 + seed * 2) * Math.sin(n.z * 7 + seed * 3) * 0.12 + Math.sin(n.x * 15 + n.y * 11) * 0.03; v.addScaledVector(n, d * r); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g; }
export function makePutty(color = 0xe4cf98) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.55, bumpMap: puttyBump(), bumpScale: 4 });
  const lump = new THREE.Mesh(lumpy(0.1, 2), m); lump.scale.set(1.25, 0.95, 1.1); lump.castShadow = true; lump.receiveShadow = true; return lump;
}
export function makePuttyBlock() { // wrapped block before use
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0xe4cf98, roughness: 0.6, bumpMap: puttyBump(), bumpScale: 3 });
  const b = new THREE.Mesh(RB(0.16, 0.07, 0.11, 0.02), m); g.add(b);
  const paper = new THREE.Mesh(RB(0.09, 0.075, 0.115, 0.01), sm(0xb8a070, { roughness: 0.9 })); paper.position.x = 0.04; g.add(paper);
  shadowAll(g); return g;
}

// ---------- AMMO CRATE ----------
export function makeCrate(w, h, d, label, seed = 1, lid = false) {
  const g = new THREE.Group(); const r = rng(seed + 3);
  const tex = canvasTex(512, 384, (c, W, H) => { c.fillStyle = '#5e6a36'; c.fillRect(0, 0, W, H); for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#56622f' : '#65723b'; c.fillRect(0, i * H / 5, W, H / 5 - 3); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, (i + 1) * H / 5 - 4, W, 4); }
    for (let i = 0; i < 200; i++) { c.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.08)'; c.fillRect(r() * W, r() * H, 2 + r() * 8, 1 + r() * 2); }
    c.fillStyle = '#3a4220'; c.fillRect(0, 0, 26, H); c.fillRect(W - 26, 0, 26, H);
    if (label) { c.save(); c.translate(W / 2, H / 2); c.rotate(-0.03); c.font = `800 ${label.length > 7 ? 64 : 84}px Mont`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(240,235,215,0.92)'; c.fillText(label, 0, 6); c.restore(); } });
  const plain = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#5e6a36'; c.fillRect(0, 0, W, H); for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, (i + 1) * H / 4 - 4, W, 4); } });
  const mF = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }), mP = new THREE.MeshStandardMaterial({ map: plain, roughness: 0.85 });
  const b = new THREE.Mesh(RB(w, h, d, 0.02), [mP, mP, mP, mP, mF, mP]); b.position.y = h / 2; g.add(b);
  const hm = metal(0x6a6a60, 0.5); for (const s of [-1, 1]) box(g, 0.03, 0.05, 0.12, hm, s * (w / 2 + 0.01), h * 0.65, 0, 0.01);
  shadowAll(g); return g;
}

// ---------- SANDBAG ----------
const bagTex = () => canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#b49a68'; g.fillRect(0, 0, w, h); const r = rng(6); for (let i = 0; i < 1500; i++) { g.fillStyle = r() > 0.5 ? 'rgba(90,70,40,0.25)' : 'rgba(255,240,200,0.2)'; g.fillRect(r() * w, r() * h, 2, 1); } for (let x = 0; x < w; x += 4) { g.fillStyle = 'rgba(80,60,30,0.12)'; g.fillRect(x, 0, 1, h); } });
let BT = null;
export function makeSandbag(seed) { if (!BT) BT = sm(0xffffff, { map: bagTex(), roughness: 0.95 });
  const g = new THREE.SphereGeometry(0.2, 18, 12); g.scale(1.45, 0.55, 0.9); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { p.setY(i, p.getY(i) * (Math.abs(p.getY(i)) > 0.08 ? 0.85 : 1) + Math.sin(p.getX(i) * 20 + seed) * 0.006); } g.computeVertexNormals();
  const m = new THREE.Mesh(g, BT); m.castShadow = true; m.receiveShadow = true; return m; }

// ---------- FIELD GUN (barrel along +z) ----------
export function makeCannon() {
  const C = new THREE.Group(); const gM = sm(0x4e6a34, { roughness: 0.6 }), dM = sm(0x2a2a26), wM = sm(0x3a3a32);
  for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(s * 0.62, 0.38, 0); C.add(w); const t = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.07, 10, 28), dM); t.rotation.y = Math.PI / 2; w.add(t);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 24), wM); d.rotation.z = Math.PI / 2; w.add(d); for (let k = 0; k < 8; k++) { const sp = box(w, 0.04, 0.5, 0.04, gM, 0, 0, 0); sp.rotation.x = k * Math.PI / 8; } }
  cyl(C, 0.05, 0.05, 1.32, gM, 0, 0.38, 0, 12).rotation.z = Math.PI / 2;
  const shield = new THREE.Mesh(RB(1.25, 0.95, 0.04, 0.02), gM); shield.position.set(0, 0.82, 0.25); shield.rotation.x = -0.12; C.add(shield);
  const cut = new THREE.Mesh(RB(0.3, 0.3, 0.05, 0.02), dM); cut.position.set(0, 0.85, 0.27); C.add(cut);
  for (const s of [-1, 1]) { const tr = box(C, 0.08, 0.08, 1.7, gM, s * 0.25, 0.32, -0.85, 0.02); tr.rotation.y = s * 0.12; tr.rotation.x = -0.12; box(C, 0.1, 0.05, 0.22, dM, s * 0.35, 0.08, -1.62, 0.02); }
  const rec = new THREE.Group(); rec.position.set(0, 0.85, 0.1); C.add(rec); C.userData.recoil = rec;
  box(rec, 0.22, 0.2, 0.6, gM, 0, 0, -0.05, 0.03); const br = cyl(rec, 0.055, 0.06, 1.65, gM, 0, 0, 1.05, 16); br.rotation.x = Math.PI / 2; const mz = cyl(rec, 0.075, 0.075, 0.12, dM, 0, 0, 1.86, 16); mz.rotation.x = Math.PI / 2;
  C.userData.muzzle = V3(0, 0, 1.95);
  shadowAll(C); return C;
}

// ---------- tree, bush ----------
export function makeTree(h, seed) { const g = new THREE.Group(); const r = rng(seed); const tr = cyl(g, 0.09, 0.14, h * 0.55, sm(0xece4d6, { roughness: 0.8 }), 0, h * 0.27, 0, 10);
  for (let i = 0; i < 6; i++) box(g, 0.08, 0.025, 0.02, sm(0x2a2a2a), 0, h * (0.08 + i * 0.07), 0.12 + 0.0, 0).rotation.z = (r() - 0.5) * 0.4;
  const cm = sm(new THREE.Color(0x5f9a3e).offsetHSL(0, 0, (r() - 0.5) * 0.08), { flatShading: true, roughness: 0.8 });
  for (let k = 0; k < 5; k++) { const s = h * (0.17 + r() * 0.08); const c = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), cm); c.position.set((r() - 0.5) * h * 0.3, h * (0.6 + r() * 0.3), (r() - 0.5) * h * 0.25); g.add(c); }
  shadowAll(g); return g; }

// ---------- STICK GRENADE (wooden handle, metal collar on top, screw cap at the bottom) — origin = middle of the handle ----------
export const STICK = { half: 0.17, head: 0.1, ballY: 0.355, ballR: 0.1 };
export function makeStick() {
  const g = new THREE.Group();
  const wood = canvasTex(64, 256, (c, w, h) => { c.fillStyle = '#c8873e'; c.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 40; i++) { c.strokeStyle = r() > 0.5 ? 'rgba(90,50,20,0.35)' : 'rgba(200,150,90,0.25)'; c.lineWidth = 1 + r() * 2; c.beginPath(); const x = r() * w; c.moveTo(x, 0); c.bezierCurveTo(x + 6, h * 0.3, x - 6, h * 0.6, x + 3, h); c.stroke(); } c.fillStyle = 'rgba(40,20,10,0.5)'; c.font = '800 20px Mont'; c.save(); c.translate(w / 2, h / 2); c.rotate(Math.PI / 2); c.textAlign = 'center'; c.fillText('1943', 0, 6); c.restore(); });
  const wM = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.75 }); const mM = metal(0x55585a, 0.45), dM = metal(0x3a3c3e, 0.5);
  cyl(g, 0.024, 0.026, STICK.half * 2, wM, 0, 0, 0, 20);
  cyl(g, 0.026, 0.03, 0.02, dM, 0, STICK.half - 0.008, 0, 20);
  // metal head (field-grey can with stencil text), slightly rounded rims
  const headT = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#5e6658'; c.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 300; i++) { c.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.06)'; c.fillRect(r() * w, r() * h, 2, 2); }
    c.fillStyle = 'rgba(235,230,215,0.85)'; c.font = '800 17px Mont'; c.textAlign = 'center'; ['ВНИМАНИЕ!', 'ЗАРЯД', '1943'].forEach((l, i) => c.fillText(l, w * 0.3, 40 + i * 26)); });
  const hM = new THREE.MeshStandardMaterial({ map: headT, roughness: 0.55, metalness: 0.35 });
  const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, STICK.head - 0.016, 28), hM); hd.position.y = STICK.half + STICK.head / 2; g.add(hd);
  for (const y of [STICK.half + 0.008, STICK.half + STICK.head - 0.008]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.008, 8, 28), hM); rim.rotation.x = Math.PI / 2; rim.position.y = y; g.add(rim); const cap = cyl(g, 0.038, 0.038, 0.016, hM, 0, y, 0, 28); }
  cyl(g, 0.03, 0.03, 0.012, dM, 0, STICK.half + 0.002, 0, 20);
  cyl(g, 0.029, 0.029, 0.04, mM, 0, -STICK.half - 0.01, 0, 20); for (let i = 0; i < 3; i++) cyl(g, 0.031, 0.031, 0.005, dM, 0, -STICK.half - 0.022 + i * 0.012, 0, 20);
  const clip = box(g, 0.006, 0.09, 0.018, dM, 0.027, STICK.half - 0.07, 0, 0.002); // belt clip
  box(g, 0.012, 0.012, 0.018, dM, 0.022, STICK.half - 0.025, 0, 0.002);
  shadowAll(g); return g;
}
export function makePull() { // yellow pull ring on a short cord (hangs from the bottom cap)
  const g = new THREE.Group(); const y = sm(0xf2c82a, { roughness: 0.5 });
  const r = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0045, 8, 24), y); r.position.y = -0.045; g.add(r);
  cyl(g, 0.0025, 0.0025, 0.03, y, 0, -0.012, 0, 6); shadowAll(g); return g;
}
