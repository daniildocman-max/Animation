// Overlay for «Убежище в школе»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.32, "во"], [0.44, "время"], [0.62, "урока"], [0.9, "вам"], [1.06, "станет"], [1.36, "скучно,"], [2.02, "просто"], [2.18, "выкопайте"], [2.58, "дыру"], [2.78, "под"], [2.92, "своей"], [3.1, "партой"], [3.38, "и"], [3.62, "спрячьтесь"], [4.1, "там."],
  [4.42, "Но"], [4.64, "из-за"], [4.88, "шагов"], [5.12, "учительницы"], [5.72, "земля"], [6.1, "начинает"], [6.48, "осыпаться,"], [7.02, "и"], [7.14, "ваше"], [7.3, "убежище"], [7.84, "вот-вот"], [8.3, "обрушится."],
  [8.94, "Поэтому"], [9.14, "вы"], [9.34, "укрепляете"], [9.82, "стены"], [10.12, "и"], [10.3, "потолок"], [10.64, "деревянными"], [11.1, "балками."], [11.58, "Теперь"], [11.8, "это"], [11.94, "уже"], [12.12, "не"], [12.24, "просто"], [12.52, "яма,"], [12.98, "а"], [13.18, "настоящая"], [13.66, "секретная"], [14.2, "комната."],
  [14.72, "Но"], [14.9, "учительница"], [15.46, "замечает,"], [16.02, "что"], [16.12, "за"], [16.28, "вашей"], [16.46, "партой"], [16.8, "никого"], [17.06, "нет."], [17.42, "Поэтому"], [17.68, "вы"], [17.92, "пробираетесь"], [18.36, "в"], [18.48, "кабинет"], [18.76, "биологии,"],
  [19.42, "крадёте"], [19.68, "манекен"], [20.14, "и"], [20.32, "одеваете"], [20.7, "его"], [20.96, "точь"], [21.34, "в"], [21.42, "точь"], [21.58, "как"], [21.76, "себя."], [22.22, "Теперь"], [22.42, "можно"], [22.68, "спокойно"], [23.12, "прогуливать"], [23.54, "уроки."],
  [24.02, "Ни"], [24.2, "в"], [24.28, "коем"], [24.42, "случае"], [24.74, "не"], [24.96, "повторяйте"], [25.42, "этого"], [25.62, "дома."], [25.96, "Но"], [26.1, "вскоре"], [26.34, "в"], [26.46, "убежище"], [26.84, "становится"], [27.22, "скучно."],
  [27.72, "Поэтому"], [28.08, "вы"], [28.32, "прокапываете"], [28.84, "тоннель"], [29.18, "до"], [29.34, "кабинета"], [29.7, "информатики"], [30.3, "и"], [30.56, "незаметно"], [31.04, "перетаскиваете"], [31.66, "к"], [31.74, "себе"], [31.94, "несколько"], [32.32, "компьютеров."],
  [33.08, "Осталось"], [33.4, "лишь"], [33.6, "позвать"], [33.92, "друзей,"], [34.42, "и"], [34.54, "теперь"], [34.66, "под"], [34.82, "вашей"], [35.1, "партой"], [35.38, "находится"], [35.7, "целая"], [36.26, "игровая"], [36.7, "комната."],
  [37.26, "Поздравляю,"], [37.74, "теперь"], [37.92, "вы"], [38.1, "прогуливаете"], [38.54, "уроки"], [38.88, "с"], [38.98, "пользой."]];
const KEY = new Set(['урока', 'скучно,', 'выкопайте', 'дыру', 'партой', 'спрячьтесь', 'шагов', 'учительницы', 'земля', 'осыпаться,', 'обрушится.', 'укрепляете', 'стены', 'потолок', 'деревянными', 'балками.', 'яма,', 'секретная', 'комната.',
  'замечает,', 'никого', 'нет.', 'пробираетесь', 'биологии,', 'крадёте', 'манекен', 'одеваете', 'точь', 'себя.', 'прогуливать', 'уроки.', 'повторяйте', 'дома.', 'скучно.', 'прокапываете', 'тоннель', 'информатики', 'незаметно', 'перетаскиваете', 'компьютеров.',
  'друзей,', 'игровая', 'Поздравляю,', 'прогуливаете', 'пользой.']);

