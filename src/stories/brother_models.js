// Models for «Тайник от брата»: cutaway two-storey house (hero's room, hallway, stairs, mom's bedroom, kitchen), props
// (commode, TV with game screen, console, beanbag, bed, steel brackets + beam, soundproof wall + studio foam, bookcase-door
// with the fake book «ПОДПИШИСЬ», tree with a branch, bush), hand props (drill, hammer, glass, pole saw, screwdriver, gamepad).
import * as THREE from 'three';
import { rng, hash, canvasTex } from '../lib.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './bus_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

// ---------- layout ----------
export const L = {
  F1: 0, C1: 2.75, F2: 3.0, C2: 5.7, ZB: -3.2, XL: -6.75, XR: 4.75, WT: 0.25,
  PX0: -1.1, PX1: -0.9, DZ0: -1.7, DZ1: -0.7, DH: 2.1, // partition + door (z range) on floor 2
  SX0: -0.5, SX1: -0.35, // soundproof second wall
  HOLE: -4.4, // stair hole: x < HOLE on floor 2
  WIN: { z0: -2.55, z1: -1.35, y0: 1.05, y1: 2.25 }, // window in the right wall (y relative to F2)
  TREE: V3(8.2, 0, -1.9), BR_Y: 3.78,
};

// ---------- textures ----------
const T = (w, h, draw, rep = [1, 1]) => canvasTex(w, h, draw, rep);
export const tex = {
  room: () => T(512, 512, (g, w, h) => { g.fillStyle = '#4f7cff'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x, 0, 30, h); } const r = rng(3);
    for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h * 0.75; g.fillStyle = 'rgba(255,240,140,0.55)'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? 4 : 10; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }
    g.fillStyle = '#ffffff'; g.fillRect(0, h * 0.86, w, h * 0.14); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, h * 0.86, w, 6); }),
  hall: () => T(512, 512, (g, w, h) => { g.fillStyle = '#ffc93c'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 64) for (let x = (y / 64 % 2) * 32; x < w; x += 64) { g.fillStyle = '#ff9f1c'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(x - 2, y - 3, 3, 0, 7); g.fill(); }
    g.fillStyle = '#b5651d'; g.fillRect(0, h * 0.84, w, h * 0.16); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, h * 0.84, w, 5); }),
  mom: () => T(512, 512, (g, w, h) => { g.fillStyle = '#ff8fb8'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 42) { g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x, 0, 12, h); } for (let y = 30; y < h * 0.8; y += 80) for (let x = 20 + (y % 160 ? 20 : 0); x < w; x += 84) { g.fillStyle = '#fff3a0'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * 8, y + Math.sin(k * 1.257) * 8, 6, 0, 7); g.fill(); } g.fillStyle = '#ff5a8a'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } }),
  kitchen: () => T(512, 512, (g, w, h) => { g.fillStyle = '#7fe3b9'; g.fillRect(0, 0, w, h); for (let y = h * 0.45; y < h; y += 42) for (let x = (Math.floor(y / 42) % 2) * 21; x < w; x += 42) { g.fillStyle = '#ffffff'; g.fillRect(x + 2, y + 2, 38, 38); g.fillStyle = 'rgba(0,120,100,0.15)'; g.fillRect(x + 2, y + 34, 38, 6); } }),
  cut: () => T(256, 256, (g, w, h) => { g.fillStyle = '#fff4dc'; g.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 400; i++) { g.fillStyle = r() > 0.5 ? 'rgba(220,190,150,0.35)' : 'rgba(255,255,255,0.6)'; g.fillRect(r() * w, r() * h, 2 + r() * 4, 2 + r() * 4); } }),
  siding: () => T(512, 512, (g, w, h) => { g.fillStyle = '#7ec8ff'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(0,40,90,0.18)'; g.fillRect(0, y + 27, w, 5); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, y, w, 3); } }),
  roof: () => T(512, 512, (g, w, h) => { g.fillStyle = '#e8432a'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 40) for (let x = (y / 40 % 2) * 32; x < w + 64; x += 64) { g.fillStyle = '#c8321e'; g.beginPath(); g.arc(x, y + 40, 32, Math.PI, 0); g.fill(); g.fillStyle = '#ff6a4a'; g.beginPath(); g.arc(x, y + 38, 28, Math.PI * 1.1, Math.PI * 1.5); g.lineTo(x, y + 38); g.fill(); } }),
  grass: () => T(512, 512, (g, w, h) => { g.fillStyle = '#58c43a'; g.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 6000; i++) { g.fillStyle = ['#6fdc4a', '#46a82e', '#7fe85a', '#3f9a2a'][i % 4]; g.globalAlpha = 0.7; g.fillRect(r() * w, r() * h, 2, 4 + r() * 6); } g.globalAlpha = 1; }),
  carpet: () => T(512, 512, (g, w, h) => { g.fillStyle = '#ff5a5f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffd23f'; g.lineWidth = 18; g.strokeRect(30, 30, w - 60, h - 60); g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.strokeRect(60, 60, w - 120, h - 120); for (let i = 0; i < 6; i++) { g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(w / 2, h / 2, 140 - i * 22, 0, 7); g.fillStyle = i % 2 ? '#ff5a5f' : '#ffd23f'; g.fill(); } }),
};

