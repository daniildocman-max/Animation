// «Мимика» — показ лиц стиля 5 крупным планом (12 с, без звука): эмоции, моргание, взгляд, речь по словам. src/face5.js
//   scripts/render_parallel.sh stories/face_demo renders/face_demo.mp4 12 --w 720 --h 1280 --q final --ss 1 --seed 5
import * as THREE from 'three';
import { clamp, seg } from '../lib.js';
import { realReady, makeRealTree, realHouse } from '../real.js';
import { makeGround, makeHills, makeForestBelt } from '../real_scene.js';
import { makeHouse } from './tornado_models.js';
import { charactersReady } from '../characters.js';
import { HUDBase } from '../hud2d.js';
import { makeActor, cleanHUD } from '../style5.js';
import { makeStage5, camera5, play5 } from '../stage5.js';
export const DURATION = 12;
const WHO = [['businessman', { dye: { Suit: '#27426e', Pants: '#223858', Tie: '#c9331f' }, hair: '#4a2f1e' }], ['woman2', { outfit: false }], ['builder', { outfit: false }], ['man', { outfit: false }]];
const EM = [[[0, 'calm'], [0.5, 'surprise'], [1.3, 'fear'], [2.1, 'joy']], [[3, 'smile'], [3.6, 'think'], [4.3, 'sad'], [5.2, 'joy']], [[6, 'calm'], [6.4, 'angry'], [7.1, 'shout'], [8.2, 'tired']], [[9, 'smile'], [11.0, 'joy']]];
const RU = { calm: 'СПОКОЙСТВИЕ', surprise: 'УДИВЛЕНИЕ', fear: 'СТРАХ', joy: 'РАДОСТЬ', smile: 'УЛЫБКА', think: 'РАЗДУМЬЕ', sad: 'ГРУСТЬ', angry: 'ЗЛОСТЬ', shout: 'КРИК', tired: 'УСТАЛОСТЬ' };
const TALK = [['Теперь', 9.25, 9.6], ['мы', 9.65, 9.8], ['умеем', 9.85, 10.2], ['говорить!', 10.25, 10.85]];
export async function init(renderer, W, H) {
  const st = await makeStage5(renderer, W, H, { sunDir: [-5, 7, 8], bounce: 0xa9b070 }), { scene, cam } = st;
  makeGround(scene, { color: 0x8dbb66 }); makeHills(scene); makeForestBelt(scene, { dist: [120, 300], count: 1200 });
  for (const [x, z, h] of [[-7, -9, 6], [6, -11, 7], [15, -8, 6.5], [27, -10, 7], [38, -9, 6]]) { const t = makeRealTree(h, x + 50); t.position.set(x, 0, z); scene.add(t); }
  for (const x of [0, 20, 32]) { const h = realHouse(makeHouse(8, 6, 3.4, '#e6c9a0', '#8a3a2a', 3 + x, 1), '#e6c9a0'); h.position.set(x + 4, 0, -16); h.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); scene.add(h); }
  st.vivid(); const P = []; for (const [i, [model, o]] of WHO.entries()) { const c = await makeActor({ model, height: 1.8, scale: 0.85, ...o }); c.group.scale.setScalar(0.85); c.group.position.set(i * 10, 0, 0); scene.add(c.group); P.push(c); }
  await Promise.all([realReady(), charactersReady()]); const hd = P.map((c) => { c.pose({}); play5(c, 0, [[0, 'Idle']]); c.sync(); return c.model.getObjectByName('mixamorigHead').getWorldPosition(new THREE.Vector3()); });
  const CK = []; hd.forEach((h, i) => { const y = h.y + 0.07; CK.push([i * 3, [h.x + 0.28, y, h.z + 1.75], [h.x, y, h.z], 24, ...(i ? ['cut'] : [])], [i * 3 + 2.97, [h.x - 0.12, y, h.z + 1.45], [h.x, y, h.z], 24]); });
  const camAt = camera5(CK), hud = cleanHUD(new HUDBase(renderer, W, H, { words: TALK.map(([w, a]) => [a, w]), keys: new Set(['говорить!']), group: new Set(), end: 11.2, subY: 0.8 }));
  return { render(t) { const n = Math.min(3, Math.floor(t / 3)); P.forEach((c, i) => { c.group.visible = i === n; c.pose({}); play5(c, t, [[0, 'Idle']]); c.face.play(t, EM[i], { seed: i + 1, talk: i === 3 ? TALK : null }); c.sync(); });
    st.frame(t, camAt); hud.begin(); const E = EM[n]; E.forEach(([a, e], k) => { const b = E[k + 1]?.[0] ?? n * 3 + 3; if (n < 3 && t >= a && t < b) hud.stamp(RU[e], clamp(Math.min(seg(t, a, a + 0.25), 1 - seg(t, b - 0.08, b))), '#fff', 0.11); }); hud.subtitles(t); hud.end(); } };
}
