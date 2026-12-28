// «Две минуты» — образец СТИЛЯ 5 (13 с): мир, 3D-модели и анимации стиля 3 + камера и структура стиля 1 + свет и насыщенность STYLE5.
// Новый ролик в стиле 5 собирать так же. Рендер:
//   scripts/render_parallel.sh stories/style5_demo renders/style5_demo.mp4 13 --w 1080 --h 1920 --q final --ss 2 --seed 5
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov"; рывки: node scripts/check_motion.js stories/style5_demo 13
import * as THREE from 'three';
import { seg, smooth, clamp, wobble } from '../lib.js';
import { pbr, realReady, makeRealTree, realHouse } from '../real.js';
import { makeGround, makeGrassTufts, makeHills, makeForestBelt } from '../real_scene.js';
import { makeHouse } from './tornado_models.js';
import { charactersReady } from '../characters.js';
import { loadModel, modelReady } from '../models.js';
import { makeRealCar } from '../car.js';
import { HUDBase } from '../hud2d.js';
import { makeActor, cleanHUD } from '../style5.js';
import { makeStage5, camera5, path5, play5, follow5 } from '../stage5.js';

export const DURATION = 13;
// ---------- структура стиля 1: каждое событие — к слову, что-то новое каждые 1–2 с ----------
const T = { RUN1: 0.95, CAR: 2.5, TRY: 2.65, ANGRY: 3.75, WAVE: 5.1, RUN2: 6.35, NB: 8.1, GIVE: 8.6, TAKE: 9.05, PRESS: 10.35, WIN: 10.95, END: 13 };
const WORDS = [[0.0, 'До'], [0.18, 'автобуса'], [0.6, 'две'], [0.8, 'минуты!'], [1.25, 'Ты'], [1.45, 'бежишь'], [1.85, 'к'], [1.95, 'машине,'], [2.6, 'дёргаешь'], [3.0, 'дверь:'], [3.3, 'заперто!'], [3.95, 'А'], [4.1, 'ключей'], [4.55, 'нет.'],
  [5.1, 'И'], [5.25, 'тут'], [5.5, 'сосед'], [5.85, 'машет'], [6.2, 'ими!'], [6.75, 'Бежишь'], [7.2, 'через'], [7.5, 'весь'], [7.75, 'двор,'], [8.45, 'хватаешь'], [9.0, 'ключи,'], [9.7, 'жмёшь'], [10.1, 'кнопку:'], [10.6, 'открыто!'], [11.3, 'Успел!']];
const KEY = new Set(['две', 'минуты!', 'заперто!', 'ключей', 'сосед', 'ключи,', 'открыто!', 'Успел!']);

function makeKeys() { const g = new THREE.Group(), st = new THREE.MeshStandardMaterial({ color: 0xd0d3d8, metalness: 1, roughness: 0.25 }), bl = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.45 }), red = new THREE.MeshStandardMaterial({ color: 0xc8281e, roughness: 0.5 });
  const add = (G, M, x, y, z = 0, rz = 0) => { const m = new THREE.Mesh(G, M); m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = true; g.add(m); return m; };
  add(new THREE.TorusGeometry(0.022, 0.003, 10, 32), st, 0, -0.022); add(new THREE.BoxGeometry(0.036, 0.062, 0.014), bl, -0.016, -0.072, 0, -0.25); add(new THREE.CylinderGeometry(0.007, 0.007, 0.016, 16).rotateX(Math.PI / 2), red, -0.014, -0.062);
  add(new THREE.BoxGeometry(0.01, 0.055, 0.003), st, 0.022, -0.07, 0.004, 0.3); add(new THREE.CylinderGeometry(0.014, 0.014, 0.004, 20).rotateX(Math.PI / 2), st, 0.016, -0.045, 0.004); g.scale.setScalar(1.5); return g; }

