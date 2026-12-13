// Реалистичный легковой автомобиль (седан) для стиля 3 — собирается кодом, без внешних моделей.
//   import { makeRealCar } from './car.js';
//   const car = makeRealCar({ color: '#8a1c1c' }); car.position.set(x, 0, z); car.rotation.y = a; scene.add(car);
//   car.setLights(k, tail, beam) — фары и габариты 0..1 (ночью 1): светятся линзы + мягкие конусы SpotLight (beam — сила лучей, 1 = асфальт)
//   car.setDoor('FL', k)        — открыть дверь 0..1 ('FL','FR','RL','RR'; L — левая, сторона водителя)
//   car.roll(dist)              — повернуть колёса на пройденное расстояние (м), car.steer(a) — руль и передние колёса
//   car.userData.seats.driver   — точка таза водителя в координатах машины (passenger, rearL, rearR) — туда сажать персонажа
// Оси машины: +x — вперёд, +y — вверх, +z — вправо. Размеры: длина 4,56 м, ширина 1,8 м, высота 1,42 м, база 2,7 м.
// Кузов — ОДНА гладкая поверхность («лофт»): поперечные сечения (сплайн Катмулла–Рома) вдоль машины, сшитые в сетку
// с общими сглаженными нормалями. Стёкла, двери, уплотнители — участки той же сетки (границы идут по линиям сетки),
// поэтому стыков и ступенек нет; двери — те же ячейки в отдельных группах на петлях, между ними щель 4 мм.
// Фары, фонари, решётка, номера — «наклейки», спроецированные на поверхность кузова.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex } from './lib.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const HW = 0.9;                       // половина ширины
const WB = 1.35, WR = 0.33, TRACK = 0.775, ARCH = 0.395;   // колёса: ±1.35 по x, радиус, колея/2, радиус арки
const ROOF = 1.37;                    // высота крыши у водостока
const L = 2.28;                       // половина длины

// табличная функция по сплайну (x → y)
function table(K, n = 400) { const T = new THREE.SplineCurve(K.map(([x, y]) => new THREE.Vector2(x, y))).getSpacedPoints(n).sort((a, b) => a.x - b.x);
  return (x) => { if (x <= T[0].x) return T[0].y; if (x >= T[T.length - 1].x) return T[T.length - 1].y; let lo = 0, hi = T.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m].x < x) lo = m; else hi = m; } const a = T[lo], b = T[hi]; return lerp(a.y, b.y, (x - a.x) / (b.x - a.x || 1)); }; }
// линия «пояса»/капота/багажника (верх нижней части кузова)
export const carTop = table([[-2.28, 0.76], [-2.22, 0.875], [-2.1, 0.94], [-1.7, 0.985], [-1.0, 0.968], [0, 0.945], [0.9, 0.92], [1.55, 0.845], [2.0, 0.765], [2.18, 0.70], [2.28, 0.6]]);
// линия крыши (верх остекления): лобовое 0.9 → 0.05, крыша, заднее −0.95 → −1.66
const roofLine = table([[0.95, 0.895], [0.75, 1.0], [0.5, 1.13], [0.25, 1.255], [0.05, 1.335], [-0.2, 1.37], [-0.6, 1.372], [-0.9, 1.345], [-1.15, 1.25], [-1.4, 1.11], [-1.6, 1.005], [-1.72, 0.965]]);
const roofY = (x) => (x > 0.95 || x < -1.72 ? -1 : roofLine(x));
function carBottom(x) { let y = 0.26 + 0.06 * sst(1.85, 2.28, x) + 0.1 * sst(-1.85, -2.28, x); for (const xc of [WB, -WB]) { const d = x - xc; if (Math.abs(d) < ARCH) y = Math.max(y, WR + Math.sqrt(ARCH * ARCH - d * d)); } return y; }
// план: суперэллипс (скруглённые углы), сбоку — скругление носа и кормы
const planW = (x) => { const p = x > 0 ? 4.5 : 5; const a = Math.min(1, Math.abs(x) / L); return HW * Math.pow(Math.max(0, 1 - Math.pow(a, p)), 1 / p); };
const nose = (x, r) => { const d = Math.abs(x) - (L - r); return d > 0 ? r * (1 - Math.sqrt(Math.max(0, 1 - (d / r) ** 2))) : 0; };
const mix2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
// половина поперечного сечения (z ≥ 0): 13 опорных точек от середины днища до середины крыши.
// Индекс точки = «u» (0..12): 0–2 днище, 2–4 порог, 4 самое широкое место, 6 плечо (пояс), 7 низ стекла,
// 8 верх стекла, 9 водосток, 9–12 крыша / лобовое / заднее. Над капотом и багажником верхние точки «сплющиваются» в капот.
function sectionCurve(x) {
  const w = planW(x), yb = carBottom(x) + nose(x, x > 0 ? 0.05 : 0.06), yt = carTop(x) - nose(x, x > 0 ? 0.03 : 0.04);
  const hg = Math.max(0, roofY(x) - carTop(x)), h = yt - yb, r = Math.min(0.11, 0.35 * h), g = sst(0, 0.2, hg), k = Math.min(1, w / 0.5), yr = yt + hg;
  const P = [[0, yb], [0.55 * w, yb], [w - 0.9 * r * k, yb + 0.12 * r], [w - 0.15 * r * k, yb + 0.75 * r], [w, yb + 0.55 * h], [w - 0.012 * k, yb + 0.86 * h], [w - 0.045 * k, yt],
    mix2([w - 0.1 * k, yt + 0.008], [w - 0.075 * k, yt + 0.02], g), mix2([0.78 * w, yt + 0.022], [0.775 * w, yr - 0.035], g), mix2([0.68 * w, yt + 0.03], [0.725 * w, yr + 0.005], g),
    mix2([0.52 * w, yt + 0.037], [0.58 * w, yr + 0.03], g), mix2([0.28 * w, yt + 0.042], [0.3 * w, yr + 0.048], g), mix2([0, yt + 0.045], [0, yr + 0.052], g)];
  const full = [...P, ...P.slice(1, 12).reverse().map(([z, y]) => [-z, y])];   // замкнутое сечение — гладко через середину
  return new THREE.CatmullRomCurve3(full.map(([z, y]) => V(z, y, 0)), true, 'centripetal');
}

