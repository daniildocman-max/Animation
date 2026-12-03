// Overlay for «Убежище Холодильник»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.32, "вы"], [0.52, "залезете"], [0.88, "в"], [1.02, "холодильник,"], [1.58, "это"], [1.74, "не"], [2.0, "спасёт"], [2.36, "вас"], [2.56, "от"], [2.68, "ядерного"], [3.1, "взрыва."],
  [3.58, "Но,"], [3.8, "постойте,"], [4.46, "если"], [4.72, "покрасить"], [5.14, "его"], [5.28, "в"], [5.42, "белый"], [5.66, "цвет,"], [6.24, "большая"], [6.38, "часть"], [6.62, "ядерной"], [7.0, "вспышки"], [7.5, "просто"], [7.82, "отразится"], [8.3, "от"], [8.54, "стенок"], [8.86, "холодильника."],
  [9.6, "Но"], [9.86, "теперь"], [10.16, "появилась"], [10.52, "другая"], [10.82, "проблема."], [11.26, "Ядерная"], [11.64, "волна"], [11.92, "движется"], [12.26, "со"], [12.44, "скоростью"], [13.02, "250"], [13.4, "километров"], [14.24, "в"], [14.48, "час,"],
  [14.86, "и"], [15.06, "ваше"], [15.24, "убежище"], [15.66, "просто"], [15.98, "улетает"], [16.38, "как"], [16.64, "лист"], [16.88, "на"], [17.0, "ветру."], [17.38, "Поэтому"], [17.6, "вы"], [17.82, "закапываете"], [18.32, "его"], [18.52, "в"], [18.7, "землю."],
  [19.04, "Теперь"], [19.34, "взрывная"], [19.72, "волна"], [19.96, "проходит"], [20.28, "над"], [20.48, "вами."], [20.88, "Однако"], [21.1, "вскоре"], [21.38, "начинаются"], [21.84, "ядерные"], [22.32, "осадки,"], [22.88, "которые"], [23.06, "облучают"], [23.62, "вас."],
  [23.86, "Поэтому"], [24.16, "вы"], [24.36, "засыпаете"], [24.82, "холодильник"], [25.32, "большим"], [25.66, "слоем"], [25.86, "земли,"], [26.44, "который"], [26.6, "снижает"], [27.1, "уровень"], [27.4, "радиации"], [27.96, "в"], [28.14, "тысячу"], [28.52, "раз."],
  [28.68, "Но"], [29.02, "под"], [29.18, "землёй"], [29.46, "вы"], [29.62, "начинаете"], [30.16, "задыхаться."], [30.88, "Поэтому"], [31.06, "установите"], [31.7, "вентиляционную"], [32.32, "трубу"], [32.62, "с"], [32.86, "изогнутым"], [33.36, "концом."],
  [33.96, "Тогда"], [34.2, "радиационная"], [34.76, "пыль"], [35.02, "не"], [35.22, "сможет"], [35.46, "попасть"], [35.78, "к"], [35.9, "вам"], [36.02, "внутрь."], [36.56, "Остаётся"], [36.86, "подождать"], [37.26, "пару"], [37.4, "недель,"], [37.88, "пока"], [37.96, "уровень"], [38.24, "радиации"], [38.66, "не"], [38.88, "снизится,"],
  [39.52, "и"], [39.56, "вас"], [39.68, "не"], [39.86, "эвакуируют."], [40.62, "Благо,"], [40.84, "вы"], [40.92, "успели"], [41.18, "прихватить"], [41.66, "с"], [41.7, "собой"], [41.96, "запас"], [42.38, "еды,"], [43.1, "радио,"], [43.36, "фонарик,"], [43.64, "газету"], [44.04, "и"], [44.26, "ведро..."],
  [44.7, "Оно"], [44.88, "вам"], [45.04, "точно"], [45.34, "пригодится."], [46.1, "Так"], [46.3, "вы"], [46.54, "и"], [46.68, "выдержали"], [47.02, "ядерный"], [47.42, "удар."]];
const KEY = new Set(['холодильник,', 'ядерного', 'взрыва.', 'постойте,', 'покрасить', 'белый', 'цвет,', 'вспышки', 'отразится', 'проблема.', 'волна', '250', 'километров', 'улетает', 'лист', 'закапываете', 'землю.', 'взрывная', 'над', 'осадки,', 'облучают',
  'засыпаете', 'слоем', 'земли,', 'тысячу', 'задыхаться.', 'вентиляционную', 'трубу', 'изогнутым', 'пыль', 'внутрь.', 'недель,', 'снизится,', 'эвакуируют.', 'еды,', 'радио,', 'фонарик,', 'газету', 'ведро...', 'пригодится.', 'выдержали', 'удар.']);

