// Models for «Убежище в школе»: classroom furniture (desks, chairs, blackboard, clock, windows), biology room (skeleton,
// plants, aquarium, posters), informatics (PCs), secret room (beams, ladder, beanbag, lamp, shelf, LED strips, gaming chairs), hand props.
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ---------- textures ----------
// painted school wall: lower oil-paint panel + upper whitewash (v = 0 at the floor)
export const paintedWall = (low = '#5f9a7a', high = '#efe6cf', seed = 3) => canvasTex(1024, 1024, (g, w, h) => { const r = rng(seed); const split = h * 0.55;
  g.fillStyle = high; g.fillRect(0, 0, w, split); g.fillStyle = low; g.fillRect(0, split, w, h - split);
  for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 140; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, r() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(60,50,30,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  for (let i = 0; i < 4000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, split - 6, w, 12); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, split - 6, w, 3);
  g.strokeStyle = 'rgba(40,40,40,0.18)'; g.lineWidth = 2; for (let i = 0; i < 14; i++) { const x = r() * w, y = split + 30 + r() * (h - split - 60); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 + r() * 60, y + (r() - 0.5) * 8); g.stroke(); } // scuffs
  g.fillStyle = '#3a2a1a'; g.fillRect(0, h - 36, w, 36); }, [1, 1]);
