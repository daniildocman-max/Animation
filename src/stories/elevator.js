// «Падающий лифт» — пробный ролик «Стиля 3» (игровой реализм): небоскрёб в городе, шахта лифта в разрезе по фасаду,
// кабина, тросы, машинное отделение на крыше. Герой — makeHero3(), пассажир — Human3 (полу-реалистичный).
// Времена — по озвучке audio/elevator_voice.mp3 (frames/elevator_words.json). Отладка камеры: ?cam=x,y,z,tx,ty,tz,fov (rel к кабине).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, hash, rng, canvasTex, softDot } from '../lib.js';
import { mixPose } from '../char3d.js';
import { makeHero3 } from '../hero3.js';
import { Human3 } from '../human3.js';
import { V3, loadFonts3, makeSky3, makePost3, camRig, applyCam3, Highlight } from '../style3.js';
import { ElevatorHUD } from './elevator_hud.js';

export const DURATION = 16.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);

// ---------- key times (voice) ----------
const T_JOLT = 1.06, T_FALL = 1.24, T_NE = 1.66, T_JUMPW = 2.18, T_VED = 2.82, T_TOLKO = 3.74, T_KINO = 4.26, T_ESLI2 = 4.72, T_CROUCH = 5.06, T_JUMP = 5.54,
  T_SPEED = 6.28, T_VY = 7.64, T_HIT = 8.02, T_CEIL = 8.7, T_FAINT = 9.54, T_ALL = 10.5, T_SAFE = 11.92, T_ROPES = 12.62, T_NEVER = 13.62, T_END = 14.16, T_DOORS = 14.75;
const T_BRAKE = 10.1, T_STOP = 10.42;
const CINEMA = [2.86, 4.62];

// ---------- building / shaft / cabin layout ----------
const FH = 3.6, NF = 24, ROOF = FH * NF;            // 86.4 m
const SHW = 1.5, SHB = -2.3, WT = 0.3;              // shaft inner half-width, back wall inner z, wall thickness
const CW = 1.0, CB = -1.95, CF = -0.25, CH = 2.7;   // cabin half-width, back/front z, inner height
const STOPF = 13, Y1 = STOPF * FH;                  // final floor level 46.8
const BX = 8, BZ = -14;                             // tower half-width, back z

// fall profile: v ramps to VF in 0.7 s, brakes T_BRAKE..T_STOP
const VF = 3.7;
const vAt = (t) => (t < T_JOLT ? 0 : t < T_JOLT + 0.7 ? VF * (t - T_JOLT) / 0.7 : t < T_BRAKE ? VF : t < T_STOP ? VF * (1 - (t - T_BRAKE) / (T_STOP - T_BRAKE)) : 0);
const DT = 1 / 600; const DTAB = []; { let d = 0; for (let t = 0; t <= 16.01; t += DT) { DTAB.push(d); d += vAt(t) * DT; } }
const distAt = (t) => DTAB[clamp(Math.round(t / DT), 0, DTAB.length - 1)];
const DTOT = distAt(16), Y0 = Y1 + DTOT;
const cabY = (t) => (t >= T_ALL - 0.15 ? Y1 : t < T_JOLT ? Y0 + 0.45 * (T_JOLT - t) : Y0 - distAt(t));
const falling = (t) => t >= T_JOLT && t < T_ALL - 0.15;

// ---------- camera keys: [t, pos, target, fov, ease, rel] (rel → + cabin y) ----------
const RY = ROOF - Y1; // roof height above the final cabin floor
const CK = [
  [0.0, [0.45, 1.6, 3.1], [-0.05, 1.3, -1.0], 44, null, true],
  [1.04, [0.22, 1.5, 2.25], [-0.02, 1.32, -1.0], 43, null, true],
  [1.22, [0.22, 1.5, 2.25], [-0.02, 1.32, -1.0], 43, null, true],
  [1.48, [7.6, 3.6, 13.8], [0, 0.9, -1.0], 46, 'whip', true],
  [1.68, [7.3, 3.1, 13.0], [0, 1.0, -1.0], 46, null, true],
  [1.92, [-0.05, 1.35, 2.3], [-0.42, 1.2, -1.0], 46, 'whip', true],
  [2.82, [0.0, 1.3, 2.05], [-0.42, 1.15, -1.0], 44, null, true],
  [2.98, [0.75, 0.7, 2.9], [-0.4, 1.6, -1.0], 56, 'whip', true],
  [4.35, [-0.55, 0.72, 2.8], [-0.42, 1.4, -1.0], 54, null, true],
  [4.62, [-0.6, 0.74, 2.75], [-0.42, 1.3, -1.0], 54, null, true],
  [4.86, [0.05, 1.35, 3.35], [0, 1.28, -1.0], 46, 'whip', true],
  [5.9, [0.05, 1.42, 3.0], [0, 1.4, -1.0], 46, null, true],
  [6.16, [-5.6, 7.6, 10.6], [0, -1.6, -1.0], 48, 'whip', true],
  [7.5, [-5.2, 6.9, 9.9], [0, -1.3, -1.0], 48, null, true],
  [7.74, [0.35, 1.3, 2.55], [-0.4, 2.05, -1.0], 44, 'whip', true],
  [8.12, [0.32, 1.32, 2.45], [-0.4, 2.1, -1.0], 44, null, true],
  [8.24, [-0.2, 1.95, 1.15], [-0.42, 2.1, -1.05], 42, 'whip', true],
  [8.6, [-0.22, 1.95, 1.2], [-0.42, 2.1, -1.05], 42, null, true],
  [8.8, [0.35, 1.7, 3.0], [-0.15, 1.35, -1.0], 46, 'whip', true],
  [9.45, [0.3, 1.72, 2.75], [-0.15, 1.3, -1.0], 46, null, true],
  [10.32, [0.15, 2.15, 1.25], [-0.4, 0.45, -1.4], 50, null, true],
  [10.66, [6.6, 3.0, 12.6], [0, 1.1, -1.0], 44, 'whip', true],
  [11.25, [6.1, 3.1, 11.6], [0, 1.3, -1.0], 44, null, true],
  [12.3, [3.6, RY + 4.6, 6.6], [0.45, RY + 0.4, -1.1], 46, 'whip', true],
  [13.1, [3.2, RY + 4.2, 6.0], [0.45, RY + 0.3, -1.1], 44, null, true],
  [13.5, [3.4, 4.6, 7.4], [0.2, 2.4, -1.0], 46, 'whip', true],
  [14.5, [3.0, 4.1, 6.9], [0.2, 2.5, -1.0], 46, null, true],
  [14.82, [0.25, 1.5, 3.2], [0, 1.15, -1.4], 46, 'whip', true],
  [16.0, [0.15, 1.45, 2.8], [0, 1.1, -1.5], 44, null, true],
];
const camAt = camRig(CK, cabY), camLocal = camRig(CK);
const BEATS = [T_JOLT, T_FALL, T_JUMPW, T_KINO, T_JUMP, T_HIT, T_CEIL, T_SAFE, T_ROPES, T_NEVER];
const NOBLUR = [T_HIT];

