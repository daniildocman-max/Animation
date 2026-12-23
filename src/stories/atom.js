// «Атомная бомба» — стиль 4 (блочные персонажи), 9:16, 30 fps. Времена = времена озвучки (audio/atom_voice.mp3).
// Хук 0–4,8 с: пике вместе с бомбой → герой крупно на фоне неба → пробка → взрыв, ударная волна кидает машины в камеру →
// VHS-перемотка → дом в разрезе: подвал становится бункером. После взрыва дом — руины, пепел, 48 часов, радио, финал.
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov", "st=секунды" (состояние мира на это время при текущей камере).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng } from '../lib.js';
import { walkPose, mixPose } from '../char3d.js';
import { BlockyChar, applyStyle4, STYLE4, makeBlockyTree, makeBlockyBush, block } from '../blocky.js';
import * as TX from '../tex.js';
import { AtomHUD } from './atom_hud.js';
import { makeFence } from './bus_models.js';
import { makeFamilyCar } from './train_models.js';
import { makeHouse, makeBedroom, makeKitchen, makeHatch, FL } from './bunker_models.js';
import * as M from './atom_models.js';
const { V3, sm, box, shadowAll, B, HY, LW, BW, DOOR, COR, HT, PIPE, FB } = M;

export const DURATION = 46.2;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0;

// ---------- ключевые времена (озвучка) ----------
const T_RW0 = 4.78, T_RW = 5.2;                                             // перемотка
const T_JUNK = 8.1, T_BAGS = 9.6, T_BRICK = 10.9, T_WALL = 11.75, T_DOOR = 13.76, T_STEEL = 14.45, T_FOAM = 15.75, T_RUB = 17.36, T_DUST = 18.32,
  T_VENT = 20.3, T_BOX = 21.2, T_L = [22.6, 23.12, 23.6], T_WATER = 25.9, T_CANS = 26.62, T_LIGHT = 27.15, T_RADIO = 27.66,
  T_BOOM = 28.95, T_HIT = 29.62, T_LUK = 30.35, T_ASH = 32.2, T_SIT = 34.95, T_48 = 35.9, T_DROP = 37.1, T_SIG = 38.7, T_WIN = 40.0, T_WIDE = 41.5, T_OUT = 42.95, T_SUB = 44.12;
const TEASE = (t) => t < T_RW;
const teaseT = (t) => (t < T_RW0 ? t : lerp(T_RW0, 1.3, smooth(seg(t, T_RW0, T_RW))));
const SX = 300;                                                             // улица с пробкой — отдельно от дома
const T_BANG = 3.95, HF = HY + FL;                                          // взрыв в хуке; верх пола дома
const HOUSE_X = [-4.55, 7.15];
const HOLES = [
  { x: [B.x0 - B.wall, COR.x1 + 0.2], y: [B.y0 - 0.2, 0], zd: -(B.z - B.wall) },
  { x: [PIPE.x - 0.13, B.x0 - B.wall], y: [PIPE.y - 0.13, PIPE.y + 0.13], zd: 0.5, vent: 1 },
  { x: [PIPE.x - 0.13, PIPE.x + 0.13], y: [PIPE.y + 0.13, 0], zd: 0.5, vent: 1 },
];

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const ClampShader = { uniforms: { tDiffuse: { value: null } }, vertexShader: BlurShader.vertexShader, // NaN/Inf и пересвет — до bloom
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (!(c.r >= 0.0 && c.g >= 0.0 && c.b >= 0.0)) c = vec4(0.0,0.0,0.0,1.0); gl_FragColor = vec4(clamp(c.rgb, 0.0, 6.0), 1.0); }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0 }, sat: { value: 1.1 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, vhs: { value: 0 } },
  vertexShader: BlurShader.vertexShader,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, vhs; uniform vec2 res; uniform vec3 tint; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs * 0.06);
      c = mix(c, vec3(1.0, 0.93, 0.8), flash); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- хук: бомба, поток машин, герой ----------
const DIVE = 0.78, HX = 7.0, HZ = 2.2;                                      // герой стоит на тротуаре
const bombA = (t) => V3(HX - 1.0, 150 - 62 * t, HZ - 6);                    // пике (0–0,8)
const BLAST = V3(4, 0, -150);
const bombB = (t) => { const u = clamp((t - 0.95) / (T_BANG - 0.95)); return V3(lerp(HX - 15, BLAST.x, u), lerp(62, 6, Math.pow(u, 1.9)), lerp(-60, BLAST.z, Math.min(1, u * 1.5))); };
const trafficDz = (t) => -15 * Math.pow(1 - seg(t, 1.9, 3.3), 2.2);         // весь поток катится и встаёт в пробку
const wave = (z) => 4.22 + (z + 45) / 110;                                  // когда ударная волна доходит до z
const K3 = (t, p, tg, f) => [t, p, tg, f];
function teaseCam(t) {
  const hf = [HX, 1.36, HZ];
  if (t < DIVE) { const b = bombA(t), u = t / DIVE; const a = 0.5 + u * 0.7; return K3(t, [b.x + Math.sin(a) * 3.4, b.y + lerp(5.4, 6.2, u), b.z + Math.cos(a) * 4.2], [b.x, b.y - 4.6, b.z - 0.4], 54); }
  const faceA = K3(t, [HX - 0.42, 1.0, HZ + 2.05], [HX + 0.02, 1.6, HZ], 48), faceB = K3(t, [HX - 0.12, 1.08, HZ + 1.35], [HX, 1.4, HZ], 46);
  if (t < 1.08) { const u = seg(t, DIVE, 1.08), k = u * u * (3 - 2 * u); const c0 = teaseCam(DIVE - 1e-4); return lerpK(c0, faceA, k, t); }
  if (t < 1.95) return lerpK(faceA, faceB, smooth(seg(t, 1.45, 1.9)), t);
  const cz = trafficDz(t);
  const c1 = K3(t, [-0.5, 2.3, cz + 6.4], [0.12, 1.2, cz], 42), c2 = K3(t, [-0.35, 2.05, cz + 4.9], [0.3, 1.28, cz], 42);
  if (t < 2.12) return lerpK(faceB, c1, smoother(seg(t, 1.95, 2.12)), t);
  const drive = lerpK(c1, c2, smooth(seg(t, 2.1, 3.35)), t); if (t < 3.38) return drive;
  const jam = K3(t, [1.5, 10.5, 17], [0.8, 6.0, -30], 50); if (t < 3.98) return lerpK(drive, jam, smoother(seg(t, 3.38, 3.8)), t);
  const jam2 = K3(t, [1.3, 9.0, 15.5], [1.2, 8.5, -30], 50); if (t < 4.28) return lerpK(jam, jam2, smooth(seg(t, 3.98, 4.28)), t);
  const last = K3(t, [-0.5, 1.75, 5.6], [0.3, 1.9, 0], 52); return lerpK(jam2, last, smoother(seg(t, 4.28, 4.52)), t);
}

