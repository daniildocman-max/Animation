// «Убежище Холодильник» — cutaway story, plasticine characters, 9:16, 30 fps. Times = voice-over times (audio/fridge_voice.mp3).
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
import { FridgeHUD } from './fridge_hud.js';
import { makeHouse, makeFence, makeTree } from './bus_models.js';
import { makeShovel, makeBush } from './well_models.js';
import { V3, sm, metal, RB, box, cyl, shadowAll, FR, makeFridge, puffTex, makeMushroom, makeVent, makeCan, makeRadio, makeFlashlight, makeNewspaper, makePailBucket, makeRoller, makePaintCan, makeLeaf, makeGnome, moundGeo } from './fridge_models.js';

export const DURATION = 50.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time

// ---------- key times (voice) ----------
const T_DIVE = 0.35, T_IN = 0.8, T_SLAM = 1.15, T_ROCKET = 1.55, T_BOOM = 2.68, T_REW = 3.8, T_REW1 = 4.45, T_PAINT0 = 4.72, T_PAINT1 = 5.9, T_GOIN = 6.0, T_FLASH2 = 7.0, T_REFL = 7.82,
  T_PEEK = 9.4, T_PROB = 10.5, T_WAVE = 11.26, T_DUCK = 11.75, T_SPEED = 13.02, T_HIT = 15.9, T_LEAF = 16.64, T_BURY = 17.38, T_LEAP = 18.05, T_IN2 = 18.42, T_TIP = 18.52, T_TIP1 = 18.72, T_LAND = 18.98,
  T_OVER = 19.34, T_FALL = 21.38, T_IRR = 23.06, T_MOUND = 24.36, T_M1 = 26.3, T_K1000 = 28.14, T_CHOKE = 29.62, T_PIPE = 31.06, T_PIPE1 = 32.4, T_BEND = 32.86, T_DUST = 34.2, T_NOT = 35.02,
  T_WAIT = 36.56, T_WEEKS = 37.26, T_LOW = 38.88, T_EVAC = 39.56, T_LIST = 40.62, T_FOOD = 41.96, T_RADIO = 43.1, T_TORCH = 43.36, T_PAPER = 43.64, T_BUCKET = 44.26, T_USEFUL = 44.7, T_END = 46.1;
// story-state time: «Но, постойте» rewinds the hook back to the start (VHS)
const stateT = (t) => (DBT ? DBT : t >= T_REW && t < T_REW1 ? lerp(3.75, 0.9, smooth(seg(t, T_REW, T_REW1))) : t);
const cutaway = (ts) => ts >= T_BURY;

// ---------- layout ----------
const C = V3(-62, 0, -150); // ground zero (far away)
const FS = V3(0, 0, -0.45); // fridge on the surface (front face at z = 0)
const FSU = V3(-2.05, 0, -0.47); // fridge standing next to the pit (bury scene)
const LIE = -Math.PI / 2; // buried fridge lies on its side: top → +x, door still faces the camera
const FB = V3(-1.12, -1.05, -0.47); // buried fridge origin (feet end): spans x -1.12..1.06, y -1.6..-0.5
const FTOP = -0.5; // upper side of the buried fridge
const PIT = { x: [-1.25, 1.25], y: [-1.62, 0], zd: 1.0 };
const SLOT = { x: [0.2, 0.4], z: -0.62 }; // channel for the vent pipe in the section face
const MD = { b0: -2.9, b1: 2.9, t0: -1.45, t1: 1.45, h: 1.25 }; // earth mound
const VX = 0.3, VZ = -0.4, VY0 = -0.98, VY1 = 1.72; // vent pipe
const FLOOR = -1.6 + FR.t; // inside floor of the lying fridge (world y)
const moundK = (ts) => smooth(seg(ts, T_MOUND + 0.05, T_M1));

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.022 }, sat: { value: 1.1 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 } },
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

// ---------- fridge flight (blown away by the shock wave) ----------
const flightU = (ts) => Math.max(0, ts - T_HIT);
function flightPos(ts) { const u = flightU(ts); return V3(FS.x + 1.6 * u + 0.9 * u * u, 2.6 * u + 2.2 * u * u, FS.z + 2.4 * u + 0.4 * u * u); }

