// Overlay for «Атомная бомба» (стиль 4: субтитры-кнопки, бумажные наклейки на предметах, заголовки, часы 48 ч, шкала радиации)
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack } from '../lib.js';
import { HUDBase } from '../hud2d.js';
import { trefoil, B, BW, PIPE, FB, HY } from './atom_models.js';

const WORDS = [[0.0, 'Если'], [0.3, 'вдруг'], [0.58, 'на'], [0.7, 'тебя'], [0.88, 'летит'], [1.1, 'атомная'], [1.46, 'бомба,'], [1.98, 'не'], [2.1, 'пытайся'], [2.5, 'выехать'], [2.78, 'на'], [2.92, 'машине,'], [3.44, 'в'], [3.52, 'пробке'], [3.8, 'тебя'], [3.98, 'просто'], [4.32, 'накроет.'], [4.98, 'Спускайся'], [5.44, 'в'], [5.52, 'свой'], [5.72, 'подвал'], [6.02, 'и'], [6.16, 'превращай'], [6.6, 'его'], [6.74, 'в'], [6.92, 'настоящий'], [7.38, 'бункер.'],
  [7.94, 'Сначала'], [8.28, 'вынеси'], [8.62, 'весь'], [8.8, 'хлам'], [9.06, 'и'], [9.22, 'заложи'], [9.54, 'окна'], [9.78, 'снаружи'], [10.14, 'мешками'], [10.44, 'с'], [10.56, 'землёй'], [10.88, 'или'], [11.06, 'кирпичом,'], [11.6, 'оставив'], [11.98, 'бетонную'], [12.36, 'стену'], [12.66, 'минимум'], [13.02, 'в'], [13.16, 'полметра.'],
  [13.76, 'Входную'], [14.1, 'дверь'], [14.32, 'укрепи'], [14.66, 'стальными'], [15.02, 'листами'], [15.42, 'и'], [15.56, 'загерметизируй'], [16.24, 'все'], [16.4, 'щели'], [16.64, 'монтажной'], [17.08, 'пеной'], [17.38, 'и'], [17.5, 'плотной'], [17.8, 'резиной —'], [18.32, 'внутрь'], [18.6, 'не'], [18.74, 'должна'], [19.02, 'попасть'], [19.36, 'радиоактивная'], [19.94, 'пыль.'],
  [20.3, 'Вентиляцию'], [20.86, 'обязательно'], [21.42, 'закрой'], [21.7, 'многослойным'], [22.22, 'фильтром'], [22.58, 'из'], [22.76, 'марли,'], [23.2, 'ваты'], [23.42, 'и'], [23.54, 'активированного'], [24.1, 'угля.'], [24.45, 'Затащи'], [24.94, 'вниз'], [25.2, 'запас'], [25.48, 'воды'], [25.7, 'в'], [25.82, 'закрытых'], [26.12, 'канистрах,'], [26.66, 'консервы,'], [27.2, 'фонарик'], [27.54, 'и'], [27.68, 'радио'], [27.96, 'на'], [28.1, 'батарейках.'],
  [28.7, 'Когда'], [28.92, 'прогремит'], [29.28, 'взрыв —'], [29.74, 'ни'], [29.88, 'в'], [29.98, 'коем'], [30.18, 'случае'], [30.46, 'не'], [30.64, 'открывай'], [30.96, 'люк'], [31.14, 'и'], [31.26, 'не'], [31.4, 'выходи'], [31.7, 'на'], [31.84, 'улицу.'], [32.26, 'Снаружи'], [32.72, 'всё'], [32.9, 'накрывает'], [33.3, 'смертельным'], [33.8, 'радиоактивным'], [34.36, 'пеплом,'], [34.84, 'поэтому'], [35.08, 'придётся'], [35.38, 'сидеть'], [35.66, 'внутри'], [35.96, 'минимум'], [36.38, 'двое'], [36.64, 'суток,'],
  [37.0, 'пока'], [37.14, 'радиация'], [37.52, 'не'], [37.66, 'спадёт'], [37.95, 'в'], [38.12, 'десятки'], [38.42, 'раз,'], [38.62, 'и'], [38.78, 'ждать'], [39.08, 'сигнала'], [39.38, 'по'], [39.54, 'радио.'], [40.04, 'Поздравляю,'], [40.6, 'ты'], [40.76, 'построил'], [41.14, 'надёжный'], [41.56, 'бункер'], [41.9, 'прямо'], [42.16, 'у'], [42.3, 'себя'], [42.54, 'дома'], [42.76, 'и'], [43.0, 'пережил'], [43.38, 'ядерный'], [43.8, 'удар.'], [44.18, 'Подпишись!']];
