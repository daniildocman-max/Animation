// Models for «Ты останавливаешь время»: cutaway city block (dollhouse buildings), cars, shop props, bank loot, bedroom, classroom,
// fire sprites, the magic wristwatch, cape, pigeons. Units: metres, y up, buildings open toward +z.
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

const label = (w, h, draw) => canvasTex(w, h, draw);
const txtMat = (w, h, draw, extra = {}) => new THREE.MeshStandardMaterial({ map: label(w, h, draw), roughness: 0.6, ...extra });

// ---------- textures ----------
export function wallpaper(base, stripe, seed = 1) { return canvasTex(512, 512, (g, w, h) => { const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 64) { g.fillStyle = stripe; g.fillRect(x, 0, 22, h); }
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.12})`; g.beginPath(); g.arc(r() * w, r() * h, 3 + r() * 6, 0, 7); g.fill(); }
  for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.04})`; g.fillRect(r() * w, r() * h, 2, 2); } }); }
export function paintTex(base, seed = 1) { return canvasTex(512, 512, (g, w, h) => { const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, rr = 30 + r() * 90; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},0.06)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.05})`; g.fillRect(r() * w, r() * h, 2, 2); } }); }
export function tileTex(c1, c2, n = 8) { return canvasTex(512, 512, (g, w, h) => { const s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? c1 : c2; g.fillRect(i * s, j * s, s, s); g.strokeStyle = 'rgba(0,0,0,0.15)'; g.lineWidth = 3; g.strokeRect(i * s, j * s, s, s); } }); }
export function asphaltTex() { return canvasTex(1024, 1024, (g, w, h) => { const r = rng(3); g.fillStyle = '#4a4c52'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 30000; i++) { const v = 40 + r() * 70; g.fillStyle = `rgba(${v},${v},${v + 4},0.5)`; g.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); }
  for (let i = 0; i < 12; i++) { const x = r() * w, y = r() * h, rr = 40 + r() * 120; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(20,20,25,0.25)'); gr.addColorStop(1, 'rgba(20,20,25,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  g.strokeStyle = 'rgba(20,20,20,0.5)'; for (let i = 0; i < 10; i++) { g.lineWidth = 2; g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); } }); }
export function pavingTex() { return canvasTex(512, 512, (g, w, h) => { const r = rng(4); g.fillStyle = '#b8b2a8'; g.fillRect(0, 0, w, h); const s = 128;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 170 + r() * 30; g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.fillRect(i * s + 4, j * s + 4, s - 8, s - 8); for (let k = 0; k < 80; k++) { g.fillStyle = `rgba(0,0,0,${r() * 0.08})`; g.fillRect(i * s + r() * s, j * s + r() * s, 3, 3); } } }); }

// ---------- dollhouse building ----------
// x0..x1 along the street, back wall at z = -D, open front at z = 0; floors: [{h, wall: material, floor: material}]
export function makeBuilding(x0, x1, D, floors, o = {}) {
  const g = new THREE.Group(); const W = x1 - x0, cx = (x0 + x1) / 2; const T = 0.25, SL = 0.22;
  const ext = o.ext || sm(0xc8b8a0); const cut = sm(o.cut ?? 0xe8e2d6, { roughness: 0.9 });
  let y = 0; const levels = [];
  for (const f of floors) {
    // floor slab (cut edge at the front)
    const sl = new THREE.Mesh(new THREE.BoxGeometry(W, SL, D), [cut, cut, f.floor, cut, cut, cut]); sl.position.set(cx, y + SL / 2 - (y === 0 ? SL - 0.06 : 0), -D / 2); g.add(sl);
    const fy = y === 0 ? 0.06 : y + SL;
    // back wall + side walls (interior faces)
    const bw = new THREE.Mesh(new THREE.PlaneGeometry(W - 2 * T, f.h - SL), f.wall); bw.position.set(cx, fy + (f.h - SL) / 2, -D + 0.01); g.add(bw);
    for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.BoxGeometry(T, f.h, D), [s < 0 ? ext : f.side || f.wall, s < 0 ? f.side || f.wall : ext, cut, cut, cut, ext]); sw.position.set(s < 0 ? x0 + T / 2 : x1 - T / 2, y + f.h / 2, -D / 2); g.add(sw); }
    // skirting
    box(g, W - 2 * T, 0.1, 0.03, sm(0xf2ede4), cx, fy + 0.05, -D + 0.03);
    levels.push({ y: fy, h: f.h - SL }); y += f.h;
  }
  // roof slab + parapet
  const rf = new THREE.Mesh(new THREE.BoxGeometry(W + 0.1, 0.3, D + 0.1), [cut, cut, sm(o.roofCol ?? 0x6a6660), cut, cut, cut]); rf.position.set(cx, y + 0.15, -D / 2); g.add(rf);
  box(g, W + 0.1, 0.45, 0.2, ext, cx, y + 0.5, -D + 0.05); for (const s of [-1, 1]) box(g, 0.2, 0.45, D, ext, cx + s * (W / 2 - 0.05), y + 0.5, -D / 2);
  // ground floor front: thin threshold strip
  box(g, W, 0.06, 0.25, cut, cx, 0.03, -0.12);
  g.userData.levels = levels; g.userData.top = y + 0.3; shadowAll(g); return g;
}
export function makeWindow(w, h, sky = 0xbfe0ff) { // window on a back wall (picture of the sky + frame), centred at origin, facing +z
  const g = new THREE.Group(); const fr = sm(0xf6f3ee);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: sky, toneMapped: true })); glass.position.z = 0.005; g.add(glass); g.userData.glass = glass;
  box(g, w + 0.12, 0.07, 0.06, fr, 0, h / 2, 0.03); box(g, w + 0.12, 0.07, 0.06, fr, 0, -h / 2, 0.03); box(g, 0.07, h, 0.06, fr, -w / 2, 0, 0.03); box(g, 0.07, h, 0.06, fr, w / 2, 0, 0.03); box(g, 0.05, h, 0.05, fr, 0, 0, 0.03);
  box(g, w + 0.25, 0.05, 0.16, fr, 0, -h / 2 - 0.04, 0.08); return g;
}
export function makeSign(text, w, h, bg, fg, extra = {}) {
  const m = txtMat(1024, Math.round(1024 * h / w), (g, W, H) => { g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, W, H, H * 0.18); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = H * 0.06; g.stroke();
    g.fillStyle = fg; g.font = `800 ${H * 0.62}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H * 0.54); }, extra);
  const s = new THREE.Mesh(RB(w, h, 0.1, 0.04), [sm(bg), sm(bg), sm(bg), sm(bg), m, sm(bg)]); s.castShadow = true; return s;
}
export function makePoster(text, sub, bg = '#ffd21f', fg = '#1a1a1a', w = 0.7, h = 0.95) {
  const m = txtMat(512, Math.round(512 * h / w), (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let s = 110; g.font = `800 ${s}px Mont`; while (g.measureText(text).width > W * 0.86) { s -= 4; g.font = `800 ${s}px Mont`; } g.fillText(text, W / 2, H * 0.38);
    if (sub) { g.font = `800 ${s * 0.45}px Mont`; g.fillText(sub, W / 2, H * 0.62); } g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(14, 14, W - 28, H - 28); });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); return p;
}

