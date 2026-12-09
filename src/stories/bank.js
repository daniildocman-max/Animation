// «Ограбление банка через туннель» — cutaway story (house «lawn shop» → tunnel under the road → bank vault), plasticine frog hero,
// 9:16, 30 fps. Times = voice-over times (audio/bank_voice.mp3). Debug: --extra "cam=x,y,z,tx,ty,tz,fov", "st=<story time>", noshadow, nobloom.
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
import { Char3D, walkPose, mixPose } from '../char3d.js';
import * as TX from '../tex.js';
import { BankHUD } from './bank_hud.js';
import { makeHouse as makeTHouse, makeTree, makeCar } from './tornado_models.js';
import { makeLadder, makeShovel } from './well_models.js';
import { V3, sm, metal, box, cyl, shadowAll, makeFrog, billTex, makeBundle, makeCashStack, makeBank, makeSecCam, makeShopHouse, makeYardSign, makeShopSign,
  makeGrassRoll, makeSoilBag, makeBlueBarrel, makeWinch, makeAC, ductMat, makeJackhammer, makeVaultDoor, makeBulb, makeVan } from './bank_models.js';

export const DURATION = 58.2;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0;

// ---------- layout (section plane z = 0, ground y = 0, slab z ∈ [-D, 0]) ----------
const D = 3.4;
const HCX = -8.6, FL = 0.22;                    // rented house centre x, floor top
const ROAD = [-4.5, 1.5];
const BX = 9.0, BZ = -3.2;                      // bank façade wall
const FLR = -7.2, CEIL = -5.6;                  // tunnel floor / ceiling
const SH = { x: [-7.2, -6.0], y: [FLR, 0], zd: 1.8 };
const TUN = { x: [-6.0, 9.4], y: [FLR, CEIL], zd: 1.8 };
const VAULT = { x: [5.5, 12.5], y: [-4.6, -2.0], zd: 3.0 };
const PLUG = { x: [8.6, 9.4], y: [CEIL, -4.6], zd: 1.2 };
const HOLES = [SH, TUN, VAULT, PLUG];
const CONC = { x: [5.0, 13.0], y: [-5.6, -1.4] };
const PX = 9.0, PZ = -0.6;                      // hole through the vault floor
const SCAM = V3(12.2, -2.35, -2.62);            // security camera in the vault
const TZ = -0.9;                                // walking line in the tunnel

// ---------- key times (voice) ----------
const T_POP = 0.32, T_67 = 1.3, T_CAMQ = 3.4, T_REC = 3.86, T_DUCK = 4.04, T_Q = 4.44, T_REW = 4.72, T_REW1 = 5.2,
  T_FORGET = 5.26, T_DOOR = 6.1, T_PATH = 6.64, T_UNDER = 7.5,
  T_RENT = 8.3, T_HOUSE = 8.78, T_ROAD = 9.3, T_DIG = 10.08,
  T_NEIGH = 11.24, T_SUSP = 12.08, T_PILES = 13.68, T_OPEN = 14.6, T_FAKE = 15.02, T_SHOP = 15.46, T_LAWN = 15.88,
  T_BAGS = 16.58, T_SHIP = 17.44, T_ORDER = 18.1,
  T_SAND = 18.88, T_FALL = 19.22, T_WALLS = 20.2, T_WOOD = 21.04, T_FILM = 21.74,
  T_INSIDE = 22.5, T_BREATH = 23.2, T_DUST = 24.12, T_SO = 24.68, T_STREET = 25.16, T_PULL = 25.48, T_AC = 27.1,
  T_3M = 27.86, T_UNDERV = 29.84, T_VAULT = 30.06,
  T_AHEAD = 31.12, T_METER = 31.68, T_REBAR = 32.2,
  T_STORM = 33.68, T_FRI = 34.62, T_EVE = 35.04,
  T_WKND = 35.8, T_GUARD = 37.12, T_NOTH = 37.56, T_MON = 38.8,
  T_IN = 39.86, T_TONS = 41.3,
  T_HAND = 42.38, T_CANT = 43.36, T_SO2 = 43.92, T_PACK = 44.56, T_BARREL = 45.22, T_PULL2 = 45.8, T_WINCH = 46.92,
  T_RES = 47.86, T_PERF = 48.66, T_BRAZ = 49.98,
  T_FOUND = 50.88, T_NOTF = 51.74, T_WAY = 52.22, T_SELL = 53.98, T_PAIR = 54.48, T_NEIGHB = 55.64, T_END = 56.3;

