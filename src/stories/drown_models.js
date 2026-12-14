// Models for «Как не утонуть»: wooden pier with a breaking plank, lifeguard tower, rescue boat, lifebuoy, phone, binoculars, lungs (x-ray).
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import * as TX from '../tex.js';
import { V3, sm, metal, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, box, cyl, shadowAll };
export { makeFish, makeSeaweed, makeStarfish, makeShell } from './raft_models.js';

// ---------- pier: deck from x0 to x1 at height h (local z from -w/2 to w/2); returns { group, crack } ----------
export function makePier(x0, x1, h, w, depthAt) {
  const g = new THREE.Group(); const pl = TX.planks(21, ['#a8784a', '#9a6a3e', '#b4824e', '#8e6036']);
  const deckM = new THREE.MeshStandardMaterial({ map: pl.map, bumpMap: pl.bump, bumpScale: 1.2, roughness: 0.85 });
  const postM = sm(0x6a4626, { roughness: 0.9 }); const n = Math.round((x1 - x0) / 0.24);
  const planks = [];
  for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * (x1 - x0) / n; const m = box(g, (x1 - x0) / n - 0.025, 0.07, w, deckM.clone(), x, h, 0, 0.012); m.material.color.setHSL(0.08, 0.35, 0.62 + hash(i * 3) * 0.14); m.castShadow = m.receiveShadow = true; planks.push(m); }
  // stringers + posts
  for (const z of [-w / 2 + 0.08, w / 2 - 0.08]) { box(g, x1 - x0, 0.12, 0.1, postM, (x0 + x1) / 2, h - 0.1, z); }
  for (let x = x0 + 0.3; x <= x1 - 0.1; x += 1.4) for (const z of [-w / 2 + 0.06, w / 2 - 0.06]) { const d = depthAt(x, z); const L = h - d + 0.2; const p = cyl(g, 0.075, 0.085, L, postM, x, h - L / 2 + 0.05, z, 12); p.castShadow = true; }
  // a little bollard and a rope coil at the end
  const bol = cyl(g, 0.07, 0.09, 0.22, metal(0x333840, 0.5), x1 - 0.5, h + 0.14, -w / 2 + 0.15, 14); bol.castShadow = true;
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 8, 24), sm(0xd8b878)); coil.rotation.x = Math.PI / 2; coil.position.set(x1 - 0.9, h + 0.06, -w / 2 + 0.22); g.add(coil);
  shadowAll(g);
  return { group: g, planks };
}

// ---------- lifeguard tower ----------
export function makeTower() {
  const g = new THREE.Group(); const wood = sm(0xf2f0ea), red = sm(0xe8302a), leg = sm(0xd8d4c8);
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) { const l = cyl(g, 0.06, 0.07, 2.0, leg, x, 1.0, z, 10); l.rotation.z = -x * 0.08; l.rotation.x = z * 0.08; }
  box(g, 1.5, 0.1, 1.5, wood, 0, 2.0, 0, 0.02);
  // cabin walls (open front, facing +z)
  box(g, 1.4, 0.7, 0.06, red, 0, 2.4, -0.68); box(g, 0.06, 0.7, 1.4, red, -0.68, 2.4, 0); box(g, 0.06, 0.7, 1.4, red, 0.68, 2.4, 0);
  box(g, 1.4, 0.35, 0.06, red, 0, 2.2, 0.68);
  // roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.5, 4), sm(0xffd21f)); roof.rotation.y = Math.PI / 4; roof.position.y = 3.05; g.add(roof);
  box(g, 0.08, 0.45, 0.08, wood, 0.6, 2.95, 0.6); box(g, 0.08, 0.45, 0.08, wood, -0.6, 2.95, 0.6);
  // ladder
  for (let k = 0; k < 6; k++) box(g, 0.5, 0.04, 0.05, wood, 0, 0.3 + k * 0.32, 0.95 - k * 0.04);
  for (const s of [-1, 1]) { const r = box(g, 0.05, 2.1, 0.05, wood, s * 0.26, 1.0, 0.85); r.rotation.x = -0.12; }
  // red cross sign
  const sign = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8302a'; c.fillRect(w * 0.38, h * 0.14, w * 0.24, h * 0.72); c.fillRect(w * 0.14, h * 0.38, w * 0.72, h * 0.24); });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshStandardMaterial({ map: sign })); sg.position.set(0, 2.2, 0.715); g.add(sg);
  // flag
  const pole = cyl(g, 0.02, 0.02, 1.2, metal(0xcccccc), 0.6, 3.7, -0.6, 8);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32, 6, 1), new THREE.MeshStandardMaterial({ color: 0xe8302a, side: THREE.DoubleSide })); flag.geometry.translate(0.25, 0, 0); flag.position.set(0.62, 4.1, -0.6); g.add(flag); g.userData.flag = flag;
  shadowAll(g); return g;
}

