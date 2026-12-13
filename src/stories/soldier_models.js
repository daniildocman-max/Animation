// Models for «Умный солдат»: ruined brick house corner (cover), rubble, sandbags, crates (one stencilled «ПОДПИШИСЬ»),
// rifle with a bendable barrel (bend 0..1, X-ray mode, mirror on the bend), machine gun on a bipod, sandbag nest on a rubble
// mound, garden tap with a hose, background ruins, smoke columns, sky.
import * as THREE from 'three';
import { clamp, lerp, hash, rng, canvasTex } from '../lib.js';
import { brick, soil } from '../tex.js';
import { V3, sm, metal, RB, box, cyl, shadowAll } from './armor_models.js';
export { V3, sm, metal, RB, box, cyl, shadowAll };

const mk = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };

// ---------------- layout ----------------
export const WALL = { x0: -0.35, x1: 0, z0: -5.0, z1: 0, h: 2.35 };   // side wall: the «corner» is its end at z = 0
export const GUN = V3(-11, 1.0, -1.5);                                 // machine-gunner nest (top of the rubble mound)
export const MOUND_H = 1.0;

export function skyTex() { return canvasTex(64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5f9ad8'); gr.addColorStop(0.5, '#a9cbe6'); gr.addColorStop(0.8, '#e6dcc8'); gr.addColorStop(1, '#efe2c8'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, [1, 1]); }

// ---------------- materials ----------------
let BR = null;
function brickMat(rep = [1, 1]) { if (!BR) BR = brick(3, [168, 82, 58]); const m = BR.map.clone(), b = BR.bump.clone(); m.repeat.set(...rep); b.repeat.set(...rep); m.needsUpdate = b.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: m, bumpMap: b, bumpScale: 2.5, roughness: 0.9 }); }
// wall block with world-scaled brick UVs (1 texture tile = 2 m)
function brickBox(parent, x0, x1, y0, y1, z0, z1) { const w = x1 - x0, h = y1 - y0, d = z1 - z0; const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) { const X = p.getX(i) + (x0 + x1) / 2, Y = p.getY(i) + (y0 + y1) / 2, Z = p.getZ(i) + (z0 + z1) / 2; const ax = Math.abs(n.getX(i)), az = Math.abs(n.getZ(i)); uv.setXY(i, (ax > 0.5 ? Z : az > 0.5 ? X : X) / 2, (ax + az > 0.5 ? Y : Z) / 2); }
  const m = mk(g, parent.userData.brickM, parent, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return m; }

// ruined wall: a row of brick columns with a jagged top (heights from hp(u)), along x or z
function ruinWall(parent, axis, a0, a1, c0, c1, hp, step = 0.25) {
  for (let a = a0; a < a1 - 1e-6; a += step) { const b = Math.min(a1, a + step); const h = hp((a - a0) / (a1 - a0), a); if (h <= 0.05) continue;
    if (axis === 'x') brickBox(parent, a, b, 0, h, c0, c1); else brickBox(parent, c0, c1, 0, h, a, b); } }

