// Готовые 3D-персонажи со скелетом и анимациями (src/assets/characters/*.glb).
// Источник: Quaternius «Ultimate Animated Character Pack», лицензия CC0 (можно использовать где угодно, без указания автора).
// У всех 50 людей один и тот же скелет и 11 анимаций:
//   Idle, Walk, Walk_Carry, Run (ускоренная Walk), Punch, PickUp, RecieveHit, Defeat, Victory, SitDown, StandUp, Shoot_OneHanded
//
//   import { loadCharacter } from '../characters.js';
//   const bob = await loadCharacter('Casual_Male', { height: 1.78, skin: 'medium' });
//   scene.add(bob);
//   // в render(t): поза полностью задаётся временем t (детерминированно, подходит для покадрового рендера)
//   bob.anim('Walk', t);                        // одна анимация, зациклена
//   bob.anim('Idle', t, { mix: 'Walk', k: 0.3 });  // смесь двух: 70% Idle + 30% Walk
//   bob.anim('Victory', t - 2, { loop: false });   // один раз, начиная с t = 2 c
//   bob.recolor({ Shirt: '#c0392b', Pants: '#2c3e50', Hair: '#3b2412' }); // перекрасить одежду (имена материалов — в userData.materials)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const DIR = './assets/characters/';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();

export const SKIN = { light: '#f1c7a5', fair: '#e0ac86', medium: '#c68a62', tan: '#a86b45', brown: '#7a4a2c', dark: '#4e2f1c' };

// Люди (без животных/монстров) с короткой подписью — для выбора в сценах
export const CHARACTERS = {
  Casual_Male: 'парень, футболка + джинсы', Casual_Female: 'девушка, повседневная', Casual2_Male: 'парень, худи', Casual2_Female: 'девушка, худи',
  Casual3_Male: 'парень, куртка', Casual3_Female: 'девушка, куртка', Casual_Bald: 'лысый мужчина', BaseCharacter: 'базовый (без одежды-деталей)',
  Suit_Male: 'мужчина в костюме', Suit_Female: 'женщина в костюме', Worker_Male: 'рабочий в каске', Worker_Female: 'рабочая в каске',
  Doctor_Male_Young: 'врач, молодой', Doctor_Female_Young: 'врач, молодая', Doctor_Male_Old: 'врач, пожилой', Doctor_Female_Old: 'врач, пожилая',
  OldClassy_Male: 'дедушка', OldClassy_Female: 'бабушка', Chef_Male: 'повар', Chef_Female: 'повар (ж)', Chef_Hat: 'повар в колпаке',
  Soldier_Male: 'солдат', Soldier_Female: 'солдат (ж)', BlueSoldier_Male: 'спецназ', BlueSoldier_Female: 'спецназ (ж)',
  Cowboy_Male: 'ковбой', Cowboy_Female: 'ковбойша', Cowboy_Hair: 'ковбой без шляпы', Pirate_Male: 'пират', Pirate_Female: 'пиратка',
  Ninja_Male: 'ниндзя', Ninja_Female: 'ниндзя (ж)', Ninja_Male_Hair: 'ниндзя с волосами', Ninja_Sand: 'ниндзя песочный', Ninja_Sand_Female: 'ниндзя песочная',
  Kimono_Male: 'кимоно', Kimono_Female: 'кимоно (ж)', Viking_Male: 'викинг', Viking_Female: 'викинг (ж)', VikingHelmet: 'викинг в шлеме',
  Knight_Male: 'рыцарь', Knight_Golden_Male: 'золотой рыцарь', Knight_Golden_Female: 'золотой рыцарь (ж)', Wizard: 'волшебник', Witch: 'ведьма',
  Elf: 'эльф', Goblin_Male: 'гоблин', Goblin_Female: 'гоблин (ж)', Zombie_Male: 'зомби', Zombie_Female: 'зомби (ж)', Cow: 'корова-костюм', Pug: 'мопс-костюм',
};
const NONHUMAN_SKIN = new Set(['Goblin_Male', 'Goblin_Female', 'Zombie_Male', 'Zombie_Female', 'Cow', 'Pug']);

