// «Убежище от зомби» — стиль 5: дерево, платформа, колонка на соседнем дереве, магазин, дом на дереве с грядками и фильтром дождевой воды.
//   scripts/render_parallel.sh stories/zombie_tree renders/zombie_tree_1080x1920.mp4 34 --w 1080 --h 1920 --q final --seed 5
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov"; рывки: node scripts/check_motion.js stories/zombie_tree 34
import * as THREE from 'three';
import { seg, smooth, clamp, lerp, wobble, rng, hash, easeOut } from '../lib.js';
import { pbr, realReady, makeRealTree, realHouse } from '../real.js';
import { makeGround, makeGrassTufts, makeHills, makeForestBelt, makeNightSky } from '../real_scene.js';
import { makeHouse } from './tornado_models.js';
import { charactersReady } from '../characters.js';
import { loadModel, modelReady } from '../models.js';
import { HUDBase } from '../hud2d.js';
import { makeActor, cleanHUD, STYLE5 } from '../style5.js';
import { makeStage5, camera5, path5, play5 } from '../stage5.js';
import { makeZombie, ZFACE } from '../zombie5.js';
import { makeCrowd } from '../crowd5.js';
import { iconPlates } from '../plates5.js';
import { climb5, limbIK } from '../climb5.js';
import * as TM from './zombie_tree_models.js';

export const DURATION = 34;
const WORDS = [[0, 'Если'], [0.36, 'на'], [0.52, 'вас'], [0.64, 'движется'], [1.1, 'огромная'], [1.68, 'толпа'], [2.02, 'зомби,'], [2.5, 'вы'], [2.68, 'заберётесь'], [3.16, 'на'], [3.32, 'дерево.'], [3.8, 'Но'], [3.9, 'со'], [4.08, 'временем'], [4.46, 'ветка'], [4.78, 'сломается,'], [5.5, 'и'], [5.58, 'вы'], [5.74, 'упадёте'], [6.2, 'прямо'], [6.54, 'к'], [6.64, 'ним'], [6.8, 'в'], [7.02, 'лапы.'],
  [7.38, 'Поэтому'], [7.72, 'вы'], [7.9, 'строите'], [8.12, 'небольшую'], [8.52, 'платформу,'], [9.04, 'где'], [9.18, 'можете'], [9.5, 'спокойно'], [9.98, 'сидеть'], [10.28, 'и'], [10.42, 'отдыхать.'], [10.92, 'Но'], [11.06, 'зомби'], [11.38, 'могут'], [11.6, 'стоять'], [11.9, 'хоть'], [12.08, 'целыми'], [12.52, 'сутками,'], [13.02, 'а'], [13.14, 'у'], [13.26, 'вас'], [13.42, 'заканчивается'], [14.0, 'еда.'],
  [14.42, 'Поэтому'], [14.8, 'вы'], [14.98, 'устанавливаете'], [15.54, 'колонку'], [15.94, 'с'], [16.04, 'громкой'], [16.38, 'музыкой'], [16.74, 'на'], [16.92, 'соседнем'], [17.34, 'дереве,'], [17.84, 'чтобы'], [18.02, 'зомби'], [18.32, 'отвлекались.'], [19.06, 'В'], [19.16, 'это'], [19.3, 'время'], [19.56, 'вы'], [19.76, 'быстро'], [20.12, 'забираете'], [20.6, 'все'], [20.78, 'припасы'], [21.26, 'из'], [21.42, 'соседнего'], [21.88, 'магазинчика.'],
  [22.68, 'Позже'], [22.94, 'вы'], [23.12, 'расширяете'], [23.7, 'свой'], [23.88, 'домик'], [24.18, 'на'], [24.4, 'дереве,'], [24.84, 'добавляете'], [25.22, 'грядки'], [25.6, 'с'], [25.76, 'едой'], [26.02, 'и'], [26.28, 'устройство,'], [26.88, 'которое'], [27.06, 'фильтрует'], [27.56, 'дождевую'], [28.14, 'воду.'], [28.44, 'И'], [28.68, 'поздравляю!'], [29.46, 'У'], [29.56, 'вас'], [29.76, 'получилось'], [30.2, 'отличное'], [30.86, 'убежище'], [31.36, 'от'], [31.52, 'зомби!'], [32.12, 'Подпишись!']];
const KEY = new Set(['толпа', 'зомби,', 'дерево.', 'сломается,', 'лапы.', 'платформу,', 'сутками,', 'еда.', 'колонку', 'музыкой', 'отвлекались.', 'припасы', 'магазинчика.', 'домик', 'грядки', 'фильтрует', 'поздравляю!', 'убежище', 'Подпишись!']);
// планы (склейки) — сцена полностью определяется номером плана
const C = { HOOK: 0, CLIMB: 2.5, SIT: 3.8, CRACK: 4.44, SLIP: 5.14, BELOW: 5.7, HANDS: 6.3, BUILD: 7.38, REST: 9.02, DAYS: 10.92, FOOD: 13.02, CARRY: 14.42, BOX: 15.5, LURE: 16.9, DOWN: 19.04, RUN: 19.95, RACK: 20.76, OUT: 21.9, GROW: 22.68, BEDS: 24.82, FILTER: 26.26, WIN: 28.42 };
const PY = 3.4, S = 0.85, B0 = [6.4, -0.4], SH = [-9.6, -1.4], PI = Math.PI;

