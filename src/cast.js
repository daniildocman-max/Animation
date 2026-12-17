// АКТЁРЫ СТИЛЯ 3 — единственное место, где роли привязаны к 3D-моделям.
// Чтобы заменить модель: положить новый .glb (со скелетом и анимациями) в src/assets/characters/
// и поменять `model` у нужной роли. Истории не трогать — они берут персонажей только через castMember().
//   import { castMember } from '../cast.js';
//   const hero = await castMember('hero'); scene.add(hero); ... в render(t): hero.anim('Walk', t);
//   const extra = await castMember('Casual3_Female', { skin: 'tan' }); // любое имя модели вне ролей тоже работает
//   const s = await castMember('soldier2', { outfit: { uniform: '#2f3b55' } }); // другой цвет одежды (зоны — OUTFIT_ZONES в characters.js)
import { loadCharacter, randomOutfit } from './characters.js';

export const CAST = {
  hero:     { model: 'Remy',              height: 1.78, skin: null },      // главный герой: Mixamo Remy (Idle, Walk, Run, Terrified, Stab)
  heroLowpoly: { model: 'Casual_Male',    height: 1.78, skin: 'fair' },    // прежний герой (Quaternius)
  // ---- реалистичные персонажи Mixamo (у всех анимации Idle, Walk, Run, Terrified, Stab; превью docs/models_preview/mixamo_characters.jpg) ----
  man:         { model: 'Mixamo_Ch01', height: 1.80, skin: null },  // лысый мужчина, белое поло, джинсы
  blonde:      { model: 'Mixamo_Ch02', height: 1.65, skin: null },  // блондинка, свитшот, джинсовые шорты
  hoodie:      { model: 'Mixamo_Ch06', height: 1.82, skin: null },  // парень в чёрном худи, кепка, наушники
  businesswoman: { model: 'Mixamo_Ch07', height: 1.68, skin: null }, // женщина в синем брючном костюме
  builder:     { model: 'Mixamo_Ch17', height: 1.80, skin: null },  // строитель: каска, оранжевый жилет
  woman:       { model: 'Mixamo_Ch21', height: 1.68, skin: null },  // женщина: джинсовая рубашка, бежевые брюки
  woman2:      { model: 'Mixamo_Ch26', height: 1.66, skin: null },  // девушка: полосатый свитер, джинсы, кудри
  guy:         { model: 'Mixamo_Ch28', height: 1.80, skin: null },  // парень в чёрном лонгсливе и джоггерах
  prisoner:    { model: 'Mixamo_Ch32', height: 1.80, skin: null },  // оранжевый комбинезон, голова-манекен
  businessman: { model: 'Mixamo_Ch33', height: 1.82, skin: null },  // мужчина в костюме с галстуком
  swat:        { model: 'Mixamo_Ch35', height: 1.84, skin: null },  // спецназ в противогазе
  teen:        { model: 'Mixamo_Ch42', height: 1.70, skin: null },  // подросток: красная футболка, шорты
  soldier2:    { model: 'Mixamo_Ch49', height: 1.80, skin: null },  // солдат Второй мировой (каска, форма)
  heroine:  { model: 'Casual_Female',     height: 1.66, skin: 'light' },   // главная героиня
  friend:   { model: 'Casual2_Male',      height: 1.76, skin: 'medium' },
  girl:     { model: 'Casual3_Female',    height: 1.64, skin: 'fair' },
  kid:      { model: 'Casual2_Male',      height: 1.30, skin: 'light' },
  dad:      { model: 'Casual3_Male',      height: 1.80, skin: 'fair' },
  mom:      { model: 'Casual2_Female',    height: 1.66, skin: 'fair' },
  grandpa:  { model: 'OldClassy_Male',    height: 1.70, skin: 'light' },
  grandma:  { model: 'OldClassy_Female',  height: 1.58, skin: 'light' },
  boss:     { model: 'Suit_Male',         height: 1.80, skin: 'fair' },
  worker:   { model: 'Worker_Male',       height: 1.80, skin: 'tan' },
  doctor:   { model: 'Doctor_Male_Young', height: 1.78, skin: 'fair' },
  soldier:  { model: 'Soldier_Male',      height: 1.82, skin: 'fair' },
  zombie:   { model: 'Zombie_Male',       height: 1.78, skin: null },
};

// role — ключ из CAST или имя файла модели; opts переопределяют height/skin/colors/eyes/outfit.
// СЛУЧАЙНЫЕ НАРЯДЫ: без opts.outfit каждый реалистичный персонаж получает случайные цвета одежды (палитры по смыслу —
// OUTFIT_ZONES/OUTFIT_PALETTES в characters.js). Зерно одно на весь ролик (render.js), поэтому наряды не меняются между
// кадрами и сценами, а в новом ролике — другие. outfit: false — оригинальный наряд; outfit: {зона: '#hex'} — свой цвет.
// Несколько персонажей одной модели различаются порядком вызова (или opts.key — стабильнее, если порядок может меняться).
import { putFaceMask } from './face_mask.js';
const outfitCount = new Map();
export function castMember(role, opts = {}) {
  const c = CAST[role] || { model: role };
  const o = { ...c, ...opts };
  if (o.outfit === undefined) { const n = outfitCount.get(c.model) || 0; outfitCount.set(c.model, n + 1); o.outfit = randomOutfit(c.model, opts.key ?? role + '#' + n) || undefined; }
  else if (o.outfit === false) o.outfit = undefined;
  if (!o.faceMask) return loadCharacter(c.model, o);
  // faceMask: true — белая маска с нарисованным лицом (src/face_mask.js); { image, width, top, bottom, art… } — свои настройки
  return loadCharacter(c.model, o).then(async (g) => { await putFaceMask(g, o.faceMask === true ? {} : o.faceMask); return g; });
}
