// Overlay for «Фура без тормозов»: matte design (src/matte_hud.js) + speedometer, distance to the station, rewind, ruler, section labels, price.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { MatteHUD, INK, CREAM, CORAL, MINT, SUN, SKY } from '../matte_hud.js';

const WORDS = [[0.0, 'У'], [0.16, 'этого'], [0.4, 'дальнобойщика'], [1.12, 'отказали'], [1.52, 'тормоза'], [1.96, 'в'], [2.22, 'самом'], [2.36, 'неподходящем'], [3.12, 'месте'], [3.54, 'Это'], [3.76, 'могло'], [4.08, 'закончиться'], [4.56, 'очень'], [4.94, 'плохим'], [5.26, 'исходом'], [5.76, 'ведь'], [5.9, 'многотонная'], [6.56, 'фура'], [6.86, 'мчалась'], [7.24, 'прямо'], [7.62, 'на'], [7.9, 'атомную'], [8.38, 'станцию'],
  [8.9, 'Но'], [9.04, 'за'], [9.22, 'день'], [9.32, 'до'], [9.56, 'этого'], [9.82, 'инженеры'], [10.28, 'уже'], [10.62, 'придумали'], [11.02, 'способ'], [11.34, 'останавливать'], [12.04, 'такие'], [12.3, 'неуправляемые'], [12.94, 'махины'], [13.4, 'Для'], [13.58, 'начала'], [13.94, 'они'], [14.2, 'проложили'], [14.64, 'отдельную'], [15.16, 'дорогу'], [15.52, 'длиной'], [15.8, 'около'], [16.1, '300'], [16.42, 'метров'], [17.08, 'которая'], [17.26, 'ответвляется'], [17.9, 'от'], [18.08, 'основной'], [18.42, 'трассы'],
  [18.84, 'Затем'], [19.22, 'строительная'], [19.74, 'техника'], [20.1, 'расчищает'], [20.66, 'участок'], [21.1, 'и'], [21.22, 'подготавливает'], [21.88, 'специальное'], [22.4, 'углубление'], [23.0, 'После'], [23.3, 'этого'], [23.54, 'нужно'], [23.8, 'установить'], [24.26, 'дренаж'], [24.78, 'чтобы'], [24.9, 'вода'], [25.2, 'не'], [25.36, 'размывала'], [25.74, 'конструкцию'], [26.42, 'и'], [26.6, 'засыпать'], [26.98, 'всю'], [27.18, 'полосу'], [27.64, 'толстым'], [28.1, 'слоем'], [28.36, 'рыхлого'], [28.8, 'гравия'], [29.1, 'и'], [29.24, 'песка'],
  [29.6, 'Но'], [29.8, 'чтобы'], [29.98, 'грузовик'], [30.38, 'случайно'], [30.88, 'не'], [31.06, 'вылетел'], [31.36, 'за'], [31.48, 'пределы'], [31.82, 'съезда'], [32.28, 'по'], [32.36, 'бокам'], [32.66, 'дополнительно'], [33.24, 'насыпают'], [33.72, 'земляные'], [34.2, 'валы'], [34.62, 'И'], [34.74, 'теперь'], [35.24, 'если'], [35.34, 'у'], [35.52, 'фуры'], [35.68, 'откажут'], [36.14, 'тормоза'], [36.76, 'водителю'], [37.1, 'достаточно'], [37.58, 'свернуть'], [37.94, 'на'], [38.1, 'эту'], [38.24, 'полосу'],
  [38.78, 'где'], [38.88, 'глубокий'], [39.32, 'гравий'], [39.64, 'и'], [39.82, 'песок'], [40.06, 'постепенно'], [40.68, 'поглотят'], [41.18, 'всю'], [41.38, 'её'], [41.62, 'скорость'], [42.04, 'А'], [42.26, 'стоит'], [42.42, 'эта'], [42.58, 'услуга'], [43.02, '10'], [43.28, 'тысяч'], [43.62, 'долларов'], [44.12, 'Пользуйтесь']];
const KEY = new Set(['дальнобойщика', 'отказали', 'тормоза', 'неподходящем', 'плохим', 'исходом', 'многотонная', 'фура', 'атомную', 'станцию', 'инженеры', 'придумали', 'способ', 'останавливать', 'неуправляемые', 'махины', 'дорогу', '300', 'метров', 'ответвляется', 'расчищает', 'углубление', 'дренаж', 'вода', 'засыпать', 'толстым', 'гравия', 'песка', 'вылетел', 'земляные', 'валы', 'откажут', 'свернуть', 'полосу', 'глубокий', 'гравий', 'песок', 'поглотят', 'скорость', '10', 'тысяч', 'долларов', 'Пользуйтесь']);