// ---------- camera: [t, pos, target, fov, ease] ----------
const WIDE = [[0.85, 1.15, 5.3], [-3.9, 3.3, -13.9], 50];
const CK = [
  [0.0, [1.15, 1.05, 5.9], [-3.9, 3.3, -13.9], 52],
  [1.2, [0.88, 1.15, 5.35], [-3.9, 3.3, -13.9], 50],
  [2.6, [0.6, 1.25, 4.8], [-3.9, 3.3, -13.9], 48],
  [2.95, [1.1, 1.3, 6.6], [-4.0, 3.5, -13.9], 52],
  [3.15, [1.2, 1.25, 6.9], [-4.0, 3.5, -13.9], 52],
  [3.38, [0.9, 1.3, 3.9], [0.0, 1.1, -0.45], 44, 'whip'],
  [3.8, [0.75, 1.24, 3.4], [0.0, 1.1, -0.45], 42],
  [4.45, ...WIDE],
  [4.72, [3.0, 1.2, 4.6], [0.85, 1.0, -0.45], 44, 'whip'],
  [5.95, [1.7, 1.55, 4.9], [0.8, 1.15, -0.45], 44],
  [6.7, [1.6, 1.3, 4.3], [0.2, 1.1, -0.45], 44],
  [7.25, [1.0, 1.3, 6.8], [-4.0, 3.5, -13.9], 50, 'whip'],
  [9.3, [2.1, 0.75, 5.7], [-3.6, 3.7, -13.9], 50],
  [9.6, [1.45, 1.45, 4.1], [0.2, 1.25, -0.45], 44, 'whip'],
  [11.0, [0.85, 1.35, 3.3], [0.2, 1.3, -0.45], 42],
  [11.45, [-1.0, 1.3, 7.6], [-3.5, 3.7, -12.3], 54, 'whip'],
  [12.85, [-0.7, 1.0, 6.5], [-3.3, 3.6, -12.3], 52],
  [13.15, [-1.8, 0.45, 6.4], [-3.0, 3.9, -12.3], 52, 'whip'],
  [14.25, [-1.4, 0.5, 5.8], [-3.0, 3.8, -12.3], 50],
  [14.5, [1.3, 1.0, 3.3], [0.0, 1.2, -0.45], 44, 'whip'],
  [15.2, [1.0, 1.1, 2.9], [0.0, 1.2, -0.45], 42],
  [15.5, [-0.8, 1.2, 7.0], [-3.2, 3.4, -12.3], 54, 'whip'],
  [15.7, [-0.8, 1.2, 7.0], [-3.2, 3.4, -12.3], 54],
  // 15.9 .. 17.38: follow the flying fridge (camAt)
  [17.6, [-0.2, 0.75, 11.6], [-0.2, 0.15, -0.5], 46, 'whip'],
  [18.1, [0.1, 0.9, 10.8], [-0.1, 0.35, -0.5], 46],
  [18.5, [-1.3, 0.85, 9.2], [-1.4, 0.55, -0.5], 46],
  [18.8, [-0.8, 0.3, 8.6], [-0.7, -0.1, -0.5], 46],
  [19.05, [-0.1, -0.2, 7.4], [0.0, -0.7, -0.5], 46],
  [19.4, [-0.6, 0.5, 9.4], [-0.1, -0.1, -0.5], 48],
  [20.9, [0.9, 0.45, 8.6], [0.3, -0.1, -0.5], 48],
  [21.5, [0.2, 0.9, 10.6], [0.2, 0.55, -0.5], 48],
  [22.85, [-0.5, 0.6, 9.4], [0.0, 0.25, -0.5], 48],
  [23.25, [0.5, -0.9, 4.4], [0.1, -1.1, -0.5], 44, 'whip'],
  [24.2, [-0.2, -1.0, 3.9], [0.1, -1.1, -0.5], 44],
  [24.75, [0.9, 0.35, 11.4], [0.3, -0.1, -0.5], 48, 'whip'],
  [28.5, [-0.5, 0.0, 9.8], [0.1, -0.3, -0.5], 48],
  [28.95, [0.5, -1.05, 2.6], [0.66, -1.2, -0.5], 42, 'whip'],
  [30.85, [0.8, -1.15, 2.0], [0.72, -1.22, -0.5], 40],
  [31.25, [-0.3, 0.1, 9.4], [0.3, -0.25, -0.5], 48, 'whip'],
  [33.6, [1.0, 0.3, 8.2], [0.5, 0.1, -0.5], 48],
  [34.1, [1.7, 1.95, 3.0], [0.6, 1.5, -0.4], 40, 'whip'],
  [36.3, [0.1, 1.8, 2.9], [0.6, 1.5, -0.4], 40],
  [36.85, [0.3, 1.5, 11.6], [0.3, -0.2, -0.5], 48, 'whip'],
  [39.2, [0.0, 0.0, 9.4], [0.1, -0.45, -0.5], 48],
  [39.55, [0.95, 2.3, 5.6], [0.1, 1.95, -0.5], 42, 'whip'],
  [40.4, [0.55, 2.2, 4.9], [0.1, 1.95, -0.5], 42],
  [40.75, [0.1, -0.9, 3.7], [0.1, -1.08, -0.5], 44, 'whip'],
  [43.6, [0.75, -0.98, 2.7], [0.6, -1.12, -0.5], 44],
  [44.35, [-0.45, -1.0, 2.3], [-0.68, -1.2, -0.5], 42, 'whip'],
  [44.6, [-0.5, -1.0, 2.2], [-0.7, -1.2, -0.5], 42],
  [44.8, [0.82, -1.1, 2.1], [0.74, -1.2, -0.5], 38, 'whip'],
  [45.25, [0.82, -1.1, 1.9], [0.74, -1.2, -0.5], 36],
  [45.4, [0.05, -0.85, 4.4], [-0.05, -1.1, -0.5], 44, 'whip'],
  [45.95, [-0.1, -0.9, 4.0], [-0.05, -1.1, -0.5], 44],
  [46.3, [-0.4, 2.5, 4.9], [-0.25, 1.85, -0.9], 44, 'whip'],
  [48.2, [0.9, 2.55, 5.3], [-0.15, 1.9, -0.9], 44],
  [50.0, [0.5, 2.8, 6.3], [-0.05, 1.95, -0.9], 46],
];
const BEATS = [1.15, 2.68, 7.82, 10.82, 13.02, 15.98, 18.98, 20.28, 22.32, 23.06, 28.14, 30.16, 32.86, 35.02, 38.88, 39.62, 42.38, 44.26, 45.34, 46.1];
const ROLL = (t) => (t > 11.45 && t < 15.9 ? Math.sin(t * 1.4) * 0.05 * smooth(seg(t, 11.45, 12.5)) : 0) + (t > 29.0 && t < 31.0 ? Math.sin(t * 2.2) * 0.05 : 0) + (t > 23.06 && t < 24.36 ? Math.sin(t * 3) * 0.035 : 0) + (t > 15.9 && t < 17.38 ? 0.12 * Math.sin((t - 15.9) * 3) : 0);
const whipK = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
function camKeys(t) {
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? whipK(u) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
function flightCam(t) { const p = flightPos(t); const c = p.clone().add(V3(0, 1.0, 0)); const u = smooth(seg(t, T_HIT, T_HIT + 0.9)); const base = CK.find((k) => k[0] === 15.7);
  const pos = V3(...base[1]).lerp(V3(2.6 + p.x * 0.35, 1.0 + p.y * 0.25, 4.6 + p.z * 0.7), u); const tg = V3(...base[2]).lerp(c, smooth(seg(t, T_HIT, T_HIT + 0.45)));
  return [t, pos.toArray(), tg.toArray(), lerp(48, 54, u)]; }
function camAt(t) {
  if (t >= T_REW && t < T_REW1) return camKeys(stateT(t));
  if (t >= 15.7 && t < 17.38) return t < T_HIT ? camKeys(t) : flightCam(t);
  if (t >= 17.38 && t < 17.6) { const a = flightCam(17.38), b = CK.find((k) => k[0] === 17.6); const k = whipK(seg(t, 17.38, 17.6)); return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; }
  return camKeys(t);
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfdde8, 60, 360);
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
  const unitSoil = () => { const m = new THREE.Mesh(boxGeo(0, 1, 0, 1, 0, 1, 0.6, (x, y) => depthCol(0, -1.2 + y * 1.0)), soilM); m.geometry.translate(-0.5, -0.5, -0.5); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
  const setBox = (m, x0, x1, y0, y1, z0, z1) => { const ok = x1 - x0 > 0.003 && y1 - y0 > 0.003 && z1 - z0 > 0.003; m.visible = ok; if (!ok) return; m.scale.set(x1 - x0, y1 - y0, z1 - z0); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5a9ee0) }, hor: { value: new THREE.Color(0xdbe8f0) }, eve: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float eve; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, mix(vec3(1.0), vec3(0.62,0.64,0.55), eve), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.55); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x7a6040, 0.95); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35; }
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); sun.position.set(-10, 18, 14); sun.target.position.set(0, -1, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -12, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); fill.position.set(6, 3, 20); scene.add(fill);
  const frontFill = new THREE.DirectionalLight(0xfff0e0, 0.0); frontFill.position.set(2, 5, 20); scene.add(frontFill);
  const blastL = new THREE.DirectionalLight(0xffd0a0, 0); blastL.position.set(C.x, 40, C.z); blastL.target.position.set(0, 0, 0); scene.add(blastL, blastL.target);
  const fridgeL = new THREE.PointLight(0xfff2d8, 0, 3.5, 1.2); scene.add(fridgeL);
  const radL = new THREE.PointLight(0x9aff5a, 0, 3, 1.4); scene.add(radL);
  const torchL = new THREE.SpotLight(0xfff2c8, 0, 4, 0.45, 0.4, 1.2); scene.add(torchL, torchL.target);

  // ---------- ground (section at z = 0) ----------
  const G = new THREE.Group(); scene.add(G);
  { const X0 = -40, X1 = 40, Y0 = -16, Y1 = 0, ZB = -16; const holes = [PIT];
    const xs = [...new Set([X0, X1, ...holes.flatMap((h) => h.x)])].sort((a, b) => a - b), ys = [...new Set([Y0, Y1, ...holes.flatMap((h) => h.y)])].sort((a, b) => a - b);
    const geos = [];
    for (let j = 0; j < ys.length - 1; j++) { let run = null; const my = (ys[j] + ys[j + 1]) / 2;
      const flush = () => { if (run) geos.push(boxGeo(run.x0, run.x1, ys[j], ys[j + 1], ZB, -run.zd)); run = null; };
      for (let i = 0; i < xs.length - 1; i++) { const mx = (xs[i] + xs[i + 1]) / 2; let zd = 0; for (const h of holes) if (mx > h.x[0] && mx < h.x[1] && my > h.y[0] && my < h.y[1]) zd = Math.max(zd, h.zd);
        if (run && run.zd === zd) run.x1 = xs[i + 1]; else { flush(); run = { x0: xs[i], x1: xs[i + 1], zd }; } }
      flush(); }
    const soil = new THREE.Mesh(mergeGeometries(geos), soilM); soil.castShadow = true; soil.receiveShadow = true; G.add(soil); }
  { // back grass with a notch over the pit
    const s = new THREE.Shape(); s.moveTo(-60, 0); s.lineTo(PIT.x[0], 0); s.lineTo(PIT.x[0], PIT.zd); s.lineTo(PIT.x[1], PIT.zd); s.lineTo(PIT.x[1], 0); s.lineTo(60, 0); s.lineTo(60, 70); s.lineTo(-60, 70); s.closePath();
    const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3);
    const m = new THREE.Mesh(g, grassM); m.position.y = 0.003; m.receiveShadow = true; G.add(m); }
  const pitGrass = new THREE.Mesh(new THREE.PlaneGeometry(PIT.x[1] - PIT.x[0], PIT.zd), grassM); pitGrass.rotation.x = -Math.PI / 2; pitGrass.position.set(0, 0.004, -PIT.zd / 2); pitGrass.receiveShadow = true; G.add(pitGrass);
  { const far = new THREE.Mesh(new THREE.PlaneGeometry(1400, 900), new THREE.MeshStandardMaterial({ color: 0x7fa04a, roughness: 1 })); far.rotation.x = -Math.PI / 2; far.position.set(0, -0.03, -500); G.add(far); }
  // front half (surface scenes only)
  const FRONT = new THREE.Group(); scene.add(FRONT);
  { const m = new THREE.Mesh(boxGeo(-40, 40, -16, 0, 0, 16), soilM); m.receiveShadow = true; FRONT.add(m);
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(120, 40), grassM); gp.rotation.x = -Math.PI / 2; gp.position.set(0, 0.003, 20); gp.receiveShadow = true; gp.geometry.attributes.uv.array.forEach((v, i, a) => (a[i] = v * 13)); FRONT.add(gp); }
  // stones and roots in the section face
  { const r = rng(21); const stoneM = sm(0x9a8f80, { flatShading: true, roughness: 0.9 }); const rootM = sm(0x6a4428, { roughness: 1 });
    const inHole = (x, y, pad = 0.15) => x > PIT.x[0] - pad && x < PIT.x[1] + pad && y > PIT.y[0] - pad;
    for (let i = 0; i < 280; i++) { const x = -14 + r() * 28, y = -0.15 - Math.pow(r(), 1.3) * 12; if (inHole(x, y)) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.09, 0), stoneM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); }
    for (let i = 0; i < 50; i++) { let x = -12 + r() * 24, y = -0.05; if (Math.abs(x) < 1.0) continue; const pts = [V3(x, y, 0.004)]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.3; y -= 0.07 + r() * 0.14; pts.push(V3(x, y, 0.004)); } const rt = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.01 + r() * 0.01, 5), rootM); rt.scale.z = 0.4; G.add(rt); }
    // a fossil fish bone + old pipe in the section
    const bone = new THREE.Group(); const bm = sm(0xf0ead8); cyl(bone, 0.02, 0.02, 0.7, bm, 0, 0, 0, 8).rotation.z = Math.PI / 2; for (let k = 0; k < 7; k++) { const rb = cyl(bone, 0.012, 0.012, 0.26, bm, -0.25 + k * 0.08, 0, 0, 6); rb.rotation.z = 0.3; } const sk = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 8), bm); sk.rotation.z = Math.PI / 2; sk.position.x = 0.42; bone.add(sk); bone.position.set(-2.6, -4.2, 0.0); bone.rotation.z = 0.2; G.add(bone); }
  // grass blades (back half in G, front half in FRONT)
  const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
  const bladeM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
  const blades = (N, z0, z1, seed, parent) => { const gr = new THREE.InstancedMesh(bladeG, bladeM, N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(seed); let n = 0; const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44];
    for (let i = 0; i < N * 3 && n < N; i++) { const x = -14 + r() * 28, z = z0 + Math.pow(r(), 1.4) * (z1 - z0); if (Math.abs(z) < 0.01 || (x > PIT.x[0] - 0.05 && x < PIT.x[1] + 0.05 && z > -PIT.zd - 0.05 && z < 0.05)) continue;
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5 + (z > -0.15 && z < 0 ? 0.35 : 0), r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, -0.01, z), q, V3(1, (0.1 + r() * 0.16) * 1.1, 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; }
    gr.count = n; gr.receiveShadow = true; parent.add(gr); return gr; };
  const grassBack = blades(24000, -0.01, -13, 24000, G); blades(14000, 0.01, 7, 333, FRONT);
  { const r = rng(5); const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 400); const m4 = new THREE.Matrix4(), col = new THREE.Color(); let nf = 0; const fc = [0xffffff, 0xffe066, 0xc77dff, 0xff6b6b, 0x74c0fc];
    for (let i = 0; i < 400; i++) { const x = -14 + r() * 28, z = -0.3 - r() * 11; if (Math.abs(x) < 1.2 && z > -1.4) continue; m4.makeTranslation(x, 0.16 + r() * 0.12, z); fl.setMatrixAt(nf, m4); fl.setColorAt(nf, col.setHex(fc[i % 5])); nf++; } fl.count = nf; G.add(fl); }
  // yard: house, fence, trees, bushes, gnome
  const house = makeHouse(7, 5.5, '#f2e2c2', '#2f6a8a', 3); house.position.set(5.5, 0, -11.5); house.rotation.y = -0.35; G.add(house); const roof = house.userData.roof; const roof0 = { p: roof.position.clone(), r: roof.rotation.clone() };
  const fences = [makeFence(-13, -13.5, 13, -13.5), makeFence(9.5, -13.5, 9.5, -0.6)]; fences.forEach((f) => G.add(f));
  const trees = [[-9.0, -3.2, 5.2, 3], [11.5, -8.5, 6, 2], [-12, -4.5, 5.5, 4], [12.5, -5, 5.2, 6], [2.5, -15, 6.5, 5], [4.2, -4.6, 4.6, 7]].map(([x, z, h, s]) => { const tr = makeTree(h, s); tr.position.set(x, 0, z); G.add(tr); return tr; });
  const bushes = [[2.8, -1.9, 0.9, 12], [-2.6, -1.6, 1.0, 13], [7.6, -1.2, 1.1, 11]].map(([x, z, s, sd]) => { const b = makeBush(sd, s); b.position.set(x, 0, z); G.add(b); return b; });
  const gnome = makeGnome(); gnome.position.set(1.6, 0, -1.7); G.add(gnome);
  const mailbox = new THREE.Group(); { cyl(mailbox, 0.04, 0.04, 1.0, sm(0x5a3a22), 0, 0.5, 0, 8); box(mailbox, 0.3, 0.22, 0.45, sm(0x3a7ac8), 0, 1.05, 0, 0.06); box(mailbox, 0.03, 0.14, 0.04, sm(0xe8302a), 0.17, 1.12, 0.1); shadowAll(mailbox); } mailbox.position.set(-3.4, 0, -0.9); G.add(mailbox);
  { const r = rng(9); for (let i = 0; i < 10; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 5 - 12 + r() * 3, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } c.position.set(-120 + i * 30 + r() * 10, 70 + r() * 25, -320 - r() * 80); scene.add(c); } }
  // distant hills + town
  { const r = rng(44); const hm = new THREE.MeshStandardMaterial({ color: 0x6f9a52, roughness: 1, flatShading: true });
    for (let i = 0; i < 9; i++) { const h = new THREE.Mesh(new THREE.SphereGeometry(30 + r() * 30, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), hm); h.position.set(-200 + i * 50 + r() * 20, -3, -190 - r() * 60); h.scale.y = 0.25 + r() * 0.15; G.add(h); }
    const bm = [0x9aa6b8, 0x8a98ac, 0xb0b8c8, 0x7a889c]; for (let i = 0; i < 26; i++) { const w = 3 + r() * 4, hh = 5 + r() * 16; const b = new THREE.Mesh(new THREE.BoxGeometry(w, hh, w), sm(bm[i % 4], { roughness: 0.9 })); b.position.set(C.x - 40 + i * 3.4 + r() * 2, hh / 2, C.z + 12 + r() * 14); G.add(b); } }
  G.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) { o.receiveShadow = true; } });

  // ---------- pit fill, backfill, mound ----------
  const pitFill = unitSoil();
  const backL = unitSoil(), backR = unitSoil(), topL = unitSoil(), topR = unitSoil(), slotBack = unitSoil(), slotFill = unitSoil();
  const MOUND = new THREE.Group(); scene.add(MOUND);
  { const geos = moundGeo(MD.b0, MD.b1, MD.t0, MD.t1, MD.h, -4.6, 0, (x, y) => depthCol(x, y * 0.5 - 0.4), SLOT.x[0], SLOT.x[1], SLOT.z); const m = new THREE.Mesh(mergeGeometries(geos), soilM); m.castShadow = true; m.receiveShadow = true; MOUND.add(m);
    const r = rng(61); for (let i = 0; i < 40; i++) { const x = MD.b0 + 0.3 + r() * (MD.b1 - MD.b0 - 0.6), y = 0.1 + r() * (MD.h - 0.2); const xm = MD.b0 + (MD.t0 - MD.b0) * y / MD.h, xM = MD.b1 + (MD.t1 - MD.b1) * y / MD.h; if (x < xm + 0.1 || x > xM - 0.1 || (x > SLOT.x[0] - 0.08 && x < SLOT.x[1] + 0.08)) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.06, 0), sm(0x9a8f80, { flatShading: true })); st.position.set(x, y, 0.0); st.scale.z = 0.5; MOUND.add(st); } }
  const moundTopY = (x, ts) => { const k = moundK(ts); if (k <= 0) return 0; const ax = Math.abs(x); const h = MD.h * k; if (ax < MD.t1) return h; if (ax > MD.b1) return 0; return h * (MD.b1 - ax) / (MD.b1 - MD.t1); };

  // ---------- fridge ----------
  const fridge = makeFridge(); scene.add(fridge); const FU = fridge.userData;
  const dent = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), sm(0x2a2a2a)); dent.visible = false;
  // shelf contents (supplies)
  const pops = []; const pop = (obj, t0, parent) => { parent.add(obj); pops.push({ obj, t0, s: obj.scale.clone() }); obj.visible = false; return obj; };
  const SZ = -0.15; // front strip of the lying fridge's floor
  const cans = [[-0.32, 0xd8302a, 0], [-0.21, 0x3a8ae8, 1], [-0.265, 0x3ac85a, 2]].map(([x, c, i], k) => { const cn = makeCan(c, i); cn.position.set(x, FLOOR + (k === 2 ? 0.112 : 0), SZ); return pop(cn, T_FOOD + k * 0.08, scene); });
  const sausage = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.22, 6, 12), sm(0xb8503a)); sausage.rotation.z = Math.PI / 2; sausage.position.set(-0.02, FLOOR + 0.035, SZ + 0.02); pop(sausage, T_FOOD + 0.2, scene);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.26, 14), new THREE.MeshStandardMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.6, roughness: 0.1 })); water.rotation.set(0, 0.3, Math.PI / 2); water.position.set(-0.6, FLOOR + 0.05, SZ - 0.02); pop(water, T_FOOD + 0.25, scene);
  const radio = makeRadio(); radio.scale.setScalar(0.72); radio.position.set(0.84, FLOOR, -0.2); radio.rotation.y = -0.25; pop(radio, T_RADIO, scene);
  const torch = makeFlashlight(); torch.position.set(0.22, FLOOR + 0.04, SZ); torch.rotation.y = 0.4; pop(torch, T_TORCH, scene);
  const bucket = makePailBucket(); bucket.scale.setScalar(0.8); bucket.position.set(-0.84, FLOOR, -0.45); pop(bucket, T_BUCKET, scene);
  const paper = makeNewspaper(); scene.add(paper); paper.visible = false;
  const heldCan = makeCan(0xd8302a, 0); scene.add(heldCan); heldCan.visible = false;
  const spoon = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.12, 4, 8), metal(0xd0d0d0)); scene.add(spoon); spoon.visible = false;
  const finalBucket = makePailBucket(); scene.add(finalBucket); finalBucket.visible = false;
  // paint props
  const roller = makeRoller(); const paintCan = makePaintCan(); paintCan.position.set(1.45, 0, 0.55); scene.add(paintCan); paintCan.userData.keep = true;
  // vent pipe
  const vent = makeVent(VX, VY0, VY1, VZ); scene.add(vent); const VU = vent.userData;
  // mushroom + rocket
  const mush = makeMushroom(); mush.position.copy(C); mush.scale.setScalar(2.0); scene.add(mush);
  const rocket = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.8, 3.2, 6, 14), sm(0x3a4a3a, { metalness: 0.5, roughness: 0.4 })); rocket.add(b); rocket.scale.setScalar(1.6); for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.2, 1.2), sm(0x2a2a2a)); f.position.y = 1.9; f.rotation.y = i * Math.PI / 2; f.translateZ(0.6); rocket.add(f); } const fl = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3, 12), new THREE.MeshBasicMaterial({ color: 0xffc860, toneMapped: false, fog: false })); fl.position.y = 4.0; rocket.add(fl); rocket.traverse((o) => { if (o.material) o.material.fog = false; }); } scene.add(rocket);
  // puffs
  const puffT = puffTex();
  const mkPuff = (col, op) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: col, transparent: true, opacity: op, depthWrite: false })); p.visible = false; scene.add(p); return p; };
  const smoke = []; for (let i = 0; i < 24; i++) smoke.push(mkPuff(0x4a4a4a, 0.7));
  const dust = []; for (let i = 0; i < 16; i++) dust.push(mkPuff(0xd8c0a0, 0.7));
  const trail = []; for (let i = 0; i < 18; i++) trail.push(mkPuff(0xffffff, 0.8));
  const wall = []; for (let i = 0; i < 220; i++) { const p = mkPuff(0xb89a7a, 0.9); p.material.fog = false; wall.push(p); }
  const engulf = []; for (let i = 0; i < 46; i++) engulf.push(mkPuff(0xc8b090, 0.9));
  // shock front: translucent hemisphere with a bright, distorted fresnel edge
  const domeMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: { time: { value: 0 }, op: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vW; varying vec3 vL; void main(){ vL = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float time, op; varying vec3 vN; varying vec3 vW; varying vec3 vL; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ float rim = 1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW))); float band = 0.5 + 0.5 * sin(vL.y * 40.0 - time * 8.0 + sin(vL.x * 13.0) * 2.0);
        float a = (pow(rim, 4.0) * 0.55 + 0.06 + 0.05 * band) * op * smoothstep(0.0, 0.08, vL.y); vec3 c = mix(vec3(1.0, 0.96, 0.9), vec3(1.0, 0.85, 0.65), band);
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 32, 0, Math.PI * 2, 0, Math.PI / 2), domeMat); dome.renderOrder = 2; scene.add(dome);
  const overDust = []; for (let i = 0; i < 70; i++) overDust.push(mkPuff(0xb8a080, 0.85));
  const clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.06, 0), sm(0x7a5434, { roughness: 1, flatShading: true }), 60); clods.frustumCulled = false; scene.add(clods);
  // fallout specks + dust near the vent mouth
  const NF = 700; const fall = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.03, 1), new THREE.MeshStandardMaterial({ color: 0x9aa070, emissive: 0x9aff3a, emissiveIntensity: 0.9, roughness: 1 }), NF); fall.frustumCulled = false; scene.add(fall);
  const FD = []; { const r = rng(123); for (let i = 0; i < NF; i++) FD.push({ x: -8 + r() * 16, z: -0.08 - Math.pow(r(), 1.5) * 7, t0: T_FALL - 0.4 + r() * 2.8, v: 2.2 + r() * 1.2, ph: r() * 6, late: r() < 0.25 }); FD.forEach((d) => { if (d.late) d.t0 = T_MOUND + 1.6 + hash(d.x * 7) * 1.5; }); }
  const ND = 26; const vdust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.022, 1), new THREE.MeshStandardMaterial({ color: 0x9aa070, emissive: 0x9aff3a, emissiveIntensity: 1.0, roughness: 1 }), ND); vdust.frustumCulled = false; scene.add(vdust);
  // flying debris
  const leaf = makeLeaf(); scene.add(leaf);
  const debris = []; { const r = rng(77); const pl = sm(0xf2ede0); for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.1, 0.03), pl); m.castShadow = true; scene.add(m); debris.push({ m, kind: 'plank', y: 0.6 + r() * 2.4, z: -1.5 - r() * 4, d: r() * 1.0, sp: r() }); }
    for (let i = 0; i < 10; i++) { const l = makeLeaf(); l.scale.setScalar(1.5); scene.add(l); debris.push({ m: l, kind: 'leaf', y: 0.4 + r() * 3.0, z: -0.8 - r() * 4, d: r() * 1.3, sp: r() }); }
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.12, 10, 22), sm(0x1a1a1a)); scene.add(tire); debris.push({ m: tire, kind: 'tire', y: 1.4, z: -2.5, d: 0.35, sp: 0.5 });
    debris.push({ m: gnome, kind: 'gnome', y: 2.2, z: -1.7, d: 0.15, sp: 0.2 }); debris.push({ m: mailbox, kind: 'mail', y: 1.0, z: -0.9, d: 0.55, sp: 0.8 }); }

  // ---------- characters ----------
  const hero = new Char3D({ smooth: true, coat: '#3a8ae8', pants: '#3a3a4a', shoes: '#f2f2f2', sole: '#e8302a', coatLen: 0, hair: '#6a3a1a', skin: '#f2c49b', cuff: '#3a8ae8' }); scene.add(hero.group); hero.group.scale.setScalar(0.75);
  { const hood = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.07, 10, 20), sm(0x2f74c8)); hood.rotation.x = Math.PI / 2 - 0.3; hood.position.set(0, 0.66, -0.07); hood.scale.set(1.1, 1, 0.8); hero.spine.add(hood);
    for (const s of [-1, 1]) cyl(hero.spine, 0.012, 0.012, 0.2, sm(0xffffff), s * 0.06, 0.5, 0.16, 6);
    const pocket = new THREE.Mesh(RB(0.26, 0.12, 0.03, 0.02), sm(0x2f74c8)); pocket.position.set(0, 0.17, 0.155); hero.spine.add(pocket);
    const logo = new THREE.Mesh(new THREE.CircleGeometry(0.06, 20), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (g) => { g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(64, 64, 10, 0, 7); g.fill(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 3; g.beginPath(); g.moveTo(64, 64); g.arc(64, 64, 52, a - 0.5, a + 0.5); g.closePath(); g.fill(); } g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(64, 64, 18, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(64, 64, 10, 0, 7); g.fill(); }), roughness: 0.6 })); logo.position.set(0.09, 0.43, 0.168); hero.spine.add(logo); }
  // charred afro (hook gag)
  const afro = new THREE.Group(); { const am = sm(0x141210, { roughness: 1 }); const r = rng(8); for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17 + r() * 0.06, 2), am); const a = r() * 6.28, e = r() * 1.2; b.position.set(Math.cos(a) * 0.3 * Math.cos(e), 0.45 + Math.sin(e) * 0.3, Math.sin(a) * 0.28 * Math.cos(e) - 0.05); afro.add(b); } afro.visible = false; hero.head.add(afro); }
  // rescuer in a hazmat suit
  const res = new Char3D({ smooth: true, coat: '#ffd21f', pants: '#ffd21f', shoes: '#2a2a2a', sole: '#1a1a1a', coatLen: 0, hair: '#3a2a1a', skin: '#f2c49b', cuff: '#2a2a2a' }); scene.add(res.group); res.group.scale.setScalar(0.8);
  { const hm = sm(0xffd21f); const hood = new THREE.Mesh(new THREE.SphereGeometry(0.4, 28, 18, Math.PI / 2 + 1.15, Math.PI * 2 - 2.3, 0, Math.PI * 0.8), hm); hood.material.side = THREE.DoubleSide; hood.position.set(0, 0.3, -0.04); hood.scale.set(1.0, 1.08, 1.0); res.head.add(hood); res.hair.visible = false;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 10, 32), sm(0x2a2a2a)); rim.position.set(0, 0.3, 0.22); rim.scale.set(0.95, 1.05, 1); res.head.add(rim);
    for (const sx of [-1, 1]) { const gr = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 8, 20), sm(0x2a2a2a)); gr.position.set(sx * 0.125, 0.32, 0.28); gr.rotation.y = sx * 0.35; res.head.add(gr); const gl = new THREE.Mesh(new THREE.CircleGeometry(0.07, 20), new THREE.MeshStandardMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.3, roughness: 0.05 })); gl.position.copy(gr.position).add(V3(0, 0, 0.012)); gl.rotation.y = sx * 0.35; res.head.add(gl); }
    const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.1, 18), sm(0x2a2a2a)); mask.rotation.x = Math.PI / 2; mask.position.set(0, 0.14, 0.31); res.head.add(mask); const flt = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 18), sm(0x5a5a5a)); flt.rotation.x = Math.PI / 2; flt.position.set(0, 0.14, 0.38); res.head.add(flt);
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.35, 6, 12), metal(0xc8c8c8)); tank.position.set(0, 0.35, -0.22); res.spine.add(tank);
    const badgeT = canvasTex(128, 128, (g) => { g.fillStyle = '#ffd21f'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#111'; g.beginPath(); g.arc(64, 64, 10, 0, 7); g.fill(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 3; g.beginPath(); g.moveTo(64, 64); g.arc(64, 64, 52, a - 0.5, a + 0.5); g.closePath(); g.fill(); } g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(64, 64, 18, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(64, 64, 10, 0, 7); g.fill(); });
    const bd = new THREE.Mesh(new THREE.CircleGeometry(0.08, 20), new THREE.MeshStandardMaterial({ map: badgeT })); bd.position.set(-0.09, 0.45, 0.17); res.spine.add(bd);
    const meter = new THREE.Group(); box(meter, 0.12, 0.18, 0.06, sm(0xe8a020), 0, -0.09, 0, 0.02); box(meter, 0.08, 0.05, 0.01, new THREE.MeshBasicMaterial({ color: 0x7aff6a, toneMapped: false }), 0, -0.06, 0.032); res.hands[1].add(meter); meter.position.set(0, -0.05, 0.03); }
  const people = [hero, res];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshBasicMaterial || o.material.map) return; const m = o.material; done.add(m); m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  // hero material colours (for charring / radiation glow)
  const heroMats = []; hero.group.traverse((o) => { if (o.isMesh && o !== hero.faceMesh && o.material.color && !heroMats.includes(o.material)) heroMats.push(o.material); }); const heroCols = heroMats.map((m) => m.color.clone());
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); };
  const shovel = makeShovel(); holdIn(shovel, hero, 1, 0.35);
  holdIn(roller, hero, 0, 0); roller.rotation.set(-0.3, 0, 0); roller.position.set(0, 0.02, 0.0);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.85; composer.addPass(ao);
    // AO only from opaque geometry: sprites / transparent smoke / sky would otherwise show up as black quads
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; } const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.32, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new FridgeHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const SIT_BUCKET = { legR: [1.4, 0.12], legL: [1.4, 0.16], kneeR: 1.45, kneeL: 1.45, hipY: -0.4 };
  const HUG = { legR: [1.9, 0.12], legL: [1.9, 0.12], kneeR: 2.5, kneeL: 2.5, hipY: -0.8, spine: [0.25, 0, 0], armR: [1.15, 0.05, 0], armL: [1.15, 0.05, 0], elbowR: 1.0, elbowL: 1.0, head: [-0.05, 0, 0] };
  const DIG = (ts, ph = 0) => { const sw = Math.sin((ts - ph) * 11); return { spine: [0.45 + sw * 0.15, 0, 0], armR: [1.0 + sw * 0.45, 0.1, 0], elbowR: 0.5, armL: [0.8 + sw * 0.45, -0.1, 0], elbowL: 0.6, kneeR: 0.35, kneeL: 0.35, hipY: -0.07, legR: [0.25, 0.05], legL: [0.35, 0.05], head: [-0.1, 0, 0] }; };
  const place = (ch, x, y, z, ry, parent = scene) => { if (ch.group.parent !== parent) parent.add(ch.group); ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const IN_Y = FR.feet + FR.t; // inside floor (fridge local)
  const inF = (x = 0, z = 0.02, ry = 0, dy = 0) => place(hero, x, IN_Y + dy, z, ry, fridge);
  // lying on the back in the buried fridge: head → +x on a pillow, knees up, face turned to the camera (head turn)
  const LX = -0.885, LY = FLOOR + 0.135, LZ = -0.47;
  const lie = (dx = 0, dy = 0, dz = 0) => { place(hero, LX + dx, LY + dy, LZ + dz, 0); hero.group.rotation.set(-Math.PI / 2, -Math.PI / 2, 0, 'YXZ'); };
  const HEADL = (turn = 1.25, nod = 0.35, tilt = 0) => [nod, turn, tilt];
  const LP = (o = {}) => ({ legR: [0.95, 0.04], legL: [0.8, 0.1], kneeR: 1.95, kneeL: 1.75, armR: [0.35, 0.18, 0], armL: [0.45, 0.2, 0], elbowR: 1.2, elbowL: 1.35, head: HEADL(), ...o });
  const CURL = { legR: [1.75, 0.08], legL: [1.65, 0.1], kneeR: 2.35, kneeL: 2.35, spine: [0.22, 0, 0], armR: [1.05, 0.05, 0], armL: [1.05, 0.05, 0], elbowR: 1.3, elbowL: 1.3, head: HEADL(1.2, 0.45) };
  const PINCH = { armL: [1.05, -0.25, 0], elbowL: 2.35 }; // camera-side hand pinches the nose
  const pillow = new THREE.Mesh(RB(0.36, 0.075, 0.44, 0.035), sm(0xeaf2ff, { roughness: 0.8 })); pillow.position.set(0.66, FLOOR + 0.035, LZ); pillow.castShadow = pillow.receiveShadow = true; scene.add(pillow);
  const talk = (t, on = true) => (on && Math.sin(t * 19) > -0.1 ? 'open' : 'flat');

  // fridge transform & door
  function fridgeState(ts) {
    let p = FS.clone(), rx = 0, rz = 0, ry = 0, sy = 1, door = 0;
    if (ts < T_HIT) {
      if (ts > T_SLAM && ts < 1.6) rz = wobble(ts, T_SLAM, 4, 6) * 0.05;
      if (ts > T_BOOM && ts < 3.8) { rz = wobble(ts, T_BOOM, 3, 4) * 0.12; p.y += Math.max(0, Math.sin(seg(ts, T_BOOM, 2.95) * Math.PI)) * 0.15; }
      if (ts > T_FLASH2 && ts < 7.8) rz = wobble(ts, T_FLASH2, 3, 5) * 0.06;
      if (ts > T_DUCK + 0.3) { const k = smooth(seg(ts, 12.3, T_HIT)); rz = Math.sin(ts * 47) * 0.02 * k; p.x += Math.sin(ts * 39) * 0.02 * k; }
      // door
      if (ts < T_DIVE) door = -1.9 * smooth(seg(ts, 0.0, 0.2) + 1); else if (ts < T_SLAM) door = -1.9 * (1 - smooth(seg(ts, 0.85, T_SLAM)));
      if (ts > T_BOOM + 0.05 && ts < 3.8) door = -1.25 - wobble(ts, T_BOOM + 0.3, 1.5, 3) * 0.3;
      if (ts > T_GOIN - 0.05 && ts < 6.65) door = -1.9 * smooth(seg(ts, T_GOIN - 0.05, 6.15)) * (1 - smooth(seg(ts, 6.45, 6.62)));
      if (ts > T_PEEK - 0.1 && ts < T_DUCK + 0.45) door = -1.35 * smooth(seg(ts, T_PEEK - 0.1, 9.55)) * (1 - smooth(seg(ts, T_DUCK + 0.18, T_DUCK + 0.42)));
    } else if (ts < T_BURY) { // flying
      const u = flightU(ts); p = flightPos(ts); rz = -1.6 * u - 0.5 * u * u; rx = 0.9 * u; door = -0.4 - 0.9 * Math.abs(Math.sin(u * 7));
    } else if (ts < T_TIP) { p = FSU.clone(); door = ts > 17.95 && ts < 18.52 ? -1.9 * smooth(seg(ts, 17.95, 18.1)) * (1 - smooth(seg(ts, T_IN2, 18.5))) : 0;
      if (ts > T_IN2 && ts < T_TIP) rz = Math.sin(seg(ts, T_IN2, T_TIP) * Math.PI * 3) * 0.02;
    } else if (ts < T_LAND) { // tips over into the pit (pivot: bottom-right corner), slides, drops
      const Qx = FSU.x + FR.W / 2;
      if (ts < T_TIP1) { const a = LIE * easeIn(seg(ts, T_TIP, T_TIP1)); rz = a; p = V3(Qx - FR.W / 2 * Math.cos(a), -FR.W / 2 * Math.sin(a), FSU.z); }
      else { rz = LIE; const u = seg(ts, T_TIP1, T_LAND); const kx = smooth(Math.min(1, u / 0.3)), ky = easeIn(clamp((u - 0.22) / 0.78)); p = V3(lerp(Qx, FB.x, kx), lerp(FR.W / 2, FB.y, ky), FSU.z); }
    } else { p = FB.clone(); rz = LIE; sy = 1 - wobble(ts, T_LAND, 4, 7) * 0.06; }
    return { p, rx, ry, rz, sy, door };
  }

  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; shovel.visible = false; roller.visible = false; afro.visible = false; paper.visible = false; heldCan.visible = false; spoon.visible = false; finalBucket.visible = false;
    let charK = 0, glow = 0;
    if (ts < T_DIVE) { // sprint to the open fridge
      const u = ts / T_DIVE; place(hero, lerp(1.05, 0.5, u), 0, lerp(0.85, 0.6, u), -0.7); p = walkPose(ts * 16, 0.6, 1); f = { eyes: 'wide', mouth: 'scream', brow: 'worried' };
    } else if (ts < T_IN) { // dive in, spin to face out
      const u = seg(ts, T_DIVE, T_IN); const a = V3(0.5, 0, 0.6), m = V3(0.05, 0.45, 0.75), b = FS.clone().add(V3(0, IN_Y, 0.02)); const k = smooth(u); const pos = a.clone().multiplyScalar((1 - k) * (1 - k)).add(m.clone().multiplyScalar(2 * k * (1 - k))).add(b.clone().multiplyScalar(k * k)); place(hero, pos.x, pos.y, pos.z, lerp(-0.7, -Math.PI * 2, k));
      p = { legR: [0.6, 0.1], legL: [0.4, 0.1], kneeR: 1.5, kneeL: 1.3, spine: [0.5 * (1 - u), 0, 0], armR: [2.9, 0.25, 0], armL: [2.9, 0.25, 0], elbowR: 0.1, elbowL: 0.1, head: [-0.2, 0, 0] }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'up' };
    } else if (ts < 1.2) { // pull the door shut
      inF(0.05, 0.05); const k = smooth(seg(ts, 0.85, T_SLAM)); p = { armR: [1.3, 0.9 - k * 0.6, 0], elbowR: 0.2 + k * 0.9, armL: [0.3, 0.2, 0], spine: [0.05, 0, -0.08], head: [0, -0.3, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
    } else if (ts < T_BOOM + 0.05) { inF(); hero.group.visible = false; // hidden behind the door
    } else if (ts < T_REW) { // charred
      inF(0.05, 0.08); charK = 1; afro.visible = true; const bl = (ts % 1.1) > 1.0; p = { armR: [0.15, 0.25, 0], armL: [0.15, 0.25, 0], head: [0, 0, Math.sin(ts * 3) * 0.05] }; f = { eyes: bl ? 'closed' : 'open', mouth: ts > 3.2 && ts < 3.5 ? 'o' : 'flat', brow: 'flat' };
      if (ts > 3.25 && ts < 3.55) { p.spine = [0.25, 0, 0]; p.head = [0.2, 0, 0]; f.eyes = 'squeeze'; }
    } else if (ts < T_REW1) { inF(); hero.group.visible = false;
    } else if (ts < T_GOIN) { // painting the fridge white
      place(hero, 1.72, 0, -0.2, -1.2); roller.visible = ts > T_REW1; const pk = seg(ts, T_PAINT0, T_PAINT1); const sw = Math.sin(ts * 14) * 0.18;
      const up = lerp(0.9, 2.1, pk); p = { armR: [up + sw, -0.05, 0], elbowR: 0.25, armL: [up + sw - 0.15, 0.25, 0], elbowL: 0.6, spine: [0.05, 0, 0], head: [-0.15 - pk * 0.2, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts < T_PAINT0) { p = { armR: [0.45, 0.1, 0], elbowR: 0.3, armL: [0.9, 0.5, 0], elbowL: 1.5 }; f = { eyes: 'open', mouth: 'smile', brow: 'up' }; }
      if (ts > T_PAINT1 - 0.05) { p = { armR: [0.4, 0.1, 0], elbowR: 0.3, armL: [1.3, 0.3, 0], elbowL: 1.3 }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < 6.5) { // walk round to the front of the fridge, then hop in backwards
      const A = V3(1.72, 0, -0.2), M = V3(0.5, 0, 0.66), B = FS.clone().add(V3(0, IN_Y, 0.02));
      if (ts < 6.3) { const u = smooth(seg(ts, 6.02, 6.3)); const pos = A.clone().lerp(M, u); place(hero, pos.x, 0, pos.z, lerp(-1.2, -0.98, u)); p = u > 0 && u < 1 ? walkPose(ts * 18, 0.55, 0.4) : { armR: [0.4, 0.1, 0], elbowR: 0.3, armL: [1.3, 0.3, 0], elbowL: 1.3 }; }
      else { const u = smooth(seg(ts, 6.3, 6.47)); const pos = M.clone().lerp(B, u); pos.y += Math.sin(u * Math.PI) * 0.28; place(hero, pos.x, pos.y, pos.z, lerp(-0.98, 0, u));
        p = u < 1 ? { legR: [0.5, 0.1], legL: [0.2, 0.1], kneeR: 1.0, kneeL: 0.6, armR: [1.2, 0.3, 0], armL: [1.2, 0.3, 0] } : { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0] }; }
      f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < T_PEEK) { inF(); hero.group.visible = false;
    } else if (ts < T_DUCK + 0.32) { // peek out through the open door (lean forward, never sideways into the walls)
      const k = smooth(seg(ts, T_PEEK, 9.65)), back = smooth(seg(ts, T_DUCK, T_DUCK + 0.15)); inF(0.18, lerp(0.05, 0.28, k * (1 - back)), 0.15);
      p = { spine: [0.22 * k * (1 - back), 0, 0], armL: [1.3 * k, 0.25, 0], elbowL: 1.4 * k, armR: [0.2, 0.15, 0], head: [0.05, 0.25 * k, 0] }; f = { eyes: 'happy', mouth: 'grin' };
      if (ts > T_PROB) { p.armL = [0.4, 0.3, 0]; p.elbowL = 0.4; p.head = [-0.15, 0.5, 0]; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
      if (ts > T_WAVE) { p = { spine: [0.18 * (1 - back), 0, 0], armR: [0.6, 0.45, 0], elbowR: 1.6, armL: [0.6, 0.45, 0], elbowL: 1.6, head: [-0.1, 0.45 * (1 - back), 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
    } else if (ts < 16.05) { inF(); hero.group.visible = false;
    } else if (ts < T_BURY) { // flying, screaming, clinging to the shelf
      inF(0.0, 0.05); const sh = Math.sin(ts * 40) * 0.05; p = { armR: [2.9, 0.35, 0], armL: [2.9, 0.35, 0], elbowR: 0.4, elbowL: 0.4, legR: [0.3 + sh, 0.2], legL: [-0.2 - sh, 0.2], kneeR: 0.6, kneeL: 0.3, head: [-0.2, sh, 0] }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'up' };
    } else if (ts < T_LEAP) { // digging the pit (right of it; the fridge stands on the left)
      place(hero, 1.72, 0, -0.55, -1.25); shovel.visible = ts < T_LEAP - 0.12; p = DIG(ts); p.spine = [0.6 + Math.sin(ts * 11) * 0.15, 0, 0]; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > T_LEAP - 0.12) { const c = smooth(seg(ts, T_LEAP - 0.12, T_LEAP)); p = { spine: [0.35 * c, 0, 0], hipY: -0.22 * c, legR: [0.6 * c, 0.1], legL: [0.6 * c, 0.1], kneeR: 1.2 * c, kneeL: 1.2 * c, armR: [-0.6 * c, 0.2, 0], armL: [-0.6 * c, 0.2, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    } else if (ts < T_IN2 + 0.1) { // leap over the pit, land in front of the fridge, hop in backwards
      const A = V3(1.72, 0, -0.55), M = V3(FSU.x + 0.05, 0, 0.66), B = V3(FSU.x, IN_Y, FSU.z + 0.02);
      if (ts < 18.3) { const u = seg(ts, T_LEAP, 18.3); const pos = A.clone().lerp(M, smooth(u)); pos.y += Math.sin(u * Math.PI) * 1.0; place(hero, pos.x, pos.y, pos.z, -1.4);
        p = { legR: [0.9, 0.1], legL: [-0.4, 0.1], kneeR: 1.2, kneeL: 0.5, armR: [2.7, 0.3, 0], armL: [2.7, 0.3, 0], elbowR: 0.2, elbowL: 0.2 }; f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; }
      else { const u = smooth(seg(ts, 18.3, T_IN2)); const pos = M.clone().lerp(B, u); pos.y += Math.sin(u * Math.PI) * 0.22; place(hero, pos.x, pos.y, pos.z, lerp(-1.4, 0, u));
        p = { legR: [0.5, 0.1], legL: [0.2, 0.1], kneeR: 1.0 * (1 - u), kneeL: 0.6 * (1 - u), armR: [0.8, 0.5, 0], armL: [0.8, 0.5, 0], elbowR: 0.6 }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_LAND) { hero.group.visible = false;
    } else if (ts < T_END) { // lying on the back inside the buried fridge
      lie(); const br = Math.sin(t * 2.4) * 0.025; p = LP({ spine: [br, 0, 0] }); f = { eyes: 'open', mouth: 'smile' };
      if (ts < T_OVER - 0.25) { const k = smooth(seg(ts, 19.25, 19.4)); p = LP({ armL: [lerp(0.45, 1.5, k), lerp(0.2, -0.1, k), 0], elbowL: lerp(1.35, 1.6, k) }); f = ts < 19.2 ? { eyes: 'dizzy', mouth: 'wavy' } : { eyes: 'happy', mouth: 'grin' }; }
      else if (ts < 20.6) { const sh = Math.sin(ts * 50) * 0.02; p = { ...CURL, spine: [0.22 + sh, 0, sh], head: HEADL(1.2, 0.45, sh * 2) }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; }
      else if (ts < T_FALL) { p = LP({ armL: [1.5, -0.1, 0], elbowL: 1.6, armR: [1.3, 0.2, 0], elbowR: 1.4 }); f = { eyes: 'happy', mouth: 'grin' }; }
      else if (ts < T_IRR) { p = LP({ head: HEADL(0.55, 0.3), armL: [0.9, 0.3, 0], elbowL: 1.9 }); f = { eyes: 'open', mouth: 'o', brow: 'worried' }; }
      else if (ts < T_MOUND) { glow = smooth(seg(ts, T_IRR, T_IRR + 0.3)); const sh = Math.sin(ts * 30) * 0.03; p = { ...CURL, spine: [0.22, 0, sh], head: HEADL(1.2, 0.45, sh * 3) }; f = { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' }; }
      else if (ts < T_K1000) { glow = 1 - smooth(seg(ts, 26.6, T_K1000)); p = LP({ head: HEADL(0.55, 0.3), armL: [0.8, 0.3, 0], elbowL: 1.6 }); f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
      else if (ts < 28.75) { const pm = Math.abs(Math.sin(ts * 12)) * 0.35; p = LP({ armL: [1.55 + pm, -0.05, 0], elbowL: 0.4, armR: [1.55 + pm, -0.05, 0], elbowR: 0.4 }); f = { eyes: 'happy', mouth: 'grin' }; }
      else if (ts < 31.0) { const sw = Math.sin(ts * 6) * 0.1; p = LP({ armR: [1.15, -0.2, 0], elbowR: 2.3, armL: [1.15, -0.2, 0], elbowL: 2.3, spine: [0.1 + sw * 0.5, 0, sw * 0.5], head: HEADL(1.25, 0.35, sw), legR: [0.95 + sw * 2, 0.04], legL: [0.8 - sw * 2, 0.1] }); f = { eyes: ts > T_CHOKE ? 'squeeze' : 'open', mouth: ts > T_CHOKE ? (Math.sin(ts * 14) > 0 ? 'scream' : 'wavy') : 'flat', brow: 'worried' }; }
      else if (ts < T_PIPE1) { const k = Math.sin(ts * 9) * 0.05; const up = smooth(seg(ts, 31.0, 31.25)); p = LP({ armL: [lerp(0.45, 1.6, up), lerp(0.2, -0.25, up) + k, 0], elbowL: lerp(1.35, 0.1, up), armR: [lerp(0.35, 1.6, up), lerp(0.18, 0.05, up) - k, 0], elbowR: lerp(1.2, 0.2, up), head: HEADL(0.8, 0.3) }); f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      else if (ts < T_WAIT) { const b2 = smooth(seg(ts, 32.95, 33.3)) * (1 - smooth(seg(ts, 33.6, 34.0))); p = LP({ armR: [0.35 + b2 * 1.3, 0.18 + 0.6 * b2, 0], armL: [0.45 + b2 * 1.3, 0.2 + 0.6 * b2, 0], elbowR: 1.2 - b2, elbowL: 1.35 - b2, spine: [-0.05 * b2, 0, 0] }); f = { eyes: ts > 32.9 ? 'happy' : 'squeeze', mouth: b2 > 0.3 ? 'o' : ts > 32.9 ? 'grin' : 'wavy' }; }
      else if (ts < T_LIST) { const bb = Math.sin(ts * 2) * 0.04; p = LP({ armR: [0.55, 0.3, 0], elbowR: 1.7, armL: [0.6, 0.3, 0], elbowL: 1.75, spine: [bb, 0, 0], head: HEADL(1.0, 0.4 + bb) }); f = { eyes: 'closed', mouth: 'blow' };
        if (ts > T_EVAC + 0.15) { p = LP({ head: HEADL(0.6, 0.25), armL: [0.9, 0.3, 0], elbowL: 0.8 }); f = { eyes: 'wide', mouth: 'o', brow: 'up' }; } }
      else if (ts < T_FOOD) { const k = smooth(seg(ts, T_LIST, 41.0)); const w = Math.sin(ts * 9) * 0.15 * k; p = LP({ armR: [0.35 + k * 1.2, 0.18 + w, 0], elbowR: 1.2 - k * 0.8, armL: [0.45 + k * 1.2, 0.2 - w, 0], elbowL: 1.35 - k * 0.8 }); f = { eyes: 'happy', mouth: 'grin' }; }
      else if (ts < T_PAPER) { heldCan.visible = ts > T_FOOD + 0.1; spoon.visible = heldCan.visible; const ch = Math.sin(ts * 20) > 0; const lift = Math.max(0, Math.sin((ts - 42.1) * 5)); p = LP({ armR: [1.15, 0.25, 0], elbowR: 1.2, armL: [1.0 + lift * 0.3, -0.1, 0], elbowL: 1.4 + lift * 0.7 }); f = { eyes: 'happy', mouth: ch ? 'grin' : 'flat' };
        if (ts > T_RADIO) { p.head = HEADL(1.25 + 0.12 * Math.sin(ts * 8), 0.35); f = { eyes: 'happy', mouth: 'smile' }; } }
      else if (ts < T_BUCKET + 0.1) { paper.visible = true; p = LP({ armR: [1.45, 0.25, 0], elbowR: 0.75, armL: [1.45, 0.25, 0], elbowL: 0.75, head: HEADL(0.7, 0.35) }); f = { eyes: 'open', mouth: 'smile' }; }
      else if (ts < T_USEFUL) { p = LP({ head: HEADL(1.0, 0.75) }); f = { eyes: 'open', mouth: 'o', brow: 'up' }; } // peeks down at the bucket
      else if (ts < 45.34) { const k = smooth(seg(ts, T_USEFUL, 44.9)); p = LP({ head: HEADL(lerp(1.0, 1.35, k), lerp(0.75, 0.3, k)), armL: [1.3, 0.15, 0], elbowL: 1.9 }); f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; } // sly look at the viewer
      else { const fan = Math.abs(Math.sin(ts * 14)); p = LP({ ...PINCH, armR: [1.3, 0.3 + fan * 0.3, 0], elbowR: 0.4 + fan * 0.6, head: HEADL(1.3, 0.3) }); f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; } // the bucket stinks
    } else { // final: bursts out of the mound with the stinky bucket held at arm's length
      const u = seg(ts, T_END, 46.6); const y = u < 1 ? lerp(MD.h - 1.0, MD.h, easeOut(u)) + Math.sin(u * Math.PI) * 0.5 : MD.h; const turn = smooth(seg(ts, 48.2, 48.5)); place(hero, -0.75, y, -0.95, lerp(0.25, 0.85, turn)); finalBucket.visible = true;
      p = { ...PINCH, armL: [lerp(1.5, 1.45, turn), lerp(0.65, 0.2, turn), 0], elbowL: 0.1, legR: [0.3 * (1 - u), 0.1], legL: [0.1, 0.1] }; f = { eyes: 'happy', mouth: 'grin' };
      if (u >= 1 && ts < 48.2) { const jump = Math.abs(Math.sin((ts - 46.6) * 6)) * 0.1; hero.group.position.y += jump; }
      if (ts > 48.5) { p.armL = [1.45 + Math.sin(ts * 5) * 0.05, 0.2, 0]; f = { eyes: 'happy', mouth: 'grin', brow: 'up' }; }
    }
    // material tint: charring / radiation glow
    heroMats.forEach((m, i) => { m.color.copy(heroCols[i]).lerp(new THREE.Color(0x1a1714), charK * 0.88); if (m.emissive) { m.emissive.setHex(0x6aff3a); m.emissiveIntensity = glow * (0.12 + 0.06 * Math.sin(t * 12)); } });
    hero.faceMat.color.setScalar(charK ? 0.35 : 1);
    if (['open', 'happy', 'half', 'wide'].includes(f.eyes) && ((t * 0.37 + 0.13) % 1) < 0.04) f.eyes = 'closed';
    if (!p.spine) p.spine = [0.025 * Math.sin(t * 2.4), 0.03 * Math.sin(t * 0.8), 0.015 * Math.sin(t * 1.3)]; if (!p.head) p.head = [0.04 * Math.sin(t * 1.7 + 1), 0.07 * Math.sin(t * 0.9), 0.03 * Math.sin(t * 1.1)];
    hero.pose(p); hero.setFace(f);
    return glow;
  }
  function resUpdate(t, ts) {
    const on = ts > 39.3 && ts < 40.62 || ts >= T_END; res.group.visible = on; if (!on) { res.group.position.set(0, -60, 0); return; }
    let p = { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0] }, f = { eyes: 'open', mouth: 'smile', brow: null };
    if (ts < 40.62) { place(res, -0.2, MD.h, -0.42, 1.2); const kn = Math.abs(Math.sin((ts - 39.6) * 14)); p = { armL: [0.75 + kn * 0.25, 0.05, 0], elbowL: 0.5 + kn * 0.5, armR: [0.3, 0.2, 0], head: [0.3, -0.6, 0], spine: [0.15, -0.3, 0] }; f = { eyes: 'open', mouth: 'smile', brow: 'up' }; }
    else { place(res, 0.55, MD.h, -1.1, -0.55); const k = smooth(seg(ts, T_END + 0.05, 46.4));
      p = { spine: [-0.3 * k, 0, 0], armR: [1.6 * k, 0.6, 0], elbowR: 1.3, armL: [1.6 * k, 0.6, 0], elbowL: 1.3 }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; res.group.position.z -= 0.15 * k;
      if (ts > 46.9) { p = { armL: [1.4, 0.4, 0], elbowL: 1.4, armR: [0.3, 0.2, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
      if (ts > 47.6) { const w = Math.sin(ts * 16) * 0.35; p = { spine: [-0.15, 0, 0], armL: [1.5, 0.3 + w, 0], elbowL: 0.6, armR: [0.3, 0.2, 0], head: [0.05, 0.2, 0] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; }
      if (ts > 48.5) { const w = Math.sin(ts * 14) * 0.3; const k2 = smooth(seg(ts, 48.5, 48.75)); p = { spine: [-0.3 * k2, 0, 0], armR: [1.5, 0.25 + w, 0], elbowR: 0.25, armL: [1.5, 0.25 - w, 0], elbowL: 0.25, head: [0.1, Math.sin(ts * 12) * 0.35, 0] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; res.group.position.x += 0.15 * k2; } }
    if (['open', 'happy', 'wide'].includes(f.eyes) && ((t * 0.31 + 0.6) % 1) < 0.04) f.eyes = 'closed';
    if (!p.spine) p.spine = [0.03 * Math.sin(t * 2.1), 0.03 * Math.sin(t * 0.7), 0]; if (!p.head) p.head = [0.04 * Math.sin(t * 1.5), 0.06 * Math.sin(t * 0.8 + 2), 0];
    res.pose(p); res.setFace(f);
  }

  return {
    render(t) {
      const ts = stateT(t); const cut = cutaway(ts) && !(DBG && QS.get('surface'));
      const [, cpos] = camAt(t); const underground = cpos[1] < 0.2 && cut;
      const age1 = ts > T_BOOM && ts < T_REW ? ts - T_BOOM : -1, age2 = ts > T_FLASH2 ? ts - T_FLASH2 : -1; const age = Math.max(age1, age2);
      // weather phases
      const fo = smooth(seg(ts, 20.9, 22.3)) * (1 - smooth(seg(ts, 37.3, 39.4))); // fallout gloom
      const glowSky = age > 0 ? Math.exp(-age * 0.35) : 0;
      // ---- sky + lights ----
      skyMat.uniforms.top.value.setHex(0x5a9ee0).lerp(new THREE.Color(0xd8a070), glowSky * 0.5).lerp(new THREE.Color(0x4a5248), fo); skyMat.uniforms.hor.value.setHex(0xdbe8f0).lerp(new THREE.Color(0xffc890), glowSky * 0.7).lerp(new THREE.Color(0x9aa08a), fo); skyMat.uniforms.eve.value = fo;
      scene.fog.color.copy(skyMat.uniforms.hor.value);
      sun.intensity = lerp(2.5, 1.1, fo); sun.color.setHex(0xfff0d8).lerp(new THREE.Color(0xd8e0b0), fo); hemi.intensity = lerp(0.95, 0.6, fo);
      blastL.intensity = glowSky * 3.0;
      frontFill.intensity = underground ? 0.55 : 0.15;
      // ---- mushroom + rocket ----
      mush.userData.update(age, t, smooth(seg(ts, 37.0, 39.3)));
      rocket.visible = ts > T_ROCKET && ts < T_BOOM && !(ts > T_REW1 && false); if (rocket.visible) { const u = seg(ts, T_ROCKET, T_BOOM); rocket.position.set(C.x + 30 * (1 - u), lerp(75, 4, u), C.z); rocket.rotation.set(0, 0, -0.2); }
      { let n = 0; if (ts > T_ROCKET && ts < T_BOOM + 0.2) for (let i = 0; i < trail.length; i++) { const u0 = seg(ts, T_ROCKET, T_BOOM); const u = u0 - i * 0.03; if (u < 0) break; const s = trail[n++]; s.visible = true; s.position.set(C.x + 30 * (1 - u), lerp(75, 4, u) + 3, C.z); s.scale.setScalar(3 + i * 0.6); s.material.opacity = 0.7 * (1 - i / trail.length); s.material.fog = false; }
        for (let i = n; i < trail.length; i++) trail[i].visible = false; }
      paintCan.visible = ts < T_BURY;
      // ---- ground parts ----
      FRONT.visible = !cut; pitGrass.visible = ts < T_BURY + 0.05;
      { const k = smooth(seg(ts, T_BURY + 0.05, T_LEAP - 0.05)); setBox(pitFill, PIT.x[0], PIT.x[1], PIT.y[0], lerp(PIT.y[1], PIT.y[0], k), -PIT.zd, 0); pitFill.visible = pitFill.visible && (ts < T_LEAP); }
      { const kb = smooth(seg(ts, T_LAND + 0.02, 19.12)); const yTop = FTOP, xR = FB.x + FR.feet + FR.H;
        setBox(backL, PIT.x[0], FB.x, PIT.y[0], lerp(PIT.y[0], yTop, kb), -PIT.zd, 0); setBox(backR, xR, PIT.x[1], PIT.y[0], lerp(PIT.y[0], yTop, kb), -PIT.zd, 0);
        const kt = smooth(seg(ts, 19.08, 19.24)); setBox(topL, PIT.x[0], SLOT.x[0], yTop, lerp(yTop, 0, kt), -PIT.zd, 0); setBox(topR, SLOT.x[1], PIT.x[1], yTop, lerp(yTop, 0, kt), -PIT.zd, 0); setBox(slotBack, SLOT.x[0], SLOT.x[1], yTop, lerp(yTop, 0, kt), -PIT.zd, SLOT.z);
        const ventK = smooth(seg(ts, T_PIPE + 0.1, T_PIPE1)); const top = ts > 19.08 ? Math.max(lerp(yTop, 0, kt), moundTopY(0.3, ts)) : yTop; const bot = lerp(yTop, MD.h + 0.2, ventK); setBox(slotFill, SLOT.x[0], SLOT.x[1], bot, top, SLOT.z, 0); if (!cut) [backL, backR, topL, topR, slotBack, slotFill].forEach((m) => (m.visible = false)); }
      MOUND.visible = moundK(ts) > 0.001; MOUND.scale.y = Math.max(0.001, moundK(ts));
      VU.set(smooth(seg(ts, T_PIPE + 0.1, T_PIPE1)), easeOutBack(seg(ts, T_BEND, T_BEND + 0.3), 2)); vent.visible = cut;
      { const bot = lerp(VY0, FTOP - 0.07, smooth(seg(ts, T_PIPE1 + 0.05, T_PIPE1 + 0.35))); const k = smooth(seg(ts, T_PIPE + 0.1, T_PIPE1)); VU.riser.position.y = bot; VU.riser.scale.y = Math.max(0.001, (VY1 - bot) * k); VU.collar.position.y = bot + 0.02; }
      // ---- fridge ----
      const fs = fridgeState(ts); fridge.position.copy(fs.p); fridge.rotation.set(fs.rx, fs.ry, fs.rz); FU.hinge.rotation.y = fs.door; FU.hinge.visible = !(ts >= T_LAND); FU.shelf.visible = ts < T_LAND; pillow.visible = ts >= T_LAND && ts < T_END; fridge.scale.set(ts >= T_LAND ? fs.sy : 1, ts >= T_LAND ? 1 : fs.sy, 1);
      FU.U.paintY.value = ts < T_PAINT0 ? -1 : lerp(-0.05, FR.H + 0.3, seg(ts, T_PAINT0, T_PAINT1)); FU.U.charK.value = ts > T_BOOM + 0.03 && ts < T_REW ? smooth(seg(ts, T_BOOM + 0.03, 2.9)) : 0;
      FU.IN.visible = ts >= T_LAND || (ts > 2.7 && ts < 3.8) || ts < 1.3 || (ts > 5.9 && ts < 6.7) || (ts > 9.3 && ts < 12.2) || (ts > 15.95 && ts < 17.4) || (ts > 17.9 && ts < 18.55);
      FU.bulb.visible = false; fridge.updateMatrixWorld(true); FU.bulb.getWorldPosition(fridgeL.position); fridgeL.intensity = ts >= T_LAND ? (ts > 19.3 && ts < 20.6 ? (Math.sin(t * 37) > 0.3 ? 1.2 : 0.25) : 1.2) : 0;
      for (const P of pops) { const k = easeOutBack(seg(ts, P.t0, P.t0 + 0.35), 2.2); P.obj.visible = k > 0.001 && ts < T_END; P.obj.scale.copy(P.s).multiplyScalar(Math.max(0.001, k)); }
      // torch light
      const torchOn = ts > T_TORCH + 0.25 && ts < T_END; torch.userData.lens.material.color.setHex(torchOn ? 0xfff6d0 : 0x555555); torchL.intensity = torchOn ? 6 : 0; if (torchOn) { torch.getWorldPosition(torchL.position); torchL.target.position.copy(torchL.position).add(V3(-0.5, -0.9, 0.3)); }
      // ---- house roof, trees, debris (wave) ----
      const surfWave = ts > T_WAVE ? smooth(seg(ts, 15.4, 16.1)) : 0; const overWave = smooth(seg(ts, T_OVER - 0.1, 19.7)) * (1 - smooth(seg(ts, 20.4, 20.9)));
      trees.forEach((tr, i) => { const w = Math.max(surfWave * (ts < T_BURY ? 1 : 0), overWave); const fl = Math.sin(t * 9 + i) * 0.05; tr.rotation.set(ts < T_BURY ? w * (0.25 + fl) : 0, 0, ts < T_BURY ? 0 : -w * (0.3 + fl)); });
      bushes.forEach((b, i) => { b.rotation.z = -overWave * 0.3 * (1 + Math.sin(t * 11 + i) * 0.3); });
      grassBack.rotation.z = 0;
      { const k = seg(ts, 19.55, 20.6); if (ts > 19.55 && ts < T_LIST) { roof.position.set(roof0.p.x + k * 10, roof0.p.y + k * 9 - k * k * 2, roof0.p.z); roof.rotation.set(roof0.r.x, roof0.r.y, roof0.r.z - k * 3); roof.visible = k < 0.99; } else { roof.position.copy(roof0.p); roof.rotation.copy(roof0.r); roof.visible = ts < 19.55 || ts > 46; } }
      debris.forEach((d, i) => { const m = d.m; if (d.kind === 'gnome' || d.kind === 'mail') { const k = seg(ts, 19.4 + d.d, 20.5 + d.d); if (ts < 19.4 + d.d || ts > T_LIST) { m.position.set(d.kind === 'gnome' ? 1.6 : -3.4, 0, d.z); m.rotation.set(0, 0, 0); m.visible = ts < 19.4 || ts > 46; return; } m.visible = k < 1; m.position.set((d.kind === 'gnome' ? 1.6 : -3.4) + k * 16, Math.sin(k * Math.PI) * d.y + 0.2, d.z); m.rotation.set(k * 3, k * 2, -k * 9); return; }
        const u = (ts - 19.35 - d.d) / 1.3; m.visible = u > 0 && u < 1 && cut; if (!m.visible) return; m.position.set(-9 + u * 18, d.y + Math.sin(u * 6 + i) * 0.3, d.z); m.rotation.set(u * 5 + i, u * 3, u * 11 * (d.sp + 0.5)); });
      // ---- leaf next to the flying fridge ----
      leaf.visible = ts > T_LEAF - 0.3 && ts < T_BURY; if (leaf.visible) { const u = ts - (T_LEAF - 0.3); const fp = flightPos(ts); leaf.position.copy(fp).add(V3(1.5 + Math.sin(u * 5) * 0.25, 1.4 + Math.cos(u * 4) * 0.2, 1.0)); leaf.rotation.set(Math.sin(u * 6) * 0.8, u * 4, Math.cos(u * 5) * 0.8); leaf.scale.setScalar(4.5); }
      // ---- shock wall (surface) ----
      { const D = C.distanceTo(V3(0, 0, FS.z)); const dir = Math.atan2(FS.z - C.z, 0 - C.x); const on = ts > 10.8 && ts < 17.0;
        const R = ts < T_HIT ? lerp(25, D, Math.pow(seg(ts, 10.8, T_HIT), 1.6)) : D + (ts - T_HIT) * 40;
        wall.forEach((s, i) => { s.visible = on; if (!on) return; const a = dir + (hash(i * 3) - 0.5) * 0.6; const rr = R - hash(i * 7) * 10; const hu = Math.pow(hash(i * 11), 1.2); const hh = hu * 24 * (1 - Math.abs(a - dir) * 0.9) + Math.sin(t * 2 + i) * 0.6;
          s.position.set(C.x + Math.cos(a) * rr, Math.max(0.5, hh), C.z + Math.sin(a) * rr); s.scale.setScalar((8 + hash(i * 5) * 10) * (1.25 - hu * 0.4)); s.material.rotation = t * (hash(i) - 0.5) * 0.6 + i;
          s.material.opacity = 0.95 * (ts < T_HIT ? 1 : Math.max(0, 1 - (ts - T_HIT) * 8.0)) * smooth(seg(ts, 10.8, 11.3)); s.material.color.setHex(0x8a6a4c).lerp(new THREE.Color(0xe8d8c0), clamp(hu * 1.3 + hash(i) * 0.25)); });
        dome.visible = on && ts < T_HIT + 0.3; if (dome.visible) { dome.position.set(C.x, 0, C.z); dome.scale.set(R + 4, (R + 4) * 0.45, R + 4); domeMat.uniforms.time.value = t; domeMat.uniforms.op.value = smooth(seg(ts, 10.8, 11.6)) * (1 - smooth(seg(ts, T_HIT, T_HIT + 0.3))); }
        // dust engulfing the fridge at the hit
        engulf.forEach((s, i) => { const u = (ts - (T_HIT - 0.4) - hash(i * 3) * 0.25) / 0.9; s.visible = u > 0 && u < 1 && ts < T_HIT + 0.3; if (!s.visible) return; const fp = ts < T_HIT ? FS : flightPos(ts);
          s.position.set(fp.x - 6 + u * 9 + (hash(i * 5) - 0.5) * 3, 0.3 + hash(i * 7) * 3.0 + u * 0.8, fp.z - 1.5 + (hash(i * 11) - 0.5) * 4); s.scale.setScalar(1.5 + hash(i) * 2.5 + u * 1.5); s.material.opacity = 0.7 * Math.sin(u * Math.PI) * (1 - smooth(seg(ts, T_HIT, T_HIT + 0.3))); s.material.color.setHex(0xa88866).lerp(new THREE.Color(0xe0d0b8), hash(i * 13)); }); }
      // ---- wave over the cutaway ----
      overDust.forEach((s, i) => { const u = (ts - 19.25 - hash(i * 3) * 0.9) / 1.0; s.visible = cut && u > 0 && u < 1; if (!s.visible) return; s.position.set(-10 + u * 20 + hash(i * 5) * 3, 0.3 + hash(i * 7) * 3.2, -0.6 - hash(i * 11) * 6); s.scale.setScalar(1.6 + hash(i) * 2.2); s.material.opacity = 0.8 * Math.sin(u * Math.PI); });
      // ---- smoke (charred fridge, painted fridge after flash) ----
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= smoke.length) return; const s = smoke[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        if (ts > T_BOOM + 0.1 && ts < T_REW) for (let i = 0; i < 12; i++) { const u = ((ts - T_BOOM) * 0.6 + i / 12) % 1; put(V3(FS.x + Math.sin(i * 2.3 + ts) * 0.35, 1.6 + u * 2.6, FS.z + Math.cos(i * 1.7) * 0.3), 0.5 + u * 1.4, 0x3a3a3a, 0.7 * (1 - u)); }
        if (ts > 3.25 && ts < 3.8) { const u = seg(ts, 3.25, 3.8); hero.group.updateMatrixWorld(true); hero.head.localToWorld(tmp.set(0, 0.15, 0.4)); put(tmp.clone().add(V3(0, u * 0.4, u * 0.3)), 0.25 + u * 0.4, 0x2a2a2a, 0.8 * (1 - u)); }
        if (ts > T_FLASH2 + 0.1 && ts < 8.8) for (let i = 0; i < 6; i++) { const u = ((ts - T_FLASH2) * 0.7 + i / 6) % 1; put(V3(FS.x + Math.sin(i * 2.3) * 0.4, 1.9 + u * 1.5, FS.z), 0.4 + u, 0xd8d8d8, 0.35 * (1 - u) * (1 - seg(ts, 8.3, 8.8))); }
        for (let i = n; i < smoke.length; i++) smoke[i].visible = false; }
      // ---- dust puffs: slam, explosion, landing into the pit, backfill, burst-out ----
      dust.forEach((d, i) => { const a = i / dust.length * Math.PI * 2; let u = -1, c = FS, r0 = 0.5, sc = 0.5;
        if (ts > T_BOOM && ts < 3.6) { u = seg(ts, T_BOOM, 3.6); c = FS; r0 = 0.7; sc = 1.0; }
        else if (ts > T_LAND - 0.05 && ts < 19.6) { u = seg(ts, T_LAND - 0.05, 19.6); c = V3(0, 0.05, -0.5); r0 = 1.1; sc = 0.8; }
        else if (ts > T_END && ts < 47.2) { u = seg(ts, T_END, 47.2); c = V3(-0.75, MD.h, -0.95); r0 = 0.4; sc = 0.6; }
        d.visible = u > 0 && u < 1; if (!d.visible) return; const r = r0 + easeOut(u) * 0.8; d.position.set(c.x + Math.cos(a) * r, c.y + 0.15 + u * 0.4, c.z + Math.sin(a) * r * 0.6); d.scale.setScalar((0.6 + u * 1.4) * sc); d.material.opacity = 0.7 * (1 - u); });
      // ---- clods: digging the pit, pouring the mound, bursting out ----
      { const dig = ts > T_BURY + 0.1 && ts < T_LEAP, pour = ts > T_MOUND && ts < T_M1 + 0.2, burst = ts > T_END && ts < 46.9; clods.visible = dig || pour || burst;
        if (dig) { hero.group.updateMatrixWorld(true); shovel.children[1].getWorldPosition(tmp); for (let i = 0; i < 60; i++) { const u = (ts * 2.4 + hash(i)) % 1; const v = V3(-0.5 - hash(i * 3) * 1.2, 1.4 + hash(i * 5) * 1.2, (hash(i * 7) - 0.3) * 0.6); m4.compose(V3(tmp.x + v.x * u, tmp.y + v.y * u - 4.9 * u * u, Math.min(-0.15, tmp.z + v.z * u)), qq.setFromEuler(new THREE.Euler(i + ts * 3, i * 2, 0)), V3(1, 1, 1).multiplyScalar(i < 24 ? 1 : 0)); clods.setMatrixAt(i, m4); } }
        if (pour) { for (let i = 0; i < 60; i++) { const u = (ts * 1.3 + hash(i)) % 1; const x = (hash(i * 3) - 0.5) * 5.0; const yTop = moundTopY(x, ts); const y = lerp(4.5, yTop + 0.05, u); m4.compose(V3(x, y, -0.3 - hash(i * 7) * 3), qq.setFromEuler(new THREE.Euler(i + ts * 3, i * 2, 0)), V3(1.6, 1.6, 1.6)); clods.setMatrixAt(i, m4); } }
        if (burst) { const u0 = seg(ts, T_END, 46.9); for (let i = 0; i < 60; i++) { const u = u0; const v = V3((hash(i * 3) - 0.5) * 3, 2.5 + hash(i * 5) * 2.5, (hash(i * 7) - 0.5) * 1.5); m4.compose(V3(-0.75 + v.x * u, MD.h + v.y * u - 4.9 * u * u, -0.95 + v.z * u), qq.setFromEuler(new THREE.Euler(i + ts * 3, i * 2, 0)), V3(1, 1, 1).multiplyScalar(i < 40 && MD.h + v.y * u - 4.9 * u * u > MD.h - 0.2 ? 1 : 0)); clods.setMatrixAt(i, m4); } }
        clods.instanceMatrix.needsUpdate = true; }
      // ---- fallout ----
      { const on = cut && ts > T_FALL - 0.5 && ts < 40.0; fall.visible = on; const fade = 1 - smooth(seg(ts, 37.4, 39.5));
        if (on) { FD.forEach((d, i) => { const yG = moundTopY(d.x, ts) * (d.z > -4.6 ? 1 : 0) + 0.02; const y = 7 - (ts - d.t0) * d.v; const yy = Math.max(yG, y); const vis = ts > d.t0 && fade > 0.02 && !(y < yG && moundTopY(d.x, d.t0 + (7 - yG) / d.v) + 0.02 < yG - 0.1 && false);
          const buried = y < yG && moundK(ts) > 0 && !d.late && Math.abs(d.x) < MD.b1 && d.z > -4.6; const sc = vis && !buried ? (0.8 + hash(i) * 0.6) * fade : 0;
          m4.compose(V3(d.x + (y > yG ? Math.sin(ts * 2 + d.ph) * 0.06 : 0), yy, d.z), qq.identity(), V3(sc, sc, sc)); fall.setMatrixAt(i, m4); }); fall.instanceMatrix.needsUpdate = true;
          fall.material.emissiveIntensity = 0.6 + 0.3 * Math.sin(t * 6); } }
      // ---- dust at the bent vent end ----
      { const on = ts > 33.8 && ts < 36.6; vdust.visible = on; if (on) { const cx = VX + 0.2, cy = VY1, Rr = 0.2 + 0.075 + 0.02;
          for (let i = 0; i < ND; i++) { const per = 1.4; const u = ((ts - 33.8) / per + hash(i * 3.1)) % 1; const x0 = cx - 0.45 + hash(i * 7) * 0.9; let x = x0, y; const yStart = cy + 1.1; const fallT = u * per; let yy = yStart - fallT * 1.6;
            if (Math.abs(x0 - cx) < Rr) { const ySurf = cy + Math.sqrt(Rr * Rr - (x0 - cx) * (x0 - cx)); if (yy < ySurf) { const tt = (ySurf - yy) / 1.6; const sgn = x0 >= cx ? 1 : -1; const a0 = Math.acos(clamp((x0 - cx) / Rr, -1, 1)); const a = a0 - sgn * tt * 3.5; if (sgn > 0 ? a > 0 : a < Math.PI) { x = cx + Math.cos(a) * Rr; yy = cy + Math.sin(a) * Rr; } else { x = cx + sgn * (Rr + 0.01); yy = cy - (tt - Math.abs(a0 - (sgn > 0 ? 0 : Math.PI)) / 3.5) * 1.8; } } }
            const yG = moundTopY(x, ts) + 0.02; y = Math.max(yG, yy); m4.compose(V3(x, y, VZ + (hash(i) - 0.5) * 0.08), qq.identity(), V3(1, 1, 1).multiplyScalar(u < 0.98 ? 1 : 0)); vdust.setMatrixAt(i, m4); }
          vdust.instanceMatrix.needsUpdate = true; } }
      // ---- characters ----
      const glow = heroUpdate(t, ts); resUpdate(t, ts);
      radL.intensity = glow * 1.1; if (glow > 0) { hero.group.updateMatrixWorld(true); hero.spine.getWorldPosition(radL.position); radL.position.z += 0.4; }
      // hand props: newspaper, can, final bucket
      hero.group.updateMatrixWorld(true);
      if (paper.visible) { hero.hands[0].getWorldPosition(tmp); const b = V3(); hero.hands[1].getWorldPosition(b); paper.position.copy(tmp).lerp(b, 0.5).add(V3(0, 0.06, 0.06)); paper.rotation.set(-0.45, 0, 0); }
      if (ts > 45.34 && ts < T_END) { paper.visible = true; paper.position.set(bucket.position.x, FLOOR + 0.27, bucket.position.z); paper.rotation.set(-Math.PI / 2, 0, 0.4); paper.scale.setScalar(0.62); } else paper.scale.setScalar(1);
      if (heldCan.visible) { hero.hands[1].getWorldPosition(heldCan.position); heldCan.position.y -= 0.05; heldCan.position.z += 0.03; hero.hands[0].getWorldPosition(spoon.position); spoon.rotation.set(0.4, 0, 0.3); }
      if (finalBucket.visible) { hero.hands[1].getWorldPosition(tmp); finalBucket.position.copy(tmp).add(V3(0, -0.3, 0)); finalBucket.rotation.set(Math.sin(t * 5) * 0.06, 0, Math.sin(t * 6) * 0.08); }
      // ---- grade ----
      grade.uniforms.time.value = t;
      const flash = Math.max(0, 1 - Math.abs(ts - T_BOOM - 0.06) / 0.22) * (ts > T_BOOM - 0.2 && t < T_REW ? 1 : 0) + Math.max(0, 1 - Math.abs(t - T_FLASH2 - 0.06) / 0.25) * 0.92 + Math.max(0, 1 - Math.abs(t - T_REW1) / 0.08) * 0.4;
      grade.uniforms.flash.value = Math.min(1, flash); grade.uniforms.flashCol.value.set(1, 0.98, 0.92);
      grade.uniforms.vhs.value = t > T_REW - 0.05 && t < T_REW1 + 0.05 ? 1 : 0;
      grade.uniforms.tint.value.set(1 + glowSky * 0.05 - fo * 0.05 + (t > T_REW && t < T_REW1 ? -0.05 : 0), 1 + fo * 0.03 + glow * 0.04, 1 - glowSky * 0.06 - fo * 0.1);
      grade.uniforms.sat.value = 1.1 - fo * 0.2 - (t > T_REW && t < T_REW1 ? 0.35 : 0);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = 0.0045 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.085 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.012 + Math.sin(t * 0.37 + 1) * 0.01 + ROLL(t)); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (ts > T_BOOM && ts < T_BOOM + 0.9 && t < T_REW ? wobble(ts, T_BOOM, 9, 4) * 0.12 : 0) + (t > T_FLASH2 && t < T_FLASH2 + 0.8 ? wobble(t, T_FLASH2, 9, 5) * 0.06 : 0) + (t > T_HIT - 0.4 && t < T_HIT + 0.5 ? Math.sin(t * 55) * 0.05 : 0)
        + (t > 19.3 && t < 20.7 ? Math.sin(t * 47) * 0.035 : 0) + (t > T_LAND && t < T_LAND + 0.4 ? wobble(t, T_LAND, 8, 7) * 0.06 : 0) + (t > T_MOUND && t < T_M1 ? Math.sin(t * 31) * 0.012 : 0) + (t > T_END && t < T_END + 0.4 ? wobble(t, T_END, 8, 7) * 0.05 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3) vel.set(0, 0); if (t > T_REW && t < T_REW1) vel.multiplyScalar(0.4); if (t > T_HIT && t < 17.38) vel.multiplyScalar(0.35);
      // motion blur only on fast moves (whips, flight); slow drifts and static shots stay sharp
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      composer.render();
      hud.draw(t, cam, { ts, hero, res, fridge, FS, FB, C, mush, VU, flightPos, moundH: MD.h * moundK(ts), leaf, torch, radio, paper, glow, bucket, finalBucket });
    },
  };
}
