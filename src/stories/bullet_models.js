// Models for «Пуля в воздух»: bullet (copper ogive), pistol, pigeon (pluckable), hot-air balloon with basket,
// watermelon (bursts into halves), ammo crate with a hinged lid and a stencil, picnic table, puffy clouds.
import * as THREE from 'three';
import { rng, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// bullet: base at y = 0, nose at +y (length ~0.12)
export function makeBullet() {
  const g = new THREE.Group(); const pts = [];
  pts.push(new THREE.Vector2(0, 0)); pts.push(new THREE.Vector2(0.021, 0)); pts.push(new THREE.Vector2(0.023, 0.006)); pts.push(new THREE.Vector2(0.023, 0.05));
  for (let i = 1; i <= 14; i++) { const u = i / 14; pts.push(new THREE.Vector2(0.023 * Math.sqrt(1 - u * u) * (1 - 0.15 * u), 0.05 + u * 0.07)); }
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), new THREE.MeshStandardMaterial({ color: 0xd8864a, metalness: 0.85, roughness: 0.28, envMapIntensity: 1.6 }));
  body.castShadow = true; g.add(body);
  for (const y of [0.018, 0.03]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.0232, 0.0012, 6, 40), metal(0x8a4a22, 0.4)); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
  g.userData.body = body; return g;
}

// pistol: barrel along local -y (from the fist), slide on +z; muzzle object at the barrel end
export function makePistol() {
  const g = new THREE.Group(); const dk = metal(0x2a2c30, 0.35), gr = sm(0x3a2a20, { roughness: 0.7 });
  box(g, 0.055, 0.24, 0.07, dk, 0, -0.09, 0.075, 0.012);          // slide
  for (let i = 0; i < 6; i++) box(g, 0.058, 0.008, 0.05, metal(0x111214, 0.5), 0, 0.0 - i * 0.014, 0.08); // serrations
  box(g, 0.05, 0.08, 0.1, dk, 0, 0.0, 0.02, 0.01);               // frame
  const grip = box(g, 0.048, 0.06, 0.14, gr, 0, 0.035, -0.04, 0.015); grip.rotation.x = -0.25; // grip in the fist
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 16, Math.PI), dk); guard.rotation.y = Math.PI / 2; guard.position.set(0, -0.03, 0.01); g.add(guard);
  cyl(g, 0.012, 0.012, 0.03, metal(0x111214, 0.5), 0, -0.215, 0.075, 12);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, -0.23, 0.075); g.add(muzzle); g.userData.muzzle = muzzle;
  shadowAll(g); return g;
}

// pigeon facing +z; userData: wings, body material, eyes; pluck(k) swaps to a plucked look
export function makePigeon() {
  const g = new THREE.Group(); const grey = sm(0x8a90a0, { roughness: 0.8 }), dark = sm(0x50566a), pink = sm(0xf0a8a0, { roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), grey); body.scale.set(1, 0.85, 1.3); g.add(body);
  const neck = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 14), new THREE.MeshStandardMaterial({ color: 0x5aa090, metalness: 0.3, roughness: 0.4 })); neck.position.set(0, 0.1, 0.1); g.add(neck);
  const head = new THREE.Group(); head.position.set(0, 0.18, 0.15); g.add(head);
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), dark); head.add(hd);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.06, 10), sm(0xe8b040)); beak.rotation.x = Math.PI / 2; beak.position.set(0, -0.01, 0.09); head.add(beak);
  const eyes = []; for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 10), sm(0xffffff)); w.position.set(s * 0.045, 0.02, 0.05); head.add(w); const p = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), sm(0x111111)); p.position.set(s * 0.05, 0.022, 0.072); head.add(p); eyes.push(w, p); }
  const wings = []; for (const s of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(s * 0.09, 0.05, 0); g.add(piv); const w = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 10), dark); w.scale.set(1.3, 0.18, 0.75); w.position.set(s * 0.15, 0, -0.02); piv.add(w); wings.push(piv); }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 12), dark); tail.rotation.x = -Math.PI / 2 - 0.3; tail.position.set(0, 0.02, -0.2); tail.scale.z = 0.3; g.add(tail);
  for (const s of [-1, 1]) { const leg = cyl(g, 0.006, 0.006, 0.07, sm(0xe07a6a), s * 0.04, -0.13, 0.02, 6); leg.rotation.x = 0.3; }
  g.userData = { wings, body, head, tail, grey, dark, pink, neck,
    pluck(k) { body.material = k ? pink : grey; neck.visible = !k; tail.visible = !k; wings.forEach((w) => w.children[0].scale.set(k ? 0.6 : 1.3, k ? 0.12 : 0.18, k ? 0.35 : 0.75)); wings.forEach((w) => (w.children[0].material = k ? pink : dark)); hd.material = k ? pink : dark; } };
  shadowAll(g); return g;
}
export function makeFeather(col = 0x8a90a0) {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.03, 0.05, 0, 0.11); s.quadraticCurveTo(-0.03, 0.05, 0, 0);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 6), sm(col, { side: THREE.DoubleSide })); return m;
}

