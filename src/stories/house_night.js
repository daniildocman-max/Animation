// «Дом: день → ночь» — короткий шоурил стиля 3 (15 с): готовый дом, рядом стоит мужчина, у дома машина.
// ЭТАЛОН ГРАФИКИ СТИЛЯ 3: сцена собрана из общих блоков src/real_scene.js — новые ролики собирать так же.
// Планы-пролёты с растворением 0,7 с: общий план → дом и герой → вид с фонарём, в котором день сменяется ночью:
// солнце садится, небо темнеет, в окнах по очереди загорается тёплый свет, затем лампа у двери, фонарь и фары.
// Рендер:
//   node render.js video --story stories/house_night --out renders/house_night.mp4 --from 0 --to 15 --w 1080 --h 1920 --ss 2 --q final
// Кадр-превью одним ракурсом: --extra "still=x,y,z,tx,ty,tz,fov".
import * as THREE from 'three';
import { lerp, seg, smooth, rng } from '../lib.js';
import { realEnv, pbr, realReady, makeRealTree, realHouse, smoothCamera, renderShots } from '../real.js';
import { nightK as nK, goldK as gK, realComposer, realDaySetup, makeGround, makeGrassTufts, makeHills, makeForestBelt,
  makeNightSky, makeDayNight, makeWindowGlow, makePorchLight, makeLampLight } from '../real_scene.js';
import { makeHouse } from './tornado_models.js';
import { castMember } from '../cast.js';
import { charactersReady } from '../characters.js';
import { loadModel, modelReady } from '../models.js';
import { makeRealCar } from '../car.js';

export const DURATION = 15;
const QS = new URLSearchParams(location.search);

const T_DUSK0 = 9.4, T_DUSK1 = 12.2;                // закат и сумерки
const T_WIN0 = 11.9, T_LAMP = 13.0;                 // окна загораются по очереди, затем фонарь
const nightK = (t) => nK(t, T_DUSK0, T_DUSK1), goldK = (t) => gK(t, T_DUSK0, T_DUSK1);

