// Overlay for «Пуля в воздух»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, 'Если'], [0.3, 'совершить'], [0.68, 'вертикальный'], [1.18, 'выстрел,'], [1.6, 'сможет'], [1.88, 'ли'], [2.04, 'пуля'], [2.22, 'убить'], [2.5, 'человека?'],
  [3.14, 'Сразу'], [3.36, 'после'], [3.68, 'выстрела'], [4.1, 'гравитация'], [4.6, 'и'], [4.74, 'сопротивление'], [5.26, 'воздуха'], [5.66, 'начинают'], [6.0, 'тормозить'], [6.52, 'пулю,'],
  [6.94, 'из-за'], [7.12, 'чего'], [7.28, 'на'], [7.44, 'высоте'], [7.88, 'примерно'], [8.28, '1300'], [8.96, 'метров'], [9.52, 'она'], [9.68, 'полностью'], [10.1, 'лишится'], [10.46, 'инерции'],
  [10.88, 'и'], [11.1, 'устремится'], [11.58, 'обратно'], [12.0, 'на'], [12.14, 'землю.'], [12.56, 'Её'], [12.74, 'скорость'], [13.14, 'начнёт'], [13.48, 'быстро'], [13.8, 'увеличиваться,'],
  [14.52, 'и'], [14.6, 'к'], [14.68, 'моменту'], [15.12, 'удара'], [15.42, 'о'], [15.64, 'землю'], [15.98, 'или'], [16.22, 'любое'], [16.5, 'другое'], [16.8, 'препятствие'],
  [17.3, 'она'], [17.48, 'будет'], [17.68, 'достигать'], [18.14, 'ускорения'], [18.58, 'в'], [18.8, '300'], [19.0, 'километров'], [19.5, 'в'], [19.72, 'час.'],
  [19.98, 'Не'], [20.12, 'повторяй'], [20.48, 'этого'], [20.64, 'дома,'], [21.06, 'а'], [21.16, 'лучше'], [21.34, 'подпишись.'],
  [21.98, 'И'], [22.1, 'если'], [22.28, 'такой'], [22.5, 'снаряд'], [22.84, 'угодит'], [23.28, 'в'], [23.44, 'ваше'], [23.62, 'тело,'], [24.0, 'в'], [24.06, 'лучшем'], [24.3, 'случае'], [24.54, 'вы'], [24.76, 'отделаетесь'], [25.24, 'травмой,'],
  [25.64, 'а'], [25.76, 'в'], [25.82, 'худшем'], [26.22, 'можете'], [26.58, 'лишиться'], [26.98, 'жизни.']];
const KEY = new Set(['вертикальный', 'выстрел,', 'пуля', 'убить', 'человека?', 'гравитация', 'сопротивление', 'воздуха', 'тормозить', '1300', 'метров', 'инерции', 'обратно', 'землю.', 'скорость', 'увеличиваться,',
  'удара', 'землю', 'препятствие', '300', 'километров', 'час.', 'повторяй', 'дома,', 'подпишись.', 'снаряд', 'тело,', 'лучшем', 'травмой,', 'худшем', 'жизни.']);

