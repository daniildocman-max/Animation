# Ролик «Гора» (стиль 4)

`src/stories/mountain.js` (сцена, тайминги, камера, позы), `mountain_models.js` (модели), `mountain_hud.js` (HUD), `sfx_mountain.py` (звук).
Рыцарь прячется от королевской гвардии внутри заснеженной горы: лаз → пещера → ветки под снегом → дымоход через расщелину →
костёр гвардейцев растапливает снег → каменная стена → новый выход → лес.

Приёмы и готовые модели:
- **гора-воксели** `makeMountain(snowM)`: `back` (с полостями `HOLES`, шаг 0,3) и `front` (сплошная); `front.scale.z` 1 → 0 — гора
  «схлопывается» и открывает разрез (`frontAt(t)`);
- **`rockMat()`** — фактура по мировым координатам: заглушки копания (единичные ящики `setBox`) и «цельная скала» сливаются с породой без швов;
- заснеженная ель `makeFir`, ветка `makeBranch`, кирка, алебарда, палатка, знамя, бревно, табличка «ПОДПИШИСЬ»;
- гвардеец: `BlockyChar` + блочный шлем, наплечники, алебарда (`g.sp.rotation.x`: π/2 — вертикально при согнутом локте);
- дым кубиками по ломаной (`SP`, `onPath`), тающий сугроб (`heap[].melt`), следы на поле, летящие копья;
- герой — «плита» волос, зелёные квадратные глаза, бирюзовая футболка (как в «Бункере дома»), плюс короткий плащ и меч.

Ловушка: у квадратных лиц (`eyeStyle: 'square'`) брови `angry` и `worried` в `blocky.js` нарисованы наоборот; в этой истории имена
меняются местами в обёртке `setFace` (сам `blocky.js` не тронут, чтобы не изменить старые ролики).

```bash
python3 sfx_mountain.py audio/mountain_voice.mp3 frames/mountain_mix.wav
scripts/render_parallel.sh stories/mountain renders/mountain_1080.mp4 47.5 --extra "style=4" --w 1080 --h 1920 --q final --seed 7
ffmpeg -i renders/mountain_1080.mp4 -i frames/mountain_mix.wav -map 0:v -map 1:a -c:v libx264 -crf 23 -preset slow -c:a aac -b:a 160k -movflags +faststart renders/mountain_1080_web.mp4
```
