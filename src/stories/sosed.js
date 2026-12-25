// «Наглый сосед» — plasticine satire, 9:16, 30 fps. Times = voice-over times (audio/sosed_voice.mp3).
// Sets are far apart in one scene (see O); only the current one is visible (setAt). YARD: panel house facade at z = -11 facing +z, parking
// spots №5…№10 along x (№7 = hero's, centre x = 0; №8 at x = 3 stays free the whole film), driving lane z = 0…9, plaza with stage at x = -16.
// Hook (0–4.1): the neighbour drifts into spot №7, then «простое решение» — tanks, jets and UFOs around one tiny car, VHS rewind.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import * as TX from '../tex.js';
import { putHat, makeSoftHighlights, makeStar, makeSmoothHair } from '../style1.js';
import { SosedHUD } from './sosed_hud.js';
import { puffTex, makeFamilyCar } from './train_models.js';
import { makeTree, makeBench } from './tornado_models.js';
import { makeCone } from './plane_models.js';
import * as M from './sosed_models.js';
import * as DT_ from './sosed_detail.js';
import * as WR from './sosed_wear.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { addCrisp, sharpenTextures } from '../blocky.js';
const { V3, sm, metal, box, cyl, shadowAll } = M;

export const DURATION = 83.3;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = QS.has('st') ? +QS.get('st') : null;
const O = { yard: [0, 0, 0], office: [300, 0, 0], red: [340, 0, 0], blue: [380, 0, 0], dist: [0, 0, 700], globe: [700, 0, 0], council: [0, 0, -900] };
const SETS = [[0, 'yard'], [12.54, 'office'], [15.84, 'yard'], [22.52, 'dist'], [26.86, 'yard'], [30.0, 'office'], [33.62, 'yard'], [37.3, 'red'], [42.5, 'yard'], [44.2, 'blue'], [46.94, 'globe'], [53.5, 'yard'], [55.5, 'globe'], [57.6, 'yard'], [69.24, 'council'], [73.76, 'yard']];
const setAt = (t) => { let s = 'yard'; for (const [a, n] of SETS) if (t >= a - 1e-4) s = n; return s; };
const R = 6; // globe radius
const TEASE = 2.6, REW = 3.95;

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.32 }, grain: { value: 0.02 }, sat: { value: 1.12 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 }, sepia: { value: 0 }, xray: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs, sepia, xray; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      if (sepia > 0.0) { float l2 = dot(c, vec3(0.299,0.587,0.114)); vec3 sp = vec3(l2 * 1.08 + 0.04, l2 * 0.9 + 0.02, l2 * 0.68); c = mix(c, sp, sepia); }
      vec2 d = vUv-0.5; c *= mix(1.0-vignette - sepia * 0.15, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs * 0.08 + sepia * 0.03);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera keys: [t, pos, target, fov, ease, focus]  (coordinates are local to the set) ----------
