// HUD для «Тест: Утка и Лис» (стиль 4): субтитры-кнопки по одному слову, заголовки, «КРЯ!», ноты, искры подмигивания.
import * as THREE from 'three';
import { clamp, seg, smooth, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

// реплики (озвучки нет — слова совпадают с движением рта, см. TALK в animals_test.js)
export const WORDS = [[0, ''], [1.3, 'Йоу!'], [1.85, 'Я'], [2.05, 'Утка!'], [2.75, ''],
  [5.55, 'Смотри'], [5.95, 'мне'], [6.15, 'в'], [6.3, 'глаза'], [6.9, ''],
  [7.25, 'КРЯ!'], [8.2, ''], [8.5, 'Пока!'], [9.4, ''],
  [12.35, 'О!'], [12.8, ''], [13.1, 'Привет,'], [13.6, 'я'], [13.8, 'Лис'], [14.25, 'геймер'], [15.0, ''],
  [15.2, 'Победа!'], [16.3, ''], [17.15, 'Подмигну'], [17.7, 'тебе'], [18.3, ''], [18.85, 'Ещё'], [19.15, 'катку?'], [20, '']];
const KEY = new Set(['Утка!', 'КРЯ!', 'Лис', 'геймер', 'Победа!']);

export class AnimalsHUD extends HUDBase {
  constructor(renderer, W, H) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end: 20, subY: 0.785 }); this.enableBlocky(); }
  notes(x, y, t, k) { if (k <= 0) return; for (let i = 0; i < 3; i++) { const u = (t * 0.9 + i / 3) % 1; this.text(i % 2 ? '♫' : '♪', x + (i - 1) * 70 * this.s + Math.sin(t * 4 + i) * 14 * this.s, y - u * 150 * this.s, 76 * this.s, i % 2 ? '#ffd21f' : '#ffffff', { alpha: k * Math.sin(u * Math.PI), rot: Math.sin(t * 3 + i) * 0.2 }); } }
  sparkle(x, y, k) { if (k <= 0 || k >= 1) return; const s = this.s; const sc = Math.sin(k * Math.PI); for (let i = 0; i < 3; i++) { const a = -0.6 + i * 0.7; this.g.save(); this.g.globalAlpha = sc; this.star(x + Math.cos(a) * 60 * s * (0.6 + k), y - 30 * s + Math.sin(a) * 40 * s, (16 + 8 * (i === 1)) * s * sc, i === 1 ? '#ffffff' : '#ffd21f'); this.g.restore(); } }
  star(x, y, r, col) { const g = this.g; g.save(); g.translate(x, y); g.beginPath(); for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 4; const q = i % 2 ? r * 0.32 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fillStyle = col; g.fill(); g.lineWidth = 3 * this.s; g.strokeStyle = 'rgba(30,30,40,0.6)'; g.stroke(); g.restore(); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const P = (v) => this.proj(v, cam);
    const head = (ch, x = 0, y = 0.3, z = 0) => { ch.group.updateMatrixWorld(true); return P(ch.head.localToWorld(new THREE.Vector3(x, y, z))); };
    // ---- утка ----
    if (t < 9.9) {
      if (t > 0.5 && t < 2.9) { const out = 1 - seg(t, 2.6, 2.9); this.title('УТКА', this.H * 0.1, seg(t, 0.55, 0.85) * out, 150, '#ffd21f'); this.title('ТЕСТ · СТИЛЬ 4', this.H * 0.1 + 128 * s, seg(t, 0.75, 1.05) * out, 70, '#ffffff'); }
      if (t > 0.5 && t < 0.95) { const [x, y] = P(c.duck.group.position.clone()); this.burst(x + 150 * s, y - 60 * s, 110 * s, seg(t, 0.5, 0.95), '#ffffff', 'БУХ!'); }
      if (t > 3.1 && t < 5.4) { const [x, y] = head(c.duck, 0, 0.75); this.notes(x, y, t, smooth(seg(t, 3.1, 3.4)) * (1 - seg(t, 5.1, 5.4))); }
      if (t > 6.05 && t < 6.7) { const [x, y] = head(c.duck, 0.12, 0.38, 0.3); this.sparkle(x, y, seg(t, 6.05, 6.7)); }
      if (t > 7.2 && t < 8.0) { const [x, y] = head(c.duck, 0, 0.18, 0.45); this.burst(x + 230 * s, y - 330 * s, 150 * s, seg(t, 7.2, 8.0), '#ffd21f', 'КРЯ!'); }
    } else {
      // ---- лис ----
      if (t > 10.3 && t < 12.3) { const out = 1 - seg(t, 12.0, 12.3); this.title('ЛИС', this.H * 0.1, seg(t, 10.35, 10.65) * out, 150, '#ff9a3c'); this.title('ТЕСТ · СТИЛЬ 4', this.H * 0.1 + 128 * s, seg(t, 10.55, 10.85) * out, 70, '#ffffff'); }
      if (t > 14.25 && t < 15.0) { const [x, y] = P(c.pad.getWorldPosition(new THREE.Vector3())); this.callout('ДЖОЙСТИК', x, y, x + 170 * s, y - 120 * s, smooth(seg(t, 14.25, 14.6)) * (1 - seg(t, 14.85, 15.0)), { color: '#3ff0ff' }); }
      if (t > 15.2 && t < 16.9) { const [x, y] = head(c.fox, 0, 0.8); this.notes(x, y, t, smooth(seg(t, 15.3, 15.6)) * (1 - seg(t, 16.6, 16.9))); }
      if (t > 17.55 && t < 18.2) { const [x, y] = head(c.fox, 0.12, 0.38, 0.3); this.sparkle(x, y, seg(t, 17.55, 18.2)); }
    }
    this.subtitles(t);
    this.end();
  }
}
