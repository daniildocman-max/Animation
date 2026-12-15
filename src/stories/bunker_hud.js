// Overlay for «Бункер дома» (стиль 4: субтитры-кнопки, бумажные наклейки только на предметах, заголовки)
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.42, "прокопать"], [0.84, "в"], [0.9, "своей"], [1.1, "комнате"], [1.56, "бункер"], [2.0, "и"], [2.18, "перенести"], [2.54, "туда"], [2.82, "свою"], [3.04, "PS5,"], [3.84, "у"], [3.88, "вас"], [4.12, "получится"], [4.54, "идеальное"], [5.22, "убежище"], [5.72, "от"], [5.9, "младшего"], [6.32, "брата."], [6.76, "Но"], [6.92, "есть"], [7.18, "нюанс:"], [7.7, "как"], [7.82, "только"], [8.04, "начинаешь"], [8.5, "рыть"], [8.8, "пол,"], [9.2, "брат"], [9.4, "тут"], [9.66, "же"], [9.82, "заходит"], [10.18, "и"], [10.46, "палит"], [10.82, "огромную"], [11.42, "дыру."], [11.8, "Тогда"], [12.04, "ты"], [12.28, "ставишь"], [12.5, "потайной"], [12.94, "металлический"], [13.48, "люк"], [13.72, "на"], [13.84, "электрозамке"], [14.52, "и"], [14.78, "накрываешь"], [15.32, "его"], [15.52, "ковром."], [16.08, "Внизу"], [16.46, "нечем"], [16.72, "дышать"], [17.36, "ты"], [17.56, "тянешь"], [17.78, "скрытую"], [18.14, "вентиляцию"], [18.66, "на"], [18.86, "улицу"], [19.18, "и"], [19.36, "маскируешь"], [19.9, "её"], [20.08, "под"], [20.34, "куст."], [20.7, "Следующая"], [21.12, "проблема"], [21.82, "припасы."], [22.56, "Ты"], [22.74, "прорываешь"], [23.16, "боковой"], [23.52, "тоннель"], [23.84, "прямо"], [24.2, "под"], [24.38, "кухонный"], [24.76, "холодильник,"], [25.5, "вырезаешь"], [25.88, "дно"], [26.12, "и"], [26.36, "таскаешь"], [26.82, "еду"], [27.08, "снизу."], [27.54, "Чтобы"], [27.84, "мама"], [28.06, "не"], [28.26, "заметила"], [28.58, "пропажу,"], [29.32, "ставишь"], [29.44, "в"], [29.52, "холодильник"], [29.94, "фальшивую"], [30.46, "заднюю"], [30.9, "стенку"], [31.52, "еды"], [31.76, "будто"], [32.06, "полно,"], [32.72, "а"], [32.84, "ты"], [33.04, "забираешь"], [33.52, "всё"], [33.64, "с"], [33.82, "обратной"], [34.18, "стороны."], [34.76, "Теперь"], [34.86, "ты"], [35.08, "спокойно"], [35.58, "запускаешь"], [36.02, "GTA"], [36.3, "6"], [36.64, "в"], [36.96, "полной"], [37.14, "тишине"], [37.56, "и"], [37.8, "комфорте."], [38.34, "Поздравляю!"], [38.98, "Ты"], [39.16, "построил"], [39.68, "бункер"], [40.1, "мечты."], [40.56, "Подпишись!"]];
const KEY = new Set(['бункер', 'PS5,', 'идеальное', 'убежище', 'младшего', 'брата.', 'нюанс:', 'рыть', 'пол,', 'палит', 'огромную', 'дыру.', 'потайной', 'металлический', 'люк', 'электрозамке', 'ковром.', 'дышать', 'вентиляцию', 'куст.', 'припасы.', 'тоннель', 'холодильник,', 'дно', 'еду', 'мама', 'пропажу,', 'фальшивую', 'заднюю', 'стенку', 'полно,', 'обратной', 'стороны.', 'GTA', 'тишине', 'комфорте.', 'мечты.', 'Подпишись!']);

