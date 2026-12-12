// Overlay for «Броня Средневековья»: word-by-word subtitles, hook title, stamps, sound words, layer counters, callouts,
// rib x-ray label, plate checklist, confetti.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, 'Представьте,'], [0.6, 'что'], [0.72, 'вы'], [0.84, 'вступаете'], [1.22, 'в'], [1.3, 'средневековый'], [1.92, 'бой'], [2.02, 'в'], [2.24, 'обычной'], [2.58, 'рубашке.'],
  [3.32, 'Первый'], [3.44, 'же'], [3.6, 'удар'], [3.74, 'меча'], [4.08, 'разрывает'], [4.44, 'её'], [4.54, 'как'], [4.74, 'бумагу.'],
  [5.22, 'Тогда'], [5.54, 'вы'], [5.78, 'решаете'], [6.14, 'надеть'], [6.4, 'сразу'], [6.86, 'десять'], [7.2, 'толстых'], [7.6, 'свитеров.'],
  [8.06, 'Теперь'], [8.3, 'мечу'], [8.62, 'гораздо'], [8.86, 'сложнее'], [9.28, 'добраться'], [9.66, 'до'], [9.82, 'вашей'], [10.02, 'кожи,'],
  [10.36, 'но'], [10.6, 'острая'], [11.1, 'стрела'], [11.34, 'с'], [11.58, 'лёгкостью'], [12.02, 'пробивает'], [12.3, 'все'], [12.54, 'слои'], [12.76, 'ткани,'],
  [13.14, 'поэтому'], [13.38, 'вы'], [13.58, 'надеваете'], [13.92, 'кольчугу'], [14.34, 'из'], [14.48, 'тысячи'], [14.92, 'маленьких'], [15.3, 'железных'], [15.74, 'колец.'],
  [16.12, 'Теперь'], [16.36, 'стрела'], [16.64, 'не'], [16.84, 'сможет'], [17.04, 'вас'], [17.24, 'пробить,'],
  [17.6, 'но'], [17.88, 'удар'], [18.1, 'булавы'], [18.4, 'всё'], [18.56, 'равно'], [18.76, 'способен'], [19.16, 'сломать'], [19.54, 'вам'], [19.72, 'рёбра'], [20.1, 'прямо'], [20.44, 'сквозь'], [20.78, 'кольчугу.'],
  [21.38, 'Поэтому'], [21.62, 'вы'], [21.8, 'куёте'], [22.08, 'железные'], [22.5, 'доспехи,'], [23.04, 'которые'], [23.18, 'защищают'], [23.78, 'грудь,'], [24.32, 'руки'], [24.52, 'и'], [24.68, 'ноги'], [25.0, 'от'], [25.14, 'сильных'], [25.5, 'ударов,'],
  [25.82, 'а'], [26.0, 'на'], [26.14, 'голову'], [26.4, 'надеваете'], [26.74, 'массивный'], [27.24, 'шлем,'], [27.68, 'чтобы'], [27.82, 'уберечься'], [28.28, 'от'], [28.4, 'травм.'],
  [28.72, 'Осталось'], [29.22, 'лишь'], [29.42, 'добавить'], [29.82, 'герб'], [30.1, 'или'], [30.24, 'знамя,'], [30.7, 'чтобы'], [30.84, 'союзники'], [31.42, 'не'], [31.68, 'приняли'], [31.9, 'вас'], [32.02, 'за'], [32.16, 'врага.'],
  [32.6, 'И'], [32.72, 'поздравляю,'], [33.2, 'теперь'], [33.42, 'вы'], [33.54, 'готовы'], [33.84, 'к'], [33.94, 'средневековой'], [34.52, 'битве.']];
const KEY = new Set(['средневековый', 'бой', 'обычной', 'рубашке.', 'меча', 'разрывает', 'бумагу.', 'десять', 'толстых', 'свитеров.', 'мечу', 'сложнее', 'кожи,', 'острая', 'стрела', 'пробивает', 'слои', 'ткани,',
  'кольчугу', 'тысячи', 'железных', 'колец.', 'не', 'пробить,', 'булавы', 'сломать', 'рёбра', 'кольчугу.', 'куёте', 'доспехи,', 'грудь,', 'руки', 'ноги', 'ударов,', 'голову', 'массивный', 'шлем,', 'травм.',
  'герб', 'знамя,', 'союзники', 'врага.', 'поздравляю,', 'готовы', 'битве.']);

