// «Убежище в колодце» — cutaway story, plasticine kids, 9:16, 30 fps. Times = voice-over times (audio/well_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import * as TX from '../tex.js';
import { WellHUD } from './well_hud.js';
import { makeHouse, makeFence, makeTree } from './bus_models.js';
import { V3, sm, metal, RB, box, cyl, shadowAll, WELL, makeWell, makeCampfire, makeSofa, makeRug, makeLamp, makeBulb, makeToilet, makeTable, makeShelf, makePoster, makeLadder, makeBed, makePlant, makeWateringCan, makeBush, woodTex } from './well_models.js';

export const DURATION = 45.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time

// ---------- layout (section face z = 0, everything underground is 1.4 deep) ----------
const WZ = -0.7, DZ = -1.4, KS = 0.72;     // shaft centre z, room depth, kid scale
const RG = {                                // [x0, x1, y0, y1]
  SH: [-0.65, 0.65, -5.15, 0], N1: [0.65, 2.45, -5.0, -3.3], CN: [1.85, 2.45, -7.2, -5.0], R2: [1.7, 4.3, -7.2, -5.4],
  T: [-2.3, -0.65, -5.0, -3.3], CO: [-0.7, 1.7, -7.2, -5.6], L: [-4.3, -0.7, -7.2, -5.4], HO: [0.35, 0.95, -7.8, -7.2], G: [-3.4, 3.4, -9.8, -7.8],
};
// dig schedule: region, t0, t1, direction
const DIG = [['N1', 6.12, 7.2, '+x'], ['CN', 19.08, 19.5, '-y'], ['R2', 19.5, 20.4, '+x'], ['T', 29.25, 29.8, '-x'], ['CO', 29.35, 29.95, '-x'], ['L', 29.9, 30.7, '-x'], ['HO', 30.55, 30.8, '-y'], ['G', 30.7, 31.4, '+x']];
const FIRE_A = V3(1.85, -5.0, WZ), FIRE_B = V3(3.8, -7.2, WZ);
const CHIM = [[3.8, -5.42], [3.8, -4.8], [2.85, -4.2], [2.85, -3.4], [3.75, -2.8], [3.75, -2.1], [2.85, -1.5], [2.85, -0.9], [3.6, -0.4], [3.6, 0.42]];
const MOMHOUSE = V3(8.6, 0, -7.6);

// ---------- key times ----------
const T_LAND = 1.343, T_TEASE = 2.46, T_TEASE1 = 3.72, T_LOOK = 4.86, T_SEE = 5.34, T_DIG = 6.08, T_NOTICE = 7.32, T_COLD = 8.48, T_FREEZE = 10.02,
  T_MAKE = 11.3, T_FIRE = 12.56, T_WARM = 13.06, T_WARN = 13.82, T_SMOKE = 15.66, T_ATTR = 17.42, T_DIG2 = 19.04, T_FIRE2 = 20.45, T_CHIM0 = 22.3, T_CHIM1 = 24.4,
  T_COOL = 24.82, T_INVIS = 25.98, T_BORED = 27.44, T_ROOMS = 29.1, T_WC = 31.08, T_LIV = 31.54, T_GARD = 32.16, T_FOOD = 33.06, T_WIN = 34.16, T_SEARCH = 35.54,
  T_MOM = 36.98, T_HOME = 37.86, T_DAY = 38.82, T_WORRY = 40.42, T_LOSE = 41.64;
// story state: the teaser (2.46–3.72) shows the finished underground home
const stateT = (t) => (DBT ? DBT : t >= T_TEASE && t < T_TEASE1 ? 34.6 + (t - T_TEASE) * 0.5 : t);
const heroFallY = (t) => Math.max(-5.15, 0.95 + 2.0 * t - 4.9 * t * t);

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.022 }, sat: { value: 1.1 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, vec3(0.92,0.95,1.0), flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [1.5, [1.0, -3.9, 3.1], [0.0, -4.6, WZ], 52],
  [1.72, [-2.6, 1.45, 2.4], [-4.7, 1.05, -3.4], 42, 'whip'],
  [2.4, [-2.85, 1.45, 2.1], [-4.7, 1.05, -3.4], 42],
  [2.62, [-2.2, -6.1, 2.4], [-2.6, -6.45, WZ], 44, 'whip'],
  [2.75, [-2.2, -6.1, 2.3], [-2.6, -6.45, WZ], 44],
  [3.6, [0.0, -4.0, 17.0], [0.0, -4.1, WZ], 52],
  [3.82, [2.6, 2.0, 5.0], [-0.5, 0.85, -0.9], 46, 'whip'],
  [4.85, [2.3, 1.95, 4.5], [-0.5, 0.85, -0.9], 46],
  [5.05, [0.42, -4.95, -0.2], [-0.08, 0.6, -0.8], 64, 'whip'],
  [6.0, [0.4, -4.85, -0.22], [-0.08, 0.6, -0.8], 62],
  [6.22, [1.1, -3.9, 4.0], [1.1, -4.3, WZ], 46, 'whip'],
  [7.25, [1.3, -3.9, 3.7], [1.3, -4.3, WZ], 46],
  [7.45, [0.02, 1.7, -0.45], [0.0, -5.0, -0.85], 56, 'whip'],
  [8.42, [0.02, 1.65, -0.5], [0.0, -5.0, -0.85], 56],
  [8.62, [1.35, -3.95, 3.5], [1.4, -4.45, WZ], 42, 'whip'],
  [11.2, [1.45, -4.1, 2.7], [1.45, -4.5, WZ], 40],
  [11.6, [1.6, -4.25, 2.6], [1.6, -4.6, WZ], 40],
  [13.0, [1.55, -4.2, 2.8], [1.6, -4.6, WZ], 40],
  [13.8, [1.3, -3.95, 3.4], [1.4, -4.5, WZ], 42],
  [15.6, [1.2, -3.95, 3.6], [1.35, -4.5, WZ], 42],
  [16.5, [0.6, -2.6, 4.8], [0.3, -2.6, WZ], 46],
  [17.35, [0.4, 0.7, 6.2], [0.0, 1.1, WZ], 48],
  [17.55, [0.6, 1.9, 5.8], [-0.9, 1.4, -1.0], 50, 'whip'],
  [18.95, [0.7, 1.9, 5.4], [-0.8, 1.4, -1.0], 50],
  [19.15, [2.7, -5.2, 5.2], [2.6, -5.9, WZ], 48, 'whip'],
  [20.4, [2.9, -5.3, 5.0], [2.8, -6.0, WZ], 48],
  [20.6, [1.6, -3.3, 9.6], [1.7, -4.5, WZ], 50],
  [22.0, [1.6, -3.3, 9.3], [1.7, -4.5, WZ], 50],
  [22.4, [3.2, -5.4, 4.6], [3.4, -5.3, -0.5], 46],
  [24.4, [3.1, -1.4, 5.6], [3.3, -1.7, -0.5], 48],
  [24.75, [2.1, -2.5, 10.6], [2.1, -2.9, WZ], 50],
  [25.85, [2.1, -2.5, 10.1], [2.1, -2.9, WZ], 50],
  [26.05, [5.3, 1.25, 3.3], [2.4, 0.75, -0.9], 48, 'whip'],
  [27.3, [5.1, 1.25, 3.0], [2.4, 0.75, -0.9], 48],
  [27.52, [2.9, -6.35, 3.7], [3.0, -6.8, WZ], 42, 'whip'],
  [29.05, [2.85, -6.35, 3.45], [3.0, -6.8, WZ], 42],
  [29.85, [0.0, -4.3, 18.0], [0.0, -4.35, WZ], 50],
  [33.0, [0.0, -4.5, 16.6], [0.0, -4.5, WZ], 50],
  [33.2, [-1.4, -8.8, 4.4], [-1.6, -9.05, WZ], 44, 'whip'],
  [34.1, [-1.45, -8.8, 4.1], [-1.6, -9.05, WZ], 44],
  [34.3, [-2.3, -6.0, 3.4], [-2.6, -6.45, WZ], 44, 'whip'],
  [35.45, [-2.3, -6.0, 2.95], [-2.6, -6.45, WZ], 44],
  [35.65, [-0.4, 2.2, 7.2], [-1.5, 0.9, -1.4], 48, 'whip'],
  [36.9, [-0.2, 2.2, 6.7], [-1.4, 0.9, -1.4], 48],
  [37.1, [2.8, 1.9, 5.4], [1.6, 1.1, -2.0], 46, 'whip'],
  [37.85, [2.6, 1.9, 5.0], [1.2, 1.1, -2.0], 46],
  [38.0, [0.3, 0.9, 2.6], [0.1, 1.8, -1.8], 46, 'whip'],
  [38.38, [0.3, 0.9, 2.45], [0.1, 1.8, -1.8], 46],
  [38.5, [-2.3, -6.1, 3.9], [-2.6, -6.35, WZ], 44, 'whip'],
  [38.85, [-2.3, -6.1, 3.75], [-2.6, -6.35, WZ], 44],
  [39.0, [0.9, -3.9, 4.0], [0.1, -4.1, WZ], 48, 'whip'],
  [40.3, [1.1, 1.3, 4.6], [0.3, 0.9, WZ], 48],
  [40.55, [1.9, 1.5, 4.7], [1.4, 1.25, -0.1], 44],
  [41.6, [1.9, 1.5, 4.5], [1.4, 1.25, -0.1], 44],
  [41.85, [0.5, 2.2, 7.4], [0.4, 0.85, -0.8], 50, 'whip'],
  [42.9, [0.7, 2.2, 7.8], [0.6, 0.85, -0.8], 50],
  [45.0, [0.9, -2.4, 18.5], [0.9, -3.2, WZ], 52],
];
function camHook(t) { // jump + fall down the well, camera dives with the hero
  const hy = heroFallY(t); const k = smooth(seg(t, 0.15, 0.55)); const ty = lerp(1.85, Math.max(hy + 0.55, -4.6), k);
  return [t, [lerp(1.5, 1.0, smooth(seg(t, 0.2, 1.3))), Math.max(lerp(0.75, ty + 0.75, k), -3.9), lerp(3.2, 3.1, k)], [0.0, ty, WZ + 0.3 * (1 - k)], lerp(50, 52, k)];
}
function camAt(t) {
  if (t < CK[0][0]) { const h = camHook(Math.min(t, T_LAND)); return h; }
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k), b[4] === 'whip']; } }
  return CK[CK.length - 1];
}
// first key continues from the end of the hook fall
{ const h = camHook(T_LAND); CK[0][1] = h[1].slice(); CK[0][2] = h[2].slice(); CK[0][3] = h[3]; }