// hot-air balloon: basket origin at the basket floor
export function makeBalloon() {
  const g = new THREE.Group();
  const weave = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#a8743c'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { c.fillStyle = ((x + y) / 16) % 2 ? '#8a5a2a' : '#c08a4a'; c.fillRect(x + 1, y + 1, 14, 14); } }, [3, 3]);
  const bm = new THREE.MeshStandardMaterial({ map: weave, roughness: 0.9 });
  const W = 1.0, D = 0.85, Hb = 0.85, t = 0.05;
  box(g, W, t, D, bm, 0, t / 2, 0); box(g, t, Hb, D, bm, -W / 2, Hb / 2, 0); box(g, t, Hb, D, bm, W / 2, Hb / 2, 0); box(g, W, Hb, t, bm, 0, Hb / 2, -D / 2); box(g, W, Hb, t, bm, 0, Hb / 2, D / 2);
  const rim = sm(0x6a3a1a); for (const [x, z, w, d] of [[0, D / 2, W + 0.08, 0.08], [0, -D / 2, W + 0.08, 0.08], [W / 2, 0, 0.08, D], [-W / 2, 0, 0.08, D]]) box(g, w, 0.08, d, rim, x, Hb, z, 0.03);
  const env = new THREE.Group(); env.position.y = 6.0; g.add(env);
  const stripes = canvasTex(1024, 512, (c, w, h) => { const cols = ['#e8302a', '#ffd21f', '#3a8ae8', '#ffd21f']; for (let i = 0; i < 16; i++) { c.fillStyle = cols[i % 4]; c.fillRect(i * w / 16, 0, w / 16 + 1, h); } c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(0, h * 0.45, w, h * 0.06); });
  const shellG = new THREE.SphereGeometry(3.2, 48, 32); { const p = shellG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) { const k = 1 - 0.55 * Math.pow(-y / 3.2, 1.4); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } } shellG.computeVertexNormals(); }
  const shell = new THREE.Mesh(shellG, new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.55 })); shell.scale.y = 1.12; env.add(shell);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.55, 1.2, 24, 1, true), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.6, side: THREE.DoubleSide })); skirt.position.y = -3.45; env.add(skirt);
  const ropeM = sm(0x4a3a2a); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const a = V3(x * W / 2, Hb, z * D / 2), b = V3(x * 0.55, 6.0 - 4.05, z * 0.55); const d = b.clone().sub(a); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, d.length(), 6), ropeM); r.position.copy(a).add(b).multiplyScalar(0.5); r.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); g.add(r); }
  const burner = new THREE.Group(); burner.position.y = 1.9; g.add(burner); cyl(burner, 0.16, 0.12, 0.22, metal(0xb0b0b0), 0, 0, 0, 16);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.45, 12), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85, toneMapped: false })); flame.position.y = 0.32; burner.add(flame);
  // sandbags
  for (const s of [-1, 1]) { const sb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), sm(0xc8b48a)); sb.scale.y = 1.3; sb.position.set(s * (W / 2 + 0.07), Hb - 0.2, 0.15); g.add(sb); }
  g.userData = { env, flame }; shadowAll(g); return g;
}

