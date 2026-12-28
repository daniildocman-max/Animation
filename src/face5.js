// МИМИКА для готовых 3D-моделей (Mixamo): брови, веки, моргание, взгляд, улыбка, открытый рот с зубами, речь по словам.
// В файлах моделей выражений лица нет — лицо двигается прямо по вершинам, модель и 192 движения остаются прежними.
//   const face = addFace(ch);                          // ch — makeActor(...) или castMember(...); один раз, до первого кадра
//   const EM = [[0, 'calm'], [1.2, 'fear'], [3, 'joy', { mix: 0.3, k: 0.8, look: [0.3, 0] }]];
//   face.play(t, EM, { talk: words });                 // каждый кадр: эмоция по времени + моргание + речь (words: [слово, начало, конец])
//   face.set({ smile: 0.6, blinkL: 1 });               // вручную; список каналов — CH, эмоции — EMOTIONS
// Правила и список моделей — docs/style5.md, «Мимика». Проверка — src/stories/face_test.js.
import * as THREE from 'three';
import { clamp, lerp, smooth } from './lib.js';

// Разметка лица. Единица — расстояние между глазами, 0 — точка между глазами. m: [линия губ y, угол рта x, угол рта y, верх губ, низ губ], b: брови y,
// rot: наклон головы модели (рад), cut: губы сплошные — разрезать по линии рта
export const FACE_MARKS = {
  Mixamo_Ch33: { m: [-1.195, 0.46, -1.22, -1.05, -1.43], b: 0.28 },
  Mixamo_Ch01: { m: [-1.09, 0.47, -1.105, -0.95, -1.35], b: 0.27, cut: true },
  Mixamo_Ch02: { m: [-1.09, 0.43, -1.11, -0.93, -1.3], b: 0.33 },
  Mixamo_Ch07: { m: [-0.99, 0.35, -0.995, -0.85, -1.15], b: 0.34, cut: true },
  Mixamo_Ch17: { m: [-1.06, 0.4, -1.11, -0.93, -1.22], b: 0.27 },
  Mixamo_Ch21: { m: [-1.135, 0.43, -1.15, -1.0, -1.32], b: 0.3 },
  Mixamo_Ch26: { m: [-1.115, 0.43, -1.115, -0.93, -1.32], b: 0.27 },
  Mixamo_Ch28: { m: [-1.07, 0.46, -1.09, -0.86, -1.34], b: 0.31 },
  Mixamo_Ch42: { m: [-1.28, 0.42, -1.31, -1.14, -1.42], b: 0.26 },
  Mixamo_Ch49: { m: [-1.02, 0.34, -1.05, -0.89, -1.15], b: 0.22 },
  Mixamo_Ch06: { m: [-1.11, 0.41, -1.12, -0.9, -1.3], b: 0.25 },
  Remy: { m: [-1.03, 0.45, -1.06, -0.88, -1.12], b: 0.3, wide: 0.35 },
};
export const canFace = (id) => !!FACE_MARKS[id];

// каналы: 0…1 (взгляд −1…1). blinkL/R — веко; wide — глаза распахнуты; squint — прищур снизу; mouth… — рот
export const CH = ['browUp', 'browIn', 'browDown', 'cheek', 'smile', 'frown', 'stretch', 'pucker', 'upper', 'lower', 'press', 'jaw', 'blinkL', 'blinkR', 'wide', 'squint', 'lookX', 'lookY'];
const LIN = CH.slice(0, 11);
export const EMOTIONS = {
  calm: {},
  smile: { smile: 0.6, cheek: 0.4, squint: 0.2 },
  joy: { smile: 1, cheek: 0.8, squint: 0.4, jaw: 0.3, upper: 0.35, browUp: 0.25 },
  angry: { browDown: 1, squint: 0.4, upper: 0.35, frown: 0.45, press: 0.3 },
  shout: { browDown: 1, squint: 0.35, jaw: 0.8, upper: 0.6, lower: 0.5, stretch: 0.3 },
  fear: { browUp: 0.7, browIn: 0.8, wide: 0.9, stretch: 0.7, jaw: 0.28, lower: 0.4 },
  surprise: { browUp: 1, wide: 1, jaw: 0.62, pucker: 0.25 },
  sad: { browIn: 1, frown: 0.9, blinkL: 0.22, blinkR: 0.22, lookY: -0.35 },
  pain: { browDown: 0.8, browIn: 0.4, blinkL: 0.75, blinkR: 0.75, squint: 0.8, cheek: 0.7, stretch: 0.8, upper: 0.7, lower: 0.4, jaw: 0.2 },
  think: { browDown: 0.35, squint: 0.35, press: 0.4, lookX: 0.6, lookY: 0.5 },
  tired: { blinkL: 0.42, blinkR: 0.42, browIn: 0.35, frown: 0.25 },
};

const sst = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const gs = (d, s) => Math.exp(-(d * d) / (2 * s * s));
const v3 = new THREE.Vector3();

function sphereFit(P, ids) { // центр и радиус шара по точкам (наименьшие квадраты)
  const A = Array.from({ length: 4 }, () => new Float64Array(5)); let mx = [0, 0, 0]; for (const i of ids) for (let c = 0; c < 3; c++) mx[c] += P[i * 3 + c] / ids.length;
  for (const i of ids) { const q = [0, 1, 2].map((c) => P[i * 3 + c] - mx[c]), r = [2 * q[0], 2 * q[1], 2 * q[2], 1], b = q[0] ** 2 + q[1] ** 2 + q[2] ** 2; for (let a = 0; a < 4; a++) { for (let c = 0; c < 4; c++) A[a][c] += r[a] * r[c]; A[a][4] += r[a] * b; } }
  for (let c = 0; c < 4; c++) { let p = c; for (let r = c + 1; r < 4; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; if (Math.abs(A[c][c]) < 1e-14) return null; for (let r = 0; r < 4; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 5; k++) A[r][k] -= f * A[c][k]; } }
  const x = [0, 1, 2, 3].map((c) => A[c][4] / A[c][c]), R = Math.sqrt(Math.max(0, x[3] + x[0] ** 2 + x[1] ** 2 + x[2] ** 2)); let e = 0; for (const i of ids) e = Math.max(e, Math.abs(Math.hypot(...[0, 1, 2].map((c) => P[i * 3 + c] - mx[c] - x[c])) - R));
  return { c: [0, 1, 2].map((c) => x[c] + mx[c]), R, err: e / R };
}
function depthMap(P, tris, x0, x1, y0, y1, st) { // самая передняя точка кожи (z) по сетке, вид спереди
  const nx = Math.round((x1 - x0) / st) + 1, ny = Math.round((y1 - y0) / st) + 1, Z = new Float32Array(nx * ny).fill(-1e9);
  for (const [a, b, c] of tris) { const ax = (P[a * 3] - x0) / st, ay = (P[a * 3 + 1] - y0) / st, bx = (P[b * 3] - x0) / st, by = (P[b * 3 + 1] - y0) / st, cx = (P[c * 3] - x0) / st, cy = (P[c * 3 + 1] - y0) / st;
    const i0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), i1 = Math.min(nx - 1, Math.floor(Math.max(ax, bx, cx))), j0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))), j1 = Math.min(ny - 1, Math.floor(Math.max(ay, by, cy))); if (i1 < i0 || j1 < j0) continue;
    const d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(d) < 1e-9) continue;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const u = ((i - ax) * (cy - ay) - (cx - ax) * (j - ay)) / d, w = ((bx - ax) * (j - ay) - (i - ax) * (by - ay)) / d; if (u < -1e-4 || w < -1e-4 || u + w > 1.0001) continue;
      const z = P[a * 3 + 2] + u * (P[b * 3 + 2] - P[a * 3 + 2]) + w * (P[c * 3 + 2] - P[a * 3 + 2]), k = j * nx + i; if (z > Z[k]) Z[k] = z; } }
  return { Z, nx, ny, at: (x, y) => { const i = Math.round((x - x0) / st), j = Math.round((y - y0) / st); return i < 0 || j < 0 || i >= nx || j >= ny ? -1e9 : Z[j * nx + i]; } };
}

