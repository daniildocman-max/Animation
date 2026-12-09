// Overlay for «Спасение от торнадо»: word-by-word subtitles, plaques, steps, stamps, speed bars, depth meter, phone UI («ДОКМАН»), clock, notification.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.28, "вы"], [0.48, "увидели"], [0.8, "огромный"], [1.3, "неподвижный"], [1.76, "торнадо,"], [2.32, "сразу"], [2.54, "бегите."], [3.06, "Сначала"], [3.36, "вы"], [3.56, "заметите,"], [3.9, "как"], [4.14, "небо"], [4.44, "резко"], [4.72, "стало"], [4.92, "тёмным,"], [5.42, "а"], [5.56, "сильный"], [5.84, "ветер"], [6.14, "начнёт"], [6.4, "поднимать"], [6.82, "пыль"], [7.08, "и"], [7.22, "небольшой"], [7.6, "мусор."],
  [7.98, "Но"], [8.16, "самое"], [8.48, "страшное,"], [8.94, "если"], [9.14, "вы"], [9.34, "заметите"], [9.66, "торнадо,"], [10.36, "которое"], [10.54, "будет"], [10.82, "выглядеть"], [11.2, "статичным."], [11.9, "Ведь"], [12.04, "это"], [12.26, "означает,"], [12.68, "что"], [12.78, "оно"], [13.02, "движется"], [13.48, "прямо"], [13.74, "на"], [13.94, "вас."],
  [14.22, "Шаг"], [14.38, "первый."], [14.8, "Осмотритесь"], [15.34, "и"], [15.48, "найдите"], [15.82, "подходящее"], [16.34, "укрытие."], [16.84, "Лучше"], [17.14, "всего"], [17.34, "подойдёт"], [17.7, "подземное"], [18.12, "метро"], [18.46, "или"], [18.66, "парковка."],
  [19.3, "Пытаться"], [19.6, "убежать"], [19.92, "от"], [20.02, "торнадо"], [20.48, "глупая"], [20.88, "идея,"], [21.28, "ведь"], [21.4, "он"], [21.56, "движется"], [21.96, "намного"], [22.32, "быстрее"], [22.76, "любого"], [23.26, "человека."],
  [23.78, "Шаг"], [24.06, "второй."], [24.4, "Спуститесь"], [24.82, "как"], [25.0, "можно"], [25.34, "глубже"], [25.8, "и"], [26.0, "займите"], [26.3, "место,"], [26.82, "которое"], [26.88, "находится"], [27.3, "максимально"], [27.98, "далеко"], [28.26, "от"], [28.36, "входов."],
  [28.72, "Шаг"], [29.02, "третий."], [29.44, "Займите"], [29.7, "удобную"], [30.08, "позу,"], [30.52, "достаньте"], [30.86, "телефон"], [31.14, "и"], [31.34, "подпишитесь"], [31.8, "на"], [31.96, "мой"], [32.06, "канал."],
  [32.48, "И"], [32.58, "пока"], [32.72, "сверху"], [33.16, "будет"], [33.3, "бушевать"], [33.7, "торнадо,"], [34.3, "который"], [34.4, "вырывает"], [34.8, "деревья"], [35.24, "и"], [35.38, "уносит"], [35.72, "небольшие"], [36.14, "сооружения,"], [36.82, "вы"], [36.92, "снизу"], [37.32, "будете"], [37.54, "в"], [37.8, "полной"], [38.0, "безопасности."],
  [38.84, "Когда"], [39.02, "пройдёт"], [39.32, "20"], [39.62, "минут"], [39.92, "и"], [40.1, "на"], [40.16, "телефон"], [40.48, "придёт"], [40.8, "уведомление"], [41.38, "об"], [41.58, "окончании"], [42.0, "стихии,"], [42.76, "можно"], [42.9, "медленно"], [43.38, "выбираться"], [43.82, "наружу."], [44.32, "Поздравляю,"], [44.9, "вы"], [45.08, "пережили"], [45.44, "торнадо."]];
const KEY = new Set(['огромный', 'неподвижный', 'торнадо,', 'бегите.', 'небо', 'тёмным,', 'ветер', 'пыль', 'мусор.', 'страшное,', 'статичным.', 'прямо', 'вас.', 'первый.', 'Осмотритесь', 'укрытие.', 'подземное', 'метро', 'парковка.',
  'глупая', 'идея,', 'быстрее', 'второй.', 'Спуститесь', 'глубже', 'далеко', 'входов.', 'третий.', 'удобную', 'позу,', 'телефон', 'подпишитесь', 'канал.', 'сверху', 'бушевать', 'деревья', 'сооружения,', 'снизу', 'безопасности.', '20', 'минут', 'уведомление', 'медленно', 'наружу.', 'пережили', 'торнадо.']);

