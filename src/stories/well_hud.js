// Overlay for «Убежище в колодце»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.34, "вы"], [0.52, "прыгнете"], [0.88, "в"], [1.02, "колодец"], [1.4, "чтобы"], [1.56, "спрятаться"], [2.0, "от"], [2.1, "друзей"], [2.46, "и"], [2.56, "победить"], [2.96, "в"], [3.08, "прятках"], [3.74, "рано"], [3.86, "или"], [4.04, "поздно"], [4.28, "они"], [4.46, "заглянут"], [4.86, "вниз"], [5.16, "и"], [5.34, "увидят"], [5.66, "вас"], [6.08, "поэтому"], [6.26, "вы"], [6.44, "копаете"], [6.76, "в"], [6.96, "сторону"], [7.14, "и"], [7.32, "друзья"], [7.58, "вас"], [7.76, "не"], [7.98, "замечают"], [8.48, "но"], [8.74, "в"], [8.92, "колодце"], [9.18, "ужасно"], [9.62, "холодно"], [10.02, "и"], [10.14, "вы"], [10.28, "начинаете"], [10.66, "замерзать"], [11.3, "Тогда"], [11.5, "вы"], [11.7, "разводите"], [12.12, "небольшой"], [12.56, "костёр"], [13.06, "чтобы"], [13.26, "согреться"], [13.82, "Ни"], [14.0, "в"], [14.06, "коем"], [14.24, "случае"], [14.52, "не"], [14.7, "повторяйте"], [15.12, "этого"], [15.32, "дома"], [15.66, "но"], [15.96, "дым"], [16.22, "и"], [16.4, "свет"], [16.56, "исходящий"], [17.0, "от"], [17.12, "костра"], [17.42, "привлекает"], [17.92, "внимание"], [18.28, "ваших"], [18.58, "друзей"], [19.04, "Тогда"], [19.28, "вы"], [19.44, "копаете"], [19.8, "ещё"], [20.12, "дальше"], [20.52, "чтобы"], [20.66, "свет"], [20.88, "от"], [21.04, "костра"], [21.28, "был"], [21.44, "незаметен"], [22.04, "а"], [22.22, "дым"], [22.5, "вы"], [22.68, "маскируете"], [23.16, "с"], [23.28, "помощью"], [23.58, "длинного"], [24.04, "дымохода"], [24.66, "который"], [24.82, "охлаждает"], [25.36, "и"], [25.48, "делает"], [25.76, "его"], [25.98, "практически"], [26.66, "незаметным"], [27.44, "Со"], [27.58, "временем"], [27.9, "вам"], [28.06, "становится"], [28.42, "скучно"], [29.1, "поэтому"], [29.3, "вы"], [29.5, "выкапываете"], [29.98, "ещё"], [30.28, "пару"], [30.44, "комнат"], [31.08, "туалет"], [31.54, "гостиную"], [31.92, "и"], [32.16, "небольшой"], [32.56, "огородик"], [33.06, "где"], [33.12, "выращиваете"], [33.72, "еду"], [34.16, "И"], [34.32, "кажется"], [34.64, "что"], [34.76, "вы"], [34.82, "уже"], [35.02, "победили"], [35.54, "ведь"], [35.6, "друзья"], [35.9, "не"], [36.1, "могут"], [36.24, "вас"], [36.46, "отыскать"], [36.98, "Но"], [37.22, "внезапно"], [37.68, "мама"], [37.86, "загоняет"], [38.24, "вас"], [38.4, "домой"], [38.82, "ведь"], [38.86, "вы"], [39.0, "уже"], [39.28, "целый"], [39.64, "день"], [39.76, "гуляете"], [40.22, "и"], [40.42, "она"], [40.68, "волнуется"], [41.64, "поэтому"], [41.84, "вы"], [42.04, "и"], [42.2, "проигрываете"]];
const KEY = new Set(['прыгнете', 'колодец', 'спрятаться', 'прятках', 'заглянут', 'увидят', 'копаете', 'сторону', 'замечают', 'холодно', 'замерзать', 'костёр', 'согреться', 'повторяйте', 'дома', 'дым', 'свет', 'привлекает', 'внимание', 'дальше', 'незаметен', 'маскируете', 'длинного', 'дымохода', 'охлаждает', 'незаметным', 'скучно', 'комнат', 'туалет', 'гостиную', 'огородик', 'еду', 'победили', 'отыскать', 'мама', 'домой', 'целый', 'день', 'волнуется', 'проигрываете']);

