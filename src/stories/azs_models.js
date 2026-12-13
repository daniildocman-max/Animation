// Models for «АЗС в огороде»: greenhouse, hand pump, still (перегонный аппарат), canister, mangal with skewers,
// fuel nozzle, oak with a hollow, sign boards, money bills, potato bushes, binoculars, folder.
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
import { squareTrunkWithHole, makeBlockyCrown, block, roundRectPath } from '../blocky.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ---- greenhouse (arched polycarbonate) centered at origin, x in [-W/2, W/2], z in [-D/2, D/2] ----
export function makeGreenhouse(W = 3.0, D = 2.5, wall = 1.0) {
  const g = new THREE.Group(); const R = W / 2; const frameM = metal(0xe8ecef, 0.4);
  const panelM = new THREE.MeshStandardMaterial({ color: 0xe6f6ff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
  const parts = []; // {obj, k: build order 0..1}
  const nA = 5;
  for (let i = 0; i < nA; i++) {
    const z = -D / 2 + i * D / (nA - 1); const fr = new THREE.Group(); fr.position.z = z; g.add(fr);
    for (const s of [-1, 1]) cyl(fr, 0.03, 0.03, wall, frameM, s * R, wall / 2, 0, 8);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(R, 0.03, 6, 28, Math.PI), frameM); arc.position.y = wall; fr.add(arc);
    parts.push({ obj: fr, k: i / nA * 0.5 });
  }
  // ridge + side rails
  const rails = new THREE.Group(); g.add(rails);
  for (const a of [0.0, 0.5, 1.0, 1.57, 2.14, 2.64, Math.PI]) { const r = cyl(rails, 0.02, 0.02, D, frameM, Math.cos(a) * R, wall + Math.sin(a) * R, 0, 6); r.rotation.x = Math.PI / 2; }
  parts.push({ obj: rails, k: 0.5 });
  // panels: roof (half cylinder), side walls, end walls
  const panels = new THREE.Group(); g.add(panels);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.01, R + 0.01, D, 28, 1, true, Math.PI / 2, Math.PI), panelM); roof.rotation.x = Math.PI / 2; roof.position.y = wall; panels.add(roof);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(D, wall), panelM); p.rotation.y = Math.PI / 2; p.position.set(s * (R + 0.01), wall / 2, 0); panels.add(p); }
  const endShape = new THREE.Shape(); endShape.moveTo(-R, 0); endShape.lineTo(-R, wall); endShape.absarc(0, wall, R, Math.PI, 0, true); endShape.lineTo(R, 0); endShape.closePath();
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ShapeGeometry(endShape, 24), panelM); e.position.z = s * D / 2; panels.add(e); }
  // door frame on the front end
  const door = new THREE.Group(); cyl(door, 0.025, 0.025, 1.8, frameM, -0.4, 0.9, D / 2, 6); cyl(door, 0.025, 0.025, 1.8, frameM, 0.4, 0.9, D / 2, 6); const top = cyl(door, 0.025, 0.025, 0.8, frameM, 0, 1.8, D / 2, 6); top.rotation.z = Math.PI / 2; panels.add(door);
  parts.push({ obj: panels, k: 0.85 });
  g.traverse((o) => { if (o.isMesh && o.material === frameM) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData = { parts, panelM };
  return g;
}

// tomato plant on a stake
export function makeTomato(seed = 1, h = 1.1) {
  const g = new THREE.Group(); const r = rng(seed);
  cyl(g, 0.012, 0.012, h + 0.15, sm(0xb08a5a), 0, (h + 0.15) / 2, -0.05, 6);
  const leafM = sm(0x3f8a32, { flatShading: true });
  for (let k = 0; k < 7; k++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09 + r() * 0.06, 0), leafM); l.position.set((r() - 0.5) * 0.3, 0.2 + k * h / 7, (r() - 0.5) * 0.2); l.scale.y = 0.6; g.add(l); }
  const tomM = sm(0xe0301e, { roughness: 0.35 });
  for (let k = 0; k < 6; k++) { const t = new THREE.Mesh(new THREE.SphereGeometry(0.045 + r() * 0.02, 12, 8), tomM); t.position.set((r() - 0.5) * 0.28, 0.3 + r() * (h - 0.4), 0.05 + r() * 0.1); g.add(t); }
  shadowAll(g); return g;
}

