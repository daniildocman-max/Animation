// HUD «Падающий лифт» (стиль 3): субтитры по словам, крестик «не прыгать», кинополосы + хлопушка, прибор скорости,
// стрелки падения, удар о потолок, сноска «ПОТОЛОК», звёздочки, заголовок «СТРАХОВОЧНЫЕ ТРОСЫ», сноска «4–8 ТРОСОВ», галочка.
import * as THREE from 'three';
import { clamp, lerp, seg, smooth, easeOut } from '../lib.js';
import { HUD3 } from '../style3.js';

const WORDS = [[0.0, 'Если'], [0.36, 'лифт'], [0.66, 'внезапно'], [1.06, 'начал'], [1.24, 'падать,'], [1.66, 'не'], [1.8, 'пытайтесь'], [2.18, 'подпрыгнуть,'], [2.82, 'ведь'], [2.96, 'этот'], [3.18, 'трюк'], [3.42, 'работает'], [3.74, 'только'], [4.02, 'в'], [4.26, 'кино.'],
  [4.72, 'Если'], [4.88, 'вы'], [5.06, 'попытаетесь'], [5.54, 'подпрыгнуть,'], [6.28, 'из-за'], [6.44, 'большой'], [6.68, 'скорости'], [7.04, 'падения,'], [7.64, 'вы'], [7.68, 'просто'], [8.02, 'ударитесь'], [8.54, 'о'], [8.7, 'потолок'], [9.02, 'лифта'], [9.34, 'и'], [9.54, 'потеряете'], [9.94, 'сознание.'],
  [10.5, 'Во'], [10.66, 'всех'], [10.84, 'современных'], [11.32, 'лифтах'], [11.7, 'есть'], [11.92, 'страховочные'], [12.62, 'тросы,'], [13.14, 'которые'], [13.28, 'почти'], [13.62, 'никогда'], [13.94, 'не'], [14.16, 'подводят.']];
// short function words are shown together with the next word (as in the reference: «в кино», «о потолок», «не подводят»)
const KEY = new Set(['лифт', 'падать,', 'подпрыгнуть,', 'трюк', 'кино.', 'скорости', 'потолок', 'сознание.', 'страховочные', 'тросы,', 'никогда']);
const JOIN = new Set(['в', 'о', 'и', 'не', 'Во', 'вы']);

export class ElevatorHUD extends HUD3 {
  constructor(renderer, W, H) {
    // merge function words with the next word
    const words = []; for (let i = 0; i < WORDS.length; i++) { const [t, w] = WORDS[i]; if (JOIN.has(w) && i + 1 < WORDS.length && WORDS[i + 1][0] - t < 0.4) { words.push([t, w + ' ' + WORDS[i + 1][1]]); i++; } else words.push([t, w]); }
    const keys = new Set([...KEY, ...words.map((x) => x[1]).filter((s) => s.split(' ').some((p) => KEY.has(p)))]);
    super(renderer, W, H, { words, keys, end: 16.0, subY: 0.735 });
  }
  draw(t, cam, S) {
    this.begin(); const W = this.W, H = this.H, s = this.s; const P = (x, y, z) => this.proj(new THREE.Vector3(x, y, z), cam);
    // кинополосы + хлопушка (кадр «как в кино»)
    const lb = smooth(seg(t, 2.86, 3.0)) * (1 - smooth(seg(t, 4.5, 4.62))); this.letterbox(lb);
    if (t > 3.95 && t < 4.62) this.clapper(W * 0.76, H * 0.62, seg(t, 3.95, 4.1), smooth(seg(t, 4.14, 4.26)), 1.05);
    this.term('ТОЛЬКО В КИНО', t, 3.74, 4.62, 0.17);
    // красный крестик над готовым к прыжку героем
    if (t > 2.18 && t < 2.86) { S.hero.group.updateMatrixWorld(true); const v = new THREE.Vector3(0, 0.5, 0); S.hero.spine.localToWorld(v); const [x, y] = this.proj(v, cam); this.cross(x, y - 40 * s, seg(t, 2.18, 2.5), 85); }
    // прибор скорости + стрелки падения (вид сверху в шахту)
    if (t > 6.28 && t < 7.62) { const v = Math.round(lerp(54, 87, smooth(seg(t, 6.28, 7.5)))); this.meter(W / 2, H * 0.17, seg(t, 6.28, 6.6) * (1 - seg(t, 7.5, 7.62)), 'СКОРОСТЬ ПАДЕНИЯ', String(v), 'км/ч');
      const ph = t * 1.6; for (const dx of [-0.75, 0.75]) { const pts = [0, 1, 2, 3].map((k) => { const [x, y] = P(dx, S.cy - 0.6 - k * 2.2, -0.2); return [x, y]; }); this.arrowDashed(pts, ph, seg(t, 6.35, 6.7) * (1 - seg(t, 7.45, 7.6)), '#ffffff'); } }
    // удар о потолок: звезда-вспышка у макушки
    if (t > 8.02 && t < 8.3) { const [x, y] = P(S.HX, S.cy + S.CH - 0.05, S.HZ); this.burst(x, y, 150 * s, seg(t, 8.02, 8.3), '#ffffff'); }
    // сноска «ПОТОЛОК» на вмятину
    if (t > 8.74 && t < 9.5) { const [x, y] = P(S.HX, S.cy + S.CH - 0.02, S.HZ); this.callout3('ПОТОЛОК', x, y, x + 260 * s, Math.max(y + 170 * s, H * 0.16), seg(t, 8.74, 9.1), { a: 1 - seg(t, 9.38, 9.5) }); }
    // звёздочки над головой (без сознания)
    if ((t > 8.62 && t < 10.45) || t > 14.8) { S.hero.group.updateMatrixWorld(true); const v = new THREE.Vector3(0, 0.75, 0); S.hero.head.localToWorld(v); const [x, y] = this.proj(v, cam); this.dizzy(x, y, t, (t > 14.8 ? seg(t, 14.8, 15.0) : seg(t, 8.62, 8.85)) * 1.3); }
    // «СТРАХОВОЧНЫЕ ТРОСЫ» + «4–8 ТРОСОВ» + галочка
    this.term('СТРАХОВОЧНЫЕ ТРОСЫ', t, 11.92, 13.45, 0.125);
    if (t > 12.62 && t < 13.4) { const [x, y] = P(0.0, S.Y1 + S.RY - 2.0, -1.1); this.callout3('4–8 ТРОСОВ', x, y, x - 200 * s, y + 210 * s, seg(t, 12.62, 12.95), { a: 1 - seg(t, 13.28, 13.4) }); }
    if (t > 13.62 && t < 14.62) { const [x, y] = P(0.0, S.Y1 + 6.5, -1.1); this.check(x + 150 * s, y, seg(t, 13.62, 13.9) * (1 - seg(t, 14.5, 14.62)), 70); }
    this.subtitles(t);
    this.end();
  }
}
