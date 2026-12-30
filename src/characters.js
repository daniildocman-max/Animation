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


// ---- ретаргетинг Mixamo-анимаций под скелет модели ----
// Все клипы сняты со скелета Remy (библиотека и встроенные Idle/Walk/Run/…). У других моделей Mixamo исходные повороты костей
// другие (плечи, шея), и чужие повороты «как есть» задирают плечи и прячут шею. Пересчёт: мировое отклонение кости от исходной позы
// у источника переносится на исходную позу цели: q' = inv(Wt(родитель)) · Ws(родитель) · q · inv(Ws(кость)) · Wt(кость).
const restOf = (root) => { root.updateMatrixWorld(true); const r = new Map(), q = new THREE.Quaternion();
  root.traverse((o) => { if (!/^mixamorig/.test(o.name) || r.has(o.name)) return; const w = o.getWorldQuaternion(new THREE.Quaternion()); const pw = o.parent ? o.parent.getWorldQuaternion(q.clone()) : new THREE.Quaternion(); r.set(o.name, { w, pw }); }); return r; };
const retargetCache = new Map();
function retargetClip(clip, src, dst, key) {
  if (!src || !dst || src === dst) return clip; if (retargetCache.has(key)) return retargetCache.get(key);
  const c = clip.clone(), q = new THREE.Quaternion(), A = new THREE.Quaternion(), B = new THREE.Quaternion(), v = new THREE.Vector3();
  for (const tr of c.tracks) { const [bone, prop] = tr.name.split('.'); const s = src.get(bone), d = dst.get(bone); if (!s || !d) continue;
    A.copy(d.pw).invert().multiply(s.pw); B.copy(s.w).invert().multiply(d.w);
    const val = tr.values;
    if (prop === 'quaternion') for (let i = 0; i < val.length; i += 4) { q.fromArray(val, i); q.premultiply(A).multiply(B).normalize(); q.toArray(val, i); }
    else if (prop === 'position') for (let i = 0; i < val.length; i += 3) { v.fromArray(val, i).applyQuaternion(A); v.toArray(val, i); } }
  retargetCache.set(key, c); return c;
}
const restCache = new Map();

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
    return { clips, raw, drift, hy: hips ? hips.position.y : 1, names: Object.keys(clips), rest: restOf(gl.scene) }; }));
}
const scaleHips = (c, k) => { if (Math.abs(k - 1) < 1e-3) return c; const cc = c.clone(); for (const tr of cc.tracks) if (/Hips\.position$/.test(tr.name)) for (let i = 0; i < tr.values.length; i++) tr.values[i] *= k; return cc; };


