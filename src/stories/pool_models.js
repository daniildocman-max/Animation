// Models for «Бассейн дома»: frog hero (Char3D + 3D eyes, hoodie), inflatable pool, steel I-beams, pool bowl with glass front,
// counter-current motor, bathroom (tub, sink), fan, sea poster, sealant gun, welding torch, umbrella, panel-building facade texture.
import * as THREE from 'three';
import { clamp, hash, rng, canvasTex } from '../lib.js';
import { Char3D } from '../char3d.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ================= FROG HERO =================
// green frog in a yellow hoodie, teal trousers, white trainers with red soles (reference: user's picture).
// frog.eyes({ open, lx, ly, pupil }) — open 0..1 (blink / squint), look offset, pupil size.
export function makeFrog() {
  const SKIN = '#5cc43a';
  const f = new Char3D({ smooth: true, skin: SKIN, coat: '#f7b42a', pants: '#14968a', shoes: '#f4efe4', sole: '#e2402a', coatLen: 0, hair: SKIN, cuff: '#eaa21e', frogFace: true });
  f.o.frogFace = true; f.setFace({ eyes: 'open', mouth: 'smile' });
  f.hair.visible = false;
  for (const c of [...f.head.children]) if (c.isMesh && Math.abs(Math.abs(c.position.x) - 0.29) < 0.01) c.visible = false; // ears
  f.head.position.y = 0.64;
  const HS = [1.52, 1.0, 1.2]; f.skull.scale.set(...HS); f.faceMesh.scale.set(...HS);
  const skinM = f.M.skin;
  // hood roll around the neck + hood on the back + drawstrings
  const hoodM = f.M.coat;
  const roll = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.075, 16, 40), hoodM); roll.rotation.x = Math.PI / 2; roll.position.set(0, 0.64, -0.01); roll.scale.set(1.15, 0.95, 1); f.spine.add(roll);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), hoodM); hood.position.set(0, 0.6, -0.16); hood.scale.set(1.1, 0.75, 0.6); f.spine.add(hood);
  const strM = sm(0xf4f0e6, { roughness: 0.6 });
  for (const s of [-1, 1]) { const st = cyl(f.spine, 0.011, 0.011, 0.1, strM, s * 0.045, 0.53, 0.165, 8); st.rotation.x = 0.15; const ag = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), strM); ag.position.set(s * 0.045, 0.475, 0.172); f.spine.add(ag); }
  // hoodie hem band
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.07, 32), f.M.coat); hem.scale.z = 0.76; hem.position.y = -0.02; f.hips.add(hem);
  // eyes: green socket + white ball + pupil + highlight; lid squashes for blinks
  const eyeWhite = sm(0xfbfbf6, { roughness: 0.25 }); eyeWhite.userData.noClay = true;
  const pupilM = sm(0x111111, { roughness: 0.15 }); pupilM.userData.noClay = true;
  const hiM = new THREE.MeshBasicMaterial({ color: 0xffffff }); hiM.userData.noClay = true;
  f.eyeParts = [];
  for (const s of [-1, 1]) {
    const sock = new THREE.Mesh(new THREE.SphereGeometry(0.14, 28, 20), skinM); sock.position.set(s * 0.25, 0.58, 0.04); sock.scale.set(1, 1, 0.9); f.head.add(sock);
    const eg = new THREE.Group(); eg.position.set(s * 0.25, 0.6, 0.09); f.head.add(eg);
    const wb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 28, 20), eyeWhite); wb.scale.z = 0.9; eg.add(wb);
    const pg = new THREE.Group(); eg.add(pg);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(0.058, 22, 16), pupilM); pu.position.set(0, -0.005, 0.085); pu.scale.set(1.05, 1.05, 0.55); pg.add(pu);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), hiM); hl.position.set(-0.024, 0.026, 0.115); pg.add(hl);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.126, 28, 20), skinM); lid.position.copy(eg.position); lid.scale.z = 0.92; lid.visible = false; f.head.add(lid);
    f.eyeParts.push({ eg, pg, lid, s });
  }
  f.eyes = ({ open = 1, lx = 0, ly = 0, pupil = 1 } = {}) => {
    for (const p of f.eyeParts) {
      p.eg.scale.y = Math.max(0.12, open); p.pg.position.set(clamp(lx, -1, 1) * 0.03 - p.s * 0.008, clamp(ly, -1, 1) * 0.025, 0); p.pg.children[0].scale.set(1.05 * pupil, 1.05 * pupil, 0.55);
      p.lid.visible = open < 0.97; p.lid.scale.y = Math.max(0.12, (1 - open)) * 1.0; p.lid.position.y = p.eg.position.y + 0.126 * (1 - Math.max(0.12, 1 - open)) * 0.7;
    }
  };
  f.eyes({});
  shadowAll(f.group);
  return f;
}

