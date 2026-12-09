// Overlay for «Домашняя АЗС» (style 2 — comic): one-word subtitles, title, sound words, stamps, callouts, clock «24/7», honks, crown title.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.42, "вы"], [0.6, "начнёте"], [1.0, "копать"], [1.42, "яму"], [1.7, "на"], [1.86, "даче"], [2.16, "и"], [2.36, "пробьёте"], [2.88, "нефть,"], [3.48, "вы"], [3.62, "разбогатели."], [4.66, "Но"], [4.8, "если"], [5.08, "узнают"], [5.48, "власти,"], [6.28, "участок"], [6.7, "отберут."], [7.38, "Поэтому"], [7.8, "вы"], [8.16, "ставите"], [8.44, "над"], [8.58, "скважиной"], [9.08, "теплицу"], [9.68, "и"], [9.84, "качаете"], [10.38, "нефть"], [10.88, "тихим"], [11.28, "ручным"], [11.78, "насосом."], [12.6, "Это"], [12.78, "маскировка."], [13.74, "Но"], [13.96, "сырую"], [14.38, "нефть"], [14.68, "не"], [14.86, "продашь,"], [15.44, "поэтому"], [15.76, "в"], [15.9, "подвале"], [16.3, "вы"], [16.58, "собираете"], [16.98, "перегонный"], [17.64, "куб"], [17.84, "и"], [18.1, "гоните"], [18.54, "бензин."], [19.3, "Это"], [19.66, "мини-НПЗ."], [20.92, "Но"], [21.06, "от"], [21.22, "него"], [21.44, "идёт"], [21.78, "чёрный"], [22.26, "дым"], [22.5, "и"], [22.82, "вонь,"], [23.2, "поэтому"], [23.68, "вы"], [23.96, "выводите"], [24.38, "трубу"], [24.68, "под"], [24.9, "мангал"], [25.34, "и"], [25.54, "круглосуточно"], [26.36, "жарите"], [26.8, "шашлыки."], [27.36, "Но"], [27.7, "к"], [27.84, "вам"], [27.98, "на"], [28.14, "заправку"], [28.6, "едет"], [29.0, "слишком"], [29.52, "много"], [29.8, "машин,"], [30.62, "поэтому"], [30.86, "вы"], [31.14, "тянете"], [31.48, "шланг"], [31.94, "в"], [32.08, "лес"], [32.24, "и"], [32.52, "прячете"], [32.94, "пистолет"], [33.42, "в"], [33.58, "дупле"], [33.9, "дерева."], [34.64, "Поздравляю!"], [35.36, "Вы"], [35.62, "построили"], [36.22, "подпольную"], [36.94, "нефтяную"], [37.54, "империю!"], [38.44, "Подпишись!"]];
const KEY = new Set(['копать', 'яму', 'нефть,', 'разбогатели.', 'власти,', 'отберут.', 'скважиной', 'теплицу', 'качаете', 'нефть', 'тихим', 'ручным', 'насосом.', 'маскировка.', 'сырую', 'продашь,', 'подвале', 'перегонный', 'куб',
  'бензин.', 'мини-НПЗ.', 'чёрный', 'дым', 'вонь,', 'трубу', 'мангал', 'круглосуточно', 'шашлыки.', 'заправку', 'слишком', 'много', 'машин,', 'шланг', 'лес', 'пистолет', 'дупле', 'дерева.', 'подпольную', 'нефтяную', 'империю!', 'Подпишись!']);