// ---------- rescue boat (local +x = bow, deck at y ~ 0.35) ----------
export function makeBoat() {
  const g = new THREE.Group();
  const s = new THREE.Shape(); s.moveTo(-1.5, -0.55); s.lineTo(0.7, -0.55); s.quadraticCurveTo(1.7, -0.4, 1.9, 0); s.quadraticCurveTo(1.7, 0.4, 0.7, 0.55); s.lineTo(-1.5, 0.55); s.quadraticCurveTo(-1.62, 0, -1.5, -0.55);
  const hullG = new THREE.ExtrudeGeometry(s, { depth: 0.55, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 4, curveSegments: 24 });
  hullG.rotateX(-Math.PI / 2); hullG.translate(0, -0.25, 0);
  // taper the bottom (V hull)
  const p = hullG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) { const k = 1 + y * 1.1; p.setZ(i, p.getZ(i) * Math.max(0.35, k)); } } hullG.computeVertexNormals();
  const hullTex = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#ff5a2a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.fillRect(0, h * 0.18, w, h * 0.12); c.fillStyle = '#1d2a4a'; c.fillRect(0, h * 0.82, w, h * 0.18);
    c.font = '900 92px Mont, sans-serif'; c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = '#7a1a0a'; c.lineWidth = 8; c.strokeText('СПАСАТЕЛИ', w * 0.5, h * 0.56); c.fillText('СПАСАТЕЛИ', w * 0.5, h * 0.56); });
  // planar UV along x/y for the side text
  const uv = hullG.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 1.6) / 3.6 * (p.getZ(i) > 0 ? 1 : -1), (p.getY(i) + 0.35) / 0.75);
  const hull = new THREE.Mesh(hullG, new THREE.MeshStandardMaterial({ map: hullTex, roughness: 0.45 })); g.add(hull);
  // inflatable tube rim
  const rimPts = s.getSpacedPoints(80).map((q) => V3(q.x, 0.36, -q.y)); const rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true), 120, 0.11, 10, true), sm(0x2a3242, { roughness: 0.6 })); g.add(rim);
  box(g, 3.0, 0.05, 0.9, sm(0xd8d8d0), -0.1, 0.25, 0); // deck
  // console + windscreen + motor
  box(g, 0.45, 0.55, 0.5, sm(0xf2f2f2), 0.1, 0.5, 0, 0.04);
  const ws = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.5), new THREE.MeshStandardMaterial({ color: 0x9ad8ff, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.55 })); ws.position.set(0.35, 0.9, 0); ws.rotation.z = 0.35; g.add(ws);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 8, 20), sm(0x222222)); wheel.position.set(-0.13, 0.82, 0); wheel.rotation.y = Math.PI / 2; wheel.rotation.x = 0.4; g.add(wheel);
  const motor = new THREE.Group(); box(motor, 0.35, 0.5, 0.3, sm(0x222428), 0, 0.15, 0, 0.06); box(motor, 0.1, 0.6, 0.1, sm(0x333338), 0.05, -0.3, 0); motor.position.set(-1.72, 0.45, 0); g.add(motor);
  // blue flashing light on a mast
  cyl(g, 0.02, 0.02, 0.6, metal(0xcccccc), 0.15, 1.05, 0, 8);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), new THREE.MeshStandardMaterial({ color: 0x4ac8ff, emissive: 0x2a8aff, emissiveIntensity: 2 })); lamp.position.set(0.15, 1.38, 0); g.add(lamp); g.userData.lamp = lamp;
  shadowAll(g); ws.castShadow = false; return g;
}