export class BulletHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 28.0, subY: 0.79 }); }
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
  cross(x, y, k, r = 50) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineCap = 'round'; for (const [w, c] of [[30, '#111'], [18, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  gauge(x, y, k, v, label, sub = null) { if (k <= 0) return; const g = this.g, s = this.s * 1.7; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-140 + 7, -120 + 9, 280, 200, 34); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.roundRect(-140, -120, 280, 200, 34); g.fill(); g.stroke();
    const zones = [['#7ed957', 0, 0.4], ['#ffd21f', 0.4, 0.7], ['#ff4a3a', 0.7, 1]]; for (const [c, a0, a1] of zones) { g.strokeStyle = c; g.lineWidth = 26; g.beginPath(); g.arc(0, 30, 96, Math.PI + a0 * Math.PI, Math.PI + a1 * Math.PI); g.stroke(); }
    g.strokeStyle = '#111'; g.lineWidth = 4; g.beginPath(); g.arc(0, 30, 110, Math.PI, 0); g.stroke(); for (let i = 0; i <= 10; i++) { const a = Math.PI + i / 10 * Math.PI; g.beginPath(); g.moveTo(Math.cos(a) * 110, 30 + Math.sin(a) * 110); g.lineTo(Math.cos(a) * 122, 30 + Math.sin(a) * 122); g.stroke(); }
    const a = Math.PI + clamp(v) * Math.PI; g.lineCap = 'round'; g.strokeStyle = '#111'; g.lineWidth = 12; g.beginPath(); g.moveTo(0, 30); g.lineTo(Math.cos(a) * 90, 30 + Math.sin(a) * 90); g.stroke(); g.strokeStyle = '#e8302a'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(0, 30, 16, 0, 7); g.fill();
    g.fillStyle = '#111'; g.font = '800 30px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 0, 62); g.restore();
    if (sub) this.text(sub, x, y + 132 * s * sc, 56 * s, '#ffd21f', { scale: sc }); }  // subscribe plaque «ДОКМАН» (from lift_hud.js)
  phoneUI(t, k, tapT) {
    if (k <= 0) return; const g = this.g, s = this.s, W = this.W, H = this.H; const sc = easeOutBack(clamp(k * 2.5), 1.8); const cx = W / 2, cy = H * 0.5; const pw = 480 * s, ph = 700 * s;
    g.save(); g.translate(cx, cy); g.rotate(-0.04 * (1 - sc) + 0.02); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.roundRect(-pw / 2 + 14 * s, -ph / 2 + 18 * s, pw, ph, 60 * s); g.fill();
    g.fillStyle = '#16161a'; g.beginPath(); g.roundRect(-pw / 2, -ph / 2, pw, ph, 60 * s); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 8 * s; g.stroke();
    const iw = pw - 40 * s, ih = ph - 40 * s; g.save(); g.beginPath(); g.roundRect(-iw / 2, -ih / 2, iw, ih, 44 * s); g.clip(); g.fillStyle = '#ffffff'; g.fillRect(-iw / 2, -ih / 2, iw, ih);
    const bg = g.createLinearGradient(-iw / 2, 0, iw / 2, 0); bg.addColorStop(0, '#e8302a'); bg.addColorStop(1, '#ff8a1f'); g.fillStyle = bg; g.fillRect(-iw / 2, -ih / 2, iw, 210 * s);
    g.save(); g.globalAlpha = 0.25; g.strokeStyle = '#fff'; g.lineWidth = 10 * s; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(-iw / 2 + 380 * s, -ih / 2 + 105 * s, (30 + i * 34) * s, 0, 7); g.stroke(); } g.restore();
    g.fillStyle = '#fff'; g.font = `800 ${30 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('КАНАЛ', -iw / 2 + 28 * s, -ih / 2 + 40 * s);
    const ay = -ih / 2 + 220 * s; g.fillStyle = '#fff'; g.beginPath(); g.arc(0, ay, 96 * s, 0, 7); g.fill(); g.fillStyle = '#ffb21f'; g.beginPath(); g.arc(0, ay, 84 * s, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.stroke();
    g.fillStyle = '#111'; g.font = `800 ${100 * s}px Mont`; g.textAlign = 'center'; g.fillText('Д', 0, ay + 8 * s);
    g.fillStyle = '#111'; g.font = `800 ${74 * s}px Mont`; g.fillText('ДОКМАН', 0, ay + 150 * s);
    const sub = t > tapT; const bk = sub ? easeOutBack(seg(t, tapT, tapT + 0.25), 3) : 1; const by = ay + 300 * s, bw = 400 * s, bh = 96 * s;
    g.save(); g.translate(0, by); g.scale(sub ? lerp(0.85, 1, bk) : 1 + Math.sin(t * 10) * 0.02, sub ? lerp(0.85, 1, bk) : 1 + Math.sin(t * 10) * 0.02);
    g.fillStyle = sub ? '#d8d8d8' : '#e8302a'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-bw / 2, -bh / 2, bw, bh, bh / 2); g.fill(); g.stroke();
    g.fillStyle = sub ? '#333' : '#fff'; g.font = `800 ${(sub ? 34 : 40) * s}px Mont`; g.fillText(sub ? 'ВЫ ПОДПИСАНЫ' : 'ПОДПИСАТЬСЯ', sub ? 26 * s : 0, 4 * s);
    if (sub) { g.save(); g.translate(-bw / 2 + 52 * s, 2 * s); g.rotate(Math.sin((t - tapT) * 20) * 0.3 * Math.exp(-(t - tapT) * 3)); g.fillStyle = '#ffb21f'; g.strokeStyle = '#111'; g.lineWidth = 4 * s; g.beginPath(); g.moveTo(-18 * s, 14 * s); g.quadraticCurveTo(-18 * s, -22 * s, 0, -22 * s); g.quadraticCurveTo(18 * s, -22 * s, 18 * s, 14 * s); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.arc(0, 18 * s, 6 * s, 0, 7); g.fill(); g.stroke(); g.restore(); }
    g.restore();
    for (let i = 0; i < 2; i++) { const y = by + 100 * s + i * 120 * s; g.fillStyle = '#ececec'; g.beginPath(); g.roundRect(-iw / 2 + 24 * s, y, 180 * s, 100 * s, 14 * s); g.fill(); g.fillStyle = '#d8d8d8'; g.fillRect(-iw / 2 + 224 * s, y + 14 * s, 220 * s, 22 * s); g.fillRect(-iw / 2 + 224 * s, y + 52 * s, 160 * s, 18 * s);
      g.fillStyle = '#e8302a'; g.beginPath(); g.moveTo(-iw / 2 + 100 * s, y + 32 * s); g.lineTo(-iw / 2 + 136 * s, y + 50 * s); g.lineTo(-iw / 2 + 100 * s, y + 68 * s); g.fill(); }
    g.restore(); g.fillStyle = '#111'; g.beginPath(); g.roundRect(-60 * s, -ph / 2 + 26 * s, 120 * s, 26 * s, 13 * s); g.fill(); g.restore();
    const fk = seg(t, tapT - 0.45, tapT); const fx = cx + lerp(160, 40, smooth(fk)) * s * sc;
    const fy2 = cy + (-ph / 2 + 20 * s + 220 * s + 300 * s) * sc; if (t > tapT - 0.5 && t < tapT + 0.5) { const press = t > tapT - 0.06 && t < tapT + 0.12 ? 0.9 : 1; this.finger(fx, lerp(fy2 + 140 * s, fy2 + 20 * s, smooth(fk)), press, 1 - seg(t, tapT + 0.3, tapT + 0.5)); }
    if (t > tapT && t < tapT + 0.7) for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, u = seg(t, tapT, tapT + 0.7); this.star(cx + Math.cos(a) * (150 + u * 90) * s, fy2 + Math.sin(a) * (60 + u * 50) * s, 26 * s * Math.sin(u * Math.PI), '#ffd21f'); }
    if (t > tapT) for (let i = 0; i < 7; i++) { const u = (t - tapT) * 0.9 - i * 0.08; if (u < 0 || u > 1) continue; const x = cx + (hash(i) - 0.5) * 420 * s + Math.sin(u * 8 + i) * 20 * s, y = fy2 - u * 520 * s; this.heart(x, y, (30 + hash(i * 3) * 20) * s, 1 - u); }
  }
  finger(x, y, sc, a) { if (a <= 0) return; const g = this.g, s = this.s * sc; g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(s, s); g.rotate(-0.35); g.fillStyle = '#f2c49b'; g.strokeStyle = '#111'; g.lineWidth = 7;
    g.beginPath(); g.roundRect(-26, -10, 52, 150, 26); g.fill(); g.stroke(); g.beginPath(); g.roundRect(-60, 80, 120, 150, 50); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-16, -2, 32, 30, 10); g.fill(); g.restore(); }
  heart(x, y, r, a) { const g = this.g; g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.fillStyle = '#ff3a5a'; g.strokeStyle = '#111'; g.lineWidth = r * 0.14; g.beginPath(); g.moveTo(0, r * 0.35); g.bezierCurveTo(-r * 1.1, -r * 0.4, -r * 0.45, -r * 1.05, 0, -r * 0.45); g.bezierCurveTo(r * 0.45, -r * 1.05, r * 1.1, -r * 0.4, 0, r * 0.35); g.fill(); g.stroke(); g.restore(); }
  // red sniper reticle
  reticle(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = lerp(2.2, 1, easeOut(clamp(k * 2.5))); const r = 95 * s * sc; g.save(); g.translate(x, y); g.rotate(t * 0.8); g.globalAlpha = clamp(k * 3);
    for (const [w, c] of [[14 * s, '#111'], [7 * s, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); g.lineTo(Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35); g.stroke(); } }
    g.fillStyle = '#ff3a2a'; g.beginPath(); g.arc(0, 0, 8 * s, 0, 7); g.fill(); g.restore(); }
  rewindIcon(k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = k; g.translate(90 * s, 170 * s); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s;
    for (const dx of [0, 52]) { g.beginPath(); g.moveTo(dx * s + 50 * s, -34 * s); g.lineTo(dx * s, 0); g.lineTo(dx * s + 50 * s, 34 * s); g.closePath(); g.fill(); g.stroke(); } g.restore(); this.text('ПЕРЕМОТКА', 410 * s, 172 * s, 54 * s, '#ffffff', { alpha: k }); }
  // vertical altitude ruler on the left
  altimeter(alt, k, max = 1300) { if (k <= 0) return; const g = this.g, s = this.s; const x = 70 * s, y0 = 1240 * s, y1 = 330 * s; const sc = easeOutBack(clamp(k * 3), 2);
    g.save(); g.globalAlpha = clamp(k * 3); g.translate(x, y0); g.scale(sc, sc); g.translate(-x, -y0);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(x - 20 * s + 5 * s, y1 - 30 * s + 7 * s, 40 * s, y0 - y1 + 60 * s, 20 * s); g.fill();
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(x - 20 * s, y1 - 30 * s, 40 * s, y0 - y1 + 60 * s, 20 * s); g.fill(); g.stroke();
    const yy = lerp(y0, y1, clamp(alt / max)); g.fillStyle = '#5ec8ff'; g.beginPath(); g.roundRect(x - 12 * s, yy, 24 * s, y0 + 20 * s - yy, 12 * s); g.fill();
    g.strokeStyle = '#111'; g.lineWidth = 4 * s; for (let i = 0; i <= 13; i++) { const y = lerp(y0, y1, i / 13); g.beginPath(); g.moveTo(x + 20 * s, y); g.lineTo(x + (i % 5 ? 32 : 42) * s, y); g.stroke(); }
    g.restore();
    this.text(`${Math.round(alt)} М`, x + 120 * s, lerp(y0, y1, clamp(alt / max)), 46 * s, '#ffffff', { alpha: clamp(k * 3) });
    // bullet marker
    const ym = lerp(y0, y1, clamp(alt / max)); g.save(); g.globalAlpha = clamp(k * 3); g.translate(x, ym); g.fillStyle = '#d8864a'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.moveTo(-18 * s, 8 * s); g.lineTo(-18 * s, -6 * s); g.quadraticCurveTo(0, -30 * s, 18 * s, -6 * s); g.lineTo(18 * s, 8 * s); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  speedPill(v, k, up) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const x = this.W - 250 * s, y = 150 * s;
    g.save(); g.translate(x, y); g.scale(sc, sc); g.globalAlpha = clamp(k * 3); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-200 * s + 6 * s, -55 * s + 8 * s, 400 * s, 110 * s, 55 * s); g.fill();
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.beginPath(); g.roundRect(-200 * s, -55 * s, 400 * s, 110 * s, 55 * s); g.fill(); g.stroke();
    const col = up ? '#3a8ae8' : '#e8302a'; g.fillStyle = col; g.beginPath(); g.arc(-145 * s, 0, 38 * s, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); const d = up ? -1 : 1; g.moveTo(-145 * s, d * 22 * s); g.lineTo(-165 * s, -d * 2 * s); g.lineTo(-153 * s, -d * 2 * s); g.lineTo(-153 * s, -d * 20 * s); g.lineTo(-137 * s, -d * 20 * s); g.lineTo(-137 * s, -d * 2 * s); g.lineTo(-125 * s, -d * 2 * s); g.closePath(); g.fill();
    g.fillStyle = '#111'; g.font = `800 ${58 * s}px Mont`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(`${Math.round(v)}`, 70 * s, 4 * s); g.font = `800 ${30 * s}px Mont`; g.textAlign = 'left'; g.fillText('КМ/Ч', 82 * s, 6 * s); g.restore(); }
  bigArrow(x, y, len, k, col, label) { if (k <= 0) return; const g = this.g, s = this.s; const L = len * easeOutBack(clamp(k * 2.5), 1.6); g.save(); g.translate(x, y); g.lineJoin = 'round';
    const w = 26 * s, hw = 54 * s, hl = 60 * s; g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(w / 2, 0); g.lineTo(w / 2, L - hl); g.lineTo(hw / 2, L - hl); g.lineTo(0, L); g.lineTo(-hw / 2, L - hl); g.lineTo(-w / 2, L - hl); g.closePath();
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.save(); g.translate(5 * s, 7 * s); g.fill(); g.restore(); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.fill(); g.stroke(); g.restore();
    if (label) this.text(label, x + 60 * s, y + L * 0.45, 64 * s, col, { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2) }); }
  draw(t, cam, c) {
    this.begin(); const s = this.s, W = this.W, H = this.H; const B = c.B;
    const P = (v) => this.proj(v, cam); const tip = c.B.p.clone().add(c.B.nose.clone().multiplyScalar(c.BL)); const [bx, by, bz] = P(c.B.p.clone().add(c.B.nose.clone().multiplyScalar(c.BL * 0.5)));
    const hero = c.hero; const headTop = this.headTop(hero, cam, 0.6);
    if (c.inHook) { const ts = c.ts;
      const [mx, my] = P(c.MZ.clone().add(new THREE.Vector3(0, 0.15, 0))); this.burst(mx, my - 40 * s, 150 * s, seg(ts, 0.12, 0.62), '#ffd21f', 'БАХ!');
      if (ts > 0.81 && ts < 1.75) { const [px, py] = P(c.BIRD.clone().add(new THREE.Vector3(0, 0.22, 0))); this.exclaim(px + 40 * s, py - 60 * s, seg(ts, 0.85, 1.2), 0.9); this.question(px - 70 * s, py - 70 * s, seg(ts, 1.05, 1.4), 0.8); }
      if (ts > 2.15 && t < 2.95) { const [hx, hy] = P(new THREE.Vector3(c.B.p.x, 1.72, c.B.p.z)); this.reticle(hx, hy, seg(ts, 2.18, 2.5), t); this.title('УБЬЁТ?', H * 0.17, seg(t, 2.45, 2.8), 150, '#ff3a2a'); this.sweat(hx + 90 * s, hy + 60 * s, seg(t, 2.3, 2.95)); }
      this.rewindIcon(t > 2.95 && t < 3.45 ? 1 : 0);
    } else {
      // shot #2
      { const [mx, my] = P(c.MZ.clone().add(new THREE.Vector3(0, 0.15, 0))); this.burst(mx, my - 40 * s, 150 * s, seg(t, 3.68, 4.1), '#ffd21f', 'БАХ!'); }
      // flight panels
      const fk = seg(t, 3.85, 4.1) * (1 - seg(t, 14.75, 14.9)); const alt = t < 15.55 ? Math.max(0, B.p.y) : 0; this.altimeter(alt, fk); this.speedPill(c.speed, fk, t < 9.6);
      if (t > 3.9 && t < 7.3) { // forces on the bullet
        this.bigArrow(bx + 60 * s, by + 40 * s, 260 * s, seg(t, 4.1, 4.4) * (1 - seg(t, 7.0, 7.3)), '#ffd21f', 'g');
        const ak = seg(t, 4.74, 5.1) * (1 - seg(t, 7.0, 7.3)); if (ak > 0) { const [nx, ny] = P(tip); for (let i = -1; i <= 1; i++) this.arrowDashed([[nx + i * 120 * s, ny - 330 * s], [nx + i * 55 * s, ny - 140 * s], [nx + i * 18 * s, ny - 40 * s]], t * 1.6, ak);
        }
      }
      if (t > 7.3 && t < 9.5) { // wide shot: trail ground → bullet + 1300 m
        const k = seg(t, 7.45, 7.9); const g0 = P(c.MZ.clone().setY(0)); const [tx, ty] = P(B.p);
        this.arrowDashed([[g0[0], g0[1]], [lerp(g0[0], tx, 0.5), lerp(g0[1], ty, 0.5)], [tx, ty]], t * 2, k, '#ffd21f');
        this.g.save(); this.g.strokeStyle = '#ff3a2a'; this.g.lineWidth = 8 * s; this.g.globalAlpha = k; this.g.beginPath(); this.g.arc(tx, ty, (34 + 8 * Math.sin(t * 8)) * s, 0, 7); this.g.stroke(); this.g.restore();
        this.callout('1300 М', tx, ty, tx - 200 * s, ty + 260 * s, seg(t, 8.28, 8.8), { size: 72 });
      }
      if (t > 9.6 && t < 11.1) { if (0) this.callout('СКОРОСТЬ 0', bx, by, bx - 120 * s, by + 260 * s, seg(t, 9.75, 10.3) * (1 - seg(t, 10.9, 11.1)), { size: 50 }); }
      if (t > 11.2 && t < 14.7) this.bigArrow(bx - 80 * s, by - 60 * s, 220 * s, seg(t, 11.3, 11.6) * (1 - seg(t, 14.4, 14.7)), '#ff6a5a', null);
      if (t > 15.5 && t < 16.4) { const [ix, iy] = P(c.IMP); this.burst(ix, iy - 120 * s, 170 * s, seg(t, 15.55, 16.05), '#ffd21f', 'БАХ!'); const [hx, hy] = this.headTop(hero, cam, 0.5); this.exclaim(hx, hy - 30 * s, seg(t, 15.6, 16.0), 0.8); }
      if (t > 16.7 && t < 17.4) { const [mx, my] = P(c.MEL); this.burst(mx, my - 150 * s, 180 * s, seg(t, 16.8, 17.3), '#ff6a5a', 'ХРЯСЬ!'); }
      if (t > 17.4 && t < 20.0) { const v = clamp(seg(t, 17.6, 18.8) * 0.9 + 0.04 * Math.sin(t * 20) * seg(t, 18.8, 19.0)); this.gauge(W / 2, H * 0.5, seg(t, 17.5, 17.8) * (1 - seg(t, 19.85, 20.0)), v, 'КМ/Ч', t > 18.8 ? '300 КМ/Ч' : null); }
      if (t > 19.98 && t < 21.1) { this.stamp('НЕ ПОВТОРЯЙ ДОМА!', seg(t, 20.12, 20.7) * (1 - seg(t, 20.95, 21.1)), '#e8302a', 0.2, 92, -0.08);
        hero.group.updateMatrixWorld(true); const v = new THREE.Vector3(); hero.hands[0].getWorldPosition(v); const [gx, gy] = P(v); this.cross(gx, gy, seg(t, 20.48, 20.8), 70); }
      if (t > 20.95 && t < 22.05) { const k = seg(t, 21.0, 21.25) * (1 - seg(t, 21.85, 22.0)); this.phoneUI(t, k, 21.34); }
      if (t > 22.45 && t < 23.62) { const k = seg(t, 22.5, 22.8); const [sx, sy] = P(c.SH); const [qx, qy] = P(B.p); const top = qy > 40 * s ? [qx, qy] : [sx, 90 * s];
        this.arrowDashed([[top[0], top[1] + 40 * s], [lerp(top[0], sx, 0.5), lerp(top[1], sy, 0.5)], [sx, sy - 40 * s]], t * 2.5, k, '#ff3a2a'); this.exclaim(top[0] + 70 * s, Math.max(top[1], 110 * s) + 40 * s, seg(t, 22.6, 22.9), 0.8); }
      if (t > 23.55 && t < 24.1) { const [sx, sy] = P(c.SH); this.burst(sx, sy - 60 * s, 150 * s, seg(t, 23.62, 24.1), '#ff6a5a', 'ОЙ!'); }
      if (t > 24.06 && t < 25.66) {  hero.group.updateMatrixWorld(true); const v = new THREE.Vector3(); hero.arms[0].getWorldPosition(v); v.y -= 0.08; const [ax, ay] = P(v);
        this.dizzy(headTop[0], headTop[1] + 10 * s, t, seg(t, 24.2, 24.5)); this.sweat(headTop[0] + 70 * s, headTop[1] + 60 * s, seg(t, 24.3, 25.6)); }
      if (t > 27.35) this.title('НЕ СТРЕЛЯЙ', H * 0.17, seg(t, 27.45, 27.9), 110, '#ffd21f', null), this.title('В НЕБО!', H * 0.17 + 120 * s, seg(t, 27.65, 28.1), 110, '#ffffff', null);
    }
    this.subtitles(t);
    this.end();
  }
}
