// 2D overlay: word-by-word subtitles, yellow callouts, emotion icons, arrows, titles.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';

// word timings from the voice-over (faster-whisper, word_timestamps)
const WORDS = [[0.0, 'Представь'], [0.52, 'что'], [0.66, 'тебя'], [0.84, 'похоронили'], [1.42, 'заживо'], [2.06, 'Ты'], [2.12, 'обычный'], [2.5, 'бездомный'], [3.0, 'в'], [3.12, 'середине'], [3.48, 'XIX'], [4.0, 'века'], [4.56, 'и'], [4.68, 'от'], [4.76, 'сильной'], [5.06, 'жары'], [5.38, 'ты'], [5.58, 'теряешь'], [5.9, 'сознание'], [6.6, 'Прохожие'], [6.96, 'быстро'], [7.3, 'решают'], [7.78, 'что'], [7.9, 'ты'], [8.12, 'умер'], [8.5, 'никто'], [8.82, 'не'], [9.08, 'проверяет'], [9.64, 'В'], [9.74, 'те'], [9.84, 'годы'], [10.08, 'мёртвых'], [10.44, 'хоронили'], [10.86, 'быстро'], [11.42, 'боясь'], [11.62, 'появления'], [12.02, 'эпидемий'], [12.5, 'И'], [12.64, 'кажется'], [13.06, 'что'], [13.26, 'на'], [13.4, 'этом'], [13.56, 'всё'], [13.82, 'закончено'], [14.5, 'Но'], [14.74, 'до'], [14.94, 'тебя'], [15.16, 'уже'], [15.4, 'были'], [15.64, 'случаи'], [16.06, 'когда'], [16.38, 'живых'], [16.72, 'людей'], [16.96, 'случайно'], [17.58, 'хоронили'], [17.98, 'заживо'], [18.46, 'Именно'], [18.68, 'поэтому'], [19.1, 'люди'], [19.46, 'и'], [19.74, 'придумали'], [20.08, 'безопасный'], [20.62, 'гроб'], [20.96, 'К'], [21.04, 'тебе'], [21.34, 'в'], [21.58, 'гроб'], [21.86, 'проведена'], [22.28, 'трубка'], [22.76, 'чтобы'], [22.88, 'ты'], [23.06, 'мог'], [23.28, 'дольше'], [23.72, 'дышать'], [24.24, 'А'], [24.4, 'к'], [24.52, 'руке'], [24.82, 'привязана'], [25.22, 'верёвочка'], [25.88, 'которая'], [26.1, 'соединена'], [26.6, 'с'], [26.76, 'колокольчиком'], [27.44, 'наверху'], [27.96, 'И'], [28.12, 'теперь'], [28.38, 'ты'], [28.5, 'можешь'], [28.8, 'позвонить'], [29.26, 'в'], [29.42, 'колокольчик'], [29.94, 'и'], [30.12, 'тебя'], [30.2, 'спасёт'], [30.56, 'охранник'], [31.02, 'кладбища'], [31.7, '']];
// short function words are merged with the next word (like the reference videos)
const GROUP = new Set(['в', 'и', 'от', 'на', 'не', 'к', 'с', 'до', 'ты', 'В', 'И', 'К', 'А', 'Но', 'что', 'те', 'тебя', 'уже', 'а']);
const KEY = new Set(['похоронили', 'заживо', 'бездомный', 'XIX', 'жары', 'сознание', 'умер', 'проверяет', 'эпидемий', 'закончено', 'случаи', 'безопасный', 'гроб', 'трубка', 'дышать', 'верёвочка', 'колокольчиком', 'колокольчик', 'охранник', 'кладбища', 'мёртвых']);
const PHRASES = (() => {
  const out = []; let i = 0;
  while (i < WORDS.length - 1) {
    const [t0, w] = WORDS[i];
    if (GROUP.has(w) && i + 1 < WORDS.length - 1 && WORDS[i + 1][0] - t0 < 0.45 && !GROUP.has(WORDS[i + 1][1])) { out.push({ t: t0, words: [w, WORDS[i + 1][1]] }); i += 2; }
    else { out.push({ t: t0, words: [w] }); i++; }
  }
  for (let k = 0; k < out.length; k++) out[k].end = k + 1 < out.length ? out[k + 1].t : 31.7;
  return out;
})();

