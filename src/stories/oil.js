// «Нефть на даче» — cutaway story, plasticine frog hero, 9:16, 30 fps. Times = voice-over times (audio/oil_voice.mp3).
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
import { makeCar } from '../world.js';
import { OilHUD } from './oil_hud.js';
import { makeHouse, makeFence, makeTree } from './bus_models.js';
import { makeShovel, makeBush, makeGardenBed } from './well_models.js';
import { puffTex } from './fridge_models.js';
import { V3, sm, metal, RB, box, cyl, shadowAll, frogify, makeGreenhouse, makePump, makeBarrelOil, makeJerry, makeJar, makeStill, makeMangal, makeSkewer, makeDispenser, makeNozzle, makeOak, makeSign, makeBinoculars, makePaper, makeHammer, makeWrench, makeCrown, cashTex } from './oil_models.js';

export const DURATION = 40.3;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time

// ---------- key times (voice) ----------
const T_DIG = 0.98, T_PIERCE = 2.3, T_GUSH = 2.86, T_TOP = 3.35, T_RICH = 3.58, T_FALL = 4.25, T_LAND = 4.62, T_REFILL = 4.75,
  T_AUTH = 5.04, T_VLAST = 5.46, T_PLOT = 6.24, T_TAKE = 6.66, T_BUILD = 7.36, T_RIBS = 8.12, T_GH = 9.06, T_PUMPON = 9.45, T_PUMP = 9.8, T_QUIET = 10.84, T_HAND = 11.24, T_MASK = 12.56, T_MASK2 = 12.74,
  T_RAW = 13.72, T_NOSELL = 14.82, T_BASE = 15.4, T_ASM = 16.54, T_KUB = 17.62, T_GON = 18.08, T_BENZ = 18.5, T_NPZ = 19.26, T_NPZ2 = 19.62,
  T_SMOKE = 20.86, T_BLACK = 21.74, T_STINK = 22.78, T_PIPE = 23.92, T_MANG = 24.86, T_247 = 25.5, T_SHASH = 26.34, T_GAS = 27.34, T_AZS = 28.14, T_CARS = 28.58, T_MANY = 28.96,
  T_HOSE0 = 30.58, T_HOSE = 31.1, T_FOREST = 32.06, T_HIDE = 32.48, T_GUN = 32.9, T_DUPLO = 33.56, T_CONG = 34.62, T_BUILT = 35.58, T_UNDER = 36.2, T_OILW = 36.9, T_EMP = 37.5;
const stateT = (t) => (DBT ? DBT : t);

