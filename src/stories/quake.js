// «Выживание при землетрясении» — apartment block in section, plasticine hero, 9:16, 30 fps. Times = voice-over times (audio/quake_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import { QuakeHUD } from './quake_hud.js';
import { Q, F2, V3, sm, metal, box, shadowAll, stepTop, makeBuilding, makeApartment, makeFacade, makeStreet, makeSky, makeGroundCrack, makeCrack, makeShards, makeGlassShards, makeChunk, makeBrick, makeCup, makePhone, makeSign } from './quake_models.js';
import { makeShades } from './lift_models.js';

export const DURATION = 42;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const CHK = !!QS.get('chk');

// ---------- key times (voice) ----------
export const T = {
  POWER: 0.78, QUAKE: 1.28, NI: 2.14, TRY: 2.88, RUN: 3.26, IZ: 3.62, DOM: 3.86,
  FIRST: 4.22, NOTICE: 4.7, SWING: 5.24, CHAND: 5.92, THEN: 6.46, FRAG: 6.8, DISH: 7.16, FALL: 7.8, BREAK: 8.26, FLOOR: 8.94,
  MAIN: 9.16, NE: 9.54, PANIC: 10.04, FILM: 10.62, HERO: 11.84, STAND: 12.08, DOOR: 12.54, SURV: 13.26,
  BUT: 13.76, LIFE: 14.04, NOTW: 14.54, BETTER: 15.2, SO: 15.88,
  STEP1: 16.32, FAST: 16.84, STRONG: 17.52, TABLE: 17.9, CLIMB: 18.3, UNDER: 18.7,
  STEP2: 19.16, GRAB: 20.18, LEGS: 20.72, MOVE: 21.82, PLACE: 22.42,
  DONT: 22.82, LEAVE: 23.34, SHOCKS: 24.3, DEBRIS: 26.02, SHARDS: 26.5, HARM: 27.8,
  STEP3: 28.62, WAIT: 29.42, MAINS: 30.38, AFTER: 30.96, SHK: 31.4,
  THEN2: 32.02, SUB: 32.16, CHAN: 32.86, SLOW: 33.4, OUT: 33.74, BLDG: 34.42,
  BEST: 34.88, DOWN: 35.36, STAIRS: 35.98, LIFT: 36.66, BROKEN: 37.32,
  AND: 38.0, CONG: 38.16, SURVIVED: 38.78, QUAKE2: 39.14,
};
const bump = (t, t0, amp, f = 9, dec = 6) => (t < t0 ? 0 : Math.sin((t - t0) * f) * Math.exp(-(t - t0) * dec) * amp);
const pulse = (t, t0, a, dec = 3.5) => (t < t0 ? 0 : a * Math.exp(-(t - t0) * dec) * smooth(seg(t, t0, t0 + 0.08)));
// earthquake intensity 0..1
export function quakeAmp(t) {
  if (t < T.FIRST) return lerp(0.45, 1.0, smooth(seg(t, 0.15, T.QUAKE))) + pulse(t, 3.28, 0.3);
  if (t < T.THEN) return lerp(0.05, 0.24, smooth(seg(t, 4.6, 6.3)));
  if (t < T.MAIN) return 0.32 + pulse(t, 8.2, 0.15);
  if (t < T.FILM) return 0.42;
  if (t < T.BETTER) return 0.5;
  if (t < T.STEP1) return 0.4;
  if (t < T.DONT) return 0.6;
  if (t < T.STEP3) return 0.6 + 0.35 * smooth(seg(t, 24.2, 25.0)) + pulse(t, 26.02, 0.15) + pulse(t, 27.8, 0.2);
  if (t < 32.0) return 0.95 * (1 - smooth(seg(t, 28.7, 30.2))) + pulse(t, T.MAINS, 0.75, 3) + pulse(t, T.AFTER, 0.45, 4) + pulse(t, 31.32, 0.28, 5) * 1;
  return 0;
}
function sceneOf(t) {
  if (t < T.FIRST) return 'hook'; if (t < T.FILM) return 'room'; if (t < T.BUT) return 'film'; if (t < T.BETTER) return 'real';
  if (t < T.AND) return 'room2'; return 'end';
}