// ================= ROOM PROPS =================
export function makeFan() {
  const g = new THREE.Group(); const w = sm(0xf2f2ee, { roughness: 0.4 }), bl = sm(0x6ac8e8, { roughness: 0.35, transparent: true, opacity: 0.85 });
  cyl(g, 0.2, 0.24, 0.05, w, 0, 0.025, 0, 24); cyl(g, 0.025, 0.025, 1.0, metal(0xc8ccd0), 0, 0.52, 0, 10);
  const head = new THREE.Group(); head.position.set(0, 1.08, 0); g.add(head);
  const mot = cyl(head, 0.08, 0.09, 0.16, w, 0, 0, -0.08, 18); mot.rotation.x = Math.PI / 2;
  const rot = new THREE.Group(); rot.position.z = 0.03; head.add(rot);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10), bl); b.scale.set(0.55, 1, 0.12); b.position.y = 0.13; const pv = new THREE.Group(); pv.rotation.z = i * 2.094; pv.add(b); b.rotation.y = 0.3; rot.add(pv); }
  const cage = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.008, 6, 40), metal(0xd8dcdf)); cage.position.z = 0.03; head.add(cage);
  for (let i = 0; i < 12; i++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.56, 4), metal(0xd8dcdf)); sp.rotation.z = i * Math.PI / 12; sp.position.z = 0.07; head.add(sp); }
  shadowAll(g); g.userData = { rot, head }; return g;
}
export function makeSeaPoster() {
  const t = canvasTex(512, 700, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h * 0.55); gr.addColorStop(0, '#5ab8f0'); gr.addColorStop(1, '#bfe8ff'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(w * 0.75, h * 0.16, 60, 0, 7); c.fill(); c.fillStyle = '#1e8fd0'; c.fillRect(0, h * 0.42, w, h * 0.3); c.fillStyle = '#ffffff'; for (let i = 0; i < 8; i++) { c.beginPath(); c.ellipse(40 + i * 64, h * 0.44 + (i % 2) * 30, 26, 5, 0, 0, 7); c.fill(); }
    c.fillStyle = '#f2d08a'; c.beginPath(); c.moveTo(0, h * 0.72); c.quadraticCurveTo(w * 0.5, h * 0.62, w, h * 0.72); c.lineTo(w, h); c.lineTo(0, h); c.fill();
    c.strokeStyle = '#7a4a22'; c.lineWidth = 16; c.beginPath(); c.moveTo(w * 0.18, h * 0.9); c.quadraticCurveTo(w * 0.12, h * 0.6, w * 0.24, h * 0.38); c.stroke(); c.fillStyle = '#3aa83a'; for (let i = 0; i < 6; i++) { c.save(); c.translate(w * 0.24, h * 0.38); c.rotate(i * 1.05); c.beginPath(); c.ellipse(60, 0, 70, 16, 0.2, 0, 7); c.fill(); c.restore(); }
    c.fillStyle = '#ffffff'; c.strokeStyle = '#1a3a6a'; c.lineWidth = 10; c.font = '800 92px Mont'; c.textAlign = 'center'; c.strokeText('МОРЕ', w / 2, h * 0.93); c.fillText('МОРЕ', w / 2, h * 0.93); });
  const g = new THREE.Group(); box(g, 0.86, 1.16, 0.03, sm(0xf4f4f0), 0, 0, -0.01); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.1), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); p.position.z = 0.008; g.add(p); shadowAll(g); return g;
}
export function makeWindow(w = 1.6, h = 1.5) { // frame + glass with bright outside look
  const g = new THREE.Group(); const fr = sm(0xf8f8f4, { roughness: 0.4 });
  for (const [ww, hh, x, y] of [[w, 0.08, 0, h / 2], [w, 0.08, 0, -h / 2], [0.08, h, -w / 2, 0], [0.08, h, w / 2, 0], [0.06, h, 0, 0]]) box(g, ww, hh, 0.12, fr, x, y, 0);
  box(g, w + 0.2, 0.06, 0.3, fr, 0, -h / 2 - 0.05, 0.12);
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.18, roughness: 0.05 })); g.add(gl);
  shadowAll(g); return g;
}
export function makeBathtub() { // along x, 1.7 long; top at y 0.58; origin floor centre
  const g = new THREE.Group(); const wh = sm(0xf6f6f2, { roughness: 0.2 });
  box(g, 1.7, 0.56, 0.78, wh, 0, 0.28, 0, 0.1);
  const inner = new THREE.Mesh(RB(1.5, 0.4, 0.6, 0.12), sm(0xdde8ee, { roughness: 0.15 })); inner.position.set(0, 0.42, 0); g.add(inner);
  const rim = new THREE.Mesh(RB(1.74, 0.06, 0.82, 0.03), wh); rim.position.y = 0.58; g.add(rim);
  const tap = new THREE.Group(); tap.position.set(-0.7, 0.62, -0.3); g.add(tap); cyl(tap, 0.025, 0.025, 0.25, metal(0xd8dcdf, 0.15), 0, 0.12, 0, 10); const sp = cyl(tap, 0.02, 0.02, 0.18, metal(0xd8dcdf, 0.15), 0, 0.24, 0.08, 10); sp.rotation.x = Math.PI / 2;
  shadowAll(g); g.userData.inner = inner; return g;
}
export function makeSink() { const g = new THREE.Group(); const wh = sm(0xf6f6f2, { roughness: 0.2 }); cyl(g, 0.09, 0.12, 0.75, wh, 0, 0.375, 0, 16); const b = new THREE.Mesh(RB(0.55, 0.14, 0.4, 0.06), wh); b.position.set(0, 0.8, 0.02); g.add(b); cyl(g, 0.018, 0.018, 0.16, metal(0xd8dcdf, 0.15), 0, 0.92, -0.14, 8); box(g, 0.45, 0.6, 0.03, new THREE.MeshStandardMaterial({ color: 0xcfe0ea, metalness: 0.9, roughness: 0.05 }), 0, 1.45, -0.18); shadowAll(g); return g; }
export function makeTV() { const g = new THREE.Group(); box(g, 0.9, 0.42, 0.4, sm(0x8a5a32), 0, 0.21, 0, 0.02); box(g, 0.86, 0.52, 0.05, sm(0x1a1a1e, { roughness: 0.3 }), 0, 0.72, 0, 0.02); const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.44), new THREE.MeshStandardMaterial({ color: 0x223344, emissive: 0x5a8ad8, emissiveIntensity: 0.5, roughness: 0.2 })); sc.position.set(0, 0.72, 0.027); g.add(sc); shadowAll(g); g.userData.screen = sc.material; return g; }
export function makeSideTable() { const g = new THREE.Group(); const w = sm(0x9a6a3a); cyl(g, 0.24, 0.24, 0.04, w, 0, 0.55, 0, 20); cyl(g, 0.03, 0.03, 0.53, w, 0, 0.27, 0, 8); cyl(g, 0.16, 0.18, 0.03, w, 0, 0.015, 0, 16); shadowAll(g); return g; }
export function makeUmbrella(col = 0xe8302a) { // handle at origin, shaft along +y; userData.canopy scale for opening
  const g = new THREE.Group(); cyl(g, 0.01, 0.01, 0.75, metal(0x333333), 0, 0.37, 0, 6);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 12, Math.PI), sm(0x3a2a1a)); hd.rotation.z = Math.PI; hd.position.set(0.04, 0, 0); g.add(hd);
  const can = new THREE.Group(); can.position.y = 0.74; g.add(can);
  const t = canvasTex(256, 64, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#' + new THREE.Color(col).getHexString(); c.fillRect(i * w / 8, 0, w / 8 + 1, h); } });
  const cm = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.28, 8, 1, true), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.6 })); cm.position.y = -0.06; can.add(cm);
  shadowAll(g); g.userData.canopy = can; return g;
}
export function makeHose(pts, r = 0.035, col = 0xf2c21f) { const c = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.3); const m = new THREE.Mesh(new THREE.TubeGeometry(c, 120, r, 10), sm(col, { roughness: 0.5 })); m.castShadow = true; m.userData.n = m.geometry.index.count; return m; }
export function makeSealGun() { // grip at origin, nozzle along +z
  const g = new THREE.Group(); const b = cyl(g, 0.045, 0.045, 0.3, sm(0xe8e8e0), 0, 0, 0.06, 14); b.rotation.x = Math.PI / 2; const n = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.14, 10), sm(0xf2f2f2)); n.rotation.x = Math.PI / 2; n.position.z = 0.28; g.add(n);
  box(g, 0.03, 0.12, 0.05, metal(0x2a6ad8, 0.4), 0, -0.07, -0.03); box(g, 0.02, 0.03, 0.34, metal(0x9a9a9a), 0, 0.055, 0.04); shadowAll(g); return g; }
