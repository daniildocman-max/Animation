# ★ СТИЛЬ 3 — КИНОРЕАЛИЗМ — только если в промте «Стиль: 3»

> Читать вместе с `docs/style1.md` (основа: порядок работы, тайминги, звук, HUD), если ниже не сказано иное.


Образец: `renders/tornado_real_test_web.mp4` (первые 10 с «Торнадо»; включение — `--extra "style=3"` у `tornado.js`).
**Логика анимации (темп, камера, переходы, мир, свет) — обязательно следовать `docs/reference_style3_5_videos.md`, начиная с §0.**
**Камера и переходы стиля 3 — планы-пролёты** (одобрено пользователем; важнее правила «новое каждые 1–2 с» и whip-перелётов стиля 1).
Эталон — `src/stories/house_test.js` (рендер `renders/house_test_web.mp4`), подробности — §0 `docs/reference_style3_5_videos.md`:
- ролик делится на 4–7 планов по 3–6 с (`SHOTS = [{ t0, t1, cam: smoothCamera([...]) }]`); внутри плана камера ведёт **один
  непрерывный пролёт** по сплайну (3–5 ключей `{ t, pos, target, fov }`): наезд, облёт, отъезд — без остановок и рывков скорости;
- **главное действие, предмет или персонаж — в центре кадра**: `target` ключа = точка действия (герой, трещина, струя бетона…),
  новое внутри плана (плашки, действия, рост объектов) происходит там, куда смотрит камера;
- смена места или состояния мира — **растворение 0,7 с**: `renderShots(T, SHOTS, dissolve, body, composer)` + `makeDissolve`
  (src/real.js); обе камеры продолжают лететь, мир прошлого плана замирает на его конце;
- соседние ключи — соседние точки: высоту и дистанцию меняют плавно, камера **не взлетает в небо и не падает обратно**,
  перелёты `'whip'`, склейки, белые вспышки, тряска камеры и мерцание (молнии-вспышки) по умолчанию не используются;
- проверка — `python3 tools/smoothness.py renders/<name>.mp4 --limit 18`: максимум ≈ 20–25 и только на быстром действии.
Окружение, модели, свет и цвет — стиль 3. Цвета насыщенные, свет мягкий, зерно слабое.

**Чек-лист качества стиля 3 (замечания пользователя к «Гидроэлектростанции», `src/stories/hydro.js` — образец кода):**
- **Насыщенность и чёткость** (обновлено): тонмаппинг стиля 3 — **ACES** (`realEnv`; AgX давал блёклую «молочную» картинку,
  вернуть для сравнения — `--extra "tm=agx"`). В `RealGrade` по умолчанию включены резкость `sharpen 0.55` (unsharp mask 1 px),
  локальный контраст `clarity 0.22`, вибранс `vibrance 0.35` (поднимает блёклые цвета, не пережигая яркие), слабая аберрация
  `ca 0.0003`, зерно `0.007`, почти нулевой `lift`. С ACES брать `sat 1.2–1.3` (1.5 уже пережигает красное/синее), `contrast ≈ 1.1`,
  `vignette ≈ 0.18` (лёгкая виньетка: центр нетронут, углы темнее ≈ на 25 %, т. е. ×1.4 от значения; 0 — выключить, 0.3 — для грозы/тревоги); боке — `maxblur ≤ 0.005` (сильнее — передний план «мылится»). Если кадр кажется «звенящим» — `sharpen 0.35`;
  вода — бирюзовая (`0x1c7a94…0x1f88a2`), трава/листва — сочно-зелёные (трава `0x8fdc62`, листьям `color ≈ (0.92, 1.18, 0.72)`),
  туман дальнего плана — не ближе 250 м.
- **Свет, погода, детали** (эталон — `house_test.js`, сравнения `docs/style3_quality/compare_*.jpg`):
  солнце не в зените (высота ≈ 30–35°, тёплое `0xffe9cc`) — длинные тени и объём; `addRimLight(scene, sun, {intensity: 0.45})` +
  `rim.update(k)` каждый кадр — контровой свет; в дождь `setWet([материалы], k)` — темнее и глянцевее; туман — голубоватый
  (`0xb2c6dc`, near ≈ 45) — воздушная перспектива; `RealGrade.split` (0.5) — бирюзовые тени / тёплые света; земля и трава —
  `pbr(…, { res: '2k' })`; трава — густые пучки (≈ 26 000) с разным оттенком (`setColorAt`); дальний лес — бугристые кроны
  с затемнённым низом, не гладкие шары. Объекты с `alphaTest` (трава, листва) **скрывать на время** `GTAOPass`/`BokehPass`,
  иначе вокруг них видны серые/размытые прямоугольники. Финальный рендер — с `--ss 2` (суперсэмплинг, ≈4× дольше).
