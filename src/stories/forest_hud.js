// Overlay for «Бункер в лесу»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.4, "вы"], [0.64, "спрячетесь"], [1.12, "в"], [1.26, "погребе"], [1.68, "лесной"], [2.06, "хижины,"], [2.62, "когда"], [2.84, "за"], [3.0, "вами"], [3.18, "охотятся"], [3.7, "воины,"], [4.3, "у"], [4.48, "вас"], [4.74, "будет"], [5.08, "шанс."],
  [5.7, "Но"], [5.84, "они"], [6.04, "простучат"], [6.6, "пол"], [6.86, "и"], [7.06, "услышат"], [7.52, "пустоту."],
  [8.4, "Поэтому"], [8.74, "вы"], [9.04, "строите"], [9.38, "фальшивый"], [9.92, "подвал"], [10.22, "с"], [10.42, "бочками,"], [10.98, "а"], [11.18, "настоящий"], [11.78, "лаз"], [11.96, "прячете"], [12.42, "за"], [12.6, "каменной"], [13.06, "стеной."], [13.76, "Это"], [14.14, "двойное"], [14.7, "дно."],
  [15.34, "Но"], [15.52, "охотники"], [16.04, "пускают"], [16.56, "ищеек,"], [17.28, "и"], [17.46, "собаки"], [17.82, "чуют"], [18.18, "вас"], [18.46, "сквозь"], [18.92, "щели."],
  [19.36, "Поэтому"], [19.78, "вы"], [19.98, "заливаете"], [20.48, "пол"], [20.72, "уксусом"], [21.32, "и"], [21.5, "засыпаете"], [22.06, "табаком,"], [22.68, "чтобы"], [22.82, "сбить"], [23.16, "им"], [23.34, "нюх."],
  [23.8, "Но"], [24.02, "враги"], [24.4, "замечают"], [24.86, "царапины"], [25.38, "у"], [25.58, "стены"], [25.88, "и"], [26.1, "начинают"], [26.54, "ломать"], [26.94, "её"], [27.12, "тараном."],
  [27.64, "Поэтому"], [28.22, "вы"], [28.48, "дёргаете"], [28.94, "рычаг"], [29.38, "и"], [29.6, "обрушиваете"], [30.2, "на"], [30.32, "них"], [30.48, "потолок"], [30.98, "фальшивого"], [31.58, "подвала."], [32.54, "Это"], [32.68, "ловушка."],
  [33.68, "Но"], [33.82, "уцелевшие"], [34.42, "воины"], [34.8, "поджигают"], [35.46, "хижину,"], [35.98, "чтобы"], [36.18, "выкурить"], [36.66, "вас"], [36.86, "дымом."],
  [37.5, "Поэтому"], [37.88, "вы"], [38.1, "задраиваете"], [38.7, "дубовую"], [39.18, "дверь"], [39.44, "мокрыми"], [39.86, "шкурами"], [40.36, "и"], [40.58, "дышите"], [41.0, "через"], [41.32, "трубу,"], [41.9, "выведенную"], [42.32, "в"], [42.48, "дупло"], [42.8, "дальнего"], [43.28, "дерева."],
  [44.04, "Так"], [44.22, "из"], [44.48, "обычного"], [45.04, "погреба"], [45.5, "вы"], [45.68, "построили"], [46.22, "неприступный"], [47.0, "бункер,"], [47.5, "в"], [47.7, "котором"], [47.92, "легко"], [48.38, "пережили"], [48.88, "осаду."]];
const KEY = new Set(['спрячетесь', 'погребе', 'лесной', 'хижины,', 'охотятся', 'воины,', 'шанс.', 'простучат', 'пол', 'пустоту.', 'фальшивый', 'подвал', 'бочками,', 'настоящий', 'лаз', 'прячете', 'каменной', 'стеной.', 'двойное', 'дно.',
  'охотники', 'ищеек,', 'собаки', 'чуют', 'щели.', 'заливаете', 'уксусом', 'засыпаете', 'табаком,', 'сбить', 'нюх.', 'враги', 'царапины', 'стены', 'ломать', 'тараном.', 'дёргаете', 'рычаг', 'обрушиваете', 'потолок', 'ловушка.',
  'уцелевшие', 'поджигают', 'хижину,', 'выкурить', 'дымом.', 'задраиваете', 'дубовую', 'дверь', 'мокрыми', 'шкурами', 'дышите', 'трубу,', 'дупло', 'дальнего', 'дерева.', 'неприступный', 'бункер,', 'легко', 'пережили', 'осаду.']);

