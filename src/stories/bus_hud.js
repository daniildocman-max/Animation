// Overlay for «Бункер из автобуса»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Он"], [0.16, "купил"], [0.48, "старый"], [0.74, "автобус"], [1.28, "и"], [1.46, "все"], [1.6, "соседи"], [2.02, "смеялись"], [2.66, "над"], [2.8, "ним"], [3.02, "пока"], [3.18, "не"], [3.34, "узнали"], [3.74, "для"], [3.9, "чего"], [3.98, "он"], [4.1, "это"], [4.34, "делал"], [4.66, "На"], [4.76, "одной"], [4.92, "из"], [5.12, "свалок"], [5.46, "всего"], [5.66, "за"], [6.0, "150"], [6.52, "долларов"], [7.12, "ему"], [7.2, "удалось"], [7.5, "выкупить"], [8.02, "старый"], [8.42, "школьный"], [8.78, "автобус"], [9.36, "Зачем"], [9.84, "ты"], [10.02, "притащил"], [10.42, "этот"], [10.62, "хлам?"], [11.26, "сказал"], [11.5, "один"], [11.68, "из"], [11.9, "соседей"], [12.36, "Эта"], [12.56, "развалюха"], [13.0, "даже"], [13.24, "не"], [13.44, "ездит"], [14.0, "Ехидно"], [14.36, "усмехнулся"], [14.92, "другой"], [15.28, "Но"], [15.58, "мужчина"], [15.96, "никого"], [16.18, "не"], [16.42, "слушал"], [16.78, "Уже"], [17.0, "на"], [17.16, "следующий"], [17.52, "день"], [17.9, "рабочие"], [18.1, "за"], [18.22, "небольшую"], [18.68, "сумму"], [18.96, "выкопали"], [19.4, "огромную"], [20.0, "яму"], [20.3, "прямо"], [20.58, "на"], [20.74, "его"], [20.98, "заднем"], [21.4, "дворе"], [21.86, "Затем"], [22.24, "автокран"], [22.62, "аккуратно"], [22.98, "опустил"], [23.28, "автобус"], [23.64, "прямо"], [23.86, "в"], [24.1, "вырытую"], [24.5, "яму"], [24.9, "Соседи"], [25.3, "до"], [25.46, "сих"], [25.64, "пор"], [25.74, "не"], [25.94, "понимали"], [26.22, "что"], [26.42, "вообще"], [26.66, "происходит"], [27.14, "Потом"], [27.58, "он"], [27.76, "вырезал"], [28.08, "в"], [28.18, "крыше"], [28.44, "люк"], [28.78, "а"], [28.88, "саму"], [29.1, "крышу"], [29.4, "укрепил"], [29.88, "стальными"], [30.36, "рёбрами"], [30.9, "чтобы"], [30.98, "её"], [31.18, "не"], [31.54, "раздавила"], [31.9, "земля"], [32.42, "После"], [32.58, "чего"], [32.8, "сверху"], [33.2, "он"], [33.32, "засыпал"], [33.62, "грунт"], [33.92, "и"], [34.08, "постелил"], [34.52, "искусственный"], [35.0, "газон"], [35.66, "будто"], [35.92, "ничего"], [36.14, "и"], [36.36, "не"], [36.46, "было"], [36.86, "Уже"], [36.98, "через"], [37.22, "неделю"], [37.5, "у"], [37.58, "него"], [37.74, "был"], [38.0, "настоящий"], [38.56, "уютный"], [38.88, "бункер"], [39.2, "со"], [39.4, "светом"], [39.84, "диваном"], [40.26, "телевизором"], [40.74, "и"], [40.86, "приставкой"], [41.56, "А"], [41.7, "через"], [41.84, "время"], [42.04, "наступил"], [42.44, "ураган"], [42.86, "и"], [43.0, "все"], [43.16, "кто"], [43.24, "над"], [43.34, "ним"], [43.5, "смеялся"], [44.34, "начали"], [44.5, "стучаться"], [45.06, "к"], [45.16, "нему"], [45.34, "в"], [45.52, "люк"]];
const KEY = new Set(['купил', 'автобус', 'смеялись', 'узнали', 'свалок', '150', 'долларов', 'школьный', 'хлам?', 'развалюха', 'ездит', 'Ехидно', 'никого', 'рабочие', 'огромную', 'яму', 'автокран', 'опустил', 'понимали', 'люк', 'крышу', 'стальными', 'рёбрами', 'раздавила', 'земля', 'грунт', 'искусственный', 'газон', 'ничего', 'неделю', 'уютный', 'бункер', 'светом', 'диваном', 'телевизором', 'приставкой', 'ураган', 'смеялся', 'стучаться']);