// potato bush on a ridge
export function makePotato(seed = 1) {
  const g = new THREE.Group(); const r = rng(seed); const m = sm(new THREE.Color(0x4f8a32).offsetHSL(0, 0, (r() - 0.5) * 0.08).getHex(), { flatShading: true });
  for (let k = 0; k < 5; k++) { const s = 0.1 + r() * 0.08; const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), m); b.position.set((r() - 0.5) * 0.3, 0.12 + r() * 0.15, (r() - 0.5) * 0.2); g.add(b); }
  const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03, 0), sm(0xf4f0ff)); fl.position.set(0, 0.34, 0.03); g.add(fl);
  shadowAll(g); return g;
}
export function makeSpud(s = 1) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06 * s, 1), sm(0xc8a060, { flatShading: true })); m.scale.set(1.3, 0.9, 1); m.castShadow = true; return m; }

// ---- cast-iron hand pump; spout points to -x; lever handle sticks out to +x; lever pivot at top ----
export function makePump() {
  const g = new THREE.Group(); const iron = metal(0x2f5a3a, 0.45), dark = metal(0x23302a, 0.5);
  cyl(g, 0.2, 0.22, 0.06, dark, 0, 0.03, 0, 18);
  cyl(g, 0.085, 0.1, 0.85, iron, 0, 0.46, 0, 16);
  cyl(g, 0.11, 0.11, 0.18, iron, 0, 0.93, 0, 16);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), iron); cap.position.y = 1.02; g.add(cap);
  const sp = cyl(g, 0.035, 0.045, 0.32, iron, -0.2, 0.78, 0, 10); sp.rotation.z = Math.PI / 2 - 0.35;
  for (const s of [-1, 1]) box(g, 0.05, 0.16, 0.02, dark, 0.12, 1.05, s * 0.05);
  const lever = new THREE.Group(); lever.position.set(0.12, 1.1, 0); g.add(lever);
  const bar = cyl(lever, 0.022, 0.022, 0.75, dark, 0.37, 0, 0, 8); bar.rotation.z = Math.PI / 2;
  const grip = cyl(lever, 0.03, 0.03, 0.16, sm(0x7a4a22), 0.72, 0, 0, 10); grip.rotation.z = Math.PI / 2;
  const rod = cyl(g, 0.015, 0.015, 0.3, dark, 0.0, 1.15, 0, 6);
  shadowAll(g); g.userData = { lever, rod, spout: V3(-0.34, 0.72, 0) };
  return g;
}

