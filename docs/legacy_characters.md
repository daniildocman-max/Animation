# Другие наборы персонажей (не для стилей 1–4 по умолчанию)

Используются только если пользователь прямо попросит. Стиль 1 — `Char3D`, стиль 3 — `cast.js`, стиль 4 — `BlockyChar`.

## Набор людей в стиле мобильных инди-игр (`src/people.js`)

12 готовых персонажей-пресетов (генерируются кодом, без внешних файлов): `guy` (парень), `girl` (девушка), `businessman`,
`grandma`, `grandpa`, `worker` (каска, жилет), `schoolboy`, `schoolgirl`, `athlete` (спортсменка), `police`, `hipster`
(парень в шапке), `woman`. Превью: `docs/models_preview/people.png`, ролик `renders/people_test.mp4`.
Та же иерархия и `pose()`/`setFace()`, что у Char3D → работают `walkPose`, `mixPose` и все позы историй.
```js
import { makePerson, Person } from '../people.js';
const p = makePerson('girl'); scene.add(p.group); p.pose(walkPose(ph)); p.setFace({ mouth: 'smile' });
const x = new Person({ sex: 'f', hairStyle: 'curly', top: { kind: 'hoodie', color: '#3a7ad8' }, bottom: { kind: 'skirt', color: '#222' }, hat: 'beanie' });
```
Опции: `sex` m/f, `child`, `old`, `height`, `build`, `skin`, `hair`, `hairStyle` (short/fade/bald/long/ponytail/bun/curly),
`stubble`, `glasses`, `hat` (cap/beanie/hardhat/police, `hatColor`, `capBack`), `top.kind` (tank/tee/polo/shirt/hoodie/jacket;
`print`, `tie`, `badge`, `stripes`, `inner`, `short`), `bottom.kind` (jeans/trousers/shorts/skirt; `sock`), `shoes {color, stripe, sole}`.
Отдельный герой в майке и джинсах — `src/lowpoly_man.js` (`LowPolyMan`).

## Готовые 3D-персонажи со скелетом и анимациями (`src/characters.js`)

52 настоящие 3D-модели (меши со скинингом, не из примитивов) — пак Quaternius «Ultimate Animated Character Pack»,
лицензия **CC0** (можно в любых роликах, без указания автора). Файлы: `src/assets/characters/*.glb` (~8 МБ всего).
Люди: повседневные парни/девушки (`Casual_*`, `Casual2_*`, `Casual3_*`, `Casual_Bald`), `Suit_*`, `Worker_*`, `Doctor_*` (молодые/пожилые),
`OldClassy_*` (дедушка/бабушка), `Chef_*`, `Soldier_*`, `BlueSoldier_*`, `Cowboy_*`, `Pirate_*`, `Ninja_*`, `Kimono_*`, `Viking_*`, `Knight_*`,
`Wizard`, `Witch`, `Elf`, `Goblin_*`, `Zombie_*` (+ костюмы `Cow`, `Pug`). Список с подписями — `CHARACTERS` в `src/characters.js`.
Анимации (общий скелет): `Idle`, `Walk`, `Walk_Carry`, `Run` (ускоренная Walk), `Punch`, `PickUp`, `RecieveHit`, `Defeat`, `Victory`, `SitDown`, `StandUp`, `Shoot_OneHanded`.
Превью: `docs/models_preview/characters_all.jpg`, ролик `renders/characters_test.mp4` (story `stories/characters_test`, `?ids=a,b&anim=Walk`).
```js
import { loadCharacter } from '../characters.js';
const bob = await loadCharacter('Casual_Male', { height: 1.78, skin: 'medium' }); scene.add(bob);
// в render(t): поза задаётся временем — детерминированно для покадрового рендера
bob.anim('Walk', t);                              // зациклено
bob.anim('Idle', t, { mix: 'Walk', k: 0.3 });     // смесь
bob.anim('Victory', t - 2, { loop: false });      // один раз с t = 2 c
bob.recolor({ Shirt: '#c0392b', Pants: '#2c3e50' }); // перекрасить (имена — bob.userData.materials)
```
`skin`: light/fair/medium/tan/brown/dark или `#hex` (в оригинале кожа чёрная — по умолчанию ставится `fair`, глаза тёмные).
Стиль — мобильный low-poly с крупной головой; для кинореализма по-прежнему лучше прислать `.glb` из Meshy/Tripo.