// ---------- small helpers ----------
export function poster(c1, c2, title, w = 0.6, h = 0.85) {
  const t = canvasTex(300, 420, (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(W / 2, H * 0.45, 70, 0, 7); g.fill(); g.fillStyle = c2; g.beginPath(); g.arc(W / 2, H * 0.45, 44, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '800 52px Mont'; g.textAlign = 'center'; g.fillText(title, W / 2, H * 0.85); g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10); });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
}

// ---------- furniture ----------
export function makeCommode() { // long side along z (1.2), depth along x (0.6), origin at floor centre
  const g = new THREE.Group(); const body = sm(0xff7a1a, { roughness: 0.5 }), dr = sm(0xffd23f, { roughness: 0.45 }), kn = metal(0x333333, 0.3);
  box(g, 0.6, 1.0, 1.2, body, 0, 0.56, 0, 0.04); box(g, 0.64, 0.05, 1.26, sm(0xd9580a), 0, 1.08, 0, 0.02);
  for (let i = 0; i < 3; i++) { box(g, 0.04, 0.26, 1.06, dr, 0.3, 0.28 + i * 0.3, 0, 0.02); box(g, 0.04, 0.26, 1.06, dr, -0.3, 0.28 + i * 0.3, 0, 0.02); for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), kn); k.position.set(s * 0.33, 0.28 + i * 0.3, 0); g.add(k); } }
  for (const x of [-0.24, 0.24]) for (const z of [-0.5, 0.5]) cyl(g, 0.03, 0.025, 0.08, sm(0x5a3a1a), x, 0.04, z, 8);
  // lamp + photo frame on top
  cyl(g, 0.07, 0.09, 0.03, sm(0x2a2a2a), 0, 1.12, 0.35, 12); cyl(g, 0.012, 0.012, 0.25, metal(0x888888), 0, 1.25, 0.35, 6); const sh = cyl(g, 0.06, 0.13, 0.14, sm(0x4ac8ff), 0, 1.4, 0.35, 16);
  box(g, 0.03, 0.22, 0.17, sm(0x8a5a32), 0.05, 1.21, -0.3);
  return shadowAll(g);
}
export function makeTV(screenTex) { // screen faces +z, origin bottom centre of the stand
  const g = new THREE.Group(); const blk = sm(0x18181c, { roughness: 0.35 });
  box(g, 1.7, 0.5, 0.45, sm(0x2b2d42, { roughness: 0.5 }), 0, 0.25, 0, 0.03); for (const x of [-0.42, 0.42]) box(g, 0.78, 0.3, 0.02, sm(0x3d405b), x, 0.25, 0.23, 0.01);
  box(g, 1.62, 0.95, 0.07, blk, 0, 1.15, -0.1, 0.02); box(g, 0.3, 0.05, 0.25, blk, 0, 0.52, -0.05); box(g, 0.06, 0.12, 0.04, blk, 0, 0.6, -0.1);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.86), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false })); scr.position.set(0, 1.15, -0.06); g.add(scr);
  // console (white, vertical) on the stand
  const con = new THREE.Group(); const wh = sm(0xf4f6fa, { roughness: 0.3 }); box(con, 0.1, 0.42, 0.28, wh, 0, 0.21, 0, 0.04); box(con, 0.06, 0.4, 0.24, sm(0x111111, { roughness: 0.3 }), 0, 0.21, 0, 0.02);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.3, 0.012), new THREE.MeshBasicMaterial({ color: 0x3aa0ff, toneMapped: false })); led.position.set(0.062, 0.21, 0.12); con.add(led); con.position.set(0.7, 0.5, 0.09); con.rotation.y = 0; g.add(con);
  g.userData = { screen: scr, console: con, led };
  shadowAll(g); scr.castShadow = false; return g;
}
export function makeBeanbag() {
  const g = new THREE.Group(); const geo = new THREE.SphereGeometry(0.5, 32, 20); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { let y = p.getY(i); const x = p.getX(i), z = p.getZ(i); y = y < 0 ? y * 0.55 : y * 0.7; const dent = Math.exp(-((x) ** 2 + (z + 0.05) ** 2) / 0.08) * (y > 0 ? 0.22 : 0); p.setXYZ(i, x * 1.05, y - dent, z); }
  geo.computeVertexNormals(); const m = new THREE.Mesh(geo, sm(0xa23cff, { roughness: 0.6 })); m.position.y = 0.28; g.add(m);
  const back = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 16), sm(0xa23cff, { roughness: 0.6 })); back.scale.set(1.3, 1.1, 0.6); back.position.set(0, 0.55, 0.3); g.add(back); // backrest toward +z (hero faces -z, the TV)
  return shadowAll(g);
}
export function makeBed() { // along z: head at -z; origin floor at head-centre; length 1.95 (+z), width 1.15 (x); mattress top y = 0.74
  const g = new THREE.Group(); const fr = sm(0x2a9df4, { roughness: 0.5 }), leg = sm(0x1a5a9a);
  box(g, 1.2, 0.12, 1.95, fr, 0, 0.48, 0.975, 0.03); for (const x of [-0.55, 0.55]) for (const z of [0.05, 1.9]) box(g, 0.08, 0.44, 0.08, leg, x, 0.22, z, 0.02);
  box(g, 1.2, 0.9, 0.08, fr, 0, 0.75, 0.0, 0.03); box(g, 1.2, 0.35, 0.06, fr, 0, 0.62, 1.92, 0.03);
  box(g, 1.12, 0.18, 1.85, sm(0xffffff, { roughness: 0.85 }), 0, 0.63, 0.97, 0.06);
  const bl = box(g, 1.16, 0.08, 1.3, sm(0xffd23f, { roughness: 0.8 }), 0, 0.73, 1.22, 0.04); box(g, 0.7, 0.14, 0.32, sm(0xffffff, { roughness: 0.8 }), 0, 0.79, 0.28, 0.07);
  for (let i = 0; i < 4; i++) box(g, 1.17, 0.085, 0.1, sm(0xff7a1a), 0, 0.73, 0.7 + i * 0.3, 0.02);
  return shadowAll(g);
}
export function makeMomBed() { // same convention; double bed, pink
  const g = new THREE.Group(); const fr = sm(0xb35a8a, { roughness: 0.5 });
  box(g, 1.5, 0.12, 2.0, fr, 0, 0.32, 1.0, 0.03); for (const x of [-0.7, 0.7]) for (const z of [0.05, 1.95]) box(g, 0.08, 0.3, 0.08, fr, x, 0.15, z, 0.02);
  box(g, 1.5, 1.0, 0.08, fr, 0, 0.75, 0.0, 0.04);
  box(g, 1.42, 0.2, 1.9, sm(0xffffff, { roughness: 0.85 }), 0, 0.48, 1.0, 0.06); box(g, 0.55, 0.15, 0.32, sm(0xfff0f6), -0.33, 0.64, 0.3, 0.07); box(g, 0.55, 0.15, 0.32, sm(0xfff0f6), 0.33, 0.64, 0.3, 0.07);
  const bl = new THREE.Group(); box(bl, 1.48, 0.1, 1.3, sm(0x9b5de5, { roughness: 0.8 }), 0, 0, 0, 0.04); for (let i = 0; i < 5; i++) box(bl, 1.49, 0.105, 0.08, sm(0xf15bb5), 0, 0, -0.5 + i * 0.25, 0.02); bl.position.set(0, 0.62, 1.3); g.add(bl); g.userData.blanket = bl;
  return shadowAll(g);
}
export function makeNightstand(lampOn) { const g = new THREE.Group(); box(g, 0.45, 0.5, 0.4, sm(0xffffff), 0, 0.25, 0, 0.03); cyl(g, 0.08, 0.1, 0.04, sm(0x333333), 0, 0.52, 0, 12); cyl(g, 0.012, 0.012, 0.22, metal(0x999999), 0, 0.64, 0, 6);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, 0.16, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xfff1b0, emissive: 0xffc860, emissiveIntensity: 0, side: THREE.DoubleSide })); sh.position.y = 0.78; g.add(sh); g.userData.shade = sh.material; return shadowAll(g); }
export function makeDesk() { const g = new THREE.Group(); const w = sm(0xffffff); box(g, 1.1, 0.05, 0.55, w, 0, 0.75, 0, 0.02); for (const x of [-0.5, 0.5]) box(g, 0.05, 0.75, 0.5, sm(0xff5a5f), x, 0.375, 0);
  box(g, 0.32, 0.22, 0.03, sm(0x222222), -0.2, 0.9, -0.15, 0.01); for (let i = 0; i < 4; i++) box(g, 0.05, 0.22, 0.16, sm([0xff5a5f, 0x2a9df4, 0xffd23f, 0x2ec4b6][i]), 0.3 + i * 0.055, 0.89, -0.12); return shadowAll(g); }