export class TruckHUD extends MatteHUD {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, end: 45.0 }); }
  // softer words: longer fade, small rise, the marker is already full when it appears
  subtitles(t) { const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p) return; const g = this.g, s = this.s, w = p.words[0], key = this.KEY.has(w), k = smooth(seg(t, p.t - 0.02, p.t + 0.14)), x = this.W / 2, y = this.H * this.subY + (1 - k) * 12 * s; g.save(); g.globalAlpha = 0.45 + 0.55 * k; const [px, tw] = this.fit(w, 104 * s, this.W * 0.86, 'Sub'); if (key) this.marker(x, y, tw + px * 0.55, px * 1.28, 1); g.font = `800 ${px}px Sub`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; if (key) this.noShadow(); else this.shadow(16, 4, 0.95); for (let i = 0; i < (key ? 1 : 3); i++) g.fillText(w, x, y + px * 0.05); g.restore(); }
  // matte speedometer; v km/h
  speed(v, x, y, k, t, R = 125) { if (k <= 0) return; const g = this.g, s = this.s, e = easeOut(clamp(k * 2)), a0 = Math.PI * 0.8, a1 = Math.PI * 2.2, u = clamp(v / 160), hot = v > 100; R *= s; g.save(); g.globalAlpha = clamp(k * 3); g.translate(x + 0, y + (1 - e) * 60 * s); this.shadow(); g.fillStyle = CREAM; g.beginPath(); g.arc(0, 0, R * 1.22, 0, 7); g.fill(); this.noShadow(); g.lineCap = 'round'; g.lineWidth = R * 0.2; g.strokeStyle = 'rgba(51,35,63,0.12)'; g.beginPath(); g.arc(0, 0, R * 0.95, a0, a1); g.stroke(); if (u > 0.01) { g.strokeStyle = hot ? CORAL : v > 45 ? SUN : MINT; g.beginPath(); g.arc(0, 0, R * 0.95, a0, lerp(a0, a1, u)); g.stroke(); }
    const a = lerp(a0, a1, u); g.strokeStyle = INK; g.lineWidth = R * 0.075; g.beginPath(); g.moveTo(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5); g.lineTo(Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86); g.stroke(); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${R * 0.55}px Head`; g.fillText(String(Math.round(v)), 0, R * 0.02); g.font = `800 ${R * 0.24}px Sub`; g.fillText('км/ч', 0, R * 0.52); g.restore(); }
  // rewind: two arrows + soft horizontal bands
  rewind(t, k) { if (k <= 0) return; const g = this.g, s = this.s, W = this.W, H = this.H; g.save(); g.globalAlpha = 0.32 * k; for (let i = 0; i < 9; i++) { const y = ((hash(i) + t * (1.4 + hash(i * 3))) % 1) * H; g.fillStyle = i % 2 ? CREAM : INK; g.fillRect(0, y, W, (10 + hash(i * 7) * 34) * s); } g.globalAlpha = k; g.translate(W / 2, H * 0.42); this.shadow(); g.fillStyle = CREAM; for (const x of [-95, 35]) { g.beginPath(); g.moveTo((x - 45) * s, 0); g.lineTo((x + 55) * s, -78 * s); g.lineTo((x + 55) * s, 78 * s); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 22 * s; g.strokeStyle = CREAM; g.stroke(); g.fill(); } g.restore(); }
  // polyline through screen points with a moving head
  route(pts, k, col, w = 20) { if (k <= 0 || pts.length < 2) return; const g = this.g, s = this.s, n = Math.max(1, Math.floor((pts.length - 1) * clamp(k))); g.save(); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = col; g.lineWidth = w * s; this.shadow(14, 5, 0.4); g.beginPath(); pts.slice(0, n + 1).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); const [x1, y1] = pts[n], [x0, y0] = pts[Math.max(0, n - 2)]; g.translate(x1, y1); g.rotate(Math.atan2(y1 - y0, x1 - x0)); const q = w * 1.7 * s; g.beginPath(); g.moveTo(-q, -q); g.lineTo(0, 0); g.lineTo(-q, q); g.stroke(); g.restore(); }
  // vertical measuring bar with a label
  depth(x, y0, y1, str, k) { if (k <= 0) return; const g = this.g, s = this.s, y = lerp(y0, y1, smooth(clamp(k * 1.5))); g.save(); g.globalAlpha = clamp(k * 3); g.strokeStyle = CREAM; g.lineCap = 'round'; g.lineWidth = 13 * s; this.shadow(12, 4, 0.5); g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y); for (const q of [y0, y]) { g.moveTo(x - 34 * s, q); g.lineTo(x + 34 * s, q); } g.stroke(); g.restore(); this.tag(str, x + 150 * s, (y0 + y1) / 2, k, CREAM, INK, 50); }
  cross(x, y, k, r = 70) { if (k <= 0) return; const g = this.g, s = this.s, e = easeOutBack(clamp(k * 2), 1.4) * s; g.save(); g.translate(x, y); g.scale(e, e); this.shadow(16, 5); g.fillStyle = CORAL; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); this.noShadow(); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = r * 0.26; const q = r * 0.38; g.beginPath(); g.moveTo(-q, -q); g.lineTo(q, q); g.moveTo(q, -q); g.lineTo(-q, q); g.stroke(); g.restore(); }
  edge(k, col = '255,60,45') { if (k <= 0) return; const g = this.g, W = this.W, H = this.H; g.save(); const gr = g.createRadialGradient(W / 2, H * 0.45, W * 0.45, W / 2, H * 0.45, H * 0.62); gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(1, `rgba(${col},${0.5 * k})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore(); }

  poster(t, cam) { this.begin(); const s = this.s, W = this.W, H = this.H; void t; void cam; // all text inside 9-74 % of the height (YouTube cover crop)
    this.head('ОТКАЗАЛИ', H * 0.13, 1, 150, '#ffffff', W / 2, W * 0.86); this.marker(W / 2, H * 0.208, 900 * s, 180 * s, 1); this.head('ТОРМОЗА!', H * 0.21, 1, 150, '#ffffff', W / 2, W * 0.8); this.speed(140, W * 0.2, H * 0.335, 1, 0, 118); this.end(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s, W = this.W, H = this.H, V = (x, y, z) => this.proj(new THREE.Vector3(x, y, z), cam); const win = (a, b, f = 0.15) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - f, b)));
    const kmh = c.v * 3.6 * 1.3;
    // hook
    this.edge((t < 1.1 || (t > 3.5 && t < 4.5) || (t > 34.6 && t < 36.7) ? 1 : 0) * (0.7 + 0.2 * Math.sin(t * 5)));
    if (t < 1.1) { this.marker(W / 2, H * 0.095, 900 * s, 190 * s, 1); this.head('НЕТ ТОРМОЗОВ!', H * 0.097, 1, 100 * (1 + 0.012 * Math.sin(t * 6)), '#ffffff', W / 2, W * 0.78); }
    this.tag('ТОРМОЗ', W * 0.3, H * 0.13, win(1.12, 2.0, 0.08), CREAM, INK, 66); this.cross(W * 0.62, H * 0.13, seg(t, 1.45, 1.75) * (t < 2 ? 1 : 0));
    this.speed(lerp(118, 140, seg(t, 2.0, 3.3)), W * 0.8, H * 0.12, win(2.05, 3.5, 0.08), t);
    { const k = win(2.85, 3.52, 0.06); if (k) { const [x, y] = V(c.stX + 45, 17, 0); this.callout('АТОМНАЯ СТАНЦИЯ', x, y, W * 0.4, H * 0.24, k, { bg: CORAL, fg: '#fff', size: 48 }); } }
    this.tag('ЧТО МОГЛО СЛУЧИТЬСЯ', W / 2, H * 0.1, win(4.56, 5.74, 0.06), CORAL, '#fff', 60);
    // chase
    this.tag('40 ТОНН', W * 0.33, H * 0.11, win(5.9, 7.2), CREAM, INK, 84); if (t > 5.76 && t < 8.86) { this.speed(140, W * 0.8, H * 0.12, seg(t, 5.76, 6.0), t); }
    { const k = win(7.3, 8.86, 0.05); if (k) { const m = Math.max(0, Math.round((c.stX - c.x - 3) * 2.2 / 5) * 5); this.tag('ДО СТАНЦИИ ' + m + ' М', W * 0.4, H * 0.215, k, CORAL, '#fff', 50); } }
    // the day before
    this.rewind(t, t > 8.84 && t < 9.4 ? 1 - seg(t, 9.22, 9.4) : 0); this.tag('ЗА ДЕНЬ ДО ЭТОГО', W / 2, H * 0.11, win(9.05, 10.5), CREAM, INK, 66); this.tag('ЕСТЬ ИДЕЯ!', W / 2, H * 0.11, win(10.62, 11.5), MINT, '#fff', 78);
    this.tag('СТОП!', W * 0.5, H * 0.13, win(12.85, 13.4, 0.06), MINT, '#fff', 96);
    // four stages
    this.step(1, 'ДОРОГА-СЪЕЗД', t, 13.94, 18.8, 5);
    { const k = win(15.7, 17.05); if (k) { const P = []; for (let x = 4; x <= 86; x += 4) { const [px, py] = V(x, 0.3, c.zP(x) + 3.4); P.push([px, py]); } this.route(P, smooth(seg(t, 15.7, 16.4)), CREAM, 14); const m = P[Math.floor(P.length * 0.45)]; this.tag('≈ 300 МЕТРОВ', Math.min(m[0], W * 0.62), m[1], seg(t, 16.05, 16.3) * k, CREAM, INK, 72); } }
    { const k = win(17.2, 18.84); if (k) { const P = [], Q = []; for (let x = -14; x <= 44; x += 2) { P.push(V(x, 0.3, c.zP(x)).slice(0, 2)); Q.push(V(x, 0.3, -1.2).slice(0, 2)); } this.route(Q, smooth(seg(t, 17.2, 17.9)), CREAM, 14); this.route(P, smooth(seg(t, 17.35, 18.3)), CORAL, 24); const a = V(28, 0, -1.2), b = V(33, 0, 11); this.tag('ТРАССА', a[0], a[1], seg(t, 17.9, 18.2) * k, CREAM, INK, 48); this.tag('СЪЕЗД', b[0], b[1], seg(t, 17.9, 18.2) * k, CORAL, '#fff', 56); } }
    this.step(2, 'УГЛУБЛЕНИЕ', t, 18.84, 22.96, 5);
    { const k = win(22.0, 22.96); if (k) { const [x, y0] = V(c.camX - 2.9, 0, c.ZC), [, y1] = V(c.camX - 2.9, -c.D, c.ZC); this.depth(x, y0, y1, '1,5 МЕТРА', k); } }
    this.step(3, 'ДРЕНАЖ', t, 23.0, 26.38, 5);
    { const k = win(24.2, 25.1); if (k) { const [x, y] = V(c.camX + 0.6, -c.D + 0.3, c.ZC); this.callout('ТРУБЫ С ОТВЕРСТИЯМИ', x, y, W * 0.5, H * 0.24, k, { size: 46 }); } } this.tag('ВОДА УХОДИТ', W / 2, H * 0.215, win(25.2, 26.38), SKY, '#fff', 60);
    this.step(4, 'ГРАВИЙ И ПЕСОК', t, 26.42, 29.58, 5);
    { const k = win(28.3, 29.58); if (k) { const [x, y] = V(c.camX - 2.6, -0.35, c.ZC), [x2, y2] = V(c.camX + 2.2, -1.0, c.ZC); this.tag('ПЕСОК', x, y, seg(t, 29.0, 29.25) * k, SUN, INK, 48); this.tag('ГРАВИЙ', x2, y2, k, CREAM, INK, 48); } }
    // what if
    this.tag('А ВДРУГ ВЫЛЕТИТ?', W / 2, H * 0.11, win(29.75, 32.2, 0.06), CORAL, '#fff', 66); this.cross(W * 0.5, H * 0.24, seg(t, 31.4, 31.7) * (t < 32.2 ? 1 : 0), 80);
    this.step(5, 'ЗЕМЛЯНЫЕ ВАЛЫ', t, 32.24, 34.58, 5); this.check(W * 0.5, H * 0.22, win(34.15, 34.58), 70);
    // the run
    this.tag('А ТЕПЕРЬ…', W / 2, H * 0.1, win(34.72, 35.62, 0.05), CREAM, INK, 72); this.tag('ТОРМОЗ', W * 0.3, H * 0.13, win(35.66, 36.72, 0.06), CREAM, INK, 66); this.cross(W * 0.62, H * 0.13, seg(t, 36.0, 36.25) * (t > 35.6 && t < 36.7 ? 1 : 0));
    this.tag('СВОРАЧИВАЙ!', W / 2, H * 0.11, win(37.2, 38.7, 0.06), CORAL, '#fff', 80);
    if (t > 38.8 && t < 42) { this.speed(kmh, W * 0.5, H * 0.155, Math.min(seg(t, 38.8, 39.05), 1 - seg(t, 41.88, 42)), t, 165); this.tag('СТОП!', W * 0.5, H * 0.29, win(41.45, 42.0, 0.06), MINT, '#fff', 84); }
    // price
    { const k = win(42.95, 46.4, 0.1); if (k) { this.marker(W / 2, H * 0.118, 800 * s, 210 * s, clamp(k * 1.5), MINT); this.head('$10 000', H * 0.12, k, 150, '#ffffff', W / 2, W * 0.66); } }
    if (t > 43) this.confetti(t, 43.0, (1 - seg(t, 45.6, 46.5)) * 0.9);
    this.subtitles(t); this.end();
  }
}