export class TornadoHUD extends HUDBase {
  constructor(renderer, W, H, comic = false) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 46.6, subY: 0.79 }); this.comic = comic;
    if (comic) { // comic lettering: every HUD font becomes italic
      const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'font');
      Object.defineProperty(this.g, 'font', { get() { return d.get.call(this); }, set(v) { d.set.call(this, v.startsWith('italic') ? v : 'italic ' + v); } }); } }
  // comic: subtitle word in a white caption box with ink border
  comicWord(str, x, y, S, col, sc) { const g = this.g, s = this.s; g.save(); g.translate(x, y); g.rotate(-0.025); g.scale(sc, sc); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.7, h = S * 1.35;
    g.fillStyle = '#111'; g.fillRect(-w / 2 + 8 * s, -h / 2 + 8 * s, w, h); g.fillStyle = col === '#ffffff' ? '#ffffff' : '#ffe14a'; g.fillRect(-w / 2, -h / 2, w, h); g.lineWidth = 6 * s; g.strokeStyle = '#111'; g.strokeRect(-w / 2, -h / 2, w, h);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore(); }
  // comic sound-effect burst
  sfxWord(str, x, y, k, col = '#ffe14a', bg = '#e8302a', size = 100, rot = -0.12) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.6); g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc);
    g.font = `800 ${size * s}px Mont`; const w = g.measureText(str).width * 0.62 + 90 * s, hh = size * 1.05 * s; g.beginPath(); for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = i % 2 ? 0.72 : 1.0; g.lineTo(Math.cos(a) * w * r, Math.sin(a) * hh * r); } g.closePath();
    g.fillStyle = bg; g.fill(); g.lineWidth = 8 * s; g.strokeStyle = '#111'; g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 18 * s; g.strokeText(str, 0, 6 * s); g.fillStyle = col; g.fillText(str, 0, 6 * s); g.restore(); }
  comicFrame() { const g = this.g, s = this.s, W = this.W, H = this.H, m = 26 * s; g.save(); g.fillStyle = '#f7f1e3'; g.fillRect(0, 0, W, m); g.fillRect(0, H - m, W, m); g.fillRect(0, 0, m, H); g.fillRect(W - m, 0, m, H); g.lineWidth = 9 * s; g.strokeStyle = '#111'; g.strokeRect(m, m, W - 2 * m, H - 2 * m); g.restore(); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    if (t > 31.15 && t < 32.75) return; // phone UI covers the subtitle zone
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,!]+$/, '');
    if (this.comic) { this.comicWord(disp.toUpperCase(), this.W / 2, this.H * this.subY, S * 0.85, this.KEY.has(w) ? '#ffd21f' : '#ffffff', sc); return; }
    this.text(disp, this.W / 2, this.H * this.subY, S, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  // big step badge «ШАГ N» (top-left), pops in big at the centre first
  step(n, label, t, t0, t1) {
    if (t < t0 || t > t1) return; const g = this.g, s = this.s; const intro = seg(t, t0, t0 + 0.9); const out = 1 - seg(t, t1 - 0.2, t1);
    const big = 1 - smooth(seg(intro, 0.55, 1)); const x = lerp(260 * s, this.W / 2, big), y = lerp(this.H * 0.065, this.H * 0.17, big); const sc = lerp(1, 1.8, big) * easeOutBack(clamp(intro * 4), 2.2) * out;
    if (sc <= 0) return; g.save(); g.translate(x, y); g.rotate(-0.04); g.scale(sc, sc); const S = 52 * s; g.font = `800 ${S}px Mont`; const str = 'ШАГ ' + n; const w = g.measureText(str).width + S * 1.0;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -S * 0.72 + 8 * s, w, S * 1.44, S * 0.4); g.fill();
    g.fillStyle = '#e8302a'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.72, w, S * 1.44, S * 0.4); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore();
    if (label) { const lk = seg(t, t0 + 0.25, t0 + 0.6) * out; if (lk > 0) this.text(label, x + (big > 0.01 ? 0 : 0), y + 78 * s * sc, 40 * s, '#ffd21f', { scale: easeOutBack(clamp(lk * 2), 2) * lerp(1, 1.5, big) }); }
  }
  cross(x, y, k, r = 50) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineCap = 'round'; for (const [w, c] of [[30, '#111'], [18, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  check(x, y, k, r = 60) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(6, 8, r, 0, 7); g.fill(); g.fillStyle = '#7ed957'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.lineCap = 'round'; g.lineWidth = 16; g.beginPath(); g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.5, -r * 0.35); g.stroke(); g.restore(); }
  ringDashed(x, y, rx, ry, t, k, col = '#ff3a2a') { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; for (const [w, c] of [[16 * s, '#111'], [9 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash([30 * s, 20 * s]); g.lineDashOffset = -t * 60 * s; g.beginPath(); g.ellipse(x, y, rx, ry * smooth(clamp(k * 1.5)), 0, 0, 7); g.stroke(); } g.restore(); }
  speedBar(x, y, k, v, label, val, col) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-300 + 6, -36 + 8, 600, 72, 36); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-300, -36, 600, 72, 36); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.roundRect(-288, -24, Math.max(40, 576 * clamp(v)), 48, 24); g.fill(); g.restore();
    this.text(label, x - 300 * s * sc, y - 66 * s * sc, 44 * s, '#ffffff', { scale: sc, align: 'left' }); this.text(val, x + 300 * s * sc, y - 66 * s * sc, 44 * s, col, { scale: sc, align: 'right' }); }
  depthMeter(x, y0, y1, k, v, label) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round';
    for (const [w, c] of [[22 * s, '#111'], [12 * s, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); }
    g.strokeStyle = '#111'; g.lineWidth = 5 * s; for (let i = 0; i <= 8; i++) { const y = lerp(y0, y1, i / 8); g.beginPath(); g.moveTo(x - 20 * s, y); g.lineTo(x + 20 * s, y); g.stroke(); }
    const yy = lerp(y0, y1, clamp(v)); g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(x - 26 * s, yy); g.lineTo(x - 62 * s, yy - 26 * s); g.lineTo(x - 62 * s, yy + 26 * s); g.closePath(); g.fill(); g.stroke(); g.restore();
    this.text(label, x - 80 * s, yy, 56 * s, '#ffd21f', { align: 'right', alpha: clamp(k * 3) }); }
  phoneUI(t, k, tapT) {
    if (k <= 0) return; const g = this.g, s = this.s, W = this.W, H = this.H; const sc = easeOutBack(clamp(k * 2.5), 1.8); const cx = W / 2, cy = H * 0.5; const pw = 480 * s, ph = 700 * s;
    g.save(); g.translate(cx, cy); g.rotate(-0.04 * (1 - sc) + 0.02); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.roundRect(-pw / 2 + 14 * s, -ph / 2 + 18 * s, pw, ph, 60 * s); g.fill();
    g.fillStyle = '#16161a'; g.beginPath(); g.roundRect(-pw / 2, -ph / 2, pw, ph, 60 * s); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 8 * s; g.stroke();
    const iw = pw - 40 * s, ih = ph - 40 * s; g.save(); g.beginPath(); g.roundRect(-iw / 2, -ih / 2, iw, ih, 44 * s); g.clip(); g.fillStyle = '#ffffff'; g.fillRect(-iw / 2, -ih / 2, iw, ih);
    // banner
    const bg = g.createLinearGradient(-iw / 2, 0, iw / 2, 0); bg.addColorStop(0, '#e8302a'); bg.addColorStop(1, '#ff8a1f'); g.fillStyle = bg; g.fillRect(-iw / 2, -ih / 2, iw, 210 * s);
    g.save(); g.globalAlpha = 0.25; g.strokeStyle = '#fff'; g.lineWidth = 10 * s; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(-iw / 2 + 380 * s, -ih / 2 + 105 * s, (30 + i * 34) * s, 0, 7); g.stroke(); } g.restore();
    g.fillStyle = '#fff'; g.font = `800 ${30 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('КАНАЛ', -iw / 2 + 28 * s, -ih / 2 + 40 * s);
    // avatar
    const ay = -ih / 2 + 220 * s; g.fillStyle = '#fff'; g.beginPath(); g.arc(0, ay, 96 * s, 0, 7); g.fill(); g.fillStyle = '#ffb21f'; g.beginPath(); g.arc(0, ay, 84 * s, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.stroke();
    g.fillStyle = '#111'; g.font = `800 ${100 * s}px Mont`; g.textAlign = 'center'; g.fillText('Д', 0, ay + 8 * s);
    g.fillStyle = '#111'; g.font = `800 ${74 * s}px Mont`; g.fillText('ДОКМАН', 0, ay + 150 * s);
    // subscribe button
    const sub = t > tapT; const bk = sub ? easeOutBack(seg(t, tapT, tapT + 0.25), 3) : 1; const by = ay + 300 * s, bw = 400 * s, bh = 96 * s;
    g.save(); g.translate(0, by); g.scale(sub ? lerp(0.85, 1, bk) : 1 + Math.sin(t * 10) * 0.02, sub ? lerp(0.85, 1, bk) : 1 + Math.sin(t * 10) * 0.02);
    g.fillStyle = sub ? '#d8d8d8' : '#e8302a'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-bw / 2, -bh / 2, bw, bh, bh / 2); g.fill(); g.stroke();
    g.fillStyle = sub ? '#333' : '#fff'; g.font = `800 ${(sub ? 34 : 40) * s}px Mont`; g.fillText(sub ? 'ВЫ ПОДПИСАНЫ' : 'ПОДПИСАТЬСЯ', sub ? 26 * s : 0, 4 * s);
    if (sub) { g.save(); g.translate(-bw / 2 + 52 * s, 2 * s); g.rotate(Math.sin((t - tapT) * 20) * 0.3 * Math.exp(-(t - tapT) * 3)); g.fillStyle = '#ffb21f'; g.strokeStyle = '#111'; g.lineWidth = 4 * s; g.beginPath(); g.moveTo(-18 * s, 14 * s); g.quadraticCurveTo(-18 * s, -22 * s, 0, -22 * s); g.quadraticCurveTo(18 * s, -22 * s, 18 * s, 14 * s); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.arc(0, 18 * s, 6 * s, 0, 7); g.fill(); g.stroke(); g.restore(); }
    g.restore();
    // feed placeholders
    for (let i = 0; i < 2; i++) { const y = by + 100 * s + i * 120 * s; g.fillStyle = '#ececec'; g.beginPath(); g.roundRect(-iw / 2 + 24 * s, y, 180 * s, 100 * s, 14 * s); g.fill(); g.fillStyle = '#d8d8d8'; g.fillRect(-iw / 2 + 224 * s, y + 14 * s, 220 * s, 22 * s); g.fillRect(-iw / 2 + 224 * s, y + 52 * s, 160 * s, 18 * s);
      g.fillStyle = '#e8302a'; g.beginPath(); g.moveTo(-iw / 2 + 100 * s, y + 32 * s); g.lineTo(-iw / 2 + 136 * s, y + 50 * s); g.lineTo(-iw / 2 + 100 * s, y + 68 * s); g.fill(); }
    g.restore(); g.fillStyle = '#111'; g.beginPath(); g.roundRect(-60 * s, -ph / 2 + 26 * s, 120 * s, 26 * s, 13 * s); g.fill(); g.restore();
    // tapping finger + burst
    const fk = seg(t, tapT - 0.45, tapT); const fx = cx + lerp(160, 40, smooth(fk)) * s * sc, fy = cy + (220 + 300 - 220 + 270 + 40) * s * sc * 0.5 + lerp(120, 0, smooth(fk)) * s;
    const fy2 = cy + (-ph / 2 + 20 * s + 220 * s + 300 * s) * sc; if (t > tapT - 0.5 && t < tapT + 0.5) { const press = t > tapT - 0.06 && t < tapT + 0.12 ? 0.9 : 1; this.finger(fx, lerp(fy2 + 140 * s, fy2 + 20 * s, smooth(fk)), press, 1 - seg(t, tapT + 0.3, tapT + 0.5)); }
    if (t > tapT && t < tapT + 0.7) for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, u = seg(t, tapT, tapT + 0.7); this.star(cx + Math.cos(a) * (150 + u * 90) * s, fy2 + Math.sin(a) * (60 + u * 50) * s, 26 * s * Math.sin(u * Math.PI), '#ffd21f'); }
    if (t > tapT) for (let i = 0; i < 7; i++) { const u = (t - tapT) * 0.9 - i * 0.08; if (u < 0 || u > 1) continue; const x = cx + (hash(i) - 0.5) * 420 * s + Math.sin(u * 8 + i) * 20 * s, y = fy2 - u * 520 * s; this.heart(x, y, (30 + hash(i * 3) * 20) * s, 1 - u); }
  }
  finger(x, y, sc, a) { if (a <= 0) return; const g = this.g, s = this.s * sc; g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(s, s); g.rotate(-0.35); g.fillStyle = '#f2c49b'; g.strokeStyle = '#111'; g.lineWidth = 7;
    g.beginPath(); g.roundRect(-26, -10, 52, 150, 26); g.fill(); g.stroke(); g.beginPath(); g.roundRect(-60, 80, 120, 150, 50); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-16, -2, 32, 30, 10); g.fill(); g.restore(); }
  heart(x, y, r, a) { const g = this.g; g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.fillStyle = '#ff3a5a'; g.strokeStyle = '#111'; g.lineWidth = r * 0.14; g.beginPath(); g.moveTo(0, r * 0.35); g.bezierCurveTo(-r * 1.1, -r * 0.4, -r * 0.45, -r * 1.05, 0, -r * 0.45); g.bezierCurveTo(r * 0.45, -r * 1.05, r * 1.1, -r * 0.4, 0, r * 0.35); g.fill(); g.stroke(); g.restore(); }
  notice(t, k) { if (k <= 0) return; const g = this.g, s = this.s, W = this.W, H = this.H; const sc = easeOutBack(clamp(k * 3), 2); const y = lerp(-140 * s, H * 0.14, easeOut(clamp(k * 3))); const w = 900 * s, h = 230 * s;
    g.save(); g.translate(W / 2, y); g.scale(sc, sc); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 8 * s, -h / 2 + 10 * s, w, h, 40 * s); g.fill();
    g.fillStyle = 'rgba(250,250,250,0.97)'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 40 * s); g.fill(); g.stroke();
    g.fillStyle = '#2a9a3a'; g.beginPath(); g.roundRect(-w / 2 + 30 * s, -h / 2 + 30 * s, 110 * s, 110 * s, 26 * s); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = `800 ${80 * s}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', -w / 2 + 85 * s, -h / 2 + 90 * s);
    g.textAlign = 'left'; g.fillStyle = '#777'; g.font = `800 ${32 * s}px Mont`; g.fillText('ОПОВЕЩЕНИЕ • сейчас', -w / 2 + 170 * s, -h / 2 + 52 * s);
    g.fillStyle = '#111'; g.font = `800 ${44 * s}px Mont`; g.fillText('Торнадо ушёл.', -w / 2 + 170 * s, -h / 2 + 108 * s); g.fillStyle = '#2a9a3a'; g.fillText('Опасность миновала!', -w / 2 + 170 * s, -h / 2 + 168 * s); g.restore(); }
  clockFace(x, y, k, t0, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(8, 10, 120, 0, 7); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 12; g.beginPath(); g.arc(0, 0, 120, 0, 7); g.fill(); g.stroke();
    const u = smooth(seg(t, t0, t0 + 1.2)); g.fillStyle = 'rgba(255,210,31,0.8)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 104, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2 / 3); g.closePath(); g.fill();
    g.lineWidth = 6; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(Math.cos(a) * 96, Math.sin(a) * 96); g.lineTo(Math.cos(a) * 110, Math.sin(a) * 110); g.stroke(); }
    g.lineCap = 'round'; g.lineWidth = 12; const a = -Math.PI / 2 + u * Math.PI * 2 / 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 88, Math.sin(a) * 88); g.stroke(); g.lineWidth = 14; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(-Math.PI / 2 + u * 0.2) * 55, Math.sin(-Math.PI / 2 + u * 0.2) * 55); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fill(); g.restore();
    this.text('+' + Math.round(u * 20) + ' МИН', x, y + 170 * s * sc / s, 70 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2) }); }
  zzz(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 0.7 + i / 3) % 1; this.text('Z', x + u * 70 * s + i * 10 * s, y - u * 120 * s, (34 + i * 12) * s, '#ffffff', { alpha: k * Math.sin(u * Math.PI), rot: -0.2 }); } }
  wind(x, y, len, t, k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.lineCap = 'round'; g.globalAlpha = clamp(k * 3);
    for (let i = 0; i < 3; i++) { const yy = y + i * 70 * s; const ph = ((t * 1.6 + i * 0.3) % 1); const x0 = x - len / 2 + ph * 60 * s; for (const [w, c] of [[16 * s, '#111'], [8 * s, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, yy); g.lineTo(x0 + len * 0.7, yy); g.arc(x0 + len * 0.7, yy - 26 * s, 26 * s, Math.PI / 2, -Math.PI * 0.6, true); g.stroke(); } } g.restore(); }
  speedLines(t, k) { if (k <= 0) return; const g = this.g, W = this.W, H = this.H; g.save(); g.globalAlpha = 0.35 * k; g.strokeStyle = '#fff'; for (let i = 0; i < 26; i++) { const a = i * 2.39 + Math.floor(t * 12) * 0.7; const r0 = W * (0.45 + hash(i + Math.floor(t * 12)) * 0.1); g.lineWidth = 3 + hash(i) * 5; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0 * 1.6); g.lineTo(W / 2 + Math.cos(a) * W, H / 2 + Math.sin(a) * W * 1.6); g.stroke(); } g.restore(); }
  confetti(t, t0, k) { if (k <= 0) return; const g = this.g, W = this.W, H = this.H, s = this.s; const cols = ['#ffd21f', '#e8302a', '#3aa8ff', '#7ed957', '#ff8ad8']; for (let i = 0; i < 60; i++) { const u = (t - t0) * (0.35 + hash(i) * 0.3); if (u < 0) continue; const x = W * hash(i * 3) + Math.sin(t * 3 + i) * 30 * s, y = -40 * s + u * H * 0.9 + hash(i * 5) * 80 * s; if (y > H) continue; g.save(); g.globalAlpha = k; g.translate(x, y); g.rotate(t * 5 + i); g.fillStyle = cols[i % 5]; g.fillRect(-10 * s, -5 * s, 20 * s, 10 * s); g.restore(); } }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); };
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const onScreen = (p) => p[2] < 1 && p[0] > -200 && p[0] < W + 200 && p[1] > -200 && p[1] < Hh + 200;
    // ---- hook ----
    { const k = win(0.05, 2.45); if (k > 0) { const sc = easeOutBack(clamp(k * 2.5), 2); this.text('НЕПОДВИЖНЫЙ', W / 2, Hh * 0.085, 88 * s, '#ffffff', { scale: sc, stroke: 0.17 }); this.text('ТОРНАДО?!', W / 2, Hh * 0.085 + 96 * s, 104 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17, rot: -0.03 }); } }
    if (t > 1.45 && t < 2.35) { const [x, y] = Hd(c.hero, 0.45); this.exclaim(x, y, seg(t, 1.45, 1.8), 0.9); }
    { const k = win(2.38, 2.98, 0.05); if (k > 0) { this.stamp('БЕГИТЕ!', k, '#e8302a', 0.27, 150, -0.1); this.speedLines(t, k); } }
    if (t > 43.05 && t < 44.1) this.text('▶▶ ×20', W * 0.78, Hh * 0.06, 64 * s, '#ffffff', { alpha: Math.sin(t * 30) > -0.3 ? 1 : 0.4 });
    if ((t > 2.95 && t < 3.3) || (t > 23.45 && t < 23.78)) this.text('◀◀ ПЕРЕМОТКА', W / 2, Hh * 0.47, 80 * s, '#ffffff', { alpha: Math.sin(t * 30) > -0.3 ? 1 : 0.4 });
    // ---- signs: sky, wind, dust, trash ----
    { const k = win(3.4, 7.9); if (k > 0) this.text('ПРИЗНАКИ', W / 2, Hh * 0.07, 70 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2) }); }
    { const k = win(4.55, 5.8); if (k > 0) { const [x, y] = P(V(-14.5, 9, -14)); this.callout('ТЁМНОЕ НЕБО', x, y, W * 0.5, Hh * 0.17, k, { size: 48 }); } }
    if (t > 4.3 && t < 5.4) { const [x, y] = Hd(c.hero, 0.45); this.question(x + 40 * s, y, seg(t, 4.3, 5.4), 0.7); }
    { const k = win(T(5.84), 6.8); if (k > 0) { this.wind(W * 0.45, Hh * 0.2, 420 * s, t, k); this.callout('ВЕТЕР', W * 0.5, Hh * 0.2, W * 0.75, Hh * 0.14, k, { size: 48, dot: false }); } }
    { const k = win(6.82, 7.42); if (k > 0) { const [x, y] = P(V(-15.5, 0.7, 0.4)); this.callout('ПЫЛЬ', x, y, W * 0.3, Hh * 0.27, k, { size: 48 }); } }
    { const k = win(7.42, 7.98); if (k > 0) { const [x, y] = Hd(c.hero, 0.0); this.callout('МУСОР', x, y, W * 0.7, Hh * 0.22, k, { size: 48 }); } }
    // ---- the static tornado ----
    { const k = win(9.5, 11.95); if (k > 0 && c.tor.a > 0.5) { const [x, y] = P(V(c.tor.x, 30, c.tor.z)); const [x2, y2] = P(V(c.tor.x + 30, 30, c.tor.z)); const rx = Math.abs(x2 - x) * 1.25; this.ringDashed(x, y, rx, rx * 2.2, t, k); if (t > 10.4) this.question(x + rx + 30 * s, y - rx * 1.2, seg(t, 10.4, 11.9), 1.0); } }
    { const k = win(11.2, 11.95); if (k > 0) this.stamp('СТОИТ НА МЕСТЕ?', k, '#e8302a', 0.15, 78, -0.06); }
    { const k = win(12.3, 14.25); if (k > 0) { const [tx, ty] = P(V(c.tor.x, 0, c.tor.z + 10)); const [hx, hy] = P(V(c.HX, 0, c.HZ - 1.5)); this.arrowDashed([[tx, ty], [hx, hy]], t * 2, k, '#ff3a2a'); const [x, y] = P(V(c.HX, 0, c.HZ)); this.ringDashed(x, y, 60 * s, 40 * s, t, k, '#ffd21f'); this.text('ВЫ', x, y - 80 * s, 60 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2) }); } }
    { const k = win(T(13.48), 14.25); if (k > 0) this.stamp('ПРЯМО НА ВАС!', k, '#e8302a', 0.2, 96, -0.08); }
    // ---- step 1 ----
    this.step(1, 'НАЙДИТЕ УКРЫТИЕ', t, 14.22, 19.28);
    { const k = win(16.4, 17.2); if (k > 0) { const [x, y] = P(V(-18.5, 1.6, -5)); this.callout('МАШИНА?', x, y - 40 * s, x - 40 * s, y - 200 * s, k, { size: 40 }); this.cross(x, y - 20 * s, seg(t, 16.6, 16.9), 40);
      const [x2, y2] = P(V(-20, 2.2, -16)); this.callout('ДОМ?', x2, y2, x2 + 40 * s, y2 - 170 * s, seg(t, 16.55, 17.2), { size: 40 }); this.cross(x2, y2, seg(t, 16.8, 17.1), 40); } }
    { const k = win(17.75, 18.5); if (k > 0) { const [x, y] = P(V(-6.3, 4.6, -0.3)); this.callout('МЕТРО', x, y, W * 0.62, Hh * 0.2, k, { size: 56 }); this.check(W * 0.62 + 200 * s, Hh * 0.2, seg(t, 18.12, 18.35), 46); } }
    { const k = win(18.85, 19.3, 0.08); if (k > 0) { const [x, y] = P(V(-24.3, 3.2, -0.5)); this.callout('ПАРКОВКА', x, y, W * 0.4, Hh * 0.2, k, { size: 56 }); this.check(W * 0.4 + 250 * s, Hh * 0.2, seg(t, 18.9, 19.1), 46); } }
    // ---- silly idea ----
    { const k = win(20.48, 21.5); if (k > 0) this.stamp('ГЛУПАЯ ИДЕЯ!', k, '#e8302a', 0.16, 104, -0.1); }
    { const k = win(21.56, 23.45, 0.1); if (k > 0) { this.speedBar(W / 2, Hh * 0.12, k, 0.13 * smooth(seg(t, 21.6, 22.0)), 'ВЫ', '15 КМ/Ч', '#7ed957'); this.speedBar(W / 2, Hh * 0.12 + 170 * s, seg(t, 21.9, 22.2) > 0 ? Math.min(k, 1) : 0, smooth(seg(t, 22.32, 22.9)), 'ТОРНАДО', '100+ КМ/Ч', '#ff3a2a'); } }
    if (t > T(21.3) && t < 23.4 && ts > 20.85) { const [x, y] = Hd(c.hero, 0.2); if (onScreen([x, y, 0])) this.dizzy(x, y, t, seg(t, 21.3, 21.6)); }
    // ---- step 2 ----
    this.step(2, 'СПУСТИТЕСЬ ГЛУБЖЕ', t, 23.78, 28.75);
    { const k = win(24.7, 26.3); if (k > 0) { c.hero.group.updateMatrixWorld(true); const hy = c.hero.group.position.y; const v = clamp(-hy / 12); this.depthMeter(W * 0.9, Hh * 0.3, Hh * 0.62, k, v, '−' + Math.round(v * 20) + ' М'); } }
    { const k = win(25.34, 26.2); if (k > 0) this.text('ГЛУБЖЕ!', W * 0.42, Hh * 0.27, 96 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2.4), rot: -0.08 }); }
    { const k = win(26.8, 28.75); if (k > 0) { const [x, y] = P(V(9.6, -9.6, -1.3)); if (onScreen([x, y, 0])) this.callout('ВХОД', x, y, x + 30 * s, y - 150 * s, k, { size: 44, color: '#ff6a5a' }); } }
    { const k = win(27.95, 28.75); if (k > 0) { const [x0, y0] = P(V(9.8, -12.3, -0.6)), [x1, y1] = P(V(23.0, -12.3, -0.6)); this.arrowDashed([[x0, y0 + 30 * s], [x1, y1 + 30 * s]], t * 2, k, '#ffd21f'); this.text('ДАЛЕКО ОТ ВХОДА', (x0 + x1) / 2, y0 + 110 * s, 56 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2) }); } }
    // ---- step 3 ----
    this.step(3, null, t, 28.72, 32.5);
    { const k = win(30.0, 30.6); if (k > 0) { const [x, y] = Hd(c.hero, 0.25); this.callout('УДОБНАЯ ПОЗА', x, y, W * 0.66, Hh * 0.33, k, { size: 48 }); } }
    { const k = win(30.75, 31.25, 0.1); if (k > 0) this.callout('ТЕЛЕФОН', W * 0.47, Hh * 0.5, W * 0.6, Hh * 0.2, k, { size: 48 }); }
    { const k = win(31.1, 32.75, 0.2); this.phoneUI(t, k, T(31.8)); }
    // ---- tornado above, safe below ----
    { const k = win(33.3, 34.3); if (k > 0) { const [x, y] = P(V(c.tor.x, 14, c.tor.z)); if (onScreen([x, y, 0])) this.callout('ТОРНАДО', x, y, x - 120 * s, Hh * 0.1, k, { size: 48, color: '#ff6a5a' }); } }
    { const k = win(34.8, 35.7); if (k > 0) this.callout('ДЕРЕВЬЯ', W * 0.3, Hh * 0.24, W * 0.3, Hh * 0.1, k, { size: 48, dot: false }); }
    { const k = win(35.8, 36.85); if (k > 0) this.callout('ЛАРЬКИ, ОСТАНОВКИ', W * 0.5, Hh * 0.24, W * 0.5, Hh * 0.1, k, { size: 44, dot: false }); }
    { const k = win(36.85, 37.9); if (k > 0) { const [x, y] = Hd(c.hero, 0.3); if (onScreen([x, y, 0])) this.callout('ВЫ', x, y, x - 60 * s, y - 200 * s, k, { size: 52 }); } }
    { const k = win(38.0, 38.9, 0.1); if (k > 0) { this.stamp('В БЕЗОПАСНОСТИ', k, '#2a9a3a', 0.16, 84, -0.06); this.check(W * 0.5, Hh * 0.26, seg(t, 38.15, 38.4), 52); } }
    // ---- 20 minutes, notification ----
    { const k = win(38.9, 40.25); if (k > 0) this.clockFace(W * 0.76, Hh * 0.33, k, 39.0, t); }
    { const k = win(39.0, 40.2); if (k > 0) { const [x, y] = Hd(c.hero, 0.1); this.zzz(x + 50 * s, y, t, k); } }
    if (t > 40.16 && t < 40.7) { const [x, y] = Hd(c.hero, -0.75); this.ringWaves(x, y, t, seg(t, 40.16, 40.3)); }
    { const k = win(40.75, 41.8); this.notice(t, k); }
    { const k = win(42.9, 43.9); if (k > 0) this.callout('МЕДЛЕННО', W * 0.5, Hh * 0.45, W * 0.42, Hh * 0.2, k, { size: 48, dot: false }); }
    // ---- outro ----
    { const k = win(T(44.32), 48.2); if (k > 0) { this.title('ВЫ ПЕРЕЖИЛИ', Hh * 0.08, k, 82, '#ffffff'); this.title('ТОРНАДО!', Hh * 0.08 + 96 * s, seg(t, 44.5, 44.8), 112, '#ffd21f'); this.confetti(t, 44.4, k); } }
    { const k = win(45.5, 48.2); if (k > 0) this.stamp('ВЫЖИЛ!', k, '#2a9a3a', 0.27, 120, -0.12); }
    if (this.comic) { // onomatopoeia
      const sw = (a, b) => (t > a && t < b ? seg(t, a, a + 0.3) : 0);
      this.sfxWord('ВУУУХ!', W * 0.70, Hh * 0.30, sw(1.76, 2.35), '#ffe14a', '#3a8ad8', 96, 0.1);
      this.sfxWord('ФЬЮЮ!', W * 0.30, Hh * 0.33, sw(5.84, 6.7), '#ffffff', '#3aa86a', 90, -0.15);
      this.sfxWord('ШЛЁП!', W * 0.66, Hh * 0.52, sw(7.45, 8.1), '#ffe14a', '#e8302a', 104, 0.12);
      this.sfxWord('БА-БАХ!', W * 0.62, Hh * 0.24, sw(9.05, 9.8), '#ffe14a', '#6a3ad8', 100, -0.1); }
    this.subtitles(t); if (this.comic) this.comicFrame(); this.end();
    function T(x) { return x; }
  }
}
