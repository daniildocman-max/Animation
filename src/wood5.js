// ДРЕВЕСИНА СТИЛЯ 5 — рисованная доска: одна доска = одна дорожка текстуры (волокно вдоль, годовые «арки», сучки, тёмная кромка, торец с кольцами).
//   m = plank(k)            k: 0 свежая, 1 золотистая, 2 светлая (наличники), 3 тёмный брус, 'roof' — крашеная кровля
//   plankUV(geo, L)         UV коробки: каждая сторона доски берёт свою дорожку, торцы — кольца (box() в zombie_tree_models.js зовёт сам)
//   plankCanvas()           сам холст — для деревянных табличек на экране (src/plates5.js)
// Фото-щиты (weathered_brown_planks) на отдельную доску не натягивать: на каждой доске получается ещё пять мелких досок и пятна.
import * as THREE from 'three';
import { rng, lerp, clamp } from './lib.js';
const W = 2048, LH = 192, LANES = 7, H = LH * (LANES + 1), LEN = 2.2; // дорожка LEN метров в длину; последняя — торец
const ST = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
function noise2(seed) { const R = rng(seed), T = Float32Array.from({ length: 65536 }, () => R()); const h = (x, y) => T[((x & 255) + (y & 255) * 256)];
  return (x, y, px = 256) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = ((xi % px) + px) % px, b = (a + 1) % px; return lerp(lerp(h(a, yi), h(b, yi), u), lerp(h(a, yi + 1), h(b, yi + 1), u), v); }; }
let C = null;
function build() { if (C) return C; const n = noise2(77), R = rng(12), hgt = new Float32Array(W * H), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H), D = im.data;
  const light = [206, 178, 136], mid = [166, 131, 92], dark = [92, 66, 44];
  for (let l = 0; l <= LANES; l++) { const end = l === LANES, tone = [1.0, 0.9, 1.05, 0.84, 0.97, 1.08, 0.91, 0.8][l], warm = (R() - 0.5) * 0.08, cy = LH * (0.3 + 0.4 * R()), knots = end ? [] : Array.from({ length: l % 3 === 1 ? 2 : l % 3 === 0 ? 1 : 0 }, () => [W * (0.12 + 0.76 * R()), LH * (0.25 + 0.5 * R()), 11 + R() * 9]);
    for (let y = 0; y < LH; y++) for (let x = 0; x < W; x++) { let v, k = 0;
      if (end) { const dx = (x % 384) - 192, dy = y + 120, r = Math.hypot(dx * 0.9, dy) + 7 * n(x / 40, y / 40, 51); v = 0.42 + 0.36 * Math.pow(0.5 + 0.5 * Math.sin(r * 0.42), 2) + 0.22 * n(x / 3, y / 3 + 50); }
      else { // годовые слои: поперечная координата с плавным изгибом вдоль доски; вокруг сучка слои раздвигаются
        let yy = y - cy + 34 * (n(x / 256, l * 9 + 0.5, 8) - 0.5) + 9 * (n(x / 64, l * 9 + 3.5 + y / 90, 32) - 0.5);
        for (const [kx, ky, kr] of knots) { const dx = (x - kx) / 3.0, dy = y - ky, d = Math.hypot(dx, dy); yy += Math.sign(dy || 1) * kr * 1.15 * Math.exp(-(d * d) / (kr * kr * 5)); k = Math.max(k, 1 - ST(kr * 0.55, kr * 0.95, Math.hypot((x - kx) / 1.25, dy))); }
        const arch = Math.abs(yy) + 0.00006 * Math.pow(((x + l * 300) % W) - W / 2, 2) * (l % 2 ? 1 : 0.35), ring = arch / (8 + 5 * n(l * 5.3, 2.2)), fr = ring - Math.floor(ring);
        v = 0.44 * ST(0.25, 0.96, fr) * (1 - ST(0.96, 1, fr)) + 0.3 * n(x / 32, y / 1.6 + l * 40, 64) + 0.2 * n(x / 8, y / 0.9 + l * 71, 256) + 0.2 * (n(x / 128, y / 30 + l * 13, 16) - 0.3); }
      const e = Math.min(y, LH - 1 - y), edge = 1 - ST(0, 7, e + 2 * n(x / 16, l * 3 + 9, 128)); v = clamp(v); const o = ((l * LH + y) * W + x), q = o * 4; hgt[o] = 1 - 0.55 * v - 0.9 * edge - 0.3 * k;
      const a = v < 0.5 ? v * 2 : 1, b = v < 0.5 ? 0 : (v - 0.5) * 1.5, s = tone * (1 - 0.5 * edge) * (1 - 0.52 * k); D[q] = (light[0] + (mid[0] - light[0]) * a + (dark[0] - mid[0]) * b) * s * (1 + warm); D[q + 1] = (light[1] + (mid[1] - light[1]) * a + (dark[1] - mid[1]) * b) * s; D[q + 2] = (light[2] + (mid[2] - light[2]) * a + (dark[2] - mid[2]) * b) * s * (1 - warm); D[q + 3] = 255; } }
  g.putImageData(im, 0, 0);
  const cn = document.createElement('canvas'); cn.width = W; cn.height = H; const gn = cn.getContext('2d'), nm = gn.createImageData(W, H), N = nm.data; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x, dx = (hgt[y * W + (x + 1) % W] - hgt[y * W + (x + W - 1) % W]) * 1.6, dy = (hgt[Math.min(H - 1, y + 1) * W + x] - hgt[Math.max(0, y - 1) * W + x]) * 1.6, L = Math.hypot(dx, dy, 1), q = o * 4; N[q] = 127.5 - dx / L * 127.5; N[q + 1] = 127.5 + dy / L * 127.5; N[q + 2] = 127.5 + 127.5 / L; N[q + 3] = 255; } gn.putImageData(nm, 0, 0);
  const T = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return (C = { cv, map: T(cv, true), nor: T(cn, false) }); }
