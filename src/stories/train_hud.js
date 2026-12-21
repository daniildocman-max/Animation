// Overlay for «Спасение с ЖД путей»: word-by-word subtitles, hook title, pause/rewind, «ШАГ N» badges, stopwatch,
// braking-distance ruler, run-angle arrow, debris zone, phone «112», final titles.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.38, "ваша"], [0.68, "машина"], [0.94, "застрянет"], [1.38, "на"], [1.54, "железнодорожных"], [2.16, "путях,"], [2.68, "ни"], [2.76, "в"], [2.86, "коем"], [3.06, "случае"], [3.42, "не"], [3.66, "паникуйте!"], [4.36, "Представьте,"], [5.0, "двигатель"], [5.26, "внезапно"], [5.72, "глохнет,"], [6.26, "а"], [6.4, "поезд"], [6.6, "уже"], [6.84, "стремительно"], [7.28, "приближается."], [8.06, "В"], [8.1, "такой"], [8.28, "ситуации"], [8.82, "каждая"], [9.28, "секунда"], [9.62, "на"], [9.76, "счету."], [10.18, "Шаг"], [10.38, "1."], [10.74, "Немедленно"], [11.18, "покиньте"], [11.54, "автомобиль."], [12.08, "Не"], [12.2, "тратьте"], [12.54, "время"], [12.7, "на"], [12.86, "попытки"], [13.16, "снова"], [13.4, "завести"], [13.7, "двигатель,"], [14.28, "а"], [14.4, "сразу"], [14.62, "выходите,"], [15.04, "забирая"], [15.36, "с"], [15.48, "собой"], [15.7, "всех"], [16.0, "пассажиров."], [16.74, "Можно"], [16.94, "даже"], [17.18, "тёщу."], [17.68, "Тормозной"], [18.12, "путь"], [18.32, "гружёного"], [18.82, "поезда"], [19.28, "больше"], [19.62, "километра."], [20.3, "Шаг"], [20.52, "2."], [20.86, "Бегите"], [21.22, "навстречу"], [21.66, "поезду"], [22.02, "под"], [22.12, "углом"], [22.38, "от"], [22.54, "путей."], [22.9, "Это"], [23.06, "поможет"], [23.4, "избежать"], [23.94, "обломков,"], [24.52, "которые"], [24.76, "разлетятся"], [25.32, "при"], [25.54, "столкновении."], [26.2, "Шаг"], [26.46, "3."], [26.8, "Позвоните"], [27.26, "в"], [27.4, "112"], [27.68, "и"], [28.1, "сообщите"], [28.48, "о"], [28.58, "вашей"], [28.78, "ситуации."], [29.5, "Даже"], [29.56, "если"], [29.84, "они"], [30.0, "не"], [30.22, "успеют"], [30.52, "спасти"], [30.8, "ваш"], [30.96, "автомобиль,"], [31.44, "они"], [31.6, "прибудут"], [31.96, "и"], [32.1, "устранят"], [32.48, "возможный"], [32.98, "пожар"], [33.28, "и"], [33.48, "расчистят"], [33.96, "пути."], [34.48, "Запомните:"], [35.12, "машину"], [35.32, "всегда"], [35.6, "можно"], [35.84, "купить,"], [36.26, "а"], [36.34, "жизнь"], [36.58, "у"], [36.7, "вас"], [36.86, "одна,"], [37.32, "поэтому"], [37.5, "не"], [37.64, "рискуйте!"]];
const KEY = new Set(['машина', 'застрянет', 'железнодорожных', 'путях,', 'паникуйте!', 'двигатель', 'глохнет,', 'поезд', 'стремительно', 'каждая', 'секунда', 'Шаг', '1.', '2.', '3.', 'Немедленно', 'покиньте', 'автомобиль.', 'завести', 'двигатель,', 'выходите,', 'всех', 'пассажиров.', 'тёщу.', 'Тормозной', 'путь', 'километра.', 'Бегите', 'навстречу', 'поезду', 'углом', 'обломков,', 'разлетятся', '112', 'пожар', 'расчистят', 'пути.', 'купить,', 'жизнь', 'одна,', 'рискуйте!']);

