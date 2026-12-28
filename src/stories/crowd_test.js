// Проба толпы (src/crowd5.js): ряды зомби и список скоростей клипов
import * as THREE from 'three';
import { realReady } from '../real.js';
import { makeGround } from '../real_scene.js';
import { charactersReady } from '../characters.js';
import { makeStage5, camera5, play5 } from '../stage5.js';
import { makeZombie, ZFACE } from '../zombie5.js';
import { makeCrowd } from '../crowd5.js';
export const DURATION = 7;
export async function init(renderer, W, H) {
  const st = await makeStage5(renderer, W, H, { sunDir: [-6, 7, 7.5] }), { scene } = st; makeGround(scene, { color: 0x8a9a62 }); const S = 0.85, Z = [];
  for (const [a, b] of [[{ model: 'businessman', dye: { Suit: '#39414f', Pants: '#2c323c', Tie: '#6b1a16' }, hair: '#1d1712' }, { seed: 1, skin: 'green' }], [{ model: 'man', outfit: false }, { seed: 2, skin: 'grey' }], [{ model: 'businesswoman', height: 1.68, outfit: false, hair: '#2a211c' }, { seed: 3, skin: 'blue' }],
    [{ model: 'guy', outfit: false }, { seed: 4, skin: 'grey' }], [{ model: 'woman', height: 1.7, outfit: false }, { seed: 5, skin: 'green' }], [{ model: 'teen', height: 1.72, outfit: false }, { seed: 6, skin: 'green' }], [{ model: 'builder', outfit: false }, { seed: 7, skin: 'grey' }], [{ model: 'woman2', height: 1.68, outfit: false }, { seed: 8, skin: 'blue' }], [{ model: 'hoodie', outfit: false }, { seed: 9, skin: 'grey' }], [{ model: 'soldier2', outfit: false }, { seed: 10, skin: 'green' }]]) { const z = await makeZombie({ height: 1.8, scale: S, ...a }, b); z.group.scale.setScalar(S); scene.add(z.group); let n = 0; z.model.traverse((m) => { if (m.isMesh) n += (m.geometry.index?.count || 0) / 3; }); console.warn(a.model, 'tris', n, 'face', !!z.face); Z.push(z); }
  console.warn(['InjuredWalk', 'InjuredWalk1', 'InjuredWalking', 'DrunkWalk', 'Walk', 'Run', 'Running1', 'Running2', 'Running3', 'GoofyRunning', 'Charge', 'ClimbingUpWall', 'ClimbingDownWall', 'Walking2'].map((c) => c + ' ' + Z[0].speed(c).toFixed(2)).join('; '));
  const crowd = makeCrowd(Z, 12); const camAt = camera5([[0, [0, 1.5, 7], [0, 1.0, 0], 42], [7, [0, 1.5, 7], [0, 1, 0], 42]]);
  await Promise.all([realReady(), charactersReady()]);
  return { render(t) { Z.forEach((z, i) => { z.pose({ armR: [2.5, 0.15, 0], armL: [2.3, 0.15, 0], elbowR: 0.3, elbowL: 0.4 }); play5(z, t, [[-5 - i, ['InjuredWalk', 'DrunkWalk', 'InjuredWalk1'][i % 3], { speed: 0.6, head: 0.75 }]]); const a = t > 1 ? 0.15 : 1; z.mo.armR = a; z.mo.armL = a; z.face?.play(t, ZFACE, { seed: i + 3 }); z.sync(); });
    crowd.set(Array.from({ length: t > 3 ? 100 : 10 }, (_, i) => ({ x: ((i % 10) - 4.5) * 0.8 + (Math.floor(i / 10) % 2) * 0.4, z: -Math.floor(i / 10) * 0.9 - (i % 2) * 0.8, ry: 0 }))); st.frame(t, camAt); } };
}
