// Overlay for «Супер Граната СССР»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, "Представь,"], [0.48, "что"], [0.6, "тебе"], [0.76, "нужно"], [1.04, "взорвать"], [1.42, "вражеский"], [1.84, "танк,"], [2.16, "но"], [2.38, "обычные"], [2.76, "гранаты"], [3.12, "не"], [3.38, "могут"], [3.6, "причинить"], [4.06, "вред"], [4.22, "его"], [4.44, "броне."],
  [4.92, "Тогда"], [5.04, "ты"], [5.22, "вспоминаешь,"], [5.68, "как"], [5.86, "действовали"], [6.26, "советские"], [6.68, "солдаты"], [7.06, "во"], [7.22, "время"], [7.42, "Второй"], [7.7, "мировой"], [8.04, "войны."],
  [8.48, "Они"], [8.6, "брали"], [8.9, "ручную"], [9.32, "гранату,"], [9.92, "добавляли"], [10.22, "пластичную"], [10.7, "взрывчатку"], [11.32, "и"], [11.48, "с"], [11.58, "её"], [11.72, "помощью"], [12.12, "лепили"], [12.54, "ещё"], [12.74, "пару"], [13.0, "обычных"], [13.6, "гранат."],
  [13.98, "Тогда"], [14.18, "у"], [14.26, "них"], [14.42, "получалась"], [14.84, "усиленная"], [15.48, "суперграната."], [16.4, "И"], [16.54, "когда"], [16.68, "они"], [16.84, "вырывали"], [17.22, "чеку"], [17.56, "и"], [17.68, "бросали"], [18.04, "гранату"], [18.44, "во"], [18.58, "вражеский"], [19.0, "танк,"],
  [19.34, "она"], [19.48, "наносила"], [20.02, "огромный"], [20.62, "урон,"], [20.92, "поражая"], [21.22, "даже"], [21.56, "самые"], [21.7, "защищённые"], [22.3, "танки"], [22.62, "противников."],
  [23.36, "Такая"], [23.52, "суперграната"], [24.18, "могла"], [24.48, "нанести"], [24.78, "урон,"], [25.24, "сопоставимый"], [25.78, "выстрелу"], [26.34, "из"], [26.48, "целого"], [26.76, "пехотного"], [27.2, "оружия."], [27.86, "Буду"], [27.98, "рад"], [28.14, "подписке."]];
const KEY = new Set(['взорвать', 'танк,', 'обычные', 'гранаты', 'вред', 'броне.', 'вспоминаешь,', 'советские', 'солдаты', 'Второй', 'мировой', 'войны.', 'ручную', 'гранату,', 'пластичную', 'взрывчатку', 'лепили', 'пару', 'гранат.',
  'усиленная', 'суперграната.', 'вырывали', 'чеку', 'бросали', 'огромный', 'урон,', 'защищённые', 'танки', 'суперграната', 'сопоставимый', 'выстрелу', 'пехотного', 'оружия.', 'подписке.']);