export const parquetTex = () => { const c = canvasTex(1024, 1024, (g, w, h) => { const r = rng(12); const L = 256, Wd = 64;
  for (let y = -L; y < h + L; y += Wd) for (let x = -L; x < w + L; x += L) { g.save(); g.translate(x + ((y / Wd) % 2) * L / 2, y); g.rotate(Math.PI / 4); const v = Math.floor(r() * 4);
    g.fillStyle = ['#b8854c', '#a8743e', '#c49358', '#9c6a38'][v]; g.fillRect(0, 0, L * 0.7, Wd * 0.7); for (let k = 0; k < 6; k++) { g.strokeStyle = `rgba(60,30,10,${0.08 + r() * 0.12})`; g.lineWidth = 1 + r() * 2; g.beginPath(); const yy = r() * Wd * 0.7; g.moveTo(0, yy); g.lineTo(L * 0.7, yy + (r() - 0.5) * 6); g.stroke(); }
    g.strokeStyle = 'rgba(40,20,8,0.55)'; g.lineWidth = 3; g.strokeRect(0, 0, L * 0.7, Wd * 0.7); g.restore(); }
  for (let i = 0; i < 3000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)'; g.fillRect(r() * w, r() * h, 2, 2); } }); return c; };
export const linoTex = (a = '#c8d4dc', b = '#a8b8c4') => canvasTex(512, 512, (g, w, h) => { const r = rng(4); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * 128, j * 128, 128, 128); }
  for (let i = 0; i < 2000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'; g.fillRect(r() * w, r() * h, 2, 2); } });

// ---------- classroom ----------
// school desk: student sits at +z, faces -z (rotate group). top at y = 0.55
export function makeDesk(seed = 1, stuff = true) {
  const g = new THREE.Group(); const top = sm(0xd8b07a, { roughness: 0.6 }), frame = metal(0x3a6a8a, 0.45), edge = sm(0x6a4a2a);
  box(g, 0.85, 0.035, 0.48, top, 0, 0.55, 0, 0.012); box(g, 0.86, 0.02, 0.49, edge, 0, 0.528, 0, 0.005);
  for (const s of [-1, 1]) { box(g, 0.035, 0.53, 0.035, frame, s * 0.38, 0.265, -0.18); box(g, 0.035, 0.53, 0.035, frame, s * 0.38, 0.265, 0.18); box(g, 0.035, 0.035, 0.4, frame, s * 0.38, 0.06, 0); }
  box(g, 0.78, 0.02, 0.34, sm(0x5a8aaa), 0, 0.43, -0.04); // shelf
  if (stuff) { const r = rng(seed); const nb = box(g, 0.24, 0.012, 0.18, sm([0x3a7ad8, 0xe8502a, 0x3aa85a][seed % 3]), (r() - 0.5) * 0.3, 0.574, 0.03); nb.rotation.y = (r() - 0.5) * 0.5;
    const pen = cyl(g, 0.008, 0.008, 0.16, sm(0x2a4ad8), 0.22, 0.577, 0.08, 6); pen.rotation.z = Math.PI / 2; pen.rotation.y = 0.4; }
  shadowAll(g); return g;
}
// school chair: seat top y = 0.33, backrest at +z
export function makeSchoolChair() {
  const g = new THREE.Group(); const wood = sm(0xc89a5a, { roughness: 0.6 }), frame = metal(0x3a6a8a, 0.45);
  box(g, 0.38, 0.03, 0.36, wood, 0, 0.33, 0, 0.01); box(g, 0.38, 0.18, 0.025, wood, 0, 0.56, 0.17, 0.01);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.025, 0.32, 0.025, frame, sx * 0.16, 0.16, sz * 0.15);
  for (const sx of [-1, 1]) box(g, 0.025, 0.28, 0.025, frame, sx * 0.16, 0.47, 0.16);
  shadowAll(g); return g;
}
export function boardTex() { return canvasTex(1536, 600, (g, w, h) => { const r = rng(3); g.fillStyle = '#1f3a2c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 30; i++) { const x = r() * w, y = r() * h, rad = 60 + r() * 200; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(220,230,220,0.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  g.fillStyle = 'rgba(240,245,240,0.88)'; g.strokeStyle = 'rgba(240,245,240,0.85)'; g.lineWidth = 6; g.lineCap = 'round';
  g.font = '800 70px Mont'; g.fillText('3x² + 7x − 12 = 0', 80, 120); g.fillText('D = b² − 4ac', 80, 230); g.fillText('x₁,₂ = ?', 80, 340);
  g.font = '800 58px Mont'; g.fillText('sin²α + cos²α = 1', 760, 120); g.fillText('√144 = 12', 760, 220);
  g.beginPath(); g.moveTo(820, 520); g.lineTo(820, 290); g.moveTo(780, 480); g.lineTo(1200, 480); g.stroke(); g.beginPath(); for (let x = 0; x <= 360; x += 6) { const y = 480 - Math.pow((x - 180) / 60, 2) * 18 - 20; x ? g.lineTo(820 + x, y) : g.moveTo(820 + x, y); } g.stroke();
  g.font = '800 34px Mont'; g.fillStyle = 'rgba(255,230,120,0.85)'; g.save(); g.translate(1330, 560); g.rotate(-0.08); g.fillText('ПОДПИШИСЬ ★', 0, 0); g.restore();
  g.fillStyle = 'rgba(240,245,240,0.6)'; g.font = '800 40px Mont'; g.fillText('Д/З: №245, 246', 80, 470); }); }
export function makeBlackboard() {
  const g = new THREE.Group(); const fr = sm(0x8a5a32); box(g, 3.1, 1.3, 0.06, fr, 0, 0, -0.02, 0.02);
  const b = new THREE.Mesh(new THREE.PlaneGeometry(2.95, 1.15), new THREE.MeshStandardMaterial({ map: boardTex(), roughness: 0.95 })); b.position.z = 0.012; g.add(b);
  box(g, 3.0, 0.04, 0.1, fr, 0, -0.67, 0.05); for (let i = 0; i < 3; i++) box(g, 0.08, 0.02, 0.02, sm(0xffffff), -1.0 + i * 0.12, -0.64, 0.05); box(g, 0.18, 0.05, 0.07, sm(0x6a4a2a), 1.1, -0.62, 0.05);
  shadowAll(g); return g;
}
export function makeClock() {
  const g = new THREE.Group(); const face = canvasTex(256, 256, (c, w) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.fillStyle = '#111'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; c.save(); c.translate(128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100); c.rotate(a); c.fillRect(-4, -12, 8, 24); c.restore(); } });
  cyl(g, 0.24, 0.24, 0.05, sm(0xd03a2a), 0, 0, 0, 32).rotation.x = Math.PI / 2; const f = new THREE.Mesh(new THREE.CircleGeometry(0.21, 32), new THREE.MeshStandardMaterial({ map: face, roughness: 0.5 })); f.position.z = 0.027; g.add(f);
  const hands = []; for (const [l, w] of [[0.12, 0.022], [0.17, 0.014]]) { const h = new THREE.Group(); box(h, w, l, 0.006, sm(0x111111), 0, l / 2 - 0.02, 0); h.position.z = 0.033; g.add(h); hands.push(h); }
  g.userData.hands = hands; shadowAll(g); return g;
}
export function makeTeacherDesk() {
  const g = new THREE.Group(); const w = sm(0x8a5a32, { roughness: 0.6 }); box(g, 1.3, 0.05, 0.6, w, 0, 0.72, 0, 0.015); box(g, 0.05, 0.7, 0.58, w, -0.62, 0.35, 0); box(g, 0.4, 0.7, 0.58, w, 0.43, 0.35, 0, 0.01); box(g, 1.2, 0.4, 0.03, w, 0, 0.5, -0.27);
  for (let i = 0; i < 3; i++) box(g, 0.08, 0.02, 0.02, metal(0xc8a040), 0.43, 0.6 - i * 0.2, 0.3);
  const r = rng(5); for (let i = 0; i < 4; i++) box(g, 0.28, 0.035, 0.2, sm([0x2a5ad8, 0xd83a2a, 0x3a9a4a, 0xe8c030][i]), -0.3 + r() * 0.05, 0.765 + i * 0.036, -0.05 + r() * 0.04, 0.005);
  const apple = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), sm(0xd8302a, { roughness: 0.4 })); apple.position.set(0.3, 0.79, 0.05); g.add(apple); cyl(g, 0.004, 0.004, 0.03, sm(0x4a2a10), 0.3, 0.85, 0.05, 5);
  shadowAll(g); return g;
}
// window on a back wall (faces +z): frame + glowing sky glass
let skyGlassT = null;
export function makeWindow(w = 1.3, h = 1.6) {
  if (!skyGlassT) skyGlassT = canvasTex(256, 512, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#5aa0e8'); gr.addColorStop(0.7, '#bfe0f8'); gr.addColorStop(1, '#e8f4e0'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,255,255,0.9)'; for (const [x, y, r] of [[60, 120, 40], [100, 110, 50], [140, 125, 36], [190, 260, 30], [220, 250, 40]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.fillStyle = '#5a9a4a'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(20 + i * 48, H - 40, 50, 0, 7); c.fill(); } c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.moveTo(0, 60); c.lineTo(90, 0); c.lineTo(140, 0); c.lineTo(0, 120); c.fill(); });
  const g = new THREE.Group(); const fr = sm(0xf4f4f0, { roughness: 0.5 });
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: skyGlassT, toneMapped: true })); g.add(gl);
  box(g, w + 0.12, 0.08, 0.1, fr, 0, h / 2 + 0.02, 0.03); box(g, w + 0.12, 0.08, 0.1, fr, 0, -h / 2 - 0.02, 0.03); for (const s of [-1, 1]) box(g, 0.08, h + 0.12, 0.1, fr, s * (w / 2 + 0.02), 0, 0.03);
  box(g, 0.05, h, 0.06, fr, 0, 0, 0.03); box(g, w, 0.05, 0.06, fr, 0, h * 0.22, 0.03); box(g, w + 0.3, 0.05, 0.22, fr, 0, -h / 2 - 0.07, 0.1);
  g.traverse((o) => { if (o.isMesh && o !== gl) { o.castShadow = true; o.receiveShadow = true; } }); return g;
}
export function makeLampPanel() { const g = new THREE.Group(); box(g, 1.1, 0.05, 0.35, sm(0xe0e0e0), 0, 0, 0); const p = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.27), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e0, emissiveIntensity: 1.2 })); p.rotation.x = Math.PI / 2; p.position.y = -0.027; g.add(p); return g; }
export function makeBackpack(col = 0x2a8ad8) {
  const g = new THREE.Group(); const m = sm(col, { roughness: 0.8 }); box(g, 0.3, 0.36, 0.16, m, 0, 0.18, 0, 0.06); box(g, 0.24, 0.16, 0.06, sm(col, { roughness: 0.8 }), 0, 0.12, 0.09, 0.03); box(g, 0.2, 0.02, 0.02, metal(0xdddddd), 0, 0.22, 0.125);
  shadowAll(g); return g;
}
export function makePosterTex(title, draw, bg = '#f8f0d8') { return canvasTex(400, 520, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = '#1a1a1a'; c.lineWidth = 10; c.strokeRect(5, 5, W - 10, H - 10); c.fillStyle = '#1a1a1a'; c.font = '800 46px Mont'; c.textAlign = 'center'; c.fillText(title, W / 2, 66); draw(c, W, H); }); }
export function makePoster(tex, w = 0.5, h = 0.65) { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })); g.add(p); p.receiveShadow = true; return g; }

