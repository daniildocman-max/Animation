// Overlay for «Обманка солдата» (reuses stamp / bar / mark / rewind / dashed of SpyHUD and badge / sparkle of ClipHUD)
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack } from '../lib.js';
import { ClipHUD } from './clip_hud.js';

const WORDS = [[0.0, 'Когда'], [0.32, 'вражеские'], [0.84, 'солдаты'], [1.2, 'решили'], [1.52, 'взять'], [1.76, 'этого'], [2.0, 'бойца'], [2.32, 'в'], [2.52, 'плен,'], [2.82, 'он'], [3.0, 'выглядел'], [3.38, 'совершенно'], [3.96, 'безобидно,'],
  [4.66, 'ведь'], [4.74, 'он'], [4.92, 'вышел'], [5.18, 'к'], [5.24, 'ним'], [5.34, 'с'], [5.5, 'поднятыми'], [5.86, 'руками,'], [6.42, 'показывая,'], [6.84, 'что'], [6.96, 'больше'], [7.18, 'не'], [7.38, 'собирается'], [7.82, 'сопротивляться.'],
  [8.64, 'Поняв,'], [8.92, 'что'], [9.02, 'опасности'], [9.5, 'нет,'], [9.86, 'солдаты'], [10.22, 'начали'], [10.52, 'опускать'], [10.96, 'оружие.'], [11.54, 'Но'], [11.66, 'они'], [11.84, 'даже'], [12.06, 'не'], [12.26, 'подозревали,'], [12.96, 'что'], [13.08, 'попали'], [13.38, 'в'], [13.52, 'ловушку.'],
  [14.08, 'Оказалось,'], [14.74, 'его'], [14.78, 'товарищи'], [15.4, 'заранее'], [15.88, 'закрепили'], [16.38, 'суперреалистичный'], [17.46, 'макет,'], [18.04, 'который'], [18.18, 'выглядел'], [18.58, 'как'], [18.88, 'поднятая'], [19.36, 'вверх'], [19.7, 'рука,'],
  [20.14, 'в'], [20.24, 'то'], [20.3, 'время'], [20.46, 'как'], [20.72, 'настоящую'], [21.26, 'руку'], [21.54, 'он'], [21.76, 'спрятал'], [22.04, 'за'], [22.22, 'спиной,'], [22.64, 'держа'], [22.86, 'в'], [22.96, 'ней'], [23.08, 'пистолет.'],
  [23.62, 'И'], [23.8, 'как'], [23.92, 'только'], [24.24, 'противник'], [24.7, 'расслабился,'], [25.58, 'он'], [25.74, 'использовал'], [26.24, 'этот'], [26.42, 'момент'], [26.74, 'и'], [26.98, 'устранил'], [27.48, 'их.']];
const KEY = new Set(['вражеские', 'солдаты', 'плен', 'безобидно', 'вышел', 'поднятыми', 'руками', 'сопротивляться', 'опасности', 'опускать', 'оружие', 'подозревали', 'ловушку', 'товарищи', 'заранее', 'закрепили', 'суперреалистичный', 'макет',
  'поднятая', 'вверх', 'рука', 'настоящую', 'руку', 'спрятал', 'спиной', 'пистолет', 'противник', 'расслабился', 'момент', 'устранил']);
const clean = (w) => w.replace(/[.,!?]+$/, '');
const END = 30.2;

