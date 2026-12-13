// Models for «Спасение с ЖД путей»: diesel locomotive, coal gondolas, track pieces, level crossing (barriers, lights,
// St Andrew's cross), family car with opening doors, steering wheel and an x-ray engine, fire truck, flames, phone.
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

export const GAUGE = 1.52;            // rail centres at x = ±GAUGE/2
export const LOCO_L = 19.0, WAG_L = 13.6, NWAG = 8;
export const TRAIN_L = LOCO_L + NWAG * (WAG_L + 0.6);

const txt = (w, h, draw) => canvasTex(w, h, draw);

// ================= LOCOMOTIVE (front = +z, origin at the front buffer on the rail level) =================
export function makeLoco() {
  const g = new THREE.Group(); const L = LOCO_L, W = 3.1;
  const green = sm(0x2f7a4a, { roughness: 0.5 }), red = sm(0xd8302a, { roughness: 0.5 }), dark = sm(0x1e2226, { roughness: 0.8 }), grey = sm(0x8a9096, { roughness: 0.6 });
  const yel = sm(0xf2c21f, { roughness: 0.5 }), glass = new THREE.MeshStandardMaterial({ color: 0x1a2a3a, roughness: 0.05, metalness: 0.6 });
  const body = new THREE.Group(); g.add(body);
  // frame + body
  box(body, W, 0.35, L - 0.4, dark, 0, 1.25, -L / 2);
  box(body, W - 0.1, 2.5, L - 3.6, green, 0, 2.75, -L / 2 - 1.2, 0.12);
  // side stripe (red) along the body
  for (const s of [-1, 1]) box(body, 0.04, 0.32, L - 3.8, red, s * (W - 0.1) / 2, 2.0, -L / 2 - 1.2);
  // grilles on the sides
  const grill = sm(0x1e4a30, { roughness: 0.8 });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) box(body, 0.04, 0.9, 1.6, grill, s * ((W - 0.1) / 2 + 0.01), 3.1, -5.2 - i * 2.3);
  // roof + fans
  box(body, W - 0.5, 0.25, L - 4.2, grey, 0, 4.1, -L / 2 - 1.3, 0.08);
  for (let i = 0; i < 3; i++) { cyl(body, 0.55, 0.55, 0.12, dark, 0, 4.28, -6.5 - i * 1.6, 20); cyl(body, 0.05, 0.05, 0.14, metal(0x888888), 0, 4.32, -6.5 - i * 1.6, 8); }
  // cab (front): nose slope + windows
  const cab = new THREE.Group(); body.add(cab);
  box(cab, W, 2.75, 2.6, green, 0, 2.62, -1.5, 0.14);
  const nose = box(cab, W, 1.15, 0.9, red, 0, 1.95, -0.25, 0.1);
  box(cab, W + 0.02, 0.4, 3.0, yel, 0, 1.62, -1.3, 0.05); // yellow band low on the cab
  const ws = new THREE.Mesh(RB(W - 0.2, 1.0, 0.12, 0.04), glass); ws.position.set(0, 3.25, -0.18); ws.rotation.x = -0.12; cab.add(ws);
  box(cab, 0.12, 1.05, 0.14, green, 0, 3.25, -0.12); // centre pillar
  for (const s of [-1, 1]) box(cab, 0.05, 0.75, 1.0, glass, s * (W / 2 + 0.005), 3.3, -1.6);
  box(cab, W + 0.06, 0.25, 2.7, red, 0, 4.0, -1.5, 0.06); // red cap over the cab
  // headlights: big centre on the roof edge + two low
  const hlM = new THREE.MeshStandardMaterial({ color: 0xfffbe8, emissive: 0xfff2c8, emissiveIntensity: 3, toneMapped: false });
  const lights = [];
  for (const [x, y] of [[0, 4.35], [-1.05, 1.95], [1.05, 1.95]]) { const rim = cyl(cab, 0.24, 0.24, 0.12, dark, x, y, 0.22, 20); rim.rotation.x = Math.PI / 2; const b = cyl(cab, 0.18, 0.18, 0.04, hlM, x, y, 0.3, 20); b.rotation.x = Math.PI / 2; lights.push(V3(x, y, 0.35)); }
  // buffers, coupler, snow plough (striped)
  for (const s of [-1, 1]) { const b = cyl(body, 0.12, 0.12, 0.45, metal(0x3a3e44), s * 0.88, 1.15, 0.15, 12); b.rotation.x = Math.PI / 2; const p = cyl(body, 0.22, 0.22, 0.06, metal(0x5a5e64), s * 0.88, 1.15, 0.38, 16); p.rotation.x = Math.PI / 2; }
  const plT = txt(256, 64, (c, w, h) => { for (let i = -2; i < 14; i++) { c.fillStyle = i % 2 ? '#f2c21f' : '#1a1a1a'; c.beginPath(); c.moveTo(i * 24, 0); c.lineTo(i * 24 + 24, 0); c.lineTo(i * 24 + 48, h); c.lineTo(i * 24 + 24, h); c.fill(); } });
  const plough = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.55, 0.08), new THREE.MeshStandardMaterial({ map: plT, roughness: 0.6 })); plough.position.set(0, 0.55, 0.2); plough.rotation.x = 0.35; body.add(plough);
  // number plate
  const num = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.3), new THREE.MeshStandardMaterial({ map: txt(256, 72, (c, w, h) => { c.fillStyle = '#f4f0e0'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1a1a'; c.font = '800 54px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('2ТЭ-112', w / 2, h / 2 + 3); }) }));
  num.position.set(0, 2.25, 0.22); body.add(num);
  // bogies (3 axles each)
  const wheels = [];
  const wheelG = new THREE.CylinderGeometry(0.52, 0.52, 0.14, 22); wheelG.rotateZ(Math.PI / 2);
  const wM = metal(0x2a2c30, 0.5), spoke = sm(0xd8302a);
  for (const bz of [-4.2, -L + 4.4]) {
    box(body, 2.4, 0.5, 4.4, dark, 0, 0.85, bz, 0.05);
    for (let a = -1; a <= 1; a++) for (const s of [-1, 1]) { const w = new THREE.Mesh(wheelG, wM); w.position.set(s * GAUGE / 2, 0.52, bz + a * 1.6); body.add(w); wheels.push(w); const hub = cyl(w, 0.2, 0.2, 0.16, spoke, 0, 0, 0, 12); hub.rotation.z = Math.PI / 2; }
  }
  shadowAll(g);
  g.userData = { wheels, lights, body, W };
  return g;
}

