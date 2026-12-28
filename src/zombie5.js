// ЗОМБИ СТИЛЯ 5 — превращает любого актёра makeActor (модель Mixamo) в зомби: мёртвая кожа с венами, мутные глаза, кровь, рваная грязная одежда.
//   const z = await makeZombie({ model: 'businessman', height: 1.8, scale: 0.85, dye: {...} }, { seed: 1, blood: 1, rot: 1 });
//   в render(t): z.pose({ armR, armL }) → play5(...) → z.face.play(t, ZFACE) → z.sync()
// Всё рисуется в шейдере поверх родных текстур, модель, мимика и анимации не меняются. Пример — src/stories/zombie_test.js.
import * as THREE from 'three';
import { makeActor } from './style5.js';

export const ZFACE = [[-1, { browDown: 0.75, browIn: 0.25, jaw: 0.5, upper: 0.6, lower: 0.45, frown: 0.5, wide: 0.3 }]];
// [кожа, пятна] — линейные цвета
export const ZSKIN = { green: [[0.255, 0.255, 0.18], [0.135, 0.115, 0.085]], grey: [[0.3, 0.29, 0.24], [0.15, 0.115, 0.13]], blue: [[0.235, 0.275, 0.27], [0.12, 0.1, 0.14]] };

const NOISE = `
float zh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float zn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(zh(i),zh(i+vec3(1,0,0)),f.x),mix(zh(i+vec3(0,1,0)),zh(i+vec3(1,1,0)),f.x),f.y),mix(mix(zh(i+vec3(0,0,1)),zh(i+vec3(1,0,1)),f.x),mix(zh(i+vec3(0,1,1)),zh(i+vec3(1,1,1)),f.x),f.y),f.z); }
float zf(vec3 p){ return zn(p)*0.5 + zn(p*2.03+7.1)*0.27 + zn(p*4.1+3.7)*0.15 + zn(p*8.3+1.3)*0.08; }
`;
const FRAG = (kind) => `
{ vec3 q = vB + zSeed * 13.7; vec3 f = vF; vec3 c = diffuseColor.rgb; float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float n1 = zf(q * 9.0), n2 = zf(q * 26.0 + 5.0), n3 = zf(q * 70.0);
  float mx = max(c.r, max(c.g, c.b)), sat = (mx - min(c.r, min(c.g, c.b))) / max(mx, 1e-4);
  float skin = ${kind === 'skin' ? '1.0' : kind === 'mixed' ? 'max(step(-2.0, f.y) * step(f.y, 9.0), smoothstep(0.22, 0.4, sat) * step(c.b, c.g * 1.02) * step(c.g, c.r) * smoothstep(0.02, 0.05, c.r) * step(0.4, vB.y))' : '0.0'};
  // ---- одежда: грязь, протёртые дыры с тёмным краем, пятна крови на груди и рукавах ----
  float low = 1.0 - smoothstep(0.05, 0.75, vB.y);
  vec3 cl = mix(c, vec3(0.085, 0.066, 0.042) * (0.6 + n3), clamp(smoothstep(0.42, 0.72, n1 + low * 0.24) * 0.8, 0.0, 0.85)) * (0.72 + 0.4 * n2);
  float hole = ${kind === 'cloth' ? 'zf(q * vec3(11.0, 7.0, 11.0) + 21.0) + 0.06 * (n3 - 0.5)' : '0.0'};
  // ---- кожа ----
  float tone = clamp(pow(max(y, 0.0) / zMean, 0.7), 0.25, 1.35);
  vec3 sk = mix(zA, zB, smoothstep(0.42, 0.68, n1) * 0.75) * tone * (0.8 + 0.4 * n3); sk = mix(sk, vec3(0.2, 0.075, 0.085), smoothstep(0.52, 0.72, n2) * 0.4);
  float ve = abs(zf(q * 17.0 + n2 * 0.7) - 0.47), vm = smoothstep(0.42, 0.58, zf(q * 6.0 + 9.0)); sk = mix(sk, vec3(0.045, 0.05, 0.075), (1.0 - smoothstep(0.003, 0.016, ve)) * vm * 0.62);
  float wet = 0.0;
  if (f.y < 9.0) { float ax = abs(f.x); vec2 e = vec2((ax - 0.5) / 0.42, (f.y + 0.05) / 0.36);
    float front = smoothstep(-0.7, -0.1, f.z);
    sk *= mix(1.0, 0.27, (1.0 - smoothstep(0.35, 1.25, length(e) + (n2 - 0.5) * 0.5)) * front);                        // провалившиеся глазницы
    sk = mix(sk, vec3(0.13, 0.03, 0.03), (1.0 - smoothstep(0.32, 0.62, length(e))) * 0.55 * front);
    sk *= mix(1.0, 0.55, (1.0 - smoothstep(0.1, 0.42, length(vec2((ax - 0.85) * 1.1, f.y + 0.95)))) * front);              // впалые щёки
    float w = length(vec2((f.x * zSide - 0.72) * 1.15, (f.y + 0.72) * 0.85)) + (n2 - 0.5) * 0.42 + (n3 - 0.5) * 0.1;       // рана на щеке
    float wo = (1.0 - smoothstep(0.17, 0.23, w)) * step(-0.3, f.z) * zBlood; sk = mix(sk, vec3(0.05, 0.006, 0.006), (1.0 - smoothstep(0.2, 0.36, w)) * 0.8 * step(-0.3, f.z) * zBlood); sk = mix(sk, mix(vec3(0.05, 0.004, 0.004), vec3(0.17, 0.028, 0.02), smoothstep(0.35, 0.65, n3)), wo); wet = max(wet, wo);
    float dr = zn(vec3(f.x * 9.0 + zSeed, f.y * 0.5, 2.0)), len = 0.12 + 1.3 * dr * dr, my = zMouth - f.y;                     // кровь вокруг рта, потёки по подбородку
    float bl = (1.0 - smoothstep(0.38, 0.62, ax + (n2 - 0.5) * 0.35)) * smoothstep(-0.26, -0.1, my + (n2 - 0.5) * 0.3) * (1.0 - smoothstep(len, len + 0.12, my)) * step(-0.2, f.z) * zBlood;
    sk = mix(sk, mix(vec3(0.04, 0.003, 0.003), vec3(0.12, 0.008, 0.006), n3), bl * 0.92); wet = max(wet, bl); }
  float ha = smoothstep(0.62, 0.72, abs(vB.x) / zArm) * zBlood; float hb = ha * smoothstep(0.42, 0.52, zf(q * 14.0 + 3.0)); sk = mix(sk, vec3(0.06, 0.006, 0.005), hb * 0.85);  // руки в крови
  c = mix(cl, sk, skin);
  if (skin < 0.5) { float h = smoothstep(0.7, 0.715, hole); c = mix(c, vec3(0.018, 0.014, 0.011), smoothstep(0.672, 0.698, hole)); c = mix(c, mix(zA, vec3(0.16, 0.02, 0.016), smoothstep(0.4, 0.6, n2)) * (0.45 + 0.5 * n3), h);
    float ch = (1.0 - smoothstep(0.02, 0.24, abs(vB.x + (n1 - 0.5) * 0.25))) * smoothstep(0.85, 1.3, vB.y) * step(0.0, vB.z); float sp = smoothstep(0.66, 0.73, zf(q * 12.0 + 40.0) + ch * 0.17 + (n3 - 0.5) * 0.12) * zBlood; c = mix(c, vec3(0.042, 0.005, 0.004) * (0.5 + 0.9 * n3), sp * 0.92); wet = max(wet, sp * 0.4); }
  // ---- глаза: мутные, с точкой зрачка и красными прожилками ----
  if (vE.z > 0.5) { float r = length(vE.xy); vec3 ey = mix(vec3(0.4, 0.36, 0.24), vec3(0.4, 0.09, 0.06), smoothstep(0.1, 0.24, r) * (0.35 + 0.65 * smoothstep(0.4, 0.6, n3)));
    ey = mix(vec3(0.33, 0.35, 0.28), ey, smoothstep(0.095, 0.115, r)); ey *= mix(0.45, 1.0, smoothstep(0.0, 0.014, abs(r - 0.104))); ey = mix(vec3(0.02), ey, smoothstep(0.022, 0.034, r)); c = ey; wet = 0.8; }
  diffuseColor.rgb = c; zWet = wet; }`;

