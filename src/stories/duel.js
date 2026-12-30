// «Перехитрил на дуэли» — plasticine characters, 9:16, 30 fps. Times = voice-over times (audio/duel_voice.mp3).
// World: a wild-west town square. Duel axis along x: the hero stands at x = HX (+4) facing -x, the gunslinger at x = RX (-4)
// facing +x, the clock tower closes the street behind the gunslinger (x = -15). The hero's LEFT side looks to +z (main camera
// side), his RIGHT side (pocket) to -z. Duels 1–2: hero A (vest, hat, right holster). A year later: hero B (suede western
// hoodie with fringe, hood, right patch pocket hiding a short revolver; left holster for show).
// Hook (0–5.3): a shot knocks the hero's hat off, the gunslinger's challenge, reaction ×5. Duel 1 (clock strikes 12,
// bullet-time, freeze «НЕ УСПЕЛ»), duel 2 (you count, the gun is shot out of your hand), a year passes (time-lapse),
// the return, the challenge «левой рукой», the walk-out with the crowd, duel 3 (he falls, nobody saw the shot), and the
// reveal only at 44.2 «правой рукой… в кармане» (replay + x-ray of the pocket), then the explanation.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import { loadModel } from '../models.js';
import { dressTown5 } from './duel_town5.js';
import * as TX from '../tex.js';
import { makeActor, style5Setup, realizeWorld, metricUV, tinted, cleanHUD, fitBelt, clothAccessory, makeFeltHat, makeRevolver5, makeHolster5, STYLE5 } from '../style5.js';
import { DuelHUD } from './duel_hud.js';
import { puffTex } from './train_models.js';
import { V3, sm, metal, box, cyl, shadowAll, makeCowboyHat, makeRevolver, makeGunBelt, dressHoodie, dressVest, makeBandana, addSpurs, makePlaster, makeGlove,
  makeFacade, makeClockTower, makeBarrel, makeCactus, makeTumbleweed, makeMesa, makeTrough, makeHitchRail, makeBench, makePoster, flashTex } from './duel_models.js';

export const DURATION = 56.5;
const QS = new URLSearchParams(location.search);
const PROBE = new URLSearchParams(location.search).has('probe');
// ---------- стиль 5: --extra "style=5" (docs/style5.md) ----------
const S5 = QS.get('style') === '5';
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = QS.has('st') ? +QS.get('st') : null;

// ---------- key times (voice) ----------
export const T = {
  HAT: 0.12, CHAL: 0.8, BEST: 1.42, WEST: 2.12, REACT: 3.14, YOURS: 4.0, X5: 4.54,
  D1: 5.32, AGREE: 5.68, HONEST: 6.3, CLOCK1: 7.5, STRIKE1: 8.72, FIRE1: 8.92, BUL0: 8.98, HIT1: 9.95, FREEZE1: 10.28, UNF1: 11.3,
  D2: 11.66, ALLOW: 12.88, C1: 13.85, C2: 14.42, C3: 15.02, DRAW2: 15.1, FIRE2: 15.4, FAST2: 16.2, LOSE2: 17.18,
  SAD: 18.48, YEAR: 19.56, BACK: 20.1, PERS: 21.28, THROW: 22.12, LEFT: 24.86, CHANCE: 25.84, ANGRY: 27.3, AGREE3: 28.96,
  OUT: 30.06, CROWD: 31.88, MAD: 34.18, TICK0: 36.88, TICK1: 37.2, TICK2: 37.55, STRIKE3: 37.92, FIRE3: 38.0, FALL: 39.3,
  SPECT: 40.12, NOMOVE: 42.64, RIGHT: 44.2, POCKET: 46.92, FOCUS: 48.04, WATCH: 51.16, EARLY: 52.96, END: 54.2,
};
export const HX = 4, RX = -4, HS = 0.85, RS = 0.95;
const TOWER_X = -15;
// effective world time for character states (replays / rewind)
export function wOf(t) {
  if (t < T.RIGHT) return t;
  if (t < 44.6) return lerp(44.2, 37.85, smooth(seg(t, T.RIGHT, 44.6)));           // VHS rewind back to the duel
  if (t < T.FOCUS) return lerp(37.85, 38.45, smooth(seg(t, 44.6, 47.2)));           // slow replay of the shot (x-ray)
  if (t < T.WATCH) return lerp(36.95, 37.9, seg(t, T.FOCUS, T.WATCH));             // replay: he stares at the left hand
  if (t < 52.9) return lerp(36.88, 37.96, seg(t, T.WATCH, 52.9));                  // replay: you watch the clock
  return t;
}
export const replay = (t) => t >= 44.6 && t < 52.9;
// clock: minutes past 12:00 at world time w
function clockMins(w) {
  const tick = (a, list) => { let m = a; for (const tk of list) m += easeOutBack(seg(w, tk, tk + 0.12), 3); return m; };
  if (w < 18.9) return w < 8.9 ? tick(-3, [7.54, 8.06, T.STRIKE1 - 0.05]) : (w - 8.9) * 0.05;
  if (w < 20.4) return 0.5 + 2400 * smooth(seg(w, 18.9, 20.4));
  if (w < T.TICK0) return -10 + (w - 21.3) * 0.45;
  return tick(-3, [T.TICK1 - 0.04, T.TICK2 - 0.04, T.STRIKE3 - 0.05]);
}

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

// ---------- camera keys: [t, pos, target, fov, ease]  ease: 'cut' = hard cut at t, 'whip' = fast move, null = smooth ----------
const CK = [
  // ===== hook =====
  [0.0, [2.3, 1.78, -0.85], [4, 1.62, 0], 40, 'cut', 'H'],
  [0.72, [2.5, 1.76, -0.75], [4, 1.66, 0], 40, null, 'H'],
  [0.8, [-2.3, 0.95, 1.55], [-4, 1.62, 0], 44, 'cut', 'R'],
  [1.38, [-2.45, 0.92, 1.65], [-4, 1.68, 0], 44, null, 'R'],
  [1.62, [-2.0, 0.38, 2.3], [-4, 1.6, 0], 50, 'whip', 'R'],
  [2.98, [-2.45, 0.5, 2.6], [-4, 1.5, 0], 47, null, 'R'],
  [3.05, [-1.6, 1.45, 2.5], [-4, 1.3, 0.1], 44, 'cut', 'R'],
  [3.95, [-1.7, 1.45, 2.55], [-4, 1.3, 0.1], 43, null, 'R'],
  [4.15, [1.7, 1.4, -2.3], [4, 1.2, 0.05], 44, 'whip', 'H'],
  [5.28, [1.8, 1.4, -2.35], [4, 1.2, 0.05], 43, null, 'H'],
  // ===== duel 1 =====
  [5.32, [6.9, 2.2, -0.45], [-4, 1.5, 0.0], 32, 'cut', 'R'],
  [6.98, [6.6, 2.18, -0.42], [-4, 1.5, 0.0], 30, null, 'R'],
  [7.0, [-2.75, 1.88, 0.15], [-4, 1.84, 0], 44, 'cut', 'R'],
  [7.48, [-2.75, 1.88, 0.15], [-4, 1.84, 0], 40, null, 'R'],
  [7.5, [-7.8, 4.1, 2.7], [-13.25, 5.9, 0], 40, 'cut'],
  [8.7, [-8.9, 4.65, 1.9], [-13.25, 5.9, 0], 33],
  [8.74, [6.7, 2.2, -0.43], [-4, 1.5, 0.0], 31, 'cut', 'R'],
  [8.97, [6.65, 2.2, -0.43], [-4, 1.5, 0.0], 31, null, 'R'],
  [8.98, 'BUL', 'BULT', 40, 'cut'],
  [9.95, 'BUL', 'BULT', 40],
  [9.96, [2.55, 1.32, -2.25], [3.95, 1.1, 0], 40, 'cut', 'H'],
  [10.28, [2.7, 1.25, -2.05], [3.95, 1.05, 0], 39, null, 'H'],
  [11.28, [2.95, 1.15, -1.7], [3.95, 0.98, 0], 37, null, 'H'],
  [11.64, [2.3, 1.5, -2.4], [4.3, 0.6, 0], 44, 'whip'],
  // ===== duel 2 =====
  [11.66, [-7.2, 2.38, 0.55], [4, 1.4, 0.0], 30, 'cut', 'H'],
  [12.48, [-6.95, 2.36, 0.52], [4, 1.4, 0.0], 29, null, 'H'],
  [12.5, [-1.95, 1.72, 2.15], [-4, 1.5, 0], 40, 'cut', 'R'],
  [13.8, [-2.05, 1.72, 2.2], [-4, 1.5, 0], 39, null, 'R'],
  [13.82, [1.95, 1.62, -2.0], [4, 1.42, 0], 40, 'cut', 'H'],
  [15.08, [2.05, 1.62, -2.05], [4, 1.42, 0], 39, null, 'H'],
  [15.1, [6.3, 1.75, -0.72], [2.0, 1.45, 0.05], 36, 'cut', 'R'],
  [15.95, [6.1, 1.8, -0.7], [2.0, 1.75, 0.05], 36, null, 'R'],
  [16.15, [2.2, 1.3, -2.25], [3.9, 1.75, 0], 44, 'whip', 'H'],
  [17.1, [2.1, 1.35, -2.3], [3.9, 1.35, 0], 44, null, 'H'],
  [17.45, [2.0, 1.15, -2.6], [3.9, 0.75, 0], 46, null, 'H'],
  [18.45, [2.05, 1.2, -2.65], [3.95, 0.8, 0], 46, null, 'H'],
  // ===== a year =====
  [18.7, [0.5, 2.0, -0.45], [11, 1.0, 0.1], 40, 'whip', 'H'],
  [20.08, [0.9, 2.2, -0.4], [12, 1.2, 0.1], 38, null, 'H'],
  [20.1, [2.4, 0.5, 0.75], [12, 1.3, 0], 22, 'cut', 'H'],
  [21.26, [2.6, 0.55, 0.72], [11, 1.25, 0], 22, null, 'H'],
  // ===== the challenge =====
  [21.28, [-3.75, 2.3, 1.45], [1.0, 1.4, 0], 34, 'cut', 'H'],
  [22.02, [-3.6, 2.27, 1.4], [0.85, 1.35, 0], 34, null, 'H'],
  [22.25, [0.3, 0.95, 2.4], [-0.4, 0.45, 0.1], 44, 'whip'],
  [23.38, [0.35, 1.0, 2.5], [-0.4, 0.5, 0.1], 44],
  [23.6, [-0.55, 1.55, 2.15], [1.0, 1.35, 0.1], 38, 'whip', 'H'],
  [27.22, [-0.45, 1.52, 1.95], [1.0, 1.4, 0.1], 36, null, 'H'],
  [27.3, [0.7, 1.82, 1.55], [-1.0, 1.75, 0], 36, 'cut', 'R'],
  [30.0, [0.58, 1.82, 1.42], [-1.0, 1.75, 0], 35, null, 'R'],
  // ===== walk-out, crowd =====
  [30.06, [9.5, 5.2, 2.6], [-1.5, 0.8, 0], 46, 'cut'],
  [31.84, [10.5, 6.8, 3.0], [-1.5, 0.6, 0], 46],
  [32.05, [-3.0, 1.8, -0.6], [-3.0, 1.45, -4.9], 44, 'whip'],
  [34.12, [2.0, 1.8, -0.6], [2.0, 1.45, -4.9], 44],
  [34.35, [2.3, 1.6, 2.15], [4, 1.45, 0], 38, 'whip', 'H'],
  [36.84, [2.5, 1.6, 1.9], [4, 1.45, 0], 36, null, 'H'],
  // ===== duel 3 =====
  [36.88, [-8.5, 4.4, 2.2], [-13.25, 5.9, 0], 34, 'cut'],
  [37.18, [-8.7, 4.5, 2.0], [-13.25, 5.9, 0], 32],
  [37.2, [-2.75, 1.86, 0.15], [-4, 1.84, 0], 44, 'cut', 'R'],
  [37.53, [-2.75, 1.86, 0.15], [-4, 1.84, 0], 40, null, 'R'],
  [37.55, [2.85, 1.68, 0.15], [4, 1.67, 0], 44, 'cut', 'H'],
  [37.9, [2.85, 1.68, 0.15], [4, 1.67, 0], 40, null, 'H'],
  [37.92, [-7.2, 2.38, 0.55], [4, 1.3, 0.0], 30, 'cut', 'H'],
  [38.5, [-7.1, 2.38, 0.55], [4, 1.3, 0.0], 30, null, 'H'],
  [38.7, [-2.45, 1.45, 2.6], [-4, 1.15, 0], 42, 'whip', 'RB'],
  [40.1, [-2.3, 1.25, 2.9], [-4.7, 0.55, 0], 42, null, 'RB'],
  [40.3, [-1.0, 1.9, -0.8], [-1.0, 1.5, -4.9], 44, 'whip'],
  [41.38, [-0.4, 1.9, -0.85], [-0.4, 1.5, -4.9], 44],
  [41.55, [2.4, 1.35, 2.3], [4, 1.2, 0.1], 40, 'whip', 'H'],
  [42.6, [2.55, 1.35, 2.2], [4, 1.2, 0.1], 39, null, 'H'],
  [42.64, [3.0, 1.02, 1.4], [4.0, 0.92, 0.35], 36, 'cut', 'HL'],
  [44.58, [3.05, 1.02, 1.35], [4.0, 0.92, 0.35], 35, null, 'HL'],
  // ===== reveal =====
  [44.6, [2.65, 1.05, -1.5], [3.95, 0.98, -0.18], 38, 'cut', 'HP'],
  [45.9, [2.8, 1.05, -1.38], [3.95, 0.98, -0.18], 36, null, 'HP'],
  [46.1, [5.8, 1.25, -1.3], [-4, 1.1, 0.1], 30, 'whip', 'R'],
  [46.85, [5.7, 1.25, -1.25], [-4, 1.1, 0.1], 30, null, 'R'],
  [47.05, [2.95, 1.05, -1.12], [3.95, 0.98, -0.18], 34, 'whip', 'HP'],
  [48.0, [3.05, 1.05, -1.05], [3.95, 0.98, -0.18], 33, null, 'HP'],
  // ===== his focus: your left hand =====
  [48.04, 'RPOV', [4, 0.9, 0.35], 15, 'cut', 'HL'],
  [49.58, 'RPOV', [4, 0.9, 0.35], 13, null, 'HL'],
  [49.6, [-7.2, 2.38, 0.55], [4, 1.1, 0.1], 30, 'cut', 'H'],
  [51.14, [-7.1, 2.38, 0.55], [4, 1.1, 0.1], 30, null, 'H'],
  // ===== you watched the countdown =====
  [51.16, [2.85, 1.69, 0.15], [4, 1.68, 0], 44, 'cut', 'H'],
  [51.8, [2.85, 1.69, 0.15], [4, 1.68, 0], 40, null, 'H'],
  [52.0, [6.6, 1.95, -0.3], [-13, 4.4, 0], 34, 'whip'],
  [52.92, [6.5, 1.95, -0.3], [-13, 4.4, 0], 34],
  [53.1, [2.3, 1.45, -2.05], [4, 1.25, 0], 40, 'whip', 'H'],
  [54.15, [2.4, 1.45, -2.0], [4, 1.25, 0], 39, null, 'H'],
  // ===== final =====
  [54.2, [2.55, 1.35, -1.45], [3.95, 1.15, -0.1], 38, 'cut', 'H'],
  [55.2, [2.3, 1.55, -1.9], [3.9, 1.3, 0], 40, null, 'H'],
  [56.5, [1.4, 2.3, -3.0], [3.4, 1.4, 0], 46, null, 'H'],
];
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

