// Overlay for «Укрытие в снеговике»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.32, "вы"], [0.48, "заберётесь"], [0.9, "внутрь"], [1.3, "снеговика,"], [1.8, "чтобы"], [1.94, "спрятаться"], [2.32, "от"], [2.46, "солдат,"], [2.84, "вы"], [3.0, "замаскируетесь,"], [3.86, "но"], [4.0, "внутри"], [4.28, "снеговика"], [4.76, "нечем"], [5.02, "дышать."],
  [5.5, "Тогда"], [5.68, "вы"], [5.84, "дышите"], [6.16, "через"], [6.4, "дырочку"], [6.76, "в"], [6.88, "его"], [7.0, "морковке,"], [7.44, "как"], [7.6, "через"], [7.86, "трубочку,"], [8.42, "а"], [8.54, "глаза"], [8.72, "снеговика"], [9.2, "меняете"], [9.58, "на"], [9.7, "чёрные"], [10.04, "стекляшки,"],
  [10.7, "через"], [10.8, "которые"], [11.06, "вы"], [11.22, "сможете"], [11.56, "наблюдать"], [11.96, "за"], [12.12, "окружением."], [12.72, "Но"], [12.82, "внутри"], [13.1, "ужасно"], [13.6, "холодно,"], [14.04, "поэтому"], [14.3, "вы"], [14.5, "копаете"], [14.86, "глубже"], [15.2, "вниз"],
  [15.42, "и"], [15.68, "делаете"], [15.9, "плотные"], [16.34, "стены,"], [16.8, "как"], [16.9, "у"], [17.0, "иглу,"], [17.36, "чтобы"], [17.52, "тепло"], [17.82, "вашего"], [18.1, "тела"], [18.36, "согревало"], [18.78, "вас."], [19.12, "Это"], [19.34, "ваш"], [19.54, "снежный"], [20.04, "бункер."],
  [20.48, "Но"], [20.66, "солдаты"], [21.0, "что-то"], [21.32, "подозревают"], [21.9, "и"], [22.0, "протыкают"], [22.4, "снеговика"], [22.86, "ножом,"], [23.32, "поэтому"], [23.62, "ночью"], [24.0, "вы"], [24.14, "заливаете"], [24.48, "снеговика"], [24.94, "водой,"],
  [25.3, "а"], [25.44, "наутро"], [25.7, "он"], [25.84, "уже"], [26.04, "покрыт"], [26.28, "толстым"], [26.68, "слоем"], [26.96, "льда,"], [27.36, "от"], [27.52, "которого"], [27.8, "нож"], [28.02, "просто"], [28.42, "отскакивает."],
  [28.98, "Но"], [29.2, "один"], [29.36, "единственный"], [29.84, "снеговик"], [30.3, "выглядит"], [30.64, "подозрительно,"], [31.44, "поэтому"], [31.58, "вы"], [31.8, "строите"], [32.12, "ещё"], [32.4, "десяток"], [32.88, "новых."],
  [33.28, "Позже"], [33.52, "вы"], [33.68, "расширяете"], [34.1, "свою"], [34.26, "подземную"], [34.68, "базу"], [35.0, "в"], [35.16, "несколько"], [35.42, "раз"], [35.58, "и"], [35.78, "теперь"], [36.02, "ваша"], [36.2, "шпионская"], [36.62, "база"], [36.96, "полностью"], [37.36, "готова."]];
const KEY = new Set(['внутрь', 'снеговика,', 'спрятаться', 'солдат,', 'замаскируетесь,', 'нечем', 'дышать.', 'дырочку', 'морковке,', 'трубочку,', 'глаза', 'чёрные', 'стекляшки,', 'наблюдать', 'холодно,', 'копаете', 'глубже', 'вниз', 'плотные', 'стены,', 'иглу,',
  'тепло', 'тела', 'снежный', 'бункер.', 'подозревают', 'протыкают', 'ножом,', 'ночью', 'заливаете', 'водой,', 'наутро', 'толстым', 'льда,', 'нож', 'отскакивает.', 'единственный', 'подозрительно,', 'десяток', 'новых.', 'расширяете', 'подземную', 'базу', 'несколько', 'шпионская', 'база', 'готова.']);