export class BusHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 46.2, subY: 0.785 }); }
  laugh(x, y, t, k, seed = 0) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 2; i++) { const u = ((t * 1.6 + i * 0.5 + seed) % 1); const sc = easeOutBack(clamp(u * 4), 2) * k; this.text('ХА', x + (i ? 70 : -60) * s + Math.sin(t * 9 + i) * 8 * s, y - (u * 90 + i * 40) * s, 66 * s, i ? '#ffd21f' : '#ffffff', { scale: sc, rot: (i ? 0.2 : -0.2) + Math.sin(t * 7 + i) * 0.1, alpha: 1 - smooth(seg(u, 0.7, 1)) }); } }
  notes(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 0.8 + i / 3) % 1; const px = x + (Math.sin(u * 6 + i) * 50 + (i - 1) * 60) * s, py = y - u * 170 * s; g.save(); g.globalAlpha = (1 - u) * k; g.translate(px, py); g.scale(s * 1.2, s * 1.2); g.fillStyle = i % 2 ? '#ffd21f' : '#7fe0ff'; g.strokeStyle = '#111'; g.lineWidth = 5; g.beginPath(); g.ellipse(0, 0, 16, 12, -0.4, 0, 7); g.fill(); g.stroke(); g.fillRect(12, -50, 6, 50); g.strokeRect(12, -50, 6, 50); g.beginPath(); g.moveTo(18, -50); g.quadraticCurveTo(40, -38, 32, -18); g.lineWidth = 7; g.strokeStyle = '#111'; g.stroke(); g.restore(); } }
  money(x, y, k, label = '$150') { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.4); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.rotate(-0.08);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-150 + 8, -70 + 10, 300, 140, 22); g.fill(); g.fillStyle = '#7ed957'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-150, -70, 300, 140, 22); g.fill(); g.stroke(); g.strokeStyle = '#2f7a22'; g.lineWidth = 5; g.beginPath(); g.roundRect(-128, -50, 256, 100, 14); g.stroke();
    g.fillStyle = '#123d12'; g.font = '800 92px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 0, 6); g.restore(); }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  calendar(k, n, label) { if (k <= 0) return; const s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const g = this.g; const x = this.W / 2, y = this.H * 0.16;
    g.save(); g.translate(x, y); g.scale(sc, sc); g.fillStyle = '#f4efe0'; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.beginPath(); g.roundRect(-150 * s, -95 * s, 300 * s, 190 * s, 22 * s); g.fill(); g.stroke();
    g.fillStyle = '#d8302a'; g.beginPath(); g.roundRect(-150 * s, -95 * s, 300 * s, 58 * s, [22 * s, 22 * s, 0, 0]); g.fill(); g.stroke(); for (const sx of [-80, 80]) { g.fillStyle = '#333'; g.beginPath(); g.roundRect((sx - 8) * s, -115 * s, 16 * s, 40 * s, 6 * s); g.fill(); }
    g.fillStyle = '#fff'; g.font = `800 ${34 * s}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 0, -64 * s);
    g.fillStyle = '#111'; g.font = `800 ${100 * s}px Mont`; g.fillText(String(n), 0, 30 * s); g.restore(); }
  bolt(x, y, k, seed) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = k; g.strokeStyle = '#e8f2ff'; g.shadowColor = '#9ac8ff'; g.shadowBlur = 30 * s; g.lineWidth = 9 * s; g.beginPath(); let px = x, py = y; g.moveTo(px, py); for (let i = 0; i < 9; i++) { px += (hash(seed + i) - 0.5) * 110 * s; py += 55 * s; g.lineTo(px, py); } g.stroke(); g.restore(); }
  windLines(t, k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const u = (t * 1.7 + hash(i)) % 1; const y = this.H * (0.08 + hash(i * 3) * 0.6); const x = -200 * s + u * (this.W + 400 * s); g.globalAlpha = Math.sin(u * Math.PI) * 0.8 * k; g.strokeStyle = '#ffffff'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 90 * s, y - 25 * s, x - 200 * s, y); g.stroke(); } g.restore(); }
  pressArrows(xs, y0, y1, t, k) { if (k <= 0) return; for (const x of xs) { const ph = (t * 2) % 1; this.arrowDashed([[x, y0], [x, lerp(y0, y1, smooth(clamp(k * 1.5)))]], t * 1.5, k, '#ff5a3a'); } }
  checklist(items, ts, t, x, y) { const s = this.s; items.forEach((it, i) => { if (t < ts[i]) return; const k = seg(t, ts[i], ts[i] + 0.3); const yy = y + i * 78 * s; const sc = easeOutBack(clamp(k * 2), 2); const g = this.g; g.save(); g.translate(x, yy); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(4 * s, 6 * s, 330 * s, 64 * s, 18 * s); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(0, 0, 330 * s, 64 * s, 18 * s); g.fill(); g.stroke();
    g.fillStyle = '#7ed957'; g.beginPath(); g.arc(34 * s, 32 * s, 20 * s, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(24 * s, 32 * s); g.lineTo(32 * s, 41 * s); g.lineTo(46 * s, 22 * s); g.stroke();
    g.fillStyle = '#111'; g.font = `800 ${36 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(it, 68 * s, 34 * s); g.restore(); }); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const H = (ch, up = 0.3) => this.headTop(ch, cam, up);
    // ---- hook ----
    if (t < 3.2) { this.title('КУПИЛ АВТОБУС', this.H * 0.12, seg(t, 0.05, 0.4), 92, '#ffffff'); this.title('ЗА $150?!', this.H * 0.12 + 104 * s, seg(t, 0.25, 0.6), 120, '#ffd21f'); }
    if (t > 0.0 && t < 0.5) { const [x, y] = P(c.busPos.clone().add(V(0, 0.1, 1.3))); this.burst(x, y, 150 * s, seg(t, 0.02, 0.5), '#ffffff', 'БУХ!'); }
    if (t > 1.45 && t < 3.2) for (const [i, n] of [c.n1, c.n2].entries()) { const [x, y] = H(n, 0.35); this.laugh(x, y, t, smooth(seg(t, 1.45 + i * 0.15, 1.7 + i * 0.15)), i * 0.3); }
    if (t > 3.3 && t < 4.62) { this.title('ДЛЯ ЧЕГО?', this.H * 0.12, seg(t, 3.35, 3.7), 110, '#ffd21f'); }
    // ---- junkyard ----
    if (t > 4.9 && t < 6.0) { const [x, y] = P(V(c.JX - 4.6, 3.3, -6.0)); this.callout('СВАЛКА', x, y, x + 120 * s, y - 260 * s, seg(t, 5.05, 5.45), { size: 58 }); }
    if (t > 6.0 && t < 7.4) { const [x, y] = this.proj(c.cash.position, cam); this.money(x + 30 * s, y - 330 * s, seg(t, 6.0, 6.4)); }
    if (t > 7.5 && t < 8.3) { const [x, y] = H(c.hero, 0.3); this.text('ПО РУКАМ!', x + 120 * s, y - 40 * s, 62 * s, '#ffffff', { scale: easeOutBack(seg(t, 7.5, 7.8), 2), rot: -0.08 }); }
    if (t > 8.4 && t < 9.4) { const [x, y] = P(c.busPos.clone().add(V(0.5, 2.0, 1.2))); this.callout('ШКОЛЬНЫЙ АВТОБУС', x, y, x - 40 * s, y - 330 * s, seg(t, 8.4, 8.8), { size: 46 }); }
    // ---- neighbours ----
    if (t > 9.5 && t < 11.9) { const [x, y] = H(c.n1, 0.3); this.question(x + 40 * s, y - 40 * s, seg(t, 9.5, 11.9), 1.1); }
    if (t > 10.6 && t < 11.9) { const [x, y] = P(c.busPos.clone().add(V(-1.5, 2.2, 1.2))); this.stamp('ХЛАМ', seg(t, 10.62, 11.9), '#e8302a', 0.27, 130); }
    if (t > 12.5 && t < 13.4) { const [x, y] = H(c.n2, 0.3); this.text('РАЗВАЛЮХА!', x - 60 * s, y - 40 * s, 60 * s, '#ffffff', { scale: easeOutBack(seg(t, 12.5, 12.8), 2), rot: 0.06 }); }
    if (t > 13.44 && t < 14.1) { const [x, y] = P(c.busPos.clone().add(V(3.95, 0.4, 0.6))); this.burst(x, y, 110 * s, seg(t, 13.44, 14.1), '#ffd21f', 'БДЫЩ'); }
    if (t > 13.1 && t < 14.0) { const [x, y] = P(c.busPos.clone().add(V(-4.0, 0.6, 0.0))); this.text('ПФФ...', x - 40 * s, y - 80 * s, 64 * s, '#cfcfcf', { scale: easeOutBack(seg(t, 13.1, 13.4), 2) }); }
    if (t > 14.0 && t < 15.25) { const [x, y] = H(c.n2, 0.3); this.laugh(x, y, t, smooth(seg(t, 14.0, 14.3)), 0.2); }
    if (t > 15.6 && t < 16.8) { const [x, y] = H(c.hero, 0.35); this.notes(x, y, t, smooth(seg(t, 15.6, 15.9))); }
    // ---- dig ----
    if (t > 16.8 && t < 17.9) this.calendar(seg(t, 16.8, 17.1), 2, 'ДЕНЬ');
    if (t > 18.25 && t < 18.95) { const [x, y] = this.proj(c.cash.position, cam); this.money(x, y - 260 * s, seg(t, 18.25, 18.6), '$$'); }
    if (t > 19.4 && t < 21.8) { const [x0, y0] = P(V(-4.8, 0, 0)), [, y1] = P(V(-4.8, c.digTop, 0)); if (c.digTop < -0.2) this.measureV(x0 - 30 * s, y0, y1, seg(t, 19.4, 20.2), '4 М'); }
    // ---- crane ----
    if (t > 22.2 && t < 23.4) { const [x, y] = P(c.craneTip); this.callout('АВТОКРАН', x, y, x + 60 * s, y + 260 * s, seg(t, 22.24, 22.6), { size: 54 }); }
    if (t > 24.5 && t < 25.0) { const [x, y] = P(c.busPos.clone().add(V(0, 0.2, 1.3))); this.burst(x, y, 140 * s, seg(t, 24.5, 25.0), '#ffffff', 'БУМ'); }
    if (t > 24.95 && t < 27.1) for (const [i, n] of [c.n1, c.n2].entries()) { const [x, y] = H(n, 0.4); this.question(x, y - 30 * s, seg(t, 25.0 + i * 0.2, 27.1), 1.0); }
    // ---- hatch, ribs, pressure ----
    if (t > 28.44 && t < 29.3) { const [x, y] = P(c.hatchW); this.callout('ЛЮК', x, y, x - 200 * s, y - 280 * s, seg(t, 28.44, 28.8), { size: 60 }); }
    if (t > 29.9 && t < 30.9) { const [x, y] = P(c.ribW); this.callout('СТАЛЬНЫЕ РЁБРА', x, y, x + 40 * s, y - 330 * s, seg(t, 29.9, 30.3), { size: 46 }); }
    if (t > 30.9 && t < 32.4) { const xs = [-3.0, -1.7, -0.4, 0.9, 2.2].map((x) => P(c.busPos.clone().add(V(x, 3.0, 0)))[0]); const [, y0] = P(V(0, 1.6, -1.6)), [, y1] = P(c.busPos.clone().add(V(0, 3.15, 0))); this.pressArrows(xs, y0, y1, t, seg(t, 30.95, 31.4)); this.title('ДАВЛЕНИЕ ЗЕМЛИ', this.H * 0.13, seg(t, 31.1, 31.5), 80, '#ff5a3a'); if (t > 31.6) { const [x, y] = P(c.ribW); this.callout('ВЫДЕРЖИТ!', x, y, x + 40 * s, y + 280 * s, seg(t, 31.7, 32.1), { size: 52, color: '#7ed957' }); } }
    // ---- fill + lawn ----
    if (t > 33.6 && t < 34.4) { const [x, y] = P(V(2.5, 0.0, -1.0)); this.callout('ГРУНТ', x, y, x + 60 * s, y - 280 * s, seg(t, 33.62, 34.0), { size: 56, color: '#c89a5a' }); }
    if (t > 34.5 && t < 35.65) { const [x, y] = P(V(c.rollX - 0.6, 0.05, -1.4)); this.callout('ИСКУССТВЕННЫЙ ГАЗОН', x, y, x + 40 * s, y - 300 * s, seg(t, 34.52, 34.9), { size: 42, color: '#7ed957' }); }
    if (t > 35.7 && t < 36.8) { this.title('БУДТО НИЧЕГО', this.H * 0.13, seg(t, 35.7, 36.0), 84, '#ffffff', 'НЕ БЫЛО'); for (const [i, n] of [c.n1, c.n2].entries()) { const [x, y] = H(n, 0.4); this.question(x, y - 30 * s, seg(t, 35.8 + i * 0.15, 36.8), 0.9); } }
    // ---- cozy ----
    if (t > 36.86 && t < 38.0) this.calendar(seg(t, 36.86, 37.2), 7, 'ДНЕЙ');
    if (t > 38.5 && t < 39.5) this.title('УЮТНЫЙ БУНКЕР', this.H * 0.12, seg(t, 38.56, 38.9), 90, '#ffd21f');
    if (t > 39.3 && t < 41.6) this.checklist(['СВЕТ', 'ДИВАН', 'ТЕЛЕВИЗОР', 'ПРИСТАВКА'], [39.4, 39.84, 40.26, 40.86], t, 40 * s, this.H * 0.07);
    // ---- storm ----
    if (t > 42.4 && t < 43.6) this.stamp('УРАГАН!', seg(t, 42.44, 43.6), '#e8302a', 0.16, 130);
    if (t > 42.0 && t < 47.8 && c.storm > 0.3) { this.windLines(t, c.storm); for (const [t0, sx] of [[42.3, 0.3], [43.15, 0.72], [44.9, 0.2], [46.3, 0.6]]) { const k = Math.max(0, 1 - Math.abs(t - t0) / 0.1); this.bolt(this.W * sx, 0, k, t0 * 10); } }
    if (t > 44.3 && t < 46.6) { const [x, y] = P(c.hatchTopW); for (let i = 0; i < 6; i++) { const t0 = 44.4 + i * 0.36; if (t > t0 && t < t0 + 0.35) this.burst(x + (i % 2 ? 90 : -90) * s, y - (110 + (i % 3) * 30) * s, 70 * s, seg(t, t0, t0 + 0.35), '#ffd21f', 'ТУК'); } }
    if (t > 45.2 && t < 46.4) { const [x, y] = H(c.hero, 0.35); this.exclaim(x, y - 20 * s, seg(t, 45.25, 45.7), 0.8); }
    if (t > 46.2) { this.title('КТО ТЕПЕРЬ', this.H * 0.1, seg(t, 46.25, 46.6), 90, '#ffffff'); this.title('СМЕЁТСЯ?', this.H * 0.1 + 100 * s, seg(t, 46.45, 46.8), 120, '#ffd21f'); }
    // teaser (hook) knocking
    if (t > 3.45 && t < 4.6) { const [x, y] = P(c.hatchTopW); for (let i = 0; i < 3; i++) { const t0 = 3.5 + i * 0.36; if (t > t0 && t < t0 + 0.35) this.burst(x + (i % 2 ? 80 : -80) * s, y - 110 * s, 64 * s, seg(t, t0, t0 + 0.35), '#ffd21f', 'ТУК'); } }
    this.subtitles(t);
    this.end();
  }
  tag(str, k, col = '#ffffff', bg = '#111') {
    if (k <= 0) return; const g = this.g, s = this.s, S = 38 * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const x = 40 * s, y = 360 * s; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x + w / 2, y); g.scale(sc, sc); g.fillStyle = bg; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  measureV(x, y0, y1, k, label) {
    if (k <= 0) return; const g = this.g, s = this.s; const yy = lerp(y0, y1, smooth(clamp(k * 1.5)));
    g.save(); g.lineCap = 'round'; for (const [w, c] of [[12 * s, '#111'], [6 * s, '#fff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, yy); g.moveTo(x - 24 * s, y0); g.lineTo(x + 24 * s, y0); if (k > 0.66) { g.moveTo(x - 24 * s, y1); g.lineTo(x + 24 * s, y1); } g.stroke(); } g.restore();
    if (k > 0.5) this.callout(label, x, (y0 + y1) / 2, x - 150 * s, (y0 + y1) / 2, seg(k, 0.5, 1), { dot: false, size: 56 });
  }
}
