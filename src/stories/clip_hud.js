// Overlay for «Скрепка выдала шпиона» (reuses the stamp / tag / bar / mark / rewind / dashed / eye icons of SpyHUD)
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack } from '../lib.js';
import { SpyHUD } from './spy_hud.js';
import { PHOTO, STAMP, SIGN, CLIP_PX } from './clip_models.js';

const WORDS = [[0.0, "Когда"], [0.3, "этот"], [0.54, "советский"], [0.94, "солдат"], [1.3, "отдал"], [1.68, "свои"], [1.82, "документы"], [2.18, "на"], [2.4, "проверку,"], [2.94, "все"], [2.96, "вокруг"], [3.32, "сразу"], [3.74, "же"], [3.92, "напряглись,"],
  [4.44, "но"], [4.52, "он"], [4.64, "не"], [4.86, "понимал,"], [5.06, "в"], [5.18, "чём"], [5.3, "тут"], [5.5, "дело,"], [5.82, "ведь"], [5.98, "его"], [6.16, "документы"], [6.66, "выглядели"], [7.18, "просто"], [7.44, "идеально,"], [7.98, "и"], [8.2, "никаких"], [8.5, "ошибок"], [8.88, "быть"], [9.02, "не"], [9.22, "могло."],
  [9.54, "Но"], [9.68, "внезапно"], [10.16, "появился"], [10.54, "серьёзный"], [11.0, "командир,"], [11.66, "который"], [11.8, "решил"], [12.12, "лично"], [12.6, "взглянуть,"], [13.08, "что"], [13.22, "тут"], [13.4, "происходит."],
  [14.0, "Ему"], [14.18, "хватило"], [14.54, "буквально"], [14.92, "одного"], [15.12, "взгляда"], [15.5, "на"], [15.64, "документы,"], [16.18, "и"], [16.28, "он"], [16.4, "сразу"], [16.64, "отдал"], [16.94, "приказ"], [17.22, "схватить"], [17.68, "немецкого"], [18.16, "шпиона."],
  [18.76, "Тогда"], [18.94, "все"], [19.12, "были"], [19.3, "просто"], [19.58, "в"], [19.78, "шоке."], [20.12, "А"], [20.3, "всё"], [20.44, "дело"], [20.66, "в"], [20.82, "маленькой"], [21.22, "скрепке"], [21.56, "для"], [21.7, "документов,"],
  [22.3, "ведь"], [22.44, "советские"], [22.86, "скрепки"], [23.2, "были"], [23.42, "сделаны"], [23.78, "из"], [24.06, "железа,"], [24.72, "которое"], [24.88, "быстро"], [25.22, "ржавело"], [25.72, "и"], [25.88, "оставляло"], [26.26, "следы"], [26.64, "на"], [26.8, "бумаге,"],
  [27.16, "а"], [27.4, "скрепки"], [27.68, "из"], [27.78, "Германии"], [28.2, "создавали"], [28.62, "из"], [28.78, "нержавейки,"], [29.62, "отчего"], [29.84, "они"], [30.04, "выглядели"], [30.44, "просто"], [30.72, "идеально."],
  [31.36, "Так"], [31.68, "немецкие"], [31.86, "шпионы"], [32.28, "и"], [32.42, "выдавали"], [32.72, "себя,"], [33.16, "имея"], [33.32, "слишком"], [33.72, "чистые"], [34.06, "документы."]];
const KEY = new Set(['советский', 'солдат', 'документы', 'проверку', 'напряглись', 'понимал', 'идеально', 'ошибок', 'внезапно', 'серьёзный', 'командир', 'лично', 'одного', 'взгляда', 'приказ', 'схватить', 'немецкого', 'шпиона',
  'шоке', 'маленькой', 'скрепке', 'советские', 'скрепки', 'железа', 'быстро', 'ржавело', 'следы', 'бумаге', 'Германии', 'нержавейки', 'немецкие', 'шпионы', 'выдавали', 'слишком', 'чистые']);
const clean = (w) => w.replace(/[.,!?]+$/, '');
const END = 36.8;