- **Ничего полупрозрачного без нужды:** вода в разрезе, потоки в трубах, предметы под водой — непрозрачные (`transparent` только у
  тумана/брызг). Срез воды ставить **за** предметами, которые в ней стоят (не перед ними), иначе они просвечивают «призраками».
- **Срезы (cutaway) — сплошные:** у разрезанных сплошных деталей видна изнанка — добавить к мешу копию с `MeshBasicMaterial`
  `side: BackSide` цвета сечения (в `hydro.js` — блок «заливка срезов»); тонкие открытые цилиндры заменять замкнутыми кольцами
  (`LatheGeometry` прямоугольного профиля); у труб — толщина стенки (внутренняя труба + полосы/кольца в плоскости разреза);
  у важных деталей (статор с медью) — плоская текстура сечения. Тонкие «шторки» (кожухи) в разрезе лучше убрать.
- **Никаких пересечений:** проверять, что детали не проходят друг сквозь друга (лопасти вертушки и перила, спираль и лопатки, щит
  и труба). Рельеф (`terrain`) прорезает пустоты внутри построек — отбрасывать его в шейдере внутри зданий/плотины **только ниже
  их поверхности** (иначе дыры в склонах).
- **Логика устройства:** механизм должен читаться — щит в пазах на грани плотины перекрывает вход в трубу; решётка на консолях;
  труба переходит в спираль через конусный переходник; плоские крупные плоскости (`PlaneGeometry`) не оставлять видимыми сбоку
  (трава — крест-накрест).
- **Плашки:** во время растворения общая камера принадлежит другому плану — проецировать плашки **камерой своего плана**
  (`SHOTS[i].cam(t, hudCam)`), якорь — на детали (у движущихся — следовать за ней), плашку держать в кадре и выше субтитров;
  если якорь вне кадра — не рисовать и писать `console.warn('[label] …')` (видно в логе рендера).
- **Перед финальным рендером** — проверочный прогон всего ролика 540×960 (`--q final`, ~25 мин), листы кадров каждые 0,5 с,
  `grep "\[label\]"` в логе и `tools/smoothness.py`; финал запускать в фоне с таймаутом ≥ 2 ч (иначе обрыв на 30 мин).
Старый вариант с whip-перелётами (`keyCamera`, `src/stories/style3_demo.js`) и быстрый монтаж референсов
(план 1–2 с, склейки, белая вспышка-облако, `src/stories/style3_demo_fast.js`) — только по прямой просьбе пользователя.
Цель — картинка «как снято камерой»: реальные пропорции человека, свет от неба (HDRI), фото-текстуры (PBR),
глубина резкости, сдержанная цветокоррекция. Схема роликов (разрез, рентген, субтитры по словам, плашки) — как в стиле 1.

**★ Эталон графики стиля 3 — `src/stories/house_night.js`** (рендер `renders/house_night_web.mp4`, одобрен пользователем:
дом, мужчина, машина, день → ночь). **Все блоки графики — готовые функции общего модуля `src/real_scene.js`**: новые ролики
стиля 3 собирать из них (образец подключения — `house_night.js`, ≈ 100 строк), а не писать окружение заново:
- `realComposer(renderer, scene, cam, W, H, { hideInBokeh: [трава, небо] })` → `{ composer, bloom, bokeh, grade, dissolve, focus }` —
  постобработка `RenderPass → GTAOPass → BokehPass → UnrealBloomPass → OutputPass → dissolve → RealGrade` (буфер HalfFloat, MSAA 4;
  прозрачное и `alphaTest` скрыты на время AO). В кадре: `focus(расстояние камера → главный объект)` (дальние планы > 14 м почти без размытия).
