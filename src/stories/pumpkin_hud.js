// Overlay for «Убежище в тыкве»: word-by-word subtitles, a few plaques only for the key beats, icons, air gauge, thought bubble.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.32, "вы"], [0.52, "заберётесь"], [0.92, "в"], [1.1, "огромную"], [1.52, "тыкву,"], [1.9, "чтобы"], [2.04, "спрятаться"], [2.48, "от"], [2.64, "солдат,"], [3.04, "у"], [3.1, "вас"], [3.24, "будет"], [3.46, "тыквенное"], [3.94, "укрытие."],
  [4.48, "Но"], [4.62, "солдаты"], [4.98, "начинают"], [5.42, "прокалывать"], [5.86, "каждую"], [6.26, "тыкву,"], [6.56, "чтобы"], [6.72, "вас"], [6.92, "найти."], [7.38, "Поэтому"], [7.62, "вы"], [7.82, "добавляете"], [8.28, "деревянные"], [8.92, "стенки,"],
  [9.38, "чтобы"], [9.5, "ножи"], [9.78, "не"], [9.96, "смогли"], [10.18, "добраться"], [10.52, "до"], [10.7, "вас."], [10.96, "Это"], [11.12, "ваш"], [11.34, "защитный"], [11.82, "панцирь."], [12.22, "Но"], [12.4, "в"], [12.54, "тыкве"], [12.8, "заканчивается"], [13.28, "воздух,"],
  [13.76, "поэтому"], [13.98, "вы"], [14.18, "добавляете"], [14.6, "небольшое"], [15.12, "отверстие"], [15.5, "в"], [15.64, "хвостике."], [16.12, "Через"], [16.36, "него"], [16.64, "вы"], [16.84, "можете"], [17.24, "дышать."], [17.76, "Но"], [17.96, "вороны"], [18.42, "начинают"], [18.76, "клевать"], [19.12, "вашу"], [19.36, "тыкву,"],
  [19.8, "поэтому"], [20.02, "вы"], [20.24, "добавляете"], [20.58, "пугало."], [21.08, "Теперь"], [21.28, "птицы"], [21.66, "пугаются"], [22.14, "и"], [22.24, "улетают."], [22.66, "Но"], [22.86, "теперь"], [23.14, "солдаты"], [23.44, "хотят"], [23.8, "есть,"], [24.14, "поэтому"], [24.38, "они"], [24.56, "уже"], [24.78, "обсуждают,"],
  [25.26, "как"], [25.38, "приготовят"], [25.82, "суп"], [26.04, "из"], [26.3, "вашей"], [26.52, "тыквы."], [26.84, "Тогда"], [27.08, "вы"], [27.26, "обмазываете"], [27.78, "её"], [27.9, "грязью,"], [28.62, "делая"], [28.78, "вид,"], [29.02, "что"], [29.12, "тыква"], [29.4, "давно"], [29.78, "испорчена."],
  [30.52, "Но"], [30.58, "через"], [30.8, "время"], [31.02, "солдаты"], [31.4, "начинают"], [31.76, "скучать"], [32.16, "и"], [32.3, "стрелять"], [32.62, "по"], [32.76, "тыквам."], [33.3, "Поэтому"], [33.44, "вы"], [33.64, "добавляете"], [34.08, "железные"], [34.66, "пластины,"],
  [35.26, "чтобы"], [35.4, "ни"], [35.56, "одна"], [35.76, "пуля"], [36.02, "не"], [36.22, "добралась"], [36.48, "до"], [36.68, "вас."], [36.9, "И"], [37.04, "когда"], [37.22, "солдаты"], [37.6, "съедают"], [38.06, "все"], [38.22, "тыквы,"], [38.62, "кроме"], [38.82, "вашей,"],
  [39.2, "но"], [39.36, "так"], [39.54, "вас"], [39.7, "и"], [39.82, "не"], [39.96, "находят,"], [40.34, "они"], [40.44, "наконец-то"], [40.9, "уходят."], [41.4, "Поздравляю,"], [41.84, "вы"], [41.96, "спаслись"], [42.28, "от"], [42.42, "злых"], [42.68, "солдат."]];
