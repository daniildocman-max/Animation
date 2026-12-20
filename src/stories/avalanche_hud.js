// Overlay for «Спасение от лавины»: word-by-word subtitles, hook title + distance counter, pause/rewind, plan checklist,
// «ШАГ N» badges, arrows and callouts (холмик, дно, лыжи, карман воздуха, слюна, верх/низ), depth meter, phone «112», confetti.
// Reuses the drawing kit of TrainHUD (stamp, step, tag, check, cross, bubble, arrows, pause/rewind, phone).
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { TrainHUD } from './train_hud.js';
import { gh } from './avalanche_models.js';

const WORDS = [[0.0, "Если"], [0.34, "на"], [0.5, "вас"], [0.62, "движется"], [1.04, "огромная"], [1.68, "снежная"], [2.1, "лавина,"], [2.74, "ни"], [2.84, "в"], [2.98, "коем"], [3.2, "случае"], [3.48, "не"], [3.66, "паникуйте."],
  [4.38, "Представьте,"], [4.92, "как"], [5.1, "вы"], [5.24, "катаетесь"], [5.64, "на"], [5.78, "лыжах"], [6.1, "и"], [6.28, "внезапно"], [6.86, "видите,"], [7.18, "как"], [7.5, "огромный"], [7.96, "снежный"], [8.32, "поток"], [8.68, "несётся"], [9.16, "прямо"], [9.56, "на"], [9.76, "вас."],
  [10.06, "В"], [10.18, "таком"], [10.44, "случае"], [10.74, "нужно"], [11.02, "поступать"], [11.46, "следующим"], [11.96, "образом."],
  [12.66, "Шаг"], [12.78, "первый."], [13.34, "Постарайтесь"], [13.78, "уйти"], [14.04, "в"], [14.26, "сторону"], [14.46, "или"], [14.74, "найдите"], [15.1, "небольшой"], [15.62, "холмик,"], [16.1, "который"], [16.32, "сможет"], [16.62, "укрыть"], [17.04, "вас"], [17.14, "от"], [17.34, "потока."],
  [17.78, "Шаг"], [18.06, "второй."], [18.64, "Если"], [18.92, "лавина"], [19.26, "накрыла"], [19.66, "вас"], [19.84, "с"], [20.0, "головой,"], [20.64, "начинайте"], [20.92, "грести,"], [21.52, "чтобы"], [21.66, "не"], [21.84, "уйти"], [22.12, "на"], [22.32, "самое"], [22.54, "дно."],
  [23.0, "Можете"], [23.3, "бросить"], [23.7, "лыжи"], [24.02, "и"], [24.22, "другие"], [24.48, "предметы,"], [25.1, "которые"], [25.26, "тянут"], [25.64, "вас"], [25.86, "вниз."],
  [26.26, "Шаг"], [26.58, "третий."], [27.02, "Создайте"], [27.6, "воздушный"], [28.02, "карман"], [28.34, "возле"], [28.64, "лица,"], [29.02, "чтобы"], [29.18, "вы"], [29.32, "могли"], [29.58, "дышать."],
  [30.2, "Когда"], [30.3, "лавина"], [30.62, "остановится,"], [31.2, "вы"], [31.38, "можете"], [31.64, "использовать"], [32.12, "слюну,"], [32.62, "чтобы"], [32.76, "определить,"], [33.2, "где"], [33.38, "верх,"], [33.76, "а"], [33.88, "где"], [34.02, "низ,"],
  [34.38, "ведь"], [34.5, "под"], [34.68, "лавиной"], [35.08, "нет"], [35.36, "других"], [35.68, "ориентиров."],
  [36.3, "Шаг"], [36.5, "четвёртый."], [37.14, "Используйте"], [37.64, "рацию"], [38.02, "или"], [38.2, "телефон"], [38.58, "для"], [38.82, "вызова"], [39.1, "помощи."],
  [39.68, "И"], [39.9, "поздравляю!"], [40.62, "Вы"], [40.82, "смогли"], [41.26, "выжить"], [41.54, "под"], [41.76, "огромной"], [42.14, "лавиной!"]];
const KEY = new Set(['огромная', 'снежная', 'лавина,', 'паникуйте.', 'лыжах', 'внезапно', 'огромный', 'поток', 'прямо', 'вас.', 'Шаг', 'первый.', 'второй.', 'третий.', 'четвёртый.', 'сторону', 'холмик,', 'укрыть', 'потока.',
  'накрыла', 'головой,', 'грести,', 'дно.', 'бросить', 'лыжи', 'предметы,', 'вниз.', 'воздушный', 'карман', 'лица,', 'дышать.', 'остановится,', 'слюну,', 'верх,', 'низ,', 'ориентиров.', 'рацию', 'телефон', 'помощи.', 'поздравляю!', 'выжить', 'лавиной!']);
