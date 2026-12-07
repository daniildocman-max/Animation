// «Зимнее убежище» — cutaway story, plasticine characters, 9:16, 30 fps. Times = voice-over times (audio/dugout_voice.mp3).
// Hero: Квакс (frog in a yellow hoodie). Tundra under shelling → hole → wooden hatch (painted white) → blown away → hinged steel hatch
// → cold → igloo chamber → campfire → smoke seen → long cooling channel → vent hidden in a snow drift → base ×3.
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
import { DugHUD } from './dugout_hud.js';
import { V3, sm, metal, box, cyl, shadowAll, makeSpade, makeMug, makeCrate, makeBunk, makeStove, makeTable, makeShelfCans, makeGarland, makeLantern, makeIgloo, makeKnife, snowMap, snowBump, iglooTex } from './snowman_models.js';
import { makeFire, makeLadder, makeRug, makeBarrel } from './well_models.js';
import { makeRoller, makeRadio } from './fridge_models.js';
import { makeFrog, makeRifle, makeWoodHatch, makeSteelHatch, makeShell, makeHalfPipe, makeDrift, makeShrub, makeMatch } from './dugout_models.js';

export const DURATION = 40.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time

// ---------- layout (section plane z = 0, ground y = 0) ----------
const SNOWB = -2.2; // snow layer bottom (permafrost below)
const R = 1.55, FL = -4.3; // igloo chamber radius / floor
const SHD = -1.9; // first hole bottom
const H = {
  SH: { x: [-0.5, 0.5], y: [SHD, 0], zd: 0.5 }, SH2: { x: [-0.5, 0.5], y: [-2.85, SHD], zd: 0.5 },
  CH: { x: [1.2, 6.2], y: [FL, FL + 0.55], zd: 0.7 }, CHV: { x: [6.2, 6.7], y: [FL, 0], zd: 0.7 },
  VU: { x: [-1.08, -0.68], y: [FL + 1.0, FL + 2.45], zd: 0.6 }, VH: { x: [-3.75, -0.68], y: [FL + 2.05, FL + 2.45], zd: 0.6 }, VV: { x: [-3.75, -3.35], y: [FL + 2.05, 0], zd: 0.6 },
  TA: { x: [-4.1, -1.2], y: [FL, FL + 1.5], zd: 1.2 }, RA: { x: [-6.0, -4.1], y: [FL, FL + 2.0], zd: 1.8 },
  LAD: { x: [-1.5, -0.6], y: [FL - 0.6, FL], zd: 1.0 }, LOW: { x: [-4.6, 4.6], y: [FL - 2.4, FL - 0.6], zd: 2.0 },
};
const BANDS = []; for (let i = 0; i < 10; i++) { const y0 = FL + i * 0.155, hw = Math.sqrt(R * R - (y0 - FL) ** 2) + 0.03; BANDS.push({ x: [-hw, hw], y: [+(FL + i * 0.155).toFixed(4), +(FL + (i + 1) * 0.155).toFixed(4)], zd: 1.6 }); }
const PIPE = [[-0.88, FL + 1.1], [-0.88, FL + 2.25], [-3.55, FL + 2.25], [-3.55, 0.75]];
const DRIFT = { x: -3.55, rx: 2.0, ry: 1.3, rz: 1.5 };
const FIRE = V3(0.62, FL, -0.7);
const CHPATH = [[FIRE.x, FL + 0.45], [1.4, FL + 0.32], [6.45, FL + 0.3], [6.45, 0.05], [6.9, 1.4], [7.4, 2.6]];
const HATCHPATH = [[FIRE.x, FL + 0.45], [0.1, FL + 1.3], [0.0, -0.4], [0.62, 0.12], [0.9, 2.0], [1.3, 5.5], [2.0, 9.0]];

// ---------- key times (voice) ----------
const T_DIG = 0.55, T_SUNK = 1.3, T_NEAR = 3.12, T_PATROL = 3.92, T_SEE = 5.28, T_HOLE = 5.96, T_HATCH = 6.4, T_WOOD = 7.82, T_PAINT = 8.58, T_SNOWC = 9.24,
  T_WIND = 10.0, T_LIFT = 10.86, T_BLOW = 11.1, T_STEEL = 12.3, T_SLAM = 13.38, T_CALM = 13.82, T_COLD = 15.44, T_DIG2 = 17.04, T_IGLU = 18.32, T_FIRE = 20.18, T_WARM = 20.98,
  T_SMOKE = 21.96, T_SEE2 = 22.46, T_SOLD2 = 23.26, T_CH = 24.26, T_FLOW = 25.38, T_COOL = 26.46, T_GONE = 27.44, T_AIR = 28.32, T_VENT = 30.32, T_MASK = 31.52, T_DRIFT = 32.22,
  T_EXP = 33.52, T_ROOMS = 33.9, T_FIN = 35.74, T_READY = 37.86;
