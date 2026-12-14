// Overlay for «Как не утонуть»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.32, "вы"], [0.48, "упали"], [0.74, "в"], [0.9, "воду"], [1.14, "и"], [1.2, "не"], [1.34, "умеете"], [1.56, "плавать"], [2.1, "ни"], [2.16, "в"], [2.24, "коем"], [2.44, "случае"], [2.78, "не"], [2.96, "паникуйте"], [3.62, "Если"], [3.86, "начнёте"], [4.32, "судорожно"], [4.76, "махать"], [5.06, "руками"], [5.52, "вы"], [5.6, "быстро"], [5.92, "потратите"], [6.36, "силы"], [6.68, "и"], [6.78, "пойдёте"], [7.16, "ко"], [7.28, "дну"], [7.58, "Поэтому"], [7.84, "сохраняйте"], [8.32, "спокойствие"], [8.92, "ведь"], [9.1, "воздух"], [9.6, "в"], [9.66, "ваших"], [9.86, "лёгких"], [10.16, "помогает"], [10.5, "держаться"], [10.98, "на"], [11.12, "плаву"], [11.42, "И"], [11.52, "вот"], [11.7, "что"], [11.84, "нужно"], [12.12, "делать"], [12.66, "Шаг"], [12.72, "первый"], [13.2, "Отклонитесь"], [13.64, "назад"], [14.02, "пока"], [14.18, "уши"], [14.44, "не"], [14.6, "окажутся"], [14.94, "под"], [15.08, "водой"], [15.44, "Шаг"], [15.64, "второй"], [16.06, "Выровняйте"], [16.5, "дыхание"], [16.88, "и"], [17.04, "слегка"], [17.4, "приподнимите"], [17.9, "грудь"], [18.26, "чтобы"], [18.42, "воздух"], [18.82, "в"], [18.9, "лёгких"], [19.24, "помогал"], [19.56, "удерживаться"], [20.0, "на"], [20.2, "поверхности"], [20.8, "Шаг"], [21.02, "третий"], [21.44, "Разведите"], [21.86, "руки"], [22.1, "и"], [22.22, "ноги"], [22.4, "в"], [22.6, "стороны"], [22.76, "и"], [22.96, "совершайте"], [23.54, "небольшие"], [24.08, "движения"], [24.72, "помогая"], [24.98, "себе"], [25.18, "оставаться"], [25.62, "на"], [25.78, "плаву"], [26.1, "Если"], [26.38, "ноги"], [26.66, "уходят"], [26.94, "под"], [27.14, "воду"], [27.48, "это"], [27.62, "не"], [27.76, "обязательно"], [28.16, "проблема"], [28.58, "Главное"], [29.16, "чтобы"], [29.22, "рот"], [29.4, "и"], [29.56, "нос"], [29.76, "оставались"], [30.14, "на"], [30.32, "поверхности"], [30.98, "Шаг"], [31.1, "четвёртый"], [31.72, "Старайтесь"], [32.06, "не"], [32.22, "тратить"], [32.58, "лишние"], [33.0, "силы"], [33.42, "а"], [33.54, "продолжайте"], [33.92, "спокойно"], [34.32, "дышать"], [34.7, "и"], [34.84, "звать"], [35.08, "на"], [35.28, "помощь"], [35.58, "И"], [35.72, "когда"], [35.84, "окажетесь"], [36.28, "достаточно"], [36.72, "близко"], [37.28, "спасатели"], [37.6, "заметят"], [38.02, "вас"], [38.26, "и"], [38.48, "помогут"], [38.94, "Поддержите"], [39.34, "канал"], [39.54, "подпиской"]];
const KEY = new Set(['упали', 'воду', 'плавать', 'паникуйте', 'судорожно', 'махать', 'руками', 'силы', 'дну', 'спокойствие', 'воздух', 'лёгких', 'плаву', 'первый', 'назад', 'уши', 'водой', 'второй', 'дыхание', 'грудь', 'поверхности', 'третий', 'руки', 'ноги', 'стороны', 'небольшие', 'движения', 'проблема', 'рот', 'нос', 'четвёртый', 'лишние', 'спокойно', 'дышать', 'помощь', 'близко', 'спасатели', 'помогут', 'подпиской']);