export class WellHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 43.4, subY: 0.785 }); }
  laugh(x, y, t, k, seed = 0) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 2; i++) { const u = ((t * 1.6 + i * 0.5 + seed) % 1); const sc = easeOutBack(clamp(u * 4), 2) * k; this.text('ХА', x + (i ? 70 : -60) * s + Math.sin(t * 9 + i) * 8 * s, y - (u * 90 + i * 40) * s, 66 * s, i ? '#ffd21f' : '#ffffff', { scale: sc, rot: (i ? 0.2 : -0.2) + Math.sin(t * 7 + i) * 0.1, alpha: 1 - smooth(seg(u, 0.7, 1)) }); } }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  checklist(items, ts, t, x, y) { const s = this.s; items.forEach((it, i) => { if (t < ts[i]) return; const k = seg(t, ts[i], ts[i] + 0.3); const yy = y + i * 78 * s; const sc = easeOutBack(clamp(k * 2), 2); const g = this.g; g.save(); g.translate(x, yy); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(4 * s, 6 * s, 330 * s, 64 * s, 18 * s); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(0, 0, 330 * s, 64 * s, 18 * s); g.fill(); g.stroke();
    g.fillStyle = '#7ed957'; g.beginPath(); g.arc(34 * s, 32 * s, 20 * s, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(24 * s, 32 * s); g.lineTo(32 * s, 41 * s); g.lineTo(46 * s, 22 * s); g.stroke();
    g.fillStyle = '#111'; g.font = `800 ${36 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(it, 68 * s, 34 * s); g.restore(); }); }
  // thermometer at the left edge; temp in °C
  thermo(k, temp) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const x = 120 * s, y = this.H * 0.3;
    g.save(); g.translate(x, y); g.scale(sc, sc); g.lineJoin = 'round';
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8 * s; g.beginPath(); g.roundRect(-26 * s, -230 * s, 52 * s, 260 * s, 26 * s); g.fill(); g.stroke(); g.beginPath(); g.arc(0, 60 * s, 50 * s, 0, 7); g.fill(); g.stroke();
    const col = temp < 0 ? '#3aa8ff' : '#ff4a2a'; const lv = clamp((temp + 15) / 35); g.fillStyle = col; g.beginPath(); g.arc(0, 60 * s, 36 * s, 0, 7); g.fill(); g.fillRect(-12 * s, (20 - lv * 230) * s, 24 * s, (lv * 230 + 30) * s);
    for (let i = 0; i < 6; i++) { g.fillStyle = '#111'; g.fillRect(14 * s, (-200 + i * 38) * s, 14 * s, 5 * s); }
    g.restore(); this.text(`${temp > 0 ? '+' : ''}${Math.round(temp)}°`, x + 120 * s, y - 40 * s, 76 * s, temp < 0 ? '#9ad8ff' : '#ffd21f', { scale: sc }); }
  warning(k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2) * (1 + Math.sin(t * 9) * 0.03); const x = this.W / 2, y = this.H * 0.3;
    g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineJoin = 'round';
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.moveTo(10, -200); g.lineTo(220, 170); g.lineTo(-200, 170); g.closePath(); g.fill();
    g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 16; g.beginPath(); g.moveTo(0, -210); g.lineTo(215, 160); g.lineTo(-215, 160); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#e8302a'; g.lineWidth = 18; g.beginPath(); g.moveTo(0, -165); g.lineTo(175, 135); g.lineTo(-175, 135); g.closePath(); g.stroke();
    g.fillStyle = '#111'; g.font = '800 260px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 0, 10); g.restore();
    this.title('НЕ ПОВТОРЯЙТЕ', y + 260 * s, seg(k, 0.15, 0.6), 84, '#ffffff'); this.title('ДОМА!', y + 360 * s, seg(k, 0.3, 0.8), 110, '#ff4a2a'); }
  clock(x, y, r, t, k, spin = 3) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 10 * s; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78); g.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9); g.stroke(); }
    g.lineCap = 'round'; const a1 = t * spin - Math.PI / 2, a2 = t * spin / 12 - Math.PI / 2; g.lineWidth = 9 * s; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a1) * r * 0.7, Math.sin(a1) * r * 0.7); g.stroke(); g.lineWidth = 12 * s; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a2) * r * 0.45, Math.sin(a2) * r * 0.45); g.stroke();
    g.fillStyle = '#e8302a'; g.beginPath(); g.arc(0, 0, 9 * s, 0, 7); g.fill(); g.restore(); }
  zzz(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 0.7 + i / 3) % 1; this.text('z', x + (u * 80 + Math.sin(u * 8) * 14) * s, y - u * 160 * s, (40 + u * 40) * s, '#ffffff', { alpha: (1 - u) * k, rot: -0.2 }); } }
  shout(str, x, y, k, t) { if (k <= 0) return; const s = this.s; const sc = easeOutBack(clamp(k * 3), 2.6) * (1 + Math.sin(t * 40) * 0.04); this.text(str, x + Math.sin(t * 50) * 6 * s, y, 130 * s, '#ff4a2a', { scale: sc, rot: -0.06, stroke: 0.18 }); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const H = (ch, up = 0.3) => this.headTop(ch, cam, up);
    // ---- hook ----
    if (t < 2.42) { this.title('СПРЯТАЛСЯ', this.H * 0.1, seg(t, -0.25, 0.15), 96, '#ffffff'); this.title('В КОЛОДЦЕ?!', this.H * 0.1 + 108 * s, seg(t, -0.15, 0.3), 120, '#ffd21f'); }
    if (t > 1.34 && t < 1.9) { const [x, y] = P(V(0, -4.9, -0.7)); this.burst(x, y - 60 * s, 170 * s, seg(t, 1.34, 1.9), '#9ad8ff', 'ПЛЮХ!'); }
    if (t > 1.7 && t < 2.45) { const [x, y] = H(c.f1, 0.45); const n = t < 1.95 ? '8...' : t < 2.2 ? '9...' : '10!'; this.text(n, x + 20 * s, y - 40 * s, 96 * s, t > 2.2 ? '#ffd21f' : '#ffffff', { scale: easeOutBack(seg((t - 1.7) % 0.25, 0, 0.12), 2.5), rot: -0.1 }); }
    if (t > 2.5 && t < 3.72) { this.title('…И ПОСТРОИЛ', this.H * 0.09, seg(t, 2.55, 2.85), 84, '#ffffff'); this.title('ТАМ ДОМ?!', this.H * 0.09 + 100 * s, seg(t, 2.7, 3.0), 128, '#ffd21f'); }
    // ---- they look down ----
    if (t > 3.9 && t < 4.85) for (const [i, k] of [c.f1, c.f2].entries()) { const [x, y] = H(k, 0.35); this.question(x, y - 20 * s, seg(t, 3.95 + i * 0.15, 4.85), 0.9); }
    if (t > 5.3 && t < 6.1) { this.title('ВОТ ОН!', this.H * 0.4, seg(t, 5.34, 5.6), 120, '#ffd21f'); }
    if (t > 6.3 && t < 7.25) { const [x0, y0] = P(V(0.0, -3.7, -0.2)), [x1, y1] = P(V(2.3, -3.7, -0.2)); this.arrowDashed([[x0, y0], [x1, y1]], t * 1.5, seg(t, 6.3, 6.6), '#ffd21f'); }
    if (t > 7.5 && t < 8.45) { this.title('ПУСТО?!', this.H * 0.12, seg(t, 7.55, 7.85), 120, '#ffffff'); for (const [i, k] of [c.f1, c.f2].entries()) { const [x, y] = H(k, 0.2); this.question(x, y, seg(t, 7.6 + i * 0.15, 8.45), 1.0); } }
    // ---- cold ----
    if (t > 8.6 && t < 11.3) { const temp = lerp(4, -12, smooth(seg(t, 8.7, 10.9))); this.thermo(seg(t, 8.6, 8.9), temp); }
    if (t > 9.6 && t < 11.3) { const [x, y] = H(c.hero, 0.3); this.text('БРРР!', x + 40 * s + Math.sin(t * 60) * 6 * s, y - 30 * s, 80 * s, '#9ad8ff', { scale: easeOutBack(seg(t, 9.62, 9.9), 2), rot: -0.1 }); }
    if (t > 12.1 && t < 12.6) { const [x, y] = P(c.fireA.clone().add(V(-0.3, 0.3, 0.3))); this.text('ЧИРК!', x - 80 * s, y - 120 * s, 70 * s, '#ffffff', { scale: easeOutBack(seg(t, 12.15, 12.35), 2) }); }
    if (t > 12.6 && t < 13.8) { const [x, y] = P(c.fireA.clone().add(V(0, 0.4, 0))); this.callout('КОСТЁР', x, y, x + 60 * s, y - 330 * s, seg(t, 12.6, 13.0), { size: 60, color: '#ff8a3a' }); }
    if (t > 13.82 && t < 15.62) this.warning(seg(t, 13.82, 14.4), t);
    // ---- smoke & light attract friends ----
    if (t > 15.95 && t < 17.4) { const [x, y] = P(V(0.0, -2.2, -0.7)); this.callout('ДЫМ', x, y, x - 200 * s, y - 120 * s, seg(t, 15.96, 16.3), { size: 60, color: '#d8d8d8' }); }
    if (t > 16.4 && t < 17.4) { const [x, y] = P(V(0.3, -3.6, -0.7)); this.callout('СВЕТ', x, y, x + 220 * s, y + 160 * s, seg(t, 16.4, 16.7), { size: 60, color: '#ffb040' }); }
    if (t > 17.9 && t < 19.0) for (const [i, k] of [c.f1, c.f2].entries()) { const [x, y] = H(k, 0.35); this.exclaim(x, y - 20 * s, seg(t, 17.92 + i * 0.1, 18.4), 0.75); }
    // ---- deeper + chimney ----
    if (t > 19.3 && t < 20.35) { const [x0, y0] = P(V(2.15, -4.6, -0.2)), [x1, y1] = P(V(2.15, -6.6, -0.2)); this.arrowDashed([[x0, y0], [x1, y1]], t * 1.5, seg(t, 19.3, 19.6), '#ffd21f'); }
    if (t > 20.7 && t < 22.0) { const [x, y] = P(V(0.0, -4.4, -0.7)); this.callout('СВЕРХУ ТЕМНО', x, y, x - 30 * s, y - 330 * s, seg(t, 20.7, 21.1), { size: 52, color: '#9ad8ff' }); }
    if (t > 23.5 && t < 24.6) { const p = c.chim.getPointAt(0.55); const [x, y] = P(p); this.callout('ДЛИННЫЙ ДЫМОХОД', x, y, x - 180 * s, y + 120 * s, seg(t, 23.58, 23.95), { size: 50 }); }
    if (t > 24.8 && t < 25.95) { const [x0, y0] = P(c.chim.getPointAt(0.04)), [x1, y1] = P(c.chim.getPointAt(0.96)); this.callout('ГОРЯЧИЙ', x0, y0, x0 - 330 * s, y0 + 40 * s, seg(t, 24.82, 25.15), { size: 52, color: '#ff6a3a' }); this.callout('ОСТЫЛ', x1, y1, x1 - 330 * s, y1 + 40 * s, seg(t, 25.3, 25.65), { size: 52, color: '#9ad8ff' }); }
    if (t > 26.1 && t < 27.35) { const [x, y] = P(V(3.6, 1.0, 0)); this.callout('ПОЧТИ НЕ ВИДНО', x, y, x - 120 * s, y - 330 * s, seg(t, 26.1, 26.5), { size: 48, color: '#ffffff' }); for (const [i, k] of [c.f1, c.f2].entries()) { const [hx, hy] = H(k, 0.35); this.question(hx, hy - 20 * s, seg(t, 26.3 + i * 0.15, 27.35), 0.9); } }
    // ---- boredom ----
    if (t > 27.55 && t < 29.1) { const [x, y] = H(c.hero, 0.3); this.text('СКУЧНО...', clamp(x - 20 * s, 230 * s, this.W - 230 * s), y - 60 * s, 72 * s, '#ffffff', { scale: easeOutBack(seg(t, 27.6, 27.9), 2) }); this.clock(this.W * 0.78, this.H * 0.17, 90 * s, t, seg(t, 27.6, 27.9), 9); this.zzz(x + 120 * s, y - 120 * s, t, seg(t, 28.2, 28.5)); }
    // ---- rooms ----
    if (t > 29.3 && t < 31.0) this.title('СТРОЙКА!', this.H * 0.09, seg(t, 29.35, 29.7), 100, '#ffd21f');
    if (t > 31.0 && t < 33.1) this.checklist(['ТУАЛЕТ', 'ГОСТИНАЯ', 'ОГОРОД'], [31.08, 31.54, 32.16], t, 40 * s, this.H * 0.06);
    if (t > 31.08 && t < 33.1) { const [x, y] = P(V(-1.5, -3.6, -0.7)); this.callout('ТУАЛЕТ', x, y, x - 120 * s, y - 160 * s, seg(t, 31.08, 31.4), { size: 46 }); }
    if (t > 31.54 && t < 33.1) { const [x, y] = P(V(-3.0, -5.6, -0.7)); this.callout('ГОСТИНАЯ', x, y, x + 80 * s, y + 90 * s, seg(t, 31.54, 31.86), { size: 46 }); }
    if (t > 32.16 && t < 33.1) { const [x, y] = P(V(1.6, -9.5, -0.7)); this.callout('ОГОРОД', x, y, x + 20 * s, y + 200 * s, seg(t, 32.16, 32.48), { size: 46, color: '#7ed957' }); }
    if (t > 33.6 && t < 34.15) { const [x, y] = H(c.hero, 0.2); this.text('ХРУМ!', x + 70 * s, y - 20 * s, 70 * s, '#ff8a1f', { scale: easeOutBack(seg(t, 33.62, 33.85), 2), rot: 0.1 }); }
    // ---- victory ----
    if (t > 34.2 && t < 35.5) { this.title('ПОБЕДА!', this.H * 0.12, seg(t, 34.25, 34.55), 130, '#ffd21f'); for (let i = 0; i < 5; i++) { const a = t * 1.5 + i * 1.256; this.star(this.W / 2 + Math.cos(a) * 330 * s, this.H * 0.12 + Math.sin(a) * 90 * s, 26 * s * seg(t, 34.3, 34.6), '#ffd21f'); } }
    if (t > 35.6 && t < 36.95) for (const [i, k] of [c.f1, c.f2].entries()) { const [x, y] = H(k, 0.35); if (i === 1) this.text('ГДЕ ОН?!', x, y - 40 * s, 66 * s, '#ffffff', { scale: easeOutBack(seg(t, 35.65, 35.95), 2) }); else this.question(x, y - 20 * s, seg(t, 35.7, 36.95), 0.9); }
    // ---- mom ----
    if (t > 37.1 && t < 37.9) { const [x, y] = H(c.mom, 0.35); this.exclaim(x, y - 20 * s, seg(t, 37.2, 37.6), 0.9); this.title('МАМА!', this.H * 0.12, seg(t, 37.68, 37.95), 120, '#ff4a2a'); }
    if (t > 37.86 && t < 38.45) { const [x, y] = H(c.mom, 0.1); this.ringWaves(x, y + 260 * s, t, 1); this.shout('ДОМОЙ!!!', this.W / 2, this.H * 0.16, seg(t, 37.88, 38.2), t); }
    if (t > 38.45 && t < 38.85) { const [x, y] = H(c.hero, 0.3); this.exclaim(x, y - 10 * s, seg(t, 38.47, 38.7), 0.9); this.shout('ДОМОЙ!!!', this.W / 2, this.H * 0.14, 1, t); }
    if (t > 38.9 && t < 40.4) { this.clock(this.W / 2, this.H * 0.13, 95 * s, t, seg(t, 38.95, 39.25), 14); this.title('ЦЕЛЫЙ ДЕНЬ!', this.H * 0.13 + 150 * s, seg(t, 39.28, 39.6), 96, '#ffd21f'); }
    if (t > 40.5 && t < 41.65) { const [x, y] = H(c.mom, 0.1); this.sweat(x - 70 * s, y + 40 * s, seg(t, 40.5, 41.65), -1); this.text('ВОЛНУЕТСЯ', this.W / 2, this.H * 0.14, 80 * s, '#9ad8ff', { scale: easeOutBack(seg(t, 40.68, 40.98), 2) }); }
    // ---- lose ----
    if (t > 41.75) { for (const [i, k] of [c.f1, c.f2].entries()) { const [x, y] = H(k, 0.4); this.laugh(x, y, t, smooth(seg(t, 41.8 + i * 0.15, 42.1 + i * 0.15)), i * 0.3); } }
    if (t > 42.1) this.stamp('ПРОИГРАЛ!', seg(t, 42.15, 45), '#e8302a', 0.15, 120);
    this.subtitles(t);
    this.end();
  }
}
