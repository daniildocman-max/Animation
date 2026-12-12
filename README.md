# Animation — объясняющие 3D-shorts в разрезе

Движок вертикальных роликов (1080×1920, 30 fps) на three.js: гладкие 3D-персонажи (можно «пластилин»),
мир в разрезе (cutaway), рентген, пролёты камеры, субтитры по одному слову под озвучку, жёлтые плашки-сноски,
процедурные звуки и музыка, сведённые с голосом.

**Три стиля:** «Стиль: 1» (по умолчанию) — пластилин, раздел «★ ОСНОВНОЙ СТИЛЬ»; «Стиль: 2» — комикс,
раздел «★ СТИЛЬ 2 — КОМИКС» (образец `renders/tornado_comic_test_web.mp4`); «Стиль: 3» — кинореализм,
раздел «★ СТИЛЬ 3 — КИНОРЕАЛИЗМ» (образец камеры и переходов — `renders/house_test_web.mp4`).

**Текущий стиль — см. раздел «★ ОСНОВНОЙ СТИЛЬ» ниже.** Образцы:
`renders/fridge_1080x1920_web.mp4` («Убежище Холодильник», пластилин, ядерный взрыв → «перемотка» → убежище в разрезе),
`renders/raft_1080x1920_web.mp4` («Гайд на плот», пластилин, разрез моря),
`renders/well_1080x1920_web.mp4` («Убежище в колодце», пластилин, подземный дом в разрезе, тизер-спойлер в начале),
`renders/bus_bunker_1080x1920_web.mp4` («Бункер из автобуса», пластилин, история с цепляющим началом-тизером),
`renders/mine_v2_1080x1920_web.mp4` («Как работает мина», пластилин), `renders/prison_1080x1920_web.mp4`
(«Пожизненный срок»), `renders/buried_alive_1080x1920.mp4` («Похоронен заживо», low-poly).
Ранний 2D-стиль: `renders/darwin_award_v2_1080x1920_web.mp4`.

---

## Как сделать новое видео (для человека)

1. Откройте **новую сессию** Claude Code с этим репозиторием (ветка `main`).
2. Приложите **озвучку** (mp3/wav/m4a) и отправьте одним сообщением:

```
Сделай новый ролик в стиле репозитория — сначала прочитай README.md (раздел «★ ОСНОВНОЙ СТИЛЬ»).
Стиль: 2        ← необязательно; без этой строки — стиль 1 (пластилин); 2 — комикс; 3 — кинореализм
Тема: ...
Сценарий: ... (текст, как в озвучке)
Озвучка во вложении.
Пожелания: (персонаж/одежда, место, что обязательно показать)
```

3. Получите видео → напишите замечания → исправления → финальная версия.
4. В конце попросите: «создай pull request в main», чтобы новые наработки были доступны следующим сессиям.

Советы: одна тема — одна сессия; озвучку можно заменить позже («вот новая озвучка» — анимация
перепривязывается к словам); полная версия >100 МБ не влезает в GitHub — в репозиторий кладётся `_web.mp4`.

---

## Выбор стиля (для Claude) — читать первым

- В промте **нет строки «Стиль: …»** или написано **«Стиль: 1»** → только «★ ОСНОВНОЙ СТИЛЬ» (пластилин). Комикс не включать.
- Написано **«Стиль: 2»** (также «стиль 2», «Style: 2», «комикс») → «★ ОСНОВНОЙ СТИЛЬ» как основа (порядок работы,
  тайминги, разрез, персонаж, звук) **плюс** все правила раздела «★ СТИЛЬ 2 — КОМИКС» ниже.
- Написано **«Стиль: 3»** (также «стиль 3», «реализм», «реалистичный») → «★ ОСНОВНОЙ СТИЛЬ» как основа **плюс**
  все правила раздела «★ СТИЛЬ 3 — КИНОРЕАЛИЗМ» ниже.
  Персонажи в стиле 3 — **только готовые 3D-модели со скелетом** через `src/cast.js` (`castMember('hero')` и т. д.),
  окружение — `src/real.js` + библиотека `src/assets/models/`. Процедурных людей (`Char3D`, `people.js`, `lowpoly_man.js`)
  в стиле 3 не использовать.

---

## ★ ОСНОВНОЙ СТИЛЬ (для Claude) — делать так по умолчанию

**Формат.** 1080×1920, 30 fps, длительность = озвучка + ~2 с финальной сцены. Один непрерывный «облёт» камеры:
плавные проезды (`smoother`) и whip-перелёты с motion blur между сценами (ключи `CK`, поле `'whip'`).

**Порядок работы.**
1. Положить озвучку в `audio/<name>_voice.mp3`. Распознать слова с таймингом:
   `python3 -m venv /tmp/wvenv && /tmp/wvenv/bin/pip install -q faster-whisper` (один раз), затем
   `/tmp/wvenv/bin/python tools/transcribe.py audio/<name>_voice.mp3 frames/<name>_words.json`.
   Текст субтитров брать из сценария пользователя (исправлять ошибки распознавания, ё, дефисы), тайминги — из JSON.