// ---------------- world ----------------
export function makeWorld(scene) {
  const G = new THREE.Group(); scene.add(G); G.userData.brickM = brickMat();
  // ground
  const S = soil(11, '#8a7558'); S.map.repeat.set(30, 30); S.bump.repeat.set(30, 30);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ map: S.map, bumpMap: S.bump, bumpScale: 1.5, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; G.add(ground);
  // cobbled street strip (the open «killing zone») along x in front of the wall
  const cob = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#6e665c'; g.fillRect(0, 0, w, h); const r = rng(3); for (let y = 0; y < h; y += 32) for (let x = (y / 32 % 2) * 16; x < w; x += 32) { g.fillStyle = `hsl(${28 + r() * 10},${8 + r() * 8}%,${38 + r() * 18}%)`; g.beginPath(); g.roundRect(x + 2, y + 2, 28, 28, 8); g.fill(); } }, [20, 3]);
  const street = new THREE.Mesh(new THREE.PlaneGeometry(60, 5.6), new THREE.MeshStandardMaterial({ map: cob, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 })); street.rotation.x = -Math.PI / 2; street.position.set(-4, 0.003, 2.8); street.receiveShadow = true; G.add(street);
  // ---- cover: side wall (corner at z = 0) + back wall + right stub ----
  const W = WALL;
  ruinWall(G, 'z', W.z0, W.z1, W.x0, W.x1, (u, a) => W.h - (u < 0.15 ? 0 : 0) - 0.18 * Math.abs(Math.sin(a * 3.1)) - (u > 0.93 ? 0.35 * (u - 0.93) / 0.07 : 0), 0.2);
  ruinWall(G, 'x', W.x0, 5.4, -5.35, -5.0, (u, a) => (u < 0.55 ? 2.5 - 0.25 * Math.abs(Math.sin(a * 2.3)) : u < 0.75 ? 1.1 + 0.3 * Math.sin(a * 4) : 1.8 - 0.4 * Math.abs(Math.sin(a * 2))), 0.25);
  ruinWall(G, 'z', -5.0, -2.6, 5.05, 5.4, (u, a) => 1.6 - u * 0.9 + 0.15 * Math.sin(a * 5), 0.25);
  // window hole in the back wall (dark) + wooden lintel
  box(G, 1.0, 0.9, 0.05, sm(0x2a2420), 1.6, 1.5, -4.97);
  box(G, 1.3, 0.12, 0.38, sm(0x5a3a22, { roughness: 0.9 }), 1.6, 2.0, -5.17);
  // floor of the ruined house (planks) inside the corner
  const plank = canvasTex(512, 512, (g, w, h) => { const r = rng(5); for (let i = 0; i < 8; i++) { g.fillStyle = ['#7a5434', '#6a4a2e', '#86603c'][i % 3]; g.fillRect(i * 64, 0, 62, h); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(i * 64 + 62, 0, 2, h); for (let k = 0; k < 30; k++) { g.fillStyle = 'rgba(40,25,10,0.12)'; g.fillRect(i * 64 + r() * 60, r() * h, 2, 20 + r() * 50); } } }, [3, 3]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.0), new THREE.MeshStandardMaterial({ map: plank, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 })); floor.rotation.x = -Math.PI / 2; floor.position.set(2.65, 0.006, -2.5); floor.receiveShadow = true; G.add(floor);
  // rubble: bricks (instanced)
  { const r = rng(21); const bg = new THREE.BoxGeometry(0.22, 0.07, 0.11); const N = 520; const im = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    const piles = [[-1.8, 2.6, 1.0, 0.35], [-1.1, -3.6, 1.2, 0.5], [4.5, -4.3, 1.1, 0.45], [5.2, -1.4, 0.9, 0.35], [-3.5, 4.8, 1.3, 0.4], [3.4, 4.6, 1.0, 0.3], [-6.5, -3.5, 1.6, 0.5], [7.5, -2.5, 1.5, 0.6]];
    for (let i = 0; i < N; i++) { const p = piles[i % piles.length]; const a = r() * 6.28, d = Math.sqrt(r()) * p[2]; const x = p[0] + Math.cos(a) * d, z = p[1] + Math.sin(a) * d * 0.7; const y = Math.max(0.035, p[3] * (1 - d / p[2]) * (0.6 + r() * 0.5));
      if (x > 0.1 && x < 4.9 && z > -4.8 && z < -0.3) continue; // keep the floor free
      e.set((r() - 0.5) * 1.2, r() * 6.28, (r() - 0.5) * 1.2); q.setFromEuler(e); m4.compose(V3(x, y, z), q, V3(1, 1, 1)); im.setMatrixAt(i, m4); im.setColorAt(i, c.setHSL(0.03 + r() * 0.03, 0.45, 0.35 + r() * 0.15)); }
    im.castShadow = true; im.receiveShadow = true; G.add(im); }
  // sandbags along the back wall + a crate stack
  const bagM = sm(0xc8b48a, { roughness: 0.95 });
  const bag = (x, y, z, ry = 0) => { const b = mk(RB(0.5, 0.2, 0.3, 0.09), bagM, G, x, y, z); b.rotation.y = ry; return b; };
  for (let i = 0; i < 6; i++) bag(0.7 + i * 0.48, 0.1, -4.6, 0); for (let i = 0; i < 5; i++) bag(0.94 + i * 0.48, 0.3, -4.62, 0.05);
  for (let i = 0; i < 3; i++) bag(4.6, 0.1 + i * 0.2, -3.6 + (i % 2) * 0.1, Math.PI / 2);
  const crateT = (label) => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#7a6a3a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#6e5f33' : '#847343'; g.fillRect(0, i * 51, w, 50); } g.strokeStyle = '#4a3f22'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14); g.beginPath(); g.moveTo(7, 7); g.lineTo(w - 7, h - 7); g.stroke();
    if (label) { g.fillStyle = 'rgba(245,240,220,0.9)'; g.font = '900 30px Mont, sans-serif'; g.textAlign = 'center'; g.save(); g.translate(w / 2, h / 2); g.rotate(-0.05); g.fillStyle = 'rgba(122,106,58,0.85)'; g.fillRect(-110, -26, 220, 52); g.fillStyle = '#f2ead2'; g.fillText(label, 0, 10); g.restore(); } });
  const crateA = new THREE.MeshStandardMaterial({ map: crateT(null), roughness: 0.9 });
  const crateB = new THREE.MeshStandardMaterial({ map: crateT('ПОДПИШИСЬ'), roughness: 0.9 });
  const cr1 = mk(RB(0.7, 0.55, 0.55, 0.02), [crateA, crateA, crateA, crateA, crateB, crateA], G, 3.9, 0.275, -3.9); cr1.rotation.y = -0.25;
  const cr2 = mk(RB(0.55, 0.45, 0.5, 0.02), crateA, G, 3.95, 0.775, -3.95); cr2.rotation.y = 0.3;
  G.userData.crateB = cr1;
  // ammo box + helmet-less rubble props inside
  mk(RB(0.4, 0.22, 0.2, 0.02), sm(0x4a5530), G, 4.4, 0.11, -2.8).rotation.y = 0.6;
  // broken beam leaning on the back wall
  { const b = mk(RB(0.16, 2.6, 0.16, 0.02), sm(0x4a3420, { roughness: 0.95 }), G, 3.0, 1.1, -4.5); b.rotation.z = 0.55; b.rotation.x = -0.15; }
  // ---- machine-gun nest: rubble mound + sandbag ring ----
  const nest = new THREE.Group(); nest.position.set(GUN.x, 0, GUN.z); G.add(nest);
  { const mg = new THREE.Mesh(new THREE.SphereGeometry(2.6, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ map: S.map, bumpMap: S.bump, bumpScale: 1.5, roughness: 1, color: 0xbba590 })); mg.scale.y = MOUND_H / 2.6; mg.receiveShadow = true; nest.add(mg);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.05, 32), mg.material); top.position.y = MOUND_H - 0.012; top.receiveShadow = true; nest.add(top);
    for (let k = 0; k < 2; k++) for (let i = 0; i < 14; i++) { const a = (i + k * 0.5) / 14 * Math.PI * 2; if (Math.cos(a) < -0.55) continue; const b = mk(RB(0.5, 0.2, 0.28, 0.09), bagM, nest, Math.cos(a) * 0.9, MOUND_H + 0.1 + k * 0.19, Math.sin(a) * 0.9); b.rotation.y = -a + Math.PI / 2; }
    // ruined wall behind the gunner
    const bw = new THREE.Group(); bw.userData.brickM = G.userData.brickM; nest.add(bw); ruinWall(bw, 'z', -2.5, 1.5, -2.1, -1.75, (u, a) => 2.2 + 0.9 * Math.sin(u * 3.0) - 0.3 * Math.abs(Math.sin(a * 4)), 0.25); }
  // ---- background ruins & smoke ----
  const ruin = (x, z, w, d, h, seed) => { const g = new THREE.Group(); g.userData.brickM = G.userData.brickM; G.add(g); const r = rng(seed);
    ruinWall(g, 'x', x - w / 2, x + w / 2, z - 0.3, z, (u, a) => h * (0.45 + 0.55 * Math.abs(Math.sin(u * 2.4 + seed))) - 0.4 * r(), 0.5);
    ruinWall(g, 'z', z - d, z - 0.3, x - w / 2, x - w / 2 + 0.3, (u, a) => h * (0.5 + 0.5 * Math.cos(u * 2 + seed)) - 0.3 * r(), 0.5);
    for (let k = 0; k < 3; k++) { const wn = box(g, 0.8, 1.1, 0.05, sm(0x2a2622), x - w / 2 + (k + 0.6) * w / 3.4, h * 0.55, z + 0.03); if (wn.position.y + 0.6 > h * 0.6) wn.visible = h > 4; } };
  ruin(-6, -9, 7, 4, 6, 1); ruin(4.5, -11, 6, 4, 7.5, 2); ruin(12, -7, 5, 5, 5, 3); ruin(-16, -8, 6, 4, 7, 4); ruin(-20, 4, 6, 4, 6, 5); ruin(9, 9, 6, 3, 4, 6); ruin(-8, 10, 5, 3, 5, 7);
  // burnt tree
  { const t = new THREE.Group(); const M = sm(0x3a2e26, { roughness: 1 }); cyl(t, 0.12, 0.2, 3.2, M, 0, 1.6, 0, 10); for (let i = 0; i < 4; i++) { const b = cyl(t, 0.03, 0.07, 1.4, M, 0, 2.2 + i * 0.3, 0, 6); b.geometry.translate(0, 0.6, 0); b.position.set(0, 2.0 + i * 0.35, 0); b.rotation.set(0.3 * Math.sin(i * 2), i * 1.7, 0.7 * (i % 2 ? 1 : -1)); } t.position.set(7.2, 0, -4.5); G.add(shadowAll(t)); }
  // smoke columns (sprites)
  const puffT = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.7)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const smoke = []; for (const [x, z, n] of [[-9, -16, 14], [10, -20, 14], [-24, -12, 10]]) for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0x6a645e, transparent: true, opacity: 0.55, depthWrite: false, fog: true })); G.add(s); smoke.push({ s, x, z, i, n }); }
  function update(t) { for (const { s, x, z, i, n } of smoke) { const u = ((t * 0.08 + i / n) % 1); s.position.set(x + Math.sin(u * 3 + i) * 0.8 + u * 4, 2 + u * 14, z); s.scale.setScalar(1.5 + u * 5); s.material.opacity = 0.55 * Math.sin(Math.PI * u); } }
  return { G, update, nest };
}

