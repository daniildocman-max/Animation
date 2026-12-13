// Overlay for «Тест новых самолётов»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, 'Зачем'], [0.42, 'эти'], [0.6, 'инженеры'], [1.02, 'специально'], [1.48, 'портят'], [1.82, 'только'], [2.06, 'что'], [2.32, 'собранный'], [2.84, 'самолёт?'],
  [3.3, 'Вы'], [3.44, 'могли'], [3.68, 'этого'], [3.88, 'не'], [4.12, 'знать,'], [4.34, 'но'], [4.46, 'перед'], [4.62, 'выпуском'], [5.06, 'новой'], [5.28, 'модели'], [5.56, 'самолёта'],
  [6.12, 'инженеры'], [6.66, 'обязаны'], [7.04, 'проводить'], [7.48, 'необычные'], [8.08, 'испытания'], [8.54, 'на'], [8.72, 'столкновение'], [9.18, 'с'], [9.3, 'птицами,'],
  [9.84, 'в'], [9.9, 'ходе'], [10.22, 'которых'], [10.42, 'они'], [10.6, 'выстреливают'], [11.1, 'настоящей'], [11.78, 'куриной'], [12.14, 'тушей'], [12.48, 'из'], [12.64, 'специальной'], [13.1, 'пушки,'],
  [13.62, 'дабы'], [13.82, 'проверить'], [14.18, 'прочность'], [14.68, 'самолёта.'],
  [15.32, 'Сначала'], [15.6, 'её'], [15.76, 'направляют'], [16.22, 'прямо'], [16.4, 'в'], [16.58, 'работающую'], [17.02, 'турбину'], [17.4, 'двигателя,'], [18.04, 'чтобы'], [18.22, 'проверить,'], [18.7, 'сможет'], [18.94, 'ли'], [19.08, 'он'],
  [19.18, 'выдержать'], [19.62, 'попадание'], [20.02, 'птицы'], [20.5, 'и'], [20.7, 'продолжить'], [21.08, 'безопасную'], [21.6, 'работу.'],
  [22.06, 'Затем'], [22.32, 'подобные'], [22.68, 'испытания'], [23.22, 'проводят'], [23.58, 'с'], [23.76, 'другими'], [24.1, 'частями'], [24.42, 'самолёта,'], [24.94, 'включая'], [25.18, 'носовую'], [25.66, 'часть'], [25.88, 'и'], [26.1, 'крылья.'],
  [26.48, 'И'], [26.62, 'всё'], [26.74, 'это'], [26.9, 'необходимо'], [27.28, 'для'], [27.48, 'того,'], [27.74, 'чтобы'], [27.88, 'во'], [28.0, 'время'], [28.22, 'полёта'], [28.54, 'случайное'], [29.02, 'столкновение'], [29.48, 'с'], [29.6, 'птицей'],
  [30.06, 'не'], [30.24, 'привело'], [30.52, 'к'], [30.68, 'катастрофе.'],
  [31.32, 'Именно'], [31.52, 'поэтому'], [31.9, 'каждый'], [32.26, 'производитель'], [32.78, 'самолётов'], [33.4, 'обязан'], [33.72, 'проводить'], [34.16, 'этот'], [34.36, 'тест.']];
const KEY = new Set(['портят', 'собранный', 'самолёт?', 'новой', 'модели', 'обязаны', 'необычные', 'испытания', 'столкновение', 'птицами,', 'выстреливают', 'настоящей', 'куриной', 'тушей', 'специальной', 'пушки,', 'прочность',
  'работающую', 'турбину', 'двигателя,', 'выдержать', 'попадание', 'птицы', 'безопасную', 'работу.', 'другими', 'частями', 'носовую', 'крылья.', 'полёта', 'птицей', 'катастрофе.', 'каждый', 'производитель', 'обязан', 'тест.']);