// ---------- biology ----------
export function makeSkeleton() {
  const g = new THREE.Group(); const b = sm(0xf2ead2, { roughness: 0.6 }); const S = (r, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), b); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); return m; };
  const L = (x0, y0, x1, y1, r = 0.022, z = 0) => { const a = V3(x0, y0, z), c = V3(x1, y1, z); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, a.distanceTo(c), 8), b); m.position.copy(a).add(c).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), c.clone().sub(a).normalize()); g.add(m); S(r * 1.4, x0, y0, z); S(r * 1.4, x1, y1, z); };
  // stand
  cyl(g, 0.22, 0.24, 0.04, metal(0x3a3a3a), 0, 0.02, 0, 20); cyl(g, 0.015, 0.015, 1.45, metal(0x6a6a6a), 0, 0.74, -0.08, 8);
  S(0.13, 0, 1.58, 0, 1, 1.1, 1.05); const jaw = S(0.08, 0, 1.47, 0.04, 1.1, 0.6, 1); const eyeM = sm(0x1a1a1a); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), eyeM); e.position.set(s * 0.05, 1.6, 0.11); g.add(e); }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.04, 3), eyeM); nose.position.set(0, 1.54, 0.125); nose.rotation.x = Math.PI; g.add(nose);
  for (let i = 0; i < 6; i++) box(g, 0.018, 0.022, 0.01, sm(0xffffff), -0.045 + i * 0.018, 1.48, 0.12);
  for (let i = 0; i < 12; i++) S(0.024, 0, 1.4 - i * 0.05, -0.05);
  for (let i = 0; i < 6; i++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(0.13 - Math.abs(i - 2) * 0.008, 0.012, 6, 20, Math.PI * 1.7), b); rib.rotation.set(Math.PI / 2 + 0.25, 0, Math.PI * 0.65); rib.position.set(0, 1.32 - i * 0.05, -0.02); rib.scale.set(1, 0.8, 1); g.add(rib); }
  box(g, 0.03, 0.2, 0.02, b, 0, 1.24, 0.08); S(0.12, 0, 0.88, -0.02, 1.4, 0.6, 0.8); // pelvis
  for (const s of [-1, 1]) { L(s * 0.16, 1.36, s * 0.24, 1.08, 0.02); L(s * 0.24, 1.08, s * 0.27, 0.84, 0.017); S(0.035, s * 0.28, 0.8, 0.02, 1, 1.4, 0.6); L(s * 0.09, 0.84, s * 0.1, 0.46, 0.026); L(s * 0.1, 0.46, s * 0.1, 0.1, 0.022); S(0.05, s * 0.1, 0.06, 0.05, 0.8, 0.5, 1.6); }
  L(-0.17, 1.38, 0.17, 1.38, 0.013); g.userData.jaw = jaw; shadowAll(g); return g;
}
export function makePlant(seed = 1, h = 0.5) {
  const g = new THREE.Group(); const r = rng(seed); cyl(g, 0.12, 0.09, 0.2, sm(0xc8603a), 0, 0.1, 0, 16); cyl(g, 0.11, 0.11, 0.02, sm(0x3a2a1a), 0, 0.2, 0, 16);
  const lm = sm(0x3a9a3a, { roughness: 0.6 }); for (let i = 0; i < 9; i++) { const a = i * 2.4; const l = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 6), lm); l.scale.set(0.5, 1.8 * h / 0.5, 0.25); l.position.set(Math.cos(a) * 0.06, 0.2 + h * 0.4 + r() * 0.08, Math.sin(a) * 0.06); l.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5); g.add(l); }
  shadowAll(g); return g;
}
export function makeAquarium() {
  const g = new THREE.Group(); box(g, 0.8, 0.05, 0.4, sm(0x2a2a2a), 0, 0.025, 0); const w = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.36), new THREE.MeshStandardMaterial({ color: 0x6ad0ff, transparent: true, opacity: 0.45, roughness: 0.1 })); w.position.y = 0.26; g.add(w);
  box(g, 0.76, 0.04, 0.36, sm(0xe8d8a0), 0, 0.07, 0); const fish = []; for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), sm([0xff8a2a, 0xffd21f, 0xff4a6a][i])); f.scale.set(1.6, 1, 0.6); g.add(f); fish.push(f); }
  for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.22, 5), sm(0x2a9a4a)); s.position.set(-0.3 + i * 0.18, 0.18, -0.1); g.add(s); }
  g.userData.fish = fish; return g;
}
export function makeJar(col = 0xa8d870) { const g = new THREE.Group(); const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 14), new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: 0.6, roughness: 0.1 })); gl.position.y = 0.1; g.add(gl); cyl(g, 0.072, 0.072, 0.03, metal(0x8a8a8a), 0, 0.215, 0, 14); const thing = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), sm(0xd8c8a0)); thing.position.y = 0.08; thing.scale.set(1, 1.5, 0.8); g.add(thing); return g; }
export function makeMicroscope() { const g = new THREE.Group(); const k = sm(0x2a2a2a), w = sm(0xf0f0f0); box(g, 0.16, 0.025, 0.2, k, 0, 0.012, 0); const arm = box(g, 0.035, 0.24, 0.04, w, 0, 0.14, -0.06); arm.rotation.x = 0.2; const tube = cyl(g, 0.025, 0.02, 0.16, k, 0, 0.24, 0.0, 10); tube.rotation.x = -0.4; box(g, 0.1, 0.012, 0.08, k, 0, 0.09, 0.03); shadowAll(g); return g; }
export function makeLabTable(w = 1.4) { const g = new THREE.Group(); box(g, w, 0.05, 0.6, sm(0x2a2a2a, { roughness: 0.4 }), 0, 0.72, 0, 0.01); for (const sx of [-1, 1]) box(g, 0.06, 0.7, 0.55, sm(0xe8e8e0), sx * (w / 2 - 0.05), 0.35, 0); box(g, w - 0.1, 0.4, 0.03, sm(0xe8e8e0), 0, 0.45, -0.27); shadowAll(g); return g; }

