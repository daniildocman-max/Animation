// Overlay for «Бункер в кровати»: word-by-word subtitles, callouts, stamps, rewind, target frames, CCTV frame, locks. Helpers — LiftHUD.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOutBack } from '../lib.js';
import { HUDBase } from '../hud2d.js';
import { LiftHUD } from './lift_hud.js';
import { QuakeHUD } from './quake_hud.js';
import { R } from './bedbunker_models.js';

const WORDS = [[0.0, 'Представь,'], [0.64, 'что'], [0.76, 'пока'], [0.94, 'ты'], [1.16, 'спишь,'], [1.48, 'на'], [1.54, 'твой'], [1.66, 'дом'], [1.84, 'нападают'], [2.28, 'бандиты.'],
  [2.92, 'Но'], [3.14, 'специально'], [3.68, 'на'], [3.82, 'такой'], [3.92, 'случай'], [4.28, 'ты'], [4.52, 'установил'], [4.96, 'защитную'], [5.48, 'кровать.'],
  [5.96, 'Как'], [6.08, 'только'], [6.38, 'бандиты'], [6.76, 'открывают'], [7.2, 'дверь'], [7.44, 'в'], [7.64, 'твою'], [7.72, 'комнату,'], [8.36, 'специальные'], [8.78, 'датчики'], [9.2, 'фиксируют'], [9.8, 'их'], [9.98, 'появление,'], [10.64, 'и'], [10.8, 'твоя'], [11.02, 'кровать'], [11.32, 'превращается'], [11.96, 'в'], [12.22, 'настоящее'], [12.82, 'убежище.'],
  [13.42, 'Под'], [13.56, 'кроватью'], [14.02, 'мгновенно'], [14.56, 'открывается'], [15.08, 'люк,'], [15.46, 'и'], [15.54, 'ты'], [15.72, 'проваливаешься'], [16.36, 'в'], [16.48, 'защищённый'], [17.06, 'металлический'], [17.7, 'бункер.'],
  [18.2, 'И'], [18.36, 'оттуда'], [18.72, 'тебя'], [18.94, 'уже'], [19.2, 'практически'], [19.74, 'невозможно'], [20.32, 'достать.'],
  [20.88, 'Внутри'], [21.18, 'есть'], [21.38, 'система'], [21.74, 'подачи'], [22.16, 'воздуха'], [22.54, 'через'], [22.76, 'вентиляцию,'], [23.58, 'запас'], [23.84, 'еды'], [24.1, 'и'], [24.22, 'воды'], [24.36, 'на'], [24.62, 'несколько'], [24.86, 'недель,'],
  [25.22, 'а'], [25.46, 'также'], [25.72, 'монитор'], [26.14, 'с'], [26.3, 'изображением'], [26.82, 'с'], [27.02, 'камер'], [27.22, 'наблюдения,'], [27.98, 'который'], [28.12, 'позволяет'], [28.6, 'следить'], [29.0, 'за'], [29.12, 'происходящим'], [29.74, 'в'], [29.88, 'доме.'],
  [30.24, 'А'], [30.46, 'самое'], [30.64, 'главное,'], [31.16, 'что'], [31.26, 'бандиты'], [31.68, 'теперь'], [32.12, 'сами'], [32.3, 'в'], [32.44, 'ловушке,'], [33.06, 'ведь'], [33.14, 'все'], [33.38, 'выходы'], [33.82, 'заблокированы,'], [34.62, 'и'], [34.76, 'полиция'], [35.22, 'уже'], [35.52, 'в'], [35.7, 'пути.']];
const KEY = new Set(['спишь,', 'нападают', 'бандиты.', 'защитную', 'кровать.', 'бандиты', 'дверь', 'датчики', 'фиксируют', 'кровать', 'убежище.', 'мгновенно', 'люк,', 'проваливаешься', 'металлический', 'бункер.', 'невозможно', 'достать.', 'воздуха', 'вентиляцию,', 'еды', 'воды', 'недель,', 'монитор', 'камер', 'следить', 'доме.', 'главное,', 'ловушке,', 'выходы', 'заблокированы,', 'полиция']);