const END = 44.5;

export class AvalancheHUD extends TrainHUD {
  constructor(renderer, W, H) {
    super(renderer, W, H); this.KEY = KEY; this.subY = 0.79;
    this.PH = WORDS.map(([t, w], i) => ({ t, words: [w], end: i + 1 < WORDS.length ? Math.min(WORDS[i + 1][0], t + 1.4) : 43.6 }));
  }
  plan(items, ts, t, x, y) { const s = this.s; items.forEach((it, i) => { if (t < ts[i]) return; const k = seg(t, ts[i], ts[i] + 0.3); const yy = y + i * 86 * s; const sc = easeOutBack(clamp(k * 2), 2); const g = this.g; const w = 470;
    g.save(); g.translate(x, yy); g.scale(sc, sc); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 * s + 5 * s, 7 * s, w * s, 70 * s, 20 * s); g.fill();
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2 * s, 0, w * s, 70 * s, 20 * s); g.fill(); g.stroke();
    g.fillStyle = '#e8302a'; g.beginPath(); g.arc(-w / 2 * s + 38 * s, 35 * s, 25 * s, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = `800 ${34 * s}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), -w / 2 * s + 38 * s, 37 * s);
    g.fillStyle = '#111'; g.font = `800 ${38 * s}px Mont`; g.textAlign = 'left'; g.fillText(it, -w / 2 * s + 78 * s, 37 * s); g.restore(); }); }
  depth(x, y, k, v) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const h = 360 * s, w = 54 * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 5 * s, -h / 2 + 7 * s, w, h, w / 2); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, w / 2); g.fill(); g.stroke();
    const yy = -h / 2 + 20 * s + (h - 40 * s) * clamp(v / 5); const gr = g.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, '#7ed957'); gr.addColorStop(0.55, '#ffd21f'); gr.addColorStop(1, '#ff3a2a'); g.fillStyle = gr; g.beginPath(); g.roundRect(-w / 2 + 8 * s, -h / 2 + 8 * s, w - 16 * s, yy + h / 2 - 8 * s, (w - 16 * s) / 2); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.moveTo(-w / 2 - 6 * s, yy); g.lineTo(-w / 2 - 34 * s, yy - 18 * s); g.lineTo(-w / 2 - 34 * s, yy + 18 * s); g.closePath(); g.fill(); g.restore();
    this.text(v.toFixed(1).replace('.', ',') + ' М', x, y + h / 2 * sc + 52 * s, 50 * s, '#ffffff', { scale: sc }); this.text('ГЛУБИНА', x, y - h / 2 * sc - 40 * s, 40 * s, '#9ad8ff', { scale: sc }); }
  ringDashed(x, y, r, t, k, col = '#7ad0ff') { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; for (const [w, c] of [[16 * s, '#111'], [9 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash([30 * s, 20 * s]); g.lineDashOffset = -t * 60 * s; g.beginPath(); g.ellipse(x, y, r * smooth(clamp(k * 1.5)), r * 0.92 * smooth(clamp(k * 1.5)), 0, 0, 7); g.stroke(); } g.restore(); }
  confetti(t, k) { if (k <= 0) return; const g = this.g, s = this.s; const cols = ['#ffd21f', '#e8302a', '#3a8ad8', '#7ed957', '#ff7ad0', '#ffffff']; for (let i = 0; i < 70; i++) { const u = ((t - 39.9) * (0.28 + hash(i) * 0.25) + hash(i * 3)) % 1.2; const x = (hash(i * 7) * 1.1 - 0.05) * this.W + Math.sin(t * 3 + i) * 30 * s; const y = (u - 0.1) * this.H; g.save(); g.globalAlpha = k; g.translate(x, y); g.rotate(t * 4 + i); g.fillStyle = cols[i % cols.length]; g.fillRect(-9 * s, -5 * s, 18 * s, 10 * s); g.restore(); } }
  radio(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s; for (let i = 0; i < 4; i++) { const u = (t * 1.1 + i / 4) % 1; g.save(); g.globalAlpha = k * (1 - u); g.strokeStyle = '#7ed957'; g.lineWidth = 8 * s; g.beginPath(); g.arc(x, y - u * 260 * s, (40 + u * 120) * s, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); g.restore(); } }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const W = this.W, H = this.H; const ts = c.ts; const T = c.T;
    const Hd = (up = 0.3) => this.headTop(c.hero, cam, up);
    const win = (a, b, fade = 0.2) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.25), 1 - seg(t, b - fade, b)));
    // ================= HOOK =================
    if (t < T.FREEZE) { const k = seg(t, 0.05, 0.3) * (1 - seg(t, T.FREEZE - 0.1, T.FREEZE)); this.title('ЛАВИНА', H * 0.085, k, 140, '#ffffff'); this.title('ЗА СПИНОЙ!', H * 0.085 + 140 * s, seg(t, 0.25, 0.55) * (1 - seg(t, T.FREEZE - 0.1, T.FREEZE)), 112, '#ffd21f'); }
    if (t > 0.3 && t < T.FREEZE + 0.4) { const h = c.heroSlope(ts); const A = c.avAt(ts); const gap = Math.max(0, h.z - A.zF); const k = seg(t, 0.3, 0.55) * (1 - seg(t, T.REW0 - 0.1, T.REW0)); const pulse = 1 + 0.06 * Math.max(0, Math.sin(t * 14));
      this.text('ДО ЛАВИНЫ', W / 2, H * 0.29, 46 * s, '#ffffff', { alpha: k }); this.text(Math.ceil(gap) + ' М', W / 2, H * 0.29 + 84 * s, 110 * s, gap < 4 ? '#ff4a3a' : '#ffd21f', { alpha: k, scale: easeOutBack(clamp(k * 2), 2) * pulse }); }
    if (t > 0.1 && t < T.FREEZE) { const [x, y] = Hd(0.2); this.speedLines(x, y + 120 * s, t, 0.55); }
    if (t > 2.75 && t < T.FREEZE + 0.35) { const [x, y] = Hd(0.15); this.bubble('А-А-А!', clamp(x + 150 * s, 240 * s, W - 240 * s), clamp(y - 140 * s, 600 * s, H * 0.66), seg(t, 2.75, 2.95)); this.sweat(x - 50 * s, y + 80 * s, (t * 1.6) % 1, -1); }
    if (t > T.FREEZE && t < T.REW0 + 0.05) { this.pauseIcon(t, seg(t, T.FREEZE, T.FREEZE + 0.08)); this.stamp('НЕ ПАНИКУЙТЕ!', seg(t, T.FREEZE + 0.02, T.REW0), '#e8302a', 0.42, 78); }
    if (t > T.REW0 && t < T.REW1) this.rewind(t, smooth(seg(t, T.REW0, T.REW0 + 0.06)) * (1 - seg(t, T.REW1 - 0.06, T.REW1)));
    // ================= CALM RUN → AVALANCHE =================
    { const k = win(4.6, 6.6); if (k > 0) { const [x, y] = Hd(0.3); this.callout('ВЫ', x, y, x + 120 * s, y - 170 * s, k, { size: 52 }); } }
    if (t > 6.75 && t < 7.45) { const [x, y] = P(V(0, gh(0, -100) + 2, -100)); this.burst(clamp(x, 220 * s, W - 220 * s), clamp(y, 400 * s, H * 0.6), 150 * s, seg(t, 6.75, 7.4), '#ffffff', 'ТРЕСК!'); }
    if (t > T.SEE && t < 7.4) { const [x, y] = Hd(0.5); this.exclaim(x, y, seg(t, T.SEE, T.SEE + 0.3), 0.8); }
    { const k = win(7.5, 8.62); if (k > 0) this.stamp('ДО 200 КМ/Ч!', k, '#e8302a', 0.13, 92, -0.08); }
    if (t > 8.75 && t < T.PAUSE) { const [x, y] = Hd(0.2); this.sweat(x + 60 * s, y + 60 * s, (t * 1.6) % 1, 1); this.sweat(x - 60 * s, y + 60 * s, (t * 1.6 + 0.5) % 1, -1); }
    if (t > T.PAUSE && t < T.PLAY) { this.pauseIcon(t, seg(t, T.PAUSE, T.PAUSE + 0.08)); this.plan(['УЙТИ В СТОРОНУ', 'ГРЕСТИ ВВЕРХ', 'КАРМАН ВОЗДУХА', 'ЗВАТЬ ПОМОЩЬ'], [10.44, 10.95, 11.45, 11.95], t, W / 2, H * 0.12); }
    // ================= STEP 1 =================
    this.step(1, 'В СТОРОНУ', t, T.S1, T.S2 - 0.05);
    { const k = win(13.4, 15.4); if (k > 0) { const h0 = c.heroSlope(Math.max(ts, T.SIDE)), h1 = { x: 9, z: 7.7 }; const pts = []; for (let i = 0; i <= 10; i++) { const u = i / 10; const x = lerp(h0.x, h1.x - 1.0, u), z = lerp(h0.z, h1.z, u); pts.push(P(V(x, gh(x, z) + 0.1, z))); } this.arrow(pts, k * 1.4, '#7ed957', 20); } }
    { const k = win(14.85, 16.3); if (k > 0) { const [x, y] = P(V(9, gh(9, 5) + 2.4, 5)); this.callout('ХОЛМИК', x, y, x - 190 * s, y - 190 * s, k, { size: 52 }); } }
    if (t > 16.2 && t < 17.3) { const [x, y] = P(V(9, gh(9, 7.7) + 1.6, 7.7)); this.callout('УКРЫТИЕ', x, y, x + 150 * s, y - 230 * s, win(16.2, 17.3), { size: 46, color: '#7ed957' }); }
    if (t > 17.3 && t < 17.85) { const [x, y] = Hd(0.4); this.check(x + 110 * s, y - 20 * s, seg(t, 17.3, 17.5), 60); }
    // ================= STEP 2 =================
    this.step(2, 'ГРЕБИТЕ ВВЕРХ', t, T.S2, T.S3 - 0.05);
    { const k = win(18.6, 19.65); if (k > 0) this.stamp('НЕ УСПЕЛИ?', k, '#e8302a', 0.3, 96, -0.1); }
    { const k = win(20.15, 21.3); if (k > 0) this.tag('ПОД ЛАВИНОЙ', k, '#ffffff', '#3a6ad8', 300); }
    { const k = win(20.25, T.S3 - 0.1); if (k > 0 && c.inCut) { const h = c.heroCut(ts); this.depth(W * 0.88, H * 0.36, k, -h.y); } }
    if (t > 20.9 && t < 23.0) { const [x0, y0] = P(c.pivot.position); const x = x0, y = y0 - 230 * s; const k = win(20.9, 23.0); for (const dx of [-1, 1]) this.arrow([[x + dx * 90 * s, y + 10 * s], [x + dx * 90 * s, y - 150 * s]], k * 1.5, '#7ed957', 18); this.text('ВВЕРХ', x, y - 210 * s, 60 * s, '#7ed957', { scale: easeOutBack(clamp(k * 2), 2) }); }
    { const k = win(21.75, 22.95); if (k > 0) { const [x, y] = P(V(c.CX + 0.4, -5.0, 0)); this.callout('ДНО', x, y, x - 120 * s, y - 220 * s, k, { size: 58, color: '#ff5a3a', textCol: '#ffffff' }); } }
    { const k = win(23.75, 24.7); if (k > 0) { const [x, y] = P(c.fSkis.getWorldPosition(V(0, 0, 0))); this.callout('ЛЫЖИ', x, y, x + 170 * s, y - 120 * s, k, { size: 46 }); } }
    { const k = win(24.55, 25.4); if (k > 0) { const [x, y] = P(c.fPack.getWorldPosition(V(0, 0, 0))); this.callout('РЮКЗАК', x, y, x - 170 * s, y - 110 * s, k, { size: 46 }); } }
    if (t > 25.1 && t < 26.2) { const k = win(25.1, 26.2); for (const o of [c.fSkis, c.fPack]) { const [x, y] = P(o.getWorldPosition(V(0, 0, 0))); this.arrow([[x, y - 40 * s], [x, y + 110 * s]], k * 1.5, '#ff5a3a', 16); } this.tag('ТЯНУТ ВНИЗ', k, '#ffffff', '#e8302a', 300); }
    // ================= STEP 3 =================
    this.step(3, 'КАРМАН ВОЗДУХА', t, T.S3, T.S4 - 0.05);
    { const k = win(28.0, 30.15); if (k > 0 && c.inCut) { const [hx, hy] = c.cutHead(ts); const [x, y] = P(V(c.CX + hx, hy, 0)); const [x2] = P(V(c.CX + hx + 0.5, hy, 0)); this.ringDashed(x, y, Math.abs(x2 - x), t, k); this.callout('КАРМАН ВОЗДУХА', x + (x2 - x) * 0.7, y - (x2 - x) * 0.7, W * 0.5, H * 0.17, k, { size: 46, color: '#7ad0ff' }); } }
    { const k = win(T.STOP, 31.25); if (k > 0) this.stamp('СТОП!', k, '#e8302a', 0.3, 110, -0.1); }
    { const k = win(30.7, 31.3); if (k > 0) this.tag('СНЕГ КАК БЕТОН', k, '#111', '#9adcff', 300); }
    if (t > T.LOST && t < T.SPIT) { const [x, y] = Hd(0.2); this.question(x - 110 * s, y - 20 * s, seg(t, T.LOST, T.LOST + 0.3), 0.8); this.question(x + 110 * s, y + 30 * s, seg(t, T.LOST + 0.15, T.LOST + 0.45), 0.7); }
    { const k = win(32.4, 33.3); if (k > 0 && c.drop.visible) { const [x, y] = P(c.drop.position); this.callout('СЛЮНА', x, y, x + 180 * s, y - 200 * s, k, { size: 46, color: '#7ad0ff' }); } }
    if (t > T.DIR && t < T.NOREF + 0.3) { const [x, y] = P(c.drop.position); const k1 = win(T.DIR, T.NOREF + 0.3), k2 = win(33.85, T.NOREF + 0.3);
      this.arrow([[x - 170 * s, y - 40 * s], [x - 170 * s, y - 330 * s]], k1 * 1.5, '#7ed957', 20); this.text('ВЕРХ', x - 170 * s, y - 390 * s, 64 * s, '#7ed957', { scale: easeOutBack(clamp(k1 * 2), 2) });
      this.arrow([[x + 150 * s, y - 120 * s], [x + 150 * s, y + 170 * s]], k2 * 1.5, '#ff5a3a', 20); this.text('НИЗ', x + 150 * s, y + 230 * s, 64 * s, '#ff5a3a', { scale: easeOutBack(clamp(k2 * 2), 2) }); }
    { const k = win(T.NOREF + 0.1, T.S4); if (k > 0) { this.tag('НЕТ ОРИЕНТИРОВ', k, '#ffffff', '#2a3a8a', 300); for (let i = 0; i < 4; i++) { const a = i * 1.6 + t * 0.8; this.question(W / 2 + Math.cos(a) * W * 0.33, H * 0.42 + Math.sin(a) * H * 0.16, seg(t, T.NOREF + 0.1 + i * 0.12, T.NOREF + 0.4 + i * 0.12) * (1 - seg(t, T.S4 - 0.2, T.S4)), 0.7); } } }
    // ================= STEP 4 =================
    this.step(4, 'ВЫЗОВИТЕ ПОМОЩЬ', t, T.S4, T.DIG - 0.05);
    if (t > 37.5 && t < T.DIG) { const k = seg(t, 37.5, 37.8) * (1 - seg(t, T.DIG - 0.25, T.DIG)); const g = this.g; g.save(); g.translate(W * 0.26, H * 0.5); g.scale(0.62, 0.62); g.translate(-W * 0.5, -H * 0.585); this.phoneUI(t, k, [37.85, 38.05, 38.25], 38.5); g.restore(); }
    if (t > 37.6 && t < T.DIG + 0.3 && c.inCut) { c.hero.group.updateMatrixWorld(true); const [x, y] = P(c.phone.getWorldPosition(V(0, 0, 0))); this.radio(x, y, t, win(37.6, T.DIG + 0.3)); }
    { const k = win(38.1, 39.0); if (k > 0 && c.resc.group.visible) { const [x, y] = this.headTop(c.resc, cam, 0.4); this.callout('СПАСАТЕЛЬ', x, y, clamp(x + 60 * s, 260 * s, W - 260 * s), y - 160 * s, k, { size: 44, color: '#ff9a3a' }); } }
    if (t > 38.85 && t < T.DIG + 0.1 && c.resc.group.visible) { const [x, y] = this.headTop(c.resc, cam, 0.5); this.exclaim(x, y, seg(t, 38.85, 39.1), 0.8); }
    // ================= FINAL =================
    if (t > T.OUT - 0.05 && t < T.OUT + 0.7) { const [x, y] = P(V(c.CX + 0.6, 0.6, -0.6)); this.burst(x, y, 150 * s, seg(t, T.OUT - 0.05, T.OUT + 0.65), '#ffffff', 'ПУФ!'); }
    this.confetti(t, seg(t, 39.9, 40.3));
    { const k = win(40.55, END + 1); if (k > 0) { this.title('ВЫ ВЫЖИЛИ', H * 0.1, k, 128, '#ffd21f'); this.title('ПОД ЛАВИНОЙ!', H * 0.1 + 124 * s, seg(t, 40.8, 41.1), 96, '#ffffff'); } }
    this.subtitles(t); this.end();
  }
}