// ---------- камера: [t, pos, target, fov, ease] ----------
const CK = [
  [T_RW, [0.35, 2.35, 4.2], [0.95, 1.5, -0.8], 46],
  [5.62, [0.2, 2.3, 3.7], [0.72, 1.35, -0.7], 46],
  [6.12, [0.2, -0.75, 4.2], [0.55, -1.0, -0.9], 46],
  [6.75, [-0.1, -0.7, 4.3], [-0.2, -0.95, -1.6], 48],
  [7.55, [-0.9, 0.0, 10.4], [-0.9, -0.15, -1.5], 48],
  [7.95, [-0.8, -0.1, 9.6], [-0.8, -0.35, -1.5], 48],
  [8.2, [-0.5, -0.4, 5.0], [-0.35, -0.6, -1.4], 50, 'whip'],
  [9.15, [-0.3, -0.35, 4.7], [-0.2, -0.55, -1.4], 50],
  [9.45, [-6.3, 1.35, 4.3], [-5.72, 0.62, -0.6], 46, 'whip'],
  [10.75, [-6.05, 1.25, 4.0], [-5.66, 0.6, -0.6], 46],
  [10.98, [-1.5, -0.75, 1.0], [-1.42, -0.62, -3.7], 46, 'whip'],
  [11.68, [-1.5, -0.7, 0.7], [-1.45, -0.58, -3.7], 46],
  [11.95, [-3.7, -0.35, 4.6], [-3.95, -0.6, -0.5], 44, 'whip'],
  [13.65, [-3.85, -0.4, 4.15], [-4.0, -0.62, -0.5], 44],
  [13.95, [-1.05, -0.7, 2.3], [1.95, -0.98, -1.55], 48, 'whip'],
  [15.5, [-0.9, -0.72, 2.1], [1.95, -0.98, -1.55], 48],
  [16.2, [-0.7, -0.75, 1.75], [2.0, -0.95, -1.5], 48],
  [17.3, [-0.65, -0.72, 1.65], [2.0, -0.95, -1.5], 48],
  [18.2, [-0.75, -0.72, 1.8], [2.0, -0.95, -1.5], 48],
  [18.55, [2.95, -0.45, 5.4], [2.85, -0.9, -1.1], 46, 'whip'],
  [20.2, [2.8, -0.5, 5.1], [2.8, -0.9, -1.1], 46],
  [20.55, [-5.25, 0.1, 5.2], [-5.15, 0.05, -0.5], 46, 'whip'],
  [21.15, [-3.9, -0.55, 4.0], [-3.55, -0.75, -0.6], 46],
  [21.9, [-3.35, -0.5, 3.1], [-3.35, -0.66, -0.6], 46],
  [22.45, [-3.45, -0.48, 2.0], [-3.5, -0.6, -0.3], 44],
  [24.3, [-3.5, -0.5, 1.8], [-3.5, -0.6, -0.3], 44],
  [24.62, [1.0, -0.7, 4.1], [0.75, -1.0, -1.2], 46, 'whip'],
  [25.35, [-0.35, -0.75, 2.9], [-0.35, -1.05, -2.2], 46],
  [25.85, [-1.2, -0.85, 1.1], [-1.35, -1.1, -3.2], 46],
  [28.4, [-1.05, -0.8, 0.75], [-1.3, -0.98, -3.2], 46],
  [28.75, [0.8, 2.6, 21.0], [0.9, 2.4, -1.0], 48, 'whip'],
  [29.95, [0.8, 2.5, 19.0], [0.9, 2.0, -1.0], 48],
  [30.25, [-0.4, -0.65, 3.9], [0.25, -0.75, -0.9], 48, 'whip'],
  [30.75, [-0.35, -0.7, 3.3], [0.6, -0.12, -0.6], 48],
  [31.6, [-0.25, -0.65, 3.15], [0.62, -0.1, -0.6], 48],
  [32.35, [0.3, 1.8, 6.2], [0.6, 1.3, -1.2], 48],
  [33.3, [1.6, 3.6, 13.0], [1.0, 2.3, -4.0], 50],
  [34.3, [-0.5, 2.8, 13.0], [0.0, 1.3, -3.0], 50],
  [35.0, [-2.0, -0.7, 3.3], [-2.55, -1.15, -1.5], 46],
  [37.1, [-2.15, -0.72, 2.9], [-2.6, -1.1, -1.5], 46],
  [38.55, [-1.9, -0.75, 2.6], [-2.45, -1.0, -1.5], 46],
  [38.85, [-0.8, -0.95, 2.1], [-1.08, -1.12, -1.45], 46, 'whip'],
  [39.95, [-0.85, -0.95, 1.8], [-1.08, -1.1, -1.45], 46],
  [40.25, [-0.45, -0.9, 2.5], [-0.35, -0.88, -1.2], 46, 'whip'],
  [41.4, [-0.4, -0.9, 2.2], [-0.35, -0.86, -1.2], 46],
  [41.95, [-0.7, 0.1, 11.6], [-0.7, 0.0, -1.5], 48],
  [42.85, [-0.7, 0.1, 11.0], [-0.7, 0.0, -1.5], 48],
  [43.2, [0.4, 1.9, 5.2], [0.8, 1.8, -0.6], 46, 'whip'],
  [44.0, [1.0, 1.85, 4.7], [1.4, 1.95, -0.6], 46],
  [44.9, [1.25, 1.95, 4.1], [1.55, 2.05, -0.5], 46],
  [46.2, [1.3, 1.95, 3.85], [1.55, 2.05, -0.5], 46],
];
function lerpK(a, b, k, t) { return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; }
function keysAt(K, t) {
  if (t <= K[0][0]) return K[0];
  for (let i = 0; i < K.length - 1; i++) { const a = K[i], b = K[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u); return lerpK(a, b, k, t); } }
  return K[K.length - 1];
}
function camAt(t) { if (t < T_RW) { const c = teaseCam(teaseT(t)); return [t, [c[1][0] + SX, c[1][1], c[1][2]], [c[2][0] + SX, c[2][1], c[2][2]], c[3]]; } return keysAt(CK, t); }

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe6f6, 90, 420);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.05, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- материалы грунта ----------
  const tSoil = TX.soil(7), tGrass = TX.grass(8), tCon = TX.concrete(3, '#c4c2bc');
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const conM = new THREE.MeshStandardMaterial({ map: tCon.map, vertexColors: true, roughness: 0.92 });
  const grassM = new THREE.MeshStandardMaterial({ map: tGrass.map, roughness: 0.9 });
  const depthCol = (x, y) => { const c = new THREE.Color().lerpColors(new THREE.Color(0xf0d0b0), new THREE.Color(0x8a5a3a), clamp(-y / 6)); if (y < -4.2 && y > -5.0) c.lerp(new THREE.Color(0x8a8278), 0.5); return c; };
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.4, colorFn = depthCol) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = colorFn(x, y - Math.sign(y - (y0 + y1) / 2) * 0.001, z); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g;
  }
  const setBox = (m, x0, x1, y0, y1, z0, z1) => { const ok = x1 - x0 > 0.003 && y1 - y0 > 0.003 && z1 - z0 > 0.003; m.visible = ok; if (!ok) return; m.scale.set(x1 - x0, y1 - y0, z1 - z0); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };

  // ---------- небо / свет ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(STYLE4.skyTop) }, hor: { value: new THREE.Color(STYLE4.skyHor) }, cl: { value: 0.5 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float cl; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<4;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(max(vP.y,0.0)+0.25)*2.0; float f = fbm(q); c = mix(c, mix(hor, vec3(1.0), 0.6), smoothstep(0.5,0.8,f)*smoothstep(0.0,0.3,vP.y)*cl); gl_FragColor = vec4(c,1.0); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat); scene.add(sky);
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x7a6a50, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); scene.add(sun.target); sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 14, bottom: -12, near: 1, far: 80 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); scene.add(fill); scene.add(fill.target);
  const front = new THREE.DirectionalLight(0xfff0e0, 0.0); front.position.set(1, 3, 20); scene.add(front);
  const lampL = new THREE.PointLight(0xffd8a0, 0, 8, 1.2); lampL.position.set(-1.0, -0.15, -1.6); scene.add(lampL);
  const fireL = new THREE.DirectionalLight(0xff9a3a, 0); fireL.position.set(0, 8, -20); scene.add(fireL, fireL.target);

  // ================= ДОМ =================
  const G = new THREE.Group(); scene.add(G);
  { const X0 = -30, X1 = 32, Y0 = -20, ZB = -16; // грунт в разрезе с вырезами
    const xs = [...new Set([X0, X1, ...HOLES.flatMap((h) => h.x)])].sort((a, b) => a - b), ys = [...new Set([Y0, 0, -4.2, -5.0, ...HOLES.flatMap((h) => h.y)])].sort((a, b) => a - b); const geos = [];
    for (let j = 0; j < ys.length - 1; j++) { let run = null; const my = (ys[j] + ys[j + 1]) / 2; const flush = () => { if (run) geos.push(boxGeo(run.x0, run.x1, ys[j], ys[j + 1], ZB, -run.zd)); run = null; };
      for (let i = 0; i < xs.length - 1; i++) { const mx = (xs[i] + xs[i + 1]) / 2; let zd = 0; for (const h of HOLES) if (mx > h.x[0] && mx < h.x[1] && my > h.y[0] && my < h.y[1]) zd = Math.max(zd, h.zd); if (run && run.zd === zd) run.x1 = xs[i + 1]; else { flush(); run = { x0: xs[i], x1: xs[i + 1], zd }; } }
      flush(); }
    const soil = new THREE.Mesh(mergeGeometries(geos), soilM); soil.castShadow = soil.receiveShadow = true; G.add(soil); }
  const ventFill = [0, 1].map(() => { const m = new THREE.Mesh(boxGeo(0, 1, 0, 1, 0, 1, 0.6, () => new THREE.Color(0xe6c4a2)), soilM); m.geometry.translate(-0.5, -0.5, -0.5); m.receiveShadow = true; scene.add(m); return m; }); // земля на месте будущей трубы
  const ventPlug = new THREE.Mesh(boxGeo(B.x0 - B.wall, B.x0, PIPE.y - 0.13, PIPE.y + 0.13, -0.52, 0, 1.6, () => new THREE.Color(0xd8d6d0)), conM); G.add(ventPlug); // бетон на месте канала
  G.add(M.makeConcrete(boxGeo, conM));
  for (const [x0, x1, z0, z1] of [[-40, 40, -60, -4.45], [-40, HOUSE_X[0], -4.45, 0], [HOUSE_X[1], 40, -4.45, 0]]) { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 20, 10); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0.003, (z0 + z1) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3); const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; G.add(m); }
  { const g = new THREE.PlaneGeometry(600, 540, 20, 20); g.rotateX(-Math.PI / 2); g.translate(0, -0.02, -330); const m = new THREE.Mesh(g, grassM); G.add(m); }
  { const r = rng(21); const stoneM = sm(0x9a8f80, { roughness: 0.9 }), rootM = sm(0x6a4428, { roughness: 1 }); const inHole = (x, y, pad = 0.15) => HOLES.some((h) => x > h.x[0] - pad && x < h.x[1] + pad && y > h.y[0] - pad && y < h.y[1] + pad);
    for (let i = 0; i < 240; i++) { const x = -14 + r() * 28, y = -0.45 - Math.pow(r(), 1.2) * 10; if (inHole(x, y)) continue; const s = 0.05 + r() * 0.12; const st = new THREE.Mesh(block(s * 1.3, s, s, s * 0.3), stoneM); st.position.set(x, y, 0); st.rotation.z = r() * 3; st.scale.z = 0.5; G.add(st); }
    for (let i = 0; i < 40; i++) { let x = -14 + r() * 28, y = -0.05; if (x > HOUSE_X[0] - 0.3 && x < HOUSE_X[1] + 0.3) continue; const pts = [V3(x, y, 0.004)]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.3; y -= 0.07 + r() * 0.14; pts.push(V3(x, y, 0.004)); } if (pts.some((p) => inHole(p.x, p.y, 0.05))) continue; const rt = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.01 + r() * 0.01, 5), rootM); rt.scale.z = 0.4; G.add(rt); } }

  // дом над подвалом (комнаты из «Бункера дома») — до взрыва; после — руины
  const home = new THREE.Group(); home.position.y = HY; G.add(home); const house = makeHouse(); home.add(house, makeBedroom(), makeKitchen());
  let roof = null; house.traverse((o) => { if (o.isMesh && o.geometry.type === 'ExtrudeGeometry') roof = o; }); const roofP = roof.position.clone();
  const pl = TX.planks(4); pl.map.repeat.set(1.6, 1.6); const parquet = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.75 }); const cutM = sm(0x8a5a32); const floorG = new THREE.Group(); floorG.position.y = HY; G.add(floorG);
  const floorBox = (x0, x1, z0, z1, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, FL, z1 - z0), [m, m, m, m, cutM, m]); o.position.set((x0 + x1) / 2, FL / 2, (z0 + z1) / 2); o.receiveShadow = true; floorG.add(o); };
  floorBox(-4.55, HT.x0, -4.2, 0, parquet); floorBox(HT.x1, 7.15, -4.2, 0, parquet); floorBox(HT.x0, HT.x1, -4.2, HT.z0, parquet);
  const ruins = M.makeRuins(HOUSE_X); G.add(ruins);
  // люк
  const hatch = makeHatch(); hatch.position.set(HT.x0 + 1.45, HY, 0); scene.add(hatch); const HU = hatch.userData; HU.rug.visible = false;
  { const hz = canvasTex(256, 256, (c) => { c.fillStyle = '#c2ccd8'; c.fillRect(0, 0, 256, 256); c.save(); c.beginPath(); c.rect(0, 0, 256, 256); c.rect(214, 42, -172, 172); c.clip('evenodd'); c.fillStyle = '#ffc91a'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#1d2026'; for (let i = -8; i < 10; i++) { c.beginPath(); c.moveTo(i * 44, 0); c.lineTo(i * 44 + 22, 0); c.lineTo(i * 44 + 278, 256); c.lineTo(i * 44 + 256, 256); c.fill(); } c.restore(); }); // изнанка крышки: сталь с жёлто-чёрной кромкой и штурвал
    const un = new THREE.Mesh(new THREE.PlaneGeometry(HU.lw, HU.ld), new THREE.MeshStandardMaterial({ map: hz, roughness: 0.6, emissive: 0xffffff, emissiveMap: hz, emissiveIntensity: 0.22 })); un.rotation.x = Math.PI / 2; un.position.set(HU.lw / 2, -0.034, 0); HU.lid.add(un); const w = M.metal(0xd8402a, 0.5); w.metalness = 0.2; for (const a of [0, 1]) for (const q of [-1, 1]) box(HU.lid, a ? 0.34 : 0.045, 0.04, a ? 0.045 : 0.34, w, HU.lw / 2 + (a ? 0 : q * 0.15), -0.12, a ? q * 0.15 : 0); box(HU.lid, 0.3, 0.03, 0.04, w, HU.lw / 2, -0.12, 0); box(HU.lid, 0.06, 0.1, 0.06, w, HU.lw / 2, -0.08, 0); }
  const ladder = M.makeLad(HF - B.y0 - 0.05); ladder.position.set(HT.x0 + 0.09, B.y0, -0.5); ladder.rotation.y = Math.PI / 2; scene.add(ladder);
  // двор
  const alive = new THREE.Group(), burnt = new THREE.Group(); G.add(alive, burnt);
  const fence = makeFence(-13, -7.5, 13, -7.5); alive.add(fence); // под землёй прячем: кончики штакетин просвечивают точками сквозь бетон
  for (const [x, z, h, s] of [[-8.7, -3.6, 5.6, 2], [-11.5, -6.5, 6.3, 4], [-9.0, -10.5, 5.5, 6], [-14.0, -2.6, 6.0, 7], [10.4, -3.0, 5.8, 3], [12.5, -6.0, 6.5, 5], [9.6, -10.0, 6.0, 8], [3.0, -11.5, 6.5, 9], [-3.0, -12.0, 6.0, 10], [15.5, -2.8, 5.5, 11]]) { const tr = makeBlockyTree(h, s, 0x3f8a2e); tr.position.set(x, 0, z); alive.add(tr); const b = M.makeBurntTree(h * 0.8, s); b.position.set(x, 0, z); burnt.add(b); }
  for (const [x, z, s, sd] of [[-7.8, -1.7, 0.9, 11], [8.6, -1.4, 1.0, 13], [11.6, -1.2, 0.9, 12]]) { const b = makeBlockyBush(sd, s); b.position.set(x, 0, z); alive.add(b); }
  const clouds = new THREE.Group(); scene.add(clouds); for (let i = 0; i < 9; i++) { const c = M.cloudCube(i + 3, 1.6); c.position.set(-130 + i * 32, 60 + hash(i) * 30, -220 - hash(i * 3) * 60); clouds.add(c); }
  const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
  { const N = 22000; const gr = new THREE.InstancedMesh(bladeG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }), N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(N); let n = 0; const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44];
    for (let i = 0; i < N * 3 && n < N; i++) { const x = -18 + r() * 36, z = -Math.pow(r(), 1.4) * 13; if (z > -0.01 || (x > HOUSE_X[0] - 0.05 && x < HOUSE_X[1] + 0.05 && z > -4.5) || (x > -5.7 && x < -4.5 && z > -1.4) || Math.abs(x - PIPE.x) < 0.16 && z > -0.5) continue;
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5 + (z > -0.15 ? 0.35 : 0), r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, -0.01, z), q, V3(1, (0.1 + r() * 0.16) * 1.1, 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; }
    gr.count = n; gr.receiveShadow = true; alive.add(gr); }

  // подвал: дверь, вентиляция, мешки, кирпичи, хлам, обстановка
  const door = M.makeDoor(); scene.add(door); const DU = door.userData;
  const vent = M.makeVentF(); scene.add(vent); const VU = vent.userData;
  const bags = M.makeBags(); scene.add(bags); const bricks = M.makeBricks(); scene.add(bricks);
  const winGlow = new THREE.MeshBasicMaterial({ color: 0xbfe6ff }); const wg = new THREE.Mesh(new THREE.PlaneGeometry(BW.x1 - BW.x0, BW.y1 - BW.y0), winGlow); wg.position.set((BW.x0 + BW.x1) / 2, (BW.y0 + BW.y1) / 2, B.z - B.wall + 0.02); scene.add(wg);
  const winF = new THREE.Group(); { const m = sm(0xffffff, { roughness: 0.5 }); for (const x of [BW.x0 + 0.03, (BW.x0 + BW.x1) / 2, BW.x1 - 0.03]) box(winF, 0.05, BW.y1 - BW.y0, 0.06, m, x, (BW.y0 + BW.y1) / 2, B.z - 0.35); for (const y of [BW.y0 + 0.025, BW.y1 - 0.025]) box(winF, BW.x1 - BW.x0, 0.05, 0.06, m, (BW.x0 + BW.x1) / 2, y, B.z - 0.35); shadowAll(winF); } scene.add(winF);
  const junk = M.makeJunk(); junk.forEach((j) => scene.add(j));
  const pile = new THREE.Group(); M.makeJunk().forEach((j, i) => { j.position.set(8.3 + (i % 4) * 0.62, i < 4 ? 0 : i < 8 ? 0.42 : 0.84, -0.8 - (i % 3) * 0.5); j.rotation.y = i * 1.3; pile.add(j); }); scene.add(pile);
  const room = M.makeBunkerRoom(); scene.add(room); const lamp = M.makeLampB(); scene.add(lamp);
  // припасы на стеллаже: канистры, консервы, фонарик, радио
  const shX = -1.65, shZ = B.z + 0.32, y1 = B.y0 + 0.145, y2 = B.y0 + 0.805, y3 = B.y0 + 1.425; const items = [];
  const put = (o, x, y, z, t0, s = 1, ry = 0) => { o.scale.setScalar(s); o.position.set(x, y, z); o.rotation.y = ry; o.userData.p0 = o.position.clone(); o.userData.t0 = t0; o.userData.ry = ry; scene.add(o); items.push(o); return o; };
  for (let i = 0; i < 4; i++) put(M.makeCanister(0x2f8ae8, 'ВОДА'), shX - 0.6 + i * 0.4, y1, shZ + 0.03, T_WATER + i * 0.13, 1.05);
  for (let i = 0; i < 9; i++) put(M.makeCan([0xd8302a, 0x2faa5a, 0xffa01f][i % 3], i % 3), shX - 0.62 + (i % 5) * 0.2 + (i > 4 ? 0.1 : 0), y2 + (i > 4 ? 0.2 : 0), shZ + 0.05, T_CANS + i * 0.05, 1.75);
  const torch = put(M.makeFlashlight(), shX + 0.5, y2 + 0.08, shZ + 0.1, T_LIGHT, 2.1, -1.15);
  const radio = put(M.makeRadio(), shX - 0.2, y3, shZ + 0.06, T_RADIO, 1.75);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); beam.geometry.translate(0, -0.75, 0); beam.rotation.z = Math.PI / 2; beam.position.x = 0.13; torch.add(beam); beam.scale.setScalar(1 / 2.1);
  const geiger = new THREE.Group(); box(geiger, 0.17, 0.24, 0.07, sm(0xffc21f), 0, 0, 0, 0.02); box(geiger, 0.12, 0.09, 0.01, new THREE.MeshStandardMaterial({ color: 0x9affb0, emissive: 0x4aff6a, emissiveIntensity: 0.5 }), 0, 0.05, 0.037); shadowAll(geiger); scene.add(geiger);

  // ---------- взрыв, обломки, пепел, пыль ----------
  const mush = M.makeCubeMushroom(); scene.add(mush); const bomb = M.makeBomb(); scene.add(bomb);
  const trail = new THREE.InstancedMesh(block(1, 1, 1, 0.22), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 1, fog: false }), 40); trail.frustumCulled = false; scene.add(trail);
  const street = M.makeStreet(); street.position.x = SX; scene.add(street); const SU = street.userData;
  const car = makeFamilyCar(0xffc21f); const carW = new THREE.Group(); car.rotation.y = -Math.PI / 2; carW.add(car); scene.add(carW);
  car.updateMatrixWorld(true); { const keep = new Set(); car.userData.seats.forEach((q) => q.traverse((o) => keep.add(o))); car.userData.wheelS.traverse((o) => keep.add(o)); const bb = new THREE.Box3(), cc = new THREE.Vector3(); car.traverse((o) => { if (!o.isMesh || keep.has(o)) return; bb.setFromObject(o).getCenter(cc); if (cc.y > 1.22 || o.material === car.userData.mats.glass) o.visible = false; }); } // кабриолет: героя видно и свет на лице
  const sClouds = new THREE.Group(); scene.add(sClouds); for (let i = 0; i < 7; i++) { const c = M.cloudCube(i + 30, 0.45 + hash(i) * 0.45); const a = i * 0.9 + 0.4; c.position.set(SX + HX + Math.cos(a) * (13 + hash(i * 5) * 15), 70 + hash(i * 3) * 45, HZ - 6 + Math.sin(a) * (13 + hash(i * 7) * 14)); sClouds.add(c); } for (let i = 0; i < 7; i++) { const c = M.cloudCube(i + 60, 1.5); c.position.set(SX - 100 + i * 34, 66 + hash(i) * 26, -230 - hash(i * 3) * 40); sClouds.add(c); }
  const NDEB = 420; const debris = new THREE.InstancedMesh(block(0.3, 0.3, 0.3, 0.04), sm(0xffffff, { roughness: 0.9 }), NDEB); debris.castShadow = true; debris.frustumCulled = false; { const c = new THREE.Color(), cs = [0xc25a3a, 0xe8d6b8, 0xb04a32, 0x8ec0e6, 0x8a5a32, 0x4a4440]; for (let i = 0; i < NDEB; i++) debris.setColorAt(i, c.setHex(cs[i % 6])); } scene.add(debris);
  const dustPuffs = new THREE.InstancedMesh(block(1, 1, 1, 0.24), sm(0xb09a80, { roughness: 1 }), 90); dustPuffs.frustumCulled = false; scene.add(dustPuffs);
  const NASH = 900; const ash = new THREE.InstancedMesh(block(0.05, 0.05, 0.05, 0.01), new THREE.MeshStandardMaterial({ color: 0xcfcac0, emissive: 0x8a857c, emissiveIntensity: 0.4, roughness: 1 }), NASH); ash.frustumCulled = false; scene.add(ash);
  const NR = 260; const rad = new THREE.InstancedMesh(block(0.05, 0.05, 0.05, 0.012), new THREE.MeshStandardMaterial({ color: 0x9aff3a, emissive: 0x6aff1a, emissiveIntensity: 0.9, roughness: 0.6 }), NR); rad.frustumCulled = false; scene.add(rad);
  const air = new THREE.InstancedMesh(block(0.035, 0.035, 0.035, 0.01), new THREE.MeshStandardMaterial({ color: 0x9ae8ff, emissive: 0x5ad0ff, emissiveIntensity: 0.8 }), 60); air.frustumCulled = false; scene.add(air);
  const ashM = sm(0xaaa49a, { roughness: 1 }); const ashBox = [[-400, HOUSE_X[0], -600, 0], [HOUSE_X[1], 400, -600, 0], [HOUSE_X[0], HOUSE_X[1], -600, -4.45], [HOUSE_X[0], HT.x0 - 0.12, -4.2, 0], [HT.x1 + 0.12, HOUSE_X[1], -4.2, 0], [HT.x0 - 0.12, HT.x1 + 0.12, -4.2, HT.z0 - 0.1]].map((d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), ashM); m.receiveShadow = true; m.userData.d = d; scene.add(m); return m; });
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.1, 0.16), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 120); confetti.frustumCulled = false; { const c = new THREE.Color(), cc = [0xffd21f, 0xe8302a, 0x3a8ae8, 0x3ac86a, 0xff7ad8]; for (let i = 0; i < 120; i++) confetti.setColorAt(i, c.setHex(cc[i % 5])); } scene.add(confetti);

  // ---------- герой (персонаж с картинки) ----------
  const hero = new BlockyChar({ eyeStyle: 'square', top: 'tee', neck: 0.015, coat: '#1d9e94', cuff: '#1d9e94', pants: '#2c4a78', shoes: '#4a4f58', sole: '#2a2c30', hair: '#7a4520', hairStyle: 'slab', browColor: '#5a3418', eyeColor: '#2f9a3c', skin: '#f2c49b' });
  hero.group.scale.setScalar(0.74); scene.add(hero.group); hero.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const holdIn = (obj, i, rx = -Math.PI / 2, s = 1.3) => { hero.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, 0.0); obj.scale.setScalar(s); obj.visible = false; return obj; };
  const drill = holdIn(M.makeDrill(), 0, Math.PI / 2), foamGun = holdIn(M.makeFoamGun(), 0, Math.PI / 2), trowel = holdIn(M.makeTrowel(), 0, Math.PI / 2);
  const bagH = holdIn(M.makeBag(M.bagMat()), 0, 0, 1.3); bagH.position.set(0.3, -0.05, 0.16);
  const canH = [0, 1].map((i) => { const c = holdIn(M.makeCanister(0x2f8ae8, 'ВОДА'), i, 0, 1.25); c.position.set(0.02, -0.66, 0.02); return c; });
  const canE = holdIn(M.makeCan(0xd8302a, 0), 0, 0, 2.0); canE.position.set(0, -0.12, 0.1);
  const signB = M.makeSign(); signB.position.set(0, 2.34, 0.16); hero.group.add(signB); const HELD = [drill, foamGun, trowel, bagH, ...canH, canE, signB];

  // ---------- пост-обработка ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); composer.addPass(new ShaderPass(ClampShader)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.16, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new AtomHUD(renderer, W, Hh, DURATION);
  applyStyle4({ scene, renderer, composer, grade, bloom, W, H: Hh, hud, skipCubify: [mush, hero.group, sky, vent] });
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler();
  const inst = (im, i, x, y, z, rx, ry, rz, s, sy = s, sz = s) => { m4.compose(tmp.set(x, y, z), qq.setFromEuler(eu.set(rx, ry, rz)), tmp2.set(Math.max(1e-4, s), Math.max(1e-4, sy), Math.max(1e-4, sz))); im.setMatrixAt(i, m4); };

  // ---------- позы ----------
  const place = (x, y, z, ry) => { hero.group.position.set(x, y, z); hero.group.rotation.set(0, ry, 0); };
  const SIT = { legR: [1.5, 0.1], legL: [1.5, 0.1], kneeR: 1.5, kneeL: 1.5 };
  const UP = { armR: [2.75, -0.42, 0], armL: [2.75, -0.42, 0], elbowR: 0.25, elbowL: 0.25 };
  const RUN = (ts, sp = 15) => walkPose(ts * sp, 0.75, 1);
  const goto = (A, C, t0, t1, ts, sp = 10, amp = 0.5) => { const u = smooth(seg(ts, t0, t1)); const p = A.clone().lerp(C, u); return { p, ry: Math.atan2(C.x - A.x, C.z - A.z), mv: ts > t0 && ts < t1, pose: walkPose(ts * sp, amp) }; };
  const talk = (ts) => (Math.sin(ts * 19) > -0.1 ? 'open' : 'smile');

  function heroUpdate(t, ts, tz) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; for (const o of HELD) o.visible = false; geiger.visible = false;
    if (TEASE(t)) {
      if (tz < 1.98) { // стоит на тротуаре, оборачивается на свист, кричит в камеру
        const turn = smooth(seg(tz, 1.12, 1.28)) * (1 - smooth(seg(tz, 1.5, 1.62))); place(SX + HX, 0.07, HZ, 0.12 - turn * 0.9);
        p = { armR: [0.15, 0.12, 0], armL: [0.15, 0.12, 0], head: [-0.12 - turn * 0.2, -turn * 0.95, 0.05], spine: [0, -turn * 0.35, 0] }; f = { eyes: 'half', mouth: 'open', brow: 'flat' };
        if (tz > 1.12) f = { eyes: 'wide', mouth: 'o', brow: 'up' };
        if (tz > 1.56) { const sh = Math.sin(tz * 70) * 0.025; p = { armR: [2.2, 0.75, 0], elbowR: 1.75, armL: [2.2, 0.75, 0], elbowL: 1.75, head: [-0.1, sh, 0.04], spine: [-0.06, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; hero.group.position.y += Math.max(0, Math.sin((tz - 1.56) * 14)) * 0.05; }
      } else { // за рулём
        const j = Math.sin(tz * 38) * 0.04, back = smooth(seg(tz, 3.98, 4.12)) * (1 - smooth(seg(tz, 4.42, 4.55)));
        carW.updateMatrixWorld(true); hero.group.position.copy(car.localToWorld(V3(0.17, -0.02, -0.42))); carW.getWorldQuaternion(hero.group.quaternion);
        p = { ...SIT, kneeR: 1.0, kneeL: 1.0, armR: [1.25 + j, 0.05, 0.12], elbowR: 0.35, armL: [1.25 - j, 0.05, 0.12], elbowL: 0.35, spine: [0.02, 0, 0], head: [0, Math.sin(tz * 9) * 0.12, 0] }; f = { eyes: 'wide', mouth: 'grin', brow: 'angry' };
        if (tz > 3.3) { p.spine = [0.12 * (1 - seg(tz, 3.3, 3.6)), 0, 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
        if (back > 0) p.head = [0, back * 1.9, 0]; if (tz > 4.4) { p = { ...p, armR: [2.3, 0.4, 0], elbowR: 1.6, armL: [2.3, 0.4, 0], elbowL: 1.6 }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; }
      }
      hero.pose(p); hero.setFace(f); return;
    }
    const HC = V3((HT.x0 + HT.x1) / 2 + 0.06, 0, -0.5);
    if (ts < 5.46) { place(1.55, HF, -0.62, -1.0); const k = smooth(seg(ts, 5.2, 5.32)); p = { spine: [0.35 * (1 - k), 0, 0], armR: [1.3 - 0.9 * k, 0.2, 0], armL: [1.3 - 0.9 * k, 0.2, 0], legR: [0.2, 0.05], kneeR: 0.4, kneeL: 0.4, legL: [0.2, 0.05], hipY: -0.05, head: [0.25, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'worried' }; }
    else if (ts < 5.7) { const u = seg(ts, 5.46, 5.7); place(lerp(1.55, HC.x, smooth(u)), HF + Math.sin(u * Math.PI) * 0.35, lerp(-0.62, HC.z, u), lerp(-1.0, 0, u)); p = { ...UP, armR: [2.4, -0.5, 0], armL: [2.4, -0.5, 0], legR: [0.7, 0.05], kneeR: 1.0, legL: [0.2, 0.05], kneeL: 0.6 }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
    else if (ts < 6.12) { const u = seg(ts, 5.7, 6.12); place(HC.x, lerp(HF, B.y0, u * u), HC.z, 0); p = { ...UP, legR: [0.3, 0.1], legL: [0.3, 0.1], kneeR: 0.4, kneeL: 0.4 }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
    else if (ts < 7.95) { const sq = Math.max(0, 1 - (ts - 6.12) / 0.22); place(HC.x, B.y0, HC.z, -0.15); p = { hipY: -0.28 * sq, kneeR: 0.8 * sq, kneeL: 0.8 * sq, legR: [0.4 * sq, 0.1], legL: [0.4 * sq, 0.1], head: [0, Math.sin((ts - 6.2) * 6) * 0.5 * (1 - sq), 0], armR: [0.2, 0.55, 0], elbowR: 1.5, armL: [0.2, 0.55, 0], elbowL: 1.5 }; f = { eyes: 'open', mouth: 'flat', brow: 'worried' };
      if (ts > 6.9) { const k = Math.abs(Math.sin((ts - 6.9) * 7)); p = { armR: [1.5 + 0.5 * k, 0.3, 0], elbowR: 1.8, armL: [0.2, 0.55, 0], elbowL: 1.5 }; f = { eyes: 'happy', mouth: 'grin', brow: 'angry' }; } }
    else if (ts < 9.25) { // швыряет хлам в люк
      const ph = ((ts - T_JUNK) / 0.2) % 2, s = Math.sin((ts - T_JUNK) * Math.PI / 0.2 * 0.5) ** 2; place(1.1 + (ph > 1 ? 0.1 : 0), B.y0, -2.65, -0.45 + Math.sin(ts * 9) * 0.3); p = { armR: [0.6 + 2.0 * s, 0.2 - 0.5 * s, 0], elbowR: 0.5, armL: [0.6 + 2.0 * s, 0.2 - 0.5 * s, 0], elbowL: 0.5, spine: [0.35 - 0.5 * s, 0, 0], kneeR: 0.4 * (1 - s), kneeL: 0.4 * (1 - s), legR: [0.2 * (1 - s), 0.08], legL: [0.2 * (1 - s), 0.08], hipY: -0.05 * (1 - s) }; f = { eyes: 'wide', mouth: 'grin', brow: 'angry' }; }
    else if (ts < 10.88) { // мешки снаружи
      const c = ((ts - T_BAGS + 0.02) / 0.19) % 1; const s = 0.5 - 0.5 * Math.cos(c * 6.28); place(-6.45, 0, -0.72, Math.PI / 2 - 0.45); bagH.visible = c < 0.5; p = { spine: [0.15 + 0.3 * s, 0, 0], armR: [0.9 + 0.5 * s, 0.05, 0.15], elbowR: 0.6 - 0.4 * s, armL: [0.9 + 0.5 * s, 0.05, 0.15], elbowL: 0.6 - 0.4 * s, kneeR: 0.3 * s, kneeL: 0.3 * s, legR: [0.15 * s, 0.08], legL: [0.15 * s, 0.08], hipY: -0.03 * s }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    else if (ts < 11.72) { trowel.visible = true; const w = Math.sin(ts * 20); place(-0.78, B.y0, -2.95, -2.0); p = { armR: [2.2 + 0.2 * w, 0.15, 0], elbowR: 0.35, armL: [1.9 - 0.15 * w, 0.05, 0], elbowL: 0.4, head: [-0.25, 0.65, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    else if (ts < T_DOOR) { // толщина стены: стучит кулаком, потом «класс»
      place(-3.25, B.y0, -0.75, -0.75); const k = Math.max(0, Math.sin((ts - 11.9) * 14)); p = { armR: [1.45, 0.25, 0], elbowR: 0.9 - 0.6 * k, armL: [0.2, 0.55, 0], elbowL: 1.5, head: [0, 0.1, 0] }; f = { eyes: 'half', mouth: 'smile', brow: 'up' };
      if (ts > 12.6) { const j = Math.sin(ts * 9) * 0.06; place(-3.25, B.y0, -0.75, -0.2); p = { armR: [1.5 + j, 0.2, 0], elbowR: 1.5, armL: [0.2, 0.55, 0], elbowL: 1.5, head: [0, 0, 0.08] }; f = { eyes: 'open', mouth: talk(ts), brow: 'up' }; } }
    else if (ts < T_FOAM - 0.1) { drill.visible = true; const w = Math.sin(ts * 60) * 0.02; place(1.5, B.y0, -2.15, 0.78); p = { armR: [1.5 + w, 0.05, 0], elbowR: 0.15, armL: [1.2, 0.1, 0.3], elbowL: 0.6, head: [0, 0.15, 0], spine: [0.08, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; if (ts < 14.35) f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
    else if (ts < T_DUST) { // пена и резина: рука следует за точкой на контуре
      const foamOn = ts < T_RUB - 0.05; foamGun.visible = foamOn; const q = DU.at(foamOn ? seg(ts, T_FOAM, T_RUB - 0.1) : seg(ts, T_RUB, T_DUST - 0.1)); place(1.5, B.y0, -2.15, 0.78); const up = clamp((q.y - 1.0) / 1.0, -1, 1); p = { armR: [1.42 + up * 0.38, 0.05 + q.x * 0.15, 0], elbowR: 0.15, armL: [0.9 + up * 0.3, 0.2, 0.2], elbowL: 0.8, spine: [0.1 - up * 0.1, 0, 0], head: [-up * 0.25, 0.1, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    else if (ts < T_VENT) { place(1.62, B.y0, -0.95, 0.15); p = { armR: [0.95, -0.15, 0.55], elbowR: 1.55, armL: [0.95, -0.15, 0.55], elbowL: 1.5, spine: [-0.05, 0, 0], head: [0, Math.sin(ts * 2.4) * 0.15 + 0.15, 0] }; f = { eyes: 'half', mouth: 'smile', brow: 'up' }; if (ts > 19.3) f = { eyes: 'happy', mouth: 'grin' }; }
    else if (ts < 24.35) { place(-2.55, B.y0, -0.95, -1.35); const w = Math.sin(ts * 12) * (ts < 21.9 ? 1 : 0.2); p = { armR: [1.85, 0.05, 0.1 * w], elbowR: 0.3, armL: [1.7, 0.0, 0], elbowL: 0.4, head: [-0.1, 0.45, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    else if (ts < 25.75) { const A = V3(0.95, B.y0, -0.65), C = V3(-0.35, B.y0, -2.55); const w = goto(A, C, 24.45, 25.6, ts, 11, 0.45); place(w.p.x, B.y0, w.p.z, w.mv ? w.ry * 0.55 : -0.6); p = { ...w.pose, armR: [0.1, 0.22, 0], armL: [0.1, 0.22, 0], elbowR: 0.05, elbowL: 0.05, spine: [0.12, Math.sin(ts * 11) * 0.08, 0] }; canH.forEach((c) => (c.visible = true)); f = { eyes: 'squeeze', mouth: 'flat', brow: 'angry' }; }
    else if (ts < 28.62) { place(-0.42, B.y0, -2.75, -0.75); const c = [T_WATER, T_CANS, T_LIGHT, T_RADIO].map((x) => Math.exp(-Math.pow((ts - x - 0.08) / 0.13, 2))).reduce((a, b) => a + b, 0); p = { armR: [0.7 + 1.0 * c, 0.1, 0], elbowR: 0.9 - 0.6 * c, armL: [0.2, 0.5, 0], elbowL: 1.4, head: [0, 0.2, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'up' };
      if (ts > 28.0) { place(-0.42, B.y0, -2.75, -0.1); const b = Math.sin(ts * 10); p = { armR: [0.6 + 0.3 * b, 0.2, 0], elbowR: 1.3, armL: [0.6 - 0.3 * b, 0.2, 0], elbowL: 1.3, spine: [0, 0, 0.06 * b], head: [0, 0, 0.12 * b] }; f = { eyes: 'happy', mouth: 'smile' }; } }
    else if (ts < T_LUK) { place(-0.3, B.y0, -1.3, 0.1); const k = smooth(seg(ts, 28.95, 29.15)); const sh = Math.sin(ts * 55) * 0.03 * k; p = mixPose({ head: [-0.3, 0, 0] }, { legR: [0.15, 0.1], legL: [1.2, 0.1], kneeR: 1.95, kneeL: 1.45, hipY: -0.5, spine: [0.12, sh, 0], armR: [2.2, 0.75, 0], elbowR: 1.75, armL: [2.2, 0.75, 0], elbowL: 1.75, head: [-0.1, sh, 0] }, k); f = { eyes: k > 0.4 ? 'squeeze' : 'wide', mouth: k > 0.4 ? 'wavy' : 'o', brow: 'worried' }; }
    else if (ts < 32.3) { // рука тянется к люку — нельзя
      const u = smooth(seg(ts, T_LUK, 30.7)); const k = smooth(seg(ts, 31.02, 31.18)); const y = lerp(B.y0, B.y0 + 0.42, u) - 0.1 * k; place(HC.x + 0.02, y, -0.52, -0.55 + 0.35 * k); const c = Math.sin(ts * 14) * (1 - u); const shk = Math.sin((ts - 31.1) * 16) * 0.45 * k * (1 - seg(ts, 31.9, 32.1));
      p = mixPose({ armR: [2.8, 0.15, 0], elbowR: 0.25 + 0.3 * Math.max(0, c), armL: [1.5, 0.3, 0], elbowL: 0.7, legR: [0.55, 0.05], kneeR: 0.95, legL: [0.15, 0.05], kneeL: 0.3, head: [-0.45, 0, 0] }, { armR: [1.2, 0.3, 0.3], elbowR: 1.9, armL: [1.2, 0.3, 0.3], elbowL: 1.9, legR: [0.45, 0.05], kneeR: 0.8, legL: [0.15, 0.05], kneeL: 0.3, head: [0, shk, 0] }, k); f = k > 0.5 ? { eyes: 'wide', mouth: 'wavy', brow: 'worried' } : { eyes: 'open', mouth: 'o', brow: 'up' }; }
    else if (ts < T_SIG) { // двое суток на кровати
      place(-2.9, B.y0 - 0.32, -1.3, 0.95); const s = { ...SIT, legR: [1.5, 0.12], legL: [1.5, 0.12], kneeR: 1.35, kneeL: 1.35 }; p = { ...s, armR: [0.75, -0.1, 0.2], elbowR: 0.9, armL: [0.75, -0.1, 0.2], elbowL: 0.9, spine: [0.15, 0, 0], head: [0.05, Math.sin(ts * 2) * 0.3, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'worried' };
      if (ts > 35.55 && ts < 36.2) { canE.visible = true; const c = Math.sin(ts * 14); p = { ...s, armR: [1.05 + 0.1 * c, 0.0, 0.3], elbowR: 1.7, armL: [0.7, -0.1, 0.2], elbowL: 0.9 }; f = { eyes: 'happy', mouth: c > 0 ? 'open' : 'smile' }; }
      else if (ts >= 36.2 && ts < 36.95) { p = { ...s, spine: [-0.25, 0, 0.12], head: [0.3 + Math.sin(ts * 5) * 0.05, 0, 0.3], armR: [0.4, 0, 0.2], armL: [0.4, 0, 0.2] }; f = { eyes: 'closed', mouth: 'o' }; }
      else if (ts >= 36.95) { geiger.visible = true; const k = seg(ts, T_DROP, 38.5); p = { ...s, armR: [0.62, 0.0, 0.25], elbowR: 1.2, armL: [0.7, -0.1, 0.2], elbowL: 0.9, head: [0.3, -0.1, 0] }; f = k < 0.45 ? { eyes: 'wide', mouth: 'flat', brow: 'worried' } : { eyes: k > 0.9 ? 'happy' : 'open', mouth: 'grin', brow: 'up' }; } }
    else if (ts < T_WIN) { place(-0.62, B.y0, -1.6, -1.0); const k = smooth(seg(ts, 39.3, 39.45)); p = mixPose({ legR: [0.15, 0.1], legL: [1.2, 0.1], kneeR: 1.95, kneeL: 1.45, hipY: -0.5, spine: [0.25, 0, 0], armR: [1.0, 0.2, 0], elbowR: 0.6, armL: [1.6, 0.4, 0], elbowL: 2.2, head: [0.1, 0.35, 0.2] }, { legR: [0.15, 0.1], legL: [1.2, 0.1], kneeR: 1.95, kneeL: 1.45, hipY: -0.5, ...UP, head: [-0.1, 0.5, 0] }, k); f = k > 0.5 ? { eyes: 'happy', mouth: 'grin' } : { eyes: 'open', mouth: 'o', brow: 'up' }; }
    else if (ts < T_OUT) { const j = Math.abs(Math.sin((ts - T_WIN) * 6.5)); place(-0.35, B.y0 + j * 0.16, -1.2, Math.sin(ts * 3) * 0.2); p = { ...UP, legR: [0.25 * j, 0.1], legL: [0.25 * j, 0.1], kneeR: 0.5 * j, kneeL: 0.5 * j, head: [-0.12, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; if (ts > 41.6) { place(-0.35, B.y0, -1.2, 0.1); p = { armR: [2.75, -0.5, 0], elbowR: 0.4 + 0.4 * Math.sin(ts * 12), armL: [0.2, 0.55, 0], elbowL: 1.5 }; } }
    else { // выскакивает из люка: руины, ясное небо
      const u = seg(ts, 43.12, 43.5); const y = u < 1 ? lerp(-0.7, HF + 0.02, easeOutBack(u, 1.6)) : HF + 0.02; const land = smooth(seg(ts, 43.45, 43.75)); place(lerp(HC.x, 1.62, land), y + Math.sin(land * Math.PI) * 0.3, -0.5, 0.0); p = { ...UP, head: [-0.12, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' };
      if (ts > 43.5) { const j = Math.abs(Math.sin((ts - 43.5) * 7)) * (1 - seg(ts, 43.95, 44.1)); hero.group.position.y += j * 0.12; }
      if (ts > T_SUB - 0.06) { signB.visible = true; const k = easeOutBack(seg(ts, T_SUB - 0.06, T_SUB + 0.2), 1.8); const j = Math.sin((ts - T_SUB) * 7); signB.scale.setScalar(Math.max(0.01, 1.55 * k)); signB.rotation.set(0, 0, j * 0.05); hero.group.position.y = HF + 0.02 + Math.abs(j) * 0.04; p = { armR: [2.95, -0.22, 0], armL: [2.95, -0.22, 0], elbowR: 0.12, elbowL: 0.12, head: [0, 0, j * 0.07] }; f = { eyes: ts % 1.1 > 0.95 ? 'closed' : 'open', mouth: 'grin', brow: 'up' }; } }
    hero.pose(p); hero.setFace(f);
  }

  // ---------- небо по времени ----------
  const C = (h) => new THREE.Color(h); const SKY = { day: [C(STYLE4.skyTop), C(STYLE4.skyHor)], fire: [C(0x6a4a5a), C(0xffa04a)], ash: [C(0x4a4640), C(0xa8987e)], night: [C(0x1c1e2a), C(0x4a4844)] };
  const skyT = new THREE.Color(), skyH = new THREE.Color(); const mixSky = (a, b, k) => { skyT.lerpColors(a[0], b[0], k); skyH.lerpColors(a[1], b[1], k); };

  return {
    render(t) {
      const tease = TEASE(t), tz = teaseT(t), ts = DBT || t; const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(Math.max(0, t - 1 / 30)); const under = !tease && cp1[1] < 0.3;
      street.visible = carW.visible = sClouds.visible = tease; G.visible = clouds.visible = !tease; for (const o of [door, vent, bags, bricks, winF, wg, hatch, ladder, room, lamp]) o.visible = !tease;
      const boom = !tease && ts > T_HIT, after = boom, clear = tease ? 0 : smooth(seg(ts, 41.0, 42.0));
      // ---- небо и свет ----
      let glow = 0; if (tease) { const k = smooth(seg(tz, T_BANG, T_BANG + 0.25)); mixSky(SKY.day, SKY.fire, k); glow = k; }
      else if (ts < T_BOOM) mixSky(SKY.day, SKY.day, 0); else if (ts < 32) { const k = smooth(seg(ts, T_BOOM, T_BOOM + 0.25)); mixSky(SKY.day, SKY.fire, k); glow = k * (1 - smooth(seg(ts, 30.0, 31.5))); if (ts > 30.3) mixSky(SKY.fire, SKY.ash, smooth(seg(ts, 30.3, 31.8))); }
      else mixSky(SKY.ash, SKY.day, clear);
      skyMat.uniforms.top.value.copy(skyT); skyMat.uniforms.hor.value.copy(skyH); scene.fog.color.copy(skyH); skyMat.uniforms.cl.value = 0.55;
      const dim = after ? 1 - clear : 0; const inK = under ? 1 : 0; const bright = tease ? 1 : smooth(seg(ts, 13.7, 14.0)) * 0 + (ts > 24.4 ? 1 : 0.6);
      sun.intensity = 2.5 - 1.7 * dim; hemi.intensity = 1.15 - 0.35 * dim; fill.intensity = 0.55; front.intensity = under ? 1.25 : dim * 0.35; fireL.intensity = glow * 2.2;
      const sx = tease ? SX + (tz < 1.95 ? HX : 0) : 0, sz = tease ? (tz < 1.95 ? HZ : -4) : -2; sun.position.set(sx - 9, 18, sz + 17); sun.target.position.set(sx, tease ? 0 : -1, sz); fill.position.set(sx + 6, 3, sz + 22); fill.target.position.set(sx, 0, sz); fireL.position.set(sx, 14, -40); fireL.target.position.set(sx, 0, 0);
      const flick = boom && ts < 31.2 ? 0.55 + 0.45 * Math.sign(Math.sin(ts * 41) + 0.35) : 1; lampL.intensity = tease ? 0 : (2.2 + 1.8 * (bright - 0.6) / 0.4) * flick; lamp.rotation.z = boom ? Math.sin((ts - T_HIT) * 7) * 0.7 * Math.exp(-(ts - T_HIT) * 0.7) : 0;

      // ---- бомба, след, гриб ----
      { let P = null, dir = null, sc = 1; if (tease) { if (tz < 0.86) { P = bombA(tz); dir = V3(0, -1, 0); } else if (tz < T_BANG) { P = bombB(tz); dir = bombB(tz + 0.02).sub(P).normalize(); sc = lerp(4.6, 6.5, seg(tz, 1, 3.9)); } if (P) P.x += SX; }
        else if (ts > 28.4 && ts < T_BOOM) { const u = seg(ts, 28.4, T_BOOM); P = V3(lerp(6, -3, u), lerp(60, 3, u), -120); dir = V3(-0.15, -1, 0).normalize(); sc = 3.2; }
        bomb.visible = !!P; let n = 0; if (P) { bomb.position.copy(P); bomb.scale.setScalar(sc); bomb.quaternion.setFromUnitVectors(V3(0, -1, 0), dir); bomb.rotateY(tz * 1.6);
          for (let i = 0; i < 40; i++) { const u = ((tz || ts) * 2.2 + i / 40) % 1; const d = 1.7 + u * (tease && tz < 0.86 ? 13 : 17); const s = sc * (0.22 + u * 0.75) * Math.sin(Math.PI * Math.min(1, u * 1.06 + 0.04)) ; inst(trail, n++, P.x - dir.x * d * sc + (hash(i) - 0.5) * u * 1.3 * sc, P.y - dir.y * d * sc, P.z - dir.z * d * sc + (hash(i * 3) - 0.5) * u * 1.3 * sc, i, i * 2 + ts, 0, s); } }
        trail.count = n; trail.visible = n > 0 && !(tease && tz < 0.3 && false); trail.instanceMatrix.needsUpdate = true;
        if (tease) { mush.position.set(SX + BLAST.x, 0, BLAST.z); mush.scale.setScalar(2.3); mush.userData.update((tz - T_BANG) * 3.2, tz, 0); }
        else { const a = ts - T_BOOM; mush.position.set(-4, -2, -150); mush.scale.setScalar(2.1); mush.userData.update(ts < 32.1 ? a * 2.6 : -1, ts, 0); if (a < 0 || ts >= 32.1) mush.visible = false; } }

      // ---- улица ----
      if (tease) { const dz = trafficDz(tz); const brake = tz > 2.95 && tz < 3.5 ? Math.sin(seg(tz, 2.95, 3.5) * Math.PI) * 0.03 : 0;
        const fly = (o, x, z, ph, big) => { const u = tz - wave(z) - ph * 0.05; if (u <= 0) { o.position.set(SX + x, 0, z); o.rotation.set(brake, 0, 0); return; } const vy = 7 + ph * 5, vz = big ? 9 : 15 + ph * 10; o.position.set(SX + x + (ph - 0.5) * 7 * u * (x === 0 ? 0.5 : 1) + x * 0.5 * u, Math.max(0, vy * u - 7 * u * u), z + vz * u); o.rotation.set(u * (2.2 + ph * 3), u * (ph - 0.5) * 4, u * (ph - 0.5) * 7); };
        for (const c of SU.cars) { const d = c.userData; fly(c, d.x, d.z + dz, d.ph); c.position.x -= SX; } fly(carW, 0, dz, 0.12, true); SU.far.position.z = dz; SU.far.visible = tz < 4.33; car.userData.wheels.forEach((w) => (w.rotation.z = -dz / 0.37)); car.userData.wheelS.rotation.y = Math.sin(tz * 12) * 0.25 * (tz < 3.3 ? 1 : 0.2);
        for (const [i, b] of SU.city.entries()) { const u = tz - 4.08 - hash(i) * 0.12; b.rotation.x = u > 0 ? Math.min(1.35, u * u * 9) : 0; } }
      heroUpdate(t, ts, tz);

      // ---- дом до и после ----
      const uH = ts - T_HIT; home.visible = !tease && uH < 0.12; ruins.visible = !tease && uH >= 0.12; alive.visible = uH < 0.1; burnt.visible = uH >= 0.1; clouds.visible = !tease && (ts < T_HIT || clear > 0.5); ruins.userData.cap.visible = ts > 32.0; pile.visible = !tease && ts > 9.2 && uH < 0.1;
      roof.position.copy(roofP); roof.rotation.set(0, 0, 0); if (uH > 0) { roof.position.y += uH * 14; roof.position.z += uH * 10; roof.rotation.x = uH * 2; }
      { const on = uH > 0 && ts < 30.12 && !tease; debris.visible = on; if (on) { for (let i = 0; i < NDEB; i++) { const wall = i % 3; const x0 = wall === 0 ? lerp(-4.4, 7, hash(i)) : wall === 1 ? (hash(i) > 0.5 ? -4.4 : 7) : lerp(-5, 7.5, hash(i)), y0 = wall === 2 ? HY + 3 + hash(i * 3) * 1.8 : HY + hash(i * 3) * 2.9, z0 = wall === 0 ? -4.2 : -hash(i * 5) * 4.2; const u = uH; const vx = (hash(i * 7) - 0.4) * 10, vy = 2 + hash(i * 11) * 9, vz = 3 + hash(i * 13) * 9; const y = y0 + vy * u - 7 * u * u; const s = y < 0.1 && y0 + vy * u - 7 * u * u < -0.5 ? 0 : 0.6 + hash(i * 17) * 1.5; inst(debris, i, x0 + vx * u, y, z0 + vz * u, u * 6 * hash(i), u * 5, i, s, s * (0.4 + hash(i * 19)), s); } debris.instanceMatrix.needsUpdate = true; } }
      { const u = uH + 0.12; const on = !tease && u > 0 && u < 1.5; dustPuffs.visible = on; if (on) { for (let i = 0; i < 90; i++) { const x = -15 + hash(i) * 32; const k = seg(u, 0, 0.5); const s = (1.0 + hash(i * 3) * 2.2) * Math.sin(Math.PI * clamp(u / 1.45)) ** 0.6; inst(dustPuffs, i, x + (hash(i * 7) - 0.5) * 2 * u, 0.3 + hash(i * 5) * 3.4 * k + u * 1.2, lerp(-26, -5.5 + hash(i * 11) * 1.5, easeOut(k)), i + u, i * 2, 0, s); } dustPuffs.instanceMatrix.needsUpdate = true; } }
      // ---- пепел: слой и хлопья ----
      { const k = tease ? 0 : smooth(seg(ts, 31.6, 34.6)); for (const [i, m] of ashBox.entries()) { const [x0, x1, z0, z1] = m.userData.d; const y0 = i < 3 ? -0.01 : HF - 0.005; setBox(m, x0, x1, y0, y0 + 0.01 + (after ? 0.012 + (i < 3 ? 0.13 : 0.06) * k : 0), z0, i < 3 && i !== 2 ? z1 + 0.004 : z1); if (tease || !after) m.visible = false; }
        const on = !tease && ts > 31.2 && ts < 42.2; ash.visible = on; if (on) { for (let i = 0; i < NASH; i++) { const u = (ts * (0.10 + hash(i * 3) * 0.07) + hash(i)) % 1; const x = -11 + hash(i * 7) * 24, z = 3.0 - hash(i * 11) * 15; const inside = x > HOUSE_X[0] && x < HOUSE_X[1] && z > -4.4; const yb = z > 0 ? -6 : inside ? HF : 0.05; const y = lerp(11, yb, u); const s = (0.9 + hash(i * 13) * 1.5) * (z > 0 && y < 0.6 ? 0 : 1) * smooth(seg(ts, 31.2, 32.2)) * (1 - clear); inst(ash, i, x + Math.sin(ts * 1.3 + i) * 0.35, y, z, ts + i, i, ts * 0.7, s); } ash.instanceMatrix.needsUpdate = true; } }

      // ---- люк ----
      if (!tease) { let open = 0; if (ts < 9.4) open = easeOutBack(seg(ts, 5.18, 5.36), 1.3); else if (ts < 13.7) open = 1; else if (ts > 24.3 && ts < 26) open = 1; else if (ts > 43.0) open = easeOutBack(seg(ts, 43.02, 43.2), 1.6); if (ts > 30.7 && ts < 31.05) open = 0.03 * Math.max(0, Math.sin((ts - 30.7) * 30));
        HU.piv.rotation.z = open * 1.75; HU.led.material.color.setHex(open > 0.05 ? 0x3aff5a : 0xff2a2a); HU.led.material.emissive.copy(HU.led.material.color); }
      ladder.visible = !tease && (ts < 5.15 || (ts > 24.3 && ts < 43));
      // ---- хлам вылетает в люк ----
      junk.forEach((j, i) => { const d = j.userData, t0 = T_JUNK + i * 0.1; const u = (ts - t0) / 0.55; j.visible = !tease && u < 1; if (!j.visible) return; if (u <= 0) { j.position.copy(d.p0); j.rotation.set(0, d.ry, 0); return; }
        const HM = V3(0.75, 0.1, -0.5); if (u < 0.62) { const k = u / 0.62; j.position.lerpVectors(d.p0, HM, smooth(k)); j.position.y += Math.sin(k * Math.PI) * 0.25; } else { const k = (u - 0.62) / 0.38; j.position.set(HM.x, HM.y + k * 2.6, HM.z); } j.rotation.set(u * 5, d.ry + u * 3, u * 3); j.scale.setScalar(1 - 0.35 * seg(u, 0.3, 0.6)); });
      // ---- мешки и кирпичи ----
      bags.userData.bags.forEach((b, i) => { const t0 = T_BAGS + i * 0.072; const u = seg(ts, t0, t0 + 0.2); b.visible = u > 0; b.position.copy(b.userData.p0); b.position.x -= (1 - u) * 0.55; b.position.y += (1 - u) * 0.3 + Math.sin(u * Math.PI) * 0.35; const sq = wobble(ts, t0 + 0.2, 5, 9) * 0.25; b.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5); });
      bricks.userData.mort.visible = ts > 11.0; { const L = bricks.userData.bricks; L.forEach((b, i) => { const t0 = T_BRICK + i * 0.028; const u = seg(ts, t0, t0 + 0.13); b.visible = u > 0; b.position.copy(b.userData.p0); b.position.z += (1 - easeOut(u)) * 0.7; b.position.y += (1 - easeOut(u)) * 0.12; }); } bricks.userData.mort.scale.y = Math.max(0.01, seg(ts, 10.95, 11.6)); bricks.userData.mort.position.y = BW.y0 + (BW.y1 - BW.y0) * seg(ts, 10.95, 11.6) / 2; wg.visible = !tease && ts < 11.65; bags.visible = bags.visible && !tease;
      // ---- дверь ----
      DU.sheets.forEach((s, i) => { const t0 = T_STEEL + i * 0.32; const u = seg(ts, t0 - 0.28, t0); s.visible = u > 0; s.position.copy(s.userData.p0); const k = easeIn(u); s.position.z += (1 - k) * 1.5; s.position.x -= (1 - k) * 0.5; s.rotation.set((1 - k) * 0.7, (1 - k) * -0.8, (1 - k) * 0.6); if (u >= 1) s.position.z += Math.max(0, wobble(ts, t0, 8, 14)) * 0.05; }); DU.handle.visible = ts > T_STEEL + 0.4;
      DU.foam.forEach((m, i) => { const t0 = lerp(T_FOAM, T_RUB - 0.1, i / DU.foam.length); const k = easeOutBack(seg(ts, t0, t0 + 0.3), 2); m.visible = k > 0; m.scale.setScalar(Math.max(0.001, k)); });
      DU.rubber.forEach((m, i) => { const t0 = T_RUB + i * 0.21, k = smooth(seg(ts, t0, t0 + 0.21)); m.visible = k > 0.01; m.scale.set(m.userData.ax === 'x' ? Math.max(0.01, k) : 1, m.userData.ax === 'y' ? Math.max(0.01, k) : 1, 1); });
      // ---- вентиляция ----
      { const on = ts > T_VENT + 0.15; const k = smooth(seg(ts, T_VENT + 0.15, T_VENT + 0.6)); VU.pipe.visible = on; VU.head.visible = on; VU.head.scale.setScalar(Math.max(0.01, easeOutBack(seg(ts, 20.55, 20.85), 2))); ventPlug.visible = !on; setBox(ventFill[0], HOLES[1].x[0], lerp(HOLES[1].x[1], HOLES[1].x[0], k), HOLES[1].y[0], HOLES[1].y[1], -0.5, 0); setBox(ventFill[1], ...HOLES[2].x, lerp(HOLES[2].y[0], 0, smooth(seg(ts, 20.6, 20.8))), 0, -0.5, 0); if (tease) ventFill.forEach((m) => (m.visible = false));
        const kb = easeOutBack(seg(ts, T_BOX, T_BOX + 0.3), 1.6); VU.box.visible = kb > 0.01; VU.box.position.set(0, (1 - kb) * -0.7, 0); VU.layers.forEach((l, i) => { const u = seg(ts, T_L[i], T_L[i] + 0.26); l.visible = u > 0; l.position.copy(l.userData.p0); l.position.z += (1 - easeOut(u)) * 0.9; l.position.y += (1 - easeOut(u)) * 0.35; const sq = wobble(ts, T_L[i] + 0.24, 6, 9) * 0.12; l.scale.set(1 + sq, 1 - sq, 1); }); }
      // ---- радиоактивная пыль: за дверью и в трубе ----
      { let n = 0; if (!tease && ts > 18.2 && ts < T_VENT + 0.2) { const k = smooth(seg(ts, 18.2, 18.7)); for (let i = 0; i < 230; i++) { const u = (ts * (0.45 + hash(i) * 0.35) + hash(i * 3)) % 1; const a = u * Math.PI * 2; const x = COR.x0 + 0.12 + Math.abs(Math.sin(a * 0.5 + i)) * (0.2 + hash(i * 5) * 1.25), y = lerp(B.y0 + 0.1, -0.12, (hash(i * 7) + u * 0.4) % 1), z = -0.12 - hash(i * 11) * 1.75 + Math.sin(a + i) * 0.1; inst(rad, n++, x, y, z, ts * 2 + i, i, 0, k * (0.6 + hash(i * 13) * 1.2)); } }
        if (!tease && ts > 20.7 && ts < 24.6) { const lx = [FB.x0 + 0.07, FB.x0 + 0.3, FB.x0 + 0.56]; for (let i = 0; i < 230; i++) { const c = (ts * 0.75 + hash(i)) % 1; const born = ts - c / 0.75; const st = hash(i * 3) < 0.45 ? 0 : hash(i * 3) < 0.8 ? 1 : 2; const lay = born > T_L[st] - 0.3 ? lx[st] : born > T_L[0] ? lx[0] : 1e9; const y0 = PIPE.y + (hash(i * 5) - 0.5) * 0.17, z = -0.08 - hash(i * 7) * 0.3; const s = c * 5.2; let x, y; const drop = PIPE.top - 0.2 - y0; if (s < drop) { x = PIPE.x + (hash(i * 9) - 0.5) * 0.15; y = PIPE.top - 0.2 - s; } else { x = PIPE.x + (s - drop) * 1.0; y = y0; } if (x > FB.x0) y += (hash(i * 5) - 0.5) * 0.5 * clamp((x - FB.x0) * 6); if (x > lay) { x = lay - hash(i * 11) * 0.03; } if (lay > 1e8 && ts < T_BOX + 0.3 && x > B.x0) y += Math.sin(i + ts * 3) * 0.2 * (x - B.x0); if (x > B.x0 + 1.6) continue; inst(rad, n++, x, y, z, ts + i, i, 0, 0.55 + hash(i * 13) * 0.5); } }
        rad.count = n; rad.visible = n > 0; rad.instanceMatrix.needsUpdate = true; let q = 0; if (!tease && ts > 23.8 && ts < 24.7) for (let i = 0; i < 60; i++) { const u = (ts * 0.9 + hash(i)) % 1; inst(air, q++, FB.x1 + 0.05 + u * 1.1, lerp(FB.y0, FB.y1, 0.12 + 0.76 * hash(i * 3)) + Math.sin(u * 5 + i) * 0.05, -0.08 - hash(i * 5) * 0.5, 0, i, 0, smooth(seg(ts, 23.8, 24.0)) * Math.sin(u * Math.PI) * 1.2, 0.0001 + 0.6 * Math.sin(u * Math.PI)); } air.count = q; air.visible = q > 0; air.instanceMatrix.needsUpdate = true; }
      // ---- обстановка и припасы ----
      room.visible = !tease && ts > 13.7; room.userData.crate.visible = ts > T_ASH; pile.visible = pile.visible && ts > 9.2;
      items.forEach((o) => { const d = o.userData; const u = seg(ts, d.t0, d.t0 + 0.24); o.visible = !tease && u > 0; if (!o.visible) return; const k = easeOut(u); o.position.copy(d.p0); o.position.x += (1 - k) * 1.0; o.position.z += (1 - k) * 0.7; o.position.y += Math.sin(u * Math.PI) * 0.35; o.rotation.set(0, d.ry, (1 - k) * -1.2); });
      if (ts > T_ASH) { radio.position.set(-1.35, B.y0 + 0.51, -1.35); radio.rotation.y = 0.15; if (ts > T_SIG && ts < T_WIN) radio.rotation.z = Math.sin(ts * 50) * 0.02; }
      beam.visible = ts > T_LIGHT + 0.32 && ts < 28.6;
      if (geiger.visible) { hero.group.updateMatrixWorld(true); geiger.position.copy(hero.hands[0].localToWorld(V3(0, -0.16, 0.1))); geiger.rotation.set(-0.3, 0.6, 0); }
      // ---- конфетти ----
      { const on = !tease && ((ts > T_WIN && ts < 42.9) || ts > 43.3); confetti.visible = on; if (on) { const out = ts > 43; for (let i = 0; i < 120; i++) { const u = ((ts - T_WIN) * 0.42 + hash(i * 2.3)) % 1; const x = out ? -2.4 + hash(i) * 6 : -3.6 + hash(i) * 5.6, z = -0.3 - hash(i * 7) * 2.8; const y = out ? lerp(4.6, HF, u) : lerp(0.45, B.y0 + 0.03, u); inst(confetti, i, x + Math.sin(ts * 2 + i) * 0.2, y, z, ts * 4 + i, ts * 3 + i, 0, 0.8); } confetti.instanceMatrix.needsUpdate = true; } }

      // ---- цвет ----
      const vhs = smooth(seg(t, T_RW0, T_RW0 + 0.06)) * (1 - smooth(seg(t, T_RW - 0.06, T_RW))); const U = grade.uniforms; U.time.value = t; U.vhs.value = vhs;
      U.sat.value = STYLE4.sat + 0.08 - vhs * 0.3 - (under ? 0 : dim * 0.25); U.contrast.value = STYLE4.contrast + 0.04; U.tint.value.set(1 + glow * 0.05, 1, 1 - glow * 0.08);
      U.flash.value = tease ? Math.max(0, 1 - Math.abs(tz - T_BANG - 0.04) / 0.1) * 0.2 : Math.max(0, 1 - Math.abs(ts - T_BOOM - 0.04) / 0.12) * 0.2;
      // ---- камера ----
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov; if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix(); camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      let sh = 0, sh2 = 0; const q = (t0, amp, fr, dc) => { const v = tease ? tz : ts; if (v > t0) { const e = Math.exp(-(v - t0) * dc) * amp; sh += Math.sin((v - t0) * fr) * e; sh2 += Math.cos((v - t0) * fr * 1.3 + 1) * e; } };
      if (tease) { if (tz < DIVE) { sh = Math.sin(tz * 90) * 0.05; sh2 = Math.cos(tz * 77) * 0.05; } q(4.3, 0.1, 60, 4); } else { q(6.12, 0.03, 60, 9); for (let i = 0; i < 3; i++) q(T_STEEL + i * 0.32, 0.02, 70, 12); q(T_HIT, ts > 30.1 ? 0.05 : 0.22, 48, ts > 30.1 ? 0.9 : 2.2); }
      if (!DBG) { cam.position.y += sh; cam.position.x += sh2 * 0.6; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (!Number.isFinite(vel.x + vel.y)) vel.set(0, 0); if (vel.length() > 0.08) vel.setLength(0.08); if (vel.length() < 0.004 || (tease && tz < DIVE)) vel.set(0, 0); if (tease) vel.multiplyScalar(0.45); if (vhs > 0) vel.multiplyScalar(0.5); if (Math.abs(t - T_RW) < 0.04) vel.set(0, 0);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-STYLE4.blurK);
      fence.visible = cam.position.y > 0.1;
      composer.render(); hero.group.updateMatrixWorld(true);
      hud.draw(t, cam, { ts, tz, tease, hero, bomb, items, radio, torch, door, geiger, hatch: V3(0.75, HY, -0.4) });
    },
  };
}
