// Overlay for «Как работает мина»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "А"], [0.18, "ты"], [0.36, "знал"], [0.66, "как"], [0.82, "работает"], [1.26, "мина"], [1.62, "Если"], [1.88, "вы"], [2.06, "наступите"], [2.42, "на"], [2.56, "противопехотную"], [3.2, "мину"], [3.48, "нажимного"], [4.18, "типа"], [4.62, "то"], [4.72, "после"], [4.92, "нажатия"], [5.4, "ударник"], [5.8, "активирует"], [6.36, "детонатор"], [6.8, "мины"], [7.08, "и"], [7.26, "вам"], [7.4, "оторвёт"], [7.68, "ногу"], [8.1, "по"], [8.3, "щиколотку"], [8.86, "Заменить"], [9.22, "ногу"], [9.5, "на"], [9.6, "тяжёлый"], [9.96, "камень"], [10.28, "чтобы"], [10.44, "спастись"], [11.06, "это"], [11.2, "миф"], [11.52, "из"], [11.76, "фильма"], [11.96, "В"], [12.02, "реальности"], [12.6, "мина"], [12.82, "сразу"], [13.08, "же"], [13.28, "сдетонирует"], [13.84, "но"], [14.1, "простая"], [14.52, "мина"], [14.92, "это"], [15.04, "мелочи"], [15.32, "по"], [15.5, "сравнению"], [15.82, "с"], [15.96, "выпрыгивающей"], [16.6, "миной"], [16.88, "Второй"], [17.16, "мировой"], [17.46, "войны"], [18.1, "миной-лягушкой"], [18.78, "При"], [18.92, "нажатии"], [19.36, "на"], [19.52, "три"], [19.66, "усика"], [20.08, "мина"], [20.3, "активировала"], [20.8, "капсюль"], [21.26, "воспламенителя"], [21.96, "а"], [22.08, "тот"], [22.36, "в"], [22.52, "свою"], [22.6, "очередь"], [23.18, "активировал"], [23.52, "вышибной"], [24.02, "заряд"], [24.38, "поднимающий"], [24.76, "мину"], [24.98, "от"], [25.18, "одного"], [25.5, "до"], [25.66, "полутора"], [26.04, "метров"], [26.42, "И"], [26.6, "уже"], [26.8, "в"], [26.86, "воздухе"], [27.38, "активировался"], [27.94, "основной"], [28.44, "заряд"], [28.92, "который"], [29.2, "взрываясь"], [29.74, "поражал"], [30.04, "осколками"], [30.52, "цели"], [30.8, "на"], [30.96, "расстоянии"], [31.56, "в"], [31.78, "100"], [31.9, "метров"]];
const KEY = new Set(['фильма', 'полутора', 'одного', 'миной-лягушкой', 'мина', 'противопехотную', 'мину', 'нажимного', 'ударник', 'детонатор', 'ногу', 'щиколотку', 'камень', 'миф', 'фильмов', 'сдетонирует', 'выпрыгивающей', 'миной-', 'лягушкой', 'усика', 'три', 'капсюль', 'воспламенителя', 'вышибной', 'заряд', 'основной', 'осколками', '100', 'метров']);
const GROUP = new Set(); const _G0 = new Set(['А', 'ты', 'и', 'на', 'по', 'в', 'с', 'то', 'от', 'до', 'Но', 'И', 'же', 'это', 'вы', 'вам', 'При', 'из', 'три']);