export const plankCanvas = () => ({ c: build().cv, W, LH, LANES });
const M = {}, COL = { 0: [1, 1, 1], 1: [0.93, 0.86, 0.78], 2: [1.12, 1.16, 1.2], 3: [0.72, 0.62, 0.54], roof: [0.5, 0.25, 0.26] };
export function plank(k = 0) { return (M[k] ||= (() => { const { map, nor } = build(), m = new THREE.MeshStandardMaterial({ map, normalMap: nor, roughness: k === 'roof' ? 0.62 : 0.78, metalness: 0 }); m.color.setRGB(...COL[k]); m.normalScale.setScalar(0.8); return m; })()); }
let nb = 0;
export function plankUV(g, dims) { const L = dims.indexOf(Math.max(...dims)), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, id = ++nb, off = (id * 0.377) % 1, lane0 = (id * 3) % LANES;
  for (let i = 0; i < P.count; i++) { const p = [P.getX(i), P.getY(i), P.getZ(i)], n = [N.getX(i), N.getY(i), N.getZ(i)].map(Math.abs), a = n.indexOf(Math.max(...n)), o = [0, 1, 2].filter((q) => q !== a);
    if (a === L) { const m = Math.max(dims[o[0]], dims[o[1]], 0.12); U.setXY(i, off + (p[o[0]] / m) * 0.17, 1 - (LANES + 0.5 + p[o[1]] / m * 0.8) / (LANES + 1)); continue; }
    const c = o.find((q) => q !== L), w = dims[c], lane = (lane0 + a) % LANES, span = clamp(w / 0.16, 0.28, 1) * 0.97; // узкая грань — часть дорожки, чтобы волокно не сжималось
    const cr = w > 0.42 ? (p[c] / 0.19 + lane0) / (LANES + 1) * (LANES / (LANES + 1)) : (lane + 0.5 + p[c] / w * span) / (LANES + 1); U.setXY(i, p[L] / LEN + off, 1 - cr); }
  return g; }
