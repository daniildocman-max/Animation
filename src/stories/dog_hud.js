// Overlay for «Спасение от собаки»: word-by-word subtitles, hook title, «ГАВ!», speedometer, stamps, pause/rewind,
// «ШАГ N» badges, dog-vision reticle, field-of-view cone, «ДОБЫЧА?» lock, interest meter, final titles.
// Reuses the drawing kit of TrainHUD (stamp, step, tag, check, cross, bubble, arrows, pause/rewind icons).
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { TrainHUD } from './train_hud.js';

const WORDS = [[0.0, "Если"], [0.34, "собака"], [0.64, "внезапно"], [1.06, "начинает"], [1.4, "преследовать"], [1.84, "ваш"], [2.02, "велосипед,"], [2.84, "большинство"], [3.08, "людей"], [3.34, "начинают"], [3.8, "паниковать"], [4.32, "и"], [4.46, "ускоряться."], [5.12, "Но"], [5.22, "лучше"], [5.46, "так"], [5.62, "не"], [5.84, "делать,"], [6.18, "ведь"], [6.32, "тогда"], [6.56, "вы"], [6.66, "можете"], [6.96, "упасть"], [7.46, "и"], [7.58, "быть"], [7.78, "укушенным."], [8.68, "Вместо"], [8.86, "этого"], [9.14, "лучше"], [9.48, "действовать"], [9.88, "так."], [10.4, "Шаг"], [10.52, "первый."], [10.96, "Резко"], [11.28, "сбавьте"], [11.62, "скорость"], [11.96, "и"], [12.12, "остановитесь."], [12.72, "Чаще"], [13.0, "всего"], [13.22, "у"], [13.36, "собаки"], [13.6, "срабатывает"], [14.12, "охотничий"], [14.66, "инстинкт,"], [15.16, "поэтому"], [15.4, "она"], [15.64, "и"], [15.84, "преследует"], [16.24, "быстрый"], [16.68, "объект."], [17.14, "Шаг"], [17.32, "второй."], [17.76, "Повернитесь"], [18.16, "к"], [18.26, "собаке"], [18.62, "лицом,"], [19.18, "чтобы"], [19.34, "она"], [19.52, "всегда"], [19.8, "была"], [20.0, "в"], [20.12, "поле"], [20.3, "вашего"], [20.6, "зрения,"], [21.08, "тогда"], [21.24, "она"], [21.46, "смутится."], [22.14, "Шаг"], [22.42, "третий."], [22.98, "Разверните"], [23.44, "велосипед"], [23.9, "так,"], [24.16, "чтобы"], [24.26, "он"], [24.44, "оказался"], [24.86, "между"], [25.16, "собакой"], [25.8, "и"], [26.0, "вами."], [26.36, "И"], [26.5, "подпишитесь"], [26.92, "на"], [27.06, "мой"], [27.16, "канал."], [27.4, "Если"], [27.84, "собака"], [28.16, "продолжит"], [28.56, "наступать,"], [29.26, "можете"], [29.32, "использовать"], [29.74, "велосипед,"], [30.46, "чтобы"], [30.56, "не"], [30.76, "подпустить"], [31.12, "её"], [31.32, "для"], [31.56, "укуса."], [32.2, "Но"], [32.28, "чаще"], [32.58, "всего"], [32.78, "собака"], [33.08, "потеряет"], [33.4, "к"], [33.44, "вам"], [33.6, "интерес"], [33.96, "и"], [34.18, "просто"], [34.46, "уйдёт."], [34.98, "Поздравляю,"], [35.44, "можете"], [35.68, "продолжать"], [36.12, "поездку."]];
const KEY = new Set(['собака', 'преследовать', 'велосипед,', 'паниковать', 'ускоряться.', 'упасть', 'укушенным.', 'Шаг', 'первый.', 'второй.', 'третий.', 'Резко', 'сбавьте', 'остановитесь.',
  'охотничий', 'инстинкт,', 'быстрый', 'объект.', 'Повернитесь', 'лицом,', 'зрения,', 'смутится.', 'Разверните', 'велосипед', 'между', 'подпишитесь', 'наступать,', 'подпустить', 'укуса.', 'интерес', 'уйдёт.', 'Поздравляю,', 'поездку.']);
const END = 37.0;

