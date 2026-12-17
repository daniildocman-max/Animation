# Ролик «Бункер дома» (стиль 4)

`src/stories/bunker.js` (+ `bunker_models.js`, `bunker_hud.js`) — дом в разрезе (спальня + кухня), под полом растёт бункер:
яма → люк на электрозамке под ковром → вентиляция в куст → тоннель под холодильник → фальшивая задняя стенка → игра на приставке.
Хук 0–6,76 с — тизер финала (брат врывается с бластером, герой с приставкой ныряет в люк, внизу уютный бункер),
на «Но есть нюанс» — VHS-перемотка назад (`teaseT`, `vhs` в GradeShader). «Что если мама заметит» — серый тон (`ifK`).
Звук — `sfx_bunker.py`. Отладка: `--extra "st=21.5"` (состояние на время), `--extra "cam=x,y,z,tx,ty,tz,fov"`.

Новые опции `BlockyChar` из этого ролика — в `docs/style4.md` («Опции BlockyChar»).

```bash
python3 sfx_bunker.py audio/bunker_voice.mp3 frames/bunker_mix.wav
scripts/render_parallel.sh stories/bunker renders/bunker_1080.mp4 43 --extra "style=4" --w 1080 --h 1920 --q final --seed 52417
ffmpeg -i renders/bunker_1080.mp4 -i frames/bunker_mix.wav -map 0:v -map 1:a -c:v libx264 -crf 24 -preset slow -c:a aac -b:a 160k -shortest renders/bunker_1080_web.mp4
```
