// «Пуля в воздух» — plasticine explainer, 9:16, 30 fps. Times = voice-over times (audio/bullet_voice.mp3).
// Hook: shot straight up → bullet plucks a pigeon in bullet-time → falls back onto the shooter's head, freeze «УБЬЁТ?» →
// VHS rewind → the honest version: ascent with gravity / air drag, 1300 m apex next to a hot-air balloon, fall, cutaway impact,
// watermelon, 300 km/h, «не повторяй дома» + subscribe plaque «ДОКМАН», best case (ice pack) / worst case (ghost).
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
import { Char3D } from '../char3d.js';
import * as TX from '../tex.js';
import { BulletHUD } from './bullet_hud.js';
import { makeHouse, makeFence, makeTree } from './bus_models.js';
import { makeBush } from './well_models.js';
import { puffTex, glowTex } from './fridge_models.js';
import { V3, sm, metal, RB, box, cyl, shadowAll, makeBullet, makePistol, makePigeon, makeFeather, makeBalloon, makeWatermelon, makeCrate, makePicnicTable, makeCloud } from './bullet_models.js';

export const DURATION = 29.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);

// ---------- key times (voice) ----------
const T_SHOT = 0.12, T_PLUCK = 0.81, T_FALL0 = 1.75, T_SLOW = 2.25, T_REW = 2.95, T_REW1 = 3.45,
  T_SHOT2 = 3.68, T_G = 4.1, T_AIR = 4.74, T_BRAKE = 6.0, T_WIDE = 7.35, T_1300 = 8.28, T_APEX = 9.6, T_INERT = 10.1, T_FLIP = 10.45, T_DROP = 11.0,
  T_SPD = 12.74, T_LOW = 14.95, T_HIT = 15.55, T_MELON = 16.8, T_SHOW = 17.3, T_300 = 18.8, T_DONT = 19.98, T_SUB = 21.06, T_DROPGUN = 21.4,
  T_BODY = 21.98, T_HIT2 = 23.62, T_BEST = 24.06, T_WORST = 25.64, T_END = 27.4;
// story-state time: the hook (0 … 2.95) is rewound (VHS) back to the moment before the shot
const stateT = (t) => (t >= T_REW && t < T_REW1 ? lerp(T_REW, 0.04, smooth(seg(t, T_REW, T_REW1))) : t);
const inHook = (t) => t < T_REW1;
const cutaway = (t) => t > 14.85 && t < 16.25;

// ---------- layout ----------
const HERO = V3(0, 0, -1.1);
const HK = 0.75; // hero scale
const IMP = V3(0.95, 0, -0.06); // impact point (front edge → visible in the section)
const CH = { x: [0.915, 0.985], y: [-0.45, 0], zd: 0.12 }; // bullet channel in the section face
const TB = V3(-2.45, 0, -2.0); // picnic table
const CRATE = V3(-0.66, 0, -0.62);
const APEX = 1300;
const UP = V3(0, 1, 0), DOWN = V3(0, -1, 0);
let MZ = V3(-0.19, 2.2, -1.1); // muzzle (computed in init from the shooting pose)
let SH = V3(-0.19, 1.17, -1.1); // right shoulder top (computed in init)
let BIRD = V3(0, 0, 0), BAL = V3(0, 0, 0), MEL = V3(0, 0, 0);
const BL = 0.12; // bullet length

// hook ascent: fast → bullet-time past the pigeon → fast again
function hookRise(ts) { const u0 = seg(ts, T_SHOT, 0.5), u1 = seg(ts, 0.5, 1.0), u2 = seg(ts, 1.0, 1.5);
  return 36 * (1 - Math.pow(1 - u0, 1.6)) + 1.6 * u1 + 90 * easeIn(u2); }
// bullet state at time t: { p (base), nose, vis, v (m/s, + up) }
function bulletAt(t) {
  if (inHook(t)) { const ts = stateT(t);
    if (ts < T_SHOT) return { p: MZ.clone(), nose: UP, vis: false, v: 0 };
    if (ts < 1.5) { const y = MZ.y + 0.02 + hookRise(ts); const v = (hookRise(ts + 0.01) - hookRise(ts)) / 0.01; return { p: V3(MZ.x, y, MZ.z), nose: UP, vis: true, v }; }
    if (ts < T_FALL0) return { p: V3(HERO.x, 40, HERO.z), nose: DOWN, vis: false, v: 0 };
    const FY = 2.12;
    if (ts < T_SLOW) { const u = seg(ts, T_FALL0, T_SLOW); return { p: V3(HERO.x, lerp(26, FY, 1 - (1 - u) * (1 - u)), HERO.z), nose: DOWN, vis: true, v: -48 * (1 - u) - 0.4 }; }
    return { p: V3(HERO.x, FY - 0.1 * seg(ts, T_SLOW, T_REW), HERO.z), nose: DOWN, vis: true, v: -0.4 };
  }
  if (t < T_SHOT2) return { p: MZ.clone(), nose: UP, vis: false, v: 0 };
  if (t < T_APEX) { const u = seg(t, T_SHOT2, T_APEX); const y = MZ.y + (APEX - MZ.y) * (1 - (1 - u) * (1 - u)); return { p: V3(MZ.x, y, MZ.z), nose: UP, vis: true, v: 2 * (APEX - MZ.y) / (T_APEX - T_SHOT2) * (1 - u) }; }
  if (t < T_DROP) { const k = smoother(seg(t, T_FLIP, T_DROP)); const a = k * Math.PI; const y = APEX - 0.04 * Math.sin((t - T_APEX) * 2.2) - 0.25 * easeIn(seg(t, T_DROP - 0.25, T_DROP));
    return { p: V3(MZ.x, y, MZ.z), nose: V3(-Math.sin(a), Math.cos(a), 0), vis: true, v: 0 }; }
  if (t < T_HIT + 0.65) { const u = seg(t, T_DROP, T_LOW), w = seg(t, T_LOW, T_HIT); const x = lerp(MZ.x, IMP.x, smooth(seg(t, T_DROP, T_HIT))), z = lerp(MZ.z, IMP.z, smooth(seg(t, T_DROP, T_HIT)));
    let y = t < T_LOW ? 30 + (APEX - 30) * (1 - Math.pow(u, 1.7)) : lerp(30, BL, w); if (t >= T_HIT) y = BL - 0.32 * easeOut(seg(t, T_HIT, T_HIT + 0.07));
    return { p: V3(x, y, z), nose: DOWN, vis: true, v: t < T_HIT ? -83 * smooth(seg(t, T_DROP, 13.6)) : 0 }; }
  if (t > 16.3 && t < T_MELON) { const u = seg(t, 16.35, T_MELON); return { p: V3(MEL.x + 0.02, MEL.y + 0.16 + BL + 9 * (1 - u), MEL.z), nose: DOWN, vis: t > 16.35, v: -83 }; }
  if (t > T_SHOW - 0.2 && t < 20.0) { return { p: V3(-70, 330 - 83 * (t - T_SHOW), 40), nose: DOWN, vis: true, v: -83 }; }
  if (t > 22.3 && t < T_HIT2) { const u = seg(t, 22.4, T_HIT2); return { p: V3(SH.x, SH.y + BL + 22 * (1 - u), SH.z), nose: DOWN, vis: t > 22.4, v: -83 }; }
  return { p: V3(0, -50, 0), nose: DOWN, vis: false, v: 0 };
}
// displayed speed (km/h) and altitude (m) for the HUD
function speedKmh(t) { if (t < T_SHOT2) return 0; if (t < T_APEX) return bulletAt(t).v * 3.6; if (t < T_DROP) return 0; if (t < T_HIT) return 300 * smooth(seg(t, T_DROP, 13.9)); return 0; }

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