- `realDaySetup(scene)` → `{ sun, moon, rim }` — солнце `0xffe9cc` 2.9 с тенью 2048 (≈ 30–35° над горизонтом), луна (ночью),
  контровой свет, туман `0xb2c6dc` 45–520. Небо дня — `realEnv(…, { bg: 'sky_partly_cloudy_2k.hdr' })`.
- `makeGround(scene)` — трава PBR 2k; `makeGrassTufts(scene, { center, radius, avoid: [[cx, cz, halfX, halfZ], …] })` — 22 000
  пучков травы, густо у центра и реже к краю, без травы в прямоугольниках `avoid` (дом, дорожка, машина); освещаются мягко,
  без искр от фар и фонаря.
- `makeHills(scene)`, `makeForestBelt(scene)` — дальний план: холмы и пояс леса (бугристые кроны с тёмным низом).
- Деревья — `makeRealTree` (новая спокойная листва), дома — `realHouse(makeHouse(…))` (2k-штукатурка, черепица), машина —
  `makeRealCar` (ниже), готовые модели двора — `street_lamp_01`, `painted_wooden_bench`, `potted_plant_01`, `shrub_01`.
- **День → ночь:** `const sky = makeNightSky(scene)` (сумерки → ночь, процедурные звёзды поверх HDRI) и
  `const dayNight = makeDayNight({ scene, sun, moon, rim, sky, grade })`; в кадре `dayNight(nightK(t, t0, t1), goldK(t, t0, t1))` —
  солнце садится, теплеет и гаснет, луна, небо, туман, окружение, цвет кадра (ночью холоднее, виньетка 0.18 → 0.3).
  Свечение (`bloom.strength` 0.22 → 0.42) — в истории, к моменту, когда загорается свет.
- **Мягкий ночной свет:** `makeWindowGlow(scene, house)` → `update(t, t0)` — окна загораются по очереди («комната» со шторами за
  стеклом + `RectAreaLight` размером с окно); для соседних домов `{ lights: false, room: false, color: 0xffb060, glow: 1.3, step: 0.18, cycle: 7 }`;
  `makePorchLight(scene, [x, y, z])` → `set(k)` — лампа над дверью; `makeLampLight(scene, lampModel)` → `update(t, tOn)` — фонарь:
  мягкий конус с размытой тенью + свечение и короткое «разгорание»; фары — `car.setLights(k, k, 0.35)` (слабее, если перед машиной трава).
- **Кадры-превью:** `--extra "still=x,y,z,tx,ty,tz,fov"` (в `house_night.js`) — неподвижная камера на весь ролик.
- **Финальный рендер** `--ss 2 --q final --workers 3 --w 1080 --h 1920`: ≈ 29 с/кадр (15 с ролика ≈ 3,7 ч) — запускать в фоне,
  следить за логом, наблюдателя перезапускать (таймаут фоновой задачи ≤ 2 ч).

**Персонажи (обязательно).** Все люди в кадре — готовые 3D-модели со скелетом и анимациями из
`src/assets/characters/` (раздел «Персонажи стиля 3» ниже). Брать их **только через `src/cast.js`**:
`const hero = await castMember('hero')` — роли `hero, heroine, friend, girl, kid, dad, mom, grandpa, grandma, boss, worker,
doctor, soldier, zombie` или любое имя модели. В `render(t)`: `hero.anim('Walk', t)`, смеси — `{ mix: 'Idle', k }`,
разовые — `{ loop: false }`; позиция/поворот — `hero.position`, `hero.rotation.y`. Если для сюжета нужна поза, которой нет
в анимациях, — повернуть кости (`hero.getObjectByName('UpperArm.R')` и т. п.) после `anim()`.
**Замена моделей пользователем:** новый `.glb` (со скелетом; лучше с анимациями Idle/Walk) → `src/assets/characters/`,
затем поменять `model` у роли в `CAST` (`src/cast.js`). Если у новой модели другие имена анимаций/костей — перенести
анимации (retarget, `SkeletonUtils.retargetClip`) или сопоставить имена в `characters.js`. Реалистичный `loadRealHero` —
запасной вариант, если пользователь прямо попросит «реалистичного героя».

**Модуль `src/real.js`** (всё подключается в истории флагом `const REAL = true` или `?style=3`):
- `await realEnv(renderer, scene)` — HDRI-освещение `src/assets/real/sky_partly_cloudy.hdr`, ACES tone mapping (`?tm=agx|neutral` — другие), шрифт
  Montserrat вместо Nunito (Nunito в этом стиле не загружать). Hemisphere-свет приглушить (×0.25), `scene.environmentIntensity`
  уменьшать в грозу/под землёй.
