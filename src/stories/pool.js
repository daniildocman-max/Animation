// «Бассейн дома» — cutaway story: panel block in section (floors 10 and 9), plasticine frog hero, 9:16, 30 fps.
// Times = voice-over times (audio/pool_voice.mp3). Debug: --extra "cam=x,y,z,tx,ty,tz,fov", "st=<story time>", noshadow, nobloom, noao.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import * as TX from '../tex.js';
import { PoolHUD } from './pool_hud.js';
import { makeTree, makeCar, makeBlock } from './tornado_models.js';
import { makeSofa, makeArmchair, makeLamp, makeRug, makePicture, makeShelf, makeToilet } from './well_models.js';
import { makeNewspaper, makeRoller } from './fridge_models.js';
import { makeMug } from './snowman_models.js';
import { V3, sm, metal, box, cyl, shadowAll, makeFrog, makeFan, makeSeaPoster, makeWindow, makeBathtub, makeSink, makeTV, makeSideTable, makeUmbrella, makeHose,
  makeSealGun, makeTorch, makeWeldMask, makeInflatable, makeIBeam, makeBowl, makeMotor, facadeTex, ribbon, crackPts } from './pool_models.js';

export const DURATION = 52.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0;

// ---------- layout: section plane z = 0; floor 10 floor top y = 0; floor 9 floor top y = -3.1 ----------
const FH = 3.1, SLAB = 0.3, CEIL = 2.8, RD = 4.2;           // floor-to-floor, slab, room height, room depth
const GROUND = -9 * FH, ROOF = 3 * FH;                       // floor 1 = ground, 12 floors
const BX0 = -15.4, BX1 = 15.4, BD = 4.6;                    // building extents
const HOLE = { x0: -3.4, x1: 6.4, y0: -FH - SLAB, y1: CEIL + SLAB };
const POOL = { x: -0.3, z: -2.2, W: 4.8, D: 3.2, H: 1.2, y: 0.3 }; // bowl (x centre, z centre, sits on beams top y = 0.3)
const INF = { x: -0.5, z: -2.2, R: 1.4 };
const BEAMZ = [-1.0, -2.2, -3.4];
const NB = { x: -0.7, z: -2.4 };                              // neighbour armchair
const WLEVEL = 0.97;                                          // bowl water level (y above bowl bottom inside)

// ---------- key times (voice) ----------
const T_STREET = 0.32, T_PEKLO = 0.76, T_SEA = 1.76, T_FAR = 1.98, T_DECIDE = 2.82, T_MAKE = 3.36, T_POOL1 = 3.72, T_PRYAMO = 4.26, T_FLAT = 5.1, T_10 = 5.7,
  T_SET = 6.94, T_HUGE = 7.38, T_INFL = 8.0, T_WATER = 9.08, T_HEAVY = 10.42, T_TOO = 10.78, T_FLOOR = 12.2, T_CRACK = 12.3, T_FILM = 13.02, T_RIP = 13.4,
  T_MIN = 14.4, T_FLOOD = 15.34, T_NEIGH = 15.7, T_BELOW = 16.14, T_SMART = 17.06, T_SMART2 = 17.54, T_FIRST = 18.4, T_LOAD = 19.4, T_FROMFLOOR = 20.08,
  T_FIX = 20.5, T_STEEL = 20.86, T_BEAMS = 21.4, T_THICK = 22.3, T_WALLS = 22.84, T_ALL = 23.48, T_ROOM = 23.66, T_ROLL = 24.16, T_HYDRO = 25.38, T_NODROP = 26.44, T_DROP = 27.56,
  T_IN = 27.92, T_PUT = 28.68, T_STRONG = 29.1, T_BOWL = 29.58, T_SEAL = 30.28, T_JOINTS = 30.92, T_PIPE0 = 31.58, T_PULL = 31.94, T_PIPE = 32.32, T_DRAIN = 32.82, T_BATH = 33.78,
  T_NOTOCC = 35.0, T_ROOM2 = 35.52, T_MOTOR = 36.5, T_DRIVE = 37.3, T_TOWARD = 38.0, T_SO = 38.74, T_SWIM = 39.3, T_INF = 39.58, T_SMALL = 40.94,
  T_FILL = 42.26, T_JUMP = 43.36, T_INSIDE = 43.8, T_NEIGH2 = 44.58, T_DRY = 45.5, T_CEIL = 45.88, T_CONG = 46.64, T_BUILT = 47.6, T_FLATW = 49.56;
const T_SPLASH = 43.82;

// story time: teaser (3.36–6.94) shows the finished pool and the final jump; 17.06–17.6 rewinds the flood back
function stateT(t) {
  if (DBT) return DBT;
  if (t >= T_MAKE && t < T_SET) return 43.2 + (t - T_MAKE);
  if (t >= T_SMART && t < 17.6) return lerp(16.95, 7.0, smoother(seg(t, T_SMART, 17.6)));
  return t;
}
const teaser = (t) => t >= T_MAKE && t < T_SET;
const failMode = (ts) => ts >= T_SET && ts < T_SMART;
const dreamK = (t) => (t < T_SO - 0.15 || t > T_FILL ? 0 : Math.min(smooth(seg(t, T_SO - 0.15, T_SO + 0.25)), 1 - smooth(seg(t, T_FILL - 0.3, T_FILL))));
// floor sag (fail): max deflection of the floor-10 slab
const sagK = (ts) => (!failMode(ts) ? 0 : ts < T_HEAVY ? 0 : ts < T_FLOOR ? 0.035 * smooth(seg(ts, T_HEAVY, T_FLOOR)) : lerp(0.035, 0.16, easeOut(seg(ts, T_FLOOR, T_RIP))));
const sagAt = (x, S) => (Math.abs(x) >= 3 ? 0 : -S * Math.pow(Math.cos(Math.PI * x / 6), 2));

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.28 }, grain: { value: 0.02 }, sat: { value: 1.1 }, contrast: { value: 1.05 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 }, haze: { value: 0 }, dream: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs, haze, dream; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      uv.x += haze * 0.0035 * sin(uv.y * 90.0 + time * 9.0) * (0.6 + 0.4 * sin(uv.y * 13.0 - time * 3.0));
      uv += dream * 0.003 * vec2(sin(uv.y * 40.0 + time * 4.0), cos(uv.x * 30.0 + time * 3.0));
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs*0.08);
      float dr = smoothstep(0.32, 0.62, length(d * vec2(1.0, 0.62))); c = mix(c, mix(c, vec3(0.85, 0.95, 1.0), 0.85), dr * dream); c = mix(c, c * vec3(0.92, 1.0, 1.08) + 0.04, dream * 0.6);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const WIDE = [[4.5, -3.0, 64], [1.5, -9.5, -2], 46];