export function makeTorch() { // welding torch, grip at origin, tip along +z
  const g = new THREE.Group(); const b = cyl(g, 0.025, 0.03, 0.22, sm(0x2a2a2a), 0, 0, 0.0, 10); b.rotation.x = Math.PI / 2; const n = cyl(g, 0.012, 0.015, 0.14, metal(0xc89a4a, 0.3), 0, -0.02, 0.17, 8); n.rotation.x = Math.PI / 2 + 0.4; shadowAll(g); return g; }
export function makeWeldMask() { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 14, -Math.PI * 0.45, Math.PI * 0.9, Math.PI * 0.2, Math.PI * 0.6), sm(0x2a2a30, { side: THREE.DoubleSide, roughness: 0.5 })); m.scale.set(1.35, 0.95, 1.15); g.add(m); const v = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.13), sm(0x3a6a3a, { roughness: 0.1, metalness: 0.5 })); v.position.set(0, 0.04, 0.42); g.add(v); shadowAll(g); return g; }

// ================= INFLATABLE POOL =================
export function makeInflatable(R = 1.7) {
  const g = new THREE.Group(); const ringT = canvasTex(512, 64, (c, w, h) => { c.fillStyle = '#3aa0f0'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd21f'; for (let i = 0; i < 10; i++) { c.beginPath(); c.arc(i * w / 10 + 25, h / 2, 12, 0, 7); c.fill(); } }, [1, 1]);
  const cols = [new THREE.MeshStandardMaterial({ map: ringT, roughness: 0.3 }), sm(0xffffff, { roughness: 0.3 }), sm(0x3aa0f0, { roughness: 0.3 })];
  const rings = []; const tr = 0.22;
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(R, tr, 18, 64), cols[i]); m.rotation.x = Math.PI / 2; m.position.y = tr + i * tr * 1.75; g.add(m); rings.push(m); }
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R + 0.05, 48), sm(0x3aa0f0, { roughness: 0.4 })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.012; g.add(floor);
  shadowAll(g); g.userData = { rings, R, tr, top: tr + 2 * tr * 1.75 + tr }; return g;
}

