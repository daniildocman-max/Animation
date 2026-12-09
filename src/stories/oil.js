// «Домашняя АЗС» — cutaway story, plasticine frog hero «Квакс», 9:16, 30 fps. Times = voice-over times (audio/oil_voice.mp3).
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
import { OilHUD } from './oil_hud.js';
import { V3, sm, metal, RB, box, cyl, shadowAll, makeTree, makeHouse, makeFence } from './bus_models.js';
import { oilMat, copper, makeFrog, makeShovel, makeBucketOil, makeWrench, makeFan, makeShades, makeChain, makeNozzle, makeJerrycan, makeBarrel, makeJarShelf, makeGreenhouse, makeTomato, makeHandPump, makeStill, makeMangal, makeCar, makeHollowTree, makeTubePath, billTex } from './oil_models.js';

export const DURATION = 41.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time

// ---------- layout (section plane z = 0, ground y = 0) ----------
const HS = 0.8; // hero scale
const PIT = { x: [-0.75, 0.75], y: [-1.25, 0], zd: 1.3 }, SHAFT = { x: [-0.12, 0.12], y: [-1.78, 0], zd: 0.6 }, BASE = { x: [2.9, 6.3], y: [-2.5, -0.3], zd: 2.2 };
const LENS = { x: -0.4, y: -2.3, rx: 3.0, ry: 0.6 };
const FLB = -2.5; // basement floor
const GH = V3(0, 0, -0.05); const PUMP = V3(0, 0, -0.35); const STILL = V3(3.75, FLB, -1.15);
const MANGAL = V3(7.5, 0, -0.25); const TREE = V3(-5.6, 0, -0.85);
const HERO_LAND = V3(1.85, 0, -0.75);
const CAR_PARK = V3(-4.0, 0, -2.4);
const QUEUE = [0x3a7ad8, 0xffc81f, 0xe8302a, 0xf4f4f4, 0x2a9a5a, 0x8a3ad8, 0xff7a1a, 0x2a2a2a];

// ---------- key times (voice) ----------
const T_STRIKE = 2.36, T_GUSH = 2.6, T_APEX = 3.1, T_LAND = 3.72, T_RICH = 3.48, T_BUT = 4.66, T_AUTH = 5.48, T_TAKE = 6.28, T_TAKE2 = 6.7,
  T_GH = 7.38, T_GH1 = 8.16, T_GH2 = 9.08, T_PUMP = 9.84, T_QUIET = 10.88, T_HAND = 11.28, T_MASK = 12.6, T_RAW = 13.74, T_NOSELL = 14.86,
  T_CELL = 15.44, T_BUILD = 16.58, T_KUB = 17.64, T_DIST = 18.1, T_BENZ = 18.54, T_NPZ = 19.3, T_SMOKE = 20.92, T_BLACK = 21.78, T_STINK = 22.82,
  T_PIPE = 23.2, T_PIPE1 = 23.96, T_MANG = 24.9, T_24 = 25.54, T_SHASH = 26.36, T_CARS = 27.36, T_MANY = 29.0, T_HOSE = 30.62, T_HOSE1 = 31.14,
  T_FOREST = 32.08, T_HIDE = 32.52, T_NOZ = 32.94, T_HOLLOW = 33.58, T_WIN = 34.64, T_EMP = 36.22, T_EMP2 = 37.54, T_SUB = 38.44;
