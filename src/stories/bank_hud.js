// Overlay for «Ограбление банка через туннель»: word-by-word subtitles, $-counter, REC viewfinder, rewind, dashed route,
// callouts, stamps, air bar, day counter, weekend calendar, ruler «1 М», «3,5 ТОННЫ», title «ИДЕАЛЬНАЯ АФЕРА», «НАЙДЕНО» bar.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Как"], [0.3, "вынести"], [0.74, "из"], [0.94, "банка"], [1.3, "67"], [2.1, "миллионов"], [2.68, "долларов,"], [3.4, "ни"], [3.54, "разу"], [3.86, "не"], [4.04, "попав"], [4.26, "на"], [4.44, "камеры?"],
  [5.26, "Забыть"], [5.52, "про"], [5.7, "парадный"], [6.1, "вход"], [6.36, "и"], [6.64, "проложить"], [7.12, "дорогу"], [7.5, "под"], [7.64, "землёй."],
  [8.3, "Снимаете"], [8.78, "дом"], [9.0, "через"], [9.3, "дорогу"], [9.84, "и"], [10.08, "начинаете"], [10.62, "рыть."],
  [11.24, "Чтобы"], [11.44, "соседи"], [11.88, "не"], [12.08, "заподозрили"], [12.74, "неладное"], [13.32, "из-за"], [13.68, "гор"], [13.88, "грунта,"], [14.6, "открываете"], [15.02, "липовый"], [15.46, "магазин"], [15.88, "газонов."],
  [16.58, "Мешки"], [16.92, "с"], [17.02, "землёй"], [17.44, "вывозят"], [17.9, "как"], [18.1, "заказы."],
  [18.88, "Песок"], [19.22, "осыпается,"], [20.2, "стенки"], [20.56, "зашивают"], [21.04, "деревом"], [21.56, "и"], [21.74, "плёнкой."],
  [22.5, "Внутри"], [22.88, "нечем"], [23.2, "дышать"], [23.66, "и"], [23.8, "стоит"], [24.12, "пыль,"], [24.68, "поэтому"], [25.0, "с"], [25.16, "улицы"], [25.48, "тянут"], [25.78, "вентиляцию"], [26.44, "от"], [26.68, "обычного"], [27.1, "кондиционера."],
  [27.86, "Через"], [28.52, "три"], [28.68, "месяца"], [29.22, "вы"], [29.42, "точно"], [29.84, "под"], [30.06, "хранилищем."],
  [31.12, "Впереди"], [31.68, "метр"], [32.2, "армированного"], [32.9, "бетона."],
  [33.68, "Штурм"], [34.04, "начинают"], [34.48, "в"], [34.62, "пятницу"], [35.04, "вечером."],
  [35.8, "Впереди"], [36.12, "два"], [36.34, "выходных"], [36.9, "и"], [37.12, "охрана"], [37.56, "ничего"], [38.02, "не"], [38.34, "проверит"], [38.62, "до"], [38.8, "понедельника."],
  [39.86, "Внутри"], [40.34, "три"], [40.58, "с"], [40.76, "половиной"], [41.3, "тонны"], [41.68, "купюр."],
  [42.38, "Вручную"], [42.9, "это"], [43.12, "не"], [43.36, "вынести,"], [43.92, "поэтому"], [44.26, "деньги"], [44.56, "пакуют"], [45.0, "в"], [45.22, "бочки"], [45.5, "и"], [45.8, "вытягивают"], [46.38, "по"], [46.52, "туннелю"], [46.92, "лебёдкой."],
  [47.86, "Итог"], [48.66, "идеальная"], [49.04, "афера"], [49.5, "в"], [49.74, "истории"], [49.98, "Бразилии."],
  [50.88, "Деньги"], [51.22, "почти"], [51.52, "не"], [51.74, "нашли,"], [52.22, "а"], [52.36, "по"], [52.48, "пути"], [52.82, "грабители"], [53.32, "даже"], [53.6, "успели"], [53.98, "продать"], [54.48, "пару"], [54.72, "рулонов"], [55.16, "газона"], [55.64, "соседу."]];
