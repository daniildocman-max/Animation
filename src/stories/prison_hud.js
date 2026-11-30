// Overlay for «Пожизненный срок»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, 'Представь'], [0.52, 'что'], [0.62, 'тебе'], [0.8, 'дали'], [1.02, 'пожизненный'], [1.58, 'срок'], [1.8, 'за'], [1.96, 'преступление'], [2.38, 'которого'], [2.66, 'ты'], [3.16, 'не'], [3.42, 'совершал'], [3.86, 'И'], [4.06, 'хотя'], [4.18, 'ты'], [4.32, 'немного'], [4.58, 'расстроился'], [5.22, 'но'], [5.38, 'ты'], [5.5, 'очень'], [5.78, 'умный'], [6.14, 'поэтому'], [6.42, 'быстро'], [6.92, 'находишь'], [7.3, 'нужные'], [7.64, 'связи'], [8.06, 'Уже'], [8.28, 'через'], [8.56, 'месяц'], [8.92, 'ты'], [9.08, 'начинаешь'], [9.4, 'помогать'], [9.8, 'начальнику'], [10.22, 'тюрьмы'], [10.58, 'отмывать'], [10.94, 'грязные'], [11.38, 'деньги'], [11.72, 'А'], [12.02, 'параллельно'], [12.44, 'по'], [12.56, 'ночам'], [12.88, 'тайком'], [13.32, 'роешь'], [13.72, 'тоннель'], [14.08, 'прямо'], [14.3, 'в'], [14.54, 'стене'], [14.9, 'своей'], [15.16, 'камеры'], [15.7, 'Молоточек'], [16.4, 'которым'], [16.72, 'долбишь'], [17.04, 'стену'], [17.44, 'ты'], [17.62, 'прячешь'], [17.9, 'в'], [18.1, 'книге'], [18.44, 'а'], [18.6, 'дыру'], [18.78, 'от'], [18.96, 'подкопа'], [19.38, 'ты'], [19.54, 'закрываешь'], [19.88, 'плакатом'], [20.44, 'Поэтому'], [20.76, 'об'], [20.92, 'этом'], [21.06, 'никто'], [21.36, 'даже'], [21.62, 'не'], [21.8, 'подозревает'], [22.44, 'На'], [22.66, 'протяжении'], [23.18, '18'], [23.66, 'лет'], [24.06, 'ты'], [24.32, 'ведёшь'], [24.52, 'себя'], [24.72, 'как'], [24.96, 'примерный'], [25.46, 'заключённый'], [26.14, 'днём'], [26.48, 'помогаешь'], [26.94, 'начальнику'], [27.52, 'а'], [27.82, 'каждую'], [28.04, 'ночь'], [28.24, 'продолжаешь'], [28.7, 'копать'], [29.12, 'маленьким'], [29.58, 'молотком'], [30.1, 'И'], [30.32, 'вот'], [30.44, 'спустя'], [30.76, 'долгие'], [31.06, '18'], [31.44, 'лет'], [31.74, 'тоннель'], [32.06, 'наконец'], [32.46, 'готов'], [32.84, 'Перед'], [33.16, 'уходом'], [33.64, 'ты'], [33.82, 'забираешь'], [34.24, 'все'], [34.42, 'деньги'], [34.72, 'которые'], [35.02, 'начальник'], [35.46, 'тюрьмы'], [35.72, 'так'], [35.92, 'долго'], [36.2, 'зарабатывал'], [36.76, 'с'], [36.9, 'твоей'], [37.14, 'помощью'], [37.62, 'Ночью'], [38.18, 'во'], [38.34, 'время'], [38.5, 'грозы'], [38.84, 'ты'], [38.94, 'лезешь'], [39.2, 'по'], [39.36, 'тоннелю'], [39.68, 'и'], [39.92, 'исчезаешь'], [40.44, 'А'], [40.66, 'когда'], [40.82, 'на'], [40.96, 'утро'], [41.16, 'охранники'], [41.54, 'замечают'], [42.0, 'твоё'], [42.16, 'отсутствие'], [42.72, 'ты'], [42.88, 'уже'], [43.08, 'лежишь'], [43.38, 'на'], [43.56, 'пляже'], [43.84, 'и'], [44.0, 'попиваешь'], [44.38, 'мохито']];
const KEY = new Set(['пожизненный', 'срок', 'не', 'совершал', 'расстроился', 'умный', 'связи', 'месяц', 'начальнику', 'отмывать', 'грязные', 'деньги', 'ночам', 'тоннель', 'стене', 'Молоточек', 'книге', 'дыру', 'плакатом', 'никто', '18', 'лет', 'примерный', 'днём', 'ночь', 'копать', 'молотком', 'готов', 'все', 'грозы', 'исчезаешь', 'утро', 'отсутствие', 'пляже', 'мохито']);
const GROUP = new Set(); const _OLDGROUP = new Set(['что', 'за', 'ты', 'И', 'но', 'в', 'по', 'а', 'от', 'об', 'не', 'На', 'как', 'с', 'во', 'и', 'А', 'на', 'тебе', 'уже', 'Уже', 'так', 'вот']);

