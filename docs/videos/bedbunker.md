# Ролик «Бункер в кровати» (стиль 1)

`src/stories/bedbunker.js` (+ `bedbunker_models.js`, `bedbunker_hud.js`) — дом и бункер в разрезе: спальня, прихожая, шахта под кроватью, металлический бункер.
38 с: хук 0–2,92 (бандиты прыгают на спящего, люк глотает его, «БОНК!»), VHS-перемотка, установка днём, дверь, датчик со сканированием целей,
кровать → убежище (борта, броня, рулонная крышка), люк и падение, удары по крышке, вентиляция, запасы, мониторы, ловушка (ставни), полиция, общий разрез.

- **Готовые модели** (`bedbunker_models.js`): кровать-трансформер (`setLid`, `setMat`, `setArm`), бандиты `makeBandit` (маска нарисована на лице),
  полицейские `makeCop` и машина, ставни, датчик, стеллаж с едой, вентиляция в разрезе, одеяло. Все размеры — в `R`.
- **Живые мониторы**: 4 камеры рендерят саму сцену в текстуру (`renderFeeds`), 29–30,24 — та же камера на весь экран.
- **Руки на предметах** — `reach()` (IK в мировых координатах): инструмент и ладони лежат на крышке, а не в ней.
- **Попкорн** — стакан на `hero.spine`, руки через `armTo` (`src/arms.js`); `guardArms` не даёт рукам войти в голову.
- Отладка: `--extra "cam=x,y,z,tx,ty,tz,fov"`, `noao=1`, `chk=1`.

```bash
python3 sfx_bedbunker.py audio/bedbunker_voice.mp3 frames/bedbunker_mix.wav   # нужен scipy
scripts/render_parallel.sh stories/bedbunker renders/bedbunker_silent.mp4 38 --w 1080 --h 1920 --q final
ffmpeg -i renders/bedbunker_silent.mp4 -i frames/bedbunker_mix.wav -map 0:v -map 1:a -c:v libx264 -preset slow -crf 24 -c:a aac -b:a 160k -movflags +faststart renders/bedbunker_1080x1920_web.mp4
```