2. Раскадровка: каждое событие анимации привязать к времени конкретного слова (ключевые константы времени
   в начале файла истории). Что-то новое на экране каждые 1–2 с.
3. Новая история: `src/stories/<name>.js` + `src/stories/<name>_hud.js` (копировать структуру из
   `mine.js`/`mine_hud.js` или `prison.js`/`prison_hud.js`), звук `sfx_<name>.py` (копия `sfx_prison.py`,
   поменять `DUR` и события). Старые истории не трогать.
4. Проверка: стопкадры `node render.js stills --story stories/<name> --times 1,5,10 --out frames/chk`,
   крупный план отладочной камерой `--extra "cam=x,y,z,tx,ty,tz,fov"` (поддерживают `prison.js`, `mine.js`),
   черновик `node render.js video ... --workers 4` (540×960, ~0,3–0,5 с/кадр), `tools/contact_sheet.sh`.
   **Обязательно проверять: ничего не проходит сквозь другие объекты** (руки сквозь стены/крышки, тело сквозь
   мебель, сиденья, шезлонги), предметы правильно лежат в руке, ноги стоят на полу.
5. Финал: `node render.js video --story stories/<name> --to <DUR> --w 1080 --h 1920 --q final --workers 4
   --audio frames/<name>_mix.wav --out renders/<name>_1080x1920.mp4` (1,2–2,5 с/кадр), затем лёгкая копия
   `ffmpeg -i ...mp4 -c:v libx264 -preset slow -crf 24 -c:a aac -b:a 160k -movflags +faststart ..._web.mp4`
   (~20 МБ). В git — только `_web.mp4`, полный файл добавить в `.gitignore`. Пользователю отправлять `_web.mp4`.

**Персонаж** — `src/char3d.js`, `new Char3D({ smooth: true, ... })` (гладкий режим; без `smooth` — low-poly).
Большая голова, рисованное лицо-текстура (`setFace({eyes, mouth, brow})`), позы `pose({...})`, `walkPose`.
Одежда/шапки через опции (`coat`, `pants`, `hat: 'helmet'|'peaked'|'flatcap'|'tophat'|'bonnet'`, `buttons`,
`mustache`, `skirt`…), доп. детали — меши на `hips`/`spine`/`head`/`hands` (см. снаряжение в `mine.js`,
очки/галстук/номер робы в `prison.js`). Предмет в руке: добавить в `hands[i]`, рукоять вдоль кулака
(`rotation.x = ±π/2`, `position (0,-0.045,-0.02)`). Сидение: позы `SIT`/`SIT_BED` в `prison.js` — таз поверх сиденья.

**Пластилин** (по умолчанию для главного героя): блок «plasticine look» в `mine.js` — bumpMap с отпечатками
пальцев, вмятинами от больших пальцев и следами разглаживания + тон-карта, `bumpScale ≈ 6`, `roughness 0.5`.
Применять ко всем материалам героя, кроме лица (`faceMesh`) и полупрозрачных.

**Мир.** Разрез (cutaway): земля/стены — `worldBox` с мировыми UV и градиентом по глубине; вырезы под
предметы/туннели (см. `carve` в `prison.js`). Детальные процедурные текстуры — `src/tex.js` (кирпич, крашеная
стена, бетон, паркет, доски, обои, панели, почва, трава, гравий, песок, полоски). Трава травинками
(InstancedMesh), цветы, кусты, облака, камни и корни в срезе (см. `mine.js`). Рентген — `xray` в шейдере
грейдинга; смена дня/ночи/сезонов, гроза, дождь — `prison.js`.

**Экранная графика** — `src/hud2d.js` (`HUDBase`): субтитры, `callout` (жёлтая плашка с линией-указателем),
`title`, `burst` («БУМ!»), `exclaim`, `question`, `sweat`, `star`, `arrowDashed`, `ringWaves`.
- **Шрифт — мягкий скруглённый Nunito Black** (`src/fonts/nunito-*-900-normal.woff2`), загружается под именем
  `Mont`: `new FontFace('Mont', url(./fonts/nunito-cyrillic-900-normal.woff2) ...)`.
- **Субтитры — строго по одному слову под речь**: `group: new Set()` (ничего не склеивать), слова и тайминги
  из распознавания, ключевые слова — жёлтые (`keys`), позиция `subY ≈ 0.78–0.79`.
- Пасхалка «ПОДПИШИСЬ» — встроенная в мир, но заметная: трафарет на ящиках, на обложке книги, царапины на
  стене и т. п. (не кричащая табличка).

**Звук** (`sfx_<name>.py`): синтез эффектов (удары, взрывы, шаги, дождь, гром, сирена, монеты…) + тихая музыка
пиццикато; сведение с голосом с приглушением под речь. **Эффекты и музыка тихие: пик `sfx / pk * 0.14`**
(в 3 раза тише голоса), голос нормализуется к 0.9.
`python3 sfx_<name>.py audio/<name>_voice.mp3 frames/<name>_mix.wav`.