export class ClipHUD extends SpyHUD {
  constructor(renderer, W, H) { super(renderer, W, H); this.PH = WORDS.map(([t, w], i) => ({ t, words: [w], end: i + 1 < WORDS.length ? Math.min(WORDS[i + 1][0], t + 1.4) : Math.min(END, t + 1.2) })); this.subY = 0.79; }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const w = clean(p.words[0]);
    this.text(w, this.W / 2, this.H * this.subY, 84 * this.s, KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  sparkle(x, y, r, k, t) { if (k <= 0) return; const g = this.g; g.save(); g.translate(x, y); g.rotate(t * 2); const sc = Math.sin(clamp(k) * Math.PI) ** 0.6; g.scale(sc, sc);
    g.fillStyle = '#ffffff'; g.shadowColor = 'rgba(200,230,255,0.9)'; g.shadowBlur = r * 0.6; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * 0.14 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); g.restore(); }
  badge(str, x, y, k, bg = '#e8302a', fg = '#ffffff', size = 54) { if (k <= 0) return; const g = this.g, s = this.s, S = size * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x, y); g.rotate(-0.04); g.scale(sc, sc); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -S * 0.75 + 8 * s, w, S * 1.5, S * 0.4); g.fill();
    g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore(); }
  calendar(x, y, k, day) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2) * s; g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-95 + 6, -105 + 8, 190, 210, 22); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 7; g.beginPath(); g.roundRect(-95, -105, 190, 210, 22); g.fill(); g.stroke();
    g.fillStyle = '#e8302a'; g.beginPath(); g.roundRect(-95, -105, 190, 62, [22, 22, 0, 0]); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = '800 34px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ДЕНЬ', 0, -72);
    g.fillStyle = '#111'; g.font = '800 92px Mont'; g.fillText(String(day), 0, 32); g.restore(); }
  ff(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.translate(x, y); g.scale(s * easeOutBack(clamp(k * 3), 2), s * easeOutBack(clamp(k * 3), 2)); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 7;
    for (const dx of [-34, 22]) { g.beginPath(); g.moveTo(dx - 26, -36); g.lineTo(dx + 30, 0); g.lineTo(dx - 26, 36); g.closePath(); g.fill(); g.stroke(); } g.restore(); this.text('УСКОРЕНО', x, y + 70 * s, 40 * s, Math.sin(t * 16) > 0 ? '#ffd21f' : '#ffffff'); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); };
    const eye = (ch) => { ch.group.updateMatrixWorld(true); return P(ch.head.localToWorld(V(0, 0.33, 0.3))); };
    const win = (a, b, fade = 0.2) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const DP = (d, px, py, up = 0.003) => P(c.docPoint(d, px, py, up));
    const clipC = (d) => DP(d, CLIP_PX[0], CLIP_PX[1] + 30, 0.01);
    // ---- hook ----
    if (t < 0.55) { const [x, y] = P(c.CLIPR); this.sparkle(x + 30 * s, y - 20 * s, 150 * s, seg(t, 0.08, 0.5), t); this.sparkle(x - 60 * s, y + 50 * s, 80 * s, seg(t, 0.2, 0.55), t); }
    { const k = win(0.05, 1.47, 0.05); if (k > 0) { const sc = easeOutBack(clamp(k * 3), 2); this.text('СКРЕПКА', W / 2, Hh * 0.1, 112 * s, '#ffd21f', { scale: sc, stroke: 0.17, rot: -0.04 }); this.text('ВЫДАЛА ШПИОНА?!', W / 2, Hh * 0.1 + 108 * s, 84 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3 - 0.25), 2), stroke: 0.17, rot: -0.04 }); } }
    if (t > 0.56 && t < 1.45) { const [x, y] = Hd(c.spy, 0.0); this.burst(clamp(x - 290 * s, 170 * s, W), y + 260 * s, 135 * s, 0.3 + 0.3 * seg(t, 0.56, 1.45), '#ffffff', 'ВЗЯТЬ!'); for (const [ch, d] of [[c.K, 0], [c.G1, 0.1]]) { const [hx, hy] = Hd(ch, 0.5); this.exclaim(hx, hy, seg(t, 0.6 + d, 1.0 + d), 0.7); } }
    if (t > T(1.43) && t < 1.82) this.rewind(t, 1);
    // ---- documents handed over ----
    { const k = win(1.85, 2.9, 0.15); if (k > 0 && !c.ins) { const [x, y] = P(c.doc.getWorldPosition(V(0, 0, 0))); this.callout('ДОКУМЕНТЫ', x, y, x - 60 * s, y - 340 * s, k, { size: 48 }); } }
    // ---- everyone tensed ----
    if (!c.ins && t > 2.94 && t < 4.45) {
      for (const [ch, d] of [[c.K, 0], [c.G1, 0.12], [c.G2, 0.24]]) { const [x, y] = Hd(ch, 0.5); this.exclaim(x, y, seg(t, 2.95 + d, 3.35 + d) * win(2.94, 4.45), 0.65); }
      const k = win(3.3, 4.45); const tgt = Hd(c.spy, -0.05); for (const [ch, d] of [[c.K, 0], [c.G1, 0.12], [c.G2, 0.24]]) { const e = eye(ch); const kk = seg(t, 3.3 + d, 3.7 + d); if (kk <= 0) continue; this.dashed([e, [lerp(e[0], tgt[0], kk * 0.8), lerp(e[1], tgt[1], kk * 0.8)]], t * 2, k, '#ff4a3a', 8); }
      this.bar(W / 2, Hh * 0.115, win(3.4, 4.45), lerp(0.15, 0.75, seg(t, 3.5, 4.3)), 'НАПРЯЖЕНИЕ', '#ff8a2a', t);
    }
    // ---- confused ----
    { const k = win(4.5, 5.82, 0.1); if (k > 0) { const [x, y] = Hd(c.spy, 0.35); this.question(x - 20 * s, y, seg(t, 4.5, 5.8), 1.2); this.question(x + 130 * s, y + 40 * s, seg(t, 4.85, 5.8), 0.8); this.question(x - 160 * s, y + 70 * s, seg(t, 5.2, 5.8), 0.7); this.sweat(x, y + 120 * s, t * 2, 1); } }
    // ---- insert 1: perfect documents ----
    if (c.ins && t > 5.8 && t < 9.52) { const d = c.dR;
      this.badge('ПРОВЕРКА', W / 2, Hh * 0.1, win(5.85, 7.3, 0.1), '#ffd21f', '#111', 52);
      const marks = [[PHOTO[0] + PHOTO[2] / 2, PHOTO[1] + PHOTO[3] / 2, 6.4, 'ФОТО'], [STAMP[0], STAMP[1], 6.85, 'ПЕЧАТЬ'], [SIGN[0], SIGN[1], 7.2, 'ПОДПИСЬ']];
      for (const [px, py, ta, lab] of marks) { const kk = win(ta, 9.52, 0.1); if (kk <= 0) continue; const [x, y] = DP(d, px, py); this.mark(x, y, 46 * s, kk, true); this.text(lab, x, y + 78 * s, 40 * s, '#ffffff', { scale: easeOutBack(clamp(kk * 3), 2) }); }
      { const k = win(7.44, 9.52, 0.1); if (k > 0) this.stamp('ИДЕАЛЬНО!', k, '#2a9a3a', 0.11, 120, -0.1); }
      { const k = win(8.2, 9.52, 0.1); if (k > 0) this.badge('ОШИБОК: 0', W / 2, Hh * 0.65, k, '#2a9a3a', '#ffffff', 56); }
      { const [x, y] = clipC(d); this.sparkle(x + 10 * s, y - 20 * s, 110 * s, c.gk * (t > 8.6 ? 1 : 0), t); }
    }
    // ---- the commander ----
    { const k = win(9.68, 10.2, 0.05); if (k > 0) this.burst(W * 0.25, Hh * 0.42, 140 * s, seg(t, 9.68, 10.2), '#ffffff', 'БАМ!'); }
    { const k = win(10.54, 11.6); if (k > 0 && !c.ins) { const [x, y] = Hd(c.M, 0.2); this.callout('КОМАНДИР', x, y, x + 120 * s, y - 200 * s, k, { size: 50 }); this.badge('СЕРЬЁЗНЫЙ', W / 2, Hh * 0.1, seg(t, 10.54, 10.9) * k, '#e8302a', '#ffffff', 52); } }
    { const k = win(12.12, 13.95); if (k > 0) { const [x, y] = Hd(c.M, 0.2); this.badge('ЛИЧНО', x, y - 20 * s, k, '#ffd21f', '#111', 46); } }
    if (t > 12.3 && t < 13.95) for (const ch of [c.spy, c.K]) { const [x, y] = Hd(ch, 0.35); this.sweat(x, y + 100 * s, t * 2, ch === c.spy ? -1 : 1); }
    // ---- one glance ----
    if (t > 14.1 && t < 16.2) { const [x, y] = DP(c.doc, CLIP_PX[0], CLIP_PX[1] + 40, 0.01);
      { const k = win(14.92, 16.2, 0.1); if (k > 0) { this.badge('1 ВЗГЛЯД', W / 2, Hh * 0.1, k, '#ffd21f', '#111', 60); } }
      this.sparkle(x, y, 130 * s, seg(t, 15.05, 15.7), t); this.sparkle(x + 40 * s, y + 30 * s, 60 * s, seg(t, 15.25, 15.8), t);
      { const k = win(15.3, 16.2, 0.1); if (k > 0) this.callout('?!', x, y, x + 140 * s, y - 230 * s, k, { size: 60, color: '#ff4a3a', textCol: '#ffffff' }); } }
    // ---- order & grab ----
    if (!c.ins && t > 16.2 && t < 18.75) {
      { const k = seg(t, 16.94, 17.7); if (k > 0 && k < 1) { const [x, y] = Hd(c.M, 0.2); this.burst(clamp(x + 30 * s, 190 * s, W - 190 * s), clamp(y - 60 * s, 330 * s, Hh * 0.6), 160 * s, k, '#ffffff', 'ВЗЯТЬ!'); } }
      if (t > 17.22 && t < 17.8) { const [x, y] = Hd(c.spy, 0.0); this.burst(x + 120 * s, y + 160 * s, 120 * s, seg(t, 17.22, 17.8), '#ffd21f', 'ХВАТЬ!'); }
      { const k = win(17.68, 18.75, 0.1); if (k > 0) { this.badge('НЕМЕЦКИЙ', W / 2, Hh * 0.08, k, '#111', '#ffffff', 50); this.stamp('ШПИОН!', k, '#e8302a', 0.17, 140, -0.12); } }
    }
    // ---- shock ----
    { const k = win(18.76, 20.12, 0.1); if (k > 0 && !c.ins) { this.title('ШОК!', Hh * 0.12, k, 150, '#ffd21f'); for (const [ch, d] of [[c.K, 0], [c.G1, 0.12], [c.spy, 0.2]]) { const [x, y] = Hd(ch, 0.45); this.exclaim(x, y, seg(t, 18.8 + d, 19.2 + d) * k, 0.6); } } }
    // ---- insert 2: the clip ----
    if (c.ins && t > 20.1 && t < 22.35) { const [x, y] = P(c.CLIPR);
      { const k = win(20.82, 22.3, 0.1); if (k > 0) this.badge('МАЛЕНЬКАЯ', W / 2, Hh * 0.1, k, '#ffd21f', '#111', 52); }
      { const k = win(21.22, 22.3, 0.1); if (k > 0) this.callout('СКРЕПКА', x, y, x - 40 * s, y + 360 * s, k, { size: 60 }); }
      this.sparkle(x + 30 * s, y - 40 * s, 120 * s, c.gk, t); }
    // ---- Soviet: iron → rust → stains ----
    if (c.ins && t > 22.3 && t < 27.2) { const d = c.dL;
      this.badge('СССР', W / 2, Hh * 0.1, win(22.44, 27.2, 0.1), '#d0241c', '#ffd21f', 64);
      { const k = win(24.06, 25.6, 0.1); if (k > 0) { const [x, y] = P(c.CLIPL); this.callout('ЖЕЛЕЗО', x, y, x + 60 * s, y + 380 * s, k, { size: 56 }); } }
      { const k = win(24.88, 26.2, 0.15); if (k > 0) { this.calendar(W * 0.8, Hh * 0.27, k, 1 + Math.round(29 * c.rustK)); this.ff(W * 0.2, Hh * 0.27, k, t); } }
      { const k = win(25.3, 26.2, 0.1); if (k > 0) { const [x, y] = P(c.CLIPL); this.callout('РЖАВЧИНА', x, y, x - 40 * s, y + 380 * s, k, { size: 56, color: '#ff8a3a' }); } }
      { const k = win(26.26, 27.2, 0.1); if (k > 0) { const [x, y] = DP(d, CLIP_PX[0] + 22, CLIP_PX[1] + 66); this.callout('СЛЕДЫ НА БУМАГЕ', x, y, x + 120 * s, y + 520 * s, k, { size: 50, color: '#ff8a3a' }); } }
    }
    // ---- German: stainless, perfect ----
    if (c.ins && t > 27.2 && t < 31.45) { const d = c.dR;
      this.badge('ГЕРМАНИЯ', W / 2, Hh * 0.1, win(27.78, 31.45, 0.1), '#2a2a2a', '#ffffff', 60);
      { const k = win(28.78, 31.45, 0.1); if (k > 0) { const [x, y] = P(c.CLIPR); this.callout('НЕРЖАВЕЙКА', x, y, x - 30 * s, y + 380 * s, k, { size: 56, color: '#bfe6ff' }); } }
      { const [x, y] = P(c.CLIPR); this.sparkle(x + 30 * s, y - 30 * s, 130 * s, c.gk, t); this.sparkle(x - 50 * s, y + 60 * s, 70 * s, seg(t, 29.9, 30.4), t); }
      { const k = win(30.72, 31.45, 0.05); if (k > 0) this.stamp('ИДЕАЛЬНО', k, '#2a7ad8', 0.22, 110, -0.1); }
    }
    // ---- comparison ----
    if (c.ins && t > 31.45 && t < 34.06) {
      const k = win(31.5, 34.06, 0.05); const [lx, ly] = DP(c.dL, 256, 708, 0), [rx, ry] = DP(c.dR, 256, 708, 0);
      this.text('СВОЙ', lx, ly + 60 * s, 58 * s, '#7ed957', { scale: easeOutBack(clamp(k * 3), 2) }); this.text('ШПИОН', rx, ry + 60 * s, 58 * s, '#ff6a5a', { scale: easeOutBack(clamp(k * 3), 2) });
      const [lt, lty] = DP(c.dL, 256, 0, 0), [rt, rty] = DP(c.dR, 256, 0, 0); this.mark(lt, lty - 70 * s, 52 * s, seg(t, 31.7, 32.1) * k, true); this.mark(rt, rty - 70 * s, 52 * s, seg(t, 31.9, 32.3) * k, false);
      { const kk = win(33.32, 34.06, 0.03); if (kk > 0) this.stamp('СЛИШКОМ ЧИСТЫЕ!', kk, '#e8302a', 0.66, 86, -0.08); }
    }
    // ---- final ----
    { const k = win(34.15, 36.9, 0.05); if (k > 0) { this.title('ШПИОНА ВЫДАЛА', Hh * 0.1, k, 84, '#ffffff'); this.title('СКРЕПКА!', Hh * 0.1 + 104 * s, seg(t, 34.35, 36.9), 130, '#ffd21f'); const [x, y] = DP(c.doc, CLIP_PX[0], CLIP_PX[1] + 30, 0.01); this.sparkle(x, y, 100 * s, ((t - 34.4) % 1.1) / 1.1 * (t > 34.4 ? 1 : 0), t); } }
    this.subtitles(t); this.end();
  }
}
const T = (x) => x;
