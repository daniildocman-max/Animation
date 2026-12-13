// Overlay for «Троянский конь»: word-by-word subtitles, hook title, Zzz, «!», ruler «8 М», year counter, stamps, sound words,
// idea bulb + blueprint, callouts, speech bubbles, crossed-out siege icons, final title.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, 'Представьте,'], [0.56, 'что'], [0.86, 'однажды'], [1.2, 'утром'], [1.42, 'вы'], [1.62, 'просыпаетесь,'], [2.28, 'и'], [2.52, 'на'], [2.64, 'пороге'], [2.92, 'своих'], [3.14, 'ворот'], [3.36, 'видите'],
  [3.7, 'огромного'], [4.42, 'деревянного'], [4.9, 'коня.'], [5.2, 'Именно'], [5.5, 'это'], [5.8, 'произошло'], [6.22, 'с'], [6.32, 'жителями'], [6.68, 'Трои.'],
  [6.96, 'Десять'], [7.38, 'лет'], [7.64, 'греки'], [7.92, 'пытались'], [8.22, 'захватить'], [8.64, 'город,'], [8.96, 'но'], [9.3, 'стены'], [9.62, 'Трои'], [9.84, 'были'], [10.08, 'неприступны.'],
  [10.76, 'Тогда-то'], [11.2, 'они'], [11.36, 'и'], [11.5, 'придумали'], [11.78, 'хитроумный'], [12.32, 'план.'],
  [12.52, 'Греки'], [13.04, 'смастерили'], [13.6, 'огромного'], [14.22, 'пустотелого'], [14.74, 'деревянного'], [15.24, 'коня'], [15.56, 'и'], [15.76, 'спрятали'], [16.1, 'внутри'], [16.38, 'своих'], [16.74, 'лучших'], [17.32, 'воинов.'],
  [17.72, 'А'], [18.0, 'сами'], [18.14, 'сделали'], [18.48, 'вид,'], [18.66, 'что'], [18.86, 'отступили.'],
  [19.4, 'Троянцы'], [19.84, 'решили,'], [20.14, 'что'], [20.36, 'враги'], [20.66, 'наконец'], [20.96, 'сдались,'], [21.32, 'и'], [21.5, 'это'], [21.6, 'их'], [21.78, 'прощальный'], [22.2, 'подарок.'],
  [22.6, 'И'], [22.78, 'без'], [22.88, 'лишних'], [23.2, 'мыслей'], [23.58, 'затащили'], [23.98, 'коня'], [24.24, 'за'], [24.36, 'городские'], [24.76, 'стены.'],
  [25.06, 'Но'], [25.28, 'ночью,'], [25.66, 'когда'], [25.86, 'весь'], [26.06, 'город'], [26.28, 'уснул,'], [26.72, 'воины'], [27.06, 'выбрались'], [27.44, 'из'], [27.66, 'коня'], [27.88, 'и'], [28.06, 'открыли'], [28.32, 'ворота'], [28.72, 'для'], [28.98, 'целой'], [29.24, 'армии.'],
  [29.62, 'Так'], [29.9, 'Троя'], [30.14, 'и'], [30.42, 'пала.'], [30.66, 'Не'], [30.86, 'от'], [31.0, 'массивной'], [31.4, 'осады,'], [31.78, 'а'], [31.9, 'из-за'], [32.18, 'огромного'], [32.6, 'стрёмного'], [33.02, 'коня.']];
const KEY = new Set(['утром', 'просыпаетесь,', 'ворот', 'огромного', 'деревянного', 'коня.', 'Трои.', 'Десять', 'лет', 'греки', 'захватить', 'стены', 'неприступны.', 'хитроумный', 'план.',
  'смастерили', 'пустотелого', 'коня', 'спрятали', 'внутри', 'лучших', 'воинов.', 'вид,', 'отступили.', 'Троянцы', 'сдались,', 'прощальный', 'подарок.', 'затащили', 'стены.',
  'ночью,', 'уснул,', 'воины', 'выбрались', 'открыли', 'ворота', 'армии.', 'Троя', 'пала.', 'массивной', 'осады,', 'стрёмного']);

