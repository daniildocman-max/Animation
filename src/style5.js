// «СТИЛЬ 5» — логика, камера и темп стиля 1 + графика, близкая к стилю 3, и готовые 3D-модели людей (docs/style5.md).
//   const ch = await makeActor({ model: 'hero', height: 1.8, scale: 0.85, outfit: {...} });   // вместо new Char3D({...})
//       Интерфейс — как у Char3D: pose(), group, hips/spine/head/arms/elbows/hands/legs/feet, поэтому позы, IK, шляпы, кобуры
//       и предметы в руках из историй стиля 1 работают без изменений. После всех поз кадра — ОБЯЗАТЕЛЬНО ch.sync().
//   const S5 = await style5Setup({ renderer, scene, cam, W, H, sun, hemi, fill });            // свет, небо, постобработка
//   realizeWorld(root);                                                                      // фото-фактуры на мир стиля 1
//   cleanHUD(hud);                                                                           // субтитры и плашки стиля 5
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Char3D } from './char3d.js';
import { castMember } from './cast.js';
import { realEnv, pbr, addRimLight, WhipShader } from './real.js';
import { realComposer } from './real_scene.js';
import { clamp, lerp, seg, smooth, easeOut, rng, canvasTex } from './lib.js';

export const STYLE5 = { sat: 1.12, contrast: 1.05, vignette: 0.12, bloom: 0.16, sharpen: 0.16, clarity: 0.06, blurK: 0.8, sunDir: [6, 7.5, 9], amber: '#ffb52e', glass: 'rgba(17,19,24,0.74)' };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const wq = (n) => n.getWorldQuaternion(Q()), wp = (n) => n.getWorldPosition(V());

// ======================================================================================================================
// ТКАНЬ, ВОЛОСЫ, КОЖА
// ======================================================================================================================
// бесшовное плетение: R,G — наклон нормали, B — тон. kind: 'wool' (саржа костюма), 'felt' (фетр), 'leather' (кожа)
const weaveC = new Map();
function weave(kind) { if (weaveC.has(kind)) return weaveC.get(kind); const N = 256, r = rng(kind.length * 31), h = new Float32Array(N * N); const gr = (n) => { const a = Array.from({ length: n * n }, () => r()); return (x, y) => { const u = x / N * n, v = y / N * n, i = Math.floor(u), j = Math.floor(v), f = smooth(u - i), g = smooth(v - j), A = (p, q) => a[(q % n) * n + (p % n)]; return lerp(lerp(A(i, j), A(i + 1, j), f), lerp(A(i, j + 1), A(i + 1, j + 1), f), g); }; };
  const n1 = gr(8), n2 = gr(32), n3 = gr(96); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = kind === 'wool' ? 0.5 + 0.22 * Math.sin((x + y) / N * Math.PI * 2 * 32) + 0.4 * (n3(x, y) - 0.5) + 0.25 * (n1(x, y) - 0.5) : kind === 'felt' ? 0.55 * n3(x, y) + 0.25 * n2(x, y) + 0.2 * n1(x, y) : 0.55 * Math.abs(n2(x, y) - 0.5) * 2 + 0.2 * n3(x, y) + 0.25 * n1(x, y);
  const t = canvasTex(N, N, (g) => { const id = g.createImageData(N, N), H = (x, y) => h[((y + N) % N) * N + (x + N) % N]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; id.data[i] = clamp(0.5 + (H(x - 1, y) - H(x + 1, y)) * 0.9) * 255; id.data[i + 1] = clamp(0.5 + (H(x, y + 1) - H(x, y - 1)) * 0.9) * 255; id.data[i + 2] = clamp(H(x, y)) * 255; id.data[i + 3] = 255; } g.putImageData(id, 0, 0); }, [1, 1]);
  t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; weaveC.set(kind, t); return t; }
const lumTex = (tex) => { if (tex.userData.lum) return tex.userData.lum; const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(tex.image, 0, 0, 512, 512); const d = g.getImageData(0, 0, 512, 512).data, k = new THREE.Color();
  return (tex.userData.lum = (u, v) => { u -= Math.floor(u); v -= Math.floor(v); if (tex.flipY) v = 1 - v; const i = (Math.min(511, Math.floor(v * 512)) * 512 + Math.min(511, Math.floor(u * 512))) * 4; k.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace); return k.r * 0.2126 + k.g * 0.7152 + k.b * 0.0722; }); };
// материал ткани: плетение в реальном масштабе (tile — размер узора, м) + бархатистый край (sheen);
// dye — цвет: складки и швы берутся из яркости текстуры, цвет — ровно dye (без пятен перекраски по маске)
export function clothMaterial(mesh, { dye = null, kind = 'wool', tile = 0.09, bump = 0.5, size = 1 } = {}) {
  const M0 = mesh.material, m = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(m, M0); m.defines = { STANDARD: '', PHYSICAL: '' }; m.name = M0.name;
  const g = mesh.geometry, P = g.attributes.position, U = g.attributes.uv, I = g.index; let lw = 0, lu = 0; const a = V(), b = V(), n = I ? I.count : P.count, at = (i) => (I ? I.getX(i) : i); mesh.updateMatrixWorld(true);
  for (let i = 0; i + 2 < n; i += 3 * Math.max(1, Math.floor(n / 6000))) { const p = at(i), q = at(i + 1); mesh.getVertexPosition(p, a).applyMatrix4(mesh.matrixWorld); mesh.getVertexPosition(q, b).applyMatrix4(mesh.matrixWorld); lw += a.distanceTo(b); lu += Math.hypot(U.getX(p) - U.getX(q), U.getY(p) - U.getY(q)); }
  const rep = lw * size / Math.max(1e-6, lu) / tile; let mean = 1;
  if (dye && m.map) { const L = lumTex(m.map), v = []; for (let i = 0; i < U.count; i += Math.max(1, Math.floor(U.count / 3000))) v.push(L(U.getX(i), U.getY(i))); v.sort((x, y) => x - y); mean = Math.max(0.004, v[Math.floor(v.length * 0.6)]); }
  const D = new THREE.Color(dye || '#ffffff'); m.color.set('#ffffff'); if (dye && !m.map) m.color.copy(D); m.roughness = kind === 'leather' ? 0.55 : 0.88; if (kind !== 'leather') { m.sheen = 0.35; m.sheenRoughness = 0.55; m.sheenColor = (dye ? D.clone() : new THREE.Color(0.5, 0.5, 0.5)).lerp(new THREE.Color('#fff2e0'), 0.35); }
  m.normalScale.setScalar(0.85); const has = !!m.normalMap, useDye = dye && m.map ? 1 : 0, uv = has ? 'vNormalMapUv' : m.map ? 'vMapUv' : null; if (!uv) { m.bumpMap = weave(kind).clone(); m.bumpMap.repeat.set(rep, rep); m.bumpMap.needsUpdate = true; m.bumpScale = bump; return m; }
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, { wT: { value: weave(kind) }, wR: { value: rep }, wB: { value: bump }, wD: { value: D }, wM: { value: mean } });
    sh.fragmentShader = 'uniform sampler2D wT; uniform float wR, wB, wM; uniform vec3 wD;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>\n vec3 wv = texture2D(wT, ${uv} * wR).rgb; ${useDye ? 'float wl = dot(diffuseColor.rgb, vec3(0.2126,0.7152,0.0722)) / wM; diffuseColor.rgb = wD * clamp(pow(max(wl, 0.0), 0.55), 0.3, 1.45);' : ''} diffuseColor.rgb *= 0.8 + 0.4 * wv.b;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${has ? 'normal = normalize(normal + (tbn[0] * (wv.r * 2.0 - 1.0) + tbn[1] * (wv.g * 2.0 - 1.0)) * wB);' : ''}`); };
  m.customProgramCacheKey = () => `cloth${useDye}${uv}${has}`; return m; }
