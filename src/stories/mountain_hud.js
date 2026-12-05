// Overlay for «Бункер в горе»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"],[0.32, "вы"],[0.66, "выкопаете"],[1.06, "пещеру"],[1.4, "в"],[1.5, "горе,"],[1.74, "чтобы"],[1.86, "спастись"],[2.24, "от"],[2.42, "ядерного"],[2.84, "взрыва,"],[3.26, "у"],[3.32, "вас"],[3.46, "будет"],[3.74, "бункер."],[4.26, "Но"],[4.42, "одна"],[4.62, "бомба"],[4.94, "разнесёт"],[5.3, "вашу"],[5.54, "маленькую"],[5.9, "пещеру"],[6.26, "в"],[6.42, "щепки."],[6.86, "Поэтому"],[7.08, "вы"],[7.32, "продолжаете"],[7.76, "копать"],[8.12, "дальше,"],[8.5, "пока"],[8.66, "над"],[8.82, "головой"],[9.12, "не"],[9.28, "окажется"],[9.64, "500"],[10.1, "метров"],[10.5, "твёрдого"],[10.96, "грунта."],[11.44, "Но"],[11.64, "взрывная"],[12.04, "волна"],[12.26, "пронесётся"],[12.68, "по"],[12.84, "туннелю,"],[13.28, "словно"],[13.56, "скоростной"],[14.04, "поезд."],[14.44, "Поэтому"],[14.68, "вы"],[14.88, "добавляете"],[15.32, "стальную"],[15.76, "дверь"],[16.04, "толщиной"],[16.46, "больше"],[16.72, "метра"],[17.08, "и"],[17.22, "весом"],[17.68, "в"],[17.84, "20"],[18.16, "тонн."],[18.54, "Это"],[18.8, "защитная"],[19.36, "дверь."],[19.66, "Но"],[19.82, "даже"],[20.04, "такая"],[20.28, "прочная"],[20.7, "преграда"],[21.08, "пострадает"],[21.62, "из-за"],[21.96, "мощи"],[22.28, "взрывной"],[22.74, "волны."],[23.2, "Поэтому"],[23.48, "вы"],[23.66, "копаете"],[24.1, "наклонный"],[24.68, "туннель"],[25.04, "и"],[25.22, "уже"],[25.38, "там"],[25.52, "устанавливаете"],[26.08, "дверь."],[26.46, "Но"],[26.66, "взрыв"],[27.1, "сотрясает"],[27.68, "всю"],[27.84, "гору."],[28.1, "И"],[28.3, "ваши"],[28.46, "внутренние"],[28.92, "здания"],[29.24, "трясутся,"],[29.94, "словно"],[30.2, "от"],[30.38, "сильного"],[30.68, "землетрясения."],[31.58, "Тогда"],[31.7, "под"],[31.9, "каждое"],[32.18, "здание"],[32.48, "вы"],[32.64, "добавляете"],[33.06, "фундамент"],[33.7, "на"],[33.86, "пружинах."],[34.38, "Теперь"],[34.58, "они"],[34.76, "гасят"],[35.08, "всю"],[35.3, "энергию"],[35.66, "взрыва."],[36.14, "Но"],[36.3, "в"],[36.56, "вашем"],[36.74, "бункере"],[37.1, "нет"],[37.26, "воды"],[37.54, "и"],[37.78, "энергии."],[38.2, "Поэтому"],[38.46, "вы"],[38.62, "создаёте"],[39.18, "огромный"],[39.76, "резервуар"],[40.22, "с"],[40.4, "водой"],[40.68, "и"],[40.86, "топливом,"],[41.42, "которым"],[41.54, "питаете"],[42.02, "электрогенераторы."],[43.2, "Осталось"],[43.52, "добавить"],[43.88, "лишь"],[44.1, "аквариум"],[44.54, "с"],[44.7, "рыбами,"],[45.34, "огромный"],[45.52, "огород"],[45.84, "и"],[45.98, "футбольное"],[46.46, "поле,"],[46.8, "где"],[46.86, "вы"],[47.02, "отдыхаете"],[47.42, "с"],[47.56, "друзьями."],[48.12, "Поздравляю,"],[48.66, "ваш"],[48.72, "бункер"],[49.02, "готов!"]];
const KEY = new Set(['выкопаете', 'пещеру', 'горе,', 'ядерного', 'взрыва,', 'бункер.', 'бомба', 'разнесёт', 'щепки.', 'копать', 'дальше,', '500', 'метров', 'грунта.', 'взрывная', 'волна', 'туннелю,', 'скоростной', 'поезд.',
  'стальную', 'дверь', 'метра', '20', 'тонн.', 'защитная', 'дверь.', 'пострадает', 'мощи', 'волны.', 'наклонный', 'туннель', 'взрыв', 'сотрясает', 'гору.', 'здания', 'трясутся,', 'землетрясения.', 'фундамент', 'пружинах.', 'гасят', 'энергию',
  'нет', 'воды', 'энергии.', 'огромный', 'резервуар', 'водой', 'топливом,', 'электрогенераторы.', 'аквариум', 'рыбами,', 'огород', 'футбольное', 'поле,', 'друзьями.', 'Поздравляю,', 'бункер', 'готов!']);

