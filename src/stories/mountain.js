// «Бункер в горе» — cutaway mountain story, plasticine hero, 9:16, 30 fps. Times = voice-over times (audio/mountain_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import { MountainHUD } from './mountain_hud.js';
import { puffTex, makeMushroom } from './fridge_models.js';
import { makeGardenBed, makeGrowLamp, makeCarrot } from './well_models.js';
import { makeFish, makeSeaweed } from './raft_models.js';
import { V3, sm, metal, RB, box, cyl, shadowAll, rockTex, pineGeo, makeSprings, makeBuilding, makeBlastDoor, makeGenerator, makePortal, makeMast, makePickaxe, makeCot, makeMug, makeGlass, makeLampBulb, makeFishFarm, makeField, makeBall, makeWaveTrain } from './mountain_models.js';

export const DURATION = 51.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time

// ---------- key times (voice) ----------
const T_DIG0 = 0.66, T_DIG1 = 1.5, T_NUKE = 2.42, T_BUNK = 3.46, T_BUT = 4.26, T_BOMB = 4.94, T_SHARDS = 6.42,
  T_MORE = 6.86, T_DEEP0 = 7.1, T_DEEP1 = 9.2, T_500 = 9.64, T_W1 = 11.64, T_TR0 = 12.0, T_HIT1 = 13.45, T_DOOR = 15.32, T_THICK = 16.04, T_TONS = 17.84, T_PROT = 18.8,
  T_W2 = 20.0, T_TR2 = 20.25, T_HIT2 = 21.08, T_INC = 23.2, T_THRU0 = 23.35, T_THRU1 = 24.0, T_I0 = 24.1, T_I1 = 24.7, T_C1 = 25.3, T_DOOR2 = 25.52,
  T_W3 = 26.66, T_TR3 = 26.95, T_SHAKE = 28.3, T_SPR = 31.7, T_SPRK = 33.06, T_W4 = 34.6, T_TR4 = 34.85, T_NOW = 36.14, T_NOWAT = 37.26, T_NOEN = 37.78, T_RES0 = 38.62,
  T_WATER = 40.4, T_FUEL = 40.86, T_GEN = 41.54, T_GENON = 42.02, T_AQ = 44.1, T_FISH = 44.7, T_GARD = 45.52, T_FOOT = 45.98, T_KICK = 47.0, T_FRI = 47.56, T_END = 48.12;
const stateT = (t) => (DBT ? DBT : t);

// ---------- mountain profile (section plane z = 0) ----------
const MH = 39.2, MSG = 19, DR = 5; // height, width, room depth
const yM = (x) => Math.max(0, MH * Math.exp(-x * x / (2 * MSG * MSG)) * (1 + 0.035 * Math.sin(x * 0.45) + 0.02 * Math.sin(x * 1.3 + 1)) - 1.2);
const YM_GLSL = `float yM(float x){ return max(0.0, ${MH.toFixed(2)} * exp(-x*x/${(2 * MSG * MSG).toFixed(1)}) * (1.0 + 0.035*sin(x*0.45) + 0.02*sin(x*1.3+1.0)) - 1.2); }`;
const mouthX = (s) => { let a = 0, b = 70 * s; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (yM(m) > 2.6) a = m; else b = m; } return (a + b) / 2; };
const XL = mouthX(-1), XR = mouthX(1);

// ---------- cavities: dig progress per cavity (dot(p, dir) < PR) ----------
const DIRS = [[1, 0], [1, 0], [1, 0], [1, 0], [0, -1], [0, -1], [1, 0], [1, 0], [1, 0], [1, 0]];
const START = [XL + 0.25, -15.4, -3, 16.9, 1.8, 1.8, -26, -5, 8, 0];
const DOOR1X = -20, DOOR2X = -3.9, CAVE = -36.5, ROOMX = -6;
function progress(ts) {
  const P = START.slice();
  P[0] = ts < T_DIG0 ? START[0] : ts < T_MORE ? lerp(START[0], CAVE, smooth(seg(ts, T_DIG0, T_DIG1))) : ts < T_THRU0 ? lerp(CAVE, ROOMX, smooth(seg(ts, T_DEEP0, T_DEEP1))) : lerp(ROOMX, 45, smooth(seg(ts, T_THRU0, T_THRU1)));
  P[1] = lerp(-15.4, -2.9, smooth(seg(ts, T_I0, T_I1)));
  P[2] = lerp(-3, 17.05, smooth(seg(ts, T_I1, T_C1)));
  P[3] = lerp(16.9, 24.05, smooth(seg(ts, 41.0, 41.45)));
  P[4] = lerp(1.8, 8.05, smooth(seg(ts, 38.62, 39.25))); P[5] = lerp(1.8, 8.05, smooth(seg(ts, 38.9, 39.5)));
  P[6] = lerp(-26, -17.95, smooth(seg(ts, 43.3, 43.85))); P[7] = lerp(-5, 15.05, smooth(seg(ts, 44.95, 45.4))); P[8] = lerp(8, 30.05, smooth(seg(ts, 45.55, 45.98)));
  P[9] = ts > T_BOMB && ts < T_MORE ? easeOut(seg(ts, T_BOMB, T_BOMB + 0.12)) : 0; // crater over the little cave
  return P;
}
const archTop = (x) => 12 + 3.8 * Math.sqrt(Math.max(0, 1 - ((x - 7) / 10) ** 2));
// cross-section of cavity i at dig coordinate d → [a, b] along the other axis
function span(i, d) {
  switch (i) { case 0: return [0, 2.6]; case 1: return [Math.max(0, 0.5 * (d + 15)), 0.5 * (d + 15) + 2.8]; case 2: return [6, archTop(d)]; case 3: return [6, 10.5];
    case 4: return [-22, -11]; case 5: return [-8, 5]; case 6: return [4.5, 8.5]; case 7: return [17, 21]; case 8: return [-8, -2.4]; }
  return null;
}
const ENDS = [45, -2.9, 17.05, 24.05, 8.05, 8.05, -17.95, 15.05, 30.05];
const CAV_GLSL = `uniform float PR[10];
  ${YM_GLSL}
  bool inCav(vec2 p, float m){
    if (p.y > m && p.y < 2.6 - m && p.x < PR[0] - m && p.x > -70.0) return true;
    float fl = 0.5 * (p.x + 15.0);
    if (p.x > -15.4 && p.x < min(PR[1], -2.95) - m && p.y > max(fl, 0.0) + m && p.y < fl + 2.8 - m) return true;
    if (p.x > -3.0 + m && p.x < min(PR[2], 17.0) - m && p.y > 6.0 + m) { if (p.y < 12.0) return true; vec2 q = (p - vec2(7.0, 12.0)) / vec2(10.0 - m, 3.8 - m); if (dot(q, q) < 1.0) return true; }
    if (p.x > 16.9 && p.x < min(PR[3], 24.0) - m && p.y > 6.0 + m && p.y < 10.5 - m) return true;
    if (p.x > -22.0 + m && p.x < -11.0 - m && p.y < -1.8 - m && p.y > max(-PR[4], -8.0) + m) return true;
    if (p.x > -8.0 + m && p.x < 5.0 - m && p.y < -1.8 - m && p.y > max(-PR[5], -8.0) + m) return true;
    if (p.x > -26.0 + m && p.x < min(PR[6], -18.0) - m && p.y > 4.5 + m && p.y < 8.5 - m) return true;
    if (p.x > -5.0 + m && p.x < min(PR[7], 15.0) - m && p.y > 17.0 + m && p.y < 21.0 - m) return true;
    if (p.x > 8.0 + m && p.x < min(PR[8], 30.0) - m && p.y > -8.0 + m && p.y < -2.4 - m) return true;
    if (PR[9] > 0.0 && p.y > 0.0) { vec2 q = (p - vec2(-38.5, 4.6)) / vec2(4.0 * PR[9], 3.0 * PR[9]); if (dot(q, q) < 1.0) return true; }
    return false; }`;
