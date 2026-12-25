// «Отказали тормоза» — стиль 4 (блочные персонажи): горный спуск, машина без тормозов, 9:16, 30 fps.
// Времена = времена озвучки (audio/brakes_voice.mp3). Дорога — кривая вдоль x с настоящим уклоном; машина едет по ней по таблице
// скорости (carX), камера задаётся в системе машины ('C'), дороги у машины ('R') или закреплённого места ('W' + время).
// Две ветки «а если…»: выключил зажигание → кювет (6,12–10,36) и рванул ручник → разворот (24,2–27,28); после каждой — VHS-перемотка.
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov" (в системе машины).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, noise1, canvasTex } from '../lib.js';
import { mixPose } from '../char3d.js';
import { BlockyChar, applyStyle4, STYLE4, block } from '../blocky.js';
import * as TX from '../tex.js';
import { BrakesHUD } from './brakes_hud.js';
import { V3, sm, RB, rb, CAR, GATE, makeCar, makeTruck, makeBarrier, makeSubSign } from './brakes_models.js';

export const DURATION = 37.6;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);

// ---------- ключевые времена ----------
const T_HIT = 0.2, T_PEDAL = 1.6, T_FALL = 2.82, T_HOLE = 3.34, T_ACC = 3.78, T_NOKEY = 5.1, T_KEY = 6.5, T_LOCK = 7.44, T_POWER = 8.34, T_FLY = 9.22, T_DITCH = 10.12, T_RW1 = 10.36, T_BACK1 = 10.6,
  T_HAZ = 10.94, T_PUMP = 11.7, T_XRAY = 13.32, T_FAILED = 15.42, T_G4 = 16.95, T_ENG = 17.64, T_G3 = 19.2, T_G2 = 19.98, T_G1 = 20.5, T_HB = 21.7, CLICKS = [22.42, 22.84, 23.24, 23.68],
  T_YANK = 24.92, T_SPIN = 25.35, T_RW2 = 27.26, T_BACK2 = 27.52, T_EDGE = 29.42, T_SNOW = 29.94, T_RAIL = 30.44, T_STOP = 32.15, T_FIN = 32.46, T_ALIVE = 34.82, T_SUB = 35.26;
// время мира: на перемотках — назад
const worldT = (t) => (t > T_RW1 && t < T_BACK1 ? lerp(T_RW1, 8.9, smooth(seg(t, T_RW1, T_BACK1))) : t > T_RW2 && t < T_BACK2 ? lerp(T_RW2, T_SPIN - 0.1, smooth(seg(t, T_RW2, T_BACK2))) : t);
const IF = (t) => (t > T_KEY - 0.2 && t < T_BACK1) || (t > 24.45 && t < T_BACK2); // ветки «а если»

// ---------- скорость (м/с) и путь ----------
const VK = [[0, 24], [2.6, 25], [T_ACC, 27], [5.0, 38], [16, 36], [17, 32], [18.7, 28], [19.3, 22], [20.0, 16], [20.6, 11.5], [22.4, 10.5], [24.3, 8.5], [27.5, 9.5], [29.4, 7.6], [30.4, 5.2], [31.3, 2.6], [T_STOP, 0], [60, 0]];
export const speedAt = (t) => { for (let i = 0; i < VK.length - 1; i++) if (t <= VK[i + 1][0]) return lerp(VK[i][1], VK[i + 1][1], smooth(seg(t, VK[i][0], VK[i + 1][0]))); return 0; };
const XT = [0]; for (let i = 1; i <= 38 * 120; i++) XT.push(XT[i - 1] + speedAt(i / 120) / 120);
const carX = (t) => { const f = clamp(t, 0, 37.9) * 120, i = Math.floor(f); return lerp(XT[i], XT[Math.min(i + 1, XT.length - 1)], f - i); };
const X_END = carX(37), X_DITCH0 = carX(9.2), X_EDGE = carX(29.3), X_SN0 = carX(29.8) + 2.2, X_SN1 = carX(30.42) + 1.2, X_RAIL = X_SN1 + 0.6;

// ---------- дорога ----------
const RX0 = -120, RX1 = Math.ceil(X_END + 330), RN = RX1 - RX0 + 1; const RY = new Float32Array(RN), RZ = new Float32Array(RN);
const slopeAt = (x) => lerp(0.32, 0.12, smooth(seg(x, carX(20), carX(28.5)))); // тангенс уклона: 18° → 7°
{ let y = 0; for (let i = 0; i < RN; i++) { const x = RX0 + i; RY[i] = y; y -= slopeAt(x); const k = smooth(seg(x, carX(28), carX(24.5))) + 0; const far = 1 - smooth(seg(x, carX(24), carX(28))); const near = smooth(seg(x, 0, 60)); RZ[i] = (13 * Math.sin((x - 20) / 44) * near) * far; } }
const samp = (A, x) => { const f = clamp(x - RX0, 0, RN - 2), i = Math.floor(f); return lerp(A[i], A[i + 1], f - i); };
const roadY = (x) => samp(RY, x), roadZ = (x) => samp(RZ, x), dZ = (x) => (roadZ(x + 1) - roadZ(x - 1)) / 2;
const roadP = (x, d, y = 0, out = new THREE.Vector3()) => { const k = dZ(x), n = Math.hypot(1, k); return out.set(x - k / n * d, roadY(x) + y, roadZ(x) + d / n); };
const HALF = 4.0;
// профиль местности поперёк дороги: слева склон вверх, справа обочина, кювет, обрыв
const lump = (x, d) => (noise1(x * 0.11 + 3.7 * Math.floor(d / 9)) * 0.5 + noise1(x * 0.05 + d * 0.13)) * 0.8;
const prof = (x, d) => { const a = Math.abs(d); if (a < HALF) return 0; let h = -0.05 * smooth((a - HALF) / 0.6);
  if (d < -6) h += (-d - 6) * 0.42 * smooth((-d - 6) / 6) + lump(x, d) * smooth((-d - 6) / 8);
  if (d > 5.4) { h -= 1.35 * Math.exp(-(((d - 7.9) / 1.35) ** 2)); if (d > 10) h -= (d - 10) * 0.3 * smooth((d - 10) / 6) - lump(x, d) * smooth((d - 10) / 8); } return h; };

// ---------- состояние машины ----------
function carState(ts) {
  let x = carX(ts), d = 1.95 + 0.12 * Math.sin(ts * 1.7), yaw = 0, pitch = 0, roll = 0, y = 0; const v = speedAt(ts) / 38;
  const hop = (t0, dur, h) => { const u = seg(ts, t0, t0 + dur); if (u > 0 && u < 1) { y += h * 4 * u * (1 - u); pitch += 0.12 * (0.5 - u); } };
  hop(0.62, 0.62, 0.62); if (ts > 1.24 && ts < 2) { y += Math.min(0, wobble(ts, 1.24, 4, 6) * -0.05); pitch += wobble(ts, 1.24, 4, 5) * 0.03; }
  { const e = (t) => 1.95 + 1.35 * smooth(seg(t, 3.85, 4.4)) * (1 - smooth(seg(t, 4.75, 5.4))) ; const s = e(ts); if (ts > 3.8 && ts < 5.5) { d = s + 0.1 * Math.sin(ts * 1.7); yaw -= (e(ts + 0.05) - e(ts - 0.05)) / 0.1 / 30; roll -= (e(ts + 0.1) - 2 * s + e(ts - 0.1)) / 0.01 * 0.004; } }
  if (ts > T_LOCK && ts < T_BACK1) { d += 0.25 * Math.sin((ts - T_LOCK) * 3) * seg(ts, T_LOCK, 8.5); }
  if (ts > 9.2 && ts < T_BACK1) { const u = seg(ts, 9.2, T_DITCH); x = X_DITCH0 + 21 * u; const d0 = d; d = lerp(d0, 7.5, smooth(u) * 0.35 + 0.65 * u * u); yaw = -0.42 * smooth(u * 1.6); const lift = u > 0.42 ? (u - 0.42) / 0.58 : 0; y = lift > 0 ? 1.7 * lift * (1 - lift) * 2.0 - 0.62 * lift * lift : 0; pitch = 0.16 * Math.sin(lift * Math.PI) - 0.62 * lift * lift; roll = 0.28 * lift;
    if (ts > T_DITCH) { y += Math.abs(wobble(ts, T_DITCH, 3, 7)) * 0.3; pitch += wobble(ts, T_DITCH, 3.4, 6) * 0.12; } }
  if (ts > T_SPIN && ts < T_BACK2) { const u = seg(ts, T_SPIN, 26.75); x = carX(T_SPIN) + 13.5 * (1 - (1 - u) ** 1.8); d = lerp(1.9, 0.1, smooth(u)); yaw = -1.62 * smoother(Math.min(1, u * 1.05)) ; roll = -0.13 * Math.sin(u * Math.PI) + wobble(ts, 26.7, 2.4, 4) * 0.06; }
  if (ts > 28.4) { const D = (t) => lerp(1.95, 3.62, smooth(seg(t, 28.7, T_EDGE + 0.1))) + 0.35 * smooth(seg(t, T_SNOW - 0.1, T_SNOW + 0.3)) + 0.33 * smooth(seg(t, T_RAIL - 0.15, T_RAIL + 0.03)); d = D(ts) + (ts < T_EDGE ? 0.12 * Math.sin(ts * 1.7) * (1 - seg(ts, 28.4, T_EDGE)) : 0); if (ts < T_STOP) yaw = -(D(ts + 0.05) - D(ts - 0.05)) / 0.1 / Math.max(5, speedAt(ts)); roll = wobble(ts, T_SNOW, 3, 5) * 0.04 + wobble(ts, T_RAIL, 5, 5) * 0.05; const k = seg(ts, T_EDGE, T_EDGE + 0.2) * (1 - seg(ts, 31, T_STOP)); y += k * 0.012 * Math.sin(ts * 47); }
  pitch += wobble(ts, T_STOP, 1.8, 4) * 0.03; for (const g of [T_G4, T_G3, T_G2, T_G1]) if (ts < 21.6) pitch -= wobble(ts, g, 1.7, 5) * 0.05;
  y += 0.006 * v * Math.sin(ts * 41); roll += 0.006 * v * Math.sin(ts * 23);
  return { x, d, yaw, pitch, roll, y };
}
const _e = new THREE.Euler(0, 0, 0, 'YZX');
function carMatrix(ts, out) { const s = carState(ts); const sp = Math.atan(slopeAt(s.x) / Math.hypot(1, dZ(s.x))); const hy = -Math.atan(dZ(s.x)); const cy = Math.cos(s.yaw), pit = -sp * cy, rol = -sp * Math.sin(s.yaw) * -1; // поперёк уклона машина кренится, а не клюёт
  _e.set(s.roll - rol, hy + s.yaw, pit + s.pitch, 'YZX'); return out.compose(roadP(s.x, s.d, s.y), new THREE.Quaternion().setFromEuler(_e), V3(1, 1, 1)); }
