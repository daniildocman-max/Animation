// «Как выжить в лифте» — building in section with an elevator shaft, plasticine hero, 9:16, 30 fps. Times = voice-over times (audio/lift_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import { LiftHUD } from './lift_hud.js';
import { L, floorY, V3, sm, metal, box, cyl, shadowAll, makeBuilding, makeCabin, makeRopes, makeCoffee, makeBlob, makeShades, makeTie, makeCrowbar, makeFlashlight, makeSign, makePhone } from './lift_models.js';

export const DURATION = 43.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0;

// ---------- key times (voice) ----------
export const T = {
  SNAP: 0.22, LIFT: 0.34, FALL: 1.26, NO: 1.68, JUMP0: 2.18, CINE: 2.82, TRICK: 3.18, CJUMP: 3.5, CIMP: 3.62, ONLY: 3.76, KINO: 4.26,
  REAL: 4.64, TRY: 5.08, HOP: 5.52, SPEED: 6.7, HIT: 8.1, CEIL: 8.72, KO: 9.54,
  SAFE: 10.46, MODERN: 10.82, ROPES: 11.98, ALMOST: 13.28, NEVER: 13.62, FAIL: 14.16,
  BUT: 14.62, LUCK: 15.28, M1: 16.04, M2: 16.25, M3: 16.46, S1: 16.72, S2: 17.12, OUT: 17.5, NEED: 18.42,
  STEP1: 20.0, LIE: 20.54, FLOOR: 21.1, BODY: 21.74, EVEN: 22.04, LOAD: 23.14, HEAD: 24.18, HANDS: 24.54, NAPE: 26.24,
  STEP2: 26.7, IMPACT: 27.82, ALIVE: 28.38, TRYUP: 28.94, UP: 29.64, DEBRIS: 30.05,
  STEP3: 30.78, SUB: 31.36, CHAN: 32.0, PRESS: 32.72, BTN: 33.68, USUAL: 34.58, MIN510: 35.8,
  RESC: 36.98, OPEN: 37.96, DOORS: 38.3, FREE: 38.68, CONG: 39.42, SURV: 40.04,
};
const stateT = (t) => (DBT ? DBT : t);

// ---------- cabin height (floor surface y) ----------
const Y_END = -0.5, A_FALL = 14;
// distance fallen after start with accel a up to vmax
const fallD = (u, a, vmax) => { if (u <= 0) return 0; const ta = vmax / a; return u < ta ? 0.5 * a * u * u : 0.5 * a * ta * ta + vmax * (u - ta); };
const fallV = (u, a, vmax) => (u <= 0 ? 0 : Math.min(vmax, a * u));
const Y_HOOK = floorY(25), V_HOOK = 13;
const Y_REAL = 106, V_REAL = 12;
const Y_SAFE = floorY(34); // stationary safety-demo floor
// final fall: from (Y_SAFE - dips) at T.OUT to Y_END at T.IMPACT → solve vmax
const DIP = 0.42; const D2 = Y_SAFE - DIP - Y_END, TU2 = T.IMPACT - T.OUT; const V2 = A_FALL * (TU2 - Math.sqrt(TU2 * TU2 - 2 * D2 / A_FALL));
const bump = (t, t0, amp, f = 9, dec = 6) => (t < t0 ? 0 : Math.sin((t - t0) * f) * Math.exp(-(t - t0) * dec) * amp);
function seg_(t) { // which world segment
  if (t < T.CINE) return 'hook'; if (t < T.REAL) return 'cine'; if (t < T.SAFE) return 'real'; if (t < T.OUT) return 'safe'; if (t < T.IMPACT) return 'fall'; return 'end';
}
function cabY(t) {
  switch (seg_(t)) {
    case 'hook': return Y_HOOK - fallD(t - T.SNAP, A_FALL, V_HOOK) + bump(t, T.SNAP, 0.06, 40, 10);
    case 'cine': return t < T.CIMP ? Y_END + 13 * (T.CIMP - t) : Y_END + Math.abs(bump(t, T.CIMP, 0.12, 14, 7));
    case 'real': return Y_REAL - V_REAL * (t - T.REAL);
    case 'safe': { let y = Y_SAFE; if (t > T.ALMOST) y -= 0.22 * smooth(seg(t, T.ALMOST, T.ALMOST + 0.12)) - bump(t, T.ALMOST + 0.12, 0.08, 16, 5);
      if (t > T.S1) y -= 0.2 * smooth(seg(t, T.S1, T.S1 + 0.1)) - bump(t, T.S1 + 0.1, 0.05, 18, 6); return y; }
    case 'fall': return Y_SAFE - DIP - fallD(t - T.OUT, A_FALL, V2);
    default: return Y_END + Math.abs(bump(t, T.IMPACT, 0.1, 15, 6));
  }
}
const cabVel = (t) => { const s = seg_(t); return s === 'hook' ? fallV(t - T.SNAP, A_FALL, V_HOOK) : s === 'cine' ? (t < T.CIMP ? 13 : 0) : s === 'real' ? V_REAL : s === 'fall' ? fallV(t - T.OUT, A_FALL, V2) : 0; };
const falling = (t) => cabVel(t) > 0.5;
// rope break times per segment (4 main + 2 safety)
function ropeBreaks(t) {
  const s = seg_(t);
  if (s === 'hook') return [0, 0.03, 0.05, 0.08, 0.12, 0.15].map((d) => T.SNAP + d);
  if (s === 'cine' || s === 'real') return [-9, -9, -9, -9, -9, -9];
  return [T.M1, T.ALMOST, T.M2, T.M3, T.S1, T.S2];
}

