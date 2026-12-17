// Маска на лицо для реалистичных персонажей стиля 3 (Mixamo-скелет): белая пластина по форме лица с нарисованным лицом.
//   import { putFaceMask } from '../face_mask.js';
//   const hero = await castMember('hero');
//   await putFaceMask(hero);                                   // лицо по умолчанию: src/assets/faces/meme_face.png
//   await putFaceMask(hero, { image: 'assets/faces/my.png' }); // своя картинка (квадрат, белый фон, рисунок по центру)
// Маска на всё лицо: прилегает к коже вплотную (без зазора), а освещена ровно — анфас лицо плоское; flat: true — плоская пластина; крепится к кости головы и двигается с ней во всех анимациях.
// Ставить ПОСЛЕ castMember и до первого кадра. Настройки (доли размера лица; по умолчанию подобраны под всех Mixamo-персонажей):
//   width (ширина маски, 1 = ширина головы; 0.92), top / bottom (верх/низ маски, доли от подбородка до макушки; 0.82 / 0),
//   lift (отступ над кожей, м), color (цвет маски, '#d8d6de'), edgeShade (затемнение кромки, 0.35), eyes (уровень глаз, 0.5),
//   underHair (срез маски под чёлкой, true), art { x, y, s } — доп. сдвиг и масштаб рисунка на маске.
import * as THREE from 'three';

// КОНТУР МАСКИ — по форме лица (как на референсе docs/models_preview/face_mask.jpg): широкий лоб и скулы, сужение к подбородку,
// закруглённый подбородок. X, Y — доли полуширины/полувысоты маски (Y = +1 — верх). halfW(Y) — полуширина на высоте Y.
const P_TOP = 3.2, P_BOT = 2.8, TAPER = 0.25;
export function maskHalfW(Y) { const p = Y > 0 ? P_TOP : P_BOT, sx = 1 - TAPER * Math.max(0, -Y) ** 2; return sx * Math.max(0, 1 - Math.abs(Y) ** p) ** (1 / p); }
// «расстояние» от центра в долях контура: < 1 — внутри маски, 1 — край (подбор масштаба, при котором точка ложится на контур)
export function maskDist(X, Y) { if (X === 0 && Y === 0) return 0; let lo = 0.01, hi = 8;
  for (let i = 0; i < 24; i++) { const s = (lo + hi) / 2, y = Y / s; const inside = Math.abs(y) <= 1 && Math.abs(X / s) <= maskHalfW(y); if (inside) hi = s; else lo = s; } return (lo + hi) / 2; }

const EYE_ROW = 0.405, BROW_ROW = 0.27; // глаза на meme_face.png (доля высоты картинки сверху)
const texCache = new Map();
const loadImg = (url) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('нет картинки ' + url)); im.src = url; });