// ---------- informatics ----------
export function screenCanvas(w = 256, h = 160) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.c = c; return t; }
// PC: monitor (faces +z) + keyboard + tower; origin on the desk top
export function makePC(tex, col = 0xe8e4dc) {
  const g = new THREE.Group(); const body = sm(col, { roughness: 0.5 }), dark = sm(0x1a1a1e, { roughness: 0.5 });
  const mon = new THREE.Group(); box(mon, 0.46, 0.32, 0.06, body, 0, 0, 0, 0.015); const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.26), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); sc.position.z = 0.031; mon.add(sc);
  box(mon, 0.3, 0.2, 0.12, body, 0, 0, -0.08, 0.02); mon.position.set(0, 0.27, -0.05); g.add(mon); cyl(g, 0.03, 0.03, 0.1, body, 0, 0.06, -0.06, 10); box(g, 0.2, 0.02, 0.14, body, 0, 0.01, -0.06, 0.005);
  box(g, 0.38, 0.02, 0.12, body, 0, 0.01, 0.17, 0.006); for (let i = 0; i < 3; i++) box(g, 0.34, 0.006, 0.025, dark, 0, 0.022, 0.13 + i * 0.033);
  box(g, 0.05, 0.02, 0.08, body, 0.28, 0.01, 0.17, 0.01);
  const tower = new THREE.Group(); box(tower, 0.16, 0.36, 0.38, body, 0, 0.18, 0, 0.012); box(tower, 0.004, 0.06, 0.004, sm(0x3aff6a, { emissive: 0x3aff6a }), 0.081, 0.3, 0.15); tower.position.set(0.36, 0, -0.02); g.add(tower);
  g.userData = { screen: sc, mon, tower }; shadowAll(g); sc.castShadow = false; return g;
}
export function makeLongDesk(w, col = 0xd8d0c0) { const g = new THREE.Group(); const m = sm(col, { roughness: 0.6 }); box(g, w, 0.04, 0.6, m, 0, 0.6, 0, 0.01); for (const s of [-1, 1]) box(g, 0.04, 0.6, 0.55, metal(0x5a5a62, 0.5), s * (w / 2 - 0.04), 0.3, 0); box(g, w - 0.1, 0.25, 0.02, metal(0x5a5a62, 0.5), 0, 0.42, -0.27); shadowAll(g); return g; }
export function makeOfficeChair(col = 0x2a2a2e) { // seat top y = 0.38, backrest -z (sitter faces +z)
  const g = new THREE.Group(); const d = sm(0x1a1a1e), c = sm(col, { roughness: 0.6 });
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const l = box(g, 0.26, 0.025, 0.035, d, Math.cos(a) * 0.13, 0.05, Math.sin(a) * 0.13); l.rotation.y = -a; }
  cyl(g, 0.02, 0.02, 0.3, metal(0x888888), 0, 0.2, 0, 8); box(g, 0.4, 0.06, 0.38, c, 0, 0.36, 0, 0.025); box(g, 0.38, 0.42, 0.06, c, 0, 0.62, -0.18, 0.025); shadowAll(g); return g;
}
export function makeGamingChair(col = 0xe8302a) { // seat top y = 0.38, sitter faces +z
  const g = new THREE.Group(); const k = sm(0x161618, { roughness: 0.5 }), c = sm(col, { roughness: 0.45 });
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const l = box(g, 0.28, 0.03, 0.04, k, Math.cos(a) * 0.14, 0.05, Math.sin(a) * 0.14); l.rotation.y = -a; const w = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), k); w.position.set(Math.cos(a) * 0.27, 0.025, Math.sin(a) * 0.27); g.add(w); }
  cyl(g, 0.022, 0.022, 0.28, metal(0x888888), 0, 0.2, 0, 8); const seat = box(g, 0.42, 0.07, 0.4, k, 0, 0.36, 0, 0.03); box(g, 0.14, 0.072, 0.4, c, 0, 0.362, 0, 0.02);
  const back = new THREE.Group(); box(back, 0.42, 0.62, 0.08, k, 0, 0.31, 0, 0.04); box(back, 0.14, 0.62, 0.082, c, 0, 0.31, 0.001, 0.03); box(back, 0.44, 0.08, 0.085, c, 0, 0.18, 0.0, 0.03); box(back, 0.26, 0.12, 0.09, k, 0, 0.67, 0, 0.04);
  for (const s of [-1, 1]) box(back, 0.07, 0.3, 0.09, c, s * 0.2, 0.38, 0.02, 0.03); back.position.set(0, 0.4, -0.2); back.rotation.x = -0.12; g.add(back);
  for (const s of [-1, 1]) box(g, 0.05, 0.18, 0.05, k, s * 0.23, 0.48, -0.02); for (const s of [-1, 1]) box(g, 0.07, 0.025, 0.22, k, s * 0.23, 0.57, 0.0, 0.01);
  shadowAll(g); return g;
}

