// Overlay for «Битва снайперов»: one-word subtitles, scope reticles, callouts, stamps, map pins.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, 'Представь,'], [0.52, 'что'], [0.64, 'тебе'], [0.8, 'нужно'], [1.06, 'перехитрить'], [1.58, 'лучшего'], [2.02, 'снайпера,'], [2.64, 'который'], [2.72, 'никогда'], [3.1, 'не'], [3.36, 'промахивается.'],
  [4.12, 'Сначала'], [4.28, 'ты'], [4.5, 'пробуешь'], [4.78, 'просто'], [5.08, 'замаскироваться,'], [5.8, 'надеваешь'], [6.1, 'маск-халат'], [6.54, 'и'], [6.68, 'ложишься'], [7.18, 'в'], [7.32, 'траву.'],
  [7.66, 'Но'], [7.78, 'стоит'], [8.02, 'тебе'], [8.24, 'открыть'], [8.64, 'линзу'], [8.98, 'прицела,'], [9.36, 'как'], [9.5, 'солнце'], [9.84, 'даёт'], [10.04, 'блик.'],
  [10.46, 'Враг'], [10.68, 'замечает'], [11.1, 'его'], [11.22, 'и'], [11.38, 'стреляет'], [11.74, 'первым.'], [12.2, 'Значит,'], [12.74, 'нужна'], [12.94, 'другая'], [13.24, 'тактика.'],
  [13.74, 'Теперь'], [14.02, 'ты'], [14.2, 'прячешься'], [14.58, 'за'], [14.74, 'огромным'], [15.14, 'камнем,'], [15.56, 'надеваешь'], [15.86, 'каску'], [16.16, 'на'], [16.34, 'палку'], [16.62, 'и'], [16.8, 'высовываешь'], [17.42, 'её,'], [17.6, 'чтобы'], [17.78, 'отвлечь'], [18.08, 'противника.'],
  [18.68, 'Но'], [18.82, 'снайпер'], [19.16, 'видел'], [19.42, 'этот'], [19.64, 'трюк'], [19.88, 'сотни'], [20.18, 'раз.'],
  [20.56, 'Поэтому'], [20.82, 'он'], [20.98, 'не'], [21.18, 'стреляет,'], [21.64, 'а'], [21.7, 'лишь'], [21.84, 'тихо'], [22.08, 'меняет'], [22.3, 'позицию'], [22.76, 'и'], [22.96, 'бьёт'], [23.26, 'тебе'], [23.46, 'в'], [23.62, 'спину.'],
  [23.9, 'Кажется,'], [24.44, 'что'], [24.62, 'этого'], [24.74, 'снайпера'], [25.22, 'невозможно'], [25.88, 'победить.'],
  [26.34, 'Но'], [26.56, 'внезапно'], [27.0, 'к'], [27.06, 'тебе'], [27.26, 'приходит'], [27.68, 'гениальная'], [28.2, 'мысль.'],
  [28.6, 'Ты'], [28.72, 'роешь'], [29.0, 'яму-обманку,'], [29.75, 'наверх'], [30.14, 'кладёшь'], [30.5, 'манекен,'], [30.9, 'одетый'], [31.28, 'точь-в-точь,'], [31.86, 'как'], [31.94, 'ты.'],
  [32.3, 'А'], [32.4, 'ему'], [32.48, 'в'], [32.64, 'руки'], [32.74, 'даёшь'], [33.08, 'бинокль,'], [33.68, 'который'], [33.8, 'бликует'], [34.3, 'в'], [34.5, 'два'], [34.66, 'раза'], [34.88, 'сильнее'], [35.28, 'прицела.'],
  [35.88, 'В'], [35.96, 'это'], [36.04, 'время'], [36.28, 'сам'], [36.48, 'забираешься'], [37.04, 'в'], [37.2, 'нору'], [37.42, 'под'], [37.56, 'ним'], [37.72, 'и'], [37.92, 'прячешься'], [38.36, 'в'], [38.48, 'траве.'],
  [38.86, 'Снаружи'], [39.3, 'видны'], [39.52, 'только'], [39.82, 'твои'], [40.16, 'ноги,'], [40.62, 'которыми'], [40.82, 'ты'], [40.96, 'специально'], [41.38, 'шевелишь,'], [41.96, 'делая'], [42.12, 'вид,'], [42.32, 'что'], [42.44, 'это'], [42.74, 'ноги'], [43.02, 'манекена.'],
  [43.64, 'И'], [43.78, 'когда'], [44.02, 'вражеский'], [44.5, 'снайпер'], [44.8, 'видит'], [45.1, 'блики'], [45.38, 'и'], [45.52, 'движения,'], [46.02, 'он'], [46.16, 'сразу'], [46.44, 'же'], [46.66, 'стреляет.'],
  [47.12, 'Ты'], [47.26, 'замечаешь'], [47.64, 'вспышку'], [48.06, 'выстрела'], [48.44, 'и'], [48.64, 'открываешь'], [49.0, 'ответный'], [49.32, 'огонь.'],
  [49.88, 'Поздравляю!'], [50.44, 'Ты'], [50.62, 'перехитрил'], [51.06, 'лучшего'], [51.42, 'снайпера.']];