export class PrisonHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: GROUP, end: 45.2, subY: 0.79 }); }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(-0.14); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  bulb(x, y, k) { if (k <= 0) return; const g = this.g, s = this.s * easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(s, s);
    g.strokeStyle = '#ffd21f'; g.lineWidth = 9; g.lineCap = 'round'; for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.45; g.beginPath(); g.moveTo(Math.cos(a) * 70, Math.sin(a) * 70); g.lineTo(Math.cos(a) * 95, Math.sin(a) * 95); g.stroke(); }
    g.fillStyle = '#fff6a0'; g.strokeStyle = '#111'; g.lineWidth = 7; g.beginPath(); g.arc(0, -8, 48, Math.PI * 0.8, Math.PI * 2.2); g.lineTo(18, 46); g.lineTo(-18, 46); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#9aa0a6'; g.fillRect(-20, 46, 40, 24); g.strokeRect(-20, 46, 40, 24); g.beginPath(); g.moveTo(-20, 58); g.lineTo(20, 58); g.stroke(); g.restore(); }
  raincloud(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s * easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(s, s);
    g.strokeStyle = '#5ec8ff'; g.lineWidth = 6; g.lineCap = 'round'; for (let i = 0; i < 5; i++) { const u = (t * 2 + i * 0.37) % 1; g.globalAlpha = 1 - u; g.beginPath(); g.moveTo(-50 + i * 25, 30 + u * 80); g.lineTo(-54 + i * 25, 48 + u * 80); g.stroke(); } g.globalAlpha = 1;
    g.fillStyle = '#8a96a6'; g.strokeStyle = '#111'; g.lineWidth = 6; g.beginPath(); g.arc(-35, 0, 32, Math.PI * 0.5, Math.PI * 1.5); g.arc(0, -20, 40, Math.PI, Math.PI * 2); g.arc(38, 0, 30, Math.PI * 1.5, Math.PI * 0.5); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  sunMoon(night, k) { if (k <= 0) return; const g = this.g, s = this.s; const x = this.W - 120 * s, y = 150 * s; g.save(); g.translate(x, y); g.scale(s * easeOutBack(clamp(k * 3), 2), s * easeOutBack(clamp(k * 3), 2));
    if (night < 0.5) { g.strokeStyle = '#ffb31f'; g.lineWidth = 8; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(Math.cos(a) * 48, Math.sin(a) * 48); g.lineTo(Math.cos(a) * 66, Math.sin(a) * 66); g.stroke(); } g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 38, 0, 7); g.fill(); g.stroke(); }
    else { g.fillStyle = '#e8f0ff'; g.strokeStyle = '#111'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 44, 0.6, Math.PI * 2 - 0.6); g.arc(22, -10, 34, Math.PI * 2 - 0.9, 0.9, true); g.closePath(); g.fill(); g.stroke(); for (const [sx, sy] of [[60, -40], [-60, 40], [50, 50]]) this.star(sx, sy, 12, '#fff6a0'); }
    g.restore(); }
  counter(years, k) { if (k <= 0) return; const s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const g = this.g; const x = this.W / 2, y = this.H * 0.14;
    g.save(); g.translate(x, y); g.scale(sc, sc); g.fillStyle = '#f4efe0'; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.beginPath(); g.roundRect(-150 * s, -95 * s, 300 * s, 190 * s, 22 * s); g.fill(); g.stroke();
    g.fillStyle = '#d8302a'; g.beginPath(); g.roundRect(-150 * s, -95 * s, 300 * s, 58 * s, [22 * s, 22 * s, 0, 0]); g.fill(); g.stroke(); for (const sx of [-80, 80]) { g.fillStyle = '#333'; g.beginPath(); g.roundRect((sx - 8) * s, -115 * s, 16 * s, 40 * s, 6 * s); g.fill(); }
    g.fillStyle = '#fff'; g.font = `800 ${36 * s}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ГОД', 0, -64 * s);
    g.fillStyle = '#111'; g.font = `800 ${100 * s}px Mont`; g.fillText(String(years), 0, 30 * s); g.restore(); }
  halo(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s * easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y + Math.sin(t * 4) * 4 * this.s); g.scale(s, s); g.strokeStyle = '#111'; g.lineWidth = 18; g.beginPath(); g.ellipse(0, 0, 70, 20, 0, 0, 7); g.stroke(); g.strokeStyle = '#ffd21f'; g.lineWidth = 10; g.stroke(); g.restore(); }
  bubbles(cx, cy, t, k) { if (k <= 0) return; const g = this.g, s = this.s; for (let i = 0; i < 14; i++) { const u = (t * 0.7 + hash(i)) % 1; const x = cx + (hash(i * 3) - 0.5) * 300 * s + Math.sin(t * 3 + i) * 12 * s, y = cy - u * 260 * s; const r = (10 + hash(i * 7) * 22) * s * k; g.save(); g.globalAlpha = (1 - u) * k; g.strokeStyle = '#fff'; g.lineWidth = 4 * s; g.fillStyle = 'rgba(150,220,255,0.35)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.35, r * 0.2, 0, 7); g.fill(); g.restore(); } }
  chain(ax, ay, bx, by, k) { if (k <= 0) return; const g = this.g, s = this.s; const n = 7; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; if (u > k) break; const x = lerp(ax, bx, u), y = lerp(ay, by, u) - Math.sin(u * Math.PI) * 60 * s; g.save(); g.translate(x, y); g.rotate(Math.atan2(by - ay, bx - ax) + (i % 2 ? 0 : 0)); g.strokeStyle = '#111'; g.lineWidth = 14 * s; g.beginPath(); g.ellipse(0, 0, 26 * s, 13 * s, 0, 0, 7); g.stroke(); g.strokeStyle = '#ffd21f'; g.lineWidth = 7 * s; g.stroke(); g.restore(); } }
  bolt(x, y, k, seed) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = k; g.strokeStyle = '#e8f2ff'; g.shadowColor = '#9ac8ff'; g.shadowBlur = 30 * s; g.lineWidth = 9 * s; g.beginPath(); let px = x, py = y; g.moveTo(px, py); for (let i = 0; i < 9; i++) { px += (hash(seed + i) - 0.5) * 110 * s; py += 55 * s; g.lineTo(px, py); } g.stroke(); g.restore(); }
  arrowCurve(pts, k, col = '#ffd21f') { this.arrowDashed(pts, 0, k, col); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam);
    // court
    if (t > 1.0 && t < 2.0) this.stamp('ПОЖИЗНЕННО', seg(t, 1.0, 2.0), '#e8302a', 0.22, 104);
    if (t > 2.3 && t < 3.9) { const [x, y] = this.headTop(c.hero, cam, 0.1); this.callout('НЕВИНОВЕН', x, y + 200 * s, x - 250 * s, y - 120 * s, seg(t, 2.3, 2.8), { size: 50, color: '#ffffff' }); }
    if (t > 3.9 && t < 5.3) { const [x, y] = this.headTop(c.hero, cam, 0.35); this.raincloud(x, y - 40 * s, t, seg(t, 3.9, 4.3)); }
    if (t > 5.4 && t < 6.6) { const [x, y] = this.headTop(c.hero, cam, 0.35); this.bulb(x, y - 60 * s, seg(t, 5.4, 5.9)); }
    // office
    if (t > 7.0 && t < 8.1) { const [ax, ay] = this.headTop(c.hero, cam, -0.75), [bx, by] = this.headTop(c.warden, cam, -0.75); this.chain(ax, ay, bx, by, smooth(seg(t, 7.3, 7.8))); if (t > 7.6) this.callout('СВЯЗИ', (ax + bx) / 2, Math.min(ay, by) - 60 * s, (ax + bx) / 2, Math.min(ay, by) - 300 * s, seg(t, 7.6, 8.0), { size: 54, dot: false }); }
    if (t > 8.1 && t < 9.4) this.title('МЕСЯЦ СПУСТЯ', this.H * 0.14, seg(t, 8.1, 8.5), 84, '#ffffff');
    if (t > 9.75 && t < 10.6) { const [x, y] = this.headTop(c.warden, cam, 0.25); this.callout('НАЧАЛЬНИК ТЮРЬМЫ', x, y + 40 * s, x - 130 * s, y - 180 * s, seg(t, 9.75, 10.15), { size: 40 }); }
    if (t > 10.55 && t < 12.1) { const [x, y] = P(V(-9.85, 0.88, -1.45)); this.bubbles(x, y, t, smooth(seg(t, 10.55, 10.9)) * (1 - smooth(seg(t, 11.7, 12.0)))); this.callout(t < 11.3 ? 'ГРЯЗНЫЕ ДЕНЬГИ' : 'ЧИСТЫЕ ДЕНЬГИ', x, y, x + 60 * s, y - 360 * s, seg(t, 10.6, 11.0), { size: 46, color: t < 11.3 ? '#c89a5a' : '#7ed957' }); }
    // night digging
    if (t > 12.05 && t < 15.7) { this.sunMoon(1, seg(t, 12.1, 12.5)); }
    if (t > 13.6 && t < 15.6) { const [x, y] = P(V(c.XC, 0.45, -2.4)); this.callout('ТОННЕЛЬ', x, y, x + 30 * s, y - 360 * s, seg(t, 13.6, 14.0), { size: 52 }); }
    if (t > 12.4 && t < 15.6) { const k = (t - 12.4) * 7.5 / Math.PI; const ph = k % 1; if (ph < 0.25) { const [x, y] = P(V(c.XC + 0.2, 0.5, -2.35)); this.burst(x, y, 60 * s, ph / 0.25, '#ffd21f', 'ТУК'); } }
    if (t > 16.0 && t < 17.0) { const [x, y] = this.proj(c.hero.hands[1].getWorldPosition(V()), cam); this.callout('МОЛОТОЧЕК', x, y, x + 110 * s, y - 330 * s, seg(t, 16.0, 16.4), { size: 50 }); }
    if (t > 17.45 && t < 18.45) { const [x, y] = P(c.book.localToWorld(V(0, 0.08, 0))); this.callout('ТАЙНИК В КНИГЕ', x, y, x - 30 * s, y - 360 * s, seg(t, 17.45, 17.85), { size: 46 }); }
    if (t > 19.95 && t < 20.5) { const [x, y] = P(V(c.XC, 1.3, -2.38)); this.callout('ПЛАКАТ', x, y, x + 240 * s, y - 200 * s, seg(t, 19.95, 20.3), { size: 50 }); }
    if (t > 20.6 && t < 21.95 && c.guards[0].group.visible) { const [x, y] = this.headTop(c.guards[0], cam, 0.55); if (t > 21.35) this.question(x, y - 30 * s, seg(t, 21.35, 21.95)); }
    if (t > 20.9 && t < 22.4) { const [x, y] = this.headTop(c.hero, cam, 0.0); this.halo(x, y - 25 * s, t, seg(t, 20.9, 21.3)); }
    // 18 years
    if (t > T(22.44) && t < 32.95) { this.counter(Math.max(1, c.years), seg(t, 22.5, 22.9)); this.sunMoon(c.night, seg(t, 22.5, 22.9)); }
    if (t > 24.96 && t < 26.1) { const [x, y] = this.headTop(c.hero, cam, 0.0); if (c.hero.group.visible) { this.halo(x, y - 25 * s, t, 1); this.callout('ПРИМЕРНЫЙ', x, y, x + 200 * s, y - 230 * s, seg(t, 24.96, 25.35), { size: 48 }); } }
    if (t > 31.7 && t < 32.95) { const [x, y] = P(V(c.XC, 0.1, -8.25)); this.burst(x, y - 40 * s, 110 * s, seg(t, 31.7, 32.5), '#ffd21f', 'ГОТОВ!'); for (let i = 0; i < 6; i++) { const u = (t * 0.9 + i / 6) % 1; this.star(x + (hash(i) - 0.5) * 420 * s, y - 80 * s - hash(i * 7) * 260 * s, 18 * s * Math.sin(u * Math.PI), '#fff6a0'); } }
    // safe
    if (t > 33.4 && t < 34.4) { const [x, y] = P(c.safe.localToWorld(V(0, 0.9, 0.3))); this.callout('СЕЙФ', x, y, x + 230 * s, y - 280 * s, seg(t, 33.4, 33.8), { size: 52 }); }
    if (t > 34.3 && t < 37.6) { const [x, y] = P(c.sack.position); this.callout('ВСЕ ДЕНЬГИ', x, y, x + 130 * s, y - 380 * s, seg(t, 34.3, 34.7), { size: 50, color: '#7ed957' }); }
    // storm
    if (t > 38.3 && t < 40.4) { for (const [t0, sx] of [[38.4, 0.25], [38.62, 0.7], [39.95, 0.45]]) { const k = Math.max(0, 1 - Math.abs(t - t0) / 0.1); this.bolt(this.W * sx, 0, k, t0 * 10); } }
    if (t > 39.95 && t < 40.6) this.title('ИСЧЕЗ!', this.H * 0.16, seg(t, 39.95, 40.3), 110, '#ffffff');
    // morning
    if (t > 41.6 && t < 42.75) { this.stamp('ПОБЕГ!', seg(t, 41.6, 42.75), '#e8302a', 0.2, 120); }
    if (t > 42.0 && t < 42.75) { for (const gch of c.guards) { const [x, y] = this.headTop(gch, cam, 0.4); this.exclaim(x, y - 40 * s, seg(t, 42.0, 42.4), 0.8); } }
    // beach
    if (t > 43.3) { this.title('СВОБОДА!', this.H * 0.14, seg(t, 43.4, 43.8), 116, '#ffd21f'); for (let i = 0; i < 8; i++) { const u = (t * 0.8 + i / 8) % 1; this.star(this.W * (0.08 + hash(i * 2) * 0.84), this.H * (0.05 + hash(i * 5) * 0.25), 20 * s * Math.sin(u * Math.PI), '#fff6a0'); } }
    if (t > 44.2 && c.mojito) { const [x, y] = this.proj(c.mojito.position, cam); this.callout('МОХИТО', x, y, x - 120 * s, y + 300 * s, seg(t, 44.2, 44.6), { size: 46, color: '#7ed957' }); }
    this.subtitles(t);
    this.end();
  }
}
const T = (x) => x;