export class BunkerHUD extends HUDBase {
  constructor(renderer, W, H, end) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(['GTA']), end, subY: 0.785 }); this.enableBlocky(); }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.88)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  rewind(t, k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = k; g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s;
    for (const dx of [0, 58]) { g.beginPath(); g.moveTo((150 - dx) * s, 140 * s); g.lineTo((210 - dx) * s, 105 * s); g.lineTo((210 - dx) * s, 175 * s); g.closePath(); g.fill(); g.stroke(); }
    g.font = `800 ${56 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 10 * s; g.strokeText('ПЕРЕМОТКА', 235 * s, 142 * s); g.fillText('ПЕРЕМОТКА', 235 * s, 142 * s); g.restore(); }
  heat(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const ox = (i - 1.5) * 60 * s; const u = (t * 0.9 + i * 0.27) % 1; g.globalAlpha = k * Math.sin(u * Math.PI) * 0.9;
      for (const [w, c] of [[14 * s, 'rgba(0,0,0,0.6)'], [8 * s, '#ff8a3a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let j = 0; j <= 16; j++) { const yy = y - j * 8 * s - u * 50 * s; const xx = x + ox + Math.sin(j * 0.7 + t * 7 + i) * 11 * s; j ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); } } g.restore(); }
  notes(x, y, t, k) { if (k <= 0) return; for (let i = 0; i < 3; i++) { const u = (t * 0.9 + i / 3) % 1; this.text(i % 2 ? '♫' : '♪', x + (i - 1) * 50 * this.s + Math.sin(t * 4 + i) * 12 * this.s, y - u * 120 * this.s, 70 * this.s, '#ffffff', { alpha: k * Math.sin(u * Math.PI), rot: Math.sin(t * 3 + i) * 0.2 }); } }
  hearts(x, y, t, k) { if (k <= 0) return; for (let i = 0; i < 3; i++) { const u = (t * 0.8 + i / 3) % 1; this.text('♥', x + (i - 1) * 46 * this.s, y - u * 110 * this.s, 64 * this.s, '#ff4a6a', { alpha: k * Math.sin(u * Math.PI), scale: 0.7 + u * 0.5 }); } }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const Hd = (ch, up = 0.3) => this.headTop(ch, cam, up);
    const lab = (str, v, dx, dy, k, color = '#ffd21f', size = 54) => { const [x, y, z] = P(v); if (z > 1) return; this.callout(str, x, y, x + dx * s, y + dy * s, k, { size, color }); };
    // ---- хук: брат врывается, герой ныряет в люк ----
    if (t > 0.04 && t < 0.55) { const [x, y] = P(V(0.75, 1.3, -4.1)); this.burst(x + 40 * s, y - 60 * s, 120 * s, seg(t, 0.04, 0.55), '#ffffff', 'БАХ!'); }
    if (t > 1.0 && t < 3.0 && c.brother.group.visible) { const [x, y] = Hd(c.brother, 0.3); this.question(x, y, seg(t, 1.05, 3.0), 0.8); }
    if (t > 1.45 && t < 4.3) { const out = 1 - seg(t, 4.1, 4.3); this.title('БУНКЕР', this.H * 0.085, seg(t, 1.5, 1.8) * out, 150, '#ffd21f'); this.title('ПОД КОМНАТОЙ?!', this.H * 0.085 + 130 * s, seg(t, 1.7, 2.0) * out, 92, '#ffffff'); }
    if (t > 2.4 && t < 3.6 && c.consoleObj.visible) { c.consoleObj.updateMatrixWorld(true); lab('ПРИСТАВКА', c.consoleObj.localToWorld(V(0, 0.4, 0)), -110, -210, seg(t, 2.5, 2.8)); }
    if (t > 4.5 && t < 6.7) { const out = 1 - seg(t, 6.5, 6.7); this.title('ИДЕАЛЬНОЕ', this.H * 0.085, seg(t, 4.55, 4.85) * out, 110, '#7ed957'); this.title('УБЕЖИЩЕ', this.H * 0.085 + 115 * s, seg(t, 5.22, 5.5) * out, 120, '#ffffff'); }
    if (t > 5.6 && t < 6.76 && c.brother.group.visible) { const [x, y] = Hd(c.brother, 0.3); this.text('ГДЕ ОН?!', x, y - 40 * s, 62 * s, '#ff4a3a', { scale: easeOutBack(seg(t, 5.9, 6.1), 2), rot: -0.06 }); }
    if (t > 6.7 && t < 7.3) this.rewind(t, smooth(seg(t, 6.72, 6.82)) * (1 - seg(t, 7.2, 7.3)));
    if (t > 7.15 && t < 8.3) this.title('НО ЕСТЬ НЮАНС...', this.H * 0.1, seg(t, 7.18, 7.45) * (1 - seg(t, 8.1, 8.3)), 96, '#ffd21f');
    // ---- брат палит дыру ----
    if (t > 10.4 && t < 11.75) { const [x, y] = Hd(c.brother, 0.32); this.exclaim(x, y, seg(t, 10.46, 10.7), 0.8); if (t > 10.9) this.text('МА-А-АМ!', x - 30 * s, y - 120 * s, 66 * s, '#ff4a3a', { scale: easeOutBack(seg(t, 10.9, 11.1), 2), rot: -0.1 }); }
    if (t > 10.8 && t < 11.8) this.stamp('СПАЛИЛИ!', seg(t, 10.82, 11.8), '#e8302a', 0.2, 130);
    if (t > 10.5 && t < 11.7) { const [x, y] = Hd(c.hero, 0.1); this.sweat(x + 30 * s, y, t * 1.2, 1); }
    // ---- люк, замок, ковёр ----
    if (t > 13.4 && t < 13.85) lab('ЛЮК', c.lidPos, 140, -200, seg(t, 13.45, 13.7));
    if (t > 13.9 && t < 14.75) lab('ЭЛЕКТРОЗАМОК', c.padPos, -60, -330, seg(t, 13.95, 14.25));
    if (t > 14.3 && t < 14.75) { const [x, y] = P(c.padPos); this.text('ПИК!', x + 150 * s, y - 120 * s, 64 * s, '#7ed957', { scale: easeOutBack(seg(t, 14.3, 14.45), 2), rot: 0.08 }); }
    if (t > 15.45 && t < 16.05) lab('КОВЁР', c.lidPos, 160, -220, seg(t, 15.5, 15.75), '#ff9a3a');
    // ---- нечем дышать ----
    if (t > 16.2 && t < 17.4) { const [x, y] = Hd(c.hero, 0.05); this.heat(x, y - 40 * s, t, seg(t, 16.2, 16.45) * (1 - seg(t, 17.2, 17.4))); this.text('КХЕ!', x + 150 * s + Math.sin(t * 40) * 4 * s, y + 30 * s, 58 * s, '#ffffff', { scale: Math.max(0, Math.sin(t * 8)) ** 2, rot: 0.1 }); this.sweat(x - 20 * s, y + 40 * s, t * 1.3, -1); }
    if (t > 18.2 && t < 19.0) lab('ВЕНТИЛЯЦИЯ', c.ventMid, 60, -260, seg(t, 18.2, 18.5));
    if (t > 20.05 && t < 20.7) lab('КУСТ', V(-5.6, 0.95, -0.35), 150, -170, seg(t, 20.1, 20.35), '#7ed957');
    if (t > 19.6 && t < 20.7) { const pts = [V(-5.6, 0.9, -0.3), V(-5.6, -0.95, -0.3), V(-3.8, -0.95, -0.3)].map((v) => P(v)).map((q) => [q[0], q[1]]); this.arrowDashed(pts, t * 1.6, seg(t, 19.6, 19.9) * (1 - seg(t, 20.5, 20.7)), '#7ad8ff'); }
    // ---- припасы ----
    if (t > 21.7 && t < 22.55) lab('ПУСТО', c.shelfPos, 120, -230, seg(t, 21.8, 22.05), '#ffffff');
    if (t > 21.0 && t < 22.0) { const [x, y] = Hd(c.hero, -0.45); this.text('УРРР...', x - 150 * s, y + 40 * s, 56 * s, '#ffd21f', { scale: easeOutBack(seg(t, 21.05, 21.25), 2), rot: -0.1 }); }
    if (t > 23.45 && t < 24.25) lab('ТОННЕЛЬ', V(c.tunX - 0.9, -2.2, -0.6), -40, -300, seg(t, 23.5, 23.8));
    if (t > 24.7 && t < 25.45) lab('ХОЛОДИЛЬНИК', V(4.0, 1.7, -0.55), -160, -190, seg(t, 24.75, 25.0), '#ffffff');
    if (t > 25.55 && t < 26.1) { const [x, y] = P(V(4.1, 0.1, -0.55)); this.burst(x - 170 * s, y + 80 * s, 110 * s, seg(t, 25.55, 26.1), '#ffd21f', 'ВЖЖЖ!'); }
    // ---- мама и фальшивая стенка ----
    if (t > 28.3 && t < 29.25) { const [x, y] = Hd(c.mom, 0.3); this.text('?!', x, y - 10 * s, 110 * s, '#ff4a3a', { scale: easeOutBack(seg(t, 28.3, 28.5), 2.4), rot: 0.1 }); }
    if (t > 28.58 && t < 29.3) this.stamp('ПРОПАЖА!', seg(t, 28.6, 29.3), '#e8302a', 0.2, 120);
    if (t > 29.95 && t < 31.4) lab('ФАЛЬШИВАЯ СТЕНКА', V(3.88, 1.3, -0.55), -60, -330, seg(t, 30.0, 30.3));
    if (t > 31.9 && t < 32.8) { lab('НАРИСОВАНО', V(3.88, 1.2, -0.45), 40, -250, seg(t, 32.0, 32.3), '#ffffff'); const [x, y] = Hd(c.mom, 0.25); this.hearts(x, y, t, seg(t, 31.9, 32.1)); }
    if (t > 33.2 && t < 34.6) { const pts = [V(4.15, 1.05, -0.55), V(4.15, 0.1, -0.55), V(4.05, -0.6, -0.55)].map((v) => P(v)).map((q) => [q[0], q[1]]); this.arrowDashed(pts, t * 1.6, seg(t, 33.2, 33.5) * (1 - seg(t, 34.4, 34.6)), '#ffd21f'); }
    if (t > 33.4 && t < 34.6) { const [x, y] = Hd(c.mom, 0.25); this.hearts(x, y, t, 0.8); }
    // ---- игра и тишина ----
    if (t > 37.6 && t < 38.35) { const [x, y] = Hd(c.hero, 0.1); this.notes(x + 60 * s, y, t, seg(t, 37.7, 37.9)); }
    if (t > 37.0 && t < 38.3 && c.brother.group.visible) { const [x, y] = Hd(c.brother, 0.3); this.question(x, y, seg(t, 37.0, 38.3), 0.75); }
    // ---- финал ----
    if (t > 38.34 && t < 39.6) this.title('ПОЗДРАВЛЯЮ!', this.H * 0.1, seg(t, 38.36, 38.65) * (1 - seg(t, 39.45, 39.6)), 110, '#ffd21f');
    if (t > 39.6) { this.title('БУНКЕР', this.H * 0.08, seg(t, 39.65, 39.95), 150, '#ffd21f'); this.title('МЕЧТЫ', this.H * 0.08 + 135 * s, seg(t, 40.1, 40.4), 120, '#ffffff'); }
    if (t > 40.3) { const L = [['ЛЮК', V(-1.0, 0.1, -0.5), -1, '#ffd21f'], ['ВЕНТИЛЯЦИЯ', V(-5.6, 0.7, -0.35), 1, '#7ad8ff'], ['ТОННЕЛЬ', V(2.8, -2.2, -0.6), 1, '#ffd21f'], ['ХОЛОДИЛЬНИК', V(4.0, 1.8, -0.55), -1, '#ffffff'], ['ПРИСТАВКА', V(0.9, -2.0, -2.3), 1, '#7ed957']];
      L.forEach(([str, v, sd, col], i) => { const [x, y] = P(v); this.callout(str, x, y, x + sd * 110 * s, y - 150 * s, seg(t, 40.3 + i * 0.22, 40.65 + i * 0.22), { size: 40, color: col }); }); }
    this.subtitles(t);
    this.end();
  }
}