// волосы в два слоя: плотная сердцевина + мягкие полупрозрачные кончики прядей — без зубчатого края
function softHair(mesh, tint = null) { const M = mesh.material, base = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(base, M); base.defines = { STANDARD: '', PHYSICAL: '' }; base.specularIntensity = 0.22; base.alphaTest = 0.62; base.alphaToCoverage = true; base.side = THREE.DoubleSide; base.roughness = 0.7; base.envMapIntensity = 0.45; base.color.set('#ffffff'); if (base.map) base.map.anisotropy = 16;
  // средний цвет и яркость берём только по непрозрачным прядям (фон текстуры серый)
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(M.map.image, 0, 0, 128, 128); const d = g.getImageData(0, 0, 128, 128).data, k = new THREE.Color(), sum = new THREE.Color(0, 0, 0); let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { k.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace); sum.add(k); n++; } sum.multiplyScalar(1 / Math.max(1, n));
  const mean = Math.max(0.004, sum.r * 0.2126 + sum.g * 0.7152 + sum.b * 0.0722), col = tint ? new THREE.Color(tint) : sum;
  // цвет — ровный, светлые/тёмные пряди — мягкая модуляция яркостью текстуры: без белых «царапин» и чёрных провалов
  const soft = (m) => { m.onBeforeCompile = (sh) => { sh.uniforms.hC = { value: col }; sh.uniforms.hM = { value: mean }; sh.fragmentShader = 'uniform vec3 hC; uniform float hM;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n diffuseColor.rgb = hC * clamp(pow(max(dot(sampledDiffuseColor.rgb, vec3(0.2126,0.7152,0.0722)) / hM, 0.0), 0.6), 0.45, 1.7); ${m.transparent ? 'diffuseColor.a = smoothstep(0.18, 0.7, diffuseColor.a);' : ''}`); }; m.customProgramCacheKey = () => 'softhair' + m.transparent; }; soft(base);
  const tip = base.clone(); tip.alphaTest = 0.04; tip.alphaToCoverage = false; tip.transparent = true; soft(tip); tip.depthWrite = false; mesh.material = base; mesh.userData.hair = true; const t = mesh.clone(); t.material = tip; t.castShadow = false; t.renderOrder = 1; mesh.parent.add(t); t.userData.tip = true; }
// фетровая шляпа, кожаный ремень и т. п. — детали аксессуаров, у которых нет своей текстуры
export function clothAccessory(root, kind = 'felt', size = 0.3) { const C = new Map(); root.traverse((m) => { if (!m.isMesh || m.material.map || m.material.metalness > 0.25 || !m.material.isMeshStandardMaterial) return; if (!C.has(m.material)) { const n = m.material.clone(); n.bumpMap = weave(kind).clone(); n.bumpMap.repeat.set(size / 0.05, size / 0.05); n.bumpMap.needsUpdate = true; n.bumpScale = kind === 'leather' ? 1.2 : 0.8; n.roughness = kind === 'leather' ? 0.55 : 0.95; C.set(m.material, n); } m.material = C.get(m.material); }); return root; }

// ======================================================================================================================
// АКТЁР: невидимый Char3D-«каркас» с пропорциями реальной модели управляет скелетом Mixamo
// ======================================================================================================================
// o: model — роль/модель из cast.js; height — рост, м; scale — group.scale, который история ставит герою (размер аксессуаров);
//    outfit — как в castMember; plain — { Vest: '#цвет' }; hide — RegExp имён мешей, которые убрать (каска, жилет…); hat: true — примять волосы под шляпу;
//    dye { Suit: '#цвет' } — цвет детали одежды; hair — цвет волос; scalp — короткая стрижка на висках (если у модели была каска)
export async function makeActor(o = {}) {
  const model = await castMember(o.model || 'hero', { height: 1.8, outfit: o.dye ? false : o.outfit, skin: null, key: o.key });
  return new Actor(model, o);
}
export class Actor extends Char3D {
  constructor(model, o) {
    super({ smooth: false, coatLen: 0 });
    const S = this.S = o.scale ?? 0.85; this.o5 = o; const G = this.group;
    // собственная геометрия каркаса не рисуется
    const own = []; G.traverse((m) => { if (m.isMesh) own.push(m); }); for (const m of own) if (m.parent !== this.hair) m.removeFromParent(); this.hair.visible = false; this.flaps = null;
    G.add(model); this.model = model; if (o.hide) model.traverse((m) => { if (m.isMesh && o.hide.test(m.name)) m.visible = false; });
    // plain: { Имя: '#цвет' } — деталь одежды одного цвета без рисунка (жилет строителя → кожаный)
    for (const [n, col] of Object.entries(o.plain || {})) model.traverse((m) => { if (m.isMesh && m.name.includes(n)) { m.material = m.material.clone(); m.material.map = null; m.material.color.set(col); m.material.side = THREE.DoubleSide; } });
    model.updateMatrixWorld(true);
    // ---- исходная поза, рост ----
    const B = {}; this.bones = []; model.traverse((b) => { if (b.userData.restQ) { b.quaternion.copy(b.userData.restQ); b.position.copy(b.userData.restP); B[b.name.replace('mixamorig', '')] = b; this.bones.push(b); } }); this.B = B;
    G.updateMatrixWorld(true); const bb = new THREE.Box3(), pv = V(); const headBox = new THREE.Box3(); const hair = [];
    model.traverse((m) => { if (!m.isSkinnedMesh || !m.visible) return; const isHair = /hair/i.test(m.name + ' ' + (m.name.includes('Eyelash') ? '' : m.material.name)) && !/eyelas/i.test(m.name); if (isHair) hair.push(m);
      const P = m.geometry.attributes.position, SI = m.geometry.attributes.skinIndex, SW = m.geometry.attributes.skinWeight;
      for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, pv); pv.applyMatrix4(m.matrixWorld); bb.expandByPoint(pv);
        if (isHair || /eyelas|helmet|hat/i.test(m.name) || SW.getX(i) < 0.9) continue; if (/^mixamorigHead/.test(m.skeleton.bones[SI.getX(i)]?.name)) headBox.expandByPoint(pv); } });
    const k = (o.height ?? 1.8) / S / ((o.hat ? Math.max(headBox.max.y, 0) : bb.max.y) - bb.min.y); const y0 = bb.min.y;
    model.scale.multiplyScalar(k); model.position.y = (model.position.y - y0) * k; G.updateMatrixWorld(true);
    for (const v of [headBox.min, headBox.max]) { v.y -= y0; v.multiplyScalar(k); }
    // ---- суставы каркаса ставим в реальные суставы (единицы — как у Char3D, до group.scale) ----
    const hp = wp(B.Hips), len = (a, b) => wp(B[a]).distanceTo(wp(B[b]));
    this.hipH = hp.y; this.hips.position.set(hp.x, hp.y, hp.z); this.armLen = [0, 1].map((i) => { const s = i ? 'Left' : 'Right'; return [len(s + 'Arm', s + 'ForeArm'), len(s + 'ForeArm', s + 'Hand')]; });
    for (const [i, s] of [[0, 'Right'], [1, 'Left']]) {
      this.arms[i].position.copy(wp(B[s + 'Arm']).sub(hp)); this.elbows[i].position.y = -this.armLen[i][0]; this.hands[i].position.y = -this.armLen[i][1] - 0.055 / S;
      this.legs[i].position.copy(wp(B[s + 'UpLeg']).sub(hp)); this.knees[i].position.y = -len(s + 'UpLeg', s + 'Leg'); this.feet[i].position.y = -len(s + 'Leg', s + 'Foot'); }
    // голова: центр черепа каркаса (0, 0.3, 0) = центр реальной головы; headK — размер шляп/очков; headZ — голова вытянута назад
    const rad = (headBox.max.x - headBox.min.x) / 2 * 0.93; this.headK = rad / 0.3; this.headZ = clamp((headBox.max.z - headBox.min.z) / 2 / rad * 0.93, 1, 1.45);
    const c = V((headBox.max.x + headBox.min.x) / 2, headBox.max.y - rad * 1.08, (headBox.max.z + headBox.min.z) / 2 - rad * 0.12);
    this.headOff = c.clone().sub(V(0, 0.3 * this.headK, 0)).sub(wp(B.Head)); this.head.scale.setScalar(this.headK); this.head.position.copy(c).sub(V(0, 0.3 * this.headK, 0)).sub(hp);
    // талия/грудь — подгонка ремня, жилета и т. п.
    this.waist = this.ring(hp.y + 0.06, model);
    this.tuckArms(); if (o.scalp || o.hair) this.paintScalp(o.scalp || o.hair, c, rad, !o.scalp);
    // одежда: dye { Suit: '#цвет', Pants: … } — покрасить деталь; остальным — только плетение ткани
    model.traverse((m) => { if (!m.isSkinnedMesh || !m.visible) return; const cloth = /suit|pants|shirt|cloth|hoody|tops|bottoms|vest|tie|shorts/i.test(m.name) || (o.plain && Object.keys(o.plain).some((n) => m.name.includes(n))); if (!cloth) { if (/body/i.test(m.name)) m.material.roughness = 0.62; return; }
      const d = Object.entries(o.dye || {}).find(([n]) => m.name.includes(n)); const pl = Object.entries(o.plain || {}).find(([n]) => m.name.includes(n)); const lea = /vest/i.test(m.name); m.material = clothMaterial(m, { dye: d ? d[1] : pl ? pl[1] : null, kind: lea ? 'leather' : 'wool', bump: lea ? 0.35 : /shirt|tie/i.test(m.name) ? 0.22 : 0.45, tile: /shirt|tie/i.test(m.name) ? 0.05 : 0.09, size: S }); if (pl) m.material.side = THREE.DoubleSide; });
    if (o.hat) this.pressHair(hair, c, rad, (o.brim ?? 0.5));
    for (const m of hair) softHair(m, o.hair);
    // ---- соответствие «поза каркаса → кость» ----
    this.rootQ = wq(B.Hips.parent); this.hipsWS = B.Hips.parent.getWorldScale(V()).x; const down = V(0, -1, 0);
    const al = (a, b) => Q().setFromUnitVectors(wp(B[b]).sub(wp(B[a])).normalize(), down); const AL = {};
    for (const s of ['Left', 'Right']) { AL[s + 'Arm'] = al(s + 'Arm', s + 'ForeArm'); AL[s + 'ForeArm'] = al(s + 'ForeArm', s + 'Hand'); AL[s + 'Hand'] = al(s + 'Hand', s + 'HandMiddle1');
      AL[s + 'UpLeg'] = al(s + 'UpLeg', s + 'Leg'); AL[s + 'Leg'] = al(s + 'Leg', s + 'Foot'); AL[s + 'Foot'] = Q(); }
    this.A = {}; for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...Object.keys(AL)]) if (B[n]) this.A[n] = (AL[n] || Q()).multiply(wq(B[n]));
    // пальцы: ось сгиба — поперёк ладони
    this.fingers = [[], []]; for (const [i, s] of [[0, 'Right'], [1, 'Left']]) { if (!B[s + 'HandIndex1'] || !B[s + 'HandPinky1']) continue; const across = wp(B[s + 'HandIndex1']).sub(wp(B[s + 'HandPinky1'])).normalize();
      for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) for (let j = 1; j <= 3; j++) { const b = B[s + 'Hand' + f + j]; if (b) this.fingers[i].push({ b, ax: across.clone().applyQuaternion(wq(b).invert()), w: f === 'Index' ? 0.9 : 1 }); }
      const dir = wp(B[s + 'HandMiddle1']).sub(wp(B[s + 'Hand'])).normalize(); for (let j = 1; j <= 3; j++) { const b = B[s + 'HandThumb' + j]; if (b) this.fingers[i].push({ b, ax: dir.clone().applyQuaternion(wq(b).invert()), w: 0.3 }); } }
    // кожа лица — для покраснения и т. п. (ch.M.skin.color)
    model.traverse((m) => { if (m.isMesh && /body/i.test(m.name) && !this._skin) this._skin = m.material; }); if (this._skin) this.M.skin = this._skin;
    this.grip = [null, null]; this.pose({}); this.sync();
  }
  // вершина i меша → точка p мира исходной позы (обратное преобразование скиннинга); пишет в attr
  static toBind(m, i, p, attr) { const SI = m.geometry.attributes.skinIndex, SW = m.geometry.attributes.skinWeight, S = new THREE.Matrix4().multiplyScalar(0), T = new THREE.Matrix4(); S.elements.fill(0); for (let j = 0; j < 4; j++) { const w = SW.getComponent(i, j); if (!w) continue; const b = SI.getComponent(i, j); T.multiplyMatrices(m.skeleton.bones[b].matrixWorld, m.skeleton.boneInverses[b]); for (let e = 0; e < 16; e++) S.elements[e] += T.elements[e] * w; }
    const M = m.matrixWorld.clone().multiply(m.bindMatrixInverse).multiply(S).multiply(m.bindMatrix).invert(); p.applyMatrix4(M); attr.setXYZ(i, p.x, p.y, p.z); }
  // длинный рукав: спрятанная под тканью часть руки утоньшается, чтобы кожа не пробивала манжету
  tuckArms() { const B = this.B, v = V(), a = V(); this.model.traverse((m) => { if (!m.isSkinnedMesh || !/_body$/i.test(m.name)) return; const P = m.geometry.attributes.position, W0 = []; for (let i = 0; i < P.count; i++) W0.push(m.getVertexPosition(i, V()).applyMatrix4(m.matrixWorld)); let out = null;
      for (const s of ['Left', 'Right']) { const e = wp(B[s + 'ForeArm']), h = wp(B[s + 'Hand']), d = h.clone().sub(e), L = d.length(); d.divideScalar(L); let near = 0; const list = []; W0.forEach((p, i) => { const t = v.copy(p).sub(e).dot(d) / L; a.copy(e).addScaledVector(d, t * L); if (t < -0.3 || t > 1.05 || a.distanceTo(p) > 0.12) return; if (t < 0.6) near++; list.push([i, t]); });
        if (near > 6) continue; out ||= (m.geometry = m.geometry.clone(), m.geometry.attributes.position.clone()); for (const [i, t] of list) { const k = 1 - 0.45 * (1 - smooth(seg(t, 0.86, 0.99))); a.copy(e).addScaledVector(d, t * L); Actor.toBind(m, i, W0[i].clone().sub(a).multiplyScalar(k).add(a), out); } }
      if (out) m.geometry.setAttribute('position', out); }); }
  // короткая стрижка на висках и затылке (у модели их закрывала каска): цвет вершин кожи головы
  paintScalp(col, c, rad, top = false) { const v = V(), C = new THREE.Color(col); this.model.traverse((m) => { if (!m.isSkinnedMesh || !/_body$/i.test(m.name)) return; m.geometry = m.geometry.clone(); const P = m.geometry.attributes.position, A = new Float32Array(P.count * 3).fill(1); for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); if (v.y < c.y - rad * 1.1) continue; const z = (v.z - c.z) / (rad * this.headZ), y = (v.y - c.y) / rad; const ear = Math.abs(v.x - c.x) > rad * 1.02; const k = top ? smooth(seg(y, 0.62, 0.8)) : ear ? 0 : Math.max(smooth(seg(y, 0.52, 0.72)), smooth(seg(0.42 - z, 0, 0.18)) * smooth(seg(y, -0.35 - 0.3 * Math.max(0, -z), -0.05))); A[i * 3] = lerp(1, C.r, k); A[i * 3 + 1] = lerp(1, C.g, k); A[i * 3 + 2] = lerp(1, C.b, k); }
      m.geometry.setAttribute('color', new THREE.BufferAttribute(A, 3)); m.material.vertexColors = true; m.material.needsUpdate = true; }); }
  setFace(f) { Object.assign(this.face ||= {}, f); }                                     // у моделей нет мимики: эмоции — позой, наклоном головы, камерой
  pose(p) { super.pose(p); if (this.hipH) this.hips.position.y = this.hipH * (1 + (p.hipY || 0) / 0.98); }
  // полуоси талии на высоте y (без рук)
  ring(y, model) { const v = V(); let x = 0, z0 = 1e9, z1 = -1e9; model.traverse((m) => { if (!m.isSkinnedMesh || !m.visible) return; const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); if (Math.abs(v.y - y) > 0.035 || Math.abs(v.x) > 0.33) continue; x = Math.max(x, Math.abs(v.x)); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); } });
    return { x, z: (z1 - z0) / 2, cz: (z1 + z0) / 2 - this.hips.position.z }; }
  // волосы выше полей шляпы прижимаются к голове, чтобы не торчать сквозь тулью
  pressHair(hair, c, rad, brim) { const yB = c.y + (brim - 0.3) * this.headK - 0.012, v = V(), M = new THREE.Matrix4(), T = new THREE.Matrix4();
    for (const m of hair) { m.geometry = m.geometry.clone(); const P = m.geometry.attributes.position = m.geometry.attributes.position.clone(), src = new THREE.BufferAttribute(new Float32Array(P.count * 3), 3), SI = m.geometry.attributes.skinIndex; const W0 = [];
      for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, v); W0.push(v.clone().applyMatrix4(m.matrixWorld)); src.setXYZ(i, P.getX(i), P.getY(i), P.getZ(i)); }
      for (let i = 0; i < P.count; i++) { const p = W0[i]; v.fromBufferAttribute(P, i); const up = smooth(seg(p.y, yB - 0.05, yB + 0.01));
        if (up > 0) { const a = Math.atan2(p.x - c.x, (p.z - c.z) / this.headZ), r = Math.hypot(p.x - c.x, (p.z - c.z) / this.headZ), R = rad * 0.86 * Math.sqrt(Math.max(0.05, 1 - Math.pow(clamp((p.y - c.y) / (rad * 1.15)), 2))); const r2 = Math.min(r, lerp(r, R, up)); p.x = c.x + Math.sin(a) * r2; p.z = c.z + Math.cos(a) * r2 * this.headZ; p.y = Math.min(p.y, lerp(p.y, c.y + rad * 1.05, up));
          const b = m.skeleton.bones[SI.getX(i)], bi = m.skeleton.boneInverses[SI.getX(i)]; M.copy(m.matrixWorld).multiply(m.bindMatrixInverse).multiply(T.multiplyMatrices(b.matrixWorld, bi)).multiply(m.bindMatrix).invert(); v.copy(p).applyMatrix4(M); }
        src.setXYZ(i, v.x, v.y, v.z); }
      m.geometry.setAttribute('position', src); } }
  // перенос позы каркаса на скелет; вызывать после pose()/IK/поворота кистей и до камеры, HUD и рендера
  sync() {
    if (!this.group.visible) return; this.group.updateMatrixWorld(true); const gi = wq(this.group).invert(), rel = (n) => gi.clone().multiply(wq(n));
    const h = rel(this.hips), s = rel(this.spine), hd = rel(this.head); const D = { Hips: h, Spine: h.clone().slerp(s, 0.4), Spine1: h.clone().slerp(s, 0.75), Spine2: s, Neck: s.clone().slerp(hd, 0.45), Head: hd };
    for (const [i, n] of [[0, 'Right'], [1, 'Left']]) { D[n + 'Arm'] = rel(this.arms[i]); D[n + 'ForeArm'] = rel(this.elbows[i]); D[n + 'Hand'] = rel(this.hands[i]); D[n + 'UpLeg'] = rel(this.legs[i]); D[n + 'Leg'] = rel(this.knees[i]); D[n + 'Foot'] = rel(this.feet[i]); }
    const W = new Map(); for (const b of this.bones) { const n = b.name.replace('mixamorig', ''); const pq = W.get(b.parent) || this.rootQ; const q = D[n] && this.A[n] ? D[n].multiply(this.A[n]) : pq.clone().multiply(b.userData.restQ); W.set(b, q); b.quaternion.copy(pq.clone().invert().multiply(q)); }
    for (let i = 0; i < 2; i++) { const g = this.grip[i] ?? (this.hands[i].children.some((c) => c.visible && c.isGroup) ? 1.15 : 0.32); for (const f of this.fingers[i]) f.b.quaternion.copy(f.b.userData.restQ).multiply(Q().setFromAxisAngle(f.ax, g * f.w)); }
    const H = this.B.Hips; H.position.copy(H.userData.restP).add(V(0, this.hips.position.y - this.hipH, 0).applyQuaternion(this.rootQ.clone().invert()).divideScalar(this.hipsWS));
    // точки крепления головы и кистей — ровно в реальные кости (позвоночник гнётся по трём суставам, а каркас — по одному)
    this.group.updateMatrixWorld(true); const gs = this.group.getWorldScale(V()).x; const at = wp(this.B.Head).add(this.headOff.clone().multiplyScalar(gs).applyQuaternion(wq(this.head))); this.head.position.copy(this.spine.worldToLocal(at)); this.head.updateMatrixWorld(true);
  }
}

