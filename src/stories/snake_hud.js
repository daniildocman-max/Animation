// Overlay for «Укус Змеи»: word-by-word subtitles, hook title «ЗМЕЯ УКУСИЛА?!», «ШШШ!», «КУСЬ!», panic stamp, «КАК В КИНО» film
// (clapperboard + perforations), «В РЕАЛЬНОСТИ» crosses, pause / rewind, «ШАГ N» badges, pulse meter + breathing, item labels with
// checks, swelling ring, phone «112», «ГДЕ / КОГДА» cards, snake description callouts, siren, final titles.
// Reuses the drawing kit of DogHUD / TrainHUD (stamp, step, tag, tag2, check, cross, bubble, meter, phoneUI, pause/rewind icons).
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { DogHUD } from './dog_hud.js';

const WORDS = [[0.0, "Если"], [0.38, "вас"], [0.6, "укусила"], [1.06, "ядовитая"], [1.62, "змея,"], [2.32, "ни"], [2.38, "в"], [2.56, "коем"], [2.82, "случае"], [3.2, "не"], [3.4, "паникуйте."], [4.18, "Многие"], [4.5, "после"], [4.76, "укуса"], [5.18, "сразу"], [5.52, "же"], [5.72, "пытаются"], [6.08, "наложить"], [6.5, "жгут"], [6.86, "или"], [7.1, "отсосать"], [7.62, "яд"], [7.84, "из"], [8.0, "раны."], [8.38, "Но"], [8.58, "так"], [8.86, "делают"], [9.2, "только"], [9.48, "в"], [9.78, "фильмах."], [10.12, "В"], [10.14, "реальности"], [10.7, "подобные"], [11.14, "действия"], [11.54, "могут"], [11.76, "лишь"], [12.08, "усугубить"], [12.64, "повреждение"], [13.22, "тканей."], [13.66, "И"], [13.86, "вот"], [14.12, "как"], [14.42, "правильно"], [14.82, "поступить."], [15.5, "Шаг"], [15.6, "первый."], [16.04, "Постарайтесь"], [16.56, "успокоиться"], [17.3, "и"], [17.48, "как"], [17.68, "можно"], [18.06, "меньше"], [18.4, "двигаться."], [19.02, "По"], [19.16, "возможности"], [19.8, "зафиксируйте"], [20.58, "укушенную"], [21.08, "конечность,"], [21.7, "чтобы"], [21.84, "ограничить"], [22.4, "её"], [22.56, "движение."], [23.16, "Шаг"], [23.38, "второй."], [23.86, "Снимите"], [24.32, "кольца,"], [24.82, "браслеты"], [25.34, "и"], [25.5, "часы"], [25.86, "с"], [25.98, "укушенной"], [26.4, "конечности,"], [27.12, "поскольку"], [27.48, "из-за"], [27.78, "отёка"], [28.16, "они"], [28.42, "могут"], [28.68, "начать"], [29.04, "сдавливать"], [29.56, "ткани."], [29.96, "Шаг"], [30.28, "третий."], [30.8, "Немедленно"], [31.34, "вызовите"], [31.8, "скорую"], [32.16, "помощь"], [32.56, "и"], [32.72, "сообщите"], [33.18, "медикам,"], [33.88, "где"], [33.98, "и"], [34.12, "когда"], [34.54, "произошёл"], [35.04, "укус."], [35.5, "А"], [35.62, "также"], [35.82, "можете"], [36.14, "описать,"], [36.82, "как"], [36.96, "выглядела"], [37.42, "змея."], [37.92, "Осталось"], [38.34, "лишь"], [38.54, "дождаться"], [38.94, "бригаду"], [39.42, "скорой"], [39.68, "помощи."], [40.28, "И"], [40.46, "поздравляю!"], [41.16, "Вы"], [41.34, "спаслись"], [41.86, "от"], [42.04, "укуса"], [42.38, "ядовитой"], [42.86, "змеи!"]];
const KEY = new Set(['укусила', 'ядовитая', 'змея,', 'паникуйте.', 'жгут', 'отсосать', 'яд', 'фильмах.', 'реальности', 'усугубить', 'повреждение', 'тканей.', 'правильно',
  'Шаг', 'первый.', 'второй.', 'третий.', 'успокоиться', 'меньше', 'двигаться.', 'зафиксируйте', 'конечность,', 'кольца,', 'браслеты', 'часы', 'отёка', 'сдавливать',
  'Немедленно', 'скорую', 'помощь', 'где', 'когда', 'выглядела', 'змея.', 'бригаду', 'поздравляю!', 'спаслись']);