**Замена озвучки** готового ролика: распознать новую, построить карту «время нового голоса → время анимации»
по совпадающим словам (`audio/mine_v2_timemap.json`), в `render(tv)` вызывать `warp(tv)`, субтитры — по новому
времени, события звука — через `to_voice()` (см. `mine.js` и `sfx_mine.py`).

---

## Ранний 2D-стиль — «Премия Дарвина» (техническое описание)


Рендер: three.js 0.170 в headless Chromium (Playwright, SwiftShader), кадры — чистая функция от `t`,
поэтому рендерятся параллельно. Видео собирает ffmpeg.

| Файл | Что внутри |
|---|---|
| `src/main.js` | Рендерер; грузит `src/story.js` или `?story=stories/<name>` |
| `src/lib.js` | Easing, `track`, `wobble`, `bounceY`, шум; `outlined()` / `line2d()` для 2D-контуров; `canvasTex`; класс `Anim` (ключи поз и лиц, `walk` с фиксацией стоп, `glide`, `hold`) |
| `src/char.js` | `Char` — 2D-персонаж (IK рук/ног, лицо: глаза, веки, брови, рты, румянец, пот, слёзы; шапки `cap`/`ranger`/`hair`; призрак `ghost`); пропсы `propShovel/Sledge/Wrench/Cup` |
| `src/world.js` | Процедурные текстуры, `texMat`, небо, облака, фон-фавела, пальмы, кусты, трава, машины `makeCar`, ящик, ракета, пламя, бочки, шины, тени-кляксы |
| `src/post.js` | Постобработка: DOF (Bokeh), Bloom, тонмаппинг, грейдинг (контраст, сплит-тон, виньетка, зерно, вспышка, затемнение) |
| `src/story.js` | Полный пример фильма «Премия Дарвина» — образец структуры: константы сцены, таймлайны `Anim`, `drive()` (billboard + проекция стоп + наклон), ключи камеры `CK` со сглаживанием, `focusDist()` |
| `src/test.js` | Тестовая страница персонажей (`--page chars`) |
| `sfx.py` | Синтез звуков на numpy (удар, лязг, свист, взрыв, мотор, сирена, хор, тромбон, дождь...) и таймлайн событий |
| `render.js` | Рендер кадров/видео |
| `sheet.sh` | Контакт-лист кадров для самопроверки |

Новая история: скопировать `src/story.js` → `src/stories/<name>.js`, поправить импорты на `../`,
заменить сцену и таймлайн, поменять `DURATION`. Для звука — скопировать `sfx.py`, поменять `DUR`
и события.

```bash
npm install                                   # three.js
# кадры для проверки (540×960)
node render.js stills --story stories/<name> --times 1,5,10 --out frames/chk
./sheet.sh "1,5,10,15" frames/sheet.png 4
# звук
python3 sfx_<name>.py frames/<name>.wav
# черновик / финал
node render.js video --story stories/<name> --to <DURATION> --workers 3 --audio frames/<name>.wav --out frames/draft.mp4
node render.js video --story stories/<name> --to <DURATION> --w 1080 --h 1920 --q final --workers 3 \
  --audio frames/<name>.wav --out renders/<name>_1080x1920.mp4
```

Важно: `--to` по умолчанию 63.5 — указывайте длительность своей истории.
Финал в 1080p рендерится ~2,7 с/кадр (≈1,5 ч на минуту). Файлы >100 МБ GitHub не принимает —
пережимайте копию (`ffmpeg -crf 22`).

Правила стиля: персонажи всегда лицом к камере; без скольжения ног и пересечений; персонажи
«живые» (дыхание, моргание, подготовка движения, инерция); одна непрерывная камера с плавными
разгонами; что-то новое каждые 2–3 с; перед показом — самопроверка по контакт-листам.

---

## Ролик «Похоронен заживо» (low-poly вариант стиля)

Стиль по референсам из `docs/reference_5_videos.md`: объёмные low-poly персонажи, мир в разрезе (cutaway),
субтитры по одному слову (ключевые — жёлтые), жёлтые плашки-сноски, иконки эмоций, непрерывная камера с whip-переходами.

| Файл | Что внутри |
|---|---|
| `src/char3d.js` | `Char3D` — low-poly персонаж (большая голова, колючие волосы, рисованное лицо-текстура: глаза `open/wide/closed/x/dizzy/happy/squeeze/half`, рты `smile/grin/open/o/scream/frown/wavy/blow`, брови); одежда: пальто, юбка, заплатки, шарф, шляпы `flatcap/tophat/bonnet/peaked`; `walkPose`, `mixPose` |
| `src/stories/buried_alive.js` | Сцена: улица XIX века → кладбище в разрезе, гробы, трубка, колокольчик, день→ночь, ключи камеры `CK`, motion blur |
| `src/stories/buried_hud.js` | 2D-оверлей: субтитры с таймингом слов, плашки, «!», «?», пот, микробы, стрелки воздуха, заголовки |
| `src/fonts/` | Montserrat ExtraBold (OFL) для надписей |
| `sfx_buried.py` | Синтез звуков + тихая музыка + сведение с озвучкой (с приглушением под голос) |
| `audio/buried_alive_voice.mp3` | Озвучка (тайминги слов получены faster-whisper) |

