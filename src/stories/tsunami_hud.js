// Overlay for «Спасение от цунами»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, 'Если'], [0.34, 'приближается'], [0.88, 'огромное'], [1.24, 'цунами,'], [1.8, 'не'], [1.9, 'пытайтесь'], [2.28, 'от'], [2.42, 'него'], [2.6, 'убежать.'],
  [3.22, 'В'], [3.36, 'начале'], [3.58, 'ты'], [3.7, 'замечаешь,'], [4.2, 'что'], [4.36, 'уровень'], [4.68, 'воды'], [4.9, 'сильно'], [5.3, 'опустился.'],
  [6.04, 'И'], [6.12, 'пока'], [6.32, 'другие'], [6.58, 'люди'], [6.84, 'радостно'], [7.32, 'пошли'], [7.6, 'собирать'], [7.94, 'рыбу'], [8.16, 'голыми'], [8.48, 'руками,'], [8.92, 'ты'], [9.12, 'действуешь'], [9.66, 'умнее.'],
  [10.38, 'Шаг'], [10.5, 'первый.'], [10.94, 'Покинь'], [11.18, 'пляж,'], [11.52, 'пока'], [11.62, 'волна'], [11.88, 'не'], [12.04, 'начала'], [12.24, 'наступать.'],
  [12.84, 'Не'], [12.92, 'пытайся'], [13.4, 'просто'], [13.62, 'бежать'], [13.94, 'вперёд.'], [14.36, 'Так'], [14.46, 'у'], [14.56, 'тебя'], [14.74, 'мало'], [15.0, 'шансов'], [15.42, 'убежать'], [15.76, 'от'], [15.94, 'огромной'], [16.32, 'волны,'], [16.84, 'которая'], [17.0, 'необратимо'], [17.64, 'тебя'], [17.92, 'накроет.'],
  [18.46, 'Шаг'], [18.7, 'второй.'], [19.14, 'Тебе'], [19.3, 'нужно'], [19.54, 'осмотреться'], [20.1, 'и'], [20.18, 'найти'], [20.42, 'высокое'], [20.98, 'здание,'], [21.36, 'например,'], [21.82, 'парковку'], [22.32, 'или'], [22.5, 'многоэтажку.'],
  [23.3, 'Шаг'], [23.52, 'третий.'], [24.06, 'Заберись'], [24.34, 'на'], [24.54, 'самый'], [24.72, 'высокий'], [25.12, 'этаж'], [25.38, 'и'], [25.54, 'жди'], [25.86, 'наступления'], [26.42, 'волны.'],
  [26.84, 'Когда'], [27.04, 'цунами'], [27.44, 'наконец'], [27.78, 'наступит,'], [28.26, 'ты'], [28.38, 'будешь'], [28.6, 'в'], [28.76, 'безопасности.'],
  [29.4, 'Ты'], [29.64, 'наблюдаешь,'], [30.14, 'как'], [30.38, 'огромная'], [30.84, 'волна'], [31.12, 'накрывает'], [31.5, 'припаркованные'], [32.04, 'автомобили'], [32.52, 'и'], [32.72, 'небольшие'], [33.18, 'здания.'],
  [33.64, 'Но'], [33.78, 'до'], [33.94, 'тебя'], [34.08, 'она'], [34.22, 'не'], [34.4, 'достаёт,'], [34.88, 'а'], [34.96, 'прочность'], [35.32, 'твоего'], [35.56, 'здания'], [35.86, 'спокойно'], [36.28, 'выдерживает'], [36.78, 'напор'], [37.2, 'волны.'],
  [37.66, 'Остаётся'], [38.02, 'лишь'], [38.26, 'дождаться'], [38.64, 'окончания'], [39.1, 'потопа.'],
  [39.68, 'И'], [39.84, 'поздравляю,'], [40.32, 'вы'], [40.46, 'спаслись'], [40.84, 'от'], [41.08, 'огромного'], [41.4, 'цунами!']];