// ---------- camera: [t, pos, target, fov, ease, rel] — rel 'B': pos/target are offsets from the bullet ----------
const K0 = [[1.25, 0.5, 1.45], [0.0, 1.75, -1.1], 50];
const CK = [
  [0.0, [1.35, 0.5, 1.6], [0.0, 1.7, -1.1], 50],
  [T_SHOT, [1.3, 0.5, 1.52], [0.0, 1.75, -1.1], 50],
  [0.5, [0.55, -0.35, 0.7], [-0.05, 0.1, 0], 50, 'whip', 'B'],
  [1.0, [0.5, 0.05, 0.75], [-0.18, 0.02, 0], 46, 0, 'B'],
  [1.45, [0.3, 0.12, 1.1], [0.0, 0.08, 0.0], 44, 0, 'W'],   // 'W': relative to the pigeon
  [1.75, [0.95, 0.3, 1.0], [0.0, 3.4, -1.1], 58, 'whip'],
  [2.25, [0.6, 1.8, 0.15], [0.0, 1.95, -1.1], 50],
  [2.95, [-0.45, 1.85, 0.2], [0.0, 1.92, -1.1], 46],
  // 2.95 … 3.45: rewind (camera follows the story state backwards)
  [T_REW1, ...K0],
  [T_SHOT2, [1.22, 0.5, 1.42], [0.0, 1.76, -1.1], 50],
  [4.05, [0.5, -0.3, 0.62], [0, 0.12, 0], 50, 'whip', 'B'],
  [5.3, [-0.48, -0.12, 0.6], [0, 0.12, 0], 48, 0, 'B'],
  [6.95, [0.36, 0.22, 0.58], [0, 0.04, 0], 46, 0, 'B'],
  [T_WIDE, [760, 660, 1180], [0, 650, -1.1], 60, 'whip'],
  [9.1, [700, 650, 1120], [0, 655, -1.1], 60],
  [9.55, [0.18, -0.2, 0.9], [0.12, 0.32, -0.5], 52, 'whip', 'B'],
  [11.0, [0.02, -0.18, 0.78], [0.12, 0.3, -0.5], 50, 0, 'B'],
  [11.5, [0.4, 0.38, 0.62], [0, -0.3, 0], 50, 'whip', 'B'],
  [13.1, [-0.46, 0.32, 0.56], [0, -0.35, 0], 48, 0, 'B'],
  [14.55, [0.32, 0.46, 0.46], [0, -0.4, 0], 46, 0, 'B'],
  [14.9, [2.25, 0.55, 2.9], [0.95, 0.75, -0.06], 46, 'whip'],
  [T_HIT, [1.7, 0.2, 1.55], [0.85, -0.12, -0.06], 42],
  [16.15, [1.6, 0.12, 1.4], [0.85, -0.2, -0.06], 40],
  [16.45, [-1.5, 1.3, 0.55], [-2.45, 0.9, -1.9], 44, 'whip'],
  [17.15, [-1.75, 1.22, 0.4], [-2.45, 0.86, -1.9], 44],
  [17.5, [0.45, 0.3, 0.6], [0, -0.25, 0], 48, 'whip', 'B'],
  [19.85, [-0.42, 0.34, 0.55], [0, -0.3, 0], 46, 0, 'B'],
  [20.2, [0.3, 1.42, 1.9], [0.0, 1.2, -1.1], 42, 'whip'],
  [20.95, [0.1, 1.38, 1.7], [0.0, 1.22, -1.1], 40],
  [21.45, [-0.3, 1.32, 2.25], [0.0, 1.15, -1.1], 44],
  [21.95, [-0.38, 1.3, 2.1], [0.0, 1.15, -1.1], 43],
  [22.25, [0.8, 0.75, 0.75], [-0.15, 2.0, -1.1], 56, 'whip'],
  [23.4, [0.72, 0.85, 0.65], [-0.15, 1.95, -1.1], 52],
  [23.75, [0.95, 1.3, 1.25], [-0.1, 1.2, -1.1], 44],
  [24.15, [0.4, 1.35, 1.65], [0.0, 1.2, -1.1], 40, 'whip'],
  [25.6, [0.18, 1.3, 1.42], [0.0, 1.2, -1.1], 38],
  [25.9, [0.95, 2.0, 1.1], [0.45, 0.45, -1.5], 46, 'whip'],
  [27.4, [0.85, 2.3, 1.7], [0.45, 1.25, -1.6], 48],
  [29.5, [0.7, 3.5, 3.0], [0.45, 3.2, -1.8], 52],
];
const BEATS = [T_SHOT, 2.22, T_SHOT2, T_G, 5.26, T_1300, 10.46, T_HIT, T_MELON, T_300, 20.48, 21.34, T_HIT2, 25.24, 26.98];
const whipK = (u) => { u = clamp(u); const c = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; return lerp(smoother(u), c, 0.35); }; // softer whip
// stretch every whip to >= 0.6 s by starting it earlier (the previous hold ends sooner)
for (let i = 2; i < CK.length; i++) if (CK[i][4] === 'whip') { const want = CK[i][0] - 0.6; if (CK[i - 1][0] > want && !(CK[i - 1][0] === T_REW1)) CK[i - 1][0] = Math.max(want, CK[i - 2][0] + 0.25); }
function keyAbs(k, t) { if (k[5] === 'B') { const b = bulletAt(t).p; return [k[1].map((v, j) => v + b.getComponent(j)), k[2].map((v, j) => v + b.getComponent(j))]; }
  if (k[5] === 'W') return [k[1].map((v, j) => v + BIRD.getComponent(j)), k[2].map((v, j) => v + BIRD.getComponent(j))]; return [k[1], k[2]]; }