function roadMatrix(x, out) { return out.compose(roadP(x, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.atan(dZ(x)), 0)), V3(1, 1, 1)); }

// ---------- камера: [t, режим, pos, target, fov, 'whip'] ----------
const CK = [
  [0.0, 'C', [3.3, 1.72, 0.3], [-0.1, 1.3, -0.36], 38],
  [0.72, 'C', [2.9, 1.72, 0.05], [-0.2, 1.34, -0.42], 36],
  [1.02, 'R', [3.0, 2.3, 13.0], [0.5, 0.95, 1.4], 42, 'whip'],
  [1.45, 'R', [2.2, 2.3, 12.4], [0.7, 0.75, 1.6], 42],
  [1.68, 'C', [0.24, 0.86, 0.72], [0.37, 0.54, -0.42], 40, 'whip'],
  [2.75, 'C', [0.24, 0.84, 0.64], [0.38, 0.52, -0.42], 38],
  [3.2, 'C', [0.24, 0.84, 0.64], [0.4, 0.46, -0.42], 38],
  [3.42, 'C', [0.3, 1.0, 0.28], [0.42, 0.14, -0.42], 44, 'whip'],
  [3.8, 'C', [0.3, 0.96, 0.22], [0.42, 0.1, -0.42], 42],
  [4.02, 'C', [-8.2, 3.3, 0.9], [6, 0.9, -0.5], 46, 'whip'],
  [4.95, 'C', [-7.2, 2.9, 1.0], [6, 1.0, -0.4], 48],
  [5.16, 'C', [-0.36, 1.32, 0.5], [0.38, 0.95, -0.14], 40, 'whip'],
  [7.2, 'C', [-0.26, 1.26, 0.4], [0.38, 0.94, -0.13], 37],
  [7.4, 'C', [0.24, 1.92, 0.12], [0.13, 1.05, -0.43], 42, 'whip'],
  [8.25, 'C', [0.24, 1.86, 0.06], [0.13, 1.05, -0.43], 40],
  [8.5, 'C', [2.15, 1.85, -0.2], [-0.2, 1.27, -0.45], 36, 'whip'],
  [9.05, 'C', [2.0, 1.82, -0.25], [-0.2, 1.3, -0.45], 34],
  [9.28, 'D', [31, 2.4, 15.5], [0, 0.8, 0], 36, 'whip'],
  [10.36, 'D', [30, 2.0, 14.8], [0, 0.5, 0], 34],
  [10.6, 'C', [-0.42, 1.36, 0.66], [0.42, 0.98, 0.1], 38],
  [11.25, 'C', [-0.3, 1.3, 0.6], [0.42, 0.98, 0.1], 35],
  [11.5, 'C', [0.24, 0.86, 0.74], [0.37, 0.56, -0.42], 40, 'whip'],
  [13.15, 'C', [0.25, 0.84, 0.64], [0.38, 0.54, -0.42], 38],
  [13.5, 'C', [3.9, 3.9, 5.6], [0.0, 1.15, 0], 47, 'whip'],
  [15.25, 'C', [2.9, 3.9, 6.0], [0.0, 1.15, 0], 45],
  [15.5, 'C', [2.35, 1.8, 0.1], [-0.2, 1.32, -0.42], 34, 'whip'],
  [16.2, 'C', [2.2, 1.78, 0.05], [-0.2, 1.33, -0.42], 32],
  [16.45, 'C', [-0.42, 1.36, 0.88], [-0.06, 0.8, -0.04], 42, 'whip'],
  [17.45, 'C', [-0.36, 1.32, 0.82], [-0.06, 0.8, -0.04], 40],
  [17.72, 'C', [4.3, 2.5, 2.3], [1.1, 0.95, 0], 46, 'whip'],
  [18.6, 'C', [4.0, 2.35, 1.9], [1.2, 0.92, 0], 44],
  [18.85, 'C', [-0.42, 1.36, 0.88], [-0.06, 0.8, -0.04], 42, 'whip'],
  [20.75, 'C', [-0.34, 1.28, 0.8], [-0.06, 0.8, -0.04], 38],
  [21.1, 'C', [0.95, 1.7, 2.8], [-0.2, 1.02, -0.3], 44, 'whip'],
  [21.7, 'C', [0.7, 1.55, 2.3], [-0.2, 1.0, -0.25], 42],
  [22.2, 'C', [0.16, 1.2, 1.1], [-0.36, 0.78, 0], 42],
  [24.1, 'C', [0.1, 1.16, 1.0], [-0.36, 0.8, 0], 38],
  [24.45, 'C', [1.35, 1.75, 1.7], [-0.25, 1.1, -0.25], 44, 'whip'],
  [25.15, 'C', [1.25, 1.7, 1.55], [-0.25, 1.12, -0.25], 42],
  [25.42, 'S', [23, 5.6, 5.2], [0, 0.6, 0], 42, 'whip'],
  [27.26, 'S', [22, 4.8, 4.6], [0, 0.7, 0], 42],
  [27.52, 'R', [9.0, 3.5, 6.2], [0.4, 0.75, 2.0], 42],
  [28.75, 'R', [9.2, 3.5, 5.6], [0.6, 0.8, 1.9], 43],
  [29.4, 'R', [9.0, 3.5, 5.0], [0.9, 0.8, 3.2], 43],
  [30.0, 'R', [8.6, 3.3, 5.0], [1.0, 0.8, 3.9], 43],
  [30.6, 'R', [8.0, 2.8, 5.6], [1.0, 0.85, 4.1], 42],
  [32.2, 'R', [7.8, 2.5, 5.2], [0.8, 0.9, 4.1], 43],
  [32.55, 'R', [9.4, 1.9, 1.2], [3.5, 0.95, 2.2], 40, 'whip'],
  [34.7, 'R', [8.8, 1.8, 1.2], [3.5, 0.98, 2.2], 38],
  [35.15, 'R', [11.4, 1.9, 1.0], [3.3, 1.2, 1.32], 44],
  [36.15, 'R', [11.2, 1.9, 1.0], [3.3, 1.2, 1.32], 44],
  [36.42, 'R', [9.4, 1.7, 1.9], [2.6, 0.85, 3.1], 42, 'whip'],
  [37.6, 'R', [8.9, 1.6, 2.0], [2.6, 0.82, 3.1], 40],
];
const _mC = new THREE.Matrix4(), _mR = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Vector3();
// ключ → мировые точки на время ts: C — машина; R — дорога у машины; D — место у кювета, взгляд на машину; S — место разворота, взгляд на машину
function keyWorld(k, ts) { const [, mode, p, q, fov] = k; const M = mode === 'C' ? carMatrix(ts, _mC) : roadMatrix(mode === 'R' ? carState(ts).x : mode === 'D' ? X_DITCH0 : carX(T_SPIN), _mR);
  const P = mode === 'C' ? V3(...p).applyMatrix4(M) : V3(...p).applyMatrix4(M); if (mode === 'D' || mode === 'S') { P.y = roadP((mode === 'D' ? X_DITCH0 : carX(T_SPIN)) + p[0], p[2]).y + p[1] + (mode === 'D' ? prof(0, 12) * 0 : 0); const c = V3(q[0], q[1], q[2]).add(roadP(carState(ts).x, carState(ts).d, carState(ts).y)); return { P, T: c, fov }; }
  return { P, T: V3(...q).applyMatrix4(M), fov }; }
function camAt(t, ts) { let i = 0; while (i < CK.length - 2 && t > CK[i + 1][0]) i++; const a = CK[i], b = CK[i + 1]; const u = seg(t, a[0], b[0]); const k = b[5] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smooth(u);
  const A = keyWorld(a, ts), B = keyWorld(b, ts); return { P: A.P.lerp(B.P, k), T: A.T.lerp(B.T, k), fov: lerp(A.fov, B.fov, k), whip: b[5] === 'whip' ? u : 0, mode: k < 0.5 ? a[1] : b[1] }; }

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() }, rad: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; uniform float rad; varying vec2 vUv; void main(){ vec2 d = vUv - vec2(0.5, 0.52); float e = smoothstep(0.32, 0.72, length(d)); vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += min(texture2D(tDiffuse, clamp(vUv + vel*k - d*rad*e*(k+0.5), 0.001, 0.999)), vec4(8.0)); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0 }, sat: { value: 1.1 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, vhs: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, vhs; uniform vec2 res; uniform vec3 tint; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs * 0.06);
      c = mix(c, vec3(1.0), flash); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// IK двух звеньев (как в dog.js): upper/lower — суставы, цель и полюс — в мире