// ---------- cars ----------
// local: front = +x, wheels on y = 0, width along z; seat at userData.seat
export function makeCar(col = 0x2f6ad8, o = {}) {
  const g = new THREE.Group(); const L = o.L ?? 3.6, Wd = o.W ?? 1.7, sport = !!o.sport;
  const paint = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.25, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 });
  const dark = sm(0x1a1a1c, { roughness: 0.8 }); const chrome = metal(0xdedede, 0.2); const glass = new THREE.MeshPhysicalMaterial({ color: 0x223040, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.55 });
  const bh = sport ? 0.42 : 0.55, by = sport ? 0.32 : 0.38;
  const body = new THREE.Mesh(RB(L, bh, Wd, 0.16), paint); body.position.y = by + bh / 2; g.add(body);
  // hood / nose taper
  const nose = new THREE.Mesh(RB(0.6, bh * 0.7, Wd * 0.96, 0.12), paint); nose.position.set(L / 2 - 0.2, by + bh * 0.35, 0); g.add(nose);
  if (sport) { // convertible: low windshield, seats, spoiler
    const ws = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, Wd * 0.9), glass); ws.position.set(0.35, by + bh + 0.16, 0); ws.rotation.z = 0.55; g.add(ws);
    box(g, 1.5, 0.08, Wd * 0.8, sm(0x2a1a14, { roughness: 0.7 }), -0.35, by + bh - 0.02, 0); // interior floor (dark)
    for (const z of [-0.38, 0.38]) { box(g, 0.45, 0.12, 0.5, sm(0x2a1a14), -0.35, by + bh + 0.04, z, 0.05); const bk = box(g, 0.12, 0.5, 0.5, sm(0x2a1a14), -0.62, by + bh + 0.28, z, 0.05); bk.rotation.z = 0.2; }
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 8, 20), dark); wheel.position.set(0.05, by + bh + 0.28, 0.38); wheel.rotation.y = Math.PI / 2; wheel.rotation.x = 0.0; wheel.rotation.z = 0.5; g.add(wheel); g.userData.steer = wheel;
    box(g, 0.08, 0.06, Wd * 0.95, paint, -L / 2 + 0.12, by + bh + 0.28, 0); for (const z of [-0.5, 0.5]) box(g, 0.08, 0.26, 0.05, dark, -L / 2 + 0.15, by + bh + 0.12, z);
    for (const z of [-0.45, 0.45]) { const st = box(g, 0.9, 0.03, 0.12, sm(0x1a1a1a), 0.6, by + bh + 0.002, z); }
    g.userData.seat = V3(-0.35, by + bh + 0.1, 0.38);
  } else {
    const cab = new THREE.Mesh(RB(L * 0.52, 0.5, Wd * 0.9, 0.14), paint); cab.position.set(-0.15, by + bh + 0.22, 0); g.add(cab);
    for (const s of [-1, 1]) { const wn = new THREE.Mesh(RB(L * 0.46, 0.36, 0.02, 0.06), glass); wn.position.set(-0.15, by + bh + 0.25, s * Wd * 0.451); g.add(wn); }
    const wf = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, Wd * 0.8), glass); wf.position.set(-0.15 + L * 0.26, by + bh + 0.24, 0); g.add(wf);
    const wb = wf.clone(); wb.position.x = -0.15 - L * 0.26; g.add(wb);
  }
  // wheels
  const tyre = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 24); tyre.rotateX(Math.PI / 2); const hub = new THREE.CylinderGeometry(0.19, 0.19, 0.25, 16); hub.rotateX(Math.PI / 2);
  g.userData.wheels = [];
  for (const x of [L * 0.32, -L * 0.32]) for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(x, 0.33, s * (Wd / 2 - 0.08)); w.add(new THREE.Mesh(tyre, dark)); w.add(new THREE.Mesh(hub, chrome)); const sp = box(w, 0.32, 0.05, 0.26, chrome, 0, 0, 0); g.add(w); g.userData.wheels.push(w); }
  // lights, bumpers, plate
  for (const s of [-1, 1]) { const hl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), new THREE.MeshStandardMaterial({ color: 0xfff6d0, emissive: 0xfff0b0, emissiveIntensity: 0.8 })); hl.position.set(L / 2 + 0.02, by + bh * 0.55, s * Wd * 0.33); hl.scale.set(0.5, 1, 1.3); g.add(hl);
    const tl = box(g, 0.04, 0.1, 0.3, new THREE.MeshStandardMaterial({ color: 0xd02020, emissive: 0x800000, emissiveIntensity: 0.6 }), -L / 2 - 0.01, by + bh * 0.6, s * Wd * 0.33); }
  box(g, 0.12, 0.14, Wd * 0.98, chrome, L / 2 + 0.02, by + 0.06, 0, 0.04); box(g, 0.12, 0.14, Wd * 0.98, chrome, -L / 2 - 0.02, by + 0.06, 0, 0.04);
  if (sport) { box(g, 0.04, 0.18, 0.5, sm(0xf8f8f8), L / 2 + 0.06, by + 0.18, 0); box(g, 0.1, 0.03, Wd * 0.7, dark, -L / 2 + 0.25, by + bh + 0.06, 0); const rac = box(g, L * 0.9, 0.005, 0.18, sm(0x1a1a1a), 0, by + bh + 0.003, 0); }
  shadowAll(g); g.userData.paint = paint; return g;
}

