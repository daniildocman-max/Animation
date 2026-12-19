// Overlay for «Разные снаряды»: word-by-word subtitles, telescope mask, «БАХ!» bursts, size comparison, gun counters,
// ammo labels → targets, step badges «1 ДВОЙНЫЕ ЯДРА…», speed meter, «ПОЖАР!», checklist, waterline, «ПОБЕДА!».
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, 'Когда'], [0.3, 'вы'], [0.48, 'заметили'], [0.86, 'корабль'], [1.24, 'плохих'], [1.62, 'пиратов,'], [2.26, 'казалось,'], [2.76, 'что'], [2.88, 'сражение'], [3.42, 'уже'], [3.7, 'проиграно.'],
  [4.32, 'Ведь'], [4.42, 'противник'], [4.9, 'был'], [5.04, 'гораздо'], [5.56, 'крупнее'], [6.02, 'и'], [6.22, 'имел'], [6.48, 'намного'], [7.0, 'больше'], [7.34, 'пушек.'],
  [7.78, 'Но'], [7.9, 'у'], [8.06, 'вас'], [8.2, 'было'], [8.5, 'одно'], [8.84, 'огромное'], [9.52, 'преимущество:'],
  [10.28, 'вы'], [10.5, 'использовали'], [11.0, 'совершенно'], [11.62, 'разные'], [12.06, 'виды'], [12.4, 'ядер,'], [12.88, 'каждое'], [13.18, 'из'], [13.3, 'которых'], [13.64, 'предназначалось'], [14.4, 'для'], [14.62, 'своей'], [14.94, 'цели.'],
  [15.38, 'Пока'], [15.58, 'плохие'], [15.94, 'пираты'], [16.26, 'стреляли'], [16.7, 'обычными'], [17.24, 'круглыми'], [17.68, 'ядрами,'], [18.24, 'вы'], [18.42, 'подготовили'], [18.96, 'кое-что'], [19.34, 'поинтереснее.'],
  [20.18, 'Сначала'], [20.56, 'вы'], [20.78, 'заряжаете'], [21.18, 'пушки'], [21.48, 'двойными'], [22.0, 'ядрами,'], [22.6, 'которые'], [22.72, 'при'], [22.92, 'попадании'], [23.4, 'повреждают'], [24.0, 'мачты'], [24.4, 'и'], [24.58, 'паруса,'],
  [25.12, 'лишая'], [25.4, 'противника'], [25.9, 'возможности'], [26.46, 'двигаться.'],
  [26.9, 'Затем,'], [27.58, 'когда'], [27.7, 'корабли'], [27.98, 'сближаются,'], [28.76, 'вы'], [28.88, 'переходите'], [29.34, 'на'], [29.46, 'картечь,'], [30.1, 'которая,'], [30.26, 'разлетаясь,'], [30.98, 'ранит'], [31.22, 'вражеский'], [31.64, 'экипаж.'],
  [32.18, 'Но'], [32.36, 'и'], [32.58, 'этого'], [32.7, 'недостаточно.'],
  [33.54, 'Поэтому'], [33.82, 'следующими'], [34.32, 'вы'], [34.52, 'используете'], [35.0, 'зажигательные'], [35.72, 'снаряды,'], [36.22, 'чтобы'], [36.34, 'устроить'], [36.72, 'пожар'], [37.04, 'и'], [37.22, 'заставить'], [37.6, 'противника'], [38.06, 'бороться'], [38.48, 'уже'], [38.7, 'не'], [38.84, 'только'], [39.06, 'с'], [39.26, 'вами,'], [39.62, 'но'], [39.78, 'и'], [39.9, 'с'], [40.04, 'огнём.'],
  [40.42, 'И'], [40.54, 'лишь'], [40.64, 'когда'], [40.88, 'вражеский'], [41.34, 'корабль'], [41.66, 'полностью'], [42.1, 'теряет'], [42.42, 'возможность'], [42.82, 'сопротивляться,'], [43.7, 'вы'], [43.82, 'заряжаете'], [44.32, 'обычные'], [44.84, 'ядра'], [45.16, 'и'], [45.38, 'пробиваете'], [45.84, 'корпус'], [46.28, 'ниже'], [46.58, 'ватерлинии.'],
  [47.22, 'Так'], [47.44, 'вы'], [47.66, 'и'], [47.86, 'победили'], [48.26, 'плохих'], [48.58, 'пиратов!']];
