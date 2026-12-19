// Overlay для «Выживание в тайге» (стиль 4: субтитры-кнопки, бумажные наклейки только на предметах, заголовки, штампы)
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.3, "ты"], [0.46, "застрял"], [0.76, "зимой"], [1.0, "в"], [1.08, "глухой"], [1.36, "тайге,"], [1.92, "не"], [2.0, "вздумай"], [2.42, "идти"], [2.66, "наугад."], [3.12, "Среди"], [3.36, "бесконечных"], [3.86, "деревьев"], [4.16, "без"], [4.34, "ориентиров"], [4.74, "ты"], [4.94, "просто"], [5.24, "заблудишься"], [5.82, "и"], [5.98, "замёрзнешь."], [6.62, "Начинай"], [6.84, "строить"], [7.08, "укрытие"], [7.5, "прямо"], [7.76, "здесь."], [8.24, "Найди"], [8.5, "крупную"], [8.88, "ель"], [9.06, "с"], [9.18, "низкими"], [9.54, "ветками,"], [10.12, "расчисти"], [10.44, "снег"], [10.7, "и"], [10.92, "начинай"], [11.2, "копать"], [11.5, "землю,"], [11.84, "чтобы"], [11.98, "сделать"], [12.3, "глубокую"], [12.72, "землянку."], [13.32, "Стены"], [13.52, "изнутри"], [13.9, "обложи"], [14.22, "лапником,"], [14.68, "чтобы"], [14.78, "не"], [14.94, "продувало"], [15.3, "ветром,"], [15.74, "а"], [15.86, "на"], [15.98, "дно"], [16.2, "обязательно"], [16.84, "накидай"], [17.2, "толстый"], [17.6, "слой"], [17.78, "еловых"], [18.14, "веток."], [18.52, "На"], [18.66, "голой"], [18.9, "замёрзшей"], [19.28, "земле"], [19.56, "сидеть"], [19.8, "нельзя,"], [20.3, "она"], [20.46, "мгновенно"], [21.0, "вытянет"], [21.34, "всё"], [21.5, "тепло."], [21.8, "Перед"], [22.14, "входом"], [22.5, "разведи"], [22.8, "костёр"], [23.12, "из"], [23.26, "сухих"], [23.6, "веток"], [23.84, "и"], [23.98, "поленьев,"], [24.52, "а"], [24.58, "за"], [24.7, "ним"], [24.82, "поставь"], [25.2, "отражатель"], [25.62, "из"], [25.76, "брёвен,"], [26.18, "чтобы"], [26.32, "всё"], [26.52, "тепло"], [26.82, "летело"], [27.16, "прямо"], [27.48, "внутрь"], [27.8, "твоей"], [28.06, "берлоги."], [28.72, "Для"], [28.82, "воды"], [29.12, "никогда"], [29.68, "не"], [29.88, "ешь"], [30.04, "сухой"], [30.34, "снег,"], [30.82, "растопи"], [31.14, "его"], [31.28, "на"], [31.4, "огне"], [31.56, "в"], [31.72, "любой"], [31.86, "банке,"], [32.38, "а"], [32.48, "потом"], [32.68, "обязательно"], [33.32, "процеди"], [33.68, "через"], [33.86, "марлю"], [34.18, "или"], [34.4, "чистую"], [34.7, "ткань,"], [35.08, "чтобы"], [35.2, "отфильтровать"], [35.7, "грязь"], [36.0, "и"], [36.12, "хвою."], [36.64, "Обустройся"], [37.06, "в"], [37.14, "тепле,"], [37.6, "а"], [37.7, "потом"], [37.9, "выходи"], [38.24, "на"], [38.36, "открытое"], [38.74, "место"], [38.94, "и"], [39.16, "жди"], [39.34, "спасателей."], [40.18, "Поздравляю!"], [40.68, "Ты"], [40.86, "только"], [41.12, "что"], [41.32, "выжил"], [41.6, "в"], [41.7, "зимней"], [41.94, "тайге!"], [42.4, "Подпишись!"]];
const KEY = new Set(['тайге,', 'наугад.', 'бесконечных', 'заблудишься', 'замёрзнешь.', 'укрытие', 'здесь.', 'ель', 'низкими', 'ветками,', 'снег', 'копать', 'глубокую', 'землянку.', 'лапником,', 'ветром,', 'дно', 'толстый', 'слой', 'еловых', 'голой', 'замёрзшей', 'нельзя,', 'тепло.', 'костёр', 'поленьев,', 'отражатель', 'брёвен,', 'тепло', 'внутрь', 'берлоги.', 'никогда', 'сухой', 'снег,', 'растопи', 'банке,', 'процеди', 'марлю', 'ткань,', 'грязь', 'хвою.', 'тепле,', 'открытое', 'спасателей.', 'выжил', 'тайге!', 'Подпишись!']);

