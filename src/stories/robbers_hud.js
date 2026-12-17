// Overlay for «Грабители» (стиль 4: субтитры-кнопки, бумажные наклейки только на предметах, заголовки, звуковые слова)
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.36, "в"], [0.48, "дом"], [0.64, "лезут"], [0.96, "грабители,"], [1.5, "а"], [1.6, "ты"], [1.78, "остался"], [2.16, "один,"], [2.56, "не"], [2.78, "прячься,"], [3.32, "а"], [3.46, "встречай."], [4.04, "Сначала"], [4.34, "полей"], [4.62, "водой"], [4.94, "переднюю"], [5.36, "лестницу,"], [5.88, "чтобы"], [6.02, "она"], [6.24, "превратилась"], [6.72, "в"], [6.94, "чистый"], [7.24, "лёд."], [7.52, "Там"], [7.68, "они"], [7.88, "сразу"], [8.22, "поскользнутся."], [9.02, "Изнутри"], [9.48, "прижми"], [9.8, "к"], [9.88, "металлической"], [10.38, "ручке"], [10.62, "входной"], [11.0, "двери"], [11.26, "раскалённый"], [11.78, "утюг."], [12.32, "Схватятся"], [12.76, "снаружи,"], [13.42, "получат"], [13.66, "ожог"], [13.98, "и"], [14.16, "пойдут"], [14.46, "искать"], [14.74, "другой"], [15.04, "вход."], [15.44, "Заднюю"], [15.76, "дверь"], [15.94, "в"], [16.06, "подвал"], [16.34, "заранее"], [16.82, "залей"], [17.06, "густой"], [17.44, "смолой,"], [17.96, "чтобы"], [18.1, "их"], [18.28, "обувь"], [18.7, "намертво"], [19.08, "прилипла"], [19.38, "на"], [19.56, "ступеньках,"], [20.06, "и"], [20.26, "пришлось"], [20.56, "лезть"], [20.78, "дальше"], [21.06, "в"], [21.18, "одних"], [21.4, "носках."], [21.88, "Поднимись"], [22.26, "наверх"], [22.62, "и"], [22.74, "на"], [22.86, "лестнице"], [23.24, "в"], [23.36, "доме"], [23.68, "оставь"], [23.92, "торчащий"], [24.44, "гвоздь."], [24.92, "А"], [25.06, "если"], [25.28, "один"], [25.48, "из"], [25.64, "них"], [25.76, "решит"], [26.04, "обойти"], [26.4, "и"], [26.56, "полезть"], [26.76, "через"], [27.02, "окно,"], [27.38, "прямо"], [27.7, "под"], [27.92, "ним"], [28.08, "рассыпь"], [28.52, "битые"], [28.9, "ёлочные"], [29.36, "игрушки."], [30.02, "Без"], [30.18, "ботинок"], [30.6, "они"], [30.84, "сразу"], [31.16, "дадут"], [31.42, "о"], [31.54, "себе"], [31.66, "знать."], [32.18, "Если"], [32.34, "кто-то"], [32.66, "всё-таки"], [32.96, "прорвётся"], [33.38, "в"], [33.54, "коридор,"], [34.08, "сверху"], [34.4, "на"], [34.46, "лестнице"], [34.82, "повесь"], [35.1, "пару"], [35.32, "банок"], [35.68, "с"], [35.8, "краской"], [36.08, "на"], [36.22, "верёвке."], [36.78, "Пусть"], [36.96, "сработают"], [37.4, "как"], [37.62, "маятник."], [38.14, "Пока"], [38.3, "они"], [38.48, "приходят"], [38.86, "в"], [38.98, "себя,"], [39.42, "спокойно"], [39.78, "вызывай"], [40.14, "полицию."], [40.86, "Поздравляю!"], [41.38, "Ты"], [41.56, "превратил"], [42.04, "свой"], [42.16, "дом"], [42.38, "в"], [42.66, "настоящую"], [43.18, "крепость!"], [43.58, "Подпишись!"]];
const KEY = new Set(['грабители,', 'один,', 'прячься,', 'встречай.', 'водой', 'лестницу,', 'лёд.', 'поскользнутся.', 'металлической', 'ручке', 'раскалённый', 'утюг.', 'ожог', 'подвал', 'смолой,', 'прилипла', 'носках.', 'торчащий', 'гвоздь.', 'окно,', 'битые', 'ёлочные', 'игрушки.', 'ботинок', 'коридор,', 'банок', 'краской', 'маятник.', 'полицию.', 'крепость!', 'Подпишись!']);