const stateT = (t) => (DBT ? DBT : t);
// exterior (full ground, no cut) vs. section
const EXT = [[0, 1.37], [3.86, 6.34], [6.34, 9.79], [22.18, 23.79]];
const extMode = (t) => EXT.some(([a, b]) => t >= a && t < b);
// explosions: [t, x, z, size]
const BOOMS = [[0.06, -1.1, -6.0, 1.25], [0.8, 2.6, -7.5, 1.0], [1.62, -3.2, -5.0, 1.1], [2.12, 3.4, -4.2, 1.05], [T_NEAR, 1.9, -1.4, 1.35], [3.6, -3.6, -6.5, 0.9]];
const windK = (ts) => Math.max(smooth(seg(ts, T_WIND - 0.1, 10.3)) * (1 - smooth(seg(ts, 11.9, 12.3))), smooth(seg(ts, 14.0, 14.3)) * (1 - smooth(seg(ts, 15.2, 15.5))));
const cold = (ts) => smooth(seg(ts, T_COLD - 0.2, 16.0)) * (1 - smooth(seg(ts, T_IGLU, T_WARM + 0.4)));
const warmK = (ts) => smooth(seg(ts, 20.4, 21.3));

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

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [0.0, [0.9, 1.1, 3.6], [0.0, 1.1, -3.5], 50],
  [0.5, [0.95, 1.3, 2.9], [0.0, 0.8, -0.9], 50],
  [1.3, [1.0, 2.6, 2.2], [0.0, -0.6, -0.2], 46],
  [1.45, [0.0, 1.6, 13.0], [0.0, 0.4, -2.5], 46, 'whip'],
  [2.35, [0.0, 1.4, 12.2], [0.0, 0.3, -2.5], 46],
  [2.6, [1.6, -0.2, 5.6], [0.5, -0.4, -1.0], 46],
  [3.75, [1.4, -0.1, 5.2], [0.45, -0.35, -1.0], 46],
  [3.95, [2.6, 2.0, 5.6], [-4.2, 0.8, -2.8], 46, 'whip'],
  [5.35, [2.6, 2.3, 5.0], [-2.0, 0.5, -1.8], 46],
  [5.75, [0.5, 3.7, 1.9], [0.0, -1.0, -0.15], 42],
  [6.3, [0.45, 3.5, 1.7], [0.0, -1.1, -0.15], 40],
  [6.5, [1.0, 1.5, 4.4], [-0.8, 1.05, -0.6], 44, 'whip'],
  [7.6, [0.9, 1.45, 4.1], [-0.8, 1.0, -0.6], 44],
  [8.15, [-0.3, 1.5, 2.6], [-1.2, 0.25, -0.4], 42],
  [9.1, [-0.2, 1.6, 2.7], [-1.0, 0.2, -0.4], 42],
  [9.5, [0.1, 4.6, 2.2], [-0.2, 0.0, -0.4], 42],
  [9.75, [0.1, 4.7, 2.1], [-0.2, 0.0, -0.45], 42],
  [9.95, [1.4, -0.35, 3.7], [0.15, -0.65, -0.4], 44, 'whip'],
  [10.9, [1.4, -0.3, 3.6], [0.15, -0.55, -0.4], 44],
  [11.85, [1.9, 0.6, 4.6], [0.6, 0.5, -0.5], 46],
  [12.2, [-1.2, 0.05, 3.7], [-0.05, -0.15, -0.35], 44],
  [13.3, [-1.1, 0.0, 3.5], [-0.05, -0.2, -0.35], 44],
  [13.9, [1.2, 0.2, 3.8], [0.1, -0.4, -0.4], 44],
  [15.3, [1.1, 0.15, 3.5], [0.1, -0.45, -0.4], 44],
  [15.7, [0.55, -0.85, 2.25], [0.0, -1.05, -0.25], 40],
  [16.7, [0.5, -0.85, 2.1], [0.0, -1.05, -0.25], 40],
  [17.3, [1.0, -1.6, 5.0], [0.0, -2.4, -0.5], 46],
  [18.3, [0.9, -2.6, 5.4], [0.0, -3.3, -0.6], 46],
  [19.5, [0.8, -2.8, 4.6], [0.0, -3.45, -0.6], 44],
  [21.3, [0.85, -3.2, 3.6], [0.15, -3.65, -0.6], 42],
  [21.85, [0.8, -3.1, 3.7], [0.15, -3.55, -0.6], 42],
  [22.3, [1.2, 2.0, 8.8], [-0.7, 2.6, -2.0], 48, 'whip'],
  [23.75, [1.0, 1.9, 8.2], [-0.8, 2.4, -2.0], 48],
  [23.95, [2.6, -3.2, 5.6], [1.9, -3.8, -0.6], 46, 'whip'],
  [24.4, [2.7, -3.2, 5.4], [2.0, -3.8, -0.6], 46],
  [25.3, [2.0, -3.3, 6.0], [2.0, -3.8, -0.7], 46],
  [27.0, [5.4, -3.1, 6.2], [5.4, -3.6, -0.7], 46],
  [27.35, [5.6, 1.2, 5.4], [4.7, 0.6, -1.2], 44],
  [28.25, [5.4, 1.2, 5.1], [4.6, 0.6, -1.2], 44],
  [28.5, [-0.9, -3.25, 4.4], [-0.3, -3.75, -0.6], 44, 'whip'],
  [30.0, [-1.0, -3.2, 4.3], [-0.4, -3.7, -0.6], 44],
  [30.7, [-2.2, -1.9, 7.2], [-2.2, -2.3, -0.6], 46],
  [31.4, [-2.4, -1.4, 7.6], [-2.4, -1.8, -0.6], 46],
  [32.1, [-2.6, -0.4, 8.6], [-2.8, -1.0, -0.8], 48],
  [33.4, [-2.6, -0.3, 8.4], [-2.8, -0.9, -0.8], 48],
  [33.75, [0.0, -2.2, 19.5], [0.0, -3.0, -1.0], 48, 'whip'],
  [35.7, [0.0, -2.3, 18.8], [0.0, -3.0, -1.0], 48],
  [38.2, [0.5, -2.7, 7.4], [0.0, -3.5, -0.8], 46],
  [40.5, [0.45, -3.0, 4.6], [0.0, -3.55, -0.7], 44],
];
function camAt(t) {
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const BEATS = [0.06, T_DIG, T_NEAR, T_SEE, T_HATCH, T_PAINT, T_BLOW, T_SLAM, T_COLD, T_IGLU, T_FIRE, T_SEE2, T_CH, T_VENT, T_MASK, T_EXP, T_FIN, T_READY];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  renderer.localClippingEnabled = true; renderer.toneMappingExposure = 0.9;
  const CLIP = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.004); const clip = [CLIP]; // keeps z <= 0.004 (section); constant 1e4 = off
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xd4e0ee, 34, 120);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- materials ----------
  const tSoil = TX.soil(7, '#7a6250');
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const sMap = snowMap(), sBump = snowBump();
  const snowGM = new THREE.MeshStandardMaterial({ map: sMap, bumpMap: sBump, bumpScale: 1.5, vertexColors: true, roughness: 0.85 });
  const depthCol = (x, y, z, top) => top ? new THREE.Color(0xffffff) : y > SNOWB + 0.001 ? new THREE.Color().lerpColors(new THREE.Color(0xd2e2f4), new THREE.Color(0x7a9ccc), clamp(-y / 2.2) ** 0.85).multiplyScalar(lerp(1, 0.62, clamp(Math.abs(z) / 0.5))) : new THREE.Color().lerpColors(new THREE.Color(0x8a7868), new THREE.Color(0x4a3a30), clamp((-y + SNOWB) / 7)).multiplyScalar(lerp(1, 0.78, clamp(Math.abs(z) / 0.6)));
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.4, colorFn = depthCol) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = colorFn(x, Math.min(y, (y0 + y1) / 2 + (y - (y0 + y1) / 2) * 0.999), z, ay > 0.5 && n.getY(i) > 0 && y > -0.01); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g;
  }

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x7ab0e4) }, hor: { value: new THREE.Color(0xe6eef6) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(0.97), smoothstep(0.45,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.6); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xdce8ff, 0x8a98b8, 0.8); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3; }
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.1); sun.position.set(-9, 16, 13); sun.target.position.set(0, -1, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -12, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.5); fill.position.set(6, 3, 20); scene.add(fill);
  const frontFill = new THREE.DirectionalLight(0xfff0e0, 0.0); frontFill.position.set(2, 5, 20); scene.add(frontFill);
  const fireL = new THREE.PointLight(0xff9a50, 0, 6, 1.4); fireL.position.set(FIRE.x, FL + 0.5, -0.4); scene.add(fireL);
  const boomL = new THREE.PointLight(0xffa050, 0, 14, 1.6); scene.add(boomL);
  const roomL = [V3(-5.05, FL + 1.5, -0.8), V3(-2.4, FL - 1.0, -0.8), V3(2.4, FL - 1.0, -0.8), V3(-0.6, FL + 1.1, -0.5)].map((p) => { const l = new THREE.PointLight(0xffc880, 0, 6, 1.4); l.position.copy(p); scene.add(l); return l; });

  // ---------- ground (section) ----------
  const G = new THREE.Group(); scene.add(G);
  const holes = [...Object.values(H), ...BANDS];
  { const X0 = -40, X1 = 40, Y0 = -12, Y1 = 0, ZN = -2.6;
    const xs = [...new Set([X0, X1, ...holes.flatMap((h) => h.x)])].sort((a, b) => a - b), ys = [...new Set([Y0, Y1, SNOWB, ...holes.flatMap((h) => h.y)])].sort((a, b) => a - b);
    const ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 1e-4;
    const faces = (x0, x1, y0, y1, zd) => { const g = boxGeo(x0, x1, y0, y1, ZN, -zd); const keep = [true, true, y1 === 0 || holes.some((h) => Math.abs(h.y[0] - y1) < 1e-6 && ov(h.x[0], h.x[1], x0, x1)), holes.some((h) => Math.abs(h.y[1] - y0) < 1e-6 && ov(h.x[0], h.x[1], x0, x1)), true, false];
      const idx = []; g.groups.forEach((gr, i) => { if (keep[i]) for (let k = gr.start; k < gr.start + gr.count; k++) idx.push(g.index.getX(k)); }); g.setIndex(idx); g.clearGroups(); return g; };
    const gs = [], gd = [];
    for (let j = 0; j < ys.length - 1; j++) { let run = null; const my = (ys[j] + ys[j + 1]) / 2; const tgt = my > SNOWB ? gs : gd;
      const flush = () => { if (run) tgt.push(faces(run.x0, run.x1, ys[j], ys[j + 1], run.zd)); run = null; };
      for (let i = 0; i < xs.length - 1; i++) { const mx = (xs[i] + xs[i + 1]) / 2; let zd = 0; for (const h of holes) if (mx > h.x[0] && mx < h.x[1] && my > h.y[0] && my < h.y[1]) zd = Math.max(zd, h.zd);
        if (run && run.zd === zd) run.x1 = xs[i + 1]; else { flush(); run = { x0: xs[i], x1: xs[i + 1], zd }; } }
      flush(); }
    { const g = new THREE.PlaneGeometry(X1 - X0, 40 + ZN, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0, (ZN - 40) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.4, p.getZ(i) / 2.4);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); gs.push(g); }
    const sMesh = new THREE.Mesh(mergeGeometries(gs), snowGM); sMesh.receiveShadow = true; G.add(sMesh);
    const dMesh = new THREE.Mesh(mergeGeometries(gd), soilM); dMesh.receiveShadow = true; G.add(dMesh); }
  // stones / ice lenses / roots in the section face
  { const r = rng(21); const stoneM = sm(0x8a8478, { flatShading: true, roughness: 0.9 }); const iceM = sm(0xd8ecff, { roughness: 0.2, flatShading: true });
    const inHole = (x, y, pad = 0.15) => holes.some((h) => x > h.x[0] - pad && x < h.x[1] + pad && y > h.y[0] - pad && y < h.y[1] + pad) || Math.hypot(x, y - FL) < R + 0.15;
    for (let i = 0; i < 320; i++) { const x = -14 + r() * 28, y = -0.2 - Math.pow(r(), 1.1) * 11; if (inHole(x, y)) continue; const deep = y < SNOWB; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(deep ? 0.03 + r() * 0.09 : 0.02 + r() * 0.04, 0), deep && r() > 0.3 ? stoneM : iceM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; if (deep && r() > 0.7) st.scale.set(2.5, 0.5, 0.5); G.add(st); }
    for (let k = 0; k < 4; k++) { const y = -0.42 - k * 0.45; const pts = []; for (let i = 0; i <= 80; i++) { const x = -20 + i * 0.5; pts.push(V3(x, y + Math.sin(x * 0.7 + k) * 0.06, 0.003)); }
      const segs = []; let cur = []; for (const p of pts) { if (inHole(p.x, p.y, 0.05)) { if (cur.length > 1) segs.push(cur); cur = []; } else cur.push(p); } if (cur.length > 1) segs.push(cur);
      for (const s of segs) { const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(s), s.length * 2, 0.012, 4), sm(0xc8d8ee, { roughness: 0.9 })); l.scale.z = 0.3; G.add(l); } }
    // permafrost boundary: wavy dark line
    { const pts = []; for (let i = 0; i <= 160; i++) { const x = -20 + i * 0.25; pts.push(V3(x, SNOWB + Math.sin(x * 1.3) * 0.04, 0.004)); } const segs = []; let cur = []; for (const p of pts) { if (inHole(p.x, p.y, 0.05)) { if (cur.length > 1) segs.push(cur); cur = []; } else cur.push(p); } if (cur.length > 1) segs.push(cur);
      for (const s of segs) { const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(s), s.length * 2, 0.02, 4), sm(0x5a4636, { roughness: 0.9 })); l.scale.z = 0.3; G.add(l); } }
    const bone = new THREE.Group(); const bm = sm(0xf0ead8); cyl(bone, 0.04, 0.04, 0.5, bm, 0, 0, 0, 10).rotation.z = Math.PI / 2; for (const s of [-1, 1]) for (const d of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), bm); b.position.set(s * 0.27, d * 0.04, 0); bone.add(b); } bone.position.set(5.0, -8.6, 0.0); bone.rotation.z = 0.3; G.add(bone); }
  // tundra surface: drifts, dry shrubs, rocks, distant hills, a few far pines
  { const r = rng(4); const dM = new THREE.MeshStandardMaterial({ map: sMap, bumpMap: sBump, bumpScale: 1.2, roughness: 0.85 });
    for (let i = 0; i < 30; i++) { const x = -18 + r() * 36, z = -3.0 - r() * 18; if (Math.abs(x) < 8 && z > -8) continue; const d = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), dM); d.position.set(x, -0.15, z); d.scale.set(1 + r() * 2.5, 0.3 + r() * 0.25, 1 + r() * 1.5); d.receiveShadow = true; G.add(d); }
    for (let i = 0; i < 40; i++) { const x = -16 + r() * 32, z = -2.8 - r() * 14; const s = makeShrub(i + 5); s.position.set(x, 0, z); s.scale.setScalar(0.7 + r() * 0.8); G.add(s); }
    const rockM = sm(0x6a6a72, { flatShading: true, roughness: 0.9 }); for (let i = 0; i < 14; i++) { const x = -15 + r() * 30, z = -3.5 - r() * 14; const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2 + r() * 0.35, 0), rockM); rk.position.set(x, 0.02, z); rk.scale.y = 0.5; rk.rotation.y = r() * 3; rk.castShadow = true; G.add(rk); const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), dM); cap.position.copy(rk.position).add(V3(0, 0.05, 0)); cap.scale.set(rk.geometry.parameters.radius * 0.9, 0.12, rk.geometry.parameters.radius * 0.9); G.add(cap); }
    const hM = new THREE.MeshStandardMaterial({ color: 0xf0f4fc, roughness: 0.9 });
    for (let i = 0; i < 8; i++) { const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), hM); hl.position.set(-70 + i * 20 + r() * 8, -5, -50 - r() * 30); hl.scale.set(20 + r() * 14, 8 + r() * 6, 10); G.add(hl); }
    const pineM = sm(0x2f4a3a, { flatShading: true, roughness: 0.9 }); for (let i = 0; i < 16; i++) { const h = 2 + r() * 2; const p = new THREE.Mesh(new THREE.ConeGeometry(h * 0.22, h, 7), pineM); p.position.set(-40 + r() * 80, h / 2, -28 - r() * 14); G.add(p); } }
  G.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.receiveShadow = true; });
  const mergeStatic = (root) => { root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(); const byMat = new Map(); const kill = [];
    root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.material.vertexColors || !o.visible || o.parent && !o.parent.visible) return; let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.morphAttributes = {};
      const e = byMat.get(o.material) || { geos: [], cast: false, ro: o.renderOrder }; e.geos.push(g); e.cast = e.cast || o.castShadow; byMat.set(o.material, e); kill.push(o); });
    for (const o of kill) o.parent.remove(o);
    for (const [mat, e] of byMat) { const m = new THREE.Mesh(mergeGeometries(e.geos), mat); m.castShadow = e.cast; m.receiveShadow = true; m.renderOrder = e.ro; root.add(m); } };
  mergeStatic(G);
  // front half of the ground (exterior shots): solid except the first hole
  const FRONT = new THREE.Group(); scene.add(FRONT);
  { const gs = [boxGeo(-40, -0.5, -12, 0, 0, 30), boxGeo(0.5, 40, -12, 0, 0, 30), boxGeo(-0.5, 0.5, -12, SHD, 0, 0.5), boxGeo(-0.5, 0.5, -12, 0, 0.5, 30)]; const m = new THREE.Mesh(mergeGeometries(gs), snowGM); m.receiveShadow = true; FRONT.add(m);
    const r = rng(9); const dM = new THREE.MeshStandardMaterial({ map: sMap, roughness: 0.85 }); for (let i = 0; i < 12; i++) { const x = -12 + r() * 24, z = 3 + r() * 10; if (Math.abs(x) < 2.5 && z < 6) continue; const d = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), dM); d.position.set(x, -0.15, z); d.scale.set(1.2 + r(), 0.3, 1 + r()); FRONT.add(d); }
    for (let i = 0; i < 16; i++) { const s = makeShrub(60 + i); const x = -10 + r() * 20, z = 1.2 + r() * 8; if (Math.abs(x) < 1.2 && z < 3) continue; s.position.set(x, 0, z); FRONT.add(s); } mergeStatic(FRONT); }

  // ---------- fills (dug out over time) ----------
  const fills = []; const mkFill = (h, dir, t0, t1, z0 = -h.zd, z1 = 0, parent = scene) => { const geo = boxGeo(h.x[0], h.x[1], h.y[0], h.y[1], z0, z1); const ax = dir === 'x+' ? h.x[1] : dir === 'x-' ? h.x[0] : 0, ay = dir === 'y-' ? h.y[0] : dir === 'y+' ? h.y[1] : 0;
    geo.translate(-ax, -ay, 0); const m = new THREE.Mesh(geo, (h.y[0] + h.y[1]) / 2 > SNOWB ? snowGM : soilM); m.position.set(ax, ay, 0); m.castShadow = true; m.receiveShadow = true; parent.add(m); fills.push({ dir, t0, t1, m }); return m; };
  mkFill(H.SH, 'y-', 0.6, 1.3); mkFill(H.SH, 'y-', 0.6, 1.3, 0, 0.5, FRONT);
  mkFill({ x: H.SH2.x, y: [SNOWB, SHD], zd: 0.5 }, 'y-', 17.1, 17.3); mkFill({ x: H.SH2.x, y: [H.SH2.y[0], SNOWB], zd: 0.5 }, 'y-', 17.28, 17.5);
  BANDS.forEach((b, i) => { const t0 = 17.48 + (9 - i) * 0.075; mkFill(b, 'y-', t0, t0 + 0.12); });
  mkFill(H.CH, 'x+', 24.35, 25.0); mkFill({ x: H.CHV.x, y: [FL, SNOWB], zd: 0.7 }, 'y+', 24.98, 25.18); mkFill({ x: H.CHV.x, y: [SNOWB, 0], zd: 0.7 }, 'y+', 25.15, 25.32);
  mkFill(H.VU, 'y+', 30.3, 30.45); mkFill(H.VH, 'x-', 30.43, 30.62); mkFill({ x: H.VV.x, y: [H.VV.y[0], SNOWB], zd: 0.6 }, 'y+', 30.6, 30.8); mkFill({ x: H.VV.x, y: [SNOWB, 0], zd: 0.6 }, 'y+', 30.78, 30.95);
  mkFill(H.TA, 'x-', 33.9, 34.2); mkFill(H.RA, 'x-', 34.15, 34.55); mkFill(H.LAD, 'y-', 34.2, 34.35); mkFill({ x: [-4.6, -0.8], y: H.LOW.y, zd: 2.0 }, 'x-', 34.35, 34.85); mkFill({ x: [-0.8, 4.6], y: H.LOW.y, zd: 2.0 }, 'x+', 34.4, 34.9);
  // igloo chamber
  const IU = { openL: { value: 0 }, openR: { value: 0 }, openV: { value: 0 }, buildY: { value: -10 }, holeR: { value: 0.52 }, holeY: { value: FL + Math.sqrt(R * R - 0.52 * 0.52) - 0.02 } };
  { const rg = new THREE.RingGeometry(R - 0.01, R + 0.22, 64, 1, 0, Math.PI); const p = rg.attributes.position; const cols = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const c = depthCol(p.getX(i), p.getY(i) + FL, 0, false); cols.set([c.r, c.g, c.b], i * 3); } rg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    IU.backMat = new THREE.MeshStandardMaterial({ map: sMap, vertexColors: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 }); IU.backMat.onBeforeCompile = (sh) => { sh.uniforms.holeR = IU.holeR; sh.uniforms.holeY = IU.holeY; sh.uniforms.openL = IU.openL; sh.uniforms.openR = IU.openR; sh.uniforms.openV = IU.openV; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float holeR, holeY, openL, openR, openV;').replace('void main() {', 'void main() {\n if ((abs(vWP.x) < holeR && vWP.y > holeY) || (vWP.y < ' + (FL + 1.51).toFixed(2) + ' && vWP.x < -1.15 && openL > 0.5) || (vWP.y < ' + (FL + 0.56).toFixed(2) + ' && vWP.x > 1.15 && openR > 0.5) || (vWP.y > ' + (FL + 0.98).toFixed(2) + ' && vWP.x > -1.1 && vWP.x < -0.66 && openV > 0.5)) discard;'); }; IU.backGeo = rg; }
  const igloo = makeIgloo(R, 0.22, IU); igloo.position.set(0, FL, 0); scene.add(igloo); igloo.remove(igloo.userData.back); const iglooBack = new THREE.Mesh(IU.backGeo, IU.backMat); iglooBack.position.set(0, FL, 0.006); scene.add(iglooBack);
  // igloo openings: discard the shell where the channel / vent / tunnel leave the dome
  igloo.traverse((o) => { if (!o.isMesh) return; const prev = o.material.onBeforeCompile; o.material.onBeforeCompile = (sh) => { prev(sh); sh.fragmentShader = sh.fragmentShader.replace('if (vWP.y > buildY', `if ((vWP.y < ${(FL + 1.51).toFixed(2)} && vWP.x < -1.0 && openL > 0.5) || (vWP.y < ${(FL + 0.56).toFixed(2)} && vWP.x > 1.0 && openR > 0.5) || (vWP.y > ${(FL + 0.98).toFixed(2)} && vWP.x > -1.1 && vWP.x < -0.66 && openV > 0.5)) discard; if (vWP.y > buildY`).replace('uniform float buildY', 'uniform float openL, openR, openV, buildY'); sh.uniforms.openL = IU.openL; sh.uniforms.openR = IU.openR; sh.uniforms.openV = IU.openV; }; o.material.customProgramCacheKey = () => 'iglooD' + o.material.side; });
  // rooms (back walls + floors) — appear with the expansion
  const iT = iglooTex(5, 10); iT.wrapS = iT.wrapT = THREE.RepeatWrapping; const pl = TX.planks(4); const plankM = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.8 }); plankM.map.repeat.set(2, 1);
  const ROOMS = new THREE.Group(); scene.add(ROOMS);
  const roomBack = (h, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(h.x[1] - h.x[0], h.y[1] - h.y[0]), mat); m.position.set((h.x[0] + h.x[1]) / 2, (h.y[0] + h.y[1]) / 2, -h.zd + 0.01); m.receiveShadow = true; ROOMS.add(m); return m; };
  const iceWallM = (rx, ry) => { const t = iT.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, color: 0xf0f6ff }); };
  roomBack(H.RA, iceWallM(1.6, 1.2)); roomBack(H.TA, iceWallM(2, 0.6));
  { const wT = TX.planks(6); const m = new THREE.MeshStandardMaterial({ map: wT.map, roughness: 0.85 }); m.map.repeat.set(4, 1.2); roomBack(H.LOW, m); }
  const floor = (h, mat) => { const f = new THREE.Mesh(new THREE.BoxGeometry(h.x[1] - h.x[0], 0.04, h.zd), mat); f.position.set((h.x[0] + h.x[1]) / 2, h.y[0] + 0.02, -h.zd / 2); f.receiveShadow = true; ROOMS.add(f); };
  floor(H.RA, plankM); floor(H.LOW, plankM);

  // ---------- props ----------
  const pops = []; const pop = (obj, t0, parent = scene) => { parent.add(obj); pops.push({ obj, t0, s: obj.scale.clone() }); return obj; };
  const bunk = pop(makeBunk(), 34.6); bunk.position.set(-5.0, FL + 0.04, -1.25); bunk.scale.setScalar(0.85);
  const lantA = pop(makeLantern(), 34.7); lantA.position.set(-4.35, FL + 0.04, -0.6);
  const table = pop(makeTable(), 34.95); table.position.set(-3.1, FL - 2.36, -1.0);
  const shelf = pop(makeShelfCans(), 35.0); shelf.position.set(-1.7, FL - 2.36, -1.75);
  const stove = pop(makeStove(), 35.05); stove.position.set(-4.0, FL - 2.36, -1.55);
  const crates = []; [[1.6, -1.5, 'ПОДПИШИСЬ', 0], [2.35, -1.45, 'ЕДА', 0], [1.95, -1.5, null, 0.45], [3.7, -1.4, 'ДРОВА', 0]].forEach(([x, z, l, y], i) => { const c = pop(makeCrate(0.62, 0.45, 0.48, l), 35.0 + i * 0.06); c.position.set(x, FL - 2.36 + y, z); c.rotation.y = (hash(i + 3) - 0.5) * 0.3; crates.push(c); });
  const barrels = [3.1, 4.15].map((x, i) => { const b = pop(makeBarrel(), 35.15 + i * 0.05); b.position.set(x, FL - 2.36, -0.9 - i * 0.6); return b; });
  const lanterns = [V3(-3.1, FL - 2.36 + 0.73, -1.0), V3(2.35, FL - 2.36 + 0.45, -1.2)].map((p, i) => { const l = pop(makeLantern(), 35.1 + i * 0.05); l.position.copy(p); return l; });
  const garl = [pop(makeGarland(-4.5, 4.5, FL - 0.72, -1.95, 24), 35.2), pop(makeGarland(-5.9, -4.2, FL + 1.8, -1.75, 8), 34.75)];
  const ladder2 = pop(makeLadder(2.4), 34.35); ladder2.position.set(-1.05, FL - 2.36, -0.5);
  const ladder = pop(makeLadder(4.25), 19.35); ladder.position.set(0.36, FL, -0.25); ladder.rotation.y = Math.PI / 2;
  const doorFrame = (x, y0, h, w, z, rot = 0) => { const g = new THREE.Group(); const wm = new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.8 });
    for (const sx of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, h, 0.14), wm); post.position.set(sx * w / 2, h / 2, 0); g.add(post); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.13, 0.16), wm); top.position.y = h; g.add(top); g.position.set(x, y0, z); g.rotation.y = rot; shadowAll(g); return g; };
  const doorA = pop(doorFrame(-1.3, FL, 1.42, 0.0, -0.08, Math.PI / 2), 34.25); doorA.children[0].position.x = -0.55; doorA.children[1].position.x = 0.55; doorA.children[2].geometry = new THREE.BoxGeometry(1.32, 0.13, 0.16);
  const doorB = pop(doorFrame(-4.1, FL, 1.42, 0.0, -0.08, Math.PI / 2), 34.5); doorB.children[0].position.x = -0.55; doorB.children[1].position.x = 0.55; doorB.children[2].geometry = new THREE.BoxGeometry(1.32, 0.13, 0.16);
  const lantT = pop(makeLantern(), 34.6); lantT.position.set(-2.65, FL + 0.04, -0.85);
  const radio = pop(makeRadio(), 35.3); radio.position.set(-1.1, FL + 0.04, -1.1); radio.rotation.y = 0.4;
  const rug = makeRug(0.85); rug.position.set(0.05, FL + 0.012, -0.7); scene.add(rug);
  const fire = makeFire(); fire.position.copy(FIRE); scene.add(fire);
  const spade = makeSpade(); const roller = makeRoller(); scene.add(roller); const mug = makeMug(); const match = makeMatch();
  const iceBlock = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.2), new THREE.MeshStandardMaterial({ color: 0xe8f2ff, roughness: 0.5 }));
  // hatches
  const PU = { paintX: { value: -9 }, paintOn: { value: 0 } };
  const wood = makeWoodHatch(PU, clip); scene.add(wood);
  const steel = makeSteelHatch(clip); scene.add(steel); steel.position.set(-0.6, 0, 0);
  const snowCap = new THREE.Mesh((() => { const g = new THREE.SphereGeometry(1, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setXYZ(i, Math.sign(x) * Math.min(1, Math.abs(x) * 1.25) * 0.66, p.getY(i), Math.sign(z) * Math.min(1, Math.abs(z) * 1.25) * 0.66); } g.computeVertexNormals(); return g; })(), (() => { const m = new THREE.MeshStandardMaterial({ map: sMap, bumpMap: sBump, bumpScale: 1.2, roughness: 0.85, clippingPlanes: clip, side: THREE.DoubleSide }); return m; })());
  snowCap.position.set(0.6, 0.08, 0); snowCap.castShadow = true; steel.add(snowCap);
  // vent pipe + drift
  const pipe = makeHalfPipe(PIPE, 0.12); scene.add(pipe);
  const capM = new THREE.MeshStandardMaterial({ map: sMap, vertexColors: true, roughness: 0.85 });
  const drift = makeDrift(DRIFT.rx, DRIFT.ry, DRIFT.rz, new THREE.MeshStandardMaterial({ map: sMap, bumpMap: sBump, bumpScale: 1.4, roughness: 0.85 }), capM, [PIPE[2][0] - DRIFT.x - 0.14, PIPE[2][0] - DRIFT.x + 0.14, 0.75 + 0.36], clip); drift.position.set(DRIFT.x, 0, 0); scene.add(drift);
  // artillery: shells + scorch decals
  const shells = BOOMS.map(() => { const s = makeShell(); s.scale.setScalar(1.6); scene.add(s); return s; });
  const scorchT = canvasTex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(30,26,24,0.95)'); gr.addColorStop(0.45, 'rgba(60,50,44,0.75)'); gr.addColorStop(0.75, 'rgba(110,100,95,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(40,34,30,0.5)'; const a = r() * 6.28, d = 60 + r() * 60; g.beginPath(); g.arc(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, 3 + r() * 8, 0, 7); g.fill(); } });
  const scorches = BOOMS.map(([, x, z, s]) => { const m = new THREE.Mesh(new THREE.CircleGeometry(1.3 * s, 32), new THREE.MeshStandardMaterial({ map: scorchT, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); scene.add(m); return m; });

  // ---------- particles ----------
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const mkPuff = () => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xffffff, transparent: true, opacity: 1, depthWrite: false })); p.visible = false; scene.add(p); return p; };
  const puffs = []; for (let i = 0; i < 200; i++) puffs.push(mkPuff());
  const glowT = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.3, 'rgba(255,170,80,0.8)'); gr.addColorStop(1, 'rgba(255,110,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const glows = []; for (let i = 0; i < 8; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.visible = false; scene.add(s); glows.push(s); }
  const heatGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.5 })); scene.add(heatGlow);
  const chunks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 0), sm(0xffffff, { roughness: 0.8, flatShading: true }), 220); chunks.frustumCulled = false; chunks.castShadow = true; scene.add(chunks);
  const cWhite = new THREE.Color(0xf4f8ff), cDirt = new THREE.Color(0x5a4636), cDark = new THREE.Color(0x2a2622);
  const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffd080, toneMapped: false }), 30); sparks.frustumCulled = false; scene.add(sparks);
  const SNF = 2600; const snowPts = new THREE.BufferGeometry(); { const r = rng(31); const a = new Float32Array(SNF * 3); for (let i = 0; i < SNF; i++) { a[i * 3] = r(); a[i * 3 + 1] = r(); a[i * 3 + 2] = r(); } snowPts.setAttribute('seed', new THREE.BufferAttribute(a, 3)); snowPts.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SNF * 3), 3)); }
  const flakeT = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const snowFall = new THREE.Points(snowPts, new THREE.PointsMaterial({ map: flakeT, size: 0.05, transparent: true, depthWrite: false, opacity: 0.9 })); snowFall.frustumCulled = false; scene.add(snowFall);

  // ---------- characters ----------
  const hero = makeFrog(Char3D); scene.add(hero.group); hero.group.scale.setScalar(0.74);
  const mkSoldier = (o) => { const s = new Char3D({ smooth: true, coat: '#4f5a44', pants: '#3e4636', shoes: '#2a2a2a', sole: '#141414', hat: 'helmet', hatColor: '#4a5440', coatLen: 0.3, buttons: '#2a2a1a', cuff: '#3e4636', skin: '#e8b48a', hair: '#3a2a1a', scarf: '#8a8a80', ...o }); scene.add(s.group); s.group.scale.setScalar(0.82);
    box(s.hips, 0.5, 0.07, 0.36, sm(0x2a2218), 0, 0.06, 0, 0.02); box(s.hips, 0.08, 0.07, 0.03, metal(0xc8a040), 0, 0.06, 0.18);
    const rf = makeRifle(); rf.position.set(0.02, 0.35, -0.2); rf.rotation.set(0.1, 0, 0.7); s.spine.add(rf); return s; };
  const s1 = mkSoldier({ stubble: true }), s2 = mkSoldier({ mustache: '#3a2a1a' }), s3 = mkSoldier({ skin: '#f0c49c', beard: null });
  const SOLD = [s1, s2, s3];
  const people = [hero, ...SOLD];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = m.map === clayTone ? 6.0 : 2.0; m.roughness = Math.max(0.3, m.roughness === 0.25 ? 0.3 : 0.5); m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); };
  holdIn(spade, hero, 1, 0.35); hero.hands[0].add(mug); mug.position.set(0, -0.08, 0.06); hero.hands[1].add(match); match.position.set(0, -0.06, 0.05);
  hero.hands[1].add(iceBlock); iceBlock.position.set(0.12, -0.12, 0.08);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.8; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.3, 0.5, 0.88); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new DugHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), UP = V3(0, 1, 0), DN = V3(0, -1, 0);

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  const CROSS = { legR: [1.45, 0.55], legL: [1.45, 0.55], kneeR: 2.4, kneeL: 2.4, hipY: -0.86, footR: 0.4, footL: 0.4 };
  const KNEEL = { legR: [-0.15, 0.06], kneeR: 1.75, legL: [1.35, 0.06], kneeL: 1.4, hipY: -0.46, spine: [0.25, 0, 0] };
  const DIGDOWN = (ts) => { const sw = Math.sin(ts * 13); return { spine: [0.45 + sw * 0.12, 0, 0], armR: [0.9 + sw * 0.35, 0.15, 0], elbowR: 0.5, armL: [0.7 + sw * 0.35, -0.05, 0], elbowL: 0.7, kneeR: 0.5, kneeL: 0.5, hipY: -0.1, legR: [0.35, 0.08], legL: [0.45, 0.08], head: [0.15, 0, 0] }; };
  const heroDigY = (ts) => ts < 2 ? -1.9 * smooth(seg(ts, 0.6, 1.3)) : lerp(SHD, FL, smooth(seg(ts, 17.12, 18.2)));
  const hatchK = (ts) => smooth(seg(ts, 9.38, 9.66)); // wooden hatch sliding over the hole
  const steelAng = (ts) => ts < 13.05 ? 1.9 : lerp(1.9, 0, easeIn(seg(ts, 13.05, T_SLAM)));

  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; spade.visible = false; mug.visible = false; match.visible = false; iceBlock.visible = false; roller.visible = false;
    hero.group.rotation.set(0, 0, 0); hero.look = [0, 0]; let blinkOK = true;
    if (ts < T_DIG) { // sprint toward the camera, blast behind
      const u = ts / T_DIG; place(hero, lerp(0.35, 0, u), Math.abs(Math.sin(ts * 15)) * 0.08 + Math.max(0, Math.sin(seg(ts, 0.08, 0.4) * Math.PI)) * 0.25, lerp(-6.5, -0.25, u * (1.6 - 0.6 * u)), -0.05);
      p = { ...walkPose(ts * 15, 0.8, 1), head: [-0.15, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; blinkOK = false;
      if (ts < 0.4) { const k = Math.sin(seg(ts, 0.06, 0.4) * Math.PI); p.armR = [2.4 * k + p.armR[0] * (1 - k), -0.8 * k, 0]; p.armL = [2.4 * k + p.armL[0] * (1 - k), -0.8 * k, 0]; }
    } else if (ts < 1.4) { // frantic digging straight down
      place(hero, 0, heroDigY(ts), -0.25, 0); spade.visible = true; p = DIGDOWN(ts * 1.7); f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; blinkOK = false;
    } else if (ts < T_PATROL) { // sitting tight in the hole; explosion nearby at T_NEAR
      place(hero, 0, SHD, -0.25, 0); p = { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0], head: [-0.1, Math.sin(ts * 2) * 0.2, 0] }; f = { eyes: 'open', mouth: 'smile' };
      if (ts > T_NEAR - 0.1 && ts < 3.6) { const k = smooth(seg(ts, T_NEAR - 0.1, T_NEAR + 0.05)) * (1 - smooth(seg(ts, 3.45, 3.6))); p = { armR: [2.4 * k, -0.6 * k, 0], elbowR: 2.0 * k, armL: [2.4 * k, -0.6 * k, 0], elbowL: 2.0 * k, spine: [0.3 * k, 0, 0], head: [0.4 * k, 0, 0], kneeR: 0.6 * k, kneeL: 0.6 * k, hipY: -0.12 * k, legR: [0.3 * k, 0.05], legL: [0.3 * k, 0.05] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; }
      if (ts >= 3.6) { p = { armR: [1.3, 0.3, 0], elbowR: 1.3, armL: [0.2, 0.15, 0], head: [0, 0, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_HATCH) { // spotted: looking up from the hole
      place(hero, 0, SHD, -0.25, 0); p = { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0], head: [-0.55, 0, 0] }; hero.look = [0, 0.3]; f = { eyes: 'open', mouth: 'flat' };
      if (ts > T_SEE + 0.3) { f = { eyes: 'wide', mouth: 'o', brow: 'worried' }; p.armR = [0.6, 0.6, 0]; p.elbowR = 1.6; p.armL = [0.6, 0.6, 0]; p.elbowL = 1.6; }
    } else if (ts < 9.2) { // outside: hatch overhead → lay it down → paint
      if (ts < 8.2) { place(hero, -1.25, 0, -0.75, 0.15); const lift = smooth(seg(ts, T_HATCH, 6.75)); p = { armR: [lerp(0.3, 2.75, lift), lerp(0.2, -0.8, lift), 0], elbowR: lerp(0.3, 0.55, lift), armL: [lerp(0.3, 2.75, lift), lerp(0.2, -0.8, lift), 0], elbowL: lerp(0.3, 0.55, lift), head: [-0.15, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: null };
        if (ts > 7.75) { const k = smooth(seg(ts, 7.75, 8.2)); p = mixPose(p, { armR: [1.1, 0.25, 0], elbowR: 0.3, armL: [1.1, 0.25, 0], elbowL: 0.3, spine: [0.45, 0, 0], kneeR: 0.4, kneeL: 0.4, hipY: -0.08 }, k); } }
      else { const u = seg(ts, T_PAINT, 9.12); place(hero, lerp(-1.85, -0.75, u), 0, -1.15, 0); roller.visible = ts > 8.3; p = { armR: [1.2, 0.05, 0], elbowR: 0.35, armL: [1.2, -0.05, 0], elbowL: 0.35, spine: [0.3 + Math.sin(ts * 14) * 0.04, 0, 0], head: [0.35, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
    } else if (ts < T_WIND) { // hop into the hole
      const u = seg(ts, 9.2, 9.45); place(hero, lerp(-0.75, 0, u), u < 1 ? Math.sin(u * Math.PI) * 0.5 - u * u * 1.9 : SHD, lerp(-1.15, -0.25, u), 0); p = { armR: [2.6, -0.8, 0], armL: [2.6, -0.8, 0], legR: [0.5, 0.1], legL: [0.2, 0.1], kneeR: 0.9, kneeL: 0.6 }; f = { eyes: 'happy', mouth: 'grin' };
      if (u >= 1) { p = { armR: [2.7, -0.75, 0], elbowR: 0.5, armL: [2.7, -0.75, 0], elbowL: 0.5, head: [-0.3, 0, 0] }; f = { eyes: 'open', mouth: 'smile' }; }
    } else if (ts < T_STEEL) { // wind: holding the hatch → blown away
      place(hero, 0, SHD, -0.25, 0); const rat = Math.sin(ts * 37) * 0.06 * seg(ts, 10.3, 10.5); p = { armR: [2.75 + rat, -0.75, 0], elbowR: 0.5, armL: [2.75 - rat, -0.75, 0], elbowL: 0.5, head: [-0.35, 0, 0] }; hero.look = [0, 0.35]; f = { eyes: 'half', mouth: 'wavy', brow: 'worried' };
      if (ts > T_LIFT) { const k = smooth(seg(ts, T_LIFT, 11.2)); p = { armR: [2.9, -0.7 - k * 0.3, 0], elbowR: 0.1, armL: [2.9, -0.7 - k * 0.3, 0], elbowL: 0.1, head: [-0.6, 0.3 * k, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false; }
      if (ts > 11.6) { p = { armR: [0.6, 0.6, 0], elbowR: 1.7, armL: [0.6, 0.6, 0], elbowL: 1.7, head: [-0.4, 0, 0] }; f = { eyes: 'open', mouth: 'frown', brow: 'worried' }; }
    } else if (ts < T_CALM) { // pull the steel hatch shut
      place(hero, 0.05, SHD, -0.25, 0); p = { armR: [0.4, 0.2, 0], armL: [0.3, 0.2, 0], head: [-0.4, -0.3, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' };
      if (ts > 12.64) { const reach = smooth(seg(ts, 12.64, 13.0)), pull = easeIn(seg(ts, 13.05, T_SLAM)); p = { armR: [lerp(0.4, 2.8, reach) - pull * 0.1, lerp(0.2, -0.55, reach), 0], elbowR: 0.15 + pull * 0.3, armL: [0.3, 0.3, 0], head: [-0.5, 0.25, 0], spine: [-0.05, 0, -0.08 * reach] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      if (ts > T_SLAM) { const k = seg(ts, T_SLAM, T_SLAM + 0.15); p = { armR: [2.5, -0.7, 0], elbowR: 0.6, armL: [0.3, 0.3, 0], head: [-0.4, 0, 0], hipY: -0.05 * (1 - k) }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_COLD - 0.05) { // calm: smug thumbs up
      place(hero, 0, SHD, -0.25, 0); p = { armR: [1.35, 0.35, 0], elbowR: 1.45, armL: [0.2, 0.15, 0], head: [-0.15, 0, 0.12] }; f = { eyes: 'happy', mouth: 'grin' };
      if (ts < 14.3) { p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [-0.4, 0, 0] }; f = { eyes: 'open', mouth: 'smile' }; hero.look = [0, 0.3]; }
    } else if (ts < T_DIG2) { // freezing
      const sh = Math.sin(ts * 55) * 0.025; place(hero, sh * 0.3, SHD, -0.25, 0); p = { armR: [0.6, 0.55, 0.2], elbowR: 2.2, armL: [0.6, 0.55, 0.2], elbowL: 2.2, spine: [0.12 + sh, 0, sh], head: [0.05, sh * 2, sh], kneeR: 0.2, kneeL: 0.2, legR: [0.1, -0.05], legL: [0.1, -0.05] }; f = { eyes: ts > 16.1 ? 'squeeze' : 'half', mouth: 'chatter', brow: 'worried' }; blinkOK = false;
    } else if (ts < T_IGLU) { // dig down
      place(hero, 0, heroDigY(ts), -0.3, 0.2); spade.visible = true; p = DIGDOWN(ts); f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts < 17.12) { const k = seg(ts, T_DIG2, 17.12); p = { spine: [0.2 * k, 0, 0], armR: [0.8, 0.1, 0], armL: [0.8, -0.1, 0], elbowR: 0.6, elbowL: 0.6 }; f = { eyes: 'open', mouth: 'o', brow: 'angry' }; }
      if (ts > 18.1) { place(hero, 0, FL, -0.7, 0); const k = smooth(seg(ts, 18.1, 18.3)); p = { ...DIGDOWN(18.1), spine: [0.45 * (1 - k), 0, 0] }; }
    } else if (ts < 19.66) { // packing igloo walls
      const side = Math.sin(ts * 2.4) > 0 ? 1 : -1; place(hero, side * 0.3, FL, -0.75, side * 0.9); iceBlock.visible = ts < 19.25; const sl = Math.abs(Math.sin(ts * 8));
      p = { armR: [1.4 + sl * 0.2, 0.1, 0], elbowR: 0.6, armL: [1.4 + sl * 0.2, -0.05, 0], elbowL: 0.6, spine: [0.15, 0, 0], head: [-0.15, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (ts > 19.25) { place(hero, -0.15, FL, -0.7, 0); p = { armR: [0.5, 0.8, 0], armL: [0.5, 0.8, 0], elbowR: 1.4, elbowL: 1.4 }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_WARM) { // kneel and light the fire
      place(hero, -0.05, FL, -0.75, 0.85); p = { ...KNEEL, armR: [0.4, 0.2, 0], armL: [1.2, 0.1, 0], elbowL: 0.6, head: [0.3, 0, 0] }; f = { eyes: 'half', mouth: 'flat', brow: null }; match.visible = ts > 19.9 && ts < 20.6;
      if (ts > 19.9) { const strike = Math.sin(seg(ts, 19.95, T_FIRE) * Math.PI * 2) * 0.25; p.armL = [1.0 + strike, 0.05, 0]; p.elbowL = 0.8; }
      if (ts > 20.6) { p.armL = [0.9, 0.2, 0]; p.armR = [0.9, 0.2, 0]; f = { eyes: 'happy', mouth: 'smile' }; }
    } else if (ts < T_AIR) { // sitting by the fire
      place(hero, -0.3, FL + 0.04, -0.55, 0.35); p = { ...CROSS, armR: [1.0, 0.15, 0], elbowR: 0.5, armL: [1.0, 0.15, 0], elbowL: 0.5, spine: [0.08, 0, 0] }; f = { eyes: 'happy', mouth: 'smile' };
      if (ts > T_SMOKE + 0.1 && ts < T_CH - 0.2) { p = { ...CROSS, armR: [0.4, 0.3, 0], armL: [0.4, 0.3, 0], head: [-0.5, 0.2, 0] }; hero.look = [0.2, 0.35]; f = { eyes: 'wide', mouth: 'o', brow: 'worried' }; blinkOK = false; }
      if (ts > T_CH - 0.2 && ts < 24.6) { place(hero, 1.0, FL, -0.5, Math.PI / 2 - 0.3); spade.visible = true; p = { ...DIGDOWN(ts * 1.3), spine: [0.35, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      if (ts > 25.6 && ts < 27.0) { f = { eyes: 'open', mouth: 'smile' }; hero.look = [0.4, 0]; p.head = [0, 0.5, 0]; }
    } else if (ts < T_EXP) { // air runs out → vent → relief
      place(hero, -0.3, FL + 0.04, -0.55, 0.35); p = { ...CROSS, armR: [1.0, 0.15, 0], elbowR: 0.5, armL: [1.0, 0.15, 0], elbowL: 0.5 }; f = { eyes: 'happy', mouth: 'smile' };
      if (ts < 30.1) { const k = seg(ts, 28.6, 29.8); const gasp = Math.sin(ts * 9) * 0.06 * k; p = { ...CROSS, armR: [0.9, 0.5, 0], elbowR: 2.0, armL: [0.3, 0.2, 0], spine: [0.15 + gasp, 0, 0], head: [-0.2 - gasp * 2, 0, 0] }; f = { eyes: k > 0.5 ? 'squeeze' : 'half', mouth: k > 0.3 ? 'open' : 'flat', brow: 'worried' }; blinkOK = false; }
      else if (ts < 31.0) { place(hero, -1.0, FL, -0.6, -Math.PI / 2 + 0.4); spade.visible = true; p = { ...DIGDOWN(ts * 1.2), spine: [0.3, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      else if (ts > 32.3) { p = { ...CROSS, armR: [0.5, 0.8, 0], elbowR: 1.2, armL: [0.5, 0.8, 0], elbowL: 1.2, spine: [-0.1, 0, 0], head: [-0.25, 0, 0] }; f = { eyes: 'closed', mouth: 'smile' }; blinkOK = false; }
    } else { // base done: by the fire with cocoa, waving
      place(hero, -0.3, FL + 0.04, -0.55, 0.3); p = { ...CROSS, armR: [1.0, 0.15, 0], elbowR: 0.5, armL: [1.25, 0.3, 0], elbowL: 1.5 }; f = { eyes: 'happy', mouth: 'smile' }; mug.visible = ts > 35.4;
      if (ts > 36.2) { const w = Math.sin(ts * 9); p.armR = [2.6, -0.8 + w * 0.2, 0]; p.elbowR = 0.5 + w * 0.3; f = { eyes: 'open', mouth: 'grin' }; }
      if (ts > 38.8) { p.armR = [1.35, 0.35, 0]; p.elbowR = 1.45; p.head = [0, 0, 0.1]; f = { eyes: 'happy', mouth: 'grin' }; }
    }
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' };
    hero.pose(p); hero.setFace(f);
  }

  // soldiers: per-time path + look
  function soldiers(t, ts) {
    SOLD.forEach((so, i) => {
      let p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }, f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; so.group.visible = true; so.group.rotation.set(0, 0, 0);
      const walk = (a, b, t0, t1, ry1, run = 0, sp = 9) => { const u = smooth(seg(ts, t0, t1)); const pos = a.clone().lerp(b, u); const moving = ts > t0 && ts < t1; place(so, pos.x, run && moving ? Math.abs(Math.sin(ts * 13 + i)) * 0.06 : 0, pos.z, moving ? Math.atan2(b.x - a.x, b.z - a.z) : ry1); if (moving) p = { ...walkPose(ts * sp + i * 2, run ? 0.7 : 0.45, run) }; return moving; };
      const faceTo = (x, z, from) => Math.atan2(x - from.x, z - from.z);
      if (ts >= T_PATROL - 0.1 && ts < T_HATCH) { // patrol arrives, spots the hole
        const end = [V3(-2.3, 0, -2.4), V3(-3.1, 0, -3.3), V3(-3.6, 0, -2.2)][i]; const st = end.clone().add(V3(-6.5, 0, -0.6));
        if (!walk(st, end, T_PATROL - 0.1, 5.15 + i * 0.1, 0.9, 0, 9)) { place(so, end.x, 0, end.z, faceTo(0, -0.2, end)); p = { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0], head: [0.3, 0, 0] };
          if (ts > T_SEE) { if (i === 0) { p = { armR: [1.45, 0.05, 0], elbowR: 0.1, armL: [0.2, 0.2, 0], head: [0.25, 0, 0], spine: [0.1, 0, 0] }; } else { p = { armR: [0.5, 0.6, 0], elbowR: 1.5, armL: [0.5, 0.6, 0], elbowL: 1.5, head: [0.3, 0, 0] }; } f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
          if (ts > 5.8) { walk(end, end.clone().lerp(V3(0, 0, -0.3), 0.45), 5.8, 6.6, 0, 0, 9); f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; } }
      } else if (ts >= 9.3 && ts < 12.6) { // walk past the camouflaged hatch
        const a = V3(-4.2 - i * 0.9, 0, -1.6 - i * 0.55), b = V3(6.5 - i * 0.9, 0, -2.2 - i * 0.55); walk(a, b, 9.3, 12.6, Math.PI / 2, 0, 8); p.head = [0.15, Math.sin(ts * 3 + i) * 0.5, 0]; f = { eyes: 'half', mouth: 'flat', brow: 'worried' };
      } else if (ts >= 22.0 && ts < T_AIR) { // see the smoke → come over → sniff around, never notice the channel exit
        const a = V3(-3.0 - i * 0.75, 0, -3.6 + i * 0.45), b = V3(-1.6 + i * 0.9, 0, -1.6 - i * 0.45), c = V3(2.6 + i * 0.95, 0, -1.5 - i * 0.5);
        if (ts < T_SEE2) { place(so, a.x, 0, a.z, 0.9); p = { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0] }; }
        else if (ts < 23.1) { place(so, a.x, 0, a.z, faceTo(0.4, -0.5, a)); f = { eyes: 'wide', mouth: 'o', brow: 'angry' }; p = i === 0 ? { armR: [2.0, 0.05, 0], elbowR: 0.1, armL: [0.2, 0.2, 0] } : { armR: [0.4, 0.4, 0], armL: [0.4, 0.4, 0], head: [-0.3, 0, 0] }; }
        else if (ts < 24.6) { walk(a, b, 23.1, 24.6, 1.0, 1, 13); f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
        else if (ts < 26.4) { if (!walk(b, c, 25.0 + i * 0.15, 26.4 + i * 0.1, Math.PI / 2, 0, 8)) { place(so, b.x, 0, b.z, faceTo(0, -0.1, b)); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0.35, Math.sin(ts * 2 + i) * 0.4, 0], spine: [0.2, 0, 0] }; } f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
        else { place(so, c.x, 0, c.z, (i === 1 ? -0.6 : 0.5) + Math.sin(ts * 1.7 + i * 2) * 0.7); p = { armR: [0.5, 0.5, 0], elbowR: 1.5, armL: [0.5, 0.5, 0], elbowL: 1.5, head: [0, Math.sin(ts * 2.6 + i) * 0.5, 0] }; f = { eyes: 'open', mouth: 'wavy', brow: 'worried' }; }
      } else if (ts >= 32.4 && ts < T_EXP + 0.2 && i === 0) { // one walks right past the drift
        walk(V3(-7.6, 0, -2.0), V3(-1.2, 0, -2.0), 32.4, 34.2, Math.PI / 2, 0, 8); p.head = [0, 0.35, 0]; f = { eyes: 'half', mouth: 'flat', brow: 'worried' };
      } else if (ts >= T_EXP) { // patrol above the finished base, clueless
        const u = seg(ts, T_EXP, DURATION); place(so, lerp([-9, 8.5, -11][i], [3, -3.5, 1.5][i], u), 0, [-2.2, -3.4, -4.6][i], i === 1 ? -Math.PI / 2 : Math.PI / 2); p = walkPose(ts * 7 + i * 2, 0.42); f = { eyes: 'half', mouth: 'flat', brow: 'worried' };
      } else so.group.visible = false;
      if (f.eyes === 'open' && blink(t, 1.1 + i)) f = { ...f, eyes: 'closed' };
      so.pose(p); so.setFace(f);
    });
  }

  const pathAt = (P, u) => { let L = 0; const seglen = []; for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); seglen.push(l); L += l; } let s = clamp(u) * L; for (let i = 0; i < seglen.length; i++) { if (s <= seglen[i] || i === seglen.length - 1) { const k = clamp(s / seglen[i]); return [lerp(P[i][0], P[i + 1][0], k), lerp(P[i][1], P[i + 1][1], k)]; } s -= seglen[i]; } return P[P.length - 1]; };

  return {
    render(t) {
      const ts = stateT(t); const ext = extMode(t) && !QS.get('sec'); const cd = cold(ts), wk = warmK(ts), wind = windK(ts);
      const [, cpos] = camAt(t); const underground = cpos[1] < 0.0 && !ext;
      CLIP.constant = ext ? 1e4 : 0.004; FRONT.visible = ext;
      frontFill.intensity = underground ? 0.55 : 0.12;
      // ---- fills ----
      for (const F of fills) { const k = smooth(seg(ts, F.t0, F.t1)); F.m.visible = k < 0.999; if (F.dir === 'x+' || F.dir === 'x-') F.m.scale.x = Math.max(0.001, 1 - k); else F.m.scale.y = Math.max(0.001, 1 - k); }
      IU.buildY.value = ts < T_IGLU ? -10 : lerp(FL - 0.05, FL + R + 0.1, smooth(seg(ts, T_IGLU + 0.05, 19.25))); igloo.visible = ts > T_IGLU; iglooBack.visible = ts > 17.5;
      IU.openR.value = ts > 24.35 ? 1 : 0; IU.openV.value = ts > 30.3 ? 1 : 0; IU.openL.value = ts > 33.9 ? 1 : 0;
      for (const P of pops) { const k = easeOutBack(seg(ts, P.t0, P.t0 + 0.35), 2.2); P.obj.visible = k > 0.001; P.obj.scale.copy(P.s).multiplyScalar(Math.max(0.001, k)); }
      ROOMS.visible = ts > 33.9; rug.visible = ts > 19.6;
      // ---- lights ----
      const lit = smooth(seg(ts, 34.6, 35.4));
      roomL.forEach((l, i) => (l.intensity = i === 3 ? 0 : lit * (1.6 + Math.sin(t * 7 + i) * 0.08)));
      const fk = smooth(seg(ts, T_FIRE + 0.1, 20.8)); fire.userData.update(t, fk); fire.visible = ts > 19.6; fireL.intensity = fk * (2.6 + Math.sin(t * 13) * 0.3 + Math.sin(t * 7.7) * 0.2);
      heatGlow.visible = fk > 0.01; heatGlow.position.set(FIRE.x, FL + 0.45, FIRE.z + 0.1); heatGlow.material.opacity = fk * (0.45 + 0.08 * Math.sin(t * 9)); heatGlow.scale.setScalar(1.6 + fk * 0.5);
      garl.forEach((g) => g.userData.bulbs.forEach((m, i) => (m.emissiveIntensity = lit * (1.2 + Math.sin(t * 4 + i) * 0.8))));
      [lantA, ...lanterns].forEach((l) => (l.userData.glass.emissiveIntensity = lit * 2.5)); stove.userData.door.visible = ts > 35.1;
      // ---- characters ----
      heroUpdate(t, ts); soldiers(t, ts);
      // ---- wooden hatch ----
      { wood.visible = ts > T_HATCH - 0.05 && ts < 12.4; PU.paintOn.value = 1; PU.paintX.value = ts < T_PAINT ? -9 : ts > 9.15 ? 9 : lerp(-1.9, -0.62, seg(ts, T_PAINT + 0.05, 9.1)); const mat = wood.userData.mat; mat.clippingPlanes = ts < T_LIFT + 0.05 ? clip : null;
        if (ts < 7.75) { hero.group.updateMatrixWorld(true); hero.hands[0].getWorldPosition(tmp); hero.hands[1].getWorldPosition(tmp2); const c = tmp.add(tmp2).multiplyScalar(0.5); const up = smooth(seg(ts, T_HATCH, 6.75)); wood.position.set(c.x, c.y + 0.06, c.z + 0.05); wood.rotation.set(lerp(1.3, 0, up), 0.2 * (1 - up), 0); }
        else if (ts < 8.2) { const k = smooth(seg(ts, 7.75, 8.2)); hero.group.updateMatrixWorld(true); hero.hands[0].getWorldPosition(tmp); hero.hands[1].getWorldPosition(tmp2); const c = tmp.add(tmp2).multiplyScalar(0.5); wood.position.set(lerp(c.x, -1.25, k), lerp(c.y + 0.05, 0.0, k), lerp(c.z + 0.05, 0.0, k)); wood.rotation.set(0, 0, 0); }
        else if (ts < T_WIND) { const k = hatchK(ts); wood.position.set(lerp(-1.25, 0, k), Math.sin(k * Math.PI) * 0.05, 0); wood.rotation.set(0, 0, 0); }
        else { const rat = ts > 10.3 && ts < T_LIFT ? Math.sin(ts * 41) * 0.03 : 0; const hop = ts > 10.55 && ts < T_BLOW ? Math.max(0, Math.sin((ts - 10.55) * 22)) * 0.06 : 0; const u = seg(ts, T_BLOW, 11.95);
          wood.position.set(3.6 * u * u + u * 0.6, hop + 0.25 * seg(ts, T_LIFT, T_BLOW) + 3.4 * u, -0.9 * u); wood.rotation.set(rat * 2 + u * 2.3, u * 1.5, rat + u * 5.5 + seg(ts, T_LIFT, T_BLOW) * 0.25); } }
      // roller: from the hero's right hand down to the hatch surface
      if (roller.visible) { hero.group.updateMatrixWorld(true); hero.hands[0].getWorldPosition(tmp); const head = V3(Math.min(PU.paintX.value, -0.66), 0.115, -0.15); const dir = head.clone().sub(tmp).normalize(); roller.position.copy(head).addScaledVector(dir, -1.04); roller.quaternion.setFromUnitVectors(DN, dir); }
      // ---- steel hatch ----
      { steel.visible = ts > T_STEEL; const k = easeOutBack(seg(ts, T_STEEL, T_STEEL + 0.3), 2); steel.scale.setScalar(Math.max(0.001, k)); steel.rotation.set(0, 0, steelAng(ts)); steel.userData.wheel.rotation.y = ts > T_SLAM + 0.1 ? (ts - T_SLAM) * 0.6 * (ts < 14.2 ? 1 : 0) : 0;
        const sk = smooth(seg(ts, 14.1, 15.25)); snowCap.visible = sk > 0.01; snowCap.scale.set(1, Math.max(0.01, sk * 0.22), 1); }
      // ---- vent pipe + drift ----
      pipe.visible = ts > 30.55; pipe.userData.build(smooth(seg(ts, 30.55, 31.3)));
      { const k = easeOutBack(seg(ts, T_MASK + 0.05, 32.35), 1.4); drift.visible = k > 0.005; drift.scale.set(Math.max(0.001, k), Math.max(0.001, k), Math.max(0.001, k)); }
      // ---- shells + scorch decals ----
      BOOMS.forEach(([tb, x, z, s], i) => { const sh = shells[i]; const u = seg(ts, tb - 0.45, tb); sh.visible = ts > tb - 0.45 && ts < tb; if (sh.visible) { const from = V3(x - 2.2, 9, z + 1.0); sh.position.copy(from).lerp(V3(x, 0.2, z), u); sh.quaternion.setFromUnitVectors(UP, V3(2.2, -8.8, -1.0).normalize()); }
        scorches[i].visible = ts > tb + 0.05; scorches[i].scale.setScalar(easeOut(seg(ts, tb + 0.05, tb + 0.35))); });
      // ---- particles ----
      let pn = 0; const put = (pos, sc, col, op) => { if (pn >= puffs.length || op <= 0.005) return; const s = puffs[pn++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = Math.min(1, op); };
      let gn = 0; const glow = (pos, sc, op) => { if (gn >= glows.length) return; const s = glows[gn++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.opacity = op; };
      let cn = 0; const setC = (p, r, s, col) => { if (cn >= 220) return; m4.compose(p, qq.setFromEuler(new THREE.Euler(r, r * 1.3, 0)), V3(s, s, s)); chunks.setMatrixAt(cn, m4); chunks.setColorAt(cn, col); cn++; };
      let boomLight = 0;
      // explosions
      BOOMS.forEach(([tb, x, z, s], bi) => { const age = ts - tb; if (age < 0 || age > 2.6) return; const c = V3(x, 0, z);
        glow(V3(x, 0.6 * s, z + 0.3), s * (2 + 5 * easeOut(age / 0.2)), Math.exp(-age * 7)); glow(V3(x, 1.2 * s + age * 0.8, z), s * 3.2 * (1 + age), 0.7 * Math.exp(-age * 4));
        boomLight = Math.max(boomLight, Math.exp(-age * 5) * s); if (boomLight === Math.exp(-age * 5) * s) boomL.position.set(x, 1.5, z + 1);
        for (let i = 0; i < 7; i++) { const a = i * 0.9 + bi; const k = clamp(age / 0.7); put(c.clone().add(V3(Math.cos(a) * 0.5 * s * (0.4 + k), (0.4 + k * 1.6 + hash(i + bi) * 0.5) * s, Math.sin(a) * 0.35 * s)), s * (0.6 + k * 1.2), new THREE.Color(0xffb050).lerp(new THREE.Color(0x3a3430), clamp(age * 2.2)).getHex(), 0.95 * (1 - clamp((age - 0.4) / 0.5))); }
        for (let i = 0; i < 11; i++) { const a = i * 2.39 + bi; const k = clamp(age / 2.6); const rr = (0.4 + easeOut(k) * 1.2) * s; put(c.clone().add(V3(Math.cos(a) * rr, (0.6 + age * 1.3 + hash(i * 3 + bi) * 0.8) * s, Math.sin(a) * rr * 0.6)), s * (0.9 + age * 1.1), new THREE.Color(0x4a4642).lerp(new THREE.Color(0xa8a8b0), clamp(age / 2)).getHex(), 0.85 * (1 - k) * clamp(age * 8)); }
        for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28 + bi; const k = clamp(age / 1.1); const rr = easeOut(k) * 2.6 * s; put(c.clone().add(V3(Math.cos(a) * rr, 0.25 + k * 0.3, Math.sin(a) * rr * 0.7)), s * (0.5 + k * 1.1), 0xffffff, 0.9 * (1 - k)); }
        for (let i = 0; i < 26; i++) { const a = i * 2.39 + bi; const v = V3(Math.cos(a) * (1.5 + hash(i) * 3), 4 + hash(i * 7) * 6, Math.sin(a) * (1 + hash(i * 5) * 2.5)).multiplyScalar(s); const tt = Math.min(age, 1.6); const pos = c.clone().addScaledVector(v, tt); pos.y = Math.max(0.03, pos.y - 4.9 * tt * tt * 1.4); setC(pos, i + tt * 9, (0.8 + hash(i * 11) * 1.4) * s, i % 3 ? cWhite : i % 2 ? cDirt : cDark); } });
      boomL.intensity = boomLight * 30;
      // hook digging fountain
      if (ts > 0.58 && ts < 1.35) { hero.group.updateMatrixWorld(true); spade.children[1].getWorldPosition(tmp); for (let i = 0; i < 30; i++) { const u = (ts * 3.2 + hash(i)) % 1; const v = V3((hash(i * 3) - 0.5) * 2.4, 2.2 + hash(i * 5) * 2.2, (hash(i * 7) - 0.4) * 1.6); setC(V3(tmp.x + v.x * u, Math.max(0.03, Math.max(tmp.y, 0) + v.y * u - 4.9 * u * u * 1.4), tmp.z + v.z * u), i + ts * 3, 1.1, cWhite); } }
      // deeper digging (17.1–18.2), channel / vent digging
      if (ts > 17.12 && ts < 18.2) { hero.group.updateMatrixWorld(true); spade.children[1].getWorldPosition(tmp); for (let i = 0; i < 24; i++) { const u = (ts * 2.4 + hash(i)) % 1; const v = V3((hash(i * 3) - 0.5) * 1.6, 1.0 + hash(i * 5) * 1.2, (hash(i * 7) - 0.3) * 0.5); setC(V3(tmp.x + v.x * u, tmp.y + v.y * u - 4.9 * u * u, Math.min(-0.1, tmp.z + v.z * u)), i + ts * 3, 1, tmp.y < SNOWB ? cDirt : cWhite); } }
      if (ts > 24.35 && ts < 25.35) { const fx = lerp(1.2, 6.2, smooth(seg(ts, 24.35, 25.0))); const fy = ts < 25.0 ? FL + 0.25 : lerp(FL, 0, smooth(seg(ts, 24.98, 25.32))); for (let i = 0; i < 8; i++) { const u = (ts * 2 + i / 8) % 1; put(V3(ts < 25.0 ? fx : 6.45, fy + u * 0.4, -0.35), 0.3 + u * 0.6, ts < 25.1 && fy < SNOWB ? 0xb8a890 : 0xeef2fa, 0.75 * (1 - u)); } }
      if (ts > 30.3 && ts < 30.96) { const fx = lerp(-1.1, -3.75, smooth(seg(ts, 30.3, 30.62))); const fy = ts < 30.62 ? FL + 1.1 : lerp(FL + 1.1, 0, smooth(seg(ts, 30.6, 30.95))); for (let i = 0; i < 7; i++) { const u = (ts * 2 + i / 7) % 1; put(V3(ts < 30.62 ? fx : -3.55, fy + u * 0.35, -0.3), 0.25 + u * 0.5, fy < SNOWB ? 0xb8a890 : 0xeef2fa, 0.7 * (1 - u)); } }
      if (ts > 33.9 && ts < 34.95) for (let i = 0; i < 6; i++) { const u = ((ts * 1.5) + i / 6) % 1; const x = ts < 34.4 ? lerp(-1.3, -5.6, seg(ts, 33.9, 34.5)) : (i % 2 ? lerp(-0.8, -4.6, seg(ts, 34.35, 34.85)) : lerp(-0.8, 4.6, seg(ts, 34.4, 34.9))); const y = ts < 34.4 ? FL + 0.5 : FL - 1.6; put(V3(x, y + u * 0.5, -0.5), 0.35 + u * 0.6, 0xc8b8a0, 0.7 * (1 - u)); }
      // slam dust + snow gusts on the hatch
      if (ts > T_SLAM && ts < T_SLAM + 0.7) { const u = seg(ts, T_SLAM, T_SLAM + 0.7); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; put(V3(Math.cos(a) * (0.6 + u * 0.8), 0.12 + u * 0.3, Math.sin(a) * (0.5 + u * 0.6) - 0.2), 0.3 + u * 0.6, 0xffffff, 0.9 * (1 - u)); } }
      if (wind > 0.05 && !underground) for (let i = 0; i < 14; i++) { const u = (ts * 1.6 + i / 14) % 1; put(V3(-3 + u * 6, 0.15 + hash(i) * 0.6 + Math.sin(u * 9 + i) * 0.1, -0.3 - hash(i * 3) * 1.5), 0.4 + hash(i * 5) * 0.4, 0xffffff, 0.55 * wind * Math.sin(u * Math.PI)); }
      if (wind > 0.05 && underground) for (let i = 0; i < 10; i++) { const u = (ts * 1.8 + i / 10) % 1; put(V3(-2.5 + u * 5, 0.2 + hash(i) * 0.7, -0.4 - hash(i * 3) * 1.2), 0.35 + hash(i * 5) * 0.4, 0xffffff, 0.6 * wind * Math.sin(u * Math.PI)); }
      // smoke: through the shaft & around the hatch (22.0–25.5), then along the channel (25.38+)
      { const smokeA = smooth(seg(ts, T_SMOKE, 22.2)) * (1 - smooth(seg(ts, 24.4, 24.9))); const N = 34;
        for (let i = 0; i < N; i++) { const u = ((ts - T_SMOKE) * 0.3 + i / N) % 1; if (ts - T_SMOKE < u * 1.3) continue; const [x, y] = pathAt(HATCHPATH, u); const w = Math.sin(u * 20 + i) * 0.15 * u; const fade = y > 0 ? 1 : 0.8; put(V3(x + w + (y > 0 ? (y * 0.08) : 0), y, -0.3 - (y > 0 ? 0.2 : 0)), 0.3 + u * 1.6 + (y > 0 ? y * 0.12 : 0), new THREE.Color(0x3e3c3a).lerp(new THREE.Color(0x76767c), u).getHex(), smokeA * 0.95 * fade * (1 - Math.max(0, u - 0.7) / 0.3)); }
        const chA = smooth(seg(ts, T_FLOW - 0.2, T_FLOW + 0.3)); if (chA > 0) for (let i = 0; i < 40; i++) { const u = ((ts - T_FLOW) * 0.32 + i / 40) % 1; if (ts - T_FLOW + 0.2 < u * 3.1) continue; const [x, y] = pathAt(CHPATH, u); const cool = clamp(u * 1.25); const w = Math.sin(u * 30 + i) * 0.05;
          put(V3(x, y + w, -0.33), 0.5 + cool * 0.35 + (y > 0.05 ? 0.5 : 0), new THREE.Color(0x3a3634).lerp(new THREE.Color(0xd8dce4), cool).getHex(), chA * (cool < 0.9 ? 0.9 - cool * 0.55 : 0.05 * (1 - (u - 0.9) * 8))); } }
      // breath when cold
      if (cd > 0.3 && ts > 15.5 && ts < T_DIG2 + 0.2) { hero.group.updateMatrixWorld(true); hero.frogHead.localToWorld(tmp.set(0.0, -0.08, 0.32)); for (let i = 0; i < 3; i++) { const u = (ts * 0.9 + i / 3) % 1; put(tmp.clone().add(V3(u * 0.1, u * 0.18, u * 0.12)), 0.06 + u * 0.18, 0xffffff, 0.7 * (1 - u)); } }
      // fire sparks/ember smoke wisps (before smoke time, small)
      if (fk > 0.3 && ts < T_SMOKE) for (let i = 0; i < 3; i++) { const u = (ts * 0.6 + i / 3) % 1; put(V3(FIRE.x + Math.sin(u * 7) * 0.05, FL + 0.7 + u * 0.9, FIRE.z), 0.15 + u * 0.3, 0x8a8684, 0.4 * (1 - u)); }
      for (let i = pn; i < puffs.length; i++) puffs[i].visible = false; for (let i = gn; i < glows.length; i++) glows[i].visible = false;
      chunks.count = cn; chunks.instanceMatrix.needsUpdate = true; if (chunks.instanceColor) chunks.instanceColor.needsUpdate = true; chunks.visible = cn > 0;
      // sparks: steel slam
      { let n = 0; if (ts > T_SLAM && ts < T_SLAM + 0.4) { const u = seg(ts, T_SLAM, T_SLAM + 0.4); for (let i = 0; i < 30; i++) { const a = i * 2.39; m4.compose(V3(0.6 + Math.cos(a) * (0.3 + u * 0.9), 0.08 + Math.abs(Math.sin(a)) * u * 0.6 - u * u * 0.4, -0.2 + Math.sin(a * 1.3) * 0.3), qq.identity(), V3(1, 1, 1).multiplyScalar(1 - u)); sparks.setMatrixAt(n++, m4); } }
        sparks.count = n; sparks.instanceMatrix.needsUpdate = true; sparks.visible = n > 0; }
      // ---- falling snow (+ wind) ----
      { const [, , ct] = camAt(t); const P = snowPts.attributes.position, S = snowPts.attributes.seed; const bx = 14, by = 9, bz = 14; const on = !underground || cpos[1] > -1.5; snowFall.visible = on;
        if (on) for (let i = 0; i < SNF; i++) { const sx = S.getX(i), sy = S.getY(i), sz = S.getZ(i); let y = ((sy * by - t * (0.5 + sx * 0.3)) % by + by) % by; const wx = wind * t * 6; let x = (((sx * bx + wx + Math.sin(t * 0.8 + sz * 20) * 0.2) % bx) + bx) % bx; P.setXYZ(i, ct[0] + x - bx / 2, Math.max(0, ct[1] - 3) + y, ct[2] + (sz - 0.5) * bz); }
        P.needsUpdate = true; snowFall.material.size = 0.05 + wind * 0.03; }
      // ---- grade ----
      grade.uniforms.time.value = t;
      const warm = underground ? wk * 0.6 * (ts < T_AIR ? 1 : 0.6) + (ts > 34.6 ? 0.25 : 0) : 0;
      grade.uniforms.tint.value.set(1 - cd * 0.12 + warm * 0.08, 1 - cd * 0.02 + warm * 0.01, 1 + cd * 0.16 - warm * 0.08);
      grade.uniforms.sat.value = 1.1 - cd * 0.25; grade.uniforms.vignette.value = 0.3;
      const fl = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(ts - tt) / w) * a;
      grade.uniforms.flash.value = fl(0.07, 0.12, 0.6) + fl(T_NEAR + 0.02, 0.1, 0.45) + fl(0.82, 0.08, 0.2) + fl(1.64, 0.08, 0.2) + fl(2.14, 0.08, 0.2) + fl(T_SLAM + 0.02, 0.08, 0.3) + fl(T_FIN + 0.1, 0.1, 0.2);
      grade.uniforms.flashCol.value.set(1, 0.92, 0.8);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = 0.004 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.07 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008 + (t < T_DIG ? Math.sin(t * 15) * 0.02 : 0)); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      let shake = 0; for (const [tb, , , s] of BOOMS) if (ts > tb && ts < tb + 0.6) shake += wobble(ts, tb, 9, 7) * 0.05 * s * (tb === T_NEAR || tb < 0.1 ? 1.4 : 0.6);
      if (ts > T_SLAM && ts < T_SLAM + 0.35) shake += wobble(ts, T_SLAM, 10, 8) * 0.04; if (wind > 0.3) shake += Math.sin(t * 31) * 0.006 * wind;
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3) vel.set(0, 0); if (t < T_DIG) vel.multiplyScalar(0.3);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      if (QS.get('noshadow')) sun.castShadow = false; if (QS.get('noG')) G.visible = false; if (QS.get('nofill')) fills.forEach((F) => (F.m.visible = false)); if (QS.get('noig')) { igloo.visible = false; iglooBack.visible = false; }
      composer.render();
      hud.draw(t, cam, { ts, hero, SOLD, ext, wind, cold: cd, warm: wk, FL, steel, wood, drift, pipe, PIPE, CHPATH, pathAt });
    },
  };
}
