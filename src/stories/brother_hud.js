// Overlay for «Тайник от брата»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.4, "придвинуть"], [0.92, "комод"], [1.2, "к"], [1.36, "двери,"], [1.8, "чтобы"], [1.96, "младший"], [2.38, "брат"], [2.52, "не"], [2.78, "трогал"], [3.1, "твою"], [3.4, "PS5,"], [4.06, "получится"], [4.4, "комната"], [4.94, "с"], [5.06, "защитой"], [5.48, "от"], [5.64, "младшего"], [6.04, "брата."], [6.52, "Но"], [6.7, "брат"], [6.96, "продолжает"], [7.66, "ломиться"], [7.98, "в"], [8.18, "дверь,"], [8.4, "и"], [8.56, "комод"], [8.94, "каждый"], [9.34, "раз"], [9.56, "отъезжает"], [10.18, "назад."], [10.62, "Тогда"], [10.98, "ты"], [11.22, "прикручиваешь"], [11.8, "к"], [11.94, "стене"], [12.3, "стальные"], [12.66, "скобы"], [13.12, "и"], [13.36, "опускаешь"], [13.84, "поперёк"], [14.22, "двери"], [14.6, "толстый"], [15.1, "деревянный"], [15.66, "брус,"], [16.02, "как"], [16.16, "на"], [16.36, "воротах"], [16.7, "замка."], [17.1, "Но"], [17.3, "брат"], [17.56, "прикладывает"], [18.18, "стакан"], [18.62, "к"], [18.82, "стене,"], [19.42, "слышит,"], [19.62, "как"], [19.8, "ты"], [20.04, "играешь"], [20.3, "в"], [20.46, "GTA"], [20.7, "6"], [21.04, "в"], [21.22, "два"], [21.36, "часа"], [21.72, "ночи"], [22.04, "и"], [22.2, "бежит"], [22.64, "жаловаться"], [23.16, "маме."], [23.52, "Поэтому"], [24.04, "ты"], [24.3, "возводишь"], [24.76, "вторую"], [25.28, "стену"], [25.6, "с"], [25.78, "воздушной"], [26.2, "прослойкой,"], [26.94, "как"], [27.0, "в"], [27.14, "студии"], [27.42, "звукозаписи,"], [28.32, "чтобы"], [28.48, "наружу"], [28.9, "не"], [29.06, "просочилась"], [29.64, "ни"], [29.92, "одна"], [30.24, "полицейская"], [30.94, "сирена."], [31.52, "Но"], [31.72, "тут"], [32.0, "он"], [32.24, "замечает"], [32.74, "свечение"], [33.2, "телевизора"], [33.88, "под"], [34.14, "дверью."], [34.58, "Тогда"], [34.92, "ты"], [35.22, "прибиваешь"], [35.68, "снизу"], [36.0, "к"], [36.1, "двери"], [36.36, "резиновую"], [37.02, "полосу,"], [37.7, "перекрывая"], [38.14, "малейший"], [38.8, "проблеск"], [39.32, "света."], [39.72, "Но"], [39.94, "брат"], [40.16, "залезает"], [40.68, "на"], [40.88, "дерево"], [41.22, "снаружи,"], [41.84, "чтобы"], [42.0, "добраться"], [42.46, "до"], [42.64, "твоего"], [43.0, "окна."], [43.42, "Поэтому"], [43.8, "ты"], [44.08, "спиливаешь"], [44.64, "ветку,"], [45.14, "чтобы"], [45.32, "до"], [45.5, "окна"], [45.8, "ничто"], [46.3, "не"], [46.46, "могло"], [46.76, "дотянуться."], [47.34, "Но"], [47.46, "потом"], [47.8, "мама"], [48.08, "находит"], [48.58, "твои"], [49.1, "ворота"], [49.6, "замка"], [50.08, "и"], [50.34, "снимает"], [50.84, "дверь"], [51.12, "с"], [51.26, "петель."], [51.52, "Тогда"], [51.86, "ты"], [52.14, "встраиваешь"], [52.7, "в"], [52.82, "дверной"], [53.2, "проём"], [53.56, "книжный"], [54.04, "шкаф,"], [54.58, "который"], [54.72, "открывается"], [55.4, "только"], [55.76, "если"], [56.08, "потянуть"], [56.52, "за"], [56.8, "одну"], [57.0, "фальшивую"], [57.6, "книгу,"], [58.18, "заставляя"], [58.66, "твою"], [58.86, "комнату"], [59.32, "исчезнуть."], [60.1, "Но"], [60.2, "когда"], [60.4, "ты"], [60.58, "наконец"], [60.94, "садишься"], [61.5, "поиграть"], [61.86, "в"], [62.0, "GTA"], [62.22, "6,"], [62.74, "твой"], [62.88, "геймпад"], [63.4, "оказывается"], [64.0, "разряжен."], [64.92, "Выясняется,"], [65.64, "что"], [65.76, "брат"], [66.0, "прокрался"], [66.54, "внутрь,"], [67.16, "пока"], [67.28, "двери"], [67.6, "не"], [67.86, "было,"], [68.46, "играл"], [68.68, "весь"], [68.96, "день,"], [69.54, "всё"], [69.74, "ещё"], [69.98, "прячется"], [70.4, "у"], [70.48, "тебя"], [70.7, "под"], [70.9, "кроватью,"], [71.44, "и"], [71.72, "ты"], [72.08, "только"], [72.4, "что"], [72.62, "замуровал"], [73.18, "себя"], [73.5, "вместе"], [73.92, "с"], [74.14, "ним."]];
const KEY = new Set(['комод', 'двери,', 'PS5,', 'защитой', 'брата.', 'ломиться', 'отъезжает', 'назад.', 'стальные', 'скобы', 'брус,', 'замка.', 'стакан', 'GTA', '6', '6,', 'ночи', 'маме.', 'вторую', 'стену', 'воздушной', 'прослойкой,', 'студии', 'звукозаписи,', 'сирена.',
  'свечение', 'телевизора', 'резиновую', 'полосу,', 'света.', 'дерево', 'окна.', 'спиливаешь', 'ветку,', 'дотянуться.', 'мама', 'ворота', 'замка', 'петель.', 'книжный', 'шкаф,', 'фальшивую', 'книгу,', 'исчезнуть.', 'геймпад', 'разряжен.',
  'прокрался', 'внутрь,', 'двери', 'играл', 'весь', 'день,', 'прячется', 'кроватью,', 'замуровал', 'ним.']);

