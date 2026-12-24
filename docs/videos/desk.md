# Ролик «Бункер под партой» (стиль 4)

`src/stories/desk.js` (+ `desk_models.js`, `desk_hud.js`) — школьный класс в разрезе, под партой шахта и бункер:
скучный урок → указка по парте → план бункера пунктиром → линолеум скатан рулоном, доски вскрыты ломиком → земля в рюкзак →
кукла (худи + джинсы + учебники, голова-мяч на скотче, лицом в тетрадь) → люк из куска линолеума → телефон в бункере →
учительница проходит мимо «спящего» → «Подпишись». 43,5 с.

Хук 0–2,55 с — тизер финала: училка несётся с указкой («К ДОСКЕ!!!»), герой ныряет под парту, на стуле остаётся кукла;
затем VHS-перемотка и история с начала. Субтитр первого слова виден уже на нулевом кадре.

Герой по картинке: `hairStyle: 'slab'`, `eyeStyle: 'square'`, `top: 'tee'` (бирюзовая футболка с кармашком).

Готовые модели (`desk_models.js`): класс с окнами и доской, фасад «ШКОЛА», парта/стул, рулон линолеума (`makeRoll`, `userData.set(k)`),
рюкзак с землёй (`fill(k)`), кукла (`makeDoll`, `setTape`), бункер с пуфом/ковром/плакатом, лестница, телефон, лом, совок,
указка, журнал, учительница (`dressTeacher`). Звук — `sfx_desk.py`. Отладка: `--extra "cam=x,y,z,tx,ty,tz,fov"`.

```bash
python3 sfx_desk.py audio/desk_voice.mp3 frames/desk_mix.wav      # нужны numpy и scipy
scripts/render_parallel.sh stories/desk renders/desk_1080.mp4 43.5 --extra "style=4" --w 1080 --h 1920 --q final --seed 41207
ffmpeg -i renders/desk_1080.mp4 -i frames/desk_mix.wav -map 0:v -map 1:a -c:v libx264 -crf 24 -preset slow -c:a aac -b:a 160k -movflags +faststart -shortest renders/desk_1080_web.mp4
```
