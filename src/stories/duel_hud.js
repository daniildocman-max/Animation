// Overlay for «Перехитрил на дуэли»: word-by-word subtitles, «БАХ!» bursts, «ВЫЗОВ!» stamp, «ДУЭЛЬ N» badges, reaction meters,
// clock countdown digits «3 2 1», bullet-time label, freeze «НЕ УСПЕЛ!», speech bubbles «РАЗ… ДВА… ТРИ!», score 2:0,
// a year calendar, «ЛЕВОЙ!» callout, crowd bubbles, replay «ПОВТОР» with x-ray callouts, sight cones, reaction timeline, final title.
// Reuses the drawing kit of DogHUD / TrainHUD (stamp, tag, bubble, burst, arrows, pause/rewind, reticle, cone, meter).
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { DogHUD } from './dog_hud.js';

const WORDS = [[0.0, "Представь,"], [0.52, "что"], [0.62, "тебе"], [0.8, "бросил"], [1.12, "вызов"], [1.42, "лучший"], [1.8, "стрелок"], [2.12, "Дикого"], [2.44, "Запада,"], [3.02, "чья"], [3.14, "реакция"], [3.52, "превосходит"], [4.0, "твою"], [4.32, "в"], [4.54, "несколько"], [4.86, "раз."], [5.32, "Сначала"], [5.52, "ты"], [5.68, "соглашаешься"], [6.2, "на"], [6.3, "честную"], [6.62, "дуэль,"], [7.0, "но"], [7.08, "как"], [7.26, "только"], [7.54, "огромные"], [8.06, "часы"], [8.4, "пробивают"], [8.72, "двенадцать,"], [9.32, "ты"], [9.5, "получаешь"], [9.88, "пулю,"], [10.28, "даже"], [10.48, "не"], [10.62, "успев"], [10.84, "достать"], [11.14, "револьвер."], [11.66, "Во"], [11.82, "второй"], [12.02, "попытке"], [12.5, "соперник"], [12.88, "позволяет"], [13.22, "тебе"], [13.46, "самому"], [13.82, "вести"], [14.06, "отсчёт"], [14.42, "до"], [14.6, "выстрела,"], [15.1, "но"], [15.36, "даже"], [15.62, "так"], [15.76, "его"], [15.9, "реакция"], [16.2, "оказывается"], [16.62, "быстрее,"], [17.18, "и"], [17.26, "ты"], [17.5, "снова"], [17.86, "проигрываешь."], [18.48, "Тогда"], [18.64, "ты"], [18.8, "грустный"], [19.06, "уходишь"], [19.38, "на"], [19.56, "целый"], [19.84, "год,"], [20.1, "а"], [20.2, "когда"], [20.38, "возвращаешься,"], [21.28, "первым"], [21.46, "делом"], [21.76, "лично"], [22.12, "бросаешь"], [22.5, "ему"], [22.7, "вызов"], [23.0, "на"], [23.16, "дуэль."], [23.44, "Но"], [23.54, "на"], [23.7, "этот"], [23.86, "раз"], [24.0, "заявляешь,"], [24.44, "что"], [24.54, "будешь"], [24.86, "стрелять"], [25.22, "левой"], [25.48, "рукой,"], [25.84, "чтобы"], [25.94, "дать"], [26.14, "ему"], [26.38, "хоть"], [26.62, "какой-то"], [27.0, "шанс."], [27.3, "Разозлённый"], [27.88, "такой"], [28.1, "наглостью,"], [28.96, "стрелок"], [29.2, "соглашается."], [30.06, "Вы"], [30.18, "выходите"], [30.54, "на"], [30.7, "главную"], [30.98, "площадь,"], [31.32, "где"], [31.46, "находятся"], [31.88, "толпы"], [32.28, "удивлённых"], [32.86, "твоей"], [33.08, "наглостью"], [33.62, "зрителей."], [34.18, "Все"], [34.24, "думают,"], [34.54, "что"], [34.64, "ты"], [34.8, "просто"], [35.1, "безумец,"], [35.62, "раз"], [35.78, "сам"], [35.96, "бросил"], [36.28, "ему"], [36.44, "вызов."], [36.88, "Однако,"], [37.2, "когда"], [37.36, "заканчивается"], [37.92, "отсчёт,"], [38.52, "непобедимый"], [38.88, "стрелок"], [39.2, "неожиданно"], [39.66, "падает,"], [40.12, "а"], [40.18, "зрители"], [40.46, "даже"], [40.66, "не"], [40.8, "успевают"], [41.14, "заметить"], [41.48, "момент"], [41.76, "твоего"], [42.08, "выстрела,"], [42.64, "ведь"], [42.8, "твоя"], [43.02, "рука"], [43.2, "даже"], [43.38, "не"], [43.54, "шелохнулась."], [44.2, "А"], [44.28, "всё"], [44.38, "потому,"], [44.68, "что"], [44.78, "ты"], [44.94, "стрелял"], [45.28, "правой"], [45.6, "рукой,"], [46.14, "которая"], [46.3, "всё"], [46.52, "это"], [46.7, "время"], [46.92, "находилась"], [47.38, "в"], [47.56, "кармане."], [48.04, "И"], [48.14, "пока"], [48.28, "соперник"], [48.74, "был"], [48.98, "слишком"], [49.42, "сконцентрирован"], [50.08, "на"], [50.26, "твоей"], [50.46, "левой"], [50.7, "руке,"], [51.16, "ты"], [51.26, "следил"], [51.58, "исключительно"], [52.18, "за"], [52.36, "отсчётом,"], [52.96, "поэтому"], [53.16, "и"], [53.3, "среагировал"], [53.88, "раньше."]];
const KEY = new Set(['лучший', 'стрелок', 'Дикого', 'Запада,', 'реакция', 'несколько', 'раз.', 'честную', 'дуэль,', 'огромные', 'часы', 'двенадцать,', 'пулю,', 'револьвер.', 'второй', 'отсчёт', 'быстрее,', 'проигрываешь.',
  'грустный', 'целый', 'год,', 'возвращаешься,', 'лично', 'вызов', 'левой', 'рукой,', 'шанс.', 'Разозлённый', 'наглостью,', 'соглашается.', 'площадь,', 'толпы', 'безумец,', 'отсчёт,', 'непобедимый', 'падает,',
  'заметить', 'выстрела,', 'шелохнулась.', 'правой', 'кармане.', 'сконцентрирован', 'руке,', 'отсчётом,', 'раньше.']);
