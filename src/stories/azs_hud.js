// Overlay for «АЗС в огороде»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.38, "копая"], [0.66, "картошку"], [1.06, "в"], [1.16, "огороде,"], [1.56, "вы"], [1.6, "наткнётесь"], [2.04, "на"], [2.22, "нефть"], [2.62, "вы"], [2.76, "разбогатеете!"], [3.62, "Но"], [3.78, "если"], [4.1, "власти"], [4.34, "узнают,"], [4.8, "вы"], [4.94, "лишитесь"], [5.32, "участка"], [5.98, "Поэтому"], [6.2, "вы"], [6.42, "маскируете"], [6.9, "скважину"], [7.3, "теплицей"], [7.82, "и"], [7.98, "качаете"], [8.44, "нефть"], [8.78, "ручным"], [9.2, "насосом"], [9.82, "Это"], [10.04, "маскировка"], [10.78, "Но"], [10.94, "сырую"], [11.28, "нефть"], [11.56, "никто"], [11.8, "не"], [11.98, "купит"], [12.48, "Поэтому"], [12.66, "в"], [12.8, "подвале"], [13.1, "вы"], [13.3, "собираете"], [13.68, "перегонный"], [14.24, "аппарат,"], [14.66, "который"], [14.8, "делает"], [15.2, "бензин"], [15.8, "Но"], [15.94, "из"], [16.04, "него"], [16.28, "появляется"], [16.68, "много"], [16.94, "чёрного"], [17.34, "дыма"], [17.66, "и"], [17.84, "вони"], [18.24, "Поэтому"], [18.5, "вы"], [18.7, "проводите"], [19.04, "трубку"], [19.36, "под"], [19.52, "мангал"], [19.88, "и"], [20.04, "круглосуточно"], [20.72, "жарите"], [21.24, "шашлыки"], [21.84, "Но"], [22.06, "за"], [22.26, "вашим"], [22.5, "дешёвым"], [22.88, "бензином"], [23.34, "выстраиваются"], [23.92, "целые"], [24.4, "очереди"], [24.8, "из"], [25.0, "машин,"], [25.32, "и"], [25.5, "соседи"], [25.8, "начинают"], [26.16, "что-то"], [26.46, "подозревать"], [26.96, "Поэтому"], [27.28, "вы"], [27.5, "тянете"], [27.78, "шланг"], [28.14, "в"], [28.26, "лес"], [28.38, "и"], [28.58, "прячете"], [28.92, "пистолет"], [29.34, "в"], [29.52, "дупле"], [29.76, "дерева"], [30.32, "И"], [30.44, "поздравляю,"], [30.94, "вы"], [31.08, "построили"], [31.5, "скрытую"], [32.02, "домашнюю"], [32.62, "АЗС!"]];
const KEY = new Set(['картошку', 'огороде,', 'нефть', 'разбогатеете!', 'власти', 'узнают,', 'лишитесь', 'участка', 'маскируете', 'скважину', 'теплицей', 'качаете', 'насосом', 'маскировка', 'сырую', 'купит', 'подвале', 'перегонный', 'аппарат,', 'бензин', 'чёрного', 'дыма', 'вони', 'трубку', 'мангал', 'круглосуточно', 'шашлыки', 'дешёвым', 'бензином', 'очереди', 'машин,', 'соседи', 'подозревать', 'шланг', 'лес', 'прячете', 'пистолет', 'дупле', 'дерева', 'поздравляю,', 'скрытую', 'домашнюю', 'АЗС!']);

