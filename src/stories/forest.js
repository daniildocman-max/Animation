// «Бункер в лесу» — cutaway story, plasticine characters, 9:16, 30 fps. Times = voice-over times (audio/forest_voice.mp3).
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
import { ForestHUD } from './forest_hud.js';
import { V3, sm, metal, box, cyl, shadowAll, frogify, warriorHelmet, furCape, makeSpear, makeTorch, makeArrow, makeDog, makeBarrel, makeShelfJars, makeSack, makeCrate, makeCot, makeCandle, makeMug,
  makeBottle, makePouch, makeHammer, makeShovel, makeRam, makeLever, makeOakDoor, makeLadder, makeRug, makeTree, makePine, makeHollowTree, makeHut, HUT, makeStoneWall, plankTex, logTex } from './forest_models.js';

export const DURATION = 51.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0;

// ---------- layout (section plane z = 0, ground y = 0) ----------
const FLR = -2.75, FY = 0.06; // underground floor, hut floor top
const H = {
  CEL: { x: [-2.6, 0.95], y: [FLR, -0.6], zd: 2.7 }, TOP: { x: [-2.6, 0.6], y: [-0.6, 0], zd: 2.7 },
  TUN: { x: [0.95, 2.4], y: [FLR, -1.3], zd: 1.3 }, CH: { x: [2.4, 5.8], y: [FLR, -0.75], zd: 2.4 },
  PV: { x: [5.36, 5.7], y: [-0.75, -0.3], zd: 0.6 }, PH: { x: [5.36, 11.64], y: [-0.66, -0.3], zd: 0.6 }, PV2: { x: [11.28, 11.64], y: [-0.66, 0], zd: 0.6 },
};
const SLAB = { x0: -1.95, x1: 0.6, drop: 1.98 };
const WALL = { x0: 0.6, x1: 0.95 };
const TREE = V3(11.46, 0, -0.3);
const POSTS = [-1.75, 0.15], PZ = -2.45;
const HATCH = { x0: -2.6, x1: -1.95, z0: -1.5, z1: -0.6 };
const DOOR_H = V3(2.42, FLR, -1.25);
const LEVER = V3(2.78, FLR, -0.42);
const MOUTH = V3(5.18, -1.5, -0.35);

// ---------- key times (voice) ----------
const T_DOOR = 0.95, T_SLAM = 1.12, T_IN = 1.28, T_HATCH = 1.3, T_JUMP = 1.48, T_LAND = 1.88, T_HSHUT = 2.05, T_KICK = 2.72, T_KN = [6.04, 6.33, 6.6], T_EAR = 6.9, T_EMPTY = 7.52, T_RUG = 7.6, T_OPEN = 7.85,
  T_BUILD = 8.4, T_FAKE = 9.38, T_BAR = 10.3, T_REAL = 11.18, T_WALL = 12.45, T_FURN = 13.1, T_DBL = 13.76, T_PEEK = 14.0, T_DOGS = 15.34, T_DROP = 16.1, T_SNIFF = 17.46, T_BARK = 18.2,
  T_VIN = 19.98, T_TOB = 21.5, T_SNEEZE = 22.82, T_DOWN = 23.8, T_SCR = 24.86, T_RAM = 26.1, T_LEV = 27.64, T_PULL = 28.94, T_FALL = 29.6, T_IMP = 30.0, T_TRAP = 32.54,
  T_OUT = 33.68, T_THROW = 34.8, T_SMOKE = 35.98, T_SHUT = 38.1, T_HIDE = 39.44, T_PIPE = 40.36, T_TRAV = 41.3, T_HOLLOW = 42.48, T_FIN = 44.04, T_TITLE = 46.22, T_OK = 48.38;
