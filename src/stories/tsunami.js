// «Спасение от цунами» — cutaway sea + seaside town, plasticine hero, 9:16, 30 fps. Times = voice-over times (audio/tsunami_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import { makeCar } from '../world.js';
import * as TX from '../tex.js';
import { TsunamiHUD } from './tsunami_hud.js';
import { makeHouse, makeTree } from './bus_models.js';
import { makePalm, makeFish, makeStarfish, makeShell, makeCrab } from './raft_models.js';
import { V3, sm, metal, box, cyl, shadowAll, GAR, roofY, makeGarage, stairPos, makeTower, makeCafe, makeUmbrella, makeTowel, makeBall, makeLampPost, makeBench, makeBush, makeLip, makePlank } from './tsunami_models.js';

export const DURATION = 44.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story time (world state)

// ---------- layout: section plane z = ZC; town ground y = 0 for x < 6; beach 6..10; seabed beyond ----------
const ZC = 1.4;
const GX = -11, GZ = -2.5; // garage centre
const WALKZ = 0.75; // sidewalk lane of the hero
function terrain(x, z = 0) {
  if (x < 5.6) return 0;
  const b = x < 10 ? lerp(0, -0.8, smooth(seg(x, 5.6, 10))) : -0.8 - (x - 10) * 0.4 + 0.12 * Math.sin(x * 1.7 + z * 0.9) * clamp((x - 10.5) / 2);
  return Math.max(b, -7.0);
}

// ---------- key times (voice) ----------
const T_TSU = 1.24, T_CRASH = 2.62, T_REW0 = 2.85, T_REW1 = 3.21, T_BEGIN = 3.22, T_NOTICE = 3.7, T_LEVEL = 4.36, T_DOWN = 5.3,
  T_PEOPLE = 6.32, T_GO = 6.6, T_FISH = 7.94, T_HANDS = 8.48, T_YOU = 8.92, T_SMART = 9.66,
  T_STEP1 = 10.38, T_LEAVE = 10.94, T_WAVEW = 11.62, T_NOT = 12.84, T_FEW = 14.74, T_HUGE = 15.94, T_COVER = 17.92,
  T_STEP2 = 18.46, T_LOOK = 19.54, T_TALL = 20.42, T_PARK = 21.82, T_TOWER = 22.5,
  T_STEP3 = 23.3, T_CLIMB = 24.06, T_FLOOR = 25.12, T_WAIT = 25.54,
  T_WHEN = 26.84, T_ARRIVE = 27.78, T_SAFE = 28.76, T_WATCH = 29.4, T_COVERS = 31.12, T_CARS = 32.04, T_SMALL = 32.72,
  T_BUT = 33.64, T_NOREACH = 34.4, T_STRENGTH = 34.96, T_CALM = 35.86, T_HOLDS = 36.28, T_PUSH = 36.78,
  T_REMAIN = 37.66, T_FLOOD = 39.1, T_CONGRATS = 39.84, T_SAVED = 40.46;
const WHATIF = (t) => t >= T_NOT && t < T_STEP2; // grayscale "what if you just run" demo
const hookT = (t) => (t < T_CRASH ? t : t < T_REW0 ? T_CRASH : lerp(T_CRASH, 0, smooth(seg(t, T_REW0, T_REW1)))); // hook time incl. VHS rewind
const stateT = (t) => (DBT ? DBT : t);

// ---------- hero track (x along the street) ----------
const HOOK_X = (ht) => 7.8 - 1.9 * ht;
const WHAT_X = (t) => lerp(6.0, -6.3, seg(t, T_NOT, 17.95));
const STEP2_X = -4.6;
const CLIMB0 = 23.0, FL_DUR = 0.72; // flight k from CLIMB0 + k*FL_DUR
const STEP1_X = (t) => lerp(8.2, 1.0, seg(t, T_LEAVE, 12.85));
const heroCamX = (t) => (t < T_BEGIN ? HOOK_X(hookT(t)) : WHATIF(t) ? WHAT_X(t) : t >= 10.4 && t < T_NOT ? STEP1_X(t) : 0);

// ---------- wave state ----------
const XF_KEYS = [[26.5, 48], [27.78, 28], [29.4, 9.5], [29.75, 7.6], [31.25, 4.3], [31.95, 1.0], [32.85, -3.5], [33.75, -7.4], [35.5, -17], [38.5, -45]];
const C_KEYS = [[26.5, 5.6], [29.4, 5.6], [31.2, 3.6], [33.75, 2.5], [35.5, 1.2], [37.5, 0.3]];
const keyLerp = (K, t) => { if (t <= K[0][0]) return K[0][1]; for (let i = 0; i < K.length - 1; i++) if (t <= K[i + 1][0]) return lerp(K[i][1], K[i + 1][1], (t - K[i][0]) / (K[i + 1][0] - K[i][0])); return K[K.length - 1][1]; };
const xfInv = (x) => { for (let i = 0; i < XF_KEYS.length - 1; i++) { const [ta, xa] = XF_KEYS[i], [tb, xb] = XF_KEYS[i + 1]; if (x <= xa && x >= xb) return lerp(ta, tb, (xa - x) / (xa - xb)); } return 99; };
function waveState(t) {
  if (t < T_BEGIN) { const ht = hookT(t); return { S0: -0.5, active: true, xf: 16 - 4.73 * ht, FL: 1.5, C: 10.5, curl: smooth(seg(ht, 1.5, 2.62)) * 0.85, mode: 'hook', ht }; }
  if (WHATIF(t)) { const u = seg(t, T_NOT, 17.95); return { S0: -3.2, active: true, xf: lerp(30, -4.6, u), FL: 4.6, C: 4.6, curl: 0.25 + 0.6 * smooth(seg(t, 17.3, 17.95)), mode: 'what' }; }
  const ts = stateT(t);
  let S0 = lerp(-0.5, -3.2, smooth(seg(ts, 3.55, 5.9))); if (ts > 26.5) S0 = lerp(-3.2, -0.5, smooth(seg(ts, 37.6, 39.4)));
  if (ts < 26.5) return { S0, active: false, xf: 999, FL: -9, C: 0, curl: 0, mode: 'real' };
  const FL = lerp(4.6, -0.6, smooth(seg(ts, T_REMAIN - 0.1, 39.4)));
  return { S0, active: ts < 39.5, xf: keyLerp(XF_KEYS, ts), FL, C: keyLerp(C_KEYS, ts) * (1 - seg(ts, 36, 38)), curl: 0.25 + 0.15 * Math.sin(ts * 2), mode: 'real' };
}
function waveH(x, z, t, W, dep = null) {
  let h = W.S0 + 0.06 * Math.sin(1.1 * x + 0.35 * z - 1.6 * t) + 0.04 * Math.sin(0.8 * z - 0.6 * x - 1.2 * t + 1.3) + 0.02 * Math.sin(2.6 * x + 1.9 * z - 3.0 * t);
  const d0 = dep ?? terrain(x, z); h = lerp(Math.max(h, W.S0), h, clamp(-(d0 - W.S0) / 0.6, 0, 1)); // calm at the shoreline
  if (!W.active) return h;
  const d = x - W.xf; const face = smooth(seg(d, -0.3, 0.45));
  if (face <= 0) return h;
  const turb = 0.16 * Math.sin(1.7 * x - 2.4 * t + z * 0.8) + 0.1 * Math.sin(0.9 * x + 1.3 * z + 3.1 * t) + 0.06 * Math.sin(3.3 * x - 4 * t);
  const w = 1.4 + 0.45 * W.C, c0 = 0.5 * w; const crest = W.C * Math.exp(-(((d - c0) / (d < c0 ? w : 1.8 * w)) ** 2));
  const body = Math.max(h, W.FL + turb * clamp(W.FL - d0, 0, 1));
  return lerp(h, body + crest, face);
}