export class HUD {
  constructor(renderer, W, H) {
    this.r = renderer; this.W = W; this.H = H; this.s = W / 1080;
    this.c = document.createElement('canvas'); this.c.width = W; this.c.height = H; this.g = this.c.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.minFilter = THREE.LinearFilter; this.tex.generateMipmaps = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    this.scene.add(m);
  }
  proj(v, cam) { const p = v.clone().project(cam); return [(p.x + 1) / 2 * this.W, (1 - p.y) / 2 * this.H, p.z]; }
  headTop(ch, cam, up = 0.95) { ch.group.updateMatrixWorld(true); const v = new THREE.Vector3(0, 0.3 + up, 0); ch.head.localToWorld(v); return this.proj(v, cam); }

  text(str, x, y, size, fill = '#fff', { stroke = 0.16, align = 'center', scale = 1, rot = 0, alpha = 1, shadow = true } = {}) {
    const g = this.g; g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(rot); g.scale(scale, scale);
    g.font = `800 ${size}px Mont`; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (shadow) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillText(str, size * 0.04, size * 0.07); }
    if (stroke) { g.lineWidth = size * stroke; g.strokeStyle = '#111'; g.strokeText(str, 0, 0); }
    g.fillStyle = fill; g.fillText(str, 0, 0); g.restore();
  }
  subtitles(t) {
    const p = PHRASES.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k;
    const S = 84 * this.s; const g = this.g; g.font = `800 ${S}px Mont`;
    const parts = p.words.map((w) => ({ w, wd: g.measureText(w).width })); const sp = S * 0.28; const tot = parts.reduce((a, b) => a + b.wd, 0) + sp * (parts.length - 1);
    let x = this.W / 2 - tot / 2 * sc; const y = this.H * 0.775;
    for (const q of parts) { this.text(q.w, x + q.wd / 2 * sc, y, S, KEY.has(q.w) ? '#ffd21f' : '#ffffff', { scale: sc }); x += (q.wd + sp) * sc; }
  }
  // yellow plaque with a leader line from (ax,ay) anchor
  callout(str, ax, ay, bx, by, k, { size = 40, color = '#ffd21f', textCol = '#111', dot = true } = {}) {
    if (k <= 0) return; const g = this.g; const s = this.s; const S = size * s;
    g.font = `800 ${S}px Mont`; { const w0 = g.measureText(str).width + S * 0.9; bx = clamp(bx, w0 / 2 + 24 * s, this.W - w0 / 2 - 24 * s); }
    const a = clamp(k * 3);
    // leader line
    const lk = smooth(seg(k, 0, 0.6));
    g.save(); g.globalAlpha = a; g.strokeStyle = '#111'; g.lineWidth = 7 * s; g.lineCap = 'round';
    g.beginPath(); g.moveTo(bx, by); g.lineTo(lerp(bx, ax, lk), lerp(by, ay, lk)); g.stroke();
    g.strokeStyle = color; g.lineWidth = 3.5 * s; g.beginPath(); g.moveTo(bx, by); g.lineTo(lerp(bx, ax, lk), lerp(by, ay, lk)); g.stroke();
    if (dot && lk > 0.95) { g.fillStyle = '#111'; g.beginPath(); g.arc(ax, ay, 9 * s, 0, 7); g.fill(); g.fillStyle = color; g.beginPath(); g.arc(ax, ay, 6 * s, 0, 7); g.fill(); }
    g.restore();
    const sc = easeOutBack(seg(k, 0.15, 0.55), 2);
    if (sc <= 0) return;
    g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.9, h = S * 1.45;
    bx = clamp(bx, w / 2 + 24 * s, this.W - w / 2 - 24 * s);
    g.save(); g.translate(bx, by); g.scale(sc, sc); g.font = `800 ${S}px Mont`;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 5 * s, -h / 2 + 7 * s, w, h, h * 0.28); g.fill();
    g.fillStyle = color; g.strokeStyle = '#111'; g.lineWidth = 6 * s; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h * 0.28); g.fill(); g.stroke();
    g.fillStyle = textCol; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.04); g.restore();
  }
  // icons -------------------------------------------------------------
  exclaim(x, y, k, size = 1) {
    if (k <= 0) return; const g = this.g; const s = this.s * size * easeOutBack(clamp(k * 3), 2.5); if (s <= 0) return;
    g.save(); g.translate(x, y); g.scale(s, s);
    g.lineCap = 'round'; for (const [a, l] of [[-2.2, 46], [-1.6, 52], [-1.0, 46]]) { g.strokeStyle = '#111'; g.lineWidth = 16; g.beginPath(); g.moveTo(Math.cos(a) * 70, Math.sin(a) * 70); g.lineTo(Math.cos(a) * (70 + l), Math.sin(a) * (70 + l)); g.stroke(); g.strokeStyle = '#ffd21f'; g.lineWidth = 9; g.stroke(); }
    this.text('!', 0, -6, 120, '#ffd21f', { stroke: 0.18, shadow: true });
    g.restore();
  }
  question(x, y, k, size = 1) { if (k <= 0) return; const s = easeOutBack(clamp(k * 3), 2.5); this.text('?', x, y + Math.sin(k * 8) * 4, 120 * this.s * size, '#ffffff', { stroke: 0.16, scale: s, rot: Math.sin(k * 6) * 0.15 }); }
  sweat(x, y, k, side = 1) {
    if (k <= 0) return; const g = this.g; const s = this.s;
    for (let i = 0; i < 3; i++) { const u = (k * 1.5 + i * 0.33) % 1; const px = x + side * (40 + i * 22) * s, py = y + (i * 30 + u * 60) * s; g.save(); g.globalAlpha = 1 - u; g.translate(px, py); g.scale(s * 1.1, s * 1.1); g.fillStyle = '#5ec8ff'; g.strokeStyle = '#111'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(16, 0, 0, 12); g.quadraticCurveTo(-16, 0, 0, -24); g.fill(); g.stroke(); g.restore(); }
  }
  dizzy(x, y, t, k) {
    if (k <= 0) return; const g = this.g; const s = this.s;
    for (let i = 0; i < 4; i++) { const a = t * 5 + i * Math.PI / 2; const px = x + Math.cos(a) * 80 * s, py = y + Math.sin(a) * 22 * s; this.star(px, py, 22 * s * k, '#ffd21f'); }
  }
  star(x, y, r, col) { const g = this.g; g.save(); g.translate(x, y); g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const q = i % 2 ? r * 0.45 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = r * 0.22; g.fill(); g.stroke(); g.restore(); }
  burst(x, y, r, k, col = '#fff', label = null) {
    if (k <= 0 || k >= 1) return; const g = this.g; const sc = easeOutBack(clamp(k * 4), 2) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1);
    g.save(); g.translate(x, y); g.scale(sc, sc); g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; const q = i % 2 ? r * 0.55 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath();
    g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 6 * this.s; g.fill(); g.stroke(); g.restore();
    if (label) this.text(label, x, y, r * 0.5, '#111', { stroke: 0, shadow: false, scale: sc });
  }
  germ(x, y, r, t, i) {
    const g = this.g; g.save(); g.translate(x, y); g.rotate(Math.sin(t * 2 + i) * 0.3);
    g.fillStyle = '#7ed957'; g.strokeStyle = '#1d4a12'; g.lineWidth = r * 0.12;
    g.beginPath(); for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2; const q = r * (1 + (k % 2 ? 0.18 : -0.05) + Math.sin(t * 6 + k + i) * 0.04); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke();
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + 0.2; g.beginPath(); g.moveTo(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1); g.lineTo(Math.cos(a) * r * 1.45, Math.sin(a) * r * 1.45); g.stroke(); g.fillStyle = '#1d4a12'; g.beginPath(); g.arc(Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5, r * 0.12, 0, 7); g.fill(); }
    g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * r * 0.32, -r * 0.12, r * 0.24, r * 0.3, 0, 0, 7); g.fill(); g.stroke(); } g.fillStyle = '#111'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * r * 0.32 + r * 0.05, -r * 0.08, r * 0.11, 0, 7); g.fill(); }
    g.strokeStyle = '#1d4a12'; g.lineWidth = r * 0.1; g.beginPath(); g.moveTo(-r * 0.3, r * 0.4); g.quadraticCurveTo(0, r * 0.25, r * 0.3, r * 0.4); g.stroke();
    g.restore();
  }
  arrowDashed(pts, phase, k, col = '#ffffff') { // animated dashes along polyline (screen pts)
    if (k <= 0) return; const g = this.g; const s = this.s;
    g.save(); g.globalAlpha = clamp(k * 3); g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [w, c] of [[14 * s, '#111'], [8 * s, col]]) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash([26 * s, 22 * s]); g.lineDashOffset = -phase * 48 * s; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); }
    g.setLineDash([]);
    const a = pts[pts.length - 2], b = pts[pts.length - 1]; const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    g.translate(b[0], b[1]); g.rotate(ang); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 5 * s; g.beginPath(); g.moveTo(16 * s, 0); g.lineTo(-18 * s, -18 * s); g.lineTo(-18 * s, 18 * s); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
  ringWaves(x, y, t, k) { if (k <= 0) return; const g = this.g; const s = this.s; for (let i = 0; i < 3; i++) { const u = (t * 2.4 + i / 3) % 1; g.save(); g.globalAlpha = (1 - u) * k; g.strokeStyle = '#fff'; g.lineWidth = 7 * s; for (const sd of [-1, 1]) { g.beginPath(); g.arc(x, y, (40 + u * 110) * s, sd < 0 ? Math.PI * 0.75 : -Math.PI * 0.25, sd < 0 ? Math.PI * 1.25 : Math.PI * 0.25); g.stroke(); } g.restore(); } }
  title(str, y, k, size = 92, col = '#ffd21f', sub = null) {
    if (k <= 0) return; const sc = easeOutBack(clamp(k * 2.5), 2.2);
    this.text(str, this.W / 2, y, size * this.s, col, { scale: sc, stroke: 0.17 });
    if (sub) this.text(sub, this.W / 2, y + size * 0.95 * this.s, size * 0.5 * this.s, '#ffffff', { scale: easeOutBack(clamp(k * 2.5 - 0.4), 2), stroke: 0.2 });
  }

  draw(t, cam, c) {
    const g = this.g; const s = this.s; g.clearRect(0, 0, this.W, this.H);
    const P = (x, y, z) => this.proj(new THREE.Vector3(x, y, z), cam);
    // ---------------- hook ----------------
    if (t > 0.55 && t < 2.0) { const [x, y] = this.headTop(c.hero, cam, 0.0); this.exclaim(x + 120 * s, y - 230 * s, seg(t, 0.55, 1.0)); }
    // ---------------- street ----------------
    if (t > 2.6 && t < 4.7) { const [x, y] = this.headTop(c.hero, cam, -0.25); this.callout('БЕЗДОМНЫЙ', x, y + 330 * s, x + 250 * s, y + 120 * s, seg(t, 2.5, 3.1)); }
    if (t > 3.45 && t < 4.7) this.title('1850-е ГОДЫ', this.H * 0.16, seg(t, 3.45, 4.0), 84, '#ffffff');
    if (t > 4.7 && t < 5.9) { this.title('ЖАРА +38°', this.H * 0.16, seg(t, 4.75, 5.2), 96, '#ff8a2a'); }
    if (t > 3.7 && t < 5.9) { const [x, y] = this.headTop(c.hero, cam, 0.25); this.sweat(x, y + 40 * s, (t - 3.7) * 0.8, 1); this.sweat(x, y + 40 * s, (t - 3.9) * 0.8, -1); }
    if (t > 5.0 && t < 6.6) { const [x, y] = this.headTop(c.hero, cam, 0.15); this.dizzy(x, y - 10 * s, t, clamp((t - 5.0) * 3) * (1 - seg(t, 6.3, 6.6))); }
    if (t > 7.55 && t < 8.4 && c.gent.group.visible) { const [x, y] = this.headTop(c.gent, cam, 0.5); this.question(x, y - 40 * s, seg(t, 7.55, 8.4)); }
    if (t > 7.95 && t < 8.5 && c.lady.group.visible) { const [x, y] = this.headTop(c.lady, cam, 0.25); this.exclaim(x, y - 60 * s, seg(t, 7.95, 8.5), 0.8); }
    if (t > 8.15 && t < 8.6) { const [x, y] = this.headTop(c.hero, cam, -0.6); this.burst(x - 0, y - 110 * s, 120 * s, seg(t, 8.12, 8.65), '#ffffff', '✝'); }
    if (t > 8.6 && t < 9.75) { const [x, y] = this.proj(c.hero.hips.getWorldPosition(new THREE.Vector3()), cam); this.callout('ПУЛЬС НЕ ПРОВЕРИЛИ', x, y, this.W / 2, this.H * 0.2, seg(t, 8.6, 9.2), { color: '#ff4d3a', textCol: '#fff', size: 44 }); }
    // epidemic germs
    if (t > 9.6 && t < 11.6) { const k = smooth(seg(t, 9.6, 10.0)) * (1 - smooth(seg(t, 11.1, 11.6)));
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + t * 0.6; const x = this.W / 2 + Math.cos(a) * this.W * (0.33 + hash(i) * 0.08), y = this.H * 0.42 + Math.sin(a * 1.3 + i) * this.H * 0.22; this.germ(x, y, (40 + hash(i * 3) * 26) * s * k, t, i); }
      if (t > 10.4) this.title('ЭПИДЕМИИ', this.H * 0.14, seg(t, 10.4, 10.9), 100, '#7ed957'); }
    // ---------------- burial ----------------
    if (t > 13.75 && t < 14.5) this.title('КОНЕЦ?', this.H * 0.16, seg(t, 13.75, 14.15), 110, '#ffffff');
    if (t > 14.9 && t < 15.6) { const [x, y] = this.headTop(c.hero, cam, 0.0); this.exclaim(x + 60 * s, y - 250 * s, seg(t, 14.9, 15.4)); }
    if (t > 15.55 && t < 16.45) { const kk = (t - 15.55) / 0.85; const i = Math.floor(kk * 4); const lk = kk * 4 - i; const [x, y] = P(c.GX - 0.3 + (i % 2) * 0.35, c.CB + c.CH + 0.02, c.CZ + 0.3); this.burst(x, y, 70 * s, lk, '#ffd21f', 'ТУК'); }
    if (t > 16.7 && t < 18.5) { const [x, y] = P(c.NX1 + 0.2, c.NB1 + 0.32, c.CZ - 0.38); this.callout('СЛЕДЫ ЦАРАПИН', x, y, x + 40 * s, y - 330 * s, seg(t, 16.75, 17.35)); }
    // ---------------- safety coffin ----------------
    if (t > 18.5 && t < 21.0) { this.title('БЕЗОПАСНЫЙ', this.H * 0.4, seg(t, 18.5, 19.0), 104, '#ffd21f'); this.title('ГРОБ', this.H * 0.4 + 108 * s, seg(t, 18.7, 19.2), 104, '#ffd21f');
      for (let i = 0; i < 6; i++) { const u = (t * 0.9 + i / 6) % 1; this.star(this.W * (0.12 + hash(i) * 0.76), this.H * (0.33 + hash(i * 7) * 0.2), 18 * s * Math.sin(u * Math.PI), '#fff6a0'); } }
    if (t > 21.7 && t < 24.3) { const [x, y] = P(c.TUBE_X, -0.9, c.CZ + 0.05); this.callout('ТРУБКА', x, y, x - 230 * s, y - 120 * s, seg(t, 21.75, 22.3)); }
    if (t > 22.25 && t < 24.4) { const k = smooth(seg(t, 22.25, 22.5)) * (1 - smooth(seg(t, 24.0, 24.4)));
      const pts = [P(c.TUBE_X + 0.25, 0.9, c.CZ + 0.05), P(c.TUBE_X + 0.25, c.CB + c.CH + 0.15, c.CZ + 0.05), P(c.TUBE_X - 0.05, c.CB + 0.5, c.CZ + 0.4)];
      this.arrowDashed(pts, t * 1.6, k);
      if (t > 23.0) this.callout('ВОЗДУХ', pts[1][0], pts[1][1] - 40 * s, pts[1][0] + 260 * s, pts[1][1] - 260 * s, seg(t, 23.0, 23.5), { color: '#ffffff' }); }
    if (t > 24.9 && t < 25.85) { const [x, y] = this.proj(c.hand, cam); this.callout('ВЕРЁВКА', x, y, x + 200 * s, y - 280 * s, seg(t, 24.9, 25.45)); }
    if (t > 26.75 && t < 28.6) { const [x, y] = P(c.BELL.x, 1.2, c.BELL.z); this.callout('КОЛОКОЛЬЧИК', x + 10 * s, y, x + 40 * s, y - 330 * s, seg(t, 26.75, 27.3)); }
    if (t > 28.75 && t < 30.6) { const [x, y] = P(c.BELL.x, 1.3, c.BELL.z); const k = clamp((t - 28.75) * 4) * (1 - seg(t, 30.2, 30.6)); this.ringWaves(x, y, t, k); this.text('ДЗИНЬ!', x - 40 * s, y - 210 * s, 90 * s, '#ffd21f', { scale: (0.85 + 0.15 * Math.abs(Math.sin(t * 20))) * easeOutBack(clamp((t - 28.75) * 4), 2) * (1 - seg(t, 30.3, 30.6)), rot: Math.sin(t * 18) * 0.08 }); }
    if (t > 30.75 && t < 31.6 && c.guard.group.visible) { const [x, y] = this.headTop(c.guard, cam, 0.35); this.exclaim(x, y - 60 * s, seg(t, 30.75, 31.3), 0.85); }
    if (t > 31.0 && t < 32.4 && c.guard.group.visible) { const [x, y] = this.headTop(c.guard, cam, -0.5); this.callout('ОХРАННИК', x, y + 100 * s, x + 60 * s, y - 230 * s, seg(t, 31.0, 31.5)); }
    if (t > 32.5) { this.title('ПОЗДРАВЛЯЕМ!', this.H * 0.13, seg(t, 32.5, 33.0), 100, '#ffd21f', 'ТЫ ВЫЖИЛ!');
      for (let i = 0; i < 8; i++) { const u = (t * 0.8 + i / 8) % 1; this.star(this.W * (0.08 + hash(i * 2) * 0.84), this.H * (0.06 + hash(i * 5) * 0.3), 20 * s * Math.sin(u * Math.PI), '#fff6a0'); } }
    this.subtitles(t);
    this.tex.needsUpdate = true;
    const ac = this.r.autoClear; this.r.autoClear = false; this.r.render(this.scene, this.cam); this.r.autoClear = ac;
  }
}
