// Overlay for «Как выжить в метро»: word-by-word subtitles, plaques, stamps, steps «ШАГ N», lightning / voltage sign,
// pause & rewind marks, the chain «ОЧЕВИДЦЫ → МАШИНИСТ → ДИСПЕТЧЕР → ТОК ВЫКЛ», confetti.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';
import { M, DISP } from './metro_models.js';

const WORDS = [[0.0, "Если"], [0.34, "вы"], [0.52, "потеряли"], [0.84, "равновесие"], [1.48, "и"], [1.6, "упали"], [1.9, "на"], [2.02, "рельсы"], [2.26, "в"], [2.4, "метро,"], [2.88, "ни"], [2.92, "в"], [3.02, "коем"], [3.12, "случае"], [3.5, "не"], [3.76, "паникуйте."],
  [4.42, "Нельзя"], [4.72, "пытаться"], [5.1, "самостоятельно"], [5.78, "забраться"], [6.12, "обратно"], [6.42, "на"], [6.54, "платформу,"], [7.06, "ведь"], [7.22, "под"], [7.34, "платформой"], [7.8, "находится"], [8.16, "контактный"], [8.82, "рельс"], [9.06, "под"], [9.22, "большим"], [9.5, "напряжением,"],
  [10.14, "и"], [10.26, "если"], [10.46, "на"], [10.54, "него"], [10.72, "наступить,"], [11.2, "вы"], [11.3, "моментально"], [11.78, "получите"], [12.22, "смертельный"], [12.9, "удар"], [13.2, "тока,"], [13.58, "поэтому"], [13.94, "лучше"], [14.26, "сделайте"], [14.64, "так."],
  [14.9, "Громко"], [15.38, "зовите"], [15.66, "на"], [15.88, "помощь,"], [16.22, "привлекая"], [16.6, "к"], [16.64, "себе"], [16.78, "внимание."],
  [17.44, "Если"], [17.74, "поезда"], [18.14, "ещё"], [18.36, "не"], [18.54, "видно,"], [18.96, "двигайтесь"], [19.32, "вперёд"], [19.74, "по"], [19.92, "направлению"], [20.4, "его"], [20.62, "движения,"], [21.26, "ведь"], [21.4, "в"], [21.58, "конце"], [21.74, "станции"], [22.22, "он"], [22.4, "обязательно"], [22.92, "остановится."],
  [23.52, "Чаще"], [23.82, "всего"], [24.02, "там"], [24.18, "будет"], [24.42, "полосатая"], [24.98, "отметка,"], [25.44, "до"], [25.48, "которой"], [25.74, "поезд"], [26.14, "и"], [26.36, "доезжает."],
  [26.88, "Также"], [27.14, "осмотрите"], [27.52, "пути."], [27.84, "Почти"], [28.14, "на"], [28.26, "всех"], [28.44, "путях"], [28.7, "в"], [28.84, "метро"], [29.16, "есть"], [29.46, "специальный"], [30.0, "лоток"], [30.34, "между"], [30.58, "рельсами,"], [31.24, "куда"], [31.26, "в"], [31.4, "случае"], [31.72, "опасности"], [32.38, "вы"], [32.5, "можете"], [32.86, "лечь."],
  [33.24, "Важно,"], [33.8, "ложитесь"], [34.04, "лицом"], [34.4, "вниз"], [34.64, "и"], [34.86, "зажмите"], [35.22, "все"], [35.4, "длинные"], [35.78, "элементы"], [36.1, "одежды"], [36.46, "или"], [36.58, "волосы,"], [37.16, "чтобы"], [37.3, "поезд"], [37.6, "не"], [37.78, "зажевал"], [38.1, "их."],
  [38.34, "Когда"], [38.5, "поезд"], [38.78, "остановится,"], [39.48, "очевидцы"], [39.8, "расскажут"], [40.22, "о"], [40.38, "произошедшем"], [40.9, "машинисту,"], [41.54, "а"], [41.6, "он"], [41.72, "в"], [41.92, "свою"], [42.0, "очередь"], [42.34, "оповестит"], [42.8, "диспетчера,"],
  [43.54, "который"], [43.64, "отключит"], [44.08, "электричество"], [44.76, "на"], [44.9, "контактном"], [45.32, "рельсе,"], [45.82, "после"], [45.96, "чего"], [46.22, "уже"], [46.52, "сотрудники"], [46.9, "метро"], [47.22, "помогут"], [47.56, "вам"], [47.7, "выбраться."],
  [48.24, "И"], [48.38, "поздравляю,"], [48.86, "вы"], [49.0, "спасены."]];