export class TroyHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 34.4, subY: 0.785 }); }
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
  zzz(x, y, t, k, size = 1) { if (k <= 0) return; for (let i = 0; i < 3; i++) { const u = (t * 0.8 + i / 3) % 1; this.text('Z', x + (20 + u * 60) * this.s * size, y - u * 120 * this.s * size, (34 + i * 10) * this.s * size, '#ffffff', { alpha: k * Math.sin(Math.PI * u), rot: -0.2, stroke: 0.18 }); } }
  bubble(str, x, y, k, size = 48, tail = 1) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2); const S = size * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.9, h = S * 1.5;
    g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -h - 30 * s, w, h, h * 0.45); g.moveTo(-14 * s * tail, -32 * s); g.lineTo(0, 0); g.lineTo(18 * s * tail, -32 * s); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.fillRect(-12 * s, -36 * s, 28 * s, 8 * s); g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, -h / 2 - 30 * s + S * 0.05); g.restore(); }
  ruler(x, yTop, yBot, k, label) { if (k <= 0) return; const g = this.g, s = this.s; const u = easeOut(clamp(k * 2)); const y1 = lerp(yBot, yTop, u); g.save(); g.lineCap = 'round';
    for (const [w, c] of [[14 * s, '#111'], [7 * s, '#ffd21f']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, yBot); g.lineTo(x, y1); g.moveTo(x - 26 * s, yBot); g.lineTo(x + 26 * s, yBot); if (u > 0.98) { g.moveTo(x - 26 * s, yTop); g.lineTo(x + 26 * s, yTop); } g.stroke(); }
    g.restore(); if (u > 0.9) this.text(label, x + 40 * s, (yTop + yBot) / 2, 72 * s, '#ffd21f', { align: 'left', scale: easeOutBack(seg(k, 0.45, 0.7), 2), stroke: 0.18 }); }
  counter(x, y, k, str, col = '#ffd21f', size = 110) { if (k <= 0) return; const sc = easeOutBack(clamp(k * 3), 2.4); this.text(str, x, y, size * this.s, col, { scale: sc, stroke: 0.17, rot: -0.06 }); }
  bulb(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.6) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.strokeStyle = '#ffd21f'; g.lineWidth = 10; g.lineCap = 'round'; for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + (i - 3.5) * 0.4; const r0 = 80 + Math.sin(t * 20 + i) * 4; g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0 - 10); g.lineTo(Math.cos(a) * (r0 + 34), Math.sin(a) * (r0 + 34) - 10); g.stroke(); }
    g.fillStyle = '#fff36a'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.arc(0, -10, 56, Math.PI * 0.8, Math.PI * 2.2); g.lineTo(24, 56); g.lineTo(-24, 56); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#9aa0a8'; g.fillRect(-26, 56, 52, 30); g.strokeRect(-26, 56, 52, 30); g.restore(); }
  // parchment with a horse sketch that draws itself
  blueprint(x, y, k, draw) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(-0.05);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-250 + 10, -170 + 12, 500, 340); g.fillStyle = '#f2e2b8'; g.strokeStyle = '#6a4a22'; g.lineWidth = 8; g.fillRect(-250, -170, 500, 340); g.strokeRect(-250, -170, 500, 340);
    for (const sx of [-250, 250]) { g.fillStyle = '#d8c090'; g.beginPath(); g.ellipse(sx, 0, 18, 175, 0, 0, 7); g.fill(); g.stroke(); }
    // sketch: platform, wheels, legs, body, neck, head, little soldiers inside
    const L = [[[-150, 110], [150, 110]], [[-110, 110], [-110, 30]], [[-60, 110], [-60, 30]], [[70, 110], [70, 30]], [[120, 110], [120, 30]], [[-150, 30], [150, 30]], [[-150, 30], [-170, -40]], [[150, 30], [150, -40]], [[-170, -40], [150, -40]],
      [[150, -40], [190, -130]], [[120, -40], [150, -130]], [[150, -130], [230, -110]], [[190, -130], [230, -110]]];
    const n = L.length * clamp(draw); g.strokeStyle = '#3a5aa8'; g.lineWidth = 7; g.lineCap = 'round';
    for (let i = 0; i < n; i++) { const [a, b] = L[i]; const f = Math.min(1, n - i); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(lerp(a[0], b[0], f), lerp(a[1], b[1], f)); g.stroke(); }
    if (draw > 0.6) { g.fillStyle = '#c8302a'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-110 + i * 60, -5, 14, 0, 7); g.fill(); } g.strokeStyle = '#3a5aa8'; for (const wx of [-120, -40, 60, 130]) { g.beginPath(); g.arc(wx, 125, 16, 0, 7); g.stroke(); } }
    g.fillStyle = '#c8302a'; g.font = '800 54px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ПЛАН', -150, -120); g.restore(); }
  ladderIcon(x, y, k, kx) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-110, -110, 220, 220, 30); g.fill(); g.stroke(); g.strokeStyle = '#8a5a2a'; g.lineWidth = 12; g.beginPath(); g.moveTo(-50, 80); g.lineTo(-10, -80); g.moveTo(30, 80); g.lineTo(70, -80); for (let i = 0; i < 5; i++) { const u = (i + 0.5) / 5; g.moveTo(lerp(-50, -10, u), lerp(80, -80, u)); g.lineTo(lerp(30, 70, u), lerp(80, -80, u)); } g.stroke(); g.restore(); this.cross(x, y, kx, 80); }
  ramIcon(x, y, k, kx) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-110, -110, 220, 220, 30); g.fill(); g.stroke(); g.fillStyle = '#7a4a28'; g.beginPath(); g.roundRect(-80, -22, 140, 44, 18); g.fill(); g.stroke(); g.fillStyle = '#6a6a70'; g.beginPath(); g.arc(70, 0, 30, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#3a3a3a'; for (const wx of [-50, 30]) { g.beginPath(); g.arc(wx, 50, 22, 0, 7); g.fill(); } g.restore(); this.cross(x, y, kx, 80); }
  draw(t, cam, c) {
    this.begin(); const s = this.s, W = this.W, Hh = this.H;
    const win = (a, b, fade = 0.2) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const at = (obj, x = 0, y = 0, z = 0) => { obj.updateMatrixWorld(true); return this.proj(obj.localToWorld(new THREE.Vector3(x, y, z)), cam); };
    const head = (ch, up = 0.75) => at(ch.head, 0, 0.3 + up, 0);
    const vis = (p) => p && p[2] < 1 && p[0] > -200 && p[0] < W + 200;
    // ---- hook ----
    { const k = win(0.6, 2.25, 0.15); if (k > 0) { this.text('ТРОЯНСКИЙ', W / 2, Hh * 0.1, 104 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('КОНЬ', W / 2, Hh * 0.1 + 118 * s, 150 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.25), 2), stroke: 0.17, rot: -0.04 }); } }
    if (t > 0.05 && t < 0.56) { const k = seg(t, 0.05, 0.2); this.text('?!', W * 0.78, Hh * 0.3, 130 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2), 2.5), stroke: 0.17, rot: 0.15 }); }
    if (t > 1.42 && t < 2.3 && c.hero.group.visible) { const [x, y] = head(c.hero, 0.45); this.zzz(x, y, t, (t < 1.7 ? 1 : 1 - seg(t, 1.7, 1.95))); }
    if (t > 3.7 && t < 5.2 && c.hero.group.visible) { const [x, y] = head(c.hero, 0.5); this.exclaim(x, y, seg(t, 3.7, 4.0), 1.2); }
    { const k = win(5.5, 6.95, 0.15); if (k > 0 && c.horseTop && vis(c.horseTop)) { const [x, y1] = c.horseTop, [, y0] = c.horseFoot; this.ruler(clamp(x + 330 * s, 120 * s, W - 260 * s), y1, y0, seg(t, 5.5, 6.3), '8 М'); } }
    { const k = win(6.6, 6.95, 0.1); if (k > 0 && vis(c.plaque)) this.callout('ТРОЯ', c.plaque[0], c.plaque[1], W * 0.3, Hh * 0.14, seg(t, 6.6, 6.9), { size: 54 }); }
    // ---- siege flashback ----
    { const k = win(6.96, 10.7, 0.15); if (k > 0) { const yr = 1 + Math.floor(9 * smooth(seg(t, 7.0, 8.4))); this.counter(W * 0.5, Hh * 0.1, k, yr + (yr === 1 ? ' ГОД' : yr < 5 ? ' ГОДА' : ' ЛЕТ'), yr >= 10 ? '#ffd21f' : '#ffffff', 110); this.text('ОСАДЫ', W * 0.5, Hh * 0.1 + 98 * s, 56 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2), stroke: 0.18 }); } }
    for (const th of [8.22, 9.62]) { const k = seg(t, th, th + 0.55); if (vis(c.door)) this.boom('БОНК!', c.door[0] + 40 * s, c.door[1] - 260 * s, k, 150, '#ffd21f', '#e8302a'); }
    { const k = win(9.35, 10.2, 0.12); if (k > 0) this.text('А-А-А!', W * 0.3, Hh * 0.32, 80 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2), rot: -0.2, stroke: 0.18 }); }
    { const k = win(10.08, 10.75, 0.1); if (k > 0) this.stamp('НЕПРИСТУПНЫ!', k, '#e8302a', 0.27, 96, -0.08); }
    // ---- plan ----
    if (t > 10.8 && t < 11.5) { const [x, y] = head(c.boss, 0.5); this.question(x + 30 * s, y, seg(t, 10.85, 11.1), 1.0); }
    if (t > 11.5 && t < 12.5) { const [x, y] = head(c.boss, 0.55); this.bulb(x, y - 130 * s, seg(t, 11.5, 11.75) * (1 - seg(t, 12.3, 12.5)), t); }
    { const k = win(12.32, 13.25, 0.18); if (k > 0) this.blueprint(W * 0.5, Hh * 0.27, k, seg(t, 12.35, 12.95)); }
    // ---- build ----
    for (const th of [12.75, 13.0, 13.25, 13.5]) { const k = seg(t, th, th + 0.35); if (k > 0 && k < 1) this.text('ТУК!', W * (0.62 + 0.12 * Math.sin(th * 7)), Hh * (0.5 + 0.06 * Math.cos(th * 5)), 64 * s, '#ffffff', { scale: easeOutBack(clamp(k * 4), 2.5) * (1 - k * 0.3), rot: -0.15, stroke: 0.2, alpha: 1 - seg(k, 0.7, 1) }); }
    { const k = win(13.6, 14.2, 0.12); if (k > 0) this.text('ОГРОМНЫЙ!', W / 2, Hh * 0.13, 100 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2), stroke: 0.17 }); }
    { const k = win(14.3, 15.0, 0.12); if (k > 0 && vis(c.cabin)) this.callout('ПУСТОЙ ВНУТРИ', c.cabin[0], c.cabin[1], W * 0.5, Hh * 0.15, seg(t, 14.3, 14.75), { size: 50 }); }
    // ---- warriors inside ----
    { const k = win(17.0, 17.7, 0.12); if (k > 0 && vis(c.cabin)) this.callout('ЛУЧШИЕ ВОИНЫ', c.cabin[0], c.cabin[1] - 40 * s, W * 0.5, Hh * 0.14, seg(t, 17.0, 17.4), { size: 52 }); }
    // ---- fake retreat ----
    { const k = win(18.0, 18.85, 0.12); if (k > 0 && vis(c.ships)) this.bubble('МЫ СДАЁМСЯ!', c.ships[0] + 60 * s, c.ships[1] - 30 * s, seg(t, 18.0, 18.3), 50); }
    { const k = win(18.48, 18.85, 0.08); if (k > 0) this.text('(НЕТ)', W * 0.74, Hh * 0.3, 54 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2), rot: 0.12, stroke: 0.2 }); }
    { const k = win(18.86, 19.4, 0.1); if (k > 0 && vis(c.ships)) this.bubble('ПОКА-ПОКА!', c.ships[0] + 40 * s, c.ships[1] - 10 * s, seg(t, 18.86, 19.1), 52); }
    // ---- the gift ----
    if (t > 19.45 && t < 20.4) c.trojans.forEach((tr, i) => { if (i > 2 || !tr.group.visible) return; const [x, y] = head(tr, 0.35); this.question(x, y, seg(t, 19.5 + i * 0.1, 19.8 + i * 0.1), 0.8); });
    { const k = seg(t, 20.96, 21.6); if (k > 0 && k < 1) this.boom('УРА!', W * 0.5, Hh * 0.22, k, 170, '#ffd21f', '#2a5ad8'); }
    { const k = win(22.2, 22.6, 0.1); if (k > 0 && vis(c.tag)) this.callout('ПРОЩАЛЬНЫЙ ПОДАРОК', c.tag[0], c.tag[1] - 60 * s, W * 0.5, Hh * 0.12, seg(t, 22.2, 22.5), { size: 46 }); }
    { const k = win(21.8, 22.2, 0.08); if (k > 0) this.stamp('ПОДАРОК!', k, '#d8202a', 0.16, 96, -0.06); }
    // ---- the drag ----
    { const k = win(23.58, 24.7, 0.15); if (k > 0) this.text('ТЯНИ!', W * 0.5, Hh * 0.14, 110 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2) * (1 + 0.06 * Math.sin(t * 18)), stroke: 0.17, rot: -0.05 }); }
    { const k = win(24.2, 25.0, 0.12); if (k > 0) this.bubble('ТСС!', W * 0.62, Hh * 0.36, seg(t, 24.2, 24.45), 54); }
    // ---- night ----
    if (t > 25.1 && t < 26.05) c.trojans.forEach((tr, i) => { if (!tr.group.visible || i > 3) return; const p = at(tr.head, 0, 0.3, 0); if (vis(p)) this.zzz(p[0], p[1] - 40 * s, t + i * 0.3, seg(t, 25.15, 25.4), 0.8); });
    if (t > 25.1 && t < 26.05 && c.hero.group.visible) { const p = at(c.hero.head, 0, 0.3, 0); if (vis(p)) this.zzz(p[0], p[1] - 40 * s, t, seg(t, 25.15, 25.4), 0.9); }
    { const k = win(26.2, 26.95, 0.1); if (k > 0) { const [x, y] = head(c.elite[2], 0.35); this.bubble('ТСС!', x, y, seg(t, 26.2, 26.4), 50); } }
    // ---- gates & army ----
    { const k = win(28.1, 28.7, 0.1); if (k > 0) this.text('СКРИ-И-ИП', W * 0.5, Hh * 0.2, 80 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2), stroke: 0.2, rot: -0.06 }); }
    { const k = win(29.24, 29.6, 0.1); if (k > 0) this.stamp('ЦЕЛАЯ АРМИЯ!', k, '#e8302a', 0.15, 90, -0.06); }
    // ---- the fall ----
    { const k = win(30.4, 30.95, 0.12); if (k > 0) this.stamp('ТРОЯ ПАЛА', k, '#e8302a', 0.31, 104, -0.08); }
    { const k = seg(t, 30.87, 31.4); if (k > 0 && k < 1 && vis(c.plaqueDown)) this.boom('БАХ!', c.plaqueDown[0], c.plaqueDown[1] - 140 * s, k, 130); }
    { const k = win(30.66, 31.78, 0.15); if (k > 0) { this.ladderIcon(W * 0.3, Hh * 0.17, seg(t, 30.66, 30.9), seg(t, 30.95, 31.15)); this.ramIcon(W * 0.7, Hh * 0.17, seg(t, 30.8, 31.05), seg(t, 31.3, 31.5)); } }
    // ---- creepy horse ----
    { const k = win(32.6, 33.5, 0.15); if (k > 0) this.stamp('СТРЁМНЫЙ КОНЬ!', k, '#7a2ab8', 0.14, 92, -0.06); }
    if (t > 33.9 && t < 35.5 && c.hero.group.visible) { const [x, y] = head(c.hero, 0.4); this.text('?!', x + 20 * s, y, 96 * s, '#ffffff', { scale: easeOutBack(seg(t, 33.9, 34.15), 2.5), stroke: 0.18, rot: 0.1 }); }
    { const k = win(33.5, 36, 0.3); if (k > 0) { this.text('ТРОЯНСКИЙ', W / 2, Hh * 0.1, 100 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('КОНЬ', W / 2, Hh * 0.1 + 114 * s, 140 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17, rot: -0.04 }); } }
    this.subtitles(t);
    this.end();
  }
}