// ---- общая библиотека Mixamo-анимаций (src/assets/characters/anims/mixamo_anims.glb, список — docs/mixamo_animations.md) ----
// Любой персонаж со скелетом Mixamo (Remy, Mixamo_Ch*) может играть любой клип библиотеки: hero.anim('SneakWalk', t).
// Ход корня (Hips по x/z) из клипов убирается, скорость доступна через hero.speed(name); перемещение бёдер масштабируется под рост.
let animLib = null;
const inPlace = (c) => { const tr = c.tracks.find((q) => /Hips\.position$/.test(q.name)); if (!tr) return [0, 0]; const v = tr.values, L = v.length, T = tr.times;
  const dx = v[L - 3] - v[0], dz = v[L - 1] - v[2], d = T[T.length - 1] - T[0] || 1; if (Math.hypot(dx, dz) < 1e-3) return [0, 0];
  for (let i = 0; i < T.length; i++) { const u = (T[i] - T[0]) / d; v[i * 3] -= dx * u; v[i * 3 + 2] -= dz * u; } return [dx / d, dz / d]; };
export function loadAnimLibrary() {
  return animLib || (animLib = loader.loadAsync(DIR + 'anims/mixamo_anims.glb').then((gl) => {
    const hips = gl.scene.getObjectByName('mixamorigHips'); const clips = {}, raw = {}, drift = {};
    for (const c of gl.animations) { raw[c.name] = c.clone(); drift[c.name] = inPlace(c); clips[c.name] = c; }
    return { clips, raw, drift, hy: hips ? hips.position.y : 1, names: Object.keys(clips) }; }));
}
const scaleHips = (c, k) => { if (Math.abs(k - 1) < 1e-3) return c; const cc = c.clone(); for (const tr of cc.tracks) if (/Hips\.position$/.test(tr.name)) for (let i = 0; i < tr.values.length; i++) tr.values[i] *= k; return cc; };