// ---------------------------------------------------------------------------------------------------------------- разбор модели (один раз на модель)
const cache = new Map();
function analyse(id, meshes) {
  const K = FACE_MARKS[id], parts = [];
  for (const m of meshes) { const g = m.geometry, P = g.attributes.position, n = P.count, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight; const hi = m.skeleton.bones.findIndex((b) => /mixamorigHead(_\d+)?$/.test(b.name)); if (hi < 0) continue;
    const hb = new Set(m.skeleton.bones.map((b, i) => (/Head(Top_End)?(_\d+)?$|Eye(_\d+)?$/.test(b.name) ? i : -1))); const T = new THREE.Matrix4().multiplyMatrices(m.skeleton.boneInverses[hi], m.bindMatrix), F = new Float64Array(n * 3), hw = new Float32Array(n); let cnt = 0;
    for (let i = 0; i < n; i++) { v3.fromBufferAttribute(P, i).applyMatrix4(T); F[i * 3] = v3.x; F[i * 3 + 1] = v3.y; F[i * 3 + 2] = v3.z; let w = 0; for (let k = 0; k < 4; k++) if (hb.has(SI.getComponent(i, k))) w += SW.getComponent(i, k); hw[i] = w; if (w > 0.5) cnt++; }
    if (!cnt) continue; const No = new Float32Array(n * 3), nm = new THREE.Matrix3().getNormalMatrix(T); for (let i = 0; i < n; i++) { v3.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm).normalize(); No[i * 3] = v3.x; No[i * 3 + 1] = v3.y; No[i * 3 + 2] = v3.z; }
    parts.push({ name: m.name, T, F, No, hw, n, idx: g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i), map: null }); }
  // склейка одинаковых точек (швы развёртки) и связные куски
  for (const p of parts) { const cell = new Map(), W = p.W = new Int32Array(p.n), rp = []; let nw = 0; const C = 0.02; for (let i = 0; i < p.n; i++) { const x = p.F[i * 3], y = p.F[i * 3 + 1], z = p.F[i * 3 + 2], a = Math.floor(x / C), b = Math.floor(y / C), c = Math.floor(z / C); let w = -1, bd = 0.012;
      for (let u = a - 1; u <= a + 1; u++) for (let v = b - 1; v <= b + 1; v++) for (let q = c - 1; q <= c + 1; q++) for (const k of cell.get(u + ',' + v + ',' + q) || []) { const j = rp[k], d = Math.hypot(p.F[j * 3] - x, p.F[j * 3 + 1] - y, p.F[j * 3 + 2] - z); if (d < bd && p.No[j * 3] * p.No[i * 3] + p.No[j * 3 + 1] * p.No[i * 3 + 1] + p.No[j * 3 + 2] * p.No[i * 3 + 2] > -0.2) { bd = d; w = k; } }
      if (w < 0) { w = nw++; rp.push(i); const k = a + ',' + b + ',' + c; if (!cell.has(k)) cell.set(k, []); cell.get(k).push(w); } W[i] = w; } /* губы касаются, но смотрят навстречу — не склеивать */ p.nw = nw;
    const par = Int32Array.from({ length: nw }, (_, i) => i), fd = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }; for (let i = 0; i < p.idx.length; i += 3) { const a = fd(W[p.idx[i]]); par[fd(W[p.idx[i + 1]])] = a; par[fd(W[p.idx[i + 2]])] = a; }
    p.comp = Int32Array.from({ length: p.n }, (_, i) => fd(W[i])); p.comps = new Map(); for (let i = 0; i < p.n; i++) { const c = p.comp[i]; if (!p.comps.has(c)) p.comps.set(c, []); p.comps.get(c).push(i); } }
  // глазные яблоки: пара шаров слева и справа
  const balls = []; for (const p of parts) for (const [c, ids] of p.comps) { if (ids.length < 90 || ids.length > 500 || ids.some((i) => p.hw[i] < 0.6)) continue; const s = sphereFit(p.F, ids); if (s && s.err < 0.16) balls.push({ p, c, ids, ...s }); }
  let eyes = null, best = 1e9;
  const fits = balls.map((b) => ({ ...b, ctr: sphereFit(b.p.F, b.ids).c })); for (const a of fits) for (const b of fits) { if (a.p !== b.p || !(a.ctr[0] < b.ctr[0])) continue; const D = Math.hypot(...[0, 1, 2].map((k) => a.ctr[k] - b.ctr[k])); if (D < a.R * 2 || D > a.R * 6) continue; const s = Math.abs(a.R - b.R) / a.R + (a.err + b.err) + Math.abs(a.ctr[1] - b.ctr[1]) / D; if (s < best) { best = s; eyes = [a, b]; } }
  if (!eyes) throw new Error(`${id}: не нашёл глаз для мимики`);
  // система лица: x — от правого глаза к левому, y — вверх, z — вперёд; единица — расстояние между глазами
  const L = new THREE.Vector3(...eyes[1].ctr), R = new THREE.Vector3(...eyes[0].ctr), D = L.distanceTo(R), X = L.clone().sub(R).normalize(); let Y = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(...(K.rot || [0, 0, 0]))); const Zz = X.clone().cross(Y).normalize(); Y = Zz.clone().cross(X);
  const toHead = new THREE.Matrix4().makeBasis(X, Y, Zz).scale(new THREE.Vector3(D, D, D)).setPosition(L.clone().add(R).multiplyScalar(0.5)), toFace = toHead.clone().invert();
  for (const p of parts) { for (let i = 0; i < p.n; i++) { v3.set(p.F[i * 3], p.F[i * 3 + 1], p.F[i * 3 + 2]).applyMatrix4(toFace); p.F[i * 3] = v3.x; p.F[i * 3 + 1] = v3.y; p.F[i * 3 + 2] = v3.z; } p.toLocal = new THREE.Matrix4().multiplyMatrices(toFace, p.T).invert(); }
  // шар: радиус по передней половине (зрачок смотрит вперёд)
  const E = eyes.map((e) => { let ids = e.ids, s = sphereFit(e.p.F, ids); return { p: e.p, ids, comp: e.c0 ?? e.p.comp[ids[0]], c: s.c, R: s.R }; });
  // кожа: самый большой кусок возле глаз
  const S = E[0].p.name === 'Eyes' ? parts.find((p) => /body/i.test(p.name)) : E[0].p; let sc = null, sn = 0; for (const [c, ids] of S.comps) { let n = 0; for (const i of ids) if (Math.abs(S.F[i * 3]) < 1 && S.F[i * 3 + 1] > -1.8 && S.F[i * 3 + 1] < 0.6 && S.F[i * 3 + 2] > -0.3) n++; if (n > sn) { sn = n; sc = c; } }
  const [seam0, cx, cy0, lipT, lipB] = K.m;
  let tris = []; for (let i = 0; i < S.idx.length; i += 3) if (S.comp[S.idx[i]] === sc) tris.push([S.idx[i], S.idx[i + 1], S.idx[i + 2]]);
  const DM = depthMap(S.F, tris, -1.2, 1.2, -2.4, 1.2, 0.02);
  // линия губ: самая глубокая складка рядом с разметкой, по столбцам (у некоторых моделей рот наклонён)
  const FM = depthMap(S.F, tris, -0.6, 0.6, seam0 - 0.3, seam0 + 0.3, 0.01), NS = 24; let sy = []; for (let i = 0; i <= NS; i++) { const x = (i / NS * 2 - 1) * cx * 0.92, y0 = lerp(seam0, cy0, (x / cx) ** 2); let b = y0, bs = 1e9; for (let d = -0.07; d <= 0.0701; d += 0.01) { const z = FM.at(x, y0 + d); let u = -9, l = -9; for (let q = 0.01; q < 0.13; q += 0.01) { u = Math.max(u, FM.at(x, y0 + d + q)); l = Math.max(l, FM.at(x, y0 + d - q)); } const sc = 2 * z - u - l + Math.abs(d) * 0.15; if (sc < bs) { bs = sc; b = y0 + d; } } sy.push(b); }
  sy = sy.map((y, i) => { const q = sy.slice(Math.max(0, i - 2), i + 3).sort((a, b) => a - b); return q[q.length >> 1]; }); for (let k = 0; k < 3; k++) sy = sy.map((y, i) => (sy[Math.max(0, i - 1)] + 2 * y + sy[Math.min(NS, i + 1)]) / 4);
  const seam = (x) => { const u = clamp((x / (cx * 0.92) + 1) / 2 * NS, 0, NS - 1e-6), i = Math.floor(u); return lerp(sy[i], sy[i + 1], u - i); }, seamY = seam(0); let zSeam = 1e9; for (let y = seamY - 0.05; y <= seamY + 0.05; y += 0.02) for (const x of [-0.04, 0, 0.04]) { const z = DM.at(x, y); if (z > -1e8) zSeam = Math.min(zSeam, z); }
  // разрез губ у моделей со сплошным ртом: путь по рёбрам от угла до угла, нижние треугольники получают свои точки
  let nAdd = 0; const dup = [];
  if (K.cut) { const pos = new Float64Array(S.nw * 3), adj = new Map(); for (let i = 0; i < S.n; i++) for (let c = 0; c < 3; c++) pos[S.W[i] * 3 + c] = S.F[i * 3 + c];
    const add = (a, b) => { if (!adj.has(a)) adj.set(a, new Set()); adj.get(a).add(b); }; for (const t of tris) { const w = t.map((i) => S.W[i]); for (let k = 0; k < 3; k++) { add(w[k], w[(k + 1) % 3]); add(w[(k + 1) % 3], w[k]); } }
    const near = (x) => { const y = seam(x); let b = -1, bd = 1e9; for (const w of adj.keys()) { const d = Math.hypot(pos[w * 3] - x, pos[w * 3 + 1] - y) + (pos[w * 3 + 2] < DM.at(x, y) - 0.1 ? 9 : 0); if (d < bd) { bd = d; b = w; } } return b; };
    const s = near(-cx), e = near(cx), dist = new Map([[s, 0]]), prev = new Map(), done = new Set(); for (;;) { let u = -1, ud = 1e9; for (const [k, d] of dist) if (!done.has(k) && d < ud) { ud = d; u = k; } if (u < 0 || u === e) break; done.add(u);
      for (const w of adj.get(u)) { const a = u * 3, b = w * 3, len = Math.hypot(pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]), off = 4 * Math.max(0, Math.abs(pos[b + 1] - seam(pos[b])) - 0.05) + Math.max(0, pos[b + 2] - (DM.at(pos[b], seam(pos[b]) + 0.08) - 0.2)); const c = ud + len * (1 + 60 * off); if (c < (dist.get(w) ?? 1e9)) { dist.set(w, c); prev.set(w, u); } } }
    const path = [e]; while (path[0] !== s) path.unshift(prev.get(path[0])); 
    const inner = new Set(path.slice(1, -1)), onP = new Set(path), side = new Map(), q = []; // какая губа: ближайшая по сетке, путь не пересекать
    for (const w of adj.keys()) { const x = pos[w * 3], y = pos[w * 3 + 1] - seam(x); if (onP.has(w) || Math.abs(x) > cx * 1.3 || pos[w * 3 + 2] < DM.at(x, pos[w * 3 + 1]) - 0.04) continue; if (y > 0.07 && y < 0.2) { side.set(w, 0); q.push(w); } if (y < -0.07 && y > -0.2) { side.set(w, 1); q.push(w); } }
    for (let h = 0; h < q.length; h++) for (const w of adj.get(q[h])) if (!onP.has(w) && !side.has(w) && Math.abs(pos[w * 3]) < cx * 1.3) { side.set(w, side.get(q[h])); q.push(w); }
    const nv = new Map(), nW = new Map(); for (const t of tris) { const w = t.map((i) => S.W[i]); if (!w.some((k) => inner.has(k))) continue; const k = w.find((j) => side.has(j)); t.low = k !== undefined && side.get(k) === 1; }
    for (let i = 0; i < S.idx.length; i += 3) { const t = tris.find((q) => q.low && q[0] === S.idx[i] && q[1] === S.idx[i + 1] && q[2] === S.idx[i + 2]); if (!t) continue; for (let k = 0; k < 3; k++) { const v = S.idx[i + k], w = S.W[v]; if (!inner.has(w)) continue; if (!nv.has(v)) { nv.set(v, S.n + nAdd++); dup.push(v); if (!nW.has(w)) nW.set(w, S.nw++); } S.idx[i + k] = nv.get(v); } }
    const F = new Float64Array((S.n + nAdd) * 3); F.set(S.F); const W = new Int32Array(S.n + nAdd); W.set(S.W); const cm = new Int32Array(S.n + nAdd); cm.set(S.comp); const hw = new Float32Array(S.n + nAdd); hw.set(S.hw); dup.forEach((v, k) => { const i = S.n + k; F.set(S.F.subarray(v * 3, v * 3 + 3), i * 3); W[i] = nW.get(S.W[v]); cm[i] = sc; hw[i] = S.hw[v]; S.comps.get(sc).push(i); });
    Object.assign(S, { F, W, comp: cm, hw, n: S.n + nAdd, cutIdx: true, dup, seamW: { up: inner, low: new Set(nW.values()) }, rim: [...path, ...path.slice(1, -1).reverse().map((w) => nW.get(w) ?? w)], nUp: path.length }); tris = []; for (let i = 0; i < S.idx.length; i += 3) if (S.comp[S.idx[i]] === sc) tris.push([S.idx[i], S.idx[i + 1], S.idx[i + 2]]); }
  // точки кожи (склеенные)
  const wid = new Map(), B = []; for (const i of S.comps.get(sc)) { const w = S.W[i]; if (!wid.has(w)) { wid.set(w, B.length / 3); B.push(S.F[i * 3], S.F[i * 3 + 1], S.F[i * 3 + 2]); } } const nb = B.length / 3, base = Float64Array.from(B); const vmap = S.comps.get(sc).map((i) => [i, wid.get(S.W[i])]);
  const T = tris.map((t) => t.map((i) => wid.get(S.W[i]))), nbr = Array.from({ length: nb }, () => new Set()); for (const t of T) for (let k = 0; k < 3; k++) { nbr[t[k]].add(t[(k + 1) % 3]); nbr[t[(k + 1) % 3]].add(t[k]); }
  const rim = S.rim ? S.rim.map((w) => wid.get(w)) : null;
  // веки: видимая часть глаза спереди → кривые верхнего и нижнего века
  for (const e of E) { const st = 0.01, h = 0.36, M = depthMap(S.F, tris, e.c[0] - h, e.c[0] + h, e.c[1] - h, e.c[1] + h, st), cols = []; for (let i = 0; i < M.nx; i++) { const x = -h + i * st; let run = null, bestRun = null; for (let j = 0; j < M.ny; j++) { const y = -h + j * st, q = e.R ** 2 - x * x - y * y, vis = q > 0 && M.Z[j * M.nx + i] < e.c[2] + Math.sqrt(q) - 0.004; if (vis) { if (!run) run = [y, y]; run[1] = y; if (!bestRun || run[1] - run[0] > bestRun[1] - bestRun[0]) bestRun = run; } else run = null; } cols.push(bestRun && bestRun[1] - bestRun[0] > 0.015 ? [x, bestRun[0] - st / 2, bestRun[1] + st / 2] : null); }
    let a = cols.findIndex((c, i) => c && Math.abs(-h + i * st) < 0.03), b = a; if (a < 0) throw new Error(`${id}: глаз закрыт кожей`); while (a > 0 && cols[a - 1]) a--; while (b < cols.length - 1 && cols[b + 1]) b++; const V = cols.slice(a, b + 1); const sm = (k) => { let q = V.map((c) => c[k]); for (let it = 0; it < 3; it++) q = q.map((y, i) => (q[Math.max(0, i - 1)] + 2 * y + q[Math.min(q.length - 1, i + 1)]) / 4); return q; }; const lo = sm(1), up = sm(2);
    const xs = V.map((c) => c[0]), zAt = (x, y) => Math.sqrt(Math.max(0.0004, e.R ** 2 - x * x - y * y)); e.x0 = xs[0]; e.x1 = xs[xs.length - 1]; e.open = Math.max(...up.map((y, i) => y - lo[i]));
    e.lid = (x) => { const u = clamp((x - e.x0) / st, 0, xs.length - 1), i = Math.min(xs.length - 2, Math.floor(u)), f = u - i, q = clamp(x, e.x0, e.x1), yl = lerp(lo[i], lo[i + 1], f), yu = lerp(up[i], up[i + 1], f), o = Math.max(0, e.x0 - x, x - e.x1), mid = (yl + yu) / 2, k = 1 - sst(0, 0.05, o); return { yU: lerp(mid, yu, k), yL: lerp(mid, yl, k), tU: Math.atan2(lerp(mid, yu, k), zAt(q, yu)), tL: Math.atan2(lerp(mid, yl, k), zAt(q, yl)), o }; };
    // точки век: [номер, сторона (1 — верх, −1 — низ), сила, угол закрытия]
    e.lids = []; e.out = []; for (let i = 0; i < nb; i++) { const x = base[i * 3] - e.c[0], y = base[i * 3 + 1] - e.c[1], z = base[i * 3 + 2] - e.c[2]; if (Math.abs(x) > 0.42 || Math.abs(y) > 0.45 || z < -e.R * 0.6) continue; const q = lidOf(e, x, y, z); if (q) e.lids.push([i, ...q]); if (z > 0 && Math.hypot(x, y, z) > e.R * 1.005) e.out.push(i); } }
  // челюсть: вес 0 (череп) … 1 (нижняя губа, подбородок); внутри губ и рта — плавная заливка по сетке
  let chinY = -9; for (let y = seamY - 0.25; y > -2.3; y -= 0.02) if (DM.at(0, y) < zSeam - 0.12) { chinY = y; break; } if (chinY < -8) chinY = lipB - 0.4;
  const jaw = new Float64Array(nb), free = []; const deep = (i) => { const z = DM.at(base[i * 3], base[i * 3 + 1]); return z > -1e8 && base[i * 3 + 2] < z - 0.05; };
  const bag = new Set(); { const q = []; for (let i = 0; i < nb; i++) { const x = base[i * 3], y = base[i * 3 + 1]; if (Math.abs(x) < cx * 0.8 && Math.abs(y - seam(x)) < 0.09 && deep(i) && base[i * 3 + 2] > zSeam - 0.6) { bag.add(i); q.push(i); } } while (q.length) { const i = q.pop(); for (const j of nbr[i]) if (!bag.has(j) && deep(j) && Math.abs(base[j * 3]) < cx * 1.3 && base[j * 3 + 1] > seamY - 0.75 && base[j * 3 + 1] < seamY + 0.75) { bag.add(j); q.push(j); } } }
  for (let i = 0; i < nb; i++) { const sx = base[i * 3], x = Math.abs(sx), y = base[i * 3 + 1], z = base[i * 3 + 2], ys = seam(sx), w = 0.015 + 0.75 * Math.max(0, x - cx); let g = 1 - sst(ys - w, ys + w * 0.8, y); const u = sst(chinY - 0.05, chinY + 0.3, y); g *= lerp(sst(-0.35, 0.2, z), sst(-1.05, -0.35, z), u); g *= sst(chinY - 0.9, chinY - 0.25, y); jaw[i] = g;
    const dc = Math.hypot(x - cx, y - seam(base[i * 3] < 0 ? -cx : cx)); if (bag.has(i) || (z > zSeam - 0.3 && ((x < cx * 1.02 && Math.abs(y - seam(sx)) < 0.035) || dc < 0.07))) free.push(i); }
  if (S.seamW) for (const [k, val] of [['up', 0], ['low', 1]]) for (const w of S.seamW[k]) { const i = wid.get(w), x = Math.abs(base[i * 3]); jaw[i] = lerp(val, 0.5, sst(cx * 0.75, cx * 1.02, x)); }
  if (!S.seamW) { const side = new Int8Array(nb).fill(-1), q = []; for (let i = 0; i < nb; i++) { const x = base[i * 3], d = base[i * 3 + 1] - seam(x); if (Math.abs(x) > cx * 1.1 || deep(i) || base[i * 3 + 2] < zSeam - 0.3) continue; if (d > 0.08 && d < 0.2) { side[i] = 0; q.push(i); } if (d < -0.08 && d > -0.2) { side[i] = 1; q.push(i); } }
    for (let h = 0; h < q.length; h++) for (const j of nbr[q[h]]) if (side[j] < 0 && Math.abs(base[j * 3]) < cx * 1.1) { side[j] = side[q[h]]; q.push(j); } // какой губе принадлежит точка — по сетке, а не по высоте: верхняя губа нависает
    const fr = new Set(free); for (let i = 0; i < nb; i++) { const x = Math.abs(base[i * 3]); if (side[i] < 0 || bag.has(i) || x > cx * 0.86 || Math.abs(base[i * 3 + 1] - seam(base[i * 3])) > 0.08 || base[i * 3 + 2] < zSeam - 0.3) continue; jaw[i] = side[i]; fr.delete(i); } free.length = 0; free.push(...fr); }
  const FR = S.seamW ? free.filter((i) => { for (const k of ['up', 'low']) for (const w of S.seamW[k]) if (wid.get(w) === i) return false; return true; }) : free;
  for (const i of FR) jaw[i] = 0.5; for (let it = 0; it < 400; it++) for (const i of FR) { let s = 0; for (const j of nbr[i]) s += jaw[j]; jaw[i] = s / nbr[i].size; }
  for (const i of FR) if (!bag.has(i)) jaw[i] = lerp(sst(0.25, 0.75, jaw[i]), jaw[i], sst(cx * 0.65, cx, Math.abs(base[i * 3]))); // губы не тянутся друг за другом
  for (const i of bag) { const d = sst(0.04, 0.16, DM.at(base[i * 3], base[i * 3 + 1]) - base[i * 3 + 2]), q = sst(0.2, 0.8, jaw[i]); jaw[i] = lerp(jaw[i], q, d); if (!S.seamW) base[i * 3 + 1] += lerp(0.2, -0.16, q) * d; } // стенки рта раздвинуты: место для зубов
  // линейные каналы: смещения точек
  const lin = {}; for (const k of LIN) lin[k] = new Float32Array(nb * 3); const bY = K.b;
  const field = (x, y, z, low, inside) => { const s = Math.sign(x) || 1, a = Math.abs(x), o = {}; const front = sst(-0.75, -0.1, z), lidFade = lerp(sst(-0.3, 0.28, y), sst(0.02, 0.2, y), sst(0.12, 0.34, Math.abs(x))); // брови: от века до лба
    const bv = lidFade * (y < bY ? 1 : gs(y - bY, 0.3)) * front, bx = 1 - sst(0.85, 1.2, a), inn = gs(a - 0.2, 0.2), mid = gs(a - 0.48, 0.2), out = gs(a - 0.8, 0.22);
    o.browUp = [0, 0.13 * bv * bx, 0.01 * bv]; o.browIn = [-s * 0.025 * inn * bv, (0.16 * inn + 0.05 * mid - 0.045 * out) * bv, 0.015 * inn * bv]; o.browDown = [-s * 0.055 * (inn + 0.5 * mid) * bv * sst(0.02, 0.12, a), -(0.125 * inn + 0.085 * mid - 0.03 * out) * bv, 0.035 * inn * bv];
    const ch = gs(a - 0.58, 0.2) * gs(y + 0.5, 0.2) * front; o.cheek = [s * 0.015 * ch, 0.075 * ch, 0.06 * ch];
    // углы рта: сила убывает от угла; губы тянутся следом
    const ys = seam(x), my = y - ys, mouthY = gs(my, 0.24), c = gs(Math.hypot(a - cx, my * 0.9), 0.2) * front, along = clamp(a / cx, 0, 1), lipK = mouthY * (a < cx ? along ** 1.6 : gs(a - cx, 0.22)) * front;
    const fold = gs(a - cx - 0.14, 0.1) * gs(y - ys - 0.12, 0.16) * front; // щека у складки: выпуклее при улыбке
    o.smile = [s * (0.105 * lipK), 0.135 * lipK - 0.012 * (1 - along) * mouthY * front, -0.07 * lipK + 0.05 * fold]; o.frown = [s * 0.015 * lipK, -0.115 * lipK + 0.025 * (1 - along) * mouthY * front, -0.01 * lipK];
    o.stretch = [s * 0.1 * lipK, -0.03 * lipK, -0.05 * lipK]; const pk = mouthY * (a < cx * 1.05 ? 1 : gs(a - cx * 1.05, 0.12)) * front; o.pucker = [-x * 0.36 * pk, 0, (0.11 - 0.05 * along) * pk];
    const ax = 1 - sst(cx * 0.55, cx * 1.05, a), upK = y > ys ? gs(Math.max(0, y - lipT), 0.13) : 1, loK = y < ys ? gs(Math.max(0, lipB - y), 0.14) : 1; o.upper = [0, 0.085 * ax * upK * (1 - low) * front, 0.01 * ax * upK * (1 - low)]; o.lower = [0, -0.085 * ax * loK * low * front, 0.01 * ax * loK * low];
    const pr = ax * gs(my, 0.11) * front; o.press = [0, (low > 0.5 ? 0.012 : -0.012) * pr, -0.045 * pr]; return o; };
  const lowOf = (i) => sst(0.3, 0.7, jaw[i]);
  for (let i = 0; i < nb; i++) { const o = field(base[i * 3], base[i * 3 + 1], base[i * 3 + 2], lowOf(i)); for (const k of LIN) for (let c = 0; c < 3; c++) lin[k][i * 3 + c] = o[k][c]; }
  // двигающиеся точки и их треугольники (нормали пересчитываются только здесь)
  const act = new Uint8Array(nb); for (let i = 0; i < nb; i++) { let s = jaw[i] > 0.004 ? 1 : 0; for (const k of LIN) s += Math.abs(lin[k][i * 3]) + Math.abs(lin[k][i * 3 + 1]) + Math.abs(lin[k][i * 3 + 2]) > 0.0008 ? 1 : 0; act[i] = s ? 1 : 0; } for (const e of E) for (const l of e.lids) act[l[0]] = 1;
  const near = new Uint8Array(nb); for (const t of T) if (t.some((i) => act[i])) for (const i of t) near[i] = 1; const TA = Int32Array.from(T.filter((t) => t.some((i) => near[i])).flat());
  // соседние куски: ресницы вращаются с веком, борода, усы и ремешок едут за кожей, зубы модели — с челюстью
  const attach = []; const pts = []; for (let i = 0; i < nb; i++) if (!bag.has(i) && base[i * 3 + 2] > -0.9 && act[i]) pts.push(i);
  const knn = (x, y, z, k) => { const r = []; for (const i of pts) { const d = (base[i * 3] - x) ** 2 + (base[i * 3 + 1] - y) ** 2 + (base[i * 3 + 2] - z) ** 2; if (r.length < k || d < r[r.length - 1][0]) { r.push([d, i]); r.sort((a, b) => a[0] - b[0]); if (r.length > k) r.pop(); } } return r; };
  let teeth = false; for (const p of parts) for (const [c, ids] of p.comps) { if (p === S && c === sc || E.some((e) => e.p === p && e.comp === c)) continue; const F = p.F; let mn = [9, 9, 9], mx = [-9, -9, -9]; for (const i of ids) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], F[i * 3 + k]); mx[k] = Math.max(mx[k], F[i * 3 + k]); }
    if (mx[2] < -0.6 || mn[1] > 0.5 || mx[1] < -2.4) continue; const ctr = mn.map((q, k) => (q + mx[k]) / 2);
    const e = E.find((q) => Math.abs(ctr[0] - q.c[0]) < 0.4 && Math.abs(ctr[1] - q.c[1]) < 0.25 && mx[1] - mn[1] < 0.35 && mx[0] - mn[0] < 0.75 && ctr[2] > q.c[2]);
    if (e) { for (const i of ids) { const one = ids.length > 29 ? [i] : ids; let b = one[0], bd = 1e9; for (const j of one) { const d = Math.hypot(F[j * 3] - e.c[0], F[j * 3 + 1] - e.c[1], F[j * 3 + 2] - e.c[2]); if (d < bd) { bd = d; b = j; } } const lx = F[b * 3] - e.c[0], ly = F[b * 3 + 1] - e.c[1], up = ly > (e.lid(lx).yU + e.lid(lx).yL) / 2; attach.push({ p, i, eye: E.indexOf(e), side: up ? 1 : -1, x: lx }); } continue; }
    if (p === S && Math.abs(ctr[0]) < 0.45 && mx[1] < seamY + 0.6 && mn[1] > seamY - 0.7 && mx[2] < zSeam + 0.1 && mx[0] - mn[0] < 1.2 && mn[2] > -1.4 && id === 'Remy') { teeth = true; const w = ctr[1] < seamY - 0.08 ? 1 : 0; for (const i of ids) attach.push({ p, i, jaw: w }); continue; }
    if (mn[1] > -0.15) continue; for (const i of ids) { if (F[i * 3 + 1] > 0 || F[i * 3 + 2] < -0.8 || p.hw[i] < 0.3) continue; const r = knn(F[i * 3], F[i * 3 + 1], F[i * 3 + 2], 4); if (!r.length || r[0][0] > 0.5) continue; const w = r.map(([d]) => 1 / (d + 0.0004)), s = w.reduce((a, b) => a + b, 0); attach.push({ p, i, nn: r.map(([, j], k) => [j, w[k] / s]) }); } }
  return { id, K, parts, E, S, sc, base, nb, vmap, jaw, lin, TA, near, act, bag, attach, toHead, seam, seamY, cx, zSeam, DM, teeth, chinY, rim, nUp: S.nUp };
}
function lidOf(e, x, y, z) { const L = e.lid(x); if (L.o > 0.16) return null; const th = Math.atan2(y, z), rh = Math.hypot(y, z), mid = (L.tU + L.tL) / 2, out = 1 - sst(0.02, 0.16, L.o); if (rh < 0.05) return null; const up = th > mid, far = up ? Math.max((th - L.tU) * e.R, y - L.yU) : Math.max((L.tL - th) * e.R, L.yL - y), h = up ? 0.2 : 0.17; const f = (1 - sst(0.012, h, far)) * out; return f < 0.004 ? null : [up ? 1 : -1, f, x]; }