const stateT = (t) => (DBT ? DBT : t);
const gushH = (ts) => ts < T_GUSH ? 0 : ts < 2.95 ? lerp(0.2, 7.2, easeOut(seg(ts, T_GUSH, 2.95))) : ts < 4.2 ? 7.2 + Math.sin(ts * 9) * 0.25 : lerp(7.2, 0, easeIn(seg(ts, 4.2, 4.9)));
const cycle24 = (ts) => ts > T_24 && ts < 27.0 ? 0.5 - 0.5 * Math.cos(seg(ts, T_24, 27.0) * Math.PI * 4) : 0; // two quick day/night cycles

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.28 }, grain: { value: 0.02 }, sat: { value: 1.12 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [0.0, [1.7, -0.25, 5.2], [0.1, -1.0, -0.6], 46],
  [2.3, [1.4, -0.4, 4.5], [0.1, -1.05, -0.6], 45],
  [2.62, [1.5, -0.3, 4.8], [0.0, -0.9, -0.6], 46],
  [3.1, [2.6, 3.0, 7.6], [0.2, 3.7, -0.6], 50, 'whip'],
  [3.75, [3.0, 1.45, 5.9], [1.2, 1.1, -0.7], 46],
  [4.6, [2.9, 1.35, 5.3], [1.3, 1.05, -0.8], 45],
  [4.98, [3.9, 1.6, 3.1], [0.3, 1.2, -2.9], 42, 'whip'],
  [7.3, [3.65, 1.55, 2.75], [0.3, 1.2, -2.9], 41],
  [7.65, [1.9, 2.4, 7.6], [0.7, 0.8, -1.3], 46, 'whip'],
  [9.6, [1.6, 2.2, 6.8], [0.6, 0.85, -1.3], 46],
  [9.95, [0.55, 1.45, 3.7], [-0.45, 0.85, -0.5], 42, 'whip'],
  [11.15, [0.45, 1.4, 3.5], [-0.45, 0.85, -0.5], 42],
  [11.6, [1.6, -0.15, 4.2], [1.3, -0.55, -0.3], 46],
  [12.45, [1.8, -0.2, 4.0], [1.5, -0.6, -0.3], 46],
  [12.8, [-2.9, 2.6, 6.4], [0.3, 0.9, -2.3], 46, 'whip'],
  [13.65, [-2.6, 2.45, 5.9], [0.3, 0.9, -2.3], 46],
  [13.98, [3.4, 1.35, 3.5], [1.7, 0.9, -0.65], 42, 'whip'],
  [15.3, [3.25, 1.3, 3.2], [1.7, 0.9, -0.65], 42],
  [15.8, [4.7, -0.4, 9.2], [4.7, -0.7, -1.0], 46, 'whip'],
  [16.55, [4.7, -0.5, 8.6], [4.7, -0.8, -1.0], 46],
  [19.2, [4.6, -1.25, 6.9], [4.6, -1.5, -1.0], 46],
  [20.85, [4.6, -1.2, 7.2], [4.6, -1.45, -1.0], 46],
  [21.3, [4.9, 0.6, 9.4], [4.9, 0.3, -1.0], 46, 'whip'],
  [23.15, [4.9, 0.7, 9.0], [4.9, 0.35, -1.0], 46],
  [23.5, [5.6, -0.4, 9.8], [5.6, -0.5, -0.5], 46, 'whip'],
  [24.85, [5.8, -0.3, 9.4], [5.8, -0.4, -0.5], 46],
  [25.15, [9.9, 1.6, 4.4], [7.9, 0.9, -0.4], 42, 'whip'],
  [27.3, [9.7, 1.55, 4.1], [7.9, 0.9, -0.4], 42],
  [27.7, [11.8, 2.6, 5.6], [10.1, 0.7, -6.0], 48, 'whip'],
  [30.5, [11.6, 2.5, 5.0], [10.1, 0.7, -6.0], 48],
  [30.9, [2.6, -2.0, 7.0], [2.2, -2.7, -0.5], 46, 'whip'],
  [32.3, [-4.0, -1.6, 6.8], [-4.4, -2.2, -0.5], 46],
  [32.6, [-6.9, 1.7, 3.6], [-5.1, 1.1, -0.6], 44, 'whip'],
  [34.55, [-6.95, 1.75, 3.85], [-5.1, 1.1, -0.6], 44],
  [34.95, [7.2, 1.0, 10.4], [6.2, -0.4, -0.8], 46, 'whip'],
  [37.3, [-2.4, 1.0, 10.4], [-3.0, -0.4, -0.8], 46],
  [37.7, [-6.7, 1.6, 3.3], [-4.9, 1.0, -0.6], 44, 'whip'],
  [41.5, [-6.85, 1.65, 3.65], [-4.9, 1.0, -0.6], 44],
];
function camAt(t) {
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const BEATS = [T_STRIKE, T_GUSH, T_RICH, T_TAKE2, T_GH1, T_MASK, T_NOSELL, T_NPZ, T_BLACK, T_MANG, T_MANY, T_HOLLOW, T_WIN, T_EMP, T_SUB];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe6f6, 35, 140);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- soil material (neutral texture, colour from vertices) ----------
  const soilT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#e2e0dc'; g.fillRect(0, 0, w, h); const r = rng(3);
    for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, rad = 14 + r() * 50; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, r() > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(150,140,130,0.3)'); gr.addColorStop(1, 'rgba(220,220,220,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 4000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(90,80,70,0.22)'; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
    for (let i = 0; i < 160; i++) { g.fillStyle = 'rgba(120,110,100,0.35)'; g.beginPath(); g.ellipse(r() * w, r() * h, 2 + r() * 5, 2 + r() * 4, r() * 3, 0, 7); g.fill(); } }, [1, 1]);
  const soilB = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 5000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.2)'; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); } for (let i = 0; i < 140; i++) { g.fillStyle = 'rgba(230,230,230,0.6)'; g.beginPath(); g.ellipse(r() * w, r() * h, 2 + r() * 5, 2 + r() * 4, r() * 3, 0, 7); g.fill(); } }, [1, 1], false);
  const soilM = new THREE.MeshStandardMaterial({ map: soilT, bumpMap: soilB, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const C = (h) => new THREE.Color(h);
  const depthCol = (x, y, z, top) => { if (top) return C(0x7cb84a).offsetHSL(0, 0, (hash(Math.floor(x * 3) + Math.floor(z * 3) * 17) - 0.5) * 0.04);
    let c; if (y > -0.28) c = C(0x5a3c24); else if (y > -1.6) c = C(0x7a5030).lerp(C(0xb4703a), smooth(seg(-y, 0.4, 1.6))); else if (y > -3.0) c = C(0xb4703a).lerp(C(0x8a6a50), smooth(seg(-y, 1.6, 3.0))); else c = C(0x8a6a50).lerp(C(0x5e4c40), seg(-y, 3.0, 7));
    return c.multiplyScalar(lerp(1, 0.7, clamp(-z / 0.7))); };
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.0, colorFn = depthCol) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = colorFn(x, Math.min(y, (y0 + y1) / 2 + (y - (y0 + y1) / 2) * 0.999), z, ay > 0.5 && n.getY(i) > 0 && y > -0.01); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g;
  }

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5aa0e8) }, hor: { value: new THREE.Color(0xd8ecf8) }, night: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float night; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, mix(vec3(1.0), vec3(0.25,0.3,0.45), night), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.6);
        vec2 sp = floor(vP.xy*260.0 + vP.z*17.0); float st = step(0.996, n(sp)) * smoothstep(0.05, 0.3, vP.y); c += vec3(st) * night * 0.9; gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xeef6ff, 0x8a7a5a, 1.05); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.32; }
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.5); sun.position.set(-8, 15, 12); sun.target.position.set(1, -1, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 14, bottom: -12, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xd4e4ff, 0.45); fill.position.set(6, 3, 20); scene.add(fill);
  const frontFill = new THREE.DirectionalLight(0xfff0e0, 0.0); frontFill.position.set(2, 2, 20); scene.add(frontFill);
  const bulbL = new THREE.PointLight(0xffc880, 0, 7, 1.3); bulbL.position.set(4.6, -0.75, -0.9); scene.add(bulbL);
  const flameL = new THREE.PointLight(0x6ab0ff, 0, 2.5, 1.5); flameL.position.set(STILL.x, FLB + 0.5, STILL.z + 0.4); scene.add(flameL);
  const coalL = new THREE.PointLight(0xff7a2a, 0, 3, 1.5); coalL.position.set(MANGAL.x, 0.9, MANGAL.z + 0.4); scene.add(coalL);

  // ---------- ground (section) ----------
  const G = new THREE.Group(); scene.add(G);
  const holes = [PIT, SHAFT, BASE];
  { const X0 = -40, X1 = 40, Y0 = -10, Y1 = 0, ZN = -2.6;
    const xs = [...new Set([X0, X1, ...holes.flatMap((h) => h.x)])].sort((a, b) => a - b), ys = [...new Set([Y0, Y1, ...holes.flatMap((h) => h.y)])].sort((a, b) => a - b);
    const ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 1e-4;
    const faces = (x0, x1, y0, y1, zd) => { const g = boxGeo(x0, x1, y0, y1, ZN, -zd); const keep = [true, true, y1 === 0 || holes.some((h) => Math.abs(h.y[0] - y1) < 1e-6 && ov(h.x[0], h.x[1], x0, x1)), holes.some((h) => Math.abs(h.y[1] - y0) < 1e-6 && ov(h.x[0], h.x[1], x0, x1)), true, false];
      const idx = []; g.groups.forEach((gr, i) => { if (keep[i]) for (let k = gr.start; k < gr.start + gr.count; k++) idx.push(g.index.getX(k)); }); g.setIndex(idx); g.clearGroups(); return g; };
    const gs = [];
    for (let j = 0; j < ys.length - 1; j++) { let run = null; const my = (ys[j] + ys[j + 1]) / 2;
      const flush = () => { if (run) gs.push(faces(run.x0, run.x1, ys[j], ys[j + 1], run.zd)); run = null; };
      for (let i = 0; i < xs.length - 1; i++) { const mx = (xs[i] + xs[i + 1]) / 2; let zd = 0; for (const h of holes) if (mx > h.x[0] && mx < h.x[1] && my > h.y[0] && my < h.y[1]) zd = Math.max(zd, h.zd);
        if (run && run.zd === zd) run.x1 = xs[i + 1]; else { flush(); run = { x0: xs[i], x1: xs[i + 1], zd }; } }
      flush(); }
    { const g = new THREE.PlaneGeometry(X1 - X0, 60 + ZN, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0, (ZN - 60) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2, p.getZ(i) / 2);
      const c = C(0x7cb84a); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3)); gs.push(g); }
    const sMesh = new THREE.Mesh(mergeGeometries(gs), soilM); sMesh.receiveShadow = true; G.add(sMesh); }
  // oil lens in the section
  const oilM = oilMat();
  { const sh = new THREE.Shape(); sh.absellipse(0, 0, LENS.rx, LENS.ry, 0, Math.PI * 2, false, 0); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.05, bevelSegments: 3, curveSegments: 64 });
    const lens = new THREE.Mesh(g, oilM); lens.position.set(LENS.x, LENS.y, -0.03); G.add(lens);
    const shT = canvasTex(512, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.save(); g.scale(1, 0.25); g.fillRect(0, 0, w, h * 4); g.restore(); });
    for (const [x, y, sx, sy] of [[-0.2, 0.32, 3.4, 0.22], [-1.4, 0.05, 1.2, 0.1], [1.1, -0.15, 1.0, 0.08]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false, opacity: 0.55 })); p.scale.set(sx, sy, 1); p.position.set(LENS.x + x, LENS.y + y, 0.06); G.add(p); }
    for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.05 + hash(i) * 0.05, 0.008, 6, 18), new THREE.MeshBasicMaterial({ color: 0x5a5048 })); b.position.set(LENS.x - 2.2 + i * 0.55, LENS.y - 0.25 + hash(i * 3) * 0.4, 0.05); G.add(b); }
    const rim = new THREE.Mesh(new THREE.ShapeGeometry(sh, 64), sm(0x3a2a1e, { roughness: 1 })); rim.scale.set(1.06, 1.2, 1); rim.position.set(LENS.x, LENS.y, 0.001); G.add(rim); }
  // stones / roots in the section
  { const r = rng(21); const stoneM = sm(0x9a8f80, { flatShading: true, roughness: 0.9 }); const rootM = sm(0x5a3a22, { roughness: 1 });
    const inHole = (x, y, pad = 0.12) => holes.some((h) => x > h.x[0] - pad && x < h.x[1] + pad && y > h.y[0] - pad && y < h.y[1] + pad) || ((x - LENS.x) / (LENS.rx + 0.15)) ** 2 + ((y - LENS.y) / (LENS.ry + 0.15)) ** 2 < 1 || (Math.abs(y + 3.3) < 0.14 && x > -5.8 && x < 3.1) || (Math.abs(y + 0.6) < 0.12 && x > 0.3 && x < 7.7);
    for (let i = 0; i < 320; i++) { const x = -14 + r() * 30, y = -0.18 - Math.pow(r(), 1.3) * 8; if (inHole(x, y)) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.025 + r() * 0.08, 0), stoneM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); }
    for (let i = 0; i < 70; i++) { let x = -14 + r() * 30, y = -0.05; if (inHole(x, -0.3, 0.4)) continue; const pts = [V3(x, y, 0.004)]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.25; y -= 0.05 + r() * 0.1; pts.push(V3(x, y, 0.004)); }
      const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.012 + r() * 0.01, 4), rootM); tb.scale.z = 0.4; G.add(tb); }
    for (let k = 0; k < 5; k++) { const y = -0.55 - k * 0.65; const pts = []; for (let i = 0; i <= 90; i++) { const x = -16 + i * 0.4; pts.push(V3(x, y + Math.sin(x * 0.6 + k) * 0.07, 0.003)); }
      const segs = []; let cur = []; for (const p of pts) { if (inHole(p.x, p.y, 0.05)) { if (cur.length > 1) segs.push(cur); cur = []; } else cur.push(p); } if (cur.length > 1) segs.push(cur);
      for (const s of segs) { const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(s), s.length * 2, 0.011, 4), sm(0x9a6a40, { roughness: 1 })); l.scale.z = 0.3; G.add(l); } } }
  // road, fences, houses, forest, clouds
  { const road = new THREE.Mesh(new THREE.PlaneGeometry(80, 1.9), new THREE.MeshStandardMaterial({ map: TX.gravel(9).map, color: 0xb8a888, roughness: 1 })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.012, -5.0); road.material.map.repeat.set(40, 1); road.receiveShadow = true; G.add(road);
    G.add(makeFence(-3.0, -3.6, 1.3, -3.6, 1.15, 0x9a6a3a)); G.add(makeFence(2.7, -3.6, 9.2, -3.6, 1.15, 0x9a6a3a)); G.add(makeFence(9.2, -3.6, 9.2, -1.3, 1.15, 0x9a6a3a));
    { const road2 = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 60), new THREE.MeshStandardMaterial({ map: TX.gravel(11).map, color: 0xb8a888, roughness: 1 })); road2.rotation.x = -Math.PI / 2; road2.position.set(10.7, 0.013, -30.5); road2.material.map.repeat.set(1, 30); road2.receiveShadow = true; G.add(road2); }
    const house = makeHouse(3.4, 2.4, '#e8d2a0', '#a83a2a', 3); house.position.set(4.6, 0, -1.6); G.add(house);
    [[-1.5, -9.5, '#a8c8e8', '#3a5a8a', 3.6], [6.0, -10.0, '#f0c0b0', '#7a3a2a', 3.0], [12.5, -9.5, '#d8e8b8', '#5a3a2a', 3.4], [-8.5, -11.5, '#e8e0c8', '#4a4a5a', 3.0]].forEach(([x, z, w, r2, ww], i) => { const h = makeHouse(ww, 2.6, w, r2, 10 + i); h.position.set(x, 0, z); G.add(h); });
    const r = rng(12); const treeOK = (x, z) => !(z > -5.9 && z < -1.7 && x > -15 && x < -2.6) && !(z > -5.9 && z < -4.1);
    for (let i = 0; i < 46; i++) { const x = -6.5 - r() * 14, z = -0.6 - r() * 14; if (!treeOK(x, z) || Math.hypot(x - TREE.x, z - TREE.z) < 1.5) continue; const t = makeTree(3.5 + r() * 2.5, 30 + i, [0x4f8a3a, 0x3f7a32, 0x5a9a42][i % 3]); t.position.set(x, 0, z); t.rotation.y = r() * 6; G.add(t); }
    for (const [x, z, h] of [[-4.2, -0.9, 3.6], [-7.3, -0.7, 4.2], [-3.4, -6.6, 4.0], [13.4, -2.0, 4.2], [13.8, -6.8, 4.8]]) { const t = makeTree(h, 90 + x, 0x4f8a3a); t.position.set(x, 0, z); G.add(t); }
    for (let i = 0; i < 9; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 5 - 12 + r() * 3, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } c.position.set(-90 + i * 30 + r() * 10, 45 + r() * 25, -200 - r() * 80); G.add(c); }
    // flower beds along the fence
    const fcols = [0xff6b6b, 0xffe066, 0xffffff, 0xc77dff]; for (let i = 0; i < 40; i++) { const x = -2.6 + (i % 20) * 0.5 + r() * 0.2, z = -3.25 - (i >= 20 ? 0.25 : 0); if (x > 0.9 && x < 3.0) continue; const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 1), sm(fcols[i % 4])); f.position.set(x, 0.3 + r() * 0.15, z); G.add(f); const st = cyl(G, 0.008, 0.008, 0.32, sm(0x4a8a2a), x, 0.16, z, 4); } }
  // grass blades
  { const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
    const N = 16000; const grass = new THREE.InstancedMesh(bladeG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }), N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(77); let n = 0;
    const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44]; const bad = (x, z) => (x > -0.8 && x < 0.8 && z > -1.35) || (x > 2.8 && x < 6.4 && z < -0.35 && z > -2.9) || (z < -4.0 && z > -6.0);
    const put = (x, z, hm) => { if (n >= N || bad(x, z) || z > -0.01) return; const h = (0.1 + r() * 0.16) * hm; q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5 + (z > -0.15 ? 0.35 : 0), r() * 6.3, (r() - 0.5) * 0.5)); m4.compose(V3(x, 0, z), q, V3(1, h, 1)); grass.setMatrixAt(n, m4); grass.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)])); n++; };
    for (let i = 0; i < 9000; i++) put(-10 + r() * 22, -r() * 1.0, 1.1); for (let i = 0; i < 7000; i++) put(-10 + r() * 22, -1 - r() * 9, 1.3);
    grass.count = n; grass.receiveShadow = true; grass.instanceMatrix.needsUpdate = true; scene.add(grass); }
  G.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.receiveShadow = true; });
  const mergeStatic = (root) => { root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(); const byMat = new Map(); const kill = [];
    root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.material.vertexColors || o.material.transparent || !o.visible || o.parent && !o.parent.visible) return; let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.morphAttributes = {};
      const e = byMat.get(o.material) || { geos: [], cast: false, ro: o.renderOrder }; e.geos.push(g); e.cast = e.cast || o.castShadow; byMat.set(o.material, e); kill.push(o); });
    for (const o of kill) o.parent.remove(o);
    for (const [mat, e] of byMat) { const m = new THREE.Mesh(mergeGeometries(e.geos), mat); m.castShadow = e.cast; m.receiveShadow = true; m.renderOrder = e.ro; root.add(m); } };
  mergeStatic(G);

  // ---------- pit fills ----------
  const fills = []; const mkFill = (h, dir, t0, t1, grow = false, z0 = -h.zd, z1 = 0) => { const geo = boxGeo(h.x[0], h.x[1], h.y[0], h.y[1], z0, z1); const ax = dir === 'x+' ? h.x[1] : dir === 'x-' ? h.x[0] : 0, ay = dir === 'y-' ? h.y[0] : dir === 'y+' ? h.y[1] : 0;
    geo.translate(-ax, -ay, 0); const m = new THREE.Mesh(geo, soilM); m.position.set(ax, ay, 0); m.castShadow = true; m.receiveShadow = true; scene.add(m); fills.push({ dir, t0, t1, m, grow }); };
  mkFill({ x: SHAFT.x, y: [-1.78, -1.25], zd: SHAFT.zd }, 'y-', T_STRIKE, T_STRIKE + 0.12);
  mkFill({ x: [-0.75, -0.12], y: [-1.25, 0], zd: 1.3 }, 'y-', 7.45, 8.0, true); mkFill({ x: [0.12, 0.75], y: [-1.25, 0], zd: 1.3 }, 'y-', 7.5, 8.05, true); mkFill({ x: [-0.12, 0.12], y: [-1.25, 0], zd: 1.3 }, 'y-', 7.55, 8.1, true, -1.3, -0.6);
  // dirt mound beside the pit (dug soil)
  const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ map: soilT, bumpMap: soilB, bumpScale: 2, color: 0x7a5030, roughness: 1 })); mound.scale.set(0.7, 0.35, 0.5); mound.position.set(-1.5, 0, -0.9); mound.castShadow = true; mound.receiveShadow = true; scene.add(mound);
  // oil puddle on the ground after the gusher
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 40), oilM); puddle.rotation.x = -Math.PI / 2; puddle.position.set(0.5, 0.015, -1.0); puddle.scale.set(1.7, 0.9, 1); scene.add(puddle);

  // ---------- basement (cellar) ----------
  const CELL = new THREE.Group(); scene.add(CELL);
  { const br = TX.brick(5, [150, 80, 60]); const bm = new THREE.MeshStandardMaterial({ map: br.map, bumpMap: br.bump, bumpScale: 1.5, roughness: 0.9 }); bm.map.repeat.set(3, 2);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(BASE.x[1] - BASE.x[0], BASE.y[1] - BASE.y[0]), bm); back.position.set((BASE.x[0] + BASE.x[1]) / 2, (BASE.y[0] + BASE.y[1]) / 2, -BASE.zd + 0.01); CELL.add(back);
    const sbm = bm.clone(); sbm.map = br.map.clone(); sbm.map.needsUpdate = true; sbm.map.repeat.set(2, 2);
    for (const [x, ry] of [[BASE.x[0] + 0.01, Math.PI / 2], [BASE.x[1] - 0.01, -Math.PI / 2]]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(BASE.zd, BASE.y[1] - BASE.y[0]), sbm); w.rotation.y = ry; w.position.set(x, (BASE.y[0] + BASE.y[1]) / 2, -BASE.zd / 2); CELL.add(w); }
    const cn = TX.concrete(3, '#9a968e'); const fm = new THREE.MeshStandardMaterial({ map: cn.map, roughness: 0.9 }); const fl = new THREE.Mesh(new THREE.BoxGeometry(BASE.x[1] - BASE.x[0], 0.04, BASE.zd), fm); fl.position.set((BASE.x[0] + BASE.x[1]) / 2, FLB + 0.02, -BASE.zd / 2); CELL.add(fl);
    const pl = TX.planks(4); const cm = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.85 }); const ce = new THREE.Mesh(new THREE.PlaneGeometry(BASE.x[1] - BASE.x[0], BASE.zd), cm); ce.rotation.x = Math.PI / 2; ce.position.set((BASE.x[0] + BASE.x[1]) / 2, BASE.y[1] - 0.01, -BASE.zd / 2); CELL.add(ce);
    for (let i = 0; i < 5; i++) box(CELL, 0.12, 0.12, BASE.zd, sm(0x6a4a2a), BASE.x[0] + 0.35 + i * 0.68, BASE.y[1] - 0.07, -BASE.zd / 2);
    const shelf = makeJarShelf(); shelf.position.set(5.75, FLB + 0.04, -1.98); CELL.add(shelf);
    const ladder = new THREE.Group(); { const w = sm(0x9a6a3a); for (const s of [-1, 1]) box(ladder, 0.05, 2.3, 0.05, w, s * 0.22, 1.15, 0); for (let y = 0.25; y < 2.2; y += 0.3) box(ladder, 0.44, 0.04, 0.04, w, 0, y, 0); } ladder.position.set(6.05, FLB, -1.2); ladder.rotation.z = 0.12; ladder.rotation.y = -Math.PI / 2; CELL.add(ladder);
    const bulb = new THREE.Group(); cyl(bulb, 0.006, 0.006, 0.4, sm(0x111111), 0, 0.2, 0, 4); const gl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffd080, emissiveIntensity: 2.5 })); gl.position.y = -0.03; bulb.add(gl); bulb.position.set(4.6, -0.72, -0.9); CELL.add(bulb);
    shadowAll(CELL); back.castShadow = false; }
  const fuelBarrel = makeBarrel(0x2a5aa8, 'ПОДПИШИСЬ'); fuelBarrel.position.set(3.25, FLB + 0.04, -1.95); scene.add(fuelBarrel);
  const crudeBarrel = makeBarrel(0x1a1a1a, null); crudeBarrel.position.set(2.45, 0, -0.65); scene.add(crudeBarrel);
  const still = makeStill(); still.position.copy(STILL); still.position.y += 0.04; scene.add(still); const SP = still.userData.P;
  const STILL_POP = [[SP.burner, 16.62], [SP.pot, 16.85], [SP.dome, 17.1], [SP.neck, 17.4], [SP.cond, 17.64], [SP.can, 17.9]].map(([o, t0]) => ({ o, t0, s: o.scale.clone() }));
  const cans = [0, 1, 2].map((i) => { const c = makeJerrycan(0xd8302a, i === 1 ? 'А-95' : 'БЕНЗИН'); c.position.set(3.6 + i * 0.4, FLB + 0.04, -0.45 + (i % 2) * 0.05); c.rotation.y = (i - 1) * 0.2; scene.add(c); return c; });

  // ---------- pipes / hoses ----------
  const pipeM = metal(0x7a848e, 0.35), hoseM = sm(0xe8781a, { roughness: 0.55 }), chimM = metal(0x9aa4ae, 0.35);
  const casing = cyl(scene, 0.075, 0.075, 1.86, pipeM, 0, -0.85, -0.3, 16); casing.castShadow = true;
  const oilPipe = makeTubePath([V3(0.32, 0.565, -0.35), V3(0.48, 0.565, -0.35), V3(0.48, 0.03, -0.35), V3(0.48, 0.03, 0.0), V3(0.48, -0.62, 0.0), V3(2.95, -0.62, 0.0), V3(3.3, -0.62, -0.6), V3(3.3, -0.62, -1.15), V3(3.3, -1.9, -1.15), V3(3.5, -1.9, -1.15)], 0.05, pipeM); scene.add(oilPipe);
  const chimA = makeTubePath([V3(3.75, FLB + 0.3, -1.45), V3(3.75, FLB + 0.3, -1.75), V3(3.75, -0.62, -1.75), V3(3.75, -0.62, -0.15)], 0.065, chimM); scene.add(chimA);
  const chimStub = makeTubePath([V3(3.75, -0.62, -0.15), V3(3.75, 0.45, -0.15)], 0.065, chimM); scene.add(chimStub);
  const chimB = makeTubePath([V3(3.75, -0.62, -0.15), V3(3.75, -0.62, 0.0), V3(3.75, -0.15, 0.0), V3(7.5, -0.15, 0.0), V3(7.5, 0.25, 0.0), V3(7.5, 0.25, -0.25), V3(7.5, 0.55, -0.25)], 0.065, chimM); scene.add(chimB);
  const hose = makeTubePath([V3(3.25, FLB + 0.86, -1.95), V3(3.05, FLB + 0.86, -1.95), V3(3.05, FLB + 0.06, -1.6), V3(3.05, FLB + 0.06, -0.15), V3(2.95, -2.6, 0.0), V3(2.95, -3.3, 0.0), V3(-5.6, -3.3, 0.0), V3(-5.6, -0.15, 0.0), V3(-5.6, 0.05, -0.42)], 0.07, hoseM); scene.add(hose);

  // ---------- greenhouse + pump ----------
  const gh = makeGreenhouse(2.7, 2.1, 3.1); gh.position.copy(GH); scene.add(gh); const ghParts = gh.children.slice(); const ghS = ghParts.map((o) => o.scale.clone());
  const tomatoes = []; [[-0.85, -1.0], [-0.85, -1.8], [-0.85, -2.6], [0.85, -1.2], [0.85, -2.0], [0.85, -2.75]].forEach(([x, z], i) => { const tm = makeTomato(1.0 + hash(i) * 0.3, i + 2); tm.position.set(x, 0, z); scene.add(tm); tomatoes.push(tm); });
  const pump = makeHandPump(); pump.position.copy(PUMP); scene.add(pump);

  // ---------- mangal, tree, cars ----------
  const mangal = makeMangal(); mangal.position.copy(MANGAL); scene.add(mangal);
  const tree = makeHollowTree(4.8); tree.position.copy(TREE); scene.add(tree);
  const sign = new THREE.Group(); { const t = canvasTex(512, 256, (c, W2, H2) => { c.fillStyle = '#c8a070'; c.fillRect(0, 0, W2, H2); for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(90,60,30,0.25)'; c.fillRect(0, i * 44 + 10, W2, 3); } c.fillStyle = '#3a2210'; c.font = '800 84px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('АЗС', W2 / 2, 80); c.font = '800 44px Mont'; c.fillText('«ПОДПИШИСЬ»', W2 / 2, 175); });
    const b = new THREE.Mesh(RB(0.8, 0.4, 0.04, 0.01), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); b.position.y = 1.0; sign.add(b); cyl(sign, 0.03, 0.03, 1.0, sm(0x6a4a2a), 0, 0.5, -0.03, 6); sign.position.set(-6.5, 0, -0.35); sign.rotation.y = 0.3; shadowAll(sign); scene.add(sign); }
  const nozzle = makeNozzle(); nozzle.scale.setScalar(1.3); scene.add(nozzle);
  const carPath = new THREE.CatmullRomCurve3([V3(-16, 0, -5.0), V3(-9, 0, -5.0), V3(-6.4, 0, -3.6), V3(-5.0, 0, -2.6), V3(CAR_PARK.x, 0, CAR_PARK.z)]);
  const treeCar = makeCar(0x3a8ad8, 7); scene.add(treeCar);
  const queue = QUEUE.map((c, i) => { const car = makeCar(c, i); scene.add(car); return car; });
  let finHose = null;
  // bills / smoke sprites / droplets
  const bills = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.16), new THREE.MeshStandardMaterial({ map: billTex(), side: THREE.DoubleSide, roughness: 0.7 }), 90); bills.frustumCulled = false; bills.castShadow = true; scene.add(bills);
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 10, 8), oilM, 160); drops.frustumCulled = false; drops.castShadow = true; scene.add(drops);
  const gushCol = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1, 20, 12, true), oilM); gushCol.geometry.translate(0, 0.5, 0); gushCol.castShadow = true; scene.add(gushCol); const gushBase = gushCol.geometry.attributes.position.array.slice();
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.65)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; for (let i = 0; i < 90; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, transparent: true, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const dripM = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffd040, roughness: 0.1, emissive: 0x806010, emissiveIntensity: 0.3 })); scene.add(dripM);
  const clumps = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ color: 0x7a5030, roughness: 1, flatShading: true }), 40); clumps.frustumCulled = false; clumps.castShadow = true; scene.add(clumps);

  // ---------- characters ----------
  const hero = makeFrog(); scene.add(hero.group); hero.group.scale.setScalar(HS);
  const mkOfficial = () => { const s = new Char3D({ smooth: true, coat: '#2a3a5e', pants: '#24283a', shoes: '#1a1a1a', sole: '#0e0e0e', hat: 'peaked', hatColor: '#2a3a5e', coatLen: 0.3, buttons: '#d8b040', cuff: '#2a3a5e', skin: '#f0c09a', hair: '#4a3020', mustache: '#4a3020' }); scene.add(s.group); s.group.scale.setScalar(0.84); return s; };
  const off = mkOfficial();
  const people = [hero, off];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial || o.material.isMeshBasicMaterial || o.material.color?.getHex() === 0xfbfbf6) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); };
  const shovel = makeShovel(); holdIn(shovel, hero, 0, 0.5);
  const bucket = makeBucketOil(); hero.hands[1].add(bucket); bucket.position.set(0, -0.1, 0.02);
  const wrench = makeWrench(); holdIn(wrench, hero, 0, Math.PI / 2);
  const fan = makeFan(); holdIn(fan, hero, 0, Math.PI / 2 + 0.4);
  const handCan = makeJerrycan(0xd8302a, 'БЕНЗИН'); hero.hands[1].add(handCan); handCan.position.set(0, -0.5, 0.0); handCan.scale.setScalar(0.85);
  const handNoz = makeNozzle(); hero.hands[0].add(handNoz); handNoz.position.set(0, -0.03, 0.03); handNoz.rotation.set(0, -Math.PI / 2, -0.6);
  const shades = new THREE.Group(); { const gm = new THREE.MeshPhysicalMaterial({ color: 0x080808, roughness: 0.05, clearcoat: 1, metalness: 0.3 }); for (const sx of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 16), gm); l.scale.set(1.05, 0.7, 0.35); l.position.set(sx * 0.235, 0.54, 0.25); shades.add(l); } const br = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 8), gm); br.rotation.z = Math.PI / 2; br.position.set(0, 0.56, 0.27); shades.add(br); } hero.head.add(shades);
  const chain = makeChain(); chain.position.set(0, 0.6, 0.17); hero.spine.add(chain);
  const binoc = new THREE.Group(); for (const s of [-1, 1]) { const b = cyl(binoc, 0.035, 0.04, 0.13, sm(0x1a1a1a), s * 0.045, 0, 0, 12); b.rotation.x = Math.PI / 2; } off.hands[0].add(binoc); binoc.position.set(-0.05, -0.05, 0.06);
  const folder = new THREE.Mesh(RB(0.22, 0.3, 0.025, 0.008), sm(0xd84a2a)); off.hands[1].add(folder); folder.position.set(0, -0.12, 0.05);
  // oil splats on the hero after the gusher
  const splats = []; { const r = rng(5); const spots = [[hero.head, 0.25, 0.42, 0.22, 0.09], [hero.head, -0.32, 0.25, 0.22, 0.07], [hero.head, 0.1, 0.62, 0.0, 0.08], [hero.spine, 0.1, 0.35, 0.17, 0.08], [hero.spine, -0.12, 0.15, 0.18, 0.07], [hero.legs[0], 0.0, -0.25, 0.09, 0.06], [hero.knees[1], 0.0, -0.2, 0.09, 0.06], [hero.spine, 0.18, 0.5, 0.12, 0.06]];
    for (const [par, x, y, z, rr] of spots) { const s = new THREE.Mesh(new THREE.SphereGeometry(rr, 14, 10), oilM); s.position.set(x, y, z); s.scale.set(1, 0.8 + r() * 0.4, 0.45); par.add(s); splats.push(s); } }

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
  const leverA = (ts) => ts > T_PUMP && ts < T_RAW ? Math.sin((ts - T_PUMP) * 6.0) * 0.32 : 0.25;
  const carQ = (i, ts) => { const t0 = T_CARS + 0.05 + i * 0.26, t1 = t0 + 1.25; const zs = -2.3 - i * 3.1; const z0 = zs - 22; const u = easeOut(seg(ts, t0, t1)); const z = lerp(z0, zs, u);
    return [z, ts > t0 - 0.01 && ts < T_HOSE + 0.3, ts > t0 && ts < t1 + 0.1]; };

  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; hero.group.rotation.set(0, 0, 0); let blinkOK = true;
    shovel.visible = bucket.visible = wrench.visible = fan.visible = handCan.visible = handNoz.visible = false; shades.visible = chain.visible = ts > 36.9;
    splats.forEach((s) => (s.visible = ts > 2.75 && ts < T_GH + 0.3));
    if (ts < T_GUSH) { // digging in the pit
      place(hero, 0.0, PIT.y[0], -0.62, 0.3); shovel.visible = true; const sw = Math.sin(ts * 9.5);
      p = { spine: [0.32 + sw * 0.14, 0, 0], armR: [0.95 + sw * 0.42, -0.3, 0], elbowR: 0.5, armL: [0.8 + sw * 0.42, -0.35, 0], elbowL: 0.7, kneeR: 0.4, kneeL: 0.4, hipY: -0.07, legR: [0.3, 0.08], legL: [0.38, 0.08], head: [0.05, 0, 0] }; f = { eyes: 'open', mouth: 'grin', look: [0, -0.4] };
      if (ts > 1.85) { const k = smooth(seg(ts, 1.85, 2.2)), j = easeIn(seg(ts, 2.2, T_STRIKE)); p = { spine: [lerp(-0.1 * k, 0.5, j), 0, 0], armR: [lerp(0.9, 2.5, k) - j * 1.9, 0.12, 0], elbowR: lerp(0.5, 0.25, k), armL: [lerp(0.8, 2.3, k) - j * 1.7, -0.08, 0], elbowL: 0.5, kneeR: 0.3 + j * 0.3, kneeL: 0.3 + j * 0.3, hipY: -0.05 - j * 0.06, legR: [0.2, 0.08], legL: [0.3, 0.08], head: [-0.2 * k + 0.35 * j, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      if (ts > T_STRIKE) { const sh = Math.sin(ts * 60) * 0.03; p = { spine: [0.45, 0, sh], armR: [0.6, 0.12, 0], elbowR: 0.3, armL: [0.6, -0.08, 0], elbowL: 0.5, kneeR: 0.5, kneeL: 0.5, hipY: -0.1, legR: [0.3, 0.1], legL: [0.35, 0.1], head: [0.4, 0, 0] }; f = { eyes: 'wide', mouth: 'o', look: [0, -1] }; }
    } else if (ts < T_LAND + 0.02) { // launched by the gusher
      const u1 = seg(ts, T_GUSH, T_APEX), u2 = seg(ts, T_APEX, T_LAND); const y = ts < T_APEX ? lerp(PIT.y[0], 5.0, easeOut(u1)) : lerp(5.0, 0, easeIn(u2));
      const x = lerp(0, HERO_LAND.x, smooth(seg(ts, 2.85, T_LAND))), z = lerp(-0.62, HERO_LAND.z, seg(ts, 2.85, T_LAND));
      hero.group.position.set(x, y, z); hero.group.rotation.set(0, 0.2, Math.sin(ts * 7) * 0.25 - 0.1 * u2);
      p = { armR: [0.6, 2.4, 0], armL: [0.6, 2.4, 0], elbowR: 0.3, elbowL: 0.3, legR: [0.25, 0.45], legL: [-0.1, 0.45], kneeR: 0.5, kneeL: 0.3, head: [-0.2, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; blinkOK = false;
      if (ts > 3.3) { p = { armR: [0.6, 2.0, 0], armL: [0.6, 2.0, 0], elbowR: 0.4, elbowL: 0.4, legR: [0.4, 0.1], legL: [0.2, 0.1], kneeR: 0.7, kneeL: 0.5, head: [0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_GH) { // landed: rich! then the authorities
      place(hero, HERO_LAND.x, 0, HERO_LAND.z, -0.2); const land = 1 - smooth(seg(ts, T_LAND, T_LAND + 0.25));
      const hop = Math.abs(Math.sin((ts - T_LAND) * 8)) * 0.1 * (ts < T_BUT ? 1 : 0); hero.group.position.y = hop;
      p = { armR: [0.6, 2.3 + Math.sin(ts * 10) * 0.25, 0], armL: [0.6, 2.3 + Math.sin(ts * 10 + 2) * 0.25, 0], elbowR: 0.5, elbowL: 0.5, kneeR: 0.6 * land, kneeL: 0.6 * land, hipY: -0.15 * land, legR: [0.3 * land, 0.05], legL: [0.3 * land, 0.05] }; f = { eyes: 'happy', mouth: 'grin' };
      if (ts > T_BUT) { const k = smooth(seg(ts, T_BUT, T_BUT + 0.3)); p = { armR: [0.3, 0.12, 0], armL: [0.3, 0.12, 0], head: [-0.05, -0.55 * k, 0], spine: [0, -0.25 * k, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'worried', look: [-0.5, 0.2] }; }
      if (ts > T_AUTH) { p.head = [0.0, -0.1, 0.05]; p.spine = [0.05, 0, 0]; p.armR = [0.9, 0.5, 0]; p.elbowR = 1.6; p.armL = [0.9, 0.5, 0]; p.elbowL = 1.6; f = { eyes: 'wide', mouth: 'wavy', brow: 'worried' }; }
      if (ts > T_TAKE) { const sq = Math.sin(ts * 30) * 0.03; p = { armR: [2.25, -0.15, 0], elbowR: 2.4, armL: [2.25, -0.15, 0], elbowL: 2.4, spine: [0.08, 0, sq], head: [0.1, 0, sq], kneeR: 0.15, kneeL: 0.15 }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; blinkOK = false; }
    } else if (ts < T_PUMP) { // greenhouse goes up
      place(hero, HERO_LAND.x, 0, HERO_LAND.z, -0.35); p = { armR: [0.35, 0.15, 0], armL: [0.35, 0.15, 0] }; f = { eyes: 'half', mouth: 'smirk', brow: 'angry' };
      if (ts > T_GH1) { const c = Math.sin(ts * 16) > 0 ? 1 : 0; p = { armR: [1.3, -0.25 + c * 0.25, 0], elbowR: 1.2, armL: [1.3, -0.25 + c * 0.25, 0], elbowL: 1.2 }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_RAW) { // pumping the lever
      place(hero, -1.08, 0, -0.38, Math.PI / 2 - 0.45); const a = leverA(ts); const d = Math.sin(a);
      p = { armR: [1.05 + d * 0.8, -0.25, 0], elbowR: 0.35, armL: [1.05 + d * 0.8, -0.25, 0], elbowL: 0.35, spine: [0.18 - d * 0.15, 0, 0], kneeR: 0.12, kneeL: 0.12, head: [-0.1, -0.45, 0] }; f = { eyes: 'half', mouth: 'smirk', brow: null, look: [-0.6, 0] };
      if (ts > T_QUIET && ts < T_HAND) f = { eyes: 'half', mouth: 'o', look: [-0.6, 0] };
      if (ts > T_MASK) { f = { eyes: 'happy', mouth: 'smile' }; }
    } else if (ts < T_CELL) { // crude oil — cannot sell
      place(hero, 1.85, 0, -0.62, -0.25); bucket.visible = true; p = { armL: [1.1, 0.1, 0], elbowL: 0.9, armR: [0.3, 0.12, 0] }; f = { eyes: 'open', mouth: 'smile' };
      if (ts > 14.1) { const k = smooth(seg(ts, 14.1, 14.4)); p = { armL: [1.1 + 0.6 * k, 0.05, 0], elbowL: 0.9 + 0.9 * k, armR: [0.3, 0.12, 0], head: [0.2 * k, 0, 0] }; f = { eyes: 'closed', mouth: 'o' }; }
      if (ts > 14.55) { p = { armL: [1.0, 0.15, 0], elbowL: 0.6, armR: [1.2, 0.5, 0], elbowR: 1.9, spine: [-0.12, 0, 0], head: [-0.15, 0, 0.15] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; blinkOK = false; }
      if (ts > T_NOSELL) { const sh = Math.sin(ts * 16) * 0.35 * (1 - seg(ts, 15.2, 15.44)); p.head = [-0.05, sh, 0]; f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; }
    } else if (ts < T_MANG) { // basement: build the still, distil, smoke, chimney
      place(hero, 5.72, FLB + 0.04, -0.72, -Math.PI / 2 + 0.75); p = { armR: [0.3, 0.12, 0], armL: [0.3, 0.12, 0] }; f = { eyes: 'open', mouth: 'smirk', brow: 'angry', look: [-0.6, 0] };
      if (ts < T_BUILD) { const rub = Math.sin(ts * 22) * 0.1; p = { armR: [1.1, -0.35 + rub, 0], elbowR: 1.3, armL: [1.1, -0.35 - rub, 0], elbowL: 1.3, head: [0, 0.2, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      else if (ts < T_DIST) { wrench.visible = true; const k = Math.sin(ts * 14); p = { armR: [1.45 + k * 0.25, 0.05, 0], elbowR: 0.6 + k * 0.3, armL: [0.9, 0.1, 0], elbowL: 0.8, spine: [0.15, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry', look: [-0.7, -0.3] }; }
      else if (ts < T_NPZ) { p = { armR: [0.5, 0.2, 0], elbowR: 0.8, armL: [0.5, 0.2, 0], elbowL: 0.8, spine: [0.12, 0, 0], head: [0.15, -0.25, 0] }; f = { eyes: 'wide', mouth: 'o', look: [-0.7, -0.5] }; }
      else if (ts < T_SMOKE) { place(hero, 5.72, FLB + 0.04, -0.72, -0.35); p = { armR: [1.3, 0.35, 0], elbowR: 1.5, armL: [0.3, 0.15, 0], head: [0, 0, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
      else if (ts < T_PIPE) { const c = Math.abs(Math.sin(ts * 9)); place(hero, 5.72, FLB + 0.04, -0.72, -0.4); p = { armR: [1.9, -0.25, 0], elbowR: 2.2, armL: [0.6, 0.4, 0], elbowL: 1.0, spine: [0.2 + c * 0.15, 0, 0], head: [0.2 + c * 0.1, 0, 0], kneeR: 0.15, kneeL: 0.15 }; f = { eyes: 'squeeze', mouth: c > 0.5 ? 'open' : 'wavy', brow: 'worried' }; blinkOK = false; }
      else { wrench.visible = true; place(hero, 4.35, FLB + 0.04, -0.95, -0.25); const k = Math.sin(ts * 13); p = { armR: [2.75 + k * 0.15, 0.1, 0], elbowR: 0.4 + k * 0.2, armL: [0.4, 0.2, 0], head: [-0.4, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry', look: [0, 0.8] }; }
    } else if (ts < T_CARS) { // mangal 24/7
      place(hero, 8.4, 0, -0.42, -0.8); fan.visible = true; const w = Math.sin(ts * 16);
      p = { armR: [1.2, 0.25 + w * 0.18, 0], elbowR: 1.0 + w * 0.25, armL: [1.25, -0.2, 0], elbowL: 0.9, spine: [0.1, 0, 0], head: [0.05, 0.25, 0] }; f = { eyes: 'happy', mouth: 'grin' };
      if (ts > T_24 && ts < 27.0) { const night = cycle24(ts) > 0.5; f = night ? { eyes: 'half', mouth: 'flat', brow: 'flat' } : { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_HOSE) { // at the gate with a canister — too many cars
      place(hero, 9.85, 0, -0.95, 0.35); handCan.visible = true; p = { armL: [0.2, 0.15, 0], elbowL: 0.1, armR: [1.0, 0.6, 0], elbowR: 0.4 }; f = { eyes: 'happy', mouth: 'grin' };
      if (ts < 27.95) { const u = smooth(seg(ts, T_CARS, 27.95)); hero.group.position.set(lerp(8.4, 9.85, u), Math.abs(Math.sin(ts * 14)) * 0.04, lerp(-0.42, -0.95, u)); hero.group.rotation.y = lerp(1.6, 0.35, smooth(seg(ts, 27.75, 27.95))); p = { ...walkPose(ts * 12, 0.5), armL: [0.2, 0.15, 0], elbowL: 0.1 }; }
      if (ts > 28.3) { const w = Math.sin(ts * 12); p.armR = [0.5, 2.2 + w * 0.25, 0]; p.elbowR = 0.5; }
      if (ts > T_MANY) { const sh = Math.sin(ts * 25) * 0.04; p = { armL: [0.2, 0.15, 0], elbowL: 0.1, armR: [1.9, -0.2, 0], elbowR: 2.3, spine: [0, 0, sh], head: [0, Math.sin(ts * 4) * 0.5, sh] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; blinkOK = false; }
    } else if (ts < 32.45) { hero.group.visible = false; }
    else { // the tree with a hollow
      place(hero, -5.0, 0, -0.08, -0.55); p = { armR: [0.3, 0.12, 0], armL: [0.3, 0.12, 0] }; f = { eyes: 'half', mouth: 'smirk', brow: 'angry' };
      if (ts < T_HOLLOW + 0.1) { handNoz.visible = ts < T_HOLLOW; const k = smooth(seg(ts, T_NOZ - 0.2, T_HOLLOW)); place(hero, -5.0, 0, -0.08, lerp(-0.55, -1.05, k)); p = { armR: [lerp(1.2, 1.95, k), lerp(0.2, -0.05, k), 0], elbowR: lerp(1.2, 0.15, k), armL: [0.3, 0.12, 0], head: [-0.1, -0.2 * k, 0], spine: [0.1 * k, 0, 0] }; f = { eyes: 'half', mouth: 'smirk', brow: 'angry', look: [-0.8, 0.2] }; }
      else if (ts < T_WIN) { const k = smooth(seg(ts, T_HOLLOW + 0.1, T_HOLLOW + 0.4)); place(hero, -5.0, 0, -0.08, lerp(-1.05, -0.2, k)); const w = Math.sin(ts * 12); p = { armR: [0.4, lerp(0.15, 2.3, k) + w * 0.25 * k, 0], elbowR: 0.6, armL: [0.3, 0.15, 0], head: [0, 0, 0.12] }; f = { eyes: 'happy', mouth: 'grin' }; }
      else { place(hero, -5.0, 0, -0.08, -0.15); p = { armR: [0.6, 0.3, 0], elbowR: 1.4, armL: [0.6, 0.3, 0], elbowL: 1.4, spine: [-0.05, 0, 0] }; f = { eyes: 'open', mouth: 'grin' };
        if (ts > 36.9) { p = { armR: [0.35, 0.2, 0], armL: [1.3, 0.35, 0], elbowL: 1.45, head: [0, 0, -0.08] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
        if (ts > T_SUB - 0.1) { const w = Math.sin((ts - T_SUB) * 11); p = { armR: [0.5, 2.3 + w * 0.25, 0], elbowR: 0.5 + w * 0.3, armL: [0.35, 0.2, 0], head: [0, 0, 0.1 + w * 0.05] }; f = { eyes: 'happy', mouth: 'grin' }; } }
    }
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' };
    hero.pose(p); hero.setFace(f);
  }
  function officialUpdate(t, ts) {
    let p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }, f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; off.group.visible = true; binoc.visible = folder.visible = false;
    const walk = (x0, x1, t0, t1, z, sp = 9) => { const u = seg(ts, t0, t1); const x = lerp(x0, x1, u); const mv = ts > t0 && ts < t1; place(off, x, 0, z, mv ? (x1 > x0 ? Math.PI / 2 : -Math.PI / 2) : 0); if (mv) p = walkPose(ts * sp, 0.45); return mv; };
    if (ts > T_BUT - 0.1 && ts < T_GH + 0.35) {
      if (!walk(-3.2, -0.9, T_BUT - 0.1, 5.3, -4.25)) { place(off, -0.9, 0, -4.25, 0.45); binoc.visible = ts < T_TAKE; p = { armR: [2.3, -0.3, 0], elbowR: 2.2, armL: [2.3, -0.3, 0], elbowL: 2.2, head: [0.05, 0.2, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
        if (ts > T_TAKE) { folder.visible = true; p = { armR: [1.55, 0.15, 0], elbowR: 0.05, armL: [0.9, 0.1, 0], elbowL: 1.2, head: [0, 0.2, 0] }; f = { eyes: 'open', mouth: 'open', brow: 'angry' }; }
        if (ts > T_GH) walk(-0.9, -2.5, T_GH, T_GH + 0.4, -4.25); }
    } else if (ts > 12.6 && ts < T_RAW + 0.1) { // passes by, sees only tomatoes
      if (!walk(-5.2, -2.0, 12.6, 13.2, -4.3, 8)) { place(off, -2.0, 0, -4.3, 0.4); folder.visible = true; p = { armR: [1.4, 0.35, 0], elbowR: 1.5, armL: [0.9, 0.1, 0], elbowL: 1.3 }; f = { eyes: 'happy', mouth: 'smile' }; }
    } else if (ts > 28.4 && ts < T_HOSE) { // suspicious about the queue
      place(off, 12.0, 0, -3.6, -0.5); folder.visible = true; p = { armR: [1.0, 0.1, 0], elbowR: 1.4, armL: [0.9, 0.1, 0], elbowL: 1.2, head: [0.1, Math.sin(ts * 3) * 0.4, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
    } else off.group.visible = false;
    if (f.eyes === 'open' && blink(t, 1.3)) f = { ...f, eyes: 'closed' };
    off.pose(p); off.setFace(f);
  }

  return {
    render(t) {
      const ts = stateT(t); const cyc = cycle24(ts);
      const [, cpos] = camAt(t); const underground = cpos[1] < 0.0;
      // ---- sky + lights ----
      skyMat.uniforms.top.value.setHex(0x5aa0e8).lerp(new THREE.Color(0x0a1430), cyc); skyMat.uniforms.hor.value.setHex(0xd8ecf8).lerp(new THREE.Color(0x24345a), cyc); skyMat.uniforms.night.value = cyc; scene.fog.color.copy(skyMat.uniforms.hor.value);
      sun.color.setHex(0xfff0dc).lerp(new THREE.Color(0x8aa8ff), cyc); sun.intensity = lerp(2.5, 0.5, cyc); hemi.intensity = lerp(1.05, 0.35, cyc); scene.environmentIntensity = lerp(0.32, 0.12, cyc);
      frontFill.intensity = underground ? 0.55 : 0.1;
      // ---- pit / greenhouse / pump ----
      for (const F of fills) { let k = smooth(seg(ts, F.t0, F.t1)); if (F.grow) k = 1 - k; F.m.visible = k < 0.999; if (F.dir === 'x+' || F.dir === 'x-') F.m.scale.x = Math.max(0.001, 1 - k); else F.m.scale.y = Math.max(0.001, 1 - k); }
      mound.visible = ts < 7.6; mound.scale.set(0.7, 0.35 * (1 - smooth(seg(ts, 7.3, 7.6))) + 0.001, 0.5);
      puddle.visible = ts > 2.85 && ts < 7.5; puddle.scale.set(1.7 * smooth(seg(ts, 2.85, 3.6)) * (1 - smooth(seg(ts, 7.2, 7.5))) + 0.01, 0.9, 1);
      casing.visible = ts > 7.6; casing.scale.y = smooth(seg(ts, 7.6, 7.95)); casing.position.y = -1.78 + 0.93 * casing.scale.y;
      ghParts.forEach((o, i) => { const t0 = T_GH1 + Math.min(i, 18) * 0.045; const k = easeOutBack(seg(ts, t0, t0 + 0.35), 2.0); o.visible = k > 0.002; o.scale.copy(ghS[i]).multiplyScalar(Math.max(0.002, k)); });
      tomatoes.forEach((tm, i) => { const k = easeOutBack(seg(ts, T_GH2 + i * 0.07, T_GH2 + i * 0.07 + 0.35), 2.2); tm.visible = k > 0.002; tm.scale.setScalar(Math.max(0.002, k)); });
      { const k = easeOutBack(seg(ts, 8.0, 8.35), 2.2); pump.visible = k > 0.002; pump.scale.setScalar(Math.max(0.002, k)); pump.userData.lever.rotation.z = leverA(ts); }
      oilPipe.userData.reveal(ts < 8.3 ? 0 : seg(ts, 8.3, 9.2));
      crudeBarrel.visible = ts > T_RAW - 0.3 && ts < T_CELL;
      // ---- still ----
      for (const P of STILL_POP) { const k = easeOutBack(seg(ts, P.t0, P.t0 + 0.3), 2.2); P.o.visible = k > 0.002; P.o.scale.copy(P.s).multiplyScalar(Math.max(0.002, k)); }
      SP.burner.userData.flame.visible = ts > 17.0; SP.burner.userData.flame.scale.set(1, 0.8 + Math.sin(t * 30) * 0.2, 1); flameL.intensity = ts > 17.0 ? 1.6 + Math.sin(t * 23) * 0.3 : 0;
      SP.gauge.userData.needle.rotation.z = ts > T_DIST ? lerp(1.8, -0.7, smooth(seg(ts, T_DIST, 19.0))) + Math.sin(t * 20) * 0.05 : 1.8;
      cans.forEach((c, i) => { const k = easeOutBack(seg(ts, 19.35 + i * 0.12, 19.65 + i * 0.12), 2.2); c.visible = k > 0.002; c.scale.setScalar(Math.max(0.002, k)); });
      chimA.userData.reveal(ts < 16.9 ? 0 : seg(ts, 16.9, 17.4)); chimStub.userData.reveal(ts > 17.3 && ts < T_PIPE1 ? 1 : 0); chimB.userData.reveal(seg(ts, T_PIPE1, T_MANG));
      hose.userData.reveal(seg(ts, 30.9, 32.25));
      // ---- mangal / tree / nozzle / cars ----
      { const k = easeOutBack(seg(ts, T_MANG - 0.15, T_MANG + 0.2), 2.2); mangal.visible = k > 0.002; mangal.scale.setScalar(Math.max(0.002, k)); mangal.userData.coalM.emissiveIntensity = 1.0 + Math.sin(t * 7) * 0.3 + cyc; mangal.userData.skew.forEach((s, i) => (s.rotation.z = Math.sin(t * 2 + i) * 0.2 + (ts > T_SHASH ? t * 1.5 + i : 0))); coalL.intensity = ts > T_MANG ? 1.2 + cyc * 1.5 : 0; }
      { // nozzle: in the hero's hand → in the hollow → in the car tank
        nozzle.visible = ts > T_HOLLOW; tree.updateMatrixWorld(true);
        if (ts < 34.4) { nozzle.position.copy(tree.localToWorld(tree.userData.holePos.clone())).add(V3(0.02, -0.05, -0.08)); nozzle.rotation.set(0, -Math.PI / 2 + 0.3, 0.2); }
        else { treeCar.updateMatrixWorld(true); const cp = treeCar.localToWorld(treeCar.userData.cap.clone()); nozzle.position.copy(cp).add(V3(0.15, 0.08, 0.12)); nozzle.rotation.set(0, Math.PI / 2 + 0.2, -0.5); } }
      { const u = seg(ts, 33.6, 34.45); treeCar.visible = ts > 33.6; const p0 = carPath.getPointAt(easeOut(u)), p1 = carPath.getPointAt(Math.min(1, easeOut(u) + 0.01)); treeCar.position.copy(p0); treeCar.rotation.y = u < 0.999 ? Math.atan2(-(p1.z - p0.z), p1.x - p0.x) : 0; if (u >= 0.999) treeCar.position.copy(CAR_PARK); }
      if (!finHose && ts > 34.4) { treeCar.updateMatrixWorld(true); tree.updateMatrixWorld(true); const a = tree.localToWorld(tree.userData.holePos.clone()).add(V3(0, -0.05, 0)), b = treeCar.localToWorld(treeCar.userData.cap.clone()).add(V3(0.05, 0.02, 0.1));
        finHose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, a.clone().add(V3(0.15, -0.35, 0.1)), V3((a.x + b.x) / 2, 0.35, (a.z + b.z) / 2 + 0.15), b.clone().add(V3(0.1, -0.15, 0.15)), b]), 30, 0.03, 8), sm(0x1a1a1a, { roughness: 0.6 })); finHose.castShadow = true; scene.add(finHose); }
      if (finHose) finHose.visible = ts > 34.4;
      queue.forEach((car, i) => { const [z, vis, moving] = carQ(i, ts); car.visible = vis; car.position.set(10.55 + (i % 2) * 0.35, moving ? Math.abs(Math.sin(ts * 20 + i)) * 0.015 : 0, z); car.rotation.y = -Math.PI / 2; });
      // ---- characters ----
      heroUpdate(t, ts); officialUpdate(t, ts);
      // ---- gusher ----
      { const h = gushH(ts); gushCol.visible = h > 0.05; if (gushCol.visible) { const y0 = -1.75; gushCol.position.set(0, y0, -0.3); gushCol.scale.set(1, h - y0, 1); const P = gushCol.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const bx = gushBase[i * 3], by = gushBase[i * 3 + 1], bz = gushBase[i * 3 + 2]; const w = 1 + Math.sin(by * 14 - t * 30 + Math.atan2(bz, bx) * 3) * 0.18 + Math.sin(by * 5 - t * 12) * 0.12; P.setXYZ(i, bx * w, by, bz * w); } P.needsUpdate = true; gushCol.geometry.computeVertexNormals(); } }
      { let n = 0; const h = gushH(ts);
        if (h > 0.3) for (let i = 0; i < 120; i++) { const ph = (ts * 0.9 + hash(i)) % 1; const a = hash(i * 3) * 6.28, v = 0.8 + hash(i * 7) * 1.8; const tt = ph * 1.3; const y = h - 1.75 + 0.3 + v * 2.2 * tt - 4.9 * tt * tt; if (y < 0 && h < 2) continue; m4.compose(V3(Math.cos(a) * v * tt * 0.9, Math.max(0.02, y), -0.3 + Math.sin(a) * v * tt * 0.5), qq.identity(), V3(1, 1.3, 1).multiplyScalar(0.6 + hash(i * 5) * 0.8)); drops.setMatrixAt(n++, m4); }
        if (ts > T_STRIKE && ts < T_GUSH + 0.3) for (let i = 0; i < 12; i++) { const u = seg(ts, T_STRIKE, T_GUSH + 0.3); m4.compose(V3((hash(i) - 0.5) * 0.4, -1.6 + u * (0.3 + hash(i + 3) * 0.6), -0.3), qq.identity(), V3(0.6, 0.6, 0.6)); drops.setMatrixAt(n++, m4); }
        drops.count = n; drops.instanceMatrix.needsUpdate = true; drops.visible = n > 0; }
      // dirt clumps while digging
      { let n = 0; if (ts < T_STRIKE) { hero.group.updateMatrixWorld(true); shovel.localToWorld(tmp.set(0, -0.9, 0)); for (let i = 0; i < 14; i++) { const u = (ts * 1.6 + hash(i)) % 1; const v = V3(-0.8 - hash(i * 3) * 1.2, 1.6 + hash(i * 5) * 1.2, (hash(i * 7) - 0.5) * 0.4); const y = tmp.y + v.y * u - 4.9 * u * u; if (y < -1.25) continue; m4.compose(V3(tmp.x + v.x * u, y, Math.min(-0.15, tmp.z + v.z * u)), qq.setFromEuler(new THREE.Euler(i + u * 5, i, 0)), V3(1, 1, 1)); clumps.setMatrixAt(n++, m4); } }
        clumps.count = n; clumps.instanceMatrix.needsUpdate = true; clumps.visible = n > 0; }
      // bills raining
      { let n = 0; const rain = (t0, t1, cx, cy, cz, sx, sz) => { if (ts < t0 || ts > t1) return; for (let i = 0; i < 45 && n < 90; i++) { const u = ((ts - t0) * (0.35 + hash(i) * 0.2) + hash(i * 3)) % 1; const y = cy + 3.2 - u * 3.6; if (y < 0.02) continue; const a = ts * (2 + hash(i) * 2) + i;
          m4.compose(V3(cx + (hash(i * 5) - 0.5) * sx + Math.sin(a) * 0.15, y, cz + (hash(i * 7) - 0.5) * sz), qq.setFromEuler(new THREE.Euler(Math.sin(a) * 0.8 + 0.5, a * 0.7, Math.cos(a * 1.3) * 0.6)), V3(1, 1, 1)); bills.setMatrixAt(n++, m4); } };
        rain(T_RICH - 0.1, 5.3, 1.6, 0, -0.9, 3.5, 2.0); rain(36.0, DURATION, -4.9, 0, -1.3, 3.2, 1.6);
        bills.count = n; bills.instanceMatrix.needsUpdate = true; bills.visible = n > 0; }
      // drip from the condenser tap
      { const on = ts > T_DIST && ts < T_SMOKE + 0.5; dripM.visible = on; if (on) { still.updateMatrixWorld(true); const a = still.localToWorld(V3(1.58, 0.55, 0.0)), b = still.localToWorld(V3(1.58, 0.47, 0.05)); const u = (ts * 2.2) % 1; dripM.position.lerpVectors(a, b, easeIn(u)); dripM.scale.set(1, 1 + u * 0.6, 1); } }
      // ---- puffs: dust at strike, black smoke, mangal smoke ----
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        if (ts > T_STRIKE && ts < 3.2) { const u = seg(ts, T_STRIKE, 3.2); for (let i = 0; i < 10; i++) { const a = i * 2.4; put(V3(Math.cos(a) * (0.3 + u * 0.8), -1.2 + Math.sin(a) * 0.2 + u * 0.5, -0.4), 0.4 + u * 0.8, 0x6a5040, 0.7 * (1 - u)); } }
        if (ts > T_GUSH && ts < 4.9) for (let i = 0; i < 10; i++) { const u = (ts * 0.8 + i / 10) % 1; put(V3((hash(i) - 0.5) * 0.6, gushH(ts) - 1.75 + u * 0.8, -0.3), 0.5 + u * 0.8, 0x222222, 0.5 * (1 - u) * seg(ts, T_GUSH, 2.8)); }
        if (ts > T_SMOKE - 0.2 && ts < T_PIPE1 + 0.3) { const k = smooth(seg(ts, T_SMOKE - 0.2, T_SMOKE + 0.4)) * (1 - smooth(seg(ts, T_PIPE1, T_PIPE1 + 0.3)));
          for (let i = 0; i < 44; i++) { const u = (ts * 0.5 + i / 44) % 1; put(V3(3.75 + Math.sin(i * 3 + ts) * 0.5 * u + u * 1.4 + (hash(i) - 0.5) * 0.3, 0.5 + u * 3.2, 0.12 - u * 0.1), 0.5 + u * 1.9, 0x101010, k * Math.min(1, u * 8) * Math.pow(1 - u, 0.5)); }
          for (let i = 0; i < 12; i++) { const u = (ts * 0.6 + i / 12) % 1; put(V3(3.4 + hash(i) * 2.6, FLB + 0.9 + u * 1.3, -0.9 + hash(i * 2) * 0.4), 0.4 + u * 0.9, 0x222222, 0.55 * k * (1 - u)); } }
        if (ts > T_MANG) for (let i = 0; i < 18; i++) { const u = (ts * 0.5 + i / 18) % 1; put(V3(MANGAL.x + (hash(i) - 0.5) * 0.6 + u * 0.6, 0.9 + u * 3.0, MANGAL.z + (hash(i * 3) - 0.5) * 0.2), 0.3 + u * 1.6, 0xe8e4e0, 0.6 * Math.min(1, u * 5) * (1 - u)); }
        if (ts > 33.6 && ts < 34.6) { const u = seg(ts, 33.6, 34.6); for (let i = 0; i < 4; i++) { put(treeCar.position.clone().add(V3(-1.4 - u * 0.5, 0.25 + i * 0.05, 0.3)), 0.2 + u * 0.6, 0xc8c0b8, 0.5 * (1 - u)); } }
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      bulbL.intensity = ts > T_CELL - 0.5 && ts < T_MANG + 0.2 ? 2.2 + Math.sin(t * 13) * 0.05 : 1.2;
      // ---- grade ----
      grade.uniforms.time.value = t;
      const smokeK = ts > T_SMOKE && ts < T_PIPE1 ? smooth(seg(ts, T_SMOKE, T_BLACK)) * (1 - smooth(seg(ts, T_PIPE1 - 0.3, T_PIPE1))) : 0;
      const takeK = ts > T_TAKE && ts < T_GH ? smooth(seg(ts, T_TAKE, T_TAKE + 0.2)) * (1 - smooth(seg(ts, T_GH - 0.2, T_GH))) : 0;
      grade.uniforms.tint.value.set(1 - cyc * 0.12 + takeK * 0.06 - smokeK * 0.04, 1 - cyc * 0.05 - takeK * 0.06 + smokeK * 0.02, 1 + cyc * 0.14 - takeK * 0.06 - smokeK * 0.06);
      grade.uniforms.sat.value = 1.12 - takeK * 0.35 - smokeK * 0.2;
      const fl = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(ts - tt) / w) * a;
      grade.uniforms.flash.value = fl(T_STRIKE + 0.02, 0.08, 0.35) + fl(T_GUSH + 0.05, 0.1, 0.3) + fl(T_TAKE2, 0.08, 0.25) + fl(T_WIN, 0.1, 0.2) + fl(T_SUB, 0.08, 0.15);
      grade.uniforms.flashCol.value.set(1, 1, 1);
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
      const shake = (ts > T_STRIKE && ts < 3.0 ? Math.sin(t * 47) * 0.03 * (1 - seg(ts, T_STRIKE, 3.0)) : 0) + (ts > T_GUSH && ts < 4.3 ? Math.sin(t * 39) * 0.02 : 0) + (ts > T_TAKE2 && ts < T_TAKE2 + 0.3 ? wobble(ts, T_TAKE2, 10, 9) * 0.03 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3) vel.set(0, 0);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      if (QS.get('noshadow')) sun.castShadow = false;
      composer.render();
      hud.draw(t, cam, { ts, hero, off, still, SP, pump, tree, mangal, queue, treeCar, oilPipe, chimB, hose, nozzle, cyc, carQ });
    },
  };
}