export class FridgeHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS.map(([t, w]) => [t, w]), keys: KEY, group: new Set(), end: 48.3, subY: 0.79 }); }
  subtitles(t) { // strip trailing punctuation for display, keep key lookup on the raw word
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,]+$/, '').replace(/\.\.\.$/, '');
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
  checklist(items, ts, t, x, y, w = 330) { const s = this.s; items.forEach((it, i) => { if (t < ts[i]) return; const k = seg(t, ts[i], ts[i] + 0.3); const yy = y + i * 78 * s; const sc = easeOutBack(clamp(k * 2), 2); const g = this.g; g.save(); g.translate(x, yy); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(4 * s, 6 * s, w * s, 64 * s, 18 * s); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(0, 0, w * s, 64 * s, 18 * s); g.fill(); g.stroke();
    g.fillStyle = '#7ed957'; g.beginPath(); g.arc(34 * s, 32 * s, 20 * s, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(24 * s, 32 * s); g.lineTo(32 * s, 41 * s); g.lineTo(46 * s, 22 * s); g.stroke();
    g.fillStyle = '#111'; g.font = `800 ${36 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(it, 68 * s, 34 * s); g.restore(); }); }
  cross(x, y, k, r = 50) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineCap = 'round'; for (const [w, c] of [[30, '#111'], [18, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  check(x, y, k, r = 60) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(6, 8, r, 0, 7); g.fill(); g.fillStyle = '#7ed957'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.lineCap = 'round'; g.lineWidth = 16; g.beginPath(); g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.5, -r * 0.35); g.stroke(); g.restore(); }
  // radiation trefoil
  trefoil(x, y, r, k, rot = 0) { if (k <= 0) return; const g = this.g; const sc = easeOutBack(clamp(k * 3), 2.2); g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(rot);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(r * 0.06, r * 0.08, r, 0, 7); g.fill(); g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = r * 0.1; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#111';
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 3; g.beginPath(); g.moveTo(Math.cos(a - 0.52) * r * 0.27, Math.sin(a - 0.52) * r * 0.27); g.arc(0, 0, r * 0.82, a - 0.52, a + 0.52); g.arc(0, 0, r * 0.27, a + 0.52, a - 0.52, true); g.closePath(); g.fill(); }
    g.beginPath(); g.arc(0, 0, r * 0.17, 0, 7); g.fill(); g.restore(); }
  // gauge: v 0..1 (needle), label, colour zones green → red
  gauge(x, y, k, v, label, sub = null) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-140 + 7, -120 + 9, 280, 200, 34); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.roundRect(-140, -120, 280, 200, 34); g.fill(); g.stroke();
    const zones = [['#7ed957', 0, 0.4], ['#ffd21f', 0.4, 0.7], ['#ff4a3a', 0.7, 1]]; for (const [c, a0, a1] of zones) { g.strokeStyle = c; g.lineWidth = 26; g.beginPath(); g.arc(0, 30, 96, Math.PI + a0 * Math.PI, Math.PI + a1 * Math.PI); g.stroke(); }
    g.strokeStyle = '#111'; g.lineWidth = 4; g.beginPath(); g.arc(0, 30, 110, Math.PI, 0); g.stroke(); for (let i = 0; i <= 10; i++) { const a = Math.PI + i / 10 * Math.PI; g.beginPath(); g.moveTo(Math.cos(a) * 110, 30 + Math.sin(a) * 110); g.lineTo(Math.cos(a) * 122, 30 + Math.sin(a) * 122); g.stroke(); }
    const a = Math.PI + clamp(v) * Math.PI; g.lineCap = 'round'; g.strokeStyle = '#111'; g.lineWidth = 12; g.beginPath(); g.moveTo(0, 30); g.lineTo(Math.cos(a) * 90, 30 + Math.sin(a) * 90); g.stroke(); g.strokeStyle = '#e8302a'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(0, 30, 16, 0, 7); g.fill();
    g.fillStyle = '#111'; g.font = '800 30px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 0, 62); g.restore();
    if (sub) this.text(sub, x, y + 132 * s * sc, 56 * s, '#ffd21f', { scale: sc }); }
  bar(x, y, k, v, label, col) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-190 + 6, -40 + 8, 380, 80, 40); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-190, -40, 380, 80, 40); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.roundRect(-176, -26, Math.max(28, 352 * clamp(v)), 52, 26); g.fill(); g.restore(); this.text(label, x, y - 78 * s * sc, 50 * s, '#ffffff', { scale: sc }); }
  calendar(x, y, k, day) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-110 + 7, -120 + 9, 220, 240, 26); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.roundRect(-110, -120, 220, 240, 26); g.fill(); g.stroke();
    g.fillStyle = '#e8302a'; g.beginPath(); g.roundRect(-110, -120, 220, 70, [26, 26, 0, 0]); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = '800 40px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ДЕНЬ', 0, -84);
    for (const xx of [-55, 55]) { g.fillStyle = '#111'; g.beginPath(); g.roundRect(xx - 8, -140, 16, 40, 8); g.fill(); }
    const fl = (day % 1); g.fillStyle = '#111'; g.font = '800 110px Mont'; g.fillText(String(Math.floor(day)), 0, 32 - fl * 10); g.restore(); }
  zzz(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 0.7 + i / 3) % 1; this.text('Z', x + (u * 60 + i * 10) * s, y - u * 120 * s, (36 + i * 10) * s, '#ffffff', { alpha: k * Math.sin(u * Math.PI), rot: -0.2 }); } }
  note(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 0.8 + i / 3) % 1; this.text(i % 2 ? '♫' : '♪', x + Math.sin(t * 3 + i * 2) * 30 * s + i * 30 * s, y - u * 140 * s, 60 * s, ['#ffd21f', '#7ed957', '#4ac8ff'][i], { alpha: k * Math.sin(u * Math.PI) }); } }
  rewind(t, k) { if (k <= 0) return; const g = this.g, s = this.s; const x = 90 * s, y = 150 * s; g.save(); g.globalAlpha = k;
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; for (const dx of [0, 50]) { g.beginPath(); g.moveTo(x + dx * s, y); g.lineTo(x + (dx + 50) * s, y - 34 * s); g.lineTo(x + (dx + 50) * s, y + 34 * s); g.closePath(); g.fill(); g.stroke(); } g.restore();
    this.text('ПЕРЕМОТКА', x + 125 * s, y, 58 * s, '#ffffff', { align: 'left', alpha: k * (Math.sin(t * 12) > -0.3 ? 1 : 0.5) });
    this.text('REC ●', this.W - 70 * s, y, 44 * s, '#ff4a3a', { align: 'right', alpha: k * 0.0 }); }
  ruler(x, y0, y1, k, label) { if (k <= 0) return; const g = this.g, s = this.s; const yy = lerp(y0, y1, smooth(clamp(k * 1.5))); g.save(); g.lineCap = 'round'; for (const [w, c] of [[14 * s, '#111'], [7 * s, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, yy); g.moveTo(x - 22 * s, y0); g.lineTo(x + 22 * s, y0); g.moveTo(x - 22 * s, yy); g.lineTo(x + 22 * s, yy); g.stroke(); } g.restore();
    if (k > 0.5) this.text(label, x - 30 * s, (y0 + yy) / 2, 58 * s, '#ffd21f', { align: 'right', scale: easeOutBack(seg(k, 0.5, 0.8), 2) }); }
  wavy(x0, y0, x1, y1, t, k, col = '#9aff3a', stopAt = 1) { if (k <= 0) return; const g = this.g, s = this.s; const L = Math.hypot(x1 - x0, y1 - y0); const nx = -(y1 - y0) / L, ny = (x1 - x0) / L; const kk = Math.min(smooth(clamp(k * 1.6)), stopAt);
    g.save(); g.lineCap = 'round'; g.globalAlpha = clamp(k * 3); const pts = []; for (let i = 0; i <= 40; i++) { const u = i / 40 * kk; const w = Math.sin(u * L / (28 * s) * Math.PI - t * 14) * 12 * s; pts.push([lerp(x0, x1, u) + nx * w, lerp(y0, y1, u) + ny * w]); }
    for (const [w, c] of [[13 * s, '#111'], [7 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); }
    if (stopAt >= 1 && kk > 0.98) { const a = Math.atan2(y1 - y0, x1 - x0); g.translate(x1, y1); g.rotate(a); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.moveTo(16 * s, 0); g.lineTo(-16 * s, -16 * s); g.lineTo(-16 * s, 16 * s); g.closePath(); g.fill(); g.stroke(); }
    g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); }; const ts = c.ts; // Hd: world-up (works for the lying hero)
    const FL = (x, y, z) => { c.fridge.updateMatrixWorld(true); return P(c.fridge.localToWorld(V(x, y, z))); };
    // ---- hook ----
    if (t < 2.62) { const out = 1 - seg(t, 2.5, 2.62); this.title('ХОЛОДИЛЬНИК', this.H * 0.095, seg(t, 0.0, 0.3) * out, 92, '#ffffff'); this.title('ПРОТИВ ЯДЕРКИ?!', this.H * 0.095 + 100 * s, seg(t, 0.12, 0.45) * out, 96, '#ffd21f');
      const pulse = 0.5 + 0.5 * Math.sin(t * 14); this.trefoil(this.W * 0.86, this.H * 0.27, 62 * s, seg(t, 0.3, 0.6) * out, t * 0.6); this.g.save(); this.g.globalAlpha = 0.18 * pulse * out; this.g.fillStyle = '#ff2a1a'; this.g.fillRect(0, 0, this.W, this.H); this.g.restore(); }
    if (t > 1.1 && t < 1.55) { const [x, y] = FL(0.2, 1.3, 0.5); this.burst(x + 120 * s, y, 110 * s, seg(t, 1.1, 1.55), '#ffffff', 'БАМ!'); }
    if (t > 1.75 && t < 2.62) { const [x, y] = P(V(c.C.x + 12, 50, c.C.z)); this.exclaim(x, y - 40 * s, seg(t, 1.75, 2.1), 0.8); }
    if (t > 2.68 && t < 3.3) { const [x, y] = P(V(c.C.x, 10, c.C.z)); this.burst(this.W * 0.5, this.H * 0.3, 260 * s, seg(t, 2.72, 3.3), '#ffd21f', 'БА-БАХ!'); }
    if (t > 3.3 && t < 3.62) this.stamp('НЕ СПАСЁТ!', seg(t, 3.3, 3.62 + 1), '#e8302a', 0.14, 112);
    if (t > 3.15 && t < 3.6) { const [x, y] = Hd(c.hero, 0.3); this.text('КХЕ...', x + 150 * s, y + 30 * s, 56 * s, '#ffffff', { scale: easeOutBack(seg(t, 3.25, 3.4), 2), rot: -0.1 }); }
    // ---- rewind ----
    if (t > T(3.8) && t < 4.5) this.rewind(t, smooth(seg(t, 3.8, 3.9)) * (1 - seg(t, 4.4, 4.5)));
    if (t > 3.62 && t < 4.3) { const [x, y] = [this.W * 0.5, this.H * 0.17]; this.text('СТОП!', x, y, 120 * s, '#ffd21f', { scale: easeOutBack(seg(t, 3.62, 3.78), 2.5), rot: -0.06 }); }
    // ---- paint ----
    if (t > 4.75 && t < 6.0) { const [x, y] = P(V(1.4, 0.3, 0.75)); this.callout('БЕЛАЯ КРАСКА', x, y, x + 20 * s, y - 520 * s, seg(t, 4.75, 5.05), { size: 54 }); }
    if (t > 5.42 && t < 6.05) { const [x, y] = FL(0, 2.25, 0.5); this.tag('ВСЁ БЕЛОЕ', seg(t, 5.5, 5.75), '#111', '#ffffff', 250); }
    // ---- flash 2 & reflection ----
    if (t > 7.05 && t < 9.4) { const k = seg(t, 7.05, 7.4) * (1 - seg(t, 9.2, 9.4)); const [cx, cy] = P(V(c.C.x + 4, 22, c.C.z)); const [fx, fy] = FL(0.0, 1.4, 0.5);
      for (let i = 0; i < 3; i++) { const oy = (i - 1) * 140 * s; const hit = [fx - 10 * s, fy + oy * 0.6]; const k1 = seg(t, 7.1 + i * 0.08, 7.7 + i * 0.08); this.arrowDashed([[cx, cy + oy * 0.3], [lerp(cx, hit[0], smooth(k1)), lerp(cy + oy * 0.3, hit[1], smooth(k1))]], t * 1.5, k * clamp(k1 * 4), '#ffd21f');
        if (t > T(7.82)) { const k2 = seg(t, 7.82 + i * 0.08, 8.3 + i * 0.08); const out = [hit[0] - 330 * s, hit[1] - 380 * s + i * 120 * s]; this.arrowDashed([hit, [lerp(hit[0], out[0], smooth(k2)), lerp(hit[1], out[1], smooth(k2))]], t * 1.5, k * clamp(k2 * 4), '#ffffff'); } }
      if (t > 7.9) this.callout('ОТРАЖАЕТ!', fx, fy - 120 * s, fx - 80 * s, fy - 520 * s, seg(t, 7.9, 8.25) * (1 - seg(t, 9.2, 9.4)), { size: 64, color: '#7ed957' }); }
    // ---- peek / problem ----
    if (t > 9.65 && t < 10.5) { const [x, y] = Hd(c.hero, 0.3); this.star(x - 90 * s, y, 26 * s * seg(t, 9.65, 9.8), '#ffd21f'); this.text('ЦЕЛ!', x + 130 * s, y - 30 * s, 64 * s, '#7ed957', { scale: easeOutBack(seg(t, 9.7, 9.9), 2.5), rot: -0.1 }); }
    if (t > 10.5 && t < 11.3) { const [x, y] = Hd(c.hero, 0.35); this.question(x + 40 * s, y - 20 * s, seg(t, 10.5, 11.3), 0.9); }
    if (t > 10.82 && t < 11.3) this.tag('НОВАЯ ПРОБЛЕМА', seg(t, 10.82, 11.05), '#ffffff', '#e8302a', 250);
    // ---- the shock wave ----
    if (t > 11.6 && t < 15.6) { const D = c.C.distanceTo(V(0, 0, -0.45)); const R = lerp(25, D, Math.pow(seg(t, 10.8, 15.9), 1.6)); const dir = Math.atan2(-0.45 - c.C.z, 0 - c.C.x); const [x, y] = P(V(c.C.x + Math.cos(dir) * R, 7, c.C.z + Math.sin(dir) * R));
      this.callout('УДАРНАЯ ВОЛНА', x, y, x + 40 * s, y - 360 * s, seg(t, 11.6, 11.95) * (1 - seg(t, 15.4, 15.6)), { size: 56, color: '#ff8a3a', textCol: '#ffffff' }); }
    if (t > 12.9 && t < 15.9) { const k = seg(t, 12.9, 13.2) * (1 - seg(t, 15.75, 15.9)); const v = clamp(lerp(0, 0.9, smooth(seg(t, 13.02, 13.7))) + Math.sin(t * 30) * 0.015); this.gauge(this.W * 0.74, this.H * 0.2, k, v, 'КМ/Ч', '250 КМ/Ч'); }
    if (t > 15.95 && t < 17.38) { const fp = c.flightPos(ts); const [x, y] = P(fp.clone().add(V(0, 1.2, 0))); this.text('А-А-А-А!', x - 40 * s, y - 210 * s, 72 * s, '#ffffff', { scale: easeOutBack(seg(t, 15.95, 16.15), 2), rot: -0.1 + Math.sin(t * 25) * 0.03 }); }
    if (t > 16.64 && t < 17.38) { const [x, y] = P(c.leaf.position); this.callout('КАК ЛИСТ', x, y, x + 20 * s, y + 280 * s, seg(t, 16.64, 16.9), { size: 56, color: '#7ed957' }); }
    // ---- bury ----
    if (t > 17.5 && t < 18.2) { const [x0, y0] = P(V(0, 0.4, -0.5)), [x1, y1] = P(V(0, -1.45, -0.5)); this.arrowDashed([[x0, y0], [x0, lerp(y0, y1, smooth(seg(t, 17.5, 17.9)))]], t * 1.5, seg(t, 17.5, 17.7), '#ffd21f'); }
    if (t > 17.9 && t < 19.1) { const [x, y] = P(V(0.3, -1.0, -0.5)); this.callout('В ЗЕМЛЮ', x, y, x + 60 * s, y - 560 * s, seg(t, 17.9, 18.2), { size: 58 }); }
    // ---- wave over ----
    if (t > 19.3 && t < 20.7) { const [x0, y0] = P(V(-3.5, 1.4, -0.5)), [x1] = P(V(3.5, 1.4, -0.5)); this.windArrows(x0, y0, x1, t, smooth(seg(t, 19.3, 19.5)) * (1 - seg(t, 20.5, 20.7))); }
    if (t > 19.96 && t < 20.85) { const [x, y] = P(V(0, -0.9, -0.5)); this.callout('НАД ВАМИ', x, y, x + 60 * s, y - 640 * s, seg(t, 19.96, 20.25), { size: 58, color: '#7ed957' }); }
    // ---- fallout ----
    if (t > 21.7 && t < 23.0) { this.title('ОСАДКИ', this.H * 0.14, seg(t, 21.8, 22.2) * (1 - seg(t, 22.85, 23.0)), 110, '#c8ff5a'); for (let i = 0; i < 3; i++) this.trefoil(this.W * (0.18 + i * 0.32), this.H * (0.24 + (i % 2) * 0.04), 40 * s, seg(t, 21.9 + i * 0.1, 22.2 + i * 0.1) * (1 - seg(t, 22.85, 23.0)), t + i); }
    if (t > 23.06 && t < 24.4) { const k = seg(t, 23.06, 23.3); const [hx, hy] = Hd(c.hero, -0.3); for (let i = 0; i < 3; i++) { const [sx, sy] = P(V(-0.9 + i * 0.9, 0.05, -0.5)); this.wavy(sx, sy - 10 * s, hx + (i - 1) * 40 * s, hy, t + i * 0.3, k); }
      this.gauge(this.W * 0.76, this.H * 0.12, seg(t, 23.1, 23.4), 0.95 + Math.sin(t * 40) * 0.03, 'РАДИАЦИЯ'); }
    // ---- earth layer ----
    if (t > 24.4 && t < 28.65) { this.gauge(this.W * 0.76, this.H * 0.12, 1, t < T(28.14) ? 0.95 + Math.sin(t * 40) * 0.03 : lerp(0.95, 0.12, smooth(seg(t, 28.14, 28.5))), 'РАДИАЦИЯ'); }
    if (t > 25.4 && t < 28.65) { const [x, y0] = P(V(-3.15, 0, -0.1)), [, y1] = P(V(-3.15, c.moundH, -0.1)); this.ruler(x, y0, y1, seg(t, 25.4, 25.9), '~1 М'); }
    if (t > 26.6 && t < 28.65) { const k = seg(t, 26.6, 26.85); for (let i = 0; i < 3; i++) { const [sx, sy] = P(V(-0.9 + i * 0.9, c.moundH + 0.05, -0.5)), [ex, ey] = P(V(-0.9 + i * 0.9, -0.45, -0.5)); this.wavy(sx, sy, ex, ey, t + i * 0.3, k, '#9aff3a', 0.45); const mx = lerp(sx, ex, 0.47), my = lerp(sy, ey, 0.47); this.cross(mx, my, seg(t, 26.9 + i * 0.1, 27.2 + i * 0.1), 26); } }
    if (t > 28.14 && t < 28.7) { this.text('÷1000', this.W * 0.5, this.H * 0.21, 150 * s, '#7ed957', { scale: easeOutBack(seg(t, 28.14, 28.3), 2.5), rot: -0.08 }); }
    // ---- suffocating ----
    if (t > 29.0 && t < 33.8) { const v = t < 32.4 ? lerp(0.75, 0.06, smooth(seg(t, 29.2, 30.6))) : lerp(0.06, 0.95, smooth(seg(t, 32.5, 33.4))); this.bar(this.W * 0.5, this.H * 0.13, seg(t, 29.0, 29.3) * (1 - seg(t, 33.6, 33.8)), v, 'КИСЛОРОД', v < 0.3 ? '#ff4a3a' : v < 0.6 ? '#ffd21f' : '#4ac8ff'); }
    if (t > 29.7 && t < 30.95) { const [x, y] = Hd(c.hero, 0.1); this.sweat(x, y, (t * 0.9) % 1, 1); this.text('КХ-КХ!', x - 170 * s, y + 10 * s, 58 * s, '#ffffff', { scale: easeOutBack(seg(t, 29.8, 30.0), 2), rot: 0.1 }); }
    // ---- vent pipe ----
    if (t > 31.7 && t < 33.0) { const [x, y] = P(V(0.3, 0.6, -0.4)); this.callout('ВЕНТИЛЯЦИЯ', x, y, x - 200 * s, y - 300 * s, seg(t, 31.7, 32.0) * (1 - seg(t, 32.85, 33.0)), { size: 56 }); }
    if (t > 32.9 && t < 33.95) { const [x, y] = P(V(0.6, 1.95, -0.4)); this.callout('ИЗГИБ', x, y, x + 200 * s, y + 60 * s, seg(t, 32.9, 33.15), { size: 64 }); }
    if (t > 33.0 && t < 33.95) { const pts = [V(0.85, 1.2, -0.4), V(0.7, 1.5, -0.4), V(0.7, 1.75, -0.4), V(0.5, 1.92, -0.4), V(0.3, 1.75, -0.4), V(0.3, -0.45, -0.4), V(0.45, -1.0, -0.4)].map((v) => P(v)); const k = seg(t, 33.0, 33.6); const n = Math.max(2, Math.ceil(pts.length * smooth(k))); this.arrowDashed(pts.slice(0, n), t * 1.5, k, '#9ad8ff'); }
    if (t > 34.2 && t < 36.4) { const k = seg(t, 34.2, 34.5) * (1 - seg(t, 36.2, 36.4)); const [x, y] = P(V(0.7, 1.45, -0.4)); this.cross(x, y + 40 * s, seg(t, 35.02, 35.3) * (1 - seg(t, 36.2, 36.4)), 36);
      const [dx, dy] = P(V(0.45, 2.4, -0.4)); this.callout('ПЫЛЬ', dx, dy, dx - 260 * s, dy - 120 * s, k, { size: 56, color: '#c8ff5a' });
      { const cx = 0.5, cy = 1.72, R = 0.3; const pts = []; for (let i = 0; i <= 10; i++) { const a = 1.9 - i / 10 * 1.9; pts.push(P(V(cx + Math.cos(a) * R, cy + Math.sin(a) * R, -0.3))); } pts.push(P(V(cx + R + 0.02, cy - 0.5, -0.3))); const kk = seg(t, 34.5, 35.2); const n = Math.max(2, Math.ceil(pts.length * smooth(kk))); this.arrowDashed(pts.slice(0, n), t * 1.5, kk * (1 - seg(t, 36.2, 36.4)), '#c8ff5a'); }
      if (t > 35.46) this.callout('НЕ ПОПАДЁТ!', x, y + 60 * s, x - 150 * s, y + 380 * s, seg(t, 35.46, 35.75) * (1 - seg(t, 36.2, 36.4)), { size: 56, color: '#7ed957' }); }
    // ---- waiting ----
    if (t > 36.9 && t < 39.55) { const k = seg(t, 36.9, 37.2) * (1 - seg(t, 39.35, 39.55)); const day = 1 + 13 * smooth(seg(t, 37.3, 38.9)); this.calendar(this.W * 0.2, this.H * 0.13, k, day); this.gauge(this.W * 0.74, this.H * 0.12, k, lerp(0.12 + 0.6, 0.06, smooth(seg(t, 37.4, 38.95))) + Math.sin(t * 20) * 0.01, 'РАДИАЦИЯ'); }
    if (t > 38.9 && t < 39.55) this.text('НОРМА', this.W * 0.74, this.H * 0.12 + 150 * s, 60 * s, '#7ed957', { scale: easeOutBack(seg(t, 38.9, 39.1), 2) });
    if (t > 37.0 && t < 39.55) { const [x, y] = Hd(c.hero, 0.1); this.zzz(x + 30 * s, y, t, seg(t, 37.0, 37.3)); }
    if (t > 39.6 && t < 40.5) { const [x, y] = Hd(c.res, 0.35); this.text('ТУК-ТУК!', x + 30 * s, y - 40 * s, 72 * s, '#ffd21f', { scale: easeOutBack(seg(t, 39.6, 39.8), 2.5), rot: -0.08 + Math.sin(t * 30) * 0.02 }); }
    // ---- supplies ----
    if (t > 40.75 && t < 45.35) { this.g.save(); this.g.translate(40 * s, this.H * 0.06); this.g.scale(1.25, 1.25); this.checklist(['ЕДА', 'РАДИО', 'ФОНАРИК', 'ГАЗЕТА', 'ВЕДРО'], [41.96, 43.1, 43.36, 43.64, 44.26], t, 0, 0, 300); this.g.restore(); }
    if (t > 43.15 && t < 44.6) { const [x, y] = P(c.radio.getWorldPosition(V(0, 0, 0)).add(V(0, 0.25, 0))); this.note(x, y, t, seg(t, 43.15, 43.4)); }
    if (t > 44.3 && t < 44.75) { const [x, y] = P(c.bucket.getWorldPosition(V(0, 0, 0)).add(V(0, 0.35, 0))); this.exclaim(x, y, seg(t, 44.3, 44.5), 0.8); }
    if (t > 44.8 && t < 45.35) { const [x, y] = Hd(c.hero, 0.1); this.text('ХЕ-ХЕ', clamp(x, 170 * s, this.W - 170 * s), y - 40 * s, 70 * s, '#ffffff', { scale: easeOutBack(seg(t, 44.85, 45.0), 2.5), rot: -0.1 }); }
    if (t > 45.0 && t < 45.4) this.tag('ВЕДРО = ТУАЛЕТ', seg(t, 45.0, 45.2), '#111', '#ffd21f', this.H / s * 0.62, 150);
    if (t > 45.4 && t < 46.1) { const k = seg(t, 45.4, 45.6); const bp = c.bucket.getWorldPosition(V(0, 0, 0)); this.tag('ДЕНЬ 9', k, '#ffffff', '#e8302a', 250);
      this.stink(bp.clone().add(V(0, 0.28, 0)), cam, t, k, 0.6); this.flies(bp.clone().add(V(0, 0.4, 0)), cam, t, k, 4, 0.18);
      const [x, y] = Hd(c.hero, 0.0); this.text('ФУ-У!', Math.min(x, this.W - 160 * s), y - 60 * s, 80 * s, '#c8ff5a', { scale: easeOutBack(seg(t, 45.5, 45.7), 2.5), rot: 0.08 }); }
    // ---- final ----
    if (t > 46.3) { this.stamp('ВЫЖИЛ!', seg(t, 46.6, 50), '#2fa84a', 0.15, 140); }
    if (t > 46.3) { const bp = c.finalBucket.getWorldPosition(V(0, 0, 0)); const k = seg(t, 46.4, 46.8); this.stink(bp.clone().add(V(0, 0.3, 0)), cam, t, k, 0.45); this.flies(bp.clone().add(V(0, 0.35, 0)), cam, t, k, 5, 0.22); }
    if (t > 48.55) { const [x, y] = Hd(c.res, 0.45); this.text('НЕТ, СПАСИБО!', Math.min(x, this.W - 330 * s), y - 30 * s, 64 * s, '#ffffff', { scale: easeOutBack(seg(t, 48.55, 48.75), 2.5), rot: -0.06 }); }
    if (t > 46.15 && t < 46.9) { const [x, y] = Hd(c.res, 0.35); this.exclaim(x, y, seg(t, 46.15, 46.4), 0.8); }
    if (t > 47.0 && t < 47.6) { const [x, y] = Hd(c.hero, 0.3); for (let i = 0; i < 4; i++) { const a = t * 3 + i * 1.57; const kk = 0.6 + 0.4 * Math.sin(t * 9 + i); this.star(x + Math.cos(a) * 120 * s, y + Math.sin(a) * 40 * s, 20 * s * kk * seg(t, 47.0, 47.3), '#ffd21f'); } }
    this.subtitles(t);
    this.end();
  }
  // stink: wavy greenish lines rising from a world point
  stink(wp, cam, t, k, h = 0.5) { if (k <= 0) return; const g = this.g, s = this.s; const [x, y] = this.proj(wp, cam); const [, y2] = this.proj(wp.clone().add(new THREE.Vector3(0, h, 0)), cam); const L = Math.max(80 * s, y - y2);
    g.save(); g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const u0 = (t * 0.8 + i / 3) % 1; const xs = x + (i - 1) * 34 * s; g.globalAlpha = k * Math.sin(u0 * Math.PI);
      for (const [w, c] of [[11 * s, 'rgba(40,50,20,0.6)'], [6 * s, '#b8d84a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let j = 0; j <= 20; j++) { const v = j / 20; const yy = y - u0 * L * 0.4 - v * L; const xx = xs + Math.sin(v * 9 - t * 6 + i) * 12 * s; j ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); } } g.restore(); }
  // flies buzzing around a world point
  flies(wp, cam, t, k, n = 4, r = 0.2) { if (k <= 0) return; const g = this.g, s = this.s; const [cx, cy] = this.proj(wp, cam); const [rx] = this.proj(wp.clone().add(new THREE.Vector3(r, 0, 0)), cam); const R = Math.max(40 * s, Math.abs(rx - cx));
    for (let i = 0; i < n; i++) { const a = t * (5 + i) + i * 2.1; const x = cx + Math.cos(a) * R * (0.7 + 0.3 * Math.sin(t * 3 + i)), y = cy + Math.sin(a * 1.3) * R * 0.6 - Math.abs(Math.sin(t * 2 + i)) * R * 0.4; const fl = Math.sin(t * 90 + i) > 0 ? 1 : 0.6;
      g.save(); g.globalAlpha = k; g.translate(x, y); g.fillStyle = 'rgba(220,235,255,0.85)'; g.strokeStyle = '#111'; g.lineWidth = 2 * s; for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 7 * s, -7 * s, 7 * s, 4.5 * s * fl, sx * 0.6, 0, 7); g.fill(); g.stroke(); }
      g.fillStyle = '#1a1a1a'; g.beginPath(); g.ellipse(0, 0, 7 * s, 5.5 * s, 0, 0, 7); g.fill(); g.restore(); } }
  windArrows(x0, y0, x1, t, k, n = 4) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.lineCap = 'round'; for (let i = 0; i < n; i++) { const u = (t * 1.6 + i / n) % 1; const y = y0 + (i - n / 2) * 70 * s + Math.sin(t * 3 + i) * 10 * s; const xa = lerp(x0, x1, u), xb = xa + 170 * s; g.globalAlpha = k * Math.sin(u * Math.PI);
      for (const [w, c] of [[14 * s, '#111'], [8 * s, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(xa, y); g.bezierCurveTo(xa + 60 * s, y - 20 * s, xa + 110 * s, y + 20 * s, xb, y); g.arc(xb, y - 22 * s, 22 * s, Math.PI / 2, -Math.PI * 0.9, true); g.stroke(); } } g.restore(); }
}
function T(x) { return x; }
