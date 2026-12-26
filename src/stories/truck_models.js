// Models for «Фура без тормозов»: articulated truck with an open cab, bulldozer, road roller, tipper, nuclear station, pedal insert, table with a drawing, bill.
// All vehicles face +x, origin on the ground.
import * as THREE from 'three';
import { rng, canvasTex, clamp } from '../lib.js';
import { V3, sm, metal, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, box, cyl, shadowAll };

const DARK = 0x2b2a2e, YEL = 0xf7b21c;
const plane = (p, w, h, map, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map })); m.position.set(x, y, z); m.rotation.y = ry; p.add(m); return m; };
export function label(str, w, h, bg, fg, font = 'Head', px = 0.62) { return canvasTex(w, h, (c) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; const L = str.split('\n'); let s = h * px / L.length; c.font = `800 ${s}px ${font}`; const m = Math.max(...L.map((q) => c.measureText(q).width)); if (m > w * 0.9) { s *= w * 0.9 / m; c.font = `800 ${s}px ${font}`; } L.forEach((q, i) => c.fillText(q, w / 2, h / 2 + (i - (L.length - 1) / 2) * s * 1.2 + s * 0.05)); }); }

export function makeWheel(r = 0.52, w = 0.42, hub = 0xd9d4c8) { // axis along z; spin = rotation.z
  const g = new THREE.Group(), t = sm(DARK);
  const prof = [[0.55, -0.5], [0.92, -0.5], [1, -0.36], [1, 0.36], [0.92, 0.5], [0.55, 0.5]].map(([a, b]) => new THREE.Vector2(a * r, b * w)); const ty = new THREE.Mesh(new THREE.LatheGeometry(prof, 36), t); ty.rotation.x = Math.PI / 2; g.add(ty);
  const h = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.57, r * 0.57, w * 0.8, 28), sm(hub)); h.rotation.x = Math.PI / 2; g.add(h);
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; const b = new THREE.Mesh(new THREE.SphereGeometry(r * 0.09, 10, 8), sm(0x8a857c)); b.position.set(Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36, s * w * 0.4); g.add(b); }
  for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283; const b = box(g, r * 0.12, r * 0.16, w * 0.7, t, Math.cos(a) * r, Math.sin(a) * r, 0); b.rotation.z = a; }
  return g;
}

