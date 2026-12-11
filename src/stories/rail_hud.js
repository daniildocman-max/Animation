// Overlay for «Заглох на переезде»: word-by-word subtitles, plaques, rule badges, countdown, braking-distance ruler,
// angle / debris-zone diagrams, phone UI («ЛЯГУШ»), 112, checklist, final title.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';
import { TornadoHUD } from './tornado_hud.js';

const WORDS = [[0.0, "Машина"], [0.58, "заглохла"], [1.12, "прямо"], [1.34, "на"], [1.56, "путях?"], [2.28, "Бросай"], [2.76, "ключ"], [2.98, "зажигания!"], [3.9, "Попытка"], [4.3, "завести"], [4.64, "мотор"], [4.98, "в"], [5.26, "последнюю"], [5.6, "секунду"], [6.1, "стоит"], [6.44, "людям"], [6.74, "жизни."], [7.58, "Грузовой"], [8.04, "состав"], [8.34, "не"], [8.54, "свернёт,"], [9.32, "его"], [9.44, "тормозной"], [9.94, "путь"], [10.16, "больше"], [10.54, "полутора"], [11.16, "километров."], [12.08, "Главная"], [12.52, "ошибка"], [12.88, "в"], [13.0, "панике"], [13.66, "выскочить"], [14.22, "и"], [14.42, "побежать"], [14.88, "вдоль"], [15.16, "рельсов"], [15.62, "от"], [15.78, "поезда."], [16.38, "При"], [16.54, "ударе"], [16.98, "вашу"], [17.28, "машину"], [17.6, "снесёт"], [18.02, "вперёд"], [18.4, "как"], [18.64, "таран,"], [19.38, "прямо"], [19.62, "по"], [19.84, "вашей"], [20.1, "траектории."], [21.02, "Запомни"], [21.54, "три"], [21.8, "правила."], [22.56, "Первое"], [23.2, "выбегай"], [23.66, "мгновенно,"], [24.6, "забудь"], [24.94, "про"], [25.16, "вещи"], [25.42, "и"], [25.56, "документы."], [26.34, "Второе"], [26.98, "беги"], [27.34, "навстречу"], [27.8, "поезду"], [28.2, "под"], [28.4, "углом"], [28.74, "от"], [28.98, "путей."], [29.36, "Звучит"], [30.08, "дико,"], [30.54, "но"], [30.78, "так"], [31.04, "ты"], [31.2, "уйдёшь"], [31.52, "от"], [31.7, "разлетающихся"], [32.5, "обломков."], [33.22, "Третье"], [33.88, "подпишись"], [34.26, "на"], [34.4, "канал"], [34.68, "и"], [34.92, "отойди"], [35.28, "подальше"], [35.92, "и"], [36.22, "звони"], [36.52, "диспетчеру"], [37.06, "по"], [37.26, "номеру"], [37.56, "на"], [37.74, "синей"], [37.96, "табличке"], [38.4, "у"], [38.56, "переезда"], [39.18, "или"], [39.48, "в"], [39.66, "112."], [40.58, "Даже"], [40.84, "если"], [41.18, "горизонт"], [41.74, "чист,"], [42.34, "сначала"], [42.64, "выйди,"], [43.56, "потом"], [43.72, "звони."], [44.46, "Железо"], [44.86, "можно"], [45.08, "купить"], [45.48, "новое,"], [46.12, "а"], [46.24, "ключ"], [46.42, "зажигания"], [47.02, "тебя"], [47.22, "не"], [47.48, "спасёт."], [48.16, "Спасут"], [48.76, "только"], [49.14, "твои"], [49.44, "ноги."]];
const KEY = new Set(['заглохла', 'путях?', 'Бросай', 'ключ', 'зажигания!', 'мотор', 'последнюю', 'секунду', 'жизни.', 'Грузовой', 'свернёт,', 'тормозной', 'путь', 'полутора', 'километров.', 'ошибка', 'панике', 'вдоль', 'рельсов', 'ударе', 'таран,', 'траектории.', 'три', 'правила.',
  'Первое', 'мгновенно,', 'вещи', 'документы.', 'Второе', 'навстречу', 'поезду', 'углом', 'дико,', 'обломков.', 'Третье', 'подпишись', 'канал', 'подальше', 'диспетчеру', 'синей', 'табличке', '112.', 'горизонт', 'чист,', 'выйди,', 'звони.', 'Железо', 'новое,', 'спасёт.', 'ноги.']);