// watermelon (whole + two halves for the burst)
export function makeWatermelon(R = 0.17) {
  const g = new THREE.Group();
  const rind = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#3f8a2e'; c.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 14; i++) { c.fillStyle = '#1f5a1a'; c.beginPath(); let x = i * w / 14; c.moveTo(x, 0); for (let y = 0; y <= h; y += 8) { x += (r() - 0.5) * 8; c.lineTo(x + 10 + Math.sin(y * 0.1) * 4, y); } for (let y = h; y >= 0; y -= 8) c.lineTo(i * w / 14 + Math.sin(y * 0.13) * 5, y); c.fill(); } });
  const rm = new THREE.MeshStandardMaterial({ map: rind, roughness: 0.45 });
  const whole = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 20), rm); whole.scale.set(1.15, 0.95, 1); g.add(whole);
  const flesh = canvasTex(256, 256, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, '#ff4a5a'); gr.addColorStop(0.82, '#f0303e'); gr.addColorStop(0.86, '#f4f0c8'); gr.addColorStop(0.92, '#8ac060'); gr.addColorStop(1, '#2f7a22'); c.fillStyle = gr; c.fillRect(0, 0, w, h); const r = rng(5); c.fillStyle = '#1a1010'; for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 30 + r() * 60; c.beginPath(); c.ellipse(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, 3, 6, a, 0, 7); c.fill(); } });
  const fm = new THREE.MeshStandardMaterial({ map: flesh, roughness: 0.5 });
  const halves = [-1, 1].map((s) => { const h = new THREE.Group(); const shell = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 16, s > 0 ? 0 : Math.PI, Math.PI), rm); shell.rotation.z = 0; h.add(shell);
    const cap = new THREE.Mesh(new THREE.CircleGeometry(R * 0.99, 32), fm); cap.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; h.add(cap); h.scale.set(1.15, 0.95, 1); h.visible = false; g.add(h); return h; });
  g.userData = { whole, halves, R }; shadowAll(g); return g;
}