// Ремень с кобурой из duel_models.js (makeGunBelt) — по реальной талии актёра
export function fitBelt(belt, ch) { const w = ch.waist, [ring, buckle] = belt.children; const kx = w.x * 1.03 / 0.245, kz = w.z * 1.05 / 0.186; ring.scale.set(kx, 0.76 * kz, 0.95); ring.position.z = w.cz; buckle.scale.setScalar(0.8); buckle.position.z = w.cz + w.z * 1.05 + 0.028;
  for (const c of belt.children.slice(2)) { if (c === belt.userData.holster) { c.position.x = Math.sign(c.position.x) * (w.x + 0.055); c.position.z = w.cz + 0.01; for (const m of c.children) if (m.geometry?.type === 'TorusGeometry') m.visible = false; /* ремешок на бедре висел в воздухе */ } else { c.position.x *= kx * 1.03; c.position.z = c.position.z * kz * 1.03 + w.cz; } } return belt; }

// ======================================================================================================================
// МИР: фото-фактуры на геометрию стиля 1
// ======================================================================================================================
// средний цвет наборов (линейный) — тонируем так, чтобы средний цвет поверхности совпал с цветом из истории
const AVG = {}; async function avgOf(name, res) { if (AVG[name]) return AVG[name]; const im = new Image(); im.src = `./assets/real/${name}_diff${res ? '_' + res : ''}.jpg`; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 32, 32); const d = g.getImageData(0, 0, 32, 32).data, a = [0, 0, 0], k = new THREE.Color(); for (let i = 0; i < d.length; i += 4) { k.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace); a[0] += k.r; a[1] += k.g; a[2] += k.b; } return (AVG[name] = a.map((v) => v / 1024)); }
// фактура со сниженным контрастом (soft: 1 — исходная, 0 — ровный цвет): без выжженных белых пятен и ряби
const softC = new Map(); function softMap(name, res, soft, avg) { const key = name + res + soft; if (!softC.has(key)) softC.set(key, (async () => { const im = new Image(); im.src = `./assets/real/${name}_diff${res ? '_' + res : ''}.jpg`; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalAlpha = 1 - soft; g.fillStyle = '#' + new THREE.Color().setRGB(...avg).getHexString(); g.fillRect(0, 0, c.width, c.height); return c; })());
  return softC.get(key).then((c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t; }); }