// ---------- shop ----------
const BRANDS = [['#e8302a', '#ffd21f', 'ХРУСТ'], ['#2f6ad8', '#ffffff', 'ЧИПСЫ'], ['#2aa84a', '#ffffff', 'ЛУК'], ['#ffb020', '#c8302a', 'СЫР'], ['#8a3ad8', '#ffd21f', 'ВАУ']];
const chipsMats = BRANDS.map(([bg, fg, t]) => new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.25, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, 0, w, 30); g.fillRect(0, h - 30, w, 30);
  g.fillStyle = '#f2c040'; g.beginPath(); g.ellipse(w / 2, h * 0.68, 60, 34, 0.3, 0, 7); g.fill(); g.fillStyle = fg; g.font = '800 54px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h * 0.38); }) }));
export function makeChips(i = 0) { const geo = RB(0.26, 0.34, 0.1, 0.045); const p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setZ(k, p.getZ(k) * (1 - Math.pow(Math.abs(y) / 0.17, 4) * 0.7)); } geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, chipsMats[i % chipsMats.length]); m.castShadow = true; return m; }
const colaLabel = new THREE.MeshStandardMaterial({ roughness: 0.3, map: canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#d81e1e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, h * 0.7); g.bezierCurveTo(w * 0.3, h * 0.4, w * 0.6, h * 0.95, w, h * 0.6); g.stroke(); g.fillStyle = '#fff'; g.font = '800 46px Mont'; g.textAlign = 'center'; g.fillText('КОЛА', w / 2, h * 0.45); }) });
const colaGlass = new THREE.MeshPhysicalMaterial({ color: 0x3a1a10, roughness: 0.1, transmission: 0, transparent: true, opacity: 0.92, clearcoat: 1 });
export function makeCola() { const g = new THREE.Group(); const pts = [V3(0, 0, 0), V3(0.05, 0, 0), V3(0.055, 0.02, 0), V3(0.055, 0.17, 0), V3(0.045, 0.21, 0), V3(0.02, 0.27, 0), V3(0.018, 0.3, 0), V3(0, 0.3, 0)].map((v) => new THREE.Vector2(v.x, v.y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 16), colaGlass)); const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.057, 0.057, 0.08, 16, 1, true), colaLabel); lb.position.y = 0.11; g.add(lb); cyl(g, 0.021, 0.021, 0.02, sm(0xd81e1e), 0, 0.305, 0, 10); shadowAll(g); return g; }
export function makeGum() { const m = txtMat(256, 128, (g, w, h) => { g.fillStyle = '#ff5aa8'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '800 34px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ПОДПИШИСЬ', w / 2, h * 0.42); g.font = '800 22px Mont'; g.fillText('жвачка', w / 2, h * 0.75); });
  const b = new THREE.Mesh(RB(0.16, 0.08, 0.03, 0.01), [sm(0xff5aa8), sm(0xff5aa8), sm(0xff5aa8), sm(0xff5aa8), m, sm(0xff5aa8)]); b.castShadow = true; return b; }
