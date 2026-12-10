// Overlay for «Защита PS5 от брата»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Подпираешь"], [0.62, "дверь"], [0.92, "комодом,"], [1.5, "чтобы"], [1.66, "младший"], [2.1, "брат"], [2.26, "не"], [2.5, "трогал"], [2.8, "PS5,"], [3.74, "но"], [3.92, "он"], [4.1, "легко"], [4.48, "её"], [4.7, "продавливает."], [5.8, "Тогда"], [6.06, "ты"], [6.36, "ставишь"], [6.64, "стальные"], [7.02, "скобы"], [7.48, "и"], [7.74, "брус,"], [8.08, "как"], [8.22, "на"], [8.4, "воротах"], [8.76, "замка,"], [9.4, "но"], [9.58, "брат"], [9.78, "слышит"], [10.2, "GTA"], [10.58, "6"], [10.94, "через"], [11.26, "стену"], [11.58, "в"], [11.74, "два"], [11.92, "ночи"], [12.32, "и"], [12.54, "сдаёт"], [12.92, "тебя"], [13.22, "маме."], [13.78, "Ты"], [14.04, "строишь"], [14.36, "вторую"], [14.88, "стену"], [15.2, "со"], [15.32, "звукоизоляцией,"], [16.28, "как"], [16.36, "в"], [16.56, "студии,"], [17.26, "но"], [17.42, "он"], [17.62, "замечает"], [18.08, "свет"], [18.34, "экрана"], [18.84, "в"], [18.94, "щели"], [19.16, "под"], [19.38, "дверью,"], [19.9, "и"], [20.04, "ты"], [20.36, "наглухо"], [20.88, "заклеиваешь"], [21.44, "её"], [21.64, "резиной."], [22.48, "Брат"], [22.78, "лезет"], [23.16, "к"], [23.22, "окну"], [23.46, "по"], [23.72, "дереву,"], [24.24, "ты"], [24.46, "спиливаешь"], [25.0, "ветку."], [25.72, "Мама"], [25.98, "находит"], [26.38, "твой"], [26.66, "брус"], [27.02, "и"], [27.24, "сносит"], [27.62, "дверь"], [27.9, "с"], [28.02, "петель."], [28.4, "Ты"], [28.72, "маскируешь"], [29.22, "вход"], [29.52, "потайным"], [30.04, "книжным"], [30.46, "шкафом,"], [31.16, "который"], [31.28, "открывается"], [31.88, "фальшивой"], [32.46, "книгой."], [33.16, "Комната"], [33.6, "буквально"], [34.26, "исчезает."], [35.38, "Наконец,"], [35.94, "ты"], [36.02, "садишься"], [36.52, "за"], [36.64, "GTA"], [37.02, "6,"], [38.02, "но"], [38.2, "геймпад"], [38.8, "разряжен"], [39.4, "в"], [39.62, "ноль."], [40.14, "Брат"], [40.4, "пробрался"], [40.92, "внутрь,"], [41.44, "пока"], [41.6, "не"], [41.76, "было"], [41.98, "двери,"], [42.72, "играл"], [42.88, "весь"], [43.12, "день"], [43.4, "и"], [43.76, "всё"], [43.96, "ещё"], [44.18, "сидит"], [44.52, "под"], [44.7, "кроватью."], [45.58, "Поздравляю!"], [46.28, "Ты"], [46.56, "только"], [46.86, "что"], [47.12, "замуровал"], [47.68, "себя"], [47.84, "с"], [48.0, "ним"], [48.2, "наедине."]];
const KEY = new Set(['дверь', 'комодом,', 'брат', 'PS5,', 'легко', 'продавливает.', 'стальные', 'скобы', 'брус,', 'замка,', 'слышит', 'GTA', '6', 'стену', 'два', 'ночи', 'сдаёт', 'маме.', 'вторую', 'звукоизоляцией,', 'студии,', 'свет', 'экрана', 'щели', 'наглухо', 'резиной.', 'окну', 'дереву,', 'спиливаешь', 'ветку.', 'Мама', 'брус', 'сносит', 'петель.', 'вход', 'потайным', 'книжным', 'шкафом,', 'фальшивой', 'книгой.', 'исчезает.', 'Наконец,', '6,', 'геймпад', 'разряжен', 'ноль.', 'пробрался', 'двери,', 'весь', 'день', 'кроватью.', 'Поздравляю!', 'замуровал', 'наедине.']);

