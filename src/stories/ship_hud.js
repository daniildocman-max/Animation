// Overlay for «Спасение с корабля»: word-by-word subtitles, callouts, step tags, clock, thermometer, speech bubble, stamps.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Представьте"],[0.68, "что"],[0.84, "ваш"],[0.98, "круизный"],[1.34, "лайнер"],[1.7, "начал"],[1.94, "тонуть"],[2.44, "в"],[2.52, "таком"],[2.76, "случае"],[3.0, "лучше"],[3.24, "не"],[3.44, "паниковать"],[4.02, "ведь"],[4.12, "на"],[4.34, "полный"],[4.56, "уход"],[4.76, "под"],[4.98, "воду"],[5.2, "уйдёт"],[5.54, "несколько"],[5.92, "часов"],[6.52, "Шаг"],[6.64, "1"],[7.06, "Поднимитесь"],[7.54, "на"],[7.68, "верхнюю"],[8.02, "палубу"],[8.48, "чтобы"],[8.66, "вода"],[8.94, "добралась"],[9.28, "до"],[9.4, "вас"],[9.58, "в"],[9.84, "последнюю"],[10.24, "очередь"],[10.72, "Шаг"],[10.92, "2"],[11.32, "Найдите"],[11.68, "спасательный"],[12.22, "жилет"],[12.54, "и"],[12.78, "постарайтесь"],[13.22, "занять"],[13.54, "место"],[13.84, "в"],[14.0, "спасательной"],[14.52, "шлюпке"],[15.02, "Но"],[15.14, "если"],[15.38, "все"],[15.54, "шлюпки"],[15.86, "уже"],[16.14, "заняты"],[16.64, "придётся"],[16.88, "искать"],[17.18, "другие"],[17.46, "варианты"],[18.02, "Когда"],[18.24, "корабль"],[18.62, "уже"],[18.82, "почти"],[19.06, "затонул"],[19.56, "вы"],[19.62, "можете"],[19.88, "прыгнуть"],[20.26, "за"],[20.48, "борт"],[20.68, "и"],[20.84, "найти"],[21.06, "большие"],[21.48, "деревянные"],[21.96, "предметы"],[22.5, "которые"],[22.64, "не"],[22.84, "утонут"],[23.28, "Ни"],[23.5, "в"],[23.52, "коем"],[23.68, "случае"],[23.92, "не"],[24.08, "повторяйте"],[24.52, "этого"],[24.72, "дома"],[25.1, "Главное"],[25.48, "убедитесь"],[25.9, "что"],[26.04, "они"],[26.2, "выдержат"],[26.58, "ваш"],[26.74, "вес"],[27.06, "ведь"],[27.2, "лишний"],[27.52, "пассажир"],[27.9, "может"],[28.14, "стать"],[28.38, "серьёзной"],[28.96, "проблемой"],[29.44, "Если"],[29.72, "на"],[29.88, "плоту"],[30.1, "уже"],[30.3, "сидит"],[30.58, "Роза"],[31.04, "просто"],[31.28, "вежливо"],[31.68, "попросите"],[32.14, "её"],[32.28, "немного"],[32.66, "подвинуться"],[33.34, "Осталось"],[33.72, "лишь"],[33.92, "дождаться"],[34.34, "помощи"],[34.7, "спасателей"],[35.34, "И"],[35.5, "поздравляю"],[36.0, "вы"],[36.1, "не"],[36.26, "повторили"],[36.62, "судьбу"],[36.92, "Джека"],[37.16, "из"],[37.3, "Титаника"]];
const KEY = new Set(['лайнер', 'тонуть', 'не', 'паниковать', 'несколько', 'часов', 'Шаг', '1', '2', 'верхнюю', 'палубу', 'последнюю', 'спасательный', 'жилет', 'шлюпке', 'заняты', 'другие', 'варианты', 'затонул', 'прыгнуть', 'борт', 'деревянные', 'предметы', 'утонут', 'дома', 'выдержат', 'вес', 'лишний', 'пассажир', 'проблемой', 'Роза', 'вежливо', 'подвинуться', 'спасателей', 'поздравляю', 'Джека', 'Титаника']);

