// «Заглох на переезде» — plasticine frog, stalled car on a railway crossing, freight train. 9:16, 30 fps.
// Times = voice-over times (audio/rail_voice.mp3). Debug: --extra "cam=x,y,z,tx,ty,tz,fov", "noshadow", "nobloom".
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, hash, rng, canvasTex } from '../lib.js';
import { walkPose } from '../char3d.js';
import * as TX from '../tex.js';
import { RailHUD } from './rail_hud.js';
import { makePhone } from './tornado_models.js';
import { V3, sm, metal, box, cyl, shadowAll, RAIL, CAR, bake, makeFrog, makeCar, makeKey, makeBag, makePassport, makeTrain, makeSignal, makeBarrier, makePlate, makeWarnSign, makeBooth } from './rail_models.js';

export const DURATION = 52.0;
const QS = new URLSearchParams(location.search);
let DBG = QS.get('cam')?.split(',').map(Number);
const CAMS = (QS.get('cams') || '').split(';').filter(Boolean).map((e) => { const [tt, v] = e.split(':'); return [+tt, v.split(',').map(Number)]; }); // debug: per-time cameras

// ---------- layout: track along x (z = 0), road along z (x = 0), train comes from -x ----------
const DECK = RAIL.top;                 // crossing deck / rail-top height
const CAR_X = -1.6, HC = 1.0;          // car centre x; rotation-centre height
const XHIT = CAR_X - CAR.W / 2 - 0.02; // train front at the moment of impact
const V = 24;                          // train speed, m/s
const FS = 0.74;                       // frog scale
const DOOR_GLASS_OFF = true;
const SEAT = [CAR_X - CAR.drvZ, DECK + CAR.seatY + 0.06 - 0.43, CAR.seatX + 0.05]; // frog group pos when seated
const DOOR_OUT = [-0.15, DECK, -0.15];
const roadY = (z) => { const a = Math.abs(z); return a < 3.4 ? DECK : a > 8 ? 0 : DECK * (1 - smooth((a - 3.4) / 4.6)); };
function groundY(x, z) { if (Math.abs(x) < 3.6) return roadY(z); const a = Math.abs(z); if (a < 1.35) return 0.32; if (a < 1.9) return 0.25; if (a < 3.0) return lerp(0.25, 0, (a - 1.9) / 1.1); return 0; }
const PLATE = [4.7, 0, 7.6];

// ---------- key times (voice) ----------
const T = {
  DEAD: 0.6, SEE: 1.12, TRACK: 1.56, THROW: 2.28, KEY: 2.76, OUT: 2.52, H_HIT: 3.62, H_FRZ: 3.72, H_REW: 3.78,
  TRY: 3.95, MOTOR: 4.64, LAST: 5.26, COST: 6.1, LIVES: 6.44, T_FRZ: 6.95, T_HIT: 7.12,
  FREIGHT: 7.58, NOTURN: 8.54, BRAKE: 9.32, KM: 10.16, KM2: 10.54,
  MAIN: 12.08, ERR: 12.52, PANIC: 13.0, JUMP: 13.66, RUN: 14.42, ALONG: 14.88, W_HIT: 16.45, SLO: 16.62, TARAN: 18.64, PATH: 19.38, W_FRZ: 20.28, W_REW: 20.4,
  RULES: 21.02, THREE: 21.54, R1: 22.56, OUTFAST: 23.2, FORGET: 24.6, THINGS: 25.16, DOCS: 25.56,
  R2: 26.34, TOWARD: 26.98, ANGLE: 28.2, WILD: 29.36, R_HIT: 30.5, DEBRIS: 31.7,
  R3: 33.22, SUB: 33.88, TAP: 34.4, AWAY: 34.92, CALL: 36.22, PLATE: 37.74, N112: 39.66,
  EVEN: 40.58, HORIZON: 41.18, CLEAR: 41.74, FIRST: 42.34, EXIT: 42.64, THEN: 43.56,
  IRON: 44.46, I_HIT: 45.1, NEW: 45.48, KEYNO: 46.24, SAVES: 48.16, LEGS: 49.44,
};
const SLOK = 0.12; // slow-motion factor in the «wrong way» impact
// scene by time
function sceneAt(t) {
  if (t < T.TRY) return 'hook'; if (t < 7.5) return 'try'; if (t < T.MAIN - 0.02) return 'train'; if (t < 21.0) return 'wrong';
  if (t < T.R3 - 0.07) return 'rules'; if (t < T.IRON - 0.04) return 'call'; return 'iron';
}
// state time (slow-motion / freeze / rewind) for scenes with physics
function stateT(t, sc) {
  if (sc === 'hook') { if (t < T.H_FRZ) return t; if (t < T.H_REW) return T.H_FRZ; return lerp(T.H_FRZ, 0.0, smooth(seg(t, T.H_REW, T.TRY))); }
  if (sc === 'try') return Math.min(t, T.T_FRZ);
  if (sc === 'wrong') { const sEnd = T.SLO + (T.W_FRZ - T.SLO) * SLOK; if (t < T.SLO) return t; if (t < T.W_FRZ) return T.SLO + (t - T.SLO) * SLOK; if (t < T.W_REW) return sEnd; return lerp(sEnd, 12.0, smooth(seg(t, T.W_REW, 21.0))); }
  return t;
}
const hitTime = { hook: T.H_HIT, try: T.T_HIT, wrong: T.W_HIT, rules: T.R_HIT, iron: T.I_HIT };
const flyMode = { hook: 'side', try: 'side', wrong: 'track', rules: 'side', iron: 'side' };
function trainFront(s, sc) {
  if (sc === 'train') return null;
  if (sc === 'call') return null;
  const th = hitTime[sc]; const u = s - th;
  if (u < 0) return XHIT + V * u; return XHIT + V * u - 0.55 * u * u;
}

// ---------- car flight after the impact ----------
const supportH = (r) => Math.abs(CAR.W / 2 * Math.sin(r)) + Math.abs(0.98 * Math.cos(r));
function hops(u, arcs) { let t0 = 0; for (const [d, h] of arcs) { if (u < t0 + d) { const k = (u - t0) / d; return 4 * h * k * (1 - k); } t0 += d; } return 0; }
function carFly(u, mode) {
  if (u <= 0) return { x: CAR_X, y: HC, z: 0, roll: 0, yaw: 0, crush: 0 };
  const crush = smooth(clamp(u / 0.08));
  if (mode === 'track') {
    const v0 = V * 1.22, a = 2.2; const uu = Math.min(u, v0 / a); const d = v0 * uu - 0.5 * a * uu * uu; const roll = -d * 0.42;
    return { x: CAR_X + d, z: -0.2 * Math.sin(u * 2.5), y: supportH(roll) + hops(u, [[0.62, 1.4], [0.42, 0.55], [0.26, 0.2]]), roll, yaw: 0.25 * Math.sin(u * 1.7), crush };
  }
  const v0 = V, Tst = 2.0; const uu = Math.min(u, Tst); const d = v0 * uu - v0 / (2 * Tst) * uu * uu; const dir = V3(1, 0, -0.42).normalize(); const roll = -d * (Math.PI * 3 / (v0 * Tst / 2));
  return { x: CAR_X + dir.x * d, z: dir.z * d, y: supportH(roll) + hops(u, [[0.7, 2.0], [0.45, 0.7], [0.3, 0.25]]), roll, yaw: 0.6 * smooth(seg(u, 0, 2)), crush };
}

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.022 }, sat: { value: 1.1 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs*0.08);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- hero state: position / rotation / pose / face as a pure function of time ----------
const SIT = { legR: [1.4, 0.12], legL: [1.4, 0.16], kneeR: 1.45, kneeL: 1.45, hipY: -0.4 };
const DRIVE = { ...SIT, armR: [1.15, 0.12, 0], elbowR: 0.55, armL: [1.15, 0.12, 0], elbowL: 0.55 };
const CRANK = (t) => ({ ...SIT, armR: [1.05, -0.05, 0.3], elbowR: 1.2 + Math.sin(t * 22) * 0.12, armL: [1.2, 0.15, 0], elbowL: 0.5, spine: [0.12, -0.12, 0], head: [0.15, -0.1, 0] });
// polyline path with constant speed; returns [x, z, heading]
function along(pts, d) { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= L || i === pts.length - 2) { const k = clamp(d / L); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.atan2(b[0] - a[0], b[1] - a[1])]; } d -= L; } }
const PATH_OK = [[DOOR_OUT[0], DOOR_OUT[2]], [1.05, -0.05], [0.75, 2.8], [-3.6, 6.6], [-11.5, 13.8]];
const PATH_WRONG = [[DOOR_OUT[0], DOOR_OUT[2]], [0.5, -0.38], [80, -0.38]];
const runPose = (t, f = 15) => ({ ...walkPose(t * f, 0.85, 1), head: [-0.15, 0, 0] });
// exit: seated → stand outside the door (u 0..1)
function exitPose(u) { const k = smooth(u); return { pos: [lerp(SEAT[0], DOOR_OUT[0], k), lerp(SEAT[1], DECK, smooth(seg(u, 0.35, 1))) + Math.sin(k * Math.PI) * 0.15, lerp(SEAT[2], DOOR_OUT[2], k)], ry: lerp(0, Math.PI / 2, smooth(seg(u, 0, 0.5))), p: { legR: [lerp(1.4, 0.5, k), 0.15], legL: [lerp(1.4, -0.2, k), 0.15], kneeR: lerp(1.45, 0.4, k), kneeL: lerp(1.45, 0.2, k), hipY: lerp(-0.4, -0.05, k), armR: [1.6, 0.5, 0], elbowR: 0.6, armL: [0.6, 0.6, 0], elbowL: 0.6, spine: [0.3 * Math.sin(k * Math.PI), 0, 0], head: [-0.1, 0, 0] } }; }