export function makeCart(fill = 0) { // shopping cart, handle at -x, front +x; fill 0 empty, 1 chips + cola
  const g = new THREE.Group(); const wire = metal(0xd8dde4, 0.3); const red = sm(0xd8302a); const L = 0.85, Wd = 0.55, H0 = 0.42, H1 = 0.92;
  const bars = (x0, y0, z0, x1, y1, z1, r = 0.012) => { const a = V3(x0, y0, z0), b = V3(x1, y1, z1); const d = b.clone().sub(a); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), wire); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); g.add(m); };
  for (const s of [-1, 1]) { bars(-L / 2, H1, s * Wd / 2, L / 2, H1, s * Wd / 2); bars(-L / 2, H0, s * Wd / 2, L / 2 - 0.1, H0, s * Wd / 2); for (let k = 0; k <= 5; k++) { const x = -L / 2 + k * L / 5; bars(x, H0 + (k === 5 ? 0 : 0), s * Wd / 2, x, H1, s * Wd / 2, 0.008); } }
  for (const x of [-L / 2, L / 2]) { bars(x, H1, -Wd / 2, x, H1, Wd / 2); for (let k = 0; k <= 4; k++) { const z = -Wd / 2 + k * Wd / 4; bars(x, H0, z, x, H1, z, 0.008); } }
  box(g, L, 0.02, Wd, wire, 0, H0, 0); // floor of the basket
  bars(-L / 2, H1, -Wd / 2, -L / 2 - 0.15, H1 + 0.08, -Wd / 2); bars(-L / 2, H1, Wd / 2, -L / 2 - 0.15, H1 + 0.08, Wd / 2); const hd = cyl(g, 0.025, 0.025, Wd + 0.08, red, -L / 2 - 0.16, H1 + 0.09, 0, 10); hd.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) { bars(-L / 2 + 0.05, H0, s * Wd / 2, -L / 2 + 0.05, 0.1, s * (Wd / 2 - 0.03), 0.015); bars(L / 2 - 0.08, H0, s * Wd / 2, L / 2 - 0.08, 0.1, s * (Wd / 2 - 0.03), 0.015); bars(-L / 2 + 0.05, 0.1, s * (Wd / 2 - 0.03), L / 2 - 0.08, 0.1, s * (Wd / 2 - 0.03), 0.015); }
  for (const x of [-L / 2 + 0.05, L / 2 - 0.08]) for (const s of [-1, 1]) { const w = cyl(g, 0.05, 0.05, 0.035, sm(0x1a1a1a), x, 0.05, s * (Wd / 2 - 0.03), 12); w.rotation.x = Math.PI / 2; }
  if (fill) { const r = rng(7 + fill); const pile = new THREE.Group(); pile.position.y = H0; g.add(pile); g.userData.pile = pile;
    for (let i = 0; i < 14; i++) { const c = makeChips(i); c.position.set((r() - 0.5) * (L - 0.25), 0.18 + (i % 3) * 0.17 + r() * 0.08, (r() - 0.5) * (Wd - 0.2)); c.rotation.set((r() - 0.5) * 0.8, r() * 3, (r() - 0.5) * 0.8); pile.add(c); }
    for (let i = 0; i < 8; i++) { const b = makeCola(); b.position.set((r() - 0.5) * (L - 0.25), 0.25 + r() * 0.3, (r() - 0.5) * (Wd - 0.15)); b.rotation.set((r() - 0.5) * 1.2, r() * 3, (r() - 0.5) * 1.2); pile.add(b); } }
  shadowAll(g); return g;
}
export function makeShopShelf(w = 2.4, seed = 1, kind = 'mix') { // shelf unit facing +z, back at z=0
  const g = new THREE.Group(); const r = rng(seed); const frame = sm(0xe8eaee, { roughness: 0.5 });
  box(g, w, 1.9, 0.05, frame, 0, 0.95, 0.02); for (const x of [-w / 2, w / 2]) box(g, 0.05, 1.9, 0.5, frame, x, 0.95, 0.25);
  const cols = [0xe8302a, 0x2f6ad8, 0xffc020, 0x2aa84a, 0xf07a20, 0xffffff, 0x8a3ad8];
  for (let k = 0; k < 4; k++) { const y = 0.12 + k * 0.47; box(g, w, 0.035, 0.5, frame, 0, y, 0.25); box(g, w, 0.07, 0.02, sm(k % 2 ? 0xffd21f : 0xd8302a), 0, y - 0.02, 0.5);
    let x = -w / 2 + 0.08; while (x < w / 2 - 0.12) { const bw = 0.12 + r() * 0.12, bh = 0.18 + r() * 0.2; const c = cols[Math.floor(r() * cols.length)];
      if (kind === 'chips' || (kind === 'mix' && r() < 0.3)) { const ch = makeChips(Math.floor(r() * 5)); ch.position.set(x + 0.13, y + 0.19, 0.3); ch.rotation.x = -0.15; g.add(ch); x += 0.28; continue; }
      if (kind === 'cola' || (kind === 'mix' && r() < 0.15)) { for (let j = 0; j < 2; j++) { const b = makeCola(); b.position.set(x + 0.06, y + 0.02, 0.18 + j * 0.16); g.add(b); } x += 0.13; continue; }
      const m = box(g, bw, bh, 0.28, sm(c, { roughness: 0.5 }), x + bw / 2, y + 0.02 + bh / 2, 0.24, 0.01); x += bw + 0.02; } }
  shadowAll(g); return g;
}
export function makeCheckout() { const g = new THREE.Group(); box(g, 1.8, 0.85, 0.6, sm(0xe8eaee), 0, 0.425, 0, 0.03); box(g, 1.9, 0.05, 0.66, sm(0x3a3a40), 0, 0.87, 0, 0.02);
  const belt = box(g, 1.1, 0.02, 0.4, sm(0x1a1a1a, { roughness: 0.9 }), -0.3, 0.9, 0); const reg = new THREE.Group(); reg.position.set(0.55, 0.9, -0.05); g.add(reg);
  box(reg, 0.36, 0.12, 0.3, sm(0x2a2a2e), 0, 0.06, 0, 0.02); const scr = box(reg, 0.3, 0.2, 0.03, new THREE.MeshStandardMaterial({ color: 0x5ad8ff, emissive: 0x2a8aaa, emissiveIntensity: 0.7 }), 0, 0.3, 0.02); scr.rotation.x = -0.3; cyl(reg, 0.02, 0.02, 0.18, sm(0x2a2a2e), 0, 0.15, 0.02, 8);
  // gum rack on the counter front (+z)
  const rack = new THREE.Group(); rack.position.set(-0.5, 0.25, 0.32); g.add(rack); g.userData.rack = rack; box(rack, 0.6, 0.5, 0.06, sm(0xd8302a), 0, 0.25, 0, 0.02);
  const gums = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const gm = makeGum(); gm.position.set(-0.19 + i * 0.19, 0.1 + j * 0.15, 0.05); gm.rotation.x = -0.1; rack.add(gm); gums.push(gm); } g.userData.gums = gums;
  shadowAll(g); return g; }