export function makeFridge() { const g = new THREE.Group(); box(g, 0.75, 1.8, 0.7, sm(0xf2f2f2, { roughness: 0.3 }), 0, 0.9, 0, 0.06); box(g, 0.02, 0.4, 0.04, metal(0x999999), 0.3, 1.3, 0.36); box(g, 0.02, 0.3, 0.04, metal(0x999999), 0.3, 0.55, 0.36); box(g, 0.74, 0.02, 0.02, sm(0xcccccc), 0, 1.05, 0.355); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), sm([0xff5a5f, 0xffd23f, 0x2a9df4, 0x2ec4b6][i])); m.position.set(-0.2 + i * 0.08, 1.4 - i * 0.07, 0.36); g.add(m); } return shadowAll(g); }
export function makeKitchenTable() { const g = new THREE.Group(); box(g, 1.2, 0.05, 0.8, sm(0xffd23f), 0, 0.74, 0, 0.02); for (const x of [-0.55, 0.55]) for (const z of [-0.35, 0.35]) cyl(g, 0.03, 0.03, 0.74, sm(0xffffff), x, 0.37, z, 8);
  cyl(g, 0.12, 0.1, 0.12, sm(0xff5a5f), 0.2, 0.83, 0, 16); for (let i = 0; i < 3; i++) { const a = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), sm([0xff3a2a, 0x7ed957, 0xffd23f][i])); a.position.set(0.15 + i * 0.05, 0.92, (i - 1) * 0.04); g.add(a); } return shadowAll(g); }
