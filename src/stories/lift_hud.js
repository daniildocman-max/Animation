// Overlay for «Как выжить в лифте»: word-by-word subtitles, plaques, stamps, steps, cinema letterbox, speed gauge, load arrows,
// phone UI («ДОКМАН»), clock «5–10 МИН», confetti.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';
import { L } from './lift_models.js';

const WORDS = [[0.0, "Если"], [0.34, "лифт"], [0.64, "внезапно"], [1.06, "начал"], [1.26, "падать,"], [1.68, "не"], [1.82, "пытайтесь"], [2.18, "подпрыгнуть,"], [2.82, "ведь"], [2.96, "этот"], [3.18, "трюк"], [3.42, "работает"], [3.76, "только"], [4.02, "в"], [4.26, "кино."],
  [4.64, "Если"], [4.88, "вы"], [5.08, "попытаетесь"], [5.52, "подпрыгнуть"], [6.14, "из-за"], [6.48, "большой"], [6.7, "скорости"], [7.06, "падения,"], [7.6, "вы"], [7.7, "просто"], [8.04, "ударитесь"], [8.54, "о"], [8.72, "потолок"], [9.04, "лифта"], [9.36, "и"], [9.54, "потеряете"], [9.94, "сознание."],
  [10.46, "Во"], [10.64, "всех"], [10.82, "современных"], [11.32, "лифтах"], [11.68, "есть"], [11.98, "страховочные"], [12.66, "тросы,"], [13.12, "которые"], [13.28, "почти"], [13.62, "никогда"], [13.94, "не"], [14.16, "подводят."],
  [14.62, "Но"], [14.8, "если"], [15.1, "вам"], [15.28, "повезёт"], [15.68, "и"], [15.86, "все"], [16.04, "основные"], [16.46, "и"], [16.62, "страховочные"], [17.12, "тросы"], [17.5, "выйдут"], [17.8, "из"], [18.06, "строя,"], [18.42, "нужно"], [18.78, "поступить"], [19.26, "таким"], [19.5, "образом."],
  [20.0, "Шаг"], [20.18, "первый."], [20.54, "Лягте"], [20.9, "на"], [21.1, "пол,"], [21.28, "чтобы"], [21.46, "ваше"], [21.74, "тело"], [22.04, "равномерно"], [22.64, "распределило"], [23.14, "нагрузку"], [23.56, "от"], [23.7, "удара,"], [24.04, "а"], [24.18, "голову"], [24.54, "зажмите"], [24.94, "руками,"], [25.44, "дабы"], [25.68, "не"], [25.88, "повредить"], [26.24, "затылок."],
  [26.7, "Шаг"], [26.98, "второй."], [27.42, "Когда"], [27.6, "лифт"], [27.86, "упал"], [28.12, "и"], [28.24, "вы"], [28.38, "выжили,"], [28.86, "не"], [28.94, "пытайтесь"], [29.32, "сразу"], [29.64, "встать"], [30.04, "и"], [30.24, "выбраться."],
  [30.78, "Шаг"], [30.92, "третий."], [31.36, "Подпишитесь"], [31.78, "на"], [31.92, "мой"], [32.0, "канал,"], [32.42, "а"], [32.52, "затем"], [32.72, "нажмите"], [33.28, "на"], [33.4, "кнопку"], [33.68, "вызова"], [33.98, "помощи."],
  [34.58, "Обычно"], [34.86, "помощь"], [35.24, "прибывает"], [35.52, "через"], [35.8, "5–10"], [36.42, "минут."],
  [36.84, "Когда"], [36.98, "спасатели"], [37.42, "прибудут,"], [37.92, "они"], [37.96, "откроют"], [38.3, "двери"], [38.54, "и"], [38.68, "вызволят"], [39.0, "вас."],
  [39.28, "И"], [39.42, "поздравляю,"], [39.92, "вы"], [40.04, "пережили"], [40.36, "падение"], [40.74, "лифта!"]];
