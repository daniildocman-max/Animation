# Ролик «Похоронен заживо» (low-poly вариант стиля)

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