// ---------- shaders ----------
const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.28 }, grain: { value: 0.02 }, sat: { value: 1.12 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs * 0.08);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease, rel] ; rel 'H' = x relative to the hero track (hook / what-if) ----------
const CK = [
  // hook: extreme close-up on the screaming face -> pull back to reveal the wall of water
  [0.0, [-0.95, 1.4, 1.42], [-0.2, 1.42, 0.65], 40, null, 'H'],
  [0.32, [-1.05, 1.42, 1.5], [-0.2, 1.45, 0.6], 40, null, 'H'],
  [1.45, [2.6, 5.0, 19.5], [3.4, 5.2, 0.0], 52, 'out', 'H'],
  [2.62, [1.6, 4.6, 17.0], [2.4, 4.8, 0.0], 52, null, 'H'],
  // calm beach (after the rewind)
  [T_BEGIN, [9.0, 1.7, 9.8], [9.0, 0.1, 0.0], 46],
  [5.9, [11.0, 1.4, 11.2], [11.6, -0.6, 0.0], 46],
  [6.4, [10.8, 1.5, 11.4], [11.0, -0.5, 0.0], 46],
  [7.85, [11.6, 0.9, 8.2], [12.3, -1.2, -0.4], 44],
  [8.82, [11.9, 0.8, 7.6], [12.5, -1.3, -0.4], 44],
  [9.0, [6.6, 1.5, 3.6], [8.1, 1.05, 0.4], 40, 'whip'],
  [10.3, [6.8, 1.5, 3.4], [8.1, 1.05, 0.4], 40],
  [10.6, [0.2, 2.0, 9.4], [0.0, 0.8, 0.0], 46, 'whip', 'H'],
  [12.8, [0.0, 2.0, 9.2], [-0.2, 0.8, 0.0], 46, null, 'H'],
  // what-if (grayscale): run toward the camera with the wave behind; high view down the street; side catch
  [12.9, [-4.4, 1.6, 2.9], [6.0, 2.6, -2.0], 50, 'whip', 'H'],
  [14.3, [-4.6, 1.7, 3.0], [6.0, 2.8, -2.0], 50, null, 'H'],
  [14.45, [3.5, 5.0, 25.0], [4.0, 4.0, -1.0], 52, 'whip', 'H'],
  [16.6, [3.0, 5.0, 23.0], [3.6, 4.0, -1.0], 52, null, 'H'],
  [16.8, [2.8, 4.2, 18.0], [3.8, 4.2, -1.0], 52, 'whip', 'H'],
  [17.95, [2.4, 4.2, 17.0], [3.2, 4.2, -1.0], 52, null, 'H'],
  // step 2: tired on the street, look around, the tall buildings
  [T_STEP2, [-3.9, 1.5, 5.4], [-4.6, 0.95, 0.6], 44],
  [T_STEP2 + 0.01, [-3.9, 1.5, 5.4], [-4.6, 0.95, 0.6], 44],
  [19.5, [-3.6, 1.5, 5.8], [-4.5, 1.0, 0.6], 44],
  [20.3, [-3.5, 1.7, 6.6], [-4.8, 1.3, 0.4], 46],
  [21.0, [-4.5, 2.6, 13.5], [-9.5, 5.0, -2.5], 52, 'whip'],
  [21.75, [-5.0, 2.8, 14.5], [-10.2, 5.0, -2.5], 52],
  [22.45, [-9.0, 5.0, 21.0], [-17.5, 9.5, -6.0], 56, 'whip'],
  [22.9, [-9.0, 5.2, 21.0], [-17.5, 10.0, -6.0], 56],
  // step 3: climbing in the cutaway garage
  [23.05, [-7.6, 2.6, 12.0], [-8.8, 2.4, -1.0], 50, 'whip'],
  [24.6, [-7.8, 5.4, 12.5], [-9.0, 4.8, -1.0], 50],
  [25.3, [-7.4, 8.9, 10.5], [-8.6, 8.2, -1.6], 48],
  [26.2, [-5.6, 9.7, 5.4], [-7.8, 9.1, -2.2], 44],
  // the wave comes: wide shot from the sea side, then the hero, then following the front
  [26.9, [-5.0, 7.0, 34.0], [1.0, 5.0, -3.0], 52, 'whip', 'W'],
  [28.7, [-7.0, 7.0, 32.0], [-1.0, 5.0, -3.0], 52, null, 'W'],
  [28.85, [-5.4, 9.8, 5.6], [-7.8, 9.1, -2.2], 44, 'whip'],
  [29.4, [-5.5, 9.8, 5.8], [-7.8, 9.1, -2.2], 44],
  [29.55, [10.5, 4.2, 15.5], [7.6, 2.6, -1.5], 50, 'whip'],
  [31.0, [6.0, 3.8, 14.5], [3.6, 2.4, -1.5], 50],
  [32.0, [2.2, 4.0, 14.5], [0.4, 2.6, -1.8], 50],
  [33.3, [-2.0, 4.6, 15.5], [-3.6, 3.0, -2.5], 50],
  // the garage holds
  [33.6, [-4.0, 5.4, 21.5], [-9.6, 5.0, -2.0], 52, 'whip'],
  [34.85, [-4.5, 5.6, 21.0], [-9.6, 5.0, -2.0], 52],
  [35.1, [-6.6, 3.2, 10.5], [-9.4, 3.2, -1.0], 48, 'whip'],
  [36.15, [-6.9, 3.4, 10.8], [-9.4, 3.4, -1.0], 48],
  [36.4, [-3.2, 4.6, 15.5], [-8.8, 4.2, -1.6], 50, 'whip'],
  [37.55, [-3.4, 4.8, 15.8], [-8.8, 4.4, -1.6], 50],
  // waiting it out, then celebration and pull-back
  [37.8, [-4.4, 9.4, 11.5], [-8.6, 6.4, -1.8], 50, 'whip'],
  [39.6, [-4.6, 9.6, 11.0], [-8.6, 6.8, -1.8], 50],
  [39.85, [-5.8, 9.8, 5.6], [-8.0, 9.0, -2.0], 44, 'whip'],
  [41.6, [-5.6, 9.9, 6.0], [-8.0, 9.1, -2.0], 44],
  [44.0, [-1.5, 12.5, 23.0], [-8.0, 6.0, -2.0], 52],
];
function keyWorld(k, t) { if (k[5] !== 'H' && k[5] !== 'W') return [k[1], k[2]]; const hx = k[5] === 'W' ? waveState(t).xf : heroCamX(t); return [[k[1][0] + hx, k[1][1], k[1][2]], [k[2][0] + hx, k[2][1], k[2][2]]]; }
function camAt(t) {
  const tk = t < T_BEGIN ? hookT(t) : t; // the camera rewinds with the hook
  if (tk <= CK[0][0]) { const [p, q] = keyWorld(CK[0], t); return [p, q, CK[0][3]]; }
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (tk <= b[0]) { const u = (tk - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : b[4] === 'out' ? 1 - Math.pow(1 - u, 4) : smoother(u);
      const [pa, ta] = keyWorld(a, t), [pb, tb] = keyWorld(b, t);
      return [pa.map((v, j) => lerp(v, pb[j], k)), ta.map((v, j) => lerp(v, tb[j], k)), lerp(a[3], b[3], k)]; } }
  const L = CK[CK.length - 1]; const [p, q] = keyWorld(L, t); return [p, q, L[3]];
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe8f2, 45, 190);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.05, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3a8ee8) }, hor: { value: new THREE.Color(0xd8f0f8) }, storm: { value: 0 }, tt: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float storm, tt; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.06,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.6)); vec2 q = vP.xz/(vP.y+0.25)*2.0 + vec2(tt*0.02, 0.0); float cl = fbm(q);
        c = mix(c, mix(vec3(1.0), vec3(0.55,0.6,0.68), storm), smoothstep(0.52 - storm*0.2,0.8,cl)*smoothstep(0.0,0.3,vP.y)*(0.6+storm*0.3)); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe8f4ff, 0x9a8a60, 1.2); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.7); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 90 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcdcff, 0.6); fill.position.set(6, 3, 20); scene.add(fill);

  // ---------- town ground (asphalt + sidewalk), back half z <= ZC ----------
  const tCon = TX.concrete(12, '#6a6864'); for (const k of ['map', 'bump']) { tCon[k].wrapS = tCon[k].wrapT = THREE.RepeatWrapping; tCon[k].repeat.set(14, 6); }
  const asphaltM = new THREE.MeshStandardMaterial({ map: tCon.map, bumpMap: tCon.bump, bumpScale: 0.8, roughness: 0.9, color: 0x9a9894 });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(80, 44), asphaltM); road.rotation.x = -Math.PI / 2; road.position.set(-34.4, 0, ZC - 22); road.receiveShadow = true; scene.add(road);
  const tTile = TX.tiles(13, '#d8d0c0', '#c2b8a6'); tTile.map.wrapS = tTile.map.wrapT = THREE.RepeatWrapping; tTile.map.repeat.set(30, 1);
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(80, 1.75), new THREE.MeshStandardMaterial({ map: tTile.map, roughness: 0.85 })); walk.rotation.x = -Math.PI / 2; walk.position.set(-34.4, 0.012, ZC - 0.875); walk.receiveShadow = true; scene.add(walk);
  box(scene, 80, 0.06, 0.12, sm(0xb8b0a0), -34.4, 0.03, ZC - 1.75).receiveShadow = true; // curb
  for (let x = -60; x < 5; x += 2.2) { const d = box(scene, 1.2, 0.006, 0.12, sm(0xf4f2e8, { roughness: 0.7 }), x, 0.004, -3.2); d.receiveShadow = true; }
  const puddles = []; { const pm = new THREE.MeshStandardMaterial({ color: 0x5a6a78, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.75, depthWrite: false });
    const r = rng(77); for (let i = 0; i < 16; i++) { const p = new THREE.Mesh(new THREE.CircleGeometry(0.4 + r() * 0.8, 20), pm); p.rotation.x = -Math.PI / 2; p.scale.set(1, 0.5 + r() * 0.5, 1); p.position.set(-14 + r() * 19, 0.02, -4 + r() * 5); scene.add(p); puddles.push(p); } }

  // ---------- beach + seabed (height grid) ----------
  const tSand = TX.sand(10);
  const sandM = new THREE.MeshStandardMaterial({ map: tSand.map, bumpMap: tSand.bump, bumpScale: 1.5, vertexColors: true, roughness: 0.95 });
  const sandCol = (y, x) => { const c = new THREE.Color(); if (y > -0.3) c.setRGB(1.0, 0.97, 0.9); else if (y > -0.9) c.setRGB(0.86, 0.78, 0.62); else c.setRGB(0.78, 0.74, 0.62).lerp(new THREE.Color(0.5, 0.62, 0.58), clamp(-(y + 0.9) / 4)); return c; };
  function heightGrid(x0, x1, z0, z1, nx, nz) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const y = terrain(x, z) - (x < 5.6 ? 0.02 : 0); p.setY(i, y); uv.setXY(i, x / 3, z / 3); const c = sandCol(y, x); cols.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals(); return g;
  }
  const terr = new THREE.Mesh(heightGrid(5.0, 95, -44, ZC, 270, 60), sandM); terr.receiveShadow = true; scene.add(terr);
  // section face at z = ZC (cutaway): asphalt + soil in town, sand on the beach
  { const nx = 500, x0 = -60, x1 = 95; const pos = [], col = [], uv = [], idx = [];
    for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx); const top = terrain(x, ZC); const town = x < 5.6;
      for (const [y, k] of [[top, 0], [top - (town ? 0.18 : 0.25), 1], [-24, 2]]) { pos.push(x, y, ZC); uv.push(x / 2.5, y / 2.5); let c;
        if (k === 0) c = town ? new THREE.Color(0x4a4a4c) : sandCol(top, x); else if (k === 1) c = town ? new THREE.Color(0x3a3a3c) : sandCol(top, x).multiplyScalar(0.9); else c = new THREE.Color(0xa07a4a);
        if (k > 0 && !town) c.lerp(new THREE.Color(0xa07a4a), clamp((top - y) / 7)); if (k === 1 && town) c = new THREE.Color(0xb89a6a); col.push(c.r, c.g, c.b); }
      if (i < nx) { const a = i * 3; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const tS = TX.soil(7, '#d8b880'); scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tS.map, bumpMap: tS.bump, bumpScale: 1.5, vertexColors: true, roughness: 0.95 })));
    // pipes, stones and shells in the section
    const r = rng(14); const stM = sm(0xc8b8a0, { flatShading: true, roughness: 0.9 }); for (let i = 0; i < 260; i++) { const x = -40 + r() * 95; const top = terrain(x, ZC); const y = top - 0.35 - Math.pow(r(), 1.2) * 6; if (y < -8.5) continue; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.08, 0), stM); s.position.set(x, y, ZC + 0.005); s.scale.z = 0.4; scene.add(s); }
    for (let i = 0; i < 20; i++) { const x = 8 + r() * 40; const y = terrain(x, ZC) - 0.5 - r() * 3; const sh = makeShell(); sh.rotation.set(Math.PI / 2, 0, r() * 6); sh.position.set(x, y, ZC + 0.01); scene.add(sh); }
    const pipe = cyl(scene, 0.25, 0.25, 70, sm(0x6a7a8a, { roughness: 0.5 }), -25, -1.6, ZC - 0.2, 16); pipe.rotation.z = Math.PI / 2; const pipe2 = cyl(scene, 0.12, 0.12, 70, sm(0xc8662a, { roughness: 0.5 }), -25, -0.9, ZC - 0.1, 12); pipe2.rotation.z = Math.PI / 2; }

  // ---------- water ----------
  const CX = 0.3, CZ = 0.42; const NWX = 280; const WXW = CX * NWX;
  function waterGrid(z0, z1) { const nz = Math.round((z1 - z0) / CZ); const g = new THREE.PlaneGeometry(WXW, z1 - z0, NWX, nz); g.rotateX(-Math.PI / 2); g.translate(0, 0, (z0 + z1) / 2); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); g.userData.base = g.attributes.position.array.slice(); return g; }
  const waterM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0.05, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  const wBack = new THREE.Mesh(waterGrid(ZC - 24, ZC), waterM); wBack.renderOrder = 4; wBack.frustumCulled = false; scene.add(wBack);
  const farSea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 1400), new THREE.MeshStandardMaterial({ color: 0x1f8ab0, roughness: 0.2 })); farSea.rotation.x = -Math.PI / 2; farSea.position.set(0, -0.5, -700 + ZC - 23.6); scene.add(farSea);
  const farSea2 = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), farSea.material); farSea2.rotation.x = -Math.PI / 2; farSea2.position.set(700 + 50, -0.5, 0); scene.add(farSea2);
  const shallow = new THREE.Color(0x7ff0e0), mid = new THREE.Color(0x2ec0d0), deep = new THREE.Color(0x1478b0), foam = new THREE.Color(0xf4ffff), mud = new THREE.Color(0x8a8a62), mudDeep = new THREE.Color(0x5a6a52);
  const col = new THREE.Color();
  function waterCol(x, y, dep, Wv, t) {
    const townK = Wv.active ? clamp((7 - x) / 5) * clamp((x - Wv.xf - 0.5) / 2) : 0;
    col.copy(shallow).lerp(mid, clamp(dep / 1.6)).lerp(deep, clamp((dep - 1.6) / 2.2));
    if (townK > 0) col.lerp(mud, townK * 0.75).lerp(mudDeep, townK * clamp((dep - 2) / 3) * 0.5);
    if (Wv.active) { const d = x - Wv.xf; const top = Wv.FL + Wv.C; const cr = Wv.C > 0.5 ? clamp((y - (Wv.FL + Wv.C * 0.55)) / (Wv.C * 0.35)) : 0; const n = 0.5 + 0.5 * Math.sin(x * 2.3 + t * 2) * Math.sin(x * 0.7 - t * 3.1 + y);
      col.lerp(foam, Math.max(cr * 0.85, d > -0.5 && d < 1.2 ? 0.7 : 0, d > 0 && d < 9 && Wv.FL > Wv.S0 + 0.5 ? n * 0.35 * clamp(1 - d / 9) : 0)); }
    if (dep < 0.25) col.lerp(foam, clamp(1 - dep / 0.25) * 0.8);
    return col;
  }
  function updWater(mesh, ox, t, Wv) {
    const g = mesh.geometry, p = g.attributes.position, c = g.attributes.color, B = g.userData.base;
    for (let i = 0; i < p.count; i++) { const x = B[i * 3] + ox, z = B[i * 3 + 2]; const d = terrain(x, z); const y = waveH(x, z, t, Wv, d); p.setXYZ(i, x, y, z); const cc = waterCol(x, y, y - d, Wv, t); c.setXYZ(i, cc.r, cc.g, cc.b); }
    p.needsUpdate = true; c.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
  }
  // section curtain at z = ZC
  const NCR = 10; const curtG = new THREE.BufferGeometry(); { const pos = new Float32Array((NWX + 1) * (NCR + 1) * 3), cl = new Float32Array((NWX + 1) * (NCR + 1) * 4), idx = [];
    for (let i = 0; i < NWX; i++) for (let j = 0; j < NCR; j++) { const a = i * (NCR + 1) + j, b = a + NCR + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    curtG.setAttribute('position', new THREE.BufferAttribute(pos, 3)); curtG.setAttribute('color', new THREE.BufferAttribute(cl, 4)); curtG.setIndex(idx); }
  const curtM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const curt = new THREE.Mesh(curtG, curtM); curt.renderOrder = 5; curt.frustumCulled = false; scene.add(curt);
  const lineG = new THREE.BufferGeometry(); { const idx = []; for (let i = 0; i < NWX; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } lineG.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NWX + 1) * 2 * 3), 3)); lineG.setIndex(idx); }
  const surfLine = new THREE.Mesh(lineG, new THREE.MeshBasicMaterial({ color: 0xeaffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); surfLine.renderOrder = 6; surfLine.frustumCulled = false; scene.add(surfLine);
  const cTop = new THREE.Color(0x8af0ff), cBot = new THREE.Color(0x0a3a7a), mTop = new THREE.Color(0xb8b088), mBot = new THREE.Color(0x4a4a32);
  function updCurtain(ox, t, Wv) {
    const p = curtG.attributes.position, c = curtG.attributes.color, lp = lineG.attributes.position; const cc = new THREE.Color(), c2 = new THREE.Color();
    for (let i = 0; i <= NWX; i++) { const x = (i - NWX / 2) * CX + ox; const d = terrain(x, ZC); const top = waveH(x, ZC, t, Wv, d); const bot = Math.min(d, top);
      const townK = Wv.active ? clamp((7 - x) / 5) * clamp((x - Wv.xf - 0.5) / 2) : 0; const al = 0.46 + 0.42 * (Wv.active ? clamp((top - Math.max(Wv.FL, Wv.S0) - 0.3) / 2.5) : 0);
      for (let j = 0; j <= NCR; j++) { const u = j / NCR; const y = lerp(top, bot, u); const k = i * (NCR + 1) + j; p.setXYZ(k, x, y, ZC + 0.002);
        cc.copy(cTop).lerp(cBot, clamp((top - y) / 5.5)); if (townK > 0) { c2.copy(mTop).lerp(mBot, clamp((top - y) / 4.5)); cc.lerp(c2, townK * 0.8); }
        if (Wv.active) { const dd = x - Wv.xf; if (dd > -0.4 && dd < 0.9) cc.lerp(foam, 0.6 * clamp(1 - Math.abs(dd - 0.2) / 0.7)); }
        c.setXYZW(k, cc.r, cc.g, cc.b, al); }
      lp.setXYZ(i * 2, x, top + 0.03, ZC + 0.004); lp.setXYZ(i * 2 + 1, x, top - (top > d + 0.03 ? 0.06 : 0), ZC + 0.004); }
    p.needsUpdate = true; c.needsUpdate = true; lp.needsUpdate = true; curtG.computeBoundingSphere();
  }
  const lip = makeLip(24); scene.add(lip);

  // ---------- town ----------
  const garage = makeGarage(); garage.position.set(GX, 0, GZ); scene.add(garage); const GU = garage.userData;
  const tower = makeTower(8, 7, 9, '#efe2c8', 3); tower.position.set(-23.5, 0, -8.5); scene.add(tower);
  const houses = [[-3.5, -6.0, 4.4, 4.0, '#f2c8a8', '#a83a2e', 4], [1.6, -7.4, 3.8, 3.6, '#a8d0e8', '#3a5a7a', 5]].map(([x, z, w, d, c, rc, s]) => { const h = makeHouse(w, d, c, rc, s, { h: 2.6 }); h.position.set(x, 0, z); scene.add(h); return h; });
  { // background town + hills
    const r = rng(23); const bgCols = ['#e8dcc8', '#d8e4ec', '#f0d8c8', '#e0e8d0', '#f4ecd8'];
    for (let i = 0; i < 11; i++) { const fl = 3 + Math.floor(r() * 7); const t = makeTower(6 + r() * 4, 6, fl, bgCols[i % 5], 30 + i); t.position.set(-62 + i * 6.4 + r() * 2, 0, -24 - r() * 8); scene.add(t); }
    const hillM = sm(0x6a9a5a, { flatShading: true, roughness: 0.95 }); for (let i = 0; i < 8; i++) { const h = new THREE.Mesh(new THREE.SphereGeometry(18 + r() * 14, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), hillM); h.position.set(-90 + i * 22, -2, -70 - r() * 20); h.scale.y = 0.5 + r() * 0.3; scene.add(h); }
    for (let i = 0; i < 9; i++) { const tr = makeTree(3.2 + r() * 1.5, 40 + i); tr.position.set(-40 + i * 4.8 + r(), 0, -14 - r() * 4); scene.add(tr); } }
  const trees = [[-1.0, -3.6], [3.6, -4.2], [-14.6, -7.6]].map(([x, z], i) => { const tr = makeTree(3.4, 60 + i); tr.position.set(x, 0, z); scene.add(tr); return tr; });
  const lamps = [-5.6, 0.2, 5.2].map((x) => { const l = makeLampPost(); l.position.set(x, 0, -0.35); l.rotation.y = Math.PI; scene.add(l); return l; });
  { const b = makeBench(); b.position.set(2.8, 0, -0.1); scene.add(b); const bs = makeBush(3, 1); bs.position.set(-0.8, 0, -0.6); scene.add(bs); const bs2 = makeBush(4, 0.9); bs2.position.set(-6.2, 0, -0.2); scene.add(bs2); }
  // street cars (they get swept), cars parked inside the garage
  const STREET = [{ x: 4.4, col: 0xe8402a, D: 7.6, dyaw: 0.9 }, { x: 0.9, col: 0xf2c21e, D: 1.6, dyaw: -0.7 }, { x: -2.6, col: 0x2f7ae8, D: 3.0, dyaw: 0.35 }];
  const cars = STREET.map((c) => { const car = makeCar(c.col); car.group.scale.setScalar(0.78); car.group.position.set(c.x, 0, -1.4); scene.add(car.group); shadowAll(car.group); c.th = xfInv(c.x + 1.0); return car; });
  { const gc = [[-3.0, 0, -0.8, 0x8a9aa8], [-0.9, 0, -1.3, 0xf4f4f0], [-2.2, GAR.FH, -1.0, 0x3aa86a], [-3.0, GAR.FH * 2, -0.7, 0xc8482a], [-0.8, GAR.FH * 2, -1.2, 0x5a5a6a], [-2.6, roofY(), -1.3, 0xf2a03a]];
    for (const [x, y, z, c] of gc) { const car = makeCar(c); car.group.scale.setScalar(0.74); car.group.position.set(x, y + 0.01, z); car.group.rotation.y = -Math.PI / 2; garage.add(car.group); shadowAll(car.group); } }
  // beach
  const cafe = makeCafe(); cafe.position.set(7.2, terrain(7.2) - 0.05, -2.8); scene.add(cafe); const cafeRoof = cafe.userData.roof;
  const palms = [[6.2, -1.2, 4.4, 1, 0.3, 0.4], [9.0, -5.0, 4.8, 2, 0.4, -0.6], [5.6, -6.0, 4.0, 3, 0.25, 2.4]].map(([x, z, h, s, l, ry]) => { const p = makePalm(h, s, l); p.position.set(x, terrain(x, z) - 0.05, z); p.rotation.y = ry; scene.add(p); return p; });
  const umbrellas = [[7.9, -1.0, '#e8402a'], [9.3, -2.6, '#2f8ae8']].map(([x, z, c], i) => { const u = makeUmbrella(c, '#ffffff', i + 1); u.position.set(x, terrain(x, z) - 0.1, z); scene.add(u); u.userData.x0 = x; u.userData.z0 = z; return u; });
  const towels = [[7.4, -0.3, '#2f8ae8'], [8.6, -1.6, '#e8402a']].map(([x, z, c]) => { const tw = makeTowel(c); tw.position.set(x, terrain(x, z) + 0.01, z); tw.rotation.set(0, 0.3, -Math.atan(0.2)); scene.add(tw); return tw; });
  const ball = makeBall(); scene.add(ball);
  // seabed life (exposed when the water recedes)
  { const r = rng(55); const rockM = sm(0x7a8478, { flatShading: true, roughness: 0.9 });
    for (let i = 0; i < 40; i++) { const x = 10.2 + r() * 30, z = -r() * 18 + 0.8; const d = terrain(x, z); const s = 0.12 + r() * 0.35; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 1), rockM); st.position.set(x, d + s * 0.2, Math.min(z, ZC - 0.3)); st.scale.y = 0.6; st.castShadow = true; scene.add(st); }
    for (let i = 0; i < 14; i++) { const sf = makeStarfish([0xff6a4a, 0xffb02a, 0xff5a9a][i % 3]); const x = 10.5 + r() * 8, z = -r() * 4 + 0.6; sf.position.set(x, terrain(x, z) + 0.02, z); sf.rotation.y = r() * 6; scene.add(sf); }
    for (let i = 0; i < 12; i++) { const sh = makeShell(); const x = 8.5 + r() * 8, z = -r() * 5 + 0.6; sh.position.set(x, terrain(x, z), z); sh.rotation.y = r() * 6; scene.add(sh); }
    const weedM = sm(0x3a7a4a, { roughness: 0.8 }); for (let i = 0; i < 30; i++) { const x = 11 + r() * 12, z = -r() * 6 + 0.5; const w = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.5 + r() * 0.5, 3, 6), weedM); w.position.set(x, terrain(x, z) + 0.03, z); w.rotation.set(Math.PI / 2, 0, r() * 6); scene.add(w); } }
  const crab = makeCrab(); scene.add(crab);
  const FISH = [[11.6, -0.4], [13.4, 0.2], [10.9, 0.5], [12.6, -1.4], [14.4, -0.6], [11.9, 0.9], [13.8, -2.0], [15.0, 0.4], [10.6, -1.6]];
  const fishes = FISH.map(([x, z], i) => { const f = makeFish([0xff9a1f, 0xffd21f, 0x4ac8ff, 0xff5a7a, 0x9a7aff][i % 5], 1.6); shadowAll(f); scene.add(f); f.userData.x = x; f.userData.z = z; return f; });
  // debris carried by the flood
  const planks = Array.from({ length: 16 }, (_, i) => { const p = makePlank(i); scene.add(p); return p; });

  // ---------- people ----------
  const hero = new Char3D({ smooth: true, coat: '#35b0e8', pants: '#f29a2a', shoes: '#f4f4f4', sole: '#e8402a', coatLen: 0, hair: '#4a2a18', skin: '#f2c49b', cuff: '#35b0e8', patches: [] });
  const t1 = new Char3D({ smooth: true, coat: '#f25a8a', pants: '#f2c49b', skirt: '#f2d03a', shoes: '#ffffff', sole: '#e8a0b0', coatLen: 0, hair: '#c86a2a', skin: '#f4cca8', hat: 'bonnet', hatColor: '#f4e0a0' });
  const t2 = new Char3D({ smooth: true, coat: '#7ad84a', pants: '#2f5ac8', shoes: '#3a2a1a', sole: '#1a1a1a', coatLen: 0, hair: '#2a1a10', skin: '#d8a07a', mustache: '#2a1a10', hat: 'flatcap', hatColor: '#f4f4f4' });
  const people = [hero, t1, t2];
  for (const p of people) { scene.add(p.group); p.group.scale.setScalar(0.8); }
  for (const p of [hero, t2]) { // shorts: bare shins
    for (const kn of p.knees) kn.children.forEach((o) => { if (o.isMesh) o.material = p.M.skin; });
    for (const th of p.legs) { const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.12, 0.08, 16), p.M.pants); cuff.position.y = -0.4; th.add(cuff); } }
  { // hawaiian flowers on the hero's shirt
    const fm = [sm(0xffffff), sm(0xffd21f), sm(0xff6a9a)]; const r = rng(3);
    for (let k = 0; k < 9; k++) { const a = -1.2 + (k % 5) * 0.6 + r() * 0.2, y = 0.12 + Math.floor(k / 5) * 0.28 + r() * 0.1; const fl = new THREE.Group(); for (let j = 0; j < 5; j++) { const pt = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), fm[k % 3]); pt.position.set(Math.cos(j * 1.256) * 0.03, Math.sin(j * 1.256) * 0.03, 0); pt.scale.z = 0.3; fl.add(pt); }
      const rr = 0.215 - y * 0.04; fl.position.set(Math.sin(a) * rr, y, Math.cos(a) * rr * 0.74); fl.rotation.y = a; hero.spine.add(fl); } }
  const shades = new THREE.Group(); { const gm = sm(0x111111, { roughness: 0.2 }); for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 16), gm); l.rotation.x = Math.PI / 2; l.position.set(s * 0.12, 0.31, 0.29); l.scale.set(1.1, 1, 0.8); shades.add(l); } box(shades, 0.1, 0.02, 0.02, gm, 0, 0.33, 0.3); hero.head.add(shades); }
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }

  // ---------- particles ----------
  const foamM = new THREE.MeshStandardMaterial({ color: 0xf6ffff, roughness: 0.55, transparent: true, opacity: 0.95 });
  const foams = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), foamM, 520); foams.frustumCulled = false; foams.renderOrder = 6; scene.add(foams);
  const dropM = new THREE.MeshBasicMaterial({ color: 0xf0ffff, transparent: true, opacity: 0.85 });
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), dropM, 900); drops.frustumCulled = false; drops.renderOrder = 7; scene.add(drops);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.22, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new TsunamiHUD(renderer, W, Hh);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), e3 = new THREE.Euler();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { if (ch.group.parent !== scene) scene.add(ch.group); ch.group.visible = true; ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const gw = (lx, ly, lz) => V3(GX + lx, ly, GZ + lz); // garage local -> world (no rotation)
  const RUN = (ph) => { const p = walkPose(ph, 0.7, 1); p.armR[0] *= 0.8; p.armL[0] *= 0.8; p.armR[1] = 0.35; p.armL[1] = 0.35; p.elbowR = p.elbowL = 0.8; return p; };
  const PANIC = (ph) => { const p = walkPose(ph, 0.75, 1); const w = Math.sin(ph * 1.5); return { ...p, armR: [0.9 + w * 0.4, 2.1, 0], armL: [0.9 - w * 0.4, 2.1, 0], elbowR: 0.5, elbowL: 0.5, spine: [0.05, 0, 0], head: [-0.15, 0, 0] }; };
  const SITF = { legR: [1.5, 0.12], legL: [1.5, 0.16], kneeR: 0.25, kneeL: 0.25, hipY: -0.83, spine: [-0.05, 0, 0] };
  const talk = (t) => (Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const fishInHand = new Map();

  // garage-local hero track during the climb (returns world pos + facing)
  function climbPose(t) {
    const R = roofY();
    if (t < CLIMB0) { // run from the street into the stair bay
      const u = seg(t, 22.5, CLIMB0); const a = V3(STEP2_X, 0, WALKZ), b = V3(GX + 3.75 - 0.6, 0, WALKZ), c = gw(GAR.sx0 + 0.1, 0, GAR.laneA);
      const p = u < 0.75 ? a.clone().lerp(b, u / 0.75) : b.clone().lerp(c, (u - 0.75) / 0.25); return { p, ry: u < 0.75 ? -1.1 : -1.4, ph: (t - 22.5) * 15, mode: 'run' }; }
    for (let k = 0; k < GAR.levels; k++) { const t0 = CLIMB0 + k * FL_DUR, t1 = t0 + FL_DUR;
      if (t < t1) { const u = seg(t, t0, t1 - 0.12); const sp = stairPos(k, u); let z = sp.z;
        if (t > t1 - 0.12 && k < GAR.levels - 1) { const nx = stairPos(k + 1, 0); z = lerp(sp.z, nx.z, seg(t, t1 - 0.12, t1)); }
        return { p: gw(sp.x, sp.y, z), ry: sp.dir < 0 ? -1.25 : 1.25, ph: (t - t0) * 17, mode: 'climb' }; } }
    // on the roof: step off the stair head, then walk to the sea-side parapet
    const tA = CLIMB0 + GAR.levels * FL_DUR; const u = seg(t, tA, tA + 0.75); const a = gw(GAR.sx1 - 0.15, R, GAR.laneA), b = gw(0.2, R, 0.25), c = gw(3.15, R, 0.15);
    const p = u < 0.4 ? a.clone().lerp(b, u / 0.4) : b.clone().lerp(c, (u - 0.4) / 0.6); return { p, ry: u < 0.4 ? -0.3 : u < 1 ? 1.2 : 0.95, ph: (t - tA) * 13, mode: u < 1 ? 'walk' : 'stand' };
  }

  function heroUpdate(t, Wv) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; shades.visible = false; hero.group.rotation.set(0, 0, 0);
    shades.position.set(0, 0, 0); shades.rotation.set(0, 0, 0);
    const lift = () => { shades.visible = true; shades.position.set(0, 0.17, -0.03); shades.rotation.x = -0.35; };
    if (t < T_BEGIN) { // hook: panic run, wave behind
      const ht = hookT(t); const x = HOOK_X(ht); place(hero, x, terrain(x), WALKZ - 0.25, -0.95); p = PANIC(ht * 15); f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; lift();
      hero.group.position.y += Math.abs(Math.sin(ht * 15)) * 0.06;
    } else if (WHATIF(t)) { // what-if: just running forward
      const x = WHAT_X(t); hero.group.visible = t < 17.98; place(hero, x, terrain(x), WALKZ, -1.05); hero.group.visible = t < 17.98; p = t > 16.6 ? PANIC((t - T_NOT) * 14) : RUN((t - T_NOT) * 14); f = { eyes: t > 15.9 ? 'wide' : 'squeeze', mouth: t > 15.9 ? 'scream' : 'open', brow: 'worried' }; lift();
      hero.group.position.y += Math.abs(Math.sin((t - T_NOT) * 14)) * 0.05;
    } else if (t < T_LEAVE) { // on the beach
      const x = 8.2, z = 0.35; let ry = 0.45;
      if (t < T_NOTICE) { p = { armR: [0.4, 0.7, 0], armL: [0.4, 0.7, 0], elbowR: 1.9, elbowL: 1.9, head: [-0.1, 0.3, 0.05] }; f = { eyes: 'open', mouth: 'smile' }; shades.visible = true; }
      else if (t < T_DOWN) { const k = seg(t, T_NOTICE, T_NOTICE + 0.25); lift(); if (t < 3.95) { shades.visible = true; shades.position.set(0, 0.17 * k, -0.03 * k); shades.rotation.x = -0.35 * k; }
        p = { armR: [0.4, 0.7, 0], armL: [lerp(0.4, 2.3, k), lerp(0.7, 0.9, k), 0], elbowL: lerp(1.9, 1.6, k), elbowR: 1.9, head: [0.15, 0.7, 0], spine: [0.1, 0.2, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; if (t > 4.3) { p.armL = [0.6, 0.4, 0]; p.elbowL = 0.4; } }
      else if (t < T_PEOPLE - 0.1) { lift(); p = { armL: [1.65, 0.35, 0], elbowL: 0.08, armR: [0.3, 0.3, 0], head: [0.1, 0.6, 0], spine: [0.05, 0.25, 0] }; f = { eyes: 'wide', mouth: 'open', brow: 'up' }; }
      else if (t < T_YOU) { lift(); const sh = t > 7.4 ? Math.sin(t * 9) * 0.35 : 0; p = { armR: [0.25, 0.3, 0], armL: [0.25, 0.3, 0], head: [0.05, 0.55 + sh, 0], spine: [0, 0.2, 0] }; f = { eyes: 'open', mouth: t > 7.4 ? 'frown' : 'flat', brow: 'worried' }; }
      else if (t < 10.15) { lift(); const tap = Math.abs(Math.sin((t - T_YOU) * 9)) * 0.15; p = { armR: [2.2 + tap, 1.05, 0], elbowR: 0.35, armL: [0.3, 0.3, 0], head: [-0.05, 0.1, 0.1], spine: [-0.05, 0, 0] }; f = { eyes: 'happy', mouth: 'grin', brow: 'angry' }; }
      else { lift(); const k = smooth(seg(t, 10.15, T_LEAVE)); ry = lerp(0.45, -1.15, k); p = { armR: [0.6, 0.2, 0], armL: [0.6, 0.2, 0], elbowR: 1.4, elbowL: 1.4, spine: [0.15 * k, 0, 0], legR: [0.25 * k, 0.05], kneeR: 0.4 * k }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      place(hero, x, terrain(x), z, ry);
    } else if (t < T_STEP2) { // step 1: leave the beach
      const u = seg(t, T_LEAVE, 12.85); const x = STEP1_X(t); const z = lerp(0.35, WALKZ, u); place(hero, x, terrain(x), z, -1.1); p = RUN((t - T_LEAVE) * 14); f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; lift(); hero.group.position.y += Math.abs(Math.sin((t - T_LEAVE) * 14)) * 0.05;
    } else if (t < 22.5) { // step 2: look for a tall building
      place(hero, STEP2_X, 0, WALKZ, 0.1); lift();
      if (t < T_LOOK - 0.1) { const br = Math.sin(t * 9) * 0.04; p = { spine: [0.55 + br, 0, 0], armR: [0.75, 0.15, 0], armL: [0.75, 0.15, 0], elbowR: 0.25, elbowL: 0.25, legR: [0.35, 0.12], legL: [0.35, 0.12], kneeR: 0.6, kneeL: 0.6, hipY: -0.1, head: [-0.45, 0, 0] }; f = { eyes: 'half', mouth: 'open', brow: 'worried' }; }
      else if (t < 21.3) { const look = Math.sin((t - T_LOOK) * 2.6); p = { armR: [0.75, 0.6, 0], elbowR: 1.5, armL: [0.3, 0.25, 0], head: [-0.25, look * 0.8, 0], spine: [-0.05, look * 0.2, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'flat' }; }
      else if (t < 22.0) { hero.group.rotation.y = -0.35; p = { armR: [1.75, 0.45, 0], elbowR: 0.08, armL: [0.3, 0.25, 0], head: [-0.2, -0.55, 0], spine: [0, -0.2, 0] }; f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; }
      else { hero.group.rotation.y = -0.35; p = { armR: [2.6, 0.6, 0], elbowR: 0.08, armL: [0.3, 0.25, 0], head: [-0.5, -0.45, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (t < CLIMB0 + GAR.levels * FL_DUR + 0.75) { // run + climb + walk on the roof
      const c = climbPose(t); place(hero, c.p.x, c.p.y, c.p.z, c.ry); lift();
      if (c.mode === 'climb') { p = RUN(c.ph); p.spine = [0.3, 0, 0]; p.legR[0] += 0.35; p.legL[0] += 0.35; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      else if (c.mode === 'run') { p = RUN(c.ph); f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      else { p = walkPose(c.ph, 0.45); f = { eyes: 'open', mouth: 'smile' }; }
    } else { // on the roof
      const R = roofY(); const s = gw(3.15, R, 0.15); lift();
      if (t < T_REMAIN) { place(hero, s.x, s.y, s.z, 0.95);
        if (t < T_WHEN) { p = { armR: [0.75, 0.6, 0], elbowR: 1.5, armL: [0.3, 0.25, 0], head: [-0.1, 0.35, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'flat' }; }
        else if (t < T_SAFE - 0.1) { const sh = Math.sin(t * 30) * 0.02; p = { armL: [1.7, 0.4, 0], elbowL: 0.08, armR: [0.9, 0.5, 0], elbowR: 1.2, head: [-0.05, 0.45, sh], spine: [-0.1, 0.1, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
        else if (t < T_WATCH) { const j = Math.abs(Math.sin((t - T_SAFE) * 8)) * 0.1; hero.group.position.y += j; p = { armL: [2.6, 0.65, 0], elbowL: 0.2, armR: [0.5, 0.3, 0], elbowR: 1.4 }; f = { eyes: 'happy', mouth: 'grin' }; }
        else if (t < T_BUT) { p = { armR: [1.2, 0.15, 0], armL: [1.2, 0.15, 0], elbowR: 0.5, elbowL: 0.5, spine: [0.2, 0.15, 0], head: [0.25, 0.35, 0] }; f = { eyes: 'wide', mouth: t > T_COVERS ? 'o' : 'wavy', brow: 'up' }; }
        else if (t < T_CALM) { p = { armR: [1.2, 0.15, 0], armL: [1.2, 0.15, 0], elbowR: 0.5, elbowL: 0.5, spine: [0.3, 0.1, 0], head: [0.45, 0.2, 0] }; f = { eyes: t > T_NOREACH ? 'happy' : 'wide', mouth: t > T_NOREACH ? 'grin' : 'o', brow: t > T_NOREACH ? null : 'up' }; }
        else { p = { armR: [0.4, 0.7, 0], armL: [0.4, 0.7, 0], elbowR: 1.9, elbowL: 1.9, head: [-0.05, 0.2, 0.08] }; f = { eyes: 'happy', mouth: 'smile' }; } }
      else if (t < T_CONGRATS - 0.1) { const s2 = gw(2.0, R, 0.0); place(hero, s2.x, s2.y + 0.02, s2.z, 0.25); const nod = Math.sin(t * 3) * 0.06; p = { ...SITF, spine: [0.1 + nod, 0, 0], armR: [0.5, 0.2, 0], armL: [0.5, 0.2, 0], elbowR: 1.0, elbowL: 1.0, head: [0.2 + nod, 0.1, 0.1] }; f = { eyes: t > 38.3 && t < 39.0 ? 'closed' : 'half', mouth: 'flat', brow: 'flat' }; }
      else { const s2 = gw(2.0, R, 0.0); place(hero, s2.x, s2.y, s2.z, 0.25); const j = Math.abs(Math.sin((t - T_CONGRATS) * 7)); hero.group.position.y += j * 0.2; p = { armR: [0.3, 2.5 + j * 0.3, 0], armL: [0.3, 2.5 + j * 0.3, 0], elbowR: 0.3, elbowL: 0.3, legR: [0.2 * j, 0.1], legL: [0.2 * j, 0.1], kneeR: 0.4 * j, kneeL: 0.4 * j }; f = { eyes: 'happy', mouth: 'grin' }; } }
    hero.pose(p); hero.setFace(f);
  }
  // tourists: chat under the umbrella -> run onto the exposed seabed -> grab fish -> rejoice
  const TOUR = [{ ch: t1, x0: 7.0, z0: -0.9, x1: 11.6, z1: -0.1, fish: 0, ry0: 0.6, tp: 7.75, ph: 0 }, { ch: t2, x0: 7.7, z0: -1.4, x1: 13.0, z1: -0.75, fish: 1, ry0: -0.4, tp: 8.05, ph: 1.3 }];
  function touristsUpdate(t) {
    for (const T of TOUR) { const ch = T.ch; const vis = t >= T_BEGIN && t < T_NOT; ch.group.visible = vis; if (!vis) continue;
      let p = {}, f = { eyes: 'open', mouth: 'smile' }; let x = T.x0, z = T.z0, ry = T.ry0;
      if (t < T_GO) { p = { armR: [0.5, 0.3, 0], elbowR: 1.2 + Math.sin(t * 5 + T.ph) * 0.3, armL: [0.2, 0.2, 0], head: [0, Math.sin(t * 1.5 + T.ph) * 0.3, 0] }; f = { eyes: t > 4.5 ? 'wide' : 'happy', mouth: t > 4.5 ? 'grin' : talk(t + T.ph), brow: t > 4.5 ? 'up' : null }; }
      else if (t < T.tp - 0.45) { const u = seg(t, T_GO, T.tp - 0.45); x = lerp(T.x0, T.x1, u); z = lerp(T.z0, T.z1, u); ry = 1.25; p = RUN((t - T_GO) * 13 + T.ph); f = { eyes: 'happy', mouth: 'grin' }; }
      else if (t < T.tp) { x = T.x1; z = T.z1; ry = 0.5; const k = smooth(seg(t, T.tp - 0.45, T.tp - 0.15)); p = { spine: [1.0 * k, 0, 0], armR: [0.9 * k + 0.2, 0.2, 0], armL: [0.9 * k + 0.2, 0.2, 0], elbowR: 0.2, elbowL: 0.2, legR: [0.5 * k, 0.15], legL: [0.5 * k, 0.15], kneeR: 0.9 * k, kneeL: 0.9 * k, hipY: -0.15 * k, head: [-0.2, 0, 0] }; f = { eyes: 'happy', mouth: 'open' }; }
      else { x = T.x1; z = T.z1; ry = 0.3; const j = Math.abs(Math.sin((t - T.tp) * 7 + T.ph)); p = { armR: [2.2, 1.15, 0], elbowR: 0.2, armL: [0.9 + j * 0.4, 0.7, 0], elbowL: 0.4, head: [-0.2, 0, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; ch.group.position.y = 0; }
      place(ch, x, terrain(x, z), z, ry); if (t > T.tp && t < T_NOT) ch.group.position.y += Math.abs(Math.sin((t - T.tp) * 7 + T.ph)) * 0.16;
      if (t >= T_GO && t < T.tp - 0.45) ch.group.position.y += Math.abs(Math.sin((t - T_GO) * 13 + T.ph)) * 0.05;
      ch.pose(p); ch.setFace(f); }
  }
  function fishUpdate(t) {
    fishes.forEach((fi, i) => { const exposed = t > 4.6 && t < T_NOT; fi.visible = exposed; if (!exposed) return; const T = TOUR.find((q) => q.fish === i);
      if (T && t > T.tp - 0.05) { const ch = T.ch; if (fi.parent !== ch.hands[0]) ch.hands[0].add(fi); fi.position.set(0, -0.12, 0.05); fi.rotation.set(0, Math.PI / 2, Math.PI / 2 + Math.sin(t * 14 + i) * 0.35); fi.scale.setScalar(1.6 / 0.8); fi.userData.tail.rotation.y = Math.sin(t * 20 + i) * 0.6; return; }
      if (fi.parent !== scene) scene.add(fi); const x = fi.userData.x, z = fi.userData.z; const ph = t * (6 + hash(i) * 4) + i * 2; const j = Math.max(0, Math.sin(ph)) ** 2;
      fi.position.set(x, terrain(x, z) + 0.06 + j * 0.25, z); fi.rotation.set(Math.PI / 2 - j * 0.6, hash(i * 3) * 6, Math.sin(ph * 1.3) * 0.5); fi.scale.setScalar(1.6); fi.userData.tail.rotation.y = Math.sin(t * 18 + i) * 0.6; });
  }
  // flood-carried objects ----------------------------------------------------
  function carUpdate(t, Wv) {
    const real = Wv.mode === 'real';
    cars.forEach((car, i) => { const c = STREET[i]; const g = car.group; let x = c.x, y = 0, yaw = 0, roll = 0, pitch = 0;
      if (real && t > c.th) { const u = seg(t, c.th, c.th + 2.6); x = c.x - c.D * easeOut(u); yaw = c.dyaw * smooth(u); const sY = waveH(x, -1.4, t, Wv, 0); const fl = Math.max(0, Math.min(sY - 0.55, Wv.FL - 0.45)); y = fl; const fk = clamp(fl / 0.6);
        roll = Math.sin(t * 2.1 + i) * 0.12 * fk; pitch = Math.sin(t * 1.7 + i * 2) * 0.1 * fk + (u < 0.3 ? -0.35 * Math.sin(u / 0.3 * Math.PI) : 0); }
      g.position.set(x, y, -1.4); g.rotation.set(roll, yaw, pitch); });
  }
  function floatUpdate(t, Wv) {
    const real = Wv.mode === 'real' && t > 26.5;
    // café roof
    { const th = xfInv(7.6); let lx = 0, ly = 3.2, rz = 0, ry = Math.PI / 4; if (real && t > th) { const u = seg(t, th, th + 3.5); const wx = 7.2 - 5.6 * easeOut(u); const s = waveH(wx, -2.8, t, Wv) - cafe.position.y; const gnd = terrain(wx) - cafe.position.y; lx = wx - 7.2; ly = Math.max(gnd + 0.62, Math.min(3.2 + 1.2 * Math.sin(u * Math.PI), s + 0.25)); if (u > 0.95 && Wv.FL < 0) ly = gnd + 0.62; rz = 0.25 * Math.sin(t * 1.3) * clamp(s - gnd - 1); ry = Math.PI / 4 + u * 1.4; }
      cafeRoof.position.set(lx, ly, 0); cafeRoof.rotation.set(0, ry, rz); }
    // umbrellas
    umbrellas.forEach((um, i) => { const th = xfInv(um.userData.x0); if (!real || t < th) { um.position.set(um.userData.x0, terrain(um.userData.x0) - 0.1, um.userData.z0); um.rotation.set(0, 0, 0); return; } const u = seg(t, th, th + 4); const x = um.userData.x0 - (8 + i * 3) * easeOut(u); const s = waveH(x, um.userData.z0, t, Wv); um.position.set(x, Math.max(terrain(x) - 0.1, s - 1.6), um.userData.z0); um.rotation.set(0.4 + i, u * 4, 1.3 + Math.sin(t * 2 + i) * 0.3); });
    // planks
    planks.forEach((pl, i) => { const t0 = 29.6 + i * 0.32; const vis = real && t > t0; pl.visible = vis; if (!vis) return; const x0 = keyLerp(XF_KEYS, t0) + 1.2 + hash(i) * 2; const z = -4.5 + hash(i * 3) * 5.6; const x = x0 - 2.2 * Math.min(t - t0, 7) + Math.sin(t + i) * 0.1; const s = waveH(x, z, t, Wv); const g = terrain(x, z) + 0.04; pl.position.set(x, Math.max(g, s + 0.02), z); pl.rotation.set(Math.sin(t * 2 + i) * 0.1 * (s > g ? 1 : 0), i * 1.7 + (t - t0) * 0.3 * (s > g ? 1 : 0), 0); });
    // palms bend in the flow
    palms.forEach((pm, i) => { const th = xfInv(pm.position.x); const k = real && t > th ? Math.sin(Math.PI * seg(t, th, th + 6)) * (1 - seg(t, 37, 39)) : 0; const hk = Wv.mode !== 'real' && Wv.xf < pm.position.x ? 1 : 0; pm.rotation.z = 0.3 * Math.max(k, hk * 0.8); pm.userData.crown.rotation.z = Math.sin(t * 1.2 + i) * 0.04 + (k + hk) * 0.4; pm.userData.crown.rotation.x = Math.cos(t * 0.9 + i) * 0.03; });
    // puddles after the flood
    puddles.forEach((pd) => { pd.visible = Wv.mode === 'real' && t > 39.0; });
  }

  // ---------- particles per frame ----------
  const SPL = [[29.75, 7.0, 3.2, -2.0, 1.4], [31.25, 4.3, 2.6, -1.4, 1.2], [31.95, 0.9, 2.6, -1.4, 1.2], [32.85, -1.4, 3.6, -4.2, 1.5], [33.75, -6.9, 4.6, -1.2, 2.4], [33.95, -6.9, 4.4, -4.0, 1.8], [17.95, -5.8, 2.6, 0.4, 2.0], [2.62, 2.8, 2.6, 0.4, 2.4]];
  function particles(t, Wv) {
    let n = 0; const put = (mesh, x, y, z, sx, sy = sx, sz = sx, rot = 0) => { qq.setFromEuler(e3.set(0, rot, 0)); m4.compose(V3(x, y, z), qq, V3(sx, sy, sz)); mesh.setMatrixAt(n++, m4); };
    // foam on the breaking front
    if (Wv.active && Wv.C > 0.6 && Wv.xf < 120) { const NZ = 26; const top = Wv.FL + Wv.C; const s = Wv.C / 5;
      for (let iz = 0; iz < NZ && n < 500; iz++) { const z = ZC - 0.2 - iz * 0.92 + hash(iz) * 0.3; const gy = Math.max(terrain(Wv.xf - 0.4, z), Wv.S0);
        { const cu = Wv.curl * 0.75; const lx = -2.3 * s, ly = -1.2 * s; const tx = Wv.xf + 1.25 * s + lx * Math.cos(cu) - ly * Math.sin(cu), ty = Wv.FL + Wv.C * 0.97 - 0.95 * s + lx * Math.sin(cu) + ly * Math.cos(cu);
          for (let k = 0; k < 5; k++) { const sc = (0.08 + hash(iz * 7 + k) * 0.12) * clamp(s, 0.6, 1.8) * (0.85 + 0.2 * Math.sin(t * 9 + iz + k)); put(foams, tx + (hash(iz * 13 + k) - 0.5) * 0.6 * s, ty + (hash(iz * 17 + k) - 0.5) * 0.8 * s, z + (hash(iz * 5 + k) - 0.5) * 0.8, sc); } }
        for (let k = 0; k < 0; k++) { const u = k / 6; const y = lerp(gy, top - s * 0.4, u); const x = Wv.xf + 0.15 + u * 0.6 + Math.sin(t * 5 + iz + k) * 0.08; const sc = (0.16 + hash(iz * 7 + k) * 0.2) * (0.8 + 0.25 * Math.sin(t * 9 + iz * 1.7 + k)) * clamp(s, 0.6, 1.6); put(foams, x + (hash(iz * 13 + k) - 0.5) * 0.4, y, z + (hash(iz * 5 + k) - 0.5) * 0.6, sc, sc * 0.8, sc); }
        for (let k = 0; k < 4; k++) { const u = ((t * 1.4 + hash(iz * 3 + k)) % 1); const x = Wv.xf - 0.2 - u * 1.6 * clamp(s, 0.7, 2); const sc = (0.3 - u * 0.18) * clamp(s, 0.7, 1.6); put(foams, x, gy + 0.05, z + Math.sin(k * 2 + iz) * 0.3, sc, sc * 0.35, sc); }
        if (false) for (let k = 0; k < 3; k++) { const x = Wv.xf + 2 + hash(iz * 11 + k) * 9; const y = waveH(x, z, t, Wv) + 0.02; const sc = 0.4 + hash(iz + k * 5) * 0.5; put(foams, x, y, z, sc, sc * 0.18, sc * 0.8, hash(iz * k)); } } }
    foams.count = n; foams.instanceMatrix.needsUpdate = true;
    n = 0;
    // crest spray flying ahead of the lip
    if (Wv.active && Wv.C > 1.2 && Wv.xf < 120) { const s = Wv.C / 5; for (let i = 0; i < 260 && n < 880; i++) { const u = (t * 1.2 + hash(i)) % 1; const z = ZC - 0.3 - hash(i * 3) * 20; const x0 = Wv.xf - 1.6 * s, y0 = Wv.FL + Wv.C + 0.4 * s; const x = x0 - u * (1.5 + hash(i * 5) * 2.5) * s, y = y0 + u * 1.6 * s - 4.5 * u * u * s; put(drops, x, y, z, (1.2 - u) * (0.6 + hash(i * 7)) * clamp(s, 0.8, 1.6)); } }
    for (const [t0, x, y0, z, sz] of SPL) { const u = t - t0; if (u < 0 || u > 1.4) continue; if ((t0 === 17.95) !== WHATIF(t) && !(t0 < 3 && t < T_BEGIN)) continue; if (t0 > 20 && Wv.mode !== 'real') continue; if (t0 < 3 && t >= T_BEGIN) continue;
      const N = Math.round(60 * sz); for (let i = 0; i < N && n < 880; i++) { const a = hash(i * 3 + t0) * 6.283, sp = (0.5 + hash(i * 5 + t0)) * 1.6 * sz, vy = (2.5 + hash(i * 7 + t0) * 3.5) * Math.sqrt(sz); const y = y0 + vy * u - 4.9 * u * u; put(drops, x + Math.cos(a) * sp * u * 0.6 + 0.4 * u, y, Math.min(z + Math.sin(a) * sp * u * 0.6, ZC + 0.6), (1 - u * 0.55) * (0.8 + hash(i) * 1.2) * sz); } }
    drops.count = n; drops.instanceMatrix.needsUpdate = true;
  }

  return {
    render(t) {
      const Wv = waveState(t); const ts = stateT(t);
      const [cpos, ctgt, fov] = camAt(t);
      // ---- water ----
      const ox = Math.round(cpos[0] / CX) * CX + 4;
      updWater(wBack, ox, t, Wv); updCurtain(ox, t, Wv); farSea.position.y = farSea2.position.y = Wv.S0 - 0.02;
      // lip on top of the breaking front
      { const vis = Wv.active && Wv.C > 1.0 && Wv.xf < 100; lip.visible = vis; if (vis) { const s = Wv.C / 5; lip.scale.set(s, s, 1); lip.position.set(Wv.xf + 1.25 * s, Wv.FL + Wv.C * 0.97 - 0.95 * s, ZC); lip.rotation.z = Wv.curl * 0.75; } }
      // ---- objects ----
      carUpdate(ts, Wv); floatUpdate(ts, Wv);
      // strength reveal: columns turn see-through, rebar glows
      { const k = Wv.mode === 'real' ? smooth(seg(ts, T_STRENGTH - 0.1, T_STRENGTH + 0.35)) * (1 - smooth(seg(ts, 37.3, 37.8))) : 0; GU.rebars.forEach((r) => (r.visible = k > 0.01)); GU.colMat.opacity = 1 - 0.62 * k; GU.colMat.depthWrite = k < 0.01; GU.rebarM.emissiveIntensity = k * (0.5 + 0.3 * Math.sin(t * 8)); }
      // crab + ball
      { const a = t * 0.9; const x = 9.6 + Math.sin(a) * 0.5; crab.position.set(x, terrain(x, 0.6) + 0.04, 0.6); crab.visible = !Wv.active || Wv.xf > 12; }
      { const bx = 6.9 + (t > T_BEGIN && t < 6 ? Math.sin(t * 2) * 0.1 : 0); ball.position.set(bx, terrain(bx) + 0.22, -0.2); ball.visible = !(Wv.mode === 'real' && ts > 29.6); }
      fishUpdate(t); touristsUpdate(t); heroUpdate(t, Wv); particles(t, Wv);
      // ---- light ----
      sun.target.position.set(ctgt[0], 0, ctgt[2]); sun.position.set(ctgt[0] + 9, 22, ctgt[2] + 14);
      const storm = Wv.mode === 'what' ? 0.5 : Wv.mode === 'hook' ? 0.6 : smooth(seg(ts, 26.2, 27.4)) * (1 - smooth(seg(ts, 37.8, 39.6)));
      skyMat.uniforms.storm.value = storm; skyMat.uniforms.tt.value = t; skyMat.uniforms.top.value.setHex(0x3a8ee8).lerp(new THREE.Color(0x56708a), storm); skyMat.uniforms.hor.value.setHex(0xd8f0f8).lerp(new THREE.Color(0xb0c0c8), storm); scene.fog.color.copy(skyMat.uniforms.hor.value);
      sun.intensity = 2.7 - storm * 0.9; hemi.intensity = 1.2 - storm * 0.2;
      // ---- grade ----
      grade.uniforms.time.value = t;
      const what = WHATIF(t) ? 1 : 0; grade.uniforms.sat.value = what ? 0.12 : 1.12 - storm * 0.08; grade.uniforms.tint.value.set(what ? 1.06 : 1, what ? 1.0 : 1, what ? 0.88 : 1 + storm * 0.03); grade.uniforms.vignette.value = what ? 0.45 : 0.28; grade.uniforms.contrast.value = what ? 1.15 : 1.06;
      let fl = 0; if (t > T_CRASH - 0.05 && t < T_REW0) fl = smooth(seg(t, T_CRASH - 0.05, T_CRASH + 0.06)); if (t >= T_REW0 && t < T_REW1) fl = 1 - smooth(seg(t, T_REW0, T_REW0 + 0.12)); if (t > 17.9 && t < T_STEP2) fl = smooth(seg(t, 17.9, 18.02)); if (t >= T_STEP2 && t < T_STEP2 + 0.25) fl = 1 - smooth(seg(t, T_STEP2, T_STEP2 + 0.25));
      if (t > 33.72 && t < 34.0) fl = Math.max(fl, (1 - seg(t, 33.72, 34.0)) * 0.25);
      grade.uniforms.flash.value = fl; grade.uniforms.flashCol.value.set(0.96, 1, 1);
      grade.uniforms.vhs.value = t > T_REW0 - 0.02 && t < T_REW1 ? 1 : 0;
      // ---- camera ----
      const [cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cpos); cam.lookAt(...ctgt); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ctgt), a = fp.clone().project(cam); const b = fp.clone().project(camPrev);
      const shake = (t > 0.6 && t < T_CRASH ? Math.sin(t * 41) * 0.012 * seg(t, 0.6, 2.4) : 0) + (Wv.mode === 'real' && ts > 33.72 && ts < 34.6 ? wobble(ts, 33.72, 8, 5) * 0.06 : 0) + (Wv.mode === 'real' && ts > 27.6 && ts < 29.4 ? Math.sin(t * 37) * 0.012 : 0) + (WHATIF(t) && t > 16.8 ? Math.sin(t * 43) * 0.02 : 0);
      if (!DBG) cam.position.y += shake;
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.03) vel.setLength(0.03);
      const jump = Math.hypot(cpos[0] - cp0[0], cpos[1] - cp0[1], cpos[2] - cp0[2]); if (jump > 3) vel.set(0, 0); if (t < 0.35) vel.set(0, 0);
      if (vel.length() < 0.004) vel.set(0, 0); // keep static / slow shots perfectly sharp
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-0.6);
      composer.render();
      hud.draw(t, cam, { ts, Wv, hero, t1, t2, garage, cars, cafe, tower, houses, gw, roofY: roofY(), waveH: (x, z) => waveH(x, z, t, Wv) });
    },
  };
}