export async function init(renderer, W, H, Q) {
  await loadFonts3();
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(44, W / H, 0.05, 3000); const camPrev = cam.clone(); scene.add(cam);
  const SKY = makeSky3(scene, renderer, Q, { sunDir: V3(-0.5, 0.72, 0.62), fogNear: 160, fogFar: 1100, shadowSize: 18 });
  const std = (color, rough = 0.8, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  const add = (geo, mat, parent = scene, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };
  const box = (x0, x1, y0, y1, z0, z1, mat, parent = scene, cast = true) => add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, parent, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, cast);
  // world-scaled UVs on a box (so repeating textures keep their size)
  const boxUV = (w, h, d, su, sv) => { const g = new THREE.BoxGeometry(w, h, d); const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); const x = p.getX(i) + w / 2, y = p.getY(i) + h / 2, z = p.getZ(i) + d / 2; if (ay > 0.5) uv.setXY(i, x / su, z / sv); else if (ax > 0.5) uv.setXY(i, z / su, y / sv); else uv.setXY(i, x / su, y / sv); } return g; };

  // ---------- textures ----------
  const glassT = canvasTex(256, 512, (g, w, h) => { // one floor (3.6 m) × one bay (1.8 m)
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9cc6ea'); gr.addColorStop(0.55, '#4f86bf'); gr.addColorStop(1, '#2d5a8c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.moveTo(0, h * 0.1); g.lineTo(w * 0.6, 0); g.lineTo(w, 0); g.lineTo(0, h * 0.5); g.fill();
    g.fillStyle = '#3c4652'; g.fillRect(0, h * 0.8, w, h * 0.2); g.fillStyle = '#56616e'; g.fillRect(0, h * 0.8, w, 6);
    g.fillStyle = '#c9ced4'; g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h); g.fillRect(0, h * 0.8 - 4, w, 6); });
  const glassM = std(0xffffff, 0.15, 0.35, { map: glassT, envMapIntensity: 0.6 });
  const concT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#b9b4aa'; g.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '40,36,30'},${r() * 0.07})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(60,55,50,${0.02 + r() * 0.03})`; g.beginPath(); g.arc(r() * w, r() * h, 4 + r() * 16, 0, 7); g.fill(); } g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, h - 3, w, 3); });
  const concM = std(0xffffff, 0.92, 0, { map: concT }); const shaftM = std(0x9a958c, 0.95, 0, { map: concT });
  const steelT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#b9bfc6'; g.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '60,66,74'},${r() * 0.1})`; g.fillRect(r() * w, 0, 1, h); }
    g.fillStyle = 'rgba(40,44,50,0.5)'; for (let x = 0; x < w; x += w / 3) g.fillRect(x, 0, 3, h); });
  const steelM = std(0xffffff, 0.32, 0.75, { map: steelT, envMapIntensity: 1.0 });
  const floorT = canvasTex(512, 512, (g, w, h) => { const r = rng(3); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 40 + r() * 16; g.fillStyle = `rgb(${v},${v - 2},${v - 4})`; g.fillRect(x * 128, y * 128, 128, 128); for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.12})`; g.fillRect(x * 128 + r() * 128, y * 128 + r() * 128, 2, 2); } }
    g.fillStyle = '#1a1a1a'; for (let i = 0; i <= 4; i++) { g.fillRect(i * 128 - 2, 0, 4, h); g.fillRect(0, i * 128 - 2, w, 4); } }, [2, 2]);
  const floorM = std(0xffffff, 0.35, 0.1, { map: floorT });
  const doorM = std(0xa9b0b8, 0.3, 0.8, { map: steelT });
  const darkM = std(0x2a2d31, 0.6, 0.4), ropeM = std(0x3b3e42, 0.38, 0.85), railM = std(0x5a5e64, 0.5, 0.7), yellowM = std(0xe8b820, 0.6, 0.2);

  // ---------- city ----------
  const CITY = new THREE.Group(); scene.add(CITY);
  { const gT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#6f7378'; g.fillRect(0, 0, w, h); const r = rng(2); for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.08})`; g.fillRect(r() * w, r() * h, 2, 2); } }, [400, 400]);
    const gp = new THREE.PlaneGeometry(4000, 4000); gp.rotateX(-Math.PI / 2); add(gp, std(0xffffff, 0.95, 0, { map: gT }), CITY, 0, 0, 0, false);
    // blocks (sidewalk/grass islands) between roads every 60 m
    const blkM = std(0x9a9a92, 0.9), grassM = std(0x5f9a3a, 0.95);
    const winT = (base, lit, seed) => canvasTex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(seed); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { g.fillStyle = r() > 0.85 ? lit : '#3b5068'; g.fillRect(x * 64 + 10, y * 32 + 6, 44, 20); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x * 64 + 10, y * 32 + 6, 44, 5); } });
    const bMats = [std(0xffffff, 0.7, 0, { map: winT('#d8cfbe', '#f0e2b0', 1) }), std(0xffffff, 0.3, 0.3, { map: winT('#7f9db8', '#c9dcec', 2) }), std(0xffffff, 0.8, 0, { map: winT('#b8846a', '#f0d6a0', 3) }), std(0xffffff, 0.6, 0.1, { map: winT('#c9ccd0', '#e8eef4', 4) })];
    const r = rng(11); const trees = [];
    for (let gx = -6; gx <= 6; gx++) for (let gz = -6; gz <= 4; gz++) {
      const cx = gx * 60, cz = gz * 60 - 10; if (Math.abs(cx) < 1 && Math.abs(cz + 10) < 1) continue; // tower block handled separately
      add(boxUV(48, 0.2, 48, 4, 4), blkM, CITY, cx, 0.1, cz, false);
      const nb = 2 + Math.floor(r() * 3);
      for (let k = 0; k < nb; k++) { const w = 14 + r() * 12, d = 14 + r() * 12, h = 14 + Math.pow(r(), 1.6) * (Math.hypot(gx, gz) < 3 ? 95 : 60); const x = cx + (k % 2 ? 1 : -1) * (6 + r() * 6), z = cz + (k > 1 ? 1 : -1) * (6 + r() * 6);
        const m = add(boxUV(w, h, d, 7, 7), bMats[Math.floor(r() * 4)], CITY, x, h / 2 + 0.2, z, h > 40); m.receiveShadow = false; add(boxUV(w + 0.6, 0.8, d + 0.6, 4, 4), concM, CITY, x, h + 0.6, z, false); }
      for (let k = 0; k < 8; k++) trees.push([cx - 23 + r() * 46, cz + (r() > 0.5 ? 23.5 : -23.5)]);
    }
    // tower plaza
    add(boxUV(56, 0.2, 56, 4, 4), blkM, CITY, 0, 0.1, -10, false); add(boxUV(14, 0.3, 10, 4, 4), grassM, CITY, -15, 0.15, 10, false); add(boxUV(14, 0.3, 10, 4, 4), grassM, CITY, 15, 0.15, 10, false);
    for (let k = 0; k < 10; k++) trees.push([-21 + (k % 5) * 3, 7 + Math.floor(k / 5) * 5], [9 + (k % 5) * 3, 7 + Math.floor(k / 5) * 5]);
    const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.2, 1), std(0x4f8a34, 0.9), trees.length), trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.28, 3, 6), std(0x5a4030, 0.9), trees.length);
    const m4 = new THREE.Matrix4(); trees.forEach(([x, z], i) => { const s = 0.8 + hash(i) * 0.5; m4.compose(V3(x, 3.2 + s * 1.6, z), new THREE.Quaternion(), V3(s, s * 1.1, s)); crown.setMatrixAt(i, m4); m4.makeTranslation(x, 1.5, z); trunk.setMatrixAt(i, m4); });
    crown.castShadow = trunk.castShadow = true; CITY.add(crown, trunk);
    // cars on the roads
    const NC = 120, cars = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 1.4, 4.4), std(0xffffff, 0.4, 0.3), NC); const cc = new THREE.Color();
    for (let i = 0; i < NC; i++) { const alongX = i % 2; const lane = (Math.floor(hash(i * 3) * 13) - 6) * 60 + 30 + (hash(i * 5) > 0.5 ? 3 : -3); const p = (hash(i * 7) - 0.5) * 760; const x = alongX ? p : lane, z = alongX ? lane - 10 : p;
      m4.makeRotationY(alongX ? Math.PI / 2 : 0); m4.setPosition(x, 0.7, z); cars.setMatrixAt(i, m4); cars.setColorAt(i, cc.setHSL(hash(i * 11), 0.5, 0.35 + hash(i * 13) * 0.3)); }
    CITY.add(cars);
  }

  // ---------- tower ----------
  const TOWER = new THREE.Group(); scene.add(TOWER);
  { const gU = 1.8, gV = FH;
    const facade = (x0, x1) => { const g = new THREE.PlaneGeometry(x1 - x0, ROOF); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / gU, uv.getY(i) * ROOF / gV); return g; };
    glassT.wrapS = glassT.wrapT = THREE.RepeatWrapping;
    add(facade(-BX, -SHW - WT), glassM, TOWER, (-BX - SHW - WT) / 2, ROOF / 2, 0.001, false); add(facade(SHW + WT, BX), glassM, TOWER, (BX + SHW + WT) / 2, ROOF / 2, 0.001, false);
    for (const s of [-1, 1]) { const m = add(facade(0, -BZ), glassM, TOWER, s * BX, ROOF / 2, BZ / 2, false); m.rotation.y = s * Math.PI / 2; }
    { const m = add(facade(-BX, BX), glassM, TOWER, 0, ROOF / 2, BZ, false); m.rotation.y = Math.PI; }
    { const coreM = std(0x3a4450, 0.9); // opaque core (casts the tower shadow); open around the shaft and the stop-floor corridor
      box(-BX + 0.05, -SHW - WT, 0, ROOF, BZ + 0.05, -0.05, coreM, TOWER); box(SHW + WT, BX - 0.05, 0, ROOF, BZ + 0.05, -0.05, coreM, TOWER);
      box(-SHW - WT, SHW + WT, 0, Y1 - 0.2, BZ + 0.05, SHB - WT, coreM, TOWER); box(-SHW - WT, SHW + WT, Y1 + 3.2, ROOF, BZ + 0.05, SHB - WT, coreM, TOWER); }
    // roof slab + parapet
    box(-BX - 0.2, -SHW, ROOF, ROOF + 0.4, BZ - 0.2, 0.2, concM, TOWER); box(SHW, BX + 0.2, ROOF, ROOF + 0.4, BZ - 0.2, 0.2, concM, TOWER); box(-SHW, SHW, ROOF, ROOF + 0.4, BZ - 0.2, SHB, concM, TOWER);
    for (const [x0, x1, z0, z1] of [[-BX - 0.2, -2.0, 0, 0.2], [2.0, BX + 0.2, 0, 0.2], [-BX - 0.2, BX + 0.2, BZ - 0.2, BZ], [-BX - 0.2, -BX, BZ, 0], [BX, BX + 0.2, BZ, 0]]) box(x0, x1, ROOF + 0.4, ROOF + 1.4, z0, z1, concM, TOWER);
    box(-BX - 0.3, BX + 0.3, 0, 0.6, BZ - 0.3, 0.3, concM, TOWER); // plinth
  }
  // shaft: side walls, back wall with a door hole on the stop floor, landing doors on every floor, slab edges (cut)
  const SHAFT = new THREE.Group(); scene.add(SHAFT);
  { box(-SHW - WT, -SHW, 0, ROOF, SHB - WT, 0.02, shaftM, SHAFT); box(SHW, SHW + WT, 0, ROOF, SHB - WT, 0.02, shaftM, SHAFT);
    box(-SHW, SHW, 0, Y1, SHB - WT, SHB, shaftM, SHAFT); box(-SHW, SHW, Y1 + 2.2, ROOF, SHB - WT, SHB, shaftM, SHAFT);
    box(-SHW, -0.55, Y1, Y1 + 2.2, SHB - WT, SHB, shaftM, SHAFT); box(0.55, SHW, Y1, Y1 + 2.2, SHB - WT, SHB, shaftM, SHAFT);
    box(-SHW, SHW, -0.6, 0, SHB, 0.02, concM, SHAFT); // pit floor
    // cut faces: bright edge strips on the front of walls & slabs (hatched look)
    const cutM = std(0xd8d2c6, 0.9); for (const s of [-1, 1]) box(s > 0 ? SHW : -SHW - WT, s > 0 ? SHW + WT : -SHW, 0, ROOF, 0.0, 0.04, cutM, SHAFT, false);
    const doorsG = [], frameG = [], slabG = [];
    for (let f = 0; f <= NF; f++) { const y = f * FH;
      slabG.push(new THREE.BoxGeometry(BX - SHW - WT, 0.35, 0.06).translate(-(BX + SHW + WT) / 2, y - 0.18, 0.03), new THREE.BoxGeometry(BX - SHW - WT, 0.35, 0.06).translate((BX + SHW + WT) / 2, y - 0.18, 0.03));
      if (f === NF || f === STOPF) continue;
      doorsG.push(new THREE.BoxGeometry(0.49, 2.1, 0.04).translate(-0.25, y + 1.05, SHB + 0.03), new THREE.BoxGeometry(0.49, 2.1, 0.04).translate(0.25, y + 1.05, SHB + 0.03));
      frameG.push(new THREE.BoxGeometry(1.2, 0.12, 0.08).translate(0, y + 2.16, SHB + 0.04), new THREE.BoxGeometry(0.08, 2.2, 0.08).translate(-0.56, y + 1.1, SHB + 0.04), new THREE.BoxGeometry(0.08, 2.2, 0.08).translate(0.56, y + 1.1, SHB + 0.04), new THREE.BoxGeometry(1.3, 0.05, 0.25).translate(0, y + 0.02, SHB + 0.12));
    }
    add(mergeGeometries(doorsG), doorM, SHAFT); add(mergeGeometries(frameG), darkM, SHAFT); add(mergeGeometries(slabG), std(0x4a525c, 0.7, 0.2), SHAFT, 0, 0, 0, false);
    // floor numbers painted inside the shaft
    for (let f = 1; f < NF; f++) { const t = canvasTex(128, 64, (g) => { g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, 128, 64); g.fillStyle = 'rgba(255,255,255,0.75)'; g.font = '800 48px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(f + 1), 64, 34); });
      const m = add(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9 }), SHAFT, -1.0, f * FH + 2.6, SHB + 0.01, false); }
    // guide rails (cabin: x = ±1.1; counterweight: x = 1.18/1.42)
    for (const x of [-1.12, 1.1]) box(x - 0.04, x + 0.04, 0, ROOF, -1.16, -1.04, railM, SHAFT);
    for (const z of [-1.45, -0.75]) box(1.26, 1.32, 0, ROOF, z - 0.03, z + 0.03, railM, SHAFT);
  }
  // stop-floor landing doors (animated) + corridor
  const LD = [box(-0.5, 0, Y1, Y1 + 2.1, SHB - 0.18, SHB - 0.14, doorM), box(0, 0.5, Y1, Y1 + 2.1, SHB - 0.18, SHB - 0.14, doorM)];
  { const CR = new THREE.Group(); scene.add(CR); const z0 = SHB - WT, z1 = z0 - 6;
    const parT = canvasTex(512, 512, (g, w, h) => { const r = rng(6); for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 * 64; x < w + 128; x += 128) { const v = 150 + r() * 40; g.fillStyle = `rgb(${v},${v * 0.72 | 0},${v * 0.45 | 0})`; g.fillRect(x, y, 126, 30); } }, [3, 3]);
    box(-1.8, 1.8, Y1 - 0.2, Y1, z1, z0, std(0xffffff, 0.5, 0, { map: parT }), CR); box(-1.8, 1.8, Y1 + 3.0, Y1 + 3.2, z1, z0, std(0xf4f2ee, 0.9), CR);
    box(-1.8, -1.6, Y1, Y1 + 3, z1, z0, std(0xeae6de, 0.9), CR); box(1.6, 1.8, Y1, Y1 + 3, z1, z0, std(0xeae6de, 0.9), CR); box(-1.8, 1.8, Y1, Y1 + 3, z1 - 0.2, z1, std(0xdcd4c4, 0.9), CR);
    const pT = canvasTex(256, 340, (g, w, h) => { g.fillStyle = '#e8402a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '800 40px Mont'; g.textAlign = 'center'; g.fillText('ПОДПИШИСЬ', w / 2, 120); g.font = '800 24px Mont'; g.fillText('ЛИФТ ПРИЕДЕТ', w / 2, 190); g.fillText('БЫСТРЕЕ', w / 2, 222); });
    add(new THREE.PlaneGeometry(1.0, 1.33), std(0xffffff, 0.8, 0, { map: pT }), CR, 0.4, Y1 + 1.6, z1 + 0.01);
    const pot = add(new THREE.CylinderGeometry(0.25, 0.2, 0.5, 16), std(0xf2f2f2, 0.6), CR, -1.2, Y1 + 0.25, z1 + 0.6); const pl = add(new THREE.IcosahedronGeometry(0.45, 1), std(0x3f8a3a, 0.9), CR, -1.2, Y1 + 0.95, z1 + 0.6); pl.scale.set(1, 1.4, 1);
    for (const z of [z0 - 1.5, z0 - 4.5]) { add(new THREE.BoxGeometry(1.0, 0.04, 0.3), new THREE.MeshBasicMaterial({ color: 0xfffaf0 }), CR, 0, Y1 + 2.98, z, false); const l = new THREE.PointLight(0xfff2dc, 4, 7, 1.5); l.position.set(0, Y1 + 2.7, z); CR.add(l); }
  }
  // machine room on the roof (front open)
  const MR = new THREE.Group(); scene.add(MR);
  { const y0 = ROOF + 0.4, y1 = ROOF + 4.0; box(-2.0, 2.0, y1, y1 + 0.25, -2.9, 0.1, concM, MR); box(-2.0, -1.8, y0, y1, -2.9, 0.1, concM, MR); box(1.8, 2.0, y0, y1, -2.9, 0.1, concM, MR); box(-2.0, 2.0, y0, y1, -2.9, -2.7, concM, MR);
    box(-1.8, 1.8, y0, y0 + 0.05, -2.7, SHB, std(0x6a6e74, 0.7, 0.3), MR);
    const sT = canvasTex(512, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#e8402a'; g.font = '800 70px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ПОДПИШИСЬ', w / 2, h / 2); });
    add(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshStandardMaterial({ map: sT, transparent: true, roughness: 0.9 }), MR, 0, y1 - 0.6, -2.69, false);
    const motor = add(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 24), std(0x2f6fb0, 0.5, 0.3), MR, -0.55, y0 + 0.75, -1.1); motor.rotation.z = Math.PI / 2;
    box(-1.3, -0.1, y0 - 0.2, y0 + 0.3, -1.75, -0.45, yellowM, MR);
    const sheave = add(new THREE.CylinderGeometry(0.64, 0.64, 0.4, 32), std(0x8a9098, 0.35, 0.8), MR, 0.64, ROOF + 1.4, -1.1); sheave.rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 12), darkM, MR, 0.64, ROOF + 1.4, -1.1).rotation.x = Math.PI / 2;
    MR.userData.sheave = sheave;
  }
  // ropes: 6 cabin ropes + 6 counterweight ropes (scaled each frame), plus broken stubs for the fall
  const ROPES = new THREE.Group(); scene.add(ROPES); const ropeG = new THREE.CylinderGeometry(0.032, 0.032, 1, 8); ropeG.translate(0, 0.5, 0);
  const cabRopes = [], cwRopes = []; for (let i = 0; i < 6; i++) { const dz = (i - 2.5) * 0.07; cabRopes.push(add(ropeG, ropeM, ROPES, 0.0, 0, -1.1 + dz, false)); cwRopes.push(add(ropeG, ropeM, ROPES, 1.28, 0, -1.1 + dz, false)); }
  const ropeHL = new Highlight([ROPES]);
  // counterweight
  const CWT = new THREE.Group(); scene.add(CWT); box(1.16, 1.42, 0, 2.6, -1.42, -0.78, std(0x5d6168, 0.6, 0.5), CWT); box(1.13, 1.45, 2.5, 2.75, -1.45, -0.75, yellowM, CWT);

  // ---------- cabin ----------
  const CAB = new THREE.Group(); scene.add(CAB);
  box(-CW, CW, -0.14, 0, CB, CF, floorM, CAB); box(-CW - 0.05, CW + 0.05, CH, CH + 0.1, CB - 0.05, CF, steelM, CAB);
  box(-CW - 0.05, -CW, 0, CH, CB, CF, steelM, CAB); box(CW, CW + 0.05, 0, CH, CB, CF, steelM, CAB);
  box(-CW, -0.5, 0, CH, CB - 0.05, CB, steelM, CAB); box(0.5, CW, 0, CH, CB - 0.05, CB, steelM, CAB); box(-0.5, 0.5, 2.1, CH, CB - 0.05, CB, steelM, CAB);
  const CD = [box(-0.5, 0, 0, 2.1, CB - 0.1, CB - 0.06, doorM, CAB), box(0, 0.5, 0, 2.1, CB - 0.1, CB - 0.06, doorM, CAB)];
  for (const s of [-1, 1]) { const r = add(new THREE.CylinderGeometry(0.022, 0.022, 1.5, 12), std(0xd8dce0, 0.2, 0.9), CAB, s * (CW - 0.07), 0.92, (CB + CF) / 2 - 0.05); r.rotation.x = Math.PI / 2; for (const z of [CB + 0.18, CF - 0.3]) add(new THREE.CylinderGeometry(0.015, 0.015, 0.07, 8), std(0xd8dce0, 0.2, 0.9), CAB, s * (CW - 0.035), 0.92, z).rotation.z = Math.PI / 2; }
  // ceiling light panel + its crack (after the hit)
  const lightM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e0, emissiveIntensity: 0.9 }); const lp = add(new THREE.PlaneGeometry(1.4, 1.1), lightM, CAB, 0, CH - 0.005, (CB + CF) / 2, false); lp.rotation.x = Math.PI / 2;
  const crackT = canvasTex(512, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(30,30,30,0.95)'; g.lineWidth = 6; g.lineCap = 'round'; const r = rng(4); for (let k = 0; k < 9; k++) { let x = w / 2, y = h / 2; g.beginPath(); g.moveTo(x, y); const a = k / 9 * Math.PI * 2 + r() * 0.4; for (let i = 0; i < 7; i++) { x += Math.cos(a + (r() - 0.5) * 0.9) * 30; y += Math.sin(a + (r() - 0.5) * 0.9) * 30; g.lineTo(x, y); } g.stroke(); }
    g.fillStyle = 'rgba(40,40,40,0.5)'; g.beginPath(); g.arc(w / 2, h / 2, 50, 0, 7); g.fill(); });
  const crack = add(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: crackT, transparent: true, depthWrite: false }), CAB, -0.42, CH - 0.012, -1.05, false); crack.rotation.x = Math.PI / 2; crack.renderOrder = 3;
  const cabLight = new THREE.PointLight(0xfff1dc, 2.2, 6, 1.6); cabLight.position.set(0, CH - 0.35, -0.7); CAB.add(cabLight);
  // floor display above the door + button panel + poster
  const dispC = document.createElement('canvas'); dispC.width = 256; dispC.height = 96; const dispT = new THREE.CanvasTexture(dispC); dispT.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.PlaneGeometry(0.5, 0.19), new THREE.MeshBasicMaterial({ map: dispT, toneMapped: false }), CAB, 0, 2.36, CB + 0.01, false);
  let lastDisp = '';
  const drawDisp = (floor, down, alarm) => { const key = floor + '|' + down + '|' + alarm; if (key === lastDisp) return; lastDisp = key; const g = dispC.getContext('2d'); g.fillStyle = '#0c0c0e'; g.fillRect(0, 0, 256, 96);
    g.fillStyle = alarm ? '#ff3a2a' : '#ff9a2a'; g.font = '800 70px "DejaVu Sans Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(floor), 150, 52);
    if (down) { g.beginPath(); g.moveTo(40, 34); g.lineTo(80, 34); g.lineTo(60, 70); g.closePath(); g.fill(); } dispT.needsUpdate = true; };
  const btnT = canvasTex(128, 320, (g, w, h) => { g.fillStyle = '#9aa2aa'; g.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { const x = 38 + (i % 2) * 52, y = 40 + Math.floor(i / 2) * 44; g.fillStyle = '#2c3036'; g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); g.fillStyle = '#e8e8e8'; g.font = '800 16px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(24 - i), x, y + 1); } });
  { const m = add(new THREE.PlaneGeometry(0.22, 0.55), std(0xffffff, 0.35, 0.6, { map: btnT }), CAB, CW - 0.005, 1.25, CB + 0.3, false); m.rotation.y = -Math.PI / 2; }
  const posterT = canvasTex(320, 440, (g, w, h) => { g.fillStyle = '#ffd13c'; g.fillRect(0, 0, w, h); g.fillStyle = '#151515'; g.fillRect(14, 14, w - 28, h - 28); g.fillStyle = '#ffd13c'; g.font = '800 44px Mont'; g.textAlign = 'center'; g.fillText('ПОДПИШИСЬ', w / 2, 150); g.fillStyle = '#ffffff'; g.font = '800 30px Mont'; g.fillText('И ЛИФТ', w / 2, 230); g.fillText('НЕ УПАДЁТ', w / 2, 272); g.font = '800 70px Mont'; g.fillText('☝', w / 2, 380); });
  { const m = add(new THREE.PlaneGeometry(0.46, 0.63), std(0xffffff, 0.5, 0, { map: posterT }), CAB, -CW + 0.005, 1.55, -0.95, false); m.rotation.y = Math.PI / 2; }
  // outer frame: crosshead, stiles, safety gear, buffer plate
  box(-1.12, 1.12, CH + 0.1, CH + 0.32, -1.22, -0.98, darkM, CAB); for (const s of [-1, 1]) { box(s * 1.05 - 0.035, s * 1.05 + 0.035, -0.35, CH + 0.32, -1.18, -1.02, darkM, CAB); box(s * 1.1 - 0.07, s * 1.1 + 0.07, -0.45, -0.2, -1.22, -0.98, yellowM, CAB); }
  box(-1.05, 1.05, -0.4, -0.14, CB, CF, darkM, CAB); for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), steelM, CAB, 0, CH + 0.38, -1.1 + (i - 2.5) * 0.07, false);
  const stubs = []; for (let i = 0; i < 6; i++) { const g = new THREE.Group(); g.position.set(0, CH + 0.42, -1.1 + (i - 2.5) * 0.07); CAB.add(g); const s = add(new THREE.CylinderGeometry(0.022, 0.03, 1.4, 6).translate(0, 0.7, 0), ropeM, g, 0, 0, 0, false); stubs.push(g); }

  // ---------- characters ----------
  const hero = makeHero3(); CAB.add(hero.group); const people = [hero];
  const npc = new Human3({ skin: '#c98e6a', hair: '#2b2018', jacket: '#40485a', pants: '#363b46', tie: '#a12a36' }); CAB.add(npc.group); people.push(npc);
  const cup = new THREE.Group(); { add(new THREE.CylinderGeometry(0.04, 0.032, 0.13, 16), std(0xf4f0ea, 0.6), cup, 0, 0, 0); add(new THREE.CylinderGeometry(0.043, 0.043, 0.015, 16), std(0x2a2a2a, 0.5), cup, 0, 0.07, 0); add(new THREE.CylinderGeometry(0.041, 0.041, 0.04, 16), std(0x9a6a40, 0.8), cup, 0, 0.0, 0); }
  cup.position.set(0, -0.08, 0.04); npc.hands[0].add(cup);
  hero.group.updateMatrixWorld(true); const hb = new THREE.Box3().setFromObject(hero.group); const HTOP = hb.max.y; // standing height incl. cap
  const HX = -0.42, HZ = -1.0; // hero spot in the cabin

  // ---------- particles ----------
  const SPARK = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.03, 0.2), new THREE.MeshBasicMaterial({ color: 0xffb040, toneMapped: false, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), 120); SPARK.frustumCulled = false; scene.add(SPARK);
  const STREAK = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.012, 1.6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false }), 80); STREAK.frustumCulled = false; scene.add(STREAK);
  const DUST = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: softDot(), color: 0xd8d0c4, transparent: true, opacity: 0.35, depthWrite: false }), 40); DUST.frustumCulled = false; scene.add(DUST);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler();

  // ---------- post + HUD ----------
  const post = makePost3(renderer, scene, cam, W, H);
  const hud = new ElevatorHUD(renderer, W, H);

  // ---------- poses ----------
  const blink = (t, ph = 0) => ((t + ph) % 3.1) < 0.1;
  const IDLE = (t) => ({ armR: [0.32, 0.12, 0.2], armL: [0.32, 0.12, 0.2], elbowR: 1.25, elbowL: 1.25, head: [0.03 + Math.sin(t * 1.3) * 0.02, 0.12 + Math.sin(t * 0.7) * 0.05, 0.04], spine: [0, Math.sin(t * 0.9) * 0.03, 0] });
  const SHOCK = (t) => ({ armR: [0.35, 1.05, 0], armL: [0.35, 1.05, 0], elbowR: 0.5, elbowL: 0.5, legR: [0.25, 0.12], legL: [0.25, 0.12], kneeR: 0.5, kneeL: 0.5, hipY: -0.1, spine: [0.08, 0, 0], head: [-0.1 + Math.sin(t * 30) * 0.02, 0, 0] });
  const CROUCH = { armR: [-0.7, 0.2, 0], armL: [-0.7, 0.2, 0], elbowR: 0.3, elbowL: 0.3, legR: [0.95, 0.12], legL: [0.95, 0.12], kneeR: 1.65, kneeL: 1.65, footR: -0.6, footL: -0.6, hipY: -0.4, spine: [0.45, 0, 0], head: [-0.4, 0, 0] };
  const AIR = (t) => ({ armR: [2.7, 0.35, 0], armL: [2.5, 0.45, 0], elbowR: 0.15, elbowL: 0.3, legR: [0.5, 0.08], legL: [0.1, 0.1], kneeR: 1.3, kneeL: 0.6, spine: [-0.1, 0, 0], head: [-0.15, 0, 0] });
  const HERO_LAND = { armR: [-0.5, 1.0, 0], armL: [0.75, 0.15, 0], elbowR: 0.2, elbowL: 0.05, legR: [1.45, 0.1], legL: [-0.45, 0.08], kneeR: 1.5, kneeL: 1.9, footL: 0.8, hipY: -0.5, spine: [0.3, 0.1, 0], head: [-0.35, 0, 0] };
  const FLOAT = (t) => ({ armR: [0.6 + Math.sin(t * 7) * 0.25, 0.7, 0], armL: [0.6 + Math.sin(t * 7 + 1) * 0.25, 0.7, 0], elbowR: 0.6, elbowL: 0.6, legR: [0.3 + Math.sin(t * 6) * 0.15, 0.1], legL: [0.15 - Math.sin(t * 6) * 0.15, 0.1], kneeR: 0.7, kneeL: 0.5 });
  const KO = (t) => ({ legR: [1.45, 0.22], legL: [1.4, 0.3], kneeR: 0.25, kneeL: 0.5, armR: [0.15, 0.45, 0], armL: [0.2, 0.5, 0], elbowR: 0.25, elbowL: 0.2, hipY: -0.86, spine: [-0.22, 0, 0.08], head: [0.32 + Math.sin(t * 2.5) * 0.06, Math.sin(t * 2.1) * 0.25, 0.3] });

  function heroUpdate(t) {
    const g = hero.group; let p = IDLE(t), f = { eyes: blink(t) ? 'closed' : 'open', mouth: 'smile', brow: null }, x = HX, y = 0, z = HZ, ry = 0.1; hero.cap.rotation.set(0, 0, 0); hero.cap.position.set(0, 0.33, 0);
    if (t < T_JOLT) { p = IDLE(t); f.mouth = 'smile'; }
    else if (t < T_NE) { const k = smooth(seg(t, T_JOLT, T_JOLT + 0.15)); p = mixPose(IDLE(t), SHOCK(t), k); y = Math.sin(seg(t, T_JOLT, T_JOLT + 0.25) * Math.PI) * 0.12; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
    else if (t < CINEMA[0]) { const k = smooth(seg(t, T_NE, T_NE + 0.35)); p = mixPose(SHOCK(t), CROUCH, k); f = { eyes: blink(t, 1) ? 'closed' : 'open', mouth: 'flat', brow: 'angry' }; ry = 0.05; }
    else if (t < CINEMA[1]) { // slow-motion movie jump → superhero landing on «кино»
      const u = seg(t, CINEMA[0], T_KINO); const hy = Math.sin(clamp(u, 0, 1) * Math.PI) * 0.75; y = hy;
      p = u < 0.12 ? mixPose(CROUCH, AIR(t), smooth(u / 0.12)) : u < 0.85 ? AIR(t) : mixPose(AIR(t), HERO_LAND, smooth((u - 0.85) / 0.15)); if (t >= T_KINO) { p = HERO_LAND; y = 0; }
      f = { eyes: t >= T_KINO ? 'squeeze' : 'open', mouth: 'grin', brow: 'angry' }; ry = lerp(0.1, 0.5, smooth(u));
    }
    else if (t < T_JUMP) { const k = smooth(seg(t, T_CROUCH, T_JUMP - 0.05)); p = mixPose(IDLE(t), CROUCH, k); f = { eyes: 'open', mouth: k > 0.5 ? 'flat' : 'smile', brow: k > 0.5 ? 'angry' : null }; }
    else if (t < T_HIT) { // rising inside the falling cabin
      const u = seg(t, T_JUMP, T_HIT); const hipHit = CH - HTOP - 0.02 + 0.06; y = lerp(0, hipHit + 0.4, Math.pow(u, 0.75)) - 0.4 * (1 - Math.pow(1 - u, 4)) + 0.4 * u;
      y = lerp(0, hipHit, Math.pow(u, 0.8)); p = mixPose(CROUCH, FLOAT(t), smooth(seg(t, T_JUMP, T_JUMP + 0.25)));
      const scared = t > 7.75; f = scared ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'happy', mouth: 'grin', brow: null };
    }
    else if (t < 8.32) { const hipHit = CH - HTOP - 0.02 + 0.06; y = hipHit - 0.06 * Math.min(1, (t - T_HIT) * 20) * Math.exp(-(t - T_HIT) * 8); p = { ...FLOAT(T_HIT), head: [0.25, 0, 0.15], spine: [0.1, 0, 0] }; f = { eyes: 'x', mouth: 'wavy', brow: null };
      hero.cap.rotation.set(-0.5, 0, 0.6); hero.cap.position.set(0.08, 0.3, -0.05); }
    else { // fall down, then KO sitting against the back wall
      const hipHit = CH - HTOP - 0.02 + 0.06; const u = seg(t, 8.32, 8.62); const yy = lerp(hipHit, 0, u * u); const k = smooth(seg(t, 8.32, 8.7)); y = yy; x = HX; z = lerp(HZ, -1.55, k);
      p = mixPose({ ...FLOAT(T_HIT), head: [0.25, 0, 0.15] }, KO(t), k); hero.cap.rotation.set(-0.35, 0, 0.5); hero.cap.position.set(0.08, 0.3, -0.04);
      f = { eyes: t > T_FAINT ? 'dizzy' : 'x', mouth: 'wavy', brow: null };
      if (t > 14.4) { // final: dizzy but alive — thumbs up
        const kk = smooth(seg(t, 15.05, 15.35)); p = mixPose(KO(t), { ...KO(t), armR: [1.6, 0.35, -0.4], elbowR: 1.2, head: [0.15, 0.1, 0.2] }, kk); f = { eyes: 'dizzy', mouth: kk > 0.5 ? 'grin' : 'wavy', brow: null }; }
    }
    // in the "truth" segment (ropes) the hero is not shown in close shots; keep KO
    g.position.set(x, y, z); g.rotation.set(0, ry, 0); hero.pose(p); hero.setFace(f);
  }
  const NIDLE = (t) => ({ armR: [0.55, 0.18, -0.15], elbowR: 1.75, armL: [0.05, 0.1, 0], elbowL: 0.15, head: [0.04, -0.15 + Math.sin(t * 0.6) * 0.06, 0], spine: [0, -0.05, 0] });
  const NSIP = { armR: [0.95, 0.22, -0.25], elbowR: 2.35, head: [-0.12, 0, 0] };
  const NPANIC = (t) => ({ armR: [1.15, 0.45, 0.2], elbowR: 1.9, armL: [1.15, 0.45, 0.2], elbowL: 1.9, legR: [0.15, 0.15], legL: [0.15, 0.15], kneeR: 0.3, kneeL: 0.3, hipY: -0.05, spine: [-0.05, 0, 0], head: [-0.05 + Math.sin(t * 25) * 0.015, 0, 0] });
  function npcUpdate(t) {
    let p = NIDLE(t), f = { eyes: blink(t, 1.2) ? 'closed' : 'open', mouth: 'flat', brow: null, look: 0 }, x = 0.48, z = -1.35, ry = -0.35;
    if (t < T_JOLT) { const s = smooth(seg(t, 0.25, 0.5)) * (1 - smooth(seg(t, 0.85, 1.05))); p = mixPose(NIDLE(t), { ...NIDLE(t), ...NSIP }, s); if (s > 0.6) f.mouth = 'sip'; }
    else if (t < 14.4) { const k = smooth(seg(t, T_JOLT, T_JOLT + 0.2)); p = mixPose(NIDLE(t), NPANIC(t), k); f = { eyes: 'wide', mouth: 'o', brow: 'up', look: t > 8.4 ? -1 : 0 };
      if (t > 8.4) p = { ...p, head: [0.35, 0.45, 0] }; }
    else { // calm again, sip, then walk out through the opened doors
      const s = smooth(seg(t, 14.55, 14.8)) * (1 - smooth(seg(t, 15.05, 15.25))); p = mixPose(NIDLE(t), { ...NIDLE(t), ...NSIP }, s); f = { eyes: blink(t, 0.5) ? 'closed' : 'open', mouth: s > 0.6 ? 'sip' : 'smile', brow: null };
      const w = seg(t, 15.3, 16.6); if (w > 0) { const ph = (t - 15.3) * 9; ry = lerp(-0.35, Math.PI, smooth(seg(t, 15.3, 15.6))); x = lerp(0.48, 0.1, smooth(w)); z = -1.35 - smooth(seg(t, 15.45, 16.6)) * 2.2;
        p = { ...p, legR: [Math.sin(ph) * 0.4, 0.03], legL: [-Math.sin(ph) * 0.4, 0.03], kneeR: Math.max(0, -Math.cos(ph)) * 0.5 + 0.05, kneeL: Math.max(0, Math.cos(ph)) * 0.5 + 0.05, armL: [Math.sin(ph) * 0.3, 0.1, 0], hipY: -Math.abs(Math.cos(ph)) * 0.02 }; }
    }
    npc.group.position.set(x, 0, z); npc.group.rotation.y = ry; npc.pose(p); npc.setFace(f);
  }

  return {
    render(t) {
      const cy = cabY(t), fall = falling(t);
      CAB.position.set(0, cy, 0);
      // cabin shake while falling / on jolt / on hit
      const jolt = Math.exp(-Math.max(0, t - T_JOLT) * 7) * (t > T_JOLT ? 1 : 0), brake = t > T_BRAKE && t < T_STOP + 0.15 ? 1 : 0;
      CAB.position.x = (fall ? Math.sin(t * 37) * 0.006 : 0) + jolt * Math.sin(t * 60) * 0.03 + brake * Math.sin(t * 70) * 0.02;
      // counterweight & ropes
      CWT.position.y = ROOF - 3.4 - cy; const topY = ROOF + 1.4, cabTop = cy + CH + 0.42;
      const intact = !fall; ROPES.visible = true;
      cabRopes.forEach((r) => { r.visible = intact; r.position.y = cabTop; r.scale.y = Math.max(0.01, topY - cabTop); });
      cwRopes.forEach((r) => { r.position.y = CWT.position.y + 2.75; r.scale.y = Math.max(0.01, topY - (CWT.position.y + 2.75)); r.visible = intact || true; });
      stubs.forEach((s, i) => { s.visible = fall; s.rotation.set(Math.sin(t * 9 + i) * 0.35 + 0.3, 0, Math.sin(t * 7 + i * 2) * 0.5); });
      MR.userData.sheave.rotation.y = intact ? 0 : t * 3;
      ropeHL.set(smooth(seg(t, T_SAFE, T_SAFE + 0.12)) * (1 - smooth(seg(t, 13.35, 13.65))));
      // doors (final)
      const dk = smooth(seg(t, T_DOORS, T_DOORS + 0.6)); CD[0].position.x = -0.25 - dk * 0.46; CD[1].position.x = 0.25 + dk * 0.46; LD[0].position.x = -0.25 - dk * 0.46; LD[1].position.x = 0.25 + dk * 0.46;
      // cabin light flicker on the jolt, warmer while falling
      const fl = t > T_JOLT && t < T_JOLT + 0.4 ? (Math.sin(t * 90) > 0.2 ? 0.15 : 1) : 1; cabLight.intensity = 2.2 * fl; lightM.emissiveIntensity = 0.9 * fl;
      crack.visible = t > T_HIT && t < T_ALL;
      const floorNo = Math.max(1, Math.floor((cy + 0.5) / FH) + 1); drawDisp(floorNo, t < T_ALL, fall);
      heroUpdate(t); npcUpdate(t);
      // sparks: safety gear braking + ceiling hit
      { let n = 0; const put = (x, y, z, vx, vy, vz, u) => { if (n >= 120) return; const p = V3(x + vx * u, y + vy * u - 4 * u * u, z + vz * u); m4.compose(p, q.setFromEuler(eu.set(0, 0, Math.atan2(vx, vy + 0.01))), V3(1, 1 - u, 1)); SPARK.setMatrixAt(n++, m4); };
        if (t > T_BRAKE - 0.05 && t < T_STOP + 0.35) for (let i = 0; i < 70; i++) { const u = ((t * 2.2 + hash(i)) % 1) * 0.5; const s = i % 2 ? 1 : -1; put(s * 1.1, cy - 0.3, -1.1, s * (0.5 + hash(i * 3) * 1.5), 0.6 + hash(i * 5) * 1.6, (hash(i * 7) - 0.3) * 2.0, u); }
        if (t > T_HIT && t < T_HIT + 0.35) for (let i = 0; i < 40; i++) { const u = (t - T_HIT) * (0.8 + hash(i) * 0.6); const a = i / 40 * Math.PI * 2; put(HX, cy + CH - 0.02, HZ, Math.cos(a) * 1.4, -0.3 - hash(i) * 0.6, Math.sin(a) * 1.4, u); }
        SPARK.count = n; SPARK.instanceMatrix.needsUpdate = true; SPARK.visible = n > 0; }
      // speed streaks rushing up the shaft while falling
      { let n = 0; if (fall && t > T_FALL - 0.1) for (let i = 0; i < 80; i++) { const yy = ((hash(i) * 20 + t * 26) % 20) - 8; const sd = i % 2 ? 1 : -1; const x = sd * (1.16 + hash(i * 3) * 0.3), z = -0.1 - hash(i * 5) * 2.1; m4.compose(V3(x, cy + yy, z), q.identity(), V3(1, 1, 1)); STREAK.setMatrixAt(n++, m4); }
        STREAK.count = n; STREAK.instanceMatrix.needsUpdate = true; STREAK.visible = n > 0; }
      { let n = 0; const dk2 = t > T_HIT && t < T_HIT + 1.2 ? 1 : 0; if (dk2) for (let i = 0; i < 26; i++) { const u = (t - T_HIT) / 1.2; const a = i * 2.4; m4.compose(V3(HX + Math.cos(a) * (0.1 + u * 0.6), cy + CH - 0.15 - u * 0.5 * hash(i), HZ + Math.sin(a) * (0.1 + u * 0.5)), q.copy(cam.quaternion), V3(1, 1, 1).multiplyScalar(0.15 + u * 0.35)); DUST.setMatrixAt(n++, m4); }
        if (t > T_STOP - 0.3 && t < T_STOP + 1.2) for (let i = 0; i < 14; i++) { const u = seg(t, T_STOP - 0.3, T_STOP + 1.2); const s = i % 2 ? 1 : -1; m4.compose(V3(s * (1.1 + u * 0.4 * hash(i)), cy - 0.3 + u * hash(i * 3) * 0.6, -1.1 + (hash(i * 5) - 0.5)), q.copy(cam.quaternion), V3(1, 1, 1).multiplyScalar(0.25 + u * 0.6)); DUST.setMatrixAt(n++, m4); }
        DUST.count = n; DUST.instanceMatrix.needsUpdate = true; DUST.visible = n > 0; DUST.material.opacity = 0.35; }
      // ---- camera ----
      let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40)));
      const shake = jolt * 0.035 + (fall ? 0.006 : 0) + (t > T_HIT && t < T_HIT + 0.35 ? 0.05 * (1 - (t - T_HIT) / 0.35) : 0) + brake * 0.02;
      let vel;
      if (DBG) { cam.position.set(DBG[0], DBG[1] + cy, DBG[2]); cam.lookAt(DBG[3], DBG[4] + cy, DBG[5]); cam.fov = DBG[6] || 44; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); vel = new THREE.Vector2(); }
      else vel = applyCam3(cam, camPrev, camAt, t, { shake, punch: pk, noBlurAt: NOBLUR, blurCamAt: camLocal });
      post.blur.enabled = vel.length() > 0.0012; post.blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.0);
      SKY.follow(V3(cam.position.x * 0.3, Math.max(0, cam.position.y - 4), cam.position.z * 0.3 - 2));
      // DOF on close-ups inside the cabin
      const close = (t > 1.75 && t < 2.85) || (t > 8.2 && t < 8.66); post.dof(close && !DBG, close ? Math.hypot(cam.position.x - HX, cam.position.y - cy - 1.4, cam.position.z - HZ) : 3, 0.0018);
      // grade: «кино» film look, flash on the hit, tunnel vision on fainting
      const gu = post.grade.uniforms; gu.time.value = t;
      gu.film.value = smooth(seg(t, CINEMA[0], CINEMA[0] + 0.15)) * (1 - smooth(seg(t, CINEMA[1] - 0.12, CINEMA[1])));
      gu.flash.value = Math.max(0, 1 - Math.abs(t - T_HIT) / 0.09) * 0.75 + Math.max(0, 1 - Math.abs(t - T_KINO) / 0.08) * 0.35;
      gu.tunnel.value = smooth(seg(t, T_FAINT, 10.2)) * (1 - smooth(seg(t, 10.38, 10.6))) * 0.9;
      gu.sat.value = 1.14; gu.fade.value = smooth(seg(t, 15.75, 16.0)) * 0;
      post.composer.render();
      hud.draw(t, cam, { hero, npc, cy, CAB, HX, HZ, CH, RY, ROOF, Y1 });
    },
  };
}