- `pbr(name, repeat, {color, normalScale})` — материал из набора `src/assets/real/<name>_{diff,nor_gl,rough}.jpg`
  (Poly Haven, CC0, 1k). Есть: `asphalt_02`, `rectangular_paving` (тротуар), `leafy_grass`, `painted_plaster_wall`,
  `clay_roof_tiles_02`, `bark_brown_02`, `concrete_floor_worn_001`. Новые наборы: `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/<name>/<name>_<diff|nor_gl|rough>_1k.jpg`.
  Перед первым кадром — `await realReady()` (ждёт загрузки текстур).
- `loadRealHero({ height: 1.62 })` — реалистичный герой (`src/assets/real/hero.glb`, скелет): жёлтая куртка, тёмная рубашка,
  джинсы, короткая стрижка (облегает череп), пальцы сжаты (`hero.grip = [0..1, 0..1]`). **API как у `Char3D`**: `pose({...})`
  в тех же углах (позы переводятся на кости), `setFace({mouth})` (морфы: открытый рот, улыбка; глаза не закрываются),
  `hands[i]` и `head` — точки крепления в координатах старого персонажа (кепка, мороженое, телефон крепятся как раньше).
  `hero.group.scale` не менять (рост задаётся `height`). Пластилин к герою не применять.
- Позы, рассчитанные на большую мультяшную голову (рука у рта, ладони на щеках), для реального героя подстраивать:
  у рта — `armR: [0.45, 0.32, 0.25], elbowR: 2.25` (см. `LICK` в `tornado.js`).
- `makeRealCap(color)` — бейсболка (на `hero.head` в `(0, 0.33, -0.01)`, `rotation.x = -0.14`; летящая — `scale = hero.headK`).
- `makeRealTree(h, seed)` — дерево: ствол/ветви с корой + ~950 мелких карточек листвы; `userData {crown, roots, h}` как у `makeTree`.
  Листва освещается как цельная крона (нормали «от центра кроны», внутренние листья темнее, мягкие края — alpha-to-coverage):
  спокойная, без ряби и мерцания (сравнение — `docs/style3_quality/leaves_*.jpg`). Не возвращать веточки в текстуру листа.
- `realHouse(house, wallColor)` — дом из `makeHouse` → 2k-штукатурка с лёгким загрязнением к низу, глиняная черепица в реальном
  масштабе (ряды вниз по скату), оштукатуренные фронтоны, каменный цоколь, кирпичная труба, стекло (сравнение — `docs/style3_quality/house_tex_*.jpg`).
- **Автомобиль** — `makeRealCar({ color, interior, lights })` из `src/car.js` (седан 4,56 м, без внешних моделей): кузов — одна гладкая
  поверхность-лофт (без стыков), стёкла и двери — участки той же поверхности; салон с сиденьями и рулём (`car.userData.seats.driver` —
  точка таза водителя), `car.setDoor('FL', k)`, `car.setLights(k)` — фары ночью (мягкие SpotLight), `car.roll(dist)`, `car.steer(a)`.
  Стенд: `node render.js stills --story stories/car_test --times 0,1,2,3,4,5`; пример в сцене — `src/stories/house_night.js`.
- `RealGrade` — цветокоррекция (те же uniforms, что у `GradeShader`: `tint, sat, contrast, flash, vhs, fade`) + `sharpen`, `clarity`, `vibrance` (чёткость и сочность, включены по умолчанию).
- Глубина резкости: `BokehPass` (`aperture 0.00035, maxblur 0.005`), фокус каждый кадр — расстояние от камеры до головы героя.
  Отключение для отладки — `nodof=1`.
- Пример подключения целиком — поиск по `REAL` в `src/stories/tornado.js`; стенд для проверки героя и материалов —
  `node render.js stills --story stories/realtest --times 0 --extra "cam=x,y,z,tx,ty,tz,fov"`.