export class AzsHUD extends HUDBase {
  constructor(renderer, W, H, blocky = false) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 35.5, subY: 0.785 }); if (blocky) this.enableBlocky(); }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  tag(str, k, col = '#ffffff', bg = '#e8302a', y = 300) {
    if (k <= 0 || this.blocky) return; // стиль 4: плашек без предмета нет — только подписи предметов (callout)
    const g = this.g, s = this.s, S = 52 * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const x = 44 * s; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x + w / 2, y * s); g.rotate(-0.05); g.scale(sc, sc); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  checklist(items, ts, t, x, y) { const s = this.s; items.forEach((it, i) => { if (t < ts[i]) return; const k = seg(t, ts[i], ts[i] + 0.3); const yy = y + i * 78 * s; const sc = easeOutBack(clamp(k * 2), 2); const g = this.g; g.save(); g.translate(x, yy); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(4 * s, 6 * s, 360 * s, 64 * s, 18 * s); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(0, 0, 360 * s, 64 * s, 18 * s); g.fill(); g.stroke();
    g.fillStyle = '#7ed957'; g.beginPath(); g.arc(34 * s, 32 * s, 20 * s, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(24 * s, 32 * s); g.lineTo(32 * s, 41 * s); g.lineTo(46 * s, 22 * s); g.stroke();
    g.fillStyle = '#111'; g.font = `800 ${34 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(it, 68 * s, 34 * s); g.restore(); }); }
  cross(x, y, k, r = 50) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineCap = 'round'; for (const [w, c] of [[30, '#111'], [18, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  clock(x, y, k, ang, night = 0) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(6, 8, 80, 0, 7); g.fill(); g.fillStyle = night > 0.5 ? '#2a3a6a' : '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 80, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = night > 0.5 ? '#ffffff' : '#111'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.lineWidth = 5; g.beginPath(); g.moveTo(Math.cos(a) * 62, Math.sin(a) * 62); g.lineTo(Math.cos(a) * 72, Math.sin(a) * 72); g.stroke(); }
    g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(ang / 12) * 38, -Math.cos(ang / 12) * 38); g.stroke(); g.strokeStyle = '#e8302a'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(ang) * 58, -Math.cos(ang) * 58); g.stroke(); g.fillStyle = '#e8302a'; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); g.restore(); }
  stink(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const ox = (i - 1) * 46 * s; const u = (t * 0.8 + i * 0.3) % 1; g.globalAlpha = k * Math.sin(u * Math.PI);
      for (const [w, c] of [[16 * s, '#111'], [9 * s, '#8ad83a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let j = 0; j <= 20; j++) { const yy = y - j * 7 * s - u * 40 * s; const xx = x + ox + Math.sin(j * 0.6 + t * 6 + i) * 12 * s; j ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); } } g.restore(); }
  notes(x, y, t, k) { if (k <= 0) return; for (let i = 0; i < 3; i++) { const u = (t * 0.9 + i / 3) % 1; this.text(i % 2 ? '♫' : '♪', x + (i - 1) * 50 * this.s + Math.sin(t * 4 + i) * 12 * this.s, y - u * 120 * this.s, 70 * this.s, '#ffffff', { alpha: k * Math.sin(u * Math.PI), rot: Math.sin(t * 3 + i) * 0.2 }); } }
  money(x, y, t, k) { if (k <= 0) return; for (let i = 0; i < 6; i++) { const u = (t * 0.8 + i / 6) % 1; const a = i * 1.05 + t; this.text(i % 2 ? '₽' : '$', x + Math.cos(a) * (90 + u * 60) * this.s, y - u * 160 * this.s + Math.sin(a) * 30 * this.s, (64 + 20 * hash(i)) * this.s, '#7ed957', { alpha: k * Math.sin(u * Math.PI), scale: 0.6 + u * 0.6 }); } }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const Hd = (ch, up = 0.3) => this.headTop(ch, cam, up);
    // ---- hook: oil gusher ----
    if (t > 0.28 && t < 0.62) { const [x, y] = P(V(0, 0.15, -0.45)); this.burst(x + 60 * s, y - 40 * s, 120 * s, seg(t, 0.28, 0.62), '#ffffff', 'ДЗЫНЬ!'); }
    if (t > 0.42 && t < 2.6) { const out = 1 - seg(t, 2.42, 2.6); this.title('НЕФТЬ', this.H * 0.09, seg(t, 0.45, 0.75) * out, 150, '#ffd21f'); this.title('В ОГОРОДЕ?!', this.H * 0.09 + 140 * s, seg(t, 0.65, 0.95) * out, 100, '#ffffff'); }
    if (t > 0.45 && t < 1.1) { const [x, y] = P(V(0, 1.2, -0.45)); this.burst(x - 200 * s, y, 130 * s, seg(t, 0.45, 1.1), '#ffd21f', 'БУ-УХ!'); }
    if (t > 2.55 && t < 3.65) { const k = seg(t, 2.6, 2.85) * (1 - seg(t, 3.5, 3.65)); this.title('БОГАЧ!', this.H * 0.11, k, 150, '#7ed957'); const [x, y] = Hd(c.hero, 0.2); this.money(x, y, t, k); }
    // ---- what if ----
    if (t > 3.62 && t < 5.98) { const k = seg(t, 3.62, 3.9) * (1 - seg(t, 5.8, 5.98)); this.tag('А ЕСЛИ УЗНАЮТ...', k, '#ffffff', '#3a4a7a', 260);
      if (t > 4.34 && t < 4.95) { const [x, y] = Hd(c.official, 0.35); this.exclaim(x, y, seg(t, 4.34, 4.6), 0.8); const [hx, hy] = Hd(c.hero, 0.3); this.exclaim(hx, hy, seg(t, 4.4, 4.65), 0.75); }
      if (t > 4.95) { this.stamp('ИЗЪЯТО!', seg(t, 4.97, 5.98), '#e8302a', 0.25, 140); } }
    // ---- greenhouse ----
    if (t > 6.9 && t < 7.4) { const [x, y] = P(V(0, 0.05, -0.45)); this.callout('СКВАЖИНА', x, y, x - 160 * s, y - 280 * s, seg(t, 6.9, 7.2), { size: 56 }); }
    if (t > 7.3 && t < 8.1) { const [x, y] = P(V(0, 2.45, -1.3)); this.callout('ТЕПЛИЦА', x, y, x + 120 * s, y - 200 * s, seg(t, 7.3, 7.6), { size: 60, color: '#7ed957' }); }
    if (t > 8.5 && t < 9.8) { const [x, y] = P(V(0.5, 1.1, -0.45)); this.callout('РУЧНОЙ НАСОС', x, y, x - 80 * s, y - 330 * s, seg(t, 8.78, 9.1), { size: 54 }); }
    if (t > 9.0 && t < 9.85) { const pts = [P(V(0.3, -5.6, -0.42)), P(V(0.3, -2.0, -0.42)), P(V(0.3, 0.4, -0.42))].map((q) => [q[0], q[1]]); this.arrowDashed(pts, t * 1.6, seg(t, 9.0, 9.3), '#ffd21f'); const [x, y] = P(V(1.6, -5.9, -0.4)); this.callout('НЕФТЬ', x, y, x + 120 * s, y + 140 * s, seg(t, 9.0, 9.3), { size: 56, color: '#ffffff' }); }
    if (t > 9.95 && t < 10.75) { const k = seg(t, 10.0, 10.3) * (1 - seg(t, 10.6, 10.75)); this.stamp('МАСКИРОВКА', k, '#2e9a3a', 0.13, 104, -0.08); const [x, y] = Hd(c.hero, 0.25); this.notes(x + 40 * s, y, t, k); }
    // ---- nobody buys crude ----
    if (t > 10.94 && t < 12.45) { const [x, y] = P(V(11.0, 0.9, -1.55)); this.callout('СЫРАЯ НЕФТЬ', x, y, x - 120 * s, y - 330 * s, seg(t, 10.94, 11.25), { size: 54, color: '#ffffff' });
      if (t > 11.56) { const [gx, gy] = Hd(c.grandpa, 0.2); this.text('НЕ-Е!', gx - 90 * s, gy - 60 * s, 72 * s, '#ff4a3a', { scale: easeOutBack(seg(t, 11.56, 11.75), 2), rot: 0.1 }); }
      if (t > 11.98) { this.cross(x, y - 40 * s, seg(t, 11.98, 12.2), 60); this.tag('НИКТО НЕ КУПИТ', seg(t, 12.0, 12.25), '#ffffff', '#e8302a', 260); } }
    // ---- basement still ----
    if (t > 13.68 && t < 15.1) { c.still.updateMatrixWorld(true); const [x, y] = P(c.still.localToWorld(V(0, 1.0, 0.3))); this.callout('ПЕРЕГОННЫЙ АППАРАТ', x, y, x + 120 * s, y - 330 * s, seg(t, 13.68, 14.0), { size: 50 }); }
    if (t > 14.2 && t < 15.0 && !this.blocky) { const [x, y] = P(V(4.2, -0.6, -0.42)); this.callout('НЕФТЬ', x, y, x - 60 * s, y - 150 * s, seg(t, 14.2, 14.5), { size: 48, color: '#ffffff' }); }
    if (t > 15.1 && t < 15.85) { const [x, y] = P(V(6.7, -2.2, -1.25)); this.callout('БЕНЗИН!', x, y, x - 150 * s, y - 330 * s, seg(t, 15.1, 15.4), { size: 64 }); const [hx, hy] = Hd(c.hero, 0.2); this.money(hx, hy, t, seg(t, 15.2, 15.5) * 0.8); }
    // ---- smoke & stink ----
    if (t > 16.68 && t < 18.25) { const [x, y] = P(V(5.4, 3.0, -1.0)); this.callout('ЧЁРНЫЙ ДЫМ', x, y, x - 160 * s, y - 160 * s, seg(t, 16.8, 17.1), { size: 56, color: '#ffffff' }); }
    if (t > 17.8 && t < 18.3) { const [x, y] = P(V(4.2, 1.6, -1.0)); this.stink(x, y, t, seg(t, 17.8, 17.95)); this.text('ВОНЬ!', this.W * 0.28, this.H * 0.33, 110 * s, '#8ad83a', { scale: easeOutBack(seg(t, 17.84, 18.0), 2.2), rot: -0.08 }); }
    if (t > 16.2 && t < 18.3) { const [x, y] = Hd(c.hero, 0.15); this.text('КХЕ!', x + 120 * s + Math.sin(t * 40) * 4 * s, y - 10 * s, 54 * s, '#ffffff', { scale: Math.max(0, Math.sin(t * 9)) ** 2, rot: 0.1 }); }
    // ---- mangal ----
    if (t > 19.04 && t < 19.6) { const [x, y] = P(V(3.6, -0.2, -0.42)); this.callout('ТРУБКА', x, y, x + 60 * s, y - 230 * s, seg(t, 19.04, 19.3), { size: 56 }); }
    if (t > 19.52 && t < 20.1) { const [x, y] = P(V(2.6, 0.7, -0.5)); this.callout('МАНГАЛ', x, y, x - 100 * s, y - 260 * s, seg(t, 19.52, 19.8), { size: 60, color: '#ff9a3a' }); }
    if (t > 20.04 && t < 21.3) { const k = seg(t, 20.04, 20.3) * (1 - seg(t, 21.15, 21.3)); this.clock(this.W * 0.8, this.H * 0.13, k, (t - 20.04) * 14, c.night); this.tag('24/7', k, '#111', '#ffd21f', 250); }
    if (t > 21.2 && t < 21.84) { const [x, y] = Hd(c.hero, 0.2); this.text('М-М-М!', x + 150 * s, y - 20 * s, 66 * s, '#ffd21f', { scale: easeOutBack(seg(t, 21.24, 21.45), 2), rot: -0.1 }); }
    // ---- queue ----
    if (t > 22.4 && t < 23.3) { c.price.updateMatrixWorld(true); const [x, y] = P(c.price.localToWorld(V(0, 1.15, 0))); this.callout('ДЁШЕВО!', x, y, x + 120 * s, y - 260 * s, seg(t, 22.5, 22.8), { size: 64, color: '#7ed957' }); }
    if (t > 23.9 && t < 25.4) { const k = seg(t, 24.0, 24.3) * (1 - seg(t, 25.2, 25.4)); this.title('ОЧЕРЕДЬ!', this.H * 0.12, k, 120, '#ffd21f'); this.text('×100', this.W * 0.5, this.H * 0.12 + 120 * s, 84 * s, '#ffffff', { scale: easeOutBack(seg(t, 24.4, 24.7), 2), rot: -0.08 }); }
    if (t > 25.6 && t < 26.95) { for (const [i, ch] of [c.granny, c.grandpa].entries()) { const [x, y] = Hd(ch, 0.35); this.question(x + (i ? 20 : -10) * s, y - 10 * s, seg(t, 25.8 + i * 0.15, 26.95), 0.75); } this.tag('ПОДОЗРИТЕЛЬНО...', seg(t, 26.3, 26.6) * (1 - seg(t, 26.8, 26.95)), '#ffffff', '#7a3a9a', 260); }
    // ---- hose to the forest ----
    if (t > 27.6 && t < 28.45) { const [x, y] = P(c.hoseHead); this.callout('ШЛАНГ', x, y, x + 40 * s, y - 240 * s, seg(t, 27.7, 27.95), { size: 60 }); }
    if (t > 28.2 && t < 28.75) this.tag('В ЛЕС →', seg(t, 28.2, 28.45), '#ffffff', '#2e9a3a', 260);
    if (t > 28.92 && t < 29.4 && c.nozzle.visible) { const [x, y] = P(c.nozzle.position); this.callout('ПИСТОЛЕТ', x, y, x + 120 * s, y - 280 * s, seg(t, 28.92, 29.2), { size: 58 }); }
    if (t > 29.45 && t < 30.3) { const [x, y] = P(c.HOLLOW); this.callout('ДУПЛО', x, y, x - 120 * s, y - 300 * s, seg(t, 29.5, 29.8), { size: 62, color: '#7ed957' }); }
    // ---- final ----
    if (t > 30.4 && t < 31.6) this.title('ПОЗДРАВЛЯЮ!', this.H * 0.11, seg(t, 30.44, 30.75) * (1 - seg(t, 31.45, 31.6)), 110, '#ffd21f');
    if (t > 31.5) { this.title('СКРЫТАЯ ДОМАШНЯЯ', this.H * 0.085, seg(t, 31.5, 31.85), 76, '#ffffff'); this.title('АЗС', this.H * 0.085 + 120 * s, seg(t, 32.6, 32.9), 170, '#ffd21f'); }
    if (t > 33.0) { const L = [['НАСОС', V(0.0, 1.1, -0.42), -1], ['ПЕРЕГОНКА', V(5.0, -1.6, -1.3), 1], ['МАНГАЛ', V(2.6, 0.75, -0.5), 1], ['ЗАПРАВКА', V(-8.3, 1.3, -1.3), -1], ['НЕФТЬ', V(-2.0, -5.9, -0.5), -1]];
      L.forEach(([str, v, sd], i) => { const [x, y] = P(v); this.callout(str, x, y, x + sd * 150 * s, y - 170 * s, seg(t, 33.0 + i * 0.25, 33.35 + i * 0.25), { size: 40, color: i === 3 ? '#7ed957' : '#ffd21f' }); }); }
    this.subtitles(t);
    this.end();
  }
}