// ================= COAL GONDOLA (front = +z, origin at its front coupler) =================
export function makeWagon(i, stencil = null) {
  const g = new THREE.Group(); const L = WAG_L, W = 3.15; const r = rng(30 + i);
  const cols = [0x6a3a2a, 0x3a4a5a, 0x5a2e22, 0x2f4a3a];
  const tex = txt(512, 128, (c, w, h) => { c.fillStyle = '#' + new THREE.Color(cols[i % cols.length]).getHexString(); c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 42) { c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(x, 0, 6, h); c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(x + 6, 0, 3, h); }
    for (let k = 0; k < 40; k++) { c.fillStyle = `rgba(${90 + r() * 60},${50 + r() * 20},20,${0.2 + r() * 0.3})`; c.beginPath(); c.arc(r() * w, r() * h, 3 + r() * 12, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(240,236,220,0.92)'; c.font = '800 30px Mont'; c.textAlign = 'left'; c.fillText(`${6412 + i * 37}${88 + i}`, 18, 34);
    if (stencil) { c.save(); c.translate(w / 2, h * 0.62); c.rotate(-0.03); c.fillStyle = 'rgba(245,240,225,0.9)'; c.font = '800 58px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(stencil, 0, 0); c.restore(); } });
  const bodyM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 }); const plainM = sm(cols[i % cols.length], { roughness: 0.75 });
  const dark = sm(0x1e2226, { roughness: 0.8 });
  box(g, W - 0.3, 0.3, L - 0.6, dark, 0, 1.15, -L / 2);
  // walls: 2 long sides with the texture, 2 ends
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.0, L - 0.4), [plainM, plainM, plainM, plainM, plainM, plainM]); m.position.set(s * W / 2, 2.3, -L / 2); g.add(m);
    const side = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.4, 2.0), bodyM); side.position.set(s * (W / 2 + 0.055), 2.3, -L / 2); side.rotation.y = s * Math.PI / 2; g.add(side); }
  for (const z of [-0.25, -L + 0.25]) box(g, W, 2.0, 0.1, plainM, 0, 2.3, z);
  box(g, W - 0.1, 0.1, L - 0.5, plainM, 0, 1.35, -L / 2);
  // coal heap (bumpy)
  const cg = new THREE.PlaneGeometry(W - 0.2, L - 0.6, 10, 30); cg.rotateX(-Math.PI / 2); const p = cg.attributes.position;
  for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k); const ex = 1 - Math.pow(Math.abs(x) / ((W - 0.2) / 2), 2), ez = 1 - Math.pow(Math.abs(z) / ((L - 0.6) / 2), 6); p.setY(k, 0.55 * ex * ez + 0.06 * Math.sin(x * 9 + z * 3) * ex + (hash(k + i * 99) - 0.5) * 0.08 * ex); }
  cg.computeVertexNormals(); const coal = new THREE.Mesh(cg, sm(0x1a1a1c, { roughness: 0.55, flatShading: true })); coal.position.set(0, 3.15, -L / 2); g.add(coal);
  // bogies
  const wheels = []; const wheelG = new THREE.CylinderGeometry(0.47, 0.47, 0.13, 20); wheelG.rotateZ(Math.PI / 2); const wM = metal(0x2a2c30, 0.5);
  for (const bz of [-1.9, -L + 1.9]) { box(g, 2.3, 0.45, 2.6, dark, 0, 0.75, bz, 0.04); for (const a of [-0.9, 0.9]) for (const s of [-1, 1]) { const w = new THREE.Mesh(wheelG, wM); w.position.set(s * GAUGE / 2, 0.47, bz + a); g.add(w); wheels.push(w); } }
  // couplers
  box(g, 0.25, 0.2, 0.5, dark, 0, 1.1, 0.05); box(g, 0.25, 0.2, 0.5, dark, 0, 1.1, -L - 0.05);
  shadowAll(g); g.userData = { wheels }; return g;
}

