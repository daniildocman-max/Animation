// «Спасение от торнадо» — cutaway story (street + metro in section), plasticine hero, 9:16, 30 fps. Times = voice-over times (audio/tornado_voice.mp3).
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
import { TornadoHUD } from './tornado_hud.js';
import { makeNewspaper } from './fridge_models.js';
import { V3, sm, metal, box, cyl, shadowAll, TOR, torRadius, makeTornado, makeTree, makeHouse, makeBlock, makeCar, makeLamp, makeBin, makeBench, makeKiosk, makeBusStop, makeHydrant, makePavilion, makeParkSign, makeRail,
  makeEscalator, makeTorchLamp, makeHangLamp, makeClock, makeStationSign, makePoster, makePhone, makeIceCream, makeCap, makeCan, makeRainbow } from './tornado_models.js';

export const DURATION = 48.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const COMIC = QS.get('look') === 'comic';
const DBT = +QS.get('st') || 0; // debug: override story time for the world state

// ---------- layout (section plane z = 0, ground y = 0, slab z ∈ [-D, 0]) ----------
const D = 3.4;
const HX = -14, HZ = 1.4; // hero's street spot (front sidewalk)
const ESC = { xa: -5.625, xb: 9.375, ya: 0, yb: -12, k: 0.8, zA: -1.3, zB: -2.6, w: 1.0, off: 0.3 }; // escalator line y = -k(x - xa)
const escY = (x) => -ESC.k * (x - ESC.xa); // step-nosing line (A and B)
const railY = (x) => escY(x) + 1.0;
const FLOOR = -12, ST = { x0: 9, x1: 30 };
const BENCH = [12.5, 18.0, 24.5], HB = 24.5, BZ = -3.05; // benches; hero's bench
const GAG = -75; // gag (running from the tornado) start x

// ---------- key times (voice) ----------
const T_HUGE = 0.8, T_STILL = 1.3, T_TOR = 1.76, T_RUN = 2.32, T_REW = 2.95, T_REW1 = 3.3,
  T_SKY = 4.14, T_DARK = 4.92, T_WIND = 5.84, T_CAP = 5.95, T_SCOOP = 6.3, T_DUST = 6.82, T_TRASH = 7.22, T_PAPER = 7.45,
  T_SCARY = 7.98, T_SEE = 9.66, T_STATIC = 11.2, T_MEANS = 11.9, T_ATYOU = 13.48,
  T_STEP1 = 14.22, T_LOOK = 14.8, T_SHELTER = 16.34, T_METRO = 18.12, T_PARK = 18.66,
  T_TRY = 19.3, T_STUPID = 20.48, T_LIFT = 20.85, T_FASTER = 22.32, T_GREW = 23.45, T_STEP2 = 23.78,
  T_DOWN = 24.4, T_SLIDE = 24.62, T_BOTTOM = 25.85, T_DEEP = 25.34, T_PLACE = 26.3, T_FAR = 27.98,
  T_STEP3 = 28.72, T_SIT = 29.44, T_POSE = 30.08, T_PHONE = 30.52, T_SUB = 31.34, T_TAP = 31.8,
  T_ABOVE = 32.72, T_RAGE = 33.3, T_TREES = 34.4, T_BLDG = 35.38, T_BELOW = 36.92, T_SAFE = 38.0,
  T_20 = 38.84, T_BUZZ = 40.16, T_NOTE = 40.8, T_OUT = 42.76, T_STREET = 44.3, T_CONG = 44.32;
// leaving the station: stand up → run along the platform → step on escalator B → ride up (fast-forward) → step off
const E0 = 41.45, E1 = 41.75, E2 = 42.8, E3 = 43.0, E4 = 44.15, T_CEL = 44.9;

const stateT = (t) => (DBT ? DBT : t);
const streetMode = (t) => t < 24.55 || t >= T_STREET;
const gagMode = (t) => t >= T_TRY - 0.02 && t < T_STEP2;
// storm / wind levels
const stormK = (t) => t < T_REW ? 1 : t < T_SKY ? 0 : t < 39 ? smooth(seg(t, T_SKY, T_DARK + 0.2)) : lerp(1, 0.12, smooth(seg(t, 39, 44.5)));
const windK = (t) => t < T_REW ? 1 : t < T_WIND - 0.1 ? 0.06 : t < 39 ? smooth(seg(t, T_WIND - 0.1, T_WIND + 0.3)) : lerp(1, 0.05, smooth(seg(t, 39, 43)));