const KEY = new Set(['равновесие', 'рельсы', 'метро,', 'паникуйте.', 'Нельзя', 'забраться', 'платформу,', 'контактный', 'рельс', 'напряжением,', 'наступить,', 'смертельный', 'тока,', 'Громко', 'зовите', 'помощь,', 'внимание.',
  'поезда', 'видно,', 'вперёд', 'направлению', 'движения,', 'конце', 'станции', 'остановится.', 'полосатая', 'отметка,', 'доезжает.', 'осмотрите', 'пути.', 'лоток', 'рельсами,', 'опасности', 'лечь.', 'Важно,', 'лицом', 'вниз',
  'зажмите', 'одежды', 'волосы,', 'зажевал', 'остановится,', 'очевидцы', 'машинисту,', 'диспетчера,', 'отключит', 'электричество', 'контактном', 'сотрудники', 'выбраться.', 'поздравляю,', 'спасены.']);

export class MetroHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 51.0, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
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
    const big = 1 - smooth(seg(intro, 0.55, 1)); const x = lerp(250 * s, this.W / 2, big), y = lerp(this.H * 0.062, this.H * 0.2, big); const sc = lerp(1, 1.8, big) * easeOutBack(clamp(intro * 4), 2.2) * out;
    if (sc <= 0) return; g.save(); g.translate(x, y); g.rotate(-0.04); g.scale(sc, sc); const S = 52 * s; g.font = `800 ${S}px Mont`; const str = 'ШАГ ' + n; const w = g.measureText(str).width + S * 1.0;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -S * 0.72 + 8 * s, w, S * 1.44, S * 0.4); g.fill();
    g.fillStyle = '#e8302a'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.72, w, S * 1.44, S * 0.4); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore();
    if (label) { const lk = seg(t, t0 + 0.25, t0 + 0.6) * out; if (lk > 0) { const lx = big > 0.01 ? x : x - 160 * s * sc; this.text(label, lx, y + 74 * s * sc, (big > 0.01 ? 40 : 34) * s, '#ffd21f', { scale: easeOutBack(clamp(lk * 2), 2) * lerp(1, 1.5, big), align: big > 0.01 ? 'center' : 'left' }); } }
  }
  cross(x, y, k, r = 50) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineCap = 'round'; for (const [w, c] of [[30, '#111'], [18, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  check(x, y, k, r = 60) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(6, 8, r, 0, 7); g.fill(); g.fillStyle = '#7ed957'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.lineCap = 'round'; g.lineWidth = 16; g.beginPath(); g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.5, -r * 0.35); g.stroke(); g.restore(); }
  ringDashed(x, y, rx, ry, t, k, col = '#ff3a2a') { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; for (const [w, c] of [[16 * s, '#111'], [9 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash([30 * s, 20 * s]); g.lineDashOffset = -t * 60 * s; g.beginPath(); g.ellipse(x, y, rx, ry * smooth(clamp(k * 1.5)), 0, 0, 7); g.stroke(); } g.restore(); }
  bubble(str, x, y, k, tail = [-1, 1], size = 46) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2); const S = size * s; g.save(); g.font = `800 ${S}px Mont`; let w = g.measureText(str).width + S * 1.2; const h = S * 1.8; x = clamp(x, w / 2 + 20 * s, this.W - w / 2 - 20 * s); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h * 0.45); g.fill(); g.stroke(); g.beginPath(); g.moveTo(tail[0] * w * 0.2, h / 2 - 3 * s); g.lineTo(tail[0] * w * 0.35, h / 2 + 40 * s * tail[1]); g.lineTo(tail[0] * w * 0.05, h / 2 - 3 * s); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(Math.min(tail[0] * w * 0.05, tail[0] * w * 0.2) + 4 * s, h / 2 - 10 * s, Math.abs(w * 0.15) - 8 * s, 12 * s);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore(); }
  boom(str, x, y, k, r = 150, col = '#ffd21f', tcol = '#e8302a') { if (k <= 0 || k >= 1) return; this.burst(x, y, r * this.s, k, col); const sc = easeOutBack(clamp(k * 4), 2.4) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1); this.text(str, x, y, r * 0.42 * this.s, tcol, { scale: sc, stroke: 0.14, rot: -0.1 }); }
  confetti(t, t0, k) { if (k <= 0) return; const g = this.g, W = this.W, H = this.H, s = this.s; const cols = ['#ffd21f', '#e8302a', '#3aa8ff', '#7ed957', '#ff8ad8']; for (let i = 0; i < 60; i++) { const u = (t - t0) * (0.35 + hash(i) * 0.3); if (u < 0) continue; const x = W * hash(i * 3) + Math.sin(t * 3 + i) * 30 * s, y = -40 * s + u * H * 0.9 + hash(i * 5) * 80 * s; if (y > H) continue; g.save(); g.globalAlpha = k; g.translate(x, y); g.rotate(t * 5 + i); g.fillStyle = cols[i % 5]; g.fillRect(-10 * s, -5 * s, 20 * s, 10 * s); g.restore(); } }
  speedLines(t, k) { if (k <= 0) return; const g = this.g, W = this.W, H = this.H, s = this.s; g.save(); g.globalAlpha = 0.45 * k; g.strokeStyle = '#fff'; g.lineCap = 'round';
    for (let i = 0; i < 20; i++) { const a = hash(i) * Math.PI * 2; const ph = (t * (2.2 + hash(i * 3) * 1.5) + hash(i * 7)) % 1; const r0 = (0.25 + ph * 0.7) * H * 0.6; const len = (80 + hash(i * 5) * 160) * s; g.lineWidth = (3 + hash(i) * 5) * s; const cx = W / 2, cy = H * 0.45;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len)); g.stroke(); } g.restore(); }
  // zigzag lightning between two screen points
  lightning(x0, y0, x1, y1, t, seed, w = 7, col = '#bfe6ff') { const g = this.g, s = this.s; const n = 7; const pts = []; for (let i = 0; i <= n; i++) { const u = i / n; const j = i === 0 || i === n ? 0 : (hash(seed * 13 + i + Math.floor(t * 20) * 3) - 0.5) * 60 * s; const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1; pts.push([x0 + dx * u - dy / L * j, y0 + dy * u + dx / L * j]); }
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; for (const [lw, c] of [[w * 2.4, '#111'], [w * 1.6, '#3a7aff'], [w * 0.7, col]]) { g.strokeStyle = c; g.lineWidth = lw * s; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); } g.restore(); }
  voltSign(x, y, k, label, col = '#ffd21f') { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.rotate(-0.06);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.moveTo(8, -100); g.lineTo(118, 96); g.lineTo(-102, 96); g.closePath(); g.fill();
    g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 12; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -108); g.lineTo(110, 86); g.lineTo(-110, 86); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#111'; g.beginPath(); g.moveTo(14, -58); g.lineTo(-30, 18); g.lineTo(2, 18); g.lineTo(-14, 70); g.lineTo(34, -6); g.lineTo(2, -6); g.closePath(); g.fill(); g.restore();
    if (label) this.text(label, x, y + 150 * s * sc, 84 * s, col === '#ffd21f' ? '#ffd21f' : '#7ed957', { scale: sc }); }
  chainIcon(x, y, k, label, col, icon, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(5, 7, 62, 0, 7); g.fill(); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 62, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#111'; g.strokeStyle = '#111'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
    if (icon === 'eye') { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 40, 24, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); }
    if (icon === 'cap') { g.fillStyle = '#2a3a5a'; g.beginPath(); g.roundRect(-36, -28, 72, 30, 10); g.fill(); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.ellipse(0, 8, 44, 10, 0, 0, 7); g.fill(); g.fillStyle = '#d8b040'; g.beginPath(); g.arc(0, -14, 8, 0, 7); g.fill(); g.fillStyle = '#f2c49b'; g.beginPath(); g.arc(0, 30, 18, 0, Math.PI); g.fill(); }
    if (icon === 'headset') { g.beginPath(); g.arc(0, 6, 30, Math.PI, 0); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.roundRect(-40, 0, 16, 30, 6); g.fill(); g.beginPath(); g.roundRect(24, 0, 16, 30, 6); g.fill(); g.beginPath(); g.moveTo(-32, 30); g.quadraticCurveTo(-20, 46, 4, 44); g.stroke(); }
    if (icon === 'bolt') { g.fillStyle = '#ffd21f'; g.beginPath(); g.moveTo(10, -44); g.lineTo(-22, 8); g.lineTo(2, 8); g.lineTo(-10, 46); g.lineTo(24, -8); g.lineTo(0, -8); g.closePath(); g.fill(); g.lineWidth = 5; g.stroke(); if (k > 0.5) { g.strokeStyle = '#e8302a'; g.lineWidth = 11; g.beginPath(); g.moveTo(-40, -40); g.lineTo(40, 40); g.stroke(); } }
    g.restore(); this.text(label, x, y + 88 * s * sc, 30 * s, '#ffffff', { scale: sc, stroke: 0.2 }); }
  arrowH(x0, y0, x1, y1, k, col = '#ffd21f') { if (k <= 0) return; const g = this.g, s = this.s; const u = smooth(clamp(k * 2)); const xe = lerp(x0, x1, u), ye = lerp(y0, y1, u); g.save(); g.lineCap = 'round'; for (const [w, c] of [[14 * s, '#111'], [7 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(xe, ye); g.stroke(); }
    const a = Math.atan2(ye - y0, xe - x0); g.translate(xe, ye); g.rotate(a); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 4 * s; g.beginPath(); g.moveTo(14 * s, 0); g.lineTo(-12 * s, -13 * s); g.lineTo(-12 * s, 13 * s); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  arrowDown(x, y, len, k, col = '#ffd21f') { if (k <= 0) return; const g = this.g, s = this.s; const a = clamp(k * 3); g.save(); g.globalAlpha = a; g.translate(x, y + Math.sin(k * 20) * 6 * s); g.lineCap = 'round'; for (const [w, c] of [[16 * s, '#111'], [8 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(0, -len); g.lineTo(0, -10 * s); g.stroke(); }
    g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.moveTo(0, 8 * s); g.lineTo(-20 * s, -20 * s); g.lineTo(20 * s, -20 * s); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  pause(t, k) { if (k <= 0) return; const g = this.g, s = this.s; const on = Math.sin(t * 9) > -0.3; if (!on) return; g.save(); g.globalAlpha = k; g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; for (const x of [70, 120]) { g.beginPath(); g.roundRect(x * s, 70 * s, 34 * s, 100 * s, 8 * s); g.fill(); g.stroke(); } g.restore(); this.text('ПАУЗА', 300 * s, 122 * s, 64 * s, '#ffffff', { alpha: k }); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); const u = V(0, (0.3 + up), 0).applyQuaternion(ch.head.getWorldQuaternion(new THREE.Quaternion())).multiplyScalar(ch.group.scale.y); return P(v.add(u)); };
    const Wp = (o, lx = 0, ly = 0, lz = 0) => { o.updateMatrixWorld(true); return P(o.localToWorld(V(lx, ly, lz))); };
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const H = c.hero;
    // ---- hook ----
    { const k = win(0.25, 2.6); if (k > 0) { this.text('УПАЛИ', W / 2, Hh * 0.085, 104 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('НА РЕЛЬСЫ?!', W / 2, Hh * 0.085 + 108 * s, 112 * s, '#ff5a4a', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17, rot: -0.03 }); } }
    if (t > 0.05 && t < 0.85) { const [x, y] = Hd(H, 0.45); this.exclaim(x + 130 * s, Math.max(y, Hh * 0.21), seg(t, 0.05, 0.35), 1.0); }
    { const k = seg(t, 1.6, 2.2); if (k > 0 && k < 1) { const [x, y] = Hd(H, -0.2); this.boom('БАМ!', x, y, k, 150, '#ffffff'); } }
    if (t > 1.75 && t < 2.6) { const [x, y] = Hd(H, 0.0); this.dizzy(x, y, t, seg(t, 1.75, 2.0)); }
    { const k = win(2.7, 3.5, 0.02); if (k > 0) { const [x, y] = Hd(H, 0.5); this.bubble('А-А-А-А!', x + 120 * s, y - 40 * s, k, [-1, 1], 52); this.sweat(x, y + 60 * s, (t * 2) % 1, 1); this.sweat(x, y + 60 * s, (t * 2 + 0.5) % 1, -1); } }
    if (t >= 3.5 && t < 4.25) { const k = seg(t, 3.5, 3.6); const [x, y] = Hd(H, 0.5); this.bubble('А-А-А-А!', x + 120 * s, y - 40 * s, 1, [-1, 1], 52); this.pause(t, 1); this.stamp('НЕ ПАНИКУЙТЕ!', k, '#e8302a', 0.62, 100, -0.08); }
    // ---- don't climb ----
    { const k = win(4.6, 7.0); if (k > 0) { this.stamp('НЕ ЛЕЗЬТЕ НАВЕРХ!', k, '#e8302a', 0.12, 78, -0.05); } }
    { const k = win(5.4, 7.0); if (k > 0) { const [x0, y0] = Hd(H, 0.2); const [x1, y1] = P(V(M.XS * 0 + -10, M.PY + 1.2, -2.6)); this.arrowDashed([[x0, y0], [lerp(x0, x1, 0.5) + 40 * s, lerp(y0, y1, 0.5)], [x1, y1]], t, k, '#ffffff'); this.cross(lerp(x0, x1, 0.6), lerp(y0, y1, 0.6), seg(t, 5.9, 6.2), 55); } }
    // ---- contact rail ----
    { const k = win(8.1, 10.65); if (k > 0) { const [x, y] = P(V(-10.45, M.CRY, M.CRZ)); this.callout('КОНТАКТНЫЙ РЕЛЬС', x, y, W * 0.5, Hh * 0.6, k, { size: 52 }); } }
    if (c.volt > 0.05 && ((t > 7.7 && t < 10.75) || (t > 44.76 && t < 45.5))) { const cx = t > 44 ? 2.0 : -10.2; for (let i = 0; i < 3; i++) { const xa = cx - 1.0 + i * 0.8 + hash(Math.floor(t * 8) + i) * 0.4; const [x0, y0] = P(V(xa, M.CRY + 0.02, M.CRZ + 0.03)); const [x1, y1] = P(V(xa + 0.25, M.CRY + 0.28, M.CRZ + 0.12)); if (Math.floor(t * 12 + i) % 3) this.lightning(x0, y0, x1, y1, t, i, 5 * c.volt); } }
    { const k = win(9.22, 10.7); if (k > 0) this.voltSign(W * 0.5, Hh * 0.2, k, '825 ВОЛЬТ'); }
    { const k = win(10.14, 10.85, 0.05); if (k > 0) { const [x, y] = Wp(H.feet[0], 0, 0.1, 0); this.arrowDown(x, y - 40 * s, 120 * s, k, '#ff5a4a'); } }
    { const k = seg(t, 10.74, 11.45); if (k > 0 && k < 1) { const [x, y] = Wp(H.feet[0]); this.boom('БЗЗЗТ!', x, y - 80 * s, k, 200, '#bfe6ff', '#1a4ad8'); } }
    if (ts > 10.76 && ts < 12.95 && t < 13.58) { const [hx, hy] = Hd(H, 0.0); for (let i = 0; i < 4; i++) { const a = i * 1.57 + t * 3; if (Math.floor(t * 15 + i) % 2) this.lightning(hx + Math.cos(a) * 90 * s, hy + Math.sin(a) * 120 * s, hx + Math.cos(a) * 200 * s, hy + Math.sin(a) * 260 * s, t, i + 9, 5); } }
    { const k = win(12.22, 13.56, 0.05); if (k > 0) this.stamp('СМЕРТЕЛЬНО!', k, '#e8302a', 0.15, 104, -0.1); }
    // ---- rewind → what to do ----
    if (t > 13.58 && t < 14.3) this.text('◀◀ ПЕРЕМОТКА', W / 2, Hh * 0.47, 80 * s, '#ffffff', { alpha: Math.sin(t * 30) > -0.3 ? 1 : 0.4 });
    { const k = win(14.3, 14.88, 0.08); if (k > 0) { this.title('ЧТО ДЕЛАТЬ?', Hh * 0.12, k, 100, '#ffd21f'); const [x, y] = Hd(H, 0.55); this.question(x + 90 * s, y, seg(t, 14.35, 14.7), 0.9); } }
    // ---- step 1: call for help ----
    this.step(1, 'ЗОВИТЕ НА ПОМОЩЬ', t, 14.9, 17.4);
    { const k = win(15.38, 17.38); if (k > 0) { const [x, y] = Hd(H, 0.5); this.bubble('ПОМОГИТЕ!', x + 40 * s, y - 70 * s, k, [-1, 1], 58); const [mx, my] = Hd(H, -0.45); this.ringWaves(mx, my, t, k * 0.8); } }
    for (const [ch, i] of [[c.P1, 0], [c.P2, 1], [c.P3, 2]]) { const k = win(16.3 + i * 0.12, 17.38); if (k > 0) { const [x, y] = Hd(ch, 0.4); this.exclaim(x, y, k, 0.7); } }
    // ---- step 2: go in the direction of travel ----
    this.step(2, 'ИДИТЕ ПО ХОДУ ПОЕЗДА', t, 17.44, 26.85);
    { const k = win(17.95, 18.95); if (k > 0) { this.check(W * 0.5, Hh * 0.36, k, 70); this.text('ПОЕЗДА НЕТ', W * 0.5, Hh * 0.36 + 120 * s, 76 * s, '#7ed957', { scale: easeOutBack(clamp(k * 2.5), 2) }); } }
    { const k = win(19.4, 21.25); if (k > 0) { const hx = H.group.position.x; const pts = []; for (let i = 0; i <= 6; i++) { const [x, y] = P(V(hx + 0.6 + i * 0.7, M.BED + 0.02, 0.0)); pts.push([x, y]); } this.arrowDashed(pts, t * 2, k, '#ffd21f'); const [lx, ly] = P(V(hx + 2.2, M.BED + 0.02, 0.0)); this.text('ПО ХОДУ ПОЕЗДА', lx, ly - 70 * s, 50 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5), 2) }); } }
    { const k = win(21.9, 23.45); if (k > 0) { const [x, y] = P(V(M.X1, 3.6, -0.1)); this.callout('КОНЕЦ СТАНЦИИ', x, y, W * 0.55, Hh * 0.22, k, { size: 54 }); if (t > 22.92) { const [sx, sy] = P(V(0.0, M.BED + 0.5, 0)); this.check(sx, sy - 40 * s, seg(t, 22.92, 23.2), 52); } } }
    { const k = win(24.0, 26.25); if (k > 0) { const [x, y] = P(V(0.0, M.PY + 2.2, M.PE - 0.45)); this.ringDashed(x, y, 120 * s, 120 * s, t, k, '#ffd21f'); this.callout('ПОЛОСАТАЯ ОТМЕТКА', x, y + 120 * s, W * 0.45, Hh * 0.6, seg(t, 24.42, 24.8) * (1 - seg(t, 26.0, 26.25)), { size: 50 }); } }
    { const k = win(26.2, 26.86, 0.06); if (k > 0) { const [x, y] = P(V(0.0, M.BED, 1.4)); this.callout('ДО СЮДА ДОЕЗЖАЕТ ПОЕЗД', x, y, W * 0.5, Hh * 0.3, k, { size: 44 }); } }
    // ---- step 3: inspect the track → tray ----
    this.step(3, 'ОСМОТРИТЕ ПУТИ', t, 26.88, 33.15);
    { const k = win(30.0, 31.35); if (k > 0) { const [x, y] = P(V(M.XS - 0.05, M.TRY + 0.25, 0)); this.ringDashed(x, y, 120 * s, 90 * s, t, k, '#7ed957'); this.callout('ЛОТОК', x, y - 90 * s, W * 0.5, Hh * 0.62, seg(t, 30.0, 30.3) * (1 - seg(t, 31.1, 31.35)), { size: 62, color: '#7ed957' });
      if (t > 30.34) for (const sz of [-1, 1]) { const [rx, ry] = P(V(M.XS - 0.05, 0.05, sz * M.RAIL)); this.arrowDown(rx, ry - 20 * s, 90 * s, seg(t, 30.34, 30.6) * (1 - seg(t, 31.1, 31.35)), '#ffffff'); } } }
    { const k = win(31.4, 32.9); if (k > 0) { const xh = c.xh; const [x, y] = P(V(xh + 0.3, 1.6, 0)); if (y > 0 && y < Hh) { this.exclaim(x, y - 120 * s, k, 0.9); this.text('ПОЕЗД!', x, y - 300 * s, 70 * s, '#ff5a4a', { scale: easeOutBack(clamp(k * 2.5), 2) }); } } }
    // ---- face down, hold long clothes / hair ----
    { const k = win(33.24, 33.95, 0.08); if (k > 0) this.stamp('ВАЖНО!', k, '#e8302a', 0.15, 110, -0.08); }
    { const k = win(34.04, 36.4); if (k > 0) { this.title('ЛИЦОМ ВНИЗ', Hh * 0.15, k, 88, '#ffffff'); this.check(W * 0.5, Hh * 0.15 + 110 * s, seg(t, 34.4, 34.7), 46); } }
    { const k = win(35.0, 36.45); if (k > 0) { const sc = H.spine.children.find((o) => o.userData.segs); const sg = sc.userData.segs[2]; const [x, y] = Wp(sg, 0, -0.15, 0); this.callout('ШАРФ', x, y, W * 0.3, Hh * 0.62, k, { size: 54 }); } }
    { const k = win(36.58, 37.3); if (k > 0) { const pn = H.head.children.find((o) => o.userData.segs); const [x, y] = Wp(pn.userData.segs[2]); this.callout('ВОЛОСЫ', x, y, W * 0.68, Hh * 0.6, k, { size: 54 }); } }
    if (c.sec && c.trv > 0.3 && c.xh > -16) this.speedLines(t, clamp(c.trv / 4) * (c.xh > -10 ? 1 : 0.5));
    { const k = seg(t, 37.25, 37.95); if (k > 0 && k < 1) this.boom('ВЖУХ!', W * 0.7, Hh * 0.28, k, 170, '#ffffff', '#1a4ad8'); }
    { const k = win(38.9, 39.55, 0.06); if (k > 0) this.stamp('ЦЕЛ!', k, '#2a9a3a', 0.2, 120, -0.1); }
    // ---- chain: witnesses → driver → dispatcher → power off ----
    { const k = win(39.48, 45.6); if (k > 0) { const y = Hh * 0.11; const xs = [W * 0.14, W * 0.38, W * 0.62, W * 0.86];
        const items = [[39.48, 'ОЧЕВИДЦЫ', '#ffd21f', 'eye'], [40.9, 'МАШИНИСТ', '#8ad0ff', 'cap'], [42.8, 'ДИСПЕТЧЕР', '#ffb07a', 'headset'], [44.08, 'ТОК ВЫКЛ', '#7ed957', 'bolt']];
        items.forEach(([t0, lab, col, ic], i) => { const ki = seg(t, t0, t0 + 0.35) * k; if (i > 0 && ki > 0) this.arrowH(xs[i - 1] + 70 * s, y, xs[i] - 72 * s, y, seg(t, t0 - 0.1, t0 + 0.3) * k, '#ffffff'); this.chainIcon(xs[i], y, ki, lab, col, ic, t); }); } }
    { const k = win(39.95, 41.0); if (k > 0) { const [x, y] = Hd(c.P1, 0.5); this.callout('ОЧЕВИДЦЫ', x, y, W * 0.3, Hh * 0.3, k, { size: 50 }); } }
    { const k = win(40.2, 40.95); if (k > 0) { const [x, y] = Hd(c.P2, 0.6); this.bubble('ТАМ ЧЕЛОВЕК!', x + 60 * s, y - 60 * s, k, [-1, 1], 44); } }
    { const k = win(40.0, 42.0); if (k > 0) { let [x, y] = P(V(-0.2, 0.1, 0)); x = Math.max(x, 130 * s); this.arrowDown(x, y - 30 * s, 110 * s, k, '#ffd21f'); this.text('ВЫ ТУТ', x, y - 190 * s, 46 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2) }); } }
    { const k = win(40.9, 42.75); if (k > 0) { const [x, y] = Hd(c.drv, 0.4); this.callout('МАШИНИСТ', x, y, W * 0.68, Hh * 0.3, k, { size: 50, color: '#8ad0ff' }); if (t > 41.6) { const [mx, my] = Hd(c.drv, -0.45); this.ringWaves(mx, my, t, seg(t, 41.6, 41.8)); } } }
    { const k = win(42.85, 44.72); if (k > 0) { const [x, y] = Hd(c.dsp, 0.45); this.callout('ДИСПЕТЧЕР', x, y, W * 0.35, Hh * 0.3, k, { size: 50, color: '#ffb07a' }); } }
    { const k = seg(t, 43.68, 44.3); if (k > 0 && k < 1) { const [x, y] = P(V(DISP.x + 1.45, DISP.y + 1.55, DISP.z - 1.7)); this.boom('ЩЁЛК!', x, y - 60 * s, k, 140, '#ffffff'); } }
    { const k = win(44.1, 44.74, 0.05); if (k > 0) this.stamp('ТОК ОТКЛЮЧЁН', k, '#2a9a3a', 0.62, 76, -0.06); }
    { const k = win(44.8, 45.8); if (k > 0) { const off = t > 45.25; this.voltSign(W * 0.5, Hh * 0.27, k, off ? '0 ВОЛЬТ' : '825 ВОЛЬТ', off ? '#7ed957' : '#ffd21f'); if (off) this.check(W * 0.5 + 170 * s, Hh * 0.22, seg(t, 45.3, 45.6), 50); } }
    // ---- staff ----
    { const k = win(46.5, 47.6); if (k > 0) { const [x, y] = Hd(c.S2, 0.4); this.callout('СОТРУДНИКИ МЕТРО', x, y, W * 0.5, Hh * 0.2, k, { size: 48, color: '#7ab0ff' }); } }
    // ---- outro ----
    { const k = win(48.3, 51.6); if (k > 0) { this.title('ПОЗДРАВЛЯЮ,', Hh * 0.085, k, 78, '#ffffff'); this.title('ВЫ СПАСЕНЫ!', Hh * 0.085 + 96 * s, seg(t, 48.9, 49.2), 100, '#ffd21f'); this.confetti(t, 48.4, k); } }
    { const k = win(49.8, 51.6); if (k > 0) this.stamp('СПАСЁН!', k, '#2a9a3a', 0.3, 110, -0.12); }
    this.subtitles(t); this.end();
  }
}