// стекло: в глубине тёмная комната со шторами, поверх — отражение неба
let glassC = null; const glassMat = () => glassC || (glassC = new THREE.MeshStandardMaterial({ roughness: 0.08, metalness: 0.35, envMapIntensity: 0.9, map: canvasTex(512, 512, (g, w, h) => { const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#2c2a2a'); bg.addColorStop(1, '#5a4836'); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.filter = 'blur(3px)';
  for (const s of [0, 1]) for (let i = 0; i < 9; i++) { const x = i * 17, l = 62 + 16 * Math.sin(i * 2.2); g.fillStyle = `hsl(34,28%,${l}%)`; g.beginPath(); const X = (q) => (s ? w - q : q); g.moveTo(X(x), 0); g.lineTo(X(x + 18), 0); g.quadraticCurveTo(X((x + 18) * 0.95), h * 0.5, X((x + 18) * 0.55), h); g.lineTo(X(x * 0.55), h); g.quadraticCurveTo(X(x * 0.95), h * 0.5, X(x), 0); g.fill(); } }) }));
// материал-фактура нужного цвета; keep — доля собственного цвета фотографии (0 — точно цвет tint)
export async function tinted(name, tint, { res = null, normal = 1, keep = 0.15, rough = 1, soft = 0.6 } = {}) { const a = await avgOf(name, res); const m = pbr(name, [1, 1], { res, normalScale: normal, roughness: rough }); const t = new THREE.Color(tint); const l = a[0] * 0.3 + a[1] * 0.59 + a[2] * 0.11, L = t.r * 0.3 + t.g * 0.59 + t.b * 0.11;
  m.color.setRGB(lerp(t.r / a[0], L / l, keep), lerp(t.g / a[1], L / l, keep), lerp(t.b / a[2], L / l, keep));
  m.map = await softMap(name, res, soft, a); return m; }
