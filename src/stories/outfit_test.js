// Превью перекраски одежды (OUTFIT_ZONES в characters.js): верхний ряд — оригинал, нижний — новые цвета.
// ?seed=N — случайные цвета из палитры по зерну N; ?only=Mixamo_Ch49 — один персонаж крупно; ?army=1 — солдаты в формах разных цветов;
// ?cast=1 — массовка через castMember со случайными нарядами ролика (зерно — --seed N у render.js), камера сменяется на 2-й секунде.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadCharacter, OUTFIT_ZONES } from '../characters.js';
import { castMember } from '../cast.js';
export const DURATION = 4;
const QS = new URLSearchParams(location.search);
const DEMO = {
  Remy: { top: '#2b6b8a', bottom: '#3a3a3a', shoes: '#a33b2b' }, Mixamo_Ch01: { top: '#c0392b', bottom: '#4a3a2a' }, Mixamo_Ch02: { top: '#2f6b3a', bottom: '#3a3a3a' },
  Mixamo_Ch06: { hoodie: '#8a2a3a' }, Mixamo_Ch07: { suit: '#7a1f2b' }, Mixamo_Ch17: { vest: '#d6e021' }, Mixamo_Ch21: { shirt: '#8a3a6a' },
  Mixamo_Ch26: { jeans: '#d0c8b0' }, Mixamo_Ch28: { outfit: '#2b4a6b' }, Mixamo_Ch32: { suit: '#e8e4da' }, Mixamo_Ch33: { suit: '#4a4a4a' },
  Mixamo_Ch35: { uniform: '#4a5a3a' }, Mixamo_Ch42: { shirt: '#2b6b4a', shorts: '#3a3a3a' }, Mixamo_Ch49: { uniform: '#2f3b55' },
};
export async function init(renderer, W, H) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x7a7f86);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.9;
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2, 6, 8); scene.add(key); scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 0.8));
  const ids = QS.get('only') ? [QS.get('only')] : Object.keys(OUTFIT_ZONES); const seed = QS.get('seed');
  const ppl = [];
  if (QS.get('cast')) { const roles = ['hero', 'man', 'blonde', 'hoodie', 'businesswoman', 'builder', 'woman', 'woman2', 'guy', 'prisoner', 'businessman', 'swat', 'teen', 'soldier2', 'soldier2', 'soldier2', 'swat', 'swat'];
    for (const [i, r] of roles.entries()) { const p = await castMember(r, { height: 1.75, skin: null, shadows: false }); const row = i < 9 ? 0 : 1, col = row ? i - 9 : i;
      p.position.set((col - 4) * 0.68, row ? 0 : 2.05, 0); scene.add(p); ppl.push(p); }
    const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);
    return { render(t) { for (const p of ppl) p.anim('Walk', t); if (t < 2) { cam.position.set(0, 1.95, 11); cam.lookAt(0, 1.95, 0); } else { cam.position.set(3, 1.2, 7); cam.lookAt(0, 1.4, 0); } renderer.render(scene, cam); } }; }
  if (QS.get('army')) { const U = ['#4a5a3a', '#2f3b55', '#5a4a32', '#6b2b2b', '#3a3a3a', '#c8c2b0', '#1f4f4a'];
    for (const [row, id, zone] of [[0, 'Mixamo_Ch49', 'uniform'], [1, 'Mixamo_Ch35', 'uniform']]) for (const [i, c] of U.entries()) {
      const p = await loadCharacter(id, { height: 1.8, skin: null, outfit: { [zone]: c }, shadows: false }); p.position.set((i - 3) * 0.7, row ? 0 : 2.1, 0); scene.add(p); ppl.push(p); }
    const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100); cam.position.set(0, 1.95, 11); cam.lookAt(0, 1.95, 0);
    return { render(t) { for (const p of ppl) p.anim('Idle', t); renderer.render(scene, cam); } }; }
  for (const [row, paint] of [[0, false], [1, true]]) for (const [i, id] of ids.entries()) {
    const outfit = paint ? (seed != null ? Object.fromEntries(Object.keys(OUTFIT_ZONES[id]).map((z) => [z, +seed + i])) : DEMO[id]) : null;
    const p = await loadCharacter(id, { height: 1.75, skin: null, outfit, shadows: false });
    p.position.set((i - (ids.length - 1) / 2) * 0.62, row ? 0 : 2.05, 0); scene.add(p); ppl.push(p); }
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100); const wide = ids.length > 1;
  cam.position.set(0, 1.9, wide ? 17 : 5.2); cam.lookAt(0, 1.9, 0);
  return { render(t) { for (const p of ppl) { p.anim('Idle', t); p.rotation.y = wide ? 0 : t * 1.2; } renderer.render(scene, cam); } };
}