// ---------- bank ----------
export function makeMoneyBag(s = 1) { const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#c8b48a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(90,70,40,${Math.random() * 0.2})`; c.fillRect(Math.random() * w, Math.random() * h, 3, 1); } c.fillStyle = '#2a8a3a'; c.font = '800 120px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', w * 0.25, h * 0.55); c.fillText('$', w * 0.75, h * 0.55); }) });
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), m); b.scale.set(1, 1.05, 0.9); b.position.y = 0.2; g.add(b); const n = cyl(g, 0.06, 0.12, 0.12, m, 0, 0.44, 0, 12); const tie = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 6, 14), sm(0x8a5a2a)); tie.rotation.x = Math.PI / 2; tie.position.y = 0.42; g.add(tie);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), m); top.position.y = 0.52; top.scale.y = 0.6; g.add(top); g.scale.setScalar(s); shadowAll(g); return g; }
export function makeGold() { const g = new THREE.Group(); const m = metal(0xf0c030, 0.25); const geo = new THREE.CylinderGeometry(0.06, 0.09, 0.07, 4); geo.rotateY(Math.PI / 4); geo.scale(2.2, 1, 1);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) { const b = new THREE.Mesh(geo, m); b.position.set((j - (2 - i) / 2) * 0.3, 0.035 + i * 0.07, 0); g.add(b); } shadowAll(g); return g; }
export function makeVaultDoor() { const g = new THREE.Group(); const st = metal(0x9aa0a8, 0.35);
  const d = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.25, 40), st); d.rotation.x = Math.PI / 2; g.add(d); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 10, 40), metal(0x6a7078, 0.3)); g.add(rim);
  const hub = cyl(g, 0.2, 0.2, 0.15, metal(0xc8ccd2, 0.25), 0, 0, 0.18, 20); hub.rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) { const sp = cyl(g, 0.03, 0.03, 0.9, metal(0xc8ccd2, 0.25), 0, 0, 0.25, 8); sp.rotation.z = i * Math.PI / 3; }
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; const bolt = cyl(g, 0.05, 0.05, 0.08, metal(0x6a7078), Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0.14, 10); bolt.rotation.x = Math.PI / 2; }
  shadowAll(g); return g; }
export function makeBankCounter(w = 3.2) { const g = new THREE.Group(); box(g, w, 1.05, 0.6, sm(0x8a5a3a, { roughness: 0.5 }), 0, 0.525, 0, 0.02); box(g, w + 0.1, 0.06, 0.7, sm(0x2a2a2e, { roughness: 0.3 }), 0, 1.08, 0, 0.02);
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0xd8f0ff, roughness: 0.05, transparent: true, opacity: 0.25 }); const gl = box(g, w, 0.7, 0.02, glassM, 0, 1.46, -0.1); gl.castShadow = false;
  for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 3) box(g, 0.05, 0.75, 0.05, metal(0xd8b040, 0.3), x, 1.47, -0.1);
  shadowAll(g); gl.castShadow = false; return g; }
export function makeColumn(h = 3.6) { const g = new THREE.Group(); const m = sm(0xf2ece0, { roughness: 0.6 }); cyl(g, 0.22, 0.24, h - 0.4, m, 0, h / 2, 0, 20); box(g, 0.6, 0.2, 0.6, m, 0, 0.1, 0); box(g, 0.6, 0.2, 0.6, m, 0, h - 0.1, 0); shadowAll(g); return g; }