export function makeCounter() { const g = new THREE.Group(); box(g, 2.0, 0.9, 0.6, sm(0xffffff), 0, 0.45, 0, 0.02); box(g, 2.05, 0.05, 0.64, sm(0x3d405b), 0, 0.92, 0, 0.01); for (let i = 0; i < 4; i++) box(g, 0.46, 0.8, 0.02, sm(0x2ec4b6), -0.75 + i * 0.5, 0.45, 0.31, 0.01);
  cyl(g, 0.15, 0.15, 0.04, sm(0x222222), 0.5, 0.96, 0, 20); cyl(g, 0.13, 0.12, 0.14, metal(0xcccccc, 0.25), 0.5, 1.06, 0, 16); return shadowAll(g); }

// steel bracket: U-cradle on a wall plate (wall at -x side, opening up), origin = cradle centre
export function makeBracket() { const g = new THREE.Group(); const st = metal(0x9aa6b2, 0.3), bolt = metal(0x444444, 0.4);
  box(g, 0.03, 0.42, 0.2, st, -0.12, -0.02, 0); box(g, 0.24, 0.03, 0.2, st, 0, -0.115, 0); box(g, 0.03, 0.2, 0.2, st, 0.11, -0.02, 0);
  for (const y of [-0.17, 0.12]) { const b = cyl(g, 0.022, 0.022, 0.03, bolt, -0.1, y, 0, 8); b.rotation.z = Math.PI / 2; } return shadowAll(g); }
