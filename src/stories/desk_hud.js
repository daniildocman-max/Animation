// Субтитры и экранная графика «Бункер под партой» (стиль 4: субтитры-кнопки, бумажные наклейки только на предметах)
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack } from '../lib.js';
import { HUDBase } from '../hud2d.js';
import { BUNK, HOLE, FL } from './desk_models.js';

const WORDS = [[0.0, "Если"], [0.3, "ты"], [0.48, "сидишь"], [0.7, "на"], [0.92, "самом"], [1.2, "скучном"], [1.64, "уроке"], [1.94, "у"], [2.04, "злой"], [2.2, "училки"], [2.58, "и"], [2.7, "понимаешь,"], [3.24, "что"], [3.42, "вот-вот"], [3.9, "вызовут"], [4.2, "к"], [4.34, "доске"], [4.82, "не"], [5.0, "спи"], [5.22, "за"], [5.42, "партой,"], [5.84, "тебя"], [6.0, "спалят"], [6.36, "через"], [6.56, "секунду."], [7.26, "Начинай"], [7.5, "копать"], [7.76, "бункер"], [8.12, "прямо"], [8.42, "под"], [8.58, "своим"], [8.78, "местом."], [9.26, "Пока"], [9.4, "она"], [9.56, "отвернулась"], [10.0, "к"], [10.06, "доске"], [10.62, "аккуратно"], [10.94, "подними"], [11.26, "край"], [11.48, "линолеума"], [12.0, "и"], [12.14, "потихоньку"], [12.62, "вскрывай"], [13.06, "пол,"], [13.28, "а"], [13.44, "всю"], [13.52, "лишнюю"], [13.84, "землю"], [14.1, "и"], [14.22, "обломки"], [14.56, "незаметно"], [15.02, "сгребай"], [15.32, "в"], [15.46, "свой"], [15.56, "рюкзак,"], [16.0, "чтобы"], [16.1, "на"], [16.3, "проходе"], [16.62, "не"], [16.76, "осталось"], [17.04, "ни"], [17.22, "крошки."], [17.74, "Чтобы"], [17.9, "училка"], [18.22, "не"], [18.44, "заметила,"], [18.76, "что"], [18.88, "парта"], [19.14, "вдруг"], [19.32, "опустела,"], [20.04, "заранее"], [20.34, "собери"], [20.66, "свою"], [20.84, "куклу."], [21.28, "Набей"], [21.58, "худи"], [21.8, "и"], [21.92, "джинсы"], [22.18, "скомканными"], [22.68, "учебниками,"], [23.34, "посади"], [23.58, "на"], [23.78, "стул,"], [24.06, "а"], [24.18, "вместо"], [24.4, "головы"], [24.78, "просто"], [25.08, "примотай"], [25.46, "мяч,"], [25.7, "уткнув"], [26.12, "его"], [26.26, "лицом"], [26.62, "в"], [26.8, "раскрытую"], [27.12, "тетрадь"], [27.52, "Со"], [27.66, "стороны"], [27.9, "кажется,"], [28.38, "будто"], [28.52, "ты"], [28.7, "усердно"], [29.1, "пишешь."], [29.62, "Сам"], [29.76, "спускайся"], [30.24, "вниз,"], [30.66, "задвигай"], [30.96, "над"], [31.06, "собой"], [31.24, "люк"], [31.48, "из"], [31.58, "куска"], [31.83, "линолеума"], [32.32, "и"], [32.5, "спокойно"], [33.02, "залипай"], [33.32, "в"], [33.4, "телефоне."], [33.94, "Училка"], [34.22, "проходит"], [34.54, "по"], [34.7, "рядам,"], [35.2, "видит"], [35.32, "склонённую"], [35.8, "спину"], [36.08, "и"], [36.34, "идёт"], [36.54, "дальше."], [37.1, "Поздравляю!"], [37.64, "Ты"], [37.78, "построил"], [38.18, "личный"], [38.54, "бункер"], [38.92, "прямо"], [39.18, "на"], [39.38, "уроке"], [39.72, "и"], [39.86, "обвёл"], [40.22, "всю"], [40.42, "школу"], [40.8, "вокруг"], [41.04, "пальца."], [41.58, "Подпишись!"]];
WORDS[0][0] = -0.2; // первый кадр — сразу с полным субтитром
const KEY = new Set(['скучном', 'уроке', 'злой', 'училки', 'вызовут', 'доске', 'спи', 'спалят', 'секунду.', 'копать', 'бункер', 'отвернулась', 'край', 'линолеума', 'вскрывай', 'пол,', 'землю', 'рюкзак,', 'крошки.', 'заметила,', 'опустела,', 'куклу.', 'худи', 'джинсы', 'учебниками,', 'мяч,', 'лицом', 'тетрадь', 'пишешь.', 'вниз,', 'люк', 'телефоне.', 'Училка', 'спину', 'дальше.', 'Поздравляю!', 'личный', 'школу', 'пальца.', 'Подпишись!']);