// разметка кузова: двери, стёкла, уплотнители (x — вдоль машины, u — по сечению 0..12)
const DF = [-0.27, 0.86], DR = [-0.95, -0.29], UD = [2.55, 8.6], GX = 0.004, GU = 0.06;   // двери и щели
const XB = [...DF, ...DR, ...[...DF, ...DR].flatMap((v) => [v - GX, v + GX]), -0.215, 0.74, -0.9, -0.305, -0.235, 0.76, -0.92, -0.285, -0.3, -0.2, 0.06, 0.9, 0.03, 0.93, -1.63, -0.97, -1.66, -0.94];
const UB = [2, ...UD, ...UD.flatMap((v) => [v - GU, v + GU]), 6.6, 7.08, 7.92, 8.05, 9.15, 9.4];
const PANELS = ['body', 'FL', 'FR', 'RL', 'RR'];
const inR = (v, a, b) => v > a && v < b;
function classify(x, u, s) {   // → [панель (−1 — щель), материал 0 краска / 1 чёрный / 2 стекло]
  let panel = 0;
  for (const [k, [a, b]] of [['F', DF], ['R', DR]]) {
    if (inR(x, a, b) && inR(u, UD[0], UD[1])) panel = PANELS.indexOf(k + (s < 0 ? 'L' : 'R'));
    else if (inR(x, a - GX, b + GX) && inR(u, UD[0] - GU, UD[1] + GU)) return [-1, 0];
  }
  const sideWin = inR(u, 7.08, 7.92) && (inR(x, -0.215, 0.74) || inR(x, -0.9, -0.305));
  const sideSeal = inR(u, 6.6, 8.05) && (inR(x, -0.235, 0.76) || inR(x, -0.92, -0.285));
  const bPillar = inR(x, -0.3, -0.2) && inR(u, 6.6, 8.6);
  const ws = inR(x, 0.06, 0.9) && u > 9.4, wsS = inR(x, 0.03, 0.93) && u > 9.15;
  const rw = inR(x, -1.63, -0.97) && u > 9.4, rwS = inR(x, -1.66, -0.94) && u > 9.15;
  const mat = sideWin || ws || rw ? 2 : sideSeal || bPillar || wsS || rwS || u < 2 ? 1 : 0;
  return [panel, mat];
}

