import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, rng, hash, noise1, std, canvasTex, outlined, starShape, ellipseShape, Anim } from './lib.js';
import { Char, propShovel, propSledge, propWrench, propCup } from './char.js';
import { makeTextures, texMat, makeSky, makeCloud, makeBackground, makePalm, makeBush, makeBanana, makeGrassField, makeCar, makeRocket, makeCrate, makeFlame, makeTireStack, makeBarrel, makeBlobShadow } from './world.js';
import { makePost } from './post.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const DURATION = 63.5;

// ---------------- key positions ----------------
const ZE_DIG = [-11.3, 4.55];
const HOLE = V3(-10.55, 0, 4.35);
const ROCK = V3(-12.4, 0, 6.77);
const CAR0 = -14.5, CARZ = 6.0;
const ROCK_STAND = [-12.0, 7.6];
const DOOR0 = [CAR0 - 0.25, 7.3];
const CAR_END = -9.0;
const DOOR1 = [CAR_END - 0.25, 7.3];
const HAMMER_STAND = [-11.7, 7.65];
const SLEDGE_STAND = [-12.75, 7.7];
const SLEDGE_POS = V3(-13.05, 0, 7.9);
const BENCH = V3(-13.75, 0, 8.95);
const ZCAR_LAND = V3(3.0, 0, 12.3);
const POL_STOP = 8.6, POL_Z = 13.2;
const COP_OUT = [8.35, 14.45];
const COP_TRUNK = [5.65, 13.05];
const HEAVEN = V3(0, 90, 0);
const TB = 37.82; // boom time