// ---------------- rifle with a bendable barrel ----------------
// local frame: butt at z = 0, muzzle toward +z, top +y. Barrel bends UP (+y) after BEND_Z by angle bend·90°.
export const RIFLE = { gripZ: 0.36, foreZ: 0.74, barrelY: 0.045, BZ0: 0.58, BEND_Z: 1.0, R: 0.14, EXT: 0.3 };
export function barrelPoint(bend, s) { // s: 0..1 along barrel from BZ0 to tip; returns [pos, dir] in rifle local
  const { BZ0, BEND_Z, R, EXT, barrelY: y0 } = RIFLE; const th = bend * Math.PI / 2; const L1 = BEND_Z - BZ0, L2 = R * th, L3 = EXT; const L = L1 + L2 + L3; let d = s * L;
  if (d <= L1) return [V3(0, y0, BZ0 + d), V3(0, 0, 1)]; d -= L1;
  if (d <= L2 && L2 > 1e-6) { const f = d / R; return [V3(0, y0 + R - R * Math.cos(f), BEND_Z + R * Math.sin(f)), V3(0, Math.sin(f), Math.cos(f))]; } d -= L2;
  const p = V3(0, y0 + R - R * Math.cos(th), BEND_Z + R * Math.sin(th)), dir = V3(0, Math.sin(th), Math.cos(th)); return [p.add(dir.clone().multiplyScalar(d)), dir]; }