async function maskTexture(url, color, art, aspect, hairCut = null, edgeShade = 0.35) {
  const key = url + '|' + edgeShade + '|' + color + '|' + JSON.stringify(art) + '|' + aspect.toFixed(3) + '|' + (hairCut ? hairCut.join('') : '');
  if (texCache.has(key)) return texCache.get(key);
  const img = await loadImg(url);
  const S = 1024, cv = document.createElement('canvas'); cv.width = S; cv.height = S; const cx = cv.getContext('2d');
  // овал маски (вне овала — прозрачно, отсекается alphaTest: край чёткий, без полупрозрачности)
  cx.save(); cx.beginPath(); const R = S / 2 - 6, N = 200; // контур по форме лица (maskHalfW)
  for (let i = 0; i <= N; i++) { const Y = 1 - 2 * i / N; cx.lineTo(S / 2 + maskHalfW(Y) * R, S / 2 - Y * R); }
  for (let i = N; i >= 0; i--) { const Y = 1 - 2 * i / N; cx.lineTo(S / 2 - maskHalfW(Y) * R, S / 2 - Y * R); }
  cx.closePath(); cx.clip();
  cx.fillStyle = color; cx.fillRect(0, 0, S, S);
  // объём кромки: к краю маска мягко темнеет (скруглённый край пластиковой маски, как на референсе)
  if (edgeShade) { cx.save(); cx.filter = `blur(${S * 0.018}px)`; cx.lineWidth = S * 0.07; cx.strokeStyle = `rgba(40,38,50,${edgeShade})`; cx.stroke(); cx.restore(); }
  // рисунок: квадратная картинка, растянутая по высоте маски с учётом её пропорций (лицо не сплющивается)
  // квадратная картинка остаётся квадратной на маске (по ширине маски, без сжатия)
  const w = S * art.s, h = w / aspect; const x0 = S / 2 - w / 2 + art.x * S, y0 = S / 2 - h / 2 - art.y * S;
  // линии рисунка — чёткие: картинка увеличивается до размера на маске и проходит «уровни» (серая размытая кромка → тонкий чёрный штрих)
  const ac = document.createElement('canvas'); ac.width = Math.max(1, Math.round(w)); ac.height = Math.max(1, Math.round(h)); const ax = ac.getContext('2d', { willReadFrequently: true });
  ax.imageSmoothingQuality = 'high'; ax.drawImage(img, 0, 0, ac.width, ac.height); const id = ax.getImageData(0, 0, ac.width, ac.height), D = id.data;
  for (let i = 0; i < D.length; i += 4) { const l = (D[i] + D[i + 1] + D[i + 2]) / 765, q = Math.round(255 * THREE.MathUtils.smoothstep(l, 0.3, 0.75)); D[i] = D[i + 1] = D[i + 2] = q; }
  ax.putImageData(id, 0, 0);
  cx.globalCompositeOperation = 'multiply'; cx.drawImage(ac, x0, y0, w, h); // белый фон картинки исчезает, линии ложатся на цвет маски
  cx.restore();
  // ПОД ВОЛОСАМИ маски нет: где чёлка/причёска лежит на лбу, верх маски срезан по линии волос (маска уходит под волосы,
  // сквозь просветы в чёлке видна кожа, а не белые пятна). hairCut — сетка (NX+1)×(NY+1), 1 — закрыто волосами.
  if (hairCut) { const [NX, NY] = hairCut.dims, sm = document.createElement('canvas'); sm.width = NX + 1; sm.height = NY + 1; const sx = sm.getContext('2d');
    const id = sx.createImageData(NX + 1, NY + 1); for (let b = 0; b <= NY; b++) for (let a = 0; a <= NX; a++) { const q = ((NY - b) * (NX + 1) + a) * 4; id.data[q + 3] = hairCut[b * (NX + 1) + a] ? 255 : 0; }
    sx.putImageData(id, 0, 0);
    cx.save(); cx.globalCompositeOperation = 'destination-out'; cx.filter = `blur(${S / NX * 0.6}px)`; cx.imageSmoothingEnabled = true;
    cx.drawImage(sm, -S / NX / 2, -S / NY / 2, S + S / NX, S + S / NY); cx.restore(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  texCache.set(key, t); return t;
}

export async function putFaceMask(char, o = {}) {
  const url = o.image || new URL('./assets/faces/meme_face.png', import.meta.url).href;
  const head = char.getObjectByName('mixamorigHead'); if (!head) throw new Error(`${char.name}: нет кости mixamorigHead — маска только для персонажей стиля 3`);
  if (char.userData.faceMask) { char.userData.faceMask.removeFromParent(); }
  // поза покоя: Idle, первый кадр, — точки головы в системе персонажа (вперёд +Z, вверх +Y)
  char.traverse((m) => { if (m.isMesh && /eyelash/i.test(m.name)) m.visible = !!o.keepLashes; }); // ресницы под маской не нужны (иначе торчат по краям)
  char.anim && char.anim('Idle', 0); char.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(char.matrixWorld).invert();
  const v = new THREE.Vector3(); let best = 0, bone = head; // кость головы — из скелета меша с лицом (у клонов имена с суффиксом _N)
  const skip = (m) => !m.isSkinnedMesh || /hair|hat|helmet|cap/i.test(m.name + ' ' + (m.material.name || ''));
  const collect = () => { const pts = []; char.traverse((m) => {
    if (skip(m)) return;
    const hb = new Set(m.skeleton.bones.map((b, i) => (/Head(Top_End)?(_\d+)?$/.test(b.name) ? i : -1)).filter((i) => i >= 0)); if (!hb.size) return;
    let cnt = 0; const P = m.geometry.attributes.position, SI = m.geometry.attributes.skinIndex, SW = m.geometry.attributes.skinWeight;
    for (let i = 0; i < P.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (hb.has(SI.getComponent(i, k))) w += SW.getComponent(i, k);
      if (w < 0.5) continue; cnt++; m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld).applyMatrix4(inv); pts.push(v.x, v.y, v.z); }
    if (cnt > best) { best = cnt; bone = m.skeleton.bones.find((b) => /Head(_\d+)?$/.test(b.name)) || bone; }
  }); return pts; };
  let pts = collect();
  let n = pts.length / 3; if (n < 50) throw new Error(`${char.name}: не нашёл вершин головы для маски`);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < n; i++) { const x = pts[i * 3], y = pts[i * 3 + 1], z = pts[i * 3 + 2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const cxh = (x0 + x1) / 2, hw = x1 - x0, hd = z1 - z0;
  // подбородок — самая нижняя точка передней части головы
  let chin = 1e9; for (let i = 0; i < n; i++) if (pts[i * 3 + 2] > z1 - hd * 0.3 && Math.abs(pts[i * 3] - cxh) < hw * 0.15) chin = Math.min(chin, pts[i * 3 + 1]);
  if (chin > 1e8) chin = y0;
  const HH = y1 - chin;
  // flat: true — ровная плоскость перед кончиком носа (сбоку зазор); по умолчанию маска прилегает к лицу вплотную, а свет на ней ровный (flatShade) — анфас лицо выглядит плоским
  // по умолчанию: лицо модели НЕ меняется, маска — пластина перед лицом, слегка изогнутая по горизонтали (bend); flat: false — старые режимы с выравниванием лица
  const flat = o.flat ?? false, flatShade = o.flatShade ?? false;
  const width = (o.width ?? 0.92) * hw, ya = chin + (o.bottom ?? 0.0) * HH, yb = chin + (o.top ?? 0.82) * HH, lift = o.lift ?? 0.003;
  // ПЛОСКОЕ ЛИЦО (по умолчанию): нос, губы, брови, подбородок модели вдавливаются в ровную плоскость — в профиль ничего не выпирает,
  // маска лежит на лице без зазора. Меняется только копия геометрии этого персонажа (файл модели и другие персонажи — без изменений).
  let zP = null, surf = null; // surf(x, y) — поверхность маски: чуть выпуклая (curve — глубина изгиба к краю, доля глубины головы)
  if (!flat && (o.flatten ?? false)) {
    const fy = (ya + yb) / 2, rx = width / 2, ry = (yb - ya) / 2, ell = (x, y) => Math.hypot((x - cxh) / rx, (y - fy) / ry);
    const zs = []; for (let i = 0; i < n; i++) if (pts[i * 3 + 2] > z1 - hd * 0.5 && ell(pts[i * 3], pts[i * 3 + 1]) < 0.75) zs.push(pts[i * 3 + 2]);
    zs.sort((p, q) => p - q); const zPlane = zP = zs[Math.floor(zs.length * (o.depth ?? 0.5))], soft = hd * 1.6, kc = hd * (o.curve ?? 0.12);
    const kr = hd * (o.edgeRound ?? 0.08); // края овала дополнительно загибаются назад — в профиль кромка дугой, а не вертикальной линией
    surf = (x, y) => { const e = Math.min(1, ell(x, y)); return zPlane - kc * e * e - kr * THREE.MathUtils.smoothstep(e, 0.6, 1) ** 2; };
    const cw = new THREE.Matrix3().setFromMatrix4(char.matrixWorld), S = new THREE.Matrix4(), T = new THREE.Matrix4(), BM = new THREE.Matrix4(), L = new THREE.Matrix3(), d = new THREE.Vector3();
    char.traverse((m) => { if (skip(m)) return;
      let geo = null; const P0 = m.geometry.attributes.position, SI = m.geometry.attributes.skinIndex, SW = m.geometry.attributes.skinWeight;
      for (let i = 0; i < P0.count; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld).applyMatrix4(inv);
        if (v.z < z1 - hd * 0.6) continue; const e = ell(v.x, v.y); const zS = surf(v.x, v.y); let allow = zS + Math.max(0, e - 1) * soft;
        // впадины внутри овала (глаза, щёки у края) — подтягиваем вперёд до плоскости: лицо — ровный диск, маска лежит без зазора и не загибается на бока
        if (v.z < zS && e < 1 && v.z > zS - hd * 0.3) allow = v.z + (zS - v.z) * (1 - THREE.MathUtils.smoothstep(e, 0.7, 0.95)); else if (v.z <= allow) continue;
        if (Math.abs(allow - v.z) < 1e-5) continue;
        if (!geo) { geo = m.geometry = m.geometry.clone(); }
        // сдвиг назад (в системе персонажа) → в систему геометрии через матрицу скиннинга этой вершины
        S.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (!w) continue; const bi = SI.getComponent(i, k);
          BM.multiplyMatrices(m.skeleton.bones[bi].matrixWorld, m.skeleton.boneInverses[bi]); for (let e = 0; e < 16; e++) S.elements[e] += BM.elements[e] * w; }
        T.copy(m.matrixWorld).multiply(m.bindMatrixInverse).multiply(S).multiply(m.bindMatrix); L.setFromMatrix4(T).invert();
        d.set(0, 0, allow - v.z).applyMatrix3(cw).applyMatrix3(L); geo.attributes.position.setXYZ(i, P0.getX(i) + d.x, P0.getY(i) + d.y, P0.getZ(i) + d.z); }
      if (geo) { geo.attributes.position.needsUpdate = true; geo.computeBoundingSphere(); } });
    char.updateMatrixWorld(true); pts = collect(); n = pts.length / 3;
  }
  // рельеф: для каждого узла сетки — самая выдвинутая вперёд точка кожи рядом, затем сглаживание (маска гладкая, как пластик)
  const NX = 44, NY = 52, r = Math.max(width / NX, (yb - ya) / NY) * 1.8, zf = new Float32Array((NX + 1) * (NY + 1)).fill(-1e9);
  for (let i = 0; i < n; i++) { const x = pts[i * 3], y = pts[i * 3 + 1], z = pts[i * 3 + 2]; if (z < z1 - hd * 0.7) continue;
    const gx = ((x - cxh) / width + 0.5) * NX, gy = (y - ya) / (yb - ya) * NY, rr = Math.ceil(r / (width / NX)) + 1;
    for (let a = Math.max(0, Math.floor(gx - rr)); a <= Math.min(NX, Math.ceil(gx + rr)); a++) for (let b = Math.max(0, Math.floor(gy - rr)); b <= Math.min(NY, Math.ceil(gy + rr)); b++) {
      const px = cxh + (a / NX - 0.5) * width, py = ya + b / NY * (yb - ya); if (Math.hypot(px - x, py - y) > r) continue; const k = b * (NX + 1) + a; if (z > zf[k]) zf[k] = z; } }
  // гладкая «плёнка»: каждый узел тянется к среднему соседей, но не ниже кожи (маска гладкая, как пластик, и не проваливается в лицо)
  // узлы без кожи рядом (край у ушей) — продолжаем от соседей
  for (let pass = 0; pass < NX + NY; pass++) { const c0 = zf.slice(); let left = 0; for (let b = 0; b <= NY; b++) for (let a = 0; a <= NX; a++) { const k = b * (NX + 1) + a; if (c0[k] > -1e8) continue;
    let s = 0, m = 0; for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const aa = a + da, bb = b + db; if (aa < 0 || bb < 0 || aa > NX || bb > NY) continue; const q = c0[bb * (NX + 1) + aa]; if (q > -1e8) { s += q; m++; } }
    if (m) zf[k] = s / m; else left++; } if (!left) break; }
  const skin = zf.slice();
  // где на лбу лежат волосы — узлы сетки, закрытые волосами (только выше глаз и сплошной полосой от верха маски вниз)
  let hairCut = null;
  if (o.underHair ?? true) {
    // треугольники причёски проецируются на сетку маски (вид спереди): узел закрыт, если перед кожей лба лежит волосяной треугольник
    const cov = new Uint8Array((NX + 1) * (NY + 1)), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    const gxOf = (x) => ((x - cxh) / width + 0.5) * NX, gyOf = (y) => (y - ya) / (yb - ya) * NY;
    char.traverse((m) => { if (!m.isSkinnedMesh || !m.visible || !/hair/i.test(m.name + ' ' + (m.material.name || ''))) return;
      const P = m.geometry.attributes.position, I = m.geometry.index, nt = I ? I.count / 3 : P.count / 3, cache = new Float32Array(P.count * 3);
      for (let q = 0; q < P.count; q++) { m.getVertexPosition(q, v); v.applyMatrix4(m.matrixWorld).applyMatrix4(inv); cache[q * 3] = gxOf(v.x); cache[q * 3 + 1] = gyOf(v.y); cache[q * 3 + 2] = v.z; }
      for (let t = 0; t < nt; t++) { const ia = I ? I.getX(t * 3) : t * 3, ib = I ? I.getX(t * 3 + 1) : t * 3 + 1, ic = I ? I.getX(t * 3 + 2) : t * 3 + 2;
        A.fromArray(cache, ia * 3); B.fromArray(cache, ib * 3); C.fromArray(cache, ic * 3);
        const a0 = Math.max(0, Math.ceil(Math.min(A.x, B.x, C.x))), a1 = Math.min(NX, Math.floor(Math.max(A.x, B.x, C.x)));
        const b0 = Math.max(Math.floor(NY * 0.5), Math.ceil(Math.min(A.y, B.y, C.y))), b1 = Math.min(NY, Math.floor(Math.max(A.y, B.y, C.y))); if (a0 > a1 || b0 > b1) continue;
        const d = (B.y - C.y) * (A.x - C.x) + (C.x - B.x) * (A.y - C.y); if (Math.abs(d) < 1e-9) continue;
        for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const k = b * (NX + 1) + a; if (cov[k] || skin[k] < -1e8) continue;
          const l1 = ((B.y - C.y) * (a - C.x) + (C.x - B.x) * (b - C.y)) / d, l2 = ((C.y - A.y) * (a - C.x) + (A.x - C.x) * (b - C.y)) / d, l3 = 1 - l1 - l2;
          if (l1 < -0.02 || l2 < -0.02 || l3 < -0.02) continue; if (l1 * A.z + l2 * B.z + l3 * C.z > skin[k] - 0.004) cov[k] = 1; } } });
    // сплошная полоса сверху вниз: узел срезан, если закрыт волосами и узел над ним тоже срезан (пряди на щеках маску не дырявят)
    hairCut = new Uint8Array(cov.length);
    // линия волос в столбце — самый нижний узел, выше которого волосами закрыто не меньше половины узлов (просветы в чёлке не мешают)
    const depth = []; for (let a = 0; a <= NX; a++) { let n = 0, c = 0; for (let b = NY, i = 1; b >= Math.floor(NY * 0.5); b--, i++) { if (cov[b * (NX + 1) + a]) { c++; if (c / i >= 0.5) n = i; } } depth.push(n); }
    // линия волос сглажена медианой по соседним столбцам: просвет в чёлке не оставляет белой полоски маски
    for (let a = 0; a <= NX; a++) { const w = depth.slice(Math.max(0, a - 4), a + 5).sort((p, q) => p - q), dm = w[w.length >> 1];
      for (let b = NY; b > NY - dm; b--) hairCut[b * (NX + 1) + a] = 1; }
    hairCut.dims = [NX, NY]; if (!hairCut.some((q) => q)) hairCut = null;
  }
  if (surf) { for (let b = 0; b <= NY; b++) for (let a = 0; a <= NX; a++) { const k = b * (NX + 1) + a; zf[k] = skin[k] = surf(cxh + (a / NX - 0.5) * width, ya + b / NY * (yb - ya)); } } // маска — слегка выпуклый овал на выровненном лице: сбоку видно только тонкий край
  for (let it = 0; it < (o.smooth ?? 4); it++) { const c = zf.slice(); for (let b = 0; b <= NY; b++) for (let a = 0; a <= NX; a++) { const k = b * (NX + 1) + a;
    let s = 0, m = 0; if (a > 0) { s += c[k - 1]; m++; } if (a < NX) { s += c[k + 1]; m++; } if (b > 0) { s += c[k - NX - 1]; m++; } if (b < NY) { s += c[k + NX + 1]; m++; }
    zf[k] = Math.max(s / m, skin[k]); } }
  // ПОСАДКА ПО ЛИЦУ (по умолчанию): поверхность маски = форма лица без выпуклостей (нос, брови, губы срезаны, лоб/щёки/подбородок сохранены);
  // выступающее из-под маски вдавливается под неё — только внутри овала маски, всё вне маски остаётся оригинальным.
  if (!flat && (o.fit ?? true)) {
    const blur = (A, it) => { for (let t = 0; t < it; t++) { const c = A.slice(); for (let b = 0; b <= NY; b++) for (let a = 0; a <= NX; a++) { const k = b * (NX + 1) + a;
      let s = c[k] * 2, m = 2; if (a > 0) { s += c[k - 1]; m++; } if (a < NX) { s += c[k + 1]; m++; } if (b > 0) { s += c[k - NX - 1]; m++; } if (b < NY) { s += c[k + NX + 1]; m++; } A[k] = s / m; } } return A; };
    const S = skin.slice(); for (let r = 0; r < (o.fitPasses ?? 12); r++) { const B = blur(S.slice(), 6); for (let k = 0; k < S.length; k++) S[k] = Math.min(S[k], B[k]); } // срезаем бугры
    blur(S, 8); // гладкая, как настоящая маска
    const Sat = (x, y) => { const gx = Math.min(NX, Math.max(0, ((x - cxh) / width + 0.5) * NX)), gy = Math.min(NY, Math.max(0, (y - ya) / (yb - ya) * NY));
      const a0 = Math.min(NX - 1, Math.floor(gx)), b0 = Math.min(NY - 1, Math.floor(gy)), fx = gx - a0, fy = gy - b0, k = b0 * (NX + 1) + a0;
      return (S[k] * (1 - fx) + S[k + 1] * fx) * (1 - fy) + (S[k + NX + 1] * (1 - fx) + S[k + NX + 2] * fx) * fy; };
    const fy0 = (ya + yb) / 2, rx = width / 2, ry = (yb - ya) / 2, ell = (x, y) => maskDist((x - cxh) / rx, (y - fy0) / ry);
    const cw = new THREE.Matrix3().setFromMatrix4(char.matrixWorld), SM = new THREE.Matrix4(), T = new THREE.Matrix4(), BM = new THREE.Matrix4(), L = new THREE.Matrix3(), d = new THREE.Vector3();
    char.traverse((m) => { if (skip(m)) return;
      let geo = null; const P0 = m.geometry.attributes.position, SI = m.geometry.attributes.skinIndex, SW = m.geometry.attributes.skinWeight;
      for (let i = 0; i < P0.count; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld).applyMatrix4(inv);
        const e = ell(v.x, v.y); if (v.z < z1 - hd * 0.6 || e > 1.25) continue;
        // плавный переход: внутри овала кожа уходит под маску на 7 мм, к краю — почти вровень, за краем вдавливание сходит на нет
        let target = Sat(v.x, v.y) - (0.003 + 0.004 * (1 - THREE.MathUtils.smoothstep(e, 0.75, 1))); if (v.z <= target) continue;
        if (e > 1) target = v.z + (target - v.z) * (1 - THREE.MathUtils.smoothstep(e, 1, 1.25));
        if (!geo) geo = m.geometry = m.geometry.clone();
        SM.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (!w) continue; const bi = SI.getComponent(i, k);
          BM.multiplyMatrices(m.skeleton.bones[bi].matrixWorld, m.skeleton.boneInverses[bi]); for (let e = 0; e < 16; e++) SM.elements[e] += BM.elements[e] * w; }
        T.copy(m.matrixWorld).multiply(m.bindMatrixInverse).multiply(SM).multiply(m.bindMatrix); L.setFromMatrix4(T).invert();
        d.set(0, 0, target - v.z).applyMatrix3(cw).applyMatrix3(L); geo.attributes.position.setXYZ(i, P0.getX(i) + d.x, P0.getY(i) + d.y, P0.getZ(i) + d.z); }
      if (geo) { geo.attributes.position.needsUpdate = true; geo.computeBoundingSphere(); } });
    char.updateMatrixWorld(true);
    zf.set(S);
  }
  if (flat) { const kb = hd * (o.bend ?? 0.06), zs = []; // изгиб: края слева и справа уходят назад на kb (верх и низ — прямые)
    for (let b = 0; b <= NY; b++) for (let a = 0; a <= NX; a++) { const u = a / NX - 0.5, w = b / NY - 0.5; const q = skin[b * (NX + 1) + a]; if (u * u + w * w < 0.25 && q > -1e8) zs.push(q + kb * (2 * u) ** 2); }
    zs.sort((p, q) => p - q); const zF = zs[Math.floor(zs.length * (o.flatQ ?? 0.995))]; // перед самой выступающей точкой (кончик носа) — лицо не протыкает маску
    for (let b = 0; b <= NY; b++) for (let a = 0; a <= NX; a++) zf[b * (NX + 1) + a] = zF - kb * (2 * a / NX - 1) ** 2; }
  const pos = [], uv = [], idx = [];
  for (let b = 0; b <= NY; b++) for (let a = 0; a <= NX; a++) { const u = a / NX, vv = b / NY; pos.push(cxh + (u - 0.5) * width, ya + vv * (yb - ya), zf[b * (NX + 1) + a] + lift); uv.push(u, vv); }
  for (let b = 0; b < NY; b++) for (let a = 0; a < NX; a++) { const k = b * (NX + 1) + a; idx.push(k, k + 1, k + NX + 2, k, k + NX + 2, k + NX + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  if (flatShade) { const N = geo.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 0, 1); } // нормали «вперёд»: без теней от носа и скул
  // рисунок по глазам модели: глаза картинки (EYE_ROW — доля высоты картинки) встают на уровень глаз персонажа
  // (eyes — доля от подбородка до макушки без волос, у людей ≈ середина головы); art.y — доп. сдвиг вверх (доля высоты маски)
  const art = { x: 0, y: 0, s: 1.0, ...(o.art || {}) }, H = yb - ya, ey = 1 - (chin + (o.eyes ?? 0.5) * HH - ya) / H;
  art.y += 0.5 + (EYE_ROW - 0.5) * art.s * width / H - ey;
  // низкая чёлка (как у hero): рисунок опускается, чтобы брови были видны сразу под волосами
  if (hairCut && !(o.art && o.art.y !== undefined)) { let low = NY; for (let a = Math.round(NX * 0.3); a <= Math.round(NX * 0.7); a++) for (let b = NY; b >= 0; b--) if (!hairCut[b * (NX + 1) + a]) { low = Math.min(low, b); break; }
    const hl = 1 - low / NY + 0.03, by = 0.5 - art.y + (BROW_ROW - 0.5) * art.s * width / H; if (by < hl) art.y -= hl - by; }
  const map = await maskTexture(url, o.color || '#d8d6de', art, (yb - ya) / width, hairCut, o.edgeShade ?? 0.35);
  const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: o.roughness ?? 0.6,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2, /* волосы у самой кожи (чёлка) — поверх маски */ metalness: 0, side: THREE.DoubleSide });
  const mask = new THREE.Mesh(geo, mat); mask.name = 'faceMask'; mask.castShadow = false; mask.receiveShadow = true; mask.frustumCulled = false;
  char.add(mask); char.updateMatrixWorld(true); bone.attach(mask); // в системе персонажа → на кость головы (дальше двигается вместе с головой)
  char.userData.faceMask = mask; return mask;
}
