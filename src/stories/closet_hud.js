// Overlay for «Убежище от уроков» (стиль 4: субтитры-кнопки, бумажные наклейки только на предметах, заголовки)
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.42, "мама"], [0.66, "заставляет"], [1.22, "делать"], [1.54, "уроки,"], [2.1, "просто"], [2.34, "преврати"], [2.78, "заднюю"], [3.2, "стенку"], [3.52, "шкафа"], [3.9, "в"], [4.02, "потайную"], [4.4, "дверь,"], [4.92, "и"], [5.0, "у"], [5.08, "тебя"], [5.34, "получится"], [5.84, "идеальное"], [6.5, "укрытие."], [7.14, "Как"], [7.3, "только"], [7.54, "она"], [7.74, "отходит,"], [8.32, "ты"], [8.42, "лезешь"], [8.68, "в"], [8.82, "шкаф,"], [9.32, "раздвигаешь"], [9.74, "вешалки"], [10.14, "с"], [10.26, "одеждой"], [10.66, "и"], [10.8, "вырезаешь"], [11.32, "стенку,"], [11.82, "чтобы"], [11.98, "сделать"], [12.3, "там"], [12.54, "тайную"], [12.88, "комнату."], [13.48, "Чтобы"], [13.7, "мама"], [13.96, "не"], [14.16, "заметила"], [14.44, "вход,"], [14.9, "ты"], [15.12, "ставишь"], [15.32, "вырезанный"], [15.74, "кусок"], [16.06, "на"], [16.22, "скрытые"], [16.62, "петли"], [16.96, "и"], [17.22, "задвигаешь"], [17.74, "его"], [17.92, "вещами."], [18.54, "Внутри"], [18.86, "темно"], [19.28, "и"], [19.56, "нечем"], [19.82, "дышать."], [20.3, "Ты"], [20.44, "крепишь"], [20.74, "на"], [20.88, "стены"], [21.08, "яркую"], [21.44, "подсветку"], [22.0, "и"], [22.2, "выводишь"], [22.54, "вентиляцию"], [23.08, "в"], [23.3, "общую"], [23.52, "шахту."], [24.04, "Следующая"], [24.46, "проблема —"], [25.26, "проверки."], [25.8, "Чтобы"], [26.0, "мама"], [26.24, "думала,"], [26.6, "что"], [26.74, "ты"], [26.92, "всё"], [27.06, "ещё"], [27.2, "зубришь,"], [27.74, "ты"], [27.9, "сажаешь"], [28.22, "за"], [28.4, "стол"], [28.54, "свой"], [28.76, "манекен"], [29.16, "и"], [29.44, "ставишь"], [29.68, "датчик"], [29.98, "движения"], [30.4, "у"], [30.56, "двери."], [31.08, "Обустраиваешь"], [31.6, "внутри"], [31.9, "базовый"], [32.34, "уют,"], [32.88, "садишься"], [33.34, "и"], [33.54, "спокойно"], [34.1, "играешь"], [34.42, "в"], [34.56, "Roblox"], [34.96, "прямо"], [35.2, "у"], [35.28, "неё"], [35.48, "под"], [35.72, "носом."], [36.1, "Поздравляю!"], [36.78, "Ты"], [36.96, "построил"], [37.46, "укрытие"], [37.9, "от"], [38.06, "уроков."], [38.46, "Подпишись!"]];
const KEY = new Set(['мама', 'уроки,', 'заднюю', 'стенку', 'шкафа', 'потайную', 'дверь,', 'идеальное', 'укрытие.', 'шкаф,', 'вешалки', 'вырезаешь', 'стенку,', 'тайную', 'комнату.', 'вход,', 'скрытые', 'петли', 'вещами.', 'темно', 'дышать.', 'подсветку', 'вентиляцию', 'шахту.', 'проверки.', 'зубришь,', 'манекен', 'датчик', 'движения', 'уют,', 'Roblox', 'носом.', 'укрытие', 'уроков.', 'Подпишись!']);