export function makeRifle() {
  const g = new THREE.Group(); const Wd = sm(0x8a5230, { roughness: 0.6 }), Mt = metal(0x3a3c42, 0.35), Mt2 = metal(0x55585e, 0.3);
  // wooden stock: side profile (z, y) extruded across x
  const prof = [[0, -0.085], [0, 0.035], [0.3, 0.02], [0.42, 0.022], [0.42, 0.03], [0.88, 0.03], [0.9, 0.005], [0.88, -0.03], [0.46, -0.03], [0.37, -0.06], [0.3, -0.05]];
  const sh = new THREE.Shape(); prof.forEach(([z, y], i) => (i ? sh.lineTo(z, y) : sh.moveTo(z, y))); sh.closePath();
  const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 }); sg.rotateY(-Math.PI / 2); sg.translate(0.025, 0, 0);
  const stock = mk(sg, Wd, g); g.userData.wood = [stock];
  mk(RB(0.06, 0.02, 0.012, 0.004), Mt, g, 0, -0.03, 0.006); // butt plate
  const rec = mk(new THREE.CylinderGeometry(0.024, 0.024, 0.2, 16), Mt, g, 0, 0.05, 0.47); rec.rotation.x = Math.PI / 2;
  const bolt = mk(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 8), Mt2, g, -0.04, 0.06, 0.44); bolt.rotation.z = Math.PI / 2; mk(new THREE.SphereGeometry(0.014, 12, 8), Mt2, g, -0.075, 0.06, 0.44);
  mk(RB(0.03, 0.04, 0.06, 0.006), Mt, g, 0, -0.04, 0.44); // magazine
  const trig = mk(new THREE.TorusGeometry(0.022, 0.004, 6, 12, Math.PI), Mt, g, 0, -0.03, 0.39); trig.rotation.y = Math.PI / 2; trig.rotation.x = Math.PI;
  for (const z of [0.62, 0.82]) { const b = mk(new THREE.TorusGeometry(0.035, 0.006, 6, 16), Mt2, g, 0, 0.015, z); }
  // barrel (rebuilt when the bend changes); inner bore for the X-ray
  const barrelM = metal(0x2e3036, 0.3); const barrel = mk(new THREE.BufferGeometry(), barrelM, g); const muzzle = mk(new THREE.CylinderGeometry(0.017, 0.017, 0.03, 14), Mt2, g); const sight = mk(RB(0.008, 0.025, 0.01, 0.002), Mt2, g);
  const glassM = new THREE.MeshStandardMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const glass = new THREE.Mesh(new THREE.BufferGeometry(), glassM); g.add(glass); glass.visible = false; glass.renderOrder = 5;
  const bore = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x1a2a40 })); g.add(bore); bore.visible = false;
  // mirror on a little arm at the bend
  const mirror = new THREE.Group(); g.add(mirror); mirror.visible = false;
  { const frame = mk(new THREE.CylinderGeometry(0.085, 0.085, 0.014, 28), metal(0xb8b8bc, 0.3), mirror); frame.rotation.x = Math.PI / 2; const arm = mk(new THREE.CylinderGeometry(0.005, 0.005, 0.08, 6), Mt2, mirror, 0, 0, -0.045); arm.rotation.x = Math.PI / 2;
    const glassD = new THREE.Mesh(new THREE.CircleGeometry(0.077, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); glassD.position.z = 0.0085; mirror.add(glassD); mirror.userData.glass = glassD; }
  let lastBend = -1, lastX = null;
  function setBend(k, xray = false) {
    k = Math.round(clamp(k) * 200) / 200;
    if (k !== lastBend) { lastBend = k; const pts = []; for (let i = 0; i <= 40; i++) pts.push(barrelPoint(k, i / 40)[0]); const curve = new THREE.CatmullRomCurve3(pts);
      barrel.geometry.dispose(); barrel.geometry = new THREE.TubeGeometry(curve, 60, 0.013, 12, false);
      glass.geometry.dispose(); glass.geometry = new THREE.TubeGeometry(curve, 60, 0.03, 16, false); bore.geometry.dispose(); bore.geometry = new THREE.TubeGeometry(curve, 60, 0.008, 8, false);
      const [tp, td] = barrelPoint(k, 1); muzzle.position.copy(tp); muzzle.quaternion.setFromUnitVectors(V3(0, 1, 0), td);
      const [sp, sd] = barrelPoint(k, 0.97); sight.position.copy(sp).add(V3(0, Math.cos(k * Math.PI / 2), -Math.sin(k * Math.PI / 2)).multiplyScalar(0.022)); sight.quaternion.setFromUnitVectors(V3(0, 0, 1), sd);
      const [bp] = barrelPoint(k, (RIFLE.BEND_Z - RIFLE.BZ0) / (RIFLE.BEND_Z - RIFLE.BZ0 + RIFLE.R * k * Math.PI / 2 + RIFLE.EXT));
      mirror.position.copy(bp).add(V3(0.11, 0.0, 0.0)); }
    if (xray !== lastX) { lastX = xray; glass.visible = xray; bore.visible = xray; barrel.visible = !xray; muzzle.visible = !xray; stock.material = xray ? glassM : Wd; }
  }
  setBend(0);
  g.userData = { ...g.userData, setBend, mirror, tipLocal: () => barrelPoint(lastBend, 1) };
  return shadowAll(g);
}