const hookMode = (t) => t < T_REW1;
const stateT = (t) => (DBT ? DBT : hookMode(t) ? t + (T_IN - T_POP) : t);
// digging: tunnel face x (the tunnel is drawn up to the face)
const DIG = [[10.1, -6.0], [11.1, -6.0], [14.6, -2.5], [19.0, 1.0], [25.0, 3.5], [28.0, 6.0], [30.0, 9.4]];
function faceX(t) { if (t <= DIG[0][0]) return -6.0; for (let i = 0; i < DIG.length - 1; i++) { const a = DIG[i], b = DIG[i + 1]; if (t <= b[0]) return lerp(a[1], b[1], seg(t, a[0], b[0])); } return 9.4; }
const shaftY = (t) => lerp(0, FLR, seg(t, 10.1, 11.1));
const nightK = (t) => t < 34.0 ? 0 : t < 47.6 ? smooth(seg(t, 34.0, 35.2)) : 1 - smooth(seg(t, 47.6, 50.2));

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.022 }, sat: { value: 1.1 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 }, rec: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs, rec; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (rec > 0.0) { vec2 d = uv - 0.5; uv = 0.5 + d * (1.0 - rec * 0.08 * dot(d, d) * 4.0); }
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      if (rec > 0.0) { float g = dot(c, vec3(0.3,0.59,0.11)); c = mix(c, vec3(g*0.85, g*1.05, g*0.9), rec*0.75); c *= 1.0 - rec*0.12*step(0.5, fract(uv.y*res.y*0.18)); }
      vec2 d = vUv-0.5; c *= mix(1.0-vignette-rec*0.3, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs*0.08 + rec*0.06);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [T_REW1, [7.0, 2.0, 12.5], [9.0, 3.0, -3], 52],
  [T_PATH, [7.4, 1.9, 11.6], [9.0, 2.9, -3], 52],
  [7.5, [1.4, -1.2, 33], [1.2, -2.4, -1], 50],
  [8.2, [1.4, -1.2, 32], [1.2, -2.4, -1], 50],
  [8.5, [-4.4, 1.5, 7.6], [-5.2, 1.1, -1.0], 46, 'whip'],
  [9.3, [-4.6, 1.5, 7.2], [-5.4, 1.05, -1.0], 46],
  [9.85, [-3.6, 1.7, 8.2], [-3.4, 1.2, -1.5], 48],
  [10.15, [-6.2, 0.2, 7.4], [-6.6, -0.9, -1.0], 48],
  [11.1, [-6.0, -4.4, 8.4], [-6.6, -5.0, -1.0], 48],
  [11.5, [-13.8, 1.6, 8.4], [-13.6, 1.15, -1.2], 46, 'whip'],
  [14.4, [-13.4, 1.7, 8.8], [-13.2, 1.2, -1.2], 46],
  [14.9, [-9.6, 2.4, 11.6], [-9.3, 2.1, -1.5], 48],
  [16.4, [-9.4, 2.3, 10.8], [-9.1, 2.0, -1.5], 48],
  [16.8, [-2.2, 1.9, 7.6], [-4.0, 1.0, -2.4], 48, 'whip'],
  [18.7, [-1.6, 2.2, 8.6], [-3.4, 1.0, -3.6], 48],
  [19.1, [1.1, -6.1, 4.4], [0.6, -6.45, -1], 46, 'whip'],
  [22.3, [1.9, -6.15, 4.0], [1.5, -6.45, -1], 44],
  [24.5, [2.7, -6.25, 3.3], [2.4, -6.4, -1], 42],
  [24.95, [-3.6, 1.0, 5.6], [-5.0, 0.55, -1.3], 44, 'whip'],
  [25.95, [-3.8, 0.8, 6.2], [-5.2, 0.3, -1.3], 46],
  [26.25, [-3.4, -3.6, 9.5], [-4.0, -4.6, -1], 50, 'whip'],
  [26.9, [-2.6, -4.0, 10.0], [-3.0, -5.0, -1], 50],
  [27.25, [4.1, -6.0, 4.8], [4.9, -6.4, -1], 46, 'whip'],
  [27.8, [4.3, -6.0, 4.6], [5.1, -6.4, -1], 46],
  [28.1, [5.3, -4.2, 18.5], [5.5, -4.6, -1], 46, 'whip'],
  [30.9, [5.6, -4.0, 17.5], [5.8, -4.4, -1], 46],
  [31.4, [10.7, -5.2, 5.6], [9.3, -5.45, -0.6], 46, 'whip'],
  [33.4, [10.5, -5.25, 5.0], [9.3, -5.45, -0.6], 46],
  [33.9, [10.9, -6.2, 4.8], [9.15, -5.8, -0.6], 46, 'whip'],
  [35.6, [10.7, -6.15, 4.4], [9.15, -5.8, -0.6], 46],
  [36.0, [9.3, 1.9, 11.2], [9.0, 2.2, -3], 50, 'whip'],
  [39.6, [8.6, 1.8, 10.2], [8.4, 2.1, -3], 50],
  [39.8, [10.4, -3.75, 4.6], [9.0, -3.95, -1.2], 46, 'whip'],
  [42.3, [10.2, -3.7, 4.2], [9.2, -3.95, -1.2], 46],
  [42.9, [10.9, -3.55, 3.9], [10.8, -3.95, -1.2], 46],
  [43.9, [10.9, -3.55, 3.6], [10.8, -3.95, -1.2], 46],
  [44.3, [9.8, -3.45, 4.2], [10.3, -3.95, -1.0], 46],
  [45.45, [9.9, -3.5, 4.0], [10.3, -3.95, -1.0], 46],
  // barrels in the tunnel: special-cased (follow cam)
  [T_RES, [-8.4, 1.5, 6.6], [-8.5, 1.15, -1.6], 46, 'whip'],
  [49.2, [-8.2, 1.7, 8.0], [-8.4, 1.3, -1.6], 46],
  [50.75, [-3.4, 4.0, 19.5], [0.5, 3.0, -3.0], 52],
  [51.0, [9.0, -3.35, 4.6], [9.0, -3.45, -2.0], 46, 'whip'],
  [52.15, [9.0, -3.4, 4.0], [9.0, -3.5, -2.0], 46],
  [52.45, [-12.6, 1.5, 7.0], [-12.8, 1.0, -1.0], 46, 'whip'],
  [55.6, [-12.4, 1.5, 6.4], [-12.7, 1.0, -1.0], 44],
  [58.2, [-11.8, 2.4, 10.0], [-12.4, 1.4, -1.5], 48],
];
const whipE = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const mixCam = (a, b, k) => [a[0], a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)];
const BARX = (t) => lerp(7.2, -6.6, smoother(seg(t, 45.55, 46.95))); // lead barrel x in the tunnel
function hookCam(t) {
  const A = [t, [9.0, -3.75, 3.9], [9.0, -4.25, -1.4], 48];
  const B = [t, [9.0, -3.55, 4.8], [9.0, -3.75, -1.0], 44];
  const C = [t, [8.0, -3.0, 4.2], [10.3, -3.45, -1.5], 50];
  const P = [t, [SCAM.x - 0.25, SCAM.y - 0.05, SCAM.z + 0.32], [PX, -4.55, PZ], 52];
  if (t < T_POP) return A;
  if (t < T_CAMQ) { const k = easeOut(seg(t, T_POP, T_POP + 0.9)); const c = mixCam(A, B, k); c[1][2] -= seg(t, 1.3, T_CAMQ) * 0.5; return c; }
  if (t < T_REC) return mixCam(B, C, whipE(seg(t, T_CAMQ, T_CAMQ + 0.3)));
  return P;
}
function camAt(t) {
  if (hookMode(t)) return hookCam(Math.min(t, T_REW));
  if (t > 45.45 && t < T_RES) { const bx = BARX(t); const fol = [t, [bx + 2.3, -6.0, 4.8], [bx + 1.0, -6.55, -1], 46]; const win = [t, [-4.9, 0.4, 6.4], [-6.3, -0.6, -1.5], 48];
    const a = CK.find((k) => k[0] === 45.45); if (t < 45.75) return mixCam(a, fol, whipE(seg(t, 45.45, 45.75))); if (t < T_WINCH) return fol; return mixCam(fol, win, whipE(seg(t, T_WINCH, T_WINCH + 0.35))); }
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { if (t < a[0]) return a; const u = clamp((t - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? whipE(u) : smoother(u); return mixCam(a, b, k); } }
  return CK[CK.length - 1];
}
const BEATS = [T_POP, T_67, T_REC, T_DOOR, T_HOUSE, T_DIG, T_SUSP, T_SHOP, T_SHIP, T_FALL, T_WOOD, T_FILM, T_DUST, T_STREET, T_AC, T_VAULT, T_METER, T_REBAR, T_FRI, T_MON, T_IN, T_TONS, T_CANT, T_BARREL, T_WINCH, T_PERF, T_BRAZ, T_NOTF, T_SELL, T_NEIGHB];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xd8e6f0, 60, 260);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5aa0e8) }, hor: { value: new THREE.Color(0xdcecf8) }, night: { value: 0 }, time: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float night, time; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q + vec2(time*0.02, 0.0));
        c = mix(c, mix(vec3(1.0), vec3(0.3,0.3,0.5), night), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.6);
        vec2 sp = floor(vP.xy*260.0 + vP.z*17.0); float st = step(0.996, n(sp)) * smoothstep(0.05, 0.3, vP.y); c += vec3(st) * night * 0.9; gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x9a8a70, 1.0); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3; }
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.5); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 90 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.45); fill.position.set(6, 3, 20); scene.add(fill);
  const frontFill = new THREE.DirectionalLight(0xfff0e0, 0.0); frontFill.position.set(2, 5, 20); scene.add(frontFill);
  const vaultL = new THREE.PointLight(0xfff0d0, 0, 9, 1.3); vaultL.position.set(9.0, -2.3, -1.2); scene.add(vaultL);
  const tunL = [-5.0, -0.5, 3.6, 7.6].map((x) => { const l = new THREE.PointLight(0xffc880, 0, 6.5, 1.4); l.position.set(x, -5.85, -0.6); scene.add(l); return l; });
  const houseL = new THREE.PointLight(0xffd8a0, 0, 9, 1.4); houseL.position.set(HCX - 0.5, 2.6, -2.2); scene.add(houseL);
  const bankL = new THREE.PointLight(0xffd070, 0, 12, 1.4); bankL.position.set(BX, 3.6, BZ + 2.6); scene.add(bankL);
  const sparkL = new THREE.PointLight(0xffb040, 0, 4, 1.5); sparkL.position.set(PX, -5.75, -0.3); scene.add(sparkL);

  // ---------- ground section ----------
  const tSoil = TX.soil(7, '#b48a58');
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const concT = TX.concrete(3, '#a8a49c'); const concM = new THREE.MeshStandardMaterial({ map: concT.map ?? concT, vertexColors: true, roughness: 0.9 });
  const inR = (x, y, R) => x > R.x[0] - 1e-6 && x < R.x[1] + 1e-6 && y > R.y[0] - 1e-6 && y < R.y[1] + 1e-6;
  const kind = (cx, cy) => inR(cx, cy, CONC) ? 'c' : cx > ROAD[0] && cx < ROAD[1] && cy > -0.2 ? 'a' : 's';
  const colAt = (k, y, z) => { let c; if (k === 'c') c = new THREE.Color(0xc8c4bc).lerp(new THREE.Color(0x9a968e), clamp(-y / 6)); else if (k === 'a') c = new THREE.Color(0x4a4a4e); else c = new THREE.Color().lerpColors(new THREE.Color(0xe0b880), new THREE.Color(0x8a6038), clamp((-y - 0.2) / 9) ** 0.8); return c.multiplyScalar(lerp(1, 0.62, clamp(-z / 2.4))); };
  const G = new THREE.Group(); scene.add(G);
  { const X0 = -40, X1 = 40, Y0 = -14; const cuts = [CONC.x[0], CONC.x[1], ROAD[0], ROAD[1]], cutsY = [CONC.y[0], CONC.y[1], -0.2];
    const xs = [...new Set([X0, X1, ...cuts, ...HOLES.flatMap((h) => h.x)])].sort((a, b) => a - b), ys = [...new Set([Y0, 0, ...cutsY, ...HOLES.flatMap((h) => h.y)])].sort((a, b) => a - b);
    const zdAt = (i, j) => { if (i < 0 || j < 0 || i >= xs.length - 1 || j >= ys.length - 1) return 0; const mx = (xs[i] + xs[i + 1]) / 2, my = (ys[j] + ys[j + 1]) / 2; let zd = 0; for (const h of HOLES) if (inR(mx, my, h)) zd = Math.max(zd, h.zd); return zd; };
    const bufs = { s: { p: [], n: [], u: [], c: [] }, c: { p: [], n: [], u: [], c: [] } };
    const quad = (b, k, P, N, uvf) => { const o = b; for (const i of [0, 1, 2, 0, 2, 3]) { const v = P[i]; o.p.push(...v); o.n.push(...N); o.u.push(...uvf(v)); const c = colAt(k, v[1], v[2]); o.c.push(c.r, c.g, c.b); } };
    const S = 2.4;
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
      const x0 = xs[i], x1 = xs[i + 1], y0 = ys[j], y1 = ys[j + 1]; const zd = zdAt(i, j); const k = kind((x0 + x1) / 2, (y0 + y1) / 2); const b = bufs[k === 'c' ? 'c' : 's'];
      if (zd >= D) continue; const z = -zd;
      quad(b, k, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, 1], (v) => [v[0] / S, v[1] / S]);
      const nr = zdAt(i + 1, j); if (nr > zd) quad(b, k, [[x1, y0, z], [x1, y0, -nr], [x1, y1, -nr], [x1, y1, z]], [1, 0, 0], (v) => [v[2] / S, v[1] / S]);
      const nl = zdAt(i - 1, j); if (nl > zd) quad(b, k, [[x0, y0, -nl], [x0, y0, z], [x0, y1, z], [x0, y1, -nl]], [-1, 0, 0], (v) => [v[2] / S, v[1] / S]);
      const nu = j + 1 < ys.length - 1 ? zdAt(i, j + 1) : 0; if (nu > zd) quad(b, k, [[x0, y1, z], [x1, y1, z], [x1, y1, -nu], [x0, y1, -nu]], [0, 1, 0], (v) => [v[0] / S, v[2] / S]);
      const nd = zdAt(i, j - 1); if (nd > zd) quad(b, k, [[x0, y0, -nd], [x1, y0, -nd], [x1, y0, z], [x0, y0, z]], [0, -1, 0], (v) => [v[0] / S, v[2] / S]);
    }
    for (const [key, mat] of [['s', soilM], ['c', concM]]) { const b = bufs[key]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; G.add(m); } }
  // ground top: grass (house side), asphalt road, paving (bank side) — hole over the shaft
  const tGrass = TX.grass(8); tGrass.map.repeat.set(1, 1);
  const grassM = new THREE.MeshStandardMaterial({ map: tGrass.map, roughness: 0.95, color: 0xd8f0c0 });
  const asphT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#4a4a50'; c.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.12})`; c.fillRect(r() * w, r() * h, 2, 2); } c.fillStyle = '#f2f2e8'; for (let y = 0; y < h; y += 128) c.fillRect(w / 2 - 6, y, 12, 70); });
  const asphM = new THREE.MeshStandardMaterial({ map: asphT, roughness: 0.9 });
  const paveT = TX.tiles(11, '#d8d0c0', '#c4bcac'); const paveM = new THREE.MeshStandardMaterial({ map: paveT.map, roughness: 0.85 });
  const topPlane = (x0, x1, z0, z1, mat, rep = 2.4) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0.002, (z0 + z1) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / rep, p.getZ(i) / rep); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; G.add(m); return m; };
  topPlane(-120, SH.x[0], -120, 0, grassM); topPlane(SH.x[1], ROAD[0], -120, 0, grassM); topPlane(SH.x[0], SH.x[1], -120, -SH.zd, grassM);
  topPlane(ROAD[0], ROAD[1], -120, 0, asphM, 6); topPlane(ROAD[1], 120, -120, 0, paveM, 2.0);
  { const curbM = sm(0xd8d4cc); for (const x of ROAD) box(G, 0.2, 0.12, 120, curbM, x, 0.06, -60); }
  // stones + roots + rebar in the section
  { const r = rng(21); const stoneM = sm(0x9a8a74, { flatShading: true, roughness: 0.9 });
    const inHole = (x, y, pad = 0.2) => HOLES.some((h) => x > h.x[0] - pad && x < h.x[1] + pad && y > h.y[0] - pad && y < h.y[1] + pad) || inR(x, y, { x: [CONC.x[0] - 0.2, CONC.x[1] + 0.2], y: [CONC.y[0] - 0.2, CONC.y[1] + 0.2] });
    const st = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), stoneM, 260); let n = 0; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 600 && n < 260; i++) { const x = -30 + r() * 60, y = -0.4 - Math.pow(r(), 1.1) * 13; if (inHole(x, y)) continue; const s = 0.03 + r() * 0.09; m4.compose(V3(x, y, 0), q.setFromEuler(e.set(r() * 3, r() * 3, 0)), V3(s, s, s * 0.5)); st.setMatrixAt(n++, m4); }
    st.count = n; G.add(st);
    const rootM = sm(0x6a4a2a, { roughness: 0.9 }); for (const [x0, sx] of [[-17, 1], [-14.5, -1], [-21, 1]]) { const pts = []; for (let k = 0; k < 6; k++) pts.push(V3(x0 + sx * k * 0.25 + Math.sin(k) * 0.15, -0.05 - k * 0.32, 0.005)); const tm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.03, 5), rootM); tm.scale.z = 0.3; G.add(tm); } }
  const rebarM = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.6, metalness: 0.4, emissive: 0xff7a20, emissiveIntensity: 0 });
  const rebarG = new THREE.Group(); scene.add(rebarG); const rebarPlug = new THREE.Group(); scene.add(rebarPlug);
  { const add = (grp, x0, x1, y, h = 0.035) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, 0.02), rebarM); m.position.set((x0 + x1) / 2, y, 0.006); grp.add(m); };
    for (const y of [-4.8, -5.4]) { add(rebarG, CONC.x[0] + 0.15, PLUG.x[0], y); add(rebarG, PLUG.x[1], CONC.x[1] - 0.15, y); add(rebarPlug, PLUG.x[0], PLUG.x[1], y); }
    for (let x = CONC.x[0] + 0.3; x < CONC.x[1] - 0.2; x += 0.4) { const grp = x > PLUG.x[0] && x < PLUG.x[1] ? rebarPlug : rebarG; const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.6, 0.02), rebarM); m.position.set(x, -5.1, 0.006); grp.add(m); } }

  // ---------- buildings ----------
  const house = makeShopHouse({ w: 6, d: 5, h: 3.0, hx0: SH.x[0] - HCX, hx1: SH.x[1] - HCX, hz: SH.zd }); house.position.set(HCX, 0, 0); scene.add(house);
  const yardSign = makeYardSign(); yardSign.position.set(-4.95, 0, -0.5); yardSign.rotation.y = -0.25; scene.add(yardSign);
  const shopSign = makeShopSign(); scene.add(shopSign);
  const nb = makeTHouse(5, 4.5, 2.6, '#bfe0f0', '#6a7a9a', 2, 1); nb.position.set(-16.6, 0, -3.3); scene.add(nb);
  const bank = makeBank(); bank.position.set(BX, 0, BZ); scene.add(bank); const BU = bank.userData;
  // red view cones of the façade cameras
  const coneM = new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  const cones = BU.cams.map((c) => { const cg = new THREE.ConeGeometry(1.1, 4.2, 24, 1, true); cg.translate(0, -2.1, 0); cg.rotateX(-Math.PI / 2); const m = new THREE.Mesh(cg, coneM); m.position.set(0, -0.05, 0.45); c.userData.pivot.add(m); m.rotation.x = 0; return m; });
  // background: trees, far blocks, parked car
  const BG = new THREE.Group(); scene.add(BG);
  { const r = rng(9); for (let i = 0; i < 16; i++) { const x = -40 + i * 5.3 + r() * 2; if (x > -20 && x < 17) continue; const tr = makeTree(3.5 + r() * 2, i + 3); tr.position.set(x, 0, -2 - r() * 3); BG.add(tr); }
    for (const [x, z] of [[-12.5, -7.5], [-4.5 - 1.6, -9], [2.6, -8], [17.5, -6], [-21, -6]]) { const tr = makeTree(4 + r() * 1.5, 30 + Math.round(x)); tr.position.set(x, 0, z); BG.add(tr); }
    for (let i = 0; i < 9; i++) { const h = makeTHouse(5 + r() * 2, 5, 2.6 + r(), ['#f0d8b0', '#e8c8c8', '#d0e0c0', '#c8d8e8'][i % 4], '#8a5a4a', 10 + i, 1 + (i % 2)); h.position.set(-34 + i * 9 + r() * 2, 0, -16 - r() * 6); BG.add(h); }
    const car = makeCar(0x3a7ad8, 2); car.position.set(0.4, 0, -9); car.rotation.y = Math.PI / 2; BG.add(car); }

  // ---------- underground props ----------
  const pl = TX.planks(4); const plankM = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.8 }); plankM.map.repeat.set(1, 0.8);
  const beamM = sm(0x8a5a32, { roughness: 0.85 });
  const filmT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = 'rgba(200,230,255,0.25)'; c.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 40; i++) { c.strokeStyle = `rgba(255,255,255,${0.2 + r() * 0.5})`; c.lineWidth = 1 + r() * 3; c.beginPath(); const x = r() * w; c.moveTo(x, 0); c.bezierCurveTo(x + (r() - 0.5) * 60, h * 0.3, x + (r() - 0.5) * 60, h * 0.6, x + (r() - 0.5) * 40, h); c.stroke(); } });
  const filmM = new THREE.MeshStandardMaterial({ map: filmT, transparent: true, opacity: 0.85, roughness: 0.15, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const lining = []; // segments of tunnel lining: {x, back, film, post}
  const tunH = CEIL - FLR;
  for (let x = SH.x[1]; x < TUN.x[1] - 0.01; x += 1.0) { const w = Math.min(1.0, TUN.x[1] - x); const L = { x, w, grp: new THREE.Group(), film: null };
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w, tunH), plankM); b.position.set(x + w / 2, (FLR + CEIL) / 2, -TUN.zd + 0.02); L.grp.add(b);
    const cl = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, TUN.zd), plankM); cl.position.set(x + w / 2, CEIL - 0.025, -TUN.zd / 2); L.grp.add(cl);
    box(L.grp, 0.1, tunH, 0.1, beamM, x + 0.05, (FLR + CEIL) / 2, -TUN.zd + 0.07); box(L.grp, 0.1, tunH, 0.1, beamM, x + 0.05, (FLR + CEIL) / 2, -0.06); box(L.grp, 0.1, 0.1, TUN.zd, beamM, x + 0.05, CEIL - 0.05, -TUN.zd / 2);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, tunH - 0.1), filmM); f.position.set(x + w / 2, (FLR + CEIL) / 2, -TUN.zd + 0.12); f.visible = false; scene.add(f); L.film = f;
    shadowAll(L.grp); scene.add(L.grp); lining.push(L); }
  // shaft lining (planks on the back wall) + ladder
  { const b = new THREE.Mesh(new THREE.PlaneGeometry(SH.x[1] - SH.x[0], -FLR), plankM); b.position.set((SH.x[0] + SH.x[1]) / 2, FLR / 2, -SH.zd + 0.02); scene.add(b); b.userData.shaft = true; lining.shaftBack = b; }
  const ladder = makeLadder(7.3); ladder.position.set(SH.x[0] + 0.25, FLR, -1.45); scene.add(ladder);
  const ladder2 = makeLadder(2.7); ladder2.position.set(PX, FLR, -1.12); scene.add(ladder2);
  const bulbs = []; for (let x = -5.3; x < 9.2; x += 2.0) { const b = makeBulb(); b.position.set(x, CEIL - 0.25, -0.9); scene.add(b); bulbs.push(b); }
  // fills: the parts of the tunnel / shaft not dug yet
  const fillM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, roughness: 0.95, color: 0xd8b280 });
  const shaftFill = new THREE.Mesh(new THREE.BoxGeometry(SH.x[1] - SH.x[0], -FLR, SH.zd), fillM); shaftFill.geometry.translate(0, FLR / 2, -SH.zd / 2); shaftFill.position.set((SH.x[0] + SH.x[1]) / 2, 0, 0); scene.add(shaftFill);
  const tunFill = new THREE.Mesh(new THREE.BoxGeometry(1, tunH, TUN.zd), fillM); tunFill.geometry.translate(0.5, (FLR + CEIL) / 2, -TUN.zd / 2); scene.add(tunFill);
  { const u = tunFill.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 0.5, u.getY(i) * 0.7); }
  const plugM = new THREE.MeshStandardMaterial({ map: concT.map ?? concT, color: 0xbab6ae, roughness: 0.9 });
  const plug = new THREE.Mesh(new THREE.BoxGeometry(PLUG.x[1] - PLUG.x[0], PLUG.y[1] - PLUG.y[0], PLUG.zd), plugM); plug.position.set((PLUG.x[0] + PLUG.x[1]) / 2, (PLUG.y[0] + PLUG.y[1]) / 2, -PLUG.zd / 2); scene.add(plug);
  const crackT = canvasTex(256, 320, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(30,25,20,0.9)'; c.lineCap = 'round'; const r = rng(8); for (let k = 0; k < 7; k++) { c.lineWidth = 3 + r() * 4; let x = w / 2 + (r() - 0.5) * 30, y = h; c.beginPath(); c.moveTo(x, y); for (let i = 0; i < 9; i++) { x += (r() - 0.5) * 50; y -= 18 + r() * 22; c.lineTo(x, y); } c.stroke(); } });
  const crackM = new THREE.MeshBasicMaterial({ map: crackT, transparent: true, opacity: 0, depthWrite: false });
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(PLUG.x[1] - PLUG.x[0], PLUG.y[1] - PLUG.y[0]), crackM); crack.position.set(PX, (PLUG.y[0] + PLUG.y[1]) / 2, 0.01); scene.add(crack);
  const crackTop = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), crackM); crackTop.rotation.x = -Math.PI / 2; crackTop.position.set(PX, -4.595, PZ - 0.2); scene.add(crackTop);
  // vault interior
  const VLT = new THREE.Group(); scene.add(VLT);
  const stacks = [[7.4, -2.45], [10.6, -2.45], [6.4, -1.35], [11.95, -0.75], [12.0, -2.5], [6.1, -2.45], [7.6, -0.65]].map(([x, z], i) => { const s = makeCashStack(6, 9, 5, i + 1); s.position.set(x, -4.6, z); s.rotation.y = (hash(i) - 0.5) * 0.15; VLT.add(s); return s; });
  const vdoor = makeVaultDoor(); vdoor.position.set(9.0, -3.35, -2.97); VLT.add(vdoor);
  const vlamp = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.06, 20), new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xfff0d0, emissiveIntensity: 1.2 })); vlamp.position.set(9.0, -2.04, -1.5); VLT.add(vlamp);
  const secCam = makeSecCam(); secCam.position.copy(SCAM); secCam.rotation.y = -Math.PI * 0.72; VLT.add(secCam);
  const vsign = (() => { const t = canvasTex(512, 160, (c, w, h) => { c.fillStyle = '#c8302a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '800 64px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ХРАНИЛИЩЕ', w / 2, h / 2 + 3); }); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.47), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); m.position.set(6.6, -2.6, -2.97); VLT.add(m); return m; })();
  shadowAll(VLT);
  const vFront = new THREE.Mesh(new THREE.PlaneGeometry(VAULT.x[1] - VAULT.x[0], VAULT.y[1] - VAULT.y[0] + 1.0), new THREE.MeshStandardMaterial({ map: concT.map, color: 0xb8b4ac, roughness: 0.9 })); vFront.position.set((VAULT.x[0] + VAULT.x[1]) / 2, (VAULT.y[0] + VAULT.y[1]) / 2 - 0.5, 0.0); vFront.rotation.y = Math.PI; scene.add(vFront);
  // ---------- people ----------
  const people = [];
  const hero = makeFrog(); scene.add(hero.group); hero.group.scale.setScalar(0.72); people.push(hero);
  const buddy = makeFrog({ coat: '#e8483a', cuff: '#c8302a', pants: '#2f4f8f', sole: '#f2b21f' }); scene.add(buddy.group); buddy.group.scale.setScalar(0.7); people.push(buddy);
  const gran = new Char3D({ smooth: true, coat: '#c86aa8', pants: '#7a4a6a', skirt: '#8a4a7a', hat: 'bonnet', hatColor: '#f0b8d8', hair: '#e0e0e0', skin: '#f0c8a8', shoes: '#4a2a2a', coatLen: 0 }); scene.add(gran.group); gran.group.scale.setScalar(0.68); people.push(gran);
  const guard = new Char3D({ smooth: true, coat: '#2a3a5a', pants: '#1e2638', hat: 'peaked', hatColor: '#2a3a5a', mustache: '#3a2a1a', hair: '#3a2a1a', coatLen: 0, buttons: '#e0b840', skin: '#e8b48a', shoes: '#1a1a1a' }); scene.add(guard.group); guard.group.scale.setScalar(0.76); people.push(guard);
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.userData.noClay || o.material.isMeshBasicMaterial) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh && o !== p.faceMesh) o.castShadow = true; });
    hero.clayBump = clayBump; hero.clayTone = clayTone; }
  // ---------- held / moving props ----------
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.06, 0.02); return obj; };
  const shovel = makeShovel(); holdIn(shovel, hero, 0, -Math.PI / 2 - 0.3); shovel.scale.setScalar(1.6);
  const jack = makeJackhammer(); holdIn(jack, hero, 0, Math.PI); jack.position.set(0.12, -0.04, 0.05); jack.rotation.set(Math.PI, 0, Math.PI / 2); jack.scale.setScalar(1.35);
  const keyM = new THREE.Group(); { const km = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 0.8, roughness: 0.3 }); const r0 = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 20), km); r0.position.y = 0.08; keyM.add(r0); box(keyM, 0.025, 0.16, 0.02, km, 0, -0.02, 0); box(keyM, 0.05, 0.025, 0.02, km, 0.03, -0.08, 0); } holdIn(keyM, hero, 1, 0); keyM.scale.setScalar(1.5);
  const bagH = makeSoilBag(); scene.add(bagH); const bagB = makeSoilBag(); scene.add(bagB);
  const bagsVan = [0, 1, 2].map(() => { const b = makeSoilBag(); scene.add(b); return b; });
  const van = makeVan(); van.rotation.y = Math.PI / 2; scene.add(van);
  const mounds = [[-12.95, -2.2, 0.75], [-12.75, -1.05, 0.6], [-13.35, -1.15, 0.55]].map(([x, z, s]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 3, roughness: 0.95, color: 0xd8b080 })); m.position.set(x, 0, z); m.userData.s = s; m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; });
  const rolls = []; { const P = [[-13.3, -2.0, 0], [-12.45, -2.0, 0], [-12.9, -2.0, 1], [-13.4, -1.1, 0]]; P.forEach(([x, z, lvl], i) => { const r = makeGrassRoll(i + 1); r.position.set(x, lvl * 0.34, z); r.rotation.y = 0.1 * (i - 1); r.scale.setScalar(1.0); scene.add(r); rolls.push(r); }); }
  const rollG = [0, 1].map((i) => { const r = makeGrassRoll(10 + i); scene.add(r); return r; }); // rolls handed to the neighbour
  const ac = makeAC(); ac.position.set(-5.0, 0.32, -1.25); scene.add(ac);
  const duct = (() => { const P = [V3(-5.0, 0.32, -1.45), V3(-5.0, 0.32, -1.75), V3(-5.45, 0.4, -1.75), V3(-6.25, 0.4, -1.5), V3(-6.32, 0.1, -1.45), V3(-6.32, -5.0, -1.45), V3(-6.25, -5.65, -1.45), V3(-5.6, -5.74, -1.45), V3(4.0, -5.74, -1.45)];
    const path = new THREE.CurvePath(); for (let i = 0; i < P.length - 1; i++) path.add(new THREE.LineCurve3(P[i], P[i + 1]));
    const g = new THREE.TubeGeometry(path, 600, 0.085, 10, false); const m = new THREE.Mesh(g, ductMat()); m.castShadow = true; scene.add(m); m.userData.total = g.index.count; return m; })();
  const winch = makeWinch(); winch.position.set(-6.6, FL, -2.55); winch.rotation.y = Math.PI / 2; scene.add(winch);
  const barrels = [0, 1, 2].map((i) => { const b = makeBlueBarrel(i === 1 ? 'ПОДПИШИСЬ' : null); scene.add(b); return b; });
  const houseBarrels = [0, 1, 2].map((i) => { const b = makeBlueBarrel(i === 0 ? 'ПОДПИШИСЬ' : null); b.position.set(HCX - 1.9 + i * 0.68, FL, -3.3 + (i % 2) * 0.35); b.rotation.y = 0.3 * i; scene.add(b); return b; });
  const ropes = [0, 1, 2].map(() => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6), sm(0xc8a870, { roughness: 0.9 })); scene.add(r); return r; });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.015, 20), new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 0.85, roughness: 0.25 })); scene.add(coin);
  const sandHat = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.22, 20), new THREE.MeshStandardMaterial({ map: tSoil.map, color: 0xe8c890, roughness: 0.95 })); sandHat.position.set(0, 0.62, 0.02); hero.head.add(sandHat);
  const sandPile = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.35, 20), new THREE.MeshStandardMaterial({ map: tSoil.map, color: 0xe8c890, roughness: 0.95 })); scene.add(sandPile);
  // particles
  const bills = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.08), new THREE.MeshStandardMaterial({ map: billTex(), side: THREE.DoubleSide, roughness: 0.8 }), 140); bills.frustumCulled = false; scene.add(bills);
  const chunks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xb8b4ac, roughness: 0.9, flatShading: true }), 40); chunks.frustumCulled = false; chunks.castShadow = true; scene.add(chunks);
  const grains = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 5, 4), new THREE.MeshStandardMaterial({ color: 0xe0c08a, roughness: 0.95 }), 260); grains.frustumCulled = false; scene.add(grains);
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.015, 0.015, 0.09), new THREE.MeshBasicMaterial({ color: 0xffd060, toneMapped: false }), 60); sparks.frustumCulled = false; scene.add(sparks);
  const flyBundles = [0, 1, 2, 3, 4, 5].map(() => { const b = makeBundle(); b.scale.setScalar(1.3); scene.add(b); return b; });
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; for (let i = 0; i < 60; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xc8b090, transparent: true, opacity: 0.6, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.75; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.3, 0.5, 0.88); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new BankHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry = 0) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  const HIPY = 0.98 * 0.72;
  const DIGP = (t, sp = 9) => { const s = Math.sin(t * sp); return { armR: [0.9 + s * 0.4, 0.25, 0.3], elbowR: 0.9 - s * 0.3, armL: [1.1 + s * 0.4, -0.05, -0.3], elbowL: 0.7 - s * 0.2, spine: [0.3 + s * 0.12, 0.25, 0], head: [-0.25, 0.2, 0], kneeR: 0.35, kneeL: 0.25, legR: [0.25, 0.1], legL: [-0.1, 0.1], hipY: -0.06 }; };
  // pop through the hole (u = time since the burst)
  function popPose(u) { const k = easeOutBack(seg(u, 0, 0.35), 1.6); const y = lerp(FLR + 0.05, -4.6 - HIPY + 0.15, k); return { y, p: { armR: [2.9, 0.45, 0], elbowR: 0.25, armL: [2.9, 0.45, 0], elbowL: 0.25, head: [-0.12, 0, 0], legR: [0.3, 0.1], legL: [-0.2, 0.1], kneeR: 0.5, kneeL: 0.3 } }; }
  const throwP = (t) => { const s = Math.sin(t * 10); return { armR: [2.4 + s * 0.5, 0.6, 0], elbowR: 0.6 - s * 0.4, armL: [2.4 - s * 0.5, 0.6, 0], elbowL: 0.6 + s * 0.4, head: [-0.15 + s * 0.05, 0, s * 0.08] }; };

  function heroUpdate(t, ts, hook) {
    const H = hero; let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; let vis = true, blinkOK = true; let look = [0, 0];
    shovel.visible = false; jack.visible = false; keyM.visible = false; sandHat.visible = false; bagH.visible = false;
    if (hook) {
      const u = t - T_POP; if (u < 0) { vis = false; } else { const pp = popPose(u); place(H, PX, pp.y, PZ, 0); p = pp.p; f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; blinkOK = false;
        if (t > T_67) { p = { ...p, ...throwP(t) }; f = { eyes: 'happy', mouth: 'grin' }; }
        if (t > T_CAMQ - 0.25) { p = { armR: [0.4, 0.2, 0], elbowR: 1.2, armL: [0.4, 0.2, 0], elbowL: 1.2, head: [-0.15, 1.0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'worried' }; look = [0.8, 0.4]; }
        if (t > T_REC - 0.05) { H.group.rotation.y = 2.13; p.head = [-0.2, 0, 0]; look = [0, 0.3]; }
        if (t > T_DUCK) { const k = easeIn(seg(t, T_DUCK, T_DUCK + 0.22)); H.group.position.y = lerp(pp.y, FLR, k); f = { eyes: 'squeeze', mouth: 'wavy' }; if (k >= 1) vis = false; } }
    } else if (ts < T_RENT) vis = false;
    else if (ts < T_DIG - 0.25) { // walks to the house, takes the key, points at the bank
      const u = seg(ts, T_RENT, 9.0); const x = lerp(-1.6, -4.25, u); place(H, x, 0, -1.0, u < 1 ? -Math.PI / 2 + 0.25 : 0.25);
      if (u < 1) { p = walkPose(ts * 11, 0.5); H.group.position.y += Math.abs(Math.sin(ts * 11)) * 0.03; } else { p = { armL: [2.5, 0.4, 0], elbowL: 0.4, armR: [0.2, 0.15, 0], head: [-0.05, 0, 0.1] }; keyM.visible = ts > T_HOUSE - 0.1; f = { eyes: 'happy', mouth: 'grin' }; }
      if (ts > T_ROAD) { H.group.rotation.y = 0.5; p = { armR: [1.5, -0.3, 0], elbowR: 0.1, armL: [0.2, 0.1, 0], head: [0, 0.6, 0] }; f = { eyes: 'open', mouth: 'smirk', brow: 'angry' }; look = [-1, 0]; }
    } else if (ts < 11.4) { // digging the shaft
      const y = Math.max(shaftY(ts) + (ts < 10.1 ? FL : 0), FLR); place(H, -6.65, ts < 10.1 ? FL : y, -0.9, 0.5); p = DIGP(ts); shovel.visible = true; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; blinkOK = false;
    } else if (ts < T_OPEN) vis = false;
    else if (ts < T_BAGS - 0.2) { // proud shop owner
      place(H, -9.5, FL, -0.7, 0.15); const k = easeOutBack(seg(ts, T_SHOP + 0.2, T_SHOP + 0.6), 2); p = { armR: [lerp(0.2, 1.4, k), 0.3, 0], elbowR: lerp(0.15, 1.7, k), armL: [0.15, 0.4, 0], elbowL: 0.3, head: [0, 0, -0.1 * k], spine: [0, 0, 0.05 * k] }; f = { eyes: ts > T_SHOP ? 'happy' : 'open', mouth: 'grin' };
    } else if (ts < T_SAND - 0.2) { // carrying a soil bag to the van
      const u = seg(ts, T_BAGS, 17.25); const x = lerp(-8.0, -3.05, smooth(u)), z = x < -5.2 ? -2.15 : lerp(-2.15, -1.75, seg(x, -5.2, -3.05)); const yy = x < -5.45 ? FL : x < -5.2 ? FL * (1 - seg(x, -5.45, -5.2)) : 0;
      place(H, x, yy, z, u < 1 ? Math.PI / 2 + (x > -5.2 ? 0.15 : 0) : Math.PI * 0.82);
      if (u < 1) { p = { ...walkPose(ts * 10, 0.45), armR: [2.9, 0.25, 0], elbowR: 0.5, armL: [2.9, 0.25, 0], elbowL: 0.5 }; H.group.position.y += Math.abs(Math.sin(ts * 10)) * 0.03; bagH.visible = true; }
      else if (ts < 17.5) { const k = seg(ts, 17.25, 17.45); p = { armR: [lerp(2.9, 2.0, k), 0.25, 0], elbowR: 0.3, armL: [lerp(2.9, 2.0, k), 0.25, 0], elbowL: 0.3, spine: [0.15 * k, 0, 0] }; bagH.visible = k < 0.5; }
      else { H.group.rotation.y = 0.2; const w = Math.sin(ts * 12); p = { armR: [2.6, 0.5, 0], elbowR: 0.4 + w * 0.3, head: [0, -0.3, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
      if (bagH.visible) { H.group.updateMatrixWorld(true); H.hands[0].getWorldPosition(tmp); const t2 = V3(); H.hands[1].getWorldPosition(t2); bagH.position.copy(tmp).add(t2).multiplyScalar(0.5).add(V3(0, 0.02, 0)); bagH.rotation.set(0, H.group.rotation.y + Math.PI / 2, 0); bagH.scale.setScalar(0.9); }
    } else if (ts < T_SO) { // tunnel face: dig, sand, lining, dust
      const fx = faceX(ts); place(H, fx - 0.62, FLR, TZ, Math.PI / 2 - 0.25); p = DIGP(ts, ts > T_INSIDE ? 4 : 9); shovel.visible = true; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; blinkOK = false;
      if (ts > T_FALL && ts < T_WALLS - 0.1) { const s = Math.sin(ts * 30) * 0.05; p = { armR: [2.6, 0.4, 0], elbowR: 1.6, armL: [2.6, 0.4, 0], elbowL: 1.6, spine: [0.15 + s, 0, 0], kneeR: 0.4, kneeL: 0.4, hipY: -0.08, head: [0.2, 0, 0] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; sandHat.visible = true; shovel.visible = false; H.group.rotation.y = 0.35; }
      if (ts > T_WALLS - 0.1 && ts < T_INSIDE) { H.group.rotation.y = 0.2; const k = Math.sin(ts * 14); p = { armR: [1.6 + k * 0.4, 0.2, 0], elbowR: 1.2, armL: [1.3, 0.1, 0], elbowL: 0.9, head: [0, -0.5, 0] }; f = { eyes: 'open', mouth: 'smile', brow: 'angry' }; shovel.visible = false; look = [-0.6, 0]; }
      if (ts > T_INSIDE) { H.group.rotation.y = 0.15; const c = Math.max(0, Math.sin(ts * 9)); p = { armR: [1.4, 0.1, 0], elbowR: 2.1, armL: [0.9, 0.2, 0], elbowL: 1.6, spine: [0.25 * c, 0, 0], head: [0.25 * c, 0, 0], hipY: -0.03 * c }; f = { eyes: 'squeeze', mouth: c > 0.5 ? 'open' : 'wavy', brow: 'worried' }; shovel.visible = false; }
    } else if (ts < T_3M - 0.1) { // ventilation arrives: relief
      const fx = faceX(ts); place(H, fx - 0.62, FLR, TZ, 0.15);
      if (ts < T_AC) { const c = Math.max(0, Math.sin(ts * 9)); p = { armR: [1.4, 0.1, 0], elbowR: 2.1, armL: [0.9, 0.2, 0], elbowL: 1.6, spine: [0.25 * c, 0, 0], head: [0.25 * c, 0, 0] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; }
      else { const b = Math.sin(ts * 3); p = { armR: [2.7, 0.6, 0], elbowR: 0.3, armL: [2.7, 0.6, 0], elbowL: 0.3, spine: [-0.15, 0, 0], head: [-0.35, 0, 0] }; f = { eyes: 'closed', mouth: b > 0 ? 'o' : 'smile' }; blinkOK = false; }
    } else if (ts < T_AHEAD - 0.1) { // 3 months: digging along to the vault
      const fx = faceX(ts); place(H, Math.min(fx - 0.62, PX - 0.05), FLR, TZ, Math.PI / 2 - 0.2); p = DIGP(ts, 10); shovel.visible = true; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (ts > T_UNDERV) { H.group.rotation.y = 0; place(H, PX - 0.05, FLR, PZ + 0.05, 0); p = { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0], head: [-0.45, 0, 0] }; look = [0, 1]; f = { eyes: 'open', mouth: 'o', brow: 'up' }; shovel.visible = false; }
    } else if (ts < T_STORM - 0.1) { // under the concrete: knocks on it
      place(H, PX + 0.05, FLR, PZ + 0.05, 0.3); const k = Math.max(0, Math.sin(ts * 8)); p = { armR: [2.9, 0.2, 0], elbowR: 0.3 + k * 0.4, armL: [0.3, 0.2, 0], head: [-0.5, 0, 0] }; look = [0, 1]; f = { eyes: 'open', mouth: ts > T_REBAR ? 'frown' : 'o', brow: 'worried' };
    } else if (ts < T_IN - 0.05) { // drilling up with a jackhammer
      place(H, PX + 0.12, FLR, PZ + 0.05, 0.25); const s = Math.sin(t * 50) * 0.03; p = { armR: [2.6, 0.25, 0.2], elbowR: 0.9, armL: [2.6, -0.05, -0.2], elbowL: 0.9, spine: [-0.1 + s, 0, 0], head: [-0.35, 0, 0], kneeR: 0.3, kneeL: 0.3, hipY: -0.05 + s }; jack.visible = true; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; blinkOK = false;
    } else if (ts < T_HAND) { // pop up into the vault
      const u = ts - T_IN; const pp = popPose(u); place(H, PX, pp.y, PZ, 0); p = pp.p; f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; blinkOK = false; if (ts > 40.4) { p = { ...p, ...throwP(ts) }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_SO2) { // climbs out, tries to lift a stack
      const u = seg(ts, T_HAND, 42.85); const x = lerp(PX, 11.0, smooth(u)); const y = lerp(-4.6 - HIPY + 0.15, -4.6, smooth(seg(u, 0, 0.5))) + Math.sin(u * Math.PI) * 0.25; place(H, x, y, lerp(PZ, -0.75, u), u < 1 ? Math.PI / 2 : Math.PI * 0.62);
      if (u < 1) { p = walkPose(ts * 12, 0.5); } else { const s = Math.sin(ts * 40) * 0.04; const fail = seg(ts, T_CANT + 0.15, T_CANT + 0.35); p = { armR: [1.2, 0.3, 0], elbowR: 0.4, armL: [1.2, 0.3, 0], elbowL: 0.4, spine: [0.45 + s - fail * 0.6, 0, 0], kneeR: 0.7 * (1 - fail), kneeL: 0.7 * (1 - fail), hipY: -0.15 * (1 - fail) + s, head: [-0.2, 0, 0] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; blinkOK = false;
        if (fail > 0) { p = { ...p, legR: [1.4 * fail, 0.2], legL: [1.4 * fail, 0.2], kneeR: 0.1, kneeL: 0.1, hipY: -0.45 * easeOutBack(fail), spine: [-0.2, 0, 0], armR: [0.6, 0.6, 0], armL: [0.6, 0.6, 0] }; f = { eyes: 'x', mouth: 'wavy' }; } }
    } else if (ts < T_PULL2 - 0.3) { // packs money into barrels
      place(H, 10.95, -4.6, -1.35, -0.75); const k = Math.sin(ts * 9); p = { armR: [1.4 + k * 0.6, 0.2, 0], elbowR: 0.5, armL: [1.4 - k * 0.6, 0.2, 0], elbowL: 0.5, spine: [0.1, -0.2, 0], head: [-0.1, -0.3, 0] }; f = { eyes: 'happy', mouth: 'grin' }; look = [-0.6, -0.3];
    } else if (ts < T_RES - 0.1) { // pushes the barrels along the tunnel
      const bx = BARX(ts) + 2.0 * 0.74 + 0.55; place(H, bx, FLR, TZ, -Math.PI / 2 + 0.2); p = { ...walkPose(ts * 9, 0.35), armR: [1.5, 0.05, 0], elbowR: 0.3, armL: [1.5, 0.05, 0], elbowL: 0.3, spine: [0.35, 0, 0], head: [-0.25, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (ts > 46.95) { p = { ...p, ...walkPose(0, 0), spine: [0.1, 0, 0], armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0] }; f = { eyes: "happy", mouth: "grin" }; }
    } else if (ts < T_FOUND - 0.1) { // celebrating on the barrels
      const j = Math.abs(Math.sin((ts - T_RES) * 5)); place(H, HCX - 0.55, FL + j * 0.35, -1.3, 0.1); p = { armR: [2.8, 0.55, 0], elbowR: 0.2 + j * 0.3, armL: [2.8, 0.55, 0], elbowL: 0.2 + j * 0.3, legR: [0.3 * j, 0.15], legL: [0.3 * j, 0.15], kneeR: 0.5 * j, kneeL: 0.5 * j, head: [-0.15, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; blinkOK = false;
    } else if (ts < T_WAY + 0.1) vis = false;
    else { // selling grass rolls to the neighbour
      place(H, -12.05, 0, -0.75, -0.75); p = { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0], head: [0, -0.2, 0] }; f = { eyes: 'open', mouth: 'smile' };
      const give = (t0) => seg(ts, t0, t0 + 0.4) * (1 - seg(ts, t0 + 0.55, t0 + 0.8));
      const g = Math.max(give(T_SELL), give(T_PAIR)); if (g > 0) p = { armR: [1.3 * g + 0.2, 0.15, 0], elbowR: 0.4, armL: [1.3 * g + 0.2, 0.15, 0], elbowL: 0.4, spine: [0.15 * g, 0, 0], head: [0.1, -0.2, 0] };
      if (ts > T_NEIGHB + 0.3) { H.group.rotation.y = lerp(-0.75, 0.1, smooth(seg(ts, T_NEIGHB + 0.3, T_NEIGHB + 0.8))); const w = Math.sin(ts * 12); p = { armR: [2.6, 0.5, 0], elbowR: 0.4 + w * 0.3, armL: [0.2, 0.15, 0], head: [0, 0, 0.15] }; f = { eyes: 'open', mouth: 'grin' }; if (ts > T_END) { f = { eyes: 'open', mouth: 'smirk' }; H.frog.eyes[1].lid.rotation.x = 1.3; } }
    }
    H.group.visible = vis; if (!vis) return;
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' };
    H.pose(p); H.setFace(f); H.lookAt2(look[0], look[1]);
    if (ts > T_END && ts > T_WAY) H.frog.eyes[1].lid.rotation.set(1.35, 0, 0);
  }
  function npcUpdate(t, ts, hook) {
    // buddy
    const B = buddy; let bv = false, bp = {}, bf = { eyes: blink(t, 1.1) ? 'closed' : 'open', mouth: 'smile' }; bagB.visible = false;
    if (!hook && ts > T_BAGS - 0.2 && ts < T_SAND - 0.2) { bv = true; const u = seg(ts, 16.9, 17.6); const x = lerp(-8.6, -3.35, smooth(u)), z = x < -5.2 ? -2.05 : lerp(-2.05, -2.3, seg(x, -5.2, -3.35)); place(B, x, x < -5.45 ? FL : x < -5.2 ? FL * (1 - seg(x, -5.45, -5.2)) : 0, z, u < 1 ? Math.PI / 2 + 0.15 : Math.PI * 0.85);
      if (u < 1) { bp = { ...walkPose(ts * 10 + 1, 0.45), armR: [2.9, 0.25, 0], elbowR: 0.5, armL: [2.9, 0.25, 0], elbowL: 0.5 }; bagB.visible = true; B.group.updateMatrixWorld(true); B.hands[0].getWorldPosition(tmp); const t2 = V3(); B.hands[1].getWorldPosition(t2); bagB.position.copy(tmp).add(t2).multiplyScalar(0.5); bagB.rotation.set(0, B.group.rotation.y + Math.PI / 2, 0); bagB.scale.setScalar(0.85); }
      else { const w = Math.sin(ts * 12 + 1); bp = { armL: [2.6, 0.5, 0], elbowL: 0.4 + w * 0.3, head: [0, 0.3, -0.1] }; bf = { eyes: 'happy', mouth: 'grin' }; } }
    if (!hook && ts > T_PULL2 - 0.3 && ts < T_RES - 0.1) { bv = true; place(B, -5.95, FL, -2.55, -Math.PI / 2 + 0.2); const a = ts * 6; bp = { armR: [1.2 + Math.sin(a) * 0.5, 0.1, 0], elbowR: 0.6 + Math.cos(a) * 0.3, armL: [1.0 + Math.sin(a) * 0.5, 0.1, 0], elbowL: 0.6 + Math.cos(a) * 0.3, spine: [0.2 + Math.sin(a) * 0.1, 0, 0], kneeR: 0.3, kneeL: 0.3, hipY: -0.05 }; bf = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
    if (!hook && ts > T_RES - 0.1 && ts < T_FOUND - 0.1) { bv = true; const j = Math.abs(Math.sin((ts - T_RES) * 5 + 1.5)); place(B, HCX + 0.65, FL + j * 0.3, -1.5, -0.15); bp = { armR: [2.8, 0.5, 0], elbowR: 0.3, armL: [2.8, 0.5, 0], elbowL: 0.3, kneeR: 0.4 * j, kneeL: 0.4 * j, head: [-0.1, 0, 0] }; bf = { eyes: 'happy', mouth: 'grin' }; }
    B.group.visible = bv; if (bv) { B.pose(bp); B.setFace(bf); B.lookAt2(0, 0); }
    // gran (neighbour)
    const N = gran; let nv = false; let np = {}, nf = { eyes: blink(t, 1.7) ? 'closed' : 'half', mouth: 'smile', brow: null }; rollG.forEach((r) => (r.visible = false)); coin.visible = false;
    if (!hook && ts > T_NEIGH - 0.3 && ts < T_OPEN + 2.0) { nv = true; place(N, -14.6, 0, -0.45, 0.7); np = { armR: [0.3, 0.2, 0], armL: [1.0, 0.2, 0], elbowL: 1.6, head: [0, 0.5, 0.1] }; if (ts > T_SUSP) { nf = { eyes: 'half', mouth: 'frown', brow: 'angry' }; np.head = [0.05, 0.55, -0.2]; } if (ts > T_SHOP) { nf = { eyes: 'happy', mouth: 'smile' }; np = { armR: [1.8, 0.4, 0], elbowR: 0.5, head: [0, 0.4, 0] }; } }
    if (!hook && ts > T_WAY) { nv = true; let x = lerp(-16.5, -13.2, smooth(seg(ts, T_WAY, 53.6))); let ry = Math.PI / 2 - 0.3; const walking = ts < 53.6 || ts > T_NEIGHB + 0.2; if (ts > T_NEIGHB + 0.2) { x = lerp(-13.2, -17.5, seg(ts, T_NEIGHB + 0.2, 58.2)); ry = -Math.PI / 2 + 0.3; }
      place(N, x, 0, -0.5, ry); np = walking ? walkPose(ts * 8, 0.35) : { armR: [0.6, 0.2, 0], elbowR: 0.8, armL: [0.6, 0.2, 0], elbowL: 0.8, head: [0, 0, 0] }; nf = { eyes: blink(t, 1.7) ? 'closed' : 'happy', mouth: 'smile' };
      const got = [ts > T_SELL + 0.35, ts > T_PAIR + 0.35]; if (got[0]) { np = { ...np, armR: [0.9, 0.15, 0], elbowR: 1.2, armL: [0.9, 0.15, 0], elbowL: 1.2 }; }
      if (ts > 53.4 && ts < T_SELL + 0.4) { coin.visible = true; N.group.updateMatrixWorld(true); N.hands[0].getWorldPosition(coin.position); np = { ...np, armR: [1.4, 0.1, 0], elbowR: 0.3 }; coin.rotation.set(Math.PI / 2, 0, 0); if (ts > T_SELL) { hero.group.updateMatrixWorld(true); hero.hands[1].getWorldPosition(tmp); coin.position.lerp(tmp, seg(ts, T_SELL, T_SELL + 0.3)); } }
      rollG.forEach((r, i) => { const t0 = i ? T_PAIR : T_SELL; if (ts < t0) return; r.visible = true; N.group.updateMatrixWorld(true); hero.group.updateMatrixWorld(true); const a = V3(), b = V3(); hero.hands[0].getWorldPosition(a); a.add(hero.hands[1].getWorldPosition(V3())).multiplyScalar(0.5); N.hands[0].getWorldPosition(b); b.add(N.hands[1].getWorldPosition(V3())).multiplyScalar(0.5);
        const k = smooth(seg(ts, t0 + 0.2, t0 + 0.5)); r.position.copy(a).lerp(b, k).add(V3(0, -0.18 + i * 0.3 * k, 0)); r.rotation.set(0, N.group.rotation.y + Math.PI / 2, 0); r.scale.setScalar(0.85); });
      if (got[0]) nf = { eyes: 'happy', mouth: 'grin' }; }
    N.group.visible = nv; if (nv) { N.pose(np); N.setFace(nf); }
    // guard
    const Gd = guard; let gv = false, gp = {}, gf = { eyes: blink(t, 2.3) ? 'closed' : 'open', mouth: 'flat', brow: 'flat' };
    if (!hook && ts > T_REW1 && ts < T_PATH + 0.9) { gv = true; place(Gd, BX + 1.6, 0.54, BZ + 0.9, -0.2); gp = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0], head: [0, Math.sin(ts * 1.5) * 0.4, 0] }; }
    if (!hook && ts > T_WKND - 0.2 && ts < 39.7) { gv = true; const u = seg(ts, 36.7, 39.5); const x = lerp(BX + 0.2, BX - 5.5, u); const dx = BX - x; const sy = dx < 3.9 ? 0.54 : dx < 4.1 ? 0.36 : dx < 4.3 ? 0.18 : 0; place(Gd, x, sy, BZ + 1.0, u > 0 ? -Math.PI / 2 + 0.3 : Math.PI);
      if (u <= 0) { gp = { armR: [1.2, 0.1, 0], elbowR: 0.4, head: [0, 0, 0] }; } else { gp = { ...walkPose(ts * 7, 0.35) }; if (ts > T_NOTH - 0.1 && ts < T_NOTH + 0.9) { gp = { ...gp, armR: [2.8, 0.3, 0], elbowR: 0.6, armL: [2.8, 0.3, 0], elbowL: 0.6, head: [-0.2, 0, 0] }; gf = { eyes: 'closed', mouth: 'scream' }; } else gf = { eyes: 'half', mouth: 'smile' }; } }
    if (!hook && ts > T_FOUND - 0.15 && ts < T_WAY + 0.1) { gv = true; const u = seg(ts, 51.05, 51.6); place(Gd, 9.0, -4.6, lerp(-3.1, -2.0, u), 0); gp = u < 1 ? walkPose(ts * 7, 0.3) : { armR: [2.7, 0.5, 0], elbowR: 0.6, armL: [2.7, 0.5, 0], elbowL: 0.6, head: [-0.1, 0, 0] }; if (u >= 1) gf = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
    Gd.group.visible = gv; if (gv) { Gd.pose(gp); Gd.setFace(gf); }
  }

  return {
    render(t) {
      const hook = !DBT && hookMode(t); const ts = stateT(t);
      const [, cpos, ctgt] = camAt(t); const nk = nightK(ts);
      skyMat.uniforms.time.value = t; skyMat.uniforms.night.value = nk;
      const dawn = ts > 47.6 && ts < 51 ? Math.sin(Math.PI * seg(ts, 47.6, 50.4)) : 0;
      skyMat.uniforms.top.value.setHex(0x5aa0e8).lerp(new THREE.Color(0x0e1638), nk); skyMat.uniforms.hor.value.setHex(0xdcecf8).lerp(new THREE.Color(0x3a3a6a), nk).lerp(new THREE.Color(0xffa070), dawn * 0.7);
      scene.fog.color.setHex(0xd8e6f0).lerp(new THREE.Color(0x2a2e48), nk);
      sun.color.setHex(0xfff0dc).lerp(new THREE.Color(0x8aa0ff), nk); sun.intensity = lerp(2.5, 0.35, nk); hemi.intensity = lerp(1.0, 0.35, nk); hemi.color.setHex(0xe6f0ff).lerp(new THREE.Color(0x6a78b0), nk);
      { const tg = V3(ctgt[0], Math.max(ctgt[1], -8), ctgt[2]); sun.target.position.copy(tg); sun.position.copy(tg).add(V3(-12, 24, 18)); }
      const under = ctgt[1] < -1.2; frontFill.intensity = under ? 0.6 : 0.12;
      const lit = ts > T_WALLS ? 1 : 0.55; bulbs.forEach((b) => { const on = b.position.x < faceX(ts) - 0.2 && (ts > T_WALLS || b.position.x < -4); b.visible = on; b.userData.mat.emissiveIntensity = on ? 1.6 : 0; });
      tunL.forEach((l) => (l.intensity = l.position.x < faceX(ts) + 1 && ts > 10 ? 2.2 * lit : 0)); vaultL.intensity = 3.2; houseL.intensity = 1.5 + nk * 2;
      bankL.intensity = nk * 6; BU.lampM.emissiveIntensity = nk * 2.2; BU.winM.emissiveIntensity = nk * 0.9; BU.nameMat.emissiveIntensity = nk * 0.8; house.userData.winM.emissiveIntensity = nk * 0.8;
      BU.flag.rotation.y = Math.sin(t * 2.2) * 0.12; { const p = BU.flag.geometry.attributes.position; if (!BU.flag.userData.x0) BU.flag.userData.x0 = Float32Array.from(p.array); const x0 = BU.flag.userData.x0; for (let i = 0; i < p.count; i++) { const x = x0[i * 3]; p.setZ(i, Math.sin(x * 3 - t * 5) * 0.08 * (x + 0.8)); } p.needsUpdate = true; }
      // façade cameras pan
      BU.cams.forEach((c, i) => { c.userData.pivot.rotation.set(0.75, (i ? -1 : 1) * (0.35 + Math.sin(t * 0.9 + i * 2) * 0.35), 0); c.userData.led.material.emissiveIntensity = Math.sin(t * 6) > 0 ? 3 : 0.3; });
      cones.forEach((c) => (c.visible = ts > T_REW1 && ts < 9 || (ts > T_WKND && ts < 39.8)));
      // doors (closed by the guard on Friday)
      { const k = ts < T_WKND ? 0 : smooth(seg(ts, 36.0, 36.6)); BU.doors.forEach((d, i) => (d.rotation.y = (i ? -1 : 1) * lerp(1.2, 0, ts < T_WKND ? 0 : k) * (ts < T_STORM ? 1 : 1))); if (ts < T_WKND && ts > T_STORM) BU.doors.forEach((d) => (d.rotation.y = 0)); }
      // ---- digging ----
      const fx = faceX(ts); { const sy = shaftY(ts); shaftFill.visible = sy > FLR + 0.01; shaftFill.scale.y = Math.max(0.001, (sy - FLR) / -FLR); shaftFill.position.y = 0 + 0; shaftFill.geometry.boundingSphere = null;
        // shaft fill stays anchored at the bottom: geometry spans [FLR, 0]; scale about y=FLR
        shaftFill.position.y = FLR - FLR * shaftFill.scale.y; }
      tunFill.visible = fx < TUN.x[1] - 0.01; tunFill.position.x = fx; tunFill.scale.x = TUN.x[1] - fx;
      lining.forEach((L) => { const ok = ts > T_WALLS + (L.x + 6) * 0.06 && L.x + L.w <= fx + 0.05 || ts > 28 && L.x + L.w <= fx + 0.05; L.grp.visible = ok; L.film.visible = ok && (ts > T_FILM + (L.x + 6) * 0.04 || ts > 28); });
      lining.shaftBack.visible = ts > T_WALLS;
      ladder.visible = ts > 11.0; ladder2.visible = ts > 31 && ts < T_IN + 2.6;
      // plug / burst
      const burst = ts >= T_IN; plug.visible = !burst; rebarPlug.visible = !burst; crack.visible = !burst; crackTop.visible = !burst;
      crackM.opacity = clamp(seg(ts, T_STORM + 0.3, T_IN) * 1.2); rebarM.emissiveIntensity = ts > T_REBAR && ts < T_STORM ? 0.6 + Math.sin(t * 10) * 0.4 : 0;
      { let n = 0; const u = ts - T_IN; if (burst && u < 2.2) for (let i = 0; i < 40; i++) { const a = hash(i) * 6.283, sp = 1.2 + hash(i * 3) * 2.2, vy = 4 + hash(i * 5) * 3; const tt = Math.min(u, 2.2); let y = -4.9 + vy * tt - 9.8 * tt * tt / 2; const x = PX + Math.cos(a) * sp * tt * 0.6, z = PZ + Math.sin(a) * sp * tt * 0.4; y = Math.max(y, -4.55); const s = 0.04 + hash(i * 7) * 0.08;
          m4.compose(V3(x, y, Math.min(z, -0.05)), qq.setFromEuler(eu.set(u * 9 + i, u * 7, i)), V3(s, s, s)); chunks.setMatrixAt(n++, m4); }
        chunks.count = n; chunks.instanceMatrix.needsUpdate = true; chunks.visible = n > 0; }
      // vault content: stacks vanish after packing; empty on Monday
      { const gone = ts > 45.4; stacks.forEach((s, i) => { s.visible = !gone || (ts > T_FOUND - 0.2 ? false : !gone); }); vdoor.userData.leaf.rotation.y = ts > T_FOUND - 0.2 ? -smooth(seg(ts, 50.9, 51.3)) * 1.6 : 0; vdoor.userData.wheel.rotation.z = ts > T_FOUND - 0.4 ? -seg(ts, 50.6, 51.0) * 3 : 0; }
      secCam.userData.pivot.rotation.set(0.45, hook ? lerp(0.6, -0.12, smooth(seg(t, T_CAMQ, T_REC))) : Math.sin(t * 0.8) * 0.5, 0); secCam.userData.led.material.emissiveIntensity = Math.sin(t * 6) > 0 ? 3 : 0.3; secCam.visible = !(hook && t > T_REC); vFront.visible = hook && t > T_REC;
      // ---- surface story props ----
      yardSign.visible = ts < T_SHOP - 0.05 && !hook; if (ts < T_HOUSE) yardSign.userData.set('СДАЁТСЯ'); else yardSign.userData.set('СДАНО', '#ffffff', '#2f8a3a');
      yardSign.userData.board.rotation.y = ts > T_HOUSE - 0.2 && ts < T_HOUSE + 0.2 ? Math.sin(seg(ts, T_HOUSE - 0.2, T_HOUSE + 0.2) * Math.PI) * Math.PI : 0;
      { const k = seg(ts, T_SHOP - 0.15, T_SHOP + 0.25); shopSign.visible = ts > T_SHOP - 0.15; shopSign.position.set(HCX, lerp(9, 4.2, easeIn(k)) + (k >= 1 ? Math.abs(wobble(ts, T_SHOP + 0.25, 3, 6)) * 0.25 : 0), 0.15); shopSign.rotation.z = k >= 1 ? wobble(ts, T_SHOP + 0.25, 2.5, 4) * 0.06 : 0.1 * (1 - k); }
      mounds.forEach((m, i) => { const g = smooth(seg(ts, 11.3 + i * 0.5, 13.0 + i * 0.4)) * (1 + 0.5 * smooth(seg(ts, T_PILES, T_PILES + 0.5))) * (1 - smooth(seg(ts, T_FAKE, T_LAWN))); m.visible = g > 0.01 && !hook; m.scale.set(m.userData.s * g, m.userData.s * g * 0.75, m.userData.s * g); });
      rolls.forEach((r, i) => { const k = easeOutBack(seg(ts, T_LAWN - 0.2 + i * 0.12, T_LAWN + 0.15 + i * 0.12), 2); r.visible = k > 0.01 && !hook; r.scale.setScalar(Math.max(0.001, k)); if (i === 3) r.visible = r.visible && ts < T_SELL; if (i === 2) r.visible = r.visible && ts < T_PAIR; });
      { const u = seg(ts, 17.6, 18.8); van.visible = ts > 16.0 && ts < 19.0 && !hook; van.position.set(-3.0, 0, lerp(-4.4, -34, easeIn(u))); }
      bagsVan.forEach((b, i) => { b.visible = ts > 16.0 && ts < 17.62 && !hook && (i < 1 || ts > 17.3); b.position.set(-3.0 + (i - 1) * 0.42, 0.75 + (i === 2 ? 0.27 : 0), -2.95 - (i % 2) * 0.3); b.rotation.y = i * 0.4; });
      ac.visible = ts > T_STREET - 0.1 && !hook; { const k = easeOutBack(seg(ts, T_STREET - 0.1, T_STREET + 0.25), 2.4); ac.scale.setScalar(Math.max(0.001, k)); ac.userData.fan.rotation.z = -t * 18; }
      { const k = seg(ts, T_PULL, 26.9); duct.visible = k > 0 && !hook; duct.geometry.setDrawRange(0, Math.floor(duct.userData.total * k / 6) * 6); }
      // ---- barrels ----
      barrels.forEach((b, i) => { b.visible = false; b.userData.lid.visible = true; b.userData.cash.visible = false;
        if (hook) return;
        if (ts > T_PACK - 0.2 && ts < T_PULL2 - 0.3) { const k = easeOutBack(seg(ts, T_PACK - 0.2 + i * 0.1, T_PACK + 0.1 + i * 0.1), 2.2); b.visible = i < 2; b.position.set(9.95 + i * 0.68, -4.6, -0.45 + i * 0.1); b.scale.setScalar(Math.max(0.001, k)); b.rotation.y = 0.4; b.userData.lid.visible = ts > T_BARREL + 0.2; b.userData.cash.visible = true; b.userData.cash.position.y = lerp(0.2, 0.86, seg(ts, T_PACK, T_BARREL + 0.1)); }
        else if (ts >= T_PULL2 - 0.3 && ts < T_RES) { b.visible = true; b.scale.setScalar(0.74); const x = BARX(ts) + i * 0.74; b.position.set(x, FLR, -1.0); b.rotation.set(0, 0, 0); if (i === 0) b.position.y = lerp(FLR, FL + 0.05, smoother(seg(ts, 47.0, 47.75))); } });
      houseBarrels.forEach((b) => (b.visible = ts > T_RES - 0.2 && !hook && ts < T_FOUND || ts > T_WAY));
      winch.visible = ts > T_PULL2 - 0.5 && !hook && ts < T_FOUND; winch.userData.drum.rotation.z = ts > T_PULL2 ? -(ts - T_PULL2) * 6 : 0; winch.userData.crank.rotation.z = -ts * 6;
      { const on = ts > T_PULL2 - 0.3 && ts < T_RES && !hook; const b0 = barrels[0].position; const top = V3(b0.x, b0.y + 0.69, b0.z);
        const pts = [V3(-6.6, FL + 0.64, -2.5), V3(-6.6, FL + 0.03, -1.8)]; if (b0.y < FLR + 0.01) { pts.push(V3(-6.6, FLR + 0.45, -1.0), V3(b0.x - 0.24, FLR + 0.4, -1.0)); } else pts.push(top);
        ropes.forEach((r, i) => { r.visible = on && i < pts.length - 1; if (!r.visible) return; const a = pts[i], b = pts[i + 1]; const d = b.clone().sub(a); r.position.copy(a).add(b).multiplyScalar(0.5); r.scale.set(1, Math.max(0.01, d.length()), 1); r.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); }); }
      // flying bundles into barrels
      flyBundles.forEach((fb, i) => { const t0 = T_PACK + i * 0.13; const u = seg(ts, t0, t0 + 0.4); fb.visible = !hook && ts > t0 && ts < t0 + 0.4; if (!fb.visible) return; const a = V3(i % 2 ? 11.8 : 10.6, -3.85, i % 2 ? -0.8 : -2.3), b = V3(9.95 + (i % 2) * 0.68, -3.75, -0.45 + (i % 2) * 0.1); fb.position.copy(a).lerp(b, u); fb.position.y += Math.sin(u * Math.PI) * 0.8; fb.rotation.set(u * 8, u * 5, i); });
      // ---- characters ----
      heroUpdate(t, ts, hook); npcUpdate(t, ts, hook);
      // ---- particles ----
      { let n = 0; const add = (x, y, z, rx, ry, s = 1) => { if (n >= 140) return; m4.compose(V3(x, y, z), qq.setFromEuler(eu.set(rx, ry, rx * 0.7)), V3(s, s, s)); bills.setMatrixAt(n++, m4); };
        const burstBills = (u, N0) => { for (let i = 0; i < N0; i++) { const tt = u - hash(i * 3) * 1.2; if (tt < 0) continue; const vy = 2.6 + hash(i) * 2.2; let y = -3.9 + vy * tt - 2.2 * tt * tt; if (y < -4.58) y = -4.58; const a = hash(i * 7) * 6.283, r = 0.6 + hash(i * 5) * 2.0; add(PX + Math.cos(a) * r * Math.min(tt, 1.4) * 0.9 + Math.sin(tt * 3 + i) * 0.15, y, Math.min(-0.1, PZ - 0.6 + Math.sin(a) * r * 0.4 * Math.min(tt, 1.4)), tt * 4 + i, tt * 3 + i, y <= -4.58 ? 1 : 1.1); } };
        if (hook && t > T_67 - 0.4) burstBills(t - (T_67 - 0.4), 120);
        if (!hook && ts > 40.3 && ts < 47) burstBills(ts - 40.3, 90);
        if (!hook && ts > T_FOUND - 0.2 && ts < T_WAY) for (let i = 0; i < 8; i++) add(7 + hash(i) * 5, -4.58, -0.4 - hash(i * 3) * 2.3, -Math.PI / 2, hash(i * 5) * 6, 1);
        bills.count = n; bills.instanceMatrix.needsUpdate = true; bills.visible = n > 0; }
      { let n = 0; if (!hook && ts > T_FALL - 0.05 && ts < T_WALLS) for (let i = 0; i < 260; i++) { const u = (ts - T_FALL + hash(i) * 0.7) % 0.7; const x = fx - 0.7 + hash(i * 3) * 0.6, z = TZ - 0.3 + hash(i * 5) * 0.6; const y = CEIL - 0.05 - 4.9 * u * u * 2; if (y < FLR + 0.05) continue; m4.compose(V3(x, y, z), qq.identity(), V3(1, 1, 1)); grains.setMatrixAt(n++, m4); }
        if (!hook && ts > 9.9 && ts < 11.3) for (let i = 0; i < 80; i++) { const u = (ts * 1.4 + hash(i)) % 1; const x = -6.65 + Math.sin(i) * 0.4 * u * 2, y = Math.max(shaftY(ts), FLR) + 0.4 + u * 1.6 - u * u * 1.6, z = -0.9 + Math.cos(i * 1.3) * 0.3; m4.compose(V3(x, y, z), qq.identity(), V3(1.5, 1.5, 1.5)); grains.setMatrixAt(n++, m4); }
        grains.count = n; grains.instanceMatrix.needsUpdate = true; grains.visible = n > 0; }
      sandPile.visible = !hook && ts > T_FALL && ts < 25; sandPile.position.set(faceX(Math.min(ts, T_WALLS)) - 0.45, FLR + 0.16 * smooth(seg(ts, T_FALL, T_FALL + 0.6)), TZ); sandPile.scale.set(1, Math.max(0.01, smooth(seg(ts, T_FALL, T_FALL + 0.6))), 0.8);
      { let n = 0; const drill = !hook && ts > T_STORM + 0.2 && ts < T_IN; if (drill) for (let i = 0; i < 60; i++) { const u = (t * 3 + hash(i)) % 1; const a = hash(i * 3) * 6.283; m4.compose(V3(PX + 0.05 + Math.cos(a) * u * 0.9, CEIL - 0.05 - u * 0.5 - u * u * 0.6, PZ + Math.sin(a) * u * 0.5), qq.setFromEuler(eu.set(a, a * 2, 0)), V3(1, 1, 1)); sparks.setMatrixAt(n++, m4); }
        sparks.count = n; sparks.instanceMatrix.needsUpdate = true; sparks.visible = n > 0; sparkL.intensity = drill ? 2.0 + Math.sin(t * 40) * 1.0 : 0; }
      // dust puffs
      { let n = 0; const put = (x, y, z, s, op, col = 0xc8b090) => { if (n >= puffs.length) return; const p = puffs[n++]; p.visible = true; p.position.set(x, y, z); p.scale.setScalar(s); p.material.opacity = op; p.material.color.setHex(col); };
        const dk = !hook ? (ts > T_INSIDE - 0.2 && ts < T_AC + 0.6 ? smooth(seg(ts, T_INSIDE - 0.2, T_INSIDE + 0.4)) * (1 - smooth(seg(ts, T_AC - 0.3, T_AC + 0.6))) : 0) : 0;
        if (dk > 0) for (let i = 0; i < 26; i++) { const u = (t * 0.25 + hash(i)) % 1; put(fx - 3.5 + hash(i * 3) * 3.4 + Math.sin(t + i) * 0.2, FLR + 0.3 + hash(i * 5) * 1.3, -0.3 - hash(i * 7) * 1.2, 0.8 + hash(i) * 0.9, 0.55 * dk * Math.sin(u * Math.PI)); }
        const bu = ts - T_IN; if (bu > 0 && bu < 1.8) for (let i = 0; i < 16; i++) { const a = i * 2.39; put(PX + Math.cos(a) * bu * 0.9, -4.4 + bu * 0.6 + hash(i) * 0.4, PZ + Math.sin(a) * bu * 0.4 - 0.3, 0.5 + bu * 0.8, 0.6 * (1 - bu / 1.8), 0xd0ccc4); }
        if (!hook && ts > T_STORM + 0.2 && ts < T_IN) for (let i = 0; i < 8; i++) { const u = (t * 0.8 + hash(i)) % 1; put(PX + (hash(i * 3) - 0.5) * 1.4, CEIL - 0.2 - u * 0.8, PZ - 0.2, 0.4 + u * 0.5, 0.45 * Math.sin(u * Math.PI), 0xd0ccc4); }
        if (!hook && ts > 9.9 && ts < 11.3) for (let i = 0; i < 6; i++) { const u = (t * 0.9 + hash(i)) % 1; put(-6.6 + (hash(i) - 0.5), FL + 0.3 + u * 1.2, -0.9, 0.5 + u * 0.6, 0.4 * Math.sin(u * Math.PI)); }
        if (!hook && ts > 17.6 && ts < 18.9) for (let i = 0; i < 6; i++) { const u = (t * 1.2 + hash(i)) % 1; put(-3.0 + (hash(i) - 0.5) * 0.6, 0.3 + u * 0.3, van.position.z + 2.2 + u * 1.5, 0.5 + u, 0.35 * Math.sin(u * Math.PI), 0xb0aaa0); }
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      // ---- grade ----
      grade.uniforms.time.value = t;
      grade.uniforms.tint.value.set(1 + (under ? 0.05 : 0) - nk * 0.06 + dawn * 0.06, 1, 1 - (under ? 0.06 : 0) + nk * 0.08 - dawn * 0.05);
      grade.uniforms.sat.value = 1.12; grade.uniforms.contrast.value = 1.06;
      grade.uniforms.vhs.value = t > T_REW - 0.02 && t < T_REW1 && !DBT ? 1 : 0; grade.uniforms.rec.value = hook && t > T_REC && t < T_REW ? 1 : 0;
      const flp = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(ts - tt) / w) * a;
      grade.uniforms.flash.value = (hook ? Math.max(0, 1 - Math.abs(t - T_POP) / 0.12) * 0.5 : 0) + flp(T_IN, 0.12, 0.5) + flp(T_SHOP + 0.25, 0.08, 0.2) + flp(T_STREET, 0.08, 0.15) + flp(T_SELL + 0.3, 0.08, 0.15);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.min(30, Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2])); const amp = 0.003 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.06 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1); const a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (hook && t > T_POP && t < T_POP + 0.5 ? Math.sin(t * 47) * 0.03 * (1 - (t - T_POP) / 0.5) : 0) + (!hook && ts > T_IN && ts < T_IN + 0.5 ? Math.sin(t * 47) * 0.03 * (1 - (ts - T_IN) / 0.5) : 0) + (!hook && ts > T_STORM + 0.2 && ts < 35.7 ? Math.sin(t * 61) * 0.008 : 0) + (!hook && ts > T_SHOP + 0.2 && ts < T_SHOP + 0.5 ? Math.sin(t * 50) * 0.03 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; cam.updateMatrixWorld(); }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.03) vel.setLength(0.03);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 4 || Math.abs(t - T_REC) < 0.04 || Math.abs(t - T_REW1) < 0.04) vel.set(0, 0);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-0.9);
      if (QS.get('noshadow')) sun.castShadow = false; if (QS.get('nobloom')) bloom.enabled = false;
      composer.render();
      hud.draw(t, cam, { ts, hook, hero, gran, guard, buddy, bank, van, secCam, fx, PX, PZ, FLR, CEIL, HCX, BX, BZ, SCAM, barrels });
    },
  };
}