// ================= TRACK =================
export function makeTrack(z0, z1, roadZ = [-3.6, 3.6]) {
  const g = new THREE.Group(); const len = z1 - z0, zc = (z0 + z1) / 2;
  // ballast (trapezoid prism)
  const sh = new THREE.Shape(); sh.moveTo(-2.4, 0); sh.lineTo(-1.6, 0.32); sh.lineTo(1.6, 0.32); sh.lineTo(2.4, 0); sh.closePath();
  const bg = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }); bg.translate(0, 0, -len / 2);
  const gr = txt(512, 512, (c, w, h) => { c.fillStyle = '#8a847a'; c.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 4200; i++) { const v = 90 + r() * 90; c.fillStyle = `rgb(${v},${v - 4},${v - 10})`; c.beginPath(); c.arc(r() * w, r() * h, 2 + r() * 5, 0, 7); c.fill(); } });
  gr.wrapS = gr.wrapT = THREE.RepeatWrapping;
  const uv = bg.attributes.uv, p = bg.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2, p.getZ(i) / 2);
  const ballast = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ map: gr, roughness: 1 })); ballast.position.z = zc; ballast.receiveShadow = true; g.add(ballast);
  // sleepers (instanced), skipped on the road crossing
  const slG = new THREE.BoxGeometry(2.7, 0.16, 0.26); const slM = sm(0x6a4a32, { roughness: 0.9 });
  const n = Math.floor(len / 0.62); const sl = new THREE.InstancedMesh(slG, slM, n); const m4 = new THREE.Matrix4(); let k = 0;
  for (let i = 0; i < n; i++) { const z = z0 + i * 0.62 + 0.31; if (z > roadZ[0] - 0.2 && z < roadZ[1] + 0.2) continue; m4.makeTranslation(0, 0.38, z); sl.setMatrixAt(k++, m4); }
  sl.count = k; sl.receiveShadow = true; sl.castShadow = true; g.add(sl);
  // rails (I-profile approximated: head + web + foot)
  const rM = metal(0x9aa0a6, 0.3), rD = metal(0x5a4a3e, 0.7);
  // short segments: kilometre-long triangles break depth interpolation in the software renderer (rails showed through the car)
  const SEG = 20, ns = Math.ceil(len / SEG), sl_ = len / ns;
  for (const s of [-1, 1]) { const x = s * GAUGE / 2; for (let i = 0; i < ns; i++) { const z = z0 + (i + 0.5) * sl_; box(g, 0.075, 0.05, sl_ + 0.002, rM, x, 0.62, z); box(g, 0.025, 0.1, sl_ + 0.002, rD, x, 0.545, z); box(g, 0.15, 0.03, sl_ + 0.002, rD, x, 0.475, z); } }
  shadowAll(g); g.traverse((o) => { if (o.isMesh && o !== sl) o.castShadow = false; });
  return g;
}

