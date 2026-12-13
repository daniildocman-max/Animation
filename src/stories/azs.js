// «АЗС в огороде» — cutaway story, plasticine characters, 9:16, 30 fps. Times = voice-over times (audio/azs_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import { BlockyChar, addCrisp, sharpenTextures, block, makeBlockyTree, makeBlockyBush, cubifyFoliage, cubifyWorld } from '../blocky.js';
import * as TX from '../tex.js';
import { AzsHUD } from './azs_hud.js';
import { makeHouse, makeFence, makeTree } from './bus_models.js';
import { makeCar } from './tornado_models.js';
import { makeShovel, makeBush } from './well_models.js';
import { V3, sm, metal, box, cyl, shadowAll, makeGreenhouse, makeTomato, makePotato, makeSpud, makePump, makeStill, makeCanister, makeTank, makeMangal, makeSkewer, makeNozzle, makeOak, makeBoard, billTex, makeBinoculars, makeFolder, makeHammer, makeWrench, makeWaterCan, makeFan } from './azs_models.js';

export const DURATION = 35.5;
const QS = new URLSearchParams(location.search);
const BLOCKY = QS.get('style') === '4' || QS.get('look') === 'blocky'; // «Стиль 4» — мир стиля 1 + блочные люди (src/blocky.js)
const P3D = BLOCKY ? BlockyChar : Char3D;
const mkTree = (h, seed, col) => BLOCKY ? makeBlockyTree(h, seed, col) : makeTree(h, seed, col);
const mkBush = (seed, s) => BLOCKY ? makeBlockyBush(seed, s) : makeBush(seed, s);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time

// ---------- key times (voice) ----------
const T_HIT = 0.3, T_GUSH = 0.4, T_RICH = 2.62, T_IF = 3.62, T_KNOW = 4.34, T_LOSE = 4.94, T_GH = 5.98, T_GHP = 7.3, T_PUMP = 7.98, T_MASK = 9.82,
  T_CRUDE = 10.78, T_NOBUY = 11.56, T_BASE = 12.48, T_BUILD = 13.3, T_PEREG = 13.68, T_GAS = 15.2, T_SMOKE = 15.8, T_DYM = 17.34, T_STINK = 17.84,
  T_PIPE = 18.5, T_TRUB = 19.04, T_MANG = 19.52, T_247 = 20.04, T_SHASH = 21.24, T_CHEAP = 21.84, T_PRICE = 22.5, T_QUEUE = 23.34, T_NEIGH = 25.32,
  T_HOSE = 26.96, T_LES = 28.26, T_HIDE = 28.58, T_PIST = 28.92, T_DUPLO = 29.52, T_FIN = 30.32, T_AZS = 32.62;
const stateT = (t) => (DBT ? DBT : t);

// ---------- layout (section plane z = 0, ground y = 0) ----------
const HOLE = V3(0, 0, -0.45); const PZ = -0.42; // pipes depth
const BF = -2.7; // basement floor
const H = {
  OIL: { x: [-4.6, 4.6], y: [-6.7, -5.25], zd: 3.0 },
  PV: { x: [-0.16, 0.16], y: [-5.25, 0], zd: 0.65 },
  PH: { x: [-0.16, 4.2], y: [-0.76, -0.44], zd: 0.65 },
  BASE: { x: [4.2, 7.8], y: [BF, -0.4], zd: 2.6 },
  VENT: { x: [5.15, 5.45], y: [-0.4, 0], zd: 0.65 },
  EXH: { x: [2.45, 5.15], y: [-0.34, -0.06], zd: 0.65 },
  EXV: { x: [2.45, 2.75], y: [-0.34, 0], zd: 0.65 },
  HOSE: { x: [-8.75, 4.2], y: [-2.58, -2.32], zd: 0.45 },
  HOSV: { x: [-8.75, -8.45], y: [-2.58, 0], zd: 0.45 },
};
const OAK = V3(-8.6, 0, -1.6), OAK_ANG = 0.35;
const CAR_F = V3(-6.1, 0, -2.0); // final car (forest)
const LANE = 12.6, CAR0Z = -2.0, NQ = 16;
const MANG = V3(2.6, 0, -0.52);

// gusher height
const GHM = 3.3; const gushH = (ts) => ts < 0.38 ? 0 : ts < 0.62 ? GHM * easeOut(seg(ts, 0.38, 0.62)) : ts < 2.05 ? GHM + 0.15 * Math.sin(ts * 9) : ts < 2.4 ? lerp(GHM, 2.3, smooth(seg(ts, 2.05, 2.4))) : ts < 3.35 ? 2.3 + 0.1 * Math.sin(ts * 11) : ts < 3.75 ? lerp(2.3, 0, smooth(seg(ts, 3.35, 3.75))) : 0;
const oilK = (ts) => ts < T_GH ? smooth(seg(ts, 0.5, 0.95)) : 0;          // hero covered in oil
const ifK = (t) => smooth(seg(t, 3.62, 3.82)) * (1 - smooth(seg(t, 5.8, 5.98))); // "what if" grey tint
const nightK = (ts) => smooth(seg(ts, 20.1, 20.45)) * (1 - smooth(seg(ts, 20.85, 21.2)));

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