let BODY = null;
function buildBody() {
  if (BODY) return BODY;
  // станции вдоль x: плотнее к носу и корме + все границы разметки
  const NS = 220; let X = []; for (let k = 0; k <= NS; k++) X.push(L * Math.sin(Math.PI / 2 * (2 * k / NS - 1)));
  X.push(...XB); X.sort((a, b) => a - b); X = X.filter((v, i) => i === 0 || v - X[i - 1] > 1e-4);
  let U = []; for (let k = 0; k <= 48; k++) U.push(k / 4); U.push(...UB); U.sort((a, b) => a - b); U = U.filter((v, i) => i === 0 || v - U[i - 1] > 1e-4);
  const nx = X.length, nu = U.length, R = 2 * nu - 2;
  const ringU = (j) => (j < nu ? U[j] : U[2 * nu - 2 - j]);
  const pos = new Float32Array(nx * R * 3);
  for (let i = 0; i < nx; i++) {
    const c = sectionCurve(X[i]), p = V(0, 0, 0);
    for (let j = 0; j < nu; j++) {
      c.getPoint(U[j] / 24, p); const o = (i * R + j) * 3; pos[o] = X[i]; pos[o + 1] = p.y; pos[o + 2] = p.x;
      if (j > 0 && j < nu - 1) { const m = (i * R + 2 * nu - 2 - j) * 3; pos[m] = X[i]; pos[m + 1] = p.y; pos[m + 2] = -p.x; }
    }
  }
  // общие сглаженные нормали по всей сетке
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const idx = (flip) => { const I = []; for (let i = 0; i < nx - 1; i++) for (let j = 0; j < R; j++) { const j1 = (j + 1) % R, a = i * R + j, b = (i + 1) * R + j, c = (i + 1) * R + j1, d = i * R + j1; if (flip) I.push(a, d, b, b, d, c); else I.push(a, b, d, b, c, d); } return I; };
  g.setIndex(idx(false)); g.computeVertexNormals();
  let nrm = g.attributes.normal.array; const mid = (nx >> 1) * R + nu - 1;
  const flip = nrm[mid * 3 + 1] < 0; if (flip) { g.setIndex(idx(true)); g.computeVertexNormals(); nrm = g.attributes.normal.array; }
  // классы ячеек
  const nc = (nx - 1) * R, cPanel = new Int8Array(nc), cMat = new Int8Array(nc);
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < R; j++) {
    const j1 = (j + 1) % R; const [p, m] = classify((X[i] + X[i + 1]) / 2, (ringU(j) + ringU(j1)) / 2, j < nu - 1 ? 1 : -1);
    cPanel[i * R + j] = p; cMat[i * R + j] = m;
  }
  BODY = { X, U, nx, nu, R, pos, nrm, flip, cPanel, cMat, ringU }; return BODY;
}
// геометрия одной панели (кузов или дверь): наружная поверхность, внутренняя обшивка (смещение по нормали внутрь),
// торцы по краям (щели, проёмы стёкол) и стёкла (утоплены на 12 мм)
function panelGeo(pid, thick, origin) {
  const B = buildBody(), { nx, nu, R, pos, nrm, flip, cPanel, cMat, ringU } = B;
  const G = [0, 1, 2, 3, 4].map(() => ({ p: [], n: [] })), GL = { p: [], n: [] };
  const P = (k, off = 0) => [pos[k * 3] - nrm[k * 3] * off - origin.x, pos[k * 3 + 1] - nrm[k * 3 + 1] * off - origin.y, pos[k * 3 + 2] - nrm[k * 3 + 2] * off - origin.z];
  const N = (k, sg = 1) => [nrm[k * 3] * sg, nrm[k * 3 + 1] * sg, nrm[k * 3 + 2] * sg];
  const tri = (grp, A, Bv, C) => { for (const [p, n] of [A, Bv, C]) { grp.p.push(...p); grp.n.push(...n); } };
  const quad = (grp, a, b, c, d, rev) => { if (rev !== flip) { tri(grp, a, d, b); tri(grp, b, d, c); } else { tri(grp, a, b, d); tri(grp, b, c, d); } };
  const solid = (i, j) => { const c = i * R + j; return cPanel[c] === pid && cMat[c] !== 2; };
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < R; j++) {
    const c = i * R + j; if (cPanel[c] !== pid) continue;
    const j1 = (j + 1) % R, a = i * R + j, b = (i + 1) * R + j, cc = (i + 1) * R + j1, d = i * R + j1;
    if (cMat[c] === 2) { quad(GL, [P(a, 0.012), N(a)], [P(b, 0.012), N(b)], [P(cc, 0.012), N(cc)], [P(d, 0.012), N(d)], false); continue; }
    quad(G[cMat[c]], [P(a), N(a)], [P(b), N(b)], [P(cc), N(cc)], [P(d), N(d)], false);
    const inner = (ringU(j) + ringU(j1)) / 2 > 8.6 ? G[3] : G[2];
    quad(inner, [P(a, thick), N(a, -1)], [P(b, thick), N(b, -1)], [P(cc, thick), N(cc, -1)], [P(d, thick), N(d, -1)], true);
    // торцы там, где сосед — не эта панель (щель, проём стекла, другая панель)
    for (const [ni, nj, e0, e1] of [[i, (j - 1 + R) % R, a, b], [i, j1, d, cc], [i - 1, j, a, d], [i + 1, j, b, cc]]) {
      if (ni < 0 || ni >= nx - 1 || solid(ni, nj)) continue;
      const o0 = P(e0), o1 = P(e1), i0 = P(e0, thick), i1 = P(e1, thick);
      const n = V(o1[0] - o0[0], o1[1] - o0[1], o1[2] - o0[2]).cross(V(i0[0] - o0[0], i0[1] - o0[1], i0[2] - o0[2])).normalize().toArray();
      tri(G[4], [o0, n], [o1, n], [i1, n]); tri(G[4], [o0, n], [i1, n], [i0, n]);
    }
  }
  const geo = new THREE.BufferGeometry();
  let ps = [], ns = []; G.forEach((grp, k) => { geo.addGroup(ps.length / 3, grp.p.length / 3, k); ps = ps.concat(grp.p); ns = ns.concat(grp.n); });
  geo.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(ns, 3));
  const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(GL.p, 3)); gl.setAttribute('normal', new THREE.Float32BufferAttribute(GL.n, 3));
  return { geo, glass: GL.p.length ? gl : null };
}
// точка и нормаль кузова по (x, u, сторона)
function surf(x, u, s) {
  const { X, U, nu, R, pos, nrm } = buildBody();
  let i = 0; for (let k = 1; k < X.length; k++) if (Math.abs(X[k] - x) < Math.abs(X[i] - x)) i = k;
  let j = 0; for (let k = 1; k < U.length; k++) if (Math.abs(U[k] - u) < Math.abs(U[j] - u)) j = k;
  if (s < 0 && j > 0 && j < nu - 1) j = 2 * nu - 2 - j;
  const o = (i * R + j) * 3; return { p: V(pos[o], pos[o + 1], pos[o + 2]), n: V(nrm[o], nrm[o + 1], nrm[o + 2]) };
}
// проекция точки (y, z) на перед (front) или зад кузова вдоль оси x
function projectX(y, z, front) {
  const { X, nx, R, pos, nrm } = buildBody();
  const dist = (i) => {   // знаковое расстояние от (z, y) до контура сечения i (внутри — отрицательное)
    let inside = false, dm = 1e9, km = 0;
    for (let j = 0; j < R; j++) {
      const a = (i * R + j) * 3, b = (i * R + (j + 1) % R) * 3; const za = pos[a + 2], ya = pos[a + 1], zb = pos[b + 2], yb = pos[b + 1];
      if ((ya > y) !== (yb > y) && z < za + (zb - za) * (y - ya) / (yb - ya)) inside = !inside;
      const ex = zb - za, ey = yb - ya, t = Math.min(1, Math.max(0, ((z - za) * ex + (y - ya) * ey) / (ex * ex + ey * ey || 1)));
      const d = Math.hypot(za + ex * t - z, ya + ey * t - y); if (d < dm) { dm = d; km = i * R + j; }
    }
    return [inside ? -dm : dm, km];
  };
  let prev = null;
  for (let s = 0; s < nx; s++) {
    const i = front ? nx - 1 - s : s; if (Math.abs(X[i]) < 1.75) break;
    const [d, k] = dist(i);
    if (d < 0) {
      if (!prev) return null;
      const t = prev[0] / (prev[0] - d); const x = lerp(X[prev[1]], X[i], t);
      return { p: V(x, y, z), n: V(nrm[k * 3], nrm[k * 3 + 1], nrm[k * 3 + 2]) };
    }
    prev = [d, i];
  }
  return null;
}
// «наклейка» на перед/зад: форма-суперэллипс A×B (полуоси по z и y), центр (cy, cz), сдвиг над поверхностью off
function decal(front, cy, cz, A, B, { n = 5, shear = 0, side = 1, off = 0.003, rings = 8, segs = 56 } = {}) {
  const P = [], UV = [], NN = [];
  for (let r = 0; r <= rings; r++) for (let s = 0; s < segs; s++) {
    const th = s / segs * Math.PI * 2, ca = Math.cos(th), sa = Math.sin(th), q = r / rings;
    const a = A * Math.sign(ca) * Math.abs(ca) ** (2 / n) * q, b = (B * Math.sign(sa) * Math.abs(sa) ** (2 / n) + shear * Math.sign(ca) * Math.abs(ca) ** (2 / n)) * q;
    const z = cz + side * a, y = cy + b; const h = projectX(y, z, front) || { p: V(front ? 2.2 : -2.2, y, z), n: V(front ? 1 : -1, 0, 0) };
    P.push(...h.p.addScaledVector(h.n, off).toArray()); NN.push(h.n);
    UV.push(0.5 + (front ? -1 : 1) * (z - cz) / (2 * A), 0.5 + (y - cy) / (2 * B));
  }
  const I = []; for (let r = 0; r < rings; r++) for (let s = 0; s < segs; s++) { const s1 = (s + 1) % segs, a = r * segs + s, b = r * segs + s1, c = (r + 1) * segs + s1, d = (r + 1) * segs + s; I.push(a, b, c, a, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals();
  if (g.attributes.normal.getX(segs * 2) * (front ? 1 : -1) < 0) { for (let k = 0; k < I.length; k += 3) [I[k + 1], I[k + 2]] = [I[k + 2], I[k + 1]]; g.setIndex(I); g.computeVertexNormals(); }
  g.userData.center = projectX(cy, cz, front)?.p ?? V(front ? 2.2 : -2.2, cy, cz);
  return g;
}

const tube = (a, b, r, mat, seg = 8) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, r, seg, false), mat);
const RB = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
function mesh(parent, geo, mat, x = 0, y = 0, z = 0) { const m = geo.isMesh ? geo : new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }

let TEX = null;
function textures() {
  if (TEX) return TEX;
  const tread = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, w, h); g.fillStyle = '#0c0c0c';
    for (const y of [0.3, 0.5, 0.7]) g.fillRect(0, h * y - 3, w, 6);                                   // продольные канавки
    for (let x = 0; x < w; x += 16) { g.fillRect(x, h * 0.12, 4, h * 0.16); g.fillRect(x + 8, h * 0.72, 4, h * 0.16); g.save(); g.translate(x, h * 0.4); g.rotate(0.5); g.fillRect(0, -1, 9, 3); g.restore(); } });
  tread.wrapS = tread.wrapT = THREE.RepeatWrapping; tread.repeat.set(6, 1);
  const grille = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#141516'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a3c40'; g.lineWidth = 3; for (let y = 6; y < h; y += 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } });
  const plate = canvasTex(256, 56, (g, w, h) => { g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#222'; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = '#1a1a1a'; g.font = 'bold 38px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('А 777 МР', w * 0.46, h * 0.54); });
  const dials = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#060708'; g.fillRect(0, 0, w, h); for (const cx of [0.3, 0.7]) { g.strokeStyle = '#9ab0c8'; g.lineWidth = 3; g.beginPath(); g.arc(w * cx, h * 0.55, 40, Math.PI * 0.8, Math.PI * 2.2); g.stroke(); g.strokeStyle = '#e8402a'; g.beginPath(); g.moveTo(w * cx, h * 0.55); g.lineTo(w * cx - 24, h * 0.55 - 22); g.stroke(); } });
  TEX = { tread, grille, plate, dials }; return TEX;
}

export function makeRealCar({ color = '#8a1c1c', interior = '#2e2c2a', lights = true } = {}) {
  const T = textures();
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
  const black = new THREE.MeshStandardMaterial({ color: 0x0e0f10, roughness: 0.45 });
  const seal = new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.8, side: THREE.DoubleSide });
  const plastic = new THREE.MeshStandardMaterial({ color: 0x1c1d1f, roughness: 0.75 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd8dade, roughness: 0.12, metalness: 1 });
  const rimM = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.28, metalness: 0.9 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x141c22, roughness: 0.02, metalness: 0.15, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2.4 });
  const fabric = new THREE.MeshStandardMaterial({ color: interior, roughness: 0.92 });
  const trim = new THREE.MeshStandardMaterial({ color: new THREE.Color(interior).multiplyScalar(0.7), roughness: 0.8 });
  const headliner = new THREE.MeshStandardMaterial({ color: 0x8a8680, roughness: 1 });
  const carpet = new THREE.MeshStandardMaterial({ color: 0x1a1918, roughness: 1 });
  const headM = new THREE.MeshPhysicalMaterial({ color: 0xc8d2da, roughness: 0.05, metalness: 0.6, clearcoat: 1, emissive: 0xfff4e2, emissiveIntensity: 0 });
  const projM = new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.15, metalness: 1, emissive: 0xfff4e2, emissiveIntensity: 0 });
  const tailM = new THREE.MeshPhysicalMaterial({ color: 0x6a0a0a, roughness: 0.08, metalness: 0.1, clearcoat: 1, emissive: 0xff1a10, emissiveIntensity: 0 });
  const tireM = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, map: T.tread, bumpMap: T.tread, bumpScale: 3, roughness: 0.9, side: THREE.DoubleSide });
  const bodyMats = [paint, black, trim, headliner, seal];

  // ---------- кузов: одна гладкая поверхность ----------
  const body = panelGeo(0, 0.03, V(0, 0, 0));
  mesh(car, body.geo, bodyMats); mesh(car, body.glass, glass);
  for (const xc of [WB, -WB]) mesh(car, new THREE.BoxGeometry(0.8, 0.5, 1.24), black, xc, 0.5, 0);   // ниши колёс (чтобы не просвечивало)
  mesh(car, RB(1.85, 0.06, 1.44, 0.02), carpet, -0.05, 0.3, 0);                                         // пол салона
  // ---------- двери (те же ячейки кузова, на передних петлях) ----------
  const doors = {};
  for (const [side, sName] of [[-1, 'L'], [1, 'R']]) for (const [k, [x0, x1]] of [['F', DF], ['R', DR]]) {
    const name = k + sName, g = new THREE.Group();
    const hinge = V(x1, 0, side * (planW(x1) - 0.03)); g.position.copy(hinge); car.add(g);
    const d = panelGeo(PANELS.indexOf(name), 0.06, hinge);
    mesh(g, d.geo, bodyMats); if (d.glass) mesh(g, d.glass, glass);
    const add = (geo, mat) => { geo.translate(-hinge.x, -hinge.y, -hinge.z); return mesh(g, geo, mat); };
    add(RB(x1 - x0 - 0.24, 0.05, 0.07, 0.02).translate((x0 + x1) / 2, 0.68, side * (planW((x0 + x1) / 2) - 0.12)), trim);   // подлокотник
    const h = surf(x0 + 0.17, 5.35, side); add(RB(0.15, 0.026, 0.026, 0.012).translate(h.p.x + h.n.x * 0.012, h.p.y + h.n.y * 0.012, h.p.z + h.n.z * 0.012), chrome);   // ручка
    g.userData = { side, max: 1.15 }; doors[name] = g;
  }
  // зеркала: гладкий корпус на ножке
  for (const s of [-1, 1]) {
    const b = surf(0.79, 7.3, s), c = b.p.clone().add(V(-0.03, 0.065, s * 0.125));
    const hm = mesh(car, RB(0.1, 0.105, 0.19, 0.045), paint, c.x, c.y, c.z); hm.rotation.y = s * 0.12;      // корпус
    const mg = mesh(car, RB(0.01, 0.082, 0.165, 0.004), chrome, c.x - 0.048, c.y, c.z); mg.rotation.y = s * 0.12;   // зеркальный элемент
    mesh(car, RB(0.07, 0.035, 0.09, 0.015), black, b.p.x - 0.01, b.p.y + 0.03, b.p.z + s * 0.04);            // ножка
  }
  // ---------- перед и зад: фары, фонари, решётка, номера (наклейки по форме кузова) ----------
  const heads = [], tails = [];
  const gm = new THREE.MeshStandardMaterial({ map: T.grille, roughness: 0.55, metalness: 0.3 }), plM = new THREE.MeshStandardMaterial({ map: T.plate, roughness: 0.5 });
  mesh(car, decal(true, 0.505, 0, 0.42, 0.09, { n: 6, off: 0.002 }), chrome);
  mesh(car, decal(true, 0.505, 0, 0.4, 0.075, { n: 6, off: 0.004 }), gm);
  mesh(car, decal(true, 0.395, 0, 0.26, 0.0565, { n: 14, off: 0.006 }), plM);
  mesh(car, decal(false, 0.6, 0, 0.26, 0.0565, { n: 14, off: 0.004 }), plM);
  mesh(car, decal(false, 0.475, 0, 0.62, 0.028, { n: 6, off: 0.002 }), plastic);
  for (const s of [-1, 1]) {
    mesh(car, decal(true, 0.665, s * 0.57, 0.185, 0.062, { side: s, shear: 0.018, off: 0.002 }), black);
    const hg = decal(true, 0.665, s * 0.57, 0.17, 0.05, { side: s, shear: 0.016, off: 0.004 }); heads.push(mesh(car, hg, headM)); heads[heads.length - 1].userData.p = hg.userData.center;
    for (const dz of [0.035, 0.11]) mesh(car, decal(true, 0.668, s * (0.57 + dz - 0.07), 0.028, 0.028, { n: 2, off: 0.0055, rings: 4, segs: 24 }), projM);
    mesh(car, decal(false, 0.85, s * 0.6, 0.205, 0.058, { side: s, shear: 0.012, off: 0.002 }), black);
    tails.push(mesh(car, decal(false, 0.85, s * 0.6, 0.19, 0.046, { side: s, shear: 0.01, off: 0.004 }), tailM));
  }
  mesh(car, new THREE.CylinderGeometry(0.032, 0.032, 0.1, 16), new THREE.MeshStandardMaterial({ color: 0x55585c, roughness: 0.35, metalness: 1 }), -2.22, 0.31, -0.5).rotation.z = Math.PI / 2;   // выхлоп
  // ---------- салон ----------
  mesh(car, RB(0.34, 0.2, 1.58, 0.06), trim, 0.7, 0.79, 0);                            // торпедо
  mesh(car, RB(0.24, 0.05, 1.36, 0.025), trim, 0.72, 0.905, 0);
  mesh(car, RB(0.45, 0.03, 1.5, 0.015), trim, -1.22, 0.94, 0);                                   // полка за задним диваном                           // верх торпедо
  mesh(car, RB(0.1, 0.06, 0.34, 0.03), black, 0.63, 0.94, -0.37);                                // козырёк приборов
  { const m = mesh(car, new THREE.PlaneGeometry(0.3, 0.12), new THREE.MeshStandardMaterial({ map: T.dials, emissive: 0xffffff, emissiveMap: T.dials, emissiveIntensity: 0 }), 0.598, 0.895, -0.37); m.rotation.y = -Math.PI / 2; m.rotation.x = 0; car.userData.dialsMesh = m; }
  mesh(car, RB(0.62, 0.22, 0.22, 0.05), trim, 0.32, 0.42, 0);                                    // тоннель/консоль
  mesh(car, new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8), chrome, 0.42, 0.58, 0).rotation.z = 0.25;   // рычаг КПП
  const steering = new THREE.Group(); steering.position.set(0.5, 0.88, -0.37); steering.rotation.z = 0.45; car.add(steering);   // руль (наклонён к водителю)
  { const w = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.018, 10, 36), black); w.rotation.y = Math.PI / 2; steering.add(w);
    for (const a of [0, 2.1, -2.1]) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.15, 0.03), black); sp.position.set(0, Math.cos(a) * 0.08, Math.sin(a) * 0.08); sp.rotation.x = -a; steering.add(sp); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 16), black); hub.rotation.z = Math.PI / 2; steering.add(hub);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.3, 10), black); col.rotation.z = Math.PI / 2; col.position.set(0.15, 0, 0); steering.add(col); }
  const seat = (x, z, w) => { const g = new THREE.Group(); g.position.set(x, 0, z); car.add(g);
    mesh(g, RB(0.5, 0.13, w, 0.05), fabric, 0, 0.47, 0);                                         // подушка
    const back = mesh(g, RB(0.13, 0.62, w, 0.05), fabric, -0.27, 0.8, 0); back.rotation.z = 0.2;  // спинка
    if (w < 0.7) { mesh(g, RB(0.09, 0.17, 0.26, 0.04), fabric, -0.36, 1.2, 0).rotation.z = 0.15; mesh(g, RB(0.42, 0.12, w - 0.04, 0.03), plastic, 0.0, 0.36, 0); }   // подголовник, салазки
    return g; };
  seat(0.18, -0.37, 0.5); seat(0.18, 0.37, 0.5); seat(-0.62, 0, 1.42);
  for (const z of [-0.42, 0.42]) mesh(car, RB(0.09, 0.16, 0.26, 0.04), fabric, -0.98, 1.08, z).rotation.z = 0.2;   // задние подголовники
  // ---------- колёса ----------
  const wheels = [];
  const tireProfile = []; { const r0 = 0.215, r1 = WR, w = 0.215; const pts = [[r0, -w / 2 + 0.01], [r1 - 0.04, -w / 2], [r1 - 0.01, -w / 2 + 0.03], [r1, -w / 2 + 0.06], [r1, w / 2 - 0.06], [r1 - 0.01, w / 2 - 0.03], [r1 - 0.04, w / 2], [r0, w / 2 - 0.01], [r0 - 0.012, 0], [r0, -w / 2 + 0.01]]; for (const [r, y] of pts) tireProfile.push(new THREE.Vector2(r, y)); }
  const tireG = new THREE.LatheGeometry(tireProfile, 64); const barrelM = new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.5, metalness: 0.7, side: THREE.DoubleSide });
  for (const [x, z] of [[WB, -TRACK], [WB, TRACK], [-WB, -TRACK], [-WB, TRACK]]) {
    const steer = new THREE.Group(); steer.position.set(x, WR, z); car.add(steer);
    const w = new THREE.Group(); steer.add(w); const out = Math.sign(z);
    const tire = new THREE.Mesh(tireG, tireM); tire.rotation.x = Math.PI / 2; w.add(tire);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.2, 40, 1, true), barrelM); barrel.rotation.x = Math.PI / 2; w.add(barrel);   // обод (сквозь колесо не видно)
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.05, 40), rimM); disc.rotation.x = Math.PI / 2; disc.position.z = -out * 0.03; w.add(disc);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.02, 40), new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.6, metalness: 0.4 })); dish.rotation.x = Math.PI / 2; dish.position.z = out * 0.0; w.add(dish);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const sp = new THREE.Mesh(RB(0.05, 0.17, 0.03, 0.012), rimM); sp.position.set(Math.cos(a) * 0.105, Math.sin(a) * 0.105, out * 0.035); sp.rotation.z = a - Math.PI / 2; w.add(sp); }
    const rimLip = new THREE.Mesh(new THREE.TorusGeometry(0.212, 0.012, 8, 48), rimM); rimLip.position.z = out * 0.045; w.add(rimLip);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 20), chrome); cap.rotation.x = Math.PI / 2; cap.position.z = out * 0.05; w.add(cap);
    const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 32), new THREE.MeshStandardMaterial({ color: 0x6a6a6a, roughness: 0.4, metalness: 0.8 })); brake.rotation.x = Math.PI / 2; brake.position.z = -out * 0.05; steer.add(brake);
    const cal = new THREE.Mesh(RB(0.08, 0.12, 0.05, 0.02), new THREE.MeshStandardMaterial({ color: 0x9a1a14, roughness: 0.5 })); cal.position.set(-0.12 * Math.sign(x), 0.06, -out * 0.03); steer.add(cal);
    wheels.push({ steer, w, front: x > 0 });
  }
  // ---------- свет фар ----------
  const spots = [];
  if (lights) for (const h of heads) {
    const sp = new THREE.SpotLight(0xfff2e0, 0, 45, 0.48, 0.75, 1.6); sp.position.copy(h.userData.p).add(V(0.08, 0, 0)); sp.target.position.copy(h.userData.p).add(V(18, -1.4, h.userData.p.z * 0.6)); car.add(sp); car.add(sp.target); spots.push(sp);
  }
  const tailGlow = lights ? new THREE.PointLight(0xff2010, 0, 3.5, 2) : null; if (tailGlow) { tailGlow.position.set(-2.45, 0.8, 0); car.add(tailGlow); }

  car.traverse((o) => { if (o.isMesh) { o.castShadow = o.material !== glass; o.receiveShadow = true; } });
  car.userData = {
    doors, wheels, steering, heads, tails, dials: car.userData.dialsMesh,
    seats: { driver: V(0.2, 0.52, -0.37), passenger: V(0.2, 0.52, 0.37), rearL: V(-0.6, 0.52, -0.4), rearR: V(-0.6, 0.52, 0.4) },
    size: { length: 4.57, width: 2 * HW, height: ROOF + 0.06, wheelbase: 2 * WB },
  };
  car.setLights = (k = 1, tail = k, beam = 1) => { headM.emissiveIntensity = 5 * k; projM.emissiveIntensity = 6 * k; tailM.emissiveIntensity = 3.5 * tail; for (const s of spots) s.intensity = 70 * k * beam; if (tailGlow) tailGlow.intensity = 1.2 * tail; car.userData.dials.material.emissiveIntensity = 0.6 * k; };
  car.setDoor = (name, k) => { const d = doors[name]; d.rotation.y = d.userData.side * d.userData.max * k; };   // левые двери открываются в −z, правые в +z
  car.roll = (dist) => { for (const w of wheels) w.w.rotation.z = -dist / WR; };
  car.steer = (a) => { for (const w of wheels) if (w.front) w.steer.rotation.y = a; steering.rotation.x = -a * 6; };
  return car;
}