const DIRV = DIRS.map(([x, y]) => new THREE.Vector2(x, y));
const CU = { PR: { value: START.slice() }, DIRS: { value: DIRV } };

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.022 }, sat: { value: 1.1 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, dark: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, dark; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette-dark*0.5, 1.0, smoothstep(0.85, 0.25 - dark * 0.2, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- explosions: [t0, pos, scale, end] ----------
const EXP = [[-1.4, [-250, 0, -260], 2.6, T_BOMB], [T_BOMB, [-38.6, 4.3, -2.5], 0.24, T_MORE], [T_W1, [-64, 0, -6], 0.55, T_W2 - 0.05], [T_W2, [-64, 0, -6], 0.55, T_W3 - 0.05], [T_W3, [1.5, 38.4, -6], 0.75, T_W4 - 0.05], [T_W4, [1.5, 38.4, -6], 0.75, 39.0]];
const expAt = (ts) => { let e = null; for (const x of EXP) if (ts >= x[0] - 0.7 && ts < x[3]) e = x; return e; };
// shock "trains" through the main tunnel: [t0, t1, x0, x1(front)]
const TRAINS = [[T_TR0, T_HIT1, -52, -6.4], [T_TR2, T_HIT2, -52, DOOR1X - 0.55], [T_TR3, 28.1, -52, 56], [T_TR4, 35.95, -52, 56]];

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [0.0, [-45.0, 1.2, 4.4], [-57, 5.0, -10], 52],
  [0.62, [-45.5, 1.3, 3.8], [-54, 3.4, -8], 48],
  [0.82, [-46.8, 2.4, 1.6], [-41.0, 1.3, -2.6], 46, 'whip'],
  [1.5, [-47.5, 2.0, -1.2], [-39.0, 1.5, -2.5], 44],
  [2.3, [-53.0, 3.4, 0.8], [-39.0, 3.2, -2.5], 46],
  [3.3, [-51.0, 2.6, -0.4], [-39.0, 2.0, -2.5], 44],
  [4.2, [-48.5, 2.0, -1.2], [-39.0, 1.6, -2.5], 42],
  [4.45, [-50.0, 5.0, 24.0], [-35.0, 8.5, -2.5], 48, 'whip'],
  [4.95, [-50.0, 4.6, 23.0], [-36.0, 7.5, -2.5], 48],
  [5.6, [-42.5, 2.6, 6.6], [-38.3, 1.6, -2.5], 42],
  [6.85, [-41.7, 2.2, 5.0], [-38.3, 1.3, -2.5], 40],
  [7.15, [-35.0, 1.8, 6.0], [-33.0, 1.3, -2.5], 44, 'whip'],
  [9.2, [-9.5, 2.0, 7.0], [-8.0, 1.4, -2.5], 44],
  [9.55, [-9.0, 2.2, 7.4], [-8.0, 1.6, -2.5], 44],
  [10.4, [-8.0, 15.0, 52.0], [-8.0, 17.0, -2.5], 46],
  [11.2, [-14.0, 15.5, 56.0], [-12.0, 16.0, -2.5], 46],
  [11.5, [-52.0, 4.0, 22.0], [-46.0, 3.0, -2.5], 46, 'whip'],
  [12.0, [-50.0, 3.5, 18.0], [-44.0, 2.5, -2.5], 46],
  // 12.0 .. 13.45 follow the train (trainCam)
  [13.45, [-12.0, 2.0, 9.0], [-8.0, 1.4, -2.5], 44],
  [14.2, [-11.0, 1.8, 7.5], [-7.8, 1.4, -2.5], 42],
  [14.6, [-15.0, 1.8, 7.0], [-18.6, 1.5, -2.5], 42, 'whip'],
  [16.0, [-16.3, 1.6, 6.2], [-19.0, 1.4, -2.5], 40],
  [17.0, [-21.0, 1.7, 5.8], [-19.6, 1.5, -2.5], 40],
  [18.4, [-17.5, 1.9, 6.6], [-19.3, 1.5, -2.5], 42],
  [19.5, [-16.8, 1.8, 6.6], [-19.2, 1.5, -2.5], 42],
  [19.85, [-50.0, 4.0, 20.0], [-44.0, 2.6, -2.5], 46, 'whip'],
  [20.25, [-49.0, 3.5, 18.0], [-44.0, 2.4, -2.5], 46],
  // 20.25 .. 21.08 follow the train
  [21.08, [-24.0, 1.9, 7.0], [-20.0, 1.4, -2.5], 42],
  [22.9, [-23.0, 1.8, 6.4], [-19.6, 1.4, -2.5], 40],
  [23.25, [0.0, 12.0, 165.0], [0.0, 12.0, -2.5], 46, 'whip'],
  [24.0, [-2.0, 9.0, 120.0], [-2.0, 8.0, -2.5], 46],
  [24.4, [-6.0, 5.5, 30.0], [-6.0, 5.0, -2.5], 46],
  [25.4, [-1.0, 7.0, 28.0], [2.0, 7.0, -2.5], 46],
  [26.2, [-1.0, 8.0, 32.0], [2.0, 8.0, -2.5], 46],
  [26.45, [0.0, 16.0, 115.0], [0.0, 20.0, -2.5], 48, 'whip'],
  [27.0, [0.0, 15.0, 108.0], [0.0, 20.0, -2.5], 48],
  [28.0, [-4.0, 10.0, 70.0], [-2.0, 9.0, -2.5], 46],
  [28.35, [7.0, 10.3, 21.0], [7.0, 9.8, -2.5], 46, 'whip'],
  [31.4, [7.0, 10.4, 17.5], [7.0, 10.0, -2.5], 46],
  [31.6, [7.0, 10.4, 21.0], [7.0, 10.1, -2.5], 46],
  [33.9, [8.5, 10.1, 18.5], [7.0, 10.1, -2.5], 46],
  [34.35, [0.0, 16.0, 115.0], [0.0, 20.0, -2.5], 48, 'whip'],
  [35.1, [2.0, 12.0, 80.0], [3.0, 12.0, -2.5], 48],
  [35.3, [7.2, 9.8, 13.0], [7.0, 9.7, -2.5], 42, 'whip'],
  [36.0, [7.4, 9.8, 12.0], [7.0, 9.7, -2.5], 42],
  [36.3, [7.2, 9.8, 13.0], [7.0, 9.7, -2.5], 42],
  [38.0, [7.0, 9.8, 11.0], [7.0, 9.7, -2.5], 40],
  [38.3, [7.0, 9.8, 10.8], [7.0, 9.7, -2.5], 40],
  // the list: each compartment in its own shot (hard cuts), slow push-in inside every shot
  [38.32, [-8.5, -1.8, 42.0], [-8.5, -3.6, -2.5], 46], [40.36, [-8.5, -2.2, 38.0], [-8.5, -3.8, -2.5], 46],
  [40.38, [-16.5, -4.0, 21.0], [-16.5, -5.0, -2.5], 44], [40.84, [-16.3, -4.1, 19.5], [-16.5, -5.0, -2.5], 44],
  [40.86, [-1.5, -4.0, 22.5], [-1.5, -5.0, -2.5], 44], [41.44, [-1.4, -4.1, 21.0], [-1.5, -5.0, -2.5], 44],
  [41.46, [20.2, 8.4, 14.5], [20.5, 8.0, -2.5], 44], [43.23, [19.8, 8.4, 12.8], [20.4, 8.0, -2.5], 44],
  [43.25, [-22.0, 6.7, 17.0], [-22.0, 6.4, -2.5], 44], [45.46, [-21.6, 6.8, 15.0], [-21.8, 6.5, -2.5], 42],
  [45.48, [5.0, 19.0, 23.5], [5.0, 18.9, -2.5], 46], [45.96, [5.0, 19.0, 22.0], [5.0, 18.9, -2.5], 46],
  [45.98, [18.5, -4.7, 23.0], [18.5, -5.2, -2.5], 46], [47.3, [17.0, -5.0, 17.5], [17.5, -5.3, -2.5], 46], [47.9, [16.5, -5.0, 16.5], [17.5, -5.3, -2.5], 46],
  [48.2, [3.0, 9.0, 60.0], [3.0, 9.0, -2.5], 48, 'whip'],
  [51.5, [0.0, 14.0, 128.0], [0.0, 16.5, -2.5], 48],
];
// smooth fly-through (reservoirs → generators → fish farm → garden → football → final): Hermite spline, no cuts
const SP = [
  [38.0, [7.0, 9.8, 11.0], [7.0, 9.7, -2.5], 40],
  [38.9, [-7.0, -1.0, 46.0], [-8.5, -3.2, -2.5], 46],
  [40.5, [-9.0, -1.5, 43.0], [-8.5, -3.6, -2.5], 46],
  [41.6, [19.5, 7.6, 16.0], [20.2, 7.8, -2.5], 44],
  [42.7, [20.5, 8.2, 13.5], [20.5, 7.8, -2.5], 44],
  [43.5, [0.0, 7.5, 40.0], [-6.0, 7.0, -2.5], 46],
  [44.25, [-21.5, 6.7, 13.0], [-22.0, 6.4, -2.5], 44],
  [45.05, [-20.0, 7.2, 12.0], [-21.5, 6.6, -2.5], 42],
  [45.75, [5.0, 18.8, 24.0], [5.0, 18.9, -2.5], 46],
  [46.35, [18.5, -4.6, 24.0], [18.5, -5.2, -2.5], 46],
  [47.3, [17.0, -5.0, 17.5], [17.5, -5.3, -2.5], 46],
  [47.9, [16.5, -5.0, 16.5], [17.5, -5.3, -2.5], 46],
  [51.5, [0.0, 14.0, 128.0], [0.0, 16.5, -2.5], 48],
];
function spline(t) {
  let i = 0; while (i < SP.length - 2 && t > SP[i + 1][0]) i++; const a = SP[i], b = SP[i + 1], h = b[0] - a[0], u = clamp((t - a[0]) / h);
  const tan = (k, f, j) => { if (k <= 0 || k >= SP.length - 1) return 0; const p = SP[k - 1], n = SP[k + 1]; const pv = j < 0 ? p[f] : p[f][j], nv = j < 0 ? n[f] : n[f][j]; return 0.6 * (nv - pv) / (n[0] - p[0]); };
  const h00 = 2 * u ** 3 - 3 * u * u + 1, h10 = u ** 3 - 2 * u * u + u, h01 = -2 * u ** 3 + 3 * u * u, h11 = u ** 3 - u * u;
  const H = (f, j) => { const av = j < 0 ? a[f] : a[f][j], bv = j < 0 ? b[f] : b[f][j]; return h00 * av + h10 * h * tan(i, f, j) + h01 * bv + h11 * h * tan(i + 1, f, j); };
  return [t, [0, 1, 2].map((j) => H(1, j)), [0, 1, 2].map((j) => H(2, j)), H(3, -1)];
}
const BEATS = [0.66, 1.5, T_BUNK, T_BOMB, T_SHARDS, T_500, T_W1, T_HIT1, T_DOOR, T_TONS, T_PROT, T_HIT2, T_DOOR2, T_W3, T_SHAKE, T_SPRK, T_W4, T_NOWAT, T_NOEN, T_WATER, T_FUEL, T_GENON, T_AQ, T_GARD, T_FOOT, T_KICK, 49.02];
const whipK = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
function camKeys(t) {
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? whipK(u) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
function trainFront(tr, t) { return lerp(tr[2], tr[3], seg(t, tr[0], tr[1])); }
function camAt(t) {
  for (const [i, a, b] of [[0, 12.0, T_HIT1], [1, T_TR2, T_HIT2]]) if (t > a && t < b) { const xf = trainFront(TRAINS[i], t); const k = smooth(seg(t, a, a + 0.35)); const base = camKeys(a);
    const p = [lerp(base[1][0], xf - 4.5, k), lerp(base[1][1], 2.0, k), lerp(base[1][2], 8.5, k)], tg = [lerp(base[2][0], xf + 1.0, k), lerp(base[2][1], 1.4, k), -2.5];
    const kk = smooth(seg(t, b - 0.18, b)); const end = camKeys(b); return [t, p.map((v, j) => lerp(v, end[1][j], kk)), tg.map((v, j) => lerp(v, end[2][j], kk)), lerp(44, end[3], kk)]; }
  return camKeys(t);
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfdde8, 140, 620);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.05, 2500); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x6aa6e0) }, hor: { value: new THREE.Color(0xd6e6f0) }, eve: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float eve; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, mix(vec3(1.0), vec3(0.62,0.64,0.55), eve), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.5); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x7a6040, 1.0); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35; }
  const SUND = V3(-0.45, 0.75, 0.5).normalize();
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4); scene.add(sun.target); sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdce8ff, 0.7); fill.position.set(4, 3, 20); scene.add(fill);
  const blastL = new THREE.PointLight(0xffc080, 0, 400, 1.2); scene.add(blastL);
  const cavL = [0, 1, 2].map((i) => { const l = new THREE.PointLight(0xfff0d0, 0, 14, 1.4); l.position.set(-0.5 + i * 7.5, 13.4, -1.5); scene.add(l); return l; });

  // ---------- materials: rock (triplanar + depth tint + moss band) with cavity discard ----------
  const rockT = rockTex(); rockT.wrapS = rockT.wrapT = THREE.RepeatWrapping;
  function cavMat(mode, base) { // mode 0: section face, 1: cavity wall / dig front, 2: skin & ground
    const m = base; m.onBeforeCompile = (sh) => {
      sh.uniforms.PR = CU.PR; sh.uniforms.DIRS = CU.DIRS; sh.uniforms.rockMap = { value: rockT };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;' + (mode === 1 ? '\nattribute float cid; varying float vCid;' : ''))
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (mode === 1 ? 'vCid = cid;' : ''))
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
      let frag = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform vec2 DIRS[10]; uniform sampler2D rockMap; ${mode === 1 ? 'varying float vCid;' : ''}\n${CAV_GLSL}`);
      const disc = mode === 0 ? 'if (inCav(vWP.xy, 0.0)) discard;'
        : mode === 1 ? 'int ci = int(floor(vCid + 0.5)); if (ci == -3) { if (vWP.x > PR[0] + 0.02 || vWP.y > yM(vWP.x) + 0.05) discard; } else if (ci == -2) {} else { if (ci >= 0 && ci < 10 && dot(vWP.xy, DIRS[ci]) > PR[ci] + 0.02) discard; if (inCav(vWP.xy, 0.03)) discard; }'
          : 'if (vWP.z > -5.3 && inCav(vWP.xy, 0.0)) discard;';
      frag = frag.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + disc);
      if (mode !== 2) frag = frag.replace('#include <map_fragment>', `#include <map_fragment>
        vec3 an = abs(normalize(vWN)); an = pow(an, vec3(4.0)); an /= (an.x + an.y + an.z);
        vec3 tx = texture2D(rockMap, vWP.zy * 0.11).rgb * an.x + texture2D(rockMap, vWP.xz * 0.11).rgb * an.y + texture2D(rockMap, vWP.xy * 0.11).rgb * an.z;
        float dep = clamp(-vWP.y / 28.0, 0.0, 1.0); vec3 tnt = mix(vec3(1.0), vec3(0.8, 0.72, 0.64), dep) * mix(1.0, 0.92, clamp(vWP.y / 30.0, 0.0, 1.0));
        diffuseColor.rgb *= tx * tnt * 1.25;
        ${mode === 0 ? 'float sy = max(yM(vWP.x), 0.0); float band = smoothstep(sy - 0.62, sy - 0.5, vWP.y); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.42, 0.42, 0.13), vec3(0.3, 0.36, 0.1), step(sy - 0.25, vWP.y)), band);' : ''}`);
      sh.fragmentShader = frag; };
    m.customProgramCacheKey = () => 'cav' + mode + (base.vertexColors ? 'v' : '');
    return m;
  }
  const sectionM = cavMat(0, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }));
  const wallM = cavMat(1, new THREE.MeshStandardMaterial({ color: 0xcfc6bc, roughness: 0.95 }));
  const backM = cavMat(1, new THREE.MeshStandardMaterial({ color: 0x9c9088, roughness: 0.95 })); backM.customProgramCacheKey = () => 'cav1b';
  const skinM = cavMat(2, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: false }));

  // ---------- section face (profile shape) ----------
  const MTN = new THREE.Group(); scene.add(MTN); let sec;
  { const s = new THREE.Shape(); s.moveTo(-400, -220); s.lineTo(-400, 0); s.lineTo(-62, 0); for (let x = -62; x <= 62.01; x += 0.5) s.lineTo(x, yM(x)); s.lineTo(400, 0); s.lineTo(400, -220); s.closePath();
    sec = new THREE.Mesh(new THREE.ShapeGeometry(s), sectionM); sec.receiveShadow = true; MTN.add(sec);
    const back = new THREE.Mesh(new THREE.ShapeGeometry(s), backM); back.position.z = -DR; back.receiveShadow = true; back.geometry.setAttribute('cid', new THREE.Float32BufferAttribute(new Float32Array(back.geometry.attributes.position.count).fill(-2), 1)); MTN.add(back); }
  // cavity walls
  { const S = []; const rect = (c, x0, x1, y0, y1, sides = 'fclr') => { if (sides.includes('f')) S.push([c, x0, y0, x1, y0]); if (sides.includes('c')) S.push([c, x0, y1, x1, y1]); if (sides.includes('l')) S.push([c, x0, y0, x0, y1]); if (sides.includes('r')) S.push([c, x1, y0, x1, y1]); };
    S.push([0, -52, 0, 44.6, 0]); S.push([0, XL, 2.6, 44.6, 2.6]); S.push([1, -15, 0, -3, 6]); S.push([1, -15.4, 2.6, -3, 8.8]);
    rect(2, -3, 17, 6, 12, 'flr'); for (let i = 0; i < 40; i++) { const xa = -3 + i * 0.5, xb = xa + 0.5; S.push([2, xa, archTop(xa), xb, archTop(xb)]); }
    rect(3, 17, 24, 6, 10.5, 'fcr'); rect(4, -22, -11, -8, -1.8); rect(5, -8, 5, -8, -1.8); rect(6, -26, -18, 4.5, 8.5); rect(7, -5, 15, 17, 21); rect(8, 8, 30, -8, -2.4);
    const pos = [], cid = [], idx = []; let n = 0;
    for (const [c, x0, y0, x1, y1] of S) { for (let k = 0; k < 2; k++) { pos.push(x0, y0, 0, x1, y1, 0, x1, y1, -DR, x0, y0, -DR); cid.push(c, c, c, c); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3, n + 4, n + 6, n + 5, n + 4, n + 7, n + 6); n += 8; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('cid', new THREE.Float32BufferAttribute(cid, 1)); g.setIndex(idx); g.computeVertexNormals();
    const walls = new THREE.Mesh(g, wallM); walls.receiveShadow = true; MTN.add(walls); }
  // dig fronts
  const fronts = DIRS.slice(0, 9).map(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(24), 3)); g.setIndex([0, 2, 1, 2, 3, 1, 4, 5, 6, 6, 5, 7]); g.setAttribute('cid', new THREE.Float32BufferAttribute(new Array(8).fill(-1), 1)); const m = new THREE.Mesh(g, wallM); m.receiveShadow = true; MTN.add(m); return m; });
  // skin: ridge near the section, rounding off behind
  const ridgeF = (z) => Math.exp(-Math.pow(Math.max(0, -z - 6), 2) / (2 * 30 * 30));
  const hSkin = (x, z) => { const f = ridgeF(z); const xx = x / (0.75 + 0.25 * f); const h = yM(xx) * f; const nz = (Math.sin(x * 0.31 + z * 0.17) * 0.6 + Math.sin(x * 0.73 - z * 0.41) * 0.35 + 0.95) * 0.5 * Math.min(1, -z / 3) * Math.min(1, h / 3); return h + nz; };
  { const xs = [], zs = []; for (let x = -95; x <= 95.01; x += 0.8) xs.push(x); for (let z = 0; z >= -150; z -= (z > -12 ? 0.5 : 1.6)) zs.push(z);
    const pos = [], col = [], idx = []; const cG = new THREE.Color(0x5e8a3a), cG2 = new THREE.Color(0x76984a), cR = new THREE.Color(0x8a7a6a), c = new THREE.Color();
    for (let j = 0; j < zs.length; j++) for (let i = 0; i < xs.length; i++) { const x = xs[i], z = zs[j]; const h = hSkin(x, z); pos.push(x, h, z); const sl = Math.abs(hSkin(x + 0.5, z) - hSkin(x - 0.5, z)) + Math.abs(hSkin(x, z + 0.5) - hSkin(x, z - 0.5)); c.copy(cG).lerp(cG2, hash(i * 13.1 + j * 7.7) * 0.6).lerp(cR, clamp((sl - 0.7) * 0.8) * 0.7 + clamp((h - 30) / 8) * 0.3); col.push(c.r, c.g, c.b); }
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) { const a = j * xs.length + i, b = a + 1, cc = a + xs.length, d = cc + 1; idx.push(a, b, cc, b, d, cc); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const skin = new THREE.Mesh(g, skinM); skin.receiveShadow = true; MTN.add(skin);
    const plain = new THREE.Mesh(new THREE.PlaneGeometry(1600, 900), new THREE.MeshStandardMaterial({ color: 0x6a9446, roughness: 1 })); plain.rotation.x = -Math.PI / 2; plain.position.set(0, -0.06, -450); plain.receiveShadow = true; MTN.add(plain); }

  // ---------- opening: the mountain is whole (front half + trees), the cave is a real hole in the slope ----------
  const FRONT = new THREE.Group(); scene.add(FRONT);
  const hFront = (x, z) => { const f = Math.exp(-((z / 14) ** 2)); const xx = x / (0.75 + 0.25 * f); const h = yM(xx) * f; const nz = (Math.sin(x * 0.29 - z * 0.21) * 0.6 + Math.sin(x * 0.67 + z * 0.37) * 0.35 + 0.95) * 0.5 * Math.min(1, z / 3) * clamp((h - 1) / 3); return h + nz; };
  { const xs = [], zs = []; for (let x = -95; x <= 95.01; x += 0.8) xs.push(x); for (let z = 0; z <= 70; z += (z < 12 ? 0.5 : 1.6)) zs.push(z);
    const pos = [], col = [], idx = []; const cG = new THREE.Color(0x5e8a3a), cG2 = new THREE.Color(0x76984a), cR = new THREE.Color(0x8a7a6a), c = new THREE.Color();
    for (let j = 0; j < zs.length; j++) for (let i = 0; i < xs.length; i++) { const x = xs[i], z = zs[j]; const h = hFront(x, z); pos.push(x, h, z); const sl = Math.abs(hFront(x + 0.5, z) - hFront(x - 0.5, z)) + Math.abs(hFront(x, z + 0.5) - hFront(x, Math.max(0, z - 0.5))); c.copy(cG).lerp(cG2, hash(i * 7.3 + j * 11.9) * 0.6).lerp(cR, clamp((sl - 0.7) * 0.8) * 0.7 + clamp((h - 30) / 8) * 0.3); col.push(c.r, c.g, c.b); }
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) { const a = j * xs.length + i, b = a + 1, cc = a + xs.length, d = cc + 1; idx.push(a, cc, b, b, cc, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const fm = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); fm.receiveShadow = true; fm.castShadow = true; FRONT.add(fm);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1600, 600), new THREE.MeshStandardMaterial({ color: 0x6a9446, roughness: 1 })); pl.rotation.x = -Math.PI / 2; pl.position.set(0, -0.06, 300); pl.receiveShadow = true; FRONT.add(pl); }
  { const N = 1400; const inst = new THREE.InstancedMesh(pineGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true }), N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); const r = rng(91); let n = 0;
    for (let i = 0; i < N * 5 && n < N; i++) { const x = -100 + r() * 200, z = 1.5 + Math.pow(r(), 1.2) * 60; const h = hFront(x, z); if (h > 36 && r() < 0.7) continue; if (h < 0.8) continue; if (Math.abs(x - XL) < 6 && z < 7) continue;
      const s = 0.55 + r() * 0.5; q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.1, r() * 6.28, (r() - 0.5) * 0.1)); m4.compose(V3(x, h - 0.15, z), q, V3(s, s * (0.9 + r() * 0.4), s)); inst.setMatrixAt(n++, m4); }
    inst.count = n; inst.castShadow = true; inst.receiveShadow = true; FRONT.add(inst); }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-62, 0, 0, 45, 0, 0, 45, 2.6, 0, -62, 2.6, 0, -62, 0, 0, 45, 0, 0, 45, 2.6, 0, -62, 2.6, 0], 3)); g.setAttribute('cid', new THREE.Float32BufferAttribute(new Array(8).fill(-3), 1)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]); g.computeVertexNormals();
    const fw = new THREE.Mesh(g, wallM); fw.receiveShadow = true; FRONT.add(fw); }
  // the little cave as a closed rock box (interior faces), open toward the mouth (-x)
  const caveBox = (() => { const t = rockT.clone(); t.needsUpdate = true; t.repeat.set(0.55, 0.35); const m = new THREE.MeshStandardMaterial({ map: t, color: 0xb8aea4, roughness: 0.95, side: THREE.BackSide });
    const g = new THREE.BoxGeometry(1, 2.58, 4.98); g.translate(0.5, 1.3, -2.5); const none = new THREE.MeshBasicMaterial({ visible: false });
    const b = new THREE.Mesh(g, [m, none, m, m, m, m]); b.receiveShadow = true; FRONT.add(b); return b; })();
  // pines on the skin and the plain
  { const geo = pineGeo(); const N = 2600; const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true }), N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); const r = rng(77); let n = 0;
    for (let i = 0; i < N * 4 && n < N; i++) { const x = -110 + r() * 220, z = -2.2 - Math.pow(r(), 1.3) * 160; const h = hSkin(x, z); if (h > 36 && r() < 0.7) continue; if (h < 0.3 && Math.abs(x) < 62 && r() < 0.4) continue; if (Math.abs(x - XL) < 7 && z > -9) continue; if (h < 0.6 && z > -12) continue; if (Math.abs(x - XR) < 7 && z > -9) continue;
      const s = (0.55 + r() * 0.5) * (h < 0.3 ? 1.3 : 1); q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.1, r() * 6.28, (r() - 0.5) * 0.1)); m4.compose(V3(x, h - 0.15, z), q, V3(s, s * (0.9 + r() * 0.4), s)); inst.setMatrixAt(n++, m4); }
    inst.count = n; inst.castShadow = true; inst.receiveShadow = true; MTN.add(inst); }
  // distant ranges, clouds, town
  { const r = rng(44); const hm = new THREE.MeshStandardMaterial({ color: 0x7a96a8, roughness: 1, flatShading: true });
    for (let i = 0; i < 14; i++) { const h = new THREE.Mesh(new THREE.ConeGeometry(40 + r() * 50, 50 + r() * 60, 7), hm); h.position.set(-420 + i * 65 + r() * 30, 10, -420 - r() * 120); h.rotation.y = r() * 3; scene.add(h); }
    for (let i = 0; i < 12; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(6 + r() * 6, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 7 - 18 + r() * 4, r() * 4, r() * 5); bl.scale.y = 0.6; c.add(bl); } c.position.set(-300 + i * 55 + r() * 20, 110 + r() * 40, -480 - r() * 100); scene.add(c); }
    const bm = [0xe8ecf0, 0xd8dee6, 0xf2f2f2]; for (let i = 0; i < 18; i++) { const w = 4 + r() * 4, hh = 6 + r() * 16; const b = new THREE.Mesh(new THREE.BoxGeometry(w, hh, w), sm(bm[i % 3], { roughness: 0.9 })); b.position.set(64 + i * 6 + r() * 3, hh / 2, -30 - r() * 40); b.castShadow = true; scene.add(b); } }
  // portals, masts, road
  const portalL = makePortal(3.2, -1); portalL.position.set(XL - 1.4, 0, 0); scene.add(portalL);
  const portalR = makePortal(3.2, 1); portalR.position.set(XR + 1.4, 0, 0); scene.add(portalR);
  const masts = [[-2.5, -9, 10], [3.5, -12, 8]].map(([x, z, h]) => { const m = makeMast(h); m.position.set(x, hSkin(x, z) - 0.3, z); scene.add(m); return m; });
  { portalL.userData.road = 1; const road = new THREE.Mesh(new THREE.PlaneGeometry(40, 4.2), sm(0x4a4a4e, { roughness: 0.9 })); road.rotation.x = -Math.PI / 2; road.position.set(XL - 21, 0.01, -2.5); road.receiveShadow = true; scene.add(road); const r2 = road.clone(); r2.position.x = XR + 21; scene.add(r2); }
  // tunnel interior: road strip + ceiling lamps (shown up to the dig front)
  const tRoad = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 4.4), new THREE.MeshStandardMaterial({ color: 0x55565a, roughness: 0.9 })); tRoad.geometry.translate(0.5, 0.025, 0); tRoad.position.set(XL, 0, -2.5); tRoad.receiveShadow = true; scene.add(tRoad);
  const tLine = new THREE.Mesh(new THREE.BoxGeometry(1, 0.06, 0.12), new THREE.MeshBasicMaterial({ color: 0xfff2a0 })); tLine.geometry.translate(0.5, 0.03, 0); tLine.position.set(XL, 0, -2.5); scene.add(tLine);
  const lampM = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff0c8, emissiveIntensity: 2.0 });
  const tLamps = []; for (let x = XL + 3; x < XR - 2; x += 4) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.25), lampM); l.position.set(x, 2.55, -3.0); scene.add(l); tLamps.push(l); }
  // incline: concrete ramp surface
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.06, 4.4), sm(0x8a8c90, { roughness: 0.9 })); ramp.position.set(-9, 3.0, -2.5); ramp.rotation.z = Math.atan2(6, 12); ramp.receiveShadow = true; scene.add(ramp);
  // cavern floor + room floors
  const cFloor = new THREE.Mesh(new THREE.BoxGeometry(20, 0.08, DR - 0.1), new THREE.MeshStandardMaterial({ color: 0x9a9ca0, roughness: 0.85 })); cFloor.position.set(7, 6.04, -2.5); cFloor.receiveShadow = true; scene.add(cFloor);
  const gFloor = cFloor.clone(); gFloor.scale.x = 7 / 20; gFloor.position.set(20.5, 6.04, -2.5); scene.add(gFloor);
  const aFloor = new THREE.Mesh(new THREE.BoxGeometry(8, 0.06, DR - 0.1), sm(0x5a7a9a, { roughness: 0.6 })); aFloor.position.set(-22, 4.53, -2.5); aFloor.receiveShadow = true; scene.add(aFloor);

  // ---------- cavern buildings on (future) springs ----------
  const BX = [1.6, 7.0, 12.4], BW = 4.8, BD = 4.0, BFH = 2.45;
  const blds = BX.map((x, i) => { const b = makeBuilding(BW, BD, 3, i * 3 + 1, [0x3a8ae8, 0xe8742a, 0x3ac85a][i], BFH); b.position.set(x, 6.08, -2.5); scene.add(b);
    const sp = makeSprings(BW, BD); sp.position.set(x, 6.08, -2.5); scene.add(sp); return { b, sp, x }; });
  const SPR_H = 0.78; // spring rest height (b.y = 6.08 + 0.2 + SPR_H)
  // blast doors
  const door1 = makeBlastDoor(1.0, 2.6, DR - 0.15); door1.position.set(DOOR1X, 0, -2.5 - 0.1); scene.add(door1);
  const door2 = makeBlastDoor(1.0, 3.0, DR - 0.15); door2.position.set(DOOR2X, 5.45, -2.5 - 0.1); scene.add(door2);
  // first bunker room props (tunnel end), cave lamp
  const cot = makeCot(); cot.position.set(-7.4, 0.05, -3.6); scene.add(cot);
  const caveLamp = makeLampBulb(); caveLamp.position.set(-38.2, 2.05, -2.6); scene.add(caveLamp);
  const roomLamp = makeLampBulb(); roomLamp.position.set(-8.5, 2.05, -2.6); scene.add(roomLamp);
  const caveL = new THREE.PointLight(0xffe0a0, 0, 6, 1.5); scene.add(caveL);
  // generators
  const gens = [19.0, 22.2].map((x, i) => { const g = makeGenerator([0x3ac85a, 0xffb43a][i]); g.position.set(x, 6.08, -2.6); scene.add(g); return g; });
  // reservoirs: liquid boxes
  const liqMat = (c, o) => new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: o, roughness: 0.15, metalness: 0.05 });
  const water = new THREE.Mesh(new THREE.BoxGeometry(10.9, 1, DR - 0.1), liqMat(0x3aa0ff, 0.72)); water.geometry.translate(0, 0.5, 0); water.position.set(-16.5, -8, -2.5); scene.add(water);
  const fuel = new THREE.Mesh(new THREE.BoxGeometry(12.9, 1, DR - 0.1), liqMat(0xffa02a, 0.82)); fuel.geometry.translate(0, 0.5, 0); fuel.position.set(-1.5, -8, -2.5); scene.add(fuel);
  const tankLbl = (txt, col, x, y) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05), new THREE.MeshStandardMaterial({ transparent: true, map: canvasTex(512, 128, (c, w, h) => { c.font = '900 92px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(txt, w / 2, h / 2 + 4); }), roughness: 0.8 })); p.position.set(x, y, -DR + 0.03); scene.add(p); return p; };
  const lblW = tankLbl('ВОДА', 'rgba(255,255,255,0.75)', -16.5, -3.2), lblF = tankLbl('ТОПЛИВО', 'rgba(255,240,200,0.8)', -1.5, -3.2);
  // pipes from tanks up to the generator room (in the room-depth, behind the section: visible only in the rooms)
  // aquarium room
  const aqua = makeFishFarm(7.4, DR); aqua.position.set(-22, 4.56, -2.5); scene.add(aqua);
  // garden room
  const GARD = new THREE.Group(); GARD.position.set(5, 17.05, -2.5); scene.add(GARD);
  const beds = []; for (let i = 0; i < 6; i++) { const b = makeGardenBed(5.6, i + 2); b.position.set(-6.6 + (i % 3) * 6.6, 0, i < 3 ? -1.2 : 0.7); b.scale.set(1, 1.6, 1.6); GARD.add(b); beds.push(b); }
  const growL = []; for (let i = 0; i < 3; i++) { const l = makeGrowLamp(5.4); l.position.set(-6.6 + i * 6.6, 3.4, -0.3); GARD.add(l); growL.push(l); }
  const gardFloor = new THREE.Mesh(new THREE.BoxGeometry(20, 0.08, DR - 0.1), sm(0x7a5a3a, { roughness: 1 })); gardFloor.position.set(0, 0, 0); gardFloor.receiveShadow = true; GARD.add(gardFloor);
  const gardL = new THREE.PointLight(0xff9ae8, 0, 16, 1.4); gardL.position.set(5, 20.2, -1.0); scene.add(gardL);
  // football room
  const FOOT = new THREE.Group(); FOOT.position.set(19, -8, -2.5); scene.add(FOOT);
  const field = makeField(21.0, DR - 0.15); FOOT.add(field); const ball = makeBall(); scene.add(ball);
  const footL = new THREE.PointLight(0xffffff, 0, 22, 1.2); footL.position.set(19, -3.0, -0.5); scene.add(footL);
  // pickaxe, mug, glass
  const pick = makePickaxe(); const mug = makeMug(); const glass = makeGlass();

  // ---------- characters ----------
  const mkChar = (o) => { const c = new Char3D({ smooth: true, coatLen: 0, ...o }); scene.add(c.group); c.group.scale.setScalar(0.75); return c; };
  const hero = mkChar({ coat: '#e8742a', pants: '#3a4a6a', shoes: '#5a3a22', sole: '#2a1a10', hair: '#5a3018', skin: '#f2c49b', cuff: '#e8742a' });
  { // hard hat with headlamp + reflective stripes
    hero.hair.visible = false; const hm = sm(0xffc21f, { roughness: 0.4 });
    const hh = new THREE.Mesh(new THREE.SphereGeometry(0.37, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), hm); hh.position.set(0, 0.42, -0.01); hh.scale.set(1, 0.85, 1.04); hh.rotation.x = -0.12; hero.head.add(hh);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.42, 0.035, 32), hm); rim.position.set(0, 0.42, 0.0); rim.rotation.x = -0.12; hero.head.add(rim);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.6), hm); ridge.position.set(0, 0.72, 0); ridge.rotation.x = -0.12; hero.head.add(ridge);
    const lamp = cyl(hero.head, 0.06, 0.06, 0.06, sm(0x333333), 0, 0.53, 0.36, 16); lamp.rotation.x = Math.PI / 2 - 0.2; const lens = new THREE.Mesh(new THREE.CircleGeometry(0.045, 16), new THREE.MeshStandardMaterial({ color: 0xfff4c0, emissive: 0xfff0b0, emissiveIntensity: 1.5 })); lens.position.set(0, 0.535, 0.395); lens.rotation.x = -0.2; hero.head.add(lens);
    for (const [x, rz] of [[-0.15, 0.35], [-0.03, 0.05], [0.1, -0.25]]) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 12), sm(0x5a3018)); sp.position.set(x, 0.42, 0.26); sp.rotation.set(2.2, 0, rz); hero.head.add(sp); }
    for (const y of [0.18, 0.42]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.215, 0.05, 28, 1, true), sm(0xe8eef0, { roughness: 0.3, metalness: 0.2 })); st.position.y = y; st.scale.z = 0.74; hero.spine.add(st); } }
  const friends = [['#e8302a', '#2a2a2a', '#3a2010'], ['#3ac85a', '#2a3a6a', '#d8a060'], ['#3a8ae8', '#2a2a2a', '#1a1a1a']].map(([c, p, hcol]) => mkChar({ coat: c, pants: p, shoes: '#f2f2f2', sole: '#2a2a2a', hair: hcol, skin: ['#f2c49b', '#e0a878', '#c88a5a'][Math.floor(hash(c.length) * 3)], cuff: c }));
  friends.forEach((f, i) => { f.o.skin; const n = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.2), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(64, 80, (g) => { g.fillStyle = '#fff'; g.font = '900 60px sans-serif'; g.textAlign = 'center'; g.fillText(String([7, 10, 9][i]), 32, 62); }) })); n.position.set(0, 0.35, 0.17); f.spine.add(n); });
  const afro = new THREE.Group(); { const am = sm(0x141210, { roughness: 1 }); const r = rng(8); for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17 + r() * 0.06, 2), am); const a = r() * 6.28, e = r() * 1.2; b.position.set(Math.cos(a) * 0.3 * Math.cos(e), 0.55 + Math.sin(e) * 0.3, Math.sin(a) * 0.28 * Math.cos(e) - 0.05); afro.add(b); } afro.visible = false; hero.head.add(afro); }
  const people = [hero, ...friends];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshBasicMaterial || o.material.map || (o.material.emissiveIntensity > 0.5)) return; const m = o.material; done.add(m); m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const heroMats = []; hero.group.traverse((o) => { if (o.isMesh && o !== hero.faceMesh && o.material.color && !heroMats.includes(o.material) && !(o.material.emissiveIntensity > 0.5)) heroMats.push(o.material); }); const heroCols = heroMats.map((m) => m.color.clone());
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); };
  holdIn(pick, hero, 0, -Math.PI / 2); pick.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  holdIn(mug, hero, 1, 0); mug.rotation.set(0, 0, 0); mug.position.set(0, -0.12, 0.06);
  holdIn(glass, hero, 1, 0); glass.rotation.set(0, 0, 0); glass.position.set(0, -0.12, 0.06);

  // ---------- particles ----------
  const puffT = puffTex();
  const mkPuff = (col, op) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: col, transparent: true, opacity: op, depthWrite: false })); p.visible = false; scene.add(p); return p; };
  const dust = []; for (let i = 0; i < 40; i++) dust.push(mkPuff(0xc8b8a0, 0.8));
  const smoke = []; for (let i = 0; i < 30; i++) smoke.push(mkPuff(0x4a4a4a, 0.7));
  const trainPuffs = []; for (let i = 0; i < 36; i++) trainPuffs.push(mkPuff(0xd8b090, 0.85));
  const NCH = 90; const chunks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: 0x8a7a6c, roughness: 1, flatShading: true }), NCH); chunks.frustumCulled = false; chunks.castShadow = true; scene.add(chunks);
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.03, 0.22), new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false }), 40); sparks.frustumCulled = false; scene.add(sparks);
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.6, 0.35), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 160); confetti.frustumCulled = false; { const c = new THREE.Color(); const cs = [0xffd21f, 0xe8302a, 0x3a8ae8, 0x3ac85a, 0xff7ad8]; for (let i = 0; i < 160; i++) confetti.setColorAt(i, c.setHex(cs[i % 5])); } scene.add(confetti);
  const ceilDust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 0), new THREE.MeshStandardMaterial({ color: 0x9a8a7a, roughness: 1 }), 60); ceilDust.frustumCulled = false; scene.add(ceilDust);
  // explosion + rocket + wave train
  const mush = makeMushroom(); scene.add(mush);
  const rocket = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.8, 3.2, 6, 14), sm(0x3a4a3a, { metalness: 0.5, roughness: 0.4 })); rocket.add(b); for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.2, 1.2), sm(0x2a2a2a)); f.position.y = 1.9; f.rotation.y = i * Math.PI / 2; f.translateZ(0.6); rocket.add(f); } const tip = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), sm(0xe8302a)); tip.position.y = -2.2; rocket.add(tip); const fl = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3, 12), new THREE.MeshBasicMaterial({ color: 0xffc860, toneMapped: false, fog: false })); fl.position.y = 4.0; rocket.add(fl); } scene.add(rocket);
  const train = makeWaveTrain(); scene.add(train);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.8; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.3, 0.5, 0.88); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new MountainHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.visible = true; ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); ch.group.scale.setScalar(0.75); };
  const SWING = (ts, sp = 16) => { const sw = 0.5 + 0.5 * Math.sin(ts * sp); return { armR: [lerp(0.6, 2.8, sw), 0.15, 0], elbowR: lerp(0.5, 0.1, sw), armL: [lerp(0.5, 2.6, sw), -0.05, 0], elbowL: lerp(0.7, 0.2, sw), spine: [lerp(0.45, -0.1, sw), 0, 0], legR: [0.35, 0.05], legL: [-0.15, 0.05], kneeR: 0.3, kneeL: 0.1, hipY: -0.05, head: [lerp(0.2, -0.15, sw), 0, 0] }; };
  const THUMB = { armR: [1.3, 0.2, 0], elbowR: 1.6, armL: [0.2, 0.15, 0] };
  const talk = (t) => (Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const B1F = (f) => blds[1].b.position.y + 0.08 + f * BFH; // floor height in the middle building
  const bLift = (ts, i) => smooth(seg(ts, T_SPR + 0.2 + i * 0.28, T_SPR + 0.55 + i * 0.28)); // building raised onto springs

  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; let charK = 0; pick.visible = false; mug.visible = false; glass.visible = false; afro.visible = false; hero.group.scale.setScalar(0.75);
    const P = CU.PR.value;
    if (ts < T_DIG0) { // sprint to the slope with the pickaxe
      const u = ts / T_DIG0; place(hero, lerp(-53.5, XL - 0.6, u), 0, -2.3, Math.PI / 2 - 0.55); pick.visible = true; p = walkPose(ts * 17, 0.62, 1); p.armR = [1.2, 0.2, 0]; p.elbowR = 1.0; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' };
    } else if (ts < T_DIG1 + 0.05) { // digging frenzy into the slope
      place(hero, Math.max(XL - 0.6, P[0] - 0.95), 0, -2.4, Math.PI / 2); pick.visible = true; p = SWING(ts, 26); f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' };
    } else if (ts < T_BUT) { // inside the little cave: proud
      const k = smooth(seg(ts, T_DIG1, T_DIG1 + 0.25)); place(hero, -38.4, 0, -2.2, lerp(Math.PI / 2, 0.15, k)); pick.visible = ts < 1.7;
      p = { armR: [0.3, 0.2, 0], armL: [1.2, 0.3, 0], elbowL: 2.0, head: [0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; // wipes the forehead
      if (ts > 1.75) { p = { armR: [0.2, 0.35, 0], elbowR: 1.6, armL: [0.2, 0.35, 0], elbowL: 1.6, spine: [-0.05, 0, 0] }; f = { eyes: 'half', mouth: 'smile', brow: 'angry' }; } // hands on hips
      if (ts > T_NUKE && ts < T_BUNK) { p = { ...p, head: [-0.2, 0.5, 0] }; f = { eyes: 'open', mouth: 'smile', brow: 'up' }; } // glances at the far mushroom
      if (ts > T_BUNK) { p = { ...THUMB, spine: [-0.05, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_BOMB) { // looks up: incoming bomb
      place(hero, -38.4, 0, -2.2, 0.15); const k = smooth(seg(ts, T_BUT, T_BUT + 0.2)); p = { armR: [0.5 + k, 0.4, 0], elbowR: 1.2, armL: [0.5 + k, 0.4, 0], elbowL: 1.2, head: [-0.45 * k, 0, 0], spine: [-0.1 * k, 0, 0] }; f = { eyes: 'wide', mouth: ts > 4.55 ? 'scream' : 'o', brow: 'up' };
    } else if (ts < T_MORE) { // charred
      place(hero, -38.4, 0, -2.2, 0.1); charK = 1; afro.visible = true; const bl = (ts % 1.1) > 1.0; p = { armR: [0.15, 0.25, 0], armL: [0.15, 0.25, 0], head: [0, 0, Math.sin(ts * 3) * 0.06] }; f = { eyes: bl ? 'closed' : 'dizzy', mouth: 'wavy', brow: 'flat' };
      if (ts < T_BOMB + 0.5) { const sh = Math.sin(ts * 50) * 0.05; p.spine = [sh, 0, sh]; }
      if (ts > 6.1 && ts < 6.4) { p.spine = [0.3, 0, 0]; p.head = [0.25, 0, 0]; f = { eyes: 'squeeze', mouth: 'o', brow: 'flat' }; }
    } else if (ts < T_DEEP1 + 0.05) { // dig deeper
      place(hero, Math.max(CAVE - 0.95, P[0] - 0.95), 0, -2.4, Math.PI / 2); pick.visible = true; p = SWING(ts, 24); f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' };
    } else if (ts < T_HIT1) { // the first bunker room: relax on the cot, then the wave
      const k = smooth(seg(ts, T_DEEP1, T_DEEP1 + 0.25)); place(hero, -8.0, 0, -1.6, lerp(Math.PI / 2, 0, k)); pick.visible = ts < 9.6;
      p = { armR: [0.2, 0.35, 0], elbowR: 1.6, armL: [0.2, 0.35, 0], elbowL: 1.6 }; f = { eyes: 'happy', mouth: 'grin' };
      if (ts > T_500) { p = { armL: [2.6, 0.2, 0], elbowL: 0.2, armR: [0.3, 0.2, 0], head: [-0.4, 0.1, 0] }; f = { eyes: 'open', mouth: 'smile', brow: 'up' }; } // points up: 500 m
      if (ts > T_W1 - 0.1) { const k2 = smooth(seg(ts, T_W1, T_W1 + 0.2)); p = { armR: [0.6, 0.5, 0], elbowR: 1.3, armL: [0.6, 0.5, 0], elbowL: 1.3, head: [0, -0.9 * k2, 0], spine: [0, -0.3 * k2, 0] }; f = { eyes: 'wide', mouth: ts > 12.8 ? 'scream' : 'o', brow: 'up' }; }
    } else if (ts < 14.3) { // splatted against the end wall
      const u = seg(ts, T_HIT1, T_HIT1 + 0.08); place(hero, lerp(-8.0, -6.35, u), 0, -1.6, -Math.PI / 2 + 0.25); const sq = 1 - 0.55 * u * (1 - smooth(seg(ts, 13.95, 14.25)));
      hero.group.scale.set(0.75 * sq, 0.75, 0.75 * (2 - sq)); p = { armR: [1.5, 1.2, 0], armL: [1.5, 1.2, 0], legR: [0.1, 0.4], legL: [0.1, 0.4] }; f = { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' };
    } else if (ts < T_W2 + 0.15) { // walks to the new door, knocks on it, proud
      if (ts < 15.0) { const u = smooth(seg(ts, 14.3, 15.0)); place(hero, lerp(-7.0, -17.8, u), 0, -1.7, -Math.PI / 2); p = walkPose(ts * 14, 0.55, 0.3); f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
      else { place(hero, -17.8, 0, -1.7, lerp(-Math.PI / 2, -0.5, smooth(seg(ts, 15.0, 15.3)))); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0, -0.4, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' };
        if (ts > 15.8) { p = { armR: [0.3, 0.2, 0], armL: [1.2, 0.3, 0], elbowL: 1.3, head: [0.1, -0.3, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
        if (ts > 16.9 && ts < 17.7) { const kn = Math.abs(Math.sin((ts - 16.9) * 12)); hero.group.rotation.y = -Math.PI / 2 + 0.2; p = { armL: [1.4 + kn * 0.2, -0.1, 0], elbowL: 0.6 + kn * 0.8, armR: [0.3, 0.2, 0] }; f = { eyes: 'happy', mouth: 'grin', brow: 'up' }; }
        if (ts > 17.7) { hero.group.rotation.y = -0.4; p = { ...THUMB, armR: [1.3, 0.3, 0], elbowR: 1.6 }; f = { eyes: 'happy', mouth: 'grin' }; }
        if (ts > T_W2 - 0.3) { p = { armR: [0.6, 0.5, 0], elbowR: 1.3, armL: [0.6, 0.5, 0], elbowL: 1.3, head: [0, -0.7, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; } }
    } else if (ts < T_INC) { // wave hits the door: thrown on his back, then sits up dazed
      const u = seg(ts, T_HIT2, T_HIT2 + 0.35); place(hero, -17.8 + (ts > T_HIT2 ? easeOut(u) * 1.6 : 0), 0, -1.7, -0.5);
      if (ts < T_HIT2) { p = { armR: [0.8, 0.6, 0], elbowR: 1.4, armL: [0.8, 0.6, 0], elbowL: 1.4, spine: [-0.15, 0, 0], head: [-0.1, -0.6, 0] }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'up' }; }
      else { hero.group.position.y = Math.sin(u * Math.PI) * 0.5; p = { legR: [1.5, 0.15], legL: [1.5, 0.2], kneeR: 0.3, kneeL: 0.2, hipY: -0.62, spine: [-0.35, 0, 0], armR: [0.4, 0.8, 0], armL: [0.4, 0.8, 0], head: [0.1, -0.3, Math.sin(ts * 5) * 0.1] }; f = { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' }; }
    } else if (ts < T_C1 + 0.2) { hero.group.visible = false;
    } else if (ts < T_W3 + 0.1) { // in the middle building, 2nd floor, waving to the viewer
      place(hero, 7.6, B1F(1), -1.1, -0.2); const w = Math.sin(ts * 12) * 0.35; p = { armL: [2.6, 0.3 + w, 0], elbowL: 0.4, armR: [0.3, 0.2, 0] }; f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < T_SPR) { // shaking like in an earthquake
      place(hero, 7.6, B1F(1), -1.1, -0.2); const sh = Math.sin(ts * 37); hero.group.position.x += sh * 0.08; hero.group.rotation.z = sh * 0.12; p = { armR: [1.6 + sh * 0.4, 1.0, 0], armL: [1.6 - sh * 0.4, 1.0, 0], elbowR: 0.6, elbowL: 0.6, legR: [0.3 + sh * 0.3, 0.3], legL: [0.3 - sh * 0.3, 0.3], kneeR: 0.5, kneeL: 0.5, hipY: -0.1, head: [0, sh * 0.3, sh * 0.2] }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'worried' };
      if (ts > 30.8) { p = { armR: [0.4, 0.3, 0], armL: [0.4, 0.3, 0], head: [0, 0, 0.1] }; f = { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' }; hero.group.rotation.z = 0; }
    } else if (ts < T_NOW) { // springs → calm tea while the mountain shakes
      place(hero, 7.6, B1F(1), -1.1, -0.15); mug.visible = ts > 33.9; p = { armR: [0.4, 0.2, 0], armL: [0.3, 0.2, 0], head: [0, -0.2, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' };
      if (ts > 32.6) { p = { armR: [1.3, 0.3, 0], elbowR: 1.5, armL: [0.3, 0.2, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
      if (ts > 33.9) { const sip = ts > 34.9 && ts < 35.5; p = { armL: [sip ? 1.35 : 1.0, -0.15, 0], elbowL: sip ? 2.1 : 1.6, armR: [0.3, 0.2, 0], head: [sip ? 0.15 : 0, 0, 0] }; f = { eyes: sip ? 'closed' : 'happy', mouth: sip ? 'flat' : 'smile' }; }
    } else if (ts < T_RES0 - 0.2) { // dark: no water, no power
      place(hero, 7.6, B1F(1), -1.1, -0.1); glass.visible = true; const tip = smooth(seg(ts, 36.9, 37.2)); p = { armL: [1.1 + tip * 0.3, -0.1, -tip * 1.2], elbowL: 1.4, armR: [0.3, 0.2, 0], head: [0.3 * tip, 0, 0] }; f = { eyes: 'open', mouth: 'frown', brow: 'worried' };
      glass.userData.water.visible = false; if (ts > T_NOEN) { p = { armL: [0.6, 0.3, 0], elbowL: 1.2, armR: [0.6, 0.3, 0], elbowR: 1.2, head: [-0.1, 0.4 * Math.sin(ts * 4), 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'worried' }; }
    } else if (ts < 41.3) { hero.group.visible = false;
    } else if (ts < 43.3) { // generator room: cheering
      place(hero, 20.6, 6.1, -0.9, -0.2); const j = Math.max(0, Math.sin((ts - T_GENON) * 9)) * (ts > T_GENON ? 1 : 0); hero.group.position.y += j * 0.25; p = ts > T_GENON ? { armR: [2.8, 0.4, 0], armL: [2.8, 0.4, 0], elbowR: 0.2, elbowL: 0.2 } : { armR: [0.5, 0.2, 0], armL: [1.3, 0.3, 0], elbowL: 1.2, head: [0, 0.5, 0] }; f = ts > T_GENON ? { eyes: 'happy', mouth: 'grin', brow: 'up' } : { eyes: 'open', mouth: 'smile', brow: 'up' };
    } else if (ts < 45.1) { // aquarium: taps the glass
      place(hero, -24.4, 4.56, -0.32, 0.5); const tap = ts > 44.8 ? Math.abs(Math.sin(ts * 14)) : 0; p = { armL: [1.4 + tap * 0.15, -0.3, 0], elbowL: 0.5 + tap * 0.4, armR: [0.3, 0.2, 0], head: [0, 0.4, 0] }; f = { eyes: 'happy', mouth: 'grin', brow: 'up' };
    } else if (ts < 45.95) { // garden: watering can stand-in — admires the beds
      place(hero, 1.0, 17.1, -0.3, 0.1); p = { armR: [0.9, 0.5, 0], elbowR: 0.4, armL: [0.9, 0.5, 0], elbowL: 0.4 }; f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < T_END + 0.1) { // football
      const run = smooth(seg(ts, 46.2, T_KICK)); place(hero, lerp(14.0, 18.3, run), -7.97, -2.3, Math.PI / 2 - 0.25); p = run < 1 ? walkPose(ts * 16, 0.6, 1) : {};
      if (ts > T_KICK - 0.12 && ts < T_KICK + 0.35) { p = { legR: [1.4, 0.1], kneeR: 0.2, legL: [-0.2, 0.05], kneeL: 0.3, armR: [0.8, 0.6, 0], armL: [-0.5, 0.5, 0], spine: [-0.15, 0, 0] }; }
      if (ts > T_KICK + 0.35) { hero.group.rotation.y = 0.3; const j = Math.abs(Math.sin((ts - 47.4) * 9)) * 0.22; hero.group.position.y += j; p = { armR: [2.8, 0.4, 0], armL: [2.8, 0.4, 0], elbowR: 0.2, elbowL: 0.2 }; }
      f = { eyes: 'happy', mouth: 'grin', brow: 'up' };
    } else { hero.group.visible = false; }
    heroMats.forEach((m, i) => { m.color.copy(heroCols[i]).lerp(new THREE.Color(0x1a1714), charK * 0.88); });
    hero.faceMat.color.setScalar(charK ? 0.35 : 1);
    if (['open', 'happy', 'half', 'wide'].includes(f.eyes) && ((t * 0.37 + 0.13) % 1) < 0.04) f.eyes = 'closed';
    if (!p.spine) p.spine = [0.025 * Math.sin(t * 2.4), 0.03 * Math.sin(t * 0.8), 0.015 * Math.sin(t * 1.3)]; if (!p.head) p.head = [0.04 * Math.sin(t * 1.7 + 1), 0.07 * Math.sin(t * 0.9), 0.03 * Math.sin(t * 1.1)];
    hero.pose(p); hero.setFace(f);
  }
  function friendsUpdate(t, ts) {
    const on = ts > 46.3 && ts < T_END + 0.1; friends.forEach((fr, i) => { fr.group.visible = on; if (!on) { fr.group.position.set(0, -80, 0); return; }
      const X = [23.5, 26.5, 11.5][i], Z = [-1.6, -3.2, -2.0][i]; const k = easeOutBack(seg(ts, 46.4 + i * 0.12, 46.75 + i * 0.12), 2); place(fr, X, -7.97, Z, [-1.0, -1.3, 0.8][i]); fr.group.scale.setScalar(0.75 * Math.max(0.01, k));
      let p = { armR: [0.4, 0.3, 0], armL: [0.4, 0.3, 0], legR: [0.2, 0.15], legL: [0.2, 0.15], kneeR: 0.4, kneeL: 0.4, hipY: -0.08, spine: [0.2, 0, 0] }, f = { eyes: 'open', mouth: 'smile', brow: 'up' };
      if (i === 0 && ts > T_KICK && ts < 47.5) { p = { armR: [2.2, 0.6, 0], armL: [2.2, 0.6, 0], legR: [0.6, 0.6], legL: [0.1, 0.4], spine: [0, 0, 0.4] }; fr.group.position.y += Math.sin(seg(ts, T_KICK, 47.5) * Math.PI) * 0.5; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; } // goalie dives
      if (ts > 47.45) { const j = Math.abs(Math.sin((ts - 47.45) * 9 + i)) * 0.22; fr.group.position.y += j; p = { armR: [2.8, 0.4, 0], armL: [2.8, 0.4, 0], elbowR: 0.2, elbowL: 0.2 }; f = { eyes: 'happy', mouth: 'grin', brow: 'up' }; fr.group.rotation.y = [-0.3, -0.5, 0.4][i]; }
      if (!p.head) p.head = [0.04 * Math.sin(t * 1.7 + i), 0.07 * Math.sin(t * 0.9 + i), 0];
      if (((t * 0.31 + i * 0.3) % 1) < 0.04) f.eyes = 'closed'; fr.pose(p); fr.setFace(f); });
  }

  // ---------- state over time ----------
  return {
    render(t) {
      const ts = stateT(t); const P = progress(ts); for (let i = 0; i < 10; i++) CU.PR.value[i] = P[i];
      const [, cpos, ctg] = camAt(t);
      // ---- dig fronts ----
      fronts.forEach((m, i) => { const d = P[i]; const on = d > START[i] + 0.02 && d < ENDS[i] - 0.03 && !(i === 0 && ts >= T_MORE && ts < T_DEEP0 && false); m.visible = on; if (!on) return; const [a, b] = span(i, d);
        if (DIRS[i][0]) { m.position.set(d, a, 0); m.rotation.set(0, -Math.PI / 2, 0); m.scale.set(DR, b - a, 1); m.geometry; m.position.y = (a + b) / 2; }
        else { m.position.set(a, -d, 0); m.rotation.set(Math.PI / 2, 0, 0); m.scale.set(b - a, DR, 1); } });
      // fronts: geometry is translated (0.5,0,-0.5) → for x-dir (rotated -π/2 about y) local x→+z... use explicit placement instead
      fronts.forEach((m, i) => { if (!m.visible) return; const d = P[i]; const [a, b] = span(i, d); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); m.position.set(0, 0, 0);
        const g = m.geometry; const p = g.attributes.position; if (DIRS[i][0]) { p.setXYZ(0, d, b, 0); p.setXYZ(1, d, b, -DR); p.setXYZ(2, d, a, 0); p.setXYZ(3, d, a, -DR); } else { p.setXYZ(0, a, -d, 0); p.setXYZ(1, b, -d, 0); p.setXYZ(2, a, -d, -DR); p.setXYZ(3, b, -d, -DR); } for (let k = 0; k < 4; k++) p.setXYZ(k + 4, p.getX(k), p.getY(k), p.getZ(k)); p.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); });
      const OPEN = ts < T_BOMB + 0.04; FRONT.visible = OPEN; sec.visible = !OPEN; caveBox.position.x = XL - 0.3; caveBox.scale.x = Math.max(0.01, P[0] - XL + 0.29);
      portalL.visible = false; portalR.visible = false;
      // ---- tunnel interior ----
      const tx1 = Math.min(P[0], XR + 0.2); tRoad.scale.x = Math.max(0.01, tx1 - XL); tLine.scale.x = tRoad.scale.x; tRoad.visible = tLine.visible = ts > T_MORE;
      tLine.material.color.setHex(0xfff2a0); tLamps.forEach((l) => (l.visible = l.position.x < P[0] - 0.5 && ts > T_MORE));
      ramp.visible = P[1] >= -3.0; cFloor.visible = P[2] > 16.9; gFloor.visible = P[3] > 23.9; aFloor.visible = P[6] > -18.1;
      const shakeCav = (ts > T_W3 + 0.3 && ts < T_SPR ? 1 : 0) * (1 - smooth(seg(ts, 30.6, 31.3))); const shakeTest = ts > T_W4 + 0.25 && ts < 36.0 ? 1 - smooth(seg(ts, 35.6, 36.0)) : 0;
      // ---- buildings ----
      blds.forEach((B, i) => { const pop = easeOutBack(seg(ts, T_C1 - 0.1 + i * 0.2, T_C1 + 0.25 + i * 0.2), 1.8); B.b.visible = pop > 0.001; B.b.scale.set(1, Math.max(0.001, pop), 1);
        const lift = bLift(ts, i); const sh = Math.sin(ts * 31 + i * 1.7); const floorShake = (shakeCav + shakeTest) * Math.sin(ts * 29 + i) * 0.06;
        B.b.position.set(B.x + shakeCav * sh * 0.22, 6.08 + lift * (0.2 + SPR_H) + shakeCav * Math.abs(Math.sin(ts * 23 + i)) * 0.15, -2.5); B.b.rotation.z = shakeCav * Math.sin(ts * 27 + i * 2) * 0.05;
        B.sp.visible = lift > 0.001; B.sp.scale.set(1, 1, 1); B.sp.position.set(B.x + floorShake, 6.08 + Math.abs(floorShake) * 0.5, -2.5); B.sp.userData.set(lift * SPR_H + Math.sin(ts * 29 + i) * shakeTest * 0.12);
        const lit = ts < T_NOW + 0.3 ? 1 : ts < T_GENON + 0.2 ? (ts < 36.6 ? (Math.sin(ts * 47) > 0.3 ? 0.5 : 0.1) : 0.04) : 1; B.b.userData.lamps.forEach((m) => (m.emissiveIntensity = (m.color.r > 0.5 ? 0.5 : 1.6) * lit)); B.b.userData.screens.forEach((m) => (m.emissiveIntensity = 1.4 * lit)); });
      const powerOff = ts > T_NOW + 0.3 && ts < T_GENON + 0.2; cavL.forEach((l, i) => (l.intensity = P[2] > 16 ? (powerOff ? (ts < 36.6 ? (Math.sin(ts * 47 + i) > 0.3 ? 8 : 0) : 0) : 14) : 0));
      // ---- doors ----
      { const k1 = seg(ts, 15.0, T_DOOR); const vis1 = ts > 15.0 && ts < T_INC + 0.15; door1.visible = vis1; door1.position.y = (1 - easeIn(k1)) * 3.0; door1.position.x = DOOR1X + (ts > T_HIT2 ? easeOut(seg(ts, T_HIT2, T_HIT2 + 0.2)) * 0.35 : 0) + (ts > T_HIT2 && ts < T_HIT2 + 1 ? wobble(ts, T_HIT2, 9, 5) * 0.08 : 0);
        door1.userData.U.dent.value = ts > T_HIT2 ? easeOut(seg(ts, T_HIT2, T_HIT2 + 0.15)) : 0; door1.userData.U.heat.value = ts > T_HIT2 ? 1 - seg(ts, T_HIT2 + 0.5, 23) * 0.5 : 0; door1.rotation.z = ts > T_HIT2 ? -0.05 * easeOut(seg(ts, T_HIT2, T_HIT2 + 0.2)) : 0;
        if (ts > T_INC && ts < T_INC + 0.15) door1.scale.setScalar(1 - seg(ts, T_INC, T_INC + 0.15)); else door1.scale.setScalar(1);
        const k2 = seg(ts, T_DOOR2 - 0.3, T_DOOR2); door2.visible = ts > T_DOOR2 - 0.3; door2.position.y = 5.45 + (1 - easeIn(k2)) * 3.2; door2.position.x = DOOR2X + (ts > T_TR3 + 0.4 && ts < T_TR3 + 1.4 ? Math.sin(ts * 50) * 0.02 : 0); door2.userData.wheel.rotation.z = ts * 0.0 + (ts > T_DOOR2 ? Math.min(1, ts - T_DOOR2) * 3 : 0); }
      // ---- props ----
      cot.visible = ts > 9.25 && ts < T_INC + 0.2; cot.scale.setScalar(Math.max(0.001, easeOutBack(seg(ts, 9.25, 9.55), 2))); roomLamp.visible = cot.visible; caveLamp.visible = ts > T_DIG1 + 0.1 && ts < T_BOMB;
      caveL.intensity = caveLamp.visible ? 4 : roomLamp.visible ? 4 : 0; caveL.position.copy(caveLamp.visible ? caveLamp.position : roomLamp.position).add(V3(0, -0.3, 0.8));
      gens.forEach((g, i) => { const k = easeOutBack(seg(ts, T_GEN - 0.15 + i * 0.18, T_GEN + 0.2 + i * 0.18), 2); g.visible = k > 0.001; g.scale.setScalar(Math.max(0.001, k)); const on = ts > T_GENON + i * 0.1; g.userData.lights.forEach((m, j) => (m.emissiveIntensity = on ? (j === 2 ? 2 : Math.sin(ts * 9 + j) > 0 ? 1.5 : 0.2) : (j === 0 ? 1.2 : 0))); if (on) g.position.x = [19.0, 22.2][i] + Math.sin(ts * 70 + i) * 0.01; });
      { const kw = smooth(seg(ts, T_WATER - 0.4, T_WATER + 0.4)), kf = smooth(seg(ts, T_FUEL - 0.4, T_FUEL + 0.4)); const drainF = ts > T_GENON ? smooth(seg(ts, T_GENON, 50)) * 0.15 : 0;
        water.visible = kw > 0.001; water.scale.y = Math.max(0.001, kw * 5.8); water.position.y = -8 + Math.sin(ts * 2) * 0.02; fuel.visible = kf > 0.001; fuel.scale.y = Math.max(0.001, (kf - drainF) * 5.8); lblW.visible = P[4] > 7; lblF.visible = P[5] > 7; }
      { const k = easeOutBack(seg(ts, T_AQ - 0.25, T_AQ + 0.15), 2); aqua.visible = k > 0.001; aqua.scale.setScalar(Math.max(0.001, k)); if (aqua.visible) aqua.userData.update(t, smooth(seg(ts, T_FISH - 0.2, T_FISH + 0.3)) * (1 - smooth(seg(ts, 45.6, 46.2)))); }
      { const vis = P[7] > 14.9; GARD.visible = P[7] > -4.9; gardFloor.visible = vis; beds.forEach((b, i) => { const k = easeOutBack(seg(ts, 45.35 + i * 0.06, 45.6 + i * 0.06), 2); b.visible = k > 0.001; b.scale.set(1, 1.6 * Math.max(0.001, k), 1.6); b.userData.plants.forEach((p, j) => p.scale.setScalar(Math.max(0.001, easeOutBack(seg(ts, 45.55 + j * 0.02 + i * 0.05, 45.85 + j * 0.02 + i * 0.05), 2.5)))); });
        growL.forEach((l, i) => { l.visible = vis && ts > 45.45 + i * 0.08; l.userData.led.material.color.setHex(0xff70e0); }); gardL.intensity = vis && ts > 45.5 ? 10 : 0; }
      { const vis = P[8] > 29.9; FOOT.visible = vis || P[8] > 8.1; field.visible = ts > 46.1; field.scale.setScalar(Math.max(0.001, easeOutBack(seg(ts, 46.05, 46.35), 1.8))); footL.intensity = field.visible ? 9 : 0;
        ball.visible = ts > 46.2 && ts < T_END + 0.1; if (ball.visible) { if (ts < T_KICK) ball.position.set(18.9, -7.85, -2.25); else { const u = seg(ts, T_KICK, 47.42); const x = lerp(18.9, 28.6, u), y = -7.85 + Math.sin(u * Math.PI) * 1.2 + (ts > 47.42 ? 0 : 0); ball.position.set(x, ts > 47.42 ? -7.85 + Math.abs(Math.sin((ts - 47.42) * 8)) * 0.3 * Math.exp(-(ts - 47.42) * 2) : y, -2.25 + u * 0.3); ball.rotation.z = -u * 12; } } }
      // ---- explosion / rocket ----
      const E = expAt(ts); let age = -1;
      if (E) { const [t0, pos, sc, end] = E; age = ts - t0; mush.position.set(...pos); mush.scale.setScalar(sc); mush.userData.update(age, t, smooth(seg(ts, end - 0.45, end))); blastL.position.set(pos[0], pos[1] + 8 * sc, pos[2] + 10); blastL.intensity = age > 0 ? Math.exp(-age * 1.2) * 4000 * sc * sc * (t0 < 0 ? 0 : 1) * (V3(...camAt(t)[1]).distanceTo(V3(...camAt(t)[2])) > 45 ? 1 : 0.04) : 0;
        rocket.visible = age > -0.6 && age < 0 && t0 > 0; if (rocket.visible) { const u = (age + 0.6) / 0.6; rocket.position.set(pos[0] + 25 * sc * (1 - u), pos[1] + lerp(70 * sc + 6, 1.5 * sc, u), pos[2]); rocket.rotation.set(0, 0, -0.35); rocket.scale.setScalar(Math.max(0.25, sc * 0.8)); } }
      else { mush.visible = false; rocket.visible = false; blastL.intensity = 0; }
      // ---- wave train ----
      { let tr = null; for (const x of TRAINS) if (ts > x[0] && ts < x[1] + 0.35) tr = x; train.visible = !!tr;
        if (tr) { const xf = trainFront(tr, Math.min(ts, tr[1])); const op = ts > tr[1] ? 1 - seg(ts, tr[1], tr[1] + 0.35) : smooth(seg(ts, tr[0], tr[0] + 0.15)); train.position.set(xf - 2.6, 1.3, -2.5); train.scale.set(1, 1.08, 2.0); train.userData.update(t, op * (xf > XR + 6 ? 0 : 1)); }
        trainPuffs.forEach((s, i) => { const on = !!tr; s.visible = on; if (!on) return; const xf = trainFront(tr, Math.min(ts, tr[1])); const u = (t * 2.2 + hash(i)) % 1; const x = Math.max(XL - 6, xf - 3 - u * 14); s.position.set(x, 0.6 + hash(i * 3) * 1.6, -2.5 + (hash(i * 7) - 0.5) * 3); s.scale.setScalar(1.2 + u * 1.6); s.material.opacity = 0.7 * (1 - u) * (ts > tr[1] ? 1 - seg(ts, tr[1], tr[1] + 0.35) : 1); }); }
      // ---- dust puffs (digging, impacts) ----
      { let n = 0; const put = (x, y, z, sc, op, col = 0xc8b8a0) => { if (n >= dust.length) return; const s = dust[n++]; s.visible = true; s.position.set(x, y, z); s.scale.setScalar(sc); s.material.opacity = op; s.material.color.setHex(col); };
        const digI = ts > T_DIG0 && ts < T_DIG1 + 0.2 ? 0 : ts > T_DEEP0 && ts < T_DEEP1 + 0.2 ? 0 : ts > T_THRU0 && ts < T_THRU1 + 0.1 ? 0 : ts > T_I0 && ts < T_I1 + 0.1 ? 1 : ts > T_I1 && ts < T_C1 + 0.15 ? 2 : ts > 38.6 && ts < 39.6 ? 4 : ts > 41.0 && ts < 41.5 ? 3 : ts > 43.3 && ts < 43.9 ? 6 : ts > 44.95 && ts < 45.45 ? 7 : ts > 45.55 && ts < 46.05 ? 8 : -1;
        if (digI >= 0) { const d = P[digI]; const [a, b] = span(digI, d); const big = digI >= 2 ? 1.6 : 1; for (let i = 0; i < 12; i++) { const u = (t * 2.5 + hash(i)) % 1; const v = a + hash(i * 3) * (b - a); if (DIRS[digI][0]) put(d - u * 2.5 * big, v, -0.4 - hash(i * 5) * 4, (0.8 + u * 1.8) * big, 0.75 * (1 - u)); else put(v, -d + u * 2, -0.4 - hash(i * 5) * 4, (0.8 + u * 1.8) * big, 0.75 * (1 - u)); } if (digI === 5 && ts < 39.0) n = n; }
        if (ts > T_DOOR && ts < T_DOOR + 0.7) { const u = seg(ts, T_DOOR, T_DOOR + 0.7); for (let i = 0; i < 8; i++) put(DOOR1X + (i - 3.5) * 0.4, 0.3 + u * 0.4, -0.6 - hash(i) * 3.5, 0.8 + u * 1.5, 0.7 * (1 - u)); }
        if (ts > T_DOOR2 && ts < T_DOOR2 + 0.7) { const u = seg(ts, T_DOOR2, T_DOOR2 + 0.7); for (let i = 0; i < 8; i++) put(DOOR2X + (i - 3.5) * 0.4, 5.7 + u * 0.4, -0.6 - hash(i) * 3.5, 0.8 + u * 1.5, 0.7 * (1 - u)); }
        if (ts > T_HIT2 && ts < T_HIT2 + 1.2) { const u = seg(ts, T_HIT2, T_HIT2 + 1.2); for (let i = 0; i < 10; i++) put(DOOR1X - 1.5 - u * 3 - hash(i) * 3, 0.4 + hash(i * 3) * 2, -0.6 - hash(i * 5) * 3.8, 1.0 + u * 2.0, 0.85 * (1 - u), 0x8a7060); }
        if (ts > T_HIT1 && ts < T_HIT1 + 1.0) { const u = seg(ts, T_HIT1, T_HIT1 + 1.0); for (let i = 0; i < 10; i++) put(-7.5 - u * 2 - hash(i) * 2, 0.4 + hash(i * 3) * 2, -0.6 - hash(i * 5) * 3.8, 1.0 + u * 2.0, 0.8 * (1 - u), 0x9a8070); }
        for (let i = n; i < dust.length; i++) dust[i].visible = false; }
      // ---- smoke (charred hero, cave crater, dented door) ----
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= smoke.length) return; const s = smoke[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        if (ts > T_BOMB && ts < T_MORE) { for (let i = 0; i < 14; i++) { const u = ((ts - T_BOMB) * 0.5 + i / 14) % 1; put(V3(-38.5 + Math.sin(i * 2.3) * 2.5, 3.6 + u * 6, -2.5 + Math.cos(i * 1.7) * 2), 1.5 + u * 3, 0x3a3a3a, 0.75 * (1 - u) * (1 - seg(ts, 6.4, T_MORE))); }
          if (ts > 6.1 && ts < 6.7) { const u = seg(ts, 6.1, 6.7); hero.group.updateMatrixWorld(true); hero.head.localToWorld(tmp.set(0, 0.15, 0.4)); put(tmp.clone().add(V3(0, u * 0.4, u * 0.3)), 0.25 + u * 0.4, 0x2a2a2a, 0.8 * (1 - u)); } }
        if (ts > T_HIT2 + 0.2 && ts < T_INC) for (let i = 0; i < 6; i++) { const u = ((ts - T_HIT2) * 0.6 + i / 6) % 1; put(V3(DOOR1X - 0.6 + Math.sin(i * 2.1) * 0.2, 1.0 + u * 1.5, -0.7 - hash(i) * 3), 0.5 + u, 0x5a5a5a, 0.5 * (1 - u)); }
        if (ts > T_GENON && ts < 43.3) gens.forEach((g, gi) => { for (let i = 0; i < 4; i++) { const u = ((ts - T_GENON) * 1.2 + i / 4 + gi * 0.3) % 1; g.updateMatrixWorld(true); put(g.localToWorld(V3(-0.6, 2.05 + u * 1.0, -0.25)), 0.3 + u * 0.6, 0x6a6a6a, 0.5 * (1 - u)); } });
        for (let i = n; i < smoke.length; i++) smoke[i].visible = false; }
      // ---- rock chunks: digging spray, cave blast ----
      { let on = false; const digI = ts > T_DIG0 && ts < T_DIG1 ? 0 : ts > T_DEEP0 && ts < T_DEEP1 ? 0 : -1;
        if (digI === 0) { on = true; hero.group.updateMatrixWorld(true); pick.userData.head.getWorldPosition(tmp); for (let i = 0; i < NCH; i++) { const u = (ts * 3 + hash(i)) % 1; const v = V3(-1.5 - hash(i * 3) * 2.2, 1.4 + hash(i * 5) * 2.0, (hash(i * 7) - 0.5) * 1.0); m4.compose(V3(tmp.x + v.x * u, Math.max(0.1, tmp.y + v.y * u - 6 * u * u), -2.4 + v.z * u), qq.setFromEuler(new THREE.Euler(i + ts * 5, i * 2, 0)), V3(1, 1, 1).multiplyScalar(i < 30 ? 0.35 + hash(i * 9) * 0.3 : 0)); chunks.setMatrixAt(i, m4); } }
        if (ts > T_BOMB && ts < T_BOMB + 1.6) { on = true; const u = ts - T_BOMB; for (let i = 0; i < NCH; i++) { const a = -0.3 + hash(i * 3) * (Math.PI + 0.6); const sp = 6 + hash(i * 5) * 12; const x = -38.5 + Math.cos(a) * sp * u, y = 4.5 + Math.sin(a) * sp * u - 9.8 * u * u, z = -2.5 + (hash(i * 7) - 0.3) * 6 * u; m4.compose(V3(x, y, z), qq.setFromEuler(new THREE.Euler(i + u * 9, i * 2 + u * 7, 0)), V3(1, 1, 1).multiplyScalar(y > 0.3 && u < 1.25 ? 0.6 + hash(i * 9) * 1.2 : 0)); chunks.setMatrixAt(i, m4); } }
        chunks.visible = on; chunks.instanceMatrix.needsUpdate = true; }
      // ---- sparks at the door hit ----
      { const on = ts > T_HIT2 && ts < T_HIT2 + 0.8; sparks.visible = on; if (on) { const u = ts - T_HIT2; for (let i = 0; i < 40; i++) { const a = hash(i * 3) * 6.28; const sp = 3 + hash(i * 5) * 5; const x = DOOR1X - 0.55 - Math.abs(Math.cos(a)) * sp * u, y = 1.3 + Math.sin(a) * sp * u - 6 * u * u, z = -0.6 - hash(i * 7) * 3.8; m4.compose(V3(x, Math.max(0.05, y), z), qq.setFromEuler(new THREE.Euler(0, Math.PI / 2, a)), V3(1, 1, 1 + sp * 0.3).multiplyScalar(u < 0.6 + hash(i) * 0.2 ? 1 : 0)); sparks.setMatrixAt(i, m4); } sparks.instanceMatrix.needsUpdate = true; } }
      // ---- falling dust from the cavern ceiling during the quake ----
      { const on = (ts > T_W3 + 0.3 && ts < 31.2) || (ts > T_W4 + 0.25 && ts < 36.0); ceilDust.visible = on; if (on) { for (let i = 0; i < 60; i++) { const x = -2 + hash(i * 3) * 18; const top = archTop(x) - 0.1; const u = (t * (0.9 + hash(i) * 0.6) + hash(i * 5)) % 1; m4.compose(V3(x, top - u * (top - 6.1), -0.8 - hash(i * 7) * 3.8), qq.identity(), V3(1, 1, 1).multiplyScalar(0.6 + hash(i * 9))); ceilDust.setMatrixAt(i, m4); } ceilDust.instanceMatrix.needsUpdate = true; } }
      // ---- confetti finale ----
      { const on = ts > 47.45 && ts < 48.2 || ts > 49.0; confetti.visible = on; if (on) { const fin = ts > 49.0; const t0 = fin ? 49.0 : 47.45; const u = ts - t0; for (let i = 0; i < 160; i++) { let x, y, z, s;
            if (fin) { x = -40 + hash(i * 3) * 80 + Math.sin(u * 2 + i) * 2; y = 55 - u * (6 + hash(i) * 5) - hash(i * 5) * 15; z = 6 + hash(i * 7) * 10; s = 2.5; } else { x = 17 + (hash(i * 3) - 0.5) * 16; y = -3 - u * (2 + hash(i)) * 2 + 0.0; z = -0.5 - hash(i * 7) * 3; s = 0.35; }
            m4.compose(V3(x, y, z), qq.setFromEuler(new THREE.Euler(u * 5 + i, u * 3 + i * 2, i)), V3(s, s, s)); confetti.setMatrixAt(i, m4); } confetti.instanceMatrix.needsUpdate = true; } }
      // ---- antenna blink ----
      masts.forEach((m, i) => (m.userData.tip.material.emissiveIntensity = Math.sin(t * 4 + i) > 0 ? 2 : 0.2));
      // ---- characters ----
      heroUpdate(t, ts); friendsUpdate(t, ts);
      // ---- lights / grade ----
      const dark = ts > T_NOW + 0.3 && ts < T_GENON + 0.25 ? smooth(seg(ts, 36.4, 36.9)) * (1 - smooth(seg(ts, T_GENON, T_GENON + 0.25))) * (ts > 38.3 && ts < 41.3 ? 0.35 : 1) : 0;
      const ce = V3(...ctg); const dist = V3(...cpos).distanceTo(ce); const sz = clamp(dist * 0.55, 5, 75);
      sun.target.position.copy(ce); sun.position.copy(ce).addScaledVector(SUND, 120); Object.assign(sun.shadow.camera, { left: -sz, right: sz, top: sz, bottom: -sz, near: 1, far: 260 }); sun.shadow.camera.updateProjectionMatrix();
      sun.intensity = 2.4 * (1 - dark * 0.75); hemi.intensity = 1.0 * (1 - dark * 0.6); fill.intensity = 0.7 * (1 - dark * 0.7);
      grade.uniforms.time.value = t; grade.uniforms.dark.value = dark;
      let flash = 0; for (const [t0, , , end] of EXP) if (t0 > 0) flash = Math.max(flash, ts > t0 - 0.05 && ts < end ? Math.max(0, 1 - Math.abs(ts - t0 - 0.05) / 0.25) : 0);
      flash = Math.max(flash, ts > T_GENON && ts < T_GENON + 0.3 ? 0.35 * (1 - seg(ts, T_GENON, T_GENON + 0.3)) : 0);
      grade.uniforms.flash.value = Math.min(1, flash); grade.uniforms.flashCol.value.set(1, 0.97, 0.9);
      const glowSky = age > 0 && E && E[0] > 0 ? Math.exp(-age * 0.5) : 0; const alarm = ts < 2.4 ? 0.5 + 0.5 * Math.sin(t * 12) : 0;
      skyMat.uniforms.top.value.setHex(0x6aa6e0).lerp(new THREE.Color(0xd8a070), glowSky * 0.45); skyMat.uniforms.hor.value.setHex(0xd6e6f0).lerp(new THREE.Color(0xffc890), glowSky * 0.6 + alarm * 0.12); scene.fog.color.copy(skyMat.uniforms.hor.value);
      grade.uniforms.tint.value.set(1 + glowSky * 0.05 + alarm * 0.04 - dark * 0.2, 1 - dark * 0.15, 1 - glowSky * 0.05 + dark * 0.05);
      grade.uniforms.sat.value = 1.1 - dark * 0.3;
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = 0.004 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.08 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.012 + Math.sin(t * 0.37 + 1) * 0.01 + (t < 0.62 ? 0.04 * Math.sin(t * 9) : 0)); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      let shake = 0; for (const [t0, , sc] of EXP) if (t0 > 0 && ts > t0 && ts < t0 + 1.2) shake += wobble(ts, t0, 9, 3.5) * 0.25 * dist * 0.02 * (sc > 0.5 ? 1.6 : 1);
      shake += (ts > T_HIT1 && ts < T_HIT1 + 0.5 ? wobble(ts, T_HIT1, 8, 6) * 0.08 : 0) + (ts > T_HIT2 && ts < T_HIT2 + 0.6 ? wobble(ts, T_HIT2, 8, 5) * 0.1 : 0) + shakeCav * Math.sin(t * 43) * 0.06 + (ts > T_DOOR && ts < T_DOOR + 0.4 ? wobble(ts, T_DOOR, 8, 7) * 0.05 : 0) + (ts > T_DOOR2 && ts < T_DOOR2 + 0.4 ? wobble(ts, T_DOOR2, 8, 7) * 0.08 : 0) + (ts > T_TR3 && ts < 28.0 ? Math.sin(t * 47) * 0.12 : 0) + shakeTest * Math.sin(t * 41) * 0.04 + (ts > T_DIG0 && ts < T_DIG1 ? Math.sin(t * 60) * 0.02 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 8) vel.set(0, 0);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      composer.render();
      hud.draw(t, cam, { ts, hero, friends, P, yM, door1, door2, blds, gens, water, fuel, aqua, ball, train, TRAINS, trainFront, XL, XR, mush, E, B1F });
    },
  };
}