export class ClosetHUD extends HUDBase {
  constructor(renderer, W, H, end) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end, subY: 0.785 }); this.enableBlocky(); }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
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
  // мигающая рамка вокруг точек экрана (вход в стене)
  frame(pts, k, t) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = k * (0.6 + 0.4 * Math.sin(t * 14)); g.lineJoin = 'round'; g.setLineDash([26 * s, 16 * s]); g.lineDashOffset = -t * 120 * s;
    for (const [w, c] of [[16 * s, '#111'], [9 * s, '#ff3a3a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke(); } g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const Hd = (ch, up = 0.3) => this.headTop(ch, cam, up);
    const lab = (str, v, dx, dy, k, color = '#ffd21f', size = 54) => { const [x, y, z] = P(v); if (z > 1) return; this.callout(str, x, y, x + dx * s, y + dy * s, k, { size, color }); };
    // ---- хук: БАХ учебниками, «УРОКИ!», рывок в шкаф ----
    if (t > 0.08 && t < 0.62) { const [x, y] = P(c.stackTop); this.burst(x + 30 * s, y - 40 * s, 130 * s, seg(t, 0.08, 0.62), '#ffffff', 'БАХ!'); }
    if (t > 0.45 && t < 1.75 && c.mom.group.visible) { const [x, y] = Hd(c.mom, 0.3); this.text('УРОКИ!', x - 20 * s, y - 30 * s, 74 * s, '#ff4a3a', { scale: easeOutBack(seg(t, 0.45, 0.65), 2.2), rot: -0.08 }); }
    if (t > 0.35 && t < 1.9) { const [x, y] = Hd(c.hero, 0.05); this.sweat(x + 40 * s, y + 20 * s, t * 1.2, 1); }
    if (t > 2.15 && t < 4.75) { const out = 1 - seg(t, 4.55, 4.75); this.title('УБЕЖИЩЕ', this.H * 0.085, seg(t, 2.18, 2.45) * out, 150, '#ffd21f'); this.title('ОТ УРОКОВ', this.H * 0.085 + 135 * s, seg(t, 2.4, 2.7) * out, 104, '#ffffff'); }
    if (t > 3.55 && t < 4.75) lab('ПОТАЙНАЯ ДВЕРЬ', c.doorMid, 80, -250, seg(t, 3.6, 3.9));
    if (t > 5.8 && t < 6.82) { const out = 1 - seg(t, 6.65, 6.82); this.title('ИДЕАЛЬНОЕ', this.H * 0.085, seg(t, 5.84, 6.1) * out, 116, '#7ed957'); this.title('УКРЫТИЕ', this.H * 0.085 + 120 * s, seg(t, 6.5, 6.7) * out, 128, '#ffffff'); }
    if (t > 6.78 && t < 7.3) this.rewind(t, smooth(seg(t, 6.8, 6.9)) * (1 - seg(t, 7.18, 7.3)));
    // ---- шкаф, рез, дыра ----
    if (t > 7.7 && t < 8.4) { const [x, y] = Hd(c.hero, 0.05); this.text('ПОРА!', x + 130 * s, y - 10 * s, 60 * s, '#7ed957', { scale: easeOutBack(seg(t, 7.95, 8.15), 2), rot: 0.08 }); }
    if (t > 10.85 && t < 11.8) { const [x, y] = P(c.cutPt); this.burst(x - 130 * s, y - 120 * s, 100 * s, seg(t, 10.85, 11.8), '#ffd21f', 'ВЖЖЖ!'); }
    if (t > 11.9 && t < 12.45) { const [x, y] = P(V(-1.4, 0.15, -1.6)); this.burst(x, y - 60 * s, 110 * s, seg(t, 11.9, 12.45), '#ffffff', 'БУХ!'); }
    if (t > 12.6 && t < 13.4) { const [x, y] = Hd(c.hero, 0.05); this.text('ВАУ...', x + 120 * s, y - 20 * s, 58 * s, '#ffffff', { scale: easeOutBack(seg(t, 12.7, 12.9), 2), rot: 0.06 }); }
    if (t > 13.5 && t < 14.9) { const H = c.HOLE, x0 = c.wallX; const pts = [V(x0, H.y0, H.z0), V(x0, H.y1, H.z0), V(x0, H.y1, H.z1), V(x0, H.y0, H.z1)].map((v) => P(v)).map((q) => [q[0], q[1]]);
      this.frame(pts, seg(t, 13.5, 13.7) * (1 - seg(t, 14.75, 14.9)), t); lab('ВХОД ВИДНО!', V(x0, H.y1 - 0.1, (H.z0 + H.z1) / 2), 170, -190, seg(t, 13.75, 14.05), '#ff6a5a'); }
    if (t > 16.2 && t < 16.95) lab('СКРЫТЫЕ ПЕТЛИ', c.hingePos, -40, -300, seg(t, 16.25, 16.55));
    if (t > 17.95 && t < 18.5) { const [x, y] = P(V(0.05, 2.0, -1.6)); this.text('✔', x + 60 * s, y - 60 * s, 110 * s, '#7ed957', { scale: easeOutBack(seg(t, 18.05, 18.25), 2.4) }); }
    // ---- темно и душно → подсветка → вентиляция ----
    if (t > 18.7 && t < 20.35) { const [x, y] = Hd(c.hero, 0.05); const k = seg(t, 19.5, 19.75) * (1 - seg(t, 20.15, 20.35)); this.heat(x, y - 40 * s, t, k); if (k > 0) this.text('КХЕ!', x + 150 * s + Math.sin(t * 40) * 4 * s, y + 30 * s, 58 * s, '#ffffff', { scale: Math.max(0, Math.sin(t * 8)) ** 2, rot: 0.1 }); this.sweat(x - 20 * s, y + 40 * s, t * 1.3, -1); }
    if (t > 18.8 && t < 19.5) { const [x, y] = Hd(c.hero, 0.05); this.question(x, y, seg(t, 18.85, 19.5), 0.75); }
    if (t > 21.44 && t < 22.05) lab('ПОДСВЕТКА', c.ledPos, 140, 200, seg(t, 21.45, 21.7), '#ff7ad8');
    if (t > 22.55 && t < 23.35) lab('ВЕНТИЛЯЦИЯ', c.ductMid, 60, 240, seg(t, 22.6, 22.85), '#7ad8ff');
    if (t > 23.3 && t < 24.05) lab('ОБЩАЯ ШАХТА', V(-3.7, 2.9, -0.45), 180, -170, seg(t, 23.32, 23.55), '#ffffff');
    if (t > 22.9 && t < 24.05) { const pts = [V(-1.7, 2.38, -0.45), V(-3.15, 2.38, -0.45), V(-3.7, 2.38, -0.45), V(-3.7, 4.4, -0.45)].map((v) => P(v)).map((q) => [q[0], q[1]]); this.arrowDashed(pts, t * 1.6, seg(t, 22.9, 23.2) * (1 - seg(t, 23.85, 24.05)), '#7ad8ff'); }
    // ---- проверка ----
    if (t > 24.45 && t < 25.75) { const [x, y] = Hd(c.mom, 0.3); this.text('?!', x, y - 10 * s, 110 * s, '#ff4a3a', { scale: easeOutBack(seg(t, 24.5, 24.7), 2.4), rot: 0.1 }); }
    if (t > 25.2 && t < 25.8) this.stamp('ПРОВЕРКА!', seg(t, 25.25, 25.8), '#e8302a', 0.22, 120);
    if (t > 28.76 && t < 29.4) lab('МАНЕКЕН', c.mannHead, -160, -170, seg(t, 28.8, 29.05));
    if (t > 29.95 && t < 31.0) { lab('ДАТЧИК ДВИЖЕНИЯ', c.sensorPos, -200, 200, seg(t, 30.0, 30.3), '#7ed957'); const [x, y] = P(c.sensorPos); this.ringWaves(x, y, t, seg(t, 30.3, 30.5)); }
    // ---- уют, игра, под носом ----
    if (t > 33.6 && t < 34.95) { const [x, y] = Hd(c.hero, 0.1); this.notes(x + 60 * s, y, t, seg(t, 33.7, 33.9)); }
    if (t > 35.3 && t < 36.9 && c.mom.group.visible) { const [x, y] = Hd(c.mom, 0.25); this.hearts(x, y, t, seg(t, 35.3, 35.5)); }
    if (t > 35.2 && t < 36.6) { const [x, y] = Hd(c.hero, 0.05); this.text('ТСС!', x + 110 * s, y - 10 * s, 62 * s, '#ffffff', { scale: easeOutBack(seg(t, 35.25, 35.45), 2), rot: -0.08 }); }
    // ---- финал ----
    if (t > 36.1 && t < 37.45) this.title('ПОЗДРАВЛЯЮ!', this.H * 0.1, seg(t, 36.12, 36.4) * (1 - seg(t, 37.3, 37.45)), 110, '#ffd21f');
    if (t > 37.45) { this.title('УКРЫТИЕ', this.H * 0.08, seg(t, 37.47, 37.75), 150, '#ffd21f'); this.title('ОТ УРОКОВ', this.H * 0.08 + 135 * s, seg(t, 37.9, 38.2), 110, '#ffffff'); }
    if (t > 37.6 && t < 38.7) { const out = 1 - seg(t, 38.5, 38.7); const L = [['ПОТАЙНАЯ ДВЕРЬ', c.doorMid, -1, '#ffd21f'], ['ВЕНТИЛЯЦИЯ', V(-2.5, 2.38, -0.45), 1, '#7ad8ff'], ['МАНЕКЕН', c.mannHead, 1, '#ffffff'], ['ДАТЧИК', c.sensorPos, -1, '#7ed957']];
      L.forEach(([str, v, sd, col], i) => { const [x, y] = P(v); this.callout(str, x, y, x + sd * 110 * s, y - 150 * s, seg(t, 37.6 + i * 0.15, 37.95 + i * 0.15) * out, { size: 40, color: col }); }); }
    this.subtitles(t);
    this.end();
  }
}