// ---------- secret room ----------
export function makeLadder(h = 3.0) { const g = new THREE.Group(); const w = sm(0x9a6a3a); for (const s of [-1, 1]) box(g, 0.045, h, 0.045, w, s * 0.17, h / 2, 0); for (let y = 0.25; y < h - 0.05; y += 0.28) box(g, 0.34, 0.035, 0.035, w, 0, y, 0); shadowAll(g); return g; }
export function makeBeanbag(col = 0x3a8ad8) { const g = new THREE.Group(); const geo = new THREE.SphereGeometry(0.36, 32, 20); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); p.setY(i, y < 0 ? y * 0.55 : y * (z < 0 ? 0.95 : 0.5)); } geo.computeVertexNormals(); const c = '#' + new THREE.Color(col).getHexString(); const map = canvasTex(512, 512, (x, w, h) => { const r = rng(6); x.fillStyle = c; x.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { x.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)'; x.fillRect(r() * w, r() * h, 2, 2); }
    for (let i = 0; i < 40; i++) { x.strokeStyle = 'rgba(0,0,0,0.12)'; x.lineWidth = 3; x.beginPath(); const y0 = r() * h; x.moveTo(r() * w, y0); x.quadraticCurveTo(r() * w, y0 + (r() - 0.5) * 60, r() * w, y0 + (r() - 0.5) * 30); x.stroke(); }
    x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = 4; x.setLineDash([12, 8]); for (let k = 0; k < 6; k++) { x.beginPath(); x.moveTo(k * w / 6 + 10, 0); x.lineTo(k * w / 6 + 10, h); x.stroke(); } x.setLineDash([]); }, [2, 1]);
  const bump = canvasTex(256, 256, (x, w, h) => { const r = rng(8); x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); for (let i = 0; i < 30; i++) { const px = r() * w, py = r() * h, rr = 20 + r() * 40; const gr = x.createRadialGradient(px, py, 0, px, py, rr); gr.addColorStop(0, 'rgba(40,40,40,0.5)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); x.fillStyle = gr; x.fillRect(px - rr, py - rr, rr * 2, rr * 2); } }, [2, 1], false);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 4, roughness: 0.9, side: THREE.DoubleSide })); m.position.y = 0.2; m.scale.set(1.1, 1, 1); g.add(m); shadowAll(g); return g; }
export function makeFloorLamp() { const g = new THREE.Group(); const k = metal(0x2a2a2a, 0.4); cyl(g, 0.14, 0.15, 0.03, k, 0, 0.015, 0, 16); cyl(g, 0.014, 0.014, 1.15, k, 0, 0.6, 0, 8);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 0.22, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xffd890, emissive: 0xffb050, emissiveIntensity: 0, side: THREE.DoubleSide, roughness: 0.8 })); shade.position.y = 1.2; g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c0 })); bulb.position.y = 1.15; g.add(bulb); g.userData = { shade: shade.material, bulb }; shadowAll(g); shade.castShadow = false; return g; }
export function makeShelf() { const g = new THREE.Group(); const w = sm(0x8a5a32); for (const s of [-1, 1]) box(g, 0.04, 1.0, 0.28, w, s * 0.36, 0.5, 0); for (let i = 0; i < 4; i++) box(g, 0.76, 0.03, 0.28, w, 0, 0.02 + i * 0.32, 0);
  const r = rng(9); for (let j = 0; j < 3; j++) { let x = -0.32; while (x < 0.28) { const bw = 0.03 + r() * 0.04, bh = 0.18 + r() * 0.08; box(g, bw, bh, 0.2, sm([0xd83a2a, 0x2a6ad8, 0xe8c030, 0x3a9a4a, 0x8a3ad8, 0xf0f0f0][Math.floor(r() * 6)]), x + bw / 2, 0.035 + j * 0.32 + bh / 2, 0.02); x += bw + 0.008; } }
  shadowAll(g); return g; }