export class BroHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 75.4, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,]+$/, '');
    this.text(disp, this.W / 2, this.H * this.subY, S, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  tag(str, k, col = '#ffffff', bg = '#e8302a', y = 300, x = 44, size = 52) {
    if (k <= 0) return; const g = this.g, s = this.s, S = size * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x * s + w / 2, y * s); g.rotate(-0.05); g.scale(sc, sc); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  pop(str, x, y, k, size = 70, col = '#ffffff', rot = -0.1) { if (k <= 0 || k >= 1) return; const sc = easeOutBack(clamp(k * 4), 2.6) * (k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1); this.text(str, x, y - k * 30 * this.s, size * this.s, col, { scale: sc, rot, stroke: 0.2 }); }
  shield(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2) * s * (1 + Math.sin(t * 5) * 0.03); g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.moveTo(8, -82); g.lineTo(78, -55); g.quadraticCurveTo(78, 50, 8, 98); g.quadraticCurveTo(-62, 50, -62, -55); g.closePath(); g.fill();
    g.fillStyle = '#2a9df4'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, -90); g.lineTo(70, -62); g.quadraticCurveTo(70, 42, 0, 90); g.quadraticCurveTo(-70, 42, -70, -62); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ffd21f'; g.beginPath(); g.moveTo(0, -70); g.lineTo(50, -50); g.quadraticCurveTo(50, 30, 0, 68); g.closePath(); g.fill();
    g.strokeStyle = '#111'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(-28, 0); g.lineTo(-6, 24); g.lineTo(32, -26); g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.stroke(); g.restore(); }
  castle(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2) * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.lineJoin = 'round';
    g.fillStyle = '#b8b0a8'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.moveTo(-90, 70); g.lineTo(-90, -30); for (let i = 0; i < 5; i++) { const x0 = -90 + i * 45; g.lineTo(x0, -55); g.lineTo(x0 + 22, -55); g.lineTo(x0 + 22, -30); g.lineTo(x0 + 45, -30); } g.lineTo(90, 70); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#6a3a1a'; g.beginPath(); g.moveTo(-32, 70); g.lineTo(-32, 10); g.quadraticCurveTo(0, -22, 32, 10); g.lineTo(32, 70); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#111'; g.lineWidth = 5; for (const xx of [-16, 0, 16]) { g.beginPath(); g.moveTo(xx, 70); g.lineTo(xx, xx ? 0 : -6); g.stroke(); } g.beginPath(); g.moveTo(-32, 30); g.lineTo(32, 30); g.stroke();
    g.strokeStyle = '#111'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, -55); g.lineTo(0, -120); g.stroke(); g.fillStyle = '#ff3a2a'; g.beginPath(); g.moveTo(0, -120); g.quadraticCurveTo(30, -115 + Math.sin(t * 8) * 6, 55, -108); g.quadraticCurveTo(30, -100 + Math.sin(t * 8 + 1) * 6, 0, -92); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  clockIcon(x, y, k, hr, label = null) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 70, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#111'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.arc(Math.cos(a) * 54, Math.sin(a) * 54, 4, 0, 7); g.fill(); }
    g.lineCap = 'round'; const ha = hr / 12 * Math.PI * 2 - Math.PI / 2, ma = hr * Math.PI * 2 - Math.PI / 2; g.lineWidth = 10; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(ha) * 32, Math.sin(ha) * 32); g.stroke(); g.lineWidth = 6; g.strokeStyle = '#e8302a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(ma) * 50, Math.sin(ma) * 50); g.stroke(); g.restore();
    if (label) this.text(label, x, y + 110 * s * sc / s, 64 * s, '#ffd21f', { scale: sc / s }); }
  battery(x, y, k, level, t, label = null) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    const col = level > 0.5 ? '#7ed957' : level > 0.2 ? '#ffd21f' : '#ff3a2a'; g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-84, -40, 170, 92, 18); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.roundRect(-90, -46, 164, 92, 16); g.fill(); g.stroke(); g.fillStyle = '#111'; g.fillRect(76, -20, 16, 40);
    const on = level > 0.02 || Math.sin(t * 10) > 0; if (on) { g.fillStyle = col; g.beginPath(); g.roundRect(-78, -34, Math.max(14, 140 * level), 68, 8); g.fill(); } g.restore(); if (label) this.text(label, x, y + 90 * sc, 56 * s, level < 0.2 ? '#ff4a3a' : '#ffffff', { scale: sc / s }); }
  bubble(str, x, y, k, side = 1, size = 46) { if (k <= 0) return; const g = this.g, s = this.s, S = size * s; const sc = easeOutBack(clamp(k * 3), 2.2); g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 1.1, h = S * 1.7; g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -h, w, h, h * 0.45); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-side * 14 * s, -3 * s); g.lineTo(-side * 34 * s, 34 * s); g.lineTo(side * 18 * s, -3 * s); g.fill(); g.stroke(); g.fillRect(-side * 18 * s - 4 * s, -10 * s, 40 * s, 10 * s);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, -h / 2 + S * 0.05); g.restore(); }
  cross(x, y, r, k) { if (k <= 0) return; const g = this.g, s = this.s; const kk = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(kk, kk); g.lineCap = 'round'; for (const [w, c] of [[30 * s, '#111'], [18 * s, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  wavy(x0, y0, x1, y1, t, k, col = '#4ac8ff') { if (k <= 0) return; const g = this.g, s = this.s; const L = Math.hypot(x1 - x0, y1 - y0); const nx = -(y1 - y0) / L, ny = (x1 - x0) / L; const kk = smooth(clamp(k * 1.6));
    g.save(); g.lineCap = 'round'; g.globalAlpha = clamp(k * 3); const pts = []; for (let i = 0; i <= 30; i++) { const u = i / 30 * kk; const w = Math.sin(u * L / (24 * s) * Math.PI - t * 12) * 12 * s; pts.push([lerp(x0, x1, u) + nx * w, lerp(y0, y1, u) + ny * w]); }
    for (const [w, c] of [[13 * s, '#111'], [7 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); } g.restore(); }
  note(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 0.9 + i / 3) % 1; this.text(i % 2 ? '♫' : '♪', x + Math.sin(t * 3 + i * 2) * 30 * s + (i - 1) * 40 * s, y - u * 150 * s, 64 * s, ['#ffd21f', '#7ed957', '#4ac8ff'][i], { alpha: k * Math.sin(u * Math.PI) }); } }
  ringDashed(x, y, r, t, k, col = '#ff3a2a') { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; for (const [w, c] of [[16 * s, '#111'], [9 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash([30 * s, 20 * s]); g.lineDashOffset = -t * 60 * s; g.beginPath(); g.ellipse(x, y, r, r * 0.8 * smooth(clamp(k * 1.5)), 0, 0, 7); g.stroke(); } g.restore(); }
  rewind(t, k, fwd = false) { if (k <= 0) return; const g = this.g, s = this.s; const x = 70 * s, y = 150 * s; g.save(); g.globalAlpha = k; g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s;
    for (const dx of [0, 50]) { g.beginPath(); if (fwd) { g.moveTo(x + (dx + 50) * s, y); g.lineTo(x + dx * s, y - 34 * s); g.lineTo(x + dx * s, y + 34 * s); } else { g.moveTo(x + dx * s, y); g.lineTo(x + (dx + 50) * s, y - 34 * s); g.lineTo(x + (dx + 50) * s, y + 34 * s); } g.closePath(); g.fill(); g.stroke(); } g.restore();
    this.text(fwd ? 'x100' : 'ПЕРЕМОТКА', x + 125 * s, y, 58 * s, '#ffffff', { align: 'left', alpha: k * (Math.sin(t * 12) > -0.3 ? 1 : 0.5) }); }
  rec(t, k) { if (k <= 0) return; const s = this.s; this.text('● ПОВТОР', this.W - 60 * s, 150 * s, 46 * s, '#ff4a3a', { align: 'right', alpha: k * (Math.sin(t * 5) > -0.2 ? 1 : 0.4) }); }
  speed(x, y, t, k, dir = -1) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = k * 0.85; g.strokeStyle = '#ffffff'; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const u = (t * 3 + i * 0.37) % 1; const yy = y + (i - 2.5) * 34 * s; const len = 90 * s * (1 - u); g.lineWidth = 7 * s; g.beginPath(); g.moveTo(x - dir * (40 + u * 140) * s, yy); g.lineTo(x - dir * (40 + u * 140) * s - dir * len, yy); g.stroke(); } g.restore(); }
  hahaha(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 2; i++) { const u = (t * 1.6 + i * 0.5) % 1; this.text('ХА', x + (i ? 70 : -60) * s + Math.sin(t * 9 + i) * 8 * s, y - u * 70 * s, (60 + i * 8) * s, '#ffd21f', { alpha: k * Math.sin(u * Math.PI), rot: i ? 0.15 : -0.15 }); } }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const F2 = 3.0;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); };
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const ev = (a, d = 0.7) => (t > a && t < a + d ? seg(t, a, a + d) : 0);
    // ---- hook title ----
    { const k = win(0.05, 2.9); if (k > 0) { this.text('ТАЙНИК', W / 2, Hh * 0.095, 104 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('ОТ БРАТА!', W / 2, Hh * 0.095 + 106 * s, 104 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17 }); } }
    if (t < 1.38) { const [x, y] = P(V(c.cx + 0.6, F2 + 0.7, -1.2)); this.speed(x, y, t, 1, -1); }
    if (t > 1.36 && t < 2.1) { const [x, y] = P(V(-1.0, F2 + 1.0, -1.2)); this.burst(x, y, 170 * s, ev(1.36, 0.7), '#ffd21f', 'БАМ!'); }
    if (t > 1.6 && t < 2.75 && c.bro.group.visible) { const [x, y] = Hd(c.bro, 0.25); this.dizzy(x, y, t, 1); }
    if (t > 2.75 && t < 3.25) { const [x, y] = Hd(c.bro, 0.5); this.bubble('PS5!', x + 40 * s, y, win(2.75, 3.25, 0.1), -1, 50); }
    { const k = win(3.3, 4.1); if (k > 0) { const [x, y] = P(V(2.58, F2 + 0.85, -2.95)); this.callout('PS5', x, y, x - 220 * s, y - 230 * s, k, { size: 64 }); this.tag('НЕ ТРОГАТЬ!', k, '#ffffff', '#e8302a', 1420, 520, 46); } }
    { const k = win(4.35, 6.45); if (k > 0) { const [x, y] = P(V(1.9, 5.25, -1.6)); this.shield(x, y - 40 * s, k, t); this.tag('ЗАЩИТА ОТ БРАТА', k, '#111', '#ffd21f', 300, 170, 58); } }
    { const k = win(5.9, 6.5, 0.15); if (k > 0 && c.bro.group.visible) { const [x, y] = Hd(c.bro, 0.3); this.callout('БРАТ', x, y, x - 120 * s, y - 200 * s, k, { size: 56, color: '#ff5a5f', textCol: '#fff' }); } }
    // ---- ramming ----
    HITS_.forEach((h, i) => { if (t > h && t < h + 0.7) { const [x, y] = P(V(-1.05, F2 + 1.1, -1.0)); this.burst(x - 30 * s, y - 40 * s, 140 * s, ev(h, 0.7), ['#ffffff', '#ffd21f', '#ff7a1a'][i], 'БАХ!'); } });
    { const k = win(8.5, 10.6); if (k > 0) { const [x0, y0] = P(V(c.cx + 0.35, F2 + 1.3, -0.5)); this.arrowDashed([[x0, y0], [x0 + 150 * s, y0]], t, k, '#ffd21f'); if (t > 10.0) { this.callout('НАЗАД!', x0 + 80 * s, y0, x0 + 120 * s, y0 - 170 * s, win(10.0, 10.6, 0.1), { size: 48, color: '#ff5a5f', textCol: '#fff' }); } } }
    // ---- brackets + beam ----
    { const [x, y] = P(V(c.BRX, c.BRY, -0.48)); this.callout('СКОБА', x, y, x + 120 * s, y - 190 * s, win(11.94, 12.6, 0.12), { size: 48 }); const [x2, y2] = P(V(c.BRX, c.BRY, -1.92)); this.callout('СКОБА', x2, y2, x2 - 60 * s, y2 - 190 * s, win(12.66, 13.3, 0.15), { size: 48 }); }
    if (t > 14.25 && t < 14.95) { const [x, y] = P(V(c.BRX, c.BRY, -1.2)); this.burst(x, y - 60 * s, 150 * s, ev(14.25, 0.7), '#ffd21f', 'БУМ!'); }
    { const k = win(15.05, 15.85); if (k > 0) { const [x, y] = P(V(c.BRX, c.BRY + 0.05, -1.2)); this.callout('БРУС', x, y, x + 160 * s, y - 220 * s, k, { size: 60 }); } }
    { const k = win(16.0, 17.05); if (k > 0) { const [x, y] = P(V(-0.85, F2 + 2.4, -1.2)); this.castle(x, y - 70 * s, k, t); this.tag('КАК В ЗАМКЕ!', k, '#111', '#ffd21f', 300, 230, 56); } }
    if (t > 16.5 && t < 17.05 && c.bro.group.visible) { const [x, y] = Hd(c.bro, 0.2); this.dizzy(x, y, t, 1); this.burst(x + 60 * s, y - 80 * s, 110 * s, ev(16.45, 0.6), '#ffffff', 'БОНК'); }
    // ---- glass / 2 AM ----
    { const k = win(17.7, 19.35); if (k > 0) { const [x, y] = P(V(-1.13, F2 + 0.95, -2.4)); this.callout('СТАКАН', x, y, x - 140 * s, y - 230 * s, k, { size: 54 }); this.ringWaves(x, y, t, k); } }
    { const k = win(19.45, 21.0); if (k > 0) { const [x, y] = P(V(1.9, F2 + 1.3, -2.9)); this.note(x, y, t, k); this.tag('GTA 6', k, '#ffffff', '#9b5de5', 300, 330, 60); } }
    { const k = win(21.0, 22.05); if (k > 0) { this.clockIcon(W * 0.5, Hh * 0.17, k, 2 + (t - 21) * 0.02); this.tag('02:00', k, '#ffd21f', '#1c2a5a', 470, 380, 60); const [x0, y0] = P(V(1.9, F2 + 1.2, -2.9)), [x1, y1] = P(V(-1.13, F2 + 0.95, -2.4)); this.arrowDashed([[x0, y0], [lerp(x0, x1, 0.5), Math.min(y0, y1) - 60 * s], [x1, y1]], t, k, '#4ac8ff'); } }
    if (t > 22.0 && t < 23.1 && c.bro.group.visible) { const [x, y] = Hd(c.bro, 0.4); this.speed(x, y + 80 * s, t, 1, c.bro.group.rotation.y > 0 ? 1 : -1); }
    { const k = win(23.05, 23.95); if (k > 0) { const [x, y] = Hd(c.mom, 0.45); this.exclaim(x, y, seg(t, 23.05, 23.4), 1.1); const [bx, by] = Hd(c.bro, 0.35); this.bubble('МАМА!!', bx - 40 * s, by, k, 1, 48); } }
    // ---- second wall ----
    { const k = win(24.3, 25.7); if (k > 0) this.tag('СТЕНА №2', k, '#111', '#ffd21f', 300, 300, 60); }
    { const k = win(25.85, 27.0); if (k > 0) { const [xa, ya] = P(V(-0.9, F2 + 1.0, -2.6)), [xb, yb] = P(V(-0.5, F2 + 1.0, -2.6)); const [xm, ym] = P(V(-0.7, F2 + 1.0, -2.0)); this.callout('ВОЗДУХ', xm, ym, xm, ym - 260 * s, k, { size: 64, color: '#4ac8ff' });
      this.arrowDashed([[xm - 150 * s, ym + 140 * s], [xa + (xb - xa) * 0.5, ya + 20 * s]], t, k, '#ffffff'); } }
    { const k = win(27.1, 28.3); if (k > 0) { const [x, y] = P(V(-0.35, F2 + 1.4, -2.7)); this.callout('СТУДИЯ', x, y, x + 260 * s, y - 280 * s, k, { size: 60, color: '#ff7a1a', textCol: '#fff' }); } }
    { const k = win(28.4, 31.45); if (k > 0) { const [x0, y0] = P(V(1.9, F2 + 1.2, -2.9)); const [x1, y1] = P(V(-0.3, F2 + 1.2, -2.4)); this.wavy(x0, y0, x1, y1, t, k, '#ff4a8a'); this.cross(x1 - 20 * s, y1, 42 * s, seg(t, 28.8, 29.2));
      if (c.bro.group.visible) { const [bx, by] = Hd(c.bro, 0.4); this.question(bx, by, seg(t, 29.0, 31.45), 0.9); } if (t > 30.2) this.tag('ТИШИНА...', win(30.2, 31.45), '#ffffff', '#3d405b', 300, 120, 56); } }
    // ---- glow under the door ----
    if (t > 32.24 && t < 32.9 && c.bro.group.visible) { const [x, y] = Hd(c.bro, 0.4); this.exclaim(x, y, seg(t, 32.24, 32.6), 1); }
    { const k = win(32.7, 34.5); if (k > 0) { const [x, y] = P(V(-1.35, F2 + 0.02, -1.2)); this.callout('СВЕТ!', x, y, x - 120 * s, y - 260 * s, k, { size: 60 }); } }
    HAMS_.forEach((h) => { if (t > h && t < h + 0.45) { const [x, y] = P(V(-0.85, F2 + 0.15, -1.2)); this.pop('ТУК!', x + 40 * s, y - 120 * s, ev(h, 0.45), 64, '#ffd21f'); } });
    { const k = win(36.36, 37.6); if (k > 0) { const [x, y] = P(V(-0.92, F2 + 0.04, -1.0)); this.callout('РЕЗИНА', x, y, x + 120 * s, y - 280 * s, k, { size: 58 }); } }
    if (t > 38.6 && t < 39.5 && c.bro.group.visible) { const [x, y] = Hd(c.bro, 0.4); this.question(x, y, seg(t, 38.6, 39.5), 0.9); }
    // ---- tree ----
    { const k = win(40.15, 41.9); if (k > 0) { const [x0, y0] = P(V(8.3, 0.5, -1.3)), [x1, y1] = P(V(8.3, 3.6, -1.3)); this.arrowDashed([[x0 + 80 * s, y0], [x1 + 80 * s, y1]], t, k, '#ffd21f'); } }
    if (t > 43.0 && t < 43.7) { const [x, y] = P(V(5.0, 4.4, -1.9)); this.burst(x, y - 30 * s, 130 * s, ev(43.0, 0.7), '#ffffff', 'ШМЯК'); }
    if (t > 43.0 && t < 43.9 && c.hero.group.visible) { const [x, y] = Hd(c.hero, 0.4); this.exclaim(x, y, seg(t, 43.0, 43.3), 0.9); }
    if (t > 44.1 && t < 45.1) { const [x, y] = P(V(7.75, 3.9, -1.9)); this.text(Math.sin(t * 22) > 0 ? 'ВЖИК!' : 'ВЖУХ!', x, y - 120 * s, 58 * s, '#ffffff', { rot: Math.sin(t * 11) * 0.15 }); }
    if (t > 45.14 && t < 45.8) { const [x, y] = P(V(7.75, 3.9, -1.9)); this.burst(x, y - 40 * s, 130 * s, ev(45.14, 0.65), '#ffd21f', 'ХРУСЬ'); }
    if (t > 45.6 && t < 46.4) { const [x, y] = P(V(6.3, 1.0, -1.5)); this.burst(x, y - 80 * s, 150 * s, ev(45.6, 0.8), '#ffffff', 'БУХ!'); }
    { const k = win(45.9, 47.25); if (k > 0) { const [x0, y0] = P(V(5.05, 4.1, -1.9)), [x1, y1] = P(V(7.85, 4.1, -1.9)); const g = this.g; g.save(); g.lineCap = 'round'; for (const [w, cl] of [[14 * s, '#111'], [7 * s, '#ffffff']]) { g.strokeStyle = cl; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(lerp(x0, x1, smooth(clamp(k * 1.5))), y1); g.moveTo(x0, y0 - 24 * s); g.lineTo(x0, y0 + 24 * s); g.moveTo(x1, y1 - 24 * s); g.lineTo(x1, y1 + 24 * s); g.stroke(); } g.restore();
      this.tag('НЕ ДОТЯНЕШЬСЯ!', k, '#111', '#ffd21f', 300, 140, 56); } }
    // ---- mom ----
    if (t > 48.0 && t < 48.6 && c.mom.group.visible) { const [x, y] = Hd(c.mom, 0.4); this.exclaim(x, y, seg(t, 48.0, 48.3), 1); }
    { const k = win(49.0, 49.95); if (k > 0) { const [x, y] = P(V(c.BRX, c.BRY, -1.2)); this.callout('ВОРОТА ЗАМКА', x, y, x + 140 * s, y - 260 * s, k, { size: 54 }); } }
    if (t > 50.3 && t < 50.85) { const [x, y] = P(V(-1.1, F2 + 1.75, -1.7)); this.pop('ЧИК!', x - 80 * s, y - 40 * s, ev(50.3, 0.5), 56, '#ffffff'); const [x2, y2] = P(V(-1.1, F2 + 0.3, -1.7)); this.pop('ЧИК!', x2 - 60 * s, y2, ev(50.5, 0.35), 56, '#ffffff'); }
    { const k = win(50.85, 51.95); if (k > 0) this.tag('ДВЕРИ НЕТ!', k, '#ffffff', '#e8302a', 300, 230, 60); }
    // ---- bookcase ----
    if (t > 52.1 && t < 53.25) { const [x, y] = P(V(-2.0, F2 + 1.2, -1.2)); this.speed(x - 160 * s, y, t, 1, 1); }
    if (t > 53.25 && t < 53.9) { const [x, y] = P(V(-1.3, F2 + 2.2, -1.2)); this.burst(x, y - 40 * s, 140 * s, ev(53.25, 0.65), '#ffd21f', 'ЩЁЛК'); }
    { const k = win(53.6, 54.75); if (k > 0) { const [x, y] = P(V(-1.3, F2 + 1.6, -1.2)); this.callout('КНИЖНЫЙ ШКАФ', x, y, x - 40 * s, y - 330 * s, k, { size: 52 }); } }
    { const k = win(55.95, 57.9); if (k > 0) { c.fake.updateMatrixWorld(true); const v = c.fake.localToWorld(V(-0.15, 0.22, 0)); const [x, y] = P(v); this.ringDashed(x, y, 90 * s, t, k, '#ff3a2a'); if (t > 57.0) this.callout('ФАЛЬШИВАЯ КНИГА', x, y + 60 * s, x + 30 * s, y + 330 * s, win(57.0, 57.9, 0.15), { size: 48 }); } }
    if (t > 56.6 && t < 57.2) { const [x, y] = P(V(-1.5, F2 + 1.9, -1.2)); this.pop('КЛИК!', x, y, ev(56.6, 0.6), 72, '#ffd21f'); }
    { const k = win(58.7, 60.05); if (k > 0) { this.tag('КОМНАТЫ НЕТ', k, '#ffffff', '#9b5de5', 300, 220, 62); const [x, y] = P(V(2.0, 4.4, 0.1)); this.question(x, y, seg(t, 58.8, 60.0), 1.4); if (c.mom.group.visible && t > 59.5) { const [mx, my] = Hd(c.mom, 0.4); this.question(mx, my, seg(t, 59.5, 60.05), 0.7); } } }
    // ---- dead gamepad ----
    { const k = win(62.85, 64.9); if (k > 0) { this.battery(W * 0.5, Hh * 0.2, k, 0, t, '0%'); if (c.hero.group.visible && t > 63.4) { const [x, y] = Hd(c.hero, 0.45); this.question(x - 40 * s, y, seg(t, 63.4, 64.9), 0.8); this.exclaim(x + 50 * s, y, seg(t, 63.5, 64.9), 0.7); } } }
    // ---- flashback ----
    { const k = win(64.92, 65.6, 0.08); this.rewind(t, k); } { const k = win(65.55, 69.55, 0.1); this.rec(t, k); }
    { const k = win(66.4, 67.25); if (k > 0) { const [x, y] = P(V(-1.0, F2 + 1.0, -1.2)); this.callout('ПРОКРАЛСЯ', x, y, x + 20 * s, y - 330 * s, k, { size: 56, color: '#ff5a5f', textCol: '#fff' }); } }
    { const k = win(67.28, 68.4); if (k > 0) { const [x, y] = P(V(-1.0, F2 + 1.0, -1.2)); this.ringDashed(x, y, 120 * s, t, k, '#ffd21f'); this.tag('ПОКА ДВЕРИ НЕ БЫЛО', k, '#111', '#ffd21f', 300, 70, 52); } }
    { const k = win(68.45, 69.5, 0.1); if (k > 0) { this.rewind(t, 0); this.clockIcon(W * 0.27, Hh * 0.17, k, 9 + (t - 68.45) * 14); this.battery(W * 0.7, Hh * 0.17, k, clamp(1 - (t - 68.45) / 0.95), t); this.tag('ВЕСЬ ДЕНЬ ▶▶', k, '#ffffff', '#e8302a', 560, 330, 52); } }
    // ---- reveal ----
    { const k = win(69.98, 71.5); if (k > 0 && c.bro.group.visible) { const [x, y] = Hd(c.bro, -0.05); this.ringDashed(x, y, 150 * s, t, k, '#ff3a2a'); this.text('ХИ-ХИ', x + 170 * s, y - 120 * s + Math.sin(t * 9) * 8 * s, 60 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2), rot: 0.1 }); } }
    if (t > 72.2 && t < 72.9 && c.bro.group.visible) { const [x, y] = Hd(c.bro, 0.4); this.bubble('ПРИВЕТ!', x + 40 * s, y, win(72.2, 72.9, 0.1), -1, 48); }
    { const k = t > T_WALL_ ? clamp((t - T_WALL_) / 0.05) * (1 - seg(t, 74.0, 74.3)) : 0; if (k > 0) this.stamp('ЗАМУРОВАН!', k, '#e8302a', 0.25, 110, -0.1); }
    if (t > 72.6 && t < 74.3 && c.hero.group.visible) { const [x, y] = Hd(c.hero, 0.35); this.sweat(x, y, t * 2, 1); }
    { const k = win(74.3, 76.45, 0.01); if (k > 0) { const [x, y] = P(V(2.2, 4.6, 0.1)); this.hahaha(x, y, t, k); if (t > 75.6) this.text('ПОДПИШИСЬ!', W / 2, Hh * 0.13, 92 * s, '#ffd21f', { scale: easeOutBack(seg(t, 75.6, 75.9), 2), stroke: 0.17 }); } }
    this.subtitles(t); this.end();
  }
}
const HITS_ = [7.7, 8.6, 9.6], HAMS_ = [35.3, 35.7, 36.1], T_WALL_ = 72.62;
