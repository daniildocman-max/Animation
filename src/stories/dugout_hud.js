// Overlay for «Зимнее убежище»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

// word timings from faster-whisper (audio/dugout_voice.mp3); text from the script
const WORDS = [[0.0, 'Если'], [0.3, 'вы'], [0.52, 'выкопаете'], [0.88, 'убежище'], [1.3, 'посреди'], [1.68, 'зимней'], [1.96, 'тундры,'], [2.42, 'оно'], [2.58, 'спасёт'], [2.96, 'вас'], [3.12, 'от'], [3.28, 'обстрела.'],
  [3.78, 'Но'], [3.92, 'патруль'], [4.24, 'вражеских'], [4.66, 'солдат'], [5.0, 'легко'], [5.28, 'заметит'], [5.7, 'вашу'], [5.96, 'дыру.'],
  [6.36, 'Поэтому'], [6.54, 'вы'], [6.76, 'накрываете'], [7.2, 'своё'], [7.36, 'убежище'], [7.82, 'деревянным'], [8.28, 'люком,'], [8.58, 'покрашенным'], [9.08, 'в'], [9.24, 'цвет'], [9.36, 'снега.'],
  [9.82, 'Но'], [10.0, 'сильные'], [10.3, 'порывы'], [10.64, 'ветра'], [10.86, 'легко'], [11.1, 'сдувают'], [11.46, 'ваш'], [11.64, 'люк,'],
  [11.92, 'поэтому'], [12.12, 'вы'], [12.32, 'меняете'], [12.64, 'деревянный'], [13.08, 'люк'], [13.26, 'на'], [13.38, 'железный.'],
  [13.82, 'Теперь'], [14.12, 'никакой'], [14.48, 'ветер'], [14.72, 'не'], [14.94, 'страшен,'], [15.32, 'но'], [15.44, 'вам'], [15.64, 'становится'], [16.04, 'холодно,'],
  [16.64, 'поэтому'], [16.84, 'вы'], [17.04, 'копаете'], [17.52, 'глубже'], [17.86, 'вниз'], [18.1, 'и'], [18.32, 'создаёте'], [18.66, 'подобие'], [19.14, 'иглу.'],
  [19.52, 'И'], [19.66, 'уже'], [19.84, 'там'], [20.0, 'вы'], [20.18, 'разводите'], [20.56, 'костёр,'], [20.98, 'чтобы'], [21.18, 'согреться.'],
  [21.8, 'Но'], [21.96, 'дым'], [22.12, 'от'], [22.28, 'костра'], [22.46, 'привлекает'], [22.92, 'внимание'], [23.26, 'солдат,'],
  [23.8, 'поэтому'], [24.06, 'вы'], [24.26, 'копаете'], [24.68, 'длинный'], [25.04, 'канал,'], [25.38, 'в'], [25.52, 'котором'], [25.72, 'дым'], [25.96, 'постепенно'], [26.46, 'остывает'], [26.88, 'и'], [27.06, 'становится'], [27.44, 'практически'], [27.86, 'незаметным.'],
  [28.32, 'А'], [28.52, 'чтобы'], [28.84, 'у'], [28.94, 'вас'], [29.12, 'не'], [29.28, 'заканчивался'], [29.76, 'воздух,'], [30.26, 'вы'], [30.32, 'создаёте'], [30.66, 'вентиляцию,'],
  [31.42, 'которую'], [31.52, 'маскируете'], [32.04, 'в'], [32.22, 'огромном'], [32.52, 'снежном'], [32.88, 'сугробе.'],
  [33.52, 'Позже'], [33.74, 'вы'], [33.9, 'расширяете'], [34.36, 'свою'], [34.54, 'базу'], [34.86, 'в'], [35.0, 'несколько'], [35.28, 'раз.'],
  [35.74, 'И,'], [35.88, 'поздравляю,'], [36.38, 'ваше'], [36.54, 'секретное'], [36.98, 'укрытие'], [37.44, 'полностью'], [37.86, 'готово.']];