// crossing deck (concrete panels between/around the rails), road surface on top of the embankment
export function makeCrossingDeck(roadZ = [-3.6, 3.6]) {
  const g = new THREE.Group(); const w = roadZ[1] - roadZ[0], zc = (roadZ[0] + roadZ[1]) / 2;
  const con = txt(256, 256, (c, W, H) => { c.fillStyle = '#7a7670'; c.fillRect(0, 0, W, H); const r = rng(3); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},0.06)`; c.fillRect(r() * W, r() * H, 3, 3); } c.strokeStyle = 'rgba(30,30,30,0.6)'; c.lineWidth = 4; for (let y = 0; y < H; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } });
  const cm = new THREE.MeshStandardMaterial({ map: con, roughness: 0.9 });
  box(g, GAUGE - 0.12, 0.09, w, cm, 0, 0.6, zc);
  for (const s of [-1, 1]) box(g, 1.0, 0.09, w, cm, s * (GAUGE / 2 + 0.56), 0.6, zc);
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return g;
}

// red-white barrier with a pivot; boom along +x of its pivot (rotate group.rotation.z for up/down)
export function makeBarrier(len = 6.2) {
  const g = new THREE.Group(); const post = new THREE.Group(); g.add(post);
  const red = sm(0xd8302a, { roughness: 0.5 }), wh = sm(0xf4f2ec, { roughness: 0.5 }), dk = sm(0x2a2c30);
  box(post, 0.45, 1.05, 0.45, sm(0x8a8e94), 0, 0.52, 0, 0.04); box(post, 0.5, 0.1, 0.5, dk, 0, 1.08, 0, 0.03);
  const pivot = new THREE.Group(); pivot.position.set(0, 1.0, 0.32); g.add(pivot);
  const n = 8; for (let i = 0; i < n; i++) box(pivot, len / n, 0.14, 0.1, i % 2 ? wh : red, (i + 0.5) * len / n, 0, 0, 0.02);
  box(pivot, 0.8, 0.22, 0.14, dk, -0.35, 0, 0, 0.03); // counterweight
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshStandardMaterial({ color: 0xff2a1a, emissive: 0xff2a1a, emissiveIntensity: 0 })); tip.position.set(len - 0.05, 0.12, 0); pivot.add(tip);
  shadowAll(g); g.userData = { pivot, tip }; return g;
}

// signal post: St Andrew's cross + two red lamps (blink) + bell
export function makeSignal() {
  const g = new THREE.Group(); const pole = sm(0xf4f2ec, { roughness: 0.5 }), dk = sm(0x1e2024), red = sm(0xd8302a);
  cyl(g, 0.07, 0.08, 3.6, pole, 0, 1.8, 0, 12);
  for (let i = 0; i < 6; i++) box(g, 0.165, 0.3, 0.165, i % 2 ? red : pole, 0, 0.2 + i * 0.6 + 0.15, 0).visible = i % 2 === 1;
  // St Andrew's cross
  for (const a of [-1, 1]) { const b = new THREE.Group(); b.position.set(0, 3.4, 0.1); b.rotation.z = a * 0.6; g.add(b); box(b, 1.4, 0.2, 0.04, pole, 0, 0, 0); for (const x of [-0.45, 0, 0.45]) box(b, 0.22, 0.2, 0.045, red, x, 0, 0.001).visible = x !== 0; }
  // lamp bar with two lamps and visors
  box(g, 1.2, 0.12, 0.1, dk, 0, 2.55, 0.05);
  const lamps = [];
  for (const s of [-1, 1]) { const back = cyl(g, 0.26, 0.26, 0.06, dk, s * 0.5, 2.55, 0.06, 24); back.rotation.x = Math.PI / 2;
    const m = new THREE.MeshStandardMaterial({ color: 0x5a1010, emissive: 0xff2a1a, emissiveIntensity: 0, roughness: 0.3 }); const l = cyl(g, 0.17, 0.17, 0.05, m, s * 0.5, 2.55, 0.1, 20); l.rotation.x = Math.PI / 2; lamps.push(l);
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 20, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0x1e2024, side: THREE.DoubleSide })); v.rotation.x = Math.PI / 2; v.position.set(s * 0.5, 2.6, 0.2); g.add(v); }
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), metal(0x3a3e44)); bell.position.set(0, 3.0, 0.08); g.add(bell);
  // sign "ПЕРЕЕЗД"-like plaque below lamps
  shadowAll(g); g.userData = { lamps }; return g;
}

// ================= FAMILY CAR — local frame: nose +x, right side +z, origin on the ground under the car centre =================
// returns { group, doors: {FL, FR, RL, RR} (pivot groups, rotation.y opens), hood (x-ray), engine {pistons}, wheels, wheel (steering), key, mats }
export const CAR = { L: 4.4, W: 1.92, seatY: 0.62, front: 0.12, rear: -0.88, side: 0.42, roof: 1.86 };
export function makeFamilyCar(col = 0xf2b21f, seed = 1) {
  const g = new THREE.Group(); const W = CAR.W, hw = W / 2;
  const paint = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.15 });
  const dark = sm(0x1a1a1e, { roughness: 0.8 }), chrome = metal(0xd8dce0, 0.22), inner = sm(0x3a3634, { roughness: 0.9 }), seatM = sm(0x5a3a2e, { roughness: 0.85 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe0f4, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.2 * (window.GLASSDBG || 1), depthWrite: false, side: THREE.DoubleSide });
  const mats = { paint, glass, dark, inner, seatM };
  // floor + sills
  box(g, 2.6, 0.12, W - 0.1, inner, -0.2, 0.36, 0);
  // hood block (front) with its own material (x-ray)
  const hoodM = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.15, transparent: true, opacity: 1 });
  const hood = new THREE.Mesh(RB(1.15, 0.72, W, 0.16), hoodM); hood.position.set(1.62, 0.66, 0); g.add(hood);
  const trunk = box(g, 0.78, 0.76, W, paint, -1.81, 0.68, 0, 0.16);
  // dashboard + firewall, rear wall
  box(g, 0.35, 0.3, W - 0.2, inner, 0.92, 1.05, 0, 0.05); box(g, 0.08, 0.66, W - 0.2, inner, 1.03, 0.66, 0);
  // engine (inside the hood, shown through x-ray)
  const engine = new THREE.Group(); engine.position.set(1.6, 0.55, 0); g.add(engine);
  const blockM = metal(0x7a8088, 0.45); box(engine, 0.55, 0.4, 0.95, blockM, 0, 0, 0, 0.04); box(engine, 0.6, 0.08, 1.0, metal(0x4a4e54, 0.5), 0, 0.23, 0, 0.02);
  const pistons = []; for (let i = 0; i < 4; i++) { const p = cyl(engine, 0.085, 0.085, 0.16, metal(0xc8ccd0, 0.3), 0, 0.34, -0.36 + i * 0.24, 14); pistons.push(p); const rod = cyl(p, 0.02, 0.02, 0.2, metal(0x9aa0a6), 0, -0.15, 0, 6); }
  box(engine, 0.2, 0.18, 0.3, sm(0xd8302a), 0.36, 0.1, 0.3, 0.03); // red air filter
  const battery = box(engine, 0.22, 0.2, 0.3, sm(0x2a2a2e), 0.36, 0.02, -0.35, 0.02); box(engine, 0.06, 0.04, 0.06, sm(0xd8302a), 0.36, 0.13, -0.27);
  engine.visible = false;
  // cabin: pillars, roof, windshield, rear glass, far fixed glass is in the doors
  const R = CAR.roof;
  const pillar = (x0, y0, x1, y1, z) => { const a = V3(x0, y0, z), b = V3(x1, y1, z); const m = new THREE.Mesh(RB(0.1, a.distanceTo(b), 0.1, 0.03), paint); m.position.copy(a).add(b).multiplyScalar(0.5); m.rotation.z = Math.atan2(-(x1 - x0), y1 - y0); g.add(m); return m; };
  for (const s of [-1, 1]) { pillar(1.38, 1.0, 0.88, R, s * (hw - 0.06)); pillar(-0.15, 1.0, -0.15, R, s * (hw - 0.06)); pillar(-1.45, 1.0, -1.62, R - 0.02, s * (hw - 0.06)); }
  box(g, 2.62, 0.1, W - 0.04, paint, -0.36, R + 0.03, 0, 0.05);
  // glass panes: quads whose corners sit on the pillar centre lines (no gaps, nothing sticking out)
  const quad = (pts) => { const geo = new THREE.BufferGeometry(); const a = []; for (const i of [0, 1, 2, 0, 2, 3]) a.push(...pts[i]); geo.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); geo.computeVertexNormals(); return new THREE.Mesh(geo, glass); };
  const gz = hw - 0.06, gy0 = 1.0, gy1 = R - 0.02;
  const aX = (y) => 1.38 - 0.5 * (y - 1.0) / (R - 1.0), cX = (y) => -1.45 - 0.17 * (y - 1.0) / (R - 0.02 - 1.0);
  const ws = quad([[aX(gy0), gy0, -gz], [aX(gy0), gy0, gz], [aX(gy1), gy1, gz], [aX(gy1), gy1, -gz]]); g.add(ws);
  const rg = quad([[cX(gy0), gy0, -gz], [cX(gy0), gy0, gz], [cX(gy1), gy1, gz], [cX(gy1), gy1, -gz]]); g.add(rg);
  // seats
  const seats = [];
  for (const [x, z, kid] of [[CAR.front, -CAR.side, 0], [CAR.front, CAR.side, 0], [CAR.rear, -CAR.side, 1], [CAR.rear, CAR.side, 0]]) {
    const sg = new THREE.Group(); sg.position.set(x, 0, z); g.add(sg); box(sg, 0.6, 0.18, 0.62, seatM, 0, CAR.seatY - 0.09 + (kid ? 0.12 : 0), 0, 0.06); const back = box(sg, 0.16, 0.78, 0.6, seatM, -0.36, CAR.seatY + 0.36, 0, 0.06); back.rotation.z = 0.14;
    if (x > 0) box(sg, 0.12, 0.16, 0.32, seatM, -0.42, CAR.seatY + 0.86, 0, 0.05); // headrest
    if (kid) box(sg, 0.52, 0.12, 0.5, sm(0x3a7ad8, { roughness: 0.8 }), 0.02, CAR.seatY + 0.09, 0, 0.04); // booster seat
    seats.push(sg);
  }
  // steering wheel + key (driver = left = -z)
  const wheelS = new THREE.Group(); wheelS.position.set(0.72, 1.17, -CAR.side); wheelS.rotation.z = 0.95; g.add(wheelS);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 8, 24), dark); rim.rotation.y = Math.PI / 2; wheelS.add(rim);
  box(wheelS, 0.03, 0.3, 0.04, dark, 0, 0, 0); const col_ = cyl(g, 0.03, 0.03, 0.35, dark, 0.85, 1.07, -CAR.side, 8); col_.rotation.z = 0.95 + Math.PI / 2;
  const key = new THREE.Group(); key.position.set(0.78, 1.0, -CAR.side + 0.22); g.add(key); box(key, 0.07, 0.035, 0.012, metal(0xd8b04a, 0.3), -0.035, 0, 0); box(key, 0.03, 0.045, 0.045, sm(0x1a1a1e), -0.08, 0, 0);
  // doors: pivot at the front edge of each door, near (left, -z) and far (right, +z)
  const doors = {};
  const mkDoor = (x0, x1, s, name) => { const piv = new THREE.Group(); piv.position.set(x1, 0, s * hw); g.add(piv); const len = x1 - x0;
    box(piv, len, 0.66, 0.07, paint, -len / 2, 0.66, 0, 0.03);
    box(piv, 0.18, 0.035, 0.03, chrome, -len + 0.25, 0.86, s * 0.045, 0.01); // handle
    const front = x1 > 0, y0 = 1.02, y1 = R - 0.02, z = -s * 0.06; // window frame: B-pillar centre + slanted A/C pillar
    const pts = front ? [[-0.15 - x1, y0], [aX(y0) - x1, y0], [aX(y1) - x1, y1], [-0.15 - x1, y1]] : [[cX(y0) - x1, y0], [0, y0], [0, y1], [cX(y1) - x1, y1]];
    const wg = quad(pts.map(([x, y]) => [x, y, z])); piv.add(wg);
    if (front) box(piv, aX(1.0) - x1 + 0.02, 0.04, 0.06, dark, (aX(1.0) - x1) / 2, 1.0, 0); // seal up to the A-pillar foot
    box(piv, len, 0.04, 0.06, dark, -len / 2, 1.0, 0); // window seal
    box(piv, 0.06, 0.6, 0.06, inner, -len + 0.05, 0.68, -s * 0.03); // inside card
    piv.userData.s = s; doors[name] = piv; return piv; };
  mkDoor(-0.15, 1.08, -1, 'FL'); mkDoor(-1.45, -0.15, -1, 'RL'); mkDoor(-0.15, 1.08, 1, 'FR'); mkDoor(-1.45, -0.15, 1, 'RR');
  // bumpers, lights, plate
  box(g, 0.14, 0.2, W + 0.04, chrome, 2.22, 0.42, 0, 0.05); box(g, 0.14, 0.2, W + 0.04, chrome, -2.22, 0.42, 0, 0.05);
  const hl = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: 0.4 }), tl = new THREE.MeshStandardMaterial({ color: 0xd8201a, emissive: 0xff2010, emissiveIntensity: 0.2 });
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 10), hl); h.scale.set(0.5, 1, 1); h.position.set(2.18, 0.74, s * 0.68); g.add(h); box(g, 0.06, 0.14, 0.3, tl, -2.2, 0.8, s * 0.7, 0.03); }
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.12), new THREE.MeshStandardMaterial({ map: txt(256, 64, (c, w, h) => { c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#111'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4); c.fillStyle = '#111'; c.font = '800 40px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('А 112 АА', w / 2, h / 2 + 2); }) }));
  plate.position.set(-2.3, 0.55, 0); plate.rotation.y = -Math.PI / 2; g.add(plate);
  const mirror = (s) => box(g, 0.08, 0.12, 0.18, paint, 1.15, 1.08, s * (hw + 0.1), 0.03); mirror(-1); mirror(1);
  // wheels
  const wheels = []; const wG = new THREE.CylinderGeometry(0.37, 0.37, 0.26, 24); wG.rotateX(Math.PI / 2);
  for (const x of [1.45, -1.4]) for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(x, 0.37, s * (hw - 0.08)); g.add(w); const t = new THREE.Mesh(wG, dark); w.add(t); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.27, 16), chrome); hub.rotation.x = Math.PI / 2; w.add(hub); for (let k = 0; k < 4; k++) box(hub, 0.04, 0.3, 0.02, sm(0x8a8e94), 0, 0, 0.135 * s).rotation.z = k * Math.PI / 4; wheels.push(w); }
  // exhaust pipe (left rear)
  const exh = cyl(g, 0.045, 0.045, 0.3, metal(0x5a5e64), -2.2, 0.28, -0.55, 10); exh.rotation.z = Math.PI / 2;
  shadowAll(g); [ws, rg].forEach((m) => (m.castShadow = false)); for (const d of Object.values(doors)) d.traverse((o) => { if (o.material === glass) o.castShadow = false; });
  g.userData = { doors, hood, hoodM, engine, pistons, wheels, wheelS, key, mats, seats, trunk, exhaust: V3(-2.36, 0.28, -0.55) };
  return g;
}

// ================= FIRE TRUCK (front = +x, origin on the ground at the centre) =================
export function makeFireTruck() {
  const g = new THREE.Group(); const red = new THREE.MeshPhysicalMaterial({ color: 0xd8201a, roughness: 0.35, clearcoat: 0.7 }); const wh = sm(0xf4f2ec), dk = sm(0x1a1a1e, { roughness: 0.8 }), chrome = metal(0xd0d4d8, 0.25);
  const glass = new THREE.MeshStandardMaterial({ color: 0x1e2a38, roughness: 0.05, metalness: 0.6 });
  box(g, 7.0, 0.35, 2.3, dk, -0.4, 0.75, 0); // chassis
  box(g, 2.0, 2.1, 2.4, red, 2.3, 1.9, 0, 0.14); // cab
  box(g, 0.08, 0.85, 2.1, glass, 3.31, 2.45, 0); for (const s of [-1, 1]) box(g, 1.2, 0.7, 0.05, glass, 2.55, 2.45, s * 1.205);
  box(g, 4.6, 2.2, 2.45, red, -1.2, 2.0, 0, 0.1); // body
  for (const s of [-1, 1]) { box(g, 4.4, 0.22, 0.03, wh, -1.2, 1.55, s * 1.24); for (let i = 0; i < 3; i++) box(g, 1.2, 1.25, 0.03, sm(0xb81a14), -2.85 + i * 1.45, 2.4, s * 1.24, 0.02); }
  // white stripe on the cab, label
  for (const s of [-1, 1]) { const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.36), new THREE.MeshStandardMaterial({ map: txt(256, 64, (c, w, h) => { c.fillStyle = '#f4f2ec'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8201a'; c.font = '800 46px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('01 • 112', w / 2, h / 2 + 2); }) })); lab.position.set(2.2, 1.35, s * 1.215); lab.rotation.y = s > 0 ? 0 : Math.PI; g.add(lab); }
  // ladder on the roof
  const lad = new THREE.Group(); lad.position.set(-0.8, 3.25, 0); g.add(lad); for (const s of [-1, 1]) box(lad, 5.6, 0.08, 0.06, chrome, 0, 0, s * 0.35); for (let i = 0; i < 14; i++) box(lad, 0.05, 0.05, 0.7, chrome, -2.7 + i * 0.42, 0, 0);
  // beacons
  const beacons = []; for (const s of [-1, 1]) { const m = new THREE.MeshStandardMaterial({ color: 0x2a5aff, emissive: 0x2a5aff, emissiveIntensity: 2 }); const b = box(g, 0.35, 0.16, 0.3, m, 2.6, 3.05, s * 0.6, 0.05); beacons.push(b); }
  // bumper, lights, hose reel
  box(g, 0.2, 0.3, 2.4, chrome, 3.35, 0.75, 0, 0.05); for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: 0.6 })); h.scale.set(0.5, 1, 1); h.position.set(3.33, 1.15, s * 0.85); g.add(h); }
  const reel = cyl(g, 0.4, 0.4, 0.3, sm(0x8a8e94), -3.0, 1.7, 1.3, 20); reel.rotation.x = Math.PI / 2;
  const wheels = []; const wG = new THREE.CylinderGeometry(0.5, 0.5, 0.36, 22); wG.rotateX(Math.PI / 2);
  for (const x of [2.2, -1.6, -2.8]) for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(x, 0.5, s * 1.05); g.add(w); w.add(new THREE.Mesh(wG, dk)); const hub = cyl(w, 0.24, 0.24, 0.37, chrome, 0, 0, 0, 14); hub.rotation.x = Math.PI / 2; wheels.push(w); }
  shadowAll(g); g.userData = { beacons, wheels, hoseOut: V3(-3.0, 1.7, 1.45) }; return g;
}

// ================= small props =================
export function makePhone() {
  const g = new THREE.Group(); box(g, 0.085, 0.165, 0.014, sm(0x1a1a1e, { roughness: 0.3 }), 0, 0, 0, 0.008);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.15), new THREE.MeshBasicMaterial({ map: txt(64, 128, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2ac85a'); gr.addColorStop(1, '#1a8a3a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '800 22px Mont'; c.textAlign = 'center'; c.fillText('112', w / 2, 50); c.beginPath(); c.arc(w / 2, 96, 12, 0, 7); c.fill(); }), toneMapped: false }));
  scr.position.z = 0.0075; g.add(scr); shadowAll(g); return g;
}
export function makeHose() { return new THREE.Mesh(new THREE.BufferGeometry(), sm(0xe8e0c8, { roughness: 0.7 })); }
export function makeBow(col = 0xe8302a) {
  const g = new THREE.Group(); const m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.35, clearcoat: 0.6 });
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 10, 24), m); l.scale.set(1, 0.7, 0.5); l.position.set(s * 0.27, 0.2, 0); l.rotation.z = s * 0.3; g.add(l); }
  const k = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), m); k.position.y = 0.2; g.add(k);
  for (const s of [-1, 1]) { const tl = box(g, 0.12, 0.4, 0.04, m, s * 0.15, 0.0, 0); tl.rotation.z = s * 0.35; }
  // ribbons around the car roof are added by the story (length depends on the car)
  shadowAll(g); return g;
}
// animated flame sprite texture (soft teardrop) + smoke puff
export function flameTex() { return canvasTex(128, 256, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h * 0.72, 4, w / 2, h * 0.62, w * 0.6); gr.addColorStop(0, 'rgba(255,250,210,1)'); gr.addColorStop(0.3, 'rgba(255,200,60,0.95)'); gr.addColorStop(0.65, 'rgba(255,90,20,0.6)'); gr.addColorStop(1, 'rgba(200,30,0,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(w / 2, 4); c.bezierCurveTo(w * 0.95, h * 0.45, w, h * 0.95, w / 2, h - 4); c.bezierCurveTo(0, h * 0.95, w * 0.05, h * 0.45, w / 2, 4); c.fill(); }); }
export function puffTex() { return canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } }); }
// telegraph / power pole along the line
export function makePole() { const g = new THREE.Group(); const m = sm(0x6a4a32, { roughness: 0.9 }); cyl(g, 0.11, 0.14, 7.5, m, 0, 3.75, 0, 8); box(g, 1.6, 0.1, 0.1, m, 0, 7.0, 0); for (const x of [-0.65, -0.25, 0.25, 0.65]) cyl(g, 0.04, 0.05, 0.14, sm(0xe8f0f4), x, 7.12, 0, 8); shadowAll(g); return g; }