// ---------------------------------------------------------------------------------------------------------------- зубы и полость рта
const TOOTH = [0.5, 0.44, 0.335]; // цвет эмали: тёплая, не белоснежная (насыщенность и свет STYLE5 её ещё высветляют)
function mouthKit(A) { const { cx, seamY, zSeam } = A, G = []; const w = Math.min(0.4, cx * (A.rim ? 0.78 : 0.86)), zf = zSeam - 0.075, arc = (s) => { const p = s * 1.45; return [w * Math.sin(p) / Math.sin(1.45), zf - 0.4 * (1 - Math.cos(p))]; }; // дуга уходит вглубь, к щекам
  const mk = (pos, idx, col, j, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); G.push({ g, base: Float32Array.from(pos), j, mat }); };
  for (const low of [0, 1]) { const pos = [], idx = [], col = [], h = low ? 0.1 : 0.165, y0 = seamY + (low ? -0.05 : A.rim ? -0.02 : -0.035); // край зубов у линии губ
    const W = low ? [0.78, 0.84, 0.95, 1, 1.1, 1.1] : [1.22, 0.98, 1.04, 0.98, 1, 1.05], LEN = [1, 0.97, 0.98, 0.93, 0.87, 0.8], TONE = [1, 0.985, 0.94, 0.965, 0.95, 0.94], tot = W.reduce((q, c) => q + c, 0), st = [0], NX = 10, NY = 12; for (const q of W) st.push(st[st.length - 1] + q / tot);
    // зуб: скруглённые углы, сужение к десне, выпуклая середина; к щекам зубы короче и темнее
    for (let t = 0; t < W.length * 2; t++) { const sd = t % 2 ? 1 : -1, k = t >> 1, sc = sd * (st[k] + st[k + 1]) / 2, hw0 = (st[k + 1] - st[k]) / 2 * 0.995, len = h * LEN[k], o = pos.length / 3;
      for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const u = 2 * i / NX - 1, v = (j / NY) ** 1.5, q = Math.max(0, 1 - v / 0.2), hw = hw0 * (1 - 0.24 * (1 - Math.sqrt(1 - q * q))) * (1 - 0.05 * v * v), s = sc + u * hw, [x, z] = arc(s), e = Math.abs(u), y = len * (v + 0.03 * e * e * (1 - v)), edge = 0.02 * e ** 3 + 0.022 * q ** 3;
        pos.push(x * (low && A.rim ? 0.8 : 1), y0 + (low ? -1 : 1) * y - (low ? 0.06 * s * s : 0), z - edge - (low ? 0.045 : 0) + v * 0.01); const c = TONE[k] * lerp(1, 0.8, e ** 8) * lerp(1, 0.8, v * v) * lerp(1, 0.05, Math.min(1, Math.abs(x) / w) ** 3) * (low ? 0.86 : 1); col.push(TOOTH[0] * c, TOOTH[1] * c * lerp(1, 0.95, v), TOOTH[2] * c * lerp(1, 0.84, v)); }
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = o + j * (NX + 1) + i, r = q + NX + 1; low ? idx.push(q, r, q + 1, q + 1, r, r + 1) : idx.push(q, q + 1, r, q + 1, r + 1, r); } }
    mk(pos, idx, col, low, 'tooth');
    // десна
    const gp = [], gi = [], gc = [], N = 24; for (let j = 0; j <= 3; j++) for (let i = 0; i <= N; i++) { const [x, z] = arc(2 * i / N - 1), v = j / 3; const e = Math.abs(2 * i / N - 1), d = lerp(1, 0.2, e ** 2.2); gp.push(x, y0 + (low ? -1 : 1) * (h * lerp(0.84, 0.6, e * e) + v * 0.14), z + (low ? -0.04 : 0.004) + 0.006 - v * 0.05); gc.push(0.4 * d, 0.13 * d, 0.13 * d); } for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) { const q = j * (N + 1) + i, r = q + N + 1; low ? gi.push(q, r, q + 1, q + 1, r, r + 1) : gi.push(q, q + 1, r, q + 1, r + 1, r); } mk(gp, gi, gc, low, 'gum'); }
  { const pos = [], idx = [], col = [], N = 14, M = 10; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, v = j / M, rr = Math.sqrt(1 - Math.min(1, Math.abs(u)) ** 2.6), ww = w * 0.66 * lerp(0.75, 1, Math.min(1, v * 2.5)); pos.push(u * ww, seamY - 0.19 + 0.085 * rr - 0.008 * gs(u, 0.2) - 0.12 * v * v - 0.05 * (1 - v) ** 4, zf - 0.13 - v * 0.6 - 0.08 * (1 - rr)); col.push(0.5 * lerp(1, 0.4, v), 0.16 * lerp(1, 0.4, v), 0.17 * lerp(1, 0.4, v)); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const q = j * (N + 1) + i, r = q + N + 1; idx.push(q, q + 1, r, q + 1, r + 1, r); } mk(pos, idx, col, 1, 'gum'); }
  if (A.rim) { const pos = [], idx = [], N = A.rim.length, M = 10, off = []; for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) { const b = A.rim[i], x = A.base[b * 3], v = j / M, up = i > 0 && i < A.nUp - 1 ? 1 : i >= A.nUp ? -1 : 0, e = 1 - Math.min(1, Math.abs(x) / A.cx) ** 3; // оболочка рта начинается прямо от краёв разреза
      const o = [-x * ((up > 0 ? 0.12 : 0.35) * v + 0.3 * v ** 4), up > 0 ? e * (v < 0.75 ? 0.14 + 0.16 * Math.sin(Math.min(1, v * 2.5) * Math.PI / 2) : v < 1 ? 0.12 : 0) : up * e * 0.3 * Math.sin(Math.min(1, v * 1.25) * Math.PI) ** 1.6 * (v < 1 ? 1 : 0), -0.75 * (up > 0 ? v ** 1.6 : v)]; off.push(b, ...o, v); pos.push(x + o[0], A.base[b * 3 + 1] + o[1], A.base[b * 3 + 2] + o[2]); if (j < M) { const q = j * N + i, q1 = j * N + (i + 1) % N; idx.push(q, q + N, q1, q1, q + N, q1 + N); } }
    const c = pos.length / 3; pos.push(0, seamY - 0.05, zSeam - 0.8); off.push(-1, 0, 0, 0, 1); for (let i = 0; i < N; i++) idx.push(M * N + i, c, M * N + (i + 1) % N); mk(pos, idx, pos.map(() => 0), 0, 'bag'); G[G.length - 1].off = off; }
  return G; }