// sound words: [t, text, x(0..1), y(0..1), bg, size, rot]
const SFX = [
  [0.12, 'ХРЯСЬ!', 0.26, 0.47, '#e8302a', 92, -0.14], [0.55, 'ШУРХ!', 0.74, 0.5, '#2a7ad8', 82, 0.12], [1.0, 'ХРЯСЬ!', 0.27, 0.56, '#9a3ad8', 86, -0.1], [1.42, 'ВЖУХ!', 0.72, 0.36, '#2aa84a', 86, 0.1],
  [T(2.36), 'ДЗЫНЬ!', 0.7, 0.36, '#e8302a', 100, 0.12], [2.9, 'БУЛЬ-БУЛЬ', 0.3, 0.62, '#9a3ad8', 74, -0.1], [3.1, 'БА-БАХ!', 0.5, 0.3, '#e8302a', 130, -0.08],
  [8.28, 'БУМ!', 0.72, 0.33, '#e8302a', 120, 0.12], [9.84, 'СКРИП', 0.25, 0.3, '#2a7ad8', 72, -0.12],
  [16.6, 'ДЗЫНЬ!', 0.25, 0.34, '#2a7ad8', 72, -0.1], [16.98, 'БАЦ!', 0.75, 0.32, '#e8302a', 84, 0.12], [17.3, 'КЛАЦ!', 0.28, 0.36, '#2aa84a', 76, -0.08], [18.1, 'ПЫХ!', 0.72, 0.6, '#2a7ad8', 92, 0.1], [18.3, 'БУЛЬ-БУЛЬ', 0.3, 0.56, '#9a3ad8', 66, -0.08],
  [21.45, 'ПУФ!', 0.62, 0.36, '#555555', 96, 0.1], [22.82, 'ФУУУ!', 0.28, 0.34, '#4aa82a', 104, -0.12], [24.05, 'ДЗЫНЬ!', 0.3, 0.6, '#2a7ad8', 70, -0.1], [24.45, 'КЛАЦ!', 0.7, 0.36, '#9a3ad8', 70, 0.1],
  [26.36, 'ШКВАРК!', 0.72, 0.36, '#e8302a', 88, 0.1],
  [31.2, 'ВЖЖЖУХ!', 0.5, 0.33, '#2aa84a', 92, -0.06], [33.08, 'ЧПОК!', 0.3, 0.33, '#e8302a', 92, -0.1], [34.7, 'ТА-ДАМ!', 0.5, 0.2, '#e8302a', 110, -0.06],
];
function T(x) { return x; }
// honks over the queue: [t, carIndex]
const HONK = [[28.9, 0], [29.15, 1], [29.4, 2], [29.6, 0], [29.85, 3], [30.05, 4], [30.25, 1], [30.45, 5], [30.6, 2]];

