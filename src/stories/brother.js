// «Тайник от брата» — cutaway house, plasticine characters, 9:16, 30 fps. Times = voice-over times (audio/brother_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import * as TX from '../tex.js';
import { BroHUD } from './brother_hud.js';
import { L, V3, sm, metal, box, cyl, shadowAll, tex, poster, makeCommode, makeTV, makeBeanbag, makeBed, makeMomBed, makeNightstand, makeDesk, makeFridge, makeKitchenTable, makeCounter,
  makeBracket, makeBeam, makeDoor, makeFoamPanel, makeBookcase, makeTree, makeBush, makeGamepad, makeDrill, makeHammer, makeGlass, makeScrewdriver, makePoleSaw, makeHeadphones, makeCap, makeClock } from './brother_models.js';

export const DURATION = 76.45;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time
const { F2, ZB, PX0, PX1, DZ0, DZ1, SX0, SX1 } = L;

// ---------- key times (voice) ----------
const T_SLAM = 1.38, T_WIDE = 4.06, HITS = [7.7, 8.6, 9.6], T_AWAY = 10.62, T_BR1 = 11.94, T_BR2 = 12.66, T_LIFT = 13.36, T_DROP = 14.25, T_CASTLE = 16.02, T_RAM = 16.45,
  T_NIGHT = 17.1, T_GLASS = 17.56, T_HEAR = 19.42, T_2AM = 21.04, T_RUN = 22.04, T_MOM = 23.1, T_WALL = 24.3, T_AIR = 25.78, T_FOAM = 27.0, T_SIREN = 28.32, T_GLOW = 31.52, T_SEE = 32.24,
  HAMS = [35.3, 35.7, 36.1], T_STRIP = 36.36, T_DARK = 37.7, T_DAY = 39.6, T_CLIMB = 40.1, T_CRAWL = 41.8, T_SQUISH = 43.0, T_WIN = 43.42, T_SAW = 44.08, T_BREAK = 45.14, T_LAND = 45.62,
  T_MOMUP = 47.34, T_FIND = 48.08, T_GATE = 49.1, T_SCREW = 50.08, T_OFF = 50.84, T_BOOK = 51.97, T_SET = 53.25, T_PULL = 56.08, T_OPEN = 56.6, T_IN = 57.3, T_SHUT = 58.18, T_GONE = 58.6,
  T_PLAY = 60.1, T_SIT = 60.94, T_PAD = 61.5, T_DEAD = 62.74, T_FB0 = 64.92, T_FB1 = 65.55, T_FB2 = 69.54, T_SNEAK = 65.6, T_INSIDE = 66.54, T_NODOOR = 67.28, T_ALLDAY = 68.46,
  T_UNDER = 69.98, T_OUT = 71.44, T_WALLED = 72.62, T_END = 74.14;
const FB_TS = 51.99; // world state during the flashback replay
const fbReplay = (t) => t >= T_FB1 && t < T_FB2;
const stateT = (t) => (DBT ? DBT : t >= T_FB0 && t < T_FB1 ? lerp(64.0, FB_TS, smoother(seg(t, T_FB0 + 0.05, T_FB1 - 0.05))) : fbReplay(t) ? FB_TS : t);
// night: 17.1 .. 39.6
const nightK = (ts) => smooth(seg(ts, T_NIGHT - 0.1, T_NIGHT + 0.25)) * (1 - smooth(seg(ts, T_DAY - 0.25, T_DAY + 0.1)));

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.28 }, grain: { value: 0.018 }, sat: { value: 1.18 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 }, sepia: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs, sepia; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      c = mix(c, vec3(l*1.08, l*0.95, l*0.78), sepia);
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs * 0.08);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- commode position ----------
const CX0 = 1.6, CX1 = -0.6; // hook: pushed from CX0 to the door
const commodeX = (ts) => { if (ts < T_SLAM) return lerp(CX0, CX1, easeIn(seg(ts, 0.0, T_SLAM)) * 0.7 + seg(ts, 0, T_SLAM) * 0.3); let x = CX1; for (const h of HITS) x += 0.35 * easeOut(seg(ts, h, h + 0.16)); return x; };
const doorAngle = (ts, cx) => { // door hinge at z = DZ0, opens into the room (+x)
  if (ts < T_SLAM) { const o = smooth(seg(ts, 0.75, 1.15)) * 0.35; const lim = Math.asin(clamp(cx - 0.3 + 0.965 - 0.02, 0, 1)); return Math.min(o, lim); }
  if (ts < T_AWAY) { let a = Math.asin(clamp(cx - 0.3 + 0.965 - 0.06, 0, 1)); for (const h of HITS) a += 0.06 * Math.max(0, wobble(ts, h, 4, 9)); return a; }
  if (ts < T_AWAY + 0.5) return Math.asin(clamp(0.45 - 0.3 + 0.965 - 0.06, 0, 1)) * (1 - smooth(seg(ts, T_AWAY + 0.1, T_AWAY + 0.45)));
  if (ts > T_FIND - 0.1 && ts < T_GATE + 0.6) { const ph = (ts - T_FIND + 0.1) * 3.2; return Math.max(0, Math.sin(ph * Math.PI)) * 0.12; } // mom pushes: stopped by the beam
  return 0;
};

