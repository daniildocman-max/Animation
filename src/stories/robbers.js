// «Грабители» — стиль 4 (блочные персонажи), зимний дом в разрезе ночью, гирлянды, 9:16, 30 fps.
// Времена = времена озвучки (audio/robbers_voice.mp3). Хук 0–3,55 с — тизер финала (банка-маятник бьёт грабителя,
// мальчик наверху), затем VHS-перемотка и ловушки по порядку: лёд на крыльце → утюг на ручке → смола на ступенях подвала →
// гвоздь на лестнице → битые игрушки под окном → банки с краской на верёвках → звонок в полицию → дом-крепость.
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov", "st=секунды" (состояние мира на это время при текущей камере).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng } from '../lib.js';
import { walkPose, mixPose } from '../char3d.js';
import { BlockyChar, applyStyle4, STYLE4, block } from '../blocky.js';
import * as TX from '../tex.js';
import { RobbersHUD } from './robbers_hud.js';
import { V3, sm, metal, box, shadowAll, FL1, FL2, BF, CEIL2, HX0, HX1, HZ0, WT, WIN, DOOR, BDOOR, ST, stairTop, stairX, stairY, PORCH, porchY, CEL, celY, celX, PEND,
  Bulbs, makeFir, makeHouse, makeInterior, makeBucket, makeIron, makeHammer, makeNail, makeOrnBox, makeShards, makePaintCan, makePhone, makeMug, makeBoot, makeBeanie, makePoliceCar, makeSnowman } from './robbers_models.js';

export const DURATION = 46.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0;

// ---------- ключевые времена (озвучка) ----------
const T_TZ = 3.55, T_RW = 4.04;                                  // тизер до 3.55, перемотка до «Сначала»
const T_POUR = 4.34, T_ICE = 7.24, T_SLIP = 7.9, T_IRON = 9.02, T_HOT = 11.26, T_GRAB = 12.32, T_BURN = 13.42, T_GO = 14.16,
  T_TAR = 15.44, T_POURT = 16.82, T_ROB2 = 17.96, T_STUCK = 18.7, T_SOCK = 21.4, T_UP = 21.88, T_NAIL = 23.92, T_WIN = 24.92, T_ORN = 28.08,
  T_NOSHOE = 30.02, T_KNOW = 31.0, T_HALL = 32.18, T_CANS = 34.08, T_PEND = 36.78, T_HIT = 37.0, T_POLICE = 38.14, T_CALL = 39.78, T_CONGR = 40.86, T_SUB = 43.58;