export class OilHUD extends HUDBase {
  constructor(renderer, W, H, comic = true) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 40.2, subY: 0.8 }); if (comic) this.enableComic(); }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  cross(x, y, k, r = 60) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineCap = 'round'; for (const [w, c] of [[34, '#111'], [20, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  coin(x, y, r, k, label = '₽') { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc, sc); g.fillStyle = '#111'; g.beginPath(); g.arc(5 * s, 7 * s, r, 0, 7); g.fill(); g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#c8901a'; g.beginPath(); g.arc(0, 0, r * 0.72, 0, 7); g.fill(); g.restore(); this.text(label, x, y + 2 * s, r * 1.0, '#fff8d0', { stroke: 0.14, scale: sc, shadow: false }); }
  // comic caption box (top-left) «ТЕМ ВРЕМЕНЕМ...»
  caption(str, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(60 * s, 120 * s); g.scale(sc, sc); g.font = `800 ${40 * s}px Mont`; const w = g.measureText(str).width + 44 * s, h = 70 * s;
    g.fillStyle = '#111'; g.fillRect(8 * s, 8 * s, w, h); g.fillStyle = '#ffe14a'; g.fillRect(0, 0, w, h); g.lineWidth = 6 * s; g.strokeStyle = '#111'; g.strokeRect(0, 0, w, h); g.fillStyle = '#111'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(str, 22 * s, h / 2 + 2 * s); g.restore(); }
  clock(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2); const R = 92 * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = '#111'; g.beginPath(); g.arc(7 * s, 9 * s, R, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 10 * s; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(Math.sin(a) * R * 0.78, -Math.cos(a) * R * 0.78); g.lineTo(Math.sin(a) * R * 0.9, -Math.cos(a) * R * 0.9); g.stroke(); }
    const ah = t * 9, am = t * 9 * 12; g.lineCap = 'round'; g.lineWidth = 10 * s; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(ah) * R * 0.45, -Math.cos(ah) * R * 0.45); g.stroke(); g.strokeStyle = '#e8302a'; g.lineWidth = 7 * s; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(am) * R * 0.7, -Math.cos(am) * R * 0.7); g.stroke(); g.restore();
    this.text('24/7', x, y + R * 1.45 * sc, 64 * s, '#ffd21f', { scale: sc }); }
  bubble(str, x, y, k, bg = '#ffffff', size = 46) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.4); g.save(); g.translate(x, y); g.scale(sc, sc); g.font = `800 ${size * s}px Mont`; const w = g.measureText(str).width + 40 * s, h = size * 1.5 * s;
    g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -h, w, h, h * 0.45); g.moveTo(-12 * s, 0); g.lineTo(0, 22 * s); g.lineTo(14 * s, 0); g.fill(); g.stroke(); g.fillStyle = bg; g.fillRect(-10 * s, -8 * s, 22 * s, 10 * s);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, -h / 2 + 2 * s); g.restore(); }
  stinkLines(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const ox = (i - 1) * 46 * s; for (const [w, c] of [[14 * s, '#111'], [8 * s, '#7ed957']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let j = 0; j <= 12; j++) { const yy = y - j * 10 * s; const xx = x + ox + Math.sin(j * 0.9 + t * 8 + i) * 12 * s; j ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); } } g.restore(); }
  crown(x, y, sz, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.4); g.save(); g.translate(x, y); g.scale(sc * s * sz, sc * s * sz); g.beginPath(); g.moveTo(-60, 30); g.lineTo(-70, -30); g.lineTo(-35, 0); g.lineTo(0, -45); g.lineTo(35, 0); g.lineTo(70, -30); g.lineTo(60, 30); g.closePath();
    g.fillStyle = '#111'; g.save(); g.translate(5, 7); g.fill(); g.restore(); g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 8; g.fill(); g.stroke(); for (const [cx, cy] of [[-70, -30], [0, -45], [70, -30]]) { g.fillStyle = '#e8302a'; g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.fill(); g.stroke(); } g.restore(); }
  bigTitle(lines, y, k, cols, size = 96) { if (k <= 0) return; lines.forEach((l, i) => { const kk = clamp(k * 1.2 - i * 0.25); if (kk > 0) this.text(l, this.W / 2, y + i * size * 1.05 * this.s, size * this.s, cols[i] || '#ffd21f', { scale: easeOutBack(clamp(kk * 2.5), 2.2), stroke: 0.17 }); }); }

  draw(t, cam, S) {
    this.begin(); const W = this.W, H = this.H, s = this.s;
    const P = (v) => this.proj(v, cam); const V = (x, y, z) => new THREE.Vector3(x, y, z);
    // hook title
    if (t < 1.75) { const k = seg(t, 0.02, 0.3), out = 1 - seg(t, 1.5, 1.75); this.bigTitle(['НЕФТЬ', 'НА ДАЧЕ?!'], H * 0.085, k * out, ['#ffffff', '#ffd21f'], 118); }
    // sound words
    for (const [t0, str, x, y, bg, size, rot] of SFX) { if (t > t0 && t < t0 + 0.62) { const k = seg(t, t0, t0 + 0.62); this.sfxWord(str, x * W, y * H, k < 0.85 ? k * 1.2 : (1 - k) * 6, '#ffe14a', bg, size, rot); } }
    // riches
    if (t > 3.55 && t < 4.75) { const k = seg(t, 3.55, 3.75) * (1 - seg(t, 4.55, 4.75)); const v = Math.floor(easeOut(seg(t, 3.6, 4.4)) * 1000000); const str = '+' + v.toLocaleString('ru-RU').replace(/ /g, ' ') + ' ₽';
      this.text(str, W / 2, H * 0.12, 86 * s, '#7ed957', { scale: easeOutBack(clamp(k * 2), 2), stroke: 0.18 }); for (let i = 0; i < 5; i++) this.coin(W * (0.15 + i * 0.175), H * 0.2 + Math.sin(t * 6 + i) * 14 * s, 42 * s, seg(t, 3.6 + i * 0.08, 3.9 + i * 0.08) * (1 - seg(t, 4.55, 4.75))); }
    // authorities
    if (t > T_AUTH && t < 7.05) { const [x, y] = this.headTop(S.off, cam, 0.9); this.exclaim(x, y - 20 * s, seg(t, T_AUTH, T_AUTH + 0.5) * (1 - seg(t, 6.9, 7.05)), 0.8); }
    if (t > T_TAKE && t < 7.1) this.stamp('УЧАСТОК ИЗЪЯТ!', seg(t, T_TAKE, T_TAKE + 0.5), '#e8302a', 0.3, 84, -0.12);
    if (t > T_REW && t < T_REW1) { const g = this.g; g.save(); g.globalAlpha = 0.9; this.text('◀◀ ПЕРЕМОТКА', W * 0.5, H * 0.14, 64 * s, '#ffffff', { stroke: 0.2 }); g.restore(); }
    // greenhouse callouts
    if (t > T_WELL && t < 9.8) { const [ax, ay] = P(V(S.WX, -1.4, 0)); this.callout('СКВАЖИНА', ax, ay, W * 0.3, H * 0.6, seg(t, T_WELL, T_WELL + 0.5) * (1 - seg(t, 9.6, 9.8))); }
    if (t > T_GH && t < 9.85) { const [ax, ay] = P(V(S.GH.x + 0.6, S.GH.h + 0.5, S.GH.z)); this.callout('ТЕПЛИЦА', ax, ay, W * 0.68, H * 0.2, seg(t, T_GH, T_GH + 0.5) * (1 - seg(t, 9.65, 9.85))); }
    if (t > T_QUIET && t < T_HAND + 0.1) { this.bubble('ТСС!', W * 0.68, H * 0.28, seg(t, T_QUIET, T_QUIET + 0.3), '#ffffff', 60); }
    if (t > T_HAND && t < 12.55) { S.pump.updateMatrixWorld(true); const [ax, ay] = P(S.pump.localToWorld(V(0, 0.75, 0))); this.callout('РУЧНОЙ НАСОС', ax, ay, W * 0.5, H * 0.66, seg(t, T_HAND, T_HAND + 0.5) * (1 - seg(t, 12.4, 12.55))); }
    if (t > T_MASK && t < 13.7) { this.stamp('МАСКИРОВКА ✔', seg(t, T_MASK, T_MASK + 0.5), '#2a9a3a', 0.16, 78, -0.08); }
    if (t > 13.15 && t < 13.75) { const [x, y] = this.headTop(S.off, cam, 0.85); this.bubble('ПОМИДОРКИ!', x, y - 10 * s, seg(t, 13.15, 13.35), '#ffffff', 40); }
    // raw oil
    if (t > T_RAW && t < 15.45) { const [x, y] = P(S.hero.hands[0].localToWorld(V(0, -0.3, 0.1))); this.callout('СЫРАЯ НЕФТЬ', x, y, W * 0.5, H * 0.2, seg(t, T_RAW, T_RAW + 0.5) * (1 - seg(t, 15.25, 15.45))); }
    if (t > T_SELL && t < 15.45) { this.coin(W * 0.75, H * 0.36, 70 * s, seg(t, T_SELL, T_SELL + 0.3)); this.cross(W * 0.75, H * 0.36, seg(t, T_SELL + 0.1, T_SELL + 0.4), 60); }
    // basement
    if (t > T_SO + 0.25 && t < 16.9) this.caption('ТЕМ ВРЕМЕНЕМ В ПОДВАЛЕ...', seg(t, T_SO + 0.25, T_SO + 0.55) * (1 - seg(t, 16.7, 16.9)));
    if (t > T_CUBE && t < 18.5) { S.still.updateMatrixWorld(true); const [ax, ay] = P(S.still.localToWorld(V(0, 0.75, 0.3))); this.callout('ПЕРЕГОННЫЙ КУБ', ax, ay, W * 0.5, H * 0.2, seg(t, T_CUBE, T_CUBE + 0.5) * (1 - seg(t, 18.3, 18.5))); }
    if (t > T_GAS && t < 19.35) { S.canGas.updateMatrixWorld(true); const [ax, ay] = P(S.canGas.localToWorld(V(0, 0.4, 0.1))); this.callout('БЕНЗИН', ax, ay, W * 0.66, H * 0.64, seg(t, T_GAS, T_GAS + 0.4) * (1 - seg(t, 19.15, 19.35)), { color: '#ffd21f' }); }
    if (t > T_NPZ - 0.1 && t < 20.9) this.bigTitle(['МИНИ-НПЗ'], H * 0.15, seg(t, T_NPZ - 0.1, T_NPZ + 0.3) * (1 - seg(t, 20.7, 20.9)), ['#ffd21f'], 130);
    // smoke / stink
    if (t > T_STINK - 0.1 && t < 23.95) { const [x, y] = this.headTop(S.gran, cam, 0.7); this.stinkLines(x + 60 * s, y + 60 * s, t, seg(t, T_STINK - 0.1, T_STINK + 0.3) * (1 - seg(t, 23.75, 23.95))); }
    if (t > T_LEAD && t < 24.95) { const [ax, ay] = P(V(-2.0, -0.62, 0.1)); this.callout('ТРУБА', ax, ay, W * 0.5, H * 0.32, seg(t, T_LEAD, T_LEAD + 0.4) * (1 - seg(t, 24.75, 24.95))); }
    if (t > T_MANGAL + 0.15 && t < 25.6) { const [ax, ay] = P(V(S.MG.x - 0.35, 0.75, S.MG.z + 0.2)); this.callout('МАНГАЛ', ax, ay, W * 0.26, H * 0.62, seg(t, T_MANGAL + 0.15, T_MANGAL + 0.55) * (1 - seg(t, 25.45, 25.6))); }
    if (t > T_24 && t < 27.0) this.clock(W * 0.78, H * 0.17, t, seg(t, T_24, T_24 + 0.3) * (1 - seg(t, 26.8, 27.0)));
    if (t > 26.9 && t < 27.4) { const [x, y] = this.headTop(S.hero, cam, 0.8); this.bubble('МММ!', x + 40 * s, y, seg(t, 26.9, 27.1), '#ffffff', 46); }
    // cars
    for (const [t0, i] of HONK) if (t > t0 && t < t0 + 0.5) { const c = S.cars[i]; c.updateMatrixWorld(true); const [x, y] = P(c.localToWorld(V(0, 1.9, 0))); this.sfxWord('БИП!', x, y, seg(t, t0, t0 + 0.5) < 0.8 ? seg(t, t0, t0 + 0.5) * 1.3 : (1 - seg(t, t0, t0 + 0.5)) * 5, '#ffe14a', ['#e8302a', '#2a7ad8', '#9a3ad8'][i % 3], 54, (hash(i + t0) - 0.5) * 0.4); }
    if (t > T_MANY && t < 30.6) { const [x, y] = this.headTop(S.hero, cam, 0.8); this.sweat(x, y + 40 * s, seg(t, T_MANY, 30.6), 1); }
    if (t > T_CARS && t < 30.6) this.stamp('ОЧЕРЕДЬ!', seg(t, T_CARS, T_CARS + 0.5), '#e8302a', 0.16, 96, -0.1);
    if (t > T_HOSE && t < 32.3) { const k = seg(t, T_PULL, 32.3); const x = lerp(-6.3, -10.5, clamp((k - 0.35) / 0.55)); const [ax, ay] = P(V(x, -1.45, 0.1)); this.callout('ШЛАНГ', ax, ay, W * 0.5, H * 0.3, seg(t, T_HOSE, T_HOSE + 0.4) * (1 - seg(t, 32.1, 32.3))); }
    if (t > T_FOREST + 0.25 && t < 33.0) this.caption('ЛЕС. 200 МЕТРОВ ОТ ДАЧИ', seg(t, T_FOREST + 0.25, T_FOREST + 0.5) * (1 - seg(t, 32.85, 33.0)));
    if (t > T_NOZ && t < 33.6) { S.hero.updateMatrixWorld?.(); const [ax, ay] = P(S.hero.hands[0].localToWorld(V(0, 0.0, 0.2))); this.callout('ПИСТОЛЕТ', ax, ay, W * 0.62, H * 0.24, seg(t, T_NOZ, T_NOZ + 0.4) * (1 - seg(t, 33.45, 33.6))); }
    if (t > T_HOLLOW && t < 34.5) { const [ax, ay] = P(S.HOLLOW.clone().add(V(0.12, 0.18, 0))); this.callout('ДУПЛО', ax, ay, W * 0.7, H * 0.22, seg(t, T_HOLLOW, T_HOLLOW + 0.4) * (1 - seg(t, 34.3, 34.5))); }
    // finale
    if (t > T_UNDER - 0.05 && t < 38.3) { const k = seg(t, T_UNDER - 0.05, T_UNDER + 0.5) * (1 - seg(t, 38.1, 38.3)); this.crown(W / 2, H * 0.085, 1.1, k); this.bigTitle(['ПОДПОЛЬНАЯ', 'НЕФТЯНАЯ', 'ИМПЕРИЯ'], H * 0.16, k * clamp(seg(t, T_UNDER - 0.05, T_EMP2 + 0.3) * 1.6), ['#ffffff', '#ffd21f', '#ffd21f'], 92); }
    if (t > 35.4 && t < 38.2) { const k = (i) => seg(t, 35.4 + i * 0.22, 35.8 + i * 0.22) * (1 - seg(t, 38.0, 38.2)); const L = [['НАСОС', V(S.WX, 0.9, -0.5)], ['НПЗ', V(-4.2, -1.6, -1.0)], ['МАНГАЛ', V(S.MG.x, 0.9, S.MG.z)], ['АЗС В ЛЕСУ', V(S.TREE.x, 1.4, -0.2)], ['НЕФТЬ', V(1.6, -8.6, 0)]];
      L.forEach(([str, v], i) => { const [x, y] = P(v); this.callout(str, x, y, x, y - 80 * s, k(i), { size: 34 }); }); }
    this.subtitles(t);
    this.end();
  }
}
const T_AUTH = 5.48, T_TAKE = 6.7, T_REW = 7.08, T_REW1 = 7.42, T_WELL = 8.58, T_GH = 9.08, T_QUIET = 10.88, T_HAND = 11.28, T_MASK = 12.78, T_RAW = 13.96, T_SELL = 14.86, T_SO = 15.44,
  T_CUBE = 17.64, T_GAS = 18.54, T_NPZ = 19.66, T_STINK = 22.82, T_LEAD = 23.96, T_MANGAL = 24.9, T_24 = 25.54, T_MANY = 29.0, T_CARS = 29.8, T_PULL = 31.14, T_HOSE = 31.48, T_FOREST = 32.08,
  T_NOZ = 32.94, T_HOLLOW = 33.58, T_UNDER = 36.22, T_EMP2 = 37.54;
