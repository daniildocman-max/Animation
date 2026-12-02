// Overlay for «Убежище в колодце»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Если"], [0.34, "вы"], [0.52, "прыгнете"], [0.88, "в"], [1.02, "колодец"], [1.4, "чтобы"], [1.56, "спрятаться"], [2.0, "от"], [2.1, "друзей"], [2.46, "и"], [2.56, "победить"], [2.96, "в"], [3.08, "прятках"], [3.74, "рано"], [3.86, "или"], [4.04, "поздно"], [4.28, "они"], [4.46, "заглянут"], [4.86, "вниз"], [5.16, "и"], [5.34, "увидят"], [5.66, "вас"], [6.08, "поэтому"], [6.26, "вы"], [6.44, "копаете"], [6.76, "в"], [6.96, "сторону"], [7.14, "и"], [7.32, "друзья"], [7.58, "вас"], [7.76, "не"], [7.98, "замечают"], [8.48, "но"], [8.74, "в"], [8.92, "колодце"], [9.18, "ужасно"], [9.62, "холодно"], [10.02, "и"], [10.14, "вы"], [10.28, "начинаете"], [10.66, "замерзать"], [11.3, "Тогда"], [11.5, "вы"], [11.7, "разводите"], [12.12, "небольшой"], [12.56, "костёр"], [13.06, "чтобы"], [13.26, "согреться"], [13.82, "Ни"], [14.0, "в"], [14.06, "коем"], [14.24, "случае"], [14.52, "не"], [14.7, "повторяйте"], [15.12, "этого"], [15.32, "дома!"], [15.66, "Но"], [15.96, "дым"], [16.22, "и"], [16.4, "свет"], [16.56, "исходящий"], [17.0, "от"], [17.12, "костра"], [17.42, "привлекает"], [17.92, "внимание"], [18.28, "ваших"], [18.58, "друзей"], [19.04, "Тогда"], [19.28, "вы"], [19.44, "копаете"], [19.8, "ещё"], [20.12, "дальше"], [20.52, "чтобы"], [20.66, "свет"], [20.88, "от"], [21.04, "костра"], [21.28, "был"], [21.44, "незаметен"], [22.04, "а"], [22.22, "дым"], [22.5, "вы"], [22.68, "маскируете"], [23.16, "с"], [23.28, "помощью"], [23.58, "длинного"], [24.04, "дымохода"], [24.66, "который"], [24.82, "охлаждает"], [25.36, "и"], [25.48, "делает"], [25.76, "его"], [25.98, "практически"], [26.66, "незаметным"], [27.44, "Со"], [27.58, "временем"], [27.9, "вам"], [28.06, "становится"], [28.42, "скучно"], [29.1, "поэтому"], [29.3, "вы"], [29.5, "выкапываете"], [29.98, "ещё"], [30.28, "пару"], [30.44, "комнат"], [31.08, "туалет"], [31.54, "гостиную"], [31.92, "и"], [32.16, "небольшой"], [32.56, "огородик"], [33.06, "где"], [33.12, "выращиваете"], [33.72, "еду"], [34.16, "И"], [34.32, "кажется"], [34.64, "что"], [34.76, "вы"], [34.82, "уже"], [35.02, "победили"], [35.54, "ведь"], [35.6, "друзья"], [35.9, "не"], [36.1, "могут"], [36.24, "вас"], [36.46, "отыскать"], [36.98, "Но"], [37.22, "внезапно"], [37.68, "мама"], [37.86, "загоняет"], [38.24, "вас"], [38.4, "домой"], [38.82, "ведь"], [38.86, "вы"], [39.0, "уже"], [39.28, "целый"], [39.64, "день"], [39.76, "гуляете"], [40.22, "и"], [40.42, "она"], [40.68, "волнуется"], [41.64, "поэтому"], [41.84, "вы"], [42.04, "и"], [42.2, "проигрываете"]];
const KEY = new Set(['прыгнете', 'колодец', 'спрятаться', 'победить', 'прятках', 'заглянут', 'увидят', 'копаете', 'сторону', 'замечают', 'холодно', 'замерзать', 'костёр', 'согреться', 'повторяйте', 'дома!', 'дым', 'свет', 'внимание', 'дальше', 'незаметен', 'дымохода', 'охлаждает', 'незаметным', 'скучно', 'комнат', 'туалет', 'гостиную', 'огородик', 'еду', 'победили', 'отыскать', 'мама', 'домой', 'волнуется', 'проигрываете']);