// ---------- bedroom / classroom ----------
export function makeBed() { const g = new THREE.Group(); const wood = sm(0x9a6a3a, { roughness: 0.7 });
  box(g, 2.1, 0.3, 1.05, wood, 0, 0.25, 0, 0.03); box(g, 0.08, 0.95, 1.1, wood, -1.06, 0.5, 0, 0.03); box(g, 0.08, 0.6, 1.1, wood, 1.06, 0.35, 0, 0.03);
  box(g, 2.0, 0.2, 0.98, sm(0xf4f4f0), 0, 0.5, 0, 0.06); const pil = box(g, 0.45, 0.14, 0.7, sm(0xffffff), -0.75, 0.66, 0, 0.06);
  const blanket = new THREE.Mesh(RB(1.45, 0.16, 1.06, 0.07), new THREE.MeshStandardMaterial({ roughness: 0.85, map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#4a8ae8'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd21f'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) { c.beginPath(); c.arc(i * 32 + 16, j * 32 + 16, 7, 0, 7); c.fill(); } }) }));
  blanket.position.set(0.28, 0.66, 0); g.add(blanket); g.userData.blanket = blanket; shadowAll(g); return g; }
export function makeAlarm() { // twin-bell alarm clock, face +z, sits on y=0
  const g = new THREE.Group(); const red = sm(0xe8302a, { roughness: 0.35, metalness: 0.2 }); const steel = metal(0xd0d0d0, 0.25);
  const body = cyl(g, 0.15, 0.15, 0.1, red, 0, 0.2, 0, 28); body.rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.13, 28), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(128, 128, 128, 0, 7); c.fill(); c.fillStyle = '#222'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.beginPath(); c.arc(128 + Math.sin(a) * 104, 128 - Math.cos(a) * 104, i % 3 ? 5 : 9, 0, 7); c.fill(); } }) }));
  face.position.set(0, 0.2, 0.051); g.add(face);
  const hands = []; for (const [L, w] of [[0.07, 0.014], [0.105, 0.009]]) { const hp = new THREE.Group(); hp.position.set(0, 0.2, 0.056); g.add(hp); const hh = box(hp, w, L, 0.004, sm(0x111111), 0, L / 2, 0); hands.push(hp); } g.userData.hands = hands;
  const bells = []; for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), steel); b.position.set(s * 0.1, 0.33, 0); b.rotation.z = -s * 0.5; g.add(b); bells.push(b); }
  const ham = new THREE.Group(); ham.position.set(0, 0.34, -0.02); g.add(ham); cyl(ham, 0.008, 0.008, 0.08, steel, 0, 0.04, 0, 6); const hb = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), steel); hb.position.y = 0.08; ham.add(hb); g.userData.ham = ham;
  for (const s of [-1, 1]) { const l = cyl(g, 0.012, 0.012, 0.12, steel, s * 0.09, 0.06, 0, 6); l.rotation.z = s * 0.4; }
  shadowAll(g); return g; }
export function makeNightstand() { const g = new THREE.Group(); box(g, 0.5, 0.55, 0.45, sm(0xd8b080, { roughness: 0.6 }), 0, 0.275, 0, 0.02); box(g, 0.42, 0.18, 0.02, sm(0xc89a6a), 0, 0.36, 0.23); const k = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), metal(0xd8b040)); k.position.set(0, 0.36, 0.25); g.add(k); shadowAll(g); return g; }
export function makeDesk(col = 0xd8b080) { const g = new THREE.Group(); const m = sm(col, { roughness: 0.6 }); box(g, 1.0, 0.05, 0.55, m, 0, 0.66, 0, 0.01); for (const x of [-0.45, 0.45]) for (const z of [-0.22, 0.22]) box(g, 0.045, 0.66, 0.045, metal(0x5a5a60), x, 0.33, z); shadowAll(g); return g; }
export function makeStool(h = 0.43) { const g = new THREE.Group(); box(g, 0.4, 0.04, 0.38, sm(0xd8b080), 0, h, 0, 0.01); box(g, 0.4, 0.4, 0.03, sm(0xd8b080), 0, h + 0.25, -0.18, 0.01); for (const x of [-0.17, 0.17]) for (const z of [-0.16, 0.16]) box(g, 0.03, h, 0.03, metal(0x5a5a60), x, h / 2, z); shadowAll(g); return g; }
export function makeBoard(w = 3.2, h = 1.3) { // blackboard; userData.canvas for drawing chalk
  const g = new THREE.Group(); const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); b.position.z = 0.03; g.add(b);
  const fr = sm(0x9a6a3a); box(g, w + 0.12, 0.06, 0.06, fr, 0, h / 2, 0.03); box(g, w + 0.12, 0.06, 0.06, fr, 0, -h / 2, 0.03); box(g, 0.06, h, 0.06, fr, -w / 2, 0, 0.03); box(g, 0.06, h, 0.06, fr, w / 2, 0, 0.03); box(g, w, 0.04, 0.12, fr, 0, -h / 2 - 0.04, 0.08);
  g.userData.c = c; g.userData.t = t; shadowAll(g); return g; }
export function makeBook(col = 0x2f6ad8, title = null, s = 1) { const g = new THREE.Group(); const cover = title ? txtMat(256, 340, (c, w, h) => { c.fillStyle = '#' + new THREE.Color(col).getHexString(); c.fillRect(0, 0, w, h); c.fillStyle = '#ffd21f'; c.font = '800 34px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(title, w / 2, h * 0.3); c.fillStyle = '#fff'; c.font = '800 120px Mont'; c.fillText('∑', w / 2, h * 0.65); }) : sm(col);
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.34), [sm(col), sm(col), cover, sm(0xf4f0e4), sm(0xf4f0e4), sm(0xf4f0e4)]); g.add(m); g.scale.setScalar(s); shadowAll(g); return g; }
export function makeOpenBook(s = 1) { // open book lying flat, pages flip via userData.page (0..1)
  const g = new THREE.Group(); const cov = sm(0x2f6ad8); const paper = txtMat(256, 340, (c, w, h) => { c.fillStyle = '#fbf8ee'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(30,30,40,0.55)'; for (let y = 30; y < h - 20; y += 18) c.fillRect(20, y, w - 40 - (y % 54 ? 0 : 60), 5); });
  for (const s2 of [-1, 1]) { box(g, 0.27, 0.012, 0.36, cov, s2 * 0.14, 0.006, 0); const p = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.03, 0.34), [paper, paper, paper, paper, paper, paper]); p.position.set(s2 * 0.13, 0.027, 0); g.add(p); }
  const piv = new THREE.Group(); piv.position.y = 0.045; g.add(piv); const pg = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.34), new THREE.MeshStandardMaterial({ map: paper.map, side: THREE.DoubleSide })); pg.rotation.x = -Math.PI / 2; pg.position.x = 0.125; piv.add(pg); g.userData.page = piv;
  g.scale.setScalar(s); shadowAll(g); return g; }

