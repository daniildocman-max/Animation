// Overlay for «Отмыв денег» (стиль 4: субтитры-кнопки, бумажные наклейки только на предметах, заголовки, штампы)
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut, easeOutBack, hash } from '../lib.js';
import { HUDBase } from '../hud2d.js';

const WORDS = [[0.0, 'Если'], [0.3, 'ты'], [0.48, 'случайно'], [0.96, 'нашёл'], [1.2, 'пять'], [1.42, 'миллионов'], [1.78, 'долларов'], [2.12, 'наличными,'], [2.78, 'не'], [2.9, 'неси'], [3.14, 'их'], [3.3, 'в'], [3.44, 'банк'], [3.64, 'и'], [3.7, 'не'], [3.86, 'покупай'], [4.14, 'спорткар,'], [4.7, 'тебя'], [4.86, 'накроют'], [5.28, 'через'], [5.5, 'час.'],
  [6.08, 'Сначала'], [6.42, 'открой'], [6.74, 'бизнес'], [7.02, 'с'], [7.14, 'потоком'], [7.5, 'налички:'], [8.08, 'автомойку'], [8.42, 'самообслуживания,'], [9.3, 'прачечную'], [9.74, 'или'], [9.96, 'кофейню,'], [10.4, 'и'], [10.64, 'каждый'], [10.92, 'день'], [11.1, 'подмешивай'], [11.58, 'туда'], [11.76, 'по'], [11.94, 'паре'], [12.14, 'тысяч'], [12.36, 'из'], [12.54, 'своей'], [12.82, 'кучи.'],
  [13.26, 'Дальше'], [13.58, 'запускай'], [13.92, 'пару'], [14.12, 'фейковых'], [14.52, 'онлайн-магазинов'], [15.18, 'и'], [15.36, 'оплачивай'], [15.82, 'сам'], [15.98, 'себе'], [16.22, 'несуществующие'], [16.94, 'услуги'], [17.28, 'с'], [17.48, 'разных'], [17.72, 'карт.'],
  [18.08, 'Чтобы'], [18.28, 'ускориться,'], [18.86, 'скупай'], [19.12, 'на'], [19.18, 'аукционах'], [19.62, 'дешёвый'], [19.96, 'антиквариат'], [20.44, 'или'], [20.62, 'картины,'], [21.24, 'искусственно'], [21.6, 'разгоняй'], [21.92, 'цену'], [22.18, 'через'], [22.34, 'подставных'], [22.78, 'людей'], [23.02, 'и'], [23.26, 'перепродавай'], [23.7, 'сам'], [23.92, 'себе'], [24.14, 'по'], [24.28, 'белому'], [24.56, 'договору.'],
  [25.12, 'А'], [25.3, 'остаток'], [25.58, 'загоняй'], [25.88, 'в'], [25.96, 'крипту'], [26.22, 'через'], [26.4, 'обменники,'], [26.9, 'покупай'], [27.26, 'дешёвые'], [27.7, 'NFT'], [28.0, 'и'], [28.24, 'выкупай'], [28.6, 'их'], [28.72, 'сам'], [28.88, 'у'], [29.0, 'себя'], [29.18, 'с'], [29.32, 'других'], [29.52, 'кошельков.'],
  [30.14, 'Прогоняй'], [30.52, 'всё'], [30.62, 'через'], [30.88, 'пару'], [31.06, 'лет,'], [31.52, 'честно'], [31.68, 'плати'], [31.94, 'налоги'], [32.34, 'и'], [32.52, 'вот'], [32.7, 'у'], [32.78, 'тебя'], [33.02, 'абсолютно'], [33.66, 'чистые'], [34.02, 'миллионы.'],
  [34.66, 'Поздравляю,'], [35.24, 'ты'], [35.36, 'только'], [35.6, 'что'], [35.78, 'легализовал'], [36.3, 'целое'], [36.68, 'состояние.'], [37.4, 'Подпишись!']];