// ---- перекраска одежды реалистичных персонажей (Mixamo): кожа и одежда там на одной текстуре, поэтому красим пиксели зоны ----
// Зона = материал (подстрока имени; 'body' — материалы на …body) + фильтр по цвету пикселя в HSV (h 0..360, через 360 можно: [340, 372]; s/v 0..1) + необязательные исключённые прямоугольники UV.
// Перекраска сохраняет светотень: новый цвет × (яркость пикселя / средняя яркость зоны). Зоны и цвета — в OUTFIT_ZONES ниже.
//   const s = await castMember('soldier2', { outfit: { uniform: '#2f3b55' } });   // синяя форма
//   const p = await castMember('prisoner', { outfit: { suit: 7 } });               // число = случайный цвет из палитры по зерну (детерминированно)
//   s.repaint({ uniform: '#5a4a32' });                                            // перекрасить уже загруженного
const ANY = {};
// палитры по смыслу одежды: случайный наряд берёт цвет только из палитры своей зоны (солдат не станет розовым)
export const OUTFIT_PALETTES = {
  casual:   ['#c0392b', '#2b6b8a', '#2f6b3a', '#e8e4da', '#3a3a3a', '#8a3a6a', '#d0a03a', '#4b3a5a', '#1f4f4a', '#a35a2b', '#6b8aa3', '#7a1f2b', '#c8c2b0', '#2a2f4a'],
  bottoms:  ['#2b3a55', '#3a4a6b', '#1f1f24', '#4a4a4a', '#5a4a32', '#7a6a4a', '#c8c2b0', '#3a4a3a', '#6b6b70', '#2a2f3a'],
  military: ['#4a5a3a', '#5a5a3a', '#3a4a30', '#6b6040', '#5a4a32', '#7a6a4a', '#4a4a44', '#2f3b55', '#3a3f3a', '#c8c2b0'],
  tactical: ['#1f2024', '#2a2f3a', '#2f3b55', '#3a4a30', '#4a4a44', '#5a5040', '#2a3a3a'],
  prison:   ['#e8622a', '#f08a24', '#d84a1a', '#e0b020', '#c8c2b0', '#5a6a7a', '#e8e4da'],
  suit:     ['#1f2a44', '#2a2f3a', '#1f1f24', '#4a4a4a', '#3a2f2a', '#2f3b55', '#5a5a60', '#3a2a3a', '#2a3a30', '#6b2b2b'],
  hivis:    ['#f06a1a', '#e8e020', '#b8e030', '#f04a1a', '#3a8ad0'],
  shoes:    ['#1f1f24', '#e8e4da', '#7a5a3a', '#4a4a4a', '#a33b2b', '#2b4a6b'],
};
export const OUTFIT_ZONES = {
  Remy:        { top: { mat: 'Topmat', pal: 'casual' }, bottom: { mat: 'Bottommat', pal: 'bottoms' }, shoes: { mat: 'Shoesmat', pal: 'shoes' } },
  Mixamo_Ch01: { top: { mat: 'body', pal: 'casual', s: [0, 0.22], v: [0.55, 1], not: [[0.38, 0.38, 1, 1]] }, bottom: { mat: 'body', pal: 'bottoms', h: [190, 235], s: [0.18, 1], v: [0.12, 1] } },
  Mixamo_Ch02: { top: { mat: 'body', pal: 'casual', h: [18, 48], s: [0.5, 1], v: [0.45, 1], not: [[0.45, 0.45, 1, 1]] }, bottom: { mat: 'body', pal: 'bottoms', h: [190, 235], s: [0.18, 1], v: [0.12, 1] } },
  Mixamo_Ch06: { hoodie: { mat: 'Ch06_body', pal: 'casual', s: [0, 0.7], v: [0, 0.2], not: [[0.35, 0.55, 1, 1]] } },
  Mixamo_Ch07: { suit: { mat: 'body', pal: 'suit', h: [195, 245], s: [0.3, 1], v: [0.08, 1] } },
  Mixamo_Ch17: { vest: { mat: 'body', pal: 'hivis', h: [0, 38], s: [0.72, 1], v: [0.5, 1], not: [[0.4, 0.45, 1, 1]] } },
  Mixamo_Ch21: { shirt: { mat: 'body', pal: 'casual', h: [195, 235], s: [0.2, 1], v: [0.1, 1] } },
  Mixamo_Ch26: { jeans: { mat: 'body', pal: 'bottoms', h: [195, 230], s: [0.18, 0.7], v: [0.2, 1], not: [[0.6, 0, 1, 0.55]] } },
  Mixamo_Ch28: { outfit: { mat: 'body', pal: 'casual', s: [0, 0.7], v: [0, 0.22], not: [[0.35, 0.5, 1, 1]] } },
  Mixamo_Ch32: { suit: { mat: 'body', pal: 'prison', h: [5, 32], s: [0.72, 1], v: [0.45, 1] } },
  Mixamo_Ch33: { suit: { mat: 'body', pal: 'suit', h: [195, 250], s: [0.15, 1], v: [0.05, 1] } },
  Mixamo_Ch35: { uniform: { mat: 'Ch35_body', pal: 'tactical', h: [200, 270], s: [0.08, 1], v: [0.04, 1] } },
  Mixamo_Ch42: { shirt: { mat: 'body', pal: 'casual', h: [340, 372], s: [0.6, 1], v: [0.35, 1], not: [[0, 0.75, 0.6, 1]] }, shorts: { mat: 'body', pal: 'bottoms', h: [190, 225], s: [0.15, 0.7], v: [0.5, 1] } },
  Mixamo_Ch49: { uniform: { mat: 'body1', pal: 'military' } },
};
// палитра для случайных цветов (outfit: { зона: число })
export const OUTFIT_PALETTE = ['#2f3b55', '#4a5a3a', '#6b2b2b', '#2b4a6b', '#3a3a3a', '#5a4a32', '#7a6a4a', '#1f4f4a', '#4b3a5a', '#8a3a1a', '#c8c2b0', '#2a2f2a', '#a33b2b', '#3b6b8a', '#d0a03a', '#e8e4da'];
const rnd = (seed) => { let x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const pickColor = (c, i, pal) => { if (typeof c !== 'number') return c; const P = OUTFIT_PALETTES[pal] || OUTFIT_PALETTE; return P[Math.floor(rnd(c + i * 13.37) * P.length)]; };
// ---- случайные наряды на весь ролик ----
// render.js выбирает одно зерно на запуск и передаёт его всем потокам (?outfitSeed=N): внутри ролика наряды постоянны,
// в следующем ролике — другие. Повторить удачный вариант: node render.js video ... --seed N. Без render.js (просмотр в браузере) зерно = 1.
export const VIDEO_SEED = (() => { try { const v = new URLSearchParams(location.search).get('outfitSeed'); return v != null && v !== '' ? +v : 1; } catch { return 1; } })();
const hashStr = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 100000; };
// случайный наряд для модели: { зона: цвет из палитры зоны }; key отличает персонажей одной модели в одном ролике
export function randomOutfit(id, key = '', seed = VIDEO_SEED) {
  const Z = OUTFIT_ZONES[id]; if (!Z) return null; const base = seed * 7.13 + hashStr(id + '|' + key) * 0.0173;
  return Object.fromEntries(Object.entries(Z).map(([zn, z], i) => { const P = OUTFIT_PALETTES[z.pal] || OUTFIT_PALETTE; return [zn, P[Math.floor(rnd(base + i * 3.71) * P.length)]]; }));
}
const inR = (x, r, f, lo = -1e9, hi = 1e9) => { if (!r) return 1; let w = 0; for (let i = 0; i < r.length; i += 2) { const a = r[i], b = r[i + 1];
  w = Math.max(w, Math.min(a <= lo ? 1 : THREE.MathUtils.smoothstep(x, a - f, a + f), b >= hi ? 1 : 1 - THREE.MathUtils.smoothstep(x, b - f, b + f))); } return w; };
