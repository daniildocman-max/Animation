// Overlay for «Нефть на даче»
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, 'Если'], [0.4, 'вы'], [0.58, 'начнёте'], [0.98, 'копать'], [1.38, 'яму'], [1.66, 'на'], [1.82, 'даче'], [2.12, 'и'], [2.3, 'пробьёте'], [2.86, 'нефть,'], [3.42, 'вы'], [3.58, 'разбогатели.'],
  [4.64, 'Но'], [4.76, 'если'], [5.04, 'узнают'], [5.46, 'власти,'], [6.24, 'участок'], [6.66, 'отберут.'],
  [7.36, 'Поэтому'], [7.76, 'вы'], [8.12, 'ставите'], [8.42, 'над'], [8.56, 'скважиной'], [9.06, 'теплицу'], [9.62, 'и'], [9.8, 'качаете'], [10.36, 'нефть'], [10.84, 'тихим'], [11.24, 'ручным'], [11.74, 'насосом.'], [12.56, 'Это'], [12.74, 'маскировка.'],
  [13.72, 'Но'], [13.92, 'сырую'], [14.32, 'нефть'], [14.64, 'не'], [14.82, 'продашь,'], [15.4, 'поэтому'], [15.72, 'в'], [15.88, 'подвале'], [16.28, 'вы'], [16.54, 'собираете'], [16.96, 'перегонный'], [17.62, 'куб'], [17.84, 'и'], [18.08, 'гоните'], [18.5, 'бензин.'],
  [19.26, 'Это'], [19.62, 'мини-НПЗ.'],
  [20.86, 'Но'], [21.04, 'от'], [21.2, 'него'], [21.4, 'идёт'], [21.74, 'чёрный'], [22.24, 'дым'], [22.46, 'и'], [22.78, 'вонь,'], [23.2, 'поэтому'], [23.64, 'вы'], [23.92, 'выводите'], [24.34, 'трубу'], [24.66, 'под'], [24.86, 'мангал'], [25.3, 'и'], [25.5, 'круглосуточно'], [26.34, 'жарите'], [26.78, 'шашлыки.'],
  [27.34, 'Но'], [27.68, 'к'], [27.82, 'вам'], [27.96, 'на'], [28.14, 'заправку'], [28.58, 'едет'], [28.96, 'слишком'], [29.48, 'много'], [29.76, 'машин,'], [30.58, 'поэтому'], [30.8, 'вы'], [31.1, 'тянете'], [31.44, 'шланг'], [31.92, 'в'], [32.06, 'лес'], [32.22, 'и'], [32.48, 'прячете'], [32.9, 'пистолет'], [33.38, 'в'], [33.56, 'дупле'], [33.88, 'дерева.'],
  [34.62, 'Поздравляю!'], [35.36, 'Вы'], [35.58, 'построили'], [36.2, 'подпольную'], [36.9, 'нефтяную'], [37.5, 'империю!']];