// UV в метрах по доминирующей оси нормали — фактура не тянется на коробках любого размера
export function metricUV(mesh, tile = 1, turn = false) { const g = mesh.geometry = mesh.geometry.clone(); const P = g.attributes.position, N = g.attributes.normal, uv = new Float32Array(P.count * 2); const sc = mesh.scale; const s0 = ((mesh.id * 0.37) % 1);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i) * sc.x, y = P.getY(i) * sc.y, z = P.getZ(i) * sc.z, ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i)); let u, v; if (ax > ay && ax > az) { u = z; v = y; } else if (ay > az) { u = x; v = z; } else { u = x; v = y; } if (turn) [u, v] = [v, u]; uv[i * 2] = u / tile + s0; uv[i * 2 + 1] = v / tile + s0; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
// Материал истории может подсказать фактуру: material.userData.s5 = { set, tint, tile, res, normal, keep, turn } или { skip: true }.
// Без подсказки: коричневое без текстуры → старое дерево; прочие одноцветные → крашеная поверхность (рельеф штукатурки); металл, стекло, надписи — как есть.
export async function realizeWorld(root, { skip = () => false } = {}) {
  const jobs = []; const cache = new Map(); const hsl = {};
  root.traverse((m) => { if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || skip(m)) return; const M = m.material; if (!M || Array.isArray(M) || !M.isMeshStandardMaterial || M.transparent) return; let r = M.userData.s5; if (r?.skip) return; if (r?.water) { M.color.set(0x2c3f42); M.roughness = 0.12; M.metalness = 0.1; return; }
    if (!r) { if (!M.map && M.roughness < 0.2 && M.metalness > 0.25 && M.color.b > M.color.r) { m.material = glassMat(); return; } // оконное стекло отражает небо
      if (M.map || M.metalness > 0.25 || M.roughness < 0.45 || M.emissiveIntensity > 1) return; M.color.getHSL(hsl); r = hsl.h > 0.03 && hsl.h < 0.13 && hsl.s > 0.2 && hsl.l < 0.45 ? { set: 'weathered_brown_planks', tile: 1.1, keep: 0.25 } : { set: 'painted_plaster_wall', tile: 1.4, normal: 0.7, keep: 0 }; }
    const p = m.geometry.parameters || {}; const tall = r.set === 'weathered_brown_planks' && p.height > Math.max(p.width || 0, p.depth || 0) && (p.width || 9) < 0.4; jobs.push([m, M, r, tall]); });
  for (const [m, M, r, tall] of jobs) { const key = M.uuid; if (!cache.has(key)) cache.set(key, tinted(r.set, r.tint ?? M.color, r)); const n = await cache.get(key); n.side = M.side; m.material = n; if (r.cyl) { m.geometry = m.geometry.clone(); const U = m.geometry.attributes.uv, q = m.geometry.parameters, u = Math.max(1, Math.round((q.radiusTop + q.radiusBottom) * Math.PI / r.tile)); for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * u, U.getY(i) * q.height / r.tile); } else if (r.tile && !r.ownUV) metricUV(m, r.tile, r.turn ?? tall); }
}