```bash
python3 sfx_buried.py audio/buried_alive_voice.mp3 frames/buried_mix.wav
node render.js video --story stories/buried_alive --to 34.5 --workers 4 --audio frames/buried_mix.wav --out frames/draft.mp4
node render.js video --story stories/buried_alive --to 34.5 --w 1080 --h 1920 --q final --workers 4 \
  --audio frames/buried_mix.wav --out renders/buried_alive_1080x1920.mp4
```

---

## Ролик «Бункер из автобуса»

`src/stories/bus.js` (сцена, тайминги по озвучке, камера), `bus_models.js` (школьный автобус с разрезом, люком, рёбрами и
уютным интерьером; экскаватор с IK стрелы; автокран; дома, заборы, свалка), `bus_hud.js` (субтитры, плашки, «ХА-ХА», чек-лист),
`sfx_bus.py` (звук). Приём для цепляющего начала: `stateT(t)` — на 3,25–4,9 с мир показывается в состоянии финала (тизер),
отладка состояния — `--extra "st=40"`.

```bash
python3 sfx_bus.py audio/bus_voice.mp3 frames/bus_mix.wav
node render.js video --story stories/bus --to 48 --w 1080 --h 1920 --q final --workers 4 --audio frames/bus_mix.wav --out renders/bus_bunker_1080x1920.mp4
```

---

## Ролик «Убежище Холодильник»

`src/stories/fridge.js` (сцена, тайминги по озвучке, камера), `fridge_models.js` (ретро-холодильник «ПОЛЮС» с дверью на петле,
полкой, лампочкой и шейдером покраски/обугливания `paintY`/`charK`, ядерный гриб из гладких «пуфов», вентиляционная труба
с изогнутым концом, курган-разрез `moundGeo`, реквизит: консервы, радио, фонарик, газета, ведро, валик, банка краски, листик),
`fridge_hud.js` (субтитры, штампы «НЕ СПАСЁТ!» / «ВЫЖИЛ!», спидометр «250 КМ/Ч», знаки радиации, линейка «÷1000», полоска
кислорода, календарь «ДЕНЬ 1→14», чек-лист запасов), `sfx_fridge.py` (звук: сирена, свист ракеты, взрывы, перемотка, счётчик Гейгера).
Приёмы: цепляющее начало — герой с разбега ныряет в холодильник, ракета, взрыв, обугленный герой, штамп «НЕ СПАСЁТ!», затем
VHS-перемотка (`stateT` + uniform `vhs` в грейде) обратно к началу, и история идёт уже «правильно». Яма в земле — сетка боксов
с дырой `PIT`, засыпка — боксы `setBox`, курган — отдельная геометрия с прорезью под трубу; осадки и пыль — InstancedMesh.
Отладка состояния — `--extra "st=30"`; пасхалка «ПОДПИШИСЬ!» — заголовок газеты.

```bash
python3 sfx_fridge.py audio/fridge_voice.mp3 frames/fridge_mix.wav
node render.js video --story stories/fridge --to 50 --w 1080 --h 1920 --q final --workers 4 --audio frames/fridge_mix.wav --out renders/fridge_1080x1920.mp4
```

---

## Ролик «Убежище в колодце»

`src/stories/well.js` (сцена, тайминги по озвучке, камера), `well_models.js` (каменная кладка колодца — InstancedMesh, блоки можно
убирать/выбивать; ворот с крышей, ведро, костёр, дымоход-разрез с градиентом «горячий → холодный», мебель, туалет, грядки, фитолампа),
`well_hud.js` (субтитры, термометр, снежинки, знак «НЕ ПОВТОРЯЙ ДОМА», часы, чек-лист комнат, штамп «ПРОИГРАЛ!»), `sfx_well.py` (звук).
Приёмы: грунт с комнатами собирается из сетки боксов по списку прямоугольных «дыр» `H` (одна геометрия), копание — боксы-заглушки,
которые съёживаются в направлении копания (`mkFill`); `fullMode(t)` — показывает переднюю половину земли и кладки для вида
снизу из колодца; тизер-спойлер 2,5–3,7 с (`stateT`) показывает готовый подземный дом, отладка состояния — `--extra "st=35"`.

```bash
python3 sfx_well.py audio/well_voice.mp3 frames/well_mix.wav
node render.js video --story stories/well --to 45 --w 1080 --h 1920 --q final --workers 4 --audio frames/well_mix.wav --out renders/well_1080x1920.mp4
```

---