const KEY = new Set(['атомная', 'бомба,', 'пробке', 'накроет.', 'подвал', 'бункер.', 'хлам', 'мешками', 'землёй', 'кирпичом,', 'полметра.', 'стальными', 'листами', 'пеной', 'резиной —', 'радиоактивная', 'пыль.', 'фильтром', 'марли,', 'ваты', 'угля.', 'воды', 'канистрах,', 'консервы,', 'фонарик', 'радио', 'взрыв —', 'люк', 'радиоактивным', 'пеплом,', 'двое', 'суток,', 'десятки', 'раз,', 'радио.', 'Поздравляю,', 'бункер', 'пережил', 'Подпишись!']);

export class AtomHUD extends HUDBase {
  constructor(renderer, W, H, end) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end, subY: 0.785 }); this.enableBlocky(); }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.1) { if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.2, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5; g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill(); g.strokeStyle = col; g.lineWidth = 14 * s; g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore(); }
  rewind(k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = k; g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; for (const dx of [0, 58]) { g.beginPath(); g.moveTo((150 - dx) * s, 140 * s); g.lineTo((210 - dx) * s, 105 * s); g.lineTo((210 - dx) * s, 175 * s); g.closePath(); g.fill(); g.stroke(); } g.font = `800 ${56 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 10 * s; g.strokeText('ПЕРЕМОТКА', 235 * s, 142 * s); g.fillText('ПЕРЕМОТКА', 235 * s, 142 * s); g.restore(); }
  cross(x, y, r, k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.translate(x, y); g.lineCap = 'round'; const a = easeOut(seg(k, 0, 0.45)), b = easeOut(seg(k, 0.35, 0.85)); for (const [w, c] of [[42 * s, '#ffffff'], [28 * s, '#e8302a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(-r + 2 * r * a, -r + 2 * r * a); g.stroke(); if (b > 0) { g.beginPath(); g.moveTo(r, -r); g.lineTo(r - 2 * r * b, -r + 2 * r * b); g.stroke(); } } g.restore(); }
  sign(x, y, r, k, rot = 0) { if (k <= 0) return; const g = this.g, sc = easeOutBack(clamp(k * 3), 2.2); g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc); g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, r * 1.12, 0, 7); g.fill(); g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); trefoil(g, 0, 0, r * 0.8); g.restore(); }
  clock(k, h) { if (k <= 0) return; const g = this.g, s = this.s, sc = easeOutBack(clamp(k), 1.8); if (sc <= 0) return; g.save(); g.translate(this.W / 2, this.H * 0.15); g.scale(sc, sc); const w = 560 * s, hh = 210 * s;
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(-w / 2 + 6 * s, -hh / 2 + 16 * s, w, hh, 36 * s); g.fill(); g.fillStyle = '#b9c3d6'; g.beginPath(); g.roundRect(-w / 2, -hh / 2 + 12 * s, w, hh, 36 * s); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(-w / 2, -hh / 2, w, hh, 36 * s); g.fill(); g.fillStyle = '#1d2230'; g.beginPath(); g.roundRect(-w / 2 + 22 * s, -hh / 2 + 22 * s, w - 44 * s, hh - 44 * s, 22 * s); g.fill();
    const H = Math.floor(h), M = Math.floor((h % 1) * 60); g.font = `800 ${124 * s}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = h >= 48 ? '#7ed957' : '#ffd21f'; g.fillText(`${String(H).padStart(2, '0')}:${String(M).padStart(2, '0')}`, 0, 8 * s); g.restore(); }
  meter(k, v) { if (k <= 0) return; const g = this.g, s = this.s, sc = easeOutBack(clamp(k), 1.6); g.save(); g.translate(this.W / 2, this.H * 0.15); g.scale(sc, sc); const w = 860 * s, h = 96 * s; g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 30 * s); g.fill(); g.fillStyle = '#1d2230'; g.beginPath(); g.roundRect(-w / 2 + 14 * s, -h / 2 + 14 * s, w - 28 * s, h - 28 * s, 20 * s); g.fill();
    const col = v > 0.5 ? '#e8302a' : v > 0.15 ? '#ff9a1f' : '#7ed957'; g.fillStyle = col; const bw = Math.max(26 * s, (w - 48 * s) * v); g.beginPath(); g.roundRect(-w / 2 + 24 * s, -h / 2 + 24 * s, bw, h - 48 * s, 13 * s); g.fill(); g.restore();
    this.text('РАДИАЦИЯ', this.W / 2, this.H * 0.15 - 105 * s, 74 * s, '#ffffff', { scale: sc }); this.text(`${Math.round(v * 100)}%`, this.W / 2, this.H * 0.15 + 115 * s, 104 * s, col, { scale: sc }); }
  dim(a, b, str, k) { if (k <= 0) return; const g = this.g, s = this.s; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q = smooth(seg(k, 0, 0.5)); const A = [lerp(m[0], a[0], q), a[1]], C = [lerp(m[0], b[0], q), b[1]]; g.save(); g.lineCap = 'round'; for (const [w, c] of [[20 * s, '#111'], [10 * s, '#ffd21f']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(...A); g.lineTo(...C); for (const [p, d] of [[A, 1], [C, -1]]) { g.moveTo(p[0], p[1] - 42 * s); g.lineTo(p[0], p[1] + 42 * s); g.moveTo(p[0] + d * 24 * s, p[1] - 20 * s); g.lineTo(p[0], p[1]); g.lineTo(p[0] + d * 24 * s, p[1] + 20 * s); } g.stroke(); } g.restore(); this.text(str, m[0], m[1] - 92 * s, 104 * s, '#ffd21f', { scale: easeOutBack(seg(k, 0.35, 0.8), 2) }); }
  waves(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 1.3 + i / 3) % 1; g.save(); g.globalAlpha = (1 - u) * k; g.lineCap = 'round'; for (const [w, c] of [[16 * s, '#111'], [9 * s, '#7ae0ff']]) { g.strokeStyle = c; g.lineWidth = w; for (const a of [0, Math.PI]) { g.beginPath(); g.arc(x, y, (60 + u * 170) * s, a - 0.6, a + 0.6); g.stroke(); } } g.restore(); } }

  draw(t, cam, c) {
    this.begin(); const s = this.s, H = this.H, W = this.W; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const Hd = (up = 0.3) => this.headTop(c.hero, cam, up);
    const lab = (str, v, dx, dy, k, color = '#ffd21f', size = 54) => { if (k <= 0) return; const [x, y, z] = P(v); if (z > 1) return; this.callout(str, x, y, x + dx * s, y + dy * s, k, { size, color }); };
    if (c.tease) {
      const tz = c.tz;
      if (t < 4.78) {
        if (tz < 1.0) { const g = this.g; g.save(); for (let i = 0; i < 22; i++) { const a = i * 0.285 + Math.floor(tz * 24) * 0.7; const r0 = (0.36 + ((i * 37) % 10) / 60) * H; g.strokeStyle = `rgba(255,255,255,${0.4 * (1 - seg(tz, 0.75, 1.0))})`; g.lineWidth = (4 + (i % 3) * 3) * s; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0); g.lineTo(W / 2 + Math.cos(a) * H, H / 2 + Math.sin(a) * H); g.stroke(); } g.restore(); }
        if (tz > 1.14 && tz < 1.6) { const [x, y] = Hd(0.32); this.exclaim(x, y, seg(tz, 1.14, 1.5), 1.0); }
        if (tz > 1.6 && tz < 1.98) this.text('А-А-А!', W * 0.73 + Math.sin(tz * 60) * 8 * s, H * 0.12, 130 * s, '#ff4a3a', { scale: easeOutBack(seg(tz, 1.6, 1.72), 2.4), rot: -0.07 });
        if (tz > 3.42 && tz < 4.0) { for (const [i, q] of [[0, [0.24, 0.62]], [1, [0.77, 0.56]], [2, [0.55, 0.68]]].entries()) { const k = seg(tz, 3.42 + i * 0.1, 3.75 + i * 0.1); if (k < 1) this.burst(W * q[1][0], H * q[1][1], 120 * s, k, '#ffffff', 'БИП!'); } }
        if (tz > 4.02) this.stamp('НАКРОЕТ!', seg(tz, 4.3, 4.7), '#e8302a', 0.14, 140, -0.05);
      }
      this.rewind(smooth(seg(t, 4.78, 4.84)) * (1 - seg(t, 5.14, 5.2)));
    } else {
      // ---- подвал → бункер ----
      if (t > 6.2 && t < 7.0) this.title('ПОДВАЛ', H * 0.1, seg(t, 6.2, 6.45) * (1 - seg(t, 6.88, 7.0)), 130, '#ffffff');
      if (t > 6.98 && t < 8.0) this.title('БУНКЕР', H * 0.1, seg(t, 7.0, 7.25) * (1 - seg(t, 7.88, 8.0)), 160, '#ffd21f');
      if (t > 9.9 && t < 10.85) lab('МЕШКИ С ЗЕМЛЁЙ', V(-4.95, 0.58, -0.3), 60, -260, seg(t, 9.95, 10.2));
      if (t > 11.15 && t < 11.75) lab('КИРПИЧ', V((BW.x0 + BW.x1) / 2, 0.36, B.z), 10, -230, seg(t, 11.15, 11.4), '#ff9a3a');
      if (t > 11.95 && t < 13.75) { const a = P(V(B.x0 - B.wall, -1.15, 0)), b = P(V(B.x0, -1.15, 0)); this.dim(a, b, '50 СМ', seg(t, 12.05, 12.6) * (1 - seg(t, 13.6, 13.75))); if (t > 12.36) lab('БЕТОН', V(-4.3, 0.1, 0), -30, -230, seg(t, 12.36, 12.6) * (1 - seg(t, 13.6, 13.75)), '#ffffff'); }
      const D = (x, y, z) => c.door.localToWorld(V(x, y, z));
      if (t > 14.75 && t < 15.6) lab('СТАЛЬ', D(0.25, 1.75, 0.1), 60, -260, seg(t, 14.75, 15.0), '#9ab4d0');
      if (t > 16.7 && t < 17.4) lab('ПЕНА', D(0.1, 2.0, 0.12), 0, -210, seg(t, 16.7, 16.95), '#ffd36a');
      if (t > 17.7 && t < 18.3) lab('РЕЗИНА', D(0.5, 1.5, 0.16), 60, -290, seg(t, 17.7, 17.95), '#5a6070');
      if (t > 18.75 && t < 20.25) { lab('РАДИОАКТИВНАЯ ПЫЛЬ', V(3.55, -0.35, -0.6), 0, -330, seg(t, 19.1, 19.4), '#9aff3a'); const [x, y] = P(V(3.35, -1.05, 0)); this.cross(x, y, 120 * s, seg(t, 18.72, 19.1) * (t < 20.15 ? 1 : 0)); }
      // ---- фильтр ----
      if (t > 20.6 && t < 21.2) lab('ВЕНТИЛЯЦИЯ', V(PIPE.x, 0.95, -0.2), 160, -170, seg(t, 20.6, 20.85), '#ffffff');
      const LX = [FB.x0 + 0.17, FB.x0 + 0.42, FB.x0 + 0.68]; if (t < 24.5) [['МАРЛЯ', 22.72, -150, '#ffffff'], ['ВАТА', 23.2, 0, '#7ae0ff'], ['УГОЛЬ', 23.7, 150, '#5a6070']].forEach(([n, t0, dx, col], i) => lab(n, V(LX[i], FB.y1 + 0.02, -0.1), dx, -230 - (i === 1 ? 70 : 0), seg(t, t0, t0 + 0.25), col));
      // ---- припасы ----
      const it = c.items; if (t < 28.62) { lab('ВОДА', it[1].position.clone().add(V(0.1, 0.5, 0.1)), -90, -130, seg(t, 26.1, 26.35), '#5ab0ff'); lab('КОНСЕРВЫ', it[2 + 4].position.clone().add(V(0, 0.2, 0)), -120, -140, seg(t, 26.75, 27.0), '#ff7a4a'); lab('ФОНАРИК', c.torch.position.clone().add(V(0, 0.08, 0)), 130, -150, seg(t, 27.3, 27.52)); lab('РАДИО', c.radio.position.clone().add(V(0, 0.42, 0)), 60, -150, seg(t, 27.85, 28.1), '#7ed957'); }
      // ---- взрыв ----
      if (t > 29.2 && t < 30.05) this.text('БА-БАХ!', W / 2 + Math.sin(t * 70) * 6 * s, H * 0.13, 170 * s, '#ffd21f', { scale: easeOutBack(seg(t, 29.24, 29.4), 2.6), rot: -0.06, alpha: 1 - seg(t, 29.95, 30.05) });
      if (t > 30.95 && t < 32.0) { const [x, y] = P(c.hatch); this.cross(x, y + 40 * s, 105 * s, seg(t, 30.95, 31.25)); this.stamp('НЕ ОТКРЫВАЙ!', seg(t, 31.0, 31.5), '#e8302a', 0.09, 104, -0.04); }
      if (t > 32.7 && t < 34.6) { const o = 1 - seg(t, 34.45, 34.6); this.sign(W / 2, H * 0.105, 88 * s, seg(t, 32.75, 33.1) * o, Math.sin(t * 2) * 0.12); this.title('СМЕРТЕЛЬНЫЙ ПЕПЕЛ', H * 0.195, seg(t, 33.3, 33.6) * o, 84, '#ffffff'); }
      // ---- 48 часов, радиация, радио ----
      if (t > 35.3 && t < 37.05) { this.clock(seg(t, 35.35, 35.6) * (1 - seg(t, 36.95, 37.05)), 48 * smooth(seg(t, 35.55, 36.7))); if (t > 36.2) this.title('2 СУТОК', H * 0.15 + 175 * s, seg(t, 36.38, 36.65) * (1 - seg(t, 36.95, 37.05)), 92, '#ffffff'); }
      if (t > 36.2 && t < 36.95) { const [x, y] = Hd(0.2); for (let i = 0; i < 3; i++) { const u = (t * 1.1 + i / 3) % 1; this.text('Z', x + (60 + u * 90) * s, y - u * 150 * s, (50 + u * 40) * s, '#ffffff', { alpha: Math.sin(u * Math.PI) }); } }
      if (t > 37.05 && t < 38.7) this.meter(seg(t, 37.05, 37.3) * (1 - seg(t, 38.6, 38.7)), Math.max(0.02, Math.pow(0.02, smooth(seg(t, 37.35, 38.4)))));
      if (t > 38.75 && t < 40.0) { const [x, y] = P(c.radio.position.clone().add(V(0, 0.18, 0.05))); this.waves(x, y, t, seg(t, 38.9, 39.1) * (1 - seg(t, 39.9, 40.0))); if (t > 39.1) this.text('«МОЖНО ВЫХОДИТЬ!»', W / 2, H * 0.17, 74 * s, '#7ed957', { scale: easeOutBack(seg(t, 39.12, 39.32), 2) }); }
      // ---- финал ----
      if (t > 40.05 && t < 41.5) this.title('ПОЗДРАВЛЯЮ!', H * 0.12, seg(t, 40.08, 40.35) * (1 - seg(t, 41.35, 41.5)), 126, '#ffd21f');
      if (t > 41.75 && t < 42.98) [['ФИЛЬТР', V(-3.55, -0.5, -0.1), -0.4, '#7ae0ff'], ['ЛЮК', V(0.75, 0.85, -0.2), 0.6, '#ffd21f'], ['ДВЕРЬ', V(2.4, -0.6, -1.2), 0.5, '#9ab4d0'], ['ПРИПАСЫ', V(-1.6, -0.55, -3.3), 0.1, '#ff9a3a']].forEach(([n, v, sd, col], i) => { const [x, y] = P(v); this.callout(n, x, y, x + sd * 150 * s, y - 140 * s, seg(t, 41.8 + i * 0.12, 42.1 + i * 0.12), { size: 46, color: col }); });
      if (t > 43.15 && t < 44.15) this.title('ВЫЖИЛ!', H * 0.12, seg(t, 43.38, 43.6) * (1 - seg(t, 44.05, 44.15)), 160, '#7ed957');
    }
    this.subtitles(t); this.end();
  }
}