const CK0 = [
  // ===== hook =====
  [0.0, [-0.5, 0.95, -9.3], [0.35, 1.05, -2], 66, 'cut'], [0.5, [-0.4, 1.2, -9.95], [-0.42, 1.1, -3], 67], [1.04, [-0.4, 1.4, -10.1], [-0.55, 1.15, -4], 66],
  [1.05, [1.35, 1.35, 1.0], [0.5, 1.56, -1.9], 40, 'cut', 'N'], [1.99, [0.95, 1.45, 0.35], [0.5, 1.68, -1.9], 38, null, 'N'],
  [2.0, [-1.6, 1.5, 1.0], [-2.4, 1.5, -0.9], 40, 'cut', 'H'], [2.58, [-1.95, 1.55, 0.45], [-2.4, 1.52, -0.9], 38, null, 'H'],
  [2.6, [0.6, 1.5, 2.4], [0, 1.2, -4], 46, 'cut'], [3.25, [0.0, 6.2, 17.5], [0, 3.3, -3], 60, 'whip'], [4.18, [0.0, 7.0, 19.5], [0, 3.8, -3], 60],
  // ===== committee / voters =====
  [4.2, [-15.3, 1.75, 4.2], [-16.95, 1.5, -4], 42, 'cut'], [5.3, [-16.2, 1.7, 3.7], [-16.95, 1.5, -4], 41], [6.14, [-16.4, 1.7, 3.2], [-16.9, 1.5, -4], 41],
  [6.2, [-7.9, 1.65, -3.9], [-8.55, 1.1, -9.6], 46, 'cut'], [8.86, [-9.0, 1.6, -4.3], [-8.6, 1.15, -9.6], 46],
  // ===== election =====
  [8.88, [-16.0, 3.0, 6.0], [-16.0, 2.0, -4], 46, 'cut'], [9.95, [-16.0, 2.8, 5.0], [-16.0, 2.05, -4], 45], [10.06, [-15.1, 2.3, -0.7], [-16, 2.15, -4.3], 46, 'cut', 'H'], [12.52, [-15.6, 2.5, 0.9], [-16, 2.35, -4.3], 48, null, 'H'],
  // ===== office =====
  [12.54, [0.3, 1.6, 1.6], [0, 1.45, -2.1], 42, 'cut', 'H'], [13.3, [0.0, 2.0, 5.2], [0, 1.7, -2.0], 54], [15.82, [-0.3, 2.2, 6.2], [0, 1.9, -1.8], 55],
  // ===== opposition =====
  [15.84, [1.0, 1.5, 2.0], [0.35, 1.45, -2.1], 42, 'cut', 'N'], [17.4, [0.65, 1.5, 0.9], [0.35, 1.5, -2.1], 38, null, 'N'], [17.98, [0.1, 1.5, 1.8], [0.35, 1.5, -2.1], 44, null, 'N'],
  [18.0, [1.6, 1.0, 5.6], [0.4, 2.45, -4.3], 46, 'cut'], [20.34, [2.6, 1.3, 6.4], [0.4, 2.5, -4.3], 47],
  [20.38, [0.6, 2.2, 7.5], [0, 4.5, -11], 56, 'cut'], [22.5, [0, 5.5, 13.5], [0, 6.4, -11], 62],
  // ===== integration =====
  [22.52, [7, 33, 46], [0, 6, 0], 42, 'cut'], [24.6, [0, 58, 66], [0, 2, 0], 48], [26.84, [-10, 78, 88], [0, 0, 0], 50],
  [26.86, [-15.0, 1.9, -1.3], [-16, 2.0, -4.2], 46, 'cut', 'H'], [27.9, [-14.9, 1.8, 0.0], [-15.6, 2.4, -4.2], 50], [28.5, [-13.4, 1.6, 6.0], [-13.5, 3.4, -4.2], 60, null], [29.98, [-12.8, 1.6, 7.4], [-12.95, 3.7, -4.2], 60],
  // ===== constitution, government =====
  [30.0, [0.02, 3.15, -0.35], [0.02, 0.88, -1.1], 48, 'cut'], [31.96, [0.12, 2.65, -0.5], [0.12, 0.88, -1.1], 47],
  [31.98, [-0.5, 1.9, 5.4], [0, 1.75, -1.8], 56, 'cut'], [33.6, [0.4, 2.0, 5.9], [0, 1.8, -1.8], 56],
  // ===== diplomacy =====
  [33.62, [-15.9, 1.55, 4.4], [-16, 1.4, -1], 42, 'cut'], [37.28, [-16.1, 1.55, 3.9], [-16, 1.4, -1], 41],
  // ===== the pact =====
  [37.3, [0.9, 1.6, 1.0], [0, 1.6, -2.1], 40, 'cut', 'N'], [39.5, [0.35, 1.6, 0.2], [0, 1.6, -2.1], 36, null, 'N'],
  [39.52, [-0.6, 2.1, 5.6], [0, 1.7, -1.9], 57, 'cut'], [40.94, [-0.1, 1.9, 5.0], [0, 1.65, -1.9], 57],
  [40.96, [0.0, 2.9, -0.4], [0, 0.84, -1.12], 46, 'cut'], [42.48, [0.0, 2.7, -0.45], [0, 0.84, -1.12], 45],
  [42.5, [0.5, 3.3, -10.5], [0.2, 2.35, -4.0], 62, 'cut'], [44.18, [-0.2, 3.7, -10.75], [0.2, 2.5, -4.0], 64],
  // ===== NATO =====
  [44.2, [-0.6, 1.8, 4.6], [0, 1.9, -1.9], 54, 'cut', 'H'], [46.1, [0.2, 1.8, 3.8], [0, 1.9, -1.9], 52, null, 'H'], [46.92, [0.2, 1.8, 3.3], [0, 1.85, -1.9], 46, null, 'H'],
  // ===== globe =====
  [46.94, [2.2, 7.6, 6.6], [0, 6.75, 0], 44, 'cut'], [48.6, [1.4, 8.6, 9.0], [0, 6.2, 0], 48], [49.6, [0.4, 10.4, 13.5], [0, 4.0, 0], 52], [53.48, [-1.5, 11.0, 17.5], [0, 2.6, 0], 54],
  // ===== standoff =====
  [53.5, [-0.6, 1.75, 4.6], [0, 1.55, 1.0], 38, 'cut'], [54.4, [0.1, 1.7, 5.4], [0, 1.5, 1.0], 42], [55.48, [0.3, 2.3, 10.5], [0, 1.9, 0.5], 50],
  [55.5, [0, 8.6, 11.0], [0, 7.0, 0], 50, 'cut'], [57.58, [2.5, 11.5, 20], [0, 2.4, 0], 54],
  // ===== years later =====
  [57.6, [-15.0, 2.0, -0.9], [-16, 2.35, -4.2], 42, 'cut', 'H'], [59.22, [-15.4, 2.1, -1.5], [-16, 2.4, -4.2], 40, null, 'H'],
  [59.24, [-10.6, 0.9, 7.6], [-17, 1.35, 3.0], 48, 'cut'], [60.8, [-11.4, 1.0, 7.4], [-17, 1.4, 3.0], 48], [61.3, [-13.2, 5.2, 12.5], [-16, 2.4, -1], 54, null], [62.74, [-14.4, 5.8, 13.5], [-16, 3.0, -1], 56],
  // ===== aliens =====
  [62.76, [-15.2, 2.0, -1.9], [-16, 2.45, -4.2], 42, 'cut', 'H'], [64.6, [-15.5, 1.75, -2.3], [-16, 2.55, -4.2], 42, null, 'H'],
  [64.62, [-12.0, 1.2, -3.6], [-16, 5.2, 1.0], 60, 'cut'], [66.35, [-9.6, 1.9, -0.8], [-16, 3.0, 0.0], 56],
  [66.4, [-8.7, 1.6, -0.35], [-16, 1.45, -0.35], 42, 'cut'], [68.6, [-9.0, 1.6, -0.35], [-16, 1.45, -0.35], 41], [69.22, [-8.6, 1.4, -0.35], [-16, 4.4, -0.35], 54],
  // ===== council =====
  [69.24, [1.8, 3.6, 9.4], [0, 2.6, -4], 58, 'cut'], [70.72, [0.8, 3.0, 7.0], [0, 2.5, -4], 57],
  [70.74, [-0.95, 1.85, -2.2], [0, 1.7, 0.55], 44, 'cut', 'H'], [71.98, [-0.6, 1.85, -1.7], [0, 1.7, 0.55], 43, null, 'H'],
  [72.0, [-1.6, 3.4, 3.2], [-0.8, 2.3, -5.6], 62, 'cut'], [73.74, [1.4, 3.5, 2.6], [0.8, 2.3, -5.6], 62],
  // ===== victory =====
  [73.76, [-0.4, 1.3, 8.6], [0, 4.4, -4], 66, 'cut'], [74.9, [-0.2, 1.4, 7.4], [0.1, 3.5, -4], 66], [75.3, [0.9, 1.6, 3.6], [1.5, 1.85, -1.5], 48, 'whip', 'N'], [76.62, [1.1, 1.6, 3.0], [1.5, 1.85, -1.5], 47, null, 'N'],
  // ===== home =====
  [76.64, [0.4, 1.3, -1.4], [-0.6, 1.5, 2.6], 48, 'cut', 'H'], [77.7, [0.2, 1.55, -0.9], [-0.6, 1.5, 1.6], 42, null, 'H'], [78.4, [-0.1, 1.6, -0.2], [-0.6, 1.5, 1.3], 40, null, 'H'],
  [78.42, [-1.3, 3.1, 4.4], [0.0, 0.5, -4.6], 50, 'cut'], [79.2, [-0.9, 3.0, 3.6], [0.3, 0.5, -4.6], 50], [80.1, [2.0, 2.3, 3.6], [2.9, 1.1, -4.2], 54], [80.93, [2.3, 2.1, 3.2], [3.1, 1.15, -4.2], 53],
  [80.95, [-0.2, 1.6, -1.1], [-0.6, 1.5, 1.3], 40, 'cut', 'H'], [81.6, [-0.3, 1.6, -0.8], [-0.6, 1.5, 1.3], 39, null, 'H'], [83.4, [0.2, 3.0, -8.4], [-0.6, 3.3, 1.6], 58],
];
const CK = CK0.map(([t, p, g, ...r]) => { const o = O[setAt(t)]; const a = (v) => v.map((x, i) => x + o[i]); return [t, a(p), a(g), ...r]; });
function makeCam(resolve) {
  return (ct) => {
    const ev = (v) => (typeof v === 'string' ? resolve[v](ct) : v);
    let i = 0; while (i < CK.length - 1 && CK[i + 1][0] <= ct) i++;
    const a = CK[i], b = CK[i + 1];
    // focus (6th field): the subject of the shot is kept exactly in the horizontal centre — the camera path stays, only the aim turns
    const aim = (p, tg, key = a) => { const f = key && key[5] && resolve.focus ? resolve.focus(key[5]) : null; if (!f) return tg; const dx = tg[0] - p[0], dz = tg[2] - p[2], d = Math.hypot(dx, dz); const fx = f[0] - p[0], fz = f[2] - p[2], fd = Math.hypot(fx, fz) || 1; return [p[0] + fx / fd * d, tg[1], p[2] + fz / fd * d]; };
    if (!b || b[4] === 'cut') { const p = ev(a[1]); return [p, aim(p, ev(a[2])), a[3]]; }
    const u = clamp((ct - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
    const pa = ev(a[1]), ta = ev(a[2]), pb = ev(b[1]), tb = ev(b[2]);
    const p = pa.map((v, j) => lerp(v, pb[j], k)), tg = ta.map((v, j) => lerp(v, tb[j], k));
    const tgA = aim(p, tg); return [p, b[4] === 'whip' ? tgA.map((v, j) => lerp(v, aim(p, tg, b)[j], k)) : tgA, lerp(a[3], b[3], k)];
  };
}
const isWhip = (t) => { let i = 0; while (i < CK.length - 1 && CK[i + 1][0] <= t) i++; return CK[i + 1]?.[4] === 'whip'; };
const isCutNear = (t) => CK.some((k) => k[4] === 'cut' && Math.abs(t - k[0]) < 0.034);

// ---------- two-bone IK (from dog.js) ----------
const _m4 = new THREE.Matrix4(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
function ik2(upper, lower, l1, l2, target, pole, bend) {
  const par = upper.parent; par.updateMatrixWorld(true); const inv = _m4.copy(par.matrixWorld).invert();
  const Tt = target.clone().applyMatrix4(inv), P = pole.clone().applyMatrix4(inv), O = upper.position.clone();
  const dv = Tt.sub(O); let d = dv.length(); const n = dv.normalize(); d = clamp(d, Math.abs(l1 - l2) + 0.02, l1 + l2 - 0.003);
  const pp = P.sub(O); pp.sub(n.clone().multiplyScalar(pp.dot(n))); if (pp.lengthSq() < 1e-8) pp.set(0, 0, 1); pp.normalize();
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const u = n.clone().multiplyScalar(Math.cos(a)).add(pp.clone().multiplyScalar(Math.sin(a)));
  const E = u.clone().multiplyScalar(l1); const f = n.clone().multiplyScalar(d).sub(E).normalize();
  const Y = u.clone().negate(); const Z = f.clone().sub(u.clone().multiplyScalar(f.dot(u))); if (Z.lengthSq() < 1e-8) Z.copy(pp).negate(); Z.normalize(); if (bend < 0) Z.negate();
  const X = new THREE.Vector3().crossVectors(Y, Z);
  upper.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  const ang = Math.acos(clamp(f.dot(u), -1, 1)); lower.rotation.set(bend > 0 ? -ang : ang, 0, 0);
}

const BROW = { angry: 'worried', worried: 'angry' }; // char3d.js draws these two the other way round
const talk = (t) => (Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
const IDLE = { armR: [0.05, 0.12, 0], armL: [0.05, 0.12, 0], elbowR: 0.25, elbowL: 0.25, legR: [0.03, 0.07], legL: [-0.03, 0.07] };
const cheer = (t, i, a = 1) => { const c = Math.sin(t * 9 + i * 1.7) * 0.5 + 0.5; return { ...IDLE, armR: [lerp(0.05, 2.6 + c * 0.3, a), 0.3, 0], armL: [lerp(0.05, 2.9 - c * 0.3, a), 0.3, 0], elbowR: 0.3, elbowL: 0.3, hipY: Math.abs(Math.sin(t * 9 + i)) * 0.05 * a }; };
const clap = (t, i) => { const c = Math.abs(Math.sin(t * 10 + i)); return { ...IDLE, armR: [1.05, -0.12 - c * 0.12 + 0.2, 0.35], armL: [1.05, -0.12 - c * 0.12 + 0.2, -0.35], elbowR: 1.1, elbowL: 1.1 }; };
const SALUTE = { armR: [1.35, 1.0, 0], elbowR: 2.25 };

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe4f4, 70, 420);
  const cam = new THREE.PerspectiveCamera(40, W / Hh, 0.1, 2000); const camPrev = cam.clone(); scene.add(cam);
  const skyU = { top: { value: new THREE.Color(0x4a90d8) }, hor: { value: new THREE.Color(0xf4dcb0) }, sunDir: { value: V3(1, 0.3, 0.4).normalize() }, sunCol: { value: new THREE.Color(0xfff0c0) }, night: { value: 0 } };
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor, sunDir, sunCol; uniform float night; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.5+0.06,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.65));
        float sd = max(dot(vP, normalize(sunDir)), 0.0); c += sunCol * (pow(sd, 400.0) * 1.2 + pow(sd, 12.0) * 0.25);
        vec2 q = vP.xz/(vP.y+0.25)*1.6; float cl = fbm(q + vec2(0.0, 3.0)); c = mix(c, mix(vec3(1.0,0.97,0.92), hor, 0.25), smoothstep(0.55,0.82,cl)*smoothstep(0.02,0.3,vP.y)*0.5*(1.0-night));
        float st = step(0.9985, n(floor(vP.xz/(vP.y+0.3)*260.0))) * smoothstep(0.05, 0.3, vP.y); c += vec3(st) * night;
        gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), skyMat));
  const skyMesh = scene.children[scene.children.length - 1];
  const hemi = new THREE.HemisphereLight(0xeef4ff, 0xa89878, 1.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d4, 2.6); scene.add(sun, sun.target); sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { near: 1, far: 120 });
  const fill = new THREE.DirectionalLight(0xdce8ff, 0.7); scene.add(fill, fill.target);
  let shE = 0; const shadowExt = (e) => { if (e === shE) return; shE = e; Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e }); sun.shadow.camera.updateProjectionMatrix(); };
  const S = {}; for (const k in O) { S[k] = new THREE.Group(); S[k].position.set(...O[k]); scene.add(S[k]); }
  const add = (set, o, x = 0, y = 0, z = 0, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; S[set].add(o); return o; };

  // ---------- YARD ----------
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const plane = (set, w, d, tex, rep, x, y, z, extra = {}) => { const g = new THREE.PlaneGeometry(w, d, Math.min(120, Math.ceil(w / 8)), Math.min(120, Math.ceil(d / 8))); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, ...extra })); if (tex) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(w / rep, d / rep); tex.anisotropy = aniso; } m.receiveShadow = true; return add(set, m, x, y, z); };
  const asphT = (seed) => canvasTex(1024, 1024, (g, w, h) => { const r = rng(seed); g.fillStyle = '#6c7078'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { const v = 70 + r() * 90; g.fillStyle = `rgba(${v},${v},${v + 6},0.35)`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); } for (let i = 0; i < 16; i++) { const x = r() * w, y = r() * h, q = 60 + r() * 130; const gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, r() > 0.5 ? 'rgba(40,42,48,0.22)' : 'rgba(170,172,176,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - q, y - q, q * 2, q * 2); } });
  const grassT = () => TX.grass(8).map; const tileT = (a, b) => canvasTex(512, 512, (g, w, h) => { const r = rng(6); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * w / 4, j * h / 4, w / 4, h / 4); g.strokeStyle = 'rgba(70,60,50,0.55)'; g.lineWidth = 4; g.strokeRect(i * w / 4, j * h / 4, w / 4, h / 4); } for (let i = 0; i < 4000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)'; g.fillRect(r() * w, r() * h, 3, 3); } });
  plane('yard', 1200, 1200, grassT(), 5, 0, -0.06, 0); plane('yard', 80, 32, asphT(3), 7, 0, 0, 5); plane('yard', 14, 10, tileT('#d8c0a0', '#c8a888'), 3, -16, 0.025, -2.5);
  { const sw = new THREE.Mesh(new THREE.BoxGeometry(60, 0.24, 3.4), new THREE.MeshStandardMaterial({ map: (() => { const t = tileT('#c8c4bc', '#bab6ae'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(24, 1.4); return t; })(), roughness: 0.95 })); sw.receiveShadow = true; add('yard', sw, 0, 0, -9.3); const cb = new THREE.Mesh(new THREE.BoxGeometry(60, 0.28, 0.16), sm(0xe4e0d8, { roughness: 0.9 })); cb.receiveShadow = true; add('yard', cb, 0, 0, -7.6); }
  const lawnX = 24; { const l = new THREE.Mesh(new THREE.BoxGeometry(18, 0.16, 9), new THREE.MeshStandardMaterial({ map: (() => { const t = grassT(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2); return t; })(), roughness: 1 })); l.receiveShadow = true; add('yard', l, lawnX, 0, -2.5); }
  const house = add('yard', M.makePanelHouse(4), 0, 0, -11);
  add('yard', M.makePanelHouse(3, 0xf4dcc8, { balc: ['#5aa8c8', '#f2c24a', '#7ac0a0'], ents: false }), -19, 0, 34, Math.PI); add('yard', M.makePanelHouse(3, 0xd8e4ec, { balc: ['#e87a4a', '#c86a8a', '#f2c24a'], ents: false }), 19, 0, 34, Math.PI);
  add('yard', M.makePanelHouse(2, 0xe4ecd4, { ents: false }), -46, 0, 8, Math.PI / 2); add('yard', M.makePanelHouse(2, 0xf0dcd8, { ents: false }), 46, 0, 8, -Math.PI / 2);
  add('yard', M.makeLot());
  [[18, -1, 4.6], [21, -5, 5.2], [26, -2, 4.4], [30, -5, 5.0], [-26, -6, 5.2], [-28, -1, 4.6], [-26, 4, 4.8], [-12, 25, 5], [-2, 25.5, 4.6], [9, 25, 5.2], [22, 25, 4.8], [-24, 25, 5]].forEach(([x, z, h], i) => { const t = makeTree(h, i + 2, [0x58a83e, 0x6ab84a, 0x4a9a3c][i % 3]); add('yard', t, x, 0, z, i); });
  const bushes = []; [[16.5, 0.5], [23, 0.8], [28.5, 0.4], [-24, -8], [-20.5, -9.9], [13.4, -9.9], [0, -9.95], [3, -9.95]].forEach(([x, z], i) => bushes[i] = add('yard', DT_.softBush(i + 3, i > 3 ? 0.8 : 1.5), x, Math.abs(z) > 8 && x > -22 ? 0.1 : 0.03, z, i));
  { const b = add('yard', makeBench(0xc87a3a), -9.0, 0.12, -9.9); void b; add('yard', makeBench(0xc87a3a), 9.6, 0.12, -9.9); }
  { const bd = new THREE.Group(); for (const s of [-1, 1]) cyl(bd, 0.04, 0.04, 2.2, metal(0x8a9098), s * 0.75, 1.1, 0, 10); const p = M.plaque(['ОБЪЯВЛЕНИЕ', 'ПОДПИШИСЬ', 'на соседа'], 1.4, 0.95, '#fff6d8', '#7a1e12', '#d8302a'); p.position.set(0, 1.62, 0.07); bd.add(p); add('yard', bd, -3.0, 0.12, -9.6); }
  const YD = DT_.yardDetails(S.yard);
  // cars
  const carAt = (c, x, z, yaw, y = 0) => { c.position.set(x, y, z); c.rotation.set(0, yaw, 0); c.visible = true; };
  const mkCar = (col) => { const c = makeFamilyCar(col); DT_.carDetails(c, { sticker: col === 0xe02a20, dice: col === 0xe02a20 }); S.yard.add(c); return c; };
  const redCar = mkCar(0xe02a20), heroCar = mkCar(0xf2b21f); [[5, 0x3a7ac8], [6, 0xe8ecec], [9, 0x3aa86a], [10, 0x8a5ac8]].forEach(([n, c]) => carAt(mkCar(c), M.spotX(n), M.LOTZ, Math.PI / 2));

  // ---------- stage props of the yard ----------
  const H = []; // hidden at the start of every frame, shown by the current shot
  const prop = (o, set = null) => { (set ? S[set] : scene).add(o); H.push(o); o.visible = false; return o; };
  const show = (o, x, y, z, ry = 0, rx = 0, rz = 0) => { o.visible = true; o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YXZ'); return o; };
  const cone = prop(makeCone()), stage = prop(M.makeStage()), cDesk = prop(M.makeDesk(2.6, 0x9a5a30)), urn = prop(M.makeUrn());
  const banner = (lines, w, h, bg, fg) => prop(M.plaque(lines, w, h, bg, fg, fg));
  const bCom = banner(['ДОМОВОЙ', 'КОМИТЕТ'], 3.0, 1.0, '#c8281e', '#fff2c8'), bEl = banner(['ВЫБОРЫ', 'ПРЕДСЕДАТЕЛЯ'], 4.4, 1.15, '#1f63d8', '#ffffff'), bWin = banner(['ПРЕДСЕДАТЕЛЬ'], 4.4, 1.0, '#ffd21f', '#1d2230'), bGov = banner(['МЕСТО №7'], 4.4, 1.0, '#1f63d8', '#ffffff'), bCoal = banner(['КОАЛИЦИЯ'], 4.4, 1.0, '#1f63d8', '#ffd21f');
  const comPoles = prop((() => { const g = new THREE.Group(); for (const s of [-1, 1]) cyl(g, 0.045, 0.045, 3.3, metal(0x9aa0a8), s * 1.56, 1.65, 0, 12); return shadowAll(g); })());
  const podH = prop(M.makePodium('hero')), podN = prop(M.makePodium('nato', 0x35508c)), podS = prop(M.makePodium('hero', 0x3a4a8a));
  const ballots = Array.from({ length: 10 }, () => prop(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.008), sm(0xffffff, { roughness: 0.8 }))));
  const card = prop(M.makePaper(['ЧЛЕН', 'КОМИТЕТА'], 0.34, 0.42, '#ffe89a', '#a81e1e')), scroll = prop(M.makePaper(['УКАЗ №1'], 0.36, 0.5)), appl = prop(M.makePaper(['ЗАЯВЛЕНИЕ'], 0.36, 0.48)), cake = prop(M.makeCake()), mega = prop(M.makeMegaphone()), mug = prop(M.makeMug(0xf2f2ee));
  const carpet = prop((() => { const g = new THREE.Group(); const a = new THREE.Mesh(new THREE.BoxGeometry(7, 0.03, 2.2), sm(0xb81e24, { roughness: 0.95 })); g.add(a); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(7, 0.034, 0.1), sm(0xf0c040)); b.position.z = s * 0.98; g.add(b); } g.traverse((o) => (o.receiveShadow = true)); return g; })());
  const FK = ['a', 'b', 'c', 'd']; const flags = {}; for (const k of [...FK, 'nato']) flags[k] = prop(M.makeFlag(k, 1.5, 3.4, 0.2)); const heroFlags = [0, 1].map(() => prop(M.makeFlag('hero', 1.5, 3.4, 0.2))), neighFlags = [0, 1, 2].map(() => prop(M.makeFlag('neigh', 1.3, 3.0, 0.2)));
  const smallN = [0, 1, 2, 3, 4].map(() => prop(M.makeFlag('neigh', 0.5, 1.0))), smallH = [0, 1, 2, 3].map(() => prop(M.makeFlag('hero', 0.5, 1.0))), whiteFlag = prop(M.makeFlag('white', 0.62, 1.25));
  const bigPole = prop((() => { const g = new THREE.Group(); cyl(g, 0.06, 0.09, 8, metal(0xd8dce0), 0, 4, 0, 16); cyl(g, 0.5, 0.6, 0.3, sm(0xb8b2a6), 0, 0.15, 0, 24); const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 14), metal(0xf0c040, 0.3)); b.position.y = 8.1; g.add(b); const geo = new THREE.PlaneGeometry(3.0, 2.0, 24, 8); geo.translate(1.57, 0, 0); const c = new THREE.Mesh(geo, M.flagMat('hero')); g.add(c); shadowAll(g); g.userData.cloth = c; return g; })());
  // red cloths that drop from the balconies
  const drops = [1, 2, 3].map((e) => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1), new THREE.MeshStandardMaterial({ map: canvasTex(512, 2048, (c, w, h) => { c.fillStyle = '#d8241c'; c.fillRect(0, 0, w, h); c.save(); c.translate(0, h * 0.06); M.FLAG_ART.neigh(c, w, w * 0.9); c.restore(); c.fillStyle = '#fff'; c.font = '800 150px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; [...'ЗА СОСЕДА'].forEach((s, i) => c.fillText(s, w / 2, h * 0.36 + i * 140)); c.fillStyle = '#ffd21f'; c.fillRect(0, h - 60, w, 60); }), side: THREE.DoubleSide, roughness: 0.85 })); m.castShadow = true; g.add(m); g.userData = { m, x: -11 + e * 5.5 }; return prop(g); });
  // war machines, UFOs
  const tanksB = [0, 1, 2, 3].map(() => prop(M.makeTank(0x4a7ac0, 'hero'))), tanksR = [0, 1, 2].map(() => prop(M.makeTank(0xc0402e, 'neigh'))); const jets = [0, 1, 2, 3, 4].map((i) => prop(M.makeJet(i % 2 ? 0x8a9ab0 : 0xa0aabc)));
  const ufos = [0, 1, 2, 3, 4].map((i) => prop(M.makeUFO([0x9aa8c0, 0xb89ad0, 0x8ab8b0, 0xc0a890, 0x9ab0d0][i], [0x5affc8, 0xff8af0, 0x6af0ff, 0xffd060, 0x8affa0][i]))); const missiles = Array.from({ length: 8 }, (_, i) => prop(M.makeMissile(i % 2 ? 0xd8302a : 0x2a6ad8)));
  const lasers = [0, 1, 2, 3, 4].map(() => prop(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 8), new THREE.MeshBasicMaterial({ color: 0xff2a20, transparent: true, opacity: 0.85 })))); const laser = (m, a, b) => { m.visible = true; m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(1, a.distanceTo(b), 1); m.quaternion.setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize()); };
  const aliens = [0, 1, 2].map((k) => prop(M.makeAlien(k))); const medal = prop((() => { const g = new THREE.Group(); const d = cyl(g, 0.13, 0.13, 0.03, metal(0xffd050, 0.3, { metalness: 0.2, emissive: 0xa07010, emissiveIntensity: 0.4 }), 0, 0, 0, 32); d.rotation.x = Math.PI / 2; const c = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), new THREE.MeshStandardMaterial({ color: 0x3a8aff, emissive: 0x1a5acc, emissiveIntensity: 0.7 })); g.add(c); return shadowAll(g); })());

  // ---------- DISTRICT ----------
  plane('dist', 1200, 1200, grassT(), 9, 0, -0.06, 0); const DH = [];
  { const T = 24; for (const k of [-1.5, -0.5, 0.5, 1.5]) { plane('dist', 96, 5, asphT(5), 8, 0, 0.0, k * T); } for (const k of [-1.5, -0.5, 0.5, 1.5]) for (let j = -1.5; j <= 1.5; j += 1) if (j < 1.5) plane('dist', 5, T - 5, asphT(5), 8, k * T, 0.0, (j + 0.5) * T); // road tiles never overlap
    let i = 0; for (const gz of [0, 1, -1]) for (const gx of [0, -1, 1]) { const g = M.makePanelHouse(1, 0xffffff, { D: 9, ents: false, balc: ['#f2ede0', '#f2ede0'] }); const w = new THREE.Group(); g.position.z = 4.5; w.add(g); add('dist', w, gx * T, 0, gz * T - 1); const f = M.makeFlag('hero', 3.4, 6.5); f.position.set(-3, 14.8, 1.5); w.add(f); DH.push({ w, g, f, i: i++, base: new THREE.Color([0xffffff, 0xf0c8a8, 0xd8dce4, 0xe8d8a0, 0xd8b8a8, 0xc8d8b8, 0xe8c8c8, 0xd0c8b8, 0xf0e0c8][i - 1]) }); for (let q = 0; q < 3; q++) { const t = makeTree(4 + q * 0.6, i * 3 + q, 0x58a83e); add('dist', t, gx * T - 6 + q * 6, 0, gz * T + 7.2, q); } }
    const r = rng(12); for (let q = 0; q < 40; q++) { const a = r() * 6.28, d = 62 + r() * 45; add('dist', makeTree(5 + r() * 3, q + 60, 0x4f9a3a), Math.cos(a) * d, 0, Math.sin(a) * d, a); } }
  DT_.districtDetails(S.dist, 24);
  const DT = [23.0, 23.56, 24.24, 24.62, 24.98, 25.28, 25.58, 25.88, 26.2];

  // ---------- INTERIORS ----------
  add('office', M.makeRoom({})); add('office', M.makeDesk(2.0), 0, 0, -1.2); { const p = M.plaque(['P', '№7'], 1.1, 1.3, '#1f63d8', '#ffffff', '#f0c040'); add('office', p, 0, 2.95, -3.2); for (const s of [-1, 1]) add('office', M.makeFlag('hero', 1.2, 2.9, 0.18), s * 2.7 - (s > 0 ? 0 : 0.6), 0.04, -2.75); }
  add('red', M.makeRoom({ a: '#7a2a2a', b: '#6a2024', wood: 0x4a2418, carpet: 0x8a1a1e })); add('red', M.makeDesk(2.6, 0x4a2414), 0, 0, -1.2); add('red', M.makeCurtain(8.6, 5.0, 0x9a1a1e), 0, 3.7, -3.0); FK.forEach((k, i) => add('red', M.makeFlag(k, 1.1, 2.9, 0.18), [-3.3, -2.0, 0.9, 2.2][i], 0.04, -2.72));
  add('blue', M.makeRoom({ a: '#c8d4e8', b: '#b8c6e0', wood: 0x2a4070, carpet: 0x173a8c })); add('blue', M.makeCurtain(8.6, 5.0, 0x1c449c), 0, 3.7, -3.0); { const e = new THREE.Mesh(new THREE.CircleGeometry(0.85, 48), new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#12306f'; c.fillRect(0, 0, w, h); M.compass(c, w / 2, h / 2, w * 0.4); }), roughness: 0.7 })); add('blue', e, 0, 2.95, -2.82); for (let i = 0; i < 4; i++) add('blue', M.makeFlag(['nato', 'a', 'c', 'nato'][i], 1.1, 2.9, 0.18), [-3.2, -2.1, 1.3, 2.4][i], 0.04, -2.7); }
  { const D = DT_; for (const s of [-1, 1]) { add('office', D.sconce(), s * 0.98, 2.75, -3.24); add('red', D.nameCard(s < 0 ? 'СОСЕД' : 'СЕКРЕТНО'), s * 0.95, 0.84, -0.86); add('red', D.tableMic(), s * 0.78, 0.84, -1.05); } add('office', D.picture(0.62, 0.8, D.PIC.hero), -1.62, 2.85, -3.2); add('office', D.picture(0.8, 0.62, D.PIC.car), 1.66, 2.8, -3.2);
    add('office', D.deskLamp(), -0.84, 0.84, -1.42, 0.3); add('office', D.deskPhone(), 0.8, 0.84, -1.42, -0.35); add('office', D.teaGlass(), 0.82, 0.84, -1.02); add('office', D.folders(), -0.82, 0.84, -0.98, 0.2); add('red', D.carafe(), 1.05, 0.84, -1.35); add('red', D.deskLamp(0x8a1a1e), -1.08, 0.84, -1.35, 0.3); }
  const book = prop(M.makeBook()); const quill = prop((() => { const g = new THREE.Group(); const f = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.42, 14), sm(0xf4f4f0)); f.scale.z = 0.25; f.position.y = 0.33; f.rotation.x = Math.PI; g.add(f); const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.0351, 0.14, 14), sm(0xf4f4f0)); f2.scale.z = 0.25; f2.position.y = 0.61; g.add(f2); cyl(g, 0.006, 0.003, 0.14, sm(0x2a2018), 0, 0.07, 0, 8); return shadowAll(g); })());
  const fist = prop((() => { const g = new THREE.Group(); const h = new THREE.Mesh(new THREE.SphereGeometry(0.085, 28, 20), sm(0xf0c098, { roughness: 0.55 })); h.scale.set(1, 0.85, 1.15); g.add(h); for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.05, 6, 14), h.material); f.position.set(-0.05, -0.02 - i * 0.012, -0.045 + i * 0.036); f.rotation.set(0, 0, 1.2); g.add(f); } const arm = new THREE.Group(); arm.rotation.set(0, 0.62, 0); g.add(arm); const cuff = cyl(arm, 0.078, 0.078, 0.07, sm(0xffffff), 0, 0.01, 0.12, 24); cuff.rotation.x = Math.PI / 2; const sl = cyl(arm, 0.12, 0.09, 1.2, sm(0x2c4a8a), 0, 0.03, 0.74, 28); sl.rotation.x = Math.PI / 2 ; return shadowAll(g); })());
  const pact = prop((() => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.012, 0.74), [0, 0, 1, 0, 0, 0].map((k) => (k ? new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTex(1536, 1136, (c, w, h) => { c.fillStyle = '#f7efd8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a81e1e'; c.lineWidth = 14; c.strokeRect(34, 34, w - 68, h - 68); c.fillStyle = '#a81e1e'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 130px Mont'; c.fillText('ПАКТ', w / 2, 160); c.font = '800 84px Mont'; c.fillText('О НЕПАРКОВКЕ', w / 2, 275); c.fillStyle = '#2a2018'; c.font = '800 54px Mont'; c.fillText('Место №7 — соседу. Навсегда.', w / 2, 400); c.fillStyle = 'rgba(40,40,60,0.35)'; for (let y = 480; y < 720; y += 54) c.fillRect(180, y, w - 360 - (y === 696 ? 400 : 0), 14); }) }) : sm(0xf0e4c4)))); m.receiveShadow = true; return m; })());
  const stampT = (k) => canvasTex(256, 256, (c, w) => { c.clearRect(0, 0, w, w); c.strokeStyle = c.fillStyle = k; c.lineWidth = 14; c.beginPath(); c.arc(128, 128, 108, 0, 7); c.stroke(); c.lineWidth = 6; c.beginPath(); c.arc(128, 128, 84, 0, 7); c.stroke(); c.font = '800 76px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ЗА', 128, 134); }); const prints = ['#2f9a55', '#5a2a8a', '#18a0a8', '#c2347a'].map((k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshStandardMaterial({ map: stampT(k), transparent: true, depthWrite: false, roughness: 0.9 })); m.renderOrder = 2; return prop(m); });
  const stamper = prop((() => { const g = new THREE.Group(); cyl(g, 0.105, 0.105, 0.05, sm(0x2a2a2e), 0, 0.025, 0, 28); cyl(g, 0.03, 0.05, 0.14, sm(0x8a4a24, { roughness: 0.4 }), 0, 0.12, 0, 18); const b = new THREE.Mesh(new THREE.SphereGeometry(0.052, 20, 14), sm(0x8a4a24, { roughness: 0.4 })); b.position.y = 0.21; g.add(b); return shadowAll(g); })());

  // ---------- GLOBE ----------
  const globe = add('globe', M.makeGlobe(R)); S.globe.add(globe.userData.atm); const gU = globe.userData.U;
  const q0 = new THREE.Quaternion(); { const st = globe.userData.start.clone(), z = new THREE.Vector3().crossVectors(V3(0, 1, 0), st).normalize(), y = st, x = new THREE.Vector3().crossVectors(y, z); q0.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).invert(); } // start country on top, the hero walks east
  const AX = V3(1, 0, 0); const gAng = (t) => (t < 55 ? -0.05 - Math.max(0, t - 46.94) * 0.26 : -1.35 - (t - 55) * 0.03); const gQ = (t) => new THREE.Quaternion().setFromAxisAngle(AX, gAng(t)).multiply(q0);
  const gFlags = Array.from({ length: 22 }, (_, i) => { const t0 = 47.5 + i * 0.27; const side = (i % 2 ? 1 : -1) * (0.17 + 0.42 * hash(i * 3.3) * (i > 6 ? 1.7 : 0.6)); const d = V3(Math.sin(side), Math.cos(side) * Math.cos(0.16 + hash(i) * 0.2), Math.cos(side) * Math.sin(0.16 + hash(i) * 0.2)).normalize(); const loc = d.applyQuaternion(gQ(t0).invert()); const f = M.makeFlag('hero', 0.62, 1.25); const w = new THREE.Group(); w.add(f); w.position.copy(loc.clone().multiplyScalar(R - 0.02)); const up = loc.clone(), side0 = V3(1, 0, 0).applyQuaternion(gQ(t0).invert()); const x = side0.sub(up.clone().multiplyScalar(side0.dot(up))).normalize(), z = new THREE.Vector3().crossVectors(x, up); w.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, z)); globe.add(w); return { w, f, t0 }; });
  const onGlobe = (tilt, fwd, alt = 0) => V3(Math.sin(tilt) * Math.cos(fwd), Math.cos(tilt) * Math.cos(fwd), Math.sin(fwd)).multiplyScalar(R + alt).add(V3(...O.globe));

  // ---------- COUNCIL ----------
  const council = add('council', M.makeCouncil()); const seats = council.userData.seats; seats.forEach((s, i) => { const a = M.makeAlien([2, 0, 1, 0, 2, 1, 0, 2, 1, 0, 2, 1][i], [0x5ab8e8, 0x6fd84a, 0xa85ae0, 0xf0a030, 0xe86a8a, 0x40c0a0, 0xd8d040, 0x8a7af0, 0xf07050, 0x50a0f0, 0x90d050, 0xd060c0][i]); a.userData.size([0.95, 1.0, 1.05][i % 3]); s.g.add(a); s.a = a; });
  const holo = M.makeGlobe(1.0); { const u = holo.userData.U; u.uP.value = 0.35; } add('council', holo, 0, 5.1, -4.2); { const pl = new THREE.Mesh(new THREE.SphereGeometry(16, 48, 32), new THREE.MeshStandardMaterial({ color: 0xd88a5a, roughness: 0.9, map: canvasTex(64, 512, (c, w, h) => { for (let y = 0; y < h; y += 4) { c.fillStyle = `hsl(${20 + Math.sin(y * 0.05) * 16},${60}%,${62 + Math.sin(y * 0.11) * 16}%)`; c.fillRect(0, y, w, 4); } }) })); add('council', pl, -46, 26, -80); const rg = new THREE.Mesh(new THREE.RingGeometry(21, 32, 90), new THREE.MeshBasicMaterial({ color: 0xc8a888, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })); rg.rotation.set(1.2, 0.3, 0); pl.add(rg); }
  const space = new THREE.Points((() => { const g = new THREE.BufferGeometry(), a = [], r = rng(8); for (let i = 0; i < 1400; i++) { const u = r() * 2 - 1, f = r() * 6.283, q = Math.sqrt(1 - u * u); a.push(q * Math.cos(f) * 900, u * 900, q * Math.sin(f) * 900); } g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); return g; })(), new THREE.PointsMaterial({ color: 0xffffff, size: 2.2 * W / 1080 * 1.4, sizeAttenuation: false, fog: false })); space.frustumCulled = false; scene.add(space);

  // ---------- characters ----------
  const sk = '#f2c49b'; const people = []; const mk = (o, s = 0.85) => { const c = new Char3D({ smooth: true, coatLen: 0, skin: sk, ...o }); c.s = s; c.group.scale.setScalar(s); people.push(c); prop(c.group); return c; };
  const heroC = mk({ coat: '#f2a21f', pants: '#2f5a9a', shoes: '#f4f4f0', sole: '#d8d8d0', hair: '#6a3a1e', cuff: '#d88a14' }), heroS = mk({ coat: '#2c4a8a', pants: '#243c70', shoes: '#2a1a14', hair: '#6a3a1e', cuff: '#ffffff' }), heroM = mk({ coat: '#f2eee2', pants: '#2c4a8a', shoes: '#1e1a1a', hair: '#6a3a1e', cuff: '#f0c040', coatLen: 0.2 });
  WR.dressHoodie(heroC); WR.laces(heroC, '#ff8a3a'); M.dressSuit(heroS); WR.suitDetails(heroS, 0xffffff); const medals = M.dressMarshal(heroM); WR.marshalDetails(heroM); { const hat = putHat(heroM, 'furazhka', { color: '#f2eee2', band: 0x2a5ab8, hair: '#6a3a1e', star: false }); WR.capVisor(hat); const st = makeStar(0.045, 0xffc830); st.position.set(0, 0.048, 0.286); hat.add(st); }
  const neigh = mk({ coat: '#d02a20', pants: '#a81e1a', shoes: '#f4f4f0', sole: '#d8d8d0', hair: '#1e1612', skin: '#e8b088', stubble: true, cuff: '#ffffff' }, 0.9); M.dressTracksuit(neigh); WR.trackDetails(neigh); WR.dressChain(neigh); WR.laces(neigh, '#d02a20');
  const gran = [mk({ coat: '#8a5ac0', pants: '#c8a890', shoes: '#4a2f1f', hair: '#e0dcd8', skin: '#f0c8a8' }, 0.76), mk({ coat: '#3a9a7a', pants: '#c8a890', shoes: '#3a3a5a', hair: '#e8e4e0', skin: '#f0c8a8' }, 0.76)];
  WR.dressGranny(gran[0], { scarf: '#d8263a', skirt: 0x4a3468, seed: 3 }); WR.dressGranny(gran[1], { scarf: '#2a62c8', flowers: ['#ffffff', '#ff9ab0', '#ffe07a'], skirt: 0x6a3a2e, seed: 8, frame: 0x2a2a3a }); const bag = prop(WR.handbag());
  const res = [{ coat: '#3aa86a', pants: '#3a3a4a', hair: '#2a1a12' }, { coat: '#e85a7a', pants: '#3a4a7a', hair: '#c88a3a' }, { coat: '#4a90d8', pants: '#5a4a3a', hair: '#3a2a1e', hat: 'flatcap', hatColor: '#6a5a4a' }, { coat: '#e8d04a', pants: '#4a5a6a', hair: '#8a3a1a' }, { coat: '#a86ac8', pants: '#2a2a3a', hair: '#1a1412' }].map((o, i) => { const c = mk(o, 0.84); WR.dressCasual(c, i % 3); return c; });
  const off = [{ coat: '#4a4e5a', pants: '#3a3e4a', hair: '#3a2a1e' }, { coat: '#5a3a3a', pants: '#4a2e2e', hair: '#d8a04a' }, { coat: '#3a5a4a', pants: '#2e463a', hair: '#1a1412' }, { coat: '#5a4a6a', pants: '#463a54', hair: '#9a9a9a' }].map((o, i) => { const c = mk({ ...o, cuff: '#ffffff', shoes: '#1a1614' }, 0.84); M.dressSuit(c, [0x2a6ad8, 0xf2a21f, 0xd8302a, 0x18a0a8][i]); WR.suitDetails(c, [0x2a6ad8, 0xf2a21f, 0xd8302a, 0x18a0a8][i]); return c; });
  const lead = [{ coat: '#2f7a4a', pants: '#26603a', hair: '#1a1412', skin: '#d8a078' }, { coat: '#4a2a6a', pants: '#3a2054', hair: '#c8c4c0', hat: 'tophat', hatColor: '#2a1a3a' }, { coat: '#147a80', pants: '#0f5a60', hair: '#2a1a12', skin: '#8a5a3c' }, { coat: '#8a2a5a', pants: '#2a2a5a', hair: '#e0b050', skin: '#f6d0b0' }].map((o, i) => { const c = mk({ ...o, cuff: '#ffffff', shoes: '#1a1614' }, 0.87); M.dressSuit(c, [0xef8a22, 0xf2c21f, 0xffffff, 0x2a2a5a][i]); WR.suitDetails(c, [0xef8a22, 0xf2c21f, 0xffffff, 0xf0e8d0][i]); return c; });
  const sold = Array.from({ length: 6 }, (_, i) => mk({ coat: '#4a7ac0', pants: '#3a5a90', shoes: '#1a1a1e', hair: ['#3a2a1e', '#8a5a2a', '#1a1412'][i % 3], hat: 'helmet', hatColor: '#3a62a0', skin: ['#f2c49b', '#c89068', '#f6d0b0'][i % 3] }, 0.84));
  sold.forEach((c) => WR.soldierDetails(c));
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const ch of people) ch.group.traverse((o) => { if (!o.isMesh || o === ch.faceMesh || done.has(o.material) || o.material.transparent || o.material.metalness > 0.3 || o.material.map) return; const m = o.material; done.add(m); m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 5; m.roughness = 0.5; m.needsUpdate = true; });
    for (const a of [...aliens, ...seats.map((s) => s.a)]) { const m = a.userData.mat; m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 5; m.needsUpdate = true; }
    for (const ch of people) ch.group.traverse((o) => { if (o.isMesh && o !== ch.faceMesh) o.castShadow = true; }); }
  // no hair spikes through bonnets, caps and top hats: smooth hair under the hat
  for (const ch of people) if (['bonnet', 'flatcap', 'tophat'].includes(ch.o.hat)) { ch.hair.visible = false; const hm = makeSmoothHair(ch.o.hair); hm.scale.set(0.98, ch.o.hat === 'bonnet' ? 0.95 : 0.9, 0.98); ch.head.add(hm); }
  const puffT = puffTex(); const puffs = []; for (let i = 0; i < 90; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, transparent: true, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  let np = 0; const puff = (pos, sc, op, col = 0xe8e4dc) => { if (np >= puffs.length || op <= 0.005) return; const s = puffs[np++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.opacity = op; s.material.color.set(col); };
  const CN = 260; const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.06), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6 }), CN); conf.frustumCulled = false; { const c = new THREE.Color(); for (let i = 0; i < CN; i++) conf.setColorAt(i, c.set(['#ffd21f', '#ff4a6a', '#4ac8ff', '#6ae06a', '#c87aff'][i % 5])); } scene.add(conf); H.push(conf);
  const m4 = new THREE.Matrix4(), qE = new THREE.Quaternion(), eu = new THREE.Euler(); const confetti = (x, y, z, u, spread = 3) => { if (u < 0) return; conf.visible = true; for (let i = 0; i < CN; i++) { const a = hash(i) * 6.283, v = hash(i * 3.1) * spread, k = 1 - Math.exp(-u * 3); const yy = y + (1.2 + hash(i * 7.7) * 3) * k * 1.0 - 0.9 * u * u * (0.5 + hash(i * 2.2) * 0.5) - 0.4 * u; eu.set(u * 6 + i, u * 4 + i * 2, i); m4.compose(V3(x + Math.cos(a) * v * k + Math.sin(u * 3 + i) * 0.1, yy, z + Math.sin(a) * v * k * 0.7), qE.setFromEuler(eu), V3(1, 1, 1).multiplyScalar(yy > 0.06 ? 1 : 0.001)); conf.setMatrixAt(i, m4); } conf.instanceMatrix.needsUpdate = true; };

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const p = new GTAOPass(scene, cam, W, Hh); p.updateGtaoMaterial({ radius: 0.28, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 8 }); p.blendIntensity = 0.75; { const k = +(QS.get('ao') || 0.5), z = p.setSize.bind(p); p.setSize = (w, h) => z(Math.round(w * k), Math.round(h * k)); } composer.addPass(p); // contact shadows; transparent things are hidden for this pass
    const r0 = p.render.bind(p); p.render = (...a) => { const hid = []; scene.traverseVisible((o) => { if (o.isSprite || o.isPoints || o === skyMesh || (o.material && (o.material.transparent || o.material.alphaTest > 0))) hid.push(o); }); hid.forEach((o) => (o.visible = false)); r0(...a); hid.forEach((o) => (o.visible = true)); }; }
  /* clamp NaN/Inf/over-bright pixels before bloom: one bad specular pixel used to bloom into a white blob for a frame */
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2(1 / W, 1 / Hh) } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 px; varying vec2 vUv;
      bool ok(vec4 c) { return c.r == c.r && c.g == c.g && c.b == c.b && c.a == c.a && max(max(abs(c.r), abs(c.g)), abs(c.b)) < 6e4; }
      void main() { vec4 c = texture2D(tDiffuse, vUv);
        if (!ok(c)) { vec4 s = vec4(0.0); float n = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 ? 1.0 : i == 1 ? -1.0 : 0.0, i == 2 ? 1.0 : i == 3 ? -1.0 : 0.0) * px; vec4 q = texture2D(tDiffuse, vUv + o); if (ok(q)) { s += q; n += 1.0; } } c = n > 0.0 ? s / n : vec4(0.0, 0.0, 0.0, 1.0); }
        gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), c.a); }` }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.28, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  composer.addPass(makeSoftHighlights()); bloom.strength = 0.18; addCrisp(composer, W, Hh, { sharpen: 0.4 });
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.16; scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.metalness > 0.15) { m.envMap = scene.environment; m.envMapIntensity = 0.85; } }); } // metals and gold get real reflections sharpenTextures(scene, renderer);
  const hud = new SosedHUD(renderer, W, Hh);

  // ---------- acting helpers (coordinates are local to the current set) ----------
  let off0 = O.yard; const put = (ch, x, y, z, yaw, pose = {}, face = {}) => { ch.group.visible = true; ch.group.position.set(x + off0[0], y + off0[1], z + off0[2]); ch.group.rotation.set(0, yaw, 0); ch.hands.forEach((h) => { h.rotation.set(0, 0, 0); }); const ps = { ...IDLE, ...pose }; for (const k of ['armR', 'armL']) { const [f, o, w] = ps[k]; ps[k] = [f, o * lerp(1, -1, smooth(seg(f, 1.25, 1.9))), w || 0]; } ch.pose(ps); ch.spine.rotation.x += Math.sin(T * 2.2 + ch.s * 50 + x) * 0.012; { const f = { eyes: 'open', mouth: 'flat', brow: null, ...face }; f.brow = ch === heroM ? null : BROW[f.brow] ?? f.brow; ch.setFace(f); } ch.group.updateMatrixWorld(true); return ch; };
  const walkTo = (ch, x0, z0, x1, z1, y, u, face, ph = 5.2, extra = {}) => { const d = Math.hypot(x1 - x0, z1 - z0); return put(ch, lerp(x0, x1, u), y, lerp(z0, z1, u), Math.atan2(x1 - x0, z1 - z0), u > 0 && u < 1 ? { ...walkPose(u * d * ph, 0.42), ...extra } : extra, face); };
  const armTo = (ch, i, target, pole) => { const A = ch.arms[i]; const sh = A.getWorldPosition(V3(0, 0, 0)); const p = pole.clone().applyQuaternion(ch.spine.getWorldQuaternion(new THREE.Quaternion())); ik2(A, ch.elbows[i], 0.33, 0.37, target, sh.clone().add(p), 1); ch.group.updateMatrixWorld(true); };
  const reach = (ch, i, x, y, z, pole = V3(i ? 0.6 : -0.6, -0.6, -0.2)) => armTo(ch, i, ch.spine.localToWorld(V3(x, y, z)), pole); // spine-local target
  const inHand = (o, ch, i, dx = 0, dy = 0, dz = 0, rx = 0, ry = 0, rz = 0) => { o.visible = true; const p = ch.hands[i].localToWorld(V3(0, -0.05, 0)); const yaw = ch.group.rotation.y; o.rotation.set(rx, yaw + ry, rz, 'YXZ'); o.position.copy(p).add(V3(dx, dy, dz).applyQuaternion(o.quaternion)); }; // upright in the world, turned with the body
  const fold = (ch) => { reach(ch, 0, 0.14, 0.3, 0.27, V3(-1, -0.5, 0.1)); reach(ch, 1, -0.13, 0.39, 0.335, V3(1, -0.35, 0.1)); };
  const local = (x, y, z) => V3(x + off0[0], y + off0[1], z + off0[2]);
  const ang = { eyes: 'open', mouth: 'frown', brow: 'angry' }, smirk = { eyes: 'half', mouth: 'smile', brow: 'flat' }, joy = { eyes: 'happy', mouth: 'grin' }, shock = { eyes: 'wide', mouth: 'scream', brow: 'up' };
  let T = 0; const info = { V: V3, hero: heroC, neigh, gran, off, houses: 1, houseT: 0, emb: 0, embT: 0, countries: 1, votes: 0, eye: (ch) => ch.head.localToWorld(V3(0, 0.32, 0.33)) };
  const ufo = (i, x, y, z, beam = 0, h = 5) => { const u = ufos[i]; show(u, x + Math.sin(T * 1.3 + i * 2) * 0.12, y + Math.sin(T * 2 + i) * 0.12, z, T * 0.5 + i, Math.sin(T * 1.1 + i) * 0.03, Math.cos(T * 1.4 + i) * 0.03); u.userData.setBeam(h, beam); u.userData.lights.forEach((l, k) => { l.material.emissiveIntensity = 0.5 + 1.2 * (Math.sin(T * 9 - k * 0.9) > 0.3 ? 1 : 0); }); return u; };
  const tankTo = (k, x, z, yaw, aim = null, el = 0) => { show(k, x, 0, z, yaw); k.userData.tur.rotation.y = aim ?? 0; k.userData.gun.rotation.z = el; if (k.userData.flag) k.userData.flag.rotation.y = -yaw - (aim ?? 0); return k; };
  const jet = (i, x, y, z, yaw = 0) => { show(jets[i], x, y, z, yaw); for (let k = 0; k < 4; k++) puff(V3(x - Math.cos(yaw) * (2.8 + k * 1.1), y, z + Math.sin(yaw) * (2.8 + k * 1.1)), 0.7 + k * 0.4, 0.5 - k * 0.11, 0xffffff); };
  const swing = (t) => ({ armR: [0.3 + Math.sin(t * 9) * 0.35, 0.2, 0], elbowR: 1.2 });

  // ---------- SHOTS ----------
  function yard(t) {
    const L = M.LOTZ; const seven = () => carAt(redCar, 0, L, Math.PI / 2); let hc = true; bushes.forEach((b) => (b.visible = true));
    if (t < 1.05) { // the drift into spot №7
      const DR = (q) => lerp(0.4, 1, 1 - Math.pow(1 - seg(q, -0.1, 0.72), 1.7)); const u = DR(t); const p0 = V3(9.5, 0, 0.6), p1 = V3(0.9, 0, 2.3), p2 = V3(0, 0, L); const b = (q) => p0.clone().multiplyScalar((1 - q) ** 2).add(p1.clone().multiplyScalar(2 * q * (1 - q))).add(p2.clone().multiplyScalar(q * q)); const p = b(u); const d = b(Math.min(1, u + 0.01)).sub(b(u - 0.01)); const head = Math.atan2(-d.z, d.x); const yaw = lerp(head < 0 ? head + 2 * Math.PI : head, Math.PI / 2, smooth(seg(u, 0.8, 1))) - 0.45 * Math.sin(Math.PI * seg(u, 0.25, 1)); carAt(redCar, p.x, p.z, yaw); redCar.rotation.x = Math.sin(Math.PI * seg(u, 0.3, 1)) * 0.05; redCar.userData.wheels.forEach((w) => (w.rotation.z = -u * 40));
      redCar.updateMatrixWorld(true); neigh.group.visible = false; { const s = redCar.localToWorld(V3(-0.12, 0.50, -0.42)); put(neigh, s.x, s.y, s.z, yaw + Math.PI / 2, { legR: [1.42, 0.1], legL: [1.42, 0.12], kneeR: 1.42, kneeL: 1.42, hipY: -0.4, armR: [1.35, 0.12, 0], armL: [1.35, 0.12, 0], elbowR: 0.45, elbowL: 0.45, head: [0, 0.4, 0] }, { eyes: 'half', mouth: 'grin', brow: 'angry' }); neigh.group.scale.setScalar(0.68); }
      for (let i = 0; i < 26; i++) { const tb = i * 0.035; if (t < tb) break; const ub = DR(tb); const q = b(ub), a = t - tb; for (const s of [-1, 1]) puff(V3(q.x + 1.2 + s * 0.6 + a * 0.8 * s, 0.25 + a * 0.8, q.z + 1.2 + hash(i) * 0.5), 0.6 + a * 2.0, 0.42 * (1 - a), 0xf4f2ee); }
      const cu = t - 0.4; if (cu < 0) show(cone, 0.5, 0, -5.6); else { const y = 0.1 + 5.2 * cu - 5.2 * cu * cu; show(cone, 0.5 - cu * 0.9, Math.max(0.05, y), -5.6 - cu * 5.6, cu * 5, -cu * 11, cu * 6); }
      const j = smooth(seg(t, 0.16, 0.46)); put(heroC, lerp(-0.35, -1.42, j), Math.sin(Math.PI * seg(t, 0.16, 0.5)) * 0.45, lerp(-5.5, -6.75, j), lerp(0.35, 2.6, j), { armR: [lerp(1.45, 2.5, j), 0.35, 0], armL: [lerp(1.45, 2.4, j), 0.35, 0], elbowR: 0.25, elbowL: 0.25, spine: [-0.12 * j, 0, 0], head: [0, 0, Math.sin(t * 30) * 0.04 * j], legR: [0.5 * j * (1 - seg(t, 0.5, 0.65)), 0.2], kneeR: 0.4 * j * (1 - seg(t, 0.5, 0.65)) }, t < 0.16 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : shock); bushes.forEach((b) => (b.visible = false));
    } else if (t < TEASE) { seven(); // «тут свободно?»
      put(neigh, 0.45, 0, -1.9, 0.22, { spine: [-0.06, 0, 0], head: [-0.05, Math.sin(t * 5) * 0.08, 0.1] }, { eyes: 'half', mouth: t < 1.9 ? (Math.sin(t * 19) > 0 ? 'grin' : 'smile') : 'smile', brow: 'angry' }); fold(neigh);
      put(heroC, -2.5, 0, -0.9, 0.85, { armR: [0.9, 0.35, 0], armL: [0.9, 0.35, 0], elbowR: 0.9, elbowL: 0.9, head: [0, 0, Math.sin(t * 24) * 0.03] }, t < 2.32 ? shock : { eyes: 'half', mouth: 'wavy', brow: 'angry' });
    } else if (t < 4.2) { // the «simple solution» teaser + rewind
      seven(); const w = t < REW ? t : lerp(REW, TEASE, seg(t, REW, 4.2)); const inn = easeOut(seg(w, 2.6, 3.25)); put(neigh, 0.6, 0, -1.9, 0.1, { armR: [1.0, 0.1, 0.4], elbowR: 1.7 }, w < 3.0 ? smirk : { eyes: 'wide', mouth: 'o', brow: 'up' }); inHand(mug, neigh, 0, 0, 0.03, 0.02);
      const TK = [[-4.3, 4.6, 1.14], [-2.7, 10.2, 1.38], [2.7, 10.2, 1.76], [4.3, 4.6, 2.0]]; TK.forEach(([x, z, y], i) => { const q = 1 - inn; tankTo(tanksB[i], x - Math.cos(y) * 9 * q, z + Math.sin(y) * 9 * q, y, 0, 0.0); });
      ufo(0, 0, lerp(24, 10.6, inn), -3.6, smooth(seg(w, 3.0, 3.3)) * 1.3, 9.9); ufo(1, lerp(-22, -6.6, inn), 12.6, -4, 0); ufo(2, lerp(22, 6.6, inn), 12.8, -4, 0); [0, 1, 2].forEach((i) => jet(i, -30 + (w - 2.6) * 34 - i * 5, 15.5 + i * 1.2, 2 - i * 3));
      if (w > 3.05) TK.forEach(([x, z, y], i) => { tanksB[i].updateMatrixWorld(true); laser(lasers[i], tanksB[i].userData.gun.localToWorld(V3(2.5, 0, 0)), V3((x > 0 ? 0.5 : -0.5), 1.2, -3.0 - (i % 3) * 0.2)); }); [0, 1, 2, 3, 4].forEach((i) => { const x = [-2.7, -1.6, 1.7, 2.8, 3.9][i]; put(sold[i], x, 0, 0.1 + Math.abs(x) * 0.12 + (1 - inn) * 5, Math.atan2(-x, -6.5), SALUTE, { eyes: 'half', brow: 'angry' }); });
    } else if (t < 6.18) { seven(); // the house committee
      show(cDesk, -17, 0.025, -4, Math.PI / 2); show(comPoles, -16.6, 0.025, -6.4); show(bCom, -16.6, 2.75, -6.3); put(gran[0], -18.0, 0.025, -4.55, Math.PI / 2, { ...(t > 5.0 ? { armR: [1.25, 0.05, 0], elbowR: 0.25 } : {}) }, t > 5.2 ? joy : { eyes: 'half', mouth: talk(t) }); put(gran[1], -18.0, 0.025, -3.45, Math.PI / 2, t > 5.5 ? clap(t, 1) : {}, t > 5.5 ? joy : { mouth: 'smile' }); put(res[2], -14.7, 0.025, -5.4, -1.3, t > 5.5 ? clap(t, 3) : {}, t > 5.5 ? joy : {});
      const u = seg(t, 4.15, 5.05); walkTo(heroC, -13.4, -3.9, -15.95, -4.0, 0.025, u, t > 5.5 ? joy : { mouth: 'smile' }, 5.2, t > 5.05 ? { armR: [lerp(0.1, 1.2, smooth(seg(t, 5.05, 5.25))) + smooth(seg(t, 5.45, 5.6)) * 1.2, 0.18, 0], elbowR: 0.5 } : {}); heroC.group.rotation.y = -Math.PI / 2 + smooth(seg(t, 5.45, 5.65)) * 0.75; heroC.group.updateMatrixWorld(true); if (t > 5.25) inHand(card, heroC, 0, 0, 0.16, 0.09); else { gran[0].group.updateMatrixWorld(true); if (t > 5.0) inHand(card, gran[0], 0, 0, 0.16, 0.09); }
    } else if (t < 8.87) { seven(); // the voters: grannies on the bench get a cake
      const g = smooth(seg(t, 6.75, 7.05)); show(bag, -10.12, 0.6, -9.72, 0.25); gran.forEach((c, i) => put(c, -9.42 + i * 0.84, 0.215, -9.86, i ? 0.35 : 0.15, { legR: [1.3, 0.06], legL: [1.3, 0.06], kneeR: 1.3, kneeL: 1.3, hipY: -0.28, ...(g > 0.5 ? (i && t < 7.5 ? { armR: [1.2, 0, 0], armL: [1.2, 0, 0], elbowR: 0.5, elbowL: 0.5 } : { armR: [1.9 + Math.sin(t * 10 + i) * 0.3, 0.4, 0], armL: [1.9 - Math.sin(t * 10 + i) * 0.3, 0.4, 0], elbowR: 0.9, elbowL: 0.9 }) : { armR: [0.6, 0, 0], armL: [0.6, 0, 0], elbowR: 0.9, elbowL: 0.9 }), head: [0, i ? 0.3 : 0.45, Math.sin(t * 4 + i) * 0.06] }, g > 0.5 ? joy : { eyes: 'half', mouth: 'flat', brow: 'angry' }));
      put(heroC, -7.62, 0.12, -9.2, lerp(-0.9, -0.55, smooth(seg(t, 7.4, 7.8))), { spine: [0.1, 0, 0] }, joy); reach(heroC, 0, -0.13, 0.26, 0.42); reach(heroC, 1, 0.13, 0.26, 0.42); { const a = heroC.hands[0].getWorldPosition(V3(0, 0, 0)), b = heroC.hands[1].getWorldPosition(V3(0, 0, 0)); show(cake, (a.x + b.x) / 2 - 0.05, (a.y + b.y) / 2 + 0.05, (a.z + b.z) / 2 + 0.04); }
      [res[0], res[1], res[3]].forEach((c, i) => { const x = [-11.0, -11.7, -10.6][i], z = [-9.3, -8.5, -8.1][i]; const j = smooth(seg(t, 7.3 + i * 0.25, 7.6 + i * 0.25)); put(c, x - (1 - j) * 3, 0.12, z, 1.2, j < 1 && j > 0 ? walkPose(j * 9, 0.4) : cheer(t, i, j), joy); });
    } else if (t < 12.54) { seven(); // the election
      show(stage, -16, 0.025, -4); const win = t > 10.06; show(win ? bWin : bEl, -16, 4.0, -5.3); show(podH, -16, 0.565, -3.35); const P2 = 0.565; const up = smooth(seg(t, 10.1, 10.4)); const H1 = heroS; put(H1, -16, P2, -4.15, 0, win ? { armR: [lerp(0.6, 2.75, up), 0.38, 0], armL: [lerp(0.6, 2.75, up), 0.38, 0], elbowR: 0.2, elbowL: 0.2, hipY: Math.abs(Math.sin(t * 7)) * 0.05 * up } : { ...swing(t), armL: [0.75, 0.15, 0], elbowL: 0.6 }, win ? joy : { mouth: talk(t), brow: 'angry' });
      const pos = [[-17.75, -0.7], [-16.85, 0.25], [-15.1, 0.3], [-14.2, -0.6], [-18.2, 0.6]]; [...res].forEach((c, i) => put(c, pos[i][0], 0.025, pos[i][1], Math.PI + (pos[i][0] + 16) * 0.16, win ? cheer(t, i) : t > 9.1 + i * 0.12 ? { armR: [2.95, 0.1, 0], elbowR: 0.05 } : {}, joy)); gran.forEach((c, i) => put(c, i ? -13.6 : -17.2, 0.025, i ? 0.55 : 1.3, Math.PI, win ? cheer(t, i + 7) : t > 9.4 ? { armR: [2.95, 0.1, 0], elbowR: 0.05 } : {}, joy));
      show(urn, -17.75, 0.565, -3.15); if (!win) ballots.forEach((b, i) => { const t0 = 8.95 + i * 0.11, u = seg(t, t0, t0 + 0.42); if (u > 0 && u < 1) { const a = V3(-17.9 + i * 0.42, 2.0, 0.2), e = V3(-17.75, 1.52, -3.15); show(b, lerp(a.x, e.x, u), lerp(a.y, e.y, u) + Math.sin(u * Math.PI) * 0.9, lerp(a.z, e.z, u), 0, (1 - u) * 6, 0); } }); if (win) confetti(-16, 2.4, -3.2, t - 10.08, 3.2); info.hero = heroS;
    } else if (t < 22.52) { seven(); // the opposition
      if (t < 18) { const k = smooth(seg(t, 16.95, 17.2)); put(neigh, 0.35, 0, -2.0, 0.1, { spine: [-0.05 + 0.1 * k, 0, 0], armR: [lerp(0.6, 1.9, k), 0.55, 0], elbowR: 1.5, armL: [0.3, 0.5, 0], elbowL: 1.6, head: [0, k ? 0 : Math.sin(t * 2) * 0.15, 0.06] }, k < 0.5 ? { eyes: 'half', mouth: 'frown', brow: 'flat' } : { eyes: 'half', mouth: 'grin', brow: 'angry' }); if (k <= 0) fold(neigh); else { reach(neigh, 0, -0.32, 0.62 , 0.36, V3(-1, -0.4, 0)); if (t > 17.2) inHand(mega, neigh, 0, 0, 0.06, 0.02, 0, -0.35); } }
      else { const y = 1.955; put(neigh, 0.35, y, -4.35, lerp(-0.25, 0.3, smooth(seg(t, 18, 20.3))), { armL: [2.4 + Math.sin(t * 9) * 0.35, 0.35, 0], elbowL: 0.3, spine: [0.08, 0, 0], legR: [0.05, 0.12], legL: [-0.05, 0.12] }, { eyes: 'open', mouth: talk(t), brow: 'angry' }); reach(neigh, 0, -0.27, 0.78, 0.4, V3(-1, -0.6, 0)); inHand(mega, neigh, 0, 0, 0.1, 0.02, 0, -0.75); mega.updateMatrixWorld(true); info.mega = mega.localToWorld(V3(0, 0, 0.35));
        const c = [[lead[0], -1.55, -1.3], [res[4], -2.7, 0.2], [res[0], 1.7, -1.2], [res[2], 2.9, 0.3], [res[3], 4.3, -0.9]]; c.forEach(([ch, x, z], i) => { if (i === 0) ch = res[1]; put(ch, x, 0, z, Math.atan2(-x, -4.3 - z), { ...cheer(t, i), armL: [0.1, 0.15, 0], elbowL: 0.3 }, joy); inHand(smallN[i], ch, 0, 0, -0.2, 0, 0, -ch.group.rotation.y); });
        drops.forEach((g, i) => { const k = easeOutBack(seg(t, 20.85 + i * 0.47, 21.25 + i * 0.47), 1.2); if (k <= 0) return; show(g, g.userData.x, 0, 0); const h = 8.6 * k; g.userData.m.scale.set(1, h, 1); g.userData.m.position.set(0, 12.6 - h / 2, -9.85); for (let q = 0; q < 4; q++) puff(V3(g.userData.x - 0.9 + q * 0.6, 12.6 - h, -9.6), 0.5, 0.4 * (1 - seg(t, 21.2 + i * 0.47, 21.6 + i * 0.47))); }); }
    } else if (t < 30.0) { seven(); // the declaration
      show(stage, -16, 0.025, -4); show(bGov, -16, 3.35, -5.3); show(podH, -16, 0.565, -3.35); put(heroS, -16, 0.565, -4.15, 0, { spine: [0, 0, 0] }, t < 28 ? { mouth: talk(t), brow: 'angry' } : joy); if (t < 28) { reach(heroS, 0, -0.14, 0.45, 0.42); reach(heroS, 1, 0.16, 0.45, 0.42); inHand(scroll, heroS, 0, 0.13, 0.08, 0.075, -0.15, Math.PI); } else reach(heroS, 0, -0.27, 0.93, 0.2, V3(-1, 0.1, 0));
      show(bigPole, -12.9, 0.025, -4.2); const k = smooth(seg(t, 27.9, 29.3)); bigPole.userData.cloth.position.y = lerp(2.4, 6.9, k); const pos = [[-18.0, -0.4], [-17.0, 0.5], [-11.7, -0.6], [-12.2, 0.7], [-18.9, 0.7]]; res.forEach((c, i) => put(c, pos[i][0], 0.025, pos[i][1], Math.PI + (pos[i][0] + 16) * 0.16 - (t > 28 ? 0.35 : 0), t > 28 ? cheer(t, i) : {}, joy)); if (t > 28.6) confetti(-14.5, 3.2, -3.4, t - 28.6, 4); info.hero = heroS;
    } else if (t < 37.3) { seven(); // diplomacy: the same handshake, the partner changes
      show(carpet, -16, 0.04, -1); const HT = [33.62, 34.72, 35.5, 36.18]; let n = 0; HT.forEach((a, i) => { if (t >= a) n = i; }); const u = t - HT[n], e = (HT[n + 1] ?? 37.3) - HT[n]; const inn = easeOut(seg(u, 0, 0.2)), out = easeIn(seg(u, e - 0.14, e)); const x = -15.52 + (1 - inn) * 2.4; const shake = Math.sin(u * 22) * 0.045 * seg(u, 0.18, 0.3); info.emb = n + (u > 0.25 ? 1 : 0); info.embT = HT[n] + 0.25;
      put(heroS, -16.48, 0.058, -1, Math.PI / 2 - 0.22, {}, joy); put(lead[n], x + (n < 3 ? out * 2.4 : 0), 0.058, -1, -Math.PI / 2 + 0.22, {}, u > 0.2 ? joy : { mouth: 'smile' }); const hx = -16, hy = 1.0 + shake; if (inn > 0.75 && !(n < 3 && out > 0.05)) { armTo(heroS, 0, V3(hx - 0.015, hy, -0.9), V3(-0.5, -0.8, -0.2)); armTo(lead[n], 0, V3(hx + 0.015, hy + 0.01, -0.9), V3(-0.5, -0.8, -0.2)); } else { armTo(heroS, 0, V3(hx - 0.015, 1.0, -0.9), V3(-0.5, -0.8, -0.2)); }
      show(flags.a, 0, -9, 0); flags.a.visible = false; const fk = flags[FK[n]]; show(heroFlags[0], -17.75, 0.03, -2.7); show(fk, -15.35, 0.03 , -2.7); show(heroFlags[1], -19.6, 0.03, -2.9); info.hero = heroS;
    } else if (t < 44.2) { // superpowers behind the neighbour
      seven(); put(neigh, 0.35, 1.955, -4.7, Math.PI, { armR: [2.2, 0.75, 0], armL: [2.2, 0.75, 0], elbowR: 0.2, elbowL: 0.2, spine: [-0.08, 0, 0], legR: [0.03, 0.12], legL: [-0.03, 0.12] }, { eyes: 'half', mouth: 'grin', brow: 'angry' }); const k = easeOut(seg(t, 42.5, 43.5)); [[-3.7, 1.7], [0.2, 5.6], [4.1, 1.7]].forEach(([x, z], i) => tankTo(tanksR[i], x, z + (1 - k) * 9, Math.PI / 2, 0, 0.12)); [lead[0], lead[1], lead[2], lead[3]].forEach((c, i) => put(c, [-1.52, 1.62, 2.6, 3.55][i], 0, [-5.2, -5.4, -4.6, -5.4][i], Math.PI, { armR: [0.6, 0.35, 0], armL: [0.6, 0.35, 0], elbowR: 1.7, elbowL: 1.7 }, { eyes: 'half', mouth: 'flat', brow: 'angry' })); [lead[0], lead[1], lead[2], lead[3]].forEach((c) => fold(c)); [0, 1, 2].forEach((i) => jet(i, -3 + i * 3 + (i % 2) * 0.5, 7.7 + (i === 1 ? 1.1 : 0), 26 - (t - 42.5) * 11, Math.PI / 2));
    } else if (t < 55.5) { seven(); hc = false; // the standoff
      const k = easeOut(seg(t, 53.4, 53.9)); const push = Math.sin(t * 26) * 0.012; put(heroS, -0.56 + push, 0, 1.0, Math.PI / 2, { spine: [0.2 * k, 0, 0], armR: [-0.3, 0.3, 0], armL: [-0.3, 0.3, 0], elbowR: 0.9, elbowL: 0.9, legR: [0.35, 0.05], legL: [-0.3, 0.05] }, { eyes: 'open', mouth: 'frown', brow: 'angry' }); put(neigh, 0.58 + push, 0, 1.0, -Math.PI / 2, { spine: [0.2 * k, 0, 0], armR: [-0.3, 0.3, 0], armL: [-0.3, 0.3, 0], elbowR: 0.9, elbowL: 0.9, legR: [0.35, 0.05], legL: [-0.3, 0.05] }, { eyes: 'half', mouth: 'frown', brow: 'angry' }); info.hero = heroS;
      [[-5.8, 0.6], [-6.8, 4.0]].forEach(([x, z], i) => tankTo(tanksB[i], x, z, -0.05, 0, 0.03)); [[5.8, 0.6], [6.8, 4.0]].forEach(([x, z], i) => tankTo(tanksR[i], x, z, Math.PI + 0.05, 0, 0.03)); [0, 1].forEach((i) => { put(sold[i], -2.3 - i * 0.2, 0, -0.5 + i * 3.1, Math.PI / 2, { ...SALUTE }, { eyes: 'half', brow: 'angry' }); put(lead[i], 2.3 + i * 0.2, 0, -0.5 + i * 3.1, -Math.PI / 2, {}, { eyes: 'half', brow: 'angry' }); fold(lead[i]); });
    } else if (t < 69.24) { seven(); hc = false; info.hero = heroM; // the marshal: parade, then the UFO
      show(stage, -16, 0.025, -4); show(bCoal, -16, 3.35, -5.3); show(heroFlags[0], -19.4, 0.03, -4.6); show(heroFlags[1], -13.3, 0.03, -4.6); const dn = seg(t, 66.38, 66.4);
      if (t < 62.76) { put(heroM, -16, 0.565, -3.4, 0, { ...SALUTE }, t < 59.2 ? { eyes: 'half', mouth: 'smile', brow: 'angry' } : { eyes: 'open', mouth: 'smile' }); reach(heroM, 0, -0.27, 0.93, 0.2, V3(-1, 0.1, 0));
        [0, 1, 2, 3].forEach((i) => put(off[i], [-18.0, -17.1, -14.9, -14.0][i], 0.565, -4.3, 0, clap(t, i), joy)); const x0 = -31 + (t - 57.6) * 3.6; sold.forEach((c, i) => { const x = x0 + 5 - Math.floor(i / 2) * 1.35; put(c, x, 0, 3.6 + (i % 2) * 1.2, Math.PI / 2, { ...walkPose(t * 9.0, 0.6), kneeR: Math.max(0, -Math.cos(t * 9)) * 0.3, kneeL: Math.max(0, Math.cos(t * 9)) * 0.3, head: [0, 0.55, 0] }, { mouth: 'frown', brow: 'angry' }); }); [0, 1, 2].forEach((i) => tankTo(tanksB[i], x0 - 1.8 - i * 6.2, 4.2, 0, 0, 0.12)); if (t > 60.8) [0, 1, 2, 3, 4].forEach((i) => jet(i, -40 + (t - 60.8) * 26 - Math.abs(i - 2) * 3.4, 12.5 + Math.abs(i - 2) * 0.5, -2 + (i - 2) * 3.4)); }
      else { const up = smooth(seg(t, 63.3, 63.7)); const uy = lerp(34, 7.8, easeOut(seg(t, 63.6, 65.2))) + (t > 68.7 ? easeIn(seg(t, 68.75, 69.24)) * 3 : 0); const bm = smooth(seg(t, 65.0, 65.3)); ufo(0, -16, uy, -0.2, t > 64.6 ? bm * 0.6 : 0, uy - 0.65);
        if (t < 66.4) { put(heroM, -16, 0.565, -3.4, 0, { head: [-0.5 * up, 0, 0], spine: [-0.08 * up, 0, 0], armR: [0.1 + 0.25 * up, 0.35, 0], armL: [0.1 + 0.25 * up, 0.35, 0], elbowR: 0.4 + up * 0.4, elbowL: 0.4 + up * 0.4 }, up > 0.5 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { mouth: 'smile' }); }
        else { const lift = easeIn(seg(t, 68.65, 69.24)) * 5; put(heroM, -16, 0.03 + lift, -1.2, 0, lift > 0 ? { armR: [1.4, 1.1, 0], armL: [1.4, 1.1, 0], legR: [0.5, 0.2], legL: [-0.3, 0.2], kneeR: 0.8 } : { head: [0.05, 0, 0] }, lift > 0 ? shock : t < 67.3 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : joy); }
        if (t > 65.25) { const a = aliens[2]; const y = lerp(5.6, 0.03, easeOut(seg(t, 65.25, 66.3))) + easeIn(seg(t, 68.75, 69.24)) * 5; show(a, -16, y, 0.55, Math.PI); a.userData.size(1.05); const g = smooth(seg(t, 66.7, 67.05)) ; const back = smooth(seg(t, 67.6, 67.9)); a.userData.pose({ t, fwd: [0, g * (1 - back) * 1.5], up: [t > 67.9 && t < 68.7 ? 0.8 + Math.sin(t * 12) * 0.12 : 0, 0.05] }); if (t > 66.7 && t < 68.65) { if (t > 66.95) armTo(heroM, 0, V3(-16.08, 1.12, -0.62), V3(-0.5, -0.8, -0.1)); const h = seg(t, 67.2, 67.45); medal.visible = true; a.updateMatrixWorld(true); const p = a.userData.arms[1].userData.js[1].getWorldPosition(V3(0, 0, 0)).add(V3(0, 0.02, -0.14)); const q = heroM.hands[0].localToWorld(V3(0, -0.05, 0)).add(V3(0.0, 0.17, 0.02)); medal.position.copy(p.lerp(q, smooth(h))); medal.rotation.set(0, Math.PI / 2 + Math.sin(t * 3) * 0.4, 0); } } }
    } else if (t < 76.64) { seven(); hc = false; info.hero = heroM; // victory
      const k = easeOut(seg(t, 73.7, 74.5)); [[0, 8.4, -2.8], [-6.5, 11.8, -5], [6.5, 11.6, -5], [-4.2, 15.5, -9], [4.6, 15.8, -9]].forEach(([x, y, z], i) => ufo(i, x, y + (1 - k) * 14, z, i === 0 ? 0.6 : 0, y - 0.65)); const sh = Math.sin(t * 34) * 0.02; put(neigh, 1.5 + sh, 0, -1.5, 0.05, { armR: [2.3 + Math.sin(t * 10) * 0.25, 0.35, 0], elbowR: 0.35, armL: [2.3, 0.45, 0], elbowL: 0.4, kneeR: 0.35, kneeL: 0.35, legR: [0.35, 0.05], legL: [0.35, 0.05], hipY: -0.06 }, { eyes: t < 75.6 ? 'wide' : 'squeeze', mouth: 'wavy', brow: 'worried' }); inHand(whiteFlag, neigh, 0, 0, -0.35, 0, 0, 0, -Math.sin(t * 10) * 0.18);
      aliens.forEach((a, i) => { show(a, [-3.6, -2.55, -4.6][i], 0, [-0.7, 0.1, 0.3][i], 0.9); a.userData.size(1); a.userData.pose({ t: t + i, up: [0.9, 0.9] }); }); put(heroM, -1.55, 0, -0.3, 1.2, { armR: [2.7, 0.35, 0], elbowR: 0.1, armL: [0.5, 0.4, 0], elbowL: 1.4 }, joy); if (t > 75.5) confetti(1.5, 2.2, -1.2, t - 75.5, 3);
    } else { hc = false; info.hero = heroM; // home: the car simply stands one spot to the right
      carAt(redCar, 3, M.LOTZ, Math.PI / 2); const HX = -0.6, y = lerp(5, 0, easeOut(seg(t, 76.55, 77.05))), u = seg(t, 77.1, 77.7); if (t < 80.95) { if (t < 77.6) ufo(0, HX, 9 + easeIn(seg(t, 77.0, 77.6)) * 14, 3.6, 1 - seg(t, 77.0, 77.2), 8.4); walkTo(heroM, HX, 3.6, HX, 1.3, y, u, t < 77.72 ? joy : { eyes: 'wide', mouth: t > 78.1 ? 'open' : 'o', brow: 'up' }, 5.2, t < 77.1 ? { armR: [0.4, 0.5, 0], armL: [0.4, 0.5, 0] } : t > 77.7 ? { armR: [0.15, 0.2, 0], armL: [0.15, 0.2, 0], spine: [0.05, 0, 0], head: [0.08, 0, 0] } : {}); }
      else { const tw = t < 82.0 && Math.sin(t * 40) > 0.5; put(heroM, HX, 0, 1.3, Math.PI, { armR: [0.03, 0.1, 0], armL: [0.03, 0.1, 0], elbowR: 0.08, elbowL: 0.08, spine: [0.08, 0, 0], head: [0.12, 0, 0.05] }, { eyes: tw ? 'half' : 'open', mouth: 'flat', brow: 'flat' }); [[0, 7.6, 9], [-7.4, 9.5, 8], [7.0, 9.6, 8], [-3.8, 12.6, 13], [4.2, 12.9, 13]].forEach(([x, q, z], i) => ufo(i, x, q, z, 0)); [[-7.4, 7.4], [6.4, 7.4]].forEach(([x, z], i) => tankTo(tanksB[i], x, z, i ? 2.0 : 1.14, 0, 0.0)); aliens.forEach((a, i) => { show(a, [-2.6, 1.5, 2.9][i], 0, [3.6, 3.7, 4.2][i], Math.PI); a.userData.size(1); a.userData.pose({ t: t + i, up: [0, 0], fwd: [0.2, 0.2] }); }); }
      heroM.group.rotation.y = Math.PI; heroM.group.updateMatrixWorld(true); put(neigh, 3.55, 0, -1.75, t < 80.9 ? -0.45 : -0.75, { armL: [2.55, 0.35 + Math.sin(t * 11) * 0.25, 0], elbowL: 0.35, armR: [0.8, 0.12, 0.3], elbowR: 1.55, head: [0, 0, 0.08] }, { eyes: 'happy', mouth: Math.sin(t * 15) > 0 ? 'grin' : 'smile' }); inHand(mug, neigh, 0, 0, 0.03, 0.02); }
    heroCar.visible = false; if (hc && t < TEASE) carAt(heroCar, -6.8, 1.1, 0.0);
  }
  const medalFall = (t) => { const m = medals[2]; if (!m.userData.p) m.userData.p = m.position.clone(); const u = Math.max(0, t - 81.35); m.position.copy(m.userData.p); m.rotation.z = 0; if (t >= 81.35) { m.rotation.z = u * 9; m.position.y -= 3.2 * u * u * 1.4; m.position.z += u * 0.25; m.visible = u < 0.65; } else m.visible = true; };
  function office(t) {
    info.hero = heroS;
    if (t < 15.84) { const st = Math.abs(Math.sin((t - 12.6) * 8)); put(heroS, 0, 0, -2.15, 0, {}, { eyes: 'half', mouth: 'smile', brow: 'angry' }); reach(heroS, 0, -0.16, 0.28 + st * 0.22, 0.5); reach(heroS, 1, 0.24, 0.2, 0.42); const p = heroS.hands[0].getWorldPosition(V3(0, 0, 0)); show(stamper, p.x, p.y - 0.27, p.z); show(scroll, 300, 0.862, -1.45, 0, -Math.PI / 2);
      const tt = [13.2, 13.65, 14.2, 14.75], X = [-1.25, 1.25, -1.75, 1.75], Z = [-2.15, -2.15, -1.0, -1.0]; off.forEach((c, i) => { const u = seg(t, tt[i], tt[i] + 0.5); if (u <= 0) return; const s = Math.sign(X[i]); put(c, X[i] + s * (1 - easeOut(u)) * 2.0, 0.04, Z[i], u < 1 ? -s * Math.PI / 2 : -s * 0.25, u < 1 ? walkPose(u * 10, 0.42) : { ...SALUTE }, { mouth: 'smile' }); if (u >= 1) reach(c, 0, -0.27, 0.93, 0.2, V3(-1, 0.1, 0)); }); }
    else if (t < 31.98) { const k = seg(t, 30.5, 31.9); show(book, 300, 0.842, -1.12); book.userData.draw(k); const L = [6, 0, 0]; void L; const line = Math.min(5, Math.floor(k * 6)), f = k * 6 - line; const x = 0.06 + clamp(f) * 0.4, z = -1.12 + (-0.5 + (170 + line * 126) / 1024) * 0.76; show(quill, 300 + x, 0.932, z, 0, 0.25 + Math.sin(t * 40) * 0.06, -0.4); show(fist, 300 + x + 0.075, 0.99, z + 0.055); fist.scale.setScalar(0.8); }
    else { put(heroS, 0, 0, -2.15, 0, { armR: [2.6, 0.2, 0], elbowR: 0.15, armL: [0.5, 0.3, 0], elbowL: 1.3 }, joy); inHand(scroll, heroS, 0, 0, 0.2, 0.09); const X = [-1.25, 1.25, -1.75, 1.75], Z = [-2.15, -2.15, -1.0, -1.0]; X.forEach((x, i) => put(off[i], x, 0.04, Z[i], -Math.sign(x) * 0.25, t > 32.4 ? clap(t, i) : {}, joy)); }
  }
  function red(t) {
    if (t < 40.95) { const st = t > 39.55; put(neigh, 0, 0, -2.1, st ? 0 : 0.2, { head: [0, 0, 0.1] }, st ? { eyes: 'half', mouth: 'grin', brow: 'angry' } : { eyes: 'half', mouth: t > 38.3 ? 'grin' : 'smile', brow: 'angry' }); if (!st) { const k = smooth(seg(t, 37.9, 38.25)); if (k > 0) reach(neigh, 0, lerp(-0.25, -0.37, k), lerp(0.2, 1.05 + Math.sin(t * 14) * 0.02, k), lerp(0.2, 0.17, k), V3(-1, -0.2, 0.1)); } else { reach(neigh, 0, -0.1 + Math.sin(t * 18) * 0.05, 0.17, 0.5); reach(neigh, 1, 0.24, 0.2, 0.42); { const h = neigh.hands[0].getWorldPosition(V3(0, 0, 0)); show(quill, h.x - 0.03, h.y - 0.17, h.z + 0.07, 0, -0.12, 0.14); } }
      lead.forEach((c, i) => { const x = [-1.05, 1.05, -1.85, 1.85][i]; put(c, x, 0.04, i < 2 ? -2.2 : -1.55, -Math.sign(x) * 0.35, st ? clap(t, i) : {}, st ? joy : { eyes: 'half' }); if (!st) fold(c); }); show(pact, 340, 0.848, -1.14); }
    else { show(pact, 340, 0.848, -1.14); const TS = [41.1, 41.42, 41.74, 42.06], X = [-0.34, -0.11, 0.12, 0.35]; TS.forEach((a, i) => { if (t > a) show(prints[i], 340 + X[i], 0.8565, -0.93, i * 0.2 - 0.3, 0).rotation.set(-Math.PI / 2, 0, i * 0.2 - 0.3); }); let i = 0; TS.forEach((a, k) => { if (t > a - 0.16) i = k; }); const d = Math.abs(t - TS[i]); show(stamper, 340 + lerp(X[Math.max(0, i - 1)], X[i], smooth(seg(t, TS[i] - 0.16, TS[i] - 0.05))) + (t > 42.2 ? (t - 42.2) * 1.5 : 0), 0.856 + Math.min(0.3, d * 2.4), -0.93); }
  }
  function blue(t) { info.hero = heroS; show(podN, 380, 0.04, -1.25); const k = smooth(seg(t, 44.7, 45.0)); put(heroS, 0, 0.04, -2.0, 0, { armR: [lerp(0.2, 2.45, k), 0.15, 0], elbowR: lerp(0.4, 0.35, k), armL: [0.75, 0.15, 0], elbowL: 0.6 }, t > 46.42 ? joy : { mouth: talk(t), brow: 'angry' }); if (k > 0.55) inHand(appl, heroS, 0, 0, 0.2, 0.09); [off[0], lead[2]].forEach((c, i) => { const x = [-1.35, 1.35, -2.15, 2.15][i]; put(c, x, 0.04, i < 2 ? -1.9 : -1.2, -Math.sign(x) * 0.4, t > 46.3 ? clap(t, i) : {}, t > 46.3 ? joy : { mouth: 'smile' }); }); }
  function dist(t) { let n = 0; DH.forEach((h) => { const t0 = DT[h.i]; const k = seg(t, t0, t0 + 0.45); if (k > 0.2) { n++; info.houseT = t0 + 0.1; } const c = h.base.clone().lerp(new THREE.Color(0x5a8cf0), smooth(k)); h.g.userData.wall.color.copy(c); h.g.userData.side.color.copy(c); const b = Math.sin(k * Math.PI) * 0.12; h.w.scale.set(1 + b * 0.5, 1 - b + Math.sin(k * Math.PI * 2) * 0.05, 1 + b * 0.5); h.f.visible = k > 0.1; h.f.scale.setScalar(Math.max(0.01, easeOutBack(seg(t, t0 + 0.05, t0 + 0.4), 2.5))); if (k > 0 && k < 1) for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; puff(V3(h.w.position.x + Math.cos(a) * (6 + k * 4), 0.8 + k, 700 + h.w.position.z + Math.sin(a) * (6 + k * 4)), 3 + k * 3, 0.55 * (1 - k)); } }); info.houses = Math.max(1, n); }
  function globeS(t) {
    globe.quaternion.copy(gQ(t)); const p = Math.pow(seg(t, 47.0, 53.2), 0.8); gU.uP.value = t < 55 ? lerp(0.05, 1.02, p) : 1.02; gU.uRed.value = t < 55 ? 0 : 1; gU.uAl.value = t < 55 ? 0 : 0.5 + 0.5 * Math.sin(t * 9); info.countries = Math.max(1, Math.round(gU.uP.value * 56)); gFlags.forEach((f) => { const k = t < 55 ? easeOutBack(seg(t, f.t0, f.t0 + 0.3), 2.5) : 0; f.w.visible = k > 0.01; f.w.scale.setScalar(Math.max(0.01, k)); });
    if (t < 55) { info.hero = heroS; put(heroS, 0, R - 0.0, 0, 0, { ...walkPose((t - 46.94) * 8.2, 0.5, 0.25), armL: [2.4 + Math.sin(t * 6) * 0.15, 0.25, 0], elbowL: 0.2 }, joy); inHand(smallH[0], heroS, 1, 0, -0.25, 0); ufos.forEach(() => {}); }
    else { [[heroS, -0.3, tanksB[0]], [neigh, 0.3, tanksR[0]]].forEach(([c, a, k], i) => { const d = i ? 1 : -1; const pp = onGlobe(a, 0.12).sub(V3(...O.globe)); put(c, pp.x, pp.y, pp.z, 0, { armR: i ? [0.5, 0.4, 0] : [1.5, 0.2, 0], elbowR: i ? 1.5 : 0.1, armL: i ? [1.5, 0.2, 0] : [0.5, 0.4, 0], elbowL: i ? 0.1 : 1.5 }, { eyes: 'open', mouth: talk(t + i), brow: 'angry' }); c.group.rotation.set(0.12, -d * 1.0, -a, 'ZXY'); c.group.scale.setScalar(c.s * 1.25); const q = onGlobe(a * 2.6, 0.05); show(k, q.x, q.y, q.z); k.rotation.set(0, i ? Math.PI : 0, -a * 2.6, 'ZYX'); k.scale.setScalar(0.5); k.userData.tur.rotation.y = 0; k.userData.gun.rotation.z = 0.35; if (k.userData.flag) k.userData.flag.rotation.y = i ? Math.PI : 0; });
      missiles.forEach((m, i) => { const t0 = 55.55 + i * 0.17, u = seg(t, t0, t0 + 1.15); if (u <= 0) return; const s = i % 2 ? 1 : -1; const at = (v) => { const a = lerp(s * (0.85 + hash(i) * 0.25), -s * (0.75 + hash(i * 3) * 0.3), v), f = lerp(-0.12 - hash(i * 5) * 0.3, -0.1 - hash(i * 7) * 0.3, v); return onGlobe(a, f, Math.sin(v * Math.PI) * (3.0 + hash(i) * 1.6)); }; if (u < 1) { const a = at(u), b = at(Math.min(1, u + 0.01)); m.visible = true; m.position.copy(a); m.scale.setScalar(0.7); m.quaternion.setFromUnitVectors(V3(0, 1, 0), b.sub(at(u - 0.01)).normalize()); for (let k = 1; k < 7; k++) if (u - k * 0.035 > 0) puff(at(u - k * 0.035), 0.3 + k * 0.09, 0.6 - k * 0.08, k < 2 ? 0xffc060 : 0xffffff); } else { const e = seg(t, t0 + 1.15, t0 + 1.6); for (let k = 0; k < 5; k++) puff(at(1).add(V3(hash(k + i) - 0.5, hash(k * 3 + i) * 0.7, hash(k * 5 + i) - 0.5).multiplyScalar(e * 1.6)), 0.8 + e * 1.8, 0.9 * (1 - e), k % 2 ? 0xff8a2a : 0xffe08a); } }); }
  }
  function councilS(t) { info.hero = heroM; show(podS, 0, 0.02, -900 - 0.3, Math.PI); const sp = t > 70.74 && t < 72; put(heroM, 0, 0.02, 0.5, Math.PI, sp ? { armR: [1.5, 0.35, 0], elbowR: 0.15 + Math.abs(Math.sin(t * 8)) * 0.4, armL: [0.75, 0.2, 0], elbowL: 0.7 } : { armR: [0.75, 0.2, 0], armL: [0.75, 0.2, 0], elbowR: 0.7, elbowL: 0.7 }, sp ? { mouth: talk(t), brow: 'angry' } : { mouth: 'smile' }); holo.rotation.y = t * 0.8; holo.visible = t < 70.74 || t > 72; let v = 0; const ord = [0, 5, 1, 6, 7, 2, 8, 3, 9, 4, 10, 11]; seats.forEach((s, i) => { const t0 = 72.1 + ord.indexOf(i) * 0.12, k = t < 72 ? 0 : easeOutBack(seg(t, t0, t0 + 0.25), 1.8); if (k > 0.5) v++; s.a.userData.pose({ t: t + i, up: [k, i % 3 ? 0 : k] }); s.lamp.color.set(k > 0.5 ? 0x4aff6a : 0x4a78ff); s.lamp.emissive.set(k > 0.5 ? 0x2aff4a : 0x3a68ff); }); info.votes = v; }
  const RUN = { yard, office, red, blue, dist, globe: globeS, council: councilS }; const SUN = V3(0.42, 0.78, 0.5).normalize();

  return {
    render(t0) {
      const t = DBT ?? t0; T = t; M.FLAG_T.value = t; const cur = setAt(t); off0 = O[cur]; info.houses = 1; info.hero = heroC;
      for (const k in S) S[k].visible = k === cur; for (const o of H) o.visible = false; np = 0; for (const p of puffs) p.visible = false; for (const c of people) c.group.scale.setScalar(c.s); for (const k of [...tanksB, ...tanksR]) k.scale.setScalar(1); for (const u of ufos) u.userData.setBeam(5, 0);
      YD.update(t, t < 2.6 || (t > 4.2 && t < 42.5) || t > 76.64); RUN[cur](t); medalFall(t);
      // ---- sky / light per set ----
      const inside = ['office', 'red', 'blue'].includes(cur), sp = cur === 'globe' || cur === 'council'; const dusk = cur === 'yard' ? smooth(seg(t, 62.9, 64.2)) * (t < 69.24 ? 1 : 0) + (t > 73.7 && t < 76.64 ? 0.75 : 0) : 0;
      skyMesh.visible = !sp; space.visible = sp; scene.background = sp ? new THREE.Color(0x0c1030) : null; skyU.top.value.set(0x3f92e4).lerp(new THREE.Color(0x182058), dusk); skyU.hor.value.set(0xd8ecfa).lerp(new THREE.Color(0x6a4a9a), dusk); skyU.night.value = dusk * 0.7; skyU.sunCol.value.set(0xfff0c0).multiplyScalar((1 - dusk) * 0.8); scene.fog.color.copy(skyU.hor.value); scene.fog.near = sp ? 1500 : cur === 'dist' ? 130 : 70; scene.fog.far = sp ? 1900 : 420;
      hemi.intensity = (inside ? 1.2 : sp ? 0.95 : 1.0) * (1 - dusk * 0.42); hemi.color.set(sp ? 0xc8d4ff : 0xeef4ff).lerp(new THREE.Color(0xa8b0ff), dusk); hemi.groundColor.set(inside ? 0xb89878 : sp ? 0x5a5a90 : 0xa89878);
      sun.intensity = (inside ? 1.9 : cur === 'council' ? 1.7 : cur === 'globe' ? 2.3 : 2.6) * (1 - dusk * 0.62); sun.color.set(0xfff0d4).lerp(new THREE.Color(0xb8c0ff), dusk); fill.intensity = inside ? 0.6 : sp ? 0.8 : 0.7;
      // ---- camera ----
      const resolve = { focus: (k) => { const c = k === 'H' ? info.hero : neigh; const v = c.head.localToWorld(V3(0, 0.3, 0)); return v.toArray(); } }; const camAt = makeCam(resolve);
      const [cp1, ct1, fov] = camAt(t); const [cp0, ct0, fov0] = camAt(Math.max(0, t - 1 / 30)); cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0] + off0[0], DBG[1], DBG[2] + off0[2]); cam.lookAt(DBG[3] + off0[0], DBG[4], DBG[5] + off0[2]); cam.fov = DBG[6] || 40; }
      const shake = wobble(t, 0.4, 9, 6) * 0.05 + (t > 2.9 && t < 3.9 ? Math.sin(t * 60) * 0.012 : 0) + [41.1, 41.42, 41.74, 42.06].reduce((a, k) => a + wobble(t, k, 12, 14) * 0.012, 0) + (t > 55.5 && t < 57.6 ? Math.sin(t * 50) * 0.02 : 0); if (!DBG) cam.position.y += shake;
      cam.updateProjectionMatrix(); camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld(); skyMesh.position.set(cam.position.x, 0, cam.position.z); space.position.copy(cam.position);
      const tg = V3(...ct1); const f = cur === 'yard' ? V3(clamp(tg.x, -18, 6), 0, clamp((tg.z + cp1[2]) / 2, -5, 3)) : cur === 'globe' ? V3(...O.globe) : cur === 'council' ? V3(0, 0, -903) : V3(off0[0], 0, off0[2] - (inside ? 0.5 : 0)); const dir = inside ? V3(0.35, 0.75, 0.85).normalize() : cur === 'council' ? (t > 70.73 && t < 72 ? V3(-0.5, 0.65, -0.8) : V3(0.4, 0.9, 0.55)).normalize() : cur === 'globe' ? V3(0.45, 0.7, 0.75).normalize() : SUN; shadowExt(cur === 'dist' ? 52 : cur === 'globe' ? 10 : inside ? 6 : cur === 'council' ? 13 : 17); sun.target.position.copy(f); sun.position.copy(f).addScaledVector(dir, 60); fill.target.position.copy(f); { const back = cur === 'yard' && cp1[2] < ct1[2]; fill.position.copy(f).add(V3(-8, 6, back ? -14 : 14)); if (back) fill.intensity = 1.6; } // shots towards +z: the soft light comes from the camera side
      const a = tg.clone().project(cam), b = tg.clone().project(camPrev); const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); { const L = vel.length(); if (L < 0.012) vel.set(0, 0); else vel.setLength(Math.min(0.06, (L - 0.012) * 1.2)); } const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3 || isCutNear(t)) vel.set(0, 0); blur.enabled = !DBG && vel.length() > 0.003 && isWhip(t); blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      // ---- grade ----
      const g = grade.uniforms; g.time.value = t; g.sat.value = 1.24; g.contrast.value = 1.09; g.vignette.value = 0.24; g.grain.value = 0.012; g.vhs.value = t > REW - 0.02 && t < 4.2 ? 1 : 0; g.tint.value.set(1, 1, 1); if (t > 55.5 && t < 57.6) { const q = 0.5 + 0.5 * Math.sin(t * 9); g.tint.value.set(1.06, 1 - 0.1 * q, 1 - 0.1 * q); } g.flash.value = [[0.95, 0.12], [30.0, 0.1], [75.5, 0.15], [69.24, 0.2]].reduce((s, [k, v]) => s + Math.max(0, 1 - Math.abs(t - k) / 0.08) * v, 0);
      composer.render(); hud.draw(t, cam, info);
    },
  };
}