const KEY = new Set(['лифт', 'падать,', 'подпрыгнуть,', 'кино.', 'подпрыгнуть', 'скорости', 'потолок', 'сознание.', 'страховочные', 'тросы,', 'никогда', 'повезёт', 'основные', 'тросы', 'строя,',
  'первый.', 'Лягте', 'пол,', 'равномерно', 'нагрузку', 'голову', 'руками,', 'затылок.', 'второй.', 'упал', 'выжили,', 'встать', 'третий.', 'Подпишитесь', 'канал,', 'кнопку', 'вызова', 'помощи.', '5–10', 'минут.', 'спасатели', 'двери', 'поздравляю,', 'пережили', 'лифта!']);

export class LiftHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 42.2, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    if (t > 31.2 && t < 32.7) return; // phone UI covers the subtitle zone
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,!]+$/, '');
    this.text(disp, this.W / 2, this.H * this.subY, S, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  step(n, label, t, t0, t1) {
    if (t < t0 || t > t1) return; const g = this.g, s = this.s; const intro = seg(t, t0, t0 + 0.9); const out = 1 - seg(t, t1 - 0.2, t1);
    const big = 1 - smooth(seg(intro, 0.55, 1)); const x = lerp(260 * s, this.W / 2, big), y = lerp(this.H * 0.065, this.H * 0.17, big); const sc = lerp(1, 1.8, big) * easeOutBack(clamp(intro * 4), 2.2) * out;
    if (sc <= 0) return; g.save(); g.translate(x, y); g.rotate(-0.04); g.scale(sc, sc); const S = 52 * s; g.font = `800 ${S}px Mont`; const str = 'ШАГ ' + n; const w = g.measureText(str).width + S * 1.0;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -S * 0.72 + 8 * s, w, S * 1.44, S * 0.4); g.fill();
    g.fillStyle = '#e8302a'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.72, w, S * 1.44, S * 0.4); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore();
    if (label) { const lk = seg(t, t0 + 0.25, t0 + 0.6) * out; if (lk > 0) this.text(label, x + (big > 0.01 ? 0 : 0), y + 78 * s * sc, 40 * s, '#ffd21f', { scale: easeOutBack(clamp(lk * 2), 2) * lerp(1, 1.5, big), align: big > 0.01 ? 'center' : 'center' }); }
  }
  cross(x, y, k, r = 50) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineCap = 'round'; for (const [w, c] of [[30, '#111'], [18, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  check(x, y, k, r = 60) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(6, 8, r, 0, 7); g.fill(); g.fillStyle = '#7ed957'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.lineCap = 'round'; g.lineWidth = 16; g.beginPath(); g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.5, -r * 0.35); g.stroke(); g.restore(); }
  ringDashed(x, y, rx, ry, t, k, col = '#ff3a2a') { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; for (const [w, c] of [[16 * s, '#111'], [9 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash([30 * s, 20 * s]); g.lineDashOffset = -t * 60 * s; g.beginPath(); g.ellipse(x, y, rx, ry * smooth(clamp(k * 1.5)), 0, 0, 7); g.stroke(); } g.restore(); }
  speedBar(x, y, k, v, label, val, col) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-300 + 6, -36 + 8, 600, 72, 36); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-300, -36, 600, 72, 36); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.roundRect(-288, -24, Math.max(40, 576 * clamp(v)), 48, 24); g.fill(); g.restore();
    this.text(label, x - 300 * s * sc, y - 66 * s * sc, 44 * s, '#ffffff', { scale: sc, align: 'left' }); this.text(val, x + 300 * s * sc, y - 66 * s * sc, 44 * s, col, { scale: sc, align: 'right' }); }
  // speedometer dial (falling speed)
  gauge(x, y, k, v, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(8, 10, 120, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 12; g.beginPath(); g.arc(0, 0, 120, 0, 7); g.fill(); g.stroke();
    const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25; g.lineWidth = 22; for (let i = 0; i < 24; i++) { const u0 = i / 24, u1 = (i + 0.8) / 24; g.strokeStyle = u0 < 0.5 ? '#7ed957' : u0 < 0.75 ? '#ffd21f' : '#ff3a2a'; g.beginPath(); g.arc(0, 0, 92, lerp(a0, a1, u0), lerp(a0, a1, u1)); g.stroke(); }
    const vv = clamp(v + Math.sin(t * 40) * 0.01); const a = lerp(a0, a1, vv); g.strokeStyle = '#111'; g.lineCap = 'round'; g.lineWidth = 12; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 82, Math.sin(a) * 82); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, 16, 0, 7); g.fill(); g.restore();
    this.text(Math.round(vv * 120) + ' КМ/Ч', x, y + 150 * sc, 56 * s, vv > 0.6 ? '#ff5a4a' : '#ffffff', { scale: easeOutBack(clamp(k * 3), 2) }); }
  arrowDown(x, y, len, k, col = '#7ed957') { if (k <= 0) return; const g = this.g, s = this.s; const a = clamp(k * 3); g.save(); g.globalAlpha = a; g.translate(x, y); g.lineCap = 'round'; for (const [w, c] of [[16 * s, '#111'], [8 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(0, -len); g.lineTo(0, -10 * s); g.stroke(); }
    g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.moveTo(0, 6 * s); g.lineTo(-16 * s, -18 * s); g.lineTo(16 * s, -18 * s); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  bubble(str, x, y, k, tail = [-1, 1]) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2); const S = 46 * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 1.2, h = S * 1.8;
    g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h * 0.45); g.fill(); g.stroke(); g.beginPath(); g.moveTo(tail[0] * w * 0.2, h / 2 - 3 * s); g.lineTo(tail[0] * w * 0.35, h / 2 + 40 * s * tail[1]); g.lineTo(tail[0] * w * 0.05, h / 2 - 3 * s); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(tail[0] * w * 0.21 - 6 * s * tail[0], h / 2 - 10 * s, 40 * s * tail[0], 12 * s);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore(); }
  letterbox(t, k) { if (k <= 0) return; const g = this.g, W = this.W, H = this.H, s = this.s; const bh = H * 0.11 * smooth(k); g.save(); g.fillStyle = '#0a0806'; g.fillRect(0, 0, W, bh); g.fillRect(0, H - bh, W, bh);
    g.fillStyle = '#e8dcc0'; const off = (t * 900 * s) % (70 * s); for (let x = -70 * s + off; x < W; x += 70 * s) { g.beginPath(); g.roundRect(x, bh * 0.25, 38 * s, bh * 0.28, 6 * s); g.fill(); g.beginPath(); g.roundRect(x, H - bh * 0.53, 38 * s, bh * 0.28, 6 * s); g.fill(); } g.restore(); }
  clapper(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.4) * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(-0.08);
    g.fillStyle = '#1a1a1a'; g.strokeStyle = '#111'; g.lineWidth = 6; g.fillRect(-90, -10, 180, 110); g.fillStyle = '#fff'; g.font = '800 40px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('КИНО', 0, 48);
    const open = Math.max(0, Math.sin(clamp((k - 0.1) * 3) * Math.PI)) * 0.5; g.save(); g.translate(-90, -10); g.rotate(-open); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#fff' : '#1a1a1a'; g.beginPath(); g.moveTo(i * 30, 0); g.lineTo(i * 30 + 30, 0); g.lineTo(i * 30 + 42, -32); g.lineTo(i * 30 + 12, -32); g.closePath(); g.fill(); } g.strokeRect(0, -32, 180, 32); g.restore(); g.restore(); }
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
  clockFace(x, y, k, t0, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(8, 10, 120, 0, 7); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 12; g.beginPath(); g.arc(0, 0, 120, 0, 7); g.fill(); g.stroke();
    const u = smooth(seg(t, t0, t0 + 1.6)); g.fillStyle = 'rgba(255,210,31,0.8)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 104, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2 / 6); g.closePath(); g.fill();
    g.lineWidth = 6; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(Math.cos(a) * 96, Math.sin(a) * 96); g.lineTo(Math.cos(a) * 110, Math.sin(a) * 110); g.stroke(); }
    g.lineCap = 'round'; g.lineWidth = 12; const a = -Math.PI / 2 + u * Math.PI * 2 / 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 88, Math.sin(a) * 88); g.stroke(); g.lineWidth = 14; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(-Math.PI / 2 + u * 0.1) * 55, Math.sin(-Math.PI / 2 + u * 0.1) * 55); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fill(); g.restore();
    this.text(u < 0.5 ? '+' + Math.round(u * 2 * 5) + ' МИН' : '5–10 МИН', x, y + 170 * s * sc / s, 70 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2) }); }
  speedLines(t, k, up = false) { if (k <= 0) return; const g = this.g, W = this.W, H = this.H, s = this.s; g.save(); g.globalAlpha = 0.5 * k; g.strokeStyle = '#fff'; g.lineCap = 'round';
    for (let i = 0; i < 18; i++) { const side = i % 2 ? 1 : -1; const x = W / 2 + side * (W * 0.36 + hash(i) * W * 0.14); const ph = (t * (2.2 + hash(i * 3) * 1.5) + hash(i * 7)) % 1; const y = H * (1.15 - ph * 1.4); const len = (120 + hash(i * 5) * 220) * s; g.lineWidth = (3 + hash(i) * 5) * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + len); g.stroke(); } g.restore(); }
  confetti(t, t0, k) { if (k <= 0) return; const g = this.g, W = this.W, H = this.H, s = this.s; const cols = ['#ffd21f', '#e8302a', '#3aa8ff', '#7ed957', '#ff8ad8']; for (let i = 0; i < 60; i++) { const u = (t - t0) * (0.35 + hash(i) * 0.3); if (u < 0) continue; const x = W * hash(i * 3) + Math.sin(t * 3 + i) * 30 * s, y = -40 * s + u * H * 0.9 + hash(i * 5) * 80 * s; if (y > H) continue; g.save(); g.globalAlpha = k; g.translate(x, y); g.rotate(t * 5 + i); g.fillStyle = cols[i % 5]; g.fillRect(-10 * s, -5 * s, 20 * s, 10 * s); g.restore(); } }
  boom(str, x, y, k, r = 150, col = '#ffd21f') { if (k <= 0 || k >= 1) return; this.burst(x, y, r * this.s, k, col); const sc = easeOutBack(clamp(k * 4), 2.4) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1); this.text(str, x, y, r * 0.42 * this.s, '#e8302a', { scale: sc, stroke: 0.14, rot: -0.1 }); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts; const yc = c.yc;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); const u = V(0, (0.3 + up), 0).applyQuaternion(ch.head.getWorldQuaternion(new THREE.Quaternion())).multiplyScalar(ch.group.scale.y); return P(v.add(u)); };
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const onScreen = (p) => p[2] < 1 && p[0] > -200 && p[0] < W + 200 && p[1] > -200 && p[1] < Hh + 200;
    // ---- hook ----
    if (c.fall) this.speedLines(t, c.sgm === 'end' ? 0 : clamp(c.vel / 8));
    { const k = win(0.3, 2.1); if (k > 0) { this.text('ЛИФТ', W / 2, Hh * 0.085, 100 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('ПАДАЕТ?!', W / 2, Hh * 0.085 + 104 * s, 112 * s, '#ff5a4a', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17, rot: -0.03 }); } }
    if (t > T(0.25) && t < 1.0) { const [x, y] = Hd(c.hero, 0.45); this.exclaim(x, y, seg(t, 0.25, 0.55), 1.0); }
    { const k = win(T(2.18), 2.82, 0.05); if (k > 0) { this.stamp('НЕ ПРЫГАЙТЕ!', k, '#e8302a', 0.2, 110, -0.08); const [x, y] = Hd(c.hero, -0.4); this.cross(x, y + 60 * s, seg(t, 2.3, 2.55), 95); } }
    // ---- cinema ----
    { const k = c.sgm === 'cine' ? Math.min(seg(t, 2.82, 2.95), 1 - seg(t, 4.55, 4.64)) : 0; this.letterbox(t, k); if (k > 0) { this.clapper(W * 0.2, Hh * 0.17, seg(t, 2.86, 3.3), t); this.text('★★★★★', W * 0.7, Hh * 0.165, 64 * s, '#ffd21f', { scale: easeOutBack(seg(t, 4.0, 4.3), 2), stroke: 0.12 }); } }
    { const k = c.sgm === 'cine' ? seg(t, T(3.62), T(3.62) + 0.7) : 0; this.boom('БА-БАХ!', W * 0.72, Hh * 0.3, k * 1.6, 180); }
    { const k = win(T(3.76), 4.64, 0.08); if (k > 0) this.stamp('ТОЛЬКО В КИНО', k, '#e8302a', 0.27, 92, -0.08); }
    { const k = win(4.7, 6.0); if (k > 0) this.stamp('В РЕАЛЬНОСТИ', k, '#2a7ad8', 0.12, 78, -0.05); }
    // ---- reality: jump → ceiling ----
    { const k = win(6.4, 8.0); if (k > 0) this.gauge(W * 0.78, Hh * 0.22, k, smooth(seg(t, 6.5, 7.2)) * 0.8, t); }
    
    { const k = seg(t, T(8.1), T(8.1) + 0.6); if (k > 0 && k < 1) { const [x, y] = Hd(c.hero, 0.35); this.boom('БАМ!', x, y, k, 150, '#ffffff'); } }
    { const k = win(8.72, 9.5); if (k > 0) { const [x, y] = P(V(0.5, yc + L.CH, -1.2)); this.callout('ПОТОЛОК', x, y, W * 0.68, Hh * 0.13, k, { size: 52 }); } }
    if (t > 8.3 && t < 10.45) { const [x, y] = Hd(c.hero, -0.1); this.dizzy(x, y, t, seg(t, 8.3, 8.6)); }
    { const k = win(9.54, 10.45, 0.1); if (k > 0) this.stamp('ПОТЕРЯ СОЗНАНИЯ', k, '#e8302a', 0.27, 74, -0.07); }
    // ---- safety ropes ----
    if (t > 10.46 && t < 10.8) this.text('◀◀ ПЕРЕМОТКА', W / 2, Hh * 0.47, 80 * s, '#ffffff', { alpha: Math.sin(t * 30) > -0.3 ? 1 : 0.4 });
    { const k = win(10.82, 12.2); if (k > 0) this.title('СОВРЕМЕННЫЙ ЛИФТ', Hh * 0.1, k, 70, '#ffffff'); }
    { const k = win(12.4, 14.6); if (k > 0) { const yr = yc + L.CH + 1.4; const [x, y] = P(V(0.0, yr, -1.2)); this.callout('ОСНОВНЫЕ ТРОСЫ', x, y, W * 0.36, Hh * 0.12, k, { size: 44 }); const [x2, y2] = P(V(0.62, yr - 0.3, -1.2)); this.callout('СТРАХОВОЧНЫЕ', x2, y2, W * 0.72, Hh * 0.22, seg(t, 12.66, 13.0) * (1 - seg(t, 14.35, 14.6)), { size: 44, color: '#ffa84a' }); } }
    { const k = seg(t, T(13.28), T(13.28) + 0.55); if (k > 0 && k < 1) { const [x, y] = P(V(-0.07, yc + L.CH + 1.0, -1.2)); this.boom('ДЗЫНЬ!', x, y, k, 120, '#ffffff'); } }
    { const k = win(13.62, 14.6, 0.1); if (k > 0) { this.check(W * 0.5, Hh * 0.33, seg(t, 14.16, 14.4), 70); this.text('99,99%', W * 0.5, Hh * 0.33 + 120 * s, 84 * s, '#7ed957', { scale: easeOutBack(seg(t, 13.65, 13.95), 2) }); } }
    { const k = win(T(15.28), 15.95, 0.08); if (k > 0) { this.stamp('«ПОВЕЗЁТ»', k, '#2a7ad8', 0.16, 92, 0.06); const [x, y] = Hd(c.hero, 0.45); this.question(x + 70 * s, y, seg(t, 15.3, 15.9), 0.9); } }
    for (const [tb, xr] of [[16.04, -0.21], [16.25, 0.07], [16.46, 0.21], [16.72, -0.62], [17.12, 0.62]]) { const k = seg(t, T(tb), T(tb) + 0.5); if (k > 0 && k < 1) { const [x, y] = P(V(xr, yc + L.CH + 1.3, -1.2)); this.boom(Math.abs(xr) > 0.5 ? 'ХРЯСЬ!' : 'ДЗЫНЬ!', x, y, k, 105, Math.abs(xr) > 0.5 ? '#ffa84a' : '#ffffff'); } }
    { const k = win(17.5, 18.4, 0.1); if (k > 0) this.stamp('ВСЁ СЛОМАЛОСЬ!', k, '#e8302a', 0.15, 84, -0.07); }
    { const k = win(18.5, 19.95); if (k > 0) { this.title('ЧТО ДЕЛАТЬ?', Hh * 0.1, k, 92, '#ffd21f'); } }
    // ---- step 1 ----
    this.step(1, 'ЛЯГТЕ НА ПОЛ', t, T(20.0), 26.65);
    { const k = win(21.74, 24.0); if (k > 0) { c.hero.group.updateMatrixWorld(true); const xs = [-0.95, -0.6, -0.25, 0.1, 0.45]; const hx = c.hero.group.position.x; for (let i = 0; i < 5; i++) { const ki = seg(t, 21.8 + i * 0.08, 22.1 + i * 0.08) * (1 - seg(t, 23.75, 24.0)); const [x, y] = P(V(hx - 1.15 + 0.35 * i + 0.08, yc + 0.35, -1.1)); this.arrowDown(x, y - 10 * s, 110 * s, ki, '#7ed957'); }
      this.callout('РАВНОМЕРНО', W * 0.5, Hh * 0.47, W * 0.5, Hh * 0.27, seg(t, 22.04, 22.4) * (1 - seg(t, 23.75, 24.0)), { size: 56, color: '#7ed957', dot: false }); } }
    { const k = win(24.2, 26.6); if (k > 0) { const [x, y] = Hd(c.hero, -0.3); this.ringDashed(x, y, 120 * s, 100 * s, t, k, '#ffd21f'); this.callout('ЗАТЫЛОК', x, y - 100 * s, W * 0.66, Hh * 0.3, seg(t, 25.6, 25.9) * (1 - seg(t, 26.4, 26.6)), { size: 52 }); this.check(x - 150 * s, y - 110 * s, seg(t, 25.0, 25.3) * (1 - seg(t, 26.4, 26.6)), 46); } }
    // ---- step 2 ----
    this.step(2, 'НЕ ВСТАВАЙТЕ СРАЗУ', t, T(26.7), 30.72);
    { const k = win(26.9, 27.8, 0.05); if (k > 0) { const fl = Math.max(1, Math.round(yc / L.FH) + 1); this.text('ЭТАЖ ' + fl, W * 0.5, Hh * 0.36, 84 * s, '#ff5a4a', { scale: 1 + 0.05 * Math.sin(t * 30) }); } }
    { const k = seg(t, T(27.82), T(27.82) + 0.8); this.boom('БА-БАХ!', W * 0.5, Hh * 0.42, k, 260); }
    { const k = win(28.38, 29.5, 0.1); if (k > 0) this.stamp('ВЫЖИЛИ!', k, '#2a9a3a', 0.25, 110, -0.08); }
    { const k = win(29.64, 30.72, 0.1); if (k > 0) { const [x, y] = Hd(c.hero, -0.2); this.cross(x, y, seg(t, 29.64, 29.9), 80); } }
    { const k = seg(t, T(30.05), T(30.05) + 0.6); if (k > 0 && k < 1) { const [x, y] = P(V(0.35, yc + L.CH + 0.4, -1.3)); this.boom('БАМ!', x, y, k, 130, '#ffffff'); } }
    { const k = win(30.15, 30.75, 0.1); if (k > 0) { const [x, y] = P(V(0.35, yc + L.CH + 0.2, -1.3)); this.callout('ОБЛОМКИ СВЕРХУ', x, y, W * 0.5, Hh * 0.17, k, { size: 46, color: '#ff8a6a' }); } }
    // ---- step 3 ----
    this.step(3, null, t, T(30.78), 34.55);
    { const k = win(31.25, 32.7, 0.15); this.phoneUI(t, k, T(32.0)); }
    { const k = win(33.0, 34.55); if (k > 0) { const [x, y] = P(V(0.72, yc + 1.4 - 0.2, L.CZ0 + 0.04)); this.callout('ВЫЗОВ ПОМОЩИ', x, y, W * 0.4, Hh * 0.16, k, { size: 50 }); if (t > T(33.68)) this.ringWaves(x, y, t, seg(t, 33.68, 33.85)); } }
    { const k = win(34.0, 34.55, 0.08); if (k > 0) { const [x, y] = P(V(0.72, yc + 1.4 - 0.06, L.CZ0 + 0.04)); this.bubble('ПОМОЩЬ ЕДЕТ!', x + 30 * s, y - 220 * s, k, [-1, 1]); } }
    { const k = win(34.75, 36.85); if (k > 0) { this.clockFace(W * 0.5, Hh * 0.2, k, 35.0, t); if (t > 35.0 && t < 36.4) this.text('▶▶ ×100', W * 0.82, Hh * 0.06, 54 * s, '#ffffff', { alpha: Math.sin(t * 30) > -0.3 ? 1 : 0.4 }); } }
    // ---- rescue ----
    { const k = win(T(36.98), 38.0); if (k > 0) { const [x, y] = Hd(c.resA, 0.5); if (onScreen([x, y, 0])) this.callout('СПАСАТЕЛИ', x, y, x + 40 * s, Hh * 0.15, k, { size: 54 }); } }
    { const k = win(38.3, 39.2); if (k > 0) { const [x, y] = P(V(L.SX + 0.2, 2.25, (L.DZ0 + L.DZ1) / 2)); this.callout('ДВЕРИ ОТКРЫТЫ', x, y, W * 0.5, Hh * 0.14, k, { size: 46, color: '#7ed957' }); } }
    // ---- outro ----
    { const k = win(T(39.42), 43.6); if (k > 0) { this.title('ВЫ ПЕРЕЖИЛИ', Hh * 0.08, k, 82, '#ffffff'); this.title('ПАДЕНИЕ ЛИФТА!', Hh * 0.08 + 96 * s, seg(t, 39.9, 40.2), 92, '#ffd21f'); this.confetti(t, 39.5, k); } }
    { const k = win(41.0, 43.6); if (k > 0) this.stamp('ВЫЖИЛ!', k, '#2a9a3a', 0.3, 120, -0.12); }
    this.subtitles(t); this.end();
    function T(x) { return x; }
  }
}
