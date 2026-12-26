// Overlay for «Зыбучий песок»: subtitles word by word, density scales, buoyancy / weight arrows, step cards, movie frame, hearts.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';
import { HelpHUD } from './help_hud.js';
import { LiftHUD } from './lift_hud.js';

const WORDS = [[0.0, 'Если'], [0.4, 'во'], [0.56, 'время'], [0.76, 'прогулки'], [1.16, 'с'], [1.28, 'девушкой'], [1.74, 'вы'], [1.92, 'увязли'], [2.28, 'в'], [2.36, 'зыбучем'], [2.74, 'песке'], [3.58, 'главное'], [3.76, 'не'], [4.1, 'паникуйте'], [4.86, 'В'], [4.92, 'фильмах'], [5.3, 'часто'], [5.58, 'показывают'], [6.22, 'как'], [6.36, 'люди'], [6.58, 'исчезают'], [7.04, 'под'], [7.2, 'песком'], [7.54, 'за'], [7.8, 'считанные'], [8.16, 'секунды'], [8.78, 'но'], [8.92, 'в'], [9.14, 'реальности'], [9.68, 'всё'], [9.9, 'иначе'], [10.48, 'Плотность'], [10.84, 'зыбучего'], [11.34, 'песка'], [11.7, 'обычно'], [12.12, 'выше'], [12.44, 'плотности'], [12.92, 'человеческого'], [13.64, 'тела'], [14.06, 'поэтому'], [14.38, 'полностью'], [14.84, 'погрузиться'], [15.38, 'в'], [15.44, 'него'], [15.64, 'практически'], [16.24, 'невозможно'], [17.0, 'И'], [17.2, 'вот'], [17.4, 'как'], [17.62, 'спастись'], [18.1, 'в'], [18.28, 'три'], [18.46, 'шага'], [18.88, 'Шаг'], [19.18, 'первый'], [19.7, 'Отклонитесь'], [20.26, 'назад'], [20.74, 'чтобы'], [20.92, 'равномерно'], [21.46, 'распределить'], [21.98, 'вес'], [22.16, 'тела'], [22.52, 'и'], [22.68, 'увеличить'], [23.2, 'площадь'], [23.62, 'опоры'], [23.94, 'Шаг'], [24.28, 'второй'], [24.88, 'Медленно'], [25.22, 'освобождайте'], [25.92, 'ноги'], [26.18, 'по'], [26.44, 'одной'], [27.08, 'осторожно'], [27.42, 'раскачивая'], [28.12, 'их'], [28.4, 'чтобы'], [28.54, 'песок'], [28.92, 'постепенно'], [29.56, 'заполнял'], [30.04, 'освободившееся'], [30.76, 'пространство'], [31.54, 'Шаг'], [31.76, 'третий'], [32.32, 'Когда'], [32.52, 'ноги'], [32.84, 'удалось'], [33.18, 'вытащить'], [33.88, 'плавательными'], [34.3, 'движениями'], [35.0, 'покиньте'], [35.44, 'зыбучий'], [35.9, 'песок'], [36.4, 'И'], [36.64, 'поздравляю'], [37.46, 'вы'], [37.6, 'спасены'], [38.1, 'и'], [38.4, 'можете'], [38.74, 'продолжить'], [39.36, 'свидание']];
const KEY = new Set(['увязли', 'зыбучем', 'песке', 'паникуйте', 'фильмах', 'исчезают', 'секунды', 'реальности', 'иначе', 'Плотность', 'выше', 'тела', 'полностью', 'невозможно', 'спастись', 'три', 'шага', 'Шаг', 'первый', 'второй', 'третий', 'Отклонитесь', 'назад', 'вес', 'площадь', 'опоры', 'Медленно', 'одной', 'раскачивая', 'заполнял', 'вытащить', 'плавательными', 'поздравляю', 'спасены', 'свидание']);