const END = 43.6;

export class SnakeHUD extends DogHUD {
  constructor(renderer, W, H) {
    super(renderer, W, H); this.KEY = KEY; this.subY = 0.79;
    this.PH = WORDS.map(([t, w], i) => ({ t, words: [w], end: i + 1 < WORDS.length ? Math.min(WORDS[i + 1][0], t + 1.4) : END }));
  }
  // film look: perforated strips + clapperboard
  film(t, k) { if (k <= 0) return; const g = this.g, s = this.s, W = this.W, H = this.H; g.save(); g.globalAlpha = k;
    const sw = 58 * s; g.fillStyle = '#16120c'; g.fillRect(0, 0, sw, H); g.fillRect(W - sw, 0, sw, H); g.fillStyle = '#e8dcc0'; const off = (t * 420 * s) % (90 * s);
    for (let y = -90 * s + off; y < H; y += 90 * s) { for (const x of [14 * s, W - sw + 14 * s]) { g.beginPath(); g.roundRect(x, y, 30 * s, 50 * s, 8 * s); g.fill(); } } g.restore(); }
  clapper(x, y, k, close) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(-0.06);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-172, -48, 360, 230); g.fillStyle = '#1a1a1a'; g.strokeStyle = '#f4efe2'; g.lineWidth = 6; g.fillRect(-180, -60, 360, 220); g.strokeRect(-180, -60, 360, 220);
    g.fillStyle = '#f4efe2'; g.font = '800 46px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('КАК В КИНО', 0, 30); g.font = '800 30px Mont'; g.fillText('ДУБЛЬ 1', -90, 110); g.fillText('СЦЕНА 13', 90, 110);
    g.save(); g.translate(-180, -60); g.rotate(-0.45 * (1 - close)); const bar = (yy) => { g.fillStyle = '#1a1a1a'; g.fillRect(0, yy - 46, 360, 46); g.save(); g.beginPath(); g.rect(0, yy - 46, 360, 46); g.clip(); g.fillStyle = '#f4efe2'; for (let i = -1; i < 9; i++) { g.beginPath(); g.moveTo(i * 50, yy); g.lineTo(i * 50 + 26, yy); g.lineTo(i * 50 + 52, yy - 46); g.lineTo(i * 50 + 26, yy - 46); g.closePath(); g.fill(); } g.restore(); g.strokeRect(0, yy - 46, 360, 46); };
    bar(-4); g.restore(); g.restore(); }
  // info card with an icon: 'pin' | 'clock'
  card(icon, line1, line2, x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2); const w = 520 * s, h = 150 * s; x = clamp(x, w / 2 + 24 * s, this.W - w / 2 - 24 * s); g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 8 * s, -h / 2 + 10 * s, w, h, 30 * s); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 30 * s); g.fill(); g.stroke();
    const ix = -w / 2 + 80 * s; g.save(); g.translate(ix, 0);
    if (icon === 'pin') { g.fillStyle = '#e8302a'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.arc(0, -14 * s, 38 * s, Math.PI * 0.85, Math.PI * 0.15); g.lineTo(0, 50 * s); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -14 * s, 15 * s, 0, 7); g.fill(); }
    else { g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.beginPath(); g.arc(0, 0, 46 * s, 0, 7); g.fill(); g.stroke(); g.lineCap = 'round'; g.lineWidth = 8 * s; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -30 * s); g.moveTo(0, 0); const a = t * 3; g.lineTo(Math.cos(a) * 24 * s, Math.sin(a) * 24 * s); g.stroke(); }
    g.restore(); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#e8302a'; g.font = `800 ${40 * s}px Mont`; g.fillText(line1, ix + 70 * s, -28 * s); g.fillStyle = '#111'; g.font = `800 ${44 * s}px Mont`; g.fillText(line2, ix + 70 * s, 26 * s); g.restore(); }
  // red ring that squeezes (swelling)
  squeeze(x, y, r, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const rr = r * (1 - 0.12 * (0.5 + 0.5 * Math.sin(t * 10))); g.save(); g.globalAlpha = clamp(k * 2); g.setLineDash([18 * s, 12 * s]); g.lineDashOffset = -t * 60 * s; g.strokeStyle = '#ff3a2a'; g.lineWidth = 10 * s; g.beginPath(); g.ellipse(x, y, rr, rr * 0.55, 0, 0, 7); g.stroke(); g.setLineDash([]);
    for (const a of [0, Math.PI]) { const ax = x + Math.cos(a) * (rr + 80 * s), ay = y; this.arrow([[ax, ay], [x + Math.cos(a) * (rr + 18 * s), ay]], 1, '#ff3a2a', 12); } g.restore(); }
  breath(x, y, k, t, t0) { if (k <= 0) return; const ph = Math.sin((t - t0) * Math.PI * 2 / 1.6); const g = this.g, s = this.s; const r = (70 + 22 * ph) * s; g.save(); g.globalAlpha = 0.85 * k; g.fillStyle = 'rgba(126,217,87,0.35)'; g.strokeStyle = '#7ed957'; g.lineWidth = 8 * s; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); g.restore();
    this.text(ph > 0 ? 'ВДОХ' : 'ВЫДОХ', x, y + 4 * s, 40 * s, '#ffffff', { alpha: k }); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const W = this.W, H = this.H;
    const Hd = (up = 0.3) => this.headTop(c.hero, cam, up);
    const SH = (x = 0.17, y = 0.03, z = 0) => { c.snake.head.updateMatrixWorld(true); return P(c.snake.head.localToWorld(V(x, y, z))); };
    const LH = (y = -0.05) => { c.hero.group.updateMatrixWorld(true); return P(c.hero.hands[1].localToWorld(V(0, y, 0))); };
    const w = c.w;
    // ================= HOOK =================
    if (t < 2.3) { const out = 1 - seg(t, 2.15, 2.3); this.title('ЗМЕЯ', H * 0.085, seg(t, 0.05, 0.3) * out, 132, '#ffffff'); this.title('УКУСИЛА?!', H * 0.085 + 132 * s, seg(t, 0.6, 0.85) * out, 120, '#ff5a3a'); }
    if (t < 0.55) { const [x, y] = SH(0.2, 0.05, 0); this.text('ШШШ!', clamp(x - 200 * s, 180 * s, W - 180 * s), clamp(y - 230 * s, 380 * s, H * 0.7), 74 * s, '#9cff3a', { scale: 0.95 + 0.05 * Math.sin(t * 40), rot: -0.1, alpha: seg(t, 0.02, 0.12) * (1 - seg(t, 0.45, 0.55)) }); }
    if (t > 0.62 && t < 1.35) { const [x, y] = P(c.BITE); this.burst(clamp(x - 40 * s, 220 * s, W - 220 * s), clamp(y - 200 * s, 420 * s, H * 0.7), 150 * s, seg(t, 0.62, 1.35), '#ff5a3a', 'КУСЬ!'); }
    if (t > 1.06 && t < 2.3) { const [x, y] = SH(0.1, 0.06, 0); this.callout('ЯДОВИТАЯ!', x, y, x + 40 * s, y - 330 * s, seg(t, 1.06, 1.3) * (1 - seg(t, 2.15, 2.3)), { size: 56, color: '#9cff3a', textCol: '#111' }); }
    if (t > 1.0 && t < 2.3) { const [x, y] = LH(); for (let i = 0; i < 3; i++) { const u = (t * 1.3 + i / 3) % 1; this.text('●', x + (i - 1) * 26 * s, y + u * 40 * s, 26 * s, '#9cff3a', { alpha: Math.sin(u * Math.PI) * 0.9, shadow: false }); } }
    if (t > 2.32 && t < 4.15) { const [x, y] = Hd(0.1); this.sweat(x + 60 * s, y + 70 * s, (t * 1.6) % 1, 1); this.sweat(x - 60 * s, y + 70 * s, (t * 1.6 + 0.5) % 1, -1); this.bubble('А-А-А!', clamp(x + 40 * s, 230 * s, W - 230 * s), clamp(y - 110 * s, 360 * s, H), seg(t, 2.4, 2.6) * (1 - seg(t, 3.1, 3.2)), -1); }
    if (t > 3.2 && t < 4.18) this.stamp('НЕ ПАНИКУЙТЕ!', seg(t, 3.22, 4.0) * (1 - seg(t, 4.05, 4.18)), '#e8302a', 0.3, 96);
    if (t > 4.18 && t < 6.05) { const k = seg(t, 4.2, 4.45) * (1 - seg(t, 5.9, 6.05)); this.title('МНОГИЕ', H * 0.085, k, 104, '#ffffff'); this.title('ДЕЛАЮТ ТАК:', H * 0.085 + 106 * s, seg(t, 4.5, 4.75) * (1 - seg(t, 5.9, 6.05)), 96, '#ffd21f'); }
    if (t > 6.5 && t < 6.95) { c.hero.group.updateMatrixWorld(true); const [x, y] = P(c.hero.arms[1].localToWorld(V(0.1, -0.15, 0.05))); this.callout('ЖГУТ', x, y, x + 90 * s, y - 260 * s, seg(t, 6.5, 6.7) * (1 - seg(t, 6.85, 6.95)), { size: 60, color: '#ff5a3a', textCol: '#fff' }); }
    if (t > 7.1 && t < 7.95) { const [x, y] = Hd(0.1); this.tag('ОТСОС ЯДА', seg(t, 7.1, 7.3) * (1 - seg(t, 7.85, 7.95)), '#111', '#ffd21f', 300); this.text('ЧМОК!', clamp(x + 170 * s, 160 * s, W - 160 * s), y + 60 * s, 56 * s, '#ffffff', { rot: 0.1, alpha: (Math.sin(t * 16) > 0 ? 1 : 0.6) * seg(t, 7.15, 7.25) * (1 - seg(t, 7.85, 7.95)) }); }
    if (t > 7.95 && t < 8.45) { const [x, y] = Hd(-0.2); this.burst(clamp(x, 200 * s, W - 200 * s), y + 90 * s, 120 * s, seg(t, 7.95, 8.45), '#9cff3a', 'ТЬФУ!'); }
    // film
    if (c.hook && w > 8.38 && w < 10.1) { const k = seg(w, 8.38, 8.5) * (1 - seg(w, 9.98, 10.1)); this.film(t, k); this.clapper(W / 2, H * 0.1, k, smooth(seg(w, 8.62, 8.72))); if (w > 9.2) this.title('ТОЛЬКО В ФИЛЬМАХ', H * 0.29, seg(w, 9.2, 9.45) * (1 - seg(w, 9.95, 10.08)), 64, '#f4e2b0'); }
    // reality
    if (t > 10.12 && t < 13.62) { const out = 1 - seg(t, 13.5, 13.62); this.title('В РЕАЛЬНОСТИ:', H * 0.085, seg(t, 10.14, 10.4) * out, 96, '#ff5a3a');
      const tg = (str, y, t0) => { const k = seg(t, t0, t0 + 0.2) * out; if (k <= 0) return; this.tag(str, k, '#111', '#ffffff', y); this.cross(W * 0.075 + 360 * s, y * s, seg(t, t0 + 0.2, t0 + 0.4), 40); };
      tg('ЖГУТ', 1180, 11.14); tg('ОТСОС', 1300, 11.54);
      if (t > 12.08) this.stamp('ВРЕДНО!', seg(t, 12.08, 12.6) * out, '#e8302a', 0.36, 100);
      if (t > 12.64) { const [x, y] = P(c.foreLW(-0.15, 0.05)); this.callout('ПОВРЕЖДЕНИЕ ТКАНЕЙ', x, y, this.W * 0.64, 1405 * s, seg(t, 12.64, 12.9) * out, { size: 46, color: '#ff5a3a', textCol: '#fff' }); } }
    if (t > 13.62 && t < 13.9) { this.pauseIcon(t, seg(t, 13.62, 13.7)); this.stamp('НЕ ДЕЛАЙТЕ ТАК!', seg(t, 13.64, 13.9), '#e8302a', 0.3, 92); }
    if (t > 13.9 && t < 15.3) this.rewind(t, smooth(seg(t, 13.9, 13.98)) * (1 - seg(t, 15.2, 15.3)));
    if (t > 14.3 && t < 15.3) this.title('КАК НАДО:', H * 0.22, seg(t, 14.42, 14.65) * (1 - seg(t, 15.15, 15.3)), 104, '#7ed957');
    // ================= STEP 1 =================
    this.step(1, 'СПОКОЙСТВИЕ', t, 15.5, 23.0);
    if (t > 16.5 && t < 19.0) { const k = seg(t, 16.55, 16.8) * (1 - seg(t, 18.85, 19.0)); const bpm = Math.round(lerp(140, 72, smooth(seg(t, 16.8, 18.6)))); this.meter('ПУЛЬС', W * 0.5, H * 0.2, k, (bpm - 50) / 100, bpm > 115 ? '#ff5a3a' : bpm > 90 ? '#ffd21f' : '#7ed957');
      this.text(bpm + ' уд/мин', W * 0.5, H * 0.2 + 72 * s, 46 * s, '#ffffff', { scale: k }); }
    if (t > 16.9 && t < 18.0) { const [x, y] = Hd(0.2); this.breath(clamp(x + 230 * s, 160 * s, W - 160 * s), y + 40 * s, seg(t, 16.95, 17.15) * (1 - seg(t, 17.85, 18.0)), t, 16.9); }
    if (t > 18.06 && t < 19.0) this.tag('НЕ ДВИГАЙТЕСЬ', seg(t, 18.06, 18.3) * (1 - seg(t, 18.85, 19.0)), '#111', '#ffd21f', 430);
    if (t > 20.58 && t < 21.6) { const [x, y] = P(c.foreLW(-0.1, -0.09)); this.callout('ШИНА ИЗ ПАЛКИ', x, y, x - 80 * s, y - 330 * s, seg(t, 20.6, 20.85) * (1 - seg(t, 21.45, 21.6)), { size: 48 }); }
    if (t > 22.2 && t < 23.05) { const [x, y] = P(c.foreLW(-0.1, -0.12)); this.callout('КОСЫНКА', x, y, x - 80 * s, y - 330 * s, seg(t, 22.2, 22.45) * (1 - seg(t, 22.9, 23.05)), { size: 52, color: '#74c0fc' }); this.check(x + 150 * s, y - 120 * s, seg(t, 22.56, 22.8), 50); }
    // ================= STEP 2 =================
    this.step(2, 'СНИМИТЕ УКРАШЕНИЯ', t, 23.16, 29.9);
    if (t > 23.9 && t < 27.0) { const out = 1 - seg(t, 26.85, 27.0); const items = [['КОЛЬЦА', c.rings[0], 24.32, -0.38], ['БРАСЛЕТ', c.brace, 24.82, 0.0], ['ЧАСЫ', c.watch, 25.5, 0.38]];
      items.forEach(([str, o, t0], i) => { if (t < t0 - 0.35) return; const done = t > t0; const x = W * 0.7, y = H * 0.25 + i * 100 * s;
        this.tag2(str, x, y, seg(t, t0 - 0.35, t0 - 0.15) * out, done ? '#7ed957' : '#ffd21f'); if (done) this.check(x + 175 * s, y, seg(t, t0, t0 + 0.2) * out, 30); }); }
    if (t > 27.78 && t < 29.9) { const [x, y] = LH(-0.12); const out = 1 - seg(t, 29.75, 29.9); this.callout('ОТЁК', x, y, x - 150 * s, y - 260 * s, seg(t, 27.8, 28.0) * out, { size: 60, color: '#ff8a5a' });
      if (t > 29.04) { this.squeeze(x, y + 20 * s, 120 * s, seg(t, 29.04, 29.2) * out, t); this.text('СДАВИТ!', x + 120 * s, y + 200 * s, 64 * s, '#ff5a3a', { scale: easeOutBack(seg(t, 29.06, 29.3), 2) * out }); } }
    // ================= STEP 3 =================
    this.step(3, 'ЗВОНИТЕ 112', t, 29.96, 37.85);
    if (t > 30.85 && t < 33.1) { const k = seg(t, 30.85, 31.05) * (1 - seg(t, 32.9, 33.1)); this.phoneUI(t, k, [31.1, 31.3, 31.5], 31.8); }
    if (t > 32.3 && t < 33.8) { const [x, y] = Hd(0.1); this.bubble('АЛЛО, СКОРАЯ?', clamp(x + 60 * s, 270 * s, W - 270 * s), clamp(y - 100 * s, 330 * s, H), seg(t, 32.6, 32.8) * (1 - seg(t, 33.65, 33.8)), -1); }
    if (t > 33.85 && t < 35.4) { const out = 1 - seg(t, 35.25, 35.4); this.card('pin', 'ГДЕ:', 'ЛЕС, У ТРОПЫ', W / 2, H * 0.43, seg(t, 33.88, 34.05) * out, t); this.card('clock', 'КОГДА:', '10 МИН НАЗАД', W / 2, H * 0.43 + 175 * s, seg(t, 34.12, 34.3) * out, t); }
    if (t > 35.6 && t < 37.85) { const out = 1 - seg(t, 37.7, 37.85); c.snake.group.updateMatrixWorld(true); const sp = c.snake.group.userData.spine; if (sp) { const mid = sp[Math.floor(sp.length * 0.3)]; const [x, y] = P(mid.clone().add(V(0, 0.05, 0))); this.callout('ЗИГЗАГ НА СПИНЕ', x, y, this.W * 0.66, 560 * s, seg(t, 36.14, 36.4) * out, { size: 48 }); }
      const [hx, hy] = SH(0.08, 0.08, 0); this.callout('ГОЛОВА — ТРЕУГОЛЬНИК', hx, hy, this.W * 0.55, 1310 * s, seg(t, 36.96, 37.2) * out, { size: 46, color: '#ff9a3a' }); this.tag('ОПИШИТЕ ЗМЕЮ', seg(t, 35.62, 35.85) * out, '#111', '#ffd21f', 430); }
    if (t > 38.1 && t < 40.25) { const out = 1 - seg(t, 40.1, 40.25); c.van.updateMatrixWorld(true); const [x, y] = P(c.van.localToWorld(V(1.4, 2.4, 0))); this.text('У-И-У-И!', clamp(x, 200 * s, W - 200 * s), clamp(y - 60 * s, 380 * s, H * 0.7), 66 * s, Math.sin(t * 14) > 0 ? '#74c0fc' : '#ff5a5a', { rot: -0.06, alpha: seg(t, 38.2, 38.4) * out });
      this.title('ЖДИТЕ СКОРУЮ', H * 0.085, seg(t, 38.0, 38.25) * out, 92, '#ffffff'); }
    // final
    if (t > 40.46) { this.title('ПОЗДРАВЛЯЮ!', H * 0.1, seg(t, 40.46, 40.75), 120, '#ffd21f'); if (t > 41.34) this.title('ВЫ СПАСЛИСЬ!', H * 0.1 + 122 * s, seg(t, 41.34, 41.6), 96, '#7ed957'); }
    if (t > 43.6) this.text('ПЕРЕШЛИ ГРИБНИКУ', W / 2, H * this.subY, 64 * s, '#ffffff', { scale: easeOutBack(seg(t, 43.6, 43.9), 2) });
    this.subtitles(t);
    this.end();
  }
}