// ================= TRUCK =================
export const TR = { front: 2.95, axF: 1.7, axR: -1.5, piv: -1.35, trAx: [-5.6, -6.75, -7.9], seat: [1.05, 1.78], rear: -9.9 };
export function makeTruck({ cab = 0x2f7fe0, trim = 0xffc93a } = {}) {
  const g = new THREE.Group(), blue = sm(cab), yel = sm(trim), dark = sm(DARK), cream = sm(0xf6efe0), steel = sm(0xb8b4aa), inner = sm(0x4a4550);
  const wheels = [], C = new THREE.Group(); g.add(C);
  box(C, 5.4, 0.34, 1.0, dark, 0.0, 0.92, 0, 0.08);
  box(C, 2.45, 0.95, 2.5, blue, 1.68, 1.3, 0, 0.2); box(C, 2.5, 0.16, 2.54, yel, 1.68, 1.5, 0, 0.06);           // lower cab
  box(C, 0.3, 0.42, 2.62, cream, 2.86, 0.68, 0, 0.12);                                                          // bumper
  for (let k = 0; k < 4; k++) box(C, 0.06, 0.07, 1.25, dark, 2.92, 1.02 + k * 0.13, 0, 0.03);                    // grille
  const lampM = new THREE.MeshStandardMaterial({ color: 0xfff4cc, emissive: 0xffe9a0, emissiveIntensity: 0.55 });
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), lampM); l.scale.set(0.45, 1, 1); l.position.set(2.9, 1.2, s * 0.92); C.add(l); const r = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.045, 12, 28), cream); r.rotation.y = Math.PI / 2; r.position.copy(l.position); C.add(r); }
  box(C, 2.3, 0.08, 2.3, inner, 1.65, 1.76, 0); box(C, 0.14, 1.7, 2.5, blue, 0.52, 2.55, 0, 0.06); box(C, 0.06, 1.5, 2.3, inner, 0.62, 2.5, 0); // floor, back wall
  box(C, 2.4, 0.2, 2.54, blue, 1.6, 3.46, 0, 0.1); const sp = box(C, 0.9, 0.5, 2.1, blue, 0.95, 3.72, 0, 0.2); sp.rotation.z = -0.12;              // roof, spoiler
  for (const s of [-1, 1]) { const p = box(C, 0.12, 1.65, 0.12, blue, 2.68, 2.6, s * 1.19, 0.05); p.rotation.z = 0.09; box(C, 0.14, 1.65, 0.1, blue, 1.0, 2.6, s * 1.2, 0.04); box(C, 1.75, 0.12, 0.1, blue, 1.85, 1.86, s * 1.2, 0.04);
    box(C, 0.08, 0.6, 0.34, dark, 2.75, 2.5, s * 1.5, 0.04); box(C, 0.06, 0.06, 0.3, dark, 2.72, 2.72, s * 1.3); cyl(C, 0.09, 0.09, 2.5, steel, 0.3, 2.5, s * 1.05, 16); box(C, 0.5, 0.1, 0.5, steel, 1.2, 0.72, s * 1.15, 0.04); }
  box(C, 0.45, 0.13, 2.4, yel, 2.78, 3.36, 0, 0.05);                                                             // sun visor
  for (let k = -2; k <= 2; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), new THREE.MeshStandardMaterial({ color: 0xff9a2a, emissive: 0xff8a1a, emissiveIntensity: 0.5 })); l.position.set(2.45, 3.6, k * 0.42); C.add(l); }
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 1.35), new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.07, depthWrite: false })); glass.rotation.y = Math.PI / 2; glass.position.set(2.72, 2.6, 0); C.add(glass);
  box(C, 0.5, 0.32, 2.2, inner, 2.45, 1.92, 0, 0.1);                                                             // dashboard
  const wheel = new THREE.Group(); wheel.position.set(1.98, 2.18, 0); wheel.rotation.z = 0.55; C.add(wheel); const sw = new THREE.Group(); sw.rotation.y = Math.PI / 2; wheel.add(sw); { const t = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 12, 36), dark); sw.add(t); box(sw, 0.56, 0.06, 0.04, dark, 0, 0, 0); box(sw, 0.06, 0.3, 0.04, dark, 0, -0.15, 0); const h = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), yel); sw.add(h); }
  box(C, 0.7, 0.2, 0.8, sm(0x8a3a34), 0.95, 1.62, 0, 0.08); box(C, 0.16, 0.9, 0.8, sm(0x8a3a34), 0.68, 2.05, 0, 0.07);
  const steer = []; for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(TR.axF, 0.52, s * 1.02); C.add(p); const w = makeWheel(); p.add(w); steer.push(p); wheels.push(w); box(C, 1.3, 0.1, 0.5, dark, TR.axF, 1.12, s * 1.04, 0.04); const w2 = makeWheel(0.52, 0.52); w2.position.set(TR.axR, 0.52, s * 0.98); C.add(w2); wheels.push(w2); cyl(C, 0.3, 0.3, 1.0, steel, 0.15, 0.75, s * 0.85, 24).rotation.z = Math.PI / 2; }
  // trailer, pivots at the fifth wheel
  const T = new THREE.Group(); T.position.set(TR.piv, 0, 0); g.add(T); const P = -TR.piv; // local x = world x + P
  box(T, 9.75, 0.26, 2.3, dark, TR.rear + P + 4.9, 1.2, 0, 0.05); box(T, 9.8, 2.75, 2.55, cream, TR.rear + P + 4.9, 2.72, 0, 0.12);
  for (const s of [-1, 1]) { box(T, 9.7, 0.3, 0.04, sm(0xff5548), TR.rear + P + 4.9, 1.62, s * 1.28, 0.015); plane(T, 7.6, 1.5, label('ПОДПИШИСЬ', 1024, 202, '#f6efe0', '#33233f', 'Head', 0.72), TR.rear + P + 4.9, 2.85, s * 1.285, s > 0 ? 0 : Math.PI); }
  for (const x of [-9.6, 0]) for (const y of [1.42, 4.04]) box(T, 0.16, 0.12, 2.6, steel, x + P * 0.0 + (x ? 1.12 : 0.92), y, 0, 0.04);
  for (const s of [-1, 1]) { box(T, 0.06, 2.4, 1.15, sm(0xe9e0cc), TR.rear + P - 0.02, 2.72, s * 0.6, 0.03); box(T, 0.08, 0.2, 0.34, new THREE.MeshStandardMaterial({ color: 0xff3a2a, emissive: 0xc01a10, emissiveIntensity: 0.4 }), TR.rear + P - 0.03, 1.2, s * 0.95, 0.04); box(T, 0.12, 0.7, 0.12, steel, -2.6, 0.75, s * 0.7);
    for (const x of TR.trAx) { const w = makeWheel(0.5, 0.46); w.position.set(x + P, 0.5, s * 0.99); T.add(w); wheels.push(w); } box(T, 3.6, 0.09, 0.5, dark, TR.trAx[1] + P, 1.08, s * 1.02, 0.03); }
  shadowAll(g); glass.castShadow = false; g.userData = { C, T, wheels, steer, sw, lampM };
  return g;
}