let uid = 0;
export function zombify(ch, o = {}) {
  const { seed = 1, blood = 1, skin = 'green', rot = 1 } = o, [ca, cb] = ZSKIN[skin], A = ch.face?.A, meshes = [], v = new THREE.Vector3(); ch.model.traverse((m) => { if (m.isSkinnedMesh) meshes.push(m); });
  // исходная поза в метрах: по ней ложатся пятна, поэтому они не плывут по телу при движении
  const saved = ch.bones.map((b) => [b, b.quaternion.clone(), b.position.clone()]); for (const b of ch.bones) { b.quaternion.copy(b.userData.restQ); b.position.copy(b.userData.restP); } ch.group.updateMatrixWorld(true); for (const m of meshes) m.skeleton.update();
  const inv = ch.group.matrixWorld.clone().invert(); const hand = v.setFromMatrixPosition(ch.B.LeftHand.matrixWorld).applyMatrix4(inv).x, arm = Math.abs(hand) / 0.72; const S = ch.S;
  for (const m of meshes) { if (m.name === 'mouthDark5') continue; const mats = [].concat(m.material), nm = m.name + ' ' + mats.map((q) => q.name).join(' '); if (/eyelash/i.test(nm)) continue; const g = m.geometry, n = g.attributes.position.count;
    const isHair = m.userData.hair || m.userData.tip || /hair/i.test(nm); if (isHair) continue;
    const aB = new Float32Array(n * 3), aF = new Float32Array(n * 3).fill(99), aE = new Float32Array(n * 3); for (let i = 0; i < n; i++) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).applyMatrix4(inv).multiplyScalar(S); v.toArray(aB, i * 3); }
    const p = A?.parts.find((q) => q.n === n && q.name.replace(/_\d+$/, '') === m.name.replace(/_\d+$/, '')); let k = 0;
    if (p) { k = Math.cbrt(Math.abs(p.toLocal.determinant())); for (let i = 0; i < n; i++) if (p.F[i * 3 + 1] > -3.2 && p.hw[i] > 0.02) for (let c = 0; c < 3; c++) aF[i * 3 + c] = p.F[i * 3 + c];
      for (const e of A.E) if (e.p === p) for (let i = 0; i < n; i++) if (p.comp[i] === e.comp) { aE[i * 3] = p.F[i * 3] - e.c[0]; aE[i * 3 + 1] = p.F[i * 3 + 1] - e.c[1]; aE[i * 3 + 2] = 1; } }
    g.setAttribute('aB', new THREE.BufferAttribute(aB, 3)); g.setAttribute('aF', new THREE.BufferAttribute(aF, 3)); g.setAttribute('aE', new THREE.BufferAttribute(aE, 3));
    const single = o.mixed ?? !meshes.some((q) => /suit|shirt|top|pants|bottom|cloth/i.test(q.name)); const kind = /body|eyes/i.test(m.name) ? (single ? 'mixed' : 'skin') : 'cloth';
    const conv = (M0) => { const M = M0.clone(); M.onBeforeCompile = M0.onBeforeCompile; M.name = M0.name; const f0 = M0.onBeforeCompile, key = M0.customProgramCacheKey.call(M0) + '|zombie' + kind + (o.debug ? uid++ : '');
      const U = { zA: { value: new THREE.Vector3(...ca) }, zB: { value: new THREE.Vector3(...cb) }, zSeed: { value: seed }, zSide: { value: seed % 2 ? 1 : -1 }, zBlood: { value: blood }, zMean: { value: o.mean ?? 0.36 }, zMouth: { value: A ? A.seamY : -1.1 }, zArm: { value: arm * S }, zK: { value: k * rot } };
      M.onBeforeCompile = function (sh, r) { f0.call(this, sh, r); Object.assign(sh.uniforms, U);
        sh.vertexShader = 'attribute vec3 aB, aF, aE; varying vec3 vB, vF, vE; uniform float zK;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          vB = aB; vF = aF; vE = aE; if (aF.y < 9.0 && aE.z < 0.5) { float ax = abs(aF.x); float d = 0.12 * exp(-(pow(ax - 0.88, 2.0) + pow(aF.y + 0.98, 2.0)) / 0.07) * smoothstep(-0.7, -0.2, aF.z) + 0.05 * exp(-(pow(ax - 0.95, 2.0) + pow(aF.y - 0.35, 2.0)) / 0.05); transformed -= normalize(objectNormal) * d * zK; }`);
        sh.fragmentShader = 'varying vec3 vB, vF, vE; uniform vec3 zA, zB; uniform float zSeed, zSide, zBlood, zMean, zMouth, zArm; float zWet = 0.0;\n' + NOISE + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG(kind)).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.28, zWet);'); };
      M.customProgramCacheKey = () => key; M.needsUpdate = true; return M; };
    m.material = Array.isArray(m.material) ? mats.map(conv) : conv(mats[0]); }
  for (const [b, q, p] of saved) { b.quaternion.copy(q); b.position.copy(p); } ch.group.updateMatrixWorld(true); ch.zombie = { seed }; return ch;
}
export async function makeZombie(o = {}, z = {}) { return zombify(await makeActor({ hair: '#2b2620', ...o }), z); }