// ---------- hose path (basement tank -> under the plot -> up into the oak) ----------
const HOSE_PTS = [V3(7.05, BF + 0.06, -1.3), V3(6.0, BF + 0.06, -0.3), V3(4.3, BF + 0.2, -0.2), V3(4.2, -2.45, -0.2), V3(-8.6, -2.45, -0.2), V3(-8.6, -0.3, -0.2), V3(-8.6, -0.3, -1.4)];
const hoseLens = (() => { const L = [0]; for (let i = 1; i < HOSE_PTS.length; i++) L.push(L[i - 1] + HOSE_PTS[i].distanceTo(HOSE_PTS[i - 1])); return L; })();
const HOSE_L = hoseLens[hoseLens.length - 1];
const hoseAt = (d) => { d = clamp(d, 0, HOSE_L); for (let i = 1; i < HOSE_PTS.length; i++) if (d <= hoseLens[i] + 1e-6) { const u = (d - hoseLens[i - 1]) / (hoseLens[i] - hoseLens[i - 1]); return HOSE_PTS[i - 1].clone().lerp(HOSE_PTS[i], u); } return HOSE_PTS[HOSE_PTS.length - 1].clone(); };
// hose head distance: slow in the basement, then steady run to the forest
const hoseD = (ts) => ts < T_HOSE ? 0 : ts < 27.3 ? lerp(0, hoseLens[3], smooth(seg(ts, T_HOSE, 27.3))) : ts < 28.35 ? lerp(hoseLens[3], hoseLens[4], seg(ts, 27.3, 28.35)) : lerp(hoseLens[4], HOSE_L, smooth(seg(ts, 28.35, 28.6)));

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [0.0, [0.95, 1.2, 2.75], [0.15, 0.8, -0.8], 44],
  [0.4, [1.0, 1.25, 2.7], [0.15, 0.85, -0.8], 44],
  [0.78, [1.7, 3.0, 6.6], [0.0, 3.05, -0.6], 50],
  [2.0, [1.5, 3.1, 6.3], [0.0, 3.1, -0.6], 50],
  [2.55, [1.3, 1.55, 4.4], [0.35, 1.05, -0.8], 46],
  [3.55, [1.15, 1.45, 3.9], [0.35, 1.0, -0.8], 46],
  [3.85, [1.6, 1.6, 4.7], [0.35, 0.95, -0.8], 46, 'whip'],
  [5.85, [1.4, 1.5, 4.2], [0.3, 0.95, -0.8], 46],
  [6.2, [1.6, 2.2, 6.0], [0.6, 1.0, -1.2], 46, 'whip'],
  [7.85, [1.4, 2.0, 5.4], [0.5, 1.0, -1.2], 46],
  [8.2, [1.5, 1.1, 3.6], [0.45, 0.75, -0.6], 44, 'whip'],
  [8.75, [1.4, 1.05, 3.4], [0.45, 0.75, -0.6], 44],
  [9.55, [1.2, -2.3, 9.6], [0.4, -2.4, -0.5], 50],
  [9.8, [1.2, -2.3, 9.4], [0.4, -2.4, -0.5], 50],
  [10.1, [-1.1, 1.8, 5.7], [-0.75, 1.0, -1.2], 44, 'whip'],
  [10.7, [-1.2, 1.75, 5.4], [-0.75, 1.0, -1.2], 44],
  [11.0, [11.8, 1.55, 4.4], [11.25, 1.0, -1.1], 46, 'whip'],
  [12.4, [11.7, 1.5, 4.0], [11.25, 1.0, -1.1], 46],
  [12.75, [6.0, -1.55, 6.7], [5.9, -1.65, -1.0], 44, 'whip'],
  [14.7, [5.9, -1.6, 6.2], [5.85, -1.7, -1.0], 44],
  [15.65, [6.25, -1.85, 4.2], [6.45, -2.15, -1.1], 42],
  [16.0, [5.3, -0.4, 10.8], [5.0, 0.6, -1.0], 48, 'whip'],
  [18.15, [5.2, -0.2, 10.2], [4.9, 0.7, -1.0], 48],
  [18.5, [3.6, -0.15, 5.8], [3.55, 0.05, -0.6], 44, 'whip'],
  [19.4, [3.3, 0.1, 5.3], [3.2, 0.2, -0.6], 44],
  [19.9, [3.0, 1.35, 3.6], [2.6, 0.95, -0.8], 44],
  [21.75, [2.9, 1.3, 3.2], [2.6, 0.95, -0.8], 44],
  [22.05, [8.6, 2.1, 3.6], [11.5, 0.95, -2.5], 46, 'whip'],
  [23.25, [8.8, 2.1, 3.3], [11.5, 0.95, -2.5], 46],
  [24.9, [17.0, 6.8, 7.5], [12.4, 0.6, -15], 46],
  [25.3, [17.0, 6.9, 7.3], [12.4, 0.6, -15], 46],
  [25.6, [1.3, 1.5, -3.7], [0.3, 1.3, -7.75], 40, 'whip'],
  [26.85, [1.2, 1.45, -4.1], [0.3, 1.3, -7.75], 40],
  [27.15, [5.6, -0.9, 9.6], [5.0, -1.4, -0.6], 46, 'whip'],
  // 27.3 .. 28.35 follows the hose head (camHose)
  [28.75, [-7.1, 1.55, 2.6], [-8.2, 1.15, -1.2], 40],
  [30.1, [-7.2, 1.5, 2.3], [-8.25, 1.15, -1.2], 40],
  [30.5, [-9.6, 1.7, 3.2], [-7.1, 0.9, -2.0], 46, 'whip'],
  [32.0, [-9.3, 1.7, 2.7], [-7.0, 0.9, -2.1], 46],
  [33.4, [-0.6, -1.0, 28.5], [-0.6, -2.3, -0.5], 48],
  [35.5, [-0.6, -0.9, 29.5], [-0.6, -2.3, -0.5], 48],
];
const camHose = (t) => { const hx = hoseAt(hoseD(t)).x; return [t, [hx + 1.0, -0.7, 10.5], [hx, -1.3, -0.5], 46]; };
function camAt(t) {
  if (t >= 27.3 && t <= 28.35) return camHose(t);
  if (t > 27.15 && t < 27.3) { const a = CK.find((c) => c[0] === 27.15), b = camHose(27.3); const k = smooth(seg(t, 27.15, 27.3)); return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; }
  if (t > 28.35 && t < 28.75) { const a = camHose(28.35), b = CK.find((c) => c[0] === 28.75); const k = smoother(seg(t, 28.35, 28.75)); return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; }
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfdde8, 45, 200);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- textures / materials ----------
  const tSoil = TX.soil(7), tGrass = TX.grass(8);
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const grassM = new THREE.MeshStandardMaterial({ map: tGrass.map, roughness: 0.9 });
  const oilM = new THREE.MeshPhysicalMaterial({ color: 0x060606, roughness: 0.12, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 });
  const depthCol = (x, y) => { const c = new THREE.Color().lerpColors(new THREE.Color(0xf0d0b0), new THREE.Color(0x8a5a3a), clamp(-y / 6)); if (y < -4.4 && y > -5.25) c.lerp(new THREE.Color(0x8a8278), 0.6); if (y <= -6.7) c.lerp(new THREE.Color(0x6a5a4a), 0.4); return c; };
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.4, colorFn = depthCol) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = colorFn(x, y, z); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g;
  }
  const setBox = (m, x0, x1, y0, y1, z0, z1) => { const ok = x1 - x0 > 0.003 && y1 - y0 > 0.003 && z1 - z0 > 0.003; m.visible = ok; if (!ok) return; m.scale.set(x1 - x0, y1 - y0, z1 - z0); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5a9ee0) }, hor: { value: new THREE.Color(0xdbe8f0) }, night: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float night; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.55*(1.0-night));
        float st = step(0.9965, n(floor(vP.xy*420.0))) * night * smoothstep(0.05,0.3,vP.y); c += vec3(st); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x7a6040, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); sun.position.set(-10, 18, 14); sun.target.position.set(0, -2, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 16, bottom: -14, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); fill.position.set(6, 3, 20); scene.add(fill);
  const frontFill = new THREE.DirectionalLight(0xfff0e0, 0.0); frontFill.position.set(2, 5, 20); scene.add(frontFill);
  const bulbL = new THREE.PointLight(0xffd8a0, 0, 6, 1.3); bulbL.position.set(6.0, -0.75, -0.9); scene.add(bulbL);
  const flameL = new THREE.PointLight(0x7ab8ff, 0, 3, 1.5); flameL.position.set(5.0, BF + 0.4, -0.8); scene.add(flameL);
  const mangL = new THREE.PointLight(0xff8a3a, 0, 5, 1.4); mangL.position.set(MANG.x, 1.0, MANG.z + 0.5); scene.add(mangL);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(6, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false })); moon.position.set(-60, 70, -200); scene.add(moon);

  // ---------- ground (section) ----------
  const G = new THREE.Group(); scene.add(G);
  const holes = Object.values(H);
  { const X0 = -30, X1 = 30, Y0 = -24, Y1 = 0, ZB = -16;
    const xs = [...new Set([X0, X1, ...holes.flatMap((h) => h.x)])].sort((a, b) => a - b), ys = [...new Set([Y0, Y1, -5.25, -4.4, -6.7, ...holes.flatMap((h) => h.y)])].sort((a, b) => a - b);
    const geos = [];
    for (let j = 0; j < ys.length - 1; j++) { let run = null; const my = (ys[j] + ys[j + 1]) / 2;
      const flush = () => { if (run) geos.push(boxGeo(run.x0, run.x1, ys[j], ys[j + 1], ZB, -run.zd)); run = null; };
      for (let i = 0; i < xs.length - 1; i++) { const mx = (xs[i] + xs[i + 1]) / 2; let zd = 0; for (const h of holes) if (mx > h.x[0] && mx < h.x[1] && my > h.y[0] && my < h.y[1]) zd = Math.max(zd, h.zd);
        if (run && run.zd === zd) run.x1 = xs[i + 1]; else { flush(); run = { x0: xs[i], x1: xs[i + 1], zd }; } }
      flush(); }
    const soil = new THREE.Mesh(mergeGeometries(geos), soilM); soil.castShadow = true; soil.receiveShadow = true; G.add(soil); }
  { const g = new THREE.PlaneGeometry(80, 60); g.rotateX(-Math.PI / 2); g.translate(0, 0.003, -30); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3); const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; G.add(m); }
  // far ground to the horizon (the road runs 140 m away — it must not hang over the sky) + trees along the road
  { const g = new THREE.PlaneGeometry(600, 600); g.rotateX(-Math.PI / 2); g.translate(0, -0.004, -300.5); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3); const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; G.add(m);
    const r = rng(77); for (let i = 0; i < 36; i++) { const side = i % 2 ? 1 : -1; const z = -16 - i * 3.6 - r() * 2; const x = LANE + side * (3.2 + r() * 4); const tr = mkTree(5 + r() * 2, 20 + i, 0x3f7a2e); tr.position.set(x, 0, z); G.add(tr); } }
  // garden bed soil (dark), road, forest path
  const bedM = new THREE.MeshStandardMaterial({ map: TX.soil(12, '#6a4a30').map, roughness: 1 });
  { const g = new THREE.PlaneGeometry(6.6, 3.3); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, bedM); m.position.set(-1.2, 0.006, -1.66); m.receiveShadow = true; G.add(m); }
  { const road = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 140), new THREE.MeshStandardMaterial({ color: 0x55585e, roughness: 0.9 })); road.rotation.x = -Math.PI / 2; road.position.set(LANE, 0.008, -70); road.receiveShadow = true; G.add(road);
    for (let i = 0; i < 40; i++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 1.4), sm(0xf4f0e0)); d.rotation.x = -Math.PI / 2; d.position.set(LANE + 1.55, 0.01, -1.5 - i * 3.4); G.add(d); } }
  { const path = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 20), new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 1 })); path.rotation.x = -Math.PI / 2; path.position.set(CAR_F.x, 0.007, -10.0); path.receiveShadow = true; G.add(path); }
  // stones / roots in the section face
  { const r = rng(21); const stoneM = sm(0x9a8f80, { flatShading: true, roughness: 0.9 }); const rootM = sm(0x6a4428, { roughness: 1 });
    const inHole = (x, y, pad = 0.15) => holes.some((h) => x > h.x[0] - pad && x < h.x[1] + pad && y > h.y[0] - pad && y < h.y[1] + pad);
    for (let i = 0; i < 300; i++) { const x = -16 + r() * 32, y = -0.15 - Math.pow(r(), 1.2) * 11; if (inHole(x, y)) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.09 + (y < -4.4 && y > -5.3 ? 0.06 : 0), 0), stoneM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); }
    for (let i = 0; i < 50; i++) { let x = -14 + r() * 28, y = -0.05; if (Math.abs(x) < 0.4 || (x > 2.2 && x < 8)) continue; const pts = [V3(x, y, 0.004)]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.3; y -= 0.07 + r() * 0.14; pts.push(V3(x, y, 0.004)); } if (pts.some((p) => inHole(p.x, p.y, 0.05))) continue; const rt = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.01 + r() * 0.01, 5), rootM); rt.scale.z = 0.4; G.add(rt); }
    // old bones of a dinosaur near the oil (easter-egg-ish)
    const bm = sm(0xf0ead8); const bone = new THREE.Group(); cyl(bone, 0.04, 0.04, 0.5, bm, 0, 0, 0, 10).rotation.z = Math.PI / 2; for (const s of [-1, 1]) for (const d of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), bm); b.position.set(s * 0.27, d * 0.04, 0); bone.add(b); } bone.position.set(-6.2, -7.6, 0.0); bone.rotation.z = 0.3; G.add(bone); }
  // oil reservoir body (glossy black) with a wavy top
  const oilBody = new THREE.Group(); scene.add(oilBody);
  { const O = H.OIL; const sheen = canvasTex(1024, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a2c34'); gr.addColorStop(0.25, '#101116'); gr.addColorStop(1, '#040405'); c.fillStyle = gr; c.fillRect(0, 0, w, h); const r = rng(8); for (let i = 0; i < 26; i++) { const x = r() * w, y = 30 + r() * (h - 60); const g2 = c.createRadialGradient(x, y, 0, x, y, 40 + r() * 70); g2.addColorStop(0, 'rgba(150,160,190,0.22)'); g2.addColorStop(1, 'rgba(150,160,190,0)'); c.save(); c.translate(x, y); c.scale(2.4, 0.5); c.translate(-x, -y); c.fillStyle = g2; c.fillRect(x - 120, y - 120, 240, 240); c.restore(); } c.strokeStyle = 'rgba(200,210,230,0.35)'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 8); c.lineTo(w, 8); c.stroke(); });
    const oilFront = new THREE.MeshStandardMaterial({ map: sheen, emissive: 0xffffff, emissiveMap: sheen, emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.2 });
    const noFace = new THREE.MeshBasicMaterial({ visible: false }); // top face hidden: the wavy surface plane alone is the top (no z-fighting); box inset from the hole walls
    const b = new THREE.Mesh(new THREE.BoxGeometry(O.x[1] - O.x[0] - 0.02, 0.99, O.zd - 0.02), [oilM, oilM, noFace, oilM, oilFront, oilM]); b.position.set(0, O.y[0] + 0.01 + 0.495, -(O.zd - 0.02) / 2); oilBody.add(b);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(O.x[1] - O.x[0], O.zd, 60, 8), oilM); top.rotation.x = -Math.PI / 2; top.position.set(0, O.y[0] + 1.0, -O.zd / 2); top.scale.set((O.x[1] - O.x[0] - 0.02) / (O.x[1] - O.x[0]), (O.zd - 0.02) / O.zd, 1); top.position.z = -(O.zd - 0.02) / 2; oilBody.add(top); oilBody.userData.top = top; }
  // oil column in the vertical slot (gusher channel, before the pipe)
  const oilCol = new THREE.Mesh(new THREE.BoxGeometry(0.29, 1, 0.58), oilM); oilCol.geometry.translate(0, 0.5, -0.29); scene.add(oilCol);
  // slot fills (soil) — visible until the pipe/hose is there
  const unitSoil = (y0) => { const m = new THREE.Mesh(boxGeo(0, 1, 0, 1, 0, 1, 0.6, (x, y) => depthCol(0, y0 + y * 0.3)), soilM); m.geometry.translate(-0.5, -0.5, -0.5); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
  const fills = {}; for (const k of ['PV', 'PH', 'VENT', 'EXH', 'EXV', 'HOSE', 'HOSV']) fills[k] = unitSoil(H[k].y[0]); fills.HOSE2 = unitSoil(H.HOSE.y[0]);

  // yard: house, fences, trees, bushes
  const house = makeHouse(4.6, 4.0, '#f2e2c2', '#8a3a2a', 3); house.position.set(6.0, 0, -4.4); G.add(house);
  G.add(makeFence(-6.5, -7.2, 10.2, -7.2)); G.add(makeFence(10.2, -7.2, 10.2, -3.6));
  for (const [x, z, h, s] of [[-11.5, -4.0, 6.0, 2], [-13.5, -8.5, 6.5, 4], [-9.6, -9.5, 5.5, 6], [-15.5, -2.8, 6.2, 7], [-12.0, -12.5, 6.8, 9], [-7.0, -12.0, 5.8, 3], [-16.5, -6.5, 6.4, 5], [-10.5, -1.6, 5.0, 8], [3.0, -14.5, 6.5, 5], [-2.5, -12.5, 6.0, 10]]) { const tr = mkTree(h, s, 0x3f7a2e); tr.position.set(x, 0, z); G.add(tr); }
  for (const [x, z, s, sd] of [[-5.6, -1.4, 0.8, 11], [-4.8, -6.4, 0.9, 12], [9.3, -6.5, 1.0, 13], [16.0, -4.0, 1.1, 14], [-7.2, -3.4, 0.7, 15]]) { const b = mkBush(sd, s); b.position.set(x, 0, z); G.add(b); }
  const oak = makeOak(4.4, OAK_ANG, BLOCKY); oak.position.copy(OAK); G.add(oak); oak.updateMatrixWorld(true); const HOLLOW = oak.localToWorld(oak.userData.hollowLocal.clone()); const HOLLOW_N = oak.userData.hollowN.clone(), HOLLOW_L = V3(Math.cos(OAK_ANG), 0, -Math.sin(OAK_ANG)), HOLLOW_BACK = oak.localToWorld(oak.userData.hollowBack.clone()), HOLLOW_IN = oak.localToWorld(oak.userData.hollowInside.clone());
  // nozzle resting in the hollow: spout down (tilted), housing top facing out, side to the viewer
  const HOLLOW_Q = (() => { const L = V3(Math.cos(OAK_ANG), 0, -Math.sin(OAK_ANG)), Z = V3(0, -1, 0); const m = new THREE.Matrix4().makeBasis(L, HOLLOW_N, Z); return new THREE.Quaternion().setFromAxisAngle(HOLLOW_N, 0.55).multiply(new THREE.Quaternion().setFromRotationMatrix(m)); })();
  const HOLLOW_NZ = HOLLOW_IN.clone().sub(V3(0, 0, 0.125 * 0.82).applyQuaternion(HOLLOW_Q));
  { const r = rng(9); for (let i = 0; i < 10; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 5 - 12 + r() * 3, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } c.position.set(-120 + i * 30 + r() * 10, 45 + r() * 25, -200 - r() * 80); scene.add(c); } }
  // grass blades + flowers
  const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
  const bladeM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
  const noGrass = (x, z) => (x > -4.55 && x < 2.15 && z > -3.35) || (x > LANE - 1.75 && x < LANE + 1.75) || (x > CAR_F.x - 1.25 && x < CAR_F.x + 1.25 && z < -0.4) || (x > 3.6 && x < 8.4 && z < -2.3 && z > -6.5) || Math.hypot(x - OAK.x, z - OAK.z) < 0.6;
  { const N = 30000; const gr = new THREE.InstancedMesh(bladeG, bladeM, N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(N); let n = 0; const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44];
    for (let i = 0; i < N * 3 && n < N; i++) { const x = -18 + r() * 36, z = -Math.pow(r(), 1.4) * 13; if (z > -0.01 || noGrass(x, z)) continue;
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5 + (z > -0.15 ? 0.35 : 0), r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, -0.01, z), q, V3(1, (0.1 + r() * 0.16) * 1.1, 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; }
    gr.count = n; gr.receiveShadow = true; G.add(gr); }
  { const r = rng(5); const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 400); const m4 = new THREE.Matrix4(), col = new THREE.Color(); let nf = 0; const fc = [0xffffff, 0xffe066, 0xc77dff, 0xff6b6b, 0x74c0fc];
    for (let i = 0; i < 400; i++) { const x = -16 + r() * 32, z = -0.2 - r() * 11; if (noGrass(x, z)) continue; m4.makeTranslation(x, 0.16 + r() * 0.12, z); fl.setMatrixAt(nf, m4); fl.setColorAt(nf, col.setHex(fc[i % 5])); nf++; } fl.count = nf; G.add(fl); }

  // ---------- garden: potato ridges + bushes (hidden under the greenhouse once it is built) ----------
  const potatoes = []; { const r = rng(3); for (const z of [-0.55, -1.35, -2.15, -2.95]) for (let x = -4.2; x < 1.9; x += 0.62) { if (Math.hypot(x - HOLE.x, z - HOLE.z) < 0.55 || (z > -0.6 && ((x > 0.6 && x < 1.7) || (x > -2.4 && x < -1.4)))) continue; const ridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.36, 4, 10), bedM); ridge.rotation.z = Math.PI / 2; ridge.scale.set(1, 1, 0.55); ridge.position.set(x, 0.02, z); ridge.receiveShadow = true; G.add(ridge); const p = makePotato(Math.floor(r() * 100)); p.position.set(x + (r() - 0.5) * 0.1, 0.05, z); G.add(p); potatoes.push({ ridge, p, x, z, inGH: x > -1.6 && x < 1.6 && z > -2.6 }); } }
  const dug = []; for (let i = 0; i < 6; i++) { const s = makeSpud(1 + hash(i) * 0.3); s.position.set(0.95 + (hash(i * 3) - 0.5) * 0.35, 0.05, -0.35 - hash(i * 5) * 0.25); s.rotation.set(i, i * 2, 0); G.add(s); dug.push(s); }
  const pail = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.28, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x9aa4ac, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide })); b.position.y = 0.14; pail.add(b); const bt = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), metal(0x8a949c)); bt.rotation.x = -Math.PI / 2; bt.position.y = 0.01; pail.add(bt); for (let i = 0; i < 5; i++) { const s = makeSpud(0.9); s.position.set((hash(i) - 0.5) * 0.15, 0.24, (hash(i * 2) - 0.5) * 0.12); pail.add(s); } shadowAll(pail); } pail.position.set(-0.75, 0, -0.85); scene.add(pail);

  // ---------- gusher ----------
  const GN = 170; const gush = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), oilM, GN); gush.frustumCulled = false; gush.castShadow = true; scene.add(gush);
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 36), oilM); puddle.rotation.x = -Math.PI / 2; puddle.position.set(HOLE.x + 0.1, 0.012, -0.72); scene.add(puddle);
  const holeDisc = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20), sm(0x2a1a10, { roughness: 1 })); holeDisc.rotation.x = -Math.PI / 2; holeDisc.position.set(HOLE.x, 0.015, HOLE.z); scene.add(holeDisc);
  // money rain
  const BN = 70; const bills = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.11), new THREE.MeshStandardMaterial({ map: billTex(), side: THREE.DoubleSide, roughness: 0.7 }), BN); bills.frustumCulled = false; scene.add(bills);

  // ---------- "what if": official car + seized sign ----------
  const offCar = makeCar(0x1e1e24, 5); offCar.position.set(3.6, 0, -1.5); offCar.rotation.y = 0.08; scene.add(offCar);
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.18), new THREE.MeshStandardMaterial({ color: 0x2a5aff, emissive: 0x2a5aff, emissiveIntensity: 2 })); beacon.position.set(-0.15, 1.54, 0); offCar.add(beacon);
  const seized = makeBoard([['ИЗЪЯТО', '#d8302a', 120], ['ГОСУДАРСТВОМ', '#111', 56]], 1.2, 0.62, '#f4f0e0', 0.6); seized.position.set(-1.35, 0, -0.2); seized.rotation.y = 0.3; scene.add(seized);
  const tapeM = new THREE.MeshStandardMaterial({ map: canvasTex(256, 32, (c) => { for (let x = 0; x < 256; x += 32) { c.fillStyle = (x / 32) % 2 ? '#ffffff' : '#e8302a'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 32, 0); c.lineTo(x + 16, 32); c.lineTo(x - 16, 32); c.fill(); } }, [4, 1]), side: THREE.DoubleSide, roughness: 0.6 });
  const tape = new THREE.Group(); { const pts = [V3(-1.9, 0, -0.25), V3(-1.9, 0, -2.6), V3(1.9, 0, -2.6), V3(1.9, 0, -0.25)]; for (const p of pts) cyl(tape, 0.025, 0.025, 0.9, sm(0xe8302a), p.x, 0.45, p.z, 6); for (let i = 0; i < 3; i++) { const a = pts[i], b = pts[i + 1]; const l = a.distanceTo(b); const m = new THREE.Mesh(new THREE.PlaneGeometry(l, 0.08), tapeM); m.position.set((a.x + b.x) / 2, 0.82, (a.z + b.z) / 2); m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); tape.add(m); } shadowAll(tape); } scene.add(tape);

  // ---------- greenhouse + pump ----------
  const gh = makeGreenhouse(3.0, 2.5, 1.0); gh.position.set(0, 0, -1.3); scene.add(gh); const GHP = gh.userData.parts;
  const tomatoes = []; for (let i = 0; i < 7; i++) { const tm = makeTomato(i + 3, 1.0 + hash(i) * 0.25); const back = i < 5; tm.position.set(back ? -1.15 + i * 0.55 : (i === 5 ? -1.2 : 1.2), 0, back ? -2.2 : -1.3); scene.add(tm); tomatoes.push(tm); }
  const pump = makePump(); pump.position.copy(HOLE); pump.position.z = PZ; scene.add(pump); const PU = pump.userData;
  const pumpBucket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.3, 16), metal(0x9aa4ac, 0.4)); pumpBucket.position.set(-0.42, 0.15, PZ); scene.add(pumpBucket);
  const bucketOil = new THREE.Mesh(new THREE.CircleGeometry(0.15, 16), oilM); bucketOil.rotation.x = -Math.PI / 2; scene.add(bucketOil);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1, 8), oilM); stream.geometry.translate(0, -0.5, 0); scene.add(stream);
  // pipes (generic polyline tubes)
  const pipeM = metal(0x6a7078, 0.35);
  const tubeOf = (pts, r = 0.06, mat = pipeM, segs = 64) => { const cp = new THREE.CurvePath(); for (let i = 0; i < pts.length - 1; i++) cp.add(new THREE.LineCurve3(pts[i], pts[i + 1])); const m = new THREE.Mesh(new THREE.TubeGeometry(cp, segs, r, 10), mat); m.castShadow = true; m.receiveShadow = true; const g = new THREE.Group(); g.add(m); for (let i = 1; i < pts.length - 1; i++) { const j = new THREE.Mesh(new THREE.SphereGeometry(r * 1.25, 12, 8), mat); j.position.copy(pts[i]); g.add(j); } g.userData.tube = m; return g; };
  const pipeV = tubeOf([V3(0, -5.3, PZ), V3(0, 0.05, PZ)], 0.06, pipeM, 8); scene.add(pipeV);
  const pipeH = tubeOf([V3(0, -0.6, PZ), V3(4.75, -0.6, PZ), V3(4.75, -0.6, -1.3), V3(4.75, -1.62, -1.3)], 0.05, pipeM, 48); scene.add(pipeH);
  const vent = tubeOf([V3(5.15, -1.63, -1.12), V3(5.3, -1.3, PZ), V3(5.3, -0.15, PZ)], 0.06, metal(0x4a4e54, 0.4), 32); scene.add(vent);
  const ventTop = tubeOf([V3(5.3, -0.2, PZ), V3(5.3, 0.75, PZ)], 0.06, metal(0x4a4e54, 0.4), 4); scene.add(ventTop);
  { const cap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.1, 12), metal(0x4a4e54)); cap.position.set(5.3, 0.85, PZ); ventTop.add(cap); }
  const exh = tubeOf([V3(5.3, -0.2, PZ), V3(2.6, -0.2, PZ), V3(2.6, 0.56, PZ)], 0.055, metal(0x4a4e54, 0.4), 40); scene.add(exh);

  // ---------- basement ----------
  const BASEG = new THREE.Group(); scene.add(BASEG);
  { const B = H.BASE; const conc = TX.concrete(3); const back = new THREE.Mesh(new THREE.PlaneGeometry(B.x[1] - B.x[0], B.y[1] - B.y[0]), new THREE.MeshStandardMaterial({ map: conc.map, roughness: 0.9 })); back.position.set((B.x[0] + B.x[1]) / 2, (B.y[0] + B.y[1]) / 2, -B.zd + 0.01); back.receiveShadow = true; BASEG.add(back);
    const pl = TX.planks(4); pl.map.repeat.set(1.3, 1.3); const fl = new THREE.Mesh(new THREE.BoxGeometry(B.x[1] - B.x[0], 0.04, B.zd), new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.8 })); fl.position.set((B.x[0] + B.x[1]) / 2, BF + 0.02, -B.zd / 2); fl.receiveShadow = true; BASEG.add(fl);
    const shelf = new THREE.Group(); box(shelf, 0.9, 0.04, 0.3, sm(0x8a5a32), 0, 0.9, 0); box(shelf, 0.9, 0.04, 0.3, sm(0x8a5a32), 0, 0.5, 0); for (const x of [-0.42, 0.42]) box(shelf, 0.04, 1.0, 0.3, sm(0x7a4a22), x, 0.5, 0); for (let i = 0; i < 4; i++) { const j = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 12), new THREE.MeshStandardMaterial({ color: [0xd8402a, 0x3aa83a, 0xe8b02a, 0xd8402a][i], roughness: 0.3, transparent: true, opacity: 0.85 })); j.position.set(-0.3 + i * 0.2, 0.6, 0); shelf.add(j); } shelf.position.set(7.25, BF + 0.2, -2.38); shadowAll(shelf); BASEG.add(shelf);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff2c0, toneMapped: false })); bulb.position.set(6.0, -0.72, -0.9); BASEG.add(bulb); cyl(BASEG, 0.006, 0.006, 0.3, sm(0x222222), 6.0, -0.55, -0.9, 4); }
  const still = makeStill(); still.position.set(5.0, BF, -1.3); scene.add(still); const ST = still.userData; ST.needle.geometry.translate(0, 0.025, 0); ST.needle.position.set(0, 0, 0.026);
  const canister = makeCanister(0xd8302a, 'БЕНЗИН'); canister.scale.setScalar(1.35); canister.position.set(6.75, BF, -1.2); canister.rotation.y = -0.2; scene.add(canister);
  const tank = makeTank('БЕНЗИН', 'ПОДПИШИСЬ'); tank.position.set(7.3, BF, -1.75); tank.rotation.y = -0.5; scene.add(tank);
  const DROPS = 8; const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffd23a, emissive: 0xffb000, emissiveIntensity: 0.6, roughness: 0.1 }), DROPS); drops.frustumCulled = false; scene.add(drops);
  // hose
  const hose = (() => { const cp = new THREE.CurvePath(); for (let i = 0; i < HOSE_PTS.length - 1; i++) cp.add(new THREE.LineCurve3(HOSE_PTS[i], HOSE_PTS[i + 1])); const m = new THREE.Mesh(new THREE.TubeGeometry(cp, 400, 0.06, 8), sm(0x2a2a2a, { roughness: 0.5 })); m.castShadow = true; return m; })(); scene.add(hose);
  const hoseHead = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 10), metal(0xc8a040)); scene.add(hoseHead);
  const hoseOut = new THREE.Mesh(new THREE.BufferGeometry(), sm(0x2a2a2a, { roughness: 0.5 })); hoseOut.castShadow = true; scene.add(hoseOut);
  const nozzle = makeNozzle(); scene.add(nozzle);

  // ---------- mangal ----------
  const mangal = makeMangal(); mangal.position.copy(MANG); scene.add(mangal); const MG = mangal.userData;
  // ---------- gate / road: price board, oil barrel, queue of cars ----------
  const price = makeBoard([['БЕНЗИН', '#111', 92], ['10 ₽', '#d8302a', 150]], 1.15, 0.85, '#ffd21f', 0.7); price.position.set(9.9, 0, -2.6); price.rotation.y = 0.55; scene.add(price);
  const crude = makeBoard([['НЕФТЬ', '#111', 110], ['СВЕЖАЯ', '#5a5a5a', 60]], 1.0, 0.6, '#f4e8c8', 0.55); crude.position.set(10.35, 0, -1.1); crude.rotation.y = 0.35; scene.add(crude);
  const oilBarrel = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.88, 20), metal(0x2a2a30, 0.5)); b.position.y = 0.44; oilBarrel.add(b); const top = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), oilM); top.rotation.x = -Math.PI / 2; top.position.y = 0.885; oilBarrel.add(top); for (const y of [0.2, 0.68]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.02, 6, 24), metal(0x1a1a1e)); h.rotation.x = Math.PI / 2; h.position.y = y; oilBarrel.add(h); } shadowAll(oilBarrel); } oilBarrel.position.set(11.0, 0, -1.55); scene.add(oilBarrel);
  const carCols = [0xd83a2a, 0x2a6ad8, 0xf2f2f2, 0xe8b82a, 0x3aa86a, 0x8a3ad8, 0x2a2a30, 0xff7a2a, 0x5ac8e8, 0xb8bcc0];
  const queue = []; for (let i = 0; i < NQ; i++) { const c = makeCar(carCols[i % carCols.length], i + 2); c.rotation.y = -Math.PI / 2; scene.add(c); queue.push(c); }
  const fCar = makeCar(0xd83a2a, 31); fCar.rotation.y = -Math.PI / 2; scene.add(fCar);
  fCar.updateMatrixWorld(true);

  // ---------- smoke ----------
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const smoke = []; for (let i = 0; i < 70; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0x333333, transparent: true, opacity: 0.7, depthWrite: false })); p.visible = false; scene.add(p); smoke.push(p); }
  const clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.05, 0), sm(0x6a4a30, { roughness: 1, flatShading: true }), 24); clods.frustumCulled = false; scene.add(clods);
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 120); confetti.frustumCulled = false; { const c = new THREE.Color(); const cc = [0xffd21f, 0xe8302a, 0x3a8ae8, 0x3ac86a, 0xff7ad8]; for (let i = 0; i < 120; i++) confetti.setColorAt(i, c.setHex(cc[i % 5])); } scene.add(confetti);

  // ---------- characters ----------
  const hero = new P3D({ smooth: true, coat: '#2f6ad0', pants: '#5a6a3a', shoes: '#2f7a3a', sole: '#1a3a1a', coatLen: 0, hair: '#6a3a1a', skin: '#f2c49b', cuff: '#2f6ad0' }); scene.add(hero.group); hero.group.scale.setScalar(0.8);
  { for (let i = 0; i < 4; i++) box(hero.spine, BLOCKY ? 0.565 : 0.42, 0.04, BLOCKY ? 0.305 : 0.02, sm(0xffffff), 0, 0.2 + i * 0.11, BLOCKY ? 0 : 0.163); // stripes (тельняшка)
    const pan = new THREE.Group(); const pm = sm(0xf2ead0); const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.33, 0.2, 24), pm); dome.position.y = 0.08; pan.add(dome); const top = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), pm); top.position.y = 0.18; top.scale.y = 0.35; pan.add(top);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.5, 0.03, 28), pm); brim.position.y = -0.02; brim.rotation.x = 0.06; pan.add(brim); const band = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.05, 24), sm(0x3a6a3a)); band.position.y = 0.03; pan.add(band);
    pan.position.set(0, 0.52, -0.01); pan.rotation.x = -0.1; hero.head.add(pan);
    if (BLOCKY) { dome.geometry = block(0.54, 0.2, 0.5, 0.04); top.geometry = block(0.5, 0.06, 0.46, 0.025); top.scale.y = 1; top.position.y = 0.2; brim.geometry = block(0.86, 0.03, 0.8, 0.014); band.geometry = block(0.555, 0.05, 0.515, 0.02); pan.position.y = 0.5; pan.rotation.x = -0.04; hero.setHatMode(true); } }
  const official = new P3D({ smooth: true, coat: '#2e323c', pants: '#2e323c', coatLen: 0.22, hat: 'peaked', hatColor: '#24306a', buttons: '#d8b040', hair: '#3a2a1e', skin: '#e8b890', shoes: '#151515', cuff: '#2e323c' }); scene.add(official.group); official.group.scale.setScalar(0.84);
  { const tie = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.02), sm(0xb02a2a)); tie.position.set(0, 0.48, 0.17); official.spine.add(tie); }
  const granny = new P3D({ smooth: true, coat: '#7a4a9a', skirt: '#4a3a6a', coatLen: 0, hat: 'bonnet', hatColor: '#e8c23a', hair: '#d8d8d8', skin: '#f2c8a8', cuff: '#7a4a9a', shoes: '#5a3a2a' }); scene.add(granny.group); granny.group.scale.setScalar(0.74);
  const grandpa = new P3D({ smooth: true, coat: '#6a7a5a', pants: '#4a4a4e', coatLen: 0, hat: 'flatcap', hatColor: '#5a5a5a', hair: '#cfcfcf', skin: '#e8b890', cuff: '#6a7a5a', shoes: '#3a2a1a' }); scene.add(grandpa.group); grandpa.group.scale.setScalar(0.78);
  { const ms = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.16, 4, 8), sm(0xe8e8e8)); ms.rotation.z = Math.PI / 2; ms.position.set(0, 0.2, 0.3); if (BLOCKY) { ms.position.set(0, 0.17, 0.245); ms.scale.set(1.1, 1.3, 0.6); } grandpa.head.add(ms); }
  // fuller clay hair (the stock spiky cap hides under the hats -> looked bald): shell over the skull + fringe + temples (+ bun / curls)
  const addHair = (ch, o = {}) => { const M = ch.hair.children[0].material; ch.hair.visible = false; const hg = new THREE.Group(); hg.position.set(0, 0.3, -0.012); ch.head.add(hg);
    const R = V3(0.33, 0.352, 0.322); const at = (pol, az, k = 1) => V3(Math.sin(pol) * Math.sin(az) * R.x * k, Math.cos(pol) * R.y * k, Math.sin(pol) * Math.cos(az) * R.z * k);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, 1.5), M); shell.scale.set(R.x - 0.008, R.y - 0.008, R.z - 0.008); shell.rotation.x = -0.55; hg.add(shell);
    const blob = (p, r, sx = 1, sy = 0.6, sz = 0.65) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), M); b.position.copy(p); b.scale.set(sx, sy, sz); b.lookAt(p.clone().multiplyScalar(2)); hg.add(b); return b; };
    for (const az of o.fringe || [-0.85, -0.45, -0.05, 0.35, 0.75]) blob(at((o.fp || 0.98) + 0.14 * Math.abs(az), az, 0.985), o.fr || 0.07, 1.15, 1, 0.45);
    for (const s of [-1, 1]) { const sb = blob(V3(s * 0.292, -0.03, 0.07), 0.05, 0.55, 1.6, 0.7); sb.rotation.set(0, 0, 0); } // temples / sideburns
    for (let i = 0; i < 9; i++) { const az = Math.PI * (0.5 + i / 8); blob(at(1.75 + 0.25 * Math.sin((i / 8) * Math.PI), az, 0.97), 0.075, 1.2, 0.9, 0.5); } // back hairline
    if (o.bun) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 12), M); b.position.set(0, 0.02, -0.36); hg.add(b); }
    if (o.curls) for (const s of [-1, 1]) for (const [y, z] of [[0.06, 0.16], [-0.04, 0.13], [0.15, 0.17]]) blob(V3(s * 0.285, y, z), 0.055, 1, 1, 1);
    return hg; };
  if (!BLOCKY) addHair(hero, { fringe: [-0.9, -0.5, -0.1, 0.3, 0.7], fr: 0.078 }); addHair(official, { fp: 1.02, fr: 0.06 }); addHair(granny, { bun: true, curls: true, fp: 0.82 }); addHair(grandpa, { fp: 1.05, fr: 0.06 });
  const people = [hero, official, granny, grandpa];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) if (!p.noClay) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  // hero materials for the "covered in oil" look
  const heroMats = new Map(); hero.group.traverse((o) => { if (o.isMesh && o !== hero.faceMesh && !heroMats.has(o.material)) heroMats.set(o.material, o.material.color.clone()); });
  const OILC = new THREE.Color(0x141414);
  // hand props
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); return obj; };
  const shovel = holdIn(makeShovel(), hero, 1, 0.35);
  const hammer = holdIn(makeHammer(), hero, 0, -Math.PI / 2 + 0.3);
  const wrench = holdIn(makeWrench(), hero, 0, -Math.PI / 2);
  const wcan = holdIn(makeWaterCan(), hero, 0, 0);
  const handCan = holdIn(makeCanister(0xd8302a, null), hero, 0, 0); handCan.scale.setScalar(0.85); handCan.position.set(0, -0.5, -0.05);
  const fan = holdIn(makeFan(), hero, 1, 0);
  const skewer = holdIn(makeSkewer(), hero, 0, -Math.PI / 2 + 0.2);
  const folder = holdIn(makeFolder(), official, 1, -0.2); folder.position.set(0, -0.12, 0.06);
  const binoc = makeBinoculars(); grandpa.head.add(binoc); binoc.position.set(0, 0.32, 0.38); binoc.scale.setScalar(1.25);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  if (BLOCKY) { cubifyFoliage(scene); cubifyWorld(scene); } // «стиль 4»: зелень, ящики, бочки, шары → мягкие кубы
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.32, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  // стиль 4: максимально чётко и выразительно — без «полу-комикса», без зерна, слабее свечение, резкость, сочнее цвета,
  // небольшая виньетка по краям
  if (BLOCKY) { addCrisp(composer, W, Hh); sharpenTextures(scene, renderer); const G = grade.uniforms; G.grain.value = 0; G.vignette.value = 0.34; G.contrast.value = 1.1; bloom.strength = 0.16; }
  const hud = new AzsHUD(renderer, W, Hh, BLOCKY);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const KNEEL = { legR: [0.15, 0.1], legL: [1.2, 0.1], kneeR: 1.95, kneeL: 1.45, hipY: -0.5, spine: [0.3, 0, 0] };
  const DIG = (ts, ph = 0) => { const sw = Math.sin((ts - ph) * 9); return { spine: [0.4 + sw * 0.15, 0, 0], armR: [1.0 + sw * 0.45, 0.1, 0], elbowR: 0.5, armL: [0.8 + sw * 0.45, -0.1, 0], elbowL: 0.6, kneeR: 0.35, kneeL: 0.35, hipY: -0.07, legR: [0.25, 0.05], legL: [0.35, 0.05], head: [-0.1, 0, 0] }; };
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const talk = (t, on = true) => (on && Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const hide = (ch) => { ch.group.visible = false; ch.group.position.set(0, -60, 0); };
  const pops = []; const pop = (obj, t0, dur = 0.35) => { pops.push({ obj, t0, dur, s: obj.scale.clone() }); return obj; };
  // build pops
  GHP.forEach((p) => pop(p.obj, T_GH + 0.35 + p.k * 1.5, 0.3));
  tomatoes.forEach((tm, i) => pop(tm, 9.85 + i * 0.05, 0.3));
  pop(pump, 7.86, 0.3);
  ST.parts.forEach((p, i) => pop(p.obj, T_BUILD + i * 0.2, 0.3));
  pop(canister, 14.35); pop(tank, 14.5);
  pop(mangal, T_MANG - 0.05); pop(price, T_PRICE - 0.1); pop(seized, 5.0, 0.3);

  // ---------- hero ----------
  const HIDE_POS = V3(-7.85, 0, -1.05), FILL_POS = V3(-7.45, 0, -2.75);
  const capW = () => { fCar.updateMatrixWorld(true); return fCar.localToWorld(V3(-1.25, 0.78, 0.88)); };
  let nozzleState = 'hidden';
  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; hero.group.rotation.set(0, 0, 0);
    for (const o of [shovel, hammer, wrench, wcan, handCan, fan, skewer]) o.visible = false;
    nozzleState = 'hidden';
    if (ts < T_GUSH + 0.02) { // digging potatoes
      place(hero, 0.45, 0, -0.9, -0.55); shovel.visible = true; p = DIG(ts, -0.05); f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 0.18) { const k = smooth(seg(ts, 0.18, T_HIT)); p = { ...p, spine: [0.55 * k + 0.2, 0, 0], armR: [1.6 - k * 0.9, 0.1, 0], armL: [1.4 - k * 0.8, -0.1, 0] }; }
      if (ts > T_HIT) f = { eyes: 'wide', mouth: 'o', brow: 'up' };
    } else if (ts < 2.05) { // riding the gusher
      const s = smooth(seg(ts, T_GUSH, 0.62)); place(hero, lerp(0.45, 0.0, s), gushH(ts) + 0.02, lerp(-0.9, HOLE.z, s), Math.sin(ts * 2.4) * 0.45);
      hero.group.rotation.z = Math.sin(ts * 5) * 0.1;
      p = { legR: [0.2, 0.35], legL: [0.2, 0.35], kneeR: 0.5, kneeL: 0.5, hipY: -0.1, armR: [0.4, 1.4, 0], armL: [0.4, 1.4, 0], elbowR: 0.3, elbowL: 0.3, head: [-0.1, 0, Math.sin(ts * 5) * 0.1] };
      f = ts < 0.95 ? { eyes: 'wide', mouth: 'scream', brow: 'up' } : { eyes: 'happy', mouth: 'grin', brow: null };
      if (ts < 0.62) { p.armR = [2.6, 0.4, 0]; p.armL = [2.6, 0.4, 0]; }
    } else if (ts < 2.45) { // jump off
      const u = seg(ts, 2.05, 2.45); place(hero, lerp(0, 0.85, u), lerp(gushH(2.05), 0, u * u) + Math.sin(u * Math.PI) * 0.6, lerp(HOLE.z, -0.95, u), 0.2);
      p = { legR: [0.6, 0.15], legL: [0.2, 0.15], kneeR: 0.9, kneeL: 0.5, armR: [2.4, 0.5, 0], armL: [2.4, 0.5, 0] }; f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < T_IF) { // rich! dance in the money rain
      const hop = Math.abs(Math.sin((ts - 2.45) * 7.5)) * (ts > 2.55 ? 0.18 : 0); const land = 1 - smooth(seg(ts, 2.45, 2.62));
      place(hero, 0.85, hop, -0.95, Math.sin(ts * 3) * 0.25); const a = Math.sin(ts * 15) * 0.25;
      p = { hipY: -0.25 * land, kneeR: 0.7 * land, kneeL: 0.7 * land, legR: [0.35 * land, 0.12], legL: [0.35 * land, 0.12], armR: [2.2 + a, 1.05, 0], armL: [2.2 - a, 1.05, 0], elbowR: 0.4, elbowL: 0.4, head: [-0.2, 0, a * 0.3] }; f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < T_GH) { // what if: the authorities find out
      place(hero, -0.5, 0, -0.75, 0.45); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0, 0.1, 0] }; f = { eyes: 'open', mouth: 'smile' };
      if (ts > T_KNOW) { p = { armR: [0.6, 0.5, 0], armL: [0.6, 0.5, 0], elbowR: 1.3, elbowL: 1.3, head: [-0.1, 0.2, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      if (ts > T_LOSE) { hero.group.rotation.y = 0.25; const k = smooth(seg(ts, T_LOSE, T_LOSE + 0.25)); const sob = Math.sin(ts * 18) * 0.05; p = { ...KNEEL, hipY: -0.5 * k, kneeR: 1.95 * k, kneeL: 1.45 * k, legL: [1.2 * k, 0.1], spine: [0.35 * k + sob, 0, 0], armR: [1.9, 0.35, -0.2], elbowR: 2.4, armL: [1.9, 0.35, -0.2], elbowL: 2.4, head: [0.35, 0, 0] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; }
    } else if (ts < T_PUMP - 0.12) { // building the greenhouse
      place(hero, BLOCKY ? 2.0 : 1.9, 0, -0.55, -1.25); hammer.visible = true; // стиль 4: блочный герой шире — дальше от дуг теплицы const sw = Math.abs(Math.sin(ts * 9)); p = { armR: [1.3 + sw * 0.9, 0.15, 0], elbowR: 0.6 + sw * 0.6, armL: [0.9, 0.0, 0], elbowL: 0.8, spine: [0.1, 0, 0], head: [0.1, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts < 6.25) { const k = smooth(seg(ts, T_GH, 6.25)); p.armR = [1.3 * k, 0.15, 0]; }
    } else if (ts < T_MASK) { // pumping oil
      place(hero, 1.2, 0, -0.5, -1.15); const a = Math.sin((ts - 7.86) * 7.5); p = { armR: [1.2 + a * 0.35, 0.05, 0], elbowR: 0.6 - a * 0.2, armL: [1.2 + a * 0.35, -0.05, 0], elbowL: 0.6 - a * 0.2, spine: [0.25 + a * 0.12, 0, 0], kneeR: 0.2 + a * 0.15, kneeL: 0.2 + a * 0.15, hipY: -0.05 - a * 0.04, head: [-0.1, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 9.1) f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < T_CRUDE) { // innocent gardener
      place(hero, -1.85, 0, -0.32, 0.35); wcan.visible = true; const sw = Math.sin(ts * 3); p = { armR: [0.9, 0.15, 0], elbowR: 0.5, armL: [0.2, 0.1, 0], head: [0.05, 0.25, 0.15 * sw] }; f = { eyes: 'half', mouth: 'blow', brow: 'up' };
    } else if (ts < T_BASE) { // selling crude oil
      place(hero, 11.15, 0, -0.85, 0.55); p = { armR: [1.2, 0.6, 0], elbowR: 0.3, armL: [0.3, 0.2, 0], head: [0, 0.3, 0] }; f = { eyes: 'open', mouth: talk(ts, ts < 11.5), brow: 'up' };
      if (ts > 11.9) { p = { armR: [0.1, 0.1, 0], armL: [0.1, 0.1, 0], spine: [0.15, 0, 0], head: [0.3, 0.2, 0] }; f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; }
    } else if (ts < T_SMOKE) { // basement: assembling the still
      place(hero, 4.45, BF + 0.04, -0.95, 1.2); wrench.visible = ts < 14.75; const w = Math.sin(ts * 10); p = { armR: [1.35, 0.05, 0.3 * w], elbowR: 0.5 + 0.2 * w, armL: [1.0, -0.1, 0], elbowL: 0.9, head: [0.05, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 14.75) { place(hero, 4.45, BF + 0.04, -0.95, 0.55); p = { armR: [1.3, 0.3, 0], elbowR: 1.3, armL: [0.2, 0.1, 0], head: [0, 0.2, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_PIPE) { // coughing in the smoke
      place(hero, 4.45, BF + 0.04, -0.85, 0.4); const c = Math.max(0, Math.sin(ts * 9)) ** 3; p = { spine: [0.12 + c * 0.2, 0, 0], armR: [1.55, 0.35, -0.2], elbowR: 2.35, armL: [0.6, 0.2, 0], elbowL: 0.6, head: [0.15 + c * 0.2, 0, 0] }; f = { eyes: 'squeeze', mouth: c > 0.3 ? 'open' : 'wavy', brow: 'worried' };
    } else if (ts < T_MANG + 0.25) { // connecting the pipe under the mangal
      place(hero, 2.0, 0, -1.05, 0.7); wrench.visible = true; const w = Math.sin(ts * 10); p = { ...KNEEL, armR: [1.0, 0.1, 0.3 * w], elbowR: 0.6, armL: [0.9, -0.1, 0], elbowL: 0.7, head: [0.35, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > T_MANG - 0.1) { p = { armR: [0.4, 0.3, 0], armL: [0.4, 0.3, 0], head: [0.1, -0.3, 0] }; f = { eyes: 'happy', mouth: 'grin' }; wrench.visible = false; }
    } else if (ts < T_CHEAP) { // grilling 24/7
      place(hero, MANG.x, 0, -1.3, 0); fan.visible = true; const fw = Math.sin(ts * 14); p = { armL: [1.1 + fw * 0.25, 0.5, 0], elbowL: 1.2, armR: [1.0, 0.15, 0], elbowR: 0.7 + Math.sin(ts * 4) * 0.2, spine: [0.15, 0, 0], head: [0.25, 0, 0] }; f = { eyes: 'happy', mouth: 'smile' };
      if (ts > T_SHASH - 0.15) { skewer.visible = true; fan.visible = false; const ch = Math.sin(ts * 22) > 0; p = { armR: [1.55, 0.35, -0.2], elbowR: 2.2, armL: [0.3, 0.2, 0], head: [-0.05, 0.15, 0] }; f = { eyes: 'happy', mouth: ch ? 'grin' : 'flat' }; }
      if (nightK(ts) > 0.3) f = { eyes: 'half', mouth: 'smile' };
    } else if (ts < T_NEIGH + 0.2) { // filling the first car at the gate
      place(hero, 10.95, 0, -2.75, 1.35); handCan.visible = true; const pour = smooth(seg(ts, 22.2, 22.5)); p = { armR: [1.1 + pour * 0.3, 0.1, 0], elbowR: 0.5, armL: [1.3, -0.1, 0], elbowL: 1.0, spine: [0.15, 0, 0], head: [0.15, 0, 0] }; hero.hands[0].rotation.x = -0.6 * pour; f = { eyes: 'happy', mouth: 'grin' };
      if (ts > T_QUEUE + 0.3) { p.head = [0, -0.6, 0]; f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; }
    } else if (ts < T_HOSE) { hide(hero); return;
    } else if (ts < 28.45) { // feeding the hose in the basement
      place(hero, 5.75, BF + 0.04, -0.75, -0.75); p = { spine: [0.45, 0, 0], armR: [1.0, 0.05, 0], elbowR: 0.4, armL: [1.0, -0.05, 0], elbowL: 0.4, kneeR: 0.3, kneeL: 0.3, hipY: -0.06, head: [0.2, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (ts < T_FIN + 0.15) { // hide the nozzle in the hollow
      const k = smooth(seg(ts, 28.6, 29.05)); place(hero, HIDE_POS.x, 0, HIDE_POS.z, -1.75 + 0.25 * (1 - k)); p = { armR: [0.3 + 1.2 * k, 0.15, 0], elbowR: 0.8 - 0.5 * k, armL: [0.2, 0.1, 0], head: [0.05, 0.2 * (1 - k), 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'up' };
      nozzleState = ts < 29.15 ? 'hand' : 'hollow';
      if (ts > 29.3) { const k2 = smooth(seg(ts, 29.3, 29.6)); place(hero, HIDE_POS.x, 0, HIDE_POS.z, lerp(-1.5, -0.2, k2)); p = { armR: [1.55, 0.35, -0.2], elbowR: 2.35, armL: [0.2, 0.1, 0], head: [0, 0.2, 0.1] }; f = { eyes: 'happy', mouth: 'blow', brow: null }; }
    } else { // final: fill the car from the hollow
      if (ts < 30.85) { const k = smooth(seg(ts, 30.45, 30.75)); place(hero, HIDE_POS.x, 0, HIDE_POS.z, lerp(-0.2, -1.5, smooth(seg(ts, T_FIN, 30.5)))); p = { armR: [0.3 + 1.2 * k, 0.15, 0], elbowR: 0.6, armL: [0.2, 0.1, 0] }; f = { eyes: 'open', mouth: 'grin' }; nozzleState = ts > 30.7 ? 'hand' : 'hollow'; }
      else if (ts < 31.2) { const u = smooth(seg(ts, 30.85, 31.2)); const pos = HIDE_POS.clone().lerp(FILL_POS, u); place(hero, pos.x, 0, pos.z, lerp(-1.5, 1.6, u)); p = { ...walkPose(ts * 12, 0.4), armR: [1.1, 0.2, 0], elbowR: 0.5 }; f = { eyes: 'open', mouth: 'grin' }; nozzleState = 'hand'; }
      else { place(hero, FILL_POS.x, 0, FILL_POS.z, 1.6 - 0.9 * smooth(seg(ts, 31.9, 32.3))); p = { armR: [1.25, 0.1, 0], elbowR: 0.4, armL: [0.3, 0.2, 0], head: [0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; nozzleState = ts < 31.9 ? 'hand' : 'car';
        if (ts > 31.9) { const k = smooth(seg(ts, 31.9, 32.3)); p = { armR: [0.3 + 0.9 * k, 0.3, 0], elbowR: 1.4 * k, armL: [2.6 * k, 0.5, 0], elbowL: 0.3, head: [0, 0, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
        if (ts > T_AZS) { const j = Math.abs(Math.sin((ts - T_AZS) * 6)) * 0.15; hero.group.position.y = j; p = { armR: [2.7, 0.5, 0], armL: [2.7, 0.5, 0], elbowR: 0.3, elbowL: 0.3, head: [-0.15, 0, 0] }; } }
    }
    hero.pose(p); hero.setFace(f);
  }
  function officialUpdate(t, ts) {
    if (ts < T_IF || ts >= T_GH) { hide(official); return; } official.group.visible = true;
    let p = { armR: [0.2, 0.1, 0], armL: [0.5, 0.1, 0], elbowL: 1.4 }, f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
    const A = V3(2.7, 0, -0.55), B = V3(1.2, 0, -0.95);
    if (ts < 4.25) { const u = smooth(seg(ts, 3.7, 4.25)); const pos = A.clone().lerp(B, u); place(official, pos.x, 0, pos.z, -1.4); if (u > 0 && u < 1) p = { ...walkPose(ts * 10, 0.4), armL: [0.5, 0.1, 0], elbowL: 1.4 }; }
    else { place(official, B.x, 0, B.z, -1.0); p = { armR: [1.5, 0.4, 0], elbowR: 0.1, armL: [0.5, 0.1, 0], elbowL: 1.4, head: [0.05, 0, 0] }; f = { eyes: 'half', mouth: talk(ts, ts < 4.8), brow: 'angry' };
      if (ts > T_LOSE) { p = { armR: [0.3, 0.2, 0], armL: [1.6, 0.0, 0], elbowL: 0.4, head: [-0.1, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; } }
    official.pose(p); official.setFace(f);
  }
  function neighbors(t, ts) {
    granny.group.visible = grandpa.group.visible = true; binoc.visible = false;
    let gp = { armR: [0.2, 0.1, 0], armL: [0.2, 0.1, 0] }, gf = { eyes: 'open', mouth: 'flat', brow: null }; let pp = { ...gp }, pf = { ...gf };
    if (ts > T_CRUDE - 0.1 && ts < T_BASE) { // grandpa walks by and refuses the crude oil
      hide(granny); const A = V3(LANE - 0.6, 0, -6.0), B = V3(LANE - 0.6, 0, -1.6); const u = smooth(seg(ts, 10.8, 11.5)); const pos = A.clone().lerp(B, u);
      place(grandpa, pos.x, 0, pos.z, u < 1 ? 0 : -1.0); if (u < 1) pp = walkPose(ts * 9, 0.4); else { const sh = Math.sin(ts * 16) * 0.5 * (ts > T_NOBUY && ts < 12.3 ? 1 : 0); pp = { armR: [1.3, 0.2, 0.0], elbowR: 1.4, armL: [0.2, 0.1, 0], head: [0, sh, 0] }; pf = { eyes: 'half', mouth: 'frown', brow: 'angry' }; }
    } else if (ts > 16.0 && ts < T_PIPE) { // granny smells the smoke
      hide(grandpa); place(granny, 3.05, 0, -2.75, 0.4); const k = smooth(seg(ts, 17.6, 17.9)); gp = { armR: [1.55 * k + 0.2, 0.35, -0.2], elbowR: 2.4 * k, armL: [0.4, 0.5, 0], elbowL: 1.0 * k, head: [0, 0.2 - 0.3 * k, 0] }; gf = k > 0.5 ? { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' } : { eyes: 'open', mouth: 'o', brow: 'up' };
    } else if (ts > 20.9 && ts < T_CHEAP) { // neighbours like the smell of shashlik
      place(granny, 1.2, 0, -3.0, 0.35); place(grandpa, 3.4, 0, -2.0, -0.4); gp = { armR: [0.6, 0.6, 0], elbowR: 1.4, armL: [0.6, 0.6, 0], elbowL: 1.4, head: [-0.2, 0, 0] }; gf = { eyes: 'happy', mouth: 'smile' }; pp = { ...gp }; pf = { ...gf };
    } else if (ts > 25.2 && ts < T_HOSE + 0.2) { // suspicious neighbours behind the back fence
      place(granny, -0.25, 0, -7.75, 0.1); place(grandpa, 0.8, 0, -7.75, -0.1); binoc.visible = true;
      pp = { armR: [2.0, 0.0, 0], elbowR: 2.1, armL: [2.0, 0.0, 0], elbowL: 2.1, head: [0, Math.sin(ts * 2) * 0.15, 0] }; pf = { eyes: 'half', mouth: 'flat', brow: 'angry' };
      gp = { armR: [0.5, 0.4, 0], elbowR: 1.6, armL: [1.4, 0.2, 0], elbowL: 2.0, head: [0, -0.15, 0.15] }; gf = { eyes: 'half', mouth: 'wavy', brow: 'angry' };
    } else if (ts > T_AZS - 0.5) { // final: still watching
      place(granny, -0.6, 0, -7.75, 0.1); place(grandpa, 0.4, 0, -7.75, -0.1); binoc.visible = true; pp = { armR: [2.0, 0.0, 0], elbowR: 2.1, armL: [2.0, 0.0, 0], elbowL: 2.1 }; pf = { eyes: 'half', mouth: 'flat', brow: 'angry' }; gf = { eyes: 'half', mouth: 'flat', brow: 'angry' };
    } else { hide(granny); hide(grandpa); return; }
    granny.pose(gp); granny.setFace(gf); grandpa.pose(pp); grandpa.setFace(pf);
  }

  return {
    render(t) {
      const ts = stateT(t); const [, cpos] = camAt(t); const underground = cpos[1] < 0.0; const nk = nightK(ts);
      // ---- sky + lights ----
      skyMat.uniforms.top.value.setHex(BLOCKY ? 0x3f9cff : 0x5a9ee0).lerp(new THREE.Color(0x0c1638), nk); skyMat.uniforms.hor.value.setHex(BLOCKY ? 0xc9ecff : 0xdbe8f0).lerp(new THREE.Color(0x2a3a6a), nk); skyMat.uniforms.night.value = nk;
      scene.fog.color.copy(skyMat.uniforms.hor.value); moon.visible = nk > 0.05;
      sun.intensity = lerp(2.5, 0.25, nk); hemi.intensity = lerp(1.15, 0.35, nk); hemi.color.setHex(0xe6f0ff).lerp(new THREE.Color(0x6a7ab8), nk); fill.intensity = lerp(0.55, 0.3, nk);
      frontFill.intensity = underground ? 0.7 : 0.15;
      // ---- slot fills / pipes ----
      const showPV = ts > 0.36, showPipeV = ts > T_PUMP - 0.15, showPH = ts > T_BUILD + 0.85, showVent = ts > 13.6, showExh = ts > 18.75, showHose = ts > T_HOSE;
      const SB = (m, h, on) => { m.visible = !on; if (!on) setBox(m, h.x[0], h.x[1], h.y[0], h.y[1], -h.zd, 0); };
      SB(fills.PV, H.PV, showPV); SB(fills.PH, { ...H.PH, x: [H.PV.x[1], H.PH.x[1]] }, showPH); SB(fills.VENT, H.VENT, showVent); // PH fill starts right of the vertical slot (no overlap -> no z-fighting)
      { const k = smooth(seg(ts, 18.75, 19.3)); const h = H.EXH; if (k >= 1) fills.EXH.visible = false; else setBox(fills.EXH, h.x[0], lerp(h.x[1], h.x[0], k), h.y[0], h.y[1], -h.zd, 0); SB(fills.EXV, { ...H.EXV, y: [H.EXH.y[1], H.EXV.y[1]] }, ts > 19.25); }
      { const hx = showHose ? hoseAt(hoseD(ts)).x : 1e9; const h = H.HOSE; // two pieces either side of the vertical slot
        setBox(fills.HOSE, H.PV.x[1], Math.min(hx, h.x[1]), h.y[0], h.y[1], -h.zd, 0); setBox(fills.HOSE2, h.x[0], Math.min(hx, H.PV.x[0]), h.y[0], h.y[1], -h.zd, 0); SB(fills.HOSV, { ...H.HOSV, y: [H.HOSE.y[1], H.HOSV.y[1]] }, hoseD(ts) > hoseLens[4] - 0.05); }
      oilCol.visible = showPV && !showPipeV; oilCol.position.set(0, -5.25, 0); oilCol.scale.set(1, lerp(0.01, 5.25, smooth(seg(ts, 0.3, 0.42))) * (ts < 3.75 ? 1 : 1), 1);
      pipeV.visible = showPipeV; pipeH.visible = showPH; vent.visible = showVent; ventTop.visible = showVent && ts < 18.75; exh.visible = ts > 18.75;
      if (ts > 18.75 && ts < 19.3) { const k = smooth(seg(ts, 18.75, 19.3)); exh.userData.tube.geometry.setDrawRange(0, Math.floor(k * 40) * 10 * 6); } else exh.userData.tube.geometry.setDrawRange(0, Infinity);
      // oil reservoir surface ripples
      { const top = oilBody.userData.top; const pa = top.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); pa.setZ(i, 0.03 * Math.sin(x * 3 + ts * 2) + 0.02 * Math.sin(y * 5 - ts * 3)); } pa.needsUpdate = true; }
      // ---- pops ----
      for (const P of pops) { const k = easeOutBack(seg(ts, P.t0, P.t0 + P.dur), 2.0); P.obj.visible = k > 0.001; P.obj.scale.copy(P.s).multiplyScalar(Math.max(0.001, k)); }
      const ghOn = ts > T_GH + 0.3; gh.visible = ghOn;
      potatoes.forEach((q) => { const v = !(q.inGH && ghOn); q.ridge.visible = v; q.p.visible = v; });
      dug.forEach((d) => (d.visible = ts < T_GH)); pail.visible = ts < T_GH;
      pump.visible = pump.visible && ts > 7.85; tomatoes.forEach((tm) => (tm.visible = tm.visible && ts > 9.8));
      { const a = ts > T_PUMP - 0.1 && ts < T_MASK ? Math.sin((ts - 7.86) * 7.5) * 0.35 : 0.2; PU.lever.rotation.z = a; }
      pumpBucket.visible = ts > 7.85 && ts < T_MASK + 1; bucketOil.visible = pumpBucket.visible; bucketOil.position.set(-0.42, 0.04 + 0.22 * smooth(seg(ts, 8.1, 9.6)), PZ);
      stream.visible = ts > 8.1 && ts < 9.75 && Math.sin((ts - 7.86) * 7.5) > -0.3; stream.position.set(-0.36, 0.72, PZ); stream.scale.set(1, 0.72 - bucketOil.position.y, 1);
      // ---- what-if props ----
      const wif = ts > T_IF && ts < T_GH; offCar.visible = wif; seized.visible = seized.visible && wif; tape.visible = wif && ts > 5.1;
      if (wif) { const u = smooth(seg(ts, 3.62, 3.95)); offCar.position.set(lerp(9.0, 3.6, u), 0, -1.5); beacon.material.emissive.setHex(Math.sin(t * 18) > 0 ? 0x2a5aff : 0xff2a2a); beacon.material.color.copy(beacon.material.emissive); }
      // ---- gusher ----
      { const gh2 = gushH(ts); const on = gh2 > 0.02; gush.visible = on; const amt = clamp(gh2 / GHM + 0.2);
        if (on) { for (let i = 0; i < GN; i++) { let x, y, z, s;
            if (i < 70) { const u = (ts * 2.2 + hash(i)) % 1; y = u * gh2; const r = 0.1 + 0.06 * Math.sin(i * 7 + ts * 9); x = HOLE.x + Math.cos(i * 2.4 + ts * 6) * r; z = HOLE.z + Math.sin(i * 2.4 + ts * 6) * r * 0.8; s = 0.11 + 0.06 * hash(i * 3); }
            else { const tau = ((ts * 0.9 + hash(i * 1.7)) % 1) * 1.3; const a = hash(i * 5) * 6.28, sp = 0.8 + hash(i * 7) * 1.4; x = HOLE.x + Math.cos(a) * sp * tau; z = HOLE.z + Math.sin(a) * sp * tau * 0.6; y = gh2 + 1.2 * tau - 4.9 * tau * tau; if (z > -0.05) z = -0.05; s = (0.05 + 0.05 * hash(i * 9)) * amt; if (y < 0) s = 0; }
            m4.compose(tmp.set(x, y, z), qq.setFromEuler(new THREE.Euler(i, ts * 3 + i, 0)), tmp2.set(s, s * 1.25, s)); gush.setMatrixAt(i, m4); } gush.instanceMatrix.needsUpdate = true; } }
      const pk = ts < T_GH ? smooth(seg(ts, 0.5, 2.0)) : 0; puddle.visible = pk > 0.01; puddle.scale.set(1.3 * pk + 0.01, 0.62 * pk + 0.01, 1);
      holeDisc.visible = ts > T_HIT && ts < T_PUMP;
      // money rain
      { const on = ts > T_RICH - 0.1 && ts < T_IF + 0.25; bills.visible = on; if (on) { for (let i = 0; i < BN; i++) { const u = (ts * 0.55 + hash(i * 3.1)) % 1; const x = 0.6 + (hash(i) - 0.5) * 3.2 + Math.sin(ts * 2 + i) * 0.2, z = -0.3 - hash(i * 2) * 2.2; const y = 4.2 - u * 4.3 - (1 - seg(ts, T_RICH - 0.1, T_RICH + 0.6)) * 3; m4.compose(tmp.set(x, Math.max(0.02, y), z), qq.setFromEuler(new THREE.Euler(ts * 3 + i, ts * 2 + i * 2, Math.sin(ts * 5 + i))), tmp2.set(1, 1, 1)); bills.setMatrixAt(i, m4); } bills.instanceMatrix.needsUpdate = true; } }
      // ---- basement ----
      BASEG.visible = true; const stillOn = ts > T_BUILD + 0.1;
      ST.flames.forEach((fl, i) => { fl.visible = ts > 14.2; fl.scale.set(1, 0.8 + 0.3 * Math.sin(t * 20 + i * 2), 1); }); flameL.intensity = ts > 14.2 ? 1.6 : 0;
      bulbL.intensity = 3.2; ST.needle.rotation.z = -0.9 + Math.min(1.6, Math.max(0, ts - 14.2) * 1.2) + Math.sin(t * 30) * 0.03 * (ts > 14.3 ? 1 : 0);
      { const on = ts > 14.8 && ts < T_HOSE + 2; drops.visible = on; if (on) { still.updateMatrixWorld(true); const d0 = still.localToWorld(ST.drip.clone()); for (let i = 0; i < DROPS; i++) { const u = (ts * 1.6 + i / DROPS) % 1; m4.makeTranslation(d0.x + 0.02, d0.y - u * 0.0 - (u * u) * 0.0, d0.z); m4.makeTranslation(d0.x - 0.0, lerp(d0.y, BF + 0.48, u), d0.z); drops.setMatrixAt(i, m4); } drops.instanceMatrix.needsUpdate = true; } }
      // ---- hose ----
      { const d = hoseD(ts); hose.visible = d > 0.01; hose.geometry.setDrawRange(0, Math.floor(d / HOSE_L * 400) * 8 * 6); hoseHead.visible = d > 0.01 && d < HOSE_L - 0.05; if (hoseHead.visible) { const a = hoseAt(d), b = hoseAt(d - 0.05); hoseHead.position.copy(a); hoseHead.quaternion.setFromUnitVectors(V3(0, 1, 0), a.clone().sub(b).normalize()); } }
      // ---- mangal ----
      const mOn = ts > T_MANG - 0.05; mangal.visible = mangal.visible && mOn; MG.coalM.emissiveIntensity = 1.0 + 0.4 * Math.sin(t * 13) + nk * 1.5; mangL.intensity = mOn ? (1.6 + nk * 4) * (0.9 + 0.1 * Math.sin(t * 17)) : 0;
      MG.skewers.forEach((s, i) => (s.rotation.z = ts * 1.5 + i));
      // ---- gate / queue ----
      const gate = ts > T_CRUDE - 0.3 && ts < T_HOSE; crude.visible = ts > T_CRUDE - 0.3 && ts < T_BASE; oilBarrel.visible = crude.visible; price.visible = price.visible && ts > T_PRICE - 0.15 && ts < T_HOSE;
      queue.forEach((c, i) => { const ta = i === 0 ? 21.5 : 23.1 + i * 0.1; const k = smooth(seg(ts, ta, ta + 0.9)); c.visible = ts > ta && ts < T_HOSE; c.position.set(LANE, 0, CAR0Z - i * 4.6 - (1 - k) * 45); });
      fCar.visible = ts > T_FIN; { const k = smooth(seg(ts, T_FIN, 30.95)); fCar.position.set(CAR_F.x, 0, lerp(-16, CAR_F.z, k)); }
      // ---- smoke ----
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= smoke.length) return; const s = smoke[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        if (ts > 15.9 && ts < 19.2) { const fade = 1 - smooth(seg(ts, 18.75, 19.2)); const amt = smooth(seg(ts, 15.9, 16.7));
          for (let i = 0; i < 30; i++) { const u = ((ts - 15.9) * 0.35 + i / 30) % 1; if (u > amt + 0.05) continue; const pos = V3(5.3 + Math.sin(i * 2.1 + ts) * u * 1.2 + u * 1.4, 0.9 + u * 5.5, PZ - u * 1.5 + Math.cos(i * 1.7) * 0.3); put(pos, lerp(0.5, 3.4, u), 0x222222, 0.9 * (1 - smooth(seg(u, 0.7, 1))) * fade); }
          for (let i = 0; i < 10; i++) { const u = ((ts - 15.9) * 0.4 + i / 10) % 1; put(V3(lerp(5.0, 5.8, hash(i)), lerp(-1.6, -0.6, u), -1.2 + hash(i * 3) * 0.5), lerp(0.4, 1.0, u), 0x2a2a2a, 0.75 * amt * fade * (1 - u)); } }
        if (ts > 19.3) { const amt = smooth(seg(ts, 19.3, 19.9)) * (ts > T_HOSE ? 0.6 : 1);
          for (let i = 0; i < 22; i++) { const u = ((ts - 19.3) * 0.45 + i / 22) % 1; if (u > amt + 0.02) continue; const pos = V3(MANG.x + 0.3 + Math.sin(i * 2.1 + ts) * 0.2 * u + u * 2.2, 0.85 + u * 3.6, MANG.z - u * 1.6); put(pos, lerp(0.35, 2.0, u), u < 0.3 ? 0x8a8a8a : 0xd8d8d8, 0.75 * (1 - smooth(seg(u, 0.6, 1))) * amt); } }
        for (let i = n; i < smoke.length; i++) smoke[i].visible = false; }
      // ---- clods while digging (hook) ----
      { const digging = ts < T_GUSH + 0.4; clods.visible = digging; if (digging) { for (let i = 0; i < 24; i++) { const u = clamp((ts - (i < 12 ? -0.2 : T_HIT)) * 1.6 + hash(i) * 0.4, 0, 1); const v = V3((hash(i * 3) - 0.5) * 2.4, 1.5 + hash(i * 5) * 1.6, (hash(i * 7) - 0.5) * 1.0); m4.compose(tmp.set(HOLE.x + v.x * u, Math.max(0.03, v.y * u - 4.9 * u * u), Math.min(-0.1, HOLE.z + v.z * u)), qq.setFromEuler(new THREE.Euler(i + ts * 3, i * 2, 0)), tmp2.setScalar(u > 0 && u < 1 && (i >= 12 || ts < T_HIT) ? 1 : 0)); clods.setMatrixAt(i, m4); } clods.instanceMatrix.needsUpdate = true; } }
      // ---- confetti ----
      { const on = ts > T_AZS - 0.1; confetti.visible = on; if (on) { for (let i = 0; i < 120; i++) { const u = ((ts - T_AZS) * 0.35 + hash(i * 2.3)) % 1; const x = -9 + hash(i) * 16, z = -0.5 - hash(i * 7) * 3; m4.compose(tmp.set(x + Math.sin(ts * 2 + i) * 0.4, 8 - u * 9, z), qq.setFromEuler(new THREE.Euler(ts * 4 + i, ts * 3 + i, 0)), tmp2.setScalar(3)); confetti.setMatrixAt(i, m4); } confetti.instanceMatrix.needsUpdate = true; } }
      // ---- characters ----
      heroUpdate(t, ts); officialUpdate(t, ts); neighbors(t, ts);
      // nozzle + visible hose from the hollow
      { let np = null; const nq = new THREE.Quaternion(); let ns = 0.9;
        const inK = ts < 30 ? smooth(seg(ts, 28.95, 29.15)) : 1 - smooth(seg(ts, 30.7, 30.9)); // 1 = resting inside the hollow
        if (nozzleState === 'hand' || nozzleState === 'hollow') { hero.group.updateMatrixWorld(true); hero.hands[0].getWorldPosition(tmp); np = tmp.clone(); hero.hands[0].getWorldQuaternion(nq); nq.multiply(qq.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)));
          const k = nozzleState === 'hollow' ? 1 : (ts > 28.9 && ts < 31 ? inK : 0); if (k > 0) { np.lerp(HOLLOW_NZ, k); nq.slerp(HOLLOW_Q, k); ns = lerp(0.9, 0.82, k); } }
        else if (nozzleState === 'car') { np = capW().add(V3(0.05, 0.05, 0)); nq.setFromEuler(new THREE.Euler(0.5, Math.PI / 2, 0)); }
        nozzle.visible = !!np && !(nozzleState === 'hollow' && ts < 28.9); hoseOut.visible = nozzle.visible && ts > 28.9;
        if (np) { nozzle.position.copy(np); nozzle.quaternion.copy(nq); nozzle.scale.setScalar(ns); nozzle.updateMatrixWorld(true);
          if (hoseOut.visible) { const tail = nozzle.localToWorld(nozzle.userData.tail.clone()); const out = tail.clone().sub(HOLLOW).dot(HOLLOW_N);
            let pts; const resting = nozzleState === 'hollow' || (ts > 28.9 && ts < 31 && inK > 0.6);
            if (resting && out < 0.03) pts = [HOLLOW_BACK, HOLLOW_BACK.clone().lerp(tail, 0.5).add(V3(0, -0.06, 0)), tail];
            else { const m0 = HOLLOW.clone().add(V3(0, -0.19, 0)); const m1 = m0.clone().addScaledVector(HOLLOW_N, 0.14).add(V3(0, -0.06, 0));
              const lat = tail.clone().sub(HOLLOW).dot(HOLLOW_L); const away = smooth(seg(m1.distanceTo(tail), 0.5, 1.2));
              const m2 = m0.clone().addScaledVector(HOLLOW_N, 0.4).addScaledVector(HOLLOW_L, Math.sign(lat) * 0.5 * away); m2.y = lerp(m1.y - 0.3, 0.08, away);
              const m3 = m2.clone().lerp(tail, 0.55); m3.y = lerp(tail.y - 0.2, 0.07, away); m3.z += 0.3 * away;
              pts = [HOLLOW_BACK, HOLLOW_BACK.clone().lerp(m0, 0.6).add(V3(0, -0.02, 0)), m0.clone().addScaledVector(HOLLOW_N, -0.02), m1, m2, m3, tail]; }
            const c = new THREE.CatmullRomCurve3(pts); hoseOut.geometry.dispose(); hoseOut.geometry = new THREE.TubeGeometry(c, 48, 0.033, 8); } } }
      { const k = oilK(ts); for (const [m, c] of heroMats) m.color.copy(c).lerp(OILC, k * 0.78); }
      // ---- grade ----
      grade.uniforms.time.value = t; const ik = ifK(t);
      grade.uniforms.sat.value = (BLOCKY ? 1.22 : 1.1) - ik * 0.8; grade.uniforms.tint.value.set(1 + ik * 0.06 + nk * -0.15, 1 + ik * 0.02 - nk * 0.08, 1 - ik * 0.06 + nk * 0.12);
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(ts - T_GUSH - 0.05) / 0.12) * 0.35 + Math.max(0, 1 - Math.abs(t - 5.02) / 0.08) * 0.25;
      grade.uniforms.flashCol.value.set(1, 1, 1);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (ts > T_GUSH && ts < T_GUSH + 0.7 ? wobble(ts, T_GUSH, 9, 7) * 0.07 : 0) + (ts > 5.0 && ts < 5.35 ? wobble(ts, 5.0, 10, 8) * 0.03 : 0);
      if (!DBG) cam.position.y += shake;
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3) vel.set(0, 0); if (t > 27.2 && t < 28.4) vel.multiplyScalar(0.35); if (t > 32.0 && t < 33.4) vel.multiplyScalar(0.4);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(BLOCKY ? -0.6 : -1.2);
      composer.render();
      hud.draw(t, cam, { ts, hero, official, granny, grandpa, gushH: gushH(ts), still, canister, mangal, price, hoseHead: hoseAt(hoseD(ts)), HOLLOW, nozzle, queue, fCar, night: nk, ifK: ik });
    },
  };
}
