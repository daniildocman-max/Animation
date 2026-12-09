// Низкополигональный персонаж в стиле игр начала 2000-х (оригинальный, не копия чужого героя).
// Угловатые сегменты (flatShading), всё нарисовано программно на canvas-текстурах: майка, джинсы с ремнём, кеды, лицо.
// Иерархия и pose() — как у Char3D (те же углы: armR/L [вперёд, в сторону, кручение], elbow, legR/L [вперёд, в сторону],
// knee, foot, spine [наклон, поворот, бок], head [кивок, поворот, наклон], hipY), поэтому работают walkPose/mixPose.
// Смотрит в +z, рост ~1.8 м.
//   const man = new LowPolyMan({ skin: '#a8714c' }); scene.add(man.group); man.pose(walkPose(ph)); man.setFace({ mouth: 'open' })
import * as THREE from 'three';
import { rng } from './lib.js';

const HIP_Y = 1.0;

// ---------- geometry helpers ----------
// loft: rings [{y, rx, rz, x?, z?}] bottom->top; u = angle/2π (u=0 front +z, 0.25 = +x), v = 0 bottom .. 1 top
export function loft(rings, sides = 8, cap = true) {
  const pos = [], uv = [], idx = []; const n = rings.length; const y0 = rings[0].y, y1 = rings[n - 1].y;
  for (let j = 0; j < n; j++) { const r = rings[j]; for (let i = 0; i <= sides; i++) { const a = i / sides * Math.PI * 2;
      pos.push((r.x || 0) + Math.sin(a) * r.rx, r.y, (r.z || 0) + Math.cos(a) * r.rz); uv.push(i / sides, (r.y - y0) / (y1 - y0)); } }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < sides; i++) { const a = j * (sides + 1) + i, b = a + sides + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  if (cap) for (const [j, flip] of [[0, true], [n - 1, false]]) { const r = rings[j]; const c = pos.length / 3; pos.push(r.x || 0, r.y, r.z || 0); uv.push(0.5, j ? 1 : 0);
    for (let i = 0; i < sides; i++) { const a = j * (sides + 1) + i; flip ? idx.push(c, a + 1, a) : idx.push(c, a, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals(); return g;
}
export const limb = (len, r0, r1, sides = 6, rz0 = r0, rz1 = r1, mid = null) => loft([{ y: -len, rx: r1, rz: rz1 }, ...(mid ? [{ y: -len * mid[0], rx: mid[1], rz: mid[2] }] : []), { y: 0, rx: r0, rz: rz0 }], sides);
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; return t; }
export const noise = (g, w, h, n, cols, a0, a1, s0, s1, seed) => { const r = rng(seed); for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.globalAlpha = a0 + r() * (a1 - a0); const s = s0 + r() * (s1 - s0); g.fillRect(r() * w, r() * h, s, s * (0.5 + r())); } g.globalAlpha = 1; };
export const shade = (c, k) => { const o = new THREE.Color(c); o.multiplyScalar(k); return '#' + o.getHexString(); };

// ---------- textures ----------
export function skinTex(skin, seed, muscle = false) {
  return canvas(256, 256, (g, w, h) => { g.fillStyle = skin; g.fillRect(0, 0, w, h);
    // baked shading: darker at the back (u=0.5) and toward the bottom
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,230,200,0.10)'); gr.addColorStop(0.5, 'rgba(40,20,10,0.22)'); gr.addColorStop(1, 'rgba(255,230,200,0.10)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (muscle) { g.fillStyle = 'rgba(255,235,210,0.12)'; g.beginPath(); g.ellipse(w * 0.06, h * 0.35, w * 0.1, h * 0.3, 0, 0, 7); g.ellipse(w * 0.96, h * 0.35, w * 0.1, h * 0.3, 0, 0, 7); g.fill(); }
    noise(g, w, h, 900, ['#000', '#fff'], 0.02, 0.06, 1, 3, seed); });
}
export function tankTex(skin, top) {
  return canvas(1024, 512, (g, w, h) => {
    g.fillStyle = skin; g.fillRect(0, 0, w, h);
    // the top (everything below neckline / armholes)
    g.save(); g.beginPath(); g.rect(0, 0, w, h);
    const hole = (cx, cy, rx, ry) => { g.moveTo(cx + rx, cy); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2, true); };
    hole(0, 0, w * 0.07, h * 0.15); hole(w, 0, w * 0.07, h * 0.15); hole(w * 0.5, 0, w * 0.09, h * 0.14); // front neckline (wraps), back neckline
    hole(w * 0.25, 0, w * 0.095, h * 0.5); hole(w * 0.75, 0, w * 0.095, h * 0.5); // armholes (deep, show the shoulders)
    g.clip('evenodd');
    g.fillStyle = top; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0.0)'); gr.addColorStop(0.22, 'rgba(70,60,50,0.25)'); gr.addColorStop(0.5, 'rgba(70,60,50,0.18)'); gr.addColorStop(0.78, 'rgba(70,60,50,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // soft fabric folds + rib knit
    const r = rng(7); g.strokeStyle = 'rgba(60,55,50,0.10)'; g.lineWidth = 2; for (let x = 0; x < w; x += 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(60,50,40,${0.06 + r() * 0.1})`; g.lineWidth = 6 + r() * 10; const x = r() * w, y = h * (0.45 + r() * 0.5); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 30, y - 20, x + 60 + r() * 60, y + (r() - 0.5) * 30); g.stroke(); }
    noise(g, w, h, 4000, ['#000', '#8a7a60'], 0.02, 0.07, 1, 4, 3);
    { const r2 = rng(19); for (let i = 0; i < 40; i++) { const x = r2() * w, y = h * (0.2 + r2() * 0.75), rr = 20 + r2() * 60; const gr2 = g.createRadialGradient(x, y, 0, x, y, rr); gr2.addColorStop(0, `rgba(110,100,85,${0.06 + r2() * 0.1})`); gr2.addColorStop(1, 'rgba(110,100,85,0)'); g.fillStyle = gr2; g.fillRect(x - rr, y - rr, 2 * rr, 2 * rr); } }
    // hem bands around holes
    g.strokeStyle = shade(top, 0.82); g.lineWidth = 10; for (const [cx, cy, rx, ry] of [[0, 0, w * 0.07, h * 0.15], [w, 0, w * 0.07, h * 0.15], [w * 0.5, 0, w * 0.09, h * 0.14], [w * 0.25, 0, w * 0.095, h * 0.5], [w * 0.75, 0, w * 0.095, h * 0.5]]) { g.beginPath(); g.ellipse(cx, cy, rx + 3, ry + 3, 0, 0, 7); g.stroke(); }
    // tucked bottom: grey waistband of underwear peeking out
    g.fillStyle = '#a4a29e'; g.fillRect(0, h * 0.86, w, h * 0.14); g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 2; for (let x = 0; x < w; x += 5) { g.beginPath(); g.moveTo(x, h * 0.86); g.lineTo(x, h); g.stroke(); } g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, h * 0.86, w, 4); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, h * 0.875, w, 3);
    g.restore();
    // collarbone / chest shading on skin
    g.fillStyle = 'rgba(40,20,10,0.15)'; g.fillRect(0, 0, w, 6);
  });
}
export function denimTex(base, { belt = false, pockets = false, seed = 1, hem = false } = {}) {
  return canvas(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    // twill diagonal
    g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 2; for (let x = -h; x < w; x += 5) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); }
    noise(g, w, h, 5000, ['#fff', '#000', '#9ab8d8'], 0.03, 0.1, 1, 3, seed);
    // fades (front of thighs / knees) and darker back
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(200,220,240,0.1)'); gr.addColorStop(0.2, 'rgba(0,0,0,0.0)'); gr.addColorStop(0.5, 'rgba(0,0,10,0.08)'); gr.addColorStop(0.8, 'rgba(0,0,0,0.0)'); gr.addColorStop(1, 'rgba(200,220,240,0.1)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(seed + 5); for (let i = 0; i < 18; i++) { g.strokeStyle = `rgba(10,20,40,${0.12 + r() * 0.12})`; g.lineWidth = 3 + r() * 5; const x = (r() < 0.5 ? r() * 0.2 : 0.8 + r() * 0.2) * w, y = r() * h; g.beginPath(); g.moveTo(x - 30, y); g.quadraticCurveTo(x, y - 10 - r() * 10, x + 30, y + (r() - 0.5) * 8); g.stroke(); }
    { const r3 = rng(seed + 9); for (let i = 0; i < 70; i++) { const x = r3() * w, y = r3() * h; g.fillStyle = `rgba(190,215,240,${0.04 + r3() * 0.08})`; g.fillRect(x, y, 2 + r3() * 4, 20 + r3() * 80); }
      for (let i = 0; i < 10; i++) { const x = (r3() < 0.5 ? 0.02 + r3() * 0.14 : 0.84 + r3() * 0.14) * w, y = h * (0.05 + r3() * 0.3); g.strokeStyle = 'rgba(200,225,250,0.28)'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 36, y + 10); g.quadraticCurveTo(x, y - 6, x + 36, y + 14); g.stroke(); } }
    // side seams (orange stitch)
    for (const u of [0.25, 0.75]) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(u * w - 3, 0, 6, h); g.strokeStyle = '#c88a3a'; g.setLineDash([6, 5]); g.lineWidth = 2; g.beginPath(); g.moveTo(u * w + 5, 0); g.lineTo(u * w + 5, h); g.stroke(); g.setLineDash([]); }
    if (hem) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, h - 22, w, 22); g.fillStyle = 'rgba(200,220,240,0.25)'; g.fillRect(0, h - 26, w, 4); }
    if (pockets) { g.strokeStyle = '#c88a3a'; g.lineWidth = 2.5; g.setLineDash([6, 5]);
      g.beginPath(); g.moveTo(w * 0.0, h * 0.62); g.lineTo(w * 0.025, h * 0.15); g.stroke(); g.beginPath(); g.moveTo(w * 1.0, h * 0.62); g.lineTo(w * 0.975, h * 0.15); g.stroke(); // fly
      for (const s of [-1, 1]) { const cx = w * (s < 0 ? 0.11 : 0.89); g.beginPath(); g.moveTo(cx - s * 45, h * 0.12); g.quadraticCurveTo(cx - s * 10, h * 0.45, cx + s * 40, h * 0.5); g.stroke(); }
      for (const s of [-1, 1]) { const cx = w * (0.5 + s * 0.09); g.beginPath(); g.moveTo(cx - 34, h * 0.32); g.lineTo(cx + 34, h * 0.32); g.lineTo(cx + 28, h * 0.78); g.lineTo(cx, h * 0.86); g.lineTo(cx - 28, h * 0.78); g.closePath(); g.stroke(); }
      g.setLineDash([]); }
    if (belt) { const by = 0, bh = h * 0.16; g.fillStyle = '#3a2418'; g.fillRect(0, by, w, bh); g.fillStyle = 'rgba(255,220,180,0.15)'; g.fillRect(0, by + 3, w, 3); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, by + bh - 4, w, 4);
      noise(g, w, bh, 500, ['#000', '#806040'], 0.1, 0.3, 1, 3, 9);
      // buckle at the front (wraps u=0)
      for (const x of [0, w]) { g.fillStyle = '#c8c4b8'; g.fillRect(x - 22, by + 6, 44, bh - 12); g.fillStyle = '#3a2418'; g.fillRect(x - 14, by + 13, 28, bh - 26); g.fillStyle = '#e8e4d8'; g.fillRect(x - 20, by + 8, 40, 3); }
      for (const u of [0.12, 0.3, 0.5, 0.7, 0.88]) { g.fillStyle = shade(base, 0.85); g.fillRect(u * w - 6, by - 2, 12, bh + 10); } }
  });
}
export function shoeTex(main, stripe, sole) {
  return canvas(256, 256, (g, w, h) => { g.fillStyle = main; g.fillRect(0, 0, w, h); noise(g, w, h, 600, ['#000', '#fff'], 0.03, 0.08, 1, 3, 4);
    g.fillStyle = stripe; for (let i = 0; i < 2; i++) { g.save(); g.translate(w * (0.38 + i * 0.14), h * 0.55); g.rotate(-0.5); g.fillRect(-7, -h * 0.35, 14, h * 0.62); g.restore(); }
    g.fillStyle = sole; g.fillRect(0, h * 0.84, w, h * 0.16); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, h * 0.84, w, 3); });
}
export function laceTex(main) { return canvas(128, 256, (g, w, h) => { g.fillStyle = main; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8e4dc'; g.lineWidth = 9; for (let y = 30; y < h - 20; y += 34) { g.beginPath(); g.moveTo(14, y); g.lineTo(w - 14, y + 16); g.moveTo(w - 14, y); g.lineTo(14, y + 16); g.stroke(); } }); }

// face texture on the head sphere (u = 0.25 is the face centre, v top -> bottom)
export function faceTex(o, f) {
  return canvas(1024, 512, (g, w, h) => {
    const cx = w * 0.25; g.fillStyle = shade(o.skin, 1.12); g.fillRect(0, 0, w, h);
    noise(g, w, h, 5000, ['#000', '#fff'], 0.02, 0.05, 1, 3, 12);
    // cheek / temple / jaw shading
    const rad = (x, y, r, col) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
    for (const s of [-1, 1]) { rad(cx + s * 95, h * 0.62, 70, 'rgba(30,10,0,0.16)'); rad(cx + s * 70, h * 0.55, 40, 'rgba(255,200,170,0.10)'); rad(cx + s * 150, h * 0.5, 90, 'rgba(30,10,0,0.18)'); }
    // stubble / short beard on jaw, chin and upper lip
    if (o.stubble) { g.save(); g.beginPath(); g.moveTo(cx - 140, h * 0.5); g.quadraticCurveTo(cx - 120, h * 0.9, cx, h * 0.9); g.quadraticCurveTo(cx + 120, h * 0.9, cx + 140, h * 0.5); g.lineTo(cx + 110, h * 0.56); g.quadraticCurveTo(cx + 80, h * 0.74, cx, h * 0.78); g.quadraticCurveTo(cx - 80, h * 0.74, cx - 110, h * 0.56); g.closePath();
      g.moveTo(cx - 46, h * 0.625); g.quadraticCurveTo(cx, h * 0.6, cx + 46, h * 0.625); g.lineTo(cx + 40, h * 0.645); g.quadraticCurveTo(cx, h * 0.63, cx - 40, h * 0.645); g.closePath(); g.clip();
      g.filter = 'blur(6px)'; g.fillStyle = o.stubble; g.globalAlpha = 0.1; g.fillRect(0, 0, w, h); g.filter = 'none'; g.globalAlpha = 1; noise(g, w, h, 7000, [o.stubble], 0.1, 0.3, 1, 2, 21); g.restore(); }
    // facial features: scaled block around the face centre
    g.save(); g.translate(cx, h * 0.52); g.scale(1.45, 1.18); g.translate(-cx, -h * 0.52);
    // eyes: socket shadow, white, iris, lid line
    const ey = h * 0.455, ex = 44;
    for (const s of [-1, 1]) { const x = cx + s * ex;
      rad(x, ey - 4, 34, 'rgba(30,10,0,0.28)');
      if (f.eyes === 'closed') { g.strokeStyle = '#1a0e08'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 18, ey); g.quadraticCurveTo(x, ey + 6, x + 18, ey); g.stroke(); continue; }
      const oh = f.eyes === 'wide' ? 11 : 7.5;
      g.fillStyle = '#e8e0d4'; g.beginPath(); g.moveTo(x - 19, ey); g.quadraticCurveTo(x, ey - oh * 1.5, x + 19, ey); g.quadraticCurveTo(x, ey + oh, x - 19, ey); g.fill();
      g.fillStyle = o.iris; g.beginPath(); g.arc(x + (f.look || 0) * 4, ey - 1, 6.5, 0, 7); g.fill(); g.fillStyle = '#0c0806'; g.beginPath(); g.arc(x + (f.look || 0) * 4, ey - 1, 3, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(x - 2 + (f.look || 0) * 4, ey - 5, 2.5, 2.5);
      g.strokeStyle = '#1a0e08'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(x - 20, ey + 1); g.quadraticCurveTo(x, ey - oh * 1.55, x + 20, ey + 1); g.stroke();
      g.strokeStyle = 'rgba(30,10,0,0.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 17, ey - oh * 1.5 - 4); g.quadraticCurveTo(x, ey - oh * 2.3 - 4, x + 17, ey - oh * 1.5 - 4); g.stroke(); }
    // brows
    const by = h * 0.405; g.fillStyle = o.brow || o.hair; if (o.fem) g.globalAlpha = 0.75;
    for (const s of [-1, 1]) { const x = cx + s * ex; const tilt = f.brow === 'angry' ? 7 : f.brow === 'up' ? -8 : 0; g.beginPath(); g.moveTo(x - s * 24, by + 3 + tilt * 0.6 - (f.brow === 'up' ? 6 : 0)); g.lineTo(x + s * 26, by - 3 - (f.brow === 'up' ? 6 : 0)); g.lineTo(x + s * 25, by + 4 - (f.brow === 'up' ? 6 : 0)); g.lineTo(x - s * 22, by + (o.fem ? 7 : 11) + tilt - (f.brow === 'up' ? 6 : 0)); g.closePath(); g.fill(); } g.globalAlpha = 1;
    if (o.fem) for (const s of [-1, 1]) { const x = cx + s * ex; g.strokeStyle = '#120806'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 21, ey + 1); g.quadraticCurveTo(x, ey - 13, x + 21, ey + 1); g.lineTo(x + s * 27, ey - 6); g.stroke(); }
    if (o.old) { g.strokeStyle = 'rgba(30,10,0,0.3)'; g.lineWidth = 2.5; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(cx - 60, h * (0.33 + k * 0.025)); g.quadraticCurveTo(cx, h * (0.32 + k * 0.025), cx + 60, h * (0.33 + k * 0.025)); g.stroke(); } for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 24, h * 0.57); g.quadraticCurveTo(cx + s * 40, h * 0.64, cx + s * 36, h * 0.7); g.stroke(); } }
    // nose: bridge highlight, nostrils, shadow under
    rad(cx, h * 0.52, 16, 'rgba(255,220,190,0.18)'); rad(cx, h * 0.6, 22, 'rgba(30,10,0,0.25)'); g.fillStyle = 'rgba(30,10,0,0.55)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 12, h * 0.585, 6.5, 4, s * 0.3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(30,10,0,0.3)'; g.lineWidth = 3; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 8, h * 0.47); g.quadraticCurveTo(cx + s * 13, h * 0.54, cx + s * 19, h * 0.575); g.stroke(); }
    // mouth
    const my = h * 0.66; g.fillStyle = o.lips; g.save(); g.translate(cx, my); g.scale(1.25, 1.35); g.translate(-cx, -my);
    if (f.mouth === 'open' || f.mouth === 'scream') { const oh = f.mouth === 'scream' ? 18 : 10; g.beginPath(); g.ellipse(cx, my + 3, 22, oh, 0, 0, 7); g.fill(); g.fillStyle = '#2a0c08'; g.beginPath(); g.ellipse(cx, my + 3, 17, oh - 4, 0, 0, 7); g.fill(); g.fillStyle = '#e8e0d8'; g.fillRect(cx - 13, my + 3 - (oh - 4), 26, 4); }
    else { const sm = f.mouth === 'smile' ? 6 : f.mouth === 'frown' ? -4 : 0;
      g.beginPath(); g.moveTo(cx - 24, my - sm * 0.5); g.quadraticCurveTo(cx - 8, my - 8, cx, my - 5); g.quadraticCurveTo(cx + 8, my - 8, cx + 24, my - sm * 0.5); g.quadraticCurveTo(cx, my + 12, cx - 24, my - sm * 0.5); g.fill();
      g.strokeStyle = '#2a120a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx - 24, my - sm * 0.5); g.quadraticCurveTo(cx, my + 1 + sm, cx + 24, my - sm * 0.5); g.stroke(); rad(cx, my + 16, 16, 'rgba(30,10,0,0.18)'); }
    g.restore();
    g.restore();
    // hair: short fade — dense on top, fading on the sides/back; sharp hairline
    g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * 0.5);
    // back of the head (u around 0.75) goes lower
    g.quadraticCurveTo(w * 0.75, h * 0.62, w * 0.55, h * 0.48); g.lineTo(w * 0.42, h * 0.4);
    g.lineTo(cx + 130, h * 0.36); g.quadraticCurveTo(cx + 95, h * 0.27, cx + 60, h * 0.3); g.quadraticCurveTo(cx, h * 0.25, cx - 60, h * 0.3); g.quadraticCurveTo(cx - 95, h * 0.27, cx - 130, h * 0.36);
    g.lineTo(w * 0.08, h * 0.4); g.quadraticCurveTo(0, h * 0.5, 0, h * 0.5); g.closePath(); g.clip();
    g.fillStyle = o.hair; g.globalAlpha = o.bald ? 0.12 : 0.92; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
    const fade = g.createLinearGradient(0, h * 0.18, 0, h * 0.6); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, o.skin); g.fillStyle = fade; g.globalAlpha = 0.55; g.fillRect(0, h * 0.25, w, h); g.globalAlpha = 1;
    noise(g, w, h, 9000, ['#000', '#5a4a40'], 0.15, 0.45, 1, 3, 31); g.restore();
  });
}

// ---------- character ----------
export class LowPolyMan {
  constructor(o = {}) {
    this.o = o = { skin: '#6e4329', hair: '#141010', stubble: '#1e1410', iris: '#3a2214', lips: '#4e2a20', top: '#e4e0d8', denim: '#3d6296', shoe: '#1e1c1c', stripe: '#8e8e8a', sole: '#e6e2da', height: 1.8, ...o };
    const M = (map, extra = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.85, flatShading: true, ...extra });
    const skinM = M(skinTex(o.skin, 2)), armM = M(skinTex(o.skin, 3, true));
    const torsoM = M(tankTex(o.skin, o.top)), pelvisM = M(denimTex(o.denim, { belt: true, pockets: true, seed: 4 })), legM = M(denimTex(o.denim, { seed: 5, hem: true }));
    const shoeM = M(shoeTex(o.shoe, o.stripe, o.sole), { roughness: 0.7 }), laceM = M(laceTex(o.shoe)), soleM = new THREE.MeshStandardMaterial({ color: o.sole, roughness: 0.8, flatShading: true });
    this.faceState = { eyes: 'open', mouth: 'flat', brow: null }; this.headM = M(faceTex(o, this.faceState), { roughness: 0.75, flatShading: false });
    const add = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

    const root = this.group = new THREE.Group(); const body = this.body = new THREE.Group(); body.scale.setScalar(o.height / 1.91); root.add(body);
    this.hips = new THREE.Group(); this.hips.position.y = HIP_Y; body.add(this.hips);
    // pelvis (jeans + belt), slightly baggy
    add(loft([{ y: -0.2, rx: 0.19, rz: 0.125 }, { y: -0.06, rx: 0.188, rz: 0.13, z: -0.008 }, { y: 0.06, rx: 0.17, rz: 0.118 }, { y: 0.1, rx: 0.165, rz: 0.113 }], 10), pelvisM, this.hips);
    // torso: waist -> chest -> shoulders (tank top + skin above)
    this.spine = new THREE.Group(); this.spine.position.y = 0.08; this.hips.add(this.spine);
    add(loft([{ y: -0.02, rx: 0.158, rz: 0.11 }, { y: 0.14, rx: 0.162, rz: 0.112 }, { y: 0.3, rx: 0.198, rz: 0.13, z: 0.012 }, { y: 0.42, rx: 0.214, rz: 0.122, z: 0.004 }, { y: 0.5, rx: 0.19, rz: 0.1 }, { y: 0.56, rx: 0.085, rz: 0.07 }], 10), torsoM, this.spine);
    // trapezius slope (skin) so the shoulders read
    for (const s of [-1, 1]) { const tr = add(new THREE.BoxGeometry(0.13, 0.04, 0.1), skinM, this.spine, s * 0.115, 0.505, -0.012); tr.rotation.z = -s * 0.4; }
    add(loft([{ y: 0.5, rx: 0.074, rz: 0.07 }, { y: 0.6, rx: 0.064, rz: 0.064, z: 0.008 }], 8), skinM, this.spine);
    // head
    this.head = new THREE.Group(); this.head.position.y = 0.555; this.spine.add(this.head);
    const hg = new THREE.SphereGeometry(1, 12, 9); { const p = hg.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const jaw = y < -0.1 ? 1 - Math.min(1, (-0.1 - y) * 0.9) * 0.4 : 1; x *= 0.083 * jaw * (y > 0.5 ? 0.95 : 1); z *= 0.103; y *= 0.122;
        if (y < -0.08 && z > 0) z *= 1.04; // chin forward
        if (Math.abs(x) < 0.01 && z > 0.08 && y > -0.045 && y < 0.02) z += 0.022 * (1 - Math.abs(y + 0.012) / 0.035); // nose
        if (z > 0.06 && y > 0.0 && y < 0.04 && Math.abs(x) > 0.02 && Math.abs(x) < 0.06) z -= 0.008; // eye sockets
        if (y > 0.05 && z < 0) z *= 1.05; // back of skull
        p.setXYZ(i, x, y, z); } hg.computeVertexNormals(); }
    this.skull = add(hg, this.headM, this.head, 0, 0.12, 0.012);
    // short hair volume on top (low-poly shell)
    const hc = new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI * 0.33); hc.scale(0.0865, 0.127, 0.107); const hair = add(hc, M(canvas(128, 128, (g, w, h) => { g.fillStyle = o.hair; g.fillRect(0, 0, w, h); noise(g, w, h, 1500, ['#000', '#4a3a30'], 0.2, 0.6, 1, 2, 8); }), { roughness: 0.95 }), this.head, 0, 0.125, 0.005); hair.rotation.x = -0.12; this.hair = hair;
    for (const s of [-1, 1]) { const e = add(new THREE.BoxGeometry(0.012, 0.048, 0.03), skinM, this.head, s * 0.079, 0.115, -0.005); e.rotation.set(0, s * 0.35, s * 0.08); }
    // arms
    this.arms = []; this.elbows = []; this.hands = [];
    for (const s of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(s * 0.222, 0.462, 0); this.spine.add(sh);
      add(new THREE.IcosahedronGeometry(0.068, 1), armM, sh, s * 0.004, 0.0, 0).scale.set(1, 0.95, 0.95); // deltoid
      add(loft([{ y: -0.3, rx: 0.045, rz: 0.044 }, { y: -0.22, rx: 0.054, rz: 0.058, z: 0.006 }, { y: -0.12, rx: 0.064, rz: 0.07, z: 0.01 }, { y: -0.03, rx: 0.07, rz: 0.066 }, { y: 0.02, rx: 0.06, rz: 0.06 }], 7), armM, sh);
      const el = new THREE.Group(); el.position.y = -0.295; sh.add(el); add(new THREE.IcosahedronGeometry(0.045, 0), armM, el);
      add(loft([{ y: -0.265, rx: 0.031, rz: 0.026 }, { y: -0.14, rx: 0.041, rz: 0.036 }, { y: -0.06, rx: 0.052, rz: 0.047 }, { y: 0.0, rx: 0.046, rz: 0.044 }], 7), armM, el);
      const hd = new THREE.Group(); hd.position.y = -0.265; el.add(hd);
      // hand: palm block + finger block + thumb (mitten style)
      const palm = add(loft([{ y: -0.085, rx: 0.04, rz: 0.014 }, { y: 0, rx: 0.03, rz: 0.02 }], 6), skinM, hd);
      const fing = new THREE.Group(); fing.position.set(0, -0.08, 0.002); hd.add(fing); this.fingers = this.fingers || []; this.fingers.push(fing);
      for (let k = 0; k < 4; k++) { const L = [0.07, 0.078, 0.074, 0.06][k]; const f1 = add(loft([{ y: -L, rx: 0.0075, rz: 0.008 }, { y: 0, rx: 0.0095, rz: 0.01 }], 5), skinM, fing, s * (-0.026 + k * 0.0175) * -1, 0, 0); f1.rotation.z = s * (k - 1.5) * 0.06; }
      const th = add(loft([{ y: -0.06, rx: 0.011, rz: 0.011 }, { y: 0, rx: 0.016, rz: 0.015 }], 5), skinM, hd, -s * 0.03, -0.025, 0.012); th.rotation.set(0.35, 0, s * 0.45);
      palm.rotation.y = 0; this.arms.push(sh); this.elbows.push(el); this.hands.push(hd);
    }
    // legs (baggy jeans) + sneakers
    this.legs = []; this.knees = []; this.feet = [];
    for (const s of [-1, 1]) {
      const th = new THREE.Group(); th.position.set(s * 0.095, -0.05, 0); this.hips.add(th);
      add(loft([{ y: -0.44, rx: 0.09, rz: 0.095 }, { y: -0.25, rx: 0.1, rz: 0.104 }, { y: -0.05, rx: 0.112, rz: 0.114 }, { y: 0.04, rx: 0.112, rz: 0.114 }], 10), legM, th);
      const kn = new THREE.Group(); kn.position.y = -0.43; th.add(kn); add(new THREE.IcosahedronGeometry(0.093, 1), legM, kn).scale.set(1, 1, 1.05);
      add(loft([{ y: -0.43, rx: 0.106, rz: 0.115, z: 0.012 }, { y: -0.39, rx: 0.1, rz: 0.104, z: 0.006 }, { y: -0.35, rx: 0.104, rz: 0.108 }, { y: -0.3, rx: 0.097, rz: 0.1 }, { y: -0.1, rx: 0.094, rz: 0.097 }, { y: 0.0, rx: 0.092, rz: 0.095 }], 10), legM, kn);
      const ft = new THREE.Group(); ft.position.y = -0.42; kn.add(ft);
      // sneaker: tapered block with rounded toe, laces on top, thick sole
      const shoe = add(loft([{ y: -0.085, rx: 0.058, rz: 0.06 }, { y: 0.05, rx: 0.058, rz: 0.058 }, { y: 0.15, rx: 0.052, rz: 0.04 }, { y: 0.2, rx: 0.034, rz: 0.026 }], 8), shoeM, ft, 0, -0.035, 0.05); shoe.rotation.x = Math.PI / 2; shoe.scale.set(1, 1, 1);
      const lace = add(new THREE.BoxGeometry(0.05, 0.004, 0.12), laceM, ft, 0, -0.002, 0.075); lace.rotation.x = 0.28;
      const sl = add(new THREE.BoxGeometry(0.12, 0.028, 0.3), soleM, ft, 0, -0.086, 0.058); sl.geometry.translate(0, 0, 0);
      this.legs.push(th); this.knees.push(kn); this.feet.push(ft);
    }
    this.pose({});
  }
  setFace(f) { const n = { ...this.faceState, ...f }; if (JSON.stringify(n) === JSON.stringify(this.faceState)) return; this.faceState = n; const old = this.headM.map; this.headM.map = faceTex(this.o, n); this.headM.needsUpdate = true; old.dispose(); }
  // same angle conventions as Char3D.pose()
  pose(p) {
    const d = { armR: [0, 0.08, 0], armL: [0, 0.08, 0], elbowR: 0.12, elbowL: 0.12, legR: [0, 0.02], legL: [0, 0.02], kneeR: 0, kneeL: 0, footR: 0, footL: 0, spine: [0, 0, 0], head: [0, 0, 0], hipY: 0, grip: 0, ...p };
    const A = [d.armR, d.armL], E = [d.elbowR, d.elbowL], L = [d.legR, d.legL], K = [d.kneeR, d.kneeL], F = [d.footR, d.footL];
    for (let i = 0; i < 2; i++) { const s = i === 0 ? -1 : 1;
      this.arms[i].rotation.set(-A[i][0], A[i][2] || 0, s * A[i][1], 'ZXY'); this.elbows[i].rotation.set(-E[i], 0, 0);
      this.legs[i].rotation.set(-L[i][0], 0, s * (L[i][1] || 0), 'ZXY'); this.knees[i].rotation.set(K[i], 0, 0); this.feet[i].rotation.set(-F[i], 0, 0);
      this.fingers[i].rotation.x = 0.25 + (d.grip || 0) * 1.3; }
    this.spine.rotation.set(d.spine[0], d.spine[1], d.spine[2]); this.head.rotation.set(d.head[0], d.head[1], d.head[2]);
    this.hips.position.y = HIP_Y + d.hipY;
  }
}
