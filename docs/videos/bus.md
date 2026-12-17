# Ролик «Бункер из автобуса»

`src/stories/bus.js` (сцена, тайминги по озвучке, камера), `bus_models.js` (школьный автобус с разрезом, люком, рёбрами и
уютным интерьером; экскаватор с IK стрелы; автокран; дома, заборы, свалка), `bus_hud.js` (субтитры, плашки, «ХА-ХА», чек-лист),
`sfx_bus.py` (звук). Приём для цепляющего начала: `stateT(t)` — на 3,25–4,9 с мир показывается в состоянии финала (тизер),
отладка состояния — `--extra "st=40"`.

```bash
python3 sfx_bus.py audio/bus_voice.mp3 frames/bus_mix.wav
node render.js video --story stories/bus --to 48 --w 1080 --h 1920 --q final --workers 4 --audio frames/bus_mix.wav --out renders/bus_bunker_1080x1920.mp4
```