export class QuicksandHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 40.3, subY: 0.79 }); }
  arrow(x, y, dx, dy, k, col = '#7ed957', w = 1) { if (k <= 0) return; const g = this.g, s = this.s, L = Math.hypot(dx, dy) * clamp(k); if (L < 2) return; g.save(); g.translate(x, y); g.rotate(Math.atan2(dy, dx)); const a = 17 * w * s, h = 40 * w * s, q = 38 * w * s;
    g.beginPath(); g.moveTo(0, -a); g.lineTo(L, -a); g.lineTo(L, -h); g.lineTo(L + q, 0); g.lineTo(L, h); g.lineTo(L, a); g.lineTo(0, a); g.closePath(); g.lineJoin = 'round'; g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.stroke(); g.fill(); g.restore(); }
  // balance: sand pan goes down, body pan goes up
  scales(x, y, k, tip) { if (k <= 0) return; const g = this.g, s = this.s, sc = easeOutBack(clamp(k * 3), 1.8) * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.lineCap = 'round'; g.lineJoin = 'round';
    const line = (pts, w, c) => { for (const [ww, cc] of [[w + 10, '#111'], [w, c]]) { g.strokeStyle = cc; g.lineWidth = ww; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); } };
    line([[0, -20], [0, 175]], 16, '#c98d4c'); line([[-80, 178], [80, 178]], 18, '#c98d4c'); const a = 0.2 * tip, R = 250, ex = Math.cos(a) * R, ey = Math.sin(a) * R; line([[-ex, -20 + ey], [ex, -20 - ey]], 14, '#ffd21f'); g.fillStyle = '#e8302a'; g.strokeStyle = '#111'; g.lineWidth = 6; g.beginPath(); g.arc(0, -20, 18, 0, 7); g.fill(); g.stroke();
    for (const [sd, val, lab, col] of [[-1, '≈ 2', 'ПЕСОК', '#d9a45a'], [1, '≈ 1', 'ТЕЛО', '#6ab8ff']]) { const px = sd * ex, py = -20 - sd * ey; g.strokeStyle = '#111'; g.lineWidth = 5; g.beginPath(); g.moveTo(px, py); g.lineTo(px - 85, py + 120); g.moveTo(px, py); g.lineTo(px + 85, py + 120); g.stroke(); g.fillStyle = col; g.lineWidth = 7; g.beginPath(); g.roundRect(px - 108, py + 34, 216, 88, 20); g.fill(); g.stroke();
      g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 50px Mont'; g.fillText(lab, px, py + 80); this.text(val, px, py + 166, 54, '#ffffff', { stroke: 0.18 }); this.text('г/см³', px, py + 214, 36, '#ffffff', { stroke: 0.2 }); } g.restore(); }
  card3(n, str, x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s, sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.rotate(0.03 * Math.sin(t * 3 + n)); g.scale(sc, sc); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(-142, -150, 300, 320, 34); g.fill(); g.fillStyle = ['#ffd21f', '#7ed957', '#5ec8ff'][n - 1]; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-150, -160, 300, 320, 34); g.fill(); g.stroke(); // pictogram
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#111'; g.lineWidth = 24; const L = (...p) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); }; g.fillStyle = '#111'; const hd = (a, b) => { g.beginPath(); g.arc(a, b, 25, 0, 7); g.fill(); };
    if (n === 1) { hd(-72, -62); L([-45, -38], [22, 8], [68, 62]); L([-30, -28], [-68, 12]); } else if (n === 2) { hd(-72, 4); L([-42, 18], [18, 40], [78, 74]); L([18, 40], [58, -10], [88, -62]); } else { hd(-80, 6); L([-50, 16], [80, 20]); L([-34, 14], [-62, -52]); g.lineWidth = 11; g.beginPath(); for (let i = 0; i <= 30; i++) g.lineTo(-105 + i * 7, 66 + Math.sin(i * 0.7 + t * 6) * 9); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 40px Mont'; g.fillText(str, 0, 122); g.fillStyle = '#e8302a'; g.lineWidth = 8; g.beginPath(); g.arc(0, -160, 48, 0, 7); g.fill(); g.stroke(); this.text(String(n), 0, -158, 66, '#fff', { stroke: 0, shadow: false }); g.restore(); }
  rock(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s; for (const d of [-1, 1]) { const a = d * (0.35 + 0.08 * Math.sin(t * 9)); g.save(); g.globalAlpha = k; g.translate(x, y); g.lineCap = 'round'; for (const [w, c] of [[20, '#111'], [11, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w * s; g.beginPath(); g.arc(0, 0, 150 * s, Math.min(0, a * 1.8) + 0.9, Math.max(0, a * 1.8) + 0.9); g.stroke(); } const e = 0.9 + a * 1.8; g.translate(Math.cos(e) * 150 * s, Math.sin(e) * 150 * s); g.rotate(e + d * Math.PI / 2); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(32 * s, 0); g.lineTo(-8 * s, -24 * s); g.lineTo(-8 * s, 24 * s); g.closePath(); g.stroke(); g.fill(); g.restore(); } }

  draw(t, cam, c) {
    this.begin(); const s = this.s, W = this.W, H = this.H; const P = (x, y, z = -0.15) => this.proj(new THREE.Vector3(x, y, z), cam);
    const Hd = (up = 0.3, ch = c.hero) => this.headTop(ch, cam, up); const win = (a, b, f = 0.15) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.25), 1 - seg(t, b - f, b)));
    // hook
    if (t < 0.5) { const [x, y] = P(-0.05, -0.02, 0.5); this.ringDashed(x, y, 190 * s, 46 * s, t, Math.min(1, 0.6 + t * 2)); this.arrow(x, y + 300 * s + 18 * s * Math.sin(t * 30), 0, -190 * s, 1, '#e8302a', 1.4); this.text('СТОЙ!', W * 0.5, H * 0.1, 170 * s, '#ff3a2a', { scale: 1 + 0.05 * Math.sin(t * 40) }); }
    if (t > 0.42) this.boom('ХЛЮП!', W * 0.24, H * 0.13, seg(t, 0.42, 1.25), 215);
    { const o = 1 - seg(t, 3.2, 3.4); this.title('ЗЫБУЧИЙ', H * 0.085, seg(t, 1.72, 1.95) * o, 124, '#ffffff'); this.title('ПЕСОК', H * 0.085 + 128 * s, seg(t, 1.84, 2.1) * o, 140, '#ffd21f'); }
    if (t > 1.9 && t < 3.4) { const [x, y] = Hd(0.1); this.sweat(x + 90 * s, y + 60 * s, seg(t, 1.9, 3.4) * 2); this.sweat(x - 90 * s, y + 60 * s, seg(t, 1.9, 3.4) * 2, -1); }
    this.stamp('НЕ ПАНИКУЙ!', win(4.1, 4.84, 0.08), '#e8302a', 0.17, 118, -0.07);
    // movie
    { const k = t > 4.86 && t < 8.75 ? seg(t, 4.86, 5.0) : 0; this.letterbox(t, k); if (k > 0) { this.clapper(W * 0.2, H * 0.175, seg(t, 4.95, 5.4), t); this.text('КАК В КИНО', W * 0.63, H * 0.17, 74 * s, '#ffd21f', { scale: easeOutBack(seg(t, 5.0, 5.3), 2) }); } }
    for (const [n, a] of [['3', 6.58], ['2', 7.1], ['1', 7.62]]) this.counter(n, W * 0.5, H * 0.27, win(a, a + 0.5, 0.1), n === '1' ? '#ff3a2a' : '#ffffff', 190);
    if (t > 8.12 && t < 8.75) this.text('УТОНУЛ?!', W * 0.5, H * 0.27, 130 * s, '#ff3a2a', { scale: easeOutBack(seg(t, 8.12, 8.35), 2) });
    this.filmTear(t, 8.75); this.stamp('ВСЁ ИНАЧЕ!', win(9.68, 10.42), '#3aa84a', 0.16, 116, -0.06);
    // density
    this.scales(W / 2, H * 0.15, win(10.5, 14.2), smooth(seg(t, 11.7, 12.4)) + 0.14 * Math.sin((t - 12.3) * 9) * Math.exp(-Math.max(0, t - 12.3) * 3) * (t > 12.3 ? 1 : 0));
    { const k = win(14.5, 16.9); if (k) { for (let i = -1; i <= 1; i++) { const [x, y] = P(c.hip.x + i * 0.42, -1.33, 0.3), [, y1] = P(0, -1.05, 0.3); const b = 14 * s * Math.sin(t * 7 + i); this.arrow(x, y + b, 0, y1 - y, k, '#7ed957', 1.1); } const k2 = win(14.1, 16.2); if (k2) this.text('ВЫТАЛКИВАЕТ!', W / 2, H * 0.12, 96 * s, '#7ed957', { scale: easeOutBack(clamp(k2 * 2), 2) }); } }
    this.stamp('НЕВОЗМОЖНО!', win(16.24, 16.98), '#e8302a', 0.115, 116, -0.06);
    if (t > 17.0 && t < 18.9) { const o = 1 - seg(t, 18.72, 18.88); ['НАКЛОН', 'НОГИ', 'ПЛЫВИ'].forEach((q, i) => this.card3(i + 1, q, W * (0.185 + 0.315 * i), H * 0.2, seg(t, 17.6 + i * 0.3, 17.95 + i * 0.3) * o, t)); }
    // step 1
    this.step(1, 'ОТКЛОНИСЬ НАЗАД', t, 18.88, 23.9);
    { const k = win(20.95, 22.55); if (k) { const a = c.headP, b = c.feetP; for (let i = 0; i < 5; i++) { const u = i * 0.21, x = lerp(a.x, b.x, u), y = lerp(a.y, b.y, u) - 0.2; const [px, py] = P(x, y, 0.3); this.arrow(px, py, 0, 62 * s, seg(t, 20.95 + i * 0.1, 21.3 + i * 0.1) * k, '#ffd21f', 0.8); } this.text('ВЕС РАСПРЕДЕЛЁН', W / 2, H * 0.24, 66 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2), 2) }); } }
    { const k = win(22.85, 23.92, 0.08); if (k) { const [x, y] = P(c.hip.x - 0.5, 0, -0.15); const q = smooth(seg(t, 22.9, 23.5)); this.ringDashed(x, y, lerp(90, 390, q) * s, lerp(90, 400, q) * s, t, k, '#7ed957'); this.text('ПЛОЩАДЬ БОЛЬШЕ', W / 2, H * 0.24, 74 * s, '#7ed957', { scale: easeOutBack(clamp(k * 2), 2) }); } }
    // step 2
    this.step(2, 'НОГИ — ПО ОДНОЙ', t, 23.94, 31.5);
    { const k = win(24.95, 26.9); if (k) this.text('МЕДЛЕННО…', W / 2, H * 0.22, 84 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2), 2), rot: 0.02 * Math.sin(t * 3) }); }
    { const k = win(27.1, 28.4); if (k) { const [x, y] = P(c.hip.x + 0.35, c.hip.y - 0.25, 0); this.rock(x, y, t, k); this.text('ПОКАЧИВАЙ', W / 2, H * 0.22, 80 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2), 2) }); } }
    { const k = win(28.55, 30.5); if (k) { const q = c.voidP; const [x, y] = P(q.x, q.y, 0.1); this.callout('ПЕСОК ЗАПОЛНЯЕТ ПУСТОТУ', x, y, W * 0.5, H * 0.24, k, { size: 54 }); } }
    if (t > 30.05 && t < 31.5) { const [x, y] = P(c.toe[0].x, c.toe[0].y + 0.3, 0); this.check(clamp(x, 80 * s, W - 90 * s), y, seg(t, 30.05, 30.25) * (1 - seg(t, 31.35, 31.5)), 50); }
    if (t > 31.1 && t < 31.5) this.text('СВОБОДНЫ!', W * 0.5, H * 0.24, 100 * s, '#7ed957', { scale: easeOutBack(seg(t, 31.1, 31.25), 2) });
    // step 3
    this.step(3, 'ПЛЫВИ К БЕРЕГУ', t, 31.54, 36.35);
    if (t > 33.9 && t < 35.9) { const x1 = -2.55, x0 = c.headP.x - 0.35; if (x0 - x1 > 0.25) { const pts = []; for (let i = 0; i <= 8; i++) { const [x, y] = P(lerp(x0, x1, i / 8), 0.12, 0.55); pts.push([x, y]); } this.arrowDashed(pts, t * 2, win(33.9, 35.9), '#ffd21f'); } }
    // final
    if (t > 36.6) this.confetti(t, 36.6, 1 - seg(t, 39.3, 40.2)); this.stamp('СПАСЁН!', win(37.5, 38.3), '#3aa84a', 0.12, 136, -0.08);
    if (t > 38.6) { const a = Hd(0.1), b = Hd(0.1, c.girl); for (let i = 0; i < 9; i++) { const u = ((t - 38.6) * 0.45 + i / 9) % 1; if ((t - 38.6) * 0.45 + i / 9 < 0.35 + i / 9 * 0.4) continue; this.heart(lerp(a[0], b[0], 0.5) + (hash(i * 3) - 0.5) * 420 * s, Math.min(a[1], b[1]) - u * 420 * s + 40 * s, (24 + hash(i) * 24) * s, Math.min(1, u * 6) * (1 - u)); } }
    this.subtitles(t); this.end();
  }
}
for (const k of ['stamp', 'step', 'check', 'ringDashed', 'letterbox', 'clapper', 'heart', 'confetti', 'boom']) QuicksandHUD.prototype[k] = LiftHUD.prototype[k];
for (const k of ['counter', 'filmTear']) QuicksandHUD.prototype[k] = HelpHUD.prototype[k];