function heroAt(t) {
  const sc = sceneAt(t); const s = stateT(t, sc); let pos = [...SEAT], ry = 0, p = DRIVE, f = { eyes: 'open', mouth: 'smile' }, gaze = [0, 0];
  let inCar = true, key = 'slot', phone = false, door = 0, blinkOK = true;
  const run = (pts, d, tt, fr = 15) => { const [x, z, h] = along(pts, d); pos = [x, groundY(x, z) + Math.abs(Math.sin(tt * fr)) * 0.07, z]; ry = h; p = runPose(tt, fr); inCar = false; };
  if (sc === 'hook') {
    p = CRANK(s); f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' };
    if (s > T.DEAD) { p = { ...CRANK(0), elbowR: 1.25 }; f = { eyes: 'open', mouth: 'frown', brow: 'worried' }; }
    if (s > T.SEE - 0.1) { const k = smooth(seg(s, T.SEE - 0.1, T.SEE + 0.15)), k2 = smooth(seg(s, T.TRACK - 0.05, T.TRACK + 0.15)); p = { ...DRIVE, armR: [1.05, -0.05, 0.3], elbowR: 1.25, head: [0, lerp(-1.1 * k, 1.1, k2), 0], spine: [0, lerp(-0.3 * k, 0.3, k2), 0], armL: [lerp(1.15, 0.9, k2), lerp(0.12, 0.6, k2), 0], elbowL: lerp(0.55, 1.6, k2) }; f = { eyes: 'wide', mouth: k2 > 0.5 ? 'scream' : 'o', brow: 'up' }; blinkOK = false; gaze = [lerp(-0.3 * k, 0.3, k2), 0]; }
    if (s > T.THROW - 0.1) { const k = smooth(seg(s, T.THROW - 0.1, T.THROW + 0.08)), k2 = smooth(seg(s, T.THROW + 0.08, T.THROW + 0.18)); p = { ...SIT, armR: [lerp(1.05, 0.6, k), lerp(-0.05, -0.3, k), 0], elbowR: lerp(1.25, 1.9, k), armL: [lerp(0.9, 1.7, k2), lerp(0.3, 1.3, k2), 0], elbowL: lerp(1.6, 0.2, k2), head: [0, lerp(-1.1, 0.9, k), 0], spine: [0, 0.35 * k, 0] }; key = s > T.THROW + 0.14 ? 'fly' : 'hand'; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    if (s > T.OUT - 0.08) door = smooth(seg(s, T.OUT - 0.08, T.OUT + 0.04));
    if (s > T.OUT) { const u = seg(s, T.OUT, T.OUT + 0.3); if (u < 1) { const e = exitPose(u); pos = e.pos; ry = e.ry; p = e.p; inCar = false; } else run(PATH_OK, (s - T.OUT - 0.3) * 6.2, s); f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; key = 'fly'; }
  } else if (sc === 'try') {
    p = CRANK(s); f = { eyes: Math.sin(s * 9) > 0 ? 'squeeze' : 'open', mouth: 'wavy', brow: 'worried' }; blinkOK = false;
    if (s > T.COST) { p = { ...CRANK(s), head: [-0.1, -1.0, 0], spine: [0, -0.25, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; gaze = [-0.3, 0]; }
  } else if (sc === 'train') { inCar = false; pos = [0, -50, 0];
  } else if (sc === 'wrong') {
    p = DRIVE; f = { eyes: 'open', mouth: 'flat', brow: 'worried' };
    if (s > T.MAIN + 0.2) { const fl = Math.sin(s * 16); p = { ...SIT, armR: [2.3 + fl * 0.3, 0.5, 0], elbowR: 0.8 + fl * 0.4, armL: [2.3 - fl * 0.3, 0.5, 0], elbowL: 0.8 - fl * 0.4, head: [0, Math.sin(s * 7) * 0.7, Math.sin(s * 5) * 0.15], spine: [0, Math.sin(s * 7) * 0.2, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false; }
    if (s > T.JUMP - 0.15) door = smooth(seg(s, T.JUMP - 0.15, T.JUMP));
    if (s > T.JUMP) { const u = seg(s, T.JUMP, T.JUMP + 0.4); if (u < 1) { const e = exitPose(u); pos = e.pos; ry = e.ry; p = e.p; inCar = false; } else { run(PATH_WRONG, (s - T.JUMP - 0.4) * 5.2, s); if (s > 15.4) p.head = [-0.1, 0, 0]; } f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
    if (s > T.W_HIT + 0.05) { p = { ...p, head: [0.0, 0.9 * smooth(seg(s, T.W_HIT, T.W_HIT + 0.25)), 0] }; }
  } else if (sc === 'rules') {
    p = DRIVE; f = { eyes: 'open', mouth: 'flat', brow: null };
    if (s > T.R1 + 0.3) { f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; }
    if (s > T.OUTFAST - 0.15) door = smooth(seg(s, T.OUTFAST - 0.15, T.OUTFAST));
    const e1 = T.OUTFAST + 0.38;
    if (s > T.OUTFAST) { const u = seg(s, T.OUTFAST, e1); const e = exitPose(u); pos = e.pos; ry = e.ry; p = e.p; inCar = false; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    if (s > e1) { // stand by the door: look back at the bag, reach, wave «no»
      pos = [...DOOR_OUT]; ry = lerp(Math.PI / 2, -Math.PI / 2 + 0.3, smooth(seg(s, e1, e1 + 0.3))); p = { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'up' };
      if (s > T.FORGET) { const k = smooth(seg(s, T.FORGET, T.FORGET + 0.3)) * (1 - smooth(seg(s, 25.3, 25.6))); p = { armR: [1.5 * k, 0.1, 0], elbowR: 0.2, armL: [0.2, 0.15, 0], spine: [0.45 * k, 0, 0], head: [0.1, 0, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
      if (s > 25.5) { const w = Math.sin(s * 18); p = { armR: [1.6, 0.4 + w * 0.35, 0], elbowR: 1.2, armL: [0.2, 0.15, 0], head: [0, w * 0.25, 0], spine: [-0.05, 0, 0] }; f = { eyes: 'closed', mouth: 'frown', brow: 'angry' }; ry = -Math.PI / 2 + 0.3 + smooth(seg(s, 25.9, 26.3)) * (Math.PI - 0.3); }
    }
    if (s > T.TOWARD - 0.2) { const d = (s - T.TOWARD + 0.2) * 5.3; run(PATH_OK, d, s, 15); f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; blinkOK = false;
      if (s > T.WILD) { p.head = [-0.1, -0.7, 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; gaze = [-0.2, 0]; }
      if (s > T.R_HIT - 0.25) { const [x, z] = along(PATH_OK, 99); pos = [x, groundY(x, z), z]; ry = 2.2; const k = smooth(seg(s, T.R_HIT - 0.25, T.R_HIT)); p = { kneeR: 1.0 * k, kneeL: 1.0 * k, hipY: -0.22 * k, legR: [0.5 * k, 0.2], legL: [0.5 * k, 0.2], armR: [2.6, 0.7, 0], elbowR: 1.9, armL: [2.6, 0.7, 0], elbowL: 1.9, spine: [0.35 * k, 0, 0], head: [0.2, 0.4, 0] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; }
      if (s > T.DEBRIS + 0.1) { const k = smooth(seg(s, T.DEBRIS + 0.1, T.DEBRIS + 0.5)); p = { armR: [lerp(2.6, 2.8, k), 0.5, 0], elbowR: lerp(1.9, 0.2, k), armL: [lerp(2.6, 0.2, k), 0.3, 0], elbowL: 0.3, head: [0, 0.3, 0.15] }; f = { eyes: 'open', mouth: 'grin', brow: 'up' }; ry = lerp(2.2, 0.6, k); }
    }
  } else if (sc === 'call') {
    if (t < T.EVEN) { // outside: phone, subscribe, walk away, read the plate, call
      inCar = false; const P0 = [1.2, 2.9]; ry = 0.4; pos = [P0[0], groundY(P0[0], P0[1]), P0[1]]; p = { armR: [1.05, 0.12, 0.25], elbowR: 1.55, armL: [0.75, 0.3, 0.3], elbowL: 1.4, head: [0.28, 0, 0] }; phone = true; f = { eyes: 'open', mouth: 'smile' };
      if (t > T.TAP - 0.1 && t < T.TAP + 0.3) { const tap = Math.sin(seg(t, T.TAP - 0.1, T.TAP + 0.3) * Math.PI); p.elbowL = 1.4 + tap * 0.3; f = { eyes: 'happy', mouth: 'grin' }; }
      if (t > T.AWAY) { const u = seg(t, T.AWAY, 36.3); const [x, z, h] = along([P0, [3.6, 6.4], [4.4, 9.6]], u * 7.8); pos = [x, groundY(x, z) + Math.abs(Math.sin(t * 9)) * 0.03, z]; ry = h; p = { ...walkPose(t * 9, 0.45), armR: [1.0, 0.12, 0.25], elbowR: 1.5 }; f = { eyes: 'open', mouth: 'smile' }; if (u >= 1) { ry = lerp(h, Math.PI + 0.15, smooth(seg(t, 36.3, 36.6))); p = { armR: [0.5, 0.12, 0.25], elbowR: 1.2, head: [-0.05, 0, 0] }; } }
      if (t > T.PLATE - 0.4) { const k = smooth(seg(t, T.PLATE - 0.4, T.PLATE)); p = { armR: [0.5, 0.12, 0.25], elbowR: 1.2, armL: [1.6 * k, 0.35 * k, 0], elbowL: 0.15, head: [-0.12 * k, -0.2 * k, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'up' }; }
      if (t > 38.55) { const k = smooth(seg(t, 38.55, 38.85)); p = { armR: [lerp(0.5, 0.25, k), lerp(0.12, 1.25, k), 0.3], elbowR: lerp(1.2, 2.55, k), armL: [0.25, 0.2, 0], head: [0, -0.2, -0.12 * k], spine: [0, 0, 0.05] }; f = { eyes: 'open', mouth: Math.sin(t * 12) > 0 ? 'open' : 'smile', brow: 'up' }; ry = Math.PI + 0.15 + 0.4 * k; }
    } else { // even if the horizon is clear: in the car with the phone → out first → then call
      p = { ...DRIVE, armR: [0.9, 0.2, 0.25], elbowR: 1.7, head: [0.05, -0.6, 0] }; phone = t > 41.2; f = { eyes: 'half', mouth: 'flat' }; gaze = [-0.3, 0];
      if (t < 41.2) { p = { ...DRIVE, head: [0, -0.9, 0] }; }
      if (t > T.FIRST - 0.15) door = smooth(seg(t, T.FIRST - 0.15, T.FIRST));
      if (t > T.FIRST) { const u = seg(t, T.FIRST, T.FIRST + 0.38); phone = false; if (u < 1) { const e = exitPose(u); pos = e.pos; ry = e.ry; p = e.p; inCar = false; } else run(PATH_OK, (t - T.FIRST - 0.38) * 10.0, t); f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      if (t > T.THEN - 0.1 && (t - T.FIRST - 0.38) * 10.0 < 19.5) { phone = true; const k = smooth(seg(t, T.THEN - 0.1, T.THEN + 0.2)); p.armR = [lerp(0.4, 0.25, k), lerp(0.2, 1.25, k), 0.3]; p.elbowR = lerp(0.4, 2.55, k); f = { eyes: 'open', mouth: Math.sin(t * 12) > 0 ? 'open' : 'grin', brow: 'up' }; }
      else if (t > T.THEN - 0.1) { const [x, z] = along(PATH_OK, 99); pos = [x, groundY(x, z), z]; ry = 2.5; inCar = false; phone = true; const k = smooth(seg(t, T.THEN - 0.1, T.THEN + 0.2)); p = { armR: [lerp(0.4, 0.25, k), lerp(0.2, 1.25, k), 0.3], elbowR: lerp(0.4, 2.55, k), armL: [0.25, 0.2, 0], head: [0, 0.2, -0.12 * k] }; f = { eyes: 'open', mouth: Math.sin(t * 12) > 0 ? 'open' : 'smile', brow: 'up' }; }
    }
  } else { // iron
    inCar = false; const [x, z] = along(PATH_OK, 99); pos = [x, groundY(x, z), z]; ry = 2.5; phone = true; door = 1;
    p = { armR: [0.25, 1.25, 0.3], elbowR: 2.55, armL: [0.25, 0.2, 0], head: [0, -0.3, -0.12] }; f = { eyes: 'open', mouth: 'open', brow: 'up' };
    if (t > T.I_HIT - 0.3) { const k = smooth(seg(t, T.I_HIT - 0.3, T.I_HIT)); p = { armR: [0.25, 1.25, 0.3], elbowR: 2.55, armL: [1.2 * k, 0.6 * k, 0], elbowL: 1.4, head: [0.15, -0.6, 0], spine: [-0.15 * k, 0, 0], hipY: -0.04 * k, kneeR: 0.2 * k, kneeL: 0.2 * k }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false; }
    if (t > T.NEW) { p = { armR: [0.25, 1.25, 0.3], elbowR: 2.55, armL: [1.4, 0.4, -0.4], elbowL: 2.2, head: [0, -0.5, 0.1] }; f = { eyes: 'half', mouth: 'smile', brow: 'flat' }; ry = 2.5; }
    if (t > T.SAVES - 0.3) { // proud: phone away, legs dance
      phone = false; ry = lerp(2.5, 0.35, smooth(seg(t, T.SAVES - 0.3, T.SAVES + 0.1))); const st = Math.sin((t - T.SAVES) * 10); const j = Math.max(0, st);
      p = { legR: [0.5 * j, 0.1], legL: [0.5 * Math.max(0, -st), 0.1], kneeR: 0.9 * j, kneeL: 0.9 * Math.max(0, -st), armR: [0.6, 0.3, 0], elbowR: 1.4, armL: [0.6, 0.3, 0], elbowL: 1.4, hipY: -0.03, head: [0, 0, 0.08 * st], spine: [0, 0.1 * st, 0] }; f = { eyes: 'happy', mouth: 'grin' };
      pos = [pos[0], pos[1] + 0.06 * Math.abs(st), pos[2]];
      if (t > 49.9) { const k = smooth(seg(t, 49.9, 50.2)); const jj = Math.abs(Math.sin((t - 49.9) * 5)); p = { armR: [2.8 * k, 0.55, 0], elbowR: 0.2, armL: [2.8 * k, 0.55, 0], elbowL: 0.2, legR: [0.3 * jj, 0.15], legL: [0.3 * jj, 0.15], kneeR: 0.6 * jj, kneeL: 0.6 * jj }; pos = [pos[0], pos[1] + jj * 0.4 * (t < 51.2 ? 1 : 0), pos[2]]; }
    }
  }
  return { pos, ry, p, f, gaze, inCar, key, phone, door, blinkOK, sc, s };
}

// ---------- camera keys: [t, pos, target, fov, ease, rel] ; rel 'F' = relative to the frog, 'TR' = relative to the train front ----------
const C0 = [CAR_X, 1.4, 0];
const CK = [
  [0.0, [-1.0, 2.15, 1.75], [-1.2, 1.9, -0.1], 58],
  [0.95, [-1.05, 2.1, 1.55], [-1.2, 1.9, -0.1], 54],
  [1.12, [3.6, 1.05, 0.0], [-8, 2.6, -0.3], 62, 'whip'],
  [2.25, [9.5, 0.95, 0.0], [-8, 2.7, -0.3], 30],
  [2.8, [9.3, 0.95, 0.0], [-8, 2.7, -0.3], 30],
  [2.86, [2.6, 3.8, 13.0], [-2.2, 1.0, 1.6], 50, 'cut'],
  [3.72, [2.4, 3.4, 12.2], [-2.0, 1.0, 1.8], 50],
  [3.95, [2.4, 3.4, 12.2], [-2.0, 1.0, 1.8], 50],
  // try: passenger-side close-up of the key → low side view with the train behind
  [3.96, [-2.35, 2.25, 1.15], [-1.1, 1.7, 0.2], 60],
  [5.3, [-2.4, 2.3, 1.3], [-1.1, 1.7, 0.2], 58],
  [5.6, [7.0, 0.95, 0.0], [-8, 2.6, -0.3], 36, 'whip'],
  [6.95, [8.2, 0.95, 0.0], [-8, 2.7, -0.3], 30],
  [7.5, [8.2, 0.95, 0.0], [-8, 2.7, -0.3], 30],
  // train: low by the track, wheels, aerial
  [7.55, [-300, 0.7, 6.5], [-360, 2.5, 0], 42],
  [9.2, [-302, 0.8, 5.2], [-360, 2.2, -2], 50],
  [9.45, [-9.0, 0.75, 3.4], [-12.5, 0.6, 0.6], 44, 'whip', 'TR'],
  [10.05, [-9.6, 0.75, 3.3], [-12.5, 0.6, 0.6], 44, 'cut', 'TR'],
  [10.35, [-700, 2650, 0.01], [-700, 0, 0], 40, 'whip'],
  [12.0, [-700, 2550, 0.01], [-700, 0, 0], 40],
  // wrong way: panic in the car → run along the rails (camera ahead of the frog, looking back)
  [12.1, [-1.05, 2.15, 2.4], [-1.2, 1.75, -0.1], 50],
  [13.5, [-0.6, 2.1, 2.7], [-1.0, 1.6, -0.1], 50],
  [14.2, [4.5, 1.6, 2.6], [-2, 1.1, -0.2], 50, 'whip'],
  [14.9, [5.5, 1.5, 1.6], [-2, 1.1, -0.4], 50, null, 'F'],
  [16.5, [6.0, 1.6, 1.8], [-3.0, 1.4, -0.4], 52, null, 'F'],
  [20.4, [5.2, 1.4, 1.5], [-2.5, 1.2, -0.4], 50, null, 'F'],
  [21.0, [1.2, 2.6, 9.8], [-1.6, 1.0, 0], 44, 'whip'],
  // rules
  [22.5, [1.0, 2.5, 9.0], [-1.6, 1.1, 0], 42],
  [23.0, [2.6, 1.7, -2.8], [-0.6, 1.2, 0.2], 50, 'whip'],
  [24.4, [2.4, 1.7, -2.6], [-0.6, 1.2, 0.2], 50],
  [24.9, [-3.3, 2.2, 0.5], [-2.0, 1.15, -0.1], 46, 'whip'],
  [26.2, [-3.25, 2.15, 0.45], [-2.0, 1.15, -0.1], 44],
  [26.7, [9, 11, 17], [-4.5, 0, 3.5], 46, 'whip'],
  [29.2, [8, 10.5, 16], [-4.5, 0, 4.0], 46],
  [29.7, [-2.5, 2.1, 20], [-11, 1.5, 6], 50, 'whip'],
  [30.3, [-2.8, 2.1, 20.5], [-11, 1.5, 6], 50],
  [30.35, [-16, 2.2, 20], [-4, 1.5, 2], 50, 'cut'],
  [31.2, [-16.5, 2.3, 20.5], [-4, 1.5, 2], 52],
  [31.3, [-3, 14, 30], [-6, 0, 5], 50, 'whip'],
  [33.1, [-3.5, 13, 29], [-6, 0, 5], 50],
  // call
  [33.5, [2.4, 1.6, 7.4], [0.9, 1.25, 2.8], 46, 'whip'],
  [34.9, [2.5, 1.65, 7.6], [1.0, 1.2, 2.9], 46],
  [36.2, [7.5, 2.2, 13.5], [3.0, 1.0, 5.0], 46],
  [37.4, [3.2, 2.3, 12.4], [4.6, 1.5, 8.0], 44],
  [38.9, [3.6, 2.35, 12.0], [4.6, 1.5, 8.0], 40],
  [39.4, [5.6, 2.3, 12.2], [4.4, 1.4, 8.4], 44, 'whip'],
  [40.5, [5.7, 2.3, 12.5], [4.4, 1.4, 8.4], 44],
  [40.75, [-0.3, 1.9, -0.9], [-60, 2.0, 0.2], 40, 'whip'],
  [41.7, [-0.4, 1.9, -0.9], [-60, 2.0, 0.2], 40],
  [42.1, [-1.05, 2.15, 2.4], [-1.2, 1.75, -0.1], 50, 'whip'],
  [42.4, [-1.0, 2.15, 2.5], [-1.2, 1.7, -0.1], 50],
  [42.6, [4.0, 4.5, 8.0], [-0.6, 0.9, 0.8], 50, 'whip'],
  [43.3, [3.5, 4.0, 11.0], [-3, 1.0, 5], 50],
  [44.42, [0.5, 2.6, 17.5], [-8, 1.2, 10], 50],
  // iron
  [44.6, [-15.0, 1.9, 18.6], [-3.0, 1.3, 1.5], 46, 'whip'],
  [45.6, [-14.6, 1.9, 18.4], [0.0, 1.3, 0.0], 48],
  [46.15, [-14.6, 1.9, 18.4], [2.0, 1.2, -1.0], 48],
  [46.4, [-5.6, 0.45, 12.8], [-6.4, 0.08, 11.6], 40, 'whip'],
  [47.9, [-5.7, 0.5, 12.9], [-6.4, 0.08, 11.6], 38],
  [48.25, [-10.6, 0.7, 16.4], [-11.4, 0.45, 13.9], 44, 'whip'],
  [49.6, [-10.4, 0.95, 17.0], [-11.4, 0.7, 13.9], 46],
  [50.2, [-9.9, 1.5, 18.4], [-11.3, 1.05, 13.8], 50],
  [52.0, [-9.0, 2.3, 20.5], [-11.2, 1.3, 13.6], 54],
];
const BEATS = [T.DEAD, T.SEE, T.THROW, T.H_HIT, T.MOTOR, T.COST, T.FREIGHT, T.NOTURN, T.BRAKE, T.KM, T.ERR, T.JUMP, T.RUN, T.W_HIT, T.TARAN, T.RULES, T.R1, T.OUTFAST, T.R2, T.WILD, T.R_HIT, T.R3, T.TAP, T.CALL, T.N112, T.EVEN, T.FIRST, T.THEN, T.IRON, T.I_HIT, T.KEYNO, T.SAVES];
const whipE = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xd4e4ef, 140, 900);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.05, 9000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x4f98e6) }, hor: { value: new THREE.Color(0xd8eaf6) }, time: { value: 0 }, sunDir: { value: new THREE.Vector3(-0.5, 0.45, 0.75).normalize() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor, sunDir; uniform float time; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float vn(vec2 p){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=vn(p)*a; p=p*2.0+vec2(3.1,1.7); a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.5+0.06,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7));
        vec2 q = vP.xz/(vP.y+0.18); float cl = fbm(q*1.4 + vec2(time*0.02, 0.0)); c = mix(c, vec3(1.0), smoothstep(0.52,0.8,cl)*smoothstep(0.0,0.25,vP.y)*0.85);
        float sd = max(dot(vP, sunDir), 0.0); c += vec3(1.0,0.9,0.7)*pow(sd, 60.0)*0.6 + vec3(1.0,0.95,0.8)*pow(sd,6.0)*0.12;
        gl_FragColor = vec4(c,1.0); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(8000, 32, 16), skyMat); scene.add(sky);
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x8a9a70, 1.0); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3; }
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.6); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 140 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.5); fill.position.set(10, 6, 20); scene.add(fill);
  const redL = new THREE.PointLight(0xff2a1a, 0, 9, 1.5); scene.add(redL);
  const headL = new THREE.PointLight(0xfff0c8, 0, 40, 1.2); scene.add(headL);

  // ---------- ground ----------
  const W0 = new THREE.Group(); scene.add(W0);
  const fieldsT = canvasTex(2048, 2048, (c, w, h) => { const r = rng(31); const cols = ['#8ab84a', '#a8c85a', '#d8c060', '#c8a050', '#7aa040', '#9a7a4a', '#b8d070', '#6a9a3a'];
    c.fillStyle = '#8ab84a'; c.fillRect(0, 0, w, h); const N = 9; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x0 = i * w / N + (r() - 0.5) * 30, y0 = j * h / N + (r() - 0.5) * 30; c.fillStyle = cols[Math.floor(r() * cols.length)]; c.fillRect(x0, y0, w / N + 4, h / N + 4);
      if (r() > 0.5) { c.strokeStyle = 'rgba(0,0,0,0.08)'; c.lineWidth = 3; const vert = r() > 0.5; for (let k = 0; k < 18; k++) { c.beginPath(); if (vert) { c.moveTo(x0 + k * w / N / 18, y0); c.lineTo(x0 + k * w / N / 18, y0 + h / N); } else { c.moveTo(x0, y0 + k * h / N / 18); c.lineTo(x0 + w / N, y0 + k * h / N / 18); } c.stroke(); } } }
    c.strokeStyle = '#c8b890'; c.lineWidth = 6; for (let k = 1; k < N; k++) { c.beginPath(); c.moveTo(k * w / N, 0); c.lineTo(k * w / N, h); c.stroke(); } }, [6, 6]);
  { const g = new THREE.PlaneGeometry(14000, 14000); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: fieldsT, roughness: 1 })); m.position.y = -1.2; m.receiveShadow = true; W0.add(m); }
  const grassT = TX.grass(8); grassT.map.repeat.set(60, 60); const grassM = new THREE.MeshStandardMaterial({ map: grassT.map, roughness: 0.95, color: 0xd8f0b8 });
  { const g = new THREE.PlaneGeometry(1600, 400); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; W0.add(m); }
  // track: ballast + sleepers + rails
  const gravT = TX.gravel(9); gravT.map.repeat.set(400, 1); gravT.bump.repeat.set(400, 1);
  const ballM = new THREE.MeshStandardMaterial({ map: gravT.map, bumpMap: gravT.bump, bumpScale: 2, roughness: 0.95, color: 0xb8b0a8 });
  { const sh = new THREE.Shape(); sh.moveTo(-3.0, 0); sh.lineTo(-1.9, RAIL.ballast); sh.lineTo(1.9, RAIL.ballast); sh.lineTo(3.0, 0); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: 3000, bevelEnabled: false, UVGenerator: { generateTopUV: (gg, v, a, b, c) => [new THREE.Vector2(v[a * 3 + 2] / 7.5, v[a * 3] / 6), new THREE.Vector2(v[b * 3 + 2] / 7.5, v[b * 3] / 6), new THREE.Vector2(v[c * 3 + 2] / 7.5, v[c * 3] / 6)], generateSideWallUV: (gg, v, a, b, c, d) => [a, b, c, d].map((i) => new THREE.Vector2(v[i * 3 + 2] / 7.5, (v[i * 3] + v[i * 3 + 1]) / 6)) } });
    g.rotateY(Math.PI / 2); g.translate(-2400, 0, 0); const m = new THREE.Mesh(g, ballM); m.receiveShadow = true; W0.add(m); gravT.map.repeat.set(1, 1); gravT.bump.repeat.set(1, 1); }
  { const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.15, 2.7), new THREE.MeshStandardMaterial({ color: 0x7a7470, roughness: 0.9, map: TX.concrete(3, '#8a8680').map }), 1100); let n = 0; const m4 = new THREE.Matrix4();
    for (let x = -320; x < 280; x += 0.55) { if (Math.abs(x) < 3.7) continue; m4.makeTranslation(x, RAIL.ballast + 0.0, 0); sl.setMatrixAt(n++, m4); } sl.count = n; sl.receiveShadow = true; sl.castShadow = true; W0.add(sl); }
  const railM = metal(0x8a8c90, 0.35); const railTopM = metal(0xd8dce0, 0.18);
  for (const s of [-1, 1]) { const z = s * RAIL.gauge / 2; const L = 3000, x0 = -2400 + L / 2;
    const parts = [[0.07, 0.05, railTopM, RAIL.top - 0.025], [0.02, 0.07, railM, RAIL.top - 0.085], [0.14, 0.02, railM, RAIL.top - 0.13]];
    for (const [w, h, m, y] of parts) { const b = new THREE.Mesh(new THREE.BoxGeometry(L, h, w), m); b.position.set(x0, y, z); b.castShadow = true; b.receiveShadow = true; W0.add(b); } }
  // road with ramps + crossing deck
  const asphT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#4c4c50'; c.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.12})`; c.fillRect(r() * w, r() * h, 2, 2); } }, [1, 1]);
  const asphM = new THREE.MeshStandardMaterial({ map: asphT, roughness: 0.9 });
  const roadStrip = (z0, z1, xw, mat, yOff = 0, sx = 3.6) => { const n = Math.max(2, Math.ceil(Math.abs(z1 - z0) / 0.5)); const g = new THREE.PlaneGeometry(xw * 2, Math.abs(z1 - z0), 1, n); g.rotateX(-Math.PI / 2); g.translate(0, 0, (z0 + z1) / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { p.setY(i, roadY(p.getZ(i)) + yOff); uv.setXY(i, p.getX(i) / sx, p.getZ(i) / sx); } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m; };
  for (const [a, b] of [[3.4, 160], [-160, -3.4]]) { W0.add(roadStrip(a, b, 3.6, asphM, 0.005));
    const lines = new THREE.MeshStandardMaterial({ color: 0xf2f0e6, roughness: 0.7 });
    for (const x of [-3.3, 3.3]) { const l = roadStrip(a, b, 0.07, lines, 0.012); l.position.x = x; W0.add(l); }
    for (let z = Math.min(a, b); z < Math.max(a, b) - 1; z += 4.5) { if (Math.abs(z) < 9) continue; const l = roadStrip(z, z + 2.5, 0.07, lines, 0.012); W0.add(l); }
    const stop = roadStrip(Math.sign(a) * 10.5, Math.sign(a) * 10.9, 1.7, lines, 0.012); stop.position.x = Math.sign(a) > 0 ? 1.7 : -1.7; W0.add(stop); }
  { const deckT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#8a8680'; c.fillRect(0, 0, w, h); const r = rng(12); for (let i = 0; i < 6000; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.1})`; c.fillRect(r() * w, r() * h, 3, 3); } c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 6; for (let x = 0; x <= w; x += 128) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += 32) { c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(0, y, w, 6); } });
    const dm = new THREE.MeshStandardMaterial({ map: deckT, roughness: 0.85 });
    for (const [z0, z1] of [[-3.4, -0.84], [-0.68, 0.68], [0.84, 3.4]]) { const b = box(W0, 7.4, 0.2, z1 - z0, dm, 0, DECK - 0.1, (z0 + z1) / 2); b.castShadow = false; }
    const rub = sm(0x1e1e20, { roughness: 0.8 }); for (const z of [-0.95, -0.57, 0.57, 0.95]) box(W0, 7.4, 0.04, 0.04, rub, 0, DECK - 0.01, z).castShadow = false; }
  // crossing equipment
  const sigs = []; for (const [x, z, ry] of [[-4.4, 6.0, 0], [4.4, -6.0, Math.PI]]) { const s = makeSignal(); s.position.set(x, 0, z); s.rotation.y = ry; W0.add(s); sigs.push(s); }
  const bars = []; for (const [x, z, ry] of [[-4.0, -6.8, 0], [4.0, 6.8, Math.PI]]) { const b = makeBarrier(4.2); b.position.set(x, 0, z); b.rotation.y = ry; W0.add(b); bars.push(b); }
  const plate = makePlate(); plate.position.set(...PLATE); W0.add(plate);
  for (const [x, z, ry] of [[-4.6, -55, Math.PI], [4.6, 55, 0], [-4.6, 20, 0], [4.6, -20, Math.PI]]) { const w = makeWarnSign(); w.position.set(x, 0, z); w.rotation.y = ry; W0.add(w); }
  const booth = makeBooth(); booth.position.set(8.5, 0, -9.0); booth.rotation.y = -0.3; W0.add(booth);
  // telegraph poles along the track
  { const pg = new THREE.Group(); const wood = sm(0x6a4a30, { roughness: 0.9 }); for (let x = -900; x < 500; x += 45) { const z = -6.2; cyl(pg, 0.11, 0.14, 7.5, wood, x, 3.75, z, 8); box(pg, 0.12, 0.12, 1.8, wood, x, 7.0, z); for (const dz of [-0.7, 0.7]) cyl(pg, 0.05, 0.05, 0.14, sm(0xf2f2f0), x, 7.12, z + dz, 8); }
    const wireM = sm(0x2a2a2a); for (const dz of [-0.7, 0.7]) { const w = new THREE.Mesh(new THREE.BoxGeometry(1400, 0.025, 0.025), wireM); w.position.set(-200, 7.15, -6.2 + dz); pg.add(w); }
    const bp = bake(pg); bp.traverse((o) => { if (o.isMesh) o.castShadow = true; }); W0.add(bp); }
  // trees: belts along the track + scattered (instanced)
  const leafBumpT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 700; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(r() * w, r() * h, 4 + r() * 6, 2 + r() * 3, r() * 3, 0, 7); c.fill(); } }, [2, 2], false);
  { const r = rng(77); const pts = [];
    for (const side of [-1, 1]) for (let x = -2300; x < 700; x += 5.5 + r() * 3) { if (Math.abs(x) < 26 && side > 0) continue; for (let row = 0; row < (Math.abs(x) < 400 ? 3 : 2); row++) { const z = side * (24 + row * 6 + r() * 4) + (side < 0 && Math.abs(x) < 20 ? -10 : 0); pts.push([x + r() * 3, z, 4 + r() * 4, Math.abs(x) < 350]); } }
    for (let i = 0; i < 70; i++) { const x = -60 + r() * 120, z = (r() > 0.5 ? 1 : -1) * (40 + r() * 80); pts.push([x, z, 4 + r() * 5, true]); }
    const crownG = new THREE.IcosahedronGeometry(1, 3), crownG2 = new THREE.IcosahedronGeometry(1, 1); const trunkG = new THREE.CylinderGeometry(0.12, 0.2, 1, 8); trunkG.translate(0, 0.5, 0);
    const near = pts.filter((p) => p[3]), far = pts.filter((p) => !p[3]);
    const lm = new THREE.MeshStandardMaterial({ roughness: 0.8, bumpMap: leafBumpT, bumpScale: 3 }); const tm = new THREE.MeshStandardMaterial({ color: 0x6a4a30, roughness: 0.9 });
    const cN = new THREE.InstancedMesh(crownG, lm, near.length * 3); const cF = new THREE.InstancedMesh(crownG2, lm, far.length); const tN = new THREE.InstancedMesh(trunkG, tm, near.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), cols = [0x4f9a3a, 0x5aa83a, 0x3f8a3a, 0x6ab048, 0x4a8a30];
    near.forEach(([x, z, h], i) => { tN.setMatrixAt(i, m4.compose(V3(x, 0, z), q, V3(1, h * 0.55, 1))); for (let k = 0; k < 3; k++) { const s = h * (0.28 + 0.06 * k) * (0.9 + hash(i * 3 + k) * 0.25); cN.setMatrixAt(i * 3 + k, m4.compose(V3(x + (hash(i + k) - 0.5) * h * 0.25, h * (0.55 + 0.17 * k), z + (hash(i * 7 + k) - 0.5) * h * 0.25), q, V3(s, s * 0.9, s))); cN.setColorAt(i * 3 + k, new THREE.Color(cols[(i + k) % 5])); } });
    far.forEach(([x, z, h], i) => { const s = h * 0.45; cF.setMatrixAt(i, m4.compose(V3(x, h * 0.6, z), q, V3(s, s * 1.1, s))); cF.setColorAt(i, new THREE.Color(cols[i % 5])); });
    for (const m of [cN, tN, cF]) { m.castShadow = true; m.receiveShadow = true; W0.add(m); } }
  // grass tufts + bushes near the crossing
  { const r = rng(9); const g = new THREE.ConeGeometry(0.06, 0.4, 4); g.translate(0, 0.2, 0); const tuft = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x5a9a3a, roughness: 0.9 }), 2200); let n = 0; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < 2200; i++) { const x = -45 + r() * 90, z = -30 + r() * 60; if (Math.abs(x) < 4.2 || Math.abs(z) < 3.4) continue; q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5)); const s = 0.7 + r() * 0.9; tuft.setMatrixAt(n, m4.compose(V3(x, 0, z), q, V3(s, s, s))); tuft.setColorAt(n++, new THREE.Color().setHSL(0.26 + r() * 0.06, 0.5, 0.32 + r() * 0.12)); }
    tuft.count = n; W0.add(tuft);
    const bushG = new THREE.IcosahedronGeometry(1, 2); const bush = new THREE.InstancedMesh(bushG, new THREE.MeshStandardMaterial({ roughness: 0.8, bumpMap: leafBumpT, bumpScale: 3 }), 60); let nb = 0;
    for (let i = 0; i < 60; i++) { const x = -40 + r() * 80, z = (r() > 0.5 ? 1 : -1) * (5 + r() * 14); if (Math.abs(x) < 6 || (x < -1 && x > -16 && z > 0)) continue; const s = 0.5 + r() * 0.8; bush.setMatrixAt(nb, m4.compose(V3(x, s * 0.5, z), q.identity(), V3(s * 1.3, s, s * 1.2))); bush.setColorAt(nb++, new THREE.Color().setHSL(0.27 + r() * 0.05, 0.5, 0.3 + r() * 0.1)); }
    bush.count = nb; bush.castShadow = true; W0.add(bush); }
  // distant hills
  { const hm = new THREE.MeshStandardMaterial({ color: 0x7aa860, roughness: 1 }); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + 0.3; const d = 900 + hash(i) * 700; const h = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), hm); h.position.set(Math.cos(a) * d, -20, Math.sin(a) * d); h.scale.set(220 + hash(i * 3) * 200, 70 + hash(i * 5) * 60, 220 + hash(i * 7) * 160); W0.add(h); } }

  // ---------- car, frog, props ----------
  const carRoot = new THREE.Group(); scene.add(carRoot); const carOff = new THREE.Group(); carOff.position.y = -HC; carRoot.add(carOff);
  const car = makeCar(0x3f9ae0); car.rotation.y = -Math.PI / 2; car.position.y = DECK; carOff.add(car);
  const frog = makeFrog(); frog.group.scale.setScalar(FS); scene.add(frog.group);
  const key = makeKey(); key.scale.setScalar(1.6); scene.add(key);
  const bag = makeBag(); const passport = makePassport();
  { const b = car.userData.body; bag.position.set(CAR.seatX + 0.02, CAR.seatY, -CAR.drvZ + 0.02); bag.rotation.y = 0.3; b.add(bag); passport.position.set(CAR.seatX + 0.2, CAR.seatY + 0.01, -CAR.drvZ - 0.18); passport.rotation.y = 0.5; b.add(passport); }
  const phoneTex = (() => { const c = document.createElement('canvas'); c.width = 150; c.height = 300; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.c = c; return t; })();
  const phone = makePhone(phoneTex); frog.hands[0].add(phone); phone.rotation.set(0, 0, 0); phone.position.set(0, -0.06, 0.03); phone.scale.setScalar(1.4);
  // plasticine look (frog, car, key, bag)
  const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
  const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
  { const done = new Set(); for (const root of [frog.group, car, key, bag]) root.traverse((o) => { if (!o.isMesh || Array.isArray(o.material) || !o.material.isMeshStandardMaterial || o === frog.faceMesh || done.has(o.material) || o.material.transparent || o.material.userData.noClay || o.userData.noClay) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = root === car ? 3.0 : 6.0; m.roughness = Math.max(m.roughness, 0.45); m.metalness = 0; m.needsUpdate = true; });
    frog.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const SIGS = [...sigs.map((s) => s.userData.lamps), ...bars.map((b) => [b.userData.lampM])];
  // ---------- train ----------
  const train = makeTrain(16); scene.add(train); const TRAIN_LEN = train.userData.length;
  // ---------- debris / puffs / sparks ----------
  const DN = 90; const dGeo = new THREE.BoxGeometry(1, 1, 1);
  const debris = new THREE.InstancedMesh(dGeo, new THREE.MeshStandardMaterial({ roughness: 0.5 }), DN); debris.frustumCulled = false; debris.castShadow = true; scene.add(debris);
  const DEB = []; { const r = rng(5); for (let i = 0; i < DN; i++) { const kind = i < 30 ? 'glass' : i < 62 ? 'paint' : 'dark'; const sz = kind === 'glass' ? [0.08 + r() * 0.12, 0.01, 0.06 + r() * 0.1] : kind === 'paint' ? [0.2 + r() * 0.45, 0.03, 0.15 + r() * 0.3] : [0.1 + r() * 0.25, 0.08 + r() * 0.12, 0.1 + r() * 0.2];
      DEB.push({ kind, sz, p0: V3((r() - 0.5) * 1.2, 0.6 + r() * 1.2, (r() - 0.5) * 3.5), v: V3(V * (0.45 + r() * 0.9), 2 + r() * 7, (r() - 0.5) * 16), w: V3(r() * 20 - 10, r() * 20 - 10, r() * 20 - 10) });
      debris.setColorAt(i, new THREE.Color(kind === 'glass' ? 0xcfeaf8 : kind === 'paint' ? 0x3f9ae0 : 0x2a2a2e)); } }
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; for (let i = 0; i < 60; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0x8a7a68, transparent: true, opacity: 0.6, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const sparkM = new THREE.MeshBasicMaterial({ color: 0xffc860, toneMapped: false }); const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.02, 0.22), sparkM, 240); sparks.frustumCulled = false; scene.add(sparks);
  const flyKey = key;

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.32, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new RailHUD(renderer, W, Hh);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler();

  const blink = (t, ph = 0) => ((t + ph) % 3.1) < 0.11;
  const frogPos = (t) => heroAt(t).pos;
  function camAt(t) {
    const ev = (k) => { if (!k[5]) return k; let o = [0, 0, 0]; if (k[5] === 'F') o = frogPos(t); if (k[5] === 'TR') { const sc = sceneAt(t); o = [trainShot(t).x, 0, 0]; } return [k[0], k[1].map((v, j) => v + o[j]), k[2].map((v, j) => v + o[j]), k[3], k[4], k[5]]; };
    if (t <= CK[0][0]) return ev(CK[0]);
    for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1]; if (t <= b[0]) { const A = ev(a), B = ev(b); if (b[4] === 'cut') return A; const u = clamp((t - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? whipE(u) : smoother(u); return [t, A[1].map((v, j) => lerp(v, B[1][j], k)), A[2].map((v, j) => lerp(v, B[2][j], k)), lerp(A[3], B[3], k)]; } }
    return ev(CK[CK.length - 1]);
  }
  // train placement for the train-only scene
  function trainShot(t) {
    if (t < 9.3) return { x: -330 + V * (t - 7.5), braking: false };
    if (t < 10.3) return { x: -330 + V * 1.8 + V * (t - 9.3) - 1.5 * (t - 9.3) ** 2, braking: true };
    return { x: -1560 + 16 * (t - 10.3), braking: true };
  }

  return {
    render(t) {
      if (CAMS.length) { const c = CAMS.find((q) => Math.abs(q[0] - t) < 1e-3); DBG = c ? c[1] : null; }
      const sc = sceneAt(t); const s = stateT(t, sc);
      skyMat.uniforms.time.value = t;
      const aerial = sc === 'train' && t > 10.2;
      scene.fog.near = aerial ? 4000 : 140; scene.fog.far = aerial ? 9000 : 900;
      // ---- train ----
      let tf = trainFront(s, sc), braking = false; if (sc === 'train') { const ts = trainShot(t); tf = ts.x; braking = ts.braking; }
      train.visible = tf !== null; if (train.visible) { train.position.set(tf, RAIL.top, 0); for (const pt of train.userData.parts) pt.obj.visible = tf + pt.x0 - pt.len < 400 && tf + pt.x0 > -2600; }
      if (sc !== 'train' && tf !== null && s > hitTime[sc]) braking = true;
      const lampOn = train.visible ? 1 : 0; if (train.userData.lampM) train.userData.lampM.emissiveIntensity = 2.2 * lampOn;
      headL.intensity = train.visible && tf > -60 && tf < 40 ? 30 : 0; if (train.visible) headL.position.set(tf + 2, 4.3, 0);
      // ---- crossing signals ----
      const danger = !(sc === 'call' || sc === 'train'); const ph = Math.floor(t * 2.2) % 2;
      SIGS.forEach((L, i) => L.forEach((m, j) => { m.emissiveIntensity = danger ? ((j + ph) % 2 ? 0.15 : 3.0) : 0; m.color.setHex(danger && (j + ph) % 2 === 0 ? 0xff4030 : 0x5a1010); }));
      bars.forEach((b) => (b.userData.arm.rotation.z = danger ? 0 : 1.45)); redL.intensity = danger ? 6 * (ph ? 0.6 : 1) : 0; redL.position.set(-4.4, 2.6, 6.5);
      // ---- car ----
      const H = heroAt(t);
      let cs = { x: CAR_X, y: HC, z: 0, roll: 0, yaw: 0, crush: 0 }; const th = hitTime[sc]; const hitU = th !== undefined ? s - th : -1;
      if (sc !== 'train' && sc !== 'call' && hitU > 0) cs = carFly(hitU, flyMode[sc]);
      carRoot.visible = sc !== 'train'; carRoot.position.set(cs.x, cs.y, cs.z); carRoot.rotation.set(cs.roll, cs.yaw, 0, 'YXZ');
      { const b = car.userData.body; b.scale.set(1, 1 - 0.1 * cs.crush, 1 - 0.28 * cs.crush); b.position.z = -0.2 * cs.crush; car.userData.glassMat.opacity = 0.22 * (1 - cs.crush); car.userData.glassMat.visible = cs.crush < 0.99; }
      car.userData.door.rotation.y = -1.15 * H.door * (1 - cs.crush);
      car.userData.wheels.forEach((w) => (w.rotation.z = 0));
      // shake while cranking
      if ((sc === 'hook' && s < T.DEAD) || sc === 'try') { carRoot.position.y += Math.sin(t * 47) * 0.008; carRoot.rotation.x += Math.sin(t * 31) * 0.004; }
      bag.visible = passport.visible = true;
      // ---- frog ----
      frog.group.visible = sc !== 'train'; frog.group.position.set(...H.pos); frog.group.rotation.set(0, H.ry, 0);
      let F = H.f; if (H.blinkOK && F.eyes === 'open' && blink(t, 0.3)) F = { ...F, eyes: 'closed' }; frog.gaze = H.gaze; frog.pose(H.p); frog.setFace(F);
      phone.visible = H.phone; if (phone.visible) drawPhone(t);
      // ---- key ----
      key.visible = sc === 'hook' || sc === 'iron';
      if (sc === 'hook') { frog.group.updateMatrixWorld(true);
        if (H.key === 'fly' && s > T.THROW + 0.14) { const u = seg(s, T.THROW + 0.14, 2.82); const p0 = V3(-0.6, 2.05, 0.15), c = camAt(2.8)[1]; const p1 = V3(c[0] - 0.25, c[1] - 0.02, c[2] - 0.05); key.position.lerpVectors(p0, p1, easeIn(u * 0.7 + u * 0.3)); key.position.y += Math.sin(u * Math.PI) * 0.3; key.rotation.set(u * 14, u * 9, u * 4); key.visible = u < 0.999; }
        else if (H.key === 'hand') { frog.hands[1].getWorldPosition(key.position); key.rotation.set(0, 0, Math.PI); }
        else { key.position.set(CAR_X - CAR.drvZ - 0.2, DECK + 1.03, 0.6); key.rotation.set(0, Math.PI / 2, Math.PI / 2 + Math.sin(t * 30) * 0.3 * (s < T.DEAD ? 1 : 0)); } }
      if (sc === 'iron') { const u = t - T.I_HIT; if (u < 0) key.visible = false; else { const p0 = V3(CAR_X, 1.6, 0), p1 = V3(-6.35, 0.06, 11.6); const k = clamp(u / 1.15); key.position.lerpVectors(p0, p1, k); key.position.y = lerp(1.6, 0.06, k) + Math.sin(k * Math.PI) * 6; if (k >= 1) { const b = Math.max(0, Math.sin((u - 1.15) * 14) * Math.exp(-(u - 1.15) * 6)) * 0.12; key.position.y = 0.06 + b; } key.rotation.set(k < 1 ? u * 12 : Math.PI / 2, k < 1 ? u * 7 : 0.6, k < 1 ? u * 5 : 0); } }
      // ---- debris ----
      { let n = 0; if (hitU > 0 && sc !== 'call') { const side = flyMode[sc] === 'side'; for (let i = 0; i < DN; i++) { const D = DEB[i]; const v = D.v.clone(); if (side) v.z -= 4; const p0 = V3(CAR_X + D.p0.x, D.p0.y, D.p0.z);
            let u = hitU; const tl = (v.y + Math.sqrt(v.y * v.y + 2 * 9.8 * Math.max(0.01, p0.y - 0.05))) / 9.8; let x, y, z, spin = 1;
            if (u < tl) { x = p0.x + v.x * u; y = p0.y + v.y * u - 4.9 * u * u; z = p0.z + v.z * u; } else { const xl = p0.x + v.x * tl, zl = p0.z + v.z * tl; const du = u - tl; const k = (1 - Math.exp(-3 * du)) / 3; x = xl + v.x * 0.4 * k; z = zl + v.z * 0.4 * k; y = 0.04 + groundY(x, z) * 0.9; spin = Math.exp(-3 * du); u = tl + k; }
            m4.compose(V3(x, y, z), qq.setFromEuler(eu.set(D.w.x * u, D.w.y * u, D.w.z * u)), V3(...D.sz)); debris.setMatrixAt(n++, m4); } }
        debris.count = n; debris.instanceMatrix.needsUpdate = true; debris.visible = n > 0; }
      // ---- puffs: exhaust smoke (stall), impact dust ----
      { let n = 0; const put = (p, sc2, col, op) => { if (n >= puffs.length) return; const q = puffs[n++]; q.visible = true; q.position.copy(p); q.scale.setScalar(sc2); q.material.color.setHex(col); q.material.opacity = op; };
        const ex = V3(CAR_X, DECK + 0.4, -2.2); if ((sc === 'hook' && s > T.DEAD - 0.05 && s < T.DEAD + 1.4) || (sc === 'try' && s < 6.9)) { const st = sc === 'hook' ? T.DEAD - 0.05 : 3.9; for (let i = 0; i < 8; i++) { const u = ((s - st) * (sc === 'hook' ? 0.9 : 0.6) + i / 8) % 1; if (sc === 'hook' && s - st < i * 0.08) continue; put(V3(ex.x + Math.sin(i * 3) * 0.3 * u, ex.y + u * 1.2, ex.z - u * 1.6), 0.3 + u * 1.2, 0x2a2a2a, 0.55 * (1 - u)); } }
        if (hitU > 0 && sc !== 'call') for (let i = 0; i < 26; i++) { const u = hitU * (0.6 + hash(i) * 0.6); if (u > 2.5) continue; const a = hash(i * 3) * 6.28; put(V3(XHIT + 1 + u * (3 + hash(i * 5) * 8), 0.6 + u * (0.8 + hash(i * 7) * 1.5), Math.cos(a) * u * 3), 1.2 + u * 2.5, 0x9a8a78, 0.6 * (1 - u / 2.5)); }
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      // ---- sparks under braking wheels ----
      { let n = 0; if (braking && train.visible) { const wx = [-3.8, -14.2, -22.0, -32.4].flatMap((b) => [b - 1.4, b, b + 1.4]); for (let i = 0; i < 240; i++) { const w = wx[i % wx.length]; const life = (t * 3 + hash(i)) % 1; const side = i % 2 ? 1 : -1; const x = tf + w - life * 2.5, y = RAIL.top + 0.02 + life * (0.3 + hash(i * 3) * 0.4) - life * life * 0.6, z = side * (RAIL.gauge / 2 + 0.05 + life * hash(i * 7) * 0.6); m4.compose(V3(x, y, z), qq.setFromEuler(eu.set(0, Math.PI / 2 + (hash(i * 5) - 0.5) * 0.8, 0.3)), V3(1, 1, 1 - life)); sparks.setMatrixAt(n++, m4); } }
        sparks.count = n; sparks.instanceMatrix.needsUpdate = true; sparks.visible = n > 0; }
      // ---- grade ----
      grade.uniforms.time.value = t;
      const frz = (sc === 'hook' && t > T.H_FRZ && t < T.H_REW) || (sc === 'try' && t > T.T_FRZ) || (sc === 'wrong' && t > T.W_FRZ && t < T.W_REW);
      grade.uniforms.sat.value = sc === 'try' && t > T.T_FRZ ? 0.0 : frz ? 0.6 : 1.12; grade.uniforms.contrast.value = frz ? 1.15 : 1.06;
      grade.uniforms.tint.value.set(1, 1, 1); if (sc === 'wrong' && t > T.W_FRZ && t < T.W_REW) grade.uniforms.tint.value.set(1.15, 0.85, 0.85);
      grade.uniforms.vhs.value = (t > T.H_REW && t < T.TRY) || (t > T.W_REW && t < 21.0) ? 1 : 0;
      const flp = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(t - tt) / w) * a;
      grade.uniforms.flash.value = flp(T.H_HIT, 0.1, 0.7) + flp(T.W_HIT, 0.1, 0.6) + flp(T.R_HIT, 0.1, 0.6) + flp(T.I_HIT, 0.1, 0.6) + flp(T.R1, 0.08, 0.25) + flp(T.R2, 0.08, 0.25) + flp(T.R3, 0.08, 0.25) + flp(T.T_FRZ, 0.06, 0.5);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.up.set(0, 1, 0); if (aerial) cam.up.set(1, 0, 0);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG && !aerial) { const d = Math.min(30, Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2])); const amp = 0.003 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.06 * pk);
        cam.lookAt(...ct1); cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      // impact shake
      let shake = 0; for (const [ht, a] of [[T.H_HIT, 0.06], [T.W_HIT, 0.05], [T.R_HIT, 0.05], [T.I_HIT, 0.06]]) if (t > ht && t < ht + 0.8) shake += Math.sin(t * 61) * a * Math.exp(-(t - ht) * 5);
      if (train.visible && !aerial) { const dx = Math.abs(cam.position.x - tf), dz = Math.abs(cam.position.z); if (dx < 30 && dz < 12) shake += Math.sin(t * 37) * 0.012 * (1 - dx / 30); }
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.5; }
      cam.updateProjectionMatrix();
      camPrev.up.copy(cam.up); camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1); if (fp.distanceTo(V3(...cp1)) > 40) fp.copy(V3(...cp1)).lerp(V3(...ct1), 40 / fp.distanceTo(V3(...cp1))); const a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.03) vel.setLength(0.03);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 6 || sceneAt(t) !== sceneAt(t - 1 / 30) || aerial) vel.set(0, 0);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-0.9);
      // sun follows the action
      { const tg = V3(ct1[0], Math.max(0, Math.min(ct1[1], 3)), ct1[2]); if (tg.distanceTo(V3(...cp1)) > 40) tg.copy(V3(...cp1)).lerp(tg, 40 / tg.distanceTo(V3(...cp1))); if (aerial) tg.set(-700, 0, 0); sun.target.position.copy(tg); sun.position.copy(tg).add(V3(-22, 40, 34)); sun.shadow.camera.updateProjectionMatrix(); }
      sun.castShadow = !aerial && !QS.get('noshadow'); if (QS.get('nobloom')) bloom.enabled = false;
      composer.render();
      hud.draw(t, cam, { sc, s, frog, H, tf, carRoot, cs, plate, CAR_X, XHIT, trainShot, key, aerial, PLATE });
    },
  };
  function drawPhone(t) {
    const c = phoneTex.userData.c, g = c.getContext('2d'); const W = c.width, H = c.height; g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    if (t > 36 && t < 52) { g.fillStyle = '#1a2a4a'; g.fillRect(0, 0, W, H); g.fillStyle = '#2ad85a'; g.beginPath(); g.arc(W / 2, H - 50, 26, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '800 22px Mont'; g.textAlign = 'center'; g.fillText(t > 39.5 ? '112' : 'ДИСПЕТЧЕР', W / 2, 90); g.font = '800 14px Mont'; g.fillText('вызов...', W / 2, 120); phoneTex.needsUpdate = true; return; }
    g.fillStyle = '#e8302a'; g.fillRect(0, 0, W, 70); g.fillStyle = '#ffb21f'; g.beginPath(); g.arc(W / 2, 80, 30, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = '800 30px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Д', W / 2, 82);
    g.font = '800 22px Mont'; g.fillText('ДОКМАН', W / 2, 135); const sub = t > T.TAP; g.fillStyle = sub ? '#bdbdbd' : '#e8302a'; g.beginPath(); g.roundRect(18, 160, W - 36, 36, 18); g.fill(); g.fillStyle = '#fff'; g.font = '800 14px Mont'; g.fillText(sub ? 'ВЫ ПОДПИСАНЫ' : 'ПОДПИСАТЬСЯ', W / 2, 179);
    for (let i = 0; i < 2; i++) { g.fillStyle = '#d8d8d8'; g.fillRect(14, 210 + i * 44, W - 28, 36); } phoneTex.needsUpdate = true;
  }
}
export { T, CAR_X, XHIT, PLATE };