## Ролик «Гайд на плот»

`src/stories/raft.js` (сцена, тайминги по озвучке, камера), `raft_models.js` (брёвна с торцами-кольцами, верёвочные бандажи и
обвязки, поперечные балки, пластиковые бутылки с этикетками, руль с румпелем, мачта с деформируемым парусом, навес из пальмовых
листьев, пальмы, плавник акулы, рыбы, водоросли, краб), `raft_hud.js` (субтитры, плашки, стрелки, «ВЖУХ», чек-лист деталей),
`sfx_raft.py` (звук: море, чайки, всплески, бульканье, треск верёвок).
Приёмы: **разрез моря** — волны `waveH(x,z,t)` (сумма синусов + бегущие «большие волны» `BIG`), поверхность-сетка следует
за камерой по x, срез воды в плоскости `z = ZC` — полупрозрачная «занавеска» с градиентом глубины и светлой линией поверхности,
ниже — срез песка; `fullMode` — виды сверху без среза. Плот плавает по 4 точкам волны, путь плота (`PATH`) интегрируется заранее,
ключи камеры с флагом `'R'` задаются относительно плота. Начало без смены кадра: после броска герой прыгает на бревно и гордо позирует («ПЛОТ!»), потом волна; отладка состояния — `--extra "st=41"`.
Пасхалка «ПОДПИШИСЬ» — надпись на парусе и этикетка одной из бутылок.

```bash
python3 sfx_raft.py audio/raft_voice.mp3 frames/raft_mix.wav
node render.js video --story stories/raft --to 45 --w 1080 --h 1920 --q final --workers 4 --audio frames/raft_mix.wav --out renders/raft_1080x1920.mp4
```

---

## Ролик «Укрытие в снеговике»

`src/stories/snowman.js` (сцена, тайминги по озвучке, камера), `snowman_models.js` (снеговик с x-ray оболочкой — шейдерный
rim-alpha через `onBeforeCompile`, морковка-трубочка, угольные / стеклянные глаза, ледяная корка; купол-иглу с обрезкой по высоте
`buildY` и отверстием шахты; ёлки, нож, ведро, лопата, мебель шпионской базы, радар, гирлянда, плакат «ТСС!»),
`snowman_hud.js` (субтитры, плашки, бинокль-маска для вида «через глаза снеговика», термометр, штампы, счётчик снеговиков ×N),
`sfx_snowman.py` (звук: хруст снега, «пуф», тычок ножом, звон льда, плеск воды, сова, петух).
Приёмы: цепляющее начало — погоня солдат + прыжок «рыбкой» в снеговика + крупный титр «СПРЯТАЛСЯ В СНЕГОВИКЕ?!»;
разрез земли — сетка боксов только с видимыми гранями (быстро в SwiftShader) + `mergeStatic`; POV через стеклянные глаза
без motion blur; на крупном плане стёкол bloom приглушается (иначе чёрное становится серым). Отладка состояния — `--extra "st=30"`.
Пасхалка «ПОДПИШИСЬ» — ящик на складе и плакат на базе.

```bash
python3 sfx_snowman.py audio/snowman_voice.mp3 frames/snowman_mix.wav
node render.js video --story stories/snowman --to 40 --w 1080 --h 1920 --q final --workers 3 --audio frames/snowman_mix.wav --out renders/snowman_1080x1920.mp4
```

---

## Ролик «Тест новых самолётов»

`src/stories/plane.js` (сцена, тайминги по озвучке, камера), `plane_models.js` (параметрический лайнер с ливреей-канвасом,
двигатели с вращающимся вентилятором и разрезом `setCut(k)`, тушка курицы, чайки/гуси с `flap(ph)`, пневмопушка «ПТИЦЕМЁТ-3000»
с разрезом ствола и манометром, пульт с красной кнопкой, ящики, ангар, вышка, ветроуказатель),
`plane_hud.js` (субтитры, «ШМЯК!»/«БУМ!», спидометр 350 КМ/Ч, чек-лист ДВИГАТЕЛЬ/НОС/КРЫЛЬЯ, штампы),
`sfx_plane.py` (звук: выстрел сжатым воздухом, мокрый шлепок, раскрутка турбины, хруст лопаток, крики чаек, ветер в полёте, фанфары).
Приёмы: цепляющее начало — с первого кадра нажатие кнопки, полёт курицы за камерой «на хвосте» и шлепок в нос нового самолёта
с бантиком + титр «ЗАЧЕМ?!»; в вертикальном кадре погоня снимается сзади вдоль траектории (узкий горизонтальный угол);
разрезы пушки и двигателя; полёт — облачное море со скроллом, камера ниже самолёта смотрит вверх, тёмные гуси на светлом небе.
Пасхалка «ПОДПИШИСЬ» — ящик рядом с ящиком «КУРЫ».

```bash
python3 sfx_plane.py audio/plane_voice.mp3 frames/plane_mix.wav
node render.js video --story stories/plane --to 37 --w 1080 --h 1920 --q final --workers 4 --audio frames/plane_mix.wav --out renders/plane_1080x1920.mp4
```