const RAMHITS = [26.6, 27.12, 27.56, 28.1, 28.62, 29.15];
const stateT = (t) => (DBT ? DBT : t);
const nightK = (ts) => smooth(seg(ts, T_OUT + 0.05, 34.6)) * (1 - smooth(seg(ts, T_FIN - 0.1, 45.2)));
const fireK = (ts) => (ts < T_THROW + 0.3 ? 0 : smooth(seg(ts, T_THROW + 0.35, 36.6)) * (1 - smooth(seg(ts, 43.6, 46.0))));
const charK = (ts) => smooth(seg(ts, 35.4, 43.0));
const hutClosed = (t) => t < T_IN || (t >= T_OUT && t < T_SMOKE + 0.12);

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.02 }, sat: { value: 1.1 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- hero hook path ----------
const RUN0 = V3(-9.4, 0, 0.5), RUN1 = V3(-3.55, 0, -1.1);
const heroRun = (t) => RUN0.clone().lerp(RUN1, clamp(t / T_DOOR));
// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [T_SLAM + 0.02, [-4.35, 1.25, 2.05], [-3.2, 1.05, -1.1], 46],
  [T_IN + 0.02, [-1.25, -0.1, 6.4], [-1.65, -0.45, -1.2], 46, 'whip'],
  [2.55, [-1.05, -0.2, 6.1], [-1.5, -0.6, -1.2], 46],
  [2.85, [-0.85, 0.45, 7.7], [-1.1, 0.0, -1.2], 47],
  [4.25, [-0.7, 0.4, 7.5], [-1.0, -0.05, -1.2], 47],
  [5.65, [-0.95, 0.2, 7.0], [-1.2, -0.2, -1.2], 46],
  [7.45, [-1.25, 0.0, 6.4], [-1.5, -0.4, -1.1], 45],
  [8.35, [-1.55, -0.6, 4.7], [-1.8, -1.0, -1.1], 44],
  [8.65, [-0.55, -1.3, 6.4], [-0.6, -1.65, -1.2], 46, 'whip'],
  [10.95, [-0.35, -1.25, 6.2], [-0.45, -1.7, -1.2], 46],
  [11.6, [1.45, -1.4, 5.9], [1.5, -1.85, -1.0], 46],
  [12.4, [2.6, -1.4, 6.0], [2.6, -1.85, -1.1], 46],
  [12.6, [1.55, -1.5, 4.6], [1.0, -1.9, -0.9], 44, 'whip'],
  [13.05, [1.55, -1.5, 4.4], [1.0, -1.9, -0.9], 44],
  [13.6, [3.8, -1.35, 5.4], [3.9, -1.8, -1.2], 46],
  [13.95, [1.3, -0.5, 11.2], [1.3, -0.95, -1.2], 48, 'whip'],
  [15.3, [1.2, -0.55, 10.6], [1.2, -0.95, -1.2], 48],
  [15.75, [-1.25, -0.2, 6.9], [-1.4, -0.85, -1.1], 46],
  [16.55, [-1.0, -0.6, 6.5], [-1.1, -1.25, -1.1], 46],
  [17.3, [0.9, -1.45, 5.9], [0.95, -1.95, -0.9], 46],
  [19.3, [0.95, -1.45, 5.5], [1.0, -1.95, -0.9], 46],
  [19.65, [1.75, -1.6, 3.9], [1.25, -2.15, -0.7], 42, 'whip'],
  [22.5, [1.65, -1.6, 3.7], [1.15, -2.15, -0.7], 42],
  [22.8, [0.1, -1.45, 5.2], [-0.1, -2.05, -0.9], 45, 'whip'],
  [23.75, [-0.4, -1.2, 5.8], [-0.7, -1.85, -1.0], 46],
  [24.4, [-0.75, -1.05, 6.3], [-0.95, -1.7, -1.0], 46],
  [25.95, [-0.2, -1.4, 5.6], [-0.15, -1.95, -0.9], 45],
  [27.55, [0.3, -1.45, 5.6], [0.3, -2.0, -0.9], 45],
  [27.9, [3.75, -1.45, 4.3], [3.05, -2.0, -0.6], 42, 'whip'],
  [29.25, [3.6, -1.45, 4.0], [3.0, -2.0, -0.6], 42],
  [29.6, [-0.45, -0.75, 7.6], [-0.55, -1.5, -1.1], 47, 'whip'],
  [32.4, [-0.6, -1.0, 6.8], [-0.7, -1.7, -1.1], 46],
  [33.55, [-0.7, -1.15, 6.2], [-0.8, -1.85, -1.1], 46],
  [33.95, [-7.0, 1.5, 8.6], [-3.5, 1.7, -1.0], 46, 'whip'],
  [35.0, [-7.1, 1.7, 9.4], [-3.7, 1.95, -1.1], 46],
  [35.95, [-4.6, 3.0, 11.2], [-0.8, 2.0, -1.3], 47],
  [37.3, [0.9, -1.4, 6.6], [0.9, -2.0, -0.9], 46],
  [37.65, [4.55, -1.45, 3.9], [2.55, -2.05, -0.7], 44, 'whip'],
  [40.25, [4.35, -1.45, 3.6], [2.6, -2.05, -0.7], 44],
  [40.6, [6.3, -1.3, 3.4], [4.8, -1.75, -0.6], 42, 'whip'],
  [41.25, [6.4, -1.3, 3.2], [4.85, -1.75, -0.6], 42],
  [42.1, [8.4, 0.1, 7.6], [8.6, -0.2, -0.5], 46],
  [42.6, [10.6, 1.9, 6.6], [11.3, 1.4, -0.4], 46],
  [43.85, [10.9, 2.35, 4.6], [11.45, 2.15, -0.3], 42],
  [44.3, [1.15, 0.2, 16.5], [1.15, -0.9, -1.2], 48, 'whip'],
  [47.9, [1.15, 0.05, 15.4], [1.15, -0.95, -1.2], 48],
  [49.2, [4.15, -1.45, 5.2], [4.3, -1.95, -1.3], 44],
  [51.5, [4.15, -1.5, 4.7], [4.3, -1.95, -1.3], 43],
];
function camAt(t) {
  if (t < T_SLAM) { const u = smooth(t / T_SLAM); const hp = heroRun(Math.min(t, T_DOOR)); const p = [lerp(-6.75, -4.35, u), lerp(1.0, 1.25, u), lerp(1.75, 2.05, u)];
    const tg = [lerp(hp.x, -3.2, smooth(seg(t, 0.6, T_SLAM))), lerp(0.95, 1.05, u), lerp(hp.z, -1.1, smooth(seg(t, 0.6, T_SLAM)))]; return [t, p, tg, 50 - 4 * u]; }
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const BEATS = [T_SLAM, T_KICK, T_EMPTY, T_OPEN, T_DBL, T_BARK, T_SNEEZE, 26.6, T_IMP, T_TRAP, T_THROW + 0.4, T_SHUT + 0.5, T_HOLLOW, T_OK];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe4f0, 35, 140);
  const cam = new THREE.PerspectiveCamera(46, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- materials ----------
  const tSoil = TX.soil(7, '#9a7450');
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const depthCol = (x, y, z, top) => { if (top) return new THREE.Color(0x6a5034); const k = clamp(-y / 4.5); const c = y > -0.35 ? new THREE.Color(0x4a3020) : new THREE.Color().lerpColors(new THREE.Color(0x8a6440), new THREE.Color(0xa88458), k);
    return c.multiplyScalar(lerp(1, 0.62, clamp(-z / 0.8))); };
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.4, colorFn = depthCol) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = colorFn(x, Math.min(y, (y0 + y1) / 2 + (y - (y0 + y1) / 2) * 0.999), z, ay > 0.5 && n.getY(i) > 0 && y > -0.01); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g;
  }
  const mergeStatic = (root) => { root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(); const byMat = new Map(); const kill = [];
    root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.material.vertexColors || !o.visible || o.parent && !o.parent.visible) return; let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.morphAttributes = {};
      const e = byMat.get(o.material) || { geos: [], cast: false, ro: o.renderOrder }; e.geos.push(g); e.cast = e.cast || o.castShadow; byMat.set(o.material, e); kill.push(o); });
    for (const o of kill) o.parent.remove(o);
    for (const [mat, e] of byMat) { const m = new THREE.Mesh(mergeGeometries(e.geos), mat); m.castShadow = e.cast; m.receiveShadow = true; m.renderOrder = e.ro; root.add(m); } };

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5aa0e0) }, hor: { value: new THREE.Color(0xf0e6d0) }, night: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float night; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, mix(vec3(1.0), vec3(0.22,0.24,0.38), night), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.55);
        vec2 sp = floor(vP.xy*260.0 + vP.z*17.0); float st = step(0.996, n(sp)) * smoothstep(0.05, 0.3, vP.y); c += vec3(st) * night * 0.9; gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xfff4e0, 0x6a7a4a, 1.0); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3; }
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); sun.position.set(-9, 16, 13); sun.target.position.set(0, -1, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 14, bottom: -12, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xd8e4ff, 0.5); fill.position.set(6, 3, 20); scene.add(fill);
  const frontFill = new THREE.DirectionalLight(0xfff0e0, 0.0); frontFill.position.set(2, 5, 20); scene.add(frontFill);
  const moonGlow = canvasTex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.22, 'rgba(250,250,230,1)'); gr.addColorStop(0.26, 'rgba(200,220,255,0.35)'); gr.addColorStop(1, 'rgba(160,190,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonGlow, transparent: true, depthWrite: false, fog: false, toneMapped: false })); moon.position.set(30, 45, -120); moon.scale.setScalar(36); scene.add(moon);
  const torchL = new THREE.PointLight(0xffa050, 0, 6, 1.4); scene.add(torchL);
  const fireL = new THREE.PointLight(0xff8a30, 0, 18, 1.2); fireL.position.set(-0.7, 3.2, 0.8); scene.add(fireL);
  const cellarL = new THREE.PointLight(0xffd8a0, 0, 5.5, 1.3); cellarL.position.set(-0.8, -1.2, -0.4); scene.add(cellarL);
  const chamberL = new THREE.PointLight(0xffc070, 0, 5, 1.3); chamberL.position.set(4.0, -1.4, -0.6); scene.add(chamberL);

  // ---------- ground (section) ----------
  const G = new THREE.Group(); scene.add(G);
  const holes = Object.values(H);
  { const X0 = -40, X1 = 40, Y0 = -10, Y1 = 0, ZN = -3.0;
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
    const sMesh = new THREE.Mesh(mergeGeometries(gs), soilM); sMesh.receiveShadow = true; G.add(sMesh); }
  // grass top (skips the hut footprint)
  const grassT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#6f9a3e'; g.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 1400; i++) { g.fillStyle = ['#7fae4a', '#5c8634', '#8ab855', '#68903a'][i % 4]; g.fillRect(r() * w, r() * h, 3, 6); } }, [1, 1]);
  const grassM = new THREE.MeshStandardMaterial({ map: grassT, roughness: 0.95 });
  const gPlane = (x0, x1, z0, z1) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0.004, (z0 + z1) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.6, p.getZ(i) / 1.6); const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; G.add(m); };
  gPlane(-60, HUT.X0, -60, 0); gPlane(HUT.X1, 60, -60, 0); gPlane(HUT.X0, HUT.X1, -60, HUT.Z0);
  // grass blades, flowers, stones & roots in the cut, trees
  { const r = rng(77);
    const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.014, 0, 0, 0.014, 0, 0, 0.005, 0.5, 0.0, -0.005, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
    const N = 16000; const grass = new THREE.InstancedMesh(bladeG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }), N); const m4 = new THREE.Matrix4(); const q = new THREE.Quaternion(); const col = new THREE.Color(); let n = 0;
    const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44];
    const inHut = (x, z) => x > HUT.X0 - 0.3 && x < HUT.X1 + 0.3 && z > HUT.Z0 - 0.3;
    const place = (x, z, hm = 1) => { if (n >= N || inHut(x, z) || z > -0.01 || Math.hypot(x - TREE.x, z - TREE.z) < 0.6) return; const h = (0.12 + r() * 0.22) * hm; q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5 + (z > -0.15 ? 0.35 : 0), r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, 0, z), q, V3(1, h, 1)); grass.setMatrixAt(n, m4); grass.setColorAt(n, col.setHex(greens[Math.floor(r() * greens.length)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; };
    for (let i = 0; i < 7000; i++) place(-14 + r() * 32, -r() * 1.3, 1.1);
    for (let i = 0; i < 9000; i++) place(-14 + r() * 32, -1 - r() * 10, 1.3);
    grass.count = n; grass.receiveShadow = true; grass.instanceMatrix.needsUpdate = true; G.add(grass);
    const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 500); let nf = 0; const fcols = [0xffffff, 0xffe066, 0xc77dff, 0xff6b6b, 0x74c0fc];
    for (let i = 0; i < 500; i++) { const x = -14 + r() * 32, z = -0.15 - r() * 9; if (inHut(x, z)) continue; m4.makeTranslation(x, 0.16 + r() * 0.15, z); fl.setMatrixAt(nf, m4); fl.setColorAt(nf, col.setHex(fcols[i % 5])); nf++; } fl.count = nf; G.add(fl);
    const stoneM = sm(0x9a8f80, { flatShading: true, roughness: 0.9 });
    const inHole = (x, y, pad = 0.12) => holes.some((h) => x > h.x[0] - pad && x < h.x[1] + pad && y > h.y[0] - pad && y < h.y[1] + pad);
    for (let i = 0; i < 260; i++) { const x = -14 + r() * 32, y = -0.15 - Math.pow(r(), 1.3) * 8; if (inHole(x, y)) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.08, 0), stoneM); st.position.set(x, y, 0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); }
    const rootM = sm(0x6a4428, { roughness: 1 });
    for (let i = 0; i < 60; i++) { let x = -14 + r() * 32, y = -0.05; if (inHole(x, -0.3, 0.4) || (x > TREE.x - 1.5 && x < TREE.x + 1.5)) continue; const pts = [V3(x, y, 0.004)]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.25; y -= 0.06 + r() * 0.12; pts.push(V3(x, y, 0.004)); } const rt2 = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.01 + r() * 0.01, 5), rootM); rt2.scale.z = 0.4; G.add(rt2); }
    // big roots of the hollow tree in the cut
    for (let i = 0; i < 6; i++) { const a = -0.3 - i * 0.5; const pts = [V3(TREE.x + (i - 2.5) * 0.12, -0.02, 0.004)]; let x = pts[0].x, y = -0.02; for (let k = 0; k < 6; k++) { x += Math.cos(a + (i % 2 ? 0.4 : -0.4) * k * 0.3) * 0.22 * (i < 3 ? -1 : 1); y -= 0.12 + r() * 0.1; if (Math.abs(x - TREE.x) < 0.25 && y > -0.7) x += (i < 3 ? -0.2 : 0.2); pts.push(V3(x, y, 0.004)); }
      const rt = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.035 - i * 0.003, 6), rootM); rt.scale.z = 0.5; G.add(rt); }
    // forest
    const trees = [[-6.0, -0.9, 4.2, 'r'], [-8.2, -3.2, 5.0, 'p'], [-11.0, -1.4, 4.6, 'r'], [-12.5, -4.5, 6.0, 'p'], [-5.2, -5.0, 5.5, 'p'], [-9.6, 1.6, 4.0, 'r'], [-13.5, 1.0, 5.0, 'p'],
      [3.6, -4.6, 5.4, 'p'], [6.0, -3.8, 4.4, 'r'], [8.6, -5.2, 6.2, 'p'], [14.0, -3.0, 4.8, 'r'], [16.0, -1.4, 5.6, 'p'], [-1.6, -6.6, 6.4, 'p'], [1.0, -8.5, 6.0, 'r'], [5.0, -9.0, 7.0, 'p'], [10.5, -8.0, 6.6, 'r'], [-4.0, -9.5, 7.2, 'p'], [-15.5, -7.0, 6.5, 'r'], [18.0, -6.5, 7.0, 'p'], [12.5, -11.5, 7.5, 'p'], [-9.0, -11.0, 7.0, 'p']];
    trees.forEach(([x, z, h, k], i) => { const tr = k === 'p' ? makePine(h, i + 3) : makeTree(h, i + 5, [0x4f8a3a, 0x5a9a40, 0x3f7a30][i % 3]); tr.position.set(x, 0, z); tr.rotation.y = i; G.add(tr); });
    for (let i = 0; i < 34; i++) { const p = i % 2 ? makePine(6 + r() * 4, 40 + i) : makeTree(5 + r() * 3, 60 + i); p.position.set(-50 + i * 3.2 + r() * 2, 0, -16 - r() * 12); G.add(p); }
    for (let i = 0; i < 14; i++) { const b = new THREE.Group(); for (let k = 0; k < 4; k++) { const s2 = 0.25 + r() * 0.25; const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(s2, 1), sm(new THREE.Color(0x4f7d32).offsetHSL(0, 0, (r() - 0.5) * 0.1).getHex(), { flatShading: true })); bl.position.set((r() - 0.5) * 0.6, s2 * 0.8, (r() - 0.5) * 0.4); b.add(bl); } const x = -14 + i * 2.3 + r(); if (x > HUT.X0 - 0.8 && x < HUT.X1 + 0.8) continue; b.position.set(x, 0, -2.0 - r() * 2.5); G.add(b); }
    const hM = new THREE.MeshStandardMaterial({ color: 0x6a9a50, roughness: 0.95 }); for (let i = 0; i < 7; i++) { const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), hM); hl.position.set(-60 + i * 22 + r() * 6, -5, -60 - r() * 25); hl.scale.set(20 + r() * 12, 12 + r() * 7, 10); G.add(hl); }
    for (let i = 0; i < 9; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 5 - 12 + r() * 3, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } c.position.set(-80 + i * 30 + r() * 10, 45 + r() * 25, -200 - r() * 80); G.add(c); } }
  G.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.receiveShadow = true; });
  const clouds = G.children.filter((c) => c.isGroup && c.position.y > 40);
  mergeStatic(G);

  // ---------- hut ----------
  const hut = makeHut(); scene.add(hut); const HU = hut.userData;
  for (const k of ['back', 'left', 'right', 'front']) mergeStatic(HU[k]);
  // floor strips (left of hatch, around trapdoor, right of slab)
  const floorG = new THREE.Group(); scene.add(floorG); const fT = plankTex(6, '#a87848'); const fM = new THREE.MeshStandardMaterial({ map: fT, roughness: 0.8 });
  const fstrip = (x0, x1, z0, z1, parent = floorG) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, FY, z1 - z0), fM); m.position.set((x0 + x1) / 2, FY / 2, (z0 + z1) / 2); m.receiveShadow = true; m.castShadow = true; parent.add(m); return m; };
  fstrip(HUT.X0, HATCH.x0, HUT.Z0, 0); fstrip(HATCH.x0, HATCH.x1, HUT.Z0, HATCH.z0); fstrip(HATCH.x0, HATCH.x1, HATCH.z1, 0); fstrip(SLAB.x1, HUT.X1, HUT.Z0, 0);
  // hatch frame under floor
  const trap = new THREE.Group(); trap.position.set(HATCH.x1, FY, 0); scene.add(trap); { const pt = plankTex(9, '#8a5a30'); const d = new THREE.Mesh(new THREE.BoxGeometry(HATCH.x1 - HATCH.x0 - 0.02, 0.05, HATCH.z1 - HATCH.z0 - 0.02), new THREE.MeshStandardMaterial({ map: pt, roughness: 0.8 })); d.position.set(-(HATCH.x1 - HATCH.x0) / 2, -0.025, (HATCH.z0 + HATCH.z1) / 2); trap.add(d);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 16), metal(0x2a2a2a)); ring.rotation.x = Math.PI / 2; ring.position.set(-(HATCH.x1 - HATCH.x0) + 0.1, 0.005, (HATCH.z0 + HATCH.z1) / 2); trap.add(ring); shadowAll(trap); }
  const rug = makeRug(); rug.position.set(-2.25, FY + 0.012, -1.05); scene.add(rug);
  // hut furniture
  const furn = new THREE.Group(); scene.add(furn); { const w = sm(0x9a6a3a); box(furn, 0.9, 0.06, 0.6, w, 1.1, 0.75, -1.7, 0.01); for (const x of [0.72, 1.48]) for (const z of [-1.95, -1.45]) box(furn, 0.06, 0.72, 0.06, w, x, 0.39, z);
    box(furn, 0.8, 0.05, 0.3, w, 1.1, 0.46, -1.05, 0.01); for (const x of [0.78, 1.42]) box(furn, 0.05, 0.42, 0.25, w, x, 0.27, -1.05);
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), sm(0x3a3a3a, { roughness: 0.5 })); pot.position.set(0.95, 0.88, -1.75); pot.scale.y = 0.8; furn.add(pot); const br = makeMug(); br.position.set(1.35, 0.83, -1.6); furn.add(br);
    // antlers + shelf on the back wall
    const ant = new THREE.Group(); const am = sm(0xe8dcc0); box(ant, 0.25, 0.3, 0.05, sm(0x6a4424), 0, 0, 0, 0.02); for (const s of [-1, 1]) { const a = cyl(ant, 0.02, 0.03, 0.45, am, s * 0.18, 0.18, 0.04, 8); a.rotation.z = -s * 0.7; for (let k = 0; k < 2; k++) { const b = cyl(ant, 0.012, 0.018, 0.18, am, s * (0.18 + k * 0.08), 0.22 + k * 0.1, 0.04, 6); b.rotation.z = s * 0.3; } }
    ant.position.set(-0.8, 1.7, HUT.Z0 + 0.15); furn.add(ant); shadowAll(furn); }
  // fake-cellar ceiling slab (hut floor + earth + beam) — falls in the trap
  const slab = new THREE.Group(); scene.add(slab);
  { const sg = boxGeo(SLAB.x0, SLAB.x1, -0.6, 0, -2.7, 0, 2.4, (x, y, z, top) => depthCol(x, y, z, false)); const sMesh = new THREE.Mesh(sg, soilM); sMesh.castShadow = true; sMesh.receiveShadow = true; slab.add(sMesh);
    fstrip(SLAB.x0, SLAB.x1, HUT.Z0, 0, slab).position.y = FY / 2;
    const lt = logTex(6); const bm = new THREE.MeshStandardMaterial({ map: lt, roughness: 0.85 }); for (const z of [PZ, -1.4, -0.35]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, SLAB.x1 - SLAB.x0 + 0.2, 14), bm); b.rotation.z = Math.PI / 2; b.position.set((SLAB.x0 + SLAB.x1) / 2, -0.68, z); b.castShadow = true; slab.add(b); }
    for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 10), bm); b.rotation.x = Math.PI / 2; b.position.set(SLAB.x0 + 0.2 + i * 0.43, -0.6 + 0.0, -1.35); b.scale.set(1, 1, 1); b.castShadow = true; slab.add(b); } }
  const posts = POSTS.map((x) => { const p = new THREE.Group(); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, -0.78 - FLR, 12), new THREE.MeshStandardMaterial({ map: logTex(7), roughness: 0.85 })); m.position.y = (-0.78 - FLR) / 2; p.add(m); p.position.set(x, FLR, PZ); shadowAll(p); scene.add(p); return p; });
  // ---------- underground props ----------
  const dfill = []; const mkFill = (h, dir, t0, t1) => { const geo = boxGeo(h.x[0], h.x[1], h.y[0], h.y[1], -h.zd, 0); const ax = dir === 'x+' ? h.x[1] : dir === 'x-' ? h.x[0] : 0, ay = dir === 'y-' ? h.y[0] : dir === 'y+' ? h.y[1] : 0;
    geo.translate(-ax, -ay, 0); const m = new THREE.Mesh(geo, soilM); m.position.set(ax, ay, 0); m.castShadow = true; m.receiveShadow = true; scene.add(m); dfill.push({ dir, t0, t1, m }); };
  mkFill(H.TUN, 'x+', 11.2, 11.88); mkFill(H.CH, 'x+', 11.85, 12.45); mkFill(H.PV, 'y+', 12.45, 12.55); mkFill(H.PH, 'x+', 12.5, 12.95); mkFill(H.PV2, 'y+', 12.9, 13.0);
  const plankWall = (h, rep) => { const t = plankTex(13, '#9a6a3a'); t.repeat.set(rep, 1); const m = new THREE.Mesh(new THREE.PlaneGeometry(h.x[1] - h.x[0], h.y[1] - h.y[0]), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })); m.position.set((h.x[0] + h.x[1]) / 2, (h.y[0] + h.y[1]) / 2, -h.zd + 0.01); m.receiveShadow = true; scene.add(m); return m; };
  const chWall = plankWall(H.CH, 2.5); const celWall = plankWall({ x: H.CEL.x, y: H.CEL.y, zd: H.CEL.zd }, 2.5);
  const chFloor = new THREE.Mesh(new THREE.BoxGeometry(H.CH.x[1] - H.CH.x[0], 0.04, H.CH.zd), new THREE.MeshStandardMaterial({ map: (() => { const t = plankTex(15, '#a07040'); t.repeat.set(3, 1); return t; })(), roughness: 0.8 })); chFloor.position.set((H.CH.x[0] + H.CH.x[1]) / 2, FLR + 0.02, -H.CH.zd / 2); chFloor.receiveShadow = true; scene.add(chFloor);
  const stoneWall = makeStoneWall(WALL.x0, WALL.x1, FLR, -0.6, -2.7, 0); scene.add(stoneWall); const STONES = stoneWall.userData.stones;
  const ladder = makeLadder(-FLR + 0.15); ladder.position.set(-2.27, FLR, -2.25); scene.add(ladder);
  const shelf = makeShelfJars(); shelf.position.set(-0.75, FLR, -2.5); scene.add(shelf);
  const sacks = [makeSack(1), makeSack(2.5)]; sacks[0].position.set(0.35, FLR, -1.95); sacks[1].position.set(0.15, FLR, -2.35); sacks.forEach((s) => scene.add(s));
  const pops = []; const pop = (obj, t0, parent = scene) => { parent.add(obj); pops.push({ obj, t0, s: obj.scale.clone() }); return obj; };
  const barrels = [[-1.98, -1.95, 0, null], [-1.0, -1.9, 0, 'ПОДПИШИСЬ'], [-1.98, -1.95, 0.8, null], [-0.4, -1.95, 0, null]].map(([x, z, y, l], i) => { const b = pop(makeBarrel(l, i + 1), T_BAR + i * 0.15); b.position.set(x, FLR + y, z); b.rotation.y = (l ? -0.25 : 0) + (hash(i) - 0.5) * 0.6 + (l ? 0 : 0); if (l) b.rotation.y = Math.PI * 0.08; return b; });
  barrels[1].rotation.y = -Math.PI / 2 + 0.3;
  const ram = pop(makeRam(), T_BAR + 0.7); ram.position.set(-0.85, FLR + 0.13, -0.3);
  // scratches on the floor in front of the stone wall
  const scrT = canvasTex(512, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.lineCap = 'round'; for (let k = 0; k < 7; k++) { const rr = 120 + k * 45; g.strokeStyle = k % 2 ? 'rgba(255,240,210,0.55)' : 'rgba(40,24,12,0.6)'; g.lineWidth = 4 + (k % 3); g.beginPath(); g.arc(w, h * 0.05, rr, Math.PI * 0.52, Math.PI * 0.95); g.stroke(); } }, [1, 1]);
  const scratches = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.5), new THREE.MeshStandardMaterial({ map: scrT, transparent: true, roughness: 0.9, depthWrite: false })); scratches.rotation.x = -Math.PI / 2; scratches.position.set(WALL.x0 - 0.38, FLR + 0.006, -0.85); scene.add(scratches);
  // rope: lever → tunnel → through the wall → posts
  const ropePts = [V3(LEVER.x - 0.05, FLR + 0.05, LEVER.z), V3(1.0, FLR + 0.04, -0.42), V3(0.5, FLR + 0.04, -0.42), V3(0.25, FLR + 0.04, -1.7), V3(POSTS[1], FLR + 0.08, PZ + 0.1), V3(-0.8, FLR + 0.04, PZ + 0.05), V3(POSTS[0], FLR + 0.08, PZ + 0.1)];
  const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ropePts, false, 'catmullrom', 0.1), 80, 0.016, 6), sm(0xd8c090, { roughness: 1 })); rope.castShadow = true; scene.add(rope);
  // chamber furniture
  const door = pop(makeOakDoor(1.17, 1.05), T_FURN + 0.05); door.position.copy(DOOR_H); door.rotation.y = Math.PI; door.userData.hides.forEach((h) => { h.position.z = -h.position.z; h.rotation.y = Math.PI; h.position.x = 1.17 - h.position.x; });
  const lever = pop(makeLever(), T_FURN + 0.15); lever.position.copy(LEVER); lever.rotation.y = 0;
  const cot = pop(makeCot(), T_FURN + 0.25); cot.position.set(4.35, FLR, -1.85);
  const crate = pop(makeCrate(0.6, 0.48, 0.5, 'ПОДПИШИСЬ'), T_FURN + 0.3); crate.position.set(3.45, FLR, -1.95); crate.rotation.y = 0.15;
  const crate2 = pop(makeCrate(0.45, 0.38, 0.4, 'ЕДА'), T_FURN + 0.35); crate2.position.set(3.45, FLR + 0.48, -1.95); crate2.rotation.y = -0.1;
  const candle = pop(makeCandle(), T_FURN + 0.4); candle.position.set(3.5, FLR + 0.86, -1.8);
  const shelf2 = pop(makeShelfJars(), T_FURN + 0.45); shelf2.position.set(5.05, FLR, -2.3); shelf2.scale.setScalar(0.85);
  const waterB = pop(makeBarrel('ВОДА', 9), T_FURN + 0.5); waterB.position.set(5.35, FLR, -1.4); waterB.scale.setScalar(0.8);
  // breathing pipe (copper): mouthpiece in the chamber → up → along under the ground → up into the hollow tree
  const pipe = new THREE.Group(); scene.add(pipe); const pipeM = metal(0xc8783a, 0.32); const PP = [MOUTH.clone(), V3(5.53, -1.5, -0.35), V3(5.53, -0.48, -0.32), V3(TREE.x, -0.48, -0.32), V3(TREE.x, 2.3, -0.32), V3(TREE.x, 2.3, 0.1)];
  const pipeSegs = []; for (let i = 0; i < PP.length - 1; i++) { const a = PP[i], b = PP[i + 1]; const L = a.distanceTo(b); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, L, 14), pipeM); c.position.copy(a).add(b).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize()); c.castShadow = true; pipe.add(c); pipeSegs.push({ m: c, a, b, L });
    if (i > 0) { const j = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), pipeM); j.position.copy(a); pipe.add(j); } }
  { const mp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.1, 14), sm(0x3a2a1a)); mp.rotation.z = Math.PI / 2; mp.position.copy(MOUTH).add(V3(-0.03, 0, 0)); pipe.add(mp); }
  const PIPELEN = pipeSegs.reduce((a, s) => a + s.L, 0);
  const pipeAt = (u) => { let d = u * PIPELEN; for (const s of pipeSegs) { if (d <= s.L) return s.a.clone().lerp(s.b, d / s.L); d -= s.L; } return PP[PP.length - 1].clone(); };
  const tree = makeHollowTree(); tree.position.copy(TREE); scene.add(tree); const TU = tree.userData;
  // ---------- fire on the hut ----------
  const fireG = new THREE.Group(); scene.add(fireG); const flames = [];
  { const fm = (col, op) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, toneMapped: false, depthWrite: false });
    const mats = [fm(0xff4a10, 0.85), fm(0xffa020, 0.9), fm(0xfff0a0, 0.95)]; const r = rng(3);
    const spots = []; for (let i = 0; i < 9; i++) spots.push([lerp(HUT.X0, HUT.X1, (i + 0.5) / 9), HUT.ridge - 0.05, -1.4, 1.2]); for (let i = 0; i < 7; i++) spots.push([lerp(HUT.X0, HUT.X1, (i + 0.3) / 7), 3.0, -0.6, 0.9]); for (let i = 0; i < 6; i++) spots.push([lerp(HUT.X0, HUT.X1, (i + 0.7) / 6), 3.0, -2.2, 0.9]);
    for (let i = 0; i < 6; i++) spots.push([i < 3 ? HUT.X0 - 0.15 : HUT.X1 + 0.15, 0.6 + (i % 3) * 0.6, -0.5 - (i % 3) * 0.8, 0.7]); for (let i = 0; i < 5; i++) spots.push([lerp(HUT.X0, HUT.X1, (i + 0.5) / 5), 1.2 + (i % 2) * 0.5, 0.2, 0.75]);
    spots.forEach(([x, y, z, s], i) => { const g = new THREE.Group(); g.position.set(x, y, z); [[0.32, 1.2, 0], [0.22, 0.9, 1], [0.12, 0.6, 2]].forEach(([rr, hh, mi]) => { const c = new THREE.Mesh(new THREE.ConeGeometry(rr, hh, 10, 1), mats[mi]); c.geometry.translate(0, hh / 2, 0); c.position.set((r() - 0.5) * 0.1, 0, (r() - 0.5) * 0.1); g.add(c); }); g.scale.setScalar(s); fireG.add(g); flames.push({ g, s, t0: T_THROW + 0.4 + hash(i * 3) * 1.4 + (y < 2 ? 0.5 : 0) }); }); }
  const glowT = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,170,80,0.8)'); gr.addColorStop(0.45, 'rgba(255,120,40,0.3)'); gr.addColorStop(1, 'rgba(255,100,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const fireGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); fireGlow.position.set(-0.7, 2.6, -1.2); fireGlow.scale.set(9, 7, 1); scene.add(fireGlow);
  const candleGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.6 })); candleGlow.scale.set(0.6, 0.6, 1); scene.add(candleGlow);

  // ---------- particles ----------
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; for (let i = 0; i < 110; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const chunks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 0), sm(0x8a6440, { roughness: 0.9, flatShading: true }), 90); chunks.frustumCulled = false; chunks.castShadow = true; chunks.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(90 * 3).fill(1), 3); scene.add(chunks);
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.85 }), 90); drops.frustumCulled = false; drops.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(90 * 3).fill(1), 3); scene.add(drops);
  const embers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffc050, toneMapped: false }), 60); embers.frustumCulled = false; scene.add(embers);
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.5, 28), new THREE.MeshPhysicalMaterial({ color: 0xb8d870, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.75, depthWrite: false })); puddle.rotation.x = -Math.PI / 2; puddle.position.set(1.25, FLR + 0.008, -0.65); puddle.scale.set(1, 0.7, 1); scene.add(puddle);
  const tobacco = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.012, 0), sm(0x5a3a1a, { flatShading: true }), 220); tobacco.frustumCulled = false; scene.add(tobacco);
  const tobR = rng(55); const TOBP = Array.from({ length: 220 }, () => [0.98 + tobR() * 0.75, -0.05 - tobR() * 1.15, tobR()]);

  // ---------- characters ----------
  const hero = frogify(new Char3D({ smooth: true, skin: '#5cc23a', coat: '#f2b030', pants: '#1e9a90', shoes: '#f4efe4', sole: '#e8402a', coatLen: 0, cuff: '#f2b030', hair: '#5cc23a' }));
  scene.add(hero.group); const HS = 0.66; hero.group.scale.setScalar(HS);
  const mkWarrior = (o, helm, cape) => { const s = new Char3D({ smooth: true, coat: '#8a5a34', pants: '#4a3a2a', shoes: '#3a2414', sole: '#1a120a', coatLen: 0.3, cuff: '#6a4a2a', skin: '#e8b48a', hair: '#5a3a1a', ...o }); scene.add(s.group); s.group.scale.setScalar(0.78);
    warriorHelmet(s, helm); furCape(s, cape); return s; };
  const WR = [mkWarrior({ beard: '#c8582a', hair: '#c8582a', coat: '#7a4a2a' }, 0x8a9098, 0x6a4a2a), mkWarrior({ beard: '#2a1a12', hair: '#2a1a12', coat: '#5a6a3a', pants: '#3a3020' }, 0x7a8088, 0x5a4a3a),
    mkWarrior({ beard: '#d8b860', hair: '#d8b860', coat: '#8a3a2a' }, 0x9aa0a8, 0x7a5a3a), mkWarrior({ beard: '#9a9a9a', hair: '#9a9a9a', coat: '#4a5a6a', stubble: true }, 0x8a8a8a, 0x4a3a2a)];
  const dogs = [makeDog(0xc8955a, 0x6a4022, 1), makeDog(0x9a9aa0, 0x3a3a40, 2)]; dogs.forEach((d) => { d.scale.setScalar(0.95); scene.add(d); });
  const people = [hero, ...WR];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of [...people.map((c) => c.group), ...dogs]) p.traverse((o) => { if (!o.isMesh || people.some((c) => c.faceMesh === o) || done.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial || o.material.isMeshBasicMaterial || o.material.metalness > 0.3) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = true; }); }
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); return obj; };
  const spear = holdIn(makeSpear(), WR[0], 0, 0); spear.rotation.set(Math.PI / 2, 0, 0); spear.position.set(0, -0.05, 0);
  const torches = [holdIn(makeTorch(), WR[1], 1, Math.PI / 2), holdIn(makeTorch(), WR[2], 1, Math.PI / 2), holdIn(makeTorch(), WR[3], 1, Math.PI / 2)];
  const flyTorch = [makeTorch(), makeTorch()]; flyTorch.forEach((t) => scene.add(t));
  const hammer = holdIn(makeHammer(), hero, 0, Math.PI / 2), shovel = holdIn(makeShovel(), hero, 0, 0.4), bottle = holdIn(makeBottle(), hero, 0, Math.PI / 2 + 0.3), pouch = holdIn(makePouch(), hero, 1, Math.PI / 2), mug = holdIn(makeMug(), hero, 1, Math.PI / 2);
  bottle.position.set(0, -0.06, 0.02); bottle.rotation.set(0, 0, 0); pouch.rotation.set(0, 0, 0); pouch.position.set(0, -0.08, 0.04); mug.rotation.set(0, 0, 0); mug.position.set(0, -0.08, 0.06);
  const arrows = [makeArrow(), makeArrow()]; arrows.forEach((a) => scene.add(a));
  const ARW = [{ t0: 0.2, t1: 0.44, tip: V3(-5.98, 1.22, -0.72) }, { t0: 1.0, t1: 1.2, tip: V3(HUT.X0 - 0.1, 1.32, -1.15) }];

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.8; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.3, 0.5, 0.88); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new ForestHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const talk = (t, on = true) => (on && Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  // leg pose with flat feet: thigh angle a, knee k
  const legs = (a, k, a2 = a, k2 = k) => { const hy = (x, y) => 0.46 * Math.cos(x) + 0.44 * Math.cos(x - y) - 0.9; return { legR: [a, 0.1], legL: [a2, 0.1], kneeR: k, kneeL: k2, footR: k - a, footL: k2 - a2, hipY: Math.min(hy(a, k), hy(a2, k2)) }; };
  const CROUCH = { ...legs(1.0, 1.9), spine: [0.25, 0, 0] };
  const SIT = { legR: [1.45, 0.12], legL: [1.45, 0.16], kneeR: 1.45, kneeL: 1.45, hipY: -0.4 };
  const dig = (ts, sp = 11) => { const sw = Math.sin(ts * sp); return { spine: [0.4 + sw * 0.12, 0, 0], armR: [0.9 + sw * 0.45, 0.15, 0], elbowR: 0.5, armL: [0.7 + sw * 0.45, -0.05, 0], elbowL: 0.7, ...legs(0.45, 0.8, 0.3, 0.6), head: [0.1, 0, 0] }; };
  const ry2 = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const walkTo = (ch, a, b, t0, t1, ts, sp = 10, run = 0, ryEnd = null) => { const u = smooth(seg(ts, t0, t1)); const p = a.clone().lerp(b, u); const mv = ts > t0 && ts < t1; place(ch, p.x, p.y + (run && mv ? Math.abs(Math.sin(ts * sp)) * 0.05 : 0), p.z, mv || ryEnd === null ? ry2(a, b) : ryEnd); return mv ? walkPose(ts * sp, run ? 0.7 : 0.45, run) : null; };

  // ---------- hero ----------
  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile' }; let blinkOK = true; hero.group.visible = true; hero.group.rotation.set(0, 0, 0);
    for (const o of [hammer, shovel, bottle, pouch, mug]) o.visible = false;
    const FL = FLR;
    if (ts < T_DOOR) { // sprint
      const hp = heroRun(ts); place(hero, hp.x, Math.abs(Math.sin(ts * 15)) * 0.07, hp.z, ry2(RUN0, RUN1) - 0.25); p = { ...walkPose(ts * 15, 0.8, 1), head: [-0.2, ts < 0.5 ? -0.9 : 0.6, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried', look: ts < 0.5 ? [-0.6, 0] : [0.5, 0] }; blinkOK = false;
      if (ts > 0.38 && ts < 0.62) { p.spine = [-0.25, 0, 0.15]; hero.group.position.y += 0.15 * Math.sin(seg(ts, 0.38, 0.62) * Math.PI); f.eyes = 'wide'; }
    } else if (ts < T_HATCH) { const u = seg(ts, T_DOOR, T_SLAM); place(hero, lerp(RUN1.x, -2.82, u), lerp(0, FY, u), lerp(RUN1.z, -1.05, u), Math.PI / 2); p = walkPose(ts * 15, 0.7, 1); f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; blinkOK = false;
      if (ts > T_SLAM) { place(hero, -2.82, FY, -1.05, Math.PI / 2 + 0.6); p = { armR: [1.2, 0.1, 0], elbowR: 0.5, armL: [0.3, 0.3, 0], spine: [0.3, 0, 0], ...legs(0.3, 0.5) }; f = { eyes: 'wide', mouth: 'o', brow: 'worried' }; }
    } else if (ts < T_JUMP) { place(hero, -2.82, FY, -1.05, Math.PI / 2 + 0.6); const k = seg(ts, T_HATCH, T_JUMP); p = { armR: [1.0 + k * 1.2, 0.1, 0], elbowR: 0.4, armL: [0.9 + k * 1.2, 0.1, 0], elbowL: 0.4, spine: [0.5 - k * 0.6, 0, 0], ...legs(0.5, 0.9) }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; blinkOK = false;
    } else if (ts < T_LAND) { const u = seg(ts, T_JUMP, T_LAND); const x = lerp(-2.82, -2.25, smooth(u * 1.5)), y = lerp(FY, FL, easeIn(u)) + Math.sin(Math.min(u * 2.2, 1) * Math.PI) * 0.35; place(hero, x, y, -1.05, 0.2); p = { armR: [2.9, 0.3, 0], armL: [2.9, 0.3, 0], elbowR: 0.2, elbowL: 0.2, ...legs(0.9, 1.6, 0.5, 1.2) }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'up' }; blinkOK = false;
    } else if (ts < T_BUILD) { // hiding in the cellar
      const sq = 1 - smooth(seg(ts, T_LAND, T_LAND + 0.25)); const x = lerp(-2.25, -0.95, smooth(seg(ts, 2.15, 2.75))); place(hero, x, FL, lerp(-1.05, -1.25, smooth(seg(ts, 2.15, 2.75))), 0);
      p = { ...CROUCH, armR: [1.3, 0.2, 0], elbowR: 1.9, armL: [1.3, 0.2, 0], elbowL: 1.9, head: [-0.35, 0, 0] }; f = { eyes: 'open', mouth: 'wavy', brow: 'worried', look: [0, 0.9] };
      if (ts > 2.15 && ts < 2.75) { p = walkPose(ts * 13, 0.55, 0.6); f.look = [0.5, 0]; }
      if (ts < T_LAND + 0.25) { p = { ...legs(1.1 * (0.6 + sq), 2.0 * (0.6 + sq)), armR: [0.6, 0.6, 0], armL: [0.6, 0.6, 0] }; f = { eyes: 'squeeze', mouth: 'o', brow: 'up' }; }
      if (ts > 4.25 && ts < 5.65) { f = { eyes: 'squeeze', mouth: 'blow', brow: 'worried' }; p.armR = [1.6, -0.1, 0]; p.elbowR = 2.3; p.armL = [1.6, -0.1, 0]; p.elbowL = 2.3; }
      for (const tk of T_KN) if (ts > tk && ts < tk + 0.25) { const k = Math.sin(seg(ts, tk, tk + 0.25) * Math.PI); p.hipY -= 0.05 * k; p.spine = [0.4, 0, 0]; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; }
      if (ts > T_EAR && ts < T_OPEN) f = { eyes: 'wide', mouth: 'wavy', brow: 'worried', look: [0, 1] };
      if (ts > T_OPEN) { const k = smooth(seg(ts, T_OPEN, T_OPEN + 0.15)); p = { ...legs(0.7, 1.3), armR: [0.5, 1.2 * k, 0], armL: [0.5, 1.2 * k, 0], elbowR: 0.6, elbowL: 0.6, spine: [-0.1, 0, 0], head: [-0.4, -0.5, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up', look: [-0.6, 0.8] }; blinkOK = false; hero.group.rotation.y = -0.3; }
    } else if (ts < T_REAL) { // building the fake cellar
      place(hero, -0.95, FL, -1.05, 0); hammer.visible = ts < 10.25; p = { armR: [0.4, 0.2, 0], elbowR: 0.6, armL: [0.2, 0.15, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (ts > 8.9 && ts < 10.25) { const sw = Math.max(0, Math.sin(ts * 14)); place(hero, -0.95, FL, -1.7, Math.PI * 0.85); p = { armR: [1.7 + sw * 0.9, 0.1, 0], elbowR: 0.6 + sw * 0.4, armL: [1.0, 0.2, 0], elbowL: 1.2, spine: [0.1, 0, 0] }; }
      if (ts > 10.25) { const u = smooth(seg(ts, 10.25, 11.0)); place(hero, lerp(-0.95, 0.35, u), FL, -0.75, ts < 10.95 ? Math.PI / 2 : 0); p = ts < 10.95 ? walkPose(ts * 10, 0.45) : { armR: [2.5, 0.3, 0], elbowR: 0.4, armL: [0.2, 0.15, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_WALL) { // digging the real tunnel & chamber
      shovel.visible = true; const u = seg(ts, T_REAL, 12.4); place(hero, lerp(0.75, 3.6, smooth(u)), FL, -0.6, Math.PI / 2); p = dig(ts); f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (ts < T_FURN) { // stone wall from the tunnel side
      place(hero, 1.32, FL, -0.75, -Math.PI / 2); const sw = Math.sin(ts * 12); p = { armR: [1.4 + sw * 0.3, 0.1, 0], elbowR: 0.5, armL: [1.4 - sw * 0.3, 0.1, 0], elbowL: 0.5, spine: [0.15, 0, 0], ...legs(0.25, 0.4) }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
    } else if (ts < T_DOGS) { // proud in the chamber
      const u = smooth(seg(ts, T_FURN, 13.6)); place(hero, lerp(1.6, 3.85, u), FL, lerp(-0.75, -0.8, u), ts < 13.6 ? Math.PI / 2 : 0); p = ts < 13.6 ? walkPose(ts * 11, 0.5) : { armR: [0.5, 0.75, 0], elbowR: 1.9, armL: [0.5, 0.75, 0], elbowL: 1.9 }; f = { eyes: 'half', mouth: 'grin', brow: 'flat' };
      if (ts > T_PEEK + 0.2) { p = { armR: [1.4, 0.1, 0], elbowR: 2.4, armL: [0.2, 0.15, 0], head: [0, -0.3, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'flat', look: [-0.6, 0.3] }; }
    } else if (ts < T_VIN - 0.6) { // hears the dogs
      place(hero, 2.95, FL, -0.7, -0.4); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0, -0.4, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'flat', look: [-0.6, 0] };
      if (ts > T_SNIFF + 0.2) { const sh = Math.sin(ts * 40) * 0.015; p = { ...legs(0.2, 0.35), armR: [0.7, 0.4, 0], elbowR: 1.8, armL: [0.7, 0.4, 0], elbowL: 1.8, spine: [0.1, 0, sh], head: [0, -0.5, 0] }; f = { eyes: 'wide', mouth: 'wavy', brow: 'worried', look: [-0.8, 0] }; blinkOK = false; }
    } else if (ts < T_SNEEZE) { // vinegar + tobacco by the wall (tunnel side)
      const u = smooth(seg(ts, T_VIN - 0.6, T_VIN - 0.1)); place(hero, lerp(2.95, 1.42, u), FL, lerp(-0.7, -0.62, u), -Math.PI / 2); p = u < 1 ? walkPose(ts * 11, 0.5) : {}; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > T_VIN - 0.1 && ts < T_TOB - 0.1) { bottle.visible = true; const tilt = smooth(seg(ts, T_VIN - 0.1, T_VIN + 0.15)); p = { ...legs(0.75, 1.3), armR: [1.15, 0.0, 0], elbowR: 0.4, armL: [0.5, 0.3, 0], elbowL: 1.0, spine: [0.35, 0, 0] }; bottle.rotation.set(-tilt * 2.2, 0, 0); }
      if (ts > T_TOB - 0.1) { pouch.visible = true; const sh = Math.sin(ts * 20); p = { ...legs(0.75, 1.3), armL: [1.1 + sh * 0.1, 0.1, 0], elbowL: 0.5, armR: [1.2, 0.1, 0], elbowR: 1.2 + sh * 0.2, spine: [0.3, 0, 0] }; pouch.rotation.set(-1.8, 0, 0); f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
    } else if (ts < T_LEV) { // retreat, listen
      const u = smooth(seg(ts, T_SNEEZE, 23.4)); place(hero, lerp(1.42, 2.95, u), FL, lerp(-0.62, -0.7, u), u < 1 ? Math.PI / 2 : -0.5); p = u < 1 ? walkPose(ts * 11, 0.5) : { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0, -0.3, 0] }; f = { eyes: 'happy', mouth: 'grin' };
      if (ts > T_DOWN) { p = { armR: [1.35, 0.2, 0], elbowR: 2.2, armL: [0.2, 0.15, 0], head: [0.05, -0.5, 0.2] }; f = { eyes: 'open', mouth: 'flat', brow: 'flat', look: [-0.8, 0] }; }
      for (const hk of RAMHITS) if (ts > hk && ts < hk + 0.35) { const k = Math.sin(seg(ts, hk, hk + 0.35) * Math.PI); hero.group.position.y += 0.08 * k; p = { armR: [0.6, 0.9 * k, 0], elbowR: 1.4, armL: [0.6, 0.9 * k, 0], elbowL: 1.4, spine: [-0.1, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = false; }
    } else if (ts < T_OUT) { // the lever
      const u = smooth(seg(ts, T_LEV, 28.3)); place(hero, lerp(2.95, 3.32, u), FL, lerp(-0.7, -0.42, u), -Math.PI / 2); p = u < 1 ? walkPose(ts * 12, 0.55, 0.5) : {}; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 28.3) { const k = smooth(seg(ts, 28.85, 29.15)); p = { armR: [1.55 - k * 0.55, 0.05, 0], elbowR: 0.25 + k * 0.6, armL: [1.55 - k * 0.55, -0.05, 0], elbowL: 0.25 + k * 0.6, spine: [0.15 - k * 0.35, 0, 0], ...legs(0.15 * k, 0.3 * k, -0.25 * k, 0.1), head: [-0.1 * k, 0, 0] }; hero.group.position.x += k * 0.12; f = { eyes: k > 0.5 ? 'squeeze' : 'half', mouth: 'grin', brow: 'angry' }; }
      if (ts > T_IMP + 0.3) { place(hero, 3.45, FL, -0.5, -0.3); const pm = Math.abs(Math.sin(ts * 7)); p = { armR: [2.8, 0.3, 0], elbowR: 0.3 + pm * 0.6, armL: [0.3, 0.2, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_SHUT - 0.6) { // smoke arrives
      place(hero, 3.1, FL, -0.55, -0.6); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0] }; f = { eyes: 'open', mouth: 'smile' };
      if (ts > 36.9) { const c = Math.abs(Math.sin(ts * 9)); p = { armR: [1.6, -0.2, 0], elbowR: 2.4, armL: [0.6, 0.3, 0], spine: [0.2 + c * 0.2, 0, 0], head: [0.2 + c * 0.2, 0, 0] }; f = { eyes: 'squeeze', mouth: c > 0.5 ? 'cough' : 'wavy', brow: 'worried' }; blinkOK = false; }
    } else if (ts < T_PIPE) { // close the oak door, wet hides
      const u = smooth(seg(ts, T_SHUT - 0.6, T_SHUT - 0.1)); place(hero, lerp(3.1, 2.82, u), FL, lerp(-0.55, -0.6, u), -Math.PI / 2); p = u < 1 ? walkPose(ts * 11, 0.5) : {}; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > T_SHUT - 0.1) { const k = smooth(seg(ts, T_SHUT, 38.7)); p = { armR: [1.5, 0.0, 0], elbowR: 0.3 + (1 - k) * 0.3, armL: [1.5, 0.0, 0], elbowL: 0.3 + (1 - k) * 0.3, spine: [0.15, 0, 0], ...legs(0.1, 0.2, -0.3, 0.1) }; }
      if (ts > 39.95) { const k = smooth(seg(ts, 39.95, 40.3)); place(hero, lerp(2.82, 3.35, k), FL, lerp(-0.6, -0.15, k), lerp(-Math.PI / 2, -0.3, k)); p = { armR: [1.35, 0.35, 0], elbowR: 1.45, armL: [0.3, 0.2, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
      else if (ts > 38.8) { const sw = Math.sin(ts * 11); p = { armR: [1.6 + sw * 0.15, 0.05, 0], elbowR: 0.4, armL: [1.4 - sw * 0.15, 0.05, 0], elbowL: 0.5 }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    } else if (ts < T_FIN) { // breathing through the pipe
      const u = smooth(seg(ts, T_PIPE, 40.85)); place(hero, lerp(3.35, MOUTH.x - 0.4, u), FL, lerp(-0.15, MOUTH.z, u), Math.PI / 2); p = u < 1 ? walkPose(ts * 12, 0.5) : { armL: [1.3, 0.05, 0], elbowL: 0.9, armR: [0.4, 0.2, 0], head: [0.05, 0, 0] }; f = { eyes: 'open', mouth: 'flat' };
      if (u >= 1) { const br = Math.sin((ts - 40.85) * 3.4); f = { eyes: br > 0 ? 'closed' : 'happy', mouth: 'blow' }; hero.spine.scale.set(1 + br * 0.02, 1, 1 + br * 0.03); blinkOK = false; }
    } else { // final: rests on the cot with a mug
      place(hero, 4.35, FL + 0.48, -1.55, 0); p = { ...SIT, armR: [0.3, 0.25, 0], elbowR: 0.5, armL: [1.0, 0.2, 0], elbowL: 1.6, head: [0.05, 0, 0.08] }; mug.visible = true; f = { eyes: 'happy', mouth: 'smile' };
      if (ts > 45.3 && ts < T_OK) { const s = Math.sin(ts * 2.5); p.armL = [1.3 + Math.max(0, s) * 0.5, 0.2, 0]; p.elbowL = 2.1; f = { eyes: s > 0.6 ? 'closed' : 'happy', mouth: s > 0.6 ? 'o' : 'smile' }; }
      if (ts > T_OK) { p.armR = [1.35, 0.35, 0]; p.elbowR = 1.45; f = { eyes: 'open', mouth: 'grin', look: [0, 0] }; }
    }
    if (ts < T_PIPE || ts > T_FIN) hero.spine.scale.set(1, 1, 1);
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' };
    hero.pose(p); hero.setFace(f);
  }

  // ---------- warriors ----------
  const ramState = { on: false, x: 0 };
  function warriors(t, ts) {
    ramState.on = false;
    WR.forEach((w, i) => {
      let p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }, f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; w.group.visible = true; w.group.rotation.set(0, 0, 0); w.group.scale.setScalar(0.78);
      const torch = i ? torches[i - 1] : null; if (torch) torch.visible = true; if (i === 0) spear.visible = true;
      if (ts < T_IN) { // chasing far behind
        if (i === 0) { w.group.visible = false; return; }
        const hp = heroRun(Math.min(ts, T_DOOR)); const lag = 5.2 + i * 1.3; const pos = RUN0.clone().lerp(RUN1, (ts - lag / 7) / T_DOOR); place(w, Math.min(pos.x, -6.5) - (i - 1) * 0.4, Math.abs(Math.sin(ts * 13 + i)) * 0.05, pos.z + (i - 2) * 1.3 + 0.3, ry2(RUN0, RUN1));
        p = { ...walkPose(ts * 13 + i * 2, 0.7, 1), armL: [2.4, 0.3, 0], elbowL: 0.4 }; f = { eyes: 'open', mouth: talk(ts * 1.3 + i), brow: 'angry' };
      } else if (ts < T_BUILD) { // storm the hut
        const DIN = V3(HUT.X0 - 0.6, 0, -1.1), DPAST = V3(HUT.X0 + 0.25, FY, -1.1);
        const tg = [V3(-1.25, FY, -0.9), V3(0.05, FY, -1.55), V3(1.05, FY, -0.55), V3(-2.7, FY, -2.25)][i]; const t0 = [T_KICK, 3.0, 3.25, 3.5][i];
        if (ts < t0) { if (i === 0 && ts > T_KICK - 0.35) { place(w, HUT.X0 - 0.55, 0, -1.1, Math.PI / 2); const k = seg(ts, T_KICK - 0.25, T_KICK); p = { legR: [Math.sin(k * Math.PI) * 1.3, 0.05], kneeR: 0.4, armR: [0.5, 0.3, 0], armL: [0.3, 0.4, 0] }; f = { eyes: 'open', mouth: 'scream', brow: 'angry' }; } else w.group.visible = false; }
        else { const a = DPAST.clone().setX(HUT.X0 - 0.3); const mid = ts < t0 + 0.35; const pp = walkTo(w, mid ? a : DPAST, mid ? DPAST : tg, mid ? t0 : t0 + 0.35, mid ? t0 + 0.35 : t0 + 1.0, ts, 10, 0, [Math.PI / 2, 0.3, -0.4, 0.9][i]); if (pp) p = { ...pp, armL: [1.6, 0.2, 0], elbowL: 0.7 };
          else { p = { armR: [0.3, 0.2, 0], armL: [1.7, 0.25, 0], elbowL: 0.6, head: [0, Math.sin(ts * 2.3 + i * 2) * 0.6, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
            if (i === 2 && ts > 4.3 && ts < 5.7) { p = { ...legs(0.8, 1.6), spine: [0.6, 0, 0], armL: [1.6, 0.3, 0], elbowL: 0.5, head: [0.4, 0.3, 0] }; }
            if (i === 1 && ts > 4.3) { p.armL = [2.8, 0.2, 0]; p.elbowL = 0.3; }
            if (i === 0) { // knock with the spear butt
              p = { armR: [0.6, 0.05, 0], elbowR: 1.2, armL: [0.3, 0.2, 0], head: [0.35, 0, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; spear.rotation.set(-Math.PI / 2, 0, 0);
              for (const tk of T_KN) if (ts > tk - 0.2 && ts < tk + 0.12) { const k = ts < tk ? smooth(seg(ts, tk - 0.2, tk)) : 1 - seg(ts, tk, tk + 0.12); p.armR = [0.6 + 0.3 * (1 - k), 0.05, 0]; p.elbowR = 1.2 - 0.5 * k; w.hands[0].position.y = -0.33 + 0.0; }
              if (ts > T_EAR && ts < T_RUG) { const k = smooth(seg(ts, T_EAR, T_EAR + 0.3)); p = { ...legs(1.3 * k, 2.2 * k, 0.2, 0.3), spine: [0.9 * k, 0, 0], head: [0.2, 0, 1.0 * k], armR: [0.6, 0.2, 0], armL: [0.8, 0.3, 0] }; f = { eyes: 'closed', mouth: 'flat', brow: 'angry' }; if (ts > T_EMPTY) f = { eyes: 'wide', mouth: 'grin', brow: 'angry' }; }
              if (ts >= T_RUG) { place(w, -1.45, FY, -0.95, Math.PI / 2 + 0.6); const k = smooth(seg(ts, T_RUG, T_RUG + 0.2)); p = { ...legs(0.8, 1.4), spine: [0.6, 0, 0], armR: [1.3 - k * 0.9, 0.1, 0], elbowR: 0.4, armL: [1.4 - k * 0.6, 0.0, 0], elbowL: 0.4 }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; spear.visible = false; } } }
          if (i === 1 && ts > T_OPEN) { place(w, -1.6, FY, -1.55, Math.PI * 0.85); p = { ...legs(0.9, 1.5), spine: [0.6, 0, 0], armL: [1.6, 0.1, 0], elbowL: 0.2 }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; } }
      } else if (ts < T_OUT) {
        if (i > 1) { w.group.visible = false; if (torch) torch.visible = false; return; }
        if (ts < T_DOGS) { // peek through the hatch (fake cellar)
          if (i === 1 || ts < T_PEEK) { w.group.visible = false; if (torch) torch.visible = false; if (i === 0) spear.visible = false; return; }
          spear.visible = false; place(w, -1.6, FY, -1.05, -Math.PI / 2); const k = smooth(seg(ts, T_PEEK, T_PEEK + 0.4)); p = { ...legs(1.3 * k, 2.2 * k), spine: [0.75 * k, 0, 0], head: [0.3 * k, 0, 0], armR: [1.0, 0.2, 0], elbowR: 0.5, armL: [0.4, 0.2, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
          if (ts > 14.6) { f = { eyes: 'open', mouth: 'frown', brow: 'worried' }; p.armR = [0.9, 0.7, 0]; p.elbowR = 1.5; p.armL = [0.9, 0.7, 0]; p.elbowL = 1.5; } if (ts > 15.1) { const k2 = smooth(seg(ts, 15.1, 15.3)); p = { ...legs(1.3 * (1 - k2), 2.2 * (1 - k2)), spine: [0.75 * (1 - k2), 0, 0] }; }
        } else if (ts < T_DOWN) { // with the dogs, looking down
          spear.visible = false; place(w, i ? -1.55 : -1.65, FY, i ? -1.85 : -0.35, i ? -Math.PI / 2 - 0.5 : -Math.PI / 2 + 0.4); p = { ...legs(0.5, 0.9), spine: [0.35, 0, 0], armR: [0.9, 0.2, 0], elbowR: 0.4, armL: [i ? 1.6 : 0.4, 0.2, 0], elbowL: 0.5, head: [0.45, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
          if (ts > T_BARK) f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; if (ts > T_SNEEZE) f = { eyes: 'wide', mouth: 'o', brow: 'up' };
        } else if (ts < T_IMP + 0.05) { // down the ladder, scratches, the ram
          spear.visible = false; const down = [[23.8, 24.25], [24.05, 24.5]][i]; const st = [V3(0.05, FLR, -0.42), V3(-0.55, FLR, -1.3)][i];
          if (ts < down[1]) { if (ts < down[0]) { place(w, -2.0, FY, -1.05, -Math.PI / 2); p = { ...legs(0.5, 0.9), spine: [0.3, 0, 0] }; } else { const u = seg(ts, down[0], down[1]); place(w, -2.27, lerp(FY, FLR, easeIn(u)), -1.95, Math.PI); p = { armR: [2.6, 0.1, 0], armL: [2.6, 0.1, 0], elbowR: 0.4, elbowL: 0.4, ...legs(0.4, 0.6, 0.1, 0.2) }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; } }
          else { const pp = walkTo(w, V3(-2.27, FLR, -1.2), st, down[1], down[1] + 0.75, ts, 10, 0, Math.PI / 2); p = pp ? { ...pp, armL: [1.5, 0.2, 0], elbowL: 0.6 } : { armR: [0.3, 0.2, 0], armL: [1.6, 0.2, 0], elbowL: 0.6, head: [0.2, 0, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
            if (!pp && i === 0 && ts > T_SCR && ts < T_RAM - 0.1) { p = { ...legs(1.1, 1.9), spine: [0.5, 0, 0], armR: [1.4, 0.1, 0], elbowR: 0.1, armL: [0.4, 0.3, 0], head: [0.3, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
            if (ts > T_RAM) { ramState.on = true; if (torch) torch.visible = false; const swing = ramSwing(ts); place(w, st.x + swing * 0.5 - 0.15, FLR, st.z, Math.PI / 2); p = { armR: [1.05, 0.0, 0], elbowR: 0.5, armL: [1.05, 0.0, 0], elbowL: 0.5, spine: [0.25 + swing * 0.3, 0, 0], ...legs(0.35 + swing * 0.3, 0.5, -0.2, 0.2) }; f = { eyes: swing > 0.6 ? 'squeeze' : 'half', mouth: swing > 0.6 ? 'scream' : 'grin', brow: 'angry' };
              if (ts > 29.35) { f = { eyes: 'wide', mouth: 'scream', brow: 'up', look: [0, 1] }; p.head = [-0.6, 0, 0]; p.armR = [2.4, 0.5, 0]; p.armL = [2.4, 0.5, 0]; } } }
        } else { // squashed: legs sticking out from under the slab
          spear.visible = false; if (torch) torch.visible = false; lie(w, i);
          const kick = Math.sin(ts * (8 + i * 2)) * 0.35 * (1 - seg(ts, 31.5, 33.5)); p = { legR: [kick, 0.15], legL: [-kick, 0.15], kneeR: 0.3, kneeL: 0.3 }; f = { eyes: 'x', mouth: 'wavy' };
        }
      } else if (ts < T_FIN + 4.5) { // survivors set the hut on fire
        if (i < 2) { w.group.visible = true; spear.visible = false; if (torch) torch.visible = false; lie(w, i); p = { legR: [0.1, 0.15], legL: [-0.1, 0.15], kneeR: 0.3, kneeL: 0.3 }; f = { eyes: 'x', mouth: 'wavy' }; }
        else { const P0 = i === 2 ? V3(-5.4, 0, 1.0) : V3(-4.6, 0, -0.3); place(w, P0.x, 0, P0.z, Math.PI / 2 - 0.3); p = { armR: [0.3, 0.2, 0], armL: [1.5, 0.2, 0], elbowL: 0.5 }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
          const th = T_THROW + (i - 2) * 0.12; if (ts > th - 0.35) { const k = seg(ts, th - 0.35, th); const k2 = seg(ts, th, th + 0.2); p = { armL: [lerp(1.5, -0.6, smooth(k)) + 3.2 * smooth(k2), 0.2, 0], elbowL: 0.3, spine: [-0.15 * (1 - k2) + 0.2 * k2, 0, 0], legR: [0.3, 0.05], kneeR: 0.2 }; if (ts > th) torch.visible = false; }
          if (ts > th + 0.5) { const c = Math.abs(Math.sin(ts * 6 + i)); p = { armR: [2.6, 0.4, 0], elbowR: 0.3 + c * 0.5, armL: [2.6, 0.4, 0], elbowL: 0.3 + c * 0.5 }; f = { eyes: 'happy', mouth: 'grin', brow: 'angry' }; if (torch) torch.visible = false; }
          if (ts > 36.4) { p = { armR: [0.6, 0.8, 0], elbowR: 2.0, armL: [0.6, 0.8, 0], elbowL: 2.0 }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; if (torch) torch.visible = false; }
          if (ts > T_FIN) { torch.visible = false; const pp = walkTo(w, P0, V3(-13, 0, P0.z - 1.5), T_FIN + 1.0 + (i - 2) * 0.3, DURATION, ts, 6); if (pp) p = { ...pp, spine: [0.25, 0, 0], head: [0.4, 0, 0] }; f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; } }
      } else { if (i < 2) { lie(w, i); p = { legR: [0.1, 0.15], legL: [-0.1, 0.15], kneeR: 0.3, kneeL: 0.3 }; f = { eyes: 'x', mouth: 'wavy' }; spear.visible = false; if (torch) torch.visible = false; }
        else { const P0 = i === 2 ? V3(-5.4, 0, 1.0) : V3(-4.6, 0, -0.3); torch.visible = false; const pp = walkTo(w, P0, V3(-13, 0, P0.z - 1.5), T_FIN + 1.0 + (i - 2) * 0.3, DURATION, ts, 6); p = pp ? { ...pp, spine: [0.25, 0, 0], head: [0.4, 0, 0] } : {}; f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; } }
      if (f.eyes === 'open' && blink(t, 1.1 + i)) f = { ...f, eyes: 'closed' };
      w.pose(p); w.setFace(f);
    });
  }
  const lie = (w, i) => { w.group.position.set(-2.6 + i * 0.12, FLR + 0.16, i ? -1.6 : -0.6); w.group.rotation.set(0, 0, -Math.PI / 2 + (i ? 0.06 : -0.04)); };
  const ramSwing = (ts) => { let s = 0; for (const h of RAMHITS) { if (ts > h - 0.5 && ts < h) s = Math.max(s, ts < h - 0.32 ? -smooth(seg(ts, h - 0.5, h - 0.32)) : -1 + 2 * easeIn(seg(ts, h - 0.32, h))); if (ts >= h && ts < h + 0.15) s = Math.max(s, 1 - seg(ts, h, h + 0.15)); } return ts < T_RAM + 0.2 ? 0 : s; };
  const ramDmg = (ts) => RAMHITS.filter((h) => ts > h).length;

  // ---------- dogs ----------
  function dogsUpdate(t, ts) {
    dogs.forEach((d, i) => { const U = d.userData; d.visible = ts > T_DOGS - 0.01 && ts < T_DOWN + 0.05; if (!d.visible) return; d.rotation.set(0, 0, 0);
      let pp = { ph: 0, walk: 0, wag: t * 14, headNod: 0, jaw: 0 };
      const top = V3(-1.5, FY, i ? -1.6 : -0.55), land = V3(-2.25, FLR, i ? -1.45 : -0.65), wallP = V3(0.18, FLR, i ? -1.3 : -0.45);
      if (ts < T_DROP + i * 0.12) { d.position.copy(top); d.rotation.y = -Math.PI / 2 + (i ? -0.4 : 0.3); pp = { ...pp, headNod: 0.4 + Math.sin(ts * 8 + i) * 0.2, headTurn: Math.sin(ts * 3 + i) * 0.3 }; }
      else if (ts < 16.6 + i * 0.12) { const u = seg(ts, T_DROP + i * 0.12, 16.6 + i * 0.12); d.position.set(lerp(top.x, land.x, u), lerp(top.y, land.y, easeIn(u)) + Math.sin(u * Math.PI) * 0.35, lerp(top.z, land.z, u)); d.rotation.y = -Math.PI / 2; pp = { ...pp, pitch: lerp(-0.5, 0.6, u), headNod: -0.3 }; U.legs.forEach((l, k) => (l.rotation.x = k < 2 ? -0.8 : 0.8)); }
      else if (ts < 17.35 + i * 0.1) { const u = smooth(seg(ts, 16.6 + i * 0.12, 17.35 + i * 0.1)); d.position.copy(land).lerp(wallP, u); d.rotation.y = Math.PI / 2; pp = { ...pp, ph: ts * 16, walk: 1, headNod: 0.25 }; }
      else if (ts < T_SNEEZE + i * 0.2) { d.position.copy(wallP); d.rotation.y = Math.PI / 2 + Math.sin(ts * 1.3 + i) * 0.12; const sn = Math.sin(ts * 22 + i * 2); pp = { ...pp, headNod: 0.45 + sn * 0.08, headTurn: Math.sin(ts * 2 + i) * 0.25, ears: 0.1 };
        const bk = T_BARK + i * 0.3; if (ts > bk && ts < bk + 0.5) { const k = Math.sin(seg(ts, bk, bk + 0.5) * Math.PI * 2); pp = { ...pp, headNod: -0.35, jaw: Math.abs(k) * 0.6, ears: -0.4 }; }
        if (ts > T_VIN + 1.4) pp.wag = t * 24; }
      else if (ts < 23.15 + i * 0.2) { d.position.copy(wallP); d.rotation.y = Math.PI / 2; const k = seg(ts, T_SNEEZE + i * 0.2, 23.15 + i * 0.2); const jerk = Math.sin(k * Math.PI); pp = { ...pp, headNod: -0.6 + jerk * 1.1, jaw: jerk * 0.5, blink: true, ears: 0.6, crouch: jerk * 0.5 }; d.position.x -= jerk * 0.1; }
      else { const u = smooth(seg(ts, 23.15 + i * 0.2, 23.55 + i * 0.15)); const back = wallP.clone().lerp(land, u); d.position.copy(back); d.rotation.y = -Math.PI / 2 + Math.sin(ts * 9) * 0.2; pp = { ...pp, ph: ts * 18, walk: 1, headNod: 0.2, headTurn: Math.sin(ts * 7) * 0.4, tailDown: 1, ears: 0.5, wag: 0, blink: Math.sin(ts * 12) > 0 };
        if (ts > 23.5 + i * 0.12) { const k = seg(ts, 23.5 + i * 0.12, 23.8 + i * 0.12); d.position.set(lerp(land.x, top.x, k), lerp(land.y, top.y, smooth(k)) + Math.sin(k * Math.PI) * 0.3, lerp(land.z, top.z, k)); pp.pitch = -0.8; } }
      U.pose(pp); });
  }

  return {
    render(t) {
      const ts = stateT(t); const nt = nightK(ts), fk = fireK(ts), ck = charK(ts);
      const [, cpos] = camAt(t); const underground = cpos[1] < -0.2;
      // ---- sky + lights ----
      skyMat.uniforms.top.value.setHex(0x5aa0e0).lerp(new THREE.Color(0x0c1430), nt); skyMat.uniforms.hor.value.setHex(0xf0e6d0).lerp(new THREE.Color(0x3a2a40), nt); skyMat.uniforms.night.value = nt;
      if (ts > T_FIN) { const dw = Math.sin(Math.PI * seg(ts, T_FIN - 0.1, 47.5)); skyMat.uniforms.hor.value.lerp(new THREE.Color(0xffc8a0), dw * 0.5); }
      scene.fog.color.copy(skyMat.uniforms.hor.value);
      sun.color.setHex(0xfff0d8).lerp(new THREE.Color(0x7a90d0), nt); sun.intensity = lerp(2.5, 0.45, nt); hemi.intensity = lerp(1.0, 0.3, nt); hemi.color.setHex(0xfff4e0).lerp(new THREE.Color(0x4a5a9a), nt); hemi.groundColor.setHex(0x6a7a4a).lerp(new THREE.Color(0x1a1a2a), nt);
      moon.visible = nt > 0.01; moon.material.opacity = nt; scene.environmentIntensity = lerp(0.3, 0.12, nt);
      frontFill.intensity = underground ? 0.55 : 0.1;
      fireL.intensity = fk * (22 + Math.sin(t * 23) * 3 + Math.sin(t * 7.3) * 4) + (ts > 43.6 && ts < 47 ? 4 * (1 - seg(ts, 43.6, 47)) : 0); fireGlow.visible = fk > 0.01; fireGlow.material.opacity = fk * 0.9;
      // ---- hut ----
      const closed = hutClosed(t) && !DBG; HU.front.visible = closed; HU.roofFront.visible = closed && ck < 0.95; HU.roofBack.visible = ck < 0.95;
      const charC = new THREE.Color(0xffffff).lerp(new THREE.Color(0x2a2420), ck); HU.logMat.color.copy(charC); HU.endMat.color.copy(charC); HU.roofMat.color.copy(charC); HU.gableMat.color.copy(charC); HU.gables.forEach((g) => (g.visible = ck < 0.95));
      if (ck > 0.5) { const s = 1 - smooth(seg(ck, 0.85, 1)) * 0.0; HU.roofBack.scale.y = s; }
      // door
      { let a = 0; if (ts > T_DOOR - 0.05 && ts < T_SLAM) a = 1.6 * smooth(seg(ts, T_DOOR - 0.05, T_DOOR + 0.05)) * (1 - easeIn(seg(ts, T_DOOR + 0.07, T_SLAM))); if (ts > T_KICK && ts < T_BUILD) a = 1.9 * easeOutBack(seg(ts, T_KICK, T_KICK + 0.18), 2); if (ts > T_OUT) a = 1.6; if (ts > T_SLAM && ts < T_SLAM + 0.3) a = wobble(ts, T_SLAM, 6, 9) * 0.05; HU.door.rotation.y = -a; }
      // trapdoor + rug
      { let a = 0; const op = (t0, t1, sp = 0.18) => smooth(seg(ts, t0, t0 + sp)) * (1 - easeIn(seg(ts, t1, t1 + 0.12)));
        a = Math.max(op(T_HATCH, T_HSHUT - 0.1, 0.15), op(T_OPEN, 99, 0.2) * (ts < T_BUILD ? 1 : 0), op(T_PEEK, 15.15), ts > 15.5 ? op(15.5, 99) : 0); if (ts > T_HSHUT - 0.02 && ts < T_HSHUT + 0.3) a += wobble(ts, T_HSHUT, 7, 9) * 0.05; trap.rotation.z = a * 1.75; }
      rug.visible = ts < T_RUG + 0.3 || (ts > T_BUILD && ts < T_PEEK); if (ts > T_RUG && ts < T_BUILD) { const u = seg(ts, T_RUG, T_RUG + 0.3); rug.position.set(-2.25 + u * 1.0, FY + 0.012 + Math.sin(u * Math.PI) * 0.5, -1.05 + u * 0.6); rug.rotation.set(0, 0, -u * 1.3); } else { rug.position.set(-2.25, FY + 0.012, -1.05); rug.rotation.set(0, 0, 0); }
      // ---- slab + posts (the trap) ----
      { const u = easeIn(seg(ts, T_FALL, T_IMP)); slab.position.y = -SLAB.drop * u + (ts > T_IMP && ts < T_IMP + 0.4 ? wobble(ts, T_IMP, 5, 12) * 0.03 : 0); slab.visible = true;
        posts.forEach((p, i) => { const k = easeIn(seg(ts, 29.32 + i * 0.05, T_FALL + 0.05)); p.rotation.z = -k * 1.45; p.visible = ts > 9.05 + i * 0.25 || ts < 0; const s = easeOutBack(seg(ts, 9.05 + i * 0.25, 9.35 + i * 0.25), 2); if (ts < 9.7) p.scale.set(1, Math.max(0.01, s), 1); else p.scale.set(1, 1, 1); });
        rope.visible = ts > 9.6; const tug = ts > T_PULL && ts < T_FALL ? Math.sin(seg(ts, T_PULL, T_FALL) * Math.PI) * 0.03 : 0; rope.position.y = tug; }
      // ---- underground build ----
      for (const F of dfill) { const k = smooth(seg(ts, F.t0, F.t1)); F.m.visible = k < 0.999; if (F.dir === 'x+' || F.dir === 'x-') F.m.scale.x = Math.max(0.001, 1 - k); else F.m.scale.y = Math.max(0.001, 1 - k); }
      chWall.visible = ts > 12.3; pipe.visible = ts > 12.45; for (const P of pops) { const k = easeOutBack(seg(ts, P.t0, P.t0 + 0.35), 2.2); P.obj.visible = k > 0.001 && (ts < T_IMP - 0.02 || !barrels.includes(P.obj) && P.obj !== ram); P.obj.scale.copy(P.s).multiplyScalar(Math.max(0.001, k)); }
      sacks.forEach((s) => (s.visible = ts < T_BUILD)); scratches.visible = ts > 13.1 && ts < T_IMP;
      { const dm = ramDmg(ts); const shake = RAMHITS.reduce((a, h) => a + (ts > h && ts < h + 0.4 ? wobble(ts, h, 9, 9) : 0), 0) + (ts > T_IMP && ts < T_IMP + 0.5 ? wobble(ts, T_IMP, 8, 8) * 1.5 : 0);
        let n = 0; for (const s of STONES) { const bt = T_WALL + s.row * 0.07; const k = easeOutBack(seg(ts, bt, bt + 0.2), 2); const mid = Math.exp(-((s.p.y + 1.9) ** 2) / 0.35) * Math.exp(-((s.p.z + 0.85) ** 2) / 0.5);
          const off = dm * 0.018 * mid * (0.6 + s.seed) + shake * 0.02 * mid; m4.compose(V3(s.p.x + off, s.p.y + (s.seed - 0.5) * dm * 0.008 * mid, s.p.z), qq.setFromEuler(new THREE.Euler(s.rot + dm * 0.03 * mid * (s.seed - 0.5), 0, s.rot * 0.5 + dm * 0.04 * mid * (s.seed - 0.5))), V3(s.s.x * k, s.s.y * k, s.s.z * k)); stoneWall.setMatrixAt(n++, m4); }
        stoneWall.instanceMatrix.needsUpdate = true; stoneWall.visible = ts > T_WALL; }
      // ram
      if (ramState.on || (ts > T_RAM && ts < T_IMP)) { ram.visible = true; const sw = ramSwing(ts); ram.position.set(-0.2 + sw * 0.5, FLR + 0.92, -0.86); ram.rotation.set(0, 0, 0); ram.scale.setScalar(1); }
      // oak door: open (into the tunnel) → shut; hides
      { const k = smooth(seg(ts, T_SHUT, T_SHUT + 0.5)); door.rotation.y = lerp(Math.PI, -Math.PI / 2, ts < T_SHUT ? 0 : easeOutBack(seg(ts, T_SHUT, T_SHUT + 0.5), 1.2)); door.userData.hides.forEach((h, i) => { const s = easeOutBack(seg(ts, T_HIDE + i * 0.42, T_HIDE + i * 0.42 + 0.25), 2.5); h.visible = s > 0.01; h.scale.setScalar(Math.max(0.01, s)); }); }
      // lever
      lever.userData.arm.rotation.z = ts < T_PULL ? 0.5 : lerp(0.5, -0.65, easeOutBack(seg(ts, T_PULL - 0.05, T_PULL + 0.25), 1.5));
      // tree x-ray
      { const xr = smooth(seg(ts, 42.0, 42.5)) * (1 - smooth(seg(ts, 43.9, 44.2))); const tr = xr > 0.01; if (TU.trunk.transparent !== tr) { TU.trunk.transparent = tr; TU.trunk.needsUpdate = true; } TU.trunk.opacity = 1 - xr * 0.62; TU.trunk.depthWrite = xr < 0.5; }
      // fire flames
      fireG.visible = fk > 0.01; flames.forEach((F, i) => { const k = smooth(seg(ts, F.t0, F.t0 + 0.6)) * fk; F.g.visible = k > 0.02; const fl = 0.8 + 0.25 * Math.sin(t * (13 + i % 5) + i) * Math.sin(t * (6.3 + i % 3)); F.g.scale.set(F.s * k, F.s * k * fl, F.s * k); F.g.rotation.z = Math.sin(t * 5 + i) * 0.1; });
      // candle
      candleGlow.visible = candle.visible; if (candle.visible) { candle.getWorldPosition(tmp); candleGlow.position.copy(tmp).add(V3(0, 0.2, 0.05)); candleGlow.material.opacity = 0.55 + Math.sin(t * 9) * 0.08; candle.userData.flame.scale.y = 1 + Math.sin(t * 17) * 0.15; }
      // ---- characters ----
      heroUpdate(t, ts); warriors(t, ts); dogsUpdate(t, ts);
      torches.forEach((tc, i) => tc.userData.update(t, i));
      // lights following the action
      { let lp = null, li = 0; if (ts > T_KICK && ts < T_BUILD) { WR[1].group.updateMatrixWorld(true); lp = torches[0].localToWorld(V3(0, 0.6, 0)); li = 3.5; if (ts > T_OPEN) { lp.set(-2.0, -0.4, -1.0); li = 4 * smooth(seg(ts, T_OPEN, T_OPEN + 0.2)); } }
        else if (ts > T_PEEK && ts < 15.3) { lp = V3(-1.9, -0.3, -1.0); li = 2.5; } else if (ts > T_DOWN && ts < T_RAM) { WR[1].group.updateMatrixWorld(true); lp = torches[0].localToWorld(V3(0, 0.6, 0)); li = 4; }
        torchL.intensity = lp ? li * (0.9 + Math.sin(t * 21) * 0.1) : 0; if (lp) torchL.position.copy(lp); }
      cellarL.intensity = underground ? (ts < T_BUILD ? 1.2 : 1.8) : 0.3; chamberL.intensity = ts > T_FURN + 0.4 ? 2.2 + Math.sin(t * 9) * 0.15 : 0;
      // flying torches → roof
      flyTorch.forEach((ft, i) => { const th = T_THROW + i * 0.12; ft.visible = ts > th && ts < th + 0.55; if (!ft.visible) return; const u = seg(ts, th, th + 0.55); const a = i ? V3(-4.5, 1.7, -0.5) : V3(-5.2, 1.7, 0.7), b = i ? V3(-0.4, 3.3, -1.0) : V3(-1.8, 3.1, -0.4); ft.position.set(lerp(a.x, b.x, u), lerp(a.y, b.y, u) + Math.sin(u * Math.PI) * 1.4, lerp(a.z, b.z, u)); ft.rotation.set(0, 0, -u * 9); ft.userData.update(t, i + 5); });
      // arrows
      arrows.forEach((a, i) => { const A = ARW[i]; a.visible = ts > A.t0 && ts < (i ? T_IN : 1.3); if (!a.visible) return; const u = seg(ts, A.t0, A.t1); const from = A.tip.clone().add(V3(-9, 0.5, i ? 0.6 : 1.2)); const p = from.clone().lerp(A.tip, u); a.position.copy(p).add(from.clone().sub(A.tip).normalize().multiplyScalar(0.38)); a.lookAt(a.position.clone().add(A.tip.clone().sub(from))); if (u >= 1) a.rotateY(wobble(ts, A.t1, 14, 7) * 0.1); });
      // ---- puffs: dust, smoke, sneeze, breath ----
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        // hero lands
        if (ts > T_LAND - 0.02 && ts < T_LAND + 0.6) { const u = seg(ts, T_LAND - 0.02, T_LAND + 0.6); for (let i = 0; i < 8; i++) { const a = i * 0.8; put(V3(-2.25 + Math.cos(a) * u * 0.6, FLR + 0.1 + u * 0.2, -1.05 + Math.sin(a) * u * 0.3), 0.2 + u * 0.5, 0xc8a880, 0.7 * (1 - u)); } }
        // ceiling dust when warriors walk / knock
        for (const tk of [3.2, 3.6, 4.0, 4.6, 5.1, ...T_KN]) if (ts > tk && ts < tk + 0.9) { const u = seg(ts, tk, tk + 0.9); for (let i = 0; i < 3; i++) put(V3(-1.3 + (hash(tk * 7 + i) - 0.5) * 1.2, -0.66 - u * 0.9, -0.6 - hash(i + tk) * 0.8), 0.08 + u * 0.12, 0xb8a080, 0.6 * (1 - u)); }
        // digging dust
        if (ts > T_REAL && ts < 12.45) for (let i = 0; i < 5; i++) { const u = ((ts * 1.7) + i / 5) % 1; put(V3(lerp(0.95, 3.8, seg(ts, T_REAL, 12.4)) + 0.4 + u * 0.3, FLR + 0.3 + u * 0.6, -0.5), 0.25 + u * 0.5, 0xb89a70, 0.6 * (1 - u)); }
        // barrels/stones pop puffs
        barrels.forEach((b, i) => { const t0 = T_BAR + i * 0.15; const u = seg(ts, t0, t0 + 0.5); if (u > 0 && u < 1) put(b.position.clone().add(V3(0, 0.3, 0.3)), 0.4 + u * 0.6, 0xffffff, 0.7 * (1 - u)); });
        // ram hits
        for (const h of RAMHITS) if (ts > h && ts < h + 0.8) { const u = seg(ts, h, h + 0.8); for (let i = 0; i < 5; i++) { const a = i * 1.3; put(V3(WALL.x0 - 0.05 - u * 0.4 * hash(i), -1.85 + Math.sin(a) * u * 0.4, -0.86 + Math.cos(a) * u * 0.5), 0.2 + u * 0.5, 0xc0b090, 0.75 * (1 - u)); } }
        // collapse cloud
        if (ts > T_IMP - 0.05 && ts < 31.9) { const u = seg(ts, T_IMP - 0.05, 31.9); for (let i = 0; i < 22; i++) { const a = i * 2.39; put(V3(lerp(SLAB.x0, SLAB.x1, hash(i)) + Math.cos(a) * u * 0.8, FLR + 0.4 + hash(i * 3) * 1.4 * (0.4 + u), -0.3 - hash(i + 5) * 1.6), 0.6 + u * 1.2, 0xbfa888, 0.95 * (1 - u * u)); } }
        // dogs sneeze
        dogs.forEach((d, i) => { const t0 = T_SNEEZE + i * 0.2; if (ts > t0 && ts < t0 + 0.6) { const u = seg(ts, t0, t0 + 0.6); d.userData.head.getWorldPosition(tmp); for (let k = 0; k < 4; k++) put(tmp.clone().add(V3(0.2 + u * 0.4, (hash(k) - 0.5) * 0.2, (hash(k + 3) - 0.5) * 0.3)), 0.1 + u * 0.25, 0xffffff, 0.8 * (1 - u)); } });
        // vinegar fumes through the wall
        if (ts > 20.6 && ts < 23.6) for (let i = 0; i < 6; i++) { const u = ((ts - 20.6) * 0.8 + i / 6) % 1; put(V3(lerp(1.15, 0.3, u), FLR + 0.15 + u * 0.5 + Math.sin(u * 6 + i) * 0.05, -0.55 - (i % 3) * 0.3), 0.15 + u * 0.3, 0xd8f08a, 0.5 * Math.sin(u * Math.PI) * smooth(seg(ts, 20.6, 21.2))); }
        // fire smoke
        if (fk > 0.02 || (ts > 43.5 && ts < DURATION)) { const sk = Math.max(fk, ts > 43.5 ? 0.35 * (1 - seg(ts, 46, 51)) : 0); for (let i = 0; i < 22; i++) { const u = ((t * 0.28) + i / 22) % 1; put(V3(-0.7 + (hash(i) - 0.5) * 3.5 + u * 1.5, HUT.ridge - 0.3 + u * 6, -1.3 + (hash(i * 2) - 0.5) * 1.5), (0.8 + u * 2.5) * (0.5 + sk * 0.5), ts > 43.5 ? 0x6a6a6a : 0x2a2624, 0.85 * sk * Math.sin(Math.min(u * 3, 1) * Math.PI / 2) * (1 - u)); } }
        // smoke flowing down to the bunker
        if (ts > T_SMOKE - 0.1 && ts < T_FIN) { const shut = ts > T_SHUT + 0.3; const path = [V3(-0.6, 0.4, -1.0), V3(-0.4, -1.6, -1.0), V3(0.45, -2.1, -0.8), V3(1.5, -2.2, -0.6), V3(2.3, -2.1, -0.6), V3(3.2, -1.9, -0.6)]; const span = shut ? 4.0 : 5.0;
          for (let i = 0; i < 24; i++) { const u = (((ts - T_SMOKE) * 0.45 + i / 24) % 1 + 1) % 1; const d = u * span; const j = Math.max(0, Math.min(Math.floor(d), path.length - 2)); const p = path[j].clone().lerp(path[j + 1], d - j); const grow = smooth(seg(ts, T_SMOKE, T_SMOKE + 1.0 + i * 0.05)); if (u > grow) continue;
            put(p.add(V3((hash(i) - 0.5) * 0.3, (hash(i + 2) - 0.5) * 0.3, (hash(i + 4) - 0.5) * 0.4)), 0.4 + hash(i * 5) * 0.4, 0x3a3634, 0.7 * (shut && d > 3.6 ? 0 : 1)); } }
        // breath at the pipe
        if (ts > 40.85 && ts < T_FIN) { const br = Math.sin((ts - 40.85) * 3.4); if (br < 0) for (let k = 0; k < 2; k++) { const u = ((ts * 1.1) + k / 2) % 1; put(MOUTH.clone().add(V3(-0.2 - u * 0.15, u * 0.15, 0.05)), 0.05 + u * 0.12, 0xffffff, 0.4 * (1 - u)); } }
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      // ---- chunks: dirt clods, falling earth, splinters ----
      { let n = 0; const setC = (p, r, s, col = 0x8a6440) => { if (n >= 90) return; m4.compose(p, qq.setFromEuler(new THREE.Euler(r, r * 1.3, 0)), V3(s, s, s)); chunks.setMatrixAt(n, m4); chunks.setColorAt(n, new THREE.Color(col)); n++; };
        if (ts > T_REAL && ts < 12.45) { hero.group.updateMatrixWorld(true); shovel.children[1].getWorldPosition(tmp); for (let i = 0; i < 20; i++) { const u = (ts * 2.4 + hash(i)) % 1; setC(V3(tmp.x - u * (0.4 + hash(i * 3)), Math.max(FLR + 0.04, tmp.y + 1.2 * u * (0.5 + hash(i * 5)) - 4.9 * u * u), Math.min(-0.1, tmp.z + (hash(i * 7) - 0.5) * 0.5 * u)), i + ts * 3, 0.9); } }
        if (ts > T_FALL && ts < T_IMP + 0.9) { for (let i = 0; i < 40; i++) { const t0 = T_FALL + hash(i) * 0.3; const u = clamp(ts - t0, 0, 1.2); const x = lerp(SLAB.x0, SLAB.x1, hash(i * 3)); const y0 = -0.62; const y = Math.max(FLR + 0.05 + (ts > T_IMP ? 0.6 : 0) * hash(i * 9), y0 - 4.9 * u * u * 1.4); setC(V3(x + (ts > T_IMP ? (hash(i * 5) - 0.5) * (ts - T_IMP) * 1.5 : 0), y, -0.1 - hash(i * 7) * 1.5), i + u * 5, 1.2 + hash(i) * 1.2); } }
        for (const h of RAMHITS) if (ts > h && ts < h + 0.7) { const u = seg(ts, h, h + 0.7); for (let i = 0; i < 6; i++) setC(V3(WALL.x0 - u * (0.3 + hash(i + h) * 0.5), Math.max(FLR + 0.03, -1.85 + u * 0.6 - 3.2 * u * u), -0.86 + (hash(i * 2 + h) - 0.5) * 0.6), i + u * 9, 0.6, 0xa8a090); }
        chunks.count = n; chunks.instanceMatrix.needsUpdate = true; if (chunks.instanceColor) chunks.instanceColor.needsUpdate = true; chunks.visible = n > 0; }
      // ---- drops: vinegar stream, wet hides drip ----
      { let n = 0; const setD = (p, s, col) => { if (n >= 90) return; m4.compose(p, qq.identity(), V3(s, s * 1.4, s)); drops.setMatrixAt(n, m4); drops.setColorAt(n, new THREE.Color(col)); n++; };
        if (ts > T_VIN + 0.1 && ts < T_TOB - 0.15) { hero.group.updateMatrixWorld(true); const lip = bottle.localToWorld(V3(0, 0.1, 0)); for (let i = 0; i < 30; i++) { const u = ((ts - T_VIN) * 2.2 + i / 30) % 1; setD(V3(lip.x - u * 0.12, lerp(lip.y, FLR + 0.02, u * u), lip.z + Math.sin(i) * 0.01), 0.9, 0xc8e070); } }
        if (ts > T_HIDE + 0.3 && ts < T_FIN) { door.updateMatrixWorld(true); for (let i = 0; i < 14; i++) { const u = ((ts * 0.9) + hash(i)) % 1; const lp = door.localToWorld(V3(0.15 + hash(i * 3) * 0.85, 0.25 + hash(i * 5) * 0.4, -0.07)); setD(V3(lp.x + 0.03, lp.y - u * (lp.y - FLR), lp.z), 0.7, 0x8ac8ff); } }
        drops.count = n; drops.instanceMatrix.needsUpdate = true; if (drops.instanceColor) drops.instanceColor.needsUpdate = true; drops.visible = n > 0; }
      puddle.visible = ts > T_VIN + 0.2 && ts < T_IMP; puddle.scale.set(0.3 + 0.7 * smooth(seg(ts, T_VIN + 0.2, T_TOB)), 0.6 * (0.3 + 0.7 * smooth(seg(ts, T_VIN + 0.2, T_TOB))), 1);
      { let n = 0; if (ts > T_TOB && ts < T_IMP) { const k = seg(ts, T_TOB, 22.65); for (let i = 0; i < 220; i++) { if (TOBP[i][2] > k) continue; m4.compose(V3(TOBP[i][0], FLR + 0.012, TOBP[i][1] * 0.6 - 0.25), qq.setFromEuler(new THREE.Euler(i, i * 2, 0)), V3(1, 0.5, 1)); tobacco.setMatrixAt(n++, m4); }
          // falling stream from the pouch
          if (ts < 22.65) { hero.group.updateMatrixWorld(true); const lip = pouch.localToWorld(V3(0, -0.1, 0)); for (let i = 0; i < 12; i++) { const u = ((ts * 3) + i / 12) % 1; m4.compose(V3(lip.x + (hash(i) - 0.5) * 0.06, lerp(lip.y, FLR, u), lip.z + (hash(i * 2) - 0.5) * 0.06), qq.identity(), V3(1, 1, 1)); tobacco.setMatrixAt(n++, m4); } } }
        tobacco.count = n; tobacco.instanceMatrix.needsUpdate = true; tobacco.visible = n > 0; }
      // embers
      { let n = 0; if (fk > 0.05) for (let i = 0; i < 60; i++) { const u = (t * 0.5 + hash(i * 1.7)) % 1; m4.makeTranslation(-0.7 + (hash(i) - 0.5) * 5 + Math.sin(t * 2 + i) * 0.3, HUT.H + u * 5, -1.3 + (hash(i * 3) - 0.5) * 2); tmp.setScalar(1 - u); m4.scale(tmp); embers.setMatrixAt(n++, m4); } embers.count = n; embers.instanceMatrix.needsUpdate = true; embers.visible = n > 0; }
      // ---- grade ----
      grade.uniforms.time.value = t;
      grade.uniforms.tint.value.set(1 + fk * 0.08 * (underground ? 0 : 1) - nt * 0.05, 1 - nt * 0.03, 1 + nt * 0.1 - fk * 0.06);
      grade.uniforms.sat.value = 1.12; grade.uniforms.vignette.value = 0.3;
      const fl = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(ts - tt) / w) * a;
      grade.uniforms.flash.value = fl(T_SLAM + 0.02, 0.08, 0.3) + fl(T_BUILD, 0.12, 0.6) + fl(T_IMP + 0.02, 0.1, 0.35) + fl(T_THROW + 0.6, 0.12, 0.25) + fl(T_FIN + 0.1, 0.12, 0.3);
      grade.uniforms.flashCol.value.set(1, 1, 1);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = 0.004 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.07 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008 + (t < T_DOOR ? Math.sin(t * 15) * 0.02 : 0)); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (ts > T_SLAM && ts < T_SLAM + 0.4 ? wobble(ts, T_SLAM, 9, 8) * 0.04 : 0) + (ts > T_KICK && ts < T_KICK + 0.4 ? wobble(ts, T_KICK, 9, 8) * 0.04 : 0) + RAMHITS.reduce((s, h) => s + (ts > h && ts < h + 0.35 ? wobble(ts, h, 10, 9) * 0.035 : 0), 0) + (ts > T_IMP && ts < T_IMP + 0.8 ? wobble(ts, T_IMP, 8, 5) * 0.09 : 0) + (ts > T_SHUT + 0.45 && ts < T_SHUT + 0.8 ? wobble(ts, T_SHUT + 0.45, 9, 9) * 0.03 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3) vel.set(0, 0); if (t < T_DOOR) vel.multiplyScalar(0.3);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      if (QS.get('noshadow')) sun.castShadow = false; if (QS.get('nobloom')) bloom.enabled = false;
      composer.render();
      hud.draw(t, cam, { ts, hero, WR, dogs, door, tree, pipeAt, stoneWall, trap, ramDmg: ramDmg(ts), underground });
    },
  };
}