// ================= MACHINES =================
function tracks(g, L, z, h = 0.8, w = 0.55) { const d = sm(DARK), st = sm(0x8a857c); for (const s of [-1, 1]) { box(g, L, h, w, d, 0, h / 2, s * z, h * 0.45); for (let k = 0; k < 4; k++) { const c = cyl(g, h * 0.27, h * 0.27, w + 0.06, st, -L * 0.33 + k * L * 0.22, h * 0.45, s * z, 20); c.rotation.x = Math.PI / 2; } for (let k = 0; k < 11; k++) box(g, 0.09, 0.07, w + 0.04, st, -L * 0.42 + k * L * 0.084, h + 0.01, s * z, 0.02); } }
function cabin(g, x, y, col, w = 1.3, h = 1.35, d = 1.5) { const c = new THREE.Group(); c.position.set(x, y, 0); g.add(c); const m = sm(col); box(c, w, 0.16, d, m, 0, h, 0, 0.07); box(c, w, 0.4, d, m, 0, 0.2, 0, 0.08); for (const a of [-1, 1]) for (const b of [-1, 1]) box(c, 0.1, h, 0.1, m, a * (w / 2 - 0.06), h / 2, b * (d / 2 - 0.06), 0.03); box(c, w * 0.82, h * 0.6, d * 0.82, new THREE.MeshStandardMaterial({ color: 0x8fc4dc }), 0, h * 0.58, 0, 0.05); return c; }
export function makeDozer() {
  const g = new THREE.Group(), y = sm(YEL); tracks(g, 3.3, 0.95); box(g, 2.9, 0.75, 1.35, y, 0.15, 1.1, 0, 0.16); box(g, 1.3, 0.55, 1.2, y, 0.95, 1.6, 0, 0.14); cabin(g, -0.55, 1.45, YEL); cyl(g, 0.08, 0.08, 0.8, sm(DARK), 1.1, 2.2, 0.35, 14);
  const bl = new THREE.Group(); bl.position.set(2.25, 0, 0); g.add(bl); const s = new THREE.Shape(); s.absarc(0.75, 0.62, 0.78, Math.PI * 0.72, Math.PI * 1.32, false); s.absarc(0.75, 0.62, 0.9, Math.PI * 1.32, Math.PI * 0.72, true); const e = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 3.0, bevelEnabled: false, curveSegments: 16 }), sm(0xe9e2d2)); e.position.z = -1.5; bl.add(e);
  for (const q of [-1, 1]) box(g, 1.9, 0.18, 0.16, sm(DARK), 1.45, 0.5, q * 1.32, 0.05); shadowAll(g); return g;
}
export function makeRoller() {
  const g = new THREE.Group(), y = sm(0xff8a2a); box(g, 2.2, 0.8, 1.6, y, -0.6, 1.15, 0, 0.18); cabin(g, -0.3, 1.5, 0xff8a2a, 1.2, 1.25, 1.4); box(g, 1.5, 0.22, 2.3, y, 1.25, 0.95, 0, 0.08);
  const dr = new THREE.Group(); dr.position.set(1.45, 0.72, 0); g.add(dr); const c = cyl(dr, 0.72, 0.72, 2.05, sm(0xb8b4aa), 0, 0, 0, 40); c.rotation.x = Math.PI / 2; for (let k = 0; k < 3; k++) { const b = box(dr, 0.16, 0.16, 2.08, sm(0x8a857c), Math.cos(k * 2.1) * 0.45, Math.sin(k * 2.1) * 0.45, 0, 0.05); void b; }
  const wh = []; for (const s of [-1, 1]) { const w = makeWheel(0.62, 0.5); w.position.set(-1.2, 0.62, s * 0.85); g.add(w); wh.push(w); } shadowAll(g); g.userData = { drum: dr, wheels: wh }; return g;
}
export function makeTipper(col = 0x18a07a) {
  const g = new THREE.Group(), m = sm(col), d = sm(DARK); box(g, 5.6, 0.3, 1.0, d, 0, 0.85, 0, 0.06); box(g, 1.5, 1.7, 2.2, m, 2.2, 1.75, 0, 0.2); box(g, 0.05, 0.7, 1.8, new THREE.MeshStandardMaterial({ color: 0x8fc4dc }), 2.95, 2.05, 0, 0.02); for (const s of [-1, 1]) box(g, 0.8, 0.6, 0.05, new THREE.MeshStandardMaterial({ color: 0x8fc4dc }), 2.25, 2.05, s * 1.1, 0.02); box(g, 0.2, 0.35, 2.25, sm(0xf6efe0), 2.98, 0.85, 0, 0.06);
  const wh = []; for (const x of [2.1, -0.9, -2.0]) for (const s of [-1, 1]) { const w = makeWheel(0.52, 0.45); w.position.set(x, 0.52, s * 0.95); g.add(w); wh.push(w); }
  const bed = new THREE.Group(); bed.position.set(-2.75, 1.08, 0); g.add(bed); const o = sm(0xf0a030); box(bed, 4.1, 0.16, 2.35, o, 2.05, 0.08, 0, 0.04); for (const s of [-1, 1]) { box(bed, 4.1, 1.1, 0.12, o, 2.05, 0.6, s * 1.14, 0.04); for (let k = 0; k < 4; k++) box(bed, 0.12, 1.05, 0.08, sm(0xd98a20), 0.5 + k * 1.05, 0.6, s * 1.23, 0.02); } box(bed, 0.12, 1.3, 2.35, o, 4.08, 0.72, 0, 0.04);
  const load = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), sm(0xc9b28a)); load.scale.set(1.85, 0.75, 1.02); load.position.set(2.05, 0.65, 0); bed.add(load); shadowAll(g); g.userData = { bed, load, wheels: wh }; return g;
}

