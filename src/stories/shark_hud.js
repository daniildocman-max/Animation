// Overlay for «Акула во дворе»: word-by-word subtitles, hook title, shark counter, name tag, callouts, exit route, stop-sign freeze, «КЛЮЁТ!».
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOutBack, hash } from '../lib.js';
import { TrainHUD } from './train_hud.js';

const WORDS = [[0.0, 'Вы'], [0.24, 'готовите'], [0.68, 'шашлыки,'], [1.32, 'а'], [1.44, 'рядом'], [1.76, 'плавают'], [2.24, 'акулы.'], [2.78, 'Представьте,'], [3.28, 'как'], [3.42, 'вы'], [3.58, 'выкапываете'], [4.18, 'огромное'], [4.84, 'углубление,'], [5.6, 'наполняете'], [6.08, 'его'], [6.3, 'водой,'], [6.9, 'добавляете'], [7.3, 'коралловый'], [7.76, 'риф'], [7.94, 'и'], [8.16, 'заводите'], [8.7, 'акул.'],
  [9.08, 'Теперь'], [9.38, 'у'], [9.5, 'вас'], [9.64, 'есть'], [9.88, 'домашние'], [10.36, 'акулы.'], [10.86, 'Но'], [10.94, 'когда'], [11.2, 'они'], [11.36, 'плавают,'], [11.86, 'вам'], [12.04, 'виднеются'], [12.5, 'только'], [12.82, 'плавники.'], [13.48, 'Поэтому'], [13.82, 'вы'], [14.04, 'копаете'], [14.46, 'ещё'], [14.94, 'глубже'], [15.38, 'и'], [15.52, 'укрепляете'], [16.04, 'конструкцию'], [16.6, 'бетоном.'],
  [17.18, 'Но'], [17.3, 'через'], [17.58, 'бетонные'], [18.14, 'стены'], [18.44, 'не'], [18.68, 'видно'], [18.94, 'ваших'], [19.34, 'акулок,'], [19.82, 'поэтому'], [20.12, 'вы'], [20.38, 'меняете'], [20.72, 'бетон'], [21.1, 'на'], [21.28, 'прочное'], [21.64, 'стекло,'], [22.22, 'прямо'], [22.4, 'как'], [22.58, 'в'], [22.7, 'аквариуме.'], [23.3, 'Теперь'], [23.62, 'вы'], [23.74, 'можете'], [24.04, 'готовить'], [24.4, 'шашлыки'], [24.92, 'и'], [25.1, 'смотреть'], [25.42, 'на'], [25.62, 'своих'], [25.82, 'рыбок.'],
  [26.28, 'Но'], [26.36, 'для'], [26.46, 'того,'], [26.76, 'чтобы'], [26.92, 'выбраться,'], [27.56, 'вам'], [27.7, 'нужно'], [28.0, 'проплыть'], [28.44, 'мимо'], [28.7, 'акул.'], [29.22, 'Ни'], [29.5, 'в'], [29.6, 'коем'], [29.82, 'случае'], [30.12, 'не'], [30.32, 'повторяйте'], [30.88, 'этого'], [31.08, 'дома!'], [31.6, 'Поэтому'], [31.82, 'вы'], [32.06, 'добавляете'], [32.56, 'лестницу'], [33.1, 'и'], [33.3, 'стеклянный'], [33.88, 'мостик'], [34.24, 'над'], [34.36, 'водой.'],
  [34.82, 'И'], [34.98, 'теперь'], [35.14, 'вы'], [35.4, 'официально'], [35.94, 'можете'], [36.22, 'позвать'], [36.58, 'друзей'], [36.9, 'на'], [37.0, 'шашлыки'], [37.5, 'и'], [37.72, 'домашнюю'], [38.26, 'рыбалку.']];
const KEY = new Set(['шашлыки,', 'акулы.', 'огромное', 'водой,', 'коралловый', 'риф', 'акул.', 'домашние', 'плавники.', 'глубже', 'бетоном.', 'акулок,', 'стекло,', 'аквариуме.', 'шашлыки', 'рыбок.', 'проплыть', 'повторяйте', 'дома!', 'лестницу', 'мостик', 'друзей', 'рыбалку.']);