// ammo crate: origin at the floor; lid pivot on the back edge; stencil on the front
export function makeCrate() {
  const g = new THREE.Group(); const W = 0.62, H = 0.36, D = 0.4;
  const olive = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#56683a'; c.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 300; i++) { c.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)'; c.fillRect(r() * w, r() * h, 2 + r() * 8, 1 + r() * 3); } for (let x = 0; x < w; x += 64) { c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(x, 0, 3, h); } });
  const om = new THREE.MeshStandardMaterial({ map: olive, roughness: 0.8 });
  const front = canvasTex(512, 300, (c, w, h) => { c.fillStyle = '#56683a'; c.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 400; i++) { c.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.05)'; c.fillRect(r() * w, r() * h, 2 + r() * 10, 1 + r() * 3); }
    c.font = '900 64px Mont, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f2e6b0'; c.fillText('ПОДПИШИСЬ', w / 2, h * 0.42);
    c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9; i++) c.fillRect(w * 0.05 + i * w * 0.1 + 30, h * 0.3, 4, h * 0.25); c.globalCompositeOperation = 'source-over';
    c.font = '900 30px Mont, sans-serif'; c.fillStyle = '#f2e6b0'; c.fillText('9×19  ·  50 ШТ', w / 2, h * 0.72); for (let i = 0; i < 2600; i++) { c.fillStyle = 'rgba(86,104,58,0.5)'; c.fillRect(r() * w, r() * h, 2, 2); } });
  const fm = new THREE.MeshStandardMaterial({ map: front, roughness: 0.8 });
  box(g, W, 0.03, D, om, 0, 0.015, 0); box(g, 0.03, H, D, om, -W / 2 + 0.015, H / 2, 0); box(g, 0.03, H, D, om, W / 2 - 0.015, H / 2, 0); box(g, W, H, 0.03, om, 0, H / 2, -D / 2 + 0.015);
  const fr = box(g, W, H, 0.03, om, 0, H / 2, D / 2 - 0.015); const face = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.04, H - 0.04), fm); face.position.set(0, H / 2, D / 2 + 0.001); g.add(face);
  for (const s of [-1, 1]) { const hd = box(g, 0.02, 0.05, 0.16, metal(0x3a3a3a), s * (W / 2 + 0.01), H * 0.7, 0); }
  const lidP = new THREE.Group(); lidP.position.set(0, H, -D / 2); g.add(lidP);
  box(lidP, W + 0.02, 0.035, D + 0.02, om, 0, 0.018, D / 2, 0.008); box(lidP, 0.07, 0.02, 0.025, metal(0x3a3a3a), 0, 0.0, D + 0.01);
  // cartridges inside
  const brass = metal(0xd8a848, 0.3); for (let i = 0; i < 18; i++) { const c = cyl(g, 0.012, 0.012, 0.05, brass, -0.2 + (i % 9) * 0.05, 0.06, -0.08 + Math.floor(i / 9) * 0.08, 10); c.rotation.z = Math.PI / 2 * 0; }
  g.userData = { lid: lidP, W, H, D }; shadowAll(g); return g;
}

// picnic table: origin on the ground at the table centre, top at y ≈ 0.75
export function makePicnicTable() {
  const g = new THREE.Group(); const wood = sm(0xa8743c, { roughness: 0.85 }), wd = sm(0x8a5a2a, { roughness: 0.9 });
  for (let i = 0; i < 5; i++) box(g, 1.3, 0.04, 0.13, i % 2 ? wd : wood, 0, 0.74, -0.3 + i * 0.15, 0.01);
  for (const s of [-1, 1]) { for (const z of [-0.6, 0.6]) box(g, 1.3, 0.04, 0.2, wood, 0, 0.45, z, 0.01);
    const l = box(g, 0.07, 1.05, 0.07, wd, s * 0.5, 0.4, 0); l.rotation.x = 0.55; const l2 = box(g, 0.07, 1.05, 0.07, wd, s * 0.5, 0.4, 0); l2.rotation.x = -0.55; box(g, 0.07, 0.06, 1.3, wd, s * 0.5, 0.42, 0); }
  // tablecloth corner + plate
  const cloth = canvasTex(256, 256, (c, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#e8302a' : '#f4f0e8'; c.fillRect(x * 32, y * 32, 32, 32); } });
  const cl = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.006, 0.6), new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.9 })); cl.position.set(0.1, 0.763, 0); g.add(cl);
  const plate = cyl(g, 0.12, 0.1, 0.015, sm(0xffffff, { roughness: 0.3 }), 0.42, 0.775, 0.12, 24);
  shadowAll(g); return g;
}

// puffy cartoon cloud (group of soft blobs)
export function makeCloud(seed, s = 1) {
  const g = new THREE.Group(); const r = rng(seed); const m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdfe8f2, emissiveIntensity: 0.55, roughness: 1 });
  const n = 6 + Math.floor(r() * 4); for (let k = 0; k < n; k++) { const rr = (0.8 + r() * 0.9) * s; const b = new THREE.Mesh(new THREE.IcosahedronGeometry(rr, 3), m); b.position.set((k - n / 2) * 0.9 * s + (r() - 0.5) * 0.5 * s, (r() - 0.3) * 0.6 * s, (r() - 0.5) * 1.2 * s); b.scale.y = 0.75; g.add(b); }
  return g;
}