// ---------- shaders ----------
const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.022 }, sat: { value: 1.1 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 }, film: { value: 0 }, red: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs, film, red; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      if (film > 0.0) { uv += film * vec2(0.0, 0.0015 * sin(time * 50.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      if (film > 0.0) { vec3 sep = vec3(l*1.08+0.04, l*0.92+0.02, l*0.72); c = mix(c, sep, film*0.85); float sc = step(0.997, h(vec2(floor(vUv.x*res.x*0.5), floor(time*24.0)))); c = mix(c, vec3(0.95,0.9,0.8), sc*film*0.6); c *= 1.0 - film*0.08*sin(time*40.0)*sin(time*40.0); }
      c = mix(c, c*vec3(1.25,0.6,0.55), red);
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs*0.08 + film*0.07);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] (building coordinates; floor 2 at y = 3) ----------
const CK = [
  // hook: outside, low angle, ground crack runs to the house
  [0.0, [4.7, 0.4, 11.2], [2.4, 3.0, 0], 56],
  [2.2, [3.9, 0.7, 9.0], [2.3, 2.1, 0.4], 52],
  [3.2, [3.5, 0.85, 7.4], [2.2, 1.35, 1.4], 46],
  [4.2, [3.3, 0.95, 6.5], [2.2, 1.3, 1.9], 42],
  // room: calm tea, chandelier starts to swing
  [4.22, [-0.7, 4.75, 4.4], [-0.9, 4.0, -2.0], 48, 'cut'],
  [5.1, [-0.6, 4.55, 3.4], [-0.9, 4.1, -2.0], 46],
  [6.3, [-0.7, 4.35, 2.5], [-1.4, 5.15, -2.0], 44],
  // dishes
  [6.75, [-2.7, 4.7, 1.3], [-3.9, 4.3, -3.6], 44, 'whip'],
  [7.8, [-2.8, 4.6, 1.1], [-3.95, 4.05, -3.5], 44],
  [9.0, [-2.9, 4.4, 0.9], [-4.0, 3.45, -3.3], 46],
  // panic
  [9.4, [0.75, 4.3, 2.9], [-0.35, 3.85, -1.15], 46, 'whip'],
  [10.6, [0.65, 4.25, 2.6], [-0.35, 3.85, -1.15], 44],
  // film: doorway hero
  [10.62, [-1.9, 4.15, -0.35], [1.6, 3.85, -1.4], 46, 'cut'],
  [13.74, [-1.3, 4.1, -0.6], [1.6, 3.9, -1.4], 42],
  // reality
  [13.76, [-1.2, 4.25, -0.45], [1.7, 3.9, -1.4], 46, 'cut'],
  [15.18, [-0.9, 4.2, -0.6], [1.8, 3.9, -1.4], 46],
  // rewind → better way; step 1
  [15.2, [0.2, 4.7, 4.2], [-0.4, 3.85, -1.5], 48, 'cut'],
  [16.4, [0.1, 4.6, 3.9], [-0.5, 3.8, -1.6], 48],
  [17.5, [-0.2, 4.35, 2.6], [-0.9, 3.55, -1.9], 46],
  [18.8, [-1.0, 3.95, 1.4], [-1.5, 3.5, -2.1], 44],
  // step 2: front, low, under the table
  [19.3, [-1.45, 3.75, 0.7], [-1.5, 3.5, -2.1], 42],
  [22.7, [-1.4, 3.7, 0.55], [-1.5, 3.5, -2.1], 42],
  // don't leave: pull back to the whole section
  [23.6, [0.4, 5.0, 11.8], [0.0, 4.4, -2.0], 50, 'whip'],
  [25.3, [0.2, 4.9, 11.0], [0.0, 4.2, -2.0], 50],
  [26.0, [-0.6, 4.6, 3.9], [-0.85, 4.0, -2.5], 46, 'whip'],
  [28.5, [-0.7, 4.55, 3.5], [-0.9, 3.95, -2.5], 46],
  // step 3: wait under the table
  [28.9, [-1.5, 3.75, 0.85], [-1.5, 3.5, -2.1], 42, 'whip'],
  [32.0, [-1.5, 3.7, 0.7], [-1.5, 3.5, -2.1], 42],
  [33.3, [-1.45, 3.7, 0.75], [-1.5, 3.5, -2.1], 42],
  // slowly get out
  [33.9, [0.1, 4.25, 2.6], [-0.6, 3.55, -1.9], 46],
  [34.85, [0.7, 4.3, 2.3], [0.4, 3.75, -1.7], 46],
  // stairs
  [35.2, [3.75, 3.55, 6.3], [3.6, 2.75, -2.2], 50, 'whip'],
  [36.6, [3.7, 2.75, 6.0], [3.5, 1.9, -2.2], 50],
  [37.95, [3.0, 1.9, 5.4], [2.8, 1.15, -2.3], 48],
  // outside: survived
  [38.0, [2.35, 1.45, 6.6], [2.2, 1.35, 0.6], 46, 'cut'],
  [39.0, [2.45, 1.6, 6.9], [2.2, 1.45, 1.2], 46],
  [42.0, [2.4, 2.6, 9.8], [2.2, 2.3, 0.5], 50],
];
const whipE = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
function camAt(t) {
  if (t <= CK[0][0]) return CK[0];
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { if (b[4] === 'cut') return a;
      const u = clamp((t - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? whipE(u) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const CUTS = CK.filter((k) => k[4] === 'cut').map((k) => k[0]);
const BEATS = [T.QUAKE, 3.28, T.IZ, T.FIRST, T.FALL, T.BREAK, T.NE, T.SURV, 14.1, T.NOTW, T.STEP1, T.TABLE, T.STEP2, T.GRAB, T.DONT, T.DEBRIS, T.SHARDS, T.STEP3, T.MAINS, T.AFTER, T.CHAN, T.LIFT, T.CONG];

// ---------- piecewise path: keys [t, x, z] ----------
function pathAt(keys, t) {
  if (t <= keys[0][0]) return { x: keys[0][1], z: keys[0][2], d: 0, dx: keys[1][1] - keys[0][1], dz: keys[1][2] - keys[0][2], moving: false };
  let d = 0;
  for (let i = 0; i < keys.length - 1; i++) { const a = keys[i], b = keys[i + 1]; const L = Math.hypot(b[1] - a[1], b[2] - a[2]);
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); return { x: lerp(a[1], b[1], u), z: lerp(a[2], b[2], u), d: d + L * u, dx: b[1] - a[1], dz: b[2] - a[2], moving: L > 0.001 }; }
    d += L; }
  const n = keys.length; return { x: keys[n - 1][1], z: keys[n - 1][2], d, dx: keys[n - 1][1] - keys[n - 2][1], dz: keys[n - 1][2] - keys[n - 2][2], moving: false };
}
// analytic ballistic with bounces on a horizontal floor (y = fy)
function ballistic(p0, v0, u, fy, e = 0.3, fr = 0.5, r = 0) {
  let [x, y, z] = p0, [vx, vy, vz] = v0, tt = u; const g = 9.8; let rest = false;
  for (let k = 0; k < 5 && tt > 0; k++) {
    const a = 0.5 * g, b = -vy, c = -(y - (fy + r)); const disc = b * b - 4 * a * c; const tHit = disc < 0 ? 0 : (-b + Math.sqrt(disc)) / (2 * a);
    if (tt < tHit) { x += vx * tt; z += vz * tt; y += vy * tt - 0.5 * g * tt * tt; tt = 0; break; }
    x += vx * tHit; z += vz * tHit; y = fy + r; const vyi = vy - g * tHit; tt -= tHit; vy = -vyi * e; vx *= fr; vz *= fr; if (Math.abs(vy) < 0.4) { rest = true; break; }
  }
  if (rest && tt > 0) { const s = Math.min(tt, 0.25); x += vx * s * 0.5; z += vz * s * 0.5; }
  return { p: [x, y, z], rest: rest || (y <= fy + r + 1e-4 && tt <= 0), hitT: 0 };
}
const firstHit = (p0, v0, fy, r = 0) => { const a = 4.9, b = -v0[1], c = -(p0[1] - (fy + r)); return (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a); };

export async function init(renderer, W, Hh, Qu) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xbfe0f6); scene.fog = new THREE.Fog(0xcfe6f6, 40, 140);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.05, 600); const camPrev = cam.clone(); scene.add(cam);
  scene.add(makeSky());
  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xfff4e6, 0x8a7a6a, 1.05); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35; }
  const key = new THREE.DirectionalLight(0xfff2e0, 1.7); scene.add(key.target); key.castShadow = true; key.shadow.mapSize.set(Qu === 'final' ? 4096 : 2048, Qu === 'final' ? 4096 : 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 60 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; scene.add(key);
  const fill = new THREE.DirectionalLight(0xc8d8ff, 0.45); fill.position.set(-6, 6, 14); scene.add(fill); scene.add(fill.target);
  const chL = new THREE.PointLight(0xffe2b0, 2.6, 7, 1.4); scene.add(chL);
  const stairL = new THREE.PointLight(0xfff0d8, 0, 8, 1.3); scene.add(stairL);
  const sparkL = new THREE.PointLight(0x8ac8ff, 0, 4, 1.5); scene.add(sparkL);

  // ---------- world ----------
  const street = makeStreet(); scene.add(street);
  const bld = new THREE.Group(); scene.add(bld);
  const house = makeBuilding(); bld.add(house); const HU = house.userData;
  const apt = makeApartment(); apt.g.position.y = F2; bld.add(apt.g); const AU = apt.U;
  const fac = makeFacade(); bld.add(fac); const FU = fac.userData;
  const crackG = makeGroundCrack([[3.6, 9.8], [3.3, 8.6], [3.5, 7.5], [3.0, 6.4], [3.2, 5.4], [2.7, 4.5], [2.9, 3.7], [2.5, 3.0]], 0.22, 4); scene.add(crackG);
  const crack2 = makeGroundCrack([[3.3, 8.6], [4.2, 8.0], [4.6, 7.1], [5.4, 6.6]], 0.12, 9); scene.add(crack2);
  // wall cracks: [parent, x, y, z, rotY, size, tex, tAppear]
  const cracks = [];
  const addCrack = (parent, x, y, z, ry, size, i, t0, scenes) => { const c = makeCrack(i, size); c.position.set(x, y, z); c.rotation.y = ry; c.rotation.z = hash(i * 9 + x) * 3; parent.add(c); cracks.push({ c, t0, scenes, size }); };
  addCrack(fac, -2.8, 4.6, Q.FZ + 0.012, 0, 2.2, 0, T.QUAKE, ['hook', 'end']); addCrack(fac, 0.9, 7.2, Q.FZ + 0.012, 0, 2.6, 1, T.QUAKE + 0.3, ['hook', 'end']); addCrack(fac, 4.2, 2.6, Q.FZ + 0.012, 0, 1.8, 2, 1.9, ['hook', 'end']);
  addCrack(fac, -4.5, 1.6, Q.FZ + 0.012, 0, 1.6, 1, 2.5, ['end']);
  addCrack(bld, -2.6, F2 + 2.2, Q.ZB + 0.012, 0, 1.4, 0, 9.6, ['room', 'room2', 'film', 'real']); addCrack(bld, 1.0, F2 + 2.5, Q.ZB + 0.012, 0, 1.2, 1, 16.6, ['room2']);
  addCrack(bld, -3.2, F2 + 0.6, Q.ZB + 0.012, 0, 1.1, 2, 23.6, ['room2']); addCrack(bld, Q.X0 + 0.212, F2 + 1.6, -1.0, Math.PI / 2, 1.3, 0, 24.5, ['room2']);
  addCrack(bld, 3.9, 1.0, Q.ZB + 0.012, 0, 1.4, 1, 24.4, ['room2']); addCrack(bld, 4.6, 4.0, Q.ZB + 0.012, 0, 1.3, 2, 24.8, ['room2']); addCrack(bld, 1.3, 7.6, Q.ZB + 0.012, 0, 1.4, 0, 24.9, ['room2']);

  // ---------- hero ----------
  const people = [];
  const HS = 0.7;
  const hero = new Char3D({ smooth: true, coat: '#f2962e', pants: '#2c4a78', shoes: '#e8e2d8', sole: '#6a5a4a', coatLen: 0, hair: '#4a2a18', skin: '#f2c49b', cuff: '#f2962e' }); bld.add(hero.group); hero.group.scale.setScalar(HS); people.push(hero);
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    hero.clayBump = clayBump; hero.clayTone = clayTone; }
  // t-shirt print + collar
  { const pr = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), sm(0xffffff, { roughness: 0.6 })); pr.position.set(0, 0.42, 0.172); hero.spine.add(pr); const st = new THREE.Mesh(new THREE.CircleGeometry(0.05, 5), sm(0xe8302a)); st.position.set(0, 0.42, 0.175); hero.spine.add(st);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), sm(0xd8782a)); collar.rotation.x = Math.PI / 2; collar.position.y = 0.66; collar.scale.set(1.05, 0.8, 1); hero.spine.add(collar); }
  const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial || o.material.emissive?.r > 0.1) return; const m = o.material; done.add(m); if (!m.map) m.map = hero.clayTone; m.bumpMap = hero.clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
  for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const heroBody = []; hero.group.traverse((o) => { if (o.isMesh && o !== hero.faceMesh) heroBody.push(o); });
  // props
  const cup = makeCup(0xffffff); hero.hands[0].add(cup); cup.position.set(0.0, -0.07, 0.02); cup.rotation.set(0, Math.PI / 2, 0); cup.scale.setScalar(1.3);
  const cupFly = makeCup(0xffffff); cupFly.scale.setScalar(HS * 1.3); bld.add(cupFly);
  const shades = makeShades(); shades.position.set(0, 0.32, 0.27); hero.head.add(shades);
  const phone = makePhone(canvasTex(150, 300, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8302a'; c.fillRect(0, 0, w, 70); c.fillStyle = '#ffb21f'; c.beginPath(); c.arc(w / 2, 80, 30, 0, 7); c.fill(); c.fillStyle = '#111'; c.font = '800 30px Mont'; c.textAlign = 'center'; c.fillText('Д', w / 2, 92); c.fillStyle = '#e8302a'; c.beginPath(); c.roundRect(18, 160, w - 36, 36, 18); c.fill(); }));
  hero.hands[1].add(phone); phone.position.set(0, -0.08, 0.05); phone.rotation.set(-Math.PI / 2 + 0.3, 0, 0); phone.scale.setScalar(1.6);
  const flower = new THREE.Group(); { const lm = sm(0x3f8a3a); for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), lm); l.scale.set(1, 2.2, 0.5); l.position.set(Math.cos(i * 1.6) * 0.06, 0.08, Math.sin(i * 1.6) * 0.06); l.rotation.set(Math.sin(i * 1.6) * 0.6, 0, -Math.cos(i * 1.6) * 0.6); flower.add(l); }
    const fm = sm(0xf2c21f); for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), fm); f.position.set(Math.cos(i * 2.1) * 0.05, 0.2 + i * 0.03, Math.sin(i * 2.1) * 0.05); flower.add(f); }
    const soil = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, 6.3, 0, Math.PI / 2), sm(0x4a3020, { roughness: 1 })); soil.scale.y = 0.35; flower.add(soil); shadowAll(flower); }
  flower.position.set(0, 0.6, 0); hero.head.add(flower);

  // ---------- falling things ----------
  const cab = AU.cab, CI = cab.userData.items;
  // dish fall schedule: item index → [tStart, vx, vz]
  const DF = [[0, 7.42, -0.25, 0.9], [2, 7.6, 0.2, 1.0], [5, 7.75, 0.1, 0.8], [6, 7.95, -0.1, 0.9], [3, 8.12, 0.25, 0.85], [8, 8.25, -0.2, 0.7], [7, 8.4, 0.15, 0.9], [1, 8.55, -0.1, 0.8]];
  const dishSh = DF.map(([i], k) => { const kind = CI[i].userData.kind; const col = kind === 'vase' ? 0x3a8ad8 : kind === 'cup' && i === 5 ? 0xe86a8a : kind === 'cup' && i === 7 ? 0x2a6ad8 : 0xffffff; const s = makeShards(7, col, kind === 'plate' ? 0.07 : 0.05, 30 + k); s.forEach((o) => cab.add(o)); return s; });
  const cupSh = makeShards(6, 0xffffff, 0.05, 77); cupSh.forEach((o) => bld.add(o));
  // hook debris (world/building coords)
  const slab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 0.7), new THREE.MeshStandardMaterial({ color: 0xb8b2a8, roughness: 0.9 })); slab.castShadow = slab.receiveShadow = true; bld.add(slab);
  { const r = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.05), sm(0xc8463a)); r.position.set(0, 0.36, 0.3); r.rotation.x = 0.4; slab.add(r); r.castShadow = true; }
  const bricks = []; for (let i = 0; i < 9; i++) { const b = makeBrick(); bld.add(b); bricks.push(b); }
  const potSh = makeShards(7, 0xc8683a, 0.07, 55); potSh.forEach((o) => bld.add(o));
  const soilBits = []; for (let i = 0; i < 6; i++) { const s = makeChunk(0.035, 60 + i, 0x4a3020); bld.add(s); soilBits.push(s); }
  // interior chunks: film (around the doorway), real (on the head), stay (table top + floor + big), plus glass
  const chunks = []; for (let i = 0; i < 26; i++) { const c = makeChunk(0.07 + hash(i * 3) * 0.08, 100 + i); bld.add(c); chunks.push(c); }
  const bigChunk = makeChunk(0.32, 7, 0xd8d0c4); bld.add(bigChunk);
  const glassSh = makeGlassShards(20, 9); glassSh.forEach((o) => bld.add(o));
  // ---------- particles ----------
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; for (let i = 0; i < 50; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xd8ccb8, transparent: true, opacity: 0.6, depthWrite: false })); p.visible = false; bld.add(p); puffs.push(p); }
  const dust = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 4, 3), new THREE.MeshBasicMaterial({ color: 0xeee4d0 }), 160); dust.frustumCulled = false; bld.add(dust);
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.01, 0.07, 0.01), new THREE.MeshBasicMaterial({ color: 0xcfe8ff, toneMapped: false }), 60); sparks.frustumCulled = false; bld.add(sparks);
  const liftSign = makeSign(['ЛИФТ', 'НЕ РАБОТАЕТ'], 0.5, 0.34); liftSign.position.set(2.2, 1.45, Q.ZB - 0.02); liftSign.rotation.z = -0.08; bld.add(liftSign);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.3, distanceExponent: 1.5, thickness: 1.2, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.7; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.28, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new QuakeHUD(renderer, W, Hh);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler(), bb = new THREE.Box3();

  // ---------- helpers ----------
  const place = (x, y, z, ry) => { hero.group.position.set(x, y, z); hero.group.rotation.set(0, ry, 0); };
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  const visBody = () => heroBody.filter((o) => { let p = o; while (p) { if (!p.visible) return false; if (p === hero.group) return true; p = p.parent; } return true; });
  const boxPrecise = (objs) => { hero.group.updateMatrixWorld(true); bb.makeEmpty(); for (const o of objs) bb.expandByObject(o, true); bb.min.sub(bld.position); bb.max.sub(bld.position); return bb; };
  // standing head-top height (unscaled → world via HS)
  let headTop; { place(0, 0, 0, 0); hero.pose({}); cup.visible = shades.visible = phone.visible = flower.visible = false; headTop = boxPrecise(visBody()).max.y; }
  // put the feet on the surface y (after posing)
  const ground = (y) => { const b = boxPrecise(visBody()); hero.group.position.y += y + 0.002 - b.min.y; };
  const heading = (dx, dz) => Math.atan2(dx, dz);
  // IK: arm [fwd, out] + elbow so that the fist reaches the target (building coords)
  function reach(side, base, target, k = 1) { const key = side ? 'armL' : 'armR', ek = side ? 'elbowL' : 'elbowR'; let a = [...(base[key] || [1.0, 0.3, 0])], e = 0.3; const tip = V3();
    const tw = target.clone().add(bld.position);
    const err = () => { hero.pose({ ...base, [key]: a, [ek]: e }); hero.group.updateMatrixWorld(true); hero.hands[side].localToWorld(tip.set(0, -0.06, 0)); return tip.distanceTo(tw); };
    let best = err(); for (let it = 0; it < 50; it++) { const st = 0.2 * Math.pow(0.92, it); for (const [i, d] of [[0, st], [0, -st], [1, st], [1, -st], [2, st], [2, -st]]) { const old = i < 2 ? a[i] : e; if (i < 2) a[i] += d; else e = clamp(e + d, 0, 2.4); const v = err(); if (v < best) best = v; else { if (i < 2) a[i] = old; else e = old; } } }
    const p0 = base[key] || [0.2, 0.1, 0]; const out = { ...base, [key]: [lerp(p0[0], a[0], k), lerp(p0[1], a[1], k), 0], [ek]: lerp(base[ek] ?? 0.3, e, k) }; return out; }

  // ---------- poses ----------
  const P_TEA = (t) => ({ armR: [0.85, 0.2, 0.25], elbowR: 1.75 + Math.sin(t * 1.7) * 0.06, armL: [0.1, 0.12, 0], elbowL: 0.25, head: [0.04, 0.12, 0.04] });
  const P_KNEEL = (lean = 0.85) => ({ legR: [1.5, 0.2], legL: [1.5, 0.2], kneeR: 2.95, kneeL: 2.95, footR: -1.45, footL: -1.45, hipY: -0.8, spine: [lean, 0, 0], head: [-0.55, 0, 0], armR: [0.9, 0.3, 0], elbowR: 0.9, armL: [0.9, 0.3, 0], elbowL: 0.9 });
  const P_CRAWL = (ph, low = 0) => { const s = Math.sin(ph); return { legR: [0.25 + s * 0.25 + low * 0.25, 0.12], legL: [0.25 - s * 0.25 + low * 0.25, 0.12], kneeR: 1.75 + low * 0.3, kneeL: 1.75 + low * 0.3, footR: -0.3, footL: -0.3, hipY: -0.5, spine: [1.45 + low * 0.12, 0, 0], head: [-0.85 - low * 0.35, 0, 0], armR: [1.3 - s * 0.3 + low * 0.35, 0.18 + low * 0.25, 0], elbowR: 0.25 + low * 1.3, armL: [1.3 + s * 0.3 + low * 0.35, 0.18 + low * 0.25, 0], elbowL: 0.25 + low * 1.3 }; };
  const fitLow = (fn) => { let p; for (let low = 0; low <= 1.5001; low += 0.125) { p = fn(low); hero.pose(p); ground(F2); if (boxPrecise(visBody()).max.y < TOPLIM) break; } return p; };
  const P_PANIC = (t) => { const f = Math.sin(t * 15); return { armR: [2.6 + f * 0.35, 0.5, 0], elbowR: 0.5 + f * 0.3, armL: [2.6 - f * 0.35, 0.5, 0], elbowL: 0.5 - f * 0.3, legR: [0.35 + f * 0.25, 0.12], legL: [0.1 - f * 0.25, 0.12], kneeR: 0.5 + f * 0.2, kneeL: 0.4 - f * 0.2, head: [-0.2, Math.sin(t * 9) * 0.3, 0], spine: [-0.05, Math.sin(t * 7) * 0.15, 0] }; };
  const P_COOL = { armR: [0.25, 0.32, -0.2], elbowR: 0.35, armL: [0.25, 0.32, 0.2], elbowL: 0.35, spine: [-0.06, 0, 0], head: [-0.08, 0.15, 0.06], legR: [0, 0.12], legL: [0, 0.12] };
  const P_THUMB = { armR: [1.35, 0.35, 0], elbowR: 1.45, armL: [0.2, 0.25, 0], head: [0, 0, 0.12], legR: [0, 0.12], legL: [0, 0.12], spine: [-0.04, 0, 0] };
  const P_DIZZY = (t) => ({ armR: [0.3, 0.55 + Math.sin(t * 4) * 0.1, 0], elbowR: 0.4, armL: [0.3, 0.55 - Math.sin(t * 4) * 0.1, 0], elbowL: 0.4, spine: [0.05, 0, Math.sin(t * 3.2) * 0.12], head: [0.15, 0, Math.sin(t * 3.2 + 1) * 0.2], legR: [0.05, 0.15], legL: [0.05, 0.15], kneeR: 0.2, kneeL: 0.2 });

  // tall table limits for the "under the table" fit (world, building coords)
  const TOPLIM = F2 + Q.TH - Q.TT - 0.1 - 0.025; // below the apron
  const legPos = (sx, sz) => V3(Q.TX + sx * (Q.TW / 2 - 0.08), F2, Q.TZ + sz * (Q.TD / 2 - 0.08));
  const tableJit = (t) => { const A = quakeAmp(t); const held = t > T.GRAB + 0.3 && t < 33.4; return held ? [0, 0] : [Math.sin(t * 23) * 0.012 * A, Math.sin(t * 19 + 1) * 0.008 * A]; };
  // hero under the table: kneeling, facing the camera; lean is increased until the head clears the apron
  function underTable(t, hands, phoneK = 0, ph0 = 0) {
    const x = Q.TX, z = Q.TZ + 0.06; place(x, F2, z, 0); let lean = 0.75, p;
    for (let k = 0; k < 8; k++) { p = P_KNEEL(lean); if (phoneK > 0) p = mixPose(p, { armL: [1.25, 0.05, -0.2], elbowL: 1.55, head: [-0.05, 0, 0] }, phoneK); hero.pose(p); ground(F2); const b = boxPrecise(visBody()); if (b.max.y < TOPLIM) break; lean += 0.08; }
    if (hands > 0) { const sh = Math.sin(t * 17) * 0.004 * quakeAmp(t); p = reach(0, p, legPos(-1, 1).add(V3(0.05, 0.42 + sh, -0.05)), hands); if (phoneK <= 0) p = reach(1, p, legPos(1, 1).add(V3(-0.05, 0.42 - sh, -0.05)), hands); }
    hero.pose(p); ground(F2); return p;
  }

  // ---------- hero per scene ----------
  function heroUpdate(t) {
    const H = hero; let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; let blinkOK = true;
    H.group.visible = true; H.group.scale.set(HS, HS, HS); cup.visible = shades.visible = phone.visible = flower.visible = false; const sc = sceneOf(t);
    if (sc === 'hook') {
      // inside behind the door → burst out → stop at the debris → pot on the head
      const K = [[2.3, 2.2, -0.7], [3.12, 2.2, 1.85], [3.3, 2.2, 1.95]]; const P = pathAt(K, t); const run = t > 2.3 && t < 3.2;
      H.group.visible = t > 2.25; place(P.x, 0, P.z, 0);
      if (run) { p = walkPose(P.d * 4.2, 0.65, 1); p.armR = [2.3 + Math.sin(t * 15) * 0.3, 0.55, 0]; p.armL = [2.3 - Math.sin(t * 15) * 0.3, 0.55, 0]; p.elbowR = p.elbowL = 0.5; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false; }
      else if (t < T.IZ) { const k = smooth(seg(t, 3.2, 3.35)); p = mixPose(walkPose(0, 0.65, 1), { spine: [-0.25, 0, 0], armR: [1.4, 0.7, 0], elbowR: 1.2, armL: [1.4, 0.7, 0], elbowL: 1.2, legR: [0.25, 0.12], legL: [-0.15, 0.12], kneeR: 0.25, kneeL: 0.1, head: [-0.15, 0, 0] }, k); f = { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = false; }
      else { const sq = Math.exp(-(t - T.IZ) * 7); p = P_DIZZY(t); f = { eyes: t < T.IZ + 0.25 ? 'squeeze' : 'dizzy', mouth: 'wavy' }; blinkOK = false; flower.visible = true; H.group.scale.set(HS * (1 + 0.12 * sq), HS * (1 - 0.18 * sq), HS * (1 + 0.12 * sq)); }
      H.pose(p); ground(0);
    } else if (sc === 'room' ) {
      const x = -0.35, z = -1.15; place(x, F2, z, -0.25);
      if (t < T.MAIN) { cup.visible = true; p = P_TEA(t); f = { eyes: 'happy', mouth: 'smile' };
        if (t > 5.4) { p.head = [-0.45, -0.2, 0.05]; f = { eyes: 'open', mouth: 'o', brow: 'up' }; } // looks up at the chandelier
        if (t > 6.6) { p.head = [-0.05, -0.75, 0]; H.group.rotation.y = -0.55; f = { eyes: 'open', mouth: 'flat', brow: 'worried' }; }
        if (t > 8.2) { f = { eyes: 'wide', mouth: 'o', brow: 'up' }; p.armL = [0.9, 0.35, 0]; p.elbowL = 1.8; }
      } else { // panic: cup thrown up, flailing and jumping
        const u = t - T.MAIN; cup.visible = u < 0.12; const k = smooth(seg(t, T.MAIN, T.MAIN + 0.15));
        p = mixPose(P_TEA(t), P_PANIC(t), k); f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false;
        H.group.rotation.y = Math.sin(t * 6) * 0.5; if (u > 0.15) H.group.position.y += Math.abs(Math.sin(u * 10)) * 0.12;
        if (t > 10.3) { const c = smooth(seg(t, 10.3, 10.55)); p = mixPose(p, { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0], spine: [-0.08, 0, 0], head: [-0.15, 0, 0] }, c); H.group.position.y = F2 + (H.group.position.y - F2) * (1 - c); f = { eyes: 'closed', mouth: 'blow', brow: null }; }
      }
      { const jy = Math.max(0, H.group.position.y - F2); H.pose(p); ground(F2); H.group.position.y += jy; }
    } else if (sc === 'film') { // cool guy in the doorway
      shades.visible = true; place(1.6, F2, -1.4, -Math.PI / 2); p = { ...P_COOL }; f = { eyes: 'open', mouth: 'smile', brow: 'flat' }; blinkOK = false;
      const w = 0.03 * Math.sin(t * 2); p.spine = [-0.06, w, 0];
      if (t > T.SURV - 0.15) { const k = smooth(seg(t, T.SURV - 0.15, T.SURV + 0.1)); p = mixPose(P_COOL, P_THUMB, k); f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      H.pose(p); ground(F2);
    } else if (sc === 'real') { // same pose — the door slams into him, plaster on the head
      const hit = doorHitT; const shove = smooth(seg(t, hit, hit + 0.45)); place(lerp(1.6, 2.02, shove), F2, -1.4 + 0.2 * shove, -Math.PI / 2 - 0.5 * shove);
      p = { ...P_COOL }; f = { eyes: 'open', mouth: 'smile', brow: 'flat' };
      if (t > T.LIFE - 0.1 && t < hit) f = { eyes: 'wide', mouth: 'o', brow: 'up' };
      if (t >= hit) { const sq = Math.exp(-(t - hit) * 8); p = { armR: [0.6, 1.0, 0], elbowR: 0.3, armL: [0.9, 0.9, 0], elbowL: 0.5, spine: [0.1, 0, -0.35 * Math.exp(-(t - hit) * 4)], legR: [0.3, 0.3], legL: [-0.1, 0.1], kneeR: 0.3, head: [0.1, 0, -0.3] }; H.group.scale.set(HS * (1 - 0.18 * sq), HS * (1 + 0.05 * sq), HS); f = { eyes: 'squeeze', mouth: 'wavy' }; blinkOK = false; }
      if (t > T.NOTW) { const sq = Math.exp(-(t - T.NOTW) * 9); p = P_DIZZY(t); H.group.scale.set(HS * (1 + 0.1 * sq), HS * (1 - 0.15 * sq), HS * (1 + 0.1 * sq)); f = { eyes: t < T.NOTW + 0.3 ? 'squeeze' : 'x', mouth: 'wavy' }; blinkOK = false; }
      H.pose(p); ground(F2);
    } else if (sc === 'room2') {
      if (t < T.STEP1 + 0.25) { place(0.9, F2, -1.1, -0.2); p = { armR: [0.15, 0.15, 0], armL: [0.15, 0.15, 0], head: [0, 0, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'angry' };
        if (t > T.SO - 0.2 && t < T.SO + 0.3) p.head = [0.18 * Math.sin(seg(t, T.SO - 0.2, T.SO + 0.3) * Math.PI * 2), 0, 0];
        H.pose(p); ground(F2); }
      else if (t < 17.55) { // run to the table
        const K = [[T.STEP1 + 0.25, 0.9, -1.1], [17.0, 0.32, -1.45], [17.45, 0.2, -2.15], [17.55, 0.15, -2.15]]; const P = pathAt(K, t); place(P.x, F2, P.z, heading(P.dx, P.dz));
        const k = smooth(seg(t, T.STEP1 + 0.25, T.STEP1 + 0.4)); p = mixPose({}, walkPose(P.d * 4.2, 0.6, 0.8), k); f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; H.pose(p); ground(F2); }
      else if (t < T.TABLE) { // drop to all fours (facing -x)
        const k = smooth(seg(t, 17.55, T.TABLE)); place(0.15, F2, -2.15, -Math.PI / 2); p = fitLow((lw) => mixPose(walkPose(0, 0.6, 0.8), P_CRAWL(0, lw), k)); f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; }
      else if (t < T.UNDER) { // crawl under
        const u = seg(t, T.TABLE, T.UNDER); const x = lerp(0.15, Q.TX, u); place(x, F2, -2.15, -Math.PI / 2); p = fitLow((lw) => P_CRAWL(u * 9, lw)); f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; }
      else if (t < T.STEP2 + 0.1) { // turn to face the camera and kneel
        const k = smooth(seg(t, T.UNDER, T.STEP2 + 0.1)); const x = Q.TX, z = lerp(-2.15, Q.TZ + 0.06, k); place(x, F2, z, lerp(-Math.PI / 2, 0, k));
        let lean = 0.75; for (let i = 0; i < 10; i++) { p = mixPose(P_CRAWL(0, 1), P_KNEEL(lean), k); H.pose(p); ground(F2); if (boxPrecise(visBody()).max.y < TOPLIM) break; lean += 0.08; }
        f = { eyes: 'open', mouth: 'flat', brow: 'angry' }; }
      else if (t < T.SLOW) { // under the table: hold the legs, wait, phone
        const hands = smooth(seg(t, T.GRAB - 0.25, T.GRAB + 0.1)) * (1 - smooth(seg(t, 31.9, 32.2))) + smooth(seg(t, 32.9, 33.2)) * 0;
        const phK = smooth(seg(t, T.THEN2 + 0.05, T.SUB + 0.2)) * (1 - smooth(seg(t, 33.15, 33.4))); phone.visible = phK > 0.3;
        underTable(t, hands, phK); f = { eyes: 'open', mouth: 'flat', brow: 'angry' };
        if (t > T.GRAB) f = { eyes: 'open', mouth: 'wavy', brow: 'angry' };
        if (t > 25.9 && t < 28.6) f = { eyes: (t % 0.9) < 0.45 ? 'squeeze' : 'wide', mouth: 'wavy', brow: 'up' };
        if (t > 31.6) f = { eyes: 'open', mouth: 'smile', brow: null }; if (phK > 0.3) f = { eyes: 'happy', mouth: 'grin' }; }
      else if (t < 34.0) { // crawl out to the right (slowly)
        const k = smooth(seg(t, T.SLOW, T.SLOW + 0.25)); const u = seg(t, T.SLOW + 0.15, 34.0);
        if (u <= 0) { place(Q.TX, F2, lerp(Q.TZ + 0.06, -2.15, k), lerp(0, Math.PI / 2, k)); let lean = 0.75; for (let i = 0; i < 10; i++) { p = mixPose(P_KNEEL(lean), P_CRAWL(0, 1), k); H.pose(p); ground(F2); if (boxPrecise(visBody()).max.y < TOPLIM) break; lean += 0.08; } }
        else { place(lerp(Q.TX, -0.25, u), F2, -2.15, Math.PI / 2); p = fitLow((lw) => P_CRAWL(u * 7, lw * (1 - smooth(seg(u, 0.7, 1))))); }
        f = { eyes: 'open', mouth: 'flat', brow: 'worried' }; }
      else if (t < 34.4) { const k = smooth(seg(t, 34.0, 34.4)); place(-0.25, F2, -2.15, Math.PI / 2); p = mixPose(P_CRAWL(0), {}, k); H.pose(p); ground(F2); f = { eyes: 'open', mouth: 'flat', brow: 'worried' }; }
      else if (t < 35.15) { // tiptoe toward the doorway
        const K = [[34.4, -0.25, -2.15], [35.15, 0.65, -1.55]]; const P = pathAt(K, t); place(P.x, F2, P.z, heading(P.dx, P.dz)); p = walkPose(P.d * 6.5, 0.35); p.armR = [0.6, 0.5, 0]; p.armL = [0.6, 0.5, 0]; p.elbowR = p.elbowL = 1.3; p.spine = [0.18, 0, 0]; H.pose(p); ground(F2); f = { eyes: 'open', mouth: 'flat', brow: 'worried' }; }
      else { // stairs: back flight B0 (down to +x), mid landing, front flight A0 (down to -x), ground landing
        const zB = -2.32, zA = -1.62;
        const K = [[35.15, 2.45, zB], [35.45, 2.7, zB], [36.45, 4.55, zB], [36.55, 4.95, zB], [36.85, 4.95, zA], [36.95, 4.55, zA], [37.85, 2.7, zA], [38.0, 2.4, zA + 0.15]];
        const P = pathAt(K, t); place(P.x, 0, P.z, heading(P.dx, P.dz));
        // y from the step tops under the feet (filtered over the last 0.1 s)
        const yAt = (tt) => { const q = pathAt(K, tt); const surf = (x, z) => { if (z < -2.0) { if (x <= Q.LX1) return F2; if (x >= Q.MX0) return 1.5; return Math.max(stepTop(x - 0.13, 'B', 0), stepTop(x + 0.13, 'B', 0)); } if (x >= Q.MX0) return 1.5; if (x <= Q.LX1) return 0; return Math.max(stepTop(x - 0.13, 'A', 0), stepTop(x + 0.13, 'A', 0)); };
          const xs = [q.x - 0.13, q.x + 0.13].map((xx) => Math.max(surf(clamp(xx, -10, 10), q.z), 0)); return Math.max(surf(q.x, q.z), ...xs); };
        let ys = 0; for (let i = 0; i < 5; i++) ys += yAt(t - i * 0.025); ys /= 5; ys = Math.max(ys, yAt(t) - 0.001 > ys ? ys : ys);
        p = walkPose(P.d * 5.5, 0.4); f = { eyes: 'open', mouth: 'smile', brow: null }; if (t > T.LIFT) f = { eyes: 'open', mouth: 'o', brow: 'up' };
        H.pose(p); H.group.position.y = ys; const b = boxPrecise(visBody()); H.group.position.y += ys + 0.002 - b.min.y; }
    } else { // end: outside, walk out of the entrance and celebrate
      const K = [[38.0, 2.2, -0.3], [38.75, 2.2, 1.6]]; const P = pathAt(K, t); place(P.x, 0, P.z, 0);
      if (t < 38.75) { p = walkPose(P.d * 5.5, 0.45); f = { eyes: 'happy', mouth: 'grin' }; }
      else { const j = Math.abs(Math.sin((t - 38.75) * 4.4)); const on = t < 41.0; p = { armR: [2.8, 0.55, 0], elbowR: 0.2 + j * 0.3, armL: [2.8, 0.55, 0], elbowL: 0.2 + j * 0.3, legR: [0.3 * j, 0.15], legL: [0.3 * j, 0.15], kneeR: 0.5 * j, kneeL: 0.5 * j, head: [-0.15, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; blinkOK = false;
        if (!on) { p = P_THUMB; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; blinkOK = true; }
        H.pose(p); ground(0); if (on) H.group.position.y += j * 0.35; if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' }; H.setFace(f); return; }
      H.pose(p); ground(0);
    }
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' }; H.setFace(f);
  }

  // door: find the closing angle where the leaf first touches the hero (sampled points on the closing face)
  const DOOR = AU.door; let doorHitT = 14.24, doorTheta = -0.3;
  function doorContact() { // with the hero posed in P_COOL at the doorway
    place(1.6, F2, -1.4, -Math.PI / 2); hero.group.scale.setScalar(HS); hero.pose(P_COOL); ground(F2); hero.group.updateMatrixWorld(true);
    const boxes = visBody().map((o) => { const b = new THREE.Box3().setFromObject(o, true); const c = b.getCenter(V3()); const s = b.getSize(V3()).multiplyScalar(0.42); return new THREE.Box3(c.clone().sub(s), c.clone().add(s)); });
    const hx = DOOR.position.x, hz = DOOR.position.z; const touches = (th) => { const n = V3(Math.cos(th), 0, -Math.sin(th)); for (let d = 0.05; d < 0.98; d += 0.06) for (let y = 0.2; y < 2.0; y += 0.15) { const p = V3(hx + d * Math.sin(th), F2 + y, hz + d * Math.cos(th)).addScaledVector(n, 0.03).add(bld.position); if (boxes.some((b) => b.containsPoint(p))) return true; } return false; };
    let lo = -Math.PI / 2, hi = 0; if (touches(lo)) return lo; if (!touches(hi)) return hi; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (touches(m)) hi = m; else lo = m; } return lo; }
  doorTheta = doorContact();
  let cupP0; { heroUpdate(T.MAIN + 0.12); hero.group.updateMatrixWorld(true); const w = V3(); hero.hands[0].localToWorld(w.set(0, -0.07, 0.05)); w.sub(bld.position); cupP0 = [w.x, w.y, w.z]; }
  const doorAngle = (t) => { const sc = sceneOf(t); if (sc === 'hook' || sc === 'end') return 0;
    if (sc === 'real') { if (t < T.LIFE) return -Math.PI / 2; if (t < doorHitT) return lerp(-Math.PI / 2, doorTheta, easeIn(seg(t, T.LIFE, doorHitT))); return doorTheta - 0.22 * (1 - Math.exp(-(t - doorHitT) * 9)) - Math.abs(bump(t, doorHitT, 0.08, 18, 7)); }
    return -Math.PI / 2; };

  // ---------- debris state ----------
  // falling chunks list: [startT, p0, v0, floorY, scenes]
  const TT = F2 + Q.TH; // table top
  const CH = [];
  // film: chunks around the doorway hero (fall on the floor of the room)
  for (let i = 0; i < 6; i++) CH.push({ t0: 11.0 + i * 0.32, p0: [0.3 + hash(i) * 0.65, F2 + 2.7, -0.3 - hash(i * 5) * 1.3], v0: [(hash(i * 7) - 0.5) * 0.6, 0, 0.2], fy: F2, sc: ['film'] });
  // real: plaster on the head (computed below), stay: table top + floor
  const headHitP = V3(1.98, F2 + headTop * HS * 0.98, -1.35);
  CH.push({ t0: T.NOTW - firstHit([0, F2 + 2.7, 0], [0, 0, 0], headHitP.y, 0.07), p0: [headHitP.x, F2 + 2.7, headHitP.z], v0: [0, 0, 0], fy: headHitP.y, sc: ['real'], head: true });
  for (let i = 0; i < 6; i++) CH.push({ t0: 25.4 + i * 0.28, p0: [Q.TX - 0.4 + hash(i * 11) * 0.8, F2 + 2.68, Q.TZ - 0.25 + hash(i * 13) * 0.5], v0: [(hash(i * 3) - 0.5) * 0.3, 0, (hash(i * 4) - 0.5) * 0.3], fy: TT, sc: ['room2'], top: true });
  for (let i = 0; i < 6; i++) CH.push({ t0: 24.6 + i * 0.45, p0: [[-3.2, -2.5, -3.6, 0.4, -2.9, -1.0][i], F2 + 2.7, [-1.0, -0.4, -2.6, -0.5, -3.3, -0.6][i]], v0: [0, 0, 0.1], fy: F2, sc: ['room2'] });
  for (let i = 0; i < 6; i++) CH.push({ t0: 0.9 + i * 0.36, p0: [[-1.5, 4.3, -0.4, 4.9, 0.3, -2.4][i], 9.4, 0.5 + hash(i * 17) * 0.6], v0: [0, 0, 0.3], fy: 0, sc: ['hook'] });
  const bigT0 = 27.5 - firstHit([0, F2 + 2.6, 0], [0, 0, 0], F2, 0.2);
  function debrisUpdate(t) {
    const sc = sceneOf(t);
    CH.forEach((c, i) => { const m = chunks[i]; if (!m) return; const on = c.sc.includes(sc) && t > c.t0; m.visible = on; if (!on) return;
      const r = m.geometry.boundingBox.max.y; let res;
      if (c.head) { const th = firstHit(c.p0, c.v0, c.fy, r); const u = t - c.t0; if (u < th) res = ballistic(c.p0, c.v0, u, c.fy, 0, 0, r); else res = ballistic([c.p0[0], c.fy + r, c.p0[2]], [0.9, 1.6, 0.35], u - th, F2, 0.3, 0.5, r); }
      else { res = ballistic(c.p0, c.v0, t - c.t0, c.fy, 0.3, 0.5, r); if (c.top) { res.p[0] = clamp(res.p[0], Q.TX - Q.TW / 2 + 0.1, Q.TX + Q.TW / 2 - 0.1); res.p[2] = clamp(res.p[2], Q.TZ - Q.TD / 2 + 0.1, Q.TZ + Q.TD / 2 - 0.1); const j = tableJit(t); res.p[0] += j[0]; res.p[2] += j[1]; } }
      m.position.set(...res.p); m.rotation.set(i * 1.3 + (res.rest ? 0 : (t - c.t0) * 5), i * 0.7, 0); });
    // big chunk at the doorway side
    { const on = sc === 'room2' && t > bigT0; bigChunk.visible = on; if (on) { const res = ballistic([0.95, F2 + 2.6, -0.45], [0, 0, 0], t - bigT0, F2, 0.25, 0.4, 0.2); bigChunk.position.set(...res.p); bigChunk.rotation.set(0.4, 0.3, 0); } }
    // glass shards from the window
    glassSh.forEach((g, i) => { const t0 = T.SHARDS; const on = sc === 'room2' && t > t0; g.visible = on; if (!on) return; const p0 = [lerp(Q.WX0 + 0.1, Q.WX1 - 0.1, hash(i * 3)), F2 + lerp(Q.WY0 + 0.1, Q.WY1 - 0.1, hash(i * 7)), Q.ZB - 0.08];
      const v0 = [(hash(i * 5) - 0.5) * 1.2, 0.4 + hash(i * 9) * 1.2, 0.3 + hash(i * 11) * 1.2]; const res = ballistic(p0, v0, t - t0, F2 + 0.004, 0.15, 0.3, 0);
      g.position.set(...res.p); if (res.rest) g.rotation.set(-Math.PI / 2, 0, i); else g.rotation.set((t - t0) * (5 + i), i, (t - t0) * 3); });
    HU.glass.forEach((g) => (g.visible = !(sc === 'room2' && t > T.SHARDS)));
    // dishes
    CI.forEach((o) => { o.visible = true; o.position.copy(o.userData.rest); o.rotation.copy(o.userData.restR); });
    if (sc !== 'hook') DF.forEach(([idx, t0, vx, vz], k) => { const o = CI[idx]; const sh = dishSh[k]; const r = o.userData.rest; const u = t - t0;
      const slideT = 0.22; const zOut = cab.userData.D + 0.08 - r.z; let shattered = false;
      if (u > 0 && u < slideT) { const k2 = easeIn(u / slideT); o.position.z = r.z + zOut * k2; o.rotation.x = o.userData.restR.x - k2 * 0.6; }
      else if (u >= slideT) { const p0 = [r.x, r.y, r.z + zOut]; const fu = u - slideT; const th = firstHit(p0, [vx, 0.2, vz], 0, 0.02); if (fu < th) { const res = ballistic(p0, [vx, 0.2, vz], fu, 0, 0, 0, 0.02); o.position.set(...res.p); o.rotation.set(-0.6 - fu * 6, fu * 3, fu * 4); } else { shattered = true; o.visible = false;
        const ip = [r.x + vx * th, 0.01, r.z + zOut + vz * th]; sh.forEach((s, j) => { const a = j / sh.length * Math.PI * 2 + k; const res = ballistic([ip[0], 0.03, ip[2]], [Math.cos(a) * (0.5 + hash(j + k * 7) * 0.7), 0.8 + hash(j * 3 + k) * 1.2, Math.abs(Math.sin(a)) * 0.6 + 0.2], fu - th, 0.0, 0.2, 0.4, 0.004);
          res.p[0] = clamp(res.p[0], -0.75, 0.9); res.p[2] = clamp(res.p[2], 0.08, 1.4); s.position.set(...res.p); s.rotation.set(res.rest ? -Math.PI / 2 : fu * 9 + j, j * 1.1, res.rest ? j : fu * 5); s.visible = true; }); } }
      if (!shattered) sh.forEach((s) => (s.visible = false));
      // jitter the remaining ones
    });
    if (sc === 'hook') dishSh.forEach((sh) => sh.forEach((s) => (s.visible = false)));
    CI.forEach((o, i) => { if (!DF.some((d) => d[0] === i) || t < DF.find((d) => d[0] === i)[1]) { const A = quakeAmp(t); o.position.x += Math.sin(t * 31 + i) * 0.006 * A; o.rotation.z += Math.sin(t * 27 + i * 2) * 0.05 * A; } });
    // the tea cup (thrown at panic) → shards on the floor
    { const t0 = T.MAIN + 0.12; const on = (sc === 'room' || sc === 'room2') && t > t0; const p0 = cupP0, v0 = [0.4, 2.4, 0.6]; const th = firstHit(p0, v0, F2, 0.04); const u = t - t0;
      cupFly.visible = on && u < th && sc === 'room'; if (cupFly.visible) { const res = ballistic(p0, v0, u, F2, 0, 0, 0.04); cupFly.position.set(...res.p); cupFly.rotation.set(u * 8, 0, u * 5); }
      cupSh.forEach((s, j) => { s.visible = on && u >= th; if (!s.visible) return; const ip = [p0[0] + v0[0] * th, F2 + 0.03, p0[2] + v0[2] * th]; const a = j * 1.05; const res = ballistic(ip, [Math.cos(a) * 0.8, 1.0 + hash(j) * 0.8, Math.sin(a) * 0.6], u - th, F2, 0.2, 0.4, 0.004); res.p[2] = Math.min(res.p[2], -0.1); s.position.set(...res.p); s.rotation.set(res.rest ? -Math.PI / 2 : u * 9, j, 0); }); }
    // hook: slab + bricks + pot
    { const on = sc === 'hook'; const sT = 3.28; const p0 = [2.2, 10.6, 2.85]; const t0 = sT - firstHit(p0, [0, 0, 0], 0, 0.11); slab.visible = on && t > t0; if (slab.visible) { const res = ballistic(p0, [0, 0, 0], t - t0, 0, 0.12, 0.3, 0.11); slab.position.set(...res.p); slab.rotation.set(0.05 + (res.rest ? 0 : (t - t0) * 0.1), 0.08, res.rest ? 0.04 : 0.15); }
      bricks.forEach((b, i) => { const bt = sT + 0.03 + i * 0.05; const p = [1.3 + hash(i * 3) * 1.8, 9.8, 2.5 + hash(i * 5) * 0.9]; const t0b = bt - firstHit(p, [0, 0, 0], 0, 0.035); const show = (on && t > t0b) || (sc === 'end' && i < 5); b.visible = show; if (!show) return;
        if (sc === 'end') { b.position.set(-0.6 + i * 0.35, 0.035, 1.4 + hash(i) * 0.6); b.rotation.set(0, i * 0.8, 0); return; }
        const res = ballistic(p, [(hash(i * 7) - 0.5) * 0.4, 0, 0.3 + hash(i) * 0.4], t - t0b, 0, 0.3, 0.5, 0.035); if (res.p[1] < 0.25 && Math.abs(res.p[0] - 2.2) < 0.75 && res.p[2] > 2.45 && res.p[2] < 3.25 && t > sT) res.p[1] = Math.max(res.p[1], 0.22 + 0.035);
        b.position.set(...res.p); b.rotation.set(res.rest ? 0 : (t - t0b) * 6 + i, i * 0.9, res.rest ? 0 : (t - t0b) * 3); });
      // pot (middle one) tips over and falls on the head
      const pot = FU.pots[1]; const pp = pot.parent; const potT = T.IZ; const headY = headTop * HS * 0.97 + 0.0; const p0p = [2.2, 3.945, 1.42]; const vz = 0.8;
      const tFall = firstHit(p0p, [0, 0, vz], headY, 0); const t0p = potT - tFall; pot.visible = true; pot.position.set(2.2, 3.945, 1.42); pot.rotation.set(0, 0, 0);
      if (on && t > t0p - 0.25 && t < t0p) { const k = seg(t, t0p - 0.25, t0p); pot.rotation.x = k * 0.5; pot.position.z = 1.42 + k * 0.05; }
      if (on && t >= t0p && t < potT) { const res = ballistic(p0p, [0, 0, vz], t - t0p, -5, 0, 0, 0); pot.position.set(...res.p); pot.rotation.x = 0.5 + (t - t0p) * 5; }
      if (on && t >= potT) pot.visible = false;
      potSh.forEach((s, j) => { s.visible = on && t >= potT; if (!s.visible) return; const a = j * 0.9; const res = ballistic([2.2, headY + 0.1, 1.95], [Math.cos(a) * 1.1, 1.2 + hash(j) * 1.0, Math.sin(a) * 0.9], t - potT, 0, 0.25, 0.4, 0.006); s.position.set(...res.p); s.rotation.set(res.rest ? -Math.PI / 2 : (t - potT) * 9, j, 0); });
      soilBits.forEach((s, j) => { s.visible = on && t >= potT; if (!s.visible) return; const a = j * 1.1 + 0.4; const res = ballistic([2.2, headY + 0.12, 1.95], [Math.cos(a) * 0.8, 1.0 + hash(j * 4) * 0.6, Math.sin(a) * 0.7], t - potT, 0, 0.1, 0.3, 0.03); s.position.set(...res.p); }); }
  }

  // ---------- render ----------
  return {
    render(t) {
      const sc = sceneOf(t); const A = quakeAmp(t);
      const ext = sc === 'hook' || sc === 'end';
      // building shake (the street stays: the camera shake sells the ground motion)
      bld.position.set(A * 0.03 * (Math.sin(t * 19) + 0.5 * Math.sin(t * 31 + 1.3)), A * 0.006 * Math.sin(t * 27), A * 0.012 * Math.sin(t * 23 + 2)); bld.rotation.z = A * 0.003 * Math.sin(t * 13);
      fac.visible = ext; crackG.visible = crack2.visible = sc === 'hook'; crackG.userData.setK(smooth(seg(t, 0.05, 1.35))); crack2.userData.setK(smooth(seg(t, 0.8, 1.6)));
      cracks.forEach(({ c, t0, scenes }) => { const on = scenes.includes(sc) && (t > t0 || sc === 'end'); c.visible = on; if (on) { const k = sc === 'end' ? 1 : easeOut(seg(t, t0, t0 + 0.35)); c.scale.setScalar(Math.max(0.01, k)); c.material.opacity = Math.min(1, k * 1.5); } });
      // entrance door (exterior): bursts open in the hook, open at the end
      FU.door.rotation.y = sc === 'hook' ? -1.9 * easeOutBack(seg(t, 2.28, 2.45), 1.4) + bump(t, 2.45, 0.12, 20, 6) : sc === 'end' ? -1.75 : 0;
      FU.doorDark.visible = ext;
      // balconies shake a bit more
      FU.bal.forEach((b, i) => (b.position.x = A * 0.01 * Math.sin(t * 29 + i)));
      // flights: hide the floor-2→3 front flight (cut away)
      HU.flights.forEach((f, k) => { f.A.visible = k === 0; });
      // apartment
      const ch = AU.chand; let swing = 0.06 + 0.28 * A; if (sc === 'room' && t < T.THEN) swing = 0.03 + 0.3 * smooth(seg(t, 4.9, 5.9)); if (sc === 'film') swing = 0.35;
      ch.rotation.set(swing * 0.35 * Math.sin(t * 2.1 + 0.6), 0, swing * Math.sin(t * 2.6)); if (ext) ch.rotation.set(0, 0, 0);
      AU.pic.rotation.z = A * 0.25 * Math.sin(t * 3.1) + (t > T.DONT && sc === 'room2' ? 0.18 : 0);
      { const j = tableJit(t); AU.table.position.set(Q.TX + j[0], 0, Q.TZ + j[1]); AU.table.userData.pot.position.x = 0.25 + Math.sin(t * 21) * 0.004 * A; }
      DOOR.rotation.y = doorAngle(t);
      // chandelier light + stairwell light
      { const w = V3(0, -0.45, 0); ch.localToWorld(w); chL.position.copy(w); chL.intensity = ext ? 0 : 2.4 * (sc === 'room2' && t > 23.6 && t < 31.5 ? (Math.sin(t * 41) > -0.5 ? 0.85 : 0.35) : 1); ch.userData.shadeM.emissiveIntensity = chL.intensity / 2.6; }
      stairL.position.set(3.4, 2.6, -1.5); stairL.intensity = !ext && t > 34.8 ? 2.0 : 0;
      // lift doors: jammed + sparks on the ground floor during the stairs scene
      HU.lift.forEach((g, k) => { const bad = sc === 'room2' && t > 35.3; g.userData.p0.position.x = -0.2 + (bad ? -0.06 - 0.01 * Math.sin(t * 40) : 0); g.userData.p1.position.x = 0.2 + (bad ? 0.03 : 0); g.userData.p1.rotation.z = bad ? -0.06 : 0; });
      liftSign.visible = sc === 'room2' && t > 35.3;
      { let n = 0; const on = sc === 'room2' && t > 36.4 && t < 38.0; if (on) for (let i = 0; i < 40; i++) { const life = 0.4; const age = ((t * 1.9 + hash(i * 3)) % 1) * life; const vx = (hash(i * 7) - 0.5) * 1.6, vy = 0.6 + hash(i * 5) * 1.6, vz = 0.3 + hash(i * 11) * 1.2; const p = V3(2.2 - 0.03 + vx * age, 1.7 + vy * age - 4.9 * age * age, Q.ZB + vz * age);
          const s = 1 - age / life; m4.compose(p, qq.setFromEuler(eu.set(0, 0, Math.atan2(vx, vy))), V3(s, s, s)); sparks.setMatrixAt(n++, m4); }
        sparks.count = n; sparks.instanceMatrix.needsUpdate = true; sparks.visible = n > 0; sparkL.position.set(2.2, 1.7, Q.ZB + 0.4); sparkL.intensity = on ? 1.5 + Math.sin(t * 50) : 0; sparkL.position.add(bld.position); }
      // characters + debris
      heroUpdate(t); debrisUpdate(t);
      // ---- particles: dust falling from the ceiling, puffs on impacts ----
      { let n = 0; if (!ext && A > 0.15) for (let i = 0; i < 120; i++) { const u = (t * (0.35 + hash(i) * 0.3) + hash(i * 3)) % 1; const x = -4.9 + hash(i * 5) * 7.4, z = -3.8 + hash(i * 7) * 3.6; const top = F2 + Q.FH - Q.SLAB; m4.compose(V3(x, top - u * 2.7, z), qq.identity(), V3(1, 1, 1).multiplyScalar(A)); dust.setMatrixAt(n++, m4); }
        dust.count = n; dust.instanceMatrix.needsUpdate = true; dust.visible = n > 0; }
      { let n = 0; const put = (pos, s, col, op) => { if (n >= puffs.length) return; const p = puffs[n++]; p.visible = true; p.position.copy(pos); p.scale.setScalar(s); p.material.color.setHex(col); p.material.opacity = op; };
        const burst = (t0, pos, cnt, size, col = 0xd8ccb8, dur = 1.6, op = 0.5) => { if (t < t0 || t > t0 + dur) return; const u = t - t0; for (let i = 0; i < cnt; i++) { const a = i * 2.39; const r = 0.1 + u * (0.6 + hash(i) * 0.8) * size; put(V3(pos.x + Math.cos(a) * r, pos.y + 0.1 + u * 0.3 * hash(i * 5), pos.z + Math.sin(a) * r * 0.6), size * (0.5 + u), col, op * Math.pow(1 - u / dur, 2)); } };
        if (sc === 'hook') { burst(3.28, V3(2.2, 0, 2.85), 14, 1.4, 0xc8bca8, 1.5, 0.55); burst(T.IZ, V3(2.2, headTop * HS, 1.95), 6, 0.5, 0x6a4a30, 0.6, 0.6); }
        if (sc === 'film') CH.forEach((c) => { if (c.sc[0] === 'film') burst(c.t0 + firstHit(c.p0, c.v0, c.fy, 0.1), V3(c.p0[0], F2, c.p0[2]), 4, 0.6, 0xe0d8c8, 0.9, 0.5); });
        if (sc === 'real') burst(T.NOTW, headHitP, 5, 0.4, 0xeee6d8, 0.7, 0.6);
        if (sc === 'room2') { burst(bigT0 + firstHit([0, F2 + 2.6, 0], [0, 0, 0], F2, 0.2), V3(0.95, F2, -0.45), 10, 1.0, 0xd8ccb8, 1.4, 0.5); CH.forEach((c) => { if (c.top) burst(c.t0 + firstHit(c.p0, c.v0, c.fy, 0.1), V3(c.p0[0], TT, c.p0[2]), 3, 0.35, 0xe0d8c8, 0.7, 0.5); }); }
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      // ---- lights follow the camera target ----
      { const [, cp, ct] = camAt(t); const tg = V3(ct[0], ct[1], -1.5); key.target.position.copy(tg); key.position.copy(tg).add(V3(5, 9, 12)); fill.target.position.copy(tg); }
      hemi.intensity = ext ? 1.15 : 0.95; scene.environmentIntensity = ext ? 0.4 : 0.32;
      // ---- grade ----
      grade.uniforms.time.value = t; grade.uniforms.film.value = sc === 'film' ? 1 : 0;
      grade.uniforms.vhs.value = (t > T.FIRST - 0.02 && t < T.FIRST + 0.42) || (t > T.BUT - 0.02 && t < T.BUT + 0.22) || (t > T.BETTER - 0.02 && t < T.BETTER + 0.35) ? 1 : 0;
      grade.uniforms.red.value = sc === 'hook' ? 0.05 + 0.05 * Math.sin(t * 9) : 0;
      const flp = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(t - tt) / w) * a;
      grade.uniforms.flash.value = flp(T.QUAKE, 0.08, 0.35) + flp(3.28, 0.12, 0.6) + flp(T.IZ, 0.06, 0.3) + flp(doorHitT, 0.06, 0.3) + flp(T.STEP1, 0.08, 0.2) + flp(T.STEP2, 0.08, 0.2) + flp(T.STEP3, 0.08, 0.2) + flp(T.SHARDS, 0.06, 0.3) + flp(T.CONG, 0.1, 0.3);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.min(20, Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2])); const amp = 0.003 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.06 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008 + A * 0.012 * Math.sin(t * 29)); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const shake = A * 0.022 * (Math.sin(t * 43) + 0.6 * Math.sin(t * 61 + 1)) + bump(t, 3.28, 0.12, 40, 5) + bump(t, T.IZ, 0.04, 45, 8) + bump(t, doorHitT, 0.04, 45, 8) + bump(t, T.MAINS, 0.06, 40, 5) + bump(t, T.AFTER, 0.04, 40, 6);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.7; cam.updateMatrixWorld(); }
      const fp = V3(...ct1); const a = fp.clone().project(cam), b = fp.clone().project(camPrev); const velS = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (velS.length() > 0.03) velS.setLength(0.03);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); const isCut = CUTS.some((c) => Math.abs(t - c) < 0.04);
      if (jump > 3 || isCut) velS.set(0, 0);
      const vl = velS.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) velS.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(velS).multiplyScalar(-0.9);
      if (QS.get('nobloom')) bloom.enabled = false;
      if (CHK) window.CHK = checkCollisions(t);
      composer.render();
      hud.draw(t, cam, { sc, A, hero, bld, headTop: headTop * HS, AU, HU, doorHitT, headHitP, cab, amp: quakeAmp });
    },
  };

  // ---------- debug: penetration check (hero parts vs table / furniture / walls / floor) ----------
  function checkCollisions(t) {
    const out = []; const sc = sceneOf(t); if (!hero.group.visible) return out; hero.group.updateMatrixWorld(true);
    const parts = visBody().map((o) => { const b = new THREE.Box3().setFromObject(o, true); b.min.sub(bld.position); b.max.sub(bld.position); const c = b.getCenter(V3()), s = b.getSize(V3()).multiplyScalar(0.4); return { o, b: new THREE.Box3(c.clone().sub(s), c.clone().add(s)) }; });
    const obs = [];
    const j = tableJit(t); const tx = Q.TX + j[0], tz = Q.TZ + j[1];
    if (!['hook', 'end'].includes(sc)) {
      obs.push(['tableTop', new THREE.Box3(V3(tx - Q.TW / 2, F2 + Q.TH - Q.TT - 0.1, tz - Q.TD / 2), V3(tx + Q.TW / 2, F2 + Q.TH, tz + Q.TD / 2))]);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const c = V3(tx + sx * (Q.TW / 2 - 0.08), 0, tz + sz * (Q.TD / 2 - 0.08)); obs.push(['leg', new THREE.Box3(V3(c.x - 0.04, F2, c.z - 0.04), V3(c.x + 0.04, F2 + Q.TH, c.z + 0.04))]); }
      obs.push(['partition1', new THREE.Box3(V3(Q.PX0, F2, Q.ZB), V3(Q.PX1, F2 + 2.75, Q.DZ0))]); obs.push(['partition2', new THREE.Box3(V3(Q.PX0, F2, Q.DZ1), V3(Q.PX1, F2 + 2.75, 0))]); obs.push(['lintel', new THREE.Box3(V3(Q.PX0, F2 + Q.DH, Q.DZ0), V3(Q.PX1, F2 + 2.75, Q.DZ1))]);
      obs.push(['cabinet', new THREE.Box3(V3(-4.65, F2, Q.ZB), V3(-3.35, F2 + 2.05, Q.ZB + 0.42))]);
      DOOR.updateMatrixWorld(true); { const lb = new THREE.Box3().setFromObject(DOOR.userData.leaf, true); lb.min.sub(bld.position); lb.max.sub(bld.position); if (Math.abs(DOOR.rotation.y) < 0.05 || Math.abs(DOOR.rotation.y + Math.PI / 2) < 0.05) obs.push(['doorLeaf', lb]); }
    }
    for (const [name, ob] of obs) for (const { o, b } of parts) if (b.intersectsBox(ob)) { const ib = b.clone().intersect(ob); const d = Math.min(ib.max.x - ib.min.x, ib.max.y - ib.min.y, ib.max.z - ib.min.z); if (d > 0.008) out.push(`${t.toFixed(2)} ${name} x ${o.geometry.type} d=${d.toFixed(3)}`); }
    // feet vs floor
    const hb = boxPrecise(visBody()); const fl = sc === 'hook' || sc === 'end' ? 0 : t > 35.15 && sc === 'room2' ? null : F2; if (fl !== null && hb.min.y < fl - 0.01) out.push(`${t.toFixed(2)} below floor ${(fl - hb.min.y).toFixed(3)}`);
    return out;
  }
}
