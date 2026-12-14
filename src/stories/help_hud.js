// Overlay for «Знак о помощи»: word-by-word subtitles, plaques, stamps, steps, movie letterbox, magnifier, altimeter, SOS/HELP cards, confetti.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeIn, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';
import { LiftHUD } from './lift_hud.js';
import { RaftHUD } from './raft_hud.js';

const WORDS = [[0.0, "Если"], [0.34, "вы"], [0.52, "застрянете"], [0.96, "на"], [1.1, "необитаемом"], [1.7, "острове"], [2.16, "не"], [2.28, "пытайтесь"], [2.64, "писать"], [2.98, "SOS"], [3.36, "В"], [3.36, "фильмах"], [3.7, "часто"], [3.94, "показывают"], [4.42, "как"], [4.54, "герои"], [4.86, "пишут"], [5.12, "SOS"], [5.32, "на"], [5.48, "песке"], [5.9, "и"], [6.0, "её"], [6.2, "сразу"], [6.5, "же"], [6.76, "замечают"], [7.1, "и"], [7.24, "помогают"], [7.64, "но"], [7.74, "в"], [7.96, "жизни"], [8.2, "это"], [8.46, "не"], [8.58, "сработает"], [9.12, "С"], [9.24, "высоты"], [9.56, "полёта"], [9.94, "эту"], [10.14, "тонкую"], [10.46, "надпись"], [10.76, "будет"], [11.02, "практически"], [11.64, "незаметна"], [12.5, "а"], [12.62, "приливы"], [13.16, "и"], [13.3, "вовсе"], [13.52, "сотрут"], [13.8, "её"], [14.08, "поэтому"], [14.38, "лучше"], [14.72, "действуйте"], [15.1, "так"], [15.54, "Шаг"], [15.7, "1"], [16.12, "Уйдите"], [16.46, "от"], [16.6, "линии"], [16.86, "прилива"], [17.26, "и"], [17.38, "выберите"], [17.78, "открытый"], [18.3, "участок"], [18.76, "пляжа"], [19.3, "Шаг"], [19.5, "2"], [19.86, "Соберите"], [20.16, "пальмовые"], [20.56, "листья"], [20.86, "и"], [21.06, "сделайте"], [21.42, "разметку"], [21.88, "огромной"], [22.44, "надписи"], [22.96, "HELP"], [23.42, "Шаг"], [23.7, "3"], [24.22, "Аккуратно"], [24.74, "выложите"], [25.14, "пальмовые"], [25.54, "листья"], [25.78, "по"], [25.96, "контуру"], [26.24, "надписи"], [26.62, "и"], [26.74, "придавите"], [27.2, "их"], [27.4, "небольшими"], [27.94, "камнями"], [28.62, "чтобы"], [28.78, "ветер"], [29.06, "не"], [29.24, "смог"], [29.36, "их"], [29.54, "сдуть"], [29.86, "В"], [30.04, "отличие"], [30.46, "от"], [30.6, "блеклого"], [30.98, "SOS"], [31.18, "на"], [31.3, "песке"], [31.8, "эта"], [31.86, "надпись"], [32.1, "бросается"], [32.52, "в"], [32.68, "глаза"], [32.86, "гораздо"], [33.32, "сильнее"], [33.86, "Осталось"], [34.18, "лишь"], [34.4, "дождаться"], [34.92, "пролетающего"], [35.46, "самолёта"], [36.12, "который"], [36.22, "заметит"], [36.62, "такую"], [36.84, "надпись"], [37.28, "в"], [37.44, "два"], [37.58, "счёта"], [38.04, "И"], [38.18, "поздравляю"], [38.62, "вы"], [38.74, "спасены"], [39.24, "и"], [39.34, "можете"], [39.56, "спокойно"], [40.12, "на"], [40.22, "меня"], [40.36, "подписаться"]];
const KEY = new Set(['застрянете', 'необитаемом', 'острове', 'SOS', 'фильмах', 'песке', 'сразу', 'замечают', 'жизни', 'сработает', 'высоты', 'полёта', 'тонкую', 'незаметна', 'приливы', 'сотрут',
  'Шаг', '1', '2', '3', 'прилива', 'открытый', 'участок', 'пальмовые', 'листья', 'разметку', 'огромной', 'HELP', 'Аккуратно', 'контуру', 'камнями', 'ветер', 'сдуть', 'блеклого', 'бросается', 'глаза', 'сильнее',
  'самолёта', 'заметит', 'два', 'счёта', 'поздравляю', 'спасены', 'подписаться']);