---

## Ролик «Спасение от торнадо»

`src/stories/tornado.js` (город, разрез земли с метро и парковкой, тайминги по озвучке, камера), `tornado_models.js`
(шейдерный торнадо из слоёв цилиндров с профилем радиуса и изгибом, fbm-полосы, орбитальный мусор `InstancedMesh`;
деревья, дома, машины, ларёк, остановка, павильон «МЕТРО», эскалатор со ступенями-инстансами, фонари, часы, табличка
станции «УБЕЖИЩНАЯ», телефон с canvas-экраном), `tornado_hud.js` (субтитры, плашки, бейджи «ШАГ N», шкалы скорости и
глубины, экран телефона с каналом «ДОКМАН» и кнопкой «ПОДПИСАТЬСЯ», уведомление «Опасность миновала», конфетти),
`sfx_tornado.py` (звук: рёв торнадо с кривой громкости — снаружи открытый, под землёй приглушённый; гром, перемотка,
шаги, хлопок газеты, «уи-и» по эскалатору, тап и дзынь подписки, треск деревьев, вибро и уведомление, фанфары).
Приёмы: цепляющее начало — герой с мороженым, за спиной dolly-zoom вырастает неподвижный торнадо, бегство и перемотка
«◀◀» назад к признакам; разрез — плоскость z=0, фасад-срез `ShapeGeometry` с вырезами тоннелей, слои грунта шейдером;
`streetMode` переключает уличный вид и разрез; гэг «убежать» — героя крутит вокруг воронки (камера следует отдельной функцией);
подъём по эскалатору — камера привязана к герою (`escCam`).
Отладка: `--extra "cam=x,y,z,tx,ty,tz,fov"`, `cut`, `st=`, `noshadow`, `nobloom`.

```bash
python3 sfx_tornado.py audio/tornado_voice.mp3 frames/tornado_mix.wav
node render.js video --story stories/tornado --to 48 --w 1080 --h 1920 --q final --workers 4 --audio frames/tornado_mix.wav --out renders/tornado_1080x1920.mp4
```

---

## Ролик «Как выжить в лифте»

`src/stories/lift.js` (сцена, тайминги по озвучке, высота кабины `cabY(t)` по сегментам, камера с ключами относительно
кабины, поза героя, спасатели, частицы), `lift_models.js` (40-этажный дом в разрезе — плиты, квартиры с вариантами мебели,
коридоры, шахта с направляющими и номерами этажей, пружинные буферы в приямке; кабина с зеркалом, LED-табло, панелью
кнопок, дверями, лампой и аварийным светом; тросы с обрывом и отскоком; кофе, очки, фомка, фонарик), `lift_hud.js`
(субтитры по словам, «ЛИФТ ПАДАЕТ?!», киноплёнка «ТОЛЬКО В КИНО», «БА-БАХ!», спидометр, «БАМ!», бейджи «ШАГ N», экран
телефона «ДОКМАН», «ВЫЗОВ ПОМОЩИ», часы «5–10 МИН», финал с конфетти), `sfx_lift.py` (звук: обрыв троса, ветер падения,
скрежет ловителей, удары, проектор, музак, сирена, дзынь, пиццикато).
Приёмы: цепляющее начало — герой с кофе, через 0,2 с лопается трос, кабина срывается, кофе зависает в воздухе; гэг «прыжок
как в кино» — сепия, кинорамка и супергеройское приземление, затем «в реальности» — удар о потолок; без проходов текстур —
точные Box3-подгонки героя к полу/потолку (`boxPrecise`, `lieOn`), простая IK `reach()` для нажатия кнопки вызова;
моушн-блюр отключается при падении (иначе мажет всю кабину).

```bash
python3 sfx_lift.py audio/lift_voice.mp3 frames/lift_mix.wav
node render.js video --story stories/lift --to 43.5 --w 1080 --h 1920 --q final --workers 4 --audio frames/lift_mix.wav --out renders/lift_1080x1920.mp4
```

---

## Ролик «Гидроэлектростанция» (стиль 3)

`src/stories/hydro.js` — кинореализм, 4 плана-пролёта и 3 растворения (по просьбе пользователя переходов минимум):
хук — макро детской вертушки на парапете плотины и непрерывный отъезд к плотине с водосбросом; длинный пролёт по **разрезу**
(вода копится и давит — стрелки и пружина, заслонка, струя по водоводу, турбина, вал, генератор с полюсами N/S и медной обмоткой, ток);
трансформатор с трафаретом «ПОДПИШИСЬ» и импульсы по ЛЭП до розетки; вода течёт дальше по реке → телефон заряжается на веранде.
Приёмы: разрез — `clippingPlanes` на материалах (общий массив `CLIP`, `renderer.localClippingEnabled = true`), профили плотины и
фундамента — `ExtrudeGeometry` с явным торцом-срезом (у торца — только цветовая карта: PBR normal/rough на торцах давали тёмный срез);
срезы воды — шейдер с градиентом глубины; поток в трубах — `TubeGeometry` + `setDrawRange` (фронт воды); туман и искры — инстанс-билборды.
Отладка: `--extra "cam=x,y,z,tx,ty,tz,fov"` (+ `cut=1`). Звук — `sfx_hydro.py`.