const darkMat = () => { const m = new THREE.MeshBasicMaterial({ color: 0x260a0a, side: THREE.DoubleSide }); m.userData.vivid = true; return m; };
const normals = (P, T, N) => { N.fill(0); for (let k = 0; k < T.length; k += 3) { const a = T[k] * 3, b = T[k + 1] * 3, c = T[k + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; } } for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N; };

// ---------------------------------------------------------------------------------------------------------------- лицо одного персонажа
export function addFace(ch, o = {}) {
  const model = ch.model5 || ch.model || ch.userData?.model5 || ch, id = model.userData.id; if (!canFace(id)) return null;
  const meshes = []; model.traverse((m) => { if (m.isSkinnedMesh) meshes.push(m); }); if (!cache.has(id)) cache.set(id, analyse(id, meshes)); const A = cache.get(id);
  const wasHat = (ch.skulls || []).some((k) => k.m.geometry === k.hat); if (wasHat) for (const k of ch.skulls) k.m.geometry = k.bare;
  // свои копии координат у этого персонажа
  const inst = new Map(); const own = (p) => { if (inst.has(p)) return inst.get(p); const m = meshes.find((q) => q.name === p.name || q.name.replace(/_\d+$/, '') === p.name.replace(/_\d+$/, '') && q.geometry.attributes.position.count === p.n - (p.dup?.length || 0)); const g0 = m.geometry, g = g0.clone(), n0 = g0.attributes.position.count;
    const ext = (at, float) => { const s = at.itemSize, arr = float ? new Float32Array(p.n * s) : new at.array.constructor(p.n * s); for (let i = 0; i < p.n; i++) { const q = i < n0 ? i : p.dup[i - n0]; for (let c = 0; c < s; c++) if (float) arr[i * s + c] = at.getComponent(q, c); else arr[i * s + c] = at.isInterleavedBufferAttribute ? at.data.array[q * at.data.stride + at.offset + c] : at.array[q * s + c]; } return new THREE.BufferAttribute(arr, s, float ? false : at.normalized); };
    for (const k of Object.keys(g0.attributes)) { const f = k === 'position' || k === 'normal'; if (f || p.n > n0) g.setAttribute(k, ext(g0.attributes[k], f)); } if (p.cutIdx) g.setIndex(p.idx.slice()); g.boundingSphere = g0.boundingSphere; m.geometry = g;
    const e = p.toLocal.elements, r = { m, g, P: g.attributes.position, N: g.attributes.normal, N0: g.attributes.normal.array.slice(), e, L: new THREE.Matrix3().setFromMatrix4(p.toLocal) }; const q = r.L.elements, s = Math.cbrt(Math.abs(r.L.determinant())); r.q = q.map((x) => x / s); inst.set(p, r); return r; };
  const put = (r, i, x, y, z) => { const e = r.e, a = r.P.array; a[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; a[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; a[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; };
  const SK = own(A.S); // полость рта темнее кожи
  if (A.bag.size) { let C = SK.g.attributes.color; const arr = new Float32Array(A.S.n * 3).fill(1); if (C) for (let i = 0; i < A.S.n; i++) for (let c = 0; c < 3; c++) arr[i * 3 + c] = C.getComponent(i, c); for (const [i, b] of A.vmap) if (A.bag.has(b)) { const d = sst(0.02, 0.22, A.DM.at(A.base[b * 3], A.base[b * 3 + 1]) - A.base[b * 3 + 2]); arr[i * 3] *= lerp(1, 0.14, d); arr[i * 3 + 1] *= lerp(1, 0.05, d); arr[i * 3 + 2] *= lerp(1, 0.05, d); } SK.g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); for (const mt of [].concat(SK.m.material)) { mt.vertexColors = true; mt.needsUpdate = true; }
    const dk = new Uint8Array(A.S.n); for (const [i, b] of A.vmap) if (A.bag.has(b) && A.DM.at(A.base[b * 3], A.base[b * 3 + 1]) - A.base[b * 3 + 2] > 0.1) dk[i] = 1; // глубокие стенки рта — отдельная тёмная оболочка без бликов
    const wv = new Int32Array(A.S.n).fill(-1); for (const [i, b] of A.vmap) wv[i] = b; const web = (i) => { if (A.rim) return false; const t = [wv[ix[i]], wv[ix[i + 1]], wv[ix[i + 2]]]; if (t[0] < 0) return false; const j = t.map((b) => A.jaw[b]), x = t.map((b) => Math.abs(A.base[b * 3])); return Math.max(...j) - Math.min(...j) > 0.35 && Math.max(...x) < A.cx * 0.75 && t.every((b) => Math.abs(A.base[b * 3 + 1] - A.seam(A.base[b * 3])) < 0.3 && A.base[b * 3 + 2] > A.zSeam - 0.6); }; // перемычки между губами внутри рта
    const ix = SK.g.index.array, keep = [], dark = [], cut = SK.g.groups.length || A.rim ? null : 1; for (let i = 0; i < ix.length; i += 3) (cut && ((dk[ix[i]] && dk[ix[i + 1]] && dk[ix[i + 2]]) || web(i)) ? dark : keep).push(ix[i], ix[i + 1], ix[i + 2]);
    if (dark.length) { SK.g.setIndex(keep); const g2 = new THREE.BufferGeometry(); for (const k of Object.keys(SK.g.attributes)) if (k !== 'color') g2.setAttribute(k, SK.g.attributes[k]); g2.setIndex(dark); g2.boundingSphere = SK.g.boundingSphere; const m2 = new THREE.SkinnedMesh(g2, darkMat()); m2.name = 'mouthDark5'; m2.position.copy(SK.m.position); m2.quaternion.copy(SK.m.quaternion); m2.scale.copy(SK.m.scale); m2.bindMode = SK.m.bindMode; m2.bind(SK.m.skeleton, SK.m.bindMatrix); m2.frustumCulled = false; SK.m.parent.add(m2); } }
  if (A.teeth) { let C = SK.g.attributes.color; const n = A.S.n, arr = new Float32Array(n * 3).fill(1); if (C) for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) arr[i * 3 + c] = C.getComponent(i, c); // свои зубы модели: тёплый тон, к щекам темнее
    for (const t of A.attach) if (t.p === A.S && t.jaw !== undefined) { const i = t.i, d = lerp(1, 0.12, sst(0.12, 0.36, Math.abs(A.S.F[i * 3]))); arr[i * 3] *= 0.8 * d; arr[i * 3 + 1] *= 0.7 * d; arr[i * 3 + 2] *= 0.62 * d; } SK.g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); for (const mt of [].concat(SK.m.material)) { mt.vertexColors = true; mt.needsUpdate = true; } }
  const bone = SK.m.skeleton.bones.find((b) => /mixamorigHead(_\d+)?$/.test(b.name)); const kit = A.teeth ? [] : mouthKit(A).map((q) => { const g = q.g, mat = q.mat === 'bag' ? darkMat() : q.mat === 'tooth' ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide, envMapIntensity: 0.35 }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, side: THREE.DoubleSide, envMapIntensity: 0.4 }); mat.userData.vivid = true; const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.matrix.copy(A.toHead); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.name = 'mouth5'; bone.add(m); return { ...q, m }; });
  const N0 = normals(A.base, A.TA, new Float64Array(A.nb * 3)), N1 = new Float64Array(A.nb * 3), Q = Float64Array.from(A.base); const w = Object.fromEntries(CH.map((k) => [k, 0])); let last = '';
  const HY = -0.32, HZ = -1.05; // сустав челюсти
  const face = { w, A, reset() { for (const k of CH) w[k] = 0; return face; },
    set(v, k = 1) { face.reset(); for (const q in v) w[q] = v[q] * k; return face.apply(); },
    apply() { const key = CH.map((k) => w[k].toFixed(3)).join(); if (key === last) return face; last = key; const { base, jaw, lin, nb } = A, on = LIN.filter((k) => Math.abs(w[k]) > 0.0005), ja = clamp(w.jaw, 0, 1.2) * 0.4;
      for (let i = 0; i < nb; i++) { if (!A.near[i]) continue; let x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2]; for (const k of on) { const d = lin[k], s = w[k]; x += d[i * 3] * s; y += d[i * 3 + 1] * s; z += d[i * 3 + 2] * s; } if (ja && jaw[i] > 0.002) { const a = ja * jaw[i], c = Math.cos(a), s = Math.sin(a), dy = y - HY, dz = z - HZ; y = HY + dy * c - dz * s; z = HZ + dz * c + dy * s; } Q[i * 3] = x; Q[i * 3 + 1] = y; Q[i * 3 + 2] = z; }
      // веки: поворот вокруг центра глаза — веко скользит по глазному яблоку
      const lidA = (e, j, side, x) => { const L = e.lid(x), b = clamp(w[j ? 'blinkL' : 'blinkR'] + Math.max(0, -w.lookY) * 0.3 * (1 - w.blinkL), 0, 1), cl = lerp(L.tL, L.tU, 0.2); return side > 0 ? (cl - L.tU) * b * 1.0 + (1 - b) * w.wide * (A.K.wide ?? 1) * 0.05 / e.R * (L.o > 0 ? 0 : 1) * sst(0, 0.12, Math.min(x - e.x0, e.x1 - x)) - (1 - b) * w.squint * 0.12 * (L.tU - L.tL) + (1 - b) * Math.max(0, w.lookY) * 0.15 : (cl - L.tL) * Math.max(b, (1 - b) * w.squint * 0.95) - (1 - b) * w.wide * 0.015 / e.R; };
      A.E.forEach((e, j) => { const b = w[j ? 'blinkL' : 'blinkR']; for (const [i, side, f, x] of e.lids) { const a = lidA(e, j, side, x) * f, c = Math.cos(a), s = Math.sin(a), y = Q[i * 3 + 1] - e.c[1], z = Q[i * 3 + 2] - e.c[2], r = 1 + 0.05 * b * f; Q[i * 3 + 1] = e.c[1] + (y * c + z * s) * r; Q[i * 3 + 2] = e.c[2] + (z * c - y * s) * r; }
        for (const i of e.out) { const x = Q[i * 3] - e.c[0], y = Q[i * 3 + 1] - e.c[1], z = Q[i * 3 + 2] - e.c[2], d = Math.hypot(x, y, z), m = e.R * 1.04; if (d < m && Q[i * 3 + 1] !== base[i * 3 + 1]) { const k = Math.min(m / d, Math.max(1, Math.hypot(base[i * 3] - e.c[0], base[i * 3 + 1] - e.c[1], base[i * 3 + 2] - e.c[2]) / d)); Q[i * 3] = e.c[0] + x * k; Q[i * 3 + 1] = e.c[1] + y * k; Q[i * 3 + 2] = e.c[2] + z * k; } } }); // кожа не проваливается в глаз
      normals(Q, A.TA, N1); const q = SK.q, nA = SK.N.array; for (const [i, b] of A.vmap) { if (!A.near[b]) continue; put(SK, i, Q[b * 3], Q[b * 3 + 1], Q[b * 3 + 2]); const dx = N1[b * 3] - N0[b * 3], dy = N1[b * 3 + 1] - N0[b * 3 + 1], dz = N1[b * 3 + 2] - N0[b * 3 + 2]; let x = SK.N0[i * 3] + q[0] * dx + q[3] * dy + q[6] * dz, y = SK.N0[i * 3 + 1] + q[1] * dx + q[4] * dy + q[7] * dz, z = SK.N0[i * 3 + 2] + q[2] * dx + q[5] * dy + q[8] * dz; const l = Math.hypot(x, y, z) || 1; nA[i * 3] = x / l; nA[i * 3 + 1] = y / l; nA[i * 3 + 2] = z / l; }
      // глазные яблоки: настоящий поворот
      const ay = w.lookX * 0.42, ax = -w.lookY * 0.32, cy = Math.cos(ay), sy = Math.sin(ay), cxx = Math.cos(ax), sx = Math.sin(ax); for (const e of A.E) { const r = own(e.p), F = e.p.F; for (const i of e.ids) { let x = F[i * 3] - e.c[0], y = F[i * 3 + 1] - e.c[1], z = F[i * 3 + 2] - e.c[2]; const y1 = y * cxx - z * sx, z1 = z * cxx + y * sx, x1 = x * cy + z1 * sy, z2 = z1 * cy - x * sy; put(r, i, e.c[0] + x1, e.c[1] + y1, e.c[2] + z2); } }
      const jr = (y, z, k) => { const a = ja * k, c = Math.cos(a), s = Math.sin(a), dy = y - HY, dz = z - HZ; return [HY + dy * c - dz * s, HZ + dz * c + dy * s]; };
      for (const t of A.attach) { const r = own(t.p), F = t.p.F, i = t.i; let x = F[i * 3], y = F[i * 3 + 1], z = F[i * 3 + 2]; if (t.nn) for (const [j, k] of t.nn) { x += (Q[j * 3] - base[j * 3]) * k; y += (Q[j * 3 + 1] - base[j * 3 + 1]) * k; z += (Q[j * 3 + 2] - base[j * 3 + 2]) * k; } else if (t.eye !== undefined) { const e = A.E[t.eye], a = lidA(e, t.eye, t.side, t.x), c = Math.cos(a), s = Math.sin(a), b = 1 + 0.05 * w[t.eye ? 'blinkL' : 'blinkR'], dy = y - e.c[1], dz = z - e.c[2]; y = e.c[1] + (dy * c + dz * s) * b; z = e.c[2] + (dz * c - dy * s) * b; } else [y, z] = jr(y, z, t.jaw); put(r, i, x, y, z); }
      for (const k of kit) { const a = k.g.attributes.position.array, b = k.base; for (let i = 0; i < b.length; i += 3) { if (k.off) { const n = i / 3 * 5, q = k.off[n]; if (q >= 0) { a[i] = Q[q * 3] + k.off[n + 1]; a[i + 1] = Q[q * 3 + 1] + k.off[n + 2]; a[i + 2] = Q[q * 3 + 2] + k.off[n + 3]; } continue; } const j = k.j.length ? k.j[i / 3] : k.j, [y, z] = jr(b[i + 1], b[i + 2], j); a[i] = b[i]; a[i + 1] = y; a[i + 2] = z; } k.g.attributes.position.needsUpdate = true; k.g.computeVertexNormals(); k.m.visible = k.mat === 'bag' || w.jaw > 0.02 || w.upper > 0.05 || w.lower > 0.05; }
      for (const r of inst.values()) { r.P.needsUpdate = true; r.N.needsUpdate = true; } return face; },
    // эмоции по времени + моргание + речь
    play(t, track, p = {}) { const em = (e) => (typeof e === 'string' ? EMOTIONS[e] || (() => { throw new Error('нет эмоции ' + e); })() : e); let i = 0; while (i < track.length - 1 && track[i + 1][0] <= t) i++; const at = (n) => { const [, e, q = {}] = track[n], v = {}, s = em(e); for (const k of CH) v[k] = (s[k] || 0) * (k.startsWith('look') ? 1 : q.k ?? 1); if (q.look) { v.lookX = q.look[0]; v.lookY = q.look[1]; } return v; };
      let v = at(i); if (i > 0) { const m = track[i][2]?.mix ?? 0.22, u = smooth(clamp((t - track[i][0]) / m, 0, 1)); if (u < 1) { const a = at(i - 1); for (const k of CH) v[k] = lerp(a[k], v[k], u); } }
      // лицо живое: лёгкие движения бровей и взгляда
      const sd = (p.seed ?? 1) * 7.31, n = (f, q) => Math.sin(t * f + sd * q) * 0.6 + Math.sin(t * f * 1.7 + sd * q * 2.3) * 0.4; v.browUp += 0.05 * n(1.1, 1); v.smile += 0.03 * n(0.8, 2); const sac = (q) => { const c = Math.floor(t / 0.9 + sd), r = (z) => { const s = Math.sin((z + sd) * 127.1 * q) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; }; return lerp(r(c - 1), r(c), clamp((t / 0.9 + sd - c) / 0.07, 0, 1)); }; v.lookX += 0.09 * sac(1); v.lookY += 0.05 * sac(1.7);
      if (p.talk) { const m = viseme(t, p.talk); for (const k in m) v[k] = k === 'jaw' ? Math.max(v[k] * 0.5, 0) + m[k] : lerp(v[k], Math.max(v[k], m[k]), 1); }
      if (p.blink !== false) { const T = 2.9, c = Math.floor((t + sd) / T), s = Math.sin((c + sd) * 91.7) * 43758.5453, b0 = c * T + 0.3 + (s - Math.floor(s)) * (T - 0.8), d = t + sd - b0, b = d < 0 || d > 0.26 ? 0 : d < 0.08 ? smooth(d / 0.08) : d < 0.12 ? 1 : 1 - smooth((d - 0.12) / 0.14); const k = 1 - 0.6 * clamp(v.wide, 0, 1); v.blinkL = Math.max(v.blinkL, b * (k > 0.5 ? 1 : 0)); v.blinkR = Math.max(v.blinkR, b * (k > 0.5 ? 1 : 0)); }
      if (p.add) for (const k in p.add) v[k] += p.add[k]; for (const k of CH) w[k] = k.startsWith('look') ? clamp(v[k], -1, 1) : clamp(v[k], 0, 1.2); return face.apply(); } };
  // под шляпой у тела вторая геометрия без макушки (capSkull) — собрать её заново на общих координатах
  for (const k of ch.skulls || []) if (k.m === SK.m) { const B = k.bare.index, I = k.hat.index, dead = new Set(); for (let i = 0; i < B.count; i += 3) if (I.getX(i) === I.getX(i + 1) && B.getX(i) !== B.getX(i + 1)) dead.add(B.getX(i) + ',' + B.getX(i + 1) + ',' + B.getX(i + 2));
    const worn = k.on ?? wasHat, a = SK.g.index.array, ix = []; for (let i = 0; i < a.length; i += 3) if (!dead.has(a[i] + ',' + a[i + 1] + ',' + a[i + 2])) ix.push(a[i], a[i + 1], a[i + 2]); const h = new THREE.BufferGeometry(); for (const n of Object.keys(SK.g.attributes)) h.setAttribute(n, SK.g.attributes[n]); h.setIndex(ix); h.boundingSphere = SK.g.boundingSphere; k.bare = SK.g; k.hat = h; if (worn) SK.m.geometry = h; }
  return face.apply();
}
// форма рта по буквам: words — [слово, начало, конец]
const VIS = { а: { jaw: 0.5 }, я: { jaw: 0.45, stretch: 0.15 }, о: { jaw: 0.34, pucker: 0.6 }, ё: { jaw: 0.32, pucker: 0.6 }, у: { jaw: 0.14, pucker: 0.95 }, ю: { jaw: 0.14, pucker: 0.9 }, э: { jaw: 0.34, stretch: 0.3 }, е: { jaw: 0.28, stretch: 0.3 }, и: { jaw: 0.15, stretch: 0.5 }, ы: { jaw: 0.18, stretch: 0.35 }, м: { press: 0.6 }, б: { press: 0.6 }, п: { press: 0.6 }, ф: { jaw: 0.06, upper: 0.2 }, в: { jaw: 0.06, upper: 0.2 } };
function viseme(t, words) { const o = { jaw: 0, pucker: 0, stretch: 0, press: 0, upper: 0 }; for (const [w, a, b] of words) { if (t < a - 0.08 || t > b + 0.1) continue; const L = [...String(w).toLowerCase()].filter((c) => /[а-яё]/.test(c)), W = L.map((c) => (/[аяоёуюэеиы]/.test(c) ? 1.8 : /[ьъ]/.test(c) ? 0 : 1)), S = W.reduce((p, q) => p + q, 0) || 1; let x = a; L.forEach((c, i) => { const d = (b - a) * W[i] / S, m = x + d / 2, k = gs(t - m, Math.max(0.035, d * 0.55)), v = VIS[c] || { jaw: 0.09 }; for (const q in v) o[q] = Math.max(o[q], v[q] * k); x += d; }); } return o; }