// ---------- shaders ----------
const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.022 }, sat: { value: 1.1 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 }, film: { value: 0 }, red: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs, film, red; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      if (film > 0.0) { uv += film * vec2(0.0, 0.0015 * sin(time * 50.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      if (film > 0.0) { vec3 sep = vec3(l*1.08+0.04, l*0.92+0.02, l*0.72); c = mix(c, sep, film*0.85); float sc = step(0.997, h(vec2(floor(vUv.x*res.x*0.5), floor(time*24.0)))); c = mix(c, vec3(0.95,0.9,0.8), sc*film*0.6); c *= 1.0 - film*0.08*sin(time*40.0)*sin(time*40.0); }
      c = mix(c, c*vec3(1.25,0.6,0.55), red);
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs*0.08 + film*0.07);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease, rel] (rel 'R' = y relative to the cabin floor) ----------
const HX = -0.15, HZ = -1.05; // hero spot in the cabin
const CK = [
  [0.0, [0.2, 1.5, 2.0], [-0.05, 1.45, -1.2], 40, null, 'R'],
  [T.SNAP + 0.05, [0.2, 1.5, 2.05], [-0.05, 1.45, -1.2], 40, null, 'R'],
  [1.0, [1.2, 2.2, 8.6], [0.0, 1.0, -1.2], 50, null, 'R'],
  [1.65, [1.0, 2.0, 8.2], [0.0, 1.0, -1.2], 50, null, 'R'],
  [2.15, [0.35, 1.25, 4.3], [-0.15, 0.95, -1.1], 44, null, 'R'],
  [2.8, [0.3, 1.2, 4.0], [-0.15, 0.95, -1.1], 44, null, 'R'],
  // cinema: fixed camera at the bottom, the cabin crashes into view
  [2.82, [1.2, 1.6, 7.6], [0.0, 1.0, -1.2], 46, 'cut'],
  [3.6, [1.1, 1.55, 7.0], [0.0, 0.8, -1.2], 46],
  [4.1, [0.6, 0.9, 3.6], [-0.1, 0.5, -1.1], 42],
  [4.62, [0.5, 0.85, 3.2], [-0.1, 0.5, -1.1], 42],
  // reality: following the falling cabin
  [4.64, [1.3, 1.7, 6.6], [-0.1, 1.15, -1.1], 46, 'cut', 'R'],
  [5.5, [1.0, 1.6, 5.6], [-0.1, 1.2, -1.1], 46, null, 'R'],
  [7.9, [0.55, 2.0, 4.2], [-0.1, 1.85, -1.1], 44, null, 'R'],
  [8.6, [0.45, 2.1, 3.6], [-0.12, 1.95, -1.1], 42, null, 'R'],
  [10.4, [0.35, 2.05, 3.1], [-0.12, 1.9, -1.1], 42, null, 'R'],
  // safety ropes demo (cabin standing)
  [10.46, [1.0, 1.5, 5.0], [-0.1, 1.25, -1.1], 44, 'cut', 'R'],
  [11.5, [1.2, 1.7, 5.6], [-0.05, 1.5, -1.1], 46, null, 'R'],
  [12.3, [1.6, 4.9, 6.2], [0.0, 3.6, -1.2], 48, 'whip', 'R'],
  [14.2, [1.4, 4.6, 5.6], [0.0, 3.3, -1.2], 48, null, 'R'],
  [14.75, [0.4, 1.55, 3.6], [-0.15, 1.45, -1.1], 42, 'whip', 'R'],
  [15.7, [0.35, 1.55, 3.3], [-0.15, 1.45, -1.1], 42, null, 'R'],
  [16.1, [1.4, 3.6, 8.6], [0.0, 2.6, -1.2], 50, 'whip', 'R'],
  [17.4, [1.3, 3.3, 8.2], [0.0, 2.3, -1.2], 50, null, 'R'],
  // final fall
  [18.2, [1.6, 2.4, 8.4], [0.0, 1.3, -1.2], 50, null, 'R'],
  [18.6, [0.3, 1.5, 3.3], [-0.15, 1.45, -1.1], 42, 'whip', 'R'],
  [19.9, [0.3, 1.5, 3.1], [-0.15, 1.45, -1.1], 42, null, 'R'],
  [20.9, [0.25, 3.7, 3.4], [-0.1, 0.25, -1.15], 48, null, 'R'],
  [23.2, [0.15, 3.8, 3.2], [-0.1, 0.25, -1.15], 48, null, 'R'],
  [24.4, [-0.3, 2.6, 2.4], [-0.6, 0.3, -1.15], 44, null, 'R'],
  [26.3, [-0.3, 2.55, 2.3], [-0.6, 0.3, -1.15], 44, null, 'R'],
  [26.85, [1.2, 2.6, 8.6], [0.0, 1.0, -1.2], 50, 'whip', 'R'],
  // pit: fixed world camera, cabin smashes into view
  [27.2, [1.0, 2.2, 8.8], [0.0, 0.7, -1.2], 50, 'cut'],
  [27.82, [1.0, 2.1, 8.4], [0.0, 0.6, -1.2], 50],
  [28.6, [0.35, 2.9, 3.6], [-0.15, -0.2, -1.15], 46],
  [29.6, [0.3, 2.8, 3.8], [-0.15, -0.2, -1.15], 46],
  [30.05, [1.0, 3.2, 6.2], [0.0, 0.6, -1.2], 48],
  [30.7, [0.9, 3.0, 5.6], [-0.1, 0.4, -1.15], 48],
  [31.3, [0.3, 2.9, 3.4], [-0.2, -0.1, -1.15], 46],
  [32.6, [0.3, 2.85, 3.3], [-0.2, -0.1, -1.15], 46],
  [32.85, [0.95, 1.05, -0.25], [0.6, 0.8, -2.25], 46, 'whip'],
  [34.4, [0.95, 1.0, -0.35], [0.62, 0.8, -2.25], 44],
  [34.75, [2.0, 1.7, 9.6], [1.8, 0.8, -1.5], 50, 'whip'],
  [36.8, [2.4, 1.7, 9.4], [2.4, 0.8, -1.5], 50],
  [37.6, [3.9, 1.5, 5.6], [1.3, 0.45, -1.3], 46],
  [39.2, [4.0, 1.5, 5.4], [1.6, 0.6, -1.3], 46],
  [40.4, [3.1, 1.4, 5.6], [3.1, 1.0, -1.5], 46],
  [43.5, [3.2, 1.6, 6.6], [3.2, 1.1, -1.5], 48],
];
const whipE = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const keyAbs = (k, t) => { const yc = k[5] === 'R' ? cabY(t) : 0; return [k[0], [k[1][0], k[1][1] + yc, k[1][2]], [k[2][0], k[2][1] + yc, k[2][2]], k[3]]; };
function camAt(t) {
  if (t <= CK[0][0]) return keyAbs(CK[0], t);
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { if (b[4] === 'cut') { const A = keyAbs(a, t); return A; }
      const u = clamp((t - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? whipE(u) : smoother(u); const A = keyAbs(a, t), B = keyAbs(b, t);
      return [t, A[1].map((v, j) => lerp(v, B[1][j], k)), A[2].map((v, j) => lerp(v, B[2][j], k)), lerp(A[3], B[3], k)]; } }
  return keyAbs(CK[CK.length - 1], t);
}
const CUTS = CK.filter((k) => k[4] === 'cut').map((k) => k[0]);
const BEATS = [T.SNAP, T.FALL, T.JUMP0, T.CIMP, T.HIT, T.KO, T.ALMOST, T.FAIL, T.M1, T.M3, T.S2, T.STEP1, T.LIE, T.HANDS, T.STEP2, T.IMPACT, T.UP, T.DEBRIS, T.STEP3, T.CHAN, T.BTN, T.OPEN, T.CONG];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2a2620); scene.fog = new THREE.Fog(0x2a2620, 30, 90);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.05, 500); const camPrev = cam.clone(); scene.add(cam);
  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xfff4e6, 0x8a7a6a, 1.15); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35; }
  const key = new THREE.DirectionalLight(0xfff2e0, 1.6); scene.add(key.target); key.castShadow = true; key.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; scene.add(key);
  const fill = new THREE.DirectionalLight(0xc8d8ff, 0.45); fill.position.set(-6, 4, 14); scene.add(fill); scene.add(fill.target);
  const cabL = new THREE.PointLight(0xfff0d8, 3.2, 6, 1.4); scene.add(cabL);
  const redL = new THREE.PointLight(0xff2a1a, 0, 7, 1.3); scene.add(redL);
  const sparkL = new THREE.PointLight(0xffa030, 0, 5, 1.5); scene.add(sparkL);
  const lobbyL = new THREE.PointLight(0xfff0d0, 0, 9, 1.2); lobbyL.position.set(4, 2.2, -2); scene.add(lobbyL);

  // ---------- world ----------
  const bld = makeBuilding(); scene.add(bld); const BU = bld.userData;
  const cab = makeCabin(); scene.add(cab); const CU = cab.userData;
  const ropes = makeRopes(); scene.add(ropes);
  // lobby extras (floor 1, right side): mailboxes, entrance, out-of-order sign
  const LOB = new THREE.Group(); scene.add(LOB);
  { const mb = new THREE.Group(); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { box(mb, 0.3, 0.2, 0.25, metal([0x4a7ab8, 0x3a6aa8][(i + j) % 2], 0.4), j * 0.32, i * 0.22, 0); box(mb, 0.12, 0.02, 0.01, sm(0x1a1a1a), j * 0.32, i * 0.22 + 0.04, 0.126); } mb.position.set(4.6, 1.0, L.BZ + 0.14); LOB.add(mb);
    const ex = makeSign(['ВЫХОД'], 0.8, 0.3, '#2a9a3a'); ex.position.set(7.4, 2.35, L.BZ + 0.02); LOB.add(ex); shadowAll(mb); }
  const outSign = makeSign(['ЛИФТ', 'НЕ РАБОТАЕТ'], 0.62, 0.44); outSign.rotation.y = Math.PI / 2; outSign.position.set(L.SX + L.SW + 0.07, 1.45, (L.DZ0 + L.DZ1) / 2); scene.add(outSign);
  // debris that falls on the roof after the crash (rope coil + chunks)
  const coil = new THREE.Group(); { const m = metal(0x7a7e84, 0.4); for (let i = 0; i < 4; i++) { const tr = new THREE.Mesh(new THREE.TorusGeometry(0.32 - i * 0.03, 0.022, 6, 28), m); tr.rotation.x = Math.PI / 2 + (hash(i) - 0.5) * 0.3; tr.position.y = 0.025 + i * 0.045; coil.add(tr); } shadowAll(coil); } scene.add(coil);
  const chunks = []; for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06 + hash(i) * 0.06, 0), sm(0x9a948a, { flatShading: true })); c.castShadow = true; scene.add(c); chunks.push(c); }

  // ---------- characters ----------
  const people = [];
  const hero = new Char3D({ smooth: true, coat: '#8ccaf0', pants: '#2c3858', shoes: '#6a4024', sole: '#2a1a10', coatLen: 0, hair: '#5a321c', skin: '#f2c49b', cuff: '#ffffff' }); scene.add(hero.group); hero.group.scale.setScalar(0.74); people.push(hero);
  const resA = new Char3D({ smooth: true, coat: '#2a4a8a', pants: '#24345a', hat: 'helmet', hatColor: '#f2c21f', hair: '#3a2a1a', skin: '#e8b48a', shoes: '#1a1a1a', sole: '#111111', coatLen: 0.12, mustache: '#3a2a1a' }); scene.add(resA.group); resA.group.scale.setScalar(0.76); people.push(resA);
  const resB = new Char3D({ smooth: true, coat: '#2a4a8a', pants: '#24345a', hat: 'helmet', hatColor: '#f2c21f', hair: '#6a3a1a', skin: '#f2c49b', shoes: '#1a1a1a', sole: '#111111', coatLen: 0.12 }); scene.add(resB.group); resB.group.scale.setScalar(0.76); people.push(resB);
  // rescuer reflective stripes (on spine, follows torso)
  for (const r of [resA, resB]) { const st = sm(0xf2f2a0, { roughness: 0.3, metalness: 0.2, emissive: 0x404020 }); for (const y of [0.18, 0.42]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.215 + (0.235 - 0.2) * (1 - (y + 0.0) / 0.62) * 0.5, 0.215, 0.05, 28), st); b.scale.z = 0.75; b.position.y = y; r.spine.add(b); } for (const a of r.elbows) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.077, 0.077, 0.04, 16), st); b.position.y = -0.12; a.add(b); } }
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    hero.clayBump = clayBump; hero.clayTone = clayTone; }
  const tie = makeTie(); tie.position.set(0, 0.6, 0.165); tie.rotation.x = -0.12; hero.spine.add(tie);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 20), sm(0xffffff)); collar.rotation.x = Math.PI / 2; collar.position.y = 0.66; collar.scale.set(1.05, 0.8, 1); hero.spine.add(collar);
  const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial || o.material.emissive?.r > 0.1) return; const m = o.material; done.add(m); if (!m.map) m.map = hero.clayTone; m.bumpMap = hero.clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
  for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.06, 0.02); };
  const coffee = makeCoffee(); holdIn(coffee, hero, 0, 0); coffee.position.set(0, -0.07, 0.05); coffee.scale.setScalar(1.25);
  const coffeeFly = makeCoffee(); coffeeFly.scale.setScalar(0.93); scene.add(coffeeFly);
  const blobs = []; for (let i = 0; i < 7; i++) { const b = makeBlob(); b.scale.setScalar(0.6 + hash(i) * 0.8); scene.add(b); blobs.push(b); }
  const shades = makeShades(); shades.position.set(0, 0.32, 0.27); hero.head.add(shades);
  const phoneTex = (() => { const c = document.createElement('canvas'); c.width = 150; c.height = 300; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.c = c; return t; })();
  const phone = makePhone(phoneTex); holdIn(phone, hero, 0, 0); phone.scale.setScalar(1.35);
  const crowbar = makeCrowbar(); holdIn(crowbar, resA, 0, 0); crowbar.rotation.set(0.2, 0, 0);
  const flash = makeFlashlight(); holdIn(flash, resB, 1, -Math.PI / 2); flash.scale.setScalar(1.2);

  // ---------- particles ----------
  const sparkG = new THREE.BoxGeometry(0.012, 0.09, 0.012); const sparks = new THREE.InstancedMesh(sparkG, new THREE.MeshBasicMaterial({ color: 0xffc860, toneMapped: false }), 240); sparks.frustumCulled = false; scene.add(sparks);
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; for (let i = 0; i < 60; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xb8ac98, transparent: true, opacity: 0.6, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const dust = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 4, 3), new THREE.MeshBasicMaterial({ color: 0xe8dcc0 }), 200); dust.frustumCulled = false; scene.add(dust);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.3, distanceExponent: 1.5, thickness: 1.2, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.7; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.3, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new LiftHUD(renderer, W, Hh);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler(), bb = new THREE.Box3();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  const SIP = (t) => ({ armR: [0.75, 0.25, 0.15], elbowR: 1.55 + Math.sin(t * 2) * 0.05, armL: [0.1, 0.12, 0], head: [0.02, 0.1, 0.05] });
  const box3 = (ch) => { ch.group.updateMatrixWorld(true); bb.makeEmpty(); ch.group.traverse((o) => { if (o.isMesh && o.visible && o !== ch.faceMesh) { o.geometry.boundingBox || o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); bb.union(b); } }); return bb; };
  const boxPrecise = (ch, objs) => { ch.group.updateMatrixWorld(true); bb.makeEmpty(); for (const o of objs) bb.expandByObject(o, true); return bb; };
  // collect body meshes (excluding hat/face) for precise fits
  const heroBody = []; hero.group.traverse((o) => { if (o.isMesh && o !== hero.faceMesh) heroBody.push(o); });
  // height of the hero's highest point when standing (for the ceiling bump)
  let headTop; { place(hero, 0, 0, 0, 0); hero.pose({}); shades.visible = false; coffee.visible = false; phone.visible = false; headTop = boxPrecise(hero, heroBody.filter((o) => o.visible)).max.y; }
  const visBody = (ch, list) => list.filter((o) => { let p = o; while (p) { if (!p.visible) return false; if (p === ch.group) return true; p = p.parent; } return true; });
  // lying on the back (head to -x, face up)
  const LIE = (handsK, t) => ({ armR: [lerp(0.15, 2.75, handsK), lerp(0.25, 0.55, handsK), 0], elbowR: lerp(0.2, 2.25, handsK), armL: [lerp(0.15, 2.75, handsK), lerp(0.25, 0.55, handsK), 0], elbowL: lerp(0.2, 2.25, handsK), legR: [0.04, 0.12], legL: [0.04, 0.12], spine: [0.1 + 0.08 * handsK, 0, 0], head: [lerp(0.05, 0.35, handsK), 0, 0], footR: -0.3, footL: -0.3 });
  function lieOn(ch, x, yFloor, z, list, xMin = -L.CX + 0.04) { ch.group.rotation.set(-Math.PI / 2, Math.PI / 2, 0, 'YXZ'); ch.group.position.set(x, yFloor + 0.3, z); const b = boxPrecise(ch, visBody(ch, list)); ch.group.position.y += yFloor + 0.002 - b.min.y; if (b.min.x < xMin) ch.group.position.x += xMin - b.min.x; }

  // simple IK: tune arm [fwd, out] + elbow so that the hand (fist tip) reaches the world target
  function reach(ch, side, base, target, k = 1) { const key = side ? 'armL' : 'armR', ek = side ? 'elbowL' : 'elbowR'; let a = [...(base[key] || [1.2, 0.3, 0])], e = 0.1; const tip = V3();
    const err = () => { ch.pose({ ...base, [key]: a, [ek]: e }); ch.group.updateMatrixWorld(true); ch.hands[side].localToWorld(tip.set(0, -0.1, 0)); return tip.distanceTo(target); };
    let best = err(); for (let it = 0; it < 60; it++) { const st = 0.2 * Math.pow(0.93, it); for (const [i, d] of [[0, st], [0, -st], [1, st], [1, -st], [2, st], [2, -st]]) { const old = i < 2 ? a[i] : e; if (i < 2) a[i] += d; else e = clamp(e + d, 0, 2.4); const v = err(); if (v < best) best = v; else { if (i < 2) a[i] = old; else e = old; } } }
    const p0 = base[key] || [0.2, 0.1, 0]; const out = { ...base, [key]: [lerp(p0[0], a[0], k), lerp(p0[1], a[1], k), 0], [ek]: lerp(base[ek] ?? 0.3, e, k) }; ch.pose(out); return out; }
  function heroUpdate(t, yc) {
    const H = hero; let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; let blinkOK = true; H.group.visible = true;
    coffee.visible = false; shades.visible = false; phone.visible = false; place(H, HX, yc, HZ, 0); let fitTop = false, lying = 0, lieHands = 0;
    if (t < T.CINE) { // hook
      if (t < T.SNAP) { coffee.visible = true; p = SIP(t); f = { eyes: 'happy', mouth: 'smile' }; }
      else if (t < T.NO) { const u = t - T.SNAP; const fl = Math.sin(t * 14); H.group.position.y += Math.min(0.12, u * 0.4) + Math.abs(Math.sin(t * 9)) * 0.02; coffee.visible = u < 0.15;
        p = { armR: [2.5 + fl * 0.3, 0.6, 0], elbowR: 0.6 + fl * 0.3, armL: [2.5 - fl * 0.3, 0.6, 0], elbowL: 0.6 - fl * 0.3, legR: [0.4 + fl * 0.2, 0.15], legL: [0.1 - fl * 0.2, 0.15], kneeR: 0.6, kneeL: 0.3, head: [-0.15, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false; }
      else { const k = smooth(seg(t, T.NO, T.NO + 0.3)); H.group.position.y += 0.12 * (1 - k);
        p = { armR: [lerp(2.5, -0.6, k), 0.3, 0], elbowR: lerp(0.6, 0.5, k), armL: [lerp(2.5, -0.6, k), 0.3, 0], elbowL: lerp(0.6, 0.5, k), legR: [0.6 * k, 0.15], legL: [0.6 * k, 0.15], kneeR: 1.2 * k, kneeL: 1.2 * k, hipY: -0.28 * k, spine: [0.35 * k, 0, 0], head: [-0.3 * k, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
        if (t > T.JUMP0 + 0.15) f = { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = false; }
    } else if (t < T.REAL) { // cinema: cool guy with shades jumps at the last moment
      shades.visible = true; p = { armR: [0.5, 0.2, -0.9], elbowR: 1.9, armL: [0.5, 0.2, 0.9], elbowL: 1.9, head: [-0.05, 0, 0.08] }; f = { eyes: 'open', mouth: 'smile', brow: 'flat' }; blinkOK = false;
      if (t > T.CJUMP - 0.25 && t < T.CJUMP) { const k = smooth(seg(t, T.CJUMP - 0.25, T.CJUMP)); p = { armR: [-0.5 * k, 0.3, 0], elbowR: 0.4, armL: [-0.5 * k, 0.3, 0], elbowL: 0.4, kneeR: 1.0 * k, kneeL: 1.0 * k, legR: [0.5 * k, 0.1], legL: [0.5 * k, 0.1], hipY: -0.22 * k, spine: [0.3 * k, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      if (t >= T.CJUMP && t < 3.95) { const u = seg(t, T.CJUMP, 3.95); H.group.position.y = cabY(T.CIMP) + Math.sin(u * Math.PI) * 0.5 + (t < T.CIMP ? cabY(t) - cabY(T.CIMP) : 0) * (1 - u) * 0; H.group.position.y = Math.max(H.group.position.y, yc + Math.sin(u * Math.PI) * 0.5);
        p = { armR: [2.8, 0.5, 0], elbowR: 0.2, armL: [1.2, 0.6, 0], elbowL: 0.4, legR: [0.9, 0.1], legL: [0.2, 0.1], kneeR: 1.6, kneeL: 0.7, spine: [0.1, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      if (t >= 3.95) { const k = smooth(seg(t, 3.95, 4.05)); const st = smooth(seg(t, 4.25, 4.5)); // superhero landing → stand with a thumbs up
        p = mixPose({ legR: [1.5, 0.15], kneeR: 2.2, legL: [-0.3, 0.2], kneeL: 1.7, footL: -0.6, hipY: -0.55, spine: [0.45, 0, 0], armR: [-0.4, 0.3, 0], elbowR: 0.2, armL: [1.2, 0.3, 0], elbowL: 1.5, head: [-0.35, 0, 0] }, { armR: [1.35, 0.35, 0], elbowR: 1.45, armL: [0.2, 0.2, 0], head: [0, 0, 0.12] }, st); f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    } else if (t < T.SAFE) { // reality: jump → ceiling → KO
      if (t < T.TRY) { p = { armR: [0.5, 0.6, 0], elbowR: 0.8, armL: [0.5, 0.6, 0], elbowL: 0.8, kneeR: 0.2, kneeL: 0.2, hipY: -0.04, head: [0.05, 0, 0] }; f = { eyes: 'wide', mouth: 'wavy', brow: 'worried' }; blinkOK = false; H.group.position.y += 0.04; }
      else if (t < T.HOP) { const k = smooth(seg(t, T.TRY, T.HOP)); p = { armR: [-0.6 * k, 0.3, 0], elbowR: 0.5, armL: [-0.6 * k, 0.3, 0], elbowL: 0.5, legR: [0.7 * k, 0.12], legL: [0.7 * k, 0.12], kneeR: 1.3 * k, kneeL: 1.3 * k, hipY: -0.34 * k, spine: [0.35 * k, 0, 0], head: [-0.3 * k, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      else { const rise = L.CH - headTop - 0.004; const u = seg(t, T.HOP, T.HIT); const r = u < 1 ? rise * (0.55 * easeOut(clamp(u * 4)) + 0.45 * u) : rise; H.group.position.y = yc + r;
        p = { armR: [2.7, 0.45, 0], elbowR: 0.3, armL: [2.7, 0.45, 0], elbowL: 0.3, legR: [0.1, 0.1], legL: [0.1, 0.1], kneeR: 0.2, kneeL: 0.2, head: [-0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' };
        if (u > 0.25) { p.armR = [0.6, 0.9, 0]; p.armL = [0.6, 0.9, 0]; p.elbowR = 0.4; p.elbowL = 0.4; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
        if (u > 0.75) { p.armR = [0.4, 1.25, 0]; p.armL = [0.4, 1.25, 0]; p.elbowR = 0.5; p.elbowL = 0.5; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
        if (t >= T.HIT) { const sq = Math.exp(-(t - T.HIT) * 8); fitTop = true; const lim = (t - T.HIT) > 1.3 ? 1 : 0; const fl = Math.sin(t * 2.3); p = { armR: [0.5 + fl * 0.3 * lim, 1.2, 0], elbowR: 0.6, armL: [0.4 - fl * 0.3 * lim, 1.2, 0], elbowL: 0.7, legR: [0.4 + fl * 0.15, 0.2], legL: [0.1 - fl * 0.15, 0.2], kneeR: 0.7, kneeL: 0.5, head: [0.25 * sq, 0, 0.15 * Math.sin(t * 3) * lim] };
          f = { eyes: t < T.HIT + 0.6 ? 'squeeze' : t < T.KO ? 'dizzy' : 'x', mouth: t < T.KO ? 'wavy' : 'open', brow: null }; blinkOK = false; } }
    } else if (t < T.OUT) { // safety demo: calm again with coffee
      coffee.visible = true; p = SIP(t); f = { eyes: 'happy', mouth: 'smile' };
      if (t > 11.3 && t < T.ALMOST) { p = { armR: [0.9, 0.25, 0.15], elbowR: 1.5, armL: [0.1, 0.12, 0], head: [-0.4, 0, 0] }; f = { eyes: 'open', mouth: 'smile' }; }
      if (t > T.ALMOST) { const w = Math.exp(-(t - T.ALMOST) * 3); p = { armR: [0.9, 0.5, 0.15], elbowR: 1.5, armL: [0.8, 0.8, 0], elbowL: 0.6, kneeR: 0.3 * w, kneeL: 0.3 * w, hipY: -0.05 * w, head: [-0.3, 0, 0.1 * Math.sin(t * 20) * w] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = false; }
      if (t > T.FAIL - 0.2) { p = { armR: [0.9, 0.25, 0.15], elbowR: 1.5, armL: [1.35, 0.35, 0], elbowL: 1.45, head: [0, 0, 0.12] }; f = { eyes: 'happy', mouth: 'grin' }; }
      if (t > T.LUCK - 0.1) { p = { armR: [0.9, 0.25, 0.15], elbowR: 1.5, armL: [0.2, 0.15, 0], head: [-0.1, -0.2, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'worried' }; }
      if (t > T.M1) { const sh = Math.sin(t * 30) * 0.03; p = { armR: [1.1, 0.6, 0], elbowR: 1.6, armL: [2.0, 0.6, 0], elbowL: 1.8, spine: [-0.05, 0, sh], head: [-0.45, 0, sh * 2] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false; coffee.visible = true; }
    } else if (t < T.IMPACT) { // final fall → lie down → hands behind the head
      if (t < T.NEED) { const fl = Math.sin(t * 14); H.group.position.y += Math.min(0.1, (t - T.OUT) * 0.3); p = { armR: [2.5 + fl * 0.3, 0.6, 0], elbowR: 0.6 + fl * 0.3, armL: [2.5 - fl * 0.3, 0.6, 0], elbowL: 0.6 - fl * 0.3, legR: [0.4 + fl * 0.2, 0.15], legL: [0.1 - fl * 0.2, 0.15], kneeR: 0.6, kneeL: 0.3 }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false; }
      else if (t < T.LIE) { const k = smooth(seg(t, T.NEED, T.NEED + 0.3)); H.group.position.y += 0.1 * (1 - k); p = { armR: [0.3, 0.2, 0], armL: [1.35 * k, 0.35, 0], elbowL: 1.45 * k, head: [0, 0, 0.1] }; f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; }
      else if (t < T.FLOOR) { const k = smooth(seg(t, T.LIE, T.FLOOR)); // kneel down, then lie back
        p = { legR: [1.4 * k, 0.1], legL: [1.4 * k, 0.1], kneeR: 2.4 * k, kneeL: 2.4 * k, hipY: -0.55 * k, spine: [-0.3 * k, 0, 0], armR: [0.8, 0.3, 0], elbowR: 0.6, armL: [0.8, 0.3, 0], elbowL: 0.6 }; f = { eyes: 'open', mouth: 'flat', brow: 'angry' };
        if (k > 0.55) { lying = smooth(seg(k, 0.55, 1)); } }
      else { lying = 1; lieHands = smooth(seg(t, T.HANDS, T.HANDS + 0.4)); f = { eyes: t > 26.9 ? 'squeeze' : 'open', mouth: t > 26.9 ? 'wavy' : 'flat', brow: 'angry' }; if (t > T.HEAD && t < T.HANDS) f.eyes = 'half'; }
    } else { // after the impact (cabin in the pit)
      lying = 1; lieHands = 1; f = { eyes: 'x', mouth: 'wavy' }; blinkOK = false;
      if (t > T.ALIVE - 0.15) { f = { eyes: 'open', mouth: 'grin', brow: 'up' }; blinkOK = true; }
      if (t > T.TRYUP && t < T.DEBRIS + 0.1) { const k = smooth(seg(t, T.TRYUP, T.UP)); lieHands = 1 - smooth(seg(t, T.TRYUP, T.TRYUP + 0.3)); lying = 1 - 0.0; H._sit = k * 0.75; f = { eyes: 'open', mouth: 'smile', brow: null }; }
      if (t >= T.DEBRIS + 0.1 && t < T.SUB) { H._sit = 0.75 * (1 - smooth(seg(t, T.DEBRIS + 0.1, T.DEBRIS + 0.3))); lieHands = smooth(seg(t, T.DEBRIS + 0.1, T.DEBRIS + 0.4)); f = { eyes: 'squeeze', mouth: 'scream', brow: 'up' }; blinkOK = false; if (t > 30.8) f = { eyes: 'open', mouth: 'wavy', brow: 'worried' }; }
      if (t >= T.SUB && t < 32.8) { lieHands = 0; phone.visible = t > T.SUB + 0.1; f = { eyes: 'open', mouth: 'smile' }; H._phone = smooth(seg(t, T.SUB, T.SUB + 0.3)); if (t > T.CHAN) f = { eyes: 'happy', mouth: 'grin' }; }
      if (t >= 32.8) { lying = 0; } }
    // ---- lying / sitting resolve ----
    const xL = -0.25, zL = -1.1;
    if (lying > 0) { const sit = H._sit || 0; H._sit = 0; const ph = H._phone || 0; H._phone = 0;
      let lp = LIE(lieHands, t); if (ph > 0) lp = mixPose(lp, { armR: [1.5, 0.1, 0.2], elbowR: 1.2, armL: [1.4, -0.1, -0.2], elbowL: 1.3, head: [0.35, 0, 0] }, ph);
      if (sit > 0) lp = mixPose(lp, { spine: [1.1, 0, 0], armR: [0.6, 0.4, 0], armL: [0.6, 0.4, 0], elbowR: 0.4, elbowL: 0.4, legR: [0.15, 0.12], legL: [0.15, 0.12], head: [0.1, 0, 0] }, sit / 0.75);
      if (lying < 1) { const kp = p; H.pose(mixPose(kp, lp, lying)); const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, Math.PI / 2, 0, 'YXZ')); q0.slerp(q1, lying);
        H.group.quaternion.copy(q0); H.group.position.set(lerp(HX, xL, lying), yc + 0.4, lerp(HZ, zL, lying)); const b = boxPrecise(H, visBody(H, heroBody)); H.group.position.y += yc + 0.002 - b.min.y; if (b.min.x < -L.CX + 0.04) H.group.position.x += -L.CX + 0.04 - b.min.x; }
      else { H.pose(lp); lieOn(H, xL, yc, zL, heroBody); }
      if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' }; H.setFace(f); return; }
    if (t >= 32.8 && t >= T.IMPACT) return heroEnd(t, yc);
    H.pose(p);
    if (fitTop) { const b = boxPrecise(H, visBody(H, heroBody)); H.group.position.y += yc + L.CH - 0.004 - b.max.y; }
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' }; H.setFace(f);
  }
  // after 32.8: kneel at the panel → sit and wait → stand → pulled out → celebrate
  function heroEnd(t, yc) {
    const H = hero; let p = {}, f = { eyes: 'open', mouth: 'smile' }; let blinkOK = true;
    if (t < 34.6) { // standing at the panel, pressing the call button
      place(H, 0.28, yc, -1.72, 2.45); const pr = smooth(seg(t, T.BTN - 0.4, T.BTN)) * (1 - smooth(seg(t, T.BTN + 0.3, T.BTN + 0.6)));
      const base = { spine: [0.08, 0, 0], armL: [0.2, 0.15, 0], elbowL: 0.4, armR: [0.4, 0.2, 0], elbowR: 0.8, head: [0.05, 0.1, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'angry' };
      if (t > T.BTN) f = { eyes: 'happy', mouth: 'grin' };
      reach(H, 0, base, V3(0.72, yc + 1.2, L.CZ0 + 0.04), pr); }
    else if (t < 37.35) { // sitting on the floor against the left wall, waiting (time-lapse)
      place(H, -0.55, yc, -1.2, 0.25); const tap = Math.sin(t * 9);
      p = { legR: [1.5, 0.15], legL: [2.0, 0.2], kneeR: 0.1, kneeL: 1.7, hipY: -0.72, spine: [-0.1, 0, 0], armR: [0.4, 0.5, 0], elbowR: 0.6, armL: [0.7, 0.2, 0], elbowL: 1.6 + tap * 0.1, head: [0.1, 0.3 * Math.sin(t * 0.8), 0.1] }; f = { eyes: 'half', mouth: 'flat', brow: 'flat' }; if (t > 35.9) f = { eyes: 'open', mouth: 'smile' };
      H.pose(p); const b = boxPrecise(H, visBody(H, heroBody)); H.group.position.y += yc + 0.002 - b.min.y; }
    else if (t < T.FREE) { // stand up and walk to the door
      const k = smooth(seg(t, 37.35, 37.75)); const w = seg(t, 37.75, T.FREE - 0.1); const x = lerp(-0.55, 0.55, smooth(w)), z = lerp(-1.2, -1.25, w);
      place(H, x, yc, z, lerp(0.25, Math.PI / 2 - 0.4, smooth(w))); p = mixPose({ legR: [1.35, 0.2], legL: [1.25, 0.25], kneeR: 0.5, kneeL: 1.2, hipY: -0.72, spine: [-0.1, 0, 0], armR: [0.4, 0.5, 0], armL: [0.7, 0.2, 0] }, w > 0 && w < 1 ? walkPose(t * 9, 0.4) : { armR: [0.2, 0.2, 0], armL: [0.2, 0.2, 0] }, k);
      if (k < 1) { H.pose(p); const b = boxPrecise(H, visBody(H, heroBody)); H.group.position.y += yc + 0.002 - b.min.y; } else H.pose(p); f = { eyes: 'open', mouth: 'grin', brow: 'up' }; if (t > T.DOORS) H.setFace({ eyes: 'happy', mouth: 'grin' }); }
    else if (t < 39.4) { // pulled up onto the landing by rescuer A's hand
      const u = seg(t, T.FREE, 39.35); const e = smooth(u); const x = lerp(0.55, 2.05, e); const y = lerp(yc, 0, smooth(seg(u, 0.1, 0.75))) + Math.sin(Math.PI * clamp((u - 0.1) / 0.65)) * 0.18;
      place(H, x, y, -1.25, Math.PI / 2 - 0.4 * (1 - e)); p = { armR: [2.2 - u * 1.4, 0.2, 0], elbowR: 0.2, armL: [0.4, 0.3, 0], elbowL: 0.4, legR: [u < 0.6 ? 1.2 * Math.sin(u * 5) : 0.1, 0.1], legL: [u < 0.6 ? 0.4 : 0.1, 0.1], kneeR: u < 0.6 ? 1.2 : 0.2, kneeL: u < 0.6 ? 0.4 : 0.1, spine: [0.25 * (1 - u), 0, 0] };
      if (u > 0.85) p = walkPose(t * 9, 0.35); f = { eyes: 'open', mouth: 'grin', brow: 'up' }; H.pose(p); }
    else { // celebrate in the lobby
      const u = seg(t, 39.4, 40.0); place(H, lerp(2.05, 2.7, smooth(u)), 0, lerp(-1.25, -0.8, u), lerp(Math.PI / 2, -0.15, smooth(u)));
      p = u < 1 ? walkPose(t * 9, 0.35) : {}; f = { eyes: 'happy', mouth: 'grin' };
      if (t > T.SURV - 0.05) { const j = Math.abs(Math.sin((t - T.SURV) * 4.4)); const on = t < 42.0; H.group.position.y = on ? j * 0.42 : 0; p = { armR: [2.8, 0.55, 0], elbowR: 0.2 + j * 0.3, armL: [2.8, 0.55, 0], elbowL: 0.2 + j * 0.3, legR: [0.3 * j, 0.15], legL: [0.3 * j, 0.15], kneeR: 0.5 * j, kneeL: 0.5 * j, head: [-0.15, 0, 0] }; blinkOK = false;
        if (!on) { p = { armR: [1.35, 0.35, 0], elbowR: 1.45, armL: [2.7, 0.5, 0], elbowL: 0.25, head: [0, 0, 0.12], spine: [0, 0, 0.05] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; blinkOK = true; } }
      H.pose(p); }
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' }; if (!(t > T.DOORS && t < T.FREE)) H.setFace(f);
  }
  function rescuersUpdate(t) {
    const show = t > 36.0; resA.group.visible = resB.group.visible = show; crowbar.visible = flash.visible = show; if (!show) return;
    // A: runs in, pries the door with the crowbar, then reaches down and pulls the hero out
    const ra = seg(t, 36.2, T.OPEN - 0.2); const xa = lerp(8.0, 2.05, smooth(ra));
    if (t < T.OPEN - 0.2) { place(resA, xa, 0, -0.75, -Math.PI / 2 + 0.25); resA.pose({ ...walkPose(t * 12, 0.65, 1), armR: [0.9, 0.2, 0], elbowR: 1.2 }); resA.setFace({ eyes: 'open', mouth: 'flat', brow: 'angry' }); }
    else if (t < T.FREE) { place(resA, 2.05, 0, -0.62, -Math.PI / 2 - 0.1); const pry = smooth(seg(t, T.OPEN - 0.1, T.DOORS)); resA.pose({ armR: [1.2 - pry * 0.3, -0.1 + pry * 0.2, -0.5], elbowR: 1.1, armL: [1.3, 0.2, 0], elbowL: 1.0, spine: [0.2, -0.3 * pry, 0], legR: [0.3, 0.1], kneeR: 0.4, hipY: -0.06 }); resA.setFace({ eyes: 'squeeze', mouth: 'wavy', brow: 'angry' }); if (t > T.DOORS + 0.15) resA.setFace({ eyes: 'open', mouth: 'grin', brow: 'up' }); crowbar.visible = t < T.DOORS + 0.25; }
    else if (t < 39.4) { const u = seg(t, T.FREE, 39.35); place(resA, lerp(2.15, 2.75, smooth(u)), 0, -1.25, -Math.PI / 2); crowbar.visible = false; resA.pose({ armR: [lerp(1.6, 0.9, u), 0.1, 0], elbowR: 0.3, armL: [0.6, 0.3, 0], elbowL: 0.8, spine: [0.45 * (1 - u), 0, 0], legR: [0.6 * (1 - u), 0.1], legL: [-0.2 * (1 - u), 0.1], kneeR: 1.0 * (1 - u), kneeL: 0.3 * (1 - u), hipY: -0.2 * (1 - u) }); resA.setFace({ eyes: 'open', mouth: 'grin', brow: 'angry' }); }
    else { place(resA, 2.75 + 0.95 * smooth(seg(t, 39.4, 40)), 0, -1.7, -0.35); crowbar.visible = false; const c = Math.sin(t * 14); resA.pose(t > T.SURV ? { armR: [1.2, 0.25, 0.6 + c * 0.25], elbowR: 1.6, armL: [1.2, 0.25, -0.6 - c * 0.25], elbowL: 1.6 } : { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0] }); resA.setFace({ eyes: 'happy', mouth: 'grin' }); }
    // B: runs in behind with a flashlight, lights into the cabin, then claps
    const rb = seg(t, 36.45, 37.9); const xb = lerp(8.6, 3.1, smooth(rb));
    if (t < 37.9) { place(resB, xb, 0, -1.9, -Math.PI / 2 + 0.2); resB.pose({ ...walkPose(t * 12 + 1, 0.65, 1), armL: [0.9, 0.2, 0], elbowL: 1.2 }); resB.setFace({ eyes: 'open', mouth: 'flat', brow: 'angry' }); }
    else if (t < 39.4) { place(resB, 3.1, 0, -1.9, -Math.PI / 2 - 0.25); resB.pose({ armL: [1.35, 0.1, 0], elbowL: 0.3, armR: [0.3, 0.2, 0], head: [0.1, 0, 0] }); resB.setFace({ eyes: blink(t, 1.2) ? 'closed' : 'open', mouth: 'smile', brow: 'up' }); }
    else { place(resB, lerp(3.1, 4.45, smooth(seg(t, 39.4, 40.1))), 0, -2.3, -0.5); const c = Math.sin(t * 14 + 1); resB.pose(t > T.SURV ? { armR: [1.2, 0.25, 0.6 + c * 0.25], elbowR: 1.6, armL: [1.2, 0.25, -0.6 - c * 0.25], elbowL: 1.6 } : { armL: [0.6, 0.2, 0], elbowL: 0.6 }); resB.setFace({ eyes: 'happy', mouth: 'grin' }); flash.visible = t < T.SURV; }
  }
  function drawPhone(t) {
    const c = phoneTex.userData.c, g = c.getContext('2d'); const W = c.width, H = c.height; g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e8302a'; g.fillRect(0, 0, W, 70); g.fillStyle = '#ffb21f'; g.beginPath(); g.arc(W / 2, 80, 30, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = '800 30px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Д', W / 2, 82);
    g.font = '800 22px Mont'; g.fillText('ДОКМАН', W / 2, 135); const sub = t > T.CHAN; g.fillStyle = sub ? '#bdbdbd' : '#e8302a'; g.beginPath(); g.roundRect(18, 160, W - 36, 36, 18); g.fill(); g.fillStyle = '#fff'; g.font = '800 14px Mont'; g.fillText(sub ? 'ВЫ ПОДПИСАНЫ' : 'ПОДПИСАТЬСЯ', W / 2, 179); phoneTex.needsUpdate = true;
  }

  return {
    render(t) {
      const ts = stateT(t); const yc = cabY(ts); const sgm = seg_(ts); const fall = falling(ts); const vel = cabVel(ts);
      // ---- cabin + ropes + doors ----
      cab.position.set(0, yc, 0); cab.rotation.set(0, 0, 0);
      if (sgm === 'end' || (sgm === 'cine' && ts > T.CIMP)) { const k = sgm === 'end' ? 1 : 1; cab.rotation.z = 0.0; CU.skirt.scale.y = 0.35; CU.skirt.position.y = -L.CF - 0.045; } else { CU.skirt.scale.y = 1; CU.skirt.position.y = -L.CF - 0.125; }
      ropes.userData.update(yc + L.CH + 0.2, ropeBreaks(ts), ts, -1.2, fall ? 1 : 0.3);
      const doorK = smooth(seg(ts, T.OPEN, T.DOORS + 0.25)); CU.setDoors(doorK); BU.landing.forEach((d, i) => { const hw = (L.DZ1 - L.DZ0) / 2; d.position.z = i === 0 ? L.DZ0 + hw / 2 - doorK * hw * 0.95 : L.DZ1 - hw / 2 + doorK * hw * 0.95; });
      BU.buffers.forEach((b) => b.userData.setTop(yc - L.CF - 0.02));
      outSign.visible = ts > 40.6; outSign.scale.setScalar(easeOutBack(seg(ts, 40.6, 40.9), 2));
      // floor indicator
      { const fl = clamp(Math.round(yc / L.FH) + 1, 1, 40); const red = fall ? 1 : 0; CU.drawInd(ts > T.IMPACT || (sgm === 'cine' && ts > T.CIMP) ? (Math.sin(t * 8) > 0 ? 'ERR' : '') : String(fl), fall ? -1 : 0, red); }
      // safety gear (yellow wedges) jump when engaged
      CU.gears.forEach((g) => (g.position.y = -0.2 + (sgm === 'safe' && ts > T.ALMOST && ts < T.S1 ? 0.06 : 0)));
      // ---- lights ----
      let lamp = 1, red = 0; if (fall) { lamp = 0.55 + 0.45 * (Math.sin(t * 37) > -0.2 ? 1 : 0) * (Math.sin(t * 11.3) > -0.6 ? 1 : 0); red = 0.5 + 0.5 * Math.sin(t * 9); }
      if (sgm === 'cine') { lamp = 1; red = 0; }
      if (sgm === 'end') { lamp = ts < T.IMPACT + 0.5 ? (Math.sin(t * 50) > 0 ? 0.2 : 0) : ts < 28.3 ? 0.4 : 0.85; red = ts < 33.7 ? 0.6 + 0.4 * Math.sin(t * 4) : 0; if (ts > T.BTN) lamp = 1; }
      cabL.position.set(0, yc + L.CH - 0.35, -1.0); cabL.intensity = 3.2 * lamp; CU.lampM.emissiveIntensity = 1.6 * lamp; redL.position.set(-0.6, yc + L.CH - 0.25, -1.6); redL.intensity = 2.5 * red; CU.emM.emissiveIntensity = 3 * red;
      lobbyL.intensity = ts > 34.5 ? 2.2 : 0;
      { const [, cp, ct] = camAt(t); const tg = V3(ct[0], ct[1], -1.2); key.target.position.copy(tg); key.position.copy(tg).add(V3(5, 9, 12)); fill.target.position.copy(tg); }
      // ---- characters ----
      heroUpdate(ts, yc); rescuersUpdate(ts);
      if (phone.visible) drawPhone(ts);
      // coffee: flies off in the hook, blobs of coffee float
      coffeeFly.visible = sgm === 'hook' && ts > T.SNAP + 0.15; if (coffeeFly.visible) { const u = ts - T.SNAP - 0.15; coffeeFly.position.set(HX - 0.35 + u * 0.12, yc + Math.min(1.25 + u * 0.35, L.CH - 0.12), HZ + 0.25); coffeeFly.rotation.set(u * 2.5, 0, u * 1.6); }
      blobs.forEach((b, i) => { const vis = sgm === 'hook' && ts > T.SNAP + 0.2; b.visible = vis; if (vis) { const u = ts - T.SNAP - 0.2; b.position.set(HX - 0.35 + Math.sin(i * 2.1) * u * 0.25, yc + Math.min(1.35 + u * (0.25 + hash(i) * 0.25), L.CH - 0.1 - hash(i) * 0.3), HZ + 0.25 + Math.cos(i * 1.7) * u * 0.2); const s = 0.6 + hash(i) * 0.8; b.scale.set(s * (1 + 0.2 * Math.sin(t * 9 + i)), s * (1 - 0.15 * Math.sin(t * 9 + i)), s); } });
      // debris falling onto the roof
      { const tD = T.DEBRIS; coil.visible = ts > tD - 0.7 && sgm === 'end'; const roofY = yc + L.CH + 0.08; if (coil.visible) { const u = ts - (tD - 0.7); const y = Math.max(roofY, roofY + 6 - 0.5 * 24 * u * u); coil.position.set(0.35, y + Math.abs(bump(ts, tD, 0.06, 20, 8)), -1.35); coil.rotation.set(0, u * 0.5, 0); }
        chunks.forEach((c, i) => { c.visible = coil.visible; if (!c.visible) return; const u = ts - (tD - 0.7) - i * 0.04; const yy = roofY + 6 - 0.5 * 24 * u * u; if (yy > roofY) c.position.set(-0.6 + i * 0.25, yy, -1.0 - hash(i) * 0.6); else { const v = ts - tD - i * 0.04; c.position.set(-0.6 + i * 0.25 + (hash(i) - 0.5) * Math.min(v, 0.3) * 2, roofY + 0.05 + Math.max(0, Math.sin(clamp(v * 6) * Math.PI) * 0.25), -1.0 - hash(i) * 0.6); } c.rotation.set(i + u * 4, i, 0); }); }
      // ---- particles ----
      { let n = 0; const sparkOn = fall ? 1 : sgm === 'safe' && ts > T.S1 && ts < T.OUT ? 0.6 : sgm === 'safe' && ts > T.ALMOST && ts < T.ALMOST + 0.5 ? 0.6 : 0;
        if (sparkOn > 0) for (const [sx, sz] of [[-L.RAILX, L.RAILZL], [L.RAILX, L.RAILZR]]) for (const sy of [-0.2, L.CH + 0.1]) for (let i = 0; i < 28; i++) { const life = 0.35; const age = ((t * 1.7 + hash(i * 3 + sy + sx)) % 1) * life; const s = Math.sign(sx);
          const vx = -s * (0.6 + hash(i * 7) * 1.5), vy = (fall ? Math.min(vel, 10) * 0.5 : 0.5) + hash(i * 5) * 2.5, vz = (hash(i * 11) - 0.5) * 2.0; const p = V3(sx + vx * age, yc + sy + vy * age - 4 * age * age, sz + vz * age);
          const sc = (1 - age / life) * sparkOn; m4.compose(p, qq.setFromEuler(eu.set(0, 0, Math.atan2(vx, vy) * 0.6)), V3(sc, sc * (1 + vel * 0.1), sc)); sparks.setMatrixAt(n++, m4); }
        sparks.count = n; sparks.instanceMatrix.needsUpdate = true; sparks.visible = n > 0; sparkL.intensity = sparkOn * (2 + Math.sin(t * 50)); sparkL.position.set(0, yc + 1.2, -0.5); }
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        const imp = (t0, op) => { if (ts > t0 && ts < t0 + 2.2) { const u = ts - t0; for (let i = 0; i < 26; i++) { const a = i * 2.39; const r = 0.4 + u * (1.2 + hash(i) * 1.4); put(V3(Math.cos(a) * Math.min(r, 1.3) * (i % 2 ? 1 : 0.8), -0.2 + hash(i * 3) * 0.5 + u * 0.4 * hash(i * 5), -1.2 + Math.sin(a) * 0.9 + 0.5), 0.8 + u * 1.5, 0xb8ac98, op * 0.32 * Math.pow(1 - u / 2.2, 2)); } } };
        imp(T.IMPACT, 1); if (sgm === 'cine') imp(T.CIMP, 0.35);
        if (ts > T.DEBRIS && ts < T.DEBRIS + 1.2) { const u = ts - T.DEBRIS; for (let i = 0; i < 8; i++) put(V3(0.35 + Math.cos(i) * u * 0.8, yc + L.CH + 0.2 + u * 0.3, -1.35 + Math.sin(i) * 0.4), 0.4 + u, 0xb8ac98, 0.6 * (1 - u / 1.2)); }
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      { let n = 0; if (sgm === 'end' && ts < T.IMPACT + 4.5 && !(ts > 32.8 && ts < 34.6)) for (let i = 0; i < 70; i++) { const u = ((t * 0.05 + hash(i)) % 1); m4.compose(V3(-1.1 + hash(i * 3) * 2.2, yc + 2.3 - u * 2.4 + Math.sin(t + i) * 0.03, -2.2 + hash(i * 7) * 2.1), qq.identity(), V3(1, 1, 1)); dust.setMatrixAt(n++, m4); } dust.count = n; dust.instanceMatrix.needsUpdate = true; dust.visible = n > 0; }
      // ---- grade ----
      grade.uniforms.time.value = t; const film = sgm === 'cine' ? 1 : 0; grade.uniforms.film.value = film;
      grade.uniforms.vhs.value = (t > T.SAFE - 0.02 && t < T.SAFE + 0.32) || (t > T.REAL - 0.02 && t < T.REAL + 0.25) ? 1 : t > T.USUAL + 0.3 && t < 36.4 ? 0.35 : 0;
      grade.uniforms.red.value = fall ? 0.12 * (0.5 + 0.5 * Math.sin(t * 9)) : 0;
      grade.uniforms.sat.value = 1.1; grade.uniforms.contrast.value = 1.06; grade.uniforms.tint.value.set(1, 1, 1);
      const flp = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(ts - tt) / w) * a;
      grade.uniforms.flash.value = flp(T.SNAP, 0.06, 0.3) + flp(T.HIT, 0.08, 0.45) + flp(T.IMPACT, 0.15, 0.85) + (sgm === 'cine' ? flp(T.CIMP, 0.08, 0.45) : 0) + flp(T.STEP1, 0.08, 0.2) + flp(T.STEP2, 0.08, 0.2) + flp(T.STEP3, 0.08, 0.2) + flp(T.CONG, 0.1, 0.3) + flp(T.DEBRIS, 0.06, 0.3);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.min(20, Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2])); const amp = 0.003 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.06 * pk);
        cam.rotateZ((fall ? Math.sin(t * 1.1) * 0.05 : Math.sin(t * 0.9) * 0.01) + Math.sin(t * 0.37 + 1) * 0.008); }
      if (DBG) { cam.position.set(DBG[0], DBG[1] + (QS.get('rel') ? yc : 0), DBG[2]); cam.lookAt(DBG[3], DBG[4] + (QS.get('rel') ? yc : 0), DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const shake = (fall ? Math.sin(t * 47) * 0.012 + Math.sin(t * 31) * 0.01 : 0) + bump(ts, T.SNAP, 0.06, 50, 6) + bump(ts, T.HIT, 0.05, 45, 8) + bump(ts, T.ALMOST, 0.05, 40, 6) + bump(ts, T.IMPACT, 0.12, 40, 4) + (sgm === 'cine' ? bump(ts, T.CIMP, 0.1, 40, 5) : 0) + bump(ts, T.DEBRIS, 0.05, 45, 7) + (sgm === 'safe' ? bump(ts, T.M1, 0.03, 40, 6) + bump(ts, T.M3, 0.03, 40, 6) + bump(ts, T.S1, 0.04, 40, 6) + bump(ts, T.S2, 0.03, 40, 6) : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; cam.updateMatrixWorld(); }
      // motion blur: camera motion relative to the world + extra vertical streak while falling (walls rush up)
      const fp = V3(...ct1); const a = fp.clone().project(cam), b = fp.clone().project(camPrev); const velS = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (velS.length() > 0.03) velS.setLength(0.03);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); const isCut = CUTS.some((c) => Math.abs(t - c) < 0.04);
      if (fall) velS.set(0, 0); if ((jump > 3 && !fall) || isCut) velS.set(0, 0);
      const vl = velS.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) velS.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(velS).multiplyScalar(-0.9);
      if (QS.get('nobloom')) bloom.enabled = false;
      composer.render();
      hud.draw(t, cam, { ts, hero, resA, yc, vel, fall, sgm, cab, headTop });
    },
  };
}