export class TaigaHUD extends HUDBase {
  constructor(renderer, W, H, end) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end, subY: 0.785 }); this.enableBlocky(); }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.88)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  cross(x, y, r, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.4); g.save(); g.translate(x, y); g.scale(sc, sc); g.lineCap = 'round';
    for (const [w, c] of [[34 * s, '#111'], [22 * s, '#e8302a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  thermo(x, y, lvl, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = '#ffffff'; g.strokeStyle = '#1d2230'; g.lineWidth = 7 * s; g.beginPath(); g.roundRect(-18 * s, -150 * s, 36 * s, 150 * s, 18 * s); g.fill(); g.stroke(); g.beginPath(); g.arc(0, 18 * s, 32 * s, 0, 7); g.fill(); g.stroke();
    const col = lvl > 0.5 ? '#e8302a' : '#3a8ae8'; g.fillStyle = col; g.beginPath(); g.arc(0, 18 * s, 22 * s, 0, 7); g.fill(); const hh = 130 * s * clamp(lvl); g.fillRect(-9 * s, -hh, 18 * s, hh + 10 * s); g.restore(); }
  waves(x, y, t, k, col = '#ff8a3a') { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const ox = (i - 1) * 46 * s; const u = (t * 0.9 + i * 0.33) % 1; g.globalAlpha = k * Math.sin(u * Math.PI) * 0.9;
      for (const [w, c] of [[12 * s, 'rgba(0,0,0,0.5)'], [7 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let j = 0; j <= 12; j++) { const yy = y - j * 7 * s - u * 40 * s; const xx = x + ox + Math.sin(j * 0.8 + t * 7 + i) * 9 * s; j ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); } } g.restore(); }
  hearts(x, y, t, k) { if (k <= 0) return; for (let i = 0; i < 3; i++) { const u = (t * 0.8 + i / 3) % 1; this.text('♥', x + (i - 1) * 46 * this.s, y - u * 110 * this.s, 60 * this.s, '#ff4a6a', { alpha: k * Math.sin(u * Math.PI), scale: 0.7 + u * 0.5 }); } }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const Hd = (ch, up = 0.3) => this.headTop(ch, cam, up);
    const lab = (str, v, dx, dy, k, color = '#ffd21f', size = 54) => { const [x, y, z] = P(v); if (z > 1) return; this.callout(str, x, y, x + dx * s, y + dy * s, k, { size, color }); };
    const path = (pts, ph, k, col) => this.arrowDashed(pts.map((v) => P(v)).map((q) => [q[0], q[1]]), ph, k, col);
    // ---- хук ----
    if (t > 0.42 && t < 2.0) { const out = 1 - seg(t, 1.85, 2.0); this.title('ЗАСТРЯЛ', this.H * 0.09, seg(t, 0.45, 0.75) * out, 140, '#ffffff'); this.title('В ТАЙГЕ?!', this.H * 0.09 + 135 * s, seg(t, 1.1, 1.4) * out, 130, '#ffd21f'); }
    if (t > 0.9 && t < 2.0) this.text('-40°', this.W * 0.82, this.H * 0.33, 90 * s, '#7ad8ff', { scale: easeOutBack(seg(t, 0.95, 1.2), 2) * (1 - seg(t, 1.85, 2.0)), rot: 0.08 });
    if (t > 2.42 && t < 3.15) this.stamp('НЕ ИДИ НАУГАД!', seg(t, 2.42, 3.15), '#e8302a', 0.2, 96);
    if (t > 3.2 && t < 5.95 && c.loop) { const k = seg(t, 3.2, 3.5) * (1 - seg(t, 5.75, 5.95)); path(c.loop, t * 1.4, k, '#7ad8ff'); }
    if (t > 5.2 && t < 6.0) { const [x, y] = Hd(c.hero, 0.25); this.question(x, y, seg(t, 5.24, 6.0), 0.9); }
    if (t > 5.25 && t < 5.95) lab('ТВОИ ЖЕ СЛЕДЫ', c.prints0, -120, 150, seg(t, 5.3, 5.55), '#7ad8ff');
    if (t > 5.98 && t < 6.62) this.stamp('ЗАМЁРЗ!', seg(t, 5.98, 6.62), '#3a8ae8', 0.2, 130, 0.1);
    if (t > 6.6 && t < 6.95) { const [x, y] = P(c.heroC); this.burst(x, y, 130 * s, seg(t, 6.6, 6.95), '#bfe6ff', 'ХРЯСЬ!'); }
    if (t > 7.05 && t < 8.2) { const out = 1 - seg(t, 8.05, 8.2); this.title('СТРОЙ УКРЫТИЕ', this.H * 0.09, seg(t, 7.08, 7.35) * out, 100, '#ffd21f'); this.title('ПРЯМО ЗДЕСЬ!', this.H * 0.09 + 110 * s, seg(t, 7.5, 7.75) * out, 96, '#ffffff'); }
    // ---- ель, снег, копание ----
    if (t > 8.85 && t < 9.95) lab('КРУПНАЯ ЕЛЬ', c.spruceTop, -150, 120, seg(t, 8.9, 9.15), '#7ed957');
    if (t > 9.25 && t < 9.95) lab('НИЗКИЕ ВЕТКИ', c.lowBranch, 120, 150, seg(t, 9.25, 9.5), '#7ed957');
    if (t > 12.55 && t < 13.3) lab('ЗЕМЛЯНКА', c.pitC, 130, -200, seg(t, 12.6, 12.85));
    // ---- лапник ----
    if (t > 14.15 && t < 15.0) lab('ЛАПНИК', c.wallP, -110, -230, seg(t, 14.2, 14.45), '#7ed957');
    if (t > 14.85 && t < 15.7) { const k = seg(t, 14.9, 15.15) * (1 - seg(t, 15.5, 15.7)); for (let i = 0; i < 3; i++) path([c.wallHit[i].clone().add(V(-1.3, 1.3, 0)), c.wallHit[i]], t * 1.8 + i * 0.3, k, '#7ad8ff');
      for (let i = 0; i < 3; i++) { const [x, y] = P(c.wallHit[i]); this.text('✕', x, y, 54 * s, '#e8302a', { scale: easeOutBack(seg(t, 15.15 + i * 0.08, 15.35 + i * 0.08), 2.4) * (1 - seg(t, 15.5, 15.7)) }); } }
    if (t > 15.25 && t < 15.75) lab('КРЫША', c.roofP, 120, -170, seg(t, 15.28, 15.5), '#ffffff');
    if (t > 17.15 && t < 18.45) lab('ТОЛСТЫЙ СЛОЙ', c.floorP, 140, -190, seg(t, 17.2, 17.45), '#7ed957');
    // ---- голая земля ----
    if (t > 18.9 && t < 21.75) { const k = seg(t, 18.95, 19.2) * (1 - seg(t, 21.6, 21.75)); for (let i = 0; i < 3; i++) path([c.heroSeat.clone().add(V((i - 1) * 0.25, 0.05, 0)), c.heroSeat.clone().add(V((i - 1) * 0.4, -0.9, 0))], -t * 2.2, k, '#ff7a3a');
      const [x, y] = Hd(c.hero, 0.1); this.thermo(x + 230 * s, y + 120 * s, lerp(0.9, 0.12, smooth(seg(t, 20.4, 21.5))), k); }
    if (t > 19.8 && t < 20.6) this.stamp('НЕЛЬЗЯ!', seg(t, 19.8, 20.6), '#e8302a', 0.2, 130);
    // ---- костёр и отражатель ----
    if (t > 22.8 && t < 23.2) { const [x, y] = P(c.fireC); this.burst(x, y - 30 * s, 110 * s, seg(t, 22.8, 23.2), '#ffd21f', 'ПЫХ!'); }
    if (t > 23.25 && t < 23.95) lab('СУХИЕ ВЕТКИ', c.fireC, 150, -170, seg(t, 23.3, 23.55));
    if (t > 23.98 && t < 24.6) lab('ПОЛЕНЬЯ', c.fireC.clone().add(V(0, -0.15, 0.15)), 150, -150, seg(t, 24.0, 24.25), '#ff9a3a');
    if (t > 25.2 && t < 26.15) lab('ОТРАЖАТЕЛЬ', c.reflC, 40, -240, seg(t, 25.2, 25.45));
    if (t > 26.25 && t < 28.65) { const k = seg(t, 26.3, 26.6) * (1 - seg(t, 28.45, 28.65)); const F = c.fireC;
      for (let i = 0; i < 3; i++) { const dy = (i - 1) * 0.16; path([F.clone().add(V(-0.1, 0.3 + dy, 0)), c.reflC.clone().add(V(0.15, dy, 0)), c.entC.clone().add(V(0, dy, 0)), c.pitC.clone().add(V(-0.2, dy - 0.2, 0))], t * 1.8 + i * 0.4, k, '#ff8a3a'); } }
    if (t > 27.2 && t < 28.65) { const [x, y] = Hd(c.hero, 0.15); this.hearts(x, y, t, seg(t, 27.2, 27.45)); }
    // ---- снег нельзя есть, банка, марля ----
    if (t > 29.12 && t < 30.75) { const [x, y] = P(c.snowball); this.cross(x, y, 70 * s, seg(t, 29.12, 30.75) * (1 - seg(t, 30.6, 30.75))); }
    if (t > 29.12 && t < 30.75) this.stamp('НЕ ЕШЬ СНЕГ!', seg(t, 29.15, 30.75), '#e8302a', 0.11, 96);
    if (t > 31.6 && t < 32.35) lab('БАНКА', c.canP, -140, -170, seg(t, 31.65, 31.9), '#ffffff');
    if (t > 31.9 && t < 32.35) { const [x, y] = P(c.canP); this.waves(x, y - 40 * s, t, seg(t, 31.9, 32.05), '#ffffff'); }
    if (t > 33.86 && t < 35.1) lab('МАРЛЯ', c.gauzeP, -150, 140, seg(t, 33.9, 34.15), '#ffffff');
    if (t > 35.7 && t < 36.6) lab('ГРЯЗЬ И ХВОЯ', c.gauzeP, 120, -230, seg(t, 35.72, 35.97), '#7ed957');
    // ---- тепло, выход, спасатели ----
    if (t > 36.7 && t < 37.55) { const [x, y] = Hd(c.hero, 0.15); this.hearts(x, y, t, seg(t, 36.7, 36.9)); }
    if (t > 39.35 && t < 40.15 && c.heliOn) lab('СПАСАТЕЛИ', c.heliP, -80, 170, seg(t, 39.4, 39.65), '#ff6a4a');
    if (t > 40.18 && t < 42.1) { const out = 1 - seg(t, 41.95, 42.1); this.title('ПОЗДРАВЛЯЮ!', this.H * 0.09, seg(t, 40.2, 40.5) * out, 110, '#ffd21f'); }
    if (t > 41.3 && t < 42.1) { const out = 1 - seg(t, 41.95, 42.1); this.title('ТЫ ВЫЖИЛ', this.H * 0.09 + 120 * s, seg(t, 41.32, 41.6) * out, 96, '#ffffff'); }
    if (t > 43.2) { this.title('ТЫ ВЫЖИЛ', this.H * 0.08, seg(t, 43.25, 43.55), 120, '#ffffff'); this.title('В ТАЙГЕ!', this.H * 0.08 + 125 * s, seg(t, 43.45, 43.75), 130, '#ffd21f'); }
    this.subtitles(t);
    this.end();
  }
}