function camKeys(t, tb = t) {
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? whipK(u) : smoother(u); const [ap, at] = keyAbs(a, a[5] && b[5] !== a[5] ? (tb === t ? a[0] : tb) : tb), [bp, bt] = keyAbs(b, tb);
      return [t, ap.map((v, j) => lerp(v, bp[j], k)), at.map((v, j) => lerp(v, bt[j], k)), lerp(a[3], b[3], k)]; } }
  const l = CK[CK.length - 1]; const [p, q] = keyAbs(l, tb); return [t, p, q, l[3]];
}
function whipSeg(t) { if (t >= T_REW && t < T_REW1) return true; for (let i = 0; i < CK.length - 1; i++) if (t <= CK[i + 1][0]) return CK[i + 1][4] === 'whip'; return false; }
function riding(t) { if (t >= T_REW && t < T_REW1) return false; for (let i = 0; i < CK.length - 1; i++) if (t <= CK[i + 1][0]) return t >= CK[i][0] && CK[i][5] === 'B' && CK[i + 1][5] === 'B'; return false; }
function camAt(t) { if (t >= T_REW && t < T_REW1) { const s = stateT(t); return camKeys(s, t); } return camKeys(t); }

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfdde8, 60, 400);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 20000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- textures / materials ----------
  const tSoil = TX.soil(7), tGrass = TX.grass(8);
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const grassM = new THREE.MeshStandardMaterial({ map: tGrass.map, roughness: 0.9 });
  const depthCol = (x, y) => new THREE.Color().lerpColors(new THREE.Color(0xf0d0b0), new THREE.Color(0x8a5a3a), clamp(-y / 8));
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.4, colorFn = depthCol) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = colorFn(x, y, z); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g;
  }
  const unitSoil = () => { const m = new THREE.Mesh(boxGeo(0, 1, 0, 1, 0, 1, 0.6, (x, y) => depthCol(0, -0.2 - y * 0.3)), soilM); m.geometry.translate(-0.5, -0.5, -0.5); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
  const setBox = (m, x0, x1, y0, y1, z0, z1) => { const ok = x1 - x0 > 0.003 && y1 - y0 > 0.003 && z1 - z0 > 0.003; m.visible = ok; if (!ok) return; m.scale.set(x1 - x0, y1 - y0, z1 - z0); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x4f98e2) }, hor: { value: new THREE.Color(0xdbe8f0) }, eve: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float eve; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.5); c = mix(c, vec3(0.30,0.36,0.30)*1.25, eve * smoothstep(0.05, -0.25, vP.y)); gl_FragColor = vec4(c,1.0); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x7a6040, 0.95); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.4; }
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); sun.position.set(-10, 18, 14); sun.target.position.set(0, -1, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -8, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); fill.position.set(6, 3, 20); scene.add(fill);
  const flashL = new THREE.PointLight(0xffc870, 0, 4, 1.5); scene.add(flashL);
  const bulletL = new THREE.PointLight(0xfff2e0, 0, 1.2, 1.5); scene.add(bulletL);

  // ---------- ground (section at z = 0) ----------
  const G = new THREE.Group(); scene.add(G); let farFront;
  { const X0 = -30, X1 = 30, Y0 = -12, Y1 = 0, ZB = -14; const holes = [CH];
    const xs = [...new Set([X0, X1, ...holes.flatMap((h) => h.x)])].sort((a, b) => a - b), ys = [...new Set([Y0, Y1, ...holes.flatMap((h) => h.y)])].sort((a, b) => a - b);
    const geos = [];
    for (let j = 0; j < ys.length - 1; j++) { let run = null; const my = (ys[j] + ys[j + 1]) / 2;
      const flush = () => { if (run) geos.push(boxGeo(run.x0, run.x1, ys[j], ys[j + 1], ZB, -run.zd)); run = null; };
      for (let i = 0; i < xs.length - 1; i++) { const mx = (xs[i] + xs[i + 1]) / 2; let zd = 0; for (const h of holes) if (mx > h.x[0] && mx < h.x[1] && my > h.y[0] && my < h.y[1]) zd = Math.max(zd, h.zd);
        if (run && run.zd === zd) run.x1 = xs[i + 1]; else { flush(); run = { x0: xs[i], x1: xs[i + 1], zd }; } }
      flush(); }
    const soil = new THREE.Mesh(mergeGeometries(geos), soilM); soil.castShadow = true; soil.receiveShadow = true; G.add(soil); }
  { const g = new THREE.PlaneGeometry(60, 14); g.rotateX(-Math.PI / 2); g.translate(0, 0, -7); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3);
    const m = new THREE.Mesh(g, grassM); m.position.y = 0.003; m.receiveShadow = true; G.add(m); }
  // patchwork fields far away (seen from altitude)
  { const fields = canvasTex(2048, 2048, (c, w, h) => { const r = rng(31); const cols = ['#6f9a42', '#86ad4e', '#a8b85a', '#5e8a3a', '#c8b868', '#7aa048', '#94a850', '#4f7a34'];
      for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) { c.fillStyle = cols[Math.floor(r() * cols.length)]; c.fillRect(i * w / 26, j * h / 26, w / 26 + 1, h / 26 + 1); if (r() < 0.5) { c.fillStyle = 'rgba(0,0,0,0.06)'; for (let k = 0; k < 6; k++) c.fillRect(i * w / 26, j * h / 26 + k * h / 156, w / 26, 2); } }
      c.strokeStyle = '#d8d0b8'; c.lineWidth = 6; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(r() * w, 0); c.lineTo(r() * w, h); c.stroke(); c.beginPath(); c.moveTo(0, r() * h); c.lineTo(w, r() * h); c.stroke(); }
      for (let i = 0; i < 40; i++) { c.fillStyle = '#3f6a2e'; c.beginPath(); c.arc(r() * w, r() * h, 8 + r() * 30, 0, 7); c.fill(); } });
    const fm = new THREE.MeshStandardMaterial({ map: fields, roughness: 1 }); fields.wrapS = fields.wrapT = THREE.RepeatWrapping;
    const mk = (z0, z1, parent) => { const g = new THREE.PlaneGeometry(16000, z1 - z0); g.rotateX(-Math.PI / 2); g.translate(0, -0.04, (z0 + z1) / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 16000 + 0.5, p.getZ(i) / 16000 + 0.5); const m = new THREE.Mesh(g, fm); parent.add(m); };
    mk(-8000, -14, G); farFront = mk; }
  // front half (hidden in the cutaway)
  const FRONT = new THREE.Group(); scene.add(FRONT); farFront(-14, 8000, FRONT);
  { const m = new THREE.Mesh(boxGeo(-30, 30, -12, 0, 0, 14), soilM); m.receiveShadow = true; FRONT.add(m);
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(60, 14), grassM); gp.rotation.x = -Math.PI / 2; gp.position.set(0, 0.003, 7); gp.receiveShadow = true; gp.geometry.attributes.uv.array.forEach((v, i, a) => (a[i] = v * 18)); FRONT.add(gp); }
  // stones and roots in the section face
  { const r = rng(21); const stoneM = sm(0x9a8f80, { flatShading: true, roughness: 0.9 }); const rootM = sm(0x6a4428, { roughness: 1 });
    for (let i = 0; i < 160; i++) { const x = -10 + r() * 20, y = -0.12 - Math.pow(r(), 1.3) * 8; if (Math.abs(x - IMP.x) < 0.2 && y > -0.6) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.08, 0), stoneM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); }
    for (let i = 0; i < 36; i++) { let x = -9 + r() * 18, y = -0.05; if (Math.abs(x - IMP.x) < 0.35) continue; const pts = [V3(x, y, 0.004)]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 0.3; y -= 0.07 + r() * 0.14; pts.push(V3(x, y, 0.004)); } const rt = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.01 + r() * 0.01, 5), rootM); rt.scale.z = 0.4; G.add(rt); }
    // an old lost bullet + a coin in the soil (detail)
    const old = makeBullet(); old.scale.setScalar(0.8); old.rotation.z = 2.2; old.position.set(-1.6, -1.1, 0.0); G.add(old);
    const coin = cyl(G, 0.04, 0.04, 0.008, metal(0xd8b040, 0.3), 2.3, -0.8, 0.0, 18); coin.rotation.set(Math.PI / 2, 0, 0.4); }
  const chFill = unitSoil(); // fills the bullet channel below the bullet
  // grass blades
  const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
  const bladeM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
  const blades = (N, z0, z1, seed, parent) => { const gr = new THREE.InstancedMesh(bladeG, bladeM, N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(seed); let n = 0; const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44];
    for (let i = 0; i < N * 3 && n < N; i++) { const x = -12 + r() * 24, z = z0 + Math.pow(r(), 1.4) * (z1 - z0); if (Math.abs(z) < 0.01) continue;
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5 + (z > -0.15 && z < 0 ? 0.35 : 0), r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, -0.01, z), q, V3(1, (0.1 + r() * 0.16) * 1.1, 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; }
    gr.count = n; gr.receiveShadow = true; parent.add(gr); return gr; };
  blades(22000, -0.01, -12, 24000, G); blades(12000, 0.01, 6, 333, FRONT);
  { const r = rng(5); const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 300); const m4 = new THREE.Matrix4(), col = new THREE.Color(); let nf = 0; const fc = [0xffffff, 0xffe066, 0xc77dff, 0xff6b6b, 0x74c0fc];
    for (let i = 0; i < 300; i++) { const x = -12 + r() * 24, z = -0.3 - r() * 10; if (Math.abs(x) < 1.4 && z > -1.8) continue; if (Math.abs(x - TB.x) < 1.0 && Math.abs(z - TB.z) < 1.0) continue; m4.makeTranslation(x, 0.16 + r() * 0.12, z); fl.setMatrixAt(nf, m4); fl.setColorAt(nf, col.setHex(fc[i % 5])); nf++; } fl.count = nf; G.add(fl); }
  // yard: house, fence, trees, bushes
  const house = makeHouse(7, 5.5, '#f2d8c2', '#b8402a', 3); house.position.set(4.8, 0, -11.0); house.rotation.y = -0.3; G.add(house);
  [makeFence(-12, -13.0, 12, -13.0), makeFence(8.5, -13.0, 8.5, -0.8)].forEach((f) => G.add(f));
  [[-7.5, -4.2, 5.2, 3], [10.5, -8.5, 6, 2], [-11, -7.5, 5.5, 4], [3.0, -15, 6.5, 5], [5.6, -4.8, 4.6, 7], [-4.2, -9.5, 5.8, 9]].forEach(([x, z, h, s]) => { const tr = makeTree(h, s); tr.position.set(x, 0, z); G.add(tr); });
  [[2.9, -2.6, 0.9, 12], [-4.4, -2.1, 1.0, 13], [7.2, -1.6, 1.1, 11]].forEach(([x, z, s, sd]) => { const b = makeBush(sd, s); b.position.set(x, 0, z); G.add(b); });
  // town around (seen from altitude) + hills
  { const r = rng(44); const roofC = [0xb8402a, 0x5a6a8a, 0x8a4a2a, 0x3a6a5a]; const wallC = ['#f2e2c2', '#e8d0b8', '#dcd8d0', '#f0e8d8'];
    const geosW = [], geosR = []; for (let i = 0; i < 180; i++) { const a = r() * 6.28, d = 25 + Math.pow(r(), 0.8) * 260; const x = Math.cos(a) * d, z = Math.sin(a) * d - 20; if (z > -12 && Math.abs(x) < 40) continue; const w = 5 + r() * 5, dd = 5 + r() * 4, hh = 3 + r() * 3;
      const bw = new THREE.BoxGeometry(w, hh, dd); bw.rotateY(r() * 1.5); bw.translate(x, hh / 2, z); geosW.push(bw); const rf = new THREE.ConeGeometry(Math.max(w, dd) * 0.75, 2.2, 4); rf.rotateY(Math.PI / 4 + r() * 0.3); rf.translate(x, hh + 1.1, z); geosR.push(rf); }
    const wm = new THREE.Mesh(mergeGeometries(geosW), sm(0xeae0d0, { roughness: 0.9 })); const rm = new THREE.Mesh(mergeGeometries(geosR), sm(0xb04a32, { roughness: 0.8, flatShading: true })); G.add(wm, rm);
    const tg = []; for (let i = 0; i < 260; i++) { const a = r() * 6.28, d = 20 + Math.pow(r(), 0.7) * 300; const x = Math.cos(a) * d, z = Math.sin(a) * d - 20; if (z > -12 && Math.abs(x) < 30) continue; const s = 2 + r() * 3; const b = new THREE.IcosahedronGeometry(s, 1); b.translate(x, s * 1.2, z); tg.push(b); }
    G.add(new THREE.Mesh(mergeGeometries(tg), sm(0x4f7d32, { flatShading: true, roughness: 1 })));
    const hm = new THREE.MeshStandardMaterial({ color: 0x6f9a52, roughness: 1, flatShading: true });
    for (let i = 0; i < 12; i++) { const h = new THREE.Mesh(new THREE.SphereGeometry(120 + r() * 160, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), hm); h.position.set(-1600 + i * 280 + r() * 100, -3, -1500 - r() * 600); h.scale.y = 0.3 + r() * 0.2; G.add(h); } }
  G.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.receiveShadow = true; });
  // clouds at all heights around the flight path
  const clouds = []; { const r = rng(77);
    for (let i = 0; i < 34; i++) { const y = 70 + Math.pow(i / 33, 0.9) * 1180 + r() * 30; const sc = 1.6 + r() * 2.2; const a = r() * 6.28, d = 6 * sc + 4 + r() * 30; const c = makeCloud(100 + i, sc); c.position.set(MZ.x + Math.cos(a) * d, y, MZ.z + Math.sin(a) * d - 4); c.rotation.y = r() * 3; scene.add(c); clouds.push(c); }
    for (let i = 0; i < 30; i++) { const c = makeCloud(300 + i, 14 + r() * 16); const a = r() * 6.28, d = 300 + r() * 900; c.position.set(Math.cos(a) * d, 180 + r() * 900, Math.sin(a) * d - 300); scene.add(c); clouds.push(c); } }

  // ---------- props ----------
  const table = makePicnicTable(); table.position.copy(TB); table.rotation.y = 0.2; scene.add(table);
  const melon = makeWatermelon(0.17); MEL = TB.clone().add(V3(0.05, 0.77 + 0.17 * 0.95, 0.12)); melon.position.copy(MEL); scene.add(melon); const MU = melon.userData;
  const bullet = makeBullet(); scene.add(bullet);
  const pigeon = makePigeon(); scene.add(pigeon); const PU = pigeon.userData;
  const feathers = []; { const r = rng(12); for (let i = 0; i < 16; i++) { const f = makeFeather(i % 3 ? 0x8a90a0 : 0x50566a); scene.add(f); f.visible = false; feathers.push({ m: f, vx: (r() - 0.5) * 2.2, vy: 0.4 + r() * 1.4, vz: (r() - 0.2) * 1.6, sp: (r() - 0.5) * 12, ph: r() * 6 }); } }
  const balloon = makeBalloon(); scene.add(balloon);
  // melon chunks + impact clods
  const chunks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), sm(0xf0303e, { roughness: 0.4 }), 40); chunks.frustumCulled = false; scene.add(chunks);
  const CHK = []; { const r = rng(55); for (let i = 0; i < 40; i++) CHK.push({ v: V3((r() - 0.5) * 3.2, 1.2 + r() * 2.2, (r() - 0.3) * 2.4), s: 0.5 + r() * 1.0, sp: V3(r() * 9, r() * 9, r() * 9) }); }
  const clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.03, 0), sm(0x7a5434, { roughness: 1, flatShading: true }), 40); clods.frustumCulled = false; scene.add(clods);
  const CLD = []; { const r = rng(56); for (let i = 0; i < 40; i++) CLD.push({ v: V3((r() - 0.5) * 2.2, 1.0 + r() * 2.0, (r() - 0.1) * 1.6), s: 0.5 + r() * 1.3 }); }
  const puffT = puffTex();
  const mkPuff = (col, op) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: col, transparent: true, opacity: op, depthWrite: false })); p.visible = false; scene.add(p); return p; };
  const dust = []; for (let i = 0; i < 12; i++) dust.push(mkPuff(0xc8a880, 0.75));
  const smokeP = []; for (let i = 0; i < 8; i++) smokeP.push(mkPuff(0xdddddd, 0.6));
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(0.45), color: 0xffd080, transparent: true, depthWrite: false, toneMapped: false })); flash.visible = false; scene.add(flash);
  const flashStar = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 6), new THREE.MeshBasicMaterial({ color: 0xfff0a0, toneMapped: false, transparent: true })); flashStar.visible = false; scene.add(flashStar);
  // speed streaks around the bullet
  const NS = 70; const streaks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }), NS); streaks.frustumCulled = false; scene.add(streaks);
  const SD = []; { const r = rng(91); for (let i = 0; i < NS; i++) { const a = r() * 6.28, d = 0.12 + Math.pow(r(), 0.7) * 1.1; SD.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, o: r() * 6, l: 0.4 + r() * 0.8 }); } }
  // air-resistance "pressure cone" at the nose
  const coneM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const airCone = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 32, 1, true), coneM); scene.add(airCone);
  // injury props on the hero
  const heroOpts = { smooth: true, coat: '#e8402a', pants: '#34507a', shoes: '#f2f2f2', sole: '#3a3a3a', coatLen: 0, hair: '#5a3220', skin: '#f2c49b', cuff: '#e8402a' };

  // ---------- characters ----------
  const hero = new Char3D(heroOpts); scene.add(hero.group); hero.group.scale.setScalar(HK);
  { const cap = new THREE.Group(); const cm = sm(0xffd21f); const dome = new THREE.Mesh(new THREE.SphereGeometry(0.335, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.48), cm); dome.scale.set(1.02, 0.9, 1.05); cap.add(dome);
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 24, 1, false, -Math.PI / 2, Math.PI), cm); visor.position.set(0, 0.01, 0.26); visor.scale.set(1.2, 1, 1.1); visor.rotation.x = 0.12; cap.add(visor);
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), sm(0xe8402a)); btn.position.y = 0.3; cap.add(btn); cap.position.set(0, 0.42, -0.01); cap.rotation.x = -0.12; hero.head.add(cap); hero.hair.scale.set(1, 0.75, 1);
    const pocket = new THREE.Mesh(RB(0.12, 0.12, 0.03, 0.02), sm(0xc8301a)); pocket.position.set(0.09, 0.45, 0.158); hero.spine.add(pocket);
    const belt = cyl(hero.hips, 0.24, 0.24, 0.05, sm(0x2a1a10), 0, 0.08, 0, 24); belt.scale.z = 0.75; box(hero.hips, 0.07, 0.05, 0.02, metal(0xd8b040), 0, 0.08, 0.18); }
  // injury: red bruise glow on the right shoulder + an ice pack held by the left hand
  const bruise = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), new THREE.MeshStandardMaterial({ color: 0xc0303a, emissive: 0xff2030, emissiveIntensity: 0.6, transparent: true, opacity: 0.85, roughness: 0.6 }));
  bruise.scale.set(0.9, 0.7, 0.55); bruise.position.set(0, 0.02, 0.05); hero.arms[0].add(bruise); bruise.visible = false;
  const icePack = new THREE.Group(); { const ice = new THREE.Mesh(RB(0.2, 0.06, 0.16, 0.03), sm(0x5ec8ff, { roughness: 0.25 })); icePack.add(ice);
    const cr = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.08), new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#e8302a'; g.fillRect(24, 8, 16, 48); g.fillRect(8, 24, 48, 16); }) })); cr.rotation.x = -Math.PI / 2; cr.position.y = 0.032; icePack.add(cr); shadowAll(icePack); }
  scene.add(icePack); icePack.visible = false;
  // balloon passenger
  const pas = new Char3D({ smooth: true, coat: '#7a4ad8', pants: '#3a3a4a', shoes: '#2a2a2a', sole: '#111111', coatLen: 0, hair: '#3a2a1a', skin: '#f0c098', cuff: '#ffffff', hat: 'tophat', hatColor: '#2a2a30', mustache: '#3a2a1a', buttons: '#ffd21f' }); balloon.add(pas.group); pas.group.scale.setScalar(0.72); pas.group.position.set(-0.12, 0.05, 0.05);
  { pas.hair.visible = false; const hm = sm(0x3a2a1a, { roughness: 0.8 });
    const hg = new THREE.SphereGeometry(0.318, 36, 18, Math.PI / 2 + 1.05, Math.PI * 2 - 2.1, Math.PI * 0.22, Math.PI * 0.38); hg.scale(1.03, 1.08, 1.0);
    const back = new THREE.Mesh(hg, hm); back.position.y = 0.3; pas.head.add(back);
    for (const sx of [-1, 1]) { const sb = new THREE.Mesh(RB(0.05, 0.14, 0.08, 0.02), hm); sb.position.set(sx * 0.29, 0.27, 0.06); sb.rotation.z = sx * 0.1; pas.head.add(sb); } }
  // ghost (worst case)
  const ghost = new Char3D({ smooth: true, coat: '#ffffff', pants: '#ffffff', shoes: '#ffffff', sole: '#ffffff', coatLen: 0, hair: '#ffffff', skin: '#ffffff', cuff: '#ffffff' }); scene.add(ghost.group); ghost.group.scale.setScalar(HK);
  ghost.group.traverse((o) => { if (o.isMesh && o !== ghost.faceMesh) { o.material = o.material.clone(); Object.assign(o.material, { transparent: true, opacity: 0.55, emissive: new THREE.Color(0xa8d8ff), emissiveIntensity: 0.6, depthWrite: false }); o.castShadow = false; } });
  { const halo = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 10, 30), new THREE.MeshBasicMaterial({ color: 0xffe066, toneMapped: false })); halo.rotation.x = Math.PI / 2; halo.position.y = 0.78; ghost.head.add(halo); }
  ghost.setFace({ eyes: 'closed', mouth: 'smile' }); ghost.group.visible = false;
  const people = [hero, pas];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of [...people, ghost]) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.isMeshBasicMaterial || o.material.map || o.material.metalness > 0.5) return; const m = o.material; done.add(m); if (!m.transparent) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const gun = makePistol(); hero.hands[0].add(gun); gun.position.set(0, -0.04, 0); const GS = 1.6; gun.scale.setScalar(GS);

  // ---------- poses ----------
  const SHOOT = (ss) => { const rc = ss > 0 ? Math.exp(-ss * 9) * Math.sin(ss * 30) * 0.25 + Math.exp(-ss * 6) * 0.2 : 0;
    return { armR: [0.25, 2.85 - rc, 0], elbowR: 0.08 + rc * 0.8, armL: [-0.15, 0.62, 0], elbowL: 1.35, spine: [-0.06 - rc * 0.15, 0, -0.06], head: [-0.25, 0.12, 0.12], legR: [0.05, 0.12], legL: [-0.05, 0.12], hipY: -0.01 }; };
  const place = (ch, p, ry = 0) => { ch.group.position.copy(p); ch.group.rotation.set(0, ry, 0); };
  // compute muzzle + shoulder from the poses
  place(hero, HERO); hero.pose(SHOOT(0)); hero.group.updateMatrixWorld(true); MZ = gun.userData.muzzle.getWorldPosition(V3());
  hero.pose({}); hero.group.updateMatrixWorld(true); SH = hero.arms[0].getWorldPosition(V3()).add(V3(-0.02, 0.07, 0));
  BIRD = V3(MZ.x - 0.36, MZ.y + 0.02 + 36 + 1.0, MZ.z - 0.05);
  BAL = V3(MZ.x + 0.3, APEX - 0.95, MZ.z - 0.75);

  function heroUpdate(t) {
    const ts = inHook(t) ? stateT(t) : t;
    place(hero, HERO); let p = {}, f = { eyes: 'open', mouth: 'flat', brow: null };
    gun.visible = t < T_BODY || inHook(t);
    bruise.visible = t >= T_HIT2 && t < T_WORST; bruise.material.emissiveIntensity = 0.4 + 0.4 * Math.abs(Math.sin(t * 5)); icePack.visible = t >= T_BEST && t < T_WORST;
    if (inHook(t)) {
      if (ts < 1.55) { p = SHOOT(ts - T_SHOT); f = ts < T_SHOT ? { eyes: 'squeeze', mouth: 'grin' } : { eyes: 'happy', mouth: 'grin', brow: 'up' }; }
      else { const sh = Math.sin(ts * 40) * 0.03 * seg(ts, 2.2, 2.4);
        p = { armR: [0.2, 0.2, 0], elbowR: 0.4, armL: [2.0, 0.95, 0], elbowL: 0.55, spine: [-0.15 + sh, 0, 0], head: [-0.55, 0, 0], legR: [0.05, 0.14], legL: [-0.05, 0.14], hipY: -0.04, kneeR: 0.1, kneeL: 0.1 };
        f = { eyes: 'wide', mouth: ts > 2.0 ? 'scream' : 'o', brow: 'worried' }; }
    } else if (t < T_SHOT2 + 0.45) { p = SHOOT(t - T_SHOT2); f = t < T_SHOT2 ? { eyes: 'squeeze', mouth: 'grin' } : { eyes: 'happy', mouth: 'grin', brow: 'up' }; }
    else if (t < 19.9) {
      const LOOK = { armR: [0.12, 0.14, 0], elbowR: 0.35, armL: [2.25, 0.42, 0.55], elbowL: 2.1, spine: [-0.08, 0, 0], head: [-0.5, 0.05, 0], hipY: -0.01 };
      const k = smooth(seg(t, T_SHOT2 + 0.45, T_SHOT2 + 0.95)); p = mix(SHOOT(1), LOOK, k); f = { eyes: 'open', mouth: 'o', brow: 'up' };
      if (t > T_HIT - 0.05) { const u = t - T_HIT; const jump = Math.max(0, Math.sin(Math.min(u, 0.45) / 0.45 * Math.PI)) * 0.18; const k2 = smooth(seg(t, T_HIT, T_HIT + 0.12));
        p = mix(p, { armR: [0.6, 0.6, 0], elbowR: 1.0, armL: [1.9, 0.8, 0], elbowL: 1.2, spine: [0.1, -0.3, 0], head: [0.35, -0.5, 0], hipY: 0, kneeR: 0.2, kneeL: 0.2 }, k2); hero.group.position.y = jump; hero.group.rotation.y = -0.2 * k2;
        f = { eyes: 'wide', mouth: u < 1.2 ? 'scream' : 'o', brow: 'worried' }; }
    } else if (t < T_SUB) { // «не повторяй»: wagging finger + head shake
      const w = Math.sin(t * 15); p = { armR: [0.1, 0.14, 0], elbowR: 0.3, armL: [1.25, 0.12, w * 0.35], elbowL: 0.95, spine: [0.04, 0, 0], head: [0.05, Math.sin(t * 9) * 0.22, 0], hipY: -0.01 };
      f = { eyes: 'half', mouth: 'frown', brow: 'angry' };
    } else if (t < T_BODY) { // subscribe plaque on screen: gun hidden behind the back, thumbs up
      const k = smooth(seg(t, T_SUB, T_SUB + 0.35));
      p = mix({ armR: [0.1, 0.14, 0], elbowR: 0.3, armL: [1.25, 0.12, 0], elbowL: 0.95, spine: [0.04, 0, 0], head: [0.05, 0, 0] }, { armR: [-0.55, 0.22, 0], elbowR: 0.7, armL: [1.2, 0.35, 0.0], elbowL: 1.75, spine: [0, 0, 0], head: [0.05, 0, 0.1], hipY: 0 }, k);
      f = k > 0.3 ? { eyes: 'happy', mouth: 'grin', brow: 'up' } : { eyes: 'open', mouth: 'smile' }; gun.visible = t < T_SUB + 0.3;
    } else if (t < T_HIT2) { // whistling, unaware
      const sw = Math.sin(t * 3); p = { armR: [-0.35, 0.18, 0], elbowR: 0.9, armL: [-0.35, 0.18, 0], elbowL: 0.9, spine: [-0.04, sw * 0.05, sw * 0.03], head: [-0.15, sw * 0.15, sw * 0.06], hipY: -0.01 };
      f = { eyes: 'happy', mouth: 'blow' };
    } else if (t < T_BEST) { const u = t - T_HIT2; const k = smooth(seg(u, 0, 0.08));
      p = mix({ armR: [-0.35, 0.18, 0], elbowR: 0.9, armL: [-0.35, 0.18, 0], elbowL: 0.9 }, { armR: [0.25, 0.35, 0], elbowR: 0.5, armL: [GRAB[0], GRAB[1], GRAB[3]], elbowL: GRAB[2], spine: [0.15, 0.2, 0.25], head: [0.1, 0.2, 0.3], hipY: -0.08, kneeR: 0.25, kneeL: 0.2 }, k);
      hero.group.position.x = -0.06 * k; f = { eyes: 'squeeze', mouth: 'scream', brow: 'worried' };
    } else if (t < T_WORST) { const w = Math.sin(t * 2.5) * 0.04;
      p = { armR: [0.05, 0.3, 0], elbowR: 0.35, armL: [GRAB[0], GRAB[1], GRAB[3]], elbowL: GRAB[2], spine: [0.06, 0.15, 0.12 + w], head: [0.1, 0.25, 0.18 + w], hipY: -0.03, kneeR: 0.1 }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' };
    } else { // lying on the grass, head → +x, face turned to the camera
      const m = new THREE.Matrix4().makeBasis(V3(0, 0, 1), V3(1, 0, 0), V3(0, 1, 0)); hero.group.quaternion.setFromRotationMatrix(m); hero.group.position.set(-0.25, 0.13, -1.4);
      p = { armR: [0.15, 0.5, 0], elbowR: 0.3, armL: [0.15, 0.5, 0], elbowL: 0.3, legR: [0.05, 0.12], legL: [0.0, 0.08], head: [0, 0.85, 0] }; f = { eyes: 'x', mouth: 'o' };
    }
    hero.pose(p); hero.setFace(f);
    // breathing / life
    if (t < T_WORST) hero.spine.scale.set(1, 1 + Math.sin(t * 2.6) * 0.008, 1);
  }
  const GRAB = [1.0, -0.3, 2.2, -1.5]; // left hand onto the right shoulder
  function mix(a, b, k) { const o = { ...a }; for (const key in b) { const va = a[key] ?? (Array.isArray(b[key]) ? b[key].map(() => 0) : 0), vb = b[key]; o[key] = Array.isArray(vb) ? vb.map((v, i) => (va[i] ?? 0) + (v - (va[i] ?? 0)) * k) : va + (vb - va) * k; } return o; }

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.25, distanceExponent: 1.5, thickness: 1.0, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.8; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.3, 0.5, 0.88); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new BulletHUD(renderer, W, Hh);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), tmp = new THREE.Vector3();

  return {
    render(t) {
      const ts = inHook(t) ? stateT(t) : t;
      FRONT.visible = !cutaway(t);
      // ---- bullet ----
      const B = bulletAt(t); bullet.visible = B.vis; bullet.position.copy(B.p); bullet.quaternion.setFromUnitVectors(UP, B.nose);
      bullet.rotateY(t * 47); const speed = Math.abs(B.v);
      bulletL.intensity = B.vis && B.p.y > 20 ? 0.6 : 0; bulletL.position.copy(B.p).add(V3(0.15, 0.1, 0.3));
      // channel in the section: filled below the bullet tip
      { const tipY = t > T_HIT - 0.1 && t < 16.3 ? Math.min(0, B.p.y - BL) : 0; setBox(chFill, CH.x[0], CH.x[1], CH.y[0], tipY, -CH.zd - 0.001, 0.001); }
      // streaks
      { const on = B.vis && speed > 3 && !(t > 14.9 && t < 15.6) && !(t > 16.3 && t < 17.3) && !(t > 22.3 && t < 24) && !(inHook(t) && ts > T_FALL0); const ok = on ? clamp(speed / 30) : 0; streaks.visible = ok > 0.02;
        if (streaks.visible) { streaks.material.opacity = 0.5 * ok; const dir = Math.sign(B.v) || 1; const s = B.p.y * 0.045; const len = 0.25 + Math.min(speed, 120) * 0.006;
          for (let i = 0; i < NS; i++) { const d = SD[i]; const L = 3.2; const yo = ((((d.o - B.p.y * 0.045) % L) + L) % L) - L / 2; m4.compose(V3(B.p.x + d.x, B.p.y + yo, B.p.z + d.z), qq.identity(), V3(1, len * d.l, 1)); streaks.setMatrixAt(i, m4); }
          streaks.instanceMatrix.needsUpdate = true; } }
      // air "pressure cone" while braking (ascent)
      { const k = !inHook(t) && t > T_AIR - 0.1 && t < T_APEX - 1.5 ? clamp(speed / 300) * smooth(seg(t, T_AIR - 0.1, T_AIR + 0.3)) : 0; coneM.opacity = 0.22 * k; airCone.visible = k > 0.01;
        airCone.position.copy(B.p).add(V3(0, BL + 0.03, 0)); airCone.rotation.set(0, t * 3, 0); airCone.scale.set(1 + 0.1 * Math.sin(t * 40), 1, 1 + 0.1 * Math.sin(t * 40)); }
      // muzzle flash
      { const ss = inHook(t) ? ts - T_SHOT : t - T_SHOT2; const on = ss > 0 && ss < 0.12 && !(t >= T_REW && t < T_REW1); flash.visible = flashStar.visible = on; flashL.intensity = on ? 30 * (1 - ss / 0.12) : 0;
        if (on) { const k = 1 - ss / 0.12; flash.position.copy(MZ).add(V3(0, 0.12, 0)); flash.scale.setScalar(0.9 * k + 0.2); flashStar.position.copy(MZ).add(V3(0, 0.14, 0)); flashStar.scale.setScalar(0.6 + k); flashStar.material.opacity = k; flashL.position.copy(MZ); }
        for (let i = 0; i < smokeP.length; i++) { const p = smokeP[i]; const u = ss - 0.03 - i * 0.02; const vis = u > 0 && u < 1.4 && !(t >= T_REW && t < T_REW1) && (inHook(t) ? ts < 1.5 : t < 5.5); p.visible = vis; if (!vis) continue;
          p.position.copy(MZ).add(V3((hash(i) - 0.5) * 0.3 * u + 0.1 * u, 0.15 + u * (0.4 + hash(i + 3) * 0.3), (hash(i + 7) - 0.5) * 0.2 * u)); p.scale.setScalar(0.12 + u * 0.35); p.material.opacity = 0.5 * (1 - u / 1.4); } }
      // ---- pigeon (hook only) ----
      { const vis = inHook(t) && ts < 1.75; pigeon.visible = vis; pigeon.position.copy(BIRD); pigeon.rotation.set(0, 0.55, 0);
        const plucked = ts > T_PLUCK; PU.pluck(plucked); const fl = Math.sin(ts * 38); PU.wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * (plucked ? 0.2 + Math.sin(ts * 50) * 0.1 : 0.2 + fl * 0.7)));
        pigeon.position.y += plucked ? -0.25 * easeIn(seg(ts, 1.2, 1.75)) : Math.sin(ts * 6) * 0.02; PU.head.rotation.set(plucked ? -0.1 : 0.1, plucked ? -0.3 : 0.3 + Math.sin(ts * 3) * 0.2, 0);
        PU.head.children.forEach((c) => { if (c.geometry?.type === 'SphereGeometry' && c.position.z > 0.04 && c.position.z < 0.06) c.scale.setScalar(plucked ? 1.5 : 1); });
        for (const fe of feathers) { const u = ts - T_PLUCK; fe.m.visible = vis && u > 0; if (!fe.m.visible) continue; const sl = 0.4; fe.m.position.copy(BIRD).add(V3(fe.vx * u * sl, fe.vy * u * sl - 0.5 * u * u * 0.3, fe.vz * u * sl)); fe.m.rotation.set(fe.ph + u * fe.sp, u * fe.sp * 0.5, fe.ph); } }
      // ---- balloon at the apex ----
      { balloon.position.copy(BAL).add(V3(0.04 * (t - 9.6), Math.sin(t * 0.8) * 0.03, 0)); balloon.rotation.y = -0.15; balloon.visible = !inHook(t) && t > 6 && t < 12.5;
        balloon.userData.flame.scale.set(1, 0.8 + 0.4 * Math.abs(Math.sin(t * 17)), 1);
        const look = -0.35; const lean = smooth(seg(t, T_DROP - 0.1, T_DROP + 0.4));
        pas.pose({ armR: [0.75 + lean * 0.3, 0.12, 0], elbowR: 0.25, armL: [0.75, 0.12, 0], elbowL: 0.25, spine: [0.08 + lean * 0.35, -0.2, 0], head: [lean * 0.4 + 0.35, look, 0.1 * Math.sin(t * 2)] });
        pas.setFace(t < 9.9 ? { eyes: 'open', mouth: 'smile' } : t < T_DROP ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'wide', mouth: 'scream', brow: 'worried' }); }
      // ---- impact: clods + dust ----
      { const u = t - T_HIT; const on = u > 0 && u < 1.0; clods.visible = on; if (on) { for (let i = 0; i < CLD.length; i++) { const d = CLD[i]; const y = IMP.y + d.v.y * u - 4.9 * u * u; m4.compose(V3(IMP.x + d.v.x * u, Math.max(0.02, y), IMP.z - 0.12 + d.v.z * u * 0.5), qq.setFromEuler(new THREE.Euler(u * 9 + i, u * 7, 0)), V3(d.s, d.s, d.s)); clods.setMatrixAt(i, m4); } clods.instanceMatrix.needsUpdate = true; }
        dust.forEach((p, i) => { const uu = u - i * 0.015; p.visible = uu > 0 && uu < 1.3; if (!p.visible) return; p.position.set(IMP.x + (hash(i) - 0.5) * 0.6 * (0.3 + uu), 0.05 + uu * (0.2 + hash(i + 2) * 0.3), IMP.z - 0.25 + (hash(i + 5) - 0.5) * 0.3); p.scale.setScalar(0.15 + uu * 0.45); p.material.opacity = 0.7 * (1 - uu / 1.3); }); }
      // ---- watermelon ----
      { const u = t - T_MELON; MU.whole.visible = u < 0; MU.halves.forEach((h, i) => { h.visible = u >= 0; if (u < 0) return; const s = i ? 1 : -1; const uu = Math.min(u, 0.55); h.position.set(s * (0.9 * uu), 1.4 * uu - 4.9 * uu * uu, 0.25 * uu); h.rotation.set(0, 0, s * uu * 6); });
        chunks.visible = u > 0 && u < 1.3; if (chunks.visible) { for (let i = 0; i < CHK.length; i++) { const d = CHK[i]; const uu = Math.min(u, 0.9); const y = MEL.y + d.v.y * uu - 4.9 * uu * uu; m4.compose(V3(MEL.x + d.v.x * uu, Math.max(0.03, y), MEL.z + d.v.z * uu), qq.setFromEuler(new THREE.Euler(d.sp.x * uu, d.sp.y * uu, d.sp.z * uu)), V3(d.s, d.s, d.s)); chunks.setMatrixAt(i, m4); } chunks.instanceMatrix.needsUpdate = true; } }
      // ---- characters ----
      heroUpdate(t);
      if (icePack.visible) { hero.group.updateMatrixWorld(true); hero.hands[1].getWorldPosition(icePack.position); const sp = V3(); hero.arms[0].getWorldPosition(sp); icePack.position.lerp(sp, 0.7).add(V3(0, 0.03, 0.06)); icePack.rotation.set(0.9, 0.3, 0.5); }
      { const on = t > 25.9; ghost.group.visible = on; if (on) { const u = t - 25.95; const up = smooth(seg(u, 0, 1.6)); const k = smooth(seg(u, 0, 0.8));
          const m = new THREE.Matrix4().makeBasis(V3(0, 0, 1), V3(1, 0, 0), V3(0, 1, 0)); const qL = new THREE.Quaternion().setFromRotationMatrix(m); ghost.group.quaternion.copy(qL).slerp(new THREE.Quaternion(), k);
          ghost.group.position.set(lerp(-0.25, 0.45, k) + Math.sin(t * 2) * 0.08, lerp(0.15, 0.3, k) + up * 1.1 + Math.max(0, u - 1.2) * 0.8, lerp(-1.4, -2.05, k));
          const wave = Math.sin(t * 9); ghost.pose({ armR: [0.3, 0.4, 0], elbowR: 0.5, armL: u > 1.4 ? [2.6, 0.5, wave * 0.3] : [0.3, 0.4, 0], elbowL: u > 1.4 ? 0.6 + wave * 0.3 : 0.5, legR: [0.2, 0.1], legL: [0.35, 0.1], kneeR: 0.4, kneeL: 0.5, head: [0, 0, 0.15 * Math.sin(t * 2)] });
          ghost.setFace({ eyes: u > 1.2 ? 'happy' : 'closed', mouth: 'smile' });
          ghost.group.traverse((o) => { if (o.isMesh && o !== ghost.faceMesh) o.material.opacity = 0.55 * smooth(seg(u, 0, 0.5)); }); ghost.faceMat.opacity = smooth(seg(u, 0, 0.5)); } }
      // ---- fog: thin out with distance ----
      { const [, cp, ct] = camAt(t); const d = Math.hypot(cp[0] - ct[0], cp[1] - ct[1], cp[2] - ct[2]); const alt = cp[1]; scene.fog.near = alt > 40 || d > 50 ? 400 : 60; scene.fog.far = d > 50 ? 9000 : alt > 40 ? 3500 : 400; }
      // ---- grade ----
      grade.uniforms.time.value = t;
      const shotFl = (s) => Math.max(0, 1 - Math.abs(s - 0.03) / 0.07);
      const fl = (inHook(t) && !(t >= T_REW) ? shotFl(ts - T_SHOT) * 0.35 : 0) + (!inHook(t) ? shotFl(t - T_SHOT2) * 0.35 : 0) + Math.max(0, 1 - Math.abs(t - T_HIT - 0.02) / 0.1) * 0.45 + Math.max(0, 1 - Math.abs(t - T_REW1) / 0.08) * 0.4 + Math.max(0, 1 - Math.abs(t - T_HIT2 - 0.02) / 0.1) * 0.35;
      grade.uniforms.flash.value = Math.min(1, fl); grade.uniforms.flashCol.value.set(1, 0.98, 0.92);
      grade.uniforms.vhs.value = t > T_REW - 0.05 && t < T_REW1 + 0.05 ? 1 : 0;
      const freeze = inHook(t) && t < T_REW ? smooth(seg(t, 2.22, 2.45)) : 0; const worst = smooth(seg(t, T_WORST, T_WORST + 0.5)) * (1 - smooth(seg(t, 27.3, 28.0)) * 0.6);
      grade.uniforms.sat.value = 1.1 - freeze * 0.45 - (t > T_REW && t < T_REW1 ? 0.35 : 0) - worst * 0.4;
      grade.uniforms.tint.value.set(1 + freeze * 0.08, 1 - freeze * 0.04 - worst * 0.03, 1 - freeze * 0.06 + worst * 0.05); grade.uniforms.vignette.value = 0.3 + freeze * 0.25 + worst * 0.2;
      skyMat.uniforms.eve.value = 0;
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(Math.max(0, t - 1 / 30));
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = 0.0045 * Math.min(d, 6);
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.085 * pk);
        const roll = (t > 11.5 && t < 14.8 ? Math.sin(t * 1.6) * 0.06 : 0) + (t > 17.5 && t < 19.9 ? Math.sin(t * 1.3) * 0.05 : 0) + (t > 4.05 && t < 7.3 ? Math.sin(t * 1.1) * 0.04 : 0);
        cam.rotateZ(Math.sin(t * 0.9) * 0.012 + Math.sin(t * 0.37 + 1) * 0.01 + roll); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix(); sky.position.copy(cam.position);
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      // motion blur: screen motion of the look-at point (fridge.js method); none while the camera rides along with the bullet
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (riding(t) || !whipSeg(t)) vel.set(0, 0); if (t >= T_REW && t < T_REW1) vel.multiplyScalar(0.4);
      const ssh = inHook(t) ? ts - T_SHOT : t - T_SHOT2;
      const shake = (ssh > 0 && ssh < 0.5 && !(t >= T_REW && t < T_REW1) ? wobble(ssh, 0, 9, 7) * 0.05 : 0) + (t > T_HIT && t < T_HIT + 0.5 ? wobble(t, T_HIT, 9, 6) * 0.06 : 0) + (t > T_MELON && t < T_MELON + 0.4 ? wobble(t, T_MELON, 9, 7) * 0.04 : 0) + (t > T_HIT2 && t < T_HIT2 + 0.4 ? wobble(t, T_HIT2, 9, 7) * 0.04 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      if (vel.length() > 0.08) vel.setLength(0.08);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-0.75);
      composer.render();
      hero.group.updateMatrixWorld(true);
      hud.draw(t, cam, { ts, hero, B, BL, MZ, IMP, MEL, CRATE, SH, BIRD, BAL, APEX, speed: speedKmh(t), ghost, inHook: inHook(t) });
    },
  };
}
