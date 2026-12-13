// Overlay for «Умный солдат»: word-by-word subtitles, hook title, stamps, sound words, callouts, «?» over the comrades,
// anger marks, lightbulb, mirror mask with a crosshair, speed lines for the bullet chase, finale title + confetti.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, 'Этот'], [0.32, 'солдат'], [0.74, 'согнул'], [1.08, 'ствол'], [1.34, 'своего'], [1.62, 'ружья,'],
  [2.28, 'и'], [2.34, 'товарищи'], [2.76, 'не'], [3.02, 'понимали,'], [3.5, 'для'], [3.6, 'чего'], [3.68, 'он'], [3.8, 'это'], [4.0, 'сделал.'],
  [4.3, 'А'], [4.44, 'сержант'], [4.9, 'начал'], [5.18, 'злобно'], [5.56, 'кричать:'], [5.88, '«Что'], [6.12, 'ты'], [6.34, 'натворил?'],
  [6.88, 'Это'], [7.14, 'было'], [7.44, 'наше'], [8.0, 'последнее'], [8.52, 'оружие!»'],
  [9.22, 'Но'], [9.38, 'наш'], [9.6, 'солдат'], [9.98, 'лишь'], [10.14, 'попросил'], [10.6, 'немного'], [11.02, 'подождать.'],
  [11.58, 'И'], [11.76, 'тогда'], [11.94, 'сержант'], [12.32, 'рассказал,'], [12.84, 'что'], [12.94, 'каждый,'], [13.36, 'кто'], [13.46, 'попытался'], [13.94, 'высунуться'], [14.44, 'из-за'], [14.7, 'угла,'],
  [15.24, 'сразу'], [15.42, 'же'], [15.66, 'получил'], [15.96, 'пулю'], [16.24, 'от'], [16.42, 'вражеского'], [16.84, 'пулемётчика.'],
  [17.48, 'Враг'], [17.86, 'смог'], [18.04, 'занять'], [18.34, 'удобную'], [18.86, 'позицию,'], [19.42, 'и'], [19.5, 'мы'], [19.76, 'полностью'], [20.24, 'под'], [20.36, 'его'], [20.58, 'контролем.'],
  [20.94, 'Но'], [21.1, 'наш'], [21.28, 'солдат'], [21.74, 'знал,'], [22.18, 'как'], [22.3, 'перехитрить'], [22.74, 'этого'], [22.98, 'пулемётчика.'],
  [23.54, '«Видите,'], [24.16, 'ствол'], [24.36, 'от'], [24.5, 'ружья'], [24.86, '—'], [24.94, 'это'], [25.04, 'просто'], [25.24, 'труба,'], [25.58, 'как'], [25.68, 'шланг'], [26.1, 'для'], [26.24, 'полива.'],
  [26.58, 'Его'], [26.78, 'можно'], [27.04, 'согнуть,'], [27.52, 'а'], [27.6, 'пуля'], [27.78, 'всё'], [27.96, 'равно'], [28.16, 'полетит'], [28.52, 'туда,'], [28.76, 'куда'], [28.88, 'направлен'], [29.28, 'конец»,'],
  [29.62, '—'], [29.7, 'сказал'], [30.04, 'наш'], [30.18, 'солдат.'],
  [30.58, 'Потом'], [30.86, 'солдат'], [31.18, 'показал'], [31.54, 'только'], [31.8, 'кончик'], [32.14, 'ствола'], [32.48, 'из-за'], [32.72, 'стены,'],
  [33.1, 'а'], [33.18, 'с'], [33.26, 'помощью'], [33.54, 'маленького'], [34.0, 'зеркальца'], [34.54, 'он'], [34.74, 'прицелился'], [35.26, 'точно'], [35.66, 'во'], [35.82, 'врага.'],
  [36.18, 'Пулемётчик'], [36.64, 'даже'], [36.84, 'не'], [37.06, 'заметил'], [37.36, 'этого,'], [37.62, 'но'], [37.76, 'когда'], [37.98, 'произошёл'], [38.44, 'выстрел,'], [39.0, 'он'], [39.12, 'был'], [39.24, 'уже'], [39.46, 'повержен.'],
  [39.94, 'Так'], [40.12, 'и'], [40.28, 'появилась'], [40.6, 'винтовка'], [41.08, 'с'], [41.26, 'изогнутым'], [41.7, 'стволом.']].filter(([, w]) => w !== '—');
