// Проба зомби для стиля 5 (src/zombie5.js): улица, три зомби идут на камеру, крупный план. ?q — как обычно
import * as THREE from 'three';
import { pbr, realReady, makeRealTree, realHouse } from '../real.js';
import { makeGround, makeGrassTufts, makeHills, makeForestBelt } from '../real_scene.js';
import { makeHouse } from './tornado_models.js';
import { charactersReady } from '../characters.js';
import { loadModel, modelReady } from '../models.js';
import { makeRealCar } from '../car.js';
import { makeStage5, camera5, play5 } from '../stage5.js';
import { makeZombie, ZFACE } from '../zombie5.js';
export const DURATION = 7;
const LITE = new URLSearchParams(location.search).has('lite'); // &lite — без улицы, для быстрой проверки персонажей
export async function init(renderer, W, H) {
  const st = await makeStage5(renderer, W, H, { sunDir: [-6, 7, 7.5], bounce: 0x9a9a88, fog: [0xb9c2c0, 25, 210] }), { scene } = st;
  makeGround(scene, { color: 0x8a9a62 }); const plane = (w, d, x, z, M, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); };
  plane(6.6, 160, 0, 0, pbr('asphalt_02', [1.6, 40], {}), 0.014); for (const s of [-1, 1]) plane(1.7, 160, s * 4.2, 0, pbr('rectangular_paving', [1, 90], { color: 0xc8bfb0 }), 0.02);
  if (!LITE) {
  const tufts = makeGrassTufts(scene, { center: [0, 0], radius: 20, avoid: [[0, 0, 5.3, 80]] }); st.hide.push(tufts); tufts.material.userData.vivid = true; tufts.material.color.set(0xb9b98e);
  const shade = (o) => o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  [[-10.5, -4, '#c9b99a', '#5a3a30'], [10.8, -7, '#a9bcc0', '#6a3a2a'], [-10.8, -17, '#c9a08a', '#4a3a34'], [11, -20, '#d0c29a', '#6a3a2a']].forEach(([x, z, w, r], i) => { const h = realHouse(makeHouse(8, 6, 3.6, w, r, i + 1, 1), w); h.position.set(x, 0, z); h.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; shade(h); scene.add(h); });
  [[-6.6, -10], [6.7, -13], [-6.8, 2.5], [6.8, 0.5], [-7, -25], [7, -28], [-14, -32], [14, -34], [2, -60], [-6, -58], [8, -62]].forEach(([x, z], i) => { const t = makeRealTree(5.6 + (i % 3) * 0.6, i + 2); t.position.set(x, 0, z); scene.add(t); });
  const car = makeRealCar({ color: '#7d8a8c' }); car.position.set(2.3, 0, -7.5); car.rotation.y = 0.9; shade(car); scene.add(car);
  const put = async (id, x, z, ry, o) => { const m = await loadModel(id, o); m.position.set(x, 0, z); m.rotation.y = ry; shade(m); scene.add(m); return m; }; await put('metal_trash_can', -3.9, -3.2, 0.3); await put('street_lamp_01', -4.6, -6, 0, { height: 4.2 }); await put('fire_hydrant', 4.0, -2.2, 0.4);
  makeHills(scene); makeForestBelt(scene, { dist: [120, 300], count: 1200 }); }
  st.vivid();
  const S = 0.85, zs = [
    await makeZombie({ model: 'businessman', height: 1.82, scale: S, dye: { Suit: '#39414f', Pants: '#2c323c', Tie: '#6b1a16' }, hair: '#1d1712' }, { seed: 1, skin: 'green' }),
    await makeZombie({ model: 'man', height: 1.8, scale: S, outfit: false }, { seed: 2, skin: 'grey' }),
    await makeZombie({ model: 'businesswoman', height: 1.68, scale: S, outfit: false, hair: '#2a211c' }, { seed: 3, skin: 'blue' })];
  for (const z of zs) { z.group.scale.setScalar(S); scene.add(z.group); }
  const P = [[0, 0.2, 'InjuredWalk', 0], [-0.85, -1.3, 'DrunkWalk', 0.12], [0.95, -1.2, 'InjuredWalk1', -0.14]], V = 0.42;
  const near = (t, x, y, z) => [x + HD[0], HD[1] + y, HD[2] + V * t + z], HD = [-0.05, 1.33, 0.6]; // голова первого зомби
  const camAt = camera5([[0, [0.5, 1.3, 5.4], [0.05, 1.0, 0], 38], [3.4, [0.2, 1.3, 6.0], [0.05, 1.05, 1.4], 38], [3.8, (t) => near(t, 0.5, 0.05, 2.1), (t) => near(t, 0, 0, 0), 27, 'whip'], [7, (t) => near(t, -0.3, 0.05, 1.9), (t) => near(t, 0, 0, 0), 27]]);
  await Promise.all([realReady(), charactersReady(), modelReady()]);
  return { render(t) { zs.forEach((z, i) => { const [x, z0, clip, ry] = P[i], d = V * t; z.group.position.set(x, 0, z0 + d); z.group.rotation.y = ry;
      const w = Math.sin(t * 1.7 + i * 2) * 0.09, a = i === 0 ? 1 : i === 2 ? 0.8 : 0.45; z.pose({ armR: [1.32 * a + w, 0.1, 0], armL: [1.12 * a - w, 0.14, 0], elbowR: 0.35, elbowL: 0.6 });
      play5(z, t, [[-5 - i, clip, { speed: 0.6, head: 0.75 }]]); z.mo.armR = 1 - 0.85 * a; z.mo.armL = 1 - 0.85 * a; z.face?.play(t, ZFACE, { seed: i + 3 }); z.sync(); }); if (LITE) { const h = zs[0].B.Head.getWorldPosition(new THREE.Vector3()); console.warn('HEAD', t, h.toArray().map((q) => q.toFixed(2)).join(), 'z0', (V * t).toFixed(2)); }
    if (st.probe({ A: zs[0], B: zs[1], C: zs[2] })) return; st.frame(t, camAt); } };
}
