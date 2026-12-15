// «Бункер дома» — стиль 4 (блочные персонажи), дом в разрезе: спальня + кухня, бункер под полом, 9:16, 30 fps.
// Времена = времена озвучки (audio/bunker_voice.mp3). Хук 0–6,76 с — тизер финального состояния (брат врывается,
// герой ныряет в люк под ковром, бункер с приставкой), затем VHS-перемотка (камера и герой отматываются назад) и история.
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov", "st=секунды" (состояние мира/персонажей на это время при текущей камере).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { walkPose, mixPose } from '../char3d.js';
import { BlockyChar, applyStyle4, STYLE4, makeBlockyTree, makeBlockyBush } from '../blocky.js';
import * as TX from '../tex.js';
import { BunkerHUD } from './bunker_hud.js';
import { makeFence } from './bus_models.js';
import { makeShovel } from './well_models.js';
import { V3, sm, metal, box, cyl, shadowAll, FL, makeHouse, makeBedroom, makeKitchen, makeHatch, HATCH, BUNK, makeBunkerInterior, makeConsole, makeGamepad, VENT_PTS, makeVent, FR, makeFridge, makeFood, makeCrowbar, makeGrinder, makeWrench, makeChipsBag, makeBasket } from './bunker_models.js';

export const DURATION = 43.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0;

// ---------- ключевые времена (озвучка) ----------
const T_NO = 6.76, T_RW = 7.25;                                   // «Но есть нюанс» → перемотка до 7.25
const T_DIG = 8.04, T_BRO = 9.2, T_IN = 9.82, T_SPOT = 10.46, T_HUGE = 10.82, T_THEN = 11.8, T_PUT = 12.28, T_LUK = 13.48, T_LOCK = 13.84,
  T_RUG = 14.78, T_RUG2 = 15.52, T_AIR = 16.08, T_PULL = 17.56, T_STREET = 18.86, T_MASK = 19.36, T_BUSH = 20.34, T_NEXT = 20.7, T_FOOD = 21.82,
  T_TUN = 22.74, T_KITCH = 24.38, T_CUT = 25.5, T_DNO = 25.88, T_TAKE = 26.36, T_MOM = 27.84, T_MISS = 28.58, T_FAKE = 29.32, T_FULL = 31.52,
  T_BACK = 32.72, T_GAME = 34.76, T_QUIET = 36.64, T_CONGR = 38.34, T_DREAM = 39.68, T_SUB = 40.56;
const TEASE = (t) => t < T_RW;                                     // хук + перемотка: мир в финальном состоянии
const teaseT = (t) => (t < T_NO ? t : Math.max(0, T_NO - (t - T_NO) * (T_NO / (T_RW - T_NO))));  // время хука (на перемотке — назад)