// ---------- layout (section plane z = 0, ground y = 0) ----------
const WX = 0.8; // borehole x
const PIT = { x: [0.45, 1.15], y: [-4.1, 0], zd: 1.0 };
const RES = { x: 0.8, y: -5.05, rx: 5.6, ry: 0.95 }; // oil reservoir in the section
const BASE = { x: [-6.0, -2.6], y: [-2.6, -0.3], zd: 2.6 }; // basement
const FLB = BASE.y[0]; // basement floor
const PZ = -0.15; // pump / casing z
const GH = { x: WX, z: -1.24, w: 2.2, L: 2.4, h: 1.9 };
const STILL = V3(-4.8, FLB, -1.0);
const MANG = V3(-3.0, 0, -1.0);
const OAK = V3(10.0, 0, -0.9);
const DISP = V3(4.05, 0, -1.1);
const ROADX = 6.2;
const CARP = V3(12.9, 0, -1.55); // car at the oak
const pitD = (ts) => lerp(0.85, 4.1, smooth(seg(ts, 0.25, T_PIERCE)));
const gTop = (ts) => ts < T_GUSH ? -4.1 : ts < T_TOP ? lerp(-4.1, 5.4, easeOut(seg(ts, T_GUSH, T_TOP))) : ts < T_FALL ? 5.4 + Math.sin((ts - T_TOP) * 9) * 0.12 : lerp(5.4, -4.2, easeIn(seg(ts, T_FALL, 4.78)));
// day/night time-lapse («круглосуточно»)
const nightK = (ts) => ts < T_247 || ts > 26.75 ? 0 : 0.5 - 0.5 * Math.cos(seg(ts, T_247, 26.75) * Math.PI * 4);

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.02 }, sat: { value: 1.12 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [0.0, [1.5, 0.5, 3.0], [0.8, 0.05, -0.5], 46],
  [0.95, [1.5, 0.2, 3.4], [0.8, -0.55, -0.5], 46],
  [2.25, [1.75, -2.6, 4.7], [0.8, -3.45, -0.5], 46],
  [2.86, [1.8, -2.85, 5.1], [0.8, -3.7, -0.5], 48],
  [3.38, [2.7, 5.9, 5.8], [0.9, 5.25, -0.5], 46, 'whip'],
  [4.25, [2.4, 6.1, 5.0], [0.9, 5.4, -0.5], 44],
  [4.85, [3.05, 1.25, 4.6], [2.7, 0.8, -1.3], 44, 'whip'],
  [6.15, [3.0, 1.25, 4.3], [2.75, 0.85, -1.3], 44],
  [6.75, [1.6, 4.4, 9.2], [0.4, 0.2, -2.6], 48],
  [7.25, [1.5, 4.5, 9.4], [0.4, 0.2, -2.6], 48],
  [7.6, [3.4, 1.7, 5.3], [1.1, 0.9, -1.3], 44, 'whip'],
  [9.3, [3.0, 1.75, 5.6], [1.0, 0.95, -1.3], 44],
  [9.62, [1.2, 1.25, 2.5], [0.82, 0.85, -0.7], 40, 'whip'],
  [10.7, [1.1, 1.2, 2.25], [0.82, 0.85, -0.7], 40],
  [11.3, [1.5, -0.6, 6.6], [0.8, -1.3, -0.5], 46],
  [12.45, [1.4, -0.4, 6.3], [0.8, -1.1, -0.5], 46],
  [12.8, [3.6, 1.6, 6.7], [1.2, 1.0, -1.7], 46, 'whip'],
  [13.65, [3.4, 1.6, 6.3], [1.1, 1.0, -1.7], 46],
  [13.95, [1.05, 1.2, 1.45], [0.8, 1.05, -1.0], 38, 'whip'],
  [15.3, [1.0, 1.2, 1.3], [0.8, 1.05, -1.0], 38],
  [15.85, [-3.4, -1.3, 3.6], [-4.1, -1.65, -1.0], 44, 'whip'],
  [17.5, [-3.6, -1.35, 3.3], [-4.15, -1.65, -1.0], 44],
  [18.2, [-3.0, -1.5, 3.0], [-3.8, -1.75, -1.0], 42],
  [19.15, [-3.1, -1.45, 3.1], [-3.9, -1.7, -1.0], 42],
  [19.8, [-2.3, -0.4, 8.6], [-2.4, -1.0, -1.0], 46],
  [20.8, [-2.2, -0.35, 8.3], [-2.4, -1.0, -1.0], 46],
  [21.5, [-2.5, 1.25, 10.2], [-3.4, 1.0, -2.0], 46],
  [23.0, [-2.3, 1.15, 9.6], [-3.3, 0.9, -2.0], 46],
  [23.75, [-3.3, -0.3, 6.4], [-3.85, -0.7, -1.0], 44, 'whip'],
  [24.75, [-3.2, -0.2, 6.6], [-3.75, -0.6, -1.0], 44],
  [25.4, [-1.4, 1.6, 5.4], [-2.8, 0.9, -1.0], 44],
  [26.3, [-1.6, 1.55, 5.0], [-2.85, 0.9, -1.0], 44],
  [26.7, [-2.05, 1.3, 3.5], [-2.75, 0.95, -1.0], 42],
  [27.3, [-2.1, 1.3, 3.3], [-2.75, 0.95, -1.0], 42],
  [27.62, [5.8, 1.4, 4.3], [4.3, 1.0, -1.6], 44, 'whip'],
  [28.55, [6.2, 1.5, 4.5], [4.6, 1.0, -1.9], 44],
  [29.9, [6.4, 7.5, 8.5], [6.2, 0.0, -28.0], 50],
  [30.5, [6.5, 7.8, 8.8], [6.2, 0.0, -30.0], 50],
  [30.85, [-1.0, 0.0, 6.2], [-1.0, -1.1, -0.5], 46, 'whip'],
  [31.2, [-0.6, 0.0, 6.2], [-0.6, -1.1, -0.5], 46],
  [32.3, [9.0, 0.3, 6.4], [9.4, -0.6, -0.5], 46],
  [32.62, [10.2, 1.35, 3.2], [9.9, 1.05, -0.7], 42, 'whip'],
  [33.2, [10.3, 1.35, 3.1], [9.95, 1.05, -0.7], 42],
  [33.7, [11.2, 1.5, 4.6], [11.0, 1.0, -1.0], 44],
  [34.55, [11.3, 1.5, 4.4], [11.0, 1.0, -1.0], 44],
  [34.85, [0.8, -1.4, 10.2], [0.8, -2.2, -0.5], 46, 'whip'],
  [35.5, [0.6, -1.35, 9.9], [0.6, -2.15, -0.5], 46],
  [36.15, [-3.0, -0.6, 9.4], [-3.0, -1.0, -0.5], 46],
  [37.3, [-1.4, -0.1, 16.5], [-1.2, -1.5, -0.5], 48],
  [39.3, [-1.05, 0.55, 7.2], [-1.25, -0.4, -0.5], 46],
  [40.3, [-1.05, 0.6, 6.9], [-1.25, -0.35, -0.5], 46],
];
const whipK = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
function camAt(t) {
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? whipK(u) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const BEATS = [T_PIERCE, T_GUSH, T_RICH, T_LAND, T_TAKE, T_GH, T_MASK2, T_NOSELL, T_KUB, T_NPZ2, T_BLACK, T_MANG, T_SHASH, T_MANY, T_GUN, T_CONG, T_EMP];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xd8e6ee, 60, 320);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- materials ----------
  const tSoil = TX.soil(7), tGrass = TX.grass(8);
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const grassM = new THREE.MeshStandardMaterial({ map: tGrass.map, roughness: 0.9 });
  const depthCol = (x, y) => new THREE.Color().lerpColors(new THREE.Color(0xe8c8a0), new THREE.Color(0x7a4e32), clamp(-y / 7.5));
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.4, colorFn = depthCol) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = colorFn(x, y, z); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g;
  }
  const unitSoil = () => { const m = new THREE.Mesh(boxGeo(0, 1, 0, 1, 0, 1, 0.6, (x, y) => depthCol(0, -2.0 + y * 1.0)), soilM); m.geometry.translate(-0.5, -0.5, -0.5); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
  const setBox = (m, x0, x1, y0, y1, z0, z1) => { const ok = x1 - x0 > 0.003 && y1 - y0 > 0.003 && z1 - z0 > 0.003; m.visible = ok; if (!ok) return; m.scale.set(x1 - x0, y1 - y0, z1 - z0); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5a9ee0) }, hor: { value: new THREE.Color(0xdbe8f0) }, night: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float night; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, mix(vec3(1.0), vec3(0.25,0.3,0.45), night), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.55);
        vec2 sp = floor(vP.xy*260.0 + vP.z*17.0); float st = step(0.996, n(sp)) * smoothstep(0.05, 0.3, vP.y); c += vec3(st) * night * 0.9; gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x7a6040, 0.95); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.4; }
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); sun.position.set(-10, 18, 14); sun.target.position.set(0, -1, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 14, bottom: -12, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); fill.position.set(6, 3, 20); scene.add(fill);
  const frontFill = new THREE.DirectionalLight(0xfff0e0, 0.0); frontFill.position.set(2, 5, 20); scene.add(frontFill);
  const baseL = new THREE.PointLight(0xffd8a0, 0, 7, 1.3); baseL.position.set(-4.0, -0.75, -0.6); scene.add(baseL);
  const fireL = new THREE.PointLight(0xff7a2a, 0, 3.5, 1.5); fireL.position.set(STILL.x, FLB + 0.25, STILL.z + 0.55); scene.add(fireL);
  const coalL = new THREE.PointLight(0xff6a20, 0, 3, 1.5); coalL.position.set(MANG.x, 0.95, MANG.z + 0.3); scene.add(coalL);
  const sirenR = new THREE.PointLight(0xff2020, 0, 6, 1.4), sirenB = new THREE.PointLight(0x2050ff, 0, 6, 1.4); scene.add(sirenR, sirenB);
  const gushL = new THREE.PointLight(0xffe8b0, 0, 6, 1.5); scene.add(gushL);

  // ---------- ground (section at z = 0) ----------
  const G = new THREE.Group(); scene.add(G);
  { const X0 = -40, X1 = 40, Y0 = -12, Y1 = 0, ZB = -16; const holes = [PIT, BASE];
    const xs = [...new Set([X0, X1, ...holes.flatMap((h) => h.x)])].sort((a, b) => a - b), ys = [...new Set([Y0, Y1, ...holes.flatMap((h) => h.y)])].sort((a, b) => a - b);
    const geos = [];
    for (let j = 0; j < ys.length - 1; j++) { let run = null; const my = (ys[j] + ys[j + 1]) / 2;
      const flush = () => { if (run) geos.push(boxGeo(run.x0, run.x1, ys[j], ys[j + 1], ZB, -run.zd)); run = null; };
      for (let i = 0; i < xs.length - 1; i++) { const mx = (xs[i] + xs[i + 1]) / 2; let zd = 0; for (const h of holes) if (mx > h.x[0] && mx < h.x[1] && my > h.y[0] && my < h.y[1]) zd = Math.max(zd, h.zd);
        if (run && run.zd === zd) run.x1 = xs[i + 1]; else { flush(); run = { x0: xs[i], x1: xs[i + 1], zd }; } }
      flush(); }
    const soil = new THREE.Mesh(mergeGeometries(geos), soilM); soil.castShadow = true; soil.receiveShadow = true; G.add(soil); }
  { // grass with a notch over the pit; road strip
    const s = new THREE.Shape(); s.moveTo(-60, 0); s.lineTo(PIT.x[0], 0); s.lineTo(PIT.x[0], PIT.zd); s.lineTo(PIT.x[1], PIT.zd); s.lineTo(PIT.x[1], 0); s.lineTo(60, 0); s.lineTo(60, 70); s.lineTo(-60, 70); s.closePath();
    const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3);
    const m = new THREE.Mesh(g, grassM); m.position.y = 0.003; m.receiveShadow = true; G.add(m);
    const asph = canvasTex(256, 1024, (c, w, h) => { c.fillStyle = '#5a5a5e'; c.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.12})`; c.fillRect(r() * w, r() * h, 2, 2); } c.fillStyle = '#f0e8c8'; for (let y = 0; y < h; y += 128) c.fillRect(w / 2 - 6, y, 12, 64); }, [1, 60]);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 400), new THREE.MeshStandardMaterial({ map: asph, roughness: 0.9 })); road.rotation.x = -Math.PI / 2; road.position.set(ROADX, 0.008, -200.5); road.receiveShadow = true; G.add(road);
    const far = new THREE.Mesh(new THREE.PlaneGeometry(1400, 900), new THREE.MeshStandardMaterial({ color: 0x7fa04a, roughness: 1 })); far.rotation.x = -Math.PI / 2; far.position.set(0, -0.03, -500); G.add(far); }
  // oil reservoir (glossy black lens on the section face) + cap rock
  const resTex = canvasTex(1024, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a2218'); gr.addColorStop(0.35, '#120e0a'); gr.addColorStop(1, '#050404'); c.fillStyle = gr; c.fillRect(0, 0, w, h); const r = rng(12);
    c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const x = 60 + r() * (w - 120), y = 30 + r() * 120, L = 60 + r() * 160; c.strokeStyle = `rgba(255,255,255,${0.12 + r() * 0.2})`; c.lineWidth = 4 + r() * 6; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + L / 2, y - 18 - r() * 20, x + L, y + r() * 10); c.stroke(); }
    for (let i = 0; i < 40; i++) { const x = r() * w, y = 40 + r() * (h - 60), rr = 3 + r() * 12; c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, rr, 0, 7); c.stroke(); c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.arc(x - rr * 0.35, y - rr * 0.35, rr * 0.25, 0, 7); c.fill(); }
    for (let i = 0; i < 6; i++) { c.strokeStyle = 'rgba(120,90,50,0.25)'; c.lineWidth = 10; c.beginPath(); const y = 60 + i * 30; c.moveTo(0, y); for (let x = 0; x <= w; x += 32) c.lineTo(x, y + Math.sin(x * 0.02 + i * 2) * 10); c.stroke(); } });
  const resM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: resTex, roughness: 0.15, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05 });
  const blobShape = (cx, cy, rx, ry, seed, amp = 1) => { const s = new THREE.Shape(); const N = 96; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; const k = 1 + (Math.sin(a * 3 + seed) * 0.06 + Math.sin(a * 7 + seed * 2) * 0.05 + Math.sin(a * 13 + seed * 3) * 0.025) * amp; const x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k * (Math.sin(a) > 0 ? 1 : 1.12); i ? s.lineTo(x, y) : s.moveTo(x, y); } return s; };
  const blob = (cx, cy, rx, ry, seed, depth, mat, z, amp = 1) => { const g = new THREE.ExtrudeGeometry(blobShape(cx, cy, rx, ry, seed, amp), { depth, bevelEnabled: true, bevelThickness: depth, bevelSize: 0.06, bevelSegments: 4, curveSegments: 4 });
    const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - cx + rx * 1.2) / (rx * 2.4), (p.getY(i) - cy + ry * 1.3) / (ry * 2.6)); const m = new THREE.Mesh(g, mat); m.position.z = z; m.receiveShadow = true; return m; };
  const capT = TX.concrete(9, '#6e665c'); const capM = new THREE.MeshStandardMaterial({ map: capT.map, roughness: 0.95, color: 0xb0a898 }); capM.map.repeat.set(3, 1);
  const capRock = blob(RES.x, RES.y + 0.1, RES.rx + 0.5, RES.ry + 0.42, 2, 0.006, capM, -0.008, 2.2); G.add(capRock);
  const reservoir = blob(RES.x, RES.y, RES.rx, RES.ry, 1, 0.012, resM, 0.0, 1.6); G.add(reservoir);
  // stones and roots in the section face
  { const r = rng(21); const stoneM = sm(0x9a8f80, { flatShading: true, roughness: 0.9 }); const rootM = sm(0x6a4428, { roughness: 1 });
    const inHole = (x, y, pad = 0.15) => (x > PIT.x[0] - pad && x < PIT.x[1] + pad && y > PIT.y[0] - pad) || (x > BASE.x[0] - pad && x < BASE.x[1] + pad && y > BASE.y[0] - pad && y < BASE.y[1] + pad) || (((x - RES.x) / (RES.rx + 0.7)) ** 2 + ((y - RES.y) / (RES.ry + 0.6)) ** 2 < 1) || (Math.abs(y + 1.6) < 0.12 && x > -2.6 && x < 10.1) || (Math.abs(y + 1.0) < 0.12 && x > -2.6 && x < 0.5);
    for (let i = 0; i < 300; i++) { const x = -14 + r() * 30, y = -0.15 - Math.pow(r(), 1.2) * 11; if (inHole(x, y)) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.09, 0), stoneM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); }
    for (let i = 0; i < 55; i++) { let x = -12 + r() * 26, y = -0.05; if (inHole(x, -0.4, 0.4) || (x > BASE.x[0] - 0.3 && x < BASE.x[1] + 0.3)) continue; const pts = [V3(x, y, 0.004)]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.3; y -= 0.07 + r() * 0.14; pts.push(V3(x, y, 0.004)); } if (pts.some((p) => inHole(p.x, p.y, 0.05))) continue; const rt = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.01 + r() * 0.01, 5), rootM); rt.scale.z = 0.4; G.add(rt); }
    // strata lines
    for (let k = 0; k < 4; k++) { const y0 = -2.9 - k * 0.55; const pts = []; for (let i = 0; i <= 90; i++) { const x = -16 + i * 0.4; pts.push(V3(x, y0 + Math.sin(x * 0.5 + k) * 0.1, 0.003)); }
      const segs = []; let cur = []; for (const p of pts) { if (inHole(p.x, p.y, 0.05)) { if (cur.length > 1) segs.push(cur); cur = []; } else cur.push(p); } if (cur.length > 1) segs.push(cur);
      for (const s of segs) { const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(s), s.length * 2, 0.014, 4), sm(0x9a6a48, { roughness: 1 })); l.scale.z = 0.3; G.add(l); } }
    // a dinosaur bone next to the oil (it's where oil comes from)
    const bone = new THREE.Group(); const bm = sm(0xf0ead8); cyl(bone, 0.045, 0.045, 0.6, bm, 0, 0, 0, 10).rotation.z = Math.PI / 2; for (const s of [-1, 1]) for (const d of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), bm); b.position.set(s * 0.32, d * 0.045, 0); bone.add(b); } bone.position.set(-6.4, -5.0, 0.0); bone.rotation.z = 0.25; G.add(bone);
    const skull = new THREE.Group(); { const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), bm); s1.scale.set(1.4, 0.9, 0.4); skull.add(s1); const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.06), bm); jaw.position.set(0.18, -0.1, 0); skull.add(jaw); for (let k = 0; k < 4; k++) { const tth = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 5), bm); tth.position.set(0.1 + k * 0.06, -0.06, 0.02); tth.rotation.z = Math.PI; skull.add(tth); } const eye = new THREE.Mesh(new THREE.CircleGeometry(0.035, 10), sm(0x2a1a10)); eye.position.set(0.08, 0.04, 0.07); skull.add(eye); } skull.position.set(7.2, -4.9, 0.02); skull.rotation.z = -0.15; G.add(skull); }
  // grass blades
  const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
  const bladeM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
  const noGrass = (x, z) => (x > PIT.x[0] - 0.08 && x < PIT.x[1] + 0.08 && z > -PIT.zd - 0.08) || (x > ROADX - 1.6 && x < ROADX + 1.6) || (x > GH.x - 1.15 && x < GH.x + 1.15 && z > GH.z - 1.25 && z < GH.z + 1.25) || (x > -6.8 && x < -1.8 && z < -1.5 && z > -5.4);
  { const gr = new THREE.InstancedMesh(bladeG, bladeM, 30000); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(24000); let n = 0; const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44];
    for (let i = 0; i < 90000 && n < 30000; i++) { const x = -14 + r() * 32, z = -0.01 - Math.pow(r(), 1.4) * 14; if (noGrass(x, z)) continue;
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5 + (z > -0.15 ? 0.35 : 0), r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, -0.01, z), q, V3(1, (0.1 + r() * 0.16) * 1.1, 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; }
    gr.count = n; gr.receiveShadow = true; G.add(gr); }
  { const r = rng(5); const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 400); const m4 = new THREE.Matrix4(), col = new THREE.Color(); let nf = 0; const fc = [0xffffff, 0xffe066, 0xc77dff, 0xff6b6b, 0x74c0fc];
    for (let i = 0; i < 500 && nf < 400; i++) { const x = -14 + r() * 30, z = -0.3 - r() * 12; if (noGrass(x, z) || (Math.abs(x - MANG.x) < 1 && z > -1.6)) continue; m4.makeTranslation(x, 0.16 + r() * 0.12, z); fl.setMatrixAt(nf, m4); fl.setColorAt(nf, col.setHex(fc[i % 5])); nf++; } fl.count = nf; G.add(fl); }

  // ---------- yard: dacha house, fences, trees, beds; forest; town ----------
  const house = makeHouse(4.6, 3.6, '#c98c58', '#8a3a2a', 3, { h: 2.6 }); house.position.set(-4.3, 0, -3.4); G.add(house);
  const fences = [makeFence(-9, -9, 4.6, -9, 1.1, 0xd8c8a0), makeFence(4.6, -9, 4.6, -3.6, 1.1, 0xd8c8a0), makeFence(4.6, -1.9, 4.6, -0.15, 1.1, 0xd8c8a0), makeFence(-9, -9, -9, -0.15, 1.1, 0xd8c8a0)]; fences.forEach((f) => G.add(f));
  [[-7.6, -6.5, 4.4, 3], [2.9, -6.8, 4.6, 2], [-1.4, -7.8, 4.0, 4]].forEach(([x, z, h, s]) => { const tr = makeTree(h, s, 0x5a9a3a); tr.position.set(x, 0, z); G.add(tr);
    for (let k = 0; k < 7; k++) { const ap = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), sm(0xe83a2a, { roughness: 0.4 })); ap.position.set(x + (hash(k + s) - 0.5) * 1.6, h * 0.55 + hash(k * 3 + s) * h * 0.25, z + 0.5 + hash(k * 7) * 0.5); G.add(ap); } });
  [[-7.6, -1.1, 0.8, 11], [3.6, -4.8, 0.9, 13], [-1.3, -5.5, 0.8, 12]].forEach(([x, z, s, sd]) => { const b = makeBush(sd, s); b.position.set(x, 0, z); G.add(b); });
  { const bed = makeGardenBed(1.8, 2); bed.position.set(-6.9, 0, -0.75); G.add(bed); }
  // forest on the right, behind the road
  { const r = rng(77); for (let i = 0; i < 40; i++) { const x = 8.2 + r() * 16, z = -1.4 - r() * 16; if (Math.abs(x - OAK.x) < 2.0 && z > -3.5) continue; if (x > CARP.x - 2.6 && z > -3.2) continue; const tr = makeTree(4.5 + r() * 3, 30 + i, [0x3f7a2e, 0x4a8a32, 0x356a28][i % 3]); tr.position.set(x, 0, z); G.add(tr); }
    for (let i = 0; i < 40; i++) { const x = -40 + r() * 34, z = -14 - r() * 18; const tr = makeTree(5 + r() * 3, 90 + i, 0x4a8a32); tr.position.set(x, 0, z); G.add(tr); } }
  const oak = makeOak(5); oak.position.copy(OAK); G.add(oak); const hollowW = oak.userData.hollow.clone().add(OAK);
  { const r = rng(44); const hm = new THREE.MeshStandardMaterial({ color: 0x6f9a52, roughness: 1, flatShading: true });
    for (let i = 0; i < 9; i++) { const h = new THREE.Mesh(new THREE.SphereGeometry(30 + r() * 30, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), hm); h.position.set(-200 + i * 50 + r() * 20, -3, -190 - r() * 60); h.scale.y = 0.25 + r() * 0.15; G.add(h); }
    const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false }); for (let i = 0; i < 10; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 2), cm); bl.position.set(k * 5 - 12 + r() * 3, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } c.position.set(-120 + i * 30 + r() * 10, 70 + r() * 25, -320 - r() * 80); scene.add(c); } }
  G.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.receiveShadow = true; });
  const mergeStatic = (root) => { root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(); const byMat = new Map(); const kill = [];
    root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.material.vertexColors || !o.visible || (o.parent && !o.parent.visible)) return; let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.morphAttributes = {};
      const e = byMat.get(o.material) || { geos: [], cast: false, ro: o.renderOrder }; e.geos.push(g); e.cast = e.cast || o.castShadow; byMat.set(o.material, e); kill.push(o); });
    for (const o of kill) o.parent.remove(o);
    for (const [mat, e] of byMat) { const m = new THREE.Mesh(mergeGeometries(e.geos), mat); m.castShadow = e.cast; m.receiveShadow = true; m.renderOrder = e.ro; root.add(m); } };
  mergeStatic(G);

  // ---------- basement ----------
  const BAS = new THREE.Group(); scene.add(BAS);
  { const ct = TX.concrete(3, '#9a948a'); const wm = new THREE.MeshStandardMaterial({ map: ct.map, roughness: 0.9 }); wm.map.repeat.set(2, 1.2);
    const bw = new THREE.Mesh(new THREE.PlaneGeometry(BASE.x[1] - BASE.x[0], BASE.y[1] - BASE.y[0]), wm); bw.position.set((BASE.x[0] + BASE.x[1]) / 2, (BASE.y[0] + BASE.y[1]) / 2, -BASE.zd + 0.01); bw.receiveShadow = true; BAS.add(bw);
    const pl = TX.planks(4); const fm = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.85 }); fm.map.repeat.set(2, 1);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(BASE.x[1] - BASE.x[0], 0.04, BASE.zd), fm); fl.position.set((BASE.x[0] + BASE.x[1]) / 2, FLB + 0.02, -BASE.zd / 2); fl.receiveShadow = true; BAS.add(fl);
    // ceiling beams, bulb, shelf with jars, old bike wheel
    for (let i = 0; i < 4; i++) box(BAS, 0.12, 0.12, BASE.zd, sm(0x7a5434), BASE.x[0] + 0.5 + i * 0.95, BASE.y[1] - 0.06, -BASE.zd / 2);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c0, toneMapped: false })); bulb.position.set(-4.0, -0.62, -0.9); BAS.add(bulb); cyl(BAS, 0.005, 0.005, 0.26, sm(0x111111), -4.0, -0.45, -0.9, 4);
    const sh = new THREE.Group(); for (const y of [0.3, 0.75, 1.2]) box(sh, 1.2, 0.04, 0.3, sm(0x8a5a32), 0, y, 0); for (const x of [-0.58, 0.58]) box(sh, 0.04, 1.3, 0.3, sm(0x8a5a32), x, 0.65, 0);
    const jc = [0xe83a2a, 0x3ac85a, 0xffc81f, 0xe87a2a]; for (let k = 0; k < 9; k++) { const j = cyl(sh, 0.06, 0.06, 0.16, sm(jc[k % 4], { roughness: 0.3, transparent: true, opacity: 0.85 }), -0.45 + (k % 3) * 0.35 + hash(k) * 0.08, 0.4 + Math.floor(k / 3) * 0.45, 0, 12); cyl(sh, 0.062, 0.062, 0.03, metal(0xd8b040), j.position.x, j.position.y + 0.09, 0, 12); }
    sh.position.set(-5.85 + 0.62, FLB, -BASE.zd + 0.2); shadowAll(sh); BAS.add(sh); }
  const still = makeStill(); still.position.copy(STILL); scene.add(still); const SU = still.userData;
  const cans = [[-3.48, -1.0, 0xd8302a, 'БЕНЗИН'], [-3.15, -1.15, 0xd8302a, 'ПОДПИШИСЬ'], [-3.3, -1.55, 0x2f8a3a, 'БЕНЗИН'], [-2.95, -1.6, 0xd8302a, null]].map(([x, z, c, l], i) => { const j = makeJerry(c, l); j.position.set(x, FLB, z); j.rotation.y = i ? -0.3 + hash(i) * 0.4 : 0; scene.add(j); return j; });
  const drum = makeBarrelOil('НЕФТЬ'); drum.position.set(-5.4, FLB, -1.9); scene.add(drum);

  // ---------- pipes (half-sunk in the section face = cut along) ----------
  const pipeM = new THREE.MeshStandardMaterial({ color: 0x5a6470, roughness: 0.35, metalness: 0.7 });
  const tube = (pts, r, mat, closed = false) => { const path = new THREE.CurvePath(); for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1])); const g = new THREE.TubeGeometry(path, pts.length * 24, r, 12, closed); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m; };
  const casing = tube([V3(WX, -4.15, PZ), V3(WX, 0.05, PZ)], 0.085, pipeM); scene.add(casing);
  const cJoint = []; for (let y = -3.6; y < 0; y += 0.9) { const j = cyl(scene, 0.105, 0.105, 0.06, pipeM, WX, y, PZ, 16); cJoint.push(j); }
  const oilPipeP = [V3(WX, -1.0, PZ), V3(0.5, -1.0, PZ), V3(0.45, -1.0, 0.0), V3(-2.6, -1.0, 0.0), V3(-2.8, -1.0, -0.95), V3(STILL.x, -1.0, -0.95), V3(STILL.x, -1.25, -0.95)];
  const oilPipe = tube(oilPipeP, 0.06, pipeM); scene.add(oilPipe);
  const flueP = [V3(STILL.x - 0.3, FLB + 0.42, STILL.z), V3(STILL.x - 0.3, -0.55, STILL.z), V3(MANG.x, -0.55, STILL.z), V3(MANG.x, 0.5, MANG.z)];
  const flue = tube(flueP, 0.07, new THREE.MeshStandardMaterial({ color: 0x3a3a3e, roughness: 0.5, metalness: 0.6 })); scene.add(flue); const flueN = flue.geometry.index.count;
  const hoseP = [V3(-3.25, FLB + 0.48, -1.15), V3(-2.9, FLB + 0.6, -0.4), V3(-2.62, -1.6, 0.0), V3(OAK.x - 0.12, -1.6, 0.0), V3(OAK.x, -1.48, 0.0), V3(OAK.x, -0.06, 0.0), V3(OAK.x, 0.03, -0.38)];
  const hoseM = new THREE.MeshStandardMaterial({ color: 0xffc81f, roughness: 0.45 }); const hose = tube(hoseP, 0.045, hoseM); scene.add(hose); const hoseN = hose.geometry.index.count;
  const pathLen = (P) => { let L = 0; for (let i = 0; i < P.length - 1; i++) L += P[i].distanceTo(P[i + 1]); return L; };
  const pathAt = (P, s) => { for (let i = 0; i < P.length - 1; i++) { const l = P[i].distanceTo(P[i + 1]); if (s <= l) return P[i].clone().lerp(P[i + 1], s / l); s -= l; } return P[P.length - 1].clone(); };

  // ---------- pit fills ----------
  const pitFill = unitSoil(), pitBack = unitSoil();
  const puddle = new THREE.Mesh(new THREE.ShapeGeometry(blobShape(0, 0, 1, 1, 4, 2.5)), sm(0x0c0a08, { roughness: 0.1, metalness: 0.2 })); puddle.rotation.x = -Math.PI / 2; puddle.position.set(WX + 0.5, 0.012, -0.9); scene.add(puddle);
  const puddleM = puddle.material; const splats = []; { const r = rng(8); for (let i = 0; i < 14; i++) { const s = new THREE.Mesh(new THREE.ShapeGeometry(blobShape(0, 0, 0.06 + r() * 0.14, 0.06 + r() * 0.12, i, 2)), puddleM); s.rotation.x = -Math.PI / 2; s.position.set(WX - 2.5 + r() * 5.5, 0.013 + i * 0.0003, -0.3 - r() * 3.5); scene.add(s); splats.push(s); } }

  // ---------- gusher ----------
  const gU = { time: { value: 0 } };
  const gushM = new THREE.MeshPhysicalMaterial({ color: 0x0c0a09, roughness: 0.15, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08 });
  gushM.onBeforeCompile = (sh) => { sh.uniforms.time = gU.time; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;').replace('#include <begin_vertex>', `#include <begin_vertex>
    vec4 wq = modelMatrix * vec4(position, 1.0); float ang = atan(position.z, position.x);
    float wv = sin(wq.y * 5.0 - time * 18.0 + ang * 3.0) * 0.09 + sin(wq.y * 11.0 - time * 27.0 - ang * 2.0) * 0.05 + sin(wq.y * 2.1 - time * 7.0) * 0.06;
    transformed.xz *= 1.0 + wv;`); };
  const gushG = new THREE.CylinderGeometry(0.27, 0.32, 1, 28, 60, true); gushG.translate(0, 0.5, 0);
  const gush = new THREE.Mesh(gushG, gushM); gush.position.set(WX, -4.1, -0.5); gush.castShadow = true; scene.add(gush);
  const gushCap = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 14), gushM); gushCap.scale.y = 0.5; scene.add(gushCap);
  const NB = 160; const blobs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), gushM, NB); blobs.frustumCulled = false; blobs.castShadow = true; scene.add(blobs);
  const BD = []; { const r = rng(99); for (let i = 0; i < NB; i++) BD.push({ a: r() * 6.28, v: 0.8 + r() * 2.4, up: 1.5 + r() * 3.5, ph: r(), s: 0.04 + r() * 0.09, fall: r() < 0.45 }); }
  // banknotes
  const NC = 70; const cashM = new THREE.MeshStandardMaterial({ map: cashTex(), side: THREE.DoubleSide, roughness: 0.7 }); const cash = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.26, 0.13), cashM, NC); cash.frustumCulled = false; cash.castShadow = true; scene.add(cash);
  const CD = []; { const r = rng(55); for (let i = 0; i < NC; i++) CD.push({ x: (r() - 0.5) * 5, z: (r() - 0.5) * 3, y0: 0.4 + r() * 3, t0: r() * 0.8, sp: 0.6 + r() * 0.6, ph: r() * 6, rot: r() * 6 }); }

  // ---------- greenhouse + pump ----------
  const gh = makeGreenhouse(GH.w, GH.L, GH.h); gh.position.set(GH.x, 0, GH.z); scene.add(gh); const GHU = gh.userData;
  const beds = [-1, 1].map((s, i) => { const b = makeGardenBed(1.5, 5 + i * 2); b.rotation.y = Math.PI / 2; b.position.set(GH.x + s * 0.72, 0, GH.z - 0.32); b.scale.set(1, 1, 0.75); scene.add(b); return b; });
  const pump = makePump(); pump.position.set(WX, 0.04, PZ); pump.rotation.y = -Math.PI / 2; scene.add(pump); const PU = pump.userData;
  const tub = makeBarrelOil(null); tub.scale.set(0.95, 0.5, 0.95); tub.position.set(WX + 0.55, 0, PZ - 0.12); scene.add(tub);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 1, 10), gushM); scene.add(stream);
  const sign = makeSign('ИЗЪЯТО'); sign.position.set(-0.4, 0, -1.6); scene.add(sign);
  const mangal = makeMangal(); mangal.position.copy(MANG); scene.add(mangal); const MU = mangal.userData;
  const disp = makeDispenser(); disp.position.copy(DISP); disp.rotation.y = -0.35; scene.add(disp);
  const nozzle = makeNozzle(); scene.add(nozzle); const nozHose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(0, -0.1, 0), V3(0, -0.2, 0)]), 20, 0.02, 8), sm(0x1a1a1a)); scene.add(nozHose);

  // ---------- cars: queue on the road + one at the oak ----------
  const QUEUE = new THREE.Group(); scene.add(QUEUE);
  { const cols = [0xe8302a, 0x3a7ac8, 0xf2f2f2, 0x2a2a2a, 0xffc81f, 0x3ac85a, 0x9a9aa8, 0xe87a2a]; const pm = cols.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.3 }));
    const gm = new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.1, metalness: 0.5 }); const tm = sm(0x1a1a1a, { roughness: 0.9 }); const lm = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffe9a0, emissiveIntensity: 0.6 });
    for (let i = 0; i < 34; i++) { const c = new THREE.Group(); const m = pm[(i * 5 + 3) % 8];
      if (i < 3) { const car = makeCar(cols[(i * 5 + 3) % 8]); car.group.rotation.y = -Math.PI / 2; car.group.position.set(ROADX + (hash(i) - 0.5) * 0.25, 0, -2.6 - i * 5.0); QUEUE.add(car.group); continue; }
      box(c, 3.8, 0.6, 1.7, m, 0, 0.66, 0, 0.2); box(c, 2.0, 0.55, 1.5, m, -0.25, 1.2, 0, 0.15); box(c, 2.05, 0.4, 1.52, gm, -0.25, 1.18, 0, 0.1);
      for (const x of [1.15, -1.15]) for (const z of [-0.78, 0.78]) { const w = cyl(c, 0.34, 0.34, 0.22, tm, x, 0.34, z, 14); w.rotation.x = Math.PI / 2; }
      for (const z of [-0.55, 0.55]) box(c, 0.05, 0.14, 0.3, lm, 1.9, 0.75, z);
      c.rotation.y = -Math.PI / 2; c.position.set(ROADX + (hash(i) - 0.5) * 0.3, 0, -2.6 - i * 5.0 - hash(i * 3) * 0.6); QUEUE.add(c); }
    QUEUE.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); }
  const car = makeCar(0x3a7ac8); car.group.rotation.y = Math.PI; scene.add(car.group);

  // ---------- particles ----------
  const pT = puffTex(); const mkPuff = (col, op) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: pT, color: col, transparent: true, opacity: op, depthWrite: false })); p.visible = false; scene.add(p); return p; };
  const puffs = []; for (let i = 0; i < 110; i++) puffs.push(mkPuff(0xffffff, 0.8));
  const clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.06, 0), sm(0x7a5434, { roughness: 1, flatShading: true }), 70); clods.frustumCulled = false; clods.castShadow = true; scene.add(clods);
  const drips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshPhysicalMaterial({ color: 0xffd040, roughness: 0.05, transparent: true, opacity: 0.9, clearcoat: 1, emissive: 0x6a4a00, emissiveIntensity: 0.3 }), 20); drips.frustumCulled = false; scene.add(drips);
  const confM = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); const NCF = 140; const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.1), confM, NCF); conf.frustumCulled = false; scene.add(conf);
  { const cc = [0xff4a4a, 0xffd21f, 0x4ad0ff, 0x7aff6a, 0xff7ae0, 0xffffff]; const col = new THREE.Color(); for (let i = 0; i < NCF; i++) conf.setColorAt(i, col.setHex(cc[i % 6])); }
  const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false }), 24); sparks.frustumCulled = false; scene.add(sparks);

  // ---------- characters ----------
  const hero = frogify(new Char3D({ smooth: true, skin: '#4cbf34', coat: '#f5b52e', pants: '#1e9b93', shoes: '#f2efe6', sole: '#f2efe6', coatLen: 0, hair: '#4cbf34', cuff: '#e9a51f' })); scene.add(hero.group); hero.group.scale.setScalar(0.75);
  const insp = new Char3D({ smooth: true, coat: '#2c4270', pants: '#26385e', shoes: '#1a1a1a', sole: '#111111', hat: 'peaked', hatColor: '#2c4270', coatLen: 0.22, buttons: '#d8b040', cuff: '#2c4270', skin: '#efbf98', hair: '#4a3a2a', mustache: '#4a3a2a' }); scene.add(insp.group); insp.group.scale.setScalar(0.8);
  { box(insp.hips, 0.5, 0.06, 0.36, sm(0x1a1a1a), 0, 0.06, 0, 0.02); for (const s of [-1, 1]) box(insp.spine, 0.14, 0.04, 0.24, sm(0xd8b040, { metalness: 0.6, roughness: 0.3 }), s * 0.25, 0.66, 0, 0.01); }
  const driver = new Char3D({ smooth: true, coat: '#c83a2a', pants: '#3a5a9a', shoes: '#4a2f1f', sole: '#2a1d14', hat: 'flatcap', hatColor: '#5a5a5a', coatLen: 0, skin: '#f2c49b', hair: '#3a2a1a', stubble: true }); scene.add(driver.group); driver.group.scale.setScalar(0.78);
  const people = [hero, insp, driver];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial || o.material.isMeshBasicMaterial) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = m === hero.frog.headMat ? 3.0 : 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); };
  const shovel = makeShovel(); holdIn(shovel, hero, 0, 0.3); shovel.scale.setScalar(1.3);
  const hammer = makeHammer(); holdIn(hammer, hero, 0, Math.PI / 2 + 0.3); hammer.scale.setScalar(1.3);
  const wrench = makeWrench(); holdIn(wrench, hero, 0, Math.PI / 2); wrench.scale.setScalar(1.3);
  const jar = makeJar(); hero.hands[0].add(jar); jar.position.set(0, -0.2, 0.04); jar.scale.setScalar(1.25);
  const heroSkewer = makeSkewer(); holdIn(heroSkewer, hero, 0, Math.PI / 2 + 0.6); heroSkewer.scale.setScalar(1.3);
  const heroNoz = makeNozzle(); hero.hands[0].add(heroNoz); heroNoz.position.set(0, -0.1, 0.04); heroNoz.rotation.set(0, 0, Math.PI); heroNoz.scale.setScalar(1.3);
  const crown = makeCrown(); hero.frog.F.add(crown); crown.position.set(0, 0.47, -0.08); crown.scale.setScalar(1.5);
  const binoc = makeBinoculars(); insp.hands[0].add(binoc); binoc.position.set(0.04, -0.08, 0.06);
  const paper = makePaper(); insp.hands[1].add(paper); paper.position.set(0, -0.14, 0.05); paper.rotation.x = -0.4;
  const inspSkewer = makeSkewer(); holdIn(inspSkewer, insp, 1, Math.PI / 2 + 0.7); inspSkewer.scale.setScalar(1.25);
  const drvNoz = makeNozzle(); driver.hands[0].add(drvNoz); drvNoz.position.set(0, -0.1, 0.04); drvNoz.rotation.set(0, 0, Math.PI); drvNoz.scale.setScalar(1.3);
  // the oak nozzle (hidden in the hollow)
  const tNoz = makeNozzle(); tNoz.scale.setScalar(1.3); scene.add(tNoz);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.8; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.28, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new OilHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const blink = (t, ph = 0) => ((t + ph) % 3.1) < 0.11;
  const tv = new THREE.Vector3(), hp = new THREE.Vector3(0, -0.05, 0);
  // reach: solve [fwd, out, elbow] so the fist touches a world target (coordinate descent)
  function reach(ch, i, target, p0 = [1.0, 0.15, 0.6]) {
    const s = i ? 1 : -1; let [f, o, e] = p0; const A = ch.arms[i], E = ch.elbows[i], Hd = ch.hands[i];
    const set = () => { A.rotation.set(-f, 0, s * o, 'ZXY'); E.rotation.set(-e, 0, 0); };
    const err = () => { set(); A.updateMatrixWorld(true); tv.copy(hp); Hd.localToWorld(tv); return tv.distanceToSquared(target); };
    ch.group.updateMatrixWorld(true); let best = err(), st = 0.35;
    for (let it = 0; it < 60 && st > 0.004; it++) { let imp = false;
      for (let k = 0; k < 3; k++) for (const d of [st, -st]) { const sv = [f, o, e]; if (k === 0) f += d; else if (k === 1) o = clamp(o + d, -0.35, 1.6); else e = clamp(e + d, 0, 2.7); const v = err(); if (v < best - 1e-9) { best = v; imp = true; } else [f, o, e] = sv; }
      if (!imp) st *= 0.5; }
    set(); ch.group.updateMatrixWorld(true); return Math.sqrt(best);
  }
  const wpos = (o, v = V3()) => { o.updateMatrixWorld(true); return o.getWorldPosition(v); };

  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile' }; let blinkOK = true; hero.group.visible = true; hero.group.scale.set(0.75, 0.75, 0.75);
    for (const o of [shovel, hammer, wrench, jar, heroSkewer, heroNoz, crown]) o.visible = false;
    const IK = []; // [hand, target, p0]
    if (ts < T_GUSH) { // digging down the pit
      const y = -pitD(ts); place(hero, WX, y, -0.5, 0.15); shovel.visible = true; const sp = ts < T_DIG ? 11 : 15; const sw = Math.sin(ts * sp);
      p = { spine: [0.42 + sw * 0.14, 0, 0], armR: [0.95 + sw * 0.4, 0.15, 0], elbowR: 0.45, armL: [0.75 + sw * 0.4, -0.05, 0], elbowL: 0.7, kneeR: 0.5, kneeL: 0.5, hipY: -0.1, legR: [0.35, 0.08], legL: [0.45, 0.08], head: [-0.25, 0, 0] }; f = { eyes: 'half', mouth: 'grin' };
      if (ts > T_PIERCE) { const k = seg(ts, T_PIERCE, T_PIERCE + 0.15); p = { spine: [0.15, 0, 0], armR: [1.2, 0.2, 0], elbowR: 0.5, armL: [1.0, 0.0, 0], elbowL: 0.7, kneeR: 0.2, kneeL: 0.2, head: [0.25 - k * 0.5, Math.sin(ts * 30) * 0.1 * k, 0] }; f = { eyes: 'wide', mouth: 'o', look: [0, -0.6] }; blinkOK = false; }
    } else if (ts < T_LAND) { // riding the gusher
      const top = gTop(ts); blinkOK = false;
      if (ts < T_FALL) { place(hero, WX, Math.max(-4.1, top + 0.02), -0.5, Math.sin(ts * 3) * 0.2); const b = Math.sin(ts * 9);
        p = { armR: [2.9 + b * 0.1, 0.5, 0], elbowR: 0.25, armL: [2.9 - b * 0.1, 0.5, 0], elbowL: 0.25, legR: [0.25, 0.25], legL: [-0.1, 0.25], kneeR: 0.5, kneeL: 0.3, spine: [-0.08, 0, b * 0.05], head: [-0.15, 0, b * 0.08] };
        f = ts < T_TOP ? { eyes: 'wide', mouth: 'scream' } : ts < 3.52 ? { eyes: 'wide', mouth: 'grin' } : { eyes: 'dollar', mouth: 'grin' }; if (ts > T_RICH + 0.1) { p.armR = [2.6, 0.9, 0]; p.elbowR = 0.9 + b * 0.3; p.armL = [2.6, 0.9, 0]; p.elbowL = 0.9 - b * 0.3; } }
      else { const u = seg(ts, T_FALL, T_LAND); place(hero, lerp(WX, 1.95, u), lerp(5.4, 0, easeIn(u)), lerp(-0.5, -0.6, u), lerp(0, -0.3, u)); p = { armR: [2.8, 0.6, 0], elbowR: 0.3, armL: [2.8, 0.6, 0], elbowL: 0.3, legR: [0.4, 0.15], legL: [0.1, 0.15], kneeR: 0.6, kneeL: 0.4 }; f = { eyes: 'wide', mouth: 'scream' }; }
    } else if (ts < T_BUILD) { // landed; the authorities spot the oil
      place(hero, 1.95, 0, -0.6, -0.3); const sq = ts < T_LAND + 0.35 ? wobble(ts, T_LAND, 3, 6) : 0; hero.group.scale.set(0.75 * (1 + sq * 0.12), 0.75 * (1 - sq * 0.15), 0.75 * (1 + sq * 0.12));
      p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], kneeR: Math.max(0, sq) * 0.8, kneeL: Math.max(0, sq) * 0.8, hipY: -Math.max(0, sq) * 0.15 }; f = { eyes: 'dollar', mouth: 'grin' };
      if (ts > 4.95) { p = { armR: [0.3, 0.25, 0], armL: [0.3, 0.25, 0], head: [0, 0.55, 0] }; f = { eyes: 'open', mouth: 'smile', look: [0.8, 0] }; }
      if (ts > T_AUTH + 0.1) { const sh = Math.sin(ts * 40) * 0.015; p = { armR: [0.7, 0.5, 0.2], elbowR: 1.9, armL: [0.7, 0.5, 0.2], elbowL: 1.9, spine: [0.08, 0, sh], head: [0, 0.45, sh], kneeR: 0.15, kneeL: 0.15 }; f = { eyes: 'wide', mouth: 'o', look: [0.9, 0.1] }; blinkOK = false; }
      if (ts > T_TAKE) { const sh = Math.sin(ts * 50) * 0.02; p = { armR: [0.4, 1.0, 0], elbowR: 1.3, armL: [0.4, 1.0, 0], elbowL: 1.3, spine: [-0.1, 0, sh], head: [-0.15, 0.1, sh] }; f = { eyes: 'wide', mouth: 'scream' }; }
    } else if (ts < 9.4) { // hammering the greenhouse together
      place(hero, 2.25, 0, -0.45, -0.95); hammer.visible = true; const sw = Math.sin(ts * 13); p = { armR: [1.7 + sw * 0.55, 0.15, 0], elbowR: 0.8 - sw * 0.4, armL: [0.6, 0.15, 0], elbowL: 0.6, spine: [0.3, 0, 0], kneeR: 0.3, kneeL: 0.3, hipY: -0.05, head: [0.2, 0, 0] }; f = { eyes: 'half', mouth: 'grin' };
      if (ts > 9.12) { p = { armR: [0.4, 0.5, 0], elbowR: 1.5, armL: [0.4, 0.5, 0], elbowL: 1.5, head: [-0.1, 0.4, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_RAW) { // pumping behind the pump
      place(hero, WX, 0, -1.14, 0); pump.updateMatrixWorld(true); const g = PU.pivot.localToWorld(V3(-0.6, 0, 0)); IK.push([0, g.clone().add(V3(-0.06, 0, 0)), [1.0, 0.1, 0.9]], [1, g.clone().add(V3(0.06, 0, 0)), [1.0, 0.1, 0.9]]);
      const lv = PU.pivot.rotation.z; p = { spine: [0.12 + lv * 0.25, 0, 0], kneeR: 0.12 - lv * 0.3, kneeL: 0.12 - lv * 0.3, hipY: lv * 0.05, head: [-0.05, 0, 0] }; f = { eyes: 'half', mouth: 'smile' };
      if (ts > T_QUIET && ts < T_HAND) f = { eyes: 'half', mouth: 'o' };
      if (ts > T_MASK - 0.1) { IK.length = 0; const k = smooth(seg(ts, T_MASK - 0.1, T_MASK + 0.2)); p = { armR: [2.7 * k, 0.4, 0], elbowR: 0.4 + Math.sin(ts * 12) * 0.3, armL: [0.25, 0.15, 0], head: [0, 0.3, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_BASE + 0.4) { // the jar of crude
      place(hero, WX, 0, -1.14, 0); jar.visible = true; p = { armR: [1.25, 0.12, -0.2], elbowR: 0.9, armL: [0.3, 0.2, 0], head: [0.05, 0, 0] }; f = { eyes: 'open', mouth: 'grin' };
      if (ts > 14.55) { p = { armR: [0.75, 0.2, 0], elbowR: 1.2, armL: [0.3, 0.3, 0], head: [0.2, 0, 0.1], spine: [0.08, 0, 0] }; f = { eyes: 'half', mouth: 'frown' }; }
    } else if (ts < T_SMOKE) { // the basement refinery
      place(hero, -3.0, FLB + 0.04, -0.55, -0.8); wrench.visible = ts < T_GON; const sw = Math.sin(ts * 11);
      p = { armR: [1.35 + sw * 0.3, 0.1, 0], elbowR: 0.9 - sw * 0.2, armL: [0.9, 0.1, 0], elbowL: 0.8, spine: [0.25, 0, 0], kneeR: 0.35, kneeL: 0.35, hipY: -0.06, head: [0.1, 0, 0] }; f = { eyes: 'half', mouth: 'grin' };
      if (ts > T_GON) { hero.group.rotation.y = -0.2; p = { armR: [0.35, 0.3, 0], armL: [0.35, 0.3, 0], head: [0.15, -0.5, 0] }; f = { eyes: 'wide', mouth: 'o', look: [-0.8, -0.3] }; }
      if (ts > T_NPZ) { hero.group.rotation.y = 0; const b = Math.sin(ts * 8) * 0.15; p = { armR: [0.5 + b, 0.3, 0], elbowR: 2.0, armL: [0.5 - b, 0.3, 0], elbowL: 2.0, head: [0, 0, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_MANG) { // black smoke → choking; then lays the flue
      place(hero, -3.2, FLB + 0.04, -0.45, -0.3); const c = Math.sin(ts * 14); p = { armR: [1.3, 0.2, 0], elbowR: 2.2, armL: [0.6, 0.3, 0], elbowL: 1.2, spine: [0.3 + c * 0.08, 0, 0], head: [0.2 + c * 0.1, 0, 0] }; f = { eyes: 'squeeze', mouth: 'cough' }; blinkOK = false;
      if (ts > T_PIPE - 0.2) { place(hero, -3.6, FLB + 0.04, -0.5, -0.5); wrench.visible = true; const sw = Math.sin(ts * 12); p = { armR: [2.5 + sw * 0.2, 0.2, 0], elbowR: 0.6, armL: [2.3, -0.1, 0], elbowL: 0.6, head: [-0.45, 0, 0] }; f = { eyes: 'half', mouth: 'grin' }; }
    } else if (ts < T_GAS + 0.3) { // grilling 24/7
      place(hero, -2.15, 0, -0.85, -0.85); heroSkewer.visible = true; const tw = Math.sin(ts * 6); p = { armR: [1.15, 0.1, tw * 0.4], elbowR: 0.7, armL: [0.7, 0.3, 0], elbowL: 1.0, spine: [0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' };
      if (nightK(ts) > 0.5) f = { eyes: 'half', mouth: 'smile' };
    } else if (ts < T_HOSE0 + 0.3) { // at the dispenser
      place(hero, 3.45, 0, -0.75, 0.5); p = { armR: [0.4, 0.3, 0], armL: [0.4, 0.3, 0], head: [0, -0.4, 0] }; f = { eyes: 'open', mouth: 'smile', look: [-0.5, 0] };
      if (ts > T_MANY) { const sh = Math.sin(ts * 45) * 0.015; p = { armR: [0.6, 0.6, 0], elbowR: 2.2, armL: [0.6, 0.6, 0], elbowL: 2.2, spine: [0.05, 0, sh], head: [-0.25, -0.5, sh] }; f = { eyes: 'wide', mouth: 'scream', look: [-0.3, 0.3] }; blinkOK = false; }
    } else if (ts < T_CONG) { // hides the nozzle in the oak hollow
      place(hero, OAK.x - 0.72, 0, -0.35, 0.75); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0] }; f = { eyes: 'half', mouth: 'smirk' };
      if (ts < T_DUPLO) { heroNoz.visible = ts < T_DUPLO - 0.15; const k = smooth(seg(ts, T_HIDE - 0.2, T_GUN)); IK.push([0, V3(lerp(OAK.x - 0.5, hollowW.x - 0.05, k), lerp(0.75, hollowW.y, k), lerp(-0.1, hollowW.z + 0.05, k)), [1.0, 0.2, 0.8]]); }
      else { const k = smooth(seg(ts, T_DUPLO, T_DUPLO + 0.3)); p = { armR: [0.4, 0.3, 0], elbowR: 1.4, armL: [2.0 * k, 0.4, 0], elbowL: 1.0, head: [0, -0.3, 0.1] }; f = { eyes: 'open', mouth: 'smirk', look: [0.3, 0] };
        if (ts > 33.75) { place(hero, OAK.x - 1.05, 0, -0.3, 0.5); p = { armR: [0.45, 0.28, 0], elbowR: 2.0, armL: [0.45, 0.28, 0], elbowL: 2.0, head: [0, 0.3, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; } }
    } else { // finale: the oil empire
      place(hero, -1.15, 0, -0.55, 0.1); crown.visible = ts > T_EMP - 0.05; const k = easeOutBack(seg(ts, T_EMP - 0.05, T_EMP + 0.25), 2.5); crown.scale.setScalar(1.5 * Math.max(0.01, k)); crown.position.y = 0.47 + (1 - clamp(k)) * 0.5;
      p = { armR: [0.45, 0.28, 0], elbowR: 2.0, armL: [2.8, 0.45, 0], elbowL: 0.5 + Math.sin(ts * 11) * 0.35, head: [0, 0, 0.08] }; f = { eyes: 'open', mouth: 'smile' };
      if (ts > T_EMP) { const b = Math.sin(ts * 7); p = { armR: [2.7, 0.7, 0], elbowR: 0.5 + b * 0.2, armL: [2.7, 0.7, 0], elbowL: 0.5 - b * 0.2, spine: [-0.06, 0, 0], head: [-0.1, 0, b * 0.05], hipY: Math.abs(b) * 0.02 }; f = { eyes: ts > 38.6 ? 'happy' : 'dollar', mouth: 'grin' }; }
    }
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' };
    hero.pose(p); for (const [i, tg, p0] of IK) reach(hero, i, tg, p0); hero.setFace(f);
  }

  function inspUpdate(t, ts) {
    let inspIK = false; let p = { armR: [0.12, 0.1, 0], armL: [0.12, 0.1, 0] }, f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; insp.group.visible = true; binoc.visible = false; paper.visible = false; inspSkewer.visible = false; insp.group.rotation.set(0, 0, 0);
    const walkTo = (a, b, t0, t1, ry1) => { const u = seg(ts, t0, t1); const pos = a.clone().lerp(b, u); const mv = ts > t0 && ts < t1; place(insp, pos.x, 0, pos.z, mv ? Math.atan2(b.x - a.x, b.z - a.z) : ry1); if (mv) p = walkPose(ts * 9, 0.45); return mv; };
    if (ts > 4.7 && ts < T_BUILD) {
      if (!walkTo(V3(6.5, 0, -2.5), V3(3.75, 0, -2.35), 4.6, 5.0, -1.25)) { binoc.visible = ts < T_VLAST + 0.2; p = { armR: [1.2, 0.3, 0], elbowR: 2.4, armL: [1.2, 0.3, 0], elbowL: 2.4, head: [0.05, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; if (binoc.visible) inspIK = true;
        if (ts > T_VLAST + 0.2) { paper.visible = true; p = { armR: [1.6, 0.1, 0], elbowR: 0.05, armL: [0.8, 0.1, 0], elbowL: 1.4, spine: [0.08, 0, 0], head: [0.1, 0, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
        if (ts > T_TAKE) { p.armR = [1.75, 0.15, 0]; p.elbowR = 0.0; f = { eyes: 'open', mouth: 'open', brow: 'angry' }; } } }
    else if (ts > 12.3 && ts < 13.75) { // strolls past the greenhouse: nothing suspicious
      if (!walkTo(V3(4.4, 0, -3.15), V3(1.4, 0, -3.15), 12.3, 13.05, -0.2)) { p = { armR: [1.35, 0.35, 0], elbowR: 1.45, armL: [0.2, 0.15, 0], head: [0, -0.2, 0.1] }; f = { eyes: 'happy', mouth: 'smile' }; }
      else { insp.head.rotation.y = 0; p.head = [0, -0.6, 0]; f = { eyes: 'open', mouth: 'flat', brow: 'flat' }; } }
    else if (ts > 21.9 && ts < T_PIPE) { // sniffs the smoke
      place(insp, -1.55, 0, -2.4, -0.5); p = { armR: [1.9, 0.1, 0], elbowR: 2.4, armL: [0.3, 0.2, 0], spine: [-0.08, 0, 0], head: [-0.2, 0, 0] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; if (ts < T_STINK - 0.1) { p = { armR: [0.2, 0.1, 0], armL: [0.2, 0.1, 0], head: [-0.25, -0.3, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; } }
    else if (ts > 25.9 && ts < T_GAS + 0.3) { // eats shashlik
      place(insp, -3.95, 0, -0.7, 0.75); inspSkewer.visible = true; const ch = Math.sin(ts * 14); p = { armL: [1.7 + ch * 0.05, 0.1, 0], elbowL: 1.75, armR: [0.35, 0.3, 0], head: [0, 0, 0] }; f = { eyes: 'happy', mouth: ch > 0 ? 'o' : 'flat', brow: null }; }
    else if (ts > T_MANY && ts < T_HOSE0 + 0.3) { // sees the traffic jam
      place(insp, 3.2, 0, -2.8, 0.6); p = { armR: [0.5, 0.6, 0], elbowR: 1.6, armL: [0.5, 0.6, 0], elbowL: 1.6, head: [-0.1, -0.5, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
    else if (ts > T_UNDER) { // finale: clueless, eating
      place(insp, -3.9, 0, -0.75, 0.6); inspSkewer.visible = true; const ch = Math.sin(ts * 14); p = { armL: [1.7, 0.1, 0], elbowL: 1.75, armR: [0.35, 0.3, 0] }; f = { eyes: 'happy', mouth: ch > 0 ? 'o' : 'flat', brow: null }; }
    else insp.group.visible = false;
    if (f.eyes === 'open' && blink(t, 1.3)) f = { ...f, eyes: 'closed' };
    insp.pose(p); if (inspIK) { insp.group.updateMatrixWorld(true); for (const i of [0, 1]) reach(insp, i, insp.head.localToWorld(V3(i ? 0.07 : -0.07, 0.22, 0.42)), [1.4, 0.3, 2.2]); binoc.position.set(0.07, -0.06, 0.03); } insp.setFace(f);
  }
  function driverUpdate(t, ts) {
    driver.group.visible = ts > 33.4 && ts < T_CONG; drvNoz.visible = false; if (!driver.group.visible) return;
    place(driver, CARP.x - 2.05, 0, -0.25, -1.0); let p = { armR: [0.2, 0.1, 0], armL: [0.2, 0.1, 0] }, f = { eyes: 'open', mouth: 'smile' };
    const IK = [];
    if (ts > 33.7) { const k = smooth(seg(ts, 33.7, 34.0)); if (ts < 34.05) IK.push([0, V3(lerp(CARP.x - 2.2, hollowW.x + 0.05, k), lerp(0.8, hollowW.y, k), hollowW.z + 0.08), [1.1, 0.1, 0.6]]);
      else { drvNoz.visible = true; p = { armR: [1.4, 0.3, 0], elbowR: 0.4, armL: [0.3, 0.2, 0], head: [0, 0.3, 0] }; f = { eyes: 'happy', mouth: 'grin' }; } }
    driver.pose(p); for (const [i, tg, p0] of IK) reach(driver, i, tg, p0); driver.setFace(f);
  }

  return {
    render(t) {
      const ts = stateT(t); gU.time.value = t;
      const [, cpos] = camAt(t); const underground = cpos[1] < 0.0;
      const nk = nightK(ts);
      // ---- sky + lights ----
      skyMat.uniforms.top.value.setHex(0x5a9ee0).lerp(new THREE.Color(0x0a1430), nk); skyMat.uniforms.hor.value.setHex(0xdbe8f0).lerp(new THREE.Color(0x24345a), nk); skyMat.uniforms.night.value = nk; scene.fog.color.copy(skyMat.uniforms.hor.value);
      sun.intensity = lerp(2.5, 0.25, nk); sun.color.setHex(0xfff0d8).lerp(new THREE.Color(0x8aa8ff), nk); hemi.intensity = lerp(0.95, 0.3, nk);
      { const a = ts > T_247 && ts < 26.75 ? seg(ts, T_247, 26.75) * Math.PI * 4 : 0; sun.position.set(-10 * Math.cos(a), 18 * Math.cos(a * 0.5) ** 2 + 4, 14); }
      frontFill.intensity = underground ? 0.6 : 0.1;
      // ---- pit / borehole ----
      if (ts < T_REFILL) { const d = ts < T_GUSH ? pitD(ts) : 4.1; setBox(pitFill, PIT.x[0], PIT.x[1], -4.1, -d, -PIT.zd, 0); pitBack.visible = false; }
      else { setBox(pitFill, PIT.x[0], PIT.x[1], -4.1, 0, -PIT.zd, -0.3); pitBack.visible = false; }
      const bore = ts >= T_REFILL; casing.visible = bore; cJoint.forEach((j) => (j.visible = bore));
      puddle.visible = ts > T_GUSH + 0.2 && ts < T_BUILD; puddle.scale.setScalar(Math.max(0.01, 0.75 * easeOut(seg(ts, T_GUSH + 0.3, 4.4)))); splats.forEach((s, i) => (s.visible = ts > 3.2 + hash(i) * 1.2 && ts < T_BUILD));
      // ---- gusher ----
      { const top = gTop(ts); const on = ts > T_GUSH && top > -4.05; gush.visible = on; gushCap.visible = on; if (on) { gush.scale.y = top + 4.1; gushCap.position.set(WX, top, -0.5); gushCap.scale.set(1 + Math.sin(t * 20) * 0.08, 0.45, 1 + Math.cos(t * 17) * 0.08); }
        gushL.intensity = on && top > 0 ? 1.2 : 0; gushL.position.set(WX + 1.5, Math.max(1, top), 1.5);
        let n = 0; if (on || (ts > T_GUSH && ts < 5.2)) { for (let i = 0; i < NB; i++) { const B = BD[i]; const u = ((ts - T_GUSH) * (1.1 + B.v * 0.15) + B.ph) % 1; const age = ts - T_GUSH; if (age < B.ph * 0.4) continue; const r = u * B.v * 0.9; const yb = Math.max(top, -4); let y = yb + B.up * u - 4.9 * u * u * 1.4; if (B.fall) y = yb + 0.6 * u - 9 * u * u;
          if (!on && u > 0.2) continue; if (y < 0.02 && yb > 0) y = 0.02; const s = B.s * (1 - u * 0.5); m4.compose(V3(WX + Math.cos(B.a) * r, y, -0.5 + Math.sin(B.a) * r * 0.8), qq.identity(), V3(s, s * (1 + u), s)); blobs.setMatrixAt(n++, m4); } }
        blobs.count = n; blobs.instanceMatrix.needsUpdate = true; blobs.visible = n > 0; }
      // banknotes
      { let n = 0; if (ts > 3.45 && ts < 6.4) for (let i = 0; i < NC; i++) { const C = CD[i]; const age = ts - 3.45 - C.t0 * 0.5; if (age < 0) continue; const y0 = 5.6 + C.y0 * 0.3; const y = Math.max(0.03, y0 + 1.2 * age - 0.9 * age * age * C.sp - age * 0.5); const sx = WX + C.x * Math.min(1, age * 0.9) + Math.sin(age * 3 + C.ph) * 0.3, sz = -0.5 + C.z * Math.min(1, age * 0.9);
          const ground = y <= 0.031; m4.compose(V3(sx, y, sz), qq.setFromEuler(new THREE.Euler(ground ? -Math.PI / 2 : Math.sin(age * 5 + C.ph) * 1.2, C.rot + age * 2, ground ? 0 : Math.cos(age * 4 + C.ph))), V3(1, 1, 1)); cash.setMatrixAt(n++, m4); }
        if (ts > T_EMP) for (let i = 0; i < NC; i++) { const C = CD[i]; const age = ts - T_EMP - C.t0 * 0.6; if (age < 0) continue; const y = 4.5 - age * (0.9 + C.sp * 0.4) * 1.3; if (y < -0.2) continue; m4.compose(V3(-1.15 + C.x * 1.4 + Math.sin(age * 3 + C.ph) * 0.3, Math.max(0.03, y), -0.6 + C.z * 0.6), qq.setFromEuler(new THREE.Euler(Math.sin(age * 5 + C.ph) * 1.2, C.rot + age * 2, Math.cos(age * 4 + C.ph))), V3(1, 1, 1)); cash.setMatrixAt(n++, m4); }
        cash.count = n; cash.instanceMatrix.needsUpdate = true; cash.visible = n > 0; }
      // ---- greenhouse build ----
      { const vis = ts > T_RIBS - 0.1; gh.visible = vis; GHU.ribs.forEach((r, i) => { const k = easeOutBack(seg(ts, T_RIBS + i * 0.15, T_RIBS + i * 0.15 + 0.3), 2); r.visible = k > 0.01; r.scale.set(1, Math.max(0.01, k), 1); });
        GHU.rails.forEach((r, i) => { const k = smooth(seg(ts, 8.8 + i * 0.03, 9.0 + i * 0.03)); r.visible = k > 0.01; r.scale.set(1, Math.max(0.01, k), 1); });
        const sk = smooth(seg(ts, 8.95, 9.25)); GHU.skin.visible = GHU.back.visible = GHU.front.visible = sk > 0.01; GHU.skinM.opacity = 0.2 * sk; GHU.front.material.opacity = 0.1 * sk;
        beds.forEach((b, i) => { const k = easeOutBack(seg(ts, 9.1 + i * 0.12, 9.4 + i * 0.12), 2); b.visible = k > 0.01; b.scale.set(Math.max(0.01, k), Math.max(0.01, k), 0.75 * Math.max(0.01, k)); });
        const pk = easeOutBack(seg(ts, T_PUMPON - 0.1, T_PUMPON + 0.2), 2.4); pump.visible = pk > 0.01 && bore; pump.scale.setScalar(Math.max(0.01, pk)); tub.visible = pump.visible; tub.scale.set(0.95 * pump.scale.x, 0.5 * pump.scale.x, 0.95 * pump.scale.x);
        // lever strokes
        const pumping = ts > T_PUMP - 0.15 && ts < T_MASK - 0.1; const ph = (ts - T_PUMP) * 7.0; PU.pivot.rotation.z = pumping ? -0.12 + Math.sin(ph) * 0.3 : -0.05;
        stream.visible = pumping && Math.sin(ph - 0.6) > -0.3 && ts > T_PUMP + 0.1; if (stream.visible) { pump.updateMatrixWorld(true); const a = pump.localToWorld(PU.spoutTip.clone()), b = V3(tub.position.x, 0.42, tub.position.z); stream.position.copy(a).add(b).multiplyScalar(0.5); stream.scale.set(1, a.distanceTo(b), 1); stream.lookAt(b); stream.rotateX(Math.PI / 2); }
        tub.children[tub.children.length - 1].visible = true; }
      sign.visible = ts > T_TAKE - 0.05 && ts < T_BUILD; { const k = easeOutBack(seg(ts, T_TAKE - 0.05, T_TAKE + 0.25), 2.5); sign.scale.setScalar(Math.max(0.01, k)); sign.rotation.z = wobble(ts, T_TAKE + 0.2, 3, 5) * 0.15; }
      // ---- basement refinery ----
      { const pk = (t0) => easeOutBack(seg(ts, t0, t0 + 0.28), 2.4); const parts = [[SU.fire, 16.45], [SU.pot, 16.7], [SU.dome, 16.95], [SU.cool, 17.2], [SU.coil, 17.35]];
        still.visible = ts > 16.4; for (const [o, t0] of parts) { const k = pk(t0); o.visible = k > 0.01; o.scale.setScalar(Math.max(0.01, k)); }
        const fireOn = ts > T_GON; SU.flame.visible = fireOn; SU.flame.children.forEach((fl, i) => { fl.scale.set(1, 0.8 + Math.sin(t * 23 + i * 2) * 0.3, 1); }); fireL.intensity = fireOn ? 2.0 + Math.sin(t * 17) * 0.4 : 0;
        cans.forEach((c, i) => { const k = pk(17.55 + i * 0.1); c.visible = k > 0.01 && ts > 16; c.scale.setScalar(Math.max(0.01, k)); }); drum.visible = ts > 16.4;
        baseL.intensity = ts > T_BASE - 0.6 ? 1.6 : 0;
        oilPipe.visible = ts > 16.0; const fk = clamp(seg(ts, T_PIPE, 24.75)); flue.visible = fk > 0.01; flue.geometry.setDrawRange(0, Math.floor(flueN * fk / 6) * 6);
        const hk = clamp(seg(ts, T_HOSE, 32.35)); hose.visible = hk > 0.005; hose.geometry.setDrawRange(0, Math.floor(hoseN * hk / 6) * 6); }
      { const k = easeOutBack(seg(ts, T_MANG - 0.25, T_MANG + 0.05), 2.4); mangal.visible = k > 0.01; mangal.scale.setScalar(Math.max(0.01, k)); MU.coals.emissiveIntensity = 0.6 + Math.sin(t * 9) * 0.25 + nk * 0.8; coalL.intensity = mangal.visible ? 0.8 + nk * 2.5 : 0; MU.skewers.forEach((s, i) => (s.rotation.z = Math.sin(t * 2 + i) * 0.6)); }
      { const k = easeOutBack(seg(ts, T_AZS - 0.3, T_AZS), 2.4); disp.visible = k > 0.01; disp.scale.setScalar(Math.max(0.01, k)); disp.userData.globe.material.emissiveIntensity = 0.6 + nk; }
      QUEUE.visible = ts > T_CARS - 0.2 && ts < T_HOSE0 + 0.3; QUEUE.position.z = -45 * (1 - easeOut(seg(ts, T_CARS - 0.2, 29.7)));
      { const u = seg(ts, 32.9, 33.45); car.group.visible = ts > 32.8 && ts < T_CONG; car.group.position.set(lerp(CARP.x + 9, CARP.x, easeOut(u)), 0, CARP.z); car.setDistance(lerp(9, 0, easeOut(u))); car.openDoor(smooth(seg(ts, 33.4, 33.65))); }
      // nozzles: hidden in the hollow (oak), nozzle hose from the hollow to the car
      { tNoz.visible = ts > T_DUPLO - 0.15 && ts < 34.05; tNoz.position.copy(hollowW).add(V3(0, -0.02, 0.04)); tNoz.rotation.set(0.3, 0, -0.4);
        nozHose.visible = ts > T_DUPLO - 0.15 && ts < T_CONG; if (nozHose.visible) { const a = hollowW.clone().add(V3(0, -0.05, -0.02)); let b; if (ts < 34.05) b = tNoz.position.clone(); else { driver.group.updateMatrixWorld(true); b = wpos(drvNoz); } const mid = a.clone().lerp(b, 0.5).add(V3(0, -0.25 * clamp(a.distanceTo(b)), 0.05));
          nozHose.geometry.dispose(); nozHose.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, mid, b]), 16, 0.018, 6); } }
      // ---- characters ----
      heroUpdate(t, ts); inspUpdate(t, ts); driverUpdate(t, ts);
      // sirens
      { const on = ts > T_VLAST && ts < T_BUILD; const ph = Math.sin(t * 14) > 0; sirenR.intensity = on && ph ? 6 : 0; sirenB.intensity = on && !ph ? 6 : 0; sirenR.position.set(4.6, 1.6, 0.6); sirenB.position.set(4.6, 1.6, 0.6); }
      // ---- puffs: dirt, smoke, stink, steam ----
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        if (ts < T_GUSH) for (let i = 0; i < 4; i++) { const u = (ts * 1.6 + i / 4) % 1; put(V3(WX + (hash(i) - 0.5) * 0.4, -pitD(ts) + 0.3 + u * 1.2, -0.4), 0.25 + u * 0.5, 0xc8a880, 0.5 * (1 - u)); }
        if (ts > T_PIERCE && ts < T_GUSH + 0.6) { const u = seg(ts, T_PIERCE, T_GUSH + 0.6); for (let i = 0; i < 8; i++) { const a = i * 0.8; put(V3(WX + Math.cos(a) * u * 0.6, -4.0 + u * 2 + hash(i) * 0.5, -0.4), 0.3 + u, 0x8a7a6a, 0.6 * (1 - u)); } }
        if (ts > T_LAND - 0.02 && ts < T_LAND + 0.6) { const u = seg(ts, T_LAND - 0.02, T_LAND + 0.6); for (let i = 0; i < 8; i++) { const a = i * 0.8; put(V3(1.95 + Math.cos(a) * u * 0.7, 0.15 + u * 0.2, -0.6 + Math.sin(a) * u * 0.4), 0.3 + u * 0.5, 0xd8c8a8, 0.7 * (1 - u)); } }
        // black smoke from the still → basement + house chimney/windows
        const smk = ts > T_SMOKE - 0.1 && ts < T_MANG + 0.2; if (smk) { const kk = smooth(seg(ts, T_SMOKE - 0.1, T_BLACK)) * (1 - smooth(seg(ts, T_MANG - 0.4, T_MANG + 0.2)));
          for (let i = 0; i < 12; i++) { const u = (ts * 0.5 + i / 12) % 1; put(V3(STILL.x + 0.3 + (hash(i) - 0.5) * 2.4 + u * 0.8, FLB + 0.5 + u * 1.5, -1.2 + hash(i * 5) * 0.8), (0.5 + u * 0.8) * kk, 0x1a1a1a, 0.75 * kk * (1 - u * 0.4)); }
          for (let i = 0; i < 22; i++) { const u = (ts * 0.45 + i / 22) % 1; put(V3(-3.0 + Math.sin(u * 3 + i) * 0.5 * u + u * 0.8, 4.3 + u * 4.5, -3.85 + Math.cos(i) * 0.3 * u), (0.6 + u * 2.0) * kk, 0x161616, 0.85 * kk * (1 - u * 0.5)); }
          for (let i = 0; i < 10; i++) { const u = (ts * 0.6 + i / 10) % 1; const wx = [-5.4, -3.2, -4.3][i % 3]; put(V3(wx + u * 0.3, (i % 3 === 2 ? 1.0 : 1.5) + u * 1.5, -1.5 + u * 0.4), (0.3 + u * 0.9) * kk, 0x202020, 0.8 * kk * (1 - u)); } }
        // white BBQ smoke from the mangal
        if (ts > T_MANG && (ts < T_GAS + 0.3 || ts > T_CONG)) for (let i = 0; i < 12; i++) { const u = (ts * 0.55 + i / 12) % 1; put(V3(MANG.x + (hash(i) - 0.5) * 0.5 + u * 0.6, 0.9 + u * 3.2, MANG.z + 0.05 + Math.sin(i + u * 3) * 0.2), 0.2 + u * 1.3, 0xd8d8d8, 0.6 * (1 - u)); }
        // car exhaust at the oak
        if (ts > 32.8 && ts < 33.5) for (let i = 0; i < 4; i++) { const u = (ts * 2 + i / 4) % 1; car.group.updateMatrixWorld(true); put(car.group.localToWorld(V3(-1.95 - u * 0.5, 0.3 + u * 0.2, 0.5)), 0.15 + u * 0.4, 0xcccccc, 0.5 * (1 - u)); }
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      // ---- clods (digging) ----
      { let n = 0; if (ts < T_PIERCE + 0.1) { hero.group.updateMatrixWorld(true); shovel.updateMatrixWorld(true); const tip = shovel.localToWorld(V3(0, -0.68, 0)); for (let i = 0; i < 26; i++) { const u = (ts * 2.6 + hash(i)) % 1; const v = V3((hash(i * 3) - 0.5) * 2.2, 2.2 + hash(i * 5) * 2.4, (hash(i * 7) - 0.4) * 0.6); const p = V3(tip.x + v.x * u, tip.y + v.y * u - 4.9 * u * u, Math.min(-0.08, tip.z + v.z * u)); if (p.y > 0 && Math.abs(p.x - WX) > 0.4) p.y = Math.max(p.y, 0.05); m4.compose(p, qq.setFromEuler(new THREE.Euler(i + ts * 3, i, 0)), V3(1, 1, 1).multiplyScalar(0.8 + hash(i) * 0.6)); clods.setMatrixAt(n++, m4); } }
        clods.count = n; clods.instanceMatrix.needsUpdate = true; clods.visible = n > 0; }
      // ---- gasoline drips into the can ----
      { let n = 0; if (ts > T_BENZ - 0.2 && ts < T_SMOKE + 1.0) { still.updateMatrixWorld(true); const a = SU.cool.localToWorld(V3(0.35, 0.5, 0)); for (let i = 0; i < 6; i++) { const u = (ts * 2.2 + i / 6) % 1; m4.compose(V3(a.x + 0.02, a.y - u * 0.05 - u * u * 0.04, a.z), qq.identity(), V3(1, 1.4, 1)); drips.setMatrixAt(n++, m4); } }
        drips.count = n; drips.instanceMatrix.needsUpdate = true; drips.visible = n > 0; }
      // ---- confetti ----
      { let n = 0; if (ts > T_CONG) for (let i = 0; i < NCF; i++) { const age = ts - T_CONG - hash(i) * 0.3; if (age < 0) continue; const [, , ct] = camAt(t); const a = hash(i * 3) * 6.28, v = 2 + hash(i * 5) * 3; const x = ct[0] + Math.cos(a) * v * Math.min(age, 0.6) + Math.sin(age * 3 + i) * 0.2, y = ct[1] + 2.0 + 3.5 * Math.min(age, 0.5) - Math.max(0, age - 0.5) * 1.1, z = 1.5 + Math.sin(a) * 2.0;
          m4.compose(V3(x, y, z), qq.setFromEuler(new THREE.Euler(age * 7 + i, age * 5, i)), V3(1, 1, 1)); conf.setMatrixAt(n++, m4); }
        conf.count = n; conf.instanceMatrix.needsUpdate = true; conf.visible = n > 0; }
      // ---- sparks (shovel hits the cap rock) ----
      { let n = 0; if (ts > T_PIERCE && ts < T_PIERCE + 0.35) { const u = seg(ts, T_PIERCE, T_PIERCE + 0.35); for (let i = 0; i < 24; i++) { const a = i * 2.39; m4.compose(V3(WX + Math.cos(a) * u * 0.6, -4.05 + Math.abs(Math.sin(a)) * u * 0.7, -0.3 + Math.sin(a * 2) * 0.2), qq.identity(), V3(1, 1, 1).multiplyScalar(1 - u)); sparks.setMatrixAt(n++, m4); } }
        sparks.count = n; sparks.instanceMatrix.needsUpdate = true; sparks.visible = n > 0; }
      // ---- grade ----
      grade.uniforms.time.value = t;
      const sir = ts > T_VLAST && ts < T_BUILD ? (Math.sin(t * 14) > 0 ? 1 : -1) * 0.06 : 0;
      grade.uniforms.tint.value.set(1 + Math.max(0, sir) - nk * 0.1, 1 - Math.abs(sir) * 0.5 - nk * 0.04, 1 + Math.max(0, -sir) * 1.5 + nk * 0.14);
      const fl = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(ts - tt) / w) * a;
      grade.uniforms.flash.value = fl(T_PIERCE + 0.02, 0.08, 0.3) + fl(T_GUSH + 0.03, 0.1, 0.4) + fl(T_TAKE, 0.08, 0.25) + fl(T_CONG + 0.02, 0.1, 0.3);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = 0.004 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.07 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (ts > T_GUSH && ts < T_GUSH + 0.6 ? wobble(ts, T_GUSH, 9, 5) * 0.08 : 0) + (ts > T_PIERCE && ts < T_PIERCE + 0.3 ? wobble(ts, T_PIERCE, 10, 9) * 0.03 : 0) + (ts > T_LAND && ts < T_LAND + 0.4 ? wobble(ts, T_LAND, 9, 8) * 0.05 : 0) + (ts > T_GUSH + 0.6 && ts < T_FALL ? Math.sin(t * 37) * 0.012 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3) vel.set(0, 0); if (t > 31.05 && t < 32.35) vel.multiplyScalar(0.3);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      composer.render();
      hud.draw(t, cam, { ts, hero, insp, driver, pump, still, SU, disp, hollowW, casing, oilPipeP, hoseP, flueP, pathAt, pathLen, gTop, nk, car, QUEUE, mangal, gh, jar });
    },
  };
}
