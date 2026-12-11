// Overlay for «Выживание при землетрясении»: word-by-word subtitles, plaques, stamps, steps, cinema letterbox, seismograph,
// phone UI («ДОКМАН»), confetti. Generic helpers are borrowed from LiftHUD.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';
import { LiftHUD } from './lift_hud.js';
import { Q, F2 } from './quake_models.js';

const WORDS = [[0.0, 'Если'], [0.36, 'начнётся'], [0.78, 'мощное'], [1.28, 'землетрясение,'], [2.14, 'ни'], [2.18, 'в'], [2.26, 'коем'], [2.44, 'случае'], [2.72, 'не'], [2.88, 'пытайтесь'], [3.26, 'выбежать'], [3.64, 'из'], [3.86, 'дома.'],
  [4.22, 'Сначала'], [4.5, 'вы'], [4.7, 'заметите,'], [5.08, 'как'], [5.24, 'начнёт'], [5.5, 'качаться'], [5.92, 'люстра,'], [6.46, 'а'], [6.54, 'затем'], [6.8, 'хрупкая'], [7.16, 'посуда'], [7.5, 'начнёт'], [7.8, 'падать'], [8.1, 'и'], [8.26, 'разбиваться'], [8.76, 'о'], [8.94, 'пол.'],
  [9.16, 'Главное,'], [9.54, 'не'], [9.74, 'начинайте'], [10.04, 'паниковать.'],
  [10.62, 'В'], [10.66, 'фильмах'], [10.98, 'часто'], [11.22, 'показывают,'], [11.72, 'как'], [11.84, 'герой'], [12.08, 'встаёт'], [12.4, 'в'], [12.54, 'дверной'], [12.86, 'проход'], [13.1, 'и'], [13.26, 'выживает,'],
  [13.76, 'но'], [13.84, 'в'], [14.04, 'жизни'], [14.28, 'это'], [14.54, 'не'], [14.72, 'работает.'], [15.2, 'Лучше'], [15.54, 'сделайте'], [15.88, 'так.'],
  [16.32, 'Шаг'], [16.44, 'первый.'], [16.84, 'Быстро'], [17.2, 'найдите'], [17.52, 'прочный'], [17.9, 'стол'], [18.08, 'и'], [18.3, 'заберитесь'], [18.7, 'под'], [18.84, 'него.'],
  [19.16, 'Шаг'], [19.38, 'второй.'], [19.8, 'Крепко'], [20.18, 'схватитесь'], [20.58, 'за'], [20.72, 'ножки'], [21.0, 'стола,'], [21.3, 'чтобы'], [21.42, 'он'], [21.58, 'не'], [21.74, 'мог'], [21.82, 'сдвинуться'], [22.34, 'с'], [22.42, 'места.'],
  [22.82, 'Не'], [22.96, 'пытайтесь'], [23.34, 'покинуть'], [23.72, 'здание,'], [24.12, 'пока'], [24.3, 'толчки'], [24.64, 'продолжаются.'], [25.38, 'Ведь'], [25.56, 'случайные'], [26.02, 'обломки'], [26.44, 'и'], [26.5, 'осколки'], [26.88, 'могут'], [27.1, 'причинить'], [27.52, 'вам'], [27.8, 'серьёзный'], [28.4, 'вред.'],
  [28.62, 'Шаг'], [29.02, 'третий.'], [29.42, 'Дождитесь'], [29.86, 'окончания'], [30.38, 'основных'], [30.86, 'и'], [30.96, 'повторных'], [31.4, 'толчков.'],
  [32.02, 'Затем'], [32.16, 'подпишитесь'], [32.62, 'на'], [32.76, 'мой'], [32.86, 'канал'], [33.14, 'и'], [33.4, 'медленно'], [33.74, 'выбирайтесь'], [34.24, 'из'], [34.42, 'здания.'],
  [34.88, 'Лучше'], [35.2, 'всего'], [35.36, 'спускаться'], [35.84, 'по'], [35.98, 'лестнице,'], [36.56, 'ведь'], [36.66, 'лифт'], [36.94, 'может'], [37.1, 'быть'], [37.32, 'повреждён.'],
  [38.0, 'И'], [38.16, 'поздравляю,'], [38.68, 'вы'], [38.78, 'пережили'], [39.14, 'землетрясение!']];