const KEY = new Set(['огромную', 'тыкву,', 'спрятаться', 'солдат,', 'тыквенное', 'укрытие.', 'прокалывать', 'каждую', 'деревянные', 'стенки,', 'ножи', 'защитный', 'панцирь.', 'заканчивается', 'воздух,', 'отверстие', 'хвостике.', 'дышать.',
  'вороны', 'клевать', 'пугало.', 'пугаются', 'улетают.', 'есть,', 'суп', 'грязью,', 'испорчена.', 'скучать', 'стрелять', 'железные', 'пластины,', 'пуля', 'съедают', 'вашей,', 'уходят.', 'спаслись', 'злых', 'солдат.']);

export class PumpkinHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 44.0, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,!]+$/, '');
    this.text(disp, this.W / 2, this.H * this.subY, S, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  bar(x, y, k, v, label, col) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-190 + 6, -40 + 8, 380, 80, 40); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-190, -40, 380, 80, 40); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.roundRect(-176, -26, Math.max(28, 352 * clamp(v)), 52, 26); g.fill(); g.restore(); this.text(label, x, y - 78 * s * sc, 50 * s, '#ffffff', { scale: sc }); }
  wavy(x0, y0, x1, y1, t, k, col = '#8ad84a') { if (k <= 0) return; const g = this.g, s = this.s; const L = Math.hypot(x1 - x0, y1 - y0); const nx = -(y1 - y0) / L, ny = (x1 - x0) / L; const kk = smooth(clamp(k * 1.6));
    g.save(); g.lineCap = 'round'; g.globalAlpha = clamp(k * 3); const pts = []; for (let i = 0; i <= 30; i++) { const u = i / 30 * kk; const w = Math.sin(u * L / (24 * s) * Math.PI - t * 10) * 12 * s; pts.push([lerp(x0, x1, u) + nx * w, lerp(y0, y1, u) + ny * w]); }
    for (const [w, c] of [[13 * s, '#111'], [7 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); } g.restore(); }
  // thought / speech cloud with a pumpkin-soup bowl inside
  soupCloud(x, y, k, t, tx, ty) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 2.5), 2) * s;
    for (let i = 0; i < 3; i++) { const u = (i + 1) / 4; const r = (10 + i * 7) * s * clamp(k * 3 - i * 0.3); if (r <= 0) continue; g.save(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.arc(lerp(tx, x, u), lerp(ty, y + 90 * s, u), r, 0, 7); g.fill(); g.stroke(); g.restore(); }
    g.save(); g.translate(x, y); g.scale(sc, sc); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 7; g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; g.arc(Math.cos(a) * 125, Math.sin(a) * 82, 52, a - 1.3, a + 1.3); } g.closePath(); g.fill(); g.stroke();
    // bowl
    g.fillStyle = '#f2ece0'; g.beginPath(); g.moveTo(-82, -6); g.quadraticCurveTo(0, 110, 82, -6); g.closePath(); g.fill(); g.lineWidth = 6; g.stroke(); g.fillStyle = '#f08a1a'; g.beginPath(); g.ellipse(0, -6, 82, 20, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(-20, -9, 14, 5, 0, 0, 7); g.fill();
    // little pumpkin + spoon
    g.fillStyle = '#ff8a1a'; g.lineWidth = 5; for (const dx of [-14, 0, 14]) { g.beginPath(); g.ellipse(60 + dx * 0.8, -60, 18, 24, 0, 0, 7); g.fill(); g.stroke(); } g.fillStyle = '#6a7a2a'; g.fillRect(56, -92, 8, 14);
    g.strokeStyle = '#555'; g.lineWidth = 8; g.beginPath(); g.moveTo(-40, -20); g.lineTo(-80, -86); g.stroke();
    for (let i = 0; i < 3; i++) { const u = (t * 0.9 + i / 3) % 1; g.strokeStyle = `rgba(150,150,150,${0.8 * (1 - u)})`; g.lineWidth = 6; g.beginPath(); g.moveTo(-30 + i * 28, -30 - u * 50); g.quadraticCurveTo(-20 + i * 28, -45 - u * 50, -30 + i * 28, -60 - u * 50); g.stroke(); }
    g.restore(); }
  rewind(t, k) { if (k <= 0) return; const s = this.s; const g = this.g; g.save(); g.globalAlpha = k; g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, this.W, this.H); g.restore();
    this.text('◀◀', this.W * 0.18, this.H * 0.1, 110 * s, '#ffffff', { alpha: k * (Math.sin(t * 30) > -0.3 ? 1 : 0.4) }); this.text('ПЕРЕМОТКА', this.W * 0.56, this.H * 0.1, 64 * s, '#ffffff', { alpha: k }); }
  confetti(t, k) { if (k <= 0) return; const g = this.g, s = this.s; const cols = ['#ffd21f', '#e8302a', '#3a8ad8', '#7ed957', '#ff8a1a', '#c85ad8'];
    for (let i = 0; i < 70; i++) { const x = hash(i) * this.W + Math.sin(t * 2 + i) * 30 * s; const y = ((hash(i + 7) * 1.2 + k * (0.5 + hash(i + 3) * 0.6)) % 1.2 - 0.1) * this.H; g.save(); g.translate(x, y); g.rotate(t * 4 + i); g.fillStyle = cols[i % cols.length]; g.globalAlpha = clamp(k * 4); g.fillRect(-9 * s, -5 * s, 18 * s, 10 * s); g.restore(); } }
  fly(x, y, sz, t, i) { const g = this.g; g.save(); g.translate(x, y); g.fillStyle = 'rgba(255,255,255,0.7)'; const fl = Math.sin(t * 60 + i) * 0.5; for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * sz * 0.7, -sz * 0.5, sz * 0.7, sz * 0.35, sd * (0.6 + fl), 0, 7); g.fill(); } g.fillStyle = '#111'; g.beginPath(); g.ellipse(0, 0, sz * 0.6, sz * 0.45, 0, 0, 7); g.fill(); g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); };
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const tz = c.teaser;
    // ---- hook ----
    { const k = win(0.02, 2.0); if (k > 0) { const sc = easeOutBack(clamp(k * 2.5), 2); this.text('СПРЯТАЛСЯ', W / 2, Hh * 0.1, 96 * s, '#ffffff', { scale: sc, stroke: 0.17 }); this.text('В ТЫКВЕ?!', W / 2, Hh * 0.1 + 100 * s, 104 * s, '#ff9a1a', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17 }); } }
    if (tz && t > 0.15 && t < 0.75) { const [x, y] = P(c.tip); this.burst(x + 40 * s, y - 110 * s, 120 * s, seg(t, 0.15, 0.7), '#ffffff', 'ТЫК!'); }
    if (tz && t > 0.2 && t < 1.0) { const [x, y] = Hd(c.hero, 0.25); this.exclaim(x + 60 * s, y - 10 * s, seg(t, 0.2, 0.45), 0.7); this.sweat(x, y + 40 * s, t * 2.2, 1); }
    this.rewind(t, c.rw);
    if (t > 1.3 && t < 2.3) { for (const so of [c.s1, c.s2]) { const [x, y] = Hd(so, 0.55); this.exclaim(x, y, seg(t, 1.35 + (so === c.s2) * 0.12, 1.8), 0.55); } }
    if (t > 2.25 && t < 2.95) { const [x, y] = P(V(0, 2.0, 0)); this.burst(x, y, 130 * s, seg(t, 2.25, 2.9), '#ffffff', 'ПЛЮХ!'); }
    if (t > 2.45 && t < 3.04) for (const so of [c.s1, c.s2]) { const [x, y] = Hd(so, 0.45); this.question(x, y, seg(t, 2.5 + (so === c.s2) * 0.15, 3.1), 0.75); }
    { const k = win(3.46, 4.42); if (k > 0) { const [x, y] = P(V(1.15, 0.9, -0.4)); this.callout('ТЫКВЕННОЕ УКРЫТИЕ', x, y, W * 0.5, Hh * 0.2, k, { size: 50, color: '#ffb02a' }); } }
    // ---- stabbing ----
    for (const [t0, v] of [[5.42, c.pA], [5.86, c.pB]]) if (t > t0 && t < t0 + 0.6) { const [x, y] = P(v); this.burst(x, y, 100 * s, seg(t, t0, t0 + 0.55), '#ffffff', 'ТЫК!'); }
    if (!tz && t > 6.92 && t < 7.4) { const [x, y] = P(c.tip); this.burst(x + 40 * s, y - 110 * s, 110 * s, seg(t, 6.92, 7.35), '#ffffff', 'ТЫК!'); }
    if (!tz && t > 6.95 && t < 7.38) { const [x, y] = Hd(c.hero, 0.25); this.exclaim(x + 60 * s, y - 10 * s, seg(t, 6.95, 7.15), 0.7); }
    if (t > 9.96 && t < 10.6) { const [x, y] = P(c.tip2); this.burst(x, y, 130 * s, seg(t, 9.96, 10.55), '#ffd21f', 'ТУК!'); }
    if (t > 10.1 && t < 10.9) { const [x, y] = Hd(c.s1, 0.45); this.question(x, y, seg(t, 10.1, 10.9), 0.7); }
    { const k = win(11.3, 12.2); if (k > 0) this.title('ЗАЩИТНЫЙ ПАНЦИРЬ', Hh * 0.12, k, 86, '#ffd21f'); }
    // ---- air ----
    { const k = win(12.5, 17.7); if (k > 0) { const v = t < 13.8 ? lerp(0.8, 0.06, seg(t, 12.6, 13.6)) : t < 15.55 ? 0.06 : lerp(0.06, 1.0, seg(t, 16.1, 17.2)); this.bar(W / 2, Hh * 0.13, k, v, 'ВОЗДУХ', v < 0.3 ? '#ff4a3a' : v < 0.6 ? '#ffd21f' : '#7ed957'); } }
    if (t > 12.9 && t < 13.9) { const [x, y] = Hd(c.hero, 0.05); this.sweat(x, y, t * 2, 1); this.sweat(x, y, t * 2 + 0.3, -1); }
    if (t > 15.5 && t < 16.0) { const [x, y] = P(c.stemTip); this.burst(x, y, 90 * s, seg(t, 15.5, 15.95), '#ffffff', 'ЧПОК!'); }
    { const k = win(16.1, 17.75); if (k > 0) { const a = P(c.stemTip.clone().add(V(0, 0.35, 0))), b = P(c.stemTip.clone().add(V(0, -0.5, 0))), h = Hd(c.hero, -0.15); const inn = Math.sin((t - 16.1) * 4.2) > 0;
      this.arrowDashed(inn ? [a, b, h] : [h, b, a], t * 2.5, k, inn ? '#9ad8ff' : '#ffffff'); } }
    // ---- crows / scarecrow ----
    for (let i = 0; i < c.crows.length; i++) { const cr = c.crows[i]; if (!cr.visible) continue; const [x, y] = P(cr.position.clone().add(V(0, 0.45, 0)));
      if (t > 18.76 && t < 21.6 && (Math.sin(t * 9 + i * 2) > 0.6)) this.burst(x, y + 30 * s, 60 * s, 0.35, '#ffffff', 'ТУК');
      if (t > 21.66 && t < 22.3) this.exclaim(x, y - 10 * s, seg(t, 21.66 + i * 0.06, 21.9), 0.45);
      if (t > 22.2 && t < 23.0 && i < 2) this.burst(x, y, 90 * s, seg(t, 22.2 + i * 0.12, 22.95), '#ffd21f', 'КАР!'); }
    if (t > 20.58 && t < 21.2) { const [x, y] = P(V(-2.0, 2.3, 0.7)); this.burst(x, y, 110 * s, seg(t, 20.58, 21.15), '#ffffff', 'БУ!'); }
    // ---- soup ----
    { const k = win(24.6, 26.0); if (k > 0) { const [hx, hy] = Hd(c.s2, 0.25); this.soupCloud(W * 0.6, Hh * 0.22, k, t, hx, hy); } }
    if (t > 23.4 && t < 24.4) { const [x, y] = Hd(c.s1, 0.3); this.text('УРРР…', x, y, 54 * s, '#ffffff', { scale: easeOutBack(clamp(seg(t, 23.4, 23.7) * 1), 2), alpha: 1 - seg(t, 24.1, 24.4), rot: -0.1 }); }
    if (t > 26.0 && t < 26.85) { const [x, y] = Hd(c.hero, 0.25); this.exclaim(x + 50 * s, y - 10 * s, seg(t, 26.0, 26.25), 0.75); this.sweat(x, y + 30 * s, t * 2, -1); }
    // ---- mud / rotten ----
    { const k = win(29.3, 30.45); if (k > 0) { const [x, y] = P(V(-0.6, 1.2, 0.6)); this.callout('ИСПОРЧЕНА', x, y, W * 0.32, Hh * 0.17, k, { size: 52, color: '#9ad84a' }); } }
    { const k = win(28.6, 31.0); if (k > 0) { for (let i = 0; i < 4; i++) { const [sx, sy] = P(V(-0.9 + i * 0.6, 1.6 + (i % 2) * 0.2, 0.3)); this.wavy(sx, sy, sx + (i - 1.5) * 20 * s, sy - 170 * s, t + i, seg(t, 28.6 + i * 0.1, 29.2 + i * 0.1)); } } }
    if (t > 28.6 && t < 36.8 && !c.cut) for (let i = 0; i < 7; i++) { const a = t * (2.2 + hash(i) * 1.5) + i * 1.3; const [x, y] = P(V(Math.cos(a) * (1.0 + hash(i + 2) * 0.6), 1.3 + Math.sin(a * 1.7) * 0.5 + hash(i) * 0.4, Math.sin(a) * (1.0 + hash(i + 2) * 0.6))); this.fly(x, y, 9 * s, t, i); }
    if (t > 29.78 && t < 30.6) for (const so of [c.s1, c.s2]) { const [x, y] = Hd(so, 0.35); this.burst(x, y, 85 * s, seg(t, 29.78 + (so === c.s2) * 0.1, 30.5), '#b8f07a', 'ФУ!'); }
    // ---- bored / shooting ----
    if (t > 31.4 && t < 32.1) for (const so of [c.s1, c.s2]) { const [x, y] = Hd(so, 0.3); this.text('Z', x + 40 * s + Math.sin(t * 3) * 10 * s, y - seg(t, 31.4, 32.1) * 60 * s, 56 * s, '#ffffff', { alpha: 1 - seg(t, 31.9, 32.1) }); }
    for (const [t0, v] of c.shots) if (t > t0 && t < t0 + 0.55) { const [x, y] = P(v); this.burst(x, y, 110 * s, seg(t, t0, t0 + 0.5), '#ff8a1a', 'БАХ!'); }
    { const k = win(34.5, 35.55); if (k > 0) { const [x, y] = P(c.plateP); this.callout('ЖЕЛЕЗНАЯ БРОНЯ', x, y, W * 0.5, Hh * 0.16, k, { size: 50, color: '#cfd8e0' }); } }
    if (t > 35.76 && t < 36.4) { const [x, y] = P(c.hitP); this.burst(x, y, 130 * s, seg(t, 35.76, 36.35), '#ffd21f', 'ДЗЫНЬ!'); }
    // ---- eaten / leave ----
    if (t > 39.3 && t < 40.3) for (const so of [c.s1, c.s2]) { const [x, y] = Hd(so, 0.45); this.question(x, y, seg(t, 39.3 + (so === c.s2) * 0.15, 40.3), 0.7); }
    { const k = win(41.9, 45.6); if (k > 0) { this.stamp('СПАССЯ!', k, '#2a9a3a', 0.15, 130, -0.1); this.confetti(t, seg(t, 41.6, 45.6)); } }
    this.subtitles(t); this.end();
  }
}