export function makeBeam(len = 1.75) { const g = new THREE.Group(); const t = canvasTex(512, 64, (c, w, h) => { c.fillStyle = '#b5743a'; c.fillRect(0, 0, w, h); const r = rng(4); for (let k = 0; k < 16; k++) { c.strokeStyle = `rgba(80,40,10,${0.2 + r() * 0.3})`; c.lineWidth = 1 + r() * 2; c.beginPath(); const y = r() * h; c.moveTo(0, y); for (let x = 0; x <= w; x += 32) c.lineTo(x, y + Math.sin(x * 0.02 + k) * 3); c.stroke(); } c.strokeStyle = 'rgba(60,30,8,0.6)'; for (let q = 1; q < 5; q++) { c.beginPath(); c.ellipse(300, 30, q * 7, q * 3, 0, 0, 7); c.stroke(); } });
  const m = new THREE.Mesh(RB(0.16, 0.2, len, 0.025), new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 })); m.geometry.attributes.uv && 0; g.add(m); // along z
  for (const s of [-1, 1]) box(g, 0.165, 0.03, 0.04, metal(0x555555, 0.4), 0, 0, s * (len / 2 - 0.12)); return shadowAll(g); }
// door panel: hinge edge at origin (z=0), panel extends toward -z? we pass sign; thickness along x
export function makeDoor(w = 1.0, h = 2.05) { const g = new THREE.Group(); const pan = new THREE.Group(); g.add(pan);
  box(pan, 0.07, h, w, sm(0xffffff, { roughness: 0.45 }), 0, h / 2, w / 2, 0.015); for (const y of [0.55, 1.45]) for (const s of [-1, 1]) box(pan, 0.08, 0.62, w * 0.36, sm(0xf0f0f6, { roughness: 0.5 }), 0, y, w / 2 + s * w * 0.2, 0.02);
  for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), metal(0xffd23f, 0.25)); k.position.set(s * 0.07, 1.0, w - 0.1); pan.add(k); }
  const sign = canvasTex(256, 128, (c, W, H) => { c.fillStyle = '#ff3a2a'; c.beginPath(); c.roundRect(4, 4, W - 8, H - 8, 18); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 6; c.stroke(); c.fillStyle = '#fff'; c.font = '800 44px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('НЕ ВХОДИТЬ', W / 2, H / 2 + 2); });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.5 })); sg.position.set(-0.045, 1.55, w / 2); sg.rotation.y = -Math.PI / 2; pan.add(sg);
  for (const y of [0.3, 1.75]) box(pan, 0.03, 0.12, 0.04, metal(0xc0c0c0, 0.3), -0.04, y, 0.0);
  const strip = box(pan, 0.11, 0.07, w, sm(0x1a1a1a, { roughness: 0.9 }), 0.02, 0.035, w / 2, 0.01); strip.visible = false; g.userData.strip = strip; return shadowAll(g); }

// soundproof second wall slabs + studio foam
export function makeFoamPanel(col) { const g = new THREE.Group(); const m = sm(col, { roughness: 0.95 }); box(g, 0.03, 0.5, 0.5, m, 0, 0, 0); const pg = new THREE.ConeGeometry(0.06, 0.08, 4); pg.rotateZ(-Math.PI / 2); pg.rotateX(Math.PI / 4);
  const pts = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const c = pg.clone(); c.translate(0.055, -0.1875 + i * 0.125, -0.1875 + j * 0.125); pts.push(c); }
  const mg = new THREE.Mesh(mergeG(pts), m); g.add(mg); return shadowAll(g); }
