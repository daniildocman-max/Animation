// Overlay for «Ты останавливаешь время»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Представь,"], [0.52, "что"], [0.64, "ты"], [0.76, "можешь"], [1.02, "останавливать"], [1.64, "время."], [2.06, "Теперь"], [2.28, "ты"], [2.44, "можешь"], [2.66, "делать"], [2.98, "всё,"], [3.26, "что"], [3.44, "захочешь,"], [3.96, "и"], [4.04, "никто"], [4.24, "тебе"], [4.4, "не"], [4.6, "помешает."],
  [5.22, "Сначала"], [5.42, "ты"], [5.64, "используешь"], [6.04, "свои"], [6.24, "силы"], [6.56, "для"], [6.72, "чего-то"], [7.02, "безобидного."], [7.6, "Ты"], [7.78, "останавливаешь"], [8.26, "время"], [8.56, "и"], [8.74, "вдоволь"], [9.06, "высыпаешься"], [9.66, "перед"], [9.78, "школой."],
  [10.16, "А"], [10.28, "когда"], [10.46, "становится"], [10.86, "скучно,"], [11.42, "ты"], [11.56, "останавливаешь"], [12.04, "время"], [12.36, "и"], [12.56, "изучаешь"], [12.96, "весь"], [13.16, "учебник,"], [13.62, "чтобы"], [13.78, "удивить"], [14.14, "свою"], [14.3, "молодую"], [14.66, "учительницу."],
  [15.28, "Но"], [15.52, "со"], [15.68, "временем"], [15.98, "ты"], [16.16, "начинаешь"], [16.5, "пользоваться"], [16.98, "силами"], [17.34, "для"], [17.52, "ужасных"], [17.94, "вещей."],
  [18.44, "Сначала"], [18.68, "ты"], [18.86, "крадёшь"], [19.2, "жвачку"], [19.6, "в"], [19.72, "магазине,"], [20.18, "а"], [20.36, "через"], [20.52, "время"], [20.72, "выносишь"], [21.14, "целые"], [21.48, "продуктовые"], [21.96, "тележки"], [22.36, "с"], [22.5, "кучей"], [22.72, "чипсов"], [23.12, "и"], [23.34, "колой."],
  [23.7, "А"], [23.84, "ещё"], [24.0, "позже"], [24.38, "угоняешь"], [24.8, "крутые"], [25.08, "машины"], [25.4, "и"], [25.6, "грабишь"], [25.9, "банки,"], [26.34, "прямо"], [26.54, "как"], [26.74, "в"], [26.88, "видеоигре."],
  [27.42, "Но"], [27.6, "потом"], [27.86, "тебе"], [28.06, "становится"], [28.42, "стыдно"], [28.84, "за"], [29.02, "все"], [29.1, "свои"], [29.3, "поступки,"], [29.88, "поэтому"], [30.02, "ты"], [30.2, "возвращаешь"], [30.8, "всё,"], [31.02, "что"], [31.14, "украл."],
  [31.54, "И"], [31.66, "теперь"], [31.84, "ты"], [32.06, "используешь"], [32.44, "свои"], [32.62, "часы"], [33.0, "только"], [33.2, "для"], [33.42, "хороших"], [33.84, "дел."],
  [34.04, "Ты"], [34.16, "останавливаешь"], [34.7, "время"], [34.94, "и"], [35.14, "спасаешь"], [35.52, "людей"], [35.8, "из"], [36.0, "горящего"], [36.42, "здания."], [36.88, "Помогаешь"], [37.24, "обезвредить"], [37.68, "грабителей"], [38.12, "в"], [38.3, "банке."],
  [38.76, "Спасаешь"], [39.16, "человека,"], [39.78, "которого"], [39.9, "едва"], [40.32, "не"], [40.44, "сбила"], [40.68, "машина."], [41.18, "И"], [41.34, "теперь"], [41.52, "ты"], [41.66, "новый"], [41.9, "супергерой."],
  [42.56, "А"], [42.66, "как"], [42.76, "бы"], [42.88, "ты"], [43.06, "использовал"], [43.44, "такие"], [43.72, "силы?"], [44.2, "Пиши"], [44.38, "в"], [44.48, "комментарии."]];