// ---------------- machine gun on a bipod ----------------
// local: grips at origin, barrel toward +z
export function makeMG() {
  const g = new THREE.Group(); const Mt = metal(0x2e3034, 0.4), Mt2 = metal(0x4a4d52, 0.35), Wd = sm(0x5a3a24, { roughness: 0.7 });
  mk(RB(0.08, 0.1, 0.32, 0.01), Mt, g, 0, 0.02, 0.05); // receiver
  mk(RB(0.05, 0.08, 0.22, 0.01), Wd, g, 0, 0.0, -0.18); // butt
  mk(RB(0.03, 0.08, 0.03, 0.006), Wd, g, 0, -0.05, -0.02); // grip
  const jacket = mk(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 16), Mt2, g, 0, 0.03, 0.45); jacket.rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) { const h = mk(new THREE.CylinderGeometry(0.011, 0.011, 0.075, 8), sm(0x15161a), g, 0, 0.03 + (i % 2 ? 0.0 : 0.0), 0.25 + i * 0.055); h.rotation.z = Math.PI / 2; }
  const brl = mk(new THREE.CylinderGeometry(0.012, 0.014, 0.2, 10), Mt, g, 0, 0.03, 0.78); brl.rotation.x = Math.PI / 2;
  const cone = mk(new THREE.CylinderGeometry(0.03, 0.018, 0.06, 12), Mt, g, 0, 0.03, 0.89); cone.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) { const l = mk(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 6), Mt, g, s * 0.07, -0.12, 0.6); l.rotation.z = s * 0.35; }
  mk(RB(0.12, 0.12, 0.16, 0.01), sm(0x4a5038), g, 0.12, -0.04, 0.05); // ammo box
  const belt = new THREE.Group(); g.add(belt); for (let i = 0; i < 7; i++) { const b = mk(new THREE.CylinderGeometry(0.007, 0.007, 0.05, 6), metal(0xc8a040, 0.3), belt, 0.06 + i * 0.012, 0.03 - i * 0.008, 0.06); }
  const flashT = canvasTex(128, 128, (c, w, h) => { const gr = c.createRadialGradient(64, 64, 2, 64, 64, 60); gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(0.35, 'rgba(255,200,60,0.9)'); gr.addColorStop(1, 'rgba(255,90,0,0)'); c.fillStyle = gr; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, r = i % 2 ? 22 : 62; c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } c.fill(); });
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashT, transparent: true, depthWrite: false, toneMapped: false })); flash.position.set(0, 0.03, 1.0); flash.scale.setScalar(0.35); g.add(flash);
  g.userData = { flash, flashT };
  return shadowAll(g);
}
export function makeFlash(tex) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })); s.visible = false; return s; }