const KEY = new Set(['мощное', 'землетрясение,', 'выбежать', 'дома.', 'качаться', 'люстра,', 'хрупкая', 'посуда', 'падать', 'разбиваться', 'паниковать.', 'фильмах', 'герой', 'дверной', 'проход', 'выживает,', 'жизни', 'работает.',
  'первый.', 'Быстро', 'прочный', 'стол', 'заберитесь', 'второй.', 'Крепко', 'схватитесь', 'ножки', 'сдвинуться', 'покинуть', 'здание,', 'толчки', 'обломки', 'осколки', 'серьёзный', 'вред.',
  'третий.', 'Дождитесь', 'основных', 'повторных', 'толчков.', 'подпишитесь', 'канал', 'медленно', 'лестнице,', 'лифт', 'повреждён.', 'поздравляю,', 'пережили', 'землетрясение!']);

export class QuakeHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 41.0, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    if (t > 32.05 && t < 33.35) return; // the phone UI covers the subtitle zone
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,!]+$/, '');
    this.text(disp, this.W / 2, this.H * this.subY, S, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  // seismograph panel: scrolling trace of amp(t)
  seismo(x, y, k, t, amp, label) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; const w = 640, h = 230;
    g.save(); g.translate(x, y); g.scale(sc, sc); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 8, -h / 2 + 10, w, h, 28); g.fill();
    g.fillStyle = '#fffdf4'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 28); g.fill(); g.stroke();
    g.save(); g.beginPath(); g.roundRect(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24, 18); g.clip(); g.strokeStyle = 'rgba(60,120,200,0.18)'; g.lineWidth = 2; for (let i = -6; i < 7; i++) { g.beginPath(); g.moveTo(i * 50 - ((t * 120) % 50), -h / 2); g.lineTo(i * 50 - ((t * 120) % 50), h / 2); g.stroke(); } g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(w / 2, 0); g.stroke();
    g.strokeStyle = '#e8302a'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); const N = 160; for (let i = 0; i <= N; i++) { const u = i / N; const tt = t - (1 - u) * 2.6; const a = amp(tt); const yy = -Math.sin(tt * 61 + Math.sin(tt * 17) * 3) * a * 95 * (0.6 + 0.4 * Math.sin(tt * 23 + 1)); const xx = -w / 2 + 20 + u * (w - 70); i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke();
    const a = amp(t); const yy = -Math.sin(t * 61 + Math.sin(t * 17) * 3) * a * 95 * (0.6 + 0.4 * Math.sin(t * 23 + 1)); g.fillStyle = '#111'; g.beginPath(); g.arc(w / 2 - 50, yy, 10, 0, 7); g.fill(); g.restore(); g.restore();
    if (label) this.text(label[0], x, y - (h / 2 + 46) * sc, 52 * s, label[1], { scale: easeOutBack(clamp(k * 3), 2) }); }
  lock(x, y, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.4) * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.lineWidth = 14; g.strokeStyle = '#111'; g.beginPath(); g.arc(0, -30, 30, Math.PI, 0); g.stroke(); g.lineWidth = 8; g.strokeStyle = '#d8d8d8'; g.stroke();
    g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 7; g.beginPath(); g.roundRect(-44, -32, 88, 70, 14); g.fill(); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); g.fillRect(-4, 0, 8, 20); g.restore(); }
  magnitude(x, y, k, t) { if (k <= 0) return; const s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2); const g = this.g; g.save(); g.translate(x + Math.sin(t * 47) * 4 * s, y + Math.sin(t * 53) * 3 * s); g.rotate(0.06); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-210 + 6, -64 + 8, 420, 128, 26); g.fill(); g.fillStyle = '#e8302a'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-210, -64, 420, 128, 26); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.font = '800 70px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('9 БАЛЛОВ', 0, 4); g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const P = (v) => this.proj(c.bld.localToWorld(v.clone()), cam); const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const Hd = (up = 0.3) => { const ch = c.hero; ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); const u = V(0, (0.3 + up), 0).applyQuaternion(ch.head.getWorldQuaternion(new THREE.Quaternion())).multiplyScalar(ch.group.scale.y); return this.proj(v.add(u), cam); };
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const pop = (t0, d = 0.6) => seg(t, t0, t0 + d);
    // ---- hook ----
    { const k = win(0.2, 2.3, 0.15); if (k > 0) { this.text('МОЩНОЕ', W / 2, Hh * 0.085, 96 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17, rot: Math.sin(t * 40) * 0.02 }); this.text('ЗЕМЛЕТРЯСЕНИЕ!', W / 2, Hh * 0.085 + 100 * s, 92 * s, '#ff5a4a', { scale: easeOutBack(clamp((t - 1.28) * 4), 2), stroke: 0.17, rot: -0.03 + Math.sin(t * 37) * 0.02 }); } }
    { const k = win(1.3, 2.3, 0.15); this.magnitude(W * 0.68, Hh * 0.3, k, t); }
    if (t > 2.4 && t < 3.25) { const [x, y] = Hd(0.45); this.exclaim(x, y, seg(t, 2.4, 2.6), 0.9); }
    { const k = pop(3.28, 0.7); if (k > 0 && k < 1) this.boom('БА-БАХ!', W * 0.3, Hh * 0.68, k, 200); }
    { const k = pop(3.62, 0.55); if (k > 0 && k < 1) { const [x, y] = Hd(0.4); this.boom('БОНК!', x + 120 * s, y - 40 * s, k, 130, '#ffffff'); } }
    if (t > 3.7 && t < 4.22) { const [x, y] = Hd(-0.1); this.dizzy(x, y, t, seg(t, 3.7, 3.85)); }
    { const k = win(3.7, 4.22, 0.05); if (k > 0) { this.stamp('НЕ ВЫБЕГАЙТЕ!', k, '#e8302a', 0.2, 100, -0.08); } }
    // ---- rewind ----
    if ((t > 4.22 && t < 4.64) || (t > 15.2 && t < 15.55)) this.text('◀◀ ПЕРЕМОТКА', W / 2, Hh * 0.47, 80 * s, '#ffffff', { alpha: Math.sin(t * 30) > -0.3 ? 1 : 0.4 });
    // ---- signs: chandelier, dishes, panic ----
    { const k = win(5.5, 6.5); if (k > 0) { const ch = c.AU.chand; const v = V(0, -0.5, 0); ch.localToWorld(v); const p = this.proj(v, cam); this.callout('ЛЮСТРА КАЧАЕТСЯ', p[0], p[1], W * 0.5, Hh * 0.13, k, { size: 50 }); } }
    if (t > 5.6 && t < 6.5) { const [x, y] = Hd(0.4); this.question(x + 60 * s, y, seg(t, 5.6, 6.0), 0.8); }
    { const k = win(7.16, 9.1); if (k > 0) { const p = P(V(-4.0, F2 + 1.4, Q.ZB + 0.25)); this.callout('ХРУПКАЯ ПОСУДА', p[0], p[1], W * 0.52, Hh * 0.13, k, { size: 50 }); } }
    for (const [tb, x, z] of [[8.2, -4.4, -3.2], [8.45, -3.6, -3.0], [8.7, -4.1, -3.3]]) { const k = pop(tb, 0.5); if (k > 0 && k < 1) { const p = P(V(x, F2 + 0.1, z)); this.boom('ДЗЫНЬ!', p[0], p[1] - 60 * s, k, 110, '#ffffff'); } }
    if (t > 9.2 && t < 10.3) { const [x, y] = Hd(0.1); this.sweat(x + 60 * s, y - 40 * s, (t - 9.2) * 1.3, 1); this.sweat(x - 60 * s, y - 40 * s, (t - 9.2) * 1.3 + 0.3, -1); }
    { const k = win(9.54, 10.6, 0.1); if (k > 0) { this.stamp('НЕ ПАНИКУЙТЕ!', k, '#e8302a', 0.2, 96, -0.07); } }
    { const k = win(10.3, 10.6, 0.08); if (k > 0) this.bubble('ВДОХ... ВЫДОХ', W * 0.5, Hh * 0.34, k, [-1, 1]); }
    // ---- cinema ----
    { const k = c.sc === 'film' ? Math.min(seg(t, 10.62, 10.75), 1 - seg(t, 13.68, 13.76)) : 0; this.letterbox(t, k); if (k > 0) { this.clapper(W * 0.2, Hh * 0.17, seg(t, 10.66, 11.1), t); if (t > 13.2) this.text('★★★★★', W * 0.7, Hh * 0.165, 64 * s, '#ffd21f', { scale: easeOutBack(seg(t, 13.26, 13.55), 2), stroke: 0.12 }); } }
    { const k = win(12.54, 13.7, 0.1); if (k > 0) { const p = P(V(Q.PX0 - 0.02, F2 + 1.5, Q.DZ1 + 0.04)); this.callout('ДВЕРНОЙ ПРОХОД', p[0], p[1], W * 0.72, Hh * 0.3, k, { size: 48 }); } }
    // ---- reality ----
    { const k = win(13.78, 14.5, 0.1); if (k > 0) this.stamp('В РЕАЛЬНОСТИ', k, '#2a7ad8', 0.14, 78, -0.05); }
    { const k = pop(c.doorHitT, 0.5); if (k > 0 && k < 1) { const [x, y] = Hd(-0.2); this.boom('БАМ!', x - 80 * s, y, k, 130, '#ffffff'); } }
    { const k = pop(14.54, 0.5); if (k > 0 && k < 1) { const [x, y] = Hd(0.4); this.boom('БОНК!', x + 110 * s, y - 50 * s, k, 120, '#ffffff'); } }
    if (t > 14.6 && t < 15.2) { const [x, y] = Hd(-0.1); this.dizzy(x, y, t, seg(t, 14.6, 14.75)); }
    { const k = win(14.6, 15.2, 0.05); if (k > 0) { this.stamp('НЕ РАБОТАЕТ!', k, '#e8302a', 0.2, 100, -0.08); } }
    { const k = win(15.45, 16.3, 0.1); if (k > 0) this.title('ЛУЧШЕ ТАК:', Hh * 0.13, k, 104, '#ffd21f'); }
    // ---- step 1 ----
    this.step(1, 'ПОД СТОЛ', t, 16.32, 19.12);
    { const k = win(17.52, 18.9); if (k > 0) { const p = P(V(Q.TX + 0.3, F2 + Q.TH + 0.02, Q.TZ)); this.callout('ПРОЧНЫЙ СТОЛ', p[0], p[1], W * 0.6, Hh * 0.28, k, { size: 52, color: '#7ed957' }); } }
    // ---- step 2 ----
    this.step(2, 'ДЕРЖИТЕ НОЖКИ', t, 19.16, 22.8);
    { const k = win(20.2, 22.75); if (k > 0) { for (const sx of [-1, 1]) { const p = P(V(Q.TX + sx * (Q.TW / 2 - 0.08), F2 + 0.42, Q.TZ + Q.TD / 2 - 0.08)); this.ringDashed(p[0], p[1], 70 * s, 70 * s, t, k, '#ffd21f'); } } }
    { const k = win(21.74, 22.75); if (k > 0) { const p = P(V(Q.TX, F2 + Q.TH + 0.05, Q.TZ)); this.lock(p[0], p[1] - 90 * s, k); this.text('НЕ СДВИНЕТСЯ', p[0], Math.max(p[1] - 190 * s, Hh * 0.2), 56 * s, '#7ed957', { scale: easeOutBack(clamp(k * 3), 2) }); } }
    // ---- stay inside ----
    { const k = win(22.85, 25.3, 0.15); if (k > 0) { this.stamp('НЕ ВЫХОДИТЕ!', k, '#e8302a', 0.12, 96, -0.06); this.cross(W * 0.82, Hh * 0.62, seg(t, 23.4, 23.7) * (1 - seg(t, 25.0, 25.3)), 60); } }
    { const k = win(24.3, 25.3, 0.12); if (k > 0) this.text('ПОКА ТРЯСЁТ', W / 2, Hh * 0.21 + Math.sin(t * 50) * 4 * s, 70 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2) }); }
    { const k = win(26.02, 28.5); if (k > 0) { const p = P(V(Q.TX + 0.2, F2 + Q.TH + 0.1, Q.TZ)); this.callout('ОБЛОМКИ', p[0], p[1], W * 0.28, Hh * 0.13, k, { size: 54, color: '#ff8a6a' }); } }
    { const k = win(26.5, 28.5); if (k > 0) { const p = P(V(0.2, F2 + 0.05, -3.2)); this.callout('ОСКОЛКИ', p[0], p[1], W * 0.72, Hh * 0.23, k, { size: 54, color: '#8ad8ff' }); } }
    { const k = win(27.8, 28.55, 0.1); if (k > 0) this.stamp('ОПАСНО!', k, '#e8302a', 0.36, 100, 0.06); }
    // ---- step 3: wait ----
    this.step(3, 'ЖДИТЕ', t, 28.62, 32.0);
    { const k = win(29.3, 31.95); if (k > 0) { const lab = t < 30.9 ? ['ОСНОВНЫЕ', '#ff5a4a'] : t < 31.55 ? ['ПОВТОРНЫЕ', '#ffa84a'] : ['ТИШИНА', '#7ed957']; this.seismo(W * 0.5, Hh * 0.34, k, t, c.amp, t > 30.38 ? lab : null); if (t > 31.6) this.check(W * 0.5 + 250 * s, Hh * 0.34 - 80 * s, seg(t, 31.6, 31.85), 50); } }
    // ---- subscribe ----
    { const k = win(32.05, 33.35, 0.15); this.phoneUI(t, k, 32.86); }
    { const k = win(33.4, 34.85); if (k > 0) this.title('МЕДЛЕННО', Hh * 0.13, k, 88, '#ffffff', 'ОСТОРОЖНО, ОСКОЛКИ!'); }
    // ---- stairs / lift ----
    { const k = win(35.4, 36.6); if (k > 0) { const pts = [V(2.45, F2 + 0.15, -2.3), V(3.6, 2.4, -2.3), V(4.6, 1.65, -2.3), V(4.9, 1.65, -1.65), V(3.6, 0.95, -1.62), V(2.8, 0.3, -1.62)].map((v) => P(v)); this.arrowDashed(pts, t * 2, k, '#7ed957'); this.check(W * 0.18, Hh * 0.2, seg(t, 35.98, 36.2), 55); this.text('ЛЕСТНИЦА', W * 0.18 + 210 * s, Hh * 0.2, 56 * s, '#7ed957', { scale: easeOutBack(seg(t, 35.98, 36.3), 2) }); } }
    { const k = win(36.66, 38.0, 0.1); if (k > 0) { const p = P(V(2.2, 1.0, Q.ZB)); this.cross(p[0], p[1], seg(t, 36.66, 36.9) * (1 - seg(t, 37.45, 37.65)), 70); this.callout('ЛИФТ', p[0], p[1] - 160 * s, W * 0.28, Hh * 0.16, k * (1 - seg(t, 37.45, 37.65)), { size: 56, color: '#ff8a6a' }); if (t > 37.3) this.text('МОЖЕТ БЫТЬ ПОВРЕЖДЁН', W * 0.5, Hh * 0.23, 46 * s, '#ffffff', { scale: easeOutBack(seg(t, 37.32, 37.6), 2) }); } }
    // ---- outro ----
    { const k = win(38.16, 42.2); if (k > 0) { this.title('ВЫ ПЕРЕЖИЛИ', Hh * 0.08, k, 82, '#ffffff'); this.title('ЗЕМЛЕТРЯСЕНИЕ!', Hh * 0.08 + 96 * s, seg(t, 39.14, 39.45), 86, '#ffd21f'); this.confetti(t, 38.3, k); } }
    { const k = win(40.4, 42.2); if (k > 0) this.stamp('ВЫЖИЛ!', k, '#2a9a3a', 0.3, 120, -0.12); }
    this.subtitles(t); this.end();
  }
}
for (const k of ['stamp', 'step', 'cross', 'check', 'ringDashed', 'letterbox', 'clapper', 'phoneUI', 'finger', 'heart', 'confetti', 'boom', 'bubble', 'arrowDown']) QuakeHUD.prototype[k] = LiftHUD.prototype[k];