// ---------- poses ----------
// side: 'R' (index 0) or 'L' (index 1). k: 0 hover over the holster, 0.25 hand on the grip, 1 aiming forward
const HOVER = { arm: [0.14, 0.26, 0], el: 0.5 }, GRIP = { arm: [0.02, 0.15, 0], el: 0.2 }, AIM = { arm: [Math.PI / 2 - 0.06, 0.04, 0], el: 0.04 };
function drawArm(k) { const a = k < 0.25 ? HOVER : GRIP, b = k < 0.25 ? GRIP : AIM; const u = k < 0.25 ? smooth(k / 0.25) : smooth((k - 0.25) / 0.75); return { arm: a.arm.map((v, i) => lerp(v, b.arm[i], u)), el: lerp(a.el, b.el, u) }; }
const talkMouth = (t, on = true) => (on && Math.sin(t * 19) > -0.1 ? 'open' : 'flat');

export async function init(renderer, W, Hh, Q) {
  if (!S5) for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xf0d8b0, 50, 380);
  const cam = new THREE.PerspectiveCamera(40, W / Hh, 0.1, 2000) /* tighter depth range: no ground z-fighting */; const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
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
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), skyMat); scene.add(skyDome);
  const hemi = new THREE.HemisphereLight(0xf0f0ff, 0x9a7a50, 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.7); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 80 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xd8e4ff, 0.5); fill.position.set(-6, 5, 18); scene.add(fill);
  const SUN_DAY = (S5 ? V3(...STYLE5.sunDir) : V3(5, 14, 9)).normalize();

  // ---------- ground ----------
  const sT = TX.sand(12); for (const t of [sT.map, sT.bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); }
  const groundTex = canvasTex(1024, 1024, (g, w, h) => { g.drawImage(sT.map.image, 0, 0, w, h); g.fillStyle = 'rgba(190,130,70,0.28)'; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, rr = 30 + r() * 120; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(${r() > 0.5 ? '120,80,40' : '250,225,180'},0.18)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); } }, [1, 1]);
  groundTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  let groundMesh = null;
  { const g = new THREE.PlaneGeometry(2400, 2400, 160, 160) /* subdivided: huge 2-triangle plane shimmered */; g.rotateX(-Math.PI / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 6, p.getZ(i) / 6);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: groundTex, bumpMap: sT.bump, bumpScale: 1.5, roughness: 0.95 })); m.receiveShadow = true; scene.add(m); groundMesh = m; }
  // wheel ruts along the street + footprints-ish dark patches
  { const rm = new THREE.MeshStandardMaterial({ color: 0x8a6440, roughness: 1, transparent: true, opacity: 0.35, depthWrite: false });
    for (const z of [-2.2, -0.9, 0.9, 2.2]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(80, 0.22), rm); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.022, /* lifted 2 cm: no z-fighting with the ground */ z + Math.sin(z) * 0.1); scene.add(m); } }

  // ---------- town ----------
  const B = [ // [x, w, h, wall, sign, opts]  row A (z = -6.6, facing +z)
    [-9.6, 4.2, 6.0, '#c89a6a', 'БАНК', { trim: 0xf0e0c0, shutters: 0x3a5a3a }],
    [-4.4, 5.4, 6.6, '#b8743e', 'САЛУН', { saloon: true, trim: 0xf6e6c4, signBg: '#f2d890', signFg: '#7a1e12' }],
    [0.6, 3.8, 5.2, '#8aa0a8', 'ПОЧТА', { trim: 0xf0ece0 }],
    [5.2, 4.6, 5.8, '#c8a86a', 'ЛАВКА', { trim: 0xf0e2c0, sub: 'ПОДПИШИСЬ — НЕ ПОЖАЛЕЕШЬ', shutters: 0x7a3a2a }],
    [9.9, 4.2, 5.0, '#a86a4a', 'ОТЕЛЬ', { trim: 0xf6e6c4 }],
  ];
  const B2 = [ // row B (z = +6.6, facing -z)
    [-9.4, 4.6, 5.6, '#b07a48', 'ШЕРИФ', { trim: 0xf0e0c0, shutters: 0x5a3a2a }],
    [-4.6, 4.4, 6.2, '#c8b080', 'ЦИРЮЛЬНЯ', { trim: 0xf0e8d8 }],
    [0.0, 4.6, 5.4, '#9a6a44', 'КУЗНЯ', { trim: 0xe8d8b8 }],
    [4.8, 4.4, 6.0, '#b89060', 'ГАЗЕТА', { trim: 0xf0e0c0, shutters: 0x3a4a6a }],
    [9.4, 4.4, 5.4, '#c07850', 'ВЕСТЕРН', { trim: 0xf6e6c4 }],
  ];
  if (S5) for (const b of [...B, ...B2]) b[5].rail = false; // свои перила — duel_town5.js
  for (const [x, w, h, c, s, o] of B) { const f = makeFacade(w, h, c, s, o); f.position.set(x, 0, -6.6); scene.add(f); }
  for (const [x, w, h, c, s, o] of B2) { const f = makeFacade(w, h, c, s, o); f.position.set(x, 0, 6.6); f.rotation.y = Math.PI; scene.add(f); }
  // poster of the gunslinger on the saloon front
  { const p = makePoster('ЛУЧШИЙ', 'СТРЕЛОК'); p.position.set(-2.55, 1.55, -6.43); scene.add(p); const p2 = makePoster('ДУЭЛЬ', 'В ПОЛДЕНЬ', false); p2.position.set(-6.4, 1.6, -6.43); p2.scale.setScalar(0.85); scene.add(p2); }
  const tower = makeClockTower(); tower.group.position.set(TOWER_X, 0, 0); scene.add(tower.group);
  const towerFace = V3(TOWER_X + 1.75, 5.9, 0);
  // props
  const barrelSub = makeBarrel('ПОДПИШИСЬ'); barrelSub.position.set(7.2, 0, -4.2); barrelSub.rotation.y = -1.2; scene.add(barrelSub);
  for (const [x, z, r] of [[7.85, -4.7, 0.4], [-7.2, -4.4, 2.0], [-6.6, -4.0, 1.1], [8.4, 4.4, 0.2]]) { const b = makeBarrel(); b.position.set(x, 0, z); b.rotation.y = r; scene.add(b); }
  { const tr = makeTrough(); tr.position.set(-1.8, 0, -4.4); scene.add(tr); const hr = makeHitchRail(3.2); hr.position.set(2.4, 0, -4.35); scene.add(hr); const hr2 = makeHitchRail(3.0); hr2.position.set(-2.0, 0, 4.4); scene.add(hr2); }
  { const b = makeBench(); b.position.set(-8.6, 0.22, -5.4); scene.add(b); }
  const cacti = [[14, -3.5, 2.6], [17, 4.2, 3.0], [22, -6, 2.4], [26, 2.5, 3.3], [19, -9, 2.2], [31, -2, 2.8], [-20, -5, 2.4], [-21, 5, 2.8], [12.6, 5.5, 1.6]];
  cacti.forEach(([x, z, h], i) => { const c = makeCactus(i + 3, h); c.position.set(x, 0, z); c.rotation.y = i; scene.add(c); });
  { const r = rng(4); for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; const R = 140 + r() * 120; const m = makeMesa(30 + r() * 40, 18 + r() * 26, i); m.position.set(Math.cos(a) * R, -1, Math.sin(a) * R); m.rotation.y = r() * 3; scene.add(m); } }
  // small rocks / bushes (style 5 — library models)
  if (S5) { const src = await Promise.all(['stone_01', 'rock_07', 'shrub_04'].map((n, i) => loadModel(n, { height: [0.28, 0.32, 0.55][i] }))); const r = rng(8); for (let i = 0; i < 46; i++) { const x = -30 + r() * 70, z = (r() - 0.5) * 30; if (Math.abs(z) < 4 && Math.abs(x) < 12) continue; if (Math.abs(z) > 3.8 && Math.abs(z) < 12.5 && Math.abs(x) < 13.5) continue; const m = src[i % 3].clone(); m.position.set(x, -0.03, z); m.rotation.y = r() * 6; m.scale.multiplyScalar(0.7 + r() * 0.9); m.traverse((o) => { if (o.isMesh) o.material.userData.s5 = { skip: true }; }); scene.add(m); } }
  else { const r = rng(8); const rm = sm(0x9a7a5a, { roughness: 1, flatShading: true }); const bm = sm(0x8a8a4a, { roughness: 1, flatShading: true }); for (let i = 0; i < 90; i++) { const x = -30 + r() * 70, z = (r() - 0.5) * 30; if (Math.abs(z) < 4 && Math.abs(x) < 12) continue; if (Math.abs(z) > 5.5 && Math.abs(z) < 12 && Math.abs(x) < 12.5) continue;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15 + r() * 0.35, 0), i % 3 ? rm : bm); m.position.set(x, 0.05, z); m.scale.y = 0.6; m.rotation.set(r(), r(), r()); m.castShadow = true; m.receiveShadow = true; scene.add(m); } }
  const tumbles = [makeTumbleweed(0.45, 3), makeTumbleweed(0.38, 7)]; tumbles.forEach((m) => scene.add(m));

  if (S5) { // photo textures on the whole town; ground — packed sand with pebbles
    await realizeWorld(scene, { skip: (m) => m === groundMesh });
    const gm = await tinted('forest_ground_04', 0xa87850, { res: '2k', keep: 0.12, normal: 1.2, sat: 1.05 }); for (const k of ['map', 'normalMap', 'roughnessMap']) gm[k].repeat.set(6 / 3.2, 6 / 3.2); groundMesh.material = gm;
    await dressTown5(scene, [{ list: B, z: -6.6, ry: 0 }, { list: B2, z: 6.6, ry: Math.PI }]); }

  // ---------- characters ----------
  const sk = '#f0c098';
  const heroA = S5 ? await makeActor({ model: 'businessman', height: 1.8, scale: HS, hat: true, brim: 0.38, dye: { Suit: '#8f7048', Pants: '#7a5f3e', Tie: '#7a231b' }, hair: '#4a2f1e' }) : new Char3D({ smooth: true, coat: '#efe2c4', pants: '#3a5a8a', shoes: '#6a3e22', sole: '#3a2214', coatLen: 0, hair: '#6a3a1e', skin: sk, cuff: '#efe2c4' });
  const heroB = S5 ? await makeActor({ model: 'businessman', height: 1.8, scale: HS, dye: { Suit: '#77451f', Pants: '#573820', Tie: '#234f86' }, hair: '#4a2f1e' }) : new Char3D({ smooth: true, coat: '#a8743e', pants: '#2e3a52', shoes: '#5a3420', sole: '#2a1a10', coatLen: 0, hair: '#6a3a1e', skin: sk, cuff: '#8a5a2e' });
  const rival = S5 ? await makeActor({ model: 'builder', height: 1.88, scale: RS, hat: true, brim: 0.32, hide: /Helmet/i, plain: { Vest: '#3a2618' }, hair: '#241a14', scalp: '#3a2c24', outfit: false }) : new Char3D({ smooth: true, coat: '#2a2a32', pants: '#4a4a52', shoes: '#1a1a1e', sole: '#0e0e10', coatLen: 0.5, hair: '#1a1410', skin: '#e0a878', mustache: '#1a1410', stubble: true, cuff: '#3a3a44' });
  for (const [ch, s] of [[heroA, HS], [heroB, HS], [rival, RS]]) { ch.group.scale.setScalar(s); scene.add(ch.group); }
  // clay hair (from azs.js) for hatted characters
  const addHair = (ch, o = {}) => { if (S5) return null; // the models have their own hair
    const M = ch.hair.children[0].material; ch.hair.visible = false; const hg = new THREE.Group(); hg.position.set(0, 0.3, -0.012); ch.head.add(hg);
    const R = V3(0.33, 0.352, 0.322); const at = (pol, az, k = 1) => V3(Math.sin(pol) * Math.sin(az) * R.x * k, Math.cos(pol) * R.y * k, Math.sin(pol) * Math.cos(az) * R.z * k);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, 1.5), M); shell.scale.set(R.x - 0.008, R.y - 0.008, R.z - 0.008); shell.rotation.x = -0.55; hg.add(shell);
    const blob = (p, r, sx = 1, sy = 0.6, sz = 0.65) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), M); b.position.copy(p); b.scale.set(sx, sy, sz); b.lookAt(p.clone().multiplyScalar(2)); hg.add(b); return b; };
    for (const az of o.fringe || [-0.85, -0.45, -0.05, 0.35, 0.75]) blob(at((o.fp || 0.98) + 0.14 * Math.abs(az), az, 0.985), o.fr || 0.07, 1.15, 1, 0.45);
    for (const s of [-1, 1]) blob(V3(s * 0.292, -0.03, 0.07), 0.05, 0.55, 1.6, 0.7);
    for (let i = 0; i < 9; i++) { const az = Math.PI * (0.5 + i / 8); blob(at(1.75 + 0.25 * Math.sin((i / 8) * Math.PI), az, 0.97), 0.075, 1.2, 0.9, 0.5); }
    if (o.bun) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 12), M); b.position.set(0, 0.02, -0.36); hg.add(b); }
    if (o.curls) for (const s of [-1, 1]) for (const [y, z] of [[0.06, 0.16], [-0.04, 0.13], [0.15, 0.17]]) blob(V3(s * 0.285, y, z), 0.055, 1, 1, 1);
    return hg; };
  const putHat = (ch, hat, y = 0.5) => { if (S5) return ch.wear(...hat); hat.scale.setScalar(0.86); hat.position.set(0, y, -0.01); hat.rotation.x = -0.06; ch.head.add(hat); return hat; };
  addHair(heroA, { fringe: [-0.8, -0.4, 0.0, 0.4, 0.8], fr: 0.075 }); addHair(heroB, { fringe: [-0.9, -0.5, -0.1, 0.3, 0.7], fr: 0.08 }); addHair(rival, { fp: 1.02, fr: 0.06 });
  const cowboy = (col, band, o) => (S5 ? [col, band, o] : makeCowboyHat(col, band, o)); // стиль 5: параметры для ch.wear()
  const hatA = putHat(heroA, cowboy(0xc8945a, 0x5a3218));
  const hatR = putHat(rival, S5 ? cowboy(0x24211f, 0x4a2c1c, { studs: true, metal: 0xd0d0d4 }) : cowboy(0x1e1e24, 0x8a8a96, { studs: true }), 0.52);
  const beltA = makeGunBelt(-1, 0x6a4022, { makeGun: S5 && makeRevolver5, makeHolster: S5 && makeHolster5 }); heroA.hips.add(beltA); if (!S5) { dressVest(heroA, 0x6a4428); makeBandana(heroA, 0xc8302a); addSpurs(heroA); }
  const beltR = makeGunBelt(-1, 0x2a1a12, { gun: { steel: S5 ? 0x7a746a : 0x8a8e98, wood: 0xe8e0d0 }, makeGun: S5 && makeRevolver5, makeHolster: S5 && makeHolster5 }); rival.hips.add(beltR); if (!S5) { makeBandana(rival, 0xa81e1e); addSpurs(rival); }
  const beltB = makeGunBelt(1, 0x5a3418, { makeGun: S5 && makeRevolver5, makeHolster: S5 && makeHolster5 }); heroB.hips.add(beltB); if (!S5) addSpurs(heroB); else { fitBelt(beltA, heroA); fitBelt(beltR, rival); fitBelt(beltB, heroB); for (const b of [beltA, beltR, beltB]) clothAccessory(b, 'leather', 0.4); }
  const HB = dressHoodie(heroB, '#a8743e'); if (!S5) makeBandana(heroB, 0x2a5a8a).scale.setScalar(0.92);
  if (S5) { heroB.spine.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) o.visible = false; }); heroB.elbows.forEach((e) => e.children.forEach((o) => { if (o.isMesh) o.visible = false; })); heroB.hips.children.forEach((o) => { if (o.isMesh) o.visible = false; }); }
  const plaster = makePlaster(); plaster.position.set(0.1, 0.55, 0.27); plaster.rotation.set(-0.5, 0.25, 0); if (!S5) heroA.head.add(plaster);
  const GS = 0.64, GUN_HOME = new THREE.Vector3();
  const GRIP_Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)));
  // finale timing of pulling the hand out: a — out of the pocket (54.25–54.75), b — up to the face (54.75–55.15)
  // стиль 5: у костюма нет кармана худи — в повторе второй револьвер открыто в правой руке, у бедра
  const hipGun = (t) => (S5 && t > 44.62 && t < T.FOCUS ? smooth(seg(t, 44.62, 45.0)) * (1 - smooth(seg(t, 47.8, T.FOCUS))) : 0);
  const drawOut = (t) => ({ a: seg(t, T.END + 0.05, T.END + 0.55), b: seg(t, T.END + 0.55, T.END + 0.95) });
  // small revolver held in the right fist inside the pocket (child of the hand; orientation fixed to the body each frame)
  const pocketGun = S5 ? makeRevolver5({ steel: 0xb0a89a, wood: 0xe8dcc0, short: true }) : makeRevolver({ steel: 0xc8ccd4, wood: 0xe8dcc0 }); // silver mini revolver with an ivory grip
  if (!S5) pocketGun.children.forEach((o) => { if (Math.abs(o.position.z - 0.255) < 1e-3) o.position.z = 0.14; if (Math.abs(o.position.z - 0.15) < 1e-3 && o.geometry?.parameters?.height === 0.1) { o.scale.y = 0.5; o.position.z = 0.1; } }); // front sight + ejector rod for the short barrel
  if (!S5) pocketGun.traverse((o) => { if (o.isMesh && o.material.metalness > 0.3) { o.material = o.material.clone(); o.material.metalness = 0.35; o.material.roughness = 0.35; o.material.color.set(0xd0d4dc); } }); pocketGun.scale.setScalar(0.72); { const bar = pocketGun.children.find((c) => c.geometry?.parameters?.height === 0.17); if (bar) { bar.scale.y = 0.35; bar.position.z = 0.115; } pocketGun.userData.muzzle.position.z = 0.15; }
  pocketGun.scale.setScalar(GS); pocketGun.rotation.y = -0.5; heroB.spine.add(pocketGun);
  { // gun sits inside the pouch (spine-local): muzzle just under the fabric over the lump; the bullet hole goes where the barrel axis exits
    const d = V3(Math.sin(-0.5), 0, Math.cos(-0.5)); const out = (p) => { const th = Math.atan2(p.x, p.z / HB.PZ); const r = HB.pouchR(th, p.y); return p.x * p.x + (p.z / HB.PZ) ** 2 >= r * r; };
    const muzL = V3(0, 0.062 * GS, 0.15 * GS); // muzzle offset in gun space (short barrel), scaled
    const M0 = V3(-0.19, 0.11, 0.0); for (let z = 0.15; z < 0.4; z += 0.001) { M0.z = z; if (out(M0)) break; } M0.addScaledVector(d, -0.012); // 1.2 cm inside the fabric
    pocketGun.position.copy(M0).sub(V3(0, muzL.y, 0)).addScaledVector(d, -muzL.z); GUN_HOME.copy(pocketGun.position);
    const P = M0.clone(); for (let k = 0; k < 200 && !out(P); k++) P.addScaledVector(d, 0.001);
    HB.pocketFront.position.copy(P); HB.pocketFront.rotation.set(0, Math.atan2(P.x, P.z / HB.PZ) * 0.85 - 0.0, 0); }
  // straw in the mouth (hero B, calm)
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 6), sm(0xe8c860)); straw.rotation.set(Math.PI / 2 - 0.25, 0, 0.55); straw.position.set(-0.1, 0.17, 0.33); heroB.head.add(straw);
  const glove = makeGlove(0x7a4a24); scene.add(glove);
  const hatFly = S5 ? makeFeltHat(0xc8945a, 0x5a3218, { hole: true, ring: heroA.headRing }) : makeCowboyHat(0xc8945a, 0x5a3218, { hole: true }); hatFly.scale.setScalar(S5 ? HS * heroA.headK : HS * 0.86); scene.add(hatFly);
  hatA.userData.hole.visible = true;
  // crowd
  const CROWD = [ // x, z, yaw-ish facing (toward street), outfit
    [-8.6, -5.0, { coat: '#6a5a8a', hat: 'c', h: 0x5a4a3a, mus: true, sit: true }], [-6.6, -4.7, { skirt: '#c8506a', coat: '#e8c0c8', bonnet: '#f0e0e8' }], [6.2, -4.75, { coat: '#3a6a4a', hat: 'c', h: 0x8a6a4a, kid: true }], [-4.0, -5.25, { coat: '#f4f0e8', hat: 'c', h: 0xe8e0d0, apron: true }],
    [-2.6, -4.9, { coat: '#8a3a2a', hat: 'c', h: 0x3a2a1a, mus: true }], [-0.8, -4.95, { skirt: '#4a6aa8', coat: '#c8d8f0', bonnet: '#f6e8c8' }], [0.9, -4.85, { coat: '#5a5a5a', hat: 'top', mus: true }], [2.6, -4.9, { coat: '#b8863a', hat: 'c', h: 0xd8b070 }],
    [4.2, -4.95, { skirt: '#7a3a8a', coat: '#e8d0f0', bonnet: '#f0d0e0' }], [8.8, -4.9, { coat: '#2a4a6a', hat: 'c', h: 0x2a2a2a, mus: true, star: true }], [-9.4, -3.6, { coat: '#a85a3a', hat: 'c', h: 0x7a5a3a }],
    [-6.0, 4.7, { coat: '#4a7a8a', hat: 'c', h: 0x6a4a2a, mus: true }], [-3.4, 4.8, { skirt: '#d8a040', coat: '#f8e8c0', bonnet: '#f8f0e0' }], [-0.6, 4.85, { coat: '#6a2a2a', hat: 'c', h: 0x2a1a12 }], [2.2, 4.75, { coat: '#3a5a3a', hat: 'c', h: 0xa87a4a, kid: true }],
    [5.6, 4.8, { coat: '#8a8a9a', hat: 'top' }], [9.0, 3.8, { skirt: '#5a8a5a', coat: '#e0f0d8', bonnet: '#e8f0e0' }], [10.4, -3.4, { coat: '#9a6a3a', hat: 'c', h: 0x5a3a1a, mus: true }],
  ];
  const F5 = 0.22; const ALWAYS = new Set([0, 3, 9, 2]);
  const EXTRAS = { men: ['man', 'guy', 'businessman', 'builder'], women: ['woman', 'businesswoman', 'woman'] };
  const crowdA = S5 ? await Promise.all(CROWD.map(([, , o], i) => { const w = !!o.skirt, L = w ? EXTRAS.women : EXTRAS.men; return makeActor({ model: L[i % L.length], height: o.kid ? 1.45 : w ? 1.68 : 1.76 + hash(i) * 0.1, scale: o.kid ? 0.6 : 0.82 + hash(i * 3.3) * 0.08, hat: true, brim: 0.38, key: 'crowd' + i, outfit: !w && L[i % L.length] === 'man' ? { top: ['#8a5a3a', '#c8b48a', '#5a6a4a', '#7a3a2a'][(i >> 2) % 4], bottom: '#3a3a44' } : undefined, dye: L[i % L.length] === 'guy' ? { Hoody: ['#5a4632', '#6b5a44', '#4a4f3c'][i % 3], Pants: '#3a332c' } : undefined, hide: /Helmet/i, plain: { Vest: ['#5a3a22', '#3a3a40', '#6a2c22'][i % 3] } }); })) : null;
  const crowd = CROWD.map(([x, z, o], i) => {
    const skin = ['#f2c49b', '#e8b088', '#d89a70', '#f6d0b0', '#c88a60'][i % 5];
    const ch = S5 ? crowdA[i] : new Char3D({ smooth: true, coat: o.coat, pants: ['#3a3a44', '#4a3a2a', '#2a3a5a', '#5a4a3a'][i % 4], shoes: '#3a2416', sole: '#1a120c', coatLen: o.skirt ? 0 : 0.18 * (i % 2), hair: ['#3a2416', '#6a3a1e', '#1a1410', '#a8743e', '#d8b060'][i % 5], skin, skirt: o.skirt || null, hat: o.bonnet ? 'bonnet' : o.hat === 'top' ? 'tophat' : null, hatColor: o.bonnet || '#2a2a2a', mustache: o.mus ? '#3a2416' : null });
    if (S5) putHat(ch, cowboy(o.h || [0xb08a5a, 0x7a5434, 0xd8c49a][i % 3], [0x3a2418, 0x2a1a12, 0x6a2c1c][i % 3])); else if (o.hat === 'c') { addHair(ch, { fp: 1.02, fr: 0.06 }); putHat(ch, makeCowboyHat(o.h)); }
    else if (o.bonnet) addHair(ch, { fp: 0.95, fr: 0.075, curls: true }); // full clay hair under the bonnet — no bald spots
    else if (o.hat === 'top') addHair(ch, { fp: 1.0, fr: 0.07 });
    if (o.star && !S5) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 5), metal(0xe0c060, 0.25)); st.rotation.x = Math.PI / 2; st.position.set(0.12, 0.45, 0.17); ch.spine.add(st); }
    if (o.apron && !S5) box(ch.spine, 0.34, 0.5, 0.02, sm(0xf8f8f0), 0, 0.15, 0.175, 0.01);
    const sc = o.kid ? 0.6 : 0.82 + hash(i * 3.3) * 0.08; ch.group.scale.setScalar(sc); ch.group.position.set(x, o.sit ? 0 : z > 0 ? 0 : 0, z);
    scene.add(ch.group); return { ch, x, z, o, sc, i };
  });

  // plasticine look for all people
  if (!S5) { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); const all = [heroA, heroB, rival, ...crowd.map((c) => c.ch)];
    for (const ch of all) ch.group.traverse((o) => { if (!o.isMesh || o === ch.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshBasicMaterial || o.material.metalness > 0.3 || o.material.map) return; const m = o.material; done.add(m); m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    HB.pfMat.map = clayTone; HB.pfMat.bumpMap = clayBump; HB.pfMat.bumpScale = 6.0; HB.pfMat.roughness = 0.5; HB.pfMat.needsUpdate = true;
    for (const ch of all) ch.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const rivalSkin = rival.M.skin; const rivalSkin0 = rivalSkin.color.clone();

  // ---------- fx ----------
  const puffT = puffTex(); const puffs = []; for (let i = 0; i < 60; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xd8ccb4, transparent: true, opacity: 0.7, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const fT = flashTex(); const flashes = [0, 1].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.visible = false; scene.add(s); return s; });
  const flashLight = new THREE.PointLight(0xffc860, 0, 8, 1.6); scene.add(flashLight);
  const bulletAt = (t) => { const u = seg(t, T.BUL0, T.HIT1); return [lerp(RX + 0.6, HX - 0.16, u), lerp(1.45, 1.17, u), lerp(0.17, -0.02, u)]; };
  const bullet = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.05, 4, 10), new THREE.MeshStandardMaterial({ color: 0xd8a840, metalness: 0.6, roughness: 0.25, emissive: 0x6a4a10, emissiveIntensity: 0.6 })); b.rotation.z = Math.PI / 2; bullet.add(b);
    const trailTex = canvasTex(256, 32, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,250,230,0.85)'); g.fillStyle = gr; g.fillRect(0, h * 0.3, w, h * 0.4); });
    const tr = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.07), new THREE.MeshBasicMaterial({ map: trailTex, color: 0xfff6e0, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); tr.position.x = -1.22; bullet.add(tr);
    const tr2 = tr.clone(); tr2.rotation.x = Math.PI / 2; bullet.add(tr2); }
  bullet.visible = false; scene.add(bullet);
  const snow = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }), 500); snow.frustumCulled = false; snow.visible = false; scene.add(snow);
  const hatsUp = crowd.filter((c) => c.ch.head.children.some((o) => o.isGroup && o.position.y === 0.5));

  // ---------- post ----------
  let s5 = null; if (S5) { s5 = await style5Setup({ renderer, scene, cam, W, H: Hh, sun, hemi, fill, hideInBokeh: [skyDome] }); skyDome.visible = false; }
  const mkPost = () => {
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  /* clamp NaN/Inf/over-bright pixels before bloom: one bad specular pixel used to bloom into a white blob for a frame */
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2(1 / W, 1 / Hh) } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 px; varying vec2 vUv;
      bool ok(vec4 c) { return c.r == c.r && c.g == c.g && c.b == c.b && c.a == c.a && max(max(abs(c.r), abs(c.g)), abs(c.b)) < 6e4; }
      void main() { vec4 c = texture2D(tDiffuse, vUv);
        if (!ok(c)) { vec4 s = vec4(0.0); float n = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 ? 1.0 : i == 1 ? -1.0 : 0.0, i == 2 ? 1.0 : i == 3 ? -1.0 : 0.0) * px; vec4 q = texture2D(tDiffuse, vUv + o); if (ok(q)) { s += q; n += 1.0; } } c = n > 0.0 ? s / n : vec4(0.0, 0.0, 0.0, 1.0); }
        gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), c.a); }` }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.28, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade); return { composer, bloom, blur, grade }; };
  const { composer, blur, grade } = s5 || mkPost();
  const hud = new DuelHUD(renderer, W, Hh); if (S5) cleanHUD(hud);
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const place = (ch, x, z, yaw, y = 0) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, yaw, 0, 'YXZ'); };
  const YH = -Math.PI / 2, YR = Math.PI / 2; // hero faces -x, gunslinger faces +x
  const armIK = (ch, i, target, poleDir) => { const A = ch.arms[i]; ch.group.updateMatrixWorld(true); const sh = A.getWorldPosition(V3(0, 0, 0)); ik2(A, ch.elbows[i], ...(ch.armLen ? ch.armLen[i] : [0.33, 0.33]), target, sh.clone().add(poleDir), 1); };
  // gun: in the holster or in the hand (hand-local: grip in the fist, barrel along the arm)
  const gunHolster = (belt) => { const u = belt.userData; if (u.gun.parent !== u.holster) u.holster.add(u.gun); u.gun.position.copy(u.gunHome.p); u.gun.rotation.copy(u.gunHome.r); u.gun.visible = true; };
  const gunHand = (belt, ch, i, spin = 0) => { const u = belt.userData; const h = ch.hands[i]; if (u.gun.parent !== h) h.add(u.gun); u.gun.position.set(0, -0.045, -0.005); u.gun.rotation.set(Math.PI / 2 + spin, 0, 0, 'XYZ'); u.gun.userData.spin = spin; u.gun.visible = true; };
  const gunWorld = (belt, pos, rot) => { const u = belt.userData; if (u.gun.parent !== scene) scene.add(u.gun); u.gun.position.copy(pos); u.gun.rotation.copy(rot); u.gun.scale.setScalar(HS); u.gun.visible = true; };
  const resetGunScale = (belt) => { belt.userData.gun.scale.setScalar(1); };
  // стиль 5: тело ведёт записанное движение (ch.mo, см. Actor.sync), руки с оружием — поза истории
  let WT = 0; const live = (ch, clip, t = WT, o = {}) => { if (S5) ch.mo = { clip, t, ...o }; };
  // шаг: ноги не скользят (время клипа — из пройденного пути d); k < 1 — плавный вход и выход из стойки from
  const stride = (ch, d, o = {}, k = 1, from = 'Idle', ft = WT) => { if (!S5) return; const tw = d / ch.speed('Walk') + 0.2, q = { armR: 1, armL: 1, head: 0.3, ...o }; if (k >= 1) live(ch, 'Walk', tw, q); else live(ch, from, ft, { mix: 'Walk', mixT: tw, k, ...q }); };
  const gait = (d, L, e = 0.45) => smooth(Math.min(seg(d, 0, e), seg(L - d, 0, e)));
  // удар → падение: за 0,16 с из стойки в клип
  const drop = (ch, u, age, ft) => { const k = smooth(seg(age, 0, 0.16)), q = { loop: false, armR: k, armL: 1, head: lerp(0.2, 1, k) }, n = 'FallingBackDeath1'; if (k >= 1) live(ch, n, u, q); else live(ch, 'Idle', ft % ch.model.duration('Idle'), { mix: n, mixT: u, k, ...q }); };
  // gunslinger pose: k = draw (0..1), with extras
  const baseStance = (ch, o = {}) => { const d = drawArm(o.k ?? 0); const L = o.left ?? { arm: [0.06, 0.16, 0], el: 0.25 };
    ch.pose({ armR: d.arm, elbowR: d.el, armL: L.arm, elbowL: L.el, legR: [0.05, 0.12], legL: [-0.05, 0.12], kneeR: 0.08, kneeL: 0.08, spine: o.spine ?? [0.02, 0, 0], head: o.head ?? [0, 0, 0], hipY: -0.01, ...(o.extra || {}) });
    const e = o.extra || {}; live(ch, 'Idle', WT + (ch === rival ? 3.1 : 0.4), { armR: e.armR ? 0 : +(o.rest ?? 0), armL: e.armL ? 0 : o.left ? 1 - (o.leftK ?? 1) : 1, spine: e.spine || Math.abs(o.spine?.[0] ?? 0) > 0.03 ? 0.4 : 0.9, head: 0.2 }); };
  const leftHover = { arm: [0.14, 0.26, 0], el: 0.5 };
  const lyingBack = (ch, x, z, yaw, a, y0 = 0) => { ch.group.position.set(x, y0 + Math.sin(a) * 0.17 * ch.group.scale.x, z); ch.group.rotation.set(-a, yaw, 0, 'YXZ'); };
  let np = 0; const puff = (pos, sc, op, col = 0xd8ccb4) => { if (np >= puffs.length) return; const s = puffs[np++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.opacity = op; s.material.color.setHex(col); };
  const muzzleWorld = (gun) => { gun.updateMatrixWorld(true); return gun.userData.muzzle.getWorldPosition(V3(0, 0, 0)); };
  let nf = 0; const flash = (pos, k, sc = 0.5, li = 25) => { if (k <= 0 || nf >= flashes.length) return; const f = flashes[nf++]; f.visible = true; f.position.copy(pos); f.scale.setScalar(sc * (0.6 + 0.4 * k)); f.material.opacity = k; f.material.rotation = k * 3; flashLight.position.copy(pos); flashLight.intensity = Math.max(flashLight.intensity, li * k); };
  const smokeTrail = (from, t, t0, n = 6, col = 0xe8e8e8, up = 0.6) => { const u = t - t0; if (u < 0 || u > 2.2) return; for (let i = 0; i < n; i++) { const a = clamp(u * 1.2 - i * 0.12, 0, 1.5); if (a <= 0) continue; puff(from.clone().add(V3(Math.sin(i * 2.1 + t) * 0.05 * a, a * up * 0.5, Math.cos(i * 1.7) * 0.04 * a)), 0.06 + a * 0.16, 0.45 * (1 - a / 1.5), col); } };

  // ---------- states ----------
  // падение на спину: клип без хода корня → сдвиг назад, м
  const fallBack = (ch, u) => { const n = 'FallingBackDeath1'; return ch.speed(n) * clamp(u, 0, ch.model.duration(n)); };
  // сидит на земле: одно колено согнуто, руки упёрты сзади
  const SIT5 = { armR: [-0.6, 0.35, 0], armL: [-0.5, 0.35, 0], elbowR: 0.12, elbowL: 0.12, legR: [1.5, 0.14], legL: [1.95, 0.16], kneeR: 0.04, kneeL: 0.95, footR: -0.1, footL: 0.1, spine: [-0.22, 0, 0.03] };
  // ---- hero A (duels 1–2) ----
  function stateHeroA(t) {
    const H = heroA; H.group.visible = t < T.BACK; if (!H.group.visible) return;
    resetGunScale(beltA); gunHolster(beltA); hatA.visible = !(t < 4.0); plaster.visible = t >= T.D2; H.hands.forEach((h) => h.rotation.set(0, 0, 0));
    H.setFace({ eyes: 'open', mouth: 'flat', brow: null });
    if (t < T.D1) { // ---- hook ----
      place(H, HX, 0, YH);
      if (t < 4.0) { const shock = t > T.HAT ? 1 : 0; baseStance(H, { head: [shock ? -0.12 - 0.08 * wobble(t, T.HAT, 4, 4) : 0, 0, shock ? 0.06 : 0], spine: [-0.05 * shock, 0, 0] });
        H.setFace(t < T.HAT ? { eyes: 'half', mouth: 'flat', brow: 'flat' } : t < 0.8 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'wide', mouth: 'wavy', brow: 'worried' }); }
      else { // fumbling draw (slow, the gun bobbles)
        const k = smooth(seg(t, 4.12, 4.85)) * 0.55; const fumble = t > 4.6 && t < 5.25; baseStance(H, { k, head: [0.25, 0, 0.1] }); H.setFace({ eyes: t > 4.6 ? 'wide' : 'open', mouth: t > 4.6 ? 'o' : 'wavy', brow: 'worried' });
        if (k > 0.22 && t < 4.82) { gunHand(beltA, H, 0, fumble ? Math.sin(t * 30) * 0.4 : 0); }
        if (t >= 4.82) { const u = seg(t, 4.82, 5.2); H.group.updateMatrixWorld(true); const p = H.hands[0].localToWorld(V3(0, -0.05, 0)); const p0 = V3(HX + 0.05, 0.96, -0.42); const pp = p0.clone(); pp.x += u * 0.15; pp.y = Math.max(0.06, 0.96 + 0.8 * u - 4.9 * (u * 0.38) ** 2 * 6); gunWorld(beltA, pp, new THREE.Euler(u * 8, 0.3, u * 3)); } }
      return;
    }
    if (t < T.D2) { // ---- duel 1 ----
      place(H, HX, 0, YH);
      if (t < T.BUL0) { const nod = t > T.AGREE && t < 6.2 ? Math.sin(seg(t, T.AGREE, 6.2) * Math.PI * 2) * 0.18 : 0; baseStance(H, { head: [nod, 0, 0] });
        H.setFace(t < 7.0 ? { eyes: 'open', mouth: t < 6.2 ? 'smile' : 'flat', brow: 'angry' } : { eyes: 'open', mouth: 'wavy', brow: 'worried' }); return; }
      const ws = t < T.HIT1 ? seg(t, T.BUL0, T.HIT1) : 1; // slow-mo progress
      const k = 0.02 + ws * 0.2; const fr = t > T.FREEZE1 && t < T.UNF1; const tl = fr ? T.FREEZE1 : t;
      if (tl < T.HIT1) { baseStance(H, { k, head: [0.05 * ws, 0, 0] }); H.setFace({ eyes: ws > 0.6 ? 'wide' : 'open', mouth: ws > 0.7 ? 'o' : 'wavy', brow: 'up' }); return; }
      // hit: leans back, freeze, then falls flat on the back
      if (S5) { place(H, HX, 0, YH); baseStance(H, { k: 0.1 }); const u = tl < T.UNF1 ? 0.42 * seg(tl, T.HIT1, T.FREEZE1) : 0.42 + (t - T.UNF1) * 3.2; H.group.position.x += fallBack(H, u); drop(H, u, tl - T.HIT1, WT + 0.4); return; }
      const lean = tl < T.UNF1 ? 0.28 * easeOut(seg(tl, T.HIT1, T.FREEZE1)) : lerp(0.28, Math.PI / 2, easeIn(seg(t, T.UNF1, 11.6)));
      const flat = t > 11.6 ? wobble(t, 11.6, 4, 7) * 0.04 : 0;
      lyingBack(H, HX + 0.0, 0, YH, lean + flat);
      baseStance(H, { k: tl < T.UNF1 ? 0.22 : 0.05, head: [-0.3, 0, 0.1], spine: [-0.1, 0, 0], extra: tl > T.UNF1 + 0.1 ? { armL: [2.6, 0.6, 0], elbowL: 0.3, armR: [2.4, 0.7, 0], elbowR: 0.3, legR: [0.25, 0.15], legL: [0.1, 0.12], kneeR: 0.3 } : {} });
      H.setFace(t < T.UNF1 + 0.2 ? { eyes: 'squeeze', mouth: 'scream', brow: 'up' } : { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' });
      return;
    }
    // ---- duel 2 ----
    if (t < T.SAD) {
      place(H, HX, 0, YH);
      if (t < T.DRAW2) { const counting = t > T.C1 - 0.1 && t < T.C3 + 0.3; baseStance(H, { head: [counting ? -0.05 : 0, 0, counting ? 0.05 * Math.sin(t * 3) : 0] });
        H.setFace(counting ? { eyes: t > T.C3 ? 'wide' : 'half', mouth: talkMouth(t), brow: 'angry' } : { eyes: 'open', mouth: 'flat', brow: t > T.ALLOW ? 'up' : 'angry' }); return; }
      const k = smooth(seg(t, T.DRAW2, T.FIRE2 + 0.05)) * 0.6; const shot = t > T.FIRE2 + 0.04;
      if (t < 17.3) { baseStance(H, { k: shot ? Math.max(0.3, 0.6 - (t - T.FIRE2) * 1.5) : k, head: [shot ? -0.35 * smooth(seg(t, 15.6, 15.9)) : 0, 0, 0], extra: shot ? { elbowR: 0.3 + 0.4 * wobble(t, T.FIRE2, 5, 4) } : {} });
        H.setFace(!shot ? { eyes: 'squeeze', mouth: 'flat', brow: 'angry' } : t < 16.9 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'wide', mouth: 'scream', brow: 'up' });
        if (!shot && k > 0.22) gunHand(beltA, H, 0);
        if (shot) { // the gun flies up spinning and comes down on the head at 17.25
          const u = seg(t, T.FIRE2 + 0.04, 17.25); const p0 = V3(HX - 0.45, 1.2, -0.3), p1 = V3(HX, 2.0, 0); const p = p0.clone().lerp(p1, u); p.y = lerp(p0.y, p1.y, u) + 2.4 * Math.sin(u * Math.PI); gunWorld(beltA, p, new THREE.Euler(t * 14, 0.4, t * 3)); }
        return; }
      // bonk + sits down on the ground, then stands up for the sad walk
      const sitK = smooth(seg(t, 17.3, 17.62)); const bump = wobble(t, 17.62, 5, 6) * 0.05;
      place(H, HX + 0.15 * sitK, 0, YH);
      H.pose({ armR: [0.4 * sitK, 0.5, 0], armL: [0.4 * sitK, 0.5, 0], elbowR: 0.5, elbowL: 0.5, legR: [1.45 * sitK, 0.15], legL: [1.35 * sitK, 0.18], kneeR: 0.35 * sitK, kneeL: 0.55 * sitK, footR: -0.2, footL: -0.2, hipY: -0.78 * sitK + bump, spine: [-0.15 * sitK, 0, 0.05], head: [0.15, 0, 0.15 * Math.sin(t * 5)] }); live(H, 'SadIdle', t, { legs: 0, hips: 0, spine: 0.3, armR: 1 - sitK, armL: 1 - sitK, ground: false });
      if (S5) H.pose(mixPose({}, { ...SIT5, hipY: -0.8 + bump, head: [0.15, 0, 0.1 * Math.sin(t * 5)] }, sitK)), live(H, 'SadIdle', t, { legs: 1 - sitK, hips: 1 - sitK, spine: 0.3, armR: 1 - sitK, armL: 1 - sitK, ground: sitK < 0.02 });
      H.setFace({ eyes: 'dizzy', mouth: 'wavy', brow: 'worried' });
      const gp = t < 17.62 ? V3(HX, 2.0 - (t - 17.25) * 3, 0.05) : V3(HX - 0.55, 0.05, 0.35); gunWorld(beltA, gp, new THREE.Euler(t < 17.62 ? t * 12 : Math.PI / 2, 0.8, 0));
      return;
    }
    // ---- sad: stands up, turns away (+x) and walks into the sunset ----
    const up = smooth(seg(t, T.SAD, 19.05)); const turn = smooth(seg(t, 18.9, 19.35)); const walkD = Math.max(0, t - 19.25) * 1.15;
    place(H, HX + 0.15 * (1 - up) + walkD, 0, YH + Math.PI * turn);
    const wp = walkD > 0 ? walkPose(walkD * 5.2, 0.3) : {};
    H.pose(mixPose(S5 ? { ...SIT5, hipY: -0.8 } : { armR: [0, 0.5, 0], armL: [0, 0.5, 0], legR: [1.45, 0.15], legL: [1.35, 0.18], kneeR: 0.35, kneeL: 0.55, hipY: -0.78, spine: [-0.15, 0, 0] }, { ...wp, armR: [0.05, 0.1, 0], armL: [0.05, 0.1, 0], elbowR: 0.2, elbowL: 0.2, spine: [0.22, 0, 0], head: [0.45, 0, 0] }, up)); if (walkD > 0) stride(H, walkD, { spine: 0.4, head: 0 }, smooth(seg(walkD, 0, 0.45)), 'SadIdle', t); else live(H, 'SadIdle', t, { legs: smooth(seg(up, 0.6, 1)), hips: smooth(seg(up, 0.6, 1)), spine: 0.4 * up, armR: up, armL: up, head: 0, ground: up > 0.98 });
    H.setFace({ eyes: 'half', mouth: 'frown', brow: 'worried' });
  }

  // ---- hero B (a year later) ----
  function stateHeroB(w, t) {
    const H = heroB; H.group.visible = w >= T.BACK; if (!H.group.visible) return;
    H.hands.forEach((h) => h.rotation.set(0, 0, 0)); HB.hole.visible = t >= T.RIGHT && w > T.FIRE3 + 0.02; straw.visible = false; glove.visible = false;
    let hood = w < 21.5; HB.hoodUp.visible = hood; HB.hoodDown.visible = !hood;
    let x = 1.0, yaw = YH, walkPh = null, L = { arm: [0.06, 0.16, 0], el: 0.25 }, head = [0, 0, 0], spine = [0.02, 0, 0];
    let face = { eyes: 'half', mouth: 'flat', brow: 'flat' };
    if (w < T.PERS) { x = 13 - (w - T.BACK) * 1.8; walkPh = (13 - x) * 5.2; face = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
    else if (w < T.OUT) {
      x = 1.0;
      // hood down with the left hand
      const hd = seg(w, 21.3, 21.75); if (hd > 0 && hd < 1) { const k = Math.sin(hd * Math.PI); L = { arm: [lerp(0.06, 2.5, k), lerp(0.16, 0.5, k), 0], el: lerp(0.25, 1.3, k) }; }
      // glove: from the belt, thrown down at his feet
      const gk = seg(w, 21.78, 22.0), th = seg(w, T.THROW - 0.08, T.THROW + 0.14);
      if (w > 21.78 && w < T.THROW + 0.06) { L = w < T.THROW - 0.08 ? { arm: [lerp(0.06, 0.4, gk), 0.3, 0], el: lerp(0.25, 1.2, gk) } : { arm: [lerp(0.4, 1.4, easeOut(th)), 0.2, 0], el: lerp(1.2, 0.1, th) };
        if (w > 21.92) { glove.visible = true; H.group.updateMatrixWorld(true); H.hands[1].updateMatrixWorld(true); glove.position.copy(H.hands[1].localToWorld(V3(0, -0.1, 0.02))); glove.quaternion.copy(H.hands[1].getWorldQuaternion(qq)); glove.scale.setScalar(HS); } }
      else if (w >= T.THROW + 0.06 && w < T.THROW + 0.7) L = { arm: [lerp(1.4, 0.06, smooth(seg(w, T.THROW + 0.06, T.THROW + 0.6))), 0.2, 0], el: 0.25 };
      if (w >= T.THROW + 0.06) { const u = seg(w, T.THROW + 0.06, T.THROW + 0.45); glove.visible = true; glove.scale.setScalar(HS); const p0 = V3(0.62, 1.05, 0.28), p1 = V3(-0.45, 0.02, 0.12); const p = p0.clone().lerp(p1, u); p.y = Math.max(0.02, lerp(p0.y, p1.y, u * u) + 0.25 * Math.sin(u * Math.PI)); glove.position.copy(p); glove.rotation.set(lerp(0, -Math.PI / 2, u), u * 2.5, lerp(0, 0.4, u)); if (u >= 1) glove.rotation.set(-Math.PI / 2, 2.5, 0.4); }
      // «левой рукой»: raises the left hand, wiggles the fingers
      const lk = smooth(seg(w, 24.5, 24.9)) * (1 - smooth(seg(w, 27.0, 27.4)));
      if (lk > 0) { L = { arm: [lerp(0.06, 1.15, lk), lerp(0.16, 0.75, lk), 0], el: lerp(0.25, 0.75, lk) }; H.hands[1].rotation.set(Math.sin(w * 16) * 0.25 * lk, 0, Math.sin(w * 11) * 0.2 * lk); }
      face = w < 21.6 ? { eyes: 'half', mouth: 'flat', brow: 'angry' } : w < 23.4 ? { eyes: 'half', mouth: 'smile', brow: 'flat' } : w < T.ANGRY ? { eyes: 'half', mouth: w > 24.0 && w < 27.0 ? talkMouth(w, Math.sin(w * 3) > -0.5) : 'smile', brow: 'flat' } : { eyes: 'half', mouth: 'smile', brow: 'flat' };
      head = [0, 0, w > 23.4 && w < 27.2 ? 0.1 : 0];
    } else if (w < 32.8) { // walk out to the duel spot: turn, walk, turn back
      const tA = smooth(seg(w, T.OUT + 0.05, 30.4)), tB = smooth(seg(w, 32.4, 32.8)); const d = clamp((w - 30.35) / 2.05) * 3.0; x = 1.0 + d; yaw = YH + Math.PI * tA - Math.PI * tB;
      if (d > 0 && d < 3) walkPh = d * 5.2; face = { eyes: 'half', mouth: 'smile', brow: 'flat' };
    } else { // the duel spot
      x = HX; L = { arm: lerp3(L.arm, leftHover.arm, smooth(seg(w, 33.2, 33.8))), el: lerp(L.el, leftHover.el, smooth(seg(w, 33.2, 33.8))) };
      face = { eyes: 'half', mouth: 'flat', brow: 'flat' };
      if (w > T.TICK0 && w < 38.0) head = [-0.17, 0, 0];  // looks up at the clock
      if (w > T.MAD && w < 36.8) face = { eyes: 'half', mouth: 'smile', brow: 'flat' };
      if (w > T.STRIKE3) face = { eyes: 'half', mouth: 'flat', brow: 'flat' };
      if (t > T.END) { const b = smooth(seg(t, 54.95, 55.2)) * (1 - smooth(seg(t, 55.75, 56.0))); head = [0.12 * b, -0.35 * b, -0.12 * b]; spine = [0.02 * b, -0.08 * b, 0]; face = b > 0.5 ? { eyes: 'half', mouth: 'blow', brow: 'flat' } : t > 55.8 ? { eyes: 'happy', mouth: 'grin' } : { eyes: 'half', mouth: 'smile', brow: 'flat' }; }
    }
    place(H, x, 0, yaw);
    const wp = walkPh != null ? walkPose(walkPh, 0.38) : {};
    H.pose({ armR: [0, 0.1, 0], armL: L.arm, elbowR: 0.2, elbowL: L.el, legR: [0.04, 0.1], legL: [-0.04, 0.1], kneeR: 0.06, kneeL: 0.06, hipY: -0.01, ...wp, ...(walkPh != null ? { armL: [wp.armL[0] * 0.8, 0.15, 0] } : {}), spine: walkPh != null ? wp.spine : spine, head });
    if (walkPh != null && w > T.PERS) H.pose({ ...wp, armL: L.arm, elbowL: L.el, armR: [0, 0.1, 0], spine: wp.spine, head });
    if (S5) { const lw = walkPh != null || (w > T.THROW + 0.75 && w < 24.5) || (w > 27.4 && w < 33.2) || w < 21.3 ? 1 : 0; if (walkPh != null) stride(H, walkPh / 5.2, { armR: 0, armL: lw }, w < T.PERS ? 1 : gait(walkPh / 5.2, 3), 'Idle', WT + 1.7); else live(H, 'Idle', WT + 1.7, { armR: 0, armL: lw, spine: 0.9, head: 0.2 }); }
    // breathing
    if (walkPh == null) H.spine.rotation.x += Math.sin(t * 2.2) * 0.012;
    H.setFace(face);
    // right hand stays in the pocket (IK); finale: pulls it out through the side opening with the mini revolver, raises it, blows the smoke
    H.group.updateMatrixWorld(true);
    const po = drawOut(t); const P0 = V3(-0.15, 0.1, 0.175), PA = V3(-0.29, 0.1, 0.16), PB = V3(-0.4, 0.3, 0.22), PC = V3(-0.34, 0.5, 0.42);
    let tl = P0;
    if (po.a > 0) tl = po.b <= 0 ? (po.a < 0.5 ? P0.clone().lerp(PA, smooth(po.a * 2)) : PA.clone().lerp(PB, smooth(po.a * 2 - 1))) : PB.clone().lerp(PC, smooth(po.b));
    const hg = hipGun(t); if (S5) pocketGun.visible = hg > 0.02 || po.a > 0; const PK = V3(-0.15, -0.03, 0.0); if (S5) { if (hg > 0) tl = PK.clone().lerp(V3(-0.27, 0.1, 0.36), hg); else if (po.a <= 0) tl = PK; else if (po.a < 0.5) tl = PK.clone().lerp(PA, smooth(po.a * 2)); }
    const tgt = H.spine.localToWorld(tl.clone()); const pole = hg > 0 ? V3(-0.6, -0.35, -0.7).applyQuaternion(H.spine.getWorldQuaternion(new THREE.Quaternion())) : V3(-0.7, po.b > 0 ? -0.55 : -0.25, po.b > 0 ? -0.15 : -0.45).applyQuaternion(H.spine.getWorldQuaternion(new THREE.Quaternion()));
    armIK(H, 0, tgt, pole); H.hands[0].rotation.set(0.3 * (1 - po.b), 0, 0.2 * (1 - po.b));
    if (S5) { // кисть в кармане: пальцы уходят под полу пиджака вниз и внутрь; при выхвате — плавно в положение хвата
      const k = 1 - Math.max(hg, smooth(seg(po.a, 0, 0.6))); if (k > 0) { H.group.updateMatrixWorld(true); const F = V3(0.16, -0.98, 0.05).normalize(), Z = V3(0.1, 0.15, 1); Z.addScaledVector(F, -Z.dot(F)).normalize(); const Y = F.clone().negate(), X = new THREE.Vector3().crossVectors(Y, Z); const qp = H.spine.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z))); const e = H.elbows[0].getWorldQuaternion(new THREE.Quaternion()).invert(); H.hands[0].quaternion.slerp(e.multiply(qp), k); } } const hs = S5 ? 1 : lerp(0.6, 0.8, smooth(seg(po.a, 0.35, 0.8))); H.hands[0].scale.setScalar(hs);
    if (po.a > 0 || hg > 0) { // held in the fist exactly like the gunslinger holds his (gunHand): grip in the fist, barrel continues the forearm
      if (pocketGun.parent !== H.hands[0]) H.hands[0].add(pocketGun);
      const kb = hg > 0 ? hg : smooth(po.b);
      if (kb > 0) { // raised in front of the right shoulder; the wrist turns so the barrel points up beside the face, the cylinder side to the camera
        const D = hg > 0 ? V3(0.08, 0.04, 1).normalize() : V3(0.25, 1, 0.1).normalize(), C = hg > 0 ? V3(1, 0, 0) : V3(-0.75, 0.2, 0.65).normalize(); const U = new THREE.Vector3().crossVectors(D, C).normalize(); const X = new THREE.Vector3().crossVectors(U, D); // side of the gun → camera
        const qGun = H.spine.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, U, D)));
        const qWant = qGun.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)).invert()); // gun-in-hand = Rx(π/2)
        H.group.updateMatrixWorld(true); const qNow = H.hands[0].getWorldQuaternion(new THREE.Quaternion()).slerp(qWant, kb);
        H.hands[0].quaternion.copy(H.elbows[0].getWorldQuaternion(new THREE.Quaternion()).invert().multiply(qNow)); }
      const hs2 = lerp(hs, 1.0, kb); H.hands[0].scale.setScalar(hs2);
      pocketGun.scale.setScalar((S5 ? 1 : lerp(GS, 1.0, hg > 0 ? hg : smooth(seg(po.a, 0.35, 0.8)))) / hs2); pocketGun.position.set(0, -0.045, -0.005); pocketGun.rotation.set(Math.PI / 2, 0, 0, 'XYZ');
    } else { if (pocketGun.parent !== H.spine) H.spine.add(pocketGun); pocketGun.rotation.set(0, -0.5, 0, 'XYZ'); pocketGun.position.copy(GUN_HOME); pocketGun.scale.setScalar(GS); }
  }
  const lerp3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

  // ---- the gunslinger ----
  function stateRival(w, t) {
    const R = rival; R.hands.forEach((h) => h.rotation.set(0, 0, 0)); gunHolster(beltR); resetGunScale(beltR); rivalSkin.color.copy(rivalSkin0);
    let x = RX, yaw = YR, face = { eyes: 'half', mouth: 'flat', brow: 'angry' };
    const stance = (o) => baseStance(R, o);
    if (w < T.D1) { // ---- hook: the shot, blows the smoke, points the gun, spins it, lightning draw ----
      place(R, x, 0, yaw);
      if (w < 2.75) { let arm, el; const spin = w > 1.62 && w < 2.7 ? (w - 1.62) * 34 : 0;
        if (w < 0.5) { const k = w < T.HAT - 0.06 ? smooth(seg(w, 0, T.HAT - 0.06)) * 0.9 + 0.1 : 1; const d = drawArm(k); arm = d.arm; el = d.el; }
        else if (w < 0.82) { const k = smooth(seg(w, 0.5, 0.65)); arm = [lerp(AIM.arm[0], 2.35, k), lerp(0.04, -0.2, k), 0]; el = lerp(0.04, 2.0, k); face = { eyes: 'half', mouth: k > 0.8 ? 'blow' : 'flat', brow: 'angry' }; }
        else if (w < 1.55) { const k = smooth(seg(w, 0.82, 0.98)); arm = [lerp(2.35, AIM.arm[0], k), lerp(-0.2, 0.04, k), 0]; el = lerp(2.0, 0.04, k); face = { eyes: 'half', mouth: 'smile', brow: 'angry' }; }
        else { const k = smooth(seg(w, 1.55, 1.7)); arm = [lerp(AIM.arm[0], 0.9, k), 0.25, 0]; el = lerp(0.04, 0.9, k); face = { eyes: 'half', mouth: 'smile', brow: 'flat' }; }
        if (S5) { const q = smooth(seg(w, 2.45, 2.75)); arm = arm.map((v, i) => lerp(v, HOVER.arm[i], q)); el = lerp(el, HOVER.el, q); }
        R.pose({ armR: arm, elbowR: el, armL: [0.1, 0.2, 0], elbowL: 0.4, legR: [0.05, 0.14], legL: [-0.05, 0.14], kneeR: 0.08, kneeL: 0.08, spine: [-0.04, 0, 0], head: [w < 0.82 && w > 0.55 ? 0.15 : -0.05, 0, 0] });
        live(R, 'Idle', w + 3.1, { armR: 0, spine: 0.8, head: 0.2 }); gunHand(beltR, R, 0, spin); R.setFace(face); return; }
      // holster at 2.75, then lightning draw–holster twice around «реакция»
      const flick = (a, d) => { const u = seg(w, a, a + d); return u <= 0 || u >= 1 ? 0 : Math.pow(Math.sin(u * Math.PI), S5 ? 1.7 : 1); };
      const k = Math.max(flick(3.16, 0.26), flick(3.55, 0.26)); stance({ k }); if (k > 0.25) gunHand(beltR, R, 0);
      R.setFace(w > 4.0 ? { eyes: 'half', mouth: 'smile', brow: 'angry' } : { eyes: 'half', mouth: 'flat', brow: 'angry' }); return;
    }
    if (w < T.D2) { // ---- duel 1 ----
      place(R, x, 0, yaw); const k = smooth(seg(w, T.STRIKE1 + 0.06, T.FIRE1 - 0.01)); const recoil = w > T.FIRE1 ? wobble(w, T.FIRE1, 6, 9) * 0.25 : 0;
      stance({ k, extra: { elbowR: drawArm(k).el + Math.max(0, recoil) } }); if (k > 0.25) gunHand(beltR, R, 0);
      R.setFace(w < 7.0 ? { eyes: 'half', mouth: 'flat', brow: 'angry' } : w < T.FIRE1 ? { eyes: 'half', mouth: 'flat', brow: 'angry' } : { eyes: 'half', mouth: 'smile', brow: 'angry' });
      if (w > 10.5) { stance({ k: Math.max(0, 1 - (w - 10.6) * 2) }); if (w < 10.95) gunHand(beltR, R, 0); }
      return;
    }
    if (w < T.SAD) { // ---- duel 2 ----
      place(R, x, 0, yaw);
      if (w < T.DRAW2) { const g = seg(w, 12.55, 13.6); const gk = Math.sin(g * Math.PI); stance({ left: { arm: [lerp(0.06, 1.1, gk), lerp(0.16, 0.6, gk), lerp(0, -0.8, gk)], el: lerp(0.25, 0.8, gk) }, leftK: smooth(seg(gk, 0, 0.3)), head: [0, 0, 0.12 * gk] });
        R.hands[1].rotation.set(0, 0, -0.8 * gk); R.setFace(gk > 0.1 ? { eyes: 'half', mouth: 'smile', brow: 'up' } : { eyes: 'half', mouth: 'flat', brow: 'angry' }); return; }
      const k = smooth(seg(w, 15.24, T.FIRE2 - 0.01)); const back = w > 16.6 ? Math.max(0, 1 - (w - 16.6) * 2) : 1; stance({ k: k * back, extra: { elbowR: drawArm(k * back).el + Math.max(0, wobble(w, T.FIRE2, 6, 9) * 0.25) } }); if (k * back > 0.25) gunHand(beltR, R, 0);
      R.setFace(w < 15.3 ? { eyes: 'half', mouth: 'flat', brow: 'angry' } : { eyes: 'half', mouth: 'smile', brow: 'angry' }); return;
    }
    if (w < T.PERS) { place(R, x, 0, yaw); stance({ rest: smooth(seg(w, T.SAD, T.SAD + 0.5)) }); R.setFace({ eyes: 'half', mouth: 'smile', brow: 'flat' }); return; }
    if (w < T.OUT) { // ---- the challenge ----
      x = -1.0; place(R, x, 0, yaw); let face2 = { eyes: 'half', mouth: 'flat', brow: 'flat' }; let head = [0, 0, 0];
      if (w > T.THROW + 0.2) { face2 = { eyes: 'open', mouth: 'o', brow: 'up' }; head = [0.25 * smooth(seg(w, T.THROW + 0.2, T.THROW + 0.5)) * (1 - smooth(seg(w, 23.0, 23.4))), 0, 0]; }
      if (w > 24.9) face2 = { eyes: 'wide', mouth: 'o', brow: 'up' };
      if (w > T.ANGRY) { const a = smooth(seg(w, T.ANGRY, 27.8)); rivalSkin.color.copy(rivalSkin0).lerp(new THREE.Color(S5 ? '#ffc8ba' : '#e8483a'), a * (1 - smooth(seg(w, 29.6, 30.0)))); face2 = w < T.AGREE3 ? { eyes: 'squeeze', mouth: 'scream', brow: 'angry' } : { eyes: 'half', mouth: talkMouth(w, w < 29.6), brow: 'angry' };
        head = [w > T.AGREE3 && w < 29.6 ? Math.sin((w - T.AGREE3) * 12) * 0.15 : -0.05, 0, 0]; }
      stance({ rest: 1, head, extra: !S5 && w > T.ANGRY && w < T.AGREE3 ? { armR: [0.3, 0.35, 0], armL: [0.3, 0.35, 0], elbowR: 1.1, elbowL: 1.1, spine: [0.1, 0, 0] } : {} }); R.setFace(face2);
      if (S5 && w > T.ANGRY - 0.3) { const a = smooth(seg(w, T.ANGRY - 0.3, T.ANGRY + 0.1)), b = smooth(seg(w, T.AGREE3 - 0.2, T.AGREE3 + 0.3)); if (b <= 0) live(R, 'Idle', w + 3.1, { mix: 'AngryGesture', k: a, mixT: w - T.ANGRY + 0.3, head: 0.6 }); else live(R, 'AngryGesture', w - T.ANGRY + 0.3, { mix: 'Talking1', k: b, mixT: w - T.AGREE3, head: 0.6 }); }
      if (!S5 && w > T.ANGRY && w < T.AGREE3) { R.hands.forEach((h) => h.rotation.set(0, 0, Math.sin(w * 30) * 0.1)); }
      return;
    }
    if (w < 32.8) { const tA = smooth(seg(w, T.OUT + 0.05, 30.4)), tB = smooth(seg(w, 32.4, 32.8)); const d = clamp((w - 30.35) / 2.05) * 3.0; x = -1.0 - d; yaw = YR + Math.PI * tA - Math.PI * tB;
      place(R, x, 0, yaw); const wp = d > 0 && d < 3 ? walkPose(d * 5.0, 0.38) : {}; R.pose({ armR: [0.06, 0.16, 0], armL: [0.06, 0.16, 0], elbowR: 0.25, elbowL: 0.25, legR: [0.05, 0.12], legL: [-0.05, 0.12], ...wp }); if (d > 0 && d < 3) stride(R, d, {}, gait(d, 3), 'Idle', w + 3.1); else live(R, 'Idle', w + 3.1); R.setFace({ eyes: 'half', mouth: 'flat', brow: 'angry' }); return; }
    // ---- duel 3 ----
    place(R, RX, 0, YR);
    const look = [0.12, 0, 0]; // stares at the hero's left hand (down)
    if (w < T.FIRE3 + 0.05) { stance({ rest: 1 - smooth(seg(w, 32.8, 33.4)), head: look }); R.setFace({ eyes: 'half', mouth: 'flat', brow: 'angry' }); return; }
    const k = Math.min(0.32, smooth(seg(w, T.FIRE3 + 0.06, 38.25)) * 0.32); const hitT = T.FIRE3 + 0.22;
    if (S5 && w > hitT) { stance({ k: 0.1 }); gunHolster(beltR); const u = (w - hitT) * (w < T.FALL ? 0.55 : 0) + (w >= T.FALL ? (T.FALL - hitT) * 0.55 + (w - T.FALL < 0.3 ? 0.55 * (w - T.FALL) + 4 * (w - T.FALL) ** 2 : 0.525 + (w - T.FALL - 0.3) * 2.95) : 0); R.group.position.x -= fallBack(R, u); drop(R, u, w - hitT, WT + 3.1); if (w >= T.FALL) { const f = seg(w, T.FALL, T.FALL + 0.4); gunWorld(beltR, V3(RX - 0.2 + 0.25 * f, lerp(1.0, 0.035, f * f), lerp(0.35, 0.75, f)), new THREE.Euler(0, 0.5 + f, Math.PI / 2 * f)); beltR.userData.gun.scale.setScalar(RS); beltR.userData.gun.visible = true; } return; }
    if (w < T.FALL) { const jerk = w > hitT ? wobble(w, hitT, 3, 5) * 0.12 : 0; const sway = w > 38.6 ? Math.sin((w - 38.6) * 7) * 0.06 * seg(w, 38.6, 39.0) : 0;
      place(R, RX, 0, YR); R.group.rotation.set(-jerk * 0.5 - sway * 0.5, YR, sway, 'YXZ'); stance({ k: w > hitT ? lerp(k, 0.2, seg(w, hitT, 38.8)) : k, head: [w > hitT ? -0.15 : 0.12, 0, sway * 2] }); if (k > 0.25) gunHand(beltR, R, 0);
      R.setFace(w < hitT ? { eyes: 'half', mouth: 'flat', brow: 'angry' } : w < 38.8 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' }); return; }
    const a = lerp(0, Math.PI / 2, easeIn(seg(w, T.FALL, 39.85))) + (w > 39.85 ? wobble(w, 39.85, 4, 7) * 0.04 : 0);
    lyingBack(R, RX, 0, YR, a); R.pose({ armR: [lerp(0.2, 2.4, seg(w, T.FALL, 39.85)), 0.7, 0], armL: [lerp(0.2, 2.6, seg(w, T.FALL, 39.85)), 0.6, 0], elbowR: 0.3, elbowL: 0.3, legR: [0.15, 0.12], legL: [0.05, 0.12], head: [-0.2, 0, 0.2] });
    R.setFace({ eyes: 'x', mouth: 'wavy', brow: 'worried' });
    // dropped gun on the ground next to him
    gunWorld(beltR, V3(RX - 0.2, 0.05, 0.75), new THREE.Euler(Math.PI / 2, 0.5, 0)); beltR.userData.gun.scale.setScalar(RS);
  }

  // ---- crowd ----
  // стиль 5: где стоят (настил крыльца y = 0,22 у стены, между столбами) и что делают зрители
  const CROWD5 = [[-8.6, -5.4, F5], [-6.55, -5.55, F5], [5.95, -3.95, 0], [-4.4, -5.5, F5], [-2.75, -5.6, F5], [-0.1, -5.6, F5], [1.3, -5.5, F5], [4.1, -5.55, F5], [5.3, -5.6, F5], [9.9, -5.5, F5], [-9.6, -3.5, 0], [-5.6, 5.55, F5], [-4.2, 5.6, F5], [-0.5, 5.55, F5], [2.6, 3.9, 0], [4.6, 5.55, F5], [9.6, 3.6, 0], [11.0, -3.4, 0]];
  const ACT = [ // [с какого момента, клипы]
    [-9, ['Idle', 'Idle2', 'LookingAround', 'Idle3', 'Idle1']], [31.6, ['Talking1', 'Idle2', 'Talking', 'LookingAround1', 'Shrugging']], [34.2, ['Talking', 'Thinking', 'Idle3', 'Talking2', 'Idle']], [36.9, ['Idle', 'Idle2', 'Idle3', 'Idle', 'Idle2']],
    [39.7, ['Talking1', 'Shrugging', 'Talking2', 'Clapping', 'Thinking']], [T.END - 0.2, ['Clapping', 'Cheering', 'StandingCheering', 'Victory', 'Clapping1']]];
  function crowd5(w, t, focus) { for (const c of crowd) { const { ch, o, i } = c; ch.group.visible = ALWAYS.has(i) || w > 29.9; if (!ch.group.visible) continue; const [x, z, y] = CROWD5[i];
      const base = Math.atan2(focus.x - x, focus.z - z), face = z < 0 ? 0 : Math.PI; let d = base - face; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; const bodyTurn = o.sit ? 0 : clamp(d, -0.6, 0.6); d = clamp(d - bodyTurn, -0.8, 0.8);
      ch.group.position.set(x, y, z); ch.group.rotation.set(0, face + bodyTurn, 0); ch.pose({ head: [0, d * 0.75, 0], spine: [0, d * 0.25, 0] }); const tt = t > T.END - 0.2 ? t : w, dl = hash(i * 1.7) * 0.4;
      let k = 0; while (k + 1 < ACT.length && tt - dl >= ACT[k + 1][0]) k++; const name = (q) => (o.sit ? (q === ACT.length - 1 ? 'SittingClap' : 'SittingIdle') : ACT[q][1][i % 5]), f = k ? smooth(seg(tt - dl, ACT[k][0], ACT[k][0] + 0.45)) : 1, off = i * 1.73;
      ch.mo = f < 1 && name(k) !== name(k - 1) ? { clip: name(k - 1), t: tt + off, mix: name(k), mixT: tt + off, k: f, head: 0.4, spine: 0.85 } : { clip: name(k), t: tt + off, head: 0.4, spine: 0.85 }; } }
  function stateCrowd(w, t, focus) {
    if (S5) return crowd5(w, t, focus);
    for (const c of crowd) {
      const { ch, x, z, o, i } = c; ch.group.visible = ALWAYS.has(i) || w > 29.9;
      if (!ch.group.visible) continue;
      const base = Math.atan2(-x * 0.4 - x * 0.0, -z); // roughly toward the street centre
      ch.group.position.set(x, o.sit ? 0 : 0, z); ch.group.rotation.set(0, base, 0);
      const fx = focus.x - x, fz = focus.z - z; let turn = Math.atan2(fx, fz) - base; while (turn > Math.PI) turn -= 2 * Math.PI; while (turn < -Math.PI) turn += 2 * Math.PI; turn = clamp(turn, -1.0, 1.0);
      const br = Math.sin(t * 2 + i) * 0.015; let face = { eyes: 'open', mouth: 'flat', brow: null }; let arms = { armR: [0.05, 0.12, 0], armL: [0.05, 0.12, 0], elbowR: 0.25, elbowL: 0.25 };
      if (w > 31.7 && w < 34.1) face = { eyes: 'wide', mouth: i % 3 ? 'o' : 'open', brow: 'up' };
      if (w > T.MAD && w < 37.0) { face = { eyes: i % 2 ? 'half' : 'open', mouth: i % 3 === 0 ? 'wavy' : 'frown', brow: 'worried' }; if (i % 4 === 1) arms = { ...arms, armR: [1.2, 0.2, 0.6], elbowR: 2.1 }; }
      if (w > T.TICK0 && w < 39.6) face = { eyes: 'wide', mouth: 'flat', brow: 'up' };
      if (w > 39.6 && w < 43) { face = { eyes: 'wide', mouth: i % 2 ? 'scream' : 'o', brow: 'up' }; if (i % 3 === 2) arms = { armR: [2.0, 0.4, 0], armL: [2.0, 0.4, 0], elbowR: 1.9, elbowL: 1.9 }; }
      if (w > 40.9 && w < 43 && i % 3 === 1) { face = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; arms = { armR: [1.9, 0.1, 0], armL: [1.9, 0.1, 0], elbowR: 2.2, elbowL: 2.2 }; } // rubs the eyes
      if (t > T.END - 0.2) { const ch2 = Math.sin(t * 9 + i) * 0.5 + 0.5; face = { eyes: 'happy', mouth: 'grin' }; arms = { armR: [2.6 + ch2 * 0.3, 0.3, 0], armL: [2.5 + (1 - ch2) * 0.3, 0.3, 0], elbowR: 0.3, elbowL: 0.3 }; }
      if (o.sit) { ch.group.position.set(x, 0, z - 0.3); ch.pose({ ...arms, legR: [1.45, 0.1], legL: [1.45, 0.1], kneeR: 1.5, kneeL: 1.5, footR: 0, footL: 0, hipY: -0.42, spine: [br, 0, 0], head: [0, turn, 0] }); }
      else ch.pose({ ...arms, legR: [0.03, 0.08], legL: [-0.03, 0.08], hipY: (t > T.END - 0.2 ? Math.abs(Math.sin(t * 9 + i)) * 0.06 : 0), spine: [br, turn * 0.25, 0], head: [0.0, turn * 0.7, 0] });
      ch.setFace(face);
    }
    // hats tossed up at the end
    for (const c of hatsUp) { const hat = c.ch.head.children.find((o) => o.isGroup && o.position.y === 0.5); if (!hat) continue; const u = t - T.END - 0.25 - hash(c.i) * 0.4; if (u > 0 && u < 1.6) { hat.position.y = 0.5 + Math.max(0, 3.2 * u - 3.8 * u * u) * 2.2; hat.rotation.y = u * 8; } else { hat.position.y = 0.5; hat.rotation.y = 0; } }
  }

  return {
    render(t) {
      const ts = DBT ?? t; const w = wOf(ts);
      np = 0; nf = 0; for (const p of puffs) p.visible = false; for (const f of flashes) f.visible = false; flashLight.intensity = 0; bullet.visible = false; snow.visible = false;
      // ---- clock ----
      tower.setTime(clockMins(w)); tower.bell.rotation.x = (w > T.STRIKE1 && w < 14 ? wobble(w, T.STRIKE1, 1.2, 0.8) * 0.4 : 0) + (w > T.STRIKE3 ? wobble(w, T.STRIKE3, 1.2, 0.8) * 0.4 : 0);
      // ---- characters ----
      WT = w; stateHeroA(ts); stateHeroB(w, ts); stateRival(w, ts);
      const focus = ts < T.PERS ? V3(0, 0, 0) : ts < T.OUT ? V3(0, 0, 0) : S5 ? V3(lerp(HX, RX, smooth(seg(w, T.FALL - 0.1, T.FALL + 0.6))), 0, 0) : w > T.FALL ? V3(RX, 0, 0) : V3(HX, 0, 0);
      stateCrowd(w, ts, focus);
      if (S5) for (const ch of [heroA, heroB, rival, ...crowd.map((c) => c.ch)]) ch.sync();
      // ---- shots / flashes / smoke ----
      // hook shot (gun of the gunslinger)
      if (ts < 2.0) { const g = beltR.userData.gun; if (ts > T.HAT - 0.03 && ts < T.HAT + 0.12) flash(muzzleWorld(g), 1 - seg(ts, T.HAT - 0.03, T.HAT + 0.12), 0.55); if (ts > 0.5 && ts < 1.6) smokeTrail(muzzleWorld(g), ts, 0.55, 6, 0xeeeeee, 0.9); }
      // the hat flies off the hero's head
      hatFly.visible = ts > T.HAT && ts < 4.0; if (hatFly.visible) { const u = ts - T.HAT; const p = V3(HX + 0.08 + u * 1.3, 2.0 + 3.0 * u - 4.9 * u * u, -0.2 * u); if (p.y < 0.05) { p.y = 0.05; } hatFly.position.copy(p); hatFly.rotation.set(-u * 9, u * 3, u * 2); if (p.y <= 0.05) hatFly.rotation.set(0, 1.2, 0); }
      // duel 1 shot
      if (ts > T.FIRE1 - 0.02 && ts < T.BUL0 + 0.3) { const g = beltR.userData.gun; flash(muzzleWorld(g), 1 - seg(ts, T.FIRE1, T.BUL0 + 0.25), 0.6); }
      if (ts > T.FIRE1 && ts < 12) smokeTrail(muzzleWorld(beltR.userData.gun), ts, T.FIRE1 + 0.1, 5);
      if (ts >= T.BUL0 && ts < T.HIT1) { bullet.visible = true; bullet.position.set(...bulletAt(ts)); bullet.rotation.set(ts * 20, 0, -0.03); }
      if (ts > T.HIT1 - 0.02 && ts < T.HIT1 + 0.25) { const k = 1 - seg(ts, T.HIT1, T.HIT1 + 0.25); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; puff(V3(HX - 0.15 - k * 0.0, 1.17 + Math.sin(a) * (1 - k) * 0.25, Math.cos(a) * (1 - k) * 0.25), 0.1 + (1 - k) * 0.2, 0.6 * k, 0xfff0d0); } }
      // duel 2 shot
      if (ts > T.FIRE2 - 0.02 && ts < T.FIRE2 + 0.18) flash(muzzleWorld(beltR.userData.gun), 1 - seg(ts, T.FIRE2, T.FIRE2 + 0.18), 0.6);
      if (ts > T.FIRE2 + 0.03 && ts < T.FIRE2 + 0.25) { const k = 1 - seg(ts, T.FIRE2 + 0.03, T.FIRE2 + 0.25); const at = V3(HX - 0.5, 1.2, -0.3); flash(at, k, 0.35); for (let i = 0; i < 5; i++) puff(at.clone().add(V3(hash(i) * 0.3 - 0.15, (1 - k) * 0.3 + hash(i * 3) * 0.2, hash(i * 5) * 0.3 - 0.15)), 0.1 + (1 - k) * 0.15, 0.6 * k, 0xffe0a0); }
      if (ts > T.FIRE2 && ts < 18) smokeTrail(muzzleWorld(beltR.userData.gun), ts, T.FIRE2 + 0.1, 5);
      // dust: walking feet, the hero's return, the fall
      if (ts > T.BACK && ts < T.PERS) { for (let i = 0; i < 10; i++) { const u = ((ts * 0.5 + i / 10) % 1); puff(V3(9 + i * 0.9 - u * 4, 0.15 + u * 0.6, -1.5 + hash(i) * 3), 0.6 + u * 1.2, 0.35 * Math.sin(u * Math.PI), 0xe0c8a0); } }
      if (w > 39.75 && w < 41.5) { const k = seg(w, 39.75, 41.5); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; puff(V3(RX - 0.9 + Math.cos(a) * (0.3 + k * 1.1), 0.1 + k * 0.3, Math.sin(a) * (0.3 + k * 0.8)), 0.3 + k * 0.8, 0.6 * (1 - k), 0xd8c4a0); } }
      if (ts > 11.4 && ts < 12.0) { const k = seg(ts, 11.4, 12.0); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; puff(V3(HX + 0.9 + Math.cos(a) * (0.2 + k * 0.8), 0.1 + k * 0.3, Math.sin(a) * (0.2 + k * 0.6)), 0.3 + k * 0.6, 0.6 * (1 - k), 0xd8c4a0); } }
      if (hipGun(ts) > 0.05) { heroB.group.updateMatrixWorld(true); pocketGun.userData.muzzle.getWorldPosition(HB.pocketFront.position); HB.pocketFront.parent.worldToLocal(HB.pocketFront.position); }
      // duel 3: the pocket shot — muzzle flash and smoke only in the replay (the reveal)
      if (ts >= 44.6 && ts < T.FOCUS) {
        heroB.group.updateMatrixWorld(true); const pm = HB.pocketFront.localToWorld(V3(0.01, -0.01, 0.03));
        if (w > T.FIRE3 - 0.005 && w < T.FIRE3 + 0.06) flash(pm, 1 - seg(w, T.FIRE3, T.FIRE3 + 0.06), 0.4, 4);
        if (w > T.FIRE3) smokeTrail(pm, ts, 45.75, 7, 0xeeeeee, 0.8);
        if (ts > 46.1 && ts < 46.85) { const u = seg(ts, 46.15, 46.75); bullet.visible = u > 0 && u < 1; bullet.position.set(lerp(HX - 0.2, RX + 0.2, u), lerp(0.98, 1.3, u), lerp(-0.12, 0.0, u)); bullet.rotation.set(ts * 20, Math.PI, 0); }
      }
      if (ts >= T.END + 0.9) { heroB.group.updateMatrixWorld(true); const pm = pocketGun.userData.muzzle.getWorldPosition(V3(0, 0, 0)); if (ts < 55.1) smokeTrail(pm, ts, T.END + 0.9, 5, 0xeeeeee, 0.5); else smokeTrail(pm, ts, 55.05, 6, 0xeeeeee, 0.9); }
      // pocket x-ray
      { const xr = ts > 44.62 && ts < T.FOCUS ? smooth(seg(ts, 44.62, 45.0)) * (1 - smooth(seg(ts, 47.8, T.FOCUS))) : 0; HB.pfMat.opacity = 1 - 0.78 * xr; HB.pfMat.emissive.setRGB(0.1 * xr, 0.35 * xr, 0.8 * xr); const gl = S5 ? 0 : xr; HB.pfMat.depthWrite = xr < 0.05; if (!S5) pocketGun.visible = xr > 0.02 || ts >= T.END + 0.05;
        pocketGun.traverse((o) => { if (o.isMesh) { o.material.emissive?.setRGB(0.12 * gl, 0.3 * gl, 0.6 * gl); } }); heroB.hands[0].children.forEach((o) => { if (o.isMesh) o.renderOrder = gl > 0 ? 3 : 0; }); }
      // tumbleweeds
      { const tw = (m, t0, t1, z, dir = 1, s = 0) => { const on = ts > t0 && ts < t1; m.visible = on; if (!on) return; const u = (ts - t0); const x = dir > 0 ? -9 + u * 5 : 9 - u * 5; m.position.set(x + s, 0.42 + Math.abs(Math.sin(u * 5)) * 0.3, z); m.rotation.set(0, 0, -u * 5 * dir); };
        tw(tumbles[0], 1.4, 3.2, 1.6, 1, 4.5); if (!tumbles[0].visible) tw(tumbles[0], 5.3, 7.2, 1.3, -1, -2); if (!tumbles[0].visible) tw(tumbles[0], 31.8, 34.3, 1.5, -1, -2);
        tw(tumbles[1], T.BACK, T.PERS, 0.9, -1, 15); if (!tumbles[1].visible) tw(tumbles[1], 36.2, 38.6, -1.6, 1, 2); }
      // time-lapse: sky, light (sunset → night → dawn)
      { const ss = smooth(seg(ts, 18.7, 19.25)), nn = smooth(seg(ts, 19.2, 19.5)) * (1 - smooth(seg(ts, 19.85, 20.2))), dd = smooth(seg(ts, 19.9, 20.4)); const dusk = ss * (1 - dd);
        const top = new THREE.Color(0x4a90d8).lerp(new THREE.Color(0x3a4a8a), dusk).lerp(new THREE.Color(0x0a1028), nn); const hor = new THREE.Color(0xf4dcb0).lerp(new THREE.Color(0xff8a4a), dusk).lerp(new THREE.Color(0x1a2448), nn);
        skyU.top.value.copy(top); skyU.hor.value.copy(hor); skyU.night.value = nn; scene.fog.color.copy(hor);
        const sd = SUN_DAY.clone().lerp(V3(1, 0.12, 0.25).normalize(), dusk).normalize(); skyU.sunDir.value.copy(sd); skyU.sunCol.value.setRGB(1, lerp(0.94, 0.55, dusk), lerp(0.75, 0.3, dusk)).multiplyScalar(1 - nn);
        if (S5) { skyDome.visible = dusk > 0.01; s5.rim.update(1 - dusk); scene.environmentIntensity = STYLE5.envI * (1 - 0.7 * dusk); if (dusk <= 0.01) scene.fog.color.set(0xd9cdbd); }
        sun.intensity = 2.7 * (1 - nn * 0.85) * (1 - dusk * 0.25); sun.color.setRGB(1, lerp(0.94, 0.65, dusk), lerp(0.82, 0.45, dusk)); hemi.intensity = (S5 ? STYLE5.hemiI : 1.1) * (1 - nn * 0.6);
        if (S5) { const C = STYLE5.sunCol; sun.intensity *= STYLE5.sunI / 2.7; sun.color.setRGB(1, lerp(C[1], 0.65, dusk), lerp(C[2], 0.45, dusk)); }
        const fp = V3(clamp(cam.position.x, -12, 12), 0, clamp(cam.position.z * 0.3, -3, 3)); sun.target.position.copy(fp); sun.position.copy(fp).add(sd.clone().multiplyScalar(40));
        if (ts > 19.45 && ts < 19.95) { snow.visible = true; const k = seg(ts, 19.45, 19.95); for (let i = 0; i < 500; i++) { const u = (ts * 0.7 + hash(i)) % 1; m4.makeTranslation(HX + 2 + hash(i * 3) * 14, 6 - u * 6, -5 + hash(i * 7) * 10); snow.setMatrixAt(i, m4); } snow.instanceMatrix.needsUpdate = true; } }
      // ---- camera ----
      const resolve = {
        BUL: (ct) => { const b = bulletAt(ct); return [b[0] - 0.42, b[1] + 0.12, b[2] - 0.95]; },   // beside-behind the bullet
        BULT: (ct) => bulletAt(ct),                                                                  // the bullet itself, always in the centre
        RPOV: () => { rival.group.updateMatrixWorld(true); return rival.head.localToWorld(V3(0, 0.3, 0.42)).toArray(); },
        focus: (k) => { const hero = ts < T.BACK ? heroA : heroB; const at = (o, x = 0, y = 0, z = 0) => { o.updateMatrixWorld(true); return o.localToWorld(V3(x, y, z)).toArray(); };
          if (k === 'H') return at(hero.head, 0, 0.3, 0); if (k === 'R') return at(rival.head, 0, 0.3, 0); if (k === 'RB') return at(rival.hips, 0, 0.1, 0);
          if (k === 'HL') return at(hero.hands[1], 0, -0.05, 0); if (k === 'HP') return at(HB.pocketFront); return null; },
      };
      const camAt = makeCam(resolve);
      const [cp1, ct1, fov] = camAt(ts); const [cp0, ct0, fov0] = camAt(Math.max(0, ts - 1 / 30));
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix(); if (S5) { s5.focus(cam.position.distanceTo(V3(...ct1))); s5.bounce(V3(...ct1), Math.max(0.45, clamp(sun.intensity / STYLE5.sunI))); }
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const frozen = (ts > T.FREEZE1 && ts < T.UNF1);
      const shake = (ts > T.HAT && ts < 0.6 ? wobble(ts, T.HAT, 9, 7) * 0.03 : 0) + (ts > T.HIT1 && ts < T.FREEZE1 ? wobble(ts, T.HIT1, 9, 6) * 0.03 : 0) + (ts > 17.25 && ts < 17.8 ? wobble(ts, 17.25, 9, 7) * 0.02 : 0) + (ts > 39.8 && ts < 40.3 ? wobble(ts, 39.8, 8, 6) * 0.03 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.5; }
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); { const L = vel.length(); if (L < 0.012) vel.set(0, 0); else vel.setLength(Math.min(0.07, (L - 0.012) * 1.2)); }
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 2.5 || isCutNear(ts) || frozen || (ts > T.BUL0 && ts < T.HIT1 + 0.05)) vel.set(0, 0);
      blur.enabled = !DBG && vel.length() > 0.003 && isWhip(ts); blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      // ---- grade ----
      grade.uniforms.time.value = t;
      const pz = frozen ? smooth(seg(ts, T.FREEZE1, T.FREEZE1 + 0.1)) * (1 - smooth(seg(ts, T.UNF1 - 0.08, T.UNF1))) : 0;
      const sep = ts > T.FOCUS && ts < 52.9 ? smooth(seg(ts, T.FOCUS, T.FOCUS + 0.15)) * (1 - smooth(seg(ts, 52.75, 52.9))) : 0;
      grade.uniforms.sepia.value = sep * 0.85;
      grade.uniforms.sat.value = 1.14 - pz * 0.85 - (ts > T.BUL0 && ts < T.HIT1 ? 0.25 : 0);
      grade.uniforms.tint.value.set(1 + pz * 0.04, 1 + pz * 0.02, 1 - pz * 0.02);
      grade.uniforms.vhs.value = ts > T.RIGHT - 0.02 && ts < 44.62 ? 1 : 0;
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(ts - T.HAT) / 0.07) * 0.35 + Math.max(0, 1 - Math.abs(ts - T.FIRE1) / 0.07) * 0.3 + Math.max(0, 1 - Math.abs(ts - T.HIT1) / 0.07) * 0.3 + Math.max(0, 1 - Math.abs(ts - T.FIRE2) / 0.07) * 0.3 + Math.max(0, 1 - Math.abs(ts - T.FIRE3) / 0.06) * 0.25 + Math.max(0, 1 - Math.abs(ts - T.FREEZE1) / 0.06) * 0.25;
      grade.uniforms.flashCol.value.set(1, 0.97, 0.9);
      if (S5) { const u = grade.uniforms; u.sat.value = STYLE5.sat * (u.sat.value / 1.14) * (1 - 0.6 * sep); u.tint.value.x *= 1 + 0.06 * sep; u.tint.value.z *= 1 - 0.1 * sep; u.flash.value *= 0.5; blur.uniforms.vel.value.multiplyScalar(STYLE5.blurK / 1.2); }
      if (PROBE) { const o = {}; for (const [n, ch] of [['A', heroA], ['B', heroB], ['R', rival], ...crowd.map((c) => ['c' + c.i, c.ch])]) if (ch.group.visible && ch.B) for (const b of ['Hips', 'Head', 'RightHand', 'LeftHand', 'RightFoot', 'LeftFoot']) o[n + ' ' + b] = ch.B[b].getWorldPosition(V3(0, 0, 0)).toArray(); window.PROBE = o; return; } // &probe=1 — координаты костей без отрисовки (scripts/check_motion.js)
      composer.render();
      if (!QS.has('nohud')) hud.draw(ts, cam, { w, heroA, heroB, rival, crowd, HB, pocketGun, beltA, beltR, towerFace, bullet, glove });
    },
  };
}
