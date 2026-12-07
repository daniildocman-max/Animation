// «Битва снайперов» — plasticine characters, meadow with a cutaway burrow, 9:16, 30 fps. Times = voice-over times (audio/sniper_voice.mp3).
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
import { SniperHUD } from './sniper_hud.js';
import { makeTree } from './bus_models.js';
import { makeSpade, makeCrate } from './snowman_models.js';
import { V3, sm, metal, box, cyl, shadowAll, puffTex, glowTex, glintTex, flashTex, makeRifle, addGhillie, makeBinoculars, makeHelmetStick, makeBullet, makeBottle, rockGeo, rockTex, makeBulb, makePlaster, makeEyePatch, makeLog } from './sniper_models.js';

export const DURATION = 54.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time

// ---------- layout ----------
const HS = 0.74, ES = 0.78;                 // hero / enemy scale
const ZC = -0.45;                            // lane of the hero (and the burrow) behind the section plane z = 0
const XF = -0.75, YP = 0.2;                  // hero feet x when prone at the site, prone height on the grass
const YB = -0.24;                            // hero height inside the burrow
const ZN = -3.2;                             // back of the section block
const HOLES = {};
// decoy mound (plan C): superellipsoid dome, burrow mouth facing the enemy (+x), leg hole on the top-back
const MND = { x: 0.25, z: ZC, rxF: 0.92, rxB: 0.78, ry: 1.15, y0: -0.25, rz: 0.95, e: 0.6 };
const moundY = (x, z) => { const a = (x - MND.x) / (x > MND.x ? MND.rxF : MND.rxB), b = (z - MND.z) / MND.rz; const r2 = a * a + b * b; return r2 < 1 ? MND.y0 + MND.ry * Math.pow(1 - Math.pow(r2, 1 / MND.e), MND.e / 2) : -1; };
const moundFrontX = (y, z) => { const ny = Math.pow(clamp((y - MND.y0) / MND.ry), 1 / MND.e); const rho = Math.pow(Math.sqrt(Math.max(0, 1 - ny * ny)), MND.e); const b = (z - MND.z) / MND.rz; return MND.x + Math.sqrt(Math.max(0, rho * rho - b * b)) * MND.rxF; };
const inMound = (x, z, pad = 0) => { const a = (x - MND.x) / ((x > MND.x ? MND.rxF : MND.rxB) + pad), b = (z - MND.z) / (MND.rz + pad); return a * a + b * b < 1; };
const HF_Y = 0.42, HF_Z = ZC + 0.11, HF_R = 0.35;                    // front burrow mouth
const HF_C = [moundFrontX(HF_Y, HF_Z), HF_Y, HF_Z];
const HT_C = [-0.02, moundY(-0.02, ZC), ZC], HT_A = [-0.32, 0.95, 0], HT_R = 0.21; // leg hole (top-back) + its outward axis
const T_PITCH = 0.4;                                                 // hero body pitch inside the burrow (head down)
const bodyDir = (p) => [Math.cos(p), -Math.sin(p)];                 // prone body direction (feet -> head) in the x-y plane
const H_HEAD = [HF_C[0] - 0.24, 0.33];                               // hero head centre in the burrow
const H_HIPS = [H_HEAD[0] - 0.64 * bodyDir(T_PITCH)[0], H_HEAD[1] - 0.64 * bodyDir(T_PITCH)[1]];
const D_PITCH = 0.12, D_HIPS = [0.17, moundY(0.17, ZC) + 0.19];    // dummy on top of the mound
const D_HEAD = V3(D_HIPS[0] + 0.64 * Math.cos(D_PITCH), D_HIPS[1] - 0.64 * Math.sin(D_PITCH), ZC);
const H_WIN = V3(1.62, 0, ZC + 0.2);                                 // hero stands here after bursting out
const HILL = { x: 21.5, z: -1.5, rx: 5, ry: 1.3, rz: 4 };
const hillY = (x, z) => { const u = ((x - HILL.x) / HILL.rx) ** 2 + ((z - HILL.z) / HILL.rz) ** 2; return u < 1 ? HILL.ry * Math.sqrt(1 - u) : 0; };
const EF = V3(21.6, 0, -1.5); const EY = 1.47;          // enemy prone feet on the ridge
const EYE_E = V3(20.12, 1.68, -1.5);                     // enemy eye (scope POV)
const ROCK = V3(-5.6, 0.75, -1.6), HR = V3(-7.55, 0, -1.4), E2 = V3(-15.5, 0, -1.4);
const BOT = V3(15.2, 0, -2.3);
const SUN = V3(0.55, 0.6, 0.58).normalize();
const MUZ_E = V3(19.4, 1.5, -1.5);

// ---------- key times (voice) ----------
const T_POV0 = 1.0, T_LUCH = 1.58, T_SH = [2.8, 3.15, 3.5], T_INTRO = 4.12, T_GH = 5.8, T_LIE = 6.68, T_CAP = 8.24, T_SUN = 9.36, T_GLINT = 10.04,
  T_EP1 = 10.5, T_FIRE1 = 11.38, T_HIT1 = 11.74, T_FAIL = 12.2, T_PLANB = 12.74, T_ROCK = 13.74, T_STICK = 15.56, T_RAISE = 16.8, T_TRICK = 18.68, T_YAWN = 19.6,
  T_NO = 20.56, T_MOVE = 21.55, T_MOVE1 = 22.95, T_FIRE2 = 23.3, T_HIT2 = 23.45, T_SMUG = 23.9, T_SAD = 25.2, T_IDEA = 26.56, T_BULB = 27.68,
  T_DIG = 28.6, T_MAN = 29.8, T_SAME = 30.9, T_BINO = 32.3, T_BGL = 33.8, T_CRAWL = 35.88, T_HIDE = 37.92, T_LEGS = 38.86, T_WIG = 41.38, T_REVEAL = 41.96,
  T_EN = 43.64, T_EP3 = 44.8, T_FIRE3 = 46.66, T_HIT3 = 46.92, T_HPOV = 47.12, T_FIRE4 = 48.72, T_HIT4 = 49.32, T_WIN = 49.88, T_WIN2 = 50.44;
