// Overlay for «Бассейн дома»: word-by-word subtitles, thermometer, sea sign, idea bulb, floor counter, weight badge, stamps,
// step badges, load arrows, room-vs-pool outlines, current arrows, «∞» swim counter, confetti.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, 'На'], [0.32, 'улице'], [0.76, 'пекло,'], [1.5, 'а'], [1.58, 'до'], [1.76, 'моря'], [1.98, 'далеко.'], [2.82, 'Вы'], [2.9, 'решаете'], [3.36, 'сделать'], [3.72, 'бассейн'], [4.26, 'прямо'], [4.56, 'у'], [4.72, 'себя'], [4.92, 'в'], [5.1, 'квартире'], [5.54, 'на'], [5.7, '10-м'], [6.14, 'этаже.'],
  [6.94, 'Ставите'], [7.38, 'огромный'], [8.0, 'надувной'], [8.4, 'бассейн'], [8.94, 'и'], [9.08, 'включаете'], [9.64, 'воду.'], [10.26, 'Но'], [10.42, 'вода'], [10.78, 'слишком'], [11.26, 'тяжёлая,'], [12.2, 'пол'], [12.3, 'трещит,'], [13.02, 'плёнка'], [13.4, 'рвётся,'], [14.02, 'и'], [14.16, 'через'], [14.4, 'минуту'], [14.82, 'вы'], [14.96, 'уже'], [15.34, 'топите'], [15.7, 'соседей'], [16.14, 'снизу.'],
  [17.06, 'Делаем'], [17.54, 'по-умному.'], [18.4, 'Сначала'], [18.86, 'убираем'], [19.4, 'нагрузку'], [19.86, 'с'], [20.08, 'пола.'], [20.5, 'Крепим'], [20.86, 'железные'], [21.4, 'балки'], [21.7, 'к'], [21.92, 'самым'], [22.3, 'толстым'], [22.84, 'стенам,'], [23.34, 'а'], [23.48, 'всю'], [23.66, 'комнату'], [24.16, 'закатываем'], [24.72, 'в'], [24.96, 'мощную'], [25.38, 'гидроизоляцию,'], [26.44, 'чтобы'], [26.58, 'не'], [26.8, 'просочилось'], [27.34, 'ни'], [27.56, 'капли.'],
  [27.92, 'Внутрь'], [28.68, 'ставим'], [29.1, 'прочную'], [29.58, 'чашу,'], [30.28, 'герметизируем'], [30.92, 'стыки'], [31.28, 'и'], [31.58, 'сразу'], [31.94, 'тянем'], [32.32, 'трубу'], [32.62, 'для'], [32.82, 'слива'], [33.26, 'прямо'], [33.56, 'в'], [33.78, 'ванную.'],
  [34.66, 'Чтобы'], [34.78, 'не'], [35.0, 'занимать'], [35.4, 'всю'], [35.52, 'комнату,'], [36.28, 'ставим'], [36.5, 'мотор,'], [37.12, 'который'], [37.3, 'гонит'], [37.68, 'воду'], [38.0, 'навстречу.'], [38.74, 'Так'], [38.96, 'можно'], [39.3, 'плыть'], [39.58, 'бесконечно,'], [40.44, 'даже'], [40.66, 'в'], [40.94, 'маленьком'], [41.3, 'бассейне.'],
  [42.26, 'Наливаете'], [42.78, 'воду,'], [43.36, 'прыгаете'], [43.8, 'внутрь,'], [44.36, 'а'], [44.52, 'у'], [44.58, 'соседей'], [45.02, 'снизу'], [45.5, 'сухой'], [45.88, 'потолок.'], [46.64, 'Поздравляю!'], [47.4, 'Вы'], [47.6, 'построили'], [48.14, 'бассейн'], [48.7, 'прямо'], [49.02, 'у'], [49.18, 'себя'], [49.38, 'в'], [49.56, 'квартире!']];