// ================= STEEL I-BEAM (along x) =================
export function makeIBeam(L = 6.8, h = 0.3, w = 0.2, col = 0xd0502a) {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.35 });
  box(g, L, 0.03, w, m, 0, h / 2 - 0.015, 0); box(g, L, 0.03, w, m, 0, -h / 2 + 0.015, 0); box(g, L, h - 0.06, 0.025, m, 0, 0, 0);
  // bolt plates near both ends
  for (const s of [-1, 1]) { box(g, 0.04, h + 0.06, w + 0.12, metal(0x8a8e94, 0.4), s * (L / 2 - 0.45), 0, 0); for (const y of [-0.08, 0.08]) for (const z of [-0.1, 0.1]) { const b = cyl(g, 0.018, 0.018, 0.05, metal(0xb8bcc0, 0.3), s * (L / 2 - 0.45) - s * 0.03, y, z, 6); b.rotation.z = Math.PI / 2; } }
  shadowAll(g); return g;
}

// ================= POOL BOWL =================
// rectangular bowl: x∈[-W/2,W/2], z∈[-D/2,D/2], y∈[0,H] (local). Glass front (z = +D/2). userData.water (scale.y = level 0..1), seams[], waterTop.
export function mosaicTex() { return canvasTex(512, 512, (c, w, h) => { const r = rng(5); const n = 16; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = r(); c.fillStyle = k > 0.8 ? '#7fd4f4' : k > 0.4 ? '#3ab0e4' : '#2a98d0'; c.fillRect(i * w / n, j * h / n, w / n, h / n); c.fillStyle = 'rgba(255,255,255,0.65)'; c.fillRect(i * w / n, j * h / n, w / n, 2); c.fillRect(i * w / n, j * h / n, 2, h / n); } }, [3, 1]); }
export function causticTex() { return canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); const r = rng(9); c.strokeStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 70; i++) { c.lineWidth = 2 + r() * 4; c.beginPath(); const x = r() * w, y = r() * h; c.moveTo(x, y); for (let k = 0; k < 4; k++) c.quadraticCurveTo(x + (r() - 0.5) * 120, y + (r() - 0.5) * 120, x + (r() - 0.5) * 160, y + (r() - 0.5) * 160); c.stroke(); } }, [2, 2], false); }
export function makeBowl(W = 4.8, D = 3.2, H = 1.2, wall = 0.14) {
  const g = new THREE.Group(); const mos = mosaicTex(); mos.repeat.set(W / 1.2, H / 1.2);
  const tileM = new THREE.MeshStandardMaterial({ map: mos, roughness: 0.25 });
  const outM = sm(0xe8e4dc, { roughness: 0.6 }); const cop = sm(0xf8f6f0, { roughness: 0.4 });
  const bt = box(g, W, wall, D, outM, 0, wall / 2, 0);
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(W - 2 * wall, D - wall), new THREE.MeshStandardMaterial({ map: mos.clone(), roughness: 0.25 })); inner.material.map.repeat.set(W / 1.2, D / 1.2); inner.material.map.needsUpdate = true; inner.rotation.x = -Math.PI / 2; inner.position.set(0, wall + 0.003, -wall / 2); g.add(inner);
  // back + ends (outer shell + tiled inner faces)
  box(g, W, H, wall, outM, 0, H / 2, -D / 2 + wall / 2); { const p = new THREE.Mesh(new THREE.PlaneGeometry(W - 2 * wall, H - wall), tileM); p.position.set(0, wall + (H - wall) / 2, -D / 2 + wall + 0.003); g.add(p); }
  for (const s of [-1, 1]) { box(g, wall, H, D, outM, s * (W / 2 - wall / 2), H / 2, 0); const p = new THREE.Mesh(new THREE.PlaneGeometry(D - wall, H - wall), tileM.clone()); p.material.map = mos.clone(); p.material.map.repeat.set(D / 1.2, H / 1.2); p.material.map.needsUpdate = true; p.rotation.y = -s * Math.PI / 2; p.position.set(s * (W / 2 - wall - 0.003), wall + (H - wall) / 2, -wall / 2); g.add(p); }
  // coping (rim) on back + ends + front frame
  box(g, W + 0.12, 0.08, 0.26, cop, 0, H + 0.04, -D / 2 + 0.1, 0.02); for (const s of [-1, 1]) box(g, 0.26, 0.08, D + 0.06, cop, s * (W / 2 - 0.1), H + 0.04, 0, 0.02);
  const frM = metal(0x9aa4ae, 0.3); box(g, W, 0.08, 0.1, frM, 0, H + 0.02, D / 2 - 0.05); box(g, W, 0.1, 0.1, frM, 0, wall + 0.03, D / 2 - 0.05);
  for (const s of [-1, 0, 1]) box(g, 0.07, H, 0.1, frM, s * (W / 2 - 0.04), H / 2 + 0.02, D / 2 - 0.05);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, H - 0.1), new THREE.MeshStandardMaterial({ color: 0xd8f0ff, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false })); glass.position.set(0, H / 2 + 0.06, D / 2 - 0.05); glass.renderOrder = 5; g.add(glass);
  // water volume (scaled in y by level)
  const wd = new THREE.Group(); wd.position.y = wall; g.add(wd);
  const wH = H - wall - 0.1; const wv = new THREE.Mesh(new THREE.BoxGeometry(W - 2 * wall - 0.01, 1, D - wall - 0.1), new THREE.MeshStandardMaterial({ color: 0x2aa8e8, transparent: true, opacity: 0.5, roughness: 0.1, depthWrite: false }));
  wv.geometry.translate(0, 0.5, 0); wv.position.z = -wall / 2 - 0.04; wv.renderOrder = 4; wd.add(wv);
  const ct = causticTex(); const top = new THREE.Mesh(new THREE.PlaneGeometry(W - 2 * wall - 0.01, D - wall - 0.1, 24, 16), new THREE.MeshStandardMaterial({ color: 0x5ac8f8, transparent: true, opacity: 0.6, roughness: 0.05, metalness: 0.1, emissive: 0xffffff, emissiveMap: ct, emissiveIntensity: 0.35, depthWrite: false }));
  top.rotation.x = -Math.PI / 2; top.position.z = -wall / 2 - 0.04; top.renderOrder = 4; wd.add(top);
  // seams: inner bottom edges + corner verticals (sealant beads), each with a draw progress (scale)
  const seamM = sm(0xf4f4f4, { roughness: 0.3, emissive: 0x9adcff, emissiveIntensity: 0 }); const seams = [];
  const bead = (len, x, y, z, axis) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 8), seamM); const p = new THREE.Group(); p.position.set(x, y, z); g.add(p); m.position.y = len / 2; p.add(m);
    if (axis === 'x') p.rotation.z = -Math.PI / 2; if (axis === 'z') p.rotation.x = Math.PI / 2; p.scale.set(1, 0.0001, 1); seams.push(p); return p; };
  const xi = W / 2 - wall, zb = -D / 2 + wall, zf = D / 2 - 0.1, y0 = wall + 0.02;
  bead(2 * xi, -xi, y0, zb + 0.02, 'x'); bead(zf - zb, xi - 0.02, y0, zb, 'z'); bead(2 * xi, -xi, y0, zf - 0.03, 'x'); bead(zf - zb, -xi + 0.02, y0, zb, 'z');
  bead(H - wall, -xi + 0.02, y0, zb + 0.02, 'y'); bead(H - wall, xi - 0.02, y0, zb + 0.02, 'y'); bead(H - wall, -xi + 0.02, y0, zf - 0.03, 'y'); bead(H - wall, xi - 0.02, y0, zf - 0.03, 'y');
  shadowAll(g); glass.castShadow = false; wv.castShadow = false; top.castShadow = false; for (const o of [wv, top, glass]) o.receiveShadow = false;
  g.userData = { W, D, H, wall, water: wd, wv, wH, top, caustic: ct, seams, seamM, glass };
  return g;
}
// counter-current swim unit (mounts on an end wall; nozzle along +x)
export function makeMotor() {
  const g = new THREE.Group(); const body = sm(0xf4f4f0, { roughness: 0.35 });
  box(g, 0.16, 0.6, 0.7, body, 0, 0, 0, 0.05);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.03, 10, 32), metal(0xc8ccd0, 0.2)); ring.rotation.y = Math.PI / 2; ring.position.x = 0.09; g.add(ring);
  const gr = new THREE.Mesh(new THREE.CircleGeometry(0.16, 32), sm(0x2a2e34)); gr.rotation.y = Math.PI / 2; gr.position.x = 0.085; g.add(gr);
  const fan = new THREE.Group(); fan.position.x = 0.1; g.add(fan);
  for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.13, 0.05), metal(0xd8dce0, 0.2)); b.position.y = 0.07; const p = new THREE.Group(); p.rotation.x = i * 1.2566; b.rotation.y = 0.5; p.add(b); fan.add(p); }
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.025, 12), new THREE.MeshBasicMaterial({ color: 0x3aff6a, toneMapped: false })); led.rotation.y = Math.PI / 2; led.position.set(0.085, 0.24, 0.24); g.add(led);
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.1), new THREE.MeshStandardMaterial({ map: canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#2a6ad8'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '800 40px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ТУРБО', w / 2, h / 2 + 2); }) })); lbl.rotation.y = Math.PI / 2; lbl.position.set(0.085, -0.22, 0); g.add(lbl);
  shadowAll(g); g.userData = { fan, led }; return g;
}
// panel-building facade: one 3 m × 3.1 m bay per tile (window + balcony strip)
export function facadeTex() {
  return canvasTex(512, 512, (c, w, h) => { const r = rng(4); c.fillStyle = '#e8dcc4'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '120,100,70'},${r() * 0.1})`; c.fillRect(r() * w, r() * h, 3, 3); }
    c.fillStyle = 'rgba(90,70,50,0.35)'; c.fillRect(0, h - 6, w, 6); c.fillRect(w - 4, 0, 4, h); c.fillRect(w / 2 - 2, 0, 3, h); // panel joints
    for (const x0 of [0, w / 2]) { c.fillStyle = '#f8f6f0'; c.fillRect(x0 + 50, 110, 160, 230); const gr = c.createLinearGradient(0, 120, 0, 330); gr.addColorStop(0, '#9ac8e8'); gr.addColorStop(1, '#4a6a8a'); c.fillStyle = gr; c.fillRect(x0 + 60, 120, 140, 210);
      c.fillStyle = '#f8f6f0'; c.fillRect(x0 + 126, 120, 8, 210); c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.moveTo(x0 + 70, 320); c.lineTo(x0 + 110, 125); c.lineTo(x0 + 125, 125); c.lineTo(x0 + 85, 320); c.fill(); }
    c.fillStyle = '#c8b89a'; c.fillRect(20, 380, 220, 70); c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(20, 440, 220, 10); c.fillStyle = '#d87a4a'; c.fillRect(276, 380, 220, 70); c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(276, 440, 220, 10); });
}
// thin flat ribbon along a polyline in the xy plane (cracks); drawRange reveals it progressively
export function ribbon(pts, w, mat) {
  const P = [], I = []; for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; const dx = b[0] - a[0], dy = b[1] - a[1]; const L = Math.hypot(dx, dy) || 1; const nx = -dy / L * w / 2, ny = dx / L * w / 2; P.push(pts[i][0] + nx, pts[i][1] + ny, 0, pts[i][0] - nx, pts[i][1] - ny, 0); if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.userData.n = I.length; return m;
}
export function crackPts(x0, y0, dx, dy, n, seed) { const r = rng(seed); const pts = [[x0, y0]]; let x = x0, y = y0; for (let i = 0; i < n; i++) { x += dx + (r() - 0.5) * 0.12; y += dy + (r() - 0.5) * 0.12; pts.push([x, y]); } return pts; }