export async function init(renderer, W, H, Q) {
  const scene = new THREE.Scene();
  const T = makeTextures();
  scene.fog = new THREE.FogExp2(0xf0b48c, 0.0058);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 2500);
  scene.add(cam);
  const sky = makeSky(); scene.add(sky);

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xc4d6ff, 0x8a6a4a, 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffc48a, 3.4);
  sun.position.set(-30, 19, 9); sun.target.position.set(-4, 0, 4);
  sun.castShadow = true; const SM = Q === 'final' ? 4096 : 2048; sun.shadow.mapSize.set(SM, SM);
  const sc = sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 100;
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.035; sun.shadow.radius = 5; sun.shadow.blurSamples = 16;
  scene.add(sun); scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0x9ab8ff, 0.5); fill.position.set(20, 10, 30); scene.add(fill);
  const fireLight = new THREE.PointLight(0xff7a2a, 0, 70, 1.4); fireLight.position.set(-8, 5, 6); scene.add(fireLight);
  const glowLight = new THREE.PointLight(0xffd070, 0, 6, 2); scene.add(glowLight);
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene(); envScene.add(makeSky());
  scene.environment = pm.fromScene(envScene, 0.04).texture; scene.environmentIntensity = 0.55;

  // ---------- ground ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), texMat(T.grass, { bump: 0.6 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const plane = (w, d, mat, x, z, y = 0.01) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m; };
  const rp = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
  plane(22, 11.7, texMat(rp(T.concrete, 5, 3), { bump: 0.8 }), 5, 3.85, 0.02);
  plane(16, 11.7, texMat(rp(T.dirt, 4, 3), { bump: 1.2 }), -14, 3.85, 0.025);
  plane(300, 6, texMat(rp(T.asphalt, 40, 1), { bump: 0.6, rough: 0.85 }), 0, 13, 0.015);
  const curbM = texMat(rp(T.concrete, 30, 0.2), { bump: 0.5, color: 0xd8d0c4 });
  for (const z of [9.85, 16.15]) { const c = new THREE.Mesh(new THREE.BoxGeometry(300, 0.2, 0.3), curbM); c.position.set(0, 0.1, z); c.receiveShadow = true; c.castShadow = true; scene.add(c); }
  plane(300, 3.2, texMat(rp(T.concrete, 60, 1), { bump: 0.6, color: 0xd9d0c2 }), 0, 17.9, 0.05);
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.05, metalness: 0.6 })); puddle.rotation.x = -Math.PI / 2; puddle.scale.set(1.6, 0.8, 1); puddle.position.set(-4.5, 0.03, 12.2); puddle.receiveShadow = true; scene.add(puddle);
  scene.add(makeGrassField(T, [-60, -60, 60, 9.7], 9000, 5, [[-22, -2.2, 16, 9.9], [-6, -10.5, 10, -1.8]]));
  scene.add(makeGrassField(T, [-22, -2, -6, 4.2], 500, 6, [], 0xc8c090, 0.75)); scene.add(makeGrassField(T, [-22, 4.2, -16.5, 9.6], 120, 8, [], 0xc8c090, 0.7));
  scene.add(makeGrassField(T, [-60, 16.3, 60, 30], 1500, 7, [[-60, 16.3, 60, 19.5]]));

  // ---------- background ----------
  scene.add(makeBackground(T));
  [[-80, 75, -260, 4], [40, 95, -300, 5], [150, 70, -240, 3.5], [-190, 90, -280, 4.5], [0, 125, -380, 6], [260, 110, -330, 5]].forEach(([x, y, z, s], i) => { const c = makeCloud(i + 3, s); c.position.set(x, y, z); scene.add(c); });

  // ---------- the auto shop ----------
  const shop = new THREE.Group(); scene.add(shop);
  const ruins = new THREE.Group(); ruins.visible = false; scene.add(ruins);
  const wallM = texMat(T.plaster('#e9c46a', 51), { bump: 1.2 });
  const wallM2 = texMat(T.plaster('#6cb7a8', 52), { bump: 1.2 });
  const charM = texMat(T.plaster('#4a403a', 53), { bump: 2, color: 0x6a5a50 });
  const box = (w, h, d, m, x, y, z, parent = shop, cast = true) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = cast; b.receiveShadow = true; parent.add(b); return b; };
  const SZ = -2, H5 = 5;
  box(14, H5, 0.3, wallM, 2, H5 / 2, -10);
  box(0.3, H5, 8, wallM, -5, H5 / 2, -6); box(0.3, H5, 8, wallM, 9, H5 / 2, -6);
  box(1.2, H5, 0.3, wallM, -4.4, H5 / 2, SZ); box(2.4, H5, 0.3, wallM, 1.0, H5 / 2, SZ); box(3.2, H5, 0.3, wallM, 7.4, H5 / 2, SZ);
  box(3.6, 1.6, 0.3, wallM, -2.0, 4.2, SZ); box(3.6, 1.6, 0.3, wallM, 4.0, 4.2, SZ);
  box(14.4, 0.3, 8.4, std(0x8e8a84, 0.9), 2, H5 + 0.15, -6);
  box(14.6, 0.5, 0.25, wallM2, 2, H5 + 0.45, SZ + 0.05);
  box(14.05, 0.35, 0.05, std(0x2f7fb5, 0.6), 2, 3.55, SZ + 0.17, shop, false);
  const rollM = texMat(T.rollup, { metal: 0.4, rough: 0.6 });
  box(3.7, 0.5, 0.4, rollM, -2.0, 3.25, SZ - 0.15); box(3.7, 0.5, 0.4, rollM, 4.0, 3.25, SZ - 0.15);
  box(13.4, 0.02, 7.6, texMat(rp(T.concrete, 2, 2), { color: 0x8a847c }), 2, 0.03, -6, shop, false);
  box(13, 2.4, 0.05, std(0xffffff, 0.8, 0, { map: T.peg }), 2, 2.0, -9.8, shop, false);
  box(4, 0.1, 0.8, texMat(T.wood), -1.5, 1.0, -9.2); box(0.9, 1.1, 0.5, std(0xc0392b, 0.4, 0.3), 3.2, 0.55, -9.3); box(0.9, 1.6, 0.5, std(0x2c3e50, 0.4, 0.3), 6.8, 0.8, -9.3);
  for (const x of [2.6, 5.4]) box(0.25, 3.0, 0.25, std(0x2f6fb0, 0.5, 0.3), x, 1.5, -5);
  const lampL = new THREE.PointLight(0xffd8a0, 8, 12, 1.5); lampL.position.set(-2, 4, -5); shop.add(lampL);
  const lampR = new THREE.PointLight(0xffd8a0, 8, 12, 1.5); lampR.position.set(4, 4, -5); shop.add(lampR);
  for (const x of [-2, 4]) box(1.4, 0.08, 0.25, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d0, emissiveIntensity: 2 }), x, 4.6, -5, shop, false);
  for (let i = 0; i < 5; i++) { const t = makeTireStack(3, 30 + i); t.position.set(-4.2 + i * 0.72, 0, -9.2); t.scale.setScalar(0.9); shop.add(t); }
  const signT = canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#1f4e79'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f4d35e'; g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#111'; g.beginPath(); g.arc(200, 128, 80, 0, 7); g.fill(); g.fillStyle = '#ddd'; g.beginPath(); g.arc(200, 128, 38, 0, 7); g.fill();
    g.save(); g.translate(512, 128); g.rotate(-0.7); g.fillStyle = '#f4d35e'; g.fillRect(-120, -18, 240, 36); g.beginPath(); g.arc(130, 0, 46, 0, 7); g.fill(); g.fillStyle = '#1f4e79'; g.fillRect(120, -16, 60, 32); g.restore();
    g.fillStyle = '#e76f51'; g.beginPath(); g.moveTo(700, 170); g.lineTo(720, 120); g.lineTo(780, 90); g.lineTo(880, 90); g.lineTo(930, 125); g.lineTo(960, 135); g.lineTo(960, 170); g.closePath(); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(750, 172, 24, 0, 7); g.arc(910, 172, 24, 0, 7); g.fill();
    const r = rng(3); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.15})`; g.fillRect(r() * w, r() * h, 3, 3); }
  });
  box(7, 1.6, 0.15, std(0xffffff, 0.6, 0, { map: signT, emissive: 0xffffff, emissiveMap: signT, emissiveIntensity: 0.15 }), 2, H5 + 1.6, SZ + 0.1);
  for (const x of [-0.5, 4.5]) box(0.12, 1.2, 0.12, std(0x555555, 0.5, 0.6), x, H5 + 0.6, SZ + 0.05);
  const awn = canvasTex(256, 64, (g, w, h) => { for (let x = 0; x < w; x += 32) { g.fillStyle = (x / 32) % 2 ? '#f6f1e7' : '#d1495b'; g.fillRect(x, 0, 32, h); } }); awn.repeat.set(4, 1);
  const awning = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.4), std(0xffffff, 0.9, 0, { map: awn, side: THREE.DoubleSide })); awning.position.set(7.4, 3.6, SZ + 0.7); awning.rotation.x = -1.0; awning.castShadow = true; shop.add(awning);
  box(0.9, 0.55, 0.45, std(0xe8e8e2, 0.5), 7.6, 2.4, SZ + 0.38); for (let i = 0; i < 6; i++) box(0.75, 0.02, 0.02, std(0x777777, 0.5), 7.6, 2.2 + i * 0.07, SZ + 0.61, shop, false);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, 0, 0.9), std(0xdddddd, 0.4, 0.3, { side: THREE.DoubleSide })); dish.position.set(-3.5, 5.8, -3); dish.rotation.x = -1.0; dish.castShadow = true; shop.add(dish);
  [['#e63946', '#f1faee'], ['#2a9d8f', '#e9c46a']].forEach(([a, b], i) => { const pt = canvasTex(128, 180, (g, w, h) => { g.fillStyle = b; g.fillRect(0, 0, w, h); g.fillStyle = a; g.beginPath(); g.arc(64, 70, 40, 0, 7); g.fill(); g.fillRect(14, 130, 100, 14); g.fillRect(24, 152, 80, 8); }); box(0.6, 0.85, 0.02, std(0xffffff, 0.8, 0, { map: pt }), -0.6 + i * 3.2, 1.9, SZ + 0.17, shop, false); });
  { const pt = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#f4f1de'; g.fillRect(0, 0, w, h); g.fillStyle = '#e07a5f'; g.fillRect(10, 10, 110, 108); g.fillStyle = '#3d405b'; g.fillRect(130, 20, 110, 14); g.fillRect(130, 50, 90, 10); g.fillRect(130, 74, 100, 10); }); box(1.6, 0.8, 0.02, std(0xffffff, 0.8, 0, { map: pt }), 1.0, 2.0, SZ + 0.17, shop, false); }
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 5, 10), std(0x8a8a8a, 0.4, 0.7)); pipe.position.set(8.7, 2.5, SZ + 0.25); shop.add(pipe);
  // neighbor houses
  const houseCols = ['#f2a65a', '#90be6d', '#f9c74f', '#e5989b', '#43aa8b', '#c9ada7'];
  const addHouse = (x, z, w, h, d, ci, brick = false) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
    const m = brick ? texMat(rp(T.brick, w / 2.5, h / 2.5), { bump: 2 }) : texMat(T.plaster(houseCols[ci % 6], 60 + ci), { bump: 1.2 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.y = h / 2; b.castShadow = true; b.receiveShadow = true; g.add(b);
    const wm = std(0x7c90a8, 0.1, 0.6); const fr = std(0xf2efe6, 0.8);
    for (let fy = 1.6; fy < h - 0.8; fy += 2.7) for (let fx = -w / 2 + 1.2; fx < w / 2 - 0.8; fx += 2.1) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.25, 0.08), fr); f.position.set(fx, fy, d / 2 + 0.02); g.add(f);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.05, 0.04), wm); gl.position.set(fx, fy, d / 2 + 0.04); g.add(gl);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.22), fr); sill.position.set(fx, fy - 0.66, d / 2 + 0.1); g.add(sill);
      if (hash(fx * 7 + fy + ci) > 0.6) { const sh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.2, 0.04), std(['#2a6fb5', '#2e8b57', '#b03a2e'][ci % 3], 0.7)); sh.position.set(fx - 0.72, fy, d / 2 + 0.05); g.add(sh); }
      if (hash(fx + fy * 3 + ci) > 0.75) { const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.2, 10), std(0xb5532e)); pot.position.set(fx + 0.3, fy - 0.52, d / 2 + 0.12); g.add(pot); const pl = makeBush(fx * 10 + fy, 0.35, 0x4f8a2e); pl.position.set(fx + 0.3, fy - 0.45, d / 2 + 0.12); g.add(pl); }
    }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.9, 20), std(0x2a6fb5, 0.5)); tank.position.set(w / 4, h + 0.45, 0); tank.castShadow = true; g.add(tank);
    const par = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.3, d + 0.2), std(0xe8e2d4, 0.9)); par.position.y = h + 0.1; g.add(par);
    const acu = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.4), std(0xeeeeea, 0.5)); acu.position.set(-w / 4, h * 0.55, d / 2 + 0.22); acu.castShadow = true; g.add(acu);
    return g;
  };
  addHouse(15, -7, 8, 7.5, 8, 0); addHouse(-24, -9, 9, 6.5, 7, 1, true); addHouse(26, -9, 7, 9, 7, 2); addHouse(-34, -10, 8, 8, 8, 3);
  addHouse(-21, -34, 7, 7, 6, 4, true); addHouse(6, -22, 9, 11, 6, 5); addHouse(-28, -24, 8, 11, 6, 2); addHouse(24, -25, 8, 13, 7, 3, true); addHouse(-4, -30, 8, 14, 7, 1);
  [[-21, -3, 1, 8.5], [12, 0.5, 2, 7.5], [-8.5, -6, 3, 10], [20, 6, 4, 8], [-29, 4, 5, 8.5], [33, -3, 6, 9.5], [-25, 11.5, 7, 7], [-3, 19.5, 8, 8]].forEach(([x, z, s, h]) => { const p = makePalm(s, h, T); p.position.set(x, 0, z); scene.add(p); });
  [[-19.5, 0.5, 1.1], [-6.4, -1.3, 0.9], [10.5, -1.4, 1], [14.5, 8.5, 1.2], [-23, 9, 1]].forEach(([x, z, s], i) => { const b = makeBanana(50 + i, s); b.position.set(x, 0, z); scene.add(b); });
  [[-18, 0.5], [10.5, -1.6], [-17, 5.5], [13, 5.8], [-21, 6], [-6.8, 9.2]].forEach(([x, z], i) => { const b = makeBush(i + 10, 0.9 + hash(i) * 0.5); b.position.set(x, 0, z); scene.add(b); });
  const poleM = texMat(rp(T.wood, 0.3, 3), { color: 0x9a8a70 });
  const poleXs = [-34, -18, -2, 14, 30];
  poleXs.forEach((x) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 9, 10), poleM); p.position.set(x, 4.5, 16.6); p.castShadow = true; scene.add(p); const cb = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 0.15), poleM); cb.position.set(x, 8.4, 16.6); scene.add(cb); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.7, 12), std(0x6a6f75, 0.5, 0.5)); tr.position.set(x + 0.4, 7.4, 16.6); scene.add(tr); const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.15), std(0x444444, 0.5, 0.5)); lamp.position.set(x - 0.6, 6.8, 16.2); scene.add(lamp); });
  const wireM = new THREE.LineBasicMaterial({ color: 0x1a1a1a });
  for (let i = 0; i < poleXs.length - 1; i++) for (const dz of [-0.9, 0, 0.9]) { const a = V3(poleXs[i], 8.5, 16.6 + dz), b = V3(poleXs[i + 1], 8.5, 16.6 + dz); const pts = []; for (let k = 0; k <= 24; k++) { const u = k / 24; pts.push(a.clone().lerp(b, u).add(V3(0, -Math.sin(u * Math.PI) * 0.9, 0))); } scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireM)); }
  { const pts = []; for (let k = 0; k <= 20; k++) { const u = k / 20; pts.push(V3(-2, 8.3, 16.6).lerp(V3(-3.6, 5.6, -2), u).add(V3(0, -Math.sin(u * Math.PI) * 0.7, 0))); } scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireM)); }

  // ---------- lot props (destroyed by blast) ----------
  const props = new THREE.Group(); scene.add(props);
  const addTo = (o, x, z, p = props, ry = 0) => { o.position.set(x, 0, z); o.rotation.y = ry; p.add(o); return o; };
  addTo(makeTireStack(4, 1), -4.7, -1.2); addTo(makeTireStack(3, 2), -4.0, -1.0); addTo(makeTireStack(5, 3), 8.6, -1.2);
  addTo(makeBarrel(0x2b59c3), -7.6, -0.8); addTo(makeBarrel(0xc0392b), -7.0, -1.1); addTo(makeBarrel(0x27ae60), 6.8, -1.3);
  box(0.9, 1.1, 0.5, std(0xc0392b, 0.4, 0.3), 1.0, 0.55, -1.4, props);
  for (const [x, z] of [[-1.8, 9.2], [10.5, 9.0]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 16), std(0xff6b1a, 0.6)); c.position.set(x, 0.3, z); c.castShadow = true; props.add(c); }
  const bench = new THREE.Group(); bench.position.copy(BENCH); scene.add(bench);
  { const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.44, 20), std(0xe0a020, 0.55)); bk.position.y = 0.22; bk.castShadow = true; bk.receiveShadow = true; bench.add(bk); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.02, 8, 24), std(0xc08010, 0.5)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.01; bench.add(rim); }
  const hulk = makeCar(0x9a5a35, { L: 3.7 }); hulk.group.position.set(-19.5, 0.25, 2.0); hulk.group.rotation.y = 0.5; hulk.setChar(0.35); hulk.wheels.forEach((w) => (w.visible = false)); scene.add(hulk.group);
  for (const [x, z] of [[-1.2, -0.6], [1.2, -0.6], [-1.2, 0.6], [1.2, 0.6]]) { const blk = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, 0.25), std(0x9a9a92, 1)); blk.position.set(x, -0.1, z); hulk.group.add(blk); }
  const corrM = texMat(rp(T.corrugated, 2, 1), { bump: 2, metal: 0.3, rough: 0.7 });
  for (let i = 0; i < 9; i++) { const sh = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.8 + hash(i) * 0.4, 0.04), corrM); sh.position.set(-21.5 + i * 1.65, 0.9, -1.85 + hash(i * 3) * 0.08); sh.rotation.z = (hash(i * 7) - 0.5) * 0.05; sh.castShadow = true; sh.receiveShadow = true; scene.add(sh); }
  { const pa = V3(-20, 2.2, -1.5), pb = V3(-14.5, 2.2, -1.5); for (const p of [pa, pb]) { const po = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 8), std(0x777777, 0.5, 0.6)); po.position.set(p.x, 1.15, p.z); scene.add(po); }
    const pts = []; for (let k = 0; k <= 20; k++) { const u = k / 20; pts.push(pa.clone().lerp(pb, u).add(V3(0, -Math.sin(u * Math.PI) * 0.25, 0))); } scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireM));
    const cols = [0xe63946, 0xffffff, 0x457b9d, 0xf4a261, 0x2a9d8f, 0xffd166];
    for (let i = 0; i < 6; i++) { const u = 0.1 + i * 0.15; const p = pa.clone().lerp(pb, u); p.y -= Math.sin(u * Math.PI) * 0.25; const cl = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.7 + hash(i) * 0.3), std(cols[i], 0.9, 0, { side: THREE.DoubleSide })); cl.position.set(p.x, p.y - 0.4, p.z); cl.castShadow = true; scene.add(cl); } }
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.3, 16, 1, true), std(0x3a86ff, 0.5, 0, { side: THREE.DoubleSide })); bucket.position.set(-9.0, 0.15, 9.3); bucket.castShadow = true; props.add(bucket);
  addTo(makeTireStack(2, 9), -16.5, 0.4, scene); addTo(makeBarrel(0x8e6b3a, 1), -17.6, 0.9, scene);
  
  for (let i = 0; i < 12; i++) { const s = 0.1 + hash(i) * 0.15; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), std(0x8d847a, 1)); st.position.set(-20 + hash(i * 3) * 6, s * 0.5, -1 + hash(i * 5) * 9); st.castShadow = true; scene.add(st); }
  for (let i = 0; i < 8; i++) { const sc2 = new THREE.Mesh(new THREE.BoxGeometry(0.5 + hash(i) * 0.6, 0.06, 0.3 + hash(i + 1) * 0.4), texMat(T.metal, { metal: 0.5, rough: 0.6 })); sc2.position.set(-17.5 + hash(i * 2) * 1.2, 0.05 + i * 0.05, -0.6 + hash(i * 4) * 1); sc2.rotation.set(hash(i) * 0.3, hash(i * 9) * 3, hash(i * 5) * 0.3); sc2.castShadow = true; scene.add(sc2); }

  // ---------- dig site ----------
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.72, 28), std(0x2e1c10, 1)); hole.rotation.x = -Math.PI / 2; hole.position.set(HOLE.x, 0.035, HOLE.z); hole.scale.y = 0.62; scene.add(hole);
  const holeRim = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.09, 8, 28), texMat(T.dirt)); holeRim.rotation.x = -Math.PI / 2; holeRim.scale.set(1, 0.62, 0.6); holeRim.position.set(HOLE.x, 0.04, HOLE.z); scene.add(holeRim);
  const pile = new THREE.Mesh(new THREE.SphereGeometry(0.9, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), texMat(T.dirt, { bump: 3 })); pile.position.set(-9.25, 0, 3.75); pile.scale.set(1, 0.55, 0.75); pile.castShadow = true; pile.receiveShadow = true; scene.add(pile);
  const crate = makeCrate(T); scene.add(crate.group);

  // ---------- cars ----------
  const zeCar = makeCar(0x6aa3c8); scene.add(zeCar.group);
  for (let i = 0; i < 14; i++) { const r = makeRocket(T, 0.8); r.rotation.z = Math.PI / 2; r.position.set(-0.05 + (i % 2) * 0.14, -0.03 + Math.floor(i / 7) * 0.19, -0.6 + (i % 7) * 0.2); zeCar.cargo.add(r); }
  zeCar.cargo.position.x += 0.3;
  const custCols = [0xd1495b, 0xf4f1de, 0x3d405b, 0xf2cc8f, 0x81b29a, 0xe07a5f];
  const custCars = custCols.map((c, i) => { const car = makeCar(c, { L: 3.9 + hash(i) * 0.3 }); scene.add(car.group); return car; });
  const CC_START = [
    { p: V3(-1.8, 0, 0.6), ry: Math.PI / 2 }, { p: V3(1.0, 0, 0.8), ry: Math.PI / 2 }, { p: V3(3.8, 0, 0.5), ry: Math.PI / 2 },
    { p: V3(6.6, 0, 0.9), ry: Math.PI / 2 + 0.15 }, { p: V3(-2.0, 0, -5.5), ry: -Math.PI / 2 }, { p: V3(4.0, 1.2, -5.0), ry: -Math.PI / 2 },
  ];
  const CC_END = [
    { p: V3(-1.2, 1.62, 1.6), r: [Math.PI, 0.4, 0] }, { p: V3(2.4, 0.86, 2.8), r: [Math.PI / 2, -0.3, 0] }, { p: V3(5.8, 0, 1.6), r: [0, 1.2, 0.0] },
    { p: V3(9.4, 1.62, 3.4), r: [Math.PI, 2.0, 0] }, { p: V3(-2.6, 0, -4.8), r: [0, -1.2, 0.08] }, { p: V3(4.4, 0, -4.4), r: [0, -1.9, -0.06] },
  ];
  const police = makeCar(0xf4f4f4, { L: 4.2, doorSide: -1 }); scene.add(police.group);
  {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.02, 0.16, 1.72), std(0x1d3fa8, 0.4, 0.2)); stripe.position.y = 0.7; police.body.add(stripe);
    const bar = new THREE.Group(); bar.position.set(-0.2, 1.6, 0); police.body.add(bar);
    bar.add(new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.08, 1.3, 2, 0.03), std(0x222222, 0.5)));
    police.lightR = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.16, 0.55, 2, 0.05), new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff0000, emissiveIntensity: 1 })); police.lightR.position.set(0, 0.1, -0.3); bar.add(police.lightR);
    police.lightB = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.16, 0.55, 2, 0.05), new THREE.MeshStandardMaterial({ color: 0x2040ff, emissive: 0x0030ff, emissiveIntensity: 1 })); police.lightB.position.set(0, 0.1, 0.3); bar.add(police.lightB);
    police.pl = new THREE.PointLight(0xff2020, 0, 16, 1.5); police.pl.position.set(0, 0.6, 0); bar.add(police.pl);
  }
  const rocket = makeRocket(T, 1.0); scene.add(rocket);

  // ---------- characters ----------
  const ze = new Char({ shirt: 0x1fa085, style: 'shirt', hat: 'cap', lid: 0.45, seed: 1 });
  const cust = new Char({ shirt: 0x2353c9, style: 'hoodie', hat: 'hair', eyes: 'happy', mouth: 'smile', blush: 1, seed: 2 });
  const cop = new Char({ shirt: 0xf2b12a, style: 'shirt', hat: 'ranger', brow: 0.45, mouth: 'teeth', seed: 3 });
  const ghost = new Char({ shirt: 0x1fa085, style: 'shirt', hat: 'cap', lid: 0.45, seed: 4, ghost: true });
  const chars = [ze, cust, cop, ghost];
  chars.forEach((c) => scene.add(c.group));
  const shadows = chars.map(() => { const s = makeBlobShadow(T); scene.add(s); return s; });
  const shovel = propShovel(); ze.hands[1].add(shovel);
  const shovelWorld = propShovel(); scene.add(shovelWorld);
  const wrench = propWrench(); ze.hands[1].add(wrench);
  const wrenchWorld = propWrench(); scene.add(wrenchWorld);
  const sledgeHand = propSledge(); ze.hands[1].add(sledgeHand);
  const sledgeWorld = propSledge(); scene.add(sledgeWorld);
  const cup = propCup(); cust.hands[1].add(cup);
  const heldRocket = makeRocket(T, 1.0); scene.add(heldRocket);
  const capChar = new Char({ shirt: 0x1fa085, style: 'shirt', hat: 'cap', seed: 9 });
  const fallingCap = capChar.hat; capChar.head.remove(fallingCap); const capG = new THREE.Group(); capG.add(fallingCap); fallingCap.position.set(0, -0.3, 0); scene.add(capG);

  // ---------- FX ----------
  const puffPool = Array.from({ length: 60 }, () => { const o = outlined(ellipseShape(0.5, 0.5), 0xf3ece0, 0.05); scene.add(o); o.visible = false; return o; });
  const clods = Array.from({ length: 16 }, (_, i) => { const o = outlined(ellipseShape(0.06 + hash(i) * 0.05, 0.05 + hash(i + 7) * 0.04), 0x6b4529, 0.025); scene.add(o); return o; });
  const drops = Array.from({ length: 12 }, () => { const o = outlined(ellipseShape(0.035, 0.045), 0x7a4a24, 0.015); scene.add(o); return o; });
  const sparkles = Array.from({ length: 14 }, () => { const s = outlined(starShape(0.08, 0.03, 4), 0xfff4a0, 0.02); scene.add(s); s.visible = false; return s; });
  const crateGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xffd36a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(crateGlow);
  const expl = new THREE.Group(); scene.add(expl);
  const exBalls = Array.from({ length: 30 }, (_, i) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), new THREE.MeshLambertMaterial({ color: 0xffcc33, emissive: 0x000000 }));
    const o = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.BackSide })); o.scale.setScalar(1.05);
    g.add(m); g.add(o); expl.add(g);
    const a = hash(i * 3.1) * Math.PI * 2, e = hash(i * 5.7) * 1.2;
    g.userData = { dir: V3(Math.cos(a) * Math.cos(e), Math.sin(e) * 0.6 + 0.25, Math.sin(a) * Math.cos(e) * 0.6), r: 0.5 + hash(i * 9.3) * 0.75, d: 0.9 + hash(i * 2.2) * 0.8, m, inner: i % 3 === 0 };
    return g;
  });
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), new THREE.MeshBasicMaterial({ color: 0xfff1c0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); shock.rotation.x = -Math.PI / 2; shock.position.set(ROCK.x, 0.1, ROCK.z); scene.add(shock);
  const tireM = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.9 });
  const debris = Array.from({ length: 26 }, (_, i) => {
    let m;
    if (i % 4 === 0) m = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.13, 8, 16), tireM);
    else if (i % 4 === 1) m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.06), std(custCols[i % 6], 0.5, 0.3));
    else if (i % 4 === 2) m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.08), std(0x999999, 0.3, 0.8));
    else m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.15), wallM);
    m.castShadow = true; scene.add(m);
    const a = hash(i * 7.7) * Math.PI * 2;
    m.userData = { v: V3(Math.cos(a) * (3 + hash(i) * 6) + 2, 9 + hash(i * 3) * 9, Math.sin(a) * (2 + hash(i * 2) * 4)), spin: V3(hash(i) * 8, hash(i + 1) * 8, hash(i + 2) * 8), p0: V3(ROCK.x + 3 + (hash(i) - 0.5) * 8, 1, ROCK.z - 3) };
    return m;
  });
  const flameSpots = [[-4, 0, -2.2, 1.4], [-1.5, 1.7, 1.2, 1.0], [1.5, 0, -2.4, 1.6], [2.4, 1.6, 2.6, 0.8], [5.4, 1.3, 1.7, 0.9], [7.6, 0, -2.3, 1.3], [9.0, 1.7, 3.4, 0.9], [-2.6, 1.4, -4.6, 1.1], [4.4, 1.4, -4.2, 1.0], [0, 0, -3, 1.3], [-12.0, 0, 6.6, 1.0], [6.5, 3.0, -2.6, 1.0], [-9.5, 0, 8.0, 0.7], [-13.8, 0, 8.2, 0.8], [-7.6, 0, 9.3, 0.6]];
  const flames = flameSpots.map(([x, y, z, s], i) => { const f = makeFlame(i); f.position.set(x, y, z); f.scale.setScalar(s); f.userData.s = s; f.visible = false; scene.add(f); return f; });
  const smokes = Array.from({ length: 16 }, () => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0x6a625c, transparent: true, opacity: 0, depthWrite: false })); scene.add(o); return o; });
  {
    const rw = (w, h, d, x, y, z, rz = 0) => { const b = box(w, h, d, charM, x, y, z, ruins); b.rotation.z = rz; return b; };
    rw(14, 2.2, 0.3, 2, 1.1, -10); rw(3, 3.4, 0.3, -2, 1.7, -10); rw(0.3, 2.6, 8, -5, 1.3, -6); rw(0.3, 1.6, 6, 9, 0.8, -7);
    rw(1.2, 3.0, 0.3, -4.4, 1.5, -2); rw(2.4, 1.3, 0.3, 1.0, 0.65, -2); rw(3.2, 2.4, 0.3, 7.4, 1.2, -2);
    const roofPiece = rw(7, 0.3, 4, 0, 1.3, -6, 0.25); roofPiece.rotation.x = 0.1; rw(5, 0.3, 4, 6, 0.9, -7, -0.2);
    for (let i = 0; i < 70; i++) { const s = 0.2 + hash(i) * 0.5; const b = box(s, s * 0.7, s, i % 3 ? charM : std(0x6a5a4a, 1), -6 + hash(i * 3) * 16, s * 0.35, -9 + hash(i * 5) * 12, ruins); b.rotation.set(hash(i) * 3, hash(i + 1) * 3, 0); }
    const crater = new THREE.Mesh(new THREE.CircleGeometry(2.6, 40), new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(10,6,4,0.95)'); gr.addColorStop(0.45, 'rgba(25,15,8,0.85)'); gr.addColorStop(1, 'rgba(30,20,10,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }), transparent: true, depthWrite: false })); crater.rotation.x = -Math.PI / 2; crater.position.set(ROCK.x, 0.045, ROCK.z); ruins.add(crater);
    const scorchT = canvasTex(256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.6, 'rgba(10,5,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); });
    const scorch = new THREE.Mesh(new THREE.PlaneGeometry(26, 20), new THREE.MeshBasicMaterial({ map: scorchT, transparent: true, depthWrite: false })); scorch.rotation.x = -Math.PI / 2; scorch.position.set(ROCK.x + 6, 0.04, ROCK.z - 3); ruins.add(scorch);
  }

  // ---------- heaven ----------
  const cloudLayer = new THREE.Group(); scene.add(cloudLayer);
  for (let i = 0; i < 16; i++) { const c = makeCloud(200 + i, 2.4, 0xffffff, 0xfff4ea, 0.4); c.position.set(-34 + hash(i) * 60, 42 + hash(i * 2) * 6, -24 + hash(i * 3) * 34); if (Math.abs(c.position.x - 2) < 10 && c.position.z > -2) c.position.x += (c.position.x > 2 ? 1 : -1) * 11; cloudLayer.add(c); }
  const heaven = new THREE.Group(); heaven.position.copy(HEAVEN); scene.add(heaven);
  const heavenCloudMat = new THREE.MeshStandardMaterial({ color: 0xf4eee8, roughness: 1, emissive: 0xffe6d0, emissiveIntensity: 0.12 });
  for (let i = 0; i < 46; i++) { const r = 0.9 + hash(i) * 2.0; const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 3), heavenCloudMat); const a = hash(i * 3) * Math.PI * 2, d = 1.6 + Math.sqrt(hash(i * 5)) * 11; m.position.set(Math.cos(a) * d, -r * 0.6, Math.min(0.6 - r, Math.sin(a) * d * 0.7 - 3)); heaven.add(m); }
  for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55 + hash(i + 40) * 0.3, 3), heavenCloudMat); m.position.set((i - 3) * 0.42, -0.15 + hash(i) * 0.15, -0.25 + hash(i * 2) * 0.2); heaven.add(m); }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 30, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff1b8, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); beam.position.set(0, 16.7, 0.3); heaven.add(beam);
  const rainCloud = makeCloud(777, 0.24, 0xa4aab8, 0x404858, 0.5); heaven.add(rainCloud);
  const rain = Array.from({ length: 40 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.16), new THREE.MeshBasicMaterial({ color: 0x9fc4ff, transparent: true, opacity: 0.8 })); heaven.add(m); return m; });
  const trophy = new THREE.Group(); scene.add(trophy);
  {
    const gold = new THREE.MeshStandardMaterial({ color: 0xf0c040, metalness: 0.85, roughness: 0.28, emissive: 0x6a4a08, emissiveIntensity: 0.6, envMapIntensity: 1.5 });
    const pts = [[0, 0], [0.22, 0], [0.22, 0.06], [0.12, 0.1], [0.05, 0.2], [0.04, 0.32], [0.08, 0.36], [0.2, 0.45], [0.24, 0.62], [0.24, 0.7], [0.2, 0.7], [0.18, 0.62], [0.0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y));
    trophy.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 40), gold));
    for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 10, 24, Math.PI * 1.2), gold); h.position.set(s * 0.25, 0.55, 0); h.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2 + Math.PI * 0.2; trophy.add(h); }
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.3), new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.4 })); base.position.y = -0.05; trophy.add(base);
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(0.12, 0.055), { depth: 0.04, bevelEnabled: false }), gold); star.position.set(0, 0.82, -0.02); trophy.add(star);
  }
  const trophyGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xffe08a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(trophyGlow);
  // ---------- atmosphere ----------
  const shafts = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6 + hash(i) * 2, 22), new THREE.MeshBasicMaterial({ map: T.shaft, color: 0xffc890, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.set(-20 + i * 4.5, 8, -3 + hash(i * 3) * 6); m.rotation.z = -0.95; m.rotation.y = 0.3; scene.add(m); shafts.push(m);
  }
  const moteGeo = new THREE.BufferGeometry(); const MN = 900; const mp = new Float32Array(MN * 3); const r0 = rng(5);
  for (let i = 0; i < MN; i++) { mp[i * 3] = -20 + r0() * 34; mp[i * 3 + 1] = r0() * 5; mp[i * 3 + 2] = 3 + r0() * 12; }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ map: T.glow, size: 0.05, color: 0xffe0b0, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(motes);
  const birds = Array.from({ length: 5 }, () => { const g = new THREE.Group(); for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.12).translate(s * 0.25, 0, 0), new THREE.MeshBasicMaterial({ color: 0x222222, side: THREE.DoubleSide })); g.add(w); g.userData[s] = w; } scene.add(g); return g; });

  const post = Q === 'nopost' ? null : makePost(renderer, scene, cam, W, H, Q);

  // =====================================================================
  //                             CAR MOTION
  // =====================================================================
  const legs = [[21.4, 22.9, CAR0, -8.0], [23.6, 25.0, -8.0, -15.0], [25.6, 26.9, -15.0, CAR_END]];
  function carX(t) { let x = CAR0; for (const [a, b, x0, x1] of legs) if (t >= a) x = lerp(x0, x1, smoother(seg(t, a, b))); return x; }
  const WHEEL_X = [zeCar.L / 2 - 0.75, -zeCar.L / 2 + 0.7];

  // =====================================================================
  //                          CHARACTER TIMELINES
  // =====================================================================
  const STAND = { root: [0, 0], hip: [0, 0.5], lean: 0, headTilt: 0, hands: [[-0.42, 0.6], [0.42, 0.6]], handRot: [0, 0], sq: 1, footRot: [0, 0], rot: 0, kneeBend: [-1, 1], elbowBend: [-1, 1], stance: 0.12 };
  // ---- ZE ----
  const Z = new Anim();
  Z.hold(0, ZE_DIG);
  Z.P(0, { ...STAND });
  Z.F(0, { eyes: 'dot', mouth: 'flat', lid: 0.5, look: [0.4, -0.2], pupil: [0.4, -0.4], brow: 0, browY: 0, red: 0, blush: 0, sweat: false, pupilSize: 0.05 });
  Z.P(3.6, { lean: 0.12, hip: [0, 0.47] });
  Z.F(3.6, { eyes: 'wide', mouth: 'teeth', lid: 0, pupilSize: 0.03, look: [0, 0.1], pupil: [0, 0] });
  Z.F(4.15, { eyes: 'dot', mouth: 'flat', lid: 0.15, look: [0.5, -0.5], pupil: [0.5, -0.7], brow: -0.2 });
  Z.P(4.2, { lean: 0.2, headTilt: -0.12 });
  Z.P(4.75, { lean: 0.05, headTilt: 0, hands: [[-0.42, 0.6], [0.42, 0.6]] });
  Z.F(4.75, { look: [0, 0], pupil: [0, 0], lid: 0.45, brow: 0 });
  Z.P(5.0, { hip: [0, 0.5], lean: 0.05, hands: [[-0.42, 0.6], [0.42, 0.6]] });
  Z.P(5.6, { hip: [0.08, 0.3], lean: 0.32, hands: [[0.42, 0.12], [0.95, 0.12]] });
  Z.F(5.6, { look: [0.6, -0.6], pupil: [0.5, -0.6], lid: 0.2 });
  Z.F(5.8, { mouth: 'teeth', red: 0.2, brow: 0.4 });
  Z.P(6.9, { hip: [0.04, 0.45], lean: 0.05, hands: [[0.42, 0.62], [0.95, 0.62]] });
  Z.F(6.9, { red: 0.8, sweat: true });
  Z.P(7.25, { hip: [0.04, 0.4], lean: 0.18, hands: [[0.42, 0.38], [0.95, 0.38]] });
  Z.F(7.3, { red: 0, mouth: 'flat', sweat: false, brow: 0 });
  Z.P(7.6, { hip: [0, 0.5], lean: -0.04, hands: [[-0.42, 0.6], [0.12, 1.45]] });
  Z.P(7.85, { hands: [[-0.42, 0.6], [-0.08, 1.42]] });
  Z.P(8.1, { lean: 0, hands: [[-0.42, 0.6], [0.6, 0.75]] });
  Z.P(8.6, { lean: -0.06, hands: [[-0.42, 0.6], [0.7, 1.25]] });
  Z.F(8.65, { eyes: 'wide', mouth: 'grin', pupilSize: 0.065, lid: 0, blush: 0.9, look: [0.5, -0.3], pupil: [0.5, -0.4] });
  Z.P(8.85, { lean: 0.04, hands: [[-0.1, 0.85], [0.1, 0.85]], headTilt: 0.05 });
  Z.P(9.7, { hands: [[-0.1, 0.85], [0.1, 0.85]] });
  Z.P(10.15, { hip: [0.05, 0.38], lean: 0.3, hands: [[0.55, 0.42], [0.9, 0.42]] });
  Z.F(10.1, { eyes: 'dot', lid: 0.25, mouth: 'smile', blush: 0.4, pupilSize: 0.05 });
  Z.P(10.6, { hip: [0, 0.5], lean: 0, hands: [[-0.15, 0.82], [0.25, 0.82]], headTilt: 0 });
  Z.P(11.0, { hands: [[-0.25, 0.72], [0.3, 0.85]] });
  Z.F(11.2, { eyes: 'dot', lid: 0.1, mouth: 'teeth', brow: 0.45, look: [0.2, 0.3], pupil: [0.3, 0.5], blush: 0 });
  Z.F(12.95, { eyes: 'wide', mouth: 'O', red: 0, sweat: false, brow: -0.2, pupilSize: 0.03, look: [0, 0], pupil: [0, 0] });
  Z.walk(13.0, 13.4, [ZE_DIG[0] - 0.35, ZE_DIG[1]], 1, { lift: 0.1 });
  Z.walk(13.45, 13.85, ZE_DIG, 1, { lift: 0.08 });
  Z.F(13.9, { eyes: 'dot', mouth: 'flat', lid: 0.55, brow: 0.3, look: [0.4, -0.2], pupil: [0.4, -0.2], pupilSize: 0.05 });
  Z.F(14.35, { look: [-0.8, 0], pupil: [-0.8, 0], lid: 0.45, brow: 0 });
  Z.F(14.7, { brow: -0.35, browY: 0.03, mouth: 'smile', lid: 0.3 });
  Z.P(14.9, { lean: 0, hands: [[-0.25, 0.75], [0.3, 0.8]], hip: [0, 0.5] });
  Z.walk(14.9, 16.5, ROCK_STAND, 5);
  Z.F(15.0, { look: [-0.5, -0.3], pupil: [-0.5, -0.4], browY: 0, brow: 0, mouth: 'flat' });
  Z.P(16.5, { hip: [0, 0.5], lean: 0, hands: [[-0.25, 0.75], [0.3, 0.8]] });
  Z.P(16.95, { hip: [-0.05, 0.3], lean: -0.3, hands: [[-0.45, 0.2], [-0.05, 0.25]] });
  Z.P(17.15, { hip: [-0.05, 0.3], lean: -0.3, hands: [[-0.55, 0.3], [-0.05, 0.25]] });
  Z.P(17.5, { hip: [0, 0.5], lean: 0, hands: [[-0.42, 0.6], [0.42, 0.6]] });
  Z.F(17.45, { look: [-0.7, 0], pupil: [-0.7, 0], mouth: 'smile' });
  Z.walk(17.6, 19.4, DOOR0, 5);
  Z.F(19.4, { look: [-0.4, 0.1], pupil: [-0.4, 0.1], mouth: 'flat' });
  Z.P(19.4, { hands: [[-0.42, 0.6], [0.42, 0.6]] });
  Z.P(19.75, { hands: [[-0.55, 0.75], [0.42, 0.6]], lean: -0.05 });
  const seatPos = (carXv) => [carXv - 0.2, CARZ + 0.25];
  Z.glide(19.9, 20.5, seatPos(CAR0));
  Z.P(19.9, { hip: [0, 0.5], lean: 0 });
  Z.P(20.5, { hip: [0, 0.78], hands: [[-0.15, 1.05], [0.42, 1.05]], lean: 0 });
  Z.fn(20.5, 27.4, (t) => seatPos(carX(t)));
  Z.F(21.0, { look: [0.6, 0], pupil: [0.6, 0], lid: 0.45 });
  Z.F(23.1, { look: [-0.8, 0.1], pupil: [-0.8, 0], lid: 0.25 });
  Z.F(23.6, { look: [-0.9, 0], pupil: [-0.9, 0], lid: 0.45 });
  Z.F(25.2, { look: [-0.7, 0], pupil: [-0.7, 0], lid: 0.2, brow: 0.2 });
  Z.F(25.6, { look: [0.6, 0], pupil: [0.6, 0], lid: 0.45, brow: 0 });
  Z.P(27.3, { hip: [0, 0.78], hands: [[-0.15, 1.05], [0.42, 1.05]] });
  Z.glide(27.45, 28.05, DOOR1);
  Z.P(28.05, { hip: [0, 0.5], hands: [[-0.42, 0.6], [0.42, 0.6]] });
  Z.P(28.3, { hands: [[-0.42, 0.6], [0.6, 0.72]] });
  Z.P(28.5, { hands: [[-0.42, 0.6], [0.42, 0.6]] });
  Z.walk(28.5, 29.9, HAMMER_STAND, 5);
  Z.F(28.6, { look: [-0.7, -0.3], pupil: [-0.7, -0.4] });
  Z.P(29.9, { hip: [0, 0.5], lean: 0, hands: [[-0.42, 0.6], [0.42, 0.6]] });
  Z.P(30.3, { hip: [-0.05, 0.3], lean: -0.25, hands: [[-0.55, 0.3], [0.3, 0.55]] });
  Z.F(30.2, { look: [-0.7, -0.6], pupil: [-0.6, -0.7], lid: 0.3 });
  Z.P(30.45, { hands: [[-0.7, 0.22], [0.3, 0.55]] });
  Z.P(30.65, { hands: [[-0.55, 0.3], [0.3, 0.55]] });
  Z.P(31.0, { hip: [0, 0.5], lean: 0.05, hands: [[-0.42, 0.6], [0.16, 1.5]], headTilt: -0.12 });
  Z.F(31.0, { mouth: 'wavy', brow: -0.2, lid: 0.45, look: [-0.4, -0.3], pupil: [-0.4, -0.4] });
  Z.P(31.6, { hands: [[-0.42, 0.6], [0.16, 1.5]], headTilt: -0.12 });
  Z.P(31.95, { hands: [[-0.42, 0.6], [0.42, 0.6]], headTilt: 0, lean: 0 });
  Z.F(31.95, { look: [0, 0], pupil: [0, 0], mouth: 'flat', brow: 0, lid: 0.5 });
  Z.F(32.5, { look: [-0.8, -0.2], pupil: [-0.8, -0.3], lid: 0.4 });
  Z.walk(32.6, 33.6, SLEDGE_STAND, 3);
  Z.P(33.6, { hip: [0, 0.5], lean: 0, hands: [[-0.42, 0.6], [0.42, 0.6]] });
  Z.P(34.1, { hip: [-0.04, 0.36], lean: -0.22, hands: [[-0.42, 0.6], [-0.35, 0.45]] });
  Z.P(34.55, { hip: [0, 0.48], lean: 0.08, hands: [[-0.42, 0.6], [0.3, 0.55]] });
  Z.F(34.55, { mouth: 'teeth', brow: 0.3, red: 0.3, look: [0.6, 0], pupil: [0.6, 0] });
  Z.walk(34.7, 36.0, HAMMER_STAND, 4, { bob: 0.05 });
  Z.P(36.0, { hip: [0, 0.48], lean: 0.08, hands: [[-0.42, 0.6], [0.3, 0.55]] });
  Z.F(36.0, { red: 0, mouth: 'flat', brow: 0.2, lid: 0.45, look: [-0.5, -0.4], pupil: [-0.5, -0.5] });
  Z.walk(36.05, 36.3, [HAMMER_STAND[0] + 0.12, HAMMER_STAND[1]], 1, { lift: 0.06 });
  Z.F(37.1, { look: [0, 0], pupil: [0, 0], lid: 0.55, brow: 0, mouth: 'flat' });
  Z.F(37.6, { look: [-0.6, -0.4], pupil: [-0.6, -0.5], lid: 0, brow: 0.5, mouth: 'teeth' });
  Z.build();

  // ---- CUSTOMER ----
  const Cu = new Anim();
  Cu.hold(0, [BENCH.x - 3.6, BENCH.z + 0.25]);
  Cu.P(0, { ...STAND, hands: [[-0.42, 0.6], [0.3, 0.8]] });
  Cu.F(0, { eyes: 'happy', mouth: 'smile', blush: 0.9, look: [0.5, 0], pupil: [0, 0], pupilSize: 0.05 });
  Cu.walk(20.3, 22.3, [BENCH.x, BENCH.z + 0.32], 6);
  Cu.P(22.3, { hip: [0, 0.5], stance: 0.12, hands: [[-0.42, 0.6], [0.3, 0.8]] });
  Cu.P(22.8, { hip: [0, 0.43], stance: 0.24, hands: [[-0.35, 0.52], [0.22, 0.85]] });
  Cu.F(22.8, { look: [0.6, 0], pupil: [0.3, 0] });
  for (const ts of [24.0, 27.6, 31.2, 34.2]) { Cu.P(ts, { hands: [[-0.35, 0.52], [0.22, 0.85]], headTilt: 0 }); Cu.P(ts + 0.4, { hands: [[-0.35, 0.52], [0.1, 1.2]], headTilt: 0.08 }); Cu.F(ts + 0.35, { mouth: 'o' }); Cu.P(ts + 1.1, { hands: [[-0.35, 0.52], [0.1, 1.2]], headTilt: 0.08 }); Cu.P(ts + 1.5, { hands: [[-0.35, 0.52], [0.22, 0.85]], headTilt: 0 }); Cu.F(ts + 1.45, { mouth: 'smile' }); }
  Cu.F(32.8, { eyes: 'dot', lid: 0.2, mouth: 'smile', look: [0.7, 0], pupil: [0.6, 0] }); // watches Ze take the sledge
  Cu.F(34.0, { eyes: 'happy' });
  Cu.F(36.25, { eyes: 'wide', mouth: 'O', blush: 0, pupilSize: 0.03, look: [0.7, 0.1], pupil: [0.6, 0.2] });
  Cu.P(36.3, { hands: [[-0.35, 0.52], [0.1, 1.2]], headTilt: 0.08, lean: 0 });
  Cu.P(36.45, { hands: [[-0.35, 0.52], [0.12, 1.18]], headTilt: 0.12, lean: 0.1 });
  Cu.P(36.75, { hands: [[-0.5, 0.9], [0.5, 0.9]], headTilt: 0, lean: 0.0, hip: [0, 0.43], stance: 0.24 });
  Cu.P(36.95, { lean: -0.2, hip: [0, 0.5], stance: 0.12, hands: [[-0.55, 1.15], [0.55, 1.2]] });
  Cu.walk(36.95, 37.8, [BENCH.x - 6.5, BENCH.z + 0.5], 8, { lift: 0.18, bob: 0.06 });
  Cu.build();

  // ---- COP ----
  const Co = new Anim();
  Co.hold(0, [COP_OUT[0], COP_OUT[1] - 0.9]);
  Co.P(0, { ...STAND, hip: [0, 0.78] });
  Co.F(0, { eyes: 'dot', mouth: 'teeth', brow: 0.45, lid: 0.1, look: [-0.5, 0], pupil: [-0.5, 0], pupilSize: 0.05, browY: 0 });
  Co.glide(45.75, 46.35, COP_OUT);
  Co.P(45.75, { hip: [0, 0.78] });
  Co.P(46.35, { hip: [0, 0.5] });
  Co.walk(46.45, 48.85, COP_TRUNK, 6);
  Co.P(48.85, { hands: [[-0.42, 0.6], [0.42, 0.6]], lean: 0, root: [0, 0] });
  Co.P(49.5, { hands: [[-0.42, 0.6], [-0.3, 1.65]], lean: -0.05 });
  Co.F(49.7, { eyes: 'wide', mouth: 'wavy', brow: -0.4, browY: 0.04, pupilSize: 0.025, look: [-0.5, -0.1], pupil: [-0.6, -0.2], lid: 0 });
  Co.P(49.75, { lean: 0.12, root: [0.06, 0] });
  Co.P(50.1, { lean: 0.05, root: [0, 0] });
  Co.F(50.0, { sweat: true });
  Co.F(50.45, { look: [0, 0], pupil: [0, 0] });
  Co.F(51.05, { look: [-0.5, -0.1], pupil: [-0.6, -0.2], mouth: 'teeth' });
  Co.P(51.1, { hands: [[-0.42, 0.6], [-0.3, 1.65]] });
  Co.P(52.4, { hands: [[-0.42, 0.6], [-0.35, 1.05]] }, (x) => x);
  Co.P(52.6, { hands: [[-0.3, 1.0], [0.3, 1.0]], lean: -0.05 });
  Co.F(52.6, { look: [0, 0], pupil: [0, 0] });
  Co.walk(52.7, 54.2, [COP_TRUNK[0] + 1.2, COP_TRUNK[1] + 0.4], 5, { lift: 0.07, bob: 0.02 });
  Co.build();

  // ---- GHOST ----
  const Gh = new Anim();
  Gh.hold(0, [ROCK.x, ROCK.z + 0.3]);
  Gh.P(0, { ...STAND, hands: [[-0.45, 0.62], [0.45, 0.62]] });
  Gh.F(0, { lid: 0.45, look: [0, 0], pupil: [0, 0], mouth: 'flat', brow: 0, browY: 0, eyes: 'dot', blush: 0, tear: false });
  Gh.F(44.0, { look: [-0.7, 0], pupil: [-0.7, 0] }); Gh.F(44.5, { look: [0.7, 0], pupil: [0.7, 0] }); Gh.F(45.0, { look: [0, 0], pupil: [0, 0] });
  Gh.P(45.0, { hands: [[-0.45, 0.62], [0.45, 0.62]], headTilt: 0 });
  Gh.P(45.35, { hands: [[-0.62, 0.95], [0.62, 0.95]], headTilt: 0.12 }); Gh.F(45.35, { brow: -0.25, mouth: 'wavy' });
  Gh.P(45.8, { hands: [[-0.45, 0.62], [0.45, 0.62]], headTilt: 0 }); Gh.F(45.8, { brow: 0, mouth: 'flat' });
  Gh.F(46.5, { look: [0.7, -0.2], pupil: [0.7, -0.2] });
  Gh.F(50.0, { look: [0.6, -0.3], pupil: [0.6, -0.3], lid: 0.3 });
  Gh.F(53.0, { look: [0, 0.5], pupil: [0, 0.6], lid: 0.2 });
  Gh.P(57.6, { hands: [[-0.45, 0.62], [0.45, 0.62]], lean: 0 });
  Gh.F(57.0, { look: [0, 0.7], pupil: [0, 0.8], lid: 0.1, brow: -0.15 });
  Gh.P(58.15, { hands: [[-0.22, 0.62], [0.22, 0.62]] });
  Gh.F(58.2, { look: [0, -0.2], pupil: [0, -0.3], eyes: 'dot', lid: 0.2, mouth: 'smile', blush: 0.5, brow: 0 });
  Gh.P(58.6, { hands: [[-0.2, 0.7], [0.2, 0.7]] });
  Gh.F(59.1, { mouth: 'flat', blush: 0 });
  Gh.F(59.5, { mouth: 'frown', brow: -0.45, browY: 0.03, lid: 0.35, look: [0, -0.3], pupil: [0, -0.4] });
  Gh.P(59.6, { hands: [[-0.2, 0.68], [0.2, 0.68]], lean: 0, headTilt: 0, sq: 1 });
  Gh.P(60.4, { hands: [[-0.22, 0.52], [0.22, 0.52]], lean: 0.05, headTilt: -0.05 });
  Gh.F(60.6, { lid: 0.5, look: [0, -0.5], pupil: [0, -0.6] });
  Gh.F(61.2, { tear: true });
  Gh.P(61.6, { hands: [[-0.26, 0.38], [0.26, 0.38]], lean: 0.12, headTilt: -0.12, sq: 0.94 });
  Gh.P(62.2, { sq: 1.0, lean: 0.06 }); Gh.P(62.8, { sq: 0.92, lean: 0.14 });
  Gh.build();

  // =====================================================================
  //                               CAMERA
  // =====================================================================
  const CK = [
    [0.0, [-2, 30, 44], [-10, 9, -30]],
    [2.0, [-7, 10, 24], [-11, 2.0, 4]],
    [3.7, [-10.2, 2.3, 10.0], [-10.9, 1.1, 4.4]],
    [6.0, [-9.8, 2.0, 9.6], [-10.6, 1.0, 4.4]],
    [8.8, [-10.5, 1.9, 9.5], [-10.9, 1.1, 4.4]],
    [11.6, [-11.8, 1.8, 9.5], [-11.2, 1.2, 4.5]],
    [14.4, [-11.0, 2.2, 10.4], [-11.5, 1.0, 5.2]],
    [16.6, [-12.3, 2.1, 12.2], [-12.1, 0.85, 6.9]],
    [19.2, [-13.6, 2.3, 13.6], [-13.8, 1.0, 6.9]],
    [21.4, [-12.9, 2.5, 16.0], [-12.7, 0.9, 6.8]],
    [26.6, [-11.6, 2.4, 15.6], [-11.8, 0.9, 6.9]],
    [28.5, [-10.0, 2.0, 13.2], [-10.3, 1.0, 7.4]],
    [31.0, [-11.4, 1.8, 12.4], [-11.9, 0.95, 7.5]],
    [33.4, [-12.7, 1.9, 13.2], [-12.9, 1.0, 7.9]],
    [35.6, [-12.8, 1.9, 14.4], [-12.85, 1.15, 7.9]],
    [37.7, [-12.6, 1.75, 13.7], [-12.6, 1.3, 7.8]],
    [38.7, [-10.5, 4.6, 21.0], [-9, 3.4, 4]],
    [40.2, [-6.0, 9.0, 30.0], [-3, 4.5, 2]],
    [42.0, [-8.6, 4.0, 18.5], [-11.0, 1.6, 7]],
    [44.6, [-9.6, 2.6, 13.6], [-12.0, 1.3, 7.2]],
    [46.4, [2.0, 3.8, 21.5], [4.5, 1.5, 13.4]],
    [47.6, [6.4, 3.2, 20.6], [6.0, 1.3, 13.6]],
    [49.2, [5.4, 2.5, 18.9], [5.4, 1.4, 13.1]],
    [52.6, [6.3, 2.5, 19.0], [5.9, 1.4, 13.2]],
    [54.0, [5.0, 6.0, 22.0], [4.0, 10.0, 14]],
    [55.6, [2.0, 42, 26], [1.0, 70, 8]],
    [56.9, [0.3, 91.45, 4.9], [0, 91.4, 0]],
    [63.5, [0.0, 91.9, 6.6], [0, 91.25, 0]],
  ];
  const posCurve = new THREE.CatmullRomCurve3(CK.map((k) => V3(...k[1])), false, 'centripetal');
  const lookCurve = new THREE.CatmullRomCurve3(CK.map((k) => V3(...k[2])), false, 'centripetal');
  const keyT = CK.map((k) => k[0]);
  function camU(t) {
    const n = keyT.length; const ys = keyT.map((_, i) => i); const d = []; const m = [];
    for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (keyT[i + 1] - keyT[i]));
    m[0] = d[0] * 0.5; m[n - 1] = d[n - 2] * 0.5; for (let i = 1; i < n - 1; i++) m[i] = (d[i - 1] + d[i]) / 2;
    t = clamp(t, keyT[0], keyT[n - 1]);
    let i = 0; while (i < n - 2 && t > keyT[i + 1]) i++;
    const h = keyT[i + 1] - keyT[i]; const s = clamp((t - keyT[i]) / h);
    const h00 = 2 * s ** 3 - 3 * s ** 2 + 1, h10 = s ** 3 - 2 * s ** 2 + s, h01 = -2 * s ** 3 + 3 * s ** 2, h11 = s ** 3 - s ** 2;
    return (h00 * ys[i] + h10 * h * m[i] + h01 * ys[i + 1] + h11 * h * m[i + 1]) / (n - 1);
  }
  function ghostPath(t) {
    let gx = ROCK.x, gz = ROCK.z + 0.3;
    let gy = lerp(-1.2, 0.55, easeOut(seg(t, 42.6, 43.9))) + Math.sin(t * 2.2) * 0.07;
    if (t > 46.0) { const k = smoother(seg(t, 46.0, 49.0)); gx = lerp(gx, 6.6, k); gz = lerp(gz, 15.0, k); gy = lerp(gy, 0.85 + Math.sin(t * 2.2) * 0.07, k); }
    if (t > 53.4) { const k = smoother(seg(t, 53.4, 56.7)); gx = lerp(6.6, 0, k); gz = lerp(15.0, 0.4, k); gy = lerp(0.85, HEAVEN.y + 0.55, k) + Math.sin(t * 2.2) * 0.04 * (1 - k); }
    if (t > 56.7) { gy = HEAVEN.y + 0.55 - smooth(seg(t, 60.6, 61.6)) * 0.1 + Math.sin(t * 1.4) * 0.02; }
    return [gx, gy, gz];
  }
  function camRaw(t) {
    const u = clamp(camU(t), 0, 1);
    const p = posCurve.getPoint(u), l = lookCurve.getPoint(u);
    if (t > 53.5 && t < 57.2) { const k = Math.sin(seg(t, 53.5, 57.2) * Math.PI) * 0.8; l.lerp(V3(...ghostPath(t)).add(V3(0, 1.0, 0)), k); }
    return [p, l];
  }
  function camSmooth(t) {
    const P = V3(0, 0, 0), L = V3(0, 0, 0); let ws = 0;
    const sig = Math.abs(t - TB) < 0.6 ? 0.12 : 0.35;
    for (let i = -6; i <= 6; i++) { const dt = i * sig * 0.5; const w = Math.exp(-((i * 0.5) ** 2) / 2); const [p, l] = camRaw(t + dt); P.addScaledVector(p, w); L.addScaledVector(l, w); ws += w; }
    return [P.multiplyScalar(1 / ws), L.multiplyScalar(1 / ws)];
  }

  // =====================================================================
  //                         CHARACTER DRIVER
  // =====================================================================
  const tmpM = new THREE.Matrix4();
  function drive(c, anim, t, extra = {}, faceExtra = {}, opts = {}) {
    const a = anim.anchor(t);
    const pose = { ...STAND, ...anim.pose(t), ...extra };
    const face = { ...anim.face(t), ...faceExtra };
    const pos = opts.pos || a.pos;
    const y = (opts.y ?? 0) + a.y;
    c.group.position.set(pos[0], y, pos[1]);
    const yaw = Math.atan2(cam.position.x - pos[0], cam.position.z - pos[1]);
    c.group.rotation.set(0, yaw, 0);
    const right = [Math.cos(yaw), -Math.sin(yaw)];
    const prev = anim.pose(t - 0.12);
    const dl = (pose.lean ?? 0) - (extra.lean !== undefined ? pose.lean : (prev.lean ?? 0));
    pose.headTilt = (pose.headTilt || 0) - dl * 0.8;
    const st = pose.stance ?? 0.12;
    if (!extra.feet) {
      if (a.plants) {
        pose.feet = a.plants.map((p, i) => [(p[0] - pos[0]) * right[0] + (p[1] - pos[1]) * right[1] + (i ? st : -st), a.lifts[i]]);
        const sx = a.dir[0] * right[0] + a.dir[1] * right[1];
        pose.lean = (pose.lean || 0) - sx * 0.06;
        if (!opts.noSwing) { const sw = Math.sin(a.phase * Math.PI) * 0.1; pose.hands = pose.hands.map((h, i) => [h[0] + (i ? sw : -sw) * 0.5, h[1] + Math.abs(sw) * 0.2]); }
      } else pose.feet = [[-st, 0], [st, 0]];
    }
    if (opts.feetOverride) pose.feet = opts.feetOverride;
    if (opts.hip) pose.hip = opts.hip;
    c.apply(t, pose, face);
    c.group.updateMatrixWorld(true);
    return { pos, yaw, right, pose, a };
  }
  function toLocal(c, world) { const v = world.clone(); c.group.worldToLocal(v); return v; }
  const DIG_T0 = 0.696;
  function digPose(t) {
    const p = (((t - DIG_T0) / 1.2) % 1 + 1) % 1;
    const K = [
      [0.0, [0.5, 1.0], 0.2, -0.04, 0.52],
      [0.3, [0.45, 1.12], 0.15, -0.08, 0.53],
      [0.42, [0.55, 0.62], 0.42, 0.14, 0.46],
      [0.55, [0.42, 0.66], 0.62, 0.1, 0.47],
      [0.72, [0.62, 0.9], 0.95, 0.0, 0.5],
      [0.84, [0.75, 1.05], 1.25, -0.06, 0.52],
      [1.0, [0.5, 1.0], 0.2, -0.04, 0.52],
    ];
    let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++;
    const k = smooth((p - K[i][0]) / (K[i + 1][0] - K[i][0]));
    return { h1: [lerp(K[i][1][0], K[i + 1][1][0], k), lerp(K[i][1][1], K[i + 1][1][1], k)], rot: lerp(K[i][2], K[i + 1][2], k), lean: lerp(K[i][3], K[i + 1][3], k), hip: lerp(K[i][4], K[i + 1][4], k), p };
  }
  function lerpMat(a, b, k) {
    const pa = V3(0, 0, 0), qa = new THREE.Quaternion(), sa = V3(0, 0, 0), pb = V3(0, 0, 0), qb = new THREE.Quaternion(), sb = V3(0, 0, 0);
    a.decompose(pa, qa, sa); b.decompose(pb, qb, sb);
    return new THREE.Matrix4().compose(pa.lerp(pb, k), qa.slerp(qb, k), sa.lerp(sb, k));
  }

  // =====================================================================
  //                                UPDATE
  // =====================================================================
  let puffIdx = 0;
  function dustBurst(t, t0, pos, n, spread, size, life, seed) {
    for (let i = 0; i < n; i++) {
      const p = puffPool[puffIdx++ % puffPool.length]; const lt = t - t0 - hash(seed + i) * 0.1;
      if (lt < 0 || lt > life) continue;
      const a = hash(seed * 7 + i * 3) * Math.PI * 2; const sp = spread * (0.6 + hash(seed + i * 11) * 0.6);
      const u = easeOut(lt / life);
      p.visible = true; p.position.set(pos.x + Math.cos(a) * sp * u, pos.y + 0.1 + hash(i + seed) * 0.3 * u + u * 0.25, pos.z + Math.sin(a) * sp * u * 0.5 + 0.2);
      const s = size * (0.5 + hash(seed + i * 5) * 0.7) * Math.sin(Math.min(1, lt / life * 1.4) * Math.PI * 0.5 + 0.3) * (1 - easeIn(lt / life));
      p.scale.setScalar(Math.max(0.001, s)); p.lookAt(cam.position);
    }
  }
  const tintWarm = new THREE.Color(1.0, 0.95, 0.88);
  function update(t) {
    puffIdx = 0; puffPool.forEach((p) => (p.visible = false));
    const [cp, cl] = camSmooth(t);
    const ex = t - TB;
    const shk = ex > 0 ? Math.exp(-ex * 2.5) * 0.22 : 0;
    cp.x += noise1(t * 17) * shk; cp.y += noise1(t * 19 + 5) * shk;
    cam.position.copy(cp); cam.lookAt(cl);
    cam.rotation.z += noise1(t * 0.6) * 0.003;
    cam.updateMatrixWorld(true);

    // ---------------- Ze's car ----------------
    const cx = carX(t);
    let bump = 0, pitch = 0;
    for (const wx of WHEEL_X) { const dx = cx + wx - ROCK.x; const k = Math.max(0, 1 - Math.abs(dx) / 0.32); bump += Math.sin(k * Math.PI / 2) * 0.16; pitch += k * 0.045 * Math.sign(wx); }
    const brake = wobble(t, 22.9, 1.8, 3.5) * 0.035 - wobble(t, 25.0, 1.8, 3.5) * 0.035 + wobble(t, 26.9, 1.8, 3.5) * 0.035;
    const idle = t > 21.0 && t < 27.2 ? Math.sin(t * 40) * 0.004 + (t < 21.4 ? Math.sin(t * 25) * 0.01 : 0) : 0;
    zeCar.cargo.visible = t > TB + 1;
    if (ex <= 0) {
      zeCar.group.position.set(cx, 0, CARZ); zeCar.group.rotation.set(0, 0, 0);
      zeCar.body.position.y = bump + idle; zeCar.body.rotation.z = -pitch - brake;
      zeCar.setDistance(cx - CAR0); zeCar.setChar(0); zeCar.hatch.rotation.z = 0;
      zeCar.openDoor(smooth(seg(t, 19.6, 19.95)) - smooth(seg(t, 20.45, 20.85)) + smooth(seg(t, 27.25, 27.55)) - smooth(seg(t, 28.15, 28.45)));
    } else {
      const s = V3(CAR_END, 0, CARZ), e = ZCAR_LAND;
      const k = clamp((ex - 0.05) / 3.9);
      const pos = s.clone().lerp(e, smooth(k)); pos.y = Math.sin(k * Math.PI) * 15;
      if (k >= 1) pos.y = Math.abs(wobble(ex, 3.95, 2.2, 5)) * 0.35;
      zeCar.group.position.copy(pos);
      const spin = (1 - smoother(k)) * Math.PI * 4;
      zeCar.group.rotation.set(spin * 0.5, lerp(0, Math.PI, smoother(k)), spin);
      zeCar.body.position.y = 0; zeCar.body.rotation.z = k >= 1 ? wobble(ex, 3.95, 1.6, 4) * 0.05 : 0;
      zeCar.setChar(clamp(ex / 0.6) * 0.8); zeCar.openDoor(0);
      zeCar.hatch.rotation.z = -(smooth(seg(t, 49.0, 49.5)) - smoother(seg(t, 51.1, 52.4)) * 0.97) * 1.3;
    }

    // ---------------- ZE ----------------
    const zeAlive = ex < 0.02;
    ze.group.visible = zeAlive; shadows[0].visible = zeAlive;
    shovel.visible = false; wrench.visible = false; sledgeHand.visible = false; heldRocket.visible = false;
    if (zeAlive) {
      const extra = {}; const fx = {};
      let y = 0;
      if (t < 4.7) {
        shovel.visible = true;
        const d = digPose(Math.min(t, 3.6));
        let h1 = d.h1, rot = d.rot, lean = d.lean, hip = d.hip;
        if (t >= 3.6) { const v = wobble(t, 3.6, 13, 3.2); rot += v * 0.25; h1 = [h1[0] + v * 0.04, h1[1]]; lean = 0.12 + v * 0.06; }
        if (t >= 4.2) { const k = smooth(seg(t, 4.2, 4.7)); h1 = [lerp(h1[0], 0.45, k), lerp(h1[1], 0.6, k)]; }
        const up = [-Math.sin(rot), Math.cos(rot)];
        const h0 = [h1[0] + up[0] * 0.42, h1[1] + up[1] * 0.42];
        Object.assign(extra, { hands: [h0, h1], handRot: [0, rot], lean, hip: [0, hip] });
        if (t < 3.6) { const dp = d.p; Object.assign(fx, { mouth: dp > 0.35 && dp < 0.6 ? 'teeth' : 'flat', red: dp > 0.4 && dp < 0.62 ? 0.25 : 0, brow: dp > 0.35 && dp < 0.65 ? 0.35 : 0 }); }
      }
      if (t >= 9.7 && t < 17.2) heldRocket.visible = true;
      if (t >= 11.2 && t < 12.95) {
        wrench.visible = true;
        const k = seg(t, 11.2, 12.95); const tw = Math.sin(k * Math.PI * 3.5);
        const strain = Math.min(1, (t - 11.2) * 2);
        extra.hands = [[-0.22, 0.72], [0.12 + tw * 0.1, 1.18 + Math.abs(tw) * 0.04]];
        extra.handRot = [0, Math.PI / 2 + tw * 0.35];
        extra.lean = Math.sin(t * 55) * 0.012 * strain + tw * 0.05;
        extra.headTilt = -tw * 0.06;
        fx.red = k; fx.sweat = k > 0.3 ? (k * 4) % 1 : false;
      }
      if (t >= 12.95 && t < 13.9) {
        const k = seg(t, 12.95, 13.9); const fl = Math.sin(k * Math.PI * 4) * (1 - k);
        extra.hands = [[-0.6 - fl * 0.1, 0.95 + fl * 0.2], [0.55, 1.0 - fl * 0.2]];
        extra.lean = Math.sin(k * Math.PI * 2) * 0.18 * (1 - k);
      }
      if (t >= 20.5 && t < 27.45) { const st = Math.sin(t * 2.3) * 0.04; extra.hands = [[-0.18 + st, 1.05], [0.38 + st, 1.07]]; }
      if (t >= 34.35 && t < TB + 0.02) {
        sledgeHand.visible = true;
        const rl = toLocal(ze, ROCK.clone().setY(0.16));
        let rot;
        if (t < 36.3) {
          const k = smooth(seg(t, 34.35, 34.7));
          const h1 = [0.3, 0.55]; rot = lerp(0.5, -1.05, k);
          const up = [-Math.sin(rot), Math.cos(rot)];
          extra.hands = [[h1[0] + up[0] * 0.25, h1[1] + up[1] * 0.25], h1];
          extra.lean = 0.1;
        } else {
          const up = smoother(seg(t, 36.3, 37.1)); const sw = easeIn(seg(t, 37.6, TB));
          const wob = Math.sin(t * 9) * 0.05 * (up > 0.9 && sw === 0 ? 1 : 0);
          const side = rl.x < 0 ? -1 : 1;
          const impH = [rl.x - side * 0.72, rl.y + 0.12 + 0.69];
          let impRot = Math.atan2(rl.x - impH[0], -(rl.y + 0.12 - impH[1]));
          const raiseRot = side * 0.97 * Math.PI + wob;
          const lowRot = side * 1.05;
          const hA = [lerp(0.3 * side, 0.05 * side, up), lerp(0.55, 1.85, up)];
          const rA = lerp(lowRot, raiseRot, up);
          const h1 = [lerp(hA[0], impH[0], sw), lerp(hA[1], impH[1], sw)];
          rot = lerp(rA, impRot, sw);
          extra.lean = lerp(0.04, -0.14, up) * -side + sw * 0.3 * side; extra.hip = [0, 0.5 + up * 0.05 - sw * 0.1];
          extra.footRot = [up * 0.15 * (1 - sw), -up * 0.15 * (1 - sw)];
          y = up * 0.04 * (1 - sw);
          extra.hands = [[h1[0], h1[1]], h1];
          const upv = [-Math.sin(rot), Math.cos(rot)];
          extra.hands[0] = [h1[0] + upv[0] * 0.22, h1[1] + upv[1] * 0.22];
        }
        extra.handRot = [0, rot];
      }
      const r = drive(ze, Z, t, extra, fx, { y, noSwing: (t > 14.8 && t < 16.6) || (t > 34.6 && t < 36.1) });
      shadows[0].position.set(r.pos[0], 0.035, r.pos[1]); shadows[0].scale.set(0.9, 0.55, 1); shadows[0].visible = !(t > 20.1 && t < 27.8);
      if (heldRocket.visible) {
        const hm = ze.hands[0].matrixWorld;
        const inHand = (rz) => hm.clone().multiply(tmpM.makeRotationZ(rz)).multiply(new THREE.Matrix4().makeTranslation(0, -0.1, 0.06));
        let M;
        if (t < 10.6) { crate.group.updateMatrixWorld(true); M = lerpMat(crate.rockets.children[4].matrixWorld.clone(), inHand(-Math.PI / 2), t < 10.15 ? 0 : smooth(seg(t, 10.15, 10.6))); }
        else if (t < 11.1) M = inHand(lerp(-Math.PI / 2, 0, smooth(seg(t, 10.6, 11.1))));
        else if (t < 14.3) M = inHand(0);
        else if (t < 16.85) M = inHand(-smooth(seg(t, 14.3, 14.9)) * Math.PI / 2);
        else { const b = new THREE.Matrix4().compose(ROCK.clone().setY(0.13).add(V3(0, 0, -0.45)), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), V3(1, 1, 1)); M = lerpMat(inHand(-Math.PI / 2), b, smooth(seg(t, 16.85, 17.15))); }
        heldRocket.matrixAutoUpdate = false; heldRocket.matrix.copy(M); heldRocket.matrixWorldNeedsUpdate = true;
      }
    }
    shovelWorld.visible = t >= 4.7 && t < TB;
    if (shovelWorld.visible) { const k = easeIn(seg(t, 4.7, 5.05)); shovelWorld.position.set(HOLE.x + 0.5, lerp(0.75, 0.06, k) + Math.abs(wobble(t, 5.05, 3, 8)) * 0.06, HOLE.z - 0.55); shovelWorld.rotation.set(-Math.PI / 2 * k, 0, 0.8 + k * 0.6); }
    wrenchWorld.visible = t >= 12.95 && t < TB;
    if (wrenchWorld.visible) { const k = t - 12.95; const tl = 0.62; const kk = Math.min(k, tl); wrenchWorld.position.set(ZE_DIG[0] + 0.5 + kk * 2.2, Math.max(0.05, 1.3 + 3.5 * kk - 9.8 * kk * kk / 2 * 1.4), ZE_DIG[1] - 0.6 - kk * 0.8); wrenchWorld.rotation.set(k >= tl ? -Math.PI / 2 : kk * 3, 0, kk * 18); }
    rocket.visible = t >= 17.15 && t < TB;
    {
      let sx = 1, sy = 1;
      for (const wx of WHEEL_X) { const dx = cx + wx - ROCK.x; const k = Math.max(0, 1 - Math.abs(dx) / 0.3); if (k > 0 && t > 21 && t < 27.5) { sx = 1 - k * 0.18; sy = 1 + k * 0.25; } }
      rocket.position.set(ROCK.x, 0.13 * sx, ROCK.z - 0.45); rocket.rotation.set(Math.PI / 2, 0, 0); rocket.scale.set(sy, 1, sx);
      if (t > 30.4 && t < 31.2) rocket.rotation.y = wobble(t, 30.45, 3, 5) * 0.2;
    }
    sledgeWorld.visible = t < 34.35;
    sledgeWorld.position.copy(SLEDGE_POS).setY(0.1); sledgeWorld.rotation.set(-Math.PI / 2, 0, 1.2);
    {
      const pull = smooth(seg(t, 5.8, 6.9)); const drop = smooth(seg(t, 6.9, 7.25));
      crate.group.position.set(HOLE.x, lerp(-0.52, 0.18, pull) - drop * 0.18 + Math.abs(wobble(t, 7.25, 4, 9)) * 0.03, HOLE.z);
      crate.group.visible = t > 3.5 && ex < 0.4;
      crate.lid.rotation.x = -smooth(seg(t, 8.15, 8.6)) * 1.95 + wobble(t, 8.6, 3, 6) * 0.12;
      crate.rockets.children[4].visible = t < 10.15;
      crateGlow.position.set(HOLE.x, 0.75, HOLE.z + 0.2); crateGlow.scale.setScalar(2.2 + Math.sin(t * 6) * 0.15);
      crateGlow.material.opacity = smooth(seg(t, 8.5, 8.8)) * (1 - smooth(seg(t, 9.8, 10.6))) * 0.85;
      glowLight.position.copy(crateGlow.position); glowLight.intensity = crateGlow.material.opacity * 8;
    }
    sparkles.forEach((s, i) => { const lt = t - 8.6 - i * 0.07; s.visible = lt > 0 && lt < 1.1 && t < 10.2; if (!s.visible) return; s.position.set(HOLE.x + (hash(i) - 0.5) * 1.1, 0.7 + lt * 1.0 + hash(i * 3) * 0.3, HOLE.z + 0.45); s.scale.setScalar(Math.sin(lt / 1.1 * Math.PI) * 1.4); s.lookAt(cam.position); s.rotateZ(lt * 4); });
    clods.forEach((c, i) => {
      c.visible = false; if (t > 3.6) return;
      const cyc = Math.floor((t - DIG_T0) / 1.2); const lt = ((t - DIG_T0) / 1.2 - cyc - 0.8) * 1.2 - (i % 8) * 0.015; if (lt < 0 || lt > 0.7) return;
      c.visible = true; const p0 = V3(HOLE.x + 0.3, 1.0, HOLE.z); const v = V3(0.9 + hash(i + cyc) * 0.6, 1.6 + hash(i * 2 + cyc) * 1.2, -0.5);
      c.position.set(p0.x + v.x * lt, Math.max(0.55, p0.y + v.y * lt - 9.8 * lt * lt / 2), p0.z + v.z * lt); c.lookAt(cam.position);
    });
    dustBurst(t, 7.2, V3(HOLE.x, 0, HOLE.z + 0.3), 5, 0.6, 0.35, 0.9, 11);
    dustBurst(t, 17.1, V3(ROCK.x, 0, ROCK.z + 0.2), 3, 0.35, 0.22, 0.7, 13);
    for (const [tt, sd] of [[22.9, 21], [25.0, 22], [26.9, 23]]) dustBurst(t, tt, V3(carX(tt) + (sd === 22 ? -1.6 : 1.6), 0, CARZ + 0.9), 4, 0.7, 0.4, 1.0, sd);
    for (const [tt, sd] of [[22.0, 31], [22.4, 32], [24.0, 33], [24.6, 34], [26.0, 35], [26.5, 36]]) dustBurst(t, tt, V3(ROCK.x, 0, ROCK.z + 0.5), 3, 0.4, 0.28, 0.7, sd);
    dustBurst(t, 13.6, V3(ZE_DIG[0] + 1.7, 0, ZE_DIG[1] - 1.2), 3, 0.3, 0.2, 0.6, 41);

    // ---------------- customer ----------------
    {
      const vis = t > 20.2 && t < 37.8;
      cust.group.visible = vis; shadows[1].visible = vis;
      if (vis) {
        const r = drive(cust, Cu, t);
        shadows[1].position.set(r.pos[0], 0.035, r.pos[1]); shadows[1].scale.set(0.9, 0.55, 1);
      }
      cup.visible = t < 36.75;
      drops.forEach((d, i) => { const lt = t - 36.45 - i * 0.012; d.visible = lt > 0 && lt < 0.6; if (!d.visible) return; const p0 = V3(BENCH.x + 0.05, 1.18, BENCH.z + 0.2); d.position.set(p0.x + lt * 2.4 - hash(i) * 0.1, p0.y + lt * (1 + hash(i * 3)) - 5 * lt * lt, p0.z + hash(i * 5) * 0.2); d.lookAt(cam.position); });
      dustBurst(t, 36.95, V3(BENCH.x - 0.4, 0, BENCH.z + 0.3), 4, 0.5, 0.35, 0.7, 51);
    }

    // ---------------- EXPLOSION ----------------
    if (post) post.grade.uniforms.flash.value = ex > 0 ? Math.max(0, 1 - ex / 0.16) * 0.85 : 0;
    expl.visible = ex > 0 && ex < 4.2;
    if (expl.visible) {
      exBalls.forEach((g, i) => {
        const ud = g.userData; const k = easeOut(clamp(ex / ud.d));
        const R = ud.r * (0.3 + 2.0 * k) * (1 + ex * 0.15);
        const rise = ex * (0.7 + ud.r * 0.5);
        g.position.set(ROCK.x + 1.0 + ud.dir.x * k * 4.2, 0.8 + ud.dir.y * k * 4.5 + rise, ROCK.z - 2.6 + ud.dir.z * k * 1.6 + (ud.inner ? 0.9 : 0));
        const fade = clamp((ex - 1.8) / 2.0);
        g.scale.setScalar(Math.max(0.001, R * (1 - fade * 0.95)));
        const e2 = ex - (ud.inner ? 0.35 : 0) - hash(i) * 0.2;
        const col = new THREE.Color(0xfff0a0).lerp(new THREE.Color(ud.inner ? 0xffd23a : 0xff9a1f), clamp(e2 / 0.35)).lerp(new THREE.Color(ud.inner ? 0xff8a1a : 0xe0441a), clamp((e2 - 0.4) / 0.6)).lerp(new THREE.Color(ud.inner ? 0x6a5c52 : 0x4d4540), clamp((e2 - 0.9) / 0.9));
        ud.m.material.color.copy(col).multiplyScalar(0.45); ud.m.material.emissive.copy(col).multiplyScalar(0.35 + clamp(1 - e2 / 1.1) * 0.3);
      });
    }
    shock.material.opacity = ex > 0 && ex < 1 ? (1 - ex) * 0.8 : 0; shock.scale.setScalar(1 + ex * 25);
    fireLight.intensity = ex > 0 ? (ex < 1.5 ? 160 * (1 - ex / 1.5) + 60 : 60 + Math.sin(t * 13) * 20 + noise1(t * 7) * 15) : 0;
    const ruined = ex > 0.45; shop.visible = !ruined; ruins.visible = ruined; props.visible = !ruined;
    hole.visible = holeRim.visible = pile.visible = !ruined; bench.visible = !ruined;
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
      car.setChar(clamp(ex / 0.6)); car.setDistance(ex * 20 * (1 - k));
    });
    debris.forEach((m, i) => {
      m.visible = ex > 0; if (!m.visible) return;
      const ud = m.userData; const g = 9.8; const tl = (ud.v.y + Math.sqrt(ud.v.y * ud.v.y + 2 * g * 1)) / g; const tt = Math.min(ex, tl);
      m.position.set(ud.p0.x + ud.v.x * tt, Math.max(0.1, ud.p0.y + ud.v.y * tt - g * tt * tt / 2), ud.p0.z + ud.v.z * tt);
      m.rotation.set(ud.spin.x * tt, ud.spin.y * tt, ud.spin.z * tt);
      if (ex >= tl) m.rotation.x = Math.round(m.rotation.x / Math.PI) * Math.PI + (i % 4 === 0 ? Math.PI / 2 : 0);
    });
    flames.forEach((f, i) => {
      f.visible = ex > 1.6 && t < 56; if (!f.visible) return;
      const grow = easeOutBack(clamp((ex - 1.6 - hash(i) * 0.8) / 0.5));
      const fl = 1 + Math.sin(t * 17 + i * 3) * 0.08 + noise1(t * 9 + i * 7) * 0.08;
      f.scale.set(f.userData.s * grow * (2 - fl), f.userData.s * grow * fl, 1);
      f.lookAt(cam.position.x, f.position.y, cam.position.z);
    });
    smokes.forEach((s, i) => {
      const per = 3.5; const lt = ((t - 39.6 + hash(i) * per) % per + per) % per; const on = ex > 1.6 && t < 56;
      s.visible = on; if (!on) return;
      const src = flameSpots[i % flameSpots.length];
      s.position.set(src[0] + lt * 0.6 + noise1(i + lt) * 0.4, src[1] + 1 + lt * 2.2, src[2] - 0.2);
      s.scale.setScalar(2.2 + lt * 2.2); s.material.opacity = Math.sin(lt / per * Math.PI) * 0.42 * clamp((ex - 1.6) / 0.6);
    });
    {
      capG.visible = t > 41.6 && t < 56;
      const k = seg(t, 41.6, 43.2);
      capG.position.set(ROCK.x + 0.4 + Math.sin(k * Math.PI * 3) * 0.5 * (1 - k), lerp(6.5, 0.12, k), ROCK.z + 0.35);
      capG.lookAt(cam.position.x, capG.position.y, cam.position.z);
      capG.rotateZ(Math.sin(k * Math.PI * 3) * 0.6 * (1 - k));
    }

    // ---------------- GHOST ----------------
    ghost.group.visible = t > 42.6;
    if (ghost.group.visible) {
      const gp = ghostPath(t);
      ghost.halo.visible = t > 44.0; ghost.halo.scale.setScalar(Math.max(0.001, easeOutBack(seg(t, 44.0, 44.3))));
      const extra = t > 59.5 ? {} : { lean: Math.sin(t * 1.7) * 0.04 };
      drive(ghost, Gh, t, extra, {}, { pos: [gp[0], gp[2]], y: gp[1] });
      ghost.halo.children[0].material.color.set(0xffd34a).lerp(new THREE.Color(0x9a8a5a), smooth(seg(t, 59.5, 61)));
    }
    {
      trophy.visible = t > 56.6;
      const tk = smoother(seg(t, 56.8, 58.05));
      if (t < 58.1) { trophy.position.set(0, lerp(HEAVEN.y + 9, HEAVEN.y + 1.1, tk), 0.55); trophy.rotation.set(0, t * 2.0, 0); }
      else { const p = V3(0, 0, 0).applyMatrix4(ghost.hands[0].matrixWorld); const q = V3(0, 0, 0).applyMatrix4(ghost.hands[1].matrixWorld); trophy.position.copy(p.add(q).multiplyScalar(0.5)).add(V3(0, -0.18, 0.14)); trophy.rotation.set(0, Math.sin(t) * 0.15, t > 60.4 ? -0.15 * smooth(seg(t, 60.4, 61.6)) : 0); }
      trophy.scale.setScalar(0.75);
      const glowK = smooth(seg(t, 56.8, 57.4)) * (1 - smooth(seg(t, 59.4, 60.4)));
      trophyGlow.position.copy(trophy.position).add(V3(0, 0.4, -0.1)); trophyGlow.scale.setScalar(1.1 + Math.sin(t * 5) * 0.08); trophyGlow.material.opacity = glowK * 0.35;
      beam.material.opacity = (smooth(seg(t, 56.6, 57.2)) * (1 - smooth(seg(t, 59.3, 60.6)))) * 0.07;
      const rk = easeOutBack(seg(t, 60.0, 60.8));
      rainCloud.visible = t > 60.0; rainCloud.position.set(0, 3.3 + Math.sin(t * 1.3) * 0.04, 0.3); rainCloud.scale.setScalar(Math.max(0.001, rk));
      rain.forEach((d, i) => { const per = 0.55; const lt = ((t - 60.7 + hash(i) * per) % per + per) % per; d.visible = t > 60.7; d.position.set((hash(i * 3) - 0.5) * 0.9, 3.1 - lt / per * 2.4, 0.3 + (hash(i * 7) - 0.5) * 0.4); d.lookAt(cam.position); });
    }

    // ---------------- POLICE ----------------
    {
      const k = easeOut(seg(t, 44.0, 45.5));
      const px = lerp(24, POL_STOP, k);
      police.group.position.set(px, 0, POL_Z); police.group.rotation.y = Math.PI;
      police.setDistance(-(px - 24));
      police.body.rotation.z = -wobble(t, 45.5, 1.6, 3.5) * 0.045;
      police.group.visible = t > 43.0;
      const on = Math.floor(t * 4) % 2;
      police.lightR.material.emissiveIntensity = on ? 4 : 0.3; police.lightB.material.emissiveIntensity = on ? 0.3 : 4;
      police.pl.color.set(on ? 0xff2020 : 0x2040ff); police.pl.intensity = t > 43 ? 30 : 0;
      police.openDoor(smooth(seg(t, 45.55, 45.85)) - smooth(seg(t, 46.45, 46.8)));
    }
    {
      const vis = t > 45.7 && t < 56;
      cop.group.visible = vis; shadows[2].visible = vis && t > 46.3;
      if (vis) { const r = drive(cop, Co, t); shadows[2].position.set(r.pos[0], 0.035, r.pos[1]); shadows[2].scale.set(0.9, 0.55, 1); }
    }
    shadows[3].visible = false;

    // ---------------- lighting / tint / atmosphere ----------------
    const tint = tintWarm.clone();
    if (ex > 0 && ex < 3) tint.lerp(new THREE.Color(1.15, 0.8, 0.55), Math.max(0, 1 - ex / 3));
    if (t > 55.5) tint.lerp(new THREE.Color(1.0, 0.98, 0.96), smooth(seg(t, 55.5, 56.5)));
    if (t > 59.3) tint.lerp(new THREE.Color(0.78, 0.82, 0.92), smooth(seg(t, 59.3, 61)));
    chars.forEach((c) => c.setTint(tint));
    const dusk = t > 59.3 ? smooth(seg(t, 59.3, 61.5)) * 0.85 : 0;
    sky.material.uniforms.dusk.value = dusk;
    heavenCloudMat.emissiveIntensity = lerp(0.12, 0.03, dusk); heavenCloudMat.color.setScalar(lerp(1, 0.75, dusk));
    sun.intensity = 3.4 * (1 - dusk * 0.5); hemi.intensity = 1.1 * (1 - dusk * 0.4);
    scene.fog.color.set(t > 52 ? 0xffe6c8 : 0xf0b48c).lerp(new THREE.Color(0x8d8aa8), dusk);
    scene.fog.density = (t > 55.8 ? 0.0006 : 0.0058) + (ex > 0 && ex < 8 ? 0.004 * Math.sin(clamp(ex / 8) * Math.PI) : 0);
    motes.visible = t < 37.8;
    motes.position.set(Math.sin(t * 0.2) * 0.3, Math.sin(t * 0.13) * 0.2, 0);
    shafts.forEach((s, i) => { s.material.opacity = (0.07 + Math.sin(t * 0.5 + i) * 0.02) * (t < 55 ? 1 : 0); });
    birds.forEach((b, i) => { const lt = (t * 0.6 + i * 3.1) % 30; b.position.set(-40 + lt * 3 + i * 2, 14 + i * 1.5 + Math.sin(lt + i) * 0.5, -20 - i * 4); const f = Math.sin(t * 10 + i) * 0.6; b.userData[-1].rotation.y = f; b.userData[1].rotation.y = -f; b.lookAt(cam.position); b.visible = t < 53; });
  }
  function focusDist(t) {
    let p;
    if (t < 37.9) p = ze.group.position.clone().add(V3(0, 1, 0));
    else if (t < 42.5) p = V3(-6, 3, 2);
    else if (t < 46) p = V3(...ghostPath(t)).add(V3(0, 1, 0));
    else if (t < 53.5) p = cop.group.position.clone().add(V3(0, 1, 0));
    else p = V3(...ghostPath(t)).add(V3(0, 1, 0));
    return cam.position.distanceTo(p);
  }

  return {
    render(t) {
      update(t);
      if (post) post.render(t, focusDist(t), t > 38 && t < 53 ? 0.0003 : 0.0007);
      else renderer.render(scene, cam);
    },
  };
}
