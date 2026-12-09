// «Домашняя АЗС» — dacha cutaway (oil pocket, shaft, basement still, pipes to the mangal and the forest), frog hero «Квакс».
// Style 2 (comic). 9:16, 30 fps. Times = voice-over times (audio/oil_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import * as TX from '../tex.js';
import { applyComic } from '../comic.js';
import { makeHouse, makeTree, makeCar } from './tornado_models.js';
import { makeFence } from './bus_models.js';
import { makeShovel, makeBush } from './well_models.js';
import { OilHUD } from './oil_hud.js';
import { V3, sm, metal, box, cyl, shadowAll, makeFrog, makePipe, makeGreenhouse, makeTomato, makePump, makeDrum, makeCanister, makeStill, makeMangal, makeFanBoard,
  makeWateringCan, makeNozzle, makeHollowTree, makeAZSSign, makeOfficialCar, makeBinoculars, makeFolder } from './oil_models.js';

export const DURATION = 41.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const COMIC = QS.get('style') !== '1'; // style 2 (comic) is the look of this film
const DBT = +QS.get('st') || 0;

// ---------- key times (voice) ----------
const T_DIG = [0.12, 0.55, 1.0, 1.42, 1.86], T_HIT = 2.36, T_OIL = 2.88, T_GUSH = 3.08, T_RICH = 3.62,
  T_BUT = 4.66, T_KNOW = 5.08, T_AUTH = 5.48, T_PLOT = 6.28, T_TAKE = 6.7, T_REW = 7.08, T_REW1 = 7.42,
  T_PUT = 8.16, T_WELL = 8.58, T_GH = 9.08, T_PUMP = 9.84, T_OILW = 10.38, T_QUIET = 10.88, T_HAND = 11.28, T_PUMPW = 11.78,
  T_MASK0 = 12.6, T_MASK = 12.78, T_RAW = 13.96, T_SELL = 14.86, T_SO = 15.44, T_BASE = 15.9, T_ASM = 16.58, T_DIST = 16.98, T_CUBE = 17.64,
  T_RUN = 18.1, T_GAS = 18.54, T_NPZ0 = 19.3, T_NPZ = 19.66, T_SMOKE0 = 20.92, T_GOES = 21.44, T_BLACK = 21.78, T_SMOKE = 22.26, T_STINK = 22.82,
  T_SO2 = 23.2, T_LEAD = 23.96, T_TUBE = 24.38, T_MANGAL = 24.9, T_24 = 25.54, T_FRY = 26.36, T_KEBAB = 26.8,
  T_CARS0 = 27.36, T_STATION = 28.14, T_GO = 28.6, T_MANY = 29.0, T_CARS = 29.8, T_SO3 = 30.62, T_PULL = 31.14, T_HOSE = 31.48, T_FOREST = 32.08,
  T_HIDE = 32.52, T_NOZ = 32.94, T_HOLLOW = 33.58, T_TREE = 33.9, T_CONG = 34.64, T_BUILT = 35.62, T_UNDER = 36.22, T_EMP = 36.94, T_EMP2 = 37.54, T_SUB = 38.44;

// ---------- layout (section plane z = 0, ground y = 0) ----------
const WX = 2.0, WZ = -0.55;                 // well / pump
const GH = { x: 2.0, z: -1.15, W: 2.6, D: 2.1, h: 1.9 };
const RES_Y = -7.4;                          // top of the oil pocket under the well
const BS = { x0: -7.0, x1: -3.0, y0: -2.9, y1: -0.3, d: 3.2 }; // basement (cut open)
const STILL = V3(-4.0, BS.y0, -1.3);
const MG = V3(-1.4, 0, -0.4);                // mangal
const VENT = V3(-7.7, 1.1, 0);
const TREE = V3(-10.5, 0, -0.45);            // hollow tree
const FENCE_X = 4.6, ROAD_X = 6.6;
const NB = V3(-8.75, 0, -1.0);               // neighbour (granny) behind her fence
const DRUM_SUB = V3(3.95, 0, -0.55);         // drum with the «ПОДПИШИСЬ» stencil

const stateT = (t) => (DBT ? DBT : t);
const rewound = (t) => t >= T_REW + 0.22 && t < T_REW1; // world shown in its pre-greenhouse state during the rewind