// ---------- lifebuoy: red/white ring with the «ПОДПИШИСЬ» print ----------
export function makeBuoy(R = 0.42, r = 0.12) {
  const tex = canvasTex(1024, 128, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#ff3a2a'; c.fillRect(i * w / 8, 0, w / 8 + 1, h); }
    c.font = '900 54px Mont, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e8302a'; for (const k of [1, 5]) c.fillText('ПОДПИШИСЬ', (k + 0.5) * w / 8 + w / 16, h * 0.55); });
  // The torus u runs around the big circle; the text sits in the white segments (scaled down to fit)
  const g = new THREE.TorusGeometry(R, r, 18, 64); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }));
  const o = new THREE.Group(); o.add(m);
  // rope loops around the ring
  const ropeM = sm(0xf2e6c8); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; const t = new THREE.Mesh(new THREE.TorusGeometry(r * 1.15, 0.012, 6, 16), ropeM); t.position.set(R, 0, 0); t.rotation.y = Math.PI / 2; const p = new THREE.Group(); p.rotation.z = a; p.add(t); o.add(p); }
  shadowAll(o); return o;
}

// ---------- phone (screen with a selfie) ----------
export function makePhone() {
  const g = new THREE.Group(); box(g, 0.085, 0.16, 0.012, sm(0x1a1a22, { roughness: 0.3 }), 0, 0, 0, 0.006);
  const scr = canvasTex(128, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7ad0ff'); gr.addColorStop(1, '#ffe08a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#f2c49b'; c.beginPath(); c.arc(w / 2, h * 0.45, 34, 0, 7); c.fill(); c.fillStyle = '#111'; c.fillRect(w / 2 - 14, h * 0.42, 6, 8); c.fillRect(w / 2 + 8, h * 0.42, 6, 8); c.lineWidth = 4; c.strokeStyle = '#111'; c.beginPath(); c.arc(w / 2, h * 0.48, 12, 0.2, Math.PI - 0.2); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(w / 2, h * 0.88, 12, 0, 7); c.fill(); });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.145), new THREE.MeshBasicMaterial({ map: scr })); s.position.z = 0.0065; g.add(s);
  return g;
}

export function makeBinoculars() {
  const g = new THREE.Group(); const m = sm(0x1a1a1a, { roughness: 0.4 });
  for (const s of [-1, 1]) { const c = cyl(g, 0.035, 0.04, 0.14, m, s * 0.045, 0, 0, 14); c.rotation.x = Math.PI / 2; }
  box(g, 0.05, 0.02, 0.05, m, 0, 0, 0); return g;
}

// ---------- lungs (x-ray overlay, attached to the spine) ----------
export function makeLungs() {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0x9ae8ff, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false, fog: false });
  const edge = new THREE.MeshBasicMaterial({ color: 0x1a5a9a, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, side: THREE.BackSide, fog: false });
  const lobes = [];
  for (const s of [-1, 1]) { const l = new THREE.Group(); const geo = new THREE.SphereGeometry(0.1, 20, 14); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const x = p.getX(i); p.setX(i, x * (1 + (y < 0 ? 0.25 : -0.15)) + (s * x < 0 ? x * -0.25 : 0)); } geo.computeVertexNormals();
    const a = new THREE.Mesh(geo, mat); a.scale.set(1, 1.7, 0.6); a.renderOrder = 20; l.add(a); const b = new THREE.Mesh(geo, edge); b.scale.set(1.12, 1.82, 0.66); b.renderOrder = 19; l.add(b);
    l.position.set(s * 0.1, 0.42, 0.02); g.add(l); lobes.push(l); }
  // trachea
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 10), mat); tr.position.set(0, 0.64, 0.02); tr.renderOrder = 20; g.add(tr);
  g.userData.lobes = lobes; g.userData.mat = mat; g.userData.edge = edge; return g;
}
