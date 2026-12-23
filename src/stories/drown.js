// «Тонущий авто» — plasticine, river in a cutaway, 9:16, 30 fps. Times = voice-over times (audio/drown_voice.mp3).
// World: the river runs along z (centre x = -7), water level y = 0, near bank (road, y = 1.5) at x > 2; the car drives along -x,
// so the driver sits on the camera side (+z). Shots are a list (SHOTS) joined by whip-pans; `cut` shots show the river section at z = ZC.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import { makeSoftHighlights } from '../style1.js';
import { makeTree, makeHouse } from './bus_models.js';
import { makeBush } from './well_models.js';
import { makeFish, makeSeaweed } from './raft_models.js';
import { makeFamilyCar, CAR } from './train_models.js';
import { V3, sm, box, cyl } from './train_models.js';
import { WU, wave, patchWater, H, ZC, ROAD, RAILX, wsX, rgX, makeTerrain, makeSection, makeSurface, makeSurfaceLine, makeRoads, makeRail, makeSign, makeDuck, makeHammer, torsoRibbon, makeSunkenBoat, makeArrow } from './drown_models.js';
import { DrownHUD } from './drown_hud.js';

export const DURATION = 36.8;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number); const DBT = QS.has('st') ? +QS.get('st') : null;

// ---------- key times (voice) ----------
export const T = { PAUSE: 2.05, REW: 2.62, STORY: 2.95, DUCK: 4.25, RAIL: 5.5, HIT: 6.92, DOOR: 8.42, ERR: 10.3, PRESS: 11.24, LOCK: 12.94, CALM: 14.24, S1: 15.9, BELT: 17.0, WIN: 18.3, S2: 19.58, SPARK: 20.56, JAM: 21.6,
  HAM: 23.18, CRACK: 23.64, BREAK: 23.98, FRZ: 24.42, FRZ1: 25.55, S3: 25.66, FILL: 26.4, EXIT: 28.85, OUT: 30.2, BUB: 30.46, UP: 31.5, SURF: 32.86, SAVED: 33.95 };

// monotone cubic interpolation (no overshoot, no stop-and-go)
function pch(K, t) { const n = K.length; if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (t > K[i + 1][0]) i++;
  const s = (j) => (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]); const m = (j) => { if (j === 0) return s(0); if (j === n - 1) return s(n - 2); const a = s(j - 1), b = s(j); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * K[i][1] + (u3 - 2 * u2 + u) * h * m(i) + (-2 * u3 + 3 * u2) * K[i + 1][1] + (u3 - u2) * h * m(i + 1); }

// ---------- time ----------
// story-state time: hook state is separate; the VHS rewind plays the flight backwards
const isHook = (t) => t < T.REW;
const stateT = (t) => (DBT ?? (t < T.REW ? Math.min(t, T.PAUSE) : t < T.STORY ? lerp(7.15, 5.35, (t - T.REW) / (T.STORY - T.REW)) : t));
const worldT = (s) => (s < T.FRZ ? s : s < T.FRZ1 ? T.FRZ + (s - T.FRZ) * 0.06 : T.FRZ + (T.FRZ1 - T.FRZ) * 0.06 + (s - T.FRZ1)); // everything but the hero freezes in the «не повторяйте» gag

// ---------- car ----------
const KX = [[2.9, 36], [4.0, 23.5], [4.9, 11.6], [5.5, 4.64], [6.2, -0.7], [6.92, -5.4], [7.6, -5.9], [15, -6.2], [25, -6.4], [32, -7.0]];
const KY = [[2.9, 1.53], [5.5, 1.53], [5.85, 1.95], [6.15, 2.0], [6.55, 1.05], [6.92, -0.55], [7.3, -1.75], [7.85, -0.92], [8.4, -1.12], [11.2, -1.1], [15, -1.12], [23.9, -1.2], [25.6, -1.24], [27, -1.85], [28.75, -3.0], [29.9, -4.0], [31.4, -5.5], [32.2, -5.95], [34, -5.98]];
const KP = [[5.5, 0], [5.85, 0.1], [6.2, -0.12], [6.92, -0.55], [7.3, -0.5], [7.85, -0.06], [8.4, -0.12], [15, -0.1], [25.6, -0.12], [28.75, -0.22], [30.5, -0.2], [32.2, -0.03]];
const KZ = [[4.3, 0], [4.62, -0.85], [5.05, 0.25], [5.5, 0]], KW = [[4.25, 0], [4.45, 0.2], [4.75, -0.2], [5.1, 0.12], [5.5, 0], [6.9, 0.06], [15, 0.02], [32, 0.12]];
export function carPose(s, hook) {
  if (hook) return { x: -5.5 - 0.15 * s, y: pch([[0, -1.0], [0.5, -1.75], [1.1, -2.35], [2.05, -3.0]], s), z: 0, rz: pch([[0, -0.6], [0.6, -0.5], [1.2, -0.3], [2.05, -0.2]], s), ry: 0, rx: 0.05 * Math.sin(s * 3.1) };
  const w = worldT(s); const fl = smooth(seg(s, 7.6, 8.4)) * (1 - smooth(seg(s, 27, 29))); const dr = 1 - smooth(seg(s, 5.3, 5.5));
  return { x: pch(KX, s), y: pch(KY, s) + fl * 0.035 * Math.sin(w * 2.1) + dr * 0.008 * Math.sin(s * 37), z: pch(KZ, s), rz: pch(KP, s) + fl * 0.022 * Math.sin(w * 1.7 + 1), ry: pch(KW, s), rx: fl * 0.018 * Math.sin(w * 1.4) + (dr ? -0.25 * (pch(KZ, s + 0.05) - pch(KZ, s - 0.05)) : 0) };
}
const innerLvl = (s, hook) => (hook ? pch([[0, 0.7], [1.0, 1.12], [2.05, 1.3]], s) : pch([[6.9, 0.37], [11, 0.46], [15, 0.6], [23.98, 0.76], [24.42, 0.82], [25.55, 0.84], [26.4, 1.08], [27.5, 1.34], [28.6, 1.5], [29.3, 1.86]], s));

// ---------- hero outside the car (hips position, body up, chest direction) ----------
const EX_W = V3(0.3, 1.4, -0.92), EX_D = V3(-0.08, 0.24, -1).normalize(); const SEAT = V3(0.12, 0.241, -0.42); const HS = 0.8;
const FREE = V3(-6.3, -3.0, 3.3);
const carM = (s, hook) => { const c = carPose(s, hook); return new THREE.Matrix4().compose(V3(c.x, c.y, c.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(c.rx, Math.PI + c.ry, c.rz)), V3(1, 1, 1)); };
const slerpV = (a, b, k) => { const q = new THREE.Quaternion().setFromUnitVectors(a, b); return a.clone().applyQuaternion(new THREE.Quaternion().slerp(q, k)); };
function heroFree(s) {
  if (s < T.OUT + 0.22) { const M = carM(Math.min(s, 30.0)); const k1 = smooth(seg(s, T.EXIT, 29.3)), sl = pch([[29.2, -0.55], [29.45, -0.35], [30.2, 1.5], [30.6, 2.0]], s);
    const seat = V3(SEAT.x, 0.7, SEAT.z), on = EX_W.clone().addScaledVector(EX_D, sl); const p = seat.lerp(on, k1); const up = slerpV(V3(0, 1, 0), EX_D, smooth(seg(s, T.EXIT, 29.35)));
    let f = V3(1, 0, 0).lerp(V3(0.35, -1, -0.24), smooth(seg(s, 29.0, 29.8))); f.addScaledVector(up, -f.dot(up)).normalize(); return { p: p.applyMatrix4(M), up: up.transformDirection(M), f: f.transformDirection(M) }; }
  if (s < T.SURF + 1.1) { const k = smooth(seg(s, 31.25, 31.75)); const a = Math.PI * (1 - k); const y = pch([[30.4, -3.0], [31.5, -3.1], [31.8, -2.75], [32.5, -1.3], [T.SURF, -0.5], [33.1, -0.56], [34.2, -0.6]], s) + (s < 31.6 ? 0.05 * Math.sin(s * 3) : s > T.SURF ? 0.03 * Math.sin(s * 5) : 0);
    return { p: V3(FREE.x + 0.1 * Math.sin(s * 1.3), y, FREE.z), up: V3(Math.sin(a), Math.cos(a), 0), f: V3(0, 0, 1) }; }
  return { p: V3(-17.3, H(-17.3, 0.5) + 0.98 * HS, 0.5), up: V3(0, 1, 0), f: V3(-3.9, 0, 1.1).normalize() };
}
const rollAt = (s) => Math.PI * (1 - smooth(seg(s, 31.25, 31.75)));