**Ограничения:** лицо — уровень хорошей 3D-игры, не фото; мимика бедная (рот открыт/улыбка), поэтому эмоции передавать
позой, камерой и графикой. Машина — `makeRealCar` (реалистичный седан); фонарь — готовая модель `street_lamp_01`; прочие мелкие предметы — из библиотеки моделей или с PBR-материалами.
Рендер медленнее стиля 1 (≈4–6 с/кадр в 1080×1920 при 4 воркерах).
**Лицензии:** текстуры и HDRI — Poly Haven (CC0). Модель героя — аватар Ready Player Me из примеров three.js; перед
коммерческим использованием проверить условия Ready Player Me или заменить на свою модель (любой glTF со скелетом Mixamo-имён).

## Персонажи стиля 3 (готовые модели Mixamo, `src/cast.js`)

**Свои Mixamo-персонажи:** скачать FBX (персонаж + анимации), затем
`node tools/mixamo_to_glb.js out.glb Idle.fbx Walk.fbx Run.fbx ...` (меш из первого файла, клип = имя файла) и
`npx @gltf-transform/cli optimize out.glb src/assets/characters/<Имя>.glb --compress meshopt --texture-compress webp --texture-size 1024`.
Пакетно (персонажи с Mixamo + общие анимации Remy; префиксы костей `mixamorig1:` и т. п. выравниваются, ход бёдер
масштабируется под рост): `node tools/mixamo_to_glb.js --out frames/models_out --anims frames/mixamo/Idle.fbx ... --bases frames/models_in/*.fbx`.

**Готовые реалистичные персонажи (роли в `cast.js`):** `hero` (Remy), `man`, `blonde`, `hoodie`, `businesswoman`, `builder`, `woman`,
`woman2`, `guy`, `prisoner`, `businessman`, `swat`, `teen`, `soldier2` — у всех Idle, Walk, Run, Terrified, Stab.
Превью — `docs/models_preview/mixamo_characters.jpg`.
**Случайные наряды в каждом ролике (по умолчанию):** все персонажи из `castMember()` без `outfit` получают случайные цвета одежды
из палитры по смыслу роли (военные — армейские, заключённый — тюремные, костюмы — деловые, жилет строителя — сигнальные).
`render.js` выбирает **одно зерно на весь запуск** и отдаёт его всем потокам: в ролике наряды не меняются между кадрами и сценами,
в следующем ролике — другие. Зерно печатается в консоль (`Наряды: зерно 12345`), повторить вариант — `--seed 12345`.
Персонажи одной модели в одном ролике одеты по-разному. `outfit: false` — оригинальный наряд, `outfit: { зона: '#hex' }` — свой цвет.
Нельзя писать в истории `Math.random()` для цветов — потоки рендера получат разное, одежда будет мигать.
**Перекраска одежды вручную:** `castMember('soldier2', { outfit: { uniform: '#2f3b55' } })` или
`p.repaint({ uniform: '#5a4a32' })`; число вместо цвета — случайный цвет из `OUTFIT_PALETTE` по зерну (детерминированно):
`outfit: { suit: i }`. Кожа и лицо не меняются, складки и тени ткани сохраняются. Зоны по моделям (`OUTFIT_ZONES` в `src/characters.js`,
список у загруженного — `p.userData.outfitZones`): hero `top/bottom/shoes`, man `top/bottom`, blonde `top/bottom`, hoodie `hoodie`,
businesswoman `suit`, builder `vest`, woman `shirt`, woman2 `jeans`, guy `outfit`, prisoner `suit`, businessman `suit`, swat `uniform`,
teen `shirt/shorts`, soldier2 `uniform`. Превью — `docs/models_preview/outfits.jpg`, `docs/models_preview/outfits_army.jpg`
(`node render.js stills --story stories/outfit_test --times 0 --w 2400 --h 1000 [--extra army=1 | --extra seed=5]`).

**Качество текстур персонажей стиля 3:** цветовые текстуры всех 14 моделей (`Remy`, `Mixamo_Ch*`) увеличены 1024 → 2048
нейросетью Real-ESRGAN x2 (чётче глаза, брови, губы, ткань), webp q90; карты нормалей — исходные; при загрузке включена
анизотропная фильтрация (×8). Новую модель обработать так же: `tools/texture_upscale/upscale_glb.mjs` (инструкция в шапке файла).