export class ForestHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 51.5, subY: 0.79 }); }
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
  bar(x, y, k, v, label, col, pct = true) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-190 + 6, -40 + 8, 380, 80, 40); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-190, -40, 380, 80, 40); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.roundRect(-176, -26, Math.max(28, 352 * clamp(v)), 52, 26); g.fill(); g.restore();
    this.text(label + (pct ? ' ' + Math.round(v * 100) + '%' : ''), x, y - 78 * s * sc, 50 * s, '#ffffff', { scale: sc }); }
  wavy(x0, y0, x1, y1, t, k, col = '#8ae05a') { if (k <= 0) return; const g = this.g, s = this.s; const L = Math.hypot(x1 - x0, y1 - y0) || 1; const nx = -(y1 - y0) / L, ny = (x1 - x0) / L; const kk = smooth(clamp(k * 1.6));
    g.save(); g.lineCap = 'round'; g.globalAlpha = clamp(k * 3); const pts = []; for (let i = 0; i <= 30; i++) { const u = i / 30 * kk; const w = Math.sin(u * L / (24 * s) * Math.PI - t * 12) * 10 * s; pts.push([lerp(x0, x1, u) + nx * w, lerp(y0, y1, u) + ny * w]); }
    for (const [w, c] of [[12 * s, '#111'], [6 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); } g.restore(); }
  ringDashed(x, y, r, t, k, col = '#ff3a2a') { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; for (const [w, c] of [[16 * s, '#111'], [9 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash([30 * s, 20 * s]); g.lineDashOffset = -t * 60 * s; g.beginPath(); g.ellipse(x, y, r, r * 0.55 * smooth(clamp(k * 1.5)), 0, 0, 7); g.stroke(); } g.restore(); }
  checklist(items, ts, t, x, y, w = 360) { const s = this.s; items.forEach((it, i) => { if (t < ts[i]) return; const k = seg(t, ts[i], ts[i] + 0.3); const yy = y + i * 78 * s; const sc = easeOutBack(clamp(k * 2), 2); const g = this.g; g.save(); g.translate(x, yy); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(4 * s, 6 * s, w * s, 64 * s, 18 * s); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(0, 0, w * s, 64 * s, 18 * s); g.fill(); g.stroke();
    g.fillStyle = '#7ed957'; g.beginPath(); g.arc(34 * s, 32 * s, 20 * s, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(24 * s, 32 * s); g.lineTo(32 * s, 41 * s); g.lineTo(46 * s, 22 * s); g.stroke();
    g.fillStyle = '#111'; g.font = `800 ${36 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(it, 68 * s, 34 * s); g.restore(); }); }
  dizzyAt(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 3; i++) { const a = t * 5 + i * Math.PI * 2 / 3; this.star(x + Math.cos(a) * 60 * s, y + Math.sin(a) * 18 * s, 20 * s * clamp(k * 3), '#ffd21f'); } }
  label(str, x, y, k, bg, fg = '#ffffff', size = 46) { if (k <= 0) return; const g = this.g, s = this.s, S = size * s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; x = clamp(x, w / 2 + 20 * s, this.W - w / 2 - 20 * s);
    g.translate(x, y); g.scale(sc, sc); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 5 * s, -S * 0.72 + 7 * s, w, S * 1.44, S * 0.4); g.fill(); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.72, w, S * 1.44, S * 0.4); g.fill(); g.stroke();
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); };
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const FLR = -2.75;
    // ---- hook ----
    if (t < 1.25) { const [hx, hy] = Hd(c.hero, 0.55); this.sweat(hx, hy, t * 2, -1); }
    if (t > 0.44 && t < 0.95) { const [x, y] = P(V(-5.98, 1.22, -0.72)); this.burst(x, y, 110 * s, seg(t, 0.44, 0.95), '#ffffff', 'ТУК!'); }
    if (t > 1.2 && t < 1.75) { const [x, y] = P(V(-3.2, 1.32, -1.15)); this.burst(x, y, 130 * s, seg(t, 1.2, 1.75), '#ffd21f', 'ТУК!'); }
    { const k = win(1.3, 4.25); if (k > 0) { const sc = easeOutBack(clamp(k * 2.5), 2); this.text('СПРЯТАЛСЯ', W / 2, Hh * 0.095, 92 * s, '#ffffff', { scale: sc, stroke: 0.17 }); this.text('В ПОГРЕБЕ?!', W / 2, Hh * 0.095 + 96 * s, 92 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17 }); } }
    if (t > 2.72 && t < 3.3) { const [x, y] = P(V(-3.1, 1.0, -1.1)); this.burst(x, y, 130 * s, seg(t, 2.72, 3.3), '#ffffff', 'БАМ!'); }
    if (t > 2.9 && t < 4.3) for (const i of [0, 1, 2]) { const w = c.WR[i]; if (!w.group.visible) continue; const [x, y] = Hd(w, 0.6); this.exclaim(x, y, seg(t, 2.95 + i * 0.25, 4.3), 0.5); }
    { const k = win(4.5, 5.65); if (k > 0) { const v = lerp(0.9, 0.5, seg(t, 4.6, 5.3)); this.bar(W / 2, Hh * 0.13, k, v, 'ШАНС', v > 0.6 ? '#7ed957' : '#ffd21f'); } }
    if (t > 4.3 && t < 5.65) { const [x, y] = Hd(c.hero, 0.1); this.sweat(x, y, t * 2, 1); }
    for (const tk of [6.04, 6.33, 6.6]) if (t > tk && t < tk + 0.45) { const [x, y] = P(V(-1.45, 0.1, -0.75)); this.burst(x, y - 20 * s, 85 * s, seg(t, tk, tk + 0.45), '#ffffff', 'ТУК'); const [x2, y2] = P(V(-1.45, -0.75, -0.9)); this.ringWaves(x2, y2, t, 1 - seg(t, tk, tk + 0.45)); }
    { const k = win(7.52, 8.3); if (k > 0) this.stamp('ПУСТОТА!', k, '#e8302a', 0.15, 104, -0.1); }
    if (t > 7.9 && t < 8.38) { const [x, y] = Hd(c.hero, 0.25); this.exclaim(x, y, seg(t, 7.9, 8.3), 0.8); }
    // ---- build ----
    { const k = win(9.38, 10.9); if (k > 0) { const [x, y] = P(V(-1.0, -0.9, -1.2)); this.callout('ФАЛЬШИВЫЙ ПОДВАЛ', x, y, W * 0.5, Hh * 0.16, k, { size: 46, dot: false }); } }
    { const k = win(10.45, 11.1); if (k > 0) { const [x, y] = P(V(-1.2, -1.9, -1.9)); this.callout('БОЧКИ', x, y, x + 120 * s, y - 230 * s, k, { size: 42 }); } }
    { const k = win(11.78, 12.45); if (k > 0) { const [x, y] = P(V(1.7, -1.4, -0.6)); this.callout('НАСТОЯЩИЙ ЛАЗ', x, y, W * 0.5, Hh * 0.2, k, { size: 46, color: '#7ed957' }); } }
    { const k = win(12.6, 13.55); if (k > 0) { const [x, y] = P(V(0.78, -1.5, -0.3)); this.callout('КАМЕННАЯ СТЕНА', x, y, W * 0.42, Hh * 0.2, k, { size: 44 }); } }
    { const k = win(13.9, 15.3); if (k > 0) { this.title('ДВОЙНОЕ ДНО', Hh * 0.1, k, 96, '#ffd21f'); const [x, y] = P(V(-0.9, -1.0, -1.0)); this.label('ФАЛЬШИВЫЙ', x, y, seg(t, 14.15, 14.5), '#e8302a'); const [x2, y2] = P(V(4.1, -1.0, -1.0)); this.label('НАСТОЯЩИЙ', x2, y2, seg(t, 14.45, 14.8), '#3aa84a'); } }
    if (t > 14.65 && t < 15.3) { const [x, y] = Hd(c.WR[0], 0.55); this.question(x, y, seg(t, 14.65, 15.3), 0.8); }
    // ---- hounds ----
    { const k = win(16.04, 17.2); if (k > 0) { const [x, y] = P(V(-1.5, 0.6, -1.0)); this.callout('ИЩЕЙКИ', x, y, W * 0.5, Hh * 0.17, k, { size: 48 }); } }
    for (const [i, bk] of [[0, 18.2], [1, 18.5]]) if (t > bk && t < bk + 0.55) { const d = c.dogs[i]; d.updateMatrixWorld(true); const [x, y] = P(d.userData.head.getWorldPosition(V(0, 0, 0))); this.burst(x - 20 * s, y - 110 * s, 95 * s, seg(t, bk, bk + 0.55), '#ffffff', 'ГАВ!'); }
    { const k = win(17.8, 19.4); if (k > 0) { const [hx, hy] = P(c.hero.group.position.clone().add(V(0, 0.9, 0))); for (let i = 0; i < 3; i++) { const [gx, gy] = P(V(0.78, -2.35 + i * 0.28, -0.3 - i * 0.25)); this.wavy(hx - 20 * s, hy + (i - 1) * 30 * s, gx, gy, t + i, seg(t, 17.8 + i * 0.12, 18.6 + i * 0.12), '#ffb03a'); } } }
    { const k = win(18.92, 19.4); if (k > 0) { const [x, y] = P(V(0.78, -2.1, -0.3)); this.callout('ЩЕЛИ', x, y, x - 40 * s, y - 220 * s, k, { size: 42 }); } }
    // ---- vinegar & tobacco ----
    { const k = win(20.72, 21.5); if (k > 0) { const [x, y] = P(V(1.2, FLR + 0.05, -0.62)); this.callout('УКСУС', x, y, x + 60 * s, y - 260 * s, k, { size: 46, color: '#c8f06a' }); } }
    { const k = win(22.06, 22.8); if (k > 0) { const [x, y] = P(V(1.25, FLR + 0.02, -0.3)); this.callout('ТАБАК', x, y, x + 40 * s, y - 260 * s, k, { size: 46, color: '#e8b06a' }); } }
    for (const [i, t0] of [[0, 22.82], [1, 23.02]]) if (t > t0 && t < t0 + 0.6) { const d = c.dogs[i]; const [x, y] = P(d.userData.head.getWorldPosition(V(0, 0, 0))); this.burst(x + 10 * s, y - 120 * s - i * 60 * s, 120 * s, seg(t, t0, t0 + 0.6), '#ffffff', 'АПЧХИ!'); }
    { const k = win(22.7, 23.8); if (k > 0) { const v = lerp(1, 0, smooth(seg(t, 22.85, 23.4))); this.bar(W / 2, Hh * 0.13, k, v, 'НЮХ', v > 0.5 ? '#7ed957' : '#ff4a3a'); } }
    if (t > 23.15 && t < 23.8) for (const d of c.dogs) { const [x, y] = P(d.userData.head.getWorldPosition(V(0, 0, 0))); this.dizzyAt(x, y - 50 * s, t, seg(t, 23.15, 23.5)); }
    // ---- scratches & ram ----
    { const k = win(24.86, 26.1); if (k > 0) { const [x, y] = P(V(0.25, FLR, -0.85)); this.ringDashed(x, y, 110 * s, t, k); this.callout('ЦАРАПИНЫ', x, y - 30 * s, x - 60 * s, y - 280 * s, k, { size: 46, dot: false }); } }
    { const k = win(26.2, 27.6); if (k > 0) { const [x, y] = P(V(-0.35, -1.6, -0.86)); this.callout('ТАРАН', x, y, x - 80 * s, y - 230 * s, k, { size: 46 }); } }
    for (const h of [26.6, 27.12, 27.56]) if (t > h && t < h + 0.45) { const [x, y] = P(V(0.6, -1.85, -0.5)); this.burst(x, y - 40 * s, 105 * s, seg(t, h, h + 0.45), '#ffd21f', 'БУМ!'); }
    { const k = win(28.94, 29.5); if (k > 0) { const [x, y] = P(V(2.62, -1.65, -0.42)); this.callout('РЫЧАГ', x, y, x - 60 * s, y - 230 * s, k, { size: 46 }); } }
    if (t > 30.0 && t < 30.8) { const [x, y] = P(V(-0.6, -1.7, -1.0)); this.burst(x, y, 230 * s, seg(t, 30.0, 30.8), '#ffd21f', 'БАБАХ!'); }
    { const k = win(T(32.54), 33.65); if (k > 0) this.stamp('ЛОВУШКА!', k, '#2a9a3a', 0.15, 116, -0.1); }
    if (t > 31.6 && t < 33.65) for (const i of [0, 1]) { const w = c.WR[i]; w.group.updateMatrixWorld(true); const [x, y] = P(w.legs[0].getWorldPosition(V(0, 0, 0)).add(V(0, 0.15, 0))); this.dizzyAt(x, y - 20 * s, t, seg(t, 31.6, 32.0)); }
    // ---- fire & smoke ----
    if (t > 34.6 && t < 35.3) for (const i of [2, 3]) { const [x, y] = Hd(c.WR[i], 0.6); this.exclaim(x, y, seg(t, 34.6 + (i - 2) * 0.1, 35.3), 0.55); }
    { const k = win(35.46, 36.4); if (k > 0) this.stamp('ПОЖАР!', k, '#e8302a', 0.13, 110, -0.1); }
    { const k = win(36.2, 37.45); if (k > 0) { const [x, y] = P(V(1.6, -2.0, -0.6)); this.label('ДЫМ!', x, y - 120 * s, k, '#4a4644'); } }
    if (t > 36.9 && t < 37.5) { const [x, y] = Hd(c.hero, 0.1); this.sweat(x, y, t * 2, 1); }
    // ---- door, hides, pipe, hollow ----
    { const k = win(38.7, 39.5); if (k > 0) { const [x, y] = P(V(2.45, -2.1, -0.7)); this.callout('ДУБОВАЯ ДВЕРЬ', x, y, W * 0.5, Hh * 0.2, k, { size: 44 }); } }
    { const k = win(39.86, 40.5); if (k > 0) { const [x, y] = P(V(2.5, -2.05, -0.75)); this.callout('МОКРЫЕ ШКУРЫ', x, y, W * 0.5, Hh * 0.2, k, { size: 44, color: '#9adcff' }); } }
    { const k = win(41.3, 42.3); if (k > 0) { const [x, y] = P(c.pipeAt(0.32)); this.callout('ТРУБА', x, y, x, y - 230 * s, k, { size: 48, color: '#ffb06a' }); } }
    { const k = win(41.0, 44.0); if (k > 0) { const pts = []; for (let i = 0; i <= 24; i++) pts.push(P(c.pipeAt(1 - i / 24 * 0.995)).slice(0, 2)); const on = pts.filter((p) => p[0] > -200 && p[0] < W + 200 && p[1] > -200 && p[1] < Hh + 200); if (on.length > 2) this.arrowDashed(on, t * 2.5, k, '#9ad8ff'); } }
    { const k = win(42.48, 43.95); if (k > 0) { const [x, y] = P(V(11.46, 2.3, 0.15)); this.callout('ДУПЛО', x, y, x - 120 * s, y - 230 * s, k, { size: 50 }); this.text('СВЕЖИЙ ВОЗДУХ', W / 2, Hh * 0.12, 64 * s, '#9ad8ff', { scale: easeOutBack(clamp(k * 3), 2) }); } }
    // ---- final ----
    { const k = win(44.4, 51.6); if (k > 0) c.ts > 0 && this.checklist(['ДВОЙНОЕ ДНО', 'АНТИ-НЮХ', 'ЛОВУШКА', 'ДУБОВАЯ ДВЕРЬ', 'ВОЗДУХ ИЗ ДУПЛА'], [44.5, 44.9, 45.3, 45.7, 46.0], t, 30 * s, Hh * 0.25, 430); }
    { const k = win(46.22, 51.6); if (k > 0) { const sc = easeOutBack(clamp(k * 2.5), 2); this.text('НЕПРИСТУПНЫЙ', W / 2, Hh * 0.085, 92 * s, '#ffffff', { scale: sc, stroke: 0.17 }); this.text('БУНКЕР', W / 2, Hh * 0.085 + 100 * s, 110 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17 }); } }
    { const k = win(48.38, 51.6); if (k > 0) this.stamp('ВЫЖИЛ!', k, '#2a9a3a', 0.66, 110, -0.12); }
    this.subtitles(t); this.end();
    function T(x) { return x; }
  }
}