export class SchoolHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 40.6, subY: 0.79 }); }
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
  bar(x, y, k, v, label, col, shake = 0) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x + shake, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-190 + 6, -40 + 8, 380, 80, 40); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-190, -40, 380, 80, 40); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.roundRect(-176, -26, Math.max(28, 352 * clamp(v)), 52, 26); g.fill(); g.restore(); this.text(label, x + shake, y - 78 * s * sc, 50 * s, '#ffffff', { scale: sc }); }
  ringDashed(x, y, r, t, k, col = '#ff3a2a') { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; for (const [w, c] of [[16 * s, '#111'], [9 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash([30 * s, 20 * s]); g.lineDashOffset = -t * 60 * s; g.beginPath(); g.ellipse(x, y, r * 0.75, r * smooth(clamp(k * 1.5)), 0, 0, 7); g.stroke(); } g.restore(); }
  counter(x, y, k, n, size = 120) { if (k <= 0) return; this.text('×' + n, x, y, size * this.s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2.5), rot: -0.08 }); }
  checklist(items, ts, t, x, y, w = 330) { const s = this.s; items.forEach((it, i) => { if (t < ts[i]) return; const k = seg(t, ts[i], ts[i] + 0.3); const yy = y + i * 78 * s; const sc = easeOutBack(clamp(k * 2), 2); const g = this.g; g.save(); g.translate(x, yy); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(4 * s, 6 * s, w * s, 64 * s, 18 * s); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(0, 0, w * s, 64 * s, 18 * s); g.fill(); g.stroke();
    g.fillStyle = '#7ed957'; g.beginPath(); g.arc(34 * s, 32 * s, 20 * s, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(24 * s, 32 * s); g.lineTo(32 * s, 41 * s); g.lineTo(46 * s, 22 * s); g.stroke();
    g.fillStyle = '#111'; g.font = `800 ${36 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(it, 68 * s, 34 * s); g.restore(); }); }
  zzz(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 0.7 + i / 3) % 1; this.text('Z', x + (u * 50 + Math.sin(u * 8) * 10) * s, y - u * 120 * s, (34 + u * 34) * s, '#ffffff', { alpha: k * Math.sin(u * Math.PI), rot: -0.2 }); } }
  bubble(str, x, y, k, { size = 40, bg = '#ffffff', fg = '#111', tail = 1 } = {}) { if (k <= 0) return; const g = this.g, s = this.s, S = size * s; const sc = easeOutBack(clamp(k * 3), 2.2); g.save(); g.translate(x, y); g.scale(sc, sc); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 1.0, h = S * 1.6;
    g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h * 0.45); g.moveTo(tail * w * 0.1, h / 2 - 2); g.lineTo(tail * w * 0.25, h / 2 + 26 * s); g.lineTo(tail * w * 0.3, h / 2 - 2); g.fill(); g.stroke();
    g.fillStyle = bg; g.fillRect(tail * w * 0.1 - (tail < 0 ? w * 0.2 : 0), h / 2 - 9 * s, w * 0.2, 8 * s); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore(); }
  warn(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5) * s * (1 + Math.sin(t * 10) * 0.03); g.save(); g.translate(x, y); g.scale(sc, sc);
    g.lineJoin = 'round'; g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 14; g.beginPath(); g.moveTo(0, -110); g.lineTo(115, 90); g.lineTo(-115, 90); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#111'; g.font = '800 150px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 0, 20); g.restore(); }
  phone(x, y, k, t, msgs) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 2.5), 2) * s; g.save(); g.translate(x, y); g.rotate(-0.08); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-150 + 8, -250 + 10, 300, 500, 40); g.fill(); g.fillStyle = '#1a1a1e'; g.beginPath(); g.roundRect(-150, -250, 300, 500, 40); g.fill(); g.fillStyle = '#e8eef8'; g.beginPath(); g.roundRect(-132, -222, 264, 444, 24); g.fill();
    g.fillStyle = '#3a8ad8'; g.fillRect(-132, -222, 264, 60); g.fillStyle = '#ffffff'; g.font = '800 30px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ДРУЗЬЯ (2)', 0, -192);
    msgs.forEach(([str, t0, me], i) => { if (t < t0) return; const kk = easeOutBack(clamp((t - t0) * 5), 2); g.save(); g.translate(me ? 50 : -50, -120 + i * 80); g.scale(kk, kk); g.font = '800 28px Mont'; const w = g.measureText(str).width + 30; g.fillStyle = me ? '#7ed957' : '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 3; g.beginPath(); g.roundRect(-w / 2, -26, w, 52, 18); g.fill(); g.stroke(); g.fillStyle = '#111'; g.fillText(str, 0, 2); g.restore(); });
    g.restore(); }
  strike(str, x, y, k, size = 90) { if (k <= 0) return; const s = this.s, g = this.g; const sc = easeOutBack(clamp(k * 3), 2); this.text(str, x, y, size * s, '#ffffff', { scale: sc }); const kk = smooth(seg(k, 0.35, 0.6)); if (kk > 0) { g.save(); g.font = `800 ${size * s}px Mont`; const w = g.measureText(str).width * sc * 0.6; g.strokeStyle = '#111'; g.lineWidth = 22 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - w, y + 10 * s); g.lineTo(x - w + 2 * w * kk, y - 10 * s); g.stroke(); g.strokeStyle = '#e8302a'; g.lineWidth = 13 * s; g.stroke(); g.restore(); } }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); };
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    // ---- hook ----
    { const k = win(0.03, 2.25); if (k > 0) { const sc = easeOutBack(clamp(k * 2.5), 2); this.text('ПРОГУЛ', W / 2, Hh * 0.095, 100 * s, '#ffffff', { scale: sc, stroke: 0.17, rot: -0.04 }); this.text('ПОД ПАРТОЙ?!', W / 2, Hh * 0.095 + 104 * s, 100 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17, rot: -0.04 }); } }
    if (t < T_TEASE) { const [x, y] = P(V(1.45, -2.0, -1.0)); const k = seg(t, 0.15, 0.6); if (k > 0) this.callout('ИГРОВАЯ ПОД ПАРТОЙ', x, y, W * 0.5, Hh * 0.62, k, { size: 44 }); const [dx, dy] = Hd(c.man, 0.25); this.callout('МАНЕКЕН', dx, dy, W * 0.72, Hh * 0.3, seg(t, 0.3, 0.75), { size: 40, color: '#ffffff' }); }
    // ---- bored ----
    { const k = win(1.0, 2.05); if (k > 0) { const v = lerp(0.3, 1.0, seg(t, 1.0, 1.36)); const sh = t > 1.36 ? Math.sin(t * 60) * 6 * s : 0; this.bar(W / 2, Hh * 0.62, k, v, 'СКУКА', v > 0.95 ? '#ff4a3a' : '#ffd21f', sh); } }
    if (t > 1.0 && t < 1.45) { for (let i = 0; i < 3; i++) { const u = seg(t, 1.0 + i * 0.12, 1.45); if (u > 0 && u < 1) this.bubble('бла', W * (0.12 + i * 0.05), Hh * (0.36 + i * 0.07) - u * 40 * s, 1 - Math.abs(u * 2 - 1) * 0.2, { size: 34, tail: 1 }); } }
    if (t > T_BORED + 0.1 && t < 2.0) { const [x, y] = Hd(c.hero, 0.0); this.burst(x, y - 40 * s, 120 * s, seg(t, T_BORED + 0.1, 1.9), '#ffffff', 'БОНК!'); this.dizzy(x, y - 60 * s, t, seg(t, 1.5, 1.7)); }
    if (t > T_IDEA && t < 2.4) { const [x, y] = Hd(c.hero, 0.35); this.exclaim(x, y, seg(t, T_IDEA, 2.25), 0.75); }
    { const k = win(T_HOLE, 3.5); if (k > 0) { const [x, y] = P(V(1.0, -1.6, -0.6)); this.callout('ДЫРА', x, y, x + 260 * s, y - 120 * s, k, { size: 46 }); } }
    { const k = win(3.95, 4.5); if (k > 0) { const [x, y] = Hd(c.hero, 0.25); this.text('ТСС!', x + 120 * s, y - 20 * s, 64 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2.5), rot: 0.1 }); } }
    // ---- steps ----
    for (const st of T_STEP) if (t > st && t < st + 0.45) { c.teacher.group.updateMatrixWorld(true); const v = c.teacher.group.position.clone(); const [x, y] = P(v); this.burst(x + 70 * s, y - 10 * s, 80 * s, seg(t, st, st + 0.42), '#ffd21f', 'ТОП'); }
    { const k = win(5.7, 7.0); if (k > 0) { const [x, y] = P(V(1.8, -0.75, -0.5)); this.callout('ОСЫПАЕТСЯ', x, y, W * 0.72, Hh * 0.33, k, { size: 40 }); } }
    if (t > T_DOOM && t < 8.95) { const [x, y] = Hd(c.hero, 0.25); this.exclaim(x - 90 * s, y, seg(t, T_DOOM, 7.3), 0.6); this.sweat(x, y + 40 * s, t * 2, 1); }
    { const k = win(T_FALL, 9.05); if (k > 0) this.stamp('ОБВАЛ?!', k, '#e8302a', 0.14, 120, -0.1); }
    // ---- beams ----
    { const L = [['СТЕНЫ', T_WALL, V(-0.42, -2.0, -1.2)], ['ПОТОЛОК', T_ROOF, V(0.2, -0.65, -1.2)], ['БАЛКИ', T_BEAM, V(2.52, -1.6, -0.12)]];
      for (const [str, t0, v] of L) { const k = win(t0, 11.55); if (k > 0) { const [x, y] = P(v); this.callout(str, x, y, str === 'БАЛКИ' ? W * 0.72 : W * 0.3, str === 'ПОТОЛОК' ? Hh * 0.13 : str === 'СТЕНЫ' ? Hh * 0.25 : Hh * 0.2, k, { size: 42 }); } } }
    if (t > 9.4 && t < 11.5) { const i = Math.floor(t * 3.6); const u = (t * 3.6) % 1; if (u < 0.6) { const [x, y] = P(V(-0.2 + hash(i) * 2.6, -1.0 - hash(i * 3) * 1.6, -0.5)); this.burst(x, y, 60 * s, u / 0.6, '#ffffff', 'ТУК'); } }
    // ---- secret room ----
    { const k = win(T_YAMA, 13.2); if (k > 0) this.strike('ЯМА', W / 2, Hh * 0.13, k, 100); }
    { const k = win(T_ROOM, 14.65); if (k > 0) this.title('СЕКРЕТНАЯ', Hh * 0.1, k, 96, '#ffd21f', 'КОМНАТА'); }
    // ---- teacher notices ----
    { const k = win(T_SEE, 17.35); if (k > 0) { const [x, y] = Hd(c.teacher, 0.45); this.question(x, y, k, 0.9); } }
    { const k = win(T_EMPTY, 17.35); if (k > 0) { const [x, y] = P(V(c.CHX, 0.5, c.DESK.z)); this.ringDashed(x, y, 170 * s, t, k); this.callout('ПУСТО!', x, y - 120 * s, x - 40 * s, Hh * 0.2, seg(t, 16.8, 17.2), { size: 48, dot: false }); } }
    // ---- biology ----
    { const k = win(18.48, 20.05); if (k > 0) this.tag('БИОЛОГИЯ', k, '#ffffff', '#3a9a4a', 250, 80); }
    if (t > 17.9 && t < 19.4) { const [x, y] = Hd(c.hero, 0.25); this.text('ТСС...', x + 110 * s, y - 20 * s, 50 * s, '#ffffff', { scale: easeOutBack(clamp(seg(t, 17.9, 18.2) * 3), 2), rot: 0.1 }); }
    { const k = win(T_STEAL - 0.2, 20.05); if (k > 0) { const [x, y] = Hd(c.man, 0.2); this.callout('МАНЕКЕН', x, y, W * 0.3, Hh * 0.24, k, { size: 44 }); } }
    // ---- dress-up ----
    { const k = win(20.3, 22.15); if (k > 0) this.checklist(['КОФТА', 'ШТАНЫ', 'ПРИЧЁСКА', 'ЛИЦО'], [20.32, 20.7, 20.96, 21.34], t, 40 * s, Hh * 0.08, 300); }
    { const k = win(T_SELF, 22.15); if (k > 0) { this.stamp('КОПИЯ 100%', k, '#2a9a3a', 0.47, 84, -0.08); const [x, y] = Hd(c.hero, 0.3); this.question(x + 40 * s, y - 20 * s, seg(t, 21.8, 22.1), 0.5); } }
    // ---- skipping ----
    { const k = win(22.5, 24.0); if (k > 0) { const [x, y] = Hd(c.teacher, 0.45); this.bubble('Молодец!', x + 40 * s, y - 20 * s, k, { size: 38 }); const [hx, hy] = Hd(c.hero, 0.2); this.callout('ПРОГУЛ', hx, hy, W * 0.74, Hh * 0.62, seg(t, 23.12, 23.5), { size: 44 }); } }
    // ---- warning ----
    { const k = win(T_WARN, 25.9); if (k > 0) { this.warn(W / 2, Hh * 0.13, k, t); this.stamp('НЕ ПОВТОРЯЙ ДОМА!', seg(t, 24.96, 25.9) > 0 ? win(24.96, 25.9) : 0, '#e8302a', 0.27, 70, -0.06); } }
    // ---- bored again ----
    { const k = win(T_BORE2, 27.75); if (k > 0) { const v = lerp(0.2, 1.0, seg(t, 26.0, 27.3)); this.bar(W / 2, Hh * 0.13, k, v, 'СКУКА', v > 0.9 ? '#ff4a3a' : '#ffd21f', t > 27.2 ? Math.sin(t * 60) * 6 * s : 0); const [x, y] = Hd(c.hero, 0.2); this.zzz(x + 50 * s, y, t, k); } }
    // ---- tunnel ----
    { const k = win(T_TUN, 29.6); if (k > 0) { const hx = c.heroTunX(ts); const a = P(V(hx + 0.5, -2.5, -0.3)), b = P(V(hx + 1.6, -2.5, -0.3)); this.arrowDashed([a, b], t * 2.5, k, '#ffd21f'); this.callout('ТОННЕЛЬ', a[0], a[1] - 30 * s, a[0], Hh * 0.62, seg(t, 28.84, 29.2), { size: 44, dot: false }); } }
    { const k = win(T_INFO, 32.75); if (k > 0) this.tag('ИНФОРМАТИКА', k, '#ffffff', '#2a6ad8', 250, 80); }
    // ---- stealing ----
    if (t > 30.3 && t < 32.9) { const [x, y] = Hd(c.itT, 0.3); this.zzz(x + 30 * s, y, t, win(30.3, 32.9)); }
    { const k = win(30.56, 31.3); if (k > 0) { const [x, y] = Hd(c.hero, 0.25); this.text('ТСС...', x - 100 * s, y - 20 * s, 50 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2), rot: -0.1 }); } }
    { const k = win(31.2, 32.8); if (k > 0) { const n = ts > 32.38 ? 3 : ts > 31.9 ? 2 : 1; this.counter(W * 0.78, Hh * 0.62, k, n, 130); this.text('ПК', W * 0.78, Hh * 0.62 + 100 * s, 56 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2) }); } }
    // ---- calling friends ----
    { const k = win(T_CALL, 34.4); if (k > 0) this.phone(W * 0.76, Hh * 0.28, k, t, [['го ко мне!', 33.25, 1], ['куда??', 33.65, 0], ['под партой!', 33.95, 1]]); }
    // ---- gaming ----
    { const k = win(T_GROOM, 37.2); if (k > 0) this.title('ИГРОВАЯ', Hh * 0.1, k, 104, '#ffd21f', 'КОМНАТА'); }
    { const k = win(T_FIN, 41.6, 0.01); if (k > 0) { this.title('ПРОГУЛ', Hh * 0.08, k, 96, '#ffffff'); } }
    { const k = win(T_USE, 41.6, 0.01); if (k > 0) this.stamp('С ПОЛЬЗОЙ!', k, '#2a9a3a', 0.17, 100, -0.1); }
    if (t > 37.3) { const [x, y] = Hd(c.hero, 0.3); const u = (t * 0.8) % 1; this.star(x + 80 * s, y - 20 * s - u * 30 * s, 26 * s * Math.sin(u * Math.PI), '#ffd21f'); }
    this.subtitles(t); this.end();
  }
}
const T_TEASE = 0.92, T_BORED = 1.36, T_IDEA = 2.02, T_HOLE = 2.58, T_STEP = [4.88, 5.3, 5.72, 6.1, 6.48], T_DOOM = 7.02, T_FALL = 8.3, T_WALL = 9.82, T_ROOF = 10.3, T_BEAM = 11.1, T_YAMA = 12.52, T_ROOM = 13.66,
  T_SEE = 15.46, T_EMPTY = 16.46, T_STEAL = 19.68, T_SELF = 21.58, T_WARN = 24.02, T_BORE2 = 25.96, T_TUN = 28.32, T_INFO = 29.7, T_CALL = 33.08, T_GROOM = 36.26, T_FIN = 37.26, T_USE = 38.98;