const KEY = new Set(['пекло,', 'моря', 'далеко.', 'бассейн', 'квартире', '10-м', 'огромный', 'надувной', 'воду.', 'тяжёлая,', 'трещит,', 'рвётся,', 'топите', 'соседей', 'снизу.', 'по-умному.', 'нагрузку', 'пола.', 'железные', 'балки', 'толстым', 'стенам,',
  'гидроизоляцию,', 'капли.', 'прочную', 'чашу,', 'герметизируем', 'стыки', 'трубу', 'слива', 'ванную.', 'мотор,', 'навстречу.', 'бесконечно,', 'маленьком', 'воду,', 'прыгаете', 'сухой', 'потолок.', 'Поздравляю!', 'построили', 'квартире!']);

export class PoolHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 51.2, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,!]+$/, '');
    this.text(disp, this.W / 2, this.H * this.subY, S, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  step(n, label, t, t0, t1) {
    if (t < t0 || t > t1) return; const g = this.g, s = this.s; const intro = seg(t, t0, t0 + 0.9); const out = 1 - seg(t, t1 - 0.2, t1);
    const big = 1 - smooth(seg(intro, 0.55, 1)); const x = lerp(250 * s, this.W / 2, big), y = lerp(this.H * 0.065, this.H * 0.17, big); const sc = lerp(1, 1.7, big) * easeOutBack(clamp(intro * 4), 2.2) * out;
    if (sc <= 0) return; g.save(); g.translate(x, y); g.rotate(-0.04); g.scale(sc, sc); const S = 52 * s; g.font = `800 ${S}px Mont`; const str = 'ШАГ ' + n; const w = g.measureText(str).width + S * 1.0;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -S * 0.72 + 8 * s, w, S * 1.44, S * 0.4); g.fill();
    g.fillStyle = '#2a8ae8'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.72, w, S * 1.44, S * 0.4); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore();
    if (label) { const lk = seg(t, t0 + 0.25, t0 + 0.6) * out; if (lk > 0) this.text(label, x, y + 78 * s * sc, 44 * s, '#ffd21f', { scale: easeOutBack(clamp(lk * 2), 2) * lerp(1, 1.4, big) }); }
  }
  cross(x, y, k, r = 50) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineCap = 'round'; for (const [w, c] of [[30, '#111'], [18, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  check(x, y, k, r = 60) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(6, 8, r, 0, 7); g.fill(); g.fillStyle = '#7ed957'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.lineCap = 'round'; g.lineWidth = 16; g.beginPath(); g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.5, -r * 0.35); g.stroke(); g.restore(); }
  ringDashed(x, y, rx, ry, t, k, col = '#ff3a2a') { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; for (const [w, c] of [[16 * s, '#111'], [9 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash([30 * s, 20 * s]); g.lineDashOffset = -t * 60 * s; g.beginPath(); g.ellipse(x, y, rx, ry * smooth(clamp(k * 1.5)), 0, 0, 7); g.stroke(); } g.restore(); }
  confetti(t, t0, k) { if (k <= 0) return; const g = this.g, W = this.W, H = this.H, s = this.s; const cols = ['#ffd21f', '#e8302a', '#3aa8ff', '#7ed957', '#ff8ad8']; for (let i = 0; i < 70; i++) { const u = (t - t0) * (0.35 + hash(i) * 0.3); if (u < 0) continue; const x = W * hash(i * 3) + Math.sin(t * 3 + i) * 30 * s, y = -40 * s + u * H * 0.9 + hash(i * 5) * 80 * s; if (y > H) continue; g.save(); g.globalAlpha = k; g.translate(x, y); g.rotate(t * 5 + i); g.fillStyle = cols[i % 5]; g.fillRect(-10 * s, -5 * s, 20 * s, 10 * s); g.restore(); } }
  // thermometer (right side), v 0..1, label
  thermo(x, y, k, v, label) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(Math.sin(v * 40) * 0.03 * v);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(-34 + 6, -230 + 8, 68, 300, 34); g.fill(); g.beginPath(); g.arc(6, 108, 62, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.roundRect(-34, -230, 68, 300, 34); g.fill(); g.stroke(); g.beginPath(); g.arc(0, 100, 62, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#ff3a2a'; g.beginPath(); g.arc(0, 100, 46, 0, 7); g.fill(); const top = lerp(50, -205, clamp(v)); g.beginPath(); g.roundRect(-17, top, 34, 100 - top, 17); g.fill();
    g.strokeStyle = '#111'; g.lineWidth = 5; for (let i = 0; i < 7; i++) { const yy = 30 - i * 36; g.beginPath(); g.moveTo(16, yy); g.lineTo(34, yy); g.stroke(); } g.restore();
    this.text(label, x, y - 290 * sc, 64 * s, '#ff5a2a', { scale: easeOutBack(clamp(k * 3), 2) }); }
  roadSign(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2) * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(-0.05 + Math.sin(t * 3) * 0.02);
    g.fillStyle = '#7a7a7a'; g.fillRect(-10, 40, 20, 260); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.moveTo(-250 + 8, -60 + 10); g.lineTo(200 + 8, -60 + 10); g.lineTo(270 + 8, 10); g.lineTo(200 + 8, 80 + 10); g.lineTo(-250 + 8, 80 + 10); g.fill();
    g.fillStyle = '#2a8a4a'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.moveTo(-250, -60); g.lineTo(200, -60); g.lineTo(270, 10); g.lineTo(200, 80); g.lineTo(-250, 80); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(-236, -46); g.lineTo(194, -46); g.lineTo(252, 10); g.lineTo(194, 66); g.lineTo(-236, 66); g.closePath(); g.stroke();
    g.fillStyle = '#fff'; g.font = '800 50px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('МОРЕ  1500 КМ', -10, 12); g.restore(); }
  bulb(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.6) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.strokeStyle = '#ffd21f'; g.lineCap = 'round'; for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + (i - 3.5) * 0.36; const l = 26 + Math.sin(t * 12 + i) * 6; g.lineWidth = 14; g.strokeStyle = '#111'; g.beginPath(); g.moveTo(Math.cos(a) * 92, Math.sin(a) * 92 - 10); g.lineTo(Math.cos(a) * (92 + l), Math.sin(a) * (92 + l) - 10); g.stroke(); g.lineWidth = 8; g.strokeStyle = '#ffd21f'; g.stroke(); }
    g.fillStyle = '#fff59a'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.arc(0, -10, 66, Math.PI * 0.8, Math.PI * 2.2); g.lineTo(26, 70); g.lineTo(-26, 70); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#9aa4ae'; g.beginPath(); g.roundRect(-30, 70, 60, 40, 8); g.fill(); g.stroke(); g.restore(); }
  weight(x, y, k, str) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.4) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.moveTo(-110 + 8, 90 + 8); g.lineTo(-80 + 8, -50 + 8); g.lineTo(80 + 8, -50 + 8); g.lineTo(110 + 8, 90 + 8); g.fill();
    g.fillStyle = '#3a3e46'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.arc(0, -70, 34, Math.PI, 0); g.stroke(); g.beginPath(); g.moveTo(-110, 90); g.lineTo(-80, -50); g.lineTo(80, -50); g.lineTo(110, 90); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.font = '800 64px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, 24); g.restore(); }
  arrowDown(x, y, len, k, col = '#ff3a2a', t = 0) { if (k <= 0) return; const g = this.g, s = this.s; const L = len * easeOut(clamp(k * 2)); const bob = Math.sin(t * 8 + x) * 6 * s; g.save(); g.translate(x, y + bob); g.lineCap = 'round';
    for (const [w, c] of [[26 * s, '#111'], [14 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, L); g.stroke(); }
    g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(-26 * s, L - 4 * s); g.lineTo(26 * s, L - 4 * s); g.lineTo(0, L + 34 * s); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  arrowLine(x0, y0, x1, y1, k, col) { if (k <= 0) return; const g = this.g, s = this.s; const u = easeOut(clamp(k * 2)); const xe = lerp(x0, x1, u), ye = lerp(y0, y1, u); const a = Math.atan2(ye - y0, xe - x0); g.save(); g.lineCap = 'round';
    for (const [w, c] of [[24 * s, '#111'], [12 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(xe, ye); g.stroke(); }
    g.translate(xe, ye); g.rotate(a); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(30 * s, 0); g.lineTo(-10 * s, -24 * s); g.lineTo(-10 * s, 24 * s); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  polyDashed(pts, t, k, col) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineJoin = 'round'; for (const [w, c] of [[14 * s, '#111'], [8 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash([28 * s, 18 * s]); g.lineDashOffset = -t * 50 * s; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.stroke(); } g.restore(); }
  drop(x, y, k, r = 60) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.4) * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.fillStyle = '#5ec8ff'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, -r * 1.3); g.quadraticCurveTo(r * 1.1, 0, 0, r * 0.7); g.quadraticCurveTo(-r * 1.1, 0, 0, -r * 1.3); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(-r * 0.25, 0, r * 0.12, r * 0.25, 0.3, 0, 7); g.fill(); g.restore(); }
  infinity(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2) * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.lineCap = 'round';
    const path = () => { g.beginPath(); for (let i = 0; i <= 80; i++) { const a = i / 80 * Math.PI * 2; const d = 1 + Math.sin(a) ** 2; const px = 150 * Math.cos(a) / d, py = 150 * Math.sin(a) * Math.cos(a) / d; i ? g.lineTo(px, py) : g.moveTo(px, py); } };
    path(); g.strokeStyle = '#111'; g.lineWidth = 46; g.stroke(); path(); g.strokeStyle = '#5ec8ff'; g.lineWidth = 30; g.stroke();
    path(); g.setLineDash([30, 40]); g.lineDashOffset = -t * 160; g.strokeStyle = '#ffffff'; g.lineWidth = 12; g.stroke(); g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); };
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    // ---- hook: heat ----
    { const k = win(0.0, 2.75); if (k > 0) this.thermo(W * 0.85, Hh * 0.42, k, smooth(seg(t, 0.05, 0.9)) * 1.02, '+45°'); }
    { const k = win(T(0.76), 1.7); if (k > 0) this.stamp('ПЕКЛО!', k, '#ff3a2a', 0.13, 130, -0.1); }
    if (t < 2.8) { const [x, y] = Hd(c.hero, 0.1); this.sweat(x - 60 * s, y + 40 * s, t * 1.4, -1); this.sweat(x + 60 * s, y + 40 * s, t * 1.4 + 0.5, 1); }
    { const k = win(1.75, 2.8, 0.15); if (k > 0) this.roadSign(W * 0.5, Hh * 0.13, k, t); }
    { const k = win(2.82, 3.4, 0.1); if (k > 0) { const [x, y] = Hd(c.hero, 0.75); this.bulb(x, y - 40 * s, k, t); } }
    // ---- teaser ----
    { const k = win(3.4, 6.9, 0.2); if (k > 0) { const sc = easeOutBack(clamp(k * 2.5), 2); this.text('БАССЕЙН', W / 2, Hh * 0.085, 104 * s, '#ffffff', { scale: sc, stroke: 0.17 }); this.text('В КВАРТИРЕ?!', W / 2, Hh * 0.085 + 104 * s, 96 * s, '#5ec8ff', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17, rot: -0.03 }); } }
    if (c.tz && t > 3.9 && t < 4.6) this.burst(W * 0.5, Hh * 0.45, 170 * s, seg(t, 3.9, 4.6), '#5ec8ff', 'ПЛЮХ!');
    { const k = win(T(5.6), 6.95, 0.1); if (k > 0) { const [x, y] = P(V(1.5, 1.4, 0)); this.callout('10 ЭТАЖ', x, y, W * 0.5, Hh * 0.3, k, { size: 64 }); for (let i = 0; i < 9; i++) { const [fx, fy] = P(V(-7.6, -FHh(i) + 1.5, 0.1)); this.text(String(i + 1), fx, fy, 34 * s, '#ffffff', { alpha: k * clamp((t - 5.6 - i * 0.05) * 6) }); } } }
    // ---- fail ----
    { const k = win(T(7.38), 8.9); if (k > 0) { const [x, y] = P(V(-0.4, 1.4, -1.0)); this.callout('НАДУВНОЙ', x, y, W * 0.32, Hh * 0.2, k, { size: 52 }); } }
    { const k = win(T(9.08), 10.3); if (k > 0) { const [x, y] = P(V(0.95, 1.0, -1.25)); this.callout('ВОДА', x, y, W * 0.7, Hh * 0.22, k, { size: 52, color: '#5ec8ff' }); } }
    { const k = win(T(10.42), 13.0); if (k > 0) { const kg = Math.round(lerp(0.5, 4.5, smooth(seg(t, 10.5, 11.6))) * 10) / 10; this.weight(W * 0.5, Hh * 0.13, k, kg.toFixed(1).replace('.', ',') + ' Т'); this.arrowDown(W * 0.5, Hh * 0.2, 110 * s, seg(t, 10.8, 11.3), '#ff3a2a', t); } }
    if (t > T(12.2) && t < 13.0) { const [x, y] = P(V(-0.4, -0.15, 0)); this.burst(x, y - 120 * s, 120 * s, seg(t, 12.25, 13.0), '#ffd21f', 'ТРЕСК!'); }
    if (t > T(13.4) && t < 14.2) this.burst(W * 0.5, Hh * 0.22, 170 * s, seg(t, 13.4, 14.2), '#ff6a5a', 'ХЛОП!');
    { const k = win(14.15, 15.3, 0.15); if (k > 0) this.stamp('ЧЕРЕЗ МИНУТУ...', k, '#2a2a2a', 0.1, 64, -0.04); }
    { const k = win(T(15.34), 16.95, 0.1); if (k > 0) this.stamp('ПОТОП!', k, '#2a8ae8', 0.14, 150, -0.12); }
    if (t > 14.45 && t < 15.5) { const [x, y] = Hd(c.nb, 0.4); this.exclaim(x, y, seg(t, 14.45, 14.8), 0.9); }
    if (t > T(17.06) && t < 17.6) this.text('◀◀ ПЕРЕМОТКА', W / 2, Hh * 0.47, 80 * s, '#ffffff', { alpha: Math.sin(t * 30) > -0.3 ? 1 : 0.4 });
    // ---- smart ----
    { const k = win(17.6, 18.45, 0.15); if (k > 0) { this.title('ДЕЛАЕМ', Hh * 0.1, k, 86, '#ffffff'); this.title('ПО-УМНОМУ', Hh * 0.1 + 96 * s, seg(t, 17.65, 18.0), 104, '#7ed957'); const [x, y] = Hd(c.hero, 0.75); this.bulb(x, y - 30 * s, k, t); } }
    { const k = win(T(18.4), 20.45, 0.15); if (k > 0) { const xs = [-2.0, -0.7, 0.7, 2.0]; const red = 1 - seg(t, 19.95, 20.1); for (const x of xs) { const [px, py] = P(V(x, 1.4, -1.5)); this.arrowDown(px, py, 90 * s, k * red, '#ff3a2a', t); }
        this.callout('НАГРУЗКА НА ПОЛ', W * 0.5, Hh * 0.33, W * 0.5, Hh * 0.16, k * red, { size: 48, dot: false });
        if (t > 19.86) { const [lx, ly] = P(V(-3.2, 0.4, -1.5)), [rx, ry] = P(V(3.2, 0.4, -1.5)), [cx, cy] = P(V(0, 0.6, -1.5)); this.cross(W * 0.5, Hh * 0.16, seg(t, 19.86, 20.0) * red, 60);
          this.arrowLine(cx - 40 * s, cy, lx, ly, seg(t, 20.05, 20.35), '#7ed957'); this.arrowLine(cx + 40 * s, cy, rx, ry, seg(t, 20.05, 20.35), '#7ed957'); this.callout('НА СТЕНЫ', W * 0.5, cy - 30 * s, W * 0.5, Hh * 0.18, seg(t, 20.1, 20.45), { size: 52, color: '#7ed957', dot: false }); } } }
    this.step(1, 'БАЛКИ', t, 20.5, 23.3);
    { const k = win(T(21.4), 22.25); if (k > 0) { const [x, y] = P(V(0.3, 0.3, -1.0)); this.callout('ЖЕЛЕЗНЫЕ БАЛКИ', x, y, W * 0.5, Hh * 0.33, k, { size: 48 }); } }
    { const k = win(T(22.3), 23.3); if (k > 0) { const [x, y] = P(V(-3.2, 1.4, 0)); this.callout('ТОЛСТАЯ СТЕНА', x, y, W * 0.55, Hh * 0.27, k, { size: 48 }); } }
    this.step(2, 'ГИДРОИЗОЛЯЦИЯ', t, 23.34, 27.9);
    { const k = win(T(26.44), 27.9); if (k > 0) { this.drop(W * 0.38, Hh * 0.3, k, 56); this.cross(W * 0.38, Hh * 0.3, seg(t, 27.3, 27.5), 52); this.stamp('НИ КАПЛИ!', seg(t, 27.4, 27.9) > 0 ? k : 0, '#2a8ae8', 0.3, 96, -0.08); } }
    this.step(3, 'ЧАША', t, 27.92, 31.5);
    { const k = win(T(29.1), 30.3); if (k > 0) { const [x, y] = P(V(c.POOL.x - 1.4, c.POOL.y + 1.0, c.POOL.z + c.POOL.D / 2)); this.callout('ПРОЧНАЯ ЧАША', x, y, W * 0.5, Hh * 0.27, k, { size: 52 }); } }
    { const k = win(T(30.92), 31.55); if (k > 0) { for (const [xx, zz] of [[c.POOL.x - 2.2, c.POOL.z - 1.4], [c.POOL.x + 2.2, c.POOL.z + 1.4]]) { const [x, y] = P(V(xx, c.POOL.y + 0.2, zz)); this.ringDashed(x, y, 46 * s, 34 * s, t, k); } this.callout('СТЫКИ', W * 0.5, Hh * 0.3, W * 0.5, Hh * 0.22, k, { size: 52, dot: false }); } }
    this.step(4, 'СЛИВ', t, 31.58, 34.6);
    { const k = win(T(32.82), 34.6); if (k > 0) { const pts = [V(1.7, 0.12, -0.75), V(3.75, 0.12, -0.75), V(3.75, 0.12, -2.6), V(3.75, 0.85, -3.4), V(4.2, 0.5, -3.7)].map((v) => P(v)); this.arrowDashed(pts.map((p) => [p[0], p[1] - 50 * s]), t * 2, k, '#5ec8ff'); const [x, y] = P(V(4.6, 0.7, -3.6)); this.callout('В ВАННУЮ', x, y, W * 0.7, Hh * 0.25, seg(t, 33.5, 33.9), { size: 50 }); } }
    this.step(5, 'МОТОР', t, 34.66, 38.7);
    { const k = win(T(35.0), 36.4); if (k > 0) { const room = [V(-3, 0.02, 0), V(3, 0.02, 0), V(3, 0.02, -4.2), V(-3, 0.02, -4.2)].map(P); this.polyDashed(room, t, k * (1 - seg(t, 35.9, 36.2)), '#ff3a2a'); if (t > 35.5) { const [cx, cy] = P(V(0, 0, -2.1)); this.cross(cx, cy, seg(t, 35.5, 35.7) * (1 - seg(t, 35.9, 36.2)), 70); }
        const pl = [V(c.POOL.x - 2.4, 1.6, c.POOL.z + 1.6), V(c.POOL.x + 2.4, 1.6, c.POOL.z + 1.6), V(c.POOL.x + 2.4, 1.6, c.POOL.z - 1.6), V(c.POOL.x - 2.4, 1.6, c.POOL.z - 1.6)].map(P); this.polyDashed(pl, t, seg(t, 35.9, 36.1) * k, '#7ed957'); } }
    { const k = win(T(36.5), 37.3); if (k > 0) { const [x, y] = P(V(c.POOL.x - 2.2, 1.1, c.POOL.z)); this.callout('МОТОР', x, y, W * 0.35, Hh * 0.27, k, { size: 56 }); } }
    { const k = win(T(37.3), 38.75, 0.1); if (k > 0) { for (const dz of [-0.6, 0.4]) { const a = P(V(c.POOL.x - 1.9, 0.95, c.POOL.z + dz)), b = P(V(c.POOL.x + 1.7, 0.95, c.POOL.z + dz)); this.arrowDashed([[a[0], a[1]], [b[0], b[1]]], t * 3, k, '#5ec8ff'); } this.callout('ТЕЧЕНИЕ', W * 0.6, Hh * 0.3, W * 0.6, Hh * 0.22, seg(t, 37.9, 38.2), { size: 50, color: '#5ec8ff', dot: false }); } }
    // ---- dream swim ----
    { const k = win(T(39.0), 42.2, 0.3); if (k > 0) { this.infinity(W * 0.5, Hh * 0.15, k, t); const m = Math.round(Math.pow(seg(t, 39.0, 42.1), 1.4) * 5000); this.text('ПРОПЛЫЛ: ' + m + ' М', W / 2, Hh * 0.25, 58 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2) }); } }
    { const k = win(T(40.94), 42.2, 0.3); if (k > 0) { const [x, y] = P(V(c.POOL.x + 1.5, c.POOL.y + 1.25, c.POOL.z + 1.6)); this.callout('ВСЕГО 4,8 М', x, y, W * 0.62, Hh * 0.36, k, { size: 46 }); } }
    // ---- real fill, jump, neighbour dry ----
    { const k = win(T(42.26), 43.3); if (k > 0) { const [x, y] = P(V(1.55, 1.4, -0.75)); this.callout('НАЛИВАЕМ', x, y, W * 0.64, Hh * 0.22, k, { size: 50, color: '#5ec8ff' }); } }
    if (!c.tz && t > 43.8 && t < 44.5) this.burst(W * 0.5, Hh * 0.3, 170 * s, seg(t, 43.8, 44.5), '#5ec8ff', 'ПЛЮХ!');
    { const k = win(44.85, 46.62, 0.12); if (k > 0) { const [x, y] = P(V(-0.4, -0.32, -1.6)); this.callout('СУХОЙ ПОТОЛОК', x, y, W * 0.5, Hh * 0.17, k, { size: 52, color: '#7ed957' }); this.check(W * 0.5 + 290 * s, Hh * 0.17, seg(t, 45.6, 45.9), 46); } }
    // ---- outro ----
    { const k = win(T(46.64), 52.5); if (k > 0) { this.title('ПОЗДРАВЛЯЮ!', Hh * 0.075, k, 92, '#ffd21f'); this.title('БАССЕЙН НА 10 ЭТАЖЕ', Hh * 0.075 + 100 * s, seg(t, 47.5, 47.9), 62, '#ffffff'); this.confetti(t, 46.7, k); } }
    { const k = win(49.6, 52.5); if (k > 0) this.stamp('ГОТОВО!', k, '#2a9a3a', 0.6, 110, -0.12); }
    this.subtitles(t); this.end();
    function T(x) { return x; }
    function FHh(i) { return 9 * c.FH - (i + 0.5) * c.FH; }
  }
}
