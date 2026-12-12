// Оверлей «Заглох на переезде» (стиль 3): субтитры по одному слову, белые плашки-сноски (живут в мире), бейджи правил,
// линейка «1,5 КМ», красный штамп «ОШИБКА», стрелки пути (красная/зелёная), угол 45°, экран телефона «112», чек-лист, итог.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, 'Машина'], [0.58, 'заглохла'], [1.12, 'прямо'], [1.34, 'на'], [1.56, 'путях?'], [2.28, 'Бросай'], [2.76, 'ключ'], [2.98, 'зажигания!'],
  [3.9, 'Попытка'], [4.3, 'завести'], [4.64, 'мотор'], [4.98, 'в'], [5.26, 'последнюю'], [5.6, 'секунду'], [6.1, 'стоит'], [6.44, 'людям'], [6.74, 'жизни.'],
  [7.58, 'Грузовой'], [8.04, 'состав'], [8.34, 'не'], [8.54, 'свернёт —'], [9.32, 'его'], [9.44, 'тормозной'], [9.94, 'путь'], [10.16, 'больше'], [10.54, 'полутора'], [11.16, 'километров.'],
  [12.08, 'Главная'], [12.52, 'ошибка'], [12.88, 'в'], [13.0, 'панике —'], [13.66, 'выскочить'], [14.22, 'и'], [14.42, 'побежать'], [14.88, 'вдоль'], [15.16, 'рельсов'], [15.62, 'от'], [15.78, 'поезда.'],
  [16.38, 'При'], [16.54, 'ударе'], [16.98, 'вашу'], [17.28, 'машину'], [17.6, 'снесёт'], [18.02, 'вперёд'], [18.4, 'как'], [18.64, 'таран —'], [19.38, 'прямо'], [19.62, 'по'], [19.84, 'вашей'], [20.1, 'траектории.'],
  [21.02, 'Запомни'], [21.54, 'три'], [21.8, 'правила.'], [22.56, 'Первое —'], [23.2, 'выбегай'], [23.66, 'мгновенно,'], [24.6, 'забудь'], [24.94, 'про'], [25.16, 'вещи'], [25.42, 'и'], [25.56, 'документы.'],
  [26.34, 'Второе —'], [26.98, 'беги'], [27.34, 'навстречу'], [27.8, 'поезду'], [28.2, 'под'], [28.4, 'углом'], [28.74, 'от'], [28.98, 'путей.'], [29.36, 'Звучит'], [30.08, 'дико,'], [30.54, 'но'], [30.78, 'так'], [31.04, 'ты'], [31.2, 'уйдёшь'], [31.52, 'от'], [31.7, 'разлетающихся'], [32.5, 'обломков.'],
  [33.22, 'Третье —'], [33.88, 'подпишись'], [34.26, 'на'], [34.4, 'канал'], [34.68, 'и'], [34.92, 'отойди'], [35.28, 'подальше'], [35.92, 'и'], [36.22, 'звони'], [36.52, 'диспетчеру'], [37.06, 'по'], [37.26, 'номеру'], [37.56, 'на'], [37.74, 'синей'], [37.96, 'табличке'], [38.4, 'у'], [38.56, 'переезда'], [39.18, 'или'], [39.48, 'в'], [39.66, '112.'],
  [40.58, 'Даже'], [40.84, 'если'], [41.18, 'горизонт'], [41.74, 'чист —'], [42.34, 'сначала'], [42.64, 'выйди,'], [43.56, 'потом'], [43.72, 'звони.'],
  [44.46, 'Железо'], [44.86, 'можно'], [45.08, 'купить'], [45.48, 'новое,'], [46.12, 'а'], [46.24, 'ключ'], [46.42, 'зажигания'], [47.02, 'тебя'], [47.22, 'не'], [47.48, 'спасёт.'], [48.16, 'Спасут'], [48.76, 'только'], [49.14, 'твои'], [49.44, 'ноги.'], [50.4, '']];
