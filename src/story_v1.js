import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, easeInBack, wobble, bounceY, rng, hash, noise1, track, flat, std, canvasTex, outlined, smoothShape, starShape, ellipseShape, softDot } from './lib.js';
import { Char, propShovel, propSledge, propWrench, propCup } from './char.js';
import { makeTextures, makeSky, makeCloud, makeHills, makePalm, makeBush, makeCar, makeRocket, makeCrate, makeFlame } from './world.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function init(renderer, W, H, Q) {
  const scene = new THREE.Scene();
  const T = makeTextures();
  scene.fog = new THREE.FogExp2(0xf1b98c, 0.0065);
  const cam = new THREE.PerspectiveCamera(52, W / H, 0.1, 2000);
  scene.add(cam);
  scene.add(makeSky());

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xbcd2ff, 0x8a6a4a, 1.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffc78f, 3.2);
  sun.position.set(-26, 22, 12); sun.target.position.set(-2, 0, 2);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  const sc = sun.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 90;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  scene.add(sun); scene.add(sun.target);
  const fireLight = new THREE.PointLight(0xff7a2a, 0, 60, 1.6); fireLight.position.set(-5, 4, 5); scene.add(fireLight);

  // ---------- ground ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), std(0xffffff, 1, 0, { map: T.grass })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const plane = (w, d, mat, x, z, y = 0.01) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m; };
  plane(26, 9.6, std(0xffffff, 0.95, 0, { map: T.concrete }), 1, 2.3, 0.02);
  const asphaltT = T.asphalt.clone(); asphaltT.repeat.set(12, 1); asphaltT.needsUpdate = true;
  plane(200, 6, std(0xffffff, 0.9, 0, { map: asphaltT }), 0, 10, 0.015);
  const dirtT = T.dirt.clone(); dirtT.repeat.set(3, 3); dirtT.needsUpdate = true;
  plane(10, 8, std(0xffffff, 1, 0, { map: dirtT }), -16, 2.5, 0.025);
  // curb + sidewalk
  const curbM = std(0xb9b2a6, 0.9);
  for (const z of [6.9, 13.1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(200, 0.18, 0.3), curbM); c.position.set(0, 0.09, z); c.receiveShadow = true; c.castShadow = true; scene.add(c); }
  plane(200, 3, std(0xc9c0b0, 0.95, 0, { map: T.concrete }), 0, 14.7, 0.05);

  // ---------- background ----------
  scene.add(makeHills(T));
  const clouds = [];
  [[-60, 70, -220, 3], [40, 85, -260, 4], [120, 60, -200, 3], [-150, 80, -240, 4], [0, 110, -320, 5]].forEach(([x, y, z, s], i) => { const c = makeCloud(i + 3, s); c.position.set(x, y, z); scene.add(c); clouds.push(c); });

  // ---------- the auto shop ----------
  const shop = new THREE.Group(); scene.add(shop);
  const ruins = new THREE.Group(); ruins.visible = false; scene.add(ruins);
  const wallM = std(0xffffff, 0.95, 0, { map: T.plaster('#e9c46a', 51) });
  const wallM2 = std(0xffffff, 0.95, 0, { map: T.plaster('#6cb7a8', 52) });
  const charM = std(0x4a403a, 1);
  const box = (w, h, d, m, x, y, z, parent = shop, cast = true) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = cast; b.receiveShadow = true; parent.add(b); return b; };
  // shop: x -5..9, z -10..-2, h 5
  const SX0 = -5, SX1 = 9, SZ = -2, H5 = 5;
  box(14, H5, 0.3, wallM, 2, H5 / 2, -10);
  box(0.3, H5, 8, wallM, SX0, H5 / 2, -6); box(0.3, H5, 8, wallM, SX1, H5 / 2, -6);
  // front wall with 2 bay openings (x -3.8..-0.2, 2.2..5.8), height 3.4
  box(1.2, H5, 0.3, wallM, -4.4, H5 / 2, SZ); box(2.4, H5, 0.3, wallM, 1.0, H5 / 2, SZ); box(3.2, H5, 0.3, wallM, 7.4, H5 / 2, SZ);
  box(3.6, 1.6, 0.3, wallM, -2.0, 4.2, SZ); box(3.6, 1.6, 0.3, wallM, 4.0, 4.2, SZ);
  // roof + parapet
  box(14.4, 0.3, 8.4, std(0x8e8a84, 0.9), 2, H5 + 0.15, -6);
  box(14.6, 0.5, 0.25, wallM2, 2, H5 + 0.45, SZ + 0.05);
  // stripe band
  box(14.05, 0.35, 0.05, std(0x2f7fb5, 0.7), 2, 3.55, SZ + 0.17, shop, false);
  // rollup doors (rolled up) and interior
  const rollM = std(0xffffff, 0.6, 0.4, { map: T.rollup });
  box(3.7, 0.5, 0.4, rollM, -2.0, 3.25, SZ - 0.15); box(3.7, 0.5, 0.4, rollM, 4.0, 3.25, SZ - 0.15);
  const inner = std(0x3d3833, 1); box(13.4, 0.02, 7.6, std(0x5a554e, 1, 0, { map: T.concrete }), 2, 0.03, -6, shop, false);
  // pegboard tool wall
  const peg = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#8a6d4c'; g.fillRect(0, 0, w, h); g.fillStyle = '#4b3a28'; for (let x = 8; x < w; x += 16) for (let y = 8; y < h; y += 16) g.fillRect(x, y, 3, 3); const r = rng(5); const cols = ['#c0392b', '#7f8c8d', '#2c3e50', '#d35400', '#bdc3c7']; for (let i = 0; i < 40; i++) { g.fillStyle = cols[i % 5]; const x = r() * w, y = r() * h * 0.8; g.fillRect(x, y, 6 + r() * 10, 20 + r() * 50); } });
  box(13, 2.2, 0.05, std(0xffffff, 0.8, 0, { map: peg }), 2, 2.0, -9.8, shop, false);
  // lift posts in bay 2
  for (const x of [2.6, 5.4]) { box(0.25, 3.0, 0.25, std(0x2f6fb0, 0.5, 0.3), x, 1.5, -5); }
  // interior lamps
  const lampL = new THREE.PointLight(0xffd8a0, 6, 12, 1.5); lampL.position.set(-2, 4, -5); shop.add(lampL);
  const lampR = new THREE.PointLight(0xffd8a0, 6, 12, 1.5); lampR.position.set(4, 4, -5); shop.add(lampR);
  // sign board (icons, no text)
  const signT = canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#1f4e79'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f4d35e'; g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20);
    // tire icon
    g.fillStyle = '#111'; g.beginPath(); g.arc(200, 128, 80, 0, 7); g.fill(); g.fillStyle = '#ddd'; g.beginPath(); g.arc(200, 128, 38, 0, 7); g.fill();
    // wrench icon
    g.save(); g.translate(512, 128); g.rotate(-0.7); g.fillStyle = '#f4d35e'; g.fillRect(-120, -18, 240, 36); g.beginPath(); g.arc(130, 0, 46, 0, 7); g.fill(); g.fillStyle = '#1f4e79'; g.fillRect(120, -16, 60, 32); g.restore();
    // car silhouette
    g.fillStyle = '#e76f51'; g.beginPath(); g.moveTo(700, 170); g.lineTo(720, 120); g.lineTo(780, 90); g.lineTo(880, 90); g.lineTo(930, 125); g.lineTo(960, 135); g.lineTo(960, 170); g.closePath(); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(750, 172, 24, 0, 7); g.arc(910, 172, 24, 0, 7); g.fill();
  });
  const sign = box(7, 1.6, 0.15, std(0xffffff, 0.6, 0, { map: signT, emissive: 0x222222 }), 2, H5 + 1.6, SZ + 0.1);
  for (const x of [-0.5, 4.5]) box(0.12, 1.2, 0.12, std(0x555555, 0.5, 0.6), x, H5 + 0.6, SZ + 0.05);
  // awning
  const awn = canvasTex(256, 64, (g, w, h) => { for (let x = 0; x < w; x += 32) { g.fillStyle = (x / 32) % 2 ? '#f6f1e7' : '#d1495b'; g.fillRect(x, 0, 32, h); } });
  awn.repeat.set(4, 1);
  const awning = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.4), std(0xffffff, 0.9, 0, { map: awn, side: THREE.DoubleSide })); awning.position.set(7.4, 3.6, SZ + 0.7); awning.rotation.x = -1.0; awning.castShadow = true; shop.add(awning);
  // neighbor houses
  const houseCols = ['#f2a65a', '#90be6d', '#f9c74f', '#e5989b', '#43aa8b', '#c9ada7'];
  const addHouse = (x, z, w, h, d, ci, parent = scene) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
    const m = std(0xffffff, 0.95, 0, { map: T.plaster(houseCols[ci % 6], 60 + ci) });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.y = h / 2; b.castShadow = true; b.receiveShadow = true; g.add(b);
    const wm = std(0x6d7f95, 0.15, 0.5); const fr = std(0xf2efe6, 0.8);
    for (let fy = 1.6; fy < h - 0.8; fy += 2.6) for (let fx = -w / 2 + 1.2; fx < w / 2 - 0.8; fx += 2.0) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.2, 0.08), fr); f.position.set(fx, fy, d / 2 + 0.02); g.add(f);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.0, 0.1), wm); gl.position.set(fx, fy, d / 2 + 0.01); gl.scale.z = 0.4; const sill = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.2), fr); sill.position.set(fx, fy - 0.62, d / 2 + 0.08); g.add(sill); g.add(gl);
    }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.9, 16), std(0x2a6fb5, 0.5)); tank.position.set(w / 4, h + 0.45, 0); tank.castShadow = true; g.add(tank);
    const par = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.3, d + 0.2), std(0xe8e2d4, 0.9)); par.position.y = h + 0.1; g.add(par);
    return g;
  };
  addHouse(15, -7, 8, 7.5, 8, 0); addHouse(-22, -8, 9, 6, 7, 1); addHouse(26, -9, 7, 9, 7, 2); addHouse(-32, -10, 8, 8, 8, 3);
  addHouse(-14, -22, 7, 8, 6, 4); addHouse(8, -20, 9, 12, 6, 5); addHouse(-26, -22, 8, 11, 6, 2); addHouse(24, -24, 8, 13, 7, 3);
  // palms
  [[-20, -2, 1, 8], [12, 0.5, 2, 7], [-9, -7, 3, 9.5], [20, 4, 4, 7.5], [-28, 3, 5, 8], [33, -3, 6, 9]].forEach(([x, z, s, h]) => { const p = makePalm(s, h); p.position.set(x, 0, z); scene.add(p); });
  // utility poles & wires along street far side
  const poleM = std(0x8b7d6b, 0.9);
  const poleXs = [-30, -14, 2, 18, 34];
  poleXs.forEach((x) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 9, 8), poleM); p.position.set(x, 4.5, 15.5); p.castShadow = true; scene.add(p); const cb = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 0.15), poleM); cb.position.set(x, 8.4, 15.5); scene.add(cb); });
  const wireM = new THREE.LineBasicMaterial({ color: 0x222222 });
  for (let i = 0; i < poleXs.length - 1; i++) for (const dz of [-0.9, 0, 0.9]) { const a = V3(poleXs[i], 8.5, 15.5 + dz), b = V3(poleXs[i + 1], 8.5, 15.5 + dz); const pts = []; for (let k = 0; k <= 20; k++) { const u = k / 20; pts.push(a.clone().lerp(b, u).add(V3(0, -Math.sin(u * Math.PI) * 0.9, 0))); } scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireM)); }

  // ---------- lot props ----------
  const props = new THREE.Group(); scene.add(props);
  const tireM = std(0x1d1d1d, 0.9);
  const tireStack = (x, z, n, parent = props) => { const g = new THREE.Group(); g.position.set(x, 0, z); for (let i = 0; i < n; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.14, 10, 20), tireM); t.rotation.x = Math.PI / 2; t.position.set((hash(x + i) - 0.5) * 0.08, 0.14 + i * 0.27, 0); t.castShadow = true; g.add(t); } parent.add(g); return g; };
  tireStack(-4.7, -1.2, 4); tireStack(-4.0, -1.0, 3); tireStack(8.6, -1.2, 5); tireStack(-13.5, -1.0, 2);
  const barrel = (x, z, col, parent = props) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 18), std(col, 0.5, 0.4)); b.position.set(x, 0.45, z); b.castShadow = true; b.receiveShadow = true; parent.add(b); for (const y of [0.2, 0.7]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.02, 6, 24), std(0x333333, 0.6, 0.6)); r.rotation.x = Math.PI / 2; r.position.set(x, y, z); parent.add(r); } return b; };
  barrel(-8.3, 3.6, 0x2b59c3); barrel(-7.7, 3.3, 0xc0392b); barrel(6.8, -1.3, 0x27ae60); barrel(-14, 0.2, 0x8e6b3a);
  const toolbox = box(0.9, 1.1, 0.5, std(0xc0392b, 0.4, 0.3), 1.0, 0.55, -1.4, props);
  for (let i = 0; i < 4; i++) box(0.8, 0.02, 0.02, std(0xcccccc, 0.3, 0.8), 1.0, 0.25 + i * 0.25, -1.14, props, false);
  // cones
  for (const [x, z] of [[-1.8, 6.2], [10.5, 6.0], [-12.5, 6.3]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 14), std(0xff6b1a, 0.6)); c.position.set(x, 0.3, z); c.castShadow = true; props.add(c); }
  // bench near shop
  box(1.6, 0.08, 0.45, std(0xffffff, 0.9, 0, { map: T.wood }), -10.8, 0.48, -1.2, props); box(0.08, 0.48, 0.4, std(0x444444, 0.5, 0.6), -11.5, 0.24, -1.2, props); box(0.08, 0.48, 0.4, std(0x444444, 0.5, 0.6), -10.1, 0.24, -1.2, props);
  // fence along dirt lot back
  const fenceM = std(0xffffff, 0.9, 0, { map: T.wood });
  for (let x = -21; x < -6; x += 0.5) { const p = box(0.12, 1.4 + hash(x) * 0.2, 0.06, fenceM, x, 0.7, -1.9, props); p.rotation.z = (hash(x * 3) - 0.5) * 0.08; }
  box(15, 0.1, 0.05, fenceM, -13.5, 1.1, -1.86, props); box(15, 0.1, 0.05, fenceM, -13.5, 0.4, -1.86, props);
  // bushes + weeds
  [[-18, 0.5], [-6.5, -1.5], [10.5, -1.6], [-17, 5.5], [13, 5.8], [-21, 6]].forEach(([x, z], i) => { const b = makeBush(i + 10, 1 + hash(i) * 0.6); b.position.set(x, 0, z); props.add(b); });
  // foreground items (near camera paths)
  const fg = new THREE.Group(); scene.add(fg);
  const hydrant = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.7, 14), std(0xd62828, 0.5)); b.position.y = 0.35; hydrant.add(b); const t = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), std(0xd62828, 0.5)); t.position.y = 0.7; hydrant.add(t); hydrant.traverse((m) => m.castShadow = true); }
  hydrant.position.set(-3.2, 0, 13.8); fg.add(hydrant);
  const fgBush = makeBush(99, 1.6, 0x3f6e25); fgBush.position.set(-13.5, 0, 8.5); fg.add(fgBush);
  const fgBush2 = makeBush(98, 1.3, 0x4a7a2a); fgBush2.position.set(-8.8, 0, 14.5); fg.add(fgBush2);
  tireStack(-10.2, 7.6, 3, fg);

  // ---------- dig site ----------
  const DIG = V3(-11.2, 0, 2.2);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.75, 24), std(0x3b2414, 1)); hole.rotation.x = -Math.PI / 2; hole.position.set(DIG.x + 0.7, 0.035, DIG.z); hole.scale.y = 0.7; scene.add(hole);
  const pile = new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0xffffff, 1, 0, { map: T.dirt })); pile.position.set(DIG.x + 2.0, 0, DIG.z - 0.8); pile.scale.set(1, 0.6, 0.8); pile.castShadow = true; pile.receiveShadow = true; scene.add(pile);
  const crate = makeCrate(T); scene.add(crate.group);
  const CRATE_POS = V3(DIG.x + 0.7, 0, DIG.z - 0.1);

  // ---------- cars ----------
  const zeCar = makeCar(0x6aa3c8); scene.add(zeCar.group);
  const ZC0 = -16, ZCZ = 4.4; // start pos (parked near dig site)
  // 14 rockets in Ze's trunk
  for (let i = 0; i < 14; i++) { const r = makeRocket(T, 0.85); r.rotation.z = Math.PI / 2; r.rotation.y = (hash(i) - 0.5) * 0.1; r.position.set(-0.05 + (i % 2) * 0.12, 0.05 + Math.floor(i / 7) * 0.2 - 0.05, -0.6 + (i % 7) * 0.2); zeCar.cargo.add(r); }
  zeCar.cargo.position.x += 0.35; zeCar.cargo.scale.setScalar(0.95);
  const custCols = [0xd1495b, 0xf4f1de, 0x3d405b, 0xf2cc8f, 0x81b29a, 0xe07a5f];
  const custCars = custCols.map((c, i) => { const car = makeCar(c, { L: 3.9 + hash(i) * 0.3 }); scene.add(car.group); return car; });
  const CC_START = [
    { p: V3(-1.8, 0, 0.6), ry: Math.PI / 2 }, { p: V3(1.0, 0, 0.8), ry: Math.PI / 2 }, { p: V3(3.8, 0, 0.5), ry: Math.PI / 2 },
    { p: V3(6.6, 0, 0.9), ry: Math.PI / 2 + 0.15 }, { p: V3(-2.0, 0, -5.5), ry: -Math.PI / 2 }, { p: V3(4.0, 1.2, -5.0), ry: -Math.PI / 2 },
  ];
  const CC_END = [
    { p: V3(-1.2, 1.62, 1.6), r: [Math.PI, 0.4, 0] }, { p: V3(2.4, 0.86, 2.6), r: [Math.PI / 2, -0.3, 0] }, { p: V3(5.6, 0, 1.8), r: [0, 1.2, 0.0] },
    { p: V3(9.2, 1.62, 3.2), r: [Math.PI, 2.0, 0] }, { p: V3(-2.6, 0, -4.8), r: [0, -1.2, 0.08] }, { p: V3(4.4, 0, -4.4), r: [0, -1.9, -0.06] },
  ];
  const police = makeCar(0xf4f4f4, { L: 4.2 }); scene.add(police.group);
  { // police details
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.16, 1.72), std(0x1d3fa8, 0.4, 0.2)); stripe.position.y = 0.66; police.body.add(stripe);
    const bar = new THREE.Group(); bar.position.set(-0.15, 1.6, 0); police.body.add(bar);
    police.lightR = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.55), new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff0000, emissiveIntensity: 1 })); police.lightR.position.z = -0.3; bar.add(police.lightR);
    police.lightB = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.55), new THREE.MeshStandardMaterial({ color: 0x2040ff, emissive: 0x0030ff, emissiveIntensity: 1 })); police.lightB.position.z = 0.3; bar.add(police.lightB);
    police.pl = new THREE.PointLight(0xff2020, 0, 14, 1.5); police.pl.position.set(0, 0.5, 0); bar.add(police.pl);
  }
  const POL_STOP = 10.2, POL_Z = 10.8;

  // ---------- RPG on ground ----------
  const ROCK = V3(-6.6, 0, 5.15);
  const rocket = makeRocket(T, 1.0); scene.add(rocket);
  const sledgeLean = new THREE.Group(); scene.add(sledgeLean);

  // ---------- characters ----------
  const ze = new Char({ shirt: 0x1fa085, style: 'shirt', hat: 'cap', lid: 0.45, seed: 1 });
  const cust = new Char({ shirt: 0x2353c9, style: 'hoodie', hat: 'hair', eyes: 'happy', mouth: 'smile', blush: 1, seed: 2 });
  const cop = new Char({ shirt: 0xf2b12a, style: 'shirt', hat: 'ranger', brow: 0.45, mouth: 'teeth', seed: 3 });
  const ghost = new Char({ shirt: 0x1fa085, style: 'shirt', hat: 'cap', lid: 0.45, seed: 4, ghost: true });
  [ze, cust, cop, ghost].forEach((c) => scene.add(c.group));
  const shovel = propShovel(); ze.hands[1].add(shovel);
  const wrench = propWrench(); scene.add(wrench);
  const sledge = propSledge(); scene.add(sledge);
  const cup = propCup(); cust.hands[1].add(cup);
  const heldRocket = makeRocket(T, 0.95); scene.add(heldRocket);
  // falling cap
  const capChar = new Char({ shirt: 0x1fa085, style: 'shirt', hat: 'cap', seed: 9 });
  const fallingCap = capChar.hat; capChar.head.remove(fallingCap); const capG = new THREE.Group(); capG.add(fallingCap); fallingCap.position.set(0, -0.3, 0); scene.add(capG);

  // ---------- particles (deterministic) ----------
  const dotTex = softDot();
  const mkSprite = (color, op = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color, transparent: true, opacity: op, depthWrite: false })); scene.add(s); return s; };
  // dirt clods (outlined 2D)
  const clods = Array.from({ length: 24 }, (_, i) => { const o = outlined(ellipseShape(0.06 + hash(i) * 0.05, 0.05 + hash(i + 7) * 0.04), 0x6b4529, 0.025); scene.add(o); return o; });
  // cartoon dust puffs (outlined white circles)
  const puffPool = Array.from({ length: 40 }, (_, i) => { const o = outlined(ellipseShape(0.5, 0.5), 0xf3ece0, 0.05); scene.add(o); o.visible = false; return o; });
  // explosion spheres
  const expl = new THREE.Group(); scene.add(expl);
  const exBalls = Array.from({ length: 26 }, (_, i) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshToonMaterial({ color: 0xffcc33, emissive: 0xffffff, emissiveIntensity: 0.0 }));
    const o = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.BackSide })); o.scale.setScalar(1.06);
    g.add(m); g.add(o); expl.add(g);
    const a = hash(i * 3.1) * Math.PI * 2, e = hash(i * 5.7) * 1.2;
    g.userData = { dir: V3(Math.cos(a) * Math.cos(e), Math.sin(e) * 0.6 + 0.2, Math.sin(a) * Math.cos(e) * 0.6), r: 0.45 + hash(i * 9.3) * 0.65, d: 0.9 + hash(i * 2.2) * 0.8, m };
    return g;
  });
  const stem = [] && Array.from({ length: 0 }, (_, i) => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshStandardMaterial({ color: 0x8a817a, roughness: 1 })); const o = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.BackSide })); o.scale.setScalar(1.05); g.add(m); g.add(o); expl.add(g); g.userData.m = m; return g; });
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, toneMapped: false })); flash.position.z = -0.5; flash.renderOrder = 999; cam.add(flash);
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), new THREE.MeshBasicMaterial({ color: 0xfff1c0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); shock.rotation.x = -Math.PI / 2; shock.position.set(ROCK.x, 0.1, ROCK.z); scene.add(shock);
  // debris pieces
  const debris = Array.from({ length: 22 }, (_, i) => {
    let m;
    if (i % 4 === 0) { m = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.13, 8, 16), tireM); }
    else if (i % 4 === 1) { m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.06), std(custCols[i % 6], 0.5, 0.3)); }
    else if (i % 4 === 2) { m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.08), std(0x999999, 0.3, 0.8)); }
    else { m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.15), wallM); }
    m.castShadow = true; scene.add(m);
    const a = hash(i * 7.7) * Math.PI * 2;
    m.userData = { v: V3(Math.cos(a) * (3 + hash(i) * 6), 9 + hash(i * 3) * 9, Math.sin(a) * (2 + hash(i * 2) * 4)), spin: V3(hash(i) * 8, hash(i + 1) * 8, hash(i + 2) * 8), land: 0 };
    return m;
  });
  // fires on ruins
  const flames = [];
  const flameSpots = [[-4, 0, -2.2, 1.4], [-1.5, 1.7, 1.2, 1.0], [1.5, 0, -2.4, 1.6], [2.4, 1.6, 2.6, 0.8], [5.4, 1.3, 1.7, 0.9], [7.6, 0, -2.3, 1.3], [9.0, 1.7, 3.4, 0.9], [-2.6, 1.4, -4.6, 1.1], [4.4, 1.4, -4.2, 1.0], [0, 0, -3, 1.3], [-6.3, 0, 5, 0.9], [6.5, 3.0, -2.6, 1.0]];
  for (const [x, y, z, s] of flameSpots) { const f = makeFlame(flames.length); f.position.set(x, y, z); f.scale.setScalar(s); f.userData.s = s; f.visible = false; scene.add(f); flames.push(f); }
  const smokes = Array.from({ length: 16 }, (_, i) => { const o = outlined(ellipseShape(0.5, 0.5), 0x5a524c, 0.05); scene.add(o); return o; });

  // ruins
  { const rw = (w, h, d, x, y, z, rz = 0) => { const b = box(w, h, d, charM, x, y, z, ruins); b.rotation.z = rz; return b; };
    rw(14, 2.2, 0.3, 2, 1.1, -10); rw(3, 3.4, 0.3, -2, 1.7, -10); rw(0.3, 2.6, 8, -5, 1.3, -6); rw(0.3, 1.6, 6, 9, 0.8, -7);
    rw(1.2, 3.0, 0.3, -4.4, 1.5, -2); rw(2.4, 1.3, 0.3, 1.0, 0.65, -2); rw(3.2, 2.4, 0.3, 7.4, 1.2, -2);
    const roofPiece = rw(7, 0.3, 4, 0, 1.3, -6, 0.25); roofPiece.rotation.x = 0.1;
    const roofPiece2 = rw(5, 0.3, 4, 6, 0.9, -7, -0.2);
    for (let i = 0; i < 40; i++) { const s = 0.2 + hash(i) * 0.5; const b = box(s, s * 0.7, s, i % 3 ? charM : std(0x6a5a4a, 1), -5 + hash(i * 3) * 15, s * 0.35, -9 + hash(i * 5) * 10, ruins); b.rotation.set(hash(i) * 3, hash(i + 1) * 3, 0); }
    const crater = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32), std(0x171310, 1)); crater.rotation.x = -Math.PI / 2; crater.position.set(ROCK.x, 0.04, ROCK.z); ruins.add(crater);
    const scorch = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false })); scorch.rotation.x = -Math.PI / 2; scorch.position.set(ROCK.x + 3, 0.035, ROCK.z - 2); ruins.add(scorch);
  }
  // heaven
  const heaven = new THREE.Group(); heaven.position.set(-2, 70, 4); scene.add(heaven);
  const cloudLayer = new THREE.Group(); scene.add(cloudLayer);
  for (let i = 0; i < 18; i++) { const c = makeCloud(200 + i, 2.2, 0xffffff); c.position.set(-30 + hash(i) * 50, 40 + hash(i * 2) * 5, -20 + hash(i * 3) * 34); if (Math.abs(c.position.x) < 9 && c.position.z > 0) c.position.x += Math.sign(c.position.x || 1) * 10; c.traverse((m) => { if (m.material) { m.material.emissive.set(0xfff4ea); m.material.emissiveIntensity = 0.45; } }); cloudLayer.add(c); }
  {
    const floorM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffe0c0, emissiveIntensity: 0.25 });
    for (let i = 0; i < 40; i++) { const r = 0.8 + hash(i) * 1.8; const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 3), floorM); const a = hash(i * 3) * Math.PI * 2, d = Math.sqrt(hash(i * 5)) * 9; m.position.set(Math.cos(a) * d, -r * 0.55, Math.sin(a) * d * 0.7 - 2); heaven.add(m); }
    // podium cloud
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.9, 32), new THREE.MeshStandardMaterial({ color: 0xfff6e0, roughness: 0.6 })); pod.position.set(0, 0.45, 0); heaven.add(pod);
    const podTop = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.12, 32), new THREE.MeshStandardMaterial({ color: 0xe8b830, metalness: 0.8, roughness: 0.25 })); podTop.position.y = 0.92; heaven.add(podTop);
    // light beam
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 3.0, 30, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff1b8, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); beam.position.y = 15; heaven.add(beam); heaven.userData.beam = beam;
    // pillars / gate
    for (const x of [-4.5, 4.5]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 7, 20), new THREE.MeshStandardMaterial({ color: 0xf7f0e0, roughness: 0.5 })); p.position.set(x, 3.2, -4); heaven.add(p); const cap = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.4, 1.2), new THREE.MeshStandardMaterial({ color: 0xe8b830, metalness: 0.8, roughness: 0.3 })); cap.position.set(x, 6.8, -4); heaven.add(cap); }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.25, 12, 40, Math.PI), new THREE.MeshStandardMaterial({ color: 0xe8b830, metalness: 0.8, roughness: 0.3 })); arch.position.set(0, 6.9, -4); heaven.add(arch);
  }
  // trophy
  const trophy = new THREE.Group(); scene.add(trophy);
  { const gold = new THREE.MeshStandardMaterial({ color: 0xf0c040, metalness: 0.9, roughness: 0.22, emissive: 0x553300, emissiveIntensity: 0.3 });
    const pts = [[0, 0], [0.22, 0], [0.22, 0.06], [0.12, 0.1], [0.05, 0.2], [0.04, 0.32], [0.08, 0.36], [0.2, 0.45], [0.24, 0.62], [0.24, 0.7], [0.2, 0.7], [0.18, 0.62], [0.0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y));
    const cupm = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), gold); trophy.add(cupm);
    for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 8, 20, Math.PI * 1.2), gold); h.position.set(s * 0.25, 0.55, 0); h.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2 + Math.PI * 0.2; trophy.add(h); }
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.3), new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.5 })); base.position.y = -0.05; trophy.add(base);
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(0.12, 0.055), { depth: 0.04, bevelEnabled: false }), gold); star.position.set(0, 0.82, -0.02); trophy.add(star);
  }
  const trophyGlow = mkSprite(0xffe08a, 0);
  const confetti = Array.from({ length: 90 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.14), flat([0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0x6a4c93][i % 5], { side: THREE.DoubleSide })); scene.add(m); m.visible = false; return m; });
  const sparkles = Array.from({ length: 10 }, (_, i) => { const s = outlined(starShape(0.08, 0.035, 4), 0xfff4a0, 0.02); scene.add(s); s.visible = false; return s; });
  // env map for metals
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene(); envScene.add(makeSky());
  scene.environment = pm.fromScene(envScene, 0.04).texture; scene.environmentIntensity = 0.5;

  // ---------- helpers ----------
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  function placeChar(c, x, z, yaw = null) {
    c.group.position.set(x, 0, z);
    if (yaw === null) { const dx = cam.position.x - x, dz = cam.position.z - z; c.group.rotation.y = clamp(Math.atan2(dx, dz), -0.7, 0.7); } else c.group.rotation.y = yaw;
  }
  // stepping in local x (front-facing sideways walk), no sliding: feet planted
  function walk(t, t0, t1, x0, x1, n) {
    const u = clamp((t - t0) / (t1 - t0)); const d = x1 - x0; const sd = 0.13;
    const k = u * n; const i = Math.min(n - 1, Math.floor(k)); const f = k - i; // current step
    const stepLen = d / n * 2;
    const footPos = (foot) => { // foot 0 moves on even steps
      let done = 0; let lift = 0;
      for (let s = 0; s < n; s++) { if (s % 2 !== foot) continue; if (s < i || (u >= 1)) done += 1; else if (s === i) { const e = smooth(f); done += e; lift = Math.sin(f * Math.PI); } }
      const total = Math.ceil((n - foot) / 2);
      const x = x0 + d * (done / total);
      return [x + (foot ? sd : -sd), lift * 0.12];
    };
    const a = footPos(0), b = footPos(1);
    const rootX = (a[0] + b[0]) / 2; const bob = (u > 0 && u < 1) ? Math.abs(Math.sin(k * Math.PI)) * 0.04 : 0;
    return { rootX, feet: [[a[0] - rootX, a[1]], [b[0] - rootX, b[1]]], bob, moving: u > 0 && u < 1 };
  }
  function puff(t, t0, pos, n, spread = 1, size = 0.5, life = 0.9, seed = 0, up = 1.2) {
    // returns nothing; uses pool slots allocated by caller via index range
  }
  let puffIdx = 0;
  function dustBurst(t, t0, pos, n, spread, size, life, seed) {
    for (let i = 0; i < n; i++) {
      const p = puffPool[puffIdx++ % puffPool.length]; const lt = t - t0 - hash(seed + i) * 0.1;
      if (lt < 0 || lt > life) { continue; }
      const a = hash(seed * 7 + i * 3) * Math.PI * 2; const sp = spread * (0.6 + hash(seed + i * 11) * 0.6);
      const u = easeOut(lt / life);
      p.visible = true; p.position.set(pos.x + Math.cos(a) * sp * u, pos.y + 0.15 + hash(i + seed) * 0.4 * u + u * 0.3, pos.z + Math.sin(a) * sp * u * 0.4 + 0.3);
      const s = size * (0.5 + hash(seed + i * 5) * 0.7) * Math.sin(Math.min(1, lt / life * 1.4) * Math.PI * 0.5 + 0.3) * (1 - easeIn(lt / life));
      p.scale.setScalar(Math.max(0.001, s)); p.lookAt(cam.position);
    }
  }

  // ---------- CAMERA ----------
  const CK = [
    // t, pos, look
    [0.0, [-6, 26, 34], [-9, 6, -20]],
    [1.2, [-8.5, 12, 20], [-10, 3, -4]],
    [2.6, [-10.4, 2.4, 8.4], [-10.6, 1.2, 1.5]],
    [5.0, [-10.7, 2.0, 7.5], [-10.75, 1.15, 1.8]],
    [7.3, [-10.3, 2.1, 7.9], [-10.4, 1.1, 2.2]],
    [8.8, [-7.0, 1.9, 12.6], [-6.6, 0.9, 4.4]],
    [11.2, [-6.4, 1.9, 12.4], [-6.4, 0.9, 4.4]],
    [13.2, [-7.0, 1.8, 11.4], [-7.0, 1.1, 4.6]],
    [15.0, [-7.5, 1.8, 10.8], [-7.4, 1.3, 4.8]],
    [16.7, [-7.4, 1.75, 10.2], [-7.3, 1.4, 4.8]],
    [17.5, [-6.4, 3.6, 19.5], [-5.0, 3.2, 0]],
    [18.6, [-5.0, 5.5, 23.5], [-3.5, 4.0, -1]],
    [20.2, [-2.0, 8.0, 26], [0.0, 3.5, -1]],
    [22.0, [-3.0, 6.0, 21.0], [-3.5, 2.8, 2]],
    [24.0, [5.5, 4.0, 20.0], [6.5, 1.5, 9]],
    [26.0, [7.4, 2.7, 17.4], [7.2, 1.3, 10.4]],
    [28.6, [7.3, 2.5, 16.9], [7.0, 1.4, 10.4]],
    [30.0, [5.0, 7.0, 19.0], [3, 12, 8]],
    [31.2, [0.5, 46, 16.0], [-1.0, 66, 6]],
    [32.6, [-2.0, 72.4, 11.0], [-2.0, 71.6, 4]],
    [35.0, [-2.0, 72.0, 9.4], [-2.0, 71.5, 4]],
  ];
  const posCurve = new THREE.CatmullRomCurve3(CK.map((k) => V3(...k[1])), false, 'centripetal');
  const lookCurve = new THREE.CatmullRomCurve3(CK.map((k) => V3(...k[2])), false, 'centripetal');
  // time -> curve parameter: piecewise-linear in key index smoothed by catmull-rom of times (monotone)
  const keyT = CK.map((k) => k[0]);
  function camU(t) {
    // smooth mapping using monotone cubic (Fritsch-Carlson) over (t_i, i)
    const n = keyT.length; const ys = keyT.map((_, i) => i);
    const d = []; const m = [];
    for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (keyT[i + 1] - keyT[i]));
    m[0] = d[0] * 0.5; m[n - 1] = d[n - 2] * 0.5;
    for (let i = 1; i < n - 1; i++) m[i] = (d[i - 1] + d[i]) / 2;
    let i = 0; while (i < n - 2 && t > keyT[i + 1]) i++;
    const h = keyT[i + 1] - keyT[i]; const s = clamp((t - keyT[i]) / h);
    const h00 = 2 * s ** 3 - 3 * s ** 2 + 1, h10 = s ** 3 - 2 * s ** 2 + s, h01 = -2 * s ** 3 + 3 * s ** 2, h11 = s ** 3 - s ** 2;
    return (h00 * ys[i] + h10 * h * m[i] + h01 * ys[i + 1] + h11 * h * m[i + 1]) / (n - 1);
  }

  function ghostPath(t) {
    let gx = ROCK.x, gz = ROCK.z + 0.4;
    let gy = lerp(-1.0, 0.6, easeOut(seg(t, 21.9, 23.0))) + Math.sin(t * 2.2) * 0.08;
    if (t > 24.2) { const k = smooth(seg(t, 24.2, 26.0)); gx = lerp(ROCK.x, 5.2, k); gz = lerp(ROCK.z + 0.4, POL_Z - 2.2, k); gy = lerp(gy, 0.9 + Math.sin(t * 2.2) * 0.08, k); }
    if (t > 28.9) { const k = smoother(seg(t, 28.9, 32.0)); gx = lerp(5.2, -2.0, k); gz = lerp(POL_Z - 2.2, 4.0, k); gy = lerp(0.9, 70.95, k) + Math.sin(t * 2.2) * 0.05 * (1 - k); }
    return [gx, gy, gz];
  }
  // ================= UPDATE =================
  function update(t) {
    puffIdx = 0; puffPool.forEach((p) => (p.visible = false));
    // camera
    const u = clamp(camU(t), 0, 1);
    posCurve.getPoint(u, camPos); lookCurve.getPoint(u, camLook);
    // explosion shake (gentle, decaying)
    const shk = t > 16.75 ? Math.exp(-(t - 16.75) * 3) * 0.25 : 0;
    camPos.x += noise1(t * 18) * shk; camPos.y += noise1(t * 21 + 5) * shk;
    if (t > 28.9 && t < 32.6) { const k = Math.sin(seg(t, 28.9, 32.6) * Math.PI) * 0.85; const gp = V3(...ghostPath(t)).add(V3(0, 1.0, 0)); camLook.lerp(gp, k); }
    cam.position.copy(camPos); cam.lookAt(camLook);
    // handheld micro drift
    cam.rotation.z += noise1(t * 0.7) * 0.004;

    // ---------- ZE ----------
    const zeP = {}; const zeF = {};
    let zeX = DIG.x, zeZ = DIG.z + 0.3, zeVisible = t < 16.8;
    shovel.visible = t < 3.3; wrench.visible = false; sledge.visible = false; heldRocket.visible = false;
    const B = { hands: null };
    if (t < 3.3) {
      // digging cycles (1.2s each) until 2.55 clunk
      const cyc = 1.25; const ct = (t + 0.4) % cyc / cyc; const clunk = t > 2.55;
      let lift, push;
      if (!clunk) { lift = ct < 0.35 ? smooth(ct / 0.35) : ct < 0.5 ? 1 - easeIn((ct - 0.35) / 0.15) : ct < 0.8 ? smooth((ct - 0.5) / 0.3) * 0.8 : 0.8 - smooth((ct - 0.8) / 0.2) * 0.8; push = ct > 0.5 && ct < 0.8 ? 1 : 0; }
      else { lift = 0.25 + Math.abs(wobble(t, 2.55, 9, 4)) * 0.6; }
      const vib = clunk ? wobble(t, 2.55, 14, 3) : 0;
      Object.assign(zeP, { lean: 0.12 + lift * 0.05 - vib * 0.05, hip: [0.0, 0.48 - lift * 0.03], hands: [[0.35, 0.75 + lift * 0.35], [0.6, 0.55 + lift * 0.45]], handRot: [0, -0.35 - lift * 0.25 + vib * 0.3], sq: 1 - (1 - lift) * 0.04 });
      shovel.position.set(0, 0, 0); shovel.rotation.z = 0;
      Object.assign(zeF, { lid: clunk ? 0 : 0.5, eyes: clunk ? 'wide' : 'dot', mouth: clunk ? 'teeth' : 'flat', pupilSize: 0.03 });
      zeP.root = [vib * 0.04, 0];
      // tossed dirt clods
      if (!clunk) {
        const cn = Math.floor((t + 0.4) / cyc); const ctt = ((t + 0.4) % cyc);
        clods.forEach((c, i) => { const k = i % 6; const lt = ctt - 0.75 * cyc - k * 0.02; c.visible = lt > 0 && cn >= 0; if (!c.visible) return; const p0 = V3(DIG.x + 0.8, 0.3, DIG.z); const v = V3(1.6 + hash(i + cn) * 0.6, 3 + hash(i * 2 + cn) * 1.5, -0.6); const y = p0.y + v.y * lt - 9.8 * lt * lt / 2; c.position.set(p0.x + v.x * lt, Math.max(0.6, y), p0.z + v.z * lt); c.lookAt(cam.position); });
      } else clods.forEach((c) => (c.visible = false));
    } else if (t < 5.4) {
      clods.forEach((c) => (c.visible = false));
      // pull crate up 3.3-4.3, open lid 4.4-4.9, stare 4.9-5.4
      const pull = smooth(seg(t, 3.4, 4.3));
      const bend = t < 4.4 ? 1 - pull * 0.6 : 0.2;
      Object.assign(zeP, { lean: 0.25 * bend, hip: [0.05, 0.5 - bend * 0.12], hands: [[0.45, 0.35 + pull * 0.5], [0.85, 0.35 + pull * 0.5]], kneeBend: [-1, 1] });
      Object.assign(zeF, { lid: 0.2, mouth: t < 4.3 ? 'teeth' : 'O', red: t < 4.3 ? 0.6 * Math.sin(pull * Math.PI) : 0, sweat: t > 3.6 && t < 4.4 });
      if (t > 4.4) { // open lid
        const o = smooth(seg(t, 4.4, 4.8));
        zeP.hands = [[0.5, 0.7 + o * 0.6], [0.9, 0.6 + o * 0.7]];
        if (t > 4.8) Object.assign(zeF, { eyes: 'wide', pupilSize: 0.06, mouth: 'grin', blush: 0.8, lid: 0 });
        zeP.lean = -0.05 * o;
      }
    } else if (t < 7.6) {
      // grab rocket (5.4-5.8) then wrench struggle (5.9-7.2), fail (7.2-7.6)
      heldRocket.visible = true;
      const grab = smooth(seg(t, 5.4, 5.8));
      const st = seg(t, 5.9, 7.2); const strain = t > 5.9 && t < 7.2;
      const shake = strain ? Math.sin(t * 60) * 0.015 * Math.min(1, (t - 5.9) * 3) : 0;
      Object.assign(zeP, { lean: lerp(0.15, -0.05, grab) + shake, hip: [0, 0.49], hands: [[lerp(0.6, -0.05, grab), lerp(0.9, 0.65, grab)], [lerp(0.9, 0.35, grab), lerp(0.9, 0.95, grab) + (strain ? Math.sin(st * 20) * 0.03 : 0)]] });
      if (strain) zeP.hands[1] = [0.32 + Math.sin(st * Math.PI * 3) * 0.12, 1.0];
      wrench.visible = t > 5.85 && t < 7.3;
      Object.assign(zeF, { eyes: 'dot', lid: strain ? 0.1 : 0.45, mouth: strain ? 'teeth' : 'flat', red: strain ? 0.4 + st * 0.6 : 0, sweat: strain ? (st * 3) % 1 : false, brow: strain ? 0.4 : 0 });
      if (t > 7.2) { const k = seg(t, 7.2, 7.6); zeP.lean = -0.12 * Math.sin(k * Math.PI); Object.assign(zeF, { lid: 0.45, mouth: 'flat', brow: -0.1, look: [0.6, 0] }); }
    } else if (t < 8.7) {
      // toss rocket to ground spot (7.6-8.0), then step to car (8.0-8.5)
      const k = seg(t, 7.6, 7.95);
      Object.assign(zeP, { lean: -0.1 + k * 0.15, hands: [[0.3, 0.6], [lerp(0.4, 0.75, easeOut(k)), lerp(0.95, 1.1, k)]] });
      Object.assign(zeF, { lid: 0.45, look: [0.8, 0] });
      const w = walk(t, 7.95, 8.7, 0, -2.2, 4); zeP.root = [w.rootX, w.bob]; zeP.feet = w.feet; zeP.hip = [0, 0.5];
    }
    // RPG on ground / in hand / tossed
    {
      let rp = ROCK.clone(), rr = new THREE.Euler(0, 0, Math.PI / 2);
      rocket.visible = t > 7.75 && t < 16.76;
      if (t >= 7.75 && t < 8.15) { const k = seg(t, 7.75, 8.15); const p0 = V3(DIG.x + 0.9, 1.4, DIG.z + 0.3); rp = p0.clone().lerp(ROCK, k); rp.y = lerp(1.4, 0.13, k) + Math.sin(k * Math.PI) * 1.2; rr.set(0, k * 2, Math.PI / 2 + k * 6); }
      else if (t >= 8.15) { rp.y = 0.13 + Math.abs(wobble(t, 8.15, 4, 7)) * 0.25; rr.set(0, Math.PI / 2, Math.PI / 2 + wobble(t, 8.15, 3, 5) * 0.3); }
      rocket.position.copy(rp); rocket.rotation.copy(rr);
      // squash when wheel passes
      rocket.scale.set(1, 1, 1);
    }
    // ---------- Ze's car ----------
    // drive: fwd 8.9-9.8 (ZC0 -> -3.4), reverse 10.0-10.9 (-> -9.0), fwd 11.1-12.0 (-> -4.5)
    let carX = ZC0;
    const legs = [[8.7, 9.9, ZC0, -3.4], [10.1, 11.0, -3.4, -9.0], [11.2, 12.0, -9.0, -4.5]];
    let dist = 0, prevX = ZC0;
    for (const [a, b, x0, x1] of legs) { const k = smoother(seg(t, a, b)); const x = lerp(x0, x1, k); if (t >= a) { dist += Math.abs(x - prevX) * Math.sign(x1 - x0) * Math.sign(x1 - x0); carX = x; prevX = x; } }
    // bump: wheels pass rocket x (ROCK.x) -> body bounce
    let bump = 0, pitch = 0;
    const wheelXs = [zeCar.L / 2 - 0.75, -zeCar.L / 2 + 0.7];
    for (const wx of wheelXs) { const dx = carX + wx - ROCK.x; bump += Math.max(0, 1 - Math.abs(dx) / 0.35) * 0.18; pitch += Math.max(0, 1 - Math.abs(dx) / 0.35) * 0.05 * Math.sign(wx); }
    // braking pitch inertia
    const brake = wobble(t, 9.9, 2.2, 4) * 0.035 + wobble(t, 11.0, 2.2, 4) * -0.035 + wobble(t, 12.0, 2.2, 4) * 0.035;
    zeCar.cargo.visible = t > 26.0;
    if (t < 16.76) {
      zeCar.group.position.set(carX, 0, ZCZ); zeCar.group.rotation.set(0, 0, 0);
      zeCar.body.position.y = bump; zeCar.body.rotation.z = -pitch - brake;
      zeCar.setDistance(carX - ZC0); zeCar.setChar(0); zeCar.hatch.rotation.z = 0;
    }
    // rocket squash under wheel
    for (const wx of wheelXs) { const dx = carX + wx - ROCK.x; const k = Math.max(0, 1 - Math.abs(dx) / 0.3); if (k > 0 && t > 8.5 && t < 12.2) { rocket.scale.set(1 - k * 0.2, 1 + k * 0.35, 1 - k * 0.2); rocket.position.y = 0.13 - k * 0.04; } }

    if (t >= 8.7 && t < 12.6) {
      // Ze inside the car (driver, near side)
      zeX = carX + 0.05; zeZ = ZCZ + 0.15;
      zeP.hip = [0, 0.75]; zeP.feet = [[-0.13, 0.3], [0.13, 0.3]];
      const steer = Math.sin(t * 3) * 0.05;
      zeP.hands = [[-0.2 + steer, 1.05], [0.45 + steer, 1.1]]; zeP.lean = 0;
      Object.assign(zeF, { lid: 0.45, look: [t > 10.1 && t < 11.0 ? -0.9 : 0.5, 0] });
      if (t > 9.75 && t < 10.0 || t > 10.85 && t < 11.1) zeF.lid = 0.2;
      // exit 12.0-12.6: rise up & step out to the front (toward camera)
      if (t >= 12.0) { const k = smooth(seg(t, 12.0, 12.6)); zeZ = lerp(ZCZ + 0.15, ZCZ + 1.25, k); zeP.hip = [0, lerp(0.75, 0.5, k)]; zeP.feet = [[-0.13, lerp(0.3, 0, k)], [0.13, lerp(0.3, 0, k)]]; zeP.hands = [[-0.4, 0.6], [0.4, 0.6]]; zeP.root = [0, Math.sin(k * Math.PI) * 0.1]; }
    }
    // car door (simple: hide cabin side? no) -- driver visible through window frame
    if (t >= 12.6 && t < 16.8) {
      zeZ = ZCZ + 1.25; zeX = -4.45;
      // walk to the left of the rocket (target x = ROCK.x - 0.75)
      const tx = ROCK.x - 0.75 - zeX;
      const w = walk(t, 12.6, 13.5, 0, tx, 4); zeP.root = [w.rootX, w.bob]; zeP.feet = w.feet; zeP.hip = [0, 0.5];
      zeP.hands = [[w.rootX - 0.42, 0.6 + w.bob], [w.rootX + 0.42, 0.6 + w.bob]];
      Object.assign(zeF, { lid: 0.45, look: [-0.6, 0] });
      zePlaceYaw = 0.0;
      if (t >= 13.5) {
        const rx = w.rootX;
        // look at rocket, scratch head 13.6-14.3
        const sc = t > 13.65 && t < 14.4; const scr = Math.sin(t * 28) * 0.04;
        zeP.hands = [[rx - 0.42, 0.6], sc ? [rx + 0.18 + scr, 1.55] : [rx + 0.42, 0.6]];
        zeP.headTilt = sc ? -0.15 : 0; zeP.lean = sc ? 0.05 : 0;
        Object.assign(zeF, { lid: 0.45, look: [0.7, -0.4], pupil: [0.5, -0.5], brow: sc ? -0.15 : 0, mouth: sc ? 'wavy' : 'flat' });
        // grab sledge 14.4-14.9 (leaning at left on barrel)
        if (t >= 14.4) {
          const g = smooth(seg(t, 14.4, 14.85));
          zeP.hands = [[rx - 0.42 - g * 0.25, 0.6 + g * 0.1], [rx + 0.3, 0.6]];
          zeF.look = [-0.6, 0];
          if (t >= 14.85) {
            sledge.visible = true;
            // raise 15.0-15.9 (anticipation), hold & look at camera 15.9-16.55, swing 16.55-16.75
            const up = easeOut(seg(t, 14.9, 15.8)); const sw = easeIn(seg(t, 16.52, 16.74));
            const ang = lerp(lerp(0.6, Math.PI * 0.98, up), Math.PI * 0.22, sw); // hammer direction angle (0 = hanging down)
            const hx = rx + lerp(-0.1, 0.2, up) + sw * 0.25, hy = lerp(0.75, 1.75, up) - sw * 0.75;
            zeP.hands = [[hx - 0.02, hy - 0.04], [hx + 0.02, hy + 0.04]];
            zeP.handRot = [0, ang];
            zeP.lean = lerp(0, -0.18, up) + sw * 0.4; zeP.hip = [0, 0.5 + up * 0.05 - sw * 0.08];
            zeP.feet = [[rx - 0.15, up * 0.05 * (1 - sw)], [rx + 0.15, up * 0.05 * (1 - sw)]];
            zeP.footRot = [up * 0.2 * (1 - sw), -up * 0.2 * (1 - sw)];
            Object.assign(zeF, { lid: 0.45, look: [0.3, 0.4], pupil: [0.4, 0.6], mouth: 'flat' });
            if (t > 15.9 && t < 16.52) Object.assign(zeF, { look: [0, 0], pupil: [0, 0], lid: 0.55 });
            if (t >= 16.52) Object.assign(zeF, { lid: 0, eyes: 'dot', mouth: 'teeth', brow: 0.5, look: [0.6, -0.4] });
            // sledge in world: attach via hand world matrix
            ze.group.updateMatrixWorld(true);
            sledge.position.set(0, 0, 0); sledge.rotation.set(0, 0, 0);
            ze.hands[1].updateMatrixWorld(true);
            sledge.matrixAutoUpdate = false; sledge.matrix.copy(ze.hands[1].matrixWorld); sledge.matrixWorldNeedsUpdate = true;
          }
        }
      }
    }
    // shovel/ wrench / held rocket attach (world from hands, after pose)
    placeChar(ze, zeX, zeZ, (t >= 8.7 && t < 12.6) ? 0 : (t >= 12.6 ? 0.0 : null));
    ze.group.visible = zeVisible;
    ze.apply(t, zeP, zeF);
    ze.group.updateMatrixWorld(true);
    if (heldRocket.visible) { const hm = ze.hands[1].matrixWorld; heldRocket.matrixAutoUpdate = false; heldRocket.matrix.copy(hm).multiply(new THREE.Matrix4().makeTranslation(0.0, -0.45, 0.05)); }
    if (wrench.visible) { const hm = ze.hands[1].matrixWorld; wrench.matrixAutoUpdate = false; const st = seg(t, 5.9, 7.2); wrench.matrix.copy(hm).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2 + Math.sin(st * Math.PI * 3) * 0.4)).multiply(new THREE.Matrix4().makeTranslation(0, 0.05, 0.06)); }
    if (t > 7.2 && t < 7.9) { wrench.visible = true; wrench.matrixAutoUpdate = true; const k = t - 7.2; wrench.position.set(DIG.x + 0.5 + k * 1.5, Math.max(0.08, 1.4 + 3 * k - 9.8 * k * k / 2), DIG.z + 0.4); wrench.rotation.set(0, 0, k * 15); }
    else if (t >= 7.9) { wrench.visible = true; wrench.matrixAutoUpdate = true; wrench.position.set(DIG.x + 0.5 + 0.7 * 1.5, 0.08, DIG.z + 0.4); wrench.rotation.set(-Math.PI / 2, 0, 0.8); if (t > 16.8) wrench.visible = false; }
    if (!sledge.visible) { sledge.matrixAutoUpdate = true; sledge.visible = t < 14.85; sledge.position.set(ROCK.x - 1.55, 1.05, ZCZ + 0.95); sledge.rotation.set(0, 0, 0.25); }

    // crate
    {
      const pull = smooth(seg(t, 3.4, 4.3));
      crate.group.position.set(CRATE_POS.x, lerp(-0.45, 0, pull) + Math.sin(pull * Math.PI) * 0.12, CRATE_POS.z);
      crate.group.visible = t > 2.4;
      crate.lid.rotation.x = -smooth(seg(t, 4.45, 4.85)) * 1.9 + wobble(t, 4.85, 3, 6) * 0.15;
      crate.rockets.children[4].visible = t < 5.5;
    }
    // sparkles over crate
    sparkles.forEach((s, i) => { const lt = t - 4.8 - i * 0.07; s.visible = lt > 0 && lt < 0.9 && t < 5.7; if (!s.visible) return; s.position.set(CRATE_POS.x + (hash(i) - 0.5) * 1.0, 0.7 + lt * 1.2 + hash(i * 3) * 0.3, CRATE_POS.z + 0.4); s.scale.setScalar(Math.sin(lt / 0.9 * Math.PI) * 1.3); s.rotation.z = lt * 4; s.lookAt(cam.position); });
    hole.visible = true;

    // ---------- customer ----------
    {
      const cx = ROCK.x - 2.4, cz = ZCZ - 1.2;
      let cP = { hands: [[-0.35, 0.6], [0.3, 0.95]], lean: 0 }, cF = {};
      const sip = (t % 4.5) > 3.6 && t < 14.6;
      if (sip) { cP.hands[1] = [0.12, 1.2]; cF = { eyes: 'happy', mouth: 'o' }; }
      let x = 0;
      if (t > 14.9) { // notice
        cF = { eyes: 'wide', mouth: 'O', pupilSize: 0.03, look: [0.6, 0], blush: 0 };
        if (t > 15.0 && t < 15.25) cP.hands[1] = [0.12, 1.2]; // spit
      }
      if (t > 15.35) { // zip away left
        const k = easeIn(seg(t, 15.55, 16.0)); x = -k * 7; cP.lean = 0.25 * (t > 15.45 ? 1 : 0);
        const run = (t - 15.35) * 30; cP.feet = [[-0.13 + Math.sin(run) * 0.2, Math.max(0, Math.cos(run)) * 0.15], [0.13 - Math.sin(run) * 0.2, Math.max(0, -Math.cos(run)) * 0.15]];
        cP.hands = [[-0.5, 1.2], [0.5, 1.25]]; cF.mouth = 'O';
        if (t < 15.55) { cP.lean = -0.1; cP.root = [0.1 * seg(t, 15.35, 15.55), 0.05]; cP.feet = [[-0.13, 0], [0.13, 0]]; } // anticipation
      }
      cust.group.visible = t > 8.3 && t < 16.1;
      placeChar(cust, cx + x, cz, 0.0); cust.apply(t, cP, cF);
      cup.visible = t < 15.3;
    }
    // coffee spit droplets
    // (draft: reuse clods as brown drops)
    if (t > 15.0 && t < 15.6) { clods.forEach((c, i) => { if (i > 10) { c.visible = false; return; } const lt = t - 15.02 - i * 0.012; c.visible = lt > 0; const p0 = V3(ROCK.x - 2.4 + 0.05, 1.18, ZCZ - 1.1); c.position.set(p0.x + lt * 3 + hash(i) * 0.1, p0.y + lt * (1 + hash(i * 3)) - 5 * lt * lt, p0.z); c.scale.setScalar(0.4); c.lookAt(cam.position); }); }
    else if (t > 7) clods.forEach((c) => (c.visible = false));

    // ---------- EXPLOSION ----------
    const TX = 16.75;
    const ex = t - TX;
    flash.material.opacity = ex > 0 ? Math.max(0, 1 - ex / 0.25) * (ex < 0.05 ? 1 : 0.9) : 0;
    expl.visible = ex > 0 && ex < 6.5;
    if (expl.visible) {
      exBalls.forEach((g, i) => {
        const ud = g.userData; const k = easeOut(clamp(ex / ud.d));
        const R = ud.r * (0.3 + 2.2 * k) * (1 + ex * 0.2);
        const rise = ex * (0.6 + ud.r * 0.4);
        g.position.set(ROCK.x + 1 + ud.dir.x * k * 4.5, 0.8 + ud.dir.y * k * 4 + rise, ROCK.z - 2.5 + ud.dir.z * k * 3);
        const fade = clamp((ex - 1.7) / 1.9);
        g.scale.setScalar(Math.max(0.001, R * (1 - fade * 0.9)));
        const inner = i % 3 === 0; const e2 = ex - (inner ? 0.35 : 0) - hash(i) * 0.2;
        const col = new THREE.Color(0xffffdd).lerp(new THREE.Color(inner ? 0xffd23a : 0xff9a1f), clamp(e2 / 0.35)).lerp(new THREE.Color(inner ? 0xff8a1a : 0xe0441a), clamp((e2 - 0.4) / 0.6)).lerp(new THREE.Color(inner ? 0x6a5c52 : 0x4d4540), clamp((e2 - 0.9) / 0.9));
        if (inner) g.position.z += 1.2;
        ud.m.material.color.copy(col);
      });
      stem.forEach((g, i) => { const k = easeOut(clamp((ex - 0.2) / 1.6)); const fade = clamp((ex - 3.4) / 2.5); g.position.set(ROCK.x + 1.5, 1 + i * 1.6 * k + ex * 0.8, ROCK.z - 2); g.scale.setScalar(Math.max(0.001, (1.6 + (i % 3) * 0.3) * k * (1 - fade))); g.userData.m.material.color.set(0x6d6560); });
      // mushroom top
    }
    shock.material.opacity = ex > 0 && ex < 1 ? (1 - ex) * 0.8 : 0; shock.scale.setScalar(1 + ex * 25);
    fireLight.intensity = ex > 0 ? (ex < 1.5 ? 400 * (1 - ex / 1.5) + 60 : 60 + Math.sin(t * 13) * 15) : 0;
    // swap to ruins under the cloud
    const ruined = ex > 0.45; shop.visible = !ruined; ruins.visible = ruined;
    props.visible = !ruined; hole.visible = !ruined; pile.visible = !ruined; crate.group.visible = crate.group.visible && !ruined;
    // customer cars
    custCars.forEach((car, i) => {
      const s = CC_START[i], e = CC_END[i];
      const delay = 0.05 + i * 0.07; const dur = i < 4 ? 2.6 + i * 0.25 : 0.8;
      const k = clamp((ex - delay) / dur);
      if (ex <= delay) { car.group.position.copy(s.p); car.group.rotation.set(0, s.ry, 0); car.setChar(0); car.body.position.y = 0; return; }
      const pos = s.p.clone().lerp(e.p, smooth(k));
      const h = i < 4 ? 10 + i * 2 : 0.8; pos.y = lerp(s.p.y, e.p.y, k) + Math.sin(k * Math.PI) * h;
      if (k >= 1) pos.y = e.p.y + Math.abs(wobble(ex, delay + dur, 2, 6)) * 0.3;
      car.group.position.copy(pos);
      const spin = i < 4 ? (1 - smooth(k)) * (i % 2 ? 6.28 : -6.28) : 0;
      car.group.rotation.set(lerp(0, e.r[0], smooth(k)) + spin, lerp(s.ry, e.r[1], smooth(k)), lerp(0, e.r[2], smooth(k)) + spin * 0.3);
      car.setChar(clamp(ex / 0.6));
      car.setDistance(ex * 20 * (1 - k));
    });
    // Ze's car flies to the street, lands upright facing -x
    if (ex > 0) {
      const s = V3(-4.5, 0, ZCZ), e = V3(4.4, 0, POL_Z - 1.0);
      const k = clamp((ex - 0.05) / 3.9);
      const pos = s.clone().lerp(e, smooth(k)); pos.y = Math.sin(k * Math.PI) * 16;
      if (k >= 1) pos.y = Math.abs(wobble(ex, 3.95, 2.2, 5)) * 0.35;
      zeCar.group.position.copy(pos);
      const spin = (1 - smoother(k)) * Math.PI * 4;
      zeCar.group.rotation.set(spin * 0.5, lerp(0, Math.PI, smoother(k)), spin);
      zeCar.body.position.y = 0; zeCar.body.rotation.z = k >= 1 ? wobble(ex, 3.95, 1.6, 4) * 0.05 : 0;
      zeCar.setChar(clamp(ex / 0.6) * 0.85);
      // hatch opened by cop 26.2-26.7, closed slowly 27.8-28.8
      zeCar.hatch.rotation.z = -(smooth(seg(t, 26.2, 26.65)) - smoother(seg(t, 27.9, 28.9))) * 1.35;
    }
    // debris
    debris.forEach((m, i) => {
      m.visible = ex > 0;
      if (!m.visible) return;
      const ud = m.userData; const lt = ex; const g = 9.8;
      const p0 = V3(ROCK.x + 2 + (hash(i) - 0.5) * 6, 1, ROCK.z - 3);
      // time of landing
      const tl = (ud.v.y + Math.sqrt(ud.v.y * ud.v.y + 2 * g * 1)) / g;
      const tt = Math.min(lt, tl);
      m.position.set(p0.x + ud.v.x * tt, Math.max(0.1, p0.y + ud.v.y * tt - g * tt * tt / 2), p0.z + ud.v.z * tt);
      m.rotation.set(ud.spin.x * tt, ud.spin.y * tt, ud.spin.z * tt);
      if (lt >= tl) m.rotation.x = Math.round(m.rotation.x / Math.PI) * Math.PI + (i % 4 === 0 ? Math.PI / 2 : 0);
      if (m.material.color && i % 4 === 1) m.material.color.lerp(new THREE.Color(0x221c18), 0.0);
    });
    // flames + smoke
    flames.forEach((f, i) => {
      f.visible = ex > 1.6;
      if (!f.visible) return;
      const grow = easeOutBack(clamp((ex - 1.6 - hash(i) * 0.8) / 0.5));
      const fl = 1 + Math.sin(t * 17 + i * 3) * 0.08 + noise1(t * 9 + i * 7) * 0.08;
      f.scale.set(f.userData.s * grow * (2 - fl), f.userData.s * grow * fl, 1);
      f.lookAt(cam.position.x, f.position.y, cam.position.z);
    });
    smokes.forEach((s, i) => {
      const per = 3.5; const lt = ((t - 18.2 + hash(i) * per) % per + per) % per; const on = ex > 1.6;
      s.visible = on; if (!on) return;
      const src = flameSpots[i % flameSpots.length];
      s.position.set(src[0] + lt * 0.6 + noise1(i + lt) * 0.4, src[1] + 1 + lt * 2.2, src[2] - 0.2);
      s.scale.setScalar(Math.max(0.001, (0.8 + lt * 0.9) * Math.sin(lt / per * Math.PI) * clamp((ex - 1.6) / 0.6))); s.lookAt(cam.position);
    });
    // falling cap: 21.0 -> lands 22.4 at crater
    {
      capG.visible = t > 20.8 && t < 29.5;
      const k = seg(t, 20.8, 22.4);
      capG.position.set(ROCK.x + Math.sin(k * Math.PI * 3) * 0.5 * (1 - k), lerp(6.5, 0.12, k), ROCK.z + 0.2);
      capG.rotation.set(0, 0, Math.sin(k * Math.PI * 3) * 0.6 * (1 - k));
      if (t > 22.4) capG.position.y = 0.12;
      capG.lookAt(cam.position.x, capG.position.y, cam.position.z);
      capG.scale.setScalar(1);
    }

    // ---------- GHOST ----------
    {
      ghost.group.visible = t > 21.9;
      let [gx, gy, gz] = ghostPath(t);
      const gP = { hands: [[-0.42, 0.6], [0.42, 0.6]], lean: Math.sin(t * 1.7) * 0.05 };
      const gF = { lid: 0.45 };
      ghost.halo.visible = t > 22.6; ghost.halo.scale.setScalar(easeOutBack(seg(t, 22.6, 22.9)));
      if (t > 22.0 && t < 23.4) { gF.look = [Math.sin((t - 22) * 3) * 0.8, 0]; }
      if (t > 23.3 && t < 24.2) { const s = Math.sin(seg(t, 23.3, 24.0) * Math.PI); gP.hands = [[-0.55, 0.75 + s * 0.35], [0.55, 0.75 + s * 0.35]]; gP.headTilt = s * 0.12; gF.mouth = 'flat'; gF.brow = -0.2 * s; }
      // during police scene: hovering near, watching
      if (t > 24.2) gF.look = [0.7, -0.2];
      // rise to heaven 29.0 -> 32.2
      if (t > 28.9) {
        gP.hands = [[-0.55, 0.95], [0.55, 0.95]];
        if (t > 32.0) {
          // trophy catch 32.6-33.1, raise 33.2
          const c = smooth(seg(t, 32.4, 32.9)); const r = easeOutBack(seg(t, 33.1, 33.5));
          gP.hands = [[lerp(-0.42, -0.24, c) - r * 0.06, lerp(0.6, 0.9, c) + r * 0.95], [lerp(0.42, 0.24, c) + r * 0.06, lerp(0.6, 0.9, c) + r * 0.95]];
          gF.look = [0, 0]; gF.lid = t > 33.2 ? 0 : 0.45; gF.eyes = t > 33.3 ? 'happy' : 'dot'; gF.mouth = t > 33.3 ? 'grin' : 'flat'; gF.blush = t > 33.3 ? 0.8 : 0;
        }
      }
      placeChar(ghost, gx, gz); ghost.group.position.y = gy;
      ghost.apply(t, gP, gF);
    }
    // trophy
    {
      const tk = smooth(seg(t, 31.4, 32.7));
      trophy.visible = t > 31.0;
      ghost.group.updateMatrixWorld(true);
      if (t < 32.9) { trophy.position.set(-2.0, lerp(80, 72.2, tk), 4.0); trophy.rotation.y = t * 2.5; }
      else { const hm = ghost.hands[0].matrixWorld; const p = V3(0, 0, 0).applyMatrix4(hm); const q = V3(0, 0, 0).applyMatrix4(ghost.hands[1].matrixWorld); trophy.position.copy(p.add(q).multiplyScalar(0.5)).add(V3(0, 0.0, 0.18)); trophy.rotation.y = Math.sin(t * 2) * 0.3; }
      trophy.scale.setScalar(1.1);
      trophyGlow.position.copy(trophy.position).add(V3(0, 0.4, -0.1)); trophyGlow.scale.setScalar(2.2 + Math.sin(t * 5) * 0.2); trophyGlow.material.opacity = t > 31.2 ? 0.55 : 0;
      heaven.userData.beam.material.opacity = 0.18 + Math.sin(t * 2) * 0.03;
    }
    confetti.forEach((c, i) => { const lt = t - 33.15 - hash(i) * 0.2; c.visible = lt > 0; if (!c.visible) return; const a = hash(i * 3) * Math.PI * 2; const v = 3 + hash(i * 7) * 3; c.position.set(-2 + Math.cos(a) * v * Math.min(lt, 0.4) + Math.sin(lt * 3 + i) * 0.2, 72.6 + v * 1.2 * Math.min(lt, 0.4) - Math.max(0, lt - 0.4) * 0.8, 4 + Math.sin(a) * v * 0.4 * Math.min(lt, 0.4)); c.rotation.set(lt * 5 + i, lt * 7, i); });

    // ---------- POLICE ----------
    {
      // arrive from +x: 22.8 -> 24.6 decelerate to POL_STOP
      const k = easeOut(seg(t, 22.6, 24.6));
      const px = lerp(26, POL_STOP, k);
      police.group.position.set(px, 0, POL_Z); police.group.rotation.y = Math.PI;
      police.setDistance(-(px - 26));
      police.body.rotation.z = -wobble(t, 24.6, 1.8, 4) * 0.05;
      police.group.visible = t > 22.5;
      const on = Math.floor(t * 5) % 2;
      police.lightR.material.emissiveIntensity = on ? 3 : 0.3; police.lightB.material.emissiveIntensity = on ? 0.3 : 3;
      police.pl.color.set(on ? 0xff2020 : 0x2040ff); police.pl.intensity = t > 22.5 ? 25 : 0;
    }
    // ---------- COP ----------
    {
      cop.group.visible = t > 24.7 && t < 31;
      const doorX = POL_STOP - 0.1; const z = POL_Z + 1.15 - smooth(seg(t, 25.7, 26.1)) * 0.7;
      let cP = { hands: [[-0.42, 0.6], [0.42, 0.6]] }, cF = {};
      let x = 0;
      // step out 24.7-25.1 (rise from car side)
      const out = smooth(seg(t, 24.7, 25.1));
      const trunkX = 4.4 + zeCar.L / 2 + 0.55; // rear of Ze's car (facing -x => rear at +x)
      const w = walk(t, 25.2, 26.1, 0, trunkX - doorX, 4);
      x = w.rootX; cP.feet = w.feet; cP.root = [x, w.bob + (1 - out) * -0.6];
      cP.hands = [[x - 0.42, 0.6 + w.bob], [x + 0.42, 0.6 + w.bob]];
      cF.look = [-0.6, 0];
      if (t > 26.1) {
        // open hatch: reach up 26.15-26.65
        const o = smooth(seg(t, 26.1, 26.6)); const cl = smoother(seg(t, 27.9, 28.9));
        const reach = o * (1 - cl);
        cP.hands = [[x - 0.42 + reach * 0.1, 0.6], [x - 0.3 - reach * 0.05, 0.9 + reach * 0.75 * (1 - cl) + cl * 0.4 * (1 - seg(t, 28.9, 29.2))]];
        if (t > 26.7) { // shocked
          Object.assign(cF, { eyes: 'wide', pupilSize: 0.025, mouth: 'wavy', brow: -0.35, browY: 0.04, sweat: ((t - 26.7) * 1.4) % 1, look: [-0.5, -0.2] });
          cP.lean = 0.08 * Math.sin(seg(t, 26.7, 27.0) * Math.PI);
          cP.root = [x + (t < 27.0 ? -0.02 * Math.sin(t * 50) : 0), 0];
          if (t > 27.2 && t < 27.9) { cF.look = [0.2, 0]; cF.pupil = [0.3, 0]; } // glance at camera
        }
        if (t > 27.9) { Object.assign(cF, { eyes: 'wide', pupilSize: 0.03, mouth: 'teeth', brow: -0.3 }); }
        if (t > 29.0) { // tiptoe back
          const w2 = walk(t, 29.0, 30.4, x, x + 1.0, 4); cP.feet = w2.feet.map((f) => [f[0] + (w2.rootX - x) * 0, f[1]]); cP.root = [w2.rootX, w2.bob + 0.04]; cP.feet = w2.feet; cP.hands = [[w2.rootX - 0.35, 1.0], [w2.rootX + 0.35, 1.0]]; cP.lean = -0.05; cP.footRot = [0.4, -0.4];
        }
      }
      placeChar(cop, doorX, z, 0.0); cop.apply(t, cP, cF);
    }
    // sun / fog evolve
    scene.fog.density = 0.0065 + (ex > 0 && ex < 8 ? 0.004 * Math.sin(clamp(ex / 8) * Math.PI) : 0);
    scene.fog.color.set(t > 30 ? 0xffe6c8 : 0xf1b98c); if (t > 31.5) scene.fog.density = 0.0015;
  }

  let zePlaceYaw = 0;
  return {
    render(t) { update(t); renderer.render(scene, cam); },
  };
}