// day/night (0 = day, 1 = night) — «круглосуточно»
const nightK = (t) => t < 25.6 || t > 26.95 ? 0 : Math.sin(Math.PI * seg(t, 25.6, 26.95)) ** 0.6;
// gusher height
function gushH(t) {
  if (t < T_GUSH || t > T_REW + 0.22) return 0;
  const up = easeOut(seg(t, T_GUSH, T_GUSH + 0.45)) * 6.2 + Math.sin(t * 9) * 0.12 * seg(t, T_GUSH + 0.4, T_GUSH + 0.6);
  return up * (1 - smooth(seg(t, 5.0, 5.7)));
}
const digDepth = (t) => t < 1.42 ? 0.35 * seg(t, 0.1, 1.42) : 0.35 + (-RES_Y - 0.35) * easeIn(seg(t, 1.42, T_HIT));

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.18 }, sat: { value: 1.05 }, contrast: { value: 1.04 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, sat, contrast, flash, vhs; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); c += (h(uv*res)-0.5)*vhs*0.1; }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0))));
      c = mix(c, flashCol, flash); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [0.0, [WX + 0.75, 1.0, 2.9], [WX, 1.12, -0.9], 46],
  [1.0, [WX + 0.8, 0.9, 4.9], [WX, 0.25, -0.6], 46],
  [1.42, [WX + 0.5, 0.3, 6.4], [WX, -0.9, -0.3], 46],
  [2.2, [WX + 0.3, -5.2, 5.2], [WX, -6.3, 0], 46, 'whip'],
  [2.85, [WX + 0.3, -5.9, 4.7], [WX, -6.9, 0], 44],
  [3.25, [WX + 1.2, 2.2, 11.5], [WX, 3.4, -0.5], 50, 'whip'],
  [4.5, [WX + 1.6, 3.2, 12.5], [WX, 4.4, -0.5], 50],
  [5.25, [WX + 3.6, 2.2, 10.5], [WX + 2.0, 1.6, -1.2], 46, 'whip'],
  [6.1, [WX + 3.8, 2.0, 9.6], [WX + 2.1, 1.5, -1.3], 44],
  [6.45, [WX + 0.6, 1.3, 4.2], [WX, 1.0, -1.0], 40, 'whip'],
  [7.05, [WX + 0.5, 1.25, 3.8], [WX, 1.05, -1.0], 40],
  [7.5, [WX + 0.6, 1.5, 5.0], [WX, 1.1, -1.2], 44],
  [8.1, [WX + 0.9, 2.6, 7.4], [WX, 2.0, -1.2], 48],
  [8.9, [WX + 0.9, 1.0, 7.0], [WX, -0.3, -0.8], 48],
  [9.6, [WX + 0.8, 1.8, 6.6], [WX, 1.0, -1.1], 46],
  [9.95, [WX + 0.5, 1.45, 3.9], [WX, 1.05, -1.2], 42, 'whip'],
  [10.5, [WX + 0.45, 0.55, 4.6], [WX, -0.1, -0.9], 46],
  [11.7, [WX + 0.7, 1.1, 3.6], [WX - 0.1, 0.85, -1.0], 42],
  [12.4, [WX + 0.8, 1.2, 3.5], [WX - 0.1, 0.9, -1.0], 42],
  [12.75, [WX + 0.9, 1.8, 6.4], [WX + 0.1, 1.2, -1.8], 46, 'whip'],
  [13.65, [WX + 0.9, 1.75, 6.0], [WX + 0.1, 1.2, -1.8], 46],
  [13.95, [WX + 0.4, 1.35, 3.2], [WX - 0.05, 1.0, -1.2], 40, 'whip'],
  [15.3, [WX + 0.35, 1.3, 2.9], [WX - 0.05, 1.0, -1.2], 40],
  [15.85, [-3.4, -1.0, 6.4], [-4.7, -1.7, -1.0], 48, 'whip'],
  [16.5, [-3.9, -1.2, 6.8], [-4.8, -1.7, -1.2], 48],
  [17.7, [-4.0, -1.1, 6.0], [-4.6, -1.6, -1.2], 46],
  [18.2, [-4.4, -1.6, 3.6], [-4.8, -1.9, -1.1], 42, 'whip'],
  [19.2, [-4.5, -1.7, 3.3], [-4.85, -2.05, -1.1], 42],
  [20.85, [-4.6, -0.6, 9.8], [-4.8, -1.2, -1.0], 50],
  [21.3, [-6.6, 1.9, 8.0], [-7.6, 1.5, -1.0], 46, 'whip'],
  [22.6, [-7.2, 2.3, 8.6], [-7.9, 2.0, -1.0], 46],
  [23.15, [-7.6, 1.6, 6.4], [-8.3, 1.4, -1.0], 44],
  [23.95, [-3.6, -0.6, 7.2], [-3.3, -0.6, 0], 46, 'whip'],
  [24.7, [-2.2, -0.1, 6.8], [-2.0, -0.1, 0], 46],
  [25.1, [-0.9, 1.5, 4.2], [-1.4, 0.9, -0.6], 44, 'whip'],
  [25.5, [-0.85, 1.5, 4.0], [-1.4, 0.9, -0.6], 44],
  [26.9, [-0.4, 2.4, 6.6], [-1.4, 1.4, -0.8], 50],
  [27.3, [-0.9, 1.35, 3.6], [-1.4, 0.95, -0.7], 42],
  [27.7, [3.4, 2.7, 6.2], [5.4, 1.4, -5.0], 50, 'whip'],
  [30.4, [3.0, 3.6, 7.8], [5.8, 1.0, -9.0], 52],
  [31.0, [-5.6, -0.9, 7.6], [-5.8, -1.3, 0], 48, 'whip'],
  [32.0, [-9.2, -0.3, 7.6], [-9.6, -0.4, 0], 48],
  [32.45, [-9.6, 1.7, 5.4], [-10.2, 1.2, -0.6], 46, 'whip'],
  [33.4, [-9.5, 1.6, 4.6], [-10.2, 1.2, -0.6], 44],
  [33.75, [-10.15, 1.4, 2.0], [-10.45, 1.32, -0.3], 40, 'whip'],
  [34.4, [-10.1, 1.4, 1.75], [-10.45, 1.32, -0.3], 40],
  [35.3, [-2.8, 1.0, 30], [-2.8, -2.6, -1], 50, 'whip'],
  [37.3, [-2.4, 1.6, 27], [-2.4, -2.2, -1], 50],
  [38.2, [WX + 1.0, 2.4, 6.8], [WX + 0.8, 1.9, -1.0], 46, 'whip'],
  [39.3, [WX + 1.3, 1.6, 5.6], [WX + 1.2, 1.4, -0.8], 46],
  [41.5, [WX + 1.2, 2.0, 7.6], [WX + 0.9, 1.9, -1.0], 48],
];
const whipE = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const mixCam = (a, b, k) => [a[0], a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)];
function camAt(t) {
  if (t >= 2.85 && t < 3.25) { // chase the oil up the shaft
    const u = smoother(seg(t, 2.88, 3.25)); const y = lerp(-6.6, 3.0, u); return [t, [WX + lerp(0.3, 1.2, u), y + 0.9, lerp(4.7, 11.5, u * u)], [WX, y + 0.5 + u * 0.4, lerp(0, -0.5, u)], lerp(44, 50, u)];
  }
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = clamp((t - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? whipE(u) : smoother(u); return mixCam(a, b, k); } }
  return CK[CK.length - 1];
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe6f8, 70, 260);
  const cam = new THREE.PerspectiveCamera(45, W / Hh, 0.05, 1500); scene.add(cam);
  renderer.shadowMap.enabled = true;

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { night: { value: 0 }, time: { value: 0 }, sunA: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float night, time, sunA; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      void main(){ float h = clamp(vP.y*1.4+0.05,0.0,1.0);
        vec3 day = mix(vec3(0.72,0.88,0.98), vec3(0.24,0.58,0.95), pow(h,0.8));
        vec3 dusk = mix(vec3(1.0,0.62,0.35), vec3(0.42,0.3,0.6), pow(h,0.7));
        vec3 nt = mix(vec3(0.12,0.14,0.32), vec3(0.03,0.04,0.14), pow(h,0.7));
        float d2 = clamp(night*2.0,0.0,1.0), n2 = clamp(night*2.0-1.0,0.0,1.0);
        vec3 c = mix(mix(day, dusk, d2), nt, n2);
        vec2 q = floor(vP.xy*vec2(220.0,220.0)/(abs(vP.z)+0.4)); float st = step(0.996, n(q)) * n2 * step(0.05, vP.y); c += st*0.9;
        // sun & moon discs, moving with sunA
        vec3 sd = normalize(vec3(sin(sunA)*0.9, cos(sunA)*0.75+0.1, -1.0)); float s = dot(vP, sd); c = mix(c, vec3(1.0,0.93,0.55), smoothstep(0.9975,0.998,s)*(1.0-n2));
        vec3 md = normalize(vec3(-sin(sunA)*0.9, -cos(sunA)*0.75+0.1, -1.0)); float m = dot(vP, md); c = mix(c, vec3(0.95,0.95,0.85), smoothstep(0.9982,0.9985,m)*n2);
        gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xeaf4ff, 0x8a9a70, 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.4); sun.position.set(-8, 22, 16); sun.target.position.set(-3, 0, -2); scene.add(sun.target); scene.add(sun);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 80 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  const fill = new THREE.DirectionalLight(0xdce8ff, 0.7); fill.position.set(4, 2, 20); scene.add(fill);
  const bulb = new THREE.PointLight(0xffd8a0, 0, 9, 1.2); bulb.position.set(-5.0, -0.75, -1.4); scene.add(bulb);
  const flameL = new THREE.PointLight(0x6aa0ff, 0, 3, 1.5); flameL.position.set(STILL.x, STILL.y + 0.4, STILL.z + 0.4); scene.add(flameL);
  const coalL = new THREE.PointLight(0xff7a2a, 0, 4, 1.5); coalL.position.set(MG.x, 1.0, MG.z + 0.3); scene.add(coalL);
  const policeL = new THREE.PointLight(0x2a6aff, 0, 8, 1.2); scene.add(policeL);

  // ---------- ground: cut face with strata, basement hole ----------
  const strata = canvasTex(4096, 820, (g, w, h) => {
    const X = (x) => (x + 40) / 80 * w, Y = (y) => -y / 16 * h; const r = rng(21);
    const layer = (y0, col, amp, fr, ph) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let i = 0; i <= 200; i++) { const x = i / 200 * 80 - 40; g.lineTo(X(x), Y(y0 + Math.sin(x * fr + ph) * amp + Math.sin(x * fr * 2.7 + ph) * amp * 0.4)); } g.lineTo(w, h); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(20,10,5,0.55)'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 200; i++) { const x = i / 200 * 80 - 40; const yy = Y(y0 + Math.sin(x * fr + ph) * amp + Math.sin(x * fr * 2.7 + ph) * amp * 0.4); i ? g.lineTo(X(x), yy) : g.moveTo(X(x), yy); } g.stroke(); };
    g.fillStyle = '#5a3a22'; g.fillRect(0, 0, w, h);
    layer(-0.35, '#8a5a34', 0.08, 0.9, 1); layer(-3.4, '#b8763c', 0.35, 0.33, 2); layer(-5.6, '#d8b070', 0.3, 0.27, 4); layer(-10.5, '#8a807a', 0.4, 0.21, 0.5); layer(-13.5, '#6a6260', 0.3, 0.3, 3);
    // pebbles
    for (let i = 0; i < 700; i++) { const x = r() * 80 - 40, y = -0.5 - r() * 15.5; const rr = 0.04 + r() * 0.12; g.fillStyle = ['#6a4a30', '#a08870', '#c8b8a0', '#5a5050'][i % 4]; g.strokeStyle = 'rgba(20,10,5,0.6)'; g.lineWidth = 2; g.beginPath(); g.ellipse(X(x), Y(y), rr / 80 * w, rr * 0.7 / 16 * h, r() * 3, 0, 7); g.fill(); g.stroke(); }
    // roots near the top
    g.strokeStyle = '#5a3a1e'; for (let i = 0; i < 70; i++) { let x = r() * 80 - 40, y = -0.1; g.lineWidth = 1 + r() * 1.5; g.beginPath(); g.moveTo(X(x), Y(y)); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.3; y -= 0.12 + r() * 0.15; g.lineTo(X(x), Y(y)); } g.stroke(); }
    // grass lip
    g.fillStyle = '#4aa83a'; g.fillRect(0, 0, w, Y(-0.09)); g.fillStyle = '#2f7a26'; for (let i = 0; i < 1600; i++) { const x = r() * w; g.fillRect(x, Y(-0.09), 3, 4 + r() * 10); }
    // fossil easter egg (dino skull) near the oil
    g.save(); g.translate(X(-9.5), Y(-8.4)); g.scale(2.2, 2.2); g.strokeStyle = '#f2ead8'; g.fillStyle = '#efe4cc'; g.lineWidth = 5; g.beginPath(); g.moveTo(-40, 0); g.quadraticCurveTo(-20, -24, 20, -18); g.quadraticCurveTo(44, -12, 50, 4); g.lineTo(-30, 10); g.closePath(); g.fill(); g.strokeStyle = '#6a5a40'; g.stroke(); g.fillStyle = '#6a5a40'; g.beginPath(); g.arc(-12, -8, 5, 0, 7); g.fill(); for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(-26 + k * 12, 8); g.lineTo(-22 + k * 12, 18); g.lineTo(-18 + k * 12, 8); g.fillStyle = '#efe4cc'; g.fill(); } g.restore();
  });
  strata.wrapS = strata.wrapT = THREE.ClampToEdgeWrapping; strata.repeat.set(1 / 80, 1 / 16); strata.offset.set(0.5, 1);
  const faceShape = new THREE.Shape(); faceShape.moveTo(-40, -16); faceShape.lineTo(40, -16); faceShape.lineTo(40, 0); faceShape.lineTo(-40, 0); faceShape.closePath();
  { const hl = new THREE.Path(); hl.moveTo(BS.x0, BS.y0); hl.lineTo(BS.x0, BS.y1); hl.lineTo(BS.x1, BS.y1); hl.lineTo(BS.x1, BS.y0); hl.closePath(); faceShape.holes.push(hl); }
  const faceM = new THREE.MeshStandardMaterial({ map: strata, roughness: 0.95 });
  const face = new THREE.Mesh(new THREE.ShapeGeometry(faceShape), faceM); face.receiveShadow = true; scene.add(face);
  // top grass (behind the section)
  const grassT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#5cb83f'; g.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(40,110,30,0.5)' : 'rgba(140,210,90,0.45)'; g.fillRect(r() * w, r() * h, 2, 5 + r() * 8); } }, [40, 30]);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(240, 120), new THREE.MeshStandardMaterial({ map: grassT, roughness: 0.95 })); top.rotation.x = -Math.PI / 2; top.position.set(0, 0, -60); top.receiveShadow = true; scene.add(top);
  // roads
  const asph = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#5a5a5e'; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.12})`; g.fillRect(r() * w, r() * h, 2, 2); } g.fillStyle = '#f2f2e8'; g.fillRect(w / 2 - 4, 0, 8, h * 0.5); }, [1, 12]);
  { const rd = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 90), new THREE.MeshStandardMaterial({ map: asph, roughness: 0.9 })); rd.rotation.x = -Math.PI / 2; rd.position.set(ROAD_X, 0.01, -45); rd.receiveShadow = true; scene.add(rd); }
  { const dirtT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#a88458'; g.fillRect(0, 0, w, h); const r = rng(6); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,240,210' : '60,40,20'},${r() * 0.2})`; g.fillRect(r() * w, r() * h, 3, 3); } }, [1, 10]);
    const rd = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 60), new THREE.MeshStandardMaterial({ map: dirtT, roughness: 1 })); rd.rotation.x = -Math.PI / 2; rd.position.set(-12.4, 0.01, -30); rd.receiveShadow = true; scene.add(rd); }
  // basement room
  const conc = TX.concrete(3, '#b8b2a6'); const concM = new THREE.MeshStandardMaterial({ map: conc.map, roughness: 0.9 });
  const plk = TX.planks(4); const plkM = new THREE.MeshStandardMaterial({ map: plk.map, roughness: 0.8 });
  { const bw = BS.x1 - BS.x0, bh = BS.y1 - BS.y0, cx = (BS.x0 + BS.x1) / 2, cy = (BS.y0 + BS.y1) / 2;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), concM); back.position.set(cx, cy, -BS.d); back.receiveShadow = true; scene.add(back);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(bw, BS.d), plkM); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, BS.y0, -BS.d / 2); fl.receiveShadow = true; scene.add(fl);
    const ce = new THREE.Mesh(new THREE.PlaneGeometry(bw, BS.d), plkM); ce.rotation.x = Math.PI / 2; ce.position.set(cx, BS.y1, -BS.d / 2); scene.add(ce);
    for (const [x, ry] of [[BS.x0, Math.PI / 2], [BS.x1, -Math.PI / 2]]) { const wl = new THREE.Mesh(new THREE.PlaneGeometry(BS.d, bh), concM); wl.rotation.y = ry; wl.position.set(x, cy, -BS.d / 2); wl.receiveShadow = true; scene.add(wl); }
    for (let i = 0; i < 4; i++) box(scene, 0.16, 0.18, BS.d, sm(0x7a5432), BS.x0 + 0.5 + i * 1.0, BS.y1 - 0.09, -BS.d / 2);
    // ladder to the hatch
    const lm = sm(0x9a6a3a); for (const x of [-6.75, -6.25]) { const r = box(scene, 0.06, 2.8, 0.06, lm, x, BS.y0 + 1.35, -2.6); r.rotation.x = 0.18; } for (let i = 0; i < 7; i++) { const y = BS.y0 + 0.3 + i * 0.36; box(scene, 0.5, 0.05, 0.05, lm, -6.5, y, -2.6 + (y - BS.y0 - 1.35) * 0.18); }
    const cord = cyl(scene, 0.006, 0.006, 0.4, sm(0x222222), -5.0, BS.y1 - 0.2, -1.4, 4); const bm = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffe090, emissiveIntensity: 1.2 })); bm.position.set(-5.0, BS.y1 - 0.45, -1.4); scene.add(bm); }

  // ---------- oil pocket ----------
  const resShape = (() => { const s = new THREE.Shape(); const n = 60; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; const rx = 6.2 + Math.sin(a * 3 + 1) * 0.35, ry = 1.25 + Math.sin(a * 5) * 0.12 + (Math.sin(a) < 0 ? 0.35 : 0); const x = 1.6 + Math.cos(a) * rx, y = RES_Y - 1.2 + Math.sin(a) * ry; i ? s.lineTo(x, y) : s.moveTo(x, y); } return s; })();
  { const rim = new THREE.Mesh(new THREE.ShapeGeometry(resShape), new THREE.MeshBasicMaterial({ color: 0x241510 })); rim.scale.set(1.04, 1.14, 1); rim.position.set(1.6 * -0.04, (RES_Y - 1.2) * -0.14, 0.004); scene.add(rim);
    const res = new THREE.Mesh(new THREE.ShapeGeometry(resShape), new THREE.MeshStandardMaterial({ color: 0x15121c, roughness: 0.12, metalness: 0.2 })); res.position.z = 0.008; scene.add(res);
    for (const [x, y, sx] of [[-1.5, RES_Y - 0.7, 1.4], [3.8, RES_Y - 1.0, 1.0], [0.8, RES_Y - 1.9, 0.7]]) { const hl = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20, 0.2, 1.4), new THREE.MeshBasicMaterial({ color: 0x8a8aa8 })); hl.scale.set(sx, 0.18, 1); hl.position.set(x, y, 0.012); scene.add(hl); } }
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshStandardMaterial({ color: 0x3a3448, roughness: 0.1 }), 24); bubbles.frustumCulled = false; scene.add(bubbles);
  // dug shaft (dark strip) + rising oil in it
  const shaftM = new THREE.MeshBasicMaterial({ color: 0x24160c }); const shaft = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1), shaftM); shaft.position.z = 0.006; scene.add(shaft);
  const shaftOil = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1), new THREE.MeshStandardMaterial({ color: 0x15121c, roughness: 0.1 })); shaftOil.position.z = 0.01; scene.add(shaftOil);
  // surface hole + dirt pile
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.36, 24), new THREE.MeshBasicMaterial({ color: 0x1a0f08 })); hole.rotation.x = -Math.PI / 2; hole.position.set(WX, 0.015, WZ); scene.add(hole);
  const pile = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), sm(0x7a5030, { roughness: 1 })); pile.position.set(WX + 0.95, 0, WZ - 0.35); pile.scale.set(1, 0.6, 0.8); shadowAll(pile); scene.add(pile);
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.9, 28), new THREE.MeshStandardMaterial({ color: 0x15121c, roughness: 0.08 })); puddle.rotation.x = -Math.PI / 2; puddle.position.set(WX, 0.02, WZ - 0.3); puddle.scale.set(1.3, 0.8, 1); scene.add(puddle);

  // ---------- gusher ----------
  const oilM = new THREE.MeshStandardMaterial({ color: 0x17131d, roughness: 0.12, metalness: 0.15 });
  const gusher = new THREE.Group(); scene.add(gusher); gusher.position.set(WX, 0, WZ);
  const gcol = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 1, 18, 6), oilM); gcol.geometry.translate(0, 0.5, 0); gusher.add(gcol);
  const crown = new THREE.Group(); gusher.add(crown); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(0.22 + (i % 3) * 0.06, 14, 10), oilM); b.position.set(Math.cos(a) * 0.38, (i % 2) * 0.12, Math.sin(a) * 0.32); crown.add(b); }
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), oilM, 70); drops.frustumCulled = false; scene.add(drops);
  // ---------- money ----------
  const noteT = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#7ac86a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a6a2a'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#2a6a2a'; g.font = '800 70px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('5000', w / 2, h / 2 + 4); g.beginPath(); g.arc(40, h / 2, 18, 0, 7); g.fill(); }, [1, 1]);
  const money = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.17), new THREE.MeshStandardMaterial({ map: noteT, side: THREE.DoubleSide, roughness: 0.8 }), 90); money.frustumCulled = false; scene.add(money);

  // ---------- plot: house, greenhouse, mangal, fences, trees ----------
  const house = makeHouse(4.4, 3.5, 2.6, '#f4dca0', '#d04a3a', 2); house.position.set(-5.0, 0, -2.45); scene.add(house);
  const gh = makeGreenhouse(GH.W, GH.D, GH.h); gh.position.set(GH.x, 0, GH.z); scene.add(gh);
  const toms = [[0.95, -0.7], [0.95, -1.6], [3.05, -0.7], [3.05, -1.6]].map(([x, z], i) => { const tm = makeTomato(i + 3, 0.95); tm.position.set(x, 0, z); scene.add(tm); return tm; });
  const pump = makePump(); pump.position.set(WX, 0, WZ); pump.rotation.y = -Math.PI / 2; scene.add(pump);
  const pail = new THREE.Group(); { const pm = metal(0xa8aeb4, 0.35); const b = cyl(pail, 0.15, 0.12, 0.3, pm, 0, 0.15, 0, 18); const o = new THREE.Mesh(new THREE.CircleGeometry(0.14, 18), oilM); o.rotation.x = -Math.PI / 2; o.position.y = 0.05; pail.add(o); pail.userData.oil = o; shadowAll(pail); }
  pail.position.set(WX, 0, -0.25); scene.add(pail);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1, 8), oilM); stream.geometry.translate(0, -0.5, 0); scene.add(stream);
  const mangal = makeMangal(); mangal.position.copy(MG); scene.add(mangal);
  scene.add(makeFence(FENCE_X, -0.05, FENCE_X, -1.0, 1.05)); scene.add(makeFence(FENCE_X, -3.2, FENCE_X, -12, 1.05)); scene.add(makeFence(-8.2, -12, FENCE_X, -12, 1.05)); scene.add(makeFence(-8.2, -0.05, -8.2, -12, 1.05, 0xe8d8b8));
  for (const z of [-1.0, -3.2]) box(scene, 0.12, 1.5, 0.12, sm(0x8a6a4a), FENCE_X, 0.75, z);
  const azs = makeAZSSign(); azs.visible = false; azs.position.set(FENCE_X + 0.35, 0, -0.5); scene.add(azs);
  for (const [x, z, s] of [[-2.0, -3.2, 1.0], [-7.6, -4.6, 1.1], [3.8, -3.6, 0.9], [-1.0, -6.5, 1.2], [0.6, -8.5, 1.0]]) { const b = makeBush(Math.round(x * 7 + 50), s); b.position.set(x, 0, z); scene.add(b); }
  // forest (left) + background
  const trees = [];
  for (const [x, z, h, s] of [[-9.5, -3.2, 4.8, 1], [-11.2, -6.5, 5.5, 2], [-14.2, -1.4, 5.0, 3], [-15.5, -4.5, 6.0, 4], [-10.0, -9.8, 5.2, 5], [-14.0, -9.0, 5.8, 6], [-17.5, -2.6, 5.5, 7], [-18.5, -7.4, 6.2, 8], [-9.4, -14.5, 5.6, 9], [-13.6, -14.8, 6.0, 10], [-20.5, -1.2, 5.2, 11], [-21.5, -5.2, 6.0, 12]]) { const tr = makeTree(h, s, 0x3f9a34); tr.position.set(x, 0, z); scene.add(tr); trees.push(tr); }
  for (let i = 0; i < 18; i++) { const x = -30 + i * 4.2 + hash(i) * 2, z = -26 - hash(i + 5) * 10; const tr = makeTree(5 + hash(i + 9) * 3, 20 + i, [0x3f9a34, 0x4aa83a, 0x358a2e][i % 3]); tr.position.set(x, 0, z); scene.add(tr); }
  for (const [x, z, r, c] of [[-40, -110, 30, 0x6ab84a], [10, -130, 40, 0x5aa83f], [55, -100, 28, 0x72c050]]) { const hl = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), sm(c, { roughness: 1 })); hl.scale.y = 0.35; hl.position.set(x, 0, z); scene.add(hl); }
  for (const [x, y, z, s] of [[-18, 16, -60, 1.4], [8, 19, -70, 1.8], [30, 14, -55, 1.2], [-4, 24, -90, 2.2]]) { const cl = new THREE.Group(); for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(1.6 * s * (0.7 + hash(k + x) * 0.5), 16, 10), sm(0xffffff, { roughness: 1 })); b.position.set((k - 2) * 1.5 * s, Math.sin(k * 1.7) * 0.5 * s, hash(k) * s); cl.add(b); } cl.position.set(x, y, z); scene.add(cl); }
  const htree = makeHollowTree(4.8, 1.35); htree.position.copy(TREE); scene.add(htree);
  const HOLLOW = TREE.clone().add(V3(0, 1.35, 0.42));
  const nozzleTree = makeNozzle(); nozzleTree.position.copy(HOLLOW).add(V3(0, 0.02, -0.1)); nozzleTree.rotation.set(-0.3, 0, 0); scene.add(nozzleTree);
  const nozzleHand = makeNozzle();
  // street: cars
  const carCols = [0xe8302a, 0x2a7ad8, 0xf2c21f, 0x3ab85a, 0xf2f2f2, 0x9a4ad8, 0xff8a2a];
  const cars = carCols.map((c, i) => { const car = makeCar(c, i + 1); car.rotation.y = -Math.PI / 2; car.position.set(ROAD_X, 0, -80); scene.add(car); return car; });
  const CAR_SLOT = [-2.2, -6.6, -11.0, -15.4, -19.8, -24.2, -28.6], CAR_T = [28.55, 28.85, 29.1, 29.35, 29.55, 29.75, 29.95];
  const fcar = makeCar(0x2a9ad8, 9); fcar.rotation.y = -Math.PI / 2; scene.add(fcar);
  const pcar = makeOfficialCar(); pcar.rotation.y = -Math.PI / 2; scene.add(pcar);
  // vent pipe cap (above ground)
  const ventCap = new THREE.Group(); { const m = metal(0x7a8086, 0.4); cyl(ventCap, 0.2, 0.15, 0.12, m, 0, 0.06, 0, 14); } ventCap.position.copy(VENT); scene.add(ventCap);

  // ---------- pipes on the section ----------
  const P = (x, y, z = 0) => V3(x, y, z);
  const pipeCasing = makePipe([P(WX, RES_Y - 0.4), P(WX, -0.05)], 0.12); scene.add(pipeCasing);
  const pipeFeed = makePipe([P(WX, -2.2), P(-3.25, -2.2), P(-3.25, -2.2, STILL.z), P(STILL.x + 0.33, -2.2, STILL.z)], 0.1); scene.add(pipeFeed);
  const pipeEx = makePipe([P(STILL.x + 0.45, STILL.y + 0.45, STILL.z), P(STILL.x + 0.45, -0.62, STILL.z), P(STILL.x + 0.45, -0.62)], 0.09, { flowCol: '#222', bg: '#6a6e74' }); scene.add(pipeEx);
  const pipeVent = makePipe([P(STILL.x + 0.45, -0.62), P(VENT.x, -0.62), P(VENT.x, VENT.y)], 0.09, { flowCol: '#222', bg: '#6a6e74' }); scene.add(pipeVent);
  const pipeMg = makePipe([P(STILL.x + 0.45, -0.62), P(MG.x, -0.62), P(MG.x, 0.3), P(MG.x, 0.3, MG.z), P(MG.x, 0.55, MG.z)], 0.09, { flowCol: '#222', bg: '#6a6e74' }); scene.add(pipeMg);
  const GASDRUM = V3(-6.3, BS.y0, -1.25);
  const hose = makePipe([P(GASDRUM.x, GASDRUM.y + 0.9, GASDRUM.z), P(GASDRUM.x, -1.45, GASDRUM.z), P(GASDRUM.x, -1.45), P(TREE.x, -1.45), P(TREE.x, -0.06)], 0.07, { flowCol: '#ffd21f', bg: '#2a2a2e', joint: 0x2a2a2e }); scene.add(hose);

  // ---------- basement props ----------
  const still = makeStill(); still.position.copy(STILL); scene.add(still);
  { const crate = box(scene, 0.62, 0.45, 0.62, sm(0x9a6a3a), STILL.x - 1.2, STILL.y + 0.225, STILL.z, 0.02); crate.castShadow = true; still.userData.crate = crate; }
  still.userData.cooler.position.y = 0.45;
  const canGas = makeCanister(0xe8302a, 'АИ-95'); canGas.position.set(STILL.x - 0.85, BS.y0, STILL.z + 0.3); canGas.rotation.y = -0.3; scene.add(canGas);
  const canGas2 = makeCanister(0xe8302a, 'АИ-95'); canGas2.position.set(-6.72, BS.y0, -0.5); canGas2.rotation.y = 0.4; scene.add(canGas2);
  const canGas3 = makeCanister(0x2a8a3a, 'АИ-92'); canGas3.position.set(-5.4, BS.y0, -2.6); canGas3.rotation.y = 0.2; scene.add(canGas3);
  const gasDrum = makeDrum(0xe8302a, 'БЕНЗИН'); gasDrum.position.copy(GASDRUM); scene.add(gasDrum);
  const subDrums = [makeDrum(0x2a5ab8, 'ПОДПИШИСЬ'), makeDrum(0x2a5ab8, 'ПОДПИШИСЬ')]; subDrums[0].position.set(-3.55, BS.y0, -2.65); subDrums[1].position.copy(DRUM_SUB); subDrums.forEach((d) => scene.add(d));
  const oilDrum = makeDrum(0x1a1a1a, 'НЕФТЬ', '#ffd21f'); oilDrum.position.set(0.95 - 0.0, 0, -0.55); oilDrum.scale.setScalar(0.75); // inside greenhouse? (hidden; kept for later)

  // ---------- characters ----------
  const people = [];
  const hero = makeFrog(); hero.group.scale.setScalar(0.8); scene.add(hero.group); people.push(hero);
  const off = new Char3D({ smooth: true, coat: '#3a4250', pants: '#2a2e36', hat: 'peaked', hatColor: '#24345e', mustache: '#3a2a1a', hair: '#3a2a1a', skin: '#f0c49c', coatLen: 0.3, buttons: '#d8b040', shoes: '#1a1a1a', sole: '#111111' });
  off.group.scale.setScalar(0.8); scene.add(off.group); people.push(off);
  const gran = new Char3D({ smooth: true, coat: '#c8508a', pants: '#6a3a5a', skirt: '#7a3a6a', hat: 'bonnet', hatColor: '#f2c8de', hair: '#e8e8e8', skin: '#f2caa8', shoes: '#3a2a2a', coatLen: 0 });
  gran.group.scale.setScalar(0.74); scene.add(gran.group); people.push(gran);
  // props in hands
  const shovel = makeShovel(); shovel.scale.setScalar(1.4); hero.group.add(shovel);
  const wcan = makeWateringCan(); hero.hands[0].add(wcan);
  const crudeCan = makeCanister(0x1a1a1a, 'НЕФТЬ'); crudeCan.scale.setScalar(0.9); hero.hands[0].add(crudeCan);
  const fan = makeFanBoard(); hero.hands[0].add(fan);
  const skewerHand = new THREE.Group(); { const s = cyl(skewerHand, 0.008, 0.008, 0.62, metal(0xc8ccd0, 0.3), 0, -0.3, 0, 6); for (let k = 0; k < 5; k++) { const p = new THREE.Mesh(k % 2 ? new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12) : new THREE.IcosahedronGeometry(0.055, 1), k % 2 ? sm(0xf4ece0) : sm(0x8a3a1a)); p.position.y = -0.3 - k * 0.08; skewerHand.add(p); } shadowAll(skewerHand); } hero.hands[1].add(skewerHand);
  hero.hands[0].add(nozzleHand);
  const binoc = makeBinoculars(); off.hands[0].add(binoc); const folder = makeFolder(); off.hands[1].add(folder);

  // ---------- smoke ----------
  const puffG = new THREE.IcosahedronGeometry(0.3, 2);
  const smokeB = new THREE.InstancedMesh(puffG, new THREE.MeshStandardMaterial({ color: 0x1e1c22, roughness: 1 }), 46); smokeB.frustumCulled = false; scene.add(smokeB);
  const smokeG = new THREE.InstancedMesh(puffG, new THREE.MeshStandardMaterial({ color: 0x8a8890, roughness: 1 }), 30); smokeG.frustumCulled = false; scene.add(smokeG);
  const stink = new THREE.InstancedMesh(new THREE.TorusGeometry(0.12, 0.02, 6, 14), new THREE.MeshBasicMaterial({ color: 0x8ad83a }), 1); stink.visible = false; scene.add(stink);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.25, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  if (COMIC) applyComic({ scene, people, renderer, composer, bloom, W, H: Hh });
  const hud = new OilHUD(renderer, W, Hh, COMIC);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler(), tmp = new THREE.Vector3();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry = 0) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const blink = (t, ph = 0) => ((t + ph) % 3.1) < 0.1;
  // shovel in front of the hero (hero-local), both hands on the handle; L = lift 0..1
  const setShovel = (L) => { shovel.visible = true; const th = -0.38 + L * 0.25; shovel.rotation.set(th, 0, 0); const gy = 1.08 + L * 0.42, gz = 0.3 + L * 0.05; shovel.position.set(-0.04, gy - Math.cos(th) * 0.12 * 1.4, gz + Math.sin(th) * 0.12 * 1.4); };
  const handItems = [shovel, wcan, crudeCan, fan, skewerHand, nozzleHand];
  const hold = (item, rx = 0, ry = 0, rz = 0, px = 0, py = -0.045, pz = 0) => { item.visible = true; item.rotation.set(rx, ry, rz); item.position.set(px, py, pz); };
  // pop-in scale for appearing objects
  const pop = (o, t, t0, d = 0.3) => { const k = t < t0 ? 0 : easeOutBack(seg(t, t0, t0 + d), 2.4); o.visible = k > 0.001; o.scale.setScalar(Math.max(0.001, k)); return k; };

  function heroUpdate(t) {
    const H = hero; let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; let blinkOK = true; H.group.visible = true; H.group.rotation.set(0, 0, 0);
    for (const it of handItems) it.visible = false; skewerHand.visible = false; H.look(0, 0);
    const Fg = H.frog; Fg.goggles.visible = false; Fg.shades.visible = false; Fg.chain.visible = false; Fg.medal.visible = false;
    const tRew = t >= T_REW && t < T_REW1; // during the rewind: reverse playback of the take-away
    const tt = tRew ? lerp(T_REW, 3.4, smooth(seg(t, T_REW, T_REW1 - 0.05))) : t;
    if (tt < T_HIT) { // digging
      place(H, WX, 0, WZ - 0.62, 0);
      let ph = 0; for (const d of T_DIG) if (tt > d - 0.25) ph = clamp((tt - (d - 0.25)) / 0.42);
      const lift = ph < 0.55 ? smooth(ph / 0.55) : 1 - easeIn((ph - 0.55) / 0.2) * (ph < 0.75 ? 1 : 0) - (ph >= 0.75 ? 1 : 0); const L = clamp(lift);
      const aR = 0.55 + L * 0.75, eR = 0.75 - L * 0.35;
      p = { armR: [0.55 + L * 0.5, 0.05, 0], elbowR: 1.05 - L * 0.2, armL: [0.25 + L * 0.5, 0.12, -0.2], elbowL: 1.25 - L * 0.3, spine: [0.22 - L * 0.12, 0.0, 0], head: [-0.05, 0.0, 0], kneeR: 0.25 - L * 0.15, kneeL: 0.3, legL: [0.25, 0.08], hipY: -0.04 + L * 0.02 };
      setShovel(L);
      f = { eyes: L > 0.5 ? 'open' : 'squeeze', mouth: L > 0.5 ? 'flat' : 'grin', brow: 'angry' }; blinkOK = false;
      if (tt > 1.86) { const k = smooth(seg(tt, 1.86, 2.1)); p.spine = [lerp(0.32, 0.5, k), 0, 0]; p.head = [0.35 * k, 0, 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
    } else if (tt < T_GUSH) { // hit oil: rumble
      place(H, WX, 0, WZ - 0.62, 0); const sh = Math.sin(t * 45) * 0.03;
      p = { armR: [0.6, 0.3, 0], elbowR: 0.6, armL: [0.6, 0.3, 0], elbowL: 0.6, spine: [0.2 + sh, 0, sh], head: [0.3, 0, 0], kneeR: 0.2, kneeL: 0.2, hipY: -0.03 };
      setShovel(0); f = { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = false;
    } else if (tt < T_BUT + 0.6) { // riding the gusher
      const h = gushH(tt); const k = smooth(seg(tt, T_GUSH, T_GUSH + 0.25)); place(H, WX, h + 0.22, lerp(WZ - 0.62, WZ, k), Math.sin(t * 3) * 0.2);
      const w = Math.sin(t * 9); p = { armR: [2.7 + w * 0.2, 0.5, 0], elbowR: 0.3, armL: [2.7 - w * 0.2, 0.5, 0], elbowL: 0.3, legR: [0.3 + w * 0.2, 0.15], legL: [-0.2 - w * 0.2, 0.15], kneeR: 0.5, kneeL: 0.4, spine: [-0.1, 0, w * 0.06], head: [-0.15, 0, w * 0.1] };
      f = { eyes: tt < T_RICH ? 'wide' : 'happy', mouth: tt < T_RICH ? 'scream' : 'grin', brow: 'up' };
      if (tt < T_GUSH + 0.3) { p = { armR: [1.2, 0.9, 0], elbowR: 1.5, armL: [1.2, 0.9, 0], elbowL: 1.5, legR: [0.6, 0.3], legL: [0.5, 0.3], kneeR: 1.0, kneeL: 1.0 }; }
    } else { // landed; the official appears
      const h = gushH(tt); const land = smooth(seg(tt, 5.0, 5.7)); place(H, WX, Math.max(0, h + 0.22 * (1 - land)), WZ - 0.62 * land, lerp(0, 0.7, smooth(seg(tt, T_AUTH - 0.1, T_AUTH + 0.2))));
      p = { armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0], head: [0, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' };
      if (tt < 5.7) { const w = Math.sin(t * 9); p = { armR: [2.2 + w * 0.3, 0.6, 0], elbowR: 0.4, armL: [2.2 - w * 0.3, 0.6, 0], elbowL: 0.4, legR: [0.4, 0.2], legL: [0.2, 0.2], kneeR: 0.6, kneeL: 0.6 }; }
      if (tt > T_AUTH - 0.1) { p = { armR: [0.5, 0.6, 0], elbowR: 1.5, armL: [0.5, 0.6, 0], elbowL: 1.5, spine: [-0.08, 0, 0], head: [-0.05, 0.3, 0], kneeR: 0.15, kneeL: 0.15 }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = false; H.look(0.8, 0); }
      if (tt > T_PLOT) { const sh = Math.sin(t * 40) * 0.03; p = { armR: [0.9, 0.95, 0], elbowR: 2.0, armL: [0.9, 0.95, 0], elbowL: 2.0, spine: [-0.12, 0, sh], head: [-0.15, 0.2, sh * 2], kneeR: 0.2, kneeL: 0.2, hipY: -0.03 }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; }
    }
    if (t >= T_REW1 - 0.05 && t < T_RAW - 0.12) { // greenhouse: pump, then watering (mask)
      place(H, WX, 0, -1.72, 0); p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }; f = { eyes: 'open', mouth: 'smile' };
      if (t < T_PUT + 0.1) { p = { head: [-0.25 * smooth(seg(t, 7.6, 8.0)), 0, 0], armR: [0.2, 0.1, 0], armL: [0.2, 0.1, 0] }; f = { eyes: 'open', mouth: t > 7.9 ? 'o' : 'smile', brow: t > 7.9 ? 'up' : null }; H.look(0, t > 7.7 ? 1 : 0); }
      else if (t < T_PUT + 0.6) { const k = seg(t, T_PUT, T_PUT + 0.6); p = { armR: [0.3, 0.6, 0], armL: [0.3, 0.6, 0], elbowR: 1.0, elbowL: 1.0, spine: [0, 0, 0], kneeR: 0.3 * (1 - k), kneeL: 0.3 * (1 - k), hipY: -0.05 * (1 - k), head: [0.05, 0, 0] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; blinkOK = false; }
      else if (t < T_PUMP - 0.15) { p = { armR: [0.2, 0.15, 0], armL: [1.2, 0.3, -0.4], elbowL: 2.1, head: [0.05, 0.25, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
      else if (t < T_MASK0 - 0.05) { // pumping; the lever follows the right hand
        const c = Math.sin((t - T_PUMP) * 2 * Math.PI * 1.25); const a = 1.05 + c * 0.28;
        p = { armR: [a, 0.12, 0], elbowR: 0.35 - c * 0.15, armL: [a, 0.12, 0], elbowL: 0.35 - c * 0.15, spine: [0.15 + c * 0.08, 0, 0], kneeR: 0.12 + c * 0.08, kneeL: 0.12 + c * 0.08, hipY: -0.02 - c * 0.02, head: [-0.05, 0, 0] };
        f = { eyes: 'happy', mouth: t > T_QUIET && t < T_HAND ? 'shh' : 'smile' }; if (t > T_QUIET && t < T_HAND) f.eyes = 'half';
      } else { // innocent watering
        hold(wcan, 0.9, 0, 0, 0, -0.05, 0.03); const w = Math.sin(t * 6) * 0.08; p = { armR: [0.85 + w, 0.35, 0.2], elbowR: 0.4, armL: [0.1, 0.1, 0], head: [0.15, 0.35, 0.1], spine: [0.05, 0.3, 0] }; place(H, WX - 0.35, 0, -1.6, 0.5); f = { eyes: 'happy', mouth: 'smile' };
        if (t > 13.05) { f = { eyes: 'open', mouth: 'grin' }; p.head = [0, -0.4, 0]; H.look(-0.6, 0.3); }
      }
    }
    if (t >= T_RAW - 0.12 && t < T_SO + 0.25) { // raw oil can't be sold
      place(H, WX - 0.1, 0, -1.5, 0); hold(crudeCan, 0, 0, 0, 0, -0.06, 0); crudeCan.rotation.set(0, Math.PI / 2, 0); crudeCan.position.set(0, -0.32, 0);
      p = { armR: [1.25, 0.2, -0.2], elbowR: 1.15, armL: [0.2, 0.15, 0], head: [0.05, -0.15, 0.08] }; f = { eyes: 'open', mouth: 'smile', brow: 'up' };
      if (t > T_SELL - 0.1) { p = { armR: [0.6, 0.15, 0], elbowR: 0.7, armL: [0.3, 0.4, 0], elbowL: 0.8, spine: [0.12, 0, 0], head: [0.3, 0, -0.1] }; f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; }
    }
    if (t >= T_SO + 0.25 && t < T_SMOKE0 + 0.3) { // basement: assembling the still
      Fg.goggles.visible = t > T_ASM; place(H, -6.0, BS.y0, -0.42, 0.45); p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0], head: [0, 0.5, 0] }; f = { eyes: 'open', mouth: 'smile' };
      if (t < T_ASM) { const k = seg(t, T_SO + 0.25, T_ASM); place(H, lerp(-6.7, -6.0, smooth(k)), BS.y0, -0.42, 1.2 - 0.75 * smooth(k)); p = walkPose(t * 9, 0.4); }
      else if (t < T_RUN) { const w = Math.sin(t * 14); p = { armR: [1.1 + w * 0.3, 0.3, -0.3], elbowR: 1.2, armL: [1.0 - w * 0.3, 0.3, 0.3], elbowL: 1.1, spine: [0.1, 0.45, 0], head: [0.1, 0.6, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; H.look(1, -0.3); }
      else if (t < T_NPZ0) { p = { armR: [0.4, 0.25, 0], armL: [0.9, 0.5, 0.3], elbowL: 1.6, spine: [0, 0.5, 0], head: [0.15, 0.6, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; H.look(1, -0.5); if (t > T_GAS) { f = { eyes: 'happy', mouth: 'grin' }; } }
      else { p = { armR: [0.1, 0.1, 0], armL: [2.4, 0.4, 0], elbowL: 0.4, spine: [0, 0.1, 0], head: [0, 0.1, 0.1] }; f = { eyes: 'happy', mouth: 'grin', brow: 'up' }; if (t > 20.3) { p.armL = [1.3, 0.2, 0.3]; p.elbowL = 1.7; } }
    }
    if (t >= T_SMOKE0 + 0.3 && t < 24.75) { // coughing in the basement (off-screen mostly)
      place(H, -6.0, BS.y0, -0.42, 0.2); const c = Math.sin(t * 12); p = { armR: [1.5, 0.2, 0.3], elbowR: 2.2, armL: [0.3, 0.2, 0], spine: [0.25 + c * 0.08, 0, 0], head: [0.2, 0, 0] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; Fg.goggles.visible = true; blinkOK = false;
    }
    if (t >= 24.75 && t < T_CARS0 + 0.3) { // mangal: fanning + skewer
      place(H, MG.x + 0.05, 0, MG.z - 0.68, 0); const w = Math.sin(t * 16); hold(fan, 0.3, 0, 0, 0, -0.03, 0.02); skewerHand.visible = true; skewerHand.rotation.set(1.3, 0, 0); skewerHand.position.set(0, -0.04, 0.02);
      p = { armR: [1.1, 0.35 + w * 0.25, 0.3], elbowR: 1.2 + w * 0.3, armL: [0.9, 0.2, -0.2], elbowL: 1.0, spine: [0.08, 0, 0], head: [0.25, 0, 0] }; f = { eyes: 'happy', mouth: 'smile' };
      const nk = nightK(t); if (nk > 0.5) { f = { eyes: 'half', mouth: 'flat' }; p.head = [0.35, 0, 0.15]; }
      if (t > T_KEBAB) { p = { armR: [0.3, 0.3, 0], elbowR: 0.4, armL: [2.0, 0.25, 0], elbowL: 0.5, head: [-0.05, 0, 0.1], spine: [-0.05, 0, 0] }; skewerHand.rotation.set(0.0, 0, 0); f = { eyes: 'happy', mouth: 'grin', brow: 'up' }; }
    }
    if (t >= T_CARS0 + 0.3 && t < T_PULL - 0.1) { // at the gate: too many cars
      place(H, FENCE_X - 0.75, 0, -1.6, 0.9); p = { armR: [0.2, 0.2, 0], armL: [2.5, 0.4, 0], elbowL: 0.4 + Math.sin(t * 12) * 0.3, head: [-0.1, -0.5, 0] }; f = { eyes: 'happy', mouth: 'grin' };
      if (t > T_MANY) { const sh = Math.sin(t * 30) * 0.02; p = { armR: [0.6, 0.7, 0], elbowR: 1.9, armL: [0.6, 0.7, 0], elbowL: 1.9, spine: [-0.08, 0, sh], head: [-0.1, -0.3, sh] }; f = { eyes: 'wide', mouth: 'wavy', brow: 'worried' }; blinkOK = false; }
    }
    if (t >= T_PULL - 0.1 && t < T_CONG) { // forest: hide the nozzle in the hollow
      place(H, TREE.x + 0.78, 0, TREE.z + 0.35, -0.75); p = { armR: [0.3, 0.2, 0], armL: [0.2, 0.1, 0], head: [0, 0.3, 0] }; f = { eyes: 'open', mouth: 'smile' };
      if (t < 33.05) { hold(nozzleHand, 1.4, 0, 0, 0, -0.03, 0.02); const k = smooth(seg(t, T_HIDE, 32.95)); p = { armR: [lerp(0.6, 1.45, k), lerp(0.2, 0.05, k), 0], elbowR: lerp(1.3, 0.25, k), armL: [0.2, 0.15, 0], spine: [0.1 * k, -0.1, 0], head: [0, -0.2, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; H.look(-1, 0); }
      else if (t < T_HOLLOW + 0.1) { p = { armR: [0.3, 0.2, 0], armL: [0.2, 0.1, 0], head: [0, 0.2, 0], spine: [0, 0.2, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
      else { p = { armR: [0.2, 0.1, 0], armL: [1.3, 0.3, -0.3], elbowL: 2.0, head: [-0.05, 0.45, 0.12], spine: [0, 0.3, 0] }; f = { eyes: 'half', mouth: 'shh' }; }
    }
    if (t >= T_CONG) { // finale: the oil baron on the greenhouse ridge
      Fg.shades.visible = true; Fg.chain.visible = true; Fg.medal.visible = true; const y = GH.h + 0.75 + 0.03; const jump = smooth(seg(t, T_CONG, T_CONG + 0.4));
      place(H, WX, y, GH.z, 0); p = { armR: [1.25, 0.25, 0.7], elbowR: 1.9, armL: [1.25, 0.25, -0.7], elbowL: 1.9, head: [-0.08, 0, 0] }; f = { eyes: 'open', mouth: 'grin' };
      if (t > T_BUILT) { const w = Math.sin(t * 8); p = { armR: [2.6, 0.5 + w * 0.1, 0], elbowR: 0.3, armL: [2.6, 0.5 - w * 0.1, 0], elbowL: 0.3, spine: [0, 0, w * 0.06], head: [-0.1, 0, w * 0.1], kneeR: 0.1, kneeL: 0.1 }; f = { eyes: 'happy', mouth: 'grin' }; }
      if (t > T_SUB - 0.15) { p = { armR: [0.6, 1.0, 0], elbowR: 0.2, armL: [0.2, 0.1, 0], spine: [0.05, -0.3, -0.1], head: [0.3, -0.5, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'up' }; H.look(0.6, -0.8); }
      if (t > 39.6) { const w = Math.sin(t * 10); p = { armR: [0.2, 0.1, 0], armL: [2.7, 0.6, 0], elbowL: 0.6 + w * 0.4, head: [0, 0, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
    }
    if (blinkOK && blink(t) && f.eyes === 'open') f = { ...f, eyes: 'closed' };
    H.setFace(f); H.pose(p);
  }

  function offUpdate(t) {
    const O = off; O.group.visible = false; binoc.visible = false; folder.visible = false;
    const show1 = t > 5.15 && t < T_REW + 0.22; const back = t >= T_REW && t < T_REW + 0.22;
    if (show1) { O.group.visible = true; const k = smooth(seg(t, 5.2, 5.6)); place(O, lerp(ROAD_X - 0.9, FENCE_X + 0.55, k), 0, lerp(-3.4, -2.1, k), -Math.PI / 2 + 0.55);
      let p = k < 1 ? walkPose(t * 9, 0.4) : {}; let f = { eyes: 'open', mouth: 'frown', brow: 'angry' };
      if (t > T_AUTH - 0.05 && t < T_PLOT) { binoc.visible = true; binoc.rotation.set(Math.PI / 2, 0, 0); binoc.position.set(0.05, -0.05, 0.06); p = { armR: [2.3, 0.0, 0.2], elbowR: 2.2, armL: [1.9, 0.3, -0.3], elbowL: 2.3, head: [-0.1, 0, 0] }; f = { eyes: 'closed', mouth: 'o', brow: 'up' }; }
      if (t >= T_PLOT) { folder.visible = true; folder.rotation.set(0, 0, 0); p = { armL: [1.4, 0.2, -0.3], elbowL: 0.8, armR: [2.3, 0.4, 0], elbowR: 0.6, head: [0, 0.2, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      O.setFace(f); O.pose(p);
    }
    if (t > T_MASK0 - 0.05 && t < 13.9) { // walks past the greenhouse
      O.group.visible = true; const u = seg(t, T_MASK0 - 0.05, 13.9); place(O, lerp(4.0, 0.2, u), 0, -2.85, -Math.PI / 2); let p = walkPose(t * 8, 0.4); let f = { eyes: 'open', mouth: 'flat', brow: null };
      if (t > T_MASK + 0.1) { p = { ...p, head: [0, -1.1, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
      if (t > 13.15) { p = { ...p, head: [0, -1.1, 0], armL: [1.3, 0.6, -0.3], elbowL: 1.6 }; f = { eyes: 'happy', mouth: 'smile' }; }
      O.setFace(f); O.pose(p);
    }
  }
  function granUpdate(t) {
    const G = gran; G.group.visible = t > 20.9 && t < 27.4; if (!G.group.visible) return;
    place(G, NB.x, 0, NB.z, 0.5); let p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }, f = { eyes: 'open', mouth: 'smile' };
    if (t > T_BLACK) { p = { head: [-0.25, 0.4, 0], armR: [0.2, 0.1, 0], armL: [0.2, 0.1, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
    if (t > T_STINK - 0.1) { p = { armR: [1.5, 0.1, 0.3], elbowR: 2.3, armL: [0.6, 0.5, 0], elbowL: 1.2, head: [0.05, 0.2, 0], spine: [-0.1, 0, 0] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; }
    if (t > 25.0) { p = { head: [-0.15, 0.5, 0.1], armR: [0.4, 0.3, 0.3], elbowR: 1.4, armL: [0.4, 0.3, -0.3], elbowL: 1.4 }; f = { eyes: 'happy', mouth: 'grin' }; }
    if ((t % 3.4) < 0.1 && f.eyes === 'open') f.eyes = 'closed';
    G.setFace(f); G.pose(p);
  }

  function worldUpdate(t) {
    const st = stateT(t); const rew = rewound(t);
    // dig / shaft / gusher
    const dd = digDepth(t > T_REW + 0.22 ? 99 : t); const dug = t > T_REW + 0.22 || t >= T_HIT;
    shaft.visible = dd > 0.02; shaft.scale.y = dd; shaft.position.set(WX, -dd / 2, 0.006);
    const oilUp = t >= T_OIL ? (t > T_REW + 0.22 ? -RES_Y : easeIn(seg(t, T_OIL, T_GUSH)) * -RES_Y) : 0; shaftOil.visible = oilUp > 0.02; shaftOil.scale.y = oilUp; shaftOil.position.set(WX, RES_Y + oilUp / 2, 0.01);
    hole.visible = t > 0.1; hole.scale.setScalar(clamp(0.3 + seg(t, 0.1, 1.42) * 0.7)); pile.visible = t > 0.1 && t < T_REW + 0.22; pile.scale.set(clamp(seg(t, 0.1, 1.9)) + 0.01, 0.6 * clamp(seg(t, 0.1, 1.9)) + 0.01, 0.8 * clamp(seg(t, 0.1, 1.9)) + 0.01);
    const gh_ = gushH(t); gusher.visible = gh_ > 0.05; gcol.scale.set(1, gh_, 1); crown.position.y = gh_; crown.rotation.y = t * 2; crown.children.forEach((b, i) => b.scale.setScalar(1 + Math.sin(t * 12 + i) * 0.15));
    puddle.visible = t > T_GUSH + 0.2 && t < T_REW + 0.22; puddle.scale.set(1.3 * clamp(seg(t, T_GUSH, 4.2)), 0.8 * clamp(seg(t, T_GUSH, 4.2)), 1);
    let di = 0; for (let i = 0; i < 70; i++) { const per = 1.1; const ph = ((t * 1.0 + hash(i) * per) % per) / per; const a = hash(i + 3) * 6.283; const v = 1.4 + hash(i + 7) * 1.6;
      const show = gh_ > 0.5; const y0 = gh_; const r = v * ph * 1.3; const y = y0 + 2.2 * ph - 9 * ph * ph * 1.1;
      m4.compose(V3(WX + Math.cos(a) * r, Math.max(0.02, y), WZ + Math.sin(a) * r * 0.7), qq.identity(), V3(1, 1, 1).multiplyScalar(show && y > 0 ? 1 - ph * 0.4 : 0.0001)); drops.setMatrixAt(i, m4); }
    drops.instanceMatrix.needsUpdate = true;
    // money: gusher rain and finale rain
    const mA = t > T_RICH - 0.3 && t < 5.8, mB = t > T_CONG + 0.6; for (let i = 0; i < 90; i++) { let vis = false, x = 0, y = 0, z = 0; const sp = 0.55 + hash(i + 2) * 0.4;
      if (mA) { const t0 = T_RICH - 0.3 + hash(i) * 1.6; const u = t - t0; if (u > 0) { vis = true; x = WX + (hash(i + 1) - 0.5) * 7 + Math.sin(u * 3 + i) * 0.3; y = 9 - u * 2.6 * sp; z = WZ + (hash(i + 4) - 0.5) * 3 - 0.5; if (y < 0.03) y = 0.03; } }
      if (mB) { const t0 = T_CONG + 0.6 + hash(i + 11) * 5.0; const u = t - t0; if (u > 0) { vis = true; x = WX + 0.5 + (hash(i + 13) - 0.5) * 9; y = 10 - u * 2.2 * sp; z = (hash(i + 14) - 0.5) * 3 - 0.3; if (y < 0.03) y = 0.03; } }
      const landed = y <= 0.03; eu.set(landed ? -Math.PI / 2 : Math.sin(t * 4 + i) * 0.9, t * (1 + hash(i)) + i, landed ? hash(i) * 3 : Math.cos(t * 3 + i) * 0.7); qq.setFromEuler(eu);
      m4.compose(V3(x, y, z), qq, V3(1, 1, 1).multiplyScalar(vis ? 1 : 0.0001)); money.setMatrixAt(i, m4); }
    money.instanceMatrix.needsUpdate = true;
    // bubbles in the oil pocket
    for (let i = 0; i < 24; i++) { const u = (t * 0.4 + hash(i)) % 1; const x = 1.6 + (hash(i + 3) - 0.5) * 10; const y = RES_Y - 2.0 + u * 1.5; const inside = Math.abs(x - 1.6) < 5.5; m4.compose(V3(x, y, 0.03), qq.identity(), V3(1, 1, 0.3).multiplyScalar(inside ? 0.5 + hash(i + 5) * 0.8 : 0.0001)); bubbles.setMatrixAt(i, m4); }
    bubbles.instanceMatrix.needsUpdate = true;
    // greenhouse drop + pump
    const ghIn = t > T_PUT - 0.5 && !(t < T_REW1); { const u = seg(t, T_PUT - 0.35, T_PUT + 0.12); const y = t < T_PUT + 0.12 ? 9 * (1 - easeIn(u)) : Math.abs(Math.sin((t - T_PUT - 0.12) * 14)) * 0.12 * Math.exp(-(t - T_PUT - 0.12) * 7);
      gh.visible = ghIn; gh.position.y = y; toms.forEach((tm) => { tm.visible = ghIn; tm.position.y = y; }); }
    const pumpK = t < T_REW1 ? 0 : pop(pump, t, T_WELL + 0.05, 0.3); pump.visible = pumpK > 0.001 && t >= T_REW1; if (t >= T_REW1) pump.scale.setScalar(Math.max(0.001, pumpK));
    pail.visible = t > T_PUMP - 0.6 && t < T_CONG + 0.0 && t >= T_REW1; pail.userData.oil.position.y = 0.05 + 0.2 * seg(t, T_PUMP, 12.5);
    // lever follows the hero's hands while pumping
    let pumping = false; const lever = pump.userData.lever;
    if (t > T_PUMP - 0.15 && t < T_MASK0 - 0.05) { pumping = true; hero.group.updateMatrixWorld(true); hero.hands[0].getWorldPosition(tmp); const dy = (lever.getWorldPosition(new THREE.Vector3()).y - tmp.y); lever.rotation.z = Math.asin(clamp(dy / 0.68, -0.6, 0.6)); }
    else lever.rotation.z = -0.25;
    const flow = pumping ? clamp(Math.sin((t - T_PUMP) * 2 * Math.PI * 1.25 + 1.2) * 2) : 0; stream.visible = flow > 0.05 && t > T_PUMP; stream.position.set(WX, 0.62, -0.25); stream.scale.set(1, 0.42, 1);
    // pipes
    pipeCasing.userData.set(t >= T_REW1 ? seg(t, T_WELL - 0.2, T_WELL + 0.4) : 0, t, pumping || t > T_CONG ? 1.0 : 0.0);
    if (t < T_REW1) pipeCasing.visible = false;
    pipeFeed.userData.set(seg(t, T_SO + 0.05, T_BASE + 0.45), t, t > 16.4 ? 1.0 : 0);
    pipeEx.userData.set(seg(t, 21.1, T_GOES), t, t > T_GOES ? 1.3 : 0);
    const ventOn = t > T_GOES && t < 24.7; pipeVent.userData.set(t < 24.7 ? seg(t, 21.2, T_GOES) : 0, t, 1.3); ventCap.visible = t > T_GOES - 0.05 && t < 24.7;
    pipeMg.userData.set(seg(t, T_LEAD, T_MANGAL - 0.1), t, t > T_MANGAL ? 1.3 : 0);
    hose.userData.set(seg(t, T_PULL, 32.3), t, t > 32.3 ? 1.4 : 0);
    // still assembly
    const S = still.userData; const kb = pop(S.burner, t, T_ASM), kp = pop(S.pot, t, T_DIST), kn = pop(S.neck, t, T_CUBE - 0.05), kc = pop(S.cooler, t, 17.25);
    still.userData.crate.visible = t > 17.2; S.cooler.scale.setScalar(Math.max(0.001, kc)); S.cooler.position.y = 0.45;
    const burning = t > T_RUN; S.flame.visible = burning; S.flame.children.forEach((c, i) => c.scale.set(1, 0.8 + Math.sin(t * 25 + i * 2) * 0.3, 1)); flameL.intensity = burning && t < 25 ? 3 : 0;
    S.pot.userData.needle.rotation.z = burning ? -1.2 * seg(t, T_RUN, 19) + Math.sin(t * 20) * 0.08 : 0.6;
    const dp = ((t - T_RUN) * 2.2) % 1; S.drip.visible = burning && t > 18.3; S.drip.position.set(0.3, 0.6 - dp * 0.32, 0.2);
    canGas.visible = t > T_GAS - 0.25 || t > 20; canGas2.visible = t > T_NPZ - 0.3; canGas3.visible = t > T_NPZ - 0.15;
    if (canGas.userData.label) canGas.userData.label.material.emissive?.setHex(t > T_GAS && t < 19.3 ? 0x6a5a10 : 0x000000);
    gasDrum.visible = t > T_PULL - 0.5; subDrums[0].visible = true;
    bulb.intensity = (t > T_SO && t < T_SMOKE0 + 0.4) || (t > 23 && t < 25) || (t > 30.6 && t < 32.4) || t > T_CONG ? 6 : 1.5;
    // mangal coals
    coalL.intensity = t > T_MANGAL - 0.3 ? 2.0 + Math.sin(t * 13) * 0.4 : 0;
    mangal.userData.skewers.children.forEach((s, i) => { s.rotation.z = t > T_MANGAL ? Math.floor((t - T_MANGAL) * 1.5 + i) * Math.PI / 2 * 0 + Math.sin(t * 2 + i) * 0.1 : 0; });
    // smoke: black from the vent, grey from the mangal
    for (let i = 0; i < 46; i++) { const per = 2.4; const u = ((t - T_GOES) / per + hash(i)) % 1; let vis = ventOn && t - T_GOES > hash(i) * per * 0.6;
      const thick = t > T_BLACK ? 1.4 : 0.8; const x = VENT.x - u * 2.2 - Math.sin(u * 4 + i) * 0.25, y = VENT.y + 0.2 + u * 3.6, z = 0.1 - u * 0.8 + (hash(i + 2) - 0.5) * 0.4;
      eu.set(i, i * 2, 0); qq.setFromEuler(eu); m4.compose(V3(x, y, z), qq, V3(1, 1, 1).multiplyScalar(vis ? (0.4 + u * 1.6) * thick * (1 - Math.pow(u, 5)) : 0.0001)); smokeB.setMatrixAt(i, m4); }
    smokeB.instanceMatrix.needsUpdate = true;
    const mgOn = t > T_MANGAL - 0.1; for (let i = 0; i < 30; i++) { const per = 2.2; const u = ((t - T_MANGAL) / per + hash(i + 40)) % 1; const vis = mgOn && t - T_MANGAL > hash(i + 40) * per * 0.6;
      const x = MG.x + (hash(i + 3) - 0.5) * 0.6 + u * 0.8, y = 0.95 + u * 3.0, z = MG.z + (hash(i + 5) - 0.5) * 0.3 - u * 0.6;
      eu.set(i, i, 0); qq.setFromEuler(eu); m4.compose(V3(x, y, z), qq, V3(1, 1, 1).multiplyScalar(vis ? (0.25 + u * 1.2) * (1 - Math.pow(u, 4)) : 0.0001)); smokeG.setMatrixAt(i, m4); }
    smokeG.instanceMatrix.needsUpdate = true;
    // cars
    { const show1 = t > 4.6 && t < T_REW + 0.22; pcar.visible = show1; const u = easeOut(seg(t, 4.6, 5.25)); pcar.position.set(ROAD_X, 0, lerp(-45, -3.4, u)); const bl = Math.sin(t * 18) > 0; pcar.userData.lights[0].emissiveIntensity = bl ? 2.5 : 0.1; pcar.userData.lights[1].emissiveIntensity = bl ? 0.1 : 2.5; policeL.position.set(ROAD_X, 2.2, -3.4); policeL.color.setHex(bl ? 0x2a6aff : 0xff2a2a); policeL.intensity = show1 ? 5 : 0; }
    cars.forEach((c, i) => { const u = easeOut(seg(t, CAR_T[i] - 0.9, CAR_T[i])); const on = t > CAR_T[i] - 0.9 && t < T_CONG + 0.5; c.visible = on || (t > T_CONG); c.position.set(ROAD_X, 0, on || t > T_CONG ? lerp(-70, CAR_SLOT[i], t > T_CONG ? 1 : u) : -80); c.position.y = on && u > 0.98 ? Math.abs(Math.sin(t * 20 + i)) * 0.02 * (t < T_SO3 ? 1 : 0) : 0; });
    { const u = easeOut(seg(t, 33.0, 33.95)); fcar.visible = t > 33.0; fcar.position.set(-12.35, 0, lerp(-35, -1.9, u)); }
    // nozzle
    nozzleTree.visible = t > 33.05; pop(azs, t, 27.55, 0.35);
    // sky / light: day-night cycle
    const nk = nightK(t); skyMat.uniforms.night.value = nk; skyMat.uniforms.sunA.value = t > 25.6 && t < 26.95 ? lerp(-0.2, Math.PI * 2 - 0.2, seg(t, 25.6, 26.95)) : -0.2; skyMat.uniforms.time.value = t;
    hemi.intensity = lerp(1.1, 0.35, nk); sun.intensity = lerp(2.4, 0.2, nk); fill.intensity = lerp(0.7, 0.5, nk); grade.uniforms.tint.value.set(lerp(1, 0.72, nk), lerp(1, 0.78, nk), lerp(1, 1.15, nk));
    void rew; void st; void dug;
  }

  let lastT = -1, prevCam = null;
  return {
    render(t) {
      worldUpdate(t); heroUpdate(t); offUpdate(t); granUpdate(t);
      const c1 = camAt(t), c0 = camAt(Math.max(0, t - 1 / 30));
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 45; }
      else { cam.position.set(...c1[1]); cam.lookAt(...c1[2]); cam.fov = c1[3]; }
      // shake on the gusher / greenhouse landing
      const shake = (t > T_OIL && t < T_GUSH + 0.5 ? Math.sin(t * 47) * 0.03 : 0) + (t > T_PUT + 0.1 && t < T_PUT + 0.35 ? Math.sin(t * 60) * 0.04 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.5; }
      cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      // motion blur from screen-space camera velocity
      const tc = new THREE.Vector3(...c1[2]); const tp = new THREE.Vector3(...c0[2]); const a = tc.clone().project(cam), b = tp.clone().project(cam);
      const vel = new THREE.Vector2((a.x - b.x) * 0.5, (a.y - b.y) * 0.5); const jump = Math.hypot(c1[1][0] - c0[1][0], c1[1][1] - c0[1][1], c1[1][2] - c0[1][2]); if (jump > 3) vel.set(0, 0);
      if (vel.length() > 0.03) vel.setLength(0.03); const vl = vel.length(), ve = Math.max(0, vl - 0.01); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-0.9);
      // VHS rewind
      const vhs = t > T_REW && t < T_REW1 ? Math.sin(Math.PI * seg(t, T_REW, T_REW1)) ** 0.5 : 0; grade.uniforms.vhs.value = vhs; grade.uniforms.time.value = t;
      grade.uniforms.flash.value = (t > T_GUSH && t < T_GUSH + 0.15 ? (1 - seg(t, T_GUSH, T_GUSH + 0.15)) * 0.5 : 0) + (t > T_TAKE && t < T_TAKE + 0.12 ? (1 - seg(t, T_TAKE, T_TAKE + 0.12)) * 0.35 : 0);
      grade.uniforms.flashCol.value.set(1, 1, 1);
      composer.render();
      hud.draw(t, cam, { hero, off, gran, pump, still, canGas, HOLLOW, nozzleTree, gh, cars, pcar, hose, mangal, VENT, WX, WZ, RES_Y, TREE, GH, MG, BS, DRUM_SUB, nightK });
      lastT = t; prevCam = c1;
    },
  };
}