// ================= NUCLEAR STATION: gate at x = 0, buildings behind it =================
export function makeStation() {
  const g = new THREE.Group(), conc = sm(0xf0ece2), grey = sm(0xc9ccd0), red = sm(0xff5548);
  const towers = []; for (const [x, z, k] of [[44, -17, 1], [52, 13, 1.08]]) { const p = []; for (let i = 0; i <= 24; i++) { const u = i / 24, r = 6.6 + 4.6 * Math.pow(Math.abs(u - 0.72) / 0.72, 1.7); p.push(new THREE.Vector2(r * k, u * 27 * k)); } const t = new THREE.Mesh(new THREE.LatheGeometry(p, 56), new THREE.MeshStandardMaterial({ color: 0xf0ece2, side: THREE.DoubleSide })); t.position.set(x, 0, z); g.add(t); towers.push(V3(x, 27 * k, z));
    for (const u of [0.985, 0.86]) { const rr = (6.6 + 4.6 * Math.pow(Math.abs(u - 0.72) / 0.72, 1.7)) * k; const b = new THREE.Mesh(new THREE.CylinderGeometry(rr + 0.12, rr + 0.12, 1.3, 56, 1, true), new THREE.MeshStandardMaterial({ color: 0xff5548, side: THREE.DoubleSide })); b.position.set(x, 27 * k * u, z); g.add(b); } }
  const rad = canvasTex(512, 512, (c, w) => { c.fillStyle = '#ffc93a'; c.beginPath(); c.arc(w / 2, w / 2, 250, 0, 7); c.fill(); c.fillStyle = '#33233f'; for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * 2.094; c.beginPath(); c.moveTo(w / 2, w / 2); c.arc(w / 2, w / 2, 205, a - 0.52, a + 0.52); c.fill(); } c.fillStyle = '#ffc93a'; c.beginPath(); c.arc(w / 2, w / 2, 62, 0, 7); c.fill(); c.fillStyle = '#33233f'; c.beginPath(); c.arc(w / 2, w / 2, 40, 0, 7); c.fill(); });
  cyl(g, 5.2, 5.2, 9, conc, 24, 4.5, 0, 48); const dm = new THREE.Mesh(new THREE.SphereGeometry(5.2, 48, 24, 0, 6.284, 0, Math.PI / 2), grey); dm.scale.y = 0.75; dm.position.set(24, 9, 0); g.add(dm); cyl(g, 5.35, 5.35, 0.6, red, 24, 8.8, 0, 48);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.3, 40), new THREE.MeshStandardMaterial({ map: rad })); disc.rotation.y = -Math.PI / 2; disc.position.set(18.72, 5.4, 0); g.add(disc);
  box(g, 12, 6, 9, sm(0xe2ddd0), 27, 3, -10.5, 0.2); box(g, 10, 4.5, 8, sm(0xd6dbe0), 27, 2.25, 10, 0.2); for (let k = 0; k < 4; k++) { box(g, 0.1, 1.1, 1.3, sm(0x7fb4d0), 20.95, 4.1, -13.5 + k * 2, 0.02); box(g, 0.1, 1.0, 1.2, sm(0x7fb4d0), 21.95, 2.9, 7.2 + k * 1.9, 0.02); }
  for (let k = 0; k < 6; k++) cyl(g, 0.85 - k * 0.04, 0.89 - k * 0.04, 4, k % 2 ? conc : red, 33, 2 + k * 4, -4, 24);
  // gate + fence
  for (const s of [-1, 1]) { box(g, 0.9, 5.2, 0.9, conc, 0, 2.6, s * 5, 0.12); for (let k = 0; k < 14; k++) box(g, 0.14, 2.2, 0.14, grey, 0, 1.1, s * (7 + k * 2.4)); for (const y of [0.5, 1.2, 2.0]) box(g, 0.07, 0.1, 34, grey, 0, y, s * 22.5); }
  box(g, 0.7, 1.7, 11.4, sm(0x33233f), 0, 6.0, 0, 0.12); const t = plane(g, 10.6, 1.35, label('АТОМНАЯ СТАНЦИЯ', 1024, 130, '#33233f', '#ffc93a', 'Head', 0.7), -0.37, 6.0, 0, -Math.PI / 2); void t;
  const bar = new THREE.Group(); g.add(bar); for (let k = 0; k < 9; k++) box(bar, 0.2, 0.26, 1.0, k % 2 ? red : conc, -0.8, 1.2, -4 + k, 0.03);
  shadowAll(g); g.userData = { towers, bar }; return g;
}