export class DogHUD extends TrainHUD {
  constructor(renderer, W, H) {
    super(renderer, W, H); this.KEY = KEY; this.subY = 0.79;
    this.PH = WORDS.map(([t, w], i) => ({ t, words: [w], end: i + 1 < WORDS.length ? Math.min(WORDS[i + 1][0], t + 1.4) : END }));
  }
  // round speedometer, value in km/h
  speedo(x, y, k, v, max = 40) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(8, 10, 120, 0, 7); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 12; g.beginPath(); g.arc(0, 0, 120, 0, 7); g.fill(); g.stroke();
    const a0 = Math.PI * 0.8, a1 = Math.PI * 2.2; g.lineWidth = 18; g.strokeStyle = '#7ed957'; g.beginPath(); g.arc(0, 0, 92, a0, lerp(a0, a1, 0.45)); g.stroke(); g.strokeStyle = '#ffd21f'; g.beginPath(); g.arc(0, 0, 92, lerp(a0, a1, 0.45), lerp(a0, a1, 0.7)); g.stroke(); g.strokeStyle = '#ff3a2a'; g.beginPath(); g.arc(0, 0, 92, lerp(a0, a1, 0.7), a1); g.stroke();
    g.strokeStyle = '#111'; g.lineWidth = 5; for (let i = 0; i <= 8; i++) { const a = lerp(a0, a1, i / 8); g.beginPath(); g.moveTo(Math.cos(a) * 72, Math.sin(a) * 72); g.lineTo(Math.cos(a) * 104, Math.sin(a) * 104); g.stroke(); }
    const a = lerp(a0, a1, clamp(v / max)); g.strokeStyle = '#e8302a'; g.lineCap = 'round'; g.lineWidth = 11; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 86, Math.sin(a) * 86); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, 16, 0, 7); g.fill();
    g.fillStyle = '#111'; g.font = '800 34px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('КМ/Ч', 0, 62); g.restore();
    this.text(String(Math.round(v)), x, y + 160 * sc / s * s, 76 * s, v > 28 ? '#ff5a4a' : '#ffffff', { scale: easeOutBack(clamp(k * 3), 2) }); }
  // hunting reticle
  reticle(x, y, r, k, t, lock = 0) { if (k <= 0) return; const g = this.g, s = this.s; const rr = r * lerp(1.8, 1, smooth(clamp(k * 2))) * (1 - 0.15 * lock * (0.5 + 0.5 * Math.sin(t * 18))); g.save(); g.translate(x, y); g.rotate((1 - lock) * t * 1.5); g.globalAlpha = clamp(k * 3);
    for (const [w, c] of [[14 * s, '#111'], [7 * s, lock > 0.5 ? '#ff3a2a' : '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.35; g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); g.arc(0, 0, rr, a, a + Math.PI / 2 - 0.7); } g.stroke(); g.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.moveTo(Math.cos(a) * rr * 0.6, Math.sin(a) * rr * 0.6); g.lineTo(Math.cos(a) * rr * 1.25, Math.sin(a) * rr * 1.25); } g.stroke(); }
    g.fillStyle = lock > 0.5 ? '#ff3a2a' : '#fff'; g.beginPath(); g.arc(0, 0, 7 * s, 0, 7); g.fill(); g.restore(); }
  // translucent view cone from the eyes to a target point
  cone(e, a, b, k, t) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = 0.33 * k; const gr = g.createLinearGradient(e[0], e[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gr.addColorStop(0, 'rgba(255,230,80,1)'); gr.addColorStop(1, 'rgba(255,210,31,0.35)'); g.fillStyle = gr;
    g.beginPath(); g.moveTo(e[0], e[1]); g.lineTo(lerp(e[0], a[0], k), lerp(e[1], a[1], k)); g.lineTo(lerp(e[0], b[0], k), lerp(e[1], b[1], k)); g.closePath(); g.fill(); g.globalAlpha = k; g.setLineDash([22 * s, 14 * s]); g.lineDashOffset = -t * 50 * s; g.strokeStyle = '#ffd21f'; g.lineWidth = 6 * s;
    g.beginPath(); g.moveTo(e[0], e[1]); g.lineTo(lerp(e[0], a[0], k), lerp(e[1], a[1], k)); g.moveTo(e[0], e[1]); g.lineTo(lerp(e[0], b[0], k), lerp(e[1], b[1], k)); g.stroke(); g.restore(); }
  // horizontal meter with a label
  meter(label, x, y, k, v, col) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const w = 340 * s, h = 46 * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 5 * s, -h / 2 + 7 * s, w, h, h / 2); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h / 2); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -h / 2 + 6 * s, Math.max(h - 12 * s, (w - 12 * s) * clamp(v)), h - 12 * s, (h - 12 * s) / 2); g.fill(); g.restore();
    this.text(label, x, y - 62 * s * sc, 46 * s, '#ffffff', { scale: sc }); }
  zzz(x, y, t, k) { if (k <= 0) return; for (let i = 0; i < 3; i++) { const u = (t * 0.6 + i / 3) % 1; this.text('Z', x + u * 70 * this.s + i * 10 * this.s, y - u * 120 * this.s, (34 + i * 10) * this.s, '#ffffff', { alpha: k * Math.sin(u * Math.PI), rot: -0.2 }); } }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const W = this.W, H = this.H;
    const Hd = (up = 0.3) => this.headTop(c.hero, cam, up);
    const DH = (x = 0, y = 0.1, z = 0.12) => { c.dog.group.updateMatrixWorld(true); return P(c.dog.head.localToWorld(V(x, y, z))); };
    const BW = (x, y, z) => { c.bike.updateMatrixWorld(true); return P(c.bike.localToWorld(V(x, y, z))); };
    const ts = c.ts;
    // ================= HOOK =================
    if (t < 2.75) { this.title('СОБАКА', H * 0.085, seg(t, 0.12, 0.4) * (1 - seg(t, 2.6, 2.75)), 132, '#ffffff'); this.title('ГОНИТСЯ?!', H * 0.085 + 132 * s, seg(t, 0.3, 0.6) * (1 - seg(t, 2.6, 2.75)), 118, '#ffd21f'); }
    for (const [t0, dx] of [[0.05, -1], [0.55, 1], [1.55, -1]]) if (t > t0 && t < t0 + 0.7) { const [x, y] = DH(0, -0.02, 0.25); this.burst(clamp(x + dx * 150 * s, 200 * s, W - 200 * s), clamp(y - 150 * s, 420 * s, H * 0.7), 120 * s, seg(t, t0, t0 + 0.7), '#ffffff', 'ГАВ!'); }
    if (t > 1.3 && t < 2.8) { const [x, y] = BW(-0.2, 0.6, 0); this.speedLines(x, y, t, seg(t, 1.3, 1.6) * 0.8); }
    if (t > 2.84 && t < 4.5) { const [x, y] = Hd(0.1); this.sweat(x + 60 * s, y + 70 * s, (t * 1.6) % 1, 1); this.sweat(x - 60 * s, y + 70 * s, (t * 1.6 + 0.5) % 1, -1); if (t > 3.8) this.bubble('А-А-А!', clamp(x + 40 * s, 230 * s, W - 230 * s), clamp(y - 110 * s, 360 * s, H), seg(t, 3.8, 4.0) * (1 - seg(t, 4.35, 4.45)), -1); }
    if (t > 4.46 && t < 6.7 && c.hook) { const k = seg(t, 4.5, 4.75) * (1 - seg(t, 6.5, 6.7)); this.speedo(W * 0.76, H * 0.205, k, c.speed * 3.6); const [x, y] = BW(-0.2, 0.6, 0); this.speedLines(x, y, t, k * 0.9); this.tag('БЫСТРЕЕ!', seg(t, 4.55, 4.8) * (1 - seg(t, 5.05, 5.12)), '#111', '#ffd21f', 300); }
    if (t > 5.12 && t < 6.25) this.stamp('НЕ ДЕЛАЙТЕ ТАК!', seg(t, 5.15, 6.0) * (1 - seg(t, 6.1, 6.25)), '#e8302a', 0.33, 92);
    if (t > 6.25 && t < 6.8) { const [x, y] = P(V(c.X_ROCK, 0.2, 0.6)); this.callout('КАМЕНЬ', x, y, x + 60 * s, y - 300 * s, seg(t, 6.27, 6.5) * (1 - seg(t, 6.7, 6.8)), { size: 56, color: '#ff5a3a', textCol: '#fff' }); }
    if (t > 6.7 && t < 7.3) { const [x, y] = P(V(c.X_ROCK, 0.5, 0.6)); this.burst(x, y - 60 * s, 150 * s, seg(t, 6.7, 7.3), '#ffd21f', 'БАМ!'); }
    if (t > 7.16 && t < 7.7) { const [x, y] = P(V(c.LAND.x + 1.0, 0.2, 0.6)); this.burst(x + 80 * s, y - 80 * s, 130 * s, seg(t, 7.16, 7.7), '#ffffff', 'ШМЯК!'); }
    if (t > 7.0 && t < 7.7) { const [x, y] = P(V(c.LAND.x + 1.5, 0.45, 0.6)); this.dizzy(x, y - 30 * s, t, seg(t, 7.2, 7.4)); }
    if (t > 7.72 && t < 8.7) { const [x, y] = P(V(c.LAND.x + 0.75, 0.35, 0.6)); this.burst(x + 170 * s, y - 230 * s, 140 * s, seg(t, 7.72, 8.6), '#ff5a3a', 'КУСЬ!'); }
    if (t > 8.25 && t < 8.72) { this.pauseIcon(t, seg(t, 8.25, 8.35)); this.stamp('УКУШЕН!', seg(t, 8.27, 8.72), '#e8302a', 0.3, 112); const [x, y] = P(V(c.LAND.x + 0.75, 0.35, 0.6)); this.cross(x, y - 40 * s, seg(t, 8.3, 8.5), 80); }
    if (t > 8.72 && t < 10.2) this.rewind(t, smooth(seg(t, 8.72, 8.8)) * (1 - seg(t, 10.1, 10.2)));
    if (t > 8.75 && t < 10.2) this.title('КАК НАДО:', H * 0.22, seg(t, 9.45, 9.7) * (1 - seg(t, 10.05, 10.2)), 104, '#7ed957');
    // ================= STEP 1: stop =================
    this.step(1, 'ОСТАНОВИТЕСЬ', t, 10.4, 17.05);
    if (t > 10.9 && t < 12.75) { const k = seg(t, 10.95, 11.2) * (1 - seg(t, 12.55, 12.75)); this.speedo(W * 0.76, H * 0.205, k, c.speed * 3.6); }
    if (t > 11.0 && t < 12.3) { const [x, y] = BW(BIKE_REAR, 0.05, 0); this.text('СКРИИИ!', x - 60 * s, y + 70 * s, 56 * s, '#ffffff', { scale: 0.9 + 0.1 * Math.sin(t * 30), rot: -0.06, alpha: seg(t, 11.0, 11.15) * (1 - seg(t, 12.1, 12.3)) }); }
    if (t > 12.12 && t < 12.75) { const [x, y] = Hd(0.2); this.check(x, y - 40 * s, seg(t, 12.15, 12.4), 44); this.tag('СТОП', seg(t, 12.15, 12.35) * (1 - seg(t, 12.6, 12.72)), '#fff', '#e8302a', 430); }
    if (t > 12.9 && t < 13.6) { const [x, y] = DH(0, 0.3, 0); this.question(x + 30 * s, y - 40 * s, seg(t, 12.95, 13.4), 0.9); }
    if (t > 13.75 && t < 15.15) { const [x, y] = BW(-0.1, 0.55, 0); const lock = smooth(seg(t, 14.4, 14.6)); const tx = lerp(x, BW(-0.45, 0.4, 0)[0], smooth(seg(t, 13.8, 14.6))), ty = lerp(y, BW(-0.45, 0.4, 0)[1], smooth(seg(t, 13.8, 14.6)));
      this.reticle(tx, ty, 120 * s, seg(t, 13.8, 14.1) * (1 - seg(t, 15.0, 15.15)), t, lock);
      this.title('ОХОТНИЧИЙ', H * 0.1, seg(t, 14.12, 14.35) * (1 - seg(t, 15.0, 15.15)), 104, '#ffffff'); this.title('ИНСТИНКТ', H * 0.1 + 108 * s, seg(t, 14.6, 14.85) * (1 - seg(t, 15.0, 15.15)), 116, '#ff5a3a');
      if (lock > 0.5) this.text('ДОБЫЧА?', tx, ty + 170 * s, 54 * s, '#ff5a3a', { scale: easeOutBack(seg(t, 14.45, 14.7), 2) }); }
    if (t > 15.5 && t < 17.1 && c.ball.visible) { const [x, y] = P(c.ball.position.clone().add(V(0, 0.15, 0))); if (t > 16.2) this.callout('БЫСТРЫЙ ОБЪЕКТ', x, y, x + 120 * s, y - 330 * s, seg(t, 16.22, 16.5) * (1 - seg(t, 16.95, 17.1)), { size: 50 });
      if (t < 16.55) this.text('ВЖУХ!', x - 30 * s, y - 80 * s, 52 * s, '#ffffff', { rot: -0.1, alpha: seg(t, 15.6, 15.75) * (1 - seg(t, 16.35, 16.55)) });
      if (t > 16.75) { const [dx, dy] = DH(0, 0.3, 0); this.question(dx, dy - 40 * s, seg(t, 16.75, 17.05), 0.85); } }
    // ================= STEP 2: face the dog =================
    this.step(2, 'ЛИЦОМ К СОБАКЕ', t, 17.14, 22.05);
    if (t > 18.3 && t < 18.95) { const [x, y] = Hd(0.2); this.exclaim(x, y, seg(t, 18.35, 18.6), 0.7); }
    if (t > 19.25 && t < 21.1) { c.hero.group.updateMatrixWorld(true); const e = P(c.hero.head.localToWorld(V(0, 0.33, 0.3))); c.dog.group.updateMatrixWorld(true); const d1 = P(c.dog.group.localToWorld(V(0.75, 0.1, 0.4))), d2 = P(c.dog.group.localToWorld(V(-0.75, 0.1, 0.4)));
      const a = [d1[0], d1[1] - 120 * s], b = [d2[0], d2[1] + 140 * s]; const k = smooth(seg(t, 19.3, 19.8)) * (1 - seg(t, 20.95, 21.1)); this.cone(e, a, b, k, t);
      if (t > 20.12) { const [x, y] = DH(0, 0.25, 0); this.callout('ПОЛЕ ЗРЕНИЯ', x, y, x + 60 * s, y - 300 * s, seg(t, 20.12, 20.4) * (1 - seg(t, 20.95, 21.1)), { size: 50 }); } }
    if (t > 21.4 && t < 22.1) { const [x, y] = DH(0, 0.25, 0); this.callout('СМУТИЛАСЬ', x, y, x - 250 * s, y - 190 * s, seg(t, 21.46, 21.7), { size: 56, color: '#ff9ac8' }); this.sweat(x + 30 * s, y + 20 * s, (t * 1.4) % 1, 1); }
    // ================= STEP 3: bike as a shield =================
    this.step(3, 'ВЕЛОСИПЕД — ЩИТ', t, 22.14, 26.3);
    if (t > 23.3 && t < 24.75) { const k = seg(t, 23.35, 24.5) * (1 - seg(t, 24.6, 24.75)); const pts = []; for (let i = 0; i <= 14; i++) { const a = lerp(0.1, Math.PI / 2 - 0.1, i / 14); pts.push(P(V(-0.35 - Math.sin(a) * 0.9, 0.08, 1.0 - Math.cos(a) * 0.0 + Math.cos(a) * 0.9 - 0.9 + 0.6))); } this.arrow(pts.map((q) => [q[0], q[1]]), k, '#ffd21f', 16); }
    if (t > 24.86 && t < 26.3) { const out = 1 - seg(t, 26.15, 26.3); const [dx, dy] = DH(0, 0.3, 0); this.tag2('СОБАКА', dx, dy - 50 * s, seg(t, 24.9, 25.1) * out, '#ff5a3a');
      const [bx, by] = BW(0, 1.25, 0); this.tag2('ВЕЛОСИПЕД', bx, by - 30 * s, seg(t, 25.1, 25.3) * out, '#ffd21f'); const [hx, hy] = Hd(0.2); this.tag2('ВЫ', hx, hy - 40 * s, seg(t, 25.8, 26.0) * out, '#7ed957'); }
    // advance / push / snap
    if (t > 27.4 && t < 32.1) this.step(3, 'НЕ ПОДПУСКАЙТЕ', t, 27.4, 32.1);
    if (t > 27.9 && t < 29.0) { const [x, y] = DH(0, 0.2, 0.2); this.text('Р-Р-Р!', x - 20 * s, y - 90 * s, 58 * s, '#ff5a3a', { scale: 0.95 + 0.05 * Math.sin(t * 40), rot: 0.06, alpha: seg(t, 27.9, 28.05) * (1 - seg(t, 28.85, 29.0)) });
      const a = DH(0, 0, 0.3), b = P(V(-0.8, 0.5, 1.1)); this.arrow([[a[0], a[1] + 60 * s], [lerp(a[0], b[0], 0.8), a[1] + 60 * s]], seg(t, 28.15, 28.6) * (1 - seg(t, 28.85, 29.0)), '#ff5a3a', 14); }
    if (t > 29.6 && t < 30.4) { const a = P(V(0.1, 0.9, 1.15)), b = P(V(-1.0, 0.9, 1.15)); this.arrow([[a[0], a[1]], [b[0], b[1]]], seg(t, 29.6, 29.9) * (1 - seg(t, 30.25, 30.4)), '#7ed957', 16); const [x, y] = DH(0, 0.0, 0.25); this.burst(x - 30 * s, y - 60 * s, 110 * s, seg(t, 29.78, 30.4), '#ffffff', 'БОНК!'); }
    if (t > 31.4 && t < 32.15) { const [x, y] = DH(0, -0.05, 0.25); this.burst(x, y - 60 * s, 110 * s, seg(t, 31.45, 32.15), '#ffffff', 'КЛАЦ!'); this.cross(x + 10 * s, y + 10 * s, seg(t, 31.6, 31.8), 50); this.tag('УКУСА НЕТ', seg(t, 31.62, 31.85) * (1 - seg(t, 32.0, 32.15)), '#111', '#7ed957', 430); }
    // bored, leaves
    if (t > 32.5 && t < 33.15) { const [x, y] = DH(0, 0.25, 0); this.bubble('ЗЕВ...', clamp(x + 30 * s, 200 * s, W - 200 * s), y - 120 * s, seg(t, 32.5, 32.7) * (1 - seg(t, 33.0, 33.15)), -1); }
    if (t > 33.0 && t < 34.95) { const v = 1 - smooth(seg(t, 33.2, 34.0)); this.meter('ИНТЕРЕС', W * 0.5, H * 0.2, seg(t, 33.0, 33.25) * (1 - seg(t, 34.8, 34.95)), v, v > 0.5 ? '#ff5a3a' : v > 0.2 ? '#ffd21f' : '#7ed957'); if (t > 34.2) this.text('0%', W * 0.5, H * 0.2 + 80 * s, 64 * s, '#7ed957', { scale: easeOutBack(seg(t, 34.2, 34.4), 2) }); }
    if (t > 34.4 && t < 34.95) { const [x, y] = DH(0, 0.3, 0); this.tag('УШЛА!', seg(t, 34.46, 34.65) * (1 - seg(t, 34.85, 34.95)), '#111', '#7ed957', 430); }
    if (t > 35.9) { const [x, y] = DH(0, 0.3, 0); this.zzz(x + 20 * s, y - 30 * s, t, seg(t, 36.0, 36.4)); }
    // final
    if (t > 34.98) { this.title('ПОЗДРАВЛЯЮ!', H * 0.11, seg(t, 34.98, 35.25), 120, '#ffd21f'); if (t > 35.68) this.title('МОЖНО ЕХАТЬ ДАЛЬШЕ', H * 0.11 + 118 * s, seg(t, 35.68, 35.95), 62, '#ffffff'); }
    if (t > 36.9) this.text('ПЕРЕШЛИ ВЕЛОСИПЕДИСТУ', W / 2, H * 0.27, 48 * s, '#ffffff', { scale: easeOutBack(seg(t, 36.9, 37.2), 2) });
    this.subtitles(t);
    this.end();
  }
  tag2(str, x, y, k, col) { if (k <= 0) return; const g = this.g, s = this.s, S = 46 * s; const sc = easeOutBack(clamp(k * 2.5), 2.2); g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.9; x = clamp(x, w / 2 + 20 * s, this.W - w / 2 - 20 * s); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 4 * s, -S * 0.72 + 6 * s, w, S * 1.44, S * 0.4); g.fill(); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.72, w, S * 1.44, S * 0.4); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-14 * s, S * 0.72); g.lineTo(0, S * 0.72 + 20 * s); g.lineTo(14 * s, S * 0.72); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore(); }
  heartPop(x, y, t, k) { if (k <= 0) return; const sc = easeOutBack(clamp(k * 2), 2.2); this.heart(x, y, 90 * this.s * sc * (1 + 0.06 * Math.sin(t * 14)), k, '#ff3a5a'); }
}
const BIKE_REAR = -0.52;