// ---------- city props ----------
export function makeLamp() { const g = new THREE.Group(); const m = metal(0x2a3a3a, 0.5); cyl(g, 0.06, 0.09, 4.2, m, 0, 2.1, 0, 10); const arm = cyl(g, 0.04, 0.04, 0.9, m, 0, 4.15, 0.4, 8); arm.rotation.x = Math.PI / 2;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.2, 14, 1, true), m); head.position.set(0, 4.05, 0.85); g.add(head);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xffd890, emissiveIntensity: 0 })); bulb.position.set(0, 3.97, 0.85); g.add(bulb); g.userData.bulb = bulb.material; shadowAll(g); return g; }
export function makeHydrant() { const g = new THREE.Group(); const m = sm(0xd8302a, { roughness: 0.4 }); cyl(g, 0.11, 0.13, 0.55, m, 0, 0.28, 0, 14); const d = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 8, 0, 7, 0, Math.PI / 2), m); d.position.y = 0.55; g.add(d); for (const s of [-1, 1]) { const n = cyl(g, 0.05, 0.05, 0.12, m, s * 0.15, 0.38, 0, 10); n.rotation.z = Math.PI / 2; } shadowAll(g); return g; }
export function makeBench() { const g = new THREE.Group(); const w = sm(0x9a6a3a); for (let i = 0; i < 3; i++) box(g, 1.6, 0.04, 0.12, w, 0, 0.45, -0.15 + i * 0.14, 0.01); for (let i = 0; i < 2; i++) box(g, 1.6, 0.12, 0.04, w, 0, 0.65 + i * 0.16, -0.25, 0.01); for (const x of [-0.7, 0.7]) { box(g, 0.05, 0.45, 0.4, metal(0x2a2a2a), x, 0.22, 0); box(g, 0.05, 0.45, 0.05, metal(0x2a2a2a), x, 0.65, -0.26); } shadowAll(g); return g; }
export function makePigeon() { const g = new THREE.Group(); const grey = sm(0x8a909a, { roughness: 0.8 }); const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), grey); b.scale.set(1.5, 1, 1); g.add(b);
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), sm(0x6a7a8a)); h.position.set(0.12, 0.07, 0); g.add(h); const bk = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.05, 6), sm(0xe8a030)); bk.rotation.z = -Math.PI / 2; bk.position.set(0.18, 0.065, 0); g.add(bk);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 4), sm(0x111111)); e.position.set(0.15, 0.085, s * 0.03); g.add(e); }
  const wings = []; for (const s of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(0, 0.04, s * 0.06); g.add(piv); const w = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.22), grey); w.position.z = s * 0.11; piv.add(w); wings.push(piv); }
  const tail = box(g, 0.1, 0.01, 0.07, sm(0x5a606a), -0.15, 0.02, 0); g.userData.wings = wings; shadowAll(g); return g; }
export function makeTreeR(h, seed) { const g = new THREE.Group(); const r = rng(seed); cyl(g, 0.08, 0.12, h * 0.5, sm(0x6a4a2a), 0, h * 0.25, 0, 10);
  for (let k = 0; k < 5; k++) { const s = h * (0.2 + r() * 0.08); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 3), sm(new THREE.Color(0x4f9a3a).offsetHSL(0, 0, (r() - 0.5) * 0.1), { roughness: 0.8 })); b.position.set((r() - 0.5) * h * 0.3, h * (0.55 + r() * 0.2), (r() - 0.5) * h * 0.25); g.add(b); }
  shadowAll(g); return g; }

// ---------- hero gear ----------
export function makeWatch() { // wristwatch around the forearm (y axis), face toward +z; userData.faceMat (emissive glow), hands
  const g = new THREE.Group(); const gold = metal(0xf2c040, 0.25);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.083, 0.07, 20, 1, true), sm(0x3a2a1a, { side: THREE.DoubleSide })); g.add(band);
  const cs = cyl(g, 0.075, 0.075, 0.035, gold, 0, 0, 0.085, 24); cs.rotation.x = Math.PI / 2;
  const fm = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x5ad8ff, emissiveIntensity: 0.0, map: canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#eaf8ff'; c.beginPath(); c.arc(64, 64, 64, 0, 7); c.fill(); c.fillStyle = '#1a2a3a'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.beginPath(); c.arc(64 + Math.sin(a) * 50, 64 - Math.cos(a) * 50, i % 3 ? 3 : 6, 0, 7); c.fill(); } }) });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.065, 24), fm); face.position.z = 0.104; g.add(face);
  const hands = []; for (const [L, w] of [[0.035, 0.008], [0.055, 0.005]]) { const hp = new THREE.Group(); hp.position.z = 0.107; g.add(hp); box(hp, w, L, 0.003, sm(0x111111), 0, L / 2, 0); hands.push(hp); }
  const btn = cyl(g, 0.014, 0.014, 0.03, gold, 0.085, 0, 0.085, 10); btn.rotation.z = Math.PI / 2; g.userData.btn = btn;
  g.userData.faceMat = fm; g.userData.hands = hands; shadowAll(g); return g; }
