// Overlay for «Раскрыли шпиона»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';
import { SPY_LUMP, SPY_ROWS, SPY_X1 } from './spy_models.js';

const WORDS = [[0.0, "Когда"], [0.34, "этот"], [0.54, "немецкий"], [0.94, "солдат"], [1.24, "намазывал"], [1.66, "масло"], [1.96, "на"], [2.1, "хлеб,"], [2.46, "его"], [2.52, "товарищи"], [2.98, "с"], [3.08, "подозрением"], [3.68, "наблюдали"], [4.18, "за"], [4.34, "ним,"],
  [4.6, "и"], [4.66, "он"], [4.78, "не"], [4.96, "мог"], [5.06, "понять,"], [5.36, "в"], [5.56, "чём"], [5.72, "же"], [5.86, "тут"], [6.02, "дело."], [6.42, "И"], [6.52, "тогда"], [6.72, "товарищи"], [7.12, "протянули"], [7.48, "ему"], [7.64, "ещё"], [7.96, "один"], [8.14, "ломтик"], [8.48, "хлеба,"],
  [8.88, "чтобы"], [9.02, "посмотреть,"], [9.68, "допустит"], [10.06, "ли"], [10.16, "он"], [10.32, "ошибку"], [10.66, "снова."], [11.04, "И"], [11.2, "когда"], [11.36, "он"], [11.52, "вновь"], [11.8, "намазал"], [12.1, "масло"], [12.38, "на"], [12.54, "хлеб,"],
  [12.8, "его"], [12.9, "сразу"], [13.2, "же"], [13.38, "схватили,"], [13.9, "поняв,"], [14.14, "что"], [14.24, "он"], [14.44, "тайный"], [14.74, "шпион."], [15.28, "Не"], [15.44, "повторяйте"], [15.94, "этого"], [16.16, "дома."],
  [16.44, "А"], [16.6, "дело"], [16.76, "было"], [17.0, "в"], [17.08, "том,"], [17.22, "что"], [17.38, "он"], [17.56, "намазывал"], [18.0, "масло,"], [18.44, "начиная"], [18.68, "с"], [18.88, "краёв"], [19.22, "и"], [19.4, "двигаясь"], [19.78, "к"], [19.98, "центру."],
  [20.4, "В"], [20.5, "то"], [20.58, "время,"], [20.9, "как"], [21.0, "все"], [21.16, "немцы"], [21.4, "наносили"], [21.8, "масло,"], [22.28, "начиная"], [22.44, "от"], [22.58, "центра"], [22.92, "и"], [23.08, "равномерно"], [23.6, "размазывая"], [24.24, "его"], [24.42, "во"], [24.62, "все"], [24.78, "стороны."],
  [25.24, "Ведь"], [25.42, "так"], [25.66, "получалось"], [26.06, "экономить"], [26.46, "масло"], [26.86, "и"], [26.98, "избегать"], [27.36, "излишков,"], [27.84, "а"], [27.94, "шпион"], [28.2, "был"], [28.38, "не"], [28.52, "в"], [28.64, "курсе"], [28.86, "этой"], [29.04, "особенности."]];
const KEY = new Set(['немецкий', 'солдат', 'масло', 'хлеб', 'подозрением', 'наблюдали', 'понять', 'ломтик', 'ошибку', 'снова', 'вновь', 'намазал', 'схватили', 'тайный', 'шпион', 'дома', 'повторяйте', 'краёв', 'центру', 'немцы', 'центра', 'равномерно', 'стороны', 'экономить', 'излишков', 'курсе', 'особенности']);
const clean = (w) => w.replace(/[.,!?]+$/, '');

