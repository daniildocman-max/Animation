// Overlay for «Два муравейника»: word-by-word subtitles, hook title, rewind, callouts (ПОЛЯНА / ЕДА / ВОДА / СКЛАД / ВЕРШИНА),
// strength bar, «ХА-ХА», stamps (ГЛУПЦЫ? / ЗАТОПЛЕНО! / СУХО!), rulers, dashed water arrows, finale title + confetti.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.00, 'Однажды'], [0.48, 'две'], [0.64, 'колонии'], [0.96, 'муравьёв'], [1.34, 'решили'], [1.68, 'построить'], [2.04, 'себе'], [2.40, 'новые'], [2.70, 'муравейники.'], [3.62, 'Первая'], [3.82, 'выбрала'], [4.20, 'чистую'], [4.64, 'поляну,'], [4.98, 'рядом'], [5.16, 'с'], [5.34, 'которой'], [5.52, 'было'], [5.78, 'много'], [6.04, 'еды'], [6.38, 'и'], [6.50, 'воды.'],
  [6.94, 'Муравьи'], [7.32, 'быстро'], [7.64, 'вырыли'], [7.94, 'глубокие'], [8.32, 'тоннели'], [8.64, 'и'], [8.78, 'обустроили'], [9.24, 'огромный'], [9.74, 'подземный'], [10.14, 'склад,'], [10.50, 'куда'], [10.66, 'начали'], [11.00, 'сносить'], [11.40, 'припасы.'],
  [12.12, 'Вторая'], [12.30, 'же'], [12.48, 'колония'], [12.78, 'выбрала'], [13.10, 'место'], [13.38, 'на'], [13.58, 'вершине'], [13.98, 'холмика.'], [14.54, 'Из-за'], [14.84, 'этого'], [15.06, 'муравьям'], [15.44, 'приходилось'], [15.84, 'носить'], [16.30, 'каждую'], [16.70, 'крошку'], [17.02, 'еды'], [17.26, 'в'], [17.44, 'гору,'], [17.72, 'тратя'], [17.94, 'гораздо'], [18.26, 'больше'], [18.50, 'сил.'],
  [18.84, 'Первая'], [19.12, 'колония'], [19.48, 'считала'], [19.78, 'их'], [19.98, 'глупцами,'], [20.70, 'ведь'], [20.86, 'сами'], [21.10, 'они'], [21.24, 'уже'], [21.58, 'быстро'], [21.84, 'сделали'], [22.18, 'огромные'], [22.54, 'запасы'], [23.04, 'и'], [23.14, 'могли'], [23.38, 'спокойно'], [23.80, 'отдыхать,'], [24.22, 'пока'], [24.38, 'соседи'], [24.78, 'продолжали'], [25.42, 'работать.'],
  [25.90, 'Но'], [26.04, 'вскоре'], [26.44, 'начался'], [26.86, 'сильный'], [27.24, 'ливень.'], [27.54, 'Вода'], [27.80, 'быстро'], [28.10, 'затопила'], [28.58, 'первый'], [28.84, 'муравейник,'], [29.52, 'уничтожив'], [29.88, 'запасы'], [30.44, 'и'], [30.80, 'обрушив'], [31.16, 'большую'], [31.50, 'часть'], [31.72, 'тоннелей.'],
  [32.38, 'А'], [32.50, 'вот'], [32.62, 'вторая'], [32.84, 'колония'], [33.16, 'даже'], [33.36, 'не'], [33.54, 'пострадала,'], [34.22, 'ведь'], [34.34, 'благодаря'], [34.80, 'умному'], [35.16, 'расположению'], [35.70, 'на'], [35.88, 'возвышенности'], [36.56, 'вода'], [36.84, 'просто'], [37.02, 'не'], [37.18, 'добралась'], [37.56, 'до'], [37.68, 'них.'],
  [37.96, 'И'], [38.18, 'теперь'], [38.44, 'долгий'], [38.80, 'усердный'], [39.24, 'труд'], [39.42, 'наконец'], [39.92, 'окупился.'], [40.76, 'Буду'], [40.88, 'рад'], [41.00, 'подписке.']];
const KEY = new Set(['две', 'колонии', 'муравьёв', 'муравейники.', 'чистую', 'поляну,', 'еды', 'воды.', 'быстро', 'глубокие', 'тоннели', 'огромный', 'подземный', 'склад,', 'припасы.', 'вершине', 'холмика.', 'крошку', 'гору,', 'больше', 'сил.',
  'глупцами,', 'огромные', 'запасы', 'отдыхать,', 'работать.', 'сильный', 'ливень.', 'затопила', 'муравейник,', 'уничтожив', 'обрушив', 'тоннелей.', 'пострадала,', 'умному', 'возвышенности', 'добралась', 'долгий', 'усердный', 'труд', 'окупился.', 'подписке.']);