// opts: height (м, по умолчанию 1.75), skin ('light'|'fair'|'medium'|'tan'|'brown'|'dark'|'#hex'|null = оставить),
//       eyes (цвет глаз, '#1d1612'), colors {Материал: цвет}, shadows (true), runSpeed (1.7 — множитель Walk для Run)
export async function loadCharacter(id, o = {}) {
  if (!cache.has(id)) cache.set(id, loader.loadAsync(DIR + id + '.glb'));
  const gltf = await cache.get(id);
  const isMixamo = !!gltf.scene.getObjectByName('mixamorigHips'); const lib = isMixamo && o.animLib !== false ? await loadAnimLibrary() : null;
  const kLib = lib ? gltf.scene.getObjectByName('mixamorigHips').position.y / lib.hy : 1;
  const inner = SkeletonUtils.clone(gltf.scene);
  const mats = {};
  inner.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = o.shadows ?? true; m.receiveShadow = true; m.frustumCulled = false;
    const arr = Array.isArray(m.material) ? m.material : [m.material];
    const cl = arr.map((mt) => { const c = mt.clone(); c.roughness = 0.85; c.metalness = 0; (mats[c.name] ||= []).push(c); return c; });
    m.material = Array.isArray(m.material) ? cl : cl[0];
  });
  const g = new THREE.Group(); g.name = id; g.add(inner);
  const mixer = new THREE.AnimationMixer(inner);
  const clips = {}; for (const c of gltf.animations) clips[c.name.split('|').pop()] = c;
  // Mixamo-клипы без «In Place»: убираем движение корня (Hips) по x/z, запоминаем скорость клипа (м/с) — героя двигает история
  const rootDrift = {}; for (const [n, c] of Object.entries(clips)) { const tr = c.tracks.find((q) => /Hips\.position$/.test(q.name)); if (!tr) continue; const v = tr.values, L = v.length;
    const dx = v[L - 3] - v[0], dz = v[L - 1] - v[2]; if (Math.hypot(dx, dz) < 1e-3 || o.rootMotion) continue; const T = tr.times, d = T[T.length - 1] - T[0] || 1;
    if (!cache.has(id + '#inplace:' + n)) { for (let i = 0; i < T.length; i++) { const u = (T[i] - T[0]) / d; v[i * 3] -= dx * u; v[i * 3 + 2] -= dz * u; } cache.set(id + '#inplace:' + n, true); }
    rootDrift[n] = [dx / d, dz / d]; }
  // рост: измеряем в позе Idle (первый кадр) по реальным (скиннинговым) вершинам
  if (clips.Idle) { const a0 = mixer.clipAction(clips.Idle); a0.play(); mixer.update(0); a0.stop(); }
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner, true); const size = box.getSize(new THREE.Vector3());
  const k = (o.height ?? 1.75) / size.y;
  inner.scale.multiplyScalar(k); inner.position.y -= box.min.y * k;
  const hipsBone = inner.getObjectByName('mixamorigHips') || null; const ws = new THREE.Vector3(); if (hipsBone) { inner.updateMatrixWorld(true); hipsBone.parent.getWorldScale(ws); }
  const speed = {}; for (const [n, [vx, vz]] of Object.entries(rootDrift)) speed[n] = Math.hypot(vx, vz) * (ws.x || 1);
  const libClip = (n) => { if (!lib || !lib.clips[n]) return null; clips[n] = scaleHips(o.rootMotion ? lib.raw[n] : lib.clips[n], kLib);
    if (!o.rootMotion) { const [vx, vz] = lib.drift[n]; if (vx || vz) speed[n] = Math.hypot(vx, vz) * kLib * (ws.x || 1); } return clips[n]; };
  const runAlias = !clips.Run;
  const actions = {}; const act = (n) => {
    if (n === 'Run' && runAlias) n = 'Walk';
    if (!clips[n]) libClip(n);
    if (!actions[n]) { if (!clips[n]) throw new Error(`${id}: нет анимации ${n}. Есть: ${[...new Set(Object.keys(clips).concat(lib ? lib.names : []))].join(', ')}`); actions[n] = mixer.clipAction(clips[n]); actions[n].play(); actions[n].setEffectiveWeight(0); }
    return actions[n];
  };
  const runK = runAlias ? (o.runSpeed ?? 1.7) : 1;
  g.userData = { id, size: size.clone().multiplyScalar(k), materials: mats, clips: [...new Set(Object.keys(clips).concat('Run', lib ? lib.names : []))], mixer, speed };
  // поза из времени: name/time + опциональная смесь со второй анимацией
  g.anim = (name, t, { loop = true, mix = null, k: wk = 0, mixT = t, speed = 1 } = {}) => {
    for (const a of Object.values(actions)) a.setEffectiveWeight(0);
    const set = (n, tt, w) => { const a = act(n); const d = a.getClip().duration; let s = tt * speed * (n === 'Run' ? runK : 1); s = loop ? ((s % d) + d) % d : THREE.MathUtils.clamp(s, 0, d - 1e-4); a.time = s; a.setEffectiveWeight(w); };
    set(name, t, mix ? 1 - wk : 1); if (mix && wk > 0) set(mix, mixT, wk);
    mixer.update(0);
    return g;
  };
  g.duration = (name) => act(name).getClip().duration / (name === 'Run' ? runK : 1);
  // скорость хода клипа в м/с (для клипов с движением корня): hero.position.z += hero.speed('Walk') * dt — ноги не скользят
  g.speed = (name) => { if (!clips[name]) libClip(name); return speed[name] ?? (name === 'Run' && runAlias ? (speed.Walk ?? 0) * runK : 0); };
  g.recolor = (map) => { for (const [n, c] of Object.entries(map)) for (const mt of mats[n] || []) mt.color.set(c); return g; };
  const skin = o.skin === undefined ? (NONHUMAN_SKIN.has(id) ? null : 'fair') : o.skin;
  if (skin) g.recolor({ Skin: SKIN[skin] || skin, Face: o.eyes ?? '#1d1612' }); // в оригинале кожа чёрная, а глаза белые — на светлой коже глаза делаем тёмными
  if (o.colors) g.recolor(o.colors);
  g.anim('Idle', 0);
  return g;
}
export const charactersReady = () => Promise.all([...cache.values()]);