export class DeskHUD extends HUDBase {
  constructor(renderer, W, H, end) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end, subY: 0.785 }); this.enableBlocky(); }
  stamp(str, k, col = '#e8302a', y = 0.2, size = 130, rot = -0.1) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.2 ? lerp(2.4, 1, easeOut(k / 0.2)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 6); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill(); g.strokeStyle = col; g.lineWidth = 14 * s; g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  rewind(k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.globalAlpha = k; g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 6 * s; for (const dx of [0, 58]) { g.beginPath(); g.moveTo((150 - dx) * s, 140 * s); g.lineTo((210 - dx) * s, 105 * s); g.lineTo((210 - dx) * s, 175 * s); g.closePath(); g.fill(); g.stroke(); } g.restore(); }
  // пунктирный контур будущего бункера + стрелка вниз
  plan(cam, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const P = (x, y) => this.proj(new THREE.Vector3(x, y, 0.01), cam); const pts = [[HOLE.x0, 0], [HOLE.x0, BUNK.y1], [-1.12, BUNK.y1], [-1.12, -1.75], [0.72, -1.75], [0.72, BUNK.y1], [HOLE.x1, BUNK.y1], [HOLE.x1, 0]].map(([x, y]) => P(x, y));
    g.save(); g.globalAlpha = clamp(k * 3); g.lineJoin = g.lineCap = 'round'; for (const [w, c] of [[16, 'rgba(20,20,30,0.75)'], [9, '#ffd21f']]) { g.strokeStyle = c; g.lineWidth = w * s; g.setLineDash([30 * s, 24 * s]); g.lineDashOffset = -t * 60 * s; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); } g.restore();
    const a = P(-0.1, -0.15), b = P(-0.1, -1.1); this.arrowDashed([[a[0], a[1]], [b[0], b[1]]], t * 1.6, k, '#ffffff'); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const Hd = (ch, up = 0.3) => this.headTop(ch, cam, up);
    const lab = (str, v, dx, dy, k, color = '#ffd21f', size = 56) => { const [x, y, z] = P(v); if (z > 1) return; this.callout(str, x, y, x + dx * s, y + dy * s, k, { size, color }); };
    const bub = (str, ch, t0, t1, dx, dy, size, col, up = 0.35) => { if (t < t0 || t > t1) return; const [x, y] = Hd(ch, up); this.g.font = `800 ${size * s}px Mont`; const hw = this.g.measureText(str).width / 2 + 40 * s; this.text(str, clamp(x + dx * s, hw, this.W - hw), Math.max(90 * s, y + dy * s), size * s, col, { scale: easeOutBack(seg(t, t0, t0 + 0.16), 2.4), rot: Math.sin(t * 30) * 0.015 - 0.05 }); };
    if (c.tease) { const z = c.tz; // ---- хук ----
      if (t < 2.55) { if (z < 0.6) bub('К ДОСКЕ!!!', c.teacher, -0.2, 0.6, -60, -20, 104, '#ff4a3a');
        if (z > 0.8 && z < 1.05) { const [x, y] = Hd(c.doll, 0.0); this.burst(x, y, 150 * s, seg(z, 0.78, 1.1), '#ffffff', 'ХОП!'); }
        if (z > 1.1 && z < 2.02) { const o = 1 - seg(z, 1.92, 2.02); this.title('БУНКЕР', this.H * 0.085, seg(z, 1.14, 1.4) * o, 160, '#ffd21f'); this.title('ПОД ПАРТОЙ?!', this.H * 0.085 + 135 * s, seg(z, 1.25, 1.55) * o, 100, '#ffffff'); }
        if (z > 2.1) { const [x, y] = Hd(c.teacher, 0.55); this.question(x + 150 * s, y, seg(z, 2.1, 2.6), 1); } }
      this.rewind(smooth(seg(t, 2.55, 2.6)) * (1 - seg(t, 2.72, 2.78)));
    } else {
      if (t < 3.6) { const [x, y] = Hd(c.hero, 0.0); this.sweat(x + 40 * s, y + 20 * s, t * 1.2, 1); }
      bub('К ДОСКЕ...', c.teacher, 4.2, 4.85, 0, -30, 92, '#ff4a3a');
      if (t > 5.05 && t < 6.36) for (let i = 0; i < 3; i++) { const u = (t * 0.8 + i / 3) % 1; const [x, y] = Hd(c.hero, 0.0); this.text('Z', x - 60 * s - u * 80 * s, y - 40 * s - u * 170 * s, (54 + 40 * u) * s, '#ffffff', { alpha: Math.sin(u * Math.PI), rot: Math.sin(t * 3 + i) * 0.2 }); }
      if (t > 6.34 && t < 6.85) { const [x, y] = P(V(-0.05, 0.75, -0.5)); this.burst(x + 60 * s, y + 20 * s, 150 * s, seg(t, 6.34, 6.85), '#ffd21f', 'БАЦ!'); }
      if (t > 6.5 && t < 7.4) this.stamp('СПАЛИЛИ!', seg(t, 6.5, 7.4) * (t > 7.3 ? 1 - seg(t, 7.3, 7.4) : 1), '#e8302a', 0.14, 140);
      if (t > 7.6 && t < 9.4) this.plan(cam, seg(t, 7.7, 8.2) * (1 - seg(t, 9.2, 9.35)), t);
      if (t > 11.3 && t < 12.1) lab('ЛИНОЛЕУМ', V(0.1, FL + 0.16, -0.05), -20, -190, seg(t, 11.35, 11.6));
      if (t > 12.6 && t < 13.35) { const [x, y] = P(V(-0.35, 0.15, -0.1)); this.burst(x + 190 * s, y - 60 * s, 150 * s, seg(t, 12.6, 13.3), '#ffd21f', 'КРАК!'); }
      if (t > 14.95 && t < 16.0) { c.backpack.updateMatrixWorld(true); lab('ЗЕМЛЯ', c.backpack.localToWorld(V(0, 0.5, 0.1)), 60, -180, seg(t, 15.0, 15.25)); }
      if (t > 17.15 && t < 17.72) { const [x, y] = P(V(-0.45, 0.2, -1.3)); this.text('ЧИСТО!', x, y + 150 * s, 84 * s, '#7ed957', { scale: easeOutBack(seg(t, 17.2, 17.4), 2), rot: -0.05 }); }
      if (t > 18.1 && t < 18.9) { const [x, y] = Hd(c.teacher, 0.85); this.exclaim(x, Math.max(130 * s, y), seg(t, 18.1, 18.4), 1); }
      if (t > 19.2 && t < 20.05) this.stamp('ПУСТО!', seg(t, 19.25, 20.0), '#e8302a', 0.17, 140);
      if (t > 21.65 && t < 23.2) { lab('ХУДИ', c.doll.spine.localToWorld(V(0.24, 0.4, 0.15)), 60, -260, seg(t, 21.65, 21.9)); if (t > 21.95) lab('ДЖИНСЫ', c.doll.knees[1].localToWorld(V(0, 0.05, 0.14)), 60, 125, seg(t, 21.98, 22.2), '#7ad8ff'); }
      if (t > 25.5 && t < 26.1) lab('СКОТЧ', c.doll.head.localToWorld(V(0.05, 0.05, 0.2)), 170, 150, seg(t, 25.5, 25.75), '#ffffff');
      if (t > 28.0 && t < 28.6) { const [x, y] = Hd(c.teacher, 0.4); this.text('ХМ... ПИШЕТ', clamp(x, 330 * s, this.W - 330 * s), this.H * 0.075, 84 * s, '#ffffff', { scale: easeOutBack(seg(t, 28.0, 28.2), 2) }); }
      if (t > 28.95 && t < 29.6) { const [x, y] = Hd(c.hero, -0.9); this.text('ХИ-ХИ', Math.min(x + 250 * s, this.W - 160 * s), y + 30 * s, 72 * s, '#ffd21f', { scale: easeOutBack(seg(t, 28.95, 29.15), 2), rot: 0.1 }); }
      if (t > 31.2 && t < 32.2) lab('ЛЮК', V(0.12, FL + 0.03, -0.14), 110, -170, seg(t, 31.24, 31.5));
      if (t > 35.8 && t < 36.45) { const [x, y] = Hd(c.teacher, 0.8); this.text('МОЛОДЕЦ!', clamp(x, 300 * s, this.W - 300 * s), Math.max(100 * s, y - 20 * s), 92 * s, '#7ed957', { scale: easeOutBack(seg(t, 35.85, 36.05), 2) }); }
      if (t > 37.1 && t < 39.6) { const o = 1 - seg(t, 39.4, 39.6); this.title('ЛИЧНЫЙ БУНКЕР', this.H * 0.085, seg(t, 38.18, 38.5) * o, 98, '#ffd21f'); this.title('ПРЯМО НА УРОКЕ', this.H * 0.085 + 112 * s, seg(t, 38.92, 39.2) * o, 84, '#ffffff'); }
    }
    this.subtitles(t);
    this.end();
  }
}