// ---------------- soldier helmet (separate, can be knocked off) ----------------
export function makeHelmet(col = 0x56663a, wide = false) {
  const g = new THREE.Group(); const M = sm(col, { roughness: 0.55 }); M.side = THREE.DoubleSide; // open dome + lathe brim: render both sides, no holes
  const dome = mk(new THREE.SphereGeometry(0.37, 32, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), M, g, 0, 0.42, -0.01); dome.scale.set(1, 0.85, 1.02);
  if (wide) { // flared rim (enemy)
    const pts = [[0.37, 0.0], [0.42, -0.07], [0.46, -0.1], [0.455, -0.115], [0.41, -0.09], [0.355, -0.02], [0.35, 0.02]].map(([r, y]) => new THREE.Vector2(r, y)); const fl = mk(new THREE.LatheGeometry(pts, 32), M, g, 0, 0.42, -0.01); fl.scale.z = 1.02;
  } else { const rim = mk(new THREE.CylinderGeometry(0.4, 0.41, 0.035, 32), M, g, 0, 0.42, 0); }
  return g;
}

// ---------------- garden tap + hose ----------------
export function makeHose() { const m = new THREE.Mesh(new THREE.BufferGeometry(), sm(0x3aa84a, { roughness: 0.45 })); m.castShadow = true; return m; }
export function makeTap() { const g = new THREE.Group(); const B = metal(0xc8a040, 0.3); cyl(g, 0.025, 0.025, 0.12, B, 0, 0, 0.06, 12).rotation.x = Math.PI / 2; cyl(g, 0.02, 0.02, 0.08, B, 0, -0.04, 0.12, 10); const h = cyl(g, 0.045, 0.045, 0.012, sm(0xd8302a), 0, 0.05, 0.06, 16); return shadowAll(g); }
export function makeNozzle() { const g = new THREE.Group(); const m = sm(0xf2c21f, { roughness: 0.4 }); const c = mk(new THREE.CylinderGeometry(0.018, 0.03, 0.12, 14), m, g, 0, 0.06, 0); mk(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 14), sm(0xd8302a), g, 0, 0.0, 0); return g; }

// ---------------- bullet ----------------
export function makeBullet() { const g = new THREE.Group(); const B = metal(0xd8a840, 0.25); const b = mk(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 12), B, g); b.rotation.x = Math.PI / 2; const n = mk(new THREE.SphereGeometry(0.012, 12, 8), B, g, 0, 0, 0.02); n.scale.z = 1.8;
  const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.006, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false })); trail.rotation.x = Math.PI / 2; trail.geometry.translate(0, 0.5, 0); trail.rotation.x = -Math.PI / 2; g.add(trail); g.userData.trail = trail; return g; }