export function makeSnackTable() { const g = new THREE.Group(); box(g, 0.5, 0.03, 0.35, sm(0xe8e0d0), 0, 0.3, 0, 0.01); for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, 0.015, 0.015, 0.3, metal(0x5a5a5a), sx * 0.21, 0.15, sz * 0.14, 6);
  for (const [x, c] of [[-0.15, 0xe8302a], [-0.05, 0x3a8ad8]]) { cyl(g, 0.03, 0.03, 0.1, metal(c, 0.3), x, 0.365, 0.05, 12); }
  const chips = box(g, 0.18, 0.22, 0.06, sm(0xffc81f, { roughness: 0.4 }), 0.12, 0.43, -0.02, 0.02); chips.rotation.z = -0.15; shadowAll(g); return g; }
export function makeRug(r = 0.8, c1 = '#c83a3a', c2 = '#f0c040') { const t = canvasTex(256, 256, (g, w) => { for (let i = 6; i > 0; i--) { g.fillStyle = i % 2 ? c1 : c2; g.beginPath(); g.arc(128, 128, i * 21, 0, 7); g.fill(); } }); const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshStandardMaterial({ map: t, roughness: 1 })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m; }
// beam with end plates
export function makeBeam(len, axis = 'y', s = 0.12, mat) { const g = new THREE.Group(); const dims = axis === 'y' ? [s, len, s] : axis === 'x' ? [len, s, s] : [s, s, len]; const b = new THREE.Mesh(RB(...dims, 0.012), mat); g.add(b); shadowAll(g); return g; }
// LED strip: row of small emissive boxes sharing one material
export function makeLED(x0, x1, y, z, n = 18) { const m = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xff2a8a, emissiveIntensity: 0 }); const g = new THREE.Group(); const geo = new THREE.BoxGeometry((x1 - x0) / n * 0.8, 0.025, 0.025); for (let i = 0; i < n; i++) { const b = new THREE.Mesh(geo, m); b.position.set(x0 + (i + 0.5) * (x1 - x0) / n, y, z); g.add(b); } g.userData.mat = m; return g; }

