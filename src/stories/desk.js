// «Бункер под партой» — стиль 4 (блочные персонажи), школьный класс в разрезе, под партой растёт бункер, 9:16, 30 fps.
// Времена = времена озвучки (audio/desk_voice.mp3). Хук 0–2,55 с — тизер финала (училка несётся с указкой, герой ныряет
// под парту, вместо него выскакивает кукла), VHS-перемотка 2,55–2,78 и история с начала.
// Отладка: --extra "cam=x,y,z,tx,ty,tz,fov".
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, track } from '../lib.js';
import { walkPose, mixPose } from '../char3d.js';
import { BlockyChar, applyStyle4, STYLE4, makeBlockyTree, makeBlockyBush } from '../blocky.js';
import * as TX from '../tex.js';
import { DeskHUD } from './desk_hud.js';
import * as DM from './desk_models.js';
const { V3, sm, FL, ROOM, HOLE, BUNK, SEAT, DESKTOP } = DM;

export const DURATION = 43.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);

// ---------- ключевые времена (озвучка) ----------
const T_RW0 = 2.55, T_RW = 2.78;                                   // перемотка
const T_SLEEP = 4.82, T_SLAM = 6.36, T_DIG = 7.26, T_BOARD = 9.26, T_LINO = 10.62, T_PRY = 12.14, T_SOIL = 13.4, T_AISLE = 16.0, T_NOTICE = 17.72,
  T_DOLL = 20.0, T_STUFF = 21.28, T_SEAT = 23.34, T_BALL = 24.78, T_TAPE = 25.3, T_FACE = 26.12, T_LOOK = 27.52, T_PUPPET = 28.6, T_DOWN = 29.62, T_LID = 30.66, T_PHONE = 32.32,
  T_ROWS = 33.94, T_SEES = 35.2, T_GOES = 36.34, T_CONGR = 37.1, T_SCHOOL = 39.72, T_SUB = 41.3;
