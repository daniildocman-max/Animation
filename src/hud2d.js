// Reusable 2D overlay for the explainer shorts: word-by-word subtitles, yellow callouts, icons, arrows, titles.
// Extend HUDBase and draw per-story elements between begin() and end().
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from './lib.js';

function makePhrases(WORDS, GROUP, end) {
  const out = []; let i = 0;
  while (i < WORDS.length) {
    const [t0, w] = WORDS[i];
    if (GROUP.has(w) && i + 1 < WORDS.length && WORDS[i + 1][0] - t0 < 0.45 && !GROUP.has(WORDS[i + 1][1])) { out.push({ t: t0, words: [w, WORDS[i + 1][1]] }); i += 2; }
    else { out.push({ t: t0, words: [w] }); i++; }
  }
  for (let k = 0; k < out.length; k++) out[k].end = k + 1 < out.length ? out[k + 1].t : end;
  return out;
}
export class HUDBase {
  // opts: { words: [[t, word]], keys: Set, group: Set, end: seconds, subY: 0..1 }
  constructor(renderer, W, H, opts) {
    this.KEY = opts.keys; this.PH = makePhrases(opts.words, opts.group, opts.end); this.subY = opts.subY ?? 0.775;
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
    const p = this.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return;
    const k = easeOutBack(seg(t, p.t, p.t + 0.13), 2.2); const sc = 0.35 + 0.65 * k;
    const S = 84 * this.s; const g = this.g; g.font = `800 ${S}px Mont`;
    const parts = p.words.map((w) => ({ w, wd: g.measureText(w).width })); const sp = S * 0.28; const tot = parts.reduce((a, b) => a + b.wd, 0) + sp * (parts.length - 1);
    if (this.comic) { this.comicWord(p.words.join(' ').replace(/[.,!]+$/, '').toUpperCase(), this.W / 2, this.H * this.subY, S * 0.85, p.words.some((w) => this.KEY.has(w)) ? '#ffd21f' : '#ffffff', sc); return; }
    if (this.blocky) { this.blockyWord(p.words.join(' ').replace(/[.,!]+$/, ''), this.W / 2, this.H * this.subY, S * 0.95, p.words.some((w) => this.KEY.has(w)), sc); return; }
    let x = this.W / 2 - tot / 2 * sc; const y = this.H * this.subY;
    for (const q of parts) { this.text(q.w, x + q.wd / 2 * sc, y, S, this.KEY.has(q.w) ? '#ffd21f' : '#ffffff', { scale: sc }); x += (q.wd + sp) * sc; }
  }
  // yellow plaque with a leader line from (ax,ay) anchor
  callout(str, ax, ay, bx, by, k, { size = 40, color = '#ffd21f', textCol = '#111', dot = true } = {}) {
    if (k <= 0) return; if (this.blocky) return this.blockyCallout(str, ax, ay, bx, by, k, size, color); const g = this.g; const s = this.s; const S = size * s;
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

  begin() { this.g.clearRect(0, 0, this.W, this.H); }
  // ---------- «Стиль 2» — комикс (см. src/comic.js) ----------
  // enableComic(): все шрифты HUD становятся наклонными, субтитры — заглавные в белых/жёлтых плашках с тенью,
  // в end() рисуется рамка-панель. sfxWord('БАХ!', x, y, k, ...) — звуковое слово во взрыве-облаке.
  enableComic() { this.comic = true; const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'font');
    Object.defineProperty(this.g, 'font', { get() { return d.get.call(this); }, set(v) { d.set.call(this, v.startsWith('italic') ? v : 'italic ' + v); } }); }
  comicWord(str, x, y, S, col, sc) { const g = this.g, s = this.s; g.save(); g.translate(x, y); g.rotate(-0.025); g.scale(sc, sc); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.7, h = S * 1.35;
    g.fillStyle = '#111'; g.fillRect(-w / 2 + 8 * s, -h / 2 + 8 * s, w, h); g.fillStyle = col === '#ffffff' ? '#ffffff' : '#ffe14a'; g.fillRect(-w / 2, -h / 2, w, h); g.lineWidth = 6 * s; g.strokeStyle = '#111'; g.strokeRect(-w / 2, -h / 2, w, h);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.05); g.restore(); }
  sfxWord(str, x, y, k, col = '#ffe14a', bg = '#e8302a', size = 100, rot = -0.12) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.6); g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc);
    g.font = `800 ${size * s}px Mont`; const w = g.measureText(str).width * 0.62 + 90 * s, hh = size * 1.05 * s; g.beginPath(); for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = i % 2 ? 0.72 : 1.0; g.lineTo(Math.cos(a) * w * r, Math.sin(a) * hh * r); } g.closePath();
    g.fillStyle = bg; g.fill(); g.lineWidth = 8 * s; g.strokeStyle = '#111'; g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 18 * s; g.strokeText(str, 0, 6 * s); g.fillStyle = col; g.fillText(str, 0, 6 * s); g.restore(); }
  comicFrame() { const g = this.g, s = this.s, W = this.W, H = this.H, m = 26 * s; g.save(); g.fillStyle = '#f7f1e3'; g.fillRect(0, 0, W, m); g.fillRect(0, H - m, W, m); g.fillRect(0, 0, m, H); g.fillRect(W - m, 0, m, H); g.lineWidth = 9 * s; g.strokeStyle = '#111'; g.strokeRect(m, m, W - 2 * m, H - 2 * m); g.restore(); }
  // ---------- «Стиль 4» — блочные персонажи (см. src/blocky.js) ----------
  // enableBlocky(): субтитр — слово на мягкой «кнопке-кубике»: скруглённая белая плашка с толстой нижней гранью
  // (объём), тёмный текст; ключевое слово — жёлтая плашка. blockyTile(str, x, y, k, bg, fg, size) — та же плашка для заголовков.
  enableBlocky() { this.blocky = true; }
  blockyTile(str, x, y, sc, bg = '#ffffff', fg = '#1d2230', S = 64, side = null) { const g = this.g, s = this.s; g.save(); g.translate(x, y); g.scale(sc, sc); g.font = `800 ${S}px Mont`;
    const w = g.measureText(str).width + S * 1.0, h = S * 1.36, r = h * 0.3, dz = S * 0.16; /* +ширина под утолщённые буквы */ const sideC = side || (bg === '#ffffff' ? '#b9c3d6' : '#d49a12');
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.roundRect(-w / 2 + 4 * s, -h / 2 + dz + 10 * s, w, h, r); g.fill();
    g.fillStyle = sideC; g.beginPath(); g.roundRect(-w / 2, -h / 2 + dz, w, h, r); g.fill();
    g.fillStyle = bg; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, r); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.roundRect(-w / 2 + r * 0.6, -h / 2 + 5 * s, w - r * 1.2, h * 0.16, h * 0.08); g.fill();
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = fg; g.lineWidth = S * 0.045; g.strokeText(str, 0, S * 0.06); g.fillText(str, 0, S * 0.06); g.restore(); }
  // Подпись предмета стиля 4 — «бумажная наклейка»: небольшой кремовый листок с бумажной фактурой, слегка повёрнут,
  // сверху полоска скотча, мягкая тень; к предмету — короткая тёмная стрелочка с лёгким изгибом. Не перебивает внимание:
  // мелкий тёмный текст, без рамок и свечения. Листок ставится ближе к предмету (не дальше ~170 px при 1080).
  paperTex() { if (this._paper) return this._paper; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#fbf5e6'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 1400; i++) { const v = hash(i * 3.1) ; g.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(120,100,60,0.07)'; g.fillRect(hash(i) * 128, hash(i * 7.7) * 128, 1 + hash(i * 1.3) * 2, 1); }
    this._paper = this.g.createPattern(c, 'repeat'); return this._paper; }
  blockyCallout(str, ax, ay, bx, by, k, size = 56, color = '#ffd21f') { const g = this.g, s = this.s; const S = Math.min(48, size * 0.78) * s;
    { const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, M = 170 * s; if (L > M) { bx = ax + dx / L * M; by = ay + dy / L * M; } }
    g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 1.1, h = S * 1.55; bx = clamp(bx, w / 2 + 24 * s, this.W - w / 2 - 24 * s);
    const rot = (hash(str.length * 3.7 + str.charCodeAt(0)) - 0.5) * 0.09; const ak = smooth(seg(k, 0.25, 0.7));
    // стрелочка: из-под листка к предмету, останавливается чуть раньше точки
    if (ak > 0) { const dx = ax - bx, dy = ay - by, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L; const x0 = bx + ux * h * 0.55, y0 = by + uy * h * 0.55;
      const x1 = lerp(x0, ax - ux * 10 * s, ak), y1 = lerp(y0, ay - uy * 10 * s, ak); const cx = (x0 + x1) / 2 - uy * 18 * s, cy = (y0 + y1) / 2 + ux * 18 * s;
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; const path = () => { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); };
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 10 * s; path(); g.stroke(); g.strokeStyle = '#2b2f3a'; g.lineWidth = 5 * s; path(); g.stroke();
      if (ak > 0.9) { const tx = x1 - cx, ty = y1 - cy, tl = Math.hypot(tx, ty) || 1, vx = tx / tl, vy = ty / tl, A = 16 * s; g.beginPath(); g.moveTo(x1 + vx * 4 * s, y1 + vy * 4 * s); g.lineTo(x1 - vx * A - vy * A * 0.6, y1 - vy * A + vx * A * 0.6); g.lineTo(x1 - vx * A + vy * A * 0.6, y1 - vy * A - vx * A * 0.6); g.closePath(); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 5 * s; g.stroke(); g.fillStyle = '#2b2f3a'; g.fill(); }
      g.restore(); }
    const sc = easeOutBack(seg(k, 0, 0.4), 1.8); if (sc <= 0) return;
    g.save(); g.translate(bx, by); g.rotate(rot); g.scale(sc, sc);
    g.fillStyle = 'rgba(60,40,20,0.22)'; g.beginPath(); g.roundRect(-w / 2 + 3 * s, -h / 2 + 6 * s, w, h, 8 * s); g.fill();
    g.fillStyle = this.paperTex(); g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 8 * s); g.fill();
    g.fillStyle = color === '#ffffff' ? '#d9cfb8' : color; g.fillRect(-w / 2, h / 2 - 7 * s, w, 7 * s); // тонкая цветная кромка снизу — цвет подписи
    g.save(); g.rotate(-0.06); g.fillStyle = 'rgba(240,232,200,0.75)'; g.fillRect(-S * 0.9, -h / 2 - 9 * s, S * 1.8, 18 * s); g.restore(); // скотч
    g.fillStyle = '#2b2f3a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, -2 * s); g.restore(); }
  blockyWord(str, x, y, S, key, sc) { this.blockyTile(str, x, y, sc, key ? '#ffd21f' : '#ffffff', '#1d2230', S); }
  end() {
    if (this.comic) this.comicFrame();
    this.tex.needsUpdate = true;
    const ac = this.r.autoClear; this.r.autoClear = false; this.r.render(this.scene, this.cam); this.r.autoClear = ac;
  }
}