export function makeCape() { // cloth plane hanging from the shoulders (attach to spine), deformed per frame by userData.wave(t, amt)
  const W = 0.62, L = 0.95, NX = 8, NY = 12; const geo = new THREE.PlaneGeometry(W, L, NX, NY); geo.translate(0, -L / 2, 0); const base = geo.attributes.position.array.slice();
  const m = new THREE.MeshStandardMaterial({ color: 0xd8202a, roughness: 0.55, side: THREE.DoubleSide }); const c = new THREE.Mesh(geo, m); c.castShadow = true;
  c.userData.wave = (t, amt = 1, lift = 0) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = base[i * 3], y = base[i * 3 + 1]; const d = -y / L; const sw = Math.sin(t * 7 - d * 4 + x * 3) * 0.07 * d * amt;
      p.setXYZ(i, x * (1 + d * 0.5), y * (1 - lift * d * 0.25), -0.02 - d * d * (0.1 + lift * 0.5) - sw - Math.sin(x / W * Math.PI) * 0.0); } p.needsUpdate = true; geo.computeVertexNormals(); };
  c.userData.wave(0, 0); return c; }
export function makeEmblem() { const m = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.5, map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#ffd21f'; c.beginPath(); c.arc(128, 128, 120, 0, 7); c.fill(); c.lineWidth = 14; c.strokeStyle = '#d8202a'; c.stroke(); c.strokeStyle = '#1a1a1a'; c.lineWidth = 16; c.beginPath(); c.arc(128, 128, 70, 0, 7); c.stroke(); c.lineCap = 'round'; c.beginPath(); c.moveTo(128, 128); c.lineTo(128, 78); c.moveTo(128, 128); c.lineTo(160, 140); c.stroke(); }) });
  return new THREE.Mesh(new THREE.CircleGeometry(0.11, 24), m); }
export function makeDonut() { const g = new THREE.Group(); const d = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.032, 10, 20), sm(0xd8a060)); d.rotation.x = Math.PI / 2; g.add(d); const ic = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.033, 10, 20, Math.PI * 2), sm(0xff7ab8)); ic.rotation.x = Math.PI / 2; ic.position.y = 0.01; ic.scale.set(1, 1, 0.7); g.add(ic); shadowAll(g); return g; }
export function makeCup() { const g = new THREE.Group(); cyl(g, 0.05, 0.038, 0.14, sm(0xffffff), 0, 0.07, 0, 16); cyl(g, 0.052, 0.052, 0.05, sm(0x8a5a3a), 0, 0.08, 0, 16); cyl(g, 0.054, 0.054, 0.02, sm(0x2a2a2a), 0, 0.15, 0, 16); shadowAll(g); return g; }
export function makeRope() { const g = new THREE.Group(); const m = sm(0xc8a060, { roughness: 0.9 }); const rings = []; for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.028, 8, 28), m); r.rotation.x = Math.PI / 2 + (i % 2 ? 0.12 : -0.12); r.position.y = 0.55 + i * 0.16; r.scale.set(1.25, 0.75, 1); g.add(r); rings.push(r); } g.userData.rings = rings; shadowAll(g); return g; }
export function makeFlameTex() { return canvasTex(128, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h * 0.7, 2, w / 2, h * 0.62, h * 0.5); gr.addColorStop(0, 'rgba(255,250,200,1)'); gr.addColorStop(0.25, 'rgba(255,200,60,0.95)'); gr.addColorStop(0.55, 'rgba(255,100,20,0.75)'); gr.addColorStop(1, 'rgba(200,30,0,0)'); g.fillStyle = gr;
  g.beginPath(); g.moveTo(w / 2, 4); g.bezierCurveTo(w * 0.85, h * 0.4, w * 1.0, h * 0.7, w / 2, h - 4); g.bezierCurveTo(0, h * 0.7, w * 0.15, h * 0.4, w / 2, 4); g.fill(); }); }
export function makeMask() { // superhero eye mask: dark-red band in front of the eyes (attach to head, face centre y = 0.3)
  const m = new THREE.MeshStandardMaterial({ transparent: true, side: THREE.DoubleSide, roughness: 0.5, map: canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#b8141e'; c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.46, h * 0.42, 0, 0, 7); c.fill(); c.globalCompositeOperation = 'destination-out'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(w / 2 + s * w * 0.164, h * 0.5, w * 0.07, h * 0.3, 0, 0, 7); c.fill(); } }) });
  const geo = new THREE.SphereGeometry(0.312, 32, 8, Math.PI * 1.12, Math.PI * 0.76, Math.PI * 0.38, Math.PI * 0.2); geo.scale(1, 1.07, 0.96); const ms = new THREE.Mesh(geo, m); ms.rotation.y = Math.PI; ms.renderOrder = 3; return ms; }