**Исправления лиц при загрузке (все модели стиля 3, автоматически):** (1) ресницы, которым в файле досталась текстура тела без
прозрачности (у `hero`/Remy — чёрная «подводка»), скрываются (`lashes: true` — оставить); (2) кожа головы под волосами подкрашивается
в средний цвет волос (цвета вершин, только выше бровей и на затылке) — сквозь просветы в причёске не видно светлых «проплешин»
(`scalpTint: false` — выключить). Проверка лиц крупно: `node render.js stills --story stories/faces_test --times 0 --w 1600 --h 1600`.

**Маска на лице (белая маска с нарисованным лицом):** `castMember('hero', { faceMask: true })` — по умолчанию лицо
`src/assets/faces/meme_face.png`; своё — `faceMask: { image: 'assets/faces/my.png' }` (квадрат, белый фон, рисунок по центру).
Вид — как на эталоне `docs/models_preview/face_mask.jpg` (сделан по референсу пользователя): широкая маска почти от скулы до скулы
(`width` 0.92 ширины головы), от подбородка до верха лба (`top` 0.82), контур по форме лица (широкий лоб, прямые бока, закруглённый
подбородок — `maskHalfW`), светло-серая с холодным оттенком (`color` `#d8d6de`, матовая), к краю мягко темнеет (`edgeShade` 0.35).
**Под волосами маски нет:** где чёлка/причёска лежит на лбу, верх маски срезается по линии волос (треугольники причёски
проецируются на маску; просветы в чёлке — по медиане соседей), волосы рисуются поверх; `underHair: false` — выключить.
**Рисунок по глазам модели:** глаза картинки встают на уровень глаз персонажа (`eyes` 0.5 — середина головы без волос); при низкой
чёлке рисунок опускается, чтобы брови были видны под волосами; линии делаются чёткими (уровни). `art: { x, y, s }` — доп. сдвиг/масштаб.
Маска садится ПО ФОРМЕ ЛИЦА без зазора: поверхность — лицо модели без выпуклостей (нос, брови, губы срезаны); выступающее
вдавливается под маску только внутри её контура (копия геометрии этого персонажа). Ресницы скрыты. `fit: false` + `flat: true` —
пластина перед лицом без изменения модели. Не для `swat` (шлем и противогаз). Крепится к кости головы, двигается с ней во всех
анимациях; работает у всех Mixamo-персонажей. Уже загруженному — `await putFaceMask(p)`.
Превью — `node render.js stills --story stories/face_mask_test --times 0 --w 1200 --h 1200 --extra ids=man,hero,woman2,businessman`
(`&anim=Walk` — в движении, `&hidemask=1` — лицо под маской).
**Библиотека из 192 анимаций Mixamo** (бег, крадётся, ползёт, плывёт, лезет по стене, прыжки, падения, удары, эмоции, разговор,
сидя/лёжа, оружие…) — `src/assets/characters/anims/mixamo_anims.glb`, работает на **всех** этих персонажах: `hero.anim('SneakWalk2', t)`.
Полный список с длительностями — **`docs/mixamo_animations.md`**. Пополнить: скачать FBX с Mixamo (лучше *Without Skin*) и пересобрать
`node tools/mixamo_anim_lib.js frames/mixamo_anims_raw.glb <скелет Remy>.fbx frames/anims_in/*.fbx` → `npx @gltf-transform/cli optimize … --compress meshopt`.
**Ретаргетинг:** все клипы сняты со скелета Remy; для остальных моделей `loadCharacter` пересчитывает их под исходную позу
скелета модели (иначе плечи задраны, шеи не видно, голова выдвинута вперёд). Отключить — `castMember(r, { retarget: false })`.
Проверка — `node render.js stills --story stories/neck_test --times 0.4 --w 1750 --h 700 [--extra "anim=Walk&full=1&side=1&rt=0"]`,
сравнение до/после — `docs/models_preview/necks_before_after.jpg`.
Анимации без «In Place» — не страшно: `loadCharacter` убирает ход корня, скорость шага — `hero.speed('Walk')` (м/с).

## Библиотека готовых 3D-моделей окружения

134 фотореалистичные модели Poly Haven (лицензия **CC0** — свободно, в т. ч. коммерчески, без указания автора), сжатые
(meshopt + WebP-текстуры 1024): `src/assets/models/*.glb`, размеры в метрах и категории — `src/assets/models/catalog.json`.
Превью: `docs/models_preview/models_1..3.jpg`, страница-каталог: `node render.js stills --story stories/models_preview --extra "page=0"` (по 12 шт.).

