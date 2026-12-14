// «Стиль 4» — блочные персонажи (в духе игр-конструкторов: квадратное туловище, руки и ноги-брусья,
// крупная голова-кубик со скруглёнными рёбрами, простое нарисованное лицо). Мир — как в стиле 1 (пластилин).
// BlockyChar повторяет интерфейс Char3D: те же опции (skin, hair, coat, pants, shoes, sole, hat, hatColor, skirt,
// cuff, shoeStripe, mustache, beard, scarf, buttons…), те же узлы (group, hips, spine, head, hair, arms, elbows,
// hands, legs, knees, feet, faceMesh) и методы pose(p) / setFace(f) — поэтому позы, walkPose/mixPose,
// holdIn(предмет, рука) и шапки из историй работают без изменений. Суставы стоят там же, где у Char3D.
// Пластилиновую фактуру (clay bump) на блочных людей НЕ накладывать — они гладкие «пластиковые» (flag noClay).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';


const pl = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0, ...extra });
function mesh(geo, mat, parent, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; }
const geoCache = new Map();
// скруглённый брусок; down=true — верх бруска в точке крепления (сустав), брусок висит вниз
export function block(w, h, d, r = 0.03, down = false) {
  const key = [w, h, d, r, down].join(); if (geoCache.has(key)) return geoCache.get(key);
  const g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)); if (down) g.translate(0, -h / 2, 0);
  geoCache.set(key, g); return g;
}