// tornado placement: {x, z, a (alpha)}
function torAt(t) {
  const L2 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
  let p, a = 1;
  if (t < T_REW) p = [HX - 3.5, -75];
  else if (t < T_SCARY - 0.3) { p = [-22, -175]; a = 0; }
  else if (t < 12.3) p = [-22, -175];
  else if (t < 14.2) p = L2([-22, -175], [-17, -100], smoother(seg(t, 12.3, 14.0)));
  else if (gagMode(t)) { p = [gagTorX(t), -7.5]; }
  else if (t < T_STEP2) p = L2([-17, -100], [-15, -78], seg(t, 14.2, 19.3));
  else if (t < 28.7) p = L2([-10, -62], [-3, -40], seg(t, T_STEP2, 28.7));
  else if (t < 32.4) p = L2([-3, -40], [12, -14], seg(t, 28.7, 32.4));
  else if (t < 38.84) p = L2([12.5, -12], [30, -8.5], seg(t, 32.4, 38.84));
  else { p = L2([30, -8.5], [85, -60], smooth(seg(t, 38.84, 41.5))); a = 1 - seg(t, 40.5, 41.4); }
  return { x: p[0], z: p[1], a };
}
// gag: hero sprints, the tornado catches him
const gagHeroX = (t) => GAG + 6.2 * clamp(t - T_TRY, 0, T_LIFT - T_TRY);
function gagTorX(t) { const xl = gagHeroX(T_LIFT); return t < T_LIFT ? xl - 34 * (T_LIFT - t) : xl + 3.0 * (t - T_LIFT); }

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

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [T_REW1, [-15.4, 1.45, HZ + 3.7], [-15.9, 1.25, HZ], 40],
  [4.4, [-13.9, 1.4, HZ + 3.4], [-14.2, 1.3, HZ], 40],
  [5.2, [-13.5, 0.55, HZ + 4.6], [-14.4, 3.4, HZ - 6], 52],
  [5.84, [-13.45, 0.6, HZ + 4.7], [-14.4, 3.2, HZ - 6], 52],
  [6.7, [-13.1, 1.0, HZ + 4.9], [-14.2, 1.5, HZ - 2], 48],
  [7.35, [-13.7, 1.45, HZ + 2.7], [-14.0, 1.4, HZ], 40],
  [7.98, [-13.75, 1.45, HZ + 2.45], [-14.0, 1.42, HZ], 38],
  [8.25, [-12.7, 1.0, HZ + 5.4], [-25, 11, -100], 44, 'whip'],
  [10.3, [-12.9, 1.05, HZ + 4.6], [-25, 11, -100], 40],
  [10.6, [-13.3, 1.42, HZ + 3.1], [-14.15, 1.35, HZ], 40, 'whip'],
  [11.85, [-13.2, 1.42, HZ + 2.85], [-14.15, 1.4, HZ], 40],
  [12.55, [-8, 11, 18], [-13.5, 0.8, -10], 50, 'whip'],
  [14.15, [-8.5, 12, 19.5], [-13.7, 0.8, -10], 50],
  [14.5, [-13.6, 1.45, HZ + 3.3], [-14.0, 1.35, HZ], 42, 'whip'],
  [15.9, [-12.9, 1.5, HZ + 3.5], [-14.0, 1.35, HZ], 44],
  [16.45, [-11.4, 3.6, HZ + 10.5], [-16.5, 1.0, -6.5], 50, 'whip'],
  [17.15, [-11.6, 3.5, HZ + 10.0], [-16.5, 1.0, -6.5], 50],
  [17.5, [-8.0, 2.2, HZ + 8.8], [-4.3, 2.4, -1.5], 46, 'whip'],
  [18.45, [-8.3, 2.2, HZ + 8.2], [-4.3, 2.4, -1.5], 44],
  [18.8, [-21.0, 2.5, HZ + 8.2], [-26.5, 1.0, -1.5], 46, 'whip'],
  [19.25, [-21.3, 2.5, HZ + 7.8], [-26.5, 1.2, -1.5], 46],
  // gag special-cased
  [T_STEP2, [-8.9, 1.5, HZ + 4.6], [-9.4, 1.0, 0.4], 46],
  [24.35, [-6.4, 1.7, HZ + 4.2], [-6.3, 0.85, -0.7], 46],
  [24.75, [-2.6, -1.3, 9.8], [-3.6, -1.4, -1.3], 46, 'whip'],
  [25.3, [2.2, -5.3, 8.4], [1.4, -5.4, -1.2], 45],
  [25.9, [8.4, -10.0, 9.4], [7.6, -10.9, -1.3], 46],
  [26.4, [11.6, -10.5, 8.6], [11.8, -11.0, -1.3], 46],
  [27.75, [20.0, -10.4, 9.4], [19.2, -10.9, -1.3], 48],
  [28.45, [17.0, -8.4, 29.5], [17.0, -9.9, -1.5], 46],
  [28.75, [17.0, -8.4, 29.0], [17.0, -9.9, -1.5], 46],
  [29.15, [23.6, -10.7, 3.8], [24.3, -10.95, -2.7], 44, 'whip'],
  [30.45, [24.0, -10.75, 3.0], [24.45, -10.95, -2.75], 42],
  [31.25, [24.35, -10.8, 2.25], [24.5, -10.95, -2.8], 40],
  [32.45, [24.4, -10.8, 2.05], [24.5, -10.95, -2.8], 40],
  [33.5, [21.5, -3.2, 37], [21.5, -1.8, -8], 56],
  [36.1, [21.9, -2.8, 33.5], [21.5, -1.4, -8], 56],
  [36.95, [22.6, -4.8, 25], [22.6, -4.8, -4], 52],
  [37.7, [24.1, -9.0, 9.6], [24.4, -10.2, -2.5], 44],
  [38.8, [24.3, -9.5, 7.4], [24.45, -10.4, -2.5], 44],
  [39.25, [24.7, -10.55, 3.7], [24.45, -11.0, -2.75], 42],
  [40.3, [24.65, -10.6, 3.2], [24.45, -11.0, -2.75], 42],
  [41.0, [24.45, -10.75, 2.5], [24.5, -10.9, -2.75], 40],
  [44.35, [-5.8, 1.35, HZ + 5.1], [-5.6, 1.05, -0.4], 44],
  [45.4, [-6.9, 1.6, HZ + 7.6], [-6.0, 2.1, -2], 50],
  [48.0, [-7.9, 2.4, HZ + 11], [-6.2, 3.6, -4], 52],
];
const whipE = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const mixCam = (a, b, k) => [a[0], a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)];
function hookCam(t) {
  const u = smoother(seg(t, 0.5, 1.95)); const d = lerp(1.35, 6.5, u), half = lerp(0.6, 1.25, u); const fov = 2 * Math.atan(half / d) * 180 / Math.PI;
  const cy = lerp(1.34, 1.0, u); return [t, [HX + 0.12, cy, HZ + d], [HX + 0.12 - 0.02 * d, cy + lerp(0, 0.9, u), HZ], fov];
}
function gagCam(t) {
  const hx = gagHeroX(t); const tx = gagTorX(t);
  const run = [t, [hx + 2.0, 2.4, 17], [hx - 5.0, 3.6, -5], 52];
  const up = [t, [tx + 1.5, 6.5, 14], [tx + 0.5, 7.5, -3], 52];
  return mixCam(run, up, smoother(seg(t, T_LIFT - 0.1, T_LIFT + 0.9)));
}
function exitPos(t) { // hero position while leaving the station
  const zr = -1.05, zb = ESC.zA + 0.05;
  if (t < E1) return [HB, FLOOR, BZ + 0.33, 0];
  if (t < E2) { const u = seg(t, E1, E2); const x = lerp(HB, 9.8, smooth(u)); const z = x > 22.5 ? lerp(BZ + 0.33, zr, seg(HB - x, 0, 2)) : x > 11 ? zr : lerp(zb, zr, seg(x, 9.8, 11)); return [x, FLOOR, z, -Math.PI / 2 + 0.35]; }
  if (t < E3) { const u = seg(t, E2, E3); const x = lerp(9.8, 9.0, u); return [x, Math.max(escY(x) + ESC.off * u, FLOOR), zb, lerp(-Math.PI / 2 + 0.35, -0.7, u)]; }
  if (t < E4) { const u = smooth(seg(t, E3, E4)); const x = lerp(9.0, -5.3, u); return [x, escY(x) + ESC.off, zb, -0.7]; }
  const u = seg(t, E4, T_STREET); const x = lerp(-5.3, -6.3, u); return [x, Math.max(escY(x) + ESC.off * (1 - u), 0), lerp(zb, -1.2, u), lerp(-0.7, -1.2, u)];
}
function exitCam(t) { const [x, y] = exitPos(t); const r = smooth(seg(t, E2, E3 + 0.2)) * (1 - smooth(seg(t, E4 - 0.3, E4 + 0.1))); const q = smooth(seg(t, E4 - 0.3, T_STREET)); return [t, [x + 0.5 - q * 1.4, y + 1.7 + r * 0.5, 5.2], [x - 0.1, y + 0.95, -2.5], 46]; }
function camAt(t) {
  if (t > 41.3 && t < 44.35) { const a = CK.find((k) => k[0] === 41.0), b = CK.find((k) => k[0] === 44.35);
    if (t < 41.85) return mixCam(a, exitCam(t), smoother(seg(t, 41.3, 41.85))); if (t < 44.05) return exitCam(t); return mixCam(exitCam(t), b, smoother(seg(t, 44.05, 44.35))); }
  if (t < T_REW) return hookCam(Math.min(t, 2.4));
  if (t < T_REW1) return CK[0];
  if (gagMode(t)) { if (t < T_TRY + 0.3) { const a = CK.find((k) => k[0] === 19.25), b = gagCam(T_TRY + 0.3); return mixCam(a, b, whipE(seg(t, 19.25, T_TRY + 0.3))); } return gagCam(t); }
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = clamp((t - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? whipE(u) : smoother(u); return mixCam(a, b, k); } }
  return CK[CK.length - 1];
}
const BEATS = [T_TOR, T_RUN, T_SKY, T_WIND, T_PAPER, T_STATIC, T_ATYOU, T_STEP1, T_METRO, T_PARK, T_STUPID, T_LIFT, T_STEP2, T_DEEP, T_STEP3, T_SUB, T_TAP, T_TREES, T_BLDG, T_SAFE, T_NOTE, T_CONG];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfdde8, 90, 520);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.05, 2500); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5aa0e8) }, hor: { value: new THREE.Color(0xdcecf8) }, storm: { value: 0 }, time: { value: 0 }, sunDir: { value: new THREE.Vector3(-0.4, 0.5, -0.75).normalize() }, clear: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor, sunDir; uniform float storm, time, clear; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float vn(vec2 p){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=vn(p)*a; p=p*2.0+vec2(3.1,1.7); a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.5+0.06,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7));
        vec2 q = vP.xz/(vP.y+0.18);
        float cl = fbm(q*1.6 + vec2(time*0.03, 0.0)); c = mix(c, vec3(1.0), smoothstep(0.55,0.85,cl)*smoothstep(0.0,0.25,vP.y)*0.75*(1.0-storm));
        // storm deck: dark, lumpy, slowly rotating
        float a = time*0.05; vec2 r = mat2(cos(a),-sin(a),sin(a),cos(a))*q; float sc = fbm(r*0.9 + vec2(0.0, time*0.04)); float mam = fbm(r*3.0 - vec2(time*0.06));
        vec3 dk = mix(vec3(0.16,0.18,0.17), vec3(0.42,0.46,0.42), sc*0.8 + mam*0.4); dk = mix(dk, vec3(0.52,0.56,0.5), smoothstep(0.25, -0.02, vP.y));
        c = mix(c, dk, storm*smoothstep(-0.05, 0.08, vP.y + 0.05));
        float sd = max(dot(vP, sunDir), 0.0); c += vec3(1.0,0.9,0.7)*pow(sd, 60.0)*0.6*(1.0-storm) + vec3(1.0,0.95,0.8)*pow(sd,6.0)*0.15*clear;
        gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x8a9a80, 1.0); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3; }
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.5); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.45); fill.position.set(6, 3, 20); scene.add(fill);
  const frontFill = new THREE.DirectionalLight(0xfff0e0, 0.0); frontFill.position.set(2, 5, 20); scene.add(frontFill);
  const stL = [12, 19, 26].map((x) => { const l = new THREE.PointLight(0xffd8a0, 0, 14, 1.3); l.position.set(x, -8.6, -1.2); scene.add(l); return l; });
  const escL = [V3(-1, -2.0, -1.0), V3(5, -7.0, -1.0)].map((p) => { const l = new THREE.PointLight(0xffd8a0, 0, 9, 1.4); l.position.copy(p); scene.add(l); return l; });
  const bolt = (() => { const pts = []; let x = 0, y = 0; for (let i = 0; i < 14; i++) { pts.push(V3(x, y, 0)); x += (Math.sin(i * 7.3) * 0.5) * 6; y -= 6.5; } const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 60, 0.5, 5), new THREE.MeshBasicMaterial({ color: 0xeaf4ff, toneMapped: false, fog: false })); scene.add(m); return m; })();

  // ---------- materials ----------
  const soilT = TX.soil(7, '#a8a8a8');
  const soilM = new THREE.MeshStandardMaterial({ map: soilT.map, bumpMap: soilT.bump, bumpScale: 2, roughness: 0.95 });
  soilM.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;
      vec3 strata(vec2 p){ float w = sin(p.x*0.35)*0.35 + sin(p.x*1.1+2.0)*0.15;
        vec3 c = vec3(0.36,0.25,0.16);
        c = mix(c, vec3(0.56,0.4,0.25), smoothstep(-0.7, -0.9, p.y + w*0.4));
        c = mix(c, vec3(0.72,0.5,0.32), smoothstep(-4.0, -4.3, p.y + w));
        c = mix(c, vec3(0.78,0.66,0.46), smoothstep(-13.6, -14.0, p.y + w*1.2));
        c = mix(c, vec3(0.55,0.53,0.5), smoothstep(-20.0, -20.5, p.y + w*1.5));
        return c * mix(1.0, 0.75, clamp(-p.y/30.0, 0.0, 1.0)); }`)
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= strata(vWP.xy) * 1.6;');
  };
  const conc = TX.concrete(3, '#a8a49c'); const concM = new THREE.MeshStandardMaterial({ map: conc.map, bumpMap: conc.bump, bumpScale: 1.2, roughness: 0.9 });
  const liningM = new THREE.MeshStandardMaterial({ map: conc.map, color: 0x9a968e, roughness: 0.9 });
  const tilesT = TX.tiles(11, '#d8d2c4', '#b8b0a0'); const sideM = new THREE.MeshStandardMaterial({ map: tilesT.map, roughness: 0.7 });
  const granT = TX.tiles(12, '#8a8680', '#a8a49c'); const granM = new THREE.MeshStandardMaterial({ map: granT.map, roughness: 0.4, metalness: 0.05 });
  const vaultM = new THREE.MeshStandardMaterial({ color: 0xf2ece0, roughness: 0.8 });
  const wallT = canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#e8e0cc'; c.fillRect(0, 0, w, h); const r = rng(4); for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 * 32; x < w; x += 64) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '120,100,70'},${r() * 0.12})`; c.fillRect(x, y, 62, 30); c.fillStyle = 'rgba(80,70,50,0.25)'; c.fillRect(x, y + 30, 64, 2); c.fillRect(x + 62, y, 2, 32); }
    c.fillStyle = '#2a6a5a'; c.fillRect(0, h * 0.62, w, 40); c.fillStyle = '#c8a050'; c.fillRect(0, h * 0.62 - 6, w, 6); c.fillRect(0, h * 0.62 + 40, w, 6); });
  wallT.wrapS = THREE.RepeatWrapping; const stWallM = new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.55 });
  const sideT = TX.tiles(13, '#c8c4bc', '#bcb8b0'); const sidewalkM = new THREE.MeshStandardMaterial({ map: sideT.map, roughness: 0.85 });
  const asphT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#4a4a4c'; c.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.12})`; c.fillRect(r() * w, r() * h, 2, 2); } }, [1, 1]);
  const asphM = new THREE.MeshStandardMaterial({ map: asphT, roughness: 0.9 });
  const grassT = TX.grass(8); const grassM = new THREE.MeshStandardMaterial({ map: grassT.map, roughness: 0.95 });
  const uvWorld = (g, sx, sy, mode = 'xz') => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (mode === 'xz' ? p.getX(i) : p.getX(i)) / sx, (mode === 'xz' ? p.getZ(i) : p.getY(i)) / sy); return g; };
  const groundPlane = (x0, x1, z0, z1, mat, s = 3, y = 0) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); uvWorld(g, s, s); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m; };

  // ---------- holes (CCW polygons in the xy section plane) ----------
  const ceilY = (x) => escY(x) + ESC.off - ESC.off + 3.0 - 0.375 * ESC.k; // tunnel ceiling (3 m above the floor line)
  const floorLn = (x) => -ESC.k * (x + 6);
  const arc = []; { const cx = 19.5, cy = -8.6, rx = 10.5, ry = 1.7; let th0 = Math.PI; for (let th = 0; th <= Math.PI; th += 0.002) { const x = cx + rx * Math.cos(th), y = cy + ry * Math.sin(th); if (y < floorLn(x) + 3.0) { th0 = th; break; } }
    for (let i = 0; i <= 24; i++) { const th = (th0 * i) / 24; arc.push([cx + rx * Math.cos(th), cy + ry * Math.sin(th)]); } }
  const xTop = -6 + 3.0 / ESC.k; // ceiling line meets the surface
  const ceil3 = (x) => floorLn(x) + 3.0;
  const HOLE_MAIN = [[-6, 0], [ST.x0, FLOOR], [ST.x1, FLOOR], [ST.x1, -8.6], ...arc.slice(1), [xTop, 0]];
  const HOLE_PARK = [[-9, -3.6], [-9, -0.7], [-23.83, -0.7], [-25, 0], [-29.4, 0], [-23.4, -3.6]];
  const HOLES = [HOLE_MAIN, HOLE_PARK];
  const isOpening = (a, b) => Math.abs(a[1]) < 1e-6 && Math.abs(b[1]) < 1e-6;

  // ---------- ground (section) ----------
  const G = new THREE.Group(); scene.add(G);
  { // front face: outer contour with the two holes as notches
    const X0 = -160, X1 = 160, Y0 = -34;
    const rev = (h, from) => { const i = h.findIndex((p) => p[0] === from[0] && p[1] === from[1]); const out = []; for (let k = 0; k < h.length; k++) out.push(h[(i - k + h.length) % h.length]); return out; };
    const pts = [[X0, Y0], [X1, Y0], [X1, 0], ...rev(HOLE_MAIN, [xTop, 0]), ...rev(HOLE_PARK, [-25, 0]), [X0, 0]];
    const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); const g = new THREE.ShapeGeometry(sh); uvWorld(g, 3, 3, 'xy');
    const m = new THREE.Mesh(g, soilM); m.receiveShadow = true; G.add(m);
    // hole walls (z from 0 to -D), lining strips, back walls
    for (const [hi, hole] of HOLES.entries()) {
      let area = 0; for (let i = 0; i < hole.length; i++) { const a = hole[i], b = hole[(i + 1) % hole.length]; area += a[0] * b[1] - b[0] * a[1]; }
      const ccw = area > 0;
      for (let i = 0; i < hole.length; i++) { const a = hole[i], b = hole[(i + 1) % hole.length]; if (isOpening(a, b)) continue;
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const ex = (b[0] - a[0]) / L, ey = (b[1] - a[1]) / L; const nx = ccw ? ey : -ey, ny = ccw ? -ex : ex; // outward normal
        const geo = new THREE.BufferGeometry(); const P = [a[0], a[1], 0, b[0], b[1], 0, b[0], b[1], -D, a[0], a[1], -D];
        geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, L / 3, 0, L / 3, -D / 3, 0, -D / 3], 2)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.computeVertexNormals();
        const inwardUp = -ny > 0.5; const isMain = hi === 0; const inStation = isMain && a[0] >= ST.x0 - 0.01 && b[0] >= ST.x0 - 0.01;
        const mat = inwardUp ? (inStation ? granM : concM) : (inStation ? (Math.abs(ex) > 0.5 || Math.abs(ey) < 0.9 ? vaultM : stWallM) : concM);
        const q = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: mat.map, color: mat.color, roughness: mat.roughness, side: THREE.DoubleSide })); q.receiveShadow = true; G.add(q);
        // concrete lining strip on the section face
        const lw = 0.32; const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute([a[0], a[1], 0.004, b[0], b[1], 0.004, b[0] + nx * lw, b[1] + ny * lw, 0.004, a[0] + nx * lw, a[1] + ny * lw, 0.004], 3));
        lg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, L / 3, 0, L / 3, lw / 3, 0, lw / 3], 2)); lg.setIndex([0, 1, 2, 0, 2, 3]); lg.computeVertexNormals();
        const lm = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ map: conc.map, color: 0x8a8680, roughness: 0.9, side: THREE.DoubleSide })); lm.receiveShadow = true; G.add(lm); }
    }
    // back walls
    { const bw = (hole, mat, s = 3) => { const g = new THREE.ShapeGeometry(new THREE.Shape(hole.map(([x, y]) => new THREE.Vector2(x, y)))); uvWorld(g, s, s, 'xy'); g.translate(0, 0, -D + 0.002); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; G.add(m); };
      const escPart = [[-6, 0], [ST.x0 + 0.6, floorLn(ST.x0 + 0.6)], [ST.x0 + 0.6, ceil3(ST.x0 + 0.6)], [xTop, 0]]; bw(escPart, concM);
      const stPart = [[ST.x0 + 0.6, FLOOR], [ST.x1, FLOOR], [ST.x1, -8.6], ...arc.slice(1).filter((p) => p[0] > ST.x0 + 0.6), [ST.x0 + 0.6, ceil3(ST.x0 + 0.6)]];
      const wm = stWallM.clone(); wm.map = wallT.clone(); wm.map.needsUpdate = true; wm.map.repeat.set(1 / 6, 1 / 4.6); wm.map.offset.set(0, 12 / 4.6 + 0.62 - 0.62); bw(stPart, wm, 1); bw(HOLE_PARK, concM); }
    // surface: sidewalk on the slab (with the two openings), road, far sidewalk, fields
    G.add(groundPlane(-160, -29.4, -D, 0, sidewalkM, 2.5), groundPlane(-25, -6, -D, 0, sidewalkM, 2.5), groundPlane(xTop, 160, -D, 0, sidewalkM, 2.5));
    G.add(groundPlane(-160, 160, -10.8, -D, asphM, 4)); G.add(groundPlane(-160, 160, -14, -10.8, sidewalkM, 2.5)); G.add(groundPlane(-400, 400, -420, -14, grassM, 4, -0.01));
    for (const z of [-D - 0.05, -10.8]) { const c = new THREE.Mesh(new THREE.BoxGeometry(320, 0.14, 0.22), sm(0xbab4a8)); c.position.set(0, 0.05, z); c.receiveShadow = true; G.add(c); }
    // lane dashes
    { const dg = []; for (let x = -158; x < 158; x += 4) { const g = new THREE.PlaneGeometry(2.0, 0.16); g.rotateX(-Math.PI / 2); g.translate(x, 0.012, -7.1); dg.push(g); } const m = new THREE.Mesh(mergeGeometries(dg), new THREE.MeshStandardMaterial({ color: 0xf2f0e8, roughness: 0.8 })); m.receiveShadow = true; G.add(m); }
    // stones, pipes and cables in the section face
    const r = rng(21); const stoneM = sm(0x8a8478, { flatShading: true, roughness: 0.9 });
    const inHole = (x, y, pad = 0.5) => { const pin = (poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
      for (const [dx, dy] of [[0, 0], [pad, 0], [-pad, 0], [0, pad], [0, -pad]]) for (const h of HOLES) if (pin.call(null, h) && false) return true; return HOLES.some((h) => [[0, 0], [pad, 0], [-pad, 0], [0, pad], [0, -pad]].some(([dx, dy]) => { const yy = y + dy, xx = x + dx; let c = false; for (let i = 0, j = h.length - 1; i < h.length; j = i++) { const [xi, yi] = h[i], [xj, yj] = h[j]; if ((yi > yy) !== (yj > yy) && xx < (xj - xi) * (yy - yi) / (yj - yi) + xi) c = !c; } return c; })); };
    for (let i = 0; i < 360; i++) { const x = -45 + r() * 90, y = -0.3 - Math.pow(r(), 1.1) * 28; if (inHole(x, y)) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06 + r() * 0.22 * (y < -10 ? 1.6 : 1), 0), stoneM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.4; G.add(st); }
    const pipe = (x0, x1, y, rr, col) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, x1 - x0, 20), metal(col, 0.5)); p.rotation.z = Math.PI / 2; p.position.set((x0 + x1) / 2, y, -0.6); p.castShadow = false; G.add(p); const end = new THREE.Mesh(new THREE.CircleGeometry(rr * 0.8, 20), sm(0x1a1a1a)); end.position.set(x1 + 0.001, y, 0.0); };
    for (const [x, y, rr, col] of [[-36, -1.6, 0.35, 0x6a7a8a], [-33, -2.2, 0.18, 0x8a5a3a], [36, -1.4, 0.3, 0x5a6a5a], [-40, -5.5, 0.5, 0x7a7a7a], [40, -6.0, 0.45, 0x7a7a7a]]) { const c = new THREE.Mesh(new THREE.CircleGeometry(rr, 24), metal(col, 0.5)); c.position.set(x, y, 0.006); G.add(c); const ci = new THREE.Mesh(new THREE.CircleGeometry(rr * 0.78, 24), sm(0x141414)); ci.position.set(x, y, 0.008); G.add(ci); }
    for (const [x0, x1, y, col] of [[-60, -30.5, -1.15, 0x2a2a2a], [-60, -30.5, -1.3, 0xd8a020], [31, 60, -1.1, 0x2a2a2a], [31, 60, -1.25, 0x3a6ad8]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.06, 0.02), sm(col)); c.position.set((x0 + x1) / 2, y, 0.008); G.add(c); }
  }
  // ---------- street props (behind the section plane) ----------
  const STREET = new THREE.Group(); scene.add(STREET);
  const houses = [[-42, 0xe8d8b8, 0x8a3a2a], [-31, 0xc8d8e8, 0x4a4a5a], [-20, 0xf2c8a0, 0x7a3a2a], [-9, 0xd8e8c8, 0x5a4a3a], [2, 0xe8c8c8, 0x3a4a6a], [13, 0xf0e6c0, 0x8a4a2a], [24, 0xc8e0e8, 0x5a3a3a], [35, 0xe8dcc8, 0x4a5a4a], [-53, 0xd8c8e8, 0x6a3a2a], [46, 0xf2d0b0, 0x3a3a4a]];
  houses.forEach(([x, wc, rc], i) => { const fl = i % 3 === 1 ? 2 : 1; const h = makeHouse(8 + (i % 2) * 1.5, 6.5, fl === 2 ? 5.6 : 3.4, '#' + new THREE.Color(wc).getHexString(), '#' + new THREE.Color(rc).getHexString(), i + 1, fl); h.position.set(x, 0, -19.5); STREET.add(h); });
  for (let i = 0; i < 26; i++) { const b = makeBlock(10 + hash(i) * 14, 14 + hash(i + 3) * 30, 10, ['#b8b0a8', '#c8c0b0', '#a8b0b8', '#d0c8c0'][i % 4], i + 5); b.position.set(-180 + i * 15 + hash(i + 7) * 6, 0, -300 - hash(i + 9) * 60); STREET.add(b); }
  const streetTrees = []; // [tree, x, z]
  for (const [x, z, h] of [[-37, -12.4, 5.2], [-26, -12.3, 5.6], [-19.2, -12.5, 5.0], [-2.5, -12.3, 5.4], [7, -12.4, 5.2], [18.5, -12.2, 5.4], [31, -12.4, 5.0], [42, -12.3, 5.4], [-33, -2.4, 4.4], [-21.8, -2.5, 4.6], [-9.2, -2.4, 4.4], [2.5, -2.4, 4.5], [13.5, -2.4, 4.6], [25.5, -2.6, 4.4], [29.5, -2.3, 4.0], [-47, -2.4, 4.6], [-60, -12.4, 5.0], [-70, -2.4, 4.6], [-82, -12.4, 5.2], [-90, -2.4, 4.4], [-55, 8, 5.0], [-66, 10, 5.4], [-78, 7.5, 5.0]]) {
    const tr = makeTree(h, Math.round(x * 7 + z), [0x4f9a3a, 0x5aa83a, 0x3f8a3a][Math.abs(Math.round(x)) % 3]); tr.position.set(x, 0, z); tr.rotation.y = hash(x) * 6; STREET.add(tr); streetTrees.push({ tr, x, z, h, ph: hash(x + z) * 6 }); }
  const lamps = []; for (const x of [-44, -30, -14, -2, 12, 26, 40, -58, -72, -86]) { const l = makeLamp(); l.position.set(x + 3, 0, -3.0); l.rotation.y = Math.PI; STREET.add(l); lamps.push(l); }
  const pav = makePavilion(-7.2, -1.2, -D, 0); STREET.add(pav);
  const pSign = makeParkSign(); pSign.position.set(-24.3, 0, -0.5); STREET.add(pSign);
  STREET.add(makeRail(-29.4, -25, -D + 0.05, 1.0)); { const r2 = makeRail(-29.4, -29.4 + 0.01, -1.7, 1.0); STREET.add(r2); }
  const kiosk = makeKiosk(); kiosk.position.set(20.5, 0, -2.2); STREET.add(kiosk);
  const busStop = makeBusStop(); busStop.position.set(16.2, 0, -2.4); STREET.add(busStop);
  const bins = []; for (const [x, z] of [[-12.2, -2.6], [-3.8, -12.0], [22.8, -2.8], [-21, -2.7]]) { const b = makeBin(); b.position.set(x, 0, z); STREET.add(b); bins.push(b); }
  const hyd = makeHydrant(); hyd.position.set(-17.5, 0, -2.9); STREET.add(hyd);
  const cars = [];
  for (const [x, z, col, ry] of [[-18.5, -5.0, 0xd83a2a, 0], [-34, -5.0, 0x2a6ad8, 0], [5, -5.0, 0xf2c21f, 0], [24.5, -5.1, 0x3aa86a, 0], [-6, -9.1, 0xe8e8ec, Math.PI], [33, -9.0, 0x8a3ad8, Math.PI], [-64, -5.0, 0xf28a2a, 0]]) { const c = makeCar(col); c.position.set(x, 0, z); c.rotation.y = ry; STREET.add(c); cars.push(c); }
  const carFly = makeCar(0x3a8ad8); carFly.visible = false; scene.add(carFly);
  // parking interior
  { const pc = [makeCar(0xc8c8d0), makeCar(0x2a2a30)]; pc[0].position.set(-13, -3.6, -1.9); pc[1].position.set(-19.0, -3.6, -1.9); pc[1].rotation.y = 0.05; pc.forEach((c) => STREET.add(c));
    for (const x of [-10.5, -16, -21.6]) box(STREET, 0.45, 2.9, 0.45, concM, x, -2.15, -2.9);
    for (const x of [-11.2, -15.2, -17.2, -21]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 2.4), new THREE.MeshStandardMaterial({ color: 0xf2f0e0 })); s.rotation.x = -Math.PI / 2; s.position.set(x, -3.59, -2.0); STREET.add(s); }
    const ps = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), new THREE.MeshStandardMaterial({ map: canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#2a6ad8'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '800 80px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('P -1', w / 2, h / 2 + 4); }), emissive: 0x223355, emissiveIntensity: 0.4 })); ps.position.set(-15.5, -1.4, -D + 0.02); STREET.add(ps); }
  // aftermath props (after the tornado passed)
  const AFTER = new THREE.Group(); scene.add(AFTER);
  { const r = rng(77); const pm = [sm(0x8a5a32), sm(0x6a6a6a), sm(0xc8b8a0), sm(0x5a3a2a)];
    for (let i = 0; i < 70; i++) { const x = -16 + r() * 24, z = 0.6 + r() * 9; if (Math.abs(x + 6) < 1.6 && z < 3) continue; const b = new THREE.Mesh(new THREE.BoxGeometry(0.3 + r() * 1.1, 0.05 + r() * 0.08, 0.1 + r() * 0.25), pm[i % 4]); b.position.set(x, 0.04, z); b.rotation.set(0, r() * 6, (r() - 0.5) * 0.2); b.castShadow = true; AFTER.add(b); }
    for (let i = 0; i < 40; i++) { const x = -18 + r() * 30, z = -D + r() * (D - 0.2); if (x > -7.4 && x < -1) continue; const b = new THREE.Mesh(new THREE.BoxGeometry(0.3 + r() * 0.8, 0.06, 0.12 + r() * 0.2), pm[i % 4]); b.position.set(x, 0.04, z); b.rotation.y = r() * 6; b.castShadow = true; AFTER.add(b); }
    const ft = makeTree(4.6, 991); ft.rotation.set(0, 0.3, Math.PI / 2 - 0.08); ft.position.set(-11.5, 0.35, -7.2); ft.userData.roots.visible = true; AFTER.add(ft);
    const ft2 = makeTree(5.0, 992); ft2.rotation.set(-Math.PI / 2 + 0.1, 0, 0.2); ft2.position.set(-2.0, 0.4, -12.4); ft2.userData.roots.visible = true; AFTER.add(ft2);
    const fc = makeCar(0xd83a2a); fc.rotation.set(0, 0.4, Math.PI); fc.position.set(-17.0, 1.5, -6.4); AFTER.add(fc); }
  AFTER.visible = false;
  // front ground (street shots only): sidewalk + park + trees
  const FRONT = new THREE.Group(); scene.add(FRONT);
  { FRONT.add(groundPlane(-160, 160, 0, 4.2, sidewalkM, 2.5)); FRONT.add(groundPlane(-160, 160, 4.4, 90, grassM, 4)); const c = new THREE.Mesh(new THREE.BoxGeometry(320, 0.14, 0.22), sm(0xbab4a8)); c.position.set(0, 0.05, 4.3); FRONT.add(c);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(320, 40), new THREE.MeshBasicMaterial({ color: 0x2a2018, side: THREE.DoubleSide })); wall.position.set(0, -20.01, 0.002); FRONT.add(wall);
    const r = rng(5); for (let i = 0; i < 22; i++) { const x = -60 + i * 6.5 + r() * 3, z = 9 + r() * 14; const tr = makeTree(4.5 + r() * 1.5, 300 + i, 0x4f9a3a); tr.position.set(x, 0, z); FRONT.add(tr); streetTrees.push({ tr, x, z, h: 5, ph: r() * 6 }); }
    for (const x of [-25, 3]) { const b = makeBench(); b.position.set(x, 0, 3.9); b.rotation.y = Math.PI; FRONT.add(b); } }
  // ---------- metro interior ----------
  const METRO = new THREE.Group(); scene.add(METRO);
  const escA = makeEscalator(ESC.xa, ESC.ya + ESC.off, ESC.xb, ESC.yb + ESC.off, ESC.zA, ESC.w); METRO.add(escA);
  const escB = makeEscalator(ESC.xa, ESC.ya + ESC.off, ESC.xb, ESC.yb + ESC.off, ESC.zB, ESC.w); METRO.add(escB);
  const torches = []; for (let x = -3.5; x < 8.5; x += 2.4) { const l = makeTorchLamp(); l.position.set(x, escY(x) + ESC.off + 1.0, (ESC.zA + ESC.zB) / 2); METRO.add(l); torches.push(l); }
  // median panel between the two escalators
  { const L = Math.hypot(ESC.xb - ESC.xa, ESC.yb - ESC.ya); const ang = Math.atan2(ESC.yb - ESC.ya, ESC.xb - ESC.xa); const p = new THREE.Mesh(new THREE.BoxGeometry(L, 0.1, 0.2), sm(0xc8b890)); p.position.set((ESC.xa + ESC.xb) / 2, (ESC.ya + ESC.yb) / 2 + ESC.off + 1.0, (ESC.zA + ESC.zB) / 2); p.rotation.z = ang; METRO.add(p); }
  const hangs = []; for (let x = 11; x < 30; x += 3.6) { const l = makeHangLamp(); const th = Math.acos(clamp((x - 19.5) / 10.5, -1, 1)); l.position.set(x, -8.6 + 1.7 * Math.sin(th) - 0.05, -1.7); METRO.add(l); hangs.push(l); }
  const benches = BENCH.map((x) => { const b = makeBench(0xa8783a); b.position.set(x, FLOOR, BZ); METRO.add(b); return b; });
  const clock = makeClock(); clock.position.set(HB, -9.3, -D + 0.08); METRO.add(clock);
  const sign = makeStationSign('УБЕЖИЩНАЯ'); sign.position.set(16.0, -9.35, -D + 0.03); METRO.add(sign);
  const poster = makePoster(['ПОДПИШИСЬ!', 'НЕ БОЙСЯ', 'ТОРНАДО']); poster.position.set(21.3, -10.5, -D + 0.03); METRO.add(poster);
  const exitT = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#1a3a7a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '800 64px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('← ВЫХОД', w / 2, h / 2 + 4); });
  const exitS = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), new THREE.MeshStandardMaterial({ map: exitT, emissive: 0xffffff, emissiveMap: exitT, emissiveIntensity: 0.5 })); exitS.position.set(11.5, -9.3, -D + 0.03); METRO.add(exitS);
  shadowAll(METRO); escA.userData.steps.castShadow = true;
  // ---------- NPCs in the station ----------
  const people = [];
  const hero = new Char3D({ smooth: true, coat: '#ffb21f', pants: '#2f4f8f', shoes: '#f2f2f2', sole: '#d8302a', coatLen: 0, hair: '#6a3a1a', skin: '#f2c49b', cuff: '#ffb21f', shoeStripe: '#d8302a' }); scene.add(hero.group); hero.group.scale.setScalar(0.74); people.push(hero);
  const gran = new Char3D({ smooth: true, coat: '#8a4a8a', pants: '#5a3a5a', skirt: '#6a3a6a', hat: 'bonnet', hatColor: '#d8a0c8', hair: '#d8d8d8', skin: '#f0c8a8', shoes: '#3a2a2a', coatLen: 0 }); scene.add(gran.group); gran.group.scale.setScalar(0.7); people.push(gran);
  const man = new Char3D({ smooth: true, coat: '#3a4a5a', pants: '#2a2a30', hat: 'flatcap', hatColor: '#5a4a3a', mustache: '#4a3a2a', hair: '#4a3a2a', coatLen: 0.3, buttons: '#c8a040', skin: '#e8b48a' }); scene.add(man.group); man.group.scale.setScalar(0.76); people.push(man);
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    // hero's cap is part of the clay look
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    hero.clayBump = clayBump; hero.clayTone = clayTone; }
  const capHome = makeCap(0xe8302a); { capHome.traverse((o) => { if (o.isMesh) { o.material.bumpMap = hero.clayBump; o.material.bumpScale = 6; o.material.map = hero.clayTone; } }); } capHome.position.set(0, 0.45, 0.0); capHome.rotation.x = -0.1; capHome.scale.set(1.07, 1.0, 1.07); hero.head.add(capHome);
  const capFly = makeCap(0xe8302a); capFly.traverse((o) => { if (o.isMesh) { o.material.bumpMap = hero.clayBump; o.material.bumpScale = 6; o.material.map = hero.clayTone; } }); capFly.scale.setScalar(0.74); capFly.visible = false; scene.add(capFly);
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.06, 0.02); };
  const ice = makeIceCream(); holdIn(ice, hero, 0, Math.PI); ice.scale.setScalar(1.3);
  const iceFall = makeIceCream(); iceFall.scale.setScalar(0.96); iceFall.visible = false; scene.add(iceFall);
  const scoopFly = ice.userData.scoop.clone(); scoopFly.scale.setScalar(0.96); scoopFly.visible = false; scene.add(scoopFly);
  const phoneTex = (() => { const c = document.createElement('canvas'); c.width = 150; c.height = 300; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.c = c; return t; })();
  const phone = makePhone(phoneTex); holdIn(phone, hero, 0, 0); phone.scale.setScalar(1.35);
  const paper = makeNewspaper(); paper.scale.setScalar(1.1); scene.add(paper); paper.visible = false;
  const npcPaper = makeNewspaper(); npcPaper.scale.setScalar(0.9); scene.add(npcPaper);
  // ---------- tornado ----------
  const tor = makeTornado(); scene.add(tor); const TU = tor.userData.U;
  const debris = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.12, 0.25), sm(0x4a3a2a, { roughness: 0.9 }), 260); debris.frustumCulled = false; debris.castShadow = false; scene.add(debris);
  { const cols = [0x4a3a2a, 0x6a5a48, 0x3a3a3a, 0x8a6a4a, 0x5a6a3a]; for (let i = 0; i < 260; i++) debris.setColorAt(i, new THREE.Color(cols[i % 5])); }
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const mkPuff = () => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0x8a7a68, transparent: true, opacity: 0.6, depthWrite: false })); p.visible = false; scene.add(p); return p; };
  const puffs = []; for (let i = 0; i < 90; i++) puffs.push(mkPuff());
  // flying trash (papers / leaves / cans)
  const leafG = (() => { const s = new THREE.Shape(); s.moveTo(0, -0.08); s.quadraticCurveTo(0.06, 0, 0, 0.09); s.quadraticCurveTo(-0.06, 0, 0, -0.08); return new THREE.ShapeGeometry(s, 6); })();
  const leaves = new THREE.InstancedMesh(leafG, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), 160); leaves.frustumCulled = false; scene.add(leaves);
  { const cols = [0x5aa83a, 0x8ab83a, 0xd8a83a, 0xc86a2a, 0x4a8a2a]; for (let i = 0; i < 160; i++) leaves.setColorAt(i, new THREE.Color(cols[i % 5])); }
  const papers = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.28, 0.2), new THREE.MeshStandardMaterial({ color: 0xf2eee2, side: THREE.DoubleSide, roughness: 0.9 }), 40); papers.frustumCulled = false; scene.add(papers);
  const cans = [0, 1, 2, 3].map((i) => { const c = makeCan([0xd83a2a, 0x2a8ad8, 0x3ab83a, 0xf2c21f][i]); scene.add(c); return c; });
  const dustM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 4, 3), new THREE.MeshBasicMaterial({ color: 0xc8b89a }), 220); dustM.frustumCulled = false; scene.add(dustM);
  const rainbow = makeRainbow(); rainbow.position.set(30, -12, -260); rainbow.rotation.y = 0.1; scene.add(rainbow);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.75; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.3, 0.5, 0.88); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new TornadoHUD(renderer, W, Hh, COMIC);
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  const SIT = { legR: [1.4, 0.12], legL: [1.4, 0.16], kneeR: 1.45, kneeL: 1.45, hipY: -0.4 };
  const SITY = FLOOR + 0.17; // hips on the bench seat
  const LICK = (t) => ({ armR: [0.75, 0.25, 0.2], elbowR: 2.05 + Math.sin(t * 6) * 0.08, armL: [0.1, 0.1, 0], head: [0.06 + Math.sin(t * 6) * 0.05, 0.15, 0.1] });
  const torCtr = (t) => { const p = torAt(t); return V3(p.x, 0, p.z); };
  // ripped-up objects: [obj, t0, start pos]
  const ripTrees = streetTrees.filter((s) => s.x > 11 && s.x < 33 && s.z > -13);
  const RIP = [...ripTrees.map((s, i) => ({ obj: s.tr, t0: T_TREES + i * 0.22, p0: V3(s.x, 0, s.z), spin: 1.2, tree: true })), { obj: busStop, t0: T_BLDG, p0: busStop.position.clone(), spin: 0.8 }, { obj: kiosk, t0: T_BLDG + 0.35, p0: kiosk.position.clone(), spin: 0.6 }, { obj: cars[3], t0: 35.9, p0: cars[3].position.clone(), spin: 1.0 }];
  function ripUpdate(t) {
    for (const R of RIP) { const u = (t - R.t0) / 3.2; if (u <= 0) { R.obj.position.copy(R.p0); R.obj.rotation.set(0, R.obj.rotation.y, 0); R.obj.visible = !(t > 38.8); if (R.tree) R.obj.userData.roots.visible = false; continue; }
      if (u >= 1 || t > 38.8) { R.obj.visible = false; continue; }
      const c = torCtr(t); const d0 = Math.hypot(R.p0.x - c.x, R.p0.z - c.z); const a0 = Math.atan2(R.p0.z - c.z, R.p0.x - c.x); const k = smooth(clamp(u * 1.6));
      const y = 32 * Math.pow(u, 1.4) + Math.sin(u * 9) * 0.5; const rr = lerp(d0, torRadius(y / TOR.H) + 2.5, k); const a = a0 + (u * u * 9 + u * 2) * R.spin;
      R.obj.visible = true; R.obj.position.set(c.x + Math.cos(a) * rr, y, c.z + Math.sin(a) * rr); R.obj.rotation.set(u * 7 * R.spin, a, u * 5 * R.spin); if (R.tree) R.obj.userData.roots.visible = true; }
  }

  function heroUpdate(t) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; const H = hero; H.group.visible = true; H.group.rotation.set(0, 0, 0);
    ice.visible = false; phone.visible = false; capHome.visible = true; let blinkOK = true; ice.userData.scoop.visible = true;
    if (t < T_REW) { // hook: ice cream → sees the tornado → runs
      place(H, HX, 0, HZ, 0); ice.visible = t < 1.5; p = LICK(t); f = { eyes: 'happy', mouth: Math.sin(t * 6) > 0 ? 'open' : 'smile' };
      if (t > 1.05) { const k = smooth(seg(t, 1.05, 1.4)); p = { ...LICK(t), spine: [0, -0.55 * k, 0], head: [0.05, -1.25 * k, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'up' }; }
      if (t > 1.45) { const k = smooth(seg(t, 1.45, 1.6)); p = { armR: [lerp(0.75, 0.5, k), 0.5, 0], elbowR: lerp(2.0, 1.2, k), armL: [0.4 * k, 0.5 * k, 0], elbowL: 1.0 * k, spine: [0, -0.55 * (1 - k), 0], head: [0, -1.25 * (1 - k), 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = false; }
      if (t > T_TOR - 0.05) { const sh = Math.sin(t * 40) * 0.03; p = { armR: [0.9, 0.9, 0], elbowR: 1.9, armL: [0.9, 0.9, 0], elbowL: 1.9, spine: [-0.1, 0, sh], head: [-0.12, sh * 2, 0], kneeR: 0.15, kneeL: 0.15, hipY: -0.03 }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      if (t > T_RUN) { const u = t - T_RUN; place(H, HX + 4.5 * u * u + 1.5 * u, Math.abs(Math.sin(t * 15)) * 0.07, HZ + 0.4 * u, lerp(0, Math.PI / 2, smooth(seg(t, T_RUN, T_RUN + 0.2)))); p = { ...walkPose(t * 15, 0.8, 1), head: [-0.2, -0.9, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
    } else if (t < T_SCARY) { // calm → storm signs
      const wu = seg(t, 3.15, 4.45); const walking = t < 4.45; place(H, lerp(-16.6, HX, smooth(wu)), 0, HZ, walking ? 1.0 : lerp(1.0, 0, smooth(seg(t, 4.45, 4.75))));
      ice.visible = true; ice.userData.scoop.visible = t < T_SCOOP; p = walking ? { ...walkPose(t * 9, 0.42), ...LICK(t) } : LICK(t); f = { eyes: 'happy', mouth: Math.sin(t * 6) > 0 ? 'open' : 'smile' };
      if (walking) p = { ...walkPose(t * 9, 0.42), armR: LICK(t).armR, elbowR: LICK(t).elbowR, head: [0.05, -0.4, 0] };
      if (t > T_SKY + 0.15) { const k = smooth(seg(t, T_SKY + 0.15, 4.6)); p = { ...LICK(t), elbowR: 1.6, armR: [0.6, 0.25, 0.2], head: [-0.55 * k, 0, 0.1 * k] }; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
      if (t > T_WIND - 0.05) { const sh = Math.sin(t * 30) * 0.04; p = { armR: [0.7, 0.3, 0.2], elbowR: 1.7, armL: [2.4, 0.3, 0], elbowL: 1.8, spine: [0.15 + sh, 0, -0.15], head: [-0.1, 0.3, -0.1], legL: [-0.2, 0.25], legR: [0.15, 0.1], kneeR: 0.2 }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; capHome.visible = t < T_CAP; blinkOK = false; }
      if (t > T_SCOOP) { p.armR = [0.95, 0.4, 0.2]; p.elbowR = 1.2; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; capHome.visible = false; }
      if (t > T_DUST) { const sh = Math.sin(t * 30) * 0.04; p = { armR: [1.7, 0.4, 0], elbowR: 2.2, armL: [1.7, 0.4, 0], elbowL: 2.2, spine: [0.3 + sh, 0.2, -0.1], head: [0.3, 0.3, 0], legL: [-0.25, 0.25], legR: [0.2, 0.1], kneeR: 0.25 }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; ice.visible = true; }
      if (t > T_PAPER) { const fl = Math.sin(t * 18); p = { armR: [2.3 + fl * 0.4, 0.5, 0], elbowR: 1.2 + fl * 0.5, armL: [2.3 - fl * 0.4, 0.5, 0], elbowL: 1.2 - fl * 0.5, spine: [-0.1, 0, fl * 0.06], head: [-0.15, fl * 0.2, 0], legL: [0.3 * fl, 0.2], legR: [-0.3 * fl, 0.1], kneeL: 0.3, kneeR: 0.3 }; ice.visible = false; }
    } else if (t < T_STEP1) { // watching the tornado on the horizon
      capHome.visible = false; place(H, HX, 0, HZ, Math.PI + 0.55); p = { head: [-0.1, -0.3, 0], armR: [0.15, 0.15, 0], armL: [0.15, 0.15, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' };
      if (t > 10.36) { const k = smooth(seg(t, 10.36, 10.65)); H.group.rotation.y = lerp(Math.PI + 0.55, 0.15, k); p = { armR: [0.5 * k, 0.75 * k, 0], elbowR: 1.6 * k, armL: [0.5 * k, 0.75 * k, 0], elbowL: 1.6 * k, head: [0, 0, 0.2 * k], spine: [0, 0, 0] }; f = { eyes: 'half', mouth: 'wavy', brow: 'worried' }; if (t > 11.2) f = { eyes: 'open', mouth: 'flat', brow: 'up' }; }
      if (t > T_MEANS) { p = { armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0], head: [0, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; if (t > T_ATYOU) f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false; }
    } else if (t < T_TRY) { // step 1: look around, point
      capHome.visible = false; place(H, HX, 0, HZ, 0); p = { armR: [0.2, 0.1, 0], armL: [0.2, 0.1, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'angry' };
      if (t > T_LOOK - 0.1 && t < 16.3) { const sw = Math.sin((t - T_LOOK) * 3.2); p = { armR: [2.1, 0.35, -0.3], elbowR: 2.3, armL: [0.2, 0.1, 0], head: [0, sw * 0.9, 0], spine: [0, sw * 0.3, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
      if (t > 16.3) { p = { armR: [0.3, 0.2, 0], armL: [1.4, 0.3, -0.5], elbowL: 2.2, head: [0.05, 0.3, 0.1] }; f = { eyes: 'half', mouth: 'wavy', brow: 'worried' }; }
      if (t > 17.2) { const k = smooth(seg(t, 17.2, 17.5)); p = { armL: [1.4 * k, 1.1 * k, 0], elbowL: 0.1, armR: [0.2, 0.1, 0], head: [0, 0.8 * k, 0], spine: [0, 0.35 * k, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'up' }; }
      if (t > 18.5) { const k = smooth(seg(t, 18.5, 18.75)); p = { armR: [1.4 * k, 1.1 * k, 0], elbowR: 0.1, armL: [0.2, 0.1, 0], head: [0, -0.8 * k, 0], spine: [0, -0.35 * k, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'up' }; }
    } else if (gagMode(t)) { // the silly idea: running from the tornado
      capHome.visible = false; blinkOK = false;
      if (t < T_LIFT) { const hx = gagHeroX(t); place(H, hx, Math.abs(Math.sin(t * 15)) * 0.08, HZ, Math.PI / 2 - 0.25); p = { ...walkPose(t * 15, 0.8, 1), head: [-0.2, -0.7, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      else { const c = torCtr(t); const u = t - T_LIFT; const y = 13 * smooth(seg(t, T_LIFT, T_LIFT + 2.6)) + Math.sin(u * 4) * 0.4; const d0 = Math.hypot(gagHeroX(T_LIFT) - c.x, HZ - c.z), a0 = Math.atan2(HZ - c.z, gagHeroX(T_LIFT) - c.x);
        const rr = lerp(d0, torRadius(y / TOR.H) + 2.2, smooth(seg(t, T_LIFT, T_LIFT + 0.8))); const a = Math.PI / 2 + (a0 - Math.PI / 2) * Math.exp(-u * 2) + 1.0 * Math.sin(u * 2.4); H.group.position.set(c.x + Math.cos(a) * rr, y, c.z + Math.sin(a) * rr); H.group.rotation.set(u * 3.0, -a + Math.PI, u * 2.2);
        p = { armR: [2.6, 0.6, 0], elbowR: 0.4 + Math.sin(t * 12) * 0.3, armL: [2.6, 0.6, 0], elbowL: 0.4 + Math.cos(t * 12) * 0.3, legR: [0.6 + Math.sin(t * 10) * 0.4, 0.3], legL: [-0.3 + Math.cos(t * 10) * 0.4, 0.3], kneeR: 0.6, kneeL: 0.9 }; f = { eyes: u > 0.8 ? 'dizzy' : 'wide', mouth: 'scream', brow: 'up' }; }
    } else if (t < T_DOWN + 0.2) { // run into the metro pavilion
      capHome.visible = false; const u = seg(t, T_STEP2, T_DOWN + 0.05); const x = lerp(-10.2, -5.95, u), z = lerp(HZ - 0.2, ESC.zA + 0.62 + 0.25, u); place(H, x, Math.abs(Math.sin(t * 14)) * 0.07, z, Math.atan2(-5.95 + 10.2, ESC.zA + 0.62 + 0.25 - HZ + 0.2) + 0.25); p = { ...walkPose(t * 14, 0.7, 1), head: [-0.1, 0.4, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; blinkOK = false;
    } else if (t < T_BOTTOM + 0.3) { // jump on the handrail and slide down
      capHome.visible = false; const zr = ESC.zA + ESC.w / 2 + 0.06; const zs = zr + 0.13;
      if (t < T_SLIDE) { const k = smooth(seg(t, T_DOWN + 0.2, T_SLIDE)); const x = lerp(-5.95, -5.0, k); H.group.position.set(x, lerp(0, railY(-5.0) - 0.36, k) + Math.sin(k * Math.PI) * 0.35, lerp(zr + 0.25, zs, k)); H.group.rotation.set(0, lerp(1.0, 0.15, k), 0); p = { ...SIT, armR: [2.2 * (1 - k), 0.4, 0], armL: [2.2 * (1 - k), 0.4, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      else if (t < T_BOTTOM) { const u = easeIn(seg(t, T_SLIDE, T_BOTTOM)) * 0.55 + seg(t, T_SLIDE, T_BOTTOM) * 0.45; const x = lerp(-5.0, 8.4, u); H.group.position.set(x, railY(x) - 0.36, zs); H.group.rotation.set(0, 0.15, -0.28);
        p = { ...SIT, legR: [1.1, 0.18], legL: [1.25, 0.22], kneeR: 0.9, kneeL: 1.1, armR: [2.8, 0.5, 0], elbowR: 0.2, armL: [2.8, 0.5, 0], elbowL: 0.2, spine: [-0.15, 0, 0.12], head: [-0.15, 0, 0.1] }; f = { eyes: 'happy', mouth: 'scream', brow: 'up' }; blinkOK = false; }
      else { const k = seg(t, T_BOTTOM, T_BOTTOM + 0.3); const x = lerp(8.4, 9.9, k); H.group.position.set(x, lerp(railY(8.4) - 0.36, FLOOR, easeIn(k)) + Math.sin(k * Math.PI) * 0.3, lerp(zs, ESC.zA + 0.62, k)); H.group.rotation.set(0, lerp(0.15, Math.PI / 2, k), 0); p = { ...SIT, armR: [2.0, 0.5, 0], armL: [2.0, 0.5, 0], legR: [lerp(1.4, 0.3, k), 0.12], legL: [lerp(1.4, 0.3, k), 0.12], kneeR: lerp(1.45, 0.3, k), kneeL: lerp(1.45, 0.3, k), hipY: lerp(-0.4, -0.05, k) }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (t < T_SIT) { // run along the platform away from the entrance, then to the bench
      capHome.visible = false; const zp = ESC.zA + 0.62;
      if (t < 28.2) { const u = seg(t, T_BOTTOM + 0.3, 28.2); const x = lerp(9.9, 23.3, smooth(u)); place(H, x, Math.abs(Math.sin(t * 14)) * 0.07, zp, Math.PI / 2 - 0.35); H.group.position.y += FLOOR; p = { ...walkPose(t * 14, 0.75, 1), head: [-0.1, -0.5, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; blinkOK = false; }
      else if (t < 28.95) { place(H, 23.3, FLOOR, zp, 0.2); const k = seg(t, 28.2, 28.95); p = { spine: [0.35, 0, 0], armR: [0.4, 0.1, 0], elbowR: 0.4, armL: [0.4, 0.1, 0], elbowL: 0.4, kneeR: 0.3, kneeL: 0.3, hipY: -0.05, head: [-0.3, 0, 0] }; f = { eyes: 'closed', mouth: Math.sin(t * 16) > 0 ? 'open' : 'o' }; blinkOK = false; }
      else { const u = seg(t, 28.95, T_SIT - 0.1); const x = lerp(23.3, HB, u), z = lerp(zp, BZ + 0.35, u); place(H, x, FLOOR, z, lerp(2.4, Math.PI, u)); p = walkPose(t * 9, 0.4); if (u >= 1) { place(H, HB, SITY, BZ + 0.33, 0); p = SIT; } f = { eyes: 'open', mouth: 'smile' }; }
    } else if (t < E1) { // bench: pose, phone, subscribe, tornado above, sleep, notification
      capHome.visible = false; place(H, HB, SITY, BZ + 0.33, 0); const k = smooth(seg(t, T_SIT, T_SIT + 0.25));
      p = { ...SIT, spine: [-0.08, 0, 0], armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], hipY: lerp(-0.1, -0.4, k) }; f = { eyes: 'happy', mouth: 'smile' };
      if (t > 29.7) { const k2 = smooth(seg(t, 29.7, T_POSE)); p = { ...SIT, legR: [1.4, 0.05], legL: [1.75, -0.2], kneeL: 1.05, armR: [lerp(0.3, -0.35, k2), lerp(0.2, 1.2, k2), 0], elbowR: 0.35 * k2, armL: [lerp(0.3, -0.35, k2), lerp(0.2, 1.2, k2), 0], elbowL: 0.35 * k2, spine: [-0.16, 0, 0], head: [-0.1, 0, 0.14] }; f = { eyes: 'happy', mouth: 'grin' }; }
      if (t > T_PHONE) { const k3 = smooth(seg(t, T_PHONE, T_PHONE + 0.3)); phone.visible = t > T_PHONE + 0.15; p = { ...SIT, armR: [lerp(0.5, 1.05, k3), 0.12, 0.25], elbowR: lerp(0.6, 1.55, k3), armL: [0.75, 0.3, 0.3], elbowL: 1.4, spine: [0.05, 0, 0], head: [0.28, 0, 0] }; f = { eyes: 'open', mouth: 'smile' };
        if (t > T_TAP - 0.1 && t < T_TAP + 0.3) { const tap = Math.sin(seg(t, T_TAP - 0.1, T_TAP + 0.3) * Math.PI); p.elbowL = 1.4 + tap * 0.3; f = { eyes: 'happy', mouth: 'grin' }; }
        if (t > T_TAP + 0.3 && t < 33.0) f = { eyes: 'happy', mouth: 'grin' }; }
      if (t > 33.0 && t < T_20) { const sc = Math.sin(t * 2.2); p = { ...SIT, armR: [1.05, 0.12, 0.25], elbowR: 1.55, armL: [0.75, 0.3, 0.3], elbowL: 1.4 + Math.max(0, sc) * 0.2, head: [0.26, 0.1 * sc, 0] }; phone.visible = true; f = { eyes: 'open', mouth: 'smile' };
        if (t > T_SAFE - 0.1) { p = { ...SIT, armR: [1.05, 0.12, 0.25], elbowR: 1.55, armL: [1.3, 0.5, 0], elbowL: 1.4, head: [0, 0, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; } }
      if (t >= T_20) { // dozing → buzz → read
        phone.visible = true; const nod = Math.sin(t * 1.8) * 0.05; p = { ...SIT, spine: [-0.18, 0, 0.12], armR: [0.55, 0.12, 0.25], elbowR: 1.0, armL: [0.4, 0.3, 0.3], elbowL: 1.0, head: [0.25 + nod, 0.1, 0.35] }; f = { eyes: 'closed', mouth: Math.sin(t * 2.5) > 0 ? 'o' : 'blow' }; blinkOK = false;
        if (t > T_BUZZ + 0.15) { const k4 = smooth(seg(t, T_BUZZ + 0.15, T_BUZZ + 0.5)); p = { ...SIT, armR: [lerp(0.55, 1.05, k4), 0.12, 0.25], elbowR: lerp(1.0, 1.55, k4), armL: [0.75, 0.3, 0.3], elbowL: 1.4, spine: [0.04, 0, 0], head: [0.28, 0, 0] }; f = { eyes: t < 40.5 ? 'wide' : 'open', mouth: 'o', brow: 'up' }; }
        if (t > 41.4) { p.armL = [1.3, 0.5, 0]; p.elbowL = 1.4; p.head = [0.05, 0, 0.1]; f = { eyes: 'happy', mouth: 'grin' }; }
        if (t > E0) { const k5 = smooth(seg(t, E0, E1)); p = { ...SIT, hipY: lerp(-0.4, -0.1, k5), legR: [1.4 * (1 - k5), 0.1], legL: [1.4 * (1 - k5), 0.1], kneeR: 1.45 * (1 - k5), kneeL: 1.45 * (1 - k5), armR: [0.5, 0.2, 0], armL: [0.5, 0.2, 0] }; H.group.position.y = lerp(SITY, FLOOR, k5); f = { eyes: 'open', mouth: 'smile' }; } }
    } else if (t < T_STREET) { // run to the escalator, ride up (fast-forward), step off
      capHome.visible = false; phone.visible = false; const [x, y, z, ry] = exitPos(t); place(H, x, y, z, ry);
      if (t < E2) { p = { ...walkPose(t * 11, 0.6, 1), head: [-0.05, 0.3, 0] }; H.group.position.y += Math.abs(Math.sin(t * 11)) * 0.05; f = { eyes: 'open', mouth: 'grin', brow: 'up' }; blinkOK = false; }
      else if (t < E3) { p = walkPose(t * 7, 0.35); f = { eyes: 'open', mouth: 'smile' }; }
      else if (t < E4) { p = { armR: [0.5, 0.3, 0], elbowR: 1.2, armL: [0.5, 0.3, 0], elbowL: 1.2, spine: [0.15, 0, 0], head: [-0.1, Math.sin(t * 3) * 0.4, 0], kneeR: 0.15, kneeL: 0.15, hipY: -0.03 }; f = { eyes: 'half', mouth: 'flat', brow: 'worried' }; }
      else { p = { ...walkPose(t * 6, 0.3), spine: [0.2, 0, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
    } else { // outside: tiptoe out, then celebrate
      capHome.visible = false; const u = seg(t, T_STREET, T_CEL); const x = lerp(-6.3, -5.6, u), z = lerp(-1.2, 0.9, u); place(H, x, 0, z, lerp(-0.4, 0.1, u)); p = { ...walkPose(t * 6, 0.3), spine: [0.2, 0, 0], head: [-0.05, Math.sin(t * 4) * 0.7, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' };
      if (t > T_CEL) { const j = Math.abs(Math.sin((t - T_CEL) * 4.2)); const on = t < 46.3; place(H, -5.6, on ? j * 0.45 : 0, 0.9, 0); p = { armR: [2.8, 0.55, 0], elbowR: 0.2 + j * 0.3, armL: [2.8, 0.55, 0], elbowL: 0.2 + j * 0.3, legR: [0.3 * j, 0.15], legL: [0.3 * j, 0.15], kneeR: 0.5 * j, kneeL: 0.5 * j, head: [-0.15, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; blinkOK = false;
        if (!on) { p = { armR: [1.35, 0.35, 0], elbowR: 1.45, armL: [2.7, 0.5, 0], elbowL: 0.25, head: [0, 0, 0.12], spine: [0, 0, 0.05] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; blinkOK = true; } }
    }
    hero.hair.children.forEach((c, i) => (c.visible = !capHome.visible || (i > 0 && i < hero.hair.children.length - 4))); hero.hair.scale.set(1, capHome.visible ? 0.8 : 1, 1);
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' };
    H.pose(p); H.setFace(f);
  }
  function npcUpdate(t) {
    const show = t > 24.5 && t < T_STREET; gran.group.visible = man.group.visible = show; npcPaper.visible = show;
    place(gran, BENCH[0] - 0.35, SITY - 0.02, BZ + 0.33, 0.15); gran.pose({ ...SIT, armR: [0.8, 0.1, 0.4], elbowR: 1.5, armL: [0.8, 0.1, -0.4], elbowL: 1.5, head: [0.2 + Math.sin(t * 2) * 0.03, Math.sin(t * 0.7) * 0.2, 0] });
    gran.setFace({ eyes: blink(t, 1.7) ? 'closed' : t > 33.5 && t < 36.5 ? 'wide' : 'half', mouth: 'smile', brow: null });
    place(man, BENCH[0] + 0.4, SITY, BZ + 0.33, -0.1); man.pose({ ...SIT, armR: [1.2, 0.35, 0], elbowR: 1.4, armL: [1.2, 0.35, 0], elbowL: 1.4, head: [0.1, 0, 0] }); man.setFace({ eyes: blink(t, 2.4) ? 'closed' : 'open', mouth: t > 33.5 && t < 36 ? 'o' : 'flat', brow: t > 33.5 && t < 36 ? 'up' : 'flat' });
    man.group.updateMatrixWorld(true); man.hands[0].getWorldPosition(tmp); const tmp2 = V3(); man.hands[1].getWorldPosition(tmp2); npcPaper.position.copy(tmp).add(tmp2).multiplyScalar(0.5).add(V3(0, 0.12, 0.05)); npcPaper.rotation.set(-0.15, 0, 0);
  }
  // phone screen (channel page)
  function drawPhone(t) {
    const c = phoneTex.userData.c, g = c.getContext('2d'); const W = c.width, H = c.height; g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    if (t > T_NOTE - 0.3 && t < T_OUT) { g.fillStyle = '#1a2a4a'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffd21f'; g.beginPath(); g.roundRect(10, 60, W - 20, 90, 14); g.fill(); g.fillStyle = '#111'; g.font = '800 18px Mont'; g.textAlign = 'center'; g.fillText('ОПАСНОСТЬ', W / 2, 98); g.fillText('МИНОВАЛА', W / 2, 122); phoneTex.needsUpdate = true; return; }
    g.fillStyle = '#e8302a'; g.fillRect(0, 0, W, 70); g.fillStyle = '#ffb21f'; g.beginPath(); g.arc(W / 2, 80, 30, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = '800 30px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Д', W / 2, 82);
    g.font = '800 22px Mont'; g.fillText('ДОКМАН', W / 2, 135); const sub = t > T_TAP; g.fillStyle = sub ? '#bdbdbd' : '#e8302a'; g.beginPath(); g.roundRect(18, 160, W - 36, 36, 18); g.fill(); g.fillStyle = '#fff'; g.font = '800 14px Mont'; g.fillText(sub ? 'ВЫ ПОДПИСАНЫ' : 'ПОДПИСАТЬСЯ', W / 2, 179);
    for (let i = 0; i < 2; i++) { g.fillStyle = '#d8d8d8'; g.fillRect(14, 210 + i * 44, W - 28, 36); } phoneTex.needsUpdate = true;
  }

  if (COMIC) { // comic look: toon materials (3 bands) + ink outlines + halftone/paper post
    const grad = new THREE.DataTexture(new Uint8Array([80, 80, 80, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1); grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
    const ink = new THREE.MeshBasicMaterial({ color: 0x141414, side: THREE.BackSide, fog: false });
    ink.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0); vec3 nrm = normalize(normalMatrix * normal); mvPosition.xyz += nrm * (0.0045 * -mvPosition.z); gl_Position = projectionMatrix * mvPosition;'); };
    const defOBC = THREE.Material.prototype.onBeforeCompile; const cache = new Map(); const faces = new Set(people.map((p) => p.faceMesh)); const hulls = [];
    scene.traverse((o) => { if (!o.isMesh || faces.has(o)) return; const m = o.material; if (Array.isArray(m) || !m || m.isShaderMaterial || m.onBeforeCompile !== defOBC || !(m.isMeshStandardMaterial || m.isMeshPhongMaterial || m.isMeshLambertMaterial)) return;
      let n = cache.get(m); if (!n) { const c = m.color.clone(); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, Math.min(1, hsl.s * 1.3), hsl.l);
        n = new THREE.MeshToonMaterial({ color: c, map: m.map === hero.clayTone ? null : m.map, gradientMap: grad, transparent: m.transparent, opacity: m.opacity, side: m.side, vertexColors: m.vertexColors, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, alphaTest: m.alphaTest, depthWrite: m.depthWrite, alphaMap: m.alphaMap }); cache.set(m, n); }
      o.material = n; const t = o.geometry.type; if (!o.isInstancedMesh && !m.transparent && t !== 'PlaneGeometry' && t !== 'ShapeGeometry' && o.geometry.attributes.normal) hulls.push(o); });
    for (const o of hulls) { const h = new THREE.Mesh(o.geometry, ink); h.castShadow = false; h.receiveShadow = false; o.add(h); }
    bloom.enabled = false; renderer.toneMapping = THREE.NoToneMapping;
    const half = new ShaderPass({ uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(W, Hh) } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 res; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
        void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); vec2 p = vUv * res; mat2 r = mat2(0.707,-0.707,0.707,0.707); vec2 q = r * p / (9.0 * res.x / 1080.0); vec2 f = fract(q) - 0.5;
          float dr = clamp((0.6 - l) * 1.3, 0.0, 0.75); float d = smoothstep(dr, dr - 0.08, length(f)); c = mix(c, c * 0.35, d * step(0.02, dr));
          c = floor(c * 6.0 + 0.5) / 6.0 * 0.5 + c * 0.5; c = mix(vec3(dot(c, vec3(0.333))), c, 1.35); c = c * 1.1 + 0.015; c *= mix(0.94, 1.0, h(floor(p / 2.0))); c *= vec3(1.02, 1.0, 0.93); gl_FragColor = vec4(c, 1.0); }` });
    composer.addPass(half); }

  return {
    render(t) {
      const PT0 = performance.now(); const ts = stateT(t);
      const st = stormK(ts), wk = windK(ts); const street = DBG ? !QS.get('cut') : streetMode(t);
      const [, cpos, ctgt] = camAt(t); const underground = !street;
      TU.time.value = t; skyMat.uniforms.time.value = t; skyMat.uniforms.storm.value = st; skyMat.uniforms.clear.value = smooth(seg(ts, 43.5, 46));
      // ---- sky + lights ----
      const calm = new THREE.Color(0x5aa0e8), dark = new THREE.Color(0x2a3430); skyMat.uniforms.top.value.copy(calm).lerp(dark, st); skyMat.uniforms.hor.value.setHex(0xdcecf8).lerp(new THREE.Color(0x7a8a80), st);
      scene.fog.color.setHex(0xcfdde8).lerp(new THREE.Color(0x6a7470), st); scene.fog.near = lerp(90, 40, st); scene.fog.far = lerp(520, 330, st);
      sun.color.setHex(0xfff0dc).lerp(new THREE.Color(0xb8c8c0), st); sun.intensity = lerp(2.5, 0.75, st); hemi.intensity = lerp(1.0, 0.75, st); hemi.color.setHex(0xe6f0ff).lerp(new THREE.Color(0x9aa8a0), st);
      { const tg = V3(ctgt[0], Math.max(ctgt[1], -14), ctgt[2]); if (tg.distanceTo(V3(...cpos)) > 60) tg.copy(V3(...cpos)).lerp(tg, 60 / tg.distanceTo(V3(...cpos))); sun.target.position.copy(tg); sun.position.copy(tg).add(V3(-14, 26, 20)); }
      frontFill.intensity = underground ? 0.55 : 0.1;
      const stOn = ts > 24.3 && ts < T_STREET ? 1 : 0; stL.forEach((l, i) => (l.intensity = stOn * (2.6 + Math.sin(t * 9 + i) * 0.05 * (ts > T_RAGE && ts < 38 ? 3 : 0)))); escL.forEach((l) => (l.intensity = stOn * 1.8));
      FRONT.visible = street; AFTER.visible = ts > T_STREET - 0.3; METRO.visible = !gagMode(t) || !street; rainbow.visible = ts > 44.0; rainbow.children.forEach((m) => (m.material.opacity = 0.42 * smooth(seg(ts, 44.0, 46.0))));
      // lightning
      const BOLTS = [0.45, 9.05, 13.1, 17.0, 21.2]; let fl = 0; bolt.visible = false; for (const b of BOLTS) if (ts > b && ts < b + 0.12) { bolt.visible = street; fl = 0.35 * (1 - (ts - b) / 0.12); bolt.position.set(b < 1 ? HX + 18 : b < 14 ? -60 : b < 18 ? 30 : gagTorX(ts) + 25, 92, b < 1 ? -140 : -200); }
      // ---- tornado ----
      { const P = torAt(ts); tor.position.set(P.x, 0, P.z); TU.alpha.value = P.a; tor.visible = P.a > 0.01; TU.light.value = lerp(1.0, 0.8, st);
        const dist = Math.hypot(cpos[0] - P.x, cpos[2] - P.z); TU.haze.value = clamp((dist - 60) / 500) * 0.55; TU.fogCol.value.copy(scene.fog.color);
        // debris orbiting the funnel
        let n = 0; if (tor.visible) for (let i = 0; i < 260; i++) { const ph = hash(i * 3.1); const hh = ((ph + t * (0.05 + hash(i) * 0.06)) % 1); const y = hh * hh * 55; const r = torRadius(y / TOR.H) * (1.05 + hash(i * 7) * 0.6); const a = i * 2.39 + t * (1.8 - hh * 0.8);
          m4.compose(V3(P.x + Math.cos(a) * r, y + 0.3, P.z + Math.sin(a) * r), qq.setFromEuler(eu.set(t * 3 + i, t * 2 + i * 0.5, i)), V3(1, 1, 1).multiplyScalar(0.6 + hash(i * 5) * 1.6)); debris.setMatrixAt(n++, m4); }
        debris.count = n; debris.instanceMatrix.needsUpdate = true; debris.visible = n > 0; }
      ripUpdate(ts);
      // flying car in the hook
      carFly.visible = ts > 1.9 && ts < T_REW; if (carFly.visible) { const u = seg(ts, 1.9, T_REW); carFly.position.set(lerp(HX - 26, HX + 20, u), 3 + Math.sin(u * Math.PI) * 9, -32); carFly.rotation.set(u * 7, u * 2, u * 5); }
      // wind on trees + lamps
      for (const s of streetTrees) { const gust = 0.5 + 0.5 * Math.sin(t * 2.3 + s.ph) * Math.sin(t * 0.9 + s.ph * 2); const bend = wk * (0.12 + 0.12 * gust) + Math.sin(t * 7 + s.ph) * 0.03 * wk; s.tr.userData.crown.rotation.set(0, 0, -bend); s.tr.userData.crown.position.x = bend * s.h * 0.15; }
      bins.forEach((b, i) => { const tip = i === 0 ? smooth(seg(ts, T_TRASH, T_TRASH + 0.35)) * (ts < 40 ? 1 : 0) : 0; b.rotation.set(0, 0, -tip * 1.45); b.position.y = tip * 0.25; });
      // ---- characters ----
      heroUpdate(ts); npcUpdate(ts);
      // falling ice cream (hook) / flying scoop / flying cap
      iceFall.visible = ts > 1.5 && ts < T_REW; if (iceFall.visible) { const u = ts - 1.5; iceFall.position.set(HX - 0.35 + u * 0.2, Math.max(0.06, 0.95 - 4.9 * u * u), HZ + 0.3 + u * 0.3); iceFall.rotation.set(u * 9, 0, u * 6); }
      scoopFly.visible = ts > T_SCOOP && ts < T_SCOOP + 1.2; if (scoopFly.visible) { const u = ts - T_SCOOP; scoopFly.position.set(HX - 0.3 + u * 7, 1.15 + u * 1.5 - 1.2 * u * u, HZ + 0.25); scoopFly.rotation.set(u * 6, u * 4, 0); }
      capFly.visible = ts > T_CAP && ts < T_CAP + 1.6 && street; if (capFly.visible) { const u = ts - T_CAP; capFly.position.set(HX + u * 6.5, 1.75 + u * 2.5 - 0.5 * u * u, HZ - u * 0.6); capFly.rotation.set(u * 5, u * 3, u * 7); }
      // newspaper slap
      paper.visible = ts > T_PAPER - 0.35 && ts < T_SCARY && street; if (paper.visible) { if (ts < T_PAPER) { const u = seg(ts, T_PAPER - 0.35, T_PAPER); paper.position.set(lerp(HX - 4, HX, u), lerp(2.2, 1.5, u), HZ + 0.35); paper.rotation.set(0, lerp(1.2, 0, u), u * 6); } else { hero.group.updateMatrixWorld(true); hero.head.localToWorld(paper.position.set(0, 0.3, 0.36)); paper.position.x += Math.sin(t * 30) * 0.01; paper.rotation.set(0, 0, Math.sin(t * 25) * 0.08); } }
      // phone screen
      if (phone.visible) drawPhone(ts);
      // escalators
      escA.userData.update(t * 0.7 + (ts > E3 && ts < T_STREET ? (exitPos(ts)[0] - 9.0) / 0.781 : 0)); escB.userData.update(-t * 0.7);
      torches.forEach((l) => (l.userData.glow.material.emissiveIntensity = stOn * 1.4)); hangs.forEach((l, i) => { l.userData.glow.material.emissiveIntensity = stOn * 1.6; l.rotation.z = ts > T_RAGE && ts < 38.5 ? Math.sin(t * 5 + i) * 0.06 : 0; });
      { const m = Math.floor(lerp(0, 20, smooth(seg(ts, T_20 + 0.2, 40.1)))); clock.userData.draw(ts < T_20 ? '12:' + String(5 + Math.floor((ts - 24) / 4) % 50).padStart(2, '0') : '12:' + String(9 + m).padStart(2, '0')); }
      // ---- particles: dust puffs (street wind + tornado base + ceiling dust) ----
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        if (tor.visible && TU.alpha.value > 0.05) { const P = torAt(ts); const near = Math.hypot(cpos[0] - P.x, cpos[2] - P.z) < 40; for (let i = 0; i < 34; i++) { const a = i * 2.39 + t * (1.2 + hash(i) * 0.6); const r = (near ? 4.5 : 5) + hash(i * 3) * (near ? 5 : 10); const y = (near ? 0.6 : 1.5) + hash(i * 5) * (near ? 3.5 : 7); put(V3(P.x + Math.cos(a) * r, y, P.z + Math.sin(a) * r), (near ? 4 : 9) + hash(i * 7) * (near ? 4 : 9), 0x7a6a58, (near ? 0.4 : 0.55) * TU.alpha.value); } }
        if (street && ((ts > T_DUST - 0.2 && ts < T_SCARY) || ts < T_REW || gagMode(ts))) { const cx = ctgt[0], cz = gagMode(ts) ? HZ : HZ - 1; const k = ts < T_REW ? 0.8 : gagMode(ts) ? 0.7 : smooth(seg(ts, T_DUST - 0.2, T_DUST + 0.3));
          for (let i = 0; i < 26; i++) { const u = (t * 0.45 + hash(i)) % 1; put(V3(cx - 9 + u * 18, 0.3 + hash(i * 3) * 1.6 + u * 0.8, cz - 4 + hash(i * 5) * 7), 1.5 + hash(i * 7) * 2.5, 0xb8a888, 0.5 * k * Math.sin(u * Math.PI)); } }
        if (!street && ts > T_RAGE && ts < 38.4) for (let i = 0; i < 10; i++) { const u = (t * 0.6 + hash(i)) % 1; put(V3(15 + hash(i * 3) * 14, -7.4 - u * 4, -0.4 - hash(i * 5) * 2.5), 0.4 + u * 0.6, 0xd8ccb8, 0.5 * Math.sin(u * Math.PI)); }
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      // leaves / papers / cans (street wind)
      { const on = street && (ts < T_REW || (ts > T_WIND && ts < 19.3) || gagMode(ts)); const k = ts < T_REW ? 1 : gagMode(ts) ? 1 : ts > T_WIND ? smooth(seg(ts, T_WIND, T_TRASH + 0.4)) * (ts > T_SCARY ? 0.6 : 1) : 0; const cx = ctgt[0], cy = Math.max(1.5, Math.min(ctgt[1], 6));
        let n = 0, np = 0; if (on) { for (let i = 0; i < 160; i++) { if (hash(i * 9) > k) continue; const u = (t * (0.35 + hash(i) * 0.25) + hash(i * 3)) % 1; const x = cx - 12 + u * 24, y = 0.15 + hash(i * 5) * cy * 1.4 + Math.sin(t * 3 + i) * 0.4, z = HZ - 6 + hash(i * 7) * 10;
            m4.compose(V3(x, y, z), qq.setFromEuler(eu.set(t * 5 + i, t * 3 + i * 2, i)), V3(1.3, 1.3, 1.3)); leaves.setMatrixAt(n++, m4); }
          for (let i = 0; i < 40; i++) { if (hash(i * 13) > k * (ts > T_TRASH || ts < T_REW || gagMode(ts) ? 1 : 0)) continue; const u = (t * (0.3 + hash(i) * 0.2) + hash(i * 3)) % 1; m4.compose(V3(cx - 12 + u * 24, 0.2 + hash(i * 5) * 3 + Math.sin(t * 2 + i) * 0.5, HZ - 5 + hash(i * 7) * 9), qq.setFromEuler(eu.set(t * 4 + i, t * 2 + i, t + i)), V3(1, 1, 1)); papers.setMatrixAt(np++, m4); } }
        leaves.count = n; leaves.instanceMatrix.needsUpdate = true; leaves.visible = n > 0; papers.count = np; papers.instanceMatrix.needsUpdate = true; papers.visible = np > 0;
        cans.forEach((c, i) => { const vis = street && ts > T_TRASH && ts < T_SCARY; c.visible = vis; if (vis) { const u = ts - T_TRASH - i * 0.1; c.position.set(HX - 3.5 + i * 0.7 + u * (3 + i), 0.045 + Math.abs(Math.sin(u * 7 + i)) * 0.1, HZ - 0.6 + i * 0.35); c.rotation.set(Math.PI / 2, 0, -u * 12); } }); }
      // ---- grade ----
      grade.uniforms.time.value = t;
      const warm = underground ? 0.12 : 0; grade.uniforms.tint.value.set(1 - st * 0.08 + warm * 0.6, 1 + st * 0.01 + warm * 0.1, 1 - st * 0.04 - warm * 0.4);
      grade.uniforms.sat.value = street ? lerp(1.12, 0.9, st) : 1.08; grade.uniforms.contrast.value = lerp(1.06, 1.12, st);
      grade.uniforms.vhs.value = (t > T_REW - 0.02 && t < T_REW1) || (t > T_GREW && t < T_STEP2) ? 1 : t > E3 + 0.05 && t < E4 - 0.05 ? 0.45 : 0;
      const flp = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(ts - tt) / w) * a;
      grade.uniforms.flash.value = fl + flp(T_STEP1, 0.08, 0.25) + flp(T_STEP2, 0.08, 0.25) + flp(T_STEP3, 0.08, 0.25) + flp(T_TAP, 0.08, 0.2) + flp(T_CONG, 0.1, 0.3);
      grade.uniforms.flashCol.value.set(1, 1, 1);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.min(30, Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2])); const amp = 0.003 * d * (1 + wk * (street ? 1.5 : 0));
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.06 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1); if (fp.distanceTo(V3(...cp1)) > 40) fp.copy(V3(...cp1)).lerp(V3(...ct1), 40 / fp.distanceTo(V3(...cp1))); const a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (ts > T_TOR && ts < T_REW ? Math.sin(t * 47) * 0.025 + Math.sin(t * 31) * 0.02 : 0) + (gagMode(ts) && ts > T_LIFT ? Math.sin(t * 43) * 0.05 : 0) + (!street && ts > T_RAGE && ts < 38.2 ? Math.sin(t * 37) * 0.025 * (1 + Math.sin(t * 3)) : 0) + (street && ts > T_WIND && ts < T_SCARY ? Math.sin(t * 41) * 0.008 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; cam.updateMatrixWorld(); }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.03) vel.setLength(0.03);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 4 || Math.abs(t - T_REW1) < 0.04 || Math.abs(t - T_STEP2) < 0.04) vel.set(0, 0);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-0.9);
      if (QS.get('noshadow')) sun.castShadow = false; if (QS.get('nobloom')) bloom.enabled = false;
      const PT1 = performance.now(); composer.render(); const PT2 = performance.now();
      hud.draw(t, cam, { ts, hero, tor: torAt(ts), street, escY, FLOOR, HX, HZ, ST, cars, houses, pav, pSign });
      if (QS.get('prof')) console.error('prof', t, (PT1 - PT0).toFixed(0), (PT2 - PT1).toFixed(0), renderer.info.render.calls, renderer.info.render.triangles);
    },
  };
}