```js
import { loadModel } from '../models.js';
const chair = await loadModel('WoodenChair_01');            // реальный размер, стоит на y=0, тени включены
const tree = await loadModel('island_tree_01', { height: 6 }); // или width / depth / scale
```
Некоторые файлы — наборы из нескольких вариантов (бочки, гидранты, трава, кусты, кружки): при необходимости брать нужный
`children` из `model.children[0]`. Деревья `pine_tree_01`/`fir_tree_01` исключены (160 МБ, слишком тяжёлые). Новые модели:
`https://polyhaven.com/models` → скрипт-конвейер (скачать glTF 1k → `gltf-transform optimize --compress meshopt --texture-compress webp --texture-size 1024`).

- **Еда и посуда** (14): `bananas`, `brass_pan_01`, `carrot_cake`, `croissant`, `food_apple_01`, `hamburger_buns`, `jug_01`, `lemon`, `pot_enamel_01`, `russian_food_cans_01`, `strawberry_chocolate_cake`, `tea_set_01`, `wine_bottles_01`, `wooden_bowl_01`
- **Природа** (20): `boulder_01`, `dandelion_01`, `dead_tree_trunk`, `fern_02`, `grass_medium_01`, `grass_medium_02`, `island_tree_01`, `jacaranda_tree`, `moss_01`, `nettle_plant`, `potted_plant_01`, `potted_plant_02`, `rock_07`, `rock_09`, `shrub_01`, `shrub_02`, `shrub_04`, `stone_01`, `tree_small_02`, `tree_stump_01`
- **Инструменты** (12): `binoculars`, `crowbar_01`, `Drill_01`, `hatchet`, `ladder_sectioned_01`, `magnifying_glass_01`, `Megaphone_01`, `metal_toolbox`, `rusted_spade_01`, `sledgehammer_01`, `watering_can_metal_01`, `wooden_ladder`
- **Улица, стройка, транспорт** (25): `Barrel_01`, `barrel_03`, `cardboard_box_01`, `concrete_road_barrier`, `covered_car`, `exterior_aircon_unit`, `fire_hydrant`, `hand_truck`, `lifebuoy`, `metal_trash_can`, `modular_chainlink_fence`, `modular_electricity_poles`, `modular_wooden_pier`, `old_tyre`, `portable_generator`, `propane_tank`, `rollershutter_door`, `security_camera_01`, `ship_pinnace`, `stone_fire_pit`, `street_lamp_01`, `street_lamp_02`, `utility_box_01`, `water_manhole_cover`, `WetFloorSign_01`
- **Мебель и интерьер** (35): `ArmChair_01`, `bar_chair_round_01`, `boombox`, `ceiling_fan`, `ClassicNightstand_01`, `CoffeeTable_01`, `desk_lamp_arm_01`, `dining_chair_02`, `dining_table`, `drawer_cabinet`, `electric_stove`, `Lantern_01`, `lightbulb_01`, `metal_office_desk`, `modern_arm_chair_01`, `modern_ceiling_lamp_01`, `modular_street_seating`, `old_bed_frame`, `outdoor_table_chair_set_01`, `painted_wooden_bench`, `plastic_monobloc_chair_01`, `round_wooden_table_01`, `SchoolChair_01`, `SchoolDesk_01`, `Shelf_01`, `side_table_01`, `Sofa_01`, `sofa_02`, `vintage_electric_kettle`, `vintage_microwave`, `wall_clock`, `wooden_bookshelf_worn`, `wooden_picnic_table`, `WoodenChair_01`, `WoodenTable_01`
- **Реквизит** (28): `alarm_clock_01`, `baseball_bat`, `Camera_01`, `cement_bag`, `classic_laptop`, `football`, `gamepad`, `garden_gnome`, `korean_public_payphone_01`, `life_jacket`, `medical_box`, `metal_jerrycan`, `plastic_bottle_gallon`, `plastic_crate_01`, `rubber_boots`, `rubber_duck_toy`, `standing_chalkboard_01`, `Television_01`, `television_02`, `throw_pillows_01`, `trashbag`, `treasure_chest`, `vintage_suitcase`, `wheelchair_01`, `wooden_axe`, `wooden_bucket_01`, `wooden_crate_01`, `wooden_crate_02`