export class RailHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 50.6, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    if (t > 33.95 && t < 34.95) return; // phone UI covers the subtitle zone
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,!]+$/, '');
    this.text(disp, this.W / 2, this.H * this.subY, S, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  rule(n, label, t, t0, t1) {
    if (t < t0 || t > t1) return; const g = this.g, s = this.s; const intro = seg(t, t0, t0 + 0.9); const out = 1 - seg(t, t1 - 0.2, t1);
    const big = 1 - smooth(seg(intro, 0.55, 1)); const x = lerp(290 * s, this.W / 2, big), y = lerp(this.H * 0.065, this.H * 0.17, big); const sc = lerp(1, 1.7, big) * easeOutBack(clamp(intro * 4), 2.2) * out;
    if (sc <= 0) return; g.save(); g.translate(x, y); g.rotate(-0.04); g.scale(sc, sc); const S = 52 * s; g.font = `800 ${S}px Mont`; const str = 'ПРАВИЛО ' + n; const w = g.measureText(str).width + S * 1.0;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -S * 0.72 + 8 * s, w, S * 1.44, S * 0.4); g.fill();
    g.fillStyle = '#e8302a'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.72, w, S * 1.44, S * 0.4); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore();
    if (label) { const lk = seg(t, t0 + 0.25, t0 + 0.6) * out; if (lk > 0) for (const [i, l] of label.split('|').entries()) this.text(l, x, y + (78 + i * 50) * s * sc, 42 * s, '#ffd21f', { scale: easeOutBack(clamp(lk * 2), 2) * lerp(1, 1.4, big) }); }
  }
  timer(x, y, k, sec, red) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-170 + 8, -62 + 10, 340, 124, 26); g.fill(); g.fillStyle = '#16161a'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-170, -62, 340, 124, 26); g.fill(); g.stroke();
    g.font = '800 92px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = red ? '#ff3a2a' : '#7ed957'; const v = Math.max(0, sec); g.fillText('0:0' + Math.floor(v) + '.' + Math.floor((v % 1) * 10), 0, 6); g.restore(); }
  pin(x, y, k, label, col) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-34, -40, -40, -60, -40, -80); g.arc(0, -80, 40, Math.PI, 0); g.bezierCurveTo(40, -60, 34, -40, 0, 0); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -80, 16, 0, 7); g.fill(); g.restore(); if (label) this.text(label, x + 60 * s * sc, y - 80 * s, 46 * s, col, { align: 'left', scale: sc }); }
  ruler(x0, y0, x1, y1, k, label) { if (k <= 0) return; const g = this.g, s = this.s; const L = Math.hypot(x1 - x0, y1 - y0); const ux = (x1 - x0) / L, uy = (y1 - y0) / L; const nx = -uy, ny = ux; const e = smooth(clamp(k * 1.4)); const xe = lerp(x0, x1, e), ye = lerp(y0, y1, e);
    g.save(); g.lineCap = 'round'; for (const [w, c] of [[18 * s, '#111'], [9 * s, '#ffd21f']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(xe, ye); g.stroke(); }
    g.strokeStyle = '#111'; g.lineWidth = 6 * s; for (let i = 0; i <= 15; i++) { const f = i / 15; if (f > e) break; const xx = lerp(x0, x1, f), yy = lerp(y0, y1, f), q = (i % 5 ? 14 : 28) * s; g.beginPath(); g.moveTo(xx - nx * q, yy - ny * q); g.lineTo(xx + nx * q, yy + ny * q); g.stroke(); } g.restore();
    this.text(label, (x0 + xe) / 2 + nx * 140 * s, (y0 + ye) / 2 + ny * 140 * s, 82 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2), rot: Math.atan2(uy, ux) + Math.PI / 2 }); }
  angleArc(vx, vy, a0, a1, r, k, label) { if (k <= 0) return; const g = this.g, s = this.s; const e = smooth(clamp(k * 2)); g.save(); g.lineCap = 'round'; for (const [w, c] of [[14 * s, '#111'], [7 * s, '#7ed957']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(vx, vy, r, a0, lerp(a0, a1, e), a1 < a0); g.stroke(); } g.restore(); const am = (a0 + a1) / 2; this.text(label, vx + Math.cos(am) * (r + 70 * s), vy + Math.sin(am) * (r + 70 * s), 60 * s, '#7ed957', { scale: easeOutBack(clamp(k * 3 - 0.5), 2) }); }
  zone(pts, k, col, label, lx, ly) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = 0.35 * clamp(k * 3); g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); g.globalAlpha = clamp(k * 3); g.setLineDash([24 * s, 16 * s]); g.lineWidth = 7 * s; g.strokeStyle = col; g.stroke(); g.restore(); if (label) this.callout(label, lx, ly, lx, ly - 10, k, { size: 46, color: col === '#7ed957' ? '#7ed957' : '#ff6a5a', dot: false }); }
  big112(x, y, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 2.5), 2.4); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.rotate(-0.06); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(10, 14, 150, 0, 7); g.fill(); g.fillStyle = '#e8302a'; g.strokeStyle = '#111'; g.lineWidth = 12; g.beginPath(); g.arc(0, 0, 150, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 128, 0, 7); g.stroke();
    g.fillStyle = '#fff'; g.font = '800 120px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('112', 0, 8); g.restore(); }
  list(x, y, items, t, k) { if (k <= 0) return; const s = this.s; items.forEach(([str, t0, ok], i) => { const kk = seg(t, t0, t0 + 0.3) * k; if (kk <= 0) return; const yy = y + i * 120 * s; const g = this.g; g.save(); g.globalAlpha = clamp(kk * 3); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(x - 20 * s + 6 * s, yy - 50 * s + 8 * s, 560 * s, 100 * s, 30 * s); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(x - 20 * s, yy - 50 * s, 560 * s, 100 * s, 30 * s); g.fill(); g.stroke(); g.restore();
      this.text(str, x + 30 * s, yy + 2 * s, 54 * s, '#111', { align: 'left', stroke: 0, shadow: false, scale: easeOutBack(clamp(kk * 3), 2) }); if (ok !== null) (ok ? this.check : this.cross).call(this, x + 480 * s, yy, seg(t, t0 + 0.15, t0 + 0.4) * k, ok ? 40 : 30); }); }
  shopCard(x, y, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 2.5), 2); g.save(); g.translate(x, y); g.rotate(0.05); g.scale(sc * s, sc * s); const w = 440, h = 300;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 10, -h / 2 + 12, w, h, 34); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 34); g.fill(); g.stroke();
    // car icon
    g.fillStyle = '#3f9ae0'; g.beginPath(); g.roundRect(-150, -40, 300, 70, 20); g.fill(); g.stroke(); g.beginPath(); g.roundRect(-90, -95, 160, 66, 18); g.fill(); g.stroke(); g.fillStyle = '#cfeaf8'; g.fillRect(-75, -84, 60, 44); g.fillRect(-5, -84, 60, 44); g.fillStyle = '#222'; for (const xx of [-90, 90]) { g.beginPath(); g.arc(xx, 32, 30, 0, 7); g.fill(); }
    for (let i = 0; i < 4; i++) this.star.call(this, -170 + i * 110, -115 + (i % 2) * 20, 16, '#ffd21f');
    g.fillStyle = '#2a9a3a'; g.font = '800 54px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('КУПИШЬ НОВУЮ', 0, 100); g.restore(); }
  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam);
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const head = (up = 0.3) => { const f = c.frog; f.group.updateMatrixWorld(true); const v = f.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * f.group.scale.y; return P(v); };
    const onScreen = (p) => p[2] < 1 && p[0] > -200 && p[0] < W + 200 && p[1] > -200 && p[1] < Hh + 200;
    // ---- hook ----
    { const k = win(0.05, 2.25); if (k > 0) { this.text('ЗАГЛОХ', W / 2, Hh * 0.08, 96 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('НА ПУТЯХ?!', W / 2, Hh * 0.08 + 104 * s, 110 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17, rot: -0.03 }); } }
    if (t > 0.05 && t < 0.6) { const [x, y] = head(0.2); this.sweat(x, y, (t * 1.5) % 1, 1); }
    if (t > T(1.2) && t < 2.25) { const [x, y] = head(0.55); this.exclaim(x, y, seg(t, 1.2, 1.5), 0.9); }
    { const k = win(2.28, 2.86, 0.08); if (k > 0) this.stamp('БРОСАЙ КЛЮЧ!', k, '#e8302a', 0.2, 110, -0.1); }
    { const k = win(T(3.62), 3.8, 0.05); if (k > 0) { c.carRoot.updateMatrixWorld(true); const [bx, by] = P(V(c.XHIT + 0.5, 2.0, 0)); this.burst(bx, by, 160 * s, seg(t, 3.62, 3.95), '#ffd21f', 'БАМ!'); }; }
    { const k = win(3.7, 3.82, 0.04); if (k > 0) this.stamp('ВЫЖИЛ!', k, '#2a9a3a', 0.2, 130, -0.12); }
    if ((t > 3.78 && t < 3.95) || (t > 20.4 && t < 21.0)) this.text('◀◀ ПЕРЕМОТКА', W / 2, Hh * 0.47, 80 * s, '#ffffff', { alpha: Math.sin(t * 30) > -0.3 ? 1 : 0.4 });
    // ---- try to start ----
    { const k = win(3.95, 6.95, 0.05); if (k > 0) { this.timer(W / 2, Hh * 0.12, k, lerp(5, 0.2, seg(t, 4.0, 6.95)), true); } }
    { const k = win(4.64, 5.25); if (k > 0) { this.callout('ЗАВОДИТ МОТОР', W * 0.5, Hh * 0.45, W * 0.5, Hh * 0.24, k, { size: 46, dot: false }); } }
    { const k = win(6.95, 7.55, 0.05); if (k > 0) this.stamp('СТОИТ ЖИЗНИ', k, '#e8302a', 0.3, 104, -0.1); }
    // ---- freight train ----
    { const k = win(7.6, 9.25); if (k > 0 && c.tf !== null) { const [x, y] = P(V(c.tf - 6, 4.8, 0)); if (onScreen([x, y, 0])) this.callout('ГРУЗОВОЙ СОСТАВ', x, y, W * 0.5, Hh * 0.13, k, { size: 50 }); } }
    { const k = win(8.5, 9.3); if (k > 0) { this.stamp('НЕ СВЕРНЁТ!', k, '#e8302a', 0.27, 100, -0.08); } }
    { const k = win(9.4, 10.2); if (k > 0) this.callout('ТОРМОЗИТ', W * 0.5, Hh * 0.55, W * 0.5, Hh * 0.2, k, { size: 52, dot: false }); }
    { const k = win(10.35, 12.05, 0.1); if (k > 0 && c.aerial) { const tr = c.trainShot(t); const [x0, y0] = P(V(tr.x, 0, 0)), [x1, y1] = P(V(c.CAR_X, 0, 0)); this.pin(x1, y1, seg(t, 10.4, 10.7), 'ТЫ', '#ffd21f'); this.pin(x0, y0, seg(t, 10.55, 10.85), 'ПОЕЗД', '#ff6a5a');
      const m = Math.round(lerp(0, 1500, smooth(seg(t, 10.6, 11.4)))); this.ruler(x0 - 70 * s, y0, x1 - 70 * s, y1, seg(t, 10.6, 11.5), m >= 1500 ? '1,5+ КМ' : m + ' М'); } }
    // ---- wrong way ----
    { const k = win(12.45, 13.6); if (k > 0) this.stamp('ОШИБКА!', k, '#e8302a', 0.2, 130, -0.12); }
    if (t > 12.9 && t < 13.6) { const [x, y] = head(0.15); this.sweat(x, y, (t * 1.5) % 1, -1); this.sweat(x, y, (t * 1.5 + 0.5) % 1, 1); }
    { const k = win(14.6, 16.4); if (k > 0) { const f = c.H.pos; const [x0, y0] = P(V(f[0] + 0.6, 0.35, -0.38)), [x1, y1] = P(V(f[0] + 9, 0.35, -0.38)); if (onScreen([x1, y1, 0])) this.arrowDashed([[x0, y0], [x1, y1]], t * 2, k, '#ff3a2a'); this.callout('ВДОЛЬ РЕЛЬСОВ', W * 0.5, Hh * 0.62, W * 0.5, Hh * 0.15, k, { size: 52, color: '#ff6a5a', dot: false }); } }
    { const k = win(16.45, 17.3, 0.1); if (k > 0) this.burst(W * 0.32, Hh * 0.4, 240 * s, seg(t, 16.45, 17.4), '#ffd21f', 'БАМ!'); }
    { const k = win(T(18.0), 20.3); if (k > 0) { c.carRoot.updateMatrixWorld(true); const [x, y] = P(c.carRoot.getWorldPosition(V(0, 0, 0)).add(V(0, 1.0, 0))); if (onScreen([x, y, 0])) this.callout('ТАРАН', x, y, x - 40 * s, Hh * 0.17, k, { size: 64, color: '#ff6a5a' }); } }
    { const k = win(19.3, 20.35); if (k > 0) { c.carRoot.updateMatrixWorld(true); const cp = c.carRoot.getWorldPosition(V(0, 0, 0)); const f = c.H.pos; const [x0, y0] = P(V(cp.x + 1, 0.4, -0.3)), [x1, y1] = P(V(f[0] + 0.5, 0.4, -0.38)); if (onScreen([x1, y1, 0])) this.arrowDashed([[x0, y0], [x1, y1]], t * 3, k, '#ff3a2a'); this.text('ТВОЯ ТРАЕКТОРИЯ', W / 2, Hh * 0.62, 60 * s, '#ff6a5a', { scale: easeOutBack(clamp(k * 3), 2) }); } }
    { const k = win(20.28, 20.42, 0.03); if (k > 0) { const [x, y] = head(0.1); this.cross(x, y + 120 * s, 1, 110); } }
    // ---- three rules ----
    { const k = win(21.05, 22.5); if (k > 0) { this.title('ЗАПОМНИ', Hh * 0.08, k, 86, '#ffffff'); this.title('3 ПРАВИЛА', Hh * 0.08 + 100 * s, seg(t, 21.54, 21.8), 110, '#ffd21f');
      for (let i = 0; i < 3; i++) { const kk = seg(t, 21.6 + i * 0.15, 21.9 + i * 0.15) * k; if (kk <= 0) continue; const x = W * (0.28 + i * 0.22), y = Hh * 0.27; const g = this.g; g.save(); g.translate(x, y); const sc = easeOutBack(clamp(kk * 2), 2.5) * s; g.scale(sc, sc); g.fillStyle = '#e8302a'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 70, 0, 7); g.fill(); g.stroke(); g.restore(); this.text(String(i + 1), x, y + 4 * s, 84 * s, '#ffffff', { scale: easeOutBack(clamp(kk * 2), 2.5), stroke: 0.1 }); } } }
    this.rule(1, 'ВЫБЕГАЙ МГНОВЕННО', t, T(22.56), 26.3);
    { const k = win(23.25, 24.5); if (k > 0) { const [x, y] = head(0.35); this.callout('1 СЕКУНДА!', x, y, W * 0.66, Hh * 0.3, k, { size: 50 }); } }
    { const k = win(T(25.0), 26.3); if (k > 0) { c.carRoot.updateMatrixWorld(true); const pb = V(c.CAR_X + 0.4, 0.46 + 0.95, -0.12); const pp = V(c.CAR_X + 0.3, 0.46 + 0.82, 0.12); const [x0, y0] = P(pb), [x1, y1] = P(pp);
      this.callout('ВЕЩИ', x0, y0, W * 0.25, Hh * 0.3, seg(t, 25.1, 25.5) * k, { size: 52 }); this.cross(x0, y0, seg(t, 25.35, 25.6) * k, 44);
      this.callout('ДОКУМЕНТЫ', x1, y1, W * 0.66, Hh * 0.38, seg(t, 25.5, 25.9) * k, { size: 52 }); this.cross(x1, y1, seg(t, 25.8, 26.0) * k, 44); } }
    this.rule(2, 'НАВСТРЕЧУ ПОЕЗДУ|ПОД УГЛОМ', t, T(26.34), 33.1);
    { const k = win(27.0, 29.25, 0.1); if (k > 0) { const pts = [[1.05, -0.05], [0.75, 2.8], [-3.6, 6.6], [-11.5, 13.8]].map(([x, z]) => P(V(x, 0.5, z))); this.arrowDashed(pts.map((p) => [p[0], p[1]]), t * 2, k, '#7ed957');
      const [vx, vy] = P(V(0.75, 0.5, 2.8)), [ax, ay] = P(V(-8, 0.5, 2.8)), [bx, by] = P(V(-3.6, 0.5, 6.6)); const a0 = Math.atan2(ay - vy, ax - vx), a1 = Math.atan2(by - vy, bx - vx); this.angleArc(vx, vy, a0, a1, 110 * s, seg(t, 28.2, 28.7), '45°');
      const [tx, ty] = P(V(Math.max(c.tf ?? -200, -120) - 8, 4.5, 0)); if (c.tf !== null && onScreen([tx, ty, 0])) this.callout('ПОЕЗД', tx, ty, tx + 60 * s, ty - 130 * s, seg(t, 27.5, 27.9) * k, { size: 44, color: '#ff6a5a' }); } }
    { const k = win(29.4, 30.45, 0.08); if (k > 0) { const [x, y] = head(0.4); if (onScreen([x, y, 0])) { this.question(x - 60 * s, y, seg(t, 29.4, 30.4), 0.8); this.exclaim(x + 60 * s, y, seg(t, 29.5, 29.9), 0.7); } this.title('ЗВУЧИТ ДИКО?', Hh * 0.27, k, 84, '#ffffff'); } }
    { const k = win(30.5, 31.2, 0.08); if (k > 0) this.burst(W * 0.62, Hh * 0.36, 220 * s, seg(t, 30.5, 31.3), '#ffd21f', 'БАМ!'); }
    { const k = win(31.45, 33.1); if (k > 0) { const z = [[c.CAR_X + 1, 0, 0], [40, 0, -26], [46, 0, -8], [44, 0, 10], [c.CAR_X + 1, 0, 1.5]].map((p) => P(V(...p))); const [lx, ly] = P(V(26, 0, -6)); this.zone(z, k, '#ff3a2a', 'ОБЛОМКИ', lx, ly);
      const f = c.H.pos; const ring = []; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; ring.push(P(V(f[0] + Math.cos(a) * 2.2, 0.05, f[2] + Math.sin(a) * 2.2))); } const [fx, fy] = P(V(f[0], 0, f[2] + 2.8)); this.zone(ring, seg(t, 31.8, 32.2), '#7ed957', 'ТЫ ЦЕЛ', fx, fy + 70 * s); } }
    // ---- rule 3: subscribe, step away, call ----
    this.rule(3, 'ОТОЙДИ И ЗВОНИ', t, T(33.22), 40.5);
    { const k = win(33.95, 34.95, 0.2); this.phoneUI(t, k, T(34.4)); }
    { const k = win(35.0, 36.2); if (k > 0) { const f = c.H.pos; const [x0, y0] = P(V(-1.6, 0.6, 0)), [x1, y1] = P(V(f[0], 0.4, f[2])); this.arrowDashed([[x0, y0], [x1, y1]], t * 2, k, '#7ed957'); this.callout('ПОДАЛЬШЕ ОТ ПУТЕЙ', W * 0.5, Hh * 0.62, W * 0.5, Hh * 0.17, k, { size: 46, dot: false, color: '#7ed957' }); } }
    { const k = win(36.4, 38.5); if (k > 0) { const [x, y] = P(V(c.PLATE[0], 2.25, c.PLATE[2])); if (onScreen([x, y, 0])) this.callout('СИНЯЯ ТАБЛИЧКА', x, y, W * 0.5, Hh * 0.17, k, { size: 52, color: '#5ab0ff' }); } }
    { const k = win(T(38.6), 39.6); if (k > 0) this.callout('ДИСПЕТЧЕР', W * 0.5, Hh * 0.5, W * 0.62, Hh * 0.18, k, { size: 54, dot: false }); }
    { const k = win(39.5, 40.55); if (k > 0) { this.big112(W * 0.68, Hh * 0.24, k); } }
    // ---- even if the horizon is clear ----
    { const k = win(41.0, 42.25); if (k > 0) { const [x, y] = P(V(-160, 1.5, 0)); if (onScreen([x, y, 0])) { this.ringDashed(x, y, 120 * s, 80 * s, t, k, '#7ed957'); this.callout('ГОРИЗОНТ ЧИСТ', x, y - 90 * s, W * 0.5, Hh * 0.17, k, { size: 54, dot: false, color: '#7ed957' }); } } }
    { const k = win(41.9, 42.45, 0.06); if (k > 0) { this.stamp('НЕ ИЗ МАШИНЫ!', k, '#e8302a', 0.27, 92, -0.08); } }
    { const k = win(42.4, 44.4, 0.15); if (k > 0) this.list(W * 0.1, Hh * 0.1, [['1. ВЫЙДИ', 42.4, true], ['2. ЗВОНИ', 43.56, true]], t, k); }
    // ---- iron ----
    { const k = win(44.5, 45.15, 0.05); if (k > 0) { c.carRoot.updateMatrixWorld(true); const [x, y] = P(c.carRoot.getWorldPosition(V(0, 0, 0)).add(V(0, 1.2, 0))); if (onScreen([x, y, 0])) this.callout('ЖЕЛЕЗО', x, y, x + 80 * s, Hh * 0.16, k, { size: 64 }); } }
    { const k = win(45.12, 45.8, 0.1); if (k > 0) this.burst(W * 0.55, Hh * 0.36, 240 * s, seg(t, 45.1, 45.9), '#ffd21f', 'БАМ!'); }
    { const k = win(45.5, 46.35); if (k > 0) this.shopCard(W * 0.5, Hh * 0.2, k); }
    { const k = win(46.5, 48.15); if (k > 0) { const [x, y] = P(c.key.position.clone()); this.callout('КЛЮЧ', x, y, W * 0.36, Hh * 0.2, k, { size: 56 }); this.cross(x, y, seg(t, 47.3, 47.6) * k, 90); if (t > 47.3) this.stamp('НЕ СПАСЁТ', seg(t, 47.3, 48.1), '#e8302a', 0.3, 92, -0.08); } }
    { const k = win(48.4, 50.0); if (k > 0) { const f = c.frog; f.group.updateMatrixWorld(true); const la = f.knees[0].getWorldPosition(V(0, 0, 0)), lb = f.knees[1].getWorldPosition(V(0, 0, 0)); const [x0, y0] = P(la), [x1, y1] = P(lb); this.callout('НОГИ', (x0 + x1) / 2, (y0 + y1) / 2, W * 0.7, Hh * 0.3, k, { size: 72 }); } }
    { const k = win(49.3, 52.2); if (k > 0) { this.title('СПАСУТ ТОЛЬКО', Hh * 0.08, k, 78, '#ffffff'); this.title('ТВОИ НОГИ!', Hh * 0.08 + 96 * s, seg(t, 49.5, 49.8), 116, '#ffd21f'); if (t > 49.9) this.confetti(t, 49.9, 1); } }
    this.subtitles(t); this.end();
    function T(x) { return x; }
  }
}
for (const k of ['stamp', 'cross', 'check', 'ringDashed', 'phoneUI', 'finger', 'heart', 'speedLines', 'confetti']) RailHUD.prototype[k] = TornadoHUD.prototype[k];
// channel name for this story: «ЛЯГУШ» (the shared tornado phone UI is reused with its labels swapped)
RailHUD.prototype.phoneUI = function (...a) {
  const g = this.g, ft = g.fillText; g.fillText = function (s, ...r) { return ft.call(this, s === 'ДОКМАН' ? 'ЛЯГУШ' : s === 'Д' ? 'Л' : s, ...r); };
  try { TornadoHUD.prototype.phoneUI.apply(this, a); } finally { delete g.fillText; }
};
