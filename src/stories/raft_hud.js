// Overlay for «Гайд на плот»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.32, "вы"], [0.48, "застряли"], [0.8, "на"], [0.92, "необитаемом"], [1.5, "острове"], [1.92, "и"], [2.0, "бросили"], [2.3, "бревно"], [2.66, "в"], [2.8, "воду"], [3.18, "у"], [3.2, "вас"], [3.38, "получился"], [3.88, "плот"], [4.24, "Но"], [4.36, "из-за"], [4.64, "волн"], [4.94, "бревно"], [5.12, "просто"], [5.34, "уплывает"], [5.82, "Тогда"], [6.0, "вы"], [6.16, "связываете"], [6.62, "несколько"], [7.02, "брёвен"], [7.34, "верёвкой"], [7.96, "но"], [8.22, "под"], [8.36, "напором"], [8.76, "волн"], [9.02, "узлы"], [9.32, "развязываются"], [9.96, "и"], [10.2, "плот"], [10.5, "разваливается"], [11.36, "Поэтому"], [11.6, "сверху"], [12.08, "вы"], [12.18, "кладёте"], [12.44, "ещё"], [12.64, "несколько"], [12.94, "брёвен"], [13.3, "и"], [13.5, "крепко"], [13.84, "связываете"], [14.38, "Это"], [14.54, "поперечные"], [15.08, "балки"], [15.52, "Теперь"], [15.8, "конструкция"], [16.28, "становится"], [16.62, "намного"], [17.0, "прочнее"], [17.5, "Но"], [17.74, "из-за"], [18.0, "вашего"], [18.28, "веса"], [18.58, "плот"], [18.78, "начинает"], [19.14, "проседать"], [19.48, "под"], [19.68, "воду"], [20.0, "Поэтому"], [20.16, "снизу"], [20.54, "вы"], [20.66, "привязываете"], [20.98, "пустые"], [21.3, "бутылки"], [21.62, "с"], [21.78, "воздухом"], [22.22, "Теперь"], [22.42, "плот"], [22.76, "держится"], [23.18, "на"], [23.32, "плаву"], [23.54, "Однако"], [23.84, "волны"], [24.2, "продолжают"], [24.62, "крутить"], [24.92, "его"], [25.06, "на"], [25.2, "месте"], [25.42, "Поэтому"], [25.76, "сзади"], [26.06, "вы"], [26.2, "устанавливаете"], [26.74, "подвижную"], [27.2, "доску"], [27.7, "которую"], [27.78, "можно"], [28.04, "поворачивать"], [28.9, "Это"], [29.02, "руль"], [29.56, "который"], [29.66, "позволяет"], [30.06, "менять"], [30.38, "направление"], [30.94, "Но"], [31.2, "плыть"], [31.5, "приходится"], [31.94, "слишком"], [32.34, "медленно"], [32.88, "Поэтому"], [33.0, "вы"], [33.18, "устанавливаете"], [33.78, "вертикальный"], [34.36, "парус"], [34.72, "чтобы"], [34.82, "ловить"], [35.14, "ветер"], [35.46, "и"], [35.62, "двигаться"], [36.0, "быстрее"], [36.52, "Остаётся"], [36.86, "добавить"], [37.26, "лишь"], [37.48, "небольшой"], [37.9, "навес"], [38.18, "из"], [38.42, "листьев"], [38.82, "чтобы"], [38.96, "защититься"], [39.44, "от"], [39.58, "палящего"], [40.0, "солнца"], [40.52, "Поздравляю!"], [40.98, "Вы"], [41.08, "построили"], [41.46, "самодельный"], [41.94, "плот"], [42.1, "и"], [42.32, "теперь"], [42.48, "вы"], [42.64, "спасены"]];
const KEY = new Set(['застряли', 'необитаемом', 'острове', 'бревно', 'воду', 'плот', 'уплывает', 'связываете', 'брёвен', 'верёвкой', 'волн', 'узлы', 'развязываются', 'разваливается', 'сверху', 'крепко', 'поперечные', 'балки', 'прочнее', 'веса', 'проседать', 'бутылки', 'воздухом', 'плаву', 'крутить', 'сзади', 'подвижную', 'доску', 'руль', 'направление', 'медленно', 'вертикальный', 'парус', 'ветер', 'быстрее', 'навес', 'листьев', 'палящего', 'солнца', 'Поздравляю!', 'самодельный', 'спасены']);

