// «Убежище в колодце» — cutaway story, plasticine characters, 9:16, 30 fps. Times = voice-over times (audio/well_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import * as TX from '../tex.js';
import { WellHUD } from './well_hud.js';
import { makeHouse, makeFence, makeTree } from './bus_models.js';
import { V3, sm, metal, RB, box, cyl, shadowAll, WELL, makeLining, makeWellTop, makeBucket, makeFire, makePipe, makeSofa, makeArmchair, makeLamp, makeRug, makePicture, makeShelf, makeToilet, makeLadder, makeTrophy, makeShovel, makeCarrot, makeGardenBed, makeGrowLamp, makeGarland, makeBush, makeBarrel } from './well_models.js';

export const DURATION = 45.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time

// ---------- layout (section plane z = 0, ground y = 0) ----------
const WB = WELL.bottom;
const H = {
  SH: { x: [-1.05, 1.05], y: [WB, 0.0], zd: 1.05 },
  N: { x: [1.05, 2.6], y: [WB, -5.2], zd: 2.0 },
  T1: { x: [2.6, 3.9], y: [WB, -5.7], zd: 1.6 },
  F: { x: [3.9, 6.2], y: [-7.8, -5.8], zd: 2.2 },
  LAD: { x: [3.0, 3.6], y: [-5.7, -4.3], zd: 1.0 },
  TOI: { x: [1.3, 2.5], y: [-4.3, -2.5], zd: 1.8 },
  DOOR: { x: [2.5, 2.8], y: [-4.3, -3.1], zd: 1.2 },
  LIV: { x: [2.8, 5.3], y: [-4.3, -2.4], zd: 2.2 },
  GAR: { x: [-3.9, -1.05], y: [WB, -5.0], zd: 2.2 },
};
const CH = [[5.6, -5.85], [5.6, -5.1], [7.6, -5.1], [7.6, -4.3], [5.9, -4.3], [5.9, -3.5], [7.6, -3.5], [7.6, -2.7], [5.9, -2.7], [5.9, -1.9], [7.6, -1.9], [7.6, 0.12]];
const PZ = -0.3; // pipe depth
const FIRE1 = V3(2.15, WB, -1.05), FIRE2 = V3(5.25, -7.8, -1.2);
const TREE = V3(-4.6, 0, -3.3);

// ---------- key times (voice) ----------
const T_LAND = 1.25, T_TEASE = 2.5, T_TEASE1 = 3.68, T_LOOK = 4.46, T_SEE = 5.34, T_DIG = 6.08, T_FRIENDS = 7.32, T_COLD = 8.48, T_FIRE = 11.3, T_KOSTER = 12.56, T_WARM = 13.26,
  T_WARN = 13.82, T_SMOKE = 15.96, T_LIGHT = 16.4, T_ATTN = 17.42, T_DIG2 = 19.04, T_HIDE = 21.28, T_PIPE = 22.22, T_LONG = 23.58, T_COOL = 24.82, T_INVIS = 26.66,
  T_BORED = 27.44, T_ROOMS = 29.1, T_PARU = 30.28, T_TOI = 31.08, T_LIV = 31.54, T_GAR = 32.56, T_GROW = 33.12, T_EAT = 33.72, T_WON = 34.16, T_NOFIND = 36.46,
  T_BUT = 36.98, T_MOM = 37.68, T_HOME = 38.4, T_CLIMB = 38.85, T_OUT = 40.35, T_WORRY = 40.68, T_LOSE = 41.64, T_LOST = 42.2;
// story-state time: the hook teaser (2.5–3.68) shows the finished underground house
const stateT = (t) => (DBT ? DBT : t >= T_TEASE && t < T_TEASE1 ? 35.2 + (t - T_TEASE) * 0.5 : t);
const fullMode = (t) => t > 4.445 && t < 6.02; // front half of the ground is shown (look down the well)

