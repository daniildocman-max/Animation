// Экранная графика для «Куда спрятать ключ» (тест стиля 1): субтитры по одному слову, плашки, значки.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOutBack } from '../lib.js';
import { HUDBase } from '../hud2d.js';
import { T } from './keytest.js';

// слова и тайминги — frames/keytest_words.json (текст — из сценария); первое слово сдвинуто на начало речи (0,3 с)
const WORDS = [[0.3, 'Куда'], [0.86, 'спрятать'], [1.28, 'запасной'], [1.78, 'ключ'], [3.04, 'Под'], [3.2, 'коврик'], [3.56, 'первое'], [3.94, 'место'], [4.38, 'где'], [4.5, 'ищут'], [4.7, 'воры'],
  [5.96, 'Лучше'], [6.2, 'в'], [6.34, 'цветочный'], [6.8, 'горшок'], [7.18, 'с'], [7.3, 'двойным'], [7.6, 'дном']];
const KEYS = new Set(['ключ', 'коврик', 'первое', 'воры', 'цветочный', 'горшок', 'двойным', 'дном']);

export class KeyHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEYS, group: new Set(), end: 8.4, subY: 0.785 }); }
  cross(x, y, r, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2.2); g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(0.05); g.lineCap = 'round';
    for (const [w, c] of [[r * 0.34, '#111'], [r * 0.22, '#e8302a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); } g.restore(); }
  check(x, y, r, k) { if (k <= 0) return; const g = this.g; const sc = easeOutBack(clamp(k * 3), 2.2); g.save(); g.translate(x, y); g.scale(sc, sc); g.lineCap = 'round'; g.lineJoin = 'round';
    g.fillStyle = '#3ac25a'; g.strokeStyle = '#111'; g.lineWidth = r * 0.12; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke();
    for (const [w, c] of [[r * 0.36, '#111'], [r * 0.22, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.5, -r * 0.35); g.stroke(); } g.restore(); }
  sparkle(x, y, r, k, t) { if (k <= 0 || k >= 1) return; const g = this.g; g.save(); g.translate(x, y); g.rotate(t * 2); const sc = Math.sin(clamp(k) * Math.PI) ** 0.6; g.scale(sc, sc);
    g.fillStyle = '#ffffff'; g.shadowColor = 'rgba(255,230,150,0.9)'; g.shadowBlur = r * 0.6; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * 0.14 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s, W = this.W, Hh = this.H; const P = (v) => this.proj(v, cam); const wp = (o, x = 0, y = 0, z = 0) => { o.updateMatrixWorld(true); return P(o.localToWorld(new THREE.Vector3(x, y, z))); };
    const win = (a, b, f = 0.2) => (t < a || t > b ? 0 : Math.min(seg(t, a, a + 0.3), 1 - seg(t, b - f, b)));
    // заголовок-вопрос
    { const k = win(0.25, 2.8); if (k > 0) { this.text('КУДА СПРЯТАТЬ', W / 2, Hh * 0.11, 92 * s, '#ffffff', { scale: easeOutBack(clamp(k * 3), 2), stroke: 0.17, rot: -0.03 }); this.text('КЛЮЧ?', W / 2, Hh * 0.11 + 100 * s, 120 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3 - 0.2), 2), stroke: 0.17, rot: -0.03 }); } }
    if (t > 0.3 && t < 1.8) { const [x, y] = this.headTop(c.hero, cam, 0.25); this.question(x + 60 * s, y, seg(t, 0.4, 1.8), 0.9); }
    // блеск ключа в руке
    if (t > T.KEY && t < 2.9) { const [x, y] = wp(c.keyHand); this.sparkle(x + 25 * s, y - 20 * s, 110 * s, seg(t, T.KEY, T.KEY + 0.7), t); this.sparkle(x - 40 * s, y + 30 * s, 60 * s, seg(t, T.KEY + 0.25, T.KEY + 0.9), t); }
    // под ковриком
    { const k = win(3.3, 4.38, 0.1); if (k > 0) { const [x, y] = wp(c.keyMat); this.callout('ПЕРВОЕ МЕСТО', x, y, x + 40 * s, y - 330 * s, k, { size: 50 }); } }
    // вор
    { const k = win(T.THIEF + 0.05, 5.1); if (k > 0) { const [x, y] = this.headTop(c.thief, cam, 0.3); this.exclaim(x - 40 * s, y, seg(t, T.THIEF + 0.05, T.THIEF + 0.4), 0.9); this.callout('ВОР', x, y + 170 * s, x - 300 * s, y + 280 * s, k, { size: 54, color: '#e8302a', textCol: '#ffffff' }); } }
    // не туда
    { const k = win(T.NO, 5.95, 0.1); if (k > 0) { const [x, y] = wp(c.keyMat); this.cross(x, y - 20 * s, 150 * s, seg(t, T.NO, T.NO + 0.5)); this.text('НЕ ТУДА!', W / 2, Hh * 0.14, 110 * s, '#e8302a', { scale: easeOutBack(clamp(k * 3), 2), stroke: 0.17, rot: -0.04 }); } }
    // двойное дно
    { const k = win(T.DOUBLE, 8.35); if (k > 0) { const [x, y] = wp(c.pot.back, 0, 0.08, -0.02); this.callout('ДВОЙНОЕ ДНО', x, y, x + 200 * s, y - 470 * s, k, { size: 54 }); const [kx, ky] = wp(c.keyPot, 0.05); this.sparkle(kx, ky, 90 * s, seg(t, T.DOUBLE + 0.2, T.DOUBLE + 0.9), t); } }
    { const k = win(T.POT + 0.2, 8.35); if (k > 0) { const [x, y] = wp(c.pot.back, 0, 0.75, 0); this.text('ТАЙНИК', x, y, 80 * s, '#ffd21f', { scale: easeOutBack(clamp(k * 3), 2), stroke: 0.17, rot: -0.04 }); } }
    // финал: вор не нашёл, герой доволен
    if (t > T.END) { const [x, y] = this.headTop(c.thief, cam, 0.25); this.question(x, y, seg(t, 9.0, 10), 1.0); this.question(x + 90 * s, y + 40 * s, seg(t, 9.25, 10), 0.7);
      const [hx, hy] = this.headTop(c.hero, cam, 0.3); this.check(hx, hy - 20 * s, 60 * s, seg(t, T.END + 0.4, T.END + 1.0)); this.text('НАДЁЖНО!', W / 2, Hh * 0.12, 110 * s, '#3ac25a', { scale: easeOutBack(clamp(seg(t, T.END + 0.3, T.END + 0.7) * 1), 2), stroke: 0.17, rot: -0.04 }); }
    this.subtitles(t);
    this.end();
  }
}