export class HelpHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 41.6, subY: 0.79 }); }
  tag(str, k, col = '#ffffff', bg = '#e8302a', y = 300, x = 44) {
    if (k <= 0) return; const g = this.g, s = this.s, S = 52 * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x * s + w / 2, y * s); g.rotate(-0.05); g.scale(sc, sc); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 5 * s, -S * 0.75 + 7 * s, w, S * 1.5, S * 0.4); g.fill(); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  // dashed polygon through screen points
  dashPoly(pts, t, k, col = '#ffffff', closed = true, w = 7) { if (k <= 0 || pts.length < 2) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [lw, c] of [[w + 6, '#111'], [w, col]]) { g.strokeStyle = c; g.lineWidth = lw * s; g.setLineDash([26 * s, 18 * s]); g.lineDashOffset = -t * 60 * s; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (closed) g.closePath(); g.stroke(); } g.restore(); }
  // magnifier: circle + handle
  magnifier(x, y, r, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc, sc);
    g.lineCap = 'round'; g.strokeStyle = '#111'; g.lineWidth = 34 * s; g.beginPath(); g.moveTo(r * 0.72, r * 0.72); g.lineTo(r * 1.35, r * 1.35); g.stroke(); g.strokeStyle = '#8a5a30'; g.lineWidth = 22 * s; g.stroke();
    g.strokeStyle = '#111'; g.lineWidth = 18 * s; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); g.strokeStyle = '#ffd21f'; g.lineWidth = 10 * s; g.stroke(); g.fillStyle = 'rgba(220,240,255,0.18)'; g.fill(); g.restore(); }
  // comparison card: big word on sand (faded or bold), with a cross / check
  card(str, x, y, k, good) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.rotate(good ? 0.04 : -0.05); g.scale(sc, sc); const w = 400, h = 270;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 8, -h / 2 + 10, w, h, 26); g.fill(); g.fillStyle = '#f2dcae'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 26); g.fill(); g.stroke();
    g.save(); g.beginPath(); g.roundRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 20); g.clip(); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(150,110,60,${0.12 + hash(i) * 0.12})`; g.beginPath(); g.arc(-w / 2 + hash(i * 3) * w, -h / 2 + hash(i * 7) * h, 2 + hash(i * 5) * 4, 0, 7); g.fill(); } g.restore();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (good) { g.font = '800 150px Mont'; g.lineJoin = 'round'; g.lineWidth = 34; g.strokeStyle = '#1f5a1a'; g.strokeText(str, 0, 8); g.fillStyle = '#4caf3a'; g.fillText(str, 0, 8); }
    else { g.font = '800 120px Mont'; g.lineWidth = 6; g.strokeStyle = 'rgba(140,105,60,0.55)'; g.strokeText(str, 0, 8); }
    g.restore(); }
  eye(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s * (1 + 0.06 * Math.sin(t * 8)); g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 12; g.beginPath(); g.moveTo(-110, 0); g.quadraticCurveTo(0, -95, 110, 0); g.quadraticCurveTo(0, 95, -110, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#3a8ae8'; g.beginPath(); g.arc(0, 0, 44, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, 20, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-14, -14, 10, 0, 7); g.fill();
    g.lineWidth = 10; g.lineCap = 'round'; for (const a of [-2.4, -1.57, -0.74]) { g.beginPath(); g.moveTo(Math.cos(a) * 130, Math.sin(a) * 105); g.lineTo(Math.cos(a) * 165, Math.sin(a) * 140); g.stroke(); } g.restore(); }
  altimeter(x, y, k, val) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc); const w = 360, h = 120;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 6, -h / 2 + 8, w, h, 30); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 30); g.fill(); g.stroke();
    g.save(); g.translate(-w / 2 + 62, 0); g.rotate(-0.5); g.fillStyle = '#e8302a'; g.beginPath(); g.moveTo(42, 0); g.lineTo(-30, -10); g.lineTo(-40, -30); g.lineTo(-48, -30); g.lineTo(-44, 0); g.lineTo(-48, 30); g.lineTo(-40, 30); g.lineTo(-30, 10); g.closePath(); g.fill(); g.stroke(); g.fillRect(-12, -40, 14, 80); g.strokeRect(-12, -40, 14, 80); g.restore();
    g.fillStyle = '#111'; g.font = '800 66px Mont'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(val, -w / 2 + 120, 4); g.restore(); }
  filmTear(t, t0) { const u = seg(t, t0, t0 + 0.35); if (u <= 0 || u >= 1) return; const g = this.g, W = this.W, H = this.H, s = this.s; const off = easeIn(u) * W * 0.7; g.save(); g.fillStyle = '#efe6d0'; g.strokeStyle = '#111'; g.lineWidth = 6 * s;
    for (const side of [-1, 1]) { g.beginPath(); const x0 = W / 2 + side * off; g.moveTo(x0, 0); for (let i = 0; i <= 24; i++) { const y = i / 24 * H; g.lineTo(x0 + (hash(i * 7) - 0.5) * 70 * s, y); } g.lineTo(side < 0 ? -W : 2 * W, H); g.lineTo(side < 0 ? -W : 2 * W, 0); g.closePath(); g.globalAlpha = 1 - u; g.fill(); g.stroke(); } g.restore(); }
  counter(str, x, y, k, col = '#ffd21f', size = 150) { if (k <= 0) return; this.text(str, x, y, size * this.s, col, { scale: easeOutBack(clamp(k * 3), 2.6), rot: -0.08 }); }

  draw(t, cam, c) {
    this.begin(); const s = this.s, W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam);
    const G = (x, z, dy = 0) => P(V(x, c.terrain(x, z) + dy, z));
    const Hd = (up = 0.3) => this.headTop(c.hero, cam, up);
    const win = (a, b, fade = 0.2) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const PL = () => (c.PS.vis ? P(c.PS.pos.clone().add(V(0, 1.2, 0))) : null);
    const sosC = [c.SOS0[0] + 1.1, c.SOS0[1] - 0.45];
    // ---- hook ----
    { const out = 1 - seg(t, 2.1, 2.3); this.title('ЗАСТРЯЛ', Hh * 0.1, seg(t, 0.05, 0.3) * out, 104, '#ffffff'); this.title('НА ОСТРОВЕ?', Hh * 0.1 + 112 * s, seg(t, 0.18, 0.5) * out, 112, '#ffd21f'); }
    if (t > 2.98 && t < 3.36) { const [x, y] = G(sosC[0], sosC[1]); this.cross(x, y, seg(t, 2.98, 3.1), 90); this.stamp('НЕ ПИШИ SOS!', win(2.98, 3.36, 0.05), '#e8302a', 0.2, 92, -0.08); }
    // ---- movie ----
    { const k = c.film ? Math.min(seg(t, 3.36, 3.5), 1) : 0; this.letterbox(t, k); if (k > 0) { this.clapper(W * 0.2, Hh * 0.17, seg(t, 3.4, 3.8), t); this.text('КАК В КИНО', W * 0.62, Hh * 0.165, 64 * s, '#ffd21f', { scale: easeOutBack(seg(t, 3.5, 3.8), 2) }); } }
    if (c.film && t > 6.0 && t < 7.1) { const p = PL(); if (p) this.exclaim(p[0], p[1] - 40 * s, seg(t, 6.0, 6.2), 0.9); }
    if (c.film && t > 6.6) { const [x, y] = Hd(0.3); for (let i = 0; i < 5; i++) { const u = ((t - 6.6) * 0.9 + i * 0.2) % 1; this.heart(x + (hash(i) - 0.5) * 220 * s, y - u * 220 * s, 26 * s, 1 - u); } }
    this.filmTear(t, 7.64);
    if (t > 7.8 && t < 8.46) { const [x, y] = Hd(0.3); this.question(x, y, seg(t, 7.85, 8.1), 0.9); }
    if (t > 8.46 && t < 9.12) this.stamp('НЕ СРАБОТАЕТ!', win(8.46, 9.12, 0.05), '#e8302a', 0.2, 96, -0.08);
    // ---- altitude ----
    if (t > 10.14 && t < 12.4) { const [x, y] = G(sosC[0], sosC[1]); this.ringDashed(x, y, 60 * s, 40 * s, t, win(10.14, 12.4, 0.15)); }
    if (t > 11.64 && t < 12.4) { const [x, y] = G(sosC[0], sosC[1]); this.question(x, y - 120 * s, seg(t, 11.64, 11.85), 1.1); this.tag('НЕЗАМЕТНА!', win(11.64, 12.4, 0.1), '#ffffff', '#e8302a', 360, 300); }
    // ---- tide ----
    if (t > 13.52 && t < 14.08) this.stamp('СТЁРТО!', win(13.52, 14.08, 0.05), '#e8302a', 0.18, 116, -0.1);
    // ---- step 1 ----
    this.step(1, 'ПОДАЛЬШЕ ОТ ВОДЫ', t, 15.54, 19.25);
    if (t > 16.4 && t < 17.4) { const pts = []; for (let i = 0; i <= 16; i++) { const x = -1 + i * 0.75; const z = c.zAtS(x, 2.15); pts.push(G(x, z, 0.03)); } this.dashPoly(pts.map((p) => [p[0], p[1]]), t, win(16.4, 17.4, 0.15), '#4ac8ff', false); const m = pts[10]; this.callout('ЛИНИЯ ПРИЛИВА', m[0], m[1], m[0] - 120 * s, m[1] + 170 * s, win(16.6, 17.4, 0.15), { size: 48, color: '#4ac8ff' }); }
    if (t > 17.78 && t < 19.25) { const H2 = c.HELP; const cs = [[H2.x0 - 0.4, H2.z0 + 0.3], [H2.x0 + H2.w + 0.4, H2.z0 + 0.3], [H2.x0 + H2.w + 0.4, H2.z0 - H2.h - 0.4], [H2.x0 - 0.4, H2.z0 - H2.h - 0.4]].map(([x, z]) => G(x, z, 0.02)); const k = win(17.78, 19.25, 0.15); this.dashPoly(cs.map((p) => [p[0], p[1]]), t, k, '#ffd21f'); }
    // ---- step 2 ----
    this.step(2, 'ЛИСТЬЯ + РАЗМЕТКА', t, 19.3, 23.4);
    if (t > 21.2 && t < 22.9) this.tag('▶▶ ×10', win(21.2, 22.9, 0.1), '#fff', '#111', 330, 640);
    // ---- step 3 ----
    this.step(3, 'ЛИСТЬЯ + КАМНИ', t, 23.42, 29.86);
    if (t > 28.62 && t < 29.86) { const k = win(28.62, 29.86, 0.15); this.wind(-80 * s, Hh * 0.42, W * 0.7, t, k, 5); }
    if (t > 29.3 && t < 29.86) { this.check(W * 0.25, Hh * 0.2, seg(t, 29.3, 29.5)); this.text('НЕ СДУЕТ!', W * 0.6, Hh * 0.2, 80 * s, '#7ed957', { scale: easeOutBack(seg(t, 29.3, 29.5), 2) }); }
    // ---- compare ----
    if (t > 29.95 && t < 31.85) { const k = win(29.95, 31.85, 0.15); this.card('SOS', W * 0.28, Hh * 0.22, k, false); this.cross(W * 0.28 + 140 * s, Hh * 0.22 + 90 * s, seg(t, 30.5, 30.7) * k, 46); this.text('БЛЕКЛО', W * 0.28, Hh * 0.22 + 175 * s, 52 * s, '#fff', { scale: easeOutBack(seg(t, 30.5, 30.7), 2) * k });
      this.card('HELP', W * 0.72, Hh * 0.22, seg(t, 31.0, 31.3) * k, true); this.check(W * 0.72 + 150 * s, Hh * 0.22 + 90 * s, seg(t, 31.2, 31.4) * k, 50); }
    if (t > 32.1 && t < 33.8) { const H2 = c.HELP; const [x, y] = G(H2.x0 + H2.w / 2, H2.z0 - H2.h / 2); const k = win(32.1, 33.8, 0.15); this.ringDashed(x, y, 300 * s, 150 * s, t, k, '#ffd21f'); this.eye(W * 0.5, Hh * 0.16, seg(t, 32.3, 32.55) * k, t); }
    // ---- waiting & plane ----
    if (t > 37.25 && t < 38.0) { const p = PL(); if (p && p[2] < 1) { this.exclaim(p[0], p[1] - 50 * s, seg(t, 37.27, 37.45), 1.0); this.callout('ЗАМЕТИЛ!', p[0], p[1] + 30 * s, p[0] - 40 * s, p[1] + 300 * s, win(37.3, 38.0, 0.1), { size: 60, color: '#7ed957' }); } }
    if (t > 37.28 && t < 38.0) { this.counter('РАЗ!', W * 0.3, Hh * 0.2, seg(t, 37.28, 37.4), '#ffffff', 120); if (t > 37.44) this.counter('ДВА!', W * 0.68, Hh * 0.24, seg(t, 37.44, 37.56), '#ffd21f', 140); }
    if (t > 38.62) { this.confetti(t, 38.62, 1); }
    if (t > 38.74 && t < 41.3) this.stamp('СПАСЁН!', win(38.74, 41.3, 0.2), '#3aa84a', 0.16, 128, -0.1);
    this.subtitles(t);
    this.end();
  }
}
for (const k of ['stamp', 'step', 'cross', 'check', 'ringDashed', 'letterbox', 'clapper', 'heart', 'confetti', 'bubble']) HelpHUD.prototype[k] = LiftHUD.prototype[k];
HelpHUD.prototype.wind = RaftHUD.prototype.wind;