// ================= PEDAL INSERT: cab floor, two pedals, a boot =================
export function makePedals() {
  const g = new THREE.Group(), fl = sm(0x6a6470), st = sm(0xc9c4b8), rub = sm(DARK);
  box(g, 5, 0.1, 5, fl, 0, -0.05, 0); const w = box(g, 0.1, 3, 5, sm(0x57525e), 1.0, 1.2, 0); w.rotation.z = -0.35; for (let k = 0; k < 9; k++) box(g, 0.05, 0.03, 4, sm(0x57525e), -1.6 + k * 0.28, 0.01, 0, 0.01);
  box(g, 9, 5, 0.1, sm(0x7a7482), -1, 2, -2.2); box(g, 2.6, 0.7, 0.9, sm(0x8a3a34), -2.6, 0.55, -1.2, 0.12);
  const ped = (z, W, H) => { const p = new THREE.Group(); p.position.set(0.72, 0.95, z); g.add(p); const a = box(p, 0.07, 0.85, 0.09, st, -0.18, -0.36, 0, 0.03); a.rotation.z = -0.42; const f = new THREE.Group(); f.position.set(-0.4, -0.74, 0); f.rotation.z = -0.65; p.add(f); box(f, 0.07, H, W, st, 0, 0, 0, 0.03); box(f, 0.05, H * 0.86, W * 0.86, rub, -0.045, 0, 0, 0.02); for (let k = 0; k < 4; k++) box(f, 0.03, 0.03, W * 0.76, st, -0.075, -H * 0.3 + k * H * 0.2, 0, 0.01); return p; };
  const brake = ped(0, 0.42, 0.32), gas = ped(-0.62, 0.24, 0.46);
  const boot = new THREE.Group(); g.add(boot); const lea = sm(0xb5622e), jean = sm(0x3a5fa8); { const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.36, 10, 24), lea); s.rotation.z = Math.PI / 2; s.scale.set(0.85, 1, 1.05); s.position.set(-0.08, 0.02, 0); boot.add(s); box(boot, 0.68, 0.08, 0.3, sm(0xf6efe0), -0.08, -0.12, 0, 0.035); cyl(boot, 0.15, 0.16, 0.3, lea, -0.27, 0.2, 0, 24); const l = cyl(boot, 0.21, 0.19, 1.6, jean, -0.55, 1.0, 0, 28); l.rotation.z = 0.36; const c = cyl(boot, 0.215, 0.215, 0.14, sm(0x5a80c8), -0.31, 0.36, 0, 28); c.rotation.z = 0.36; }
  shadowAll(g); g.userData = { brake, gas, boot }; return g;
}