// ---------- shots: [t, pos, target, fov] keys; rel 'C' = offsets from the car position (world axes), 'H' = from the free hero ----------
const SHOTS = [
  { a: 0, cut: 1, rel: 'C', K: [[0, [-2.2, 3.4, 9.6], [0.0, 1.3, 0], 48], [0.35, [-2.2, 3.3, 9.0], [-0.1, 1.3, 0], 47], [1.3, [-1.5, 2.1, 4.2], [-0.25, 1.42, 0.4], 42], [T.PAUSE, [-0.95, 1.7, 2.75], [-0.2, 1.42, 0.45], 40], [2.62, [-0.9, 1.68, 2.6], [-0.2, 1.42, 0.45], 40]] },
  { a: T.REW, cut: 0, st: 1, K: [[5.3, [-2.6, 1.25, 12.5], [0.6, 1.5, 0], 50], [7.2, [-3.0, 1.25, 12.2], [-3.4, 1.0, 0], 50]] },
  { a: T.STORY, cut: 0, rel: 'C', dir: 1, K: [[2.95, [-5.6, 1.7, 6.2], [-0.2, 1.05, 0], 44], [4.05, [-3.4, 1.65, 4.3], [-0.45, 1.2, 0.2], 44]] },
  { a: 4.05, cut: 0, dir: -1, K: [[4.05, [11.0, 2.0, 3.6], [18, 1.9, 0.5], 48], [4.62, [10.8, 2.0, 3.9], [16, 1.9, 0.0], 52]] },
  { a: 4.62, cut: 0, rel: 'C', dir: 1, K: [[4.62, [-3.3, 1.95, 0.75], [0, 1.4, 0.4], 36], [5.3, [-2.9, 1.85, 0.62], [0, 1.42, 0.42], 35]] },
  { a: 5.3, cut: 0, dir: -1, K: [[5.3, [-2.6, 1.25, 12.5], [2.6, 1.8, 0], 46], [5.75, [-2.6, 1.2, 12.3], [1.6, 2.2, 0], 48], [6.3, [-3.0, 1.15, 12.0], [-1.6, 2.3, 0], 50], [6.94, [-3.6, 1.1, 11.6], [-4.8, 1.1, 0], 50]] },
  { a: 6.94, cut: 1, soft: 1, K: [[6.94, [-4.6, 1.6, 11.0], [-5.2, 0.3, 0], 48], [7.4, [-4.9, 1.2, 10.4], [-5.6, -0.2, 0], 48], [8.12, [-6.2, 0.9, 8.6], [-6.0, 0.1, 0], 46]] },
  { a: 8.12, cut: 1, rel: 'C', dir: 1, K: [[8.12, [-1.6, 1.85, 4.6], [-0.3, 1.2, 0.45], 42], [9.4, [-1.15, 1.75, 3.8], [-0.3, 1.22, 0.5], 42], [11.16, [-0.9, 1.7, 3.3], [-0.27, 1.3, 0.5], 42]] },
  { a: 11.16, cut: 1, rel: 'C', dir: -1, K: [[11.16, [-3.3, 1.9, 4.9], [-0.45, 1.05, 0.6], 40], [12.8, [-2.9, 1.8, 4.5], [-0.42, 1.08, 0.6], 40], [14.2, [-2.6, 1.75, 4.2], [-0.4, 1.12, 0.6], 40]] },
  { a: 14.2, cut: 1, rel: 'C', dir: 1, K: [[14.2, [-1.4, 1.75, 5.6], [-0.1, 1.0, 0], 44], [15.85, [-1.0, 1.55, 9.6], [0, 0.8, 0], 45]] },
  { a: 15.85, cut: 1, cabin: 1, rel: 'C', dir: -1, K: [[15.85, [-1.3, 1.62, -0.72], [-0.2, 1.16, 0.4], 58], [16.6, [-1.28, 1.6, -0.7], [-0.2, 1.1, 0.4], 56], [17.95, [-1.28, 1.62, -0.72], [-0.22, 1.12, 0.42], 55], [18.4, [-1.08, 1.6, -0.74], [-0.36, 1.2, 0.6], 60], [21.55, [-1.06, 1.58, -0.7], [-0.38, 1.2, 0.6], 59]] },
  { a: 21.55, cut: 1, rel: 'C', dir: 1, K: [[21.55, [-1.5, 1.8, 4.6], [-0.42, 1.36, 0.6], 42], [23.0, [-1.2, 1.76, 4.05], [-0.44, 1.38, 0.6], 42], [23.95, [-1.1, 1.72, 3.9], [-0.46, 1.38, 0.6], 42], [24.5, [-0.7, 1.64, 3.0], [-0.2, 1.42, 0.5], 40], [25.6, [-0.6, 1.62, 2.8], [-0.16, 1.42, 0.5], 40]] },
  { a: 25.6, cut: 1, rel: 'C', dir: -1, K: [[25.6, [-2.3, 1.9, 6.4], [-0.25, 1.15, 0.3], 44], [26.5, [-1.9, 1.85, 5.2], [-0.25, 1.25, 0.3], 44], [28.7, [-1.0, 1.7, 3.1], [-0.22, 1.42, 0.5], 42]] },
  { a: 28.7, cut: 0, rel: 'C', dir: 1, K: [[28.7, [0.35, 2.1, 5.0], [-0.3, 1.45, 0.7], 44], [29.4, [0.5, 2.2, 5.4], [-0.3, 1.55, 1.0], 46], [30.38, [0.7, 2.9, 6.6], [-0.2, 2.1, 1.6], 48]] },
  { a: 30.38, cut: 0, rel: 'H', roll: 1, dir: -1, K: [[30.38, [0.25, 0.1, 4.6], [0, -0.1, 0], 46], [31.2, [0.2, 0.1, 4.2], [0, -0.1, 0], 46], [31.8, [0.2, 0.2, 4.4], [0.2, 0.35, 0], 47], [32.4, [0.3, -0.5, 4.6], [0.22, 0.55, 0], 48], [32.8, [0.3, -0.75, 4.4], [0.22, 0.5, 0], 48]] },
  { a: 32.8, cut: 0, dir: 1, K: [[32.8, [-6.0, 0.75, 7.4], [-6.2, 0.35, 3.3], 46], [33.9, [-6.1, 0.65, 6.5], [-6.12, 0.32, 3.3], 45]] },
  { a: 33.9, cut: 0, dir: -1, K: [[33.9, [-22.6, 2.1, 1.9], [-17.3, 1.75, 0.5], 44], [35.0, [-21.8, 1.85, 1.65], [-17.3, 1.62, 0.5], 44], [36.8, [-21.4, 1.8, 1.55], [-17.3, 1.62, 0.5], 44]] },
];
SHOTS.forEach((s, i) => (s.b = SHOTS[i + 1]?.a ?? 99));
const WH = 0.13; // half-length of a whip-pan
function camState(t) {
  const i = SHOTS.findIndex((s) => t < s.b), S = SHOTS[i]; const st = stateT(t), kt = S.st ? st : t; const K = S.K; const p = [0, 1, 2].map((j) => pch(K.map((k) => [k[0], k[1][j]]), kt)), q = [0, 1, 2].map((j) => pch(K.map((k) => [k[0], k[2][j]]), kt)), fov = pch(K.map((k) => [k[0], k[3]]), kt);
  const P = V3(...p), Q = V3(...q); if (S.rel === 'C') { const c = carPose(st, isHook(t) && DBT === null); const o = V3(c.x, c.y, c.z); P.add(o); Q.add(o); } if (S.rel === 'H') { const h = heroFree(st); P.add(h.p); Q.add(h.p); }
  let pan = 0, vel = 0; const nx = SHOTS[i + 1]; const A = 0.42;
  if (nx?.dir && t > S.b - WH) { const u = (t - (S.b - WH)) / WH; pan = nx.dir * A * u * u; vel = nx.dir * u; } if (S.dir && t < S.a + WH) { const u = 1 - (t - S.a) / WH; pan = -S.dir * A * u * u; vel = S.dir * u; }
  return { P, Q, fov, S, roll: S.roll ? rollAt(st) : 0, pan, vel };
}

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<16;i++){ float k = float(i)/15.0 - 0.5; c += texture2D(tDiffuse, clamp(vUv + vel*k, 0.001, 0.999)); } gl_FragColor = c/16.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.26 }, grain: { value: 0.016 }, sat: { value: 1.14 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, vhs: { value: 0 }, wob: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, vhs, wob; uniform vec2 res; uniform vec3 tint; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv; uv += wob * 0.0022 * vec2(sin(uv.y*22.0 + time*2.3), sin(uv.x*17.0 + time*1.9)); uv = clamp(uv, 0.001, 0.999);
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.15 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs * 0.06);
      c = mix(c, vec3(1.0), flash); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe4ee, 60, 620); const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.1, 3000);
  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color(0x3f8fe4) }, hor: { value: new THREE.Color(0xd6eaf4) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP; float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.65)); vec2 q = vP.xz/(max(vP.y,0.0)+0.25)*2.0; c = mix(c, vec3(1.0), smoothstep(0.5,0.8,fbm(q))*smoothstep(0.0,0.3,vP.y)*0.55); gl_FragColor = vec4(c,1.0); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), skyMat); scene.add(sky);
  const hemi = new THREE.HemisphereLight(0xeaf4ff, 0x8a8050, 1.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); scene.add(sun, sun.target); sun.castShadow = true; sun.shadow.mapSize.setScalar(Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 90 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  const fill = new THREE.DirectionalLight(0xc4dcff, 0.7); fill.position.set(-3, 4, 20); scene.add(fill);
  const cabL = new THREE.PointLight(0xfff0dc, 0, 3.4, 1.0); // soft cabin light, keeps the face readable under water

  // ---------- river, banks, road ----------
  const clip = (o) => { o.traverse((m) => { if (m.isMesh) m.material.userData.clip = true; }); return o; };
  scene.add(makeTerrain()); const section = makeSection(); scene.add(section); const surf = makeSurface(); scene.add(surf); const sline = makeSurfaceLine(); scene.add(sline); scene.add(makeRoads());
  const RL = makeRail(); scene.add(RL.rail); RL.broken.forEach((b) => scene.add(b)); const sign = makeSign(); sign.position.set(9.9, ROAD, -4.1); sign.rotation.y = 1.25; scene.add(sign);
  { const r = rng(11), spots = []; for (let i = 0; i < 64; i++) spots.push([14 + r() * 80, (i % 2 ? 1 : -1) * (8 + r() * 60), 5 + r() * 4, 40 + i]); for (let i = 0; i < 60; i++) spots.push([-22 - r() * 60, -70 + r() * 110, 5 + r() * 5, 140 + i]); for (let i = 0; i < 26; i++) spots.push([14 + r() * 40, -80 - r() * 220, 7 + r() * 5, 240 + i]);
    for (const [x, z, h, s] of spots) { if (x < -10 && Math.abs(z) < 7) continue; const y = H(x, z); if (y < 0.4) continue; const tr = makeTree(h, s, [0x4f9a34, 0x62a83e, 0x74b444][s % 3]); tr.position.set(x, y - 0.05, z); scene.add(clip(tr)); }
    for (let i = 0; i < 34; i++) { const left = i % 2, x = left ? -20 - r() * 14 : 10.5 + r() * 26, z = left ? -26 + r() * 40 : (i % 4 ? -1 : 1) * (4.6 + r() * 12); if (left && Math.abs(z) < 5) continue; const b = makeBush(60 + i, 0.8 + r() * 0.6); b.position.set(x, H(x, z), z); scene.add(clip(b)); }
    const cols = ['#f2e2c2', '#f0d0b0', '#d8e8f0', '#f0d8d0'], roofs = [0xb04a34, 0x3a6a9a, 0x7a5a42]; for (let i = 0; i < 6; i++) { const h = makeHouse(5 + r() * 2, 4.5, cols[i % 4], '#' + new THREE.Color(roofs[i % 3]).getHexString(), 10 + i); const x = i < 3 ? -34 - i * 9 : 24 + i * 9, z = i < 3 ? -26 - r() * 8 : -20 - r() * 6; h.position.set(x, H(x, z) - 0.1, z); scene.add(clip(h)); } }
  // grass blades + flowers on the banks
  { const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([-0.014, 0, 0, 0.014, 0, 0, 0.005, 0.5, 0.0, -0.005, 0.5, 0, 0.0, 1.0, 0.03], 3)); bg.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bg.computeVertexNormals();
    const ok = (x, z, y) => y > 0.42 && !(x > 2.6 && x < 9.4) && !(x > 9 && Math.abs(z) < 3.3) && !(x > 1.95 && x < 2.6 && Math.abs(z) < 2);
    const N = 34000, m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }); m.userData.clip = true; const gr = new THREE.InstancedMesh(bg, m, N), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), r = rng(77), G = [0x7aa844, 0x8cba50, 0x64923a, 0x9cc460, 0x84ae4a]; let n = 0;
    for (let i = 0; i < N * 4 && n < N; i++) { const x = r() < 0.5 ? -26 + r() * 12 : -1 + r() * 24, z = -20 + r() * 34, y = H(x, z); if (!ok(x, z, y)) continue; q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, y - 0.01, z), q, V3(1, 0.12 + r() * 0.17, 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(G[Math.floor(r() * 5)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; } gr.count = n; gr.receiveShadow = true; gr.frustumCulled = false; scene.add(gr);
    const fm = new THREE.MeshStandardMaterial({ roughness: 0.6 }); fm.userData.clip = true; const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.036, 1), fm, 420); n = 0; const fc = [0xffffff, 0xffe066, 0xd98dff, 0xff7b6b, 0x8accfc]; for (let i = 0; i < 1600 && n < 420; i++) { const x = r() < 0.5 ? -26 + r() * 11 : -1 + r() * 24, z = -20 + r() * 34, y = H(x, z); if (!ok(x, z, y - 0.1)) continue; m4.makeTranslation(x, y + 0.2 + r() * 0.08, z); fl.setMatrixAt(n, m4); fl.setColorAt(n, col.setHex(fc[i % 5])); n++; } fl.count = n; fl.frustumCulled = false; scene.add(fl); }
  { const r = rng(9), cm = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.45, roughness: 1, fog: false }); for (let i = 0; i < 16; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(6 + r() * 6, 3), cm); b.position.set(k * 7 - 18 + r() * 4, r() * 4, r() * 5); b.scale.y = 0.6; c.add(b); } const a = i / 16 * Math.PI * 2; c.position.set(Math.sin(a) * 420, 85 + r() * 70, Math.cos(a) * 420); c.rotation.y = a; scene.add(c); } }
  // ---------- river life ----------
  const weeds = []; { const r = rng(21), rk = [0x8f9a96, 0x7c8a88, 0xa39a86].map((c) => sm(c, { roughness: 0.9 })); for (let i = 0; i < 46; i++) { const x = -14 + r() * 12, z = -11 + r() * 12; if (Math.abs(x + 7) < 3.4 && z > -1.6) continue; const w = makeSeaweed(0.8 + r() * 1.3, i); w.position.set(x, H(x, z) - 0.05, z); scene.add(w); weeds.push(w); }
    for (let i = 0; i < 60; i++) { const x = -15 + r() * 15, z = -12 + r() * 13; if (Math.abs(x + 7) < 3 && Math.abs(z) < 1.7) continue; const s = 0.12 + r() * 0.4, st = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 2), rk[i % 3]); st.position.set(x, H(x, z) + s * 0.15, z); st.scale.set(1, 0.65, 0.9); st.rotation.y = r() * 6; st.castShadow = st.receiveShadow = true; if (z + s < ZC - 0.05 || z - s > ZC + 0.05) scene.add(st); } }
  const boat = makeSunkenBoat(); boat.position.set(-6.4, -6.12, -3.3); boat.rotation.set(0.16, 0.12, 0.05); scene.add(boat);
  const fishes = []; for (let i = 0; i < 9; i++) { const f = makeFish([0xff9a1f, 0xffd23a, 0xff6a5a, 0x8ae0ff][i % 4], 1.2 + hash(i) * 0.9); scene.add(f); fishes.push(f); }

  // ---------- car ----------
  const car = makeFamilyCar(0xe5342a, 3); scene.add(car); const CU = car.userData; CU.engine.visible = false; car.add(cabL); cabL.position.set(0.55, 1.55, -1.5); CU.mats.glass.opacity = 0.1;
  { const pl = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#111'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4); c.fillStyle = '#111'; c.font = '800 40px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('БУ 100 ЛЬ', w / 2, h / 2 + 2); }); car.traverse((o) => { if (o.isMesh && o.geometry.type === 'PlaneGeometry' && o.material.map) o.material.map = pl; }); }
  CU.hoodM.transparent = false; CU.hoodM.needsUpdate = true;
  const FL = CU.doors.FL; let pane; const doorMats = []; { const mm = new Map(); FL.traverse((o) => { if (!o.isMesh) return; if (o.material === CU.mats.glass) { pane = o; return; } if (!mm.has(o.material)) { const c = o.material.clone(); mm.set(o.material, c); doorMats.push(c); } o.material = mm.get(o.material); }); }
  // driver's window: own pane that slides down and breaks
  const paneMat = new THREE.MeshPhysicalMaterial({ color: 0xc8ecf8, roughness: 0.06, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }); pane.material = paneMat; pane.renderOrder = 4;
  const paneEdge = new THREE.Mesh(new THREE.BoxGeometry(1, 0.016, 0.012), sm(0xd8f6ff, { roughness: 0.2, emissive: 0x6ab8cc, emissiveIntensity: 0.4 })); FL.add(paneEdge);
  const crackT = canvasTex(512, 512, (c, w, h) => { const r = rng(5), cx = w * 0.62, cy = h * 0.62; c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineCap = 'round'; for (let i = 0; i < 17; i++) { let a = i / 17 * 6.28 + r() * 0.2, x = cx, y = cy; c.lineWidth = 2 + r() * 3; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 7; k++) { a += (r() - 0.5) * 0.5; x += Math.cos(a) * (18 + r() * 26); y += Math.sin(a) * (18 + r() * 26); c.lineTo(x, y); } c.stroke(); } for (let k = 1; k < 5; k++) { c.lineWidth = 2; c.beginPath(); for (let i = 0; i <= 17; i++) { const a = i / 17 * 6.28, q = k * 26 * (0.85 + r() * 0.3); i ? c.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q) : c.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } c.stroke(); } c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, 9, 0, 7); c.fill(); });
  const crack = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: crackT, transparent: true, depthWrite: false, side: THREE.DoubleSide })); crack.renderOrder = 4.5; FL.add(crack);
  const PX = 1.08, panePts = (top) => [[-0.15, 1.02], [wsX(1.02) - 0.02, 1.02], [wsX(top) - 0.02, top], [-0.15, top]]; let paneTop = -1;
  function setPane(top) { if (Math.abs(top - paneTop) < 1e-4) return; paneTop = top; const P = panePts(top), a = [], uv = []; for (const i of [0, 1, 2, 0, 2, 3]) { a.push(P[i][0] - PX, P[i][1], 0.06); uv.push((P[i][0] + 0.15) / 1.5, (P[i][1] - 1.02) / 0.82); } for (const m of [pane, crack]) { m.geometry.dispose(); m.geometry = new THREE.BufferGeometry(); m.geometry.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); m.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); m.geometry.computeVertexNormals(); } crack.position.z = -0.004;
    const L = P[2][0] - P[3][0]; paneEdge.scale.x = L; paneEdge.position.set((P[2][0] + P[3][0]) / 2 - PX, top, 0.06); }
  // arm-rest with the window button and the inside door handle
  const dkM = sm(0x2a2c32, { roughness: 0.8 }); box(FL, 0.5, 0.07, 0.1, dkM, 0.42 - PX, 0.88, 0.085, 0.02); const btnM = sm(0x7ed957, { roughness: 0.4, emissive: 0x3ac84a, emissiveIntensity: 0.8 }); const btn = box(FL, 0.07, 0.025, 0.05, btnM, 0.52 - PX, 0.925, 0.085, 0.008); const lever = box(FL, 0.13, 0.03, 0.03, sm(0xd8dce2, { roughness: 0.3 }), 0.2 - PX, 0.965, 0.065, 0.01);
  const hl = []; for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.75, 3.4, 28, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); l.rotation.z = Math.PI / 2; l.position.set(2.3 + 1.7, 0.74, s * 0.68); car.add(l); hl.push(l); l.renderOrder = 7; }
  // water inside the cabin: convex prism = cabin profile clipped by the level plane (rebuilt every frame)
  const cabW = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x35b8d0, transparent: true, opacity: 0.46, roughness: 0.15, depthWrite: false, side: THREE.DoubleSide })); cabW.renderOrder = 3; cabW.frustumCulled = false; car.add(cabW);
  const cabTop = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0xb8f4fa, transparent: true, opacity: 0.6, roughness: 0.12, depthWrite: false, side: THREE.DoubleSide })); cabTop.renderOrder = 3.1; cabTop.frustumCulled = false; car.add(cabTop);
  const PROF = [[-1.4, 0.43], [0.98, 0.43], [0.98, 1.21], [wsX(1.21) - 0.06, 1.21], [wsX(1.83) - 0.06, 1.83], [rgX(1.83) + 0.06, 1.83], [-1.4, 1.02]];
  function setCabinWater(lvl, rz, t, slosh) {
    cabW.visible = cabTop.visible = lvl > 0.44; if (!cabW.visible) return; const nx = Math.sin(rz), ny = Math.cos(rz), d = lvl * ny; const f = (p) => nx * p[0] + ny * p[1] - d; const out = [], cut = [];
    for (let i = 0; i < PROF.length; i++) { const a = PROF[i], b = PROF[(i + 1) % PROF.length], fa = f(a), fb = f(b); if (fa <= 0) out.push(a); if (fa * fb < 0) { const k = fa / (fa - fb), c = [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; out.push(c); cut.push(c); } }
    const z0 = -0.885, z1 = 0.885, pos = []; const tri = (a, b, c) => pos.push(...a, ...b, ...c); for (const z of [z0, z1]) for (let i = 1; i < out.length - 1; i++) tri([...out[0], z], [...out[i], z], [...out[i + 1], z]);
    cabW.geometry.dispose(); cabW.geometry = new THREE.BufferGeometry(); cabW.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cabW.geometry.computeVertexNormals();
    cabTop.geometry.dispose(); cabTop.geometry = new THREE.BufferGeometry(); if (cut.length < 2) { cabTop.visible = false; return; } cut.sort((a, b) => a[0] - b[0]); const [A, B] = [cut[0], cut[cut.length - 1]], n = 18, tp = []; const y = (u, z) => 0.012 * slosh * Math.sin(u * 14 + t * 6 + z * 3) * Math.sin(Math.PI * u);
    for (let i = 0; i < n; i++) for (const [za, zb] of [[z0, 0], [0, z1]]) { const q = (u, z) => [lerp(A[0], B[0], u), lerp(A[1], B[1], u) + y(u, z), z]; const u0 = i / n, u1 = (i + 1) / n, a = q(u0, za), b = q(u1, za), c = q(u1, zb), e = q(u0, zb); tp.push(...a, ...e, ...b, ...b, ...e, ...c); }
    cabTop.geometry.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); cabTop.geometry.computeVertexNormals(); }

  // ---------- hero ----------
  const hero = new Char3D({ smooth: true, coat: '#ffc21f', pants: '#3f5fa8', shoes: '#f2f2ee', sole: '#e23a2a', coatLen: 0, hair: '#6a3a20', skin: '#f6c8a0', cuff: '#ffffff' }); scene.add(hero.group); hero.group.scale.setScalar(HS);
  { const M = hero.hair.children[0].material; hero.hair.visible = false; const hg = new THREE.Group(); hg.position.set(0, 0.3, -0.012); hero.head.add(hg); const R = V3(0.33, 0.352, 0.322), at = (pol, az, k = 1) => V3(Math.sin(pol) * Math.sin(az) * R.x * k, Math.cos(pol) * R.y * k, Math.sin(pol) * Math.cos(az) * R.z * k);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, 1.5), M); shell.scale.set(R.x - 0.008, R.y - 0.008, R.z - 0.008); shell.rotation.x = -0.55; hg.add(shell);
    const blob = (p, r, sx = 1, sy = 0.6, sz = 0.65) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), M); b.position.copy(p); b.scale.set(sx, sy, sz); b.lookAt(p.clone().multiplyScalar(2)); hg.add(b); }; for (const az of [-0.85, -0.45, -0.05, 0.35, 0.75]) blob(at(0.92 + 0.14 * Math.abs(az), az, 0.985), 0.075, 1.15, 1, 0.45); for (const s of [-1, 1]) blob(V3(s * 0.292, -0.03, 0.07), 0.05, 0.55, 1.6, 0.7); for (let i = 0; i < 9; i++) { const az = Math.PI * (0.5 + i / 8); blob(at(1.75 + 0.25 * Math.sin((i / 8) * Math.PI), az, 0.97), 0.075, 1.2, 0.9, 0.5); } }
  const strapM = sm(0x24262c, { roughness: 0.6, side: THREE.DoubleSide }); const strap = torsoRibbon([[0.16, 0.6], [0.05, 0.42], [-0.08, 0.22], [-0.19, 0.06]], 0.062, strapM); hero.spine.add(strap);
  const buckle = new THREE.Group(); box(buckle, 0.07, 0.09, 0.035, sm(0x2a2c32), 0, 0, 0, 0.01); box(buckle, 0.045, 0.03, 0.02, sm(0xe8302a, { emissive: 0xe8302a, emissiveIntensity: 0.3 }), 0, 0.02, 0.016, 0.006); hero.hips.add(buckle); buckle.position.set(-0.225, 0.05, 0.1); buckle.rotation.set(0, -0.7, 0.4);
  const tongue = box(hero.spine, 0.055, 0.06, 0.014, sm(0xdfe4ea, { roughness: 0.25, metalness: 0.6 }), 0, 0, 0, 0.004);
  const pillarBelt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1, 0.012), strapM); car.add(pillarBelt);
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42); for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 16; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7; g.save(); g.translate(x, y); g.rotate(r() * 3); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); } }, [1.5, 1.5], false);
    const tone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '200,200,200'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); hero.group.traverse((o) => { if (!o.isMesh) return; o.castShadow = o !== hero.faceMesh; const m = o.material; if (o === hero.faceMesh || done.has(m) || m === strapM || m.metalness > 0.1 || m.emissive?.r > 0.1) return; done.add(m); if (!m.map) m.map = tone; m.bumpMap = clayBump; m.bumpScale = 5; m.roughness = 0.5; m.needsUpdate = true; }); }
  const thumbs = hero.hands.map((h) => { const m = h.children.find((c) => c.geometry && c.geometry.type === 'BoxGeometry'); if (m) m.geometry = new THREE.CapsuleGeometry(0.021, 0.04, 6, 12); return m; }); // round thumbs: the close-ups show the hands
  const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.075, 6, 12), hero.M.skin); finger.position.set(0.034, -0.14, 0.0); finger.castShadow = true; { const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.023, 0.045, 6, 12), hero.M.skin); th.position.set(0.05, 0.105, 0.01); th.rotation.z = 1.35; th.castShadow = true; finger.add(th); } hero.hands[1].add(finger); patchWater(hero.M.skin);
  const hammer = makeHammer(); car.add(hammer);
  // ---------- ducks ----------
  const duck = makeDuck(); scene.add(duck); const kids = [0, 1, 2].map(() => { const d = makeDuck(true); scene.add(d); return d; });
  // ---------- particles ----------
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), tmp = V3(), eu = new THREE.Euler();
  const inst = (geo, mat, n, sh = false) => { const o = new THREE.InstancedMesh(geo, mat, n); o.frustumCulled = false; o.castShadow = sh; scene.add(o); o.userData.n = 0; o.userData.put = (p, q, s) => { if (o.userData.n >= n) return; m4.compose(p, q, s); o.setMatrixAt(o.userData.n++, m4); }; o.userData.end = () => { o.count = o.userData.n; o.visible = o.count > 0; o.userData.n = 0; o.instanceMatrix.needsUpdate = true; }; return o; };
  const bubM = new THREE.MeshStandardMaterial({ color: 0xe8fbff, roughness: 0.1, transparent: true, opacity: 0.6, depthWrite: false }); bubM.userData.kind = 'bubble'; const bub = inst(new THREE.SphereGeometry(1, 16, 12), bubM, 460); bub.renderOrder = 6;
  const dropM = new THREE.MeshStandardMaterial({ color: 0xa4e4f4, roughness: 0.18, emissive: 0x2a8aa8, emissiveIntensity: 0.25 }); const drop = inst(new THREE.SphereGeometry(1, 14, 10), dropM, 560, true);
  const foamM = new THREE.MeshStandardMaterial({ color: 0xf4fdff, roughness: 0.5, emissive: 0x9ad8e8, emissiveIntensity: 0.18 }); const foam = inst(new THREE.SphereGeometry(1, 14, 10), foamM, 240);
  const shG = new THREE.BufferGeometry(); shG.setAttribute('position', new THREE.Float32BufferAttribute([-0.06, -0.04, 0, 0.06, -0.03, 0, 0.0, 0.07, 0], 3)); shG.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); const shard = inst(shG, new THREE.MeshStandardMaterial({ color: 0xe0faff, roughness: 0.05, metalness: 0.2, emissive: 0x5ab0c0, emissiveIntensity: 0.4, side: THREE.DoubleSide }), 90);
  const chip = inst(new THREE.BoxGeometry(0.16, 0.05, 0.1), sm(0xe23a2a, { roughness: 0.5 }), 24, true);
  const conf = inst(new THREE.PlaneGeometry(0.07, 0.11), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 130); { const c = new THREE.Color(), cc = [0xffd21f, 0xe8302a, 0x3a8ae8, 0x3ac86a, 0xff7ad8]; for (let i = 0; i < 130; i++) conf.setColorAt(i, c.setHex(cc[i % 5])); }
  const arrows = []; for (let i = 0; i < 6; i++) { const a = makeArrow(0x2a9cff); car.add(a); arrows.push(a); }
  const rays = []; { const rt = canvasTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-in'; const g2 = g.createLinearGradient(0, 0, w, 0); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(0.5, 'rgba(0,0,0,1)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = g2; g.fillRect(0, 0, w, h); });
    for (let i = 0; i < 7; i++) { const g = new THREE.PlaneGeometry(0.9 + hash(i) * 1.1, 5.6); g.translate(0, -2.8, 0); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { map: { value: rt }, o: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'uniform sampler2D map; uniform float o; varying vec2 vUv; void main(){ float a=texture2D(map,vUv).a; gl_FragColor=vec4(vec3(0.7,0.95,1.0)*a*o,1.0); }', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.position.set(-12.5 + i * 1.9, -0.12, -2.4 - 0.7 * i); m.rotation.z = 0.32; m.renderOrder = 2; scene.add(m); rays.push(m); } }

  // every material gets the same water tint
  scene.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) patchWater(m); });

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 }); const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh); composer.addPass(new RenderPass(scene, cam));
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); bool ok = c.r == c.r && c.g == c.g && c.b == c.b; gl_FragColor = ok ? vec4(clamp(c.rgb, 0.0, 6.0), 1.0) : vec4(0.2,0.4,0.5,1.0); }' }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.16, 0.5, 0.9); composer.addPass(bloom); const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass()); const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade); composer.addPass(makeSoftHighlights());
  const hud = new DrownHUD(renderer, W, Hh, T);

  // ---------- two-bone arm IK: puts the fist centre at a world point ----------
  const LA = 0.33, LB = 0.372;
  function reach(i, world, pole = V3(i ? 0.8 : -0.8, -1, -0.3), k = 1) {
    hero.group.updateMatrixWorld(true); const sh = hero.arms[i], el = hero.elbows[i]; const v = hero.spine.worldToLocal(world.clone()).sub(sh.position); const D = clamp(v.length(), 0.12, LA + LB - 0.004), d = v.normalize(); const E = Math.PI - Math.acos(clamp((LA * LA + LB * LB - D * D) / (2 * LA * LB), -1, 1));
    const h0 = V3(0, -LA - LB * Math.cos(E), LB * Math.sin(E)).normalize(); const basis = (a, p) => { const b = p.clone().addScaledVector(a, -p.dot(a)).normalize(); return new THREE.Matrix4().makeBasis(a, b, a.clone().cross(b)); };
    const M = basis(d, pole).multiply(basis(h0, V3(0, -1, 0)).transpose()); const q = new THREE.Quaternion().setFromRotationMatrix(M); sh.quaternion.slerp(q, k); el.rotation.set(lerp(el.rotation.x, -E, k), 0, 0); }
  const L2W = (x, y, z) => car.localToWorld(V3(x, y, z));
  const SIT = { legR: [1.42, 0.1], legL: [1.42, 0.12], kneeR: 1.42, kneeL: 1.42, hipY: -0.4 };
  const talk = (t) => (Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const seatHero = () => { if (hero.group.parent !== car) car.add(hero.group); hero.group.position.copy(SEAT); hero.group.rotation.set(0, Math.PI / 2, 0); };
  const wheelPt = (phi) => { const c = V3(0.72, 1.17, -0.42), r = 0.175; return L2W(c.x - 0.81 * Math.sin(phi) * r, c.y + 0.58 * Math.sin(phi) * r, c.z + Math.cos(phi) * r); };
  const steerAt = (s) => pch([[4.2, 0], [4.4, 0.9], [4.72, -1.0], [5.05, 0.8], [5.4, -0.6], [6.0, 0]], s);

  function heroInCar(s, t, hook) {
    seatHero(); let p = { ...SIT }, f = { eyes: 'open', mouth: 'flat', brow: null }, R = null, Lh = null; const w = worldT(s); const breathe = 0.012 * Math.sin(w * 7);
    const steer = steerAt(s); const wheel = () => { R = wheelPt(0.35 - steer); Lh = wheelPt(Math.PI - 0.35 - steer); };
    if (hook) { const a = Math.abs(Math.sin(s * 11)), b = Math.abs(Math.cos(s * 11)); p = { ...SIT, spine: [0.02, 0.75, 0], head: [-0.12, 0.62, 0.1 * Math.sin(s * 9)] }; R = L2W(0.46, 1.32, -0.8 + 0.16 * a); Lh = L2W(0.17, 1.24, -0.8 + 0.12 * b); f = { eyes: s > 1.5 ? 'squeeze' : 'wide', mouth: 'scream', brow: 'up' }; if (s >= T.PAUSE - 0.02) f.eyes = 'wide'; }
    else if (s < 4.2) { wheel(); p.head = [0.03 * Math.sin(s * 9), 0.45 + 0.1 * Math.sin(s * 4.5), 0.1 * Math.sin(s * 9)]; f = { eyes: 'happy', mouth: Math.sin(s * 13) > 0 ? 'grin' : 'open' }; }
    else if (s < T.RAIL) { wheel(); p.spine = [0.08, 0, steer * 0.12]; p.head = [0.02, 0.25 + 0.05 * Math.sin(s * 30), steer * 0.12]; f = { eyes: 'wide', mouth: s < 4.5 ? 'o' : 'scream', brow: 'up' }; }
    else if (s < T.HIT) { const k = smooth(seg(s, 5.5, 5.8)); wheel(); p.spine = [-0.04, 0.2 * k, 0]; p.head = [-0.08, 0.7 * k + 0.2, 0.08 * Math.sin(s * 20)]; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
    else if (s < T.DOOR - 0.25) { const j = wobble(s, T.HIT, 3, 4); wheel(); p.spine = [0.1 + 0.15 * j, 0.1, 0]; p.head = [0.12 + 0.3 * j, 0.6 * smooth(seg(s, 7.5, 7.9)), 0]; f = { eyes: s < 7.3 ? 'squeeze' : 'wide', mouth: s < 7.3 ? 'wavy' : 'o', brow: 'up' }; }
    else if (s < T.CALM) { // pushes the door
      const k = smooth(seg(s, 8.15, 8.5)); const push = 0.5 + 0.5 * Math.sin((s - 8.4) * 9); const tired = smooth(seg(s, T.LOCK, 13.4)); p = { ...SIT, spine: [0.05 + 0.03 * push, 0.62 * k, -0.06 * push * k], head: [0.04 + 0.12 * tired, 0.62 * k, -0.05 + 0.03 * push] };
      R = L2W(0.52, 1.1 + breathe, -0.8 - 0.02 * push); Lh = L2W(0.18, 1.06, -0.8 - 0.02 * push); f = { eyes: Math.sin(s * 4.5) > -0.2 ? 'squeeze' : 'wide', mouth: 'wavy', brow: 'angry' }; if (s > 9.7 && s < 11.2) f = { eyes: 'wide', mouth: s > 10.4 ? 'scream' : 'o', brow: 'worried' }; if (tired > 0.5) f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; }
    else if (s < 15.95) { const k = smooth(seg(s, 14.24, 14.7)); wheel(); p = { ...SIT, spine: [0.03, 0.4 * (1 - k * 0.7), 0], head: [lerp(0.12, -0.08, k), 0.6, 0] }; f = s < 14.9 ? { eyes: 'closed', mouth: 'o', brow: null } : { eyes: 'open', mouth: 'smile', brow: 'angry' }; }
    else if (s < 18.05) { // seat belt
      const click = s > T.BELT; Lh = wheelPt(Math.PI - 0.35); p = { ...SIT, spine: [0.04, -0.12, 0], head: [click ? 0.05 : 0.42, -0.35, 0] }; hero.pose(p); hero.group.updateMatrixWorld(true); const B = hero.hips.localToWorld(V3(-0.24, 0.1, 0.17)); const hv = smooth(seg(s, 16.2, 16.75)), press = Math.max(0, 1 - Math.abs(s - T.BELT) / 0.12) * 0.03; const rest = wheelPt(0.35); R = rest.lerp(B.add(V3(0, 0.06 - press, 0)), hv * (1 - smooth(seg(s, 17.25, 17.7)))); f = { eyes: click ? 'open' : 'half', mouth: click ? 'smile' : 'flat', brow: click ? 'up' : 'angry' }; if (s < 16.1) f.eyes = 'open'; }
    else if (s < T.JAM - 0.05) { // window button
      const k = smooth(seg(s, 18.05, 18.4)); const jam = s > T.SPARK; R = L2W(0.4, 0.87, -0.24); p = { ...SIT, spine: [0.06, 0.18 * k, 0], head: [0.1 - 0.05 * (jam ? 1 : 0), lerp(-0.2, 0.12, k), 0] }; const tap = jam ? 0.022 * Math.max(0, Math.sin(s * 22)) : 0; Lh = L2W(0.46, 1.0 + tap, -0.79); f = { eyes: 'open', mouth: 'smile', brow: 'up' };
      if (s > 19.5) f = { eyes: 'open', mouth: 'flat' }; if (jam) { f = { eyes: 'wide', mouth: s < 21.0 ? 'o' : 'wavy', brow: 'up' }; if (s > T.SPARK && s < T.SPARK + 0.5) p.spine = [-0.03, 0.05, 0.04 * Math.sin(s * 50)]; } }
    else if (s < T.HAM - 0.1) { const pull = 0.03 * Math.sin(s * 12); p = { ...SIT, spine: [0.05, 0.66, 0], head: [0.02, 0.6, 0.05 * Math.sin(s * 6)] }; R = L2W(0.58, 1.38 + pull, -0.79); Lh = L2W(-0.02, 1.36 + pull, -0.79); f = { eyes: 'squeeze', mouth: 'wavy', brow: 'angry' }; if (s > 22.7) f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
    else if (s < T.FRZ) { const h = hammerAt(s); p = { ...SIT, armL: [0.9, 0.1, 0], elbowL: 1.1, spine: [0.02, 0.6, 0], head: [0.03, 0.55, 0] }; R = L2W(h.x, h.y, h.z); Lh = L2W(0.1, 1.12, -0.7); f = { eyes: s > T.CRACK - 0.1 ? 'squeeze' : 'open', mouth: s > T.CRACK - 0.1 ? 'scream' : 'grin', brow: 'angry' }; }
    else if (s < T.S3 + 0.1) { const h = hammerAt(s); const k = smooth(seg(s, T.FRZ, 24.62)); const wag = Math.sin((s - T.FRZ) * 15) * k; p = { ...SIT, spine: [0.02, 0.62, 0], head: [-0.02, 0.72, 0.07 * wag] }; R = L2W(h.x, h.y, h.z); Lh = L2W(lerp(0.1, -0.03 + 0.05 * wag, k), lerp(1.12, 1.25, k), lerp(-0.7, -0.85, k)); f = { eyes: 'half', mouth: s < 25.4 ? talk(s) : 'smile', brow: 'angry' }; }
    else { // water rises, last breath
      const k = smooth(seg(s, 25.7, 26.2)); const pan = smooth(seg(s, 27.0, 28.0)); p = { ...SIT, spine: [0, 0.55, 0.05 * Math.sin(s * 5)], head: [-0.05 - 0.28 * pan, 0.6, 0.06 * Math.sin(s * 7)] }; R = L2W(0.62, 1.12 + 0.05 * k, -0.76); Lh = L2W(0.06, 1.12, -0.76); f = { eyes: 'wide', mouth: 'o', brow: 'up' }; if (s > 26.9) f = { eyes: 'wide', mouth: 'wavy', brow: 'worried' }; if (s > 28.15) f = { eyes: 'closed', mouth: 'open', brow: 'up' }; if (s > 28.55) f = { eyes: 'squeeze', mouth: 'blow', brow: null }; }
    hero.pose(p); if (R) reach(0, R); if (Lh) reach(1, Lh); hero.setFace(f); }
  function hammerAt(s) { const rest = [0.46, 1.08, -0.42], back = [0.42, 1.2, -0.4], hit = [0.78, 1.11, -0.765]; const mix = (a, b, k) => ({ x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k), z: lerp(a[2], b[2], k) }); if (s < 23.45) return mix(rest, back, smooth(seg(s, 23.2, 23.45))); if (s < T.CRACK) return mix(back, hit, easeIn(seg(s, 23.45, T.CRACK))); if (s < 23.84) return mix(hit, back, smooth(seg(s, T.CRACK, 23.84))); if (s < T.BREAK) return mix(back, hit, easeIn(seg(s, 23.84, T.BREAK))); return mix(hit, [0.55, 1.12, -0.5], smooth(seg(s, T.BREAK + 0.05, 24.4))); }
  const bas = new THREE.Matrix4();
  function placeFree(h) { if (hero.group.parent !== scene) scene.add(hero.group); const x = h.up.clone().cross(h.f).normalize(); bas.makeBasis(x, h.up, x.clone().cross(h.up)); hero.group.quaternion.setFromRotationMatrix(bas); hero.group.position.copy(h.p).addScaledVector(h.up, -0.98 * HS); }
  function heroOut(s, t) {
    const h = heroFree(s); placeFree(h); let p, f = { eyes: 'squeeze', mouth: 'blow', brow: null };
    if (s < T.OUT + 0.18) { const k = smooth(seg(s, T.EXIT, 29.3)); const kick = Math.sin(s * 13) * smooth(seg(s, 29.9, 30.1)); p = mixPose({ ...SIT, hipY: 0, armR: [1.2, 0.1, 0], armL: [1.2, 0.1, 0] }, { legR: [0.05 + 0.3 * kick, 0.03], legL: [0.05 - 0.3 * kick, 0.03], kneeR: 0.1 + 0.2 * Math.max(0, kick), kneeL: 0.1 + 0.2 * Math.max(0, -kick), armR: [2.75, -0.2, 0], armL: [2.75, -0.2, 0], elbowR: 0.2, elbowL: 0.2, head: [-0.95, 0, 0] }, k); if (s > 29.7) f.eyes = 'open'; }
    else if (s < 31.3) { const a = s * 3; p = { armR: [0.7 + 0.25 * Math.sin(a), 1.0 + 0.15 * Math.sin(a * 0.8), 0], armL: [0.8 + 0.25 * Math.cos(a), 1.0, 0], elbowR: 0.6, elbowL: 0.7, legR: [0.35 + 0.15 * Math.sin(a), 0.16], legL: [0.1 - 0.15 * Math.sin(a), 0.16], kneeR: 0.7, kneeL: 0.5, head: [0, 0.4 * Math.sin((s - 30.4) * 7), 0.12 * Math.sin(a)] }; f = { eyes: 'wide', mouth: s > 30.9 ? 'o' : 'wavy', brow: 'worried' }; }
    else if (s < T.SURF - 0.05) { const c = (s - 31.75) * 1.75, u = c - Math.floor(c); const dn = smooth(seg(u, 0.25, 0.75)) - smooth(seg(u, 0.75, 1)); const on = smooth(seg(s, 31.5, 31.8)); p = mixPose({ armR: [0.7, 1.0, 0], armL: [0.8, 1.0, 0], elbowR: 0.6, elbowL: 0.7 }, { armR: [lerp(2.75, 0.5, dn), lerp(-0.42, 0.75, dn), 0], armL: [lerp(2.75, 0.5, dn), lerp(-0.42, 0.75, dn), 0], elbowR: 0.2, elbowL: 0.2, legR: [0.35 * Math.sin(s * 15), 0.05], legL: [-0.35 * Math.sin(s * 15), 0.05], kneeR: 0.35, kneeL: 0.35, head: [-0.3, 0, 0] }, on); f = { eyes: 'open', mouth: 'blow', brow: 'up' }; }
    else if (s < T.SAVED - 0.05) { const a = s * 7; p = { armR: [0.9 + 0.3 * Math.sin(a), 0.95, 0], armL: [0.9 - 0.3 * Math.sin(a), 0.95, 0], elbowR: 0.5, elbowL: 0.5, legR: [0.4 * Math.sin(a), 0.1], legL: [-0.4 * Math.sin(a), 0.1], kneeR: 0.4, kneeL: 0.4, head: [-0.12, 0.1, 0] }; f = s < 33.35 ? { eyes: 'wide', mouth: 'scream', brow: 'up' } : { eyes: 'happy', mouth: 'grin' }; }
    else { const j = Math.max(0, Math.sin((s - 34.0) * 6.5)) * (1 - smooth(seg(s, 35.0, 35.4))); hero.group.position.y += 0.1 * j; const w = Math.sin(s * 9) * 0.12; p = { armR: [2.75 + w, -0.6, 0], armL: [2.75 - w, -0.6, 0], elbowR: 0.25, elbowL: 0.25, kneeR: 0.1, kneeL: 0.1, head: [-0.02, 0, 0.05 * Math.sin(s * 5)] }; f = { eyes: 'happy', mouth: 'grin' }; if (s > 35.35) { const k = smooth(seg(s, 35.35, 35.6)); p = mixPose(p, { armR: [0.75, 0.45, 0], elbowR: 1.5, armL: [0.2, 0.15, 0], elbowL: 0.3, head: [0, 0, 0.1] }, k); f = { eyes: 'open', mouth: 'smile', brow: 'up' }; } }
    hero.pose(p); hero.setFace(f); return h; }

  return {
    render(t) {
      const hook = isHook(t) && DBT === null, s = stateT(t), w = hook ? s : worldT(s); const C = camState(t), S = C.S; const cp = carPose(s, hook);
      WU.uT.value = w; WU.uCut.value = S.cut ? 1 : 0; WU.uCabin.value = S.cabin ? 1 : 0; const sinceHit = hook ? s + 0.15 : s - T.HIT; WU.uA.value = 1 + (sinceHit > 0 ? 2.6 * Math.exp(-sinceHit * 0.9) : 0);
      section.visible = sline.visible = !!S.cut; WU.uLW.value = clamp((C.P.z - ZC) / 7, 0.2, 1); for (const n of ['FR', 'RR']) CU.doors[n].visible = !S.cabin;
      // ---------- car ----------
      car.position.set(cp.x, cp.y, cp.z); car.rotation.set(cp.rx, Math.PI + cp.ry, cp.rz); car.updateMatrixWorld(true); WU.uCarInv.value.copy(car.matrixWorld).invert();
      const roll = -(cp.x) / 0.37 * (s < T.HIT ? 1 : 0); CU.wheels.forEach((m) => (m.rotation.z = roll)); CU.wheelS.rotation.set(steerAt(s), 0, 0.95, 'ZYX');
      const sub = hook || s > T.HIT; const cabG = hook || (s > T.HIT && s < T.OUT + 1); cabL.position.set(0.55, 1.55, S.cabin ? 0.75 : -1.5); cabL.intensity = s < T.OUT || hook ? 1.9 : 0; hl.forEach((l) => (l.visible = sub && s < 20.6 && !S.cabin)); hl.forEach((l) => (l.material.opacity = 0.09));
      const xr = hook ? 0 : (s < 14.2 ? smooth(seg(s, 11.17, 11.45)) : 0); for (const m of doorMats) { const tr = xr > 0.01; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = 1 - 0.78 * xr; m.depthWrite = !tr; }
      const pushD = !hook && s > 8.5 && s < 13.3 ? 0.5 + 0.5 * Math.sin((s - 8.4) * 9) : 0; FL.rotation.y = 0.006 * pushD; lever.rotation.z = !hook && s > 8.3 && s < 13.2 ? -0.35 * pushD : 0;
      // window
      const jamK = hook ? 0 : s > T.SPARK && s < T.SPARK + 0.8 ? 0.012 * Math.sin(s * 70) : s > T.JAM && s < 23 ? 0.01 * Math.sin(s * 12) : 0; const open = hook ? 0 : 0.2 * smooth(seg(s, 18.55, 19.6)) + jamK; setPane(1.84 - 0.82 * open); const broken = !hook && s >= T.BREAK; pane.visible = !broken; paneEdge.visible = !broken && open > 0.01; crack.visible = !hook && s >= T.CRACK && !broken;
      btnM.color.setHex(s > T.SPARK + 0.1 ? 0x6a2020 : 0x7ed957); btnM.emissiveIntensity = s > T.SPARK + 0.1 ? 0 : s > 18.4 && s < 19.6 ? 1.6 : 0.6; btn.position.y = 0.925 - (s > 18.45 && s < 19.6 ? 0.008 : 0);
      const lvl = innerLvl(s, hook); setCabinWater(sub ? lvl : 0, cp.rz, w, hook || s > T.BREAK ? 2 : 1);
      // ---------- hero ----------
      let hf = null; finger.visible = !hook && s > T.FRZ + 0.05 && s < T.S3 + 0.1; if (thumbs[1]) thumbs[1].visible = !finger.visible; hammer.visible = !hook && s > T.HAM && s < 26.2; if (hook || s < T.EXIT) heroInCar(s, t, hook); else hf = heroOut(s, t);
      if (hammer.visible) { const h = hammerAt(s); const k = easeOutBack(seg(s, T.HAM, T.HAM + 0.18)); hammer.scale.setScalar(Math.max(0.01, k)); const dn = smooth(seg(s, 25.7, 26.2)); hammer.position.set(h.x, h.y - dn * 0.5, h.z); hammer.rotation.set(0.0, 0, 0); }
      // belt: buckled until T.BELT, then retracts to the pillar
      { const k = hook ? 1 : 1 - smooth(seg(s, T.BELT + 0.04, T.BELT + 0.42)); const inCar = hook || s < T.EXIT; const e = strap.userData.show(inCar ? k : 0); tongue.visible = inCar && k > 0.02; tongue.position.copy(e); tongue.rotation.set(0, -0.5 * k, 0.75); buckle.visible = inCar; pillarBelt.visible = true;
        hero.group.updateMatrixWorld(true); const a = inCar && k > 0.02 ? car.worldToLocal(hero.spine.localToWorld(V3(0.136, 0.566, 0.137))) : V3(-0.13, 1.0, -0.84), b = V3(-0.13, 1.62, -0.84); const d = b.clone().sub(a); pillarBelt.position.copy(a).addScaledVector(d, 0.5); pillarBelt.scale.y = d.length(); d.normalize(); const n = V3(0, 0, 1).transformDirection(hero.spine.matrixWorld).transformDirection(car.matrixWorld.clone().invert()); const bx = d.clone().cross(n).normalize(); pillarBelt.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(bx, d, bx.clone().cross(d))); }
      // ---------- pressure arrows ----------
      arrows.forEach((a, i) => { const k = hook ? 0 : easeOutBack(seg(s, T.PRESS + i * 0.08, T.PRESS + 0.3 + i * 0.08)) * (1 - smooth(seg(s, 13.95, 14.15))); a.visible = k > 0.01; if (!a.visible) return; a.scale.setScalar(k * 1.05); const x = -0.02 + (i % 3) * 0.42, y = i < 3 ? 0.44 : 0.8; a.rotation.y = Math.PI * 0; a.position.set(x, y, -1.02 - 0.11 * (0.5 + 0.5 * Math.sin(s * 9 + i * 0.5))); a.rotation.set(0, Math.PI, 0); });
      // ---------- rail pieces ----------
      RL.broken.forEach((b, i) => { const u = hook ? 9 : s - T.RAIL; const h = b.userData.home, sg = i ? 1 : -1; if (u <= 0) { b.position.copy(h); b.rotation.set(0, 0, 0); b.visible = true; return; } const y = h.y + 4.2 * u - 5.2 * u * u; b.position.set(h.x - 9.5 * u, y, h.z + sg * 3.4 * u); b.rotation.set(sg * u * 3, u * 4 * sg, u * 5); b.visible = y > -3 && !hook; });
      { const u = s - T.RAIL; if (!hook && u > 0 && u < 1.5) for (let i = 0; i < 22; i++) { const v = V3(-2 - hash(i) * 5, 2 + hash(i * 3) * 4, (hash(i * 7) - 0.5) * 7); tmp.set(RAILX + v.x * u, ROAD + 0.6 + v.y * u - 5.5 * u * u, v.z * u * 0.8 + (hash(i * 9) - 0.5) * 2); if (tmp.y < -0.3) continue; chip.userData.put(tmp, qq.setFromEuler(eu.set(u * 9 + i, u * 7, i)), V3(1, 1, 1).multiplyScalar(0.6 + hash(i * 2) * 0.8)); } chip.userData.end(); }
      // ---------- splashes ----------
      const inCar = (v) => { const q = L1.copy(v).applyMatrix4(WU.uCarInv.value); return Math.abs(q.x) < 2.35 && q.y > 0.2 && q.y < 2.05 && Math.abs(q.z) < 1.1; };
      const splash = (u, x0, z0, big, seed, zl = 99) => { if (u <= 0 || u > 2.2) return; const Y = V3(0, 1, 0);
        if (big > 0.6) for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + hash(i + seed) * 0.25, rr = 1.05 + 1.7 * easeOut(u / 1.1), hh = (0.9 + hash(i * 3 + seed) * 1.0) * Math.sin(Math.PI * clamp(u / 0.95)); if (u > 0.95 || hh < 0.05) continue;
          for (let k = 0; k < 6; k++) { const q = k / 5, lean = 1 + 0.3 * q * hh; const z = z0 + Math.sin(a) * rr * 0.72 * lean; if (z > zl) continue; tmp.set(x0 + Math.cos(a) * rr * 1.45 * lean, hh * q, z); const sz = lerp(0.24, 0.1, q) * (0.75 + 0.4 * hash(i * 5 + k)) * clamp(hh * 2); if (inCar(tmp)) continue; drop.userData.put(tmp, qq.identity(), V3(sz, sz * 1.15, sz)); } }
        for (let i = 0; i < 150 * big; i++) { const a = hash(i * 1.7 + seed) * 6.283, sp = (1.2 + 3.4 * hash(i * 2.3 + seed)) * big, vy = (3.2 + 5.2 * hash(i * 5.1 + seed)) * Math.sqrt(big); const y = vy * u - 5.4 * u * u; if (y < -0.05) continue; const z = z0 + Math.sin(a) * (0.5 * big + sp * u * 0.7); if (z > zl) continue; tmp.set(x0 + Math.cos(a) * (1.2 * big + sp * u), y, z); const r = (0.045 + 0.1 * hash(i * 9.7 + seed) ** 2) * Math.sqrt(big); const st = 1 + 0.12 * Math.abs(vy - 10.8 * u); if (big < 0.6 ? (Math.abs(tmp.x - x0) < 0.6 && tmp.z > z0 - 0.5) : inCar(tmp)) continue; const rk = big < 0.6 ? 0.6 : 1; drop.userData.put(tmp, qq.identity(), V3(r * rk, r * rk * Math.min(1.5, st), r * rk)); }
        for (let i = 0; i < 60 * big; i++) { const n = Math.round(60 * big), a = i / n * 6.283 + hash(i) * 0.3, r = (1.1 + 2.3 * easeOut(u / 2.2) * (0.75 + 0.5 * hash(i * 3 + seed))) * big; const z = z0 + Math.sin(a) * r * 0.75; if (z > zl) continue; const x = x0 + Math.cos(a) * r * 1.3; const k = (0.07 + 0.09 * hash(i * 7)) * big * (1 - smooth(seg(u, 1.2, 2.2))); tmp.set(x, wave(x, z), z); if (big < 0.6 ? Math.hypot(x - x0, z - z0) < 0.6 : inCar(tmp)) continue; foam.userData.put(tmp, qq.identity(), V3(k * 1.3, k * 0.45, k * 1.2)); } };
      if (hook) splash(s + 0.32, -5.9, 0, 1, 3, S.cut ? ZC - 0.1 : 99); else splash(s - T.HIT, -5.6, 0, 1, 11, S.cut ? ZC - 0.1 : 99); if (!hook) splash(s - T.SURF, FREE.x, FREE.z, 0.36, 5);
      // window: water pours in over the sill (local x in front of the hero's chest, never through him)
      if (!hook && s > T.BREAK && s < T.EXIT) { const outer = -cp.y; for (let i = 0; i < 44 * (1 - smooth(seg(lvl, 0.98, 1.15))); i++) { const u = (w * 1.9 + hash(i * 3.1)) % 1; const x = 0.52 + hash(i * 7.7) * 0.42; const top = clamp(Math.max(1.09, Math.min(1.6, outer)) + 0.05 * hash(i), 1.07, 1.62), y = lerp(top, Math.max(lvl, 0.8), u * u); if (y < lvl - 0.02) continue; const r = 0.018 + 0.03 * hash(i * 5.3); if (seg(s, T.BREAK, T.BREAK + 0.35) < u && s < T.BREAK + 0.35) continue; tmp.copy(L2W(Math.min(x, wsX(y) - 0.12), y, -0.84 + u * 0.42)); foam.userData.put(tmp, qq.identity(), V3(r, r, r)); } }
      drop.userData.end(); foam.userData.end();
      // shards
      { const u = worldT(s) - T.BREAK; if (!hook && u >= 0 && s < 27.2) for (let i = 0; i < 80; i++) { const x = -0.1 + hash(i * 1.9) * 1.1, y = 1.06 + hash(i * 4.3) * 0.56; if (x > wsX(y) - 0.1) continue; const o = L0.set(x, y, -0.94); M0.compose(BP, BQ, ONE); o.applyMatrix4(M0); const e = 1 - Math.exp(-3.2 * u); o.z += e * (0.12 + 0.48 * hash(i * 6.1)); o.x += (hash(i * 8.3) - 0.5) * 0.9 * e; const v0 = (hash(i * 2.7) - 0.25) * 1.6; let yy = o.y + v0 * u - 2.6 * u * u; if (yy < 0) yy = Math.max(-5.8, yy * 0.42); o.y = yy; const k = (0.3 + hash(i * 3.3) * 0.5) * (1 - smooth(seg(s, 26.4, 27.2))); shard.userData.put(o, qq.setFromEuler(eu.set(u * 7 * hash(i) + i, u * 5 + i * 2, i)), V3(k, k, k)); } shard.userData.end(); }
      // ---------- bubbles ----------
      { const add = (sx, sy, sz, age, i, r) => { const y = sy + age * (0.85 + 0.5 * hash(i * 3.7)) ; const x = sx + 0.09 * Math.sin(age * 5 + i) * clamp(age * 2), z = sz + 0.06 * Math.cos(age * 4.3 + i * 2) * clamp(age * 2); const top = -0.03 - r; if (y > top || (S.cut && z > ZC - 0.06)) return; tmp.set(x, y, z); const k = r * (0.5 + 0.5 * clamp(age * 3)); bub.userData.put(tmp, qq.identity(), V3(k * 1.05, k * 0.92, k * 1.05)); };
        if (sub && s < 34) for (let i = 0; i < 210; i++) { const per = 2.6, age = ((w + 40) * (0.85 + 0.3 * hash(i * 1.3)) / per + hash(i * 9.1)) % 1 * per; const tb = s - age; if (!hook && tb < T.HIT + 0.1) continue; const dense = hook ? 1 : tb < 9 ? 1 : tb < 25.6 ? 0.28 : tb < 30.6 ? 1 : 0.45; if (hash(i * 4.7) > dense) continue; const c = carPose(hook ? Math.max(0, tb) : tb, hook); const side = hash(i * 5.9); let lx, ly, lz; if (side < 0.5) { lx = -2.1 + hash(i * 2.1) * 4.2; ly = 0.98; lz = -1.0; } else if (side < 0.75) { lx = 1.1 + hash(i * 2.1) * 1.0; ly = 1.06; lz = -0.8 + 1.6 * hash(i * 7.3); } else { lx = -2.1 + hash(i * 2.1) * 0.5; ly = 1.1; lz = -0.8 + 1.6 * hash(i * 7.3); } if (ly === 0.98 && lx > -1.5 && lx < 1.2) { lz = -1.06; }
          add(c.x - lx * Math.cos(c.rz) + ly * Math.sin(c.rz), c.y + ly * Math.cos(c.rz) + lx * Math.sin(c.rz), c.z - lz + (side < 0.5 ? 0.06 + age * 0.05 : 0), age, i, 0.022 + 0.05 * hash(i * 6.3) ** 2); }
        // big air pocket leaving the cabin window
        if (!hook) for (let i = 0; i < 46; i++) { const tb = 28.75 + hash(i * 3.9) * 1.1, age = s - tb; if (age < 0 || age > 3) continue; const c = carPose(tb); add(c.x - (-0.1 + 1.0 * hash(i * 2.9)), c.y + 1.75, c.z + 1.05 + 0.25 * hash(i), age, i + 300, 0.04 + 0.09 * hash(i * 8.1) ** 2); }
        // the hero breathes out: the bubbles show the way up
        if (!hook && s > 30.4 && s < 33) for (let i = 0; i < 80; i++) { const tb = 30.42 + i / 80 * 2.35, age = s - tb; if (age < 0) continue; const h = heroFree(tb); const m = h.p.clone().addScaledVector(h.up, 0.72).add(V3(0.12 * (hash(i) - 0.5), 0, 0.3)); add(m.x, m.y, m.z, age, i + 500, 0.03 + 0.065 * hash(i * 5.7) ** 2); }
        bub.userData.end(); }
      // ---------- ducks ----------
      { const wk = (d, ph) => { d.userData.feet.forEach((f, i) => (f.rotation.x = 0.6 * Math.sin(ph + i * Math.PI))); d.rotation.z = 0.09 * Math.sin(ph); }; const all = [duck, ...kids]; all.forEach((d) => { d.visible = !hook; d.rotation.set(0, 0, 0); d.userData.head.rotation.set(0, 0, 0); d.userData.wings.forEach((x) => (x.rotation.z = 0)); d.userData.b2.position.y = 0.095; });
        if (s < 6.9) all.forEach((d, i) => { const z = 1.15 + (s - 3.9) * 1.55 - i * 0.42 + (s > T.DUCK ? (s - T.DUCK) * 0.9 : 0); const zz = Math.min(z, 4.4 + i * 0.3); d.position.set(14.4 + 0.08 * Math.sin(i * 3), ROAD + 0.03, zz); wk(d, s * 24 + i); if (s > T.DUCK - 0.05) { d.userData.head.rotation.y = 0.9; d.userData.wings.forEach((x, k) => (x.rotation.z = (k ? 1 : -1) * (0.7 + 0.5 * Math.sin(s * 40)))); d.userData.b2.position.y = 0.075; } });
        else if (s < 32.6) all.forEach((d) => (d.visible = false));
        else if (s < T.SAVED - 0.05) { const h = heroFree(s); const hop = seg(s, 33.4, 33.78); const a = V3(FREE.x + 0.86, 0, FREE.z + 0.2); if (hop <= 0) { duck.position.set(a.x, wave(a.x, a.z) - 0.06, a.z); duck.rotation.y = -1.9; duck.userData.head.rotation.y = 0.3; } else seatDuck(a, hop, 0); kids.forEach((d, i) => { const x = FREE.x - 0.85 - 0.3 * i, z = FREE.z + 0.55 - i * 0.35; d.position.set(x, wave(x, z) - 0.04, z); d.rotation.y = 1.3; }); }
        else { seatDuck(null, 1, s); kids.forEach((d, i) => { const x = -17.75 - 0.05 * i, z = 1.35 + i * 0.36 - (i === 2 ? 2.35 : 0); d.position.set(x, H(x, z) + 0.05 * Math.max(0, Math.sin(s * 11 + i * 2)), z); d.rotation.y = -1.35; }); if (s > 35.3) { const q = Math.sin(s * 22) > 0 && s < 35.9; duck.userData.b2.position.y = q ? 0.07 : 0.095; duck.userData.wings.forEach((x, k) => (x.rotation.z = (k ? 1 : -1) * (s < 35.9 ? 0.6 + 0.4 * Math.sin(s * 30) : 0))); } } }
      // ---------- fish / weeds / rays ----------
      weeds.forEach((m) => m.userData.sway(w));
      fishes.forEach((f, i) => { if (i === 0 && !hook && s > 12.6 && s < 16) { const k = smooth(seg(s, 13.2, 14.4)); const c = cp; f.position.set(c.x - lerp(3.4, 1.55, k), c.y + 0.62 + 0.03 * Math.sin(w * 5), 1.28); f.rotation.set(0, lerp(0, 0.5, k), 0); f.scale.setScalar(1.9); f.userData.tail.rotation.y = 0.5 * Math.sin(w * 12); return; } f.scale.setScalar(1.2 + hash(i) * 0.9); const v = 0.5 + hash(i * 3) * 0.5, L = 13, x = ((w * v + hash(i * 7) * L) % L), dir = i % 2 ? 1 : -1; f.position.set(dir > 0 ? -14 + x : -1 - x, -2.6 - 3.0 * hash(i * 5) + 0.08 * Math.sin(w * 2 + i), -3.2 - 4.5 * hash(i * 11)); if (H(f.position.x, f.position.z) > f.position.y - 0.25) f.position.y = -50; f.rotation.set(0, dir > 0 ? 0 : Math.PI, 0); f.userData.tail.rotation.y = 0.5 * Math.sin(w * 11 + i); });
      rays.forEach((m, i) => { m.visible = C.P.y < 1.2 && sub; m.material.uniforms.o.value = 0.1 + 0.05 * Math.sin(w * 0.9 + i * 1.7); });
      if (!hook && s > T.SAVED - 0.06) for (let i = 0; i < 130; i++) { const u = ((s - 33.9) * 0.36 + hash(i * 2.3)) % 1; if (s - 33.9 < 0.5 * hash(i * 2.3)) continue; tmp.set(-16.7 + hash(i) * 4 + 0.3 * Math.sin(s * 2 + i), 4.4 - u * 4.0, -3.4 + hash(i * 7) * 5.6); conf.userData.put(tmp, qq.setFromEuler(eu.set(s * 3 + i, s * 2 + i * 2, 0)), V3(1, 1, 1)); } conf.userData.end();

      // ---------- camera ----------
      cam.up.set(0, 1, 0); cam.position.copy(C.P); cam.lookAt(C.Q); cam.fov = C.fov; if (C.pan) cam.rotateOnWorldAxis(V3(0, 1, 0), -C.pan); if (C.roll) cam.rotateZ(-C.roll);
      const shk = (hook ? 0.05 * Math.exp(-s * 1.6) : 0) + (s > T.RAIL && s < T.RAIL + 0.4 ? 0.05 * (1 - (s - T.RAIL) / 0.4) : 0) + (s > T.HIT && s < T.HIT + 0.7 ? 0.07 * (1 - (s - T.HIT) / 0.7) : 0) + (s > T.LOCK && s < T.LOCK + 0.25 ? 0.03 * (1 - (s - T.LOCK) / 0.25) : 0) + (s > T.BREAK && s < T.BREAK + 0.25 ? 0.035 * (1 - (s - T.BREAK) / 0.25) : 0); if (!DBG && shk && !(hook && t > T.PAUSE)) { cam.position.x += shk * Math.sin(t * 29); cam.position.y += shk * Math.cos(t * 34); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; } cam.near = S.cabin ? 0.04 : 0.1; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      sky.position.copy(cam.position); const F = S.rel ? C.Q : V3(cp.x, cp.y, 0).lerp(C.Q, s > 30 ? 1 : 0.3); sun.target.position.copy(F); sun.position.copy(F).add(V3(-9, 22, 17)); sun.target.updateMatrixWorld();
      blur.enabled = Math.abs(C.vel) > 0.02 && !DBG; blur.uniforms.vel.value.set(C.vel * 0.2, 0);
      // ---------- grade ----------
      const pz = hook && t > T.PAUSE ? smooth(seg(t, T.PAUSE, T.PAUSE + 0.1)) : 0, fz = !hook && s > T.FRZ && s < T.FRZ1 ? smooth(seg(s, T.FRZ, T.FRZ + 0.1)) * (1 - smooth(seg(s, T.FRZ1 - 0.08, T.FRZ1))) : 0; const uw = !S.cut && C.P.y < -0.05 ? 1 : 0;
      grade.uniforms.time.value = t; grade.uniforms.sat.value = 1.14 - pz * 0.7 - fz * 0.25; grade.uniforms.tint.value.set(1, 1, 1); grade.uniforms.vhs.value = t >= T.REW && t < T.STORY && DBT === null ? 1 : 0; grade.uniforms.wob.value = uw; grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(t - T.PAUSE) / 0.05) * 0.18 + Math.max(0, 1 - Math.abs(t - T.HIT - 0.02) / 0.07) * 0.2 + Math.max(0, 1 - Math.abs(t - T.BREAK) / 0.05) * 0.15;
      composer.render(); hud.draw(t, cam, { s, hook, hero, car, cp, L2W, hf, lvl, duck, kids, roll: C.roll });
    },
  };
  function seatDuck(from, k, s) { hero.group.updateMatrixWorld(true); const q = new THREE.Quaternion(); hero.head.getWorldQuaternion(q); const top = hero.head.localToWorld(V3(0, 0.625, -0.02)); if (from) { duck.position.copy(from).lerp(top, smooth(k)); duck.position.y += 0.35 * Math.sin(Math.PI * k); duck.userData.wings.forEach((x, i) => (x.rotation.z = (i ? 1 : -1) * (k < 1 ? 0.9 + 0.6 * Math.sin(k * 60) : 0))); } else duck.position.copy(top); if (k > 0.6) duck.quaternion.copy(q); else duck.rotation.y = -1.2; }
}
const L1 = new THREE.Vector3(), L0 = new THREE.Vector3(), M0 = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1); const BC = carPose(T.BREAK), BP = new THREE.Vector3(BC.x, BC.y, BC.z), BQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(BC.rx, Math.PI + BC.ry, BC.rz));