export class RobbersHUD extends HUDBase {
  constructor(renderer, W, H, end) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end, subY: 0.785 }); this.enableBlocky(); }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  rewind(t, k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = k; g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s;
    for (const dx of [0, 58]) { g.beginPath(); g.moveTo((150 - dx) * s, 140 * s); g.lineTo((210 - dx) * s, 105 * s); g.lineTo((210 - dx) * s, 175 * s); g.closePath(); g.fill(); g.stroke(); }
    g.font = `800 ${56 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 10 * s; g.strokeText('ПЕРЕМОТКА', 235 * s, 142 * s); g.fillText('ПЕРЕМОТКА', 235 * s, 142 * s); g.restore(); }
  pop(str, x, y, k, col = '#ffd21f', size = 70, rot = -0.08) { if (k <= 0 || k >= 1) return; const sc = easeOutBack(clamp(k * 4), 2.4) * (k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1); this.text(str, x, y, size * this.s, col, { scale: sc, rot, stroke: 0.18 }); }
  phoneCard(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(0.06);
    const w = 250 * s, h = 400 * s; g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(-w / 2 + 8 * s, -h / 2 + 10 * s, w, h, 36 * s); g.fill();
    g.fillStyle = '#1d2230'; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 36 * s); g.fill(); g.fillStyle = '#e8f4ff'; g.beginPath(); g.roundRect(-w / 2 + 16 * s, -h / 2 + 40 * s, w - 32 * s, h - 80 * s, 18 * s); g.fill();
    g.fillStyle = '#1d2230'; g.font = `800 ${38 * s}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ПОЛИЦИЯ', 0, -95 * s);
    g.font = `800 ${92 * s}px Mont`; g.fillStyle = '#2a6ad8'; g.fillText('102', 0, -10 * s);
    const ring = Math.sin(t * 12) > 0; g.fillStyle = '#3ac86a'; g.beginPath(); g.arc(0, 100 * s, 42 * s * (ring ? 1.08 : 1), 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `800 ${44 * s}px Mont`; g.fillText('✆', 0, 102 * s); g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const Hd = (ch, up = 0.3) => this.headTop(ch, cam, up);
    const lab = (str, v, dx, dy, k, color = '#ffd21f', size = 54) => { const [x, y, z] = P(v); if (z > 1) return; this.callout(str, x, y, x + dx * s, y + dy * s, k, { size, color }); };
    const ts = c.ts;
    // ---- хук ----
    if (t > 0.6 && t < 1.3 && c.robA.group.visible) { const [x, y] = Hd(c.robA, 0.0); this.burst(x - 40 * s, y + 40 * s, 150 * s, seg(t, 0.66, 1.25), '#ffd21f', 'БАМ!'); }
    if (t > 0.9 && t < 3.6) { const out = 1 - seg(t, 3.4, 3.6); this.title('ГРАБИТЕЛИ', this.H * 0.085, seg(t, 0.95, 1.25) * out, 140, '#ff4a3a'); this.title('В ДОМЕ?!', this.H * 0.085 + 125 * s, seg(t, 1.15, 1.45) * out, 110, '#ffffff'); }
    if (t > 2.5 && t < 3.6) { const [x, y] = Hd(c.hero, 0.25); this.text('ВСТРЕЧАЙ!', x, y - 30 * s, 72 * s, '#7ed957', { scale: easeOutBack(seg(t, 3.42, 3.6), 2), rot: -0.08 }); }
    if (t > 1.6 && t < 3.6) { for (const ch of [c.robA, c.robB]) { const [x, y] = Hd(ch, -0.1); this.dizzy(x, y, t, 1); } }
    if (t > 3.5 && t < 4.1) this.rewind(t, smooth(seg(t, 3.52, 3.62)) * (1 - seg(t, 3.98, 4.08)));
    if (t < 3.6) { this.subtitles(t); this.end(); return; }
    // ---- лёд ----
    if (t > 7.15 && t < 7.95) lab('ЛЁД', V(5.6, 0.45, -0.1), 140, -170, seg(t, 7.2, 7.45), '#7ad8ff');
    if (t > 8.3 && t < 9.0) { const [x, y] = Hd(c.robA, 0.0); this.pop('БАЦ!', x, y - 40 * s, seg(t, 8.3, 9.0), '#ffd21f', 90); }
    if (t > 8.45 && t < 9.0) { const [x, y] = Hd(c.robA, -0.15); this.dizzy(x, y, t, 1); }
    if (t > 8.2 && t < 9.0 && c.robB.group.visible) { const [x, y] = Hd(c.robB, 0.3); this.text('ХА!', x + 20 * s, y - 20 * s, 60 * s, '#ffffff', { scale: easeOutBack(seg(t, 8.2, 8.4), 2), rot: 0.1 }); }
    // ---- утюг ----
    if (t > 10.0 && t < 11.15) lab('УТЮГ', c.iron.position.clone().add(V(0, 0.08, 0)), -150, -200, seg(t, 10.05, 10.35));
    if (t > 11.3 && t < 12.3) lab('РУЧКА 200°', c.handle, -170, -230, seg(t, 11.3, 11.6), '#ff7a3a');
    if (t > 12.8 && t < 13.4) { const [x, y] = Hd(c.robB, 0.25); this.text('ПШШ!', x - 60 * s, y - 20 * s, 62 * s, '#ffffff', { scale: easeOutBack(seg(t, 12.8, 13.0), 2), rot: -0.1 }); }
    if (t > 13.42 && t < 14.4) { const [x, y] = Hd(c.robB, 0.25); this.pop('АЙ-АЙ!', x, y - 30 * s, seg(t, 13.42, 14.4), '#ff4a3a', 80); this.sweat(x + 20 * s, y + 60 * s, t * 1.4, 1); }
    if (t > 13.66 && t < 14.6) this.stamp('ОЖОГ!', seg(t, 13.66, 14.6), '#e8302a', 0.2, 120);
    // ---- смола ----
    if (t > 16.9 && t < 17.95) lab('СМОЛА', V(-6.2, -0.85, -0.6), 150, -220, seg(t, 16.95, 17.25), '#ffd21f');
    if (t > 19.05 && t < 19.8) { const [x, y] = Hd(c.robA, 0.2); this.pop('ХЛЮП!', x + 20 * s, y - 20 * s, seg(t, 19.05, 19.8), '#ffd21f', 74); }
    if (t > 20.3 && t < 21.3 && c.bootA.visible) lab('БОТИНКИ', c.bootA.position.clone().add(V(0, 0.2, 0)), -140, -200, seg(t, 20.3, 20.6), '#ffffff');
    if (t > 21.35 && t < 21.95) this.stamp('В НОСКАХ!', seg(t, 21.38, 21.95), '#3a7ad8', 0.22, 110);
    // ---- гвоздь ----
    if (t > 23.65 && t < 24.6) { const [x, y] = P(c.nail.position.clone().add(V(0, 0.2, 0))); this.text('ТУК!', x + 150 * s, y - 120 * s + Math.sin(t * 22) * 6 * s, 58 * s, '#ffffff', { scale: Math.abs(Math.sin((t - 23.6) * 11)) > 0.4 ? 1 : 0.8, rot: 0.1 }); }
    if (t > 24.4 && t < 24.95) lab('ГВОЗДЬ', c.nail.position.clone().add(V(0, 0.3, 0)), 130, -190, seg(t, 24.42, 24.7), '#ffd21f');
    // ---- окно, игрушки ----
    if (t > 26.95 && t < 27.5) lab('ОКНО', V(-4.75, 2.5, -1.8), 150, -170, seg(t, 27.0, 27.2), '#7ad8ff');
    if (t > 29.0 && t < 29.75) lab('БИТЫЕ ИГРУШКИ', V(-3.95, 0.7, -1.6), 120, -260, seg(t, 29.05, 29.35), '#ff7ad8');
    // ---- без ботинок ----
    if (t > 30.15 && t < 30.95) { const [x, y] = Hd(c.robA, 0.25); this.pop('А-А-АЙ!', x, y - 20 * s, seg(t, 30.15, 30.95), '#ff4a3a', 84); }
    if (t > 31.2 && t < 32.1) { const [x, y] = Hd(c.robB, 0.25); this.pop('ОЙ-ОЙ-ОЙ!', x + 40 * s, y - 20 * s, seg(t, 31.2, 32.1), '#ff4a3a', 76); }
    // ---- банки ----
    if (t > 32.5 && t < 34.0) { for (const ch of [c.robA, c.robB]) { if (!ch.group.visible) continue; const [x, y] = Hd(ch, 0.3); this.text('ГР-Р!', x, y - 20 * s, 48 * s, '#ff4a3a', { scale: easeOutBack(seg(t, 32.6, 32.8), 2), rot: -0.1 }); } }
    if (t > 35.6 && t < 36.5 && c.cans[0].visible) lab('КРАСКА', c.cans[0].position.clone().add(V(0, -0.2, 0)), 160, -150, seg(t, 35.65, 35.9), '#ff4a3a');
    if (t > 36.75 && t < 37.0) { const pts = []; for (let i = 0; i <= 10; i++) { const th = -1.14 + i / 10 * 1.25; const [x, y] = P(V(2.5 + 3.85 * Math.sin(th), 6.1 - 3.85 * Math.cos(th), -0.4)); pts.push([x, y]); } this.arrowDashed(pts, t * 2, seg(t, 36.75, 36.85), '#ffd21f'); }
    if (t > 37.0 && t < 37.7) { const [x, y] = Hd(c.robA, 0.0); this.burst(x, y, 140 * s, seg(t, 37.0, 37.7), '#ffd21f', 'БАМ!'); }
    if (t > 37.12 && t < 37.8) { const [x, y] = Hd(c.robB, 0.0); this.burst(x + 60 * s, y + 40 * s, 120 * s, seg(t, 37.12, 37.8), '#7ed957', 'БУМ!'); }
    if (t > 37.6 && t < 38.6) { for (const ch of [c.robA, c.robB]) { const [x, y] = Hd(ch, -0.1); this.dizzy(x, y, t, 1); } }
    // ---- полиция ----
    if (t > 39.7 && t < 40.85) this.phoneCard(this.W * 0.74, this.H * 0.3, seg(t, 39.75, 40.0) * (1 - seg(t, 40.65, 40.85)), t);
    // ---- финал ----
    if (t > 40.86 && t < 42.5) this.title('ПОЗДРАВЛЯЮ!', this.H * 0.09, seg(t, 40.88, 41.15) * (1 - seg(t, 42.3, 42.5)), 110, '#ffd21f');
    if (t > 42.5) { this.title('ДОМ-', this.H * 0.075, seg(t, 42.55, 42.85), 140, '#ffffff'); this.title('КРЕПОСТЬ', this.H * 0.075 + 130 * s, seg(t, 43.1, 43.4), 150, '#ffd21f'); }
    if (t > 43.7) { const L = [['ЛЁД', V(5.6, 0.4, -0.1), 1, '#7ad8ff'], ['УТЮГ', V(4.6, 1.6, -0.4), 1, '#ff7a3a'], ['СМОЛА', V(-6.0, -1.0, -0.6), -1, '#ffd21f'], ['ГВОЗДЬ', V(1.6, 2.5, -1.8), 1, '#ffffff'], ['ИГРУШКИ', V(-4.0, 0.7, -1.6), -1, '#ff7ad8'], ['КРАСКА', V(2.5, 2.2, -0.4), 1, '#7ed957']];
      L.forEach(([str, v, sd, col], i) => { const [x, y] = P(v); this.callout(str, x, y, x + sd * 100 * s, y - 130 * s, seg(t, 43.7 + i * 0.2, 44.05 + i * 0.2), { size: 40, color: col }); }); }
    this.subtitles(t);
    this.end();
  }
}