// ======================================================================================================================
// СВЕТ И ПОСТОБРАБОТКА
// ======================================================================================================================
const SafeShader = { uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; if (!(c.r == c.r && c.g == c.g && c.b == c.b)) c = vec3(0.0); gl_FragColor = vec4(clamp(c, 0.0, 8.0), 1.0); }' };
// sun/hemi/fill — свет истории стиля 1 (перенастраивается). Возвращает { composer, bloom, blur, grade, focus(d), rim, frame() }
export async function style5Setup({ renderer, scene, cam, W, H, sun, hemi, fill, hideInBokeh = [], fog = [0xd9cdbd, 45, 420] }) {
  await realEnv(renderer, scene, { bg: 'sky_partly_cloudy_2k.hdr', intensity: 1.05, exposure: 0.98 });
  renderer.shadowMap.type = THREE.PCFShadowMap; sun.shadow.radius = 2.6; // мягкий край теней
  scene.fog = new THREE.Fog(...fog); if (hemi) hemi.intensity = 0.55; if (fill) fill.intensity = 0.15; sun.color.set(0xffe9cc); sun.intensity = 3.0; const rim = addRimLight(scene, sun, { intensity: 0.55, color: 0xe4ecff });
  const C = realComposer(renderer, scene, cam, W, H, { hideInBokeh, bloom: [STYLE5.bloom, 0.5, 0.92] }); const ps = C.composer.passes; const iB = ps.indexOf(C.bloom);
  // затенение (GTAO) рисует сцену без прозрачности: карточки волос давали серые треугольники на лбу — волосы в нём не участвуют
  for (const p of ps) if (p.overrideVisibility) { const ov = p.overrideVisibility.bind(p); p.overrideVisibility = () => { ov(); scene.traverse((o) => { if (o.userData.hair) o.visible = false; }); }; }
  C.composer.insertPass(new ShaderPass(SafeShader), iB); const blur = new ShaderPass(WhipShader); blur.enabled = false; C.composer.insertPass(blur, ps.indexOf(C.bloom) + 1);
  const u = C.grade.uniforms; u.sat.value = STYLE5.sat; u.contrast.value = STYLE5.contrast; u.vignette.value = STYLE5.vignette; u.sharpen.value = STYLE5.sharpen; u.clarity.value = STYLE5.clarity; u.grain.value = 0; u.ca.value = 0; for (const k of ['sepia', 'xray']) if (!u[k]) u[k] = { value: 0 };
  return { ...C, blur, rim };
}