// ---------- лицо: плоская наклейка на переднюю грань головы ----------
const faceCache = new Map();
// Варианты лица «усы и щетина» (faceStyle 6 + faceVar): { must: chevron|handlebar|pencil|walrus|none, beard: stubble|full|goatee|chin|anchor|none,
// brow: thick|thin|uni|angry|bushy, eyes: oval|dot|lid|squint, extra: scar|bags|wrinkles|none }. Выражение то же — уверенная улыбка.
function beardFace(g, S, cx, ey, ink, o) {
  const v = o.faceVar, hc = v.color || o.hair || '#3a2416'; g.lineCap = 'round'; g.lineJoin = 'round';
  const fill = (c, f) => { g.fillStyle = c; g.beginPath(); f(); g.fill(); };
  // борода — под ртом
  const B = v.beard;
  if (B === 'stubble') { g.fillStyle = 'rgba(60,40,30,0.22)'; g.beginPath(); g.moveTo(cx - 120, S * 0.6); g.quadraticCurveTo(cx, S * 1.02, cx + 120, S * 0.6); g.lineTo(cx + 130, S * 0.95); g.lineTo(cx - 130, S * 0.95); g.closePath(); g.fill(); }
  if (B === 'full') fill(hc, () => { g.moveTo(cx - 150, S * 0.5); g.lineTo(cx - 128, S * 0.62); g.quadraticCurveTo(cx, S * 0.66, cx + 128, S * 0.62); g.lineTo(cx + 150, S * 0.5); g.lineTo(cx + 140, S * 0.82); g.quadraticCurveTo(cx, S * 1.05, cx - 140, S * 0.82); g.closePath(); });
  if (B === 'goatee') fill(hc, () => { g.moveTo(cx - 42, S * 0.745); g.quadraticCurveTo(cx, S * 0.735, cx + 42, S * 0.745); g.quadraticCurveTo(cx + 36, S * 0.83, cx, S * 0.845); g.quadraticCurveTo(cx - 36, S * 0.83, cx - 42, S * 0.745); });
  if (B === 'chin') fill(hc, () => { g.moveTo(cx - 16, S * 0.75); g.lineTo(cx + 16, S * 0.75); g.lineTo(cx + 9, S * 0.8); g.lineTo(cx - 9, S * 0.8); g.closePath(); });
  if (B === 'anchor') fill(hc, () => { g.moveTo(cx - 90, S * 0.72); g.quadraticCurveTo(cx, S * 0.78, cx + 90, S * 0.72); g.quadraticCurveTo(cx + 60, S * 0.86, cx, S * 0.87); g.quadraticCurveTo(cx - 60, S * 0.86, cx - 90, S * 0.72); });
  // брови
  for (const sx of [-1, 1]) { const x = cx + sx * 92, up = sx > 0 ? -10 : 0; g.fillStyle = hc;
    if (v.brow === 'thin') { g.strokeStyle = hc; g.lineWidth = 9; g.beginPath(); g.moveTo(x - 40, ey - 46 + up); g.quadraticCurveTo(x, ey - 64 + up, x + 40, ey - 48 + up); g.stroke(); }
    else if (v.brow === 'angry') { g.beginPath(); g.moveTo(x - sx * 50, ey - 58 + up); g.lineTo(x + sx * 46, ey - 38 + up); g.lineTo(x + sx * 44, ey - 22 + up); g.lineTo(x - sx * 50, ey - 40 + up); g.closePath(); g.fill(); }
    else if (v.brow === 'bushy') { for (let k = 0; k < 9; k++) { const u = k / 8; g.beginPath(); g.ellipse(x - sx * 50 + sx * u * 100, ey - 44 - Math.sin(u * 3.1) * 16 + up, 14, 11, 0, 0, 7); g.fill(); } }
    else { const th = 18; g.beginPath(); g.moveTo(x - sx * 50, ey - 36); g.quadraticCurveTo(x, ey - 70 + up, x + sx * 50, ey - 50 + up); g.lineTo(x + sx * 44, ey - 50 + th + up); g.quadraticCurveTo(x, ey - 70 + th * 1.4 + up, x - sx * 50, ey - 36 + th); g.closePath(); g.fill(); } }
  if (v.brow === 'uni') { g.fillStyle = hc; g.fillRect(cx - 50, ey - 54, 100, 14); }
  // глаза
  for (const sx of [-1, 1]) { const x = cx + sx * 92; g.fillStyle = ink; g.strokeStyle = ink;
    if (v.eyes === 'dot') { g.beginPath(); g.arc(x, ey + 4, 15, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 5, ey - 2, 4.5, 0, 7); g.fill(); }
    else if (v.eyes === 'lid') { g.save(); g.beginPath(); g.moveTo(x - 40, ey + 6); g.quadraticCurveTo(x, ey - 22, x + 40, ey + 6); g.quadraticCurveTo(x, ey + 22, x - 40, ey + 6); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.clip(); g.fillStyle = ink; g.beginPath(); g.arc(x + sx * 3, ey + 8, 15, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + sx * 3 - 5, ey + 6, 4, 0, 7); g.fill(); g.restore(); g.lineWidth = 12; g.beginPath(); g.moveTo(x - 44, ey + 2); g.quadraticCurveTo(x, ey - 6, x + 44, ey); g.stroke(); }
    else if (v.eyes === 'squint') { g.lineWidth = 11; g.beginPath(); g.moveTo(x - 34, ey + 8); g.quadraticCurveTo(x, ey - 10, x + 34, ey + 8); g.stroke(); }
    else { g.beginPath(); g.ellipse(x, ey + 6, 18, 26, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 5, ey - 2, 5, 0, 7); g.fill(); g.lineWidth = 9; g.beginPath(); g.moveTo(x - 34, ey - 18); g.quadraticCurveTo(x, ey - 34, x + 34, ey - 18); g.stroke(); }
    if (v.extra === 'bags') { g.lineWidth = 4; g.strokeStyle = 'rgba(80,40,30,0.5)'; g.beginPath(); g.moveTo(x - 24, ey + 36); g.quadraticCurveTo(x, ey + 46, x + 24, ey + 36); g.stroke(); }
    if (v.extra === 'wrinkles') { g.lineWidth = 4; g.strokeStyle = 'rgba(80,40,30,0.5)'; for (let k = 0; k < 2; k++) { g.beginPath(); g.moveTo(x + sx * 46, ey - 6 + k * 14); g.lineTo(x + sx * 62, ey - 10 + k * 18); g.stroke(); } } }
  if (v.extra === 'wrinkles') { g.lineWidth = 4; g.strokeStyle = 'rgba(80,40,30,0.45)'; for (let k = 0; k < 2; k++) { g.beginPath(); g.moveTo(cx - 60, ey - 100 + k * 14); g.quadraticCurveTo(cx, ey - 108 + k * 14, cx + 60, ey - 100 + k * 14); g.stroke(); } }
  if (v.extra === 'scar') { g.lineWidth = 6; g.strokeStyle = 'rgba(150,60,50,0.75)'; g.beginPath(); g.moveTo(cx + 72, ey - 66); g.lineTo(cx + 112, ey + 40); g.stroke(); g.lineWidth = 3; for (let k = 0; k < 4; k++) { const u = 0.15 + k * 0.23, px = cx + 72 + 40 * u, py = ey - 66 + 106 * u; g.beginPath(); g.moveTo(px - 10, py + 4); g.lineTo(px + 10, py - 4); g.stroke(); } }
  // рот — тот же
  const my = S * 0.7; g.strokeStyle = ink; g.lineWidth = 11; g.beginPath(); g.moveTo(cx - 70, my - 8); g.quadraticCurveTo(cx - 10, my + 30, cx + 74, my - 16); g.stroke();
  g.lineWidth = 7; g.beginPath(); g.moveTo(cx - 80, my - 18); g.quadraticCurveTo(cx - 82, my - 4, cx - 74, my + 4); g.stroke(); g.beginPath(); g.moveTo(cx + 86, my - 30); g.quadraticCurveTo(cx + 90, my - 14, cx + 82, my - 4); g.stroke();
  // усы — поверх рта
  const M = v.must; g.fillStyle = hc;
  if (M === 'chevron') fill(hc, () => { g.moveTo(cx, S * 0.62); g.quadraticCurveTo(cx - 60, S * 0.6, cx - 92, S * 0.69); g.quadraticCurveTo(cx - 50, S * 0.66, cx, S * 0.67); g.quadraticCurveTo(cx + 50, S * 0.65, cx + 96, S * 0.67); g.quadraticCurveTo(cx + 60, S * 0.59, cx, S * 0.62); });
  if (M === 'handlebar') { fill(hc, () => { g.moveTo(cx, S * 0.62); g.quadraticCurveTo(cx - 70, S * 0.6, cx - 100, S * 0.66); g.quadraticCurveTo(cx - 130, S * 0.7, cx - 128, S * 0.6); g.quadraticCurveTo(cx - 118, S * 0.68, cx - 90, S * 0.675); g.quadraticCurveTo(cx - 40, S * 0.67, cx, S * 0.665); g.quadraticCurveTo(cx + 40, S * 0.66, cx + 94, S * 0.665); g.quadraticCurveTo(cx + 124, S * 0.67, cx + 132, S * 0.59); g.quadraticCurveTo(cx + 134, S * 0.69, cx + 100, S * 0.655); g.quadraticCurveTo(cx + 70, S * 0.6, cx, S * 0.62); }); }
  if (M === 'pencil') { g.strokeStyle = hc; g.lineWidth = 8; g.beginPath(); g.moveTo(cx - 64, S * 0.655); g.quadraticCurveTo(cx, S * 0.63, cx + 66, S * 0.645); g.stroke(); }
  if (M === 'walrus') fill(hc, () => { g.moveTo(cx - 90, S * 0.73); g.quadraticCurveTo(cx - 100, S * 0.6, cx, S * 0.6); g.quadraticCurveTo(cx + 100, S * 0.6, cx + 92, S * 0.72); g.lineTo(cx + 70, S * 0.7); g.lineTo(cx + 50, S * 0.73); g.lineTo(cx + 25, S * 0.7); g.lineTo(cx, S * 0.74); g.lineTo(cx - 25, S * 0.7); g.lineTo(cx - 50, S * 0.73); g.lineTo(cx - 70, S * 0.7); g.closePath(); });
}
// Лица разных стилей с одним выражением (уверенная улыбка, правая бровь приподнята): o.faceDetail = 'smirk', o.faceStyle = 0…9
// 0 линии, 1 точки, 2 глянцевые овалы, 3 мультяшные с белками, 4 с ресницами, 5 в очках, 6 усы и щетина, 7 веснушки, 8 жирный комикс, 9 цветная радужка
function styledFace(g, S, cx, ey, ink, o) {
  if (o.faceStyle === 10) { // пиксельное лицо: сетка 8×8 на всю переднюю грань (o.pixel: { eye, pupil, brow, mouth, cheek, smile })
    const v = { eye: '#ffffff', pupil: '#3a2a1a', brow: o.hair || '#3a2416', mouth: '#4a2018', cheek: null, smile: 'wide', ...(o.pixel || {}) };
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); const P = S / 8, px = (cx0, cy0, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(cx0 * P, cy0 * P, w * P + 0.5, h * P + 0.5); };
    px(1, 3, v.brow, 2, 0.6); px(5, 2.7, v.brow, 2, 0.6);                    // брови: правая выше
    px(1, 4, v.eye); px(2, 4, v.pupil); px(5, 4, v.pupil); px(6, 4, v.eye);  // глаза: белок снаружи, зрачок к носу
    px(2.25, 4.15, 'rgba(255,255,255,0.7)', 0.25, 0.25); px(5.25, 4.15, 'rgba(255,255,255,0.7)', 0.25, 0.25);
    if (v.cheek) { px(1, 5, v.cheek); px(6, 5, v.cheek); }
    if (v.smile === 'wide') { px(2, 5.6, v.mouth, 0.5, 0.5); px(2.5, 6, v.mouth, 3, 0.55); px(5.5, 5.5, v.mouth, 0.5, 0.55); }
    else if (v.smile === 'open') { px(2.5, 5.8, v.mouth, 3, 1); px(2.5, 5.8, '#ffffff', 3, 0.3); px(3, 6.5, '#d8505a', 2, 0.3); }
    else { px(3, 6, v.mouth, 2, 0.5); px(5, 5.6, v.mouth, 0.5, 0.45); }
    return;
  }
  if (o.faceStyle === 6 && o.faceVar) return beardFace(g, S, cx, ey, ink, o);
  const st = o.faceStyle, eyeC = o.eyeColor || '#3a6fd0'; g.lineCap = 'round'; g.lineJoin = 'round';
  const LW = st === 8 ? 1.5 : 1; // толщина линий
  const brow = (x, sx, thick, len = 50, lift = 0) => { const up = (sx > 0 ? -10 : 0) + lift; g.fillStyle = st === 6 || st === 7 ? (o.hair || ink) : ink; g.beginPath(); g.moveTo(x - sx * len, ey - 36 + up * 0.3); g.quadraticCurveTo(x, ey - 70 + up, x + sx * len, ey - 50 + up); g.lineTo(x + sx * (len - 6), ey - 50 + thick + up); g.quadraticCurveTo(x, ey - 70 + thick * 1.4 + up, x - sx * len, ey - 36 + thick + up * 0.3); g.closePath(); g.fill(); };
  const line = (w, pts, q) => { g.lineWidth = w * LW; g.strokeStyle = ink; g.beginPath(); g.moveTo(...pts[0]); g.quadraticCurveTo(...q, ...pts[1]); g.stroke(); };
  for (const sx of [-1, 1]) { const x = cx + sx * 92;
    switch (st) {
      case 1: brow(x, sx, 9, 40); g.fillStyle = ink; g.beginPath(); g.arc(x, ey + 4, 19, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 6, ey - 3, 6, 0, 7); g.fill(); break;
      case 2: brow(x, sx, 14, 42); g.fillStyle = ink; g.beginPath(); g.ellipse(x, ey + 6, 24, 38, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - 8, ey - 8, 8, 11, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x + 8, ey + 22, 4, 0, 7); g.fill(); break;
      case 3: brow(x, sx, 12, 46, -10); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, ey + 4, 36, 42, 0, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = ink; g.stroke(); g.fillStyle = ink; g.beginPath(); g.arc(x + sx * 8, ey + 10, 17, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + sx * 8 - 6, ey + 4, 5.5, 0, 7); g.fill(); break;
      case 4: case 9: { brow(x, sx, st === 4 ? 8 : 12, 46); g.save(); g.beginPath(); g.moveTo(x - 42, ey + 4); g.quadraticCurveTo(x, ey - 34, x + 42, ey + 4); g.quadraticCurveTo(x, ey + 28, x - 42, ey + 4); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.clip();
        g.fillStyle = eyeC; g.beginPath(); g.arc(x + sx * 3, ey + 3, st === 9 ? 22 : 19, 0, 7); g.fill(); g.fillStyle = ink; g.beginPath(); g.arc(x + sx * 3, ey + 3, 10, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + sx * 3 - 7, ey - 4, st === 9 ? 8 : 5, 0, 7); g.fill(); g.restore();
        line(11, [[x - 46, ey + 6], [x + 46, ey + 6]], [x, ey - 36]); if (st === 4) { g.lineWidth = 6; for (let k = 0; k < 3; k++) { const a = 0.15 + k * 0.33; const px = x + sx * (14 + k * 14), py = ey - 20 + k * 6; g.beginPath(); g.moveTo(px, py); g.lineTo(px + sx * 12 * (1 + a), py - 14); g.stroke(); } } else line(5, [[x - 26, ey + 22], [x + 26, ey + 22]], [x, ey + 30]); break; }
      case 5: brow(x, sx, 12, 46); g.fillStyle = ink; g.beginPath(); g.ellipse(x, ey + 4, 14, 18, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 4, ey - 2, 4.5, 0, 7); g.fill(); g.lineWidth = 9; g.strokeStyle = ink; g.beginPath(); g.roundRect(x - 50, ey - 30, 100, 66, 18); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fill(); if (sx < 0) { g.beginPath(); g.moveTo(x + 50, ey - 6); g.quadraticCurveTo(cx, ey - 20, x + 134, ey - 6); g.stroke(); } break;
      case 6: brow(x, sx, 16, 48); g.fillStyle = ink; g.beginPath(); g.ellipse(x, ey + 6, 18, 26, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 5, ey - 2, 5, 0, 7); g.fill(); line(9, [[x - 34, ey - 18], [x + 34, ey - 18]], [x, ey - 34]); break;
      case 7: brow(x, sx, 10, 44); g.save(); g.beginPath(); g.moveTo(x - 38, ey + 6); g.quadraticCurveTo(x, ey - 28, x + 38, ey + 6); g.quadraticCurveTo(x, ey + 26, x - 38, ey + 6); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.clip(); g.fillStyle = '#5a3a1a'; g.beginPath(); g.arc(x + sx * 3, ey + 5, 17, 0, 7); g.fill(); g.fillStyle = ink; g.beginPath(); g.arc(x + sx * 3, ey + 5, 8, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + sx * 3 - 6, ey - 1, 4.5, 0, 7); g.fill(); g.restore(); line(10, [[x - 42, ey + 8], [x + 42, ey + 8]], [x, ey - 30]);
        { const gr = g.createRadialGradient(x + sx * 10, S * 0.6, 0, x + sx * 10, S * 0.6, 44); gr.addColorStop(0, 'rgba(235,110,100,0.35)'); gr.addColorStop(1, 'rgba(235,110,100,0)'); g.fillStyle = gr; g.fillRect(x - 60, S * 0.6 - 50, 120, 100); g.fillStyle = 'rgba(140,70,40,0.45)'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x + sx * (-14 + (k % 3) * 16), S * 0.565 + Math.floor(k / 3) * 14 + (k % 2) * 4, 3.5, 0, 7); g.fill(); } } break;
      case 8: { const up = sx > 0 ? -12 : 0; g.fillStyle = ink; g.beginPath(); g.moveTo(x - 50, ey - 40 + up); g.lineTo(x + 50, ey - 50 + up); g.lineTo(x + 50, ey - 28 + up); g.lineTo(x - 50, ey - 20 + up); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 34, ey - 8, 68, 34, 6); g.fill(); g.lineWidth = 10; g.strokeStyle = ink; g.stroke(); g.fillStyle = ink; g.fillRect(x + sx * 6 - 11, ey - 4, 22, 26); g.fillStyle = '#fff'; g.fillRect(x + sx * 6 - 7, ey, 6, 6); break; }
      default: brow(x, sx, 14); g.save(); g.beginPath(); g.moveTo(x - 40, ey + 4); g.quadraticCurveTo(x, ey - 30, x + 40, ey + 4); g.quadraticCurveTo(x, ey + 24, x - 40, ey + 4); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.clip(); g.fillStyle = ink; g.beginPath(); g.arc(x + sx * 3, ey + 2, 17, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + sx * 3 - 6, ey - 4, 5, 0, 7); g.fill(); g.restore();
        line(12, [[x - 44, ey + 6], [x + 44, ey + 6]], [x, ey - 32]); line(6, [[x - 26, ey + 20], [x + 26, ey + 20]], [x, ey + 28]);
    }
  }
  if (st === 1 || st === 3) for (const sx of [-1, 1]) { const gr = g.createRadialGradient(cx + sx * 120, S * 0.62, 0, cx + sx * 120, S * 0.62, 40); gr.addColorStop(0, 'rgba(235,110,100,0.3)'); gr.addColorStop(1, 'rgba(235,110,100,0)'); g.fillStyle = gr; g.fillRect(cx + sx * 120 - 45, S * 0.62 - 45, 90, 90); }
  if (st === 6) { g.fillStyle = 'rgba(60,40,30,0.22)'; g.beginPath(); g.moveTo(cx - 120, S * 0.6); g.quadraticCurveTo(cx, S * 1.02, cx + 120, S * 0.6); g.lineTo(cx + 130, S * 0.95); g.lineTo(cx - 130, S * 0.95); g.closePath(); g.fill(); }
  // один и тот же рот: уверенная улыбка, правый угол выше, ямочки
  const my = S * 0.7; g.strokeStyle = st === 4 ? '#8a2a3a' : ink; g.lineWidth = 11 * LW; g.beginPath(); g.moveTo(cx - 70, my - 8); g.quadraticCurveTo(cx - 10, my + 30, cx + 74, my - 16); g.stroke();
  g.lineWidth = 7 * LW; g.strokeStyle = ink; g.beginPath(); g.moveTo(cx - 80, my - 18); g.quadraticCurveTo(cx - 82, my - 4, cx - 74, my + 4); g.stroke(); g.beginPath(); g.moveTo(cx + 86, my - 30); g.quadraticCurveTo(cx + 90, my - 14, cx + 82, my - 4); g.stroke();
  if (st === 6) { g.fillStyle = o.hair || '#3a2416'; g.beginPath(); g.moveTo(cx, S * 0.62); g.quadraticCurveTo(cx - 60, S * 0.6, cx - 92, S * 0.69); g.quadraticCurveTo(cx - 50, S * 0.66, cx, S * 0.67); g.quadraticCurveTo(cx + 50, S * 0.65, cx + 96, S * 0.67); g.quadraticCurveTo(cx + 60, S * 0.59, cx, S * 0.62); g.fill(); }
}
function faceTex(f, o) {
  const key = JSON.stringify([f, o.mustache, o.beard, o.faceDetail, o.hair, o.faceStyle, o.eyeColor, o.faceVar, o.pixel]); if (faceCache.has(key)) return faceCache.get(key);
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.lineCap = 'round'; g.lineJoin = 'round'; const ink = '#141414'; g.fillStyle = ink; g.strokeStyle = ink;
  const cx = S / 2, ey = S * 0.4, ex = 96; g.translate(cx, S / 2); g.scale(1.45, 1.45); g.translate(-cx, -S / 2);
  if (o.faceDetail === 'smirk' && !f.eyes?.match?.(/closed|happy|x|squeeze|dizzy|wide/) && (f.mouth === 'smile' || !f.mouth)) { // линейное лицо: густые брови, полуприкрытые глаза, кривая ухмылка
    g.restore?.(); g.setTransform(1, 0, 0, 1, 0, 0); g.translate(cx, S / 2); g.scale(1.45, 1.45); g.translate(-cx, -S / 2);
    const ey2 = S * 0.42; g.lineCap = 'round'; g.lineJoin = 'round';
    if (o.faceStyle != null) { styledFace(g, S, cx, ey2, ink, o); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; faceCache.set(key, t); return t; }
    for (const sx of [-1, 1]) { const x = cx + sx * 92; const up = sx > 0 ? -10 : 0; // правая бровь приподнята — хитрый, уверенный вид
      g.fillStyle = ink; g.beginPath(); g.moveTo(x - sx * 50, ey2 - 36 + up * 0.3); g.quadraticCurveTo(x, ey2 - 70 + up, x + sx * 50, ey2 - 50 + up); g.lineTo(x + sx * 44, ey2 - 33 + up); g.quadraticCurveTo(x, ey2 - 47 + up, x - sx * 50, ey2 - 22 + up * 0.3); g.closePath(); g.fill();
      g.save(); g.beginPath(); g.moveTo(x - 40, ey2 + 4); g.quadraticCurveTo(x, ey2 - 30, x + 40, ey2 + 4); g.quadraticCurveTo(x, ey2 + 24, x - 40, ey2 + 4); g.closePath(); g.fillStyle = '#ffffff'; g.fill(); g.clip();
      g.fillStyle = ink; g.beginPath(); g.arc(x + sx * 3, ey2 + 2, 17, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + sx * 3 - 6, ey2 - 4, 5, 0, 7); g.fill(); g.restore();
      g.strokeStyle = ink; g.lineWidth = 12; g.beginPath(); g.moveTo(x - 44, ey2 + 6); g.quadraticCurveTo(x, ey2 - 32, x + 44, ey2 + 6); g.stroke(); // верхнее веко
      g.lineWidth = 6; g.beginPath(); g.moveTo(x - 26, ey2 + 20); g.quadraticCurveTo(x, ey2 + 28, x + 26, ey2 + 20); g.stroke(); }
    const my2 = S * 0.7; g.lineWidth = 11; g.beginPath(); g.moveTo(cx - 70, my2 - 8); g.quadraticCurveTo(cx - 10, my2 + 30, cx + 74, my2 - 16); g.stroke(); // уверенная улыбка, правый угол выше
    g.lineWidth = 7; g.beginPath(); g.moveTo(cx - 80, my2 - 18); g.quadraticCurveTo(cx - 82, my2 - 4, cx - 74, my2 + 4); g.stroke(); g.beginPath(); g.moveTo(cx + 86, my2 - 30); g.quadraticCurveTo(cx + 90, my2 - 14, cx + 82, my2 - 4); g.stroke(); // ямочки
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; faceCache.set(key, t); return t;
  }
  if (o.faceDetail) { // лицо с деталями: румянец, нос-тень, брови цвета волос, тонкие линии у глаз (o.faceDetail: true)
    for (const sx of [-1, 1]) { const gr = g.createRadialGradient(cx + sx * 135, S * 0.62, 0, cx + sx * 135, S * 0.62, 46); gr.addColorStop(0, 'rgba(235,110,100,0.32)'); gr.addColorStop(1, 'rgba(235,110,100,0)'); g.fillStyle = gr; g.fillRect(cx + sx * 135 - 50, S * 0.62 - 50, 100, 100); }
    g.fillStyle = 'rgba(150,80,50,0.22)'; g.beginPath(); g.ellipse(cx + 4, S * 0.555, 15, 9, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(cx - 4, S * 0.535, 6, 4, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(120,60,40,0.10)'; for (let i = 0; i < 9; i++) { const sx = i % 2 ? 1 : -1; g.beginPath(); g.arc(cx + sx * (110 + (i * 37) % 50), S * (0.54 + (i * 13 % 9) / 100), 3, 0, 7); g.fill(); } // веснушки
    if (!f.brow && o.hair) { g.strokeStyle = o.hair; g.lineWidth = 15; for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(cx + sx * 64, S * 0.4 - 66); g.quadraticCurveTo(cx + sx * 96, S * 0.4 - 80, cx + sx * 126, S * 0.4 - 64); g.stroke(); } g.strokeStyle = ink; }
    g.lineWidth = 4; g.strokeStyle = 'rgba(20,20,20,0.35)'; g.beginPath(); g.moveTo(cx - 92, S * 0.79); g.quadraticCurveTo(cx - 86, S * 0.8, cx - 82, S * 0.775); g.moveTo(cx + 92, S * 0.79); g.quadraticCurveTo(cx + 86, S * 0.8, cx + 82, S * 0.775); g.stroke(); g.strokeStyle = ink;
  }
  if (o.beard) { g.fillStyle = o.beard; g.beginPath(); g.moveTo(cx - 190, S * 0.58); g.lineTo(cx - 170, S * 0.98); g.lineTo(cx + 170, S * 0.98); g.lineTo(cx + 190, S * 0.58); g.quadraticCurveTo(cx, S * 0.7, cx - 190, S * 0.58); g.fill(); g.fillStyle = ink; }
  for (const s of [-1, 1]) {
    const x = cx + s * ex; g.fillStyle = ink; g.strokeStyle = ink;
    switch (f.eyes) {
      case 'closed': g.lineWidth = 16; g.beginPath(); g.moveTo(x - 30, ey + 6); g.quadraticCurveTo(x, ey + 26, x + 30, ey + 6); g.stroke(); break;
      case 'happy': g.lineWidth = 16; g.beginPath(); g.moveTo(x - 30, ey + 12); g.quadraticCurveTo(x, ey - 30, x + 30, ey + 12); g.stroke(); break;
      case 'x': g.lineWidth = 16; g.beginPath(); g.moveTo(x - 26, ey - 26); g.lineTo(x + 26, ey + 26); g.moveTo(x + 26, ey - 26); g.lineTo(x - 26, ey + 26); g.stroke(); break;
      case 'squeeze': g.lineWidth = 16; g.beginPath(); g.moveTo(x - s * 30, ey - 24); g.lineTo(x + s * 24, ey); g.lineTo(x - s * 30, ey + 24); g.stroke(); break;
      case 'dizzy': g.lineWidth = 8; g.beginPath(); for (let k = 0; k < 34; k++) { const a = k * 0.5, r = 2 + k * 0.8; const px = x + Math.cos(a) * r, py = ey + Math.sin(a) * r; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); break;
      case 'half': g.fillRect(x - 20, ey, 40, 22); g.lineWidth = 10; g.beginPath(); g.moveTo(x - 30, ey); g.lineTo(x + 30, ey); g.stroke(); break;
      case 'wide': g.beginPath(); g.ellipse(x, ey, 30, 46, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - 9, ey - 16, 10, 13, 0, 0, 7); g.fill(); break;
      default: if (o.faceDetail) { // глаза: чёрный овал чуть крупнее обычного, блик и маленький второй блик
          g.beginPath(); g.ellipse(x, ey, 27, 42, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - 8, ey - 15, 8.5, 11, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x + 9, ey + 16, 4, 0, 7); g.fill(); break; }
        g.beginPath(); g.ellipse(x, ey, 22, 36, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - 7, ey - 13, 7, 9, 0, 0, 7); g.fill();
    }
    g.fillStyle = ink; g.lineWidth = 13; const by = ey - 62; const bw = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    if (f.brow === 'angry') bw(x - s * 32, by - 10, x + s * 22, by + 14);
    else if (f.brow === 'worried') bw(x - s * 32, by + 10, x + s * 26, by - 10);
    else if (f.brow === 'up') bw(x - 28, by - 14, x + 28, by - 14);
    else if (f.brow === 'flat') bw(x - 28, by + 4, x + 28, by + 4);
  }
  if (o.mustache) { g.fillStyle = o.mustache; g.fillRect(cx - 80, S * 0.6, 160, 26); g.fillStyle = ink; }
  const my = S * 0.7; g.lineWidth = 13;
  const open = (w, h, tongue = true) => { g.fillStyle = '#4a1010'; g.beginPath(); g.ellipse(cx, my, w, h, 0, 0, 7); g.fill(); if (tongue) { g.save(); g.clip(); g.fillStyle = '#e0605a'; g.beginPath(); g.ellipse(cx, my + h * 0.8, w * 0.7, h * 0.55, 0, 0, 7); g.fill(); g.restore(); } };
  switch (f.mouth) {
    case 'smile': if (o.faceDetail) { // небольшая открытая улыбка: зубы, язык
        const path = () => { g.beginPath(); g.moveTo(cx - 52, my - 14); g.quadraticCurveTo(cx, my - 4, cx + 52, my - 14); g.quadraticCurveTo(cx + 44, my + 40, cx, my + 42); g.quadraticCurveTo(cx - 44, my + 40, cx - 52, my - 14); g.closePath(); };
        g.fillStyle = '#5a1414'; path(); g.fill(); g.save(); path(); g.clip(); g.fillStyle = '#fff'; g.fillRect(cx - 60, my - 24, 120, 22); g.fillStyle = '#e0605a'; g.beginPath(); g.ellipse(cx, my + 40, 30, 17, 0, 0, 7); g.fill(); g.restore();
        g.lineWidth = 7; g.strokeStyle = ink; path(); g.stroke(); break; }
      g.beginPath(); g.moveTo(cx - 70, my - 18); g.quadraticCurveTo(cx, my + 40, cx + 70, my - 18); g.stroke(); break; // фирменная широкая улыбка
    case 'grin': g.fillStyle = '#4a1010'; g.beginPath(); g.moveTo(cx - 80, my - 20); g.quadraticCurveTo(cx, my + 80, cx + 80, my - 20); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.fillRect(cx - 60, my - 18, 120, 16); break;
    case 'open': open(32, 28); break;
    case 'o': open(18, 24, false); break;
    case 'scream': open(42, 52); break;
    case 'frown': g.beginPath(); g.moveTo(cx - 50, my + 18); g.quadraticCurveTo(cx, my - 22, cx + 50, my + 18); g.stroke(); break;
    case 'wavy': g.beginPath(); g.moveTo(cx - 50, my); for (let k = 1; k <= 8; k++) g.lineTo(cx - 50 + k * 12.5, my + (k % 2 ? -9 : 9)); g.stroke(); break;
    case 'blow': g.beginPath(); g.ellipse(cx + 8, my, 14, 12, 0, 0, 7); g.stroke(); break;
    default: g.beginPath(); g.moveTo(cx - 40, my); g.lineTo(cx + 40, my); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; faceCache.set(key, t); return t;
}


// ---------- нарисованные детали одежды (как у Лего-человечков): прозрачные наклейки на грани деталей ----------
// Рисуются полупрозрачными тёмными линиями/светлыми бликами — подходят к любому цвету ткани. Наклейка лежит в 4 мм
// перед плоской частью грани (внутри скруглений), depthWrite: false + polygonOffset — без мигания.
const decalCache = new Map();
function decalTex(key, w, h, draw) {
  if (decalCache.has(key)) return decalCache.get(key);
  const k = 512 / Math.max(w, h); const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d');
  g.lineCap = 'round'; g.lineJoin = 'round'; draw(g, c.width, c.height, c.width / 100);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; decalCache.set(key, t); return t;
}
const DK = 'rgba(0,0,0,0.42)', DK2 = 'rgba(0,0,0,0.22)', LT = 'rgba(255,255,255,0.38)';
function decal(parent, w, h, x, y, z, key, draw, rx = 0, ry = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: decalTex(key, w, h, draw), transparent: true, alphaTest: 0.02, depthWrite: false, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.renderOrder = 1; m.receiveShadow = true; m.userData.decal = true; parent.add(m); return m;
}
const rr2 = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const line = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
// верх одежды: shirt — рубашка (воротник, пуговицы, 2 кармана с клапанами), jacket — куртка (молния, косые карманы,
// воротник-стойка), hoodie — худи (шнурки капюшона, «кенгуру»-карман), uniform — китель (воротник, карманы; пуговицы объёмные)
function drawTop(type) { return (g, W, H, u) => {
  g.strokeStyle = DK; g.lineWidth = 3.52 * u;
  // нижний край / резинка и боковые тени
  g.fillStyle = DK2; g.fillRect(0, H - 7 * u, W, 7 * u); g.strokeStyle = LT; g.lineWidth = 1.92 * u; line(g, [[3 * u, H - 7.5 * u], [W - 3 * u, H - 7.5 * u]]); g.strokeStyle = DK; g.lineWidth = 3.52 * u;
  if (type === 'jacket') {
    line(g, [[W / 2, 12 * u], [W / 2, H - 2 * u]]); g.strokeStyle = LT; g.lineWidth = 1.92 * u; for (let y = 16 * u; y < H - 8 * u; y += 5 * u) line(g, [[W / 2 - 1.5 * u, y], [W / 2 + 1.5 * u, y]]); // молния
    g.fillStyle = 'rgba(210,210,215,0.95)'; rr2(g, W / 2 - 2.2 * u, 22 * u, 4.4 * u, 7 * u, 1.2 * u); g.fill(); g.strokeStyle = DK; g.lineWidth = 3.52 * u;
    line(g, [[W / 2 - 22 * u, 0], [W / 2 - 5 * u, 13 * u], [W / 2, 12 * u]]); line(g, [[W / 2 + 22 * u, 0], [W / 2 + 5 * u, 13 * u], [W / 2, 12 * u]]); // воротник
    for (const s of [-1, 1]) { line(g, [[W / 2 + s * 14 * u, H * 0.62], [W / 2 + s * 30 * u, H * 0.48]]); g.strokeStyle = LT; g.lineWidth = 1.92 * u; line(g, [[W / 2 + s * 14 * u, H * 0.62 + 2 * u], [W / 2 + s * 30 * u, H * 0.48 + 2 * u]]); g.strokeStyle = DK; g.lineWidth = 3.52 * u; }
  } else if (type === 'tee') { // футболка: фактура трикотажа, круглый ворот-резинка, нагрудный карман, боковые швы
    g.fillStyle = 'rgba(0,0,0,0.05)'; for (let y = 0; y < H; y += 1.6 * u) g.fillRect(0, y, W, 0.6 * u); g.fillStyle = 'rgba(255,255,255,0.05)'; for (let x = 0; x < W; x += 2.2 * u) g.fillRect(x, 0, 0.7 * u, H);
    g.lineWidth = 7 * u; g.strokeStyle = DK2; g.beginPath(); g.ellipse(W / 2, 0, 21 * u, 12 * u, 0, 0, Math.PI); g.stroke();
    g.lineWidth = 2.4 * u; g.strokeStyle = DK; g.beginPath(); g.ellipse(W / 2, 0, 25 * u, 16 * u, 0, 0, Math.PI); g.stroke(); g.strokeStyle = LT; g.lineWidth = 1.6 * u; g.beginPath(); g.ellipse(W / 2, 0, 18 * u, 9 * u, 0, 0, Math.PI); g.stroke();
    const px = W / 2 + 14 * u; g.fillStyle = 'rgba(0,0,0,0.08)'; rr2(g, px, 30 * u, 20 * u, 22 * u, 2 * u); g.fill(); g.strokeStyle = DK; g.lineWidth = 2.6 * u; rr2(g, px, 30 * u, 20 * u, 22 * u, 2 * u); g.stroke();
    g.setLineDash([2.5 * u, 2 * u]); g.strokeStyle = LT; g.lineWidth = 1.4 * u; rr2(g, px + 2 * u, 32 * u, 16 * u, 18 * u, 1.5 * u); g.stroke(); line(g, [[px + 1 * u, 34.5 * u], [px + 19 * u, 34.5 * u]]); g.setLineDash([]);
    g.strokeStyle = DK2; g.lineWidth = 2.2 * u; line(g, [[2 * u, 8 * u], [2 * u, H - 8 * u]]); line(g, [[W - 2 * u, 8 * u], [W - 2 * u, H - 8 * u]]);
  } else if (type === 'hoodie') {
    g.beginPath(); g.ellipse(W / 2, 0, 24 * u, 13 * u, 0, 0, Math.PI); g.stroke(); // ворот капюшона
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 3.20 * u; for (const s of [-1, 1]) line(g, [[W / 2 + s * 8 * u, 11 * u], [W / 2 + s * 9 * u, 34 * u]]); // шнурки
    g.fillStyle = 'rgba(255,255,255,0.85)'; for (const s of [-1, 1]) { g.beginPath(); g.arc(W / 2 + s * 9 * u, 35 * u, 2 * u, 0, 7); g.fill(); }
    g.strokeStyle = DK; g.lineWidth = 3.52 * u; g.beginPath(); g.moveTo(W / 2 - 26 * u, H - 10 * u); g.lineTo(W / 2 - 20 * u, H * 0.6); g.lineTo(W / 2 + 20 * u, H * 0.6); g.lineTo(W / 2 + 26 * u, H - 10 * u); g.stroke(); // карман-кенгуру
    g.fillStyle = DK2; g.beginPath(); g.moveTo(W / 2 - 20 * u, H * 0.6); g.lineTo(W / 2 - 26 * u, H - 10 * u); g.lineTo(W / 2 - 20 * u, H - 10 * u); g.closePath(); g.fill();
  } else {
    line(g, [[W / 2 - 20 * u, 0], [W / 2, 14 * u], [W / 2 + 20 * u, 0]]); // воротник-уголки
    g.fillStyle = LT; g.beginPath(); g.moveTo(W / 2 - 20 * u, 0); g.lineTo(W / 2 - 4 * u, 12 * u); g.lineTo(W / 2 - 12 * u, 0); g.fill(); g.beginPath(); g.moveTo(W / 2 + 20 * u, 0); g.lineTo(W / 2 + 4 * u, 12 * u); g.lineTo(W / 2 + 12 * u, 0); g.fill();
    if (type !== 'uniform') { line(g, [[W / 2, 14 * u], [W / 2, H - 7 * u]]); g.fillStyle = 'rgba(255,255,255,0.85)'; for (let y = 22 * u; y < H - 10 * u; y += 13 * u) { g.beginPath(); g.arc(W / 2 + 3.5 * u, y, 2.2 * u, 0, 7); g.fill(); } } // планка и пуговицы (у кителя пуговицы объёмные)
    for (const s of [-1, 1]) { const px = W / 2 + s * 24 * u - 10 * u; rr2(g, px, 24 * u, 20 * u, 22 * u, 2.5 * u); g.stroke(); g.fillStyle = DK2; g.fillRect(px, 24 * u, 20 * u, 6 * u); g.strokeStyle = DK; line(g, [[px, 30 * u], [px + 20 * u, 30 * u]]); g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.arc(px + 10 * u, 27 * u, 1.6 * u, 0, 7); g.fill(); } // карманы с клапаном
  }
}; }
const drawBack = (g, W, H, u) => { g.strokeStyle = DK; g.lineWidth = 3.52 * u; g.beginPath(); g.moveTo(4 * u, 22 * u); g.quadraticCurveTo(W / 2, 30 * u, W - 4 * u, 22 * u); g.stroke(); g.fillStyle = DK2; g.fillRect(0, H - 7 * u, W, 7 * u); };
const drawBelt = (g, W, H, u) => { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, H * 0.18, W, H * 0.64); g.fillStyle = 'rgba(0,0,0,0.25)'; for (const x of [0.12, 0.3, 0.7, 0.88]) g.fillRect(W * x - 2 * u, 0, 4 * u, H); // ремень и шлёвки
  g.fillStyle = '#e8c04a'; rr2(g, W / 2 - 9 * u, H * 0.12, 18 * u, H * 0.76, 2 * u); g.fill(); g.fillStyle = 'rgba(0,0,0,0.55)'; rr2(g, W / 2 - 5 * u, H * 0.3, 10 * u, H * 0.4, 1 * u); g.fill(); g.fillStyle = '#fff3c0'; g.fillRect(W / 2 - 8 * u, H * 0.16, 16 * u, 2 * u); };
// штанина спереди: косой карман сверху (с внешней стороны s), стрелка; сзади — накладной карман
const drawThigh = (s) => (g, W, H, u) => { g.strokeStyle = DK; g.lineWidth = 4.80 * u; const xo = s > 0 ? W : 0; g.beginPath(); g.moveTo(xo - s * 40 * u, 0); g.quadraticCurveTo(xo - s * 34 * u, 22 * u, xo, 30 * u); g.stroke();
  g.strokeStyle = LT; g.lineWidth = 2.40 * u; g.beginPath(); g.moveTo(xo - s * 36 * u, 0); g.quadraticCurveTo(xo - s * 30 * u, 19 * u, xo, 26 * u); g.stroke(); g.strokeStyle = DK2; g.lineWidth = 3.20 * u; line(g, [[W / 2, 36 * u], [W / 2, H]]); };
const drawThighBack = (g, W, H, u) => { g.strokeStyle = DK; g.lineWidth = 4.80 * u; g.beginPath(); g.moveTo(18 * u, 12 * u); g.lineTo(82 * u, 12 * u); g.lineTo(80 * u, 46 * u); g.lineTo(50 * u, 54 * u); g.lineTo(20 * u, 46 * u); g.closePath(); g.stroke(); g.strokeStyle = LT; g.lineWidth = 2.40 * u; line(g, [[20 * u, 18 * u], [80 * u, 18 * u]]); };
const drawShin = (g, W, H, u) => { g.fillStyle = DK2; g.fillRect(0, H - 22 * u, W, 22 * u); g.strokeStyle = DK; g.lineWidth = 4.00 * u; line(g, [[0, H - 22 * u], [W, H - 22 * u]]); g.strokeStyle = LT; g.lineWidth = 2.40 * u; line(g, [[0, H - 19 * u], [W, H - 19 * u]]); g.strokeStyle = DK2; g.lineWidth = 3.20 * u; line(g, [[W / 2, 0], [W / 2, H - 24 * u]]); };
const drawHem = (g, W, H, u) => { g.fillStyle = DK2; g.fillRect(0, H - 22 * u, W, 22 * u); g.strokeStyle = DK; g.lineWidth = 4 * u; line(g, [[0, H - 22 * u], [W, H - 22 * u]]); g.setLineDash([5 * u, 4 * u]); g.strokeStyle = LT; g.lineWidth = 2.4 * u; line(g, [[0, H - 12 * u], [W, H - 12 * u]]); g.setLineDash([]); };
const drawCuff = (g, W, H, u) => { g.fillStyle = DK2; g.fillRect(0, H - 28 * u, W, 28 * u); g.strokeStyle = DK; g.lineWidth = 4.80 * u; line(g, [[0, H - 28 * u], [W, H - 28 * u]]); };
const drawLaces = (g, W, H, u) => { g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 6.40 * u; for (let i = 0; i < 3; i++) { const y = 20 * u + i * 20 * u; line(g, [[30 * u, y], [70 * u, y + 12 * u]]); line(g, [[70 * u, y], [30 * u, y + 12 * u]]); }
  g.strokeStyle = DK; g.lineWidth = 4.80 * u; line(g, [[8 * u, H - 30 * u], [92 * u, H - 30 * u]]); };
const TOPS = ['shirt', 'jacket', 'hoodie'];

// ---------- ткани (o.fabric: true): светлая карта-узор, цвет даёт материал; плюс рельеф (bumpMap) ----------
const fabCache = new Map();
function fabricTex(kind) {
  if (fabCache.has(kind)) return fabCache.get(kind);
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); let seed = kind.length * 17 + 3; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S);
  if (kind === 'denim') { // саржа: диагональный рубчик, светлые нити, потёртости
    for (let i = -S; i < S * 2; i += 4) { g.strokeStyle = `rgba(0,0,0,${0.26 + R() * 0.12})`; g.lineWidth = 1.8; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S * 0.5, S); g.stroke(); }
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + R() * 0.4})`; g.fillRect(R() * S, R() * S, 1 + R() * 3, 1); }
    for (let i = 0; i < 6; i++) { const gr = g.createRadialGradient(R() * S, R() * S, 0, 0, 0, 0); } g.fillStyle = 'rgba(255,255,255,0.14)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(R() * S, R() * S, 30 + R() * 40, 12 + R() * 20, R() * 3, 0, 7); g.fill(); }
  } else if (kind === 'knit') { // трикотаж: мелкие петли столбиками
    for (let x = 0; x < S; x += 4) for (let y = 0; y < S; y += 4) { g.fillStyle = `rgba(0,0,0,${0.05 + R() * 0.07})`; g.beginPath(); g.ellipse(x + 2, y + 2, 1.1, 1.8, (x / 4) % 2 ? 0.5 : -0.5, 0, 7); g.fill(); }
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.18})`; g.fillRect(R() * S, R() * S, 1, 2); }
  } else if (kind === 'leather') { // ботинки: зерно кожи
    for (let i = 0; i < 3000; i++) { g.fillStyle = R() > 0.5 ? `rgba(0,0,0,${R() * 0.12})` : `rgba(255,255,255,${R() * 0.12})`; g.beginPath(); g.arc(R() * S, R() * S, 0.6 + R() * 1.6, 0, 7); g.fill(); }
  } else if (kind === 'hair') { // волосы: пряди
    for (let i = 0; i < 260; i++) { const x = R() * S; g.strokeStyle = R() > 0.5 ? `rgba(0,0,0,${0.08 + R() * 0.14})` : `rgba(255,255,255,${0.06 + R() * 0.1})`; g.lineWidth = 1 + R() * 2; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (R() - 0.5) * 30, S * 0.3, x + (R() - 0.5) * 30, S * 0.7, x + (R() - 0.5) * 20, S); g.stroke(); }
  } else if (kind === 'skinSoft') { for (let i = 0; i < 4000; i++) { g.fillStyle = R() > 0.5 ? `rgba(200,120,90,${R() * 0.05})` : `rgba(255,255,255,${R() * 0.05})`; g.fillRect(R() * S, R() * S, 1.5, 1.5); }
  } else if (kind === 'skin') { for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(160,80,60,${R() * 0.04})`; g.beginPath(); g.arc(R() * S, R() * S, 1 + R() * 3, 0, 7); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  const b = new THREE.CanvasTexture(c); b.wrapS = b.wrapT = THREE.RepeatWrapping; const out = { t, b }; fabCache.set(kind, out); return out;
}
function applyFabric(m, kind, rep, bump = 1.2, rough = null) { const f = fabricTex(kind); m.map = f.t.clone(); m.map.repeat.set(rep, rep); m.map.needsUpdate = true; m.bumpMap = f.b.clone(); m.bumpMap.repeat.set(rep, rep); m.bumpMap.needsUpdate = true; m.bumpScale = bump; if (rough != null) m.roughness = rough; m.needsUpdate = true; }

export class BlockyChar {
  constructor(o = {}) {
    this.o = o = { skin: '#f5c542', hair: '#3a2416', coat: '#2f7fd8', pants: '#2f9a4a', shoes: '#2a2a2e', sole: '#1a1a1c', hat: null, hatColor: '#4b4b4f', coatLen: 0, skirt: null, patches: [], ...o };
    this.noClay = true; this.blocky = true;
    const M = this.M = { skin: pl(o.skin), hair: pl(o.hair, { roughness: 0.55 }), coat: pl(o.coat), pants: pl(o.pants), shoes: pl(o.shoes), sole: pl(o.sole), hat: pl(o.hatColor), dark: pl('#1d1a18'), white: pl('#eeeeee') };
    if (o.fabric) { applyFabric(M.coat, 'knit', 2.5, 0.8, 0.7); applyFabric(M.pants, 'denim', 2.5, 1.4, 0.8); applyFabric(M.shoes, 'leather', 1.5, 0.6, 0.5); applyFabric(M.hair, 'hair', 1, 1.5, 0.6); applyFabric(M.skin, 'skinSoft', 1, 0.25); }
    const root = this.group = new THREE.Group();
    this.hips = new THREE.Group(); this.hips.position.y = 0.98; root.add(this.hips);
    this.spine = new THREE.Group(); this.hips.add(this.spine);
    // туловище — широкий плоский брусок (как у игровых аватаров), пояс — полоса цвета штанов
    mesh(block(0.56, 0.66, 0.3, 0.04), M.coat, this.spine, 0, 0.36, 0);
    mesh(block(0.575, 0.16, 0.315, 0.045), M.pants, this.hips, 0, 0.0, 0); // пояс чуть шире туловища — без общих граней (мигание)
    // юбка / длинные полы — две половины (перед и зад) на шарнире у пояса: в pose() отклоняются вслед за ногами,
    // чтобы ноги не проходили сквозь ткань при шаге, приседании, сидении
    const flaps = (len, w, d, mat, y) => { this.flaps = []; for (const s of [1, -1]) { const f = new THREE.Group(); f.position.set(0, y, s * 0.002); this.hips.add(f);
      const m = mesh(block(w, len, d / 2, 0.035, true), mat, f, 0, 0, s * d / 4); f.userData.side = s; this.flaps.push(f); } };
    if (o.skirt) flaps(0.6, 0.62, 0.38, pl(o.skirt), 0.06);
    else if (o.coatLen > 0) flaps(o.coatLen, 0.59, 0.34, M.coat, 0.07);
    if (o.scarf) mesh(block(0.42, 0.1, 0.34, 0.04), pl(o.scarf), this.spine, 0, 0.7, 0);
    if (o.buttons) for (let i = 0; i < 3; i++) mesh(block(0.05, 0.05, 0.02, 0.01), pl(o.buttons), this.spine, 0, 0.55 - i * 0.14, 0.155);
    for (const p of o.patches) { const m = mesh(new THREE.BoxGeometry(p[2], p[3], 0.02), pl(p[4]), this.spine, p[0], p[1], 0.155); m.rotation.z = p[5] || 0; }
    // голова: крупный кубик со скруглёнными рёбрами + короткая шея
    // o.shortNeck — шея почти не видна, голова сидит на плечах (как у конструктор-человечков)
    if (o.shortNeck) mesh(block(0.2, 0.05, 0.2, 0.02), M.skin, this.spine, 0, 0.705, 0); else mesh(block(0.16, 0.1, 0.16, 0.02), M.skin, this.spine, 0, 0.72, 0);
    this.head = new THREE.Group(); this.head.position.y = o.shortNeck ? 0.645 : 0.7; this.spine.add(this.head);
    this.skull = mesh(block(0.5, 0.46, 0.46, 0.1), M.skin, this.head, 0, 0.3, 0);
    this.faceMat = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.5, alphaTest: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.44), this.faceMat); this.faceMesh.position.set(0, 0.29, 0.232); this.faceMesh.renderOrder = 2; this.head.add(this.faceMesh);
    // волосы: блочная «шапка» сверху + чёлка + затылок
    const hairG = this.hair = new THREE.Group(); hairG.position.y = 0.3; this.head.add(hairG);
    if (o.hair && o.hairStyle !== 'none') {
      this.hairCap = mesh(block(0.54, 0.13, 0.5, 0.05), M.hair, hairG, 0, 0.21, -0.01);
      mesh(block(0.54, 0.3, 0.12, 0.04), M.hair, hairG, 0, 0.05, -0.2);
      if (o.hairStyle === 'cap') { // цельная причёска-«шапочка» без палочек-прядей (чёлки и висков)
        mesh(block(0.535, 0.08, 0.12, 0.035), M.hair, hairG, 0, 0.2, 0.19);
        for (const s of [-1, 1]) mesh(block(0.06, 0.2, 0.3, 0.03), M.hair, hairG, s * 0.252, 0.1, -0.08);
      } else {
      for (const s of [-1, 1]) mesh(block(0.07, 0.22, 0.4, 0.03), M.hair, hairG, s * 0.255, 0.08, -0.04);
      const fr = mesh(block(0.34, 0.08, 0.1, 0.03), M.hair, hairG, -0.07, 0.15, 0.21); fr.rotation.z = 0.12; }
      if (o.hairStyle === 'long') mesh(block(0.52, 0.5, 0.12, 0.04), M.hair, hairG, 0, -0.18, -0.21);
    }
    // шапки (позиции как у Char3D, формы — блочные)
    if (o.hat === 'flatcap' || o.hat === 'peaked') {
      mesh(block(0.56, 0.14, 0.52, 0.05), M.hat, this.head, 0, 0.56, -0.01);
      mesh(block(0.4, 0.04, 0.2, 0.015), o.hat === 'peaked' ? M.dark : M.hat, this.head, 0, 0.51, 0.31);
    } else if (o.hat === 'tophat') {
      mesh(block(0.66, 0.04, 0.62, 0.015), M.hat, this.head, 0, 0.55, 0);
      mesh(block(0.42, 0.42, 0.4, 0.03), M.hat, this.head, 0, 0.78, 0);
      mesh(block(0.43, 0.06, 0.41, 0.02), pl('#7a1f2b'), this.head, 0, 0.6, 0);
    } else if (o.hat === 'bonnet') {
      mesh(block(0.58, 0.2, 0.54, 0.08), M.hat, this.head, 0, 0.55, -0.03);
      mesh(block(0.62, 0.06, 0.2, 0.03), pl('#f0d3e0'), this.head, 0, 0.5, 0.2);
    } else if (o.hat === 'helmet') {
      mesh(block(0.6, 0.2, 0.56, 0.08), M.hat, this.head, 0, 0.58, 0); mesh(block(0.68, 0.04, 0.64, 0.02), M.hat, this.head, 0, 0.49, 0); hairG.visible = false;
    }
    this.hatGroup = null;
    // руки: плечо (рукав) → локоть → предплечье (рукав) → кисть-кубик цвета кожи
    this.arms = []; this.elbows = []; this.hands = [];
    for (const s of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(s * 0.385, 0.6, 0); this.spine.add(sh);
      mesh(block(0.2, 0.37, 0.22, 0.04, true), M.coat, sh, 0, 0.075, 0); // верх плеча ниже верха туловища (не в одной плоскости)
      const el = new THREE.Group(); el.position.y = -0.33; sh.add(el);
      mesh(block(0.175, 0.2, 0.195, 0.05), M.coat, el, 0, 0, 0); // колено-сустав, чтобы сгиб не давал щели
      mesh(block(0.19, 0.26, 0.21, 0.04, true), o.cuff ? pl(o.cuff) : M.coat, el, 0, 0.0, 0);
      const hd = new THREE.Group(); hd.position.y = -0.33; el.add(hd);
      mesh(block(0.18, 0.16, 0.2, 0.04), M.skin, hd, 0, 0.04, 0);
      this.arms.push(sh); this.elbows.push(el); this.hands.push(hd);
    }
    // ноги: бедро → колено → голень → ступня (ботинок)
    this.legs = []; this.knees = []; this.feet = [];
    for (const s of [-1, 1]) {
      const th = new THREE.Group(); th.position.set(s * 0.14, -0.02, 0); this.hips.add(th);
      mesh(block(0.26, 0.48, 0.28, 0.04, true), M.pants, th, 0, 0.02, 0);
      const kn = new THREE.Group(); kn.position.y = -0.46; th.add(kn);
      mesh(block(0.235, 0.2, 0.255, 0.06), M.pants, kn, 0, 0, 0); // сустав уже голени — иначе общие грани мигают
      mesh(block(0.25, 0.43, 0.27, 0.04, true), M.pants, kn, 0, 0.0, 0); // до ботинка без щели
      const ft = new THREE.Group(); ft.position.y = -0.44; kn.add(ft);
      mesh(block(0.26, 0.12, 0.34, 0.04), M.shoes, ft, 0, -0.03, 0.04);
      mesh(block(0.27, 0.04, 0.35, 0.015), M.sole, ft, 0, -0.095, 0.04);
      if (o.shoeStripe) mesh(new THREE.BoxGeometry(0.14, 0.03, 0.02), pl(o.shoeStripe), ft, 0, -0.01, 0.215);
      this.legs.push(th); this.knees.push(kn); this.feet.push(ft);
    }
    if (o.patchLeg) mesh(new THREE.BoxGeometry(0.1, 0.1, 0.02), pl(o.patchLeg), this.knees[0], 0.01, -0.08, 0.14);
    // нарисованные детали одежды (o.details: false — без них; o.top: 'shirt' | 'jacket' | 'hoodie', по умолчанию — по цвету)
    if (o.details !== false) {
      const top = o.top || (o.buttons ? 'uniform' : null) || TOPS[[...String(o.coat)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 3];
      decal(this.spine, 0.47, 0.57, 0, 0.36, 0.154, 'top' + top, drawTop(top));
      decal(this.spine, 0.47, 0.57, 0, 0.36, -0.154, 'back', drawBack, 0, Math.PI);
      if (!o.skirt && !(o.coatLen > 0)) decal(this.hips, 0.5, 0.09, 0, 0.0, 0.162, 'belt', drawBelt);
      this.legs.forEach((th, i) => { const s = i ? 1 : -1; if (!o.skirt) { decal(th, 0.21, 0.4, 0, -0.22, 0.144, 'thigh' + s, drawThigh(s)); decal(th, 0.21, 0.4, 0, -0.22, -0.144, 'thighB', drawThighBack, 0, Math.PI); }
        decal(this.knees[i], 0.2, 0.34, 0, -0.22, 0.139, 'shin', drawShin);
        decal(this.feet[i], 0.2, 0.24, 0, 0.032, 0.05, 'laces', drawLaces, -Math.PI / 2); });
      if (top === 'tee') this.arms.forEach((sh) => { for (const [z, ry] of [[0.114, 0], [-0.114, Math.PI]]) decal(sh, 0.17, 0.12, 0, -0.23, z, 'hem', drawHem, 0, ry); });
      if (top !== 'tee') this.elbows.forEach((el) => { for (const [z, ry] of [[0.109, 0], [-0.109, Math.PI]]) decal(el, 0.15, 0.2, 0, -0.14, z, 'cuff', drawCuff, 0, ry); });
    }
    this.face = { eyes: 'open', mouth: 'smile', brow: null }; this.setFace({}); this.pose({});
    this.setHatMode(!!o.hat);
  }
  // Шапка на голове (своя o.hat или повешенная историей на head): верх причёски прячется, чтобы не проходить сквозь
  // шапку и не мигать общими гранями; пряди по бокам, сзади и чёлка остаются. Снимают шапку — setHatMode(false).
  setHatMode(on) { if (this.hairCap) this.hairCap.visible = !on; }
  setFace(f) { Object.assign(this.face, f); this.faceMat.map = faceTex(this.face, this.o); this.faceMat.needsUpdate = true; }
  // те же углы, что у Char3D.pose
  pose(p) {
    const d = { armR: [0, 0.04, 0], armL: [0, 0.04, 0], elbowR: 0.1, elbowL: 0.1, legR: [0, 0], legL: [0, 0], kneeR: 0, kneeL: 0, footR: 0, footL: 0, spine: [0, 0, 0], head: [0, 0, 0], hipY: 0, ...p };
    const A = [d.armR, d.armL], E = [d.elbowR, d.elbowL], L = [d.legR, d.legL], K = [d.kneeR, d.kneeL], F = [d.footR, d.footL];
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      this.arms[i].rotation.set(-A[i][0], A[i][2] || 0, s * A[i][1], 'ZXY');
      this.elbows[i].rotation.set(-E[i], 0, 0);
      this.legs[i].rotation.set(-L[i][0], 0, s * (L[i][1] || 0), 'ZXY');
      this.knees[i].rotation.set(K[i], 0, 0);
      this.feet[i].rotation.set(-F[i], 0, 0);
    }
    this.spine.rotation.set(d.spine[0], d.spine[1], d.spine[2]);
    this.head.rotation.set(d.head[0], d.head[1], d.head[2]);
    this.hips.position.y = 0.98 + d.hipY;
    if (this.flaps) { const fw = Math.max(L[0][0], L[1][0], 0), bw = Math.max(-L[0][0], -L[1][0], 0);
      for (const f of this.flaps) f.rotation.x = f.userData.side > 0 ? -fw * 1.05 : bw * 1.05; }
  }
}

export const BLOCKY_STYLE = () => { const q = new URLSearchParams(location.search); return q.get('style') === '4' || q.get('look') === 'blocky'; };

// Блочная кепка (козырёк вперёд, +z) под голову BlockyChar: вешать на hero.head без смещений — makeBlockyCap(цвет).
export function makeBlockyCap(color = 0xe8302a) {
  const g = new THREE.Group(); const m = pl(color);
  mesh(block(0.55, 0.16, 0.51, 0.06), m, g, 0, 0.56, -0.005);
  mesh(block(0.44, 0.035, 0.24, 0.015), m, g, 0, 0.5, 0.33);
  mesh(block(0.08, 0.04, 0.08, 0.015), m, g, 0, 0.655, 0);
  return g;
}

// ---------- «полу-комикс» для стиля 4: сглаживание фактур (фильтр Кувахары) + мягкие тонкие края ----------
// Не комикс: цвета, свет, тени и HUD не меняются, нет растра и чёрных контуров. Мелкая фактура (разводы пластилина,
// шум земли, листва) сглаживается в ровные «нарисованные» мазки, края предметов остаются чёткими и слегка темнеют.
// Ставить последним проходом композера (после grade): addSemiComic(composer, W, H). Параметры: smooth (радиус, px
// при ширине 1080; 0 — выкл.), edge (сила тёмных краёв 0..1).
export function addSemiComic(composer, W, H, { smooth = 4, edge = 0.12, sharpen = 0.45 } = {}) {
  const pass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(W, H) }, rad: { value: Math.max(1, Math.round(smooth * W / 1080)) }, edge: { value: edge } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 res; uniform float rad, edge; varying vec2 vUv;
      vec3 px(vec2 o){ return texture2D(tDiffuse, vUv + o / res).rgb; }
      void main(){
        // 4 сектора Кувахары, шаг выборки растёт с радиусом (не больше 6×6 выборок на сектор)
        float st = max(1.0, rad / 5.0); vec3 m[4]; vec3 s2[4];
        for (int k = 0; k < 4; k++) { m[k] = vec3(0.0); s2[k] = vec3(0.0); }
        float n = 0.0;
        for (int j = 0; j <= 5; j++) for (int i = 0; i <= 5; i++) {
          vec2 d = vec2(float(i), float(j)) * st; if (d.x > rad + 0.01 || d.y > rad + 0.01) continue; n += 1.0;
          vec3 a = px(vec2(-d.x, -d.y)), b = px(vec2(d.x, -d.y)), c = px(vec2(-d.x, d.y)), e = px(vec2(d.x, d.y));
          m[0] += a; s2[0] += a * a; m[1] += b; s2[1] += b * b; m[2] += c; s2[2] += c * c; m[3] += e; s2[3] += e * e; }
        vec3 col = px(vec2(0.0)); float best = 1e9; vec3 outc = col;
        for (int k = 0; k < 4; k++) { vec3 mu = m[k] / n; vec3 v = abs(s2[k] / n - mu * mu); float sv = v.r + v.g + v.b; if (sv < best) { best = sv; outc = mu; } }
        // чёткость: на контрастных местах (надписи, грани, глаза) сглаживание не применяется
        float g0 = length(px(vec2(1.0, 0.0)) - px(vec2(-1.0, 0.0))) + length(px(vec2(0.0, 1.0)) - px(vec2(0.0, -1.0)));
        outc = mix(outc, col, max(0.35, smoothstep(0.06, 0.3, g0)));
        // мягкие края по яркости (Собель, 1.5 px)
        float o = 1.5 * res.x / 1080.0; vec3 L = vec3(0.299, 0.587, 0.114);
        float tl = dot(px(vec2(-o, o)), L), t = dot(px(vec2(0, o)), L), tr = dot(px(vec2(o, o)), L), l = dot(px(vec2(-o, 0)), L), r = dot(px(vec2(o, 0)), L), bl = dot(px(vec2(-o, -o)), L), b = dot(px(vec2(0, -o)), L), br = dot(px(vec2(o, -o)), L);
        float gx = -tl - 2.0 * l - bl + tr + 2.0 * r + br, gy = -bl - 2.0 * b - br + tl + 2.0 * t + tr;
        float ed = smoothstep(0.35, 0.9, length(vec2(gx, gy)));
        outc *= 1.0 - ed * edge;
        gl_FragColor = vec4(outc, 1.0); }` });
  composer.addPass(pass); if (sharpen > 0) addCrisp(composer, W, H, { sharpen });
  return pass;
}

