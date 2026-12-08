// Overlay for «Бункер под кухней»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, 'Если'], [0.38, 'вы'], [0.64, 'прокопаете'], [1.18, 'лаз'], [1.44, 'под'], [1.66, 'кроватью,'], [2.28, 'чтобы'], [2.42, 'прогулять'], [2.94, 'уроки,'], [3.56, 'у'], [3.68, 'вас'], [3.84, 'будет'], [4.16, 'убежище.'],
  [5.04, 'Но'], [5.22, 'мама'], [5.48, 'заглянет'], [5.96, 'в'], [6.22, 'комнату'], [6.58, 'и'], [6.82, 'спалит'], [7.18, 'пустую'], [7.62, 'постель.'],
  [8.36, 'Поэтому'], [8.74, 'вы'], [9.02, 'кладёте'], [9.38, 'под'], [9.56, 'одеяло'], [10.0, 'подушки'], [10.54, 'и'], [10.76, 'подключаете'], [11.4, 'к'], [11.48, 'ним'], [11.62, 'моторчик,'], [12.32, 'чтобы'], [12.48, 'они'], [12.7, 'дышали.'], [13.38, 'Это'], [13.62, 'муляж.'],
  [14.38, 'Но'], [14.58, 'внизу'], [15.02, 'душно,'], [15.74, 'поэтому'], [16.02, 'вы'], [16.24, 'врезаете'], [16.74, 'воздуховод'], [17.34, 'в'], [17.52, 'вентиляцию'], [18.1, 'кухни.'],
  [18.84, 'Но'], [19.04, 'без'], [19.28, 'еды'], [19.64, 'долго'], [19.88, 'не'], [20.14, 'протянешь,'], [20.9, 'поэтому'], [21.2, 'вы'], [21.48, 'делаете'], [21.86, 'лифт'], [22.22, 'на'], [22.38, 'верёвке'], [22.84, 'прямо'], [23.18, 'в'], [23.38, 'холодильник.'],
  [24.22, 'Но'], [24.4, 'мама'], [24.68, 'слышит'], [25.18, 'скрип'], [25.46, 'верёвки'], [26.04, 'и'], [26.2, 'спускается'], [26.82, 'вниз'], [27.1, 'с'], [27.28, 'ремнём.'], [27.68, 'Поздравляю!'],
  [28.92, 'Ваш'], [29.14, 'бункер'], [29.6, 'стал'], [29.86, 'вашим'], [30.2, 'наказанием'], [30.82, 'на'], [31.02, 'месяц!']];
const KEY = new Set(['прокопаете', 'лаз', 'кроватью,', 'прогулять', 'уроки,', 'убежище.', 'мама', 'заглянет', 'спалит', 'пустую', 'постель.', 'подушки', 'одеяло', 'моторчик,', 'дышали.', 'муляж.', 'душно,', 'врезаете', 'воздуховод', 'вентиляцию', 'кухни.',
  'еды', 'протянешь,', 'лифт', 'верёвке', 'холодильник.', 'скрип', 'верёвки', 'спускается', 'вниз', 'ремнём.', 'Поздравляю!', 'бункер', 'наказанием', 'месяц!']);