export class SpyHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 31.8, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = clean(p.words[0]);
    this.text(w, this.W / 2, this.H * this.subY, S, KEY.has(w.toLowerCase()) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  tag(str, k, col = '#ffffff', bg = '#e8302a', y = 300, x = 44) {
    if (k <= 0) return; const g = this.g, s = this.s, S = 52 * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x * s + w / 2, y * s); g.rotate(-0.05); g.scale(sc, sc); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  bar(x, y, k, v, label, col, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const hot = v > 0.97; const wob = hot ? Math.sin(t * 40) * 4 : 0; g.save(); g.translate(x + wob * s, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-190 + 6, -36 + 8, 380, 72, 36); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-190, -36, 380, 72, 36); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.roundRect(-176, -22, Math.max(28, 352 * clamp(v)), 44, 22); g.fill(); g.restore();
    this.text(label, x + wob * s, y - 70 * s * sc, 46 * s, hot && Math.sin(t * 20) > 0 ? '#ff4a3a' : '#ffffff', { scale: sc }); this.text(Math.round(v * 100) + '%', x + wob * s, y + 2 * s, 40 * s, '#111', { scale: sc, stroke: 0, shadow: false }); }
  mark(x, y, r, k, ok) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.6); g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(ok ? 0 : 0.0);
    g.fillStyle = ok ? '#3ac24a' : '#e8302a'; g.strokeStyle = '#111'; g.lineWidth = r * 0.14; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [w, c] of [[r * 0.36, '#111'], [r * 0.22, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); if (ok) { g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.5, -r * 0.35); } else { g.moveTo(-r * 0.4, -r * 0.4); g.lineTo(r * 0.4, r * 0.4); g.moveTo(r * 0.4, -r * 0.4); g.lineTo(-r * 0.4, r * 0.4); } g.stroke(); } g.restore(); }
  warn(k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2); const x = this.W / 2, y = this.H * 0.085; g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.rotate(Math.sin(k * 30) * 0.03 * (1 - clamp(k * 2)));
    g.lineJoin = 'round'; g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.moveTo(8, -110 + 10); g.lineTo(130 + 8, 105 + 10); g.lineTo(-122 + 8, 105 + 10); g.closePath(); g.fill();
    g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 12; g.beginPath(); g.moveTo(0, -110); g.lineTo(125, 105); g.lineTo(-125, 105); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#e8302a'; g.lineWidth = 10; g.beginPath(); g.moveTo(0, -78); g.lineTo(98, 88); g.lineTo(-98, 88); g.closePath(); g.stroke(); g.restore();
    this.text('!', x, y + 20 * s * sc, 150 * s * sc, '#111', { stroke: 0, shadow: false });
    this.title('НЕ ПОВТОРЯЙТЕ', this.H * 0.185, seg(k, 0.1, 1), 88, '#ffffff'); this.title('ДОМА!', this.H * 0.185 + 104 * s, seg(k, 0.2, 1), 120, '#ff4a3a'); }
  rewind(t, k) { if (k <= 0) return; const g = this.g, s = this.s, W = this.W, H = this.H; g.save(); g.globalAlpha = 0.25 * k; for (let y = 0; y < H; y += 6 * s) { g.fillStyle = '#000'; g.fillRect(0, y, W, 2 * s); } g.restore();
    const x = W * 0.5, y = H * 0.42; g.save(); g.translate(x, y); g.scale(s * 1.4, s * 1.4); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8; for (const dx of [-40, 30]) { g.beginPath(); g.moveTo(dx + 30, -50); g.lineTo(dx - 40, 0); g.lineTo(dx + 30, 50); g.closePath(); g.fill(); g.stroke(); } g.restore();
    this.text('ПЕРЕМОТКА', x, y + 120 * s, 64 * s, '#ffffff', { alpha: Math.sin(t * 30) > -0.3 ? 1 : 0.5 }); }
  // dashed polyline (no head) + arrowhead
  dashed(pts, phase, k, col, w = 10) { if (k <= 0 || pts.length < 2) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [lw, c] of [[w * 1.7 * s, '#111'], [w * s, col]]) { g.strokeStyle = c; g.lineWidth = lw; g.setLineDash([22 * s, 16 * s]); g.lineDashOffset = -phase * 40 * s; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); } g.setLineDash([]);
    const a = pts[pts.length - 2], b = pts[pts.length - 1]; const ang = Math.atan2(b[1] - a[1], b[0] - a[0]); g.translate(b[0], b[1]); g.rotate(ang); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.moveTo(18 * s, 0); g.lineTo(-18 * s, -18 * s); g.lineTo(-18 * s, 18 * s); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  eyeIcon(x, y, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.4) * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(-48, 0); g.quadraticCurveTo(0, -42, 48, 0); g.quadraticCurveTo(0, 42, -48, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(4, 2, 15, 0, 7); g.fill();
    g.fillStyle = '#e8302a'; g.beginPath(); g.moveTo(-50, -24); g.lineTo(50, -12); g.lineTo(50, -2); g.lineTo(-50, -14); g.closePath(); g.fill(); g.stroke(); g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); };
    const eye = (ch) => { ch.group.updateMatrixWorld(true); return P(ch.head.localToWorld(V(0, 0.33, 0.3))); };
    const win = (a, b, fade = 0.2) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const SP = (sl, q, up = 0.004) => P(c.slicePoint(sl, q, up));
    // ---- hook ----
    { const k = win(0.03, 1.32, 0.05); if (k > 0) { const sc = easeOutBack(clamp(k * 3), 2); this.text('РАСКРЫЛИ', W / 2, Hh * 0.1, 100 * s, '#ffffff', { scale: sc, stroke: 0.17, rot: -0.04 }); this.text('ШПИОНА?!', W / 2, Hh * 0.1 + 106 * s, 112 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3 - 0.25), 2), stroke: 0.17, rot: -0.04 });
      for (const ch of [c.A, c.B]) { const [x, y] = Hd(ch, 0.5); this.exclaim(x, y, seg(t, 0.1 + (ch === c.B) * 0.12, 0.5), 0.7); }
      const [x, y] = Hd(c.spy, 0.0); this.burst(x + 170 * s, y + 150 * s, 130 * s, 0.35 + 0.3 * seg(t, 0, 1.3), '#ffffff', 'ХВАТЬ!'); } }
    if (t > 1.28 && t < 1.62) this.rewind(t, 1);
    // ---- insert 1 ----
    { const k = win(1.66, 2.44, 0.05); if (k > 0) { const [x, y] = SP(c.sL, SPY_LUMP); this.callout('МАСЛО', x, y, x - 120 * s, y - 300 * s, k, { size: 46 }); }
      const k2 = win(2.1, 2.44, 0.05); if (k2 > 0) { const [x, y] = SP(c.sL, [0.25, -0.35]); this.callout('ХЛЕБ', x, y, x + 120 * s, y + 230 * s, k2, { size: 46 }); } }
    // ---- suspicion: sight lines + meter ----
    const lines = (a, b, tgt) => { const k = win(a, b); if (k <= 0) return; for (const [ch, d] of [[c.A, 0], [c.B, 0.12], [c.C, 0.24]]) { const e = eye(ch), q = P(tgt); const kk = seg(t, a + d, a + d + 0.4); if (kk <= 0) continue; const m = [lerp(e[0], q[0], kk * 0.85), lerp(e[1], q[1], kk * 0.85)]; this.dashed([e, m], t * 2, k, '#ff4a3a', 8); } };
    if (!c.ins) { lines(2.6, 4.55, c.s1.position); lines(9.3, 10.98, c.s2.position.clone().add(V(0, 0.02, 0))); }
    { const k = win(2.9, 13.8, 0.3); if (k > 0 && !(t > 4.75 && t < 6.35)) { const v = ts < 6.4 ? lerp(0.08, 0.45, seg(ts, 3.0, 4.6)) : ts < 8.9 ? 0.45 : ts < 11 ? lerp(0.45, 0.72, seg(ts, 9.0, 10.8)) : lerp(0.72, 1.0, seg(ts, 11.5, 12.7));
      this.bar(W / 2, Hh * 0.115, k, v, 'ПОДОЗРЕНИЕ', v > 0.97 ? '#ff2a1a' : v > 0.6 ? '#ff8a2a' : '#ffd21f', t); } }
    { const k = win(3.1, 4.55); if (k > 0) for (const [ch, d] of [[c.A, 0], [c.B, 0.15], [c.C, 0.3]]) { const [x, y] = Hd(ch, 0.45); this.eyeIcon(x, y, seg(t, 3.1 + d, 3.6 + d) * k, 0.8); } }
    // ---- confused ----
    { const k = win(4.85, 6.35); if (k > 0) { const [x, y] = Hd(c.spy, 0.35); this.question(x - 30 * s, y, seg(t, 4.85, 6.3), 1.2); this.question(x + 120 * s, y + 40 * s, seg(t, 5.2, 6.3), 0.8); this.question(x - 170 * s, y + 70 * s, seg(t, 5.55, 6.3), 0.7); this.sweat(x, y + 120 * s, t * 2, 1); } }
    // ---- another slice ----
    { const k = win(7.6, 8.8); if (k > 0) { const [x, y] = P(c.s2.position.clone().add(V(0, 0.03, 0))); this.callout('ЕЩЁ ЛОМТИК', x, y, x - 60 * s, y - 330 * s, k, { size: 46 }); } }
    // ---- test ----
    { const k = win(9.02, 10.3); if (k > 0) this.stamp('ПРОВЕРКА', k, '#e8302a', 0.63, 96, -0.1); }
    if (t > 10.2 && t < 10.98) { const [x, y] = Hd(c.spy, 0.1); this.sweat(x, y, t * 2, -1); }
    // ---- insert 2 ----
    { const k = win(11.52, 12.74, 0.05); if (k > 0) this.tag('СНОВА!', k, '#ffffff', '#e8302a', 300, 60); }
    // ---- grab ----
    if (t > 13.38 && t < 13.95) { const [x, y] = Hd(c.spy, 0.0); this.burst(x + 190 * s, y + 160 * s, 150 * s, seg(t, 13.38, 13.95), '#ffffff', 'ХВАТЬ!'); }
    if (t > 12.85 && t < 14.4) for (const ch of [c.A, c.B, c.C]) { const [x, y] = Hd(ch, 0.5); this.exclaim(x, y, seg(t, 12.85 + (ch === c.B) * 0.1 + (ch === c.C) * 0.2, 13.3), 0.6); }
    { const k = win(14.44, 15.26, 0.1); if (k > 0) { this.stamp('ШПИОН!', k, '#e8302a', 0.2, 150, -0.12); this.tag('ТАЙНЫЙ', seg(t, 14.44, 14.8), '#111', '#ffd21f', 250, 70); } }
    { const k = win(15.3, 16.42, 0.1); if (k > 0) this.warn(k); }
    // ---- explanation: the spy (edges → centre) ----
    if (c.ins && t > 16.44 && t < 20.34) {
      this.tag('ШПИОН', win(16.5, 20.34, 0.05), '#ffffff', '#e8302a', 230, 60);
      { const k = win(17.4, 20.34, 0.05); if (k > 0) SPY_ROWS.forEach((yy, i) => { const kk = seg(t, 17.4 + i * 0.12, 17.8 + i * 0.12); if (kk <= 0) return; const pts = []; for (let j = 0; j <= 12; j++) { const g = j / 12 * kk; pts.push(SP(c.sL, [lerp(SPY_LUMP[0] + 0.03, SPY_X1, g), lerp(SPY_LUMP[1], yy, Math.min(1, g * 4))], 0.012)); } this.dashed(pts, t * 1.5, k * 0.95, '#ff4a3a', 6); }); }
      { const k2 = win(18.88, 20.34, 0.05); if (k2 > 0) { const [x, y] = SP(c.sL, SPY_LUMP, 0.01); this.callout('С КРАЯ', x, y, x + 20 * s, y - 330 * s, k2, { size: 48 }); } }
      { const k3 = win(19.78, 20.34, 0.02); if (k3 > 0) { const [x, y] = SP(c.sL, [SPY_X1 - 0.04, -0.1], 0.01); this.callout('ЧЕРЕЗ ВЕСЬ ХЛЕБ', x, y, x - 60 * s, y + 330 * s, k3, { size: 46 }); } }
    }
    // ---- all Germans (sync) ----
    { const k = win(20.4, 21.84, 0.05); if (k > 0) { this.title('ВСЕ НЕМЦЫ', Hh * 0.12, k, 96, '#ffffff'); for (const ch of [c.A, c.B, c.C]) { const [x, y] = Hd(ch, 0.45); this.mark(x, y, 34 * s, seg(t, 21.0 + (ch === c.B) * 0.1 + (ch === c.C) * 0.2, 21.4), true); } } }
    // ---- explanation: Germans (centre → all sides) ----
    if (c.ins && t > 21.84 && t < 25.15) {
      this.tag('НЕМЦЫ', win(21.9, 25.15, 0.05), '#ffffff', '#2a9a3a', 230, 60);
      { const k = win(22.44, 23.5, 0.1); if (k > 0) { const [x, y] = SP(c.sR, c.CEN); this.callout('ОТ ЦЕНТРА', x, y, x - 30 * s, y - 330 * s, k, { size: 48, color: '#7ed957' }); } }
      { const k = win(23.08, 25.15, 0.05); if (k > 0) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; const p0 = SP(c.sR, [c.CEN[0] + Math.cos(a) * 0.08, c.CEN[1] + Math.sin(a) * 0.08], 0.01), p1 = SP(c.sR, [c.CEN[0] + Math.cos(a) * 0.36, c.CEN[1] + Math.sin(a) * 0.36], 0.01); const kk = seg(t, 23.08 + i * 0.06, 23.5 + i * 0.06); if (kk > 0) this.dashed([p0, [lerp(p0[0], p1[0], kk), lerp(p0[1], p1[1], kk)]], t * 1.5, k, '#7ed957', 7); } }
      { const k = win(23.3, 25.15, 0.05); if (k > 0) this.callout('РАВНОМЕРНО', W * 0.5, Hh * 0.62, W * 0.5, Hh * 0.66, k, { size: 50, color: '#7ed957', dot: false }); }
    }
    // ---- comparison ----
    if (c.ins && t > 25.3) {
      const k = win(25.45, 27.8, 0.03); const [lx, ly] = SP(c.sL, [0, -0.5]), [rx, ry] = SP(c.sR, [0, -0.5]);
      this.text('ШПИОН', lx, ly + 70 * s, 54 * s, '#ff6a5a', { scale: easeOutBack(clamp(k * 3), 2) }); this.text('НЕМЦЫ', rx, ry + 70 * s, 54 * s, '#7ed957', { scale: easeOutBack(clamp(k * 3), 2) });
      const [lt, lty] = SP(c.sL, [0, 0.55]), [rt, rty] = SP(c.sR, [0, 0.55]); this.mark(lt, lty - 40 * s, 48 * s, seg(t, 25.7, 26.1) * k, false); this.mark(rt, rty - 40 * s, 48 * s, seg(t, 25.55, 25.95) * k, true);
      { const kk = win(26.06, 27.8, 0.03); if (kk > 0) { const [x, y] = SP(c.sR, [0.2, 0.05]); this.callout('ЭКОНОМИЯ', x, y, x, Hh * 0.27, kk, { size: 46, color: '#7ed957' }); } }
      { const kk = win(27.0, 27.8, 0.03); if (kk > 0) { const [x, y] = SP(c.sL, SPY_LUMP, 0.02); this.callout('ИЗЛИШКИ', x, y, x, Hh * 0.68, kk, { size: 46, color: '#ff8a7a' }); } }
    }
    // ---- clueless spy ----
    { const k = win(27.9, 29.62, 0.05); if (k > 0) { const [x, y] = Hd(c.spy, 0.35); this.question(x, y, seg(t, 28.0, 29.6), 1.2); this.question(x + 130 * s, y + 50 * s, seg(t, 28.3, 29.6), 0.8); this.sweat(x - 20 * s, y + 140 * s, t * 2, -1); } }
    { const k = win(28.64, 29.62, 0.05); if (k > 0) this.stamp('НЕ В КУРСЕ', k, '#e8302a', 0.2, 96, -0.1); }
    // ---- final ----
    { const k = win(29.7, 31.9, 0.05); if (k > 0) { this.title('ШПИОНА ВЫДАЛО', Hh * 0.1, k, 84, '#ffffff'); this.title('МАСЛО!', Hh * 0.1 + 100 * s, seg(t, 29.9, 31.9), 130, '#ffd21f'); } }
    this.subtitles(t); this.end();
  }
}
