// Overlay for «Тонущий авто»: subtitles, hook titles, «ШАГ N», door-pressure plaques, padlock, sinking timer, water gauge, «ВВЕРХ» arrow.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack } from '../lib.js';
import { TrainHUD } from './train_hud.js';
const WORDS = [[0.0, 'Если'], [0.3, 'ваша'], [0.6, 'машина'], [0.9, 'уходит'], [1.24, 'под'], [1.52, 'воду,'], [2.0, 'главное'], [2.12, 'не'], [2.32, 'спешить.'], [2.9, 'Представьте,'], [3.44, 'как'], [3.6, 'вы'], [3.7, 'не'], [3.88, 'справляетесь'], [4.3, 'с'], [4.42, 'управлением'], [4.94, 'и'], [5.16, 'ваш'], [5.36, 'автомобиль'], [5.84, 'улетает'], [6.44, 'прямо'], [6.72, 'в'], [6.9, 'речку.'], [7.28, 'Большинство'], [7.72, 'людей'], [8.02, 'сразу'], [8.42, 'попытаются'], [8.94, 'открыть'], [9.36, 'дверь,'], [9.72, 'но'], [9.88, 'в'], [10.12, 'этом'], [10.28, 'и'], [10.5, 'есть'], [10.68, 'ошибка.'], [11.24, 'Ведь'], [11.38, 'из-за'], [11.64, 'давления'], [12.02, 'воды'], [12.3, 'дверь'], [12.6, 'будет'], [12.94, 'намертво'], [13.42, 'заблокирована.'], [14.24, 'И'], [14.44, 'вот'], [14.7, 'как'], [14.92, 'лучше'], [15.2, 'действовать.'], [15.9, 'Шаг'], [16.06, 'первый,'], [16.56, 'отстегните'], [17.08, 'ремень'], [17.36, 'безопасности'], [18.04, 'и'], [18.22, 'постарайтесь'], [18.8, 'опустить'], [19.16, 'окно.'], [19.58, 'Шаг'], [19.84, 'второй,'], [20.3, 'если'], [20.56, 'электроника'], [21.08, 'не'], [21.28, 'работает'], [21.62, 'и'], [21.8, 'стекло'], [22.16, 'не'], [22.3, 'спускается,'], [23.18, 'вам'], [23.3, 'нужно'], [23.64, 'его'], [23.98, 'выбить.'], [24.4, 'Не'], [24.58, 'повторяйте'], [25.14, 'этого'], [25.38, 'дома.'], [25.66, 'Шаг'], [25.96, 'третий,'], [26.38, 'не'], [26.58, 'дожидайтесь,'], [27.1, 'пока'], [27.3, 'салон'], [27.66, 'полностью'], [28.12, 'затопит,'], [28.76, 'а'], [28.9, 'сразу'], [29.22, 'выбирайтесь'], [29.76, 'через'], [30.0, 'окно.'], [30.46, 'По'], [30.54, 'пузырькам'], [30.98, 'воздуха'], [31.4, 'вы'], [31.66, 'определите,'], [32.16, 'где'], [32.4, 'вверх.'], [32.98, 'И'], [33.14, 'поздравляю,'], [33.88, 'вы'], [34.08, 'спасены!']];
const KEY = new Set(['машина', 'воду,', 'спешить.', 'управлением', 'улетает', 'речку.', 'дверь,', 'ошибка.', 'давления', 'воды', 'намертво', 'заблокирована.', 'первый,', 'второй,', 'третий,', 'ремень', 'окно.', 'электроника', 'стекло', 'выбить.', 'салон', 'затопит,', 'пузырькам', 'вверх.', 'спасены!']);
export class DrownHUD extends TrainHUD {
  constructor(r, W, H, T) { super(r, W, H); this.T = T; this.KEY = KEY; this.PH = WORDS.map(([t, w], i) => ({ t, words: [w], end: WORDS[i + 1]?.[0] ?? 35.0 })); }
  burst(x, y, r, k, col = '#fff', label = null) { super.burst(x, y, r, k, col); if (label && k > 0 && k < 1) { const sc = easeOutBack(clamp(k * 4), 2) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1); this.text(label, x, y + r * 0.02, Math.min(r * 0.5, r * 1.75 / label.length), '#111', { stroke: 0, shadow: false, scale: Math.max(0, sc) }); } }
  lock(x, y, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = (k < 0.3 ? lerp(2.2, 1, easeOut(k / 0.3)) : 1) * s, cl = smooth(seg(k, 0.25, 0.4)); g.save(); g.globalAlpha = clamp(k * 5); g.translate(x, y); g.scale(sc, sc); g.lineCap = 'round';
    for (const [w, c] of [[44, '#111'], [26, '#dfe4ea']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-52, 0); g.lineTo(-52, -60 - 26 * (1 - cl)); g.arc(0, -60 - 26 * (1 - cl), 52, Math.PI, 0); g.lineTo(52, -26 * (1 - cl)); g.stroke(); }
    g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 12; g.beginPath(); g.roundRect(-92, -16, 184, 142, 26); g.fill(); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(0, 42, 19, 0, 7); g.fill(); g.beginPath(); g.roundRect(-8, 46, 16, 44, 8); g.fill(); g.restore(); }
  gauge(k, v, col) { if (k <= 0) return; const g = this.g, s = this.s, x = this.W - 118 * s, y = this.H * 0.23, w = 74 * s, h = 470 * s; const e = easeOutBack(clamp(k * 2.5), 1.6); g.save(); g.translate(x + w / 2, y + h / 2); g.scale(e, e); g.translate(-w / 2, -h / 2); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(6 * s, 9 * s, w, h, w / 2); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 9 * s; g.beginPath(); g.roundRect(0, 0, w, h, w / 2); g.fill(); g.stroke(); g.save(); g.beginPath(); g.roundRect(7 * s, 7 * s, w - 14 * s, h - 14 * s, w / 2); g.clip(); g.fillStyle = col; const yy = h * (1 - v); g.beginPath(); g.moveTo(0, h); for (let i = 0; i <= 10; i++) g.lineTo(w * i / 10, yy + Math.sin(i * 0.9 + k * 30) * 5 * s); g.lineTo(w, h); g.fill(); g.restore(); g.restore();
    this.text(Math.round(v * 100) + '%', x + w / 2, y + h + 52 * s, 56 * s, col === '#ff4a3a' ? '#ff6a5a' : '#8fe6ff', { scale: e }); }
  timerBar(t, k, v) { if (k <= 0) return; const g = this.g, s = this.s, W = this.W, w = 760 * s, h = 66 * s, y = this.H * 0.16; const e = easeOutBack(clamp(k * 3), 1.8); g.save(); g.translate(W / 2, y); g.scale(e, e); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -h / 2 + 9 * s, w, h, h / 2); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 9 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h / 2); g.fill(); g.stroke(); g.fillStyle = '#7ed957'; g.beginPath(); g.roundRect(-w / 2 + 9 * s, -h / 2 + 9 * s, (w - 18 * s) * v, h - 18 * s, h / 2 - 9 * s); g.fill(); g.restore(); this.text('ЕСТЬ ОКОЛО МИНУТЫ', W / 2, y - 84 * s, 74 * s, '#ffd21f', { scale: e }); }
  draw(t, cam, c) {
    this.begin(); const { s, W, H, T } = this; const P = (v) => this.proj(v, cam), L = (x, y, z) => P(c.L2W(x, y, z)); const on = (a, b) => t > a && t < b; const out = (b, d = 0.12) => 1 - seg(t, b - d, b);
    // ---- hook ----
    if (t < T.PAUSE) { this.title('МАШИНА', H * 0.085, seg(t, -0.6, 0.0), 132, '#ffffff'); this.title('ТОНЕТ!', H * 0.085 + 138 * s, seg(t, -0.5, 0.05), 156, '#ffd21f'); }
    if (on(0.02, 0.85)) this.burst(W * 0.78, H * 0.3, 175 * s, seg(t, 0.02, 0.85), '#ffffff', 'ПЛЮХ!');
    if (on(0.9, T.PAUSE)) { const [x, y] = this.headTop(c.hero, cam, 0.3); this.sweat(x + 60 * s, y, t - 0.9, 1); }
    if (on(T.PAUSE, T.REW)) { this.pauseIcon(t, 1); if (t > 2.12) this.stamp('НЕ СПЕШИ!', seg(t, 2.12, 2.9), '#e8302a', 0.2, 138); }
    if (on(T.REW, T.STORY)) this.rewind(t, 1);
    // ---- drive ----
    if (on(3.15, 4.02)) { const [x, y] = this.headTop(c.hero, cam, 0.25); for (let i = 0; i < 3; i++) { const u = ((t - 3.15) * 1.1 + i / 3) % 1; this.text('♪', x + (40 + 60 * Math.sin(u * 5 + i)) * s, y - u * 230 * s, 84 * s, ['#ffd21f', '#ffffff', '#8fe6ff'][i], { alpha: 1 - u }); } }
    if (on(T.DUCK - 0.1, 4.6)) { const p = c.duck.position.clone(); p.y += 0.75; const [x, y] = P(p); this.exclaim(clamp(x, 120 * s, W - 120 * s), y - 60 * s, seg(t, T.DUCK - 0.1, 4.5), 1.0); this.bubble('КРЯ!', clamp(x + 20 * s, 180 * s, W - 180 * s), y - 230 * s, seg(t, 4.2, 4.5)); }
    if (on(4.72, 5.28)) { this.title('ЗАНОС!', H * 0.12, seg(t, 4.72, 5.0), 140, '#ff5a3a'); }
    if (on(T.RAIL, 6.15)) this.burst(W * 0.3, H * 0.2, 160 * s, seg(t, T.RAIL, 6.15), '#ffd21f', 'БАХ!');
    if (on(T.HIT, 7.75)) this.burst(W * 0.5, H * 0.16, 210 * s, seg(t, T.HIT, 7.75), '#ffffff', 'ПЛЮХ!');
    // ---- the door mistake ----
    if (on(8.5, 9.7)) { const [x, y] = L(0.35, 0.8, -0.97); this.burst(x + 170 * s, y - 120 * s, 105 * s, seg((t - 8.5) % 0.6, 0, 0.6), '#ffffff', 'ТУК!'); }
    if (on(8.94, 10.25)) { const [x, y] = L(0.2, 0.86, -1.0); this.callout('ДВЕРЬ', x, y, x - 290 * s, y - 25 * s, seg(t, 8.94, 9.3) * out(10.25), { size: 60 }); }
    if (on(10.5, 11.16)) { this.stamp('ОШИБКА!', seg(t, 10.5, 11.3), '#e8302a', 0.17, 150); }
    // ---- pressure ----
    if (on(T.PRESS, 14.15)) { const k = seg(t, 11.5, 11.85) * out(14.15); this.title('ДАВЛЕНИЕ ВОДЫ', H * 0.085, k, 92, '#8fe6ff'); if (t > 12.02) { const n = Math.round(250 * easeOut(seg(t, 12.02, 12.7))); this.title('≈ ' + n + ' КГ', H * 0.085 + 125 * s, seg(t, 12.02, 12.3) * out(14.15), 128, '#ffd21f'); } }
    if (on(T.LOCK, 14.15)) { const [x, y] = L(0.42, 0.62, -1.0); this.lock(x, y - 20 * s, seg(t, T.LOCK, T.LOCK + 0.8) * out(14.15)); }
    // ---- calm ----
    if (on(14.35, 15.8)) this.timerBar(t, seg(t, 14.35, 14.9) * out(15.8), 1 - 0.14 * seg(t, 14.6, 15.8));
    // ---- steps ----
    this.step(1, 'РЕМЕНЬ + ОКНО', t, T.S1, 19.5); this.step(2, 'ВЫБИТЬ СТЕКЛО', t, T.S2, 24.35); this.step(3, 'ЧЕРЕЗ ОКНО!', t, T.S3, 30.3);
    if (on(T.BELT, 17.7)) { const b = c.hero.hips.localToWorld(new THREE.Vector3(-0.23, 0.1, 0.12)); const [x, y] = P(b); this.burst(clamp(x - 230 * s, 160 * s, W), y - 60 * s, 120 * s, seg(t, T.BELT, 17.7), '#ffffff', 'ЩЁЛК!'); }
    if (on(18.75, 19.55)) { const [x, y] = L(0.42, 1.5, -0.9); this.arrow([[x, y - 210 * s], [x, y + 90 * s]], seg(t, 18.75, 19.05) * (t > 19.45 ? out(19.55, 0.1) : 1), '#7ed957', 32); }
    if (on(T.SPARK, 21.5)) { const [x, y] = L(0.52, 0.95, -0.86); this.burst(clamp(x + 30 * s, 200 * s, W - 200 * s), y - 210 * s, 130 * s, seg(t, T.SPARK, 21.4), '#ffd21f', 'БЗЗТ!'); for (let i = 0; i < 7; i++) { const u = ((t - T.SPARK) * 2.4 + i / 7) % 1, a = i * 2.4 + 1; if (t < 21.3) this.star(x + Math.cos(a) * 170 * u * s, y + (Math.sin(a) * 120 * u - 60 * u + 90 * u * u) * s, 20 * s * (1 - u), '#ffe86a'); } }
    if (on(21.8, 23.05)) { const [x, y] = L(0.74, 1.62, -0.9); this.cross(x, y, seg(t, 21.9, 22.2) * out(23.05), 62); }
    if (on(23.3, 24.0)) { const [x, y] = L(0.8, 1.3, -0.92); this.callout('БЕЙ В УГОЛ', x, y, x + 230 * s, y + 175 * s, seg(t, 23.3, 23.55) * out(24.0), { size: 58 }); }
    if (on(T.CRACK, 23.92)) { const [x, y] = L(0.78, 1.33, -0.92); this.burst(x, y, 90 * s, seg(t, T.CRACK, 23.95), '#ffffff', 'ТУК!'); } if (on(T.BREAK, 24.42)) { const [x, y] = L(0.75, 1.8, -0.92); this.burst(clamp(x, 190 * s, W), y - 130 * s, 160 * s, seg(t, T.BREAK, 24.46), '#8fe6ff', 'ДЗЫНЬ!'); }
    if (on(24.5, 25.58)) { this.pauseIcon(t, 0); this.stamp('НЕ ПОВТОРЯТЬ ДОМА!', seg(t, 24.55, 25.4) * out(25.58, 0.08), '#e8302a', 0.19, 78, -0.07); }
    if (on(26.3, 28.68)) { const v = clamp((c.lvl - 0.43) / 1.4); this.gauge(seg(t, 26.3, 26.9) * out(28.68), v, v > 0.6 ? '#ff4a3a' : '#2aa8ff'); }
    // ---- which way is up ----
    if (on(30.5, 31.25)) { const [x, y] = this.headTop(c.hero, cam, 0.42); this.question(x + 170 * s, y - 20 * s, seg(t, 30.5, 31.2) , 1.2); this.question(x - 180 * s, y + 60 * s, seg(t, 30.62, 31.3), 0.95); }
    if (on(30.98, 31.5)) { const h = c.hf.p; const [x, y] = P(new THREE.Vector3(h.x, h.y + 0.35, h.z + 0.3)); this.callout('ПУЗЫРЬКИ', x, y, x - 170 * s, y + 10 * s, seg(t, 30.98, 31.25) * out(31.5), { size: 60, color: '#8fe6ff' }); }
    if (on(31.72, 32.78)) { const h = c.hf.p; const a = P(new THREE.Vector3(h.x + 0.78, h.y - 0.2, h.z)), b = P(new THREE.Vector3(h.x + 0.78, h.y + 1.25, h.z)); const k = seg(t, 31.72, 32.05) * out(32.78); this.arrow([a, b], k, '#7ed957', 34); this.text('ВВЕРХ', b[0], b[1] - 100 * s, 86 * s, '#ffd21f', { scale: easeOutBack(seg(t, 31.95, 32.2), 2) * out(32.78) }); }
    // ---- saved ----
    if (on(T.SURF + 0.1, 33.45)) this.burst(W * 0.27, H * 0.3, 140 * s, seg(t, T.SURF + 0.1, 33.45), '#ffffff', 'УФФ!');
    if (t > 34.05) { this.title('ВЫ СПАСЕНЫ!', H * 0.075, seg(t, 34.05, 34.45), 124, '#7ed957'); }
    if (on(35.4, 36.7)) { const p = c.duck.position.clone(); p.y += 0.5; const [x, y] = P(p); this.bubble('КРЯ!', clamp(x + 230 * s, 0, W - 150 * s), y + 10 * s, seg(t, 35.4, 35.7)); }
    this.subtitles(t); this.end();
  }
}