export class DrownHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 41.3, subY: 0.79 }); }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  tag(str, k, col = '#ffffff', bg = '#e8302a', y = 300) {
    if (k <= 0) return; const g = this.g, s = this.s, S = 52 * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const x = 44 * s; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x + w / 2, y * s); g.rotate(-0.05); g.scale(sc, sc); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  // big "ШАГ N" badge top-left with a sub-label
  stepBadge(n, label, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 2.5), 2.2); g.save(); g.translate(60 * s, 190 * s); g.scale(sc, sc); g.rotate(-0.06);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(8 * s, 10 * s, 330 * s, 120 * s, 28 * s); g.fill();
    g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.beginPath(); g.roundRect(0, 0, 330 * s, 120 * s, 28 * s); g.fill(); g.stroke();
    g.fillStyle = '#111'; g.font = `800 ${74 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('ШАГ', 26 * s, 63 * s);
    g.fillStyle = '#e8302a'; g.beginPath(); g.arc(268 * s, 60 * s, 44 * s, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.fillText(String(n), 268 * s, 64 * s); g.restore();
    if (label) { const kk = clamp((k - 0.15) * 2.5); this.text(label, 60 * s + 0 * s, 360 * s, 54 * s, '#ffffff', { align: 'left', scale: easeOutBack(kk, 2), alpha: clamp(kk * 3) }); } }
  // energy bar
  bar(label, v, k, col, y = 300, t = 0) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const x = this.W - 470 * s; const w = 400 * s, h = 64 * s;
    g.save(); g.translate(x + w / 2, y * s); g.scale(sc, sc); g.translate(-w / 2, 0);
    this.text(label, -18 * s, 0, 48 * s, '#ffffff', { align: 'right' });
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(6 * s, -h / 2 + 8 * s, w, h, 20 * s); g.fill();
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(0, -h / 2, w, h, 20 * s); g.fill(); g.stroke();
    const vv = clamp(v); if (vv > 0.005) { const blink = vv < 0.25 && Math.sin(t * 22) > 0 ? '#ffffff' : col; g.fillStyle = blink; g.beginPath(); g.roundRect(8 * s, -h / 2 + 8 * s, (w - 16 * s) * vv, h - 16 * s, 14 * s); g.fill(); }
    g.fillStyle = '#111'; g.font = `800 ${38 * s}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(Math.round(vv * 100) + '%', w / 2, 2 * s); g.restore(); }
  check(x, y, k, r = 60) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(6, 8, r, 0, 7); g.fill(); g.fillStyle = '#7ed957'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.lineCap = 'round'; g.lineJoin = 'round'; for (const [w, c] of [[22, '#111'], [12, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.45, -r * 0.35); g.stroke(); } g.restore(); }
  cross(x, y, k, r = 60) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(6, 8, r, 0, 7); g.fill(); g.fillStyle = '#ff4a3a'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.lineCap = 'round'; for (const [w, c] of [[22, '#111'], [12, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r * 0.38, -r * 0.38); g.lineTo(r * 0.38, r * 0.38); g.moveTo(r * 0.38, -r * 0.38); g.lineTo(-r * 0.38, r * 0.38); g.stroke(); } g.restore(); }
  bigArrow(x, y, k, dir = 1, col = '#ff4a3a', t = 0, size = 1) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * size; const bob = Math.sin(t * 9) * 10 * s; g.save(); g.translate(x, y + bob * dir); g.scale(sc * s, sc * s * dir); g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-26, -70); g.lineTo(26, -70); g.lineTo(26, 0); g.lineTo(56, 0); g.lineTo(0, 62); g.lineTo(-56, 0); g.lineTo(-26, 0); g.closePath(); g.fillStyle = 'rgba(0,0,0,0.3)'; g.save(); g.translate(6, 8); g.fill(); g.restore(); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 9; g.fill(); g.stroke(); g.restore(); }
  // speech bubble
  bubble(str, x, y, k, size = 64, col = '#ffffff', textCol = '#e8302a') { if (k <= 0) return; const g = this.g, s = this.s, S = size * s; const sc = easeOutBack(clamp(k * 3), 2.4); g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(-0.06); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.9, h = S * 1.5;
    g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h * 0.45); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-w * 0.25, h / 2 - 4 * s); g.lineTo(-w * 0.38, h / 2 + 44 * s); g.lineTo(-w * 0.08, h / 2 - 4 * s); g.closePath(); g.fill(); g.stroke(); g.fillRect(-w * 0.26, h / 2 - 12 * s, w * 0.2, 12 * s);
    g.fillStyle = textCol; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore(); }
  // horizontal dashed line (water level) between screen x0..x1 at y
  waterline(x0, x1, y, k, t, col = '#ffffff') { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.setLineDash([26 * s, 16 * s]); g.lineDashOffset = -t * 60 * s; g.lineCap = 'round'; for (const [w, c] of [[11 * s, '#111'], [6 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y); g.lineTo(lerp(x0, x1, smooth(k * 1.4)), y); g.stroke(); } g.restore(); }
  // curved arrow arc around (x,y)
  arcArrow(x, y, r, a0, a1, k, t, col = '#ffd21f') { if (k <= 0) return; const pts = []; const ae = lerp(a0, a1, smooth(clamp(k * 1.5))); for (let j = 0; j <= 18; j++) { const a = lerp(a0, ae, j / 18); pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } this.arrowDashed(pts, t * 1.5, k, col); }
  rewind(t, k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 4); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, this.W, this.H);
    const x = this.W / 2, y = this.H * 0.4; const blink = Math.sin(t * 16) > -0.3; if (blink) { g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8 * s; for (const dx of [-70, 30]) { g.beginPath(); g.moveTo(x + (dx + 70) * s, y - 70 * s); g.lineTo(x + dx * s, y); g.lineTo(x + (dx + 70) * s, y + 70 * s); g.closePath(); g.fill(); g.stroke(); } }
    g.restore(); this.text('ПЕРЕМОТКА', this.W / 2, this.H * 0.4 + 150 * s, 70 * s, '#ffffff', { alpha: clamp(k * 4) }); }
  confetti(t, k) { if (k <= 0) return; const g = this.g, s = this.s; const cols = ['#ffd21f', '#ff4a3a', '#4ac8ff', '#7ed957', '#ff7ad8']; for (let i = 0; i < 46; i++) { const u = (k * 0.6 + hash(i)) % 1; const x = this.W * hash(i * 3) + Math.sin(t * 3 + i) * 30 * s; const y = this.H * (u * 0.8 - 0.05); g.save(); g.globalAlpha = clamp(k * 4) * (1 - smooth(seg(u, 0.75, 1))); g.translate(x, y); g.rotate(t * 4 + i); g.fillStyle = cols[i % 5]; g.fillRect(-10 * s, -5 * s, 20 * s, 10 * s * Math.abs(Math.sin(t * 6 + i))); g.restore(); } }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const Hd = (ch, up = 0.3) => this.headTop(ch, cam, up);
    const W = this.W, H = this.H; const ts = c.ts; const rew = t >= 7.36 && t < 7.84;
    const skull = () => { c.hero.group.updateMatrixWorld(true); return c.hero.skull.getWorldPosition(V(0, 0, 0)); };
    const chest = () => { c.hero.group.updateMatrixWorld(true); return c.hero.spine.localToWorld(V(0, 0.42, 0.1)); };
    const hand = (i) => { c.hero.group.updateMatrixWorld(true); return c.hero.hands[i].getWorldPosition(V(0, 0, 0)); };
    const foot = (i) => { c.hero.group.updateMatrixWorld(true); return c.hero.feet[i].getWorldPosition(V(0, 0, 0)); };
    // ---- hook ----
    if (t > 0.1 && t < 0.62) { const [x, y] = P(c.pier[1].position.clone().add(V(0, 0.05, 0.3))); this.burst(x, y + 30 * s, 150 * s, seg(t, 0.1, 0.62), '#ffd21f', 'КРАК!'); }
    if (t > 0.72 && t < 1.3) { const [x, y] = P(V(c.HX, 0.25, 0.3)); this.burst(x, y - 60 * s, 170 * s, seg(t, 0.72, 1.3), '#ffffff', 'ПЛЮХ!'); }
    if (t > 0.3 && t < 2.95) { const out = 1 - seg(t, 2.8, 2.95); this.title('УПАЛИ', H * 0.1, seg(t, 0.3, 0.6) * out, 120, '#ffffff'); this.title('В ВОДУ?!', H * 0.1 + 128 * s, seg(t, 0.85, 1.15) * out, 128, '#4ac8ff'); }
    if (t > 0.95 && t < 1.7) { const [x, y] = P(c.phone.position); this.callout('ТЕЛЕФОН!', x, y, x - 160 * s, y + 220 * s, seg(t, 0.95, 1.2), { size: 46 }); }
    if (t > 1.34 && t < 2.1) { const [x, y] = Hd(c.hero, 0.3); this.callout('НЕ УМЕЕТЕ ПЛАВАТЬ', x, y, x + 200 * s, y + 230 * s, seg(t, 1.34, 1.6), { size: 50, color: '#ff8a3a', textCol: '#ffffff' }); }
    if (t > 2.96 && t < 3.62) this.stamp('НЕ ПАНИКУЙТЕ!', seg(t, 2.96, 3.62), '#e8302a', 0.16, 100, -0.08);
    // ---- panic (also during the rewind it is shown in reverse) ----
    if ((t > 3.62 && t < 7.36) || rew) { const T = ts;
      if (T > 3.62) this.tag('ПАНИКА', seg(T, 3.62, 3.9), '#ffffff', '#e8302a', 300);
      const v = 1 - smooth(seg(T, 4.3, 6.4)); this.bar('СИЛЫ', v, seg(T, 4.0, 4.3), v > 0.5 ? '#7ed957' : v > 0.25 ? '#ffd21f' : '#ff4a3a', 430, t);
      if (T > 4.32 && T < 5.5) { const [x, y] = Hd(c.hero, 0.3); this.callout('СУДОРОЖНО МАШЕТ', x, y, x + 120 * s, y - 330 * s, seg(T, 4.32, 4.6), { size: 48 }); }
      if (T > 5.0 && T < 6.7) { const [x, y] = Hd(c.hero, 0.25); this.sweat(x, y, (t * 0.9) % 1, 1); }
      if (T > 6.78) { const [x, y] = Hd(c.hero, 0.25); this.bigArrow(x + 210 * s, y + 80 * s, seg(T, 6.78, 6.95), 1, '#ff4a3a', t); }
      if (T > 7.1) { const [x, y] = P(V(c.HX + 0.6, c.terrain(c.HX + 0.6, 0) + 0.05, 0.6)); this.callout('ДНО', x, y, x + 120 * s, y - 200 * s, seg(T, 7.1, 7.3), { size: 60, color: '#ff4a3a', textCol: '#ffffff' }); }
      if (T > 6.9 && !rew) this.stamp('НЕ ДЕЛАЙТЕ ТАК!', seg(T, 6.9, 7.36), '#e8302a', 0.33, 88, -0.1); }
    if (rew) this.rewind(t, seg(t, 7.36, 7.45) * (1 - seg(t, 7.76, 7.84)));
    // ---- calm, lungs ----
    if (t > 7.84 && t < 9.0) this.tag('СПОКОЙСТВИЕ', seg(t, 7.9, 8.2) * (1 - seg(t, 8.85, 9.0)), '#111', '#7ed957', 300);
    if (t > 9.1 && t < 11.35) { const [x, y] = P(chest()); this.callout('ВОЗДУХ', x, y, x - 230 * s, y - 330 * s, seg(t, 9.1, 9.35), { size: 56, color: '#bff4ff' }); if (t > 9.86) this.callout('В ЛЁГКИХ', x + 20 * s, y + 10 * s, x + 230 * s, y - 210 * s, seg(t, 9.86, 10.1), { size: 56 }); }
    if (t > 10.16 && t < 11.4) { const [x, y] = P(chest()); for (const dx of [-300, 300]) this.bigArrow(x + dx * s, y + 140 * s, seg(t, 10.16 + (dx > 0 ? 0.12 : 0), 10.4 + (dx > 0 ? 0.12 : 0)), -1, '#7ed957', t); }
    if (t > 10.5 && t < 11.4) this.text('ДЕРЖИТ НА ПЛАВУ!', W / 2, H * 0.17, 80 * s, '#7ed957', { scale: easeOutBack(seg(t, 10.5, 10.75), 2) });
    if (t > 11.42 && t < 12.6) { const k = seg(t, 11.42, 11.7) * (1 - seg(t, 12.45, 12.6)); this.title('ЧТО ДЕЛАТЬ?', H * 0.13, k, 110, '#ffd21f'); this.text('4 ШАГА', W / 2, H * 0.13 + 130 * s, 80 * s, '#ffffff', { scale: easeOutBack(seg(t, 11.84, 12.05), 2), alpha: k }); }
    // ---- steps ----
    const steps = [[1, 12.66, 15.4, 'НАЗАД'], [2, 15.44, 20.75, 'ДЫХАНИЕ'], [3, 20.8, 30.9, 'ЗВЕЗДА'], [4, 30.98, 35.55, 'БЕРЕГИ СИЛЫ']];
    for (const [n, a, b, l] of steps) if (t > a && t < b) this.stepBadge(n, l, seg(t, a, a + 0.4) * (1 - seg(t, b - 0.15, b)), t);
    // step 1: lean back, ears under water
    if (t > 13.2 && t < 14.15) { const [x, y] = P(skull()); this.arcArrow(x + 120 * s, y + 160 * s, 210 * s, -0.2, -2.2, seg(t, 13.2, 13.9), t, '#ffd21f'); this.text('НАЗАД', x + 150 * s, y - 170 * s, 72 * s, '#ffd21f', { scale: easeOutBack(seg(t, 13.64, 13.85), 2) }); }
    if (t > 14.18 && t < 15.42) { const sk = skull(); const [x, y] = P(V(sk.x, c.waveH(sk.x, 0), 0.5)); this.waterline(0, W, y, seg(t, 14.18, 14.5), t); const [ex, ey] = P(sk.clone().add(V(0.1, -0.03, 0.2)));
      this.callout('УШИ ПОД ВОДОЙ', ex, ey, W * 0.5, H * 0.62, seg(t, 14.18, 14.45), { size: 58 }); if (t > 14.6) this.check(W * 0.82, H * 0.27, seg(t, 14.6, 14.85)); }
    // step 2: breathe, chest up, lungs
    if (t > 16.06 && t < 17.35) { const [x, y] = P(skull()); const ph = Math.sin((t - 16.06) * 2.6); this.text(ph > 0 ? 'ВДОХ...' : 'ВЫДОХ...', x + 40 * s, y - 230 * s, 70 * s, ph > 0 ? '#bff4ff' : '#ffffff', { scale: 0.9 + 0.12 * Math.abs(ph) }); }
    if (t > 17.4 && t < 18.4) { const [x, y] = P(chest()); this.bigArrow(x, y - 170 * s, seg(t, 17.4, 17.6), -1, '#ffd21f', t); this.callout('ГРУДЬ ВВЕРХ', x, y, x + 200 * s, y - 330 * s, seg(t, 17.6, 17.85), { size: 54 }); }
    if (t > 18.42 && t < 20.7) { const [x, y] = P(chest()); this.callout('ВОЗДУХ', x, y, x - 220 * s, y - 280 * s, seg(t, 18.42, 18.65), { size: 56, color: '#bff4ff' }); }
    if (t > 19.56 && t < 20.7) { const [x, y] = P(chest()); for (const dx of [-280, 280]) this.bigArrow(x + dx * s, y + 150 * s, seg(t, 19.56, 19.8), -1, '#7ed957', t); this.check(W * 0.82, H * 0.27, seg(t, 20.0, 20.25)); }
    // step 3: star (top view)
    if (t > 21.86 && t < 23.4) { const [x, y] = P(hand(1)); const [x2, y2] = P(hand(0)); this.callout('РУКИ', x, y, x - 60 * s, y - 180 * s, seg(t, 21.86, 22.1), { size: 54 }); this.callout('РУКИ', x2, y2, x2 + 60 * s, y2 - 180 * s, seg(t, 21.9, 22.14), { size: 54 }); }
    if (t > 22.22 && t < 23.4) { const [x, y] = P(foot(1)); const [x2, y2] = P(foot(0)); this.callout('НОГИ', x, y, x - 60 * s, y + 180 * s, seg(t, 22.22, 22.45), { size: 54 }); this.callout('НОГИ', x2, y2, x2 + 60 * s, y2 + 180 * s, seg(t, 22.26, 22.5), { size: 54 }); }
    if (t > 22.6 && t < 23.5) this.text('В СТОРОНЫ!', W / 2, H * 0.26, 96 * s, '#ffd21f', { scale: easeOutBack(seg(t, 22.6, 22.85), 2) });
    if (t > 23.54 && t < 26.05) { const k = seg(t, 23.54, 23.8) * (1 - seg(t, 25.9, 26.05)); for (let i = 0; i < 2; i++) { const [x, y] = P(hand(i)); this.arcArrow(x, y, 70 * s, -1.2 + i * Math.PI, 1.2 + i * Math.PI, k, t, '#ffffff'); }
      this.tag('НЕБОЛЬШИЕ ДВИЖЕНИЯ', k, '#111', '#ffd21f', 1230); }
    // legs sink: not a problem
    if (t > 26.38 && t < 28.5) { const [x, y] = P(foot(0)); this.callout('НОГИ', x, y, x + 90 * s, y + 200 * s, seg(t, 26.38, 26.6), { size: 56 }); if (t > 26.66) this.bigArrow(x - 150 * s, y + 40 * s, seg(t, 26.66, 26.85), 1, '#4ac8ff', t, 0.8); }
    if (t > 27.6 && t < 28.55) { this.check(W * 0.5 - 250 * s, H * 0.26, seg(t, 27.62, 27.85)); this.text('НЕ ПРОБЛЕМА', W * 0.5 + 70 * s, H * 0.26, 76 * s, '#7ed957', { scale: easeOutBack(seg(t, 27.76, 28.0), 2) }); }
    if (t > 28.58 && t < 29.2) this.text('ГЛАВНОЕ:', W / 2, H * 0.26, 96 * s, '#ffd21f', { scale: easeOutBack(seg(t, 28.58, 28.8), 2) });
    if (t > 29.2 && t < 30.9) { const sk = skull(); c.hero.head.updateMatrixWorld(true); const mouth = c.hero.head.localToWorld(V(0, 0.12, 0.32)); const nose = c.hero.head.localToWorld(V(0, 0.22, 0.36));
      const [mx, my] = P(mouth), [nx, ny] = P(nose); this.callout('РОТ', mx, my, mx + 240 * s, my + 260 * s, seg(t, 29.22, 29.45), { size: 64 }); this.callout('НОС', nx, ny, nx - 220 * s, ny - 260 * s, seg(t, 29.56, 29.8), { size: 64 });
      if (t > 30.14) { const [x, y] = P(V(sk.x, c.waveH(sk.x, 0), 0.5)); this.waterline(0, W, y, seg(t, 30.14, 30.4), t); this.check(W * 0.82, H * 0.66, seg(t, 30.32, 30.55)); this.text('НАД ВОДОЙ', W * 0.45, H * 0.66, 76 * s, '#7ed957', { scale: easeOutBack(seg(t, 30.32, 30.55), 2) }); } }
    // step 4
    if (t > 31.72 && t < 33.9) this.bar('СИЛЫ', 1 - seg(t, 31.72, 33.8) * 0.06, seg(t, 31.72, 32.0) * (1 - seg(t, 33.75, 33.9)), '#7ed957', 470, t);
    if (t > 32.58 && t < 33.8) { this.text('НЕ ТРАТЬТЕ ЗРЯ', W / 2, H * 0.68, 66 * s, '#ffffff', { scale: easeOutBack(seg(t, 32.58, 32.8), 2) }); }
    if (t > 33.92 && t < 34.8) { const [x, y] = P(skull()); const ph = Math.sin((t - 33.92) * 3.4); this.text(ph > 0 ? 'ВДОХ...' : 'ВЫДОХ...', x + 60 * s, y - 220 * s, 70 * s, ph > 0 ? '#bff4ff' : '#ffffff'); }
    if (t > 34.84 && t < 36.0) { const [x, y] = Hd(c.hero, 0.25); this.bubble('ПОМОГИТЕ!', x + 120 * s, y - 160 * s, seg(t, 34.84, 35.0) * (1 - seg(t, 35.85, 36.0)), 66); }
    // rescuers approach
    if (c.bp && t > 35.84 && t < 37.6) { const [hx, hy] = P(skull()); c.boat.updateMatrixWorld(true); const bpos = c.boat.localToWorld(V(0, 1.0, 0)); const [bx, by] = P(bpos); const k = seg(t, 35.84, 36.1);
      this.arrowDashed([[hx, hy - 40 * s], [bx, by + 60 * s]], t * 1.5, k, '#ffffff'); const d = Math.round(Math.hypot(bpos.x - c.HX, bpos.z) / 2) * 2; this.text(d + ' М', (hx + bx) / 2 + 90 * s, (hy + by) / 2, 64 * s, d < 20 ? '#7ed957' : '#ffd21f', { scale: easeOutBack(k, 2) }); }
    if (c.bp && t > 37.28 && t < 38.3) { c.boat.updateMatrixWorld(true); const [x, y] = P(c.boat.localToWorld(V(0.3, 1.2, 0))); this.callout('СПАСАТЕЛИ', x, y, x - 260 * s, y - 260 * s, seg(t, 37.28, 37.5), { size: 60, color: '#ff4a3a', textCol: '#ffffff' }); }
    if (t > 37.6 && t < 38.3) { const [x, y] = Hd(c.guard, 0.3); this.exclaim(x, y - 20 * s, seg(t, 37.6, 38.3), 1.1); }
    if (t > 38.5 && t < 39.5) { const [x, y] = P(c.buoy.position); this.callout('СПАСАТЕЛЬНЫЙ КРУГ', x, y, x - 60 * s, y - 330 * s, seg(t, 38.5, 38.75), { size: 50 }); }
    if (t > 39.3) { this.confetti(t, seg(t, 39.3, 42)); this.stamp('СПАСЁН!', seg(t, 39.3, 42), '#3aa84a', 0.12, 128, -0.1); }
    this.subtitles(t);
    this.end();
  }
}