const KEY = new Set(['пиратов,', 'проиграно.', 'крупнее', 'больше', 'пушек.', 'огромное', 'преимущество:', 'разные', 'виды', 'ядер,', 'цели.', 'обычными', 'круглыми', 'поинтереснее.', 'двойными', 'ядрами,', 'мачты', 'паруса,', 'двигаться.',
  'сближаются,', 'картечь,', 'разлетаясь,', 'экипаж.', 'недостаточно.', 'зажигательные', 'снаряды,', 'пожар', 'огнём.', 'сопротивляться,', 'обычные', 'ядра', 'корпус', 'ниже', 'ватерлинии.', 'победили', 'пиратов!']);

export class CannonHUD extends HUDBase {
  constructor(renderer, W, H) {
    super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 50.5, subY: 0.79 });
    this.PH = WORDS.map(([t, w], i) => ({ t, words: [w], end: i + 1 < WORDS.length ? Math.min(WORDS[i + 1][0], t + 1.2) : 50.2 }));
  }
  at(o, cam, x = 0, y = 0, z = 0) { o.updateMatrixWorld(true); return this.proj(o.localToWorld(new THREE.Vector3(x, y, z)), cam); }
  wp(v, cam) { return this.proj(v, cam); }
  telescope(k, t) { if (k <= 0) return; const g = this.g, s = this.s, W = this.W, H = this.H; const r = lerp(W * 0.47, W * 1.3, 1 - k), cx = W / 2, cy = H * 0.44;
    g.save(); g.beginPath(); g.rect(0, 0, W, H); g.arc(cx, cy, r, 0, Math.PI * 2, true); g.fillStyle = '#0a0806'; g.fill('evenodd');
    const gr = g.createRadialGradient(cx, cy, r * 0.75, cx, cy, r); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.55)'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    g.lineWidth = 22 * s; g.strokeStyle = '#c8962e'; g.beginPath(); g.arc(cx, cy, r + 8 * s, 0, 7); g.stroke(); g.lineWidth = 6 * s; g.strokeStyle = '#5a3a10'; g.beginPath(); g.arc(cx, cy, r + 20 * s, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(20,20,20,0.5)'; g.lineWidth = 3 * s; g.beginPath(); g.moveTo(cx - r * 0.12, cy); g.lineTo(cx + r * 0.12, cy); g.moveTo(cx, cy - r * 0.12); g.lineTo(cx, cy + r * 0.12); g.stroke(); g.restore(); }
  badge(num, str, t, t0, t1, col = '#e8302a') { if (t < t0 || t > t1) return; const g = this.g, s = this.s; const intro = seg(t, t0, t0 + 0.9); const out = 1 - seg(t, t1 - 0.2, t1);
    const big = 1 - smooth(seg(intro, 0.55, 1)); const S = 46 * s; g.font = `800 ${S}px Mont`; const tw = g.measureText(str).width; const w = tw + S * 2.4;
    const x = lerp(w / 2 + 30 * s, this.W / 2, big), y = lerp(this.H * 0.075, this.H * 0.2, big); const sc = lerp(1, 1.5, big) * easeOutBack(clamp(intro * 4), 2.2) * out; if (sc <= 0) return;
    g.save(); g.translate(x, y); g.rotate(-0.03); g.scale(sc, sc); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -S * 0.75 + 8 * s, w, S * 1.5, S * 0.45); g.fill();
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.45); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.arc(-w / 2 + S * 0.78, 0, S * 0.56, 0, 7); g.fill(); g.lineWidth = 4 * s; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, -w / 2 + S * 0.78, S * 0.05);
    g.fillStyle = '#111'; g.textAlign = 'left'; g.fillText(str, -w / 2 + S * 1.55, S * 0.05); g.restore(); }
  // vertical bracket from y0 to y1 at x with a label
  bracket(x, y0, y1, k, label, col = '#ffd21f') { if (k <= 0) return; const g = this.g, s = this.s; const yk = lerp(y0, y1, smooth(k)); g.save(); g.lineCap = 'round';
    for (const [w, c] of [[12 * s, '#111'], [6 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - 18 * s, y0); g.lineTo(x + 18 * s, y0); g.moveTo(x, y0); g.lineTo(x, yk); if (k > 0.98) { g.moveTo(x - 18 * s, y1); g.lineTo(x + 18 * s, y1); } g.stroke(); } g.restore();
    if (label && k > 0.6) this.text(label, x, y1 - 50 * s, 56 * s, col, { scale: easeOutBack(seg(k, 0.6, 1), 2) }); }
  counter(x, y, k, n, label, col = '#ffd21f', icons = 0) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc, sc);
    const w = 440 * s, h = 150 * s; g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 7 * s, -h / 2 + 9 * s, w, h, 30 * s); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 30 * s); g.fill(); g.stroke(); g.restore();
    this.text(String(n), x - 120 * s * sc, y - 2 * s, 96 * s, col, { scale: sc }); this.text(label, x + 60 * s * sc, y - 12 * s * sc, 44 * s, '#111', { stroke: 0, shadow: false, scale: sc });
    if (icons) { this.cannonIcon(x + 60 * s * sc, y + 38 * s * sc, 0.8 * sc); } }
  cannonIcon(x, y, sc) { const g = this.g, s = this.s * sc; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#2a2a2e'; g.strokeStyle = '#111'; g.lineWidth = 4; g.beginPath(); g.roundRect(-50, -14, 100, 28, 12); g.fill(); g.restore(); }
  meter(label, x, y, k, v, col) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const w = 420 * s, h = 52 * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -h / 2 + 8 * s, w, h, h / 2); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h / 2); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.roundRect(-w / 2 + 7 * s, -h / 2 + 7 * s, Math.max(h - 14 * s, (w - 14 * s) * v), h - 14 * s, (h - 14 * s) / 2); g.fill(); g.restore();
    this.text(label, x, y - 62 * s * sc, 46 * s, '#ffffff', { scale: sc }); }
  check(x, y, k, size = 40) { if (k <= 0) return; const g = this.g, s = this.s * size / 40; g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = 'round'; g.lineJoin = 'round'; const L = smooth(k);
    for (const [w, c] of [[16, '#111'], [9, '#4ade3a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-22, 0); g.lineTo(lerp(-22, -6, clamp(L * 2)), lerp(0, 18, clamp(L * 2))); if (L > 0.5) g.lineTo(lerp(-6, 26, (L - 0.5) * 2), lerp(18, -22, (L - 0.5) * 2)); g.stroke(); } g.restore(); }
  checklist(t, k) { if (k <= 0) return; const g = this.g, s = this.s; const x = this.W * 0.5, y = this.H * 0.17; const sc = easeOutBack(clamp(k * 3), 2); const w = 560 * s, h = 250 * s;
    g.save(); g.translate(x, y); g.scale(sc, sc); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 7 * s, -h / 2 + 9 * s, w, h, 30 * s); g.fill(); g.fillStyle = '#fff8e6'; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 30 * s); g.fill(); g.stroke(); g.restore();
    const rows = [['МАЧТЫ И ПАРУСА', 41.0], ['ЭКИПАЖ', 41.66], ['ПОЖАР', 42.1]];
    rows.forEach(([str, t0], i) => { const yy = y + (i - 1) * 70 * s * sc; this.text(str, x - 200 * s * sc, yy, 44 * s, '#111', { align: 'left', stroke: 0, shadow: false, scale: sc }); this.check(x + 215 * s * sc, yy, seg(t, t0, t0 + 0.3), 34 * sc); }); }
  arrowTo(x0, y0, x1, y1, k, col = '#ffd21f') { if (k <= 0) return; const g = this.g, s = this.s; const L = smooth(k); const x = lerp(x0, x1, L), y = lerp(y0, y1, L); g.save(); g.lineCap = 'round';
    for (const [w, c] of [[16 * s, '#111'], [9 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke(); }
    const a = Math.atan2(y1 - y0, x1 - x0); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.moveTo(24 * s, 0); g.lineTo(-16 * s, -22 * s); g.lineTo(-16 * s, 22 * s); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  waterline(y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.setLineDash([30 * s, 18 * s]); g.lineDashOffset = -t * 60 * s;
    for (const [w, c] of [[12 * s, '#111'], [6 * s, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(0, y); g.lineTo(this.W * smooth(k), y); g.stroke(); } g.setLineDash([]); g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s, W = this.W, H = this.H;
    // ---- hook: telescope ----
    if (t < 2.26) { this.telescope(1, t);
      if (t > 1.62 && t < 2.26) this.burst(W * 0.5, H * 0.3, 150 * s, seg(t, 1.62, 2.2), '#ffd21f', 'БАБАХ!'); }
    if (t > 2.26 && t < 2.8) { const [x, y] = this.headTop(c.heroC, cam, 0.5); this.exclaim(x + 120 * s, y - 40 * s, seg(t, 2.3, 2.6), 1.1); }
    if (t > 2.95 && t < 3.6) { let n = 0; c.splashes.slice(0, 6).forEach((sp, i) => { const [x, y, z] = this.wp(sp.position, cam); if (n < 2 && z < 1 && x > 80 * s && x < W - 80 * s && y > 200 * s && y < H * 0.7) { n++; this.burst(x, y - 140 * s, 90 * s, seg(t, 2.95 + i * 0.07, 3.55 + i * 0.07), '#ffffff', 'ПЛЮХ!'); } }); }
    if (t > 3.42 && t < 4.3) { const [x, y] = this.headTop(c.heroC, cam, 0.35); this.sweat(x, y + 60 * s, (t * 1.5) % 1, 1); if (t > 3.42 && t < 3.9) this.burst(W * 0.5, H * 0.5, 100 * s, seg(t, 3.42, 3.9), '#ffd21f', 'БУМ!'); }
    // ---- size comparison ----
    if (t > 4.6 && t < 6.3) { const k = smooth(seg(t, 4.65, 5.2)) * (1 - seg(t, 6.1, 6.3));
      const hb = this.at(c.hero, cam, 0, 0, 0), ht = this.at(c.hero, cam, -1.26, 15.6, 0), eb = this.at(c.enemy, cam, 0, 0, 0), et = this.at(c.enemy, cam, 0, 23.4, 0);
      this.bracket(hb[0] + 150 * s, hb[1], ht[1], k, 'ВЫ', '#7ad8ff'); this.bracket(eb[0] - 170 * s, eb[1], et[1], k, 'ОНИ', '#ff6a5a');
      if (t > 5.56) this.text('×1,5', W * 0.5, H * 0.13, 150 * s, '#ffd21f', { scale: easeOutBack(seg(t, 5.56, 5.8), 2.5) * (1 - seg(t, 6.1, 6.3)), rot: -0.08 }); }
    // ---- gun count ----
    if (t > 6.5 && t < 7.75) { const k = seg(t, 6.5, 6.8) * (1 - seg(t, 7.6, 7.75)); this.counter(W * 0.5, H * 0.14, k, '24', 'ПУШКИ', '#ff5a4a', 1); if (t > 7.0) this.counter(W * 0.5, H * 0.27, seg(t, 7.0, 7.3) * (1 - seg(t, 7.6, 7.75)), '8', 'У ВАС', '#7ad8ff', 1); }
    // ---- advantage ----
    if (t > 8.84 && t < 10.2) { const [x, y] = this.headTop(c.heroC, cam, 0.55); this.star(x - 140 * s, y, 36 * s * easeOutBack(seg(t, 8.84, 9.1), 2), '#ffd21f'); this.star(x + 150 * s, y + 30 * s, 28 * s * easeOutBack(seg(t, 8.95, 9.2), 2), '#ffd21f');
      if (t > 9.52) this.title('ПРЕИМУЩЕСТВО!', H * 0.17, seg(t, 9.52, 9.9), 82, '#ffd21f'); }
    // ---- ammo rack: names, then targets ----
    if (t > 11.0 && t < 15.3) { const names = ['ДВОЙНОЕ', 'КАРТЕЧЬ', 'ЗАЖИГАТЕЛЬНОЕ', 'ОБЫЧНОЕ'], goals = ['МАЧТЫ', 'ЭКИПАЖ', 'ПОЖАР', 'КОРПУС'], t0s = [11.0, 11.62, 12.06, 12.4]; const out = 1 - seg(t, 15.1, 15.3);
      c.rackItems.forEach((o, i) => { const [ax, ay] = this.at(o, cam, 0, 0.1, 0); const bx = W * (i % 2 ? 0.76 : 0.24), by = H * (i < 2 ? 0.2 : 0.56);
        const gk = seg(t, 13.64 + i * 0.25, 13.95 + i * 0.25); const str = gk > 0.5 ? '→ ' + goals[i] : names[i];
        this.callout(str, ax, ay - 30 * s, bx, by, seg(t, t0s[i], t0s[i] + 0.4) * out, { size: i === 2 && gk <= 0.5 ? 32 : 40, color: gk > 0.5 ? '#ff8a3a' : '#ffd21f' }); }); }
    // ---- pirates fire plain balls ----
    if (t > 16.75 && t < 17.7 && c.balls[7].visible) { const [x, y] = this.wp(c.balls[7].position, cam); this.callout('ОБЫЧНОЕ ЯДРО', x, y, W * 0.5, y - 260 * s, seg(t, 16.8, 17.2), { size: 44 }); }
    if (t > 17.8 && t < 18.3) this.burst(W * 0.45, H * 0.42, 100 * s, seg(t, 17.78, 18.3), '#ffffff', 'МИМО!');
    // ---- chain shot ----
    if (t > 18.6 && t < 20.1 && c.chainHand.visible) { const [x, y] = this.wp(c.chainHand.position, cam); this.callout('ДВОЙНОЕ ЯДРО', x, y, W * 0.5, H * 0.2, seg(t, 18.7, 19.1), { size: 46 }); }
    this.badge('1', 'ДВОЙНЫЕ ЯДРА', t, 20.18, 26.85);
    if (t > 21.4 && t < 22.25 && c.loadAmmo.chain.visible) { const [x, y] = this.wp(c.loadAmmo.chain.position, cam); this.callout('ЦЕПЬ!', x, y, x - 120 * s, y - 280 * s, seg(t, 21.48, 21.8), { size: 46 }); }
    if (t > 23.4 && t < 24.0) this.burst(W * 0.5, H * 0.3, 140 * s, seg(t, 23.4, 24.0), '#ffd21f', 'ХРЯСЬ!');
    if (t > 24.0 && t < 24.7) { this.text('МАЧТА', W * 0.5, H * 0.16, 90 * s, '#ffd21f', { scale: easeOutBack(seg(t, 24.0, 24.2), 2) * (1 - seg(t, 24.55, 24.7)) }); }
    if (t > 24.75 && t < 25.15) { const [x, y] = this.at(c.ES.masts[0].g, cam, 0, 8.5, 0); this.callout('ПАРУСА В ДЫРАХ', x, y, W * 0.5, H * 0.16, seg(t, 24.75, 25.1), { size: 44 }); }
    if (t > 25.15 && t < 26.85) { const v = 1 - smooth(seg(t, 25.3, 26.3)); this.meter('СКОРОСТЬ ВРАГА', W * 0.5, H * 0.17, seg(t, 25.12, 25.4) * (1 - seg(t, 26.7, 26.85)), v, v > 0.4 ? '#4ade3a' : '#ff5a4a'); if (t > 26.3) this.text('СТОП!', W * 0.5, H * 0.255, 80 * s, '#ff5a4a', { scale: easeOutBack(seg(t, 26.3, 26.5), 2.5) * (1 - seg(t, 26.7, 26.85)) }); }
    // ---- closing in ----
    if (t > 27.6 && t < 28.7) { const a = this.at(c.hero, cam, 0, 3, -3.5), b = this.at(c.enemy, cam, 0, 3, -4.5); this.arrowTo(a[0], a[1], lerp(a[0], b[0], 0.85), lerp(a[1], b[1], 0.85), seg(t, 27.7, 28.2)); this.text('БЛИЖЕ!', W * 0.5, H * 0.17, 88 * s, '#ffd21f', { scale: easeOutBack(seg(t, 27.98, 28.2), 2) }); }
    // ---- grapeshot ----
    this.badge('2', 'КАРТЕЧЬ', t, 28.76, 33.45);
    if (t > 29.4 && t < 30.15 && c.loadAmmo.grape.visible) { const [x, y] = this.wp(c.loadAmmo.grape.position, cam); this.callout('МЕШОК ДРОБИ', x, y, x - 100 * s, y - 300 * s, seg(t, 29.46, 29.8), { size: 44 }); }
    if (t > 30.2 && t < 30.8) this.burst(W * 0.5, H * 0.33, 120 * s, seg(t, 30.2, 30.8), '#ffd21f', 'ВЖУХ!');
    if (t > 30.98 && t < 32.2) { c.pirates.forEach((ch, i) => { const [x, y] = this.headTop(ch, cam, 0.2); if (y > 0 && y < H) this.text('ОЙ!', x + 30 * s, y - 40 * s - i * 10 * s, 52 * s, '#ffffff', { scale: easeOutBack(seg(t, 31.0 + i * 0.08, 31.2 + i * 0.08), 2.5) }); }); }
    if (t > 31.5 && t < 32.2) { c.pirates.forEach((ch, i) => { const [x, y] = this.at(ch.head, cam, 0, 0.3, 0); this.dizzy(x, y - 10 * s, t + i, 0.8); }); }
    // ---- not enough ----
    if (t > 32.4 && t < 33.5) { const [x, y] = this.headTop(c.capE, cam, 0.45); this.text('ГРРР!', x, y - 30 * s, 84 * s, '#ff5a4a', { scale: easeOutBack(seg(t, 32.6, 32.85), 2.5) * (1 + 0.05 * Math.sin(t * 30)), rot: -0.1 }); }
    // ---- incendiary ----
    this.badge('3', 'ЗАЖИГАТЕЛЬНЫЕ', t, 33.54, 40.35, '#ff7a1a');
    if (t > 33.9 && t < 34.75) { const [x, y] = this.at(c.hero, cam, 4.25, c.DY + 0.95, -1.25); this.callout('РАСКАЛЁННЫЕ ЯДРА', x, y, W * 0.5, H * 0.2, seg(t, 33.95, 34.3), { size: 42, color: '#ff8a3a' }); }
    if (t > 34.95 && t < 35.7 && c.loadAmmo.hot.visible) { const [x, y] = this.wp(c.loadAmmo.hot.position, cam); this.callout('ЗАЖИГАТЕЛЬНОЕ', x, y, x - 80 * s, y - 300 * s, seg(t, 35.0, 35.3), { size: 44, color: '#ff8a3a' }); }
    if (t > 36.72 && t < 38.0) this.title('ПОЖАР!', H * 0.17, seg(t, 36.72, 37.1), 120, '#ff6a2a');
    if (t > 38.0 && t < 40.3) { [1, 3].forEach((i) => { const [x, y] = this.headTop(c.pirates[i], cam, 0.35); this.sweat(x, y + 50 * s, (t * 1.3 + i * 0.3) % 1, i === 1 ? -1 : 1); }); }
    // ---- can't fight back ----
    if (t > 40.6 && t < 43.6) this.checklist(t, seg(t, 40.6, 40.9) * (1 - seg(t, 43.4, 43.6)));
    // ---- plain round ball, below the waterline ----
    this.badge('4', 'ОБЫЧНЫЕ ЯДРА', t, 43.7, 47.15);
    if (t > 44.3 && t < 45.25 && c.loadAmmo.ball.visible) { const [x, y] = this.wp(c.loadAmmo.ball.position, cam); this.callout('ОБЫЧНОЕ ЯДРО', x, y, x - 100 * s, y - 300 * s, seg(t, 44.32, 44.7), { size: 44 }); }
    if (c.cut && t > 45.8 && t < 49.1) { const [x, y] = this.at(c.enemy, cam, 6, 0, -4.4); const k = seg(t, 45.9, 46.4) * (1 - seg(t, 48.9, 49.1)); this.waterline(y, k, t);
      if (t > 46.28) this.text('ВАТЕРЛИНИЯ', W * 0.5, y - 50 * s, 56 * s, '#ffffff', { scale: easeOutBack(seg(t, 46.3, 46.55), 2) * (1 - seg(t, 48.9, 49.1)) });
      if (t > 46.05) { const [hx, hy] = this.at(c.enemy, cam, c.HOLE_L.x, c.HOLE_L.y, c.HOLE_L.z); this.callout('ПРОБОИНА', hx, hy, W * 0.72, hy + 220 * s, seg(t, 46.1, 46.5) * (1 - seg(t, 48.9, 49.1)), { size: 46, color: '#ff5a4a', textCol: '#ffffff' }); }
      if (t > 46.05 && t < 46.6) this.burst(W * 0.4, H * 0.55, 110 * s, seg(t, 46.05, 46.6), '#ffd21f', 'БУМ!'); }
    // ---- victory ----
    if (t > 47.86) this.title('ПОБЕДА!', H * 0.16, seg(t, 47.86, 48.3), 150, '#ffd21f');
    if (t > 49.2) { const [x0, y] = this.headTop(c.capE, cam, 0.9); const x = Math.min(W * 0.78, Math.max(W * 0.22, x0)); this.text('СДАЁМСЯ!', x, y - 40 * s, 56 * s, '#ffffff', { scale: easeOutBack(seg(t, 49.3, 49.6), 2) }); }
    this.subtitles(t);
    this.end();
  }
}