export class GrenadeHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 29.6, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,]+$/, '');
    this.text(disp, this.W / 2, this.H * this.subY, S, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.88)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  tag(str, k, col = '#ffffff', bg = '#e8302a', y = 300, x = 44) {
    if (k <= 0) return; const g = this.g, s = this.s, S = 52 * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x * s + w / 2, y * s); g.rotate(-0.05); g.scale(sc, sc); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  // game-like health bar above a tank
  hp(x, y, k, v, label, t, hit = 0) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const sh = hit > 0 ? Math.sin(t * 70) * 10 * hit : 0;
    g.save(); g.translate(x + sh * s, y); g.scale(sc * s, sc * s); const w = 340, h = 46;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 5, -h / 2 + 7, w, h, 14); g.fill();
    g.fillStyle = '#2a2a2a'; g.strokeStyle = '#111'; g.lineWidth = 7; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 14); g.fill(); g.stroke();
    const col = v > 0.6 ? '#5ed34a' : v > 0.25 ? '#ffd21f' : '#ff3a2a'; if (v > 0.002) { g.fillStyle = col; g.beginPath(); g.roundRect(-w / 2 + 7, -h / 2 + 7, (w - 14) * clamp(v), h - 14, 9); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-w / 2 + 12, -h / 2 + 10, (w - 24) * clamp(v), 6); }
    g.fillStyle = '#fff'; g.font = '800 30px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = '#111'; const pct = Math.round(v * 100) + '%'; g.strokeText(pct, 0, 2); g.fillText(pct, 0, 2);
    g.restore(); this.text(label, x + sh * s, y - 54 * s * sc, 40 * s, '#ffffff', { scale: sc });
  }
  dmg(str, x, y, k, col = '#ff3a2a', size = 90) { if (k <= 0 || k >= 1) return; const a = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1; this.text(str, x, y - easeOut(k) * 110 * this.s, size * this.s, col, { scale: easeOutBack(clamp(k * 5), 2.5), alpha: a, rot: -0.08 }); }
  bar(x, y, k, v, label, col) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-190 + 6, -40 + 8, 380, 80, 40); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-190, -40, 380, 80, 40); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.roundRect(-176, -26, Math.max(28, 352 * clamp(v)), 52, 26); g.fill(); g.restore(); this.text(label, x, y - 78 * s * sc, 50 * s, '#ffffff', { scale: sc }); }
  thought(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 2.5), 2);
    g.save(); g.translate(x, y); g.scale(sc * s, sc * s); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 7;
    for (const [dx, dy, r] of [[-60, 130, 14], [-30, 95, 22]]) { g.beginPath(); g.arc(dx, dy, r, 0, 7); g.fill(); g.stroke(); }
    g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; g.arc(Math.cos(a) * 95, Math.sin(a) * 55, 42, a - 1.4, a + 1.4); } g.closePath(); g.fill(); g.stroke(); g.restore();
    this.text('1941', x, y + 4 * s, 66 * s * sc, '#d82a2a', { stroke: 0.14, scale: 1, rot: Math.sin(t * 3) * 0.05 }); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); };
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const onScreen = (q) => q[2] < 1 && q[0] > -200 && q[0] < W + 200 && q[1] > -200 && q[1] < Hh + 200;
    const sgP = () => { c.SG.updateMatrixWorld(true); return P(c.SG.getWorldPosition(V(0, 0, 0))); };
    // ---- hook title ----
    { const k = win(0.05, 2.15); if (k > 0) { this.text('СУПЕРГРАНАТА', W / 2, Hh * 0.09, 100 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 2.5), 2), stroke: 0.17 }); this.text('СССР', W / 2, Hh * 0.09 + 100 * s, 92 * s, '#ff4a3a', { scale: easeOutBack(clamp(k * 2.5 - 0.3), 2), stroke: 0.17 }); } }
    // ---- tank HP bars ----
    { const top1 = P(c.tank1.localToWorld(V(-0.2, 2.6, 0))); const k = Math.max(win(1.42, 4.6, 0.3), win(18.9, 20.95, 0.3)); const v = t < 3.15 ? 1 : t < 19.45 ? 0.99 : lerp(0.99, 0, easeOut(seg(t, 19.45, 20.1)));
      if (k > 0 && onScreen(top1)) this.hp(top1[0], Math.max(top1[1], 170 * s), k, v, 'ВРАЖЕСКИЙ ТАНК', t, t > 19.45 && t < 20.2 ? 1 - seg(t, 19.45, 20.2) : t > 3.1 && t < 3.4 ? 0.4 : 0);
      if (onScreen(top1)) { this.dmg('-1', top1[0] + 120 * s, top1[1] + 30 * s, seg(t, 3.15, 4.3), '#dddddd', 70); this.dmg('-9999', top1[0], top1[1] + 40 * s, seg(t, 19.5, 21.0), '#ff3a2a', 120); }
      if (t > 19.6 && t < 21.0) this.text('КРИТ!', W * 0.72, Hh * 0.2, 70 * s, '#ffd21f', { scale: easeOutBack(seg(t, 19.6, 19.85), 3), rot: 0.12, alpha: 1 - seg(t, 20.7, 21.0) });
      const top2 = P(c.tank2.localToWorld(V(-0.1, 2.7, 0))); const k2 = win(21.0, 23.3); const v2 = t < 22.35 ? 1 : lerp(1, 0, easeOut(seg(t, 22.35, 22.9)));
      if (k2 > 0 && onScreen(top2)) this.hp(top2[0], Math.max(top2[1], 170 * s), k2, v2, 'ТЯЖЁЛЫЙ ТАНК', t, t > 22.35 && t < 23.0 ? 1 - seg(t, 22.35, 23.0) : 0);
      if (onScreen(top2)) this.dmg('-9999', top2[0], top2[1] + 40 * s, seg(t, 22.4, 23.4), '#ff3a2a', 110); }
    // ---- hook: bounce, harmless blast ----
    if (t > 2.38 && t < 3.0) { const [x, y] = P(V(0.65, 1.1, c.tank1.position.z + 2.2)); this.burst(x, y, 140 * s, seg(t, 2.38, 2.95), '#ffffff', 'ДЗЫНЬ!'); }
    { const k = win(3.55, 4.9); if (k > 0) this.stamp('НЕ ПРОБИЛ!', k, '#e8302a', 0.3, 110, -0.1); }
    if (t > 3.6 && t < 4.5) { const [x, y] = Hd(c.hero, 0.35); this.sweat(x, y, t * 2, -1); }
    // ---- remembering ----
    { const k = win(5.0, 5.85, 0.15); if (k > 0) { const [x, y] = Hd(c.hero, 0.5); this.thought(x + 110 * s, y - 120 * s, k, t); } }
    { const k = win(5.86, 7.4); if (k > 0) this.title('СОВЕТСКИЕ СОЛДАТЫ', Hh * 0.12, k, 80, '#f4e2b0'); }
    { const k = win(7.42, 8.45); if (k > 0) { this.title('1941–1945', Hh * 0.12, k, 110, '#f4e2b0'); } }
    if (c.sep > 0.5) this.tag('ВТОРАЯ МИРОВАЯ', c.sep * (t > 7.4 ? 1 : 0), '#f4e2b0', '#6a4a2a', 1700, 60);
    // ---- crafting ----
    { const k = win(8.9, 9.95); if (k > 0) { const [x, y] = sgP(); this.callout('РУЧНАЯ ГРАНАТА', x, y, x - 120 * s, y - 330 * s, k, { size: 44 }); } }
    { const k = win(10.22, 11.95); if (k > 0) { const [x, y] = t < 10.7 ? P(V(0.62, -0.3, -1.17)) : P(c.ballW); this.callout('ПЛАСТИЧНАЯ ВЗРЫВЧАТКА', x, y, W * 0.5, Hh * 0.2, k, { size: 42, color: '#ffe8a8' }); } }
    if (t > 11.0 && t < 11.9) { const [x, y] = P(c.ballW); this.text('ЛЕПИМ!', x + 150 * s, y - 120 * s, 54 * s, '#ffffff', { scale: easeOutBack(seg(t, 11.0, 11.2), 2), rot: Math.sin(t * 9) * 0.08, alpha: 1 - seg(t, 11.7, 11.9) }); }
    for (const [t0, dx] of [[12.5, -1], [12.9, 0], [13.3, 1]]) if (t > t0 && t < t0 + 0.9) { const [x, y] = P(c.ballW); this.dmg('+1', x + dx * 110 * s, y - 40 * s, seg(t, t0, t0 + 0.9), '#7ed957', 80); }
    { const k = win(13.35, 14.2); if (k > 0) { const [x, y] = P(c.ballW); this.text('×3', x, y - 200 * s, 120 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2.5), rot: -0.08 }); } }
    { const k = win(14.84, 16.35); if (k > 0) { const v = lerp(0.33, 1, easeOut(seg(t, 14.9, 15.6))); this.bar(W / 2, Hh * 0.13, k, v, 'МОЩНОСТЬ', v > 0.9 ? '#ff3a2a' : '#ffd21f'); } }
    { const k = win(15.48, 16.4); if (k > 0) this.title('СУПЕРГРАНАТА!', Hh * 0.24, k, 96, '#ffd21f'); }
    if (t > 14.8 && t < 16.35) { const [x, y] = P(c.ballW); for (let i = 0; i < 5; i++) { const a = t * 2.2 + i * 1.256; const kk = Math.sin(((t * 1.3 + i * 0.2) % 1) * Math.PI); this.star(x + Math.cos(a) * 150 * s, y + Math.sin(a) * 90 * s, 26 * s * kk, '#ffd21f'); } }
    // ---- pin, throw, stick, boom ----
    { const k = win(16.95, 17.65); if (k > 0) { const [x, y] = P(c.pullW); this.callout('ЧЕКА', x, y, x - 260 * s, y - 220 * s, k, { size: 44 }); } }
    if (t > 17.25 && t < 17.8) { const [x, y] = sgP(); this.text('ДЗИНЬ', x - 180 * s, y - 60 * s, 46 * s, '#ffffff', { alpha: 1 - seg(t, 17.6, 17.8), rot: -0.15, scale: easeOutBack(seg(t, 17.25, 17.4), 2) }); }
    { const k = win(19.0, 19.42, 0.05); if (k > 0) { const [x, y] = sgP(); this.callout('ПРИЛИПЛА!', x, y, x - 160 * s, y - 260 * s, k, { size: 44, color: '#ffe8a8' }); } }
    if (t > 19.4 && t < 20.3) { const [x, y] = P(V(1.1, 1.8, -9.6)); this.burst(x, y, 260 * s, seg(t, 19.4, 20.25), '#ffd21f', 'БА-БАХ!'); }
    // ---- heavy tank ----
    { const k = win(21.45, 22.3, 0.1); if (k > 0) { const [x, y] = P(c.tank2.localToWorld(V(1.2, 1.25, 1.0))); this.callout('САМАЯ ТОЛСТАЯ БРОНЯ', x, y, W * 0.5, Hh * 0.17, k, { size: 42 }); } }
    if (t > 22.32 && t < 23.1) { const [x, y] = P(c.P1b); this.burst(x, y, 230 * s, seg(t, 22.32, 23.05), '#ff8a3a', 'БУМ!'); }
    { const k = win(22.65, 23.35, 0.1); if (k > 0) this.stamp('ПРОБИТ!', k, '#2a9a3a', 0.3, 110, -0.1); }
    // ---- comparison ----
    { const k = win(23.7, 27.6); if (k > 0) { const [x, y] = sgP(); this.callout('СУПЕРГРАНАТА', x, y, x + 60 * s, y - 230 * s, k, { size: 40 }); } }
    { const k = win(24.25, 27.6); if (k > 0) { c.cannon.updateMatrixWorld(true); const [x, y] = P(c.cannon.localToWorld(V(0, 1.3, 0))); this.callout('ПУШКА', x, y, x - 30 * s, y - 230 * s, k, { size: 40, color: '#9adcff' }); } }
    { const k = win(25.24, 27.6); if (k > 0) { const a = sgP(); c.cannon.updateMatrixWorld(true); const b = P(c.cannon.localToWorld(V(0, 1.3, 0))); this.text('=', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 260 * s, 170 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 3), stroke: 0.14 }); } }
    if (t > 25.8 && t < 26.55) { c.cannon.updateMatrixWorld(true); const [x, y] = P(c.cannon.localToWorld(V(0, 0.9, 2.4))); this.burst(x, y, 160 * s, seg(t, 25.8, 26.5), '#ffffff', 'БАХ!'); }
    { const k = win(26.3, 27.75); if (k > 0) this.title('ВЫСТРЕЛ ПУШКИ', Hh * 0.11, k, 84, '#ffd21f', 'В ОДНОЙ ГРАНАТЕ'); }
    // ---- outro ----
    if (t > 28.0 && t < 29.4) { const [x, y] = Hd(c.hero, 0.2); for (let i = 0; i < 3; i++) { const kk = Math.sin(seg(t, 28.0 + i * 0.25, 29.0 + i * 0.25) * Math.PI); if (kk > 0) this.star(x + (i - 1) * 140 * s, y - 60 * s - (i % 2) * 50 * s, 30 * s * kk, '#ffd21f'); } }
    this.subtitles(t); this.end();
  }
}