const KEY = new Set(['огромное', 'цунами,', 'убежать.', 'уровень', 'воды', 'опустился.', 'рыбу', 'голыми', 'руками,', 'умнее.', 'Шаг', 'первый.', 'второй.', 'третий.', 'Покинь', 'пляж,', 'волна',
  'бежать', 'вперёд.', 'мало', 'шансов', 'огромной', 'волны,', 'необратимо', 'накроет.', 'осмотреться', 'высокое', 'здание,', 'парковку', 'многоэтажку.', 'Заберись', 'самый', 'высокий', 'этаж', 'жди',
  'цунами', 'наступит,', 'безопасности.', 'огромная', 'накрывает', 'автомобили', 'небольшие', 'здания.', 'не', 'достаёт,', 'прочность', 'выдерживает', 'напор', 'потопа.', 'поздравляю,', 'спаслись', 'цунами!']);

export class TsunamiHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 42.6, subY: 0.785 }); }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  // big "STEP N" badge with the action under it
  step(n, label, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const x = 46 * s, y = 150 * s;
    g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(-0.04);
    g.font = `800 ${70 * s}px Mont`; const w1 = g.measureText('ШАГ').width + 150 * s;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(6 * s, -50 * s, w1, 110 * s, 28 * s); g.fill();
    g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.beginPath(); g.roundRect(0, -58 * s, w1, 110 * s, 28 * s); g.fill(); g.stroke();
    g.fillStyle = '#111'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('ШАГ', 26 * s, 0);
    g.fillStyle = '#e8302a'; g.beginPath(); g.arc(w1 - 58 * s, -3 * s, 42 * s, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 ${66 * s}px Mont`; g.fillText(String(n), w1 - 58 * s, 2 * s);
    g.restore();
    if (label) { const k2 = easeOutBack(clamp((k - 0.15) * 3), 2); this.text(label, x + 4 * s, y + 104 * s, 50 * s, '#ffffff', { align: 'left', scale: k2, rot: -0.03 }); } }
  cross(x, y, k, r = 50) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineCap = 'round'; for (const [w, c] of [[30, '#111'], [18, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  check(x, y, k, r = 60) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(6, 8, r, 0, 7); g.fill(); g.fillStyle = '#7ed957'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.lineCap = 'round'; g.lineJoin = 'round'; for (const [w, c] of [[22, '#111'], [12, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.45, -r * 0.35); g.stroke(); } g.restore(); }
  bigArrow(x, y, k, dir = 1, col = '#ff4a3a', t = 0, size = 1) { if (k <= 0) return; const g = this.g, s = this.s * size; const sc = easeOutBack(clamp(k * 3), 2); const bob = Math.sin(t * 9) * 10 * s; g.save(); g.translate(x, y + bob * dir); g.scale(sc * s, sc * s * dir); g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-26, -70); g.lineTo(26, -70); g.lineTo(26, 0); g.lineTo(56, 0); g.lineTo(0, 62); g.lineTo(-56, 0); g.lineTo(-26, 0); g.closePath(); g.fillStyle = 'rgba(0,0,0,0.3)'; g.save(); g.translate(6, 8); g.fill(); g.restore(); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 9; g.fill(); g.stroke(); g.restore(); }
  // horizontal fat arrow pointing dir (-1 = left)
  sideArrow(x, y, k, dir = -1, col = '#4ac8ff', t = 0, size = 1) { if (k <= 0) return; const g = this.g, s = this.s * size; const sc = easeOutBack(clamp(k * 3), 2); const bob = Math.sin(t * 10) * 12 * s; g.save(); g.translate(x + bob * dir, y); g.scale(sc * s * dir, sc * s); g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-70, -24); g.lineTo(0, -24); g.lineTo(0, -54); g.lineTo(62, 0); g.lineTo(0, 54); g.lineTo(0, 24); g.lineTo(-70, 24); g.closePath(); g.fillStyle = 'rgba(0,0,0,0.3)'; g.save(); g.translate(6, 8); g.fill(); g.restore(); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 9; g.fill(); g.stroke(); g.restore(); }
  confetti(t, k) { if (k <= 0) return; const g = this.g, s = this.s; const cols = ['#ffd21f', '#ff4a3a', '#4ac8ff', '#7ed957', '#ff7ad8']; for (let i = 0; i < 46; i++) { const u = (k * 0.6 + hash(i)) % 1; const x = this.W * hash(i * 3) + Math.sin(t * 3 + i) * 30 * s; const y = this.H * (u * 0.8 - 0.05); g.save(); g.globalAlpha = clamp(k * 4) * (1 - smooth(seg(u, 0.75, 1))); g.translate(x, y); g.rotate(t * 4 + i); g.fillStyle = cols[i % 5]; g.fillRect(-10 * s, -5 * s, 20 * s, 10 * s * Math.abs(Math.sin(t * 6 + i))); g.restore(); } }
  laugh(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 2; i++) { const u = ((t * 1.6 + i * 0.5) % 1); const sc = easeOutBack(clamp(u * 4), 2) * k; this.text('ХА', x + (i ? 60 : -50) * s + Math.sin(t * 9 + i) * 8 * s, y - (u * 80 + i * 30) * s, 56 * s, i ? '#ffd21f' : '#ffffff', { scale: sc, rot: (i ? 0.2 : -0.2), alpha: 1 - smooth(seg(u, 0.7, 1)) }); } }
  bulb(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.4); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.lineCap = 'round'; for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.42; const l = 22 + 8 * Math.sin(t * 12 + i); for (const [w, c] of [[14, '#111'], [7, '#ffd21f']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(Math.cos(a) * 66, Math.sin(a) * 66 - 10); g.lineTo(Math.cos(a) * (66 + l), Math.sin(a) * (66 + l) - 10); g.stroke(); } }
    g.fillStyle = '#fff36a'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.arc(0, -10, 46, Math.PI * 0.8, Math.PI * 2.2); g.lineTo(18, 42); g.lineTo(-18, 42); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#9aa4ae'; g.beginPath(); g.roundRect(-20, 42, 40, 26, 6); g.fill(); g.stroke(); g.strokeStyle = '#111'; g.lineWidth = 4; for (const yy of [50, 59]) { g.beginPath(); g.moveTo(-20, yy); g.lineTo(20, yy); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(-16, -26, 9, 15, -0.5, 0, 7); g.fill(); g.restore(); }
  // speed bar: label + bar filling to frac
  speedBar(x, y, w, label, val, frac, col, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.roundRect(0, 0, w, 96 * s, 22 * s); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.stroke();
    g.font = `800 ${40 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(label, 20 * s, 30 * s); g.textAlign = 'right'; g.fillStyle = col; g.fillText(val, w - 20 * s, 30 * s);
    g.fillStyle = 'rgba(255,255,255,0.2)'; g.beginPath(); g.roundRect(20 * s, 58 * s, w - 40 * s, 24 * s, 12 * s); g.fill(); g.fillStyle = col; g.beginPath(); g.roundRect(20 * s, 58 * s, (w - 40 * s) * clamp(frac * smooth(clamp(k * 1.4))), 24 * s, 12 * s); g.fill(); g.restore(); }
  ruler(x, y0, y1, k, label, col = '#7ed957') { if (k <= 0) return; const g = this.g, s = this.s; const yy = lerp(y0, y1, smooth(clamp(k * 1.5))); g.save(); g.lineCap = 'round'; for (const [w, c] of [[14 * s, '#111'], [7 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, yy); g.moveTo(x - 22 * s, y0); g.lineTo(x + 22 * s, y0); g.moveTo(x - 22 * s, yy); g.lineTo(x + 22 * s, yy); g.stroke(); } g.restore();
    if (k > 0.5 && label) this.text(label, x + 36 * s, (y0 + yy) / 2, 52 * s, col, { align: 'left', scale: easeOutBack(seg(k, 0.5, 0.8), 2) }); }
  clock(x, y, r, t, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(6, 8, r, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke();
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.lineWidth = 6; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78); g.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9); g.stroke(); }
    g.lineCap = 'round'; const a1 = t * 10, a2 = t * 0.9; g.strokeStyle = '#e8302a'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a1) * r * 0.72, -Math.cos(a1) * r * 0.72); g.stroke(); g.strokeStyle = '#111'; g.lineWidth = 11; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a2) * r * 0.5, -Math.cos(a2) * r * 0.5); g.stroke();
    g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, 10, 0, 7); g.fill(); g.restore(); }
  shield(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.4) * (1 + 0.04 * Math.sin(t * 8)); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.beginPath(); g.moveTo(0, -70); g.quadraticCurveTo(40, -55, 62, -58); g.quadraticCurveTo(66, 30, 0, 74); g.quadraticCurveTo(-66, 30, -62, -58); g.quadraticCurveTo(-40, -55, 0, -70); g.closePath();
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.save(); g.translate(6, 8); g.fill(); g.restore(); g.fillStyle = '#4ac8ff'; g.strokeStyle = '#111'; g.lineWidth = 9; g.fill(); g.stroke();
    g.lineCap = 'round'; g.lineJoin = 'round'; for (const [w, c] of [[20, '#111'], [11, '#fff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-26, 2); g.lineTo(-6, 24); g.lineTo(28, -18); g.stroke(); } g.restore(); }
  fishIcon(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2); g.save(); g.translate(x, y); g.rotate(Math.sin(t * 10) * 0.2); g.scale(sc * s, sc * s); g.fillStyle = '#ff9a1f'; g.strokeStyle = '#111'; g.lineWidth = 7;
    g.beginPath(); g.ellipse(0, 0, 50, 28, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-44, 0); g.lineTo(-80, -26); g.lineTo(-80, 26); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(26, -6, 7, 0, 7); g.fill(); g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const Hd = (ch, up = 0.3) => this.headTop(ch, cam, up); const ts = c.ts;
    // ---- hook ----
    if (t < 2.62) { this.title('ОГРОМНОЕ', this.H * 0.11, seg(t, 0.85, 1.05), 96, '#ffffff'); this.title('ЦУНАМИ!', this.H * 0.11 + 118 * s, seg(t, 1.2, 1.45), 150, '#4ac8ff');
      if (t > 1.85) { this.text('НЕ УБЕГАЙ!', this.W / 2, this.H * 0.52, 92 * s, '#ff4a3a', { scale: easeOutBack(seg(t, 1.85, 2.1), 2.5), rot: -0.06 + Math.sin(t * 30) * 0.02 }); }
      if (t > 0.1 && t < 0.9) { const [x, y] = Hd(c.hero, 0.25); this.exclaim(x + 120 * s, y - 20 * s, seg(t, 0.1, 0.3), 0.9); } }
    if (t > 2.62 && t < 3.22) this.stamp('НЕ УБЕЖИШЬ!', seg(t, 2.62, 3.22) < 0.4 ? 1 : 1, '#e8302a', 0.36, 110, -0.12);
    if (t > 2.85 && t < 3.22) this.rewind(t, 1);
    // ---- the water goes away ----
    if (t > 3.7 && t < 4.3) { const [x, y] = Hd(c.hero, 0.25); this.question(x + 20 * s, y, seg(t, 3.7, 4.0), 0.9); }
    if (t > 4.36 && t < 5.35) { const xs = 12.0; const y0 = -0.5, y1 = c.Wv.S0; const [ax, ay] = P(V(xs, y0, 1.4)), [bx, by] = P(V(xs, y1, 1.4)); this.ruler(ax + 40 * s, ay, by, seg(t, 4.36, 5.6), '', '#ffd21f'); this.bigArrow(ax + 40 * s, ay - 120 * s, seg(t, 4.5, 4.7), 1, '#ffd21f', t);
      this.callout('УРОВЕНЬ ВОДЫ', ax - 40 * s, ay, this.W * 0.42, this.H * 0.16, seg(t, 4.36, 4.65), { size: 56, color: '#4ac8ff' }); }
    if (t > 5.3 && t < 6.3) this.stamp('ВОДА УШЛА!', seg(t, 5.3, 6.3), '#1f8ae8', 0.14, 104, -0.08);
    // ---- people collect fish ----
    if (t > 6.58 && t < 7.5) { const [x, y] = Hd(c.t1, 0.2), [x2, y2] = Hd(c.t2, 0.2); this.callout('ЛЮДИ', (x + x2) / 2, Math.min(y, y2), (x + x2) / 2, Math.min(y, y2) - 200 * s, seg(t, 6.58, 6.85), { size: 60 }); }
    if (t > 7.94 && t < 8.9) { const [x, y] = Hd(c.t2, 0.2); this.callout('РЫБА!', x + 60 * s, y + 120 * s, x + 200 * s, y - 160 * s, seg(t, 7.94, 8.2), { size: 64, color: '#ff9a1f', textCol: '#ffffff' }); }
    if (t > 8.16 && t < 8.9) { const [x, y] = Hd(c.t1, 0.25); this.laugh(x, y, t, 1); }
    if (t > 8.92 && t < 10.3) { const [x, y] = Hd(c.hero, 0.45); this.bulb(x + 10 * s, y - 40 * s, seg(t, 9.1, 9.35), t); if (t > 9.66) this.text('УМНЕЕ!', x + 10 * s, y - 200 * s, 84 * s, '#ffd21f', { scale: easeOutBack(seg(t, 9.66, 9.9), 2.5), rot: -0.08 }); }
    // ---- step 1 ----
    if (t > 10.38 && t < 12.84) { this.step(1, 'ПОКИНЬ ПЛЯЖ', seg(t, 10.38, 10.8), t); }
    if (t > 11.0 && t < 12.8) { const [x, y] = Hd(c.hero, 0.1); this.sideArrow(x - 170 * s, y + 140 * s, seg(t, 11.0, 11.2), -1, '#7ed957', t, 0.9); }
    if (t > 11.62 && t < 12.8) this.tag('ВОЛНА СКОРО!', seg(t, 11.62, 11.9), '#ffffff', '#e8302a', 560);
    // ---- what if (grayscale) ----
    if (t > 12.84 && t < 18.46) { const k = seg(t, 12.84, 13.1); this.cross(78 * s, 120 * s, k, 34); this.text('ТАК НЕ НАДО', 132 * s, 122 * s, 64 * s, '#ff4a3a', { align: 'left', scale: easeOutBack(clamp(k * 3), 2), alpha: 0.6 + 0.4 * Math.abs(Math.sin(t * 4)) }); }
    if (t > 14.6 && t < 16.75) { const k = seg(t, 14.6, 14.85) * (1 - seg(t, 16.55, 16.75)); this.speedBar(this.W * 0.08, this.H * 0.17, this.W * 0.84, 'ТЫ', '15 КМ/Ч', 0.2, '#7ed957', k); this.speedBar(this.W * 0.08, this.H * 0.17 + 120 * s, this.W * 0.84, 'ЦУНАМИ', '50+ КМ/Ч', 0.95, '#ff4a3a', seg(t, 15.94, 16.2) * (1 - seg(t, 16.55, 16.75))); }
    if (t > 14.5 && t < 16.75) { const [x, y] = Hd(c.hero, 0.3); this.callout('ТЫ', x, y, x, y - 160 * s, seg(t, 14.5, 14.75), { size: 52 }); }
    if (t > 16.85 && t < 17.92) { const [x, y] = Hd(c.hero, 0.25); this.exclaim(x, y, seg(t, 16.85, 17.05), 0.9); }
    if (t > 17.92 && t < 18.46) this.stamp('НАКРОЕТ!', 1, '#e8302a', 0.36, 120, -0.12);
    // ---- step 2 ----
    if (t > 18.46 && t < 23.3) this.step(2, 'НАЙДИ ВЫСОКОЕ ЗДАНИЕ', seg(t, 18.46, 18.9), t);
    if (t > 18.6 && t < 19.5) { const [x, y] = Hd(c.hero, 0.2); this.sweat(x, y, (t * 0.9) % 1, 1); }
    if (t > 19.6 && t < 20.9) { const [x, y] = Hd(c.hero, 0.3); this.question(x - 120 * s, y, seg(t, 19.6, 19.9), 0.8); this.question(x + 120 * s, y - 30 * s, seg(t, 20.0, 20.3), 0.7); }
    if (t > 21.82 && t < 22.45) { const v = c.gw(-1.5, 6.5, 3.0); const [x, y] = P(v); this.callout('ПАРКОВКА', x, y, x + 140 * s, y - 260 * s, seg(t, 21.82, 22.05), { size: 70 }); }
    if (t > 22.5 && t < 23.25) { const v = c.tower.position.clone().add(V(0, 17, 3.5)); const [x, y] = P(v); this.callout('МНОГОЭТАЖКА', x, y, x + 120 * s, y - 220 * s, seg(t, 22.5, 22.72), { size: 64 }); }
    // ---- step 3: climb ----
    if (t > 23.3 && t < 26.8) this.step(3, 'ЗАБЕРИСЬ НАВЕРХ', seg(t, 23.3, 23.7), t);
    if (t > 23.0 && t < 25.7) { const fl = t < 23.0 + 0.72 * 0.9 ? 'ЭТАЖ 1' : t < 23.0 + 0.72 * 1.9 ? 'ЭТАЖ 2' : t < 23.0 + 0.72 * 2.9 ? 'ЭТАЖ 3' : 'КРЫША!'; const kk = t > 25.12 ? seg(t, 25.12, 25.3) : 1;
      const [x, y] = Hd(c.hero, 0.3); this.text(fl, x, y - 40 * s, (fl === 'КРЫША!' ? 80 : 64) * s, fl === 'КРЫША!' ? '#7ed957' : '#ffffff', { scale: easeOutBack(kk, 2) }); }
    if (t > 25.54 && t < 26.8) { const [x, y] = Hd(c.hero, 0.3); this.callout('ЖДИ', x, y, x - 200 * s, y - 120 * s, seg(t, 25.54, 25.8), { size: 70 }); }
    // ---- the tsunami arrives ----
    if (t > 27.0 && t < 28.7 && c.Wv.active) { const [x, y] = P(V(c.Wv.xf + 1.5, c.Wv.FL + c.Wv.C + 0.5, -2)); this.callout('ЦУНАМИ!', x, y, x - 120 * s, y - 220 * s, seg(t, 27.0, 27.3), { size: 76, color: '#4ac8ff' }); }
    if (t > 28.76 && t < 29.45) { this.check(this.W * 0.2, this.H * 0.18, seg(t, 28.76, 29.0)); this.text('В БЕЗОПАСНОСТИ', this.W * 0.58, this.H * 0.18, 64 * s, '#7ed957', { scale: easeOutBack(seg(t, 28.76, 29.0), 2) }); }
    if (t > 29.7 && t < 30.4) { const [x, y] = P(V(7.0, 3.6, -2.4)); this.burst(x, y, 150 * s, seg(t, 29.7, 30.4), '#ffffff', 'ШЛЁП!'); }
    if (t > 31.12 && t < 31.75) { const [x, y] = P(V(4.2, 2.2, -1.4)); this.burst(x, y, 150 * s, seg(t, 31.12, 31.75), '#ffd21f', 'БУХ!'); }
    if (t > 32.04 && t < 32.75) { const v = c.cars[0].group.position.clone().add(V(0, 1.2, 0)); const [x, y] = P(v); this.callout('АВТОМОБИЛИ', x, y, this.W * 0.5, this.H * 0.17, seg(t, 32.04, 32.3), { size: 60 }); }
    if (t > 32.72 && t < 33.6) { const [x, y] = P(V(-3.5, 3.8, -4.0)); this.callout('ДОМА', x, y, x + 60 * s, this.H * 0.17, seg(t, 33.0, 33.25), { size: 64 }); }
    // ---- the garage holds ----
    if (t > 33.9 && t < 35.0) { const yW = c.Wv.FL + 0.3; const [x0, y0] = P(c.gw(4.6, yW, 3.0)), [x1, y1] = P(c.gw(4.6, c.roofY, 3.0)); this.ruler(x0 + 30 * s, y0, y1, seg(t, 34.0, 34.5), 'НЕ ДОСТАЁТ!', '#7ed957'); }
    if (t > 34.96 && t < 36.2) { const [x, y] = P(c.gw(0.4, 3.4, 2.75)); this.callout('ПРОЧНОСТЬ', x, y, x + 160 * s, y - 360 * s, seg(t, 34.96, 35.2), { size: 70 }); if (t > 35.3) { const [x2, y2] = P(c.gw(3.75, 2.0, 2.75)); this.callout('БЕТОН + АРМАТУРА', x2, y2, this.W * 0.5, this.H * 0.66, seg(t, 35.3, 35.55), { size: 48, color: '#ff9a4a' }); } }
    if (t > 36.28 && t < 37.6) { const k = seg(t, 36.28, 36.5); for (let i = 0; i < 3; i++) { const [x, y] = P(c.gw(5.3, 1.0 + i * 1.3, 3.0)); this.sideArrow(x + 120 * s, y, k, -1, '#4ac8ff', t + i, 0.75); } const [sx, sy] = P(c.gw(-1.5, 4.3, 3.0)); this.shield(sx, sy, seg(t, 36.6, 36.85), t); if (t > 36.78) this.callout('НАПОР ВОЛНЫ', sx + 60 * s, sy + 260 * s, this.W * 0.62, this.H * 0.68, seg(t, 36.78, 37.0), { size: 54, color: '#4ac8ff' }); }
    // ---- wait it out ----
    if (t > 37.66 && t < 39.7) { this.clock(this.W * 0.8, this.H * 0.16, 70, t * 1.6, seg(t, 37.66, 37.9) * (1 - seg(t, 39.5, 39.7))); if (t > 38.2) { const [x, y] = Hd(c.hero, 0.2); this.zzz(x + 60 * s, y, t, seg(t, 38.2, 38.4) * (1 - seg(t, 39.4, 39.6))); } }
    if (t > 38.6 && t < 39.7) { this.tag('ВОДА УХОДИТ', seg(t, 38.6, 38.9) * (1 - seg(t, 39.5, 39.7)), '#ffffff', '#1f8ae8', 1050); }
    // ---- congrats ----
    if (t > 39.84) this.confetti(t, seg(t, 39.84, 44));
    if (t > 40.0) { this.g.save(); this.g.translate(36 * s, this.H * 0.07); this.checklist(['ПОКИНЬ ПЛЯЖ', 'НАЙДИ ЗДАНИЕ', 'ЗАБЕРИСЬ НАВЕРХ'], [40.0, 40.3, 40.6], t, 0, 0, 470); this.g.restore(); }
    if (t > 40.46) this.stamp('СПАСЁН!', seg(t, 40.46, 44), '#3aa84a', 0.25, 128, -0.1);
    this.subtitles(t);
    this.end();
  }
  tag(str, k, col = '#ffffff', bg = '#e8302a', y = 300) {
    if (k <= 0) return; const g = this.g, s = this.s, S = 52 * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const x = 44 * s; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x + w / 2, y * s); g.rotate(-0.05); g.scale(sc, sc); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  checklist(items, ts, t, x, y, w = 330) { const s = this.s; items.forEach((it, i) => { if (t < ts[i]) return; const k = seg(t, ts[i], ts[i] + 0.3); const yy = y + i * 78 * s; const sc = easeOutBack(clamp(k * 2), 2); const g = this.g; g.save(); g.translate(x, yy); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(4 * s, 6 * s, w * s, 64 * s, 18 * s); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(0, 0, w * s, 64 * s, 18 * s); g.fill(); g.stroke();
    g.fillStyle = '#7ed957'; g.beginPath(); g.arc(34 * s, 32 * s, 20 * s, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(24 * s, 32 * s); g.lineTo(32 * s, 41 * s); g.lineTo(46 * s, 22 * s); g.stroke();
    g.fillStyle = '#111'; g.font = `800 ${36 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(it, 68 * s, 34 * s); g.restore(); }); }
  rewind(t, k) { if (k <= 0) return; const g = this.g, s = this.s; const x = 90 * s, y = 150 * s; g.save(); g.globalAlpha = k;
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; for (const dx of [0, 50]) { g.beginPath(); g.moveTo(x + dx * s, y); g.lineTo(x + (dx + 50) * s, y - 34 * s); g.lineTo(x + (dx + 50) * s, y + 34 * s); g.closePath(); g.fill(); g.stroke(); } g.restore();
    this.text('ПЕРЕМОТКА', x + 125 * s, y, 58 * s, '#ffffff', { align: 'left', alpha: k * (Math.sin(t * 12) > -0.3 ? 1 : 0.5) }); }
  zzz(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 0.7 + i / 3) % 1; this.text('Z', x + (u * 60 + i * 10) * s, y - u * 120 * s, (36 + i * 10) * s, '#ffffff', { alpha: k * Math.sin(u * Math.PI), rot: -0.2 }); } }
}