const END = 56.5;

export class DuelHUD extends DogHUD {
  constructor(renderer, W, H) {
    super(renderer, W, H); this.KEY = KEY; this.subY = 0.79;
    this.PH = WORDS.map(([t, w], i) => ({ t, words: [w], end: i + 1 < WORDS.length ? Math.min(WORDS[i + 1][0], t + 1.3) : 55.0 }));
  }
  badge(str, label, t, t0, t1, col = '#e8302a') {
    if (t < t0 || t > t1) return; const g = this.g, s = this.s; const intro = seg(t, t0, t0 + 0.9); const out = 1 - seg(t, t1 - 0.2, t1);
    const big = 1 - smooth(seg(intro, 0.55, 1)); const x = lerp(190 * s, this.W / 2, big), y = lerp(this.H * 0.062, this.H * 0.17, big); const sc = lerp(1, 1.7, big) * easeOutBack(clamp(intro * 4), 2.2) * out;
    if (sc <= 0) return; g.save(); g.translate(x, y); g.rotate(-0.04); g.scale(sc, sc); const S = 50 * s; g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 1.0;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -S * 0.72 + 8 * s, w, S * 1.44, S * 0.4); g.fill();
    g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.72, w, S * 1.44, S * 0.4); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore();
    if (label) { const lk = seg(t, t0 + 0.25, t0 + 0.6) * out; if (lk > 0) { const lx = big > 0.01 ? x : x + 175 * s; this.text(label, lx, big > 0.01 ? y + 78 * s * sc : y, 42 * s, '#ffd21f', { scale: easeOutBack(clamp(lk * 2), 2) * lerp(1, 1.5, big), align: big > 0.01 ? 'center' : 'left' }); } }
  }
  bigDigit(str, k, col = '#ffffff', y = 0.2) { if (k <= 0 || k >= 1) return; const sc = easeOutBack(clamp(k * 4), 2.4) * (1 + 0.15 * k); this.text(str, this.W / 2, this.H * y, 230 * this.s, col, { scale: sc, alpha: 1 - smooth(seg(k, 0.75, 1)), stroke: 0.12 }); }
  steam(x, y, t, k, side = 1) { if (k <= 0) return; const g = this.g, s = this.s; for (let i = 0; i < 4; i++) { const u = (t * 1.8 + i / 4) % 1; g.save(); g.globalAlpha = k * (1 - u) * 0.9; g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 4 * s; g.beginPath(); g.arc(x + side * (u * 70 + Math.sin(u * 9 + i) * 10) * s, y - u * 120 * s, (14 + u * 26) * s, 0, 7); g.fill(); g.stroke(); g.restore(); } }
  replayTag(t, k) { if (k <= 0) return; const s = this.s, g = this.g; g.save(); g.globalAlpha = k; g.fillStyle = Math.sin(t * 6) > 0 ? '#ff2a1a' : 'rgba(255,42,26,0.35)'; g.beginPath(); g.arc(70 * s, 160 * s, 20 * s, 0, 7); g.fill(); g.restore(); this.text('ПОВТОР', 104 * s, 160 * s, 56 * s, '#ffffff', { align: 'left', alpha: k }); }
  calendar(x, y, k, n, label) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(-0.05);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-120 + 8, -130 + 10, 240, 260, 24); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.roundRect(-120, -130, 240, 260, 24); g.fill(); g.stroke();
    g.fillStyle = '#e8302a'; g.beginPath(); g.roundRect(-120, -130, 240, 70, [24, 24, 0, 0]); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = '800 40px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ДЕНЬ', 0, -95);
    g.fillStyle = '#111'; g.font = '800 110px Mont'; g.fillText(String(n), 0, 25); for (const dx of [-60, 60]) { g.fillStyle = '#555'; g.beginPath(); g.roundRect(dx - 8, -150, 16, 44, 8); g.fill(); } g.restore();
    if (label) this.text(label, x, y + 190 * sc / s * s, 70 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2) }); }
  // horizontal timeline: «ДОН» at 0, then «ТЫ» and «ОН» markers
  timeline(x, y, k, t, t0) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const w = 760 * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -16 * s + 8 * s, w, 32 * s, 16 * s); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -16 * s, w, 32 * s, 16 * s); g.fill(); g.stroke();
    const fill = smooth(seg(t, t0, t0 + 0.9)); g.fillStyle = '#ffd21f'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -10 * s, (w - 12 * s) * fill, 20 * s, 10 * s); g.fill(); g.restore();
    const mk = (u, str, col, kk, up) => { if (kk <= 0) return; const px = x - w / 2 * sc + w * sc * u; this.g.save(); this.g.fillStyle = col; this.g.strokeStyle = '#111'; this.g.lineWidth = 5 * s; this.g.beginPath(); this.g.arc(px, y, 22 * s * easeOutBack(clamp(kk * 3), 2), 0, 7); this.g.fill(); this.g.stroke(); this.g.restore(); this.text(str, px, y + (up ? -78 : 78) * s, 50 * s, col, { scale: easeOutBack(clamp(kk * 3), 2) }); };
    mk(0.08, 'ДОН!', '#ffffff', seg(t, t0, t0 + 0.2), true); mk(0.2, 'ТЫ', '#7ed957', seg(t, t0 + 0.25, t0 + 0.45), false); mk(0.78, 'ОН', '#ff5a3a', seg(t, t0 + 0.75, t0 + 0.95), false); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const W = this.W, H = this.H;
    const head = (ch, up = 0.35) => this.headTop(ch, cam, up);
    const wpos = (o, x = 0, y = 0, z = 0) => { o.updateMatrixWorld(true); return P(o.localToWorld(V(x, y, z))); };
    // ================= HOOK =================
    if (t > 0.12 && t < 0.78) { const [x, y] = head(c.heroA, 0.25); this.burst(clamp(x - 140 * s, 200 * s, W - 200 * s), clamp(y - 60 * s, 300 * s, H * 0.6), 150 * s, seg(t, 0.12, 0.78), '#ffd21f', 'БАХ!'); }
    if (t > 0.22 && t < 0.78) { const [x, y] = head(c.heroA, 0.2); this.exclaim(x + 120 * s, y + 40 * s, seg(t, 0.25, 0.45), 0.8); }
    if (t > 0.82 && t < 1.45) this.stamp('ВЫЗОВ!', seg(t, 0.86, 1.45), '#e8302a', 0.25, 130);
    if (t > 1.45 && t < 3.0) { const o = 1 - seg(t, 2.85, 3.0); this.title('ЛУЧШИЙ СТРЕЛОК', H * 0.095, seg(t, 1.45, 1.7) * o, 96, '#ffffff'); this.title('ДИКОГО ЗАПАДА', H * 0.095 + 100 * s, seg(t, 2.12, 2.35) * o, 104, '#ffd21f'); }
    if (t > 3.05 && t < 5.25) { const o = 1 - seg(t, 5.1, 5.25);
      this.meter('ОН', W * 0.5, H * 0.125, seg(t, 3.14, 3.4) * o, smooth(seg(t, 3.15, 3.45)), '#ff5a3a'); this.meter('ТЫ', W * 0.5, H * 0.235, seg(t, 4.0, 4.25) * o, 0.2 * smooth(seg(t, 4.05, 4.6)), '#7ed957');
      if (t > 3.14 && t < 4.0) { const [x, y] = wpos(c.rival.hands[0], 0, -0.1, 0); this.speedLines(x, y, t, seg(t, 3.15, 3.3) * (1 - seg(t, 3.85, 4.0)) * 0.7); this.text('0,1 С', x + 150 * s, y - 120 * s, 70 * s, '#ffd21f', { scale: easeOutBack(seg(t, 3.3, 3.5), 2) }); }
      if (t > 4.3) { const [x, y] = head(c.heroA, 0.1); this.sweat(x, y + 40 * s, (t * 1.5) % 1, -1); this.text('0,5 С', W * 0.25, H * 0.33, 70 * s, '#ff5a4a', { scale: easeOutBack(seg(t, 4.35, 4.55), 2), alpha: o }); }
      if (t > 4.54) this.text('×5', W * 0.82, H * 0.18, 150 * s, '#ffd21f', { scale: easeOutBack(seg(t, 4.54, 4.75), 2.5) * o, rot: -0.12 }); }
    // ================= DUEL 1 =================
    this.badge('ДУЭЛЬ 1', 'ЧЕСТНАЯ', t, 5.32, 10.26);
    if (t > 5.75 && t < 6.25) { const [x, y] = head(c.heroA, 0.25); this.check(x + 90 * s, y, seg(t, 5.8, 6.0), 42); }
    if (t > 7.5 && t < 8.72) { const [x, y] = P(c.towerFace); for (const [t0, str] of [[7.54, 'ТИК'], [8.06, 'ТАК']]) if (t > t0 && t < t0 + 0.5) this.text(str, x + 230 * s, y - 280 * s, 70 * s, '#ffffff', { scale: easeOutBack(seg(t, t0, t0 + 0.15), 2), alpha: 1 - seg(t, t0 + 0.35, t0 + 0.5), rot: -0.1 }); this.callout('12:00', x, y - 100 * s, x - 140 * s, y - 330 * s, seg(t, 7.7, 8.0), { size: 56 }); }
    if (t > 8.72 && t < 9.1) { this.burst(W / 2, H * 0.3, 200 * s, seg(t, 8.72, 9.1), '#ffffff', 'ДОН!'); }
    if (t > 8.98 && t < 9.95) { this.text('ЗАМЕДЛЕНИЕ ×100', W / 2, H * 0.12, 62 * s, '#ffffff', { scale: easeOutBack(seg(t, 9.0, 9.2), 2) }); if (c.bullet.visible) { const [x, y] = P(c.bullet.position); this.ringWaves(x, y, t, 0.8); } }
    if (t > 9.95 && t < 10.3) { const [x, y] = wpos(c.heroA.spine, 0, 0.35, 0.2); this.burst(x, y, 130 * s, seg(t, 9.95, 10.3), '#ffffff', 'ПУФ!'); }
    if (t > 10.28 && t < 11.3) { const o = 1 - seg(t, 11.2, 11.3); this.pauseIcon(t, seg(t, 10.28, 10.38) * o); const [x, y] = wpos(c.beltA.userData.holster, 0, 0, 0.05);
      this.callout('РЕВОЛЬВЕР ЕЩЁ В КОБУРЕ', x, y, x - 120 * s, y + 330 * s, seg(t, 10.35, 10.75) * o, { size: 46, color: '#ff5a3a', textCol: '#fff' }); this.stamp('НЕ УСПЕЛ!', seg(t, 10.62, 11.25) * o, '#e8302a', 0.27, 112); }
    if (t > 11.35 && t < 11.66) { const [x, y] = wpos(c.heroA.head, 0, 0.35, 0); this.dizzy(x, y - 40 * s, t, seg(t, 11.35, 11.5)); }
    // ================= DUEL 2 =================
    this.badge('ДУЭЛЬ 2', 'ОТСЧЁТ ВЕДЁШЬ ТЫ', t, 11.66, 18.4);
    if (t > 12.9 && t < 13.82) { const [x, y] = head(c.rival, 0.3); this.bubble('СЧИТАЙ САМ!', clamp(x + 60 * s, 230 * s, W - 230 * s), y - 70 * s, seg(t, 12.9, 13.1), -1); }
    for (const [t0, t1, str] of [[13.85, 14.42, 'РАЗ...'], [14.42, 15.02, 'ДВА...'], [15.02, 15.1, 'ТРИ!']]) if (t > t0 && t < Math.min(t1, 15.1)) { const [x, y] = head(c.heroA, 0.3); this.bubble(str, clamp(x - 40 * s, 230 * s, W - 230 * s), y - 70 * s, seg(t, t0, t0 + 0.15), 1); }
    if (t > 15.1 && t < 15.6) this.text('ТРИ!', W * 0.3, H * 0.3, 90 * s, '#ffffff', { scale: easeOutBack(seg(t, 15.1, 15.2), 2), alpha: 1 - seg(t, 15.45, 15.6) });
    if (t > 15.4 && t < 15.95) { const [x, y] = P(V(c.heroA.group.position.x - 0.5, 1.25, -0.3)); this.burst(x, y - 40 * s, 140 * s, seg(t, 15.4, 15.95), '#ffd21f', 'ДЗЫНЬ!'); }
    if (t > 16.15 && t < 17.15) { const o = 1 - seg(t, 17.0, 17.15); this.tag('ОН: 0,1 С', seg(t, 16.2, 16.4) * o, '#fff', '#e8302a', 300); this.tag('ТЫ: 0,4 С', seg(t, 16.4, 16.6) * o, '#111', '#ffd21f', 400); if (t > 16.62) this.title('БЫСТРЕЕ!', H * 0.12, seg(t, 16.62, 16.85) * o, 110, '#ff5a3a'); }
    if (t > 17.22 && t < 17.7) { const [x, y] = head(c.heroA, 0.15); this.burst(x, y - 40 * s, 120 * s, seg(t, 17.22, 17.7), '#ffffff', 'БОНК!'); }
    if (t > 17.62 && t < 18.45) { const [x, y] = head(c.heroA, 0.25); this.dizzy(x, y, t, seg(t, 17.62, 17.8)); this.stamp('СНОВА ПРОИГРАЛ!', seg(t, 17.5, 18.4), '#e8302a', 0.26, 92); this.text('ОН 2 : 0 ТЫ', W / 2, H * 0.36, 76 * s, '#ffffff', { scale: easeOutBack(seg(t, 17.86, 18.05), 2) }); }
    // ================= A YEAR =================
    if (t > 18.6 && t < 19.4) { const [x, y] = head(c.heroA, 0.3); this.text('...', x, y - 20 * s, 80 * s, '#ffffff', { alpha: seg(t, 18.6, 18.8) * (1 - seg(t, 19.25, 19.4)) }); }
    if (t > 19.3 && t < 20.15) { const k = seg(t, 19.3, 19.45) * (1 - seg(t, 20.0, 20.15)); const n = Math.max(1, Math.round(365 * smooth(seg(t, 19.35, 19.95)))); this.calendar(W * 0.5, H * 0.22, k, n, t > 19.56 ? 'ЦЕЛЫЙ ГОД' : null); }
    if (t > 20.1 && t < 21.28) this.title('ГОД СПУСТЯ...', H * 0.12, seg(t, 20.15, 20.4) * (1 - seg(t, 21.1, 21.28)), 90, '#ffffff');
    // ================= THE CHALLENGE =================
    if (t > 22.2 && t < 23.42) { this.stamp('ВЫЗОВ!', seg(t, 22.2, 23.4), '#e8302a', 0.24, 130); }
    if (t > 22.3 && t < 23.4) { const [x, y] = head(c.rival, 0.25); if (y > 0 && y < H) this.exclaim(x, y, seg(t, 22.35, 22.55), 0.6); }
    if (t > 25.2 && t < 27.22) { const [x, y] = wpos(c.heroB.hands[1], 0, -0.05, 0); this.callout('ЛЕВОЙ!', x, y, x + 150 * s, y - 330 * s, seg(t, 25.22, 25.55) * (1 - seg(t, 27.05, 27.22)), { size: 64 }); }
    if (t > 25.84 && t < 27.22) { const [x, y] = head(c.heroB, 0.3); this.bubble('ДАМ ТЕБЕ ШАНС', clamp(x - 20 * s, 260 * s, W - 260 * s), y - 70 * s, seg(t, 25.86, 26.05) * (1 - seg(t, 27.1, 27.22)), 1); }
    if (t > 27.3 && t < 30.05) { c.rival.group.updateMatrixWorld(true); const e1 = wpos(c.rival.head, 0.33, 0.3, 0), e2 = wpos(c.rival.head, -0.33, 0.3, 0); const k = seg(t, 27.5, 27.7) * (1 - seg(t, 29.7, 30.0)); this.steam(e1[0], e1[1] - 20 * s, t, k, 1); this.steam(e2[0], e2[1] - 20 * s, t + 0.4, k, -1);
      if (t > 27.9 && t < 28.95) this.text('ГРРР!', W * 0.72, H * 0.2, 90 * s, '#ff5a3a', { scale: 0.95 + 0.05 * Math.sin(t * 40), rot: 0.08, alpha: seg(t, 27.9, 28.05) * (1 - seg(t, 28.8, 28.95)) });
      if (t > 28.96) { const [x, y] = head(c.rival, 0.3); this.bubble('ДОГОВОРИЛИСЬ!', clamp(x, 260 * s, W - 260 * s), y - 60 * s, seg(t, 28.96, 29.15) * (1 - seg(t, 29.85, 30.0)), -1); } }
    // ================= WALK-OUT, CROWD =================
    this.badge('ДУЭЛЬ 3', 'ЛЕВОЙ РУКОЙ', t, 30.06, 44.15);
    if (t > 31.95 && t < 34.12) { let n = 0; for (const cm of c.crowd) { if (cm.z > 0 || n > 6) continue; const [x, y, z] = head(cm.ch, 0.3); if (z > 1 || x < 40 * s || x > W - 40 * s) continue; n++; if (cm.i % 2) this.exclaim(x, y, seg(t, 32.0 + cm.i * 0.05, 32.25 + cm.i * 0.05), 0.5); else this.question(x, y + 30 * s, seg(t, 32.0 + cm.i * 0.05, 32.4 + cm.i * 0.05), 0.6); }
      this.title('ТОЛПЫ ЗРИТЕЛЕЙ', H * 0.12, seg(t, 31.95, 32.2) * (1 - seg(t, 33.95, 34.12)), 84, '#ffffff'); }
    if (t > 34.3 && t < 36.85) { const o = 1 - seg(t, 36.7, 36.85); this.bubble('БЕЗУМЕЦ!', W * 0.27, H * 0.2, seg(t, 35.1, 35.3) * o, 1); this.bubble('ОН ПРОПАЛ...', W * 0.7, H * 0.29, seg(t, 35.6, 35.8) * o, -1); this.bubble('САМ ВЫЗВАЛ?!', W * 0.32, H * 0.38, seg(t, 35.96, 36.15) * o, 1);
      const [x, y] = head(c.heroB, 0.2); this.tag2('СПОКОЕН', x + 30 * s, y - 40 * s, seg(t, 34.5, 34.7) * o, '#7ed957'); }
    // ================= DUEL 3 =================
    for (const [t0, str] of [[36.88, '3'], [37.2, '2'], [37.55, '1']]) if (t > t0 && t < t0 + 0.34) this.bigDigit(str, seg(t, t0, t0 + 0.34), '#ffffff', 0.6);
    if (t > 37.92 && t < 38.3) this.burst(W / 2, H * 0.22, 190 * s, seg(t, 37.92, 38.3), '#ffffff', 'ДОН!');
    if (t > 38.0 && t < 38.5) this.burst(W / 2, H * 0.4, 170 * s, seg(t, 38.0, 38.5), '#ffd21f', 'БАХ!');
    if (t > 38.8 && t < 39.6) { const [x, y] = head(c.rival, 0.3); this.dizzy(x, y, t, seg(t, 38.8, 39.0)); }
    if (t > 39.8 && t < 40.15) { const [x, y] = P(V(-4.6, 0.3, 0)); this.burst(x, y - 60 * s, 140 * s, seg(t, 39.8, 40.15), '#ffffff', 'БУХ!'); }
    if (t > 40.3 && t < 41.4) { let n = 0; for (const cm of c.crowd) { if (cm.z > 0) continue; const [x, y, z] = head(cm.ch, 0.3); if (z > 1 || x < 60 * s || x > W - 60 * s) continue; this.question(x, y + 20 * s, seg(t, 40.35 + n * 0.08, 40.6 + n * 0.08), 0.7); n++; }
      this.bubble('КОГДА?!', W * 0.3, H * 0.15, seg(t, 40.6, 40.8), 1); this.bubble('ЧТО?!', W * 0.72, H * 0.22, seg(t, 40.85, 41.0), -1); }
    if (t > 41.55 && t < 42.62) { const [x, y] = wpos(c.heroB.hands[1], 0, -0.05, 0); const k = seg(t, 41.6, 41.8) * (1 - seg(t, 42.45, 42.62)); this.speedLines(x, y, t, k * 0.8); this.title('СЛИШКОМ БЫСТРО?!', H * 0.12, k, 88, '#ffd21f'); }
    if (t > 42.64 && t < 44.2) { const [x, y] = wpos(c.heroB.hands[1], 0, -0.05, 0); const o = 1 - seg(t, 44.05, 44.2); this.callout('ЛЕВАЯ РУКА', x, y, x - 100 * s, y - 360 * s, seg(t, 42.7, 43.0) * o, { size: 54 }); if (t > 43.54) this.title('НЕ ШЕЛОХНУЛАСЬ?!', H * 0.12, seg(t, 43.54, 43.75) * o, 84, '#ffffff'); }
    // ================= REVEAL =================
    if (t > 44.2 && t < 44.62) this.rewind(t, seg(t, 44.2, 44.28));
    if (t > 44.6 && t < 52.9) this.replayTag(t, seg(t, 44.6, 44.7) * (1 - seg(t, 52.75, 52.9)));
    if (t > 45.28 && t < 48.0) { const o = 1 - seg(t, 47.85, 48.0); this.title('ПРАВОЙ!', H * 0.13, seg(t, 45.28, 45.5) * o, 150, '#ffd21f'); }
    if (t > 44.7 && t < 46.1) { const [x, y] = wpos(c.HB.pocketFront, 0, 0, 0.03); this.callout('ВТОРОЙ РЕВОЛЬВЕР', x, y, x - 60 * s, y + 360 * s, seg(t, 44.75, 45.15) * (1 - seg(t, 45.95, 46.1)), { size: 52, color: '#5ec8ff' }); }
    if (t > 45.72 && t < 46.1) { const [x, y] = wpos(c.HB.pocketFront, 0, 0, 0.05); this.burst(x + 90 * s, y - 60 * s, 120 * s, seg(t, 45.72, 46.1), '#ffd21f', 'БАХ!'); }
    if (t > 46.1 && t < 47.0) { const a = wpos(c.HB.pocketFront, 0, 0, 0.04), b = P(V(-4, 1.3, 0)); this.arrowDashed([[a[0], a[1]], [b[0], b[1]]], t * 2, seg(t, 46.15, 46.4) * (1 - seg(t, 46.85, 47.0)), '#ffd21f'); this.tag('ИЗ КАРМАНА!', seg(t, 46.2, 46.4) * (1 - seg(t, 46.85, 47.0)), '#111', '#ffd21f', 420); }
    if (t > 47.05 && t < 48.02) { const [x, y] = wpos(c.HB.pocketFront, 0, 0, 0.03); this.callout('КАРМАН', x, y, x - 40 * s, y + 340 * s, seg(t, 47.1, 47.4) * (1 - seg(t, 47.85, 48.02)), { size: 60 }); }
    // ================= HIS FOCUS: YOUR LEFT HAND =================
    if (t > 48.04 && t < 49.6) { const [x, y] = wpos(c.heroB.hands[1], 0, -0.05, 0); const k = seg(t, 48.06, 48.3) * (1 - seg(t, 49.45, 49.6)); this.reticle(x, y, 120 * s, k, t, smooth(seg(t, 48.6, 48.8))); this.title('ОН СМОТРЕЛ СЮДА', H * 0.13, k, 84, '#ff5a3a'); }
    if (t > 49.6 && t < 51.15) { c.rival.group.updateMatrixWorld(true); const e = wpos(c.rival.head, 0, 0.32, 0.3); const hnd = wpos(c.heroB.hands[1], 0, -0.05, 0); const k = smooth(seg(t, 49.65, 50.1)) * (1 - seg(t, 51.0, 51.15)); this.cone(e, [hnd[0], hnd[1] - 70 * s], [hnd[0], hnd[1] + 70 * s], k, t);
      this.callout('ЛЕВАЯ РУКА', hnd[0], hnd[1], hnd[0] + 40 * s, hnd[1] - 320 * s, seg(t, 50.46, 50.75) * (1 - seg(t, 51.0, 51.15)), { size: 50, color: '#ff5a3a', textCol: '#fff' }); }
    // ================= YOU WATCHED THE COUNTDOWN =================
    if (t > 52.0 && t < 52.95) { c.heroB.group.updateMatrixWorld(true); const e = wpos(c.heroB.head, 0, 0.32, 0.3); const ck = P(c.towerFace); const k = smooth(seg(t, 52.05, 52.4)) * (1 - seg(t, 52.8, 52.95)); this.cone(e, [ck[0] - 120 * s, ck[1]], [ck[0] + 120 * s, ck[1]], k, t); this.title('ТЫ СЛЕДИЛ ЗА ЧАСАМИ', H * 0.13, k, 74, '#7ed957'); }
    if (t > 51.25 && t < 51.95) this.text('ТОЛЬКО ОТСЧЁТ', W / 2, H * 0.13, 74 * s, '#7ed957', { scale: easeOutBack(seg(t, 51.3, 51.5), 2), alpha: 1 - seg(t, 51.8, 51.95) });
    if (t > 53.1 && t < 54.2) { const o = 1 - seg(t, 54.05, 54.2); this.timeline(W / 2, H * 0.22, seg(t, 53.1, 53.3) * o, t, 53.15); if (t > 53.88) { this.title('РАНЬШЕ!', H * 0.1, seg(t, 53.88, 54.05) * o, 120, '#7ed957'); } }
    // ================= FINAL =================
    if (t > 54.85 && t < 56.5 && c.pocketGun?.visible) { const [x, y] = wpos(c.pocketGun.userData.muzzle, 0, 0, 0); this.callout('МИНИ-РЕВОЛЬВЕР', x, y, x + 150 * s, y + 330 * s, seg(t, 54.9, 55.25)); }
    if (t > 54.2) { this.title('ПЕРЕХИТРИЛ!', H * 0.12, seg(t, 54.25, 54.5), 130, '#ffd21f'); if (t > 54.9) this.title('ГОЛОВА БЫСТРЕЕ РУК', H * 0.12 + 125 * s, seg(t, 54.9, 55.15), 58, '#ffffff'); }
    this.subtitles(t);
    this.end();
  }
}