const KEY = new Set(['согнул', 'ствол', 'ружья,', 'товарищи', 'понимали,', 'сержант', 'злобно', 'кричать:', 'натворил?', 'последнее', 'оружие!»', 'подождать.', 'высунуться', 'угла,', 'пулю', 'вражеского', 'пулемётчика.',
  'удобную', 'позицию,', 'полностью', 'контролем.', 'перехитрить', 'ствол', 'труба,', 'шланг', 'полива.', 'согнуть,', 'пуля', 'конец»,', 'кончик', 'ствола', 'стены,', 'маленького', 'зеркальца', 'прицелился', 'точно', 'врага.',
  'заметил', 'выстрел,', 'повержен.', 'винтовка', 'изогнутым', 'стволом.']);

export class SoldierHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 42.8, subY: 0.785 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 86 * this.s; const w = p.words[0]; const disp = w.replace(/[.,!?:»«]+/g, '').replace(/^«/, '');
    this.text(disp, this.W / 2, this.H * this.subY, S, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  boom(str, x, y, k, r = 150, col = '#ffd21f', tc = '#e8302a') { if (k <= 0 || k >= 1) return; this.burst(x, y, r * this.s, k, col); const sc = easeOutBack(clamp(k * 4), 2.4) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1); this.text(str, x, y, r * 0.4 * this.s, tc, { scale: sc, stroke: 0.14, rot: -0.1 }); }
  check(x, y, k, r = 60) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(6, 8, r, 0, 7); g.fill(); g.fillStyle = '#7ed957'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.lineCap = 'round'; g.lineWidth = 16; g.beginPath(); g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.5, -r * 0.35); g.stroke(); g.restore(); }
  // anger mark (four red ticks)
  anger(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s * easeOutBack(clamp(k * 3), 2.5) * (1 + 0.12 * Math.sin(t * 18)); g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = 'round';
    for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2); for (const [w, c] of [[20, '#111'], [11, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(14, 14); g.quadraticCurveTo(22, 4, 40, 6); g.moveTo(14, 14); g.quadraticCurveTo(4, 22, 6, 40); g.stroke(); } g.restore(); } g.restore(); }
  steam(x, y, t, k, side = 1) { if (k <= 0) return; const g = this.g, s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 1.8 + i / 3) % 1; g.save(); g.globalAlpha = k * (1 - u) * 0.85; g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 4 * s; g.beginPath(); g.arc(x + side * (30 + u * 70 + i * 10) * s, y - u * 90 * s, (14 + u * 26) * s, 0, 7); g.fill(); g.stroke(); g.restore(); } }
  bulb(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s * easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y + Math.sin(t * 4) * 6 * this.s); g.scale(s, s);
    g.strokeStyle = '#111'; g.lineCap = 'round'; for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.42; g.lineWidth = 12; g.strokeStyle = '#111'; g.beginPath(); g.moveTo(Math.cos(a) * 78, Math.sin(a) * 78 - 10); g.lineTo(Math.cos(a) * 104, Math.sin(a) * 104 - 10); g.stroke(); g.lineWidth = 6; g.strokeStyle = '#ffd21f'; g.stroke(); }
    g.fillStyle = '#fff36a'; g.lineWidth = 9; g.strokeStyle = '#111'; g.beginPath(); g.arc(0, -10, 52, Math.PI * 0.8, Math.PI * 2.2); g.lineTo(20, 48); g.lineTo(-20, 48); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#9aa0a8'; g.beginPath(); g.roundRect(-22, 48, 44, 30, 6); g.fill(); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(-22, 58); g.lineTo(22, 58); g.moveTo(-22, 68); g.lineTo(22, 68); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(-20, -28, 10, 16, 0.5, 0, 7); g.fill(); g.restore(); }
  clock(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s * easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(6, 8, 62, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 62, 0, 7); g.fill(); g.stroke(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.lineWidth = 6; g.beginPath(); g.moveTo(Math.cos(a) * 46, Math.sin(a) * 46); g.lineTo(Math.cos(a) * 54, Math.sin(a) * 54); g.stroke(); }
    g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -30); g.stroke(); const a = t * 5; g.strokeStyle = '#e8302a'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * 44, -Math.cos(a) * 44); g.stroke(); g.restore(); }
  // mirror POV mask: round mirror with a metal rim, crosshair
  mirrorMask(t, k, lock) { if (k <= 0) return; const g = this.g, W = this.W, H = this.H, s = this.s; const cx = W / 2, cy = H * 0.43, R = W * 0.44;
    g.save(); g.globalAlpha = k; g.fillStyle = '#2a2a2e'; g.beginPath(); g.rect(0, 0, W, H); g.moveTo(cx + R, cy); g.arc(cx, cy, R, 0, Math.PI * 2, true); g.fill('evenodd');
    const gr = g.createRadialGradient(cx, cy, R * 0.6, cx, cy, R); gr.addColorStop(0, 'rgba(160,210,255,0)'); gr.addColorStop(1, 'rgba(160,210,255,0.25)'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.ellipse(cx - R * 0.45, cy - R * 0.5, R * 0.12, R * 0.3, 0.7, 0, 7); g.fill();
    g.lineWidth = 34 * s; g.strokeStyle = '#c8c8cc'; g.beginPath(); g.arc(cx, cy, R + 14 * s, 0, 7); g.stroke(); g.lineWidth = 8 * s; g.strokeStyle = '#111'; g.beginPath(); g.arc(cx, cy, R + 31 * s, 0, 7); g.stroke(); g.beginPath(); g.arc(cx, cy, R - 3 * s, 0, 7); g.stroke();
    // crosshair
    const col = lock > 0.5 ? '#ff3a2a' : '#ffffff'; const rr = lerp(140, 70, lock) * s; g.lineCap = 'round';
    for (const [w, c] of [[14 * s, '#111'], [7 * s, col]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.stroke(); g.beginPath(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(cx + dx * rr * 0.45, cy + dy * rr * 0.45); g.lineTo(cx + dx * rr * 1.5, cy + dy * rr * 1.5); } g.stroke(); }
    g.restore(); }
  speedLines(k, t) { if (k <= 0) return; const g = this.g, W = this.W, H = this.H, s = this.s; g.save(); g.globalAlpha = 0.55 * k; g.strokeStyle = '#fff'; g.lineCap = 'round';
    for (let i = 0; i < 26; i++) { const a = hash(i) * Math.PI * 2; const ph = (t * 2.6 + hash(i * 7)) % 1; const r0 = (0.32 + ph * 0.6) * H * 0.6, r1 = r0 + (60 + hash(i * 5) * 120) * s; g.lineWidth = (3 + hash(i) * 5) * s; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * r0, H * 0.45 + Math.sin(a) * r0); g.lineTo(W / 2 + Math.cos(a) * r1, H * 0.45 + Math.sin(a) * r1); g.stroke(); } g.restore(); }
  confetti(t, t0, k) { if (k <= 0) return; const g = this.g, W = this.W, H = this.H, s = this.s; const cols = ['#ffd21f', '#e8302a', '#3aa8ff', '#7ed957', '#ff8ad8']; for (let i = 0; i < 70; i++) { const u = (t - t0) * (0.35 + hash(i) * 0.3); if (u < 0) continue; const x = W * hash(i * 3) + Math.sin(t * 3 + i) * 30 * s, y = -40 * s + u * H * 0.9 + hash(i * 5) * 80 * s; if (y > H) continue; g.save(); g.globalAlpha = k; g.translate(x, y); g.rotate(t * 5 + i); g.fillStyle = cols[i % 5]; g.fillRect(-10 * s, -5 * s, 20 * s, 10 * s); g.restore(); } }
  label(str, x, y, k, col = '#ffffff', size = 60) { if (k <= 0) return; this.text(str, x, y, size * this.s, col, { scale: easeOutBack(clamp(k * 3), 2), stroke: 0.17 }); }

  draw(t, cam, c) {
    this.begin(); const s = this.s, W = this.W, Hh = this.H;
    const win = (a, b, fade = 0.2) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const at = (obj, x = 0, y = 0, z = 0) => { obj.updateMatrixWorld(true); return this.proj(obj.localToWorld(new THREE.Vector3(x, y, z)), cam); };
    const head = (ch, up = 0.75) => at(ch.head, 0, 0.3 + up, 0);
    // ---- hook ----
    { const k = win(0.1, 2.3, 0.15); if (k > 0) { this.text('ЗАЧЕМ ОН', W / 2, Hh * 0.1, 92 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('СОГНУЛ РУЖЬЁ?!', W / 2, Hh * 0.1 + 104 * s, 104 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.25), 2), stroke: 0.17, rot: -0.03 }); } }
    { const k = seg(t, 0.95, 1.55); this.boom('ХРЯСЬ!', clamp(c.bendPt[0], W * 0.3, W * 0.72), clamp(c.bendPt[1] - 170 * s, Hh * 0.28, Hh * 0.6), k, 140); }
    { const k = win(0.0, 2.1, 0.15); if (k > 0) this.text('ТРА-ТА-ТА!', W * 0.3, Hh * 0.33 + Math.sin(t * 30) * 4 * s, 58 * s, '#ff8a3a', { scale: easeOutBack(clamp(k * 3), 2), stroke: 0.2, rot: -0.12 }); }
    // ---- comrades puzzled ----
    for (const [ch, d] of [[c.comA, 0], [c.comB, 0.15]]) if (t > 2.35 && t < 4.35) { const [x, y] = head(ch, 0.45); this.question(x, y, seg(t, 2.35 + d, 2.8 + d) * (1 - seg(t, 4.15, 4.35)), 1.0); }
    // ---- sergeant ----
    if (t > 4.45 && t < 5.4) { const [x, y] = head(c.sarge, 0.4); this.exclaim(x, y, seg(t, 4.45, 4.75), 1.0); }
    if (t > 5.6 && t < 9.3) { const [x, y] = head(c.sarge, 0.35); this.anger(x + 90 * s, y - 10 * s, t, seg(t, 5.6, 5.9) * (1 - seg(t, 9.1, 9.3))); this.steam(x, y + 40 * s, t, seg(t, 5.8, 6.1) * (1 - seg(t, 9.0, 9.3)), -1); }
    { const k = win(6.3, 7.9, 0.15); if (k > 0) this.stamp('ЧТО ТЫ НАТВОРИЛ?!', k, '#e8302a', 0.14, 76, -0.05); }
    { const k = win(8.05, 9.2, 0.15); if (k > 0) this.stamp('ПОСЛЕДНЕЕ ОРУЖИЕ!', k, '#e8302a', 0.16, 76, -0.07); }
    // ---- «wait» ----
    { const k = win(9.6, 11.5, 0.2); if (k > 0) { this.clock(W * 0.76, Hh * 0.16, t, k); this.label('ПОДОЖДИ...', W * 0.4, Hh * 0.16, k, '#ffd21f', 74); } }
    // ---- flashback ----
    { const k = win(12.6, 17.45, 0.2); if (k > 0) this.label('КАК ЭТО БЫЛО', W / 2, Hh * 0.075, k, '#ffe8b0', 56); }
    if (t > 13.95 && t < 15.66) { const [x, y] = head(c.comA, 0.45); this.question(x, y, seg(t, 14.0, 14.3) * 0.9, 0.8); }
    { const k = seg(t, 15.66, 16.3); this.boom('ДЗЫНЬ!', W * 0.66, Hh * 0.3, k, 140, '#ffffff', '#111'); }
    if (t > 16.0 && t < 17.45) { const [x, y] = head(c.comA, 0.2); this.dizzy(x, y, t, seg(t, 16.0, 16.2)); }
    { const k = win(16.5, 17.5, 0.12); if (k > 0) this.text('ТРА-ТА-ТА!', W * 0.55, Hh * 0.3 + Math.sin(t * 30) * 4 * s, 76 * s, '#ff8a3a', { scale: easeOutBack(clamp(k * 3), 2), stroke: 0.2, rot: -0.1 }); }
    // ---- position & control ----
    { const k = win(17.7, 19.3, 0.15); if (k > 0) this.callout('УДОБНАЯ ПОЗИЦИЯ', c.nestPt[0], c.nestPt[1], W * 0.5, Hh * 0.2, seg(t, 17.7, 18.3), { size: 50 }); }
    { const k = win(19.8, 21.0, 0.12); if (k > 0) { this.stamp('ПОД КОНТРОЛЕМ!', k, '#e8302a', 0.15, 92, -0.06); this.callout('УКРЫТИЕ', c.safePt[0], c.safePt[1], W * 0.72, Hh * 0.62, seg(t, 20.1, 20.6), { size: 44, color: '#7ed957' }); } }
    // ---- idea ----
    { const k = win(21.6, 23.45, 0.15); if (k > 0) { const [x, y] = head(c.hero, 0.55); this.bulb(x + 10 * s, y - 40 * s, t, k); } }
    { const k = win(22.3, 23.45, 0.15); if (k > 0) this.label('ХИТРЫЙ ПЛАН', W / 2, Hh * 0.1, k, '#ffd21f', 84); }
    // ---- X-ray: tube ----
    { const k = win(23.8, 25.5, 0.15); if (k > 0) { this.label('РЕНТГЕН', W / 2, Hh * 0.08, k, '#7fd8ff', 60); this.callout('ПРОСТО ТРУБА', c.barrelMid[0], c.barrelMid[1], W * 0.5, Hh * 0.62, seg(t, 24.4, 25.0), { size: 52 }); } }
    // ---- hose ----
    { const k = win(25.9, 27.5, 0.15); if (k > 0) this.callout('ШЛАНГ', c.nozzle[0], c.nozzle[1], W * 0.75, Hh * 0.2, seg(t, 25.9, 26.4), { size: 50, color: '#7ed957' }); }
    { const k = seg(t, 27.08, 27.75); const [x, y] = c.sargeFace; this.boom('ПШШ!', x - 30 * s, y - 180 * s, k, 130, '#9ad8ff', '#1a4a8a'); }
    if (t > 27.2 && t < 29.6) { const [x, y] = head(c.sarge, 0.0); this.sweat(x - 40 * s, y + 20 * s, (t - 27.2) * 1.2, 1); this.sweat(x - 120 * s, y + 20 * s, (t - 27.0) * 1.2, -1); }
    // ---- bullet in the bent barrel ----
    { const k = win(27.7, 29.4, 0.15); if (k > 0) { this.label('РЕНТГЕН', W / 2, Hh * 0.08, k, '#7fd8ff', 60); const n = Math.max(2, Math.round(c.tubePts.length * smooth(seg(t, 27.7, 28.6)))); const pts = c.tubePts.slice(0, n); if (t > 28.5) pts.push(c.exitPt); this.arrowDashed(pts, t * 2, k, '#ffd21f'); } }
    { const k = seg(t, 28.55, 29.2); this.boom('ПИУ!', c.exitPt[0], c.exitPt[1] - 60 * s, k, 120, '#ffd21f', '#e8302a'); }
    { const k = win(28.6, 29.5, 0.12); if (k > 0) this.check(W * 0.8, Hh * 0.2, seg(t, 28.6, 28.9), 58); }
    // ---- only the tip ----
    { const k = win(31.9, 33.2, 0.15); if (k > 0) this.callout('ТОЛЬКО КОНЧИК', c.tip[0], c.tip[1], W * 0.5, Hh * 0.25, seg(t, 31.95, 32.5), { size: 52 }); }
    { const k = win(33.5, 34.6, 0.12); if (k > 0) this.callout('ЗЕРКАЛЬЦЕ', c.mirrorPt[0], c.mirrorPt[1], W * 0.35, Hh * 0.2, seg(t, 33.5, 34.0), { size: 52 }); }
    if (c.pov) { const k = Math.min(seg(t, 34.62, 34.8), 1 - seg(t, 35.95, 36.12)); this.mirrorMask(t, 1, smooth(seg(t, 35.2, 35.7))); if (t > 35.6) this.label('ЦЕЛЬ!', W / 2, Hh * 0.43 + W * 0.44 + 90 * s, seg(t, 35.6, 35.9), '#ff3a2a', 70); }
    // ---- gunner doesn't notice ----
    if (t > 36.4 && t < 37.6) { const [x, y] = head(c.gunner, 0.3); this.text('Z', x + 60 * s, y - 40 * s - ((t * 60) % 40) * s, 54 * s, '#fff', { stroke: 0.2 }); this.text('z', x + 110 * s, y - 90 * s - ((t * 60 + 20) % 40) * s, 40 * s, '#fff', { stroke: 0.2 }); }
    { const k = win(36.7, 37.65, 0.12); if (k > 0) this.stamp('НЕ ЗАМЕТИЛ!', k, '#2a5ad8', 0.15, 96, -0.06); }
    // ---- the shot ----
    { const k = seg(t, 38.44, 39.0); this.boom('БАХ!', c.shotPt[0] - 60 * s, c.shotPt[1] - 160 * s, k, 160); }
    if (c.chase) this.speedLines(1, t);
    { const k = seg(t, 38.95, 39.6); this.boom('ДЗЫНЬ!', W * 0.62, Hh * 0.32, k, 140, '#ffffff', '#111'); }
    if (t > 39.1 && t < 39.95) { const [x, y] = head(c.gunner, 0.1); this.dizzy(x, y, t, seg(t, 39.1, 39.3)); }
    { const k = win(39.2, 39.95, 0.12); if (k > 0) this.stamp('ПОВЕРЖЕН!', k, '#2aa84a', 0.15, 104, -0.06); }
    // ---- finale ----
    { const k = win(40.25, 44.6, 0.3); if (k > 0) { this.text('ВИНТОВКА С', W / 2, Hh * 0.09, 84 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('ИЗОГНУТЫМ', W / 2, Hh * 0.09 + 96 * s, 104 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.2), 2), stroke: 0.17, rot: -0.03 }); this.text('СТВОЛОМ!', W / 2, Hh * 0.09 + 200 * s, 104 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.4), 2), stroke: 0.17, rot: -0.03 }); } }
    this.confetti(t, 41.26, t > 41.26 ? 1 - seg(t, 44.0, 44.5) : 0);
    if (!c.pov) this.subtitles(t); else this.subtitles(t);
    this.end();
  }
}