export async function init(renderer, W, H) {
  const st = await makeStage5(renderer, W, H, { sunDir: [-6, 8, 6.5], bounce: 0xa9b070 }); const { scene, cam } = st;

  // ---------- мир стиля 3: дом, газон, дорожка, машина, деревья ----------
  makeGround(scene, { color: 0x8dbb66 }); const pave = (w, d, x, z, rep, y = 0.012) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), pbr('rectangular_paving', rep, { color: 0xd8cbb8 })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); };
  pave(1.7, 9.5, 0, 8.4, [1, 6]); pave(3.2, 7.4, 4.5, 8.0, [2, 4.6], 0.011);
  { const road = new THREE.Mesh(new THREE.PlaneGeometry(160, 6.5), pbr('asphalt_02', [40, 1.6], {})); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.014, 16.6); road.receiveShadow = true; scene.add(road); }
  const tufts = makeGrassTufts(scene, { center: [0, 6], radius: 19, avoid: [[0, 0, 5.2, 4.2], [0, 8.4, 1.1, 5.0], [4.5, 8.0, 1.9, 4.0], [0, 16.6, 30, 3.5]] }); st.hide.push(tufts); tufts.material.userData.vivid = true; tufts.material.color.set(0xd2d8b4);
  const shade = (o) => o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  const house = realHouse(makeHouse(9, 7, 5.6, '#f0d9a8', '#8a3a2a', 3, 2), '#f0d9a8'); shade(house); scene.add(house);
  const put = async (id, x, z, ry = 0, o = {}) => { const m = await loadModel(id, o); m.position.set(x, 0, z); m.rotation.y = ry; shade(m); scene.add(m); return m; };
  await put('painted_wooden_bench', -3.0, 4.7, 0); for (const x of [-1.2, 1.2]) await put('potted_plant_01', x, 4.0, 0, { height: 0.9 });
  await put('street_lamp_01', -1.7, 12.6, Math.PI / 2, { height: 3.9 }); await put('fire_hydrant', 1.8, 13.0, 0.4); await put('metal_trash_can', 6.6, 4.2, 0.2);
  for (const [x, z, ry, h] of [[-4.2, 4.1, 0.3, 0.9], [2.6, 3.95, 2.0, 0.7], [-5.8, -1, 1.2, 1.1], [5.9, 0.5, 2.6, 1.0]]) await put('shrub_01', x, z, ry, { height: h });
  const car = makeRealCar({ color: '#b3201c' }); car.position.set(4.5, 0, 7.8); car.rotation.y = Math.PI / 2; scene.add(car); shade(car);
  const trees = []; [[-9.5, -3, 7], [10.5, -5, 6.4], [-9.8, 8.5, 6], [10.8, 7, 6.6], [-8, -14, 5.8], [8, -15, 6.2], [-14, 22, 6.5], [-5, 24, 6], [5.5, 23, 6.6], [14, 23, 6.2], [22, 5, 7], [-20, 3, 7], [-24, 24, 7], [-31, 12, 7], [30, 20, 7.5], [27, -14, 7], [-28, -16, 7.5], [-34, 32, 8], [36, 6, 8], [0, 40, 7], [18, 38, 8], [-18, 40, 7.5], [-42, 20, 8], [44, 26, 8]].forEach(([x, z, h], i) => { const t = makeRealTree(h, i + 2); t.position.set(x, 0, z); t.rotation.y = i * 1.3; scene.add(t); trees.push(t); });
  for (const [x, z, ry, wc, rc, sd] of [[-19, -5, 0.35, '#c9dbe0', '#5a3a30', 1], [20, -9, -0.4, '#e6b9a0', '#7a3a2a', 2], [-11, 31, Math.PI, '#e8d2a0', '#8a3a2a', 5], [9, 32, Math.PI, '#b9cfae', '#6a3a2a', 4]]) { const h = realHouse(makeHouse(8, 6, 3.4, wc, rc, sd, 1), wc); h.position.set(x, 0, z); h.rotation.y = ry; shade(h); scene.add(h); }
  makeHills(scene); makeForestBelt(scene, { dist: [170, 330], count: 1500 });
  st.vivid();

  // ---------- люди: 3D-модели стиля 3 ----------
  const S = 0.85; const hero = await makeActor({ model: 'businessman', height: 1.8, scale: S, dye: { Suit: '#27426e', Pants: '#223858', Tie: '#c9331f' }, hair: '#4a2f1e' });
  const nb = await makeActor({ model: 'man', height: 1.78, scale: S, outfit: false }); for (const c of [hero, nb]) { c.group.scale.setScalar(S); scene.add(c.group); }
  const keyA = makeKeys(), keyB = makeKeys(); nb.hands[0].add(keyA); hero.hands[0].add(keyB); for (const k of [keyA, keyB]) { k.scale.divideScalar(S); k.position.set(0.0, -0.1, 0.03); }
  const R1 = path5([[T.RUN1, 0, 4.6], [1.6, 0.5, 6.6], [T.CAR, 3.2, 8.05]], { ry0: 0, ry1: Math.PI / 2 });
  const NBX = -3.9, NBZ = 9.6, R2 = path5([[T.RUN2, 3.2, 8.05], [7.2, 0.4, 9.2], [T.NB, NBX + 0.85, NBZ - 0.02]], { ry0: Math.PI / 2, ry1: -Math.PI / 2 });
  const R3 = path5([[9.2, 2.2, 7.9], [9.9, 2.75, 7.8]], { ry1: Math.PI / 2 }); // после склейки — уже у машины
  const runT = (p) => ({ path: p, head: 0.7 });
  const TRACK_H = [[-5, 'LookAround', { off: 5.4, head: 0.7 }], [T.RUN1, 'Run', { ...runT(R1), mix: 0.22 }], [T.CAR - 0.1, 'Idle', { mix: 0.25 }], [T.ANGRY, 'AngryGesture', { mix: 0.3, hold: 2.2, head: 0.8 }], [T.WAVE + 0.35, 'Idle', { mix: 0.35 }], [T.RUN2, 'Run', { ...runT(R2), mix: 0.22 }], [T.NB - 0.12, 'Idle', { mix: 0.25 }]];
  const TRACK_W = [[-5, 'Walk', { path: R3 }], [9.8, 'Idle', { mix: 0.22 }], [T.WIN, 'Cheering', { mix: 0.28, off: 0.3, head: 0.8 }]];
  const TRACK_N = [[-5, 'Idle1', {}], [T.WAVE - 0.4, 'Waving1', { mix: 0.3, head: 0.8 }], [7.6, 'Idle', { mix: 0.35 }]];

  // ---------- мимика: эмоция к каждому событию ----------
  const FACE_H = [[-1, 'fear', { k: 0.75 }], [T.RUN1, { browDown: 0.35, browIn: 0.4, jaw: 0.3, stretch: 0.3 }, { mix: 0.25 }], [T.CAR, 'think', { look: [-0.2, -0.5] }], [T.TRY + 0.35, 'surprise', { mix: 0.12, k: 0.9, look: [-0.2, -0.5] }], [T.ANGRY, 'shout', { mix: 0.2 }], [4.75, 'angry', { mix: 0.3 }], [T.WAVE + 0.5, 'surprise', {}],
    [T.RUN2, { browDown: 0.3, smile: 0.3, jaw: 0.35 }, {}], [T.NB, 'smile', { look: [0, -0.35] }], [T.TAKE, 'joy', { mix: 0.15 }], [9.2, 'smile', {}], [T.PRESS - 0.2, 'think', { mix: 0.2, look: [0, -0.3] }], [T.WIN - 0.05, 'joy', { mix: 0.15 }], [T.WIN + 0.35, { smile: 1, cheek: 0.9, squint: 0.35, jaw: 0.75, upper: 0.5, browUp: 0.5 }, { mix: 0.2 }]];
  const FACE_N = [[-1, 'calm'], [T.WAVE - 0.3, 'joy', { mix: 0.3 }], [7.8, 'smile', { mix: 0.3, look: [0, -0.2] }]], TALK_H = [['где', 4.05, 4.3], ['ключи', 4.35, 4.75]], TALK_N = [['эй', 5.45, 5.75], ['лови', 5.85, 6.25]];

  // ---------- камера стиля 1: непрерывные наезды, перелёты 'whip', склейки 'cut' ----------
  const at = (ch, dx, y, dz) => (t) => { const g = ch === hero ? where(t) : { x: NBX, z: NBZ }; return [g.x + dx, y, g.z + dz]; };
  const where = (t) => (t < T.RUN2 - 0.14 ? R1 : t < 9.2 ? R2 : R3).at(t);
  const CK = [
    [0.0, [0.6, 0.75, 6.9], [0.14, 1.42, 4.6], 44], [0.9, [0.5, 0.9, 6.4], [0.14, 1.48, 4.6], 42],                                     // хук: снизу, герой на крыльце
    [1.35, at(hero, 0.6, 1.25, 3.6), at(hero, 0.2, 1.15, 0), 46, 'whip'], [2.3, at(hero, -1.6, 1.35, 3.1), at(hero, 0.2, 1.1, 0), 44],     // ведём бегущего
    [2.75, [1.7, 1.45, 11.0], [3.5, 1.2, 8.2], 38, 'whip'], [3.65, [1.9, 1.4, 10.6], [3.5, 1.2, 8.2], 35],                                // дёргает дверь
    [3.68, [6.5, 2.35, 7.3], [3.2, 1.42, 8.05], 40, 'cut'], [5.0, [6.2, 2.25, 7.1], [3.2, 1.45, 8.05], 37],                                       // через крышу машины: злится
    [5.38, [-1.4, 1.5, 8.0], [NBX, 1.4, NBZ], 40, 'whip'], [6.3, [-1.9, 1.55, 8.3], [NBX + 0.05, 1.5, NBZ], 35],                               // сосед с ключами
    [6.62, at(hero, -3.2, 1.0, 2.6), at(hero, 0, 1.1, 0), 46, 'whip'], [7.7, at(hero, -2.6, 0.95, 3.0), at(hero, 0, 1.1, 0), 46],            // бег через двор, камера впереди
    [8.2, [NBX + 0.7, 1.5, NBZ + 2.6], [NBX + 0.42, 1.25, NBZ], 44, 'whip'], [9.15, [NBX + 0.62, 1.4, NBZ + 2.2], [NBX + 0.42, 1.22, NBZ], 40], // ключи из рук в руки
    [9.2, [0.9, 1.2, 11.0], [2.75, 1.15, 7.8], 42, 'cut'], [10.2, [1.2, 1.25, 10.6], [3.0, 1.15, 7.8], 38],                                       // к машине
    [10.5, [1.5, 1.35, 13.4], [3.75, 1.0, 7.8], 42, 'whip'], [10.95, [1.5, 1.3, 13.2], [3.75, 1.0, 7.8], 41],                                                         // фонари мигают
    [11.35, [0.6, 0.7, 10.0], [3.0, 1.3, 7.8], 44, 'whip'], [13.2, [-0.9, 1.5, 11.6], [2.9, 1.45, 7.6], 42]];
  const camAt = camera5(CK, { beats: [T.TRY + 0.65, T.TAKE, T.PRESS] });

  const hud = cleanHUD(new HUDBase(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 12.3, subY: 0.79 }));
  await Promise.all([realReady(), charactersReady(), modelReady()]);
  const v = new THREE.Vector3();

  return { render(t) {
    // ---- позы: сначала каркас (взгляд, точные руки), затем клип, затем sync ----
    const late = t >= 9.2; hero.pose({}); nb.pose({}); follow5(hero, t, late ? [R3] : [R1, R2]); if (late) hero.group.rotation.y = Math.PI / 2 - (Math.PI / 2 + 0.55) * smooth(seg(t, T.WIN - 0.1, T.WIN + 0.5)); play5(hero, t, late ? TRACK_W : TRACK_H); nb.group.position.set(NBX, 0, NBZ); nb.group.rotation.y = 1.8 + (Math.PI / 2 - 1.8) * smooth(seg(t, 7.3, 7.9)); play5(nb, t, TRACK_N);
    // передача ключей: обе правые руки тянутся навстречу (каркас), клип отпускает руку
    const give = smooth(seg(t, 8.15, T.GIVE)) * (1 - smooth(seg(t, T.TAKE + 0.05, 9.4))), take = late ? 0 : smooth(seg(t, 8.3, T.TAKE - 0.08));
    const reach = (ch, k, z, a = 0.85, e = 0.55) => { if (k <= 0) return; ch.pose({ armR: [a, z, 0], elbowR: e }); ch.mo.armR = 1 - k; }; const tug = late ? 0 : smooth(seg(t, 2.45, T.TRY + 0.1)) * (1 - smooth(seg(t, T.ANGRY - 0.1, T.ANGRY + 0.15))); reach(hero, tug, 0.05, 0.42 - 0.1 * Math.max(0, wobble(t, T.TRY + 0.35, 3, 2.5)), 0.45); reach(nb, give, 0.12); reach(hero, take, 0.12);
    const press = late ? smooth(seg(t, 9.85, T.PRESS - 0.1)) * (1 - smooth(seg(t, T.WIN - 0.15, T.WIN + 0.1))) : 0; reach(hero, press, 0.1);
    hero.face.play(t, FACE_H, { talk: TALK_H, seed: 2 }); nb.face.play(t, FACE_N, { talk: TALK_N, seed: 5 });
    hero.sync(); nb.sync(); keyA.visible = t < T.TAKE; keyB.visible = t >= T.TAKE; for (const [k, ch] of [[keyA, nb], [keyB, hero]]) { ch.hands[0].getWorldQuaternion(k.quaternion).invert(); k.rotateY(0.6); }
    // ---- мир ----
    { const shut = t > T.TRY + 0.35 && t < T.TRY + 1.0 ? wobble(t, T.TRY + 0.35, 6, 5) : 0; car.rotation.x = shut * 0.012; const b = (t0) => smooth(seg(t, t0, t0 + 0.06)) * (1 - smooth(seg(t, t0 + 0.18, t0 + 0.28))); const l = Math.max(b(T.PRESS), b(T.PRESS + 0.34)); car.setLights(l, l * 1.4, 0.2); }
    for (const tr of trees) tr.userData.crown.rotation.z = Math.sin(t * 1.3 + tr.position.x) * 0.012;
    if (st.probe({ H: hero, N: nb })) return;
    st.frame(t, camAt);
    // ---- надписи ----
    const P = (o, x = 0, y = 0, z = 0) => hud.proj(o.localToWorld(v.set(x, y, z)), cam), pop = (a, b) => clamp(Math.min(seg(t, a, a + 0.35), 1 - seg(t, b - 0.12, b))), s = hud.s; hud.begin();
    if (t < 1.1) hud.stamp('2 МИНУТЫ!', pop(0.1, 1.1), '#fff', 0.15); if (t > 3.0 && t < 3.66) hud.stamp('ЗАПЕРТО!', pop(3.0, 3.66), '#fff', 0.2);
    if (t > 4.05 && t < 5.0) { const h = hud.headTop(hero, cam, 0.45); hud.bubble('ГДЕ КЛЮЧИ?!', h[0], h[1] - 70 * s, pop(4.05, 5.0)); }
    if (t > 5.5 && t < 6.4) { const [x, y] = P(keyA, 0, -0.05, 0); hud.callout('КЛЮЧИ', x, y, x + 170 * s, y - 260 * s, pop(5.5, 6.4)); }
    if (t > 9.2 && t < 10.2) { const [x, y] = P(keyB, 0, -0.05, 0); hud.callout('БРЕЛОК', x, y, x - 120 * s, y - 330 * s, pop(9.35, 10.2)); }
    if (t > 10.5 && t < 11.2) hud.stamp('ПИК-ПИК!', pop(10.5, 11.2), '#fff', 0.2); hud.title('УСПЕЛ!', H * 0.15, pop(11.5, 14), 120, '#ffd21f', 'ОСТАЛАСЬ МИНУТА');
    hud.subtitles(t); hud.end();
  } };
}