export class RaftHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 43.4, subY: 0.79 }); }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.88)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  tag(str, k, col = '#ffffff', bg = '#e8302a', y = 300) {
    if (k <= 0) return; const g = this.g, s = this.s, S = 52 * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const x = 44 * s; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x + w / 2, y * s); g.rotate(-0.05); g.scale(sc, sc); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  checklist(items, ts, t, x, y, w = 330) { const s = this.s; items.forEach((it, i) => { if (t < ts[i]) return; const k = seg(t, ts[i], ts[i] + 0.3); const yy = y + i * 78 * s; const sc = easeOutBack(clamp(k * 2), 2); const g = this.g; g.save(); g.translate(x, yy); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(4 * s, 6 * s, w * s, 64 * s, 18 * s); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(0, 0, w * s, 64 * s, 18 * s); g.fill(); g.stroke();
    g.fillStyle = '#7ed957'; g.beginPath(); g.arc(34 * s, 32 * s, 20 * s, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(24 * s, 32 * s); g.lineTo(32 * s, 41 * s); g.lineTo(46 * s, 22 * s); g.stroke();
    g.fillStyle = '#111'; g.font = `800 ${36 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(it, 68 * s, 34 * s); g.restore(); }); }
  cross(x, y, k, r = 50) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineCap = 'round'; for (const [w, c] of [[30, '#111'], [18, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  check(x, y, k, r = 60) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(6, 8, r, 0, 7); g.fill(); g.fillStyle = '#7ed957'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.lineCap = 'round'; g.lineJoin = 'round'; for (const [w, c] of [[22, '#111'], [12, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.45, -r * 0.35); g.stroke(); } g.restore(); }
  // fat arrow (vertical) at x,y pointing dir (1 = down, -1 = up)
  bigArrow(x, y, k, dir = 1, col = '#ff4a3a', t = 0) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const bob = Math.sin(t * 9) * 10 * s; g.save(); g.translate(x, y + bob * dir); g.scale(sc * s, sc * s * dir); g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-26, -70); g.lineTo(26, -70); g.lineTo(26, 0); g.lineTo(56, 0); g.lineTo(0, 62); g.lineTo(-56, 0); g.lineTo(-26, 0); g.closePath(); g.fillStyle = 'rgba(0,0,0,0.3)'; g.save(); g.translate(6, 8); g.fill(); g.restore(); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 9; g.fill(); g.stroke(); g.restore(); }
  // circular arrows around (x,y)
  spinArrows(x, y, r, t, k, col = '#ffffff') { if (k <= 0) return; const g = this.g, s = this.s; for (let i = 0; i < 2; i++) { const a0 = t * 4 + i * Math.PI, a1 = a0 + 2.2 * clamp(k * 2); const pts = []; for (let j = 0; j <= 20; j++) { const a = lerp(a0, a1, j / 20); pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r * 0.85]); } this.arrowDashed(pts, t * 1.5, k, col); } }
  wind(x0, y0, x1, t, k, n = 4) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.lineCap = 'round'; for (let i = 0; i < n; i++) { const u = (t * 1.6 + i / n) % 1; const y = y0 + (i - n / 2) * 70 * s + Math.sin(t * 3 + i) * 10 * s; const xa = lerp(x0, x1, u), xb = xa + 170 * s; g.globalAlpha = k * Math.sin(u * Math.PI);
      for (const [w, c] of [[14 * s, '#111'], [8 * s, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(xa, y); g.bezierCurveTo(xa + 60 * s, y - 20 * s, xa + 110 * s, y + 20 * s, xb, y); g.arc(xb, y - 22 * s, 22 * s, Math.PI / 2, -Math.PI * 0.9, true); g.stroke(); } } g.restore(); }
  speedLines(t, k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); for (let i = 0; i < 16; i++) { const u = (t * 2.8 + hash(i)) % 1; const y = this.H * (0.12 + hash(i * 3) * 0.58); const x = this.W * (1.1 - u * 1.4); const L = (120 + hash(i * 5) * 220) * s; g.globalAlpha = k * 0.75 * Math.sin(u * Math.PI); g.strokeStyle = '#ffffff'; g.lineWidth = (4 + hash(i * 7) * 6) * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + L, y); g.stroke(); } g.restore(); }
  heat(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const u = (t * 1.2 + i / 3) % 1; g.globalAlpha = k * Math.sin(u * Math.PI); for (const [w, c] of [[12 * s, '#111'], [6 * s, '#ff6a3a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); const xx = x + (i - 1) * 45 * s; for (let j = 0; j <= 12; j++) { const yy = y - u * 60 * s - j * 7 * s; const px = xx + Math.sin(j * 0.9 + t * 8) * 10 * s; j ? g.lineTo(px, yy) : g.moveTo(px, yy); } g.stroke(); } } g.restore(); }
  confetti(t, k) { if (k <= 0) return; const g = this.g, s = this.s; const cols = ['#ffd21f', '#ff4a3a', '#4ac8ff', '#7ed957', '#ff7ad8']; for (let i = 0; i < 46; i++) { const u = (k * 0.6 + hash(i)) % 1; const x = this.W * hash(i * 3) + Math.sin(t * 3 + i) * 30 * s; const y = this.H * (u * 0.8 - 0.05); g.save(); g.globalAlpha = clamp(k * 4) * (1 - smooth(seg(u, 0.75, 1))); g.translate(x, y); g.rotate(t * 4 + i); g.fillStyle = cols[i % 5]; g.fillRect(-10 * s, -5 * s, 20 * s, 10 * s * Math.abs(Math.sin(t * 6 + i))); g.restore(); } }
  laugh(x, y, t, k) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 2; i++) { const u = ((t * 1.6 + i * 0.5) % 1); const sc = easeOutBack(clamp(u * 4), 2) * k; this.text('ХА', x + (i ? 60 : -50) * s + Math.sin(t * 9 + i) * 8 * s, y - (u * 80 + i * 30) * s, 60 * s, i ? '#ffd21f' : '#ffffff', { scale: sc, rot: (i ? 0.2 : -0.2), alpha: 1 - smooth(seg(u, 0.7, 1)) }); } }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const Hd = (ch, up = 0.3) => this.headTop(ch, cam, up);
    const RL = (x, y, z) => { c.RG.updateMatrixWorld(true); return P(c.RG.localToWorld(V(x, y, z))); };
    // ---- hook ----
    if (t < 1.9) { const out = 1 - seg(t, 1.75, 1.9); this.title('ЗАСТРЯЛ', this.H * 0.1, seg(t, 0.05, 0.35) * out, 104, '#ffffff'); this.title('НА ОСТРОВЕ?', this.H * 0.1 + 112 * s, seg(t, 0.2, 0.55) * out, 112, '#ffd21f');
      if (t > 0.45 && t < 1.2) { const [x, y] = Hd(c.hero, 0.25); this.text('SOS!', x + 150 * s, y + 40 * s, 80 * s, '#ff4a3a', { scale: easeOutBack(seg(t, 0.45, 0.65), 2.5), rot: -0.15 + Math.sin(t * 20) * 0.04 }); }
      if (t > 1.0) { const [x, y] = P(c.fin.position.clone().add(V(0, 0.8, 0))); this.callout('АКУЛА!', x, y, x + 120 * s, y - 170 * s, seg(t, 1.0, 1.3) * out, { size: 52, color: '#ff4a3a', textCol: '#ffffff' }); } }
    // ---- throw the log ----
    if (t > 2.25 && t < 2.85) { const [x, y] = P(c.solo.position); this.callout('БРЕВНО', x, y, x + 80 * s, y - 230 * s, seg(t, 2.25, 2.5), { size: 56 }); }
    if (t > 2.8 && t < 3.3) { const [x, y] = P(V(-0.7, 0.3, 0)); this.burst(x, y, 140 * s, seg(t, 2.8, 3.3), '#ffffff', 'ПЛЮХ!'); }
    // ---- proud on the lonely log ----
    if (t > 3.38 && t < 4.24) { const [x, y] = P(c.solo.position); this.callout('ПЛОТ!', x + 90 * s, y, x + 330 * s, y - 150 * s, seg(t, 3.38, 3.65), { size: 72 }); const [hx, hy] = Hd(c.hero, 0.3); for (let i = 0; i < 4; i++) { const a = t * 3 + i * 1.57; const kk = 0.6 + 0.4 * Math.sin(t * 9 + i); this.star(hx + Math.cos(a) * 110 * s, hy + Math.sin(a) * 40 * s, 18 * s * kk * seg(t, 3.4, 3.6), '#ffd21f'); } }
    // ---- log floats away ----
    if (t > 4.24 && t < 4.95) { const [x, y] = P(c.solo.position); this.callout('ПЛОТ?', x + 90 * s, y, x + 330 * s, y - 150 * s, seg(t, 4.24, 4.5), { size: 60 }); }
    if (t > 4.95 && t < 5.5) { const [x, y] = P(V(-0.85, 0.5, 0.1));  this.burst(x, y, 130 * s, seg(t, 4.95, 5.5), '#bff4ff', 'БУЛЬК!'); }
    if (t > 5.2 && t < 5.85) { const [x0, y0] = P(c.solo.position.clone().add(V(0.4, 0.35, 0))); this.arrowDashed([[x0, y0], [x0 + 260 * s * smooth(seg(t, 5.2, 5.6)), y0]], t * 1.5, seg(t, 5.2, 5.4), '#ffffff'); const [x, y] = Hd(c.hero, 0.3); this.question(x, y, seg(t, 5.4, 5.85), 0.9); }
    // ---- several logs + rope ----
    if (t > 6.62 && t < 7.3) { const [x, y] = RL(0, 0.3, 0); this.callout('НЕСКОЛЬКО БРЁВЕН', x, y, x, y - 330 * s, seg(t, 6.62, 6.95), { size: 54 }); }
    if (t > 7.34 && t < 7.95) { const [x, y] = RL(1.3, 0.1, 0.72); this.callout('ВЕРЁВКА', x, y, x + 40 * s, y - 280 * s, seg(t, 7.34, 7.6), { size: 58 }); }
    if (t > 8.2 && t < 8.95) { const [x, y] = P(V(c.rp.x + 3.2, 0.6, 0)); this.callout('ВОЛНА!', x, y, x - 40 * s, y - 300 * s, seg(t, 8.2, 8.45), { size: 60, color: '#4ac8ff' }); }
    if (t > 9.02 && t < 9.32) { const [x, y] = RL(0.6, 0.3, 0.74); this.callout('УЗЛЫ', x, y, x - 150 * s, y - 280 * s, seg(t, 9.02, 9.2), { size: 60 }); }
    if (t > 9.32 && t < 9.95) { const [x, y] = RL(0.6, 0.35, 0.74); this.burst(x, y, 170 * s, seg(t, 9.32, 9.95), '#ffd21f', 'ТРЕСК!'); }
    if (t > 10.3 && t < 11.35) this.stamp('РАЗВАЛИЛСЯ!', seg(t, 10.3, 11.35), '#e8302a', 0.17, 110);
    // ---- cross beams ----
    if (t > 12.18 && t < 12.85) for (const z of [0.72, -0.72]) { const [x, y] = RL(0, 1.6, z); this.bigArrow(x, y - 120 * s, seg(t, 12.18, 12.35), 1, '#ffd21f', t); }
    if (t > 13.45 && t < 14.4) { const [x, y] = RL(-0.2, 0.5, 0.72); const k = seg(t, 13.5, 13.7); this.text('ВЖИК!', x - 60 * s, y - 210 * s, 70 * s, '#ffffff', { scale: easeOutBack(k, 2.5), rot: -0.12 }); if (t > 13.84) this.text('ВЖИК!', x + 230 * s, y - 120 * s, 64 * s, '#ffd21f', { scale: easeOutBack(seg(t, 13.84, 14.0), 2.5), rot: 0.12 }); }
    if (t > 14.54 && t < 15.5) { const k = seg(t, 14.54, 14.85); const [x1, y1] = RL(-0.4, 0.45, 0.72), [x2, y2] = RL(0.5, 0.45, -0.72); this.callout('ПОПЕРЕЧНЫЕ', x1, y1, this.W * 0.36, this.H * 0.17, k, { size: 64 }); this.callout('БАЛКИ', x2, y2, this.W * 0.68, this.H * 0.27, seg(t, 14.7, 15.0), { size: 64 }); }
    // ---- strong ----
    if (t > 15.9 && t < 16.6) { const [x, y] = P(V(c.rp.x + 2.6, 0.7, 0)); this.callout('ВОЛНА!', x, y, x - 30 * s, y - 300 * s, seg(t, 15.9, 16.15), { size: 58, color: '#4ac8ff' }); }
    if (t > 16.62 && t < 17.55) { this.stamp('ПРОЧНО!', seg(t, 16.62, 17.55), '#3aa84a', 0.17, 120, -0.1); }
    // ---- weight: sinks ----
    if (t > 18.28 && t < 18.75) { const [x, y] = RL(0, 0.25, 0.4); this.burst(x, y, 150 * s, seg(t, 18.28, 18.75), '#ffffff', 'БУХ!'); }
    if (t > 18.8 && t < 20.0) { const [x, y] = Hd(c.hero, 0.25); this.sweat(x, y, (t * 0.9) % 1, 1); const [ax, ay] = RL(1.7, 0.6, 0); this.bigArrow(ax + 40 * s, ay, seg(t, 19.1, 19.3), 1, '#ff4a3a', t); }
    if (t > 19.14 && t < 20.0) { this.stamp('ТОНЕТ!', seg(t, 19.14, 20.0), '#e8302a', 0.15, 116); }
    // ---- bottles ----
    if (t > 21.3 && t < 22.2) { const [x, y] = RL(-0.4, -0.25, 0.5); this.callout('ПУСТЫЕ БУТЫЛКИ', x, y, this.W * 0.42, this.H * 0.62, seg(t, 21.3, 21.55), { size: 54 }); }
    if (t > 21.78 && t < 22.2) { const [x, y] = RL(0.6, -0.25, 0.5); this.callout('ВОЗДУХ', x, y, this.W * 0.7, this.H * 0.3, seg(t, 21.78, 22.0), { size: 58, color: '#bff4ff' }); }
    if (t > 22.76 && t < 23.55) { const [x, y] = RL(1.8, 0.7, 0); this.bigArrow(x + 30 * s, y, seg(t, 22.76, 22.95), -1, '#7ed957', t); this.check(this.W * 0.2, this.H * 0.17, seg(t, 23.0, 23.25)); this.text('ДЕРЖИТСЯ!', this.W * 0.56, this.H * 0.17, 84 * s, '#7ed957', { scale: easeOutBack(seg(t, 23.0, 23.25), 2) }); }
    // ---- spinning ----
    if (t > 23.8 && t < 25.5) { const [x, y] = P(V(c.rp.x, 0, c.rp.z)); this.spinArrows(x, y, 360 * s, t, seg(t, 24.2, 24.5) * (1 - seg(t, 25.35, 25.5)), '#ffffff'); }
    if (t > 24.62 && t < 25.5) { const [x, y] = Hd(c.hero, 0.25); this.dizzy(x, y, t, seg(t, 24.62, 24.8)); }
    // ---- rudder ----
    if (t > 26.74 && t < 27.75) { const [x, y] = RL(-1.75, -0.3, 0.3); this.callout('ПОДВИЖНАЯ ДОСКА', x, y, this.W * 0.5, this.H * 0.18, seg(t, 26.74, 27.0), { size: 54 }); }
    if (t > 28.04 && t < 28.85) { const [x, y] = RL(-1.75, -0.25, 0.3); const k = seg(t, 28.04, 28.2); const sw = Math.sin((t - 28.04) * 9); this.arrowDashed([[x - 120 * s, y + 140 * s], [x, y + 190 * s], [x + 120 * s, y + 140 * s]].map((p, i) => (sw > 0 ? p : [2 * x - p[0], p[1]])), t * 1.5, k, '#ffd21f'); }
    if (t > 29.02 && t < 30.9) { const [x, y] = RL(-1.5, 0.3, 0.3); this.callout('РУЛЬ', x, y, x - 90 * s, y - 220 * s, seg(t, 29.02, 29.3), { size: 72 }); }
    if (t > 29.9 && t < 30.9) { const pts = []; for (let i = 0; i <= 16; i++) { const u = i / 16; const x = c.rp.x + 1.4 + u * 5.5, z = c.rp.z - Math.sin(u * 2.2) * 1.8 - u * 0.4; pts.push(P(V(x, 0.05, z))); } this.arrowDashed(pts.slice(0, 2 + Math.floor(15 * smooth(seg(t, 30.0, 30.5)))).map((p) => [p[0], p[1]]), t * 1.5, seg(t, 29.9, 30.1), '#ffffff'); }
    // ---- slow ----
    if (t > 31.5 && t < 32.85) { this.tag('МЕДЛЕННО...', seg(t, 31.5, 31.8) * (1 - seg(t, 32.7, 32.85)), '#ffffff', '#5a6a8a', 250); }
    if (t > 31.9 && t < 32.9) { const [x, y] = P(c.turtle.position.clone().add(V(0, 0.2, 0))); this.callout('ЧЕРЕПАХА БЫСТРЕЕ!', x, y, x - 40 * s, y + 190 * s, seg(t, 31.9, 32.15), { size: 48, color: '#7ed957' }); }
    // ---- sail ----
    if (t > 34.36 && t < 35.4) { const [x, y] = RL(0.9, 2.3, 0); this.callout('ПАРУС', x, y, x + 150 * s, y - 220 * s, seg(t, 34.36, 34.6), { size: 72 }); }
    if (t > 33.78 && t < 34.36) { const [x, y] = RL(0.82, 2.0, 0); this.callout('ВЕРТИКАЛЬНЫЙ', x, y, x - 80 * s, y - 330 * s, seg(t, 33.78, 34.0), { size: 50 }); }
    if (t > 35.0 && t < 36.5) { const [x, y] = RL(0.8, 2.0, 0); this.wind(-80 * s, y, x - 120 * s, t, seg(t, 35.0, 35.3) * (1 - seg(t, 36.3, 36.5)), 5); }
    if (t > 35.62 && t < 36.5) { this.speedLines(t, seg(t, 35.62, 35.8) * (1 - seg(t, 36.35, 36.5))); this.text('ВЖУХ!', this.W * 0.5, this.H * 0.14, 130 * s, '#ffd21f', { scale: easeOutBack(seg(t, 35.62, 35.85), 2.5), rot: -0.08 }); }
    // ---- canopy & sun ----
    if (t > 36.6 && t < 38.0) { const [x, y] = P(c.sunSpr.position); const k = seg(t, 36.6, 36.9) * (1 - seg(t, 37.85, 38.0)); this.callout('ЖАРА!', x, y, x + 210 * s, y + 160 * s, k, { size: 64, color: '#ff6a3a', textCol: '#ffffff' }); const [hx, hy] = Hd(c.hero, 0.2); this.heat(hx, hy, t, k); this.sweat(hx, hy + 30 * s, (t * 0.9) % 1, -1); }
    if (t > 37.9 && t < 39.0) { const [x, y] = RL(-0.75, 2.0, 0); this.callout('НАВЕС', x, y, x + 260 * s, y - 120 * s, seg(t, 37.9, 38.15), { size: 72 }); }
    if (t > 38.42 && t < 39.4) { const [x, y] = RL(-0.4, 2.0, 0.6); this.callout('ИЗ ЛИСТЬЕВ', x, y, x + 210 * s, y + 160 * s, seg(t, 38.42, 38.65), { size: 54, color: '#7ed957' }); }
    if (t > 39.58 && t < 40.45) { const [x, y] = Hd(c.hero, 0.3); this.callout('ТЕНЬ', x, y, x + 230 * s, y + 60 * s, seg(t, 39.58, 39.8), { size: 60, color: '#bff4ff' }); }
    // ---- congrats ----
    if (t > 40.52) { this.confetti(t, seg(t, 40.52, 45)); }
    if (t > 40.6 && t < 42.55) { this.g.save(); this.g.translate(36 * s, this.H * 0.06); this.g.scale(1.1, 1.1); this.checklist(['БРЁВНА', 'БАЛКИ', 'БУТЫЛКИ', 'РУЛЬ', 'ПАРУС', 'НАВЕС'], [40.6, 40.75, 40.9, 41.05, 41.2, 41.35], t, 0, 0, 290); this.g.restore(); }
    if (t > 42.64) this.stamp('СПАСЁН!', seg(t, 42.64, 45), '#3aa84a', 0.15, 128, -0.1);
    if (t > 43.4) { const [x, y] = P(c.fin.position.clone().add(V(0, 0.9, 0))); this.question(x, y, seg(t, 43.4, 43.7), 0.9); }
    this.subtitles(t);
    this.end();
  }
}