const KEY = new Set(['пять', 'миллионов', 'долларов', 'наличными,', 'банк', 'спорткар,', 'накроют', 'час.', 'бизнес', 'налички:', 'автомойку', 'прачечную', 'кофейню,', 'каждый', 'подмешивай', 'кучи.', 'фейковых', 'онлайн-магазинов', 'несуществующие', 'услуги', 'карт.',
  'аукционах', 'антиквариат', 'картины,', 'разгоняй', 'цену', 'подставных', 'белому', 'договору.', 'крипту', 'обменники,', 'NFT', 'кошельков.', 'лет,', 'налоги', 'чистые', 'миллионы.', 'легализовал', 'состояние.', 'Подпишись!']);

export class LaunderHUD extends HUDBase {
  constructor(renderer, W, H, end) { super(renderer, W, H, { words: WORDS, keys: KEY, group: new Set(), end, subY: 0.785 }); this.enableBlocky(); }
  stamp(str, k, col = '#e8302a', y = 0.3, size = 120, rot = -0.14) {
    if (k <= 0) return; const g = this.g, s = this.s; const sc = k < 0.25 ? lerp(2.4, 1, easeOut(k / 0.25)) : 1; const S = size * s;
    g.save(); g.translate(this.W / 2, this.H * y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 5); g.font = `800 ${S}px Mont`; const w = g.measureText(str).width + S * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.fill();
    g.strokeStyle = col; g.lineWidth = 14 * s; g.beginPath(); g.roundRect(-w / 2, -S * 0.68, w, S * 1.36, 18 * s); g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, S * 0.06); g.restore();
  }
  clock(x, y, r, t, k) { if (k <= 0) return; const g = this.g, s = this.s; const sc = easeOutBack(clamp(k * 3), 2); g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(6 * s, 8 * s, r, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.strokeStyle = '#1d2230'; g.lineWidth = 10 * s; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke();
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.lineWidth = 5 * s; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78); g.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9); g.stroke(); }
    g.fillStyle = 'rgba(232,48,42,0.35)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r * 0.75, -Math.PI / 2, -Math.PI / 2 + k * 6.283); g.closePath(); g.fill();
    const a = -Math.PI / 2 + t * 9; g.strokeStyle = '#e8302a'; g.lineWidth = 8 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7); g.stroke();
    g.strokeStyle = '#1d2230'; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a / 12) * r * 0.45, Math.sin(a / 12) * r * 0.45); g.stroke(); g.restore();
    this.text('1 ЧАС', x, y + r + 50 * s, 64 * s, '#ffffff', { scale: sc }); }
  plus(str, x, y, t0, t, col = '#7ed957', size = 60) { const u = (t - t0) / 0.9; if (u < 0 || u > 1) return; this.text(str, x, y - u * 140 * this.s, size * this.s, col, { alpha: u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25, scale: easeOutBack(clamp(u * 5), 2) }); }

  draw(t, cam, c) {
    this.begin(); const s = this.s; const V = (x, y, z) => new THREE.Vector3(x, y, z); const P = (v) => this.proj(v, cam); const Hd = (ch, up = 0.3) => this.headTop(ch, cam, up);
    const lab = (str, v, dx, dy, k, color = '#ffd21f', size = 54) => { const [x, y, z] = P(v); if (z > 1) return; this.callout(str, x, y, x + dx * s, y + dy * s, k, { size, color }); };
    const bp = c.bagPos;
    // ---- хук: сумка с неба ----
    if (t > 0.1 && t < 0.62) { const [x, y] = P(V(bp.x, 0.4, bp.z)); this.burst(x + 30 * s, y - 120 * s, 140 * s, seg(t, 0.1, 0.62), '#ffffff', 'БУХ!'); }
    if (t > 0.5 && t < 1.25) { const [x, y] = Hd(c.hero, 0.25); this.exclaim(x - 40 * s, y, seg(t, 0.5, 0.7), 0.9); }
    if (t > 1.18 && t < 2.72) { const out = 1 - seg(t, 2.6, 2.72); this.title('$5 000 000', this.H * 0.09, seg(t, 1.2, 1.45) * out, 150, '#7ed957'); if (t > 2.1) this.title('НАЛИЧНЫМИ!', this.H * 0.09 + 140 * s, seg(t, 2.12, 2.35) * out, 92, '#ffd21f'); }
    // ---- банк / спорткар / полиция ----
    if (t > 3.1 && t < 3.66) this.stamp('НЕ В БАНК!', seg(t, 3.12, 3.66), '#e8302a', 0.2, 120);
    if (t > 3.2 && t < 3.62) { const [x, y] = Hd(c.hero, 0.1); this.sweat(x + 30 * s, y + 20 * s, t * 1.3, 1); }
    if (t > 4.12 && t < 4.72) { c.car.updateMatrixWorld(true); lab('СПОРТКАР', c.car.localToWorld(V(1.4, 0.85, 0.6)), 60, -260, seg(t, 4.14, 4.4), '#ff9a3a'); }
    if (t > 4.86 && t < 6.05) this.stamp('НАКРЫЛИ!', seg(t, 4.86, 6.05), '#e8302a', 0.16, 130);
    if (t > 5.28 && t < 6.05) this.clock(this.W * 0.5, this.H * 0.34, 95 * s, t - 5.28, smooth(seg(t, 5.28, 5.95)));
    if (t > 5.5 && t < 6.05) { const [x, y] = Hd(c.officer, 0.3); this.text('СТОЯТЬ!', x - 40 * s, y - 30 * s, 60 * s, '#ff4a3a', { scale: easeOutBack(seg(t, 5.5, 5.7), 2), rot: -0.06 }); }
    // ---- бизнесы ----
    if (t > 7.1 && t < 8.0) { for (const [x, d] of [[-4.4, 0], [0, 0.18], [4.4, 0.36]]) { const [px, py] = P(V(x, 3.0, 0)); for (let k = 0; k < 3; k++) this.plus('+$', px + (k - 1) * 70 * s, py - 30 * s, 7.15 + d + k * 0.17, t, '#7ed957', 64); } }
    if (t > 10.8 && t < 13.2) { const [x, y] = P(V(c.reg.x, c.reg.y + 0.45, c.reg.z)); for (let n = 0; n < 4; n++) this.plus('+2 000 $', x, y, 11.15 + n * 0.6, t, '#7ed957', 58); }
    if (t > 11.55 && t < 12.3) lab('КАССА', V(c.reg.x, c.reg.y + 0.3, c.reg.z), -120, -230, seg(t, 11.58, 11.85));
    if (t > 12.5 && t < 13.2) lab('ТВОЯ КУЧА', V(c.pile.x, 0.55, c.pile.z), -30, -300, seg(t, 12.54, 12.8), '#7ed957');
    // ---- офис ----
    if (t > 17.5 && t < 18.05) { c.hCardFan.updateMatrixWorld(true); lab('КАРТЫ', c.hCardFan.localToWorld(V(0, 0.15, 0)), 120, -200, seg(t, 17.52, 17.75)); }
    // ---- аукцион ----
    if (t > 18.9 && t < 19.5) { const [x, y] = Hd(c.auctioneer, 0.35); this.text('ПРОДАНО!', x - 80 * s, y - 20 * s, 62 * s, '#ffd21f', { scale: easeOutBack(seg(t, 18.92, 19.1), 2), rot: -0.08 }); }
    if (t > 19.95 && t < 20.6) { c.vase.updateMatrixWorld(true); lab('АНТИКВАРИАТ', c.vase.localToWorld(V(0, 1.35, 0)), -40, -260, seg(t, 19.97, 20.2), '#ffd21f'); }
    if (t > 20.6 && t < 21.2) { c.easel.updateMatrixWorld(true); lab('КАРТИНА', c.easel.localToWorld(V(0, 1.6, 0.1)), 40, -230, seg(t, 20.62, 20.85), '#ffd21f'); }
    if (t > 22.3 && t < 22.98) { const st = c.stooges[1]; st.group.updateMatrixWorld(true); const v = V(0, 0.55, 0); st.head.localToWorld(v); lab('ПОДСТАВНЫЕ', v, 140, -230, seg(t, 22.34, 22.6), '#ff9a3a'); }
    if (t > 21.3 && t < 23.0) { c.stooges.forEach((st, i) => { if (!st.group.visible) return; const [x, y] = Hd(st, 0.3); this.text('↑', x + 40 * s, y - ((t * 1.5 + i * 0.33) % 1) * 60 * s, 70 * s, '#7ed957', { alpha: 0.9 }); }); }
    if (t > 23.7 && t < 24.25) { c.twin.group.updateMatrixWorld(true); const v = V(0, 0.75, 0); c.twin.head.localToWorld(v); lab('ЭТО ТОЖЕ ТЫ', v, 60, -200, seg(t, 23.72, 23.95), '#7ad8ff'); }
    if (t > 24.28 && t < 25.05) { c.contract.updateMatrixWorld(true); lab('БЕЛЫЙ ДОГОВОР', c.contract.localToWorld(V(0, 0.17, 0)), -40, -330, seg(t, 24.3, 24.55), '#ffffff'); }
    // ---- крипта ----
    if (t > 26.4 && t < 26.9) lab('ОБМЕННИК', V(c.kiosk.x, 2.5, c.kiosk.z + 0.7), -80, -200, seg(t, 26.42, 26.65), '#f7a21f');
    if (t > 27.68 && t < 28.25) lab('NFT', V(c.board.x - 0.85, 2.7, c.board.z + 0.05), -60, -330, seg(t, 27.7, 27.95), '#ff7ad8');
    if (t > 29.3 && t < 30.05) lab('ДРУГИЕ КОШЕЛЬКИ', V(c.board.x + 0.45, 2.2, c.board.z + 0.05), -30, -380, seg(t, 29.32, 29.6), '#7ad8ff');
    // ---- стирка ----
    if (t > 30.9 && t < 31.5) this.title('2 ГОДА СПУСТЯ', this.H * 0.1, seg(t, 30.9, 31.1) * (1 - seg(t, 31.38, 31.5)), 96, '#ffffff');
    if (t > 31.92 && t < 32.48) { c.taxBox.updateMatrixWorld(true); lab('НАЛОГИ', c.taxBox.localToWorld(V(0, 0.2, 0)), 40, -260, seg(t, 31.94, 32.2), '#7ad8ff'); }
    if (t > 32.05 && t < 32.5) { const [x, y] = Hd(c.inspector, 0.3); this.text('ВСЁ ЧЕСТНО!', x, y - 20 * s, 56 * s, '#7ed957', { scale: easeOutBack(seg(t, 32.05, 32.25), 2) }); }
    if (t > 33.0 && t < 34.62) { const out = 1 - seg(t, 34.5, 34.62); this.title('ЧИСТЫЕ', this.H * 0.085, seg(t, 33.66, 33.9) * out, 140, '#7ad8ff'); this.title('МИЛЛИОНЫ', this.H * 0.085 + 130 * s, seg(t, 34.02, 34.25) * out, 120, '#ffffff'); }
    // ---- финал ----
    if (t > 34.66 && t < 35.75) this.title('ПОЗДРАВЛЯЮ!', this.H * 0.09, seg(t, 34.68, 34.95) * (1 - seg(t, 35.62, 35.75)), 112, '#ffd21f');
    if (t > 35.78 && t < 37.35) this.stamp('ЛЕГАЛЬНО ✓', seg(t, 35.78, 37.35), '#2a9a4a', 0.13, 104, -0.1);
    if (t > 37.4) { this.title('ПОДПИШИСЬ!', this.H * 0.1, seg(t, 37.42, 37.7), 124, '#ffd21f'); }
    this.subtitles(t);
    this.end();
  }
}