// hero fall / climb heights
const fallY = (t) => Math.max(WB, 1.05 + 0.6 * t - 6.94 * t * t);
const climbY = (t) => lerp(WB, 0.92, smoother(seg(t, T_CLIMB + 0.05, T_OUT)));

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.022 }, sat: { value: 1.1 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(0.92, 0.95, 1.0) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [1.25, [1.0, -6.0, 3.9], [0.0, -6.55, -0.4], 46],
  [1.9, [0.75, -6.05, 3.2], [0.0, -6.45, -0.4], 44],
  [2.15, [-2.7, 1.55, 1.9], [-4.55, 1.0, -2.6], 40, 'whip'],
  [2.5, [-2.85, 1.55, 1.6], [-4.55, 1.0, -2.6], 40],
  [2.72, [4.1, -3.3, 5.0], [4.2, -3.5, -1.0], 44, 'whip'],
  [3.6, [4.05, -3.35, 4.3], [4.2, -3.55, -1.0], 44],
  [3.85, [2.7, 2.0, 5.2], [-1.4, 0.75, -1.8], 44, 'whip'],
  [4.3, [2.5, 2.1, 4.8], [-1.0, 0.75, -1.6], 44],
  [4.44, [2.4, 2.1, 4.6], [-0.9, 0.75, -1.6], 44],
  [4.45, [0.1, -3.6, 0.2], [0.0, 1.3, -0.5], 26],
  [5.95, [0.1, -2.9, 0.2], [0.0, 1.3, -0.5], 22],
  [6.0, [0.1, -2.9, 0.2], [0.0, 1.3, -0.5], 22],
  [6.2, [1.5, -5.85, 4.3], [0.9, -6.3, -0.6], 44, 'whip'],
  [7.15, [1.9, -5.95, 4.0], [1.5, -6.3, -0.8], 44],
  [7.55, [1.1, -3.3, 12.8], [0.7, -3.5, -0.5], 50, 'whip'],
  [8.3, [1.0, -3.3, 12.3], [0.7, -3.5, -0.5], 50],
  [8.75, [2.0, -6.0, 3.3], [1.85, -6.45, -0.8], 40, 'whip'],
  [11.2, [1.9, -6.15, 2.7], [1.85, -6.5, -0.8], 40],
  [11.55, [1.9, -5.9, 3.6], [1.85, -6.45, -0.9], 42],
  [13.7, [1.85, -6.0, 3.2], [1.8, -6.45, -0.9], 42],
  [14.0, [1.6, -5.4, 3.7], [1.5, -5.62, -0.6], 40],
  [15.5, [1.6, -5.4, 3.5], [1.5, -5.62, -0.6], 40],
  [15.9, [0.9, -4.3, 9.4], [0.6, -4.6, -0.6], 46],
  [16.65, [0.9, -3.9, 9.4], [0.6, -4.2, -0.6], 46],
  [17.25, [0.0, 0.9, 8.6], [-0.9, 0.2, -1.5], 46],
  [18.6, [-0.2, 1.1, 8.0], [-0.8, 0.4, -1.5], 46],
  [19.0, [1.9, -6.0, 4.2], [1.9, -6.5, -0.8], 44, 'whip'],
  [19.4, [2.0, -6.0, 4.4], [2.1, -6.5, -0.8], 44],
  [20.8, [4.3, -6.1, 5.0], [4.4, -6.7, -0.8], 44],
  [21.3, [3.3, -5.6, 12.4], [3.2, -6.5, -0.8], 46],
  [21.95, [3.3, -5.6, 12.0], [3.2, -6.5, -0.8], 46],
  [22.35, [5.5, -5.9, 5.6], [5.7, -6.1, -0.8], 46, 'whip'],
  [23.6, [5.7, -5.6, 6.0], [5.9, -5.7, -0.8], 46],
  [24.4, [5.2, -2.9, 13.6], [6.1, -3.2, -0.5], 46],
  [25.9, [5.3, -2.8, 13.0], [6.1, -3.1, -0.5], 46],
  [26.45, [7.6, 1.05, 5.2], [7.5, 0.45, -0.8], 44],
  [27.3, [7.4, 1.0, 5.0], [7.4, 0.45, -0.8], 44],
  [27.6, [5.0, -6.85, 3.6], [4.9, -7.25, -0.9], 42, 'whip'],
  [29.0, [5.0, -6.9, 3.2], [4.9, -7.25, -0.9], 42],
  [29.35, [3.5, -5.0, 6.4], [3.5, -5.3, -0.8], 46, 'whip'],
  [30.2, [3.6, -4.8, 7.2], [3.6, -5.0, -0.8], 46],
  [30.5, [3.2, -4.3, 9.4], [3.2, -4.6, -0.8], 46],
  [30.95, [3.2, -4.3, 9.0], [3.2, -4.6, -0.8], 46],
  [31.2, [1.95, -3.2, 4.4], [1.95, -3.5, -0.9], 42, 'whip'],
  [31.45, [1.95, -3.2, 4.2], [1.95, -3.5, -0.9], 42],
  [31.7, [4.1, -3.3, 4.6], [4.1, -3.55, -1.0], 44, 'whip'],
  [32.0, [4.1, -3.3, 4.4], [4.1, -3.55, -1.0], 44],
  [32.3, [-2.3, -5.7, 4.8], [-2.4, -6.2, -1.0], 44, 'whip'],
  [33.9, [-2.2, -5.8, 4.2], [-2.3, -6.25, -1.0], 44],
  [34.5, [1.8, -3.0, 22.5], [1.8, -3.6, -1.0], 48],
  [36.9, [1.8, -3.2, 20.0], [1.8, -3.6, -1.0], 48],
  [37.25, [-2.4, 1.45, 4.4], [-1.05, 1.2, -1.1], 42, 'whip'],
  [38.0, [-2.3, 1.45, 4.1], [-1.1, 1.2, -1.1], 42],
  [38.25, [4.1, -3.3, 4.6], [4.1, -3.55, -1.0], 44, 'whip'],
  [38.7, [4.1, -3.3, 4.3], [4.1, -3.55, -1.0], 44],
  // climb: special-cased in camAt between T_CLIMB and T_OUT
  [40.7, [-0.9, 1.7, 5.0], [0.9, 1.1, -1.8], 42],
  [41.5, [-0.8, 1.7, 4.7], [0.9, 1.1, -1.8], 42],
  [42.3, [4.6, 2.2, 6.4], [0.6, 0.9, -2.4], 46],
  [45.0, [4.9, 2.5, 7.4], [0.3, 0.9, -2.6], 48],
];
const climbCam = (t) => { const y = climbY(t); return [t, [0.95, y + 1.25, 4.3], [0.0, y + 0.65, -0.4], 46]; };
function camKeys(t) {
  if (t < T_LAND) { const y = fallY(t), k = smooth(t / T_LAND); return [t, [lerp(2.1, 1.0, k), lerp(y + 1.1, -6.0, smooth(seg(t, 0.8, T_LAND))) , lerp(3.9, 3.9, k)], [lerp(0.0, 0.0, k), lerp(y + 0.45, -6.55, smooth(seg(t, 0.85, T_LAND))), -0.4], 46]; }
  if (t >= T_CLIMB && t <= T_OUT) return climbCam(t);
  if (t > 38.7 && t < T_CLIMB) { const a = CK.find((c) => c[0] === 38.7), b = climbCam(T_CLIMB); const u = seg(t, 38.7, T_CLIMB); const k = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; }
  if (t > T_OUT && t < 40.7) { const a = climbCam(T_OUT), b = CK.find((c) => c[0] === 40.7); const k = smoother(seg(t, T_OUT, 40.7)); return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; }
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const camAt = camKeys;

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfdde8, 45, 200);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- textures / materials ----------
  const tSoil = TX.soil(7), tGrass = TX.grass(8);
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const grassM = new THREE.MeshStandardMaterial({ map: tGrass.map, roughness: 0.9 });
  const depthCol = (x, y) => new THREE.Color().lerpColors(new THREE.Color(0xf0d0b0), new THREE.Color(0x8a5a3a), clamp(-y / 8));
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.4, colorFn = depthCol) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = colorFn(x, y, z); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g;
  }
  const unitSoil = () => { const m = new THREE.Mesh(boxGeo(0, 1, 0, 1, 0, 1, 0.6, (x, y) => depthCol(0, -5.5 + y * 1.5)), soilM); m.geometry.translate(-0.5, -0.5, -0.5); m.castShadow = true; m.receiveShadow = true; return m; };
  const setBox = (m, x0, x1, y0, y1, z0, z1) => { const ok = x1 - x0 > 0.003 && y1 - y0 > 0.003 && z1 - z0 > 0.003; m.visible = ok; if (!ok) return; m.scale.set(x1 - x0, y1 - y0, z1 - z0); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5a9ee0) }, hor: { value: new THREE.Color(0xdbe8f0) }, eve: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float eve; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, mix(vec3(1.0), vec3(1.0,0.72,0.55), eve), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.55); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x7a6040, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); sun.position.set(-10, 18, 14); sun.target.position.set(0, -2, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -14, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); fill.position.set(6, 3, 20); scene.add(fill);
  const frontFill = new THREE.DirectionalLight(0xfff0e0, 0.0); frontFill.position.set(2, 5, 20); scene.add(frontFill);
  const shaftLight = new THREE.PointLight(0xfff0e0, 0, 12, 1.2); scene.add(shaftLight);
  const fireL1 = new THREE.PointLight(0xff9a40, 0, 7, 1.4), fireL2 = new THREE.PointLight(0xff9a40, 0, 7, 1.4); fireL1.position.copy(FIRE1).add(V3(0, 0.5, 0.5)); fireL2.position.copy(FIRE2).add(V3(0, 0.5, 0.6)); scene.add(fireL1, fireL2);
  const lampL = new THREE.PointLight(0xffc880, 0, 5, 1.3); lampL.position.set(4.9, -3.0, -0.8); scene.add(lampL);
  const growL = new THREE.PointLight(0xff9af0, 0, 4, 1.8); growL.position.set(-2.4, -5.6, -1.7); scene.add(growL);
  const toiL = new THREE.PointLight(0xfff0c0, 0, 3, 1.4); toiL.position.set(1.9, -2.8, -0.6); scene.add(toiL);

  // ---------- ground (section) ----------
  const G = new THREE.Group(); scene.add(G);
  const holes = Object.values(H);
  const chimHoles = []; for (let i = 0; i < CH.length - 1; i++) { const a = CH[i], b = CH[i + 1]; const w = 0.2; chimHoles.push({ x: [Math.min(a[0], b[0]) - w, Math.max(a[0], b[0]) + w], y: [Math.min(a[1], b[1]) - w, Math.min(Math.max(a[1], b[1]) + w, 0)], zd: 0.62, seg: i }); }
  const allHoles = [...holes, ...chimHoles];
  { const X0 = -30, X1 = 30, Y0 = -16, Y1 = 0, ZB = -16;
    const xs = [...new Set([X0, X1, ...allHoles.flatMap((h) => h.x)])].sort((a, b) => a - b), ys = [...new Set([Y0, Y1, ...allHoles.flatMap((h) => h.y)])].sort((a, b) => a - b);
    const geos = [];
    for (let j = 0; j < ys.length - 1; j++) { let run = null; const my = (ys[j] + ys[j + 1]) / 2;
      const flush = () => { if (run) geos.push(boxGeo(run.x0, run.x1, ys[j], ys[j + 1], ZB, -run.zd)); run = null; };
      for (let i = 0; i < xs.length - 1; i++) { const mx = (xs[i] + xs[i + 1]) / 2; let zd = 0; for (const h of allHoles) if (mx > h.x[0] && mx < h.x[1] && my > h.y[0] && my < h.y[1]) zd = Math.max(zd, h.zd);
        if (run && run.zd === zd) run.x1 = xs[i + 1]; else { flush(); run = { x0: xs[i], x1: xs[i + 1], zd }; } }
      flush(); }
    const soil = new THREE.Mesh(mergeGeometries(geos), soilM); soil.castShadow = true; soil.receiveShadow = true; G.add(soil); }
  // grass top with a semicircular notch for the well
  const grassTop = (front) => { const s = new THREE.Shape(); const r = 1.03; const sg = front ? -1 : 1; s.moveTo(-40, 0); s.lineTo(-r, 0); s.absarc(0, 0, r, Math.PI, 0, !front); s.lineTo(40, 0); s.lineTo(40, 40 * sg * (front ? 0.35 : 1)); s.lineTo(-40, 40 * sg * (front ? 0.35 : 1)); s.closePath();
    const g = new THREE.ShapeGeometry(s, 24); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3);
    const m = new THREE.Mesh(g, grassM); m.position.y = 0.003; m.receiveShadow = true; return m; };
  G.add(grassTop(false));
  // front half (only for the look-down-the-well shot)
  const FRONT = new THREE.Group(); scene.add(FRONT);
  { const ZF = 14; const gg = [boxGeo(-30, -1.05, -16, 0, 0, ZF), boxGeo(1.05, 30, -16, 0, 0, ZF), boxGeo(-1.05, 1.05, -16, 0, 1.05, ZF), boxGeo(-1.05, 1.05, -16, WB, 0, 1.05)];
    const m = new THREE.Mesh(mergeGeometries(gg), soilM); m.receiveShadow = true; FRONT.add(m); FRONT.add(grassTop(true)); }
  // shaft floor: puddle + leaves
  { const pd = new THREE.Mesh(new THREE.CircleGeometry(0.32, 24, Math.PI, Math.PI), new THREE.MeshStandardMaterial({ color: 0x2a3a4a, roughness: 0.08, metalness: 0.4 })); pd.rotation.x = -Math.PI / 2; pd.position.set(-0.3, WB + 0.005, -0.15); pd.scale.y = 0.7; G.add(pd);
    const r = rng(77); for (let i = 0; i < 14; i++) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.06, 6), sm([0xb86a2a, 0xd8a03a, 0x8a5a2a][i % 3], { side: THREE.DoubleSide })); l.rotation.set(-Math.PI / 2, 0, r() * 6); const a = Math.PI + r() * Math.PI, rr = r() * 0.7; l.position.set(Math.cos(a) * rr, WB + 0.01 + i * 0.0005, Math.sin(a) * rr); l.scale.y = 0.6; G.add(l); } }
  // stones, roots, a bone and an old chest in the section face
  { const r = rng(21); const stoneM = sm(0x9a8f80, { flatShading: true, roughness: 0.9 }); const rootM = sm(0x6a4428, { roughness: 1 });
    const inHole = (x, y, pad = 0.15) => allHoles.some((h) => x > h.x[0] - pad && x < h.x[1] + pad && y > h.y[0] - pad && y < h.y[1] + pad);
    for (let i = 0; i < 260; i++) { const x = -14 + r() * 28, y = -0.15 - Math.pow(r(), 1.3) * 12; if (inHole(x, y)) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.09, 0), stoneM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); }
    for (let i = 0; i < 50; i++) { let x = -12 + r() * 24, y = -0.05; if (Math.abs(x) < 1.4 || (x > 5.5 && x < 8)) continue; const pts = [V3(x, y, 0.004)]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.3; y -= 0.07 + r() * 0.14; pts.push(V3(x, y, 0.004)); } const rt = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.01 + r() * 0.01, 5), rootM); rt.scale.z = 0.4; G.add(rt); }
    const bone = new THREE.Group(); const bm = sm(0xf0ead8); cyl(bone, 0.04, 0.04, 0.5, bm, 0, 0, 0, 10).rotation.z = Math.PI / 2; for (const s of [-1, 1]) for (const d of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), bm); b.position.set(s * 0.27, d * 0.04, 0); bone.add(b); } bone.position.set(-2.2, -9.4, 0.0); bone.rotation.z = 0.3; G.add(bone);
    const chest = new THREE.Group(); box(chest, 0.6, 0.36, 0.4, sm(0x7a4a22), 0, 0, 0, 0.03); const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 16, 1, false, 0, Math.PI), sm(0x8a5a2a)); lid.rotation.z = Math.PI / 2; lid.position.y = 0.18; chest.add(lid); box(chest, 0.62, 0.05, 0.42, metal(0xc8a040), 0, 0.05, 0); box(chest, 0.08, 0.1, 0.05, metal(0xc8a040), 0, 0.12, 0.21); chest.position.set(4.6, -10.4, -0.05); chest.rotation.z = -0.15; shadowAll(chest); G.add(chest); }
  // grass blades + flowers
  const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
  const bladeM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
  { const N = 26000; const gr = new THREE.InstancedMesh(bladeG, bladeM, N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(N); let n = 0; const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44];
    for (let i = 0; i < N * 3 && n < N; i++) { const x = -14 + r() * 28, z = -Math.pow(r(), 1.4) * 13; if (z > -0.01 || Math.hypot(x, z) < 1.15 || Math.hypot(x - TREE.x, z - TREE.z) < 0.3) continue;
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5 + (z > -0.15 ? 0.35 : 0), r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, -0.01, z), q, V3(1, (0.1 + r() * 0.16) * 1.1, 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; }
    gr.count = n; gr.receiveShadow = true; G.add(gr); }
  { const r = rng(5); const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 400); const m4 = new THREE.Matrix4(), col = new THREE.Color(); let nf = 0; const fc = [0xffffff, 0xffe066, 0xc77dff, 0xff6b6b, 0x74c0fc];
    for (let i = 0; i < 400; i++) { const x = -14 + r() * 28, z = -0.2 - r() * 11; if (Math.hypot(x, z) < 1.6) continue; m4.makeTranslation(x, 0.16 + r() * 0.12, z); fl.setMatrixAt(nf, m4); fl.setColorAt(nf, col.setHex(fc[i % 5])); nf++; } fl.count = nf; G.add(fl); }
  // yard: house, fence, trees, bushes, barrel, swing
  const house = makeHouse(7, 5.5, '#f2e2c2', '#8a3a2a', 3); house.position.set(-7.5, 0, -9.0); house.rotation.y = 0.35; G.add(house);
  G.add(makeFence(-13, -12.5, 13, -12.5)); G.add(makeFence(9.5, -12.5, 9.5, -0.3));
  const tree = makeTree(5.2, 3); tree.position.copy(TREE); G.add(tree);
  for (const [x, z, h, s] of [[6.5, -9.5, 6, 2], [-12, -4.5, 5.5, 4], [12.5, -5, 5.2, 6], [2.0, -14.5, 6.5, 5]]) { const tr = makeTree(h, s); tr.position.set(x, 0, z); G.add(tr); }
  const bushes = [[7.95, -0.75, 1.1, 11], [3.2, -1.9, 0.9, 12], [-6.8, -1.3, 1.0, 13], [5.2, -4.0, 1.0, 14]].map(([x, z, s, sd]) => { const b = makeBush(sd, s); b.position.set(x, 0, z); G.add(b); return b; });
  const barrel = makeBarrel(); barrel.position.set(-2.55, 0, -1.9); G.add(barrel);
  { const sw = new THREE.Group(); const w = sm(0xb86a3a); for (const s of [-1, 1]) { const p = box(sw, 0.1, 2.4, 0.1, w, s * 0.9, 1.2, 0); p.rotation.z = s * 0.08; } box(sw, 2.0, 0.1, 0.1, w, 0, 2.4, 0); for (const s of [-1, 1]) cyl(sw, 0.01, 0.01, 1.8, metal(0x666666), s * 0.3, 1.5, 0, 4); box(sw, 0.7, 0.05, 0.25, sm(0xd8302a), 0, 0.6, 0); sw.position.set(4.2, 0, -7.0); sw.rotation.y = -0.3; shadowAll(sw); G.add(sw); }
  { const r = rng(9); for (let i = 0; i < 10; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 5 - 12 + r() * 3, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } c.position.set(-120 + i * 30 + r() * 10, 45 + r() * 25, -200 - r() * 80); scene.add(c); } }
  G.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) { o.castShadow = o.castShadow || false; o.receiveShadow = true; } });

  // ---------- well ----------
  const lining = makeLining(); scene.add(lining); const LU = lining.userData;
  const wellTop = makeWellTop(); scene.add(wellTop); const WT = wellTop.userData;
  const bucket = makeBucket(); scene.add(bucket);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), sm(0xc8a870)); rope.geometry.translate(0, -0.5, 0); scene.add(rope);
  const ropeLine = (a, b) => { rope.position.copy(a); const d = b.clone().sub(a); rope.scale.set(1, d.length(), 1); rope.quaternion.setFromUnitVectors(V3(0, -1, 0), d.normalize()); };
  const glowT = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,190,90,0.9)'); gr.addColorStop(0.4, 'rgba(255,140,40,0.35)'); gr.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); glow.position.set(0, 0.9, -0.3); glow.scale.set(2.6, 2.6, 1); scene.add(glow);
  // icicles (cold)
  const icicles = new THREE.Group(); { const im = new THREE.MeshStandardMaterial({ color: 0xd8f0ff, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.85 }); const r = rng(3); for (let i = 0; i < 9; i++) { const h = 0.08 + r() * 0.16; const c = new THREE.Mesh(new THREE.ConeGeometry(0.025, h, 6), im); c.rotation.x = Math.PI; c.position.set(1.15 + i * 0.16, -5.2 - h / 2, -0.15 - r() * 0.6); c.userData.h = h; icicles.add(c); } } scene.add(icicles);

  // ---------- underground rooms ----------
  const fills = []; const mkFill = (h, dir, t0, t1) => { const m = unitSoil(); scene.add(m); fills.push({ h, dir, t0, t1, m }); };
  mkFill(H.N, 'x+', 6.32, 7.3); mkFill(H.T1, 'x+', 19.35, 20.05); mkFill(H.F, 'x+', 19.95, 20.8);
  mkFill(H.LAD, 'y+', 29.4, 29.95); mkFill(H.LIV, 'x+', 29.95, 30.85); mkFill(H.DOOR, 'x-', 30.55, 30.7); mkFill(H.TOI, 'x-', 30.65, 31.05); mkFill(H.GAR, 'x-', 31.75, 32.5);
  chimHoles.forEach((h, i) => { const a = CH[i], b = CH[i + 1]; const dir = b[0] > a[0] ? 'x+' : b[0] < a[0] ? 'x-' : 'y+'; const t0 = T_PIPE - 0.1 + i * 0.17; mkFill(h, dir, t0, t0 + 0.17); });
  const pops = []; const pop = (obj, t0, parent = scene) => { parent.add(obj); pops.push({ obj, t0, s: obj.scale.clone() }); return obj; };
  // living room
  const planksT = TX.planks(4); const plankM = new THREE.MeshStandardMaterial({ map: planksT.map, roughness: 0.8 }); plankM.map.repeat.set(1.2, 1.2);
  const wallT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#e8d8a8'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(200,120,80,0.18)'; g.fillRect(x, 0, 26, h); } const r = rng(5); for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(160,90,60,0.35)'; g.beginPath(); g.arc(r() * w, r() * h, 6, 0, 7); g.fill(); } }, [3, 1.2]);
  const LIVG = new THREE.Group(); scene.add(LIVG);
  { const L = H.LIV; const back = new THREE.Mesh(new THREE.PlaneGeometry(L.x[1] - L.x[0], L.y[1] - L.y[0]), new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.9 })); back.position.set((L.x[0] + L.x[1]) / 2, (L.y[0] + L.y[1]) / 2, -L.zd + 0.01); back.receiveShadow = true; LIVG.add(back);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(L.x[1] - L.x[0], 0.04, L.zd), plankM); fl.position.set((L.x[0] + L.x[1]) / 2, L.y[0] + 0.02, -L.zd / 2); fl.receiveShadow = true; LIVG.add(fl); }
  const liv = {}; const LY = H.LIV.y[0] + 0.04;
  liv.sofa = pop(makeSofa(0xc8483a), T_LIV + 0.0, LIVG); liv.sofa.position.set(3.55, LY, -1.7);
  liv.arm = pop(makeArmchair(0x3a7ac8), T_LIV + 0.08, LIVG); liv.arm.position.set(4.55, LY, -1.15); liv.arm.rotation.y = -0.35;
  liv.lamp = pop(makeLamp(), T_LIV + 0.16, LIVG); liv.lamp.position.set(5.05, LY, -1.85);
  liv.rug = pop(makeRug(0.8), T_LIV + 0.04, LIVG); liv.rug.position.set(3.9, LY + 0.005, -1.0);
  liv.pic = pop(makePicture(), T_LIV + 0.24, LIVG); liv.pic.position.set(3.55, -3.0, -2.17);
  liv.shelf = pop(makeShelf(), T_LIV + 0.3, LIVG); liv.shelf.position.set(4.75, -3.05, -2.05);
  liv.garland = pop(makeGarland(2.9, 5.2, -2.5, -1.9, 12), T_LIV + 0.34, LIVG);
  const trophy = makeTrophy(); scene.add(trophy);
  // toilet
  const TOIG = new THREE.Group(); scene.add(TOIG);
  { const T = H.TOI; const back = new THREE.Mesh(new THREE.PlaneGeometry(T.x[1] - T.x[0], T.y[1] - T.y[0]), plankM); back.position.set((T.x[0] + T.x[1]) / 2, (T.y[0] + T.y[1]) / 2, -T.zd + 0.01); TOIG.add(back);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(T.x[1] - T.x[0], 0.04, T.zd), sm(0xd8d0c0)); fl.position.set((T.x[0] + T.x[1]) / 2, T.y[0] + 0.02, -T.zd / 2); fl.receiveShadow = true; TOIG.add(fl); }
  const toilet = pop(makeToilet(), T_TOI, TOIG); toilet.position.set(1.85, H.TOI.y[0] + 0.04, -1.3);
  const toiBulb = pop(new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff2c0, toneMapped: false })), T_TOI + 0.1, TOIG); toiBulb.position.set(1.9, -2.72, -0.9);
  const ladder = pop(makeLadder(1.75), 30.0); ladder.position.set(3.3, H.T1.y[0], -0.95);
  // garden
  const GARG = new THREE.Group(); scene.add(GARG);
  const beds = [makeGardenBed(1.4, 1), makeGardenBed(1.2, 2)]; beds[0].position.set(-3.0, WB, -1.45); beds[1].position.set(-1.75, WB, -1.6); beds.forEach((b, i) => pop(b, T_GAR + i * 0.1, GARG));
  const grow = pop(makeGrowLamp(2.4), T_GAR + 0.2, GARG); grow.position.set(-2.4, -5.35, -1.5);
  const pulled = makeCarrot(1.2); scene.add(pulled);
  // kitchen corner by fire 2: log stool, pot, firewood
  const stool = pop(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.34, 14), sm(0x8a5a32)), 21.3); stool.position.set(4.6, -7.8 + 0.17, -0.85); shadowAll(stool);
  const wood = new THREE.Group(); for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 8), sm(0x7a4a22)); l.rotation.z = Math.PI / 2; l.position.set(5.85, -7.8 + 0.07 + Math.floor(i / 3) * 0.11, -1.6 + (i % 3) * 0.13 + (i >= 3 ? 0.06 : 0)); wood.add(l); } shadowAll(wood); pop(wood, 21.4);

  // fires
  const fire1 = makeFire(); fire1.position.copy(FIRE1); scene.add(fire1);
  const fire2 = makeFire(); fire2.position.copy(FIRE2); scene.add(fire2);
  // chimney pipe (cutaway: back half)
  const pipe = makePipe(CH, PZ, 0.1); scene.add(pipe); const PU = pipe.userData;
  // smoke
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const mkPuff = (col, op) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: col, transparent: true, opacity: op, depthWrite: false })); p.visible = false; scene.add(p); return p; };
  const smoke = []; for (let i = 0; i < 46; i++) smoke.push(mkPuff(0x6a6a6a, 0.7));
  const breath = []; for (let i = 0; i < 4; i++) breath.push(mkPuff(0xffffff, 0.6));
  const dust = []; for (let i = 0; i < 12; i++) dust.push(mkPuff(0xd8c0a0, 0.7));
  const clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.06, 0), sm(0x7a5434, { roughness: 1, flatShading: true }), 30); clods.frustumCulled = false; scene.add(clods);

  // ---------- characters ----------
  const hero = new Char3D({ smooth: true, coat: '#ff9a1f', pants: '#2f4f8f', shoes: '#f2f2f2', sole: '#d8302a', coatLen: 0, hair: '#6a3a1a', skin: '#f2c49b', cuff: '#ff9a1f' }); scene.add(hero.group); hero.group.scale.setScalar(0.8);
  { const cap = new THREE.Group(); const cm = sm(0xd8302a); const dome = new THREE.Mesh(new THREE.SphereGeometry(0.335, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), cm); dome.scale.set(1.02, 0.8, 1.02); cap.add(dome); const vis = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 20, 1, false, 0, Math.PI), cm); vis.position.set(0, 0.0, -0.3); vis.rotation.y = Math.PI / 2; vis.scale.set(1, 1, 1); cap.add(vis); const btn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), sm(0xffffff)); btn.position.y = 0.27; cap.add(btn); cap.position.set(0, 0.42, -0.01); cap.rotation.x = -0.12; hero.head.add(cap); hero.hair.scale.set(0.92, 0.8, 0.92);
    for (let i = 0; i < 3; i++) box(hero.spine, 0.44, 0.045, 0.02, sm(0xffffff), 0, 0.28 + i * 0.1, 0.165); }
  const f1 = new Char3D({ smooth: true, coat: '#b85ad8', skirt: '#8a3ab8', coatLen: 0, hair: '#e8a838', skin: '#f5cfae', cuff: '#b85ad8', shoes: '#ff6a9a' }); scene.add(f1.group); f1.group.scale.setScalar(0.78);
  { for (const s of [-1, 1]) { const pt = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), sm(0xe8a838)); pt.position.set(s * 0.36, 0.2, -0.05); pt.scale.set(0.8, 1.3, 0.8); f1.head.add(pt); const bw = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.025, 6, 12), sm(0xff3a7a)); bw.position.set(s * 0.33, 0.33, -0.05); bw.rotation.y = Math.PI / 2; f1.head.add(bw); } }
  const f2 = new Char3D({ smooth: true, coat: '#3aa86a', pants: '#5a4a3a', coatLen: 0, hair: '#2a1e16', skin: '#e8b48a', cuff: '#3aa86a', shoes: '#3a3a3a' }); scene.add(f2.group); f2.group.scale.setScalar(0.82); f2.spine.children[0].scale.set(1.15, 1, 0.92);
  { const gm = sm(0x1a1a1a); for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 6, 16), gm); r.position.set(s * 0.12, 0.3, 0.29); f2.head.add(r); } box(f2.head, 0.08, 0.015, 0.015, gm, 0, 0.31, 0.3); }
  const mom = new Char3D({ smooth: true, coat: '#e86a7a', skirt: '#c84a5a', coatLen: 0, hair: '#8a4a2a', skin: '#f2c8a8', cuff: '#e86a7a', shoes: '#7a3a3a' }); scene.add(mom.group);
  { const bun = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), sm(0x8a4a2a)); bun.position.set(0, 0.62, -0.2); mom.head.add(bun); box(mom.spine, 0.34, 0.4, 0.02, sm(0xffffff), 0, 0.2, 0.17, 0.01); const ap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.02), sm(0xffffff)); ap.position.set(0, -0.2, 0.25); mom.hips.add(ap); }
  const people = [hero, f1, f2, mom];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  // hand props
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); };
  const shovel = makeShovel(); holdIn(shovel, hero, 1, 0.35);
  const match = new THREE.Group(); { cyl(match, 0.006, 0.006, 0.12, sm(0xf0d8a0), 0, -0.06, 0, 6); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), sm(0xb02a1a)); hd.position.y = -0.125; match.add(hd); const fl = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06, 8), new THREE.MeshBasicMaterial({ color: 0xffb040, toneMapped: false })); fl.rotation.x = Math.PI; fl.position.y = -0.16; match.add(fl); match.userData.fl = fl; } holdIn(match, hero, 0, Math.PI / 2 + 0.6);
  const pipePiece = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.6, 14), metal(0xb06a4a, 0.4)); holdIn(pipePiece, hero, 0, 0); pipePiece.position.set(0, -0.06, 0);
  const sticks = new THREE.Group(); for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 6), sm(0x7a4a22)); s.rotation.z = (i - 1) * 0.3; s.position.x = (i - 1) * 0.03; sticks.add(s); } holdIn(sticks, hero, 0, 0);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.32, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new WellHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const SIT = { legR: [1.35, 0.08], legL: [1.35, 0.12], kneeR: 1.35, kneeL: 1.35, hipY: -0.38 };
  const HUG = { legR: [1.9, 0.12], legL: [1.9, 0.12], kneeR: 2.5, kneeL: 2.5, hipY: -0.8, spine: [0.25, 0, 0], armR: [1.15, 0.05, 0], armL: [1.15, 0.05, 0], elbowR: 1.0, elbowL: 1.0, head: [-0.05, 0, 0] };
  const KNEEL = { legR: [0.15, 0.1], legL: [1.2, 0.1], kneeR: 1.95, kneeL: 1.45, hipY: -0.5, spine: [0.3, 0, 0] };
  const DIG = (ts, ph = 0) => { const sw = Math.sin((ts - ph) * 9); return { spine: [0.4 + sw * 0.15, 0, 0], armR: [1.0 + sw * 0.45, 0.1, 0], elbowR: 0.5, armL: [0.8 + sw * 0.45, -0.1, 0], elbowL: 0.6, kneeR: 0.35, kneeL: 0.35, hipY: -0.07, legR: [0.25, 0.05], legL: [0.35, 0.05], head: [-0.1, 0, 0] }; };
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const talk = (t, on = true) => (on && Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const fire1K = (ts) => (ts < 12.05 ? 0 : ts < T_DIG2 + 0.1 ? smooth(seg(ts, 12.05, 12.6)) : 1 - smooth(seg(ts, T_DIG2 + 0.1, T_DIG2 + 0.35)));
  const fire1Logs = (ts) => ts > 11.45;
  const fire2K = (ts) => (ts < 20.95 ? 0 : smooth(seg(ts, 20.95, 21.3)) * (ts > 38.6 ? 0.7 : 1));
  const cold = (ts) => smooth(seg(ts, T_COLD - 0.1, 9.4)) * (1 - smooth(seg(ts, 12.3, T_WARM + 0.2)));
  const eve = (ts) => smooth(seg(ts, 38.9, 40.6));

  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; shovel.visible = false; match.visible = false; pipePiece.visible = false; sticks.visible = false; trophy.visible = false; pulled.visible = false;
    hero.group.rotation.set(0, 0, 0);
    if (ts < T_LAND) { // falling cannonball
      const y = fallY(ts); place(hero, lerp(-0.25, 0.0, ts / T_LAND), y, -0.3, 0.15); hero.group.rotation.z = Math.sin(ts * 5) * 0.12;
      p = { legR: [1.7, 0.12], legL: [1.7, 0.12], kneeR: 2.3, kneeL: 2.3, spine: [0.3, 0, 0], armR: [1.15, 0.15, 0], armL: [1.15, 0.15, 0], elbowR: 1.15, elbowL: 1.15, head: [-0.25, 0, 0], hipY: -0.1 }; f = { eyes: 'wide', mouth: 'grin', brow: 'up' };
      if (ts > 0.55) f = { eyes: 'squeeze', mouth: 'scream', brow: 'up' };
    } else if (ts < T_TEASE) { // landed: squat, dizzy, "shh"
      place(hero, 0.0, WB, -0.32, 0.1); const k = 1 - smooth(seg(ts, T_LAND + 0.05, 1.55)); p = { hipY: -0.32 * k, kneeR: 1.0 * k, kneeL: 1.0 * k, legR: [0.5 * k, 0.1], legL: [0.5 * k, 0.1], spine: [0.25 * k, 0, 0], armR: [0.6, 0.6 * k + 0.15, 0], armL: [0.6, 0.6 * k + 0.15, 0], elbowR: 0.4, elbowL: 0.4 }; f = { eyes: 'dizzy', mouth: 'wavy', brow: null };
      if (ts > 1.55) { hero.group.rotation.z = Math.sin(ts * 7) * 0.05 * (1 - seg(ts, 1.55, 1.95)); }
      if (ts > 1.95) { p = { armR: [1.55, 0.35, -0.2], elbowR: 2.35, armL: [0.2, 0.15, 0], head: [-0.05, 0, 0.1] }; f = { eyes: 'happy', mouth: 'blow', brow: null }; }
    } else if (ts >= T_WON && ts < 38.75 || ts >= 35 && ts < 36) { // armchair with trophy
      place(hero, 4.55, H.LIV.y[0] + 0.04, -1.08, -0.35); trophy.visible = ts < 38.3;
      p = { ...SIT, legR: [1.25, 0.15], legL: [1.25, 0.2], kneeR: 0.9, kneeL: 0.9, armR: [2.6, 0.25, 0], elbowR: 0.5, armL: [0.6, 0.55, 0], elbowL: 1.4, spine: [-0.15, 0, 0], head: [-0.05, 0.2, 0.1] }; f = { eyes: 'happy', mouth: 'grin' };
      if (ts > 35.4 && ts < 37.5 && !(ts >= 35 && ts < 36 && t < 4)) { const sw = Math.sin(ts * 4) * 0.15; p.armR = [1.0, 0.2, 0]; p.elbowR = 1.6; p.head = [0, 0.2 + sw, 0.1]; f = { eyes: 'half', mouth: 'smile' }; }
      if (ts > T_MOM + 0.2) { const k = smooth(seg(ts, T_HOME - 0.2, T_HOME + 0.05)); hero.group.position.y += Math.sin(k * Math.PI) * 0.35; p = { ...SIT, armR: [2.7 * k, 0.6, 0], armL: [2.7 * k, 0.6, 0], elbowR: 0.4, elbowL: 0.4, head: [-0.4 * k, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
    } else if (ts < T_DIG) { // at the bottom, looking up
      place(hero, 0.0, WB, -0.32, 0.1); p = { head: [-0.55, 0, 0], armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0] }; f = { eyes: 'open', mouth: 'smile', brow: null };
      if (ts > T_SEE) { f = { eyes: 'wide', mouth: 'o', brow: 'up' }; p.armR = [0.4, 0.5, 0]; p.armL = [0.4, 0.5, 0]; p.elbowR = 1.6; p.elbowL = 1.6; }
    } else if (ts < T_FRIENDS - 0.1) { // dig sideways
      const u = seg(ts, 6.3, 7.25); place(hero, lerp(0.15, 1.3, u), WB, -0.55, 1.15); shovel.visible = ts > 6.25; p = DIG(ts); f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts < 6.32) { const k = seg(ts, T_DIG, 6.32); p = { spine: [0.3, 0, 0], armR: [1.3, 0, 0], armL: [1.3, 0, 0], elbowR: 0.2 + k, elbowL: 0.2 + k, head: [0, 0, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'angry' }; }
    } else if (ts < T_COLD) { // hiding in the niche
      place(hero, 1.85, WB, -0.85, -0.15); p = { legR: [0.2, 0.1], legL: [0.2, 0.15], kneeR: 0.5, kneeL: 0.5, hipY: -0.12, spine: [-0.05, 0, 0], armR: [1.55, 0.35, -0.2], elbowR: 2.35, armL: [0.1, 0.1, 0], head: [-0.15, -0.35, 0] }; f = { eyes: 'open', mouth: 'blow', brow: 'up' };
    } else if (ts < T_FIRE) { // freezing
      place(hero, 1.85, WB, -0.95, -0.15); const sh = Math.sin(ts * 55) * 0.03; p = { ...HUG, spine: [0.25 + sh, 0, sh], head: [-0.05, sh * 2, sh] }; hero.group.position.x += sh * 0.3; f = { eyes: ts > 10.4 ? 'squeeze' : 'half', mouth: 'wavy', brow: 'worried' };
    } else if (ts < T_WARN) { // building the fire
      place(hero, 1.45, WB, -0.7, 0.75); p = { ...KNEEL, armR: [0.9, 0.1, 0], elbowR: 0.7, armL: [0.9, -0.1, 0], elbowL: 0.7, head: [0.3, 0, 0] }; f = { eyes: 'half', mouth: 'wavy', brow: 'worried' };
      if (ts < 11.5) { sticks.visible = true; p.armL = [1.0, 0.0, 0]; p.elbowL = 0.4; }
      else if (ts < 12.15) { match.visible = true; match.userData.fl.visible = ts > 11.85; const k = seg(ts, 11.7, 11.85); p.armL = [1.2, 0.2, 0]; p.elbowL = 0.9; p.armR = [1.1 + Math.sin(k * Math.PI) * 0.3, -0.1, 0]; p.elbowR = 0.9; f = { eyes: 'open', mouth: 'o', brow: 'worried' }; }
      else { const wv = Math.sin(ts * 6) * 0.08; p.armR = [1.25, 0.2 + wv, 0]; p.armL = [1.25, 0.2 - wv, 0]; p.elbowR = 0.3; p.elbowL = 0.3; p.head = [0.15, 0, 0]; f = { eyes: ts > T_WARM - 0.1 ? 'happy' : 'open', mouth: ts > T_WARM - 0.1 ? 'grin' : 'smile', brow: null }; }
    } else if (ts < 15.6) { // warning to the viewer
      place(hero, 1.45, WB, -0.55, 0.15); const wag = Math.sin(ts * 14) * 0.25; p = { armR: [2.5, 0.25, 0], elbowR: 0.35, armL: [0.35, 0.55, 0], elbowL: 2.0, head: [0.05, 0, wag * 0.2] }; hero.arms[0].rotation.z += 0; p.armR = [2.5, 0.25 + wag, 0]; f = { eyes: 'open', mouth: talk(ts, ts < 15.4), brow: 'angry' };
    } else if (ts < T_DIG2) { // warming by the fire, happy
      place(hero, 1.45, WB, -0.7, 0.75); p = { ...KNEEL, armR: [1.25, 0.2, 0], armL: [1.25, 0.2, 0], elbowR: 0.3, elbowL: 0.3, head: [0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'smile' };
      if (ts > 17.6) { p.head = [-0.5, 0, 0]; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
    } else if (ts < 20.95) { // stomp, dig further
      if (ts < 19.35) { place(hero, 1.75, WB, -0.85, 1.0); const st = Math.abs(Math.sin((ts - T_DIG2) * 18)); p = { legL: [0.6 * st, 0.1], kneeL: 0.8 * st, armR: [0.4, 0.5, 0], armL: [0.4, 0.5, 0], elbowR: 1.2, elbowL: 1.2, spine: [0.2, 0, 0], head: [0.4, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; }
      else { const u = seg(ts, 19.35, 20.85); const x = lerp(2.0, 4.55, u); const y = x > 3.95 ? -7.8 : WB; place(hero, x, y, -0.7, 1.15); shovel.visible = true; p = DIG(ts); f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
    } else if (ts < T_PIPE - 0.1) { // second fire
      place(hero, 4.55, -7.8, -0.75, 0.6); p = { ...KNEEL, armR: [1.25, 0.2, 0], armL: [1.25, 0.2, 0], elbowR: 0.3, elbowL: 0.3 }; f = { eyes: 'happy', mouth: 'smile' };
    } else if (ts < 24.3) { // install the pipe
      place(hero, 5.15, -7.8, -0.55, 0.25); pipePiece.visible = true; const k = Math.sin(ts * 7); p = { armL: [2.7 + k * 0.1, 0.15, 0], elbowL: 0.3, armR: [2.5 - k * 0.1, 0.25, 0], elbowR: 0.6, head: [-0.5, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
    } else if (ts < T_ROOMS) { // sit on the stool by the fire; bored
      place(hero, 4.6, -7.8 + 0.34, -0.85, 0.45); p = { ...SIT, hipY: -0.38, armR: [1.2, 0.2, 0], armL: [1.2, 0.2, 0], elbowR: 0.4, elbowL: 0.4 }; f = { eyes: 'happy', mouth: 'smile' }; hero.group.position.y -= 0.0;
      if (ts > T_BORED) { p = { ...SIT, spine: [0.35, 0, 0], armR: [1.3, 0.35, 0], elbowR: 2.4, armL: [0.9, 0.1, 0], elbowL: 1.4, head: [0.15, 0, 0.2] }; f = { eyes: 'half', mouth: ts > 28.2 && ts < 28.7 ? 'o' : 'flat', brow: 'flat' }; }
    } else if (ts < T_PARU) { // dig up the ladder hole
      place(hero, 3.3, WB, -0.6, 0.2); shovel.visible = true; const sw = Math.sin(ts * 10); p = { armR: [2.6 + sw * 0.25, 0.1, 0], elbowR: 0.4, armL: [2.4 + sw * 0.25, -0.1, 0], elbowL: 0.6, head: [-0.5, 0, 0], spine: [-0.1, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (ts < T_TOI) { // dig the living room
      const u = seg(ts, 29.95, 30.85); place(hero, lerp(3.4, 4.9, u), H.LIV.y[0], -0.8, 1.2); shovel.visible = true; p = DIG(ts); f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (ts < T_LIV) { // toilet thumbs up
      place(hero, 2.2, H.TOI.y[0] + 0.04, -0.6, -0.3); p = { armR: [1.3, 0.3, 0], elbowR: 1.3, armL: [0.2, 0.1, 0], head: [0, 0.2, 0.1] }; f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < 31.92) { // flop on the sofa
      place(hero, 3.6, LY, -1.5, 0.1); const k = smooth(seg(ts, T_LIV, 31.75)); hero.group.position.y += 0.12 * Math.sin(k * Math.PI) ; p = { ...SIT, hipY: -0.32, armR: [0.9, 0.9, 0], armL: [0.9, 0.9, 0], elbowR: 0.6, elbowL: 0.6, spine: [-0.25, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < T_GROW) { // dig the garden
      const u = seg(ts, 31.92, 32.5); place(hero, lerp(-1.1, -2.7, u), WB, -0.7, -1.2); shovel.visible = ts < 32.6; p = DIG(ts); f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 32.6) { place(hero, -2.75, WB, -0.62, 0.3); p = { armR: [0.8, 0.6, 0], elbowR: 1.5, armL: [0.8, 0.6, 0], elbowL: 1.5 }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else { // pull a carrot, eat it
      place(hero, -2.75, WB, -0.62, 0.3); const k = smooth(seg(ts, 33.25, 33.5)); pulled.visible = ts > 33.25;
      p = { spine: [0.55 * (1 - k), 0, 0], armR: [1.1 + k * 0.4, 0.1, 0], elbowR: 0.3 + k * 1.6, armL: [0.3, 0.3, 0], head: [0.3 * (1 - k), 0, 0], kneeR: 0.4 * (1 - k), kneeL: 0.4 * (1 - k), hipY: -0.1 * (1 - k) }; f = { eyes: 'open', mouth: 'smile' };
      if (ts > T_EAT - 0.1) { const ch = Math.sin(ts * 22) > 0; f = { eyes: 'happy', mouth: ch ? 'grin' : 'flat' }; }
    }
    // climb out (state time beyond the armchair)
    if (ts >= 38.75 && ts < T_OUT + 0.01) { const y = climbY(ts); place(hero, 0.02, y + 0.03, -0.3, 0.2); const a = Math.sin(ts * 7); p = { armR: [2.9, 0.1 + a * 0.05, 0], elbowR: 0.3, armL: [2.9, 0.1 - a * 0.05, 0], elbowL: 0.3, legR: [0.1, 0.05], legL: [0.1, 0.05], head: [-0.35, 0, 0] }; f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; }
    else if (ts >= T_OUT) {
      const hop = smooth(seg(ts, T_OUT, 40.75)); const x0 = V3(0.02, 0.95, -0.3), x1 = V3(0.45, 0, -1.6);
      place(hero, lerp(x0.x, x1.x, hop), lerp(x0.y, x1.y, hop) + Math.sin(hop * Math.PI) * 0.45, lerp(x0.z, x1.z, hop), 0.1); p = { armR: [0.4, 0.3, 0], armL: [0.4, 0.3, 0], head: [0.1, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'worried' };
      if (ts > 40.75) { p = { armR: [0.2, 0.15, 0], armL: [1.0, 0.5, 0], elbowL: 2.0, head: [0.15, -0.3, 0.15] }; f = { eyes: 'half', mouth: 'grin', brow: 'worried' }; }
      if (ts > T_LOSE) { const u = seg(ts, 42.0, 45); const w = walkPose(ts * 7, 0.3); place(hero, lerp(0.45, 0.25, u), 0, lerp(-1.6, -4.4, u), u > 0 ? Math.PI - 0.1 : 0.1); p = u > 0 ? { ...w, armR: [1.0, 0.3, 0], elbowR: 0.2, head: [0.35, 0.6, 0] } : { armR: [0.2, 0.1, 0], armL: [0.2, 0.1, 0], head: [0.35, 0, 0] }; f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; }
    }
    hero.pose(p); hero.setFace(f);
  }

  // friends: f1 (girl), f2 (boy)
  const RIM = [V3(-0.42, 0, -1.28), V3(0.45, 0, -1.3)];
  const SEARCH = [V3(-3.4, 0, -1.6), V3(2.9, 0, -2.6)];
  function friends(t, ts) {
    [[f1, 0], [f2, 1]].forEach(([fr, i]) => {
      let p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }, f = { eyes: 'open', mouth: 'smile', brow: null }; fr.group.visible = true; fr.group.rotation.set(0, 0, 0);
      const lean = (k, look = 0) => ({ spine: [0.85 * k, 0, 0], head: [0.5 * k, 0, 0], armR: [0.75 * k, 0.25, 0], armL: [0.75 * k, 0.25, 0], elbowR: 0.5, elbowL: 0.5, legR: [-0.25 * k, 0.05], legL: [-0.25 * k, 0.05] });
      const walk = (a, b, t0, t1, ry1) => { const u = smooth(seg(ts, t0, t1)); const pos = a.clone().lerp(b, u); const moving = ts > t0 && ts < t1; place(fr, pos.x, 0, pos.z, moving ? Math.atan2(b.x - a.x, b.z - a.z) : ry1); if (moving) p = { ...walkPose(ts * 10 + i, 0.5) }; return moving; };
      const TP = [V3(-4.95, 0, -2.6), V3(-4.25, 0, -2.55)][i];
      if (ts < 2.5) { // counting at the tree
        place(fr, TP.x, 0, TP.z, Math.PI + (i ? -0.2 : 0.2)); p = { armR: [2.1, 0.0, 0], armL: [2.1, 0.0, 0], elbowR: 1.9, elbowL: 1.9, head: [0.35, 0, 0], spine: [0.15, 0, 0] }; f = { eyes: 'closed', mouth: talk(ts), brow: null };
        if (ts > 2.22) { const k = smooth(seg(ts, 2.22, 2.42)); fr.group.rotation.y = lerp(Math.PI, i ? -0.3 : 0.4, k); p = { armR: [0.6 * (1 - k) + 0.3, 0.3, 0], armL: [0.6 * (1 - k) + 0.3, 0.3, 0], elbowR: 1.0, elbowL: 1.0 }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      } else if (ts < T_DIG) { // the "what if": walk to the well and look down
        if (!walk(TP, RIM[i], 3.74, 4.4, 0)) { if (ts >= 4.4) { place(fr, RIM[i].x, 0, RIM[i].z, i ? -0.15 : 0.15); p = lean(smooth(seg(ts, 4.4, 4.7))); f = { eyes: 'open', mouth: 'o', brow: null };
          if (ts > T_SEE) { p.armR = [1.2, 0.3, 0]; p.elbowR = 0.1; f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; } } else { place(fr, TP.x, 0, TP.z, 0.3); } }
      } else if (ts < T_COLD) { // look down, see nothing
        place(fr, RIM[i].x, 0, RIM[i].z, i ? -0.15 : 0.15); p = lean(1); f = { eyes: 'open', mouth: 'flat', brow: 'up' };
        if (ts > 7.98) { p = { ...lean(0.6), armR: [0.5, 0.7, 0], armL: [0.5, 0.7, 0], elbowR: 1.6, elbowL: 1.6 }; f = { eyes: 'half', mouth: 'wavy', brow: 'worried' }; }
      } else if (ts < T_SMOKE) { // searching around
        place(fr, SEARCH[i].x, 0, SEARCH[i].z, (i ? -0.6 : 0.5) + Math.sin(ts * 0.8 + i) * 0.6); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0, Math.sin(ts * 1.3 + i) * 0.5, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'flat' };
      } else if (ts < T_DIG2 + 0.1) { // smoke! come to look
        const S = [V3(-3.2, 0, -1.7), V3(-2.3, 0, -3.1)][i];
        if (!walk(S, RIM[i], 17.95, 18.85, 0)) { if (ts < 17.95) { place(fr, S.x, 0, S.z, i ? 0.9 : 1.1); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0, 0.3, 0] }; f = { eyes: 'open', mouth: 'flat' }; if (ts > T_ATTN - 0.1) { p.head = [-0.1, 0, 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; p.armR = [1.4, 0.3, 0]; p.elbowR = 0.1; } }
          else { place(fr, RIM[i].x, 0, RIM[i].z, i ? -0.15 : 0.15); p = lean(smooth(seg(ts, 18.85, 19.1))); f = { eyes: 'open', mouth: 'o', brow: 'up' }; } }
      } else if (ts < T_PIPE) { // look into the dark well again
        place(fr, RIM[i].x, 0, RIM[i].z, i ? -0.15 : 0.15); p = lean(1); f = { eyes: 'half', mouth: 'flat', brow: 'worried' };
        if (ts > 21.2) { p = { ...lean(0.5), armR: [0.5, 0.7, 0], armL: [0.5, 0.7, 0], elbowR: 1.6, elbowL: 1.6 }; f = { eyes: 'half', mouth: 'wavy', brow: 'worried' }; }
      } else if (ts < T_WON) { // wander; f2 passes the chimney bush
        if (i === 1) { const a = V3(4.6, 0, -1.7), b = V3(10.0, 0, -1.9); if (!walk(a, b, 25.9, 27.6, 1.4)) place(fr, ts < 25.9 ? a.x : b.x, 0, ts < 25.9 ? a.z : b.z, 1.4); p = ts > 25.9 && ts < 27.6 ? { ...walkPose(ts * 8, 0.4), armR: [0.3, 0.2, 0], head: [0, -0.4, 0] } : p; f = { eyes: 'open', mouth: 'flat', brow: null }; if (ts > 26.4 && ts < 27.2) { p.head = [0.15, -0.9, 0]; f = { eyes: 'half', mouth: 'flat', brow: 'flat' }; } }
        else { place(fr, SEARCH[0].x, 0, SEARCH[0].z, 0.6); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0, Math.sin(ts * 1.3) * 0.5, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'flat' }; }
      } else if (ts < T_LOSE) { // can't find: f1 in the barrel, f2 scratches head
        if (i === 0) { place(fr, -2.55, 0, -1.25, Math.PI); p = { spine: [1.1, 0, 0], head: [0.4, 0, 0], armR: [1.6, 0.2, 0], armL: [1.6, 0.2, 0], elbowR: 0.4, elbowL: 0.4, legR: [-0.2, 0.08], legL: [-0.2, 0.08] }; f = { eyes: 'open', mouth: 'o' }; }
        else { place(fr, 2.4, 0, -1.7, -0.4); const sc = Math.sin(ts * 14) * 0.2; p = { armR: [2.7, 0.4, 0], elbowR: 2.0 + sc, armL: [0.2, 0.15, 0], head: [0, -0.3, 0.2] }; f = { eyes: 'half', mouth: 'wavy', brow: 'worried' }; }
        if (ts > T_MOM + 0.4) { place(fr, i ? 2.4 : -2.55, 0, i ? -1.7 : -1.25, i ? -0.8 : 0.9); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
      } else { // found him: point & laugh
        const S = i ? V3(2.4, 0, -1.7) : V3(-2.55, 0, -1.25), D = i ? V3(3.3, 0, -1.0) : V3(2.65, 0, -2.0);
        if (!walk(S, D, T_LOSE, 42.3, 0)) { place(fr, D.x, 0, D.z, i ? -0.5 : -0.3); const lg = Math.sin(ts * 20 + i) * 0.06; const jump = Math.abs(Math.sin(ts * 9 + i * 1.5)) * 0.12; fr.group.position.y = jump; p = { armR: [1.5, 0.2, 0], elbowR: 0.1, armL: [0.7, 0.4, 0], elbowL: 1.8, spine: [-0.15 + lg, 0, 0], head: [-0.2 + lg, 0, 0.1] }; f = { eyes: 'squeeze', mouth: 'grin', brow: null }; }
      }
      fr.pose(p); fr.setFace(f);
    });
  }
  function momUpdate(t, ts) {
    mom.group.visible = ts > T_BUT && ts < 46; if (!mom.group.visible) { mom.group.position.set(0, -50, 0); return; }
    let p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }, f = { eyes: 'open', mouth: 'flat', brow: 'angry' };
    const A = V3(-4.2, 0, -1.6), RM = V3(-1.5, 0, -0.95), CR = V3(1.95, 0, -0.65);
    if (ts < 37.55) { const u = smooth(seg(ts, T_BUT, 37.55)); const pos = A.clone().lerp(RM, u); place(mom, pos.x, 0, pos.z, 1.2); p = walkPose(ts * 11, 0.5, 0.4); f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; }
    else if (ts < 38.75) { place(mom, RM.x, 0, RM.z, 1.0); const k = smooth(seg(ts, 37.55, 37.8)); p = { spine: [0.5 * k, 0, 0], head: [0.35 * k, 0, 0], armR: [1.9, -0.25, 0.4], elbowR: 2.0, armL: [1.9, -0.25, -0.4], elbowL: 2.0 }; f = { eyes: 'squeeze', mouth: ts > 37.8 ? 'scream' : 'open', brow: 'angry' }; }
    else if (ts < T_OUT + 0.1) { // crank the winch
      place(mom, CR.x, 0, CR.z, -Math.PI / 2 + 0.25); const a = (ts - 38.75) * 9; p = { armR: [2.0 + Math.sin(a) * 0.35, -0.1, 0], elbowR: 0.5 + Math.cos(a) * 0.3, armL: [2.0 + Math.sin(a) * 0.35, 0.15, 0], elbowL: 0.5 + Math.cos(a) * 0.3, spine: [0.1, 0, 0], head: [-0.1, 0.4, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
    } else { // worried, then lead him home
      const S = V3(1.35, 0, -2.05); place(mom, S.x, 0, S.z, -0.35); p = { armR: [0.6, 0.3, 0], elbowR: 1.0, armL: [1.0, -0.1, 0], elbowL: 0.6, head: [0.3, 0, 0.1] }; f = { eyes: 'open', mouth: 'frown', brow: 'worried' };
      if (ts > T_WORRY + 0.3 && ts < T_LOSE) { p = { armR: [1.3, 0.25, 0], elbowR: 0.8, armL: [0.9, 0.5, 0], elbowL: 1.9, head: [0.25, 0.0, -0.1], spine: [0.1, 0, 0] }; f = { eyes: 'open', mouth: talk(ts), brow: 'worried' }; }
      if (ts > T_LOSE) { const u = seg(ts, 42.0, 45); const w = walkPose(ts * 6, 0.35); place(mom, lerp(S.x, 1.05, u), 0, lerp(S.z, -4.9, u), u > 0 ? Math.PI - 0.1 : -0.6); p = u > 0 ? { ...w, armL: [1.0, -0.2, 0], elbowL: 0.2 } : { armR: [0.2, 0.1, 0], armL: [1.0, -0.2, 0], elbowL: 0.2, head: [0.2, 0.4, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; }
    }
    mom.pose(p); mom.setFace(f);
  }

  return {
    render(t) {
      const ts = stateT(t); const full = fullMode(t) && !DBG; const ev = eve(ts), cd = cold(ts);
      const [, cpos] = camAt(t); const underground = cpos[1] < 0.0;
      // ---- sky + lights ----
      skyMat.uniforms.top.value.setHex(0x5a9ee0).lerp(new THREE.Color(0x3a4a8a), ev); skyMat.uniforms.hor.value.setHex(0xdbe8f0).lerp(new THREE.Color(0xffa060), ev); skyMat.uniforms.eve.value = ev;
      scene.fog.color.copy(skyMat.uniforms.hor.value);
      sun.color.setHex(0xfff0d8).lerp(new THREE.Color(0xffa060), ev); sun.intensity = lerp(2.5, 1.7, ev); sun.position.set(-10, lerp(18, 9, ev), 14); hemi.intensity = lerp(1.15, 0.8, ev); hemi.color.setHex(0xe6f0ff).lerp(new THREE.Color(0xffc8a0), ev);
      frontFill.intensity = underground ? 0.7 : 0.15;
      shaftLight.intensity = full ? 5 : 0; shaftLight.position.set(0, -0.6, 0.2);
      // ---- ground halves ----
      FRONT.visible = full; LU.set((b) => (b.front && !full) || (b.c <= 5 && (b.th > 5.4) && ts > 6.25) || (b.c <= 6 && b.th > Math.PI && b.th < 4.0 && ts > 31.85), (b) => {
        if (b.c <= 5 && b.th > 5.4 && ts > T_DIG && ts <= 6.25) { const k = seg(ts, T_DIG + (b.c % 3) * 0.04, 6.25); return { dx: -k * 0.5, dy: -k * k * 1.5, dz: 0.2 * k, rx: k * 2, rz: k }; } return null; });
      LU.mat.color.setRGB(1, 1, 1).lerp(new THREE.Color(0.82, 0.92, 1.15), cd);
      // ---- digging fills ----
      for (const F of fills) { const k = smooth(seg(ts, F.t0, F.t1)); const h = F.h; const z0 = -h.zd, z1 = 0;
        if (F.dir === 'x+') setBox(F.m, lerp(h.x[0], h.x[1], k), h.x[1], h.y[0], h.y[1], z0, z1); else if (F.dir === 'x-') setBox(F.m, h.x[0], lerp(h.x[1], h.x[0], k), h.y[0], h.y[1], z0, z1); else setBox(F.m, h.x[0], h.x[1], lerp(h.y[0], h.y[1], k), h.y[1], z0, z1); }
      for (const P of pops) { const k = easeOutBack(seg(ts, P.t0, P.t0 + 0.35), 2.2); P.obj.visible = k > 0.001; P.obj.scale.copy(P.s).multiplyScalar(Math.max(0.001, k)); }
      LIVG.visible = ts > T_LIV - 0.05; TOIG.visible = ts > T_TOI - 0.05; GARG.visible = ts > T_GAR - 0.05;
      beds.forEach((b) => b.userData.plants.forEach((pl, i) => { const k = easeOutBack(seg(ts, T_GROW - 0.15 + i * 0.06, T_GROW + 0.25 + i * 0.06), 2); pl.scale.setScalar(Math.max(0.05, k)); }));
      // lights in rooms
      const lampOn = ts > T_LIV + 0.2; liv.lamp.userData.shade.emissiveIntensity = lampOn ? 1.2 : 0; liv.lamp.userData.bulb.visible = lampOn; lampL.intensity = lampOn ? 3.5 : 0;
      liv.garland.userData.bulbs.forEach((m, i) => (m.emissiveIntensity = lampOn ? 1.5 + Math.sin(t * 4 + i) * 0.8 : 0));
      toiL.intensity = ts > T_TOI + 0.1 ? 2.0 : 0; growL.intensity = ts > T_GAR + 0.2 ? 1.3 : 0; grow.userData.led.material.color.setHex(ts > T_GAR + 0.2 ? 0xff70e0 : 0x333333);
      // ---- fires ----
      const k1 = fire1K(ts), k2 = fire2K(ts); fire1.visible = fire1Logs(ts); fire1.userData.update(t, k1); fire2.visible = ts > 20.9; fire2.userData.update(t, k2);
      fireL1.intensity = k1 * (5 + Math.sin(t * 23) * 0.8); fireL2.intensity = k2 * (5 + Math.sin(t * 21) * 0.8);
      glow.visible = k1 > 0.3 && ts > T_LIGHT - 0.3 && ts < T_DIG2 + 0.3; glow.material.opacity = k1 * smooth(seg(ts, T_LIGHT - 0.3, T_LIGHT + 0.2)) * (0.75 + 0.25 * Math.sin(t * 9));
      // icicles
      icicles.children.forEach((c, i) => { const k = smooth(seg(ts, 9.0 + i * 0.12, 9.6 + i * 0.12)) * (1 - smooth(seg(ts, 12.6, 13.4))); c.visible = k > 0.02; c.scale.set(1, Math.max(0.01, k), 1); });
      // ---- pipe ----
      PU.meshes.forEach((m, i) => { const t0 = T_PIPE + i * 0.17; const k = easeOutBack(seg(ts, t0, t0 + 0.2), 1.5); m.visible = k > 0.01; m.scale.set(1, Math.max(0.01, k), 1); m.userData.joint.visible = ts > t0 + 0.15; });
      PU.cap.visible = ts > T_PIPE + PU.meshes.length * 0.17;
      // ---- smoke ----
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= smoke.length) return; const s = smoke[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc * 0.62); s.material.color.setHex(col); s.material.opacity = op; };
        if (k1 > 0.2 && ts > 15.45 && ts < T_DIG2 + 0.6) { // fire 1: through the niche and up the shaft
          const amt = smooth(seg(ts, 15.45, T_SMOKE + 0.45)) * (ts > T_DIG2 ? 1 - seg(ts, T_DIG2, T_DIG2 + 0.6) : 1);
          for (let i = 0; i < 26; i++) { const u = ((ts - 15.45) * 0.32 + i / 26) % 1; if (u > amt + 0.05) continue; let pos; const L1 = 0.12;
            if (u < L1) { const k = u / L1; pos = k < 0.4 ? V3(FIRE1.x, lerp(FIRE1.y + 0.6, -5.5, k / 0.4), lerp(FIRE1.z, -1.4, k / 0.4)) : V3(lerp(FIRE1.x, 0.2, (k - 0.4) / 0.6), -5.5, lerp(-1.4, -0.6, (k - 0.4) / 0.6)); }
            else { const k = (u - L1) / (1 - L1); pos = V3(Math.sin(i * 2.1 + ts) * 0.25 * (1 - k * 0.3), lerp(-5.6, 2.6, k), -0.4 + Math.cos(i * 1.7) * 0.15 + k * 0.3); }
            const sc = lerp(0.8, 3.2, u) * (0.9 + 0.2 * hash(i)); put(pos, sc * 1.15, 0x4a4a4a, 0.95 * (1 - smooth(seg(u, 0.75, 1)))); } }
        if (k2 > 0.2 && ts > 23.2) { // fire 2: along the long pipe, cooling & fading
          const fl = ts > T_PIPE + PU.meshes.length * 0.17 ? 1 : 0;
          for (let i = 0; i < 18; i++) { const u = ((ts - 23.2) * 0.12 + i / 18) % 1; if (!fl) continue; const pos = PU.at(u * PU.L).add(V3(0, 0, -0.02)); const col = new THREE.Color(0x333333).lerp(new THREE.Color(0xf4f6f8), Math.min(1, u * 1.2)); put(pos, lerp(0.5, 0.3, u), col.getHex(), lerp(0.95, 0.25, u)); }
          if (fl) for (let i = 0; i < 4; i++) { const u = ((ts * 0.5) + i / 4) % 1; const e = PU.at(PU.L); put(e.clone().add(V3(Math.sin(ts + i) * 0.1, 0.25 + u * 1.0, 0)), 0.5 + u * 0.9, 0xf4f6f8, 0.28 * (1 - u)); } }
        for (let i = n; i < smoke.length; i++) smoke[i].visible = false; }
      // ---- breath in the cold ----
      breath.forEach((b, i) => { const u = (ts * 0.9 + i / 4) % 1; b.visible = cd > 0.3 && ts > 8.6 && ts < 12.3; if (!b.visible) return; hero.group.updateMatrixWorld(true); hero.head.localToWorld(tmp.set(0.0, 0.14, 0.36)); b.position.copy(tmp).add(V3(u * 0.25, u * 0.15, u * 0.2)); b.scale.setScalar((0.6 + u * 1.6) * 0.16); b.material.opacity = 0.8 * (1 - u); });
      // ---- landing dust ----
      dust.forEach((d, i) => { const a = Math.PI + i / dust.length * Math.PI; const u = seg(ts, T_LAND - 0.02, T_LAND + 0.8); d.visible = u > 0 && u < 1 && ts < 2.5; if (!d.visible) return; const r = 0.2 + easeOut(u) * 0.55; d.position.set(Math.cos(a) * r, WB + 0.1 + u * 0.35, Math.sin(a) * r * 0.7 - 0.1); d.scale.setScalar((0.6 + u * 1.4) * 0.45); d.material.opacity = 0.75 * (1 - u); });
      // ---- clods while digging ----
      { const digging = (ts > 6.3 && ts < 7.3) || (ts > 19.35 && ts < 20.85) || (ts > 29.3 && ts < 31.0) || (ts > 31.9 && ts < 32.55); clods.visible = digging;
        if (digging) { hero.group.updateMatrixWorld(true); shovel.children[1].getWorldPosition(tmp); for (let i = 0; i < 30; i++) { const u = (ts * 2.2 + hash(i)) % 1; const v = V3((hash(i * 3) - 0.5) * 1.6, 1.2 + hash(i * 5) * 1.2, (hash(i * 7) - 0.3) * 0.6); m4.compose(V3(tmp.x + v.x * u, tmp.y + v.y * u - 4.9 * u * u, Math.min(-0.15, tmp.z + v.z * u)), qq.setFromEuler(new THREE.Euler(i + ts * 3, i * 2, 0)), V3(1, 1, 1).multiplyScalar(i < 18 ? 1 : 0)); clods.setMatrixAt(i, m4); } clods.instanceMatrix.needsUpdate = true; } }
      // ---- characters ----
      heroUpdate(t, ts); friends(t, ts); momUpdate(t, ts);
      if (trophy.visible) { hero.group.updateMatrixWorld(true); hero.hands[0].getWorldPosition(trophy.position); trophy.position.y += 0.02; trophy.rotation.set(0, 0.3, 0); }
      if (ts > 38.24 && ts < 38.75) { const u = seg(ts, 38.24, 38.75); trophy.visible = true; trophy.position.set(lerp(4.4, 3.9, u), lerp(-2.9, LY, easeIn(u)) + Math.sin(u * Math.PI) * 0.5, -0.9); trophy.rotation.set(u * 8, 0, u * 5); }
      if (pulled.visible) { hero.group.updateMatrixWorld(true); hero.hands[0].getWorldPosition(pulled.position); pulled.rotation.set(0, 0, ts > T_EAT - 0.2 ? 1.2 : 0.2); pulled.scale.setScalar(ts > T_EAT ? 1.2 * (1 - 0.35 * seg(ts, T_EAT, 34.2)) : 1.2); }
      // ---- well: bucket & rope & winch ----
      { const drumL = V3(-0.85, 2.05 - 0.13, -0.6);
        let bp;
        if (ts < 38.45) bp = V3(-0.92, WELL.rim + 0.06, -0.3);
        else if (ts < T_CLIMB) { const u = seg(ts, 38.45, T_CLIMB); bp = V3(lerp(-0.92, 0.02, smooth(seg(u, 0, 0.3))), lerp(WELL.rim + 0.06, WB, easeIn(u)) + Math.sin(seg(u, 0, 0.3) * Math.PI) * 0.3, lerp(-0.3, -0.3, u)); }
        else bp = V3(0.02, Math.max(WB, climbY(ts)) - 0.0, -0.3);
        if (ts > T_OUT + 0.1) bp = V3(-0.92, WELL.rim + 0.06, -0.3);
        bucket.position.copy(bp); bucket.rotation.set(0, 0, ts > 38.45 && ts < T_CLIMB ? Math.sin(ts * 9) * 0.3 : 0);
        const top = ts > 38.45 ? V3(0.02, 2.05 - 0.13, -0.47) : drumL; ropeLine(top, bp.clone().add(V3(0, 0.3, 0)));
        WT.crank.rotation.x = ts > 38.45 && ts < T_OUT ? -(ts - 38.45) * 9 : 0; WT.drum.rotation.x = WT.crank.rotation.x; }
      // ---- grade ----
      grade.uniforms.time.value = t;
      const warm = Math.max(k1 * (ts > 12.3 && ts < 19.4 && underground ? 1 : 0) * 0.6, k2 * (ts > 21.0 && ts < 30 && underground ? 0.5 : 0));
      grade.uniforms.tint.value.set(1 - cd * 0.14 + warm * 0.06 + ev * 0.06, 1 - cd * 0.02 + warm * 0.01 - ev * 0.02, 1 + cd * 0.16 - warm * 0.07 - ev * 0.08);
      grade.uniforms.sat.value = 1.1 - cd * 0.25;
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(ts - T_LAND - 0.03) / 0.1) * 0.5 + Math.max(0, 1 - Math.abs(t - T_TEASE - 0.12) / 0.12) * 0.35 + Math.max(0, 1 - Math.abs(t - T_TEASE1 - 0.1) / 0.1) * 0.3;
      grade.uniforms.flashCol.value.set(1, 1, 1);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (ts > T_LAND && ts < T_LAND + 0.6 && t < 2.5 ? wobble(ts, T_LAND, 9, 7) * 0.08 : 0) + (ts > 38.24 && ts < 38.7 ? wobble(ts, 38.24, 10, 8) * 0.03 : 0) + (ts > 37.85 && ts < 38.6 ? Math.sin(t * 40) * 0.01 : 0);
      cam.position.y += shake;
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (t < T_LAND + 0.05) vel.multiplyScalar(0.25); if (t > T_CLIMB && t < T_OUT) vel.set(0, 0); if (jump > 3) vel.set(0, 0);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      composer.render();
      hud.draw(t, cam, { ts, hero, f1, f2, mom, cold: cd, fire1: FIRE1, fire2: FIRE2, pipeAt: PU.at, pipeL: PU.L, tease: t >= T_TEASE && t < T_TEASE1, trophy });
    },
  };
}