const KEY = new Set(['выкопаете', 'убежище', 'зимней', 'тундры', 'спасёт', 'обстрела', 'патруль', 'вражеских', 'солдат', 'заметит', 'дыру', 'накрываете', 'деревянным', 'люком', 'покрашенным', 'цвет', 'снега',
  'сильные', 'порывы', 'ветра', 'сдувают', 'люк', 'меняете', 'деревянный', 'железный', 'ветер', 'страшен', 'холодно', 'копаете', 'глубже', 'вниз', 'иглу', 'разводите', 'костёр', 'согреться', 'дым', 'костра', 'привлекает', 'внимание',
  'длинный', 'канал', 'остывает', 'незаметным', 'воздух', 'вентиляцию', 'маскируете', 'огромном', 'снежном', 'сугробе', 'расширяете', 'базу', 'несколько', 'раз', 'поздравляю', 'секретное', 'укрытие', 'готово']);

export class DugHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 40.6, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,]+$/, '');
    this.text(disp, this.W / 2, this.H * this.subY, S, KEY.has(disp.toLowerCase()) ? '#ffd21f' : '#ffffff', { scale: sc });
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
  pill(str, x, y, k, bg, col = '#ffffff', size = 46) { if (k <= 0) return; const g = this.g, s = this.s, S = size * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.9; const sc = easeOutBack(clamp(k * 3), 2.2); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 5 * s, -S * 0.7 + 7 * s, w, S * 1.4, S * 0.7); g.fill(); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.7, w, S * 1.4, S * 0.7); g.fill(); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore(); }
  bar(x, y, k, v, label, col) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-190 + 6, -40 + 8, 380, 80, 40); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-190, -40, 380, 80, 40); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.roundRect(-176, -26, Math.max(28, 352 * clamp(v)), 52, 26); g.fill(); g.restore(); this.text(label, x, y - 78 * s * sc, 50 * s, '#ffffff', { scale: sc }); }
  thermo(x, y, k, level, label, col) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.lineWidth = 8; g.strokeStyle = '#111'; g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(-26, -170, 52, 200, 26); g.fill(); g.stroke(); g.beginPath(); g.arc(0, 50, 44, 0, 7); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.arc(0, 50, 32, 0, 7); g.fill(); const hh = 20 + level * 150; g.beginPath(); g.roundRect(-13, 30 - hh, 26, hh + 10, 13); g.fill();
    g.strokeStyle = '#111'; g.lineWidth = 4; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(26, -150 + i * 30); g.lineTo(12, -150 + i * 30); g.stroke(); }
    g.restore(); this.text(label, x, y + 140 * s * sc, 64 * s, col === '#ff4a3a' ? '#ffd21f' : '#9ad8ff', { scale: sc });
  }
  flake(x, y, r, rot) { const g = this.g; g.save(); g.translate(x, y); g.rotate(rot); g.lineCap = 'round'; for (const [w, c] of [[r * 0.32, '#111'], [r * 0.16, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); for (const sd of [-1, 1]) { g.moveTo(sd * r * 0.55, 0); g.lineTo(sd * r * 0.85, r * 0.3); g.moveTo(sd * r * 0.55, 0); g.lineTo(sd * r * 0.85, -r * 0.3); } g.stroke(); g.restore(); } } g.restore(); }
  wavy(x0, y0, x1, y1, t, k, col = '#ff8a3a') { if (k <= 0) return; const g = this.g, s = this.s; const L = Math.hypot(x1 - x0, y1 - y0); const nx = -(y1 - y0) / L, ny = (x1 - x0) / L; const kk = smooth(clamp(k * 1.6));
    g.save(); g.lineCap = 'round'; g.globalAlpha = clamp(k * 3); const pts = []; for (let i = 0; i <= 30; i++) { const u = i / 30 * kk; const w = Math.sin(u * L / (24 * s) * Math.PI - t * 12) * 10 * s; pts.push([lerp(x0, x1, u) + nx * w, lerp(y0, y1, u) + ny * w]); }
    for (const [w, c] of [[12 * s, '#111'], [6 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); } g.restore(); }
  windLines(t, k) { if (k <= 0.02) return; const g = this.g, s = this.s, W = this.W, H = this.H; g.save(); g.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const u = (t * 1.4 + hash(i) * 7) % 1; const y = H * (0.08 + hash(i * 3) * 0.6); const x = lerp(-0.3, 1.3, u) * W; const L = (140 + hash(i * 5) * 160) * s; g.globalAlpha = k * Math.sin(u * Math.PI) * 0.9;
      for (const [w, c] of [[11 * s, '#111'], [5 * s, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - L, y); g.bezierCurveTo(x - L * 0.5, y - 14 * s, x - L * 0.2, y + 10 * s, x, y); if (i % 3 === 0) g.arc(x, y - 26 * s, 26 * s, Math.PI / 2, -Math.PI * 0.9, true); g.stroke(); } }
    g.restore(); }
  ringDashed(x, y, r, t, k, col = '#ff3a2a', ry = 0.75) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; for (const [w, c] of [[16 * s, '#111'], [9 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash([30 * s, 20 * s]); g.lineDashOffset = -t * 60 * s; g.beginPath(); g.ellipse(x, y, r, r * ry * smooth(clamp(k * 1.5)), 0, 0, 7); g.stroke(); } g.restore(); }
  checklist(items, ts, t, x, y, w = 360) { const s = this.s; items.forEach((it, i) => { if (t < ts[i]) return; const k = seg(t, ts[i], ts[i] + 0.3); const yy = y + i * 78 * s; const sc = easeOutBack(clamp(k * 2), 2); const g = this.g; g.save(); g.translate(x, yy); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(4 * s, 6 * s, w * s, 64 * s, 18 * s); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(0, 0, w * s, 64 * s, 18 * s); g.fill(); g.stroke();
    g.fillStyle = '#7ed957'; g.beginPath(); g.arc(34 * s, 32 * s, 20 * s, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(24 * s, 32 * s); g.lineTo(32 * s, 41 * s); g.lineTo(46 * s, 22 * s); g.stroke();
    g.fillStyle = '#111'; g.font = `800 ${36 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(it, 68 * s, 34 * s); g.restore(); }); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts; const FL = c.FL;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); };
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const [s1, s2, s3] = c.SOLD;
    // ---- hook ----
    { const k = win(0.04, 2.7); if (k > 0) { this.text('УБЕЖИЩЕ', W / 2, Hh * 0.095, 100 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('ПОД СНЕГОМ?!', W / 2, Hh * 0.095 + 104 * s, 100 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17 }); } }
    if (t > 0.06 && t < 0.6) this.burst(W * 0.3, Hh * 0.33, 170 * s, seg(t, 0.06, 0.6), '#ffd21f', 'БАХ!');
    if (t < 0.55) { const [x, y] = Hd(c.hero, 0.5); this.sweat(x, y, t * 2, -1); this.exclaim(x + 70 * s, y - 20 * s, seg(t, 0.12, 0.4), 0.7); }
    { const k = win(1.6, 2.4); if (k > 0) { this.tag('ТУНДРА  −35°', k, '#ffffff', '#3a7ad8', 1280, 300); } }
    if (t > T(3.12) && t < 3.7) { const [x, y] = P(V(1.9, 0.9, -1.4)); this.burst(x, y, 160 * s, seg(t, 3.12, 3.7), '#ffd21f', 'БУМ!'); }
    { const k = win(3.3, 3.78); if (k > 0) this.stamp('ЦЕЛ!', k, '#2a9a3a', 0.24, 110, -0.1); }
    // ---- patrol spots the hole ----
    { const k = win(3.95, 5.3); if (k > 0) this.tag('ПАТРУЛЬ', k, '#ffffff', '#e8302a', 260, 60); }
    if (t > T(5.28) && t < 6.3) { for (const so of c.SOLD) { const [x, y] = Hd(so, 0.5); this.exclaim(x, y, seg(t, 5.28 + (so === s2) * 0.1 + (so === s3) * 0.18, 5.7), 0.6); } }
    { const k = win(5.45, 6.3); if (k > 0) { const [x, y] = P(V(0, 0, 0)); this.ringDashed(x, y, 190 * s, t, k, '#ff3a2a', 0.55); if (t > 5.96) this.callout('ДЫРУ ВИДНО!', x, y - 110 * s, W * 0.5, Hh * 0.2, seg(t, 5.96, 6.3), { size: 50, color: '#ff6a5a', textCol: '#ffffff' }); } }
    if (t > 5.8 && t < 6.34) { const [x, y] = Hd(c.hero, 0.2); this.sweat(x, y, t * 2, 1); }
    // ---- wooden hatch ----
    { const k = win(7.85, 8.55); if (k > 0) { c.wood.updateMatrixWorld(true); const [x, y] = P(c.wood.localToWorld(V(0.3, 0.08, 0.3))); this.callout('ДЕРЕВЯННЫЙ ЛЮК', x, y, W * 0.5, Hh * 0.16, k, { size: 46 }); } }
    { const k = win(8.6, 9.2); if (k > 0) { const [x, y] = P(V(-1.0, 0.1, 0.2)); this.callout('БЕЛАЯ КРАСКА', x, y, W * 0.55, Hh * 0.17, k, { size: 46 }); } }
    { const k = win(9.4, 9.8); if (k > 0) { const [x, y] = P(V(0, 0.08, 0)); this.callout('НЕ ОТЛИЧИТЬ!', x, y, W * 0.55, Hh * 0.18, k, { size: 50 }); } }
    if (t > 9.4 && t < 9.8) for (const so of c.SOLD) { if (!so.group.visible) continue; const [x, y] = Hd(so, 0.45); this.question(x, y, seg(t, 9.4, 9.8), 0.6); }
    // ---- wind ----
    this.windLines(t, c.wind * (t < 12.4 || t > 13.9 ? 1 : 0));
    if (t > 11.1 && t < 11.75) { const [x, y] = P(V(1.2, 1.4, -0.3)); this.burst(x, y, 140 * s, seg(t, 11.1, 11.75), '#ffffff', 'ВЖУХ!'); }
    if (t > 11.15 && t < 11.9) { const [x, y] = Hd(c.hero, 0.3); this.exclaim(x + 60 * s, y, seg(t, 11.15, 11.45), 0.6); }
    // ---- steel ----
    { const k = win(12.4, 13.35); if (k > 0) this.tag('ЖЕЛЕЗНЫЙ ЛЮК', k, '#111', '#c8d2dc', 260, 60); }
    if (t > T(13.38) && t < 13.9) { const [x, y] = P(V(0.6, 0.15, -0.1)); this.burst(x, y, 150 * s, seg(t, 13.38, 13.9), '#c8d2dc', 'БАМ!'); }
    { const k = win(14.55, 15.35); if (k > 0) this.stamp('НЕ СДУЕТ!', k, '#2a9a3a', 0.16, 104, -0.1); }
    // ---- cold ----
    { const k = win(15.45, 19.5); if (k > 0) { const temp = t < 19.0 ? Math.round(lerp(-12, -35, seg(t, 15.45, 16.4))) : -35; this.thermo(W * 0.84, Hh * 0.17, k, clamp((temp + 40) / 60), temp + '°', '#5ab8ff');
      if (t < 17.2) for (let i = 0; i < 4; i++) { const u = (t * 0.5 + i / 4) % 1; this.flake(W * (0.12 + i * 0.12), Hh * (0.08 + u * 0.25), 26 * s * clamp(k * 3), t + i); } } }
    { const k = win(17.5, 18.3); if (k > 0) { const [x, y] = P(V(0.9, -1.8, 0)); const [x2, y2] = P(V(0.9, FL + 0.6, 0)); this.arrowDashed([[x, y], [x2, y2]], t * 2, k, '#ffd21f'); this.text('ВНИЗ', x + 90 * s, (y + y2) / 2, 60 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2) }); } }
    { const k = win(19.0, 19.7); if (k > 0) { const [x, y] = P(V(-1.25, FL + 0.9, -0.3)); this.callout('КАК ИГЛУ', x, y, W * 0.3, Hh * 0.3, k, { size: 48 }); } }
    // ---- fire / warm ----
    { const k = win(20.6, 21.8); if (k > 0) { const temp = Math.round(lerp(-35, 18, seg(t, 20.6, 21.4))); this.thermo(W * 0.84, Hh * 0.17, k, clamp((temp + 40) / 60), (temp > 0 ? '+' : '') + temp + '°', temp > 0 ? '#ff4a3a' : '#5ab8ff');
      for (let i = 0; i < 4; i++) { const a = Math.PI * (0.2 + i * 0.2); const [sx, sy] = P(V(0.62 + Math.cos(a) * 0.4, FL + 0.6 + Math.sin(a) * 0.3, -0.6)); const [ex, ey] = P(V(0.62 + Math.cos(a) * 1.0, FL + 0.7 + Math.sin(a) * 0.9, -0.6)); this.wavy(sx, sy, ex, ey, t, seg(t, 20.7 + i * 0.08, 21.2 + i * 0.08)); } } }
    // ---- smoke seen ----
    { const k = win(22.0, 22.2, 0.1); if (k > 0) { const [x, y] = P(V(0.75, FL + 1.0, -0.3)); const [x2, y2] = P(V(0.75, -0.6, -0.3)); this.arrowDashed([[x, y], [x2, y2]], t * 2.5, k, '#d0d0d0'); } }
    { const k = win(22.45, 23.75); if (k > 0) { const [x, y] = P(V(1.0, 3.2, -0.4)); this.callout('ДЫМ ВИДНО!', x, y, W * 0.62, Hh * 0.16, k, { size: 50, color: '#ff6a5a', textCol: '#ffffff' }); } }
    if (t > T(22.46) && t < 23.4) for (const so of c.SOLD) { const [x, y] = Hd(so, 0.5); this.exclaim(x, y, seg(t, 22.46 + (so === s2) * 0.1 + (so === s3) * 0.18, 22.8), 0.55); }
    // ---- channel ----
    { const k = win(24.5, 25.4); if (k > 0) { const pts = []; for (let i = 0; i <= 10; i++) { const [x, y] = c.pathAt(c.CHPATH, 0.08 + i / 10 * 0.68); pts.push(P(V(x, y, -0.3))); } this.arrowDashed(pts, t * 3, k, '#ffd21f'); const [x, y] = P(V(3.6, FL + 0.3, -0.3)); this.callout('ДЛИННЫЙ КАНАЛ', x, y, x, y - 260 * s, k, { size: 48, dot: false }); } }
    { const L = [['+300°', 0.06, 25.5, '#e8302a'], ['+120°', 0.33, 25.95, '#ff8a2a'], ['+20°', 0.58, 26.45, '#3a9ad8'], ['−30°', 0.86, 26.95, '#3a7ad8']];
      for (const [str, u, t0, col] of L) { const k = win(t0, 27.35); if (k > 0) { const [x, y] = c.pathAt(c.CHPATH, u); const [px, py] = P(V(x, y + 0.55, -0.3)); this.pill(str, px, py, k, col, '#ffffff', 44); } } }
    { const k = win(27.5, 28.3); if (k > 0) { const [x, y] = P(V(6.6, 0.4, -0.35)); this.callout('НЕЗАМЕТНО', x, y, W * 0.66, Hh * 0.17, k, { size: 50 }); } }
    if (t > 27.2 && t < 28.3) for (const so of c.SOLD) { const [x, y] = Hd(so, 0.45); this.question(x, y, seg(t, 27.2 + (so === s2) * 0.12, 28.2), 0.6); }
    // ---- air / vent / drift ----
    { const k = win(28.5, 33.45); if (k > 0) { const v = t < 30.3 ? lerp(0.75, 0.08, seg(t, 28.6, 29.9)) : t < 32.3 ? 0.08 : lerp(0.08, 1.0, seg(t, 32.3, 33.2)); this.bar(W / 2, Hh * 0.12, k, v, 'ВОЗДУХ', v < 0.3 ? '#ff4a3a' : v < 0.6 ? '#ffd21f' : '#7ed957'); } }
    if (t > 29.2 && t < 30.2) { const [x, y] = Hd(c.hero, 0.1); this.sweat(x, y, t * 2, 1); }
    { const k = win(30.7, 31.5); if (k > 0) { const [x, y] = P(V(-3.55, -1.4, 0)); this.callout('ВЕНТИЛЯЦИЯ', x, y, W * 0.55, Hh * 0.3, k, { size: 48 }); } }
    { const k = win(31.8, 32.9); if (k > 0) { const [x, y] = P(V(-3.0, 1.0, -0.3)); this.callout('ОГРОМНЫЙ СУГРОБ', x, y, W * 0.55, Hh * 0.21, k, { size: 46 }); } }
    { const k = win(32.4, 33.5); if (k > 0) { const pts = [V(-2.6, 2.6, 0.2), V(-3.2, 1.25, 0), V(-3.55, 0.6, 0), V(-3.55, FL + 2.25, 0), V(-0.88, FL + 2.25, 0), V(-0.88, FL + 1.1, 0), V(-0.5, FL + 0.7, -0.3)].map(P); this.arrowDashed(pts, t * 3, k, '#9ad8ff'); } }
    if (t > 32.6 && t < 33.5) { const [x, y] = Hd(s1, 0.45); this.question(x, y, seg(t, 32.6, 33.4), 0.6); }
    // ---- expansion ----
    if (t > 34.3 && t < 35.72) { const L = [['СПАЛЬНЯ', V(-5.05, FL + 2.1, -0.6), 34.6], ['КУХНЯ', V(-3.0, FL - 0.35, -0.6), 35.0], ['СКЛАД', V(2.6, FL - 0.35, -0.6), 35.15]];
      for (const [str, v, t0] of L) { const k = win(t0, 35.72); if (k > 0) { const [x, y] = P(v); this.callout(str, x, y, x, y - 60 * s, k, { size: 40, dot: false }); } } }
    { const k = win(35.0, 35.74); if (k > 0) this.stamp('БАЗА ×3', k, '#2a7a3a', 0.13, 104, -0.06); }
    // ---- finale ----
    { const k = win(36.4, 40.7); if (k > 0) this.title('СЕКРЕТНОЕ УКРЫТИЕ', Hh * 0.1, k, 84, '#ffd21f'); }
    { const k = win(T(37.86), 40.7); if (k > 0) this.stamp('ГОТОВО!', k, '#2a9a3a', 0.2, 110, -0.12); }
    if (t > 35.9 && t < 36.9) { const [x, y] = Hd(c.hero, 0.35); for (let i = 0; i < 3; i++) this.star(x + (i - 1) * 70 * s, y - 30 * s - Math.sin(seg(t, 35.9, 36.9) * Math.PI) * 30 * s, 26 * s * Math.sin(seg(t, 35.9 + i * 0.08, 36.9) * Math.PI), '#ffd21f'); }
    if (t > 37.0) for (const so of c.SOLD) { if (!so.group.visible) continue; const [x, y] = Hd(so, 0.45); if (x > 0 && x < W) this.question(x, y, seg(t, 37.0, 37.6), 0.5); }
    this.subtitles(t); this.end();
    function T(x) { return x; }
  }
}