export class PlaneHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 36.6, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = t < 0.1 ? 1 : easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,]+$/, '');
    this.text(disp, this.W / 2, this.H * this.subY, S, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  tag(str, k, col = '#ffffff', bg = '#e8302a', y = 300, x = 44) {
    if (k <= 0) return; const g = this.g, s = this.s, S = 52 * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x * s + w / 2, y * s); g.rotate(-0.05); g.scale(sc, sc); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  // semicircle speedometer
  speedo(x, y, k, v, max, label) { if (k <= 0) return; const g = this.g, s = this.s * 1.3; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(6, 10, 170, Math.PI, 0); g.closePath(); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 170, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    const segs = [['#7ed957', 0, 0.45], ['#ffd21f', 0.45, 0.75], ['#ff4a3a', 0.75, 1]]; g.lineWidth = 26; for (const [c, a, b] of segs) { g.strokeStyle = c; g.beginPath(); g.arc(0, 0, 135, Math.PI + a * Math.PI, Math.PI + b * Math.PI); g.stroke(); }
    g.strokeStyle = '#111'; g.lineWidth = 6; for (let i = 0; i <= 10; i++) { const a = Math.PI + i / 10 * Math.PI; g.beginPath(); g.moveTo(Math.cos(a) * 110, Math.sin(a) * 110); g.lineTo(Math.cos(a) * 92, Math.sin(a) * 92); g.stroke(); }
    const a = Math.PI + clamp(v / max) * Math.PI; g.strokeStyle = '#111'; g.lineWidth = 14; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 120, Math.sin(a) * 120); g.stroke(); g.strokeStyle = '#e8302a'; g.lineWidth = 7; g.stroke();
    g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, 16, 0, 7); g.fill(); g.restore();
    this.text(Math.round(v) + ' КМ/Ч', x, y + 52 * s * sc, 64 * s, '#ffd21f', { scale: sc }); if (label) this.text(label, x, y - 210 * s * sc, 46 * s, '#ffffff', { scale: sc }); }
  checklist(items, ts, t, x, y, w = 330) { const s = this.s; items.forEach((it, i) => { if (t < ts[i]) return; const k = seg(t, ts[i], ts[i] + 0.3); const yy = y + i * 78 * s; const sc = easeOutBack(clamp(k * 2), 2); const g = this.g; g.save(); g.translate(x, yy); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(4 * s, 6 * s, w * s, 64 * s, 18 * s); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(0, 0, w * s, 64 * s, 18 * s); g.fill(); g.stroke();
    g.fillStyle = '#7ed957'; g.beginPath(); g.arc(34 * s, 32 * s, 20 * s, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(24 * s, 32 * s); g.lineTo(32 * s, 41 * s); g.lineTo(46 * s, 22 * s); g.stroke();
    g.fillStyle = '#111'; g.font = `800 ${36 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(it, 68 * s, 34 * s); g.restore(); }); }
  spin(x, y, r, t, k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.translate(x, y); g.rotate(-t * 7); g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * Math.PI * 2 / 3); for (const [w, c] of [[16 * s, '#111'], [8 * s, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 1.4); g.stroke(); }
      g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 4 * s; g.beginPath(); const a = 1.4; g.translate(Math.cos(a) * r, Math.sin(a) * r); g.rotate(a + Math.PI / 2); g.moveTo(14 * s, 0); g.lineTo(-10 * s, -14 * s); g.lineTo(-10 * s, 14 * s); g.closePath(); g.fill(); g.stroke(); g.restore(); } g.restore(); }
  crossed(str, x, y, k, k2, size = 84) { if (k <= 0) return; const s = this.s; this.text(str, x, y, size * s, '#ff4a3a', { scale: easeOutBack(clamp(k * 3), 2), rot: -0.04 });
    if (k2 > 0) { const g = this.g; g.save(); g.font = `800 ${size * s}px Mont`; const w = g.measureText(str).width * 0.55; g.lineCap = 'round'; const e = smooth(clamp(k2 * 2)); for (const [lw, c] of [[22 * s, '#111'], [12 * s, '#ff2a1a']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x - w, y + 20 * s); g.lineTo(x - w + 2 * w * e, y + 20 * s - 40 * s * e); g.stroke(); } g.restore(); } }
  birdIcon(x, y, r, t, i) { const g = this.g, s = this.s; g.save(); g.translate(x, y); const f = Math.sin(t * 12 + i) * 0.6; g.lineCap = 'round'; g.lineJoin = 'round'; for (const [w, c] of [[14 * s, '#111'], [7 * s, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r * 0.3 * (1 + f)); g.quadraticCurveTo(-r * 0.4, -r * 0.6 * (1 + f), 0, 0); g.quadraticCurveTo(r * 0.4, -r * 0.6 * (1 + f), r, -r * 0.3 * (1 + f)); g.stroke(); } g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); };
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    // ---- hook ----
    { const k = t < 1.45 ? 1 - seg(t, 1.2, 1.45) : 0; if (k > 0) { const sc = t < 1.2 ? 1 : k; this.text('ЗАЧЕМ?!', W / 2, Hh * 0.11, 150 * s, '#ffd21f', { scale: sc, stroke: 0.17, rot: -0.04 }); } }
    if (t > 0.22 && t < 0.62) { const [x, y] = P(V(19.4, 2.2, 0)); this.burst(x, y, 150 * s, seg(t, 0.22, 0.6), '#ffffff', 'БАХ!'); }
    if (t > 0.92 && t < 1.5) { const [x, y] = P(c.NH); this.burst(x, y, 190 * s, seg(t, 0.92, 1.5), '#ffd21f', 'ШМЯК!'); }
    { const k = win(1.48, 3.3); if (k > 0) { this.text('ПОРТЯТ', W / 2, Hh * 0.1, 100 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('НОВЫЙ САМОЛЁТ?!', W / 2, Hh * 0.1 + 104 * s, 92 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17 }); } }
    { const k = win(2.32, 3.3); if (k > 0) { const [x, y] = P(c.NH.clone().add(V(0, 0.4, -0.3))); this.callout('ТОЛЬКО ЧТО СОБРАН!', x, y, W * 0.55, Hh * 0.3, k, { size: 46 }); } }
    // ---- new model ----
    { const k = win(4.4, 6.1); if (k > 0) { const [x, y] = P(V(2, 5.8, 0)); this.callout('НОВАЯ МОДЕЛЬ', x, y, W * 0.5, Hh * 0.2, k, { size: 50 }); } }
    if (t > 3.6 && t < 6.1) for (let i = 0; i < 5; i++) { const [x, y] = P(V(-6 + i * 4, 4.2 + Math.sin(i * 2) * 0.8, 1.5)); const k = seg(t, 3.7 + i * 0.35, 4.3 + i * 0.35); if (k > 0 && k < 1) this.star(x, y, 34 * s * Math.sin(k * Math.PI), '#ffffff'); }
    { const k = win(6.66, 8.0); if (k > 0) this.stamp('ОБЯЗАТЕЛЬНО!', k, '#e8302a', 0.15, 96, -0.1); }
    { const k = win(8.0, 9.8); if (k > 0) { this.title('ТЕСТ НА', Hh * 0.1, k, 92, '#ffffff'); this.title('СТОЛКНОВЕНИЕ С ПТИЦАМИ', Hh * 0.1 + 96 * s, clamp(k * 2.5 - 0.4) / 2.5 * 2.5, 70, '#ffd21f'); } }
    if (t > 8.75 && t < 9.8) { const [x, y] = Hd(c.hero, 0.5); this.exclaim(x, y, seg(t, 8.75, 9.1), 0.7); }
    // ---- chicken + cannon ----
    { const k = win(11.0, 12.35); if (k > 0) { c.handChick.updateMatrixWorld(true); const [x, y] = P(c.handChick.getWorldPosition(V(0, 0, 0))); this.callout('НАСТОЯЩАЯ КУРИЦА', x, y, W * 0.5, Hh * 0.17, k, { size: 46 }); if (t > 11.78) this.tag('≈ 2 КГ', seg(t, 11.78, 12.1), '#111', '#ffffff', 470, 60); } }
    if (t > 12.75 && t < 13.3) { const [x, y] = P(c.canA.userData.gun.localToWorld(V(1.1, 0.4, 0))); this.burst(x, y, 100 * s, seg(t, 12.75, 13.3), '#ffffff', 'ПЛЮХ!'); }
    { const k = win(12.95, 15.25); if (k > 0) { c.canA.updateMatrixWorld(true); const [x, y] = P(c.canA.userData.gun.localToWorld(V(2.0, 0.3, 0))); this.callout('ПУШКА', x, y, W * 0.3, Hh * 0.2, k, { size: 50 });
      const [x2, y2] = P(c.canA.userData.tank.localToWorld(V(0, 0.55, 0))); this.callout('СЖАТЫЙ ВОЗДУХ', x2, y2, W * 0.66, Hh * 0.29, win(13.3, 15.25), { size: 42 });
      const [x3, y3] = P(c.chickens[1].getWorldPosition(V(0, 0, 0))); this.callout('КУРИЦА', x3, y3, x3, y3 + 220 * s, win(13.0, 15.25), { size: 40, color: '#ffffff' }); } }
    { const k = win(13.8, 15.25); if (k > 0) this.speedo(W / 2, Hh * 0.64, k * 1.0, lerp(0, 350, smooth(seg(t, 13.9, 14.9))), 400, 'СКОРОСТЬ ВЫСТРЕЛА'); }
    // ---- engine ----
    { const k = win(16.4, 17.35); if (k > 0) { const [x, y] = P(c.FH); this.spin(x, y, 150 * s, t, k); this.callout('РАБОТАЕТ', x, y - 160 * s, W * 0.5, Hh * 0.16, k, { size: 50, dot: false }); } }
    if (t > 16.95 && t < 17.35) { const [x, y] = P(V(10, 1.6, 4.2)); this.burst(x, y, 110 * s, seg(t, 16.95, 17.35), '#ffffff', 'БАХ!'); }
    if (t > 17.4 && t < 18.0) { const [x, y] = P(c.FH); this.burst(x - 60 * s, y - 330 * s, 150 * s, seg(t, 17.4, 18.0), '#ffd21f', 'ХРЯСЬ!'); }
    { const k = win(18.5, 21.9); if (k > 0) { const [x, y] = P(V(1.45, 1.37 + 0.55, 4.2)); this.callout('ЛОПАТКИ ЦЕЛЫ', x, y, W * 0.5, Hh * 0.17, k, { size: 52 }); } }
    { const k = win(20.5, 21.9); if (k > 0) this.stamp('РАБОТАЕТ ДАЛЬШЕ', k, '#2a9a3a', 0.62, 72, -0.06); }
    { const k = win(18.1, 21.9); if (k > 0) { const [x, y] = P(V(0.0, 1.37, 4.2)); this.spin(x, y, 110 * s, t, k * 0.9); } }
    // ---- checklist (engine / nose / wings) ----
    { const k = win(21.0, 26.45); if (k > 0) this.checklist(['ДВИГАТЕЛЬ', 'НОС', 'КРЫЛЬЯ'], [21.0, 25.25, 26.15], t, 40 * s, Hh * 0.08, 330); }
    if (t > 22.3 && t < 24.4) { const [x, y] = P(V(17, 1.6, 15)); this.arrowDashed([[x, y], P(V(16, 0.4, 9.5))], t * 2.5, win(22.3, 24.4), '#ffd21f'); }
    if (t > 25.18 && t < 25.75) { const [x, y] = P(c.NH); this.burst(x, y, 170 * s, seg(t, 25.18, 25.75), '#ffd21f', 'ШМЯК!'); }
    if (t > 26.1 && t < 26.5) { const [x, y0] = P(c.WH); const y = y0 - 200 * s; this.burst(x, y, 130 * s, seg(t, 26.1, 26.6), '#ffffff', 'ШЛЁП!'); }
    // ---- flight ----
    { const k = win(27.7, 28.6); if (k > 0) this.tag('В ПОЛЁТЕ', k, '#ffffff', '#1f5fd8', 190, 60); }
    if (t > 28.6 && t < 29.0) for (let i = 0; i < 3; i++) { const [x, y] = P(c.geese[i].getWorldPosition(V(0, 0, 0))); if (i === 0) this.ringWaves(x, y, t, win(28.6, 29.0)); }
    if (t > 29.02 && t < 29.6) { const [x, y] = P(c.NH); this.burst(x, y, 180 * s, seg(t, 29.02, 29.6), '#ffffff', 'БУМ!'); }
    { const k = win(30.0, 31.3); if (k > 0) { this.crossed('КАТАСТРОФА', W / 2, Hh * 0.12, k, seg(t, 30.68, 30.95), 96); } }
    { const k = win(30.9, 31.3); if (k > 0) this.tag('✓ ЛЕТИМ ДАЛЬШЕ', k, '#111', '#7ed957', 380, 200); }
    // ---- finale ----
    { const k = win(31.9, 33.35); if (k > 0) { this.title('КАЖДЫЙ', Hh * 0.1, k, 96, '#ffffff'); this.title('ПРОИЗВОДИТЕЛЬ', Hh * 0.1 + 100 * s, clamp(k * 2.5 - 0.4) / 2.5 * 2.5, 86, '#ffd21f'); } }
    for (const [p, t0, t1, nm] of [[c.plane2, 31.9, 32.45, 'АЭРОКОТ · 4 ДВИГАТЕЛЯ'], [c.plane3, 32.6, 33.1, 'ПОЛЁТ-М · ВИНТЫ'], [c.plane4, 33.15, 33.75, 'НЕБОЛЁТ · БИЗНЕС-ДЖЕТ']]) if (t > t0 && t < t1) { const [x, y] = P(p.localToWorld(V(-9.5, 8.6, 0))); this.callout(nm, x, y, x, y - 60 * s, win(t0, t1), { size: 36, dot: false }); }
    { const k = win(33.4, 34.3); if (k > 0) this.stamp('ОБЯЗАН!', k, '#e8302a', 0.14, 110, -0.1); }
    if (t > 34.36 && t < 34.95) for (const [sc, z] of [[1, 0], [1.2, -34], [0.78, 28], [0.62, 50]]) { const [x, y] = P(V(c.NH.x * sc, c.NH.y * sc, z)); this.burst(x, y, 110 * s, seg(t, 34.36, 34.95), '#ffd21f', 'ШМЯК!'); }
    { const k = win(35.0, 37.2); if (k > 0) this.stamp('ТЕСТ ПРОЙДЕН!', k, '#2a9a3a', 0.14, 100, -0.08); }
    if (t > 35.6) { const [x, y] = Hd(c.hero, 0.2); this.star(x + 80 * s, y - 10 * s, 30 * s * Math.abs(Math.sin((t - 35.6) * 3)), '#ffffff'); }
    this.subtitles(t); this.end();
  }
}