```bash
python3 sfx_hydro.py audio/hydro_voice.mp3 frames/hydro_mix.wav
node render.js video --story stories/hydro --from 0 --to 48.5 --w 1080 --h 1920 --q final --workers 4 --audio frames/hydro_mix.wav --out renders/hydro_1080x1920.mp4
```

---

## Ролик «Торнадо Тест» (стиль 3)

`src/stories/tornado3.js` — кинореализм: прерия до горизонта (дорога, столбы с проводами, ферма, лесополосы), грозовая туча-«палуба»
с вращением (шейдер), торнадо из `tornado_models.js` в масштабе клина с опусканием воронки (`cutH`), молнии, пыль и мусор по ветру,
коробки/пакет/бутылка/шина из `src/assets/models`. Герой — Mixamo **Remy** (`src/assets/characters/Remy.glb`, роль `hero` в `cast.js`).
Начало-тизер: первый кадр — dolly-zoom на огромный торнадо, «БЕГИТЕ!», белая вспышка → «ЗА 10 МИНУТ ДО...». Звук — `sfx_tornado3.py`.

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
**Библиотека из 192 анимаций Mixamo** (бег, крадётся, ползёт, плывёт, лезет по стене, прыжки, падения, удары, эмоции, разговор,
сидя/лёжа, оружие…) — `src/assets/characters/anims/mixamo_anims.glb`, работает на **всех** этих персонажах: `hero.anim('SneakWalk2', t)`.
Полный список с длительностями — **`docs/mixamo_animations.md`**. Пополнить: скачать FBX с Mixamo (лучше *Without Skin*) и пересобрать
`node tools/mixamo_anim_lib.js frames/mixamo_anims_raw.glb <скелет Remy>.fbx frames/anims_in/*.fbx` → `npx @gltf-transform/cli optimize … --compress meshopt`.
**Ретаргетинг:** все клипы сняты со скелета Remy; для остальных моделей `loadCharacter` пересчитывает их под исходную позу
скелета модели (иначе плечи задраны, шеи не видно, голова выдвинута вперёд). Отключить — `castMember(r, { retarget: false })`.
Проверка — `node render.js stills --story stories/neck_test --times 0.4 --w 1750 --h 700 [--extra "anim=Walk&full=1&side=1&rt=0"]`,
сравнение до/после — `docs/models_preview/necks_before_after.jpg`.
Анимации без «In Place» — не страшно: `loadCharacter` убирает ход корня, скорость шага — `hero.speed('Walk')` (м/с).

```bash
python3 sfx_tornado3.py audio/tornado3_voice.mp3 frames/tornado3_mix.wav
node render.js video --story stories/tornado3 --from 0 --to 12 --w 1080 --h 1920 --q final --workers 4 --audio frames/tornado3_mix.wav --out renders/tornado3_1080x1920.mp4
```

---

## ★ СТИЛЬ 2 — КОМИКС (для Claude) — только если в промте «Стиль: 2»

Образец: `renders/tornado_comic_test_web.mp4` (первые 10 с «Торнадо»; включение — `--extra "style=2"` у `tornado.js`).

**Как включить в новой истории** (всё остальное — как в «★ ОСНОВНОМ СТИЛЕ»):
1. В `src/stories/<name>.js`: `import { applyComic } from '../comic.js';` и `const COMIC = true;` (жёстко в файле,
   чтобы финальный рендер не требовал флагов). После постройки сцены, персонажей и композера (bloom, blur, grade уже
   добавлены): `if (COMIC) applyComic({ scene, people, renderer, composer, bloom, W, H, skip: [hero.clayTone] });`
   — материалы → toon (3 ступени света), чёрные контуры, без bloom/tone mapping, последний проход: растровые точки
   в тенях, постеризация, бумага. Пластилин (bumpMap, clayTone) в стиле 2 **не делать** — гладкие плоские цвета.
2. В HUD: в конструкторе `this.enableComic()` (`src/hud2d.js`) — все шрифты наклонные, субтитры (по одному слову,
   как обычно) — ЗАГЛАВНЫЕ в белых/жёлтых плашках с чёрной рамкой и тенью, рамка-панель по краю кадра (рисуется в `end()`).
   Если в истории свой `subtitles()`, вызывать в нём `this.comicWord(...)` (пример — `tornado_hud.js`).