export async function init(renderer, W, H, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfdde8, 45, 200);
  const cam = new THREE.PerspectiveCamera(44, W / H, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- textures / materials ----------
  const tSoil = TX.soil(7), tGrass = TX.grass(8);
  const texM = (t, extra = {}) => { const m = new THREE.MeshStandardMaterial({ map: t.map, roughness: 0.85, ...extra }); if (t.bump) { m.bumpMap = t.bump; m.bumpScale = extra.bumpScale ?? 1.2; } return m; };
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const grassM = texM(tGrass);
  const stoneT = TX.brick(31, [128, 122, 112]); const stoneM = new THREE.MeshStandardMaterial({ map: stoneT.map, bumpMap: stoneT.bump, bumpScale: 2, roughness: 0.9, color: 0xc8c4bc });
  const depthCol = (x, y) => new THREE.Color().lerpColors(new THREE.Color(0xf0d0b0), new THREE.Color(0x7a4e32), clamp(-y / 10));
  const UVR = (x, y, z, nx, ny, sc) => (Math.abs(ny) > 0.5 ? [x / sc, z / sc] : Math.abs(nx) > 0.5 ? [z / sc, y / sc] : [x / sc, y / sc]);
  function worldBox(x0, x1, y0, y1, z0, z1, mat, scale = 2, colorFn = null) {
    const g = new THREE.BoxGeometry(1, 1, 1); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true;
    const p = g.attributes.position, n = g.attributes.normal; const side = []; for (let i = 0; i < p.count; i++) side.push([p.getX(i) > 0, p.getY(i) > 0, p.getZ(i) > 0]);
    if (colorFn) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3));
    m.userData.set = (a0, a1, b0, b1, c0, c1) => { const ok = a1 - a0 > 0.003 && b1 - b0 > 0.003 && c1 - c0 > 0.003; m.visible = ok; if (!ok) return;
      const uv = g.attributes.uv, col = g.attributes.color;
      for (let i = 0; i < p.count; i++) { const x = side[i][0] ? a1 : a0, y = side[i][1] ? b1 : b0, z = side[i][2] ? c1 : c0; p.setXYZ(i, x, y, z); const [u, v] = UVR(x, y, z, n.getX(i), n.getY(i), scale); uv.setXY(i, u, v);
        if (col) { const c = colorFn(x, y, z); col.setXYZ(i, c.r, c.g, c.b); } }
      p.needsUpdate = true; uv.needsUpdate = true; if (col) col.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox(); };
    m.userData.set(x0, x1, y0, y1, z0, z1); return m;
  }
  // rectangles of [X0,X1]x[Y0,Y1] minus holes
  function minusHoles(X0, X1, Y0, Y1, holes) {
    const xs = [...new Set([X0, X1, ...holes.flatMap((h) => [h[0], h[1]]).filter((x) => x > X0 && x < X1)])].sort((a, b) => a - b); const out = [];
    for (let i = 0; i < xs.length - 1; i++) { const xa = xs[i], xb = xs[i + 1]; const cov = holes.filter((h) => h[0] <= xa + 1e-6 && h[1] >= xb - 1e-6).map((h) => [Math.max(Y0, h[2]), Math.min(Y1, h[3])]).sort((a, b) => a[0] - b[0]);
      let y = Y0; for (const [a, b] of cov) { if (a > y + 1e-6) out.push([xa, xb, y, a]); y = Math.max(y, b); } if (y < Y1 - 1e-6) out.push([xa, xb, y, Y1]); }
    return out;
  }

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5a9ee0) }, hor: { value: new THREE.Color(0xdbe8f0) }, time: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float time; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0 + vec2(time*0.02, 0.0); float cl = fbm(q); c = mix(c, mix(vec3(1.0), hor*1.1, 0.25), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.55); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x7a6040, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); sun.position.set(-10, 18, 14); sun.target.position.set(0, -1, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); fill.position.set(6, 3, 20); scene.add(fill);
  const ugFill = new THREE.PointLight(0xdfe8ff, 0, 30, 1.0); scene.add(ugFill);
  const fireLA = new THREE.PointLight(0xff9a40, 0, 5, 1.3), fireLB = new THREE.PointLight(0xff9a40, 0, 5.5, 1.3), glowL = new THREE.PointLight(0xffa050, 0, 5, 1.2); scene.add(fireLA, fireLB, glowL);
  const lampL = new THREE.PointLight(0xffc880, 0, 5, 1.3), wcL = new THREE.PointLight(0xfff0c0, 0, 3, 1.3), growL = new THREE.PointLight(0xffe8d0, 0, 6, 1.2); scene.add(lampL, wcL, growL);
  lampL.position.set(-3.7, -5.95, -0.5); wcL.position.set(-1.5, -3.85, -0.5); growL.position.set(0, -8.1, -0.4);

  // ---------- ground with the shaft and the rooms ----------
  const G = new THREE.Group(); scene.add(G);
  const HOLES = Object.values(RG);
  G.add(worldBox(-40, 40, -14, -0.02, -40, DZ, soilM, 2.4, depthCol));
  for (const [x0, x1, y0, y1] of minusHoles(-40, 40, -14, -0.02, HOLES)) G.add(worldBox(x0, x1, y0, y1, DZ, 0, soilM, 2.4, depthCol));
  // surface (grass) with the well opening
  for (const [x0, x1, z0, z1] of [[-40, RG.SH[0], -40, 0], [RG.SH[1], 40, -40, 0], [RG.SH[0], RG.SH[1], -40, DZ]]) G.add(worldBox(x0, x1, -0.02, 0, z0, z1, grassM, 3));
  // dig plugs
  const plugs = {}; for (const [k, , , dir] of DIG) { const r = RG[k]; const p = worldBox(r[0], r[1], r[2], r[3], DZ, 0, soilM, 2.4, depthCol); p.userData.dir = dir; G.add(p); plugs[k] = p; }
  const digK = (k, ts) => { const d = DIG.find((q) => q[0] === k); return smooth(seg(ts, d[1], d[2])); };
  const digFront = (k, ts) => { const r = RG[k], d = DIG.find((q) => q[0] === k), u = digK(k, ts); return d[3] === '+x' ? lerp(r[0], r[1], u) : d[3] === '-x' ? lerp(r[1], r[0], u) : lerp(r[3], r[2], u); };
  // shaft lining (stone), water, inner front wall for POV shots
  const SH = RG.SH;
  const lin = []; { const mk = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), stoneM); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; G.add(m); lin.push(m); return m; };
    const hh = -SH[2]; mk(1.3, hh, 0, SH[2] / 2, DZ + 0.01, 0); mk(1.4, hh, SH[0] + 0.01, SH[2] / 2, WZ, Math.PI / 2); mk(1.4, hh, SH[1] - 0.01, SH[2] / 2, WZ, -Math.PI / 2);
    for (const m of lin) { m.geometry = m.geometry.clone(); const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.3, uv.getY(i) * hh / 1.2); } }
  const frontLin = new THREE.Mesh(new THREE.PlaneGeometry(1.3, -SH[2] + 0.02), stoneM); frontLin.position.set(0, SH[2] / 2, -0.005); frontLin.rotation.y = Math.PI; G.add(frontLin);
  { const uv = frontLin.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.3, uv.getY(i) * 5.15 / 1.2); }
  // N1 opening in the side lining (lining hidden where the niche is dug): small soil-coloured strip handled by visibility
  const waterM = new THREE.MeshStandardMaterial({ color: 0x3a7aa8, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.85 });
  const water = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 1.4), waterM); water.position.set(0, SH[2] + 0.07, WZ); G.add(water);
  const ripples = [0, 1, 2].map(() => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.015, 6, 24), new THREE.MeshBasicMaterial({ color: 0xdff0ff, transparent: true })); r.rotation.x = Math.PI / 2; G.add(r); return r; });
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshStandardMaterial({ color: 0xbfe4ff, roughness: 0.1 }), 40); drops.frustumCulled = false; scene.add(drops);
  // stones and roots in the section face
  { const r = rng(21); const stM = sm(0x9a8f80, { flatShading: true, roughness: 0.9 }); const rootM = sm(0x6a4428, { roughness: 1 });
    const inHole = (x, y, m = 0.12) => HOLES.some((h) => x > h[0] - m && x < h[1] + m && y > h[2] - m && y < h[3] + m) || CHIM.some(([cx, cy]) => Math.hypot(x - cx, y - cy) < 0.35);
    for (let i = 0; i < 260; i++) { const x = -16 + r() * 32, y = -0.15 - Math.pow(r(), 1.3) * 11.5; if (inHole(x, y)) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.09, 0), stM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); }
    for (let i = 0; i < 70; i++) { let x = -16 + r() * 32, y = -0.05; if (Math.abs(x) < 1.0 || Math.abs(x - 3.3) < 0.8) continue; const pts = [V3(x, y, 0.004)]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.3; y -= 0.07 + r() * 0.14; pts.push(V3(x, y, 0.004)); } const rt = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.01 + r() * 0.01, 5), rootM); rt.scale.z = 0.4; G.add(rt); }
    // a few bones / old pottery shards for fun
    const potM = sm(0xb86a3a); for (const [x, y] of [[-6.2, -3.1], [5.8, -6.4], [-5.6, -9.1]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.2, 10, 1, true, 0, 3.6), potM); p.position.set(x, y, 0.02); p.rotation.set(0.3, 0, 1.2); G.add(p); } }
  // frost (crystals on the cold walls) + icicles
  const frost = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.03, 0), new THREE.MeshStandardMaterial({ color: 0xf4fbff, emissive: 0x8ab8d8, emissiveIntensity: 0.3, roughness: 0.3 }), 400); frost.frustumCulled = false; G.add(frost);
  const frostP = []; { const r = rng(77); for (let i = 0; i < 400; i++) { const k = r(); let p; if (k < 0.55) p = V3(lerp(-0.6, 2.4, r()), lerp(-5.0, -3.35, r()), DZ + 0.02); else if (k < 0.75) p = V3(lerp(0.7, 2.4, r()), -3.32, lerp(DZ, -0.95, r())); else if (k < 0.85) p = V3(-0.63, lerp(-5.0, -2.0, r()), lerp(DZ, -0.6, r())); else p = V3(lerp(-0.6, 0.6, r()), lerp(-5.0, -1.6, r()), DZ + 0.02); frostP.push([p, r() * 6, 0.4 + r() * 0.8]); } }
  const icicles = new THREE.InstancedMesh(new THREE.ConeGeometry(0.03, 0.22, 6).rotateX(Math.PI).translate(0, -0.11, 0), new THREE.MeshStandardMaterial({ color: 0xdff2ff, roughness: 0.1, transparent: true, opacity: 0.85 }), 26); icicles.frustumCulled = false; G.add(icicles);
  const icP = Array.from({ length: 26 }, (_, i) => [V3(0.75 + hash(i * 3.3) * 1.6, -3.3, -0.85 - hash(i * 7.1) * 0.5), 0.5 + hash(i * 1.7) * 0.9]);
  // grass blades
  const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
  const bladeM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
  { const N = 26000; const gr = new THREE.InstancedMesh(bladeG, bladeM, N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(N); let n = 0; const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44];
    for (let i = 0; i < N * 3 && n < N; i++) { const x = -16 + r() * 32, z = -Math.pow(r(), 1.4) * 14; if (z > -0.02 || (Math.abs(x) < 1.05 && z > -1.75)) continue; q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5 + (z > -0.15 ? 0.35 : 0), r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, -0.01, z), q, V3(1, (0.1 + r() * 0.16) * 1.1, 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; }
    gr.count = n; gr.receiveShadow = true; G.add(gr); }
  // flowers, bushes, trees, fence, houses
  { const r = rng(5); const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 500); const m4 = new THREE.Matrix4(), col = new THREE.Color(); let nf = 0; const fc = [0xffffff, 0xffe066, 0xc77dff, 0xff6b6b, 0x74c0fc];
    for (let i = 0; i < 500; i++) { const x = -16 + r() * 32, z = -0.2 - r() * 12; if (Math.abs(x) < 1.3 && z > -2) continue; m4.makeTranslation(x, 0.16 + r() * 0.12, z); fl.setMatrixAt(nf, m4); fl.setColorAt(nf, col.setHex(fc[i % 5])); nf++; } fl.count = nf; G.add(fl); }
  const bushes = [[-3.7, -1.95, 1.1], [3.95, -0.75, 0.9], [3.15, -1.05, 0.75], [-7.5, -3.0, 1.2], [6.5, -2.6, 1.0], [-2.2, -6.5, 1.2], [5.2, -8.5, 1.3]].map(([x, z, s], i) => { const b = makeBush(40 + i, s); b.position.set(x, 0, z); G.add(b); return b; });
  const bigTree = makeTree(5.8, 3); bigTree.position.set(-5.1, 0, -4.4); G.add(bigTree);
  for (const [x, z, h, s] of [[7.0, -12.5, 6, 2], [-9.5, -9.0, 5.5, 4], [-3.6, -16, 7, 5], [12, -5, 5.2, 6], [-13, -3.5, 5, 7]]) { const tr = makeTree(h, s); tr.position.set(x, 0, z); G.add(tr); }
  G.add(makeFence(-14, -10.5, 14, -10.5, 1.15, 0xe8dcc8)); G.add(makeFence(-14, -10.5, -14, -0.1, 1.15, 0xe8dcc8));
  const momHouse = makeHouse(7, 6, '#f2dcae', '#8a3a2a', 3); momHouse.position.copy(MOMHOUSE); momHouse.rotation.y = -0.45; G.add(momHouse);
  { const h2 = makeHouse(8, 6, '#a8c8e0', '#3a4a5a', 5); h2.position.set(-9.5, 0, -15); G.add(h2); }
  // clouds
  { const r = rng(9); for (let i = 0; i < 10; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false })); bl.position.set(k * 5 - 12 + r() * 3, r() * 3, r() * 4); bl.scale.y = 0.6; c.add(bl); } c.position.set(-120 + i * 30 + r() * 10, 45 + r() * 25, -200 - r() * 80); scene.add(c); } }

  // ---------- well ----------
  const well = makeWell(); well.position.set(0, 0, WZ); scene.add(well); const WU = well.userData;

  // ---------- rooms ----------
  const fireA = makeCampfire(); fireA.position.copy(FIRE_A); scene.add(fireA);
  const fireB = makeCampfire(); fireB.position.copy(FIRE_B); scene.add(fireB);
  const sticks = new THREE.Group(); { const wm = new THREE.MeshStandardMaterial({ map: woodTex(41, '#7a5030'), roughness: 0.9 }); for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.4, 6), wm); s.rotation.set(Math.PI / 2, 0, i * 0.8); s.position.y = 0.03 + i * 0.02; sticks.add(s); } shadowAll(sticks); } sticks.position.copy(FIRE_A); scene.add(sticks);
  const ladderN = makeLadder(2.45); ladderN.position.set(2.15, RG.R2[2], -0.25); scene.add(ladderN);
  const ladderG = makeLadder(2.75); ladderG.position.set(0.65, RG.G[2], -0.3); scene.add(ladderG);
  // chimney: hood + snake pipe
  const chimCurve = new THREE.CatmullRomCurve3(CHIM.map(([x, y]) => V3(x, y, -0.02)), false, 'catmullrom', 0.2);
  const pipeM = new THREE.MeshStandardMaterial({ color: 0xb86a3a, roughness: 0.6, metalness: 0.1 });
  const pipe = new THREE.Mesh(new THREE.TubeGeometry(chimCurve, 220, 0.13, 14, false), pipeM); pipe.scale.z = 0.6; pipe.castShadow = true; scene.add(pipe);
  const pipeIn = new THREE.Mesh(new THREE.TubeGeometry(chimCurve, 220, 0.1, 10, false), sm(0x2a1a14, { roughness: 1 })); pipeIn.position.z = 0.04; pipeIn.scale.z = 0.3; scene.add(pipeIn);
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.42, 20, 1, true), sm(0x8a8a8a, { metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide })); hood.position.set(FIRE_B.x, -5.63, -0.55); scene.add(hood);
  const outlet = new THREE.Group(); { cyl(outlet, 0.13, 0.13, 0.2, pipeM, 0, 0.1, 0, 14); const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 14), sm(0x6a6a6a, { metalness: 0.5 })); cap.position.y = 0.32; outlet.add(cap); for (const a of [0, 2.1, 4.2]) box(outlet, 0.02, 0.1, 0.02, metal(0x6a6a6a), Math.cos(a) * 0.1, 0.22, Math.sin(a) * 0.1); shadowAll(outlet); } outlet.position.set(3.6, 0.3, -0.02); scene.add(outlet);
  // toilet room
  const wcRoom = new THREE.Group(); scene.add(wcRoom);
  { const tl = TX.tiles(11, '#d8e8f0', '#9ac0d8'); const wall = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.65), new THREE.MeshStandardMaterial({ map: tl.map, roughness: 0.4 })); wall.material.map.repeat.set(1.6, 1.6); wall.position.set(-1.475, -4.17, DZ + 0.02); wall.receiveShadow = true; wcRoom.add(wall);
    const toilet = makeToilet(); toilet.position.set(-1.35, -5.0, -0.95); wcRoom.add(toilet); const bulb = makeBulb(); bulb.position.set(-1.6, -3.3, -0.7); wcRoom.add(bulb); wcRoom.userData.bulb = bulb;
    const mat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.012, 0.4), sm(0x5ab8a8)); mat.position.set(-1.35, -4.99, -0.35); wcRoom.add(mat); }
  // living room
  const living = new THREE.Group(); scene.add(living);
  const wallpaper = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#e8d8a8'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { c.fillStyle = 'rgba(160,90,60,0.25)'; c.fillRect(x, 0, 20, h); } for (let y = 32; y < h; y += 64) for (let x = 32; x < w; x += 64) { c.fillStyle = '#c87a5a'; c.beginPath(); c.arc(x + 10, y, 7, 0, 7); c.fill(); } }, [3, 1.5]);
  const lamp = makeLamp();
  { const wp = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 1.78), new THREE.MeshStandardMaterial({ map: wallpaper, roughness: 0.85 })); wp.position.set(-2.5, -6.31, DZ + 0.02); wp.receiveShadow = true; living.add(wp);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.03, 1.4), new THREE.MeshStandardMaterial({ map: TX.planks(4).map, roughness: 0.7 })); fl.material.map.repeat.set(2, 1); fl.position.set(-2.5, -7.185, WZ); fl.receiveShadow = true; living.add(fl);
    const rug = makeRug(); rug.position.set(-2.6, -7.16, -0.55); living.add(rug);
    const sofa = makeSofa(); sofa.position.set(-2.6, -7.17, -0.98); living.add(sofa);
    lamp.position.set(-3.85, -7.17, -0.95); living.add(lamp);
    const sh = makeShelf(); sh.position.set(-3.25, -5.95, DZ + 0.13); living.add(sh);
    const tb = makeTable(); tb.position.set(-1.35, -7.17, -0.55); living.add(tb);
    const poster = makePoster(); poster.position.set(-1.45, -6.2, DZ + 0.03); living.add(poster);
    const cup = cyl(living, 0.045, 0.04, 0.09, sm(0xf4f0e4), -1.25, -6.68, -0.55, 12); shadowAll(living); }
  // garden
  const garden = new THREE.Group(); scene.add(garden); const plants = [];
  { for (const [x, kind] of [[-2.2, 'carrot'], [0.0 - 0.15, 'tomato'], [2.2, 'cabbage']]) { const b = makeBed(1.6); b.position.set(x, RG.G[2], -0.75); garden.add(b); for (let i = 0; i < 4; i++) { const p = makePlant(kind, i + x * 10); p.position.set(x - 0.6 + i * 0.4, RG.G[2] + 0.14, -0.75 + (i % 2 ? 0.1 : -0.1)); garden.add(p); plants.push([p, x, i, kind]); } }
    const lampBar = box(garden, 4.5, 0.06, 0.12, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d8, emissiveIntensity: 0 }), 0, RG.G[3] - 0.08, -0.8); garden.userData.bar = lampBar;
    for (const s of [-1, 1]) cyl(garden, 0.008, 0.008, 0.25, sm(0x2a2a2a), s * 2.0, RG.G[3] - 0.03, -0.8, 6);
    shadowAll(garden); lampBar.castShadow = false; }
  const can = makeWateringCan(); scene.add(can);
  const carrotH = makePlant('carrot', 99); carrotH.scale.setScalar(1); scene.add(carrotH);

  // ---------- characters ----------
  const hero = new Char3D({ smooth: true, coat: '#ff8a1f', pants: '#3a5a9a', shoes: '#f4f4f4', sole: '#d8302a', coatLen: 0, hair: '#6a3a1a', skin: '#f2c49b', cuff: '#ff8a1f', shoeStripe: '#d8302a' });
  const f1 = new Char3D({ smooth: true, coat: '#3aa0d8', pants: '#2a3a4a', shoes: '#3a3a3a', coatLen: 0, hair: '#e8c040', skin: '#f2c8a8', cuff: '#3aa0d8', hat: 'peaked', hatColor: '#d8302a' });
  const f2 = new Char3D({ smooth: true, coat: '#ffffff', skirt: '#e86a9a', coatLen: 0, hair: '#c8642a', skin: '#f4caa8', cuff: '#e86a9a', shoes: '#d84a6a' });
  const mom = new Char3D({ smooth: true, coat: '#7a5ab8', skirt: '#7a5ab8', coatLen: 0, hair: '#3a2418', skin: '#f0c098', cuff: '#7a5ab8', shoes: '#4a2a2a' });
  for (const k of [hero, f1, f2]) k.group.scale.setScalar(KS);
  [hero, f1, f2, mom].forEach((c) => scene.add(c.group));
  { // girl pigtails, mom bun + apron, hero hoodie pocket/drawstrings
    for (const s of [-1, 1]) { const pt = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), sm(0xc8642a)); pt.position.set(s * 0.33, 0.42, -0.08); f2.head.add(pt); const bw = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.022, 6, 12), sm(0x3ab8e8)); bw.position.set(s * 0.29, 0.46, -0.06); bw.rotation.y = Math.PI / 2; f2.head.add(bw); }
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), sm(0x3a2418)); bun.position.set(0, 0.64, -0.16); mom.head.add(bun);
    box(mom.spine, 0.34, 0.36, 0.02, sm(0xfaf4ea), 0, 0.2, 0.172, 0.01); box(mom.hips, 0.4, 0.6, 0.02, sm(0xfaf4ea), 0, -0.3, 0.24, 0.01).rotation.x = -0.18;
    box(hero.spine, 0.24, 0.1, 0.02, sm(0xe0701a), 0, 0.15, 0.17, 0.02); for (const s of [-1, 1]) box(hero.spine, 0.012, 0.12, 0.012, sm(0xffffff), s * 0.05, 0.55, 0.17);
    const hood = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.06, 8, 20), sm(0xff8a1f)); hood.rotation.x = Math.PI / 2 - 0.3; hood.position.set(0, 0.66, -0.06); hero.spine.add(hood); }
  // crown (victory) + match + shovel
  const crown = new THREE.Group(); { const gm = new THREE.MeshStandardMaterial({ color: 0xffc830, metalness: 0.8, roughness: 0.25 }); const band = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.1, 20, 1, true), gm); crown.add(band); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; const sp = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.13, 6), gm); sp.position.set(Math.cos(a) * 0.19, 0.1, Math.sin(a) * 0.19); crown.add(sp); const j = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), sm(i % 2 ? 0xe8302a : 0x3a8ae8, { roughness: 0.2 })); j.position.set(Math.cos(a) * 0.2, 0.0, Math.sin(a) * 0.2); crown.add(j); } crown.position.set(0, 0.64, -0.02); crown.rotation.z = 0.15; hero.head.add(crown); }
  const match = new THREE.Group(); { cyl(match, 0.008, 0.008, 0.16, sm(0xe8d0a0), 0, -0.08, 0, 6); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), sm(0xd82a1a)); hd.position.y = -0.17; match.add(hd); const fl = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.09, 8), new THREE.MeshBasicMaterial({ color: 0xffb030, toneMapped: false })); fl.rotation.x = Math.PI; fl.position.y = -0.22; match.add(fl); match.userData.fl = fl; }
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); };
  holdIn(match, hero, 0, 0.2);
  const shovel = new THREE.Group(); { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.75, 8), sm(0x9a6a3a)); h.position.y = -0.25; shovel.add(h); const bl = new THREE.Mesh(RB(0.2, 0.24, 0.03, 0.01), metal(0x7a8086, 0.4)); bl.position.y = -0.72; shovel.add(bl); const gr = cyl(shovel, 0.022, 0.022, 0.13, sm(0x2a2a2a), 0, 0.12, 0, 8); gr.rotation.z = Math.PI / 2; shadowAll(shovel); } holdIn(shovel, hero, 1, 0.35);
  const people = [hero, f1, f2, mom];
  // plasticine look
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshBasicMaterial || o.material.metalness > 0.5) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const skin0 = hero.M.skin.color.clone(), hair0 = hero.M.hair.color.clone();

  // ---------- smoke + breath ----------
  const smokeM = []; const puffs = []; for (let i = 0; i < 70; i++) { const m = new THREE.MeshStandardMaterial({ color: 0x5a5a5a, transparent: true, opacity: 0.7, roughness: 1, depthWrite: false }); const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 2), m); p.renderOrder = 6; scene.add(p); puffs.push(p); smokeM.push(m); }
  const pathA = new THREE.CatmullRomCurve3([V3(FIRE_A.x, -4.7, WZ), V3(1.2, -3.75, WZ), V3(0.2, -3.2, WZ), V3(0.0, -1.5, WZ), V3(0.0, 0.6, WZ), V3(0.35, 2.6, WZ - 0.2), V3(0.9, 5.0, WZ - 0.5)]);
  const breath = [0, 1, 2].map(() => { const p = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false })); scene.add(p); return p; });
  const clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.06, 0), sm(0x7a5434, { roughness: 1, flatShading: true }), 40); clods.frustumCulled = false; scene.add(clods);
  const dustP = []; for (let i = 0; i < 10; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc8a07a, transparent: true, opacity: 0.6, depthWrite: false })); scene.add(p); dustP.push(p); }

  // ---------- post ----------
  renderer.localClippingEnabled = false;
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.35, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, H); composer.addPass(grade);
  const hud = new WellHUD(renderer, W, H);
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const talk = (t, on = true) => (on && Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const SITF = { legR: [1.45, 0.25], legL: [1.45, 0.25], kneeR: 1.15, kneeL: 1.15, hipY: -0.83 };           // sitting on the floor
  const HUG = { legR: [2.1, 0.12], legL: [2.1, 0.12], kneeR: 2.5, kneeL: 2.5, hipY: -0.86, spine: [0.35, 0, 0], armR: [1.15, 0.12, 0], armL: [1.15, 0.12, 0], elbowR: 1.5, elbowL: 1.5, head: [0.15, 0, 0] };
  const SOFA = { legR: [1.35, 0.12], legL: [1.35, 0.12], kneeR: 1.3, kneeL: 1.3, hipY: -0.36 };
  const LEAN = { spine: [0.8, 0, 0], head: [0.45, 0, 0], armR: [1.0, 0.35, 0], armL: [1.0, 0.35, 0], elbowR: 0.6, elbowL: 0.6, legR: [-0.15, 0.06], legL: [-0.15, 0.06] };
  const digPose = (ts, i = 0) => { const sw = Math.sin(ts * 9 + i * 2); return { spine: [0.35 + sw * 0.15, 0, 0], armR: [0.9 + sw * 0.4, 0.1, 0], elbowR: 0.5, armL: [0.7 + sw * 0.4, -0.1, 0], elbowL: 0.6, kneeR: 0.3, kneeL: 0.3, hipY: -0.06, legR: [0.2, 0.05], legL: [0.3, 0.05] }; };
  const walkAlong = (ch, P0, P1, t0, t1, ts, speed = 11, run = 0) => { const u = smooth(seg(ts, t0, t1)); const p = P0.clone().lerp(P1, u); const moving = ts > t0 && ts < t1; const ry = Math.atan2(P1.x - P0.x, P1.z - P0.z); ch.group.position.copy(p); ch.group.rotation.set(0, ry, 0); return moving ? walkPose(ts * speed, 0.5 + run * 0.2, run) : null; };
  const coldK = (ts) => smooth(seg(ts, T_COLD, T_COLD + 1.0)) * (1 - smooth(seg(ts, T_FIRE, T_WARM + 0.5)));
  const freezeK = (ts) => smooth(seg(ts, T_FREEZE - 0.2, 11.0)) * (1 - smooth(seg(ts, T_FIRE + 0.1, T_WARM + 0.6)));
  const fireAK = (ts) => (ts > T_FIRE && ts < T_DIG2 + 0.25 ? easeOutBack(seg(ts, T_FIRE, T_FIRE + 0.35), 2) * (1 - smooth(seg(ts, T_DIG2, T_DIG2 + 0.25))) : 0);
  const fireBK = (ts) => (ts > T_FIRE2 ? easeOutBack(seg(ts, T_FIRE2, T_FIRE2 + 0.35), 2) : 0) * (ts > 38.9 ? 0.6 : 1);
  const chimK = (ts) => seg(ts, T_CHIM0, T_CHIM1);
  const eveK = (ts) => smooth(seg(ts, 34.6, 36.2));
  const popK = (ts, t0) => easeOutBack(seg(ts, t0, t0 + 0.35), 1.8);
  const ropeY = (ts) => lerp(SH[2] + 0.02, 0.95, smoother(seg(ts, 39.0, 40.25)));

  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; hero.group.rotation.set(0, 0, 0); match.visible = false; shovel.visible = false; crown.visible = false; carrotH.visible = false; can.visible = false;
    const FLOOR = SH[2] + 0.07;
    if (t < 1.5) { // hook: jump + fall into the well
      const y = heroFallY(t); place(hero, lerp(0.25, 0.0, seg(t, 0, 0.6)), y, WZ + lerp(0.4, 0.05, smooth(seg(t, 0.4, 1.0))), 0.25);
      if (t < T_LAND) { hero.group.rotation.z = Math.sin(t * 5) * 0.12; p = { legR: [1.3, 0.2], legL: [1.25, 0.2], kneeR: 2.1, kneeL: 2.0, armR: [2.95, 0.45, 0], armL: [2.95, 0.45, 0], elbowR: 0.25, elbowL: 0.25, spine: [0.1, 0, 0], head: [-0.25, 0, 0] }; f = t < 0.55 ? { eyes: 'happy', mouth: 'grin' } : { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      else { const k = 1 - smooth(seg(t, T_LAND, T_LAND + 0.25)); hero.group.position.y = SH[2] + 0.02; p = { hipY: -0.3 * k, kneeR: 0.7 * k, kneeL: 0.7 * k, legR: [0.4 * k, 0.15], legL: [0.4 * k, 0.15], armR: [0.6, 1.2 * k + 0.2, 0], armL: [0.6, 1.2 * k + 0.2, 0], elbowR: 0.3, elbowL: 0.3 }; f = { eyes: 'squeeze', mouth: 'grin' }; }
    } else if (ts < T_TEASE1 && ts < 30) { hero.group.visible = false;
    } else if (ts >= 34.1 && ts < 38.85) { // sofa: winner (also the teaser)
      place(hero, -2.6, -7.17 + 0.14, -0.86, 0.0); crown.visible = ts < T_HOME + 0.1; carrotH.visible = ts < T_HOME;
      const chew = Math.sin(ts * 14) > 0; p = { ...SOFA, armR: [2.7, 0.55, 0], elbowR: 2.4, armL: [0.9, 0.35, 0], elbowL: 1.4, head: [-0.05, 0.15, 0.12], spine: [-0.15, 0, 0], legL: [1.5, 0.05], kneeL: 0.6 }; f = { eyes: 'happy', mouth: chew ? 'grin' : 'smile' };
      if (ts > 35.6 && ts < T_HOME) f = { eyes: 'half', mouth: 'smile', brow: null };
      if (ts >= T_HOME) { const j = Math.max(0, Math.sin(seg(ts, 38.4, 38.85) * Math.PI)); hero.group.position.y += j * 0.18 + (ts > 38.4 ? 0.05 : 0); p = ts > 38.4 ? { ...SOFA, armR: [2.6, 0.7, 0], armL: [2.6, 0.7, 0], elbowR: 0.4, elbowL: 0.4, legR: [1.0, 0.3], legL: [1.0, 0.3], kneeR: 0.6, kneeL: 0.6, spine: [-0.1, 0, 0] } : p; f = { eyes: 'wide', mouth: ts > 38.4 ? 'scream' : 'o', brow: 'up' }; }
    } else if (ts < T_DIG) { // bottom of the well, then looks up and gets spotted
      place(hero, -0.12, FLOOR - 0.05, WZ, 0.2); p = { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0] }; f = { eyes: 'open', mouth: 'smile' };
      if (ts > 4.6) { const k = smooth(seg(ts, 4.6, 4.95)); p.head = [-0.75 * k, 0, 0]; p.spine = [-0.15 * k, 0, 0]; }
      if (ts > T_SEE) { f = { eyes: 'wide', mouth: 'o', brow: 'up' }; p.armR = [0.6, 0.6, 0]; p.armL = [0.6, 0.6, 0]; p.elbowR = 1.2; p.elbowL = 1.2; }
    } else if (ts < T_NOTICE) { // digs sideways (into N1)
      const fr = digFront('N1', ts); place(hero, clamp(fr - 0.62, 0.05, 1.55), fr > 1.15 ? -5.0 : FLOOR - 0.05, WZ + 0.05, 1.05); shovel.visible = true; p = digPose(ts); f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
    } else if (ts < T_COLD) { // hidden in the niche: "shhh"
      place(hero, 1.55, -5.0, WZ + 0.1, -0.2); p = { armR: [1.45, -0.32, 0], elbowR: 2.45, armL: [0.2, 0.15, 0], head: [0, -0.2, 0] }; f = { eyes: 'half', mouth: 'blow', brow: 'up' };
    } else if (ts < T_MAKE) { // freezing
      place(hero, 1.25, -5.0, WZ + 0.12, 0.25); const sh = Math.sin(ts * 47) * (0.025 + freezeK(ts) * 0.03); hero.group.position.x += sh * 0.4;
      p = { ...HUG, spine: [0.35, 0, sh * 2], head: [0.15, 0, sh * 3] }; f = { eyes: ts > T_FREEZE ? 'squeeze' : 'open', mouth: 'wavy', brow: 'worried' };
    } else if (ts < T_WARM) { // makes a fire
      place(hero, 1.12, -5.0, WZ + 0.2, 0.95); p = { legR: [0.15, 0.1], legL: [0.85, 0.1], kneeR: 1.9, kneeL: 1.4, hipY: -0.52, spine: [0.4, 0, 0], armR: [1.1, 0.05, 0], elbowR: 0.5, armL: [0.9, -0.05, 0], elbowL: 0.6, head: [0.35, 0, 0] }; f = { eyes: 'open', mouth: 'wavy', brow: 'worried' };
      if (ts > 12.0 && ts < 12.7) { match.visible = true; const k = smooth(seg(ts, 12.1, 12.3)); p.armL = [1.4 - k * 0.5, 0.15, 0]; p.elbowL = 0.4; match.userData.fl.visible = ts > 12.3; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
      if (ts > T_FIRE + 0.1) f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < T_DIG2) { // warming up by the fire
      place(hero, 1.05, -5.0, WZ + 0.18, 0.75); p = { ...SITF, spine: [0.15, 0, 0], armR: [1.35, -0.15, 0], armL: [1.35, -0.15, 0], elbowR: 0.25, elbowL: 0.25, head: [0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'smile' };
      if (ts > 17.9) { const k = smooth(seg(ts, 17.9, 18.2)); p.head = [-0.55 * k, -0.4 * k, 0]; f = { eyes: 'wide', mouth: 'o', brow: 'worried' }; }
    } else if (ts < T_FIRE2) { // digs further: down the connector, then into R2
      if (ts < 19.5) { const y = Math.max(RG.R2[2], digFront('CN', ts) - 0.15); place(hero, 2.12, y, -0.55, 0.0); p = { armR: [2.7, 0.2, 0], armL: [2.5, 0.2, 0], elbowR: 0.4, elbowL: 0.4, legR: [0.4, 0.1], kneeR: 0.8 }; f = { eyes: 'open', mouth: 'flat' }; }
      else { const fr = digFront('R2', ts); place(hero, clamp(fr - 0.62, 2.1, 3.85), RG.R2[2], WZ + 0.05, 1.05); shovel.visible = true; p = digPose(ts); f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
    } else if (ts < T_BORED) { // R2 by the fire, then the chimney
      place(hero, 2.75, RG.R2[2], WZ + 0.18, 0.6); p = { ...SITF, spine: [0.12, 0, 0], armR: [1.3, -0.1, 0], armL: [1.3, -0.1, 0], elbowR: 0.3, elbowL: 0.3 }; f = { eyes: 'happy', mouth: 'smile' };
      if (ts > T_CHIM0 && ts < T_CHIM1 + 0.2) { p.armL = [2.9, -0.2, 0]; p.elbowL = 0.1; p.head = [-0.45, 0.2, 0]; f = { eyes: 'open', mouth: 'grin' }; }
      if (ts > 24.9) { p.armR = [0.6, 0.7, 0]; p.elbowR = 0.9; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_ROOMS) { // bored
      place(hero, 2.6, RG.R2[2], WZ + 0.18, 0.35); const sigh = Math.sin(ts * 2.2) * 0.05; p = { ...SITF, spine: [0.35 + sigh, 0, 0.1], armR: [1.1, 0.25, 0], elbowR: 2.5, armL: [0.6, 0.2, 0], elbowL: 0.6, head: [0.15, 0, 0.3] }; f = { eyes: 'half', mouth: 'frown', brow: 'flat' };
    } else if (ts < 31.0) { // digs the new rooms
      if (ts < 29.9) { const fr = digFront('CO', ts); place(hero, clamp(fr + 0.45, -0.3, 1.5), RG.CO[2], WZ + 0.05, -1.05); }
      else { const fr = digFront('L', ts); place(hero, clamp(fr + 0.45, -3.9, -0.4), RG.L[2], WZ + 0.05, -1.05); }
      shovel.visible = true; p = digPose(ts * 1.4); f = { eyes: 'happy', mouth: 'grin', brow: 'angry' };
    } else if (ts < 32.1) { // ta-da in the living room
      place(hero, -1.9, RG.L[2] + 0.03, -0.45, -0.2); const k = smooth(seg(ts, 31.0, 31.3)); p = { armR: [0.9 * k, 1.1 * k, 0], armL: [0.9 * k, 1.1 * k, 0], elbowR: 0.3, elbowL: 0.3, head: [0, 0, 0.12] }; f = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < 34.1) { // garden: water, pick a carrot, munch
      place(hero, -1.2, RG.G[2], -0.2, -0.45); p = { armR: [0.2, 0.1, 0], armL: [0.2, 0.1, 0] }; f = { eyes: 'happy', mouth: 'smile' };
      if (ts < 33.2) { can.visible = true; const tilt = smooth(seg(ts, 32.4, 32.6)); p.armL = [1.1, 0.1, 0]; p.elbowL = 0.3; hero.group.updateMatrixWorld(true); hero.hands[1].getWorldPosition(can.position); can.position.y -= 0.12; can.rotation.set(0, -0.5 + Math.PI, -tilt * 0.7); }
      else { carrotH.visible = true; const k = smooth(seg(ts, 33.25, 33.45)); p.armR = [1.6 * k + 0.2, 0.0, 0]; p.elbowR = 1.6 * k; f = ts > 33.5 ? { eyes: 'happy', mouth: Math.sin(ts * 16) > 0 ? 'grin' : 'smile' } : f; p.spine = [0.25 * (1 - k), 0, 0]; }
    } else if (ts < T_DAY) { hero.group.visible = false;
    } else if (ts < 40.35) { // rides up on the rope
      const y = ropeY(ts); place(hero, 0.15, y - 0.25, WZ + 0.05, 0.15); const sw = Math.sin(ts * 3) * 0.05; hero.group.rotation.z = sw;
      p = { armR: [2.95, 0.05, 0], armL: [2.85, 0.02, 0], elbowR: 0.25, elbowL: 0.45, legR: [0.05, 0.02], legL: [0.5, 0.15], kneeL: 0.9 }; f = { eyes: 'half', mouth: 'frown', brow: 'worried' };
    } else if (ts < T_LOSE) { // caught
      place(hero, 1.05, 0, 0.62, 0.45); p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0], head: [0.2, 0, 0] }; f = { eyes: 'half', mouth: 'frown', brow: 'worried' };
    } else { // led home by mom
      const pw = walkAlong(hero, V3(1.05, 0, 0.62), V3(5.2, 0, -0.6), 42.0, 45.5, ts, 10); p = pw ? { ...pw, armR: [1.0, 0.35, 0], elbowR: 0.2, head: [0.25, -0.3, 0] } : { armR: [1.0, 0.35, 0], elbowR: 0.2 }; hero.group.rotation.y = 1.15; f = { eyes: 'half', mouth: 'frown', brow: 'worried' };
    }
    if (carrotH.visible) { hero.group.updateMatrixWorld(true); hero.hands[0].getWorldPosition(carrotH.position); carrotH.position.y -= 0.02; carrotH.rotation.set(0, 0, ts > 34 ? -2.2 : 2.6); carrotH.scale.setScalar(1.1); }
    hero.pose(p); hero.setFace(f);
    // frozen look
    const fz = freezeK(ts); hero.M.skin.color.copy(skin0).lerp(new THREE.Color(0x9ad0f0), fz * 0.85); hero.M.hair.color.copy(hair0).lerp(new THREE.Color(0xf0f8ff), fz * 0.9);
  }

  function friends(t, ts) {
    const kids = [f1, f2];
    const rimP = [V3(-1.2, 0, WZ + 0.05), V3(0.1, 0, -1.88)], rimR = [Math.PI / 2, 0];
    kids.forEach((k, i) => { k.group.visible = true; let p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }, f = { eyes: 'open', mouth: 'smile', brow: null };
      const lookAround = (ph) => [0, Math.sin(ts * 1.6 + ph) * 0.6, 0];
      const atRim = (lean = 1) => { place(k, rimP[i].x, 0, rimP[i].z, rimR[i]); p = { ...LEAN, spine: [0.8 * lean, 0, 0], head: [0.45 * lean, 0, 0] }; };
      if (ts < T_TEASE1) {
        if (i === 0) { place(k, -4.95, 0, -3.7, -2.75); p = { armR: [2.2, 0.35, 0], armL: [2.2, 0.35, 0], elbowR: 1.9, elbowL: 1.9, spine: [0.25, 0, 0], head: [0.35, 0, 0] }; f = { eyes: 'closed', mouth: talk(ts), brow: null }; }
        else { place(k, -3.25, 0, -1.3, 0.35); p = { legR: [0.15, 0.1], legL: [0.85, 0.1], kneeR: 1.9, kneeL: 1.4, hipY: -0.52, spine: [0.2, 0, 0], armR: [1.45, -0.32, 0], elbowR: 2.45, armL: [0.3, 0.3, 0], head: [0, -0.5 + Math.sin(ts * 2) * 0.15, 0] }; f = { eyes: 'half', mouth: 'blow', brow: 'up' }; }
      } else if (ts < T_LOOK) { const P0 = i ? V3(-3.25, 0, -1.3) : V3(-4.6, 0, -3.2); const pw = walkAlong(k, P0, rimP[i], T_TEASE1 + 0.05, 4.62, ts, 12); if (!pw) atRim(smooth(seg(ts, 4.6, 4.86))); else p = pw; f = { eyes: 'open', mouth: 'o', brow: 'up' };
      } else if (ts < T_COLD) { atRim(); f = ts < 6.1 ? { eyes: 'wide', mouth: 'grin', brow: 'up' } : ts < T_NOTICE ? { eyes: 'open', mouth: 'o', brow: 'up' } : { eyes: 'open', mouth: 'wavy', brow: 'worried' };
        if (ts > 7.5) { p.head = [0.45, Math.sin(ts * 3 + i) * 0.3, 0]; } if (ts > 5.0 && ts < 6.1 && i === 1) { p.armR = [1.6, 0.0, 0]; p.elbowR = 0.1; }
      } else if (ts < T_ATTR) { place(k, i ? -2.2 : -2.9, 0, i ? -2.2 : -0.5, i ? 0.6 : 0.3); p.head = lookAround(i * 2); f = { eyes: 'open', mouth: 'flat', brow: 'flat' };
      } else if (ts < T_DIG2) { const P0 = i ? V3(-2.2, 0, -2.2) : V3(-2.9, 0, -0.5); place(k, P0.x, 0, P0.z, i ? 0.6 : 0.3);
        if (ts > 17.9) { f = { eyes: 'wide', mouth: 'o', brow: 'up' }; p.head = [-0.2, 0.7, 0]; }
        if (ts > 18.25) { const pw = walkAlong(k, P0, rimP[i], 18.25, 18.95, ts, 15, 1); if (pw) p = pw; else atRim(); f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      } else if (ts < T_BORED) { atRim(); f = { eyes: 'open', mouth: 'o', brow: 'up' }; if (ts > 21.0) { p.head = [0.45, Math.sin(ts * 2.5 + i) * 0.35, 0]; f = { eyes: 'half', mouth: 'wavy', brow: 'worried' }; }
        if (ts > 26.0) { place(k, rimP[i].x + (i ? 0.0 : -0.1), 0, rimP[i].z, rimR[i] + (i ? 0.4 : -0.3)); p = { armR: [0.5, 0.9, 0], armL: [0.5, 0.9, 0], elbowR: 1.4, elbowL: 1.4, head: [0, 0, 0.25 * (i ? -1 : 1)] }; f = { eyes: 'open', mouth: 'wavy', brow: 'worried' }; }
      } else if (ts < T_SEARCH) { place(k, i ? -3.4 : -4.4, 0, i ? -2.5 : -3.1, i ? 0.4 : 0.6); p = { ...SITF, spine: [0.3, 0, 0], armR: [1.1, 0.2, 0], elbowR: 2.2, armL: [0.8, 0.2, 0], elbowL: 1.0, head: [0.25, 0, 0.2] }; f = { eyes: 'half', mouth: 'frown', brow: 'flat' };
      } else if (ts < T_MOM) { if (i === 0) { place(k, -3.0, 0, -1.4, -0.9); p = { spine: [1.0, 0, 0], head: [0.2, 0, 0], armR: [1.4, 0.2, 0], armL: [1.0, 0.3, 0], elbowL: 0.8, legR: [-0.1, 0.15], legL: [-0.1, 0.15] }; }
        else { place(k, -1.6, 0, -0.35, 0.5); p = { armR: [2.6, 0.5, 0], elbowR: 2.0, head: [0, 0, 0.2] }; } f = { eyes: 'open', mouth: 'wavy', brow: 'worried' };
      } else if (ts < T_LOSE) { place(k, i ? -1.35 : -1.6, 0, i ? -1.5 : 0.35, i ? 1.0 : 0.85); p = { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0], head: [0, 0.25, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' };
      } else { place(k, i ? -1.35 : -1.6, 0, i ? -1.5 : 0.35, i ? 1.0 : 0.85); const sh = Math.sin(ts * 22 + i) * 0.06; p = { armR: [1.55, 0.15, 0], elbowR: 0.1, armL: [0.5, 0.4, 0], elbowL: 1.8, spine: [-0.2 + sh, 0, 0], head: [-0.25 + sh, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin' };
        hero.group.updateMatrixWorld(true); const hp = hero.group.position; k.group.rotation.y = Math.atan2(hp.x - k.group.position.x, hp.z - k.group.position.z) * 0.8; }
      k.pose(p); k.setFace(f); });
  }

  function momUpdate(t, ts) {
    mom.group.visible = ts > T_MOM - 0.15; if (!mom.group.visible) return; let p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }, f = { eyes: 'open', mouth: 'frown', brow: 'angry' };
    const BACK = V3(0.15, 0, -1.95);
    if (ts < T_HOME) { const pw = walkAlong(mom, V3(2.9, 0, -2.4), BACK, T_MOM - 0.1, 37.75, ts, 10); if (pw) p = { ...pw }; else { place(mom, BACK.x, 0, BACK.z, 0); p = { armR: [0.35, 0.55, 0], elbowR: 2.0, armL: [0.35, 0.55, 0], elbowL: 2.0 }; } }
    else if (ts < T_DAY) { place(mom, BACK.x, 0, BACK.z, 0); const k = smooth(seg(ts, T_HOME, T_HOME + 0.15)); p = { spine: [0.55 * k, 0, 0], head: [0.1 - 0.3 * k, 0, 0], armR: [0.9, 0.6, 0], elbowR: 1.6, armL: [0.9, 0.6, 0], elbowL: 1.6, legR: [-0.1, 0.06], legL: [-0.1, 0.06] }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'angry' }; }
    else if (ts < T_WORRY) { place(mom, 1.95, 0, WZ, -Math.PI / 2); const a = ts * 7; p = { armR: [1.3 + Math.sin(a) * 0.35, 0.05 + Math.cos(a) * 0.15, 0], elbowR: 0.5 + Math.cos(a) * 0.2, armL: [1.2 + Math.sin(a) * 0.3, -0.05, 0], elbowL: 0.6, spine: [0.15, 0, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
    else if (ts < T_LOSE) { place(mom, 1.75, 0, 0.4, -1.35); p = { armR: [0.95, 0.05, 0], elbowR: 0.5, armL: [1.25, 0.25, 0], elbowL: 0.7, spine: [0.2, 0, 0], head: [0.2, 0, 0.15] }; f = { eyes: 'open', mouth: 'wavy', brow: 'worried' }; }
    else { const pw = walkAlong(mom, V3(1.75, 0, 0.32), V3(5.9, 0, -0.95), 42.0, 45.5, ts, 9); mom.group.rotation.y = 1.15; p = pw ? { ...pw, armL: [0.9, -0.1, 0], elbowL: 0.3 } : { armL: [0.9, -0.1, 0], elbowL: 0.3 }; f = { eyes: 'half', mouth: 'smile', brow: 'angry' }; }
    mom.pose(p); mom.setFace(f);
  }

  return {
    render(t) {
      const ts = stateT(t); const ev = eveK(ts); const tease = t >= T_TEASE && t < T_TEASE1;
      const [, cpos] = camAt(t); const underground = (DBG ? DBG[1] : cpos[1]) < -0.4;
      // ---- sky + lights ----
      skyMat.uniforms.top.value.setHex(0x5a9ee0).lerp(new THREE.Color(0x4a5aa8), ev); skyMat.uniforms.hor.value.setHex(0xdbe8f0).lerp(new THREE.Color(0xffb878), ev); skyMat.uniforms.time.value = t;
      scene.fog.color.copy(skyMat.uniforms.hor.value);
      sun.color.setHex(0xfff0d8).lerp(new THREE.Color(0xffa860), ev); sun.intensity = lerp(2.5, 1.8, ev); hemi.intensity = lerp(1.15, 0.8, ev); hemi.color.setHex(0xe6f0ff).lerp(new THREE.Color(0xffd0b0), ev);
      const fA = fireAK(ts), fB = fireBK(ts), cold = coldK(ts);
      const ugDark = underground ? 1 : 0;
      sun.intensity *= underground ? lerp(0.75, 0.45, Math.max(cold, fA > 0 || fB > 0 ? 0.6 : 0)) : 1; hemi.intensity *= underground ? 0.75 : 1;
      ugFill.position.set(cpos[0], cpos[1] + 1.5, 6); ugFill.intensity = underground ? 0.9 : 0; ugFill.color.setHex(0xdfe8ff).lerp(new THREE.Color(0x9ac0ff), cold);
      const flick = 0.85 + 0.15 * Math.sin(t * 23) * Math.sin(t * 9.7);
      fireLA.position.set(FIRE_A.x - 0.1, FIRE_A.y + 0.5, -0.35); fireLA.intensity = fA * 6 * flick;
      fireLB.position.set(FIRE_B.x - 0.2, FIRE_B.y + 0.6, -0.35); fireLB.intensity = fB * 6.5 * flick;
      const glowK = fA * smooth(seg(ts, 13.5, 16.2)); glowL.position.set(0, -1.6, WZ); glowL.intensity = glowK * 3.2 * flick;
      fireA.userData.setFire(fA, t); fireB.userData.setFire(fB, t); fireA.visible = ts > 11.4 && ts < 34; fireB.visible = ts > T_FIRE2 - 0.1;
      sticks.visible = ts > 11.5 && ts < T_FIRE; sticks.scale.setScalar(easeOutBack(seg(ts, 11.5, 11.75), 2));
      // ---- digging ----
      for (const [k, , , dir] of DIG) { const r = RG[k], fr = digFront(k, ts); const pl = plugs[k];
        if (dir === '+x') pl.userData.set(fr, r[1], r[2], r[3], DZ, 0); else if (dir === '-x') pl.userData.set(r[0], fr, r[2], r[3], DZ, 0); else pl.userData.set(r[0], r[1], r[2], fr, DZ, 0); }
      // lining on the right wall is open once the niche exists (hide where N1 is dug: simply scale the right lining)
      { const kN = digK('N1', ts); const rl = lin[2]; const top = -3.3; if (kN > 0.02) { rl.scale.y = (0 - top) / 5.15; rl.position.y = top / 2; } else { rl.scale.y = 1; rl.position.y = SH[2] / 2; }
        const ll = lin[1]; const kT = digK('T', ts); if (kT > 0.02) { ll.scale.y = (0 - top) / 5.15; ll.position.y = top / 2; } else { ll.scale.y = 1; ll.position.y = SH[2] / 2; } }
      frontLin.visible = (t > 4.95 && t < 6.15) || (t > 7.4 && t < 8.5);
      { const cy = DBG ? DBG[1] : cpos[1], cz = DBG ? DBG[2] : cpos[2]; const hideF = cy < 1.0 && cz > 0.3; WU.front.forEach((m) => (m.visible = !hideF)); }
      // rooms
      const wcK = popK(ts, T_WC), livK = popK(ts, T_LIV), gK = popK(ts, T_GARD);
      wcRoom.visible = wcK > 0.01; wcRoom.children.forEach((c, i) => { if (i > 0) c.scale.setScalar(Math.max(0.01, wcK)); }); wcRoom.children[0].scale.setScalar(1); wcRoom.children[0].material.opacity = 1;
      living.visible = livK > 0.01; living.children.forEach((c, i) => { if (i > 1) c.scale.setScalar(Math.max(0.01, livK)); });
      garden.visible = gK > 0.01; garden.children.forEach((c) => { if (!plants.find((q) => q[0] === c)) c.scale.setScalar(Math.max(0.01, gK)); });
      plants.forEach(([pl, x, i]) => pl.userData.grow(easeOutBack(seg(ts, T_GARD + 0.2 + i * 0.12 + (x + 2.2) * 0.05, T_GARD + 1.4 + i * 0.12 + (x + 2.2) * 0.05), 1.6)));
      const lightsOn = ts > T_WC ? 1 : 0; wcRoom.userData.bulb.userData.m.emissiveIntensity = wcK > 0.5 ? 2.5 : 0; wcL.intensity = wcK > 0.5 ? 2.2 : 0;
      lamp.userData.shadeM.emissiveIntensity = livK > 0.5 ? 1.6 : 0; lampL.intensity = livK > 0.5 ? 4.0 : 0;
      garden.userData.bar.material.emissiveIntensity = gK > 0.5 ? 2.2 : 0; growL.intensity = gK > 0.5 ? 4.5 : 0;
      ladderN.visible = ts > 19.4; ladderG.visible = ts > 30.8;
      // chimney growth
      const ck = chimK(ts); const tubeCount = pipe.geometry.index.count; pipe.geometry.setDrawRange(0, Math.floor(tubeCount * ck / 6) * 6); pipeIn.geometry.setDrawRange(0, Math.floor(pipeIn.geometry.index.count * ck / 6) * 6);
      pipe.visible = pipeIn.visible = ck > 0.005; hood.visible = ts > T_CHIM0 - 0.2; hood.scale.setScalar(easeOutBack(seg(ts, T_CHIM0 - 0.2, T_CHIM0 + 0.1), 2)); outlet.visible = ck > 0.97; outlet.scale.setScalar(easeOutBack(seg(ts, T_CHIM1 - 0.1, T_CHIM1 + 0.2), 2));
      // ---- frost ----
      const frK = Math.max(cold, freezeK(ts));
      frost.visible = frK > 0.01; if (frost.visible) { frostP.forEach(([p, rot, s], i) => { const k = clamp(frK * 1.6 - hash(i * 3.7) * 0.6); m4.compose(p, qq.setFromEuler(new THREE.Euler(rot, rot * 2, 0)), tmp.setScalar(s * k)); frost.setMatrixAt(i, m4); }); frost.instanceMatrix.needsUpdate = true; }
      icicles.visible = frK > 0.01 && digK('N1', ts) > 0.9; if (icicles.visible) { icP.forEach(([p, s], i) => { const k = clamp(frK * 1.5 - hash(i * 5.1) * 0.5); m4.compose(p, qq.identity(), tmp.set(k, s * k, k)); icicles.setMatrixAt(i, m4); }); icicles.instanceMatrix.needsUpdate = true; }
      // ---- water splash ----
      { const u = seg(t, T_LAND, T_LAND + 0.7); const on = t > T_LAND && t < T_LAND + 0.7; drops.visible = on; ripples.forEach((r, i) => { const v = seg(t, T_LAND + i * 0.12, T_LAND + 0.9 + i * 0.12); r.visible = t > T_LAND && v < 1 && t < 6; r.position.set(0, SH[2] + 0.15, WZ); r.scale.setScalar(0.4 + v * 2.2); r.material.opacity = 0.8 * (1 - v); });
        if (on) { for (let i = 0; i < 40; i++) { const a = hash(i * 1.3) * 6.28, sp = 0.6 + hash(i * 2.9) * 1.4, vy = 2.0 + hash(i * 4.7) * 2.8; const tt = (t - T_LAND); tmp.set(Math.cos(a) * sp * tt * 0.6, SH[2] + 0.1 + vy * tt - 4.9 * tt * tt, WZ + Math.sin(a) * sp * tt * 0.35); m4.compose(tmp, qq.identity(), V3(1, 1, 1).multiplyScalar(tmp.y > SH[2] ? 1 : 0)); drops.setMatrixAt(i, m4); } drops.instanceMatrix.needsUpdate = true; } }
      // ---- characters ----
      heroUpdate(t, ts); friends(t, ts); momUpdate(t, ts);
      if (tease) { f1.group.visible = f2.group.visible = false; }
      // ---- well bucket / rope ----
      if (ts > T_DAY && ts < 40.4) { const y = ropeY(ts); WU.setBucket(V3(0.15, y, 0.05), -ts * 7); }
      else if (ts >= 40.4) WU.setBucket(V3(0.15, 0.95, 0.05), 0); else WU.setBucket(V3(-0.55, WELL.h + 0.36, -0.55), 0);
      // ---- smoke ----
      { let n = 0; const fadeA = smooth(seg(ts, 13.2, 16.0)) * 0.55 + smooth(seg(ts, T_SMOKE - 0.2, 16.3)) * 0.45; const kA = fA > 0.05 ? fadeA * (1 - smooth(seg(ts, T_DIG2, 19.8))) : 0;
        const ext = (ts > T_DIG2 && ts < 19.9) ? 1 : 0;
        if (kA > 0.01 || ext) for (let i = 0; i < 34; i++, n++) { const p = puffs[n], m = smokeM[n]; const u = (ts * 0.16 + i / 34) % 1; const pp = pathA.getPointAt(u); const sw = Math.sin(ts * 1.3 + i * 2.1) * 0.18 * (0.4 + u); p.position.set(pp.x + sw, pp.y, pp.z + 0.25 + Math.cos(i * 1.7) * 0.25); p.scale.setScalar((0.7 + u * 2.6) * (0.8 + hash(i) * 0.4)); m.color.setHex(0x4a4a4a).lerp(new THREE.Color(0x9a9a9a), u); m.opacity = Math.max(kA, ext * 0.3) * 0.5 * Math.min(1, u * 8) * (1 - smooth(seg(u, 0.75, 1))); p.visible = m.opacity > 0.01; }
        const kB = fB > 0.05 ? 1 : 0; const flowEnd = ck;
        if (kB) { for (let i = 0; i < 30; i++, n++) { const p = puffs[n], m = smokeM[n]; const u = (ts * 0.11 + i / 30) % 1; if (ts < T_CHIM0 && u > 0.08) { p.visible = false; continue; }
            let pos, sz, op, col;
            if (u < 0.08) { const v = u / 0.08; pos = V3(lerp(FIRE_B.x, CHIM[0][0], v), lerp(FIRE_B.y + 0.4, CHIM[0][1], v), -0.25); sz = 0.5; op = 0.6; col = 0x3a3634; }
            else { const v = (u - 0.08) / 0.92; if (v > flowEnd) { p.visible = false; continue; } pos = chimCurve.getPointAt(Math.min(v, 1)).clone(); pos.z = 0.14; sz = lerp(0.42, 0.18, v); op = lerp(0.85, 0.25, v); col = v; }
            p.position.copy(pos); p.scale.setScalar(sz * (0.85 + hash(i) * 0.3)); if (typeof col === 'number' && col > 1) m.color.setHex(col); else m.color.setHex(0x3a3634).lerp(new THREE.Color(0xd8e0e8), col); m.opacity = op; p.visible = true; }
          // wisps above the outlet (almost invisible)
          for (let i = 0; i < 6; i++, n++) { const p = puffs[n], m = smokeM[n]; const u = (ts * 0.35 + i / 6) % 1; p.visible = ck > 0.98; p.position.set(3.6 + Math.sin(ts + i) * 0.1 + u * 0.3, 0.75 + u * 1.1, -0.02); p.scale.setScalar(0.12 + u * 0.25); m.color.setHex(0xe8eef4); m.opacity = 0.18 * (1 - u); } }
        for (; n < puffs.length; n++) puffs[n].visible = false; }
      // breath puffs
      breath.forEach((b, i) => { const on = cold > 0.3 && ts < T_FIRE && ts > T_COLD; b.visible = on; if (!on) return; hero.group.updateMatrixWorld(true); const u = (ts * 0.9 + i / 3) % 1; hero.head.localToWorld(tmp.set(0.05, 0.12, 0.45 + u * 0.4)); b.position.copy(tmp).add(V3(0.15 * u, u * 0.15, 0)); b.scale.setScalar(0.6 + u * 1.6); b.material.opacity = 0.55 * (1 - u); });
      // dirt clods while digging + dust when rooms appear
      { const digging = (ts > T_DIG && ts < 7.2) || (ts > 19.45 && ts < 20.4) || (ts > 29.35 && ts < 30.75); clods.visible = digging; if (digging) { hero.group.updateMatrixWorld(true); const hp = hero.group.position; const dirX = Math.sin(hero.group.rotation.y) > 0 ? -1 : 1;
          for (let i = 0; i < 40; i++) { const u = (ts * 2.2 + hash(i * 1.3)) % 1; tmp.set(hp.x + dirX * (0.1 + u * (0.6 + hash(i * 2) * 0.6)), hp.y + 0.6 + u * 1.2 - 3.5 * u * u, hp.z + (hash(i * 3) - 0.5) * 0.6); m4.compose(tmp, qq.setFromEuler(new THREE.Euler(i, u * 6, 0)), V3(1, 1, 1).multiplyScalar(i < 18 ? 1 : 0)); clods.setMatrixAt(i, m4); } clods.instanceMatrix.needsUpdate = true; } }
      dustP.forEach((d, i) => { const ev2 = [[T_WC, -1.5, -4.2], [T_LIV, -2.5, -6.3], [T_GARD, -1.0, -8.8], [T_GARD, 1.5, -8.8]].find((e) => ts > e[0] - 0.05 && ts < e[0] + 0.6); d.visible = !!ev2; if (!ev2) return; const u = seg(ts, ev2[0] - 0.05, ev2[0] + 0.6); const a = i / dustP.length * 6.28; d.position.set(ev2[1] + Math.cos(a) * (0.4 + u * 1.0), ev2[2] + Math.sin(a) * 0.4 * (0.5 + u), -0.2); d.scale.setScalar(0.5 + u); d.material.opacity = 0.6 * (1 - u); });
      // ---- grade ----
      grade.uniforms.time.value = t;
      const warmUG = underground ? Math.max(fA, fB * 0.7, ts > T_WC ? 0.5 : 0) : 0;
      grade.uniforms.tint.value.set(1 - cold * 0.12 * ugDark + warmUG * 0.04 + ev * 0.04, 1 - cold * 0.03 * ugDark, 1 + cold * 0.14 * ugDark - warmUG * 0.05 - ev * 0.06);
      grade.uniforms.flash.value = (t > T_LAND && t < T_LAND + 0.1 ? 0.35 * (1 - (t - T_LAND) / 0.1) : 0) + (ts > T_FIRE && ts < T_FIRE + 0.12 ? 0.3 * (1 - (ts - T_FIRE) / 0.12) : 0);
      grade.uniforms.fade.value = 0;
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (t > T_LAND && t < T_LAND + 0.5 ? wobble(t, T_LAND, 9, 7) * 0.08 : 0) + (ts > T_HOME && ts < T_HOME + 0.5 ? wobble(ts, T_HOME, 11, 6) * 0.05 : 0);
      cam.position.y += shake; cam.position.x += (ts > T_HOME && ts < T_HOME + 0.5 ? wobble(ts, T_HOME + 0.02, 13, 6) * 0.04 : 0);
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const whip = camAt(t)[4] || camAt(t - 1 / 30)[4]; vel.multiplyScalar(whip ? 1 : 0.2);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      composer.render();
      hud.draw(t, cam, { ts, hero, f1, f2, mom, fireA: FIRE_A, fireB: FIRE_B, chim: chimCurve, cold, freeze: freezeK(ts), RG });
    },
  };
}