const teaseT = (t) => (t < T_RW0 ? t : Math.max(0, T_RW0 * (1 - (t - T_RW0) / (T_RW - T_RW0)))); // на перемотке — назад
const BY = BUNK.y0 + 0.05, ZR = -0.6, AISLE = -1.66;               // пол бункера, ряд героя, проход
const HOLES = { SHAFT: { x: [HOLE.x0, HOLE.x1], y: [BUNK.y1, 0], zd: -HOLE.z0 }, BUNK: { x: [BUNK.x0, BUNK.x1], y: [BUNK.y0, BUNK.y1], zd: BUNK.zd } };
const HOUSE_X = [ROOM.x0 - 3.68, ROOM.x1 + 3.68];
const digY = (t) => t < T_SOIL ? 0 : -0.74 * smooth(seg(t, T_SOIL, 15.9));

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
  [0.0, [0.7, 1.0, 2.75], [-0.2, 1.05, -1.0], 56],
  [0.4, [0.65, 0.95, 2.5], [-0.28, 0.92, -0.9], 54],
  [0.92, [0.75, 0.8, 2.5], [-0.35, 0.6, -0.8], 50],
  [1.18, [-0.35, -1.55, 3.3], [-0.5, -1.9, -1.3], 48, 'whip'],
  [1.88, [-0.3, -1.65, 2.75], [-0.75, -1.9, -1.3], 48],
  [2.1, [0.35, 1.15, 1.95], [-0.25, 1.12, -1.1], 46, 'whip'],
  [2.6, [0.22, 1.1, 1.6], [-0.25, 1.12, -1.1], 46],
];
const CK = [
  [T_RW, [0.7, 1.0, 2.75], [-0.2, 1.05, -1.0], 56],
  [3.0, [0.3, 1.2, 1.65], [-0.8, 0.98, -0.65], 46],
  [3.5, [0.15, 1.17, 1.5], [-0.8, 0.98, -0.65], 46],
  [3.78, [1.55, 1.45, 0.75], [3.35, 1.25, -1.66], 46, 'whip'],
  [4.72, [1.85, 1.42, 0.35], [3.35, 1.28, -1.66], 46],
  [5.0, [0.45, 1.05, 2.0], [-0.45, 0.9, -0.85], 46, 'whip'],
  [6.3, [0.55, 1.15, 2.75], [-0.25, 1.02, -1.0], 48],
  [7.2, [0.5, 1.12, 2.6], [-0.3, 1.02, -1.0], 48],
  [7.7, [0.35, 0.75, 4.1], [-0.35, 0.05, -0.6], 48],
  [9.15, [0.2, 0.3, 4.6], [-0.25, -0.35, -0.6], 48],
  [9.5, [1.7, 1.6, 0.7], [4.75, 1.45, -2.2], 48, 'whip'],
  [10.5, [2.1, 1.58, 0.35], [4.75, 1.45, -2.2], 48],
  [10.85, [0.35, 0.95, 2.3], [-0.65, 0.42, -0.6], 48, 'whip'],
  [12.0, [0.25, 0.9, 2.45], [-0.62, 0.4, -0.6], 48],
  [12.4, [0.15, 1.0, 2.7], [-0.6, 0.35, -0.6], 48],
  [13.3, [0.1, 1.0, 2.8], [-0.6, 0.35, -0.6], 48],
  [13.8, [-0.6, 0.85, 3.4], [-1.0, 0.25, -0.6], 48],
  [15.85, [-0.7, 0.8, 3.1], [-1.02, 0.25, -0.6], 48],
  [16.15, [-0.75, 1.75, 1.55], [-0.78, 0.35, -1.66], 48, 'whip'],
  [17.6, [-0.75, 1.65, 1.25], [-0.78, 0.35, -1.66], 48],
  [17.95, [2.4, 1.5, 0.5], [4.1, 1.35, -1.9], 46, 'whip'],
  [18.75, [2.55, 1.48, 0.2], [4.1, 1.38, -1.9], 46],
  [19.05, [1.5, 1.6, 0.7], [-0.7, 0.55, -0.6], 48, 'whip'],
  [19.95, [1.05, 1.4, 0.45], [-0.75, 0.55, -0.6], 48],
  [20.25, [0.4, -1.6, 3.1], [0.24, -2.25, -1.2], 48, 'whip'],
  [23.2, [0.42, -1.65, 2.75], [0.27, -2.25, -1.2], 48],
  [23.5, [0.55, 1.15, 2.5], [-0.85, 0.75, -0.6], 48, 'whip'],
  [24.2, [0.4, 1.15, 2.3], [-0.9, 0.85, -0.6], 48],
  [24.6, [0.6, 1.3, 1.95], [-1.08, 1.05, -0.6], 48],
  [26.05, [0.75, 1.28, 1.75], [-1.05, 1.05, -0.6], 48],
  [26.6, [0.6, 1.15, 2.2], [-0.98, 0.92, -0.6], 48],
  [27.45, [0.5, 1.12, 2.1], [-1.0, 0.92, -0.6], 48],
  [27.8, [-2.5, 1.65, 1.0], [0.6, 0.95, -1.05], 48, 'whip'],
  [28.5, [-2.35, 1.6, 0.9], [0.6, 0.95, -1.05], 48],
  [28.8, [0.45, 0.62, 2.55], [-0.3, 0.45, -0.6], 48, 'whip'],
  [29.55, [0.4, 0.58, 2.4], [-0.3, 0.42, -0.6], 48],
  [30.2, [0.3, -0.35, 3.2], [-0.1, -0.55, -0.6], 48],
  [30.7, [0.25, -0.3, 2.9], [-0.05, -0.3, -0.6], 48],
  [32.15, [0.2, -0.4, 2.7], [-0.05, -0.32, -0.6], 48],
  [32.5, [0.05, -1.6, 2.9], [-0.95, -2.0, -1.35], 48, 'whip'],
  [33.85, [-0.45, -1.7, 2.1], [-1.05, -1.95, -1.35], 46],
  [34.35, [0.3, -0.35, 7.3], [0.1, -0.6, -1.2], 48],
  [35.0, [0.15, -0.35, 7.1], [0.0, -0.6, -1.2], 48],
  [35.35, [0.55, 1.3, 2.35], [-0.2, 1.08, -1.05], 48, 'whip'],
  [36.4, [0.5, 1.25, 2.15], [-0.25, 1.08, -1.05], 48],
  [36.95, [0.0, 0.2, 5.6], [-0.4, -0.1, -1.1], 48],
  [37.3, [-0.1, -1.5, 3.6], [-0.3, -1.95, -1.1], 48, 'whip'],
  [38.4, [-0.1, -1.45, 3.9], [-0.25, -1.9, -1.1], 48],
  [39.5, [-0.1, -0.6, 7.2], [-0.1, -0.85, -1.2], 48],
  [40.3, [0.45, 1.9, 21.5], [0.45, 1.65, -1.5], 48],
  [41.25, [0.45, 1.95, 22.5], [0.45, 1.65, -1.5], 48],
  [41.6, [0.0, -1.65, 2.6], [-0.35, -1.95, -1.4], 48, 'whip'],
  [43.5, [-0.05, -1.68, 2.35], [-0.35, -1.95, -1.4], 48],
];
const lerpK = (a, b, k, t) => [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)];
function keysAt(K, t) {
  if (t <= K[0][0]) return K[0];
  for (let i = 0; i < K.length - 1; i++) { const a = K[i], b = K[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u); return lerpK(a, b, k, t); } }
  return K[K.length - 1];
}
const camAt = (t) => (t < T_RW ? keysAt(CK_TEASE, teaseT(t)) : keysAt(CK, t));

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfdde8, 50, 220);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- материалы грунта ----------
  const tSoil = TX.soil(7), tGrass = TX.grass(8);
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const grassM = new THREE.MeshStandardMaterial({ map: tGrass.map, roughness: 0.9 });
  const depthCol = (x, y) => { if (y > -0.32 && x > HOUSE_X[0] && x < HOUSE_X[1]) return new THREE.Color(0xc4c0b8); const c = new THREE.Color().lerpColors(new THREE.Color(0xf0d0b0), new THREE.Color(0x8a5a3a), clamp(-y / 6)); if (y < -4.2 && y > -5.0) c.lerp(new THREE.Color(0x8a8278), 0.5); return c; };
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
  const hemi = new THREE.HemisphereLight(0xeef4ff, 0x9a8060, 1.35); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.1); sun.position.set(-7, 9.5, 18); sun.target.position.set(0, 0, -2); scene.add(sun.target); // низкое солнце: свет достаёт до задней стены класса
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 9, bottom: -8, near: 1, far: 60 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); fill.position.set(6, 3, 20); scene.add(fill);
  const bunkL = new THREE.PointLight(0xffd8a0, 0, 7, 1.3); bunkL.position.set(-0.2, BUNK.y1 - 0.35, -0.2); scene.add(bunkL);
  const phoneL = new THREE.PointLight(0x9ac8ff, 0, 1.6, 1.4); scene.add(phoneL);

  // ---------- грунт в разрезе ----------
  const G = new THREE.Group(); scene.add(G); const holes = Object.values(HOLES);
  { const X0 = -30, X1 = 30, Y0 = -20, Y1 = 0, ZB = -16;
    const xs = [...new Set([X0, X1, ...HOUSE_X, ...holes.flatMap((h) => h.x)])].sort((a, b) => a - b), ys = [...new Set([Y0, Y1, -0.32, -4.2, -5.0, ...holes.flatMap((h) => h.y)])].sort((a, b) => a - b);
    const geos = [];
    for (let j = 0; j < ys.length - 1; j++) { let run = null; const my = (ys[j] + ys[j + 1]) / 2;
      const flush = () => { if (run) geos.push(boxGeo(run.x0, run.x1, ys[j], ys[j + 1], ZB, -run.zd)); run = null; };
      for (let i = 0; i < xs.length - 1; i++) { const mx = (xs[i] + xs[i + 1]) / 2; let zd = 0; for (const h of holes) if (mx > h.x[0] && mx < h.x[1] && my > h.y[0] && my < h.y[1]) zd = Math.max(zd, h.zd);
        const key = zd + '|' + (mx > HOUSE_X[0] && mx < HOUSE_X[1] ? 1 : 0); if (run && run.key === key) run.x1 = xs[i + 1]; else { flush(); run = { x0: xs[i], x1: xs[i + 1], zd, key }; } }
      flush(); }
    const soil = new THREE.Mesh(mergeGeometries(geos), soilM); soil.castShadow = true; soil.receiveShadow = true; G.add(soil); }
  for (const [x0, x1, z0, z1] of [[-40, 40, -60, -6.02], [-40, HOUSE_X[0], -6.02, 0], [HOUSE_X[1], 40, -6.02, 0]]) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0.003, (z0 + z1) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3); const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; G.add(m); }
  { const g = new THREE.PlaneGeometry(600, 540); g.rotateX(-Math.PI / 2); g.translate(0, -0.004, -330); const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; G.add(m); }
  // камни и корни в срезе
  { const r = rng(21); const stoneM = sm(0x9a8f80, { flatShading: true, roughness: 0.9 }); const rootM = sm(0x6a4428, { roughness: 1 });
    const inHole = (x, y, pad = 0.15) => holes.some((h) => x > h.x[0] - pad && x < h.x[1] + pad && y > h.y[0] - pad && y < h.y[1] + pad);
    for (let i = 0; i < 260; i++) { const x = -14 + r() * 28, y = -0.45 - Math.pow(r(), 1.2) * 10; if (inHole(x, y)) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.08, 0), stoneM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); }
    for (let i = 0; i < 40; i++) { let x = -14 + r() * 28, y = -0.05; if (x > HOUSE_X[0] - 0.3 && x < HOUSE_X[1] + 0.3) continue; const pts = [V3(x, y, 0.004)]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.3; y -= 0.07 + r() * 0.14; pts.push(V3(x, y, 0.004)); } if (pts.some((p) => inHole(p.x, p.y, 0.05))) continue; const rt = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.01 + r() * 0.01, 5), rootM); rt.scale.z = 0.4; G.add(rt); }
  }
  const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
  const bladeM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
  const noGrass = (x, z) => x > HOUSE_X[0] - 0.05 && x < HOUSE_X[1] + 0.05 && z > -6.1;
  { const N = 26000; const gr = new THREE.InstancedMesh(bladeG, bladeM, N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(N); let n = 0; const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44];
    for (let i = 0; i < N * 3 && n < N; i++) { const x = -18 + r() * 36, z = -Math.pow(r(), 1.4) * 13; if (z > -0.01 || noGrass(x, z)) continue;
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5 + (z > -0.15 ? 0.35 : 0), r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, -0.01, z), q, V3(1, (0.1 + r() * 0.16) * 1.1, 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; }
    gr.count = n; gr.receiveShadow = true; G.add(gr); }
  { const r = rng(5); const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 300); const m4 = new THREE.Matrix4(), col = new THREE.Color(); let nf = 0; const fc = [0xffffff, 0xffe066, 0xc77dff, 0xff6b6b, 0x74c0fc];
    for (let i = 0; i < 300; i++) { const x = -16 + r() * 32, z = -0.2 - r() * 11; if (noGrass(x, z)) continue; m4.makeTranslation(x, 0.16 + r() * 0.12, z); fl.setMatrixAt(nf, m4); fl.setColorAt(nf, col.setHex(fc[i % 5])); nf++; } fl.count = nf; G.add(fl); }

  // ---------- школа, класс, парты ----------
  const room = DM.makeRoom(); G.add(room); G.add(DM.makeFacade());
  for (const [x, s] of [[-10.6, 3], [11.6, 5], [-13.5, 8], [14.4, 9]]) { const tr = makeBlockyTree(4.6 + (s % 3) * 0.5, s, 0x4f9a3e); tr.position.set(x, 0, -3 - (s % 4)); G.add(tr); }
  for (const x of [-8.6, -9.5, 9.6, 10.4]) { const b = makeBlockyBush(Math.round(x * 3 + 50), 1, 0x4f8a3a); b.position.set(x, 0, -0.9); G.add(b); }
  G.add(DM.linoSlab(ROOM.x0, HOLE.x0, ROOM.zb, 0, 0, FL)); G.add(DM.linoSlab(HOLE.x1, ROOM.x1, ROOM.zb, 0, 0, FL)); G.add(DM.linoSlab(HOLE.x0, HOLE.x1, ROOM.zb, HOLE.z0, 0, FL));
  const pT = TX.planks(4); pT.map.repeat.set(0.4, 0.12); const plankM = new THREE.MeshStandardMaterial({ map: pT.map, roughness: 0.8 });
  const planks = []; for (let i = 0; i < 4; i++) { const w = -HOLE.z0 / 4; const o = new THREE.Mesh(new THREE.BoxGeometry(HOLE.x1 - HOLE.x0 - 0.006, FL - 0.012, w - 0.006), Array(6).fill(plankM)); o.position.set((HOLE.x0 + HOLE.x1) / 2, (FL - 0.012) / 2, HOLE.z0 + w * (i + 0.5)); o.castShadow = o.receiveShadow = true; scene.add(o); planks.push({ o, p0: o.position.clone(), r: hash(i * 3.3) }); }
  const roll = DM.makeRoll(); scene.add(roll);
  const lid = DM.makeLid(); scene.add(lid);
  const deskCols = [0xe6a85c, 0xe6a85c, 0xe6a85c]; const DX = [-2.75, 0, 2.3], DZ = [-0.6, -2.7, -4.6];
  let heroChair; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const d = DM.makeDesk(deskCols[i], true, i * 3 + j + 1); d.position.set(DX[i], 0, DZ[j]); G.add(d); const c = DM.makeChair(); c.position.set(DX[i] + SEAT, 0, DZ[j]); if (i === 1 && j === 0) { heroChair = c; scene.add(c); } else G.add(c); }
  // бункер
  const bunk = DM.makeBunker(); scene.add(bunk); const ladder = DM.makeLadder(); scene.add(ladder);
  const crate = new THREE.Group(); DM.box(crate, 0.7, 0.32, 0.6, sm(0xc48a4a), 0, 0.16, 0); for (const y of [0.06, 0.26]) DM.box(crate, 0.72, 0.05, 0.62, sm(0x9a6430), 0, y, 0); crate.position.set(0.85, BY - 0.05, -1.3); DM.shadowAll(crate); scene.add(crate);
  const unitSoil = (y0) => { const m = new THREE.Mesh(boxGeo(0, 1, 0, 1, 0, 1, 0.6, (x, y) => depthCol(-99, y0 + y * 0.4)), soilM); m.geometry.translate(-0.5, -0.5, -0.5); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
  const fills = { SHAFT: unitSoil(-0.4), BUNK: unitSoil(-1.5) };
  // предметы
  const backpack = DM.makeBackpack(); scene.add(backpack);
  const phone = DM.makePhone(); scene.add(phone); const tapeRoll = DM.makeTapeRoll(); scene.add(tapeRoll);
  const strU = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff })); scene.add(m); return m; }; const strings = [strU(), strU()];
  const books = [0x3a8ad8, 0xf4c02a, 0xd8402a, 0x4aa84a, 0x8a4ac8, 0xff8a2a].map((c) => { const b = DM.makeBook(c); scene.add(b); return b; });
  const wads = []; for (let i = 0; i < 8; i++) { const b = new THREE.Group(); for (let k = 0; k < 3; k++) { const p = DM.box(b, 0.09, 0.08, 0.09, sm(0xfbf8f0), (hash(i + k * 3) - 0.5) * 0.05, (hash(i * 2 + k) - 0.5) * 0.05, 0); p.rotation.set(k, k * 2, i); } scene.add(b); wads.push(b); }
  // комья земли, крошки на проходе, блёстки, конфетти
  const soilBit = sm(0x8a5230, { roughness: 1 });
  const clods = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.065, 0.075), soilBit, 26); clods.frustumCulled = false; clods.castShadow = true; scene.add(clods);
  const crumbs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.04, 0.05), soilBit, 16); crumbs.frustumCulled = false; crumbs.castShadow = true; scene.add(crumbs);
  const glint = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.035, 0), new THREE.MeshBasicMaterial({ color: 0xfff6c0, toneMapped: false }), 16); glint.frustumCulled = false; scene.add(glint);
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.26), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 170); confetti.frustumCulled = false; { const c = new THREE.Color(); const cc = [0xffd21f, 0xe8302a, 0x3a8ae8, 0x3ac86a, 0xff7ad8]; for (let i = 0; i < 170; i++) confetti.setColorAt(i, c.setHex(cc[i % 5])); } scene.add(confetti);

  // ---------- персонажи ----------
  const sq = { eyeStyle: 'square', top: 'tee', neck: 0.015 };
  const HERO = { ...sq, coat: '#17958b', cuff: '#17958b', pants: '#2c4a78', shoes: '#f0f0f0', sole: '#8a8a90', hair: '#6e3c1c', hairStyle: 'slab', browColor: '#5a3016', eyeColor: '#2a8a34', skin: '#ecb98c' }; // как на картинке пользователя
  const hero = new BlockyChar(HERO); hero.group.scale.setScalar(0.74);
  const doll = DM.makeDoll({ ...HERO, eyeColor: '#2a8a35' }); doll.group.scale.setScalar(0.74);
  const teacher = new BlockyChar({ ...sq, top: 'shirt', coat: '#a02a50', cuff: '#a02a50', skirt: '#2e2c48', pants: '#c89878', shoes: '#241a22', sole: '#111111', hair: '#4a3a44', browColor: '#33262e', eyeColor: '#7a3a2a', skin: '#eebd98' }); teacher.group.scale.setScalar(0.84); DM.dressTeacher(teacher);
  const pupils = [ // [ряд x, ряд z, вид]
    [0, 0, { top: 'hoodie', coat: '#f0a020', pants: '#4a4a5a', hair: '#1e1a1a', hairStyle: 'slab', browColor: '#1e1a1b', eyeColor: '#5a3a1a', skin: '#b87a50' }, 'bored'],
    [0, 1, { top: 'shirt', coat: '#7a4ad0', skirt: '#3a3a6a', pants: '#e8b896', hair: '#c8602a', hairStyle: 'long', browColor: '#a04a1e', eyeColor: '#3a7ad8', skin: '#f6cfae' }, 'write'],
    [1, 1, { top: 'tee', coat: '#e8502a', pants: '#3a5a8a', hair: '#e8b848', hairStyle: 'slab', browColor: '#b88a2a', eyeColor: '#3a8ad0', skin: '#f5cda8' }, 'bored'],
    [2, 1, { top: 'jacket', coat: '#3a8ad8', pants: '#33333e', hair: '#5a3418', browColor: '#4a2a14', eyeColor: '#4a7a3a', skin: '#e8b080' }, 'write'],
    [1, 2, { top: 'shirt', coat: '#f4f4f4', pants: '#2a3a6a', hair: '#2a2024', hairStyle: 'long', browColor: '#2a2024', eyeColor: '#2a7a8a', skin: '#e0a878' }, 'write'],
    [2, 2, { top: 'hoodie', coat: '#5ab84a', pants: '#4a4a5a', hair: '#7a4a24', hairStyle: 'slab', browColor: '#5a3418', eyeColor: '#7a5a2a', skin: '#f2c49b' }, 'bored'],
  ].map(([i, j, o, mode], n) => { const c = new BlockyChar({ ...sq, shoes: '#3a3a44', ...o }); c.group.scale.setScalar(0.72); c.group.position.set(DX[i] + SEAT, FL, DZ[j]); c.group.rotation.y = Math.PI / 2; c.mode = mode; c.n = n; return c; });
  for (const p of [hero, teacher, ...pupils]) { scene.add(p.group); p.group.traverse((o) => { if (o.isMesh && !o.userData.decal) o.castShadow = true; }); } scene.add(doll.group);
  // у квадратного лица blocky.js брови «angry» и «worried» нарисованы наоборот — меняем местами здесь, старые ролики не трогаем
  const SWAP = { angry: 'worried', worried: 'angry' }; for (const p of [hero, teacher, ...pupils]) { const sf = p.setFace.bind(p); p.setFace = (f) => sf({ ...f, brow: SWAP[f.brow] || f.brow }); }
  const holdIn = (obj, ch, i, rx = 0) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.02, 0.0); return obj; };
  const crowbar = holdIn(DM.makeCrowbar(), hero, 0), trowel = holdIn(DM.makeTrowel(), hero, 0), pointer = holdIn(DM.makePointer(), teacher, 0), journal = holdIn(DM.makeJournal(), teacher, 1), chalk = holdIn((() => { const g = new THREE.Group(); DM.box(g, 0.03, 0.12, 0.03, sm(0xffffff), 0, -0.08, 0); return g; })(), teacher, 0);
  journal.position.set(0, -0.06, 0.12); journal.rotation.set(-0.9, 0, 0); pointer.position.y = -0.04;
  const pen = holdIn((() => { const g = new THREE.Group(); DM.box(g, 0.025, 0.2, 0.025, sm(0x2a5ae8), 0, -0.02, 0.06); return g; })(), doll, 0, 0.5);

  // ---------- пост-обработка ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.32, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new DeskHUD(renderer, W, Hh, DURATION);
  applyStyle4({ scene, renderer, composer, grade, bloom, W, H: Hh, hud, skipCubify: [doll.ball, doll.tapes, tapeRoll, room.userData.globe] }); // мяч, скотч и глобус остаются круглыми
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler();

  // ---------- позы ----------
  const R90 = Math.PI / 2;
  const SIT = { legR: [1.45, 0.08], legL: [1.45, 0.08], kneeR: 1.35, kneeL: 1.35, hipY: -0.42 };
  const WRITE = (t, a = 0.3) => ({ ...SIT, spine: [a, 0, 0], armR: [0.75 + a, 0.1, 0.35], elbowR: 0.8 + Math.sin(t * 9) * 0.03, armL: [0.75 + a, 0.12, -0.5], elbowL: 0.8, head: [0.25, 0, 0] });
  const SLUMP = { ...SIT, spine: [0.85, 0, 0], armR: [2.35, 0.42, 0], elbowR: 0.05, armL: [2.35, 0.42, 0], elbowL: 0.05, head: [0.24, 0, 0] }; // грудью на парте, руки вокруг головы
  const KNEEL = { legR: [0.15, 0.1], legL: [1.2, 0.1], kneeR: 1.95, kneeL: 1.45, hipY: -0.5 };
  const LOUNGE = (t) => { const w = Math.sin(t * 3) * 0.02; return { legR: [1.35 + w, 0.16], legL: [1.25, 0.16], kneeR: 0.75, kneeL: 0.95 + w, hipY: -0.2, spine: [-0.3, 0, 0], head: [0.42, 0, 0], armR: [0.62, -0.05, 0.85], elbowR: 1.45, armL: [0.62, -0.05, -0.85], elbowL: 1.45 }; };
  const place = (ch, x, y, z, ry) => { ch.group.visible = true; ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const hide = (ch) => { ch.group.visible = false; ch.group.position.set(0, -60, 0); };
  const seatAt = (ch, extra = 0) => place(ch, SEAT, FL + extra, ZR, R90);
  const lounge = (t) => { place(hero, -1.18, BY, -1.52, 0.75); return LOUNGE(t); };
  // нырок под парту: таз x, y; наклон спины, бедро, колено
  const DIVE = [[0, [SEAT, 0.464, 0.1, 1.45, 1.35]], [0.22, [-0.58, 0.38, -0.7, 1.05, 0.5]], [0.42, [-0.27, 0.06, -1.05, 0.5, 0.1]], [0.62, [-0.13, -0.36, -0.62, 0.2, 0.1]], [0.82, [-0.1, -0.95, -0.1, 0.1, 0.1]], [1, [-0.1, BY + 0.725, 0, 0.1, 0.1]]];
  const dive = (u) => { const [x, y, s, l, k] = track(DIVE, u, (q) => q); place(hero, x, y - 0.725, ZR, R90); return { spine: [s, 0, 0], legR: [l, 0.06], legL: [l, 0.06], kneeR: k, kneeL: k, armR: [2.3 * smooth(seg(u, 0.2, 0.5)) + 0.5, 0.2, 0], armL: [2.3 * smooth(seg(u, 0.2, 0.5)) + 0.5, 0.2, 0], elbowR: 0.4, elbowL: 0.4, head: [0.2, 0, 0] }; };
  const TURN = -1.0; // поворот головы сидящего к камере

  // ---------- герой ----------
  function heroUpdate(t, tz, tease) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; crowbar.visible = trowel.visible = false; let ph = false;
    if (tease) {
      if (tz < 0.38) { seatAt(hero, Math.max(0, Math.sin(tz * 9)) * 0.05); p = { ...SIT, spine: [-0.12, 0, 0], armR: [0.95, 0.75, 0], elbowR: 1.2, armL: [1.3, 0.75, 0], elbowL: 1.2, head: [0, TURN * 0.75, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; }
      else if (tz < 1.05) { p = dive(seg(tz, 0.38, 1.0)); f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      else if (tz < 1.95) { p = lounge(tz); ph = true; f = tz < 1.45 ? { eyes: 'half', mouth: 'smile', brow: 'up' } : { eyes: 'happy', mouth: 'grin', brow: null }; const b = Math.max(0, 1 - (tz - 1.05) / 0.3); hero.group.position.y += 0.18 * b * b; if (tz > 1.45) p.head = [0.05, 0.15, 0]; }
      else { p = lounge(tz); ph = true; f = { eyes: 'half', mouth: 'smile', brow: 'up' }; }
    } else if (t < T_SLEEP) { // понимает, что сейчас вызовут
      seatAt(hero); const j = Math.sin(t * 46) * 0.012; p = { ...WRITE(0, 0.14), head: [0.05, -0.85 + 0.5 * smooth(seg(t, 3.0, 3.2)) - 0.0, j], spine: [0.14, j, 0] }; f = { eyes: 'wide', mouth: t < 3.1 ? 'flat' : 'wavy', brow: 'worried' };
    } else if (t < T_SLAM + 0.05) { // спит на парте
      seatAt(hero); const br = Math.sin(t * 4) * 0.02; p = { ...SLUMP, spine: [0.82 + br, 0, 0], head: [0.3, -1.25, 0] }; f = { eyes: 'closed', mouth: Math.sin(t * 4) > 0 ? 'o' : 'flat', brow: null };
    } else if (t < T_DIG) { // подскочил
      const u = t - T_SLAM - 0.05; seatAt(hero, Math.max(0, 0.16 * Math.sin(Math.min(1, u / 0.3) * Math.PI))); const k = easeOut(seg(u, 0, 0.12)); p = mixPose(SLUMP, { ...SIT, spine: [-0.2, 0, Math.sin(t * 50) * 0.02], armR: [0.9, 0.85, 0], elbowR: 1.1, armL: [1.4, 0.85, 0], elbowL: 1.1, head: [-0.1, TURN * 0.8, 0] }, k); f = { eyes: 'wide', mouth: 'scream', brow: 'up' };
    } else if (t < T_BOARD + 0.4) { // хитрый план: показывает совком под парту
      seatAt(hero); trowel.visible = t > 7.5; const w = Math.sin(t * 9) * 0.12; p = { ...SIT, spine: [0.1, 0, 0], armR: [0.5 + w, 0.32, 0], elbowR: 0.15, armL: [1.25, 0.12, 0.3], elbowL: 0.65, head: [0.12, TURN, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (t < T_PRY) { // отгибает линолеум
      place(hero, -1.17, FL, ZR, R90); const k = smooth(seg(t, 10.95, 11.8)); p = { ...KNEEL, spine: [0.74, 0, 0], armR: [1.2 + 0.35 * k, 0.05, 0], elbowR: 0.05, armL: [1.2 + 0.35 * k, 0.05, 0], elbowL: 0.05, head: [-0.1, -0.55, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (t < T_SOIL) { // поддевает доски
      place(hero, -1.1, FL, ZR, R90); crowbar.visible = true; const w = Math.sin(t * 13); p = { ...KNEEL, spine: [0.55 + w * 0.06, 0, 0], armR: [0.85 + w * 0.25, 0.05, 0], elbowR: 0.35, armL: [0.8 + w * 0.2, -0.05, 0.2], elbowL: 0.6, head: [0.05, -0.6, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (t < T_AISLE) { // копает и сгребает землю в рюкзак за спиной
      place(hero, -1.1, FL, ZR, R90); trowel.visible = true; const w = Math.sin(t * 10.5); p = { ...KNEEL, spine: [0.5 + w * 0.16, w * 0.12, 0], armR: [1.1 - w * 0.65, 0.12, 0], elbowR: 0.45 - w * 0.25, armL: [0.8 - w * 0.2, 0.05, 0.2], elbowL: 0.6, head: [0.05, -0.65, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; if (Math.sin(t * 2.6) > 0.75) p.head = [-0.15, 0.1, 0];
    } else if (t < T_NOTICE) { // подметает проход
      place(hero, -0.8, FL, AISLE - 0.12, 0.1); const w = Math.sin(t * 13) * (1 - smooth(seg(t, 16.95, 17.1))); p = { ...KNEEL, spine: [0.62, w * 0.12, 0], armR: [0.95, 0.12 + w * 0.2, 0], elbowR: 0.3, armL: [0.95, 0.12 - w * 0.2, 0], elbowL: 0.3, head: [-0.15, 0, 0] }; f = { eyes: 'half', mouth: 'smile', brow: 'angry' };
      if (t > 17.0) { const k = smooth(seg(t, 17.0, 17.2)); p = mixPose(p, { ...KNEEL, spine: [0.1, 0, 0], armR: [0.35, 0.55, 0.5], elbowR: 1.3, armL: [0.35, 0.55, -0.5], elbowL: 1.3, head: [-0.1, 0, 0.12] }, k); f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (t < T_DOLL) { hide(hero); return ph;
    } else if (t < T_SEAT + 0.02) { // набивает куклу в яме
      place(hero, -0.05, BY - 0.05, -1.25, 0.75); const thr = t > T_STUFF - 0.1 ? Math.sin((t - T_STUFF) * Math.PI * 2 / 0.32) : 0; p = { armR: [0.9 + 0.6 * thr, 0.25, 0.2], elbowR: 0.9 - 0.4 * thr, armL: [0.9 - 0.6 * thr, 0.1, 0], elbowL: 0.9 + 0.4 * thr, spine: [0.12, 0.1, 0], head: [0.1, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (t < 21.1) { const k = Math.sin(t * 12) * 0.1; p = { armR: [0.4, 0.55, 0.4], elbowR: 1.2, armL: [1.35 - k, 0.1, 0], elbowL: 0.4, head: [0, -0.35, 0.08] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (t < 24.25) { hide(hero); return ph;
    } else if (t < T_LOOK) { // за стулом: мяч, скотч, лицом в тетрадь
      const up = smooth(seg(t, 24.25, 24.6)); place(hero, -1.62, lerp(FL - 0.0, FL, up), ZR, R90); const cr = (1 - up); p = { kneeR: 1.6 * cr, kneeL: 1.6 * cr, legR: [0.9 * cr, 0.05], legL: [0.9 * cr, 0.05], hipY: -0.42 * cr, armR: [1.35, -0.12, 0], elbowR: 0.35, armL: [1.35, -0.12, 0], elbowL: 0.35, head: [0.1, TURN * 0.55, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'up' };
      if (t > T_TAPE && t < T_FACE) { const a = (t - T_TAPE) * 15; p.armR = [1.45 + 0.28 * Math.sin(a), 0.05 + 0.25 * Math.cos(a), 0]; p.elbowR = 0.25; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      if (t > T_FACE) { const k = smooth(seg(t, T_FACE, 26.45)); p.spine = [0.45 * k, 0, 0]; p.armR = [1.35 + 0.25 * k, -0.1, 0]; p.armL = [1.35 + 0.25 * k, -0.1, 0]; p.elbowR = p.elbowL = 0.35 - 0.3 * k; p.head = [-0.2 * k, TURN * 0.55, 0]; if (t > 26.8) { const q = smooth(seg(t, 26.8, 27.0)); p = mixPose(p, { spine: [0, 0, 0], armR: [0.4, 0.3, 0], elbowR: 1.9, armL: [0.4, 0.3, 0], elbowL: 1.9, head: [0, TURN * 0.8, 0.1] }, q); f = { eyes: 'happy', mouth: 'grin' }; } }
    } else if (t < T_DOWN) { // под партой дёргает куклу за нитку
      place(hero, -0.1, lerp(-2.3, -1.16, smooth(seg(t, 28.3, 28.8))), ZR, 0.25); const w = Math.sin(t * 9); p = { armR: [1.9 + w * 0.12, 0.1, 0.1], elbowR: 1.5, armL: [1.5 - w * 0.1, 0.1, 0.1], elbowL: 1.9, head: [-0.05, -0.2, 0.06] }; f = { eyes: 'happy', mouth: 'grin' };
    } else if (t < T_PHONE + 0.02) { // спускается и задвигает люк
      const u = smooth(seg(t, T_DOWN, 30.35)); const y = lerp(-1.16, -1.76, u); place(hero, -0.1, y, ZR, 0.2); const c = Math.sin(t * 14) * (u < 1 ? 1 : 0); p = { armR: [2.0 + c * 0.3, 0.12, 0], elbowR: 0.8, armL: [2.0 - c * 0.3, 0.12, 0], elbowL: 0.8, legR: [0.3 + c * 0.3, 0.05], kneeR: 0.5 + c * 0.3, legL: [0.3 - c * 0.3, 0.05], kneeL: 0.5 - c * 0.3, head: [-0.15, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'up' };
      const k = smooth(seg(t, 30.35, 30.6)) ; if (k > 0) { const s = 1 - smooth(seg(t, T_LID, 31.35)); p = mixPose(p, { armR: [2.95, 0.12 - 0.25 * s, 0], elbowR: 0.12, armL: [2.95, -0.05 - 0.4 * s, 0], elbowL: 0.12, legR: [0.25, 0.05], kneeR: 0.4, legL: [0.35, 0.05], kneeL: 0.55, head: [-0.3, 0, 0] }, k * (1 - smooth(seg(t, 31.5, 31.75)))); if (t > 31.5) { f = { eyes: 'happy', mouth: 'grin' }; p.head = [0, 0, 0.1]; } }
    } else if (t < T_CONGR) { p = lounge(t); ph = true; f = { eyes: 'half', mouth: 'smile', brow: 'up' }; if (t > 33.2 && t < 34.0) { f = { eyes: 'happy', mouth: 'grin' }; } if (t > 34.6) p.head = [0.42, 0, 0];
    } else if (t < T_SUB) { // радуется
      const j = Math.abs(Math.sin((t - T_CONGR) * 7)) * 0.1; place(hero, -0.3, BY + j, -1.15, 0.05); p = { armR: [2.95, -0.5, 0], armL: [2.95, -0.5, 0], elbowR: 0.3, elbowL: 0.3, head: [-0.1, 0, 0], kneeR: 0.3 * (1 - j * 10), kneeL: 0.3 * (1 - j * 10), legR: [0.15, 0.1], legL: [0.15, 0.1] }; f = { eyes: 'happy', mouth: 'grin' };
      if (t > 38.5) { place(hero, -0.3, BY, -1.15, 0.1); p = { armR: [0.7, 0.85, 0], elbowR: 0.4, armL: [0.7, 0.85, 0], elbowL: 0.4, head: [-0.05, 0.2 * Math.sin(t * 4), 0] }; }
    } else { place(hero, -0.72, BY, -1.45, 0.1); const w = Math.sin(t * 8) * 0.12; p = { armR: [0.3, 0.2, 0], elbowR: 1.4, armL: [0.15, 1.12 + w * 0.6, 0], elbowL: 0.1, head: [0, 0, 0.1 + w * 0.3] }; f = { eyes: 'open', mouth: 'grin', brow: 'up' }; if (t > 42.4) f = { eyes: 'happy', mouth: 'grin' }; }
    hero.pose(p); hero.setFace(f); return ph;
  }
  // ---------- кукла ----------
  function dollUpdate(t, tz, tease) {
    doll.ball.visible = doll.tapes.visible = true; doll.setTape(1); doll.stuff.visible = false; pen.visible = true; doll.group.scale.set(0.74, 0.74, 0.74);
    if (tease ? tz > 0.8 : t > T_LOOK) { const w = !tease && t < 36.6 ? Math.sin(t * 11) * 0.09 : 0; const pop = tease ? easeOutBack(seg(tz, 0.8, 1.0), 2.4) : 1; seatAt(doll, tease ? 0.25 * Math.sin(Math.min(1, pop) * Math.PI) : 0); doll.group.scale.setScalar(0.74 * Math.max(0.02, pop)); doll.pose({ ...SLUMP, armR: [2.35, 0.42 + w, 0], head: [0.24, w * 0.25, 0] }); return; }
    if (tease || t < T_DOLL) { hide(doll); return; }
    doll.ball.visible = t > T_BALL; doll.tapes.visible = t > T_TAPE; doll.setTape(seg(t, T_TAPE, T_FACE - 0.05)); doll.stuff.visible = t > 22.6; pen.visible = t > 26.9;
    if (t < T_SEAT + 0.05) { const n = clamp((t - T_STUFF - 0.25) / 1.7); const k = 0.3 + 0.7 * smooth(n); const pu = t > T_STUFF ? 0.05 * Math.max(0, Math.sin((t - T_STUFF) * Math.PI * 2 / 0.32)) * (1 - seg(t, 23.0, 23.2)) : 0;
      place(doll, 0.85, BY - 0.05 + 0.006, -1.3, -0.12); doll.group.scale.set(0.74 * (0.9 + 0.1 * k + pu), 0.74 * (1 + pu), 0.74 * (k + pu)); doll.pose({ ...SIT, armR: [0.1 + 0.2 * k, 0.1 + 0.2 * k, 0], armL: [0.1 + 0.2 * k, 0.1 + 0.2 * k, 0], elbowR: 0.2, elbowL: 0.2, spine: [0.22 * (1 - k), 0, 0] }); return; }
    const d = t - T_SEAT - 0.05; const fall = 0.28; const y = d < fall ? 0.9 * (1 - (d / fall) ** 2) : 0.07 * Math.abs(Math.sin((d - fall) * 14)) * Math.exp(-(d - fall) * 8); seatAt(doll, y); const wb = wobble(t, T_SEAT + 0.33, 4, 5) * 0.12;
    const k = easeOutBack(seg(t, T_FACE + 0.1, 26.55), 1.2); const jig = t > T_TAPE && t < T_FACE ? Math.sin(t * 30) * 0.02 : 0;
    doll.pose(mixPose({ ...SIT, spine: [0.02 + wb, 0, jig], armR: [0.35, 0.15, 0], armL: [0.35, 0.15, 0], elbowR: 0.3, elbowL: 0.3, head: [0, 0, 0] }, SLUMP, k));
  }
  // ---------- училка ----------
  function teacherUpdate(t, tz, tease) {
    let p = {}, f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; pointer.visible = true; journal.visible = chalk.visible = false;
    const walk = (x0, x1, t0, t1, ts, sp, amp, run = 0) => { const u = smooth(seg(ts, t0, t1)); place(teacher, lerp(x0, x1, u), FL, AISLE, x1 < x0 ? -R90 : R90); return walkPose(ts * sp, amp, run); };
    const LEAN = { spine: [0.42, 0, 0], armR: [0.2, 0.25, 0], elbowR: 0.3, armL: [0.5, 0.45, 0], elbowL: 1.9, head: [0.3, -0.35, 0] };
    if (tease) {
      if (tz < 0.72) { const w = walk(1.0, 0.1, -0.45, 0.62, tz, 15, 0.7, 0.5); teacher.group.rotation.y = lerp(-0.75, -0.35, smooth(seg(tz, 0.1, 0.62))); p = { ...w, armR: [2.75 - 0.3 * Math.sin(tz * 14), 0.25, 0], elbowR: 0.35, armL: [1.4, 0.2, 0], elbowL: 0.3 }; f = { eyes: 'wide', mouth: 'scream', brow: 'angry' }; }
      else { place(teacher, 0.1, FL, AISLE + 0.02, -0.3); const k = smooth(seg(tz, 0.8, 1.3)); p = mixPose({ armR: [2.4, 0.25, 0], elbowR: 0.35 }, { ...LEAN, head: [0.12, -0.15 + 0.12 * Math.sin(tz * 9), 0.12 * Math.sin(tz * 6)] }, k); f = { eyes: 'wide', mouth: tz > 2.2 ? 'frown' : 'o', brow: 'angry' }; }
    } else if (t < T_SLEEP) { // ведёт пальцем по журналу, выбирает жертву
      place(teacher, 3.35, FL, AISLE, -R90 + 0.35); journal.visible = true; const pt = smooth(seg(t, 4.12, 4.3)); p = { armL: [0.9, -0.05, 0.2], elbowL: 1.0, armR: [lerp(0.4, 1.55, pt), 0.1, 0], elbowR: lerp(0.5, 0.05, pt), head: [lerp(0.35, 0, pt), 0, 0], spine: [0.05 * pt, 0, 0] }; f = pt > 0.4 ? { eyes: 'wide', mouth: 'scream', brow: 'angry' } : { eyes: 'half', mouth: 'smile', brow: 'angry' };
    } else if (t < 7.5) { /* подмена — внутри смаза камеры */ // подкрадывается и лупит указкой по парте
      if (t < 5.95) { p = walk(2.6, 0.27, 4.7, 5.95, t, 8.5, 0.4); p.armR = [0.5, 0.15, 0]; p.elbowR = 1.7; f = { eyes: 'half', mouth: 'smile', brow: 'angry' }; }
      else { place(teacher, 0.27, FL, AISLE, lerp(-R90, 0, smooth(seg(t, 5.95, 6.15)))); const up = smooth(seg(t, 6.0, 6.25)), dn = easeIn(seg(t, T_SLAM - 0.09, T_SLAM + 0.01)); const A = lerp(lerp(0.5, 2.6, up), 0.36, dn), E = lerp(lerp(1.7, 0.7, up), 0.8, dn); p = { armR: [A, 0.02, 0], elbowR: E, armL: [0.5, 0.5, 0], elbowL: 1.9, spine: [0.04, 0, 0], head: [0.18, -0.55, 0] }; f = { eyes: dn > 0 ? 'wide' : 'half', mouth: dn > 0 ? 'scream' : 'smile', brow: 'angry' }; }
    } else if ((t < T_NOTICE + 0.1) || (t > T_DOLL && t < T_LOOK)) { // пишет на доске
      const w = Math.sin(t * 14), zz = lerp(-2.9, -1.6, ((t * 0.32) % 1)); place(teacher, 4.55, FL, t < 10.7 ? lerp(-1.7, -1.35, seg(t, 9.2, 10.7)) : zz, R90); pointer.visible = false; chalk.visible = true; p = { armR: [1.85 + w * 0.1, 0.05 + 0.08 * Math.cos(t * 11), 0], elbowR: 0.3, armL: [0.2, 0.15, 0], elbowL: 0.4, head: [-0.12, 0, 0] };
    } else if (t < T_DOLL) { // обернулась — парта пустая
      const k = smooth(seg(t, T_NOTICE + 0.1, 18.05)); place(teacher, 4.35, FL, -1.9, lerp(R90, -R90 + 0.55, k)); const s = smooth(seg(t, 18.15, 18.35)); p = { armR: [lerp(0.3, 1.5, s), 0.15, 0], elbowR: lerp(0.4, 0.1, s), armL: [0.5, 0.5, 0], elbowL: 1.9, spine: [0.12 * s, 0, 0] }; f = { eyes: 'wide', mouth: s > 0.3 ? 'scream' : 'o', brow: 'angry' };
    } else if (t < T_ROWS - 0.1) { // оборачивается, видит «прилежного ученика»
      const k = smooth(seg(t, 27.6, 27.9)); place(teacher, 4.0, FL, -1.75, lerp(R90, -R90 + 0.1, k)); const n = Math.sin(t * 9) * 0.1; p = { armR: [0.3, 0.12, 0], elbowR: 0.5, armL: [0.5, 0.5, 0], elbowL: 1.9, head: [0.05 + n, 0, 0] }; f = { eyes: 'half', mouth: 'smile', brow: 'up' };
    } else if (t < T_SEES) { p = walk(3.5, 0.05, T_ROWS - 0.1, T_SEES, t, 8, 0.42); p.armR = [0.4, 0.15, 0]; p.elbowR = 1.6; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
    else if (t < T_GOES) { place(teacher, 0.05, FL, AISLE, lerp(-R90, -0.25, smooth(seg(t, T_SEES, 35.45)))); const k = smooth(seg(t, 35.25, 35.55)) * (1 - smooth(seg(t, 36.1, 36.3))); p = mixPose({ armR: [0.4, 0.15, 0], elbowR: 1.0, armL: [0.2, 0.15, 0] }, LEAN, k); f = t < 35.85 ? { eyes: 'half', mouth: 'flat', brow: 'angry' } : { eyes: 'happy', mouth: 'smile', brow: 'up' }; if (t > 35.85) p.head = [0.2 + 0.12 * Math.sin(t * 14), -0.3, 0]; }
    else if (t < 38.0) { p = walk(0.05, -3.3, T_GOES, 38.0, t, 8, 0.42); p.armR = [0.4, 0.15, 0]; p.elbowR = 1.6; f = { eyes: 'happy', mouth: 'smile', brow: null }; }
    else { place(teacher, 3.2, FL, AISLE, -0.5); p = { armR: [0.4, 0.15, 0], elbowR: 1.6, armL: [0.5, 0.5, 0], elbowL: 1.9, head: [0, 0.4 * Math.sin(t * 2), 0] }; f = { eyes: 'open', mouth: 'smile', brow: 'up' }; }
    teacher.pose(p); teacher.setFace(f);
  }
  function pupilsUpdate(t, tease, slam) { for (const c of pupils) { const q = t + c.n * 1.7; let p, f = { eyes: 'half', mouth: 'flat', brow: null };
    if (c.mode === 'write') { p = WRITE(q, 0.3); p.head = [0.3, Math.sin(q * 0.9) * 0.15, 0]; f.eyes = 'open'; }
    else if (c.mode === 'sleep') { p = { ...SLUMP, spine: [0.82 + Math.sin(q * 3) * 0.02, 0, 0], head: [0.3, -1.25, 0] }; f = { eyes: 'closed', mouth: 'o', brow: null }; }
    else { p = { ...WRITE(0, 0.35), armL: [1.75, 0.0, 0.25], elbowL: 1.75, head: [0.12, -0.35 + Math.sin(q * 0.7) * 0.2, 0.12] }; }
    if (slam) { p.head = [0, -0.9, 0]; p.spine = [0.0, 0, 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; if (c.mode === 'sleep') p = { ...WRITE(0, 0.1), head: [0, -0.7, 0] }; }
    c.pose(p); c.setFace(f); } }

  const strBetween = (m, a, b) => { const d = tmp.copy(b).sub(a), L = d.length(); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(tmp2.set(0, 1, 0), d.normalize()); m.scale.set(0.012, L, 0.012); };
  return {
    render(t) {
      const tease = t < T_RW, tz = teaseT(t);
      skyMat.uniforms.top.value.setHex(STYLE4.skyTop); skyMat.uniforms.hor.value.setHex(STYLE4.skyHor); scene.fog.color.copy(skyMat.uniforms.hor.value);
      // ---- грунт, бункер ----
      const pit = !tease && t > T_NOTICE - 0.1, furn = tease || t > 24.0;
      fills.BUNK.visible = fills.SHAFT.visible = false; if (!tease && !pit) { const d = digY(t); setBox(fills.SHAFT, HOLE.x0, HOLE.x1, BUNK.y1, d, HOLE.z0, 0); if (t < T_SOIL) fills.SHAFT.visible = true; setBox(fills.BUNK, BUNK.x0, BUNK.x1, BUNK.y0, BUNK.y1, -BUNK.zd, 0); }
      bunk.visible = furn; ladder.visible = furn && (tease ? tz > 2.0 || tz < 1.0 : t < 32.3 || (t > 34 && t < 41.4)); crate.visible = pit && !furn; bunkL.intensity = tease || pit ? 2.8 : 0; { const sh = !tease && t > 28.3 && t < 32.38; bunkL.position.set(sh ? -1.7 : -0.2, BUNK.y1 - 0.35, sh ? -1.0 : -0.2); } /* герой в шахте — лампа сбоку, без пересвета */ bunk.userData.gar.forEach((b, i) => (b.visible = Math.sin(t * 4 + i) > -0.6));
      // ---- линолеум, доски, люк ----
      { const k = tease || pit ? -1 : 0.93 * smooth(seg(t, 10.95, 11.85)); roll.visible = k >= 0; if (k >= 0) roll.userData.set(k); }
      planks.forEach((q, i) => { const u = tease || pit ? 2 : (t - (12.55 + (3 - i) * 0.17)) / 0.55; q.o.visible = u < 1; if (u <= 0) { q.o.position.copy(q.p0); q.o.rotation.set(0, 0, 0); if (t > T_PRY) q.o.rotation.z = -0.03 * Math.max(0, Math.sin(t * 26 + i)); } else if (u < 1) { q.o.position.set(q.p0.x - 0.25 * u + q.r * 0.5 * u, q.p0.y + 1.7 * u - 2.6 * u * u, q.p0.z + 2.3 * u); q.o.rotation.set(-u * 2.6, q.r * u, u * 0.9); } });
      { let o = -1; if (tease) o = tz < 1.05 ? 1 - smooth(seg(tz, 0.9, 1.04)) : 0; else if (t > 26) o = 1 - smooth(seg(t, T_LID, 31.35)); lid.visible = o >= 0; lid.position.x = Math.max(0, o) * 0.92; }
      // ---- стул, рюкзак ----
      { const aside = !tease && t > T_LINO - 0.1 && t < T_NOTICE; heroChair.position.set(aside ? -1.8 : SEAT, 0, aside ? -1.36 : ZR); heroChair.rotation.y = aside ? 0.4 : 0;
        const fk = tease ? 0 : 0.95 * smooth(seg(t, 13.6, 15.9)) + 0.05 * seg(t, 16.3, 16.9); backpack.userData.fill(fk); if (t > T_AISLE && t < T_NOTICE) { backpack.position.set(-1.42, FL, AISLE + 0.12); backpack.rotation.y = 0.35; } else if (tease || t > T_NOTICE) { backpack.position.set(2.05, BY, -0.75); backpack.rotation.y = -0.3; backpack.userData.fill(1); } else if (t < T_LINO) { backpack.position.set(-1.45, FL, -0.32); backpack.rotation.y = 0.3; } else { backpack.position.set(-1.78, FL, -0.5); backpack.rotation.y = 0.35; const b = t > 13.6 && t < 15.95 ? Math.max(0, Math.sin(t * 10.5)) * 0.05 : 0; backpack.scale.set(1 + b, 1 - b, 1 + b); } if (!(t > T_LINO && t < T_AISLE)) backpack.scale.setScalar(1); }
      // ---- люди ----
      const ph = heroUpdate(t, tz, tease); dollUpdate(t, tz, tease); teacherUpdate(t, tz, tease); pupilsUpdate(t, tease, tease ? tz < 0.9 : t > T_SLAM && t < T_DIG);
      room.userData.board(tease ? 0.45 : t < 9 ? 0.45 : t < 17 ? 0.45 + 0.35 * seg(t, 9.3, 15) : 1);
      hero.group.updateMatrixWorld(true); doll.group.updateMatrixWorld(true);
      // ---- телефон в ладонях ----
      phone.visible = ph; phoneL.intensity = ph ? 0.09 : 0; if (ph) { hero.hands[0].getWorldPosition(tmp); hero.hands[1].getWorldPosition(tmp2); phone.position.copy(tmp).add(tmp2).multiplyScalar(0.5); phone.position.y += 0.07; hero.head.localToWorld(tmp.set(0, 0.32, 0.1)); phone.lookAt(tmp); phone.userData.draw(t); phoneL.position.copy(phone.position).lerp(tmp, 0.35); }
      // ---- набивка куклы: учебники и комки бумаги летят в ворот ----
      { const on = !tease && t > T_STUFF - 0.05 && t < 23.3; const all = [...books, ...wads]; const neckW = doll.spine.localToWorld(V3(0, 0.74, 0));
        all.forEach((b, i) => { const isB = i < 6; const t0 = isB ? T_STUFF + i * 0.32 : T_STUFF + 0.12 + (i - 6) * 0.23; const u = (t - t0) / 0.34; b.visible = on && u < 1 && (u > 0 || isB); if (!b.visible) return; const from = isB ? tmp2.set(-0.62 + (i % 2) * 0.03, BY - 0.02 + (5 - i) * 0.055, -0.95) : tmp2.set(0.2, BY + 0.85, -0.95);
          const k = clamp(u); b.position.copy(from).lerp(neckW, smooth(k)); b.position.y += Math.sin(k * Math.PI) * 0.45; b.rotation.set(k * 5, 0.2 * i + k * 3, k * 4); b.scale.setScalar(isB ? 1 - 0.35 * k : 1); }); }
      // ---- мяч и скотч ----
      if (!tease && t > T_BALL && t < T_TAPE + 0.02) { const u = smooth(seg(t, T_BALL, 25.15)); doll.ball.position.set(0, 0.27 + 0.32 * Math.sin(u * Math.PI) + 0.1 * (1 - u), 0.02 - 0.75 * (1 - u)); doll.ball.rotation.set((1 - u) * -5, 0, 0); } else { doll.ball.position.set(0, 0.27, 0.02); doll.ball.rotation.set(0, 0, 0); }
      tapeRoll.visible = !tease && t > T_TAPE - 0.05 && t < T_FACE; if (tapeRoll.visible) { const a = (t - T_TAPE) * 15; const c = doll.head.localToWorld(tmp.set(0, 0.27, 0)); tapeRoll.position.set(c.x + 0.29 * Math.cos(a) * 0.9, c.y + 0.29 * Math.sin(a), c.z + 0.12); tapeRoll.rotation.set(0, 0, a); }
      // ---- нитка кукловода ----
      { const on = !tease && t > 28.62 && t < T_DOWN; strings.forEach((s) => (s.visible = on)); if (on) { const h = doll.hands[0].getWorldPosition(V3()), hh = hero.hands[0].getWorldPosition(V3()), e = V3(lerp(h.x, hh.x, 0.4), DESKTOP + 0.01, ZR + 0.545); strBetween(strings[0], h, e); strBetween(strings[1], e, hh); } }
      // ---- земля летит в рюкзак ----
      { const on = !tease && t > 13.55 && t < 15.98; clods.visible = on; if (on) { const from = V3(-0.35, digY(t) + 0.08, -0.45), to = V3(-1.78, FL + 0.45, -0.5); for (let i = 0; i < 26; i++) { const u = (t * 1.75 + hash(i)) % 1; const k = u; tmp.copy(from).lerp(to, k); tmp.x += (hash(i * 3) - 0.5) * 0.2 * (1 - k); tmp.z += -0.3 * Math.sin(k * Math.PI) + (hash(i * 5) - 0.5) * 0.14; tmp.y += (0.85 + hash(i * 7) * 0.5) * 4 * k * (1 - k); m4.compose(tmp, qq.setFromEuler(eu.set(i + t * 6, i * 2, t * 4)), tmp2.setScalar(0.7 + hash(i * 9) * 0.9)); clods.setMatrixAt(i, m4); } clods.instanceMatrix.needsUpdate = true; } }
      { const on = !tease && t > T_AISLE - 0.1 && t < 17.1; crumbs.visible = on; if (on) { for (let i = 0; i < 16; i++) { const p0 = V3(-1.15 + hash(i) * 0.95, FL + 0.02, AISLE + 0.16 + hash(i * 3) * 0.34); const u = seg(t, 16.3 + i * 0.035, 16.52 + i * 0.035); tmp.copy(p0).lerp(V3(-1.42, FL + 0.5, AISLE + 0.12), u); tmp.y += Math.sin(u * Math.PI) * 0.35; m4.compose(tmp, qq.setFromEuler(eu.set(u * 6, i, u * 4)), tmp2.setScalar(u >= 1 ? 0.0001 : 1)); crumbs.setMatrixAt(i, m4); } crumbs.instanceMatrix.needsUpdate = true; } }
      { const on = !tease && t > 17.0 && t < 17.75; glint.visible = on; if (on) { for (let i = 0; i < 16; i++) { const s = Math.sin(seg(t, 17.0 + hash(i) * 0.3, 17.4 + hash(i) * 0.3) * Math.PI); m4.compose(tmp.set(-1.2 + hash(i * 3) * 1.1, FL + 0.05 + hash(i * 7) * 0.3, AISLE + 0.15 + hash(i * 5) * 0.4), qq.setFromEuler(eu.set(t * 3, i, 0)), tmp2.setScalar(Math.max(0.001, s))); glint.setMatrixAt(i, m4); } glint.instanceMatrix.needsUpdate = true; } }
      { const on = !tease && t > T_CONGR && t < 41.6; confetti.visible = on; if (on) { const wide = t > 38.6; for (let i = 0; i < 170; i++) { const u = ((t - T_CONGR) * (wide ? 0.32 : 0.5) + hash(i * 2.3)) % 1; if (wide) tmp.set(-7 + hash(i) * 15 + Math.sin(t * 2 + i) * 0.4, 9 - u * 9, 0.2 + hash(i * 7) * 2); else tmp.set(BUNK.x0 + 0.1 + hash(i) * 4.6, BUNK.y1 - 0.1 - u * 2.0, -0.15 - hash(i * 7) * 2.6); m4.compose(tmp, qq.setFromEuler(eu.set(t * 4 + i, t * 3 + i, 0)), tmp2.setScalar(wide ? 1 : 0.32)); confetti.setMatrixAt(i, m4); } confetti.instanceMatrix.needsUpdate = true; } }
      // ---- цвет ----
      const vhs = smooth(seg(t, T_RW0, T_RW0 + 0.05)) * (1 - smooth(seg(t, T_RW - 0.05, T_RW))), ifK = tease ? 0 : smooth(seg(t, 17.75, 17.95)) * (1 - smooth(seg(t, 19.95, 20.15)));
      const G1 = grade.uniforms; G1.time.value = t; G1.vhs.value = vhs; G1.sat.value = STYLE4.sat - ifK * 0.72 - vhs * 0.3; G1.tint.value.set(1 + ifK * 0.05, 1, 1 - ifK * 0.05); G1.flash.value = !tease ? Math.max(0, 1 - Math.abs(t - T_SLAM - 0.02) / 0.07) * 0.2 : 0;
      // ---- камера ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(Math.max(0, t - 1 / 30));
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov; if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix(); camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      if (!DBG) cam.position.y += (tease && tz < 0.75 ? Math.sin(tz * 60) * 0.012 : 0) + (tease ? wobble(tz, 1.03, 8, 8) * 0.04 : wobble(t, T_SLAM, 10, 6) * 0.05 + wobble(t, T_SEAT + 0.33, 9, 9) * 0.02 + wobble(t, 31.35, 9, 9) * 0.02);
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08); if (vel.length() < 0.004) vel.set(0, 0); if (vhs > 0) vel.multiplyScalar(0.3);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-STYLE4.blurK);
      composer.render(); hud.draw(t, cam, { tease, tz, hero, doll, teacher, phone, backpack, lid });
    },
  };
}