export async function init(renderer, W, H) {
  const st = await makeStage5(renderer, W, H, { sunDir: [-5, 7.5, 7], bounce: 0xa9b070, fog: [0xbccad2, 40, 330], shadow: 12 }), { scene, cam } = st;
  try { await document.fonts.load('800 60px Mont'); } catch { /* шрифт грузит HUD */ }
  // ---------- мир ----------
  makeGround(scene, { color: 0x8aae62 }); const road = new THREE.Mesh(new THREE.PlaneGeometry(160, 5.4), pbr('asphalt_02', [40, 1.35])); road.rotation.x = -PI / 2; road.position.set(0, 0.014, 10.6); road.receiveShadow = true; scene.add(road);
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 7), pbr('rectangular_paving', [3.4, 4.2], { color: 0xc9c0b0 })); p.rotation.x = -PI / 2; p.position.set(SH[0], 0.016, SH[1] + 5.9); p.receiveShadow = true; scene.add(p); }
  const tufts = makeGrassTufts(scene, { count: 26000, center: [-1, 0], radius: 24, spread: 9, avoid: [[SH[0], SH[1] + 3, 3, 7], [0, 10.6, 60, 2.9], [0, 0, 0.7, 0.7]] }); st.hide.push(tufts); tufts.material.userData.vivid = true; tufts.material.color.set(0xb9c49a);
  const shade = (o) => { o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return o; }, put = async (id, x, y, z, ry = 0, o = {}, par = scene) => { const m = await loadModel(id, o); m.position.set(x, y, z); m.rotation.y = ry; shade(m); par.add(m); return m; };
  const treeA = TM.makeBigTree({ seed: 3, branches: [[-2.4, 1.95, 1.8, 0.11, 0.28], [2.5, 5.5, 1.7, 0.11, 0.6]] }); scene.add(treeA);
  const treeB = TM.makeBigTree({ h: 8, r: 0.34, cy: 7.2, crown: [2.7, 1.7, 2.6], n: 1100, seed: 8 }); treeB.position.set(B0[0], 0, B0[1]); treeB.rotation.y = 1; scene.add(treeB);
  const trees = []; [[-5, -12, 7.5], [4, -13, 7], [11, -9, 7.6], [-15.5, -8, 7.2], [14, 2, 7], [-17, 6, 6.6], [-9, -19, 8], [0.5, -21, 8], [9, -20, 7.6], [18, -14, 8], [-22, -14, 8], [20, 9, 7], [-6, 21, 7], [6, 22, 7.4], [16, 20, 7], [-18, 20, 7.6], [27, -4, 8], [-29, 2, 8], [0, 34, 8], [-26, 30, 8], [24, 32, 8]].forEach(([x, z, h], i) => { const t = makeRealTree(h, i + 2); t.position.set(x, 0, z); t.rotation.y = i * 1.3; scene.add(t); trees.push(t); });
  for (const [x, z, ry, wc, rc, sd] of [[-21, 17, 2.4, '#c9dbe0', '#5a3a30', 1], [15, 17, PI + 0.3, '#e6b9a0', '#7a3a2a', 2], [24, -10, -0.7, '#e8d2a0', '#8a3a2a', 5]]) { const h = realHouse(makeHouse(8, 6, 3.4, wc, rc, sd, 1), wc); h.position.set(x, 0, z); h.rotation.y = ry; shade(h); scene.add(h); }
  for (const [x, z, h] of [[-4.5, -5.5, 0.9]]) await put('shrub_01', x, 0, z, x, { height: h });
  await put('boulder_01', 4.2, -0.1, -3.4, 0.6, { height: 0.8 }); await put('dead_tree_trunk', -4.6, 0, 4.6, 0.5);
  makeHills(scene); makeForestBelt(scene, { dist: [120, 200], count: 330 }); // 1400 крон = 1,8 млн треугольников: кадр считался в 4 раза дольше
  const shop = await TM.makeShop(); shop.position.set(SH[0], 0, SH[1]); scene.add(shop); await put('metal_trash_can', SH[0] + 3.3, 0, SH[1] + 2.6, 0.2, { height: 0.85 }); await put('street_lamp_01', SH[0] - 3.3, 0, SH[1] + 4.2, PI / 2, { height: 3.9 });
  const rack = TM.makeRackOpen(1.7), RK = [SH[0] - 0.75, 0.05, SH[1] + 0.45]; rack.position.set(...RK); scene.add(rack); const cans = rack.userData.cans, canHome = cans.map((c) => c.position.clone());

  // ---------- постройки на дереве ----------
  const wood = TM.wood, G = (...c) => { const g = new THREE.Group(); if (c.length) g.add(...c); scene.add(g); return g; };
  const branch = TM.makeBreakBranch(); branch.position.set(0.2, 3.0, 0.1); branch.rotation.y = -0.22; scene.add(branch); const { part, spl } = branch.userData;
  const deck = TM.makeDeck(-1.9, 1.9, -1.1, 1.9, PY, { hole: [0, 0, 0.4] }); scene.add(deck); const HZ = 0.6; deck.children.forEach((c, i) => { const d = c.position.z - HZ, s = Math.sign(d); c.userData.o = Math.abs(d) < 0.5 ? -9 : Math.abs(d) * 5 + (i % 2) * 0.4; c.userData.from = [0.3, 0.45, 1.7 * s]; c.userData.spin = 0.1; }); /* доски под героем уже лежат, остальные заезжают снаружи */
  const brace = (x, z) => TM.beam([Math.sign(x) * 0.28, 2.0, z * 0.12], [x, PY - 0.17, z], 0.1, wood(3)), deckSup = G(TM.box(3.8, 0.12, 0.12, wood(3), 0, PY - 0.11, -0.62), TM.box(3.8, 0.12, 0.12, wood(3), 0, PY - 0.11, 0.62), TM.box(3.8, 0.12, 0.12, wood(3), 0, PY - 0.11, 1.66), brace(1.5, -0.62), brace(-1.5, -0.62), brace(1.5, 0.62), brace(-1.5, 0.62), TM.beam([0, 2.3, 0.3], [0, PY - 0.17, 1.66], 0.1, wood(3)));
  const deckB = G(TM.makeDeck(5.35, 7.45, -1.45, 0.75, PY, { hole: [B0[0], B0[1], 0.36], k: 1 }), TM.box(2.1, 0.12, 0.12, wood(3), 6.4, PY - 0.11, -1.0), TM.box(2.1, 0.12, 0.12, wood(3), 6.4, PY - 0.11, 0.3), ...[-1, 1].flatMap((s) => [-1.0, 0.3].map((z) => TM.beam([6.4 + s * 0.24, 2.3, B0[1] + (z - B0[1]) * 0.2], [6.4 + s * 0.85, PY - 0.17, z], 0.09, wood(3)))));
  const bridge = G(...[-0.21, 0, 0.21].map((z, i) => TM.box(3.62, 0.06, 0.2, wood(i % 2), 3.62, PY + 0.03, 0.1 + z)), ...[2.4, 3.6, 4.8].map((x) => TM.box(0.09, 0.05, 0.66, wood(3), x, PY - 0.03, 0.1)));
  const ladder = TM.makeRopeLadder(3.35); ladder.position.set(-1.97, PY, 0.75); ladder.rotation.y = PI / 2; scene.add(ladder);
  // расширение: боковые настилы на столбах, домик, перила, гирлянда
  const post = (x, z) => TM.box(0.14, PY - 0.05, 0.14, wood(3), x, (PY - 0.05) / 2, z);
  const ext = G(post(-4.6, -0.95), post(-4.6, 1.75), post(3.6, -0.95), post(3.6, 1.75), TM.beam([-4.6, 2.3, 1.75], [-3.6, PY - 0.1, 1.75], 0.09, wood(3)), TM.beam([3.6, 2.3, 1.75], [2.6, PY - 0.1, 1.75], 0.09, wood(3)), ...[-0.95, 1.75].flatMap((z) => [TM.box(2.85, 0.12, 0.12, wood(3), -3.3, PY - 0.11, z), TM.box(1.85, 0.12, 0.12, wood(3), 2.8, PY - 0.11, z)]), ...TM.makeDeck(-4.72, -1.91, -1.1, 1.9, PY, { k: 1, w: 0.23 }).children, ...TM.makeDeck(1.91, 3.72, -1.1, 1.9, PY, { k: 1, w: 0.23 }).children);
  const cabin = TM.makeCabin(2.45, 2.35); cabin.position.set(-3.38, PY, 0.12); scene.add(cabin);
  const rails = TM.makeRail([[-1.95, PY, 1.84], [3.66, PY, 1.84], [3.66, PY, 0.55]]); rails.add(...TM.makeRail([[3.66, PY, -0.35], [3.66, PY, -1.04], [-1.95, PY, -1.04]]).children); scene.add(rails);
  const bulbs = G(); { const pts = [[-2.0, 5.5, 1.5], [-0.9, 5.05, 1.85], [0.3, 5.25, 1.95], [1.9, 4.95, 1.95], [3.66, 5.35, 1.84]], c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); bulbs.add(new THREE.Mesh(new THREE.TubeGeometry(c, 60, 0.008, 6), new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.8 }))); const gm = new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb84a, emissiveIntensity: 1.6 }); for (let i = 0; i < 15; i++) { const p = c.getPointAt((i + 0.5) / 15), b = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 10), gm); b.position.set(p.x, p.y - 0.05, p.z); bulbs.add(b); } bulbs.add(TM.box(0.07, 2.05, 0.07, wood(1), 3.66, PY + 1.0, 1.84)); }
  const sign = TM.makeSign('ПОДПИШИСЬ', 1.9, 0.5); sign.position.set(2.55, PY + 0.42, 1.91); scene.add(sign);
  const bedA = TM.makeBed(1.45, 0.7, 'carrot', 1), bedB = TM.makeBed(1.45, 0.62, 'tomato', 2), bedC = TM.makeBed(1.3, 0.62, 'cabbage', 3); bedA.position.set(2.82, PY, 1.4); bedB.position.set(2.82, PY, -0.68); bedC.position.set(1.1, PY, 1.44); scene.add(bedA, bedB, bedC); const beds = [bedA, bedB, bedC];
  const filter = TM.makeFilter(); filter.position.set(1.3, PY, -0.5); scene.add(filter);
  const rain = TM.makeRain(1100); scene.add(rain); st.hide.push(rain);
  // предметы
  const chair = await put('plastic_monobloc_chair_01', 0.75, PY, 0.8), crateE = TM.makeCrateOpen(0.52, 0.28, 0.4); scene.add(crateE); const emptyCans = [[0.42, 1.5, 1], [0.14, 1.62, 0], [-0.95, 1.45, 1]].map(([x, z, l], i) => { const c = TM.makeCan(['#c8371f', '#2f7a3f', '#d99a1c'][i], ['БОБЫ', 'СУП', 'ТУНЕЦ'][i]); c.scale.setScalar(1.35); c.position.set(x, PY + (l ? 0.058 : 0), z); if (l) { c.rotation.set(0, 0.6 + i, PI / 2, 'YXZ'); } scene.add(c); return c; });
  const boom = await put('boombox', 0, 0, 0, 0, { width: 0.72 }), crateF = TM.makeCrateOpen(0.52, 0.3, 0.38); scene.add(crateF); const inF = new THREE.Group(); crateF.add(inF); { const cl = ['#c8371f', '#2f7a3f', '#d99a1c', '#2a5f9a', '#7a3a7a'], nm = ['БОБЫ', 'СУП', 'ТУНЕЦ', 'ГОРОХ', 'РАГУ']; for (let i = 0; i < 15; i++) { const c = TM.makeCan(cl[i % 5], nm[i % 5]); c.scale.setScalar(1.3); c.position.set(-0.19 + (i % 5) * 0.095, 0.02 + 0.13 * (hash(i) > 0.55), -0.12 + Math.floor(i / 5) * 0.12); inF.add(c); } }
  const hammer = await put('sledgehammer_01', 0, 0, 0, 0, { height: 0.42 }), wcan = await put('watering_can_metal_01', 0, 0, 0, 0, { height: 0.26 }), hcan = TM.makeCan('#c8371f', 'БОБЫ'); hcan.scale.setScalar(1.1); scene.add(hcan);
  const drops = Array.from({ length: 26 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), new THREE.MeshStandardMaterial({ color: 0xa8dcf6, roughness: 0.05, emissive: 0x6ab4dc, emissiveIntensity: 0.25 })); m.scale.y = 2.2; scene.add(m); return m; });
  const chips = Array.from({ length: 34 }, (_, i) => { const m = TM.box(0.05 + 0.06 * hash(i), 0.012, 0.018, wood(0)); scene.add(m); return m; });
  const lamp = new THREE.PointLight(0xffb566, 0, 9, 1.8); lamp.position.set(1.35, PY + 1.35, 1.3); scene.add(lamp); const lant = await put('Lantern_01', 1.5, PY, 1.55, 0, { height: 0.34 });
  const sky = makeNightSky(scene); st.hide.push(sky.mesh); st.vivid();

  // ---------- люди ----------
  const hero = await makeActor({ model: 'hero', height: 1.8, scale: S, outfit: { top: '#e08a1e', bottom: '#2f4a6b', shoes: '#e8e4da' } }); hero.group.scale.setScalar(S); hero.group.rotation.order = 'YXZ'; scene.add(hero.group);
  const Z = []; for (const [a, b] of [[{ model: 'businessman', dye: { Suit: '#39414f', Pants: '#2c323c', Tie: '#6b1a16' }, hair: '#1d1712' }, { seed: 1, skin: 'green' }], [{ model: 'man', outfit: false }, { seed: 2, skin: 'grey' }], [{ model: 'builder', outfit: false }, { seed: 7, skin: 'grey' }], [{ model: 'businesswoman', height: 1.7, outfit: false, hair: '#2a211c' }, { seed: 3, skin: 'blue' }], [{ model: 'teen', height: 1.74, outfit: false }, { seed: 6, skin: 'green' }], [{ model: 'woman2', height: 1.7, outfit: false }, { seed: 8, skin: 'blue' }],
    [{ model: 'soldier2', outfit: false }, { seed: 10, skin: 'green' }], [{ model: 'woman', height: 1.72, outfit: false }, { seed: 5, skin: 'green' }], [{ model: 'guy', outfit: false }, { seed: 4, skin: 'grey' }], [{ model: 'hoodie', outfit: false }, { seed: 9, skin: 'grey' }]]) { const z = await makeZombie({ height: 1.8, scale: S, ...a }, b); z.group.scale.setScalar(S); scene.add(z.group); Z.push(z); }
  const crowd = makeCrowd(Z, 2), N = 20, WC = ['InjuredWalk', 'DrunkWalk', 'InjuredWalk1', 'InjuredWalking'], RJ = rng(41);
  // места: кольцо вокруг дерева (8 + 12) и клин позади бегущего героя
  const ring = Array.from({ length: N }, (_, i) => { const inn = i < 8, a = inn ? i / 8 * PI * 2 + 0.2 : (i - 8) / 12 * PI * 2 + 0.05, r = (inn ? 1.45 : 2.45) + (RJ() - 0.5) * 0.24; return { a: a + (RJ() - 0.5) * 0.14, r }; });
  const wedge = Array.from({ length: N }, (_, i) => { const row = [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4][i], n = [3, 4, 5, 4, 4][row], j = i - [0, 3, 7, 12, 16][row]; return { x: (j - (n - 1) / 2) * 0.98 + (RJ() - 0.5) * 0.25, z: -row * 1.15 - (row ? RJ() * 0.4 : Math.abs(j - 1) * 0.45) }; });
  const POSTS = [[-4.6, 1.75], [-4.6, -0.95], [3.6, 1.75], [3.6, -0.95]];
  const around = (cx, cz, dr = 0, sq = 1) => ring.map(({ a, r }, i) => { const x = cx + Math.cos(a) * (r + dr) * sq, z = cz + Math.sin(a) * (r + dr); return { x, z, ry: Math.atan2(cx - x, cz - z) + (hash(i) - 0.5) * 0.3, s: 0.96 + hash(i * 3) * 0.08 }; });

  // ---------- пути героя ----------
  const R1 = path5([[-3.2, -1.7, -28.4], [0, -1.8, -11.6], [1.4, -2.3, -4.6], [3.4, -3.6, 5.4]]), RB = path5([[14.0, 2.2, 0.1], [15.7, 5.75, 0.1]], { ry0: PI / 2, ry1: PI / 2 }), RD = path5([[19.72, -2.32, 0.75], [19.95, -2.7, 0.95], [20.35, -4.4, 2.3]]), RS = path5([[19.4, -4.6, 3.0], [20.2, -6.6, 3.9], [21.2, SH[0] - 0.6, SH[1] + 3.3]]), RO = path5([[21.75, SH[0] - 1.6, SH[1] + 1.5], [22.9, SH[0] + 0.5, SH[1] + 7.2]]);
  { const A = hero.face.A; hero.group.traverse((m) => { const C = m.isSkinnedMesh && m.geometry.attributes.color; if (!C || C.count !== A.S.n) return; // стенки ноздрей темнее: свет проходит сквозь нос модели
    for (const [i, b] of A.vmap) { const x = A.base[b * 3], y = A.base[b * 3 + 1], d = A.DM.at(x, y) - A.base[b * 3 + 2]; if (Math.abs(x) < 0.22 && y > -0.645 && y < -0.48 && d > 0.09) C.setXYZ(i, 0.16, 0.07, 0.06); else if (Math.abs(x) < 0.14 && y > -0.66 && y < -0.5 && d > 0.015) C.setXYZ(i, 0.62, 0.5, 0.46); } C.needsUpdate = true; }); }
  const SEAT_Y = 3.36, SEAT_Z = 0.47; // таз — над осью ветки (z ≈ 0,5), иначе сидит на краю бёдер и висит
  const FALL = (t) => { const u = clamp((t - 5.16) / (6.42 - 5.16)); return [1.97, lerp(SEAT_Y - 0.33, 1.98, Math.pow(u, 1.7)) + (t > 6.42 ? 0.05 * Math.sin((t - 6.42) * 9) : 0), lerp(SEAT_Z, 0.2, smooth(clamp(u * 1.3)))]; };

  // ---------- мимика ----------
  const FACE = [[-1, 'fear', { k: 1 }], [0.5, 'shout', { mix: 0.2 }], [C.CLIMB, 'fear', {}], [C.SIT, 'tired', { mix: 0.01 }], [4.5, 'surprise', { mix: 0.1, look: [0.5, -0.5] }], [C.SLIP, 'shout', { mix: 0.1 }], [C.BUILD, 'think', { mix: 0.01 }], [C.REST, 'smile', { mix: 0.01 }], [9.9, 'joy', { mix: 0.4 }], [C.DAYS, 'think', { mix: 0.01 }], [C.FOOD, 'sad', { mix: 0.01, k: 1, look: [0, 0.3] }], [14.0, 'pain', { mix: 0.2 }], [C.CARRY, 'think', { mix: 0.01 }], [C.BOX, 'smile', { mix: 0.01, look: [0, -0.4] }], [16.15, 'joy', { mix: 0.15 }], [C.DOWN, 'fear', { mix: 0.01, k: 0.6 }], [C.RUN, { browDown: 0.35, jaw: 0.35, stretch: 0.2 }, { mix: 0.01 }], [C.RACK, { browUp: 0.5, wide: 0.4, smile: 0.5, jaw: 0.3 }, { mix: 0.01, look: [0, -0.3] }], [C.OUT, 'joy', { mix: 0.01 }], [C.GROW, 'smile', { mix: 0.01 }], [C.BEDS, 'smile', { mix: 0.01, look: [0, -0.5] }], [C.FILTER, 'joy', { mix: 0.01, look: [0, -0.2] }], [C.WIN, 'joy', { mix: 0.01 }]];

  // ---------- камера ----------
  const h1 = (dx, y, dz) => (t) => { const p = R1.at(t); return [p.x + dx, y, p.z + dz]; }, hs = (dx, y, dz) => (t) => { const p = RS.at(t); return [p.x + dx, y, p.z + dz]; }, hb = (dx, y, dz) => (t) => { const p = RB.at(t); return [p.x + dx, y, p.z + dz]; }, ho = (dx, y, dz) => (t) => { const p = RO.at(t); return [p.x + dx, y, p.z + dz]; }, cl = (dx, dy, dz) => (t) => [dx, climbY(t) + dy, dz], zl = (dx, y, dz) => (t) => [WX + dx, y, wz(t) + dz];
  const climbY = (t) => lerp(0.35, 1.95, seg(t, C.CLIMB, C.SIT)), WX = -1.8, WZ0 = R1.at(0).z - 0.75, wz = (t) => WZ0 + 2.5 * t;
  const RX = RK[0], RZ = RK[2];
  const CK = [[C.CLIMB, cl(2.7, 0.5, 3.5), cl(0.1, 0.55, 0.4), 46, 'cut'], [3.78, cl(2.2, 1.0, 3.7), cl(0.1, 0.75, 0.4), 46],
    [C.SIT, [2.7, 3.2, 5.3], [1.75, 3.55, 0.2], 40, 'cut'], [4.42, [2.5, 3.4, 4.7], [1.8, 3.55, 0.2], 38], [C.CRACK, [1.3, 3.6, 4.5], [1.68, 3.45, 0.3], 41, 'cut'], [5.12, [1.25, 3.5, 4.1], [1.68, 3.3, 0.3], 41],
    [C.SLIP, [3.4, 2.6, 5.4], [1.8, 2.9, 0.2], 44, 'cut'], [5.68, [3.0, 2.2, 5.0], [1.8, 2.6, 0.2], 44], [C.BELOW, [2.35, 0.55, 1.9], [1.9, 2.7, 0.25], 62, 'cut'], [6.28, [2.2, 0.6, 1.7], [1.92, 2.5, 0.25], 60], [C.HANDS, [2.1, 5.3, 1.5], [1.95, 1.6, 0.35], 44, 'cut'], [7.36, [2.05, 3.6, 1.0], [1.95, 1.6, 0.25], 44],
    [C.BUILD, [3.6, 5.6, 6.6], [0, 3.3, 0.3], 42, 'cut'], [9.0, [2.4, 5.2, 6.2], [-0.2, 3.5, 0.4], 40], [C.REST, [1.9, 2.1, 6.3], [0.75, 2.5, 0.8], 42, 'cut'], [9.95, [1.7, 4.2, 5.0], [0.75, 4.05, 0.8], 38], [10.9, [1.4, 4.4, 4.4], [0.75, 4.1, 0.8], 36],
    [C.DAYS, [3.0, 2.4, 9.6], [0.1, 2.75, 0], 44, 'cut'], [13.0, [1.4, 2.7, 8.9], [0.1, 2.75, 0], 44], [C.FOOD, [-0.35, 4.95, 3.05], [-0.4, 4.05, 0.7], 42, 'cut'], [14.4, [-0.3, 4.75, 2.65], [-0.4, 4.15, 0.7], 40],
    [C.CARRY, hb(1.6, 4.3, 5.0), hb(0.2, 4.05, 0), 42, 'cut'], [15.48, hb(1.0, 4.6, 4.6), hb(0.1, 4.1, 0), 42], [C.BOX, [6.6, 4.25, 3.6], [6.15, 3.95, 0.4], 42, 'cut'], [16.4, [6.4, 4.1, 3.1], [6.1, 3.95, 0.4], 40], [16.95, [10.4, 6.4, 9.6], [3.9, 2.5, 0], 50, 'whip'],
    [17.7, [10.2, 6.2, 9.4], [3.9, 2.4, 0], 50], [19.02, [9.4, 5.4, 9.2], [4.3, 2.3, 0], 48], [C.DOWN, [-5.6, 2.4, 5.2], [-2.3, 2.1, 0.75], 42, 'cut'], [19.93, [-5.8, 1.3, 4.9], [-2.5, 1.2, 0.85], 42], [C.RUN, hs(-2.6, 1.5, 3.9), hs(-0.2, 1.2, 0), 46, 'cut'], [20.74, hs(0.4, 1.6, 4.4), hs(-0.6, 1.5, -0.4), 48],
    [C.RACK, [RX + 0.12, 1.42, RZ - 1.62], [RX, 1.28, RZ + 0.7], 46, 'cut'], [21.88, [RX - 0.12, 1.4, RZ - 1.4], [RX, 1.28, RZ + 0.7], 44], [C.OUT, ho(0.9, 1.3, 4.3), ho(0, 1.5, 0), 48, 'cut'], [22.66, ho(0.3, 1.2, 3.7), ho(0, 1.4, 0), 46],
    [C.GROW, [3.0, 4.6, 14.2], [-0.6, 3.3, 0], 50, 'cut'], [24.8, [8.6, 5.8, 11.8], [-0.7, 3.4, 0], 50], [C.BEDS, [4.5, 5.5, 4.5], [2.35, 4.0, 1.1], 40, 'cut'], [26.24, [4.0, 5.2, 4.1], [2.3, 4.05, 1.1], 40], [C.FILTER, [2.5, 5.2, 3.7], [0.98, 4.38, -0.3], 45, 'cut'], [28.4, [2.1, 4.8, 3.3], [1.02, 4.28, -0.35], 43],
    [C.WIN, [0.3, 4.6, 5.4], [0.05, 4.55, 1.2], 38, 'cut'], [29.3, [0.5, 4.5, 6.2], [0.05, 4.4, 1.0], 40], [31.9, [7.0, 6.0, 13.0], [-0.55, 3.1, 0], 50], [34.2, [6.2, 5.8, 12.4], [-0.45, 3.2, 0], 49]];
  // начало — ОДНО непрерывное движение без склеек: камера отъезжает перед бегущим героем, пропускает его мимо, поднимается над толпой и мягко наезжает на первого зомби
  const S5 = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); }, camHook = (t, cam, blur) => { const h = R1.at(t), k = S5(seg(t, 0.3, 1.9)), q = S5(seg(t, 1.0, 2.75)), b = S5(seg(t, 0.35, 1.45)) * (1 - S5(seg(t, 1.35, 2.7))), mix = (a, c) => a.map((v, i) => lerp(v, c[i], k));
    const pos = mix([h.x + 0.75, 1.28, h.z + 2.55 + 0.35 * t], [WX + lerp(1.7, 0.35, q), lerp(1.55, 1.42, q) + 1.5 * b, wz(t) + lerp(6.4, 2.35, q)]), tg = mix([h.x + 0.05, 1.32, h.z], [WX, lerp(1.0, 1.42, q), wz(t) - 0.6]);
    cam.position.set(...pos); cam.up.set(0, 1, 0); cam.lookAt(...tg); cam.fov = lerp(50, 42, S5(seg(t, 0.4, 2.5))); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if (blur) blur.enabled = false; return { pos, target: tg, fov: cam.fov }; };
  const cam5 = camera5(CK, { beats: [4.78, 16.12] }), camAt = (t, cam, blur) => (t < C.CLIMB - 1e-6 ? camHook(t, cam, blur) : cam5(t, cam, blur));
  const hud = iconPlates(cleanHUD(new HUDBase(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 32.9, subY: 0.79 })));
  await Promise.all([realReady(), charactersReady(), modelReady()]);
  const v = new THREE.Vector3(), v2 = new THREE.Vector3(), base = { sunI: st.sun.intensity, sunC: st.sun.color.clone(), hemiI: st.hemi.intensity, env: scene.environmentIntensity, bg: scene.backgroundIntensity, fog: scene.fog.color.clone(), sat: st.grade.uniforms.sat.value }, moonC = new THREE.Color(0x9db8ff), goldC = new THREE.Color(0xff9a50), fogN = new THREE.Color(0x141c2c), fogR = new THREE.Color(0x8d9aa6);
  const pin = (x, y, z) => { hero.B.Hips.getWorldPosition(v); hero.group.position.add(v2.set(x, y, z).sub(v)); hero.group.updateMatrixWorld(true); }; // таз — точно в точку (сидит, падает)
  const mid = (o, dy = 0, fwd = 0) => { hero.hands[0].getWorldPosition(v); hero.hands[1].getWorldPosition(v2); o.position.copy(v).add(v2).multiplyScalar(0.5); o.position.y += dy; o.rotation.set(0, hero.group.rotation.y, 0); o.position.x += Math.sin(hero.group.rotation.y) * fwd; o.position.z += Math.cos(hero.group.rotation.y) * fwd; };
  const carry = (a = 0.75, e = 1.05, z = 0.05) => { hero.pose({ armR: [a, z, 0], armL: [a, z, 0], elbowR: e, elbowL: e }); }, at = (x, y, z, ry) => { hero.group.position.set(x, y, z); hero.group.rotation.set(0, ry, 0); }, onPath = (P, t) => { const p = P.at(t); at(p.x, 0, p.z, p.ry); };
  // кисть i в точку (мир); ящик, колонка — стоят перед телом, обе руки держат их за бока
  const handTo = (i, x, y, z) => { const n = i ? 'Left' : 'Right', a = hero.group.rotation.y, q = i ? 1 : -1; limbIK(hero.B[n + 'Arm'], hero.B[n + 'ForeArm'], hero.B[n + 'Hand'], new THREE.Vector3(x, y, z), new THREE.Vector3(Math.cos(a) * q * 0.7 - Math.sin(a) * 0.4, -1, -Math.sin(a) * q * 0.7 - Math.cos(a) * 0.4)); };
  const holdBox = (o, w, up, fwd, dy) => { const a = hero.group.rotation.y, sn = Math.sin(a), cs = Math.cos(a), H0 = hero.B.Hips.getWorldPosition(new THREE.Vector3()), x = hero.group.position.x + sn * fwd, z = hero.group.position.z + cs * fwd, y = H0.y + up; o.position.set(x, y, z); o.rotation.set(0, a, 0); for (const i of [0, 1]) { const q = i ? 1 : -1; handTo(i, x + cs * q * w - sn * 0.06, y + dy, z - sn * q * w - cs * 0.06); } };
  // предмет в кулаке: ось предмета Y — вдоль кулака (к большому пальцу), dir -1 — вверх дном
  const grasp = (o, i, palm = 0.045, dir = 1, along = 0) => { const h = hero.hands[i], q = h.getWorldQuaternion(new THREE.Quaternion()); h.getWorldPosition(o.position); o.position.add(v.set((i ? -1 : 1) * palm, -0.035, along).applyQuaternion(q)); o.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(v.set(1, 0, 0), dir * PI / 2)); };
  const inHand = (o, i, dx = 0, dy = 0, dz = 0) => { hero.hands[i].getWorldPosition(o.position); o.position.add(v.set(dx, dy, dz)); };

  return { render(t) {
    let shot = 'HOOK'; for (const k in C) if (t >= C[k] - 1e-6) shot = k; const is = (...n) => n.includes(shot), T0 = C[shot];
    // ================= ЗОМБИ =================
    const reach = !is('HOOK', 'LURE'); let list, wc = null, arms = 1, lift = 1; // wc — [клип, скорость] ходьбы; lift — руки вверх (1) или вперёд (0)
    if (is('HOOK')) { list = wedge.map((w, i) => ({ x: WX + w.x, z: wz(t) + w.z, ry: (hash(i + 5) - 0.5) * 0.16, s: 0.96 + hash(i * 3) * 0.08 })); wc = 2.5; lift = 0; }
    else if (is('CLIMB')) { const d = 1.5 * (1 - seg(t, C.CLIMB, C.SIT)); list = around(0, 0.1, d).map((q, i) => { const a = Math.atan2(q.z, q.x); return (a > 0.35 && a < 1.45 && Math.hypot(q.x, q.z) < 9) || (a > 1.2 && a < 1.95 && i < 8) ? { ...q, hide: true } : q; }); wc = 1.5 / 1.3; lift = 0.55; }
    else if (is('SIT', 'CRACK', 'SLIP', 'BELOW', 'HANDS')) { list = around(1.95, 0.25, is('HANDS') ? -0.55 : -0.35).map((q, i) => (Math.hypot(q.x, q.z) < 0.95 ? { ...q, hide: true } : q)); lift = is('HANDS') ? 0.62 : 1; }
    else if (is('LURE')) { const V0 = 1.15, w0 = 16.95; list = around(0, 0.1, 0.1).map((q, i) => { const a = i % 10 * 0.05, d = V0 * Math.max(0, t - w0 - a - 0.2), turn = smooth(seg(t, w0 + a - 0.3, w0 + a + 0.35)), tr = Math.atan2(B0[0] - q.x, (B0[1] + 0.8) * 0.3 - q.z * 0.3 + 0.001), blocked = q.x < 0 && Math.abs(q.z) < 1.25; const dd = blocked ? Math.min(d, Math.max(0, -q.x - 1.0 - (i >= 8 ? 0.95 : 0))) : d; return { ...q, hide: i === 15 /* догонял бы соседа */, x: q.x + dd, ry: q.ry + Math.atan2(Math.sin(PI / 2 - q.ry), Math.cos(PI / 2 - q.ry)) * turn }; }); wc = t > w0 + 0.1 ? 1.15 : null; lift = 0.35; arms = 1; }
    else if (is('DOWN', 'RUN', 'RACK', 'OUT', 'BOX', 'CARRY')) { list = is('CARRY', 'BOX') && t < C.LURE ? around(is('CARRY') ? 1.4 : 0, 0.1) : around(B0[0], B0[1], 0.05); }
    else if (is('GROW', 'BEDS', 'FILTER', 'WIN')) list = around(0, 0.4, 0.5, 1.35).map((q) => { for (const [x, z] of POSTS) { const dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz); if (d < 0.6) { q.x = x + dx / d * 0.6; q.z = z + dz / d * 0.6; } } return q; });
    else list = around(0, 0.1);
    list = list.map((q) => ([[0, 0], B0].some(([x, z]) => Math.hypot(q.x - x, q.z - z) < 0.85) ? { ...q, hide: true } : q)); const back = is('CRACK'); crowd.set(back ? [] : list);
    Z.forEach((z, i) => { if (!z.group.visible) return; const w = Math.sin(t * (1.9 + hash(i) * 1.2) + i * 2.1), w2 = Math.sin(t * (2.3 + hash(i + 9)) + i), up = lerp(1.35, 2.45 - (i % 4) * 0.16, lift);
      z.pose({ armR: [up + w * 0.22, 0.26 + 0.06 * w2, 0], armL: [up - 0.12 - w2 * 0.22, 0.26 - 0.06 * w, 0], elbowR: 0.2 + 0.12 * w2, elbowL: 0.26 - 0.12 * w, head: [lift > 0.8 ? -0.45 + 0.08 * w : 0.05 * w, 0.12 * w2, 0.06 * w] });
      if (wc) { const clip = WC[i % 4]; play5(z, t, [[-5 - i * 0.7, clip, { speed: wc / z.speed(clip), head: 0.4 }]]); } else play5(z, t, [[-5 - i * 0.9, ['Idle', 'Idle2', 'Idle3', 'Idle1'][i % 4], { head: 0.2 }]]); const k = i % 5 === 3 && lift < 0.8 ? 0.75 : 0.12; z.mo.armR = z.mo.armL = k; z.mo.spine = 0.8;
      z.face?.play(t, ZFACE, { seed: i + 3 }); z.sync(); });
    crowd.set(back ? [] : list);

    // ================= ГЕРОЙ =================
    hero.pose({}); hero.grip = [null, null]; let P = null, CL = null; hero.group.visible = true; const HO = (o, vis) => { o.visible = vis; };
    if (is('HOOK')) { onPath(R1, t); play5(hero, t, [[-5, 'Running2', { path: R1, head: 0.7 }]]); }
    else if (is('CLIMB')) { const y = climbY(t); at(0, y, TM.trunkR(y + 1.0) + 0.3, PI); hero.pose({ head: [-0.25, 0.5 * Math.sin((t - 2.6) * 3.2), 0], spine: [0.1, 0, 0] }); play5(hero, t, [[0, 'Idle', { head: 0.05, spine: 0.4 }]]); hero.grip = [0.55, 0.55]; CL = { y, step: 0.62, base: 0.05, hold: (sd, h, hand) => { const a = (sd ? -1 : 1) * (hand ? 0.95 : 0.5), q = TM.trunkR(h) + 0.0; return [Math.sin(a) * q, h, Math.cos(a) * q]; } }; }
    else if (is('SIT', 'CRACK')) { at(1.9, 3.2, 0.3, 0.1); hero.pose({ head: [0.1, 0.35 * Math.sin(t * 2.2), 0] }); play5(hero, t, [[-3, 'SittingIdle', { head: 0.3, ground: false }]]); const tl = easeOut(seg(t, 4.78, 5.0)); P = [1.95 + 0.02 * tl, SEAT_Y - 0.33 * tl, SEAT_Z]; hero.group.rotation.z = -0.2 * tl; }
    else if (is('SLIP', 'BELOW', 'HANDS')) { const f = FALL(t), k = smooth(seg(t, 5.2, 6.2)); hero.group.rotation.set(-1.45 * k, 0.1 + 0.25 * k, 0.12 * Math.sin(t * 5) * k); play5(hero, t, [[-3, 'SittingIdle', { ground: false }], [5.16, 'FallingIdle', { mix: 0.35, ground: false, head: 0.6 }]]); P = f; }
    else if (is('BUILD')) { at(-0.95, PY + 0.03, HZ, 1.15); const s = 0.5 + 0.5 * Math.sin((t - C.BUILD) * PI * 2 * 2.6); hero.pose({ armR: [0.75 + 1.25 * s, 0.1, 0], elbowR: 0.45 + 0.7 * s, armL: [0.75, 0.05, 0], elbowL: 0.35, head: [0.4, -0.15, 0], spine: [0.25, 0, 0] }); play5(hero, t, [[-3, 'KneelingIdle', { head: 0.1, spine: 0.5 }]]); hero.mo.armR = 0; hero.mo.armL = 0.2; hero.grip = [1.1, null]; }
    else if (is('REST', 'DAYS')) { at(0.75, PY, 0.95, 0.05); hero.pose({ head: [is('DAYS') ? 0.25 + 0.1 * Math.sin(t * 3) : -0.08, 0.12 * Math.sin(t), 0] }); play5(hero, t, [[-3, 'SittingIdle', { head: 0.35, ground: false }]]); P = [0.75, PY + 0.53, 0.78]; }
    else if (is('FOOD')) { at(-0.4, PY, 0.62, 0); const sh = 0.1 * Math.sin(t * 24) * smooth(seg(t, 13.3, 13.45)) * (1 - smooth(seg(t, 13.85, 14.0))); hero.pose({ armR: [1.2 + sh, 0.3, 0], elbowR: 1.0, armL: [0.55, 0.12, 0], elbowL: 0.6, head: [0.05 + 0.3 * smooth(seg(t, 13.95, 14.2)), -0.18, 0.05] }); play5(hero, t, [[-3, 'KneelingIdle', { head: 0.15 }]]); hero.mo.armR = 0; hero.grip = [0.9, null]; }
    else if (is('CARRY')) { const p = RB.at(t); at(p.x, PY + 0.06, p.z, PI / 2); carry(0.62, 1.15); play5(hero, t, [[-5, 'Walk', { path: RB, head: 0.6 }]]); hero.mo.armR = hero.mo.armL = 0; hero.grip = [0.5, 0.5]; }
    else if (is('BOX', 'LURE')) { const b = t > 16.12 ? 1 : 0; at(5.72, PY, -0.05, 0.75); const pr = smooth(seg(t, 15.5, 16.05)) * (1 - smooth(seg(t, 16.2, 16.5))); const TR = [[-3, 'KneelingIdle', {}], [16.3, 'Cheering', { mix: 0.45, off: 0.2 }]]; hero.pose({ armR: [0.75, 0.05, 0], elbowR: 0.25, head: [0.25 * (1 - seg(t, 16.2, 16.5)), 0.1, 0] }); play5(hero, t, TR); if (pr > 0) hero.mo.armR = 1 - pr; }
    else if (is('DOWN')) { const u = seg(t, C.DOWN, 19.72), y = lerp(1.3, 0, u); CL = { y, step: 0.6, base: 0.05, k: 1 - smooth(seg(t, 19.66, 19.84)), hold: (sd, h, hand) => [-1.97, h, 0.75 + (sd ? -1 : 1) * (hand ? 0.15 : 0.11)] }; if (t < 19.72) { at(-2.32, y, 0.75, PI / 2); hero.pose({ head: [0.3, -0.35, 0], spine: [0.08, 0, 0] }); play5(hero, t, [[0, 'Idle', { head: 0.05, spine: 0.4 }]]); hero.grip = [1.0, 1.0]; } else { onPath(RD, t); hero.group.rotation.y = PI / 2 + Math.atan2(Math.sin(RD.at(t).ry - PI / 2), Math.cos(RD.at(t).ry - PI / 2)) * smooth(seg(t, 19.7, 19.95)); play5(hero, t, [[0, 'Idle', {}], [19.72, 'Running2', { path: RD, mix: 0.2 }]]); } }
    else if (is('RUN')) { onPath(RS, t); play5(hero, t, [[-5, 'Running2', { path: RS, head: 0.7 }]]); }
    else if (is('RACK')) { at(RX, 0.05, RZ + 0.72, PI); const s = Math.sin((t - T0) * 12); hero.pose({ armR: [1.25 + 0.12 * s, -0.12 + 0.35 * Math.sin(t * 6), 0], elbowR: 0.35 + 0.3 * s, armL: [0.62, -0.08, 0], elbowL: 1.0, head: [0.12, 0.25 * Math.sin(t * 6), 0], spine: [0.1, 0.12 * Math.sin(t * 6), 0] }); play5(hero, t, [[-3, 'Idle', { head: 0.1, spine: 0.3 }]]); hero.mo.armR = hero.mo.armL = 0; hero.grip = [0.5, 0.5]; }
    else if (is('OUT')) { onPath(RO, t); carry(0.32, 1.25); play5(hero, t, [[-5, 'Run', { path: RO, head: 0.6 }]]); hero.mo.armR = hero.mo.armL = 0; hero.grip = [0.5, 0.5]; }
    else if (is('GROW')) { at(-0.9, PY, 1.0, 0.35); play5(hero, t, [[C.GROW - 0.3, 'Pointing', { head: 0.6 }], [24.1, 'Cheering', { mix: 0.3 }]]); }
    else if (is('BEDS')) { at(1.98, PY, 0.62, 0.95); const k = 0.06 * Math.sin(t * 5); hero.pose({ armR: [0.95 + k, 0.05, 0], elbowR: 0.35, armL: [0.2, 0.1, 0], elbowL: 0.3, head: [0.32, -0.05, 0], spine: [0.15, 0, 0] }); play5(hero, t, [[-3, 'Idle', { head: 0.1, spine: 0.4 }]]); hero.mo.armR = 0; hero.grip = [1.1, null]; }
    else if (is('FILTER')) { at(0.62, PY, 0.45, 1.75); hero.pose({ head: [0.2, 0.55, 0] }); play5(hero, t, [[C.FILTER - 0.5, 'Idle', { head: 0.1 }], [27.7, 'Clapping', { mix: 0.3, head: 0.2 }]]); }
    else { at(0.0, PY, 0.95, 0.02); play5(hero, t, [[C.WIN - 0.2, 'Cheering', { off: 0.3, head: 0.75 }], [31.0, 'Waving1', { mix: 0.35, head: 0.8 }]]); }
    hero.face.play(t, FACE, { seed: 2 }); hero.sync(); if (P) pin(...P); if (CL) climb5(hero, CL); const lap = is('SIT', 'CRACK', 'REST', 'DAYS') ? 1 : is('SLIP') ? 1 - smooth(seg(t, 5.14, 5.34)) : 0;
    if (lap > 0) for (const i of [0, 1]) { const n = i ? 'Left' : 'Right', u = hero.B[n + 'UpLeg'].getWorldPosition(new THREE.Vector3()), kn = hero.B[n + 'Leg'].getWorldPosition(new THREE.Vector3()), h = hero.B[n + 'Hand'], w = h.getWorldPosition(new THREE.Vector3()), a0 = hero.group.rotation.y, q = i ? 1 : -1; // ладони лежат на бёдрах, а не внутри
      const T = u.lerp(kn, 0.62); T.y += 0.145; w.lerp(T, lap); limbIK(hero.B[n + 'Arm'], hero.B[n + 'ForeArm'], h, w, new THREE.Vector3(Math.cos(a0) * q - Math.sin(a0) * 0.5, -0.4, -Math.sin(a0) * q - Math.cos(a0) * 0.5), true); }

    // ================= МИР =================
    const built = t >= C.BUILD, big = t >= C.GROW, box = t >= C.CARRY;
    HO(branch, !built); HO(deck, built); HO(deckSup, built); { const a = easeOut(seg(t, 4.78, 5.0)) * 0.34, f = clamp((t - 5.14) / 0.75); part.rotation.z = -a - 1.1 * f; part.position.y = 0.05 - 5.2 * f * f * 0.6; const br = t > 4.78; spl.visible = br; spl.userData.b.forEach((c) => { c.visible = br; }); part.visible = f < 1; }
    if (built) buildAll(t); const pulse = t > 16.1 && t < 22.68 ? Math.pow(0.5 + 0.5 * Math.cos((t - 16.12) * PI * 2 * 2.1), 3) : 0;
    HO(deckB, box); HO(bridge, box); HO(ladder, is('DOWN', 'RUN', 'RACK', 'OUT')); HO(boom, box);
    if (is('CARRY')) holdBox(boom, 0.36, 0.1, 0.36, 0.16); else { boom.position.set(6.2, PY, 0.5); boom.rotation.set(0, -0.05, 0); boom.scale.setScalar(1 + 0.05 * pulse); }
    HO(chair, is('REST', 'DAYS')); HO(crateE, is('REST', 'DAYS', 'FOOD')); crateE.position.set(is('FOOD') ? -0.42 : -0.9, PY, is('FOOD') ? 1.32 : 1.2); emptyCans.forEach((c) => HO(c, is('FOOD'))); HO(lant, is('REST', 'DAYS', 'FOOD'));
    HO(hcan, is('FOOD')); if (is('FOOD')) grasp(hcan, 0, 0.052, 1, -0.07);
    HO(hammer, is('BUILD')); if (is('BUILD')) grasp(hammer, 0, 0.03, 1, -0.1);
    HO(wcan, is('BEDS')); if (is('BEDS')) { const tl = 0.55 + 0.08 * Math.sin(t * 5); inHand(wcan, 0, 0, -0.2, 0); wcan.rotation.set(tl, hero.group.rotation.y, 0, 'YXZ'); }
    // магазин
    const inS = is('RACK'), done = t >= C.OUT; rack.visible = t > 15; HO(crateF, inS || is('OUT')); inF.children.forEach((c, i) => { c.visible = done || (inS && t > T0 + 0.22 + i * 0.065); });
    if (inS) { crateF.position.set(RX - 0.05, 0.86, RZ + 0.42); crateF.rotation.set(0, 0, 0); const u = t - T0; handTo(0, RX - 0.42 * Math.sin(u * 7.5), 1.25 + 0.05 * Math.cos(u * 15), RZ + 0.28 + 0.16 * Math.sin(u * 15)); handTo(1, RX - 0.33, 0.98, RZ + 0.44); } else if (is('OUT')) holdBox(crateF, 0.28, 0.02, 0.36, 0.13);
    cans.forEach((c, i) => { const o = [4, 13, 5, 12, 3, 14, 6, 11, 2, 15, 7, 10, 1, 16, 8, 9, 0, 17].indexOf(i), u = smooth(seg(t, C.RACK + 0.02 + o * 0.058, C.RACK + 0.24 + o * 0.058)), h = canHome[i], tx = -0.05, ty = 0.9, tz = 0.42; c.visible = u < 1 && t < C.OUT; c.position.set(lerp(h.x, tx, u), lerp(h.y, ty, u) + 0.3 * Math.sin(PI * u), lerp(h.z, tz, u)); c.rotation.set(u * 2, PI, u * 1.5); });
    // домик
    for (const o of [ext, cabin, rails, bulbs, sign, filter, ...beds]) o.visible = big;
    if (big) { const g = is('GROW'), k = (a, b) => (g ? seg(t, a, b) : 1); TM.buildUp(ext, k(22.7, 23.6), { from: [0, 1.6, 0.4] }); TM.buildUp(cabin, k(23.05, 24.35), { from: [-1.4, 1.2, 0.2], spin: 0.12 }); TM.buildUp(rails, k(23.7, 24.6), { from: [0, 1, 0.5] }); bulbs.visible = is('WIN') || t > 24.45 && g; if (is('BEDS')) for (const c of rails.children) c.visible = !(c.position.z > 0.5); /* камера стоит на месте передних перил */ sign.visible = is('WIN') || (g && t > 24.5); const gr = is('BEDS') ? seg(t, 24.95, 25.95) : g ? 0 : 1; bedA.userData.grow(gr); bedB.userData.grow(is('BEDS') ? seg(t, 25.1, 26.1) : gr); bedC.userData.grow(gr); for (const b of beds) b.visible = !g || t > 24.3; filter.visible = t >= C.FILTER || is('BEDS'); filter.userData.set(is('FILTER') ? seg(t, 26.8, 28.2) : t > C.FILTER ? 1 : 0, is('FILTER') && t > 26.75); }
    // вода из лейки, вода в фильтр
    drops.forEach((d, i) => { const u = (t * 2.2 + i * 0.381) % 1; if (is('BEDS')) { d.visible = true; v.set(0, 0.0, 0.2).applyEuler(wcan.rotation).add(wcan.position); const jx = (hash(i) - 0.5) * 0.09, jz = (hash(i + 40) - 0.5) * 0.09, q = hero.group.rotation.y; d.position.set(v.x + jx + Math.sin(q) * 0.14 * u, v.y + 0.12 - 0.62 * u * u - 0.04 * u, v.z + jz + Math.cos(q) * 0.14 * u); d.visible = d.position.y > PY + 0.28; } else d.visible = false; });
    // щепки
    chips.forEach((m, i) => { const t0 = 4.78, s = t - t0; m.visible = t < C.SLIP + 0.7 && s > 0; if (!m.visible) return; const a = i * 2.4, sp = 0.7 + hash(i) * 1.2; m.position.set(1.05 + 0.07 * Math.sin(i * 5) + Math.cos(a) * sp * s, 3.05 + 0.08 * Math.cos(i * 3) + (0.9 + hash(i + 7)) * s - 4.5 * s * s, 0.3 + 0.1 * Math.sin(i * 7) + Math.sin(a) * sp * s); m.rotation.set(s * 9 + i, s * 7, i); });

    // ================= СВЕТ: сутки, дождь =================
    let n = 0, g = 0, sunD = [-5, 7.5, 7]; if (is('DAYS')) { const p = seg(t, 11.35, 12.95); if (p > 0) { if (p < 0.36) { const u = p / 0.36; sunD = [-5 - 9 * u, lerp(7.5, 0.7, u), 7 - 5 * u]; g = smooth(seg(u, 0.35, 0.95)); n = 0.5 * smooth(seg(u, 0.55, 1)); } else if (p < 0.7) { n = 1; const u = (p - 0.36) / 0.34; sunD = [lerp(9, -4, u), 8, 6]; n = 0.5 + 0.5 * Math.min(1, Math.min(seg(u, 0, 0.18), 1 - seg(u, 0.82, 1))); } else { const u = (p - 0.7) / 0.3; sunD = [lerp(14, -5, smooth(u)), lerp(0.7, 7.5, u), lerp(3, 7, u)]; g = 1 - smooth(seg(u, 0.1, 0.65)); n = 0.5 * (1 - smooth(seg(u, 0, 0.45))); } } scene.backgroundRotation.y = smooth(p) * 0.9; } else scene.backgroundRotation.y = 0;
    const moon = is('DAYS') && seg(t, 11.35, 12.95) >= 0.36 && seg(t, 11.35, 12.95) < 0.7, w = is('FILTER') ? smooth(seg(t, C.FILTER, C.FILTER + 0.25)) * (1 - 0.0) : 0, rk = is('FILTER') ? 1 : 0; st.setSun(sunD); const low = is('DAYS') ? smooth(seg(sunD[1], 0.7, 2.2)) : 1;
    st.sun.intensity = moon ? 1.5 * (n - 0.5) * 2 : base.sunI * low * (1 - 0.62 * rk); st.sun.color.copy(moon ? moonC : base.sunC); if (!moon) st.sun.color.lerp(goldC, g * 0.7); st.hemi.intensity = base.hemiI * lerp(1, 0.32, n) * (1 + 0.5 * rk); scene.environmentIntensity = base.env * lerp(1, 0.2, n); scene.backgroundIntensity = base.bg * lerp(1, 0.2, n) * (1 - 0.45 * rk); sky.set(n); scene.fog.color.copy(base.fog).lerp(fogN, n).lerp(fogR, 0.8 * rk); lamp.intensity = 7 * smooth(seg(n, 0.4, 0.9)); st.grade.uniforms.sat.value = base.sat * (1 - 0.1 * rk); rain.userData.update(t, [1.3, PY + 1.6, 1.0], rk, (x, y, z) => (Math.hypot(x - 1.75, z - 2.9) < 0.9) || (y < 5.6 && Math.hypot(x - 1.3, z + 0.5) < 0.66) || y < PY);
    treeA.userData.crown.rotation.z = Math.sin(t * 1.1) * 0.006 + wobble(t, 4.78, 3, 3) * 0.02; for (const tr of trees) tr.userData.crown.rotation.z = Math.sin(t * 1.2 + tr.position.x) * 0.01;

    window.CROWD = { list, shot, back }; if (st.probe({ H: hero })) return;
    st.frame(t, camAt); if (window.DBGOBJ) window.DBGOBJ({ hero, Z, scene });
    // ================= НАДПИСИ =================
    const pj = (x, y, z) => hud.proj(v.set(x, y, z), cam), pop = (a, b) => clamp(Math.min(seg(t, a, a + 0.35), 1 - seg(t, b - 0.12, b))), s = hud.s, call = (str, p, dx, dy, a, b, icon) => { if (t < a || t > b) return; const [x, y] = pj(...p); hud.callout(str, x, y, x + dx * s, y + dy * s, pop(a, b), { icon }); }; hud.begin();
    if (t > 4.8 && t < 5.2) hud.stamp('ХРУСТЬ!', pop(4.8, 5.2), '#fff', 0.13);
    if (is('DAYS')) { const p = seg(t, 11.35, 12.95), hh = Math.floor((12 + p * 24) % 24), mm = Math.floor(((12 + p * 24) % 1) * 6) * 10; hud.day(p, p < 0.5 ? 1 : 2, `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, pop(10.98, 13.05)); }
    call('ПУСТО', [-0.42, PY + 0.12, 1.32], 250, 190, 13.5, 14.4, 'empty'); call('КОЛОНКА', [6.2, PY + 0.26, 0.6], 230, -470, 15.6, 16.5, 'note');
    if (is('GROW')) hud.title('ДОМ НА ДЕРЕВЕ', H * 0.13, pop(23.3, 24.8), 100, '#fff3d2', t);
    call('МОРКОВЬ', [2.9, PY + 0.45, 1.4], 150, -430, 25.3, 26.24, 'carrot'); if (is('FILTER')) { const A = filter.userData.at, f = (k) => [filter.position.x + A[k].x, PY + A[k].y, filter.position.z + A[k].z]; call('ГРАВИЙ', f('ГРАВИЙ'), 290, -130, 26.75, 28.4, 'stones'); call('ПЕСОК', f('ПЕСОК').map((q, i) => (i === 0 ? q - 0.07 : q)), 380, 0, 27.0, 28.4, 'sand'); call('УГОЛЬ', f('УГОЛЬ'), 290, 130, 27.25, 28.4, 'coal'); call('ЧИСТАЯ ВОДА', f('JAR'), -300, -150, 27.6, 28.4, 'drop'); }
    hud.title('УБЕЖИЩЕ ГОТОВО!', H * 0.12, pop(30.1, 35), 104, '#ffd21f', t);
    if (is('BOX', 'LURE') && t > 16.12) { const p = [6.2, PY + 0.3, 0.6], [x, y] = pj(...p), [, y2] = pj(p[0], p[1] + 1, p[2]); hud.notes(x, y, Math.abs(y - y2) * (is('BOX') ? 0.42 : 1), t - 16.12); }
    hud.subtitles(t); hud.end();
  } };
  function buildAll(t) { TM.buildUp(deck, t < C.REST ? seg(t, 7.45, 8.85) : 1, { from: [0.6, 1.3, 0.5] }); }
}
