// «Дом-замок от зомби» — стиль 4 (блочные персонажи), 9:16, 30 fps. Времена = времена озвучки (audio/zombie_voice.mp3).
// Двор с домом; вокруг участка траншея-ров (передний отрезок разрезан плоскостью z = 0 — видно глубину, колья и шифер),
// дерево с колокольчиком «в 100 м», шнур в окно, доски, подъёмный мост на петлях с лебёдкой и рычагом, финал — башни замка.
// Хук 0–1,7 с: морда зомби бросается в камеру («ГРРР!») → вылет вверх: толпа вокруг дома → зомби ломятся в дверь.
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov", "st=секунды" (состояние на время при текущей камере).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { makeDissolve } from '../real.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng } from '../lib.js';
import { walkPose } from '../char3d.js';
import { BlockyChar, applyStyle4, STYLE4, makeBlockyTree, makeBlockyBush } from '../blocky.js';
import * as TX from '../tex.js';
import { ZombieHUD } from './zombie_hud.js';
import { makeShovel } from './well_models.js';
import { makeHouse as makeNHouse, makeFence } from './bus_models.js';
import { block, makeMainHero } from '../blocky.js';
import { V3, sm, metal, box, shadowAll, HOUSE, TR, BRIDGE, TREE, BELL, WINDOW, WINCH, LEVER, makeHouse, slateGeo, slateMat, stakeGeo, makeBell, makePlank, makeBridge, makeHinges, makeWinch, makeLever, makeRopeSeg, makeCord, makeTower, makeWallRun, makeZombie, zombiePose } from './zombie_models.js';

export const DURATION = 48.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0;
const D = TR.D;

// ---------- ключевые времена (слова озвучки) ----------
const T_DOOR = 2.84, T_DIG = 3.3, T_STAKE = 7.1, T_SLATE = 9.4, T_ROPE0 = 14.95, T_ROPE1 = 16.3, T_PULL = 17.72, T_RING = 18.62, T_GO = 19.72,
  T_MOM = 22.14, T_THROW = 26.4, T_CROSS = 27.6, T_KICK = 30.0, T_BUILD = 31.9, T_HINGE = 34.3, T_ROPES = 36.3, T_MOMIN = 38.1, T_LEVER = 39.1, T_RISE = 40.08, T_CASTLE = 42.5;
const depth = (t) => D * smooth(seg(t, T_DIG, 5.25));

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const ClampShader = { uniforms: { tDiffuse: { value: null } }, // NaN/Inf и пересветы — до bloom
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (!(c.r == c.r) || !(c.g == c.g) || !(c.b == c.b)) c = vec4(0.0); gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), 1.0); }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.0 }, sat: { value: 1.1 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- раскладка зомби ----------
// толпа вокруг дома в хуке (без рва): эллипс вокруг дома; 0 — бросается в камеру, 1–3 — ломятся в дверь
const RING_A = []; { const r = rng(5); for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2 + 0.2 + (r() - 0.5) * 0.2; const rr = 1 + (r() - 0.5) * 0.25; let x = Math.cos(a) * 7.0 * rr, z = -6.5 + Math.sin(a) * 5.4 * rr; z = Math.min(z, -1.0); RING_A.push([x, z]); } }
RING_A[0] = [4.0, -3.4]; RING_A[1] = [3.12, -6.88]; RING_A[2] = [3.15, -6.1]; RING_A[3] = [3.95, -6.5];
// у края рва (не могут перейти), куда возвращаются в финале
const BANK = [[-7.3, -11.0], [-7.35, -8.6], [-7.25, -6.0], [-7.3, -3.3], [-5.2, -13.3], [-2.6, -13.35], [0.0, -13.3], [2.6, -13.3], [5.2, -13.35], [7.3, -11.0], [7.35, -9.0], [7.3, -4.0], [7.3, -2.7], [-7.45, -13.4], [7.45, -13.4], [-9.0, -5.0], [9.2, -10.3], [0.6, -15.0]];
const FOL = [{ start: 17.0, stop: 7.35, z: -6.35 }, { start: 18.3, stop: 7.6, z: -6.72 }, { start: 19.6, stop: 7.75, z: -5.55 }, { start: 21.0, stop: 7.85, z: -7.45 }]; // 18–21: идут за мамой
const FOL_V = 1.65;