export class BedHUD extends HUDBase {
  constructor(r, W, H) { super(r, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 36.4, subY: 0.79 }); }
  subtitles(t) { const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p) return; const w = p.words[0]; const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); this.text(w.replace(/[.,!]+$/, ''), this.W / 2, this.H * this.subY, 84 * this.s, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: 0.35 + 0.65 * k }); }
  zzz(x, y, t, k) { if (k <= 0) return; for (let i = 0; i < 3; i++) { const u = (t * 0.55 + i / 3) % 1; this.text('Z', x + (u * 90 + Math.sin(u * 7 + i) * 14) * this.s, y - u * 170 * this.s, (40 + u * 46) * this.s, '#bfe4ff', { alpha: k * Math.sin(u * Math.PI), rot: 0.2 }); } }
  target(x, y, r, k, lab) { if (k <= 0) return; const g = this.g, s = this.s; const q = r * lerp(1.7, 1, smooth(clamp(k * 3))); g.save(); g.globalAlpha = clamp(k * 4); g.translate(x, y); g.lineCap = 'round'; g.lineJoin = 'round'; for (const [w, c] of [[15 * s, '#111'], [8 * s, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; for (const a of [-1, 1]) for (const b of [-1, 1]) { g.beginPath(); g.moveTo(a * q, b * q * 0.5); g.lineTo(a * q, b * q); g.lineTo(a * q * 0.5, b * q); g.stroke(); } } g.restore(); this.text(lab, x, y - q - 32 * s, 40 * s, '#ff5a4a', { alpha: clamp(k * 4) }); }
  cctv(t, k) { if (k <= 0) return; const g = this.g, s = this.s, W = this.W, H = this.H; g.save(); g.globalAlpha = k; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 6 * s; const m = 50 * s, L = 90 * s; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const x = a ? W - m : m, y = b ? H - m : m; g.beginPath(); g.moveTo(x + (a ? -L : L), y); g.lineTo(x, y); g.lineTo(x, y + (b ? -L : L)); g.stroke(); } g.restore();
    this.text('КАМЕРА 1 · СПАЛЬНЯ', m + 30 * s, m + 56 * s, 46 * s, '#ffffff', { align: 'left', alpha: k }); if (t % 0.8 < 0.5) { g.fillStyle = '#ff3a2a'; g.beginPath(); g.arc(m + 48 * s, m + 118 * s, 15 * s, 0, 7); g.fill(); } this.text('REC  03:17:' + String(Math.floor(t)).padStart(2, '0'), m + 78 * s, m + 120 * s, 42 * s, '#ffffff', { align: 'left', alpha: k }); }
  shield(x, y, k, r = 90) { if (k <= 0) return; const g = this.g, s = this.s * easeOutBack(clamp(k * 3), 2.4); g.save(); g.translate(x, y); g.scale(s, s); const p = () => { g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(r * 0.5, -r * 0.72, r * 0.85, -r * 0.7); g.quadraticCurveTo(r * 0.95, r * 0.45, 0, r * 1.05); g.quadraticCurveTo(-r * 0.95, r * 0.45, -r * 0.85, -r * 0.7); g.quadraticCurveTo(-r * 0.5, -r * 0.72, 0, -r); g.closePath(); }; p(); g.fillStyle = '#7ed957'; g.strokeStyle = '#111'; g.lineWidth = 12; g.fill(); g.stroke(); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 18; g.beginPath(); g.moveTo(-r * 0.36, 0); g.lineTo(-r * 0.06, r * 0.32); g.lineTo(r * 0.42, -r * 0.3); g.stroke(); g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s, W = this.W, H = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (x, y, z) => this.proj(V(x, y, z), cam);
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); return this.proj(ch.head.localToWorld(V(0, 0.3 + up, 0)), cam); };
    const win = (a, b, f = 0.2) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - f, b))); const pop = (a, d = 0.6) => seg(t, a, a + d); const [B1, B2, B3] = c.bandits;
    // ---- hook ----
    if (t < 1.38) { const [x, y] = Hd(c.hero, 0.25); this.zzz(x + 60 * s, y - 40 * s, t + 1, 1); }
    { const k = win(0.02, 1.4, 0.12); if (k > 0) { this.title('ОНИ УЖЕ', H * 0.075, clamp(k + 0.3), 92, '#ffffff'); this.title('В ТВОЕЙ КОМНАТЕ!', H * 0.075 + 96 * s, clamp(k + 0.2), 86, '#ff5a4a'); } }
    { const k = pop(1.86, 0.65); if (k > 0 && k < 1) this.boom('БОНК!', W * 0.5, H * 0.3, k, 200, '#ffffff'); }
    { const k = win(2.3, 2.94, 0.05); if (k > 0) this.title('НЕ ПОЙМАЛИ!', H * 0.13, k, 108, '#7ed957'); }
    if (t > 2.94 && t < 3.36) this.text('◀◀ ПЕРЕМОТКА', W / 2, H * 0.45, 80 * s, '#ffffff', { alpha: Math.sin(t * 30) > -0.3 ? 1 : 0.4 });
    // ---- installation ----
    { const k = win(3.5, 4.9); if (k > 0) this.title('ГОТОВО!', H * 0.12, k, 100, '#ffffff'); }
    { const k = win(5.0, 5.95, 0.08); if (k > 0) { const a = P(0.3, 0.33, -0.27); this.callout('ЗАЩИТНАЯ КРОВАТЬ', a[0], a[1], W * 0.62, H * 0.12, k, { size: 58 }); const b = P(-0.7, -1.2, -0.8); this.callout('ЛЮК', b[0], b[1], W * 0.8, b[1] - 20 * s, k, { size: 48, color: '#8ad8ff' }); const d = P(0.6, -3.3, -1); this.callout('БУНКЕР', d[0], d[1], W * 0.72, H * 0.72, k, { size: 52, color: '#7ed957' }); } }
    // ---- the door ----
    { const k = win(6.4, 6.95, 0.1); if (k > 0) { const a = P(R.X1 - 0.02, 1.0, R.DZ1 - 0.1); this.ringDashed(a[0], a[1], 90 * s, 90 * s, t, k, '#ff3a2a'); } }
    { const k = pop(6.76, 0.7); if (k > 0 && k < 1) this.text('СКРИИИП...', W * 0.36, H * 0.24, 80 * s, '#ffffff', { rot: -0.1 + Math.sin(t * 40) * 0.02, scale: easeOutBack(clamp(k * 4), 2), alpha: 1 - seg(k, 0.8, 1) }); }
    // ---- sensor ----
    { const k = win(8.5, 9.3); if (k > 0) { const a = P(1.32, 2.0, R.ZB + 0.1); this.ringWaves(a[0], a[1] - 20 * s, t, k); const up = P(1.32, 2.23, R.ZB + 0.1); this.callout('ДАТЧИК ДВИЖЕНИЯ', up[0], up[1], W * 0.5, H * 0.16, k, { size: 54 }); } }
    if (t > 9.3 && t < 10.62) c.bandits.forEach((b, i) => { const [x, y] = Hd(b, 0.02); this.target(x, y, 112 * s, Math.min(seg(t, 9.35 + i * 0.16, 9.75 + i * 0.16), 1 - seg(t, 10.5, 10.62)), 'ЦЕЛЬ ' + (i + 1)); });
    { const k = win(9.98, 10.62, 0.08); if (k > 0) this.stamp('ТРЕВОГА!', k, '#e8302a', 0.12, 120, -0.05); }
    // ---- transformation ----
    { const k = win(11.0, 13.4); if (k > 0) this.title('РЕЖИМ', H * 0.085, k, 74, '#ffffff'); this.title('УБЕЖИЩЕ', H * 0.085 + 100 * s, Math.min(seg(t, 12.3, 12.7), 1 - seg(t, 13.25, 13.42)), 116, '#7ed957'); }
    { const k = win(11.7, 12.9); if (k > 0) { const a = P(-0.1, 0.6, -0.32); this.callout('БРОНЯ', a[0], a[1], W * 0.7, H * 0.67, k, { size: 54, color: '#8ad8ff' }); } }
    this.shield(W * 0.5, H * 0.27, Math.min(seg(t, 12.82, 13.2), 1 - seg(t, 13.3, 13.42)));
    // ---- hatch, fall ----
    { const k = win(14.1, 15.5); if (k > 0) { const a = P(R.HX1 - 0.02, -0.12, -0.02); this.callout('ЛЮК ОТКРЫТ', a[0], a[1], W * 0.7, H * 0.16, k, { size: 58 }); } }
    if (t > 15.75 && t < 17.0) { const [x, y] = Hd(c.hero, 0.1); this.text('А-А-А!', x + 40 * s, y - 130 * s, 92 * s, '#ffffff', { rot: Math.sin(t * 30) * 0.08, scale: easeOutBack(seg(t, 15.75, 15.95), 2) }); }
    { const k = pop(17.0, 0.55); if (k > 0 && k < 1) this.boom('ПЛЮХ!', W * 0.72, H * 0.33, k, 150, '#ffffff'); }
    { const k = win(17.45, 18.22, 0.06); if (k > 0) this.title('ТЫ В БЕЗОПАСНОСТИ', H * 0.13, k, 78, '#7ed957'); }
    // ---- bandits can't break in ----
    for (let i = 0; i < c.hits.length; i++) { const [th, x] = c.hits[i]; const k = pop(th, 0.34); if (k > 0 && k < 1) { const a = P(x, R.LID + 0.05, -1.1); this.boom(['ДЗЫНЬ!', 'БАМ!', 'ДЗЫНЬ!', 'БАМ!'][i % 4], a[0], a[1] - 30 * s, k, 130, '#ffffff'); } }
    { const k = win(19.74, 20.86, 0.06); if (k > 0) this.stamp('НЕ ДОСТАТЬ!', k, '#e8302a', 0.14, 112, -0.06); }
    if (t > 19.8 && t < 20.86) c.bandits.forEach((b, i) => { const [x, y] = Hd(b, 0.1); this.sweat(x + 60 * s, y, t + i * 0.3, 1); });
    // ---- air ----
    { const k = win(21.2, 22.3); if (k > 0) { const a = P(R.PIPEX, 1.0, R.PIPEZ); this.callout('СВЕЖИЙ ВОЗДУХ', a[0], a[1], W * 0.5, Math.max(H * 0.1, a[1] - 260 * s), k, { size: 56, color: '#8ad8ff' }); } }
    { const k = win(22.62, 23.5); if (k > 0) { const a = P(R.BX0 + 0.08, R.PIPEY + 0.12, R.PIPEZ); this.callout('ВЕНТИЛЯЦИЯ', a[0], a[1], W * 0.55, H * 0.14, k, { size: 58, color: '#8ad8ff' }); } }
    // ---- supplies ----
    { const k = win(23.84, 25.4, 0.12); if (k > 0) { const a = P(-2.2, R.BY0 + 1.42, R.BZB + 0.35); this.callout('ЕДА', a[0], a[1], W * 0.3, H * 0.2, k, { size: 62 }); } }
    { const k = win(24.22, 25.4, 0.12); if (k > 0) { const a = P(-1.75, R.BY0 + 0.98, R.BZB + 0.35); this.callout('ВОДА', a[0], a[1], W * 0.68, H * 0.66, k, { size: 62, color: '#8ad8ff' }); } }
    { const k = win(24.66, 25.4, 0.12); if (k > 0) this.title('НА НЕСКОЛЬКО НЕДЕЛЬ', H * 0.1, k, 64, '#ffd21f'); }
    // ---- monitor ----
    { const k = win(26.0, 27.95, 0.1); if (k > 0) { this.title('КАМЕРЫ НАБЛЮДЕНИЯ', H * 0.1, k, 76, '#8ad8ff'); } }
    this.cctv(t, c.cc);
    // ---- trapped ----
    { const k = win(31.3, 32.35, 0.08); if (k > 0) { for (const b of c.bandits) { const [x, y] = Hd(b, 0.5); this.question(x, y - 20 * s, seg(t, 31.35, 31.7), 0.75); } } }
    for (const [ts, x, y, z] of c.slams) { const k = pop(ts, 0.4); if (k > 0 && k < 1) { const a = P(x, y, z); this.boom('БАМ!', clamp(a[0], 150 * s, W - 150 * s), a[1], k, 150, '#ffffff'); } }
    { const k = win(32.62, 34.5, 0.08); if (k > 0) this.stamp('ЛОВУШКА!', k, '#e8302a', 0.12, 128, -0.06); }
    if (t > 33.4 && t < 34.55) { const f = 1 - seg(t, 34.45, 34.55); for (const [i, p] of [[0, [-0.72, 1.3, R.ZB + 0.15]], [1, [R.X1 - 0.15, 1.1, (R.DZ0 + R.DZ1) / 2]]]) { const a = P(...p); this.lock(Math.min(a[0], W * 0.9), a[1], seg(t, 33.45 + i * 0.2, 33.85 + i * 0.2) * f); } }
    // ---- police ----
    { const k = win(34.72, 35.75, 0.1); if (k > 0) { this.title('ПОЛИЦИЯ', H * 0.11, k, 112, Math.sin(t * 22) > 0 ? '#ff5a4a' : '#6ab4ff'); } }
    { const k = win(36.25, 38.2); if (k > 0) { this.title('БУНКЕР В КРОВАТИ', H * 0.065, k, 86, '#ffd21f'); const a = P(1.0, R.BY0 + 1.6, -1); this.check(W * 0.86, a[1], seg(t, 36.9, 37.2), 56); } }
    if (t > 36.5) { for (const b of c.bandits) { const [x, y] = Hd(b, 0.25); this.sweat(x + 26 * s, y, t, 1); } }
    this.subtitles(t); this.end();
  }
}
for (const k of ['stamp', 'cross', 'check', 'ringDashed', 'boom', 'bubble']) BedHUD.prototype[k] = LiftHUD.prototype[k];
BedHUD.prototype.lock = QuakeHUD.prototype.lock;