const CK = [
  [0.95, [0.55, 1.35, 2.3], [0.45, 1.2, -1.6], 40],
  [1.55, [0.4, 1.4, 2.5], [0.3, 1.25, -1.6], 40],
  [1.95, [-0.4, 1.55, 1.2], [-1.2, 1.5, -3.0], 42, 'whip'],
  [2.75, [-0.5, 1.55, 1.0], [-1.25, 1.5, -3.0], 42],
  [3.05, [0.75, 1.4, 1.8], [0.55, 1.3, -1.6], 40, 'whip'],
  [3.36, [0.8, 1.4, 1.6], [0.55, 1.35, -1.6], 40],
  // teaser: dive into the finished pool, then pull back out of the building
  [3.5, [0.6, 2.5, 6.4], [0.0, 1.0, -2.2], 46, 'whip'],
  [4.3, [0.4, 2.3, 5.8], [-0.1, 1.0, -2.2], 46],
  [5.6, [2.6, -2.0, 34], [1.5, -3.0, -2], 47],
  [6.6, ...WIDE],
  [6.94, ...WIDE],
  // fail: inflatable
  [7.3, [0.7, 3.0, 10.6], [0.6, 0.8, -2], 46, 'whip'],
  [8.9, [0.6, 3.0, 9.8], [0.6, 0.8, -2], 46],
  [9.4, [0.7, 3.8, 7.8], [0.5, 0.6, -2.2], 46],
  [10.3, [0.7, 3.7, 7.4], [0.5, 0.6, -2.2], 46],
  [10.9, [0.6, 0.8, 10.6], [0.5, -0.5, -2], 46],
  [12.1, [0.6, 0.7, 10.2], [0.5, -0.5, -2], 46],
  [13.3, [0.5, 0.6, 9.4], [0.4, -0.6, -2], 46],
  [14.2, [0.4, 0.4, 9.0], [0.3, -0.7, -2], 46],
  [15.0, [-0.3, -1.4, 5.9], [-0.4, -1.9, -2.2], 46],
  [16.9, [-0.3, -1.5, 5.3], [-0.5, -2.0, -2.2], 46],
  [17.15, [0.1, 0.6, 9.8], [0.0, -0.4, -2], 46, 'whip'],
  [17.6, [0.1, 0.6, 9.8], [0.0, -0.4, -2], 46],
  [18.2, [1.0, 1.55, 3.9], [0.7, 1.25, -1.4], 42],
  [18.5, [0.0, 1.2, 10.2], [0.0, 0.2, -2], 46, 'whip'],
  [20.4, [0.0, 1.3, 9.6], [0.0, 0.3, -2], 46],
  [20.9, [0.2, 3.6, 12.8], [0.1, 0.5, -2.1], 46],
  [23.35, [0.0, 3.4, 12.2], [0.0, 0.5, -2.1], 46],
  [23.8, [0.2, 1.9, 10.0], [0.1, 1.2, -2.4], 46, 'whip'],
  [26.3, [0.3, 1.8, 9.3], [0.2, 1.2, -2.4], 46],
  [27.9, [0.3, 1.5, 8.4], [0.2, 0.9, -2.4], 46],
  [28.4, [0.3, 2.7, 9.0], [0.0, 1.0, -2.0], 46],
  [30.2, [0.3, 2.6, 8.4], [0.0, 0.9, -2.0], 46],
  [30.6, [0.2, 2.3, 5.6], [-0.1, 0.8, -2.4], 46],
  [31.5, [0.4, 2.3, 5.4], [0.1, 0.8, -2.4], 46],
  [32.1, [2.7, 2.0, 6.6], [2.5, 0.5, -2.8], 46],
  [34.4, [2.9, 2.0, 6.2], [2.6, 0.5, -2.8], 46],
  [35.1, [0.6, 6.4, 7.4], [0.2, 0.0, -2.2], 48, 'whip'],
  [36.2, [0.6, 6.2, 7.0], [0.2, 0.0, -2.2], 48],
  [36.8, [-0.5, 2.5, 6.2], [-0.9, 0.9, -2.2], 44, 'whip'],
  [38.5, [-0.4, 2.5, 6.4], [-0.8, 0.9, -2.2], 44],
  [38.95, [0.0, 2.3, 4.7], [-0.4, 1.0, -2.2], 44, 'whip'],
  [41.9, [0.2, 2.1, 4.1], [-0.4, 1.0, -2.2], 42],
  [42.35, [0.7, 2.9, 8.6], [0.2, 1.1, -2.1], 46, 'whip'],
  [43.4, [0.6, 2.9, 8.2], [0.1, 1.1, -2.1], 46],
  [44.2, [0.5, 2.3, 6.2], [0.0, 0.9, -2.2], 46],
  [44.75, [-0.3, -1.25, 5.2], [-0.5, -2.1, -2.4], 46, 'whip'],
  [46.5, [-0.3, -1.3, 4.7], [-0.5, -2.1, -2.4], 46],
  [47.3, [0.5, 1.6, 9.0], [0.0, 0.0, -2.0], 46, 'whip'],
  [52.0, ...WIDE],
];
const whipE = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const mixCam = (a, b, k) => [a[0], a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)];
function hookCam(t) { // start in the frog's face, dolly back to reveal the hot room
  const u = smoother(seg(t, 0.05, 0.95)); return [t, [lerp(0.62, 0.55, u), lerp(1.42, 1.35, u), lerp(-0.35, 2.3, u)], [lerp(0.6, 0.45, u), lerp(1.4, 1.2, u), -1.6], lerp(34, 40, u)];
}
function camAt(t) {
  if (t < 0.95) return hookCam(t);
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = clamp((t - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? whipE(u) : smoother(u); return mixCam(a, b, k); } }
  return CK[CK.length - 1];
}
const BEATS = [T_PEKLO, T_DECIDE, T_POOL1 + 0.25, T_10, T_HUGE, T_WATER, T_CRACK, T_RIP, T_FLOOD, T_SMART2, T_STEEL, T_BEAMS, T_HYDRO, T_BOWL, T_JOINTS, T_PIPE, T_MOTOR, T_INF, T_SPLASH, T_DRY, T_CONG];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xf2e2c8, 120, 600);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.05, 2500); const camPrev = cam.clone(); scene.add(cam);
  const clipFront = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)];

  // ---------- sky (hot) / lights ----------
  const sunDir = new THREE.Vector3(0.25, 0.42, -0.87).normalize();
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3a8ae0) }, hor: { value: new THREE.Color(0xfff0d0) }, time: { value: 0 }, sunDir: { value: sunDir } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor, sunDir; uniform float time; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float vn(vec2 p){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=vn(p)*a; p=p*2.0+vec2(3.1,1.7); a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.4+0.05,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.6));
        vec2 q = vP.xz/(vP.y+0.18); float cl = fbm(q*1.3 + vec2(time*0.02, 0.0)); c = mix(c, vec3(1.0), smoothstep(0.62,0.9,cl)*smoothstep(0.0,0.3,vP.y)*0.55);
        float sd = max(dot(vP, sunDir), 0.0); c += vec3(1.0,0.85,0.5)*pow(sd, 18.0)*0.55 + vec3(1.0,0.75,0.4)*pow(sd,4.0)*0.18; c = mix(c, vec3(1.0,0.98,0.88), smoothstep(0.9965, 0.998, sd));
        gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xfff2e0, 0xa08a70, 1.05); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35; }
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 80 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xd8e4ff, 0.5); fill.position.set(6, 3, 20); scene.add(fill);
  const room10L = new THREE.PointLight(0xffe0b0, 3.0, 9, 1.4); room10L.position.set(0, 2.4, -1.6); scene.add(room10L);
  const room9L = new THREE.PointLight(0xffd8a0, 3.0, 9, 1.4); room9L.position.set(0, -0.8, -1.6); scene.add(room9L);
  const bathL = new THREE.PointLight(0xe0f0ff, 2.0, 6, 1.4); bathL.position.set(4.7, 2.4, -2.0); scene.add(bathL);
  const winL = new THREE.SpotLight(0xffe8b0, 0, 14, 0.5, 0.6, 1.2); winL.position.set(1.5 - 4, 5.5, -10); winL.target.position.set(0.6, 0, -1.4); scene.add(winL, winL.target);

  // ---------- materials ----------
  const uvWorld = (g, sx, sy, mode = 'xy') => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (mode === 'zy' ? p.getZ(i) : p.getX(i)) / sx, (mode === 'xz' ? -p.getZ(i) : p.getY(i)) / sy); return g; };
  const conc = TX.concrete(3, '#b0aca4'); const concM = new THREE.MeshStandardMaterial({ map: conc.map, bumpMap: conc.bump, bumpScale: 1.2, roughness: 0.9 });
  const cutM = new THREE.MeshStandardMaterial({ map: conc.map, color: 0x8a8680, roughness: 0.95 });
  const parq = TX.planks(4, ['#c8925a', '#b8824a', '#d09a62', '#a87440'], true); parq.map.repeat.set(1, 1);
  const parqM = new THREE.MeshStandardMaterial({ map: parq.map, bumpMap: parq.bump, bumpScale: 1, roughness: 0.55 });
  const paper10 = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#cfe8d8'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(x, 0, 22, h); c.fillStyle = 'rgba(90,150,120,0.18)'; c.fillRect(x + 30, 0, 4, h); } const r = rng(3); for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.04})`; c.fillRect(r() * w, r() * h, 2, 2); } });
  const paper9 = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#f2dcb8'; c.fillRect(0, 0, w, h); const r = rng(6); for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const x = i * w / 6 + (j % 2) * w / 12 + 40, y = j * h / 6 + 40; c.fillStyle = 'rgba(200,110,80,0.5)'; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x + Math.cos(k * 1.256) * 9, y + Math.sin(k * 1.256) * 9, 7, 4, k * 1.256, 0, 7); c.fill(); } c.fillStyle = 'rgba(120,150,80,0.5)'; c.beginPath(); c.ellipse(x + 14, y + 14, 8, 3, 0.8, 0, 7); c.fill(); } for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.04})`; c.fillRect(r() * w, r() * h, 2, 2); } });
  const tileB = TX.tiles(14, '#e8f2f4', '#d0e4ea'); const bathWallM = new THREE.MeshStandardMaterial({ map: tileB.map, roughness: 0.3 });
  const tileF = TX.tiles(15, '#8aa0ae', '#748a98'); const bathFloorM = new THREE.MeshStandardMaterial({ map: tileF.map, roughness: 0.4 });
  const carpetM = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#9a5a3a'; c.fillRect(0, 0, w, h); const r = rng(8); for (let i = 0; i < 6000; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,220,180' : '60,30,20'},${r() * 0.12})`; c.fillRect(r() * w, r() * h, 2, 2); } }, [1, 1]), roughness: 0.95 });
  const ceilM = sm(0xf8f6f0, { roughness: 0.9 });
  const memT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#2f6fb8'; c.fillRect(0, 0, w, h); const r = rng(12); for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '10,30,70'},${0.05 + r() * 0.06})`; c.fillRect(0, r() * h, w, 6 + r() * 20); } for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(255,255,255,${r() * 0.06})`; c.fillRect(r() * w, r() * h, 2, 2); } }, [1, 1]);
  const memM = new THREE.MeshStandardMaterial({ map: memT, roughness: 0.35, metalness: 0.05, side: THREE.DoubleSide });
  const waterM = () => new THREE.MeshStandardMaterial({ color: 0x3ab0ea, transparent: true, opacity: 0.55, roughness: 0.08, depthWrite: false });

  // ---------- building (section) ----------
  const B = new THREE.Group(); scene.add(B);
  const addBox = (x0, x1, y0, y1, z0, z1, mat, parent = B, segX = 1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, segX, 1, 1); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); uvWorld(g, 3, 3); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const plane = (w, h, mat, x, y, z, ry = 0, rx = 0, sx = 2, sy = 2, parent = B, seg = 1) => { const g = new THREE.PlaneGeometry(w, h, seg, 1); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / sx, uv.getY(i) * h / sy); const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); m.receiveShadow = true; parent.add(m); return m; };
  // facade with the cut-out hole
  { const fac = facadeTex(); const sh = new THREE.Shape([[BX0, GROUND], [BX1, GROUND], [BX1, ROOF], [BX0, ROOF]].map(([x, y]) => new THREE.Vector2(x, y)));
    sh.holes.push(new THREE.Path([[HOLE.x0, HOLE.y0], [HOLE.x0, HOLE.y1], [HOLE.x1, HOLE.y1], [HOLE.x1, HOLE.y0]].map(([x, y]) => new THREE.Vector2(x, y))));
    const g = new THREE.ShapeGeometry(sh); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - BX0) / 6, (p.getY(i) - GROUND) / FH);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: fac, roughness: 0.85 })); m.receiveShadow = true; B.add(m);
    // sides, roof, parapet, plinth
    const sideM = sm(0xd8ccb4, { roughness: 0.9 }); addBox(BX0 - 0.3, BX0, GROUND, ROOF, -BD - 6, 0, sideM); addBox(BX1, BX1 + 0.3, GROUND, ROOF, -BD - 6, 0, sideM);
    addBox(BX0 - 0.3, BX1 + 0.3, ROOF, ROOF + 0.6, -BD - 6, 0.15, sm(0xb8ac94, { roughness: 0.9 })); addBox(BX0 - 0.3, BX1 + 0.3, GROUND, GROUND + 1.2, -0.05, 0.2, sm(0x9a8e7a, { roughness: 0.9 }));
    addBox(BX0, BX1, GROUND, ROOF, -BD - 6, -BD - 5.8, sideM); // back (behind the cut rooms, seen through windows only far away)
    for (const x of [-12, 9]) { const b = addBox(x, x + 2.4, ROOF + 0.6, ROOF + 2.0, -4, -1.6, sideM); }
    // entrance canopy + door
    addBox(-1.4, 1.4, GROUND + 2.4, GROUND + 2.6, -0.2, 1.2, sm(0x9aa4ae)); addBox(-0.7, 0.7, GROUND, GROUND + 2.2, -0.1, 0.02, sm(0x6a4a2a)); }
  // slabs (floor 10 slab is segmented so it can sag)
  const slab10 = addBox(HOLE.x0, HOLE.x1, -SLAB, 0, -BD, 0, concM, B, 60); slab10.userData.base = slab10.geometry.attributes.position.array.slice();
  addBox(HOLE.x0, HOLE.x1, CEIL, CEIL + SLAB, -BD, 0, concM); addBox(HOLE.x0, HOLE.x1, -FH - SLAB, -FH, -BD, 0, concM);
  // walls (section caps are their front faces): left (thick), partition (thick), right, back with windows
  for (const yb of [0, -FH]) {
    const yt = yb + (yb === 0 ? CEIL : CEIL - SLAB + 0.0); const y0 = yb, y1 = yb === 0 ? CEIL : -SLAB;
    addBox(-3.4, -3.0, y0, y1, -BD, 0, concM); addBox(6.0, 6.4, y0, y1, -BD, 0, concM);
    // partition with a doorway z∈[-1.4,-0.5], height 2.1
    addBox(3.0, 3.4, y0, y1, -BD, -1.4, concM); addBox(3.0, 3.4, y0 + 2.1, y1, -1.4, -0.5, concM); addBox(3.0, 3.4, y0, y1, -0.5, 0, concM);
    // back wall with window x∈[0.6,2.4], y 0.9..2.4
    addBox(-3.4, 0.6, y0, y1, -BD, -RD, concM); addBox(2.4, 6.4, y0, y1, -BD, -RD, concM); addBox(0.6, 2.4, y0, y0 + 0.9, -BD, -RD, concM); addBox(0.6, 2.4, y0 + 2.4, y1, -BD, -RD, concM);
    const wdw = makeWindow(1.8, 1.5); wdw.position.set(1.5, y0 + 1.65, -RD - 0.2); B.add(wdw);
  }
  // window hole fill for bathroom window: back wall above is solid box already (x 2.4..6.4) — cut small bath windows visually as frames only
  // interior finishes (floor 10)
  const floor10 = plane(6, RD, parqM, 0, 0.004, -RD / 2, 0, -Math.PI / 2, 0.8, 0.8, B, 60); floor10.userData.base = floor10.geometry.attributes.position.array.slice();
  const wallsOf = (yb, paper) => { const pm = new THREE.MeshStandardMaterial({ map: paper, roughness: 0.85 }); const h = yb === 0 ? CEIL : CEIL - SLAB + SLAB - SLAB;
    const hh = yb === 0 ? CEIL : -SLAB - yb; const out = [];
    out.push(plane(0.0001 + 6, hh, pm, 0, yb + hh / 2, -RD + 0.003, 0, 0, 1.5, 1.5)); // back (behind window frame the hole stays open: drawn as 4 strips)
    out.push(plane(RD, hh, pm, -2.997, yb + hh / 2, -RD / 2, Math.PI / 2, 0, 1.5, 1.5)); out.push(plane(RD, hh, pm, 2.997, yb + hh / 2, -RD / 2, -Math.PI / 2, 0, 1.5, 1.5));
    return out; };
  // back wallpaper with the window opening: 4 strips
  const backPaper = (yb, paper, hh) => { const pm = new THREE.MeshStandardMaterial({ map: paper, roughness: 0.85 }); const z = -RD + 0.003;
    plane(3.6, hh, pm, -1.2, yb + hh / 2, z, 0, 0, 1.5, 1.5); plane(0.6, hh, pm, 2.7, yb + hh / 2, z, 0, 0, 1.5, 1.5); plane(1.8, 0.9, pm, 1.5, yb + 0.45, z, 0, 0, 1.5, 1.5); plane(1.8, hh - 2.4, pm, 1.5, yb + 2.4 + (hh - 2.4) / 2, z, 0, 0, 1.5, 1.5);
    plane(RD, hh, pm, -2.997, yb + hh / 2, -RD / 2, Math.PI / 2, 0, 1.5, 1.5); const r = plane(RD, hh, pm, 2.997, yb + hh / 2, -RD / 2, -Math.PI / 2, 0, 1.5, 1.5); return pm; };
  const paperM10 = backPaper(0, paper10, CEIL); backPaper(-FH, paper9, CEIL - SLAB + 0.0 + 0.0);
  plane(6, RD, ceilM, 0, CEIL - 0.003, -RD / 2, 0, Math.PI / 2);
  const ceil9 = plane(6, RD, ceilM, 0, -SLAB - 0.004, -RD / 2, 0, Math.PI / 2, 2, 2, B, 60); ceil9.userData.base = ceil9.geometry.attributes.position.array.slice();
  plane(6, RD, carpetM, 0, -FH + 0.004, -RD / 2, 0, -Math.PI / 2, 2, 2);
  // bathroom (floor 10) + kitchen (floor 9)
  plane(2.6, RD, bathFloorM, 4.7, 0.004, -RD / 2, 0, -Math.PI / 2, 1, 1); plane(2.6, CEIL, bathWallM, 4.7, CEIL / 2, -RD + 0.003, 0, 0, 1, 1); plane(RD, CEIL, bathWallM, 3.403, CEIL / 2, -RD / 2, Math.PI / 2, 0, 1, 1); plane(RD, CEIL, bathWallM, 5.997, CEIL / 2, -RD / 2, -Math.PI / 2, 0, 1, 1);
  plane(2.6, RD, ceilM, 4.7, CEIL - 0.003, -RD / 2, 0, Math.PI / 2);
  plane(2.6, RD, bathFloorM, 4.7, -FH + 0.004, -RD / 2, 0, -Math.PI / 2, 1, 1); plane(2.6, 2.8 - SLAB, new THREE.MeshStandardMaterial({ map: paper9, roughness: 0.85 }), 4.7, -FH + (CEIL - SLAB) / 2, -RD + 0.003, 0, 0, 1.5, 1.5); plane(2.6, RD, ceilM, 4.7, -SLAB - 0.003, -RD / 2, 0, Math.PI / 2);
  const tub = makeBathtub(); tub.position.set(4.7, 0, -3.75); B.add(tub); const sink = makeSink(); sink.position.set(5.75, 0, -2.0); sink.rotation.y = -Math.PI / 2; B.add(sink);
  const toil = makeToilet(); toil.position.set(5.65, 0, -0.95); toil.rotation.y = -Math.PI / 2; B.add(toil);
  { const k = new THREE.Group(); k.position.set(4.7, -FH, -3.9); B.add(k); box(k, 2.4, 0.9, 0.6, sm(0xf2f2ec), 0, 0.45, 0, 0.02); box(k, 2.44, 0.04, 0.64, sm(0x5a5a5a), 0, 0.92, 0); box(k, 2.4, 0.7, 0.35, sm(0xf2f2ec), 0, 1.9, 0.12, 0.02); cyl(k, 0.12, 0.1, 0.18, metal(0xc8ccd0), -0.5, 1.02, 0.05, 14); const fr = new THREE.Group(); fr.position.set(5.6, -FH, -2.2); B.add(fr); box(fr, 0.62, 1.75, 0.62, sm(0xf4f4f0, { roughness: 0.35 }), 0, 0.875, 0, 0.05); shadowAll(k); shadowAll(fr); }
  // room-10 props: fan, poster, shelf
  const fan = makeFan(); fan.position.set(-0.9, 0, -1.2); fan.rotation.y = 0.6; scene.add(fan);
  const poster = makeSeaPoster(); poster.position.set(-1.6, 1.55, -RD + 0.02); B.add(poster);
  { const sh = makeShelf(); sh.position.set(-2.3, 1.9, -RD + 0.13); B.add(sh); }
  // room-9 (neighbour): sofa, armchair, lamp, rug, TV, picture, side table with a mug
  const N9 = new THREE.Group(); scene.add(N9);
  { const so = makeSofa(0x4a7ab8); so.position.set(1.4, -FH, -3.75); N9.add(so); const ac = makeArmchair(0xc8583a); ac.position.set(NB.x, -FH, NB.z); N9.add(ac);
    const lp = makeLamp(); lp.position.set(-2.4, -FH, -3.6); N9.add(lp); lp.userData.shade.emissiveIntensity = 0.6; const rug = makeRug(1.1); rug.position.set(-0.2, -FH + 0.01, -1.9); N9.add(rug);
    const tv = makeTV(); tv.position.set(2.5, -FH, -1.6); tv.rotation.y = -1.25; N9.add(tv); const pic = makePicture(); pic.position.set(-0.6, -1.35, -RD + 0.03); N9.add(pic);
    const st = makeSideTable(); st.position.set(-1.65, -FH, -2.2); N9.add(st); }
  const mugTable = makeMug(); mugTable.position.set(-1.6, -FH + 0.63, -2.15); scene.add(mugTable);
  // street + neighbourhood (far)
  { const ST = new THREE.Group(); scene.add(ST); const grass = TX.grass(8); const gm = new THREE.MeshStandardMaterial({ map: grass.map, roughness: 0.95 }); grass.map.repeat.set(60, 60);
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), gm); gp.rotation.x = -Math.PI / 2; gp.position.y = GROUND - 0.02; gp.receiveShadow = true; ST.add(gp);
    const asp = new THREE.Mesh(new THREE.PlaneGeometry(400, 9), sm(0x5a5a5e, { roughness: 0.9 })); asp.rotation.x = -Math.PI / 2; asp.position.set(0, GROUND + 0.01, 11); ST.add(asp);
    const sw = new THREE.Mesh(new THREE.PlaneGeometry(400, 5), sm(0xc8c0b0, { roughness: 0.9 })); sw.rotation.x = -Math.PI / 2; sw.position.set(0, GROUND + 0.012, 3.5); ST.add(sw);
    for (let i = -6; i <= 6; i++) { const tr = makeTree(5.5, 40 + i, [0x4f9a3a, 0x5aa83a, 0x3f8a3a][(i + 9) % 3]); tr.position.set(i * 6.5 + 1.2, GROUND, 6.6); ST.add(tr); }
    for (const [x, col] of [[-14, 0xd83a2a], [-5, 0x2a6ad8], [7, 0xf2c21f], [16, 0x3aa86a]]) { const c = makeCar(col); c.position.set(x, GROUND, 9.4); ST.add(c); }
    for (let i = 0; i < 16; i++) { const b = makeBlock(18 + hash(i) * 10, 30 + hash(i + 3) * 26, 12, ['#d8ccb4', '#c8d0d8', '#e0c8b0', '#c8c0b0'][i % 4], i + 5); b.position.set(-190 + i * 25 + hash(i + 7) * 8, GROUND, -80 - hash(i + 9) * 70); ST.add(b); }
    for (const [x, z] of [[-40, -20], [38, -24], [-36, 18], [42, 20]]) { const b = makeBlock(24, 38, 12, '#d8ccb4', 99 + x); b.position.set(x, GROUND, z); ST.add(b); } }

  // ---------- characters ----------
  const people = [];
  const hero = makeFrog(); scene.add(hero.group); hero.group.scale.setScalar(0.74); people.push(hero);
  const nb = new Char3D({ smooth: true, coat: '#7a8ad8', pants: '#4a4a5a', hair: '#b8b8b8', skin: '#f0c49e', mustache: '#9a9a9a', coatLen: 0, shoes: '#6a3a2a', cuff: '#6a7ac8' }); scene.add(nb.group); nb.group.scale.setScalar(0.72); people.push(nb);
  { const gl = new THREE.Group(); const gm = metal(0x333333, 0.3); for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 20), gm); r.position.set(s * 0.1, 0.3, 0.3); gl.add(r); } box(gl, 0.06, 0.012, 0.012, gm, 0, 0.3, 0.31); nb.head.add(gl); }
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.userData.noClay || o.material.isMeshBasicMaterial) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    hero.clayBump = clayBump; hero.clayTone = clayTone; }
  const clayIt = (obj) => obj.traverse((o) => { if (o.isMesh && !o.material.transparent) { o.material = o.material.clone(); o.material.bumpMap = hero.clayBump; o.material.bumpScale = 5; o.material.map = o.material.map || hero.clayTone; o.material.roughness = 0.5; o.material.metalness = Math.min(o.material.metalness, 0.2); } });
  // hand props
  const roller = makeRoller(); roller.traverse((o) => { if (o === roller.userData.roll) o.material = new THREE.MeshStandardMaterial({ color: 0x2f6fb8, roughness: 0.5 }); }); roller.position.set(0, -0.045, -0.02); roller.rotation.x = -Math.PI / 2 + 0.0; hero.hands[0].add(roller);
  const gun = makeSealGun(); gun.position.set(0, -0.05, 0.0); gun.rotation.x = Math.PI / 2; hero.hands[0].add(gun);
  const torch = makeTorch(); torch.position.set(0, -0.05, 0); torch.rotation.x = Math.PI / 2; hero.hands[0].add(torch);
  const mask = makeWeldMask(); mask.position.set(0, 0.3, 0.02); hero.head.add(mask);
  const paperN = makeNewspaper(); nb.spine.add(paperN); paperN.position.set(0, 0.34, 0.42); paperN.rotation.x = -0.25;
  const umb = makeUmbrella(0x3a8ad8); umb.position.set(0, -0.05, 0); umb.rotation.x = 0; nb.hands[0].add(umb);
  const mugN = makeMug(); mugN.position.set(0.02, -0.08, 0.05); nb.hands[1].add(mugN);

  // ---------- fail: inflatable, puddle, streams, cracks, flood ----------
  const infl = makeInflatable(INF.R); infl.position.set(INF.x, 0, INF.z); scene.add(infl);
  const inflWater = new THREE.Mesh(new THREE.CylinderGeometry(INF.R - 0.05, INF.R - 0.05, 1, 40), waterM()); inflWater.geometry.translate(0, 0.5, 0); infl.add(inflWater);
  const inflTop = new THREE.Mesh(new THREE.CircleGeometry(INF.R - 0.05, 40), new THREE.MeshStandardMaterial({ color: 0x6ad0f8, transparent: true, opacity: 0.7, roughness: 0.05, emissive: 0xffffff, emissiveIntensity: 0.25, depthWrite: false })); inflTop.rotation.x = -Math.PI / 2; infl.add(inflTop);
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ color: 0x5ac0f0, transparent: true, opacity: 0.6, roughness: 0.05, depthWrite: false, clippingPlanes: clipFront, emissive: 0xffffff, emissiveIntensity: 0.12 })); puddle.rotation.x = -Math.PI / 2; scene.add(puddle);
  const sweatPud = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshStandardMaterial({ color: 0x9ad8f8, transparent: true, opacity: 0.55, roughness: 0.05, depthWrite: false })); sweatPud.rotation.x = -Math.PI / 2; scene.add(sweatPud);
  const flood9 = new THREE.Mesh(new THREE.BoxGeometry(6, 1, RD - 0.02), waterM()); flood9.geometry.translate(0, 0.5, -RD / 2); flood9.position.set(0, -FH, 0); flood9.material.opacity = 0.45; scene.add(flood9);
  const strT = canvasTex(64, 256, (c, w, h) => { c.fillStyle = '#9ad8ff'; c.fillRect(0, 0, w, h); for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(Math.random() * w, Math.random() * h, 4, 30 + Math.random() * 40); } }, [1, 2]);
  const streams = [[-1.3, -1.5, 0.09], [0.15, -2.3, 0.13], [-0.75, -2.55, 0.08], [1.0, -1.2, 0.07]].map(([x, z, r]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.3, 1, 12, 1, true), new THREE.MeshStandardMaterial({ map: strT, transparent: true, opacity: 0.75, roughness: 0.05, depthWrite: false, emissive: 0x88ccff, emissiveIntensity: 0.25 })); m.geometry.translate(0, -0.5, 0); m.position.set(x, -SLAB, z); scene.add(m); return m; });
  const crackM = new THREE.MeshBasicMaterial({ color: 0x1a1612, side: THREE.DoubleSide });
  const CR = new THREE.Group(); scene.add(CR);
  const cracks = [];
  { const front = [crackPts(-0.6, 0, 0.04, -0.075, 4, 3), crackPts(0.9, 0, -0.03, -0.075, 4, 4), crackPts(-1.8, 0, 0.02, -0.075, 4, 7)];
    for (const p of front) { const m = ribbon(p, 0.035, crackM); m.position.z = 0.012; CR.add(m); cracks.push(m); }
    const top = [crackPts(-2.4, -0.4, 0.32, -0.18, 12, 11), crackPts(-0.4, -0.2, 0.08, -0.33, 11, 12), crackPts(0.4, -1.0, 0.3, -0.12, 9, 13), crackPts(-1.0, -1.8, -0.25, -0.15, 8, 14)];
    for (const p of top) { const m = ribbon(p, 0.045, crackM); m.rotation.x = -Math.PI / 2; m.position.y = 0.012; CR.add(m); cracks.push(m); }
    const ce = [crackPts(-1.5, 1.3, 0.3, 0.1, 10, 21), crackPts(0.1, 2.5, 0.1, -0.25, 8, 22)];
    for (const p of ce) { const m = ribbon(p, 0.04, crackM); m.rotation.x = Math.PI / 2; m.position.y = -SLAB - 0.012; CR.add(m); cracks.push(m); } }
  const hoseFail = makeHose([V3(4.0, 0.95, -4.05), V3(3.9, 0.8, -3.2), V3(3.6, 0.05, -1.2), V3(3.2, 0.04, -0.95), V3(2.4, 0.05, -0.8), V3(1.5, 0.7, -0.9), V3(1.0, 1.4, -1.15), V3(0.7, 1.38, -1.4)]); scene.add(hoseFail);
  const hoseFin = makeHose([V3(4.0, 0.95, -4.05), V3(3.9, 0.8, -3.2), V3(3.6, 0.05, -1.2), V3(3.2, 0.04, -0.95), V3(2.6, 0.05, -0.35), V3(2.25, 0.8, -0.35), V3(2.05, 1.62, -0.45), V3(1.7, 1.6, -0.7), V3(1.55, 1.4, -0.75)]); scene.add(hoseFin);
  const jetM = new THREE.MeshStandardMaterial({ map: strT, transparent: true, opacity: 0.8, roughness: 0.05, depthWrite: false, emissive: 0x88ccff, emissiveIntensity: 0.3 });
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1, 10, 1, true), jetM); jet.geometry.translate(0, -0.5, 0); scene.add(jet);

  // ---------- smart: beams, membrane, bowl, seams, pipe, motor ----------
  const beams = BEAMZ.map((z) => { const b = makeIBeam(6.8); b.position.set(0, 0.15, z); scene.add(b); return b; });
  const anchors = []; for (const z of BEAMZ) for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 2.99, 0.15, z); box(a, 0.03, 0.5, 0.42, metal(0x6a6e74, 0.4), 0, 0, 0); for (const y of [-0.18, 0.18]) for (const zz of [-0.15, 0.15]) { const b = cyl(a, 0.03, 0.03, 0.05, metal(0xb8bcc0, 0.3), -s * 0.03, y, zz, 8); b.rotation.z = Math.PI / 2; } shadowAll(a); scene.add(a); anchors.push(a); }
  const MEM = new THREE.Group(); scene.add(MEM);
  const memPlane = (w, h, x, y, z, ry, rx) => { const g = new THREE.PlaneGeometry(w, h); g.translate(w / 2, 0, 0); const m = new THREE.Mesh(g, memM); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); m.receiveShadow = true; MEM.add(m); return m; };
  const memFloor = memPlane(6, RD - 0.02, -3.0, 0.008, -RD / 2, 0, -Math.PI / 2);
  const memBack = [memPlane(3.6, CEIL, -3.0, CEIL / 2, -RD + 0.006, 0, 0), memPlane(0.6, CEIL, 2.4, CEIL / 2, -RD + 0.006, 0, 0), memPlane(1.8, 0.9, 0.6, 0.45, -RD + 0.006, 0, 0), memPlane(1.8, 0.4, 0.6, 2.6, -RD + 0.006, 0, 0)];
  const memL = memPlane(RD - 0.02, CEIL, -2.994, CEIL / 2, -0.01, Math.PI / 2, 0); const memR = memPlane(RD - 0.02, CEIL, 2.994, CEIL / 2, -RD + 0.01, -Math.PI / 2, 0);
  const memCut = [addBox(-3.0, 3.0, 0.0, 0.02, -0.02, 0.0, memM, MEM), addBox(-3.0, -2.98, 0, CEIL, -0.02, 0, memM, MEM), addBox(2.98, 3.0, 0, CEIL, -0.02, 0, memM, MEM)];
  const bowl = makeBowl(POOL.W, POOL.D, POOL.H); bowl.position.set(POOL.x, POOL.y, POOL.z); scene.add(bowl); const BU = bowl.userData;
  const pipePts = [V3(1.5, 0.15, -1.2), V3(1.7, 0.12, -0.75), V3(2.6, 0.12, -0.75), V3(3.75, 0.12, -0.75), V3(3.75, 0.12, -2.5), V3(3.72, 0.2, -3.0), V3(3.7, 0.6, -3.22), V3(3.78, 0.85, -3.4), V3(4.0, 0.84, -3.55), V3(4.15, 0.62, -3.65)];
  const pipe = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pipePts, false, 'catmullrom', 0.2), 160, 0.075, 14), sm(0x5a6a7c, { roughness: 0.35 })); pipe.castShadow = true; scene.add(pipe); const pipeN = pipe.geometry.index.count;
  const drainC = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 16), metal(0xb8bcc0, 0.3)); drainC.position.set(1.5, 0.22, -1.2); scene.add(drainC);
  const valve = new THREE.Group(); valve.position.set(2.55, 0.12, -0.75); scene.add(valve); { const v = cyl(valve, 0.1, 0.1, 0.16, metal(0xd84a2a, 0.4), 0, 0, 0, 14); v.rotation.z = Math.PI / 2; cyl(valve, 0.02, 0.02, 0.2, metal(0x888888), 0, 0.12, 0, 8); box(valve, 0.24, 0.03, 0.05, sm(0xd8302a), 0, 0.22, 0); shadowAll(valve); }
  const motor = makeMotor(); motor.position.set(POOL.x - POOL.W / 2 + 0.22, POOL.y + 0.72, POOL.z - 0.1); scene.add(motor);
  // splash / spark / droplet particles
  const dropGeo = new THREE.SphereGeometry(0.035, 8, 6);
  const drops = new THREE.InstancedMesh(dropGeo, new THREE.MeshStandardMaterial({ color: 0xbfe8ff, roughness: 0.05, emissive: 0x6ab8f0, emissiveIntensity: 0.4 }), 400); drops.frustumCulled = false; scene.add(drops);
  const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffd060, toneMapped: false }), 120); sparks.frustumCulled = false; scene.add(sparks);
  const weldGlow = new THREE.PointLight(0x9ad0ff, 0, 4, 1.5); scene.add(weldGlow);
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, roughness: 0.05 }), 120); bubbles.frustumCulled = false; scene.add(bubbles);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.3, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.7; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.28, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new PoolHUD(renderer, W, Hh);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry = 0) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const deform = (mesh, S, mode) => { const p = mesh.geometry.attributes.position, b = mesh.userData.base;
    for (let i = 0; i < p.count; i++) { const x = b[i * 3] + mesh.position.x; const d = sagAt(x, S); if (mode === 'y') p.setY(i, b[i * 3 + 1] + d); else p.setZ(i, b[i * 3 + 2] + (mode === 'z+' ? d : -d)); } p.needsUpdate = true; mesh.geometry.computeBoundingSphere(); };
  let lastSag = -1;
  const STAND = {};
  const breathe = (t, k = 1) => ({ spine: [Math.sin(t * 2.2) * 0.015 * k, 0, 0], head: [Math.sin(t * 2.2 + 1) * 0.02 * k, 0, 0] });
  const blink = (t, ph = 0) => { const u = ((t + ph) % 3.1) / 3.1; return u > 0.96 ? 0.15 : 1; };

  // ---------- hero ----------
  function heroUpdate(ts, t) {
    let x = 0.6, y = 0, z = -1.6, ry = 0, P = {}, face = { mouth: 'smile' }, eyes = { open: blink(t) }, sx = 1, sy = 1;
    roller.visible = false; gun.visible = false; torch.visible = false; mask.visible = false;
    if (ts < T_MAKE) { // hot room: sweating, melting, dreaming of the sea, idea
      const melt = smooth(seg(ts, T_PEKLO - 0.05, T_PEKLO + 0.6)) * (1 - easeOutBack(seg(ts, T_DECIDE, T_DECIDE + 0.45), 2.4));
      sy = 1 - 0.38 * melt; sx = 1 + 0.22 * melt;
      P = { ...breathe(t, 2), armR: [0.1, 0.25 + melt * 0.3, 0], armL: [0.1, 0.25 + melt * 0.3, 0], elbowR: 0.3, elbowL: 0.3, spine: [0.15 * melt, 0, 0], head: [0.25 * melt, 0, Math.sin(t * 3) * 0.05 * melt] };
      face = { mouth: melt > 0.3 ? 'open' : 'wavy' }; eyes = { open: lerp(blink(t), 0.45, melt) };
      if (ts > T_SEA - 0.2 && ts < T_DECIDE) { const k = smooth(seg(ts, T_SEA - 0.2, T_SEA + 0.2)); P.head = [P.head[0] - 0.1 * k, 0.75 * k, 0]; eyes = { open: 0.75, lx: -k, ly: 0.3 * k }; face = { mouth: 'o' }; P.spine = [0.05, 0.2 * k, 0]; }
      if (ts >= T_DECIDE) { const k = easeOutBack(seg(ts, T_DECIDE, T_DECIDE + 0.4), 2); P = { ...breathe(t), armR: [2.2 * k, 0.95 * k, 0], elbowR: 0.4, armL: [0.2, 0.15, 0], head: [-0.15 * k, 0, 0] }; face = { mouth: 'grin' }; eyes = { open: 1, pupil: 1.15, ly: 0.5 }; }
    } else if (failMode(ts)) {
      x = 2.25; z = -0.95; ry = -0.55;
      P = { ...breathe(t) };
      if (ts < T_HUGE) { const u = seg(ts, T_SET, T_SET + 0.4); P = { ...P, armR: [0.4, 0.2, 0], armL: [0.4, 0.2, 0] }; }
      else if (ts < T_WATER) { const k = seg(ts, T_HUGE, T_HUGE + 0.3); P = { ...P, armR: [lerp(0.4, 2.3, k), lerp(0.4, 1.0, k), 0], armL: [lerp(0.4, 2.3, k), lerp(0.4, 1.0, k), 0], elbowR: 0.3, elbowL: 0.3 }; face = { mouth: 'grin' }; eyes = { open: 1, pupil: 1.1 }; y = Math.abs(Math.sin((ts - T_HUGE) * 7)) * 0.12 * (1 - seg(ts, T_INFL + 0.6, T_WATER)); }
      else if (ts < T_HEAVY) { P = { ...P, armR: [1.0, 0.35, 0], elbowR: 1.7, armL: [0.2, 0.15, 0] }; face = { mouth: 'grin' }; eyes = { open: blink(t), lx: -0.6 }; ry = -0.75; }
      else if (ts < T_RIP) { const k = seg(ts, T_HEAVY, T_HEAVY + 0.3); P = { ...P, head: [0.35 * k, -0.2, 0], armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0] }; face = { mouth: ts > T_FLOOR ? 'wavy' : 'flat' }; eyes = { open: 1, ly: -0.8 * k, pupil: ts > T_FLOOR ? 0.7 : 1 };
        if (ts > T_FLOOR) { y += Math.abs(Math.sin(t * 30)) * 0.01; P.armR = [0.6, 0.8, 0]; P.armL = [0.6, 0.8, 0]; } }
      else { const k = easeOutBack(seg(ts, T_RIP, T_RIP + 0.3), 2); P = { ...P, armR: [2.3 * k, 1.05 * k, 0], armL: [2.3 * k, 1.05 * k, 0], elbowR: 0.2, elbowL: 0.2, head: [-0.1, 0, 0] }; face = { mouth: 'scream' }; eyes = { open: 1, pupil: 0.55 }; y = Math.max(0, Math.sin(seg(ts, T_RIP, T_RIP + 0.45) * Math.PI)) * 0.35; ry = -0.3;
        if (ts > T_MIN) { P.armR = [2.0, 1.0, 0]; P.armL = [2.0, 1.0, 0]; P.elbowR = 1.6; P.elbowL = 1.6; face = { mouth: 'frown' }; eyes = { open: 1, ly: -0.6, pupil: 0.7 }; } }
      y += sagAt(x, sagK(ts));
    } else if (ts < T_FIX) { // smart: idea + load
      x = 0.6; z = -1.4; P = { ...breathe(t) };
      if (ts < T_FIRST) { const k = easeOutBack(seg(ts, 17.6, 17.9), 2); P = { ...P, armR: [2.1 * k, 0.95 * k, 0], elbowR: 0.4, head: [-0.1, 0, 0] }; face = { mouth: 'grin' }; eyes = { open: 1, ly: 0.6 }; }
      else { P = { ...P, armR: [1.0, 0.1, 0], elbowR: 0.1, head: [0.45, 0, 0] }; face = { mouth: ts > T_FROMFLOOR ? 'smile' : 'flat' }; eyes = { open: 1, ly: -1 }; ry = -0.2; }
    } else if (ts < T_ALL) { // beams fly in; hero points at the thick walls
      x = 0.9; z = -0.4; ry = 0; P = { ...breathe(t), armR: [1.2, 0.3, 0], elbowR: 0.2, head: [0.25, -0.3, 0] }; face = { mouth: 'grin' }; eyes = { open: 1, ly: -0.6, lx: -0.4 };
      if (ts > T_THICK) { const k = smooth(seg(ts, T_THICK, T_THICK + 0.3)); ry = 0; P = { ...breathe(t), armR: [0.25, 1.5 * k, 0], elbowR: 0.1, armL: [0.25, 1.5 * k, 0], elbowL: 0.1, head: [0, 0, 0] }; eyes = { open: 1 }; }
    } else if (ts < T_IN) { // rolling the membrane along the back wall (behind the beams)
      const u = seg(ts, T_ROLL - 0.3, T_NODROP); const X = lerp(-2.4, 2.4, smooth(u)); x = X; z = -3.78; ry = Math.PI; roller.visible = true;
      const rollY = Math.sin(t * 7) * 0.5 + 0.5; P = { ...walkPose(u * Math.PI * 9, 0.25), armR: [lerp(1.7, 2.7, rollY), 0.05, 0], elbowR: lerp(0.9, 0.2, rollY), armL: [lerp(1.6, 2.5, rollY), -0.1, 0], elbowL: lerp(1.0, 0.3, rollY) };
      if (ts < T_ROLL - 0.3) { x = -2.4; P = { ...breathe(t), armR: [1.4, 0.05, 0], elbowR: 0.8, armL: [1.3, -0.1, 0], elbowL: 0.9 }; }
      if (ts > T_NODROP) { const k = seg(ts, T_NODROP, T_NODROP + 0.5); ry = lerp(Math.PI, Math.PI * 2, smooth(k)); P = { ...breathe(t), armR: [lerp(1.6, 1.0, k), 0.3, 0], elbowR: 1.6, armL: [0.2, 0.15, 0] }; roller.visible = k < 0.5; face = { mouth: 'grin' }; }
    } else if (ts < T_SEAL - 0.4) { // bowl arrives — hero steps aside at the right
      x = 2.6; z = -0.55; ry = -0.6; P = { ...breathe(t), head: [0, -0.2, 0] }; face = { mouth: ts > T_BOWL ? 'grin' : 'o' }; eyes = { open: 1, lx: -0.7, ly: ts < T_BOWL ? 0.4 : 0 };
      if (ts > T_BOWL) { P.armR = [1.1, 0.3, 0]; P.elbowR = 1.6; }
    } else if (ts < T_PIPE0) { // hop into the bowl and seal the seams
      const yb = POOL.y + 0.14;
      if (ts < T_SEAL + 0.1) { const u = seg(ts, T_SEAL - 0.4, T_SEAL + 0.1); x = lerp(2.6, 1.3, u); z = lerp(-0.55, -2.9, u); y = lerp(0, yb, u) + Math.sin(u * Math.PI) * 1.2; ry = -1.2; P = { legR: [0.8, 0.1], legL: [0.8, 0.1], kneeR: 1.4, kneeL: 1.4, armR: [2.1, 1.0, 0], armL: [2.1, 1.0, 0] }; face = { mouth: 'grin' }; }
      else { const u = seg(ts, T_SEAL + 0.1, T_PIPE0); x = lerp(1.3, -1.9, smooth(u)); z = -2.95; y = yb; ry = -1.05; gun.visible = true; P = { ...walkPose(u * Math.PI * 6, 0.25), armR: [1.0, 0.1, 0], elbowR: 0.5, armL: [0.9, -0.15, 0], elbowL: 0.9, spine: [0.3, 0, 0], head: [0.2, 0, 0] }; eyes = { open: 0.8, ly: -0.6 }; face = { mouth: 'flat' }; }
    } else if (ts < T_SO) { // inside the empty bowl: shows the drain, then the motor
      const yb = POOL.y + 0.14; x = 0.7; z = -2.7; y = yb; ry = -0.3; P = { ...breathe(t), armL: [1.3, 0.2, 0], elbowL: 0.1 }; face = { mouth: 'smile' };
      if (ts > T_NOTOCC && ts < T_MOTOR) { P = { ...breathe(t), armR: [0.9, 0.5, 0], elbowR: 1.4, armL: [0.9, 0.5, 0], elbowL: 1.4 }; face = { mouth: 'flat' }; }
      if (ts > T_MOTOR) { ry = -0.5; P = { ...breathe(t), armR: [1.1, 0.25, 0], elbowR: 1.7, armL: [0.2, 0.1, 0] }; face = { mouth: 'grin' }; eyes = { open: 1, lx: -0.8 }; }
    } else if (ts < T_FILL) { // dream: swimming against the current, staying in place
      const wy = POOL.y + BU.wall + BU.wH * WLEVEL; const sw = t * 5.5; x = POOL.x + 0.25 + Math.sin(t * 1.3) * 0.05; z = POOL.z + 0.2; y = wy - 0.46;
      hero.group.position.set(x, y, z); hero.group.rotation.set(0, -Math.PI / 2 + 0.55, 0); hero.group.rotateX(1.25); hero.group.scale.set(0.74, 0.74, 0.74);
      const s = Math.sin(sw), c = Math.cos(sw);
      hero.pose({ armR: [2.4 + s * 0.6, 0.5 + c * 0.5, 0], armL: [2.4 + s * 0.6, 0.5 + c * 0.5, 0], elbowR: 0.6 - s * 0.4, elbowL: 0.6 - s * 0.4, legR: [-0.2 + c * 0.25, 0.25], legL: [-0.2 - c * 0.25, 0.25], kneeR: 0.4 + s * 0.3, kneeL: 0.4 - s * 0.3, head: [-1.05, 0, 0], spine: [0, 0, 0] });
      hero.setFace({ mouth: 'grin' }); hero.eyes({ open: 1, ly: 0.2 }); return;
    } else { // real: fill, cannonball jump, floating happily
      const wy = POOL.y + BU.wall + BU.wH * WLEVEL;
      if (ts < T_JUMP) { x = 2.6; z = -0.55; ry = -0.7; P = { ...breathe(t), armR: [1.1, 0.3, 0], elbowR: 1.6 }; face = { mouth: 'grin' }; eyes = { open: blink(t), lx: -0.6 };
        if (ts > T_JUMP - 0.3) { const k = seg(ts, T_JUMP - 0.3, T_JUMP); P = { legR: [0.5 * k, 0.1], legL: [0.5 * k, 0.1], kneeR: 1.0 * k, kneeL: 1.0 * k, hipY: -0.18 * k, armR: [-0.6 * k, 0.2, 0], armL: [-0.6 * k, 0.2, 0], spine: [0.3 * k, 0, 0] }; } }
      else if (ts < T_SPLASH) { const u = seg(ts, T_JUMP, T_SPLASH); x = lerp(2.6, -0.4, u); z = lerp(-0.55, -2.1, u); y = lerp(0, wy - 0.7, u) + Math.sin(u * Math.PI) * 0.95; ry = lerp(-0.7, 0, u);
        const k = smooth(seg(u, 0, 0.35)); P = { legR: [1.6 * k, 0.15], legL: [1.6 * k, 0.15], kneeR: 2.3 * k, kneeL: 2.3 * k, armR: [1.1 * k, -0.25, 0], armL: [1.1 * k, -0.25, 0], elbowR: 1.5 * k, elbowL: 1.5 * k, spine: [0.3 * k, 0, 0], head: [0.2, 0, 0] }; face = { mouth: 'grin' }; eyes = { open: 0.15 }; }
      else { const u = seg(ts, T_SPLASH, T_SPLASH + 0.6); x = -0.4; z = -2.1; const bob = Math.sin(t * 2.6) * 0.04; y = lerp(wy - 1.35, wy - 0.98, easeOutBack(u, 1.5)) + bob; ry = 0.15;
        const wv = Math.sin(t * 9); P = { legR: [0.5, 0.25], legL: [0.3, 0.25], kneeR: 0.8, kneeL: 0.6, armR: [2.2, 1.0 + wv * 0.2, 0], elbowR: 0.3, armL: [0.9 + Math.sin(t * 3) * 0.2, 0.9, 0], elbowL: 0.4, head: [0, Math.sin(t * 1.2) * 0.15, 0] }; face = { mouth: 'grin' }; eyes = { open: u < 0.5 ? 0.15 : blink(t) };
        if (ts > T_CONG) { P.armL = [2.2, 1.0 - wv * 0.2, 0]; P.elbowL = 0.3; } }
    }
    hero.group.position.set(x, y, z); hero.group.rotation.set(0, ry, 0); hero.group.scale.set(0.74 * sx, 0.74 * sy, 0.74 * sx);
    hero.pose(P); hero.setFace(face); hero.eyes(eyes);
  }
  // ---------- neighbour ----------
  const SIT = { legR: [1.35, 0.1], legL: [1.35, 0.1], kneeR: 1.4, kneeL: 1.4, hipY: -0.36 };
  function nbUpdate(ts, t) {
    place(nb, NB.x, -FH + 0.05, NB.z + 0.05, 0); umb.visible = false; mugN.visible = false; paperN.visible = true; mugTable.visible = true;
    let P = { ...SIT, armR: [0.95, 0.3, 0], armL: [0.95, 0.3, 0], elbowR: 1.0, elbowL: 1.0, spine: [0.04, 0, 0], head: [0.1 + Math.sin(t * 0.8) * 0.03, 0, 0] }; let face = { eyes: 'half', mouth: 'flat', brow: null };
    if (failMode(ts) && ts > T_MIN - 0.3) { const k = seg(ts, T_MIN - 0.3, T_MIN); paperN.visible = k < 0.5; P = { ...SIT, armR: [lerp(0.95, 2.5, k), 0.6, 0], armL: [lerp(0.95, 2.5, k), 0.6, 0], elbowR: 0.6, elbowL: 0.6, head: [-0.3, 0, 0] }; face = { eyes: 'wide', mouth: 'scream', brow: 'worried' };
      if (ts > T_FLOOD) { const u = easeOutBack(seg(ts, T_FLOOD, T_FLOOD + 0.4), 2); umb.visible = true; umb.userData.canopy.scale.set(u, 1, u); P.armR = [2.7, 0.15, 0]; P.elbowR = 0.5; P.armL = [0.6, 0.6, 0]; P.elbowL = 1.2; face = { eyes: 'squeeze', mouth: 'frown', brow: 'angry' }; } }
    if (ts > T_NEIGH2 - 0.2) { paperN.visible = ts < T_DRY - 0.1; mugN.visible = !paperN.visible; mugTable.visible = paperN.visible; face = { eyes: 'happy', mouth: 'smile', brow: null };
      if (mugN.visible) { const k = seg(ts, T_DRY - 0.1, T_DRY + 0.3); const sip = Math.max(0, Math.sin((ts - T_CEIL) * 2.5)) * (ts > T_CEIL ? 1 : 0); P = { ...SIT, armR: [0.4, 0.3, 0], elbowR: 0.5, armL: [lerp(0.6, 1.0 + sip * 0.25, k), 0.2, 0], elbowL: lerp(1.2, 2.2 + sip * 0.15, k), head: [0.05 - sip * 0.1, 0, 0] }; face = { eyes: sip > 0.5 ? 'closed' : 'happy', mouth: 'smile' }; } }
    nb.pose(P); nb.setFace(face);
  }

  // ---------- particles ----------
  function particles(ts, t) {
    let n = 0; const put = (x, y, z, s) => { if (n >= 400) return; m4.compose(V3(x, y, z), qq.identity(), V3(s, s, s)); drops.setMatrixAt(n++, m4); };
    const burst = (t0, cx, cy, cz, N, sp, up, seed, dur = 1.1) => { const u = ts - t0; if (u < 0 || u > dur) return; for (let i = 0; i < N; i++) { const a = hash(i * 7 + seed) * 6.283, v = sp * (0.4 + hash(i * 3 + seed)); const vy = up * (0.5 + hash(i * 5 + seed)); const yy = cy + vy * u - 4.9 * u * u; if (yy < cy - 0.6) continue; put(cx + Math.cos(a) * v * u, yy, Math.min(-0.05, cz + Math.sin(a) * v * u * 0.6), 1.2 - u * 0.6); } };
    const wy = POOL.y + BU.wall + BU.wH * WLEVEL;
    burst(T_SPLASH, -0.4, wy, -2.1, 110, 1.6, 4.5, 1); burst(T_SPLASH + 0.05, -0.4, wy, -2.1, 60, 0.8, 6.0, 2);
    if (failMode(ts)) { burst(T_RIP, INF.x, 0.9, INF.z, 120, 2.8, 2.2, 3, 1.2);
      if (ts > 9.3 && ts < T_RIP) for (let i = 0; i < 10; i++) { const u = (t * 2 + hash(i)) % 1; put(0.7 - u * 0.3 + (hash(i * 3) - 0.5) * 0.2, lerp(1.0, inflWater.scale.y + 0.05, u * u), -1.4 + (hash(i * 5) - 0.5) * 0.2, 0.8); }
      if (ts > 14.3) for (const s of streams) { for (let i = 0; i < 9; i++) { const u = (t * 1.8 + hash(i + s.position.x * 10)) % 1; const a = hash(i * 9 + s.position.z) * 6.283; put(s.position.x + Math.cos(a) * u * 0.5, -FH + flood9.scale.y + 0.02 + Math.sin(u * Math.PI) * 0.35, Math.min(-0.05, s.position.z + Math.sin(a) * u * 0.4), 0.9); } } }
    if (ts > T_FILL && ts < 43.15) for (let i = 0; i < 10; i++) { const u = (t * 2 + hash(i)) % 1; put(1.5 - u * 0.25, lerp(1.4, POOL.y + BU.wall + BU.water.scale.y * BU.wH, u * u), -0.8 + (hash(i * 3) - 0.5) * 0.2, 0.8); }
    if (ts > T_NODROP && ts < T_IN) { const u = ts - T_NODROP; const yy = u < 0.5 ? 2.0 - 4.9 * u * u * 3 : 0.05 + Math.abs(Math.sin((u - 0.5) * 6)) * 0.25 * Math.exp(-(u - 0.5) * 2); put(-0.6, Math.max(0.05, yy), -1.6, 3.0); }
    drops.count = n; drops.instanceMatrix.needsUpdate = true; drops.visible = n > 0;
    // welding sparks
    let ns = 0; for (let j = 0; j < 6; j++) { const bz = BEAMZ[Math.floor(j / 2)], sx = j % 2 ? 1 : -1; const t0 = T_STEEL + Math.floor(j / 2) * 0.45 + 0.3; const on = (ts > t0 && ts < t0 + 0.7) || (ts > T_THICK && ts < T_ALL - 0.1); if (!on) continue;
        for (let i = 0; i < 20; i++) { const u = (t * 2.2 + hash(i + j * 20)) % 1; const a = hash(i * 3 + j) * 6.283; const v = 0.5 + hash(i * 5 + j) * 1.0; m4.compose(V3(sx * (2.95 - Math.abs(Math.cos(a)) * v * u), 0.3 + v * 0.9 * u - 4.9 * u * u * 0.6, Math.min(-0.05, bz + Math.sin(a) * v * u * 0.6)), qq.identity(), V3(1.6, 1.6, 1.6)); sparks.setMatrixAt(ns++, m4); } }
    sparks.count = ns; sparks.instanceMatrix.needsUpdate = true; sparks.visible = ns > 0; weldGlow.intensity = ns ? 2 + Math.sin(t * 50) * 1.0 : 0; weldGlow.position.set(0, 0.5, -2.2);
    // current bubbles (motor on)
    let nbub = 0; const motorOn = (ts > T_DRIVE && ts < T_SO) || ts > T_SO;
    if (motorOn && motor.visible) { const water = BU.water.scale.y > 0.3; for (let i = 0; i < 90; i++) { const u = (t * 0.55 + hash(i)) % 1; const x = POOL.x - POOL.W / 2 + 0.35 + u * (POOL.W - 0.7); const yy = POOL.y + 0.72 + (hash(i * 3) - 0.5) * 0.45 + Math.sin(u * 9 + i) * 0.05; if (water && yy > POOL.y + BU.wall + BU.water.scale.y * BU.wH - 0.04) continue; m4.compose(V3(x, yy, POOL.z - 0.1 + (hash(i * 5) - 0.5) * 0.9), qq.identity(), V3(1, 1, 1).multiplyScalar((water ? 1 : 0.7) * (0.6 + hash(i * 7) * 0.8) * Math.sin(u * Math.PI))); bubbles.setMatrixAt(nbub++, m4); } }
    bubbles.count = nbub; bubbles.instanceMatrix.needsUpdate = true; bubbles.visible = nbub > 0;
  }

  return {
    render(t) {
      const ts = stateT(t); const tz = teaser(t); const fm = failMode(ts);
      skyMat.uniforms.time.value = t;
      // ---- world state ----
      fan.userData.rot.rotation.z = -t * (ts < T_PEKLO ? 18 : ts < T_MAKE ? 4 : 18); fan.userData.head.rotation.y = Math.sin(t * 0.8) * 0.5; fan.visible = ts < T_SET || (ts >= T_SET && ts < T_FIX && false);
      sweatPud.visible = ts < T_DECIDE + 0.4; { const k = smooth(seg(ts, T_PEKLO, T_PEKLO + 0.9)) * (1 - seg(ts, T_DECIDE, T_DECIDE + 0.4)); sweatPud.scale.setScalar(0.05 + 0.45 * k); sweatPud.position.set(0.6, 0.012, -1.55); sweatPud.visible = k > 0.01; }
      // fail
      const S = sagK(ts); if (Math.abs(S - lastSag) > 1e-5) { deform(slab10, S, 'y'); deform(floor10, S, 'z+'); deform(ceil9, S, 'z-'); lastSag = S; }
      infl.visible = fm && ts > T_HUGE - 0.15; if (infl.visible) { const k = easeOutBack(seg(ts, T_HUGE - 0.15, T_HUGE + 0.45), 2.2); const wob = 1 + wobble(ts, T_INFL, 3, 4) * 0.08; infl.scale.set(Math.max(0.01, k) * wob, Math.max(0.01, k) / wob, Math.max(0.01, k) * wob); infl.position.y = sagAt(INF.x, S) * 0.7;
        const R = infl.userData.rings; const rip = seg(ts, T_RIP, T_RIP + 0.35); R[2].visible = rip < 0.3; R[2].scale.set(1, 1, 1 + Math.sin(ts * 40) * 0.03 * seg(ts, T_FILM, T_RIP)); R[1].scale.set(1, 1, lerp(1, 0.35, rip)); R[1].position.y = lerp(infl.userData.tr * 2.75, infl.userData.tr * 1.2, rip); R[0].scale.set(1, 1, lerp(1, 0.4, rip)); R[0].position.y = lerp(infl.userData.tr, infl.userData.tr * 0.4, rip);
        const lvl = ts < T_WATER + 0.2 ? 0 : ts < T_RIP ? lerp(0.05, 1.25, smooth(seg(ts, T_WATER + 0.2, 11.6))) : lerp(1.25, 0.02, easeOut(seg(ts, T_RIP, T_RIP + 0.5)));
        inflWater.scale.y = Math.max(0.001, lvl); inflWater.visible = lvl > 0.01; inflTop.position.y = lvl + 0.01; inflTop.visible = lvl > 0.01; inflWater.scale.x = inflWater.scale.z = lerp(1, 1.6, seg(ts, T_RIP, T_RIP + 0.5)); }
      puddle.visible = fm && ts > T_RIP; if (puddle.visible) { const k = easeOut(seg(ts, T_RIP, T_RIP + 0.8)); puddle.scale.setScalar(lerp(1.0, 3.4, k)); puddle.position.set(INF.x, 0.02 + sagAt(INF.x, S) * 0.8, INF.z); puddle.material.opacity = 0.6 * (1 - 0.4 * seg(ts, 15, 17)); }
      CR.visible = fm && ts > T_CRACK; cracks.forEach((m, i) => { const u = seg(ts, T_CRACK + i * 0.06, T_CRACK + 0.5 + i * 0.06); m.geometry.setDrawRange(0, Math.floor(m.userData.n * u / 6) * 6); }); CR.position.y = sagAt(0, S) * 0.85;
      streams.forEach((s, i) => { const k = seg(ts, 14.15 + i * 0.25, 14.55 + i * 0.25); s.visible = fm && k > 0; s.scale.set(1 + Math.sin(t * 20 + i) * 0.08, Math.max(0.01, (FH - SLAB) * k), 1); s.material.map.offset.y = -t * 3; s.position.y = -SLAB + sagAt(s.position.x, S); });
      flood9.visible = fm && ts > 14.6; flood9.scale.y = Math.max(0.001, 0.42 * smooth(seg(ts, 14.6, 16.9)));
      hoseFail.visible = fm && ts > T_WATER - 0.2; if (hoseFail.visible) hoseFail.geometry.setDrawRange(0, Math.floor(hoseFail.userData.n * smooth(seg(ts, T_WATER - 0.2, T_WATER + 0.25)) / 3) * 3);
      hoseFin.visible = ts > T_FILL - 0.25 && ts < 44.2; if (hoseFin.visible) hoseFin.geometry.setDrawRange(0, Math.floor(hoseFin.userData.n * smooth(seg(ts, T_FILL - 0.25, T_FILL + 0.15)) / 3) * 3);
      jet.visible = (fm && ts > T_WATER + 0.2 && ts < T_RIP) || (ts > T_FILL + 0.15 && ts < 43.15); if (jet.visible) { const fail = fm; const p0 = fail ? V3(0.7, 1.38, -1.4) : V3(1.55, 1.4, -0.75); const yb = fail ? inflWater.scale.y + 0.02 : POOL.y + BU.wall + BU.water.scale.y * BU.wH; jet.position.copy(p0); jet.scale.set(1, Math.max(0.05, p0.y - yb), 1); jet.rotation.z = fail ? 0.25 : 0.15; jet.material.map.offset.y = -t * 3; }
      // smart
      const bt = (i) => T_STEEL + i * 0.45;
      beams.forEach((b, i) => { const u = seg(ts, bt(i) - 0.25, bt(i) + 0.3); b.visible = ts > bt(i) - 0.25; const k = smoother(u); b.position.set(0, lerp(2.4, 0.15, k) + Math.sin(k * Math.PI) * 0.4, lerp(4.0, BEAMZ[i], k)); b.rotation.set(0, lerp(0.8, 0, k), lerp(0.4, 0, k)); });
      anchors.forEach((a, i) => { const k = easeOutBack(seg(ts, bt(Math.floor(i / 2)) + 0.3, bt(Math.floor(i / 2)) + 0.55), 2.5); a.visible = k > 0; a.scale.setScalar(Math.max(0.01, k)); });
      { const u = seg(ts, T_ROLL - 0.3, T_NODROP); const X = ts < T_ROLL - 0.3 ? -3.0 : lerp(-2.4, 2.4, smooth(u)) + 0.35; const fx = clamp((X + 3.0) / 6, 0, 1);
        MEM.visible = ts > T_ALL; memFloor.scale.x = Math.max(0.001, ts > T_ROOM ? fx * (ts > T_NODROP ? 1 : 1) : 0); memFloor.scale.x = ts > T_NODROP ? 1 : Math.max(0.001, clamp((X + 3) / 6)); memBack.forEach((m) => { const x0 = m.position.x, w = m.geometry.parameters.width; m.scale.x = clamp((X - x0) / w, 0.0001, 1); });
        const kl = smooth(seg(ts, T_ALL, T_ROOM + 0.4)); memL.scale.x = Math.max(0.001, kl); const kr = smooth(seg(ts, T_HYDRO + 0.4, T_NODROP)); memR.scale.x = Math.max(0.001, kr); memCut[0].scale.x = Math.max(0.001, fx); memCut[0].position.x = -3.0 * (1 - fx); memCut[1].visible = kl > 0.9; memCut[2].visible = kr > 0.9; }
      bowl.visible = ts > T_PUT - 0.35 || tz; { const u = seg(ts, T_PUT - 0.35, T_BOWL); const k = smoother(u); const land = wobble(ts, T_BOWL, 3, 6) * 0.03; bowl.position.set(POOL.x, lerp(4.5, POOL.y, easeIn(k) * 0 + k) + (ts > T_BOWL ? land : 0), lerp(4.5, POOL.z, k)); bowl.rotation.set(lerp(-0.25, 0, k), lerp(0.35, 0, k), 0); }
      BU.seams.forEach((p, i) => { const k = smooth(seg(ts, T_SEAL + 0.1 + i * 0.13, T_SEAL + 0.4 + i * 0.13)); p.scale.y = Math.max(0.0001, k); }); BU.seamM.emissiveIntensity = ts > T_SEAL && ts < T_PIPE0 + 0.3 ? 0.6 * (1 - seg(ts, T_PIPE0 - 0.3, T_PIPE0 + 0.3)) : 0;
      pipe.visible = ts > T_PIPE0 - 0.05; pipe.geometry.setDrawRange(0, Math.floor(pipeN * smooth(seg(ts, T_PULL - 0.3, T_BATH)) / 3) * 3); drainC.visible = ts > T_PIPE0 - 0.2; valve.visible = ts > T_DRAIN; valve.scale.setScalar(easeOutBack(seg(ts, T_DRAIN, T_DRAIN + 0.3), 2.5) || 0.001);
      motor.visible = ts > T_MOTOR - 0.2; motor.scale.setScalar(Math.max(0.001, easeOutBack(seg(ts, T_MOTOR - 0.2, T_MOTOR + 0.25), 2.6))); motor.userData.fan.rotation.x = ts > T_DRIVE ? t * 25 : 0;
      motor.userData.led.material.color.setHex(ts > T_DRIVE ? 0x3aff6a : 0x444444);
      // bowl water level: dream / fill / final
      { let lv = 0; if (t > T_SO - 0.15 && t < T_FILL && !tz) lv = WLEVEL * smooth(seg(t, T_SO - 0.15, T_SO + 0.15)) * (1 - seg(t, T_FILL - 0.15, T_FILL)); if (ts > T_FILL) lv = WLEVEL * smooth(seg(ts, T_FILL + 0.1, 43.15));
        if (ts > T_SPLASH) lv += wobble(ts, T_SPLASH, 1.8, 2.5) * 0.04; BU.water.scale.y = Math.max(0.001, lv); BU.water.visible = lv > 0.005; BU.caustic.offset.set(t * 0.05, t * 0.03); BU.top.position.y = 0; BU.wv.scale.y = 1 * BU.wH; BU.top.position.y = BU.wH;
        BU.water.scale.y = Math.max(0.001, lv); }
      // ---- characters ----
      heroUpdate(ts, t); nbUpdate(ts, t);
      particles(ts, t);
      // ---- lights ----
      const heat = ts < T_SET ? 1 : 0.6; sun.intensity = 2.4; hemi.intensity = 1.05;
      // ---- grade ----
      grade.uniforms.time.value = t;
      grade.uniforms.haze.value = t < T_MAKE ? 1 - 0.6 * seg(t, T_DECIDE, T_MAKE) : 0;
      grade.uniforms.dream.value = dreamK(t);
      const warm = t < T_MAKE ? 1 : 0.35; grade.uniforms.tint.value.set(1 + 0.06 * warm, 1 + 0.0 * warm, 1 - 0.1 * warm);
      grade.uniforms.sat.value = 1.12; grade.uniforms.contrast.value = 1.05;
      grade.uniforms.vhs.value = t > T_SMART - 0.02 && t < 17.6 ? 1 : 0;
      const flp = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(t - tt) / w) * a;
      grade.uniforms.flash.value = flp(T_DECIDE, 0.1, 0.3) + flp(T_MAKE + 0.02, 0.08, 0.5) + flp(T_RIP, 0.08, 0.3) + flp(T_STEEL, 0.06, 0.2) + flp(T_BOWL, 0.08, 0.2) + flp(T_CONG, 0.1, 0.3) + flp(T_SO - 0.1, 0.12, 0.35) + flp(T_FILL, 0.1, 0.3);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(Math.max(0, t - 1 / 30));
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.min(30, Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2])); const amp = 0.0025 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.05 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.008 + Math.sin(t * 0.37 + 1) * 0.006); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1); if (fp.distanceTo(V3(...cp1)) > 40) fp.copy(V3(...cp1)).lerp(V3(...ct1), 40 / fp.distanceTo(V3(...cp1))); const a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (ts > T_FLOOR && ts < T_RIP + 0.4 && fm ? Math.sin(t * 47) * 0.02 + Math.sin(t * 31) * 0.015 : 0) + (Math.abs(ts - T_BOWL - 0.1) < 0.25 ? Math.sin(t * 50) * 0.03 * (1 - Math.abs(ts - T_BOWL - 0.1) / 0.25) : 0) + (Math.abs(ts - T_SPLASH - 0.1) < 0.3 && !tz ? Math.sin(t * 45) * 0.02 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; cam.updateMatrixWorld(); }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.03) vel.setLength(0.03);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-0.9);
      // sun follows the camera target (shadow frustum)
      { const tg = V3(...ct1); if (tg.distanceTo(V3(...cp1)) > 30) { sun.shadow.camera.left = sun.shadow.camera.bottom = -45; sun.shadow.camera.right = sun.shadow.camera.top = 45; } else { sun.shadow.camera.left = sun.shadow.camera.bottom = -9; sun.shadow.camera.right = sun.shadow.camera.top = 9; } sun.shadow.camera.updateProjectionMatrix(); sun.target.position.copy(tg); sun.position.copy(tg).add(V3(-7, 14, 16)); }
      if (QS.get('noshadow')) sun.castShadow = false; if (QS.get('nobloom')) bloom.enabled = false;
      composer.render();
      hud.draw(t, cam, { ts, hero, nb, POOL, BU, FH, S, tz, wy: POOL.y + BU.wall + BU.wH * WLEVEL });
    },
  };
}