// ---------- камера: [t, pos, target, fov, ease] ----------
const CK = [
  [0.0, [4.0, 1.5, -0.65], [4.0, 1.42, -3.0], 40],
  [0.42, [4.0, 1.48, -0.8], [4.0, 1.42, -3.0], 40],
  [1.15, [13, 12, 12], [0, 0.3, -6.5], 48, 'whip'],
  [1.7, [12, 11.3, 11.2], [0, 0.3, -6.5], 48],
  [2.05, [8.6, 2.1, -2.7], [2.8, 1.05, -6.5], 46, 'cut'],
  [3.1, [8.0, 2.0, -3.1], [2.8, 1.05, -6.5], 46],
  [3.5, [0, 13.5, 14.5], [0, -0.6, -6.5], 52, 'cut'],
  [4.3, [0, 12.8, 13.6], [0, -0.6, -6.5], 52],
  [4.9, [0.9, 1.5, 7.2], [0.7, -0.9, -2.0], 48],
  [5.4, [0.8, 1.45, 6.9], [0.7, -0.9, -2.0], 48],
  [5.68, [4.6, 2.0, 7.6], [4.3, -0.6, -2.5], 48, 'cut'],
  [6.9, [4.5, 1.9, 7.2], [4.3, -0.6, -2.5], 48],
  [7.3, [-0.9, 0.35, 6.3], [-0.6, -1.6, -1.0], 46],
  [8.55, [0.1, 0.3, 6.0], [0.3, -1.6, -1.0], 46],
  [8.95, [1.3, -0.5, 4.5], [1.0, -1.25, -2.0], 44],
  [10.7, [1.1, -0.45, 4.2], [1.0, -1.25, -2.0], 44],
  [11.1, [-1.0, 2.4, 6.4], [-1.2, 0.9, -3.5], 46, 'cut'],
  [12.5, [-1.2, 2.3, 6.0], [-1.2, 0.9, -3.5], 46],
  [12.95, [1.6, 3.3, -2.2], [-24, 1.0, 6.0], 40, 'cut'],
  [13.6, [1.0, 3.2, -2.3], [-24, 1.0, 6.0], 40],
  [13.95, [-29.9, 2.1, 16.6], [-32.3, 2.0, 10], 44, 'cut'],
  [14.85, [-30.2, 2.15, 16.3], [-32.3, 2.05, 10], 44],
  // 14.85 … 16.8 — камера ведёт конец верёвки от колокольчика до окна (ropeCam)
  [16.8, [-1.15, 1.75, -0.75], [-1.4, 1.5, -4.6], 42],
  [17.2, [1.6, 3.6, -8.4], [-1.5, 0.2, -14], 50, 'cut'],
  [17.6, [1.3, 3.5, -8.7], [-1.5, 0.2, -14], 50],
  [17.95, [-1.15, 1.7, -1.1], [-1.4, 1.45, -4.6], 42, 'cut'],
  [18.55, [-1.2, 1.7, -1.3], [-1.4, 1.45, -4.6], 42],
  [18.9, [-30.9, 2.1, 13.6], [-32.3, 2.0, 10], 40, 'cut'],
  [19.6, [-31.0, 2.1, 13.4], [-32.3, 2.0, 10], 40],
  [20.0, [-4, 11, 15], [-9, 0, -6.5], 52, 'cut'],
  [21.0, [-5, 10.5, 14], [-10, 0, -6.5], 52],
  [21.4, [6.4, 1.6, -3.0], [3.2, 1.0, -6.4], 44, 'cut'],
  [22.1, [6.2, 1.55, -3.2], [3.2, 1.0, -6.4], 44],
  // 22.14 … 23.9 — камера идёт за мамой (momCam)
  [24.2, [3.9, 1.7, -3.3], [6.8, 0.2, -6.9], 46],
  [25.9, [4.1, 1.65, -3.5], [6.8, 0.1, -6.9], 46],
  [26.4, [5.7, 2.9, 0.0], [5.2, 0.2, -6.5], 50],
  [29.7, [5.9, 3.0, 0.4], [5.3, 0.2, -6.5], 50],
  [30.1, [5.5, 2.2, -1.2], [5.4, -0.6, -6.5], 48],
  [31.4, [5.5, 2.25, -1.0], [5.4, -0.7, -6.5], 48],
  [31.85, [7.2, 1.9, -2.6], [4.7, 0.3, -6.5], 46, 'whip'],
  [33.9, [7.0, 1.85, -2.9], [4.7, 0.3, -6.5], 46],
  [34.3, [5.3, 0.9, -4.3], [4.42, 0.1, -6.4], 40],
  [35.5, [5.2, 0.85, -4.5], [4.42, 0.1, -6.4], 40],
  [36.3, [7.6, 1.5, -3.2], [5.6, 0.6, -6.5], 46],
  [37.2, [6.8, 2.0, -2.8], [3.6, 1.8, -6.5], 46],
  [37.9, [6.6, 2.1, -2.9], [3.2, 2.2, -6.5], 46],
  [38.35, [8.7, 2.3, -1.6], [4.0, 0.8, -6.0], 50, 'whip'],
  [39.9, [8.5, 2.2, -1.8], [4.0, 0.8, -6.0], 50],
  [40.15, [10.0, 1.8, -7.0], [4.5, 1.35, -6.4], 46],
  [41.9, [9.6, 1.75, -7.1], [4.5, 1.35, -6.4], 46],
  [42.7, [13, 8.5, 9], [0, 1.6, -6.5], 50],
  [44.9, [15, 11, 12], [0, 1.6, -6.5], 50],
  [45.9, [10.6, 3.2, -5.0], [4.4, 1.3, -6.6], 46],
  [48.0, [10.0, 3.0, -5.3], [4.4, 1.3, -6.6], 46],
];
const lerpK = (a, b, k, t) => [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)];
function keysAt(K, t) {
  if (t <= K[0][0]) return K[0];
  for (let i = 0; i < K.length - 1; i++) { const a = K[i], b = K[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); if (b[4] === 'cut') return a; const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u); return lerpK(a, b, k, t); } }
  return K[K.length - 1];
}
// мама: дорога → край рва
const momRoadX = (t) => lerp(13, 7.3, smooth(seg(t, T_MOM, 23.75)));

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe6f5, 35, 120);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.1, 2000); const camPrev = cam.clone(); scene.add(cam);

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
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); const SUN_OFF = V3(-9, 18, 15); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 14, bottom: -12, near: 1, far: 80 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); fill.position.set(6, 3, 20); scene.add(fill);
  const pitFill = new THREE.DirectionalLight(0xfff0e0, 0.0); pitFill.position.set(2, 4, 20); scene.add(pitFill);

  // ---------- грунт в разрезе ----------
  const tSoil = TX.soil(7), tGrass = TX.grass(8);
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const fillM = new THREE.MeshStandardMaterial({ map: tSoil.map, color: 0xd8a878, roughness: 0.95 });
  const grassM = new THREE.MeshStandardMaterial({ map: tGrass.map, roughness: 0.9 });
  const depthCol = (x, y) => { const c = new THREE.Color().lerpColors(new THREE.Color(0xf0d0b0), new THREE.Color(0x8a5a3a), clamp(-y / 6)); if (y < -4.0 && y > -4.7) c.lerp(new THREE.Color(0x8a8278), 0.5); return c; };
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.4) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = depthCol(x, y - Math.sign(y - (y0 + y1) / 2) * 0.001); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g;
  }
  const G = new THREE.Group(); scene.add(G);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eul = new THREE.Euler();
  const NX = 8.5; // ширина выреза-разреза у рва; по бокам земля продолжается вперёд (без пустоты в кадре)
  const CELLS = [[-90, TR.ox0, -100, 0, -40, 0], [TR.ox1, 90, -100, 0, -40, 0], [TR.ox0, TR.ox1, -100, TR.oz0, -40, 0], [TR.ix0, TR.ix1, TR.iz0, TR.iz1, -40, 0],
    [TR.ox0, TR.ox1, TR.iz1, 0, -40, -D], [TR.ox0, TR.ix0, TR.oz0, TR.iz1, -40, -D], [TR.ix1, TR.ox1, TR.oz0, TR.iz1, -40, -D], [TR.ix0, TR.ix1, TR.oz0, TR.iz0, -40, -D]];
  { const soil = new THREE.Mesh(mergeGeometries(CELLS.map((c) => boxGeo(c[0], c[1], c[4], c[5], c[2], c[3]))), soilM); soil.receiveShadow = true; G.add(soil); }
  const RINGS = CELLS.slice(4); // 4 отрезка рва
  const FRONT = [[-90, -NX, 0, 90, -40, 0], [NX, 90, 0, 90, -40, 0]];
  { const soil2 = new THREE.Mesh(mergeGeometries(FRONT.map((c) => boxGeo(c[0], c[1], c[4], c[5], c[2], c[3]))), soilM); soil2.receiveShadow = true; G.add(soil2); }
  const grassPlane = (x0, x1, z0, z1) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0.004, (z0 + z1) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3); const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; G.add(m); return m; };
  CELLS.slice(0, 4).forEach((c) => grassPlane(c[0], c[1], c[2], c[3])); FRONT.forEach((c) => grassPlane(c[0], c[1], c[2], c[3]));
  // заглушка выреза: земля перед рвом видна во всех планах, кроме планов-разрезов (4.6 … 11.0 с)
  const notchFill = new THREE.Group(); { const m = new THREE.Mesh(boxGeo(-NX, NX, -40, 0, 0, 90), soilM); m.receiveShadow = true; notchFill.add(m); const gp = grassPlane(-NX, NX, 0, 90); G.remove(gp); notchFill.add(gp); } G.add(notchFill);
  { const g = new THREE.PlaneGeometry(1400, 1400); g.rotateX(-Math.PI / 2); g.translate(0, -0.02, 0); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3); const far = new THREE.Mesh(g, grassM); far.position.z = -800; G.add(far); }
  const ringGrass = RINGS.map((c) => grassPlane(c[0], c[1], c[2], c[3]));
  const fills = RINGS.map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), fillM); m.receiveShadow = true; G.add(m); return m; });
  const setBox = (m, x0, x1, y0, y1, z0, z1) => { const ok = x1 - x0 > 0.003 && y1 - y0 > 0.003 && z1 - z0 > 0.003; m.visible = ok; if (!ok) return; m.scale.set(x1 - x0, y1 - y0, z1 - z0); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };
  // дорога к дому справа и тропинка
  { const roadM = new THREE.MeshStandardMaterial({ map: TX.gravel(9).map, color: 0xd8c0a0, roughness: 0.95 });
    for (const [x0, x1, z0, z1] of [[TR.ox1, 90, -7.3, -5.7], [HOUSE.x1 + 1.3, TR.ix1, -7.0, -6.0]]) { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0.009, (z0 + z1) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2, p.getZ(i) / 2); const m = new THREE.Mesh(g, roadM); m.receiveShadow = true; G.add(m); } }
  // камни в срезе
  { const r = rng(21); const stoneM = sm(0x9a8f80, { roughness: 0.9 });
    for (let i = 0; i < 200; i++) { const x = -18 + r() * 36, y = -0.4 - Math.pow(r(), 1.2) * 6.3; if (x > TR.ox0 - 0.2 && x < TR.ox1 + 0.2 && y > -D - 0.2) continue; const st = new THREE.Mesh(new THREE.BoxGeometry(0.06 + r() * 0.14, 0.05 + r() * 0.1, 0.02), stoneM); st.position.set(x, y, 0.005); st.rotation.z = r() * 3; G.add(st); } }

  // ---------- дом, деревья ----------
  const house = makeHouse(); scene.add(house); const door = house.userData.door;
  const trees = [];
  const WC = ['#f2e2c2', '#cfe3f2', '#f4d9a8', '#e8c8c8', '#d8ecc8', '#f6f0e0', '#e0d0f0', '#f8e0b0'], RC = ['#8a3a2a', '#3a5a8a', '#6a3a2a', '#5a6a3a', '#2f6a6a', '#9a4a2a', '#4a4a5a'];
  const NBH = [];
  { let n = 0; const add = (x, z, ry = 0) => { NBH.push([x, z, 4.4 + hash(n * 3) * 1.4, 3.8 + hash(n * 5) * 0.8, WC[n % WC.length], RC[(n * 3) % RC.length], 3 + n * 2, ry]); n++; };
    for (const x of [-26, -14, -2, 10, 22, 34]) add(x, -22);            // ряд позади участка
    for (const x of [16, 27, 38]) add(x, -14);                      // дорога, северная сторона
    for (const x of [16, 27, 38]) add(x, 6.0, Math.PI);             // дорога, южная сторона
    for (const x of [-16, -27]) add(x, -14);                            // слева
    for (const [x, z] of [[-14, 26], [-30, 27]]) add(x, z); }
  { const r = rng(4); const spots = [[-14, -18], [-9, -24], [12, -20], [17, -15], [-20, -12], [22, -26], [4, -28], [-4, -30], [-26, -24], [28, -10], [30, -30], [-38, -18], [-40, -28], [-36, -40], [44, -26], [58, -10], [60, 8], [-46, 14], [6, 28], [-6, 30], [36, -42], [14, 6], [24, 13], [-28, -12], [-40, -16], [32, 2], [8, -36], [-18, -32]];
    spots.filter(([x, z]) => NBH.every((h) => Math.hypot(h[0] - x, h[1] - z) > 6)).forEach(([x, z], i) => { const t = makeBlockyTree(4 + r() * 2.5, 30 + i, [0x4f8a3a, 0x5a9a3a, 0x478a40][i % 3]); t.position.set(x, 0, z); t.rotation.y = r() * 3; scene.add(t); trees.push(t); });
    for (let i = 0; i < 12; i++) { const b = makeBlockyBush(50 + i, 0.9 + r() * 0.5); const a = r() * 6.28; b.position.set(Math.cos(a) * (16 + r() * 12), 0, -6.5 + Math.sin(a) * (12 + r() * 8) - 6); if (b.position.z > -1) b.position.z -= 8; if (Math.abs(b.position.x) < 10 && b.position.z > -16) b.position.x += Math.sign(b.position.x || 1) * 10; scene.add(b); } }
  // ---------- окружение: соседи, заборы, столбы, трава, цветы, облака ----------
  // посёлок: дома с заборами — ряды позади участка, по обе стороны дороги, слева и спереди (не на линии шнура z ≈ −5); южный ряд — без забора у дороги (камера за мамой)
  for (const [x, z, w, d, wc, rc, sd, ry] of NBH) {
    const nh = makeNHouse(w, d, wc, rc, sd); nh.position.set(x, 0, z); nh.rotation.y = ry; scene.add(nh);
    }
  { const r = rng(9); for (let i = 0; i < 12; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 5 - 12 + r() * 3, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } c.position.set(-160 + i * 30 + r() * 10, 45 + r() * 25, -200 - r() * 80); scene.add(c); }
    for (let i = 0; i < 6; i++) { const c = new THREE.Group(); for (let k = 0; k < 5; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 3, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 5 - 10, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } const a = -1.2 + i * 0.45; c.position.set(Math.cos(a) * 220 - 40, 55 + r() * 25, Math.sin(a) * 220); c.lookAt(0, 60, 0); scene.add(c); } }
  const noGrass = (x, z) => (x > TR.ox0 - 0.1 && x < TR.ox1 + 0.1 && z > TR.oz0 - 0.1 && z < 0.1 && !(x > TR.ix0 + 0.1 && x < TR.ix1 - 0.1 && z > TR.iz0 + 0.1 && z < TR.iz1 - 0.1)) || (Math.abs(x) < NX + 0.1 && z > -0.1)
    || (x > HOUSE.x0 - 0.2 && x < HOUSE.x1 + 1.4 && z > HOUSE.z0 - 0.2 && z < HOUSE.z1 + 0.2) || (x > TR.ox1 && z > -7.4 && z < -5.6) || (x > HOUSE.x1 && x < TR.ix1 && z > -7.1 && z < -5.9);
  { const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
    const N = 60000; const gr = new THREE.InstancedMesh(bladeG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }), N); const col = new THREE.Color(); const r = rng(N); let n = 0; const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44];
    const put = (x, z) => { if (noGrass(x, z)) return; qq.setFromEuler(eul.set((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, -0.01, z), qq, V3(1, (0.1 + r() * 0.16) * 1.15, 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; };
    for (let i = 0; i < 45000 && n < N; i++) put(-16 + r() * 32, -22 + r() * 30);           // вокруг дома
    for (let i = 0; i < 9000 && n < N; i++) { const a = r() * 6.283, rr = 9 * Math.pow(r(), 0.75); put(TREE.x + Math.cos(a) * rr, TREE.z + Math.sin(a) * rr); } // у дерева с колокольчиком
    for (let i = 0; i < 20000 && n < N; i++) put(-40 + r() * 80, -30 + r() * 45);
    gr.count = n; gr.receiveShadow = true; gr.frustumCulled = false; G.add(gr);
    const fl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 700); let nf = 0; const fc = [0xffffff, 0xffe066, 0xc77dff, 0xff6b6b, 0x74c0fc];
    for (let i = 0; i < 1400 && nf < 700; i++) { const far = i % 3 === 0; const fa = r() * 6.283, fr = 8 * Math.sqrt(r()); const x = far ? TREE.x + Math.cos(fa) * fr : -18 + r() * 36, z = far ? TREE.z + Math.sin(fa) * fr : -22 + r() * 30; if (noGrass(x, z)) continue; m4.makeTranslation(x, 0.16 + r() * 0.12, z); fl.setMatrixAt(nf, m4); fl.setColorAt(nf, col.setHex(fc[i % 5])); nf++; } fl.count = nf; fl.frustumCulled = false; G.add(fl); }
  // дерево с колокольчиком «в 100 м» (левее, далеко)
  const bellTree = makeBlockyTree(7, 77, 0x4f8a3a); bellTree.position.set(TREE.x, 0, TREE.z); bellTree.userData.crown.position.y = 5.9; bellTree.userData.crown.position.x = -0.6; { const tr = bellTree.children[0]; tr.scale.y = 6.3 / 4.2; tr.position.y = 3.15; } scene.add(bellTree);
  box(bellTree, 2.05, 0.16, 0.16, sm(0x6b4426, { roughness: 0.9 }), 1.02, TREE.branchY, 0, 0.03).castShadow = true;
  const bell = makeBell(); bell.position.set(BELL.x, BELL.y + 0.04, BELL.z); scene.add(bell); const bellPiv = bell.userData.pivot;
  const cordA = V3(BELL.x, BELL.y - 0.46, BELL.z), cordB = V3(WINDOW.x + 0.15, 1.52, WINDOW.z - 0.55);
  const cord = makeCord(cordA, cordB, 1.1); scene.add(cord);

  // ---------- ров: колья, шифер, осыпь ----------
  const STK = []; // [x, z, order 0..1 (передний отрезок), front?]
  { const rows = (x0, x1, z0, z1, along) => { const L = along === 'x' ? x1 - x0 : z1 - z0; const n = Math.floor(L / 0.55);
      for (let i = 0; i < n; i++) for (const q of [0.25, 0.75]) { const u = (i + 0.5) / n + (q > 0.5 ? 0.25 / n : 0); const x = along === 'x' ? x0 + u * L : x0 + q * (x1 - x0); const z = along === 'x' ? z0 + q * (z1 - z0) : z0 + u * L;
        if (x > 4.3 && z > -8.4 && z < -4.4) continue; // под мостом — свободно
        STK.push([x + (hash(i * 3 + q * 7) - 0.5) * 0.08, z + (hash(i * 5 + q) - 0.5) * 0.08, along === 'x' && z > -2.01 ? (x - TR.ox0) / (TR.ox1 - TR.ox0) : -1]); } };
    rows(TR.ox0 + 0.1, TR.ox1 - 0.1, TR.iz1, TR.oz1, 'x'); rows(TR.ox0, TR.ix0, TR.oz0, TR.iz1, 'z'); rows(TR.ix1, TR.ox1, TR.oz0, TR.iz1, 'z'); rows(TR.ix0, TR.ix1, TR.oz0, TR.iz0, 'x'); }
  const stakes = new THREE.InstancedMesh(stakeGeo(), new THREE.MeshStandardMaterial({ map: TX.planks(51, ['#b8844c', '#a87440', '#c08c52', '#9a6a3a']).map, roughness: 0.85 }), STK.length);
  stakes.castShadow = true; stakes.receiveShadow = true; stakes.frustumCulled = false; scene.add(stakes);
  const SLT = []; // [x, z, ry, width, order (передняя стенка острова 0..1, иначе −1)]
  { const wall = (x0, z0, x1, z1, ry, front = false) => { const L = Math.hypot(x1 - x0, z1 - z0); const n = Math.ceil(L / 0.95); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; SLT.push([lerp(x0, x1, u), lerp(z0, z1, u), ry, L / n * 1.03, front ? u : -1]); } };
    const o = 0.04;
    wall(TR.ix0, TR.iz1 + o, TR.ix1, TR.iz1 + o, 0, true);                 // передняя стенка острова (лицом к камере)
    wall(TR.ix0, TR.iz0 - o, TR.ix1, TR.iz0 - o, Math.PI);                   // задняя стенка острова
    wall(TR.ix0 - o, TR.iz0, TR.ix0 - o, TR.iz1, -Math.PI / 2); wall(TR.ix1 + o, TR.iz0, TR.ix1 + o, TR.iz1, Math.PI / 2);
    wall(TR.ox0 + o, TR.oz0, TR.ox0 + o, TR.oz1, Math.PI / 2); wall(TR.ox1 - o, TR.oz0, TR.ox1 - o, TR.oz1, -Math.PI / 2);
    wall(TR.ox0, TR.oz0 + o, TR.ox1, TR.oz0 + o, 0); }
  const slates = new THREE.InstancedMesh(slateGeo(), slateMat(), SLT.length); slates.castShadow = true; slates.receiveShadow = true; slates.frustumCulled = false; scene.add(slates);
  const crumbs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.07, 0.08), new THREE.MeshStandardMaterial({ color: 0xa8784e, roughness: 1 }), 40); crumbs.frustumCulled = false; scene.add(crumbs);
  const clods = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.08, 0.09), new THREE.MeshStandardMaterial({ color: 0x9a6a42, roughness: 1 }), 30); clods.frustumCulled = false; scene.add(clods);

  // ---------- доски, мост, петли, лебёдка, рычаг ----------
  const planks = [makePlank(2.9), makePlank(2.9)]; planks.forEach((p) => scene.add(p)); const PZ = [-6.33, -6.67];
  const bridge = makeBridge(); scene.add(bridge); const deck = bridge.userData.deck;
  const hinges = makeHinges(); scene.add(hinges);
  const winch = makeWinch(); scene.add(winch);
  const lever = makeLever(); lever.position.y = 0; scene.add(lever);
  const ropes = [makeRopeSeg(0.038), makeRopeSeg(0.038)]; ropes.forEach((r) => scene.add(r));
  // ---------- замок ----------
  const towers = [[-2.75, -4.25], [2.75, -4.25], [-2.75, -8.75], [2.75, -8.75]].map(([x, z], i) => { const t = makeTower(4.8, 1.35); t.position.set(x, 0, z); t.rotation.y = i % 2 ? 0 : Math.PI / 2; scene.add(t); return t; });
  const walls = [[0, -2.27, 8.6, 0], [0, -10.23, 8.6, 0], [-4.27, -6.25, 7.95, Math.PI / 2], [4.25, -8.85, 2.8, Math.PI / 2], [4.25, -3.88, 3.3, Math.PI / 2]].map(([x, z, len, ry]) => { const w = makeWallRun(len); w.position.set(x, 0, z); w.rotation.y = ry; scene.add(w); return w; });

  const towerK = (i, ts) => easeOutBack(seg(ts, T_CASTLE + i * 0.18, T_CASTLE + i * 0.18 + 0.6), 1.6);
  const towerTop = (i, ts) => Math.max(0, towerK(i, ts)) * 5.0;
  // ---------- персонажи ----------
  const sq = { eyeStyle: 'square', top: 'tee', neck: 0.015 };
  const hero = makeMainHero(); // главный герой — всегда он (src/blocky.js, docs/main_hero.jpg)
  const mom = new BlockyChar({ top: 'shirt', coat: '#c85a9a', cuff: '#c85a9a', skirt: '#3a3a6a', pants: '#e8b896', shoes: '#5a2a3a', hair: '#5a3418', hairStyle: 'long', browColor: '#4a2a14', eyeColor: '#6a4a2a', skin: '#f2c49b' });
  mom.group.scale.setScalar(0.76);
  const Z = []; for (let i = 0; i < 22; i++) { const z = makeZombie(i); z.group.scale.setScalar(0.74 * (0.96 + hash(i * 9) * 0.08)); scene.add(z.group); Z.push(z); }
  for (const p of [hero, mom]) { scene.add(p.group); p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); return obj; };
  const shovel = holdIn(makeShovel(), hero, 1, 0.35);
  const mallet = holdIn((() => { const g = new THREE.Group(); box(g, 0.045, 0.55, 0.045, sm(0x9a6a3a), 0, -0.2, 0); box(g, 0.24, 0.13, 0.13, metal(0x4a4c50, 0.4), 0, -0.48, 0, 0.02); shadowAll(g); g.scale.setScalar(1.5); return g; })(), hero, 0, -Math.PI / 2);
  const momBag = holdIn((() => { const g = new THREE.Group(); box(g, 0.3, 0.3, 0.14, sm(0x3a5a8a), 0, -0.24, 0.05, 0.02); box(g, 0.04, 0.14, 0.04, sm(0x2a3a5a), 0, -0.05, 0.05); shadowAll(g); return g; })(), mom, 1, 0);

  // ---------- пост-обработка ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  const dissolve = makeDissolve(renderer, composer, W, Hh); const CUTS = CK.filter((k) => k[4] === 'cut').map((k) => k[0]);
  composer.addPass(new RenderPass(scene, cam)); composer.addPass(new ShaderPass(ClampShader));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.32, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new ZombieHUD(renderer, W, Hh, DURATION);
  applyStyle4({ scene, renderer, composer, grade, bloom, W, H: Hh, hud, skipCubify: [cord, stakes, slates] });
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

  // ---------- позы и утилиты ----------
  const place = (ch, x, y, z, ry, rx = 0, rz = 0) => { ch.group.visible = true; ch.group.position.set(x, y, z); ch.group.rotation.set(rx, ry, rz, 'YXZ'); };
  const hide = (ch) => { ch.group.visible = false; ch.group.position.set(0, -60, 0); };
  const talk = (t) => (Math.sin(t * 19) > -0.1 ? 'open' : 'smile');
  const DIG = (ts) => { const sw = Math.sin(ts * 10); return { spine: [0.45 + sw * 0.15, 0, 0], armR: [1.0 + sw * 0.45, 0.1, 0], elbowR: 0.5, armL: [0.8 + sw * 0.45, -0.1, 0], elbowL: 0.6, kneeR: 0.35, kneeL: 0.35, hipY: -0.07, legR: [0.25, 0.05], legL: [0.35, 0.05], head: [-0.1, 0, 0] }; };
  const KNEEL = { legR: [0.15, 0.1], legL: [1.2, 0.1], kneeR: 1.95, kneeL: 1.45, hipY: -0.5, spine: [0.3, 0, 0] };
  const HAMMER = (ts, base = {}) => { const u = (ts * 2.6) % 1; const a = u < 0.6 ? lerp(-0.3, 2.6, smooth(u / 0.6)) : lerp(2.6, -0.3, easeIn((u - 0.6) / 0.4)); return { ...base, armR: [a, 0.15, 0], elbowR: 0.3, armL: [0.5, 0.2, 0], elbowL: 0.8 }; };
  const gY = (x, z) => { // высота пола героя/мамы: крыльцо, доски, мост
    if (x > HOUSE.x1 && x < HOUSE.x1 + 1.0 && z > HOUSE.doorZ - 0.95 && z < HOUSE.doorZ + 0.95) return 0.16;
    return 0; };

  // ---------- зомби ----------
  const zUpdate = (i, t, ts) => {
    const z = Z[i]; const ph = ts * 4.2 + i * 1.7, sw = ts * 0.9 + i;
    const face = (Math.sin(ts * 2.3 + i * 2.1) > 0.3) ? 'open' : 'closed';
    const toward = (x, zz, tx, tz) => Math.atan2(tx - x, tz - zz);
    // хук: толпа вокруг дома
    if (ts < 3.2 && i < 18 + 4) {
      const [bx, bz] = RING_A[i];
      if (i === 0) { const u = smooth(seg(ts, 0.0, 0.42)); place(z, bx, 0, lerp(-3.6, -2.75, u), 0); z.pose({ ...zombiePose(walkPose, ts * 7, 1, sw, 1.08), spine: [0.25 * u, 0, 0], head: [-0.15, 0, 0.08] }); z.zface(ts < 0.9 ? 'roar' : face); return; }
      if (i <= 3) { const bang = Math.sin(ts * 9 + i * 2); place(z, bx, gY(bx, bz), bz, -Math.PI / 2); z.pose({ armR: [1.6 + 0.55 * Math.max(0, bang), 0.05, 0], armL: [1.6 + 0.55 * Math.max(0, -bang), 0.1, 0], elbowR: 0.2, elbowL: 0.2, spine: [0.15 + 0.08 * Math.abs(bang), 0, 0], head: [0.1, 0, 0.12 * Math.sin(sw)] }); z.zface(Math.abs(bang) > 0.5 ? 'roar' : 'open'); return; }
      const d = Math.min(1.6, ts * 0.45); const dx = -bx, dz = -6.5 - bz, L = Math.hypot(dx, dz) || 1; const x = bx + dx / L * d, zz = bz + dz / L * d;
      place(z, x, 0, zz, toward(x, zz, 0, -6.5)); z.pose(zombiePose(walkPose, ph, 1, sw)); z.zface(face); return;
    }
    if (i < 18) {
      const bankOn = (ts > 16.8 && ts < 21.15) || ts > 41.95;
      if (!bankOn) { hide(z); return; }
      const [bx, bz] = BANK[i]; const fac = toward(bx, bz, 0, -6.5);
      if (ts < T_GO || ts > 41.95) { const k = ts > 41.95 ? 1 : 1; place(z, bx + Math.sin(sw) * 0.05, 0, bz, fac); z.pose(zombiePose(walkPose, ph * 0.5, 0.35 * k, sw, 1.0)); z.zface(face);
        if (ts > T_RING && ts < T_GO) { z.head.rotation.y += 0.9 * smooth(seg(ts, T_RING + 0.3, T_RING + 0.8)) * (bx > 0 ? 1 : 1); } return; }
      // уходят на звук: левые и задние — влево, правые — назад и влево
      const u = ts - T_GO; const right = bx > 6; const sp = 2.6;
      let x = bx, zz = bz, ry; if (right) { zz = bz - sp * u; ry = Math.PI; } else { x = bx - sp * u; ry = -Math.PI / 2; }
      place(z, x, 0, zz, lerp(fac, ry, smooth(seg(u, 0, 0.35)))); z.pose(zombiePose(walkPose, ts * 6 + i, 1, sw, 0.9)); z.zface('open'); return;
    }
    // 18–21: идут за мамой
    const F = FOL[i - 18];
    if (ts < T_MOM) { hide(z); return; }
    let x = Math.max(F.stop, F.start - FOL_V * (ts - T_MOM)); let zz = F.z, y = 0, ry = -Math.PI / 2; let walking = x > F.stop + 0.01; let rx = 0;
    const fallTo = (x0, z0, t0, zEnd) => { const u = seg(ts, t0, t0 + 0.6); const yy = lerp(0.07, -D + 0.17, easeIn(u)); place(z, x0 + 0.2 * u, yy, lerp(z0, zEnd, u), -Math.PI / 2 * (1 - u), -Math.PI / 2 * smooth(u * 1.3)); z.pose(zombiePose(walkPose, 0, 0, sw, 1.1)); z.zface('open', u > 0.9 ? 'x' : 'open'); };
    if (i === 18 && ts > 28.5) { x = lerp(F.stop, 5.7, smooth(seg(ts, 28.5, 29.95))); y = x < 7.05 ? 0.07 : 0; walking = ts < 29.95;
      if (ts > 30.15) { fallTo(5.5, zz, 30.15, -6.0); return; } }
    if (i === 19 && ts > 29.1) { x = lerp(F.stop, 6.75, smooth(seg(ts, 29.1, 30.0))); y = x < 7.05 ? 0.07 : 0; walking = ts < 30.0;
      if (ts > 30.25) { fallTo(6.0, zz, 30.25, -4.6); return; } }
    if (i === 20 && ts > 37.6) { // за мамой на мост
      x = ts < 38.75 ? F.stop : lerp(7.75, 5.6, smooth(seg(ts, 38.75, 39.95))); zz = lerp(F.z, -6.4, smooth(seg(ts, 38.0, 38.75))); y = x < BRIDGE.x + BRIDGE.L ? BRIDGE.T : 0; walking = ts < 39.95 && ts > 38.0;
      if (ts > T_RISE) { const u = seg(ts, T_RISE, T_RISE + 0.75); const a = Math.PI / 2 * easeOutBack(seg(ts, T_RISE, T_RISE + 0.45), 1.2);
        const xx = lerp(5.6, 5.5, u), yy = u < 0.25 ? BRIDGE.T + Math.sin(Math.min(a, 1.2)) * 1.1 : lerp(BRIDGE.T + 1.0, -D + 0.17, easeIn(seg(u, 0.25, 1)));
        place(z, xx + 0.5 * Math.sin(u * Math.PI), yy, lerp(-6.4, -7.6, u), -Math.PI / 2 * (1 - u), -Math.PI / 2 * smooth(u * 1.2)); z.pose(zombiePose(walkPose, 0, 0, sw, 1.2)); z.zface('roar', u > 0.95 ? 'x' : 'open'); return; } }
    if (i === 21 && ts > 37.6) { x = lerp(F.stop, 6.9, smooth(seg(ts, 38.9, 39.9))); zz = lerp(F.z, -5.95, smooth(seg(ts, 38.9, 39.9))); walking = ts > 38.9 && ts < 39.9; }
    place(z, x, y, zz, ry, rx);
    if (i === 21 && ts > 40.45 && ts < 41.95) { const k = wobble(ts, 40.48, 3, 4); z.pose({ ...zombiePose(walkPose, 0, 0, sw, 0.8), spine: [-0.25 * Math.abs(k) - 0.1, 0, 0], head: [-0.35 * Math.abs(k) - 0.1, 0.2 * k, 0] }); z.zface('open', ts > 40.6 && ts < 41.4 ? 'x' : 'open'); return; }
    z.pose(zombiePose(walkPose, walking ? ts * 5 + i : ph * 0.4, walking ? 1 : 0.3, sw, 1.0)); z.zface(face);
  };

  // ---------- герой ----------
  let heroProp = null;
  const heroUpdate = (t, ts) => {
    shovel.visible = false; mallet.visible = false; let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null };
    if (ts < T_DIG - 0.15) { hide(hero); return; }
    if (ts < 5.45) { place(hero, 0.7, -depth(ts) + 0.0, -1.0, 0.55); p = DIG(ts); shovel.visible = true; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    else if (ts < 6.95) { place(hero, 3.3, -D, -1.0, -0.35); p = { armR: [1.4, 0.4, 0], elbowR: 0.1, armL: [0.2, 0.1, 0], head: [0, -0.3, 0] }; f = { eyes: 'open', mouth: talk(ts), brow: 'up' }; }
    else if (ts < 8.6) { place(hero, -1.45, -D, -1.0, -Math.PI / 2); p = HAMMER(ts, { spine: [0.35, 0, 0], kneeR: 0.3, kneeL: 0.3, hipY: -0.05 }); mallet.visible = true; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    else if (ts < 10.75) { place(hero, 1.6, -D, -1.25, Math.PI * 0.82); const push = Math.sin(ts * 7) * 0.05; p = { armR: [1.45 + push, 0.12, 0], elbowR: 0.25, armL: [1.45 - push, 0.12, 0], elbowL: 0.25, spine: [0.15, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
    else if (ts < 13.2) { place(hero, -1.25, 0, -3.1, 0.15); p = { armR: [0.4, 0.9, 0], elbowR: 1.4, armL: [0.4, 0.9, 0], elbowL: 1.4, head: [0.1, 0.25 * Math.sin(ts * 3), 0.12] }; f = { eyes: 'open', mouth: 'frown', brow: 'worried' }; }
    else if (ts < 15.5) { place(hero, BELL.x + 0.15, 0, BELL.z + 0.62, Math.PI * 0.92); const tie = Math.sin(ts * 9) * 0.12; p = { armR: [2.75 + tie, 0.15, 0], elbowR: 0.55, armL: [2.75 - tie, 0.15, 0], elbowL: 0.55, head: [-0.45, 0, 0] }; f = { eyes: 'open', mouth: 'smile', brow: null }; }
    else if (ts < 21.12) { // в окне со шнуром
      place(hero, HOUSE.winX + 0.15, 0.3, HOUSE.z1 - 0.72, 0); const pull = ts > T_PULL ? smooth(seg(ts, T_PULL, T_PULL + 0.18)) * (1 - smooth(seg(ts, T_PULL + 0.5, T_PULL + 0.9))) : 0;
      p = { armR: [1.3 - pull * 1.1, 0.1, 0], elbowR: 0.4 + pull * 0.6, armL: [0.3, 0.1, 0], spine: [-0.1 * pull, 0, 0] };
      f = ts < T_PULL ? { eyes: 'open', mouth: 'smile', brow: null } : ts < T_GO ? { eyes: 'open', mouth: 'grin', brow: 'up' } : { eyes: 'happy', mouth: 'grin', brow: null };
      if (ts > 16.8 && ts < T_PULL) f = { eyes: 'open', mouth: 'frown', brow: 'worried' }; }
    else if (ts < 26.06) { place(hero, 3.25, 0.16, -6.95, ts < 22.2 ? 0.9 : Math.PI / 2); p = ts < 22.2 ? { armR: [2.3, 0.3, 0], elbowR: 1.6, armL: [0.2, 0.1, 0] } : {}; f = ts < 22.2 ? { eyes: 'happy', mouth: 'grin', brow: null } : ts > 24.6 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'open', mouth: 'smile', brow: null }; }
    else if (ts < 27.6) { place(hero, 3.55, 0.16, -6.5, Math.PI / 2); const th = seg(ts, T_THROW - 0.25, T_THROW + 0.35); p = { armR: [lerp(0.6, 2.2, th) - (ts > T_THROW + 0.35 ? 0.9 * seg(ts, T_THROW + 0.35, T_THROW + 0.7) : 0), 0.2, 0], elbowR: 0.4, armL: [lerp(0.6, 2.2, th), 0.2, 0], elbowL: 0.4, spine: [0.25 - th * 0.35, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    else if (ts < 29.9) { place(hero, 3.3, 0.16, -7.3, Math.PI / 2); p = { armR: [0.9, 0.2, 0], elbowR: 0.5, armL: [0.3, 0.1, 0] }; f = ts > 28.6 ? { eyes: 'wide', mouth: 'scream', brow: 'up' } : { eyes: 'open', mouth: talk(ts), brow: null }; }
    else if (ts < 31.48) { place(hero, 3.62, 0.16, -6.55, Math.PI / 2); const k = seg(ts, T_KICK, T_KICK + 0.2) * (1 - seg(ts, T_KICK + 0.35, T_KICK + 0.6)); p = { legR: [1.3 * k, 0.05], kneeR: 0.2, spine: [-0.25 * k, 0, 0], armR: [0.6 * k, 0.5, 0], armL: [0.6 * k, 0.5, 0] }; f = ts > T_KICK + 0.6 ? { eyes: 'happy', mouth: 'grin', brow: null } : { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
    else if (ts < 35.55) { place(hero, 3.75, 0, -7.55, Math.PI / 2 + 0.25); p = HAMMER(ts, KNEEL); mallet.visible = true; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    else if (ts < 38.0) { place(hero, 3.12, 0.16, -5.62, Math.PI / 2 - 0.4); const c = ts * 7; p = { armR: [2.4 + Math.sin(c) * 0.35, 0.1, 0], elbowR: 0.5 + Math.cos(c) * 0.3, armL: [2.4 + Math.sin(c) * 0.35, -0.05, 0], elbowL: 0.5 + Math.cos(c) * 0.3, head: [-0.35, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
    else if (ts < 42.3) { place(hero, LEVER.x + 0.02, 0, LEVER.z + 0.5, Math.PI); const pull = smooth(seg(ts, T_LEVER, T_LEVER + 0.3));
      p = { armR: [lerp(0.75, 0.35, pull), 0.1, 0], elbowR: lerp(0.3, 0.9, pull), armL: [lerp(0.75, 0.35, pull), -0.05, 0], elbowL: lerp(0.3, 0.9, pull), spine: [lerp(0.15, -0.2, pull), 0, 0], hipY: -0.03 };
      if (ts > 41.0) p = { armR: [2.8, 0.3, 0], elbowR: 0.2, armL: [2.8, 0.3, 0], elbowL: 0.2 };
      f = ts > 40.6 ? { eyes: 'happy', mouth: 'grin', brow: null } : { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    else { place(hero, 2.75, towerTop(1, ts), -4.25, 0.55); const w = Math.sin(ts * 8); p = { armR: [2.7 + w * 0.25, 0.4, 0], elbowR: 0.2, armL: [2.7 - w * 0.25, 0.4, 0], elbowL: 0.2 }; f = { eyes: 'happy', mouth: 'grin', brow: null }; }
    hero.pose(p); hero.setFace(f);
  };
  // ---------- мама ----------
  const momUpdate = (t, ts) => {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; momBag.visible = true;
    if (ts < T_MOM) { hide(mom); return; }
    if (ts < 23.75) { const x = momRoadX(ts); place(mom, x, 0, -6.5, -Math.PI / 2); p = walkPose(ts * 8, 0.45); f = { eyes: 'open', mouth: 'smile', brow: null }; }
    else if (ts < T_CROSS) { place(mom, 7.3, 0, -6.5, -Math.PI / 2); const shock = ts > 24.5; p = shock ? { armR: [0.6, 0.9, 0], elbowR: 1.3, armL: [0.6, 0.9, 0], elbowL: 1.3, head: [0.35, 0, 0], spine: [0.15, 0, 0] } : { head: [0.4 * seg(ts, 23.8, 24.3), 0, 0] }; f = shock ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'open', mouth: 'o', brow: 'worried' }; if (ts > 26.4) { p = { armR: [0.3, 0.1, 0], armL: [0.3, 0.1, 0] }; f = { eyes: 'open', mouth: 'smile', brow: 'up' }; } }
    else if (ts < 28.45) { const u = smooth(seg(ts, T_CROSS, 28.45)); const x = lerp(7.3, 3.15, u), zz = lerp(-6.5, -5.95, smooth(seg(ts, 28.1, 28.45))); place(mom, x, x > 4.2 && x < 7.1 ? 0.07 : gY(x, zz), zz, -Math.PI / 2); p = walkPose(ts * 11, 0.6, 0.6); f = { eyes: 'wide', mouth: 'open', brow: 'up' }; }
    else if (ts < 31.35) { place(mom, 3.15, 0.16, -5.95, Math.PI / 2 - 0.3); p = ts > 28.6 && ts < 30.3 ? { armR: [1.5, 0.5, 0], elbowR: 1.8, armL: [1.5, 0.5, 0], elbowL: 1.8, head: [0, 0.1, 0] } : { armR: [0.3, 0.1, 0] }; f = ts > 28.6 && ts < 30.3 ? { eyes: 'wide', mouth: 'scream', brow: 'up' } : { eyes: 'happy', mouth: 'grin', brow: null }; }
    else if (ts < 37.6) { hide(mom); return; }
    else if (ts < 39.15) { const u = smooth(seg(ts, T_MOMIN, 39.1)); const x = lerp(7.9, 2.0, u); const zz = -6.5; let y = 0; if (x > BRIDGE.x && x < BRIDGE.x + BRIDGE.L) y = BRIDGE.T; else y = gY(x, zz);
      place(mom, x, y, zz, -Math.PI / 2); p = ts > T_MOMIN ? walkPose(ts * 10, 0.5, 0.3) : {}; f = { eyes: 'open', mouth: 'smile', brow: 'up' }; }
    else if (ts < 42.3) { hide(mom); return; }
    else { place(mom, -2.75, towerTop(0, ts), -4.25, 0.25); const w = Math.sin(ts * 7 + 1); p = { armR: [2.6 + w * 0.3, 0.3, 0], elbowR: 0.3, armL: [0.3, 0.1, 0] }; f = { eyes: 'happy', mouth: 'grin', brow: null }; }
    mom.pose(p); mom.setFace(f);
  };

  // ---------- камера: особые участки ----------
  const ropeTip = (ts) => cord.userData.curve.getPoint(smooth(seg(ts, T_ROPE0, T_ROPE1)));
  const rDir = cordB.clone().sub(cordA).setY(0).normalize(), rSide = V3(-rDir.z, 0, rDir.x); // сбоку-спереди от верёвки
  const ropeCam = (ts) => { const p = ropeTip(ts); const c = p.clone().addScaledVector(rSide, 4.2).addScaledVector(rDir, -3.2); const g = p.clone().addScaledVector(rDir, 0.3);
    return [ts, [c.x, Math.max(1.6, p.y + 0.7), c.z], [g.x, p.y - 0.1, g.z], 44]; };
  const momCam = (ts) => { const x = momRoadX(ts); return [ts, [x + 2.6, 1.55, -6.5 + 4.4], [x - 1.0, 0.9, -6.5], 46]; };
  const keyAt = (tk) => CK.find((c) => c[0] === tk);
  function camAt(t) {
    if (t >= 22.45 && t <= 23.9) return momCam(t);
    if (t > 22.1 && t < 22.45) { const u = seg(t, 22.1, 22.45); return lerpK(keyAt(22.1), momCam(22.45), u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, t); }
    if (t > 23.9 && t < 24.2) return lerpK(momCam(23.9), keyAt(24.2), smoother(seg(t, 23.9, 24.2)), t);
    if (t > 14.85 && t < 15.2) return lerpK(keyAt(14.85), ropeCam(15.2), smoother(seg(t, 14.85, 15.2)), t);
    if (t >= 15.2 && t <= 16.3) return ropeCam(t);
    if (t > 16.3 && t < 16.8) return lerpK(ropeCam(16.3), keyAt(16.8), smoother(seg(t, 16.3, 16.8)), t);
    return keysAt(CK, t);
  }

  return {
    render(t) {
      const ts = DBT || t; const [, cpos, ctgt] = camAt(t); notchFill.visible = !(t > 4.6 && t < 11.0);
      skyMat.uniforms.top.value.setHex(STYLE4.skyTop); skyMat.uniforms.hor.value.setHex(STYLE4.skyHor); scene.fog.color.copy(skyMat.uniforms.hor.value);
      sun.target.position.set(ctgt[0], 0, ctgt[2]); sun.position.copy(sun.target.position).add(SUN_OFF);
      pitFill.intensity = cpos[1] < 0.2 ? 0.8 : 0.12;
      // ---- ров ----
      const dep = ts > 5.3 ? D : depth(ts);
      RINGS.forEach((c, i) => setBox(fills[i], c[0], c[1], -D, -dep, c[2], c[3]));
      ringGrass.forEach((m) => (m.visible = dep < 0.005));
      // колья
      STK.forEach(([x, z, ord], i) => { const t0 = ord >= 0 ? T_STAKE + ord * 1.25 : T_STAKE; const k = easeOutBack(seg(ts, t0, t0 + 0.22), 2.2); const s = Math.max(0.001, k);
        m4.compose(tmp.set(x, -D + (ts > t0 && ts < t0 + 0.22 ? 0.25 * (1 - seg(ts, t0, t0 + 0.22)) : 0), z), qq.setFromEuler(eul.set(0, i * 0.7, 0)), tmp2.set(s > 0.01 ? 1 : 0.001, s, s > 0.01 ? 1 : 0.001)); stakes.setMatrixAt(i, m4); });
      stakes.instanceMatrix.needsUpdate = true; stakes.visible = ts > T_STAKE - 0.05;
      // шифер
      SLT.forEach(([x, z, ry, w, ord], i) => { const t0 = ord >= 0 ? T_SLATE + ord * 0.75 : T_SLATE; const u = seg(ts, t0, t0 + 0.2); const vis = ts > t0;
        const tilt = (1 - easeOut(u)) * 1.1; m4.compose(tmp.set(x, -D, z), qq.setFromEuler(eul.set(tilt * 0.6, ry, 0, 'YXZ')), tmp2.set(vis ? w : 0.001, vis ? 1 : 0.001, 1)); slates.setMatrixAt(i, m4); });
      slates.instanceMatrix.needsUpdate = true; slates.visible = ts > T_SLATE;
      // осыпь стенки (до шифера) и комья при копании
      { const on = ts > 8.7 && ts < 9.75; crumbs.visible = on; if (on) { for (let i = 0; i < 40; i++) { const t0 = 8.72 + hash(i) * 0.5; const u = Math.max(0, ts - t0); const x0 = -0.2 + hash(i * 3) * 3.2, y0 = -0.25 - hash(i * 5) * 0.9; const y = Math.max(-D + 0.04, y0 - 4.9 * u * u); m4.compose(tmp.set(x0 + u * 0.15, y, TR.iz1 + 0.06 + u * 0.5 * hash(i * 7)), qq.setFromEuler(eul.set(u * 6 + i, i, 0)), tmp2.setScalar(0.7 + hash(i * 11))); crumbs.setMatrixAt(i, m4); } crumbs.instanceMatrix.needsUpdate = true; } }
      { const on = ts > T_DIG && ts < 5.4; clods.visible = on; if (on) { const o = V3(0.95, -depth(ts) + 0.2, -0.85); for (let i = 0; i < 30; i++) { const u = ((ts * 1.5 + hash(i)) % 1); const v = V3(1.0 + hash(i * 3) * 1.4, 3.4 + hash(i * 5) * 1.8, -0.5 - hash(i * 7) * 1.2); m4.compose(tmp.set(o.x + v.x * u, Math.max(-D, o.y + v.y * u - 4.9 * u * u), o.z + v.z * u), qq.setFromEuler(eul.set(i + ts * 3, i * 2, 0)), tmp2.setScalar(1)); clods.setMatrixAt(i, m4); } clods.instanceMatrix.needsUpdate = true; } }
      // ---- колокольчик и шнур ----
      { const ring = ts > T_RING ? Math.sin((ts - T_RING) * 13) * 0.55 * Math.exp(-(ts - T_RING) * 0.9) : 0; const tug = ts > T_PULL && ts < T_RING ? Math.sin((ts - T_PULL) * 9) * 0.25 * seg(ts, T_PULL, T_PULL + 0.3) : 0;
        bellPiv.rotation.z = ring + tug; bell.visible = ts > 14.15 || ts > 16; const k = easeOutBack(seg(ts, 14.15, 14.45), 2); bell.scale.setScalar(ts > 14.45 ? 1 : Math.max(0.001, k));
        const u = smooth(seg(ts, T_ROPE0, T_ROPE1)); cord.visible = u > 0.002; cord.geometry.setDrawRange(0, Math.floor(u * 240) * 6 * 6); }
      // ---- дверь ----
      { let a = 0; if (ts < 3.2 && ts > 1.6) a = -0.05 * Math.abs(Math.sin(ts * 9)) - (ts > T_DOOR ? 0.04 * wobble(ts, T_DOOR, 6, 5) : 0); if (ts > 38.65 && ts < 39.75) a = 1.3 * smooth(seg(ts, 38.65, 38.9)) * (1 - smooth(seg(ts, 39.35, 39.7))); door.rotation.y = a; }
      // ---- доски ----
      planks.forEach((pk, i) => { const t0 = T_THROW + i * 0.14; const fin = V3(4.2, 0.0, PZ[i]);
        if (ts < t0 || ts > 31.8) { pk.visible = false; return; } pk.visible = true;
        if (ts < t0 + 0.55) { const u = seg(ts, t0, t0 + 0.55); pk.position.set(lerp(3.3, fin.x, u), lerp(1.0, fin.y, u) + Math.sin(u * Math.PI) * 0.55, lerp(-6.5, fin.z, u)); pk.rotation.set(0, 0, (1 - u) * 0.45); }
        else if (ts < T_KICK + 0.1) { pk.position.copy(fin); pk.rotation.set(0, 0, ts < t0 + 0.75 ? wobble(ts, t0 + 0.55, 5, 9) * 0.04 : 0); }
        else { const u = seg(ts, T_KICK + 0.1 + i * 0.06, T_KICK + 0.7 + i * 0.06); pk.position.set(lerp(fin.x, 4.55, u) + 0.35 * Math.sin(u * Math.PI) * 0, lerp(0, -D + 0.05, easeIn(u)), fin.z); pk.rotation.set(0, 0, 0.85 * smooth(u)); } });
      // ---- мост, петли, верёвки, лебёдка, рычаг ----
      { const bOn = ts > T_BUILD; bridge.visible = bOn; const pk = easeOutBack(seg(ts, T_BUILD, T_BUILD + 0.4), 1.8); bridge.scale.setScalar(bOn ? Math.max(0.001, Math.min(1.1, pk)) : 0.001); if (ts > T_BUILD + 0.4) bridge.scale.setScalar(1);
        if (bOn && ts < T_BUILD + 0.4) bridge.position.y = (1 - pk) * 0.6; else bridge.position.y = 0;
        const raise = ts > T_RISE ? easeOutBack(seg(ts, T_RISE, T_RISE + 0.45), 1.1) : 0; bridge.rotation.z = Math.PI / 2 * Math.min(1.04, raise) - (ts > T_RISE + 0.45 ? 0.03 * wobble(ts, T_RISE + 0.45, 5, 6) : 0);
        hinges.visible = ts > T_HINGE; hinges.scale.setScalar(ts > T_HINGE + 0.3 ? 1 : Math.max(0.001, easeOutBack(seg(ts, T_HINGE, T_HINGE + 0.3), 2.5)));
        const wOn = ts > 36.95; winch.visible = wOn; winch.scale.setScalar(ts > 37.25 ? 1 : Math.max(0.001, easeOutBack(seg(ts, 36.95, 37.25), 2.2))); winch.userData.drum.rotation.z = -raise * 4 - (ts > 35.6 && ts < 38 ? (ts - 35.6) * 3 : ts >= 38 ? 7.2 : 0);
        lever.visible = ts > 37.0; lever.userData.piv.rotation.x = smooth(seg(ts, T_LEVER, T_LEVER + 0.3)) * 0.85;
        deck.updateMatrixWorld(true);
        ropes.forEach((r, i) => { const s = i ? 1 : -1; const a = deck.localToWorld(V3(BRIDGE.L - 0.12, BRIDGE.T + 0.12, s * (BRIDGE.W / 2 - 0.08))); const b = V3(WINCH.x - 0.02, WINCH.y - 0.02, WINCH.z + s * 0.5);
          const g = smooth(seg(ts, T_ROPES, T_ROPES + 0.65)); r.visible = g > 0.01 && ts > T_ROPES; if (r.visible) r.userData.set(a, a.clone().lerp(b, g)); }); }
      // ---- замок ----
      towers.forEach((tw, i) => { const t0 = T_CASTLE + i * 0.18; const k = towerK(i, ts); tw.visible = ts > t0; tw.scale.set(1, Math.max(0.001, k), 1); tw.userData.flag.rotation.y = Math.sin(ts * 4 + i) * 0.25; });
      walls.forEach((w, i) => { const t0 = T_CASTLE + 0.4 + i * 0.1; const k = easeOutBack(seg(ts, t0, t0 + 0.5), 1.6); w.visible = ts > t0; w.scale.set(1, Math.max(0.001, k), 1); });
      house.userData.lamp.intensity = 2.2;
      // ---- персонажи ----
      for (let i = 0; i < Z.length; i++) zUpdate(i, t, ts);
      heroUpdate(t, ts); momUpdate(t, ts);
      momBag.visible = mom.group.visible;
      // ---- цвет ----
      grade.uniforms.time.value = t; grade.uniforms.sat.value = STYLE4.sat + 0.15; grade.uniforms.contrast.value = 1.15;
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(t - 0.05) / 0.08) * 0.18;
      // ---- камера ----
      // склейка 'cut' = мягкое растворение 0,5 с (вместо резкого переключения и свипа)
      const DH = 0.25, tc = CUTS.find((c) => Math.abs(t - c) < DH);
      if (tc !== undefined && !DBG) {
        const setC = (tt) => { const [, p, g, f] = camAt(tt); cam.position.set(...p); cam.lookAt(...g); cam.fov = f; cam.updateProjectionMatrix(); };
        blur.enabled = false; const k = smoother(seg(t, tc - DH, tc + DH));
        dissolve(k, () => setC(Math.min(t, tc - 1e-3)), () => setC(Math.max(t, tc + 1e-3)));
        setC(k < 0.5 ? Math.min(t, tc - 1e-3) : Math.max(t, tc + 1e-3));
        hud.draw(t, cam, { ts, hero, mom, Z, deck, bridge, cordTip: ropeTip(ts), bellPos: V3(BELL.x, BELL.y - 0.3, BELL.z), planks }); return;
      }
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(Math.max(0, t - 1 / 30));
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (t < 0.45 ? wobble(t, 0.0, 9, 6) * 0.03 : 0) + (ts > 2.0 && ts < 3.1 ? Math.sin(ts * 9) * 0.008 : 0) + (ts > T_RISE + 0.3 && ts < T_RISE + 0.9 ? wobble(ts, T_RISE + 0.4, 9, 7) * 0.03 : 0);
      if (!DBG) cam.position.y += shake;
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (CK.some((k) => k[4] === 'cut' && k[0] > t - 1 / 30 - 1e-6 && k[0] <= t + 1e-6)) vel.set(0, 0); if (vel.length() > 0.08) vel.setLength(0.08); if (vel.length() < 0.004) vel.set(0, 0);
      blur.enabled = !DBG && vel.length() > 0.003 && !(t > 14.9 && t < 16.8);   // пролёт за верёвкой — без размытия blur.uniforms.vel.value.copy(vel).multiplyScalar(-STYLE4.blurK);
      composer.render();
      hud.draw(t, cam, { ts, hero, mom, Z, deck, bridge, cordTip: ropeTip(ts), bellPos: V3(BELL.x, BELL.y - 0.3, BELL.z), planks });
    },
  };
}
