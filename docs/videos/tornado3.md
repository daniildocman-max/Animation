# Ролик «Торнадо Тест» (стиль 3)

`src/stories/tornado3.js` — кинореализм: прерия до горизонта (дорога, столбы с проводами, ферма, лесополосы), грозовая туча-«палуба»
с вращением (шейдер), торнадо из `tornado_models.js` в масштабе клина с опусканием воронки (`cutH`), молнии, пыль и мусор по ветру,
коробки/пакет/бутылка/шина из `src/assets/models`. Герой — Mixamo **Remy** (`src/assets/characters/Remy.glb`, роль `hero` в `cast.js`).
Начало-тизер: первый кадр — dolly-zoom на огромный торнадо, «БЕГИТЕ!», белая вспышка → «ЗА 10 МИНУТ ДО...». Звук — `sfx_tornado3.py`.

Персонажи, наряды, маска, библиотека анимаций — в `docs/style3.md` («Персонажи стиля 3»).

```bash
python3 sfx_tornado3.py audio/tornado3_voice.mp3 frames/tornado3_mix.wav
node render.js video --story stories/tornado3 --from 0 --to 12 --w 1080 --h 1920 --q final --workers 4 --audio frames/tornado3_mix.wav --out renders/tornado3_1080x1920.mp4
```