function mergeG(list) { let n = 0; for (const g of list) n += (g.index ? g.index.count : g.attributes.position.count); const ng = list.map((g) => (g.index ? g.toNonIndexed() : g)); const pos = [], nor = []; for (const g of ng) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.computeVertexNormals(); return o; }

// bookcase door: front faces -x (hallway), origin = hinge corner (x = back face at +x side, z = back end); extends toward +z by w
export function makeBookcase(w = 1.3, h = 2.3, d = 0.34) {
  const g = new THREE.Group(); const wood = sm(0x8b4a1e, { roughness: 0.6 }); const inner = sm(0x5c2e10, { roughness: 0.7 });
  box(g, 0.04, h, w, wood, -0.02, h / 2, w / 2, 0.01); box(g, 0.01, h - 0.1, w - 0.1, inner, -0.045, h / 2, w / 2);
  const shelves = [0.06, 0.6, 1.15, 1.7, 2.22]; for (const y of shelves) box(g, d + 0.02, 0.05, w, wood, -d / 2 - 0.01, y, w / 2, 0.01);
  for (const s of [0, 1]) box(g, d + 0.02, h, 0.05, wood, -d / 2 - 0.01, h / 2, s ? w - 0.025 : 0.025, 0.01);
  const cols = [0xff3a2a, 0x2a9df4, 0xffd23f, 0x2ec4b6, 0x9b5de5, 0xff7a1a, 0x7ed957, 0xf15bb5, 0xffffff, 0x3d405b];
  const r = rng(12); let fake = null;
  for (let si = 0; si < 4; si++) { let z = 0.06; const y0 = shelves[si] + 0.025; while (z < w - 0.1) { const bw = 0.04 + r() * 0.05, bh = 0.34 + r() * 0.14; if (z + bw > w - 0.06) break; const isFake = si === 2 && !fake && z > 0.55;
      const b = new THREE.Group(); box(b, d * 0.8, bh, bw, sm(isFake ? 0xe8302a : cols[Math.floor(r() * cols.length)], { roughness: 0.55 }), 0, bh / 2, 0, 0.008);
      box(b, d * 0.8 + 0.004, 0.025, bw + 0.004, sm(0xffd23f), 0, bh * 0.8, 0, 0); b.position.set(-d * 0.45, y0, z + bw / 2); b.rotation.x = r() < 0.12 && !isFake ? 0.12 : 0; g.add(b); if (isFake) { fake = b; fake.userData.bh = bh; fake.userData.bw = bw; } z += bw + 0.004; } }
  // fake book spine label «ПОДПИШИСЬ»
  { const lt = canvasTex(64, 320, (c, W, H) => { c.fillStyle = '#e8302a'; c.fillRect(0, 0, W, H); c.save(); c.translate(W / 2, H / 2); c.rotate(-Math.PI / 2); c.fillStyle = '#fff'; c.font = '800 36px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', 0, 2); c.restore(); });
    const bh = fake.userData.bh, bw = fake.userData.bw; const lb = new THREE.Mesh(new THREE.PlaneGeometry(bw * 0.92, bh * 0.92), new THREE.MeshBasicMaterial({ map: lt })); lb.position.set(-d * 0.4 - 0.003, bh / 2, 0); lb.rotation.y = -Math.PI / 2; fake.add(lb); }
  // top decor
  const pl = cyl(g, 0.08, 0.06, 0.14, sm(0xff7a1a), -d / 2, h + 0.07, 0.3, 12); const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), sm(0x3fbf3f)); leaf.position.set(-d / 2, h + 0.22, 0.3); g.add(leaf);
  g.userData.fake = fake; return shadowAll(g);
}