export class SharkHUD extends TrainHUD {
  constructor(renderer, W, H) { super(renderer, W, H); this.KEY = KEY; this.subY = 0.79; this.PH = WORDS.map(([t, w], i) => ({ t, words: [w], end: i + 1 < WORDS.length ? Math.min(WORDS[i + 1][0], t + 1.2) : t + 1.1 })); }
  win(t, a, b, d = 0.18) { return seg(t, a, a + 0.35) * (1 - seg(t, b - d, b)); }
  pow(label, x, y, r, k, col = '#ffd21f', tc = '#111') { if (k <= 0 || k >= 1) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 5), 2) * (k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1); if (sc <= 0) return; g.save(); g.translate(x, y); g.rotate(-0.08); g.scale(sc, sc); g.beginPath(); for (let i = 0; i < 26; i++) { const a = i / 13 * Math.PI, q = i % 2 ? 0.74 : 1; g.lineTo(Math.cos(a) * r * 1.5 * q, Math.sin(a) * r * 0.85 * q); } g.closePath(); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 8 * s; g.lineJoin = 'round'; g.fill(); g.stroke(); let S = r * 0.62; g.font = `800 ${S}px Mont`; const w = g.measureText(label).width; if (w > r * 1.95) { S *= r * 1.95 / w; g.font = `800 ${S}px Mont`; } g.fillStyle = tc; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 0, S * 0.05); g.restore(); }
  stopSign(x, y, k, r = 130) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.4) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(8, 12, r, 0, 7); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke();
    // little swimmer over a wave
    g.fillStyle = '#111'; g.strokeStyle = '#111'; g.lineCap = 'round'; g.beginPath(); g.arc(34, -22, 20, 0, 7); g.fill(); g.lineWidth = 20; g.beginPath(); g.moveTo(8, -6); g.lineTo(-44, 14); g.stroke(); g.lineWidth = 13; g.beginPath(); g.moveTo(4, -8); g.lineTo(-10, -46); g.lineTo(24, -58); g.stroke();
    g.lineWidth = 10; g.strokeStyle = '#2a9ad8'; for (const dy of [40, 62]) { g.beginPath(); for (let i = 0; i <= 24; i++) { const xx = -62 + i * 5.2; g.lineTo(xx, dy + Math.sin(i * 0.8) * 7); } g.stroke(); }
    g.strokeStyle = '#e8302a'; g.lineWidth = 26; g.beginPath(); g.arc(0, 0, r - 17, 0, 7); g.stroke(); g.beginPath(); g.moveTo(-r * 0.6, -r * 0.6); g.lineTo(r * 0.6, r * 0.6); g.stroke(); g.restore(); }
  counter(t, n, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const w = 480 * s, h = 116 * s; g.save(); g.translate(this.W / 2, this.H * 0.12); g.scale(sc, sc); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -h / 2 + 9 * s, w, h, 34 * s); g.fill(); g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 34 * s); g.fill(); g.stroke();
    // fin icon
    g.fillStyle = '#466a8a'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(-205 * s, 34 * s); g.quadraticCurveTo(-165 * s, 0, -143 * s, -44 * s); g.quadraticCurveTo(-137 * s, 4 * s, -109 * s, 34 * s); g.closePath(); g.fill(); g.stroke(); g.restore(); this.text(`АКУЛ: ${n}`, this.W / 2 + 62 * s, this.H * 0.12 + 4 * s, 70 * s, '#111', { stroke: 0, shadow: false, scale: sc }); }

  draw(t, cam, c) {
    this.begin(); const s = this.s, W = this.W, H = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam);
    const Hd = (ch, up = 0.3) => this.headTop(ch, cam, up); const SP = (i, x, y, z) => { c.sharks[i].updateMatrixWorld(true); return P(c.sharks[i].localToWorld(V(x, y, z))); };
    // ===== hook =====
    if (t < 0.75) this.speedLines(W / 2, H * 0.42, t, 0.5 * (1 - seg(t, 0.5, 0.75)));
    if (t > 0.5 && t < 1.1) this.pow('ХРУМ!', W * 0.66, H * 0.2, 200 * s, seg(t, 0.5, 1.1), '#ffd21f');
    if (t > 1.12 && t < 1.75) { const [x, y] = Hd(c.hero, 0.3); this.exclaim(x + 150 * s, y - 20 * s, seg(t, 1.15, 1.4), 0.9); }
    if (t > 1.74 && t < 2.85) { const k = seg(t, 1.76, 2.1) * (1 - seg(t, 2.72, 2.85)); this.title('АКУЛЫ', H * 0.1, k, 150, '#ffffff'); this.title('ВО ДВОРЕ?!', H * 0.1 + 135 * s, seg(t, 1.95, 2.3) * (1 - seg(t, 2.72, 2.85)), 122, '#ffd21f'); }
    // ===== digging =====
    if (t > 4.45 && t < 5.6) { const a = P(V(-2.2, 0, 1.4)), b = P(V(-2.2, c.L.topL, 1.4)); this.ruler(a, b, this.win(t, 4.45, 5.58), `${Math.max(1, -c.L.topL).toFixed(0)} МЕТРА`.replace('1 МЕТРА', '1 МЕТР'), '#ffd21f', 1); }
    if (t > 5.75 && t < 6.88) { const pct = Math.round(clamp(c.L.fill) * 100); this.text(`${pct}%`, W / 2, H * 0.13, 150 * s, '#8af0ff', { scale: easeOutBack(clamp(this.win(t, 5.75, 6.88) * 2), 2) }); }
    if (t > 7.3 && t < 8.15) { const [x, y] = P(V(2.9, -3.3, -3.6)); this.callout('КОРАЛЛОВЫЙ РИФ', x, y, W * 0.5, H * 0.2, this.win(t, 7.3, 8.12), { size: 64 }); }
    if (t > 8.2 && t < 9.08) this.counter(t, c.landed, this.win(t, 8.2, 9.08, 0.1));
    // ===== pet shark =====
    if (t > 9.45 && t < 10.84) { const [x, y] = SP(0, 0, -0.43, 0.2); this.callout('ЖОРИК', x, y, W * 0.36, H * 0.68, this.win(t, 9.45, 10.82), { size: 84 }); }
    if (t > 9.9 && t < 10.84) for (let i = 0; i < 6; i++) { const u = (t * 0.9 + i / 6) % 1; const [x, y] = SP(0, 0, 0.3, 0.7); this.heart(x + (hash(i) - 0.5) * 420 * s, y - (60 + u * 380) * s, (26 + 20 * hash(i * 3)) * s, Math.sin(u * Math.PI) * this.win(t, 9.9, 10.84)); }
    // ===== only fins =====
    if (t > 12.45 && t < 13.5) { [0, 1, 2].forEach((i) => { const [x, y, z] = SP(i, 0, 0.62, -0.1); if (!c.sharks[i].visible || z > 1 || x < 60 * s || x > W - 60 * s || y > H * 0.72 || y < 0) return; const k = this.win(t, 12.45 + i * 0.08, 13.48); this.text('▼', x, y - (60 + 12 * Math.sin(t * 12)) * s, 64 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2) }); }); const [hx, hy] = Hd(c.hero, 0.35); this.question(hx + 120 * s, hy, seg(t, 12.7, 13.1) * (1 - seg(t, 13.4, 13.5)), 1); }
    if (t > 13.55 && t < 14.1) { const [x, y] = Hd(c.hero, 0.35); this.exclaim(x, y - 50 * s, this.win(t, 13.58, 14.1), 1); }
    if (t > 14.5 && t < 15.5) { const x = W * 0.86; this.arrow([[x, H * 0.24], [x, H * 0.62]], seg(t, 14.5, 14.9) * (1 - seg(t, 15.4, 15.5)), '#ffd21f', 22, t * 3); }
    // ===== concrete =====
    for (const [t0, x, y] of c.slams) if (t > t0 && t < t0 + 0.45) { const [a, b] = P(V(x, y, 1.4)); this.pow('БУМ!', clamp(a, 170 * s, W - 170 * s), clamp(b, 220 * s, H * 0.66), 130 * s, seg(t, t0, t0 + 0.45), '#ffffff'); }
    if (t > 16.62 && t < 17.25) { const [x, y] = P(V(0.9, -0.9, -2.0)); this.callout('БЕТОН', x, y, W * 0.5, H * 0.17, this.win(t, 16.62, 17.22), { size: 84 }); }
    if (t > 17.7 && t < 19.8) { const [x, y] = Hd(c.hero, 0.3); this.question(x + 20 * s, y - 60 * s, seg(t, 17.8, 18.2) * (1 - seg(t, 19.65, 19.8)), 1); const [a, b] = SP(1, 0, 0.4, 0.75); this.question(a, b - 90 * s, seg(t, 18.2, 18.6) * (1 - seg(t, 19.65, 19.8)), 1); }
    if (t > 18.44 && t < 19.8) this.stamp('НЕ ВИДНО!', this.win(t, 18.5, 19.78) , '#e8302a', 0.17, 104, -0.06);
    for (const t0 of [19.0, 19.4]) if (t > t0 && t < t0 + 0.4) { const [a, b] = P(V(-1.7, -2.0, 1.4)); this.pow('ТУК', a, b, 95 * s, seg(t, t0, t0 + 0.4), '#ffd21f'); }
    // ===== glass =====
    if (t > 20.7 && t < 21.25) this.pow('БАЦ!', W * 0.5, H * 0.24, 210 * s, seg(t, 20.72, 21.25), '#ffd21f');
    if (t > 21.5 && t < 22.3) { const [x, y] = P(V(1.1, -0.9, -2.0)); this.callout('ПРОЧНОЕ СТЕКЛО', x, y, W * 0.5, H * 0.17, this.win(t, 21.5, 22.3), { size: 70, color: '#8af0ff' }); }
    if (t > 22.6 && t < 23.3) this.title('АКВАРИУМ!', H * 0.13, this.win(t, 22.65, 23.3, 0.1), 132, '#8af0ff');
    if (t > 25.6 && t < 26.3) { const [x, y] = SP(c.near, 0, 0.32, 0.4); this.callout('РЫБКА', x, y, W * 0.5, H * 0.15, this.win(t, 25.62, 26.28), { size: 84 }); }
    // ===== the way out =====
    if (t > 26.4 && t < 27.72) { const k = this.win(t, 26.45, 27.7); const p = [[-0.2, -1.6], [0.7, -0.4], [1.7, 0.85], [2.4, 0.0], [3.3, -0.25], [4.4, -0.1], [5.1, 0.35]].map(([x, y]) => P(V(x, y, 0.3)).slice(0, 2)); this.arrow(p, k * 1.05, '#ffffff', 16, t * 2.2); const [x, y] = P(V(4.9, 0.1, 0.3)); this.callout('ВЫХОД', x, y, W * 0.76, H * 0.2, seg(t, 26.95, 27.3) * (1 - seg(t, 27.55, 27.7)), { size: 78, color: '#7ed957' }); }
    // ===== freeze: don't repeat =====
    if (t > 29.05 && t < 31.66) { const o = 1 - seg(t, 31.52, 31.66); this.stopSign(W * 0.5, H * 0.12, seg(t, 29.1, 29.5) * o, 120); if (t > 30.1) this.stamp('НЕ ПОВТОРЯЙТЕ', seg(t, 30.14, 30.8) * o, '#e8302a', 0.232, 92, -0.05); if (t > 30.88) this.stamp('ЭТОГО ДОМА!', seg(t, 30.9, 31.5) * o, '#e8302a', 0.325, 92, -0.05); }
    // ===== ladder + bridge =====
    if (t > 32.5 && t < 33.3) { const [x, y] = P(V(1.2, 0.95, -0.95)); this.callout('ЛЕСТНИЦА', x, y, W * 0.3, H * 0.1, this.win(t, 32.5, 33.28), { size: 80 }); }
    if (t > 33.8 && t < 34.82) { const [x, y] = P(V(3.0, 0.45, -0.5)); this.callout('СТЕКЛЯННЫЙ МОСТИК', x, y, W * 0.5, H * 0.66, this.win(t, 33.8, 34.8), { size: 66, color: '#8af0ff' }); }
    // ===== party / fishing =====
    if (t > 36.55 && t < 37.6) for (let i = 0; i < 26; i++) { const x = hash(i * 1.7) * W, sp = 0.5 + hash(i * 2.9) * 0.5; const u = seg(t, 36.55, 38.2) * sp * 1.5; const a = 1 - seg(t, 37.4, 37.6); const g = this.g; g.save(); g.globalAlpha = a; g.translate(x + Math.sin(t * 5 + i) * 20 * s, (-0.05 + u - hash(i * 5) * 0.25) * H); g.rotate(t * 6 + i); g.fillStyle = ['#ffd21f', '#ff5a8a', '#5ec8ff', '#7ed957'][i % 4]; g.fillRect(-13 * s, -7 * s, 26 * s, 14 * s); g.restore(); }
    if (t > 38.35 && t < 39.15) { const [x, y] = Hd(c.hero, 0.3); this.bubble('КЛЮЁТ!!!', clamp(x - 60 * s, 250 * s, W - 250 * s), y - 120 * s, this.win(t, 38.38, 39.12)); }
    if (t > 39.25 && t < 40.6) { const [x, y] = Hd(c.hero, 0.3); this.bubble('ПОЙМАЛ!', clamp(x - 60 * s, 250 * s, W - 250 * s), y - 120 * s, this.win(t, 39.28, 40.55)); }
    this.subtitles(t); this.end();
  }
}