// ================= TABLE WITH THE DRAWING =================
export function makeBlueprint() {
  const g = new THREE.Group(), w = sm(0xb07a45); box(g, 2.7, 0.09, 1.9, w, 0, 0.92, 0, 0.03); for (const a of [-1, 1]) for (const b of [-1, 1]) box(g, 0.1, 0.9, 0.1, w, a * 1.2, 0.45, b * 0.8, 0.02);
  const t = canvasTex(1024, 720, (c, W, H) => { c.fillStyle = '#2f6fc4'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = 2; for (let x = 0; x < W; x += 48) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y < H; y += 48) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.strokeStyle = '#fff7ea'; c.lineWidth = 9; c.strokeRect(24, 24, W - 48, H - 48); c.lineWidth = 7; for (const d of [-62, 62]) { c.beginPath(); c.moveTo(60, 210 + d); c.lineTo(964, 210 + d); c.stroke(); } c.setLineDash([42, 28]); c.beginPath(); c.moveTo(60, 210); c.lineTo(964, 210); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#ffc93a'; c.beginPath(); c.moveTo(470, 452); c.lineTo(930, 452); c.lineTo(930, 572); c.lineTo(470, 572); c.fill(); for (let i = 0; i < 150; i++) { c.fillStyle = i % 2 ? '#d99a2a' : '#fff0c0'; c.beginPath(); c.arc(480 + (i * 97) % 440, 462 + (i * 53) % 100, 5, 0, 7); c.fill(); }
    for (const d of [-60, 60]) { c.beginPath(); c.moveTo(130, 210 + d); c.bezierCurveTo(300, 210 + d, 280, 512 + d, 470, 512 + d); c.lineTo(930, 512 + d); c.stroke(); } c.fillStyle = '#fff7ea'; c.font = '800 44px Head'; c.textAlign = 'center'; c.fillText('СЪЕЗД-ЛОВУШКА', 700, 660); });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.69), new THREE.MeshStandardMaterial({ map: t })); s.rotation.x = -Math.PI / 2; s.position.y = 0.972; g.add(s);
  const toy = makeTruck(); toy.scale.setScalar(0.052); toy.position.y = 0.975; g.add(toy); shadowAll(g); s.castShadow = false; g.userData = { toy, at: (u, v) => [(u - 0.5) * 2.4, (v - 0.5) * 1.69] }; return g;
}
export function makeBulb() { const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0xffe27a, emissive: 0xffc93a, emissiveIntensity: 0.7 }); const b = new THREE.Mesh(new THREE.SphereGeometry(0.24, 32, 20), m); b.position.y = 0.2; g.add(b); cyl(g, 0.15, 0.1, 0.16, m, 0, -0.04, 0, 24); for (let k = 0; k < 3; k++) cyl(g, 0.105, 0.105, 0.045, sm(0xa8a298), 0, -0.14 - k * 0.055, 0, 20); return g; }
export function makeBill() { const t = canvasTex(512, 680, (c, w, h) => { c.fillStyle = '#fff7ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff5548'; c.fillRect(0, 0, w, 150); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = '800 92px Head'; c.fillText('СЧЁТ', w / 2, 82); c.fillStyle = '#33233f'; c.font = '800 40px Sub'; c.fillText('Спасение фуры', w / 2, 225); c.fillRect(60, 280, w - 120, 8); c.fillStyle = '#12a67c'; c.font = '800 92px Head'; c.fillText('$10 000', w / 2, 390, 450); c.fillStyle = '#33233f'; c.font = '800 36px Sub'; c.fillText('Спасибо, что живой!', w / 2, 540); }); const g = new THREE.Group(); box(g, 0.48, 0.64, 0.018, sm(0xfff7ea), 0, 0, 0); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.625), new THREE.MeshStandardMaterial({ map: t })); f.position.z = 0.011; g.add(f); shadowAll(g); return g; }
export function makeRoadSign(str, bg = '#ffc93a', w = 2.6, h = 1.5) { const g = new THREE.Group(), p = sm(0xb8b4aa); cyl(g, 0.07, 0.07, 3.2, p, 0.13, 1.6, 0, 14); box(g, 0.08, h, w, sm(0x33233f), 0, 2.9, 0, 0.03); plane(g, w * 0.94, h * 0.9, label(str, 640, Math.round(640 * h * 0.9 / (w * 0.94)), bg, '#33233f', 'Head', 0.75), -0.05, 2.9, 0, -Math.PI / 2); shadowAll(g); return g; }
export function makeBarrier() { const g = new THREE.Group(), P = []; for (let k = 0; k < 3; k++) for (let i = 0; i < 5; i++) { const b = box(g, 0.12, 0.34, 1.1, sm((i + k) % 2 ? 0xfff7ea : 0xff5548), 0, 0.55 + k * 0.5, -2.2 + i * 1.1, 0.04); P.push(b); } for (const z of [-2.2, 0, 2.2]) P.push(box(g, 0.14, 1.9, 0.14, sm(0xb07a45), 0.14, 0.95, z, 0.03)); shadowAll(g); P.forEach((b) => (b.userData.p0 = b.position.clone())); g.userData = { P }; return g; }
export function makeMountains(seed = 5) { const g = new THREE.Group(), r = rng(seed); const mk = (x, z, R, H, col) => { const geo = new THREE.ConeGeometry(R, H, 40, 14); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i) / H + 0.5; const k = 1 + 0.2 * Math.sin(a * 3 + seed + x) + 0.12 * Math.sin(a * 7 + z); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, p.getY(i) - (y > 0.9 ? (y - 0.9) * H * 0.55 : 0)); } geo.computeVertexNormals(); const m = new THREE.Mesh(geo, sm(col)); m.position.set(x, H / 2 - 3, z); g.add(m); };
  for (let i = 0; i < 15; i++) mk(-420 + i * 62 + r() * 24, -125 - r() * 70, 46 + r() * 30, 34 + r() * 34, [0x8fae7a, 0x7f9f86, 0x9ab58a][i % 3]); for (let i = 0; i < 9; i++) mk(-380 + i * 95, 170 + r() * 60, 55 + r() * 25, 30 + r() * 25, [0x8fae7a, 0x9ab58a][i % 2]); for (let i = 0; i < 6; i++) mk(330 + r() * 60, -150 + i * 58, 55, 34 + r() * 26, [0x7f9f86, 0x8fae7a][i % 2]); return g; }
void metal; void clamp;