const KEY = new Set(['копать', 'яму', 'даче', 'пробьёте', 'нефть,', 'разбогатели.', 'узнают', 'власти,', 'участок', 'отберут.', 'теплицу', 'скважиной', 'качаете', 'тихим', 'ручным', 'насосом.', 'маскировка.',
  'сырую', 'продашь,', 'подвале', 'перегонный', 'куб', 'бензин.', 'мини-НПЗ.', 'чёрный', 'дым', 'вонь,', 'трубу', 'мангал', 'круглосуточно', 'шашлыки.', 'заправку', 'слишком', 'много', 'машин,', 'шланг', 'лес', 'пистолет', 'дупле', 'дерева.',
  'Поздравляю!', 'подпольную', 'нефтяную', 'империю!']);

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export class OilHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 39.6, subY: 0.79 }); }
  subtitles(t) {
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k; const S = 84 * this.s; const w = p.words[0]; const disp = w.replace(/[.,]+$/, '');
    this.text(disp, this.W / 2, this.H * this.subY, S, this.KEY.has(w) ? '#ffd21f' : '#ffffff', { scale: sc });
  }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  bubble(str, x, y, k, { size = 54, bg = '#ffffff', col = '#111', tail = 1 } = {}) { // speech bubble, tail points down-left (tail=1) or down-right (-1)
    if (k <= 0) return; const g = this.g, s = this.s, S = size * s; const sc = easeOutBack(clamp(k * 3), 2.2); g.save(); g.translate(x, y); g.scale(sc, sc); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.9, h = S * 1.5;
    g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h * 0.45); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-tail * w * 0.12, h / 2 - 3 * s); g.lineTo(-tail * w * 0.3, h / 2 + S * 0.6); g.lineTo(-tail * w * 0.02, h / 2 - 3 * s); g.closePath(); g.fill(); g.stroke(); g.fillRect(-tail * w * 0.12 - (tail > 0 ? 0 : -1) * 0, h / 2 - 9 * s, tail * (w * 0.1), 7 * s);
    g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore();
  }
  tag(str, k, x, y, { col = '#111', bg = '#ffd21f', size = 50, rot = -0.05 } = {}) {
    if (k <= 0) return; const g = this.g, s = this.s, S = size * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S; const sc = easeOutBack(clamp(k * 3), 2);
    g.translate(x, y); g.rotate(rot); g.scale(sc, sc); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(-w / 2 + 5 * s, -S * 0.75 + 7 * s, w, S * 1.5, S * 0.4); g.fill(); g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.75, w, S * 1.5, S * 0.4); g.fill(); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  clock(x, y, k, t) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc * s, sc * s);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(6, 8, 92, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 92, 0, 7); g.fill(); g.stroke();
    g.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.lineWidth = 6; g.beginPath(); g.moveTo(Math.cos(a) * 70, Math.sin(a) * 70); g.lineTo(Math.cos(a) * 80, Math.sin(a) * 80); g.stroke(); }
    const a1 = t * 9, a2 = t * 0.75; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a1) * 64, -Math.cos(a1) * 64); g.stroke(); g.lineWidth = 12; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a2) * 42, -Math.cos(a2) * 42); g.stroke(); g.fillStyle = '#e8302a'; g.beginPath(); g.arc(0, 0, 10, 0, 7); g.fill(); g.restore();
    this.tag('24/7', k, x, y + 125 * s * sc, { bg: '#e8302a', col: '#fff', size: 48 }); }
  stink(x, y, t, k) { if (k <= 0) return; const g = this.g, s = this.s; g.save(); g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const u = (t * 0.8 + i / 3) % 1; g.globalAlpha = k * Math.sin(u * Math.PI); const px = x + (i - 1) * 46 * s, py = y - u * 120 * s;
      for (const [w, c] of [[13 * s, '#1e3a10'], [7 * s, '#8ae04a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let j = 0; j <= 12; j++) { const yy = py - j * 7 * s, xx = px + Math.sin(j * 0.9 + t * 6 + i) * 11 * s; j ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); } } g.restore(); }
  checklist(items, x, y, t) { const s = this.s; items.forEach(([str, t0], i) => { const k = seg(t, t0, t0 + 0.35); if (k <= 0) return; const sc = easeOutBack(clamp(k * 2.5), 2); const g = this.g; const S = 40 * s; g.save(); g.translate(x, y + i * 74 * s); g.scale(sc, sc); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 2.2;
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(5 * s, -S * 0.8 + 6 * s, w, S * 1.6, S * 0.5); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.roundRect(0, -S * 0.8, w, S * 1.6, S * 0.5); g.fill(); g.stroke();
      g.fillStyle = '#3ac85a'; g.beginPath(); g.arc(S * 0.85, 0, S * 0.5, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(S * 0.62, 0); g.lineTo(S * 0.8, S * 0.2); g.lineTo(S * 1.1, -S * 0.22); g.stroke();
      g.fillStyle = '#111'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(str, S * 1.6, S * 0.05); g.restore(); }); }
  dollar(x, y, k, sz) { if (k <= 0) return; this.text('$', x, y, sz * this.s, '#3ae05a', { stroke: 0.2, scale: easeOutBack(clamp(k * 3), 2.5), shadow: false }); }

  draw(t, cam, S) {
    const { ts, hero, insp, driver } = S; const s = this.s, W = this.W, H = this.H;
    this.begin();
    const P = (v) => this.proj(v, cam);
    const wp = (o, x = 0, y = 0, z = 0) => { o.updateMatrixWorld(true); return o.localToWorld(V3(x, y, z)); };
    const flow = (pts, k, phase, col) => { if (k <= 0) return; const sp = pts.map((p) => P(p)); if (sp.some((q) => q[2] > 1)) return; this.arrowDashed(sp.map((q) => [q[0], q[1]]), phase, k, col); };
    const win = (a, b, c, d) => smooth(seg(ts, a, b)) * (1 - smooth(seg(ts, c, d)));
    // ---- hook title ----
    { const k = win(0.05, 0.35, 2.55, 2.8); if (k > 0) { this.title('НЕФТЬ', H * 0.11, k, 118, '#ffd21f'); this.title('НА ДАЧЕ?!', H * 0.11 + 118 * s, clamp(k * 1.0 - 0.05), 104, '#ffffff'); } }
    // shovel hits the cap rock
    if (ts > 2.3 && ts < 2.85) { const [x, y] = P(V3(0.8, -3.9, -0.3)); this.burst(x + 60 * s, y - 40 * s, 120 * s, seg(ts, 2.3, 2.85), '#ffd21f', 'ДЗЫНЬ!'); }
    if (ts > 2.86 && ts < 3.5) { const [x, y] = P(V3(0.8, S.gTop(ts) - 0.4, -0.5)); this.burst(x - 120 * s, y + 60 * s, 150 * s, seg(ts, 2.86, 3.5), '#ffffff', 'БУЛЬ!'); }
    // rich: dollar eyes + title
    if (hero.face.eyes === 'dollar' && hero.group.visible) { for (const E of hero.frog.eyes) { const [x, y, z] = P(wp(E.g, 0, -0.005, 0.1)); if (z < 1) this.dollar(x, y, 1, 0.09 / Math.max(0.5, cam.position.distanceTo(wp(E.g))) * 1300 / (cam.fov / 44)); } }
    { const k = win(3.55, 3.75, 4.45, 4.6); this.title('БОГАЧ!', H * 0.14, k, 130, '#3ae05a'); }
    // authorities
    if (insp.group.visible && ts > 4.9 && ts < 7.35) { const [x, y] = this.headTop(insp, cam, 0.85); this.exclaim(x, y, seg(ts, 5.04, 5.6), 0.9); const [hx, hy] = this.headTop(insp, cam, 0.2);
      this.callout('ВЛАСТИ', hx, hy + 120 * s, hx - 60 * s, hy + 420 * s, seg(ts, 5.46, 6.0), { color: '#4a8ae8', textCol: '#fff', size: 44 }); }
    if (hero.group.visible && ts > 5.1 && ts < 7.3) { const [x, y] = this.headTop(hero, cam, 0.2); this.sweat(x - 30 * s, y + 30 * s, (ts - 5.1) * 1.2, -1); }
    this.stamp('ИЗЪЯТО!', win(6.66, 6.67, 7.25, 7.4), '#e8302a', 0.3, 130);
    // greenhouse
    { const k = win(9.06, 9.3, 9.55, 9.65); if (k > 0) { const [x, y] = P(V3(1.2, 1.7, -1.2)); this.callout('ТЕПЛИЦА', x, y, x - 100 * s, y - 170 * s, seg(ts, 9.06, 9.5), { size: 44 }); } }
    if (ts > 10.84 && ts < 11.25) { const [x, y] = this.headTop(hero, cam, 0.15); this.bubble('ТСС!', x - 170 * s, y - 50 * s, seg(ts, 10.84, 11.2), { size: 58, tail: -1 }); }
    { const k = seg(ts, 11.24, 11.6); if (ts > 11.24 && ts < 12.5) { const [x, y] = P(V3(0.8, 0.6, -0.15)); this.callout('РУЧНОЙ НАСОС', x, y, x + 60 * s, y - 180 * s, k, { size: 44 }); } }
    if (ts > 9.9 && ts < 12.55) { flow([V3(0.8, -4.0, -0.15), V3(0.8, -0.1, -0.15)], win(9.9, 10.2, 12.3, 12.55), t * 1.6, '#ffd21f'); }
    { const k = win(12.74, 12.95, 13.6, 13.72); if (k > 0) this.title('МАСКИРОВКА', H * 0.14, k, 104, '#7ae04a'); }
    if (insp.group.visible && ts > 13.0 && ts < 13.7) { const [x, y] = this.headTop(insp, cam, 0.15); this.bubble('ТОМАТЫ!', x + 40 * s, y - 60 * s, seg(ts, 13.05, 13.4), { size: 44, tail: 1 }); }
    // raw crude
    if (ts > 13.92 && ts < 15.4) { const [x, y] = P(wp(S.jar, 0, 0.12, 0)); this.callout('СЫРАЯ НЕФТЬ', x, y, x - 120 * s, y - 330 * s, seg(ts, 13.92, 14.3), { size: 46 }); }
    this.stamp('НЕ ПРОДАТЬ!', win(14.82, 14.83, 15.3, 15.42), '#e8302a', 0.36, 110);
    // refinery
    if (ts > 17.62 && ts < 19.2) { const [x, y] = P(wp(S.SU.pot, 0, 0.3, 0.3)); this.callout('ПЕРЕГОННЫЙ КУБ', x, y, x + 40 * s, y - 360 * s, seg(ts, 17.62, 18.0), { size: 44 }); }
    if (ts > 18.5 && ts < 19.25) { const [x, y] = P(V3(-3.48, -2.2, -1.0)); this.callout('БЕНЗИН', x, y, x + 140 * s, y + 230 * s, seg(ts, 18.5, 18.85), { size: 46, color: '#ff9a1f' }); }
    { const k = win(19.62, 19.85, 20.7, 20.86); if (k > 0) this.title('МИНИ-НПЗ', H * 0.13, k, 128, '#ffd21f'); }
    if (ts > 19.4 && ts < 20.86) { flow([V3(0.8, -3.9, -0.15), V3(0.8, -1.0, -0.15), ...S.oilPipeP.slice(2)], win(19.4, 19.7, 20.6, 20.86), t * 1.6, '#ffd21f'); }
    // smoke and stink
    if (ts > 22.6 && ts < 23.9 && insp.group.visible) { const [x, y] = this.headTop(insp, cam, 0.25); this.stink(x, y, t, win(22.6, 22.8, 23.7, 23.9)); this.bubble('ФУ-У!', x + 110 * s, y - 120 * s, seg(ts, 22.85, 23.2), { size: 52 }); }
    if (ts > 21.74 && ts < 22.6) { const [x, y] = P(V3(-3.0, 5.5, -3.8)); this.callout('ЧЁРНЫЙ ДЫМ', x, y, x + 120 * s, y + 160 * s, seg(ts, 21.74, 22.1), { size: 44, color: '#ffffff' }); }
    if (ts > 23.92 && ts < 25.3) flow(S.flueP, win(24.6, 24.8, 25.1, 25.3), t * 1.8, '#ffffff');
    if (ts > 24.86 && ts < 25.5) { const [x, y] = P(V3(-3.0, 0.8, -1.0)); this.callout('МАНГАЛ', x, y, x + 150 * s, y - 220 * s, seg(ts, 24.86, 25.2), { size: 46 }); }
    this.clock(W * 0.8, H * 0.16, win(25.5, 25.7, 26.7, 26.9), t);
    if (ts > 26.78 && ts < 27.4 && insp.group.visible) { const [x, y] = this.headTop(insp, cam, 0.2); this.bubble('ВКУСНО!', x + 60 * s, y - 70 * s, seg(ts, 26.78, 27.1), { size: 50 }); }
    // gas station
    if (ts > 28.14 && ts < 28.95) { const [x, y] = P(V3(4.05, 1.75, -1.1)); this.callout('АЗС', x, y, x - 150 * s, y - 170 * s, seg(ts, 28.14, 28.5), { size: 50, color: '#e8302a', textCol: '#fff' }); }
    if (ts > 28.9 && ts < 30.6) { for (let i = 0; i < 6; i++) { const t0 = 28.95 + i * 0.22; const [x, y, z] = P(V3(6.2, 2.2, -3 - i * 10 - hash(i) * 5)); if (z < 1) this.bubble('БИП!', x + (i % 2 ? 40 : -40) * s, y - 30 * s, seg(ts, t0, t0 + 0.3) * (ts < 30.4 ? 1 : 0), { size: 38 - i * 2, tail: i % 2 ? 1 : -1 }); }
      this.tag('ОЧЕРЕДЬ: 10 КМ', seg(ts, 29.5, 29.8), W / 2, H * 0.17, { bg: '#e8302a', col: '#fff', size: 56 }); }
    // hose to the forest
    if (ts > 31.1 && ts < 32.5) { const L = S.pathLen(S.hoseP); const k = clamp(seg(ts, 31.1, 32.35)); const pts = []; for (let i = 0; i <= 24; i++) pts.push(S.pathAt(S.hoseP, L * k * i / 24)); if (k > 0.05) { const [x, y] = P(pts[pts.length - 1]); this.tag('ШЛАНГ', seg(ts, 31.44, 31.7), x, y - 90 * s, { size: 44 }); } }
    if (ts > 32.9 && ts < 33.6) { const [x, y] = P(S.hollowW); this.callout('ПИСТОЛЕТ', x, y, x - 140 * s, y - 260 * s, seg(ts, 32.9, 33.2), { size: 46 }); }
    if (ts > 33.56 && ts < 34.6) { const [x, y] = P(S.hollowW); this.callout('АЗС «ДУПЛО»', x, y, x + 60 * s, y - 330 * s, seg(ts, 33.56, 33.9), { size: 46, color: '#e8302a', textCol: '#fff' }); }
    // finale
    if (ts > 34.75) { flow([V3(0.8, -4.0, -0.15), V3(0.8, -1.0, -0.15), ...S.oilPipeP.slice(2)], seg(ts, 34.8, 35.1), t * 1.6, '#ffd21f'); flow(S.flueP, seg(ts, 35.6, 35.9), t * 1.8, '#ffffff'); flow(S.hoseP.slice(1, 4), seg(ts, 36.2, 36.5), t * 1.8, '#ff9a1f'); }
    if (ts > T(34.62)) { const k = win(34.62, 34.8, 35.5, 35.65); this.title('ПОЗДРАВЛЯЮ!', H * 0.13, k, 104, '#ffd21f'); }
    if (ts > 35.5) { this.checklist([['СКВАЖИНА', 35.6], ['МИНИ-НПЗ', 35.95], ['МАНГАЛ', 36.3], ['АЗС «ДУПЛО»', 36.65]], 40 * s, H * 0.09, ts); }
    { const k = seg(ts, 37.5, 37.8); if (k > 0) { this.title('НЕФТЯНАЯ', H * 0.6, k, 110, '#ffd21f'); this.title('ИМПЕРИЯ', H * 0.6 + 112 * s, clamp(k - 0.1), 110, '#ffffff'); } }
    this.subtitles(t);
    this.end();
  }
}
const T = (x) => x;