export class KitchenHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 32.4, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,]+$/, '');
    this.text(disp, this.W / 2, this.H * this.subY, S, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  tag(str, k, col = '#ffffff', bg = '#e8302a', y = 300, x = 44, strike = false) {
    if (k <= 0) return; const g = this.g, s = this.s, S = 56 * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x * s + w / 2, y * s); g.rotate(-0.05); g.scale(sc, sc); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04);
    if (strike) { const sk = smooth(seg(k, 0.3, 0.7)); g.lineCap = 'round'; for (const [lw, c] of [[16 * s, '#111'], [9 * s, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(-w / 2 - 6 * s, S * 0.3); g.lineTo(-w / 2 - 6 * s + (w + 12 * s) * sk, S * 0.3 - S * 0.6 * sk); g.stroke(); } }
    g.restore();
  }
  bar(x, y, k, v, label, col) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-190 + 6, -40 + 8, 380, 80, 40); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-190, -40, 380, 80, 40); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.roundRect(-176, -26, Math.max(28, 352 * clamp(v)), 52, 26); g.fill(); g.restore(); this.text(label, x, y - 78 * s * sc, 50 * s, '#ffffff', { scale: sc }); }
  ringDashed(x, y, r, t, k, col = '#ff3a2a') { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; for (const [w, c] of [[16 * s, '#111'], [9 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash([30 * s, 20 * s]); g.lineDashOffset = -t * 60 * s; g.beginPath(); g.ellipse(x, y, r, r * 0.6 * smooth(clamp(k * 1.5)), 0, 0, 7); g.stroke(); } g.restore(); }
  heart(x, y, r, col = '#ff4a6a') { const g = this.g; g.save(); g.translate(x, y); g.scale(r / 30, r / 30); g.beginPath(); g.moveTo(0, 12); g.bezierCurveTo(-34, -10, -18, -38, 0, -20); g.bezierCurveTo(18, -38, 34, -10, 0, 12); g.closePath(); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 5; g.fill(); g.stroke(); g.restore(); }
  hearts(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 0.9 + i / 3) % 1; this.heart(x + (i - 1) * 60 * s + Math.sin(t * 4 + i) * 10 * s, y - u * 110 * s, 30 * s * Math.sin(u * Math.PI) * clamp(k * 3)); } }
  zzz(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 0.6 + i / 3) % 1; this.text('Z', x + u * 70 * s + i * 8 * s, y - u * 130 * s, (36 + u * 30) * s, '#ffffff', { alpha: k * Math.sin(u * Math.PI), rot: -0.2 }); } }
  sfxWord(str, x, y, t, k, col = '#ffffff', size = 64, rot = -0.12) { if (k <= 0) return; const sh = Math.sin(t * 40) * 4 * this.s; this.text(str, x + sh, y, size * this.s, col, { scale: easeOutBack(clamp(k * 3), 2.5), rot, alpha: clamp((1 - k) * 6) }); }
  confetti(t, k, t0) { if (k <= 0) return; const g = this.g, s = this.s; for (let i = 0; i < 70; i++) { const u = t - t0 - hash(i) * 0.25; if (u < 0) continue; const x = this.W * (0.5 + (hash(i * 3) - 0.5) * 1.3 * Math.min(1, u * 3)), y = this.H * (0.35 - 0.25 * Math.sin(Math.min(u * 3, 1.5)) + u * u * 0.35 + hash(i * 7) * 0.1);
    g.save(); g.globalAlpha = k; g.translate(x, y); g.rotate(u * 8 + i); g.fillStyle = ['#ffd21f', '#e8302a', '#3a8ae8', '#5ac83a', '#ff6ad8'][i % 5]; g.fillRect(-9 * s, -5 * s, 18 * s, 10 * s); g.restore(); } }
  pipeArrows(pts, t, k, col) { if (k <= 0) return; this.arrowDashed(pts, t * 2.5, k, col); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); };
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    // ---- hook ----
    { const k = win(0.05, 2.85); if (k > 0) { this.text('ЛАЗ ПОД КРОВАТЬЮ', W / 2, Hh * 0.095, 84 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('ВМЕСТО ШКОЛЫ?!', W / 2, Hh * 0.095 + 92 * s, 92 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17 }); } }
    if (t < 0.6) { c.alarm.updateMatrixWorld(true); const [x, y] = P(c.alarm.getWorldPosition(V(0, 0, 0)).add(V(0, 0.15, 0))); this.ringWaves(x, y, t, 1 - seg(t, 0.4, 0.6)); this.burst(x - 20 * s, y - 120 * s, 120 * s, seg(t, 0.0, 0.6), '#ffd21f', 'ДЗЫНЬ!'); }
    if (t > 0.08 && t < 0.6) { const [x, y] = P(c.hero.head.getWorldPosition(V(0, 0, 0))); this.exclaim(x + 110 * s, y - 60 * s, seg(t, 0.08, 0.6), 0.7); }
    if (t > 0.5 && t < 1.0) { const [x, y] = P(V(-1.95, 0.3, -0.55)); this.burst(x, y, 100 * s, seg(t, 0.5, 0.95), '#ffffff', 'БАЦ!'); }
    if (t > 0.85 && t < 1.45) { const [x, y] = P(V(c.HOLE.x + 0.4, 0.6, c.HOLE.z + 0.4)); this.burst(x, y, 150 * s, seg(t, 0.85, 1.45), '#ffd21f', 'КОП-КОП!'); }
    { const k = win(1.3, 2.2); if (k > 0) { const [x, y] = P(V(-2.75, -0.5, -0.4)), [x2, y2] = P(V(-2.75, -3.0, -0.4)); this.arrowDashed([[x, y], [x2, y2]], t * 2, k, '#ffd21f'); this.callout('ЛАЗ', x2, y2 - 120 * s, x2 + 120 * s, y2 - 260 * s, k, { size: 50, dot: false }); } }
    { const k = win(2.94, 3.75); if (k > 0) { this.title('УРОКИ', Hh * 0.11, k, 120, '#ffffff'); const g = this.g, sk = smooth(seg(k, 0.25, 0.6)); g.save(); g.lineCap = 'round'; for (const [lw, c] of [[22 * s, '#111'], [13 * s, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(W * 0.27, Hh * 0.13); g.lineTo(W * 0.27 + W * 0.46 * sk, Hh * 0.13 - Hh * 0.04 * sk); g.stroke(); } g.restore(); } }
    { const k = win(4.16, 5.1); if (k > 0) this.title('УБЕЖИЩЕ', Hh * 0.11, k, 110, '#ffd21f', 'ПОД КУХНЕЙ'); }
    // ---- mom busts the empty bed ----
    if (t > 5.6 && t < 6.8) { const [x, y] = Hd(c.mom, 0.45); this.question(x, y, seg(t, 5.7, 6.8), 0.7); }
    if (t > 6.82 && t < 8.1) { const [x, y] = Hd(c.mom, 0.45); this.exclaim(x, y, seg(t, 6.82, 7.2), 0.8); }
    { const k = win(7.18, 8.25); if (k > 0) { c.bed.updateMatrixWorld(true); const [x, y] = P(V(-3.3, 0.72, -1.6)); this.ringDashed(x, y, 190 * s, t, k); this.callout('ПУСТО!', x, y, x + 70 * s, y - 280 * s, k, { size: 54, color: '#ff5a4a', textCol: '#ffffff' }); } }
    { const k = win(7.62, 8.3); if (k > 0) this.stamp('СПАЛИЛИ!', k, '#e8302a', 0.15, 110, -0.1); }
    // ---- dummy ----
    { const k = win(10.0, 10.75); if (k > 0) { const [x, y] = P(V(-3.3, 0.9, -1.6)); this.callout('ПОДУШКИ', x, y, x + 40 * s, y - 250 * s, k, { size: 48 }); } }
    { const k = win(11.62, 12.3); if (k > 0) { c.motor.updateMatrixWorld(true); const [x, y] = P(c.motor.getWorldPosition(V(0, 0, 0)).add(V(0, 0.15, 0))); this.callout('МОТОРЧИК', x, y, x + 80 * s, y - 330 * s, k, { size: 50 }); } }
    { const k = win(12.3, 13.4); if (k > 0) { const [x, y] = P(V(-3.3, 1.0, -1.7)); const up = Math.sin((t - 11.6) * 4.2) > 0; this.text(up ? '▲' : '▼', x + 170 * s, y, 70 * s, '#7ed957', { alpha: k }); this.zzz(x + 40 * s, y - 40 * s, t, k); this.text('ДЫШИТ', Math.max(x, 220 * s), y - 230 * s, 56 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2) }); } }
    { const k = win(13.62, 14.4); if (k > 0) this.stamp('МУЛЯЖ', k, '#2a8a3a', 0.15, 120, -0.1); }
    { const k = win(13.5, 14.4); if (k > 0) { const [x, y] = Hd(c.mom, 0.4); this.hearts(x, y, t, k); } }
    // ---- stuffy → vent ----
    { const k = win(14.6, 18.9); if (k > 0) { const v = t < 15.4 ? lerp(0.7, 0.08, seg(t, 14.6, 15.4)) : t < 17.6 ? 0.08 : lerp(0.08, 1.0, seg(t, 17.6, 18.6)); this.bar(W / 2, Hh * 0.12, k, v, 'ВОЗДУХ', v < 0.3 ? '#ff4a3a' : v < 0.6 ? '#ffd21f' : '#7ed957'); } }
    if (t > 14.8 && t < 15.8) { const [x, y] = Hd(c.hero, 0.0); this.sweat(x, y, t * 2, 1); this.sweat(x, y, t * 2 + 0.5, -1); }
    { const k = win(15.02, 15.8); if (k > 0) this.tag('ДУШНО', k, '#ffffff', '#e8302a', 330, 640); }
    if (t > 16.3 && t < 16.95) { const [x, y] = P(V(4.95, -1.4, -2.4)); this.sfxWord('ВЖЖЖ!', x - 120 * s, y - 60 * s, t, seg(t, 16.3, 16.95), '#ffd21f', 70); }
    { const k = win(16.74, 17.6); if (k > 0) { const [x, y] = P(c.pipeCurve.getPointAt(0.55)); this.callout('ВОЗДУХОВОД', x, y, x - 240 * s, y - 60 * s, k, { size: 46 }); } }
    { const k = win(17.52, 18.75); if (k > 0) { const [x, y] = P(V(4.3, 1.8, -2.6)); this.callout('ВЕНТИЛЯЦИЯ', x, y, x - 200 * s, y - 200 * s, k, { size: 46 }); const pts = []; for (let i = 0; i <= 8; i++) pts.push(P(c.pipeCurve.getPointAt(1 - i / 8).add(V(0, 0, 0.2)))); this.pipeArrows(pts.map((p) => [p[0], p[1]]), t, k, '#9adcff'); } }
    // ---- hungry → rope lift ----
    { const k = win(19.0, 20.85); if (k > 0) { this.bar(W / 2, Hh * 0.12, k, 0.04, 'ЕДА', '#ff4a3a'); const [x, y] = Hd(c.hero, -0.5); this.sfxWord('УРРР...', x + 150 * s, y + 120 * s, t, (t * 1.2) % 1, '#ffffff', 56, 0.1); } }
    if (t > 21.12 && t < 21.75) { const [x, y] = P(V(1.45, -1.4, -2.2)); this.sfxWord('ВРРР!', x + 150 * s, y + 40 * s, t, seg(t, 21.12, 21.75), '#ffd21f', 70); }
    { const k = win(21.86, 22.6); if (k > 0) { c.basket.updateMatrixWorld(true); const [x, y] = P(c.basket.getWorldPosition(V(0, 0, 0)).add(V(0, 0.2, 0))); this.callout('ЛИФТ', x, y, x + 200 * s, y - 120 * s, k, { size: 54 }); } }
    { const k = win(22.4, 23.2); if (k > 0) { const [x, y] = P(V(1.9, -2.0, -2.4)), [x2, y2] = P(V(1.9, 0.2, -2.4)); this.arrowDashed([[x, y], [x2, y2]], t * 2.5, k, '#ffd21f'); } }
    { const k = win(23.38, 24.2); if (k > 0) { const [x, y] = P(V(1.45, 1.75, -2.25)); this.callout('ХОЛОДИЛЬНИК', x, y, W * 0.5, Hh * 0.15, k, { size: 50 }); } }
    if (t > 23.45 && t < 24.0) { c.basket.updateMatrixWorld(true); const [x, y] = P(c.basket.getWorldPosition(V(0, 0, 0)).add(V(0, 0.3, 0))); for (let i = 0; i < 3; i++) { const kk = seg(t, 23.45 + i * 0.1, 23.95); if (kk > 0 && kk < 1) this.star(x + (i - 1) * 60 * s, y - 40 * s - i % 2 * 30 * s, 28 * s * Math.sin(kk * Math.PI), '#ffffff'); } }
    // ---- creak → mom comes down ----
    if (t > 25.18 && t < 26.1) { c.fridge.updateMatrixWorld(true); const [x, y] = P(V(1.45, 0.15, -2.2)); for (let i = 0; i < 2; i++) { const kk = seg(t, 25.18 + i * 0.35, 25.18 + i * 0.35 + 0.5); this.sfxWord('СКРИП', x + (i ? 150 : -120) * s, y - (40 + i * 70) * s, t, kk, '#ffffff', 60, i ? 0.12 : -0.12); } }
    if (t > 25.25 && t < 25.65) { const [x, y] = Hd(c.mom, 0.45); this.question(x, y, seg(t, 25.25, 25.65), 0.7); }
    if (t > 25.6 && t < 26.3) { const [x, y] = Hd(c.mom, 0.45); this.exclaim(x, y, seg(t, 25.6, 25.9), 0.8); }
    if (t > 26.6 && t < 27.0) { const [x, y] = Hd(c.mom, 0.2); this.sfxWord('ВЖУХ!', x + 170 * s, y, t, seg(t, 26.6, 27.0), '#ffffff', 72); }
    if (t > 27.0 && t < 27.5) { const [x, y] = P(V(1.45, -3.2, -1.9)); this.burst(x, y, 140 * s, seg(t, 27.0, 27.5), '#ffffff', 'БУХ!'); }
    if (t > 27.25 && t < 27.75) { const [x, y] = Hd(c.mom, -0.2); this.burst(x - 150 * s, y - 150 * s, 120 * s, seg(t, 27.25, 27.75), '#ffd21f', 'ЩЁЛК!'); }
    if (t > 27.05 && t < 27.65) { const [x, y] = Hd(c.hero, 0.1); this.exclaim(x, y, seg(t, 27.05, 27.4), 0.8); this.sweat(x, y + 60 * s, t * 2, 1); }
    { const k = win(27.68, 28.9); if (k > 0) { this.confetti(t, k, 27.68); } }
    // ---- punishment ----
    { const k = win(30.2, 33.7); if (k > 0) this.title('НАКАЗАН', Hh * 0.1, k, 120, '#ffd21f'); }
    { const k = win(31.02, 33.7); if (k > 0) this.stamp('НА МЕСЯЦ!', k, '#e8302a', 0.2, 96, -0.1); }
    this.subtitles(t); this.end();
  }
}
