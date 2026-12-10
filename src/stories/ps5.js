// «Защита PS5 от брата» — cutaway house, plasticine frog characters, 9:16, 30 fps. Times = voice-over times (audio/ps5_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { walkPose } from '../char3d.js';
import * as TX from '../tex.js';
import { PS5HUD } from './ps5_hud.js';
import { makeHouse, makeFence, makeTree as busTree } from './bus_models.js';
import { V3, sm, metal, box, cyl, shadowAll, L, makeFrog, clayify, wallpaper, wbox, makeComod, makeDoor, makeBracket, makeBeam, makeTV, makePS5, makeStand, makeGamepad, makeChair, makeBed, makeBookshelf, makeSaw, makeDrill, makeTape, makeOnAir, makePoster, makeKidBed, makeToys, makeWindow, TREE, makeTree, makeBush, makeFoamPanel, makeSofaSimple, makeLampFloor } from './ps5_models.js';

export const DURATION = 51.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);

// ---------- key times (voice) ----------
const T_SLAM = 0.85, T_BRAT = 2.1, T_PS5 = 2.8, T_NO = 3.74, T_POKE = 4.1, T_PUSH = 4.48,
  T_THEN = 5.8, T_STEEL = 6.64, T_SKOBY = 7.02, T_BRUS = 7.74, T_CASTLE = 8.4, T_BONK = 8.75,
  T_NIGHT = 9.4, T_HEAR = 9.78, T_GTA = 10.2, T_WALL = 11.26, T_2AM = 11.74, T_SNITCH = 12.54, T_MOM = 13.22,
  T_BUILD = 14.04, T_SOUND = 15.32, T_STUDIO = 16.28,
  T_NOTICE = 17.62, T_LIGHT = 18.08, T_GAP = 18.94, T_SEAL = 20.36, T_SEAL1 = 21.5,
  T_CLIMB = 22.48, T_WIN = 23.22, T_SAW = 24.46, T_CUT = 25.0,
  T_MOMF = 25.72, T_FIND = 25.98, T_BRUS2 = 26.66, T_RIP = 27.24,
  T_MASK = 28.72, T_ENTR = 29.22, T_SHELF = 30.04, T_OPEN = 31.28, T_FAKE = 31.88, T_BOOK = 32.46, T_ROOM = 33.16, T_VANISH = 34.26,
  T_FINAL = 35.38, T_SIT = 36.02, T_GTA2 = 36.64, T_BUT = 38.02, T_PAD = 38.2, T_ZERO = 39.4,
  T_FB = 40.14, T_SNEAK = 40.4, T_NODOOR = 41.98, T_PLAYED = 42.72, T_DAY = 43.12, T_UNDER0 = 43.4, T_UNDER = 44.18,
  T_CONG = 45.58, T_WALLED = 47.12, T_ALONE = 48.2;
const fbMode = (t) => t >= T_FB && t < T_UNDER; // flashback: door removed, no bookshelf, brother sneaks in