export class DecoyHUD extends ClipHUD {
  constructor(renderer, W, H) { super(renderer, W, H); this.PH = WORDS.map(([t, w], i) => ({ t, words: [w], end: i + 1 < WORDS.length ? Math.min(WORDS[i + 1][0], t + 1.3) : Math.min(END, t + 1.0) })); this.subY = 0.79; }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const w = clean(p.words[0]);
    this.text(w, this.W / 2, this.H * this.subY, (w.length > 14 ? 70 : 84) * this.s, KEY.has(w.toLowerCase()) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  ring(x, y, r, k, t, col = '#ff3a2a') { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round';
    for (const [lw, c] of [[14 * s, '#111'], [8 * s, col]]) { g.strokeStyle = c; g.lineWidth = lw; g.setLineDash([26 * s, 16 * s]); g.lineDashOffset = -t * 60 * s; g.beginPath(); g.ellipse(x, y, r * easeOutBack(clamp(k * 3), 2), r * 0.9 * easeOutBack(clamp(k * 3), 2), 0, 0, 7); g.stroke(); }
    g.restore(); }
  bubble(str, x, y, k, size = 56, bg = '#ffffff', fg = '#111') { if (k <= 0) return; const g = this.g, s = this.s, S = size * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 1.1, h = S * 1.6; const sc = easeOutBack(clamp(k * 3), 2.2);
    g.translate(x, y); g.scale(sc, sc); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -h + 8 * s, w, h, h * 0.45); g.fill();
    g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -h, w, h, h * 0.45); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-S * 0.3, -3 * s); g.lineTo(S * 0.05, S * 0.55); g.lineTo(S * 0.35, -3 * s); g.closePath(); g.fill(); g.stroke(); g.fillRect(-S * 0.27, -9 * s, S * 0.6, 8 * s);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, -h / 2 + S * 0.04); g.restore(); }
  arrowDown(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const dy = (t * 2 % 1) * 30 * s; g.save(); g.globalAlpha = clamp(k * 3); g.translate(x, y + dy); g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 6 * s;
    g.beginPath(); g.moveTo(-16 * s, -50 * s); g.lineTo(16 * s, -50 * s); g.lineTo(16 * s, 0); g.lineTo(36 * s, 0); g.lineTo(0, 40 * s); g.lineTo(-36 * s, 0); g.lineTo(-16 * s, 0); g.closePath(); g.fill(); g.stroke(); g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); };
    const win = (a, b, fade = 0.2) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const fakeHand = () => { c.fake.hand.updateMatrixWorld(true); return P(c.fake.hand.localToWorld(V(0, -0.04, 0))); };
    const realHandL = () => { c.H.group.updateMatrixWorld(true); return P(c.H.hands[1].localToWorld(V(0, -0.04, 0))); };
    const realHandR = () => { c.H.group.updateMatrixWorld(true); return P(c.H.hands[0].localToWorld(V(0, -0.04, 0))); };
    const gunP = () => { c.pistol.updateMatrixWorld(true); return P(c.pistol.localToWorld(V(0, 0.04, 0.06))); };
    // ---- hook ----
    { const k = win(0.04, 1.47, 0.05); if (k > 0) { const sc = easeOutBack(clamp(k * 3), 2); this.text('СДАЛСЯ В ПЛЕН?', W / 2, Hh * 0.1, 90 * s, '#ffffff', { scale: sc, stroke: 0.17, rot: -0.04 }); this.text('КАК БЫ НЕ ТАК!', W / 2, Hh * 0.1 + 104 * s, 104 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3 - 0.25), 2), stroke: 0.17, rot: -0.04 }); } }
    if (t < 0.6) { const [x, y] = gunP(); this.burst(clamp(x, 200 * s, W - 200 * s), clamp(y - 120 * s, 300 * s, Hh), 120 * s, seg(t, 0.38, 0.6) * 0.9, '#ffd21f', 'БАХ!'); }
    if (t >= 0.6 && t < 1.45) { const [x, y] = fakeHand(); this.ring(x, y, 95 * s, seg(t, 0.62, 0.9), t); this.callout('?!', x, y, x + 150 * s, y + 230 * s, seg(t, 0.75, 1.1), { size: 64, color: '#ff4a3a', textCol: '#ffffff' });
      const [gx, gy] = gunP(); this.burst(clamp(gx - 60 * s, 190 * s, W), gy + 40 * s, 130 * s, 0.35 + 0.3 * seg(t, 0.6, 1.45), '#ffffff', 'БАХ!'); }
    if (t > 1.43 && t < 1.82) this.rewind(t, 1);
    // ---- enemies want to capture ----
    if (t > 1.8 && t < 2.9) { for (const [i, d] of [[0, 0], [1, 0.12], [2, 0.24]]) { const [x, y] = Hd(c.E[i], 0.45); this.exclaim(x, y, seg(t, 1.85 + d, 2.25 + d) * win(1.8, 2.9), 0.65); }
      const k = win(1.95, 2.9, 0.1); if (k > 0) this.badge('ВЗЯТЬ В ПЛЕН', W / 2, Hh * 0.1, k, '#e8302a', '#ffffff', 54); }
    // ---- harmless ----
    if (t > 3.0 && t < 4.62) { const k = win(3.38, 4.62, 0.1); if (k > 0) { this.badge('БЕЗОБИДНЫЙ', W / 2, Hh * 0.1, k, '#7ed957', '#111', 58); this.bar(W / 2, Hh * 0.2, k, 0.04, 'УГРОЗА', '#7ed957', t); } }
    // ---- hands up ----
    { const k = win(5.5, 6.4, 0.1); if (k > 0 && !c.fb) { const [ax, ay] = fakeHand(), [bx, by] = realHandL(); const mx = (ax + bx) / 2, my = Math.min(ay, by); this.callout('РУКИ ВВЕРХ', mx, my, mx, my - 220 * s, k, { size: 52 }); } }
    // ---- surrender ----
    { const k = win(6.42, 8.55, 0.15); if (k > 0) { const [x, y] = Hd(c.H, 0.5); this.bubble('СДАЮСЬ!', clamp(x + 60 * s, 220 * s, W - 220 * s), y - 10 * s, k, 60); } }
    { const k = win(7.38, 8.55, 0.15); if (k > 0) this.bar(W / 2, Hh * 0.66, k, lerp(0.6, 0.0, seg(t, 7.4, 8.2)), 'СОПРОТИВЛЕНИЕ', '#ff8a2a', t); }
    // ---- no danger ----
    if (t > 8.64 && t < 10.2) { const k = win(9.02, 10.2, 0.1); if (k > 0) this.badge('ОПАСНОСТИ НЕТ', W / 2, Hh * 0.1, k, '#2a9a3a', '#ffffff', 54);
      for (const [i, d] of [[0, 0], [1, 0.15], [2, 0.3]]) { const [x, y] = Hd(c.E[i], 0.5); this.mark(x, y, 36 * s, seg(t, 9.1 + d, 9.4 + d) * win(9.0, 10.2), true); } }
    // ---- lowering the rifles ----
    if (t > 10.4 && t < 11.48) { const k = win(10.45, 11.48, 0.1); this.badge('ОРУЖИЕ ВНИЗ', W / 2, Hh * 0.1, k, '#ffd21f', '#111', 54);
      for (const [i, d] of [[0, 0], [1, 0.15], [2, 0.3]]) { const e = c.E[i]; e.rifle.updateMatrixWorld(true); const [x, y] = P(e.rifle.localToWorld(V(0, 1.2, 0))); this.arrowDown(x, y - 60 * s, seg(t, 10.5 + d, 10.8 + d) * k, t); } }
    // ---- they didn't suspect → trap ----
    { const k = win(12.26, 14.05, 0.1); if (k > 0) this.badge('ОНИ НЕ ПОДОЗРЕВАЛИ…', W / 2, Hh * 0.1, k, '#111', '#ffffff', 50); }
    { const k = win(13.52, 14.06, 0.04); if (k > 0) this.stamp('ЛОВУШКА!', k, '#e8302a', 0.3, 130, -0.12); }
    // ---- flashback ----
    if (c.fb) {
      { const k = win(14.1, 18.0, 0.1); if (k > 0) this.badge('◀ ЧУТЬ РАНЕЕ', W / 2, Hh * 0.075, k, '#f2e2b8', '#4a3420', 46); }
      { const k = win(14.78, 16.3, 0.1); if (k > 0) for (const [ch, d, dx] of [[c.C1, 0, -60], [c.C2, 0.15, 60]]) { const [x, y] = Hd(ch, 0.25); this.callout('ТОВАРИЩ', x, y, x + dx * s, y - 200 * s, seg(t, 14.8 + d, 15.1 + d) * k, { size: 40 }); } }
      { const k = win(15.4, 16.3, 0.1); if (k > 0 && t < 16.38) { const [x, y] = fakeHand(); this.callout('МАКЕТ РУКИ', x, y, x - 40 * s, y + 300 * s, k, { size: 46 }); } }
      if (t > 16.25 && t < 16.8) { const [x, y] = Hd(c.H, -0.5); this.burst(x - 150 * s, y, 110 * s, seg(t, 16.28, 16.8), '#ffd21f', 'ЩЁЛК!'); }
      if (t > 16.5 && t < 18.0) { const [x, y] = fakeHand(); const k = win(16.6, 18.0, 0.1);
        this.badge('СУПЕРРЕАЛИСТИЧНЫЙ', W / 2, Hh * 0.16, k, '#ffd21f', '#111', 50); this.callout('МАКЕТ', x, y, x - 60 * s, y + 380 * s, seg(t, 17.46, 17.75) * k, { size: 60 });
        this.sparkle(x + 60 * s, y - 70 * s, 110 * s, ((t - 16.6) % 0.9) / 0.9, t); this.sparkle(x - 90 * s, y + 40 * s, 70 * s, ((t - 16.9) % 1.0) / 1.0 * (t > 16.9 ? 1 : 0), t); }
    }
    // ---- real hand vs fake hand ----
    if (t > 18.3 && t < 20.2) { const k = win(18.4, 20.2, 0.1); const [ax, ay] = fakeHand(), [bx, by] = realHandL();
      this.ring(ax, ay, 80 * s, seg(t, 18.5, 18.8) * k, t); this.callout('МАКЕТ', ax, ay, ax - 90 * s, ay + 330 * s, seg(t, 18.6, 18.9) * k, { size: 50, color: '#ff6a5a', textCol: '#ffffff' });
      this.callout('НАСТОЯЩАЯ', bx, by, bx + 70 * s, by + 470 * s, seg(t, 18.9, 19.2) * k, { size: 46, color: '#7ed957' });
      { const kk = win(18.88, 20.2, 0.1); if (kk > 0) this.badge('ВЫГЛЯДИТ КАК РУКА', W / 2, Hh * 0.1, kk, '#ffffff', '#111', 50); } }
    // ---- reveal: hidden real hand with the pistol ----
    if (t > 20.5 && t < 23.6) { const [x, y] = realHandR();
      { const k = win(21.3, 23.6, 0.1); if (k > 0) this.callout('НАСТОЯЩАЯ РУКА', x, y, x + 40 * s, y - 420 * s, k, { size: 46, color: '#7ed957' }); }
      { const k = win(21.76, 23.6, 0.1); if (k > 0) this.badge('ЗА СПИНОЙ', W / 2, Hh * 0.1, k, '#e8302a', '#ffffff', 56); }
      { const k = win(23.08, 23.6, 0.05); if (k > 0) { const [gx, gy] = gunP(); this.callout('ПИСТОЛЕТ', gx, gy, gx + 150 * s, gy + 170 * s, k, { size: 56 }); this.sparkle(gx, gy, 90 * s, seg(t, 23.1, 23.55), t); } } }
    // ---- relaxed ----
    if (t > 23.62 && t < 25.6) { const k = win(23.7, 25.6, 0.1); this.bar(W / 2, Hh * 0.1, k, lerp(0.7, 0.02, seg(t, 23.9, 25.2)), 'БДИТЕЛЬНОСТЬ', '#ff8a2a', t);
      { const kk = win(24.7, 25.6, 0.1); if (kk > 0) this.badge('РАССЛАБИЛИСЬ', W / 2, Hh * 0.2, kk, '#ffd21f', '#111', 54); }
      { const [x, y] = Hd(c.E[1], 0.4); this.text('ХА-ХА', x, y, 46 * s, '#ffffff', { scale: easeOutBack(clamp(seg(t, 24.0, 24.3) * 3), 2), rot: Math.sin(t * 14) * 0.1, alpha: win(24.0, 25.5) }); } }
    // ---- the moment: draw and shots ----
    if (t > 25.6 && t < 27.75) {
      { const k = win(26.42, 27.0, 0.05); if (k > 0) this.badge('МОМЕНТ!', W / 2, Hh * 0.1, k, '#e8302a', '#ffffff', 60); }
      if (t < 26.32) for (const [i, d] of [[0, 0], [1, 0.08], [2, 0.16]]) { const [x, y] = Hd(c.E[i], 0.45); if (x > 0 && x < W) this.exclaim(x, y, seg(t, 25.68 + d, 25.95 + d), 0.6); }
      for (const sh of c.SHOTS) if (t > sh && t < sh + 0.45) { const [x, y] = gunP(); const inView = x > 0 && x < W && y > 0 && y < Hh; const bx = inView ? clamp(x + 170 * s, 200 * s, W - 170 * s) : W * 0.72, by = inView ? clamp(y - 170 * s, 300 * s, Hh * 0.6) : Hh * 0.3; this.burst(bx, by, 120 * s, seg(t, sh, sh + 0.45), '#ffd21f', 'БАХ!'); }
      { const k = win(26.98, 27.75, 0.05); if (k > 0) this.stamp('УСТРАНЕНЫ!', k, '#e8302a', 0.2, 110, -0.1); }
    }
    // ---- final ----
    { const k = win(27.95, 30.3, 0.05); if (k > 0) { this.title('ОБМАНКА', Hh * 0.09, k, 110, '#ffffff'); this.title('СРАБОТАЛА!', Hh * 0.09 + 118 * s, seg(t, 28.15, 30.3), 116, '#ffd21f');
      const [x, y] = fakeHand(); this.callout('МАКЕТ', x, y, x + 120 * s, y - 160 * s, seg(t, 28.6, 28.9) * k, { size: 42, color: '#ff6a5a', textCol: '#ffffff' }); } }
    this.subtitles(t); this.end();
  }
}