export class TrainHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 38.4, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,!:]+$/, '');
    this.text(disp, this.W / 2, this.H * this.subY, S, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  tag(str, k, col = '#ffffff', bg = '#e8302a', y = 300) {
    if (k <= 0) return; const g = this.g, s = this.s, S = 52 * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const x = 44 * s; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x + w / 2, y * s); g.rotate(-0.05); g.scale(sc, sc); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  step(n, label, t, t0, t1) {
    if (t < t0 || t > t1) return; const g = this.g, s = this.s; const intro = seg(t, t0, t0 + 0.9); const out = 1 - seg(t, t1 - 0.2, t1);
    const big = 1 - smooth(seg(intro, 0.55, 1)); const x = lerp(170 * s, this.W / 2, big), y = lerp(this.H * 0.062, this.H * 0.17, big); const sc = lerp(1, 1.8, big) * easeOutBack(clamp(intro * 4), 2.2) * out;
    if (sc <= 0) return; g.save(); g.translate(x, y); g.rotate(-0.04); g.scale(sc, sc); const S = 52 * s; g.font = `800 ${S}px Mont`; const str = 'ШАГ ' + n; const w = g.measureText(str).width + S * 1.0;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -S * 0.72 + 8 * s, w, S * 1.44, S * 0.4); g.fill();
    g.fillStyle = '#e8302a'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.72, w, S * 1.44, S * 0.4); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore();
    if (label) { const lk = seg(t, t0 + 0.25, t0 + 0.6) * out; if (lk > 0) { const lsc = easeOutBack(clamp(lk * 2), 2) * lerp(1, 1.5, big); let lx = big > 0.01 ? x : x + 150 * s; if (big > 0.01) { g.font = `800 ${44 * s * lsc}px Mont`; const hw = g.measureText(label).width / 2 + 24 * s; lx = clamp(lx, hw, this.W - hw); } this.text(label, lx, big > 0.01 ? y + 78 * s * sc : y, 44 * s, '#ffd21f', { scale: lsc, align: big > 0.01 ? 'center' : 'left' }); } }
  }
  cross(x, y, k, r = 50) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineCap = 'round'; for (const [w, c] of [[30, '#111'], [18, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  check(x, y, k, r = 60) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(6, 8, r, 0, 7); g.fill(); g.fillStyle = '#7ed957'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.lineCap = 'round'; g.lineWidth = 16; g.beginPath(); g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.5, -r * 0.35); g.stroke(); g.restore(); }
  heart(x, y, r, a, col = '#ff3a5a') { const g = this.g; g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = r * 0.12; g.beginPath(); g.moveTo(0, r * 0.35); g.bezierCurveTo(-r * 1.1, -r * 0.4, -r * 0.45, -r * 1.05, 0, -r * 0.45); g.bezierCurveTo(r * 0.45, -r * 1.05, r * 1.1, -r * 0.4, 0, r * 0.35); g.fill(); g.stroke(); g.restore(); }
  pauseIcon(t, k) { if (k <= 0) return; const g = this.g, s = this.s; const x = 70 * s, y = 160 * s; g.save(); g.globalAlpha = k; g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; for (const dx of [0, 38]) { g.beginPath(); g.roundRect(x + dx * s, y - 34 * s, 24 * s, 68 * s, 6 * s); g.fill(); g.stroke(); } g.restore(); this.text('ПАУЗА', x + 90 * s, y, 58 * s, '#ffffff', { align: 'left', alpha: k * (Math.sin(t * 8) > -0.3 ? 1 : 0.5) }); }
  rewind(t, k) { if (k <= 0) return; const g = this.g, s = this.s; const x = 70 * s, y = 160 * s; g.save(); g.globalAlpha = k; g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; for (const dx of [0, 50]) { g.beginPath(); g.moveTo(x + dx * s, y); g.lineTo(x + (dx + 50) * s, y - 34 * s); g.lineTo(x + (dx + 50) * s, y + 34 * s); g.closePath(); g.fill(); g.stroke(); } g.restore();
    this.text('ПЕРЕМОТКА', x + 125 * s, y, 58 * s, '#ffffff', { align: 'left', alpha: k * (Math.sin(t * 12) > -0.3 ? 1 : 0.5) }); }
  // stopwatch with a sweeping red hand and a ticking counter
  stopwatch(x, y, k, t, t0, left) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s * (1 + 0.04 * Math.max(0, Math.sin(t * Math.PI * 2 * 2))); g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = '#111'; g.beginPath(); g.roundRect(-22, -150, 44, 36, 8); g.fill(); g.beginPath(); g.roundRect(-40, -168, 80, 24, 10); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(8, 10, 125, 0, 7); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 14; g.beginPath(); g.arc(0, 0, 125, 0, 7); g.fill(); g.stroke();
    const u = (t - t0); g.fillStyle = 'rgba(255,58,42,0.25)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 104, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2 / 3); g.closePath(); g.fill();
    g.lineWidth = 6; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(Math.cos(a) * 96, Math.sin(a) * 96); g.lineTo(Math.cos(a) * 112, Math.sin(a) * 112); g.stroke(); }
    const a = -Math.PI / 2 + Math.floor(u * 4) / 4 * Math.PI * 2 / 3; g.strokeStyle = '#e8302a'; g.lineCap = 'round'; g.lineWidth = 10; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 92, Math.sin(a) * 92); g.stroke(); g.fillStyle = '#e8302a'; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); g.restore();
    this.text(left, x, y + 175 * sc / s * s, 70 * s, '#ff5a4a', { scale: easeOutBack(clamp(k * 3), 2) }); }
  // screen-space ruler between two points (with end ticks) + label
  ruler(a, b, k, label, col = '#ffd21f', side = 1) { if (k <= 0) return; const g = this.g, s = this.s; const e = [lerp(a[0], b[0], smooth(clamp(k * 1.4))), lerp(a[1], b[1], smooth(clamp(k * 1.4)))]; const ang = Math.atan2(e[1] - a[1], e[0] - a[0]); const nx = -Math.sin(ang) * 26 * s, ny = Math.cos(ang) * 26 * s;
    g.save(); g.lineCap = 'round'; for (const [w, c] of [[16 * s, '#111'], [8 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(e[0], e[1]); g.moveTo(a[0] - nx, a[1] - ny); g.lineTo(a[0] + nx, a[1] + ny); g.moveTo(e[0] - nx, e[1] - ny); g.lineTo(e[0] + nx, e[1] + ny); g.stroke(); } g.restore();
    if (k > 0.55) this.text(label, (a[0] + e[0]) / 2 + side * 40 * s, (a[1] + e[1]) / 2, 62 * s, col, { align: side > 0 ? 'left' : 'right', scale: easeOutBack(seg(k, 0.55, 0.85), 2) }); }
  arrow(pts, k, col = '#7ed957', w = 18, phase = 0) { // solid fat arrow along screen polyline, drawn progressively
    if (k <= 0) return; const g = this.g, s = this.s; const L = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(l); tot += l; }
    let rem = tot * smooth(clamp(k)); const out = [pts[0]]; for (let i = 1; i < pts.length && rem > 0; i++) { const u = Math.min(1, rem / L[i - 1]); out.push([lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u)]); rem -= L[i - 1]; }
    if (out.length < 2) return; g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [lw, c] of [[(w + 10) * s, '#111'], [w * s, col]]) { g.strokeStyle = c; g.lineWidth = lw; g.setLineDash(phase ? [34 * s, 22 * s] : []); g.lineDashOffset = -phase * 56 * s; g.beginPath(); out.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); }
    g.setLineDash([]); const a = out[out.length - 2], b = out[out.length - 1]; const ang = Math.atan2(b[1] - a[1], b[0] - a[0]); g.translate(b[0], b[1]); g.rotate(ang); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(34 * s, 0); g.lineTo(-22 * s, -34 * s); g.lineTo(-22 * s, 34 * s); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  angleArc(c, a0, a1, r, k, label) { if (k <= 0) return; const g = this.g, s = this.s; const e = lerp(a0, a1, smooth(clamp(k * 1.5))); g.save(); g.lineCap = 'round'; for (const [w, col] of [[14 * s, '#111'], [7 * s, '#ffffff']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(c[0], c[1], r, Math.min(a0, e), Math.max(a0, e)); g.stroke(); } g.restore();
    if (k > 0.5) { const m = (a0 + a1) / 2; this.text(label, c[0] + Math.cos(m) * (r + 70 * s), c[1] + Math.sin(m) * (r + 70 * s), 64 * s, '#ffffff', { scale: easeOutBack(seg(k, 0.5, 0.8), 2) }); } }
  // phone: dial pad "112" then calling screen
  phoneUI(t, k, tDigits, tCall) {
    if (k <= 0) return; const g = this.g, s = this.s, W = this.W, H = this.H; const sc = easeOutBack(clamp(k * 2.5), 1.8); const cx = W * 0.5, cy = H * 0.585; const pw = 380 * s, ph = 680 * s;
    g.save(); g.translate(cx, cy); g.rotate(0.05); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.roundRect(-pw / 2 + 14 * s, -ph / 2 + 18 * s, pw, ph, 60 * s); g.fill();
    g.fillStyle = '#16161a'; g.beginPath(); g.roundRect(-pw / 2, -ph / 2, pw, ph, 60 * s); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 8 * s; g.stroke();
    const iw = pw - 36 * s, ih = ph - 36 * s; g.save(); g.beginPath(); g.roundRect(-iw / 2, -ih / 2, iw, ih, 44 * s); g.clip();
    const calling = t > tCall; const typed = tDigits.filter((d) => t > d).length; const num = '112'.slice(0, typed);
    if (!calling) { g.fillStyle = '#f4f4f6'; g.fillRect(-iw / 2, -ih / 2, iw, ih);
      g.fillStyle = '#111'; g.font = `800 ${96 * s}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num || ' ', 0, -ih / 2 + 120 * s);
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']; keys.forEach((kk, i) => { const x = (i % 3 - 1) * 120 * s, y = -ih / 2 + 225 * s + Math.floor(i / 3) * 94 * s; const pressed = tDigits.some((d, j) => '112'[j] === kk && t > d && t < d + 0.15);
        g.fillStyle = pressed ? '#ffd21f' : '#e2e2e8'; g.beginPath(); g.arc(x, y, 44 * s, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = `800 ${46 * s}px Mont`; g.fillText(kk, x, y + 3 * s); });
      const by = ih / 2 - 80 * s; g.fillStyle = '#2ac85a'; g.beginPath(); g.arc(0, by, 50 * s, 0, 7); g.fill(); this.handset(0, by, 1, s); }
    else { const gr = g.createLinearGradient(0, -ih / 2, 0, ih / 2); gr.addColorStop(0, '#1f8a4a'); gr.addColorStop(1, '#0e4a2a'); g.fillStyle = gr; g.fillRect(-iw / 2, -ih / 2, iw, ih);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${120 * s}px Mont`; g.fillText('112', 0, -ih / 2 + 170 * s); g.font = `800 ${40 * s}px Mont`; g.fillText('ЕДИНАЯ СЛУЖБА', 0, -ih / 2 + 260 * s); g.fillText('СПАСЕНИЯ', 0, -ih / 2 + 310 * s);
      const u = t - tCall; for (let i = 0; i < 3; i++) { const v = (u * 0.9 + i / 3) % 1; g.strokeStyle = `rgba(255,255,255,${1 - v})`; g.lineWidth = 6 * s; g.beginPath(); g.arc(0, 60 * s, (70 + v * 120) * s, 0, 7); g.stroke(); }
      g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 60 * s, 66 * s, 0, 7); g.fill(); g.fillStyle = '#e8302a'; g.font = `800 ${44 * s}px Mont`; g.fillText('SOS', 0, 64 * s);
      g.fillStyle = '#fff'; g.font = `800 ${42 * s}px Mont`; const sec = Math.floor(u); g.fillText(u < 0.8 ? 'ВЫЗОВ...' : `00:0${Math.min(9, sec)}`, 0, 250 * s);
      const by = ih / 2 - 80 * s; g.fillStyle = '#e8302a'; g.beginPath(); g.arc(0, by, 50 * s, 0, 7); g.fill(); this.handset(0, by, 1, s, Math.PI * 0.75); }
    g.restore(); g.fillStyle = '#111'; g.beginPath(); g.roundRect(-60 * s, -ph / 2 + 24 * s, 120 * s, 26 * s, 13 * s); g.fill(); g.restore();
    // finger taps on digits / call
    const taps = [...tDigits, tCall]; const ti = taps.findIndex((d) => t > d - 0.22 && t < d + 0.12);
    if (ti >= 0 && !calling) { const kk = ti < 3 ? '112'[ti] : null; const idx = kk ? ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].indexOf(kk) : -1; const lx = idx >= 0 ? (idx % 3 - 1) * 120 * s : 0, ly = idx >= 0 ? -ih / 2 + 225 * s + Math.floor(idx / 3) * 94 * s : ih / 2 - 80 * s;
      const sx = cx + (lx * Math.cos(0.05) - ly * Math.sin(0.05)) * sc, sy = cy + (lx * Math.sin(0.05) + ly * Math.cos(0.05)) * sc; const press = t > taps[ti] - 0.05 ? 0.92 : 1; this.finger(sx + 10 * s, sy + 10 * s, press, 1); }
  }
  handset(x, y, k, s, rot = 0) { const g = this.g; g.save(); g.translate(x, y); g.rotate(rot - 0.6); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-30 * s, -9 * s, 60 * s, 18 * s, 9 * s); g.fill(); g.beginPath(); g.roundRect(-34 * s, -9 * s, 16 * s, 26 * s, 6 * s); g.fill(); g.beginPath(); g.roundRect(18 * s, -9 * s, 16 * s, 26 * s, 6 * s); g.fill(); g.restore(); }
  finger(x, y, sc, a) { if (a <= 0) return; const g = this.g, s = this.s * sc; g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(s, s); g.rotate(-0.35); g.fillStyle = '#f2c49b'; g.strokeStyle = '#111'; g.lineWidth = 7;
    g.beginPath(); g.roundRect(-26, -10, 52, 150, 26); g.fill(); g.stroke(); g.beginPath(); g.roundRect(-60, 80, 120, 150, 50); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-16, -2, 32, 30, 10); g.fill(); g.restore(); }
  bubble(str, x, y, k, tail = -1) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2); const S = 44 * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 1.2, h = S * 1.8;
    g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(tail * w * 0.15, h / 2 - 4 * s); g.lineTo(tail * w * 0.32, h / 2 + 40 * s); g.lineTo(tail * w * 0.02, h / 2 - 4 * s); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h * 0.45); g.fill(); g.stroke();
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore(); }
  speedLines(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = k * 0.8; g.strokeStyle = '#ffffff'; g.lineCap = 'round'; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + hash(i) * 0.3; const u = (t * 2.5 + hash(i * 3)) % 1; const r0 = (180 + u * 500) * s, r1 = r0 + (60 + 90 * hash(i * 5)) * s; g.lineWidth = (4 + 5 * hash(i * 7)) * s; g.beginPath(); g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); g.stroke(); } g.restore(); }
  zone(pts, k, t) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = k * (0.32 + 0.1 * Math.sin(t * 8)); g.fillStyle = '#ff2a1a'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); g.globalAlpha = k; g.setLineDash([24 * s, 16 * s]); g.lineDashOffset = -t * 60 * s; g.strokeStyle = '#ff2a1a'; g.lineWidth = 8 * s; g.stroke(); g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const Hd = (ch, up = 0.3) => this.headTop(ch, cam, up); const W = this.W, H = this.H;
    const TP = (lx, ly, lz) => { c.loco.updateMatrixWorld(true); return P(c.loco.localToWorld(V(lx, ly, lz))); };
    // ---------- hook ----------
    if (t < 2.62) { const k = seg(t, 0.12, 0.4); this.title('ЗАСТРЯЛИ', H * 0.085, k, 128, '#ffffff'); this.title('НА ПЕРЕЕЗДЕ?!', H * 0.085 + 128 * s, seg(t, 0.3, 0.6), 104, '#ffd21f'); }
    if (t > 0.05 && t < 0.95) { const [x, y] = TP(0, 4.3, 0.5); this.burst(clamp(x, 220 * s, W - 220 * s), clamp(y - 60 * s, 380 * s, H), 150 * s, seg(t, 0.05, 0.95), '#ffffff', 'ТУ-ТУУ!'); }
    if (t > 1.3 && t < 2.62) { const [x, y] = TP(0, 2.6, 0.5); this.speedLines(x, y, t, seg(t, 1.3, 1.6)); }
    if (t > 2.62 && t < 3.95) { const k = seg(t, 2.62, 2.75) * (1 - seg(t, 3.85, 3.95)); this.pauseIcon(t, k); if (t > 3.42) this.stamp('НЕ ПАНИКУЙТЕ!', seg(t, 3.42, 4.3) * (1 - seg(t, 3.85, 3.95)), '#e8302a', 0.3, 104); }
    if (t > 3.95 && t < 4.4) this.rewind(t, smooth(seg(t, 3.95, 4.02)) * (1 - seg(t, 4.3, 4.4)));
    // ---------- stall ----------
    if (t > 5.0 && t < 6.25) { c.car.updateMatrixWorld(true); const [x, y] = P(c.car.localToWorld(V(1.6, 0.8, 0))); this.callout('ДВИГАТЕЛЬ', x, y, x + 120 * s, y - 330 * s, seg(t, 5.05, 5.35), { size: 58 }); }
    if (t > 5.72 && t < 6.25) { const [x, y] = P(V(c.cx - 1.6, 1.2, -1.7)); this.burst(x - 150 * s, y + 60 * s, 130 * s, seg(t, 5.72, 6.25), '#ffffff', 'ЧИХ!'); this.cross(x, y + 40 * s, seg(t, 5.8, 6.0), 70); }
    // ---------- train approaching ----------
    if (t > 6.45 && t < 8.0) { const [x, y] = TP(0, 3.0, 0.5); this.speedLines(x, y, t, seg(t, 6.5, 6.8)); this.callout('ПОЕЗД', x, y, x - 180 * s, y + 430 * s, seg(t, 6.45, 6.75), { size: 72, color: '#ff5a3a', textCol: '#ffffff' }); this.tag('80 КМ/Ч', seg(t, 6.9, 7.1), '#ffffff', '#e8302a', 300); }
    // ---------- every second counts ----------
    if (t > 8.2 && t < 10.15) { const k = seg(t, 8.25, 8.5) * (1 - seg(t, 10.0, 10.15)); const left = Math.max(0, 15 - Math.floor((t - 8.25) * 2)); this.stopwatch(W * 0.76, H * 0.2, k, t, 8.25, `0:${String(left).padStart(2, '0')}`); const [x, y] = Hd(c.hero, 0.1); this.sweat(x + 40 * s, y + 40 * s, (t * 1.3) % 1, 1); }
    // ---------- step 1 ----------
    this.step(1, 'ПОКИНЬТЕ МАШИНУ', t, 10.18, 20.25);
    if (t > 11.2 && t < 11.75) { const [x, y] = P(c.hero.spine.localToWorld(V(0.1, 0.1, 0.25))); this.text('ЩЁЛК!', x + 150 * s, y - 40 * s, 62 * s, '#ffd21f', { scale: easeOutBack(seg(t, 11.22, 11.4), 2.4), rot: -0.1 }); }
    if (t > 12.55 && t < 14.15) { c.car.updateMatrixWorld(true); const [x, y] = P(c.car.localToWorld(V(1.6, 1.0, 0))); for (const tc of [12.55, 13.15, 13.72]) if (t > tc && t < tc + 0.45) this.text('ЧИХ...', x + (tc === 13.15 ? 120 : -60) * s, y - 120 * s - (t - tc) * 120 * s, 64 * s, '#ffffff', { scale: easeOutBack(seg(t, tc, tc + 0.15), 2.2), alpha: 1 - seg(t, tc + 0.3, tc + 0.45) });
      if (t > 13.4) { const [kx, ky] = P(c.car.localToWorld(V(0.78, 1.0, -0.2))); this.cross(kx, ky, seg(t, 13.4, 13.65), 60); this.stamp('НЕ ЗАВОДИТЕ!', seg(t, 13.45, 14.15), '#e8302a', 0.27, 96); } }
    if (t > 14.3 && t < 14.95) { const [x, y] = Hd(c.hero, 0.25); this.exclaim(x, y, seg(t, 14.3, 14.55), 0.8); }
    // passengers: green checks over each head as they get out
    if (t > 15.4 && t < 17.95) { for (const [ch, t0] of [[c.kid, 15.7], [c.wife, 16.0], [c.hero, 15.45]]) if (t > t0) { const [x, y] = Hd(ch, 0.15); this.check(x, y - 30 * s, seg(t, t0, t0 + 0.3), 34); } }
    if (t > 16.74 && t < 17.95) { const [x, y] = Hd(c.hero, 0.3); if (t < 17.2) this.question(x + 30 * s, y - 20 * s, seg(t, 16.74, 17.2), 0.8); const [tx, ty] = Hd(c.tesha, 0.2); this.bubble('Я ВСЁ СЛЫШУ!', tx - 40 * s, ty - 60 * s, seg(t, 16.95, 17.15) * (1 - seg(t, 17.85, 17.95)), 1);
      this.tag('ДАЖЕ ТЁЩУ', seg(t, 17.18, 17.4), '#ffffff', '#7a3a9a', 430); if (t > 17.75) { const [kx, ky] = Hd(c.tesha, 0.15); this.check(kx, ky - 30 * s, seg(t, 17.75, 17.95), 34); } }
    // ---------- braking distance ----------
    if (t > 18.0 && t < 20.25) { const k = seg(t, 18.1, 18.9) * (1 - seg(t, 20.05, 20.25)); const a = TP(0, 0.4, 0.5), b = P(V(0, 0.45, -1.7 + 6)); this.ruler([a[0] + 90 * s, a[1]], [b[0] + 200 * s, b[1]], k, '', '#ffd21f');
      if (t > 19.28) this.title('> 1 КМ', H * 0.11, seg(t, 19.28, 19.5) * (1 - seg(t, 20.05, 20.25)), 150, '#ffd21f', 'ТОРМОЗНОЙ ПУТЬ');
      if (t > 18.32) { const [x, y] = TP(0, 4.6, -30); this.callout('ГРУЖЁНЫЙ — 5000 Т', x, y, x - 60 * s, y - 230 * s, seg(t, 18.32, 18.6) * (1 - seg(t, 19.2, 19.35)), { size: 46 }); }
      const [sx, sy] = TP(0.8, 0.5, -3); this.text('СКРИИИ!', sx - 40 * s, sy + 70 * s, 50 * s, '#ffb03a', { scale: 0.9 + 0.1 * Math.sin(t * 30), rot: 0.08, alpha: seg(t, 18.0, 18.2) * (1 - seg(t, 19.1, 19.28)) }); }
    // ---------- step 2: run at an angle towards the train ----------
    this.step(2, 'БЕГИТЕ ПОД УГЛОМ', t, 20.3, 26.15);
    if (t > 20.9 && t < 22.95) { const k = seg(t, 20.9, 21.5) * (1 - seg(t, 22.8, 22.95)); const pts = [P(V(-2.6, 0.1, -0.3)), P(V(-3.4, 0.1, -0.35)), P(V(-8.4, 0.1, -7.4))].map((q) => [q[0], q[1]]); this.arrow(pts, k, '#7ed957', 18, t * 1.2);
      const tr = P(V(0, 0.2, -16)); const o = P(V(-2.4, 0.1, -1.7)); if (t > 21.22) this.arrow([[o[0], o[1]], [tr[0] + 30 * s, tr[1] + 60 * s]], seg(t, 21.22, 21.7) * (1 - seg(t, 22.8, 22.95)), '#ffffff', 10);
      if (t > 21.66) { const [x, y] = TP(0, 4.4, 0.5); this.callout('ПОЕЗД', x, y, x - 120 * s, y + 160 * s, seg(t, 21.66, 21.9) * (1 - seg(t, 22.8, 22.95)), { size: 52, color: '#ff5a3a', textCol: '#fff' }); }
      if (t > 22.02) { const a0 = Math.atan2(tr[1] - o[1], tr[0] - o[0]), a1 = Math.atan2(pts[2][1] - o[1], pts[2][0] - o[0]); this.angleArc([o[0], o[1]], a0, a1, 150 * s, seg(t, 22.02, 22.5) * (1 - seg(t, 22.8, 22.95)), '45°'); }
      if (t > 22.38) { this.callout('ОТ ПУТЕЙ', pts[2][0], pts[2][1], pts[2][0] - 40 * s, pts[2][1] + 190 * s, seg(t, 22.38, 22.65) * (1 - seg(t, 22.8, 22.95)), { size: 50, color: '#7ed957' }); } }
    // ---------- debris zone + crash ----------
    if (t > 23.3 && t < 26.15) { const k = seg(t, 23.4, 23.8) * (1 - seg(t, 25.9, 26.15)); const O = V(0, 0.4, -1.7); const zp = [O, V(-7.5, 0.05, 13), V(7.5, 0.05, 13)].map((v) => { const q = P(v); return [q[0], q[1]]; }); this.zone(zp, k, t);
      if (t > 23.94) { const q = P(V(-3.0, 0.1, 7)); this.callout('ОБЛОМКИ', q[0], q[1], q[0] + 60 * s, q[1] - 260 * s, seg(t, 23.94, 24.2) * (1 - seg(t, 25.9, 26.15)), { size: 56, color: '#ff5a3a', textCol: '#fff' }); } }
    if (t > 24.25 && t < 25.2) { const [x, y] = P(V(0, 2.0, -1.0)); this.burst(x, y, 230 * s, seg(t, 24.25, 25.2), '#ffd21f', 'БА-БАХ!'); }
    if (t > 25.3 && t < 26.2) { for (const ch of [c.hero, c.wife, c.kid, c.tesha]) { const [x, y] = Hd(ch, 0.15); this.check(x, y - 30 * s, seg(t, 25.3, 25.55), 30); } this.tag('ВСЕ ЦЕЛЫ!', seg(t, 25.4, 25.65), '#111', '#7ed957', 430); }
    // ---------- step 3: call 112 ----------
    this.step(3, 'ЗВОНИТЕ 112', t, 26.2, 34.45);
    if (t > 26.7 && t < 29.45) { const k = seg(t, 26.7, 26.95) * (1 - seg(t, 29.25, 29.45)); this.phoneUI(t, k, [27.2, 27.42, 27.62], 27.85); if (t > 28.1) { const [x, y] = Hd(c.hero, 0.1); this.bubble('АЛЛО! ПЕРЕЕЗД!', clamp(x + 40 * s, 260 * s, W - 260 * s), clamp(y - 90 * s, 330 * s, H * 0.3), seg(t, 28.1, 28.3), 1); } }
    // ---------- wreck, fire brigade ----------
    if (t > 30.5 && t < 31.6) { const [x, y] = P(c.LAND.clone().add(V(0, 1.6, 0))); this.callout('ВАШ АВТОМОБИЛЬ', x, y, x + 60 * s, y - 330 * s, seg(t, 30.55, 30.85), { size: 52 }); if (t > 30.96) this.stamp('НЕ СПАСТИ', seg(t, 30.96, 31.6), '#555555', 0.27, 92, 0.08); }
    if (t > 31.6 && t < 32.9) { c.truck.updateMatrixWorld(true); const [x, y] = P(c.truck.localToWorld(V(1.0, 3.4, 0))); this.callout('ПОЖАРНЫЕ 112', x, y, x + 60 * s, y - 240 * s, seg(t, 31.62, 31.9), { size: 52, color: '#ff5a3a', textCol: '#fff' }); }
    if (t > 32.98 && t < 33.6) { const [x, y] = P(c.LAND.clone().add(V(0, 1.4, 0))); this.callout('ПОЖАР', x, y, x - 140 * s, y - 280 * s, seg(t, 32.98, 33.2), { size: 62, color: '#ff9a3a' }); }
    if (t > 33.6 && t < 34.45) { const [x, y] = P(V(0, 0.5, 6.3)); this.check(x, y - 60 * s, seg(t, 33.96, 34.2), 50); this.callout('ПУТИ СВОБОДНЫ', x, y, x + 120 * s, y - 300 * s, seg(t, 33.7, 33.95), { size: 50, color: '#7ed957' }); }
    // ---------- final ----------
    if (t > 34.55 && t < 36.3) this.title('ЗАПОМНИТЕ:', H * 0.1, seg(t, 34.55, 34.8) * (1 - seg(t, 36.1, 36.3)), 100, '#ffffff');
    if (t > 35.12 && t < 36.5) { c.car2.updateMatrixWorld(true); const [x, y] = P(c.car2.localToWorld(V(0, 2.4, 0))); this.callout('МАШИНУ — КУПИТЕ', x, y, x + 140 * s, y - 220 * s, seg(t, 35.15, 35.45) * (1 - seg(t, 36.3, 36.5)), { size: 50, color: '#7ed957' }); }
    if (t > 36.3 && t < 37.6) { const k = seg(t, 36.34, 36.6) * (1 - seg(t, 37.4, 37.6)); this.heart(W / 2, H * 0.17, 120 * s * easeOutBack(clamp(k * 2), 2.2) * (1 + 0.06 * Math.sin(t * 14)), k); this.text('1', W / 2, H * 0.155, 110 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2), 2.2) }); this.title('ЖИЗНЬ — ОДНА', H * 0.27, seg(t, 36.86, 37.1) * (1 - seg(t, 37.4, 37.6)), 92, '#ffffff'); }
    if (t > 37.5) { this.title('НЕ РИСКУЙТЕ!', H * 0.11, seg(t, 37.5, 37.8), 124, '#ffd21f'); if (t > 38.3) this.text('ПОДЕЛИСЬ С ТЕМИ, КТО ЗА РУЛЁМ', W / 2, H * 0.11 + 125 * s, 44 * s, '#ffffff', { scale: easeOutBack(seg(t, 38.3, 38.6), 2) }); }
    this.subtitles(t);
    this.end();
  }
}