3. **Звуковые слова** `this.sfxWord('БАХ!', x, y, k, цвет, фон, размер, наклон)` на каждом ударе/звуке: «ВУУУХ!»,
   «ШЛЁП!», «БА-БАХ!», «ФЬЮЮ!», «ХРЯСЬ!», «ДЗЫНЬ!», «ТОП-ТОП» и т. п. — 1 слово на событие, держится ~0,6 с,
   разные цвета фона (красный, синий, зелёный, фиолетовый). Дополнительно уместны облачка реплик и плашки
   «ТЕМ ВРЕМЕНЕМ...» / «ЧЕРЕЗ 20 МИНУТ...» (жёлтый прямоугольник с рамкой, слева сверху) — см. `src/stories/styles.js`.
4. **Цвет**: яркое плоское небо, сочные цвета; не делать тёмную мутную цветокоррекцию (в грозу — тёмно-синее/фиолетовое
   небо, но не серо-зелёное). Шейдерные объекты (торнадо, вода, дым) по возможности рисовать плоско, с контуром.
5. Звук, музыка, тайминги по словам, камера, правила «ничего не проходит сквозь объекты» — как в стиле 1.
6. Пробные кадры четырёх стилей-кандидатов: `node render.js stills --story stories/styles --extra "look=comic|diorama|lowpoly|flat2d" --times 0.5`.

---

## ★ СТИЛЬ 3 — КИНОРЕАЛИЗМ (для Claude) — только если в промте «Стиль: 3»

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
Старый вариант с whip-перелётами (`keyCamera`, `src/stories/style3_demo.js`) и быстрый монтаж референсов
(план 1–2 с, склейки, белая вспышка-облако, `src/stories/style3_demo_fast.js`) — только по прямой просьбе пользователя.
Цель — картинка «как снято камерой»: реальные пропорции человека, свет от неба (HDRI), фото-текстуры (PBR),
глубина резкости, сдержанная цветокоррекция. Схема роликов (разрез, рентген, субтитры по словам, плашки) — как в стиле 1.

**Персонажи (обязательно).** Все люди в кадре — готовые 3D-модели со скелетом и анимациями из
`src/assets/characters/` (раздел «Готовые 3D-персонажи» ниже). Брать их **только через `src/cast.js`**:
`const hero = await castMember('hero')` — роли `hero, heroine, friend, girl, kid, dad, mom, grandpa, grandma, boss, worker,
doctor, soldier, zombie` или любое имя модели. В `render(t)`: `hero.anim('Walk', t)`, смеси — `{ mix: 'Idle', k }`,
разовые — `{ loop: false }`; позиция/поворот — `hero.position`, `hero.rotation.y`. Если для сюжета нужна поза, которой нет
в анимациях, — повернуть кости (`hero.getObjectByName('UpperArm.R')` и т. п.) после `anim()`.
**Замена моделей пользователем:** новый `.glb` (со скелетом; лучше с анимациями Idle/Walk) → `src/assets/characters/`,
затем поменять `model` у роли в `CAST` (`src/cast.js`). Если у новой модели другие имена анимаций/костей — перенести
анимации (retarget, `SkeletonUtils.retargetClip`) или сопоставить имена в `characters.js`. Реалистичный `loadRealHero` —
запасной вариант, если пользователь прямо попросит «реалистичного героя».

**Модуль `src/real.js`** (всё подключается в истории флагом `const REAL = true` или `?style=3`):
- `await realEnv(renderer, scene)` — HDRI-освещение `src/assets/real/sky_partly_cloudy.hdr`, AgX tone mapping, шрифт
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
- `makeRealTree(h, seed)` — дерево: ствол/ветви с корой + ~500 карточек листвы; `userData {crown, roots, h}` как у `makeTree`.
- `realHouse(house, wallColor)` — дом из `makeHouse` → штукатурка, черепица, стекло.
- `RealGrade` — цветокоррекция (те же uniforms, что у `GradeShader`: `tint, sat, contrast, flash, vhs, fade`); насыщенность ×0.9.
- Глубина резкости: `BokehPass` (`aperture 0.00035, maxblur 0.008`), фокус каждый кадр — расстояние от камеры до головы героя.
  Отключение для отладки — `nodof=1`.
- Пример подключения целиком — поиск по `REAL` в `src/stories/tornado.js`; стенд для проверки героя и материалов —
  `node render.js stills --story stories/realtest --times 0 --extra "cam=x,y,z,tx,ty,tz,fov"`.

**Ограничения:** лицо — уровень хорошей 3D-игры, не фото; мимика бедная (рот открыт/улыбка), поэтому эмоции передавать
позой, камерой и графикой. Машины, фонари, урны пока прежние (упрощённые), для реализма — давать им PBR-материалы.
Рендер медленнее стиля 1 (≈4–6 с/кадр в 1080×1920 при 4 воркерах).
**Лицензии:** текстуры и HDRI — Poly Haven (CC0). Модель героя — аватар Ready Player Me из примеров three.js; перед
коммерческим использованием проверить условия Ready Player Me или заменить на свою модель (любой glTF со скелетом Mixamo-имён).

## Библиотека готовых 3D-моделей (стиль 3)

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