const _m4 = new THREE.Matrix4();
function ik2(upper, lower, l1, l2, target, pole, bend) {
  upper.parent.updateMatrixWorld(true); const inv = _m4.copy(upper.parent.matrixWorld).invert(); const T = target.clone().applyMatrix4(inv), P = pole.clone().applyMatrix4(inv), O = upper.position.clone();
  const dv = T.sub(O); let d = dv.length(); const n = dv.normalize(); d = clamp(d, Math.abs(l1 - l2) + 0.02, l1 + l2 - 0.003); const pp = P.sub(O); pp.sub(n.clone().multiplyScalar(pp.dot(n))); if (pp.lengthSq() < 1e-8) pp.set(0, 0, 1); pp.normalize();
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)); const u = n.clone().multiplyScalar(Math.cos(a)).add(pp.clone().multiplyScalar(Math.sin(a))); const E = u.clone().multiplyScalar(l1); const f = n.clone().multiplyScalar(d).sub(E).normalize();
  const Y = u.clone().negate(); const Z = f.clone().sub(u.clone().multiplyScalar(f.dot(u))); if (Z.lengthSq() < 1e-8) Z.copy(pp).negate(); Z.normalize(); if (bend < 0) Z.negate(); const X = new THREE.Vector3().crossVectors(Y, Z);
  upper.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); const ang = Math.acos(clamp(f.dot(u), -1, 1)); lower.rotation.set(bend > 0 ? -ang : ang, 0, 0);
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(STYLE4.skyHor, 80, 300);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.05, 2000), camPrev = cam.clone(); scene.add(cam);
  // ---------- небо, свет, горы, облака (едут вместе с машиной) ----------
  const far = new THREE.Group(); scene.add(far);
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color(STYLE4.skyTop) }, hor: { value: new THREE.Color(STYLE4.skyHor) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top, hor; varying vec3 vP; void main(){ float h = clamp(vP.y*1.5+0.1,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(h,0.7)),1.0); }' });
  far.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  { const cg = RB(1, 1, 1, 0.22, 2), r = rng(12), M = new THREE.Matrix4(), q = new THREE.Quaternion(); const list = [], mt = [];
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + r() * 0.2, R = 420 + r() * 160, x = Math.cos(a) * R, z = Math.sin(a) * R, y = 55 + r() * 110; for (let k = 0; k < 5; k++) { const s = 16 + r() * 18; list.push(M.clone().compose(V3(x + (k - 2) * 15 * Math.sin(a), y + r() * 7, z + (k - 2) * 15 * -Math.cos(a)), q.setFromEuler(new THREE.Euler(0, a, 0)), V3(s, s * 0.55, s))); } }
    const cl = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe8f2ff, emissiveIntensity: 0.8, roughness: 1, fog: false }), list.length); list.forEach((m, i) => cl.setMatrixAt(i, m)); cl.frustumCulled = false; far.add(cl);
    // блочные горы со снежными шапками: ступени из мягких кубов
    const cols = []; for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283 + (r() - 0.5) * 0.12; const R = 330 + r() * 150, h = 70 + r() * 90, w0 = 80 + r() * 50; const n = 6; for (let k = 0; k < n; k++) { const u = k / n, w = w0 * (1 - u * 0.88); mt.push(M.clone().compose(V3(Math.cos(a) * R + (r() - 0.5) * 8, -150 + h * (u * 1.5 + 0.3), Math.sin(a) * R + (r() - 0.5) * 8), q.setFromEuler(new THREE.Euler(0, a + r() * 0.5, 0)), V3(w, h * 0.42, w))); cols.push(k >= 4 ? 0xf7fbff : k === 3 ? 0xd2e2f2 : [0xa9c6e4, 0xa2c0e0, 0xb0cbe6][k]); } }
    const mo = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ roughness: 0.95, fog: false, emissive: 0xa8ccf0, emissiveIntensity: 0.8 }), mt.length); const c = new THREE.Color(); mt.forEach((m, i) => { mo.setMatrixAt(i, m); mo.setColorAt(i, c.setHex(cols[i])); }); mo.frustumCulled = false; far.add(mo); }
  scene.add(new THREE.HemisphereLight(0xe6f0ff, 0x7a7060, 1.25));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); scene.add(sun, sun.target); sun.castShadow = true; const SM = Q === 'final' ? 4096 : 2048; sun.shadow.mapSize.set(SM, SM); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 90 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; const sunDir = V3(0.42, 0.75, 0.62).normalize();
  const fill = new THREE.DirectionalLight(0xffeedd, 0.75); fill.position.set(1, 0.35, 0.7); scene.add(fill);
  const cabL = new THREE.PointLight(0xfff0d8, 1.4, 4, 1.4); scene.add(cabL);

  // ---------- дорога и местность ----------
  const asphT = canvasTex(1024, 1024, (g, w, h) => { const r = rng(5); g.fillStyle = '#5d6169'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.14)'; const s = 1 + r() * 3; g.fillRect(r() * w, r() * h, s, s); }
    g.fillStyle = '#f7f7f2'; for (const x of [0.035, 0.945]) g.fillRect(x * w, 0, w * 0.02, h); g.fillRect(w * 0.488, 0, w * 0.024, h * 0.55); });
  const roadM = new THREE.MeshStandardMaterial({ map: asphT, roughness: 0.9 });
  const groundT = canvasTex(512, 512, (g, w, h) => { const r = rng(8); g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 7000; i++) { g.fillStyle = ['#ffffff', '#c6c6c6', '#f2f2f2', '#b4b4b4'][i % 4]; g.globalAlpha = 0.5; g.fillRect(r() * w, r() * h, 2, 4 + r() * 6); } g.globalAlpha = 1; });
  const groundM = new THREE.MeshStandardMaterial({ map: groundT, vertexColors: true, roughness: 0.95 });
  const DL = [-75, -60, -48, -38, -30, -24, -19, -15, -12, -9.5, -7.5, -6, -5, -4.4, -3.95], DR = [3.95, 4.4, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.7, 11, 13, 16, 20, 26, 34, 45, 60, 80];
  const gc = { g1: new THREE.Color(0x6ca544), g2: new THREE.Color(0x4f8a34), sn: new THREE.Color(0xf4f9ff), gr: new THREE.Color(0xb39a78), di: new THREE.Color(0x9a7448) }; const snowK = (x, d) => smooth((noise1(x * 0.09 + Math.floor(d / 7) * 5.3) * 0.6 + noise1(x * 0.23 + d * 0.31) * 0.5 - 0.32) * 5) * smooth((Math.abs(d) - 6) / 3);
  const strip = (x0, x1, ds, mat, isRoad) => { const pos = [], uv = [], col = [], idx = []; const n = ds.length; const c = new THREE.Color(); let rows = 0;
    for (let x = x0; x <= x1; x += 2, rows++) for (const d of ds) { roadP(x, d, isRoad ? 0.0 : prof(x, d), _p); pos.push(_p.x, _p.y, _p.z); if (isRoad) uv.push((d + HALF) / (2 * HALF), x / 12); else { uv.push(d / 3.5, x / 3.5); c.lerpColors(gc.g1, gc.g2, clamp(noise1(x * 0.13 + d * 0.2) * 0.5 + 0.5)); const a = Math.abs(d); if (a < 5.6) c.lerp(gc.gr, 1 - smooth((a - 4.9) / 0.6)); if (d > 6.4 && d < 9.4) c.lerp(gc.di, 0.55); c.lerp(gc.sn, snowK(x, d)); col.push(c.r, c.g, c.b); } }
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (!isRoad) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m; };
  for (let x = RX0; x < RX1 - 2; x += 80) { const e = Math.min(RX1 - 1, x + 80); strip(x, e, [-4, -2, 0, 2, 4], roadM, true); strip(x, e, DL, groundM); strip(x, e, DR, groundM); }

  // ---------- окно экземпляров: рисуем только то, что рядом с машиной (матрицы отсортированы по x) ----------
  const WIN = []; const windowed = (geo, mat, items, opt = {}) => { items.sort((a, b) => a.x - b.x); const N = items.length; const all = new Float32Array(N * 16), cols = new Float32Array(N * 3), xs = items.map((i) => i.x); const c = new THREE.Color(); items.forEach((it, i) => { it.m.toArray(all, i * 16); c.set(it.c ?? 0xffffff); cols.set([c.r, c.g, c.b], i * 3); });
    const { back = 60, ahead = 230, cast = true } = opt; let cap = 1; for (let i = 0, j = 0; i < N; i++) { while (j < N && xs[j] < xs[i] + back + ahead) j++; cap = Math.max(cap, j - i); } const im = new THREE.InstancedMesh(geo, mat, cap); im.setColorAt(0, c); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); im.frustumCulled = false; im.castShadow = cast; im.receiveShadow = true; scene.add(im); WIN.push({ im, all, cols, xs, back, ahead }); return im; };
  const lowB = (xs, v) => { let a = 0, b = xs.length; while (a < b) { const m = (a + b) >> 1; if (xs[m] < v) a = m + 1; else b = m; } return a; };
  const updWin = (x, dir) => { for (const w of WIN) { const i0 = lowB(w.xs, x - w.back), i1 = lowB(w.xs, x + w.ahead); w.im.count = Math.min(i1 - i0, w.im.instanceMatrix.count); w.im.instanceMatrix.array.set(w.all.subarray(i0 * 16, (i0 + w.im.count) * 16)); w.im.instanceColor.array.set(w.cols.subarray(i0 * 3, (i0 + w.im.count) * 3)); w.im.instanceMatrix.needsUpdate = w.im.instanceColor.needsUpdate = true; } };
  const inst = (x, d, y, s, ry, c, rx = 0) => ({ x, c, m: new THREE.Matrix4().compose(roadP(x, d, prof(x, d) + y), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), Array.isArray(s) ? V3(...s) : V3(s, s, s)) });
  const r = rng(77); const cubes = [], trunks = [], blades = [], posts = [], bands = []; const greens = [0x3f8f3a, 0x4a9c3f, 0x35803a, 0x58a845];
  const tree = (x, d, h) => { const a = r() * 3, g = greens[Math.floor(r() * 4)], snowy = r() < 0.45; trunks.push(inst(x, d, h * 0.2, [h * 0.07, h * 0.5, h * 0.07], a, 0x7a5030));
    if (r() < 0.6) { for (let k = 0; k < 4; k++) { const w = h * (0.42 - k * 0.09); const cc = new THREE.Color(g).offsetHSL(0, 0, k * 0.018); cubes.push(inst(x, d, h * (0.32 + k * 0.2), [w, h * 0.19, w], a + k * 0.35, snowy && k === 3 ? 0xf6fbff : cc)); if (snowy && k < 3) cubes.push(inst(x, d, h * (0.41 + k * 0.2), [w * 0.86, h * 0.035, w * 0.86], a + k * 0.35, 0xf6fbff)); } } // ель-ступеньки
    else { const s = h * 0.36; cubes.push(inst(x, d, h * 0.62, s, a, g)); for (let k = 0; k < 4; k++) { const b = a + k * 1.57 + r() * 0.4, cc = new THREE.Color(g).offsetHSL(0, 0, (r() - 0.5) * 0.06); const it = inst(x, d, h * (0.52 + r() * 0.24), s * (0.55 + r() * 0.15), a, cc); it.m.elements[12] += Math.cos(b) * s * 0.5; it.m.elements[14] += Math.sin(b) * s * 0.5; cubes.push(it); } cubes.push(inst(x, d, h * 0.82, s * 0.6, a, snowy ? 0xf6fbff : g)); } };
  for (let x = RX0 + 5; x < RX1 - 40; x += 2.6) { const d = -10 - Math.pow(r(), 1.3) * 34; tree(x + r() * 2, d, 4.2 + r() * 3.4); if (r() < 0.55 && !(x > X_DITCH0 - 10 && x < X_DITCH0 + 60)) tree(x + r() * 2, 17 + r() * 34, 4 + r() * 3); }
  for (let x = RX0; x < RX1 - 40; x += 1.7) { const L = r() < 0.62 || (x > X_DITCH0 - 12 && x < X_DITCH0 + 60) || x > X_EDGE - 30, d = L ? -7 - r() * 4 : 10.5 + r() * 6; const s = 0.35 + r() * 0.5; const q = r(); const c = q < 0.45 ? greens[Math.floor(r() * 4)] : q < 0.75 ? 0x9aa0a8 : 0xf4f9ff; cubes.push(inst(x, d, s * 0.3, [s * 1.2, s, s], r() * 3, c)); if (q < 0.6) cubes.push(inst(x + 0.4, d + 0.3, s * 0.2, s * 0.6, r() * 3, c)); }
  // снежный вал слева вдоль дороги (местами)
  for (let x = RX0; x < RX1 - 40; x += 0.62) if (noise1(x * 0.045 + 9) > 0.05) { const s = 0.5 + r() * 0.45; cubes.push(inst(x, -5.5 - r() * 0.5, s * 0.16, [s * 1.3, s * 0.8, s * 1.1], r() * 3, r() < 0.7 ? 0xf7fbff : 0xe2eefa)); }
  for (let x = RX0 + 2; x < RX1 - 40; x += 12) for (const d of [-4.7, 4.75]) { if (d > 0 && ((x > X_EDGE - 6) || (x > X_DITCH0 - 2 && x < X_DITCH0 + 26))) continue; posts.push(inst(x, d, 0.45, [0.13, 0.95, 0.13], 0, 0xf7f7f2)); bands.push(inst(x, d, 0.68, [0.145, 0.2, 0.145], 0, 0x1d2026)); bands.push(inst(x, d, 0.68, [0.155, 0.1, 0.07], 0, 0xff3a22)); }
  for (let x = RX0; x < RX1 - 40; x += 0.012) { const L = r() < 0.55; const a = Math.pow(r(), 1.6); const d = L ? -4.9 - a * 9 : 5.0 + a * 9; if (!L && d < 5.3 && x > X_EDGE - 4) continue; if (snowK(x, d) > 0.35) continue; blades.push(inst(x, d, -0.01, [1.5, 0.09 + r() * 0.13, 1.5], r() * 6.28, new THREE.Color([0x7fb84a, 0x6aa53e, 0x94c65a, 0x5c9438][Math.floor(r() * 4)]), (r() - 0.5) * 0.5)); }
  const unit = RB(1, 1, 1, 0.17, 2); const vm = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 0.75, ...o });
  windowed(unit, vm(), cubes); windowed(unit, vm({ roughness: 0.9 }), trunks); windowed(unit, vm({ roughness: 0.5 }), posts, { cast: true }); windowed(unit, vm({ roughness: 0.4 }), bands, { cast: false });
  const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.02, 0, 0, 0.02, 0, 0, 0.0, 1.0, 0.05], 3)); bladeG.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 1]); windowed(bladeG, vm({ roughness: 0.9 }), blades, { back: 30, ahead: 60, cast: false });

  // ---------- финальный участок: отбойник и сугроб ----------
  const railM = new THREE.MeshStandardMaterial({ color: 0xc3cad2, roughness: 0.35, metalness: 0.4 }), stripeM = sm(0xe8281e), RAIL_D = 5.42; const railG = new THREE.Group(); scene.add(railG);
  const RL = 2.0; for (let i = 0; i < 22; i++) { const x = X_RAIL + i * RL; const a = roadP(x, RAIL_D, 0.66), b = roadP(x + RL, RAIL_D, 0.66); const g = new THREE.Group(); g.position.copy(a).add(b).multiplyScalar(0.5); g.quaternion.setFromUnitVectors(V3(1, 0, 0), b.clone().sub(a).normalize()); railG.add(g); rb(g, RL + 0.05, 0.34, 0.07, railM, 0, 0, 0, 0.03); rb(g, RL + 0.05, 0.1, 0.1, railM, 0, 0.09, -0.03, 0.04); rb(g, RL + 0.05, 0.1, 0.1, railM, 0, -0.09, -0.03, 0.04); if (i % 2 === 0) rb(g, 0.3, 0.09, 0.03, stripeM, 0, 0, -0.045, 0.01); rb(railG, 0.13, 0.95, 0.13, railM, a.x, a.y - 0.24, a.z + 0.1, 0.03); }
  const SNOW = []; { const q = rng(31); for (let x = X_SN0 - 1.0; x < X_SN1; x += 0.2) for (let k = 0; k < 7; k++) { const row = k % 4, up = k >= 4 ? 1 : 0; const s = 0.42 + q() * 0.28; SNOW.push({ x: x + q() * 0.2, d: 4.75 + row * 0.42 + (up ? 0.3 : 0) + (q() - 0.5) * 0.2, y: (up ? 0.52 : 0.12) + q() * 0.1, s, r: q() * 3, h: q(), h2: q() }); } }
  const snowI = new THREE.InstancedMesh(unit, new THREE.MeshStandardMaterial({ color: 0xe4eef8, roughness: 0.85 }), SNOW.length); snowI.frustumCulled = false; snowI.castShadow = snowI.receiveShadow = true; scene.add(snowI);
  for (const s of SNOW) { let t = 29.2; while (t < 31.2 && carX(t) + 2.15 < s.x) t += 0.01; s.t = t; s.hit = s.d < carState(t).d + 1.5; }

  // ---------- машина, грузовик, барьер, знак ----------
  const car = makeCar(); scene.add(car); const U = car.userData; const truck = makeTruck(); scene.add(truck); const barrier = makeBarrier(); scene.add(barrier); const BX = carX(T_HIT) + 2.25; barrier.position.copy(roadP(BX, 1.9)); barrier.rotation.y = -Math.atan(dZ(BX));
  const subSign = makeSubSign(); { const x = X_END + 3.0; subSign.scale.setScalar(0.82); subSign.position.copy(roadP(x, 0.55)); subSign.rotation.y = -Math.atan(dZ(x)) + 0.03; } scene.add(subSign); const signY = subSign.position.y;
  // частицы: мягкие кубики (дым, пыль, снег, искры, щепки) — положение считается от времени рождения
  const mkI = (n, mat, cast = false) => { const m = new THREE.InstancedMesh(unit, mat, n); m.frustumCulled = false; m.castShadow = cast; scene.add(m); return m; };
  const smoke = mkI(120, new THREE.MeshStandardMaterial({ color: 0xf1f1ee, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.12 })), dust = mkI(90, new THREE.MeshStandardMaterial({ color: 0xb79a72, roughness: 1 })), sparks = mkI(120, new THREE.MeshBasicMaterial({ color: 0xffc040, toneMapped: false })), snowP = mkI(110, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, emissive: 0xd8e8fa, emissiveIntensity: 0.2 }), true), chips = mkI(70, sm(0xd89a58), true), dirt = mkI(70, sm(0x7a5230, { roughness: 1 }), true);
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.1, 0.16), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 150); confetti.frustumCulled = false; { const c = new THREE.Color(), cc = [0xffd21f, 0xe8302a, 0x3a8ae8, 0x3ac86a, 0xff7ad8]; for (let i = 0; i < 150; i++) confetti.setColorAt(i, c.setHex(cc[i % 5])); } scene.add(confetti);
  // следы юза при развороте
  const skids = []; { const m = new THREE.MeshBasicMaterial({ color: 0x24262b, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }); const M = new THREE.Matrix4(); for (const [wx, wz] of [[1.36, -0.87], [1.36, 0.87], [-1.34, -0.87], [-1.34, 0.87]]) { const pos = [], idx = []; let pr = null; const N = 60; for (let i = 0; i <= N; i++) { const t = lerp(T_SPIN, 26.8, i / N); carMatrix(t, M); const p = V3(wx, 0, wz).applyMatrix4(M); const s = carState(t); p.y = roadY(s.x + (p.x - roadP(s.x, s.d).x)) + 0.03; const dir = pr ? p.clone().sub(pr).setY(0).normalize() : V3(1, 0, 0); const n = V3(-dir.z, 0, dir.x).multiplyScalar(0.12); pos.push(p.x - n.x, p.y, p.z - n.z, p.x + n.x, p.y, p.z + n.z); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); pr = p; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial().copy(m)); o.material.side = THREE.DoubleSide; o.frustumCulled = false; scene.add(o); skids.push(o); } }

  // ---------- герой (как на картинке пользователя) ----------
  const hero = new BlockyChar({ eyeStyle: 'square', top: 'tee', neck: 0.015, coat: '#1d9e94', cuff: '#1d9e94', pants: '#2c4a78', shoes: '#f2efe6', sole: '#c9442e', hair: '#7a4520', hairStyle: 'slab', browColor: '#5a3418', eyeColor: '#2f9a3c', skin: '#f2c49b' });
  const HS = 0.74; hero.group.scale.setScalar(HS); hero.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); car.add(hero.group);

  // ---------- пост-обработка ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 }); const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.16, 0.5, 0.9); composer.addPass(bloom); const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade); const hud = new BrakesHUD(renderer, W, Hh, DURATION);
  applyStyle4({ scene, renderer, composer, grade, bloom, W, H: Hh, hud, skipCubify: [car, truck, barrier, far, subSign] });

  // ---------- позы героя ----------
  const BROW = { angry: 'worried', worried: 'angry' }; const setFace = (f) => hero.setFace({ ...f, brow: BROW[f.brow] || f.brow }); // у квадратного лица (eyeStyle square) наклон бровей в blocky.js зеркальный
  const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), tmpM = new THREE.Matrix4(), one = V3(1, 1, 1), eu = new THREE.Euler();
  const cw = (v) => car.localToWorld(v.clone()), cdir = (x, y, z) => V3(x, y, z).transformDirection(car.matrixWorld);
  const arm = (i, tl, pole = [-0.3, -1, 0]) => { const A = hero.arms[i]; const sh = A.getWorldPosition(new THREE.Vector3()); ik2(A, hero.elbows[i], 0.33, 0.33, cw(tl), sh.add(cdir(pole[0], pole[1], pole[2] + (i === 0 ? 0.55 : -0.55)).multiplyScalar(1)), 1); };
  const leg = (i, tl, pitch) => { const L = hero.legs[i]; const hp = L.getWorldPosition(new THREE.Vector3()); ik2(L, hero.knees[i], 0.46, 0.44, cw(tl), hp.add(cdir(0.35, 1, 0)), -1); hero.knees[i].getWorldQuaternion(_qa).invert(); hero.group.getWorldQuaternion(_qb); hero.feet[i].quaternion.copy(_qa.multiply(_qb)).multiply(new THREE.Quaternion().setFromEuler(eu.set(-pitch, 0, 0))); };
  // рукоятка руля при повороте st (угол против часовой для водителя), th — место хвата
  const grip = (th, st) => { const a = CAR.wheelA, R = CAR.wheelR, c = Math.cos(th + st) * R, s = Math.sin(th + st) * R; return CAR.wheelC.clone().add(V3(Math.sin(a) * s, Math.cos(a) * s, c)).add(V3(-0.045, 0.0, 0)); };
  // лодыжка для стопы, упёртой в педаль k при угле рычага θ
  const padPos = (k, th) => { const v = V3(-0.215, -0.345, 0).applyAxisAngle(V3(0, 0, 1), th); return CAR.hinge.clone().add(v).setZ(CAR.pedals[k]); };
  const ankle = (k, th, pitch, gap = 0) => { const p = padPos(k, th); const lx = 0.14 * HS, ly = -0.135 * HS; const c = Math.cos(pitch), s = Math.sin(pitch); return p.sub(V3(lx * c - ly * s, lx * s + ly * c, 0)).add(V3(-0.04 - gap, 0.02, 0)); };
  let PEDTH = 0; // угол тормозной педали (для кадра)
  const pressK = (t, list, down = 0.09, up = 0.14) => { let k = 0; for (const t0 of list) k = Math.max(k, smooth(seg(t, t0 - down, t0)) * (1 - smooth(seg(t, t0 + 0.05, t0 + 0.05 + up)))); return k; };
  const PUMPS = []; for (let x = 11.72; x < 15.3; x += 0.27) PUMPS.push(x);

  function heroDrive(ts) {
    hero.group.rotation.set(0, Math.PI / 2, 0); hero.group.position.set(CAR.hip.x, CAR.hip.y - 0.98 * HS, CAR.hip.z);
    const v = speedAt(ts) / 38, shake = Math.sin(ts * 37) * 0.012 * v; let spine = [-0.04 + shake, 0, 0], head = [0.02, 0, 0], f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; let st = Math.sin(ts * 5) * 0.12, hop = 0;
    let hr = null, hl = null, footK = 'gas', footTh = 0.05, footGap = 0, footPos = null, gripR = 0.25, gripL = Math.PI - 0.25; let pr = [-0.3, -1, 0], pl = [-0.3, -1, 0];
    PEDTH = 0; let drop = 0;
    if (ts < T_PEDAL - 0.3) { const u = seg(ts, 0.62, 1.24); hop = u > 0 && u < 1 ? 0.06 * Math.sin(u * Math.PI) : 0; spine = [-0.12 + shake, 0, 0]; head = [-0.05, 0.08 * Math.sin(ts * 9), 0.06 * Math.sin(ts * 7)]; st = Math.sin(ts * 9) * 0.3; if (ts > 0.62 && ts < 1.24) f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
    else if (ts < 5.0) { // педаль: два упругих нажатия, потом провал
      footK = 'brake'; const k = pressK(ts, [1.75, 2.14, 2.5]); let th = 0.2 * k; if (ts > T_FALL - 0.06) th = 0.42 * easeIn(seg(ts, T_FALL - 0.06, T_FALL + 0.22)); drop = easeIn(seg(ts, T_HOLE - 0.12, T_HOLE + 0.04)); PEDTH = th; footTh = th; spine = [0.12 * k + (ts > T_FALL ? -0.1 : 0), 0, 0]; f = { eyes: 'wide', mouth: ts > T_FALL ? 'scream' : 'grin', brow: ts > T_FALL ? 'up' : 'angry' }; if (ts > 3.8 && ts < 5) st = -(carState(ts + 0.12).d - carState(ts - 0.12).d) * 1.1; if (ts > 3.9) { drop = 0; PEDTH = footTh = 0.42; } }
    else if (ts < T_LOCK - 0.06) { // тянется к ключу: сначала «не глуши», потом (ветка «если») выключает
      footK = 'brake'; footTh = PEDTH = 0.42; const k = smooth(seg(ts, 5.1, 5.45)) * (1 - smooth(seg(ts, 5.62, 5.85))) * 0.72 + smooth(seg(ts, 6.12, T_KEY - 0.05)); const rest = grip(0.25, st); const tgt = CAR.key.clone().add(V3(-0.135, 0.0, 0.0)); hr = rest.lerp(tgt, Math.min(1, k)); hr.x -= 0.05 * Math.sin(Math.min(1, k) * Math.PI); spine = [0.32 * Math.min(1, k), -0.12 * k, 0]; head = [0.1 * Math.min(1, k), -0.35 * Math.min(1, k), 0]; f = { eyes: 'open', mouth: 'open', brow: 'worried' }; }
    else if (ts < T_BACK1) { // руль заблокирован: рвёт руль изо всех сил, а он стоит
      footK = 'brake'; footTh = PEDTH = 0.42; st = 0.03 * Math.sin(ts * 30); const h = Math.sin(ts * 11); spine = [0.05 + 0.05 * Math.abs(h), 0, 0.12 * h]; head = [0.1, 0, 0.14 * h]; f = { eyes: ts > T_POWER && ts < 9.0 ? 'squeeze' : 'wide', mouth: ts > T_POWER ? 'grin' : 'scream', brow: ts > T_POWER ? 'angry' : 'up' }; if (ts > 9.1) f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; if (ts > T_DITCH) f = { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' }; }
    else if (ts < 11.45) { // аварийка
      footK = 'brake'; footTh = PEDTH = 0.05; const k = smooth(seg(ts, 10.62, T_HAZ - 0.06)) * (1 - smooth(seg(ts, 11.12, 11.4))); const push = pressK(ts, [T_HAZ], 0.06, 0.12); const rest = grip(0.25, st); hr = rest.lerp(CAR.haz.clone().add(V3(-0.155 + 0.03 * push, 0.0, 0.0)), k); hr.x -= 0.06 * Math.sin(k * Math.PI); spine = [0.4 * k, 0.12 * k, 0]; head = [0, -0.45 * k, 0]; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    else if (ts < 15.42) { // качает педаль
      footK = 'brake'; const k = pressK(ts, PUMPS, 0.08, 0.1); footTh = PEDTH = lerp(0.42, 0.22, smooth(seg(ts, 12.6, 14.2))) * k; spine = [0.06 + 0.07 * k, 0, 0]; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    else if (ts < 16.3) { footK = 'brake'; footTh = PEDTH = 0.42; const s = Math.sin((ts - 15.5) * 9) * (1 - seg(ts, 15.9, 16.3)); head = [0, 0.28 * s, 0]; f = { eyes: ts < 15.95 ? 'squeeze' : 'open', mouth: ts < 15.95 ? 'scream' : 'o', brow: 'worried' }; if (ts > 15.95) head = [0.12, -0.3, 0]; }
    else if (ts < 20.95) { // передачи: сцепление + рычаг
      footK = 'brake'; footTh = 0.05; const k = smooth(seg(ts, 16.35, 16.65)) * (1 - smooth(seg(ts, 20.8, 21.05))); const kn = car.worldToLocal(U.knob.getWorldPosition(new THREE.Vector3())); hr = grip(0.25, st).lerp(kn.add(V3(-0.02, 0.06, 0)), k); spine = [0.14 * k, 0, 0]; head = [0.16, -0.3, 0]; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; pr = [-0.6, -0.5, 0.2]; }
    else if (ts < 27.52) { // ручник: плавно по щелчку; ветка «если» — рывок
      footTh = 0.05; footK = 'brake'; const k = smooth(seg(ts, 21.3, 21.75)); const kn = car.worldToLocal(U.hb.localToWorld(V3(CAR.hbL - 0.11, 0.012, 0))); hr = grip(0.25, st).lerp(kn, k); pr = [-1, -0.25, 0.5]; head = [0.15, -0.25, 0]; f = { eyes: 'half', mouth: 'smile', brow: 'angry' }; if (ts > 24.3) { f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; if (ts > T_YANK) f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; } if (ts > T_YANK) { const y = seg(ts, T_YANK, T_YANK + 0.12); spine = [-0.1 * y, 0, 0.1 * y]; head = [-0.1, 0.1 * Math.sin(ts * 12), 0.12 * Math.sin(ts * 10)]; } if (ts > 26.9) f = { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' }; }
    else { footTh = 0.05; footK = 'brake'; hr = null; st = ts < T_RAIL ? -0.45 * smooth(seg(ts, 28.55, 28.9)) : -0.15; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; head = [0.02, -0.25 * smooth(seg(ts, 28.6, 28.9)), 0]; if (ts > T_SNOW) { f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; head[2] = 0.08 * Math.sin(ts * 21); spine[2] = 0.04 * Math.sin(ts * 21); } if (ts > 31.7) { f = { eyes: 'wide', mouth: 'o', brow: 'up' }; head[2] = spine[2] = 0; } }
    { const s = clamp(PEDTH / 0.42) * 0.07; hero.group.position.x += s + 0.1 * drop; hero.group.position.y += hop - 0.17 * drop; } hero.pose({ spine, head }); setFace(f); U.steer.rotation.z = st; U.front.forEach((w) => (w.rotation.y = clamp(st * 0.6, -0.4, 0.4)));
    U.ped.brake.rotation.z = PEDTH; U.ped.brake.position.y = CAR.hinge.y - 0.3 * drop; U.ped.brake.visible = drop < 0.45; U.ped.gas.rotation.z = 0; const clK = ts > 16 && ts < 21 ? pressK(ts, [T_G4, T_G3, T_G2, T_G1], 0.16, 0.16) : 0; U.ped.clutch.rotation.z = 0.35 * clK;
    car.updateMatrixWorld(true);
    arm(0, hr || grip(gripR, st), hr ? pr : undefined); arm(1, grip(gripL, st));
    const pit = 0.97 + footTh; let fr = ankle(footK, footTh, pit, footK === 'brake' ? 0 : 0.01); fr.z += 0.0; if (drop > 0) { fr = fr.lerp(V3(0.36, 0.115, CAR.pedals.brake), drop); } leg(0, fr, lerp(pit, 0.12, drop)); if (clK > 0.01 || (ts > 16 && ts < 21)) leg(1, ankle('clutch', 0.35 * clK, 0.97 + 0.35 * clK), 0.97 + 0.35 * clK); else leg(1, V3(0.3, CAR.floor + 0.1, -0.66), 0.12);
    return { drop };
  }
  function heroFinal(ts) { // стоит перед машиной
    const x = X_END + 3.55, d = 2.25; const p = roadP(x, d), j = ts > T_ALIVE - 0.05 && ts < T_SUB - 0.05 ? Math.abs(Math.sin((ts - T_ALIVE) * 7.5)) * 0.18 : 0; hero.group.position.copy(p).add(V3(0, j, 0)); hero.group.rotation.set(0, Math.PI / 2 + 0.08, 0);
    let po = {}, f = { eyes: 'open', mouth: 'grin', brow: 'up' };
    if (ts < 33.0) { const k = easeOutBack(seg(ts, 32.55, 32.85), 1.5); po = { armR: [2.75 * k, -0.35 * k, 0], armL: [2.75 * k, -0.35 * k, 0], elbowR: 0.3, elbowL: 0.3, head: [-0.12, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    else if (ts < 34.0) { const k = smooth(seg(ts, 33.0, 33.25)); po = mixPose({ armR: [2.75, -0.35, 0], armL: [2.75, -0.35, 0], elbowR: 0.3, elbowL: 0.3 }, { armR: [0.35, 0.75, 0], elbowR: 1.75, armL: [0.35, 0.75, 0], elbowL: 1.75, head: [-0.08, 0.1 * Math.sin(ts * 6), 0], spine: [-0.08, 0, 0] }, k); f = { eyes: 'half', mouth: 'grin', brow: 'up' }; }
    else if (ts < T_ALIVE) { const w = Math.sin(ts * 14) * 0.12; const k = smooth(seg(ts, 34.0, 34.25)); po = { armR: [2.15 * k, -0.1 + w, 0.35], elbowR: 1.35, armL: [0.1, 0.15, 0], head: [0.1, 0, 0.06] }; f = { eyes: 'closed', mouth: 'o', brow: 'worried' }; } // вытирает лоб
    else if (ts < T_SUB) { po = { armR: [2.8, -0.35, 0], armL: [2.8, -0.35, 0], elbowR: 0.25, elbowL: 0.25, head: [-0.15, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    else { const k = easeOutBack(seg(ts, T_SUB - 0.02, T_SUB + 0.25), 1.6); po = { armR: [0.1, 0.12, 0], armL: [0.25, 0.04 + 1.75 * k, 0], elbowL: 0.08, head: [0, 0.32 * k, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'up' }; const g = ts - 36.32; if (g > 0) { const q = smooth(seg(ts, 36.36, 36.55)); po.head = [0, lerp(0.32, -0.55, q), 0]; po.armL = [0.25, lerp(1.79, 0.2, q), 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; } }
    hero.pose(po); setFace(f);
  }

  // ---------- частицы ----------
  const setP = (m, i, p, s, rot) => { tmpM.compose(p, _qa.setFromEuler(eu.set(rot, rot * 1.7, 0)), Array.isArray(s) ? _q.set(...s) : _q.set(s, s, s)); m.setMatrixAt(i, tmpM); }; const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
  // поток: born(i, t0) → {p, v} | null; живёт life с, шаг рождения life/N
  const stream = (m, n0, n, ts, a, b, life, born, size, grav) => { for (let i = 0; i < n; i++) { const step = life / n; const k = Math.floor(ts / step) - i; const t0 = k * step; const age = ts - t0; m.setMatrixAt(n0 + i, HIDE); if (t0 < a || t0 > b || age < 0 || age > life) continue; const o = born(k, t0); if (!o) continue; const u = age / life; const p = o.p.clone().addScaledVector(o.v, age * (1 - (o.drag || 0) * u)); p.y -= grav * age * age / 2; setP(m, n0 + i, p, size(u, k), k + age * (o.spin ?? 3)); } };
  const clear = (m) => { for (let i = 0; i < m.instanceMatrix.count; i++) m.setMatrixAt(i, HIDE); };
  const atCar = (t0, x, y, z) => V3(x, y, z).applyMatrix4(carMatrix(t0, new THREE.Matrix4())); const fwd = (t0) => V3(1, -slopeAt(carX(t0)), dZ(carX(t0))).normalize();
  const h = (k, s) => hash(k * 1.37 + s * 17.3);
  function particles(t, ts) {
    for (const m of [smoke, dust, sparks, snowP, chips, dirt]) clear(m);
    // щепки барьера
    if (ts > T_HIT && ts < 1.2) for (let i = 0; i < 70; i++) { const u = ts - T_HIT; const p = roadP(BX, 1.95 + (h(i, 1) - 0.5) * 2.4, 0.4 + h(i, 2) * 1.2); p.addScaledVector(fwd(ts), 24 * 1.05 * u + (h(i, 3) - 0.3) * 9 * u); p.y += (2 + h(i, 4) * 5) * u - 4.9 * u * u; p.z += (h(i, 5) - 0.5) * 7 * u; const s = 0.05 + h(i, 6) * 0.07; setP(chips, i, p, [s, s * 0.5, s * 2.6], i + u * 12); }
    // искры: подошва об асфальт; отбойник
    stream(sparks, 0, 60, ts, T_HOLE + 0.06, 3.88, 0.28, (k, t0) => ({ p: atCar(t0, 0.36 + h(k, 5) * 0.16, 0.06, CAR.pedals.brake + 0.1), v: fwd(t0).multiplyScalar(speedAt(t0) + (h(k, 2) - 0.5) * 1.6).add(V3(0, 0.8 + h(k, 3) * 2.2, 0.2 + h(k, 4) * 1.6)) }), (u, k) => 0.028 * (1 - u), 9);
    stream(sparks, 60, 60, ts, T_RAIL, 31.7, 0.42, (k, t0) => ({ p: atCar(t0, 1.9 - h(k, 1) * 3.4, 0.62 + h(k, 5) * 0.22, 1.04), v: fwd(t0).multiplyScalar(speedAt(t0) * 0.3 - h(k, 2) * 3).add(V3(0, 0.6 + h(k, 3) * 3, -0.6 + h(k, 4) * 3.4)) }), (u) => 0.045 * (1 - u), 8);
    // дым шин при развороте
    stream(smoke, 0, 110, ts, T_SPIN, 26.7, 0.85, (k, t0) => { const w = k % 4; return { p: atCar(t0, w < 2 ? 1.36 : -1.34, 0.12, w % 2 ? 1.15 : -1.15), v: atCar(t0, 0, 0, w % 2 ? 1 : -1).sub(atCar(t0, 0, 0, 0)).setY(0).multiplyScalar(0.6 + 1.6 * h(k, 3)).add(V3((h(k, 1) - 0.5) * 0.8, 0.5 + h(k, 2) * 0.8, 0)), drag: 0.4, spin: 1 }; }, (u, k) => (0.14 + 0.42 * h(k, 7)) * Math.sin(Math.PI * Math.min(1, 0.18 + u * 0.82)), -0.5);
    // пыль: приземление, обочина, кювет
    stream(dust, 0, 60, ts, 1.24, 1.32, 0.6, (k, t0) => ({ p: atCar(t0, h(k, 1) * 3 - 1.5, 0.1, h(k, 2) < 0.5 ? -0.95 : 0.95), v: fwd(t0).multiplyScalar(12).add(V3(0, 0.8 + h(k, 3), (h(k, 4) - 0.5) * 3)) }), (u, k) => 0.22 * Math.sin(Math.PI * (0.2 + 0.8 * u)), 0);
    stream(dust, 0, 60, ts, T_EDGE - 0.1, 31.0, 0.6, (k, t0) => ({ p: atCar(t0, k % 2 ? 1.2 : -1.5, 0.08, 0.95), v: fwd(t0).multiplyScalar(speedAt(t0) * 0.25).add(V3(0, 0.7 + h(k, 3) * 0.8, (h(k, 4) - 0.4) * 1.4)) }), (u, k) => (0.1 + 0.16 * h(k, 6)) * Math.sin(Math.PI * (0.15 + 0.85 * u)), 0);
    // комья земли в кювете
    if (ts > T_DITCH && ts < T_RW1 + 0.01) { const c = atCar(T_DITCH, 2.0, 0.1, 0); for (let i = 0; i < 70; i++) { const u = ts - T_DITCH; const a = h(i, 1) * 6.28; const p = c.clone().add(V3(Math.cos(a) * (0.4 + 3.4 * h(i, 2) * u * 3), (2 + 5 * h(i, 3)) * u - 4.9 * u * u, Math.sin(a) * (0.4 + 3 * h(i, 4) * u * 3))); setP(dirt, i, p, 0.08 + 0.17 * h(i, 5), i + u * 8); } for (let i = 60; i < 90; i++) { const u = seg(ts, T_DITCH, T_DITCH + 0.5); const a = h(i, 1) * 6.28; setP(dust, i, c.clone().add(V3(Math.cos(a) * 1.6 * easeOut(u), 0.3 + h(i, 2) * 1.3 * u, Math.sin(a) * 1.6 * easeOut(u))), 0.6 * Math.sin(Math.PI * (0.25 + u * 0.7)) * (0.5 + 0.5 * h(i, 3)), i + u); } }
    // снежные брызги
    stream(snowP, 0, 110, ts, T_SNOW - 0.12, T_RAIL + 0.1, 0.8, (k, t0) => ({ p: atCar(t0, 2.1 - h(k, 1) * 1.2, 0.3 + h(k, 5) * 0.5, 0.8 + h(k, 6) * 0.5), v: fwd(t0).multiplyScalar(speedAt(t0) * (0.7 + 0.9 * h(k, 2))).add(V3(0, 2 + h(k, 3) * 4, (h(k, 4) - 0.25) * 4.5)) }), (u, k) => (0.07 + 0.2 * h(k, 7)) * (1 - u * 0.6), 11);
    for (const m of [smoke, dust, sparks, snowP, chips, dirt]) m.instanceMatrix.needsUpdate = true;
    // сугроб: кубы, задетые машиной, разлетаются
    SNOW.forEach((s, i) => { const u = ts - s.t; const p = roadP(s.x, s.d, s.y + prof(s.x, s.d) * 0.3); let k = 1, rot = s.r; if (s.hit && u > 0 && ts > 29.3) { p.addScaledVector(fwd(s.t), 3.2 * (0.4 + s.h) * Math.min(u, 0.9)); p.y += (2.2 + 2.6 * s.h2) * u - 5.5 * u * u; p.z += (0.5 + 1.8 * s.h) * Math.min(u, 0.8); k = 1 - seg(u, 0.45, 0.85); rot += u * 6; } setP(snowI, i, p, [s.s * 1.15 * k, s.s * k, s.s * k], rot * (s.hit && u > 0 ? 1 : 0)); }); snowI.instanceMatrix.needsUpdate = true;
  }

  return {
    render(t) {
      const ts = worldT(t); const c = camAt(t, ts), t0 = Math.max(0, t - 1 / 30), ts0 = worldT(t0), c0 = camAt(t0, ts0); const X = carState(ts).x;
      // ---- машина ----
      carMatrix(ts, tmpM).decompose(car.position, car.quaternion, _q); 
      const inside = c.mode === 'C' && !(t > 3.92 && t < 5.05) && t > 1.55; const xr = smooth(seg(t, 13.3, 13.75)) * (1 - smooth(seg(t, 15.15, 15.42)));
      U.cut.visible = !inside; U.passSeat.visible = !inside; U.bench.visible = xr < 0.02; U.shell.position.y = 2.1 * xr; U.shell.visible = true; U.brake.visible = xr > 0.02 || (t > 17.5 && t < 18.8);
      U.hood.rotation.z = 1.05 * smooth(seg(t, 17.5, 17.8)) * (1 - smooth(seg(t, 18.55, 18.8)));
      const holeOn = t > T_HOLE - 0.06 && t < 3.95; U.floorHole.visible = !holeOn;
      const roll = ts > T_SPIN && ts < T_BACK2 ? carX(T_SPIN) : X; U.wheels.forEach((w) => (w.rotation.z = -(ts > T_DITCH && ts < T_BACK1 ? X + (ts - T_DITCH) * 14 : roll) / 0.37)); U.fan.rotation.x = ts * 17;
      const rev = t > 17.4 && t < 18.8 ? 1 : 0.5; U.pistons.forEach((p, i) => (p.position.y = 0.3 + 0.075 * Math.sin(ts * (rev > 0.6 ? 34 : 24) + i * Math.PI * (i % 3 ? 1 : 0) + i)));
      const engOff = ts > T_KEY + 0.1 && ts < T_BACK1 && t < T_BACK1; U.key.rotation.x = engOff ? 1.35 * easeOutBack(seg(ts, T_KEY + 0.02, T_KEY + 0.18), 1.4) : 0; U.fob.rotation.x = -U.key.rotation.x + 0.35 * Math.sin(ts * 9); U.cluster.material.emissiveIntensity = engOff ? 0.03 : 0.75;
      const lk = engOff ? seg(ts, T_LOCK, T_LOCK + 0.3) : 0; U.lock.visible = lk > 0; U.lock.scale.setScalar(Math.max(0.001, 1.15 * easeOutBack(lk, 2.6))); U.lock.rotation.z = 0.25 * wobble(ts, T_LOCK + 0.1, 3, 3) + 0.08 * Math.sin(ts * 30) * (lk === 1 ? 1 : 0);
      const hz = t > T_HAZ && t < 36.9; const bl = hz && ((t - T_HAZ) * 1.7) % 1 < 0.55 ? 1 : 0; U.blinkM.emissiveIntensity = 0.1 + 2.0 * bl; U.hazM.emissiveIntensity = 0.12 + 1.1 * bl; U.haz.position.x = CAR.haz.x + 0.022 * smooth(seg(t, T_HAZ - 0.05, T_HAZ)) * (1 - 0.6 * seg(t, T_HAZ + 0.06, T_HAZ + 0.14));
      U.gear.visible = U.ped.gas.visible = U.key.visible = !((t > 1.55 && t < 3.9) || (t > 11.38 && t < 13.3)); // на планах педалей рычаг закрывал бы ногу
      // передачи
      { const S = [[0, 5], [T_G4, 4], [T_G3, 3], [T_G2, 2], [T_G1, 1]]; let i = 0; while (i < S.length - 1 && t > S[i + 1][0] - 0.16) i++; let g = GATE[S[i][1]]; if (i > 0) { const u = seg(t, S[i][0] - 0.16, S[i][0]); const a = GATE[S[i - 1][1]], b = GATE[S[i][1]]; g = u < 0.33 ? [lerp(a[0], 0, u / 0.33), a[1]] : u < 0.66 ? [0, lerp(a[1], b[1], (u - 0.33) / 0.33)] : [lerp(0, b[0], easeOutBack((u - 0.66) / 0.34, 1.5)), b[1]]; } U.gear.rotation.set(Math.asin(g[1] / CAR.gearL), 0, -Math.asin(g[0] / CAR.gearL)); }
      { let a = 0.06; for (const q of CLICKS) a += 0.1 * easeOutBack(seg(ts, q - 0.02, q + 0.07), 2.4); if (ts > T_YANK && ts < T_BACK2) a += 0.62 * easeOutBack(seg(ts, T_YANK, T_YANK + 0.13), 1.6); U.hb.rotation.z = a; }
      { const u = ts - 36.3; const B = U.bumper; if (ts > 36.2) { const q = clamp(u / 0.22, 0, 1); B.position.set(2.17 + 0.06 * q, 0.46 - 0.36 * easeIn(q), 0); B.rotation.set(0.12 * q + wobble(ts, 36.52, 5, 6) * 0.1, 0, 0); } else { B.position.set(2.17, 0.46, 0); B.rotation.set(t > T_RAIL ? 0.05 : 0, 0, 0); } } // бампер отваливается
      car.updateMatrixWorld(true);
      // жидкость в магистрали и суппорты
      if (U.brake.visible) { const f = smooth(seg(ts, 13.5, 14.6)) * 0.999; let n = 0; for (const p of U.fluidPaths) for (let i = 0; i < U.NF; i++) { const u = i / U.NF; U.fluidAt(p, u, _p); const on = u < f; const s = on ? 1.0 + 0.45 * Math.max(0, Math.sin(u * 14 - ts * 15)) : 0; tmpM.makeScale(s, s, s).setPosition(_p); U.fluidI.setMatrixAt(n++, tmpM); } U.fluidI.instanceMatrix.needsUpdate = true; U.calipers.forEach((q) => (q.material.emissiveIntensity = 0.9 * smooth(seg(ts, 14.5, 14.9)) * (0.6 + 0.4 * Math.sin(ts * 12)))); }
      // ---- герой ----
      if (ts < T_FIN) { if (hero.group.parent !== car) car.add(hero.group); heroDrive(ts); } else { if (hero.group.parent !== scene) scene.add(hero.group); heroFinal(ts); }
      hero.group.updateMatrixWorld(true);
      // ---- мир ----
      far.position.set(car.position.x, car.position.y, car.position.z); updWin(X);
      { const q = car.position, k = 34 / SM; const L = V3(0, 1, 0).cross(sunDir).normalize(), Uv = sunDir.clone().cross(L); const a = Math.round(q.dot(L) / k) * k, b = Math.round(q.dot(Uv) / k) * k; const p = L.multiplyScalar(a).addScaledVector(Uv, b).addScaledVector(sunDir, q.dot(sunDir)); sun.target.position.copy(p); sun.position.copy(p).addScaledVector(sunDir, 45); sun.target.updateMatrixWorld(); }
      { const foot = (t > 1.55 && t < 3.9) || (t > 11.38 && t < 13.3); cabL.position.copy(cw(foot ? V3(0.2, 0.95, 0.45) : V3(0.0, 1.55, 0.8))); cabL.intensity = foot ? 2.2 : inside ? 1.6 : 0.5; }
      truck.visible = t > 3.6 && t < 5.6; if (truck.visible) { const tx = carX(4.62) + 2 - (t - 4.62) * 17; const d = lerp(0.4, -1.5, smooth(seg(t, 4.1, 4.6))); truck.position.copy(roadP(tx, d)); truck.rotation.set(0, Math.PI - Math.atan(dZ(tx)), Math.atan(slopeAt(tx)), 'YZX'); truck.userData.wheels.forEach((w) => (w.rotation.z = -tx / 0.5 * -1)); }
      { const u = t - T_HIT; barrier.visible = t < 1.4; barrier.userData.parts.forEach((p, i) => { p.position.copy(p.userData.p0); p.rotation.set(0, 0, 0); if (u > 0) { const a = h(i, 1), b = h(i, 2), side = p.userData.p0.z >= 0 ? 1 : -1; p.position.x += (24 + 6 * a) * u; p.position.y += (3.2 + 4.2 * b) * u - 5.5 * u * u - slopeAt(BX) * 24 * u; p.position.z += side * (1.6 + 4 * a) * u; p.rotation.set(u * (3 + 6 * a) * side, u * 4 * b, u * (6 + 6 * b)); } }); }
      const sg = easeOutBack(seg(t, 34.95, 35.3), 1.6); subSign.visible = sg > 0.01; subSign.position.y = signY - 2.9 * (1 - sg);
      skids.forEach((o) => { o.visible = ts > T_SPIN && t < T_BACK2; o.geometry.setDrawRange(0, Math.floor(60 * seg(ts, T_SPIN, 26.8)) * 6); });
      particles(t, ts);
      { const on = ts > T_FIN; confetti.visible = on; if (on) { const b = roadP(X_END + 3.8, 1.2); for (let i = 0; i < 150; i++) { const u = ((ts - T_FIN) * 0.3 + hash(i * 2.3)) % 1; tmpM.compose(_p.set(b.x - 1.0 - hash(i * 5) * 4.0, b.y + 5.0 - u * 5.2, b.z + 1.0 + (hash(i) - 0.5) * 7 + Math.sin(ts * 2 + i) * 0.3), _qa.setFromEuler(eu.set(ts * 4 + i, ts * 3 + i, 0)), _q.set(1, 1, 1).multiplyScalar(ts - T_FIN < 0.1 ? 0 : 1)); confetti.setMatrixAt(i, tmpM); } confetti.instanceMatrix.needsUpdate = true; } }
      // ---- цвет ----
      const vhs = Math.max(smooth(seg(t, T_RW1, T_RW1 + 0.05)) * (1 - smooth(seg(t, T_BACK1 - 0.05, T_BACK1))), smooth(seg(t, T_RW2, T_RW2 + 0.05)) * (1 - smooth(seg(t, T_BACK2 - 0.05, T_BACK2)))); const ifK = Math.max(smooth(seg(t, 6.15, 6.4)) * (1 - smooth(seg(t, T_RW1, T_RW1 + 0.15))), smooth(seg(t, 24.4, 24.65)) * (1 - smooth(seg(t, T_RW2, T_RW2 + 0.15))));
      const G = grade.uniforms; G.time.value = t; G.vhs.value = vhs; G.sat.value = STYLE4.sat - ifK * 0.72 - vhs * 0.25; G.tint.value.set(1 + ifK * 0.05, 1 + ifK * 0.0, 1 - ifK * 0.08); G.flash.value = 0.16 * Math.max(0, 1 - Math.abs(t - T_HIT - 0.03) / 0.06) + 0.18 * Math.max(0, 1 - Math.abs(t - T_DITCH - 0.02) / 0.07);
      // ---- камера ----
      cam.position.copy(c.P); cam.lookAt(c.T); cam.fov = c.fov;
      if (DBG) { cam.position.copy(cw(V3(DBG[0], DBG[1], DBG[2]))); cam.lookAt(cw(V3(DBG[3], DBG[4], DBG[5]))); cam.fov = DBG[6] || 40; }
      const inC = c.mode === 'C'; const sh = (t < 5 ? 0.012 : t < 16 ? 0.007 : 0.003) * (inC ? (inside ? 0.35 : 1) : 0.6) + 0.05 * Math.exp(-Math.max(0, t - T_HIT) * 9) * (t > T_HIT ? 1 : 0) + (ts > T_DITCH && t < T_RW1 ? 0.12 * Math.exp(-(ts - T_DITCH) * 8) : 0) + (t > T_HOLE && t < 3.6 ? 0.012 : 0) + (t > T_RAIL && t < 31 ? 0.02 * (31 - t) : 0) + (t > T_FALL + 0.15 && t < 3.2 ? 0.012 * Math.exp(-(t - T_FALL - 0.15) * 9) : 0);
      if (!DBG && t < 32) { cam.position.y += sh * noise1(t * 17); cam.position.z += sh * noise1(t * 15 + 40); }
      cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      camPrev.position.copy(c0.P); camPrev.lookAt(c0.T); camPrev.fov = c0.fov; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); camPrev.updateMatrixWorld();
      // размытие — только от движения камеры относительно машины (точка взгляда едет вместе с машиной)
      const loc = c.T.clone().applyMatrix4(carMatrix(ts, new THREE.Matrix4()).invert()); const a = c.T.clone().project(cam), b = loc.applyMatrix4(carMatrix(ts0, new THREE.Matrix4())).project(camPrev);
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (!c.whip) vel.set(0, 0); if (vel.length() > 0.08) vel.setLength(0.08); if (vel.length() < 0.004) vel.set(0, 0);
      const rad = (t < 0.85 ? 0.05 : 0) + 0.085 * smooth(seg(t, 3.95, 4.2)) * (1 - smooth(seg(t, 4.85, 5.0))); blur.enabled = !DBG && (vel.length() > 0.003 || rad > 0.001); blur.uniforms.vel.value.copy(vel).multiplyScalar(-STYLE4.blurK); blur.uniforms.rad.value = rad;
      composer.render();
      hud.draw(t, cam, { ts, hero, car, U, cw, speed: speedAt(ts) * 3.6, bl, truck, roadP, X_END, X: X, atRail: roadP(X + 1.4, RAIL_D, 0.8), snow: roadP((X_SN0 + X_SN1) / 2, 5.2, 0.7), edge: roadP(X + 1.5, 4.6, 0.05), subSign });
    },
  };
}