// Чёткость стиля 4 (вместо «полу-комикса», который пользователь попросил убрать): резкость unsharp mask 3×3 последним
// проходом композера, после grade. Надписи, глаза, швы и грани — резкие и выраженные.
export function addCrisp(composer, W, H, { sharpen = 0.55 } = {}) {
  const pass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(W, H) }, amt: { value: sharpen } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 res; uniform float amt; varying vec2 vUv;
      void main(){ vec2 o = 1.0 / res; vec3 c = texture2D(tDiffuse, vUv).rgb;
        vec3 b = (texture2D(tDiffuse, vUv + vec2(o.x, 0.0)).rgb + texture2D(tDiffuse, vUv - vec2(o.x, 0.0)).rgb + texture2D(tDiffuse, vUv + vec2(0.0, o.y)).rgb + texture2D(tDiffuse, vUv - vec2(0.0, o.y)).rgb) * 0.25;
        gl_FragColor = vec4(clamp(c + (c - b) * amt, 0.0, 1.0), 1.0); }` });
  composer.addPass(pass); return pass;
}

// Чёткие текстуры: анизотропная фильтрация + мип-карты для всех карт сцены (надписи на табличках под углом не размываются).
export function sharpenTextures(root, renderer) {
  const an = renderer.capabilities.getMaxAnisotropy(); const seen = new Set();
  root.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) for (const k of ['map', 'emissiveMap', 'alphaMap']) { const t = m[k]; if (!t || seen.has(t)) continue; seen.add(t); t.anisotropy = an; if (t.isCanvasTexture || t.image) { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; } t.needsUpdate = true; } });
}


// ---------- кубический мир стиля 4: мягкие скруглённые кубы вместо шаров (НЕ острые блоки) ----------
// Скругление рёбер ≈ 18–22 % размера куба, гладкие нормали. Деревья: квадратный ствол + крона из 5–8 кубов.
const wm = new Map(); const wmat = (c, rough = 0.85) => { const k = c + '|' + rough; if (!wm.has(k)) wm.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0 })); return wm.get(k); };
const shade = (c, d) => new THREE.Color(c).offsetHSL(0, 0, d).getHex();
function rr(seed) { let x = Math.sin(seed * 91.7 + 13.1) * 43758.5; return () => { x = Math.sin(x * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }; }
export function softCube(s, col, rough) { const m = new THREE.Mesh(block(s, s, s, s * 0.2), wmat(col, rough)); m.castShadow = true; m.receiveShadow = true; return m; }
// крона из мягких кубов (центр группы — низ кроны); size — характерный размер
export function makeBlockyCrown(size, seed = 1, leafCol = 0x4f8a3a) {
  const g = new THREE.Group(); const r = rr(seed); const add = (s, x, y, z) => { const c = softCube(s, shade(leafCol, (r() - 0.5) * 0.09)); c.position.set(x, y, z); c.rotation.y = (r() - 0.5) * 0.5; g.add(c); return c; };
  add(size, 0, size * 0.55, 0);
  const n = 4 + Math.floor(r() * 2); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * 0.8; const s = size * (0.55 + r() * 0.15); add(s, Math.cos(a) * size * 0.5, size * (0.3 + r() * 0.25), Math.sin(a) * size * 0.45); }
  add(size * (0.55 + r() * 0.1), (r() - 0.5) * size * 0.3, size * 1.05, (r() - 0.5) * size * 0.3);
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + 0.5 + r(); add(size * (0.45 + r() * 0.1), Math.cos(a) * size * 0.4, size * (0.85 + r() * 0.15), Math.sin(a) * size * 0.4); }
  return g;
}
// дерево: h — полная высота (как у makeTree)
export function makeBlockyTree(h, seed = 1, leafCol = 0x4f8a3a, trunkCol = 0x6b4426) {
  const g = new THREE.Group(); const tw = Math.max(0.22, h * 0.07);
  const tr = new THREE.Mesh(block(tw, h * 0.6, tw, tw * 0.22), wmat(trunkCol, 0.9)); tr.position.y = h * 0.3; tr.castShadow = tr.receiveShadow = true; g.add(tr);
  const crown = makeBlockyCrown(h * 0.3, seed, leafCol); crown.position.y = h * 0.42; g.add(crown); g.userData.crown = crown; return g;
}
export function makeBlockyBush(seed = 1, s = 1, leafCol = 0x4f7d32) {
  const g = new THREE.Group(); const r = rr(seed + 50);
  for (let k = 0; k < 4; k++) { const sz = (0.38 + r() * 0.22) * s; const c = softCube(sz, shade(leafCol, (r() - 0.5) * 0.1)); c.position.set((r() - 0.5) * 0.7 * s, sz * 0.45 + (k === 3 ? sz * 0.4 : 0), (r() - 0.5) * 0.45 * s); c.rotation.y = r() * 0.6; g.add(c); }
  return g;
}
// квадратный ствол со сквозным дуплом-проёмом на передней грани (+z): half — полуширина, th — высота,
// (hw, hh) — полуоси эллипса дупла, hy — высота центра дупла. Мягкие рёбра (bevel).
// скруглённый прямоугольник (полуразмеры hx, hy, радиус r, центр cx, cy) как Path/Shape; cw — обход по часовой (для дыр)
export function roundRectPath(hx, hy, r, cx = 0, cy = 0, cw = false, P = THREE.Path) {
  const p = new P(); const pts = [[hx, -hy], [hx, hy], [-hx, hy], [-hx, -hy]]; if (cw) pts.reverse();
  const L = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (let i = 0; i < 4; i++) { const c = pts[i], prev = pts[(i + 3) % 4], next = pts[(i + 1) % 4];
    const lp = Math.hypot(c[0] - prev[0], c[1] - prev[1]), ln = Math.hypot(next[0] - c[0], next[1] - c[1]);
    const a = L(c, prev, r / lp), b = L(c, next, r / ln); if (i === 0) p.moveTo(a[0] + cx, a[1] + cy); else p.lineTo(a[0] + cx, a[1] + cy); p.quadraticCurveTo(c[0] + cx, c[1] + cy, b[0] + cx, b[1] + cy); }
  p.closePath(); return p;
}
export function squareTrunkWithHole(half, th, hw, hh, hy, mat) {
  const b = Math.min(0.07, half * 0.2); const w = half - b; const sh = new THREE.Shape();
  const c = b * 1.2; sh.moveTo(-w + c, b); sh.lineTo(w - c, b); sh.quadraticCurveTo(w, b, w, b + c); sh.lineTo(w, th - b - c); sh.quadraticCurveTo(w, th - b, w - c, th - b); sh.lineTo(-w + c, th - b); sh.quadraticCurveTo(-w, th - b, -w, th - b - c); sh.lineTo(-w, b + c); sh.quadraticCurveTo(-w, b, -w + c, b);
  sh.holes.push(roundRectPath(hw + b, hh + b, Math.min(hw, hh) * 0.55 + b, 0, hy, true));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 2 * half - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 24 });
  geo.translate(0, 0, -(half - b)); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m;
}

// вся круглая зелень (шары/икосаэдры зелёного цвета: листья, ботва, кусты) → мягкие кубы того же размера.
// Вызывать на группе мира после постройки (людей не передавать). Повернуть кубы слегка случайно, чтобы не было «сетки».
export function cubifyFoliage(root) {
  const hsl = {}; let i = 0;
  root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !o.material || Array.isArray(o.material) || !o.material.color) return; const t = o.geometry.type;
    if (t !== 'IcosahedronGeometry' && t !== 'SphereGeometry' && t !== 'DodecahedronGeometry' && t !== 'OctahedronGeometry') return;
    o.material.color.getHSL(hsl); if (hsl.h < 0.17 || hsl.h > 0.45 || hsl.s < 0.25) return;
    const p = o.geometry.parameters || {}; if (t === 'SphereGeometry' && (p.phiLength < 6.2 || p.thetaLength < 3.1)) return;
    const s = (p.radius || 1) * 1.6; o.geometry = block(s, s, s, s * 0.2); if (o.material.flatShading) { o.material = o.material.clone(); o.material.flatShading = false; o.material.needsUpdate = true; }
    o.rotation.set(0, (Math.sin(++i * 7.3) * 0.5), 0); });
  return root;
}

// ---------- «кубизация» всей сцены стиля 4 ----------
// Ящики → скруглённые рёбра; цилиндры (бочки, канистры, столбы, трубы) → квадратные бруски с мягкими углами;
// шары/икосаэдры/капсулы → мягкие кубы; горизонтальные кольца-торы (обручи бочек) → квадратные рамки.
// Не трогает: шейдерные материалы, InstancedMesh (капли, брызги, листопад), огромные объекты (небо), открытые цилиндры
// и сегменты (плёнка теплицы, трубы-полуарки), уже скруглённые бруски, плоскости и экструзии (крыши, срезы).
// skip — объекты, чьё поддерево не трогать (например, люди или предмет, который должен остаться круглым).
// скруглённый брусок без верхней грани (открытая бочка, ведро): треугольники крышки выкинуты
export function openBlock(w, h, d, r) {
  const g = new RoundedBoxGeometry(w, h, d, 3, r).toNonIndexed(); const P = g.attributes.position, N = g.attributes.normal; const keep = [];
  for (let i = 0; i < P.count; i += 3) { let top = true; for (let k = 0; k < 3; k++) if (N.getY(i + k) < 0.5 || P.getY(i + k) < h / 2 - r * 1.01) top = false; if (!top) keep.push(i); }
  const out = new THREE.BufferGeometry(); for (const name of ['position', 'normal', 'uv']) { const A = g.attributes[name]; if (!A) continue; const arr = new Float32Array(keep.length * 3 * A.itemSize); let o = 0; for (const i of keep) for (let k = 0; k < 3; k++) for (let c = 0; c < A.itemSize; c++) arr[o++] = A.array[(i + k) * A.itemSize + c]; out.setAttribute(name, new THREE.BufferAttribute(arr, A.itemSize)); }
  return out;
}
export function cubifyWorld(root, skip = []) {
  const no = new Set(); for (const o of skip) o.traverse((c) => no.add(c));
  const R = (w, h, d, k = 0.18, cap = 0.1) => block(w, h, d, Math.min(cap, Math.min(w, h, d) * k));
  const todo = []; root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !no.has(o) && !(o.material && o.material.isShaderMaterial)) todo.push(o); });
  for (const o of todo) {
    const g = o.geometry, p = g.parameters || {}, t = g.type; let n = null;
    const mt = o.material; if (!mt || Array.isArray(mt) || !mt.color || mt.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) continue; // свои шейдеры (слои грунта и т. п.)
    if (t === 'BoxGeometry' && p.width === 1 && p.height === 1 && p.depth === 1) continue; // единичный ящик, который растягивают scale-ом по ходу ролика (щели, заливки)
    if (t === 'BoxGeometry') { const bb = new THREE.Box3().setFromObject(o); if (bb.min.y < -0.05 && Math.abs(bb.max.z) < 0.03) continue; } // срез земли: грани в плоскости разреза, скругление дало бы щели
    if (t === 'BoxGeometry' && p.widthSegments === 1 && p.heightSegments === 1 && p.depthSegments === 1 && Math.max(p.width, p.height, p.depth) < 40) n = R(p.width, p.height, p.depth);
    else if (t === 'CylinderGeometry' && !p.openEnded && p.thetaLength > 6.2 && p.radialSegments >= 6 && p.height < 40) { const r = Math.max(p.radiusTop, p.radiusBottom) * 0.92; if (r > 0.004) n = block(2 * r, p.height, 2 * r, Math.min(r * 0.45, p.height * 0.25)); }
    else if (t === 'CylinderGeometry' && p.openEnded && p.thetaLength > 6.2 && p.radialSegments >= 12 && p.height < 10 && !(mt.transparent)) { const r = Math.max(p.radiusTop, p.radiusBottom) * 0.92; n = openBlock(2 * r, p.height, 2 * r, r * 0.4); }
    else if (t === 'CircleGeometry' && p.thetaLength > 6.2 && p.radius < 0.6) { const r = p.radius * 0.92; n = new THREE.ShapeGeometry(roundRectPath(r, r, r * 0.4, 0, 0, false, THREE.Shape), 6); }
    else if ((t === 'SphereGeometry' || t === 'IcosahedronGeometry' || t === 'DodecahedronGeometry') && (p.phiLength ?? 7) > 6.2 && (p.thetaLength ?? 4) > 3.1 && (p.radius ?? 1) < 30) { const s = (p.radius ?? 1) * 1.62; n = block(s, s, s, s * 0.22); }
    else if (t === 'CapsuleGeometry') { const r = p.radius, h = p.length + 2 * r; n = block(2 * r, h, 2 * r, r * 0.6); }
    else if (t === 'TorusGeometry' && Math.abs(Math.abs(o.rotation.x) - Math.PI / 2) < 0.2 && p.arc > 6.2) { const s = 2 * (p.radius + p.tube) * 0.94; n = block(s, s, 2 * p.tube, p.tube * 0.9); } // кольцо лежит в XY, поворот меша кладёт его горизонтально
    if (!n) continue;
    // геометрию могли сдвинуть (geometry.translate) — переносим тот же сдвиг (центр рамки исходной геометрии)
    g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); if (t === 'TorusGeometry' || c.lengthSq() < 1e-8) o.geometry = n; else { o.geometry = n.clone(); o.geometry.translate(c.x, c.y, c.z); }
    const m = o.material; if (m && !Array.isArray(m) && m.flatShading) { o.material = m.clone(); o.material.flatShading = false; o.material.needsUpdate = true; }
  }
  return root;
}

// ================= СТИЛЬ 4 ОДНОЙ СТРОКОЙ (эталон — «АЗС в огороде»: src/stories/azs.js, renders/azs_style4_1080.mp4) ========
// Все числа, утверждённые пользователем. Не менять без его просьбы.
export const STYLE4 = {
  skyTop: 0x3f9cff, skyHor: 0xc9ecff,   // небо ярче и синее, чем в стиле 1
  sat: 1.22, contrast: 1.1, vignette: 0.34, grain: 0, // grade: сочно, чётко, небольшая виньетка, без зерна
  bloom: 0.16,                          // свечение слабое (стиль 1 — 0.32)
  blurK: 0.6,                           // размытие движения камеры вдвое слабее стиля 1 (1.2)
  sharpen: 0.55,                        // резкость последним проходом
  subScale: 0.95,                       // субтитры-«кнопки» (hud.enableBlocky)
};
// Вызывать ПОСЛЕ сборки сцены и композера (RenderPass → bloom → blur → OutputPass → grade):
//   applyStyle4({ scene, renderer, composer, grade, bloom, W, H, hud });
// Делает: зелень и предметы → мягкие кубы (cubifyFoliage + cubifyWorld), grade/bloom стиля 4, резкость (addCrisp),
// анизотропию текстур, блочный HUD (субтитры-кнопки, бумажные наклейки). Небо (STYLE4.skyTop/skyHor), sat каждый кадр
// и размытие движения (STYLE4.blurK) история ставит сама. «Полу-комикс» и контур НЕ добавлять — пользователь отказался.
export function applyStyle4({ scene, renderer, composer, grade, bloom, W, H, hud, skipCubify = [] }) {
  cubifyFoliage(scene); cubifyWorld(scene, skipCubify);
  if (grade) { const G = grade.uniforms; if (G.grain) G.grain.value = STYLE4.grain; if (G.vignette) G.vignette.value = STYLE4.vignette; if (G.contrast) G.contrast.value = STYLE4.contrast; if (G.sat) G.sat.value = STYLE4.sat; }
  if (bloom) bloom.strength = STYLE4.bloom;
  if (composer) addCrisp(composer, W, H, { sharpen: STYLE4.sharpen });
  sharpenTextures(scene, renderer);
  if (hud && hud.enableBlocky && !hud.blocky) hud.enableBlocky();
}