const KEY = new Set(['заглохла', 'путях?', 'Бросай', 'ключ', 'зажигания!', 'последнюю', 'секунду', 'жизни.', 'Грузовой', 'свернёт —', 'тормозной', 'полутора', 'километров.', 'ошибка', 'выскочить', 'вдоль', 'рельсов',
  'таран —', 'траектории.', 'три', 'правила.', 'Первое —', 'мгновенно,', 'Второе —', 'навстречу', 'углом', 'обломков.', 'Третье —', 'подпишись', 'подальше', 'диспетчеру', 'синей', 'табличке', '112.', 'горизонт', 'сначала', 'выйди,', 'звони.', 'Железо', 'спасёт.', 'ноги.']);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class RailHUD extends HUDBase {
  constructor(renderer, W, H, end) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end, subY: 0.72 }); }
  plaque(str, ax, ay, bx, by, k, size = 38) { this.callout(str, ax, ay, bx, by, k, { color: '#ffffff', textCol: '#111', size }); }
  // red cross stamp
  cross(x, y, r, k, col = '#e8261c') { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.4); g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(-0.06); g.lineCap = 'round';
    for (const [w, c] of [[r * 0.42 + 8 * s, '#111'], [r * 0.42, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  check(x, y, r, k, col = '#36c24a') { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.4); g.save(); g.translate(x, y); g.scale(sc, sc); g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [w, c] of [[r * 0.4 + 8 * s, '#111'], [r * 0.4, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, 0); g.lineTo(-r * 0.3, r * 0.65); g.lineTo(r, -r * 0.7); g.stroke(); } g.restore(); }
  stamp(str, x, y, k, col = '#e8261c', size = 84) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.6) * (1 + 0.6 * (1 - clamp(k * 3))); g.save(); g.translate(x, y); g.rotate(-0.08); g.scale(sc, sc); g.globalAlpha = clamp(k * 4);
    g.font = `800 ${size * s}px Mont`; const w = g.measureText(str).width + 60 * s, h = size * 1.35 * s; g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -h / 2 + 8 * s, w, h, 18 * s); g.fill();
    g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = 8 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 18 * s); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, 4 * s); g.restore(); }
  badge(n, str, k) { if (k <= 0) return; const g = this.g, s = this.s; const y = this.H * 0.105; const sc = easeOutBack(clamp(k * 2.5), 2.0); g.save(); g.translate(this.W / 2, y); g.scale(sc, sc);
    g.font = `800 ${46 * s}px Mont`; const tw = g.measureText(str).width; const h = 96 * s, w = tw + h + 60 * s;
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -h / 2 + 8 * s, w, h, h / 2); g.fill();
    g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h / 2); g.fill(); g.stroke();
    g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(-w / 2 + h / 2, 0, h / 2 - 9 * s, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${56 * s}px Mont`; g.fillText(String(n), -w / 2 + h / 2, 3 * s);
    g.font = `800 ${46 * s}px Mont`; g.textAlign = 'left'; g.fillText(str, -w / 2 + h + 14 * s, 3 * s); g.restore(); }
  arrowPath(pts, k, col, phase) { if (k <= 0 || pts.length < 2) return; const n = Math.max(2, Math.round(pts.length * clamp(k))); this.arrowDashed(pts.slice(0, n), phase, 1, col); }
  phoneCard(t, k) { if (k <= 0) return; const g = this.g, s = this.s; const w = 330 * s, h = 560 * s; const x = this.W - w / 2 - 50 * s, y = this.H * 0.33; const sc = easeOutBack(clamp(k * 2.5), 1.8);
    g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(0.05);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 8 * s, -h / 2 + 10 * s, w, h, 44 * s); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 44 * s); g.fill();
    const gr = g.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, '#1d3c6e'); gr.addColorStop(1, '#0d1a30'); g.fillStyle = gr; g.beginPath(); g.roundRect(-w / 2 + 14 * s, -h / 2 + 14 * s, w - 28 * s, h - 28 * s, 34 * s); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#9fb8de'; g.font = `800 ${26 * s}px Mont`; g.fillText('ВЫЗОВ…', 0, -h * 0.3);
    g.fillStyle = '#fff'; g.font = `800 ${104 * s}px Mont`; g.fillText('112', 0, -h * 0.13);
    const sec = Math.floor(Math.max(0, t - 39.6)); g.font = `800 ${28 * s}px Mont`; g.fillStyle = '#c8d6ee'; g.fillText(`00:0${Math.min(9, sec)}`, 0, h * 0.0);
    for (let i = 0; i < 3; i++) { const u = (t * 1.4 + i / 3) % 1; g.strokeStyle = `rgba(80,220,110,${1 - u})`; g.lineWidth = 5 * s; g.beginPath(); g.arc(0, h * 0.28, (40 + u * 50) * s, 0, 7); g.stroke(); }
    g.fillStyle = '#2fc54a'; g.beginPath(); g.arc(0, h * 0.28, 44 * s, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `800 ${44 * s}px Mont`; g.fillText('☎', 0, h * 0.28 + 2 * s);
    g.restore(); }
  checklist(items, x, y, t0s, t) { const g = this.g, s = this.s; items.forEach((str, i) => { const k = seg(t, t0s[i], t0s[i] + 0.35); if (k <= 0) return; const yy = y + i * 108 * s; const sc = easeOutBack(clamp(k * 1.5), 2);
      g.save(); g.translate(x, yy); g.scale(sc, sc); g.font = `800 ${48 * s}px Mont`; const w = g.measureText(str).width + 140 * s, h = 88 * s;
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(6 * s, -h / 2 + 8 * s, w, h, 22 * s); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(0, -h / 2, w, h, 22 * s); g.fill(); g.stroke();
      g.fillStyle = '#111'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(str, 30 * s, 3 * s); g.restore();
      this.check(x + (w0(g, str, s) + 150 * s) * sc, yy, 26 * s, seg(t, t0s[i] + 0.25, t0s[i] + 0.6)); }); }
  draw(t, W) {
    this.begin();
    const { S, cam } = W; const P = (v) => this.proj(v, cam); const s = this.s;
    const inShot = (a, b) => S.t0 >= a - 1e-3 && S.t0 < b;
    // 3: ключ — кольцо внимания
    if (inShot(2.28, 3.9)) { const [x, y] = P(W.CU.key.getWorldPosition(V(0, 0, 0))); this.ringWaves(x, y + 20 * s, t, seg(t, 2.7, 2.9) * (1 - seg(t, 3.7, 3.9))); }
    // 4: дистанция до поезда «тает»
    if (inShot(3.9, 6.44)) { const d = Math.max(0, W.tx - W.XC); const [x, y] = P(V(W.tx, 4.8, 0)); this.plaque(`ДО ПОЕЗДА ${Math.round(d)} М`, x, y, x + 60 * s, y - 230 * s, seg(t, 4.2, 4.5)); }
    // 6: масса состава
    if (inShot(7.58, 9.32)) { const [x, y] = P(V(W.tx + 60, 4.5, 0)); this.plaque('6 000 ТОНН', x, y, x - 40 * s, y - 260 * s, seg(t, 8.0, 8.3)); }
    // 7: тормоза
    if (inShot(9.32, 10.54)) { const [x, y] = P(V(W.tx + 4.6, 0.95, 0.85)); this.plaque('ТОРМОЗИТ…', x, y, x - 80 * s, y - 330 * s, seg(t, 9.5, 9.8)); }
    // 8: линейка до переезда, 1,5 км
    if (inShot(10.54, 12.08)) { const k = smooth(seg(t, 10.7, 11.5)); const x0 = W.tx - 2, x1 = lerp(x0, 0, k); const pts = []; for (let i = 0; i <= 24; i++) { const x = lerp(x0, x1, i / 24); const p = P(V(x, 0.9, 2.6)); if (p[2] < 1) pts.push(p); }
      const g = this.g; if (pts.length > 1) { g.save(); g.lineCap = 'round'; for (const [w, c] of [[16 * s, '#111'], [9 * s, '#ffd21f']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); } g.restore(); }
      const [cx, cy] = P(V(-1.75, 0.8, 0)); const m = Math.round(k * 1500 / 10) * 10; const str = k < 1 ? `${m >= 1000 ? Math.floor(m / 1000) + ' ' + String(m % 1000).padStart(3, '0') : m} М` : '1,5 КМ +';
      this.plaque(str, cx, cy, cx + 30 * s, cy - 300 * s, seg(t, 10.75, 11.0), 50); this.text('ПЕРЕЕЗД', cx, cy + 46 * s, 34 * s, '#ffffff', { scale: easeOutBack(seg(t, 10.8, 11.1), 2) }); }
    // 9: ошибка
    if (inShot(12.08, 14.22)) this.stamp('ОШИБКА!', this.W / 2, this.H * 0.18, seg(t, 12.52, 12.75));
    // 10: красный путь вдоль рельсов
    if (inShot(14.22, 16.38)) { const h = W.heroNow; if (h) { const pts = []; for (let i = 0; i <= 9; i++) { const p = P(V(h.p[0] - 1 - i * 1.0, 0.25, 2.2)); if (p[2] < 1) pts.push(p); } this.arrowPath(pts, seg(t, 14.9, 15.5), '#ff3a2a', t * 1.5); if (pts.length) { const e = pts[pts.length - 1]; this.cross(e[0], e[1] - 70 * s, 46 * s, seg(t, 15.6, 15.85)); } } }
    // 12: «как таран»
    if (inShot(18.4, 19.38)) { const [x, y] = P(W.car.position.clone().add(V(0, 1.6, 0))); this.plaque('КАК ТАРАН', x, y, x + 40 * s, y - 260 * s, seg(t, 18.5, 18.75)); }
    // 13: траектория — стоп-кадр
    if (inShot(19.38, 21.02)) { const h = W.heroNow; if (h) { const [hx, hy] = P(V(h.p[0], 1, h.p[2])); this.cross(hx, hy, 52 * s, seg(t, 19.9, 20.15)); const [cx, cy] = P(W.car.position.clone().add(V(0, 0.8, 0))); this.arrowDashed([[cx, cy], [lerp(cx, hx, 0.85), lerp(cy, hy, 0.85)]], t * 1.5, seg(t, 19.5, 19.8), '#ff3a2a');
      this.plaque('ТРАЕКТОРИЯ МАШИНЫ', cx, cy, this.W * 0.5, this.H * 0.16, seg(t, 19.55, 19.85), 40); } }
    // 14: три правила
    if (inShot(21.02, 22.56)) this.title('3 ПРАВИЛА', this.H * 0.2, seg(t, 21.5, 21.8), 120, '#ffd21f');
    // правило 1
    if (t >= 22.56 && t < 26.34) this.badge(1, 'ВЫБЕГАЙ СРАЗУ', seg(t, 22.6, 22.85) * (1 - seg(t, 26.2, 26.34)));
    if (inShot(24.6, 26.34)) { const [sx, sy] = P(W.suit.getWorldPosition(V(0, 0, 0)).add(V(0, 0.12, 0))); this.plaque('ВЕЩИ', sx, sy, sx - 150 * s, sy - 330 * s, seg(t, 25.1, 25.35)); this.cross(sx, sy, 40 * s, seg(t, 25.35, 25.55));
      const [dx, dy] = P(W.docs.getWorldPosition(V(0, 0, 0))); this.plaque('ДОКУМЕНТЫ', dx, dy, dx - 150 * s, dy - 230 * s, seg(t, 25.55, 25.8)); this.cross(dx, dy, 36 * s, seg(t, 25.8, 26.0)); }
    // правило 2
    if (t >= 26.34 && t < 33.22) this.badge(2, 'НАВСТРЕЧУ ПОД УГЛОМ', seg(t, 26.4, 26.65) * (1 - seg(t, 33.1, 33.22)));
    if (inShot(26.34, 28.2)) { const h = W.heroNow; if (h) { const pts = []; for (let i = 1; i <= 12; i++) { const p = P(V(h.p[0] + i * 0.75, 0.15, h.p[2] + i * 0.75)); if (p[2] < 1) pts.push(p); } this.arrowPath(pts, seg(t, 26.9, 27.4), '#3ad25a', t * 1.5); } }
    if (inShot(28.2, 29.36)) { // схема: путь 45°, зона обломков
      const O = V(-0.5, 0.2, 0.4); const [ox, oy] = P(O); const g = this.g; const kA = seg(t, 28.3, 28.6);
      const pts = []; for (let i = 0; i <= 12; i++) { pts.push(P(V(O.x + i * 2.2, 0.2, O.z + i * 2.2))); } this.arrowPath(pts, kA, '#3ad25a', t * 1.5);
      // debris zone along -x
      const z1 = P(V(-0.5, 0.2, -3.5)), z2 = P(V(-0.5, 0.2, 4)), z3 = P(V(-30, 0.2, 7)), z4 = P(V(-30, 0.2, -6)); g.save(); g.globalAlpha = 0.38 * seg(t, 28.4, 28.7); g.fillStyle = '#ff2a1a'; g.beginPath(); g.moveTo(z1[0], z1[1]); g.lineTo(z2[0], z2[1]); g.lineTo(z3[0], z3[1]); g.lineTo(z4[0], z4[1]); g.closePath(); g.fill(); g.restore();
      const zc = P(V(-9, 0.2, 0.5)); this.plaque('ОБЛОМКИ', zc[0], zc[1], zc[0] - 60 * s, zc[1] + 120 * s, seg(t, 28.55, 28.8));
      // angle arc between the track (+x) and the path
      const kB = seg(t, 28.6, 28.9); if (kB > 0) { const R = 6; const arc = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI / 4 * kB; arc.push(P(V(O.x + Math.cos(a) * R, 0.2, O.z + Math.sin(a) * R))); } g.save(); g.lineCap = 'round'; for (const [w, c] of [[12 * s, '#111'], [6 * s, '#fff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); arc.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); } g.restore();
        const lp = P(V(O.x + Math.cos(Math.PI / 8) * (R + 3.2), 0.2, O.z + Math.sin(Math.PI / 8) * (R + 3.2))); this.text('45°', lp[0], lp[1], 64 * s, '#ffffff', { scale: easeOutBack(kB, 2) }); }
      const h = W.heroNow; if (h) { const [hx, hy] = P(V(h.p[0], 0.5, h.p[2])); const g2 = this.g; g2.save(); g2.strokeStyle = '#fff'; g2.lineWidth = 6 * s; g2.beginPath(); g2.arc(hx, hy, 26 * s, 0, 7); g2.stroke(); g2.restore(); this.text('ТЫ', hx + 52 * s, hy, 40 * s, '#ffffff', { scale: easeOutBack(seg(t, 28.35, 28.6), 2) }); }
      const tp = P(V(Math.min(W.tx, 28), 0.2, 0)); this.arrowDashed([[tp[0], tp[1] - 60 * s], [tp[0], tp[1] + 40 * s]], t * 2, seg(t, 28.3, 28.5), '#ff3a2a'); }
    if (inShot(31.04, 33.22)) { const [x, y] = P(V(-12, 1.0, 1.5)); this.plaque('ОБЛОМКИ ЛЕТЯТ ВПЕРЁД', x, y, x + 60 * s, y - 280 * s, seg(t, 31.9, 32.2)); const h = W.heroNow; if (h) { const [hx, hy] = P(V(h.p[0], 2.1, h.p[2])); this.check(hx, hy - 30 * s, 40 * s, seg(t, 32.3, 32.6)); } }
    // правило 3
    if (t >= 33.22 && t < 40.58) this.badge(3, 'ОТОЙДИ И ЗВОНИ', seg(t, 33.3, 33.55) * (1 - seg(t, 40.45, 40.58)));
    if (inShot(36.52, 39.18)) { const [x, y] = P(W.BLUE_PLATE.clone().add(V(0, -0.02, 0))); this.ringWaves(x, y, t, seg(t, 37.2, 37.45) * (1 - seg(t, 39.0, 39.18))); }
    if (inShot(39.18, 40.58)) this.phoneCard(t, seg(t, 39.4, 39.7));
    // сначала выйди, потом звони
    if (inShot(42.34, 44.46)) this.checklist(['1. ВЫЙДИ', '2. ЗВОНИ'], 70 * s, this.H * 0.12, [42.64, 43.62], t);
    // ключ не спасёт
    if (inShot(46.12, 48.16)) { const [x, y] = P(W.GK); this.cross(x, y, 70 * s, seg(t, 47.45, 47.7)); }
    // итог
    if (t > 49.9) { const k = seg(t, 49.9, 50.3); this.checklist(['ВЫБЕГАЙ СРАЗУ', 'НАВСТРЕЧУ ПОД УГЛОМ', 'ОТОЙДИ И ЗВОНИ'], 70 * s, this.H * 0.1, [49.9, 50.2, 50.5], t); }
    this.subtitles(t);
    this.end();
  }
}
function w0(g, str, s) { g.save(); g.font = `800 ${48 * s}px Mont`; const w = g.measureText(str).width + 140 * s; g.restore(); return w - 90 * s; }