export class MineHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: GROUP, end: 32.45, subY: 0.78 }); }
  tag(str, k, col = '#ffffff', bg = '#111') { // small top-left label
    if (k <= 0) return; const g = this.g, s = this.s, S = 38 * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const x = 40 * s, y = 150 * s; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x + w / 2, y); g.scale(sc, sc); g.fillStyle = bg; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  stamp(str, k) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.2, 1, easeOut(k / 0.25)) : 1; const S = 170 * s;
    g.save(); g.translate(this.W / 2, this.H * 0.34); g.rotate(-0.2); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.strokeStyle = '#e8302a'; g.lineWidth = 16 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.7, w, S * 1.4, 20 * s); g.stroke(); g.fillStyle = '#e8302a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  frog(x, y, r) {
    const g = this.g; g.save(); g.translate(x, y); g.lineWidth = r * 0.08; g.strokeStyle = '#123d12';
    g.fillStyle = '#5fc24a'; g.beginPath(); g.ellipse(0, r * 0.2, r, r * 0.7, 0, 0, 7); g.fill(); g.stroke();
    for (const sd of [-1, 1]) { g.fillStyle = '#5fc24a'; g.beginPath(); g.arc(sd * r * 0.5, -r * 0.4, r * 0.38, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(sd * r * 0.5, -r * 0.42, r * 0.24, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(sd * r * 0.5 + r * 0.04, -r * 0.4, r * 0.12, 0, 7); g.fill(); }
    g.strokeStyle = '#123d12'; g.lineWidth = r * 0.1; g.beginPath(); g.moveTo(-r * 0.5, r * 0.25); g.quadraticCurveTo(0, r * 0.6, r * 0.5, r * 0.25); g.stroke();
    g.fillStyle = '#ff8fa0'; for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * r * 0.6, r * 0.2, r * 0.12, r * 0.07, 0, 0, 7); g.fill(); } g.restore();
  }
  clapper(x, y, s) { const g = this.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#1b1b1b'; g.fillRect(-40, -10, 80, 50); g.save(); g.translate(-40, -10); g.rotate(-0.35); g.fillStyle = '#1b1b1b'; g.fillRect(0, -16, 80, 16); g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(8 + i * 20, -16); g.lineTo(18 + i * 20, -16); g.lineTo(10 + i * 20, 0); g.lineTo(0 + i * 20, 0); g.fill(); } g.restore(); g.restore(); }
  letterbox(k) { if (k <= 0) return; const g = this.g; const h = this.H * 0.11 * smooth(k); g.fillStyle = '#000'; g.fillRect(0, 0, this.W, h); g.fillRect(0, this.H - h, this.W, h); }
  measure(x, y0, y1, k, label) { // vertical dimension line
    if (k <= 0) return; const g = this.g, s = this.s; const yy = lerp(y0, y1, smooth(clamp(k * 1.5)));
    g.save(); g.lineCap = 'round'; for (const [w, c] of [[12 * s, '#111'], [6 * s, '#fff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, yy); g.moveTo(x - 24 * s, y0); g.lineTo(x + 24 * s, y0); if (k > 0.66) { g.moveTo(x - 24 * s, y1); g.lineTo(x + 24 * s, y1); } g.stroke(); } g.restore();
    if (k > 0.5) this.callout(label, x, (y0 + y1) / 2, x - 190 * s, (y0 + y1) / 2, seg(k, 0.5, 1), { dot: false, size: 52 });
  }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const P = (v) => this.proj(v, cam); const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const MA = c.MA, MS = c.MS;
    // hook
    if (t < 1.75) { this.title('КАК РАБОТАЕТ', this.H * 0.14, seg(t, 0.1, 0.5), 96, '#ffffff'); this.title('МИНА?', this.H * 0.14 + 100 * s, seg(t, 0.3, 0.7), 120, '#ffd21f'); this.tag('РЕНТГЕН-СКАН', seg(t, 0.2, 0.6), '#7fe0ff'); }
    // walk + callouts
    if (t > 2.75 && t < 4.6) { const [x, y] = P(V(MA, -0.12, 0)); this.callout('ПРОТИВОПЕХОТНАЯ МИНА', x, y, x - 120 * s, y - 330 * s, seg(t, 2.75, 3.3), { size: 40 }); }
    if (t > 3.7 && t < 4.6) { const [x, y] = P(V(MA, -0.12, 0)); this.callout('НАЖИМНОГО ТИПА', x, y, x - 120 * s, y - 240 * s, seg(t, 3.7, 4.2), { size: 40, color: '#ffffff' }); }
    if (t > c.STEP_T && t < c.STEP_T + 0.6) { const [x, y] = P(V(MA, 0.05, 0)); this.burst(x, y - 50 * s, 80 * s, seg(t, c.STEP_T, c.STEP_T + 0.6), '#ffffff', 'КЛИК'); }
    if (t > c.STEP_T + 0.1 && t < 5.2) { const [x, y] = this.headTop(c.hero, cam, 0.35); this.exclaim(x, y - 40 * s, seg(t, c.STEP_T + 0.1, 5.0), 0.9); }
    // inside the pressure mine
    if (t > 4.9 && t < 5.45) { const [x, y] = P(V(MA + 0.12, -0.03, 0)); this.callout('НАЖИМНАЯ КРЫШКА', x, y, x - 120 * s, y - 330 * s, seg(t, 4.9, 5.3), { size: 42 }); }
    if (t > 5.44 && t < 6.75) { const [x, y] = P(V(MA, -0.04, 0)); this.callout('УДАРНИК', x, y, x - 260 * s, y - 330 * s, seg(t, 5.44, 5.85), { size: 50 }); }
    if (t > 6.2 && t < 6.8) { const [x, y] = P(V(MA, -0.095, 0)); this.callout('ДЕТОНАТОР', x, y, x + 230 * s, y + 300 * s, seg(t, 6.2, 6.6), { size: 50 }); }
    // x-ray leg
    if (t > 6.8 && t < c.BOOM_A) { this.tag('РЕНТГЕН', seg(t, 6.8, 7.1), '#7fe0ff');
      if (t > 7.45) { c.hero.group.updateMatrixWorld(true); const ank = c.hero.feet[0].getWorldPosition(new THREE.Vector3()); ank.y += 0.06; const [x, y] = P(ank); const k = smooth(seg(t, 7.45, 7.75)); const g = this.g;
        g.save(); g.setLineDash([22 * s, 14 * s]); g.lineCap = 'round'; for (const [w, col] of [[16 * s, '#111'], [9 * s, '#ff3b30']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x - 170 * s * k, y); g.lineTo(x + 170 * s * k, y); g.stroke(); } g.restore();
        this.callout('ПО ЩИКОЛОТКУ', x + 170 * s * k, y, x + 40 * s, y - 330 * s, seg(t, 7.7, 8.1), { color: '#ff3b30', textCol: '#fff', size: 46 }); } }
    if (t > c.BOOM_A - 0.02 && t < c.BOOM_A + 0.5) this.burst(this.W / 2, this.H * 0.45, 300 * s, seg(t, c.BOOM_A - 0.02, c.BOOM_A + 0.5), '#ffd21f', 'БУМ!');
    // movie myth
    const film = smooth(seg(t, 8.38, 8.7)) * (1 - smooth(seg(t, 11.2, 11.5)));
    this.letterbox(film);
    if (film > 0) { this.tag('КАК В КИНО', film, '#ffd21f'); this.clapper(this.W - 110 * s, 150 * s, s * film); }
    if (t > 8.6 && t < 10.3) { const [x, y] = this.headTop(c.hero, cam, 0.4); this.sweat(x, y + 30 * s, (t - 8.6) * 0.9, 1); this.sweat(x, y + 30 * s, (t - 8.8) * 0.9, -1); }
    if (t > 9.2 && t < 10.4) { const r = new THREE.Vector3(); r.copy(c.rockPos || new THREE.Vector3(MA, 0.2, -0.1)); }
    if (t > 10.42 && t < 11.25) this.stamp('МИФ', seg(t, 10.42, 11.25));
    if (t > 11.3 && t < 12.3) this.title('РЕАЛЬНОСТЬ', this.H * 0.17, seg(t, 11.3, 11.7), 96, '#ffffff');
    if (t > c.BOOM_B - 0.02 && t < c.BOOM_B + 0.6) this.burst(this.W / 2, this.H * 0.42, 340 * s, seg(t, c.BOOM_B - 0.02, c.BOOM_B + 0.6), '#ff8a2a', 'БУМ!');
    // bouncing mine intro
    if (t > 14.1 && t < 15.0) { const [x, y] = P(V(MA, 0, 0)); }
    if (t > 15.05 && t < 15.9) this.title('ВЫПРЫГИВАЮЩАЯ', this.H * 0.15, seg(t, 15.05, 15.45), 86, '#ffffff');
    if (t > 15.9 && t < 16.92) this.title('ВТОРАЯ МИРОВАЯ', this.H * 0.15, seg(t, 15.9, 16.3), 86, '#ffffff', '1939 – 1945');
    if (t > 16.92 && t < 17.85) { const k = seg(t, 16.92, 17.3); this.title('МИНА-ЛЯГУШКА', this.H * 0.15, k, 96, '#7ed957'); if (k > 0.3) this.frog(this.W / 2, this.H * 0.15 + 170 * s, 70 * s * easeOutBack(clamp((k - 0.3) * 2), 2)); }
    if (t > 18.5 && t < 19.65) { const [x, y] = P(V(MS, 0.08, 0)); this.callout('3 УСИКА', x, y, x + 230 * s, y - 300 * s, seg(t, 18.5, 18.9), { size: 54 }); }
    if (t > 19.6 && t < 21.0) { const [x, y] = P(V(MS, -0.01, 0)); this.callout('КАПСЮЛЬ-ВОСПЛАМЕНИТЕЛЬ', x, y, x, y + 330 * s, seg(t, 19.6, 20.0), { size: 40 }); }
    if (t > 21.2 && t < 22.8) { const ch = c.sb.RO - 0.025; const y0 = -0.07, y1 = -0.4; const yy = lerp(y0, y1, c.spark); const pts = [P(V(MS + ch, y0, 0.01)), P(V(MS + ch, yy, 0.01))]; const g = this.g;
      g.save(); g.strokeStyle = '#ffb040'; g.lineWidth = 10 * s; g.shadowColor = '#ff8a20'; g.shadowBlur = 30 * s; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); g.lineTo(pts[1][0], pts[1][1]); g.stroke(); g.restore(); this.star(pts[1][0], pts[1][1], 26 * s, '#fff6a0'); }
    if (t > 22.75 && t < 23.6) { const [x, y] = P(V(MS, -0.41, 0)); this.callout('ВЫШИБНОЙ ЗАРЯД', x, y, x - 30 * s, y - 330 * s, seg(t, 22.75, 23.1), { size: 46 }); }
    if (t > 24.0 && t < 25.95) { const [x0, y0] = P(V(MS + 0.55, 0, 0)), [, y1] = P(V(MS + 0.55, c.JUMP_H, 0)); this.measure(x0, y0, y1, seg(t, 24.0, 24.7), '1–1,5 М'); }
    if (t > 26.35 && t < c.BURST) this.tag('РЕНТГЕН', seg(t, 26.35, 26.6), '#7fe0ff');
    if (t > 27.35 && t < c.BURST) { const [x, y] = P(V(MS, c.JUMP_H - 0.0, 0)); this.callout('ОСНОВНОЙ ЗАРЯД', x, y, x, y + 360 * s, seg(t, 27.35, 27.75), { size: 46 }); }
    if (t > 26.9 && t < 27.4) { const [x, y] = P(V(MS + 0.1, c.JUMP_H + 0.02, 0)); this.callout('ОСКОЛКИ', x, y, x + 150 * s, y - 300 * s, seg(t, 26.9, 27.3), { size: 46, color: '#ffffff' }); }
    if (t > c.BURST - 0.02 && t < c.BURST + 0.6) this.burst(this.W / 2, this.H * 0.4, 360 * s, seg(t, c.BURST - 0.02, c.BURST + 0.6), '#ffd21f', 'БАХ!');
    if (t > 30.4 && t < 33.6) { const [cx, cy] = P(V(MS, 0.05, 0)), [ex, ey] = P(V(MS + Math.cos(Math.PI * 1.9) * c.RING_R, 0.05, Math.sin(Math.PI * 1.9) * c.RING_R)); const k = smooth(seg(t, 30.4, 30.9));
      this.arrowDashed([[cx, cy], [lerp(cx, ex, k), lerp(cy, ey, k)]], t * 1.2, k, '#ffd21f');
      this.callout('100 М', lerp(cx, ex, 0.55), lerp(cy, ey, 0.55), lerp(cx, ex, 0.55), lerp(cy, ey, 0.55) - 200 * s, seg(t, 30.6, 31.0), { size: 64 }); }
    if (t > 29.2 && t < 30.4) this.title('ОСКОЛКИ', this.H * 0.14, seg(t, 29.2, 29.6), 100, '#ffd21f');
    if (t > 31.5) this.title('ТЕПЕРЬ ТЫ ЗНАЕШЬ!', this.H * 0.13, seg(t, 31.5, 32.0), 86, '#ffd21f', 'КАК РАБОТАЕТ МИНА');
    this.subtitles(c.tv);
    this.end();
  }
}