// ======================================================================================================================
// СУБТИТРЫ И ПЛАШКИ: «тёмное стекло», белый Montserrat, янтарный акцент; без чёрных обводок, наклонов и мультяшных значков
// ======================================================================================================================
export function cleanHUD(h) { h.clean = true;
  const g = h.g, s = h.s, AM = STYLE5.amber, GL = STYLE5.glass; const font = (S) => { g.font = `800 ${S}px Mont`; try { g.letterSpacing = '0px'; } catch { /* старый Chromium */ } };
  const up = (k) => easeOut(clamp(k)); // мягкое появление: сдвиг снизу + прозрачность, без «пружины»
  const plate = (x, y, w, hh, r, fill, a = 1) => { g.save(); g.globalAlpha *= a; g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 26 * s; g.shadowOffsetY = 8 * s; g.fillStyle = fill; g.beginPath(); g.roundRect(x - w / 2, y - hh / 2, w, hh, r); g.fill(); g.restore(); };
  const put = (str, x, y, S, col) => { font(S); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, x, y + S * 0.045); };
  const fit = (str, S, max) => { font(S); const w = g.measureText(str).width; return w > max ? S * max / w : S; };
  const strip = (str) => str.replace(/[.,!:;]+$/, '');
  h.clean = true;
  h.text = (str, x, y, size, fill = '#fff', { align = 'center', scale = 1, alpha = 1 } = {}) => { if (scale <= 0 || alpha <= 0) return; g.save(); g.globalAlpha = alpha * clamp(scale); g.translate(x, y); font(size); g.textAlign = align; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = size * 0.28; g.shadowOffsetY = size * 0.05; g.fillStyle = fill === '#ffd21f' ? AM : /^#ff5a/i.test(fill) ? '#ff9a80' : fill; g.fillText(str, 0, 0); g.restore(); };
  // субтитр: одно слово; обычное — белое на тёмном стекле, ключевое — тёмное на янтарной плашке
  h.subtitles = (t) => { const p = h.PH.find((q) => t >= q.t && t < q.end); if (!p || !p.words[0]) return; const key = p.words.some((w) => h.KEY.has(w)), str = strip(p.words.join(' ')); const k = up(seg(t, p.t, p.t + 0.1)); const S = fit(str, 74 * s, h.W * 0.8), y = h.H * h.subY + (1 - k) * 14 * s; font(S); const w = g.measureText(str).width + S * 0.9;
    g.save(); g.globalAlpha = 0.35 + 0.65 * k; plate(h.W / 2, y, w, S * 1.5, S * 0.34, key ? AM : GL); put(str, h.W / 2, y, S, key ? '#17130a' : '#ffffff'); g.restore(); };
  // сноска: кольцо на предмете → тонкая линия → плашка с янтарной чертой слева
  h.callout = (str, ax, ay, bx, by, k, { size = 44, color = '#ffd21f' } = {}) => { if (k <= 0) return; const ac = /ffd21f/i.test(color) ? AM : color; const S = fit(str, Math.min(size, 46) * s, h.W * 0.8); font(S); const w = g.measureText(str).width + S * 1.5, hh = S * 1.7; bx = clamp(bx, w / 2 + 36 * s, h.W - w / 2 - 36 * s);
    const rk = smooth(seg(k, 0, 0.3)), lk = smooth(seg(k, 0.15, 0.6)), pk = up(seg(k, 0.45, 0.9)); const ey = by + Math.sign(ay - by) * hh / 2, L = Math.hypot(bx - ax, ey - ay) || 1, R = 15 * s; const x0 = ax + (bx - ax) / L * R, y0 = ay + (ey - ay) / L * R;
    g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 8 * s; g.strokeStyle = '#fff'; g.lineWidth = 3.5 * s; g.globalAlpha = rk; g.beginPath(); g.arc(ax, ay, R * (1.6 - 0.6 * rk), 0, 7); g.stroke(); g.fillStyle = ac; g.beginPath(); g.arc(ax, ay, 5.5 * s, 0, 7); g.fill(); if (lk > 0) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(lerp(x0, bx, lk), lerp(y0, ey, lk)); g.stroke(); } g.restore();
    if (pk > 0) { g.save(); g.globalAlpha = pk; plate(bx, by, w, hh, S * 0.3, GL); g.fillStyle = ac; g.beginPath(); g.roundRect(bx - w / 2 + S * 0.34, by - hh * 0.27, 6 * s, hh * 0.54, 3 * s); g.fill(); put(str, bx + S * 0.16, by, S, '#fff'); g.restore(); } };
  // заголовок сцены: белый/янтарный текст с мягкой тенью
  // под верхними заголовками — мягкое затемнение кадра (один раз за кадр), чтобы текст читался на вывесках и светлом небе
  let dim = 0; const begin0 = h.begin.bind(h); h.begin = () => { dim = 0; begin0(); };
  const dimTop = (y, a) => { if (y > h.H * 0.3 || a <= dim) return; const e = h.H * 0.34, gr = g.createLinearGradient(0, 0, 0, e); const d = (a - dim) * 0.62; gr.addColorStop(0, `rgba(10,12,16,${d})`); gr.addColorStop(0.55, `rgba(10,12,16,${d * 0.75})`); gr.addColorStop(1, 'rgba(10,12,16,0)'); g.save(); g.globalCompositeOperation = 'destination-over'; g.fillStyle = gr; g.fillRect(0, 0, h.W, e); g.restore(); dim = a; };
  h.title = (str, y, k, size = 92, col = '#ffffff', sub = null) => { if (k <= 0) return; dimTop(y, up(k)); const S = fit(str, size * 0.86 * s, h.W * 0.88), a = up(k); h.text(str, h.W / 2, y + (1 - a) * 18 * s, S, col, { alpha: a }); if (sub) h.text(sub, h.W / 2, y + S * 0.95, S * 0.5, '#fff', { alpha: a }); };
  const chip = (str, x, y, k, { bg = GL, fg = '#fff', S = 46 * s } = {}) => { if (k <= 0) return; const a = up(k); S = fit(str, S, h.W * 0.8); font(S); const w = g.measureText(str).width + S * 1.2; x = clamp(x, w / 2 + 30 * s, h.W - w / 2 - 30 * s); g.save(); g.globalAlpha = a; plate(x, y + (1 - a) * 12 * s, w, S * 1.65, S * 0.36, bg); put(str, x, y + (1 - a) * 12 * s, S, fg); g.restore(); return w; };
  h.stamp = (str, k, col, y = 0.3, size = 120) => chip(str, h.W / 2, h.H * y, k * 4, { bg: '#c8372b', S: Math.min(size, 96) * 0.8 * s });
  h.tag = (str, k, col, bg, y = 300) => { font(46 * s); chip(str, 0, y * s, k * 3, {}); };
  h.tag2 = (str, x, y, k) => chip(str, x, y, k * 3, { S: 42 * s });
  // номер эпизода: слева сверху, «ДУЭЛЬ 1 · ЧЕСТНАЯ» одной плашкой
  h.badge = (str, label, t, t0, t1) => { if (t < t0 || t > t1) return; const a = up(seg(t, t0, t0 + 0.3)) * (1 - seg(t, t1 - 0.2, t1)); const S = 38 * s, hh = S * 1.75; font(S); const w1 = g.measureText(str).width + S * 1.1, w2 = label ? g.measureText(label).width + S * 1.2 : 0, x = 44 * s, y = h.H * 0.062; g.save(); g.globalAlpha = a; plate(x + (w1 + w2) / 2, y, w1 + w2, hh, S * 0.36, GL); g.fillStyle = AM; g.beginPath(); g.roundRect(x, y - hh / 2, w1, hh, w2 ? [S * 0.36, 0, 0, S * 0.36] : S * 0.36); g.fill(); put(str, x + w1 / 2, y, S, '#17130a'); if (label) put(label, x + w1 + w2 / 2, y, S, '#fff'); g.restore(); };
  h.step = (n, label, t, t0, t1) => h.badge('ШАГ ' + n, label, t, t0, t1);
  // реплика: светлая плашка с маленьким уголком к говорящему
  h.bubble = (str, x, y, k, tail = -1) => { if (k <= 0) return; const a = up(k * 2), S = 42 * s; font(S); const w = g.measureText(str).width + S * 1.3, hh = S * 1.75; x = clamp(x, w / 2 + 30 * s, h.W - w / 2 - 30 * s); g.save(); g.globalAlpha = a; plate(x, y, w, hh, S * 0.5, 'rgba(255,255,255,0.95)'); g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.moveTo(x + tail * w * 0.1, y + hh / 2 - 1); g.lineTo(x + tail * w * 0.14, y + hh / 2 + 22 * s); g.lineTo(x + tail * w * 0.24, y + hh / 2 - 1); g.closePath(); g.fill(); put(str, x, y, S, '#17191f'); g.restore(); };
  // шкала: подпись + тонкая полоса
  h.meter = (label, x, y, k, v, col) => { if (k <= 0) return; const a = up(k), w = 560 * s, S = 38 * s, hh = 84 * s; g.save(); g.globalAlpha = a; plate(x, y, w, hh, 20 * s, GL); font(S); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(label, x - w / 2 + 28 * s, y + 2 * s); const lw = Math.max(90 * s, g.measureText(label).width + 24 * s), bx = x - w / 2 + 28 * s + lw, bw = w - lw - 56 * s; g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.roundRect(bx, y - 9 * s, bw, 18 * s, 9 * s); g.fill(); g.fillStyle = col; g.beginPath(); g.roundRect(bx, y - 9 * s, Math.max(18 * s, bw * clamp(v)), 18 * s, 9 * s); g.fill(); g.restore(); };
  const mark = (x, y, k, r, col, path) => { if (k <= 0) return; const a = up(k * 2), R = Math.min(r, 46) * s; g.save(); g.globalAlpha = a; plate(x, y, R * 2, R * 2, R, col); g.strokeStyle = '#fff'; g.lineWidth = R * 0.24; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (const pl of path) pl.forEach(([u, v], i) => (i ? g.lineTo(x + u * R, y + v * R) : g.moveTo(x + u * R, y + v * R))); g.stroke(); g.restore(); };
  h.check = (x, y, k, r = 46) => mark(x, y, k, r, '#3f9b57', [[[-0.42, 0.02], [-0.1, 0.34], [0.46, -0.32]]]);
  h.cross = (x, y, k, r = 46) => mark(x, y, k, r, '#c8372b', [[[-0.33, -0.33], [0.33, 0.33]], [[0.33, -0.33], [-0.33, 0.33]]]);
  // мультяшные значки и «БАХ!» в этом стиле не рисуются — удар передают звук, вспышка и камера
  for (const n of ['burst', 'exclaim', 'question', 'sweat', 'dizzy', 'steam', 'speedLines', 'star', 'germ', 'sfxWord']) h[n] = () => {};
  return h;
}