const stateT = (t) => (DBT ? DBT : t);
const EPOV = [[0, T_POV0], [T_EP1, 11.55], [T_TRICK, T_YAWN], [T_EP3, 46.85]], HPOV = [[T_HPOV, 48.55]];
const inW = (t, W) => W.some(([a, b]) => t >= a && t < b);
const CUT = []; // cutaway shots (front ground hidden)
const MAPW = [T_MOVE, T_MOVE1];

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.02 }, sat: { value: 1.1 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const HEADA = [0.62, 0.42, ZC];                // hero head when prone at the site
const ENF = [20.25, 1.72, -1.5];               // enemy face on the ridge
const CK = [
  // hook: enemy scope POV special-cased (< T_POV0)
  [1.42, [18.3, 2.05, -0.2], ENF, 34, "whip"],
  [2.45, [18.5, 2.0, -0.4], ENF, 32],
  [2.72, [23.2, 2.4, -0.3], [17.0, 0.7, -2.0], 40, 'whip'],
  [3.85, [23.0, 2.35, -0.35], [16.8, 0.65, -2.05], 38],
  [4.25, [0.35, 1.15, 3.6], [0.0, 0.8, ZC], 40, 'whip'],
  [5.7, [0.3, 1.1, 3.1], [0.0, 0.85, ZC], 40],
  [6.6, [0.4, 1.05, 2.9], [0.05, 0.75, ZC], 40],
  [7.5, [0.55, 0.62, 2.55], [0.2, 0.25, ZC], 40],
  [7.85, [1.9, 0.6, 0.5], [1.0, 0.4, -0.25], 34],
  [9.25, [1.85, 0.58, 0.4], [1.0, 0.4, -0.25], 32],
  [9.6, [1.3, 0.55, 0.35], [1.3 + SUN.x * 10, 0.55 + SUN.y * 10, 0.35 + SUN.z * 10], 40, 'whip'],
  [9.85, [1.3, 0.55, 0.33], [1.3 + SUN.x * 10, 0.55 + SUN.y * 10, 0.33 + SUN.z * 10], 40],
  [10.1, [2.1, 0.55, 0.25], [0.9, 0.47, -0.2], 34, 'whip'],
  [10.45, [2.05, 0.55, 0.2], [0.9, 0.47, -0.2], 33],
  // enemy POV (T_EP1..11.55)
  [11.6, [0.9, 0.95, 2.4], [0.4, 0.3, ZC], 40],
  [12.2, [0.75, 1.05, 2.25], [0.2, 0.25, ZC], 40],
  [13.6, [0.6, 1.9, 1.9], [0.1, 0.2, ZC], 42],
  [14.0, [-7.6, 1.3, 4.6], [-6.8, 1.0, -1.5], 44, 'whip'],
  [14.7, [-7.4, 1.35, 4.5], [-6.7, 1.0, -1.5], 44],
  [15.4, [-6.6, 1.8, 6.6], [-6.2, 1.15, -1.5], 46],
  [15.6, [-7.4, 1.25, 2.9], [-7.3, 0.85, -1.4], 40],
  [16.7, [-7.3, 1.3, 2.7], [-7.2, 0.9, -1.4], 40],
  [17.2, [-6.9, 1.85, 5.2], [-6.7, 1.5, -1.5], 44],
  [18.6, [-6.85, 1.9, 5.0], [-6.65, 1.55, -1.5], 44],
  // enemy POV (T_TRICK..T_YAWN)
  [T_YAWN + 0.02, [18.3, 2.05, -0.2], ENF, 34],
  [20.4, [18.45, 2.0, -0.35], ENF, 32],
  [21.5, [18.3, 2.45, 1.8], [20.9, 1.95, -1.5], 42],
  // map (T_MOVE..T_MOVE1) special-cased
  [23.35, [-17.6, 1.45, -0.35], [-7.5, 0.8, -1.4], 30],
  [23.42, [-8.6, 1.3, 2.6], [-7.6, 0.85, -1.4], 40, 'whip'],
  [23.85, [-8.5, 1.35, 2.5], [-7.4, 0.85, -1.4], 40],
  [24.1, [-14.4, 1.75, 0.9], [-15.3, 1.25, -1.4], 36, 'whip'],
  [25.15, [-14.6, 1.7, 0.7], [-15.3, 1.3, -1.4], 34],
  [25.4, [-8.9, 1.05, 1.6], [-7.2, 0.6, -1.3], 40, 'whip'],
  [26.4, [-8.75, 1.0, 1.35], [-7.2, 0.6, -1.3], 38],
  [27.6, [-8.45, 1.15, 1.0], [-7.2, 0.8, -1.3], 36],
  [28.5, [-8.35, 1.25, 0.85], [-7.2, 0.95, -1.3], 36],
  [28.85, [3.0, 1.6, 3.7], [-0.5, 0.45, ZC], 44, 'whip'],
  [29.75, [2.8, 1.6, 3.4], [-0.45, 0.45, ZC], 44],
  [30.8, [-0.1, 1.9, 5.6], [-0.2, 0.6, -0.2], 44],
  [32.2, [-0.1, 1.85, 5.3], [-0.2, 0.6, -0.2], 44],
  [32.6, [1.1, 1.8, 5.0], [-0.5, 0.75, -0.2], 44],
  [32.98, [1.1, 1.8, 4.9], [-0.45, 0.75, -0.2], 44],
  [33.05, [1.9, 1.35, 1.2], [0.7, 1.1, ZC], 36, 'whip'],
  [33.7, [1.95, 1.3, 1.1], [0.7, 1.1, ZC], 36],
  [34.0, [3.4, 1.15, 0.6], [0.8, 1.05, ZC], 30, 'whip'],
  [35.75, [3.3, 1.13, 0.55], [0.8, 1.05, ZC], 28],
  [36.1, [-0.8, 1.5, 4.8], [-0.8, 0.75, ZC], 44, 'whip'],
  [37.6, [-0.7, 1.45, 4.5], [-0.7, 0.75, ZC], 44],
  [37.9, [3.2, 0.75, -0.15], [0.8, 0.6, ZC], 36, 'whip'],
  [38.25, [3.1, 0.75, -0.18], [0.8, 0.6, ZC], 36],
  [38.55, [-1.6, 1.75, 1.7], [0.0, 0.9, ZC], 40, 'whip'],
  [41.9, [-1.4, 1.7, 1.5], [0.0, 0.9, ZC], 40],
  [42.2, [0.5, 1.75, 3.9], [0.2, 0.75, ZC], 42, 'whip'],
  [43.55, [0.5, 1.7, 3.6], [0.2, 0.75, ZC], 42],
  [43.95, [18.75, 1.95, -0.6], ENF, 30, 'whip'],
  [44.75, [19.0, 1.9, -0.75], ENF, 28],
  // enemy POV (T_EP3..46.85)
  [46.88, [1.8, 1.9, 3.4], [0.45, 0.9, ZC], 40],
  [47.1, [1.75, 1.9, 3.3], [0.45, 0.9, ZC], 40],
  // hero POV (T_HPOV..48.55)
  [48.58, [3.0, 0.7, 0.6], [1.2, 0.55, -0.3], 34],
  [48.85, [2.95, 0.7, 0.55], [1.2, 0.55, -0.3], 34],
  // bullet cam special-cased (48.85..49.3)
  [49.32, [18.3, 2.4, 1.3], [21.0, 1.6, -1.5], 40],
  [49.85, [18.1, 2.45, 1.5], [21.1, 1.6, -1.5], 42],
  [50.15, [4.3, 1.5, 3.4], [1.05, 0.95, -0.3], 42, 'whip'],
  [51.6, [4.1, 1.5, 3.2], [1.05, 1.05, -0.3], 42],
  [54.0, [4.6, 2.4, 5.6], [1.0, 0.6, ZC], 46],
];
const lerp3 = (a, b, k) => a.map((v, j) => lerp(v, b[j], k));
const whipE = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
// scope POV cameras
function eScopeCam(t) {
  let tgt, fov = 3.2;
  if (t < T_POV0) { const u = smooth(seg(t, 0, 0.75)); tgt = [lerp(-0.6, 0.62, u), lerp(0.25, 0.42, u) + Math.sin(t * 3) * 0.02 * (1 - u), lerp(ZC + 0.6, ZC, u)]; fov = lerp(5, 3.0, smooth(seg(t, 0.1, 0.8))); }
  else if (t < 11.6) { tgt = [0.9, 0.47, -0.2]; fov = lerp(4.5, 3.2, smooth(seg(t, T_EP1, 10.9))); tgt[0] += Math.sin(t * 2.3) * 0.04; tgt[1] += Math.sin(t * 1.7) * 0.03; }
  else if (t < T_YAWN + 0.1) { tgt = [-6.5, 2.35, -1.5]; fov = 4.2; tgt[1] += Math.sin(t * 2.1) * 0.03; }
  else { tgt = [0.35, 0.95, ZC]; fov = lerp(7.5, 5.2, smooth(seg(t, T_EP3, 45.6))); tgt[2] += Math.sin(t * 2.3) * 0.03 - 0.2 * (1 - smooth(seg(t, T_EP3, 45.3))); }
  const kick = t > T_FIRE1 && t < 11.6 ? wobble(t, T_FIRE1, 4, 9) : t > T_FIRE3 && t < 46.85 ? wobble(t, T_FIRE3, 4, 9) : 0; tgt[1] += kick * 0.5;
  return [t, [EYE_E.x, EYE_E.y, EYE_E.z - (t > T_EP3 - 0.01 ? 4.0 : 0)], tgt, fov];
}
function hScopeCam(t) { const e = [ENF[0] - 0.4, 1.45, -1.5]; const u = smooth(seg(t, T_HPOV, 47.9)); return [t, [1.27, 0.7, -0.2], [e[0] + (1 - u) * 0.9, e[1] + (1 - u) * 0.3 + Math.sin(t * 2) * 0.02, e[2]], lerp(9, 6.5, u)]; }
function mapCam(t) { const u = smooth(seg(t, T_MOVE, T_MOVE1)); return [t, [lerp(2.5, 1.5, u), 42, -6.5], [lerp(2.5, 1.5, u), 0, -6.51], 50]; }
// bullet path of the hero's return fire
const B4A = V3(1.69, 0.71, -0.2), B4B = V3(19.5, 1.62, -1.5);
function bulletCam(t) { const u = seg(t, 48.85, T_HIT4); const k = lerp(0.03, 0.97, u); const p = B4A.clone().lerp(B4B, k); return [t, [p.x - 1.1, p.y + 0.35, p.z + 0.75 - u * 0.25], [p.x + 0.6, p.y, p.z], 40]; }
const SPECIAL = [[0, T_POV0, eScopeCam], [T_EP1, 11.55, eScopeCam], [T_TRICK, T_YAWN, eScopeCam], [T_EP3, 46.85, eScopeCam], [T_HPOV, 48.55, hScopeCam], [MAPW[0], MAPW[1], mapCam], [48.85, T_HIT4, bulletCam]];
function camAt(t) {
  for (const [s, e, f] of SPECIAL) if (t >= s && t < e) return f(t);
  let i = CK.findIndex((k) => k[0] >= t); if (i < 0) return CK[CK.length - 1];
  let A = i === 0 ? [T_POV0, ...eScopeCam(T_POV0 - 0.001).slice(1)] : CK[i - 1]; const B = CK[i];
  for (const [s, e, f] of SPECIAL) if (e > A[0] && e <= t) A = [e, ...f(e - 0.001).slice(1)];
  if (SPECIAL.some(([s]) => s > t && s <= B[0])) return [t, A[1], A[2], A[3]];
  const u = clamp((t - A[0]) / (B[0] - A[0])); const k = B[4] === 'whip' ? whipE(u) : smoother(u);
  return [t, lerp3(A[1], B[1], k), lerp3(A[2], B[2], k), lerp(A[3], B[3], k)];
}
const BEATS = [0.05, T_LUCH, ...T_SH, T_GH, T_GLINT, T_HIT1, T_FAIL, T_PLANB, T_RAISE, T_TRICK, T_HIT2, T_BULB, T_MAN, T_BGL, T_LEGS, T_REVEAL, T_FIRE3, T_FIRE4, T_HIT4, T_WIN];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe3f0, 40, 160);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- materials ----------
  const tSoil = TX.soil(7, '#8a6038');
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const grassT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#6f9a3e'; g.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 80; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, r() > 0.5 ? 'rgba(140,175,80,0.45)' : 'rgba(80,115,45,0.45)'); gr.addColorStop(1, 'rgba(111,154,62,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 5000; i++) { g.fillStyle = ['#82ad4a', '#5a8434', '#93b85a', '#6a9038'][i % 4]; g.fillRect(r() * w, r() * h, 2, 4 + r() * 5); } });
  const grassM = new THREE.MeshStandardMaterial({ map: grassT, vertexColors: true, roughness: 0.95 });
  const depthCol = (x, y, z, top) => top ? new THREE.Color(0xffffff) : new THREE.Color().lerpColors(new THREE.Color(0xb08a60), new THREE.Color(0x5a3a22), clamp(-y / 3.2) ** 0.8).multiplyScalar(lerp(1, 0.7, clamp(-z / 0.9)));
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.4, colorFn = depthCol) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = colorFn(x, y, z, ay > 0.5 && n.getY(i) > 0 && y > -0.01); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g;
  }
  // split a box geometry into its top face (grass) and the rest (soil); keep: flags per face [+x,-x,+y,-y,+z,-z]
  const splitBox = (g, keep, tops, sides) => { for (const [gi, gr] of g.groups.entries()) { if (!keep[gi]) continue; const idx = []; for (let k = gr.start; k < gr.start + gr.count; k++) idx.push(g.index.getX(k)); const c = g.clone(); c.setIndex(idx); c.clearGroups(); (gi === 2 ? tops : sides).push(c.toNonIndexed()); } };

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x4a8ee0) }, hor: { value: new THREE.Color(0xd8ecf8) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.55,0.85,cl)*smoothstep(0.0,0.3,vP.y)*0.65); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xeaf4ff, 0x7a8a5a, 1.0); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3; }
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.6); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 80 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xcfe0ff, 0.45); fill.position.set(-8, 4, 14); scene.add(fill);
  const sunSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('255,255,240', '255,230,160'), transparent: true, depthWrite: false, fog: false, toneMapped: false })); sunSpr.position.copy(SUN).multiplyScalar(400); sunSpr.scale.setScalar(130); scene.add(sunSpr);
  const flashL = new THREE.PointLight(0xffb050, 0, 8, 1.5); scene.add(flashL);

  // ---------- ground: section block (z in [ZN, 0]) + back / front fields ----------
  const G = new THREE.Group(); scene.add(G);
  const holes = Object.values(HOLES);
  { const X0 = -60, X1 = 60, Y0 = -4, Y1 = 0;
    const xs = [...new Set([X0, X1, ...holes.flatMap((h) => h.x)])].sort((a, b) => a - b), ys = [...new Set([Y0, Y1, ...holes.flatMap((h) => h.y)])].sort((a, b) => a - b);
    const ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 1e-4;
    const tops = [], sides = [];
    for (let j = 0; j < ys.length - 1; j++) { let run = null; const my = (ys[j] + ys[j + 1]) / 2;
      const flush = () => { if (!run) return; const y0 = ys[j], y1 = ys[j + 1]; const g = boxGeo(run.x0, run.x1, y0, y1, ZN, -run.zd);
        const keep = [true, true, y1 === 0 || holes.some((h) => Math.abs(h.y[0] - y1) < 1e-6 && ov(h.x[0], h.x[1], run.x0, run.x1)), holes.some((h) => Math.abs(h.y[1] - y0) < 1e-6 && ov(h.x[0], h.x[1], run.x0, run.x1)), true, false];
        splitBox(g, keep, y1 === 0 ? tops : sides, sides); run = null; };
      for (let i = 0; i < xs.length - 1; i++) { const mx = (xs[i] + xs[i + 1]) / 2; let zd = 0; for (const h of holes) if (mx > h.x[0] && mx < h.x[1] && my > h.y[0] && my < h.y[1]) zd = Math.max(zd, h.zd);
        if (run && run.zd === zd) run.x1 = xs[i + 1]; else { flush(); run = { x0: xs[i], x1: xs[i + 1], zd }; } }
      flush(); }
    // top faces of boxes that are not on the surface (y1 < 0) are soil, those on the surface are grass: splitBox put them in `tops` only when y1 === 0
    const plane = (x0, x1, z0, z1) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, 1); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.4, p.getZ(i) / 2.4);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); return g.toNonIndexed(); };
    tops.push(plane(-300, 300, -300, ZN));
    const top = new THREE.Mesh(mergeGeometries(tops), grassM); top.receiveShadow = true; G.add(top);
    const sd = new THREE.Mesh(mergeGeometries(sides), soilM); sd.receiveShadow = true; G.add(sd);
  }
  const FRONT = new THREE.Group(); scene.add(FRONT);
  { const g = new THREE.PlaneGeometry(600, 300, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0, 150); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.4, p.getZ(i) / 2.4); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
    const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; FRONT.add(m); }
  // stones / roots in the section face
  { const r = rng(21); const stoneM = sm(0x8a8478, { flatShading: true, roughness: 0.9 }); const rootM = sm(0x6a4428, { roughness: 1 });
    const inHole = (x, y, pad = 0.1) => holes.some((h) => x > h.x[0] - pad && x < h.x[1] + pad && y > h.y[0] - pad && y < h.y[1] + pad);
    for (let i = 0; i < 220; i++) { const x = -12 + r() * 24, y = -0.12 - Math.pow(r(), 1.3) * 3.6; if (inHole(x, y)) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.025 + r() * 0.07, 0), stoneM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); }
    for (let i = 0; i < 50; i++) { let x = -12 + r() * 24, y = -0.06; if (inHole(x, -0.2, 0.3)) continue; const pts = [V3(x, y, 0.004)]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.25; y -= 0.05 + r() * 0.1; pts.push(V3(x, y, 0.004)); } const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.012, 5), rootM); tb.scale.z = 0.3; G.add(tb); }
    const bone = new THREE.Group(); const bm = sm(0xf0ead8); cyl(bone, 0.035, 0.035, 0.42, bm, 0, 0, 0, 10).rotation.z = Math.PI / 2; for (const s of [-1, 1]) for (const d of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), bm); b.position.set(s * 0.23, d * 0.035, 0); bone.add(b); } bone.position.set(-3.2, -1.5, 0.0); bone.rotation.z = 0.4; G.add(bone);
    // an old helmet buried in the section (easter egg of past battles)
    const oh = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), sm(0x5a5a3a)); oh.position.set(2.6, -1.2, 0); oh.rotation.z = 2.6; G.add(oh); }
  // hill (enemy ridge), rocks, trees, bushes, distant hills
  const rockM = new THREE.MeshStandardMaterial({ map: rockTex(3), roughness: 0.9 });
  { const hg = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2); hg.scale(HILL.rx, HILL.ry, HILL.rz); const uv = hg.attributes.uv, p = hg.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.4, p.getZ(i) / 2.4); hg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
    const hill = new THREE.Mesh(hg, grassM); hill.position.set(HILL.x, 0, HILL.z); hill.receiveShadow = true; G.add(hill);
    const r = rng(5); for (let i = 0; i < 9; i++) { const a = r() * Math.PI * 2, d = 0.55 + r() * 0.4; const x = HILL.x + Math.cos(a) * HILL.rx * d, z = HILL.z + Math.sin(a) * HILL.rz * d; if (Math.abs(z - HILL.z) < 1.0 && x < HILL.x) continue; const s = 0.25 + r() * 0.45; const m = new THREE.Mesh(rockGeo(s, 30 + i, 2), rockM); m.position.set(x, hillY(x, z) - s * 0.2, z); m.rotation.y = r() * 6; m.castShadow = true; G.add(m); }
    const bd = new THREE.Mesh(rockGeo(1.25, 7, 4, 0.8), rockM); bd.position.copy(ROCK); bd.scale.set(1.15, 1.0, 1.0); bd.castShadow = true; bd.receiveShadow = true; G.add(bd);
    for (const [x, z, s] of [[-4.3, -0.7, 0.35], [-6.8, -2.8, 0.45], [-4.6, -2.9, 0.3]]) { const m = new THREE.Mesh(rockGeo(s, x * 7, 2), rockM); m.position.set(x, s * 0.35, z); m.castShadow = true; G.add(m); }
    const trees = [[-22, -18, 6.5], [-14, -24, 7.5], [-4, -28, 7], [8, -26, 8], [16, -22, 6.5], [27, -16, 7], [33, -8, 6], [-30, -10, 7], [-26, -30, 8], [4, -40, 9], [20, -38, 8], [-12, -40, 9], [38, -24, 8]];
    trees.forEach(([x, z, h], i) => { const tr = makeTree(h, i + 3, [0x4f8a3a, 0x5a9a3e, 0x3f7a32][i % 3]); tr.position.set(x, 0, z); G.add(tr); });
    const bush = (x, z, s, seed) => { const b = new THREE.Group(); const rr = rng(seed); for (let k = 0; k < 5; k++) { const s2 = s * (0.35 + rr() * 0.3); const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(s2, 1), sm(new THREE.Color(0x4f7d32).offsetHSL(0, 0, (rr() - 0.5) * 0.1), { flatShading: true })); bl.position.set((rr() - 0.5) * s, s2 * 0.8, (rr() - 0.5) * s * 0.7); bl.castShadow = true; b.add(bl); } b.position.set(x, 0, z); G.add(b); };
    for (const [x, z, s, sd] of [[-16.6, -2.9, 1.1, 1], [-17.8, -1.2, 0.9, 2], [-11, -4.5, 1.0, 3], [5.5, -4.2, 1.1, 4], [9, -3.4, 0.9, 5], [12.5, -6, 1.2, 6], [-2.6, -4.6, 0.8, 7], [25.5, -4, 1.2, 8], [26, 1.5, 1.0, 9], [-9.5, 2.5, 0.9, 10], [7.0, 3.0, 1.0, 11], [-20, 3, 1.1, 12]]) bush(x, z, s, sd + 40);
    const hM = new THREE.MeshStandardMaterial({ color: 0x8ab06a, roughness: 1 });
    for (let i = 0; i < 9; i++) { const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), hM); hl.position.set(-120 + i * 32 + r() * 10, -6, -90 - r() * 30); hl.scale.set(30 + r() * 16, 14 + r() * 8, 14); G.add(hl); }
    for (let i = 0; i < 9; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 5 - 12 + r() * 3, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } c.position.set(-120 + i * 34 + r() * 10, 55 + r() * 25, -200 - r() * 80); G.add(c); } }
  G.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.receiveShadow = true; });
  // merge static meshes by material (SwiftShader is draw-call bound)
  const mergeStatic = (root) => { root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(); const byMat = new Map(); const kill = [];
    root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.material.vertexColors || !o.visible) return; let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.morphAttributes = {};
      const e = byMat.get(o.material) || { geos: [], cast: false }; e.geos.push(g); e.cast = e.cast || o.castShadow; byMat.set(o.material, e); kill.push(o); });
    for (const o of kill) o.parent.remove(o);
    for (const [mat, e] of byMat) { const m = new THREE.Mesh(mergeGeometries(e.geos), mat); m.castShadow = e.cast; m.receiveShadow = true; root.add(m); } };
  mergeStatic(G);
  // grass blades (instanced): back field (z < 0) and front field (z > 0, hidden in cutaway shots)
  const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.014, 0, 0, 0.014, 0, 0, 0.005, 0.5, 0.0, -0.005, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
  const bladeM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
  const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44, 0xa2b860];
  const mkGrass = (N, seed, gen) => { const gm = new THREE.InstancedMesh(bladeG, bladeM, N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(seed); let n = 0;
    const put = (x, y, z, hMul = 1) => { if (n >= N) return; const h = (0.06 + r() * 0.13) * hMul; q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.6, r() * Math.PI * 2, (r() - 0.5) * 0.6)); m4.compose(V3(x, y, z), q, V3(1, h, 1)); gm.setMatrixAt(n, m4); gm.setColorAt(n, col.setHex(greens[Math.floor(r() * greens.length)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; };
    gen(put, r); gm.count = n; gm.receiveShadow = true; gm.instanceMatrix.needsUpdate = true; return gm; };
  const inTop = (x, z, pad = 0.03) => inMound(x, z, pad);
  const nearHill = (x, z) => ((x - HILL.x) / HILL.rx) ** 2 + ((z - HILL.z) / HILL.rz) ** 2 < 1;
  const grassB = mkGrass(42000, 77, (put, r) => {
    for (let i = 0; i < 14000; i++) { const x = -5 + r() * 10, z = -r() * 3.2; if (!inTop(x, z)) put(x, 0, z, 1.25); }
    for (let i = 0; i < 7000; i++) { const x = -11 + r() * 9, z = -r() * 4; put(x, 0, z, 1.1); }
    for (let i = 0; i < 12000; i++) { const x = -30 + r() * 60, z = -0.5 - r() * 14; if (!nearHill(x, z)) put(x, 0, z, 1.3); }
    for (let i = 0; i < 6000; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()); const x = HILL.x + Math.cos(a) * HILL.rx * d, z = HILL.z + Math.sin(a) * HILL.rz * d; put(x, hillY(x, z) - 0.02, z, 1.1); }
  }); G.add(grassB);
  const grassPit = mkGrass(2400, 78, (put, r) => { for (let i = 0; i < 4000; i++) { const x = -0.7 + r() * 2.0, z = ZC - 1.0 + r() * 2.0; if (inMound(x, z, 0.03)) put(x, 0, z, 1.25); } }); scene.add(grassPit);
  const grassF = mkGrass(16000, 79, (put, r) => { for (let i = 0; i < 9000; i++) { const x = -8 + r() * 16, z = 0.02 + r() * 4; put(x, 0, z, 1.2); } for (let i = 0; i < 7000; i++) { const x = -30 + r() * 60, z = 0.02 + r() * 10; if (!nearHill(x, z)) put(x, 0, z, 1.25); } }); FRONT.add(grassF);
  { const r = rng(9); const fcols = [0xffffff, 0xffe066, 0xc77dff, 0xff6b6b, 0x74c0fc]; const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.03, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 600); const m4 = new THREE.Matrix4(), col = new THREE.Color(); let nf = 0;
    for (let i = 0; i < 600; i++) { const x = -20 + r() * 40, z = -0.3 - r() * 10; if (inTop(x, z, 0.2) || nearHill(x, z) || Math.abs(x) < 2.3 && z > -1.2) continue; m4.makeTranslation(x, 0.2 + r() * 0.15, z); fl.setMatrixAt(nf, m4); fl.setColorAt(nf, col.setHex(fcols[i % 5])); nf++; } fl.count = nf; G.add(fl); }
  // digging fills (shrink as the pit / burrow / notch are dug)
  const fills = []; const mkFill = (h, dir, t0, t1) => { const geo = boxGeo(h.x[0], h.x[1], h.y[0], h.y[1], -h.zd, 0); const ax = dir === 'x+' ? h.x[1] : dir === 'x-' ? h.x[0] : 0, ay = dir === 'y-' ? h.y[0] : dir === 'y+' ? h.y[1] : 0;
    geo.translate(-ax, -ay, 0); const tops = [], sides = []; splitBox(geo, [true, true, true, true, true, false], h.y[1] === 0 ? tops : sides, sides); const grp = new THREE.Group(); grp.position.set(ax, ay, 0);
    if (tops.length) { const m = new THREE.Mesh(mergeGeometries(tops), grassM); m.receiveShadow = true; grp.add(m); } const m2 = new THREE.Mesh(mergeGeometries(sides), soilM); m2.receiveShadow = true; m2.castShadow = true; grp.add(m2); scene.add(grp); fills.push({ dir, t0, t1, m: grp }); };
  // burrow lining: the dark back wall of the dug holes
  // ---------- decoy mound ----------
  const mound = new THREE.Group(); mound.position.set(MND.x, 0, MND.z); scene.add(mound);
  { const sg = new THREE.SphereGeometry(1, 150, 80, 0, Math.PI * 2, 0, Math.PI * 0.62); const P = sg.attributes.position; const n = new THREE.Vector3();
    const nz = (x, y, z) => 0.5 * Math.sin(x * 5.1 + z * 3.3) + 0.3 * Math.sin(y * 7.7 + x * 2.1 + 1) + 0.25 * Math.sin(z * 9.3 + y * 4.4 + 2) + 0.15 * Math.sin(x * 17 + z * 13);
    const pts = []; for (let i = 0; i < P.count; i++) { n.fromBufferAttribute(P, i).normalize(); const hl = Math.hypot(n.x, n.z) || 1e-6; const hr = Math.pow(hl, MND.e), sy = Math.sign(n.y) * Math.pow(Math.abs(n.y), MND.e);
      const dx = n.x / hl * hr, dz = n.z / hl * hr; const x = dx * (dx > 0 ? MND.rxF : MND.rxB), y = MND.y0 + sy * MND.ry, z = dz * MND.rz; const d = nz(x, y, z) * 0.028; P.setXYZ(i, x + n.x * d, y + n.y * d, z + n.z * d); }
    let g = sg.toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position;
    const holeCut = (c, ax, r, q) => { const vx = q.x - c[0], vy = q.y - c[1], vz = q.z - c[2]; const al = vx * ax[0] + vy * ax[1] + vz * ax[2]; if (al < -0.3) return false; return Math.hypot(vx - al * ax[0], vy - al * ax[1], vz - al * ax[2]) < r; };
    const grassTri = [], soilTri = []; const q = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nn = new THREE.Vector3();
    const hfL = [HF_C[0] - MND.x, HF_C[1], HF_C[2] - MND.z], htL = [HT_C[0] - MND.x, HT_C[1], HT_C[2] - MND.z], htA = new THREE.Vector3(...HT_A).normalize().toArray();
    for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); q.copy(a).add(b).add(c).divideScalar(3);
      if (q.y < -0.12) continue; if (holeCut(hfL, [1, 0, 0], HF_R, q) || holeCut(htL, htA, HT_R, q)) continue;
      nn.subVectors(b, a).cross(c.clone().sub(a)).normalize(); const top = nn.y + nz(q.x * 2, 0, q.z * 2) * 0.12 > 0.72; (top ? grassTri : soilTri).push(i); }
    const build = (list, isTop) => { const pos = [], nor = [], uv = [], col = []; const cc = new THREE.Color();
      for (const i of list) for (let k = 0; k < 3; k++) { q.fromBufferAttribute(p, i + k); nn.fromBufferAttribute(g.attributes.normal, i + k); pos.push(q.x, q.y, q.z); nor.push(nn.x, nn.y, nn.z);
        if (isTop) { uv.push((q.x + MND.x) / 2.4, (q.z + MND.z) / 2.4); col.push(1, 1, 1); }
        else { uv.push((q.x * 0.8 + q.z * 0.6) / 1.4, (q.y - q.z * 0.3) / 1.4); const dh = Math.min(Math.hypot(q.x - hfL[0], q.y - hfL[1], q.z - hfL[2]) - HF_R, Math.hypot(q.x - htL[0], q.y - htL[1], q.z - htL[2]) - HT_R);
          cc.setHex(0xdcc6a6).lerp(new THREE.Color(0xa88a68), clamp(1 - q.y / 0.8) * 0.5).multiplyScalar(lerp(0.78, 1, clamp(dh / 0.12))); col.push(cc.r, cc.g, cc.b); } }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return gg; };
    const tS2 = TX.soil(8, '#b49a7c'); const mSoilM = new THREE.MeshStandardMaterial({ map: tS2.map, bumpMap: tS2.bump, bumpScale: 2.5, vertexColors: true, roughness: 0.95 });
    const mTop = new THREE.Mesh(build(grassTri, true), grassM), mSide = new THREE.Mesh(build(soilTri, false), mSoilM);
    for (const m of [mTop, mSide]) { m.castShadow = true; m.receiveShadow = true; mound.add(m); }
    // burrow tubes (inner walls), dark ends and soft lips
    const tubeM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, color: 0x8a6440, roughness: 1, side: THREE.BackSide });
    const endM = new THREE.MeshStandardMaterial({ color: 0x1e140c, roughness: 1 }); const lipM = new THREE.MeshStandardMaterial({ map: tS2.map, bumpMap: tS2.bump, bumpScale: 2, color: 0xd8c4a4, roughness: 0.95 });
    const hole = (cL, ax, r, depth) => { const A = new THREE.Vector3(...ax).normalize(); const C = new THREE.Vector3(...cL); const qa = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), A);
      const tg = new THREE.CylinderGeometry(r + 0.02, r * 0.85, depth, 32, 4, true); const cl = []; const tp = tg.attributes.position; for (let i = 0; i < tp.count; i++) { const k = clamp(0.5 - tp.getY(i) / depth); cl.push(...new THREE.Color(0xffffff).multiplyScalar(lerp(1, 0.25, k)).toArray()); } tg.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); tubeM.vertexColors = true;
      const tb = new THREE.Mesh(tg, tubeM); tb.quaternion.copy(qa); tb.position.copy(C).addScaledVector(A, 0.12 - depth / 2); tb.receiveShadow = true; mound.add(tb);
      const en = new THREE.Mesh(new THREE.CircleGeometry(r * 0.9, 24), endM); en.quaternion.setFromUnitVectors(V3(0, 0, 1), A); en.position.copy(C).addScaledVector(A, 0.12 - depth); mound.add(en);
      const lg = new THREE.TorusGeometry(r + 0.015, 0.045, 10, 48); const lp = lg.attributes.position; for (let i = 0; i < lp.count; i++) { const x = lp.getX(i), y = lp.getY(i), z = lp.getZ(i); const w = 1 + 0.12 * Math.sin(Math.atan2(y, x) * 5 + 1) * (Math.abs(z) < 0.06 ? 1 : 1); lp.setXYZ(i, x, y, z * w); }
      // conform the lip to the mound surface: front lip follows moundFrontX, top lip follows moundY
      for (let i = 0; i < lp.count; i++) { const x = lp.getX(i), y = lp.getY(i), z = lp.getZ(i) * 0.6;
        if (ax[0] === 1) lp.setXYZ(i, moundFrontX(C.y + y, C.z + MND.z + x) - MND.x - 0.015 + z, C.y + y, C.z + x);
        else lp.setXYZ(i, C.x + x, moundY(C.x + MND.x + x, C.z + MND.z + y) - 0.015 + z, C.z + y); }
      lg.computeVertexNormals(); const lip = new THREE.Mesh(lg, lipM); lip.castShadow = true; lip.receiveShadow = true; mound.add(lip); };
    hole(hfL, [1, 0, 0], HF_R, 0.7); hole(htL, HT_A, HT_R, 0.45); }
  // grass on the mound top (none under the dummy) and a tuft in the burrow mouth
  const grassMound = mkGrass(4200, 81, (put, r) => { for (let i = 0; i < 9000; i++) { const x = MND.x - MND.rxB + r() * (MND.rxB + MND.rxF), z = MND.z + (r() - 0.5) * 2 * MND.rz; const y = moundY(x, z); if (y < 0.35) continue;
      const e = 0.02, sl = Math.hypot(moundY(x + e, z) - moundY(x - e, z), moundY(x, z + e) - moundY(x, z - e)) / (2 * e); if (sl > 1.2) continue;
      if (Math.hypot(x - HT_C[0], z - HT_C[2]) < HT_R + 0.1 || (x > D_HIPS[0] - 0.25 && x < D_HEAD.x + 0.2 && Math.abs(z - ZC) < 0.3) || (x > HF_C[0] - 0.25 && Math.abs(z - HF_Z) < HF_R + 0.08 && y < HF_Y + HF_R + 0.12)) continue; put(x - MND.x, y - 0.03, z - MND.z, 0.95); }
    for (let i = 0; i < 260; i++) { const z = HF_Z + (r() - 0.5) * 1.5 * HF_R, x = HF_C[0] - 0.05 + r() * 0.18; put(x - MND.x, HF_Y - HF_R + 0.03 - Math.max(0, x - HF_C[0]) * 0.5, z - MND.z, 2.0); }
    for (let i = 0; i < 500; i++) { const a = r() * Math.PI * 2, d = 1.0 + r() * 0.12; const x = MND.x + Math.cos(a) * (Math.cos(a) > 0 ? MND.rxF : MND.rxB) * d, z = MND.z + Math.sin(a) * MND.rz * d; if (Math.abs(z - HF_Z) < 0.4 && x > MND.x) continue; put(x - MND.x, 0, z - MND.z, 1.6); } });
  mound.add(grassMound);
  const crate = makeCrate(0.6, 0.42, 0.42, 'ПОДПИШИСЬ'); crate.position.set(-3.0, 0, -1.25); crate.rotation.y = 0.25; scene.add(crate);
  const crate2 = makeCrate(0.5, 0.36, 0.36, 'ПАТРОНЫ'); crate2.position.set(-3.05, 0.42, -1.3); crate2.rotation.y = -0.15; scene.add(crate2);
  // bottles on a log
  const log = makeLog(1.4, 0.14); log.position.set(BOT.x, 0.14, BOT.z); log.rotation.y = 0.5; scene.add(log);
  const bottles = [0, 1, 2].map((i) => { const b = makeBottle([0x3a8a3a, 0x8a5a2a, 0x3a7ab8][i]); const off = (i - 1) * 0.42; b.position.set(BOT.x + Math.cos(0.5) * off, 0.27, BOT.z - Math.sin(0.5) * off); scene.add(b); return b; });

  // ---------- characters ----------
  const hero = new Char3D({ smooth: true, coat: '#7a8a3e', pants: '#56652e', shoes: '#3a2a1a', sole: '#1d140c', coatLen: 0, hair: '#6a3a1a', skin: '#f2c49b', cuff: '#56652e' }); scene.add(hero.group); hero.group.scale.setScalar(HS);
  const enemy = new Char3D({ smooth: true, coat: '#3a3f4a', pants: '#2e323a', shoes: '#141414', sole: '#0a0a0a', hat: 'helmet', hatColor: '#2a2e36', coatLen: 0.18, mustache: '#2a1a10', skin: '#e8b48a', hair: '#2a1a10', cuff: '#2e323a', buttons: '#1a1a1a' }); scene.add(enemy.group); enemy.group.scale.setScalar(ES);
  const dummy = new Char3D({ smooth: true, coat: '#7a8a3e', pants: '#56652e', shoes: '#3a2a1a', sole: '#1d140c', coatLen: 0, hair: '#c8a060', skin: '#d8bc84', cuff: '#56652e' }); scene.add(dummy.group); dummy.group.scale.setScalar(HS);
  dummy.legs.forEach((l) => (l.visible = false)); dummy.hair.visible = false;
  { const ep = makeEyePatch(); ep.position.set(0.13, 0.32, 0.27); ep.rotation.y = 0.35; enemy.head.add(ep); const ab = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 16), sm(0xd8302a)); ab.position.set(0, -0.18, 0); enemy.arms[1].add(ab); }
  const ghM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const ghHero = addGhillie(hero, 3, ghM), ghDummy = addGhillie(dummy, 5, ghM);
  // burlap seams on the dummy head
  { const st = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.008, 6, 40), sm(0x6a4a2a)); st.rotation.y = Math.PI / 2; st.position.y = 0.3; dummy.head.add(st); }
  const people = [hero, enemy, dummy];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial) return; const m = o.material; done.add(m); if (!m.map && !m.vertexColors) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = m.vertexColors ? 3 : 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  // props on the characters
  const hRifle = makeRifle(0x4a5a32); hero.spine.add(hRifle); const eRifle = makeRifle(0x2a2e36, 0x111111); enemy.spine.add(eRifle);
  const bino = makeBinoculars(); scene.add(bino);
  const stick = makeHelmetStick(); scene.add(stick);
  const spade = makeSpade(); hero.hands[1].add(spade); spade.rotation.set(0.35, 0, 0); spade.position.set(0, -0.045, -0.02);
  const bulb = makeBulb(); scene.add(bulb);
  const plaster1 = makePlaster(); plaster1.position.set(0.12, 0.6, 0.18); plaster1.rotation.set(-0.6, 0.3, 0); hero.head.add(plaster1);
  const plaster2 = makePlaster(); plaster2.position.set(0.05, 0.25, -0.18); plaster2.rotation.y = Math.PI; plaster2.scale.setScalar(1.4); hero.spine.add(plaster2);
  const bullet = makeBullet(); scene.add(bullet);
  const flashes = [0, 1].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.visible = false; scene.add(s); return s; });
  const glintT = glintTex(); const glints = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintT, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.visible = false; s.renderOrder = 30; scene.add(s); return s; });
  const bulbGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('255,250,200', '255,210,80'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); scene.add(bulbGlow);

  // ---------- particles ----------
  const puffT = puffTex();
  const puffs = []; for (let i = 0; i < 90; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, transparent: true, opacity: 0.8, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const chunks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 0), sm(0x6a4a2a, { roughness: 0.95, flatShading: true }), 60); chunks.frustumCulled = false; chunks.castShadow = true; scene.add(chunks);
  const shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.025), new THREE.MeshPhysicalMaterial({ color: 0xbfe8ff, roughness: 0.05, clearcoat: 1, emissive: 0x3a6a8a, emissiveIntensity: 0.4 }), 90); shards.frustumCulled = false; scene.add(shards);
  const straw = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.09, 0.012), sm(0xe8c860, { roughness: 0.8 }), 80); straw.frustumCulled = false; scene.add(straw);
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.03), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 160); confetti.frustumCulled = false; scene.add(confetti);
  { const col = new THREE.Color(); const cc = [0xffd21f, 0xe8302a, 0x3a8ae8, 0x7ed957, 0xff6bd5, 0xffffff]; for (let i = 0; i < 160; i++) confetti.setColorAt(i, col.setHex(cc[i % 6])); }

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.3, distanceExponent: 1.5, thickness: 1.2, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.7; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || o.isInstancedMesh && o.material === bladeM || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.3, 0.5, 0.88); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new SniperHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry, rx = 0, rz = 0) => { ch.group.position.set(x, y, z); ch.group.rotation.set(rx, ry, rz, 'YXZ'); };
  // prone-ish body placed by its hips; pitch -PI/2 = standing, 0 = lying flat, >0 = head down
  const placeBody = (ch, hx, hy, z, pitch, yaw = Math.PI / 2) => { const hh = 0.98 * ch.group.scale.y, c = Math.cos(pitch); ch.group.position.set(hx - hh * c * Math.sin(yaw), hy + hh * Math.sin(pitch), z - hh * c * Math.cos(yaw)); ch.group.rotation.set(Math.PI / 2 + pitch, yaw, 0, 'YXZ'); };
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  // 2-bone arm IK by coordinate descent (keeps the pose's twist); target in world space
  function armIK(ch, i, target, init) { const s = i === 0 ? -1 : 1; let P = [...init]; const hp = new THREE.Vector3();
    const apply = (q) => { ch.arms[i].rotation.set(-q[0], 0, s * q[1], 'ZXY'); ch.elbows[i].rotation.set(-q[2], 0, 0); ch.arms[i].updateMatrixWorld(true); ch.hands[i].localToWorld(hp.set(0, -0.04, 0)); return hp.distanceToSquared(target); };
    ch.group.updateMatrixWorld(true); let best = apply(P); let st = 0.35;
    for (let it = 0; it < 40 && st > 0.005; it++) { let imp = false; for (let k = 0; k < 3; k++) for (const d of [st, -st]) { const Q = [...P]; Q[k] += d; if (k === 2) Q[2] = clamp(Q[2], 0, 2.7); if (k === 1) Q[1] = clamp(Q[1], -0.6, 1.6); const f = apply(Q); if (f < best) { best = f; P = Q; imp = true; } } if (!imp) st *= 0.5; }
    apply(P); return P; }
  const rifleProne = (r) => { r.position.set(-0.34, 0.6, -0.12); r.rotation.set(0, 0, 0); r.visible = true; };
  const rifleKneel = (r) => { r.position.set(-0.3, 0.86, 0.02); r.rotation.set(Math.PI / 2, 0, 0); r.visible = true; };
  const worldOf = (obj, x, y, z, out = new THREE.Vector3()) => { obj.updateMatrixWorld(true); return obj.localToWorld(out.set(x, y, z)); };
  const PRONE = (ts, look = -1.05) => ({ head: [look, -0.25, 0.2], spine: [-0.12, 0, 0], legR: [-0.05, 0.12], legL: [-0.05, 0.12], footR: -0.6, footL: -0.6 });
  const KNEEL = { hipY: -0.45, legL: [1.3, 0.08], kneeL: 1.35, legR: [-0.1, 0.06], kneeR: 1.6, footR: -0.5 };
  const CROSS = { legR: [1.45, 0.55], legL: [1.45, 0.55], kneeR: 2.4, kneeL: 2.4, hipY: -0.86, footR: 0.4, footL: 0.4 };
  const holdRifle = (ch, rifle) => { ch.group.updateMatrixWorld(true); const g = worldOf(rifle, 0, 0.36, 0.1), f = worldOf(rifle, 0, 0.66, 0.06); armIK(ch, 0, g, [2.0, 0.2, 1.4]); armIK(ch, 1, f, [2.4, -0.2, 0.8]); };
  const ghillieOn = (k) => { for (const m of ghHero) { m.visible = k > 0.01; m.scale.setScalar(Math.max(0.01, k)); } hero.hair.visible = k < 0.5; };

  // ---------- hero ----------
  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; hRifle.visible = false; spade.visible = false; stick.visible = false; let blinkOK = true; let ik = null; let gh = 1;
    plaster1.visible = ts > T_HIT1 + 0.4 && ts < T_DIG - 0.1; plaster2.visible = ts > T_HIT2 + 0.3 && ts < T_DIG - 0.1;
    if (ts < T_INTRO) { // hook: prone, plain clothes, peeking (seen through the enemy scope)
      gh = 0; place(hero, XF, YP, ZC, Math.PI / 2, Math.PI / 2); p = PRONE(ts, -1.25); p.armR = [2.3, 0.6, 0]; p.elbowR = 2.0; p.armL = [2.3, 0.6, 0]; p.elbowL = 2.0;
      p.head = [-1.25, Math.sin(ts * 3) * 0.35 * (ts < 0.55 ? 1 : 0), 0]; f = ts < 0.55 ? { eyes: 'open', mouth: 'flat', brow: null } : { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = ts < 0.5;
    } else if (ts < T_LIE) { // standing, then the ghillie suit pops on
      gh = easeOutBack(seg(ts, T_GH, T_GH + 0.35), 2.2); place(hero, 0.0, 0, ZC, 0); p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'flat' };
      if (ts > 4.45 && ts < T_GH) { p = { armR: [2.7, 0.35, 0.3], elbowR: 2.1 + Math.sin(ts * 14) * 0.15, armL: [0.2, 0.1, 0], head: [0, 0, 0.15] }; f = { eyes: 'half', mouth: 'wavy', brow: 'worried' }; }
      if (ts > T_GH) { const lk = Math.sin((ts - T_GH) * 4) * 0.3; p = { armR: [0.6, 0.5, 0], elbowR: 0.6, armL: [0.6, 0.5, 0], elbowL: 0.6, head: [0.35, lk, 0], spine: [0.1, 0, 0] }; f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; if (ts > 6.25) { p = { armR: [1.3, 0.3, 0], elbowR: 1.4, armL: [0.2, 0.1, 0], head: [0, 0, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; } }
    } else if (ts < T_HIT1 + 0.02) { // drop prone into the grass, rifle
      const k = smooth(seg(ts, T_LIE, T_LIE + 0.45)); const yaw = lerp(0, Math.PI / 2, smooth(seg(ts, T_LIE, T_LIE + 0.25)));
      place(hero, lerp(0.0, XF, k), lerp(0, YP, k) + Math.sin(k * Math.PI) * 0.25, ZC, yaw, lerp(0, Math.PI / 2, easeOut(seg(ts, T_LIE + 0.08, T_LIE + 0.45))));
      p = PRONE(ts); rifleProne(hRifle); hRifle.visible = k > 0.6; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; ik = hRifle.visible ? 'rifle' : null;
      if (k < 0.6) { p = { armR: [2.4, 0.3, 0], armL: [2.4, 0.3, 0], elbowR: 0.4, elbowL: 0.4 }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'up' }; }
      if (ts > 7.9 && ts < 8.8) { f = { eyes: 'open', mouth: 'flat', brow: 'flat' }; }
      if (ts > T_GLINT - 0.05) f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > T_EP1) f = { eyes: 'open', mouth: 'flat', brow: 'angry' };
      if (ts > 11.35) f = { eyes: 'wide', mouth: 'o', brow: 'up' };
    } else if (ts < T_ROCK) { // hit: flipped onto the back, dizzy
      const u = seg(ts, T_HIT1, T_HIT1 + 0.4); const roll = lerp(0, Math.PI, easeOut(u)); place(hero, XF - 0.25 * easeOut(u), YP + Math.sin(u * Math.PI) * 0.5, ZC, Math.PI / 2, Math.PI / 2, roll);
      hero.group.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, Math.PI / 2, 0, 'YXZ')).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), roll)); hero.group.position.y = YP + Math.sin(u * Math.PI) * 0.5 - 0.02;
      p = { armR: [1.2 + Math.sin(ts * 6) * 0.2, 1.1, 0], elbowR: 0.6, armL: [1.2, 1.1, 0], elbowL: 0.7, legR: [0.2, 0.25], legL: [0.05, 0.25], kneeR: 0.4, head: [0.2, Math.sin(ts * 5) * 0.3, 0] }; f = { eyes: 'x', mouth: 'wavy', brow: null }; blinkOK = false;
    } else if (ts < T_SAD) { // plan B: run to the rock, crouch, helmet on a stick
      const run = seg(ts, T_ROCK, 14.45); if (run < 1) { place(hero, lerp(-10.5, HR.x, smooth(run)), Math.abs(Math.sin(ts * 14)) * 0.06, HR.z, Math.PI / 2); p = walkPose(ts * 14, 0.7, 1); f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; blinkOK = false; }
      else { place(hero, HR.x, 0, HR.z, Math.PI / 2); const k = smooth(seg(ts, 14.45, 14.65)); p = { ...KNEEL, hipY: -0.45 * k, armR: [0.4, 0.2, 0], armL: [0.4, 0.2, 0], spine: [0.15 * k, 0, 0], head: [-0.15, 0, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'angry' };
        if (ts > T_STICK) { stick.visible = true; p.armR = [1.1, 0.15, 0]; p.elbowR = 1.3; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
        if (ts > T_RAISE) { const up = smooth(seg(ts, T_RAISE, T_RAISE + 0.45)); p.armR = [lerp(1.1, 2.75, up), 0.2, 0]; p.elbowR = lerp(1.3, 0.25, up); p.spine = [0.05, 0, -0.08 * up]; p.head = [-0.35 * up, 0.2, 0]; f = { eyes: 'happy', mouth: 'grin' };
          if (ts > 18.0) f = { eyes: 'open', mouth: 'smile', brow: 'up' }; if (ts > 21.0) f = { eyes: 'half', mouth: 'flat', brow: 'flat' }; }
        if (ts > T_HIT2) { const u = seg(ts, T_HIT2, T_HIT2 + 0.35); const j = Math.sin(u * Math.PI); hero.group.position.y = j * 0.45; hero.group.position.x += easeOut(u) * 0.35; p = { armR: [2.4, 0.9, 0], elbowR: 0.4, armL: [2.4, 0.9, 0], elbowL: 0.4, legR: [-0.4 * j, 0.2], legL: [0.4 * j, 0.2], kneeR: 0.8 * j, kneeL: 0.5 * j, spine: [-0.3 * j, 0, 0], head: [-0.3, 0, 0] }; f = { eyes: 'x', mouth: 'scream', brow: 'up' }; blinkOK = false; stick.visible = ts < T_HIT2 + 0.1;
          if (u >= 1) { const k2 = smooth(seg(ts, T_HIT2 + 0.35, T_HIT2 + 0.55)); place(hero, HR.x + 0.35, 0, HR.z, Math.PI / 2); p = { ...KNEEL, spine: [0.7 * k2, 0, 0], armR: [1.4, 0.2, 0], armL: [1.4, 0.2, 0], elbowR: 0.8, elbowL: 0.8, head: [0.3, 0, 0.3] }; f = { eyes: 'x', mouth: 'wavy' }; } }
      }
    } else if (ts < T_DIG - 0.05) { // sitting against the rock, sad → idea
      place(hero, HR.x + 0.1, 0, HR.z + 0.15, -0.6); p = { ...CROSS, armR: [0.9, 0.25, 0], elbowR: 2.2, armL: [0.9, 0.25, 0], elbowL: 2.2, spine: [0.35, 0, 0], head: [0.45, 0, 0.1] }; f = { eyes: 'half', mouth: 'frown', brow: 'worried' };
      if (ts > T_IDEA) { const k = easeOutBack(seg(ts, T_IDEA, T_IDEA + 0.25), 2); p = { ...CROSS, armR: [0.5, 0.3, 0], elbowR: 1.2, armL: [0.5, 0.3, 0], elbowL: 1.2, spine: [lerp(0.35, -0.08, k), 0, 0], head: [lerp(0.45, -0.25, k), 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = false; }
      if (ts > T_BULB) { p = { ...CROSS, armR: [2.7, 0.3, 0], elbowR: 0.6, armL: [0.5, 0.3, 0], elbowL: 1.2, spine: [-0.08, 0, 0], head: [-0.3, 0, 0.1] }; f = { eyes: 'happy', mouth: 'grin', brow: 'up' }; }
    } else if (ts < T_MAN) { // shovelling earth into the decoy mound
      place(hero, -1.3, 0, ZC + 0.5, Math.PI / 2 + 0.3); spade.visible = true; const sw = Math.sin(ts * 12); p = { spine: [0.45 + sw * 0.12, 0, 0], armR: [0.9 + sw * 0.35, 0.15, 0], elbowR: 0.5, armL: [0.7 + sw * 0.35, -0.05, 0], elbowL: 0.7, kneeR: 0.5, kneeL: 0.5, hipY: -0.1, legR: [0.35, 0.08], legL: [0.45, 0.08], head: [0.15, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (ts < T_CRAWL) { // presenting the dummy, tossing it the binoculars, then sneaking behind the mound
      place(hero, -0.95, 0, 0.55, 0.45); p = { armR: [0.2, 0.1, 0], armL: [0.2, 0.1, 0] }; f = { eyes: 'open', mouth: 'smile', brow: null };
      if (ts > 30.2 && ts < T_BINO) { p = { armL: [1.4, 0.7, 0], elbowL: 0.2, armR: [0.2, 0.1, 0], head: [0, 0.4, 0] }; f = { eyes: 'happy', mouth: 'grin' }; if (ts > T_SAME) { p = { armL: [1.45, 0.25, 0], elbowL: 1.5, armR: [1.45, 0.25, 0], elbowR: 1.5, head: [0, 0.2, 0.1] }; f = { eyes: 'open', mouth: 'grin', brow: 'up' }; } }
      if (ts >= T_BINO) { const wu = smooth(seg(ts, T_BINO, 32.55)), th = easeOut(seg(ts, 32.55, 32.75)); place(hero, -0.95, 0, 0.55, lerp(0.45, 1.0, wu));
        p = { armL: [lerp(0.2, -0.6, wu) + th * 2.9, 0.3, 0], elbowL: lerp(0.3, 1.2, wu) * (1 - th) + 0.1, armR: [0.3, 0.2, 0], spine: [lerp(0, -0.15, wu) + th * 0.3, 0, 0], head: [-0.15, 0.3, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; if (ts > 32.75) f = { eyes: 'happy', mouth: 'grin' };
        if (ts > 33.45) { const w2 = smooth(seg(ts, 33.45, 34.2)); const moving = w2 < 1; place(hero, lerp(-0.95, -1.75, w2), moving ? Math.abs(Math.sin(ts * 12)) * 0.05 : 0, lerp(0.55, ZC, w2), moving ? Math.PI * 0.9 : Math.PI / 2); p = moving ? walkPose(ts * 12, 0.6, 0.5) : { ...KNEEL, hipY: -0.3, spine: [0.3, 0, 0], armR: [0.6, 0.2, 0], armL: [0.6, 0.2, 0], elbowR: 0.8, elbowL: 0.8 }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; } }
    } else if (ts < T_WIN) { // dive into the leg hole on top, slide down the burrow: head at the mouth, legs sticking out
      const DIVE = [[35.95, -1.75, 0.55, -1.45], [36.35, -1.75, 0.45, -1.35], [36.7, -1.05, 1.55, 0.25], [37.0, -0.32, 1.22, 0.95], [37.65, H_HIPS[0], H_HIPS[1], T_PITCH]];
      if (ts < 36.35) { place(hero, -1.75, 0, ZC, Math.PI / 2); const k = smooth(seg(ts, 35.95, 36.3)); p = { ...KNEEL, hipY: -0.3 - 0.15 * k, legL: [1.3 * (0.6 + 0.4 * k), 0.08], spine: [0.3 + 0.3 * k, 0, 0], armR: [0.4 - 0.9 * k, 0.2, 0], armL: [0.4 - 0.9 * k, 0.2, 0], elbowR: 0.6, elbowL: 0.6, head: [-0.3, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      else if (ts < 37.65) { let i = 1; while (i < DIVE.length - 1 && ts > DIVE[i + 1][0]) i++; const A = DIVE[i], B = DIVE[i + 1]; const u = seg(ts, A[0], B[0]); const k = i === DIVE.length - 2 ? easeOut(u) : u;
        const hx = lerp(A[1], B[1], k), hy = lerp(A[2], B[2], k) + (i === 1 ? Math.sin(u * Math.PI) * 0.25 : 0), pt = lerp(A[3], B[3], i === 1 ? easeOut(u) : k); placeBody(hero, hx, hy, ZC, pt, Math.PI / 2);
        p = { armR: [3.0, 0.25, 0], elbowR: 0.1, armL: [3.0, 0.25, 0], elbowL: 0.1, legR: [-0.15, 0.06], legL: [0.05, 0.06], kneeR: 0.3, kneeL: 0.1, head: [-0.5, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'up' }; blinkOK = false; }
      else { placeBody(hero, H_HIPS[0], H_HIPS[1], ZC, T_PITCH, Math.PI / 2); rifleProne(hRifle); hRifle.rotation.x = -T_PITCH - 0.04; hRifle.visible = ts > 37.75; ik = hRifle.visible ? 'rifle' : null;
        const wig = ts > T_LEGS - 0.4 && ts < T_FIRE3 + 0.1; const amp = ts > T_WIG && ts < 43.2 ? 1.0 : 0.6; const w1 = Math.sin(ts * 9), w2 = Math.sin(ts * 9 + 2.2);
        p = { ...PRONE(ts, -1.05 - T_PITCH), legR: [0, 0.1], legL: [0, 0.1], kneeR: wig ? 0.95 + w1 * 0.4 * amp : 0.9, kneeL: wig ? 0.95 + w2 * 0.4 * amp : 0.9 }; if (!hRifle.visible) { p.armR = [2.6, 0.3, 0]; p.armL = [2.6, 0.3, 0]; }
        f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
        if (ts > T_REVEAL && ts < T_EN) f = { eyes: 'happy', mouth: 'grin' };
        if (ts > T_HIT3 && ts < T_HPOV + 0.3) f = { eyes: 'wide', mouth: 'o', brow: 'up' };
        if (ts > T_HPOV) f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; blinkOK = false; }
    } else { // victory: bursts out of the burrow mouth and lands in front of the mound
      const u = seg(ts, T_WIN, T_WIN + 0.5); const YW = 0.62;
      if (u < 1) { const k = easeOut(u); placeBody(hero, lerp(HF_C[0] + 0.35, H_WIN.x, k), lerp(0.3, 0.725, k) + Math.sin(u * Math.PI) * 0.6, lerp(HF_Z, H_WIN.z, k), lerp(0, -Math.PI / 2, easeOut(seg(ts, T_WIN, T_WIN + 0.4))), lerp(Math.PI / 2, YW, k)); }
      else place(hero, H_WIN.x, 0, H_WIN.z, YW);
      p = { armR: [2.9, 0.45, 0], elbowR: 0.2, armL: [2.9, 0.45, 0], elbowL: 0.2, head: [-0.15, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; blinkOK = false; hRifle.visible = false;
      if (ts > 51.2) { const b = Math.sin(ts * 5); p = { armR: [2.9, 0.35 + b * 0.15, 0], elbowR: 0.25, armL: [0.4, 0.3, 0], elbowL: 1.5, head: [-0.1, 0, b * 0.1], spine: [0, 0, b * 0.05] }; f = { eyes: 'open', mouth: 'grin', brow: 'up' }; }
      if (ts > 52.3) { p = { armR: [1.45, 0.35, 0], elbowR: 1.45, armL: [0.4, 0.3, 0], elbowL: 1.5, head: [0, 0, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; } // thumbs up
      hero.group.position.y += ts > 50.4 ? Math.abs(Math.sin((ts - 50.4) * 6)) * 0.12 * (1 - seg(ts, 51.2, 51.8)) : 0;
    }
    ghillieOn(gh);
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' };
    hero.pose(p); hero.setFace(f);
    if (ik === 'rifle') holdRifle(hero, hRifle);
    // helmet stick in the right hand
    if (stick.visible) { worldOf(hero.hands[0], 0, -0.05, 0, tmp); const up = ts > T_RAISE ? smooth(seg(ts, T_RAISE, T_RAISE + 0.45)) : 0; stick.position.set(tmp.x, tmp.y - lerp(0.55, 1.2, up) * (ts > T_RAISE ? 1 : 0) - (ts > T_RAISE ? 0 : 0.45), tmp.z);
      if (ts > T_RAISE) stick.position.y = tmp.y - 0.05; const sway = ts > T_RAISE ? Math.sin(ts * 3.1) * 0.12 + Math.sin(ts * 7.3) * 0.04 : 0.1; stick.rotation.set(0, 0, -sway + (ts > T_RAISE ? 0 : 0.3)); stick.userData.helmet.visible = ts > 15.86;
      { const s = easeOutBack(seg(ts, 15.86, 16.15), 2.5); stick.userData.helmet.scale.set(s, 0.85 * s, 1.05 * s); } }
  }

  // ---------- enemy ----------
  const EPATH = [V3(20.6, 0, -1.5), V3(16, 0, -9.5), V3(3, 0, -13), V3(-10, 0, -9.5), V3(-15.5, 0, -1.4)];
  const pathAt = (u) => { const c = new THREE.CatmullRomCurve3(EPATH); return c.getPointAt(clamp(u)); };
  function enemyUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; enemy.group.visible = true; eRifle.visible = false; let ik = null; let blinkOK = true;
    const proneRidge = () => { place(enemy, EF.x, EY, EF.z, -Math.PI / 2, Math.PI / 2 - 0.05); p = PRONE(ts, -1.1); rifleProne(eRifle); ik = 'rifle'; };
    if (ts < T_NO) { proneRidge(); f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      for (const s of [...T_SH, T_FIRE1]) if (ts > s && ts < s + 0.3) { const k = wobble(ts, s, 3, 10); enemy.group.position.x += Math.abs(k) * 0.05; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      if (ts > T_YAWN - 0.1) { const y = Math.sin(clamp(seg(ts, T_YAWN, 20.4)) * Math.PI); p.head = [-1.1 - y * 0.35, 0, 0]; f = y > 0.3 ? { eyes: 'closed', mouth: 'scream', brow: 'flat' } : { eyes: 'half', mouth: 'flat', brow: 'flat' }; blinkOK = false; } }
    else if (ts < T_MOVE) { // refuses to shoot, gets up
      const k = smooth(seg(ts, 20.95, T_MOVE)); place(enemy, lerp(EF.x, 20.9, k), lerp(EY, 1.3, k), EF.z, -Math.PI / 2, lerp(Math.PI / 2 - 0.05, 0, k));
      p = { ...PRONE(ts, -1.0), head: [-1.0, Math.sin(ts * 9) * 0.45 * (1 - k), 0] }; rifleProne(eRifle); f = { eyes: 'half', mouth: 'smile', brow: 'flat' };
      if (k > 0) { p = { ...KNEEL, hipY: -0.45 * (1 - k), legL: [1.3 * (1 - k), 0.08], kneeL: 1.35 * (1 - k), kneeR: 1.6 * (1 - k), armR: [0.5, 0.2, 0], armL: [0.5, 0.2, 0], head: [0, Math.sin(ts * 9) * 0.3, 0] }; eRifle.visible = false; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
    } else if (ts < T_MOVE1) { // sneak around (tiptoe, fast)
      const u = smooth(seg(ts, T_MOVE, T_MOVE1 - 0.05)); const pp = pathAt(u), pn = pathAt(Math.min(1, u + 0.01)); place(enemy, pp.x, Math.abs(Math.sin(ts * 22)) * 0.06 + hillY(pp.x, pp.z), pp.z, Math.atan2(pn.x - pp.x, pn.z - pp.z));
      p = { ...walkPose(ts * 22, 0.55, 0.3), armR: [0.9, 0.4, 0], elbowR: 1.9, armL: [0.9, 0.4, 0], elbowL: 1.9, spine: [0.35, 0, 0] }; f = { eyes: 'half', mouth: 'smile', brow: 'angry' }; enemy.group.scale.setScalar(ES);
    } else if (ts < T_SMUG) { // kneeling behind the hero, shoots him in the back
      place(enemy, E2.x, 0, E2.z, Math.PI / 2); p = { ...KNEEL }; rifleKneel(eRifle); ik = 'rifle'; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; blinkOK = false;
      if (ts > T_FIRE2 && ts < T_FIRE2 + 0.3) enemy.group.position.x -= Math.abs(wobble(ts, T_FIRE2, 3, 10)) * 0.06;
    } else if (ts < T_EN - 0.2) { // smug: stands, blows the smoke off the muzzle
      place(enemy, E2.x, 0, E2.z, 0.35); eRifle.visible = true; eRifle.position.set(-0.22, 0.25, 0.32); eRifle.rotation.set(-0.12, 0, 0.12); ik = 'hold';
      p = { head: [0.15, 0.25, 0.1] }; f = { eyes: 'half', mouth: 'blow', brow: 'angry' }; if (ts > 24.7) f = { eyes: 'happy', mouth: 'grin', brow: 'angry' };
    } else if (ts < T_HIT4) { proneRidge(); f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; if (ts > T_EP3 - 0.6) f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (ts > T_FIRE3 && ts < T_FIRE3 + 0.3) { enemy.group.position.x += Math.abs(wobble(ts, T_FIRE3, 3, 10)) * 0.05; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      if (ts > T_HPOV) f = { eyes: 'happy', mouth: 'grin', brow: 'angry' }; }
    else { // hit: scope shatters, flips backwards off the ridge
      const u = seg(ts, T_HIT4, T_HIT4 + 0.5); const x = EF.x + easeOut(u) * 0.8; place(enemy, x, EY + Math.sin(u * Math.PI) * 0.6, EF.z, -Math.PI / 2, Math.PI / 2); enemy.group.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2 - 0.05, -Math.PI / 2, 0, 'YXZ')).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI * easeOut(u)));
      p = { armR: [2.6, 0.9, 0], elbowR: 0.3, armL: [2.6, 0.9, 0], elbowL: 0.3, legR: [0.6, 0.3], legL: [0.9, 0.3], kneeR: 0.5, kneeL: 0.3, head: [0.2, Math.sin(ts * 6) * 0.3, 0] }; f = { eyes: 'x', mouth: 'wavy' }; blinkOK = false; eRifle.visible = false; }
    if (blinkOK && f.eyes === 'open' && blink(t, 1.7)) f = { ...f, eyes: 'closed' };
    enemy.pose(p); enemy.setFace(f);
    if (ik === 'rifle') holdRifle(enemy, eRifle);
    if (ik === 'hold') { const g = worldOf(eRifle, 0, 0.36, 0.1), f2 = worldOf(eRifle, 0, 0.7, 0.06); armIK(enemy, 0, g, [0.8, 0.2, 1.2]); armIK(enemy, 1, f2, [1.2, -0.2, 1.4]); }
  }

  // ---------- dummy ----------
  function dummyUpdate(t, ts) {
    dummy.group.visible = ts > T_MAN; if (!dummy.group.visible) { bino.visible = false; return; }
    const u = seg(ts, T_MAN + 0.05, T_MAN + 0.4); const dy = u < 1 ? (1 - easeIn(u)) * 1.6 : Math.abs(wobble(ts, T_MAN + 0.4, 3, 9)) * 0.08;
    placeBody(dummy, D_HIPS[0], D_HIPS[1] + dy, ZC, D_PITCH - (u < 1 ? (1 - u) * 0.5 : 0));
    const p = { head: [-0.95, 0, 0], spine: [-0.1, 0, 0], armR: [2.3, 0.4, 0], elbowR: 1.6, armL: [2.3, 0.4, 0], elbowL: 1.6 };
    dummy.pose(p); dummy.setFace({ eyes: 'x', mouth: 'wavy', brow: null });
    // the head pops off when shot
    if (ts > T_HIT3) { const v = clamp(ts - T_HIT3, 0, 1.4); dummy.head.position.set(0, 0.7 + v * 1.4 - 0.5 * 9.8 * v * v * 0.5 * (v < 0.9 ? 1 : 0), -v * 1.0); dummy.head.rotation.set(-v * 9, v * 4, 0);
      if (v >= 0.9) dummy.head.position.set(0, 0.7 + 0.9 * 1.4 - 0.5 * 9.8 * 0.81 * 0.5, -0.9); dummy.head.visible = true; }
    else dummy.head.position.set(0, 0.7, 0);
    // binoculars at the eyes
    bino.visible = ts > 32.55 && ts < T_HIT3 + 0.02; bino.scale.setScalar(1.2);
    if (bino.visible) { dummy.group.updateMatrixWorld(true); const e = worldOf(dummy.head, 0, 0.32, 0.45); const dir = worldOf(dummy.head, 0, 0.32, 1.45).sub(e).normalize();
      if (ts < 33.0) { const u = seg(ts, 32.55, 33.0); const h0 = worldOf(hero.hands[1], 0, -0.05, 0); bino.position.copy(h0).lerp(e, u); bino.position.y += Math.sin(u * Math.PI) * 0.7; bino.rotation.set(u * 9, u * 5, u * 3); }
      else { bino.position.copy(e); bino.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); const g = smooth(seg(ts, 33.0, 33.25));
        armIK(dummy, 0, worldOf(bino, -0.06, 0.08, 0.03).lerp(worldOf(dummy.spine, -0.3, 0.3, 0.4), 1 - g), [2.4, 0.3, 1.5]); armIK(dummy, 1, worldOf(bino, 0.06, 0.08, 0.03).lerp(worldOf(dummy.spine, 0.3, 0.3, 0.4), 1 - g), [2.4, 0.3, 1.5]); } }
  }

  // ---------- particles helpers ----------
  const shotList = [{ t: T_SH[0], from: MUZ_E, to: bottles[0] }, { t: T_SH[1], from: MUZ_E, to: bottles[1] }, { t: T_SH[2], from: MUZ_E, to: bottles[2] }];

  return {
    render(t) {
      const ts = stateT(t);
      const [, cpos] = camAt(t);
      const cut = inW(t, CUT) && !DBG || QS.get('cut'); FRONT.visible = !cut;
      // ---- fills / pit grass ----
      { const k = easeOutBack(seg(ts, T_DIG + 0.15, T_MAN - 0.2), 1.3); mound.visible = k > 0.001; mound.scale.set(lerp(0.75, 1, Math.min(1, k)), Math.max(0.01, k), lerp(0.75, 1, Math.min(1, k))); }
      grassPit.visible = ts < T_DIG + 0.25;
      // ---- characters ----
      heroUpdate(t, ts); enemyUpdate(t, ts); dummyUpdate(t, ts);
      const eyeDist = Math.hypot(cpos[0] - EYE_E.x, cpos[1] - EYE_E.y, cpos[2] - EYE_E.z); if (eyeDist < 0.9) enemy.group.visible = false;
      if (inW(t, HPOV)) { hRifle.visible = false; hero.head.visible = false; } else hero.head.visible = true;
      // ---- bottles ----
      bottles.forEach((b, i) => { b.visible = ts < T_SH[i] + 0.06; });
      // ---- bulb ----
      bulb.visible = ts > T_BULB - 0.05 && ts < T_DIG - 0.1; if (bulb.visible) { hero.group.updateMatrixWorld(true); worldOf(hero.head, 0, 1.15, 0, tmp); const s = easeOutBack(seg(ts, T_BULB, T_BULB + 0.3), 2.5); bulb.position.copy(tmp); bulb.position.y += Math.sin(ts * 3) * 0.03; bulb.scale.setScalar(Math.max(0.01, s) * 0.9); const on = smooth(seg(ts, 28.05, 28.25)); bulb.userData.glassM.emissiveIntensity = on * 3; bulbGlow.visible = on > 0.01; bulbGlow.position.copy(bulb.position).add(V3(0, 0.18, 0)); bulbGlow.scale.setScalar(1.2 * on); bulbGlow.material.opacity = on; } else bulbGlow.visible = false;
      // ---- scope cap + lens glint ----
      { const c = smooth(seg(ts, T_CAP, T_CAP + 0.25)); hRifle.userData.cap.rotation.x = -c * 1.9; }
      glints.forEach((g) => (g.visible = false));
      const glintAt = (i, pos, sz, op = 1) => { const g = glints[i]; g.visible = true; g.position.copy(pos); g.scale.setScalar(sz); g.material.opacity = op; g.material.rotation = t * 0.6 + i; };
      if (hRifle.visible && ts > T_CAP + 0.3 && ts < T_HIT1) { const k = smooth(seg(ts, 9.9, T_GLINT + 0.05)); const pulse = 0.85 + 0.15 * Math.sin(t * 13); const lp = worldOf(hRifle.userData.lens, 0, 0, 0.02); const pov = inW(t, EPOV);
        if (k > 0) glintAt(0, lp, (pov ? 0.6 : 0.55) * k * pulse * (1 + 1.5 * Math.max(0, 1 - Math.abs(ts - T_GLINT) / 0.15)), 1); }
      if (bino.visible && ts > T_BGL - 0.1 && ts < T_HIT3) { const k = smooth(seg(ts, T_BGL - 0.1, T_BGL + 0.2)); const pulse = 0.85 + 0.15 * Math.sin(t * 11); const pov = inW(t, EPOV); const sc = (pov ? 0.9 : 1.1) * k * pulse * (1 + Math.max(0, 1 - Math.abs(ts - T_BGL) / 0.2)) * (ts > 38.0 && ts < T_EP3 && !pov ? 0.5 : 1);
        glintAt(1, worldOf(bino, -0.045, 0.19, 0), sc, 1); glintAt(2, worldOf(bino, 0.045, 0.19, 0), sc * 0.7, 0.8); }
      // ---- bullet ----
      { const B = [[T_FIRE1 + 0.12, T_HIT1, MUZ_E, () => worldOf(hRifle.userData.lens, 0, 0, 0), 1.5], [T_FIRE2, T_HIT2, V3(E2.x + 1.5, 0.95, E2.z), () => V3(HR.x - 0.1, 0.75, HR.z), 1.5], [T_FIRE3 + 0.1, T_HIT3, MUZ_E, () => D_HEAD, 1.5], [48.85, T_HIT4, B4A, () => B4B, 3]];
        bullet.visible = false; for (const [a, b, from, to, sc] of B) if (ts > a && ts < b) { const u = seg(ts, a, b); const T2 = to(); bullet.position.copy(from).lerp(T2, u); bullet.quaternion.setFromUnitVectors(V3(0, 1, 0), T2.clone().sub(from).normalize()); bullet.visible = true; bullet.scale.setScalar(sc);
          bullet.userData.trail.scale.set(1, Math.min(u * from.distanceTo(T2), sc > 2 ? 2.2 : 3.5) / sc, 1); bullet.userData.rings.forEach((r, i) => { const q = ((t * 3 + i / 3) % 1); r.position.y = -q * 0.4; r.scale.setScalar(1 + q * 1.5); r.material.opacity = 0.3 * (1 - q); r.visible = sc > 2; }); } }
      // ---- muzzle flashes ----
      flashes.forEach((f) => (f.visible = false)); flashL.intensity = 0;
      const muzzleFlash = (i, pos, t0, sz = 0.9) => { const u = seg(ts, t0, t0 + 0.12); if (ts < t0 || u >= 1) return; const f = flashes[i]; f.visible = true; f.position.copy(pos); f.scale.setScalar(sz * (1 - u * 0.4)); f.material.opacity = 1 - u; f.material.rotation = t0 * 7; flashL.position.copy(pos); flashL.intensity = 6 * (1 - u); };
      const eMz = () => worldOf(eRifle.userData.muzzle, 0, 0.06, 0);
      for (const s of [...T_SH, T_FIRE1, T_FIRE3]) muzzleFlash(0, eMz(), s, inW(t, EPOV) ? 0.0 : 0.9);
      muzzleFlash(0, eMz(), T_FIRE2, 0.9);
      if (ts > T_FIRE3 && ts < 48.5) { const u = seg(ts, T_FIRE3, T_FIRE3 + 0.14); if (inW(t, HPOV) && ts < T_HPOV + 0.5) { const f = flashes[0]; f.visible = true; f.position.copy(eMz()); f.scale.setScalar(1.6 * (1 - seg(ts, T_HPOV, T_HPOV + 0.5))); f.material.opacity = 1 - seg(ts, T_HPOV, T_HPOV + 0.5); } }
      muzzleFlash(1, worldOf(hRifle.userData.muzzle, 0, 0.06, 0), T_FIRE4, 0.55);
      // ---- puffs ----
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        // ghillie pop
        if (ts > T_GH - 0.05 && ts < T_GH + 0.7) { const u = seg(ts, T_GH - 0.05, T_GH + 0.7); for (let i = 0; i < 14; i++) { const a = i * 2.4; put(V3(Math.cos(a) * (0.3 + u * 0.6), 0.7 + Math.sin(a * 1.3) * 0.5 + u * 0.2, ZC + Math.sin(a) * 0.4 + 0.2), (0.3 + u * 0.6), 0xd8f0b0, 0.9 * (1 - u)); } }
        // drop into the grass
        if (ts > 7.0 && ts < 7.7) { const u = seg(ts, 7.0, 7.7); for (let i = 0; i < 8; i++) put(V3(lerp(-0.8, 0.8, i / 7), 0.12 + u * 0.2, ZC + 0.3), 0.25 + u * 0.4, 0xe8e0c8, 0.7 * (1 - u)); }
        // gun smoke at the muzzles
        for (const s0 of [...T_SH, T_FIRE1, T_FIRE2, T_FIRE3]) if (ts > s0 && ts < s0 + 1.6) { const u = seg(ts, s0, s0 + 1.6); const mp = eMz(); for (let i = 0; i < 3; i++) put(mp.clone().add(V3((hash(i + s0) - 0.5) * 0.3 * u - u * 0.25, u * 0.4 + i * 0.05, (hash(i * 3 + s0) - 0.5) * 0.3 * u)), 0.15 + u * 0.5 + i * 0.05, 0xdddddd, 0.6 * (1 - u)); }
        if (ts > 23.9 && ts < 25.2) { const mp = eMz(); for (let i = 0; i < 4; i++) { const u = ((ts * 0.8 + i / 4) % 1); put(mp.clone().add(V3(Math.sin(ts * 3 + i) * 0.05, u * 0.4, 0)), 0.06 + u * 0.18, 0xeeeeee, 0.6 * (1 - u)); } }
        if (ts > T_FIRE4 && ts < T_FIRE4 + 1.2) { const u = seg(ts, T_FIRE4, T_FIRE4 + 1.2); const mp = worldOf(hRifle.userData.muzzle, 0, 0.1, 0); for (let i = 0; i < 4; i++) put(mp.clone().add(V3(u * 0.4 + i * 0.05, u * 0.3, (hash(i) - 0.5) * 0.3 * u)), 0.15 + u * 0.4, 0xdddddd, 0.6 * (1 - u)); }
        // bottles burst
        T_SH.forEach((s0, i) => { if (ts > s0 && ts < s0 + 0.6) { const u = seg(ts, s0, s0 + 0.6); const bp = bottles[i].position; for (let k = 0; k < 4; k++) put(bp.clone().add(V3((hash(k + i) - 0.5) * u * 0.4, 0.15 + u * 0.3, (hash(k * 2 + i) - 0.5) * u * 0.4)), 0.15 + u * 0.35, 0xffffff, 0.8 * (1 - u)); } });
        // plan A impact + plan B impact
        if (ts > T_HIT1 && ts < T_HIT1 + 0.8) { const u = seg(ts, T_HIT1, T_HIT1 + 0.8); for (let i = 0; i < 8; i++) { const a = i * 0.8; put(V3(0.9 + Math.cos(a) * u * 0.5, 0.47 + Math.sin(a) * u * 0.4, ZC + 0.1), 0.2 + u * 0.5, 0xffffff, 0.9 * (1 - u)); } }
        if (ts > T_HIT2 && ts < T_HIT2 + 0.6) { const u = seg(ts, T_HIT2, T_HIT2 + 0.6); for (let i = 0; i < 6; i++) { const a = i * 1.1; put(V3(HR.x - 0.2 + Math.cos(a) * u * 0.4, 0.75 + Math.sin(a) * u * 0.4, HR.z + 0.2), 0.2 + u * 0.4, 0xffffff, 0.9 * (1 - u)); } }
        // digging dust
        if (ts > 28.7 && ts < 29.8) for (let i = 0; i < 6; i++) { const u = ((ts * 1.8) + i / 6) % 1; put(V3(MND.x + (hash(i) - 0.5) * 1.8, 0.05 + u * 0.8, ZC + 0.7), 0.25 + u * 0.5, 0xc8a880, 0.6 * (1 - u)); }
        // dummy lands
        if (ts > T_MAN + 0.4 && ts < T_MAN + 1.0) { const u = seg(ts, T_MAN + 0.4, T_MAN + 1.0); for (let i = 0; i < 8; i++) put(V3(lerp(D_HIPS[0] - 0.4, D_HEAD.x + 0.2, i / 7), D_HIPS[1] - 0.1 + u * 0.2, ZC + 0.3), 0.2 + u * 0.4, 0xe0d8c0, 0.7 * (1 - u)); }
        // dummy stuffing explosion
        if (ts > T_HIT3 && ts < T_HIT3 + 1.0) { const u = seg(ts, T_HIT3, T_HIT3 + 1.0); for (let i = 0; i < 16; i++) { const a = i * 2.39; put(V3(D_HEAD.x + Math.cos(a) * u * (0.4 + hash(i) * 0.5), D_HEAD.y + Math.abs(Math.sin(a)) * u * 0.8, ZC + Math.sin(a * 1.7) * u * 0.5), 0.2 + u * 0.5, i % 3 ? 0xfff4d8 : 0xe8d090, 0.95 * (1 - u)); } }
        // enemy hit: dust on the ridge
        if (ts > T_HIT4 && ts < T_HIT4 + 1.2) { const u = seg(ts, T_HIT4, T_HIT4 + 1.2); for (let i = 0; i < 10; i++) { const a = i * 2.1; put(V3(20.3 + Math.cos(a) * u * 0.8 + u * 0.8, 1.5 + Math.abs(Math.sin(a)) * u * 0.7, -1.5 + Math.sin(a) * u * 0.6), 0.3 + u * 0.7, 0xe8e0c8, 0.85 * (1 - u)); } }
        // hero bursts out of the pit
        if (ts > T_WIN && ts < T_WIN + 0.9) { const u = seg(ts, T_WIN, T_WIN + 0.9); for (let i = 0; i < 10; i++) { const a = i * 2.4; put(V3(HF_C[0] + 0.2 + Math.cos(a) * u * 0.8, HF_Y - 0.1 + Math.abs(Math.sin(a)) * u * 0.7, HF_Z + Math.sin(a) * u * 0.6), 0.3 + u * 0.6, 0xd8c8a0, 0.8 * (1 - u)); } }
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      // ---- dirt clods / glass shards / straw / confetti ----
      { let n = 0; const setC = (p, r, s) => { if (n >= 60) return; m4.compose(p, qq.setFromEuler(new THREE.Euler(r, r * 1.3, 0)), V3(s, s, s)); chunks.setMatrixAt(n++, m4); };
        if (ts > 28.7 && ts < T_MAN) { hero.group.updateMatrixWorld(true); spade.children[1].getWorldPosition(tmp); for (let i = 0; i < 26; i++) { const u = (ts * 2.4 + hash(i)) % 1; const v = V3(0.9 + hash(i * 3) * 0.9, 1.4 + hash(i * 5) * 1.0, -0.4 - hash(i * 7) * 0.5); setC(V3(tmp.x + v.x * u, Math.max(0.02, tmp.y + v.y * u - 4.9 * u * u), tmp.z + v.z * u), i + ts * 3, 1); } }
        if (ts > T_WIN && ts < T_WIN + 0.9) { const u = seg(ts, T_WIN, T_WIN + 0.9); for (let i = 0; i < 20; i++) { const a = i * 2.39; setC(V3(HF_C[0] + 0.2 + Math.cos(a) * u * (0.5 + hash(i)), Math.max(0.02, 0.3 + 2.2 * u - 4.9 * u * u * (0.6 + hash(i * 2) * 0.6)), HF_Z + Math.sin(a) * u * 0.6), i + u * 7, 1.2); } }
        chunks.count = n; chunks.instanceMatrix.needsUpdate = true; chunks.visible = n > 0; }
      { let n = 0; const setS = (p, r, s) => { if (n >= 90) return; m4.compose(p, qq.setFromEuler(new THREE.Euler(r, r * 1.7, r * 0.6)), V3(s, s, s)); shards.setMatrixAt(n++, m4); };
        T_SH.forEach((s0, i) => { if (ts > s0 && ts < s0 + 0.9) { const u = seg(ts, s0, s0 + 0.9); const bp = bottles[i].position; for (let k = 0; k < 18; k++) { const a = k * 2.39; setS(V3(bp.x + Math.cos(a) * u * (0.6 + hash(k) * 0.6) - u * 0.6, Math.max(0.02, bp.y + 0.15 + 2.0 * u - 4.9 * u * u * 1.2), bp.z + Math.sin(a) * u * 0.6), k + u * 9, 1.4); } } });
        if (ts > T_HIT1 && ts < T_HIT1 + 0.8) { const u = seg(ts, T_HIT1, T_HIT1 + 0.8); const lp = V3(0.9, 0.47, -0.2); for (let k = 0; k < 16; k++) { const a = k * 2.39; setS(V3(lp.x + Math.cos(a) * u * 0.5 - u * 0.3, Math.max(0.02, lp.y + 1.2 * u - 4.9 * u * u), lp.z + Math.sin(a) * u * 0.5), k + u * 9, 1); } }
        if (ts > T_HIT4 && ts < T_HIT4 + 0.9) { const u = seg(ts, T_HIT4, T_HIT4 + 0.9); const lp = V3(19.9, 1.72, -1.5); for (let k = 0; k < 20; k++) { const a = k * 2.39; setS(V3(lp.x + Math.cos(a) * u * 0.6 + u * 0.5, Math.max(hillY(lp.x, lp.z), lp.y + 1.4 * u - 4.9 * u * u), lp.z + Math.sin(a) * u * 0.6), k + u * 9, 1.3); } }
        shards.count = n; shards.instanceMatrix.needsUpdate = true; shards.visible = n > 0; }
      { let n = 0; if (ts > T_HIT3 && ts < T_HIT3 + 1.4) { const u = seg(ts, T_HIT3, T_HIT3 + 1.4); for (let k = 0; k < 40; k++) { const a = k * 2.39; m4.compose(V3(D_HEAD.x + Math.cos(a) * u * (0.4 + hash(k) * 0.8), Math.max(0.03, D_HEAD.y + 2.2 * u * (0.5 + hash(k * 3)) - 4.9 * u * u * 0.8), ZC + Math.sin(a) * u * 0.7), qq.setFromEuler(new THREE.Euler(k + u * 8, k * 2, u * 5)), V3(1, 1, 1)); straw.setMatrixAt(n++, m4); } }
        straw.count = n; straw.instanceMatrix.needsUpdate = true; straw.visible = n > 0; }
      { let n = 0; if (ts > T_WIN + 0.3) { for (let k = 0; k < 160; k++) { const u = ((ts - T_WIN - 0.3) * 0.32 + hash(k) * 0.9) % 1; m4.compose(V3(H_WIN.x + (hash(k * 3) - 0.5) * 3.6 + Math.sin(ts * 2 + k) * 0.15, 2.6 - u * 2.6, H_WIN.z + (hash(k * 7) - 0.5) * 2.0), qq.setFromEuler(new THREE.Euler(ts * 4 + k, ts * 3 + k * 2, k)), V3(1, 1, 1)); confetti.setMatrixAt(n++, m4); } }
        confetti.count = n; confetti.instanceMatrix.needsUpdate = true; confetti.visible = n > 0; }
      // ---- dummy head after the hit hidden once it has landed far ----
      // ---- sun / lights ----
      sun.position.copy(SUN).multiplyScalar(40).add(V3(cpos[0], 0, cpos[2])); sun.target.position.set(cpos[0], 0, cpos[2]);
      { const [, , ct] = camAt(t); const cx = clamp((cpos[0] + ct[0]) / 2, -20, 24), cz = (cpos[2] + ct[2]) / 2; sun.position.copy(SUN).multiplyScalar(40).add(V3(cx, 0, cz)); sun.target.position.set(cx, 0, cz); }
      const mapK = t >= MAPW[0] && t < MAPW[1]; Object.assign(sun.shadow.camera, mapK ? { left: -22, right: 22, top: 22, bottom: -22 } : { left: -8, right: 8, top: 8, bottom: -8 }); sun.shadow.camera.updateProjectionMatrix();
      // ---- grade ----
      grade.uniforms.time.value = t;
      const scopeOn = inW(t, EPOV) || inW(t, HPOV);
      grade.uniforms.vignette.value = scopeOn ? 0.0 : 0.3;
      grade.uniforms.tint.value.set(1, 1, 1); grade.uniforms.sat.value = 1.1;
      if (ts > T_SAD && ts < T_IDEA) { const k = smooth(seg(ts, T_SAD, T_SAD + 0.4)); grade.uniforms.sat.value = 1.1 - 0.45 * k; grade.uniforms.tint.value.set(1 - 0.08 * k, 1 - 0.04 * k, 1 + 0.06 * k); }
      if (ts > T_TRICK - 0.05 && ts < T_YAWN && QS.get('sepia') !== '0') { }
      const fl = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(ts - tt) / w) * a;
      grade.uniforms.flash.value = fl(T_GLINT, 0.12, 0.45) + fl(T_FIRE1, 0.08, 0.6) + fl(T_HIT1, 0.08, 0.35) + fl(T_FIRE2, 0.06, 0.3) + fl(T_HIT2, 0.06, 0.35) + fl(T_BULB + 0.45, 0.12, 0.3) + fl(T_BGL, 0.12, 0.35) + fl(T_FIRE3, 0.08, 0.6) + fl(T_HIT3, 0.06, 0.35) + fl(T_FIRE4, 0.06, 0.25) + fl(T_HIT4, 0.08, 0.5) + fl(T_REVEAL, 0.1, 0.4) + T_SH.reduce((a, s) => a + fl(s, 0.05, 0.25), 0);
      bloom.strength = scopeOn ? 0.22 : 0.3;
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      const upK = t >= MAPW[0] - 0.4 && t < MAPW[1] + 0.4 ? (t < MAPW[0] ? 0 : t >= MAPW[1] ? 0 : 1) : 0; cam.up.set(upK, 1 - upK, 0).normalize(); camPrev.up.copy(cam.up);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = scopeOn ? 0 : 0.004 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); if (!scopeOn) cam.fov = fov * (1 - 0.07 * pk);
        if (!upK) cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008); }
      if (DBG) { cam.up.set(0, 1, 0); cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = [[T_FIRE1, 0.03], [T_HIT1, 0.05], [T_FIRE2, 0.02], [T_HIT2, 0.05], [T_FIRE3, 0.03], [T_HIT3, 0.04], [T_FIRE4, 0.04], [T_HIT4, 0.05], [T_WIN, 0.04], ...T_SH.map((s) => [s, 0.02])].reduce((acc, [s, am]) => acc + (ts > s && ts < s + 0.35 ? wobble(ts, s, 10, 9) * am : 0), 0);
      if (!DBG && !scopeOn) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      let vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); const isPov = (x) => inW(x, EPOV) || inW(x, HPOV) || (x >= MAPW[0] && x < MAPW[1]);
      if (jump > 4 || isPov(t) !== isPov(t - 1 / 30) || scopeOn) vel.set(0, 0); if (t >= 48.85 && t < T_HIT4) vel.set(0.004, 0);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      if (QS.get('noshadow')) sun.castShadow = false;
      if (QS.get('pos')) { console.error('lens', JSON.stringify(worldOf(hRifle.userData.lens,0,0,0)), 'muz', JSON.stringify(worldOf(hRifle.userData.muzzle,0,0,0)), 'head', JSON.stringify(worldOf(hero.head,0,0.3,0)), 'dhead', JSON.stringify(worldOf(dummy.head,0,0.3,0)), 'HF', JSON.stringify(HF_C), 'HT', JSON.stringify(HT_C), 'H_HIPS', JSON.stringify(H_HIPS)); }
      composer.render();
      hud.draw(t, cam, { ts, hero, enemy, dummy, hRifle, eRifle, bino, stick, bottles, scopeE: inW(t, EPOV), scopeH: inW(t, HPOV), map: mapK, pathAt, EPATH, HR, E2, HF: V3(...HF_C), HT: V3(...HT_C) });
    },
  };
}