export class AntsHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 42.4, subY: 0.785 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 86 * this.s; const w = p.words[0]; const disp = w.replace(/[.,!]+$/, '');
    this.text(disp, this.W / 2, this.H * this.subY, S, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  boom(str, x, y, k, r = 150, col = '#ffd21f', tc = '#e8302a') { if (k <= 0 || k >= 1) return; this.burst(x, y, r * this.s, k, col); const sc = easeOutBack(clamp(k * 4), 2.4) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1); this.text(str, x, y, r * 0.4 * this.s, tc, { scale: sc, stroke: 0.14, rot: -0.1 }); }
  cross(x, y, k, r = 50) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineCap = 'round'; for (const [w, c] of [[30, '#111'], [18, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  check(x, y, k, r = 60) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(6, 8, r, 0, 7); g.fill(); g.fillStyle = '#7ed957'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.lineCap = 'round'; g.lineWidth = 16; g.beginPath(); g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.5, -r * 0.35); g.stroke(); g.restore(); }
  counter(x, y, k, str, col = '#ffd21f', size = 110) { if (k <= 0) return; const sc = easeOutBack(clamp(k * 3), 2.4); this.text(str, x, y, size * this.s, col, { scale: sc, stroke: 0.17, rot: -0.06 }); }
  rewind(t, k) { if (k <= 0) return; const g = this.g, s = this.s; const x = 90 * s, y = 150 * s; g.save(); g.globalAlpha = k;
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; for (const dx of [0, 50]) { g.beginPath(); g.moveTo(x + dx * s, y); g.lineTo(x + (dx + 50) * s, y - 34 * s); g.lineTo(x + (dx + 50) * s, y + 34 * s); g.closePath(); g.fill(); g.stroke(); } g.restore();
    this.text('ПЕРЕМОТКА', x + 125 * s, y, 58 * s, '#ffffff', { align: 'left', alpha: k * (Math.sin(t * 12) > -0.3 ? 1 : 0.5) }); }
  ruler(x, y0, y1, k, label, col = '#ffd21f') { if (k <= 0) return; const g = this.g, s = this.s; const yy = lerp(y0, y1, smooth(clamp(k * 1.5))); g.save(); g.lineCap = 'round'; for (const [w, c] of [[14 * s, '#111'], [7 * s, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, yy); g.moveTo(x - 22 * s, y0); g.lineTo(x + 22 * s, y0); g.moveTo(x - 22 * s, yy); g.lineTo(x + 22 * s, yy); g.stroke(); } g.restore();
    if (k > 0.5) this.text(label, x + 34 * s, (y0 + yy) / 2, 54 * s, col, { align: 'left', scale: easeOutBack(seg(k, 0.5, 0.8), 2) }); }
  zzz(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 0.7 + i / 3) % 1; this.text('Z', x + (u * 60 + i * 10) * s, y - u * 120 * s, (36 + i * 10) * s, '#ffffff', { alpha: k * Math.sin(u * Math.PI), rot: -0.2 }); } }
  note(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 0.8 + i / 3) % 1; this.text(i % 2 ? '♫' : '♪', x + Math.sin(t * 3 + i * 2) * 30 * s + i * 30 * s, y - u * 140 * s, 60 * s, ['#ffd21f', '#7ed957', '#4ac8ff'][i], { alpha: k * Math.sin(u * Math.PI) }); } }
  // strength bar «СИЛЫ» (v 0..1)
  bar(x, y, k, v, label) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(8, 10, 400, 120, 28); g.fill(); g.fillStyle = '#fff6e0'; g.strokeStyle = '#111'; g.lineWidth = 7; g.beginPath(); g.roundRect(0, 0, 400, 120, 28); g.fill(); g.stroke();
    g.fillStyle = '#111'; g.font = '800 40px Mont'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(label, 26, 34);
    g.fillStyle = '#ddd'; g.beginPath(); g.roundRect(24, 62, 352, 38, 14); g.fill(); const c = v > 0.5 ? '#7ed957' : v > 0.25 ? '#ffd21f' : '#ff4a3a'; g.fillStyle = c; g.beginPath(); g.roundRect(24, 62, Math.max(20, 352 * v), 38, 14); g.fill(); g.lineWidth = 5; g.beginPath(); g.roundRect(24, 62, 352, 38, 14); g.stroke(); g.restore(); }
  confetti(t, t0, k) { if (k <= 0) return; const g = this.g, W = this.W, H = this.H, s = this.s; const cols = ['#ffd21f', '#e8302a', '#3aa8ff', '#7ed957', '#ff8ad8']; for (let i = 0; i < 70; i++) { const u = (t - t0) * (0.35 + hash(i) * 0.3); if (u < 0) continue; const x = W * hash(i * 3) + Math.sin(t * 3 + i) * 30 * s, y = -40 * s + u * H * 0.9 + hash(i * 5) * 80 * s; if (y > H) continue; g.save(); g.globalAlpha = k; g.translate(x, y); g.rotate(t * 5 + i); g.fillStyle = cols[i % 5]; g.fillRect(-10 * s, -5 * s, 20 * s, 10 * s); g.restore(); } }
  speedLines(k, t) { if (k <= 0) return; const g = this.g, W = this.W, H = this.H, s = this.s; g.save(); g.globalAlpha = 0.5 * k; g.strokeStyle = '#fff'; g.lineCap = 'round';
    for (let i = 0; i < 26; i++) { const a = hash(i) * Math.PI * 2; const ph = (t * 2.6 + hash(i * 7)) % 1; const r0 = (0.32 + ph * 0.6) * H * 0.6, r1 = r0 + (60 + hash(i * 5) * 120) * s; g.lineWidth = (3 + hash(i) * 5) * s; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * r0, H * 0.45 + Math.sin(a) * r0); g.lineTo(W / 2 + Math.cos(a) * r1, H * 0.45 + Math.sin(a) * r1); g.stroke(); } g.restore(); }
  badge(str, x, y, k, bg, fg = '#111', size = 46) { if (k <= 0) return; const g = this.g, s = this.s; const S = size * s; const sc = easeOutBack(clamp(k * 3), 2.2); g.save(); g.translate(x, y); g.scale(sc, sc); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.9, h = S * 1.45;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 5 * s, -h / 2 + 7 * s, w, h, h * 0.5); g.fill(); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h * 0.5); g.fill(); g.stroke(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s, W = this.W, Hh = this.H;
    const win = (a, b, fade = 0.2) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const head = (ch, up = 0.75) => { ch.group.updateMatrixWorld(true); return this.proj(ch.head.localToWorld(new THREE.Vector3(0, 0.3 + up, 0)), cam); };
    const P = (v) => this.proj(v, cam);
    // ---- hook ----
    { const k = seg(t, 0.12, 0.7); if (c.dropPt) this.boom('ПЛЮХ!', Math.min(Math.max(c.dropPt[0] + 60 * s, 190 * s), this.W - 190 * s), c.dropPt[1] - 170 * s, k, 150, '#7fd8ff', '#ffffff'); }
    { const k = win(0.35, 2.95, 0.12); if (k > 0) { this.text('ДВА', W / 2, Hh * 0.095, 100 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('МУРАВЕЙНИКА', W / 2, Hh * 0.095 + 108 * s, 112 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.25), 2), stroke: 0.17, rot: -0.02 }); } }
    if (t > 0.5 && t < 1.6 && c.h1) { const [x, y] = head(c.h1, 0.4); this.exclaim(x, y, seg(t, 0.5, 0.8), 1.0); }
    { const k = win(1.9, 2.95, 0.12); if (k > 0) { if (c.hookA) this.badge('НИЗИНА', c.hookA[0], c.hookA[1], seg(t, 1.9, 2.2), '#4a9aff', '#ffffff'); if (c.hookB) this.badge('ХОЛМ', c.hookB[0], c.hookB[1], seg(t, 2.05, 2.35), '#ffd21f'); } }
    { const k = win(2.15, 2.95, 0.1); if (k > 0) this.text('КТО ПРАВ?', W / 2, Hh * 0.33, 78 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17, rot: 0.03 }); }
    if (t > 2.95 && t < 3.6) this.rewind(t, smooth(seg(t, 2.95, 3.05)) * (1 - seg(t, 3.5, 3.6)));
    // ---- clearing, food, water ----
    { const k = win(4.5, 6.0, 0.15); if (k > 0 && c.clearPt) this.callout('ЧИСТАЯ ПОЛЯНА', c.clearPt[0], c.clearPt[1], W * 0.5, Hh * 0.2, seg(t, 4.5, 5.0), { size: 48 }); }
    { const k = win(5.95, 6.9, 0.15); if (k > 0 && c.foodPt) this.callout('ЕДА', c.foodPt[0], c.foodPt[1], W * 0.25, Hh * 0.22, seg(t, 5.95, 6.4), { size: 52 }); }
    { const k = win(6.4, 6.95, 0.12); if (k > 0 && c.waterPt) this.callout('ВОДА', c.waterPt[0], c.waterPt[1], W * 0.74, Hh * 0.18, seg(t, 6.4, 6.8), { size: 52, color: '#7fd8ff' }); }
    // ---- digging ----
    if (t > 7.25 && t < 8.0) this.speedLines(win(7.25, 8.0, 0.2), t);
    { const k = win(7.9, 9.2, 0.15); if (k > 0 && c.surfPt && c.deepPt) this.ruler(W * 0.12, c.surfPt[1], c.deepPt[1], seg(t, 7.9, 8.5), 'ГЛУБОКО', '#ffd21f'); }
    { const k = win(8.3, 9.3, 0.15); if (k > 0 && c.tunPt) this.callout('ТОННЕЛИ', c.tunPt[0], c.tunPt[1], W * 0.72, Hh * 0.3, seg(t, 8.3, 8.8), { size: 48 }); }
    { const k = win(9.9, 11.0, 0.15); if (k > 0 && c.storePt) this.callout('СКЛАД', c.storePt[0], c.storePt[1], W * 0.68, Hh * 0.2, seg(t, 9.9, 10.4), { size: 54 }); }
    { const k = win(10.9, 12.05, 0.15); if (k > 0) { this.counter(W * 0.5, Hh * 0.14, k, '×' + c.n1, '#ffd21f', 120); this.text('ПРИПАСОВ', W * 0.5, Hh * 0.14 + 96 * s, 52 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2) }); } }
    // ---- hill ----
    { const k = win(12.15, 13.5, 0.12); if (k > 0) { if (c.plainPt && c.plainPt[0] > 0 && c.plainPt[0] < W) this.badge('НИЗИНА', c.plainPt[0], c.plainPt[1] - 60 * this.s, seg(t, 12.15, 12.45), '#4a9aff', '#ffffff'); if (c.hillTopPt && t > 12.9) this.badge('ХОЛМ', c.hillTopPt[0], c.hillTopPt[1] - 70 * this.s, seg(t, 12.9, 13.2), '#ffd21f'); } }
    { const k = win(33.6, 34.35, 0.12); if (k > 0 && c.roomPt) { this.callout('КОМНАТЫ', c.roomPt[0], c.roomPt[1], W * 0.3, Hh * 0.62, seg(t, 33.6, 33.9), { size: 50 }); } }
    { const k = win(13.5, 14.55, 0.15); if (k > 0 && c.topPt) this.callout('ВЕРШИНА', c.topPt[0], c.topPt[1], W * 0.34, Hh * 0.17, seg(t, 13.5, 14.0), { size: 54 }); }
    { const k = win(15.0, 18.9, 0.2); if (k > 0) this.bar(W * 0.05, Hh * 0.06, k, lerp(1, 0.12, smooth(seg(t, 15.4, 18.6))), 'СИЛЫ'); }
    if (t > 15.6 && t < 18.9 && c.h2) { const [x, y] = head(c.h2, 0.25); this.sweat(x, y, (t - 15.6) * 0.9, 1); }
    { const k = win(17.3, 18.9, 0.2); if (k > 0 && c.slopeA && c.slopeB) this.arrowDashed([c.slopeA, c.slopeB], t * 1.2, k, '#ffd21f'); }
    { const k = win(17.95, 18.9, 0.12); if (k > 0) this.counter(W * 0.72, Hh * 0.3, k, '×3 СИЛ', '#ff6a4a', 84); }
    // ---- mocking ----
    if (c.laughers && t > 18.95 && t < 20.65) c.laughers.forEach((ch, i) => { const [x, y] = head(ch, 0.3); const k = seg(t, 19.0 + i * 0.12, 19.3 + i * 0.12) * (1 - seg(t, 20.45, 20.65)); this.text('ХА-ХА!', x + (i - 1) * 30 * s, y - Math.abs(Math.sin(t * 12 + i)) * 14 * s, 54 * s, '#ffffff', { scale: easeOutBack(k, 2.4), rot: -0.15 + i * 0.12 }); });
    { const k = win(19.95, 20.7, 0.12); if (k > 0) this.stamp('ГЛУПЦЫ!', k, '#e8302a', 0.24, 112, -0.08); }
    // ---- huge supplies, rest ----
    { const k = win(21.5, 23.0, 0.15); if (k > 0) { this.counter(W * 0.5, Hh * 0.13, k, '×' + c.n1, '#ffd21f', 128); this.text('ЗАПАСЫ', W * 0.5, Hh * 0.13 + 100 * s, 56 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2) }); } }
    if (t > 23.4 && t < 25.9 && c.h1) { const [x, y] = head(c.h1, 0.2); this.note(x + 60 * s, y, t, win(23.4, 24.3, 0.2)); }
    { const k = win(23.6, 24.3, 0.12); if (k > 0) this.badge('ОТДЫХ', W * 0.5, Hh * 0.17, seg(t, 23.6, 23.9), '#7ed957', '#111', 64); }
    if (c.workers && t > 24.5 && t < 25.9) c.workers.forEach((ch) => { const [x, y] = head(ch, 0.25); this.sweat(x, y, (t - 24.5) * 0.9, 1); });
    // ---- rain, flood ----
    { const k = seg(t, 26.84, 27.4); if (c.facePt) this.boom('ПЛЮХ!', Math.min(Math.max(c.facePt[0] - 120 * s, 170 * s), this.W - 170 * s), c.facePt[1] - 160 * s, k, 120, '#7fd8ff', '#ffffff'); }
    { const k = win(27.2, 28.3, 0.15); if (k > 0) this.text('ЛИВЕНЬ!', W / 2, Hh * 0.14, 130 * s, '#7fd8ff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17, rot: -0.04 }); }
    { const k = win(28.8, 29.95, 0.12); if (k > 0) this.stamp('ЗАТОПЛЕНО!', k, '#2a6ad8', 0.16, 104, -0.06); }
    { const k = win(29.85, 30.9, 0.15); if (k > 0 && c.storePt) { this.callout('ЗАПАСЫ', c.storePt[0], c.storePt[1], W * 0.7, Hh * 0.22, seg(t, 29.85, 30.3), { size: 50, color: '#ff5a4a', textCol: '#fff' }); this.cross(c.storePt[0], c.storePt[1], seg(t, 30.1, 30.4), 60); } }
    { const k = seg(t, 30.8, 31.4); if (c.collPt) this.boom('БУХ!', c.collPt[0], c.collPt[1] - 120 * s, k, 160, '#c89a5a', '#ffffff'); }
    // ---- dry hill ----
    { const k = win(33.5, 34.6, 0.15); if (k > 0) this.stamp('СУХО!', k, '#2aa84a', 0.15, 116, -0.06); }
    { const k = win(35.7, 37.9, 0.2); if (k > 0 && c.wlPt && c.topXPt) this.ruler(W * 0.1, c.wlPt[1], c.topXPt[1], seg(t, 35.8, 36.4), 'ВЫШЕ ВОДЫ', '#7fd8ff'); }
    { const k = win(36.5, 37.95, 0.2); if (k > 0 && c.runL && c.runR) { this.arrowDashed(c.runL, t * 1.5, k, '#7fd8ff'); this.arrowDashed(c.runR, t * 1.5, k, '#7fd8ff'); } }
    { const k = win(37.1, 37.95, 0.12); if (k > 0 && c.topXPt) this.check(c.topXPt[0] + 150 * s, c.topXPt[1] - 40 * s, seg(t, 37.15, 37.45), 56); }
    // ---- finale ----
    { const k = win(38.4, 39.85, 0.15); if (k > 0) { this.badge('ДОЛГИЙ', W * 0.3, Hh * 0.15, seg(t, 38.44, 38.7), '#ffffff', '#111', 54); this.badge('УСЕРДНЫЙ', W * 0.7, Hh * 0.15, seg(t, 38.8, 39.05), '#ffffff', '#111', 54); this.badge('ТРУД', W * 0.5, Hh * 0.23, seg(t, 39.24, 39.5), '#ffd21f', '#111', 64); } }
    { const k = win(39.9, 43.6, 0.3); if (k > 0) { this.text('ТРУД', W / 2, Hh * 0.11, 124 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('ОКУПИЛСЯ!', W / 2, Hh * 0.11 + 122 * s, 124 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17, rot: -0.03 }); } }
    this.confetti(t, 39.92, t > 39.92 ? 1 - seg(t, 42.9, 43.5) : 0);
    this.subtitles(t);
    this.end();
  }
}