// ---------- hand props ----------
export function makeShovel() { const g = new THREE.Group(); cyl(g, 0.018, 0.018, 0.7, sm(0xa8783a), 0, 0.0, 0, 8); box(g, 0.12, 0.03, 0.03, sm(0x2a2a2a), 0, 0.36, 0); const bl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), metal(0x9aa4ac, 0.35)); bl.scale.set(1, 1.6, 0.35); bl.rotation.x = Math.PI; bl.position.y = -0.38; g.add(bl); shadowAll(g); return g; }
export function makeHammer() { const g = new THREE.Group(); cyl(g, 0.015, 0.018, 0.3, sm(0xc8904a), 0, 0.05, 0, 8); box(g, 0.13, 0.05, 0.05, metal(0x5a5a62, 0.3), 0, 0.2, 0, 0.01); shadowAll(g); return g; }
export function makePhone() { const g = new THREE.Group(); box(g, 0.07, 0.13, 0.012, sm(0x1a1a1e), 0, 0, 0, 0.008); const s = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.115), new THREE.MeshBasicMaterial({ color: 0x5ac8ff, toneMapped: false })); s.position.z = 0.007; g.add(s); return g; }
export function makeGamepad(col = 0x2a2a2e) { const g = new THREE.Group(); const m = sm(col, { roughness: 0.5 }); box(g, 0.14, 0.03, 0.07, m, 0, 0, 0, 0.012); for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), m); h.position.set(s * 0.06, -0.005, -0.025); h.scale.set(1, 0.7, 1.2); g.add(h); } for (const [x, c] of [[0.04, 0xe8302a], [0.055, 0x3ad84a]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), sm(c)); b.position.set(x, 0.017, 0.005); g.add(b); } return g; }
export function makeHeadphones(col = 0xe8302a) { const g = new THREE.Group(); const m = sm(col, { roughness: 0.5 }); const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 8, 24, Math.PI), m); g.add(band); for (const s of [-1, 1]) { const c = cyl(g, 0.09, 0.09, 0.06, sm(0x1a1a1a), s * 0.33, 0, 0, 16); c.rotation.z = Math.PI / 2; } return g; }