// ---------- tree / bush ----------
export function makeTree() { // trunk at origin; branch toward -x at y = BR_Y; returns {group, branch}
  const g = new THREE.Group(); const bark = sm(0x8b5a2b, { roughness: 0.9 }), leaf = sm(0x3fbf3f, { roughness: 0.8 }), leaf2 = sm(0x2fa84f, { roughness: 0.8 });
  cyl(g, 0.3, 0.42, 6.5, bark, 0, 3.25, 0, 16);
  for (const [x, y, z, r, m] of [[0, 7.0, 0, 1.9, leaf], [-1.1, 6.4, 0.4, 1.3, leaf2], [1.2, 6.2, -0.3, 1.4, leaf2], [0.4, 7.9, 0.2, 1.2, leaf], [-0.6, 7.6, -0.6, 1.1, leaf], [1.0, 5.2, 0.6, 0.9, leaf]]) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 3), m); s.position.set(x, y, z); g.add(s); }
  // upper side branch (decor)
  const b2 = cyl(g, 0.1, 0.15, 1.6, bark, 0.8, 5.0, 0, 10); b2.rotation.z = -1.0;
  // the branch to the window (separate group so it can fall); pivot at trunk side (x = -0.25)
  const br = new THREE.Group(); const len = 3.0; const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.17, len, 12), bark); bm.rotation.z = Math.PI / 2; bm.position.x = -len / 2; br.add(bm);
  for (const [x, a] of [[-1.0, 0.7], [-2.1, -0.6], [-2.7, 0.9]]) { const tw = cyl(br, 0.03, 0.05, 0.5, bark, x, 0.2, 0, 6); tw.rotation.z = a; const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 2), leaf); lf.position.set(x - Math.sin(a) * 0.35, 0.45, 0); br.add(lf); }
  br.position.set(-0.25, L.BR_Y, 0); g.add(br);
  g.userData.branch = br; return shadowAll(g);
}
export function makeBush(r = 0.9) { const g = new THREE.Group(); const m = sm(0x33b54a, { roughness: 0.85 }); for (const [x, y, z, s] of [[0, 0.5, 0, 1], [-0.5, 0.35, 0.2, 0.7], [0.55, 0.35, -0.1, 0.75], [0.1, 0.4, 0.45, 0.6]]) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.6 * s, 3), m); b.position.set(x * r, y * r, z * r); g.add(b); }
  for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), sm([0xff5a8a, 0xffd23f, 0xffffff][i % 3])); f.position.set(Math.cos(i * 1.1) * r * 0.55, 0.55 * r + Math.sin(i * 2.3) * 0.2, Math.sin(i * 1.1) * r * 0.5 + 0.2); g.add(f); } return shadowAll(g); }

// ---------- hand props (grip at origin, tool along -y unless noted) ----------
export function makeGamepad() { const g = new THREE.Group(); const b = sm(0x1c1c22, { roughness: 0.35 }); box(g, 0.2, 0.035, 0.1, b, 0, 0, 0, 0.015);
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.06, 4, 8), b); h.rotation.x = Math.PI / 2 - 0.4; h.position.set(s * 0.085, -0.01, 0.045); g.add(h); }
  for (const [x, c] of [[0.05, 0xff3a2a], [0.07, 0x3aff8a], [0.06, 0x3aa0ff]]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), sm(c)); k.position.set(x, 0.02, -0.01 + (c === 0x3aff8a ? 0.015 : 0)); g.add(k); }
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.006, 0.008), new THREE.MeshBasicMaterial({ color: 0x3aa0ff, toneMapped: false })); led.position.set(0, 0.018, -0.05); g.add(led); g.userData.led = led; return shadowAll(g); }
export function makeDrill() { const g = new THREE.Group(); const y = sm(0xffc21f, { roughness: 0.45 }), k = sm(0x222222); box(g, 0.06, 0.13, 0.07, k, 0, -0.03, 0, 0.02); box(g, 0.07, 0.09, 0.22, y, 0, 0.07, 0.06, 0.03); cyl(g, 0.025, 0.02, 0.05, k, 0, 0.07, 0.19, 10).rotation.x = Math.PI / 2;
  const bit = cyl(g, 0.006, 0.004, 0.11, metal(0xbbbbbb), 0, 0.07, 0.27, 6); bit.rotation.x = Math.PI / 2; g.userData.bit = bit; return shadowAll(g); }