export class MountainHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 50.3, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,!]+$/, '');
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
  trefoil(x, y, r, k, rot = 0) { if (k <= 0) return; const g = this.g; const sc = easeOutBack(clamp(k * 3), 2.2); g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(rot);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(r * 0.06, r * 0.08, r, 0, 7); g.fill(); g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = r * 0.1; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#111';
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 3; g.beginPath(); g.moveTo(Math.cos(a - 0.52) * r * 0.27, Math.sin(a - 0.52) * r * 0.27); g.arc(0, 0, r * 0.82, a - 0.52, a + 0.52); g.arc(0, 0, r * 0.27, a + 0.52, a - 0.52, true); g.closePath(); g.fill(); }
    g.beginPath(); g.arc(0, 0, r * 0.17, 0, 7); g.fill(); g.restore(); }
  // vertical ruler between two screen y's with a label
  ruler(x, y0, y1, k, label, align = 'right') { if (k <= 0) return; const g = this.g, s = this.s; const yy = lerp(y0, y1, smooth(clamp(k * 1.5))); g.save(); g.lineCap = 'round'; for (const [w, c] of [[14 * s, '#111'], [7 * s, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, yy); g.moveTo(x - 22 * s, y0); g.lineTo(x + 22 * s, y0); g.moveTo(x - 22 * s, yy); g.lineTo(x + 22 * s, yy); g.stroke(); } g.restore();
    if (k > 0.5) this.text(label, x + (align === 'right' ? -30 : 30) * s, (y0 + yy) / 2, 84 * s, '#ffd21f', { align, scale: easeOutBack(seg(k, 0.5, 0.8), 2) }); }
  hruler(x0, x1, y, k, label) { if (k <= 0) return; const g = this.g, s = this.s; const xx = lerp(x0, x1, smooth(clamp(k * 1.5))); g.save(); g.lineCap = 'round'; for (const [w, c] of [[14 * s, '#111'], [7 * s, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y); g.lineTo(xx, y); g.moveTo(x0, y - 22 * s); g.lineTo(x0, y + 22 * s); g.moveTo(xx, y - 22 * s); g.lineTo(xx, y + 22 * s); g.stroke(); } g.restore();
    if (k > 0.5) this.text(label, (x0 + xx) / 2, y - 60 * s, 72 * s, '#ffd21f', { scale: easeOutBack(seg(k, 0.5, 0.8), 2) }); }
  weight(x, y, k, label) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.rotate(-0.08);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.moveTo(-120 + 8, 110 + 10); g.lineTo(120 + 8, 110 + 10); g.lineTo(90 + 8, -60 + 10); g.lineTo(-90 + 8, -60 + 10); g.closePath(); g.fill();
    g.lineWidth = 10; g.strokeStyle = '#111'; g.fillStyle = '#3a3e46'; g.beginPath(); g.arc(0, -78, 42, Math.PI, 0); g.lineTo(26, -60); g.arc(0, -78, 22, 0, Math.PI, true); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#4a4e56'; g.beginPath(); g.moveTo(-120, 110); g.lineTo(120, 110); g.lineTo(90, -60); g.lineTo(-90, -60); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ffd21f'; g.font = '800 76px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 0, 30); g.restore(); }
  // seismograph panel: lines = [[label, amp, color]]
  seismo(x, y, k, t, lines) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const W = 520, H = 120 * lines.length + 40; g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-W / 2 + 8, -H / 2 + 10, W, H, 30); g.fill(); g.fillStyle = '#fffdf4'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.roundRect(-W / 2, -H / 2, W, H, 30); g.fill(); g.stroke();
    lines.forEach(([lab, amp, col], i) => { const cy = -H / 2 + 40 + 60 + i * 120 - 20; g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-W / 2 + 150, cy); g.lineTo(W / 2 - 24, cy); g.stroke();
      g.fillStyle = '#111'; g.font = '800 30px Mont'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(lab, -W / 2 + 22, cy);
      g.strokeStyle = col; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); for (let j = 0; j <= 60; j++) { const xx = -W / 2 + 150 + j * (W - 180) / 60; const v = (hash(j + Math.floor(t * 30)) - 0.5) * 2 * amp * 44 * (0.4 + 0.6 * Math.abs(Math.sin(j * 0.7 + t * 6))); j ? g.lineTo(xx, cy + v) : g.moveTo(xx, cy + v); } g.stroke(); });
    g.restore(); }
  icon(kind, x, y, k, crossed = false) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(7, 9, 86, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 86, 0, 7); g.fill(); g.stroke(); g.lineWidth = 7;
    if (kind === 'drop') { g.fillStyle = '#4ab8ff'; g.beginPath(); g.moveTo(0, -56); g.bezierCurveTo(30, -10, 44, 10, 44, 24); g.arc(0, 24, 44, 0, Math.PI); g.bezierCurveTo(-44, 10, -30, -10, 0, -56); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(-16, 22, 8, 14, -0.4, 0, 7); g.fill(); }
    else { g.fillStyle = '#ffd21f'; g.beginPath(); g.moveTo(12, -62); g.lineTo(-34, 8); g.lineTo(-2, 8); g.lineTo(-14, 62); g.lineTo(36, -12); g.lineTo(4, -12); g.closePath(); g.fill(); g.stroke(); }
    g.restore(); if (crossed) this.cross(x, y, seg(k, 0.25, 0.6), 60); }
  bolt(x, y, r, k, rot = 0) { if (k <= 0) return; const g = this.g; const sc = easeOutBack(clamp(k * 3), 2.5) * r / 60; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc); g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 7; g.beginPath(); g.moveTo(12, -62); g.lineTo(-34, 8); g.lineTo(-2, 8); g.lineTo(-14, 62); g.lineTo(36, -12); g.lineTo(4, -12); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  speedLines(x, y, w, h, t, k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const u = (t * 3 + hash(i)) % 1; const yy = y + (hash(i * 3) - 0.5) * h; const xa = x - u * w, L = (80 + hash(i * 5) * 160) * s; g.globalAlpha = k * Math.sin(u * Math.PI); for (const [lw, c] of [[11 * s, '#111'], [5 * s, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(xa, yy); g.lineTo(xa - L, yy); g.stroke(); } } g.restore(); }
  zigzag(x0, y0, x1, y1, k, col = '#111') { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; const n = 7; const pts = []; for (let i = 0; i <= n; i++) { const u = i / n; pts.push([lerp(x0, x1, u) + (i % 2 ? 1 : -1) * 18 * s * (i > 0 && i < n ? 1 : 0), lerp(y0, y1, u)]); } const m = Math.max(1, Math.round(n * smooth(k)));
    for (const [w, c] of [[10 * s, '#ffffff'], [5 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.slice(0, m + 1).forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); } g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * 0.75; return P(v); };
    // ---- hook ----
    if (t < 2.45) { const out = 1 - seg(t, 2.3, 2.45); this.title('БУНКЕР', this.H * 0.095, seg(t, 0.0, 0.3) * out, 104, '#ffffff'); this.title('В ГОРЕ', this.H * 0.095 + 112 * s, seg(t, 0.12, 0.45) * out, 112, '#ffd21f');
      const pulse = 0.5 + 0.5 * Math.sin(t * 12); this.trefoil(this.W * 0.86, this.H * 0.27, 62 * s, seg(t, 0.3, 0.6) * out, t * 0.6); this.g.save(); this.g.globalAlpha = 0.16 * pulse * out; this.g.fillStyle = '#ff2a1a'; this.g.fillRect(0, 0, this.W, this.H); this.g.restore(); }
    if (t > 0.05 && t < 0.66) { const [x, y] = Hd(c.hero, 0.35); this.text('А-А-А!', x + 40 * s, y - 70 * s, 70 * s, '#ffffff', { scale: easeOutBack(seg(t, 0.05, 0.2), 2.5), rot: -0.1 + Math.sin(t * 30) * 0.03 }); }
    if (t > 0.7 && t < 1.5) { for (let i = 0; i < 3; i++) { const t0 = 0.72 + i * 0.25; if (t > t0 && t < t0 + 0.3) this.burst(this.W * (0.62 + (i % 2) * 0.12), this.H * (0.4 + i * 0.05), 90 * s, seg(t, t0, t0 + 0.3), '#ffffff', 'ТУК!'); } }
    if (t > 1.7 && t < 2.42) { const [x, y] = P(V(-39.6, 1.9, -1.2)); this.callout('ПЕЩЕРА', x, y, x + 60 * s, y - 380 * s, seg(t, 1.7, 2.0), { size: 60 }); }
    if (t > 2.45 && t < 3.4) { const [x, y] = P(V(-250, 60, -260)); this.trefoil(clamp(x, 120 * s, this.W - 120 * s), clamp(y, 200 * s, this.H * 0.4), 56 * s, seg(t, 2.45, 2.75), t); }
    if (t > T(3.46) && t < 4.25) { const [x, y] = P(V(-40.0, 3.6, -0.6)); this.callout('БУНКЕР!', x, y, x + 40 * s, y - 420 * s, seg(t, 3.46, 3.75), { size: 66, color: '#7ed957' }); const [hx, hy] = Hd(c.hero, 0.3); this.star(hx - 100 * s, hy, 26 * s * seg(t, 3.6, 3.8), '#ffd21f'); }
    if (t > 4.3 && t < 4.95) { const [x, y] = Hd(c.hero, 0.35); this.exclaim(x, y - 20 * s, seg(t, 4.3, 4.55), 0.9); }
    if (t > 4.94 && t < 5.6) this.burst(this.W * 0.5, this.H * 0.3, 270 * s, seg(t, 4.97, 5.6), '#ffd21f', 'БА-БАХ!');
    if (t > 6.0 && t < 6.86) this.stamp('В ЩЕПКИ!', seg(t, 6.0, 7.5), '#e8302a', 0.15, 120);
    if (t > 6.3 && t < 6.86) { const [x, y] = Hd(c.hero, 0.45); this.text('КХЕ...', x + 150 * s, y + 20 * s, 56 * s, '#ffffff', { scale: easeOutBack(seg(t, 6.3, 6.45), 2), rot: -0.1 }); }
    // ---- dig deeper ----
    if (t > 7.2 && t < 9.3) { this.tag('КОПАЕМ ГЛУБЖЕ', seg(t, 7.3, 7.6), '#111', '#ffd21f', 250); const [x, y] = P(V(c.P[0] + 0.6, 1.3, -2.5)); this.arrowDashed([[x - 300 * s, y - 120 * s], [x + 40 * s, y - 120 * s]], t * 1.5, seg(t, 7.3, 7.5), '#ffd21f'); }
    if (t > 9.6 && t < 11.45) { const [x, y0] = P(V(-8, 2.6, 0)), [, y1] = P(V(-8, c.yM(-8), 0)); this.ruler(x + 0 * s, y0, y1, seg(t, 9.64, 10.2), '500 М', 'left'); }
    if (t > 10.5 && t < 11.45) { const [x, y] = P(V(-8, 1.6, -2.5)); this.callout('ТВЁРДАЯ СКАЛА', x + 0, y - 140 * s, x - 200 * s, y - 520 * s, seg(t, 10.5, 10.8), { size: 52, color: '#ffffff' }); }
    // ---- wave 1 ----
    if (t > 11.7 && t < 12.3) this.burst(this.W * 0.42, this.H * 0.28, 230 * s, seg(t, 11.68, 12.3), '#ffd21f', 'БУМ!');
    if (t > 12.1 && t < T(13.45)) { const xf = c.trainFront(c.TRAINS[0], ts); const [x, y] = P(V(xf, 1.4, -1)); this.speedLines(x - 60 * s, y, 600 * s, 260 * s, t, seg(t, 12.1, 12.3)); this.text('ВЖУХ!', x - 160 * s, y - 220 * s, 92 * s, '#ffffff', { scale: easeOutBack(seg(t, 12.15, 12.35), 2.5), rot: -0.1 }); }
    if (t > 12.3 && t < 13.45) { const xf = c.trainFront(c.TRAINS[0], ts); const [x, y] = P(V(xf - 1, 2.4, -1)); this.callout('УДАРНАЯ ВОЛНА', x, y, x - 120 * s, y - 420 * s, seg(t, 12.3, 12.6), { size: 54, color: '#ff8a3a', textCol: '#ffffff' }); }
    if (t > 13.28 && t < 14.4) this.tag('КАК СКОРОСТНОЙ ПОЕЗД', seg(t, 13.3, 13.55), '#ffffff', '#e8302a', 250);
    if (t > 13.45 && t < 13.95) { const [x, y] = Hd(c.hero, 0.2); this.burst(x, y + 60 * s, 160 * s, seg(t, 13.45, 13.95), '#ffffff', 'ШМЯК!'); }
    if (t > 13.95 && t < 14.4) { const [x, y] = Hd(c.hero, 0.35); this.dizzy(x, y, t, 1); }
    // ---- door ----
    if (t > T(15.32) && t < 16.0) { const [x, y] = P(V(-20, 1.6, -0.2)); this.callout('СТАЛЬ', x, y, x - 120 * s, y - 460 * s, seg(t, 15.4, 15.7), { size: 66 }); }
    if (t > 16.0 && t < 17.1) { const [x0, y0] = P(V(-20.5, 2.8, -0.1)), [x1] = P(V(-19.5, 2.8, -0.1)); this.hruler(x0, x1, y0 - 40 * s, seg(t, 16.04, 16.5), '> 1 М'); }
    if (t > 16.9 && t < 17.6) { const [x, y] = Hd(c.hero, 0.35); this.text('ТУК-ТУК', x + 40 * s, y - 40 * s, 64 * s, '#ffffff', { scale: easeOutBack(seg(t, 16.95, 17.1), 2.5), rot: -0.08 }); }
    if (t > 17.6 && t < 18.75) this.weight(this.W * 0.72, this.H * 0.2, seg(t, 17.84, 18.1), '20 Т');
    if (t > 18.8 && t < 19.75) this.stamp('ЗАЩИТНАЯ ДВЕРЬ', seg(t, 18.8, 20), '#2fa84a', 0.17, 84, -0.08);
    // ---- wave 2 hits the door ----
    if (t > 20.0 && t < 20.6) this.burst(this.W * 0.42, this.H * 0.28, 230 * s, seg(t, 20.02, 20.6), '#ffd21f', 'БУМ!');
    if (t > 20.3 && t < T(21.08)) { const xf = c.trainFront(c.TRAINS[1], ts); const [x, y] = P(V(xf, 1.4, -1)); this.speedLines(x - 60 * s, y, 600 * s, 260 * s, t, seg(t, 20.3, 20.45)); this.text('ВЖУХ!', x - 160 * s, y - 220 * s, 92 * s, '#ffffff', { scale: easeOutBack(seg(t, 20.35, 20.55), 2.5), rot: -0.1 }); }
    if (t > 21.08 && t < 21.7) { const [x, y] = P(V(-20.6, 1.4, -0.2)); this.burst(x, y, 210 * s, seg(t, 21.08, 21.7), '#ffffff', 'БДЫЩ!'); }
    if (t > 21.3 && t < 23.2) { const [x0, y0] = P(V(-20.4, 2.4, 0)), [x1, y1] = P(V(-20.0, 0.4, 0)); this.zigzag(x0, y0, x1, y1, seg(t, 21.3, 21.6), '#111'); const [xa, ya] = P(V(-19.6, 2.2, 0)), [xb, yb] = P(V(-19.8, 0.9, 0)); this.zigzag(xa, ya, xb, yb, seg(t, 21.45, 21.75), '#111');
      this.tag('ПОВРЕЖДЕНА', seg(t, 21.62, 21.9), '#ffffff', '#e8302a', 250); const [x, y] = Hd(c.hero, 0.3); this.dizzy(x, y, t, seg(t, 21.5, 21.8)); }
    // ---- through tunnel + incline ----
    if (t > 23.4 && t < 24.2) { const [x0, y0] = P(V(-44, 1.3, -1)), [x1] = P(V(44, 1.3, -1)); this.arrowDashed([[x0, y0], [lerp(x0, x1, smooth(seg(t, 23.4, 24.0))), y0]], t * 1.5, seg(t, 23.4, 23.6) * (1 - seg(t, 24.05, 24.2)), '#ffffff'); this.text('НАСКВОЗЬ', this.W * 0.5, y0 + 90 * s, 64 * s, '#ffffff', { scale: easeOutBack(seg(t, 23.5, 23.7), 2) * (1 - seg(t, 24.05, 24.2)) }); }
    if (t > 24.1 && t < 25.3) { const [x, y] = P(V(-9, 3.8, -1)); this.callout('НАКЛОННЫЙ ТУННЕЛЬ', x, y, x - 40 * s, y + 360 * s, seg(t, 24.15, 24.45) * (1 - seg(t, 25.15, 25.3)), { size: 50 }); }
    if (t > 25.55 && t < 26.4) { const [x, y] = P(V(-3.9, 7.0, -0.2)); this.callout('ДВЕРЬ — ТУТ', x, y, x - 160 * s, y - 400 * s, seg(t, 25.55, 25.85), { size: 56, color: '#7ed957' }); }
    // ---- big blast: wave passes by ----
    if (t > 26.66 && t < 27.3) this.burst(this.W * 0.5, this.H * 0.22, 260 * s, seg(t, 26.68, 27.3), '#ffd21f', 'БА-БАХ!');
    if (t > 27.2 && t < 28.2) { const xf = c.trainFront(c.TRAINS[2], ts); const [x, y] = P(V(xf, 1.3, -1)); this.speedLines(x - 30 * s, y, 400 * s, 120 * s, t, 1); const [dx, dy] = P(V(-3.9, 7.5, 0)); this.callout('МИМО ДВЕРИ!', dx, dy, dx - 80 * s, dy - 380 * s, seg(t, 27.3, 27.6), { size: 54, color: '#7ed957' }); }
    // ---- quake ----
    if (t > 28.4 && t < 31.5) { const k = seg(t, 28.4, 28.7) * (1 - seg(t, 31.3, 31.5)); this.seismo(this.W * 0.5, this.H * 0.15, k, t, [['ЗДАНИЯ', 1.0, '#e8302a']]); }
    if (t > 28.92 && t < 30.6) { const [x, y] = Hd(c.hero, 0.25); this.sweat(x, y, (t * 0.9) % 1, 1); this.text('А-А-А!', x - 170 * s, y - 20 * s, 64 * s, '#ffffff', { scale: easeOutBack(seg(t, 29.0, 29.2), 2), rot: 0.1 + Math.sin(t * 30) * 0.05 }); }
    if (t > 30.38 && t < 31.5) this.tag('ЗЕМЛЕТРЯСЕНИЕ', seg(t, 30.4, 30.7), '#ffffff', '#e8302a', 1340);
    // ---- springs ----
    if (t > 32.0 && t < 34.3) { const B = c.blds[0]; const [x, y] = P(V(B.x - 1.8, 6.7, -0.3)); this.callout('ПРУЖИНЫ', x, y, x + 60 * s, y + 380 * s, seg(t, 33.0, 33.3) * (1 - seg(t, 34.1, 34.3)), { size: 62 }); for (let i = 0; i < 3; i++) { const [px, py] = P(V(c.blds[i].x, 6.4, -0.3)); this.ringWaves(px, py, t, seg(t, 31.95 + i * 0.28, 32.2 + i * 0.28) * (1 - seg(t, 32.9, 33.1))); } }
    if (t > 34.6 && t < 36.1) { const k = seg(t, 34.6, 34.9) * (1 - seg(t, 35.9, 36.1)); this.seismo(this.W * 0.5, this.H * 0.15, k, t, [['ГОРА', 1.0, '#e8302a'], ['ЗДАНИЯ', 0.06, '#2fa84a']]); if (t > 35.3) this.check(this.W * 0.5 + 300 * s, this.H * 0.15 + 50 * s, seg(t, 35.3, 35.6), 50); }
    if (t > 35.3 && t < 36.1) { const [x, y] = Hd(c.hero, 0.3); this.text('ЧАЙ НЕ ПРОЛИЛ', clamp(x, 300 * s, this.W - 300 * s), y - 50 * s, 54 * s, '#ffffff', { scale: easeOutBack(seg(t, 35.35, 35.55), 2.2), rot: -0.06 }); }
    // ---- no water, no power ----
    if (t > 37.2 && t < 38.45) { const k1 = seg(t, 37.26, 37.5), k2 = seg(t, 37.78, 38.0); const o = 1 - seg(t, 38.25, 38.45); this.icon('drop', this.W * 0.3, this.H * 0.2, k1 * o, true); this.icon('bolt', this.W * 0.7, this.H * 0.2, k2 * o, true); }
    if (t > 36.6 && t < 38.45) { const [x, y] = Hd(c.hero, 0.3); this.question(x + 50 * s, y - 20 * s, seg(t, 36.7, 38.4), 0.9); }
    // ---- reservoirs ----
    if (t > 39.2 && t < 41.3) { const [x, y] = P(V(-16.5, -6.0, -1)); if (t < 40.86) this.callout('ВОДА', x, y, x - 30 * s, y - 520 * s, seg(t, 40.4, 40.65), { size: 60, color: '#4ab8ff', textCol: '#ffffff' }); const [x2, y2] = P(V(-1.5, -6.0, -1)); if (t > 40.86) this.callout('ТОПЛИВО', x2, y2, x2 + 40 * s, y2 - 380 * s, seg(t, 40.86, 41.1), { size: 60, color: '#ffa02a' });
      if (t < 40.3) this.tag('ОГРОМНЫЙ РЕЗЕРВУАР', seg(t, 39.2, 39.5), '#111', '#ffd21f', 250); }
    if (t > 41.4 && t < 43.2) { const g0 = c.gens[0]; const [x, y] = P(g0.localToWorld(V(0.6, 0.6, 0.5))); if (t > T(42.02)) { for (let i = 0; i < 4; i++) { const a = t * 2 + i * 1.57; this.bolt(x + Math.cos(a) * 200 * s + 100 * s, y - 220 * s + Math.sin(a) * 60 * s, 36 * s, seg(t, 42.05 + i * 0.06, 42.3 + i * 0.06), Math.sin(t * 5 + i) * 0.3); } this.tag('ЭНЕРГИЯ ЕСТЬ!', seg(t, 42.1, 42.35), '#111', '#ffd21f', 250); }
      else this.callout('ГЕНЕРАТОРЫ', x, y, x - 60 * s, y - 420 * s, seg(t, 41.55, 41.8), { size: 56 }); }
    // ---- extras ----
    if (t > 43.4 && t < 48.1) { this.g.save(); this.g.translate(40 * s, this.H * 0.06); this.g.scale(1.25, 1.25); this.checklist(['АКВАРИУМ', 'ОГОРОД', 'ФУТБОЛ'], [44.1, 45.52, 46.46], t, 0, 0, 300); this.g.restore(); }
    if (t > 44.7 && t < 45.2) { const [x, y] = Hd(c.hero, 0.3); this.text('БУЛЬ!', x + 120 * s, y - 20 * s, 64 * s, '#4ab8ff', { scale: easeOutBack(seg(t, 44.75, 44.95), 2.5), rot: -0.1 }); }
    if (t > 44.55 && t < 45.1) this.tag('РЫБА НА УЖИН', seg(t, 44.6, 44.85), '#ffffff', '#2a8ad8', 560);
    if (t > 47.42 && t < 48.15) this.text('ГОЛ!', this.W * 0.5, this.H * 0.3, 190 * s, '#ffd21f', { scale: easeOutBack(seg(t, 47.42, 47.62), 2.5), rot: -0.08 + Math.sin(t * 8) * 0.03 });
    // ---- final ----
    if (t > 48.5) this.stamp('БУНКЕР ГОТОВ!', seg(t, 49.0, 52), '#2fa84a', 0.14, 112, -0.1);
    this.subtitles(t);
    this.end();
  }
}
function T(x) { return x; }