// ---------- раскладка (плоскость разреза z = 0, земля y = 0) ----------
const BY = BUNK.y0 + 0.05;                    // пол бункера
const HOLES = {
  SHAFT: { x: [HATCH.x0, HATCH.x1], y: [BUNK.y1, 0], zd: 1.0 },
  BUNK: { x: [BUNK.x0, BUNK.x1], y: [BUNK.y0, BUNK.y1], zd: BUNK.zd },
  VENT: { x: [-5.8, BUNK.x0], y: [-1.22, -0.88], zd: 0.7 },
  VENTV: { x: [-5.8, -5.4], y: [-1.22, 0], zd: 0.7 },
  TUN: { x: [BUNK.x1, 4.45], y: [BUNK.y0, -1.5], zd: 1.2 },
  TUNV: { x: [3.55, 4.45], y: [-1.5, 0], zd: 1.2 },
};
const HOUSE_X = [-4.55, 7.15];
const LAD_X = 4.0; // лестница под холодильником
// глубина ямы при копании пола (низ ямы)
const digY = (t) => t < 8.55 ? 0 : t < 9.9 ? lerp(-0.05, -0.75, smooth(seg(t, 8.55, 9.9))) : t < 15.9 ? lerp(-0.75, -1.6, smooth(seg(t, 9.9, 10.85))) : BUNK.y0;
const tunX = (t) => lerp(BUNK.x1, 4.45, smooth(seg(t, 22.7, 24.3)));     // фронт тоннеля
const ventD = (t, L1, L) => t < 17.6 ? 0 : t < 18.4 ? L1 * smooth(seg(t, 17.6, 18.4)) : lerp(L1, L, smooth(seg(t, 18.4, 18.9)));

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
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs * 0.06);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- камера: [t, pos, target, fov, ease] ----------
const CK_TEASE = [
  [0.0, [0.4, 1.4, 3.7], [-0.1, 0.95, -1.6], 46],
  [0.55, [0.15, 1.45, 3.5], [-0.6, 0.75, -1.2], 46],
  [1.1, [-0.3, 1.25, 3.5], [-1.0, 0.15, -0.8], 46],
  [1.55, [-1.05, -1.45, 4.7], [-0.95, -1.95, -1.3], 48, 'whip'],
  [2.25, [-0.85, -1.5, 4.45], [-0.55, -1.95, -1.4], 48],
  [3.0, [-0.25, -1.55, 4.0], [0.35, -2.0, -1.8], 46],
  [3.7, [-0.6, -1.6, 4.1], [-0.6, -2.0, -1.6], 46],
  [4.55, [-1.0, -0.6, 8.6], [-1.0, -0.7, -1.5], 48],
  [6.76, [-1.0, -0.5, 8.0], [-1.0, -0.65, -1.5], 48],
];
const CK = [
  [T_RW, [0.4, 1.4, 3.7], [-0.1, 0.95, -1.6], 46],
  [8.05, [0.0, 1.25, 3.6], [-0.75, 0.6, -1.0], 46],
  [8.5, [-0.45, 0.75, 3.7], [-1.0, -0.1, -0.7], 46],
  [9.55, [-0.6, 0.65, 3.9], [-1.0, -0.3, -0.8], 46],
  [10.05, [-0.25, 1.35, 5.3], [-0.45, 0.25, -1.9], 46],
  [10.75, [-0.35, 1.25, 5.0], [-0.5, 0.25, -1.9], 46],
  [11.05, [-1.0, -0.2, 4.4], [-0.9, -0.6, -0.7], 46, 'whip'],
  [11.85, [-1.0, -0.15, 4.1], [-0.9, -0.6, -0.7], 46],
  [12.15, [-0.55, 1.95, 3.4], [-0.85, 0.1, -0.6], 44, 'whip'],
  [13.55, [-0.5, 1.85, 3.2], [-0.85, 0.1, -0.6], 44],
  [13.9, [-1.55, 1.45, 2.75], [-0.55, 0.35, -0.3], 40, 'whip'],
  [14.7, [-1.6, 1.42, 2.65], [-0.55, 0.35, -0.3], 40],
  [15.05, [-0.4, 2.05, 3.4], [-0.95, 0.1, -0.7], 46, 'whip'],
  [15.95, [-0.5, 1.95, 3.55], [-0.95, 0.1, -0.7], 46],
  [16.3, [-1.55, -1.5, 4.35], [-1.65, -1.95, -1.4], 46, 'whip'],
  [17.35, [-1.85, -1.45, 4.15], [-1.95, -1.9, -1.4], 46],
  [17.75, [-3.5, -1.05, 4.6], [-3.9, -1.0, -0.5], 46],
  [18.45, [-4.55, -0.75, 4.8], [-5.0, -0.6, -0.4], 46],
  [19.15, [-4.95, 0.35, 4.5], [-5.4, 0.15, -0.4], 46],
  [19.55, [-4.75, 1.05, 3.4], [-5.5, 0.38, -0.4], 44],
  [20.65, [-4.7, 1.0, 3.2], [-5.5, 0.38, -0.4], 44],
  [20.95, [-2.25, -1.55, 3.95], [-2.5, -1.95, -1.6], 46, 'whip'],
  [22.55, [-2.1, -1.6, 3.7], [-2.4, -1.95, -1.6], 46],
  // 22.8 .. 24.3 — камера за героем в тоннеле (camTun)
  [24.55, [4.95, 0.05, 5.5], [4.0, -0.4, -0.5], 48],
  [25.35, [4.9, 0.1, 5.3], [4.0, -0.35, -0.5], 48],
  [25.6, [4.6, 0.2, 2.7], [4.05, 0.0, -0.5], 42, 'whip'],
  [26.25, [4.6, 0.3, 2.9], [4.05, 0.1, -0.5], 42],
  [26.55, [4.7, 0.6, 3.3], [4.05, 0.45, -0.55], 44],
  [27.5, [4.75, 0.62, 3.4], [4.05, 0.45, -0.55], 44],
  [27.8, [1.9, 1.5, 3.9], [3.35, 0.95, -0.9], 46, 'whip'],
  [29.2, [2.0, 1.45, 3.6], [3.35, 0.95, -0.9], 46],
  [29.55, [2.95, 1.15, 2.85], [3.95, 0.9, -0.55], 44, 'whip'],
  [31.3, [3.05, 1.12, 2.65], [3.95, 0.9, -0.55], 44],
  [31.6, [2.05, 1.55, 0.95], [3.9, 1.0, -0.6], 42, 'whip'],
  [32.7, [2.12, 1.5, 0.88], [3.9, 1.0, -0.6], 42],
  [33.15, [4.95, 0.95, 3.7], [4.0, 0.45, -0.55], 46],
  [34.6, [5.05, 0.85, 3.9], [4.0, 0.45, -0.55], 46],
  [34.95, [-0.6, -1.65, 3.9], [-0.45, -2.0, -1.6], 46, 'whip'],
  [36.55, [-0.5, -1.6, 3.7], [-0.45, -2.0, -1.6], 46],
  [37.2, [-1.0, -0.45, 7.8], [-1.0, -0.65, -1.5], 48],
  [38.3, [-1.0, -0.42, 8.0], [-1.0, -0.65, -1.5], 48],
  [39.4, [0.75, 0.15, 24.0], [0.6, -0.55, -1.0], 48],
  [43.0, [0.75, 0.25, 25.5], [0.6, -0.55, -1.0], 48],
];
const lerpK = (a, b, k, t) => [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)];
function keysAt(K, t) {
  if (t <= K[0][0]) return K[0];
  for (let i = 0; i < K.length - 1; i++) { const a = K[i], b = K[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u); return lerpK(a, b, k, t); } }
  return K[K.length - 1];
}
const heroTunX = (t) => Math.min(tunX(t) - 0.55, 3.9);
const camTun = (t) => { const hx = heroTunX(t); return [t, [hx - 0.1, -1.7, 4.1], [hx + 0.35, -2.2, -0.6], 44]; };
function camAt(t) {
  if (t < T_RW) return keysAt(CK_TEASE, teaseT(t));
  if (t >= 22.8 && t <= 24.3) return camTun(t);
  if (t > 22.55 && t < 22.8) { const a = CK.find((c) => c[0] === 22.55); return lerpK(a, camTun(22.8), smooth(seg(t, 22.55, 22.8)), t); }
  if (t > 24.3 && t < 24.55) { const b = CK.find((c) => c[0] === 24.55); return lerpK(camTun(24.3), b, smoother(seg(t, 24.3, 24.55)), t); }
  return keysAt(CK, t);
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfdde8, 50, 220);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- материалы грунта ----------
  const tSoil = TX.soil(7), tGrass = TX.grass(8);
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const grassM = new THREE.MeshStandardMaterial({ map: tGrass.map, roughness: 0.9 });
  const depthCol = (x, y) => { if (y > -0.32 && x > HOUSE_X[0] && x < HOUSE_X[1]) return new THREE.Color(0xb8b4ac); const c = new THREE.Color().lerpColors(new THREE.Color(0xf0d0b0), new THREE.Color(0x8a5a3a), clamp(-y / 6)); if (y < -4.2 && y > -5.0) c.lerp(new THREE.Color(0x8a8278), 0.5); return c; };
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.4, colorFn = depthCol) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = colorFn(x - Math.sign(x - (x0 + x1) / 2) * 0.001, y - Math.sign(y - (y0 + y1) / 2) * 0.001, z); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g;
  }
  const setBox = (m, x0, x1, y0, y1, z0, z1) => { const ok = x1 - x0 > 0.003 && y1 - y0 > 0.003 && z1 - z0 > 0.003; m.visible = ok; if (!ok) return; m.scale.set(x1 - x0, y1 - y0, z1 - z0); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };

  // ---------- небо / свет ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(STYLE4.skyTop) }, hor: { value: new THREE.Color(STYLE4.skyHor) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.55); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x7a6040, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); sun.position.set(-9, 18, 15); sun.target.position.set(0, -1, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 12, bottom: -10, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); fill.position.set(6, 3, 20); scene.add(fill);
  const frontFill = new THREE.DirectionalLight(0xfff0e0, 0.0); frontFill.position.set(2, 4, 20); scene.add(frontFill);
  const bunkL = new THREE.PointLight(0xffd8a0, 0, 7, 1.3); bunkL.position.set(-1.9, BUNK.y1 - 0.5, -1.4); scene.add(bunkL);
  const tvL = new THREE.PointLight(0x7aa8ff, 0, 4, 1.5); tvL.position.set(0.5, BY + 0.95, -1.9); scene.add(tvL);
  const frL = new THREE.PointLight(0xe8f4ff, 0, 3, 1.5); frL.position.set(3.2, 1.2, -0.55); scene.add(frL);

  // ---------- грунт в разрезе ----------
  const G = new THREE.Group(); scene.add(G);
  const holes = Object.values(HOLES);
  { const X0 = -30, X1 = 30, Y0 = -20, Y1 = 0, ZB = -16;
    const xs = [...new Set([X0, X1, ...HOUSE_X, ...holes.flatMap((h) => h.x)])].sort((a, b) => a - b), ys = [...new Set([Y0, Y1, -0.32, -4.2, -5.0, ...holes.flatMap((h) => h.y)])].sort((a, b) => a - b);
    const geos = [];
    for (let j = 0; j < ys.length - 1; j++) { let run = null; const my = (ys[j] + ys[j + 1]) / 2;
      const flush = () => { if (run) geos.push(boxGeo(run.x0, run.x1, ys[j], ys[j + 1], ZB, -run.zd)); run = null; };
      for (let i = 0; i < xs.length - 1; i++) { const mx = (xs[i] + xs[i + 1]) / 2; let zd = 0; for (const h of holes) if (mx > h.x[0] && mx < h.x[1] && my > h.y[0] && my < h.y[1]) zd = Math.max(zd, h.zd);
        const key = zd + '|' + (mx > HOUSE_X[0] && mx < HOUSE_X[1] ? 1 : 0); if (run && run.key === key) run.x1 = xs[i + 1]; else { flush(); run = { x0: xs[i], x1: xs[i + 1], zd, key }; } }
      flush(); }
    const soil = new THREE.Mesh(mergeGeometries(geos), soilM); soil.castShadow = true; soil.receiveShadow = true; G.add(soil); }
  for (const [x0, x1, z0, z1] of [[-40, 40, -60, -4.5], [-40, HOUSE_X[0], -4.5, 0], [HOUSE_X[1], 40, -4.5, 0]]) { // трава двора — не под домом (иначе видна в ямах)
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0.003, (z0 + z1) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3); const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; G.add(m); }
  { const g = new THREE.PlaneGeometry(600, 540); g.rotateX(-Math.PI / 2); g.translate(0, -0.004, -330); const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; G.add(m); }
  // камни и корни в срезе
  { const r = rng(21); const stoneM = sm(0x9a8f80, { flatShading: true, roughness: 0.9 }); const rootM = sm(0x6a4428, { roughness: 1 });
    const inHole = (x, y, pad = 0.15) => holes.some((h) => x > h.x[0] - pad && x < h.x[1] + pad && y > h.y[0] - pad && y < h.y[1] + pad);
    for (let i = 0; i < 260; i++) { const x = -14 + r() * 28, y = -0.45 - Math.pow(r(), 1.2) * 10; if (inHole(x, y)) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.08, 0), stoneM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); }
    for (let i = 0; i < 40; i++) { let x = -14 + r() * 28, y = -0.05; if (x > HOUSE_X[0] - 0.3 && x < HOUSE_X[1] + 0.3) continue; const pts = [V3(x, y, 0.004)]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.3; y -= 0.07 + r() * 0.14; pts.push(V3(x, y, 0.004)); } if (pts.some((p) => inHole(p.x, p.y, 0.05))) continue; const rt = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.01 + r() * 0.01, 5), rootM); rt.scale.z = 0.4; G.add(rt); }
    // старая монетка и кость в срезе
    const bm = sm(0xf0ead8); const bone = new THREE.Group(); cyl(bone, 0.035, 0.035, 0.42, bm, 0, 0, 0, 10).rotation.z = Math.PI / 2; for (const s of [-1, 1]) for (const d of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), bm); b.position.set(s * 0.23, d * 0.035, 0); bone.add(b); } bone.position.set(2.4, -4.0, 0.0); bone.rotation.z = 0.25; G.add(bone); }
  const unitSoil = (y0) => { const m = new THREE.Mesh(boxGeo(0, 1, 0, 1, 0, 1, 0.6, (x, y) => depthCol(-99, y0 + y * 0.4)), soilM); m.geometry.translate(-0.5, -0.5, -0.5); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
  const fills = {}; for (const k of ['SHAFT', 'BL', 'BM', 'BR', 'VENT', 'VENTV', 'TUN', 'TUNV']) fills[k] = unitSoil(k === 'SHAFT' || k === 'VENTV' || k === 'TUNV' ? -0.4 : -1.5);

  // ---------- дом ----------
  const house = makeHouse(); G.add(house); const bedDoor = house.userData.bedDoor, kitDoor = house.userData.kitDoor;
  const bedroom = makeBedroom(); G.add(bedroom); const kitchen = makeKitchen(); G.add(kitchen);
  // полы: паркет в спальне (вокруг люка — отдельные доски), плитка на кухне (над шахтой — отдельный кусок)
  const pl = TX.planks(4); pl.map.repeat.set(1.6, 1.6); const parquet = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.75 });
  const tl = TX.tiles(11, '#e8e2d4', '#c8c0b0'); tl.map.repeat.set(3, 3); const tileM = new THREE.MeshStandardMaterial({ map: tl.map, roughness: 0.5 });
  const cutM = sm(0x8a5a32);
  const floorBox = (x0, x1, z0, z1, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, FL, z1 - z0), [m, m, m, m, cutM, m]); o.position.set((x0 + x1) / 2, FL / 2, (z0 + z1) / 2); o.receiveShadow = true; G.add(o); return o; };
  floorBox(-4.3, HATCH.x0, -4.2, 0, parquet); floorBox(HATCH.x1, 1.5, -4.2, 0, parquet); floorBox(HATCH.x0, HATCH.x1, -4.2, HATCH.z0, parquet);
  const hatchPlanks = []; for (let i = 0; i < 4; i++) { const z0 = HATCH.z0 + i * 0.25; const o = new THREE.Mesh(new THREE.BoxGeometry(HATCH.x1 - HATCH.x0 - 0.01, FL, 0.245), [parquet, parquet, parquet, parquet, cutM, parquet]); o.position.set((HATCH.x0 + HATCH.x1) / 2, FL / 2, z0 + 0.125); o.castShadow = o.receiveShadow = true; scene.add(o); hatchPlanks.push({ o, p0: o.position.clone(), r: hash(i * 3.3) }); }
  floorBox(1.5, 1.7, -4.2, 0, parquet);
  floorBox(1.7, 3.55, -4.2, 0, tileM); floorBox(4.45, 6.9, -4.2, 0, tileM); floorBox(3.55, 4.45, -4.2, -1.2, tileM);
  // над шахтой под холодильником: кольцо плитки остаётся (на нём стоят ножки холодильника), выпиливается только середина под дном
  const KH = { x0: 3.72, x1: 4.33, z0: -0.84, z1: -0.26 }, KHC = V3((KH.x0 + KH.x1) / 2, FL / 2, (KH.z0 + KH.z1) / 2);
  floorBox(3.55, KH.x0, -1.2, 0, tileM); floorBox(KH.x1, 4.45, -1.2, 0, tileM); floorBox(KH.x0, KH.x1, -1.2, KH.z0, tileM); floorBox(KH.x0, KH.x1, KH.z1, 0, tileM);
  const kitHole = new THREE.Mesh(new THREE.BoxGeometry(KH.x1 - KH.x0, FL, KH.z1 - KH.z0), [tileM, tileM, tileM, tileM, cutM, tileM]); kitHole.position.copy(KHC); kitHole.receiveShadow = true; scene.add(kitHole);
  // двор: забор, деревья, кусты, трава
  G.add(makeFence(-13, -7.5, 13, -7.5));
  for (const [x, z, h, s] of [[-8.5, -3.5, 5.6, 2], [-11.5, -6.5, 6.3, 4], [-9.0, -10.5, 5.5, 6], [-14.0, -2.6, 6.0, 7], [10.0, -3.0, 5.8, 3], [12.5, -6.0, 6.5, 5], [9.6, -10.0, 6.0, 8], [3.0, -11.5, 6.5, 9], [-3.0, -12.0, 6.0, 10], [15.5, -2.8, 5.5, 11]]) { const tr = makeBlockyTree(h, s, 0x3f7a2e); tr.position.set(x, 0, z); G.add(tr); }
  for (const [x, z, s, sd] of [[-7.6, -1.5, 0.9, 11], [8.6, -1.4, 1.0, 13], [-9.6, -1.2, 0.8, 15], [11.0, -1.2, 0.9, 12]]) { const b = makeBlockyBush(sd, s); b.position.set(x, 0, z); G.add(b); }
  { const r = rng(9); for (let i = 0; i < 10; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 5 - 12 + r() * 3, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } c.position.set(-120 + i * 30 + r() * 10, 45 + r() * 25, -200 - r() * 80); scene.add(c); } }
  const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
  const bladeM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
  const noGrass = (x, z) => (x > HOUSE_X[0] - 0.05 && x < HOUSE_X[1] + 0.05 && z > -4.5) || (Math.abs(x + 5.6) < 0.25 && Math.abs(z + 0.35) < 0.25);
  { const N = 26000; const gr = new THREE.InstancedMesh(bladeG, bladeM, N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(N); let n = 0; const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44];
    for (let i = 0; i < N * 3 && n < N; i++) { const x = -18 + r() * 36, z = -Math.pow(r(), 1.4) * 13; if (z > -0.01 || noGrass(x, z)) continue;
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5 + (z > -0.15 ? 0.35 : 0), r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, -0.01, z), q, V3(1, (0.1 + r() * 0.16) * 1.1, 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; }
    gr.count = n; gr.receiveShadow = true; G.add(gr); }
  { const r = rng(5); const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 300); const m4 = new THREE.Matrix4(), col = new THREE.Color(); let nf = 0; const fc = [0xffffff, 0xffe066, 0xc77dff, 0xff6b6b, 0x74c0fc];
    for (let i = 0; i < 300; i++) { const x = -16 + r() * 32, z = -0.2 - r() * 11; if (noGrass(x, z)) continue; m4.makeTranslation(x, 0.16 + r() * 0.12, z); fl.setMatrixAt(nf, m4); fl.setColorAt(nf, col.setHex(fc[i % 5])); nf++; } fl.count = nf; G.add(fl); }

  // ---------- люк, бункер, вентиляция, холодильник ----------
  const hatch = makeHatch(); scene.add(hatch); const HU = hatch.userData;
  const bunk = makeBunkerInterior(); scene.add(bunk); const BU = bunk.userData;
  const consoleObj = makeConsole(); scene.add(consoleObj);
  const gamepad = makeGamepad(); scene.add(gamepad);
  const vent = makeVent(); scene.add(vent); const VU = vent.userData; const VL1 = VENT_PTS[0].distanceTo(VENT_PTS[1]);
  const ventBush = makeBlockyBush(21, 1.25, 0x4f8a3a); ventBush.position.set(-5.6, 0, -0.35); scene.add(ventBush);
  const fridge = makeFridge(); scene.add(fridge); const FU = fridge.userData;
  const ladder2 = new THREE.Group(); { const w = sm(0x9aa0a8, { metalness: 0.5, roughness: 0.4 }); for (const s of [-1, 1]) box(ladder2, 0.04, 2.9, 0.04, w, s * 0.22, 1.45, 0); for (let y = 0.25; y < 2.85; y += 0.3) box(ladder2, 0.44, 0.035, 0.035, w, 0, y, 0); shadowAll(ladder2); } ladder2.position.set(LAD_X, BY - 0.03, -1.1); scene.add(ladder2);
  // еда на полу бункера (финал) и корзина
  const heap = new THREE.Group(); for (let i = 0; i < 7; i++) { const f = makeFood(i % 6, 1.3); f.position.set(-1.05 + (i % 4) * 0.2, BY, -1.1 - Math.floor(i / 4) * 0.25); f.rotation.y = i; heap.add(f); } scene.add(heap);
  const basket = makeBasket(); scene.add(basket);
  // кирпичики/комья земли при копании, искры, конфетти
  const clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.05, 0), sm(0x8a5a3a, { roughness: 1, flatShading: true }), 30); clods.frustumCulled = false; scene.add(clods);
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.012, 0.06), new THREE.MeshBasicMaterial({ color: 0xffc84a, toneMapped: false }), 40); sparks.frustumCulled = false; scene.add(sparks);
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 140); confetti.frustumCulled = false; { const c = new THREE.Color(); const cc = [0xffd21f, 0xe8302a, 0x3a8ae8, 0x3ac86a, 0xff7ad8]; for (let i = 0; i < 140; i++) confetti.setColorAt(i, c.setHex(cc[i % 5])); } scene.add(confetti);
  const glint = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.03, 0), new THREE.MeshBasicMaterial({ color: 0xfff6c0, toneMapped: false }), 14); glint.frustumCulled = false; scene.add(glint);

  // ---------- персонажи ----------
  const sq = { eyeStyle: 'square', top: 'tee', neck: 0.015 };
  const hero = new BlockyChar({ ...sq, coat: '#1d9e94', cuff: '#1d9e94', pants: '#2c4a78', shoes: '#4a4f58', sole: '#2a2c30', hair: '#7a4520', hairStyle: 'slab', browColor: '#5a3418', eyeColor: '#2f9a3c', skin: '#f2c49b' });
  const brother = new BlockyChar({ ...sq, top: 'hoodie', coat: '#e8522a', pants: '#3a5a8a', shoes: '#e8e8e8', sole: '#888', hair: '#e0b040', hairStyle: 'slab', browColor: '#b88a2a', eyeColor: '#3a7ad8', skin: '#f5cda8' });
  const mom = new BlockyChar({ ...sq, top: 'shirt', coat: '#c85a9a', cuff: '#c85a9a', skirt: '#3a3a6a', pants: '#e8b896', shoes: '#5a2a3a', hair: '#5a3418', hairStyle: 'long', browColor: '#4a2a14', eyeColor: '#6a4a2a', skin: '#f2c49b' });
  hero.group.scale.setScalar(0.74); brother.group.scale.setScalar(0.56); mom.group.scale.setScalar(0.78);
  for (const p of [hero, brother, mom]) { scene.add(p.group); p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  // предметы в руках
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); return obj; };
  const crowbar = holdIn(makeCrowbar(), hero, 0, -Math.PI / 2 + 0.2);
  const shovel = holdIn(makeShovel(), hero, 1, 0.35);
  const wrench = holdIn(makeWrench(), hero, 0, -Math.PI / 2);
  const grinder = holdIn(makeGrinder(), hero, 0, 0); grinder.position.set(0, 0.02, 0.0);
  const chips = holdIn(makeChipsBag(), hero, 0, Math.PI);
  const remote = holdIn((() => { const g = new THREE.Group(); box(g, 0.05, 0.12, 0.025, sm(0x222222), 0, -0.05, 0.04); const b = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.01), new THREE.MeshBasicMaterial({ color: 0xff3a3a, toneMapped: false })); b.position.set(0, -0.02, 0.055); g.add(b); return g; })(), hero, 0, 0);
  const blaster = holdIn((() => { const g = new THREE.Group(); box(g, 0.08, 0.1, 0.3, sm(0x3ad86a), 0, -0.04, 0.12); box(g, 0.05, 0.12, 0.06, sm(0xffb21f), 0, -0.12, 0.02); cyl(g, 0.03, 0.03, 0.12, sm(0xffb21f), 0, -0.02, 0.32, 10).rotation.x = Math.PI / 2; shadowAll(g); return g; })(), brother, 0, 0);
  const momBag = holdIn((() => { const g = new THREE.Group(); box(g, 0.3, 0.32, 0.14, sm(0xf0e2c0), 0, -0.25, 0.05); const lf = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), sm(0x5ac83a)); lf.position.set(0.05, -0.05, 0.05); g.add(lf); shadowAll(g); return g; })(), mom, 1, 0);

  // ---------- пост-обработка ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.32, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new BunkerHUD(renderer, W, Hh, DURATION);
  applyStyle4({ scene, renderer, composer, grade, bloom, W, H: Hh, hud, skipCubify: [ventBush] }); // стиль 4: кубы, чёткость, виньетка, блочный HUD
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- позы ----------
  const KNEEL = { legR: [0.15, 0.1], legL: [1.2, 0.1], kneeR: 1.95, kneeL: 1.45, hipY: -0.5, spine: [0.3, 0, 0] };
  const DIG = (ts, ph = 0) => { const sw = Math.sin((ts - ph) * 9); return { spine: [0.4 + sw * 0.15, 0, 0], armR: [1.0 + sw * 0.45, 0.1, 0], elbowR: 0.5, armL: [0.8 + sw * 0.45, -0.1, 0], elbowL: 0.6, kneeR: 0.35, kneeL: 0.35, hipY: -0.07, legR: [0.25, 0.05], legL: [0.35, 0.05], head: [-0.1, 0, 0] }; };
  const SITBAG = { legR: [1.45, 0.18], legL: [1.45, 0.18], kneeR: 1.35, kneeL: 1.35, hipY: -0.44, spine: [-0.28, 0, 0], head: [0.12, 0, 0] };
  const PLAY = (ts) => { const w = Math.sin(ts * 11) * 0.05; return { ...SITBAG, armR: [0.42 + w, -0.3, 0.2], elbowR: 1.35, armL: [0.42 - w, -0.3, 0.2], elbowL: 1.35 }; }; // кисти сведены — держат джойстик
  const CARRY = { armR: [0.95, 0.12, 0.25], elbowR: 1.25, armL: [0.95, 0.12, 0.25], elbowL: 1.25 };
  const CLIMB = (ts) => { const s = Math.sin(ts * 7); return { armR: [2.7 + s * 0.25, 0.15, 0], elbowR: 0.5 - s * 0.3, armL: [2.7 - s * 0.25, 0.15, 0], elbowL: 0.5 + s * 0.3, legR: [0.5 + s * 0.4, 0.05], kneeR: 0.9 + s * 0.6, legL: [0.5 - s * 0.4, 0.05], kneeL: 0.9 - s * 0.6, head: [-0.3, 0, 0] }; };
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const hide = (ch) => { ch.group.visible = false; ch.group.position.set(0, -60, 0); };
  const talk = (t, on = true) => (on && Math.sin(t * 19) > -0.1 ? 'open' : 'smile');
  const bagPos = V3(-1.35, BY, -1.55); // где сидит герой (перед мешком, утопая в нём)
  const tvStandW = () => { BU.tvG.updateMatrixWorld(true); return BU.tvG.localToWorld(V3(-0.3, 0.42, 0.02)); };
  const RUG_TOP = FL + 0.075;
  const onRug = (x, z) => x > HATCH.x0 - 0.02 && x < HATCH.x1 + 0.32 && z > HATCH.z0 - 0.45 && z < HATCH.z1;
  const walkTo = (ch, A, B, t0, t1, ts, speed = 9, amp = 0.45) => { const u = smooth(seg(ts, t0, t1)); const pos = A.clone().lerp(B, u); const dir = B.clone().sub(A); const ry = Math.atan2(dir.x, dir.z); return { pos, ry, moving: ts > t0 && ts < t1, pose: walkPose(ts * speed, amp) }; };

  // ---------- герой ----------
  function heroUpdate(t, ts, tz) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; hero.group.rotation.set(0, 0, 0);
    for (const o of [crowbar, shovel, wrench, grinder, chips, remote]) o.visible = false;
    let consoleHeld = false, padHeld = false;
    if (TEASE(t)) { // ---- хук (tz — время хука, на перемотке идёт назад) ----
      const B0 = V3(0.12, FL, -0.45), HC = V3((HATCH.x0 + HATCH.x1) / 2, FL, -0.5);
      if (tz < 0.3) { place(hero, B0.x, FL, B0.z, 0.15); consoleHeld = true; p = { ...CARRY }; f = tz < 0.08 ? { eyes: 'half', mouth: 'smile' } : { eyes: 'wide', mouth: 'o', brow: 'up' }; remote.visible = false;
        if (tz > 0.1) { p.head = [0, 0.5 * smooth(seg(tz, 0.1, 0.22)), 0]; } }
      else if (tz < 0.58) { const u = seg(tz, 0.3, 0.58); const pos = B0.clone().lerp(HC, smooth(u)); place(hero, pos.x, FL + Math.sin(u * Math.PI) * 0.35, pos.z, -0.3); consoleHeld = true; p = { ...CARRY, legR: [0.6, 0.05], legL: [0.1, 0.05], kneeR: 0.9, kneeL: 0.6 }; f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; }
      else if (tz < 1.08) { const u = seg(tz, 0.58, 1.08); place(hero, HC.x, lerp(FL, BY, u * u), HC.z, -0.3); consoleHeld = true; p = { ...CARRY, legR: [0.3, 0.1], legL: [0.3, 0.1], kneeR: 0.4, kneeL: 0.4, head: [-0.3, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      else if (tz < 2.2) { const k = 1 - smooth(seg(tz, 1.08, 1.35)) * 0 ; const sq = Math.max(0, 1 - (tz - 1.08) / 0.25); place(hero, HC.x, BY, HC.z, 0.2); consoleHeld = true; p = { ...CARRY, hipY: -0.25 * sq, kneeR: 0.7 * sq, kneeL: 0.7 * sq, legR: [0.35 * sq, 0.1], legL: [0.35 * sq, 0.1] }; f = { eyes: 'happy', mouth: 'grin' };
        if (tz > 1.45) { const A = V3(HC.x, BY, HC.z), Bp = V3(0.2, BY, -1.55); const w = walkTo(hero, A, Bp, 1.45, 2.2, tz); place(hero, w.pos.x, BY, w.pos.z, w.moving ? w.ry : 2.0); p = w.moving ? { ...w.pose, ...CARRY } : CARRY; } }
      else if (tz < 3.25) { place(hero, 0.2, BY, -1.55, lerp(2.0, 2.2, seg(tz, 2.2, 2.5))); const k = smooth(seg(tz, 2.45, 2.9)); p = { ...CARRY, spine: [0.55 * k, 0, 0], armR: [0.95 + 0.6 * k, 0.12, 0.25], armL: [0.95 + 0.6 * k, 0.12, 0.25], elbowR: 1.25 - 0.8 * k, elbowL: 1.25 - 0.8 * k, kneeR: 0.3 * k, kneeL: 0.3 * k, hipY: -0.05 * k }; consoleHeld = tz < 2.95; f = { eyes: 'half', mouth: 'grin', brow: 'up' };
        if (tz > 3.0) { const k2 = smooth(seg(tz, 3.0, 3.25)); p = { armR: [0.2, 0.2, 0], armL: [0.2, 0.2, 0], spine: [0.55 * (1 - k2), 0, 0], head: [0, -0.4 * k2, 0] }; f = { eyes: 'happy', mouth: 'grin' }; } }
      else if (tz < 3.85) { const w = walkTo(hero, V3(0.2, BY, -1.55), bagPos, 3.25, 3.7, tz); place(hero, w.pos.x, BY, w.pos.z, w.moving ? w.ry : 1.1); p = w.moving ? w.pose : {}; f = { eyes: 'happy', mouth: 'grin' };
        if (tz > 3.65) { const k = smooth(seg(tz, 3.65, 3.85)); place(hero, bagPos.x, BY, bagPos.z, 1.1); p = mixPose({}, SITBAG, k); } }
      else { place(hero, bagPos.x, BY, bagPos.z, 1.1); p = PLAY(tz); padHeld = true; f = { eyes: 'half', mouth: 'smile', brow: 'up' };
        if (tz > 5.9) f = { eyes: 'happy', mouth: 'grin' }; }
      // пульт: короткий нажим на 0.1–0.3
      if (tz > 0.08 && tz < 0.3) { remote.visible = true; consoleHeld = false; p = { ...p, armR: [1.2, 0.1, 0], elbowR: 0.5, armL: [0.95, 0.12, 0.25], elbowL: 1.25 }; consoleHeld = true; }
    } else if (ts < T_DIG) { // нюанс: герой с ломом
      place(hero, -0.15, FL, -0.5, 0.15); crowbar.visible = true; p = { armR: [0.5, 0.2, 0], elbowR: 0.9, armL: [0.1, 0.1, 0], head: [0, 0.15 * Math.sin(ts * 3), 0.1] }; f = { eyes: 'half', mouth: 'grin', brow: 'up' };
    } else if (ts < 8.55) { // поддевает доски
      place(hero, -0.25, FL, -0.55, -1.0); crowbar.visible = true; const w = Math.sin(ts * 14); p = { spine: [0.65, 0, 0], armR: [1.3 + w * 0.3, 0.1, 0], elbowR: 0.4, armL: [1.0, 0.0, 0], elbowL: 0.6, kneeR: 0.4, kneeL: 0.4, hipY: -0.08, head: [-0.2, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (ts < 11.75) { // копает яму
      const y = digY(ts); place(hero, -1.0, Math.min(FL, y + 0.02), -0.5, 0.25); shovel.visible = true; p = DIG(ts); f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > T_SPOT - 0.05) { const k = smooth(seg(ts, T_SPOT - 0.05, T_SPOT + 0.15)); p = mixPose(p, { spine: [0, 0, 0], armR: [0.6, 0.3, 0], elbowR: 0.4, armL: [0.6, 0.3, 0], elbowL: 0.4, head: [-0.35, 0.5, 0], kneeR: 0, kneeL: 0, hipY: 0, legR: [0, 0.05], legL: [0, 0.05] }, k); f = { eyes: 'wide', mouth: 'o', brow: 'worried' }; }
    } else if (ts < T_THEN + 0.1) { hide(hero); return { consoleHeld, padHeld };
    } else if (ts < 13.85) { // ставит люк
      place(hero, -0.15, FL, -0.45, -0.9); const k = smooth(seg(ts, 12.2, 12.45)); p = { armR: [1.2 * k + 0.2, 0.1, 0], elbowR: 0.4, armL: [1.2 * k + 0.2, -0.1, 0], elbowL: 0.4, spine: [0.3 * k, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 12.6) { wrench.visible = true; const w = Math.sin(ts * 12); p = { ...KNEEL, armR: [1.1, 0.1, 0.3 * w], elbowR: 0.6, armL: [0.9, -0.1, 0], elbowL: 0.7, head: [0.35, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      if (ts > 13.35) { p = { armR: [0.4, 0.3, 0], armL: [0.4, 0.3, 0], head: [0.1, -0.3, 0] }; f = { eyes: 'happy', mouth: 'grin' }; wrench.visible = false; }
    } else if (ts < 14.75) { // код на замке
      place(hero, -0.3, FL, -0.38, -1.2); const tap = Math.abs(Math.sin(ts * 13)) * (ts < 14.3 ? 1 : 0); p = { ...KNEEL, spine: [0.5, 0, 0], armR: [1.05 + tap * 0.12, 0.05, 0], elbowR: 0.55 - tap * 0.25, armL: [0.3, 0.2, 0], head: [0.05, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 14.3) f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < 16.1) { // бросает ковёр
      place(hero, 0.25, FL, -0.65, -0.75); const k = smooth(seg(ts, 14.8, 15.0)); p = { armR: [0.6 + 1.0 * k, 0.15, 0], elbowR: 0.3, armL: [0.6 + 1.0 * k, -0.15, 0], elbowL: 0.3, spine: [0.15 * k, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' };
      if (ts > 15.35) { const k2 = smooth(seg(ts, 15.35, 15.6)); place(hero, 0.25, FL, -0.65, lerp(-0.75, 0.1, k2)); p = { armR: [0.3, 0.2, 0], elbowR: 0.4, armL: [1.55, 0.35, -0.2], elbowL: 2.35, head: [0, 0, 0.15] }; f = { eyes: 'happy', mouth: 'smile', brow: 'up' }; }
    } else if (ts < 17.4) { // душно
      place(hero, bagPos.x, BY, bagPos.z, 0.7); const fan = Math.sin(ts * 16); p = { ...SITBAG, armR: [1.9, 0.5, 0], elbowR: 2.0 + fan * 0.3, armL: [0.3, 0.3, 0], head: [0.15 + Math.max(0, Math.sin(ts * 8)) ** 3 * 0.25, 0, 0] }; f = { eyes: 'squeeze', mouth: Math.sin(ts * 8) > 0.5 ? 'open' : 'wavy', brow: 'worried' };
    } else if (ts < T_NEXT) { // тянет вентиляцию: крепит трубу у левой стены
      place(hero, BUNK.x0 + 0.55, BY, -0.55, -1.25); wrench.visible = ts < 18.9; const w = Math.sin(ts * 10); p = { armR: [1.7, 0.05, 0.3 * w], elbowR: 0.5 + 0.2 * w, armL: [1.5, -0.1, 0], elbowL: 0.6, head: [-0.25, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 19.9) { place(hero, BUNK.x0 + 0.55, BY, -0.55, -0.6); const br = Math.sin(ts * 4) * 0.1; p = { armR: [0.4, 0.5, 0], armL: [0.4, 0.5, 0], spine: [-0.1 - br, 0, 0], head: [-0.3, 0, 0] }; f = { eyes: 'happy', mouth: 'o' }; }
    } else if (ts < 22.6) { // припасы закончились
      place(hero, -2.35, BY, -1.15, 0.25); chips.visible = true; const sh = Math.sin(ts * 18) * 0.15 * (ts < 21.3 ? 1 : 0); p = { armR: [2.3 + sh, 0.2, 0], elbowR: 0.4, armL: [0.9, 0.1, 0.3], elbowL: 1.6, head: [-0.2, 0, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'worried' };
      if (ts > 21.3) { p = { armR: [0.2, 0.2, 0], armL: [0.9, 0.2, 0.4], elbowL: 1.9, spine: [0.25, 0, 0], head: [0.25, 0, 0] }; f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; chips.visible = true; }
    } else if (ts < 24.3) { // копает тоннель
      const hx = heroTunX(ts); place(hero, hx, BY, -0.6, 1.25); shovel.visible = true; p = { ...DIG(ts, 0.2), hipY: -0.32, kneeR: 1.0, kneeL: 1.0, legR: [0.7, 0.05], legL: [0.7, 0.05], spine: [0.55 + Math.sin(ts * 9) * 0.12, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (ts < 25.45) { // лезет вверх под холодильник
      const y = lerp(BY, -1.78, smooth(seg(ts, 24.3, 24.95))); place(hero, LAD_X, y, -0.6, 0); p = ts < 24.95 ? CLIMB(ts) : { armR: [2.8, 0.15, 0], elbowR: 0.3, armL: [2.6, 0.15, 0], elbowL: 0.5, head: [-0.4, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'up' };
    } else if (ts < 27.6) { // вырезает дно, таскает еду
      place(hero, LAD_X, -1.78, -0.6, 0); f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts < 26.1) { grinder.visible = true; const j = Math.sin(ts * 50) * 0.03; p = { armR: [2.95 + j, 0.15, 0], elbowR: 0.25, armL: [2.7, 0.1, 0], elbowL: 0.6, head: [-0.45, 0, 0] }; }
      else { const ph = (ts - 26.36) * 4.5; const s = Math.sin(ph * Math.PI); p = { armR: [2.7 + 0.25 * s, 0.15, 0], elbowR: 0.3 + 0.5 * Math.max(0, -s), armL: [0.6, 0.3, 0], elbowL: 1.4, head: [-0.45, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < 32.85) { hide(hero); return { consoleHeld, padHeld };
    } else if (ts < T_GAME) { // забирает еду с обратной стороны
      place(hero, LAD_X, -1.78, -0.6, 0); const ph = (ts - 33.0) * 4.5; const s = Math.sin(ph * Math.PI); p = { armR: [2.7 + 0.25 * s, 0.15, 0], elbowR: 0.3 + 0.5 * Math.max(0, -s), armL: [0.6, 0.3, 0], elbowL: 1.4, head: [-0.45, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < 39.0) { // играет
      place(hero, bagPos.x, BY, bagPos.z, 1.1); p = PLAY(ts); padHeld = true; f = { eyes: 'half', mouth: 'smile', brow: 'up' };
      if (ts > 37.8) { p = { ...p, legR: [1.6, 0.3], legL: [1.6, 0.3], kneeR: 0.6, kneeL: 0.6, spine: [-0.42, 0, 0] }; f = { eyes: 'happy', mouth: 'smile' }; }
    } else { // финал: встаёт и радуется
      const k = smooth(seg(ts, 39.0, 39.4)); place(hero, lerp(bagPos.x, -0.6, k), BY, lerp(bagPos.z, -1.2, k), lerp(1.1, 0.2, k)); p = mixPose(SITBAG, {}, k); f = { eyes: 'happy', mouth: 'grin' };
      if (ts > 39.4) { const j = Math.abs(Math.sin((ts - 39.4) * 6)) * 0.12; hero.group.position.y = BY + j; p = { armR: [2.7, 0.5, 0], armL: [2.7, 0.5, 0], elbowR: 0.3, elbowL: 0.3, head: [-0.15, 0, 0] }; }
      if (ts > T_SUB - 0.1) { hero.group.position.y = BY; p = { armR: [1.5, 0.3, 0], elbowR: 1.6, armL: [0.2, 0.2, 0], head: [0, 0, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
    }
    hero.pose(p); hero.setFace(f); return { consoleHeld, padHeld };
  }
  // ---------- брат ----------
  function brotherUpdate(t, ts, tz) {
    brother.group.visible = true; let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; blaster.visible = false;
    const D0 = V3(0.75, FL, -4.9), D1 = V3(0.75, FL, -3.7);
    if (TEASE(t)) {
      blaster.visible = true;
      if (tz < 0.95) { const w = walkTo(brother, D0, V3(-0.35, FL, -1.25), 0.0, 0.95, tz, 14, 0.7); place(brother, w.pos.x, onRug(w.pos.x, w.pos.z) ? RUG_TOP : FL, w.pos.z, w.ry); p = { ...walkPose(tz * 14, 0.7, 1), armR: [1.4, 0.1, 0], elbowR: 0.2 }; f = { eyes: 'wide', mouth: 'scream', brow: 'angry' }; }
      else if (tz < 1.45) { const w = walkTo(brother, V3(-0.35, FL, -1.25), V3(-1.0, RUG_TOP, -0.45), 0.95, 1.45, tz, 10); place(brother, w.pos.x, onRug(w.pos.x, w.pos.z) ? RUG_TOP : FL, w.pos.z, w.moving ? w.ry : 0); p = w.pose; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
      else if (tz < 3.0) { place(brother, -1.0, RUG_TOP, -0.45, Math.sin(tz * 3) * 0.9); p = { armR: [0.4, 0.4, 0], elbowR: 0.5, armL: [0.3, 0.6, 0], elbowL: 1.2, head: [0, Math.sin(tz * 4) * 0.5, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'worried' }; }
      else if (tz < 3.6) { const w = walkTo(brother, V3(-1.0, FL, -0.45), V3(-2.65, FL, -1.95), 3.0, 3.6, tz, 11); place(brother, w.pos.x, onRug(w.pos.x, w.pos.z) ? RUG_TOP : FL, w.pos.z, w.ry); p = w.pose; f = { eyes: 'open', mouth: 'o' }; }
      else if (tz < 4.9) { place(brother, -2.65, FL, -1.95, -1.4); const k = smooth(seg(tz, 3.6, 3.9)); p = { ...KNEEL, spine: [0.9 * k, 0, 0], hipY: -0.5 * k, kneeR: 1.95 * k, kneeL: 1.45 * k, armR: [1.2 * k, 0.2, 0], armL: [1.0 * k, 0.2, 0], head: [0.3 * k, 0, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
      else if (tz < 5.5) { const w = walkTo(brother, V3(-2.65, FL, -1.95), V3(-1.0, RUG_TOP, -0.45), 4.9, 5.5, tz, 11); place(brother, w.pos.x, onRug(w.pos.x, w.pos.z) ? RUG_TOP : FL, w.pos.z, w.moving ? w.ry : 0); p = w.pose; f = { eyes: 'half', mouth: 'frown', brow: 'angry' }; }
      else { const st = Math.max(0, Math.sin(tz * 13)); place(brother, -1.0, RUG_TOP, -0.45, 0.1); p = { legR: [0.9 * st, 0.05], kneeR: 1.2 * st, armR: [0.3, 0.5, 0], armL: [0.3, 0.5, 0], elbowR: 0.6, elbowL: 0.6, spine: [0.1, 0, 0] }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'angry' }; }
    } else if (ts > 9.55 && ts < 11.8) { // заходит и палит дыру
      const Bp = V3(0.05, FL, -1.35); const w = walkTo(brother, D1, Bp, 9.6, 10.35, ts, 10); place(brother, w.pos.x, FL, w.pos.z, w.moving ? w.ry : -0.55); p = w.pose; f = { eyes: 'open', mouth: 'smile' };
      if (ts > 10.35) { p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0.35, 0, 0] }; f = { eyes: 'open', mouth: 'o' }; }
      if (ts > T_SPOT) { p = { armR: [1.45, 0.25, 0], elbowR: 0.05, armL: [1.2, 0.6, 0], elbowL: 1.5, head: [0.4, 0, 0], spine: [-0.1, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      if (ts > 10.9) { place(brother, Bp.x, FL, Bp.z, -0.2); p = { armR: [1.0, 0.6, 0], elbowR: 1.8, armL: [1.0, 0.6, 0], elbowL: 1.8, head: [-0.3, 0, 0] }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'up' }; }
    } else if (ts > 36.6 && ts < 38.35) { // ищет наверху, внизу тихо
      place(brother, 0.15, FL, -1.75, Math.sin(ts * 2.5) * 0.8); p = { armR: [0.4, 0.4, 0], armL: [0.4, 0.5, 0], elbowL: 1.2, head: [0, Math.sin(ts * 3) * 0.4, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'worried' };
    } else if (ts > 39.0) { place(brother, -1.0, RUG_TOP, -0.45, 0.2); p = { ...KNEEL, legL: [1.3, 0.2], kneeL: 1.4, armR: [0.6, 0.4, 0], elbowR: 1.5, armL: [0.3, 0.3, 0], head: [0.1, 0, 0.2] }; f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; }
    else { hide(brother); return; }
    brother.pose(p); brother.setFace(f);
  }
  // ---------- мама ----------
  function momUpdate(t, ts) {
    if (TEASE(t)) { hide(mom); return; }
    mom.group.visible = true; let p = {}, f = { eyes: 'open', mouth: 'smile' }; momBag.visible = false;
    const D = V3(2.4, FL, -4.4), F = V3(2.9, FL, -0.55);
    if (ts > 27.6 && ts < 29.3) { // «что если»: пустой холодильник
      const w = walkTo(mom, D, F, 27.6, 28.15, ts, 9); place(mom, w.pos.x, FL, w.pos.z, w.moving ? w.ry : 1.15); p = w.pose; f = { eyes: 'open', mouth: 'smile' };
      if (ts > 28.15) { p = { armR: [1.2, 0.3, 0], elbowR: 0.3, armL: [0.2, 0.1, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
      if (ts > 28.3) { p = { armR: [0.6, 0.6, 0], elbowR: 1.6, armL: [0.6, 0.6, 0], elbowL: 1.6, head: [-0.1, 0, 0] }; f = { eyes: 'half', mouth: 'frown', brow: 'angry' }; }
    } else if (ts > 31.3 && ts < 34.75) { // открывает — «еды полно»
      place(mom, F.x, FL, F.z, 1.15); momBag.visible = ts > 33.0; p = { armR: [0.2, 0.1, 0], armL: [0.2, 0.1, 0] }; f = { eyes: 'open', mouth: 'smile' };
      if (ts < 31.75) { const k = smooth(seg(ts, 31.4, 31.7)); p = { armR: [1.2 * k, 0.3, 0], elbowR: 0.3, armL: [0.2, 0.1, 0] }; }
      else if (ts < 33.0) { p = { armR: [1.5, 0.35, -0.2], elbowR: 2.3, armL: [1.5, 0.35, -0.2], elbowL: 2.3, head: [-0.1, -0.3, 0.1] }; f = { eyes: 'happy', mouth: 'grin', brow: 'up' }; }
      else { p = { armR: [1.1, 0.4, 0], elbowR: 0.4, armL: [0.3, 0.1, 0], head: [-0.1, -0.5, 0.1] }; f = { eyes: 'happy', mouth: talk(ts), brow: null }; }
    } else { hide(mom); return; }
    mom.pose(p); mom.setFace(f);
  }

  // ---------- состояние мира ----------
  const PODS = []; // { obj, t0, dur, s }
  const pop = (obj, t0, dur = 0.35) => { PODS.push({ obj, t0, dur, s: obj.scale.clone() }); return obj; };
  pop(FU.fake, 29.6, 0.35); pop(ventBush, T_MASK + 0.05, 0.5);
  const hatchY0 = hatch.position.y;

  return {
    render(t) {
      const tease = TEASE(t), tz = teaseT(t), ts = DBT || t; const [, cpos] = camAt(t); const underground = cpos[1] < -0.3;
      // ---- небо, свет ----
      skyMat.uniforms.top.value.setHex(STYLE4.skyTop); skyMat.uniforms.hor.value.setHex(STYLE4.skyHor); scene.fog.color.copy(skyMat.uniforms.hor.value);
      frontFill.intensity = underground ? 0.75 : 0.15;
      // ---- попы ----
      for (const P of PODS) { const k = tease ? 1 : easeOutBack(seg(ts, P.t0, P.t0 + P.dur), 2.0); P.obj.visible = k > 0.001; P.obj.scale.copy(P.s).multiplyScalar(Math.max(0.001, k)); }
      // ---- заглушки грунта ----
      const H = HOLES; const zf = (h) => [-h.zd, 0];
      if (tease) for (const k in fills) fills[k].visible = false;
      else {
        const dug = smooth(seg(ts, 15.85, 16.3)); const dy = digY(ts);
        setBox(fills.SHAFT, H.SHAFT.x[0], H.SHAFT.x[1], H.SHAFT.y[0], Math.min(0, dy), ...zf(H.SHAFT)); if (dy <= -0.749) fills.SHAFT.visible = false;
        setBox(fills.BL, BUNK.x0, lerp(HATCH.x0, BUNK.x0, dug), BUNK.y0, BUNK.y1, ...zf(H.BUNK));
        setBox(fills.BR, lerp(HATCH.x1, BUNK.x1, dug), BUNK.x1, BUNK.y0, BUNK.y1, ...zf(H.BUNK));
        setBox(fills.BM, HATCH.x0, HATCH.x1, BUNK.y0, lerp(Math.min(BUNK.y1, dy), BUNK.y0, dug), ...zf(H.BUNK));
        const vd = ventD(ts, VL1, VU.len); setBox(fills.VENT, H.VENT.x[0], vd < VL1 ? H.VENT.x[1] - vd : H.VENT.x[0], H.VENT.y[0], H.VENT.y[1], ...zf(H.VENT)); if (vd >= VL1 - 0.01) fills.VENT.visible = false;
        setBox(fills.VENTV, H.VENTV.x[0], H.VENTV.x[1], vd > VL1 ? lerp(H.VENT.y[1], 0, (vd - VL1) / (VU.len - VL1)) : H.VENT.y[1], 0, ...zf(H.VENTV));
        setBox(fills.TUN, Math.min(tunX(ts), 4.45), H.TUN.x[1], H.TUN.y[0], H.TUN.y[1], ...zf(H.TUN));
        setBox(fills.TUNV, H.TUNV.x[0], H.TUNV.x[1], lerp(H.TUNV.y[0], 0, smooth(seg(ts, 24.3, 24.9))), 0, ...zf(H.TUNV));
      }
      // ---- доски над люком ----
      hatchPlanks.forEach((q, i) => { const t0 = 8.1 + i * 0.11; const u = tease ? 2 : (ts - t0) / 0.55; q.o.visible = u < 1;
        if (u <= 0) { q.o.position.copy(q.p0); q.o.rotation.set(0, 0, 0); } else if (u < 1) { q.o.position.set(q.p0.x + 0.9 * u + q.r * 0.3, q.p0.y + 1.3 * u - 2.2 * u * u + 0.3, q.p0.z + 0.2 * u); q.o.rotation.set(u * 2 + q.r, q.r, u * 3); } });
      // ---- люк ----
      { const on = tease || ts > T_PUT; hatch.visible = on; let open = 0, ledG = false, rugK = 1;
        if (tease) { open = tz < 0.12 ? 0 : tz < 0.32 ? easeOutBack(seg(tz, 0.12, 0.32), 1.5) : tz < 0.78 ? 1 : 1 - smooth(seg(tz, 0.78, 0.98)); ledG = tz > 0.1 && tz < 1.0; }
        else { const drop = seg(ts, T_PUT, T_PUT + 0.32); hatch.position.y = hatchY0 + (drop < 1 ? (1 - easeIn(drop)) * 1.4 : Math.abs(Math.sin((ts - T_PUT - 0.32) * 18)) * 0.05 * Math.exp(-(ts - T_PUT - 0.32) * 9)); ledG = ts > 14.3; rugK = seg(ts, 14.88, 15.4); }
        HU.piv.rotation.z = open * 1.75; HU.led.material.color.setHex(ledG ? 0x3aff5a : 0xff2a2a); HU.led.material.emissive.copy(HU.led.material.color);
        HU.bolts.forEach((b) => (b.position.x = HU.lw - (ledG ? 0.1 : 0.02)));
        // ковёр: летит от героя и разворачивается
        HU.rug.visible = rugK > 0.001; if (rugK > 0 && rugK < 1) { const u = easeOut(rugK); HU.rug.position.set(1.4 * (1 - u), 0.9 * Math.sin(u * Math.PI) + 0.25 * (1 - u), -0.2 * (1 - u)); HU.rug.rotation.set((1 - u) * 1.2, 0, (1 - u) * -0.8); HU.rug.scale.set(lerp(0.3, 1, u), 1, 1); }
        else { HU.rug.position.set(0, 0, 0); HU.rug.rotation.set(0, 0, 0); HU.rug.scale.set(1, 1, 1); if (!tease && ts > 15.4 && ts < 15.6) HU.rug.position.y = Math.abs(Math.sin((ts - 15.4) * 20)) * 0.03 * (1 - seg(ts, 15.4, 15.6)); } }
      // ---- бункер ----
      const bunkOn = tease || ts > 15.95; bunk.visible = bunkOn; BU.lad.visible = tease ? tz > 4.3 : ts > 36.9; // лестница только на общих планах (крупно — закрывает героя) ladder2.visible = tease || ts > 24.2;
      const tvOn = tease ? tz > 3.1 : ts > T_GAME + 0.2; BU.tvTex.userData.draw(t, tvOn); BU.scr.emissiveIntensity = tvOn ? 1.0 : 0.0; tvL.intensity = bunkOn && tvOn ? 1.6 + 0.3 * Math.sin(t * 9) : 0;
      bunkL.intensity = bunkOn ? (!tease && ts > 16.0 && ts < 17.35 ? 1.6 : 3.0) : 0; BU.garland.forEach((b, i) => (b.visible = bunkOn && (tease || ts > 34.7) && (Math.sin(t * 4 + i) > -0.6)));
      BU.snacks.forEach((m, i) => (m.visible = tease || ts < 20.9 || ts > T_GAME ? (tease || ts > T_GAME || i < 0) : false));
      heap.visible = tease ? tz > 3.6 : ts > T_GAME; basket.visible = false;
      // ---- вентиляция ----
      { const d = tease ? VU.len : ventD(ts, VL1, VU.len); vent.visible = d > 0.01; VU.tube.geometry.setDrawRange(0, Math.floor(d / VU.len * 120) * 12 * 6); VU.elbow.visible = d > VL1; VU.head.visible = d >= VU.len - 0.02; }
      // ---- кухня: пол над шахтой, холодильник ----
      { const u = tease ? 2 : seg(ts, 24.9, 25.3); kitHole.visible = u < 1; if (u <= 0) { kitHole.position.copy(KHC); kitHole.rotation.set(0, 0, 0); } else if (u < 1) { kitHole.position.set(KHC.x - 0.3 * u, KHC.y - 2.2 * u * u, KHC.z + 0.2 * u); kitHole.rotation.set(u * 1.2, 0, u * 2.0); } /* выбитая плитка падает в шахту */ }
      const cutView = !tease && ((ts > 24.3 && ts < 27.65) || (ts > 29.3 && ts < 31.5) || (ts > 32.85 && ts < 34.8) || ts > 39.0);
      FU.side.visible = !cutView;
      { let open = 0; if (!tease) { if (ts > 28.1 && ts < 29.3) open = smooth(seg(ts, 28.1, 28.35)); else if (ts > 29.3 && ts < 31.35) open = 1 - smooth(seg(ts, 31.0, 31.35)); else if (ts > 31.4 && ts < 34.75) open = smooth(seg(ts, 31.45, 31.75)); }
        FU.piv.rotation.y = -1.85 * open; FU.bulb.visible = open > 0.05; frL.intensity = open * 1.2; }
      { const u = tease ? 2 : seg(ts, T_DNO + 0.1, T_DNO + 0.55); FU.cutPiece.visible = u < 1; FU.cutPiece.position.y = FR.y0 + 0.02 - (u > 0 ? 2.5 * u * u : 0); FU.cutPiece.rotation.z = u > 0 ? u * 0.8 : 0; }
      // ---- герой (до еды — нужна рука) ----
      const hs = heroUpdate(t, ts, tz) || {}; brotherUpdate(t, ts, tz); momUpdate(t, ts);
      hero.group.updateMatrixWorld(true);
      // приставка и геймпад: в руках, на тумбе или спрятаны
      { const carried = tease ? hs.consoleHeld : false; const onStand = tease ? tz > 2.95 : ts > 15.95;
        consoleObj.visible = carried || onStand;
        if (carried) { hero.spine.updateMatrixWorld(true); consoleObj.position.copy(hero.spine.localToWorld(V3(0, 0.2, 0.3))); hero.spine.getWorldQuaternion(consoleObj.quaternion); consoleObj.quaternion.multiply(qq.setFromEuler(new THREE.Euler(0, Math.PI / 2, Math.PI / 2))); consoleObj.scale.setScalar(0.85); }
        else if (onStand) { BU.tvG.updateMatrixWorld(true); consoleObj.position.copy(tvStandW()); BU.tvG.getWorldQuaternion(consoleObj.quaternion); consoleObj.quaternion.multiply(qq.setFromEuler(new THREE.Euler(0, Math.PI / 2, 0))); consoleObj.scale.setScalar(1); }
        gamepad.visible = !!hs.padHeld; if (hs.padHeld) { // в ладонях: между кистями, ручки к герою, кнопки вверх
          hero.hands[0].getWorldPosition(tmp); hero.hands[1].getWorldPosition(tmp2); gamepad.position.copy(tmp).add(tmp2).multiplyScalar(0.5); gamepad.position.y -= 0.02;
          gamepad.quaternion.setFromEuler(new THREE.Euler(0, hero.group.rotation.y + Math.PI, 0)).multiply(qq.setFromEuler(new THREE.Euler(0.55, 0, 0))); gamepad.scale.setScalar(1.4); } }
      // ---- еда в холодильнике ----
      { hero.hands[0].getWorldPosition(tmp); const hand = tmp.clone();
        const fridgeEmpty = !tease && ts > 27.6 && ts < 29.3;
        FU.front.forEach((f) => (f.visible = !fridgeEmpty));
        FU.backF.forEach((f, i) => { if (!f.userData.p0) f.userData.p0 = f.position.clone(); f.position.copy(f.userData.p0); let vis = !fridgeEmpty;
          if (!tease) { const take = (t0) => { const tk = t0 + i * 0.12; if (ts > tk + 0.3) return 2; if (ts > tk) return (ts - tk) / 0.3; return 0; };
            if (ts > 26.3 && ts < 27.65) { const u = take(26.4); if (u >= 2) vis = false; else if (u > 0) f.position.lerpVectors(f.userData.p0, hand, smooth(u)); }
            if (ts > 32.9 && ts < 34.8) { const u = take(33.05); if (u >= 2) vis = false; else if (u > 0) f.position.lerpVectors(f.userData.p0, hand, smooth(u)); }
            if (ts > 27.65 && ts < 29.3) vis = false; }
          f.visible = vis; }); }
      // ---- комья земли и искры ----
      { const digging = !tease && ((ts > 8.55 && ts < 10.5) || (ts > 22.7 && ts < 24.3)); clods.visible = digging;
        if (digging) { const tun = ts > 22; const o = tun ? V3(Math.min(tunX(ts), 4.4) - 0.05, BY + 0.4, -0.6) : V3(-1.0, digY(ts) + 0.1, -0.5);
          for (let i = 0; i < 30; i++) { const u = ((ts * 1.4 + hash(i)) % 1); const v = tun ? V3(-0.8 - hash(i * 3) * 1.2, 1.0 + hash(i * 5) * 1.2, (hash(i * 7) - 0.5) * 0.5) : V3((hash(i * 3) - 0.5) * 2.2, 2.2 + hash(i * 5) * 1.4, (hash(i * 7) - 0.5) * 0.8);
            m4.compose(tmp.set(o.x + v.x * u, o.y + v.y * u - 4.9 * u * u, Math.min(-0.08, o.z + v.z * u)), qq.setFromEuler(new THREE.Euler(i + ts * 3, i * 2, 0)), tmp2.setScalar(0.9)); clods.setMatrixAt(i, m4); } clods.instanceMatrix.needsUpdate = true; } }
      { const on = !tease && ts > T_CUT && ts < 26.12; sparks.visible = on; if (on) { const o = V3(4.05, FR.y0 - 0.02, -0.55); for (let i = 0; i < 40; i++) { const u = ((ts * 3 + hash(i)) % 1) * 0.35; const a = hash(i * 3) * 6.28; const v = V3(Math.cos(a) * 1.6, -0.5 - hash(i * 5) * 1.5, Math.sin(a) * 0.6); const p = o.clone().addScaledVector(v, u); p.y -= 4.9 * u * u; m4.lookAt(p, o, V3(0, 1, 0)); m4.setPosition(p); sparks.setMatrixAt(i, m4); } sparks.instanceMatrix.needsUpdate = true; } }
      // ---- блёстки при появлении стенки ----
      { const on = !tease && ts > 29.55 && ts < 30.4; glint.visible = on; if (on) { for (let i = 0; i < 14; i++) { const u = seg(ts, 29.55 + hash(i) * 0.3, 30.2 + hash(i) * 0.2); const s = Math.sin(u * Math.PI); m4.compose(tmp.set(3.86, 0.3 + hash(i * 3) * 1.25, FR.z0 + 0.1 + hash(i * 5) * 0.6), qq.setFromEuler(new THREE.Euler(ts * 3, i, 0)), tmp2.setScalar(Math.max(0.001, s * 1.2))); glint.setMatrixAt(i, m4); } glint.instanceMatrix.needsUpdate = true; } }
      // ---- двери ----
      { let a = 0; if (tease) a = tz < 0.22 ? easeOut(seg(tz, 0.0, 0.22)) * 1.5 : 1.5 - 0.15 * wobble(tz, 0.22, 5, 6); else if (ts > 9.5 && ts < 11.9) a = smooth(seg(ts, 9.5, 9.75)) * 1.4; else if (ts > 36.5 && ts < 38.4) a = 1.2; bedDoor.rotation.y = -a; }
      { let a = 0; if (!tease && ((ts > 27.5 && ts < 29.3) || (ts > 31.2 && ts < 34.8))) a = 1.3; kitDoor.rotation.y = -a; }
      // ---- конфетти ----
      { const on = !tease && ts > T_DREAM - 0.1; confetti.visible = on; if (on) { for (let i = 0; i < 140; i++) { const u = ((ts - T_DREAM) * 0.3 + hash(i * 2.3)) % 1; const x = -7 + hash(i) * 14, z = -0.5 - hash(i * 7) * 3; m4.compose(tmp.set(x + Math.sin(ts * 2 + i) * 0.4, 5 - u * 9, z), qq.setFromEuler(new THREE.Euler(ts * 4 + i, ts * 3 + i, 0)), tmp2.setScalar(1)); confetti.setMatrixAt(i, m4); } confetti.instanceMatrix.needsUpdate = true; } }
      // ---- цвет ----
      grade.uniforms.time.value = t;
      const vhs = smooth(seg(t, T_NO, T_NO + 0.08)) * (1 - smooth(seg(t, T_RW - 0.08, T_RW)));
      const ifK = !tease ? smooth(seg(ts, 27.6, 27.8)) * (1 - smooth(seg(ts, 29.15, 29.3))) : 0;
      const stuffy = !tease ? smooth(seg(ts, 16.1, 16.4)) * (1 - smooth(seg(ts, 19.7, 20.2))) : 0;
      grade.uniforms.vhs.value = vhs; grade.uniforms.sat.value = STYLE4.sat + 0.2 - ifK * 1.0 - vhs * 0.3; grade.uniforms.contrast.value = 1.2; /* сочнее эталона */
      grade.uniforms.tint.value.set(1 + ifK * 0.06 + stuffy * 0.1, 1 + ifK * 0.02 - stuffy * 0.04, 1 - ifK * 0.06 - stuffy * 0.08);
      grade.uniforms.flash.value = tease ? Math.max(0, 1 - Math.abs(tz - 0.06) / 0.08) * 0.2 : 0;
      // ---- камера ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(Math.max(0, t - 1 / 30));
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (tease && tz > 0.02 && tz < 0.5 ? wobble(tz, 0.02, 9, 7) * 0.035 : 0) + (!tease && ts > T_PUT + 0.3 && ts < T_PUT + 0.7 ? wobble(ts, T_PUT + 0.32, 10, 8) * 0.03 : 0);
      if (!DBG) cam.position.y += shake;
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08); if (vel.length() < 0.004) vel.set(0, 0);
      if (t > T_NO && t < T_RW) vel.multiplyScalar(0.3);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-STYLE4.blurK);
      composer.render();
      hero.group.updateMatrixWorld(true); hatch.updateMatrixWorld(true);
      const lidPos = HU.lid.localToWorld(V3(HU.lw / 2, 0.08, 0)), padPos = HU.pad.localToWorld(V3(0, 0.02, 0));
      hud.draw(t, cam, { ts, hero, brother, mom, consoleObj, lidPos, padPos, ventMid: V3(-4.6, -1.05, -0.35), shelfPos: V3(-2.85, BY + 1.1, -3.1), tunX: tunX(ts) });
    },
  };
}