export class ShipHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 38.4, subY: 0.79 }); }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5) * (1 - smooth(seg(k, 0.9, 1))); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  // big step tag («ШАГ 1») in the upper-left
  stepTag(n, k, y = 0.12) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * (1 - smooth(seg(k, 0.88, 1))); if (sc <= 0) return; g.save(); g.translate(this.W / 2, this.H * y); g.rotate(-0.04); g.scale(sc, sc);
    const S = 96 * s; g.font = `800 ${S}px Mont`; const txt = 'ШАГ ' + n; const w = g.measureText(txt).width + S * 0.9, h = S * 1.45;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 8 * s, -h / 2 + 10 * s, w, h, h * 0.3); g.fill(); g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 8 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h * 0.3); g.fill(); g.stroke();
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 0, S * 0.05); g.restore(); }
  check(x, y, k, r = 60) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(6, 8, r, 0, 7); g.fill(); g.fillStyle = '#7ed957'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.lineCap = 'round'; g.lineJoin = 'round'; for (const [w, c] of [[22, '#111'], [12, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.45, -r * 0.35); g.stroke(); } g.restore(); }
  cross(x, y, k, r = 50) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineCap = 'round'; for (const [w, c] of [[30, '#111'], [18, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  bigArrow(x, y, k, dir = 1, col = '#ff4a3a', t = 0) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const bob = Math.sin(t * 9) * 10 * s; g.save(); g.translate(x, y + bob * dir); g.scale(sc * s, sc * s * dir); g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-26, -70); g.lineTo(26, -70); g.lineTo(26, 0); g.lineTo(56, 0); g.lineTo(0, 62); g.lineTo(-56, 0); g.lineTo(-26, 0); g.closePath(); g.fillStyle = 'rgba(0,0,0,0.3)'; g.save(); g.translate(6, 8); g.fill(); g.restore(); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 9; g.fill(); g.stroke(); g.restore(); }
  confetti(t, k) { if (k <= 0) return; const g = this.g, s = this.s; const cols = ['#ffd21f', '#ff4a3a', '#4ac8ff', '#7ed957', '#ff7ad8']; for (let i = 0; i < 46; i++) { const u = (k * 0.6 + hash(i)) % 1; const x = this.W * hash(i * 3) + Math.sin(t * 3 + i) * 30 * s; const y = this.H * (u * 0.8 - 0.05); g.save(); g.globalAlpha = clamp(k * 4) * (1 - smooth(seg(u, 0.75, 1))); g.translate(x, y); g.rotate(t * 4 + i); g.fillStyle = cols[i % 5]; g.fillRect(-10 * s, -5 * s, 20 * s, 10 * s * Math.abs(Math.sin(t * 6 + i))); g.restore(); } }
  // alarm clock with spinning hands + caption
  clock(x, y, t, k, label) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    const R = 110; g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(8, 10, R, 0, 7); g.fill(); for (const sx of [-1, 1]) { g.fillStyle = '#e8302a'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.arc(sx * 72, -88, 36, 0, 7); g.fill(); g.stroke(); }
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.stroke(); g.lineWidth = 6; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * 86, Math.sin(a) * 86); g.lineTo(Math.cos(a) * 98, Math.sin(a) * 98); g.stroke(); }
    const ah = t * 2.2, am = t * 26; g.lineCap = 'round'; g.lineWidth = 12; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(ah) * 52, -Math.cos(ah) * 52); g.stroke(); g.lineWidth = 8; g.strokeStyle = '#e8302a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(am) * 80, -Math.cos(am) * 80); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fill();
    g.restore(); if (label) this.text(label, x, y + 175 * s, 70 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3 - 0.4), 2) }); }
  thermo(x, y, k, label) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineJoin = 'round';
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.roundRect(-26, -150, 52, 190, 26); g.fill(); g.stroke(); g.beginPath(); g.arc(0, 62, 44, 0, 7); g.fill(); g.stroke();
    const lv = 0.15 + 0.7 * smooth(clamp(k * 2)); g.fillStyle = '#ff4a2a'; g.beginPath(); g.arc(0, 62, 30, 0, 7); g.fill(); g.fillRect(-12, 40 - lv * 170, 24, lv * 170 + 10); g.restore();
    if (label) this.text(label, x + 190 * s, y - 40 * s, 80 * s, '#ff8a3a', { scale: sc }); }
  // comic speech bubble with tail pointing to (ax, ay)
  speech(lines, ax, ay, bx, by, k, size = 44) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2) * (1 - smooth(seg(k, 0.9, 1))); if (sc <= 0) return; const S = size * s; g.save(); g.font = `800 ${S}px Mont`;
    const w = Math.max(...lines.map((l) => g.measureText(l).width)) + S * 1.2, h = lines.length * S * 1.25 + S * 0.8; bx = clamp(bx, w / 2 + 20 * s, this.W - w / 2 - 20 * s);
    g.translate(bx, by); g.scale(sc, sc); const tx = (ax - bx) / sc, ty = (ay - by) / sc;
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, S * 0.7); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-S * 0.5, h / 2 - 4 * s); g.quadraticCurveTo(tx * 0.5, h / 2 + 20 * s, tx * 0.85, ty * 0.85); g.lineTo(S * 0.5, h / 2 - 4 * s); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#ffffff'; g.fillRect(-S * 0.42, h / 2 - 12 * s, S * 0.84, 12 * s);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => g.fillText(l, 0, -h / 2 + S * 0.4 + S * 0.62 + i * S * 1.25)); g.restore(); }
  // angry steam puffs + grawlix over a head
  angry(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s; for (let i = 0; i < 2; i++) { const u = (t * 1.6 + i * 0.5) % 1; const px = x + (i ? 70 : -70) * s, py = y - u * 90 * s; g.save(); g.globalAlpha = k * (1 - u); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; for (const [dx, dy, r] of [[0, 0, 26], [18, -16, 20], [-16, -14, 18]]) { g.beginPath(); g.arc(px + dx * s, py + dy * s, r * s * (0.6 + u), 0, 7); g.fill(); g.stroke(); } g.restore(); }
    this.text('#@!%', x, y - 40 * s + Math.sin(t * 9) * 5 * s, 64 * s, '#ff4a3a', { scale: easeOutBack(clamp(k * 3), 2.5), rot: Math.sin(t * 7) * 0.08 }); }
  warn(x, y, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.4); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineJoin = 'round'; g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.moveTo(8, -82); g.lineTo(100, 80); g.lineTo(-84, 80); g.closePath(); g.fill(); g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 12; g.beginPath(); g.moveTo(0, -90); g.lineTo(94, 72); g.lineTo(-94, 72); g.closePath(); g.fill(); g.stroke(); g.restore(); this.text('!', x, y + 10 * s, 120 * s, '#111', { stroke: 0, shadow: false, scale: sc }); }
  gauge(x, y, k, lv, label) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); const R = 100;
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, R, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    for (const [a0, a1, c] of [[Math.PI, Math.PI * 1.45, '#7ed957'], [Math.PI * 1.45, Math.PI * 1.75, '#ffd21f'], [Math.PI * 1.75, Math.PI * 2, '#ff4a3a']]) { g.strokeStyle = c; g.lineWidth = 22; g.beginPath(); g.arc(0, 0, R - 22, a0, a1); g.stroke(); }
    const a = Math.PI + lv * Math.PI; g.strokeStyle = '#111'; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 80, Math.sin(a) * 80); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill(); g.restore();
    if (label) this.text(label, x, y + 50 * s, 46 * s, '#ffffff', { scale: sc }); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const Hd = (ch, up = 0.3) => this.headTop(ch, cam, up);
    const SL = (x, y, z) => P(c.toWorld(x, y, z)); const ts = c.ts;
    // ---- hook ----
    if (t > 0.62 && t < 1.15) { const [x, y] = Hd(c.hero, 0.2); this.burst(this.W * 0.5, this.H * 0.3, 210 * s, seg(t, 0.62, 1.15), '#ffd21f', 'БАМ!'); }
    if (t > 1.15 && t < 1.98) { this.title('ЛАЙНЕР', this.H * 0.12, seg(t, 1.15, 1.45), 120, '#ffffff'); this.title('ТОНЕТ!', this.H * 0.12 + 128 * s, seg(t, 1.3, 1.6), 132, '#ff4a3a');
      const [x, y] = SL(16.0, 0.6, -1.6); this.callout('РИФ', x, y, x - 60 * s, y + 260 * s, seg(t, 1.45, 1.75), { size: 56 }); }
    // ---- panic ----
    if (t > 2.0 && t < 3.2) { const [x, y] = Hd(c.hero, 0.3); this.exclaim(x, y - 30 * s, seg(t, 2.0, 2.3), 0.8); c.pax.forEach((p, i) => { if (!p.group.visible) return; const [px, py] = Hd(p, 0.25); this.exclaim(px, py - 20 * s, seg(t, 2.05 + i * 0.08, 2.4 + i * 0.08), 0.5); }); }
    if (t > 3.24 && t < 4.05) this.stamp('БЕЗ ПАНИКИ!', seg(t, 3.24, 4.05), '#3aa84a', 0.16, 104, -0.08);
    if (t > 3.5 && t < 4.05) { const [x, y] = Hd(c.hero, 0.25); this.text('ОМММ...', x + 160 * s, y - 20 * s, 56 * s, '#ffffff', { scale: easeOutBack(seg(t, 3.5, 3.7), 2), rot: -0.1 }); }
    // ---- several hours ----
    if (t > 4.3 && t < 6.45) { const k = seg(t, 4.3, 6.45); this.clock(this.W * 0.5, this.H * 0.15, t, k, null); if (t > 5.5) this.text('НЕСКОЛЬКО ЧАСОВ', this.W * 0.5, this.H * 0.15 + 180 * s, 72 * s, '#ffd21f', { scale: easeOutBack(seg(t, 5.5, 5.75), 2) * (1 - smooth(seg(t, 6.3, 6.45))) }); }
    // ---- step 1 ----
    if (t > 6.52 && t < 8.0) this.stepTag(1, seg(t, 6.52, 8.0), 0.12);
    if (t > 6.7 && t < 7.4) { const [x, y] = SL(8.6, -0.2, 0); this.callout('ВОДА', x, y, x + 60 * s, y + 220 * s, seg(t, 6.7, 7.0), { size: 56, color: '#4ac8ff' }); }
    if (t > 7.68 && t < 9.3) { const [x, y] = Hd(c.hero, 0.4); this.bigArrow(x + 150 * s, y + 40 * s, seg(t, 7.68, 7.9), -1, '#7ed957', t); }
    if (t > 9.4 && t < 10.7) { const [x, y] = SL(-3.75, 4.75, 0.0); this.callout('ВЕРХНЯЯ ПАЛУБА', x, y, x + 120 * s, y - 520 * s, seg(t, 9.4, 9.7), { size: 50 }); const [wx, wy] = SL(-3.4, 1.6, 0.0); if (t > 9.8) this.callout('ВОДА ТУТ НЕСКОРО', wx, wy, wx + 140 * s, wy + 220 * s, seg(t, 9.8, 10.1), { size: 42, color: '#4ac8ff' }); }
    // ---- step 2 ----
    if (t > 10.72 && t < 12.0) this.stepTag(2, seg(t, 10.72, 12.0), 0.12);
    if (t > 12.22 && t < 13.2) { const [x, y] = Hd(c.hero, -0.5); this.callout('СПАСАТЕЛЬНЫЙ ЖИЛЕТ', x, y + 160 * s, this.W * 0.5, this.H * 0.18, seg(t, 12.22, 12.5), { size: 50, color: '#ff8a2a' }); }
    if (t > 13.9 && t < 15.0) { const [x, y] = P(c.U.boat.getWorldPosition(V(0, 0, 0)).add(V(0, 0.6, 0))); this.callout('ШЛЮПКА', x, y, x + 120 * s, y - 260 * s, seg(t, 13.9, 14.2), { size: 62 }); }
    if (t > 16.14 && t < 17.1) this.stamp('МЕСТ НЕТ!', seg(t, 16.14, 17.1), '#e8302a', 0.15, 116, -0.1);
    if (t > 16.9 && t < 17.62) { const [x, y] = Hd(c.hero, 0.3); this.question(x - 60 * s, y, seg(t, 16.9, 17.6), 0.8); this.question(x + 70 * s, y - 30 * s, seg(t, 17.05, 17.6), 0.7); }
    // ---- almost sunk / jump ----
    if (t > 18.6 && t < 19.6) this.stamp('ПОЧТИ ЗАТОНУЛ', seg(t, 18.6, 19.6), '#e8302a', 0.14, 92, -0.08);
    if (t > 19.88 && t < 20.62) { const [x, y] = Hd(c.hero, 0.3); this.text('ПРЫЖОК!', x + 40 * s, y - 70 * s, 84 * s, '#ffd21f', { scale: easeOutBack(seg(t, 19.88, 20.1), 2.5), rot: -0.12 }); }
    if (t > 20.62 && t < 21.3) { const [x, y] = P(V(c.SPLX, 0.4, -1.25)); this.burst(x, y, 160 * s, seg(t, 20.62, 21.3), '#bff4ff', 'ПЛЮХ!'); }
    // ---- wooden things ----
    if (t > 21.48 && t < 23.2) { const items = [[c.crate, 'ЯЩИК', 0.6, -170], [c.door, 'ДВЕРЬ', 0.2, -230], [c.barrel, 'БОЧКА', 0.5, -200], [c.chair, 'ШЕЗЛОНГ', 0.3, -150]];
      items.forEach(([o, l, up, dy], i) => { const [x, y] = P(o.position.clone().add(V(0, up, 0))); this.callout(l, x, y, x + (i % 2 ? 40 : -40) * s, y + dy * s, seg(t, 21.48 + i * 0.18, 21.78 + i * 0.18), { size: 48 }); }); }
    if (t > 22.5 && t < 23.25) { this.check(this.W * 0.2, this.H * 0.12, seg(t, 22.5, 22.75)); this.text('НЕ ТОНЕТ', this.W * 0.58, this.H * 0.12, 80 * s, '#7ed957', { scale: easeOutBack(seg(t, 22.5, 22.75), 2) }); }
    if (t > 23.28 && t < 25.0) { const k = seg(t, 23.28, 25.0); this.warn(this.W * 0.5, this.H * 0.1, k * (1 - smooth(seg(k, 0.9, 1)))); this.stamp('НЕ ПОВТОРЯТЬ ДОМА!', k, '#e8302a', 0.22, 76, -0.06); }
    // ---- weight / extra passenger ----
    if (t > 25.9 && t < 27.4) { const lv = lerp(0.2, 0.68, smooth(seg(t, 25.9, 26.8))); this.gauge(this.W * 0.5, this.H * 0.16, seg(t, 25.9, 27.4) * 1.5, lv, 'ВЕС'); if (t > 26.74) { this.check(this.W * 0.8, this.H * 0.14, seg(t, 26.74, 26.95), 46); } }
    if (t > 27.55 && t < 28.5) { const [x, y] = P(c.gull.position.clone().add(V(0, 0.25, 0))); this.callout('+1 ПАССАЖИР', x, y, x + 140 * s, y - 200 * s, seg(t, 27.55, 27.8), { size: 50 }); const lv = lerp(0.68, 1.0, smooth(seg(t, 27.6, 28.2))); this.gauge(this.W * 0.5, this.H * 0.16, 1, lv + Math.sin(t * 40) * 0.02, 'ВЕС'); }
    if (t > 28.38 && t < 29.4) { this.stamp('ПЕРЕГРУЗ!', seg(t, 28.38, 29.4), '#e8302a', 0.15, 116, -0.1); }
    if (t > 28.75 && t < 29.4) { const [x, y] = P(V(c.CR.x, 0.4, c.CR.z)); this.burst(x, y, 140 * s, seg(t, 28.75, 29.4), '#bff4ff', 'БУЛЬ!'); }
    // ---- Rose ----
    if (t > 30.3 && t < 31.3) { const [x, y] = Hd(c.rose, 0.3); this.callout('РОЗА', x, y, x - 120 * s, y - 200 * s, seg(t, 30.3, 30.6), { size: 66, color: '#ff8ab0' }); }
    if (t > 31.25 && t < 32.25) { const [x, y] = Hd(c.hero, 0.0); this.speech(['Простите, не могли бы', 'вы НЕМНОГО подвинуться?'], x + 20 * s, y - 10 * s, x - 120 * s, y - 250 * s, seg(t, 31.25, 32.25), 46); }
    if (t > 31.6 && t < 32.25) { const [x, y] = Hd(c.rose, 0.3); this.text('Конечно!', x - 60 * s, y - 40 * s, 52 * s, '#ffffff', { scale: easeOutBack(seg(t, 31.6, 31.8), 2), rot: 0.08 }); }
    if (t > 32.3 && t < 32.95) this.text('ВЕЖЛИВО!', this.W * 0.5, this.H * 0.14, 110 * s, '#ffd21f', { scale: easeOutBack(seg(t, 32.3, 32.5), 2.5), rot: -0.1 });
    if (t > 32.95 && t < 33.6) { const [x, y] = P(V(c.DOOR.x - 2.9, 0.4, c.DOOR.z + 0.2)); this.burst(x, y, 160 * s, seg(t, 32.95, 33.6), '#bff4ff', 'ПЛЮХ!'); }
    if (t > 33.4 && t < 34.6) { const k = seg(t, 33.4, 34.6); this.thermo(this.W * 0.16, this.H * 0.16, k * (1 - smooth(seg(k, 0.92, 1))) + (k > 0.92 ? 0 : 0), null); if (k < 0.95) this.text('ВОДА +28°', this.W * 0.56, this.H * 0.13, 92 * s, '#ff8a3a', { scale: easeOutBack(seg(t, 33.5, 33.75), 2) }); if (t > 33.8 && k < 0.95) this.text('ничего страшного', this.W * 0.56, this.H * 0.13 + 90 * s, 50 * s, '#ffffff', { scale: easeOutBack(seg(t, 33.8, 34.0), 2) }); }
    if (t > 34.0) { const [x, y] = Hd(c.rose, 0.35); this.angry(x, y, t, seg(t, 34.0, 34.3)); }
    if (t > 34.4 && t < 35.4) { const [x, y] = P(c.heli.position.clone().add(V(0, 1.6, 0))); this.callout('СПАСАТЕЛИ', x, y, x + 100 * s, y - 200 * s, seg(t, 34.4, 34.7), { size: 56, color: '#ffffff' }); }
    // ---- congrats ----
    if (t > 35.5) { this.confetti(t, seg(t, 35.5, 40)); }
    if (t > 35.5 && t < 36.9) this.stamp('СПАСЁН!', seg(t, 35.5, 36.9), '#3aa84a', 0.36, 120, -0.1);
    if (t > 36.92) { const k = seg(t, 36.92, 37.3); this.stamp('ТЫ НЕ ДЖЕК!', clamp(k) * 0.85 + 0.01, '#2a6ad0', 0.36, 104, -0.08); }
    this.subtitles(t);
    this.end();
  }
}