export function makeHammer() { const g = new THREE.Group(); cyl(g, 0.016, 0.018, 0.32, sm(0xff5a1f), 0, -0.1, 0, 8); const h = box(g, 0.05, 0.05, 0.16, metal(0x777777, 0.35), 0, -0.27, 0.02); return shadowAll(g); }
export function makeGlass() { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.12, 16, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xbfefff, roughness: 0.05, transparent: true, opacity: 0.8, side: THREE.DoubleSide, emissive: 0x2a5a70 })); g.add(m);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 6, 20), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.06; g.add(rim);
  const bt = new THREE.Mesh(new THREE.CircleGeometry(0.04, 16), m.material); bt.rotation.x = Math.PI / 2; bt.position.y = -0.06; g.add(bt); return g; }
export function makeScrewdriver() { const g = new THREE.Group(); cyl(g, 0.018, 0.016, 0.1, sm(0xff3a2a), 0, 0, 0, 8); cyl(g, 0.005, 0.005, 0.14, metal(0xbbbbbb), 0, -0.12, 0, 6); return shadowAll(g); }
export function makePoleSaw(len = 3.2) { // pole along +x from the grip (origin)
  const g = new THREE.Group(); const p = cyl(g, 0.02, 0.02, len, metal(0xffc21f, 0.4), len / 2, 0, 0, 8); p.rotation.z = Math.PI / 2; box(g, 0.14, 0.05, 0.05, sm(0x222222), 0.05, 0, 0, 0.01);
  const bl = new THREE.Shape(); bl.moveTo(0, 0); bl.quadraticCurveTo(0.25, 0.05, 0.42, -0.04); bl.lineTo(0.42, -0.08); bl.quadraticCurveTo(0.2, -0.04, 0, -0.06); bl.lineTo(0, 0);
  const bg = new THREE.ExtrudeGeometry(bl, { depth: 0.008, bevelEnabled: false }); const blade = new THREE.Mesh(bg, metal(0xdddddd, 0.25)); blade.position.set(len - 0.02, 0.02, -0.004); g.add(blade);
  for (let i = 0; i < 9; i++) { const tth = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.02, 3), metal(0xaaaaaa)); tth.position.set(len + 0.03 + i * 0.042, -0.05 - i * 0.002, 0); tth.rotation.z = Math.PI; g.add(tth); }
  return shadowAll(g); }
export function makeHeadphones() { const g = new THREE.Group(); const m = sm(0xff3a7a, { roughness: 0.4 }); const band = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 8, 24, Math.PI), m); g.add(band);
  for (const s of [-1, 1]) { const c = cyl(g, 0.11, 0.11, 0.08, sm(0x222222), s * 0.34, 0, 0, 16); c.rotation.z = Math.PI / 2; const p = cyl(g, 0.09, 0.09, 0.02, m, s * 0.385, 0, 0, 16); p.rotation.z = Math.PI / 2; } return shadowAll(g); }
export function makeCap(col = 0xff3a2a) { const g = new THREE.Group(); const m = sm(col, { roughness: 0.5 }); const d = new THREE.Mesh(new THREE.SphereGeometry(0.33, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), m); d.scale.set(1.02, 0.75, 1.02); g.add(d);
  const vis = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 20, 1, false, -Math.PI / 2, Math.PI), m); vis.scale.set(1, 1, 1.2); vis.position.set(0, 0.01, -0.3); g.add(vis); const bt = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), sm(0xffd23f)); bt.position.y = 0.25; g.add(bt); return shadowAll(g); }
export function makeClock() { const t = canvasTex(256, 256, (c, W) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 120, 0, 7); c.fill(); c.lineWidth = 14; c.strokeStyle = '#ff3a2a'; c.stroke(); c.fillStyle = '#111'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.fillRect(128 + Math.cos(a) * 95 - 5, 128 + Math.sin(a) * 95 - 5, 10, 10); } });
  const g = new THREE.Group(); const f = new THREE.Mesh(new THREE.CircleGeometry(0.2, 28), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })); g.add(f); const hm = sm(0x111111);
  const hh = new THREE.Group(); box(hh, 0.02, 0.1, 0.01, hm, 0, 0.05, 0.01); g.add(hh); const mh = new THREE.Group(); box(mh, 0.014, 0.15, 0.01, hm, 0, 0.075, 0.015); g.add(mh); g.userData = { hh, mh }; return g; }