const KEY = new Set(['вынести', 'банка', '67', 'миллионов', 'долларов,', 'камеры?', 'парадный', 'вход', 'под', 'землёй.', 'дом', 'рыть.', 'соседи', 'гор', 'грунта,', 'липовый', 'магазин', 'газонов.', 'Мешки', 'заказы.',
  'Песок', 'осыпается,', 'деревом', 'плёнкой.', 'дышать', 'пыль,', 'вентиляцию', 'кондиционера.', 'три', 'месяца', 'хранилищем.', 'метр', 'армированного', 'бетона.', 'Штурм', 'пятницу', 'вечером.', 'два', 'выходных',
  'охрана', 'понедельника.', 'тонны', 'купюр.', 'Вручную', 'бочки', 'туннелю', 'лебёдкой.', 'идеальная', 'афера', 'Бразилии.', 'почти', 'нашли,', 'продать', 'рулонов', 'газона', 'соседу.']);

export class BankHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 57.0, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,!?]+$/, '');
    this.text(disp, this.W / 2, this.H * this.subY, S, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  P(x, y, z, cam) { return this.proj(new THREE.Vector3(x, y, z), cam); }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14, x = 0.5) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W * x, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  cross(x, y, k, r = 50) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineCap = 'round'; for (const [w, c] of [[34, '#111'], [20, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  // money counter «$ 67 000 000»
  counter(v, k, y = 0.16) { if (k <= 0) return; const sc = easeOutBack(clamp(k * 3), 2); const str = '$ ' + Math.round(v).toLocaleString('ru-RU').replace(/ /g, ' '); this.text(str, this.W / 2, this.H * y, 118 * this.s, '#7ee05a', { scale: sc, stroke: 0.17 }); }
  // camera viewfinder
  rec(t, k) {
    if (k <= 0) return; const g = this.g, s = this.s, W = this.W, H = this.H; const m = 60 * s, L = 110 * s;
    g.save(); g.globalAlpha = clamp(k * 4); g.strokeStyle = '#ffffff'; g.lineWidth = 9 * s; g.lineCap = 'round';
    for (const [x, y, dx, dy] of [[m, m + 120 * s, 1, 1], [W - m, m + 120 * s, -1, 1], [m, H - m - 260 * s, 1, -1], [W - m, H - m - 260 * s, -1, -1]]) { g.beginPath(); g.moveTo(x, y + dy * L); g.lineTo(x, y); g.lineTo(x + dx * L, y); g.stroke(); }
    if (Math.sin(t * 7) > -0.2) { g.fillStyle = '#ff2a2a'; g.beginPath(); g.arc(m + 60 * s, m + 190 * s, 22 * s, 0, 7); g.fill(); }
    g.restore();
    this.text('REC', m + 150 * s, m + 192 * s, 56 * s, '#ffffff', { align: 'left', stroke: 0.12 });
    this.text('КАМЕРА 1', W - m - 30 * s, m + 192 * s, 44 * s, '#ffffff', { align: 'right', stroke: 0.14 });
    const sec = 57 + Math.floor((t - 3.86) * 3) % 3; this.text('ПН 06:59:' + sec, W / 2, m + 290 * s, 46 * s, '#ffffff', { stroke: 0.14 });
  }
  rewind(t, k) { if (k <= 0) return; const sc = easeOutBack(clamp(k * 4), 2); this.text('◀◀', this.W / 2, this.H * 0.42, 150 * this.s, '#ffffff', { scale: sc, alpha: Math.sin(t * 20) > -0.3 ? 1 : 0.4 }); this.text('КАК ЭТО БЫЛО', this.W / 2, this.H * 0.5, 70 * this.s, '#ffd21f', { scale: sc }); }
  // dashed route revealed along its length (k 0..1)
  route(pts, k, t, col = '#ffd21f') {
    if (k <= 0) return; const L = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(d); tot += d; }
    let rem = tot * clamp(k); const out = [pts[0]]; for (let i = 1; i < pts.length; i++) { if (rem <= 0) break; const d = L[i - 1]; const u = Math.min(1, rem / d); out.push([lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u)]); rem -= d; }
    if (out.length >= 2) this.arrowDashed(out, t, 1, col);
  }
  bar(x, y, k, v, label, col, valStr = '') { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-260 + 6, -34 + 8, 520, 68, 34); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-260, -34, 520, 68, 34); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.roundRect(-248, -22, Math.max(36, 496 * clamp(v)), 44, 22); g.fill(); g.restore();
    this.text(label, x - 260 * s * sc, y - 64 * s * sc, 44 * s, '#ffffff', { scale: sc, align: 'left' }); if (valStr) this.text(valStr, x + 260 * s * sc, y - 64 * s * sc, 44 * s, col, { scale: sc, align: 'right' }); }
  dayCard(x, y, k, top, big, col = '#e8302a', crossK = 0, glow = 0) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * (1 + glow * 0.12); const w = 190 * s, h = 210 * s;
    g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(-0.03);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 8 * s, -h / 2 + 10 * s, w, h, 20 * s); g.fill();
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 20 * s); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, 62 * s, [20 * s, 20 * s, 0, 0]); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.font = `800 ${38 * s}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(top, 0, -h / 2 + 33 * s);
    g.fillStyle = '#111'; g.font = `800 ${big.length > 3 ? 56 * s : 84 * s}px Mont`; g.fillText(big, 0, 32 * s); g.restore();
    if (crossK > 0) this.cross(x, y + 10 * s, crossK, 70);
  }
  ruler(x, y0, y1, k, label) { if (k <= 0) return; const g = this.g, s = this.s; const yy = lerp(y0, y1, smooth(clamp(k * 1.5))); g.save(); g.lineCap = 'round';
    for (const [w, c] of [[16 * s, '#111'], [8 * s, '#ffd21f']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - 26 * s, y0); g.lineTo(x + 26 * s, y0); g.moveTo(x, y0); g.lineTo(x, yy); if (k > 0.66) { g.moveTo(x - 26 * s, y1); g.lineTo(x + 26 * s, y1); } g.stroke(); } g.restore();
    if (k > 0.5) this.text(label, x + 40 * s, (y0 + y1) / 2, 70 * s, '#ffd21f', { align: 'left', scale: easeOutBack(clamp((k - 0.5) * 4), 2) }); }
  flag(x, y, k, sz = 1) { if (k <= 0) return; const g = this.g, s = this.s * sz * easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.rotate(-0.08); g.scale(s, s); const w = 200, h = 140;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-w / 2 + 8, -h / 2 + 10, w, h); g.fillStyle = '#1f9a3a'; g.strokeStyle = '#111'; g.lineWidth = 8; g.fillRect(-w / 2, -h / 2, w, h); g.strokeRect(-w / 2, -h / 2, w, h);
    g.fillStyle = '#ffd21f'; g.beginPath(); g.moveTo(0, -h / 2 + 14); g.lineTo(w / 2 - 16, 0); g.lineTo(0, h / 2 - 14); g.lineTo(-w / 2 + 16, 0); g.closePath(); g.fill(); g.fillStyle = '#1a3a8a'; g.beginPath(); g.arc(0, 0, 34, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(14, 70, 84, -2.15, -1.3); g.stroke(); g.restore(); }
  coin(x, y, k) { if (k <= 0 || k >= 1) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 4), 2.5) * (1 - seg(k, 0.75, 1)); g.save(); g.translate(x, y - k * 80 * s); g.scale(sc * s, sc * s); g.fillStyle = '#ffc83a'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 48, 0, 7); g.fill(); g.stroke(); g.restore(); this.text('$', x, y - k * 80 * s, 64 * s * sc, '#8a5a00', { stroke: 0, shadow: false }); }

  draw(t, cam, S) {
    this.begin(); const W = this.W, H = this.H, s = this.s; const ts = S.ts; const P = (x, y, z) => this.P(x, y, z, cam);
    if (S.hook) {
      this.burst(...P(S.PX, -4.3, S.PZ).slice(0, 2), 190 * s, seg(t, 0.32, 1.0), '#ffd21f', 'БУМ!');
      this.counter(67e6 * easeOut(seg(t, 1.3, 2.6)), seg(t, 1.2, 1.6) * (1 - seg(t, 3.3, 3.45)));
      if (t > 1.3 && t < 3.4) { const [x, y] = this.headTop(S.hero, cam, 0.7); this.star(x - 140 * s, y + 30 * s, 26 * s * Math.abs(Math.sin(t * 5)), '#ffd21f'); this.star(x + 150 * s, y + 10 * s, 22 * s * Math.abs(Math.sin(t * 5 + 1)), '#ffd21f'); }
      if (t > 3.4 && t < 3.86) { const [x, y] = this.P(S.SCAM.x, S.SCAM.y + 0.25, S.SCAM.z, cam); this.exclaim(x, y - 40 * s, seg(t, 3.45, 3.86), 0.8); }
      if (t > 3.86 && t < 4.72) this.rec(t, 1);
      if (t > 4.44 && t < 4.72) { const [x, y] = P(S.PX, -4.0, S.PZ); this.question(x, y - 90 * s, seg(t, 4.44, 4.72), 1.2); }
      this.rewind(t, seg(t, 4.72, 4.8) * (t < 5.2 ? 1 : 0));
    } else {
      // forget the front door
      if (ts > 6.0 && ts < 6.9) { const [x, y] = P(S.BX, 1.9, S.BZ + 0.2); this.cross(x, y, seg(ts, 6.1, 6.5), 120); }
      if (ts > 5.3 && ts < 6.7) { for (const c of S.bank.userData.cams) { c.updateMatrixWorld(true); const v = new THREE.Vector3(); c.getWorldPosition(v); const [x, y] = this.proj(v, cam); this.exclaim(x, y - 60 * s, seg(ts, 5.4, 5.8) * 0.8, 0.6); } }
      // route under the road
      if (ts > 6.7 && ts < 8.35) { const pts = [[-6.6, 0.4, -0.9], [-6.6, -6.4, -0.9], [9.0, -6.4, -0.9], [9.0, -4.2, -0.6]].map((p) => P(...p)); this.route(pts, smooth(seg(ts, 6.8, 7.9)), ts); this.stamp('ПОД ЗЕМЛЁЙ', seg(ts, 7.55, 8.35) * (ts < 8.3 ? 1 : 0), '#e8302a', 0.22, 92, -0.08); this.callout('БАНК', ...P(9, 3.5, -3.2).slice(0, 2), W * 0.74, H * 0.12, seg(ts, 7.0, 7.4), { size: 44 }); this.callout('ДОМ', ...P(-8.6, 2.6, -1.5).slice(0, 2), W * 0.26, H * 0.12, seg(ts, 7.1, 7.5), { size: 44 }); }
      if (ts > 8.9 && ts < 9.85) { this.callout('ЧЕРЕЗ ДОРОГУ — БАНК →', W * 0.62, H * 0.36, W * 0.62, H * 0.18, seg(ts, 9.3, 9.6), { size: 40, dot: false }); }
      if (ts > 10.3 && ts < 11.25) { const [x, y] = P(-6.0, -3.5, -0.5); this.callout('7 МЕТРОВ ВНИЗ', x, y, W * 0.7, H * 0.3, seg(ts, 10.5, 10.85), { size: 42 }); }
      // neighbours / soil
      if (ts > 11.3 && ts < 14.6) { const [x, y] = this.headTop(S.gran, cam, 0.55); this.question(x, y - 20 * s, seg(ts, 12.08, 12.4), 1.0); if (ts > 13.7) { const [mx, my] = P(-13.0, 0.9, -1.8); this.callout('ГОРЫ ГРУНТА', mx, my, W * 0.62, H * 0.25, seg(ts, 13.7, 14.1), { size: 44 }); } }
      if (ts > 14.9 && ts < 16.5) { this.stamp('ЛИПОВЫЙ!', seg(ts, 15.02, 16.5), '#e8302a', 0.12, 84, -0.12, 0.5); }
      if (ts > 17.5 && ts < 18.85) { const [x, y] = P(-3.0, 2.2, S.van.position.z + 1.6); this.callout('ЗАКАЗ №1', x, y, W * 0.68, H * 0.2, seg(ts, 17.95, 18.35), { size: 46 }); }
      // tunnel
      if (ts > 19.2 && ts < 20.2) { const [x, y] = this.headTop(S.hero, cam, 0.85); this.exclaim(x, y, seg(ts, 19.25, 19.6), 0.8); }
      if (ts > 21.0 && ts < 22.5) { const [x, y] = P(S.fx - 2.4, -6.2, -1.75); this.callout('ДЕРЕВО', x, y, W * 0.3, H * 0.33, seg(ts, 21.04, 21.4), { size: 46 }); }
      if (ts > 21.7 && ts < 22.5) { const [x, y] = P(S.fx - 1.5, -6.9, -1.6); this.callout('ПЛЁНКА', x, y, W * 0.7, H * 0.4, seg(ts, 21.74, 22.1), { size: 46, color: '#8ad8ff' }); }
      if (ts > 22.6 && ts < 27.85) { const v = ts < 27.1 ? lerp(0.85, 0.12, seg(ts, 22.6, 24.4)) : lerp(0.12, 1, smooth(seg(ts, 27.1, 27.6))); this.bar(W / 2, H * 0.1, seg(ts, 22.6, 22.9) * (1 - seg(ts, 27.75, 27.85)), v, 'ВОЗДУХ', v < 0.3 ? '#ff3a2a' : '#5ec8ff', Math.round(v * 100) + '%'); }
      if (ts > 23.8 && ts < 24.7) { const [x, y] = this.headTop(S.hero, cam, 0.75); this.sweat(x, y + 40 * s, (ts - 23.8) * 1.5, 1); }
      if (ts > 25.25 && ts < 26.5) { const [x, y] = P(-5.0, 0.7, -1.25); this.callout('ОБЫЧНЫЙ КОНДИЦИОНЕР', x, y, W * 0.5, H * 0.2, seg(ts, 25.3, 25.7), { size: 40 }); }
      if (ts > 26.6 && ts < 27.85) { const pts = [[-6.3, -1.5, -1.45], [-6.3, -5.0, -1.45], [-5.5, -5.95, -1.45], [3.0, -5.95, -1.45]].map((p) => P(...p)); this.arrowDashed(pts, ts * 1.5, seg(ts, 26.6, 26.9), '#8ad8ff'); }
      // 3 months
      if (ts > 27.9 && ts < 31.1) { const d = Math.round(lerp(1, 90, smooth(seg(ts, 28.0, 29.6)))); this.dayCard(W / 2, H * 0.13, seg(ts, 27.9, 28.2) * (1 - seg(ts, 30.9, 31.1)), 'ДЕНЬ', String(d), '#2f8a3a'); if (ts > 28.6) this.text('3 МЕСЯЦА', W / 2, H * 0.215, 60 * s, '#ffd21f', { scale: easeOutBack(seg(ts, 28.6, 28.9), 2) }); }
      if (ts > 29.9 && ts < 31.1) { const [x, y] = P(7.0, -2.6, -2.2); this.callout('ХРАНИЛИЩЕ', x, y, W * 0.32, H * 0.3, seg(ts, 30.0, 30.4), { size: 48 }); }
      if (ts > 31.6 && ts < 33.6) { const [x, y0] = P(9.9, -4.6, 0.02), [, y1] = P(9.9, -5.6, 0.02); this.ruler(x, y0, y1, seg(ts, 31.68, 32.1), '1 М'); }
      if (ts > 32.2 && ts < 33.6) { const [x, y] = P(7.0, -5.4, 0.0); this.callout('АРМАТУРА', x, y, W * 0.3, H * 0.58, seg(ts, 32.2, 32.6), { size: 44 }); }
      // Friday evening
      if (ts > 33.7 && ts < 35.75) { this.dayCard(W * 0.5, H * 0.12, seg(ts, 34.5, 34.8), 'ПЯТНИЦА', '19:00', '#e8302a'); }
      if (ts > 35.75 && ts < 39.75) { const days = [['ПТ', 'НОЧЬ'], ['СБ', 'ВЫХ'], ['ВС', 'ВЫХ'], ['ПН', '!']]; const ks = [35.8, 36.12, 36.34, 38.8];
        days.forEach((d, i) => { const x = W * (0.14 + i * 0.24); this.dayCard(x, H * 0.12, seg(ts, ks[i], ks[i] + 0.3), d[0], d[1], i === 3 ? '#e8302a' : i ? '#2f8a3a' : '#5a5aa8', i === 1 || i === 2 ? seg(ts, 37.6 + i * 0.25, 38.0 + i * 0.25) : 0, i === 3 ? Math.abs(Math.sin(ts * 8)) * seg(ts, 38.8, 39.0) : 0); });
        if (ts > 37.1 && ts < 38.6) { const [x, y] = this.headTop(S.guard, cam, 0.7); this.callout('ОХРАНА', x, y, W * 0.7, H * 0.3, seg(ts, 37.12, 37.5), { size: 44 }); } }
      // vault
      if (ts > 39.8 && ts < 40.8) { const [x, y] = P(S.PX, -4.3, S.PZ); this.burst(x, y, 190 * s, seg(ts, 39.86, 40.6), '#ffd21f', 'БУМ!'); }
      if (ts > 41.25 && ts < 42.4) this.stamp('3,5 ТОННЫ', seg(ts, 41.3, 42.4), '#2f8a3a', 0.15, 104, -0.1);
      if (ts > 42.9 && ts < 43.95) { const [x, y] = this.headTop(S.hero, cam, 0.7); if (ts < 43.5) this.sweat(x, y + 30 * s, (ts - 42.9) * 1.6, 1); else this.dizzy(x, y + 20 * s, ts, seg(ts, 43.5, 43.6)); }
      if (ts > 45.1 && ts < 45.75) { const b = S.barrels[0].position; const [x, y] = P(b.x + 0.2, b.y + 1.0, b.z); this.callout('БОЧКИ', x, y, W * 0.3, H * 0.25, seg(ts, 45.22, 45.55), { size: 48 }); }
      if (ts > 46.9 && ts < 47.85) { const [x, y] = P(-6.6, 0.9, -2.55); this.callout('ЛЕБЁДКА', x, y, W * 0.35, H * 0.22, seg(ts, 46.95, 47.3), { size: 48 }); }
      // finale
      if (ts > 48.6 && ts < 50.85) { const k = seg(ts, 48.66, 49.0); this.title('ИДЕАЛЬНАЯ', H * 0.11, k, 104, '#ffd21f'); this.title('АФЕРА', H * 0.17, seg(ts, 49.04, 49.4), 130, '#ffffff'); this.flag(W / 2, H * 0.26, seg(ts, 49.98, 50.3), 1.1); }
      if (ts > 51.0 && ts < 52.3) { this.bar(W / 2, H * 0.12, seg(ts, 51.2, 51.5), lerp(0.0, 0.12, seg(ts, 51.4, 51.9)), 'НАЙДЕНО', '#ff3a2a', Math.round(lerp(0, 12, seg(ts, 51.4, 51.9))) + '%'); const [x, y] = this.headTop(S.guard, cam, 0.75); this.exclaim(x, y, seg(ts, 51.6, 51.9), 0.8); }
      if (ts > 54.0 && ts < 55.0) { const [x, y] = this.headTop(S.hero, cam, 0.5); this.coin(x + 60 * s, y, seg(ts, 54.0, 54.9)); }
      if (ts > 55.64 && ts < 57.2) { const [x, y] = this.headTop(S.gran, cam, 0.6); this.star(x, y, 30 * s * easeOutBack(seg(ts, 55.7, 56.0), 2), '#ffd21f'); }
    }
    this.subtitles(t);
    this.end();
  }
}
const FLRY = -7.2;