export async function init(renderer, W, H) {
  const scene = new THREE.Scene();
  await realEnv(renderer, scene, { bg: 'sky_partly_cloudy_2k.hdr', bgIntensity: 1.0, exposure: 1.0 });
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.05, 3000);
  const { sun, moon, rim } = realDaySetup(scene);
  const sky = makeNightSky(scene);

  // ---------- земля, дорожка, трава ----------
  makeGround(scene);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 9.5), pbr('rectangular_paving', [1, 6], { color: 0xd8d0c4 })); path.rotation.x = -Math.PI / 2; path.position.set(0, 0.012, 8.4); path.receiveShadow = true; scene.add(path);
  // без травы: дом, дорожка, площадка машины
  const tufts = makeGrassTufts(scene, { center: [0, 4], radius: 19, avoid: [[0, 0, 5.2, 4.2], [0, 8.4, 1.1, 5.0], [4.3, 7.2, 1.5, 3.2]] });

  // ---------- дом: два этажа, штукатурка, черепица; окна ночью загораются по очереди ----------
  const house = realHouse(makeHouse(9, 7, 5.6, '#efe3cc', '#8a3a2a', 3, 2), '#efe3cc'); scene.add(house);
  house.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  const wins = makeWindowGlow(scene, house);
  const porch = makePorchLight(scene, [0, 2.42, 3.62]);

  // ---------- фонарь у дорожки ----------
  const lamp = await loadModel('street_lamp_01', { height: 3.9 }); lamp.position.set(1.6, 0, 10.2); lamp.rotation.y = Math.PI / 2; scene.add(lamp);
  const lampL = makeLampLight(scene, lamp);

  // ---------- двор: кусты, скамейка, цветы в горшках ----------
  const bench = await loadModel('painted_wooden_bench'); bench.position.set(-3.9, 0, 5.3); bench.rotation.y = 0.25; scene.add(bench);
  for (const [x, z] of [[-1.3, 4.0], [1.3, 4.0]]) { const p = await loadModel('potted_plant_01', { height: 0.9 }); p.position.set(x, 0, z); scene.add(p); }
  for (const [x, z, ry, h] of [[-4.2, 4.4, 0.3, 0.9], [4.6, 3.9, 2.0, 0.8], [-5.8, -1, 1.2, 1.1], [5.9, 0.5, 2.6, 1.0]]) { const b = await loadModel('shrub_01', { height: h }); b.position.set(x, 0, z); b.rotation.y = ry; scene.add(b); }

  // ---------- машина у дома: носом к улице, ночью включены фары ----------
  const car = makeRealCar({ color: '#1f3f6e' }); car.position.set(4.3, 0, 7.0); car.rotation.y = -Math.PI / 2 + 0.06; scene.add(car);
  { const pad = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 6.2), pbr('rectangular_paving', [2, 4], { color: 0xc8c0b4 })); pad.rotation.x = -Math.PI / 2; pad.position.set(4.3, 0.011, 7.2); pad.receiveShadow = true; scene.add(pad); }
  // ---------- мужчина у дома ----------
  const man = await castMember('hero'); man.position.set(1.55, 0, 6.3); man.rotation.y = 0.5; scene.add(man);
  man.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  // ---------- деревья, соседние дома, дальний лес, холмы ----------
  const trees = []; { const r = rng(4); const spots = [[-9.5, -4, 7], [10, -6, 6.4], [-11, 7, 6], [11.5, 6, 6.8], [-7, -14, 5.8], [8, -15, 6.2]];
    for (let i = 0; i < 34; i++) { const a = r() * Math.PI * 2, d = 26 + r() * 100; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (z > 10 && Math.abs(x) < 30) continue; spots.push([x, z, 5 + r() * 3.5]); }
    spots.forEach(([x, z, h], i) => { const t = makeRealTree(h, i + 2); t.position.set(x, 0, z); t.rotation.y = i * 1.3; scene.add(t); trees.push(t); }); }
  const nb = new THREE.Group(); scene.add(nb);
  [[-22, -18, 0.4, '#e8dcc0', 1], [21, -22, -0.5, '#d8e4e8', 2], [-34, -34, 0.2, '#f0e0d0', 4], [30, -40, -0.3, '#e0d8c8', 5], [-40, 8, 1.6, '#e8e0d0', 6], [40, 10, -1.4, '#d8d0c0', 7]]
    .forEach(([x, z, ry, wc, sd]) => { const h = realHouse(makeHouse(7 + (sd % 2) * 1.5, 6, 3.3, wc, '#8a3a2a', sd, 1), wc); h.position.set(x, 0, z); h.rotation.y = ry; nb.add(h); });
  const nbWins = makeWindowGlow(scene, nb, { lights: false, room: false, color: 0xffb060, glow: 1.3, step: 0.18, cycle: 7 });
  makeHills(scene); makeForestBelt(scene);

  // ---------- камера: три плана-пролёта ----------
  const K = (t, pos, target, fov) => ({ t, pos, target, fov });
  const SHOTS = [
    { t0: -1, t1: 4.6, cam: smoothCamera([                                   // общий план: посёлок, дом в центре
      K(0.0, [20, 7.5, 34], [1.6, 3.0, 1], 40), K(2.3, [16.5, 6.2, 29], [1.6, 2.9, 1.5], 40), K(4.9, [13, 5.0, 24], [1.4, 2.7, 2], 40)]) },
    { t0: 4.6, t1: 8.8, cam: smoothCamera([                                  // дом и мужчина у дорожки
      K(4.3, [7.6, 1.75, 14.6], [0.9, 2.1, 4.6], 44), K(6.6, [6.0, 1.7, 13.4], [0.9, 2.05, 4.7], 43), K(9.1, [4.4, 1.65, 12.4], [0.9, 2.0, 4.8], 42)]) },
    { t0: 8.8, t1: 99, cam: smoothCamera([                                   // вид с фонарём: день → ночь
      K(8.5, [6.8, 2.3, 18.0], [-0.7, 2.4, 3.4], 44), K(11.8, [5.6, 2.1, 16.3], [-0.7, 2.3, 3.5], 43), K(15.2, [4.3, 1.9, 14.8], [-0.7, 2.2, 3.6], 42)]) },
  ];
  // ?still=x,y,z,tx,ty,tz,fov — один неподвижный ракурс на всё время (для кадров-превью дня/ночи)
  if (QS.get('still')) { const v = QS.get('still').split(',').map(Number); SHOTS.splice(0, SHOTS.length, { t0: -1, t1: 99, cam: smoothCamera([K(0, v.slice(0, 3), v.slice(3, 6), v[6] || 42), K(99, v.slice(0, 3), v.slice(3, 6), v[6] || 42)]) }); }

  // ---------- постобработка ----------
  const { composer, bloom, grade, dissolve, focus } = realComposer(renderer, scene, cam, W, H, { hideInBokeh: [tufts, sky.mesh] });
  const dayNight = makeDayNight({ scene, sun, moon, rim, sky, grade });

  await Promise.all([realReady(), charactersReady(), modelReady()]);

  function body(T, t, camF) {
    const cp = camF(T, cam); focus(Math.hypot(cp.pos[0] - cp.target[0], cp.pos[1] - cp.target[1], cp.pos[2] - cp.target[2]));
    const nk = nightK(t);
    dayNight(nk, goldK(t));                                     // солнце, луна, небо, туман, окружение, цвет кадра
    wins.update(t, T_WIN0); nbWins.update(t, T_WIN0 + 0.4);      // окна по очереди; соседние дома — чуть позже
    porch.set(smooth(seg(t, T_WIN0 + 0.6, T_WIN0 + 0.95)));
    lampL.update(t, T_LAMP);
    { const hk = smooth(seg(t, T_LAMP + 0.5, T_LAMP + 0.8)); car.setLights(hk, hk, 0.35); }   // лучи слабее: перед машиной трава, а не асфальт
    man.anim('Idle', t);
    for (const tr of trees) tr.userData.crown.rotation.z = Math.sin(t * 1.3 + tr.position.x) * 0.012;
    grade.uniforms.time.value = T; grade.uniforms.flash.value = 0; grade.uniforms.fade.value = 0;
    bloom.strength = lerp(0.22, 0.42, smooth(seg(t, T_WIN0 - 0.3, T_LAMP + 0.6))); bloom.threshold = lerp(0.88, 0.82, nk); bloom.radius = lerp(0.5, 0.6, nk);
  }
  return { render(T) { renderShots(T, SHOTS, dissolve, body, composer); } };
}