export class SnowHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 38.6, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,]+$/, '');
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
  binoculars(t, k) { if (k <= 0) return; const g = this.g, W = this.W, H = this.H, s = this.s; const r = W * 0.3, cy = H * 0.47, dx = W * 0.2;
    if (!this.mask) { this.mask = document.createElement('canvas'); this.mask.width = W; this.mask.height = H; } const mg = this.mask.getContext('2d'); mg.globalCompositeOperation = 'source-over'; mg.clearRect(0, 0, W, H); mg.fillStyle = '#05070a'; mg.fillRect(0, 0, W, H);
    mg.globalCompositeOperation = 'destination-out'; for (const sx of [-1, 1]) { mg.beginPath(); mg.arc(W / 2 + sx * dx, cy, r, 0, Math.PI * 2); mg.fill(); } mg.globalCompositeOperation = 'source-over';
    g.save(); g.globalAlpha = clamp(k * 4); g.drawImage(this.mask, 0, 0);
    // dark glass tint + reflections
    g.fillStyle = 'rgba(10,20,40,0.12)'; for (const sx of [-1, 1]) { g.beginPath(); g.arc(W / 2 + sx * dx, cy, r, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 14 * s; for (const sx of [-1, 1]) { g.beginPath(); g.arc(W / 2 + sx * dx, cy, r * 0.8, -2.4, -1.7); g.stroke(); }
    g.strokeStyle = '#111'; g.lineWidth = 18 * s; for (const sx of [-1, 1]) { g.beginPath(); g.arc(W / 2 + sx * dx, cy, r, 0, 7); g.stroke(); }
    g.restore(); this.text('● REC', W * 0.08, H * 0.12, 46 * s, '#ff4a3a', { align: 'left', alpha: k * (Math.sin(t * 6) > 0 ? 1 : 0.4) });
    this.text('НАБЛЮДЕНИЕ', W / 2, H * 0.66, 58 * s, '#9aff9a', { alpha: k, scale: easeOutBack(clamp(k * 2), 2) }); }
  ringDashed(x, y, r, t, k, col = '#ff3a2a') { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; for (const [w, c] of [[16 * s, '#111'], [9 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash([30 * s, 20 * s]); g.lineDashOffset = -t * 60 * s; g.beginPath(); g.ellipse(x, y, r * 0.75, r * smooth(clamp(k * 1.5)), 0, 0, 7); g.stroke(); } g.restore(); }
  counter(x, y, k, n, size = 120) { if (k <= 0) return; this.text('×' + n, x, y, size * this.s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2.5), rot: -0.08 }); }
  checklist(items, ts, t, x, y, w = 330) { const s = this.s; items.forEach((it, i) => { if (t < ts[i]) return; const k = seg(t, ts[i], ts[i] + 0.3); const yy = y + i * 78 * s; const sc = easeOutBack(clamp(k * 2), 2); const g = this.g; g.save(); g.translate(x, yy); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(4 * s, 6 * s, w * s, 64 * s, 18 * s); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(0, 0, w * s, 64 * s, 18 * s); g.fill(); g.stroke();
    g.fillStyle = '#7ed957'; g.beginPath(); g.arc(34 * s, 32 * s, 20 * s, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(24 * s, 32 * s); g.lineTo(32 * s, 41 * s); g.lineTo(46 * s, 22 * s); g.stroke();
    g.fillStyle = '#111'; g.font = `800 ${36 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(it, 68 * s, 34 * s); g.restore(); }); }
  moon(x, y, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.fillStyle = '#ffe27a'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 50, 0.6, 5.7); g.arc(22, -8, 40, 5.4, 0.9, true); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  sunIcon(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(t * 0.8); g.strokeStyle = '#111'; g.lineCap = 'round'; for (const [w, c] of [[18, '#111'], [9, '#ffb02a']]) { g.strokeStyle = c; g.lineWidth = w; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(Math.cos(a) * 56, Math.sin(a) * 56); g.lineTo(Math.cos(a) * 78, Math.sin(a) * 78); g.stroke(); } } g.fillStyle = '#ffd21f'; g.lineWidth = 8; g.strokeStyle = '#111'; g.beginPath(); g.arc(0, 0, 44, 0, 7); g.fill(); g.stroke(); g.restore(); }
  hahaha(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 2; i++) { const u = (t * 1.6 + i * 0.5) % 1; this.text('ХА', x + (i ? 70 : -60) * s + Math.sin(t * 9 + i) * 8 * s, y - u * 70 * s, (54 + i * 8) * s, '#ffd21f', { alpha: k * Math.sin(u * Math.PI), rot: i ? 0.15 : -0.15 }); } }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); };
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    // ---- hook ----
    { const k = win(0.05, 2.75); if (k > 0) { const sc = easeOutBack(clamp(k * 2.5), 2); this.text('СПРЯТАЛСЯ', W / 2, Hh * 0.095, 92 * s, '#ffffff', { scale: sc, stroke: 0.17 }); this.text('В СНЕГОВИКЕ?!', W / 2, Hh * 0.095 + 96 * s, 92 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17 }); } }
    if (t < 1.3) { for (const so of [c.s1, c.s2]) { const [x, y] = Hd(so, 0.55); this.exclaim(x, y, seg(t, 0.15 + (so === c.s2) * 0.12, 0.6), 0.6); } const [hx, hy] = Hd(c.hero, 0.5); this.sweat(hx, hy, t * 2, -1); }
    if (t > 1.28 && t < 2.0) { const [x, y] = P(V(-0.4, 1.6, -0.6)); this.burst(x, y, 150 * s, seg(t, 1.28, 1.9), '#ffffff', 'ПУФ!'); }
    if (t > 2.3 && t < 3.9) for (const so of [c.s1, c.s2]) { const [x, y] = Hd(so, 0.45); this.question(x, y, seg(t, 2.35 + (so === c.s2) * 0.2, 3.9), 0.75); }
    { const k = win(3.0, 3.86); if (k > 0) { const [x, y] = P(V(0.45, 1.4, -0.6)); this.callout('МАСКИРОВКА 100%', x, y, W * 0.62, Hh * 0.2, k, { size: 44 }); } }
    // ---- no air ----
    { const k = win(T(3.95), 8.35); if (k > 0) { const v = t < 5.5 ? lerp(0.85, 0.08, seg(t, 4.0, 5.3)) : t < 7.0 ? 0.08 : lerp(0.08, 1.0, seg(t, 7.0, 8.0)); this.bar(W / 2, Hh * 0.12, k, v, 'ВОЗДУХ', v < 0.3 ? '#ff4a3a' : v < 0.6 ? '#ffd21f' : '#7ed957'); } }
    if (t > 4.3 && t < 5.5) { const [x, y] = Hd(c.hero, 0.05); this.sweat(x, y, t * 2, 1); }
    // ---- straw ----
    { const k = win(6.45, 7.4); if (k > 0) { c.sman.updateMatrixWorld(true); const [x, y] = P(c.SU.carrot.localToWorld(V(0, 0, 0.56))); this.callout('ДЫРОЧКА', x, y, x + 60 * s, y - 220 * s, k, { size: 44 }); } }
    { const k = win(7.0, 8.4); if (k > 0) { c.sman.updateMatrixWorld(true); const a = P(c.SU.carrot.localToWorld(V(0, 0, 0.75))), b = P(c.SU.carrot.localToWorld(V(0, 0, -0.08)));
      const inn = Math.sin((t - 7.0) * 4.4) > 0; this.arrowDashed(inn ? [a, b] : [b, a], t * 2.5, k, inn ? '#9ad8ff' : '#ffffff'); if (t > 7.86) this.callout('ТРУБОЧКА', a[0], a[1], a[0] - 40 * s, a[1] - 240 * s, seg(t, 7.86, 8.2), { size: 44 }); } }
    // ---- glass eyes ----
    { const k = win(9.5, 10.65); if (k > 0) { c.sman.updateMatrixWorld(true); const [x, y] = P(c.SU.glass[0].getWorldPosition(V(0, 0, 0))); this.callout('ЧЁРНОЕ СТЕКЛО', x, y, W * 0.32, Hh * 0.17, k, { size: 44 }); } }
    if (t > 10.0 && t < 10.7) { c.sman.updateMatrixWorld(true); for (const g of c.SU.glass) { const [x, y] = P(g.getWorldPosition(V(0, 0, 0))); const k = seg(t, 10.04 + (g === c.SU.glass[1]) * 0.1, 10.6); if (k > 0 && k < 1) this.star(x + 14 * s, y - 14 * s, 34 * s * Math.sin(k * Math.PI), '#ffffff'); } }
    if (c.pov) this.binoculars(t, Math.min(seg(t, 10.7, 10.85), 1 - seg(t, 12.55, 12.66)));
    // ---- cold → igloo → warm ----
    { const k = win(12.8, 19.1); if (k > 0) { const temp = t < 17.4 ? Math.round(lerp(-5, -25, seg(t, 12.8, 13.8))) : Math.round(lerp(-25, 12, seg(t, 17.5, 18.8))); const hot = temp > 0;
      this.thermo(W * 0.84, Hh * 0.17, k, clamp((temp + 30) / 50), (temp > 0 ? '+' : '') + temp + '°', hot ? '#ff4a3a' : '#5ab8ff');
      if (t < 15.0) for (let i = 0; i < 4; i++) { const u = (t * 0.5 + i / 4) % 1; this.flake(W * (0.12 + i * 0.12), Hh * (0.08 + u * 0.25), 26 * s * clamp(k * 3), t + i); } } }
    { const k = win(14.5, 15.65); if (k > 0) { const [x, y] = P(V(0.75, 0.2, 0)); const [x2, y2] = P(V(0.75, -2.3, 0)); this.arrowDashed([[x, y], [x2, y2]], t * 2, k, '#ffd21f'); this.text('ВНИЗ', x + 90 * s, (y + y2) / 2, 60 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2) }); } }
    { const k = win(16.95, 17.9); if (k > 0) { const [x, y] = P(V(-1.2, -2.0, -0.3)); this.callout('КАК У ИГЛУ', x, y, W * 0.3, Hh * 0.3, k, { size: 46 }); } }
    { const k = win(17.6, 19.1); if (k > 0) { const [cx, cy] = P(V(0, -2.15, -0.6)); for (let i = 0; i < 5; i++) { const a = Math.PI * (0.12 + i * 0.19); const [sx, sy] = P(V(Math.cos(a) * 0.45, -2.35 + Math.sin(a) * 0.45, -0.6)); const [ex, ey] = P(V(Math.cos(a) * 1.1, -2.6 + Math.sin(a) * 1.0, -0.6)); this.wavy(sx, sy, ex, ey, t, seg(t, 17.6 + i * 0.08, 18.2 + i * 0.08)); } } }
    { const k = win(19.45, 20.45); if (k > 0) this.title('СНЕЖНЫЙ БУНКЕР', Hh * 0.12, k, 92, '#ffd21f'); }
    // ---- soldiers suspect, stab ----
    { const k = win(21.3, 22.2); if (k > 0) { const [x, y] = Hd(c.s1, 0.45); this.question(x, y, k, 0.8); const [x2, y2] = Hd(c.s2, 0.45); this.question(x2, y2, seg(t, 21.45, 22.2), 0.6); } }
    if (t > 22.38 && t < 23.0) { const [x, y] = P(V(-0.5, 1.4, -0.6)); this.burst(x, y, 120 * s, seg(t, 22.38, 22.95), '#ffffff', 'ТЫК!'); }
    if (t > 22.42 && t < 23.3) { const [x, y] = Hd(c.hero, 0.15); this.exclaim(x + 40 * s, y, seg(t, 22.42, 22.7), 0.7); }
    // ---- night / morning ----
    { const k = win(23.55, 25.25); if (k > 0) { this.moon(W * 0.14, Hh * 0.1, k); this.tag('НОЧЬЮ', k, '#ffffff', '#2a3a8a', 190, 120); } }
    { const k = win(24.3, 25.25); if (k > 0) { const [x, y] = P(V(0.3, 2.85, SZ())); this.callout('ВОДА', x, y, W * 0.75, Hh * 0.25, k, { size: 44, color: '#7ad0ff' }); } }
    { const k = win(25.42, 27.3); if (k > 0) { this.sunIcon(W * 0.14, Hh * 0.1, k, t); this.tag('УТРО', k, '#111', '#ffd21f', 190, 120); } }
    { const k = win(26.9, 27.5); if (k > 0) { const [x, y] = P(V(0.6, 1.75, -0.55)); this.callout('ТОЛСТЫЙ ЛЁД', x, y, W * 0.68, Hh * 0.22, k, { size: 44, color: '#9adcff' }); } }
    if (t > 26.9 && t < 27.6) for (let i = 0; i < 5; i++) { const [x, y] = P(V(Math.cos(i * 1.7) * 0.5, 1.0 + i * 0.35, -0.2)); const k = seg(t, 26.9 + i * 0.08, 27.4 + i * 0.08); if (k > 0 && k < 1) this.star(x, y, 30 * s * Math.sin(k * Math.PI), '#ffffff'); }
    if (t > T(27.85) && t < 28.6) { const [x, y] = P(V(-0.5, 1.35, -0.6)); this.burst(x, y, 150 * s, seg(t, 27.85, 28.55), '#ffd21f', 'ДЗЫНЬ!'); }
    { const k = win(28.3, 28.98); if (k > 0) { const [x, y] = Hd(c.hero, 0.3); this.hahaha(x, y, t, k); } }
    // ---- suspicious lone snowman → ten ----
    { const k = win(29.9, 31.45); if (k > 0) { const [x, y] = P(V(0, 1.4, -0.75)); this.ringDashed(x, y, 150 * s, t, k); this.question(x, y - 210 * s, seg(t, 30.3, 31.4), 1.1); } }
    { const k = win(30.64, 31.45); if (k > 0) this.stamp('ПОДОЗРИТЕЛЬНО', k, '#e8302a', 0.14, 84, -0.08); }
    { const k = win(31.6, 33.25); if (k > 0) { const n = c.decoys.filter((d, i) => ts > 31.44 + 0.18 + i * 0.14 + 0.1).length; this.counter(W * 0.5, Hh * 0.13, k, n, 150); }
      if (t > 32.0 && t < 33.25) for (const so of [c.s1, c.s2]) { const [x, y] = Hd(so, 0.45); this.question(x, y, seg(t, 32.0, 33.2), 0.6); } }
    // ---- expansion & ready ----
    { const k = win(35.0, 35.75); if (k > 0) this.stamp('БАЗА ×5', k, '#2a7a3a', 0.12, 100, -0.06); }
    if (t > 33.9 && t < 35.75) { const L = [['РАДАР', V(-4.6, -1.0, -0.6), 34.15], ['СПАЛЬНЯ', V(4.6, -1.0, -0.6), 34.4], ['КУХНЯ', V(-3.0, -3.85, -0.6), 35.0], ['СКЛАД', V(3.0, -3.85, -0.6), 35.1]];
      for (const [str, v, t0] of L) { const k = win(t0, 35.75); if (k > 0) { const [x, y] = P(v); this.callout(str, x, y, x, y - 70 * s, k, { size: 38, dot: false }); } } }
    { const k = win(36.2, 40.2); if (k > 0) this.title('ШПИОНСКАЯ БАЗА', Hh * 0.1, k, 88, '#ffd21f'); }
    { const k = win(37.36, 40.2); if (k > 0) this.stamp('ГОТОВА!', k, '#2a9a3a', 0.2, 110, -0.12); }
    if (t > 36.4 && t < 37.3) { const [x, y] = Hd(c.hero, 0.3); this.star(x + 70 * s, y - 20 * s, 30 * s * Math.sin(seg(t, 36.4, 37.3) * Math.PI), '#ffffff'); }
    this.subtitles(t); this.end();
    function T(x) { return x; }
    function SZ() { return -0.75; }
  }
}
