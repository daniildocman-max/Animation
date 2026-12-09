// Overlay for «Домашняя АЗС»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, 'Если'], [0.42, 'вы'], [0.6, 'начнёте'], [1.0, 'копать'], [1.42, 'яму'], [1.7, 'на'], [1.86, 'даче'], [2.16, 'и'], [2.36, 'пробьёте'], [2.88, 'нефть,'], [3.48, 'вы'], [3.62, 'разбогатели.'],
  [4.66, 'Но'], [4.8, 'если'], [5.08, 'узнают'], [5.48, 'власти,'], [6.28, 'участок'], [6.7, 'отберут.'], [7.38, 'Поэтому'], [7.8, 'вы'], [8.16, 'ставите'], [8.44, 'над'], [8.58, 'скважиной'], [9.08, 'теплицу'],
  [9.68, 'и'], [9.84, 'качаете'], [10.38, 'нефть'], [10.88, 'тихим'], [11.28, 'ручным'], [11.78, 'насосом.'], [12.6, 'Это'], [12.78, 'маскировка.'], [13.74, 'Но'], [13.96, 'сырую'], [14.38, 'нефть'], [14.68, 'не'], [14.86, 'продашь,'],
  [15.44, 'поэтому'], [15.76, 'в'], [15.9, 'подвале'], [16.3, 'вы'], [16.58, 'собираете'], [16.98, 'перегонный'], [17.64, 'куб'], [17.84, 'и'], [18.1, 'гоните'], [18.54, 'бензин.'], [19.3, 'Это'], [19.66, 'мини-НПЗ.'],
  [20.92, 'Но'], [21.06, 'от'], [21.22, 'него'], [21.44, 'идёт'], [21.78, 'чёрный'], [22.26, 'дым'], [22.5, 'и'], [22.82, 'вонь,'], [23.2, 'поэтому'], [23.68, 'вы'], [23.96, 'выводите'], [24.38, 'трубу'], [24.68, 'под'], [24.9, 'мангал'],
  [25.34, 'и'], [25.54, 'круглосуточно'], [26.36, 'жарите'], [26.8, 'шашлыки.'], [27.36, 'Но'], [27.7, 'к'], [27.84, 'вам'], [27.98, 'на'], [28.14, 'заправку'], [28.6, 'едет'], [29.0, 'слишком'], [29.52, 'много'], [29.8, 'машин,'],
  [30.62, 'поэтому'], [30.86, 'вы'], [31.14, 'тянете'], [31.48, 'шланг'], [31.94, 'в'], [32.08, 'лес'], [32.24, 'и'], [32.52, 'прячете'], [32.94, 'пистолет'], [33.42, 'в'], [33.58, 'дупле'], [33.9, 'дерева.'],
  [34.64, 'Поздравляю!'], [35.36, 'Вы'], [35.62, 'построили'], [36.22, 'подпольную'], [36.94, 'нефтяную'], [37.54, 'империю!'], [38.44, 'Подпишись!']];
const KEY = new Set(['копать', 'яму', 'даче', 'пробьёте', 'нефть,', 'разбогатели.', 'власти,', 'участок', 'отберут.', 'скважиной', 'теплицу', 'качаете', 'тихим', 'ручным', 'насосом.', 'маскировка.', 'сырую', 'продашь,',
  'подвале', 'перегонный', 'куб', 'гоните', 'бензин.', 'мини-НПЗ.', 'чёрный', 'дым', 'вонь,', 'трубу', 'мангал', 'круглосуточно', 'шашлыки.', 'заправку', 'слишком', 'много', 'машин,', 'шланг', 'лес', 'прячете', 'пистолет', 'дупле', 'дерева.',
  'Поздравляю!', 'подпольную', 'нефтяную', 'империю!', 'Подпишись!']);