// ---------- camera: [t, pos, target, fov, ease] ----------
const P = (x, y, z) => [x, y, z];
const CK = [
  [1.38, P(-0.15, F2 + 1.05, 2.4), P(-0.85, F2 + 0.75, -1.2), 50],
  [1.75, P(-0.7, F2 + 1.3, 3.5), P(-1.3, F2 + 0.75, -1.2), 48],
  [2.9, P(-0.9, F2 + 1.25, 3.2), P(-1.6, F2 + 0.7, -1.2), 46],
  [3.2, P(1.95, F2 + 1.15, -1.25), P(2.4, F2 + 0.8, -2.95), 44, 'whip'],
  [3.95, P(1.95, F2 + 1.12, -1.1), P(2.4, F2 + 0.8, -2.95), 42],
  [4.45, P(-0.5, 4.35, 11.8), P(-0.6, 3.9, -1.6), 46, 'whip'],
  [6.45, P(-0.3, 4.3, 10.6), P(-0.5, 3.95, -1.6), 46],
  [6.85, P(-0.35, F2 + 1.25, 3.3), P(-1.25, F2 + 0.8, -1.2), 48, 'whip'],
  [10.5, P(-0.1, F2 + 1.3, 3.5), P(-0.95, F2 + 0.8, -1.2), 48],
  [11.0, P(1.3, F2 + 1.45, 1.4), P(-0.8, F2 + 1.1, -1.15), 42, 'whip'],
  [12.95, P(1.15, F2 + 1.4, 1.15), P(-0.8, F2 + 1.1, -1.2), 42],
  [13.5, P(1.7, F2 + 1.6, 2.5), P(-0.55, F2 + 1.0, -1.2), 45],
  [15.55, P(1.5, F2 + 1.55, 2.2), P(-0.6, F2 + 1.05, -1.2), 44],
  [15.95, P(-1.1, F2 + 1.55, 4.9), P(-1.3, F2 + 0.95, -1.2), 48, 'whip'],
  [17.0, P(-1.2, F2 + 1.5, 4.6), P(-1.4, F2 + 0.95, -1.2), 48],
  [17.45, P(-2.45, F2 + 1.1, -0.35), P(-1.25, F2 + 0.85, -2.35), 42, 'whip'],
  [19.3, P(-2.35, F2 + 1.05, -0.55), P(-1.25, F2 + 0.85, -2.35), 40],
  [19.75, P(2.65, F2 + 1.02, -2.5), P(1.9, F2 + 0.85, -0.4), 46, 'whip'],
  [20.9, P(2.55, F2 + 1.0, -2.4), P(1.9, F2 + 0.85, -0.4), 44],
  [21.3, P(-0.3, F2 + 1.6, 6.6), P(-0.2, F2 + 1.0, -1.5), 46, 'whip'],
  [22.0, P(-0.4, F2 + 1.6, 6.4), P(-0.3, F2 + 1.0, -1.5), 46],
  [22.45, P(-4.0, 3.1, 6.8), P(-4.3, 2.0, -1.6), 50, 'whip'],
  [22.9, P(-3.6, 1.6, 5.0), P(-3.6, 1.0, -1.8), 48],
  [23.25, P(-2.55, 1.55, 2.3), P(-2.85, 0.95, -2.1), 44],
  [23.5, P(-2.5, 1.5, 2.1), P(-2.85, 0.95, -2.1), 44],
  [23.9, P(1.7, F2 + 1.6, 2.7), P(-0.4, F2 + 1.15, -1.6), 46, 'whip'],
  [25.4, P(1.5, F2 + 1.55, 2.4), P(-0.4, F2 + 1.15, -1.6), 46],
  [25.85, P(-0.72, F2 + 1.5, 1.7), P(-0.7, F2 + 1.0, -2.6), 52, 'whip'],
  [26.85, P(-0.7, F2 + 1.4, 1.2), P(-0.7, F2 + 1.0, -2.6), 50],
  [27.25, P(1.8, F2 + 1.45, 1.4), P(-0.35, F2 + 1.3, -1.5), 46, 'whip'],
  [28.2, P(1.65, F2 + 1.4, 1.2), P(-0.35, F2 + 1.3, -1.5), 46],
  [28.65, P(-0.6, F2 + 1.55, 6.3), P(-0.5, F2 + 1.0, -1.5), 48, 'whip'],
  [31.4, P(-0.4, F2 + 1.5, 5.9), P(-0.45, F2 + 1.0, -1.5), 48],
  [31.85, P(-3.0, F2 + 0.75, 1.3), P(-1.6, F2 + 0.35, -1.2), 46, 'whip'],
  [33.0, P(-2.75, F2 + 0.4, 0.75), P(-1.3, F2 + 0.18, -1.2), 44],
  [34.45, P(-2.65, F2 + 0.38, 0.6), P(-1.25, F2 + 0.16, -1.2), 42],
  [34.85, P(-0.7, F2 + 1.6, 3.4), P(-0.75, F2 + 0.4, -1.2), 42, 'whip'],
  [37.3, P(-0.7, F2 + 1.45, 2.8), P(-0.75, F2 + 0.35, -1.2), 40],
  [37.75, P(-2.65, F2 + 0.45, 0.9), P(-1.3, F2 + 0.2, -1.2), 44, 'whip'],
  [39.4, P(-2.6, F2 + 0.42, 0.8), P(-1.3, F2 + 0.2, -1.2), 42],
  [39.95, P(6.6, 2.4, 7.6), P(7.7, 2.3, -1.9), 50, 'whip'],
  [41.35, P(6.5, 4.0, 7.0), P(7.2, 3.8, -1.9), 50],
  [42.9, P(5.7, 4.45, 4.3), P(5.5, 4.25, -1.9), 46],
  [43.35, P(5.75, 4.5, 4.1), P(5.45, 4.3, -1.9), 44],
  [43.75, P(6.4, 4.8, 5.6), P(6.1, 4.3, -1.9), 50],
  [45.1, P(6.4, 4.75, 5.5), P(6.15, 4.25, -1.9), 50],
  [45.55, P(6.5, 2.7, 6.6), P(6.3, 1.5, -1.6), 50],
  [46.1, P(6.4, 3.1, 7.2), P(6.2, 2.0, -1.7), 50],
  [47.2, P(6.3, 3.9, 9.6), P(6.0, 3.0, -1.9), 50],
  [47.65, P(-2.7, F2 + 1.5, 3.7), P(-1.9, F2 + 1.0, -1.2), 46, 'whip'],
  [48.0, P(-2.6, F2 + 1.45, 3.4), P(-1.8, F2 + 1.0, -1.2), 46],
  [48.35, P(-0.9, F2 + 1.45, 2.8), P(-0.9, F2 + 1.0, -1.2), 50, 'whip'],
  [49.8, P(-0.85, F2 + 1.4, 2.3), P(-0.9, F2 + 1.0, -1.2), 48],
  [50.15, P(-2.45, F2 + 1.4, 2.7), P(-1.45, F2 + 1.0, -1.3), 44, 'whip'],
  [51.3, P(-2.6, F2 + 1.6, 4.6), P(-2.3, F2 + 1.0, -1.4), 48],
  [52.1, P(-2.6, F2 + 1.6, 5.0), P(-2.5, F2 + 1.0, -1.4), 48],
  [53.3, P(-2.0, F2 + 1.6, 4.6), P(-1.8, F2 + 1.05, -1.3), 48],
  [54.5, P(-2.1, F2 + 1.6, 4.4), P(-1.85, F2 + 1.05, -1.3), 47],
  [54.95, P(-3.6, F2 + 1.5, 1.4), P(-1.3, F2 + 1.3, -1.2), 42, 'whip'],
  [55.95, P(-3.3, F2 + 1.5, 1.0), P(-1.35, F2 + 1.3, -1.15), 40],
  [56.25, P(-2.45, F2 + 1.48, -0.25), P(-1.42, F2 + 1.38, -1.0), 34],
  [56.6, P(-2.4, F2 + 1.47, -0.3), P(-1.42, F2 + 1.38, -1.0), 34],
  [57.1, P(-3.9, F2 + 1.6, 2.7), P(-1.5, F2 + 1.1, -1.3), 46],
  [58.1, P(-3.6, F2 + 1.6, 2.9), P(-1.2, F2 + 1.1, -1.3), 46],
  [58.55, P(-0.6, 4.0, 15.2), P(-0.6, 3.6, -1.6), 46, 'whip'],
  [60.0, P(-0.5, 4.0, 14.6), P(-0.6, 3.65, -1.6), 46],
  [60.4, P(1.6, F2 + 1.7, 2.9), P(1.8, F2 + 0.8, -1.6), 46, 'whip'],
  [61.4, P(1.7, F2 + 1.6, 2.6), P(1.85, F2 + 0.8, -1.6), 46],
  [61.8, P(2.55, F2 + 1.0, -2.5), P(1.9, F2 + 0.85, -0.4), 44, 'whip'],
  [62.6, P(2.5, F2 + 1.0, -2.45), P(1.9, F2 + 0.85, -0.4), 44],
  [62.95, P(2.3, F2 + 1.0, -2.3), P(1.9, F2 + 0.78, -0.4), 44],
  [64.85, P(2.25, F2 + 1.0, -2.2), P(1.9, F2 + 0.8, -0.4), 42],
  [65.2, P(-0.8, F2 + 1.6, 6.4), P(-0.6, F2 + 1.0, -1.5), 48, 'whip'],
  [65.6, P(-0.8, F2 + 1.55, 6.2), P(-0.7, F2 + 1.0, -1.5), 48],
  [66.6, P(-0.7, F2 + 1.35, 4.2), P(-0.8, F2 + 0.7, -1.3), 46],
  [67.9, P(-0.5, F2 + 1.35, 4.0), P(-0.5, F2 + 0.7, -1.3), 46],
  [68.35, P(2.2, F2 + 1.6, 2.7), P(2.5, F2 + 0.9, -1.8), 48, 'whip'],
  [69.45, P(2.3, F2 + 1.55, 2.5), P(2.6, F2 + 0.85, -1.8), 48],
  [69.85, P(3.5, F2 + 0.22, -0.2), P(3.7, F2 + 0.26, -1.6), 46, 'whip'],
  [71.4, P(3.5, F2 + 0.22, -0.35), P(3.7, F2 + 0.26, -1.6), 44],
  [72.0, P(2.4, F2 + 1.3, 2.9), P(2.5, F2 + 0.95, -1.0), 46],
  [72.5, P(2.4, F2 + 1.3, 2.7), P(2.5, F2 + 0.95, -1.0), 46],
  [72.75, P(2.4, F2 + 1.25, 2.2), P(2.5, F2 + 0.95, -1.0), 42],
  [73.3, P(2.4, F2 + 1.25, 2.3), P(2.5, F2 + 0.95, -1.0), 42],
  [74.9, P(1.2, 4.3, 13.5), P(0.9, 3.85, -1.6), 46],
  [76.45, P(1.1, 4.3, 13.0), P(0.9, 3.85, -1.6), 46],
];
// hook: tracking shot along the pushed commode
const hookCam = (t) => { const cx = commodeX(t); return [t, [cx + 1.5 - t * 0.45, F2 + 1.0 + t * 0.05, 2.3 + t * 0.2], [cx + 0.55 - t * 0.45, F2 + 0.85, -1.2], 52 - t * 1.5]; };
function camAt(t) {
  if (t < T_SLAM) return hookCam(t);
  for (let i = -1; i < CK.length - 1; i++) { const a = i < 0 ? hookCam(T_SLAM) : CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const BEATS = [T_SLAM, 3.4, ...HITS, T_BR1, T_DROP, T_RAM, T_2AM, T_MOM, T_FOAM, T_SEE, T_STRIP, T_SQUISH, T_BREAK, T_LAND, T_GATE, T_SET, T_OPEN, T_DEAD, T_UNDER, T_WALLED];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe8ff, 40, 140);
  const cam = new THREE.PerspectiveCamera(46, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3a9bff) }, hor: { value: new THREE.Color(0xbfe6ff) }, night: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float night; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, mix(vec3(1.0), vec3(0.2,0.25,0.45), night), smoothstep(0.5,0.75,cl)*smoothstep(0.0,0.3,vP.y)*0.75);
        vec2 sp = floor(vP.xy*260.0 + vP.z*17.0); float st = step(0.995, n(sp)) * smoothstep(0.05, 0.3, vP.y); c += vec3(st) * night; gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xeaf4ff, 0x9a8a70, 1.1); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35; }
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.5); sun.position.set(-7, 15, 13); sun.target.position.set(0, 2, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 14, top: 12, bottom: -6, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffe8d8, 0.55); fill.position.set(4, 4, 20); scene.add(fill);
  const moonGlow = canvasTex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.22, 'rgba(250,250,230,1)'); gr.addColorStop(0.26, 'rgba(200,220,255,0.35)'); gr.addColorStop(1, 'rgba(160,190,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonGlow, transparent: true, depthWrite: false, fog: false, toneMapped: false })); moon.position.set(40, 50, -120); moon.scale.setScalar(36); scene.add(moon);
  const roomL = new THREE.PointLight(0xfff0d8, 0, 9, 1.3); roomL.position.set(1.9, L.C2 - 0.35, -1.4); scene.add(roomL);
  const hallL = new THREE.PointLight(0xffe0b0, 0, 8, 1.3); hallL.position.set(-2.7, L.C2 - 0.35, -1.4); scene.add(hallL);
  const f1L = new THREE.PointLight(0xffe0b0, 0, 9, 1.3); f1L.position.set(-2.5, L.C1 - 0.3, -1.4); scene.add(f1L);
  const kitL = new THREE.PointLight(0xfff0d8, 0, 9, 1.3); kitL.position.set(2.0, L.C1 - 0.3, -1.4); scene.add(kitL);
  const tvL = new THREE.PointLight(0x60a0ff, 0, 6, 1.4); tvL.position.set(1.9, F2 + 1.15, -2.3); scene.add(tvL);
  const polR = new THREE.PointLight(0xff2a2a, 0, 6, 1.4); polR.position.set(1.2, F2 + 1.6, -1.8); scene.add(polR);
  const polB = new THREE.PointLight(0x2a5aff, 0, 6, 1.4); polB.position.set(2.6, F2 + 1.6, -1.8); scene.add(polB);
  const leakL = new THREE.PointLight(0x80b0ff, 0, 2.2, 1.6); leakL.position.set(-1.35, F2 + 0.08, -1.2); scene.add(leakL);
  const lampMom = new THREE.PointLight(0xffc070, 0, 4, 1.4); lampMom.position.set(-3.85, 0.85, -2.7); scene.add(lampMom);

  // ---------- house ----------
  const G = new THREE.Group(); scene.add(G);
  const cutT = tex.cut(); const cutM = new THREE.MeshStandardMaterial({ map: cutT, roughness: 0.9 });
  const wb = (x0, x1, y0, y1, z0, z1, mat = cutM, parent = G) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (ay > 0.5) uv.setXY(i, x / 1.5, z / 1.5); else if (ax > 0.5) uv.setXY(i, z / 1.5, y / 1.5); else uv.setXY(i, x / 1.5, y / 1.5); }
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  // plane on a wall: axis 'z' (faces +z at z), 'x+' (faces +x), 'x-' (faces -x); a0..a1 along the wall, y0..y1; tex repeat per metre
  const wp = (axis, a0, a1, y0, y1, c, mat, rep = [0.5, 0.37], parent = G) => { const gg = new THREE.PlaneGeometry(a1 - a0, y1 - y0); const uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (a1 - a0) + a0) * rep[0], uv.getY(i) * (y1 - y0) * rep[1] + (y0 % 3) * 0);
    const m = new THREE.Mesh(gg, mat); m.receiveShadow = true; if (axis === 'z') m.position.set((a0 + a1) / 2, (y0 + y1) / 2, c); else { m.rotation.y = axis === 'x+' ? Math.PI / 2 : -Math.PI / 2; m.position.set(c, (y0 + y1) / 2, (a0 + a1) / 2); if (axis === 'x+') { /* plane local +x = world -z */ for (let i = 0; i < uv.count; i++) uv.setX(i, -uv.getX(i)); } } parent.add(m); return m; };
  const wallM = (t, rx = 1, ry = 1) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }); };
  const roomT = tex.room(), hallT = tex.hall(), momT = tex.mom(), kitT = tex.kitchen();
  const roomM = wallM(roomT), hallM = wallM(hallT), momM = wallM(momT), kitM = wallM(kitT);
  const pl = TX.planks(4, ['#c8874a', '#b97a40', '#d49456', '#a86c38']); pl.map.wrapS = pl.map.wrapT = THREE.RepeatWrapping; const floorM = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.7 });
  const ceilM = sm(0xfffaf0, { roughness: 0.9 });
  const ZW = ZB - L.WT, XL0 = L.XL - L.WT, XR1 = L.XR + L.WT, C2T = L.C2 + 0.25;
  // slabs + outer walls (sections)
  wb(XL0, XR1, -0.25, 0, ZW, 0); wb(L.HOLE, XR1, L.C1, F2, ZW, 0); wb(XL0, L.XL, L.C1, F2, ZW, 0); wb(XL0, XR1, L.C2, C2T, ZW, 0);
  wb(XL0, XR1, -0.25, C2T, ZW, ZB); wb(XL0, L.XL, -0.25, C2T, ZW, 0);
  { const W = L.WIN; wb(L.XR, XR1, -0.25, F2 + W.y0, ZW, 0); wb(L.XR, XR1, F2 + W.y1, C2T, ZW, 0); wb(L.XR, XR1, F2 + W.y0, F2 + W.y1, ZW, W.z0); wb(L.XR, XR1, F2 + W.y0, F2 + W.y1, W.z1, 0); }
  // partitions: floor 2 (door DZ0..DZ1) and floor 1 (doorway)
  wb(PX0, PX1, F2, L.C2, ZB, DZ0); wb(PX0, PX1, F2, L.C2, DZ1, 0); wb(PX0, PX1, F2 + L.DH, L.C2, DZ0, DZ1);
  wb(PX0, PX1, 0, L.C1, ZB, -2.2); wb(PX0, PX1, 0, L.C1, -1.2, 0); wb(PX0, PX1, 2.1, L.C1, -2.2, -1.2);
  // floors
  const flp = (x0, x1, y, z0 = ZB, z1 = 0) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y + 0.003, (z0 + z1) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 2.2, p.getZ(i) / 2.2); const m = new THREE.Mesh(g, floorM); m.receiveShadow = true; G.add(m); };
  flp(PX1, L.XR, F2); flp(L.HOLE, PX0, F2); flp(L.XL, PX0, 0); flp(PX1, L.XR, 0);
  const clp = (x0, x1, y) => { const g = new THREE.PlaneGeometry(x1 - x0, -ZB); g.rotateX(Math.PI / 2); g.translate((x0 + x1) / 2, y - 0.003, ZB / 2); G.add(new THREE.Mesh(g, ceilM)); };
  clp(L.XL, L.XR, L.C2); clp(L.HOLE, L.XR, L.C1); clp(L.XL, L.HOLE, L.C1);
  // wallpaper
  const e = 0.004;
  wp('z', PX1, L.XR, F2, L.C2, ZB + e, roomM, [0.45, 0.37]); wp('z', L.XL, PX0, F2, L.C2, ZB + e, hallM, [0.45, 0.37]);
  wp('z', L.XL, PX0, 0, L.C1, ZB + e, momM, [0.45, 0.364]); wp('z', PX1, L.XR, 0, L.C1, ZB + e, kitM, [0.45, 0.364]);
  // room partition face (+x) minus door; hallway partition face (-x)
  for (const [axis, c, m] of [['x+', PX1 + e, roomM], ['x-', PX0 - e, hallM]]) { wp(axis, ZB, DZ0, F2, L.C2, c, m, [0.45, 0.37]); wp(axis, DZ1, 0, F2, L.C2, c, m, [0.45, 0.37]); }
  wp('x-', ZB, 0, F2, L.C2, L.XR - e, roomM, [0.45, 0.37]).visible = false; // replaced below by window-aware pieces
  { const W = L.WIN; wp('x-', ZB, W.z0, F2, L.C2, L.XR - e, roomM, [0.45, 0.37]); wp('x-', W.z1, 0, F2, L.C2, L.XR - e, roomM, [0.45, 0.37]); wp('x-', W.z0, W.z1, F2, F2 + W.y0, L.XR - e, roomM, [0.45, 0.37]); wp('x-', W.z0, W.z1, F2 + W.y1, L.C2, L.XR - e, roomM, [0.45, 0.37]); }
  wp('x+', ZB, 0, F2, L.C2, L.XL + e, hallM, [0.45, 0.37]); wp('x+', ZB, 0, 0, L.C1, L.XL + e, momM, [0.45, 0.364]); wp('x-', ZB, 0, 0, L.C1, L.XR - e, kitM, [0.45, 0.364]);
  wp('x-', ZB, -2.2, 0, L.C1, PX0 - e, momM, [0.45, 0.364]); wp('x-', -1.2, 0, 0, L.C1, PX0 - e, momM, [0.45, 0.364]); wp('x+', ZB, -2.2, 0, L.C1, PX1 + e, kitM, [0.45, 0.364]); wp('x+', -1.2, 0, 0, L.C1, PX1 + e, kitM, [0.45, 0.364]);
  // outer siding (right wall exterior face, left wall exterior), roof
  const sidT = tex.siding(); const sidM = wallM(sidT);
  { const W = L.WIN; wp('x+', ZW, 0, -0.25, F2 + W.y0, XR1 + e, sidM, [0.5, 0.5]); wp('x+', ZW, 0, F2 + W.y1, C2T, XR1 + e, sidM, [0.5, 0.5]); wp('x+', ZW, W.z0, F2 + W.y0, F2 + W.y1, XR1 + e, sidM, [0.5, 0.5]); wp('x+', W.z1, 0, F2 + W.y0, F2 + W.y1, XR1 + e, sidM, [0.5, 0.5]);
    wp('x-', ZW, 0, -0.25, C2T, XL0 - e, sidM, [0.5, 0.5]); }
  { const sh = new THREE.Shape(); sh.moveTo(XL0 - 0.45, C2T - 0.05); sh.lineTo(XR1 + 0.45, C2T - 0.05); sh.lineTo((XL0 + XR1) / 2, C2T + 2.3); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: -ZW + 0.5, bevelEnabled: false }); g.translate(0, 0, ZW - 0.5); const rt = tex.roof(); rt.repeat.set(0.4, 0.4);
    const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 0.4 + p.getZ(i) * 0.4, p.getY(i) * 0.6 + p.getZ(i) * 0.4);
    const roof = new THREE.Mesh(g, [cutM, new THREE.MeshStandardMaterial({ map: rt, roughness: 0.7 })]); roof.castShadow = true; roof.receiveShadow = true; G.add(roof);
    // chimney
    wb(2.4, 3.0, C2T, C2T + 2.2, -2.3, -1.5, sm(0xc8502a, { roughness: 0.8 })); wb(2.32, 3.08, C2T + 2.2, C2T + 2.35, -2.38, -1.42, sm(0x8a3018)); }
  // window frame + sash (right wall, floor 2)
  const winSash = new THREE.Group(); { const W = L.WIN; const fm = sm(0xffffff, { roughness: 0.4 }); const y0 = F2 + W.y0, y1 = F2 + W.y1;
    wb(L.XR - 0.02, XR1 + 0.04, y0 - 0.05, y0 + 0.02, W.z0 - 0.05, W.z1 + 0.05, fm); wb(L.XR - 0.02, XR1 + 0.04, y1 - 0.02, y1 + 0.05, W.z0 - 0.05, W.z1 + 0.05, fm);
    wb(L.XR - 0.02, XR1 + 0.04, y0, y1, W.z0 - 0.05, W.z0 + 0.02, fm); wb(L.XR - 0.02, XR1 + 0.04, y0, y1, W.z1 - 0.02, W.z1 + 0.05, fm);
    const sw = W.z1 - W.z0; const gl = new THREE.Mesh(new THREE.PlaneGeometry(sw - 0.06, y1 - y0 - 0.06), new THREE.MeshPhysicalMaterial({ color: 0xbfe8ff, roughness: 0.05, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })); gl.rotation.y = Math.PI / 2; gl.position.set(0, (y1 - y0) / 2, -sw / 2); winSash.add(gl);
    box(winSash, 0.04, 0.04, sw, fm, 0, (y1 - y0) / 2, -sw / 2); box(winSash, 0.04, y1 - y0, 0.04, fm, 0, (y1 - y0) / 2, -sw / 2); box(winSash, 0.045, 0.05, sw, fm, 0, 0.025, -sw / 2); box(winSash, 0.045, 0.05, sw, fm, 0, y1 - y0 - 0.025, -sw / 2);
    winSash.position.set(L.XR + 0.12, y0, W.z1); scene.add(winSash);
    // curtains
    for (const z of [W.z0 - 0.18, W.z1 + 0.18]) wb(L.XR - 0.1, L.XR - 0.04, y0 - 0.2, y1 + 0.25, z - 0.13, z + 0.13, sm(0xff5a5f, { roughness: 0.9 })); }
  // stairs (floor 1 -> 2), railing
  { const sM = sm(0xd49456, { roughness: 0.7 }), rM = sm(0xffffff, { roughness: 0.5 }); const n = 12, x0 = L.HOLE, x1 = -6.6; const run = (x0 - x1) / n;
    for (let i = 0; i < n; i++) { const top = F2 - (i + 1) * (F2 / n) + F2 / n; wb(x0 - (i + 1) * run, x0 - i * run, 0, top, -3.0, -1.6, sM); }
    for (let k = 0; k < 7; k++) cyl(G, 0.025, 0.025, 0.9, rM, L.HOLE + 0.05, F2 + 0.45, -3.1 + k * 0.48, 8); wb(L.HOLE, L.HOLE + 0.1, F2 + 0.88, F2 + 0.96, ZB, -0.1, rM);
    // stair handrail
    const hr = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, Math.hypot(x0 - x1, F2), 8), rM); hr.position.set((x0 + x1) / 2, F2 / 2 + 0.9, -1.62); hr.rotation.z = Math.atan2(x0 - x1, F2) * -1 + 0; hr.rotation.z = -Math.atan2(F2, x0 - x1) + Math.PI / 2; G.add(hr); }
  // ground, garden, fence, distant trees
  { const gt = tex.grass(); gt.repeat.set(30, 30); const gm = new THREE.MeshStandardMaterial({ map: gt, roughness: 0.95 }); const g = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), gm); g.rotation.x = -Math.PI / 2; g.position.y = -0.02; g.receiveShadow = true; G.add(g);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 20), sm(0xe8d3a8, { roughness: 0.95 })); path.rotation.x = -Math.PI / 2; path.position.set(-8.4, -0.01, 8); path.receiveShadow = true; G.add(path);
    const fM = sm(0xffffff, { roughness: 0.6 }); for (let i = 0; i < 46; i++) { const x = -22 + i * 1.0; if (x > -9.2 && x < -7.6) continue; box(G, 0.12, 1.0, 0.05, fM, x, 0.5, -7.5); } box(G, 46, 0.08, 0.04, fM, 0, 0.75, -7.5); box(G, 46, 0.08, 0.04, fM, 0, 0.35, -7.5);
    const r = rng(5); for (let i = 0; i < 16; i++) { const x = -40 + i * 5.3 + r() * 2, z = -12 - r() * 14; cyl(G, 0.25, 0.35, 3, sm(0x8b5a2b), x, 1.5, z, 10); const s = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8 + r(), 2), sm([0x3fbf3f, 0x2fa84f, 0x58c43a][i % 3], { roughness: 0.85 })); s.position.set(x, 3.8 + r(), z); G.add(s); }
    const hM = new THREE.MeshStandardMaterial({ color: 0x7fd46a, roughness: 0.95 }); for (let i = 0; i < 6; i++) { const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), hM); hl.position.set(-70 + i * 28, -6, -70 - r() * 20); hl.scale.set(24, 14, 12); G.add(hl); }
    for (let i = 0; i < 40; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), sm([0xff5a8a, 0xffd23f, 0xffffff, 0x9b5de5][i % 4])); f.position.set(-14 + r() * 26, 0.06, 0.6 + r() * 6); if (f.position.x > -7.5 && f.position.x < 5.5 && f.position.z < 1.5) continue; G.add(f); } }
  // ---------- furniture (static) ----------
  const tvScr = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 288; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.c = c; return t; })();
  const tv = makeTV(tvScr); tv.position.set(1.9, F2, -2.95); scene.add(tv);
  const bean = makeBeanbag(); bean.position.set(1.9, F2, -0.4); bean.rotation.y = 0; scene.add(bean); shadowAll(bean);
  const bed = makeBed(); bed.position.set(3.95, F2, ZB + 0.02); G.add(bed);
  { const cp = new THREE.Mesh(new THREE.CircleGeometry(1.05, 40), new THREE.MeshStandardMaterial({ map: tex.carpet(), roughness: 0.95 })); cp.rotation.x = -Math.PI / 2; cp.position.set(1.9, F2 + 0.008, -1.4); cp.receiveShadow = true; G.add(cp);
    const p1 = poster('#ff5a5f', '#9b5de5', 'ГОНКИ'); p1.position.set(0.9, F2 + 1.85, ZB + 0.01); G.add(p1); const p2 = poster('#2ec4b6', '#2a9df4', 'КОСМОС', 0.5, 0.7); p2.position.set(3.4, F2 + 1.9, ZB + 0.01); G.add(p2);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0c0, emissiveIntensity: 0.5 })); lamp.position.set(1.9, L.C2 - 0.25, -1.4); G.add(lamp);
    const lamp2 = lamp.clone(); lamp2.position.set(-2.7, L.C2 - 0.25, -1.4); G.add(lamp2);
    // hallway decor: runner rug, frames, shoe rack
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.9), sm(0x2a9df4, { roughness: 0.95 })); rug.rotation.x = -Math.PI / 2; rug.position.set(-2.8, F2 + 0.008, -1.3); G.add(rug);
    for (const [x, c] of [[-3.5, '#ff5a5f'], [-2.4, '#2ec4b6']]) { const fr = poster(c, '#3d405b', '', 0.45, 0.55); fr.position.set(x, F2 + 1.65, ZB + 0.01); G.add(fr); }
    // floor 1 dressing
    const ns = makeNightstand(); ns.position.set(-3.85, 0, ZB + 0.25); scene.add(ns); lampMom.userData.shade = ns.userData.shade;
    const fr = makeFridge(); fr.position.set(4.25, 0, -2.75); G.add(fr); const ct = makeCounter(); ct.position.set(2.4, 0, -2.85); G.add(ct); const kt = makeKitchenTable(); kt.position.set(1.2, 0, -1.3); G.add(kt);
    const dk = makeDesk(); dk.position.set(-5.4, F2, ZB + 0.35); G.add(dk); }
  const momBed = makeMomBed(); momBed.position.set(-2.7, 0, ZB + 0.02); scene.add(momBed);
  const clock = makeClock(); clock.position.set(0.35, F2 + 2.05, ZB + 0.02); scene.add(clock);
  G.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; } });
  const mergeStatic = (root) => { root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(); const byMat = new Map(); const kill = [];
    root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.material.vertexColors || !o.visible || o.parent && !o.parent.visible) return; let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.morphAttributes = {};
      const e = byMat.get(o.material) || { geos: [], cast: false, ro: o.renderOrder }; e.geos.push(g); e.cast = e.cast || o.castShadow; byMat.set(o.material, e); kill.push(o); });
    for (const o of kill) o.parent.remove(o);
    for (const [mat, e] of byMat) { const m = new THREE.Mesh(mergeGeometries(e.geos), mat); m.castShadow = e.cast; m.receiveShadow = true; m.renderOrder = e.ro; root.add(m); } };
  mergeStatic(G);

  // ---------- dynamic props ----------
  const commode = makeCommode(); scene.add(commode);
  const door = makeDoor(DZ1 - DZ0, 2.05); door.position.set((PX0 + PX1) / 2, F2, DZ0); scene.add(door);
  const brA = makeBracket(), brB = makeBracket(); const BRX = PX1 + 0.135, BRY = F2 + 1.15; brA.position.set(BRX, BRY, DZ1 + 0.22); brB.position.set(BRX, BRY, DZ0 - 0.22); scene.add(brA, brB);
  const beam = makeBeam(1.75); scene.add(beam);
  // second wall: pieces pop up from the floor
  const dryM = sm(0xeef0f6, { roughness: 0.85 }); const W2 = [];
  for (const [z0, z1] of [[ZB, -2.45], [-2.45, DZ0], [DZ1, 0]]) { const m = wb(SX0, SX1, 0, L.C2 - F2, z0, z1, dryM, scene); m.geometry.translate(0, 0, 0); m.position.y = F2; W2.push(m); }
  { const m = wb(SX0, SX1, L.DH, L.C2 - F2, DZ0, DZ1, dryM, scene); m.position.y = F2; W2.push(m); }
  const foam = []; { const cols = [0xff7a1a, 0x9b5de5]; let k = 0; for (let iy = 0; iy < 4; iy++) for (const zc of [-2.95, -2.45, -1.95, -0.45]) { const f = makeFoamPanel(cols[(iy + k++) % 2]); f.position.set(SX1 + 0.015, F2 + 0.45 + iy * 0.55, zc); scene.add(f); foam.push(f); }
    for (const zc of [-1.45, -0.95]) { const f = makeFoamPanel(cols[k++ % 2]); f.position.set(SX1 + 0.015, F2 + 2.4, zc); scene.add(f); foam.push(f); } }
  const onAir = (() => { const t = canvasTex(256, 96, (c, w, h) => { c.fillStyle = '#300'; c.beginPath(); c.roundRect(2, 2, w - 4, h - 4, 16); c.fill(); c.fillStyle = '#ff2a2a'; c.font = '800 54px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ON AIR', w / 2, h / 2 + 2); });
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.6), [sm(0x222222), sm(0x222222), sm(0x222222), sm(0x222222), sm(0x222222), sm(0x222222)]); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.22), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.0, toneMapped: false })); f.rotation.y = Math.PI / 2; f.position.x = 0.031; m.add(f); m.position.set(SX1 + 0.04, F2 + 2.4, -2.95); m.userData.f = f; scene.add(m); return m; })();
  // light leak under the door (hallway floor)
  const leakT = canvasTex(256, 128, (g, w, h) => { const gr = g.createLinearGradient(w, 0, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const g2 = g.createLinearGradient(0, 0, 0, h); });
  const leak = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.0), new THREE.MeshBasicMaterial({ map: leakT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0x6aa8ff, toneMapped: false })); leak.rotation.x = -Math.PI / 2; leak.position.set(PX0 - 0.6, F2 + 0.012, (DZ0 + DZ1) / 2); scene.add(leak);
  const leakLine = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, DZ1 - DZ0), new THREE.MeshBasicMaterial({ color: 0xaad0ff, toneMapped: false })); leakLine.position.set(PX0 + 0.06, F2 + 0.02, (DZ0 + DZ1) / 2); scene.add(leakLine);
  // bookcase door (hinge corner at the hallway face of the partition, back end z = -1.85)
  const BKW = 1.3; const book = makeBookcase(BKW, 2.3, 0.34); scene.add(book); const fake = book.userData.fake;
  // facade panel that hides the room from the outside
  const facade = new THREE.Group(); { const fm = new THREE.Mesh(new THREE.BoxGeometry(L.XR + L.WT - PX0 + 0.1, C2T - L.C1 + 0.05, 0.06), new THREE.MeshStandardMaterial({ map: (() => { const t = tex.siding(); t.repeat.set(3, 1.6); return t; })(), roughness: 0.8 }));
    fm.position.set(0, -(C2T - L.C1) / 2, 0); fm.castShadow = false; facade.add(fm);
    const fw = new THREE.Group(); const fmM = sm(0xffffff); box(fw, 1.2, 1.1, 0.04, sm(0x2a3a5a, { roughness: 0.2 }), 0, 0, 0.03); for (const [w, h, x, y] of [[1.3, 0.08, 0, 0.55], [1.3, 0.08, 0, -0.55], [0.08, 1.18, 0.6, 0], [0.08, 1.18, -0.6, 0], [0.06, 1.1, 0, 0], [1.2, 0.06, 0, 0]]) box(fw, w, h, 0.07, fmM, x, y, 0.05);
    fw.position.set(0.3, -1.5, 0); facade.add(fw); facade.position.set((PX0 + XR1) / 2 + 0.05, C2T + 0.02, 0.05); scene.add(facade); }
  // tree + bush
  const tree = makeTree(); tree.position.copy(L.TREE); scene.add(tree); const branch = tree.userData.branch; branch.scale.x = 0.98;
  const bush = makeBush(0.95); bush.position.set(6.3, 0, -1.6); scene.add(bush); const bush2 = makeBush(0.7); bush2.position.set(-8.9, 0, -1.2); scene.add(bush2);

  // ---------- particles ----------
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; for (let i = 0; i < 60; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, transparent: true, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), sm(0xffffff, { roughness: 0.7 }), 80); chips.frustumCulled = false; chips.castShadow = true; scene.add(chips);
  const chipCol = new THREE.Color();
  const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false }), 30); sparks.frustumCulled = false; scene.add(sparks);
  const leaves = new THREE.InstancedMesh(new THREE.CircleGeometry(0.06, 6), new THREE.MeshStandardMaterial({ color: 0x3fbf3f, side: THREE.DoubleSide, roughness: 0.8 }), 40); leaves.frustumCulled = false; scene.add(leaves);

  // ---------- characters ----------
  const HS = 0.8, BS = 0.6, MS = 0.86;
  const hero = new Char3D({ smooth: true, coat: '#2f7ae0', pants: '#26324f', shoes: '#ff3a2a', sole: '#ffffff', coatLen: 0, hair: '#5a2d1a', skin: '#f2c49b', cuff: '#ffffff' }); scene.add(hero.group); hero.group.scale.setScalar(HS);
  { const hood = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.07, 10, 24), sm(0x2a6ad0)); hood.rotation.x = Math.PI / 2 - 0.3; hood.position.set(0, 0.64, -0.06); hood.scale.set(1.2, 1, 1); hero.spine.add(hood);
    for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), sm(0xffffff)); st.position.set(s * 0.06, 0.5, 0.16); hero.spine.add(st); }
    const pk = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.04), sm(0x2a6ad0)); pk.position.set(0, 0.17, 0.165); hero.spine.add(pk); }
  const phones = makeHeadphones(); phones.position.set(0, 0.32, 0); hero.head.add(phones); phones.visible = false;
  const bro = new Char3D({ smooth: true, coat: '#ffb020', pants: '#2ec46a', shoes: '#2a9df4', sole: '#ffffff', coatLen: 0, hair: '#5a2d1a', skin: '#f6c8a0', cuff: '#ffb020' }); scene.add(bro.group); bro.group.scale.setScalar(BS);
  { for (let i = 0; i < 3; i++) { const rg = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.028, 8, 24), sm(0xff3a2a)); rg.rotation.x = Math.PI / 2; rg.scale.set(1, 0.74, 1); rg.position.y = 0.14 + i * 0.17; bro.spine.add(rg); }
    const cap = makeCap(0xff3a2a); cap.position.set(0, 0.4, -0.01); cap.rotation.y = Math.PI; bro.head.add(cap); bro.hair.scale.set(0.9, 0.7, 0.92); }
  const mom = new Char3D({ smooth: true, coat: '#f15bb5', pants: '#f15bb5', shoes: '#ffffff', sole: '#d0d0d0', coatLen: 0.5, hair: '#4a2418', skin: '#f2c49b', cuff: '#ffffff' }); scene.add(mom.group); mom.group.scale.setScalar(MS);
  const curlers = new THREE.Group(); { const bun = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), sm(0x4a2418)); bun.position.set(0, 0.62, -0.18); mom.head.add(bun);
    for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 10), sm([0xffd23f, 0x2ec4b6, 0xff5a5f][i % 3])); const a = -1.2 + i * 0.48; c.position.set(Math.sin(a) * 0.3, 0.52 + Math.cos(a) * 0.1, Math.cos(a) * 0.08 - 0.02); c.rotation.z = Math.PI / 2 + a * 0.5; curlers.add(c); } mom.head.add(curlers);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.03, 8, 24), sm(0xffffff)); belt.rotation.x = Math.PI / 2; belt.scale.set(1, 0.74, 1); belt.position.y = 0.05; mom.spine.add(belt); }
  const people = [hero, bro, mom];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); };
  const pad = makeGamepad(); scene.add(pad); pad.scale.setScalar(1.0);
  const drill = makeDrill(); hero.hands[0].add(drill); drill.position.set(0, -0.06, 0.0); drill.rotation.set(Math.PI / 2, 0, 0); drill.scale.setScalar(1 / HS * 0.85);
  const hammer = makeHammer(); holdIn(hammer, hero, 0, Math.PI / 2); hammer.scale.setScalar(1 / HS * 0.85);
  const glass = makeGlass(); scene.add(glass); glass.scale.setScalar(1.7); glass.rotation.z = -Math.PI / 2;
  const driver = makeScrewdriver(); holdIn(driver, mom, 0, Math.PI / 2 + 0.3); driver.scale.setScalar(1 / MS * 0.9);
  const saw = makePoleSaw(3.0); scene.add(saw);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.7; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && !Array.isArray(m) && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.3, 0.5, 0.88); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new BroHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0, 'XYZ'); };
  // place a character so that its hips land at `hip` with the given body rotation (Euler order YXZ)
  const placeHip = (ch, hip, rx, ry, rz, sc, hipY = 0) => { eu.set(rx, ry, rz, 'YXZ'); ch.group.rotation.copy(eu); tmp.set(0, (0.98 + hipY) * sc, 0).applyEuler(eu); ch.group.position.copy(hip).sub(tmp); };
  const blink = (t, ph = 0) => ((t + ph) % 3.1) < 0.11;
  const talk = (t) => (Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const SIT = { legR: [1.45, 0.14], legL: [1.45, 0.18], kneeR: 1.5, kneeL: 1.5, hipY: -0.4 };
  const PLAY = (t, k = 1) => { const j = Math.sin(t * 13) * 0.05 * k; return { ...SIT, armR: [0.85 + j, 0.2, 0], elbowR: 1.35, armL: [0.85 - j, 0.2, 0], elbowL: 1.35, spine: [0.12, Math.sin(t * 3) * 0.06 * k, Math.sin(t * 4.1) * 0.05 * k], head: [0.05, 0, Math.sin(t * 4.1) * 0.08 * k] }; };
  const BEAN = V3(1.9, F2, -0.4);
  const sitBean = (ch, sc) => place(ch, BEAN.x, F2 + 0.0, BEAN.z + 0.06, Math.PI);
  const UNDER = (t) => ({ armR: [2.6, 0.35, 0], elbowR: 1.3, armL: [2.6, 0.35, 0], elbowL: 1.3, legR: [0.05, 0.08], legL: [0.0, 0.12], kneeR: 0.3, kneeL: 0.5, head: [-1.2, 0, Math.sin(t * 3) * 0.08], footR: -0.6, footL: -0.6 });
  const underBedHip = V3(3.7, F2 + 0.13, -2.15);
  let padMode = 'none';

  // ================= HERO =================
  function heroUpdate(t, ts, fb) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; let vis = true, blinkOK = true; drill.visible = false; hammer.visible = false; phones.visible = ts > T_FOAM + 0.1 && ts < T_DAY - 0.2; padMode = 'none';
    const cx = commodeX(ts);
    if (fb) vis = false;
    else if (ts < T_SLAM) { // pushing the commode at full speed
      place(hero, cx + 0.3 + 0.48, 0, -1.2, -Math.PI / 2); hero.group.position.y = F2; const w = walkPose(ts * 16, 0.7, 1); p = { ...w, spine: [0.55, 0, 0], armR: [1.5, 0.12, 0], elbowR: 0.35, armL: [1.5, 0.12, 0], elbowL: 0.35, head: [-0.45, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; blinkOK = false;
    } else if (ts < T_WIDE) { // slam → smug
      const k = smooth(seg(ts, T_SLAM + 0.1, T_SLAM + 0.5)); place(hero, cx + 0.3 + 0.48 + 0.2 * k, F2, -1.2 + 0.25 * k, lerp(-Math.PI / 2, -0.2, k));
      p = { armR: [lerp(1.5, 1.2, k), lerp(0.12, 0.5, k), 0], elbowR: lerp(0.35, 2.3, k), armL: [lerp(1.5, 1.2, k), lerp(0.12, 0.5, k), 0], elbowL: lerp(0.35, 2.3, k), spine: [0.55 * (1 - k) - 0.05 * k, 0, 0], head: [0, 0, 0.1 * k] }; f = { eyes: ts < T_SLAM + 0.3 ? 'squeeze' : 'half', mouth: 'grin', brow: ts < T_SLAM + 0.3 ? 'angry' : 'flat' };
    } else if (ts < 6.52) { place(hero, cx + 0.95, F2, -0.9, -0.15); p = { armR: [2.2 + Math.sin(ts * 8) * 0.1, 0.45, 0], elbowR: 0.9, armL: [0.3, 0.25, 0], elbowL: 0.4, head: [0, 0, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
    else if (ts < T_AWAY) { // leaning back on the commode, shoved with each hit
      let jolt = 0; for (const h of HITS) jolt = Math.max(jolt, Math.max(0, wobble(ts, h, 3, 6))); place(hero, cx + 0.3 + 0.27, F2, -1.2, 0.0);
      p = { spine: [-0.12 - jolt * 0.25, 0, jolt * 0.2], armR: [-0.35, 0.55, 0], elbowR: 0.4, armL: [-0.35, 0.55, 0], elbowL: 0.4, legR: [0.25, 0.1], legL: [0.25, 0.1], kneeR: 0.25, kneeL: 0.25, hipY: -0.04, head: [-0.1 - jolt * 0.3, 0, 0] };
      const hit = HITS.some((h) => ts > h && ts < h + 0.55); f = hit ? { eyes: 'wide', mouth: 'scream', brow: 'up' } : { eyes: 'half', mouth: 'wavy', brow: 'worried' };
    } else if (ts < T_LIFT) { // shove the commode aside, then drill the brackets
      if (ts < 11.05) { const k = seg(ts, T_AWAY, 11.05); place(hero, lerp(1.05, 0.9, k), F2, lerp(-1.2, -1.8, k), Math.PI * 0.95); p = { spine: [0.45, 0, 0], armR: [1.5, 0.1, 0], elbowR: 0.2, armL: [1.5, 0.1, 0], elbowL: 0.2, ...{ legR: [0.4, 0.05], legL: [-0.3, 0.05], kneeR: 0.3 } }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      else { const zA = DZ1 + 0.22, zB = DZ0 - 0.22; const mv = smooth(seg(ts, 12.0, 12.3)); const z = lerp(zA, zB, mv) + 0.32; const walking = ts > 11.05 && ts < 11.25 || (ts > 12.0 && ts < 12.3);
        place(hero, -0.02, F2, z, -Math.PI / 2); drill.visible = true; const press = (ts > 11.25 && ts < 12.0) || ts > 12.3; const vib = press ? Math.sin(ts * 80) * 0.02 : 0;
        p = { armR: [1.55 + vib, -0.25, 0], elbowR: 0.25, armL: [1.25, 0.05, 0], elbowL: 1.0, spine: [0.08, 0, 0], head: [0.1, 0.15, 0] }; if (walking) Object.assign(p, walkPose(ts * 10, 0.3)); f = { eyes: press ? 'squeeze' : 'open', mouth: press ? 'grin' : 'smile', brow: 'angry' }; }
    } else if (ts < 17.0) { // the beam
      place(hero, -0.02, F2, -1.2, -Math.PI / 2);
      if (ts < 13.8) { const k = smooth(seg(ts, T_LIFT, 13.75)); p = { spine: [0.95 * k, 0, 0], armR: [1.3 * k + 0.1, 0.15, 0], elbowR: 0.2, armL: [1.3 * k + 0.1, 0.15, 0], elbowL: 0.2, kneeR: 0.7 * k, kneeL: 0.7 * k, legR: [0.55 * k, 0.1], legL: [0.55 * k, 0.1], hipY: -0.12 * k, head: [-0.3 * k, 0, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'angry' }; }
      else if (ts < 14.12) { const k = smooth(seg(ts, 13.8, 14.1)); p = { spine: [0.95 * (1 - k) - 0.1 * k, 0, 0], armR: [lerp(1.4, 2.95, k), 0.15, 0], elbowR: 0.15, armL: [lerp(1.4, 2.95, k), 0.15, 0], elbowL: 0.15, kneeR: 0.7 * (1 - k), kneeL: 0.7 * (1 - k), legR: [0.55 * (1 - k), 0.1], legL: [0.55 * (1 - k), 0.1], hipY: -0.12 * (1 - k), head: [-0.2, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; blinkOK = false; }
      else if (ts < 14.6) { const k = easeIn(seg(ts, 14.12, T_DROP)); p = { armR: [lerp(2.95, 1.45, k), 0.15, 0], elbowR: 0.15, armL: [lerp(2.95, 1.45, k), 0.15, 0], elbowL: 0.15, spine: [0.1 * k, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; blinkOK = false; }
      else { const k = smooth(seg(ts, 14.6, 15.0)); place(hero, lerp(-0.02, 0.45, k), F2, lerp(-1.2, -0.6, k), lerp(-Math.PI / 2, -0.35, k)); p = { armR: [1.2, 0.5, 0], elbowR: 2.3, armL: [1.2, 0.5, 0], elbowL: 2.3, head: [0, 0, 0.1] }; f = { eyes: 'half', mouth: 'grin', brow: 'flat' };
        if (ts > T_CASTLE - 0.1) { p = { armR: [2.8, 0.2, 0], elbowR: 0.2, armL: [0.4, 0.3, 0], elbowL: 1.8, head: [-0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; } }
    } else if (ts < T_WALL - 0.75 || (ts >= T_SIREN && ts < 34.5) || (ts >= T_DAY && ts < T_SQUISH + 0.35)) { // playing on the beanbag
      sitBean(hero, HS); p = PLAY(t, ts > T_SIREN && ts < 31.4 ? 1.6 : 1); f = { eyes: 'open', mouth: ts > T_HEAR && ts < 21.7 || (ts > 29.5 && ts < 31.4) ? 'grin' : 'smile', brow: 'angry' }; padMode = 'play';
      if (ts > T_SQUISH && ts < T_DAY + 10) { p.head = [-0.1, -0.9, 0]; p.spine = [0.05, -0.4, 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
    } else if (ts < T_SIREN) { // building the second wall + foam
      const ph = ts - (T_WALL - 0.75); const z = lerp(-2.9, -0.3, (Math.sin(ph * 2.1 - 1.5) + 1) / 2); place(hero, 0.15, F2, z, -Math.PI / 2); hammer.visible = ts < T_FOAM - 0.1;
      const sw = Math.abs(Math.sin(ts * 11)); p = { armR: [1.7 + sw * 0.6, 0.0, 0], elbowR: 0.9 - sw * 0.6, armL: [1.3, 0.2, 0], elbowL: 0.6, spine: [0.05, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (ts > T_AIR - 0.1 && ts < T_FOAM - 0.1) { place(hero, 0.6, F2, -1.2, -0.4); p = { armR: [1.6, 0.4, 0], elbowR: 0.15, armL: [0.3, 0.25, 0], head: [0, -0.3, 0] }; f = { eyes: 'open', mouth: 'smile', brow: 'up' }; }
      if (ts >= T_FOAM - 0.1) { place(hero, 0.7, F2, -1.25, -0.5); p = { armR: [0.9, 0.5, 0], elbowR: 2.2, armL: [0.9, 0.5, 0], elbowL: 2.2, head: [0, 0, Math.sin(ts * 9) * 0.15], spine: [0, 0, Math.sin(ts * 9) * 0.05] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_DAY) { // rubber strip: kneel at the door
      place(hero, -0.05, F2, -1.2, -Math.PI / 2); hammer.visible = ts < 37.5; let hk = 0; for (const h of HAMS) hk = Math.max(hk, Math.exp(-Math.abs(ts - h) * 14));
      p = { legR: [1.4, 0.15], kneeR: 1.6, legL: [-0.1, 0.15], kneeL: 1.9, footL: 0.6, hipY: -0.42, spine: [0.55, 0, 0], armR: [lerp(1.6, 0.6, hk), 0.0, 0], elbowR: lerp(1.2, 0.3, hk), armL: [0.9, 0.1, 0], elbowL: 0.4, head: [0.25, 0, 0] }; f = { eyes: hk > 0.5 ? 'squeeze' : 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 37.5) { const k = smooth(seg(ts, 37.5, 37.9)); place(hero, -0.05 + 0.3 * k, F2, -1.2 + 0.3 * k, lerp(-Math.PI / 2, -0.3, k)); p = { armR: [1.3, 0.3, 0], elbowR: 1.5, armL: [0.3, 0.2, 0], head: [0, 0, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_WIN) { sitBean(hero, HS); p = PLAY(t); padMode = 'play'; if (ts > T_SQUISH) { p.head = [-0.1, -0.9, 0]; p.spine = [0.05, -0.4, 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; } }
    else if (ts < T_MOMUP) { // at the window, standing on the bed: pole saw
      place(hero, 4.25, F2 + 0.75, -1.95, Math.PI / 2); const lean = smooth(seg(ts, T_WIN, 43.8)); const sw = ts > T_SAW && ts < T_BREAK ? Math.sin((ts - T_SAW) * 22) : 0;
      p = { spine: [0.35 * lean, 0, 0], armR: [1.45 + sw * 0.08, 0.1, 0], elbowR: 0.4 + sw * 0.25, armL: [1.3 + sw * 0.08, -0.15, 0], elbowL: 0.6 + sw * 0.25, head: [-0.2, 0, 0] }; f = { eyes: ts < T_SAW ? 'open' : 'half', mouth: 'grin', brow: 'angry' };
      if (ts > T_BREAK + 0.6) { p = { spine: [0.3, 0, 0], armR: [1.5, 0.3, 0], elbowR: 1.4, armL: [2.6, 0.3, 0], elbowL: 0.2, head: [-0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_BOOK) vis = false;
    else if (ts < T_PULL) { // push the bookcase in, then present it
      if (ts < T_SET) { const bx = lerp(-3.4, PX0, smooth(seg(ts, T_BOOK, T_SET - 0.05))); place(hero, bx - 0.34 - 0.42, F2, -1.2, Math.PI / 2); p = { ...walkPose(ts * 11, 0.5, 0.6), spine: [0.5, 0, 0], armR: [1.55, 0.15, 0], elbowR: 0.3, armL: [1.55, 0.15, 0], elbowL: 0.3, head: [-0.35, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; blinkOK = false; }
      else { const k = smooth(seg(ts, T_SET, T_SET + 0.4)); place(hero, lerp(PX0 - 0.76, -2.3, k), F2, lerp(-1.2, -0.75, k), lerp(Math.PI / 2, 0.4, k)); p = { armR: [1.2, 0.9, 0], elbowR: 0.3, armL: [0.3, 0.2, 0], head: [0, 0.25, 0.1] }; f = { eyes: 'happy', mouth: 'grin' };
        if (ts > 54.58) { p = { armR: [1.35, 0.35, 0], elbowR: 1.45, armL: [0.3, 0.2, 0], head: [0, 0.2, 0.15] }; f = { eyes: 'half', mouth: 'grin', brow: 'flat' }; } }
    } else if (ts < T_PLAY) {
      if (ts < T_IN) { const k = smooth(seg(ts, T_PULL, T_PULL + 0.2)); place(hero, -2.05, F2, lerp(-0.75, -0.95, k), lerp(0.4, Math.PI / 2, k)); const pull = smooth(seg(ts, 56.15, 56.45)); p = { armR: [lerp(0.3, 1.75, k) - pull * 0.15, -0.15, 0], elbowR: lerp(0.3, 0.25, k) + pull * 0.5, armL: [0.2, 0.15, 0], head: [-0.1, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
        if (ts > T_OPEN + 0.1) { p.armR = [0.3, 0.3, 0]; p.armL = [0.3, 0.3, 0]; f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; } }
      else if (ts < 58.15) { const u = seg(ts, T_IN, 58.1); const x = lerp(-2.05, 0.15, u), z = lerp(-0.95, -1.2, Math.min(1, u * 2)); place(hero, x, F2, z, Math.PI / 2); p = walkPose(ts * 9, 0.45); f = { eyes: 'happy', mouth: 'grin' }; }
      else { place(hero, 0.15, F2, -1.2, 0); p = { armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'flat' }; }
    } else { // final playing attempt / reveal
      if (ts < T_SIT) { const u = smooth(seg(ts, T_PLAY, T_SIT - 0.05)); const x = lerp(0.15, BEAN.x, u), z = lerp(-1.2, -0.35, Math.sin(u * Math.PI) * 0.8) + (u > 0.6 ? lerp(0, 0.06 + 1.2 - 0.35 - 1.1 + 0.29, (u - 0.6) / 0.4) * 0 : 0); place(hero, x, F2, lerp(-1.2, BEAN.z + 0.06, u) + Math.sin(u * Math.PI) * 0.7, Math.atan2(BEAN.x - 0.15, 0.3) * (1 - u) + Math.PI * u * 0); p = walkPose(ts * 9, 0.45); f = { eyes: 'happy', mouth: 'grin' };
        if (u > 0.75) { const k = seg(u, 0.75, 1); hero.group.rotation.y = lerp(1.2, Math.PI, k); p = { ...SIT, hipY: -0.4 * k, legR: [1.45 * k, 0.14], legL: [1.45 * k, 0.18], kneeR: 1.5 * k, kneeL: 1.5 * k }; } }
      else if (ts < T_OUT + 0.45) { sitBean(hero, HS); p = PLAY(t, ts < T_DEAD ? 1 : 0); padMode = ts < T_DEAD ? 'play' : 'dead'; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
        if (ts < T_PAD) { p = { ...SIT, armR: [0.4, 0.3, 0], armL: [0.4, 0.3, 0], elbowR: 0.6, elbowL: 0.6 }; padMode = 'lap'; f = { eyes: 'happy', mouth: 'grin' }; }
        if (ts > T_DEAD) { const sh = ts > 63.4 && ts < 64.6 ? Math.sin(ts * 30) * 0.25 : 0; p = { ...SIT, armR: [1.2 + sh, 0.2, 0], elbowR: 1.2, armL: [1.2 + sh, 0.2, 0], elbowL: 1.2, head: [-0.1, 0, 0.15], spine: [0.05, 0, 0] }; f = { eyes: ts > 63.4 ? 'squeeze' : 'wide', mouth: ts > 63.4 ? 'wavy' : 'o', brow: 'worried' }; }
        if (ts > T_FB2) { const sh = Math.sin(ts * 26) * 0.2; p = { ...SIT, armR: [1.2 + sh, 0.2, 0], elbowR: 1.2, armL: [1.2 + sh, 0.2, 0], elbowL: 1.2, head: [-0.1, 0, 0.15] }; f = { eyes: 'half', mouth: 'wavy', brow: 'angry' }; }
      } else { // stands up, turns to the brother: horror
        const k = smooth(seg(ts, T_OUT + 0.45, T_OUT + 0.9)); place(hero, lerp(BEAN.x, 1.75, k), F2, lerp(BEAN.z + 0.06, -0.75, k), lerp(Math.PI, 0.35, k)); padMode = 'hand';
        p = { ...SIT, hipY: -0.4 * (1 - k), legR: [1.45 * (1 - k), 0.14], legL: [1.45 * (1 - k), 0.18], kneeR: 1.5 * (1 - k), kneeL: 1.5 * (1 - k), armR: [0.9, 0.3, 0], elbowR: 1.0, armL: [0.4, 0.3, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' };
        if (ts > T_WALLED - 0.1) { const sh = Math.sin(ts * 40) * 0.03; p = { armR: [2.4, 0.6, 0], elbowR: 1.9, armL: [2.4, 0.6, 0], elbowL: 1.9, spine: [-0.1, 0, sh], head: [-0.15, 0.25, sh], legR: [0.05, 0.2], legL: [0.05, 0.2] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false; padMode = 'drop'; }
        if (ts > 74.6) { p = { armR: [0.3, 0.5, 0], elbowR: 0.4, armL: [0.3, 0.5, 0], elbowL: 0.4, head: [0, 0, 0.3 * Math.sin(ts * 3)], spine: [0, 0, 0.08 * Math.sin(ts * 3)] }; f = { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' }; }
      }
    }
    hero.group.visible = vis; if (!vis) return;
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' };
    hero.pose(p); hero.setFace(f);
  }

  // ================= BROTHER =================
  let broOnBranch = null; // set when the brother rides the falling branch
  function broUpdate(t, ts, fb) {
    let p = {}, f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; let vis = true, blinkOK = true; glass.visible = false; bro.group.rotation.set(0, 0, 0); let bpad = false;
    if (fb) { // flashback replay (driven by real time)
      if (t < T_INSIDE + 0.25) { const u = seg(t, T_SNEAK - 0.05, T_INSIDE + 0.2); const x = lerp(-3.9, 0.25, u); const tip = Math.abs(Math.sin(t * 9)); place(bro, x, F2 + tip * 0.04, -1.2, Math.PI / 2); const duck = Math.exp(-((x + 0.8) ** 2) / 0.25);
        p = { ...walkPose(t * 9, 0.35), spine: [0.25 + duck * 0.45, 0, 0], armR: [0.9, 0.3, 0], elbowR: 1.6, armL: [0.9, 0.3, 0], elbowL: 1.6, head: [-0.2 - duck * 0.3, -0.4, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      else if (t < 68.0) { const k = smooth(seg(t, T_INSIDE + 0.25, T_INSIDE + 0.5)); place(bro, 0.25, F2, -1.2, lerp(Math.PI / 2, 0, k)); p = { armR: [0.5, 0.4, 0], elbowR: 0.6, armL: [0.5, 0.4, 0], elbowL: 0.6, head: [0, Math.sin(t * 4) * 0.4, 0] }; f = { eyes: 'happy', mouth: 'grin' };
        if (t > T_NODOOR) { p = { armR: [1.5, -0.5, 0], elbowR: 0.1, armL: [0.9, 0.5, 0], elbowL: 2.0, head: [0, -0.4, 0.1], spine: [0, -0.2, 0] }; f = { eyes: 'happy', mouth: 'open' }; bro.group.rotation.y = -0.5; } }
      else if (t < 69.15) { if (t < 68.35) { const u = smooth(seg(t, 68.0, 68.35)); place(bro, lerp(0.25, BEAN.x, u), F2 + Math.sin(u * Math.PI) * 0.4, lerp(-1.2, BEAN.z + 0.02, u), lerp(0, Math.PI, u)); p = { ...SIT, armR: [2.5, 0.4, 0], armL: [2.5, 0.4, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
        else { place(bro, BEAN.x, F2 + 0.1, BEAN.z + 0.02, Math.PI); p = PLAY(t * 1.6, 2); bpad = true; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; } }
      else { const u = seg(t, 69.15, 69.5); const a = V3(BEAN.x, F2 + 0.4, BEAN.z), b = underBedHip; const hip = a.clone().lerp(b, easeIn(u)); hip.y += Math.sin(u * Math.PI) * 0.35; placeHip(bro, hip, Math.PI / 2 * u, lerp(Math.PI, 0, u), 0, BS); p = { ...UNDER(t), armR: [2.8, 0.3, 0], armL: [2.8, 0.3, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
    } else if (ts < T_SLAM + 0.02) { // walks to the door, opens it a crack
      const u = seg(ts, 0, 0.75); place(bro, lerp(-2.6, -1.42, smooth(u)), F2, -1.05, Math.PI / 2); p = u < 1 ? walkPose(ts * 10, 0.45) : { armR: [1.5, 0.15, 0], elbowR: 0.3, armL: [0.3, 0.2, 0], spine: [0.1, 0, 0], head: [-0.05, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
    } else if (ts < T_WIDE + 0.1) { // blasted back by the slam, dizzy, then greedy
      const u = seg(ts, T_SLAM, T_SLAM + 0.35); const x = lerp(-1.42, -2.25, easeOut(u)); place(bro, x, F2 + Math.sin(u * Math.PI) * 0.25, -1.05, Math.PI / 2 - 0.9 * smooth(seg(ts, T_SLAM, T_SLAM + 0.4)));
      const sitK = smooth(seg(ts, T_SLAM + 0.15, T_SLAM + 0.35)) * (1 - smooth(seg(ts, 2.55, 2.85)));
      p = { legR: [1.45 * sitK, 0.25], legL: [1.45 * sitK, 0.3], kneeR: 0.4 * sitK, kneeL: 0.6 * sitK, hipY: -0.62 * sitK, armR: [0.4, 0.7, 0], elbowR: 0.4, armL: [0.4, 0.7, 0], elbowL: 0.4, spine: [-0.15 * sitK, 0, 0], head: [0, 0, Math.sin(ts * 7) * 0.2] }; f = { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' }; blinkOK = false;
      if (ts > 2.75) { const rub = Math.sin(ts * 22) * 0.12; p = { armR: [1.2, -0.25 + rub, 0], elbowR: 1.4, armL: [1.2, -0.25 - rub, 0], elbowL: 1.4, spine: [0.15, 0, 0], head: [0.05, 0.5, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
    } else if (ts < 6.52) { place(bro, -2.25, F2, -1.05, 0.6); p = { armR: [1.0, 0.55, 0], elbowR: 2.3, armL: [1.0, 0.55, 0], elbowL: 2.3, head: [0, 0.3, -0.1] }; f = { eyes: 'half', mouth: 'frown', brow: 'angry' }; if (ts > 6.0) { p.legR = [0.25 * Math.max(0, Math.sin(ts * 14)), 0.05]; } }
    else if (ts < T_AWAY + 0.3) { // ramming the door
      let x = -2.4, run = false, hitK = 0; for (const h of HITS) { if (ts > h - 0.5 && ts < h) { x = lerp(-2.4, -1.25, easeIn(seg(ts, h - 0.45, h))); run = true; } else if (ts >= h && ts < h + 0.42) { const u = seg(ts, h, h + 0.4); x = lerp(-1.25, -2.4, easeOut(u)); hitK = 1 - u; } }
      if (ts < HITS[0] - 0.5) { x = lerp(-2.25, -2.4, seg(ts, 6.52, 6.9)); }
      place(bro, x, F2 + (run ? Math.abs(Math.sin(ts * 15)) * 0.05 : 0), -1.2, Math.PI / 2);
      p = run ? { ...walkPose(ts * 15, 0.7, 1), armL: [0.4, -0.2, 0], elbowL: 1.8, spine: [0.3, 0.3, 0], head: [-0.2, -0.3, 0] } : { armR: [0.4, 0.4, 0], armL: [0.4, 0.4, 0], spine: [-0.2 * hitK, 0, 0], head: [-0.2 * hitK, 0, 0.2 * hitK] };
      f = run ? { eyes: 'squeeze', mouth: 'grin', brow: 'angry' } : { eyes: hitK > 0.3 ? 'x' : 'half', mouth: 'wavy', brow: 'angry' }; blinkOK = false;
    } else if (ts < T_NIGHT) { // sulking, then the castle ram
      if (ts < T_RAM - 0.45) { place(bro, -2.4, F2, -1.2, 0.9); p = { armR: [1.0, 0.55, 0], elbowR: 2.3, armL: [1.0, 0.55, 0], elbowL: 2.3, head: [0.1, 0.3, 0] }; f = { eyes: 'half', mouth: 'frown', brow: 'angry' }; }
      else if (ts < T_RAM) { place(bro, lerp(-2.6, -1.25, easeIn(seg(ts, T_RAM - 0.45, T_RAM))), F2, -1.2, Math.PI / 2); p = { ...walkPose(ts * 15, 0.7, 1), spine: [0.3, 0.3, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      else { const u = seg(ts, T_RAM, T_RAM + 0.45); place(bro, lerp(-1.25, -2.7, easeOut(u)), F2 + Math.sin(u * Math.PI) * 0.35, -1.2, Math.PI / 2); const lieK = smooth(seg(ts, T_RAM + 0.3, T_RAM + 0.5));
        if (lieK > 0) placeHip(bro, V3(-2.75, F2 + 0.14, -1.2), 0, 0, Math.PI / 2 * lieK, BS); p = { armR: [0.4, 1.2, 0], armL: [0.4, 1.2, 0], legR: [0.2, 0.3], legL: [0.1, 0.3], head: [0, 0, Math.sin(ts * 7) * 0.3] }; f = { eyes: 'x', mouth: 'wavy', brow: 'worried' }; blinkOK = false; }
    } else if (ts < T_RUN || (ts >= T_SIREN && ts < T_GLOW)) { // listening with the glass
      place(bro, -1.48, F2, -2.4, Math.PI / 2); glass.visible = ts > T_GLASS - 0.2; const lean = smooth(seg(ts, T_GLASS - 0.2, T_GLASS + 0.2));
      p = { armR: [1.3 * lean + 0.2, -0.25 * lean, 0], elbowR: 1.5 * lean, armL: [0.2, 0.15, 0], head: [0, 0.2 * lean, -0.35 * lean], spine: [0, 0.2 * lean, -0.1 * lean] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
      if (ts > T_HEAR && ts < T_RUN) f = { eyes: 'wide', mouth: 'o', brow: 'up' }; if (ts > 21.7 && ts < T_RUN) f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > T_SIREN) f = { eyes: 'half', mouth: ts > 29.6 ? 'wavy' : 'flat', brow: 'worried' };
      if (ts < T_GLASS - 0.2) { const u = seg(ts, T_NIGHT, T_GLASS - 0.25); place(bro, lerp(-2.6, -1.48, smooth(u)), F2, -2.4, Math.PI / 2); if (u < 1) p = walkPose(ts * 9, 0.4); }
    } else if (ts < T_WALL) { // run to mom
      const tsr = ts - T_RUN; let x, y = F2, z = -2.3, ry = -Math.PI / 2;
      if (ts < 22.45) { x = lerp(-1.48, L.HOLE, seg(ts, T_RUN, 22.45)); z = lerp(-2.4, -2.3, seg(ts, T_RUN, 22.45)); }
      else if (ts < 22.85) { const u = seg(ts, 22.45, 22.85); x = lerp(L.HOLE - 0.1, -6.45, u); y = F2 * clamp((x + 6.6) / (L.HOLE + 6.6)) + 0.02; }
      else if (ts < T_MOM + 0.05) { const u = seg(ts, 22.85, T_MOM + 0.05); x = lerp(-6.45, -3.85, u); y = 0; z = lerp(-2.3, -1.6, u); ry = Math.PI / 2; }
      else { x = -3.85; y = 0; z = -1.6; ry = 0.9; }
      place(bro, x, y, z, ry); p = ts < T_MOM + 0.05 ? { ...walkPose(ts * 17, 0.8, 1), armR: [2.6, 0.4, 0], elbowR: 0.4, head: [-0.2, 0, 0] } : { armR: [2.7, 0.3, 0], elbowR: 0.2, armL: [0.5, 0.4, 0], elbowL: 0.6, head: [-0.2, 0.3, 0], spine: [Math.sin(ts * 20) * 0.05, 0, 0] };
      f = { eyes: 'wide', mouth: 'open', brow: 'up' }; if (ts > T_MOM) f = { eyes: 'half', mouth: talk(ts), brow: 'worried' }; blinkOK = false;
    } else if (ts < T_SIREN) vis = false;
    else if (ts < T_DAY) { // sees the glow, lies down by the door
      if (ts < T_SEE + 0.3) { const u = seg(ts, T_GLOW, T_SEE); place(bro, lerp(-3.6, -2.3, u), F2, -1.0, Math.PI / 2); p = u < 1 ? walkPose(ts * 8, 0.4) : { armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0], head: [0.4, 0.2, 0] }; f = { eyes: u < 1 ? 'half' : 'wide', mouth: u < 1 ? 'flat' : 'o', brow: u < 1 ? 'flat' : 'up' }; }
      else { const k = smooth(seg(ts, T_SEE + 0.3, T_SEE + 0.7)); const hip = V3(lerp(-2.3, -2.0, k), lerp(F2 + 0.98 * BS, F2 + 0.13, k), -1.0); placeHip(bro, hip, 0, 0, -Math.PI / 2 * k, BS);
        p = { armR: [0.0, 0.0, 0], armL: [1.6 * k, -0.3, 0], elbowL: 1.4, legR: [0.1, 0.0], legL: [0.3, 0.1], kneeL: 0.5, head: [0, 0, 0.25 * k] }; f = { eyes: 'wide', mouth: 'grin', brow: 'angry' };
        if (ts > T_DARK + 0.6) { f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; p.head = [0, 0, 0.1]; } }
    } else if (ts < T_MOMUP) { // tree: climb, crawl, squish, back off, ride the falling branch
      const TR = L.TREE; if (ts < T_CLIMB) vis = false;
      else if (ts < T_CRAWL - 0.4) { const u = seg(ts, T_CLIMB, T_CRAWL - 0.45); place(bro, TR.x, lerp(0.0, L.BR_Y - 0.9, u), TR.z + 0.66, Math.PI); const c = Math.sin(ts * 12); p = { armR: [2.5 + c * 0.25, 0.75, 0], elbowR: 0.7, armL: [2.5 - c * 0.25, 0.75, 0], elbowL: 0.7, legR: [0.45 + c * 0.3, 0.75], kneeR: 1.3, legL: [0.45 - c * 0.3, 0.75], kneeL: 1.3, spine: [0.15, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      else { // on the branch: crawl toward the window (hips height above the branch)
        let hx; if (ts < T_SQUISH) hx = lerp(TR.x - 0.6, 5.62, smooth(seg(ts, T_CRAWL - 0.4, T_SQUISH))); else if (ts < T_WIN + 0.1) hx = 5.62; else hx = lerp(5.62, 6.45, smooth(seg(ts, T_WIN + 0.1, 43.9)));
        const c = ts < T_SQUISH || (ts > T_WIN + 0.1 && ts < 43.9) ? Math.sin(ts * 13) : 0; const hy = L.BR_Y + 0.14 + 0.3;
        p = { armR: [1.5 + c * 0.3, 0.1, 0], elbowR: 0.2, armL: [1.5 - c * 0.3, 0.1, 0], elbowL: 0.2, legR: [1.55 - c * 0.25, 0.12], kneeR: 1.6, legL: [1.55 + c * 0.25, 0.12], kneeL: 1.6, head: [-0.9, 0, 0], hipY: 0 }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
        if (ts > T_SQUISH && ts < T_WIN + 0.1) { f = { eyes: 'squeeze', mouth: 'wavy', brow: 'up' }; p.head = [-1.2, 0, 0.1]; }
        if (ts > T_WIN + 0.1) f = { eyes: 'wide', mouth: 'o', brow: 'up' }; if (ts > T_SAW) f = { eyes: 'wide', mouth: 'wavy', brow: 'worried' };
        let hip = V3(hx, hy, TR.z); let rz = 0;
        if (ts > T_BREAK) { // ride the branch down (branch local frame)
          branch.updateMatrixWorld(true); hip = branch.localToWorld(V3(hx - (TR.x - 0.25), 0.14 + 0.3, 0)); const e = new THREE.Euler().setFromQuaternion(branch.getWorldQuaternion(qq)); rz = e.z; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false; }
        if (ts > T_LAND) { hip = V3(6.3, 0.95, -1.35); rz = 0; p = { armR: [2.7, 0.5, 0], elbowR: 0.3, armL: [2.7, 0.5, 0], elbowL: 0.3, head: [0, 0, Math.sin(ts * 6) * 0.3] }; f = { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' }; placeHip(bro, hip, 0, 0, 0, BS, 0); }
        else placeHip(bro, hip, Math.PI / 2, -Math.PI / 2, rz, BS, 0);
        if (ts > T_LAND && ts < T_LAND + 0.25) bro.group.position.y += 0.4 * Math.sin(seg(ts, T_LAND, T_LAND + 0.25) * Math.PI);
      }
    } else if (ts < T_FB2 || t < T_FB2) vis = false;
    else { // present: under the bed → out → next to the hero
      if (ts < T_OUT) { placeHip(bro, underBedHip.clone().add(V3(0, 0, 0)), Math.PI / 2, 0, 0, BS); p = UNDER(t); f = { eyes: ts > T_UNDER ? 'happy' : 'half', mouth: 'grin', brow: 'angry' }; bpad = false; }
      else if (ts < 72.1) { const u = smooth(seg(ts, T_OUT, 71.95)); placeHip(bro, underBedHip.clone().add(V3(0, 0, 1.45 * u)), Math.PI / 2, 0, 0, BS); p = { ...UNDER(t), armR: [2.6 + Math.sin(ts * 14) * 0.4, 0.35, 0], armL: [2.6 - Math.sin(ts * 14) * 0.4, 0.35, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
      else { const k = smooth(seg(ts, 72.1, 72.45)); placeHip(bro, V3(3.0, lerp(F2 + 0.13, F2 + 0.98 * BS, k), lerp(-0.7, -0.55, k)), Math.PI / 2 * (1 - k), lerp(0, -0.4, k), 0, BS);
        p = { armR: [lerp(2.6, 2.9, k), 0.4, 0], elbowR: 0.4 + Math.sin(ts * 12) * 0.4 * k, armL: [0.3, 0.3, 0], head: [-0.85 * (1 - k), 0, 0.15 * k] }; f = { eyes: 'happy', mouth: 'open' };
        if (ts > 74.3) { const l = Math.sin(ts * 20) * 0.08; p = { armR: [0.9, 0.5, 0], elbowR: 2.2, armL: [0.9, 0.5, 0], elbowL: 2.2, spine: [-0.15 + l, 0, 0], head: [-0.25 + l, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin' }; } }
    }
    bro.group.visible = vis; if (!vis) return bpad;
    if (blinkOK && f.eyes === 'open' && blink(t, 1.3)) f = { ...f, eyes: 'closed' };
    bro.pose(p); bro.setFace(f);
    if (glass.visible) { // glass pressed between the ear and the wall (world space), the hand holds it
      bro.group.updateMatrixWorld(true); const hp = bro.head.getWorldPosition(V3(0, 0, 0)); const k = smooth(seg(ts, T_GLASS - 0.2, T_GLASS + 0.2));
      glass.position.set(lerp(hp.x + 0.05, PX0 - 0.105, k), hp.y + 0.2, hp.z - 0.16); }
    return bpad;
  }

  // ================= MOM =================
  const MOMHIP = V3(-2.7, 0.74, -2.15);
  function momUpdate(t, ts, fb) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; let vis = true; driver.visible = false; curlers.visible = false; let blinkOK = true;
    const kitchen = () => { place(mom, 2.4, 0, -2.15, 0.15); const st = Math.sin(t * 6); p = { armR: [1.1, 0.1, 0], elbowR: 1.2 + st * 0.2, armL: [0.3, 0.2, 0], head: [0.15, 0, Math.sin(t * 1.3) * 0.08] }; f = { eyes: 'half', mouth: 'smile' }; };
    if (fb) kitchen();
    else if (ts < T_NIGHT || (ts > T_DAY && ts < T_MOMUP) || (ts > 51.95 && ts < 58.5) || ts > 60.05) kitchen();
    else if (ts < T_DAY) { // night: in bed; wakes up angry at T_MOM
      curlers.visible = true; const k = smooth(seg(ts, T_MOM - 0.25, T_MOM + 0.1)) * (1 - smooth(seg(ts, 24.6, 25.0))); placeHip(mom, MOMHIP, -Math.PI / 2 * (1 - k), 0, 0, MS, -0.0);
      p = { legR: [1.5 * k, 0.04], legL: [1.5 * k, 0.04], kneeR: 0, kneeL: 0, armR: [0.15 + 0.9 * k, 0.15, 0], elbowR: 2.2 * k, armL: [0.15 + 0.9 * k, 0.15, 0], elbowL: 2.2 * k, head: [-0.1, 0, 0] };
      f = k > 0.5 ? { eyes: 'half', mouth: 'frown', brow: 'angry' } : { eyes: 'closed', mouth: 'o', brow: null }; blinkOK = false;
    } else if (ts < 51.95) { // remove the door
      if (ts < T_FIND) { const u = seg(ts, T_MOMUP, T_FIND - 0.05); place(mom, lerp(-3.9, -1.55, smooth(u)), F2, -1.2, Math.PI / 2); p = u < 1 ? walkPose(ts * 9, 0.4) : {}; f = { eyes: 'open', mouth: 'flat', brow: 'flat' }; }
      else if (ts < T_SCREW) { place(mom, -1.55, F2, -1.2, Math.PI / 2); const ph = Math.max(0, Math.sin((ts - T_FIND + 0.1) * 3.2 * Math.PI)); p = { armR: [1.45, 0.05, 0], elbowR: 0.4 - ph * 0.3, armL: [1.45, 0.05, 0], elbowL: 0.4 - ph * 0.3, spine: [0.1 + ph * 0.1, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'angry' }; if (ts > T_GATE + 0.6) { p = { armR: [1.0, 0.6, 0], elbowR: 2.3, armL: [1.0, 0.6, 0], elbowL: 2.3, head: [0, 0.3, 0.1] }; f = { eyes: 'half', mouth: 'frown', brow: 'angry' }; } }
      else if (ts < T_OFF) { place(mom, -1.5, F2, -1.62, Math.PI / 2); driver.visible = true; const tw = Math.sin(ts * 18) * 0.3; const hy = ts < 50.45; p = { armR: [hy ? 1.9 : 0.95, 0.0, tw], elbowR: hy ? 0.4 : 0.5, armL: [0.9, 0.1, 0], elbowL: 0.9, spine: [hy ? 0 : 0.35, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      else { const u = seg(ts, T_OFF + 0.15, 51.9); const x = lerp(-1.6, -3.9, smooth(u)); place(mom, x, F2, -1.2, Math.PI / 2); p = { ...(u > 0 && u < 1 ? walkPose(-ts * 8, 0.35) : {}), armR: [1.35, -0.05, 0], elbowR: 0.4, armL: [1.35, -0.05, 0], elbowL: 0.4, spine: [-0.08, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
    } else if (ts < 60.05) { // walks by the "bookcase", shrugs
      const u = seg(ts, 58.5, 59.6); place(mom, lerp(-3.9, -2.2, smooth(u)), F2, -0.85, u < 1 ? Math.PI / 2 : 0.2); p = u < 1 ? walkPose(ts * 8, 0.4) : { armR: [0.4, 0.9, 0], elbowR: 1.6, armL: [0.4, 0.9, 0], elbowL: 1.6, head: [0, 0, 0.2] }; f = u < 1 ? { eyes: 'open', mouth: 'flat' } : { eyes: 'half', mouth: 'wavy', brow: 'up' };
    }
    mom.group.visible = vis; if (!vis) return;
    if (blinkOK && f.eyes === 'open' && blink(t, 2.1)) f = { ...f, eyes: 'closed' };
    mom.pose(p); mom.setFace(f);
  }

  // ================= TV SCREEN =================
  function drawTV(t, mode) {
    const c = tvScr.userData.c, g = c.getContext('2d'), w = 512, h = 288;
    if (mode === 'off') { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1a1c24'); gr.addColorStop(1, '#05060a'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.06)'; g.beginPath(); g.moveTo(60, 0); g.lineTo(180, 0); g.lineTo(80, h); g.lineTo(-40, h); g.fill(); tvScr.needsUpdate = true; return [0, 0, 0]; }
    if (mode === 'dead') { g.fillStyle = '#10121a'; g.fillRect(0, 0, w, h); const on = Math.sin(t * 7) > -0.3; g.strokeStyle = on ? '#ff3a2a' : '#5a1a14'; g.lineWidth = 12; g.beginPath(); g.roundRect(166, 92, 160, 88, 14); g.stroke(); g.fillStyle = g.strokeStyle; g.fillRect(330, 118, 18, 36); g.fillRect(180, 106, 18, 60);
      g.fillStyle = '#ffffff'; g.font = '800 30px Mont'; g.textAlign = 'center'; g.fillText('ГЕЙМПАД РАЗРЯЖЕН', w / 2, 228); tvScr.needsUpdate = true; return [0.5, 0.15, 0.15]; }
    // game: neon city chase at night (generic), police lights when mode === 'police'
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#2a0a4a'); sky.addColorStop(0.55, '#ff4a8a'); sky.addColorStop(0.75, '#ffb03a'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffe070'; g.beginPath(); g.arc(w / 2, h * 0.62, 50, Math.PI, 0); g.fill();
    for (let i = 0; i < 14; i++) { const bx = ((i * 47 - t * 60) % (w + 80) + w + 80) % (w + 80) - 40; const bh = 60 + (i * 37 % 70); g.fillStyle = i % 2 ? '#1a0a2a' : '#2a1040'; g.fillRect(bx, h * 0.7 - bh, 40, bh); g.fillStyle = '#ffd23f'; for (let k = 0; k < 5; k++) if ((i + k) % 3) g.fillRect(bx + 8 + (k % 2) * 16, h * 0.7 - bh + 10 + k * 10, 6, 5); }
    for (let i = 0; i < 6; i++) { const px = ((i * 110 - t * 240) % (w + 120) + w + 120) % (w + 120) - 60; g.fillStyle = '#2ec46a'; g.fillRect(px, h * 0.68 - 30, 6, 30); g.beginPath(); g.arc(px + 3, h * 0.68 - 34, 14, 0, 7); g.fill(); }
    g.fillStyle = '#20222c'; g.fillRect(0, h * 0.7, w, h * 0.3); g.fillStyle = '#ffffff'; for (let i = 0; i < 8; i++) { const lx = ((i * 80 - t * 400) % (w + 80) + w + 80) % (w + 80) - 40; g.fillRect(lx, h * 0.84, 40, 5); }
    const car = (x, y, col, police) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, 90, 24, 8); g.fill(); g.beginPath(); g.roundRect(x + 18, y - 16, 50, 20, 8); g.fill(); g.fillStyle = '#9adcff'; g.fillRect(x + 24, y - 12, 18, 12); g.fillRect(x + 46, y - 12, 16, 12); g.fillStyle = '#111'; g.beginPath(); g.arc(x + 20, y + 24, 10, 0, 7); g.arc(x + 70, y + 24, 10, 0, 7); g.fill();
      if (police) { const a = Math.sin(t * 18) > 0; g.fillStyle = a ? '#ff2a2a' : '#2a5aff'; g.fillRect(x + 30, y - 24, 12, 8); g.fillStyle = a ? '#2a5aff' : '#ff2a2a'; g.fillRect(x + 44, y - 24, 12, 8); } };
    const wob = Math.sin(t * 3) * 10; car(260 + wob, h * 0.74, '#ff3a2a', false); if (mode === 'police') { car(110 + Math.sin(t * 2.4) * 18, h * 0.76, '#f4f4f4', true); car(20 + Math.sin(t * 2.1) * 12, h * 0.73, '#f4f4f4', true); }
    g.font = '800 26px Mont'; g.textAlign = 'right'; for (let i = 0; i < 5; i++) { g.fillStyle = mode === 'police' && i < 4 ? '#ffd23f' : 'rgba(255,255,255,0.35)'; g.fillText('★', w - 12 - i * 26, 30); }
    g.textAlign = 'left'; g.fillStyle = '#7ed957'; g.fillText('$ 1 000 000', 12, 30);
    tvScr.needsUpdate = true; if (mode === 'police') { const a = Math.sin(t * 18) > 0; return a ? [1.0, 0.25, 0.3] : [0.3, 0.4, 1.0]; } return [0.9, 0.45, 0.8];
  }

  return {
    render(t) {
      const ts = stateT(t); const fb = fbReplay(t) && !DBT; const fbAll = t >= T_FB0 && t < T_FB2 && !DBT;
      // day/night (+ fast day cycles in the "played all day" flashback)
      let nt = nightK(ts); if (fb && t > T_ALLDAY - 0.1 && t < 69.2) nt = 0.5 - 0.5 * Math.cos((t - T_ALLDAY + 0.1) * 7.5);
      skyMat.uniforms.top.value.setHex(0x2f8fff).lerp(new THREE.Color(0x070d2a), nt); skyMat.uniforms.hor.value.setHex(0xb8e4ff).lerp(new THREE.Color(0x1c2a5a), nt); skyMat.uniforms.night.value = nt; scene.fog.color.copy(skyMat.uniforms.hor.value);
      sun.color.setHex(0xfff2dc).lerp(new THREE.Color(0x7a9aff), nt); sun.intensity = lerp(2.5, 0.55, nt); hemi.intensity = lerp(1.1, 0.32, nt); hemi.color.setHex(0xeaf4ff).lerp(new THREE.Color(0x4a5aa0), nt); hemi.groundColor.setHex(0x9a8a70).lerp(new THREE.Color(0x1a1a30), nt);
      fill.intensity = lerp(0.55, 0.35, nt); fill.color.setHex(0xffe8d8).lerp(new THREE.Color(0x8aa0ff), nt); moon.visible = nt > 0.01; moon.material.opacity = nt; scene.environmentIntensity = lerp(0.35, 0.12, nt);
      // ---- props ----
      const cx = commodeX(ts); bean.position.y = t >= T_SLAM || DBT ? F2 : -50;
      if (ts < T_AWAY) { commode.position.set(cx, F2, -1.2); commode.rotation.set(0, 0, 0); for (const h of HITS) if (ts > h && ts < h + 0.3) commode.rotation.y = wobble(ts, h, 5, 10) * 0.04; }
      else { const k = smooth(seg(ts, T_AWAY, 11.0)); commode.position.set(lerp(0.45, 0.35, k), F2, lerp(-1.2, ZB + 0.33, k)); commode.rotation.set(0, lerp(0, Math.PI / 2, k), 0); }
      // door
      const doorOn = ts < T_OFF; door.visible = ts < 51.95; door.userData.strip.visible = ts > T_STRIP;
      if (doorOn) { door.position.set((PX0 + PX1) / 2, F2, DZ0); door.rotation.set(0, doorAngle(ts, cx), 0); }
      else { const u = smooth(seg(ts, T_OFF, T_OFF + 0.3)); const mx = lerp(-1.6, -3.9, smooth(seg(ts, T_OFF + 0.15, 51.9))); door.position.set(lerp((PX0 + PX1) / 2, mx + 0.48, u), F2 + 0.06 * u, DZ0); door.rotation.set(0, 0, -0.05 * u); }
      // brackets, beam
      const brk = (t0) => easeOutBack(seg(ts, t0 - 0.05, t0 + 0.2), 2.5); const beamGone = ts > 52.55;
      for (const [b, t0] of [[brA, T_BR1], [brB, T_BR2]]) { const k = beamGone ? 1 - seg(ts, 52.55, 52.7) : brk(t0); b.visible = k > 0.01; b.scale.setScalar(Math.max(0.01, k)); }
      if (ts < T_LIFT) { beam.visible = ts > T_AWAY; beam.position.set(-0.45, F2 + 0.1, -1.2); beam.rotation.set(0, 0, 0); }
      else if (ts < T_DROP) { beam.visible = true; let pos; if (ts < 13.8) pos = V3(-0.45, F2 + 0.1 + smooth(seg(ts, 13.6, 13.8)) * 0.6, -1.2); else if (ts < 14.12) pos = V3(lerp(-0.45, -0.55, seg(ts, 13.8, 14.1)), lerp(F2 + 0.7, F2 + 1.95, smooth(seg(ts, 13.8, 14.1))), -1.2); else pos = V3(lerp(-0.55, BRX, easeIn(seg(ts, 14.12, T_DROP))), lerp(F2 + 1.95, BRY, easeIn(seg(ts, 14.12, T_DROP))), -1.2); beam.position.copy(pos); beam.rotation.set(0, 0, 0); }
      else { beam.visible = !beamGone || ts < 52.7; beam.position.set(BRX, BRY + Math.max(0, wobble(ts, T_DROP, 5, 9)) * 0.03, -1.2); beam.scale.setScalar(beamGone ? Math.max(0.01, 1 - seg(ts, 52.55, 52.7)) : 1); }
      // second wall + foam
      W2.forEach((m, i) => { const t0 = T_WALL + i * 0.25; const k = easeOutBack(seg(ts, t0, t0 + 0.28), 1.6); m.visible = k > 0.01; m.scale.y = Math.max(0.01, k); });
      foam.forEach((f, i) => { const t0 = T_FOAM + i * 0.035; const k = easeOutBack(seg(ts, t0, t0 + 0.22), 2.5); f.visible = k > 0.01; f.scale.setScalar(Math.max(0.01, k)); });
      onAir.visible = ts > T_FOAM + 0.3; onAir.scale.setScalar(Math.max(0.01, easeOutBack(seg(ts, T_FOAM + 0.3, T_FOAM + 0.55), 2.5))); onAir.userData.f.material.emissiveIntensity = ts > T_FOAM + 0.4 && ts < T_DAY ? 1.5 : 0.2;
      // bookcase (hinge corner at the hallway face, back end at z = DZ0 - 0.15)
      const bkZ = DZ0 - 0.15; book.visible = ts > T_BOOK - 0.05 && !fb;
      { const bx = ts < T_SET ? lerp(-3.4, PX0, smooth(seg(ts, T_BOOK, T_SET - 0.05))) : PX0; const open = smooth(seg(ts, T_OPEN, T_OPEN + 0.5)) * (1 - smooth(seg(ts, T_SHUT, T_SHUT + 0.4)));
        book.position.set(bx, F2 + (ts > T_SET && ts < T_SET + 0.25 ? Math.max(0, wobble(ts, T_SET, 6, 10)) * 0.03 : 0), bkZ); book.rotation.y = -open * 1.45; const pull = smooth(seg(ts, 56.15, 56.4)) * (1 - smooth(seg(ts, 58.6, 58.9))); fake.rotation.z = -pull * 0.45; }
      facade.visible = (ts > T_GONE && ts < 60.08) || ts > 74.9; { const k = ts > 74.9 ? smooth(seg(ts, 74.9, 75.6)) : smooth(seg(ts, T_GONE, T_GONE + 0.55)); facade.scale.y = Math.max(0.01, k); }
      // light leak
      const tvOn = !fbAll ? (ts > T_NIGHT + 0.3 && ts < T_DARK + 1.5) || (ts > 39.6 && ts < 43.45) || (ts > 62.0) : fb && t > 68.35 && t < 69.2;
      const mode = !tvOn ? 'off' : (ts > T_DEAD && !fbAll) ? 'dead' : (ts > T_SIREN && ts < T_DARK + 1.5 && !fbAll) ? 'police' : 'game';
      const tvc = drawTV(t, mode); tvL.color.setRGB(tvc[0], tvc[1], tvc[2]); tvL.intensity = mode === 'off' ? 0 : lerp(1.4, 3.2, nt);
      const pol = mode === 'police' ? 1 : 0; const pa = Math.sin(t * 18) > 0; polR.intensity = pol * (pa ? 3.5 : 0.3) * lerp(0.4, 1, nt); polB.intensity = pol * (pa ? 0.3 : 3.5) * lerp(0.4, 1, nt);
      const lk = ts > 31.0 && ts < T_DAY ? (1 - smooth(seg(ts, T_DARK, 38.9))) : 0; leak.visible = lk > 0.01; leak.material.color.setRGB(tvc[0], tvc[1], tvc[2]).multiplyScalar(lk * 0.9); leakLine.visible = lk > 0.01; leakLine.material.color.setRGB(tvc[0], tvc[1], tvc[2]).multiplyScalar(0.6 + lk * 0.6); leakL.intensity = lk * 2.0; leakL.color.setRGB(tvc[0], tvc[1], tvc[2]);
      // interior lights
      const day = 1 - nt; roomL.intensity = day * 1.4; hallL.intensity = day * 1.2 + (ts > T_GLOW - 0.2 && ts < T_DARK ? 0 : 0); f1L.intensity = day * 1.0 + (ts > T_MOM - 0.1 && ts < 24.9 ? 1.6 : 0); kitL.intensity = day * 1.2;
      lampMom.intensity = ts > T_MOM - 0.1 && ts < 24.9 ? 2.2 : 0; lampMom.userData.shade.emissiveIntensity = lampMom.intensity > 0 ? 1.5 : 0;
      // window sash opens outward for the saw
      { const k = smooth(seg(ts, T_WIN, T_WIN + 0.3)) * (1 - smooth(seg(ts, 46.6, 47.1))); winSash.rotation.y = -k * 1.2; }
      // clock: day 16:00, night 2:00; spins during the flashback
      { let hr = nt > 0.5 ? 2 : 16; if (fb && t > T_ALLDAY - 0.1 && t < 69.2) hr = 9 + (t - T_ALLDAY) * 14; else if (fbAll) hr = 10; clock.userData.hh.rotation.z = -hr / 12 * Math.PI * 2; clock.userData.mh.rotation.z = -hr * Math.PI * 2 + (fbAll ? 0 : -t * 0.02); }
      // branch: sawn → falls into the bush
      { const br = branch; if (ts < T_BREAK) { br.position.set(-0.25, L.BR_Y, 0); br.rotation.set(0, 0, ts > T_SAW ? Math.sin(ts * 40) * 0.005 : 0); br.visible = true; }
        else { const u = seg(ts, T_BREAK, T_LAND); const k = easeIn(u); br.position.set(-0.25 - 0.4 * k, L.BR_Y - (L.BR_Y - 0.7) * k, 0.25 * k); br.rotation.set(0, 0, -0.35 * k + (ts > T_LAND ? wobble(ts, T_LAND, 4, 8) * 0.05 : 0)); br.visible = true; } }
      // pole saw
      saw.visible = ts > T_WIN + 0.25 && ts < T_BREAK + 0.5; if (saw.visible) { hero.group.updateMatrixWorld(true); }
      // ---- characters ----
      heroUpdate(t, ts, fbAll); const bpad = broUpdate(t, ts, fb); momUpdate(t, ts, fbAll);
      if (saw.visible) { hero.hands[0].getWorldPosition(tmp); hero.hands[1].getWorldPosition(tmp2); const gp = tmp.clone().add(tmp2).multiplyScalar(0.5); const tgt = V3(L.TREE.x - 0.45, L.BR_Y + 0.12, L.TREE.z); const sw = ts > T_SAW && ts < T_BREAK ? Math.sin((ts - T_SAW) * 22) * 0.12 : 0;
        const ext = smooth(seg(ts, T_WIN + 0.25, T_WIN + 0.7)); const dir = tgt.clone().sub(gp); const len = dir.length(); saw.position.copy(gp).addScaledVector(dir.normalize(), sw); saw.rotation.set(0, 0, Math.atan2(dir.y, dir.x)); saw.scale.set(ext * (len - 0.2) / 3.0 * 0.99, 1, 1); }
      // gamepad
      { let show = false; if (padMode !== 'none' || bpad) { const ch = bpad ? bro : hero; ch.group.updateMatrixWorld(true); ch.hands[0].getWorldPosition(tmp); ch.hands[1].getWorldPosition(tmp2); pad.position.copy(tmp).add(tmp2).multiplyScalar(0.5); pad.position.y += 0.02; pad.rotation.set(0.5, ch.group.rotation.y + Math.PI, 0, 'YXZ'); pad.scale.setScalar(bpad ? 0.8 : 1); show = true;
          if (padMode === 'lap') { pad.position.set(BEAN.x, F2 + 0.52, BEAN.z - 0.35); pad.rotation.set(0.1, Math.PI, 0); }
          if (padMode === 'drop') { const u = seg(ts, T_WALLED - 0.1, T_WALLED + 0.35); pad.position.set(lerp(1.85, 2.0, u), Math.max(F2 + 0.03, F2 + 1.0 + 1.5 * u - 6 * u * u), lerp(-0.5, -0.3, u)); pad.rotation.set(u * 8, 0.4, u * 3); } }
        if (padMode === 'hand') { pad.position.copy(hero.hands[0].getWorldPosition(tmp)); }
        pad.visible = show; const dead = (ts > T_DEAD && !fbAll) || (fb && t > 69.0); pad.userData.led.material.color.setHex(dead ? (Math.sin(t * 9) > 0 ? 0xff2a2a : 0x220000) : 0x3aa0ff); }
      // ---- particles ----
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        const burstAt = (t0, dur, c, cnt, r0, r1, col = 0xffffff, op = 0.9) => { if (ts > t0 && ts < t0 + dur) { const u = seg(ts, t0, t0 + dur); for (let i = 0; i < cnt; i++) { const a = i * 2.4 + t0; const r = r0 + easeOut(u) * (r1 + hash(i) * 0.3); put(c.clone().add(V3(Math.cos(a) * r, Math.abs(Math.sin(a)) * r * 0.6 + u * 0.2, Math.sin(a * 1.7) * r * 0.5)), (0.25 + u * 0.5) * (0.7 + hash(i * 3) * 0.6), col, op * (1 - u)); } } };
        if (ts < T_SLAM) for (let i = 0; i < 6; i++) { const u = (ts * 2.5 + i / 6) % 1; put(V3(cx + 0.35 + u * 0.8, F2 + 0.06 + u * 0.15, -1.2 + (hash(i) - 0.5) * 0.9), 0.15 + u * 0.3, 0xfff0dd, 0.55 * (1 - u)); }
        burstAt(T_SLAM, 0.6, V3(-0.95, F2 + 0.5, -1.2), 12, 0.1, 0.6, 0xfff4e0);
        for (const h of HITS) burstAt(h, 0.5, V3(-0.95, F2 + 0.6, -1.0), 7, 0.1, 0.45, 0xfff4e0, 0.8);
        burstAt(T_DROP, 0.6, V3(BRX, BRY, -1.2), 10, 0.1, 0.5, 0xe8d8c0, 0.8); burstAt(T_RAM, 0.5, V3(-1.15, F2 + 0.6, -1.2), 8, 0.1, 0.45, 0xfff4e0, 0.8);
        W2.forEach((m, i) => burstAt(T_WALL + i * 0.25 + 0.15, 0.5, V3((SX0 + SX1) / 2, F2 + 0.1, i < 3 ? [-2.8, -2.1, -0.35][i] : -1.2), 4, 0.1, 0.4, 0xffffff, 0.7));
        burstAt(T_SET - 0.02, 0.6, V3(-1.3, F2 + 0.2, -1.2), 10, 0.15, 0.7, 0xf0e6d6, 0.8); burstAt(T_LAND, 0.8, V3(6.3, 0.9, -1.5), 12, 0.3, 1.0, 0x8ee07a, 0.85);
        burstAt(T_GONE + 0.1, 0.7, V3(2.0, 4.3, 0.3), 14, 0.5, 2.0, 0xffffff, 0.8); burstAt(74.95, 0.7, V3(2.0, 4.3, 0.3), 14, 0.5, 2.0, 0xffffff, 0.8);
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      { let n = 0; const setC = (p, r, s, col) => { if (n >= 80) return; m4.compose(p, qq.setFromEuler(eu.set(r, r * 1.3, 0)), V3(s, s, s)); chips.setMatrixAt(n, m4); chips.setColorAt(n, chipCol.setHex(col)); n++; };
        for (const [t0, c] of [[T_BR1, V3(BRX - 0.1, BRY + 0.1, DZ1 + 0.22)], [T_BR2, V3(BRX - 0.1, BRY + 0.1, DZ0 - 0.22)]]) if (ts > t0 - 0.6 && ts < t0 + 0.2) for (let i = 0; i < 8; i++) { const u = (ts * 3 + hash(i)) % 1; setC(c.clone().add(V3(u * 0.3, -u * 0.4 + 0.2 * u * (1 - u), (hash(i * 3) - 0.5) * 0.3 * u)), i + ts * 4, 0.6, 0xf0f0f0); }
        if (ts > T_SAW && ts < T_BREAK + 0.1) for (let i = 0; i < 22; i++) { const u = (ts * 2.2 + hash(i)) % 1; setC(V3(L.TREE.x - 0.45 + (hash(i * 7) - 0.5) * 0.2, L.BR_Y - u * 1.6, L.TREE.z + (hash(i * 5) - 0.3) * 0.4 * u), i + ts * 6, 0.7, 0xe8c890); }
        if (ts > HAMS[0] - 0.05 && ts < 36.4) for (let i = 0; i < 6; i++) { const u = (ts * 3 + hash(i)) % 1; setC(V3(-0.8 + u * 0.3, F2 + 0.05 + u * 0.2 * (1 - u), -1.2 + (hash(i) - 0.5) * 0.8), i + ts * 5, 0.5, 0x333333); }
        if (ts > T_BREAK && ts < T_LAND + 0.8) for (let i = 0; i < 16; i++) { const u = seg(ts, T_BREAK, T_LAND + 0.8); setC(V3(6.3 + Math.cos(i * 2.4) * u * 1.4, Math.max(0.05, 3.2 * (1 - u) + Math.sin(i) * 0.3), -1.6 + Math.sin(i * 1.7) * u), i + u * 8, 1.6, 0x3fbf3f); }
        chips.count = n; chips.instanceMatrix.needsUpdate = true; if (chips.instanceColor) chips.instanceColor.needsUpdate = true; chips.visible = n > 0; }
      { let n = 0; for (const [t0, c] of [[T_BR1, V3(BRX - 0.12, BRY + 0.15, DZ1 + 0.22)], [T_BR2, V3(BRX - 0.12, BRY + 0.15, DZ0 - 0.22)]]) if (ts > t0 - 0.15 && ts < t0 + 0.3) { const u = seg(ts, t0 - 0.15, t0 + 0.3); for (let i = 0; i < 15; i++) { const a = i * 2.39; m4.compose(c.clone().add(V3(Math.abs(Math.cos(a)) * u * 0.5, Math.sin(a) * u * 0.3 - u * u * 0.4, Math.sin(a * 1.3) * u * 0.4)), qq.identity(), V3(1, 1, 1).multiplyScalar(1 - u)); sparks.setMatrixAt(n++, m4); } }
        sparks.count = n; sparks.instanceMatrix.needsUpdate = true; sparks.visible = n > 0; }
      // ---- grade ----
      grade.uniforms.time.value = t;
      const tvGlow = mode !== 'off' ? nt * 0.05 : 0; grade.uniforms.tint.value.set(1 - nt * 0.12, 1 - nt * 0.06, 1 + nt * 0.1);
      grade.uniforms.vhs.value = t > T_FB0 - 0.02 && t < T_FB1 + 0.05 ? 1 : fb ? 0.12 : 0; grade.uniforms.sepia.value = fb ? 0.28 : 0;
      const fl = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(t - tt) / w) * a;
      grade.uniforms.flash.value = fl(T_SLAM + 0.02, 0.1, 0.4) + fl(T_DROP + 0.02, 0.08, 0.25) + fl(T_FB0, 0.1, 0.4) + fl(T_FB2, 0.1, 0.45) + fl(T_WALLED, 0.1, 0.3) + fl(T_LAND, 0.08, 0.25);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = 0.004 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.08 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008 + (t < T_SLAM ? Math.sin(t * 16) * 0.015 : 0)); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const sk = (t0, a0, f0 = 9, d0 = 7) => (t > t0 && t < t0 + 0.5 ? wobble(t, t0, f0, d0) * a0 : 0);
      const shake = sk(T_SLAM, 0.07) + HITS.reduce((s, h) => s + sk(h, 0.04), 0) + sk(T_DROP, 0.05) + sk(T_RAM, 0.03) + sk(T_LAND, 0.06) + sk(T_SET, 0.03) + sk(T_WALLED, 0.04) + (ts > 44.1 && ts < 45.1 ? Math.sin(t * 44) * 0.006 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3) vel.set(0, 0); if (t < T_SLAM) vel.multiplyScalar(0.35);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      if (QS.get('noshadow')) sun.castShadow = false;
      composer.render();
      hud.draw(t, cam, { ts, hero, bro, mom, fb, fbAll, cx, tvc, nt, book, fake, BRX, BRY });
    },
  };
}
