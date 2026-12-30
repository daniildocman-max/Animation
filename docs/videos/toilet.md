# Ролик «Лайфхак Унитаз»

Стиль 1, без персонажей: инструменты работают сами на верстаке в классе Труда. 24 с.
Озвучка — `audio/toilet_voice.mp3`, звук — `sfx_toilet.py`, финал — `renders/toilet_1080x1920_web.mp4`.

`src/stories/toilet.js` — тюбик и унитаз-макет на столе → два шила прокалывают 28 отверстий → «испортили?» → школьная доска с рисунком мелом →
валик прокатывает хвост, паста лезет из отверстий → крышка бачка, тюбик падает в воду → кнопка, смыв → паста растворяется (бачок в разрезе) → налёт смывается → финал.

`src/stories/toilet_models.js`, что можно брать в другие ролики:
- `makeTube().userData.set({ ur, holes, paste, melt })` — тюбик: `ur` — докуда прокатан валиком, `holes[i]` 0..1, `paste` — длина «червячков», `melt` — растворение. Поверхность — `tubePoint(u, th, ur)`.
- `makeToilet()` — унитаз (низ на y = 0) с окном в бачке: `userData.setLevel(y)`, `lid`, `btn`; `U.flow / clean / mint` — смыв, очистка налёта, пена; `C.milk / amp / rp` — облака пасты, волна, круги.
- `makeAwl` (шило), `makeRoller` (валик), `makeSplash` (брызги), `makeLeaves` (листики мяты), `drawBoard` (рисунок мелом по линиям на доске из `makeClassroom`).

Времена проколов заданы формулой `POKE` в `toilet.js` и повторены в `sfx_toilet.py` — менять вместе.
Внутренность чаши не принимает тени (`receiveShadow = false`): пятно солнца на дне читалось как грязь.

Рендер: `scripts/render_parallel.sh stories/toilet renders/toilet_silent.mp4 24 --w 1080 --h 1920 --q final --ss 1.5 --seed 1`, затем ffmpeg со звуком.