export class WellHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 43.0, subY: 0.785 }); }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  laugh(x, y, t, k, seed = 0) { if (k <= 0) return; const s = this.s; for (let i = 0; i < 2; i++) { const u = ((t * 1.6 + i * 0.5 + seed) % 1); const sc = easeOutBack(clamp(u * 4), 2) * k; this.text('ХА', x + (i ? 70 : -60) * s + Math.sin(t * 9 + i) * 8 * s, y - (u * 90 + i * 40) * s, 66 * s, i ? '#ffd21f' : '#ffffff', { scale: sc, rot: (i ? 0.2 : -0.2) + Math.sin(t * 7 + i) * 0.1, alpha: 1 - smooth(seg(u, 0.7, 1)) }); } }
  checklist(items, ts, t, x, y) { const s = this.s; items.forEach((it, i) => { if (t < ts[i]) return; const k = seg(t, ts[i], ts[i] + 0.3); const yy = y + i * 78 * s; const sc = easeOutBack(clamp(k * 2), 2); const g = this.g; g.save(); g.translate(x, yy); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(4 * s, 6 * s, 330 * s, 64 * s, 18 * s); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(0, 0, 330 * s, 64 * s, 18 * s); g.fill(); g.stroke();
    g.fillStyle = '#7ed957'; g.beginPath(); g.arc(34 * s, 32 * s, 20 * s, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(24 * s, 32 * s); g.lineTo(32 * s, 41 * s); g.lineTo(46 * s, 22 * s); g.stroke();
    g.fillStyle = '#111'; g.font = `800 ${36 * s}px Mont`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(it, 68 * s, 34 * s); g.restore(); }); }
  tag(str, k, col = '#ffffff', bg = '#e8302a', y = 300) {
    if (k <= 0) return; const g = this.g, s = this.s, S = 52 * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const x = 44 * s; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x + w / 2, y * s); g.rotate(-0.05); g.scale(sc, sc); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  thermo(x, y, k, level, label, col) { // level 0..1
    if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.lineWidth = 8; g.strokeStyle = '#111'; g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(-26, -170, 52, 200, 26); g.fill(); g.stroke(); g.beginPath(); g.arc(0, 50, 44, 0, 7); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.arc(0, 50, 32, 0, 7); g.fill(); const hh = 20 + level * 150; g.beginPath(); g.roundRect(-13, 30 - hh, 26, hh + 10, 13); g.fill();
    g.strokeStyle = '#111'; g.lineWidth = 4; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(26, -150 + i * 30); g.lineTo(12, -150 + i * 30); g.stroke(); }
    g.restore(); this.text(label, x, y + 140 * s * sc, 64 * s, col === '#ff4a3a' ? '#ffd21f' : '#9ad8ff', { scale: sc });
  }
  flake(x, y, r, rot) { const g = this.g; g.save(); g.translate(x, y); g.rotate(rot); g.lineCap = 'round'; for (const [w, c] of [[r * 0.32, '#111'], [r * 0.16, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); for (const sd of [-1, 1]) { g.moveTo(sd * r * 0.55, 0); g.lineTo(sd * r * 0.85, r * 0.3); g.moveTo(sd * r * 0.55, 0); g.lineTo(sd * r * 0.85, -r * 0.3); } g.stroke(); g.restore(); } } g.restore(); }
  clock(x, y, k, ang) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(6, 8, 80, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 80, 0, 7); g.fill(); g.stroke();
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.lineWidth = 5; g.beginPath(); g.moveTo(Math.cos(a) * 62, Math.sin(a) * 62); g.lineTo(Math.cos(a) * 72, Math.sin(a) * 72); g.stroke(); }
    g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(ang / 12) * 38, -Math.cos(ang / 12) * 38); g.stroke(); g.strokeStyle = '#e8302a'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(ang) * 58, -Math.cos(ang) * 58); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); g.restore(); }
  warn(k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2); const x = this.W / 2, y = this.H * 0.085; g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.rotate(Math.sin(k * 30) * 0.03 * (1 - clamp(k * 2)));
    g.lineJoin = 'round'; g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.moveTo(8, -110 + 10); g.lineTo(130 + 8, 105 + 10); g.lineTo(-122 + 8, 105 + 10); g.closePath(); g.fill();
    g.fillStyle = '#ffd21f'; g.strokeStyle = '#111'; g.lineWidth = 12; g.beginPath(); g.moveTo(0, -110); g.lineTo(125, 105); g.lineTo(-125, 105); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#e8302a'; g.lineWidth = 10; g.beginPath(); g.moveTo(0, -78); g.lineTo(98, 88); g.lineTo(-98, 88); g.closePath(); g.stroke(); g.restore();
    this.text('!', x, y + 20 * s * sc, 150 * s * sc, '#111', { stroke: 0, shadow: false });
    this.title('НЕ ПОВТОРЯЙ', this.H * 0.185, seg(k, 0.1, 1), 92, '#ffffff'); this.title('ДОМА!', this.H * 0.185 + 104 * s, seg(k, 0.2, 1), 120, '#ff4a3a');
  }
  cross(x, y, k, r = 50) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineCap = 'round'; for (const [w, c] of [[30, '#111'], [18, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  rays(x0, y0, pts, k, t) { if (k <= 0) return; for (const [x1, y1] of pts) this.arrowDashed([[x0, y0], [lerp(x0, x1, smooth(clamp(k * 1.5))), lerp(y0, y1, smooth(clamp(k * 1.5)))]], t * 1.5, k, '#ffd21f'); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const Hd = (ch, up = 0.3) => this.headTop(ch, cam, up); const ts = c.ts;
    // ---- hook ----
    if (t < 2.48) { const out = 1 - seg(t, 2.3, 2.48); this.title('ЛУЧШЕЕ МЕСТО', this.H * 0.1, seg(t, 0.05, 0.4) * out, 84, '#ffffff'); this.title('ДЛЯ ПРЯТОК?', this.H * 0.1 + 100 * s, seg(t, 0.25, 0.6) * out, 116, '#ffd21f'); }
    if (t > 1.24 && t < 1.8) { const [x, y] = P(V(0, -6.75, -0.2)); this.burst(x, y, 160 * s, seg(t, 1.24, 1.8), '#ffffff', 'БУХ!'); }
    if (t > 1.5 && t < 1.95) { const [x, y] = Hd(c.hero, 0.25); this.dizzy(x, y, t, smooth(seg(t, 1.5, 1.6)) * (1 - seg(t, 1.85, 1.95))); }
    if (t > 1.95 && t < 2.15) { const [x, y] = Hd(c.hero, 0.1); this.text('Ш-Ш-Ш', x + 150 * s, y + 40 * s, 60 * s, '#ffffff', { scale: easeOutBack(seg(t, 1.95, 2.05), 2), rot: -0.1 }); }
    if (t > 2.12 && t < 2.5) { const [x1, y1] = Hd(c.f1, 0.3), [x2, y2] = Hd(c.f2, 0.3); const [x, y] = [(x1 + x2) / 2, Math.min(y1, y2) - 30 * s];
      if (t < 2.3) this.text('...9...10!', x, y, 70 * s, '#ffffff', { scale: easeOutBack(seg(t, 2.12, 2.22), 2) }); else this.text('ИДУ ИСКАТЬ!', x, y, 72 * s, '#ffd21f', { scale: easeOutBack(seg(t, 2.3, 2.4), 2), rot: -0.06 }); }
    // ---- teaser ----
    if (c.tease) { this.tag('СПОЙЛЕР', seg(t, 2.55, 2.8), '#ffffff', '#e8302a', 250); this.title('ПОДЗЕМНЫЙ ДОМ?!', this.H * 0.135, seg(t, 2.7, 3.0), 92, '#ffd21f');
      c.hero.group.updateMatrixWorld(true); const [x, y] = this.proj(c.trophy.getWorldPosition(V(0, 0, 0)), cam); for (let i = 0; i < 4; i++) { const a = t * 3 + i * 1.57; const kk = 0.6 + 0.4 * Math.sin(t * 9 + i); this.star(x + Math.cos(a) * 60 * s, y - 30 * s + Math.sin(a) * 40 * s, 16 * s * kk, '#ffd21f'); } }
    // ---- what if they look down ----
    if (t > T(5.34) && t < 6.02) { for (const fr of [c.f1, c.f2]) { const [x, y] = Hd(fr, 0.35); this.exclaim(x, y, seg(t, 5.34, 5.6), 0.8); } this.stamp('НАШЛИ!', seg(t, 5.55, 6.02), '#e8302a', 0.2, 130); }
    // ---- dig sideways ----
    if (t > 6.5 && t < 7.3) { const [x0, y0] = P(V(0.2, -6.3, -0.4)), [x1, y1] = P(V(2.3, -6.3, -0.4)); this.arrowDashed([[x0, y0], [lerp(x0, x1, smooth(seg(t, 6.5, 7.0))), y1]], t * 1.5, seg(t, 6.5, 6.8), '#ffd21f'); }
    if (t > 7.55 && t < 8.45) { const [bx, by] = P(V(0, -6.9, -0.4)); for (const fr of [c.f1, c.f2]) { const [x, y] = Hd(fr, -0.2); this.arrowDashed([[x, y], [lerp(x, bx, smooth(seg(t, 7.55, 7.95))), lerp(y, by, smooth(seg(t, 7.55, 7.95)))]], t * 1.5, seg(t, 7.55, 7.8), '#ffffff'); }
      if (t > 7.98) for (const fr of [c.f1, c.f2]) { const [x, y] = Hd(fr, 0.35); this.question(x + 30 * s, y - 20 * s, seg(t, 7.98, 8.45), 0.8); }
      const [x, y] = Hd(c.hero, 0.3); this.callout('НЕ ВИДНО!', x, y, x + 150 * s, y - 170 * s, seg(t, 7.85, 8.2), { size: 56, color: '#7ed957' }); }
    // ---- cold ----
    if (t > 8.75 && t < 13.75) { const k = seg(t, 8.8, 9.1) * (1 - seg(t, 13.55, 13.75)); const lv = t < 12.4 ? lerp(0.55, 0.12, smooth(seg(t, 8.9, 10.8))) : lerp(0.12, 0.8, smooth(seg(t, 12.5, 13.3))); const temp = Math.round(lerp(-2, 26, (lv - 0.12) / 0.68)); const hot = t > 12.9;
      this.thermo(this.W * 0.83, this.H * 0.17, k, lv, (temp > 0 ? '+' : '') + temp + '°', hot ? '#ff4a3a' : '#5ab8ff'); }
    if (t > 9.0 && t < 12.5) { const k = smooth(seg(t, 9.0, 9.6)) * (1 - smooth(seg(t, 12.2, 12.5))); for (let i = 0; i < 9; i++) { const u = (t * 0.25 + hash(i * 3)) % 1; const x = this.W * (0.05 + hash(i) * 0.6); const y = this.H * (0.05 + u * 0.55); this.g.save(); this.g.globalAlpha = k * Math.sin(u * Math.PI); this.flake(x + Math.sin(t * 2 + i) * 20 * s, y, (18 + hash(i * 5) * 16) * s, t + i); this.g.restore(); } }
    if (t > 10.0 && t < 11.3) { const [x, y] = Hd(c.hero, 0.1); this.text('БРРР!', x - 150 * s + Math.sin(t * 60) * 4 * s, y - 20 * s, 66 * s, '#9ad8ff', { scale: easeOutBack(seg(t, 10.0, 10.2), 2), rot: -0.1 }); }
    // ---- warning ----
    if (t > 13.82 && t < 15.62) this.warn(seg(t, 13.82, 15.62) < 0.92 ? seg(t, 13.82, 14.4) : 1 - seg(t, 15.45, 15.62));
    // ---- smoke & light attract ----
    if (t > 15.96 && t < 16.75) { const [x, y] = P(V(0.1, -3.4, -0.5)); this.callout('ДЫМ', x, y, x + 220 * s, y - 120 * s, seg(t, 15.96, 16.3), { size: 60 }); }
    if (t > 16.4 && t < 16.8) { const [x, y] = P(V(1.2, -5.9, -0.6)); this.callout('СВЕТ', x, y, x + 200 * s, y - 260 * s, seg(t, 16.4, 16.65), { size: 60, color: '#ffb84a' }); }
    if (t > 17.2 && t < 17.95) { const [x, y] = P(V(0.0, 0.9, -0.3)); this.callout('ДЫМ И СВЕТ', x, y, x + 120 * s, y - 330 * s, seg(t, 17.2, 17.5), { size: 56, color: '#ffb84a' }); }
    if (t > 17.42 && t < 18.6) for (const fr of [c.f1, c.f2]) { const [x, y] = Hd(fr, 0.35); this.exclaim(x, y, seg(t, 17.42, 17.7), 0.75); }
    if (t > 19.08 && t < 19.5) { const [x, y] = P(c.fire1.clone().add(V(0, 0.4, 0))); this.burst(x, y, 110 * s, seg(t, 19.08, 19.5), '#cfcfcf', 'ПФ!'); }
    // ---- light hidden ----
    if (t > 21.2 && t < 22.1) { const [x0, y0] = P(c.fire2.clone().add(V(0, 0.4, 0))); const wall = [P(V(3.95, -7.1, -0.4)), P(V(3.95, -6.4, -0.4))]; this.rays(x0, y0, wall.map((w) => [w[0], w[1]]), seg(t, 21.2, 21.5), t);
      if (t > 21.44) { this.cross(wall[0][0], (wall[0][1] + wall[1][1]) / 2, seg(t, 21.44, 21.7)); const [x, y] = P(V(0, -5.3, -0.4)); this.callout('СВЕТА НЕ ВИДНО', x, y, x + 60 * s, y - 220 * s, seg(t, 21.5, 21.9), { size: 56, color: '#7ed957' }); } }
    // ---- chimney ----
    if (t > 24.04 && t < 25.9) { const [x, y] = P(c.pipeAt(c.pipeL * 0.42)); this.callout('ДЫМОХОД', x, y, x - 260 * s, y - 120 * s, seg(t, 24.04, 24.4), { size: 60 }); }
    if (t > 24.82 && t < 25.95) { const [x0, y0] = P(c.pipeAt(0.6)); this.callout('ГОРЯЧИЙ', x0, y0, x0 - 250 * s, y0 + 90 * s, seg(t, 24.82, 25.15), { size: 54, color: '#ff6a4a', textCol: '#ffffff' });
      const [x1, y1] = P(c.pipeAt(c.pipeL - 1.6)); this.callout('ХОЛОДНЫЙ', x1, y1, x1 - 230 * s, y1 - 50 * s, seg(t, 25.1, 25.45), { size: 54, color: '#7fd0ff' }); }
    if (t > 26.66 && t < 27.45) { const [x, y] = P(c.pipeAt(c.pipeL).add(V(0, 0.5, 0))); this.callout('НЕЗАМЕТНО', x, y, x + 60 * s, y - 330 * s, seg(t, 26.66, 27.0), { size: 60, color: '#7ed957' }); }
    // ---- boredom ----
    if (t > 27.6 && t < 29.1) { const k = seg(t, 27.6, 27.9) * (1 - seg(t, 28.95, 29.1)); this.clock(this.W * 0.8, this.H * 0.13, k, (t - 27.6) * 14); this.tag('СКУКА...', k, '#ffffff', '#5a6a8a', 250); }
    if (t > 28.3 && t < 29.0) { const [x, y] = Hd(c.hero, 0.15); this.text('ЭХХ...', x + 140 * s, y - 10 * s, 56 * s, '#ffffff', { scale: easeOutBack(seg(t, 28.3, 28.5), 2) }); }
    // ---- rooms ----
    if (t > 31.0 && t < 34.1) { this.g.save(); this.g.translate(40 * s, this.H * 0.07); this.g.scale(1.35, 1.35); this.checklist(['ТУАЛЕТ', 'ГОСТИНАЯ', 'ОГОРОД'], [31.08, 31.54, 32.56], t, 0, 0); this.g.restore(); }
    if (t > 33.72 && t < 34.15) { const [x, y] = Hd(c.hero, -0.2); this.burst(x + 120 * s, y, 90 * s, seg(t, 33.72, 34.15), '#ff9a3a', 'ХРУМ'); }
    // ---- winning? ----
    if (t > 34.3 && t < 36.95) { this.title('НЕПОБЕДИМ!', this.H * 0.12, seg(t, 34.4, 34.8) * (1 - seg(t, 36.8, 36.95)), 104, '#ffd21f'); }
    if (t > 35.6 && t < 37.0) for (const fr of [c.f1, c.f2]) { const [x, y] = Hd(fr, 0.4); this.question(x + 20 * s, y - 10 * s, seg(t, 35.6, 37.0), 0.6); }
    // ---- mom ----
    if (t > 37.82 && t < 38.25) { const [x, y] = Hd(c.mom, -0.25); this.ringWaves(x, y + 40 * s, t, seg(t, 37.82, 37.95)); const k = seg(t, 37.86, 38.0); this.text('ДОМОЙ!!!', this.W / 2 + Math.sin(t * 50) * 6 * s, this.H * 0.17, 150 * s, '#ff4a3a', { scale: easeOutBack(k, 2.5) }); }
    if (t > 38.25 && t < 38.75) { this.text('ДОМОЙ!!!', this.W / 2 + Math.sin(t * 50) * 8 * s, this.H * 0.15, 130 * s, '#ff4a3a', { scale: 1, rot: Math.sin(t * 30) * 0.03 }); const [x, y] = Hd(c.hero, 0.35); this.exclaim(x, y, seg(t, 38.28, 38.5), 0.9); }
    if (t > 39.2 && t < 40.4) { const k = seg(t, 39.2, 39.5) * (1 - seg(t, 40.2, 40.4)); this.clock(this.W * 0.8, this.H * 0.12, k, (t - 39.2) * 18); }
    if (t > 40.7 && t < 41.64) { const [x, y] = Hd(c.mom, 0.1); this.sweat(x, y, (t * 0.8) % 1, -1); }
    // ---- lose ----
    if (t > 42.0) for (const [i, fr] of [c.f1, c.f2].entries()) { const [x, y] = Hd(fr, 0.35); this.laugh(x, y, t, smooth(seg(t, 42.0 + i * 0.15, 42.3 + i * 0.15)), i * 0.3); }
    if (t > 42.2) this.stamp('ПРОИГРАЛ!', seg(t, 42.2, 45), '#e8302a', 0.16, 128);
    this.subtitles(t);
    this.end();
  }
}
function T(x) { return x; }