// ---- still: burner + copper boiler + column + condenser barrel with coil + drip spout. Origin on the floor at boiler center ----
export function makeStill() {
  const g = new THREE.Group(); const cu = metal(0xc8743a, 0.3), dark = metal(0x2a2a2a, 0.5), steel = metal(0xb8bcc0, 0.3);
  const parts = [];
  const burner = new THREE.Group(); g.add(burner); for (let i = 0; i < 3; i++) { const a = i * 2.1; const l = cyl(burner, 0.02, 0.02, 0.3, dark, Math.cos(a) * 0.25, 0.15, Math.sin(a) * 0.25, 6); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.02, 6, 20), dark); ring.rotation.x = Math.PI / 2; ring.position.y = 0.3; burner.add(ring);
  const flames = []; const fM = new THREE.MeshBasicMaterial({ color: 0x5ab0ff, transparent: true, opacity: 0.85, toneMapped: false, depthWrite: false });
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; const f = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 8), fM); f.geometry.translate(0, 0.06, 0); f.position.set(Math.cos(a) * 0.13, 0.18, Math.sin(a) * 0.13); burner.add(f); flames.push(f); }
  cyl(burner, 0.15, 0.15, 0.04, dark, 0, 0.17, 0, 14);
  parts.push({ obj: burner, k: 0 });
  const boiler = new THREE.Group(); g.add(boiler); cyl(boiler, 0.34, 0.34, 0.62, cu, 0, 0.62, 0, 24);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), cu); dome.position.y = 0.93; dome.scale.y = 0.55; boiler.add(dome);
  for (const y of [0.35, 0.9]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.018, 6, 28), metal(0x8a4a2a, 0.35)); b.rotation.x = Math.PI / 2; b.position.y = y; boiler.add(b); }
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; const rv = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), metal(0x8a4a2a)); rv.position.set(Math.cos(a) * 0.35, 0.9, Math.sin(a) * 0.35); boiler.add(rv); }
  // gauge
  const gauge = new THREE.Group(); gauge.position.set(0.0, 0.75, 0.35); boiler.add(gauge); cyl(gauge, 0.09, 0.09, 0.04, steel, 0, 0, 0, 18).rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.075, 20), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (c) => { c.fillStyle = '#f4f0e4'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#111'; c.lineWidth = 5; for (let i = 0; i <= 8; i++) { const a = Math.PI * 0.8 + i / 8 * Math.PI * 1.4; c.beginPath(); c.moveTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); c.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); c.stroke(); } c.fillStyle = '#e8302a'; c.beginPath(); c.arc(64 + Math.cos(Math.PI * 0.25) * 50, 64 + Math.sin(Math.PI * 0.25) * 50, 7, 0, 7); c.fill(); }), roughness: 0.5 }));
  face.position.z = 0.021; gauge.add(face); const needle = box(gauge, 0.008, 0.06, 0.005, sm(0xd8302a), 0, 0.025, 0.026); needle.geometry.translate(0, 0.0, 0); gauge.userData.needle = needle;
  parts.push({ obj: boiler, k: 0.15 });
  // column with plates + elbow to condenser
  const column = new THREE.Group(); g.add(column); cyl(column, 0.07, 0.07, 0.75, cu, 0, 1.45, 0, 14);
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.015, 6, 16), metal(0x8a4a2a)); r.rotation.x = Math.PI / 2; r.position.y = 1.15 + i * 0.18; column.add(r); }
  const tp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), cu); tp.position.y = 1.83; column.add(tp);
  const arm = cyl(column, 0.035, 0.035, 0.95, cu, 0.5, 1.72, 0, 10); arm.rotation.z = Math.PI / 2 + 0.25;
  parts.push({ obj: column, k: 0.35 });
  // condenser barrel with a coil (barrel at x = 1.05)
  const cond = new THREE.Group(); cond.position.x = 1.05; g.add(cond);
  const barrelM = new THREE.MeshStandardMaterial({ color: 0x3a7ac8, roughness: 0.5, side: THREE.DoubleSide });
  const bb = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.95, 22, 1, true), barrelM); bb.position.y = 0.48; cond.add(bb);
  const bt = new THREE.Mesh(new THREE.CircleGeometry(0.3, 22), barrelM); bt.rotation.x = -Math.PI / 2; bt.position.y = 0.01; cond.add(bt);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.29, 22), new THREE.MeshStandardMaterial({ color: 0x5ab8e8, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.8 })); water.rotation.x = -Math.PI / 2; water.position.y = 0.88; cond.add(water);
  for (const y of [0.15, 0.8]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.015, 6, 24), metal(0x2a4a7a)); h.rotation.x = Math.PI / 2; h.position.y = y; cond.add(h); }
  const coilPts = []; for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 2 * 5; coilPts.push(V3(Math.cos(a) * 0.18, 1.08 - i / 120 * 0.9, Math.sin(a) * 0.18)); }
  const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), 240, 0.018, 6), cu); cond.add(coil);
  const outP = cyl(cond, 0.022, 0.022, 0.32, cu, 0.4, 0.25, 0, 8); outP.rotation.z = Math.PI / 2 + 0.2;
  parts.push({ obj: cond, k: 0.55 });
  g.traverse((o) => { if (o.isMesh && !(o.material.transparent && o.material.depthWrite === false)) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData = { parts, flames, needle, drip: V3(1.62, 0.2, 0) };
  return g;
}

// ---- jerrycan ----
export function makeCanister(col = 0xd8302a, label = 'БЕНЗИН') {
  const g = new THREE.Group(); const m = sm(col, { roughness: 0.45 });
  box(g, 0.34, 0.46, 0.16, m, 0, 0.23, 0, 0.03);
  const h = box(g, 0.2, 0.05, 0.05, m, -0.02, 0.5, 0, 0.02); const sp = cyl(g, 0.03, 0.03, 0.08, metal(0x8a8a8a), 0.13, 0.5, 0, 10); sp.rotation.z = -0.5;
  if (label) { const tx = canvasTex(256, 128, (c) => { c.fillStyle = '#ffd21f'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#111'; c.font = '800 54px Mont, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, 128, 66); });
    const lb = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.13), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6 })); lb.position.set(0, 0.25, 0.082); g.add(lb); }
  shadowAll(g); return g;
}