const KEY = new Set(['перехитрить', 'лучшего', 'снайпера,', 'никогда', 'промахивается.', 'замаскироваться,', 'маск-халат', 'траву.', 'линзу', 'прицела,', 'солнце', 'блик.', 'Враг', 'стреляет', 'первым.', 'другая', 'тактика.',
  'огромным', 'камнем,', 'каску', 'палку', 'отвлечь', 'видел', 'трюк', 'сотни', 'тихо', 'позицию', 'спину.', 'невозможно', 'победить.', 'внезапно', 'гениальная', 'мысль.', 'яму-обманку,', 'манекен,', 'точь-в-точь,',
  'бинокль,', 'бликует', 'два', 'раза', 'нору', 'ноги,', 'шевелишь,', 'манекена.', 'блики', 'движения,', 'сразу', 'стреляет.', 'вспышку', 'выстрела', 'ответный', 'огонь.', 'Поздравляю!', 'перехитрил', 'снайпера.']);

export class SniperHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 53.0, subY: 0.79 }); }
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
  tag(str, k, col = '#ffffff', bg = '#e8302a', x = 0, y = 0, size = 52) {
    if (k <= 0) return; const g = this.g, s = this.s, S = size * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x, y); g.rotate(-0.05); g.scale(sc, sc); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  // telescopic sight: black mask with a round window, reticle; style 'enemy' (red) or 'hero' (black + green)
  scope(t, k, style = 'enemy', lock = 0) {
    if (k <= 0) return; const g = this.g, W = this.W, H = this.H, s = this.s; const cx = W / 2, cy = H * 0.44; const r = W * 0.47 * lerp(0.75, 1, easeOut(clamp(k * 1.5)));
    if (!this.mask) { this.mask = document.createElement('canvas'); this.mask.width = W; this.mask.height = H; } const mg = this.mask.getContext('2d');
    mg.globalCompositeOperation = 'source-over'; mg.clearRect(0, 0, W, H); mg.fillStyle = '#05070a'; mg.fillRect(0, 0, W, H); mg.globalCompositeOperation = 'destination-out'; mg.beginPath(); mg.arc(cx, cy, r, 0, Math.PI * 2); mg.fill(); mg.globalCompositeOperation = 'source-over';
    g.save(); g.globalAlpha = clamp(k * 4); g.drawImage(this.mask, 0, 0);
    const rg = g.createRadialGradient(cx, cy, r * 0.72, cx, cy, r); rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,0.75)'); g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    const col = style === 'enemy' ? '#ff2a1a' : '#111111'; const col2 = style === 'enemy' ? 'rgba(20,0,0,0.9)' : 'rgba(0,0,0,0.9)';
    // thick posts
    g.fillStyle = col2; const pw = 10 * s; for (const [x, y, w, h] of [[cx - r, cy - pw / 2, r * 0.62, pw], [cx + r * 0.38, cy - pw / 2, r * 0.62, pw], [cx - pw / 2, cy + r * 0.38, pw, r * 0.62]]) g.fillRect(x, y, w, h);
    // thin cross + mil dots
    g.strokeStyle = col2; g.lineWidth = 2.5 * s; g.beginPath(); g.moveTo(cx - r * 0.38, cy); g.lineTo(cx + r * 0.38, cy); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r * 0.38); g.stroke();
    g.fillStyle = col2; for (let i = -4; i <= 4; i++) { if (!i) continue; g.beginPath(); g.arc(cx + i * r * 0.085, cy, 3.5 * s, 0, 7); g.fill(); g.beginPath(); g.arc(cx, cy + i * r * 0.085, 3.5 * s, 0, 7); g.fill(); }
    // centre dot / chevron
    g.fillStyle = col; g.beginPath(); g.arc(cx, cy, 7 * s, 0, 7); g.fill();
    if (style === 'enemy') { g.strokeStyle = col; g.lineWidth = 4 * s; g.beginPath(); g.arc(cx, cy, r * 0.16, 0, 7); g.stroke(); }
    // rim
    g.strokeStyle = '#111'; g.lineWidth = 20 * s; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 10 * s; g.beginPath(); g.arc(cx, cy, r * 0.93, -2.5, -1.8); g.stroke();
    g.restore();
    // range / lock readouts
    this.text(style === 'enemy' ? '● ВРАГ' : '● ТЫ', W * 0.08, H * 0.09, 44 * s, style === 'enemy' ? '#ff4a3a' : '#7ed957', { align: 'left', alpha: k * (Math.sin(t * 6) > 0 ? 1 : 0.5) });
    if (lock > 0) { const L = r * 0.3 * lerp(1.8, 1, easeOut(clamp(lock * 3))); g.save(); g.globalAlpha = clamp(lock * 4); g.strokeStyle = '#ff2a1a'; g.lineWidth = 7 * s; g.lineCap = 'round';
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.moveTo(cx + sx * L, cy + sy * L * 0.55); g.lineTo(cx + sx * L, cy + sy * L); g.lineTo(cx + sx * L * 0.55, cy + sy * L); g.stroke(); } g.restore(); }
  }
  pin(x, y, label, col, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-34, -40, -34, -86, 0, -86); g.bezierCurveTo(34, -86, 34, -40, 0, 0); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -58, 13, 0, 7); g.fill(); g.stroke(); g.restore();
    this.text(label, x, y - 120 * s * sc, 48 * s, '#ffffff', { scale: sc }); }
  meter(x, y, k, v, label, col) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-190 + 6, -36 + 8, 380, 72, 36); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(-190, -36, 380, 72, 36); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.roundRect(-176, -22, Math.max(28, 352 * clamp(v)), 44, 22); g.fill(); g.restore(); this.text(label, x, y - 72 * s * sc, 48 * s, '#ffffff', { scale: sc }); }
  bulbIcon(x, y, k) { if (k <= 0) return; this.text('ИДЕЯ!', x, y, 96 * this.s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2.5), rot: -0.08 }); }
  zzz(x, y, t, k) { if (k <= 0) return; for (let i = 0; i < 3; i++) { const u = (t * 0.9 + i / 3) % 1; this.text('Z', x + u * 60 * this.s, y - u * 110 * this.s, (36 + i * 10) * this.s, '#ffffff', { alpha: k * Math.sin(u * Math.PI), rot: 0.2 }); } }
  equals(x, y, k) { if (k <= 0) return; this.text('=', x, y, 140 * this.s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2.5) }); }
  glintCompare(x, y, k, t) { if (k <= 0) return; const s = this.s; const sc = easeOutBack(clamp(k * 3), 2); const g = this.g;
    g.save(); g.translate(x, y); g.scale(sc, sc); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-300 * s + 6 * s, -110 * s + 8 * s, 600 * s, 220 * s, 34 * s); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.beginPath(); g.roundRect(-300 * s, -110 * s, 600 * s, 220 * s, 34 * s); g.fill(); g.stroke(); g.restore();
    const pul = 1 + Math.sin(t * 10) * 0.08; this.star(x - 150 * s * sc, y - 20 * s * sc, 34 * s * sc * pul, '#ffd21f'); this.star(x + 150 * s * sc, y - 20 * s * sc, 70 * s * sc * pul, '#ffd21f');
    this.text('ПРИЦЕЛ', x - 150 * s * sc, y + 62 * s * sc, 36 * s * sc, '#111', { stroke: 0, shadow: false }); this.text('БИНОКЛЬ', x + 150 * s * sc, y + 62 * s * sc, 36 * s * sc, '#111', { stroke: 0, shadow: false });
    this.text('<', x, y - 20 * s * sc, 90 * s * sc, '#e8302a', { stroke: 0.12 }); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const W = this.W, Hh = this.H; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const ts = c.ts;
    const Hd = (ch, up = 0.3) => { ch.group.updateMatrixWorld(true); const v = ch.head.getWorldPosition(V(0, 0, 0)); v.y += (0.3 + up) * ch.group.scale.y; return P(v); };
    const W0 = (o, x = 0, y = 0, z = 0) => { o.updateMatrixWorld(true); return P(o.localToWorld(V(x, y, z))); };
    const win = (a, b, fade = 0.25) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - fade, b)));
    const onScr = (p) => p[2] < 1 && p[0] > -200 && p[0] < W + 200 && p[1] > -200 && p[1] < Hh + 200;
    // ---- scopes ----
    if (c.scopeE) { const lock = t < 1 ? seg(t, 0.62, 0.9) : t > 10.5 && t < 11.6 ? seg(t, 10.85, 11.1) : t > 44.8 && t < 46.9 ? seg(t, 45.5, 45.8) : 0; const a = t < 1 ? 0 : t < 11.6 ? 10.5 : t < 19.7 ? 18.68 : 44.8; this.scope(t, t < 1 ? 1 : seg(t, a, a + 0.12), 'enemy', lock); }
    if (c.scopeH) this.scope(t, seg(t, 47.12, 47.24), 'hero', seg(t, 47.75, 48.0));
    // ---- hook ----
    { const k = win(0.0, 1.0, 0.12); if (k > 0) { const sc = easeOutBack(clamp(t * 3 + 0.4), 2); this.text('КАК ПЕРЕХИТРИТЬ', W / 2, Hh * 0.1, 80 * s, '#ffffff', { scale: sc, stroke: 0.17 }); this.text('СНАЙПЕРА?!', W / 2, Hh * 0.1 + 92 * s, 96 * s, '#ffd21f', { scale: easeOutBack(clamp(t * 3 + 0.1), 2), stroke: 0.17 }); } }
    if (t > 0.55 && t < 1.0) { const [x, y] = Hd(c.hero, 0.55); if (onScr([x, y, 0])) { this.exclaim(x, y, seg(t, 0.55, 0.8), 0.9); this.sweat(x, y + 120 * s, t * 2, 1); } }
    if (t > 0.62 && t < 1.0) this.text('ЦЕЛЬ ЗАХВАЧЕНА', W / 2, Hh * 0.7, 50 * s, '#ff4a3a', { alpha: Math.sin(t * 30) > -0.3 ? 1 : 0.3, scale: easeOutBack(seg(t, 0.62, 0.75), 2) });
    { const k = win(1.5, 2.65); if (k > 0) { const [x, y] = Hd(c.enemy, 0.5); this.callout('ЛУЧШИЙ СНАЙПЕР', x, y, W * 0.5, Hh * 0.16, k, { size: 50 }); for (let i = 0; i < 3; i++) { const kk = easeOutBack(seg(t, 1.75 + i * 0.1, 2.0 + i * 0.1), 2.5); if (kk > 0) this.star(W * (0.38 + i * 0.12), Hh * 0.095, 36 * s * kk, '#ffd21f'); } } }
    { const k = win(2.7, 4.1); if (k > 0) { const n = [2.8, 3.15, 3.5].filter((x) => t > x + 0.05).length; this.meter(W / 2, Hh * 0.13, k, n / 3, `ПОПАДАНИЙ: ${n}/3`, '#7ed957'); }
      c.bottles.forEach((b, i) => { const t0 = [2.8, 3.15, 3.5][i]; if (t > t0 && t < t0 + 0.5) { const [x, y] = P(b.position.clone().add(V(0, 0.2, 0))); this.burst(x, y, 90 * s, seg(t, t0, t0 + 0.5), '#ffffff', 'ДЗЫНЬ'); } }); }
    { const k = win(3.36, 4.15); if (k > 0) this.stamp('ПРОМАХОВ: 0', k, '#e8302a', 0.28, 80, -0.08); }
    // ---- plan A ----
    { const k = win(4.15, 5.75); if (k > 0) { const [x, y] = Hd(c.hero, 0.3); this.question(x + 40 * s, y, seg(t, 4.5, 5.7), 1); this.tag('ПЛАН А', k, '#111', '#ffd21f', W * 0.5, Hh * 0.1, 64); } }
    if (t > 5.8 && t < 6.4) { const [x, y] = Hd(c.hero, -0.2); this.burst(x, y + 60 * s, 170 * s, seg(t, 5.8, 6.4), '#d8f0b0', 'ВЖУХ!'); }
    { const k = win(6.1, 7.6); if (k > 0) { const [x, y] = Hd(c.hero, -0.4); this.callout('МАСК-ХАЛАТ', x + 60 * s, y + 160 * s, W * 0.72, Hh * 0.17, k, { size: 46 }); } }
    { const k = win(7.32, 8.2); if (k > 0) this.meter(W / 2, Hh * 0.13, k, lerp(0.3, 1, smooth(seg(t, 7.32, 7.8))), 'МАСКИРОВКА', '#7ed957'); }
    { const k = win(8.6, 9.4); if (k > 0) { const [x, y] = W0(c.hRifle.userData.lens); this.callout('ЛИНЗА', x, y, x - 120 * s, y - 260 * s, k, { size: 46 }); } }
    { const k = win(9.5, 9.9); if (k > 0) this.tag('СОЛНЦЕ', k, '#111', '#ffd21f', W * 0.5, Hh * 0.16, 64); }
    { const k = win(10.0, 10.5); if (k > 0) { const [x, y] = W0(c.hRifle.userData.lens); this.text('БЛИК!', x - 30 * s, y - 230 * s, 120 * s, '#ffd21f', { scale: easeOutBack(seg(t, 10.0, 10.15), 2.5), rot: -0.1 }); } }
    if (t > 10.55 && t < 11.4) this.text('ВИЖУ БЛИК', W / 2, Hh * 0.7, 52 * s, '#ff4a3a', { scale: easeOutBack(seg(t, 10.55, 10.7), 2) });
    if (t > 11.7 && t < 12.3) { const [x, y] = P(V(0.9, 0.5, -0.2)); this.burst(x, y, 170 * s, seg(t, 11.7, 12.3), '#ffd21f', 'БАХ!'); }
    if (t > 11.95 && t < 13.65) { const [x, y] = Hd(c.hero, 0.0); this.dizzy(x, y - 30 * s, t, seg(t, 11.95, 12.2)); }
    { const k = win(12.2, 13.7); if (k > 0) this.stamp('ПРОВАЛ!', k, '#e8302a', 0.2, 120, -0.12); }
    { const k = win(12.74, 13.75); if (k > 0) this.title('ПЛАН Б', Hh * 0.34, k, 120, '#ffd21f'); }
    // ---- plan B ----
    { const k = win(14.74, 15.55); if (k > 0) { const [x, y] = P(V(-5.0, 1.5, -1.5)); this.callout('ОГРОМНЫЙ КАМЕНЬ', x, y, W * 0.55, Hh * 0.16, k, { size: 46 }); } }
    { const k = win(15.86, 16.75); if (k > 0) { const [x, y] = W0(c.stick.userData.helmet, 0, 0.25, 0); this.callout('КАСКА', x, y, x + 200 * s, y - 180 * s, k, { size: 46 }); } }
    { const k = win(17.6, 18.65); if (k > 0) { const [x, y] = W0(c.stick.userData.helmet, 0, 0.25, 0); this.callout('ПРИМАНКА', x, y, W * 0.68, Hh * 0.13, k, { size: 50 }); } }
    if (t > 17.6 && t < 18.65) { const [x, y] = Hd(c.hero, 0.2); this.text('ХЕ-ХЕ', x - 60 * s, y, 50 * s, '#ffffff', { alpha: win(17.6, 18.65), rot: -0.15 }); }
    { const k = win(19.0, 19.62, 0.1); if (k > 0) { this.text('ЭТОТ ТРЮК?', W / 2, Hh * 0.7, 56 * s, '#ff4a3a', { scale: easeOutBack(clamp(k * 3), 2) }); } }
    { const k = win(19.85, 20.7); if (k > 0) { this.counter(W * 0.72, Hh * 0.2, k, '100', 130); this.stamp('СТАРЫЙ ТРЮК', k, '#e8302a', 0.12, 76, -0.08); } }
    if (t > 19.65 && t < 20.45) { const [x, y] = Hd(c.enemy, 0.3); this.zzz(x + 40 * s, y, t, win(19.65, 20.45)); }
    { const k = win(20.98, 21.6); if (k > 0) { const [x, y] = Hd(c.enemy, 0.4); this.text('НЕ-А', x, y, 72 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2), rot: Math.sin(t * 9) * 0.15 }); } }
    if (c.map) { const k = win(21.55, 22.95, 0.1);
      const pts = []; for (let i = 0; i <= 24; i++) { const p = c.pathAt(i / 24); pts.push(P(p)); } const u = smooth(seg(t, 21.55, 22.9)); const n = Math.max(2, Math.ceil(u * 24) + 1); this.arrowDashed(pts.slice(0, n).map((p) => [p[0], p[1]]), t * 2, k, '#ff4a3a');
      const [hx, hy] = P(V(c.HR.x, 0, c.HR.z)); this.pin(hx, hy, 'ТЫ', '#7ed957', k); const ep = c.enemy.group.position; const [ex, ey] = P(V(ep.x, ep.y, ep.z)); this.pin(ex, ey, 'ВРАГ', '#ff4a3a', k);
      const [rx, ry] = P(V(-5.6, 1.5, -1.6)); this.callout('КАМЕНЬ', rx, ry, rx + 160 * s, ry + 40 * s, k, { size: 34, dot: false });
      this.tag('ТИХО МЕНЯЕТ ПОЗИЦИЮ', k, '#ffffff', '#2a3a8a', W / 2, Hh * 0.12, 50); }
    if (t > 22.9 && t < 23.35) { const [x, y] = Hd(c.enemy, 0.3); this.text('ТСС…', x - 70 * s, y, 56 * s, '#ffffff', { scale: easeOutBack(seg(t, 22.9, 23.05), 2) }); }
    if (t > 23.42 && t < 24.0) { const [x, y] = P(V(c.HR.x - 0.2, 0.8, c.HR.z)); this.burst(x, y, 170 * s, seg(t, 23.42, 24.0), '#ffd21f', 'БАХ!'); }
    { const k = win(23.55, 24.05, 0.1); if (k > 0) this.stamp('ПРОВАЛ ×2', k, '#e8302a', 0.2, 110, -0.1); }
    { const k = win(24.15, 25.2); if (k > 0) this.title('НЕПОБЕДИМ?', Hh * 0.12, k, 100, '#ff4a3a'); }
    // ---- idea ----
    if (t > 25.3 && t < 26.5) { const [x, y] = Hd(c.hero, 0.2); this.sweat(x, y + 40 * s, t * 2, 1); }
    { const k = win(25.9, 26.6); if (k > 0) { for (let i = 0; i < 3; i++) this.text('…', W * (0.3 + i * 0.2), Hh * 0.15, 80 * s, '#ffffff', { alpha: k * clamp((t - 25.9) * 3 - i) }); } }
    if (t > 26.56 && t < 27.4) { const [x, y] = Hd(c.hero, 0.45); this.exclaim(x + 70 * s, y, seg(t, 26.56, 26.8), 0.8); }
    { const k = win(28.05, 28.95); if (k > 0) this.bulbIcon(W / 2, Hh * 0.13, k); }
    if (t > 28.0 && t < 28.6) { const [x, y] = Hd(c.hero, 1.3); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + t; const kk = Math.sin(seg(t, 28.0, 28.6) * Math.PI); this.star(x + Math.cos(a) * 160 * s, y + Math.sin(a) * 120 * s, 22 * s * kk, '#ffffff'); } }
    // ---- plan C ----
    { const k = win(28.65, 29.75); if (k > 0) this.tag('ПЛАН В', k, '#111', '#ffd21f', W * 0.5, Hh * 0.1, 64); }
    { const k = win(29.2, 29.8); if (k > 0) { const [x, y] = P(V(-0.2, -0.3, 0)); this.callout('ЯМА-ОБМАНКА', x, y, W * 0.5, Hh * 0.62, k, { size: 46 }); } }
    { const k = win(30.4, 31.25); if (k > 0) { const [x, y] = Hd(c.dummy, 0.0); this.callout('МАНЕКЕН', x, y, x + 60 * s, y - 280 * s, k, { size: 46 }); } }
    { const k = win(31.25, 32.25); if (k > 0) { const [x0, y0] = Hd(c.hero, 0.0); const [x1, y1] = Hd(c.dummy, 0.0); this.equals((x0 + x1) / 2, Math.min(y0, y1) - 40 * s, k); this.title('ТОЧЬ-В-ТОЧЬ', Hh * 0.13, k, 92, '#ffd21f'); } }
    { const k = win(33.1, 33.75); if (k > 0) { const [x, y] = W0(c.bino, 0, 0.1, 0); this.callout('БИНОКЛЬ', x, y, x - 80 * s, y - 280 * s, k, { size: 46 }); } }
    { const k = win(34.3, 35.85); if (k > 0) { this.glintCompare(W / 2, Hh * 0.16, k, t); this.text('×2', W * 0.82, Hh * 0.27, 110 * s, '#ffd21f', { scale: easeOutBack(seg(t, 34.5, 34.8), 2.5), rot: -0.1 }); } }
    { const k = win(37.2, 37.95); if (k > 0) { const [x, y] = P(V(0.5, -0.32, 0)); this.callout('НОРА', x, y, x + 120 * s, y + 220 * s, k, { size: 46 }); } }
    { const k = win(39.82, 41.95); if (k > 0) { const ft = c.hero.feet[0]; const [x, y] = W0(ft); this.callout('ТВОИ НОГИ', x, y, x - 150 * s, y - 300 * s, k, { size: 46 }); } }
    if (t > 41.38 && t < 41.96) { const [x, y] = W0(c.hero.feet[1]); this.ringWaves(x, y, t, win(41.38, 41.96)); }
    { const k = win(42.2, 43.6); if (k > 0) { const [x, y] = Hd(c.dummy, 0.0); this.callout('МАНЕКЕН', x, y, x + 80 * s, y - 250 * s, k, { size: 44 }); const [x2, y2] = Hd(c.hero, -0.3); this.callout('ТЫ', x2, y2, x2 - 40 * s, y2 + 260 * s, seg(t, 42.4, 42.9), { size: 50, color: '#7ed957' }); } }
    { const k = win(44.85, 46.7); if (k > 0) { this.text('БЛИК + ДВИЖЕНИЕ', W / 2, Hh * 0.7, 50 * s, '#ff4a3a', { scale: easeOutBack(clamp(k * 3), 2) }); } }
    if (t > 46.86 && t < 47.15) { const [x, y] = Hd(c.dummy, -0.1); this.burst(x, y, 190 * s, seg(t, 46.86, 47.2), '#fff4d8', 'ПУФ!'); }
    { const k = win(47.3, 48.55, 0.1); if (k > 0) { this.callout('ВСПЫШКА!', W / 2, Hh * 0.44, W * 0.5, Hh * 0.72, k, { size: 50 }); } }
    if (t > 48.62 && t < 49.0) this.text('БАХ!', W * 0.62, Hh * 0.3, 140 * s, '#ffd21f', { scale: easeOutBack(seg(t, 48.7, 48.85), 2.5), rot: -0.12 });
    if (t > 49.32 && t < 49.9) { const [x, y] = P(V(20.2, 1.9, -1.5)); this.burst(x, y, 150 * s, seg(t, 49.32, 49.9), '#ffd21f', 'ДЗЫНЬ!'); }
    if (t > 49.5 && t < 49.9) { const [x, y] = Hd(c.enemy, 0.1); this.dizzy(x, y, t, seg(t, 49.5, 49.7)); }
    // ---- win ----
    { const k = win(49.95, 54.2); if (k > 0) this.stamp('ПОБЕДА!', k, '#2a9a3a', 0.13, 120, -0.1); }
    { const k = win(50.6, 54.2); if (k > 0) this.title('ПЕРЕХИТРИЛ!', Hh * 0.25, k, 96, '#ffd21f'); }
    if (t > 51.0) { for (let i = 0; i < 3; i++) { const kk = easeOutBack(seg(t, 51.0 + i * 0.12, 51.3 + i * 0.12), 2.5); this.star(W * (0.38 + i * 0.12), Hh * 0.33, 34 * s * kk, '#ffd21f'); } }
    this.subtitles(t); this.end();
  }
  counter(x, y, k, n, size = 120) { if (k <= 0) return; this.text('×' + n, x, y, size * this.s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2.5), rot: -0.08 }); }
}