const zoneTex = new Map(); // кэш: модель+материал+цвета → текстура
function paintTexture(src, rules, key) {
  if (zoneTex.has(key)) return zoneTex.get(key);
  const img = src.image, W = img.width, H = img.height; const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0); const id = cx.getImageData(0, 0, W, H), d = id.data, n = W * H;
  const col = new THREE.Color();
  for (const { z, color } of rules) {
    const w = new Float32Array(n), L = new Float32Array(n); let sw = 0, sl = 0;
    for (let i = 0; i < n; i++) { const r = d[i * 4] / 255, g = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn;
      let h = 0; if (c > 1e-5) h = mx === r ? 60 * (((g - b) / c) % 6) : mx === g ? 60 * ((b - r) / c + 2) : 60 * ((r - g) / c + 4); if (h < 0) h += 360;
      const s = mx > 0 ? c / mx : 0; let k = inR(s, z.s, 0.04, 0, 1) * inR(mx, z.v, 0.04, 0, 1) * (z.h ? Math.max(inR(h, z.h, 6), inR(h + 360, z.h, 6)) : 1) * (mx > 0.015 ? 1 : 0);
      if (k > 0 && z.not) { const u = (i % W) / W, v = Math.floor(i / W) / H; for (const [u0, v0, u1, v1] of z.not) if (u >= u0 && u <= u1 && v >= v0 && v <= v1) { k = 0; break; } }
      w[i] = k; L[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b; sw += k; sl += k * L[i]; }
    if (sw < 1) continue; let mean = sl / sw; { let a = 0, b = 0; for (let i = 0; i < n; i++) if (w[i] && L[i] > mean * 0.5) { a += w[i] * L[i]; b += w[i]; } if (b > 0) mean = a / b; } mean = Math.max(0.02, mean); const hx = col.set(color).getHex(); // тёмный фон/швы не занижают среднее
    const tr = hx >> 16 & 255, tg = hx >> 8 & 255, tb = hx & 255;
    for (let i = 0; i < n; i++) { const k = w[i]; if (!k) continue; const m = Math.min(2.2, L[i] / mean);
      d[i * 4] += (Math.min(255, tr * m) - d[i * 4]) * k; d[i * 4 + 1] += (Math.min(255, tg * m) - d[i * 4 + 1]) * k; d[i * 4 + 2] += (Math.min(255, tb * m) - d[i * 4 + 2]) * k; } }
  cx.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.flipY = src.flipY; t.colorSpace = src.colorSpace; t.wrapS = src.wrapS; t.wrapT = src.wrapT; t.anisotropy = src.anisotropy;
  zoneTex.set(key, t); return t;
}
function repaintMats(id, mats, outfit) {
  const Z = OUTFIT_ZONES[id] || ANY; let i = 0; const byMat = new Map();
  for (const [zn, c] of Object.entries(outfit)) { const z = Z[zn]; i++;
    if (!z) throw new Error(`${id}: нет зоны одежды «${zn}». Есть: ${Object.keys(Z).join(', ') || '— (добавьте в OUTFIT_ZONES)'}`);
    const color = pickColor(c, i, z.pal);
    for (const mn of Object.keys(mats)) if (z.mat === 'body' ? /body$/i.test(mn) : mn.toLowerCase().includes(z.mat.toLowerCase())) { if (!byMat.has(mn)) byMat.set(mn, []); byMat.get(mn).push({ z, color }); } }
  for (const [mn, rules] of byMat) for (const mt of mats[mn]) {
    const whole = rules.filter((r) => !r.z.h && !r.z.s && !r.z.v && !r.z.not);
    if (!mt.userData.map0) mt.userData.map0 = mt.map;
    if (whole.length === rules.length && !mt.map) { mt.color.set(rules[rules.length - 1].color); continue; }
    const src = mt.userData.map0; if (!src) { mt.color.set(rules[rules.length - 1].color); continue; }
    mt.map = paintTexture(src, rules, id + '|' + mn + '|' + JSON.stringify(rules.map((r) => [r.z, r.color]))); mt.color.set('#ffffff'); mt.needsUpdate = true; }
}