// ---- big fuel tank / barrel with stencil ----
export function makeTank(label = 'БЕНЗИН', sub = 'ПОДПИШИСЬ') {
  const g = new THREE.Group(); const tx = canvasTex(512, 256, (c) => { c.fillStyle = '#d8a01e'; c.fillRect(0, 0, 512, 256); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(90,50,10,${Math.random() * 0 + 0.06})`; c.fillRect((i * 97) % 512, (i * 53) % 256, 30, 6); }
    c.fillStyle = '#1a1a1a'; c.font = '800 64px Mont, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, 256, 110); c.font = '800 34px Mont, sans-serif'; c.fillText(sub, 256, 175); });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.0, 24), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.5, metalness: 0.2 })); b.position.y = 0.5; b.rotation.y = -Math.PI / 2; g.add(b);
  for (const y of [0.2, 0.8]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.02, 6, 24), metal(0x8a6a2a)); h.rotation.x = Math.PI / 2; h.position.y = y; g.add(h); }
  cyl(g, 0.06, 0.06, 0.06, metal(0x555555), 0.15, 1.02, 0, 10);
  shadowAll(g); return g;
}

// ---- mangal (BBQ box) with coals and skewers; top at y ~0.72 ----
export function makeMangal() {
  const g = new THREE.Group(); const m = metal(0x2a2a2e, 0.6);
  for (const x of [-0.42, 0.42]) for (const z of [-0.14, 0.14]) cyl(g, 0.015, 0.015, 0.55, m, x, 0.275, z, 6);
  box(g, 0.95, 0.03, 0.34, m, 0, 0.55, 0); box(g, 0.95, 0.18, 0.02, m, 0, 0.64, 0.16); box(g, 0.95, 0.18, 0.02, m, 0, 0.64, -0.16); box(g, 0.02, 0.18, 0.34, m, -0.47, 0.64, 0); box(g, 0.02, 0.18, 0.34, m, 0.47, 0.64, 0);
  const coalM = new THREE.MeshStandardMaterial({ color: 0x2a1a14, emissive: 0xff5a14, emissiveIntensity: 1.2, roughness: 0.9, flatShading: true });
  const coals = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.045, 0), coalM, 40); const r = rng(5); const m4 = new THREE.Matrix4();
  for (let i = 0; i < 40; i++) { m4.makeTranslation((r() - 0.5) * 0.85, 0.6 + r() * 0.04, (r() - 0.5) * 0.26); coals.setMatrixAt(i, m4); } g.add(coals);
  const skewers = []; const meatM = sm(0x8a4a2a, { roughness: 0.6 }), onion = sm(0xf4ead8), steel = metal(0xc8ccd0, 0.3);
  for (let i = 0; i < 5; i++) { const s = new THREE.Group(); s.position.set(-0.34 + i * 0.17, 0.75, 0); g.add(s);
    const rod = cyl(s, 0.006, 0.006, 0.6, steel, 0, 0, 0, 6); rod.rotation.x = Math.PI / 2; const hd = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 4, 10), steel); hd.position.z = 0.32; s.add(hd);
    for (let k = 0; k < 5; k++) { const c = new THREE.Mesh(k % 2 ? new THREE.CylinderGeometry(0.03, 0.03, 0.02, 10) : new THREE.IcosahedronGeometry(0.035, 1), k % 2 ? onion : meatM); if (k % 2) c.rotation.x = Math.PI / 2; c.position.z = -0.18 + k * 0.08; s.add(c); }
    skewers.push(s); }
  shadowAll(g); coals.castShadow = false; g.userData = { skewers, coalM };
  return g;
}
export function makeSkewer() {
  const s = new THREE.Group(); const meatM = sm(0x7a3a1e, { roughness: 0.6 }), onion = sm(0xf4ead8), steel = metal(0xc8ccd0, 0.3);
  cyl(s, 0.006, 0.006, 0.6, steel, 0, -0.1, 0, 6);
  for (let k = 0; k < 5; k++) { const c = new THREE.Mesh(k % 2 ? new THREE.CylinderGeometry(0.03, 0.03, 0.02, 10) : new THREE.IcosahedronGeometry(0.035, 1), k % 2 ? onion : meatM); c.position.y = -0.32 + k * 0.07; s.add(c); }
  shadowAll(s); return s;
}

// ---- fuel nozzle (пистолет). Origin at the grip; spout along +z when held ----
export function makeNozzle() {
  // fuel nozzle: spout along +z, grip below; origin near the trigger
  const g = new THREE.Group(); const body = sm(0x2f9a3a, { roughness: 0.35 }), dark = sm(0x1a1a1a, { roughness: 0.6 }), steel = metal(0xd0d4d8, 0.25), yel = sm(0xffd21f, { roughness: 0.5 });
  box(g, 0.085, 0.1, 0.22, body, 0, 0.07, 0.02, 0.03); // housing
  box(g, 0.09, 0.03, 0.1, yel, 0, 0.1, 0.0, 0.01); // label stripe
  const grip = box(g, 0.062, 0.17, 0.075, dark, 0, -0.04, -0.07, 0.025); grip.rotation.x = 0.35; // handle
  const trig = box(g, 0.022, 0.018, 0.13, steel, 0, -0.005, 0.03, 0.006); trig.rotation.x = 0.12; // trigger lever
  const tg = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.011, 8, 16, Math.PI), dark); tg.rotation.set(0, Math.PI / 2, Math.PI); tg.position.set(0, 0.02, 0.0); g.add(tg); // guard
  const sp = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0, 0.08, 0.12), V3(0, 0.08, 0.26), V3(0, 0.05, 0.36), V3(0, -0.01, 0.43)]), 16, 0.017, 10), steel); g.add(sp); // spout
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.009, 8, 16), steel); ring.position.set(0, 0.08, 0.14); g.add(ring);
  const boot = cyl(g, 0.034, 0.03, 0.1, dark, 0, 0.07, -0.13, 12); boot.rotation.x = Math.PI / 2; // hose boot
  for (const z of [-0.105, -0.135, -0.165]) { const rb = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 14), dark); rb.position.set(0, 0.07, z); g.add(rb); }
  shadowAll(g); g.traverse((o) => { if (o.isMesh) o.receiveShadow = false; }); g.userData.tail = V3(0, 0.07, -0.18); return g;
}

// ---- oak with a real hollow (hole in the trunk + cavity) facing direction `ang` (rad around y, 0 = +z). Origin at trunk base ----
export function makeOak(h = 4.4, ang = 0, blocky = false) {
  const g = new THREE.Group(); const bark = canvasTex(256, 512, (c, W, H) => { c.fillStyle = '#6a4a2e'; c.fillRect(0, 0, W, H); const r = rng(3); for (let i = 0; i < 90; i++) { c.strokeStyle = `rgba(40,25,12,${0.3 + r() * 0.3})`; c.lineWidth = 3 + r() * 5; c.beginPath(); const x = r() * W; c.moveTo(x, 0); c.bezierCurveTo(x + (r() - 0.5) * 30, H * 0.3, x + (r() - 0.5) * 30, H * 0.7, x + (r() - 0.5) * 20, H); c.stroke(); } }, [2, 1]);
  const bm = new THREE.MeshStandardMaterial({ map: bark, roughness: 0.95 });
  const hy = 1.25, th = h * 0.6, r0 = 0.5, r1 = 0.34; const rAt = (y) => r0 + (r1 - r0) * (y / th); const rr = rAt(hy);
  const HW = 0.16, HH = 0.24; // hole half-width / half-height (on the bark)
  if (blocky) { // «стиль 4»: квадратный ствол (передняя грань смотрит на дупло), корни-кубики, крона из мягких кубов
    const tg = new THREE.Group(); tg.rotation.y = ang; g.add(tg); const bmB = new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.9 });
    tg.add(squareTrunkWithHole(rr, th, HW, HH, hy, bmB));
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const k = new THREE.Mesh(block(0.32, 0.26, 0.32, 0.07), bmB); k.position.set(x * (rr + 0.06), 0.13, z * (rr + 0.06)); tg.add(k); }
    for (const [x, y, l] of [[-1, h * 0.52, 0.9], [1, h * 0.58, 0.8]]) { const br = new THREE.Mesh(block(l, 0.2, 0.2, 0.06), bmB); br.position.set(x * (rr + l * 0.4), y, 0); br.rotation.z = x * 0.5; tg.add(br); }
    const crown = makeBlockyCrown(1.7, 11, 0x3f7a2e); crown.position.y = th - 0.35; g.add(crown);
  } else { // trunk with the hole cut out (triangles near the hollow are removed)
    const cg = new THREE.CylinderGeometry(r1, r0, th, 48, 40, true).toNonIndexed(); cg.translate(0, th / 2, 0); const P = cg.attributes.position, U = cg.attributes.uv;
    const keepP = [], keepU = []; const cA = Math.sin(ang), cB = Math.cos(ang);
    for (let i = 0; i < P.count; i += 3) { let cx = 0, cy = 0, cz = 0; for (let k = 0; k < 3; k++) { cx += P.getX(i + k) / 3; cy += P.getY(i + k) / 3; cz += P.getZ(i + k) / 3; }
      const lat = cx * cB - cz * cA, fwd = cx * cA + cz * cB; const inside = fwd > 0 && (lat * lat) / (HW * HW) + ((cy - hy) * (cy - hy)) / (HH * HH) < 1;
      if (inside) continue; for (let k = 0; k < 3; k++) { keepP.push(P.getX(i + k), P.getY(i + k), P.getZ(i + k)); keepU.push(U.getX(i + k), U.getY(i + k)); } }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(keepP, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(keepU, 2)); tg.computeVertexNormals();
    const tr = new THREE.Mesh(tg, bm); g.add(tr);
    const capT = new THREE.Mesh(new THREE.CircleGeometry(r1, 24), bm); capT.rotation.x = -Math.PI / 2; capT.position.y = th; g.add(capT); }
  if (!blocky) { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + 0.4; const rt = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 6), bm); rt.position.set(Math.cos(a) * 0.45, 0.12, Math.sin(a) * 0.45); rt.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2); g.add(rt); }
  for (const [a, y, l] of [[0.5, h * 0.55, 1.4], [2.6, h * 0.5, 1.2], [4.2, h * 0.6, 1.3]]) { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, l, 8), bm); br.position.set(Math.cos(a) * 0.5, y + 0.3, Math.sin(a) * 0.5); br.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); g.add(br); }
  const crown = new THREE.Group(); crown.position.y = h * 0.62; g.add(crown); const r = rng(11);
  for (let k = 0; k < 9; k++) { const s = 0.9 + r() * 0.6; const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), sm(new THREE.Color(0x3f7a2e).offsetHSL(0, 0, (r() - 0.5) * 0.1).getHex(), { flatShading: true })); b.position.set((r() - 0.5) * 2.4, 0.4 + r() * 1.4, (r() - 0.5) * 2.0); crown.add(b); } }
  // hollow: group at the bark surface, local +z = outward normal
  const hol = new THREE.Group(); hol.position.set(Math.sin(ang) * rr, hy, Math.cos(ang) * rr); hol.rotation.y = ang; g.add(hol);
  const DEPTH = 0.36, CW = HW + 0.04, CH = HH + 0.05;
  const inner = sm(0x8a5a32, { roughness: 1, side: THREE.DoubleSide, emissive: 0x2a1808 }); const deep = sm(0x5a3a1e, { roughness: 1, side: THREE.DoubleSide, emissive: 0x1a0e04 });
  const tun = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, DEPTH + 0.06, 24, 1, true), inner); tun.rotation.x = Math.PI / 2; tun.scale.set(CW, 1, CH); tun.position.z = -(DEPTH + 0.06) / 2 + 0.06; hol.add(tun);
  const backW = new THREE.Mesh(new THREE.CircleGeometry(1, 24), deep); backW.scale.set(CW, CH, 1); backW.position.z = -DEPTH; hol.add(backW);
  const floor = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), inner); floor.scale.set(CW * 0.95, 0.06, DEPTH * 0.5); floor.position.set(0, -CH + 0.06, -DEPTH / 2); hol.add(floor); // rotten-wood floor lip
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 10, 32), sm(0x7a5434, { roughness: 0.9 })); rim.scale.set(HW + 0.02, HH + 0.03, 1); rim.position.z = -0.005; hol.add(rim);
  // thicker bark lip (lumpy) around the opening
  if (!blocky) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05 + 0.015 * Math.sin(i * 2.3), 1), bm); l.position.set(Math.cos(a) * (HW + 0.04), Math.sin(a) * (HH + 0.05), 0.0); l.scale.z = 0.6; hol.add(l); }
  if (blocky) { // прямоугольное дупло со скруглёнными углами: стенки проёма — сам ствол, сзади — тёмная стенка, вокруг — рамка-валик
    tun.visible = false; floor.visible = false; const cr = Math.min(HW, HH) * 0.55;
    backW.geometry = new THREE.ShapeGeometry(roundRectPath(HW + 0.03, HH + 0.03, cr + 0.03, 0, 0, false, THREE.Shape)); backW.scale.set(1, 1, 1);
    const fr = roundRectPath(HW + 0.07, HH + 0.07, cr + 0.07, 0, 0, false, THREE.Shape); fr.holes.push(roundRectPath(HW, HH, cr, 0, 0, true));
    rim.geometry = new THREE.ExtrudeGeometry(fr, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 3, curveSegments: 12 }); rim.scale.set(1, 1, 1); rim.position.z = -0.01; }
  shadowAll(g); for (const m of [tun, backW, floor]) { m.castShadow = false; m.receiveShadow = false; }
  const n = V3(Math.sin(ang), 0, Math.cos(ang));
  g.userData = { hollow: hol, hollowLocal: V3(n.x * rr, hy, n.z * rr), hollowN: n, hollowInside: V3(n.x * (rr - 0.17), hy - 0.02, n.z * (rr - 0.17)), hollowBack: V3(n.x * (rr - DEPTH + 0.04), hy - 0.12, n.z * (rr - DEPTH + 0.04)) };
  return g;
}

// ---- plank sign board on two posts; lines: [[text, color, size]] ----
export function makeBoard(lines, w = 1.1, h = 0.7, bg = '#f4e8c8', postH = 0.9) {
  const g = new THREE.Group(); const wood = sm(0x8a5a32);
  for (const s of [-1, 1]) box(g, 0.06, postH + h, 0.06, wood, s * (w / 2 - 0.08), (postH + h) / 2, -0.03);
  const tx = canvasTex(512, Math.round(512 * h / w), (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); for (let y = 0; y < H; y += H / 3) { c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(0, y, W, 4); }
    c.strokeStyle = '#5a3a1a'; c.lineWidth = 12; c.strokeRect(6, 6, W - 12, H - 12); c.textAlign = 'center'; c.textBaseline = 'middle'; let y = 0; const tot = lines.reduce((a, l) => a + l[2], 0); let cy = H / 2 - tot / 2;
    for (const [s, col, sz] of lines) { c.fillStyle = col; c.font = `800 ${sz}px Mont, sans-serif`; c.fillText(s, W / 2, cy + sz / 2 + 4); cy += sz; } });
  const pl = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), [wood, wood, wood, wood, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.7 }), wood]); pl.position.y = postH + h / 2; g.add(pl);
  shadowAll(g); return g;
}

// ---- money bill ----
export const billTex = () => canvasTex(128, 64, (c) => { c.fillStyle = '#7ec87a'; c.fillRect(0, 0, 128, 64); c.strokeStyle = '#2e7a3a'; c.lineWidth = 5; c.strokeRect(5, 5, 118, 54); c.fillStyle = '#2e7a3a'; c.beginPath(); c.arc(64, 32, 16, 0, 7); c.fill(); c.fillStyle = '#d8f0d0'; c.font = '800 26px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('₽', 64, 33); });

export function makeBinoculars() {
  const g = new THREE.Group(); const m = sm(0x1e1e1e, { roughness: 0.5 }), gl = metal(0x6a8ab8, 0.1);
  for (const s of [-1, 1]) { const c = cyl(g, 0.035, 0.04, 0.14, m, s * 0.045, 0, 0, 12); c.rotation.x = Math.PI / 2; const l = new THREE.Mesh(new THREE.CircleGeometry(0.033, 12), gl); l.position.set(s * 0.045, 0, 0.071); g.add(l); }
  box(g, 0.05, 0.02, 0.05, m, 0, 0.02, 0); shadowAll(g); return g;
}
export function makeFolder() { const g = new THREE.Group(); box(g, 0.24, 0.32, 0.025, sm(0x8a2a2a), 0, 0, 0, 0.005); box(g, 0.2, 0.28, 0.01, sm(0xf4f0e8), 0, 0, 0.014); shadowAll(g); return g; }
export function makeHammer() { const g = new THREE.Group(); cyl(g, 0.014, 0.016, 0.34, sm(0x9a6a3a), 0, -0.12, 0, 8); const hd = box(g, 0.05, 0.05, 0.14, metal(0x555a60, 0.4), 0, -0.28, 0.02); shadowAll(g); return g; }
export function makeWrench() { const g = new THREE.Group(); box(g, 0.03, 0.3, 0.015, metal(0x9aa0a8, 0.3), 0, -0.12, 0); const hd = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 12, 4.5), metal(0x9aa0a8, 0.3)); hd.position.y = -0.29; g.add(hd); shadowAll(g); return g; }
export function makeWaterCan() { const g = new THREE.Group(); const m = sm(0x3aa86a, { roughness: 0.45 }); cyl(g, 0.1, 0.11, 0.22, m, 0, -0.2, 0.08, 14); const sp = cyl(g, 0.015, 0.025, 0.3, m, 0, -0.15, 0.28, 8); sp.rotation.x = 1.0; shadowAll(g); return g; }
export function makeFan() { const g = new THREE.Group(); box(g, 0.02, 0.22, 0.26, sm(0xc89a5a), 0, -0.14, 0.05); shadowAll(g); return g; }