// тизер: время истории для t < T_TZ (банка бьёт на t ≈ 0.44), на перемотке — назад к T_RW
const tzOf = (t) => (t < 1.7 ? 36.4 + t * 0.9 : 37.93 + (t - 1.7) * 0.1);
const storyT = (t) => (t < T_TZ ? tzOf(t) : t < T_RW ? lerp(tzOf(T_TZ), T_RW, smooth(seg(t, T_TZ, T_RW))) : t);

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
const CK_TZ = [
  [0.0, [0.45, 4.95, 2.5], [-0.65, 4.45, -0.62], 44],
  [0.22, [0.5, 4.9, 2.55], [-0.55, 4.4, -0.62], 44],
  [0.55, [2.0, 2.45, 2.75], [3.0, 2.05, -0.6], 50, 'whip'],
  [0.95, [2.1, 2.4, 2.8], [3.1, 2.0, -0.6], 50],
  [1.5, [3.3, 1.7, 10.4], [1.35, 2.7, -0.7], 57, 'whip'],
  [3.55, [3.2, 1.75, 10.0], [1.35, 2.7, -0.7], 57],
];
const CK = [
  [T_RW, [6.7, 1.75, 3.6], [5.15, 1.05, -0.7], 46],
  [7.35, [6.8, 1.6, 3.4], [5.35, 0.85, -0.7], 46],
  [7.65, [8.3, 1.55, 4.7], [7.0, 0.7, -1.1], 48],
  [8.95, [8.1, 1.45, 4.4], [7.0, 0.55, -1.1], 48],
  [9.25, [3.9, 1.8, 2.2], [4.1, 1.4, -0.6], 46, 'whip'],
  [12.15, [3.95, 1.7, 1.9], [4.15, 1.4, -0.6], 44],
  [12.45, [6.8, 1.75, 3.0], [5.2, 1.2, -0.65], 44, 'whip'],
  [14.1, [6.9, 1.7, 3.2], [5.4, 1.0, -0.7], 44],
  [15.35, [7.6, 2.4, 3.6], [6.6, 0.8, -2.6], 48],
  [15.75, [-5.4, 1.25, 4.3], [-7.0, -0.15, -1.0], 50, 'whip'],
  [17.85, [-5.5, 1.1, 4.5], [-6.9, -0.3, -1.0], 50],
  [18.4, [-6.6, 0.55, 4.5], [-6.7, -0.85, -1.0], 48],
  [21.75, [-5.7, 0.05, 4.1], [-5.5, -1.45, -1.0], 48],
  [22.1, [2.85, 2.45, 3.2], [2.3, 2.0, -1.85], 46, 'whip'],
  [23.4, [2.35, 3.1, 2.5], [1.6, 2.75, -1.85], 42],
  [24.8, [2.2, 3.15, 2.4], [1.55, 2.7, -1.85], 42],
  [25.15, [-7.1, 1.55, 2.4], [-5.25, 1.35, -1.75], 46, 'whip'],
  [27.3, [-6.9, 1.7, 2.1], [-5.0, 1.5, -1.75], 44],
  [27.6, [-2.55, 1.95, 1.35], [-4.15, 1.35, -1.75], 46, 'whip'],
  [29.55, [-2.65, 1.85, 1.5], [-4.15, 1.3, -1.75], 46],
  [29.85, [3.0, 2.55, 2.4], [2.1, 2.3, -1.85], 46, 'whip'],
  [30.75, [3.05, 2.5, 2.3], [2.0, 2.3, -1.85], 46],
  [31.0, [-2.7, 1.8, 1.45], [-4.05, 1.1, -1.75], 46, 'whip'],
  [31.95, [-2.8, 1.75, 1.6], [-4.05, 1.1, -1.75], 46],
  [32.3, [2.7, 2.6, 7.4], [2.2, 2.3, -0.7], 54, 'whip'],
  [33.95, [2.6, 2.55, 7.1], [2.1, 2.3, -0.7], 54],
  [34.3, [0.75, 4.65, 2.3], [-0.45, 4.35, -0.62], 44, 'whip'],
  [36.15, [0.85, 4.6, 2.4], [-0.35, 4.3, -0.62], 44],
  [36.55, [3.3, 1.7, 10.4], [1.35, 2.7, -0.7], 57],
  [37.7, [3.2, 1.75, 10.0], [1.35, 2.7, -0.7], 57],
  [38.05, [2.4, 1.75, 2.7], [3.6, 0.95, -0.6], 44],
  [38.3, [2.45, 1.7, 2.6], [3.6, 0.9, -0.6], 44],
  [38.6, [-0.25, 4.45, 2.2], [-1.05, 4.05, -0.62], 42, 'whip'],
  [40.6, [-0.2, 4.4, 2.0], [-1.0, 4.05, -0.62], 42],
  [42.7, [0.6, 3.6, 22.5], [0.4, 3.3, -1.0], 48],
  [46.0, [0.6, 3.9, 24.5], [0.4, 3.35, -1.0], 48],
];
const lerpK = (a, b, k, t) => [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)];
function keysAt(K, t) {
  if (t <= K[0][0]) return K[0];
  for (let i = 0; i < K.length - 1; i++) { const a = K[i], b = K[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u); return lerpK(a, b, k, t); } }
  return K[K.length - 1];
}
function camAt(t) {
  if (t < T_TZ) return keysAt(CK_TZ, t);
  if (t < T_RW) return lerpK(CK_TZ[CK_TZ.length - 1], CK[0], (() => { const u = seg(t, T_TZ, T_RW); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; })(), t);
  return keysAt(CK, t);
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x1c2c55, 40, 160);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- ночное небо, луна, звёзды ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x0a1640) }, hor: { value: new THREE.Color(0x3a5aa0) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      void main(){ float h = clamp(vP.y*1.5+0.05,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.6));
        vec2 q = vP.xz/(vP.y+0.15)*60.0; vec2 i = floor(q); float s = n(i); float st = step(0.985, s) * smoothstep(0.5, 0.0, length(fract(q)-0.5)) * smoothstep(0.02, 0.2, vP.y);
        c += vec3(st) * (0.7 + 0.3*sin(s*100.0)); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  { const moon = new THREE.Mesh(new THREE.CircleGeometry(14, 40), new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false, toneMapped: false })); moon.position.set(-90, 130, -420); moon.lookAt(0, 0, 0); scene.add(moon);
    const halo = new THREE.Mesh(new THREE.CircleGeometry(30, 40), new THREE.MeshBasicMaterial({ color: 0x8aa6e8, transparent: true, opacity: 0.18, fog: false, depthWrite: false })); halo.position.copy(moon.position).multiplyScalar(1.01); halo.lookAt(0, 0, 0); scene.add(halo); }
  const hemi = new THREE.HemisphereLight(0x9ab4ff, 0x2a3048, 0.95); scene.add(hemi);
  const moonL = new THREE.DirectionalLight(0xb8ccff, 1.35); moonL.position.set(-10, 18, 14); moonL.target.position.set(0, 0, -2); scene.add(moonL.target);
  moonL.castShadow = true; moonL.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(moonL.shadow.camera, { left: -15, right: 15, top: 14, bottom: -8, near: 1, far: 70 }); moonL.shadow.bias = -0.0004; moonL.shadow.normalBias = 0.03; scene.add(moonL);
  const fill = new THREE.DirectionalLight(0xffe2c0, 0.55); fill.position.set(3, 5, 20); scene.add(fill); // тёплая подсветка разреза со стороны зрителя
  // тёплый свет комнат, камина, ёлки, фонаря у двери
  const roomL = [[-2.4, FL1 + 2.2, -1.8, 0xffc88a, 2.2, 7], [2.6, FL1 + 2.3, -1.2, 0xffd29a, 2.0, 6.5], [-2.6, FL2 + 2.1, -1.8, 0xffc88a, 2.0, 6.5], [0.5, -0.6, -2.4, 0xffd8a0, 1.6, 6.5]].map(([x, y, z, c, i, d]) => { const l = new THREE.PointLight(c, i, d, 1.4); l.position.set(x, y, z); scene.add(l); return l; });
  const fireL = new THREE.PointLight(0xff8a3a, 1.6, 4.5, 1.5); fireL.position.set(-0.9, FL1 + 0.6, -4.1); scene.add(fireL);
  const treeL = new THREE.PointLight(0xffb0e0, 1.2, 3.5, 1.5); treeL.position.set(-2.5, FL1 + 1.3, -3.0); scene.add(treeL);
  const porchL = new THREE.PointLight(0xffd890, 2.2, 6, 1.4); porchL.position.set(HX1 + 0.6, DOOR.y1 + 0.35, DOOR.z0 - 0.1); scene.add(porchL);
  const celL = new THREE.PointLight(0xffd890, 1.4, 5, 1.4); celL.position.set(-6.0, 0.9, -0.6); scene.add(celL);
  const hotL = new THREE.PointLight(0xff5a1a, 0, 1.6, 1.6); scene.add(hotL);
  const polR = new THREE.PointLight(0xff2a2a, 0, 14, 1.2), polB = new THREE.PointLight(0x2a6aff, 0, 14, 1.2); scene.add(polR, polB);

  // ---------- грунт в разрезе + снег ----------
  const tSoil = TX.soil(7);
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const depthCol = (x, y) => { const c = new THREE.Color().lerpColors(new THREE.Color(0xd8b090), new THREE.Color(0x6a4430), clamp(-y / 6)); return c; };
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.4) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = depthCol(x, y); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g;
  }
  const G = new THREE.Group(); scene.add(G);
  const SY = -0.15, LX = HX0 - WT, RX = HX1 + WT, ZBK = HZ0 - WT, FAR = -60;
  { const geos = [[-40, CEL.x0, -12, SY, FAR, 0], [CEL.x0, LX, -12, BF - 0.25, FAR, 0], [CEL.x0, LX, BF - 0.25, SY, FAR, CEL.z0], [LX, RX, -12, BF - 0.25, FAR, 0], [LX, RX, BF - 0.25, SY, FAR, ZBK], [RX, 40, -12, SY, FAR, 0]].map((a) => boxGeo(...a));
    const soil = new THREE.Mesh(mergeGeometries(geos), soilM); soil.receiveShadow = true; G.add(soil); }
  // крышка над приямком подвала: земля и снег вне сцены со смолой (иначе у окна — дыра в земле)
  const pitCap = new THREE.Group(); G.add(pitCap);
  { const m = new THREE.Mesh(boxGeo(CEL.x0, LX, BF - 0.25, SY, CEL.z0, 0), soilM); m.receiveShadow = true; pitCap.add(m); }
  const snowT = TX.sand(10); snowT.map.repeat.set(6, 6); const snowM = new THREE.MeshStandardMaterial({ color: 0xf2f6ff, map: snowT.map, roughness: 0.85 });
  const snowCut = sm(0xf8fbff, { roughness: 0.9 });
  for (const [x0, x1, z0, z1] of [[-40, CEL.x0, FAR, 0], [CEL.x0, LX, FAR, CEL.z0], [LX, RX, FAR, ZBK], [RX, 40, FAR, 0]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, -SY, z1 - z0), [snowCut, snowCut, snowM, snowCut, snowCut, snowCut]); m.position.set((x0 + x1) / 2, SY / 2, (z0 + z1) / 2); m.receiveShadow = true; G.add(m); }
  { const m = new THREE.Mesh(new THREE.BoxGeometry(LX - CEL.x0, -SY, -CEL.z0), [snowCut, snowCut, snowM, snowCut, snowCut, snowCut]); m.position.set((CEL.x0 + LX) / 2, SY / 2, CEL.z0 / 2); m.receiveShadow = true; pitCap.add(m); }
  { const g = new THREE.PlaneGeometry(800, 700); g.rotateX(-Math.PI / 2); g.translate(0, -0.01, FAR - 350); const m = new THREE.Mesh(g, snowM); m.receiveShadow = true; G.add(m); }
  // сугробы (мягкие кубы) вдоль дома и у забора
  { const r = rng(4); for (let i = 0; i < 26; i++) { const x = -16 + r() * 32, z = -1 - r() * 14; if (x > LX - 0.6 && x < RX + 1.8 && z > ZBK - 0.6) continue; if (x > CEL.x0 - 0.5 && x < LX && z > -2.2) continue; const s = 0.4 + r() * 0.7; const m = new THREE.Mesh(block(s * 1.6, s * 0.5, s, s * 0.2), snowM); m.position.set(x, s * 0.2, z); m.rotation.y = r() * 3; m.receiveShadow = m.castShadow = true; G.add(m); } }

  // ---------- гирлянды, дом, интерьер ----------
  const bulbs = new Bulbs(3000); scene.add(bulbs.mesh);
  const house = makeHouse(bulbs); G.add(house); const HU = house.userData;
  const inter = makeInterior(bulbs); G.add(inter); const IU = inter.userData;
  // двор: ёлки с гирляндами, снеговик, забор с гирляндой, фонари, соседские дома
  for (const [x, z, h, s, lit] of [[-9.5, -3.5, 3.6, 2, true], [9.2, -3.4, 3.2, 3, true], [-12.5, -7.5, 4.4, 4, false], [12.5, -8.0, 4.8, 5, false], [-6.5, -9.5, 4.0, 6, true], [6.8, -10.5, 4.2, 7, false], [0.5, -12.5, 5.0, 8, true], [-15.5, -3.2, 3.8, 9, false], [15.5, -3.6, 4.0, 10, false]]) {
    const f = makeFir(h, s, { snow: true, deco: false, bulbs: lit }); f.position.set(x, 0, z); G.add(f);
    if (lit) for (const L of f.userData.bulbLines) bulbs.line(L.map((p) => p.clone().add(f.position)), null, { sag: 0, step: 0.2, seed: s, wire: false }); }
  { const sn = makeSnowman(); sn.position.set(9.0, 0, -2.7); sn.rotation.y = -0.6; G.add(sn); }
  { const fM = sm(0xf4f0e8, { roughness: 0.7 }); const pts = []; for (let x = -16; x <= 16; x += 1.6) { if (Math.abs(x) < 1.0) continue; box(G, 0.12, 1.0, 0.12, fM, x, 0.5, -14); box(G, 0.2, 0.06, 0.2, snowCut, x, 1.03, -14); } box(G, 32, 0.08, 0.06, fM, 0, 0.85, -14); box(G, 32, 0.08, 0.06, fM, 0, 0.4, -14);
    for (let x = -16; x < 16; x += 1.6) bulbs.line([V3(x, 0.95, -13.9), V3(x + 1.6, 0.95, -13.9)], G, { sag: 0.15, step: 0.2, seed: Math.round(x + 20) }); }
  const lamps = []; for (const x of [-11, 11]) { const l = new THREE.Group(); box(l, 0.12, 3.0, 0.12, sm(0x2a2a30), 0, 1.5, 0); box(l, 0.4, 0.4, 0.4, new THREE.MeshBasicMaterial({ color: 0xffd890, toneMapped: false }), 0, 3.15, 0); box(l, 0.5, 0.08, 0.5, sm(0x2a2a30), 0, 3.4, 0); l.position.set(x, 0, -1.6); G.add(l); const pl = new THREE.PointLight(0xffc880, 2.0, 7, 1.4); pl.position.set(x, 3.0, -1.4); scene.add(pl); }
  // соседские дома вдали с окнами
  { const r = rng(12); for (let i = 0; i < 7; i++) { const x = -32 + i * 10.5 + r() * 2, z = -30 - r() * 8; const w = 6 + r() * 2, h = 4 + r() * 2; const hm = new THREE.Group();
      box(hm, w, h, 5, sm([0x8a5a4a, 0x6a7a8a, 0x9a8a6a][i % 3], { roughness: 0.9 }), 0, h / 2, 0); const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.75, 2.2, 4), sm(0xf4f8ff)); roof.rotation.y = Math.PI / 4; roof.scale.z = 0.7; roof.position.y = h + 1.1; hm.add(roof);
      for (let k = 0; k < 4; k++) { const wm = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ color: r() > 0.3 ? 0xffc870 : 0x2a3450, toneMapped: false })); wm.position.set(-w / 2 + 1.2 + k * (w - 2.4) / 3, h * (k % 2 ? 0.35 : 0.68), 2.51); hm.add(wm); }
      hm.position.set(x, 0, z); G.add(hm); bulbs.line([V3(x - w / 2, h - 0.05, z + 2.6), V3(x + w / 2, h - 0.05, z + 2.6)], G, { sag: 0.3, step: 0.35, seed: i }); } }

  // ---------- ловушки и предметы ----------
  // лёд на крыльце: материалы ступеней (каждой своя копия) + блёстки
  const woodC = new THREE.Color(0x9a6a42), iceC = new THREE.Color(0xbfe8ff);
  const iceSteps = [HU.porchTop, ...HU.steps]; iceSteps.forEach((m) => { m.material = m.material.clone(); });
  const icePuddle = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.02, 1.3), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, roughness: 0.05, metalness: 0.2, emissive: 0x3a6a9a, emissiveIntensity: 0.25 })); icePuddle.position.set(PORCH.xl + PORCH.run * 3 + 0.45, 0.012, -0.75); scene.add(icePuddle);
  // смола на ступенях подвала: накладки, растут от верхней ступени
  const tarM = new THREE.MeshStandardMaterial({ color: 0x14100c, roughness: 0.12, metalness: 0.1 });
  const tarPads = HU.celSteps.map((s, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(CEL.run + 0.03, 0.035, CEL.z1 - CEL.z0 - 0.08), tarM); m.position.copy(s.position); m.position.y += 0.025; m.receiveShadow = true; scene.add(m); m.userData.i = i; return m; });
  const tarDrips = []; for (let i = 0; i < 9; i++) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1, 0.06), tarM); d.userData.p = V3(celX(i) + CEL.run / 2 - 0.02, -(i + 1) * CEL.rise, -1.05 + (hash(i) - 0.5) * 0.9); scene.add(d); tarDrips.push(d); }
  // тянущиеся нити смолы между подошвой и ступенью
  const strands = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1, 0.025), tarM); scene.add(m); strands.push(m); }
  // ботинки, оставшиеся в смоле
  const bootsA = [makeBoot(0x3a2a22), makeBoot(0x3a2a22)], bootsB = [makeBoot(0x5a3a1a), makeBoot(0x5a3a1a)]; [...bootsA, ...bootsB].forEach((b) => { b.scale.setScalar(0.95); scene.add(b); });
  // гвоздь на 7-й ступени, осколки под окном, банки на верёвках
  const NAIL_I = 7; const nail = makeNail(2.2); nail.position.set(stairX(NAIL_I) + 0.03, stairTop(NAIL_I) + 0.012, -1.78); scene.add(nail);
  const shards = makeShards(46, 3); shards.position.set(HX0 + 0.55, FL1 + 0.004, (WIN.z0 + WIN.z1) / 2); scene.add(shards);
  const cans = [makePaintCan(0xe8302a), makePaintCan(0x2fa84a)]; cans.forEach((c) => scene.add(c));
  const ropes = PEND.z.map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1, 0.02), sm(0xd8c08a, { roughness: 0.9 })); m.geometry.translate(0, -0.5, 0); scene.add(m); return m; });
  const splats = [0xe8302a, 0x2fa84a].map((c) => { const m = new THREE.Mesh(block(0.46, 0.3, 0.05, 0.02), new THREE.MeshStandardMaterial({ color: c, roughness: 0.25 })); return m; });
  const police = makePoliceCar(); police.position.set(9.6, 0, 1.6); police.rotation.y = -0.25; scene.add(police);
  // частицы: вода, пар, звёздочки, снег, брызги краски
  const water = new THREE.InstancedMesh(block(0.06, 0.06, 0.06, 0.02), new THREE.MeshStandardMaterial({ color: 0x7ac8ff, roughness: 0.1, emissive: 0x2a6aa8, emissiveIntensity: 0.4 }), 60); water.frustumCulled = false; scene.add(water);
  const tarP = new THREE.InstancedMesh(block(0.07, 0.07, 0.07, 0.025), tarM, 50); tarP.frustumCulled = false; scene.add(tarP);
  const steam = new THREE.InstancedMesh(block(0.08, 0.08, 0.08, 0.03), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 1, depthWrite: false }), 30); steam.frustumCulled = false; scene.add(steam);
  const glint = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.035, 0), new THREE.MeshBasicMaterial({ color: 0xeaffff, toneMapped: false }), 24); glint.frustumCulled = false; scene.add(glint);
  const paint = new THREE.InstancedMesh(block(0.07, 0.07, 0.07, 0.025), new THREE.MeshStandardMaterial({ roughness: 0.3 }), 60); paint.frustumCulled = false; { const c = new THREE.Color(); for (let i = 0; i < 60; i++) paint.setColorAt(i, c.setHex(i % 2 ? 0xe8302a : 0x2fa84a)); } scene.add(paint);
  const NS = 1400; const flakes = new THREE.InstancedMesh(block(0.035, 0.035, 0.035, 0.01), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true }), NS); flakes.frustumCulled = false; scene.add(flakes);
  const flakeP = []; { const r = rng(77); for (let i = 0; i < NS; i++) { let x, z; do { x = -18 + r() * 36; z = -16 + r() * 22; } while (x > LX - 1.2 && x < RX + 1.2 && z > ZBK - 0.6); flakeP.push([x, r() * 14, z, r() * 6.28]); } }
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 140); confetti.frustumCulled = false; { const c = new THREE.Color(); const cc = [0xffd21f, 0xe8302a, 0x3a8ae8, 0x3ac86a, 0xff7ad8]; for (let i = 0; i < 140; i++) confetti.setColorAt(i, c.setHex(cc[i % 5])); } scene.add(confetti);

  // ---------- персонажи ----------
  const sq = { eyeStyle: 'square', neck: 0.015 };
  // главный герой канала (как в «Бункере» и на аватарке) — не менять
  const hero = new BlockyChar({ eyeStyle: 'square', top: 'tee', neck: 0.015, coat: '#1d9e94', cuff: '#1d9e94', pants: '#2c4a78', shoes: '#4a4f58', sole: '#2a2c30', hair: '#7a4520', hairStyle: 'slab', browColor: '#5a3418', eyeColor: '#2f9a3c', skin: '#f2c49b' });
  const robA = new BlockyChar({ ...sq, top: 'jacket', coat: '#3a4658', cuff: '#2a3442', pants: '#2a2a30', shoes: '#3a2a22', sole: '#1a1410', hair: '#2a1a12', hairStyle: 'slab', browColor: '#1a120c', eyeColor: '#5a4a3a', skin: '#e8b48a' });
  const robB = new BlockyChar({ ...sq, top: 'shirt', coat: '#8a5a2a', cuff: '#8a5a2a', pants: '#3a506a', shoes: '#5a3a1a', sole: '#2a1a10', hair: '#a83a1a', hairStyle: 'slab', browColor: '#7a2a10', eyeColor: '#3a8a4a', skin: '#f0c098' });
  hero.group.scale.setScalar(0.74); robA.group.scale.setScalar(0.8); robB.group.scale.setScalar(0.74);
  const beanA = makeBeanie(0x1d1d22), beanB = makeBeanie(0x2f7a3a, 0xf4f4f4); robA.head.add(beanA); robB.head.add(beanB); robA.setHatMode(true); robB.setHatMode(true);
  for (const p of [hero, robA, robB]) { scene.add(p.group); p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  // носки вместо ботинок
  const sockT = (a, b) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); g.fillStyle = b; for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 64, 8); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const sockM = [new THREE.MeshStandardMaterial({ map: sockT('#f4f4f4', '#e8302a'), roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: sockT('#ffd23a', '#3a7ad8'), roughness: 0.9 })];
  const feetSave = (ch) => ch.feet.map((f) => f.children.map((c) => ({ c, m: c.material, v: c.visible })));
  const FS = [feetSave(robA), feetSave(robB)];
  const setSocks = (ch, k, on) => { FS[k].forEach((list) => list.forEach(({ c, m, v }) => { if (on) { if (m === ch.M.shoes || m === ch.M.sole) { c.material = sockM[k]; c.visible = true; } else c.visible = false; } else { c.material = m; c.visible = v; } })); };
  // предметы в руках
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); return obj; };
  const hammer = holdIn(makeHammer(), hero, 0, -Math.PI / 2);
  const phone = holdIn(makePhone(), hero, 0, 0); phone.position.set(0.02, -0.1, 0.08); phone.rotation.set(0, -1.2, 0);
  const mug = holdIn(makeMug(), hero, 1, 0); mug.position.set(0, -0.1, 0.05);
  const bucket = makeBucket(0x3a7ad8, 0x7ac8ff), tarBucket = makeBucket(0x6a6a70, 0x141010), ornBox = makeOrnBox(); [bucket, tarBucket, ornBox].forEach((o) => scene.add(o));
  const iron = makeIron(); scene.add(iron);

  // ---------- пост-обработка ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.32, 0.45, 0.82); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new RobbersHUD(renderer, W, Hh, DURATION);
  applyStyle4({ scene, renderer, composer, grade, bloom, W, H: Hh, hud }); // стиль 4: кубы, чёткость, виньетка, блочный HUD
  bloom.strength = 0.42; bloom.threshold = 0.82; // ночь: гирлянды светятся (лампочки — toneMapped:false, ярче порога)
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler();

  // ---------- позы ----------
  const place = (ch, x, y, z, ry, tilt = 0) => { ch.group.position.set(x, y, z); ch.group.rotation.set(tilt, ry, 0, 'YXZ'); ch.group.visible = true; };
  const hide = (ch) => { ch.group.visible = false; ch.group.position.set(0, -60, 0); };
  const KNEEL = { legR: [0.15, 0.1], legL: [1.2, 0.1], kneeR: 1.95, kneeL: 1.45, hipY: -0.5, spine: [0.3, 0, 0] };
  const HOLD2 = { armR: [1.05, 0.12, 0.2], elbowR: 0.9, armL: [1.05, 0.12, 0.2], elbowL: 0.9 };
  const SITF = { legR: [1.55, 0.12], legL: [1.55, 0.12], kneeR: 1.45, kneeL: 1.45, hipY: -0.84, spine: [-0.05, 0, 0] };
  const LIE = { legR: [0.25, 0.15], legL: [0.1, 0.2], kneeR: 0.3, kneeL: 0.5, armR: [0.4, 1.0, 0], armL: [0.3, 1.2, 0], elbowR: 0.4, elbowL: 0.3, head: [-0.2, 0.3, 0] };
  const RY = (dx, dz) => Math.atan2(dx, dz);
  const toCam = (ry, k = 0.35) => ry + (Math.sin(ry) > 0 ? -k : k); // слегка развернуть лицом к зрителю (+z)
  const walk = (ch, A, B, t0, t1, ts, { speed = 9, amp = 0.45, run = 0, yFn = null, ryHold = null } = {}) => { const u = smooth(seg(ts, t0, t1)); const p = A.clone().lerp(B, u); const ry = toCam(RY(B.x - A.x, B.z - A.z)); const moving = ts > t0 && ts < t1;
    place(ch, p.x, yFn ? yFn(p.x) : p.y, p.z, moving || ryHold == null ? ry : ryHold); return moving ? walkPose(ts * speed, amp, run) : {}; };
  const talk = (t) => (Math.sin(t * 19) > -0.1 ? 'open' : 'smile');
  const handleW = (i) => { HU.handles[i].updateMatrixWorld(true); return HU.handles[i].localToWorld(V3(0, 0, 0.07)); };
  // маятник: угол банки k (0, 1) во времени
  const th0 = -Math.acos((PEND.y - 4.75) / PEND.L), thHit = Math.asin((3.12 - PEND.x) / PEND.L);
  const pendTh = (ts, k) => { const tr = T_PEND - 0.18 + k * 0.12, th = T_HIT + k * 0.12; if (ts < tr) return th0; if (ts < th) return lerp(th0, thHit, easeIn(seg(ts, tr, th)) * 0.6 + smooth(seg(ts, tr, th)) * 0.4); const u = ts - th; return thHit * Math.cos(u * 1.9) * Math.exp(-u * 0.25) - 0.55 * Math.sin(u * 1.9) * Math.exp(-u * 0.6); };
  const pendPos = (th, k) => V3(PEND.x + PEND.L * Math.sin(th), PEND.y - PEND.L * Math.cos(th), PEND.z[k]);

  // ---------- герой ----------
  function heroUpdate(ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; const H = { bucket: false, tar: false, orn: false, iron: false };
    for (const o of [hammer, phone, mug]) o.visible = false;
    if (ts < T_RW - 0.01) { // тизер (ts 36.6 … 38.15): см. ветку банок ниже
    }
    if (ts >= 4.0 && ts < 7.45) { // поливает крыльцо водой
      place(hero, 4.98, FL1, -0.72, toCam(Math.PI / 2, 0.45)); const k = smooth(seg(ts, 4.25, 4.6)) * (1 - smooth(seg(ts, 6.95, 7.3))); H.bucket = k;
      p = { ...HOLD2, spine: [0.25 * k, 0, 0], armR: [1.05 + 0.5 * k, 0.12, 0.2], armL: [1.05 + 0.5 * k, 0.12, 0.2], elbowR: 0.9 - 0.5 * k, elbowL: 0.9 - 0.5 * k }; f = { eyes: 'half', mouth: 'grin', brow: 'up' };
      if (ts > 7.1) f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts >= T_IRON && ts < 12.3) { // утюг к ручке
      const k = smooth(seg(ts, T_IRON + 0.1, 9.7)); place(hero, lerp(3.4, 3.98, k), FL1, -0.5, toCam(Math.PI / 2, 0.55)); H.iron = ts < 11.7;
      p = { armR: [1.4 + 0.25 * k, 0.05, 0], elbowR: 0.6 - 0.45 * k, armL: [0.4, 0.2, 0], elbowL: 0.6, spine: [0.1 * k, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > T_HOT) f = { eyes: 'happy', mouth: 'grin', brow: 'up' };
      if (ts > 11.7) { const k2 = smooth(seg(ts, 11.7, 12.0)); place(hero, lerp(3.98, 3.55, k2), FL1, -0.5, toCam(Math.PI / 2, 0.5 + k2)); p = { armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0], head: [0, -0.3 * k2, 0] }; }
    } else if (ts >= 15.4 && ts < 18.0) { // смола на ступенях подвала
      place(hero, CEL.x0 - 0.3, 0, -1.05, toCam(Math.PI / 2, 0.45)); const k = smooth(seg(ts, 15.8, 16.2)) * (1 - smooth(seg(ts, 17.4, 17.8))); H.tar = k;
      p = { ...HOLD2, spine: [0.35 * k, 0, 0], armR: [1.05 + 0.55 * k, 0.12, 0.2], armL: [1.05 + 0.55 * k, 0.12, 0.2], elbowR: 0.9 - 0.5 * k, elbowL: 0.9 - 0.5 * k, kneeR: 0.2 * k, kneeL: 0.2 * k, hipY: -0.03 * k }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 17.6) f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts >= T_UP && ts < 24.9) { // наверх по лестнице, забивает гвоздь
      const xs = ST.x0 + 0.45, xe = stairX(NAIL_I + 1);
      if (ts < 22.95) { p = walk(hero, V3(xs, 0, -1.85), V3(xe, 0, -1.85), T_UP, 22.95, ts, { speed: 13, amp: 0.6, yFn: (x) => stairY(x + 0.05) }); f = { eyes: 'open', mouth: 'grin', brow: 'up' }; }
      else { place(hero, xe, stairTop(NAIL_I + 1), -2.0, toCam(Math.PI / 2, 0.12)); hammer.visible = ts > 23.2 && ts < 24.55; const w = ts > 23.6 && ts < 24.5 ? Math.sin((ts - 23.6) * 22) : 0;
        p = { ...KNEEL, spine: [0.55, 0, 0], armR: [1.35 + 0.55 * w, 0.05, 0], elbowR: 0.35, armL: [0.7, 0.2, 0], elbowL: 0.8, head: [0.25, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
        if (ts > 24.5) { const k = smooth(seg(ts, 24.5, 24.75)); p = mixPose(p, { spine: [0, 0, 0], armR: [2.5, 0.3, 0], elbowR: 0.3, armL: [0.3, 0.2, 0], hipY: 0, kneeR: 0, kneeL: 0, legR: [0, 0.05], legL: [0, 0.05] }, k); f = { eyes: 'happy', mouth: 'grin' }; } }
    } else if (ts >= 27.3 && ts < 29.6) { // рассыпает битые игрушки под окном
      place(hero, HX0 + 1.25, FL1, -1.55, toCam(-Math.PI / 2, 0.6)); H.orn = true; const sh = ts > T_ORN && ts < 29.2 ? Math.sin((ts - T_ORN) * 16) : 0;
      p = { ...HOLD2, armR: [1.2 + sh * 0.25, 0.12, 0.2], armL: [1.2 + sh * 0.25, 0.12, 0.2], elbowR: 0.6, elbowL: 0.6, spine: [0.3, 0, 0], kneeR: 0.3, kneeL: 0.3, hipY: -0.05 }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 29.2) f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts >= T_HALL && ts < T_POLICE) { // наверху: смотрит вниз, вешает банки, отпускает, смеётся
      place(hero, -0.95, FL2, -0.62, toCam(Math.PI / 2, 0.6)); p = { head: [0.35, 0, 0], armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > T_CANS) { const k = smooth(seg(ts, T_CANS, T_CANS + 0.3)); place(hero, -0.95, FL2, -0.62, toCam(Math.PI / 2, 0.6 * (1 - smooth(seg(ts, 36.45, 36.75))))); p = { armR: [1.5 * k, 0.05, 0], elbowR: 0.15, armL: [1.5 * k, 0.05, 0], elbowL: 0.15, head: [0.15, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      if (ts > T_PEND - 0.2) { const k = smooth(seg(ts, T_PEND - 0.2, T_PEND + 0.05)); p = mixPose(p, { armR: [1.9, 0.4, 0], elbowR: 0.2, armL: [1.9, 0.4, 0], elbowL: 0.2, head: [0.4, 0, 0] }, k); f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      if (ts > T_HIT + 0.1) { const lf = Math.abs(Math.sin((ts - T_HIT) * 14)); place(hero, -0.95, FL2 + lf * 0.04, -0.62, toCam(Math.PI / 2, 0.6)); p = { armR: [0.4, 0.6, 0], elbowR: 1.8, armL: [0.4, 0.6, 0], elbowL: 1.8, spine: [-0.15 - lf * 0.1, 0, 0], head: [-0.2, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' };
        if (ts > 37.8) { p = { armR: [2.6, 0.4, 0], elbowR: 0.3, armL: [0.3, 0.2, 0], head: [0.1, 0, 0.1] }; } }
    } else if (ts >= T_POLICE && ts < T_CONGR + 0.5) { // спокойно звонит в полицию, сидя на краю
      place(hero, -1.25, FL2, -0.62, toCam(Math.PI / 2, 0.55)); phone.visible = true; mug.visible = true;
      p = { ...SITF, armR: [1.5, 0.35, -0.2], elbowR: 2.3, armL: [0.9, 0.1, 0.2], elbowL: 1.6, head: [0.1, -0.2, 0.1] }; f = { eyes: 'half', mouth: ts > 39.2 ? talk(ts) : 'smile', brow: 'up' };
      if (ts > T_CONGR) { f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts >= T_CONGR + 0.5) { // финал: стоит наверху и машет
      place(hero, -1.6, FL2, -0.62, toCam(Math.PI / 2, 0.9)); const w = Math.sin(ts * 9); p = { armR: [2.7, 0.5 + 0.25 * w, 0], elbowR: 0.4, armL: [0.3, 0.2, 0] }; f = { eyes: 'happy', mouth: 'grin' };
    } else { hide(hero); return H; }
    hero.pose(p); hero.setFace(f); return H;
  }

  // ---------- грабители ----------
  const A0 = V3(9.6, 0, -0.75);
  function robUpdate(ts) {
    let pa = {}, pb = {}, fa = { eyes: 'half', mouth: 'grin', brow: 'angry' }, fb = { eyes: 'half', mouth: 'grin', brow: 'angry' }; let va = true, vb = true; let sa = false, sb = false;
    const R = { stuckA: -1, stuckB: -1 };
    if (ts < T_SLIP - 0.45) { va = vb = false; }
    else if (ts < 9.0) { // подходят к крыльцу, A поскальзывается
      const bot = V3(PORCH.xl + PORCH.run * 3 + 0.3, 0, -0.75);
      if (ts < T_SLIP) { pa = walk(robA, A0, bot, 7.45, T_SLIP, ts, { speed: 10, amp: 0.5 }); fa = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      else { const u = seg(ts, T_SLIP, T_SLIP + 0.5); const x = lerp(bot.x - 0.15, bot.x + 0.75, easeOut(u)); const y = u < 1 ? Math.sin(u * Math.PI) * 0.9 + (1 - u) * 0.2 : 0.16;
        place(robA, x, y, -0.75, -Math.PI / 2 + 0.35, -lerp(0, Math.PI / 2, easeOut(seg(ts, T_SLIP, T_SLIP + 0.45))));
        pa = u < 1 ? { legR: [1.6, 0.2], legL: [1.2, 0.3], kneeR: 0.2, kneeL: 0.5, armR: [2.6, 0.8, 0], armL: [2.4, 0.9, 0], elbowR: 0.2, elbowL: 0.3 } : { ...LIE }; fa = u < 1 ? { eyes: 'wide', mouth: 'scream', brow: 'up' } : { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' };
        if (u >= 1) robA.group.position.y = 0.16; }
      pb = walk(robB, A0.clone().add(V3(0.6, 0, -0.9)), V3(bot.x + 0.35, 0, -2.6), 7.5, 8.05, ts, { speed: 10, amp: 0.5, ryHold: toCam(-Math.PI / 2) });
      if (ts > 8.1) { const l = Math.abs(Math.sin(ts * 14)); pb = { armR: [1.3, 0.1, 0], elbowR: 0.1, armL: [0.5, 0.6, 0], elbowL: 1.8, spine: [-0.15 - 0.1 * l, 0, 0], head: [-0.25, 0, 0] }; fb = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_GRAB - 0.1) { va = vb = false; }
    else if (ts < 15.5) { // B хватается за раскалённую ручку, оба уходят за дом
      const hx = HX1 + WT + 0.42; // перед дверью на площадке
      if (ts < T_BURN) { const k = smooth(seg(ts, T_GRAB, 12.62)); place(robB, lerp(PORCH.xl + 0.3, hx, k), FL1, -0.45, -Math.PI / 2 + 0.2); pb = { armR: [1.55 * k, 0.05, 0], elbowR: 0.2, armL: [0.3, 0.2, 0], spine: [0.05, 0, 0] }; fb = { eyes: 'half', mouth: 'grin', brow: 'angry' };
        if (ts > 12.9) { fb = { eyes: 'wide', mouth: 'o', brow: 'up' }; pb.head = [0, 0, Math.sin(ts * 30) * 0.05]; } }
      else if (ts < T_GO) { const u = seg(ts, T_BURN, T_BURN + 0.25); const j = Math.sin(u * Math.PI) * 0.35; place(robB, hx + 0.25 * smooth(u), FL1 + j, -0.45, -Math.PI / 2 + 0.5); const w = Math.sin(ts * 26);
        pb = { armR: [1.6 + 0.4 * w, 0.6, 0.3], elbowR: 1.6, armL: [0.6, 0.4, 0], elbowL: 0.6, legR: [0.6 * Math.max(0, Math.sin(ts * 13)), 0.1], kneeR: 1.0 * Math.max(0, Math.sin(ts * 13)), head: [0.2, 0.3, 0] }; fb = { eyes: 'squeeze', mouth: 'scream', brow: 'worried' }; }
      else { pb = walk(robB, V3(hx + 0.3, 0, -0.45), V3(9.5, 0, -6.5), T_GO, 15.5, ts, { speed: 10, amp: 0.45, yFn: (x) => porchY(x) }); pb = { ...pb, armR: [1.4, 0.4, 0.3], elbowR: 1.8 }; fb = { eyes: 'half', mouth: 'frown', brow: 'worried' }; }
      // A встаёт, потирая спину, уходит
      const ax = PORCH.xl + PORCH.run * 3 + 1.15;
      if (ts < T_GO) { place(robA, ax, 0, -1.15, toCam(-Math.PI / 2, 0.6)); pa = { armR: [0.6, 0.6, -0.8], elbowR: 1.8, armL: [0.6, 0.6, -0.8], elbowL: 1.8, spine: [0.25, 0, 0.1], head: [0.1, 0, 0] }; fa = { eyes: 'half', mouth: 'frown', brow: 'worried' };
        if (ts > T_BURN) { pa = { armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0], head: [0, -0.4, 0] }; fa = { eyes: 'open', mouth: 'o', brow: 'worried' }; } }
      else { pa = walk(robA, V3(ax, 0, -1.15), V3(10.8, 0, -6.0), T_GO - 0.1, 15.4, ts, { speed: 10 }); fa = { eyes: 'half', mouth: 'frown', brow: 'angry' }; }
    } else if (ts < T_ROB2) { va = vb = false; }
    else if (ts < 22.0) { // спуск в подвал: смола, ботинки, носки
      const yA = (x) => celY(x) + (x > CEL.x0 ? 0.035 : 0);
      const sA = 3, sB = 1; // ступени, где прилипают
      const pathA = (ts) => { if (ts < T_STUCK) return walk(robA, V3(CEL.x0 - 2.6, 0, -6.5), V3(CEL.x0 - 0.5, 0, -1.05), T_ROB2, 18.2, ts, { speed: 10 }) && null; return null; };
      // A
      if (ts < 18.25) { pa = walk(robA, V3(CEL.x0 - 2.8, 0, -6.5), V3(CEL.x0 - 0.35, 0, -1.0), T_ROB2 - 0.6, 18.25, ts, { speed: 11 }); }
      else if (ts < T_STUCK) { pa = walk(robA, V3(CEL.x0 - 0.35, 0, -1.0), V3(celX(sA), 0, -1.0), 18.25, T_STUCK, ts, { speed: 11, yFn: yA }); }
      else if (ts < 19.65) { place(robA, celX(sA), yA(celX(sA)), -1.0, toCam(Math.PI / 2, 0.5)); const w = Math.sin((ts - T_STUCK) * 9); R.stuckA = sA;
        pa = { legR: [0.55 * Math.max(0, w), 0.05], kneeR: 0.9 * Math.max(0, w), legL: [0.55 * Math.max(0, -w), 0.05], kneeL: 0.9 * Math.max(0, -w), armR: [1.2, 0.5, 0], armL: [1.0, 0.6, 0], elbowR: 0.4, elbowL: 0.5, spine: [-0.1, 0, 0] }; fa = { eyes: 'squeeze', mouth: 'scream', brow: 'worried' }; }
      else { sa = true; pa = walk(robA, V3(celX(sA) + 0.1, 0, -1.0), V3(CEL.x1 + 0.6, 0, -1.0), 19.75, 21.3, ts, { speed: 12, amp: 0.4, yFn: (x) => (x > CEL.x1 ? BF : yA(x)) }); fa = { eyes: 'open', mouth: 'wavy', brow: 'worried' };
        if (ts > 21.3) va = false; }
      // B
      if (ts < 18.7) { pb = walk(robB, V3(CEL.x0 - 3.2, 0, -6.5), V3(CEL.x0 - 0.35, 0, -1.05), T_ROB2 - 0.2, 18.7, ts, { speed: 11 }); }
      else if (ts < 19.25) { pb = walk(robB, V3(CEL.x0 - 0.35, 0, -1.05), V3(celX(sB), 0, -1.05), 18.7, 19.25, ts, { speed: 11, yFn: yA }); }
      else if (ts < 20.25) { place(robB, celX(sB), yA(celX(sB)), -1.05, toCam(Math.PI / 2, 0.5)); const w = Math.sin((ts - 19.25) * 10); R.stuckB = sB;
        pb = { legR: [0.5 * Math.max(0, w), 0.05], kneeR: 0.8 * Math.max(0, w), legL: [0.5 * Math.max(0, -w), 0.05], kneeL: 0.8 * Math.max(0, -w), armR: [0.6, 0.6, 0], armL: [0.6, 0.6, 0], elbowR: 1.4, elbowL: 1.4, spine: [0.2, 0, 0] }; fb = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      else { sb = true; pb = walk(robB, V3(celX(sB) + 0.1, 0, -1.05), V3(CEL.x1 + 0.4, 0, -1.05), 20.35, 21.95, ts, { speed: 12, amp: 0.4, yFn: (x) => (x > CEL.x1 ? BF : yA(x)) }); fb = { eyes: 'open', mouth: 'wavy', brow: 'worried' };
        if (ts > 21.9) vb = false; }
    } else if (ts < 25.0) { va = vb = false; }
    else if (ts < 31.9) { // B лезет в окно; A наступает на гвоздь
      sa = sb = true; const bx = HX0 - WT - 0.42;
      if (ts < 26.0) { pb = walk(robB, V3(bx - 2.6, 0, -4.5), V3(bx, 0, -1.8), 25.0, 26.0, ts, { speed: 9, amp: 0.4 }); fb = { eyes: 'half', mouth: 'frown', brow: 'angry' }; }
      else if (ts < 30.85) { const k = smooth(seg(ts, 26.3, 27.3)); const st = Math.sin(ts * 7) * 0.04 * (ts > 27.3 ? 1 : 0); place(robB, bx + 0.05 * k, 0.62 * k + st, -1.8, Math.PI / 2);
        pb = { armR: [2.5 - 0.6 * k, 0.15, 0], elbowR: 0.3 + 0.6 * k, armL: [2.5 - 0.6 * k, 0.15, 0], elbowL: 0.3 + 0.6 * k, legR: [0.9 * k, 0.05], kneeR: 1.4 * k, legL: [0.2 * k, 0.05], kneeL: 0.4 * k, spine: [0.15 * k, 0, 0], head: [-0.1, 0, 0] }; fb = { eyes: 'half', mouth: ts > 27.3 ? 'grin' : 'scream', brow: 'angry' };
        if (ts > 29.4) fb = { eyes: 'half', mouth: 'grin', brow: 'up' }; }
      else { const u = seg(ts, 30.85, 31.2); if (u < 1) { place(robB, lerp(bx + 0.05, HX0 + 0.5, u), lerp(0.62, FL1 + 0.3, u) + Math.sin(u * Math.PI) * 0.45, -1.8, Math.PI / 2, lerp(0, 1.2, Math.sin(u * Math.PI))); pb = { armR: [2.6, 0.2, 0], armL: [2.6, 0.2, 0], legR: [0.2, 0.05], legL: [0.2, 0.05] }; fb = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
        else { const h = Math.abs(Math.sin((ts - 31.2) * 9)); place(robB, HX0 + 0.55 + Math.sin(ts * 5) * 0.06, FL1 + h * 0.22, -1.8, toCam(Math.PI / 2, 0.9)); pb = { legR: [0.9 * h, 0.05], kneeR: 1.6 * h, legL: [0.9 * (1 - h), 0.05], kneeL: 1.6 * (1 - h), armR: [2.4, 0.6, 0], armL: [2.4, 0.6, 0], elbowR: 0.5, elbowL: 0.5, head: [-0.3, 0, 0] }; fb = { eyes: 'squeeze', mouth: 'scream', brow: 'worried' }; } }
      // A: из подвала в прихожую, вверх по лестнице, гвоздь
      if (ts < 29.45) va = false;
      else if (ts < 30.12) { pa = walk(robA, V3(ST.x0 + 0.35, 0, -1.8), V3(stairX(NAIL_I) + 0.05, 0, -1.8), 29.45, 30.12, ts, { speed: 14, amp: 0.6, yFn: (x) => stairY(x + 0.04) }); fa = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      else { const h = Math.abs(Math.sin((ts - 30.12) * 8)); const x = stairX(NAIL_I) + 0.05 + seg(ts, 30.4, 31.5) * 0.6; place(robA, x, stairY(x + 0.04) + 0.02 + h * 0.28, -1.8, toCam(Math.PI / 2, 0.9));
        pa = { legL: [1.0, 0.25], kneeL: 1.9, legR: [0.1, 0.05], kneeR: 0.2 + 0.3 * h, armL: [0.9, 0.3, 0.2], elbowL: 1.2, armR: [2.5, 0.7, 0], elbowR: 0.3, spine: [0.2, 0, 0.1], head: [-0.25, 0, 0] }; fa = { eyes: 'squeeze', mouth: 'scream', brow: 'worried' }; }
    } else if (ts < T_HALL - 0.1) { va = vb = false; }
    else { // прихожая: злые у двери → идут к лестнице → банки → лежат
      sa = sb = true; const xa0 = 3.95, xa1 = 3.32; const Z = PEND.z;
      for (const [ch, k, z, x0] of [[robA, 0, Z[0], xa0], [robB, 1, Z[1], xa0 + 0.15]]) {
        let p = {}, f = { eyes: 'half', mouth: 'frown', brow: 'angry' }; const hitT = T_HIT + k * 0.12;
        if (ts < 36.2) { place(ch, x0, FL1, z, toCam(-Math.PI / 2, 0.7)); const sh = Math.sin(ts * 12 + k) * 0.25; p = { armR: [1.7 + sh, 0.3, 0], elbowR: 1.4, armL: [0.3, 0.2, 0], head: [-0.45, 0, 0] }; f = { eyes: 'half', mouth: 'frown', brow: 'angry' }; }
        else if (ts < hitT) { p = walk(ch, V3(x0, FL1, z), V3(xa1, FL1, z), 36.2, hitT - 0.05, ts, { speed: 10, amp: 0.4, ryHold: -Math.PI / 2 }); f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; if (ts > hitT - 0.2) f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
        else { const u = seg(ts, hitT, hitT + 0.45); const tilt = -lerp(0, Math.PI / 2, easeIn(u)); place(ch, xa1 + 0.35 * easeOut(u), FL1 + Math.sin(u * Math.PI) * 0.15 + (u >= 1 ? 0.15 : 0), z, -Math.PI / 2, tilt);
          p = u < 1 ? { armR: [2.4, 0.5, 0], armL: [2.4, 0.5, 0], legR: [0.4, 0.05], legL: [0.2, 0.05] } : { ...LIE }; f = u < 1 ? { eyes: 'x', mouth: 'o', brow: 'up' } : { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' }; }
        if (k === 0) { pa = p; fa = f; } else { pb = p; fb = f; } }
    }
    if (va) { robA.pose(pa); robA.setFace(fa); } else hide(robA);
    if (vb) { robB.pose(pb); robB.setFace(fb); } else hide(robB);
    setSocks(robA, 0, sa); setSocks(robB, 1, sb); return R;
  }

  return {
    render(t) {
      const ts = DBT || storyT(t); const tease = t < T_TZ;
      // ---- небо / свет ----
      grade.uniforms.time.value = t;
      bulbs.update(t);
      IU.fire.children.forEach((c, i) => { c.scale.y = 0.75 + 0.35 * Math.abs(Math.sin(t * 7 + i * 1.3)); });
      fireL.intensity = 1.4 + 0.4 * Math.sin(t * 9) * Math.sin(t * 5.3);
      // ---- герои ----
      pitCap.visible = !(ts > 15.3 && ts < 22.15);
      const H = heroUpdate(ts); const R = robUpdate(ts);
      hero.group.updateMatrixWorld(true); robA.group.updateMatrixWorld(true); robB.group.updateMatrixWorld(true);
      // ---- ведро воды: между кистями, наклоняется ----
      const between = (ch) => { ch.hands[0].getWorldPosition(tmp); ch.hands[1].getWorldPosition(tmp2); return tmp.clone().add(tmp2).multiplyScalar(0.5); };
      const carry = (obj, on, tilt) => { obj.visible = !!on; if (!on) return; obj.position.copy(between(hero)); obj.position.y -= 0.2; obj.rotation.set(0, hero.group.rotation.y, 0, 'YXZ'); obj.rotation.x = tilt; };
      carry(bucket, H.bucket !== false, (H.bucket || 0) * 1.4); bucket.userData.top.visible = ts < 6.6;
      carry(tarBucket, H.tar !== false, (H.tar || 0) * 1.5);
      carry(ornBox, H.orn, ts > T_ORN ? 0.6 : 0.1); if (H.orn) ornBox.position.y += 0.05;
      // ---- вода с ведра по ступеням ----
      { const on = !tease && ts > 4.5 && ts < 7.0; water.visible = on; if (on) { const lip = bucket.localToWorld(V3(0, 0.26, 0.14)); for (let i = 0; i < 60; i++) { const u = ((ts * 1.2 + hash(i)) % 1); const xEnd = PORCH.xl + PORCH.run * 3 + 0.2; const x = lerp(lip.x + 0.05, xEnd, u); const yS = porchY(x) + 0.04; const y = u < 0.15 ? lerp(lip.y, yS, u / 0.15) : yS + Math.abs(Math.sin(u * 30 + i)) * 0.03; m4.compose(tmp.set(x, y, -0.75 + (hash(i * 3) - 0.5) * 0.9 * Math.min(1, u * 3)), qq.identity(), tmp2.setScalar(0.6 + hash(i * 5) * 0.8)); water.setMatrixAt(i, m4); } water.instanceMatrix.needsUpdate = true; } }
      // ---- лёд ----
      iceSteps.forEach((m, i) => { const k = smooth(seg(ts, 5.0 + i * 0.5, 5.9 + i * 0.5)); m.material.color.lerpColors(woodC, iceC, k); m.material.roughness = lerp(0.8, 0.05, k); m.material.metalness = 0.25 * k; m.material.emissive.setHex(0x3a6a9a); m.material.emissiveIntensity = 0.25 * k; });
      icePuddle.visible = ts > 6.3; icePuddle.scale.set(Math.max(0.01, smooth(seg(ts, 6.3, 7.0))), 1, 1);
      { const on = ts > 6.9 && ts < 8.0; glint.visible = on; if (on) { for (let i = 0; i < 24; i++) { const u = seg(ts, 6.9 + hash(i) * 0.6, 7.5 + hash(i) * 0.5); const s = Math.sin(u * Math.PI); const x = PORCH.x0 + hash(i * 3) * (PORCH.xl - PORCH.x0 + PORCH.run * 3); m4.compose(tmp.set(x, porchY(x) + 0.05, -1.4 + hash(i * 7) * 1.3), qq.setFromEuler(eu.set(ts * 3, i, 0)), tmp2.setScalar(Math.max(0.001, s * 1.3))); glint.setMatrixAt(i, m4); } glint.instanceMatrix.needsUpdate = true; } }
      // ---- утюг и раскалённые ручки ----
      { const stuck = ts > 9.85 && ts < 31.8; iron.visible = H.iron || stuck; const hW = handleW(0);
        if (stuck || (H.iron && ts > 9.7)) { iron.position.set(hW.x - 0.13, hW.y + 0.0, hW.z - 0.02); iron.rotation.set(0, 0, -Math.PI / 2); }
        else if (H.iron) { hero.hands[0].getWorldPosition(tmp); iron.position.copy(tmp).add(V3(0.08, -0.05, 0)); iron.rotation.set(0, 0, -Math.PI / 2); }
        const heat = ts > 9.4 && ts < 31.8 ? smooth(seg(ts, 9.4, 10.4)) : 0; iron.userData.sole.emissiveIntensity = heat * 1.6;
        const hk = ts > 10.3 && ts < 16 ? smooth(seg(ts, 10.3, T_HOT + 0.3)) * (1 - smooth(seg(ts, 14.5, 16))) : 0; HU.hM.emissiveIntensity = hk * 1.4; HU.hM.color.setHex(hk > 0.3 ? 0xffb080 : 0xc8ccd0);
        hotL.position.copy(hW); hotL.intensity = hk * 1.2;
        const on = (ts > 10.2 && ts < 12.2) || (ts > 12.75 && ts < 14.2); steam.visible = on;
        if (on) { const o = ts < 12.3 ? handleW(0) : handleW(1); for (let i = 0; i < 30; i++) { const u = ((ts * (ts < 12.3 ? 0.7 : 1.4) + hash(i)) % 1); m4.compose(tmp.set(o.x + (hash(i * 3) - 0.5) * 0.15 + Math.sin(u * 6 + i) * 0.05, o.y + u * 0.7, o.z + (hash(i * 5) - 0.5) * 0.15), qq.setFromEuler(eu.set(i, u * 2, 0)), tmp2.setScalar(Math.max(0.001, Math.sin(u * Math.PI) * (0.6 + hash(i) * 0.8)))); steam.setMatrixAt(i, m4); } steam.instanceMatrix.needsUpdate = true; } }
      // ---- смола ----
      tarPads.forEach((m) => { const i = m.userData.i; const k = smooth(seg(ts, 16.3 + i * 0.16, 16.75 + i * 0.16)); m.visible = k > 0.01; m.scale.set(Math.max(0.01, k), 1, Math.max(0.01, k)); });
      tarDrips.forEach((d, i) => { const k = smooth(seg(ts, 16.5 + i * 0.16, 17.2 + i * 0.16)); const L = 0.03 + k * (0.08 + hash(i) * 0.08); d.visible = k > 0.01 && i < 8; d.scale.set(1, L, 1); d.position.copy(d.userData.p); d.position.y -= L / 2; });
      { const on = !tease && ts > 15.95 && ts < 17.7; tarP.visible = on; if (on) { const lip = tarBucket.localToWorld(V3(0, 0.26, 0.14)); for (let i = 0; i < 50; i++) { const u = ((ts * 0.9 + hash(i)) % 1); const x = lerp(lip.x, lip.x + 0.5, u); const y = Math.max(celY(x) + 0.05, lerp(lip.y, lip.y - 1.2, u * u * 2)); m4.compose(tmp.set(x, y, -1.05 + (hash(i * 3) - 0.5) * 0.25), qq.identity(), tmp2.set(0.8, 1.2 + u, 0.8)); tarP.setMatrixAt(i, m4); } tarP.instanceMatrix.needsUpdate = true; } }
      // нити смолы под ногами и оставленные ботинки
      { let n = 0; for (const [ch, si] of [[robA, R.stuckA], [robB, R.stuckB]]) { if (si < 0) continue; for (let f = 0; f < 2; f++) { ch.feet[f].getWorldPosition(tmp); const top = celY(celX(si)) + 0.05; const L = Math.max(0.01, tmp.y - 0.06 - top); const s = strands[n++]; s.visible = L > 0.02; s.position.set(tmp.x + (f ? 0.03 : -0.03), top + L / 2, tmp.z); s.scale.set(1, L, 1); } } for (; n < 6; n++) strands[n].visible = false; }
      const bootAt = (boots, si, z, t0) => boots.forEach((b, f) => { b.visible = ts > t0 && ts < 32; b.position.set(celX(si) + (f ? 0.06 : -0.06), celY(celX(si)) + 0.045, z + (f ? 0.12 : -0.12)); b.rotation.set(0, Math.PI / 2 + (f ? 0.15 : -0.1), 0); });
      bootAt(bootsA, 3, -1.0, 19.65); bootAt(bootsB, 1, -1.05, 20.25);
      // ---- гвоздь ----
      { const k = easeOutBack(seg(ts, 23.62, 23.85), 2); nail.visible = ts > 23.62; nail.scale.setScalar(Math.max(0.001, k) * 1); nail.rotation.z = ts > 23.6 && ts < 24.5 ? Math.sin(ts * 40) * 0.05 * (1 - seg(ts, 23.6, 24.5)) : 0; }
      // ---- осколки игрушек ----
      shards.children.forEach((m) => { const t0 = T_ORN + m.userData.d * 1.0; const u = seg(ts, t0, t0 + 0.3); m.visible = ts > t0; const p = m.userData.p; m.position.set(p.x * (0.3 + 0.7 * u), p.y + Math.sin(u * Math.PI) * 0.25 + (1 - u) * 0.45, p.z * (0.3 + 0.7 * u)); });
      // ---- банки-маятники ----
      { const on = ts > T_CANS + 0.3; cans.forEach((c, k) => { const th = pendTh(ts, k); const P = pendPos(th, k); const vis = ts > 35.25; c.visible = vis; ropes[k].visible = on;
          const ropeEnd = vis ? P : pendPos(th0, k).add(V3(0, 0.3 * (1 - seg(ts, T_CANS + 0.3, 35.25)), 0));
          const k2 = easeOutBack(seg(ts, 35.25, 35.5), 2); c.scale.setScalar(Math.max(0.001, k2)); c.position.copy(P); c.rotation.set(0, 0, th);
          const a = V3(PEND.x, PEND.y, PEND.z[k]); const L = a.distanceTo(ropeEnd); ropes[k].position.copy(a); ropes[k].scale.set(1, L, 1); ropes[k].rotation.set(0, 0, Math.atan2(ropeEnd.x - a.x, -(ropeEnd.y - a.y)));
        });
        // брызги краски и пятна на лицах
        const hitOn = ts > T_HIT - 0.02 && ts < T_HIT + 0.9; paint.visible = hitOn; if (hitOn) { for (let i = 0; i < 60; i++) { const k = i % 2; const t0 = T_HIT + k * 0.12; const u = Math.max(0, ts - t0); const o = pendPos(thHit, k); const v = V3(0.6 + hash(i) * 1.6, 0.5 + hash(i * 3) * 2.2, (hash(i * 7) - 0.5) * 1.6); m4.compose(tmp.set(o.x + v.x * u, Math.max(FL1 + 0.03, o.y - 0.2 + v.y * u - 4.9 * u * u), o.z + v.z * u), qq.setFromEuler(eu.set(i, u * 5, 0)), tmp2.setScalar(u > 0 ? 0.7 + hash(i * 9) : 0.001)); paint.setMatrixAt(i, m4); } paint.instanceMatrix.needsUpdate = true; }
        [robA, robB].forEach((ch, k) => { const sp = splats[k]; const on2 = ts > T_HIT + k * 0.12; if (on2 && sp.parent !== ch.head) { ch.head.add(sp); sp.position.set(0, 0.28, 0.26); } sp.visible = on2 && ch.group.visible; }); }
      // ---- двери ----
      { let a = 0; if (ts > 31.8) a = 1.3; HU.piv.rotation.y = a; }
      { let a = 0; if (ts > 21.0 && ts < 22.3) a = smooth(seg(ts, 21.0, 21.3)) * 1.3; HU.bpiv.rotation.y = -a; }
      // ---- полиция ----
      { const on = ts > 39.6; police.visible = on || t > T_CONGR; const ph = Math.sin(t * 14) > 0; police.userData.lr.visible = ph; police.userData.lb.visible = !ph; const k = on ? smooth(seg(ts, 39.6, 40.0)) : 0;
        polR.position.set(HX1 + 1.5, 2.2, 1.2); polB.position.set(HX0 - 1.5, 2.2, 1.2); polR.intensity = k * (ph ? 6 : 0.5); polB.intensity = k * (ph ? 0.5 : 6); }
      // ---- снег ----
      for (let i = 0; i < NS; i++) { const [x, y0, z, ph] = flakeP[i]; const y = ((y0 - t * 0.55) % 14 + 14) % 14; m4.makeTranslation(x + Math.sin(t * 0.8 + ph) * 0.25, y, z + Math.cos(t * 0.6 + ph) * 0.2); flakes.setMatrixAt(i, m4); } flakes.instanceMatrix.needsUpdate = true;
      // ---- конфетти ----
      { const on = ts > T_CONGR; confetti.visible = on; if (on) { for (let i = 0; i < 140; i++) { const u = ((ts - T_CONGR) * 0.18 + hash(i * 2.3)) % 1; const x = -8 + hash(i) * 16, z = -0.5 - hash(i * 7) * 3 + 2.5; m4.compose(tmp.set(x + Math.sin(ts * 2 + i) * 0.4, 12 - u * 13, z), qq.setFromEuler(eu.set(ts * 4 + i, ts * 3 + i, 0)), tmp2.setScalar(2.2)); confetti.setMatrixAt(i, m4); } confetti.instanceMatrix.needsUpdate = true; } }
      // ---- цвет ----
      const vhs = t > T_TZ - 0.05 && t < T_RW ? smooth(seg(t, T_TZ - 0.05, T_TZ + 0.05)) * (1 - smooth(seg(t, T_RW - 0.08, T_RW))) : 0;
      grade.uniforms.vhs.value = vhs; grade.uniforms.sat.value = STYLE4.sat + 0.26 - vhs * 0.3; grade.uniforms.contrast.value = 1.2;
      grade.uniforms.flash.value = 0;
      // ---- камера ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(Math.max(0, t - 1 / 30));
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shk = (t0, amp = 0.035) => (ts > t0 && ts < t0 + 0.5 ? wobble(ts, t0, 9, 7) * amp : 0);
      const shake = shk(T_SLIP + 0.42) + shk(T_HIT, 0.05) + shk(T_HIT + 0.12, 0.03);
      if (!DBG) cam.position.y += shake;
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08); if (vel.length() < 0.004) vel.set(0, 0);
      if (t > T_TZ && t < T_RW) vel.multiplyScalar(0.4);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-STYLE4.blurK);
      composer.render();
      hud.draw(t, cam, { ts, hero, robA, robB, iron, nail, shards, cans, phone, tarPad: tarPads[3], bootA: bootsA[0], handle: handleW(0) });
    },
  };
}