// ---- кожа под волосами ----
// У некоторых моделей (Remy) сквозь просветы в причёске видна телесная кожа головы — светлые «проплешины» в волосах.
// Кожу, лежащую прямо под волосами, подкрашиваем (цвета вершин) в средний цвет волос с плавным краем. Считается один раз на модель.
const texReader = (tex) => { const img = tex && tex.image; if (!img || !img.width) return null; const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0); const d = cx.getImageData(0, 0, img.width, img.height).data, W = img.width, H = img.height;
  return (u, v) => { u -= Math.floor(u); v -= Math.floor(v); if (tex.flipY) v = 1 - v; const i = (Math.min(H - 1, Math.floor(v * H)) * W + Math.min(W - 1, Math.floor(u * W))) * 4; return [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, d[i + 3] / 255]; }; };
function tintScalp(inner) {
  const hair = [], body = []; inner.traverse((m) => { if (!m.isSkinnedMesh) return; if (/hair/i.test(m.name)) hair.push(m); else if (/body/i.test(m.material.name || '')) body.push(m); });
  const head = inner.getObjectByName('mixamorigHead'); if (!hair.length || !body.length || !head) return;
  inner.updateMatrixWorld(true); const c = head.getWorldPosition(new THREE.Vector3()), v = new THREE.Vector3();
  const topB = inner.getObjectByName('mixamorigHeadTop_End'); const HH = topB ? topB.getWorldPosition(new THREE.Vector3()).y - c.y : 0; if (HH <= 0) return;
  const hp = []; const hb = new THREE.Box3(); const hc = [0, 0, 0]; let hn = 0;
  for (const m of hair) { const P = m.geometry.attributes.position, UV = m.geometry.attributes.uv, rd = texReader(m.material.map);
    for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); hp.push(v.x, v.y, v.z); hb.expandByPoint(v);
      if (rd && UV) { const px = rd(UV.getX(i), UV.getY(i)); if (px[3] > 0.5) { hc[0] += px[0]; hc[1] += px[1]; hc[2] += px[2]; hn++; } } } }
  if (!hn) return; hc[0] /= hn; hc[1] /= hn; hc[2] /= hn;
  const hs = hb.getSize(new THREE.Vector3()).length(), r1 = 0.02 * hs, r2 = 0.045 * hs, cell = r2, grid = new Map(), key = (x, y, z) => Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell);
  for (let i = 0; i < hp.length; i += 3) { const k = key(hp[i], hp[i + 1], hp[i + 2]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
  for (const m of body) { const g = m.geometry; if (g.userData.scalpDone) continue; g.userData.scalpDone = true;
    const P = g.attributes.position, UV = g.attributes.uv, rd = texReader(m.material.map); if (!rd || !UV) continue;
    const col = new Float32Array(P.count * 3).fill(1); let any = false;
    for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld);
      const zone = v.z < c.z ? THREE.MathUtils.smoothstep(v.y, c.y - 0.1 * HH, c.y) : THREE.MathUtils.smoothstep(v.y, c.y + 0.55 * HH, c.y + 0.7 * HH); if (zone <= 0) continue; // только кожа головы: выше бровей и затылок, лицо не трогаем
      const dv = v.distanceTo(c); let best = 1e9;
      const gx = Math.floor(v.x / cell), gy = Math.floor(v.y / cell), gz = Math.floor(v.z / cell);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let e = -1; e <= 1; e++) { const L = grid.get((gx + a) + ',' + (gy + b) + ',' + (gz + e)); if (!L) continue;
        for (const j of L) { const dx = hp[j] - v.x, dy = hp[j + 1] - v.y, dz = hp[j + 2] - v.z, dd = Math.hypot(dx, dy, dz); if (dd >= best) continue;
          if (Math.hypot(hp[j] - c.x, hp[j + 1] - c.y, hp[j + 2] - c.z) < dv + 0.002 * hs) continue; best = dd; } } // волосы снаружи кожи
      const w = zone * (1 - THREE.MathUtils.smoothstep(best, r1, r2)); if (w <= 0) continue;
      const sk = rd(UV.getX(i), UV.getY(i)); any = true;
      for (let k = 0; k < 3; k++) col[i * 3 + k] = 1 + (Math.min(1.6, Math.max(0.05, hc[k] / Math.max(0.03, sk[k]))) - 1) * w; }
    if (any) g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
}
// opts: height (м, по умолчанию 1.75), skin ('light'|'fair'|'medium'|'tan'|'brown'|'dark'|'#hex'|null = оставить),
//       eyes (цвет глаз, '#1d1612'), colors {Материал: цвет}, outfit {зона: '#hex' | число-зерно} (см. OUTFIT_ZONES), shadows (true), runSpeed (1.7 — множитель Walk для Run)
export async function loadCharacter(id, o = {}) {
  if (!cache.has(id)) cache.set(id, loader.loadAsync(DIR + id + '.glb'));
  const gltf = await cache.get(id);
  const isMixamo = !!gltf.scene.getObjectByName('mixamorigHips'); const lib = isMixamo && o.animLib !== false ? await loadAnimLibrary() : null;
  const kLib = lib ? gltf.scene.getObjectByName('mixamorigHips').position.y / lib.hy : 1;
  const inner = SkeletonUtils.clone(gltf.scene);
  inner.traverse((b) => { if (/^mixamorig/.test(b.name)) { b.userData.restQ = b.quaternion.clone(); b.userData.restP = b.position.clone(); } }); // исходная поза скелета (для src/style5.js)
  const mats = {};
  inner.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = o.shadows ?? true; m.receiveShadow = true; m.frustumCulled = false;
    const arr = Array.isArray(m.material) ? m.material : [m.material];
    const cl = arr.map((mt) => { const c = mt.clone(); c.roughness = 0.85; c.metalness = 0; (mats[c.name] ||= []).push(c);
      for (const tx of [c.map, c.normalMap]) if (tx && tx.anisotropy < 8) { tx.anisotropy = 8; tx.needsUpdate = true; } // текстуры не мылятся под углом (ткань, волосы, щёки в профиль)
      return c; });
    m.material = Array.isArray(m.material) ? cl : cl[0];
  });
  const g = new THREE.Group(); g.name = id; g.add(inner);
  const mixer = new THREE.AnimationMixer(inner);
  const clips = {}; for (const c of gltf.animations) clips[c.name.split('|').pop()] = c;
  // Mixamo-клипы без «In Place»: убираем движение корня (Hips) по x/z, запоминаем скорость клипа (м/с) — героя двигает история
  const rootDrift = {}; for (const [n, c] of Object.entries(clips)) { const tr = c.tracks.find((q) => /Hips\.position$/.test(q.name)); if (!tr) continue; const v = tr.values, L = v.length;
    const known = cache.get(id + '#inplace:' + n); if (known && !o.rootMotion) { rootDrift[n] = known; continue; } // клипы у копий модели общие: ход уже убран первым экземпляром, скорость берём его
    const dx = v[L - 3] - v[0], dz = v[L - 1] - v[2]; if (Math.hypot(dx, dz) < 1e-3 || o.rootMotion) continue; const T = tr.times, d = T[T.length - 1] - T[0] || 1;
    if (!cache.has(id + '#inplace:' + n)) { for (let i = 0; i < T.length; i++) { const u = (T[i] - T[0]) / d; v[i * 3] -= dx * u; v[i * 3 + 2] -= dz * u; } cache.set(id + '#inplace:' + n, [dx / d, dz / d]); }
    rootDrift[n] = [dx / d, dz / d]; }
  // клипы сняты со скелета Remy → пересчитать под исходную позу этой модели (o.retarget: false — как раньше)
  const doRT = lib && o.retarget !== false && id !== 'Remy'; if (doRT && !restCache.has(id)) restCache.set(id, restOf(gltf.scene));
  const RT = (c, k) => doRT ? retargetClip(c, lib.rest, restCache.get(id), id + '|' + k) : c;
  for (const n of Object.keys(clips)) clips[n] = RT(clips[n], 'own:' + n);
  // рост: измеряем в позе Idle (первый кадр) по реальным (скиннинговым) вершинам
  if (clips.Idle) { const a0 = mixer.clipAction(clips.Idle); a0.play(); mixer.update(0); a0.stop(); }
  if (o.scalpTint !== false) { tintScalp(inner); inner.traverse((m) => { if (m.isMesh && m.geometry.attributes.color && !Array.isArray(m.material)) { m.material.vertexColors = true; m.material.needsUpdate = true; } }); }
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner, true); const size = box.getSize(new THREE.Vector3());
  const k = (o.height ?? 1.75) / size.y;
  inner.scale.multiplyScalar(k); inner.position.y -= box.min.y * k;
  const hipsBone = inner.getObjectByName('mixamorigHips') || null; const ws = new THREE.Vector3(); if (hipsBone) { inner.updateMatrixWorld(true); hipsBone.parent.getWorldScale(ws); }
  const speed = {}; for (const [n, [vx, vz]] of Object.entries(rootDrift)) speed[n] = Math.hypot(vx, vz) * (ws.x || 1);
  const libClip = (n) => { if (!lib || !lib.clips[n]) return null; clips[n] = RT(scaleHips(o.rootMotion ? lib.raw[n] : lib.clips[n], kLib), 'lib:' + n + (o.rootMotion ? ':rm' : '') + ':' + kLib.toFixed(4));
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
  g.repaint = (outfit) => { repaintMats(id, mats, outfit); return g; };
  // сломанные ресницы: у некоторых моделей (Remy) ресницам досталась текстура тела без прозрачности — рисуются чёрной «подводкой»; скрываем
  { const bodyMaps = new Set(); inner.traverse((m) => { if (m.isMesh && /body/i.test(m.material.name || '') && m.material.map) bodyMaps.add(m.material.map.source); });
    inner.traverse((m) => { if (m.isMesh && /eyelash/i.test(m.name + ' ' + (m.material.name || '')) && m.material.map && bodyMaps.has(m.material.map.source) && o.lashes !== true) m.visible = false; }); }
  g.userData.outfitZones = Object.keys(OUTFIT_ZONES[id] || {});
  if (o.outfit) g.repaint(o.outfit);
  g.anim('Idle', 0);
  return g;
}
export const charactersReady = () => Promise.all([...cache.values()]);