export class OilHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 39.8, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,]+$/, '');
    this.text(disp, this.W / 2, this.H * this.subY, S, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.88)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  tag(str, k, col = '#ffffff', bg = '#e8302a', y = 300, x = 44) {
    if (k <= 0) return; const g = this.g, s = this.s, S = 52 * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x * s + w / 2, y * s); g.rotate(-0.05); g.scale(sc, sc); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  ringDashed(x, y, rx, ry, t, k, col = '#ff3a2a') { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; for (const [w, c] of [[16 * s, '#111'], [9 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash([30 * s, 20 * s]); g.lineDashOffset = -t * 60 * s; g.beginPath(); g.ellipse(x, y, rx, ry * smooth(clamp(k * 1.5)), 0, 0, 7); g.stroke(); } g.restore(); }
  wavy(x0, y0, x1, y1, t, k, col = '#8ad83a') { if (k <= 0) return; const g = this.g, s = this.s; const L = Math.hypot(x1 - x0, y1 - y0); const nx = -(y1 - y0) / L, ny = (x1 - x0) / L; const kk = smooth(clamp(k * 1.6));
    g.save(); g.lineCap = 'round'; g.globalAlpha = clamp(k * 3); const pts = []; for (let i = 0; i <= 30; i++) { const u = i / 30 * kk; const w = Math.sin(u * L / (24 * s) * Math.PI - t * 12) * 10 * s; pts.push([lerp(x0, x1, u) + nx * w, lerp(y0, y1, u) + ny * w]); }
    for (const [w, c] of [[12 * s, '#111'], [6 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); } g.restore(); }
  bubble(str, x, y, k, col = '#ffffff', size = 46, rot = 0) { if (k <= 0) return; const g = this.g, s = this.s, S = size * s; const sc = easeOutBack(clamp(k * 3), 2.4); g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.8, h = S * 1.4;
    g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h * 0.45); g.moveTo(-S * 0.25, h / 2 - 2); g.lineTo(-S * 0.45, h / 2 + S * 0.5); g.lineTo(S * 0.1, h / 2 - 2); g.fill(); g.stroke(); g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore(); }
  clock(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 80, 0, 7); g.fill(); g.stroke(); g.lineWidth = 6; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * 62, Math.sin(a) * 62); g.lineTo(Math.cos(a) * 72, Math.sin(a) * 72); g.stroke(); }
    g.lineCap = 'round'; g.lineWidth = 10; const a1 = t * 9, a2 = t * 0.75; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a2) * 38, -Math.cos(a2) * 38); g.stroke(); g.lineWidth = 6; g.strokeStyle = '#e8302a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a1) * 58, -Math.cos(a1) * 58); g.stroke(); g.restore();
    this.text('24/7', x, y + 125 * s * sc / s, 74 * s, '#ffd21f', { scale: sc / s, rot: -0.06 }); }
  shh(x, y, k) { if (k <= 0) return; const s = this.s; const sc = easeOutBack(clamp(k * 3), 2.4); const g = this.g; g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 70, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#5ccf3c'; g.beginPath(); g.roundRect(-14, -50, 28, 92, 14); g.fill(); g.stroke(); g.restore(); this.text('ТСС!', x, y + 110 * s * sc, 60 * s, '#ffffff', { scale: sc }); }
  money(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 1.2 + i / 3) % 1; this.text('₽', x + (i - 1) * 90 * s + Math.sin(t * 6 + i) * 10 * s, y - u * 120 * s, (70 + i * 10) * s, '#7ed957', { alpha: k * Math.sin(u * Math.PI), rot: (i - 1) * 0.2 }); } }
  checklist(items, ts, t, x, y, w = 360) { const s = this.s; items.forEach((it, i) => { if (t < ts[i]) return; const k = seg(t, ts[i], ts[i] + 0.3); const yy = y + i * 76 * s; const sc = easeOutBack(clamp(k * 2), 2); const g = this.g; g.save(); g.translate(x, yy); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(4 * s, 6 * s, w * s, 62 * s, 18 * s); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(0, 0, w * s, 62 * s, 18 * s); g.fill(); g.stroke();
    g.fillStyle = '#7ed957'; g.beginPath(); g.arc(32 * s, 31 * s, 19 * s, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(23 * s, 31 * s); g.lineTo(30 * s, 40 * s); g.lineTo(43 * s, 22 * s); g.stroke();
    g.fillStyle = '#111'; g.font = `800 ${34 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(it, 64 * s, 33 * s); g.restore(); }); }
  sunMoon(x, y, k, night) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.strokeStyle = '#111'; g.lineWidth = 8;
    if (night) { g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(0, 0, 46, 0.6, 5.7); g.arc(20, -8, 36, 5.4, 0.9, true); g.closePath(); g.fill(); g.stroke(); }
    else { g.fillStyle = '#ffd21f'; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.save(); g.rotate(a); g.beginPath(); g.roundRect(48, -7, 24, 14, 7); g.fill(); g.stroke(); g.restore(); } g.beginPath(); g.arc(0, 0, 40, 0, 7); g.fill(); g.stroke(); } g.restore(); }

  emoji(str, x, y, k, size = 70) { if (k <= 0) return; const g = this.g, s = this.s, S = size * s * 1.55; const sc = easeOutBack(clamp(k * 3), 2.6) * (1 + Math.sin(k * 20) * 0.02); g.save(); g.translate(x, y - S * 0.9); g.scale(sc, sc);
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.arc(0, 0, S * 0.78, 0, 7); g.moveTo(-S * 0.22, S * 0.7); g.lineTo(-S * 0.05, S * 1.12); g.lineTo(S * 0.22, S * 0.7); g.fill(); g.stroke();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, S * 0.72, 0, 7); g.fill(); g.font = `${S}px "Noto Color Emoji"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore(); }
  spin(x, y, r, t, k, col = '#ffffff') { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; g.lineJoin = 'round'; const a0 = t * 5;
    for (const off of [0, Math.PI]) { const A = a0 + off, B = A + 1.9; for (const [w, c] of [[14 * s, '#111'], [7 * s, col]]) { g.strokeStyle = c; g.fillStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, r, r * 0.55, 0, A, B); g.stroke();
      const hx = x + Math.cos(B) * r, hy = y + Math.sin(B) * r * 0.55, tx = -Math.sin(B) * r, ty = Math.cos(B) * r * 0.55, L = Math.hypot(tx, ty); const ux = tx / L, uy = ty / L, hs = (w > 10 * s ? 26 : 19) * s;
      g.beginPath(); g.moveTo(hx + ux * hs, hy + uy * hs); g.lineTo(hx - uy * hs * 0.7, hy + ux * hs * 0.7); g.lineTo(hx + uy * hs * 0.7, hy - ux * hs * 0.7); g.closePath(); g.fill(); } } g.restore(); }
  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); };
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const tubeAt = (m, u) => P(m.userData.at(u));
    // ---- hook ----
    { const k = win(0.05, 2.55); if (k > 0) { const sc = easeOutBack(clamp(k * 2.5), 2); this.text('НЕФТЬ', W / 2, Hh * 0.1, 118 * s, '#ffffff', { scale: sc, stroke: 0.17, rot: -0.04 }); this.text('НА ДАЧЕ?!', W / 2, Hh * 0.1 + 110 * s, 96 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17, rot: -0.04 }); } }
    { const k = win(0.5, 2.4); if (k > 0) { const [x, y] = P(V(0.9, -2.3, 0.05)); this.callout('НЕФТЬ', x, y, x + 120 * s, y + 170 * s, k, { size: 50, color: '#ffd21f' }); } }
    if (t > 0.8 && t < 2.35) { const [x0, y0] = P(V(0.1, -1.3, -0.3)), [x1, y1] = P(V(0.1, -1.95, 0)); this.arrowDashed([[x0, y0], [x1, y1]], t * 2, win(0.8, 2.35), '#ffffff'); }
    if (t > 2.36 && t < 2.95) { const [x, y] = P(V(0, -1.4, -0.3)); this.burst(x, y, 170 * s, seg(t, 2.36, 2.9), '#ffffff', 'ДЗЫНЬ!'); }
    if (t > 2.62 && t < 3.4) { const [x, y] = P(V(0.6, 2.2, -0.3)); this.burst(x + 120 * s, y, 200 * s, seg(t, 2.62, 3.35), '#ffd21f', 'ФОНТАН!'); }
    { const k = win(3.5, 4.65); if (k > 0) { this.title('+1 000 000 ₽', Hh * 0.13, k, 104, '#7ed957'); const [x, y] = Hd(c.hero, 0.55); this.money(x, y, t, k); } }
    // ---- authorities ----
    if (t > 5.0 && t < 5.5) { const [x, y] = Hd(c.off, 0.45); this.emoji('🧐', x, y, seg(t, 5.0, 5.5), 58); }
    if (t > 5.48 && t < 6.3) { const [x, y] = Hd(c.off, 0.5); this.exclaim(x, y, seg(t, 5.48, 5.8), 0.6); const [hx, hy] = Hd(c.hero, 0.2); this.sweat(hx, hy, t * 2, 1); }
    { const k = win(5.6, 6.3); if (k > 0) { const [x, y] = Hd(c.off, 0.25); this.callout('ВЛАСТИ', x, y, x - 120 * s, y - 170 * s, k, { size: 44, color: '#ff6a4a', textCol: '#ffffff' }); } }
    { const k = win(6.7, 7.35); if (k > 0) this.stamp('ОТБЕРУТ!', k, '#e8302a', 0.16, 120, -0.1); }
    // ---- greenhouse + pump ----
    { const k = win(8.6, 9.75); if (k > 0) { const [x, y] = P(V(0.0, 0.05, -0.3)); this.callout('СКВАЖИНА', x, y, x - 140 * s, y + 160 * s, k, { size: 42 }); } }
    { const k = win(9.08, 9.75); if (k > 0) { const [x, y] = P(V(-0.6, 1.9, -1.2)); this.callout('ТЕПЛИЦА', x, y, x - 60 * s, y - 190 * s, k, { size: 46, color: '#7ed957' }); } }
    { const k = win(10.0, 11.25); if (k > 0) { c.pump.updateMatrixWorld(true); const [x, y] = P(c.pump.localToWorld(V(-0.35, 0.92, 0))); this.spin(x, y, 120 * s, t, k); } }
    { const k = win(10.88, 11.6); if (k > 0) this.shh(W * 0.82, Hh * 0.16, k); }
    { const k = win(11.28, 12.5); if (k > 0) { c.pump.updateMatrixWorld(true); const [x, y] = P(c.pump.localToWorld(V(0, 0.65, 0))); this.callout('РУЧНОЙ НАСОС', x, y, x + 40 * s, y - 230 * s, k, { size: 42 }); } }
    { const k = win(11.4, 12.55); if (k > 0) { const pts = []; for (let i = 0; i <= 14; i++) pts.push(tubeAt(c.oilPipe, i / 14)); this.arrowDashed(pts, t * 2.4, k, '#ffd21f'); } }
    { const k = win(12.78, 13.7); if (k > 0) { this.title('МАСКИРОВКА', Hh * 0.12, k, 96, '#7ed957'); if (t > 13.0) { const [x, y] = Hd(c.off, 0.4); this.emoji('😊', x, y, seg(t, 13.0, 13.7), 56); } } }
    // ---- crude ----
    { const k = win(13.96, 15.4); if (k > 0) { c.hero.group.updateMatrixWorld(true); const [x, y] = P(c.hero.hands[1].localToWorld(V(0, -0.1, 0))); this.callout('СЫРАЯ НЕФТЬ', x, y, x - 120 * s, y - 330 * s, k, { size: 42 }); } }
    { const k = win(14.86, 15.42); if (k > 0) this.stamp('НЕ ПРОДАШЬ!', k, '#e8302a', 0.14, 100, -0.08); }
    if (t > 14.5 && t < 15.4) { const [x, y] = Hd(c.hero, 0.0); for (let i = 0; i < 3; i++) this.wavy(x - 30 * s + i * 30 * s, y + 60 * s, x - 60 * s + i * 50 * s, y - 80 * s, t, seg(t, 14.5 + i * 0.06, 14.9)); }
    // ---- basement still ----
    { const k = win(15.9, 16.55); if (k > 0) this.tag('ПОДВАЛ', k, '#ffffff', '#6a4a2a', 220, 60); }
    { const k = win(16.98, 18.05); if (k > 0) { c.still.updateMatrixWorld(true); const [x, y] = P(c.still.localToWorld(V(0, 0.6, 0.3))); this.callout('ПЕРЕГОННЫЙ КУБ', x, y, x + 80 * s, y - 330 * s, k, { size: 42 }); } }
    { const k = win(18.54, 19.3); if (k > 0) { c.still.updateMatrixWorld(true); const [x, y] = P(c.still.localToWorld(V(1.56, 0.4, 0.1))); this.callout('БЕНЗИН', x, y, x + 20 * s, y - 300 * s, k, { size: 46, color: '#ffd21f' }); } }
    { const k = win(19.6, 20.9); if (k > 0) { this.title('МИНИ-НПЗ', Hh * 0.12, k, 110, '#ffd21f'); this.checklist(['НЕФТЬ В КУБ', 'ПАР В ЗМЕЕВИК', 'БЕНЗИН!'], [19.75, 20.0, 20.25], t, W * 0.5 - 180 * s, Hh * 0.2, 360); } }
    // ---- smoke & stink ----
    { const k = win(21.78, 23.15); if (k > 0) { const [x, y] = P(V(3.9, 1.6, -0.8)); this.callout('ЧЁРНЫЙ ДЫМ', x, y, x - 120 * s, y - 300 * s, k, { size: 44, color: '#d0d0d0' }); } }
    { const k = win(22.82, 23.9); if (k > 0) { const [x, y] = P(V(5.0, 1.0, -0.4)); for (let i = 0; i < 5; i++) this.wavy(x - 200 * s + i * 100 * s, y + 40 * s, x - 230 * s + i * 110 * s, y - 220 * s, t + i, seg(t, 22.82 + i * 0.06, 23.3)); this.text('ВОНЬ!', x, y - 280 * s, 90 * s, '#8ad83a', { scale: easeOutBack(clamp(k * 3), 2), rot: 0.06 }); } }
    { const k = win(24.0, 24.95); if (k > 0) { const pts = []; for (let i = 0; i <= 16; i++) pts.push(tubeAt(c.chimB, Math.min(i / 16, seg(t, 23.96, 24.9)))); this.arrowDashed(pts, t * 2.4, k, '#ffffff'); this.tag('ТРУБА', k, '#111', '#ffd21f', 220, 60); } }
    // ---- mangal 24/7 ----
    { const k = win(25.15, 26.3); if (k > 0) { c.mangal.updateMatrixWorld(true); const [x, y] = P(c.mangal.localToWorld(V(-0.3, 0.6, 0.2))); this.callout('МАНГАЛ', x, y, x - 150 * s, y + 180 * s, k, { size: 46 }); } }
    { const k = win(25.54, 27.3); if (k > 0) { this.clock(W * 0.8, Hh * 0.13, k, t); this.sunMoon(W * 0.18, Hh * 0.12, k, c.cyc > 0.5); } }
    { const k = win(26.6, 27.35); if (k > 0) { c.mangal.updateMatrixWorld(true); const [x, y] = P(c.mangal.localToWorld(V(0.1, 0.85, 0))); this.callout('ШАШЛЫК', x, y, x + 40 * s, y - 260 * s, k, { size: 44, color: '#ff9a4a' }); } }
    // ---- cars ----
    { const k = win(27.98, 30.55); if (k > 0) this.tag('АЗС «У КВАКСА»', k, '#111', '#ffd21f', 230, 50); }
    if (t > 28.2 && t < 30.55) c.queue.forEach((car, i) => { const [z, vis, moving] = c.carQ(i, ts); if (!vis) return; car.updateMatrixWorld(true); const [px, py] = P(car.localToWorld(V(0, 1.55, 0))); const ph = (t * 1.3 + hash(i) * 3) % 2.2; if (ph < 0.6 && t > 28.6 + i * 0.2) this.bubble('БИП!', px, py, ph / 0.6 * 1.2, '#ffffff', 38, (hash(i) - 0.5) * 0.3); });
    { const k = win(29.0, 30.55); if (k > 0) { const n = c.queue.filter((car, i) => c.carQ(i, ts)[1] && !c.carQ(i, ts)[2]).length; this.text('×' + Math.max(n, 1), W * 0.5, Hh * 0.17, 150 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2.5), rot: -0.08 }); } }
    { const k = win(29.52, 30.55); if (k > 0) this.stamp('СЛИШКОМ МНОГО!', k, '#e8302a', 0.27, 76, -0.06); }
    if (t > 29.0 && t < 30.6) { const [x, y] = Hd(c.off, 0.4); this.emoji('🤨', x, y, seg(t, 29.0, 30.5), 56); const [hx, hy] = Hd(c.hero, 0.45); this.emoji('😱', hx, hy, seg(t, 29.1, 30.5), 64); }
    // ---- hose to the forest ----
    { const k = win(31.2, 32.4); if (k > 0) { const u = seg(t, 30.9, 32.25); const [x, y] = tubeAt(c.hose, u); this.callout('ШЛАНГ', x, y, x + 20 * s, y - 220 * s, k, { size: 44, color: '#ff9a3a' }); } }
    { const k = win(32.08, 32.5); if (k > 0) this.tag('В ЛЕС', k, '#ffffff', '#3a8a3a', 220, 60); }
    { const k = win(32.94, 33.6); if (k > 0) { c.hero.group.updateMatrixWorld(true); const [x, y] = P(c.hero.hands[0].getWorldPosition(V(0, 0, 0))); this.callout('ПИСТОЛЕТ', x, y, x + 120 * s, y - 280 * s, k, { size: 44 }); } }
    { const k = win(33.58, 34.6); if (k > 0) { c.tree.updateMatrixWorld(true); const [x, y] = P(c.tree.localToWorld(c.tree.userData.holePos.clone())); this.callout('ДУПЛО', x, y, x - 60 * s, y - 280 * s, k, { size: 46 }); } }
    // ---- finale ----
    { const k = win(34.64, 36.15); if (k > 0) this.title('ПОЗДРАВЛЯЮ!', Hh * 0.11, k, 104, '#ffd21f'); }
    if (t > 35.0 && t < 37.6) { const L = [['МАНГАЛ', V(7.5, 1.0, -0.3), 35.05, -110], ['МИНИ-НПЗ', V(4.4, -1.6, -1.0), 35.4, -110], ['ТЕПЛИЦА', V(0.0, 1.0, -0.3), 35.9, 0], ['НЕФТЬ', V(-1.2, -2.3, 0.0), 36.3, -110], ['АЗС В ДУПЛЕ', V(-5.6, 1.4, -0.5), 36.8, 0]];
      for (const [str, v, t0, dy] of L) { const k = win(t0, 37.6); if (k > 0) { const [x, y] = P(v); if (x > -100 * s && x < W + 100 * s) this.callout(str, x, y, x, y + dy * s, k, { size: 40, dot: false }); } } }
    { const k = win(36.22, 41.6); if (k > 0) { const sc = easeOutBack(clamp(k * 2.5), 2); this.text('ПОДПОЛЬНАЯ', W / 2, Hh * 0.09, 86 * s, '#ffffff', { scale: sc, stroke: 0.17 }); this.text('НЕФТЯНАЯ', W / 2, Hh * 0.09 + 92 * s, 86 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.25), 2), stroke: 0.17 }); this.text('ИМПЕРИЯ', W / 2, Hh * 0.09 + 184 * s, 104 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.5), 2), stroke: 0.17 }); } }
    if (t > 37.9 && t < 38.8) { const [x, y] = Hd(c.hero, 0.1); this.star(x + 90 * s, y + 40 * s, 34 * s * Math.sin(seg(t, 37.9, 38.8) * Math.PI), '#ffffff'); }
    for (const [str, a, b, sz] of [['🤑', 3.8, 4.62, 66], ['😱', 6.3, 7.3, 70], ['💡', 7.45, 8.15, 66], ['😩', 14.9, 15.42, 64], ['💡', 15.95, 16.55, 60], ['😎', 19.35, 20.2, 60], ['🤢', 21.85, 23.1, 60], ['💡', 23.3, 23.95, 60], ['😋', 25.9, 26.9, 62], ['🤫', 33.0, 33.62, 62], ['😎', 37.0, 37.85, 62]]) {
      const k = win(a, b, 0.15); if (k > 0) { const [x, y] = Hd(c.hero, 0.5); this.emoji(str, x + 70 * s, y, k, sz); } }
    this.subtitles(t); this.end();
  }
}