const KEY = new Set(['останавливать', 'время.', 'всё,', 'никто', 'безобидного.', 'останавливаешь', 'вдоволь', 'высыпаешься', 'скучно,', 'весь', 'учебник,', 'удивить', 'учительницу.', 'ужасных', 'вещей.', 'крадёшь', 'жвачку', 'тележки', 'чипсов', 'колой.',
  'угоняешь', 'крутые', 'машины', 'грабишь', 'банки,', 'видеоигре.', 'стыдно', 'возвращаешь', 'украл.', 'часы', 'хороших', 'спасаешь', 'горящего', 'здания.', 'обезвредить', 'грабителей', 'человека,', 'машина.', 'супергерой.', 'силы?', 'комментарии.']);

export class TimeHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 45.6, subY: 0.79 }); }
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
  tag(str, k, col = '#ffffff', bg = '#e8302a', y = 300, x = 44, icon = null) {
    if (k <= 0) return; const g = this.g, s = this.s, S = 50 * s; g.save(); g.font = `800 ${S}px Mont`; const iw = icon ? S * 1.1 : 0; const w = g.measureText(str).width + S + iw; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x * s + w / 2, y * s); g.rotate(-0.04); g.scale(sc, sc); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke();
    if (icon === 'pause') { g.fillStyle = col; for (const dx of [0, 0.32]) { g.beginPath(); g.roundRect(-w / 2 + S * (0.45 + dx), -S * 0.42, S * 0.2, S * 0.84, S * 0.06); g.fill(); } }
    if (icon === 'rew') { g.fillStyle = col; for (const dx of [0, 0.45]) { g.beginPath(); g.moveTo(-w / 2 + S * (0.45 + dx), 0); g.lineTo(-w / 2 + S * (0.9 + dx), -S * 0.4); g.lineTo(-w / 2 + S * (0.9 + dx), S * 0.4); g.closePath(); g.fill(); } }
    g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, iw / 2, S * 0.04); g.restore();
  }
  bar(x, y, k, v, label, col) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-190 + 6, -40 + 8, 380, 80, 40); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-190, -40, 380, 80, 40); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.roundRect(-176, -26, Math.max(28, 352 * clamp(v)), 52, 26); g.fill(); g.restore(); this.text(label, x, y - 78 * s * sc, 50 * s, '#ffffff', { scale: sc }); }
  zzz(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 0.7 + i / 3) % 1; this.text('Z', x + (20 + u * 70 + Math.sin(u * 6 + i) * 12) * s, y - u * 150 * s, (40 + u * 40) * s, '#ffffff', { alpha: k * Math.sin(u * Math.PI), rot: -0.2 }); } }
  heart(x, y, r, col = '#ff4a6a') { const g = this.g; g.save(); g.translate(x, y); g.beginPath(); g.moveTo(0, r * 0.35); g.bezierCurveTo(-r * 1.1, -r * 0.4, -r * 0.5, -r * 1.15, 0, -r * 0.5); g.bezierCurveTo(r * 0.5, -r * 1.15, r * 1.1, -r * 0.4, 0, r * 0.35); g.closePath(); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = r * 0.16; g.fill(); g.stroke(); g.restore(); }
  hearts(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 4; i++) { const u = (t * 0.8 + i / 4) % 1; const sc = easeOutBack(clamp(u * 4), 2) * k; this.heart(x + Math.sin(i * 2.3 + u * 3) * 70 * s, y - u * 140 * s, 30 * s * sc); } }
  horns(x, y, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * 40, 20); g.quadraticCurveTo(sd * 60, -30, sd * 95, -70); g.quadraticCurveTo(sd * 72, -10, sd * 78, 20); g.closePath(); g.fillStyle = '#e8202a'; g.strokeStyle = '#111'; g.lineWidth = 8; g.fill(); g.stroke(); } g.restore(); }
  hahaha(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 0.9 + i / 3) % 1; this.text('ХА', x + (i - 1) * 95 * s + Math.sin(t * 20 + i) * 6 * s, y - u * 110 * s, (46 + u * 20) * s, '#ff3b30', { alpha: k * Math.sin(u * Math.PI), rot: (i - 1) * 0.2 }); } }
  counter(x, y, k, n, size = 120) { if (k <= 0) return; const s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); this.text('×' + n, x, y, size * s * sc, '#ffd21f', { rot: -0.12 }); }
  cloud(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y + Math.sin(t * 2) * 6 * s); g.scale(sc, sc);
    g.strokeStyle = '#5ab8ff'; g.lineWidth = 7; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const u = (t * 2.2 + i / 6) % 1; const xx = -70 + i * 28; g.globalAlpha = 1 - u; g.beginPath(); g.moveTo(xx, 30 + u * 120); g.lineTo(xx - 6, 52 + u * 120); g.stroke(); } g.globalAlpha = 1;
    g.fillStyle = '#6a7484'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); for (const [cx, cy, r] of [[-60, 0, 42], [-15, -25, 55], [40, -10, 48], [80, 10, 34]]) { g.moveTo(cx + r, cy); g.arc(cx, cy, r, 0, 7); } g.fill(); g.beginPath(); g.roundRect(-100, 0, 215, 42, 21); g.fill(); g.restore(); }
  stars(x, y, n, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 5; i++) { const on = i < n; const pop = on ? easeOutBack(clamp((n - i) * 1.5), 2.5) : 1; const bl = on && Math.sin(t * 10 + i) > 0.2; this.star(x - (4 - i) * 66 * s, y, 30 * s * pop * k, on ? (bl ? '#ffffff' : '#ffd21f') : 'rgba(60,60,60,0.6)'); } }
  minimap(x, y, r, t, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc, sc);
    g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = 'rgba(40,60,50,0.85)'; g.fill(); g.save(); g.clip(); g.strokeStyle = '#8a9a8a'; g.lineWidth = 18 * s; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(-r, i * 60 * s - (t * 80 * s) % (60 * s)); g.lineTo(r, i * 60 * s - (t * 80 * s) % (60 * s)); g.stroke(); } g.lineWidth = 26 * s; g.strokeStyle = '#c8c8b8'; g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke();
    g.fillStyle = '#ff3a2a'; for (let i = 0; i < 3; i++) { const a = t * 0.8 + i * 2; g.beginPath(); g.arc(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.5, 9 * s, 0, 7); g.fill(); } g.restore();
    g.lineWidth = 8 * s; g.strokeStyle = '#111'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); g.fillStyle = '#ffd21f'; g.beginPath(); g.moveTo(22 * s, 0); g.lineTo(-14 * s, -14 * s); g.lineTo(-8 * s, 0); g.lineTo(-14 * s, 14 * s); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  bubble(x, y, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.roundRect(-95, -70, 190, 120, 34); g.moveTo(-40, 48); g.lineTo(-62, 92); g.lineTo(-2, 50); g.fill(); g.stroke(); g.fillStyle = '#111'; for (let i = -1; i <= 1; i++) { g.beginPath(); g.arc(i * 44, -10, 12, 0, 7); g.fill(); } g.restore(); }
  shock(x, y, k) { if (k <= 0 || k >= 1) return; const g = this.g, s = this.s; const r = easeOut(k) * this.H * 0.9; g.save(); g.globalAlpha = (1 - k) * 0.9; for (const [w, c] of [[26 * s, 'rgba(90,200,255,0.5)'], [9 * s, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); } g.restore(); }
  implode(x, y, k) { if (k <= 0 || k >= 1) return; const g = this.g, s = this.s; const r = (1 - easeOut(k)) * this.H * 0.7; g.save(); g.globalAlpha = k * 0.7 + 0.2; g.strokeStyle = '#ffffff'; g.lineWidth = 7 * s; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam);
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); };
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const watchP = () => { c.watch.updateMatrixWorld(true); return P(c.watch.getWorldPosition(V(0, 0, 0))); };
    // ---- time-stop shock rings + badge ----
    for (const f of c.FZ) { if (t > f.s - 0.02 && t < f.s + 0.75) { const [x, y] = watchP(); this.shock(x, y, seg(t, f.s, f.s + 0.7)); } if (f.e < 90 && t > f.e && t < f.e + 0.4) { const [x, y] = watchP(); this.implode(x, y, seg(t, f.e, f.e + 0.38)); } }
    if (c.fs && t > 5.5 && t > c.fs.f.s + 0.35 && t < c.fs.f.e && !(t > 26.35 && t < 27.3) && !(t > 30.2 && t < 31.4)) this.tag('ВРЕМЯ СТОИТ', seg(t, c.fs.f.s + 0.35, c.fs.f.s + 0.7), '#ffffff', '#2f8fe8', 205, 40, 'pause');
    // ---- hook ----
    if (t < 0.95) { const [x, y] = Hd(c.hero, 0.45); this.exclaim(x, y, seg(t, 0.12, 0.5), 0.7); }
    { const k = win(0.98, 5.0); if (k > 0) { this.text('ТЫ ОСТАНОВИЛ', W / 2, Hh * 0.095, 90 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('ВРЕМЯ?!', W / 2, Hh * 0.095 + 98 * s, 110 * s, '#5ad8ff', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17 }); } }
        if (t > 5.15 && t < 5.6) { const [x, y] = Hd(c.cop, 0.45); this.question(x, y, seg(t, 5.15, 5.6), 0.7); }
    // ---- bedroom ----
    if ((t > 5.9 && t < 6.95) || (t > 8.3 && t < 9.85)) { const [x, y] = Hd(c.hero, 0.0); this.zzz(x, y - 20 * s, t, t < 7 ? win(5.9, 6.95) : win(8.3, 9.85)); }
    if (t > 6.98 && t < 7.9) { c.alarm.updateMatrixWorld(true); const [x, y] = P(c.alarm.localToWorld(V(0, 0.35, 0))); const k = ((t - 6.98) % 0.45) / 0.45; this.burst(x + 40 * s, y - 70 * s, 120 * s, k, '#ffd21f', 'ДЗЫНЬ!'); }
    { const k = win(8.35, 9.85); if (k > 0) this.bar(W / 2, Hh * 0.2, k, seg(t, 8.4, 9.6), 'СОН', '#7ed957'); }
    { const k = win(9.1, 9.9, 0.1); if (k > 0) this.stamp('+10 ЧАСОВ СНА', seg(t, 9.1, 9.9), '#2f8fe8', 0.3, 78, -0.1); }
    if (t > 9.95 && t < 10.4) { const [x, y] = Hd(c.hero, 0.3); this.dizzy(x, y, t, 0); this.star(x - 60 * s, y, 24 * s * seg(t, 9.95, 10.1), '#ffd21f'); this.star(x + 70 * s, y + 20 * s, 20 * s * seg(t, 10.0, 10.15), '#ffd21f'); }
    // ---- classroom ----
    { const k = win(10.65, 11.45); if (k > 0) { const [x, y] = Hd(c.hero, 0.25); this.callout('СКУКА...', x, y, x + 120 * s, y - 170 * s, k, { size: 44, color: '#ffffff' }); } }
    { const k = win(12.1, 13.55); if (k > 0) this.bar(W / 2, Hh * 0.2, k, seg(t, 12.15, 13.45), 'ЗНАНИЯ', '#ffd21f'); }
    { const k = win(12.25, 13.55); if (k > 0) this.tag('+5 ЧАСОВ', k, '#111', '#ffd21f', 330, 40); }
    { const k = win(12.95, 13.55); if (k > 0) { const b = c.bookStack[0]; b.updateMatrixWorld(true); const [x, y] = P(b.getWorldPosition(V(0, 0, 0))); this.callout('ВЕСЬ УЧЕБНИК', x, y, x - 140 * s, y - 260 * s, k, { size: 42 }); } }
    if (t > 14.42 && t < 15.3) { const [x, y] = Hd(c.teacher, 0.45); if (t < 14.85) this.exclaim(x, y, seg(t, 14.45, 14.8), 0.7); else this.hearts(x, y, t, win(14.85, 15.3, 0.15)); }
    { const k = win(14.75, 15.3, 0.12); if (k > 0) this.stamp('5+', seg(t, 14.75, 15.3), '#e8302a', 0.22, 140, -0.12); }
    // ---- evil ----
    { const k = win(16.3, 18.45, 0.15); if (k > 0) { const [x, y] = Hd(c.hero, 0.1); this.horns(x, y, k); } }
    if (t > 17.5 && t < 18.45) { const [x, y] = Hd(c.hero, 0.55); this.hahaha(x, y, t, win(17.5, 18.45, 0.1)); }
    // ---- shop ----
    { const k = win(19.0, 20.25); if (k > 0) { c.gum.updateMatrixWorld(true); const [x, y] = P(c.gum.getWorldPosition(V(0, 0, 0))); this.callout('ЖВАЧКА', x, y, x - 120 * s, y - 280 * s, k, { size: 46, color: '#ff8ac8' }); } }
    { const k = win(21.2, 22.55); if (k > 0) { const cc = c.carts[2]; cc.updateMatrixWorld(true); const [x, y] = P(cc.localToWorld(V(0, 1.3, 0))); this.counter(x, y, k, 3, 130); } }
    { const k = win(22.6, 23.2, 0.1); if (k > 0) { const [x, y] = P(c.carts[1].localToWorld(V(0, 1.1, 0))); this.callout('ЧИПСЫ', x, y, x + 150 * s, y - 200 * s, k, { size: 44 }); } }
    { const k = win(23.2, 23.65, 0.08); if (k > 0) { const [x, y] = P(c.carts[0].localToWorld(V(0, 1.1, 0))); this.callout('КОЛА', x, y, x - 150 * s, y - 220 * s, k, { size: 44, color: '#ff6a5a' }); } }
    // ---- car / bank / game ----
    { const k = win(24.0, 25.45); if (k > 0) { c.sport.updateMatrixWorld(true); const [x, y] = P(c.sport.localToWorld(V(0.9, 0.8, 0))); this.callout('СПОРТКАР', x, y, x + 60 * s, y - 300 * s, k, { size: 46 }); } }
    { const k = win(25.7, 26.35, 0.1); if (k > 0) this.text('$$$', W / 2, Hh * 0.2, 130 * s, '#7ed957', { scale: easeOutBack(clamp(k * 3), 2.5), rot: Math.sin(t * 8) * 0.08 }); }
    { const k = win(26.35, 27.3, 0.12); if (k > 0) { const n = Math.min(5, Math.floor(seg(t, 26.35, 26.95) * 5) + 1); this.stars(W - 60 * s, Hh * 0.07, n, t, k);
      const m = Math.floor(seg(t, 26.35, 27.0) ** 0.5 * 1000000); this.text('$ ' + m.toLocaleString('ru-RU').replace(/ /g, ' '), 40 * s, Hh * 0.07, 64 * s, '#7ed957', { align: 'left', scale: easeOutBack(clamp(k * 3), 2) });
      this.minimap(150 * s, Hh * 0.655, 110 * s, t, k); for (let i = 0; i < 3; i++) { const u = seg(t, 26.4 + i * 0.25, 26.9 + i * 0.25); if (u > 0 && u < 1) this.text('+$100 000', W * (0.3 + i * 0.2), Hh * (0.36 - u * 0.08), 46 * s, '#7ed957', { alpha: 1 - u }); } } }
    // ---- shame + rewind ----
    { const k = win(27.7, 29.9); if (k > 0) { const [x, y] = Hd(c.hero, 0.55); this.cloud(x, y - 30 * s, t, k); } }
    { const k = win(28.4, 29.85); if (k > 0) { const [x, y] = Hd(c.hero, 0.0); this.callout('СТЫДНО...', x, y, x - 170 * s, y + 230 * s, k, { size: 46, color: '#9ad8ff' }); } }
    { const k = win(30.2, 31.4, 0.1); if (k > 0) this.tag('ВОЗВРАТ', k, '#ffffff', '#e8302a', 205, 40, 'rew'); }
    // ---- good ----
    { const k = win(32.45, 33.2); if (k > 0) { const [x, y] = watchP(); this.callout('СУПЕР-ЧАСЫ', x, y, x + 120 * s, y - 330 * s, k, { size: 44 }); } }
    { const k = win(33.2, 34.2, 0.15); if (k > 0) { const [x, y] = Hd(c.hero, 0.35); this.hearts(x, y, t, k); this.text('ТОЛЬКО ДОБРО', W / 2, Hh * 0.13, 82 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2) }); } }
    // ---- fire / bank / crosswalk ----
    if (t > 34.3 && t < 35.3) { const [x, y] = Hd(c.granny, 0.45); this.exclaim(x, y, seg(t, 34.35, 34.7), 0.55); const [x2, y2] = Hd(c.kid, 0.45); this.exclaim(x2, y2, seg(t, 34.45, 34.8), 0.5); }
    { const k = win(36.25, 36.9, 0.12); if (k > 0) this.stamp('СПАСЕНЫ!', seg(t, 36.25, 36.9), '#2aa84a', 0.22, 110, -0.1); }
    { const k = win(37.95, 38.5, 0.1); if (k > 0) this.stamp('ОБЕЗВРЕЖЕНЫ!', seg(t, 37.95, 38.5), '#e8302a', 0.2, 88, -0.1); }
    if (t > 38.8 && t < 39.4) { const [x, y] = Hd(c.biz, 0.45); this.exclaim(x, y, seg(t, 38.85, 39.2), 0.6); }
    { const k = win(40.6, 41.0, 0.08); if (k > 0) { const [x, y] = Hd(c.biz, 0.35); this.text('ФУХ!', x, y - 30 * s, 70 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2) }); this.sweat(x, y + 40 * s, t * 2, 1); } }
    // ---- superhero + question ----
    { const k = win(41.3, 42.55); if (k > 0) { this.text('НОВЫЙ', W / 2, Hh * 0.1, 96 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('СУПЕРГЕРОЙ!', W / 2, Hh * 0.1 + 104 * s, 104 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17 }); } }
    { const k = win(42.6, 44.25, 0.12); if (k > 0) { this.text('А КАК БЫ ТЫ', W / 2, Hh * 0.1, 84 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('ИСПОЛЬЗОВАЛ?', W / 2, Hh * 0.1 + 92 * s, 90 * s, '#5ad8ff', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17 }); const [x, y] = Hd(c.hero, 0.5); this.question(x + 90 * s, y, seg(t, 43.0, 43.5), 0.8); } }
    { const k = win(44.25, 47.5, 0.1); if (k > 0) { this.bubble(W / 2, Hh * 0.085, k); this.text('ПИШИ В', W / 2, Hh * 0.17, 78 * s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5 - 0.2), 2), stroke: 0.17 }); this.text('КОММЕНТАРИИ!', W / 2, Hh * 0.17 + 84 * s, 86 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5 - 0.4), 2), stroke: 0.17 }); } }
    this.subtitles(t);
    this.end();
  }
}