export class ArmorHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 35.6, subY: 0.785 }); }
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
  // big counter badge «×10» / «×1000»
  counter(x, y, k, str, col = '#ffd21f', size = 110) { if (k <= 0) return; const sc = easeOutBack(clamp(k * 3), 2.4); this.text(str, x, y, size * this.s, col, { scale: sc, stroke: 0.17, rot: -0.06 }); }
  // stack of 10 knitted layers with an arrow through it (cutaway diagram)
  layersIcon(x, y, k, n, cols, arrowK) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-150 + 8, -120 + 10, 300, 240, 30); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-150, -120, 300, 240, 30); g.fill(); g.stroke();
    for (let i = 0; i < n; i++) { g.fillStyle = cols[i]; g.fillRect(-120 + i * 24, -90, 22, 180); }
    if (arrowK > 0) { const ax = lerp(-210, 110, easeOut(arrowK)); g.strokeStyle = '#111'; g.lineWidth = 12; g.beginPath(); g.moveTo(ax - 170, 0); g.lineTo(ax, 0); g.stroke(); g.strokeStyle = '#c89050'; g.lineWidth = 6; g.stroke();
      g.fillStyle = '#9aa0a8'; g.strokeStyle = '#111'; g.lineWidth = 5; g.beginPath(); g.moveTo(ax + 34, 0); g.lineTo(ax - 4, -18); g.lineTo(ax - 4, 18); g.closePath(); g.fill(); g.stroke(); }
    g.restore(); }
  // checklist «ГРУДЬ / РУКИ / НОГИ / ГОЛОВА»
  checklist(x, y, k, items, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    const h = 40 + items.length * 62; g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(8, 10, 330, h, 26); g.fill(); g.fillStyle = '#fff6e0'; g.strokeStyle = '#111'; g.lineWidth = 7; g.beginPath(); g.roundRect(0, 0, 330, h, 26); g.fill(); g.stroke();
    items.forEach(([label, t0], i) => { const yy = 50 + i * 62; const on = t > t0; g.fillStyle = on ? '#7ed957' : '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 6; g.beginPath(); g.roundRect(22, yy - 22, 44, 44, 10); g.fill(); g.stroke();
      if (on) { const u = easeOutBack(seg(t, t0, t0 + 0.25), 3); g.save(); g.translate(44, yy); g.scale(u, u); g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(-12, 0); g.lineTo(-3, 10); g.lineTo(14, -12); g.stroke(); g.restore(); }
      g.fillStyle = '#111'; g.font = '800 40px Mont'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(label, 86, yy + 2); });
    g.restore(); }
  confetti(t, t0, k) { if (k <= 0) return; const g = this.g, W = this.W, H = this.H, s = this.s; const cols = ['#ffd21f', '#e8302a', '#3aa8ff', '#7ed957', '#ff8ad8']; for (let i = 0; i < 70; i++) { const u = (t - t0) * (0.35 + hash(i) * 0.3); if (u < 0) continue; const x = W * hash(i * 3) + Math.sin(t * 3 + i) * 30 * s, y = -40 * s + u * H * 0.9 + hash(i * 5) * 80 * s; if (y > H) continue; g.save(); g.globalAlpha = k; g.translate(x, y); g.rotate(t * 5 + i); g.fillStyle = cols[i % 5]; g.fillRect(-10 * s, -5 * s, 20 * s, 10 * s); g.restore(); } }
  speedLines(k, t) { if (k <= 0) return; const g = this.g, W = this.W, H = this.H, s = this.s; g.save(); g.globalAlpha = 0.55 * k; g.strokeStyle = '#fff'; g.lineCap = 'round';
    for (let i = 0; i < 26; i++) { const a = hash(i) * Math.PI * 2; const ph = (t * 2.6 + hash(i * 7)) % 1; const r0 = (0.32 + ph * 0.6) * H * 0.6, r1 = r0 + (60 + hash(i * 5) * 120) * s; g.lineWidth = (3 + hash(i) * 5) * s; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * r0, H * 0.45 + Math.sin(a) * r0); g.lineTo(W / 2 + Math.cos(a) * r1, H * 0.45 + Math.sin(a) * r1); g.stroke(); } g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s, W = this.W, Hh = this.H; const P = (v) => this.proj(v, cam);
    const win = (a, b, fade = 0.2) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const at = (obj, x = 0, y = 0, z = 0) => { obj.updateMatrixWorld(true); return P(obj.localToWorld(new THREE.Vector3(x, y, z))); };
    const head = (ch, up = 0.75) => at(ch.head, 0, 0.3 + up, 0);
    const chest = () => at(c.hero.spine, 0, 0.45, 0.2);
    // ---- hook ----
    if (t > 0.18 && t < 0.9) { const [x, y] = head(c.hero, 0.45); this.exclaim(x, y, seg(t, 0.2, 0.5), 1.1); }
    { const k = win(0.45, 3.25, 0.15); if (k > 0) { this.text('СРЕДНЕВЕКОВЫЙ', W / 2, Hh * 0.1, 92 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('БОЙ', W / 2, Hh * 0.1 + 100 * s, 120 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.25), 2), stroke: 0.17 }); } }
    { const k = win(2.3, 3.3, 0.12); if (k > 0) this.stamp('В РУБАШКЕ?!', k, '#e8302a', 0.26, 104, -0.08); }
    { const k = seg(t, 3.72, 4.3); this.boom('ВЖУХ!', W * 0.72, Hh * 0.34, k, 150, '#ffffff', '#111'); }
    { const k = win(4.08, 5.15, 0.12); if (k > 0) this.stamp('КАК БУМАГА!', k, '#e8302a', 0.2, 100, -0.06); }
    // ---- sweaters ----
    { const k = win(6.2, 10.3, 0.2); if (k > 0) { const n = c.nSweat; this.counter(W * 0.78, Hh * 0.17, k, '×' + n, n >= 10 ? '#ffd21f' : '#ffffff', 120 + (n >= 10 ? 10 * Math.max(0, 1 - (t - 7.6) * 3) : 0)); this.text('СВИТЕРОВ', W * 0.78, Hh * 0.17 + 92 * s, 46 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2) }); } }
    { const k = seg(t, 8.52, 9.1); const [x, y] = c.swordHit; this.boom('ПУФ!', x, y - 120 * s, k, 130, '#ffffff', '#111'); }
    { const k = win(9.2, 10.35, 0.15); if (k > 0) { const [x, y] = chest(); this.callout('КОЖА ЦЕЛА', x, y, W * 0.3, Hh * 0.3, seg(t, 9.2, 9.8), { size: 46 }); this.check(W * 0.3, Hh * 0.22, seg(t, 9.5, 9.9), 50); } }
    // ---- arrow pierces ----
    if (c.arrowCam > 0) this.speedLines(c.arrowCam, t);
    { const k = seg(t, 12.0, 12.6); const [x, y] = chest(); this.boom('ТЫЦ!', x + 150 * s, y - 160 * s, k, 120); }
    { const k = win(12.25, 13.2, 0.12); if (k > 0) { this.stamp('НАСКВОЗЬ!', k, '#e8302a', 0.18, 104, -0.06); this.layersIcon(W * 0.74, Hh * 0.62, seg(t, 12.3, 12.6), 10, c.swCols, seg(t, 12.55, 12.95)); } }
    // ---- chainmail ----
    { const k = win(14.3, 16.1, 0.2); if (k > 0) { const n = Math.round(1000 * smooth(seg(t, 13.95, 15.8))); this.counter(W * 0.5, Hh * 0.13, k, n + ' КОЛЕЦ', n >= 1000 ? '#ffd21f' : '#ffffff', 96); } }
    { const k = seg(t, 17.0, 17.6); if (c.bouncePt) { const [x, y] = c.bouncePt; this.boom('ДЗЫНЬ!', x + 200 * s, y - 40 * s, k, 130); } }
    { const k = win(17.1, 17.6, 0.1); if (k > 0) { const [x, y] = chest(); this.check(x - 200 * s, y - 40 * s, seg(t, 17.1, 17.4), 52); } }
    // ---- mace ----
    { const k = seg(t, 19.14, 19.8); const [x, y] = chest(); this.boom('ХРЯСЬ!', x - 40 * s, y - 230 * s, k, 160, '#ff5a4a', '#ffffff'); }
    { const k = win(19.5, 21.3, 0.15); if (k > 0) { this.text('РЕНТГЕН', W / 2, Hh * 0.12, 64 * s, '#7fd8ff', { scale: easeOutBack(clamp(k * 3), 2), stroke: 0.17 }); if (c.ribPt) this.callout('РЁБРА!', c.ribPt[0], c.ribPt[1], W * 0.72, Hh * 0.27, seg(t, 19.7, 20.3), { size: 50, color: '#ff5a4a', textCol: '#fff' }); } }
    // ---- forge ----
    for (const th of [21.8, 22.08, 22.5]) { const k = seg(t, th, th + 0.45); if (c.anvilPt) this.boom('ДЗЫНЬ!', c.anvilPt[0] + (th === 22.08 ? -140 : 120) * s, c.anvilPt[1] - 260 * s, k, 110, '#ffd21f', '#e8302a'); }
    // ---- plates ----
    { const k = win(23.5, 25.95, 0.2); if (k > 0) this.checklist(W * 0.06, Hh * 0.08, k, [['ГРУДЬ', 23.78], ['РУКИ', 24.32], ['НОГИ', 24.68]], t); }
    { const k = seg(t, 25.5, 26.1); const [x, y] = chest(); this.boom('БОНК!', x + 60 * s, y - 230 * s, k, 160, '#ffd21f', '#2a5ad8'); }
    if (t > 25.7 && t < 26.6 && c.brute) { const [x, y] = head(c.brute, 0.25); this.dizzy(x, y, t, seg(t, 25.7, 25.9) * (1 - seg(t, 26.4, 26.6))); }
    // ---- helmet ----
    { const k = win(27.24, 28.0, 0.15); if (k > 0) { const [x, y] = head(c.hero, 0.25); this.text('МАССИВНЫЙ ШЛЕМ', W / 2, Hh * 0.14, 76 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2), stroke: 0.17 }); } }
    { const k = seg(t, 28.25, 28.9); if (k > 0 && c.helmPt) this.boom('ДОНГ!', c.helmPt[0] - 150 * s, c.helmPt[1] - 60 * s, k, 130, '#ffffff', '#111'); }
    { const k = win(28.5, 28.75, 0.08); }
    // ---- heraldry & allies ----
    { const k = win(29.8, 30.9, 0.15); if (k > 0 && c.shieldPt) this.callout('ГЕРБ', c.shieldPt[0], c.shieldPt[1], W * 0.78, Hh * 0.55, seg(t, 29.8, 30.3), { size: 48 }); }
    { const k = win(30.24, 31.0, 0.15); if (k > 0 && c.flagPt) this.callout('ЗНАМЯ', c.flagPt[0], c.flagPt[1], W * 0.25, Hh * 0.13, seg(t, 30.24, 30.7), { size: 48 }); }
    if (c.allies) c.allies.forEach((a, i) => { const [x, y] = head(a, 0.3); if (t > 31.0 && t < 32.25) this.question(x, y, seg(t, 31.0 + i * 0.15, 31.5 + i * 0.15), 0.9); if (t > 32.2 && t < 33.0) this.exclaim(x, y, seg(t, 32.2 + i * 0.1, 32.5 + i * 0.1), 0.8); });
    { const k = win(31.7, 32.6, 0.12); if (k > 0) this.stamp('СВОЙ!', k * (t > 32.16 ? 1 : 0), '#2aa84a', 0.2, 110, -0.06); }
    // ---- finale ----
    { const k = win(33.3, 37.5, 0.3); if (k > 0) { this.text('ГОТОВ', W / 2, Hh * 0.12, 120 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('К БИТВЕ!', W / 2, Hh * 0.12 + 120 * s, 120 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17, rot: -0.03 }); } }
    this.confetti(t, 32.72, t > 32.72 ? 1 - seg(t, 36.4, 37) : 0);
    this.subtitles(t);
    this.end();
  }
}