export class PS5HUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 50.5, subY: 0.785 }); }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.88)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  tag(str, k, col = '#ffffff', bg = '#e8302a', y = 300) {
    if (k <= 0) return; const g = this.g, s = this.s, S = 52 * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const x = 44 * s; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x + w / 2, y * s); g.rotate(-0.05); g.scale(sc, sc); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  note(x, y, r, rot, col) { const g = this.g; g.save(); g.translate(x, y); g.rotate(rot); g.lineWidth = r * 0.5; g.strokeStyle = '#111'; g.fillStyle = col;
    for (const pass of [0, 1]) { if (pass) { g.lineWidth = r * 0.22; g.strokeStyle = col; } g.beginPath(); g.moveTo(r * 0.8, 0); g.lineTo(r * 0.8, -r * 2.6); g.lineTo(r * 1.9, -r * 2.0); g.stroke(); }
    g.lineWidth = r * 0.25; g.strokeStyle = '#111'; g.beginPath(); g.ellipse(0, 0, r, r * 0.72, -0.4, 0, 7); g.fill(); g.stroke(); g.restore(); }
  clock(x, y, k, ang, label) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(6, 8, 80, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 80, 0, 7); g.fill(); g.stroke();
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.lineWidth = 5; g.beginPath(); g.moveTo(Math.cos(a) * 62, Math.sin(a) * 62); g.lineTo(Math.cos(a) * 72, Math.sin(a) * 72); g.stroke(); }
    g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(ang / 12) * 38, -Math.cos(ang / 12) * 38); g.stroke(); g.strokeStyle = '#e8302a'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(ang) * 58, -Math.cos(ang) * 58); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); g.restore();
    if (label) this.text(label, x, y + 125 * s * sc, 62 * s, '#ffd21f', { scale: sc }); }
  battery(x, y, k, lvl, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-104, -46, 220, 104, 18); g.fill();
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 9; g.beginPath(); g.roundRect(-110, -52, 200, 104, 16); g.fill(); g.stroke(); g.fillStyle = '#111'; g.fillRect(90, -22, 22, 44);
    const col = lvl > 0.5 ? '#5ad84a' : lvl > 0.2 ? '#ffd21f' : '#ff3a2a'; const blink = lvl <= 0.01 ? (Math.sin(t * 14) > 0 ? 1 : 0.25) : 1; g.globalAlpha = blink; g.fillStyle = col; g.beginPath(); g.roundRect(-96, -38, Math.max(10, 172 * lvl), 76, 8); g.fill(); g.globalAlpha = 1; g.restore();
    this.text(Math.round(lvl * 100) + '%', x, y + 100 * s * sc, 70 * s, lvl <= 0.01 ? '#ff4a3a' : '#ffffff', { scale: sc }); }
  castle(x, y, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineJoin = 'round';
    const path = () => { g.beginPath(); g.moveTo(-110, 90); g.lineTo(-110, -40); for (let i = 0; i < 5; i++) { const x0 = -110 + i * 44; g.lineTo(x0, -70); g.lineTo(x0 + 22, -70); g.lineTo(x0 + 22, -40); g.lineTo(x0 + 44, -40); } g.lineTo(110, -70); g.lineTo(110, 90); g.closePath(); };
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.save(); g.translate(8, 10); path(); g.fill(); g.restore(); g.fillStyle = '#c8c0b0'; g.strokeStyle = '#111'; g.lineWidth = 9; path(); g.fill(); g.stroke();
    g.fillStyle = '#6a4424'; g.beginPath(); g.moveTo(-40, 90); g.lineTo(-40, 10); g.quadraticCurveTo(0, -30, 40, 10); g.lineTo(40, 90); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#9a6634'; g.fillRect(-58, 34, 116, 18); g.strokeRect(-58, 34, 116, 18); g.restore(); }
  rewind(k, t) { if (k <= 0) return; const g = this.g, s = this.s; const x = this.W * 0.82, y = this.H * 0.11; g.save(); g.globalAlpha = clamp(k * 4) * (Math.sin(t * 10) > -0.3 ? 1 : 0.4);
    for (const dx of [0, 70]) { g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8 * s; g.beginPath(); g.moveTo(x - dx * s + 30 * s, y - 40 * s); g.lineTo(x - dx * s - 40 * s, y); g.lineTo(x - dx * s + 30 * s, y + 40 * s); g.closePath(); g.fill(); g.stroke(); }
    g.restore(); }
  ff(k, t) { if (k <= 0) return; const g = this.g, s = this.s; const x = this.W * 0.75, y = this.H * 0.11; g.save(); g.globalAlpha = clamp(k * 4);
    for (const dx of [0, 70]) { g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8 * s; g.beginPath(); g.moveTo(x + dx * s - 30 * s, y - 40 * s); g.lineTo(x + dx * s + 40 * s, y); g.lineTo(x + dx * s - 30 * s, y + 40 * s); g.closePath(); g.fill(); g.stroke(); }
    g.restore(); this.text('×100', x + 30 * this.s, y + 80 * this.s, 54 * this.s, '#ffd21f'); }
  cross(x, y, k, r = 50) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.lineCap = 'round'; for (const [w, c] of [[30, '#111'], [18, '#ff3a2a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  check(x, y, k, r = 46) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.5); g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = '#7ed957'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.5, -r * 0.35); g.stroke(); g.restore(); }
  speech(str, x, y, k, size = 54, col = '#ffffff', textCol = '#111', side = 1) { if (k <= 0) return; const g = this.g, s = this.s; const S = size * s; const sc = easeOutBack(clamp(k * 3), 2.2); g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.9, h = S * 1.5; g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -h, w, h, h * 0.4); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-side * w * 0.12, -3 * s); g.lineTo(-side * w * 0.3, h * 0.45); g.lineTo(-side * w * 0.25, -3 * s); g.closePath(); g.fill(); g.stroke(); g.fillRect(-side * w * 0.12 - (side > 0 ? 0 : w * 0.13) - 2 * s, -9 * s, w * 0.13 + 4 * s, 8 * s);
    g.fillStyle = textCol; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, -h / 2 + S * 0.04); g.restore(); }
  confetti(t, k) { if (k <= 0) return; const g = this.g, s = this.s; for (let i = 0; i < 60; i++) { const u = (t * 0.35 + hash(i)) % 1; const x = this.W * hash(i * 3) + Math.sin(t * 3 + i) * 30 * s; const y = this.H * (u * 1.1 - 0.05); g.save(); g.globalAlpha = k; g.translate(x, y); g.rotate(t * 4 + i); g.fillStyle = ['#ffd21f', '#ff4a6a', '#4ac8ff', '#7ed957', '#c04aff'][i % 5]; g.fillRect(-8 * s, -14 * s, 16 * s, 28 * s); g.restore(); } }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const Hd = (ch, up = 0.3) => this.headTop(ch, cam, up);
    // ---- hook ----
    if (t < 1.75) { const out = 1 - seg(t, 1.55, 1.75); this.title('ЗАЩИТА PS5', this.H * 0.095, seg(t, 0.0, 0.3) * out, 118, '#ffd21f'); this.title('ОТ МЛАДШЕГО БРАТА', this.H * 0.095 + 112 * s, seg(t, 0.15, 0.5) * out, 64, '#ffffff'); }
    if (t > 0.82 && t < 1.35) { const [x, y] = P(V(0.0, 1.0, -1.5)); this.burst(x, y, 170 * s, seg(t, 0.82, 1.35), '#ffffff', 'БАМ!'); }
    if (t > 1.45 && t < 2.08) { const [x, y] = Hd(c.hero, 0.25); this.speech('НЕ ПРОЙДЁШЬ!', x - 30 * s, y - 10 * s, seg(t, 1.45, 1.7), 50); }
    if (t > 2.12 && t < 2.8) { const [x, y] = Hd(c.bro, 0.3); this.callout('МЛАДШИЙ БРАТ', x, y, x + 60 * s, y - 230 * s, seg(t, 2.12, 2.4), { size: 58 }); this.text('ХЕ-ХЕ', x + 220 * s, y + 60 * s, 56 * s, '#ffffff', { scale: easeOutBack(seg(t, 2.3, 2.45), 2), rot: -0.1 }); }
    if (t > 2.85 && t < 3.72) { const [x, y] = P(c.ps5Pos); this.callout('PS5', x, y, x - 220 * s, y - 330 * s, seg(t, 2.85, 3.1), { size: 80 }); for (let i = 0; i < 5; i++) { const a = t * 2.5 + i * 1.256; const kk = 0.6 + 0.4 * Math.sin(t * 9 + i); this.star(x + Math.cos(a) * 170 * s, y - 60 * s + Math.sin(a) * 120 * s, 22 * s * kk * smooth(seg(t, 2.9, 3.1)), '#ffd21f'); } }
    if (t > 4.08 && t < 4.6) { const [x, y] = Hd(c.bro, -0.25); this.text('ТЫК', x + 120 * s, y - 20 * s, 64 * s, '#ffffff', { scale: easeOutBack(seg(t, 4.08, 4.2), 2), rot: -0.15 }); }
    if (t > 4.5 && t < 5.05) { const [x, y] = P(V(0.6, 1.0, -1.6)); this.burst(x, y, 150 * s, seg(t, 4.5, 5.05), '#ffd21f', 'ВЖУХ!'); }
    if (t > 4.8 && t < 5.75) this.stamp('ЛЕГКО!', seg(t, 4.8, 5.75), '#e8302a', 0.17, 130);
    // ---- brackets & beam ----
    if (t > 6.64 && t < 7.5) { const [x, y] = P(c.bracketPos); this.callout('СТАЛЬНЫЕ СКОБЫ', x, y, x + 150 * s, y - 330 * s, seg(t, 6.95, 7.25), { size: 54, color: '#cfd8e0' }); }
    if (t > 7.74 && t < 8.3) { const [x, y] = P(c.beamPos); this.burst(x, y, 140 * s, seg(t, 7.78, 8.3), '#ffffff', 'БУМ!'); this.callout('БРУС', x, y, x + 120 * s, y - 300 * s, seg(t, 7.8, 8.05), { size: 64 }); }
    if (t > 8.35 && t < 9.35) { const k = seg(t, 8.35, 8.6) * (1 - seg(t, 9.2, 9.35)); this.castle(this.W * 0.8, this.H * 0.14, k); this.tag('КАК В ЗАМКЕ', k, '#111', '#ffd21f', 260); }
    if (t > 8.75 && t < 9.35) { const [x, y] = P(V(-0.35, 1.0, -1.7)); this.burst(x, y, 120 * s, seg(t, 8.75, 9.2), '#ff9a3a', 'БОНЬК!'); const [hx, hy] = Hd(c.bro, 0.2); this.dizzy(hx, hy, t, seg(t, 8.9, 9.0)); }
    // ---- night: loud game ----
    if (t > 9.5 && t < 13.7) { const k = seg(t, 9.5, 9.8) * (1 - seg(t, 13.5, 13.7)); this.tag('НОЧЬ', k, '#ffffff', '#3a4a9a', 250); }
    if (t > 9.6 && t < 10.9) { const [x, y] = P(V(1.8, 1.25, -3.3)); this.ringWaves(x, y, t, seg(t, 9.6, 9.8)); this.text('БУМ-БУМ!', x, y - 330 * s, 72 * s, '#ff6ad8', { scale: easeOutBack(seg(t, 9.7, 9.9), 2), rot: Math.sin(t * 20) * 0.05 }); }
    if (t > 10.95 && t < 12.4) { // notes travel through the walls to the brother's bed
      for (let i = 0; i < 9; i++) { const u = ((t - 10.95) * 0.55 + i / 9) % 1; const wx = lerp(1.8, -5.4, u), wy = 1.2 + Math.sin(u * 12 + i) * 0.35; const [x, y] = P(V(wx, wy, -1.5)); this.note(x, y, 20 * s, Math.sin(t * 4 + i) * 0.3, ['#ff6ad8', '#ffd21f', '#4ac8ff'][i % 3]); }
      const [x, y] = Hd(c.bro, 0.3); this.exclaim(x, y, seg(t, 10.95, 11.2), 0.8);
      const [wx, wy] = P(V(-0.1, 1.5, 0)); this.callout('ЧЕРЕЗ СТЕНУ', wx, wy, wx, wy - 280 * s, seg(t, 11.26, 11.5), { size: 50 });
      this.clock(this.W * 0.82, this.H * 0.12, seg(t, 11.7, 11.95), Math.PI * 4 + (t - 11.7) * 0.3, '02:00'); }
    if (t > 12.5 && t < 13.7) { const [x, y] = Hd(c.bro, 0.25); this.speech('ОН ИГРАЕТ!', x - 40 * s, y - 10 * s, seg(t, 12.55, 12.75), 50); }
    if (t > 13.22 && t < 13.75) { const [x, y] = Hd(c.mom, 0.35); this.exclaim(x, y, seg(t, 13.22, 13.4), 1.0); this.text('А НУ СПАТЬ!', this.W / 2 + Math.sin(t * 50) * 5 * s, this.H * 0.17, 100 * s, '#ff4a3a', { scale: easeOutBack(seg(t, 13.25, 13.4), 2.5) }); }
    // ---- soundproof wall ----
    if (t > 14.04 && t < 15.25) { const [x, y] = P(c.wallPos); this.callout('ВТОРАЯ СТЕНА', x, y, x + 120 * s, y - 380 * s, seg(t, 14.36, 14.65), { size: 56 }); }
    if (t > 15.32 && t < 16.3) { const [x, y] = P(V(0.4, 0.9, -3.0)); this.callout('ЗВУКОИЗОЛЯЦИЯ', x, y, x + 160 * s, y - 470 * s, seg(t, 15.4, 15.7), { size: 54, color: '#9ad8ff' }); }
    if (t > 16.3 && t < 17.25) { const [x, y] = P(V(0.4, 2.55, -1.875)); this.callout('КАК В СТУДИИ', x, y, x + 120 * s, y + 160 * s, seg(t, 16.36, 16.6), { size: 56, color: '#ff8a8a' });
      const [nx, ny] = P(V(0.6, 1.3, -1.0)); for (let i = 0; i < 3; i++) this.note(nx + (100 + i * 60) * s, ny - i * 50 * s, 20 * s, 0.2, '#ff6ad8'); this.cross(nx + 160 * s, ny - 50 * s, seg(t, 16.6, 16.8), 60); }
    // ---- light under the door ----
    if (t > 17.62 && t < 18.5) { const [x, y] = Hd(c.bro, 0.25); this.exclaim(x, y, seg(t, 17.62, 17.85), 0.8); }
    if (t > 18.08 && t < 19.9) { const [x, y] = P(c.doorGap); this.callout('СВЕТ ЭКРАНА', x, y, x - 60 * s, y - 360 * s, seg(t, 18.1, 18.4), { size: 56, color: '#9ad8ff' }); }
    if (t > 18.94 && t < 19.9) { const [x, y] = P(c.doorGap); this.callout('ЩЕЛЬ', x, y, x + 200 * s, y + 200 * s, seg(t, 18.95, 19.2), { size: 60 }); }
    if (t > 20.36 && t < 21.7) { const [x, y] = P(V(0.05, 0.05, -1.6)); this.callout('РЕЗИНА', x, y, x - 150 * s, y - 330 * s, seg(t, 20.4, 20.7), { size: 64, color: '#ffd21f' }); }
    if (t > 21.7 && t < 22.35) { const [x, y] = P(c.doorGap); this.check(x, y - 120 * s, seg(t, 21.75, 21.95), 50); const [hx, hy] = Hd(c.bro, 0.25); this.question(hx, hy, seg(t, 21.8, 22.3), 0.7); }
    // ---- tree ----
    if (t > 22.75 && t < 23.6) { const [x, y] = Hd(c.bro, 0.2); this.text('ХИ-ХИ', x - 160 * s, y, 56 * s, '#ffffff', { scale: easeOutBack(seg(t, 22.8, 22.95), 2), rot: 0.1 }); }
    if (t > 23.22 && t < 24.2) { const [x, y] = P(V(5.1, 1.6, -1.75)); this.callout('ОКНО', x, y, x - 120 * s, y - 260 * s, seg(t, 23.25, 23.5), { size: 60 }); }
    if (t > 24.46 && t < 25.0) { const [x, y] = P(c.treeCut); this.text('ВЖИК-ВЖИК', x + 20 * s, y - 150 * s + Math.sin(t * 40) * 4 * s, 62 * s, '#ffd21f', { scale: easeOutBack(seg(t, 24.5, 24.65), 2), rot: -0.1 }); }
    if (t > 25.0 && t < 25.35) { const [x, y] = P(c.treeCut); this.burst(x, y, 130 * s, seg(t, 25.0, 25.35), '#ffffff', 'ХРУСТЬ'); }
    if (t > 25.3 && t < 25.75) { const [x, y] = P(V(5.9, L_G + 0.6, -1.4)); this.burst(x, y, 150 * s, seg(t, 25.3, 25.75), '#7ed957', 'ШМЯК!'); }
    // ---- mom rips the door ----
    if (t > 25.98 && t < 26.6) { const [x, y] = Hd(c.mom, 0.3); this.question(x, y, seg(t, 25.98, 26.6), 0.8); }
    if (t > 26.66 && t < 27.3) { const [x, y] = P(c.beamPos); this.callout('БРУС!', x, y, x + 150 * s, y - 330 * s, seg(t, 26.66, 26.9), { size: 70 }); const [hx, hy] = Hd(c.mom, 0.3); this.exclaim(hx, hy, seg(t, 26.7, 26.9), 1.0); }
    if (t > 27.24 && t < 27.85) { const [x, y] = P(V(-0.6, 1.2, -1.9)); this.burst(x, y, 170 * s, seg(t, 27.24, 27.85), '#ff9a3a', 'ХРЯСЬ!'); }
    if (t > 27.6 && t < 28.45) this.stamp('БЕЗ ДВЕРИ', seg(t, 27.6, 28.45), '#e8302a', 0.16, 116);
    // ---- secret bookshelf ----
    if (t > 29.22 && t < 30.0) { const [x, y] = P(V(-0.2, 1.0, -1.875)); this.callout('ВХОД', x, y, x - 160 * s, y - 330 * s, seg(t, 29.25, 29.5), { size: 64 }); }
    if (t > 30.04 && t < 31.25) { const [x, y] = P(c.shelfPos); this.callout('ПОТАЙНОЙ ШКАФ', x, y, x - 40 * s, y - 360 * s, seg(t, 30.05, 30.35), { size: 56 }); }
    if (t > 31.88 && t < 32.5) { const [x, y] = P(c.bookPos); this.callout('ФАЛЬШИВАЯ КНИГА', x, y, x - 90 * s, y - 300 * s, seg(t, 31.9, 32.15), { size: 52, color: '#ff8a8a' }); }
    if (t > 32.46 && t < 33.0) { const [x, y] = P(c.shelfPos); this.burst(x, y, 130 * s, seg(t, 32.46, 33.0), '#ffffff', 'ЩЁЛК'); }
    if (t > 33.7 && t < 35.35) { const k = seg(t, 33.75, 34.1) * (1 - seg(t, 35.15, 35.35)); this.title('КОМНАТА', this.H * 0.1, k, 96, '#ffffff'); this.title('ИСЧЕЗЛА!', this.H * 0.1 + 108 * s, seg(t, 34.26, 34.5) * (1 - seg(t, 35.15, 35.35)), 120, '#ffd21f');
      const [x, y] = Hd(c.mom, 0.3); this.question(x, y, seg(t, 34.0, 35.3), 0.8); }
    // ---- finally ----
    if (t > 35.45 && t < 36.6) { const [x, y] = Hd(c.hero, 0.25); this.speech('НАКОНЕЦ-ТО!', x, y - 10 * s, seg(t, 35.5, 35.7), 54, '#ffd21f'); }
    if (t > 36.64 && t < 38.0) { this.text('GTA 6', this.W / 2, this.H * 0.14, 130 * s, '#ff6ad8', { scale: easeOutBack(seg(t, 36.64, 36.85), 2.2), rot: -0.05 }); }
    if (t > 38.2 && t < 40.12) { const k = seg(t, 38.2, 38.4); this.battery(this.W * 0.78, this.H * 0.5, k, 0, t); if (t > 39.62) this.stamp('0%', seg(t, 39.62, 40.1), '#e8302a', 0.32, 150, 0.12); }
    if (t > 38.8 && t < 40.1) { const [x, y] = Hd(c.hero, 0.3); this.sweat(x - 40 * s, y + 60 * s, (t * 0.9) % 1, -1); }
    // ---- flashback ----
    if (c.fb) { this.rewind(seg(t, 40.14, 40.3) * (t < 40.6 ? 1 : 0), t); this.tag('ПОКА НЕ БЫЛО ДВЕРИ...', seg(t, 40.3, 40.55), '#ffffff', '#5a6a8a', 250);
      if (t > 41.98 && t < 42.7) { const [x, y] = P(V(-0.1, 1.2, -1.875)); this.callout('НЕТ ДВЕРИ', x, y, x + 60 * s, y - 330 * s, seg(t, 41.98, 42.2), { size: 56 }); }
      if (t > 42.72 && t < 43.4) { const k = seg(t, 42.75, 42.95); this.ff(k, t); this.clock(this.W * 0.2, this.H * 0.17, k, (t - 42.7) * 40, 'ВЕСЬ ДЕНЬ'); this.battery(this.W * 0.5, this.H * 0.55 - 0 * s, seg(t, 42.85, 43.0), clamp(1 - seg(t, 42.85, 43.38)), t); }
      if (t > 43.45 && t < 44.15) { const [x, y] = P(V(3.95, 0.4, -2.5)); this.callout('ПОД КРОВАТЬ', x, y, x - 60 * s, y - 330 * s, seg(t, 43.5, 43.75), { size: 56 }); } }
    if (t > T(44.18) && t < 44.35) this.rewind(1, t);
    if (t > 44.55 && t < 45.6) { const [x, y] = Hd(c.bro, -0.1); this.speech('ПРИВЕТ!', x + 30 * s, y - 40 * s, seg(t, 44.6, 44.8), 64, '#ffffff', '#111', -1); }
    if (t > 45.0 && t < 45.9) { const [x, y] = Hd(c.hero, 0.3); this.exclaim(x, y, seg(t, 45.0, 45.2), 1.1); }
    // ---- finale ----
    if (t > 45.58 && t < 47.1) { this.confetti(t, smooth(seg(t, 45.58, 45.8)) * (1 - seg(t, 46.9, 47.1))); this.stamp('ПОЗДРАВЛЯЮ!', seg(t, 45.6, 47.1), '#2a9a4a', 0.15, 104, -0.08); }
    if (t > 47.12) { const k = seg(t, 47.15, 47.5); this.title('ЗАМУРОВАН', this.H * 0.085, k, 120, '#ff4a3a'); this.title('С БРАТОМ', this.H * 0.085 + 118 * s, seg(t, 47.4, 47.75), 96, '#ffffff');
      if (t > 48.2) { const [x, y] = Hd(c.bro, 0.25); this.text('♥', x + 20 * s, y - 20 * s - Math.sin(t * 3) * 10 * s, 90 * s, '#ff4a7a', { scale: easeOutBack(seg(t, 48.2, 48.4), 2) }); const [hx, hy] = Hd(c.hero, 0.3); this.sweat(hx, hy + 40 * s, (t * 0.8) % 1, -1); } }
    this.subtitles(t);
    this.end();
  }
}
const L_G = -3.3;
function T(x) { return x; }
