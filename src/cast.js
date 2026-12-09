// АКТЁРЫ СТИЛЯ 3 — единственное место, где роли привязаны к 3D-моделям.
// Чтобы заменить модель: положить новый .glb (со скелетом и анимациями) в src/assets/characters/
// и поменять `model` у нужной роли. Истории не трогать — они берут персонажей только через castMember().
//   import { castMember } from '../cast.js';
//   const hero = await castMember('hero'); scene.add(hero); ... в render(t): hero.anim('Walk', t);
//   const extra = await castMember('Casual3_Female', { skin: 'tan' }); // любое имя модели вне ролей тоже работает
import { loadCharacter } from './characters.js';

export const CAST = {
  hero:     { model: 'Remy',              height: 1.78, skin: null },      // главный герой: Mixamo Remy (Idle, Walk, Run, Terrified, Stab)
  heroLowpoly: { model: 'Casual_Male',    height: 1.78, skin: 'fair' },    // прежний герой (Quaternius)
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

// role — ключ из CAST или имя файла модели; opts переопределяют height/skin/colors/eyes
export function castMember(role, opts = {}) {
  const c = CAST[role] || { model: role };
  return loadCharacter(c.model, { ...c, ...opts });
}