// night amount
const nightK = (t) => (t < 9.3 ? 0 : t < 22.3 ? 1 : t < T_FINAL - 0.05 ? 0 : fbMode(t) ? 0 : 0.55);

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

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  // hook: hero shoves the dresser, slam
  [0.0, [0.5, 1.45, 1.6], [1.9, 0.8, -1.85], 50],
  [0.8, [-0.2, 1.3, 1.45], [0.45, 0.85, -1.85], 46],
  [1.45, [2.2, 1.2, 1.9], [0.45, 1.0, -1.9], 46],
  [1.9, [2.25, 1.2, 1.75], [0.45, 1.0, -1.9], 46],
  [2.1, [-2.0, 1.1, 1.0], [-0.85, 0.66, -1.65], 42, 'whip'],
  [2.65, [-2.05, 1.1, 0.8], [-0.85, 0.66, -1.65], 42],
  [2.85, [2.35, 1.12, -1.5], [2.55, 0.78, -3.33], 40, 'whip'],
  [3.6, [2.38, 1.06, -1.8], [2.55, 0.78, -3.33], 36],
  [3.85, [1.5, 1.35, 6.2], [1.2, 0.8, -1.8], 48, 'whip'],
  [5.6, [1.8, 1.3, 5.8], [1.4, 0.75, -1.8], 48],
  // brackets + beam
  [5.95, [2.6, 1.6, -3.1], [0.55, 1.0, -1.2], 50, 'whip'],
  [7.6, [2.4, 1.55, -3.0], [0.45, 1.0, -1.4], 50],
  [8.3, [-0.3, 1.35, 5.2], [-0.4, 0.95, -1.8], 48],
  [9.25, [-0.3, 1.3, 4.9], [-0.45, 0.95, -1.8], 48],
  // night: playing loud
  [9.45, [1.95, 1.5, -3.2], [1.9, 1.0, -1.4], 56, 'whip'],
  [10.75, [1.95, 1.45, -3.05], [1.9, 1.0, -1.4], 54],
  [11.0, [-2.2, 1.4, 13.5], [-2.4, 0.9, -1.8], 46],
  [12.2, [-2.6, 1.35, 12.6], [-2.6, 0.9, -1.8], 46],
  [12.45, [-1.8, 1.25, 2.8], [-1.95, 0.95, -1.4], 44, 'whip'],
  [13.65, [-1.8, 1.2, 2.5], [-1.95, 0.95, -1.4], 44],
  // second wall
  [13.85, [3.2, 1.65, 2.3], [0.4, 1.2, -1.8], 54, 'whip'],
  [16.1, [3.0, 1.6, 2.0], [0.4, 1.3, -1.8], 54],
  [16.9, [2.8, 1.65, 1.6], [0.4, 1.6, -1.8], 50],
  // light under the door
  [17.35, [-2.7, 0.55, 0.3], [-0.6, 0.2, -1.9], 46, 'whip'],
  [18.7, [-2.4, 0.45, 0.0], [-0.5, 0.15, -1.9], 42],
  [19.1, [-0.55, 0.25, -0.95], [-0.2, 0.04, -1.88], 38],
  [19.85, [-0.5, 0.22, -1.0], [-0.2, 0.04, -1.88], 36],
  [20.05, [2.3, 1.7, 0.9], [0.15, 0.25, -1.85], 44, 'whip'],
  [21.45, [2.1, 1.6, 0.7], [0.15, 0.2, -1.85], 44],
  [21.7, [-2.4, 0.5, 0.0], [-0.5, 0.15, -1.9], 44, 'whip'],
  [22.25, [-2.4, 0.5, -0.2], [-0.5, 0.15, -1.9], 44],
  // tree
  [22.5, [8.6, -1.4, 5.0], [6.9, -1.2, -1.7], 48, 'whip'],
  [23.3, [8.4, 0.2, 4.8], [6.6, 0.2, -1.7], 48],
  [24.3, [7.8, 1.1, 4.4], [5.9, 0.8, -1.7], 48],
  [25.1, [7.9, 0.3, 4.8], [6.0, -0.8, -1.7], 50],
  [25.6, [7.9, -0.8, 5.2], [6.0, -2.4, -1.6], 52],
  // mom rips the door
  [25.8, [-2.4, 1.45, 2.6], [-0.5, 1.0, -1.9], 48, 'whip'],
  [27.1, [-2.3, 1.4, 2.3], [-0.5, 1.0, -1.9], 48],
  [28.3, [-2.6, 1.45, 2.8], [-0.9, 1.0, -1.9], 48],
  // bookshelf
  [28.6, [-2.4, 1.35, 2.4], [-0.6, 1.0, -1.9], 48, 'whip'],
  [30.9, [-2.2, 1.4, 2.0], [-0.5, 1.0, -1.9], 48],
  [31.3, [-1.75, 1.3, -3.15], [-0.5, 1.0, -1.75], 42, 'whip'],
  [32.3, [-1.7, 1.25, -3.1], [-0.5, 1.0, -1.8], 40],
  [32.6, [-2.4, 1.4, 2.2], [-0.4, 0.95, -1.9], 48],
  [33.1, [-2.4, 1.4, 2.1], [-0.4, 0.95, -1.9], 48],
  // room vanishes
  [33.5, [0.4, 1.2, 15.0], [0.4, 0.6, -1.8], 46],
  [35.2, [0.4, 1.3, 14.0], [0.4, 0.6, -1.8], 46],
  // finally playing
  [35.45, [1.95, 1.6, -3.25], [1.9, 1.0, -1.4], 60, 'whip'],
  [37.9, [1.95, 1.55, -3.15], [1.9, 1.0, -1.4], 58],
  [38.3, [1.95, 1.45, -3.05], [1.9, 1.05, -1.4], 52],
  [39.95, [1.95, 1.4, -3.0], [1.9, 1.08, -1.4], 48],
  // flashback
  [40.2, [-2.2, 1.05, 2.2], [-0.9, 0.6, -1.8], 46, 'whip'],
  [41.6, [-1.2, 1.05, 2.2], [0.3, 0.6, -1.85], 46],
  [42.0, [0.4, 1.1, 2.6], [1.2, 0.7, -2.0], 46],
  [42.6, [0.6, 1.1, 2.4], [1.6, 0.75, -2.2], 46],
  [42.75, [1.95, 1.5, -3.2], [1.9, 0.9, -1.5], 54, 'whip'],
  [43.4, [1.95, 1.45, -3.1], [1.9, 0.9, -1.5], 54],
  [43.6, [3.4, 0.6, 0.6], [3.6, 0.35, -2.9], 46],
  [44.1, [3.4, 0.55, 0.4], [3.6, 0.3, -2.9], 46],
  // present: under the bed
  [44.3, [3.75, 0.6, -0.2], [3.72, 0.3, -2.7], 44, 'whip'],
  [45.4, [3.75, 0.62, -0.35], [3.72, 0.3, -2.7], 42],
  [45.7, [3.7, 1.35, 1.7], [2.45, 0.75, -2.0], 50, 'whip'],
  [46.9, [3.6, 1.3, 1.4], [2.45, 0.75, -2.0], 50],
  [48.2, [2.3, 1.45, 7.0], [2.2, 0.9, -1.8], 46],
  [51.0, [2.2, 1.7, 9.6], [2.0, 0.9, -1.8], 46],
];
function camAt(t) {
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfdde8, 50, 220);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5a9ee0) }, hor: { value: new THREE.Color(0xdbe8f0) }, night: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float night; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, mix(vec3(1.0), vec3(0.35,0.4,0.6), night), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.55);
        float st = step(0.9965, n(floor(vP.xy*420.0 + vP.z*97.0))) * smoothstep(0.05, 0.3, vP.y) * night; c += st * 0.9; gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const moon = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false, toneMapped: false })); moon.position.set(-60, 110, -400); moon.lookAt(0, 0, 0); scene.add(moon);
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x7a6040, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4); sun.position.set(-8, 16, 14); sun.target.position.set(-1, -1, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 12, bottom: -10, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const frontFill = new THREE.DirectionalLight(0xfff0e0, 0.6); frontFill.position.set(2, 4, 20); scene.add(frontFill);
  const roomL = new THREE.PointLight(0xffd8a0, 0, 9, 1.2); roomL.position.set(2.4, 2.5, -1.6); scene.add(roomL);
  const tvL = new THREE.PointLight(0xc070ff, 0, 6, 1.3); tvL.position.set(1.9, 1.0, -2.6); scene.add(tvL);
  const hallL = new THREE.PointLight(0xffc880, 0, 6, 1.4); hallL.position.set(-1.6, 2.4, -1.8); scene.add(hallL);
  const broL = new THREE.PointLight(0x8aa8ff, 0, 7, 1.4); broL.position.set(-5.2, 2.2, -1.5); scene.add(broL);
  const gapL = new THREE.PointLight(0x9ad0ff, 0, 2.2, 1.6); gapL.position.set(-0.45, 0.08, -1.88); scene.add(gapL);

  // ---------- house (cutaway, section z = 0) ----------
  const mat = (map, extra = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.85, ...extra });
  const M = { hero: mat(wallpaper('hero')), hall: mat(wallpaper('hall')), bro: mat(wallpaper('bro')), down: mat(wallpaper('down')), cut: mat(wallpaper('plaster')), side: mat(wallpaper('siding')) };
  const plk = TX.planks(4); const floorM = new THREE.MeshStandardMaterial({ map: plk.map, bumpMap: plk.bump, bumpScale: 0.6, roughness: 0.75 }); floorM.map.repeat.set(0.5, 0.5); floorM.bumpMap.repeat.set(0.5, 0.5);
  const plk2 = TX.planks(9, ['#b07a48', '#a06a3c', '#bc8652', '#9a6436']); const floorM2 = new THREE.MeshStandardMaterial({ map: plk2.map, roughness: 0.75 }); floorM2.map.repeat.set(0.5, 0.5);
  const ceilM = sm(0xf6f2ea, { roughness: 0.9 });
  const HOUSE = new THREE.Group(); scene.add(HOUSE);
  const C = M.cut;
  const room = (inner) => [inner, inner, C, C, C, inner];
  const xwall = (x0, x1, y0, y1, z0, z1, mpx, mnx) => HOUSE.add(wbox(x0, x1, y0, y1, z0, z1, [mpx, mnx, C, C, C, C]));
  const zB = -3.8, zF = 0.0, Y1 = L.ceil;
  // floors / ceilings
  HOUSE.add(wbox(-7.4, 5.2, -0.3, 0, zB, zF, [C, C, floorM, C, C, C], 2)); // 2nd floor slab (planks on top)
  HOUSE.add(wbox(-7.4, 5.2, Y1, Y1 + 0.22, zB, zF, [C, C, C, ceilM, C, C]));
  HOUSE.add(wbox(-7.4, 5.2, L.ground - 0.2, L.ground + 0.2, zB, zF, [C, C, floorM2, C, C, C], 2));
  // back walls per room
  HOUSE.add(wbox(-7.2, -3.2, 0, Y1, zB, -3.6, [C, C, C, C, M.bro, C]));
  HOUSE.add(wbox(-3.2, -0.2, 0, Y1, zB, -3.6, [C, C, C, C, M.hall, C]));
  HOUSE.add(wbox(-0.2, 5.0, 0, Y1, zB, -3.6, [C, C, C, C, M.hero, C]));
  HOUSE.add(wbox(-7.2, 5.0, L.ground + 0.2, -0.3, zB, -3.6, [C, C, C, C, M.down, C]));
  // exterior side walls
  xwall(-7.4, -7.2, L.ground - 0.2, Y1 + 0.22, zB, zF, M.bro, M.side);
  { const w = L.win; // right wall with window hole
    xwall(5.0, 5.2, L.ground - 0.2, w.y0, zB, zF, M.side, M.hero); xwall(5.0, 5.2, w.y1, Y1 + 0.22, zB, zF, M.side, M.hero);
    xwall(5.0, 5.2, w.y0, w.y1, zB, w.z0, M.side, M.hero); xwall(5.0, 5.2, w.y0, w.y1, w.z1, zF, M.side, M.hero); }
  // brother/hall wall with open doorway
  { const d = L.bdoor; xwall(-3.2, -3.0, 0, Y1, -3.6, d.z0, M.hall, M.bro); xwall(-3.2, -3.0, 0, Y1, d.z1, zF, M.hall, M.bro); xwall(-3.2, -3.0, d.h, Y1, d.z0, d.z1, M.hall, M.bro); }
  // hall/hero wall with the door
  { const d = L.door; xwall(-0.2, 0, 0, Y1, -3.6, d.z0, M.hero, M.hall); xwall(-0.2, 0, 0, Y1, d.z1, zF, M.hero, M.hall); xwall(-0.2, 0, d.h, Y1, d.z0, d.z1, M.hero, M.hall);
    const trim = sm(0xf6f1e6); for (const sx of [-0.22, 0.02]) { box(HOUSE, 0.04, d.h + 0.08, 0.08, trim, sx, d.h / 2, d.z0 - 0.04); box(HOUSE, 0.04, d.h + 0.08, 0.08, trim, sx, d.h / 2, d.z1 + 0.04); box(HOUSE, 0.04, 0.08, d.z1 - d.z0 + 0.16, trim, sx, d.h + 0.04, (d.z0 + d.z1) / 2); } }
  // skirting boards
  { const sk = sm(0xf6f1e6); for (const [x0, x1] of [[-7.2, -3.2], [-3.0, -0.2], [0, 5.0]]) box(HOUSE, x1 - x0, 0.1, 0.03, sk, (x0 + x1) / 2, 0.05, -3.585); }
  // roof
  { const roofM = sm(0xb8442e, { roughness: 0.8 }); const ridgeX = -1.1, ridgeY = 5.1, y0 = Y1 + 0.22;
    for (const [xa, xb] of [[-7.8, ridgeX], [5.6, ridgeX]]) { const len = Math.hypot(xb - xa, ridgeY - y0); const r = box(HOUSE, len, 0.18, 4.4, roofM, (xa + xb) / 2, (y0 + ridgeY) / 2, -1.9); r.rotation.z = Math.atan2(ridgeY - y0, xb - xa); if (xb < xa) r.rotation.z = Math.atan2(ridgeY - y0, xb - xa) - Math.PI; r.castShadow = true; }
    const tri = new THREE.Shape(); tri.moveTo(-7.4, y0); tri.lineTo(5.2, y0); tri.lineTo(ridgeX, ridgeY - 0.1); tri.closePath(); const tg = new THREE.ShapeGeometry(tri); const tm = new THREE.Mesh(tg, sm(0x8a6a4a, { side: THREE.DoubleSide })); tm.position.z = -3.7; HOUSE.add(tm);
    const attic = new THREE.Mesh(new THREE.ShapeGeometry(tri), sm(0x6a4a30, { side: THREE.DoubleSide })); attic.position.z = -0.05; attic.scale.set(1, 1, 1); attic.visible = false; HOUSE.add(attic); }
  // downstairs living room
  { const D = new THREE.Group(); HOUSE.add(D); const s1 = makeSofaSimple(0x3a8a7a); s1.position.set(-2.0, L.ground + 0.2, -3.0); D.add(s1);
    const lp = makeLampFloor(); lp.position.set(-3.4, L.ground + 0.2, -3.2); D.add(lp); const tb = new THREE.Group(); box(tb, 1.0, 0.06, 0.6, sm(0x8a5a30), 0, 0.42, 0, 0.02); for (const [x, z] of [[-0.4, -0.22], [0.4, -0.22], [-0.4, 0.22], [0.4, 0.22]]) box(tb, 0.05, 0.4, 0.05, sm(0x6a4424), x, 0.2, z); tb.position.set(-2.0, L.ground + 0.2, -1.6); D.add(shadowAll(tb));
    const fr = new THREE.Group(); box(fr, 0.8, 1.9, 0.7, sm(0xf2f2f2, { roughness: 0.3 }), 0, 0.95, 0, 0.06); box(fr, 0.03, 0.4, 0.04, metal(0x999999), 0.3, 1.2, 0.36); fr.position.set(2.8, L.ground + 0.2, -3.15); D.add(shadowAll(fr));
    const st = new THREE.Group(); for (let i = 0; i < 9; i++) box(st, 0.9, 0.2, 0.3, sm(0xa0703e), 0, i * 0.33 + 0.1, -i * 0.3, 0.01); st.position.set(-5.6, L.ground + 0.2, -0.9); st.visible = false; D.add(st);
    const pic = makePoster('ПОДПИШИСЬ', '#ffd24a', '#c8302a', 0.9, 0.6, '★'); pic.position.set(0.6, -1.6, -3.59); D.add(pic); }
  // ---------- hero room ----------
  const ROOM = new THREE.Group(); scene.add(ROOM);
  const stand = makeStand(); stand.position.set(1.95, 0, -3.36); ROOM.add(stand);
  const tv = makeTV(); tv.position.set(1.8, 0.5, -3.45); ROOM.add(tv);
  const ps5 = makePS5(); ps5.position.set(2.6, 0.5, -3.33); ps5.scale.setScalar(1.3); ROOM.add(ps5);
  const chair = makeChair(); chair.position.set(1.9, 0, -1.6); chair.rotation.y = Math.PI; ROOM.add(chair);
  const bed = makeBed(); bed.position.set(3.95, 0, -3.03); ROOM.add(bed); const BU = bed.userData;
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.0, 40), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (g, w, h) => { for (let i = 7; i > 0; i--) { g.fillStyle = ['#2a2a3a', '#c04aff', '#4aa8ff', '#1a1a28'][i % 4]; g.beginPath(); g.arc(w / 2, h / 2, i * 18, 0, 7); g.fill(); } }), roughness: 0.95 })); rug.rotation.x = -Math.PI / 2; rug.scale.y = 0.7; rug.position.set(2.1, 0.005, -1.9); rug.receiveShadow = true; ROOM.add(rug);
  const poster1 = makePoster('ИГРАЙ', '#7a3ab8', '#ffd24a', 0.6, 0.85, '▲'); poster1.position.set(0.75, 1.65, -3.59); ROOM.add(poster1);
  const poster2 = makePoster('PS5', '#1a2a5a', '#ffffff', 0.5, 0.7, '◯'); poster2.position.set(3.3, 1.9, -3.59); ROOM.add(poster2);
  const win = makeWindow(); scene.add(win);
  const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: 0xc04aff, toneMapped: false })); ledStrip.position.set(2.5, 2.76, -3.57); ROOM.add(ledStrip);
  const ceilLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 24), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0d0, emissiveIntensity: 0.2 })); ceilLamp.position.set(2.4, 2.77, -1.8); ROOM.add(ceilLamp);
  const gamepad = makeGamepad(); scene.add(gamepad);
  // hallway
  const HALL = new THREE.Group(); scene.add(HALL);
  { const hp = makePoster('СЕМЬЯ', '#f4e8d0', '#6a4a30', 0.55, 0.42, '♥'); hp.position.set(-1.6, 1.6, -3.59); HALL.add(hp);
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), sm(0xb8442e, { roughness: 0.95 })); runner.rotation.x = -Math.PI / 2; runner.position.set(-1.6, 0.004, -1.9); runner.receiveShadow = true; HALL.add(runner);
    const tbl = new THREE.Group(); box(tbl, 0.5, 0.04, 0.35, sm(0x8a5a30), 0, 0.75, 0, 0.01); for (const [x, z] of [[-0.2, -0.13], [0.2, -0.13], [-0.2, 0.13], [0.2, 0.13]]) box(tbl, 0.035, 0.75, 0.035, sm(0x6a4424), x, 0.375, z); cyl(tbl, 0.06, 0.08, 0.25, sm(0x5a8ad8), 0, 0.9, 0, 12); tbl.position.set(-2.55, 0, -3.35); HALL.add(shadowAll(tbl)); }
  // brother's room
  const BRO = new THREE.Group(); scene.add(BRO);
  const kidBed = makeKidBed(); kidBed.position.set(-5.55, 0, -2.68); kidBed.rotation.y = -Math.PI / 2; BRO.add(kidBed);
  const toys = makeToys(); toys.position.set(-4.3, 0, -3.2); BRO.add(toys);
  { const bp = makePoster('ГЕЙМЕР', '#ff6a3a', '#ffffff', 0.55, 0.75, '✚'); bp.position.set(-4.4, 1.7, -3.59); BRO.add(bp); }
  // ---------- door, dresser, brace ----------
  const door = makeDoor(); door.position.set(-0.1, 0, L.door.z0); scene.add(door); const DU = door.userData;
  const comod = makeComod(); scene.add(comod);
  const DZ = (L.door.z0 + L.door.z1) / 2;
  const brackets = [makeBracket(), makeBracket()]; brackets.forEach((b, i) => { b.position.set(0, 0.95, i ? L.door.z1 + 0.13 : L.door.z0 - 0.13); scene.add(b); });
  const beam = makeBeam(1.75); beam.position.set(0.11, 0.98, DZ); scene.add(beam);
  const drill = makeDrill(); const saw = makeSaw(); const tape = makeTape();
  const pole = new THREE.Group(); { cyl(pole, 0.018, 0.018, 1.7, sm(0xd8b060), 0, -0.85, 0, 8); const sb = makeSaw(); sb.rotation.z = -Math.PI / 2; sb.position.set(0, -1.65, 0); pole.add(sb); shadowAll(pole); }
  const rubber = new THREE.Group(); { const rm = sm(0x111114, { roughness: 0.55 }); const W = DU.W; const strip = box(rubber, 0.07, 0.045, W - 0.04, rm, 0.045, 0.02, W / 2); rubber.userData.strip = strip; const side = box(rubber, 0.06, DU.H, 0.04, rm, 0.045, DU.H / 2, W - 0.02); rubber.userData.side = side; } DU.slab.add(rubber);
  // ---------- second (soundproof) wall: bricks + foam ----------
  const SW = { x0: 0.02, x1: 0.36, z0: L.door.z0 - 0.45, z1: L.door.z1 + 0.45, h: 2.35 }; // doorway in the second wall
  const brickM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const bricks = []; { const bw = 0.26, bh = 0.1; for (let j = 0; j < 28; j++) { const y = j * bh + bh / 2; const off = (j % 2) * bw / 2; for (let z = -3.6 - off; z < 0; z += bw) { const za = Math.max(-3.6, z), zb = Math.min(0, z + bw); if (zb - za < 0.04) continue; const zc = (za + zb) / 2; if (y < SW.h && zc > SW.z0 && zc < SW.z1) continue; bricks.push({ y, za, zb, j }); } } }
  const brickInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), brickM, bricks.length); brickInst.castShadow = true; brickInst.receiveShadow = true; scene.add(brickInst);
  { const col = new THREE.Color(); bricks.forEach((b, i) => brickInst.setColorAt(i, col.setHSL(0.03 + hash(i) * 0.03, 0.55, 0.48 + (hash(i * 7) - 0.5) * 0.1))); }
  const foams = []; { const pw = 0.6, ph = 0.6; for (let j = 0; j < 4; j++) for (let z = -3.6; z < -0.01; z += pw) { const zc = z + pw / 2, yc = j * ph + ph / 2; if (yc < SW.h && zc > SW.z0 - 0.05 && zc < SW.z1 + 0.05) continue; const w = Math.min(pw, -z); const f = makeFoamPanel(w - 0.02, ph - 0.02, 4, 4); f.position.set(SW.x1, j * ph + 0.01, z + 0.01); scene.add(f); foams.push({ f, k: foams.length }); } }
  const onAir = makeOnAir(); onAir.position.set(SW.x1 + 0.05, 2.55, DZ); scene.add(onAir);
  // light spill under the door (hallway floor)
  const spillT = canvasTex(256, 64, (g, w, h) => { const gr = g.createLinearGradient(w, 0, 0, 0); gr.addColorStop(0, 'rgba(170,220,255,1)'); gr.addColorStop(0.25, 'rgba(150,200,255,0.55)'); gr.addColorStop(1, 'rgba(120,180,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const g2 = g.createLinearGradient(0, 0, 0, h); g2.addColorStop(0, 'rgba(0,0,0,1)'); g2.addColorStop(0.2, 'rgba(0,0,0,0)'); g2.addColorStop(0.8, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = g2; g.fillRect(0, 0, w, h); });
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), new THREE.MeshBasicMaterial({ map: spillT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); spill.rotation.x = -Math.PI / 2; spill.position.set(-0.2 - 0.7, 0.006, DZ); scene.add(spill);
  const gapLine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, DU.W - 0.04), new THREE.MeshBasicMaterial({ color: 0xcfe8ff, toneMapped: false })); gapLine.position.set(-0.13, 0.012, DZ); scene.add(gapLine);
  // ---------- secret bookshelf ----------
  const shelf = makeBookshelf(); scene.add(shelf); const SU = shelf.userData;
  // front cover (the room "disappears")
  const cover = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 3.3), new THREE.MeshStandardMaterial({ map: wallpaper('plaster'), roughness: 0.9, transparent: true, opacity: 1 })); cover.position.set(2.5, 1.35, 0.02); scene.add(cover);
  const coverBrick = TX.brick(3); cover.material.map = coverBrick.map; coverBrick.map.repeat.set(2.5, 1.6);
  // ---------- outside ----------
  const OUT = new THREE.Group(); scene.add(OUT);
  { const gT = TX.grass(8); gT.map.repeat.set(40, 40); const gm = new THREE.MeshStandardMaterial({ map: gT.map, roughness: 0.95 }); const gp = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), gm); gp.rotation.x = -Math.PI / 2; gp.position.set(0, L.ground - 0.01, -60); gp.receiveShadow = true; OUT.add(gp);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 3), sm(0xc8b8a0)); path.rotation.x = -Math.PI / 2; path.position.set(-1.1, L.ground + 0.005, 1.6); path.receiveShadow = true; OUT.add(path);
    for (const [x, z, w, d, c, s] of [[-14, -16, 7, 6, 0xf2e2c2, 2], [10, -18, 8, 6, 0xd8e8f0, 3], [-26, -22, 7, 6, 0xf0d0d8, 4], [22, -24, 7, 6, 0xe8f0d0, 5]]) { const h = makeHouse(w, d, '#' + new THREE.Color(c).getHexString(), '#8a3a2a', s); h.position.set(x, L.ground, z); OUT.add(h); }
    OUT.add(makeFence(-13, -8, 13, -8)); OUT.children[OUT.children.length - 1].position.y = L.ground;
    for (const [x, z, h, s] of [[-10, -6, 6, 2], [-16, -2, 5.5, 4], [14, -6, 6.5, 6], [3, -12, 7, 5]]) { const tr = busTree(h, s); tr.position.set(x, L.ground, z); OUT.add(tr); }
    for (const [x, z, s, sd] of [[-8.6, -1.0, 1.0, 11], [-9.2, -3.5, 0.9, 12]]) { const b = makeBush(sd, s); b.position.set(x, L.ground, z); OUT.add(b); } }
  const tree = makeTree(); scene.add(tree); const TU = tree.userData;
  const landBush = makeBush(21, 1.25); landBush.position.set(5.95, L.ground, -1.55); scene.add(landBush);
  { const r = rng(9); for (let i = 0; i < 8; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 5 - 12 + r() * 3, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } c.position.set(-120 + i * 34 + r() * 10, 50 + r() * 25, -220 - r() * 80); c.userData.cloud = true; scene.add(c); } }

  // ---------- characters (frogs like the reference picture) ----------
  const hero = makeFrog({ skin: '#5cc93a', coat: '#f6b437', pants: '#1c9c92', shoes: '#f4efe2', sole: '#e03a2a' }); scene.add(hero.group); hero.group.scale.setScalar(0.78);
  const bro = makeFrog({ skin: '#86d84e', coat: '#e8433a', pants: '#2b4a8f', shoes: '#ffd23a', sole: '#ffffff', cuff: '#e8433a' }); scene.add(bro.group); bro.group.scale.setScalar(0.56);
  { const capM = sm(0x2a6ad8); const cap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), capM); cap.scale.set(1.05, 0.55, 1.0); cap.position.set(0, 0.55, -0.12); bro.head.add(cap); const vis = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 20, 1, false, 0, Math.PI), capM); vis.position.set(0, 0.56, -0.38); vis.rotation.y = -Math.PI / 2; bro.head.add(vis); }
  const mom = makeFrog({ skin: '#4fb446', coat: '#f08ab8', pants: '#f08ab8', skirt: '#f08ab8', shoes: '#ffffff', sole: '#f08ab8', lip: '#e0284a', hood: false }); scene.add(mom.group); mom.group.scale.setScalar(0.84);
  { const cols = [0x5ab8ff, 0xffd24a, 0xff7ab0]; for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 14), sm(cols[i])); c.rotation.z = Math.PI / 2; c.position.set((i - 1) * 0.12, 0.7, -0.08 - (i % 2) * 0.06); mom.head.add(c); }
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.025, 8, 30), sm(0xd8608a)); belt.rotation.x = Math.PI / 2; belt.scale.z = 0.76; belt.position.y = 0.05; mom.spine.add(belt);
    for (let i = 0; i < 9; i++) { const a = -0.9 + i * 0.225; const p = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), sm(0xffffff, { roughness: 0.2 })); p.position.set(Math.sin(a) * 0.2, 0.63 - Math.cos(a) * 0.04, Math.cos(a) * 0.16); mom.spine.add(p); } }
  const people = [hero, bro, mom];
  clayify(people);
  // hand props
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); };
  holdIn(drill, hero, 0, 0); drill.rotation.set(-Math.PI / 2, 0, 0);
  holdIn(pole, hero, 0, 0); pole.rotation.set(0, 0, 0);
  holdIn(tape, hero, 0, 0);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.32, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new PS5HUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

  // ---------- poses ----------
  const SIT = { legR: [1.45, 0.1], legL: [1.45, 0.14], kneeR: 1.45, kneeL: 1.45, hipY: -0.38 };
  const CROSS = { armR: [1.15, -0.55, 0.2], elbowR: 2.0, armL: [1.0, -0.55, -0.2], elbowL: 2.0 };
  const PLAY = (t, fast = 1) => { const j = Math.sin(t * 13 * fast) * 0.05; return { armR: [1.05 + j, -0.28, 0], elbowR: 1.55, armL: [1.05 - j, -0.28, 0], elbowL: 1.55, spine: [0.15, 0, 0], head: [0.05 + j, 0, 0] }; };
  const place = (ch, x, y, z, ry = 0) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); ch.group.visible = true; };
  const talk = (t, on = true) => (on && Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const walkBetween = (ch, a, b, t0, t1, t, spd = 10, amp = 0.5) => { const u = seg(t, t0, t1); const p = a.clone().lerp(b, smooth(u)); const ry = Math.atan2(b.x - a.x, b.z - a.z); place(ch, p.x, p.y, p.z, ry); return u > 0 && u < 1 ? walkPose(t * spd, amp) : {}; };
  const sitChairY = 0.58 - 0.6 * 0.78;

  // comod position (x centre) and door angle
  const comodX0 = 0.27;
  function doorAngle(t) {
    if (t < T_PUSH) return t > T_POKE && t < T_POKE + 0.25 ? Math.sin(seg(t, T_POKE, T_POKE + 0.25) * Math.PI) * 0.04 : 0;
    if (t < T_THEN) return lerp(0, 1.25, easeOut(seg(t, T_PUSH, T_PUSH + 0.55)));
    if (t > T_BONK && t < T_BONK + 0.35) return Math.sin(seg(t, T_BONK, T_BONK + 0.35) * Math.PI * 3) * 0.012 * (1 - seg(t, T_BONK, T_BONK + 0.35));
    if (t > 26.2 && t < 26.6) return Math.max(0, Math.sin(seg(t, 26.2, 26.6) * Math.PI * 2)) * 0.03;
    return 0;
  }
  function comodState(t) { // [x, z, rotY]
    if (t < T_SLAM) { const u = seg(t, 0, T_SLAM); return [lerp(2.2, comodX0, Math.pow(u, 1.25)), DZ, 0]; }
    if (t < T_PUSH) return [comodX0 + (t > T_SLAM && t < T_SLAM + 0.2 ? Math.sin(seg(t, T_SLAM, T_SLAM + 0.2) * Math.PI) * -0.02 : 0), DZ, 0];
    if (t < T_THEN) { const u = easeOut(seg(t, T_PUSH, T_PUSH + 0.8)); return [lerp(comodX0, 1.45, u), DZ + u * 0.2, u * 0.25]; }
    return [0.72, -3.0, 0];
  }

  function heroUpdate(t) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; const H = hero; H.group.visible = true; H.group.rotation.set(0, 0, 0);
    drill.visible = false; pole.visible = false; tape.visible = false;
    const fb = fbMode(t);
    if (t < T_SLAM + 0.1) { // pushing the dresser with a run
      const [cx] = comodState(t); place(H, cx + 0.62, 0, DZ + 0.05, -Math.PI / 2); const w = walkPose(t * 15, 0.55, 0.6); p = { ...w, armR: [1.45, 0.12, 0], armL: [1.45, 0.12, 0], elbowR: 0.45, elbowL: 0.45, spine: [0.5, 0, 0], head: [-0.35, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (t > T_SLAM - 0.05) { p = { ...p, legR: [0.4, 0.05], legL: [-0.3, 0.05], kneeR: 0.3, kneeL: 0.1 }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
    } else if (t < T_PUSH) { // hop onto the dresser, sit smug with crossed arms
      const k = smooth(seg(t, 1.0, 1.4)); const [cx] = comodState(t);
      const x = lerp(comodX0 + 0.62, cx + 0.05, k), y = lerp(0, 0.95 - 0.6 * 0.78 + 0.02, k) + Math.sin(k * Math.PI) * 0.35;
      place(H, x, y, DZ + 0.1, lerp(-Math.PI / 2, Math.PI / 2 - 0.45, k));
      p = k < 1 ? { legR: [0.6 * k, 0.1], legL: [0.6 * k, 0.1], kneeR: 1.0 * k, kneeL: 1.0 * k, armR: [0.8, 0.3, 0], armL: [0.8, 0.3, 0] } : { ...SIT, ...CROSS, head: [0, -0.35 + Math.sin(t * 3) * 0.05, 0.1], spine: [-0.08, 0, 0] };
      f = k < 1 ? { eyes: 'wide', mouth: 'grin', brow: null } : { eyes: 'half', mouth: 'smirk', brow: null };
      if (t > 2.8 && t < 3.7) { p.head = [0, -0.45, 0.15]; f = { eyes: 'happy', mouth: 'smirk' }; }
      if (t > T_POKE) { f = { eyes: 'open', mouth: 'o', brow: 'up' }; p.head = [0, -1.0, 0]; }
    } else if (t < T_THEN) { // shoved off: tumble forward onto the floor
      const [cx] = comodState(t); const u = seg(t, T_PUSH + 0.1, T_PUSH + 0.75);
      if (u <= 0) { place(H, cx + 0.05, 0.95 - 0.47 + 0.02, DZ + 0.1, Math.PI / 2 - 0.45); p = { ...SIT, ...CROSS }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      else { const x = lerp(cx + 0.05, 2.55, easeOut(u)), y = lerp(0.5, 0.17, u) + Math.sin(u * Math.PI) * 0.45; H.group.position.set(x, y, DZ + 0.35); H.group.rotation.set(lerp(0, Math.PI / 2, smooth(u)), Math.PI / 2, 0, 'YXZ'); H.group.visible = true;
        p = { armR: [2.6, 0.4, 0], armL: [2.6, 0.4, 0], elbowR: 0.2, elbowL: 0.2, legR: [-0.3 * u, 0.2], legL: [0.4 * u, 0.2], kneeR: 0.6, kneeL: 0.2, head: [-0.5 * u, 0, 0] }; f = { eyes: u < 1 ? 'wide' : 'dizzy', mouth: u < 1 ? 'scream' : 'wavy', brow: 'up', spinT: t }; }
    } else if (t < T_NIGHT) { // drill brackets, lift the beam
      if (t < T_SKOBY + 0.25) { place(H, 0.8, 0, -0.85, -2.08); drill.visible = t > 6.2; const v = Math.sin(t * 60) * 0.02; const tz = t < 6.85 ? 0 : 1;
        p = { armR: [1.55 + v, 0.15 - tz * 0.35, 0], elbowR: 0.35, armL: [1.3, 0.25, 0], elbowL: 1.1, spine: [0.1, 0, 0], head: [0.05, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
        if (t < 6.2) { p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0, 0.4, 0] }; f = { eyes: 'open', mouth: 'smile', brow: 'angry' }; } }
      else if (t < T_BRUS + 0.25) { place(H, 0.72, 0, -1.75, -Math.PI / 2 + 0.15); const k = smooth(seg(t, 7.3, T_BRUS - 0.05)); p = { armR: [3.0 - k * 1.4, 0.2, 0], armL: [3.0 - k * 1.4, 0.2, 0], elbowR: 0.4, elbowL: 0.4, spine: [-0.1 + k * 0.2, 0, 0], head: [-0.3, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      else { place(H, 0.9, 0, -1.4, -0.35); const k = smooth(seg(t, T_BRUS + 0.25, 8.1)); p = { armR: [0.3 + k * 1.0, 0.3, 0], elbowR: 1.5 * k, armL: [0.3, 0.2, 0], head: [0.05, 0.3, 0.1], spine: [-0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' };
        if (t > T_BONK) { f = { eyes: 'happy', mouth: 'grin' }; p.armL = [0.8, 0.6, 0]; p.elbowL = 1.8; } }
    } else if (t < 13.75) { // night: playing loud
      place(H, 1.9, sitChairY, -1.6, Math.PI); p = { ...SIT, ...PLAY(t, 1.4) }; f = { eyes: 'wide', mouth: Math.sin(t * 7) > 0 ? 'grin' : 'open', brow: 'angry' };
    } else if (t < 17.2) { // build the second wall (stays in front of it)
      place(H, 1.25 + Math.sin(t * 2) * 0.04, 0, -0.55, -Math.PI / 2 + 0.95); const sw = Math.sin(t * 11); p = { armR: [1.3 + sw * 0.3, 0.2, 0], elbowR: 0.6, armL: [1.0 - sw * 0.3, 0.2, 0], elbowL: 0.8, spine: [0.15, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (t > T_STUDIO) { place(H, 1.3, 0, -0.6, 0.6); p = { armR: [1.4, 0.3, 0], elbowR: 1.4, armL: [0.2, 0.15, 0], head: [0.05, 0.3, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (t < 22.3) { // seal the gap with rubber (kneeling in the doorway)
      if (t < 19.95) { place(H, 1.9, sitChairY, -1.6, Math.PI); p = { ...SIT, ...PLAY(t) }; f = { eyes: 'open', mouth: 'smile' }; }
      else { const u = seg(t, T_SEAL, T_SEAL1); place(H, 0.55, 0, lerp(-2.25, -1.45, u), -Math.PI / 2); tape.visible = t > 20.2;
        p = { legR: [0.15, 0.1], legL: [1.2, 0.1], kneeR: 1.95, kneeL: 1.45, hipY: -0.5, spine: [0.7, 0, 0], armR: [1.2, 0.1, 0], elbowR: 0.3, armL: [1.0, 0.1, 0], elbowL: 0.4, head: [0.2, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
    } else if (t < 25.7) { // window with a pole saw
      place(H, 4.45, 0, -1.75, Math.PI / 2); pole.visible = t > 23.9; const saw = t > T_SAW && t < T_CUT ? Math.sin(t * 40) * 0.12 : 0;
      p = { armR: [1.3 + saw, 0.0, 0], elbowR: 0.05, armL: [1.25 + saw, -0.3, 0], elbowL: 0.5, spine: [0.35, 0, 0], head: [0.1, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (t < 23.9) { p = { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0], head: [-0.2, 0, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
      if (t > T_CUT + 0.1) { p = { armR: [2.7, 0.4, 0], armL: [2.7, 0.4, 0], elbowR: 0.3, elbowL: 0.3, head: [0.2, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; pole.visible = false; }
    } else if (t < 28.45) { // hides inside while mom rages
      place(H, 1.9, sitChairY, -1.6, Math.PI); p = { ...SIT, ...PLAY(t) }; f = { eyes: 'open', mouth: 'smile' };
      if (t > T_RIP) { place(H, 1.6, 0, -1.4, -0.9); const k = smooth(seg(t, T_RIP, T_RIP + 0.3)); p = { armR: [0.5 + 1.4 * k, 0.5, 0], armL: [0.5 + 1.4 * k, 0.5, 0], elbowR: 1.2, elbowL: 1.2, head: [-0.1, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
    } else if (t < 33.2) { // installs the bookshelf (from the hallway), demo of the fake book
      if (t < 29.7) { const [sx] = shelfState(t); place(H, sx - 0.95, 0, -1.6, Math.PI / 2); const w = walkPose(t * 9, 0.4); p = t < 29.55 ? { ...w, armR: [1.4, 0.1, 0], armL: [1.4, 0.1, 0], elbowR: 0.4, elbowL: 0.4, spine: [0.4, 0, 0] } : {}; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      else if (t < 31.45) { place(H, -1.15, 0, -1.2, 0.6); p = { armR: [1.2, 0.9, 0], elbowR: 0.3, armL: [0.3, 0.2, 0], head: [0, 0.3, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
      else if (t < 32.75) { place(H, -0.9, 0, -1.3, 2.55); const k = smooth(seg(t, 31.6, 32.1)); p = { armR: [1.4 + k * 0.2, 0.25, 0], elbowR: 0.4 - k * 0.2, armL: [0.2, 0.15, 0], head: [-0.15, -0.2, 0] }; f = { eyes: 'half', mouth: 'smirk', brow: null }; if (t > T_BOOK) f = { eyes: 'happy', mouth: 'grin' }; }
      else { const w = walkPose(t * 10, 0.45); const u = smooth(seg(t, 32.75, 33.15)); place(H, lerp(-0.9, 0.5, u), 0, lerp(-1.3, -1.9, u), Math.PI / 2); p = w; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (t < T_FINAL - 0.05) { H.group.visible = false; H.group.position.set(0, -50, 0); }
    else if (!fb && t < T_UNDER) { // finally: sit and play... gamepad dead
      place(H, 1.9, sitChairY, -1.6, Math.PI); const k = smooth(seg(t, 35.6, T_SIT));
      p = { ...SIT, armR: [0.5 + 0.55 * k, -0.28 * k + 0.3 * (1 - k), 0], elbowR: 1.55 * k + Math.abs(Math.sin(t * 14)) * (1 - k) * 1.2, armL: [0.5 + 0.55 * k, -0.28 * k + 0.3 * (1 - k), 0], elbowL: 1.55 * k + Math.abs(Math.sin(t * 14 + 1)) * (1 - k) * 1.2, spine: [0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' };
      if (t > T_GTA2) { p = { ...SIT, ...PLAY(t, 0.6) }; f = { eyes: 'wide', mouth: 'grin', brow: null }; }
      if (t > T_PAD + 0.1) { p = { ...SIT, ...PLAY(0), head: [0.25, 0, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'worried', look: [0, -0.6] }; }
      if (t > T_ZERO) { p.head = [-0.05, 0, 0.12]; f = { eyes: 'half', mouth: 'wavy', brow: 'worried' }; }
    } else if (fb) { H.group.visible = false; H.group.position.set(0, -50, 0); }
    else { // present again: turn, see the brother, horror
      const k = smooth(seg(t, 44.4, 45.0)); place(H, 1.9, sitChairY, -1.6, lerp(Math.PI, Math.PI * 2 - 0.55, k)); p = { ...SIT, ...PLAY(0), head: [0.1, 0.3 * k, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'worried' };
      if (t > 45.0) { p = { ...SIT, armR: [1.3, 0.5, 0], elbowR: 2.2, armL: [1.3, 0.5, 0], elbowL: 2.2, spine: [-0.2, 0, 0], head: [-0.1, 0.25, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      if (t > 46.4) { const j = Math.sin(t * 50) * 0.02; p.head = [-0.1 + j, 0.25, j]; f = { eyes: 'wide', mouth: 'wavy', brow: 'worried' }; }
      if (t > T_ALONE) { p = { ...SIT, armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0.15, 0.2, 0.15] }; f = { eyes: 'half', mouth: 'wavy', brow: 'worried' }; }
    }
    H.pose(p); f.spinT = t; H.setFace(f);
  }

  function shelfState(t) { // [x offset from installed position (negative = in hallway), swing angle]
    if (t < T_MASK || fbMode(t)) return [-99, 0];
    const x = -1.15 * (1 - smooth(seg(t, T_MASK, 29.55)));
    const sw = t > T_BOOK && t < 33.35 ? -1.15 * smooth(seg(t, T_BOOK, T_BOOK + 0.3)) * (1 - smooth(seg(t, 33.0, 33.35))) : 0;
    return [x, sw];
  }

  function broUpdate(t) {
    let p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }, f = { eyes: 'open', mouth: 'smile', brow: null }; const B = bro; B.group.visible = true; B.group.rotation.set(0, 0, 0);
    const fb = fbMode(t);
    if (t < T_THEN) { // hallway: rubbing hands, poke, push in
      place(B, -0.85, 0, -1.65, Math.PI / 2 - 0.5); const rub = Math.sin(t * 16) * 0.2;
      p = { armR: [1.1, -0.35 + rub, 0], elbowR: 1.5, armL: [1.1, -0.35 - rub, 0], elbowL: 1.5, spine: [0.15, 0, 0], head: [0.05, 0, 0] }; f = { eyes: 'half', mouth: 'smirk', brow: 'angry' };
      if (t > T_NO - 0.2) { const k = smooth(seg(t, T_NO - 0.2, T_POKE)); place(B, lerp(-0.85, -0.55, k), 0, -1.65, Math.PI / 2); p = { armR: [1.5 * k + 0.2, 0.0, 0], elbowR: 0.15, armL: [0.3, 0.2, 0], head: [0, 0, 0] }; f = { eyes: 'half', mouth: 'smirk', brow: null }; }
      if (t > T_PUSH) { const u = seg(t, T_PUSH, T_THEN - 0.1); place(B, lerp(-0.55, 0.35, smooth(u)), 0, -1.65, Math.PI / 2); p = { ...walkPose(t * 9, 0.35), armR: [1.5, 0, 0], elbowR: 0.15 }; f = { eyes: 'happy', mouth: 'grin' }; if (u >= 1) p = { armR: [2.6, 0.3, 0], elbowR: 0.2, armL: [2.6, 0.3, 0], elbowL: 0.2 }; }
    } else if (t < T_NIGHT) { // runs at the braced door, bonk
      const A = V3(-2.4, 0, -1.8), D = V3(-0.42, 0, -1.85);
      if (t < T_BONK) { if (t < 8.2) { place(B, A.x, 0, A.z, Math.PI / 2); p = { armR: [0.4, 0.2, 0], armL: [0.4, 0.2, 0], spine: [0.2, 0, 0] }; f = { eyes: 'half', mouth: 'smirk', brow: 'angry' }; } else p = { ...walkBetween(B, A, D, 8.2, T_BONK, t, 16, 0.6), armR: [1.2, 0.3, 0], armL: [1.2, 0.3, 0], elbowR: 0.3, elbowL: 0.3, spine: [0.35, 0, 0] }, f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      else { const u = seg(t, T_BONK, T_BONK + 0.45); place(B, lerp(D.x, D.x - 0.55, easeOut(u)), Math.sin(u * Math.PI) * 0.2, D.z, Math.PI / 2); B.group.rotation.set(-0.5 * smooth(u), Math.PI / 2, 0, 'YXZ');
        p = { ...SIT, hipY: lerp(0, -0.55, smooth(u)), kneeR: 1.45 * u, kneeL: 1.45 * u, legR: [1.45 * u, 0.2], legL: [1.45 * u, 0.2], armR: [0.6, 0.6, 0], armL: [0.6, 0.6, 0] }; f = { eyes: 'dizzy', mouth: 'wavy', brow: null }; }
    } else if (t < 13.75) { // in bed, hears the game; then snitches to mom
      if (t < 11.6) { const sit = t > T_HEAR + 0.15; if (!sit) { place(B, -5.55, 0.62, -2.0, 0); B.group.rotation.set(-Math.PI / 2, 0, 0); p = { armR: [0.1, 0.1, 0], armL: [0.1, 0.1, 0] }; f = { eyes: 'closed', mouth: 'flat' }; }
        else { place(B, -5.55, 0.22, -2.85, 0); p = { ...SIT, legR: [1.5, 0.05], legL: [1.5, 0.05], kneeR: 0.1, kneeL: 0.1, armR: [0.3, 0.5, 0], armL: [0.3, 0.5, 0], elbowR: 1.0, elbowL: 1.0 }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; if (t > T_WALL) { p.armR = [2.4, 0.5, 0]; p.elbowR = 1.9; f = { eyes: 'half', mouth: 'frown', brow: 'angry' }; } } }
      else if (t < 12.5) { p = { ...walkBetween(B, V3(-5.0, 0, -1.6), V3(-2.4, 0, -1.25), 11.6, 12.5, t, 14, 0.55) }; f = { eyes: 'half', mouth: 'smirk', brow: 'angry' }; }
      else { place(B, -2.3, 0, -1.25, 0.9); p = { armR: [1.5, -0.1, 0], elbowR: 0.1, armL: [0.3, 0.2, 0], head: [0, -0.5, 0] }; f = { eyes: 'half', mouth: talk(t, t < 13.2), brow: 'angry' }; }
    } else if (t < 17.25) { B.group.visible = false; B.group.position.set(0, -50, 0); }
    else if (t < 22.3) { // crawls in the dark hallway, sees light under the door
      place(B, -1.75, 0.12, -1.9, Math.PI / 2); B.group.rotation.set(Math.PI / 2 - 0.15, Math.PI / 2, 0, 'YXZ');
      p = { armR: [2.9, 0.3, 0], armL: [2.9, 0.3, 0], elbowR: 0.6, elbowL: 0.6, head: [-1.0, 0, 0], legR: [0, 0.1], legL: [0, 0.1] }; f = { eyes: 'open', mouth: 'smirk', brow: null };
      if (t > T_NOTICE) f = { eyes: 'wide', mouth: 'grin', brow: 'up' };
      if (t > 21.65) f = { eyes: 'half', mouth: 'frown', brow: 'worried' };
      if (t < 17.9) { const u = seg(t, 17.3, 17.9); B.group.position.x = lerp(-2.6, -1.75, u); const cr = Math.sin(t * 14) * 0.4; p.armR = [2.9 + cr, 0.3, 0]; p.armL = [2.9 - cr, 0.3, 0]; }
    } else if (t < 25.7) { // climbs the tree, along the branch, falls
      const TX0 = TREE.x - 0.33;
      if (t < 23.5) { const u = seg(t, 22.3, 23.5); const y = lerp(L.ground + 0.2, TREE.brY - 0.3, u); place(B, TX0, y, TREE.z, Math.PI / 2); const cl = Math.sin(t * 12); p = { armR: [2.6 + cl * 0.3, -0.2, 0], armL: [2.6 - cl * 0.3, -0.2, 0], elbowR: 0.6, elbowL: 0.6, legR: [0.6 + cl * 0.4, 0.2], legL: [0.6 - cl * 0.4, 0.2], kneeR: 1.2, kneeL: 1.2, head: [-0.2, 0, 0] }; f = { eyes: 'half', mouth: 'smirk', brow: 'angry' }; }
      else { const u = smooth(seg(t, 23.5, 24.35)); const fl = branchFall(t); const x = lerp(TX0 - 0.1, 5.75, u) + fl.dx; const hy = TREE.brY - 1.2 + fl.dy;
        place(B, x, hy, TREE.z + 0.02, 0); const sw = Math.sin(t * 9) * (u < 1 ? 1 : 0.25);
        p = { armR: [3.0 + sw * 0.25, 0.12, 0], armL: [3.0 - sw * 0.25, 0.12, 0], elbowR: 0.15, elbowL: 0.15, legR: [0.3 - sw * 0.4, 0.1], legL: [0.3 + sw * 0.4, 0.1], kneeR: 0.4, kneeL: 0.4, head: [-0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' };
        if (t > 24.35) { f = { eyes: 'half', mouth: 'smirk', brow: 'angry' }; }
        if (t > T_SAW + 0.15) { p.legR = [0.9, 0.3]; p.legL = [0.9, 0.3]; f = { eyes: 'wide', mouth: 'o', brow: 'worried' }; }
        if (t > T_CUT) { B.group.rotation.z = fl.rz * 0.3; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
        if (fl.landed) { place(B, 5.85, L.ground + 0.55, -1.2, 0); B.group.rotation.set(0.25, 0, 0.3); p = { ...SIT, legR: [2.2, 0.5], legL: [2.0, 0.6], kneeR: 0.5, kneeL: 0.6, armR: [2.4, 0.9, 0], armL: [2.2, 0.9, 0], elbowR: 0.3, elbowL: 0.3 }; f = { eyes: 'dizzy', mouth: 'wavy', spinT: t }; } }
    } else if (fb) { // flashback: sneak in through the empty doorway, play all day, hide under the bed
      if (t < 41.95) { const a = V3(-1.9, 0, -1.75), b = V3(0.55, 0, -1.85); const u = seg(t, T_SNEAK, 41.7); const pos = a.clone().lerp(b, smooth(u)); place(B, pos.x, 0, pos.z, Math.PI / 2); const w = walkPose(t * 9, 0.4);
        const duck = clamp(1 - Math.abs(pos.x - 0.05) / 0.5); p = { ...w, armR: [1.0, 0.3, 0], elbowR: 1.6, armL: [1.0, 0.3, 0], elbowL: 1.6, spine: [0.3 + duck * 0.6, 0, 0], hipY: -0.1 - duck * 0.12, kneeR: (w.kneeR || 0) + 0.4, kneeL: (w.kneeL || 0) + 0.4, head: [-0.3 - duck * 0.3, 0, 0] }; f = { eyes: 'half', mouth: 'smirk', brow: 'angry' }; if (u >= 1) { p = { armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0], head: [0, -0.4, 0] }; f = { eyes: 'happy', mouth: 'grin' }; } }
      else if (t < 42.6) { p = walkBetween(B, V3(0.55, 0, -1.85), V3(1.9, 0, -1.35), 41.95, 42.6, t, 12, 0.5); f = { eyes: 'happy', mouth: 'grin' }; }
      else if (t < T_UNDER0) { place(B, 1.9, 0.58 - 0.6 * 0.56 + 0.02, -1.6, Math.PI); p = { ...SIT, ...PLAY(t, 3) }; f = { eyes: t > 43.1 ? 'half' : 'wide', mouth: Math.sin(t * 20) > 0 ? 'grin' : 'open', brow: null }; }
      else { const u = seg(t, T_UNDER0, 44.1); const a = V3(2.6, 0.12, -1.75), b = V3(3.7, 0.12, -2.25); const pos = a.clone().lerp(b, smooth(u)); place(B, pos.x, pos.y, pos.z, Math.PI); B.group.rotation.set(Math.PI / 2, Math.PI, 0, 'YXZ'); const cr = Math.sin(t * 16) * 0.5; p = { armR: [2.9 + cr, 0.3, 0], armL: [2.9 - cr, 0.3, 0], elbowR: 0.5, elbowL: 0.5, head: [-1.0, 0, 0] }; f = { eyes: 'half', mouth: 'smirk', brow: 'angry' }; }
    } else if (t < 25.7 + 15 && t < T_FB) { B.group.visible = false; B.group.position.set(0, -50, 0); }
    else { // present: under the bed, peeking out, waving
      const out = smooth(seg(t, 44.25, 44.65)); place(B, 3.7, 0.12, lerp(-3.35, -2.95, out), 0); B.group.rotation.set(Math.PI / 2, 0, 0, 'YXZ');
      const wv = Math.sin(t * 9) * 0.4; p = { armR: [2.7, 0.6 + wv, 0], elbowR: 0.6, armL: [2.4, 0.2, 0], elbowL: 1.2, head: [-1.15, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: null };
      if (t > T_WALLED) { const k = smooth(seg(t, T_WALLED, T_WALLED + 0.6)); const pos = V3(lerp(3.7, 2.55, k), lerp(0.12, 0, k), lerp(-2.95, -1.25, k)); place(B, pos.x, pos.y, pos.z, -0.9 * k); B.group.rotation.set(Math.PI / 2 * (1 - k), -0.9 * k, 0, 'YXZ');
        if (k >= 1) { p = { armR: [1.5, -0.2, 0], elbowR: 1.2, armL: [1.5, -0.2, 0], elbowL: 1.2, head: [0.05, -0.3, 0.2] }; f = { eyes: 'happy', mouth: 'grin' }; } }
    }
    B.pose(p); f.spinT = t; B.setFace(f);
  }
  function branchFall(t) { const u = t - T_CUT; if (u < 0) return { dx: 0, dy: 0, rz: 0, landed: false }; const dy = -4.9 * u * u; return { dx: u * 0.1, dy: Math.max(dy, L.ground + 0.3 - TREE.brY), rz: Math.min(u * 3, 1.2), landed: TREE.brY + dy - 1.2 < L.ground + 0.25 }; }

  function momUpdate(t) {
    let p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }, f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; const Mo = mom; Mo.group.visible = true; Mo.group.rotation.set(0, 0, 0);
    if (t > 12.2 && t < 13.75) { // woken up by the snitch
      place(Mo, -1.55, 0, -1.55, -0.6); const k = smooth(seg(t, T_SNITCH + 0.2, T_MOM)); p = { armR: [0.4 + k * 0.4, 0.3, 0], elbowR: 1.9 * k, armL: [0.4 + k * 0.4, 0.3, 0], elbowL: 1.9 * k, head: [0, -0.6 * (1 - k) + 0.3 * k, 0] }; f = { eyes: k > 0.5 ? 'squeeze' : 'half', mouth: k > 0.5 ? 'frown' : 'flat', brow: k > 0.5 ? 'angry' : 'flat' };
      if (t < T_SNITCH + 0.2) { const u = seg(t, 12.2, T_SNITCH); Mo.group.position.x = lerp(-2.6, -1.55, smooth(u)); if (u < 1) p = walkPose(t * 9, 0.35); f = { eyes: 'half', mouth: 'o', brow: 'flat' }; }
      if (t > T_MOM) { place(Mo, -1.55, 0, -1.55, Math.PI / 2 - 0.3); p = { armR: [1.9, 0.0, 0], elbowR: 0.3, armL: [0.6, 0.5, 0], elbowL: 2.2, spine: [0.15, 0, 0] }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'angry' }; }
    } else if (t > 25.6 && t < 28.45) { // finds the beam, rips the door off
      if (t < 26.15) { p = walkBetween(Mo, V3(-2.6, 0, -1.6), V3(-0.62, 0, -1.65), 25.6, 26.15, t, 12, 0.5); f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; }
      else if (t < T_RIP) { place(Mo, -0.62, 0, -1.65, Math.PI / 2); const k = Math.max(0, Math.sin(seg(t, 26.2, 26.6) * Math.PI * 2)); p = { armR: [1.5, 0.0, 0], elbowR: 0.2 + k * 0.4, armL: [1.5, 0.0, 0], elbowL: 0.2 + k * 0.4, spine: [0.15 + k * 0.15, 0, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' };
        if (t > T_BRUS2 - 0.1) { p = { armR: [0.3, 0.6, 0], elbowR: 2.0, armL: [0.3, 0.6, 0], elbowL: 2.0, head: [0, 0, 0] }; f = { eyes: 'squeeze', mouth: 'frown', brow: 'angry' }; } }
      else { const [dx] = doorRip(t); place(Mo, -0.62 + dx - 0.05, 0, -1.65, Math.PI / 2); const k = smooth(seg(t, T_RIP, T_RIP + 0.25)); p = { armR: [1.5 + k * 0.3, -0.1, 0], elbowR: 0.4, armL: [1.5 + k * 0.3, -0.1, 0], elbowL: 0.4, spine: [-0.2 * k, 0, 0], legR: [0.35, 0.1], legL: [-0.2, 0.1] }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'angry' };
        if (t > 27.95) { place(Mo, -1.3, 0, -1.4, 0.3); p = { armR: [0.4, 0.3, 0], elbowR: 2.0, armL: [0.4, 0.3, 0], elbowL: 2.0 }; f = { eyes: 'half', mouth: 'smirk', brow: 'angry' }; } }
    } else if (t > T_ROOM - 0.3 && t < T_FINAL - 0.05) { // walks past the shelf: where is the room?
      const u = seg(t, T_ROOM - 0.3, 34.0); const x = lerp(-2.6, -0.95, smooth(u)); place(Mo, x, 0, -1.25, u < 1 ? Math.PI / 2 : 0.4 + Math.sin(t * 2) * 0.4); p = u < 1 ? walkPose(t * 10, 0.4) : { armR: [2.6, 0.4, 0], elbowR: 2.2, armL: [0.3, 0.2, 0], head: [0, Math.sin(t * 2.5) * 0.5, 0.15] }; f = { eyes: 'open', mouth: u < 1 ? 'smile' : 'o', brow: u < 1 ? null : 'worried' };
    } else { Mo.group.visible = false; Mo.group.position.set(0, -50, 0); }
    Mo.pose(p); f.spinT = t; Mo.setFace(f);
  }
  function doorRip(t) { // [dx, dy, rotY tilt] for the door group while ripped off / leaning
    if (t < T_RIP) return [0, 0, 0, 0];
    const k = easeOutBack(seg(t, T_RIP, T_RIP + 0.3), 1.5); const k2 = smooth(seg(t, 27.6, 28.0));
    return [lerp(-0.45 * k, -1.7, k2), 0.08 * k * (1 - k2), 0, lerp(0.08 * k, 0.12, k2)];
  }

  return {
    render(t) {
      const N = nightK(t); const fb = fbMode(t);
      // ---- sky + lights ----
      skyMat.uniforms.top.value.setHex(0x5a9ee0).lerp(new THREE.Color(0x0c1430), N); skyMat.uniforms.hor.value.setHex(0xdbe8f0).lerp(new THREE.Color(N > 0.8 ? 0x2a3a6a : 0xffa070), N > 0.8 ? N : N * 0.8); skyMat.uniforms.night.value = N > 0.8 ? N : 0;
      scene.fog.color.copy(skyMat.uniforms.hor.value); moon.visible = N > 0.8;
      sun.color.setHex(0xfff0d8).lerp(new THREE.Color(N > 0.8 ? 0x5a70b0 : 0xffa060), N); sun.intensity = lerp(2.4, N > 0.8 ? 0.35 : 1.5, N);
      hemi.intensity = lerp(1.15, N > 0.8 ? 0.45 : 0.75, N); hemi.color.setHex(0xe6f0ff).lerp(new THREE.Color(N > 0.8 ? 0x4a5a9a : 0xffc8a0), N);
      frontFill.intensity = lerp(0.6, N > 0.8 ? 0.4 : 0.45, N); frontFill.color.setHex(N > 0.8 ? 0x8aa0ff : 0xfff0e0);
      const tvOn = (t > T_NIGHT - 0.05 && t < 22.3) || (t > 23.0 && t < 28.45) || (t > T_SIT && t < T_FB) || (fb && t > 42.6 && t < T_UNDER0) || t > T_UNDER;
      const night = N > 0.8;
      roomL.intensity = (t > 13.75 && t < 17.25) ? 3.2 : (t > 19.95 && t < 22.3) ? 2.2 : (t > T_FINAL - 0.05 && !fb) ? 2.0 : 0; ceilLamp.material.emissiveIntensity = roomL.intensity > 0 ? 1.4 : 0.2;
      tvL.intensity = tvOn ? (night ? 4.5 : 2.0) * (0.85 + 0.15 * Math.sin(t * 17)) : 0; tvL.color.setHex(Math.sin(t * 3) > 0 ? 0xd070ff : 0x60a8ff);
      hallL.intensity = night ? (t > 12.2 && t < 13.75 ? 2.0 : 0.25) : 0; broL.intensity = night && t < 13.75 ? 1.2 : 0;
      // ---- TV + gamepad ----
      if (!tvOn) tv.userData.draw('off'); else if (t > T_SIT && t < T_GTA2 + 0.3 && !fb) tv.userData.draw('load', seg(t, T_SIT, T_GTA2 + 0.3)); else if (t > T_PAD + 0.05 && t < T_FB) tv.userData.draw('nobat'); else tv.userData.draw('game', t * 0.15);
      // light spill under the door (night, before the rubber)
      const sealK = smooth(seg(t, T_SEAL, T_SEAL1)); const spillOn = night && t > 9.4 && t < 22.3 && t < T_SEAL1 + 0.2;
      const spillK = spillOn ? (1 - sealK) * (t > 17.25 ? 1 : 0.6) * (t > T_LIGHT ? 1.25 : 1) : 0;
      spill.visible = spillK > 0.01; spill.material.opacity = Math.min(1, spillK); gapLine.visible = spill.visible; gapL.intensity = spillK * 0.9; if (t > 19.0 && t < 19.9) spill.material.opacity *= 0.55;
      // ---- door ----
      const dA = doorAngle(t); const rip = doorRip(t); door.visible = true;
      door.position.set(-0.1 + rip[0], rip[1], L.door.z0); door.rotation.set(0, dA, rip[3]);
      if (t > 28.4 && !(t > T_RIP)) door.visible = false;
      if (t > 28.4) { door.position.set(-2.55, 0, -3.25); door.rotation.set(0, -Math.PI / 2 + 0.1, 0.12); }
      if (fb) { door.position.set(-2.55, 0, -3.25); door.rotation.set(0, -Math.PI / 2 + 0.1, 0.12); }
      if (t > 33.0 && !fb) door.visible = false; // taken away
      rubber.visible = t > T_SEAL - 0.05; { const k = sealK; rubber.userData.strip.scale.z = Math.max(0.01, k); rubber.userData.strip.position.z = DU.W / 2 * k; rubber.userData.side.visible = k > 0.98; }
      if (t < T_THEN) { chair.position.set(3.5, 0, -0.95); chair.rotation.y = -0.6; } else { chair.position.set(1.9, 0, -1.6); chair.rotation.y = (t > 44.4 && !fb) ? lerp(Math.PI, Math.PI * 2 - 0.55, smooth(seg(t, 44.4, 45.0))) : Math.PI; }
      // ---- dresser ----
      const cs = comodState(t); comod.position.set(cs[0], 0, cs[1]); comod.rotation.y = cs[2];
      // ---- brackets & beam ----
      brackets.forEach((b, i) => { const k = easeOutBack(seg(t, T_SKOBY - 0.25 + i * 0.18, T_SKOBY + i * 0.18), 2.5); b.visible = k > 0.01; b.scale.setScalar(Math.max(0.01, k)); });
      { const k = seg(t, T_BRUS - 0.05, T_BRUS + 0.12); beam.visible = t > 7.3; if (t < T_BRUS - 0.05) { hero.group.updateMatrixWorld(true); hero.hands[0].getWorldPosition(tmp); hero.hands[1].getWorldPosition(tmp2); beam.position.set(0.32, (tmp.y + tmp2.y) / 2 + 0.06, DZ); beam.rotation.set(0, 0, 0); }
        else { beam.position.set(lerp(0.3, 0.11, easeIn(k)), lerp(1.4, 0.98, easeIn(k)) + (k >= 1 ? wobble(t, T_BRUS + 0.12, 7, 9) * 0.02 : 0), DZ); beam.rotation.set(0, 0, 0); } }
      // ---- second wall ----
      { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); bricks.forEach((b, i) => { const t0 = T_BUILD - 0.1 + b.j * 0.042 + (b.za + 3.6) * 0.004; const k = easeOutBack(seg(t, t0, t0 + 0.18), 2); const s = Math.max(0.0001, k);
          m4.compose(V3((SW.x0 + SW.x1) / 2, b.y + (1 - Math.min(1, k)) * 0.4, (b.za + b.zb) / 2), q, V3((SW.x1 - SW.x0) * s, 0.094 * s, (b.zb - b.za - 0.01) * s)); brickInst.setMatrixAt(i, m4); }); brickInst.instanceMatrix.needsUpdate = true; brickInst.visible = t > T_BUILD - 0.15; }
      foams.forEach(({ f: fo, k: i }) => { const t0 = T_SOUND - 0.05 + (i % 7) * 0.07 + Math.floor(i / 7) * 0.08; const k = easeOutBack(seg(t, t0, t0 + 0.22), 2.2); fo.visible = k > 0.01; fo.scale.setScalar(Math.max(0.01, k)); });
      onAir.visible = t > 15.9; onAir.userData.draw(t > T_STUDIO + 0.05 && (t < 17.3 || t > T_FINAL) ? true : false);
      // ---- bookshelf ----
      { const [sx, sw] = shelfState(t); shelf.visible = sx > -50; shelf.position.set(-0.2 + sx, 0, L.door.z0); shelf.rotation.y = sw; const fk = t > T_FAKE + 0.1 && t < 33.3 ? smooth(seg(t, T_FAKE + 0.1, T_BOOK - 0.05)) * (1 - smooth(seg(t, 33.0, 33.3))) : 0; SU.fake.rotation.z = -0.5 * fk; }
      // ---- cover (room vanishes) ----
      { const k = t > 33.4 && t < T_FINAL - 0.05 ? smooth(seg(t, 33.75, T_VANISH + 0.05)) : 0; cover.visible = k > 0.01; cover.material.opacity = k; cover.position.y = 1.35 + (1 - k) * 0.0; }
      // ---- tree branch ----
      { const fall = t > T_CUT; TU.cutFace.visible = fall; const L0 = TU.loose; if (!fall) { L0.position.set(TREE.cutX, TREE.brY, TREE.z); L0.rotation.set(0, 0, 0); L0.visible = true; } else { const fl = branchFall(t); L0.position.set(TREE.cutX + fl.dx, TREE.brY + fl.dy, TREE.z); L0.rotation.set(0, 0, fl.rz * 0.4); L0.visible = true; if (fl.landed) { L0.position.set(5.7, L.ground + 0.25, -1.1); L0.rotation.set(0.3, 0.5, 0.15); } } }
      win.userData.sash.rotation.y = t > 23.0 && t < 25.8 ? -1.3 * smooth(seg(t, 23.0, 23.6)) : 0;
      // ---- bed skirt (reveal) ----
      BU.skirt.rotation.x = t > T_UNDER && !fb ? -1.25 * smooth(seg(t, 44.2, 44.55)) : (fb && t > T_UNDER0 + 0.2 ? -1.0 * Math.sin(seg(t, T_UNDER0 + 0.2, 44.1) * Math.PI) : 0);
      // ---- characters ----
      heroUpdate(t); broUpdate(t); momUpdate(t);
      // gamepad: in the player's hands, else on the stand
      { let holder = null; if (!fb && hero.group.visible && hero.group.position.y > 0.05 && hero.group.position.y < 0.3 && Math.abs(hero.group.position.x - 1.9) < 0.05 && (t < 13.75 || (t > 17.2 && t < 19.95) || (t > 22.3 && t < T_RIP) || t > T_SIT - 0.1)) holder = hero; if (fb && t > 42.6 && t < T_UNDER0) holder = bro; if (!fb && t > T_UNDER) holder = t > T_WALLED ? null : bro;
        if (holder) { holder.group.updateMatrixWorld(true); holder.hands[0].getWorldPosition(tmp); holder.hands[1].getWorldPosition(tmp2); gamepad.position.copy(tmp).add(tmp2).multiplyScalar(0.5); gamepad.position.y += 0.03; gamepad.rotation.set(-0.6, holder.group.rotation.y + Math.PI, 0); if (holder === bro && !fb) { gamepad.position.set(3.95, 0.1, -2.55); gamepad.rotation.set(0, 0.3, 0); } }
        else { gamepad.position.set(1.4, 0.53, -3.3); gamepad.rotation.set(0, 0.2, 0); }
        const dead = (t > T_PAD && t < T_FB) || t > T_UNDER; gamepad.userData.bar.material.color.setHex(dead ? (Math.sin(t * 12) > 0 ? 0xff2020 : 0x220000) : 0x4aa8ff); }
      ps5.userData.led.material.color.setHex(tvOn ? 0x4aa8ff : 0x8ab8e8);
      stand.userData.led.material.color.setHex(Math.sin(t * 2) > 0 ? 0xc04aff : 0x4a8aff);
      ledStrip.material.color.setHex(N > 0.3 || t > T_FINAL ? 0xc04aff : 0x6a3a8a);
      // ---- grade ----
      grade.uniforms.time.value = t;
      grade.uniforms.tint.value.set(1 - (night ? 0.12 : 0) + (N > 0 && !night ? 0.05 : 0), 1 - (night ? 0.06 : 0), 1 + (night ? 0.1 : 0) - (N > 0 && !night ? 0.05 : 0));
      grade.uniforms.sat.value = fb ? 0.75 : 1.1; grade.uniforms.vignette.value = fb ? 0.55 : 0.3;
      grade.uniforms.vhs.value = (t > T_FB - 0.05 && t < T_FB + 0.32) || (t > T_UNDER - 0.1 && t < T_UNDER + 0.15) ? 1 : 0;
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(t - T_SLAM) / 0.09) * 0.35 + Math.max(0, 1 - Math.abs(t - T_BRUS - 0.1) / 0.09) * 0.25 + Math.max(0, 1 - Math.abs(t - T_RIP - 0.1) / 0.1) * 0.25 + (fb ? 0.04 : 0);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = wobble(t, T_SLAM, 9, 8) * 0.05 + wobble(t, T_BRUS + 0.1, 9, 8) * 0.04 + wobble(t, T_BONK, 9, 8) * 0.03 + wobble(t, T_RIP + 0.1, 8, 7) * 0.04 + (t > 25.3 && t < 25.8 ? wobble(t, 25.32, 8, 6) * 0.05 : 0);
      if (!DBG) cam.position.y += shake;
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3) vel.set(0, 0);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      composer.render();
      hud.draw(t, cam, { hero, bro, mom, tvPos: V3(1.8, 1.0, -3.4), ps5Pos: V3(2.62, 0.75, -3.33), beamPos: beam.position.clone(), bracketPos: V3(0.1, 0.95, L.door.z0 - 0.13), doorGap: V3(-0.2, 0.02, DZ), bookPos: SU.fake.getWorldPosition(V3(0, 0, 0)).add(V3(-0.15, 0.15, 0)), shelfPos: V3(-0.35, 1.2, DZ), padPos: gamepad.position.clone(), treeCut: V3(TREE.cutX, TREE.brY, TREE.z), wallPos: V3(0.36, 1.4, -3.0), roomPos: V3(2.5, 1.4, 0), fb, night });
    },
  };
}
