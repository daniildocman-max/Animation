// «Разные снаряды» — plasticine sea battle, 9:16, 30 fps. Times = voice-over times (audio/cannon_voice.mp3).
// World: open sea, y = 0 is the mean water level. Hero ship (smaller, 2 masts) at z = 0, bow +x, its port side (-z) with the guns
// faces the pirate ship. Pirate ship (bigger, 3 masts, two rows of ports) at z = -D(t), rotated by PI (its bow -x), its port side
// faces the hero. Shot types: chain shot → topmast + sails, grapeshot → crew, red-hot ball → fire, round ball → hull below the
// waterline (cutaway: the sea is cut at z = cutZ and the hull under water is seen through the section).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import { makeSoftHighlights, STYLE1_BLOOM } from '../style1.js';
import { CannonHUD } from './cannon_hud.js';
import { V3, sm, metal, box, cyl, rod, shadowAll, woodM, ironM, makeShip, makeCannon, muzzleWorld, makeBall, makeChainShot, makeGrapeBag, makeHotBall, makeChest, makeBrazier, makeBucket, makeBarrel,
  makeTelescope, makeFlagStick, waveFlag, putTricorn, putBandana, putEyePatch, makeSplash, makeFlame, makeFlameMat, puffTex, flashTex, holeTex } from './cannon_models.js';

export const DURATION = 51.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = QS.get('st') != null ? +QS.get('st') : null; // debug: story-state time

// ---------- key times (voice) ----------
const T = {
  LIDS: 0.25, PIR: 1.24, BROAD: 1.62, OUT: 2.26, SPLASH: 2.95, DECK: 3.42, STOP: 4.05,
  BIG: 4.32, BIGGER: 5.56, GUNS: 6.22, MORE: 7.0, BUT: 7.78, ADV: 9.52,
  USED: 10.28, A1: 11.0, A2: 11.62, A3: 12.06, A4: 12.4, EACH: 12.88, AIM: 13.64, GOAL: 14.94,
  WHILE: 15.38, EFIRE: 16.26, EBALL: 16.7, ESPL: 17.75, PREP: 18.24, FUN: 19.34,
  LOAD1: 20.18, DBL: 21.48, FIRE1: 22.3, HIT1: 23.4, MAST: 24.0, SAILS: 24.58, STOPE: 25.12,
  CLOSE: 26.9, LOAD2: 28.76, GRAPE: 29.46, FIRE2: 30.18, HIT2: 30.98, NOTENOUGH: 32.18,
  LOAD3: 33.54, HOT: 35.0, FIRE3: 35.72, HIT3: 36.6, FIGHT: 37.22, FIRE_: 40.04,
  WEAK: 40.42, LOAD4: 43.7, BALL: 44.32, FIRE4: 45.3, HIT4: 46.05, BELOW: 46.28, WIN: 47.22, WON: 47.86,
};
const D0 = 22, D1 = 14; // distance between the ships (centre lines)
const Dof = (t) => lerp(D0, D1, smoother(seg(t, T.CLOSE, 29.0)));
const cutOn = (t) => t > 45.55 && t < 49.1; // sea cutaway (waterline shot)

// ---------- waves (same formula in the water shader) ----------
const waveH = (x, z, t) => 0.13 * Math.sin(0.31 * x + 0.17 * z - 1.05 * t) + 0.09 * Math.sin(0.43 * z - 0.27 * x - 1.32 * t + 1.3) + 0.045 * Math.sin(0.9 * x + 0.75 * z - 2.1 * t + 0.4) + 0.03 * Math.sin(1.4 * z - 0.6 * x - 2.6 * t + 2.0);
const WAVE_GLSL = `float waveH(vec2 p, float t){ return 0.13*sin(0.31*p.x + 0.17*p.y - 1.05*t) + 0.09*sin(0.43*p.y - 0.27*p.x - 1.32*t + 1.3) + 0.045*sin(0.9*p.x + 0.75*p.y - 2.1*t + 0.4) + 0.03*sin(1.4*p.y - 0.6*p.x - 2.6*t + 2.0); }`;

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.018 }, sat: { value: 1.14 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- two-bone IK (from duel.js) ----------
const _m4 = new THREE.Matrix4();
function ik2(upper, lower, l1, l2, target, pole, bend) {
  const par = upper.parent; par.updateMatrixWorld(true); const inv = _m4.copy(par.matrixWorld).invert();
  const Tt = target.clone().applyMatrix4(inv), P = pole.clone().applyMatrix4(inv), O = upper.position.clone();
  const dv = Tt.sub(O); let d = dv.length(); const n = dv.normalize(); d = clamp(d, Math.abs(l1 - l2) + 0.02, l1 + l2 - 0.003);
  const pp = P.sub(O); pp.sub(n.clone().multiplyScalar(pp.dot(n))); if (pp.lengthSq() < 1e-8) pp.set(0, 0, 1); pp.normalize();
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const u = n.clone().multiplyScalar(Math.cos(a)).add(pp.clone().multiplyScalar(Math.sin(a)));
  const E = u.clone().multiplyScalar(l1); const f = n.clone().multiplyScalar(d).sub(E).normalize();
  const Y = u.clone().negate(); const Z = f.clone().sub(u.clone().multiplyScalar(f.dot(u))); if (Z.lengthSq() < 1e-8) Z.copy(pp).negate(); Z.normalize(); if (bend < 0) Z.negate();
  const X = new THREE.Vector3().crossVectors(Y, Z);
  upper.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  const ang = Math.acos(clamp(f.dot(u), -1, 1)); lower.rotation.set(bend > 0 ? -ang : ang, 0, 0);
}

// ---------- camera keys: [t, pos, target, fov, ease]; pos/target: array or name of a resolver; ease: 'cut' | 'whip' | null ----------
const CK = [
  // hook: telescope view of the pirate ship (ports open, guns run out, broadside)
  [0.0, 'TEL0', 'TELT0', 44, null],
  [1.5, 'TEL1', 'TELT1', 34, null],
  [2.2, 'TEL1', 'TELT2', 40, null],
  // hero lowers the telescope — shocked face (camera outside the hull, in front of him)
  [2.26, [1.05, 3.55, -3.55], 'HEAD', 30, 'cut'],
  [2.78, [0.95, 3.6, -3.35], 'HEAD', 31, null],
  // over the shoulder, high: the balls come in, columns of water all around the ship
  [2.98, [-10.5, 4.2, -14.5], [0.5, 2.6, 0.0], 52, 'whip'],
  [3.62, [-9.6, 4.0, -13.4], [0.5, 2.6, 0.0], 52, null],
  // one ball rolled to the hero's boots
  [3.85, [2.05, 2.6, -2.6], [0.65, 2.75, -0.75], 64, 'whip'],
  [4.3, [1.95, 2.55, -2.5], [0.65, 2.75, -0.75], 62, null],
  // size comparison: high view across both ships
  [4.55, [22, 30, -52], [0, 4.0, -9], 44, 'whip'],
  [6.1, [20, 28, -49], [0, 4.0, -9], 44, null],
  // the row of pirate guns (low along their hull)
  [6.4, 'GUNROW0', 'GUNROWT', 38, 'whip'],
  [7.66, 'GUNROW1', 'GUNROWT', 38, null],
  // hero smiles: «одно огромное преимущество»
  [7.95, [1.3, 3.35, -4.4], 'HEAD', 34, 'whip'],
  [10.1, [1.0, 3.3, -4.0], 'HEAD', 34, null],
  // the ammo rack: four kinds of shot
  [10.45, [1.4, 3.75, 2.45], [1.4, 1.95, 0.4], 40, 'whip'],
  [12.7, [1.4, 3.6, 2.3], [1.4, 1.95, 0.4], 38, null],
  [15.0, [1.4, 3.8, 2.5], [1.4, 2.0, 0.4], 42, null],
  // pirates fire a plain round ball
  [15.35, 'EPORT0', 'EPORTT', 36, 'whip'],
  [16.45, 'EPORT1', 'EPORTT', 36, null],
  [16.75, 'EBALLC', 'EBALLT', 44, 'whip'],
  [17.5, 'EBALLC', 'EBALLT', 44, null],
  [17.9, [-6.5, 3.4, -9.0], [-3.2, 1.2, -4.5], 44, 'whip'],
  // hero with the chain shot
  [18.35, [1.4, 3.3, -4.4], 'HEAD', 36, 'whip'],
  [20.05, [1.1, 3.25, -4.0], 'HEAD', 34, null],
  // loading the chain shot (macro at the muzzle)
  [20.35, 'LOADC', 'LOADT', 44, 'whip'],
  [21.9, 'LOADC2', 'LOADT', 42, null],
  // fire: fly with the chain shot to the main mast
  [22.32, 'SHOTC', 'SHOTT', 48, 'cut'],
  [23.25, 'SHOTC', 'SHOTT', 48, null],
  // the topmast breaks and falls, sails torn
  [23.5, [9.0, 14.5, -6.5], [0.0, 12.0, -21.0], 48, 'whip'],
  [24.45, [8.5, 13.0, -5.5], [0.0, 10.0, -21.0], 50, null],
  [24.75, [12.0, 9.0, 4.0], [0.0, 7.5, -21.0], 46, 'whip'],
  [26.7, [10.5, 8.5, 3.0], [0.0, 7.5, -21.0], 46, null],
  // ships close in (high behind the hero ship)
  [27.1, [-14.0, 17.0, 16.0], [0.0, 2.5, -8.0], 46, 'whip'],
  [28.65, [-12.0, 15.0, 13.5], [0.0, 2.5, -8.0], 46, null],
  // loading the grapeshot
  [28.95, 'LOADC', 'LOADT', 44, 'whip'],
  [30.05, 'LOADC2', 'LOADT', 42, null],
  // fire: the bag bursts, pellets fly; the pirates are knocked over
  [30.2, [5.5, 4.2, -0.6], [1.0, 3.8, -10.0], 46, 'cut'],
  [30.75, [4.8, 4.4, -1.6], [1.0, 4.4, -10.0], 46, null],
  [31.0, [2.5, 7.6, -5.0], [-1.0, 4.0, -10.5], 46, 'whip'],
  [32.05, [2.2, 7.4, -5.3], [-1.0, 4.0, -10.5], 46, null],
  // the pirate captain is still angry
  [32.35, 'CAPC', 'CAPT', 34, 'whip'],
  [33.4, 'CAPC2', 'CAPT', 34, null],
  // red-hot balls in the brazier, loading
  [33.7, [5.6, 3.3, -0.2], [4.3, 2.0, -1.1], 40, 'whip'],
  [34.6, [5.4, 3.1, -0.4], [4.1, 2.0, -1.4], 40, null],
  [34.85, 'LOADC', 'LOADT', 44, 'whip'],
  [35.65, 'LOADC2', 'LOADT', 42, null],
  // fly with the hot ball, fire on the deck
  [35.76, 'SHOTC', 'SHOTT', 48, 'cut'],
  [36.5, 'SHOTC', 'SHOTT', 48, null],
  [36.7, [4.5, 9.0, -4.5], [-0.5, 4.5, -13.5], 46, 'whip'],
  [37.1, [4.2, 8.6, -5.0], [-0.5, 4.5, -13.5], 46, null],
  // pirates fight the fire with buckets
  [37.4, [1.5, 6.8, -8.0], [-1.5, 4.0, -12.8], 46, 'whip'],
  [40.2, [2.3, 6.6, -8.6], [-1.5, 4.0, -12.8], 44, null],
  // the pirate ship can't fight back (wide)
  [40.55, [12.0, 15.0, -3.0], [-1.0, 3.5, -14.0], 50, 'whip'],
  [43.5, [10.5, 14.0, -2.0], [-1.0, 3.5, -14.0], 50, null],
  // loading the plain round ball, fire
  [43.85, 'LOADC', 'LOADT', 44, 'whip'],
  [45.2, 'LOADC2', 'LOADT', 42, null],
  // waterline cutaway: the ball punches the hull below the waterline
  [45.6, [3.0, 0.45, -4.6], [0.6, -0.2, -10.0], 50, 'whip'],
  [47.0, [2.4, 0.35, -4.8], [0.5, -0.35, -10.0], 48, null],
  [49.0, [2.0, 0.6, -5.0], [0.0, -0.1, -10.0], 48, null],
  // victory: wide
  [49.15, [6.0, 6.5, 9.0], [-0.5, 3.6, -5.0], 50, 'whip'],
  [51.0, [5.0, 7.5, 12.0], [-0.5, 3.6, -5.5], 52, null],
];
const isWhip = (t) => { let i = 0; while (i < CK.length - 1 && CK[i + 1][0] <= t) i++; return CK[i + 1]?.[4] === 'whip' && t < CK[i + 1][0]; };
const isCutNear = (t) => CK.some((k) => k[4] === 'cut' && Math.abs(t - k[0]) < 0.034);
function makeCam(R) {
  return (ct) => {
    const ev = (v) => (typeof v === 'string' ? R[v](ct) : v);
    let i = 0; while (i < CK.length - 1 && CK[i + 1][0] <= ct) i++;
    const a = CK[i], b = CK[i + 1];
    if (!b || b[4] === 'cut') return [ev(a[1]), ev(a[2]), a[3]];
    const u = clamp((ct - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
    const pa = ev(a[1]), ta = ev(a[2]), pb = ev(b[1]), tb = ev(b[2]);
    return [pa.map((v, j) => lerp(v, pb[j], k)), ta.map((v, j) => lerp(v, tb[j], k)), lerp(a[3], b[3], k)];
  };
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); const FOG = new THREE.Color(0xcfe4f0); scene.fog = new THREE.Fog(FOG, 70, 480);
  const cam = new THREE.PerspectiveCamera(40, W / Hh, 0.1, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const SUN = V3(0.55, 0.62, 0.55).normalize();
  const skyU = { top: { value: new THREE.Color(0x3a86e0) }, hor: { value: new THREE.Color(0xd8eef8) }, sunDir: { value: SUN }, smoke: { value: 0 } };
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor, sunDir; uniform float smoke; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.5+0.04,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.6));
        float sd = max(dot(vP, normalize(sunDir)), 0.0); c += vec3(1.0,0.95,0.8) * (pow(sd, 500.0) * 1.0 + pow(sd, 14.0) * 0.18);
        vec2 q = vP.xz/(vP.y+0.22)*1.4; float cl = fbm(q + vec2(3.0, 1.0)); c = mix(c, vec3(1.0), smoothstep(0.5,0.78,cl)*smoothstep(0.0,0.25,vP.y)*0.75);
        gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xeaf4ff, 0x4a7a90, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.6); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 120 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xd0e4ff, 0.55); fill.position.set(-8, 5, 20); scene.add(fill);
  const fireLight = new THREE.PointLight(0xff8a30, 0, 18, 1.5); scene.add(fireLight);
  const flashLight = new THREE.PointLight(0xffc870, 0, 14, 1.6); scene.add(flashLight);

  // ---------- sea ----------
  const shipU = { value: [new THREE.Vector4(0, 0, 9.2, 3.1), new THREE.Vector4(0, -22, 13.2, 4.4)] };
  const waterU = { time: { value: 0 }, cutZ: { value: 1e5 }, ships: shipU, wake: { value: new THREE.Vector2(1, 1) }, sunDir: { value: SUN }, fogCol: { value: FOG }, fogNear: { value: 70 }, fogFar: { value: 480 }, camPos: { value: V3() } };
  const waterM = new THREE.ShaderMaterial({ uniforms: waterU,
    vertexShader: `uniform float time; varying vec3 vW; varying vec3 vN; varying float vH; ${WAVE_GLSL}
      void main(){ vec3 p = (modelMatrix * vec4(position, 1.0)).xyz; float h = waveH(p.xz, time); float e = 0.15;
        float hx = waveH(p.xz + vec2(e, 0.0), time) - h, hz = waveH(p.xz + vec2(0.0, e), time) - h; vN = normalize(vec3(-hx / e, 1.0, -hz / e)); p.y = h; vH = h; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float time, cutZ, fogNear, fogFar; uniform vec4 ships[2]; uniform vec2 wake; uniform vec3 sunDir, fogCol, camPos; varying vec3 vW; varying vec3 vN; varying float vH;
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); float a = fract(sin(dot(i, vec2(127.1,311.7)))*43758.5), b = fract(sin(dot(i+vec2(1,0), vec2(127.1,311.7)))*43758.5), c = fract(sin(dot(i+vec2(0,1), vec2(127.1,311.7)))*43758.5), d = fract(sin(dot(i+vec2(1,1), vec2(127.1,311.7)))*43758.5); return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
      void main(){ if (vW.z > cutZ) discard;
        vec3 V = normalize(camPos - vW); vec3 N = normalize(vN + vec3(n2(vW.xz*1.7 + time*0.6)-0.5, 0.0, n2(vW.xz*1.9 - time*0.5)-0.5)*0.12);
        vec3 deep = vec3(0.006, 0.09, 0.24), mid = vec3(0.015, 0.2, 0.38); vec3 c = mix(deep, mid, clamp(vH * 3.0 + 0.5, 0.0, 1.0));
        float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0); c = mix(c, vec3(0.35, 0.58, 0.82), fr * 0.6);
        vec3 Hh = normalize(sunDir + V); c += vec3(1.0, 0.95, 0.8) * pow(max(dot(N, Hh), 0.0), 160.0) * 1.3;
        float foam = smoothstep(0.17, 0.24, vH + (n2(vW.xz * 2.2) - 0.5) * 0.12) * 0.7;
        for (int i = 0; i < 2; i++) { vec4 s = ships[i]; vec2 d = (vW.xz - s.xy) / s.zw; float r = length(d); float w = i == 0 ? wake.x : wake.y;
          float band = smoothstep(1.14, 1.0, r) * smoothstep(0.96, 1.0, r); float nn = n2(vW.xz * 3.0 + time * vec2(0.8, 0.3)); foam = max(foam, band * smoothstep(0.25, 0.6, nn + 0.25) * (0.75 + 0.25 * w));
          float trail = smoothstep(1.0, 3.5, -d.x * sign(i == 0 ? 1.0 : -1.0)) * smoothstep(0.9, 0.2, abs(d.y) - (-d.x * (i == 0 ? 1.0 : -1.0)) * 0.08) * w; foam = max(foam, trail * smoothstep(0.45, 0.75, nn) * 0.8); }
        c = mix(c, vec3(0.85, 0.92, 0.97), clamp(foam, 0.0, 1.0) * 0.9);
        float fd = clamp((length(camPos - vW) - fogNear) / (fogFar - fogNear), 0.0, 1.0); c = mix(c, fogCol, fd);
        gl_FragColor = vec4(c, 1.0);
      }` });
  const seaGeo = new THREE.PlaneGeometry(700, 700, 350, 350); seaGeo.rotateX(-Math.PI / 2); seaGeo.translate(0, 0, -60);
  const sea = new THREE.Mesh(seaGeo, waterM); sea.frustumCulled = false; scene.add(sea);
  // near sea: finer grid (no visible facets close to the camera)
  const seaNear = new THREE.Mesh((() => { const g = new THREE.PlaneGeometry(90, 70, 360, 280); g.rotateX(-Math.PI / 2); g.translate(0, 0.002, -10); return g; })(), waterM); seaNear.frustumCulled = false; seaNear.renderOrder = 1; scene.add(seaNear);
  sea.position.y = -0.01; // the coarse sea sits a hair below the fine one
  // cutaway: section face of the sea (seen only in the waterline shot)
  const UW = new THREE.Group(); scene.add(UW);
  const curtainGeo = new THREE.PlaneGeometry(140, 18, 280, 1); curtainGeo.translate(0, -9, 0); const cBase = curtainGeo.attributes.position.array.slice();
  const curtainM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float time; varying vec3 vW; void main(){ float d = clamp(-vW.y / 9.0, 0.0, 1.0); vec3 c = mix(vec3(0.25, 0.7, 0.9), vec3(0.02, 0.16, 0.36), pow(d, 0.7)); float a = mix(0.32, 0.9, pow(d, 0.8));
      float caust = sin(vW.x * 2.1 + time * 1.3 + sin(vW.y * 3.0)) * sin(vW.x * 1.3 - time + vW.y * 2.0); c += vec3(0.1, 0.16, 0.18) * smoothstep(0.6, 1.0, caust) * (1.0 - d);
      gl_FragColor = vec4(c, a);
    }` });
  const curtain = new THREE.Mesh(curtainGeo, curtainM); curtain.renderOrder = 6; UW.add(curtain);
  const surfLine = new THREE.Mesh(new THREE.PlaneGeometry(140, 0.09, 280, 1), new THREE.MeshBasicMaterial({ color: 0xe8fbff })); const sBase = surfLine.geometry.attributes.position.array.slice(); UW.add(surfLine);
  { const back = new THREE.Mesh(new THREE.PlaneGeometry(300, 30), new THREE.MeshBasicMaterial({ color: 0x0a3a62, fog: false })); back.position.set(0, -15.05, -60); UW.add(back);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(300, 120), sm(0xc8b080, { roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, -12, -40); UW.add(floor);
    const r = rng(4); for (let i = 0; i < 40; i++) { const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4 + r() * 0.9, 0), sm(0x6a7a7a, { flatShading: true })); rk.position.set(-40 + r() * 80, -12, -14 - r() * 30); rk.scale.y = 0.6; UW.add(rk); }
    const wm = sm(0x3a8a4a); for (let i = 0; i < 30; i++) { const h = 1 + r() * 2.5; const sw = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, h, 6), wm); sw.position.set(-40 + r() * 80, -12 + h / 2, -13 - r() * 25); sw.rotation.z = (r() - 0.5) * 0.4; UW.add(sw); } }
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), sm(0xe8fbff, { roughness: 0.1 }), 70); bubbles.frustumCulled = false; UW.add(bubbles);
  const jet = new THREE.Group(); UW.add(jet); { const jm = sm(0xd8f4ff, { roughness: 0.2 }); for (let i = 0; i < 26; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), jm); jet.add(s); } }

  // ---------- ships ----------
  const HS = makeShip('good'); scene.add(HS.G); const ES = makeShip('bad'); scene.add(ES.G);
  const hero = HS.G, enemy = ES.G; const DY = HS.deckY, EY = ES.deckY;
  // hero deck guns (port side), carriage centre ~0.85 m in from the bulwark
  const HG = HS.ports.filter((p) => p.s < 0).map((p) => { const c = makeCannon(); c.rotation.y = Math.PI; const z = p.z + 0.85; c.position.set(p.x, DY, z); c.userData.home = z; hero.add(c); return c; });
  for (const p of HS.ports.filter((q) => q.s > 0)) { const c = makeCannon(); c.position.set(p.x, DY, p.z - 0.85); hero.add(c); }
  const C1 = HG[2]; // the gun the crew uses (x = 2.6)
  // props on the hero deck
  const chest = makeChest(); chest.position.set(-0.45, DY, 1.25); hero.add(chest); chest.userData.lid.rotation.x = -1.9;
  const rack = new THREE.Group(); rack.position.set(1.4, DY, 0.4); hero.add(rack);
  { const wm = woodM(0x8a5226); box(rack, 0.95, 0.08, 0.95, wm, 0, 0.42, 0); for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) cyl(rack, 0.035, 0.035, 0.42, wm, x, 0.21, z, 8); shadowAll(rack); }
  const RACKX = [-0.22, 0.22, -0.22, 0.22], RACKZ = [-0.22, -0.22, 0.22, 0.22];
  const sChain = makeChainShot(0.085, 0.42); sChain.position.set(RACKX[0], 0.55, RACKZ[0]); rack.add(sChain);
  const sGrape = makeGrapeBag(); sGrape.scale.setScalar(0.8); sGrape.position.set(RACKX[1], 0.62, RACKZ[1]); rack.add(sGrape);
  const sHot = makeHotBall(0.1); sHot.position.set(RACKX[2], 0.56, RACKZ[2]); rack.add(sHot); { const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.1, 0.05, 18), ironM()); dish.position.set(RACKX[2], 0.49, RACKZ[2]); dish.material = metal(0x6a6a72, 0.5); rack.add(dish); }
  const sBall = makeBall(0.1); sBall.position.set(RACKX[3], 0.56, RACKZ[3]); rack.add(sBall);
  RACKX.forEach((x, i) => { const z = RACKZ[i]; if (i === 2) return; const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 16), woodM(0x6a3818)); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.475, z); rack.add(ring); });
  const rackItems = [sChain, sGrape, sHot, sBall];
  const brazier = makeBrazier(); brazier.position.set(4.25, DY, -1.25); hero.add(brazier);
  const hotIn = []; for (let i = 0; i < 3; i++) { const b = makeHotBall(0.1); b.position.set(-0.12 + i * 0.12, 0.9, (i % 2) * 0.1 - 0.05); brazier.add(b); hotIn.push(b); }
  for (const [x, z] of [[-4.6, 1.9], [-3.9, 2.0]]) { const b = makeBarrel(); b.position.set(x, DY, z); hero.add(b); }
  const ballPile = new THREE.Group(); ballPile.position.set(3.4, DY, -0.6); hero.add(ballPile); { let k = 0; for (const [x, y, z] of [[-0.11, 0.1, -0.11], [0.11, 0.1, -0.11], [-0.11, 0.1, 0.11], [0.11, 0.1, 0.11], [0, 0.26, 0]]) { const b = makeBall(0.1); b.position.set(x, y, z); ballPile.add(b); k++; } const fr = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), woodM(0x7a4420)); fr.position.y = 0.03; ballPile.add(fr); }
  const wheel = new THREE.Group(); wheel.position.set(-7.4, HS.qY, 0); hero.add(wheel); { const wm = woodM(0x6a3818); cyl(wheel, 0.08, 0.1, 1.0, wm, 0, 0.5, 0, 10); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 8, 28), wm); rim.position.set(0.12, 1.1, 0); rim.rotation.y = Math.PI / 2; wheel.add(rim);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; rod(wheel, V3(0.12, 1.1 + Math.cos(a) * 0.12, Math.sin(a) * 0.12), V3(0.12, 1.1 + Math.cos(a) * 0.62, Math.sin(a) * 0.62), 0.025, wm); } shadowAll(wheel); }
  // pirate topmast break: move the main mast's upper part into a pivot group
  const EM = ES.masts[1]; const BRK = EM.h * 0.6; const topPivot = new THREE.Group(); topPivot.position.set(0, BRK, 0); EM.g.add(topPivot);
  { const kids = EM.g.children.slice(); for (const k of kids) { if (k === topPivot) continue; if (k.position.y > BRK - 0.01) { topPivot.add(k); k.position.y -= BRK; } }
    // split the mast cylinder: lower stump + upper part
    const mastCyl = EM.g.children.find((k) => k.isMesh && k.geometry.type === 'CylinderGeometry'); const r0 = mastCyl.geometry.parameters.radiusBottom, r1 = mastCyl.geometry.parameters.radiusTop; const rb = lerp(r0, r1, 0.6);
    mastCyl.geometry = new THREE.CylinderGeometry(rb, r0, BRK, 16); mastCyl.position.y = BRK / 2; mastCyl.geometry.computeBoundingSphere();
    const up = new THREE.Mesh(new THREE.CylinderGeometry(r1, rb, EM.h - BRK, 16), mastCyl.material); up.position.y = (EM.h - BRK) / 2; topPivot.add(up); up.castShadow = true;
    const spl = new THREE.Group(); spl.position.y = BRK; EM.g.add(spl); const sm2 = woodM(0xc89a60); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const c = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.25 + hash(i) * 0.25, 4), sm2); c.position.set(Math.cos(a) * rb * 0.7, 0.1, Math.sin(a) * rb * 0.7); c.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); spl.add(c); } spl.visible = false; EM.splinters = spl; }
  const mainRig = ES.rig.filter((r) => r.userData.mast === EM);
  const upperSails = topPivot.children.filter((k) => k.isGroup);
  // pirate deck props: barrels, buckets
  for (const [x, z] of [[6.8, 2.0], [-6.5, 2.3]]) { const b = makeBarrel(); b.position.set(x, EY, z); enemy.add(b); }

  // ---------- characters ----------
  const sk = '#f2c49b';
  const heroC = new Char3D({ smooth: true, coat: '#2a56a8', coat2: null, pants: '#efe6d0', shoes: '#2a1a12', sole: '#140c08', coatLen: 0.3, hair: '#6a3a1e', skin: sk, buttons: '#f0c040', cuff: '#f0c040' });
  putTricorn(heroC, { col: '#1e1e26', trim: '#f0c040' });
  const gun1 = new Char3D({ smooth: true, coat: '#f4f0e6', pants: '#2a4a7a', shoes: '#3a2416', sole: '#1a120c', coatLen: 0, hair: '#3a2416', skin: '#e8b48a', cuff: '#f4f0e6' });
  putBandana(gun1, '#2a64c8');
  const gun2 = new Char3D({ smooth: true, coat: '#e8d8b0', pants: '#6a4a2a', shoes: '#3a2416', sole: '#1a120c', coatLen: 0, hair: '#a8743e', skin: sk, cuff: '#e8d8b0', mustache: '#8a5a2a' });
  putBandana(gun2, '#28a050');
  // stripes on the sailors' shirts
  for (const ch of [gun1, gun2]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.203, 0.238, 0.6, 28, 1, true), new THREE.MeshStandardMaterial({ map: canvasTex(64, 256, (g, w, h) => { g.fillStyle = ch === gun1 ? '#f4f0e6' : '#e8d8b0'; g.fillRect(0, 0, w, h); g.fillStyle = ch === gun1 ? '#2a56a8' : '#c8402a'; for (let y = 0; y < h; y += 40) g.fillRect(0, y, w, 16); }), roughness: 0.7 })); st.scale.z = 0.73; st.position.y = 0.33; ch.spine.add(st); }
  const capE = new Char3D({ smooth: true, coat: '#8a1c22', pants: '#2a2a30', shoes: '#141414', sole: '#0a0a0a', coatLen: 0.5, hair: '#141010', skin: '#e0a878', beard: '#1a1414', mustache: '#1a1414', buttons: '#e8c040', cuff: '#1a1a1a' });
  putTricorn(capE, { col: '#141416', trim: '#c8c8c8', skull: true }); putEyePatch(capE, 1);
  const PIR = [
    { coat: '#c8302a', band: '#1a1a1a', beard: '#3a2416', patch: -1 }, { coat: '#3a3a44', band: '#d8302a', beard: null, patch: 0 },
    { coat: '#5a3a6a', band: '#e8a020', beard: '#141010', patch: 1 }, { coat: '#2a5a3a', band: '#d8302a', beard: '#8a4a20', patch: 0 }];
  const pirates = PIR.map((o, i) => { const ch = new Char3D({ smooth: true, coat: o.coat, pants: ['#3a2a1e', '#2a2a30', '#4a3a2a', '#2a3048'][i], shoes: '#1a120c', sole: '#0a0806', coatLen: 0, hair: '#2a1a10', skin: ['#e0a878', '#f0c098', '#c88a5a', '#e8b080'][i], beard: o.beard, stubble: !o.beard, cuff: o.coat });
    putBandana(ch, o.band); if (o.patch) putEyePatch(ch, o.patch); return ch; });
  for (const ch of [heroC, gun1, gun2]) hero.add(ch.group);
  for (const ch of [capE, ...pirates]) enemy.add(ch.group);
  // props in hands
  const scope = makeTelescope(); heroC.hands[0].add(scope); scope.position.set(0, -0.05, 0.02);
  const chainHand = makeChainShot(0.085, 0.42); scene.add(chainHand); chainHand.visible = false;
  const loadAmmo = { chain: makeChainShot(0.11, 0.3), grape: makeGrapeBag(), hot: makeHotBall(0.115), ball: makeBall(0.115) };
  for (const k in loadAmmo) { scene.add(loadAmmo[k]); loadAmmo[k].visible = false; }
  const tongs = new THREE.Group(); { const im = ironM(); rod(tongs, V3(0, 0, 0), V3(0, 0, 0.75), 0.018, im); rod(tongs, V3(0.04, 0, 0), V3(0.04, 0, 0.75), 0.018, im); const cup = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2c2c30, metalness: 0.5, roughness: 0.5, side: THREE.DoubleSide })); cup.position.set(0.02, 0.02, 0.86); tongs.add(cup); shadowAll(tongs); }
  scene.add(tongs); tongs.visible = false;
  const whiteFlag = makeFlagStick('white'); capE.hands[0].add(whiteFlag); whiteFlag.rotation.set(Math.PI / 2, 0, 0); whiteFlag.position.set(0, -0.05, 0); whiteFlag.visible = false;
  const buckets = [makeBucket(), makeBucket()]; buckets.forEach((b, i) => { pirates[[1, 3][i]].hands[0].add(b); b.position.set(0, -0.12, 0.05); b.visible = false; });
  const waterBlobs = []; { const wm = sm(0x5ac0f0, { roughness: 0.15 }); for (let i = 0; i < 24; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), wm); s.visible = false; scene.add(s); waterBlobs.push(s); } }
  const bandages = pirates.map((ch, i) => { const g = new THREE.Group(); const m = sm(0xf8f6f0); const a = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.02), m); const b = a.clone(); a.rotation.z = 0.7; b.rotation.z = -0.7; g.add(a, b); g.position.set(i % 2 ? 0.17 : -0.17, 0.5, 0.2); g.lookAt(V3(i % 2 ? 0.6 : -0.6, 0.85, 0.6)); ch.head.add(g); g.visible = false; return g; });

  // plasticine look for all people (from duel.js)
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); const all = [heroC, gun1, gun2, capE, ...pirates];
    for (const ch of all) ch.group.traverse((o) => { if (!o.isMesh || o === ch.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshBasicMaterial || o.material.metalness > 0.3 || (o.material.map && !o.material.map.isCanvasTexture) || o.material.vertexColors) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const ch of all) ch.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }

  // ---------- fx pools ----------
  const puffT = puffTex(); const puffs = []; for (let i = 0; i < 160; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xeeeeee, transparent: true, opacity: 0.8, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const fT = flashTex(); const flashes = []; for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.visible = false; scene.add(s); flashes.push(s); }
  const balls = []; for (let i = 0; i < 14; i++) { const b = makeBall(0.13); b.visible = false; scene.add(b); balls.push(b); }
  const flyChain = makeChainShot(0.11, 1.1); flyChain.visible = false; scene.add(flyChain);
  const flyBag = makeGrapeBag(); flyBag.visible = false; scene.add(flyBag);
  const pellets = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.4, metalness: 0.5 }), 40); pellets.frustumCulled = false; pellets.visible = false; scene.add(pellets);
  const flyHot = makeHotBall(0.13); flyHot.visible = false; scene.add(flyHot);
  const flyBall = makeBall(0.13); flyBall.visible = false; scene.add(flyBall);
  const deckBall = makeBall(0.12); deckBall.visible = false; hero.add(deckBall);
  const splashes = []; for (let i = 0; i < 9; i++) { const s = makeSplash(70, 10 + i, i < 6 ? 1.3 : 0.95); scene.add(s); splashes.push(s); }
  const flameMat = makeFlameMat(); const flames = []; const FL = [[5.4, 0.7, 1.1], [2.6, 1.0, 1.5], [-0.9, 1.3, 1.3], [-3.8, 0.4, 1.1], [0.9, -0.8, 1.0], [6.9, 1.5, 0.8], [-5.2, 1.6, 0.9]];
  for (let i = 0; i < FL.length; i++) { const f = makeFlame(1.6, 0.5, i * 1.7, flameMat); f.position.set(FL[i][0], EY, FL[i][1]); f.userData.k = FL[i][2]; enemy.add(f); flames.push(f); const f2 = makeFlame(1.1, 0.34, i * 2.9 + 1, flameMat); f2.position.set(FL[i][0] + 0.4, EY, FL[i][1] - 0.3); f2.userData.k = FL[i][2] * 0.8; enemy.add(f2); flames.push(f2); }
  const sailFlames = []; for (let i = 0; i < 3; i++) { const f = makeFlame(1.8, 0.55, 9 + i, flameMat); sailFlames.push(f); ES.masts[0].g.children.find((k) => k.isGroup && k.position.y > 3).add(f); f.position.set(0.5, -2.2 - i * 0.6, (i - 1) * 1.8); }
  const scorch = []; { const tm = new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 1, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }); for (let i = 0; i < FL.length; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.9 * FL[i][2], 18), tm); d.rotation.x = -Math.PI / 2; d.position.set(FL[i][0], EY + 0.03, FL[i][1]); d.visible = false; enemy.add(d); scorch.push(d); } }
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshStandardMaterial({ map: holeTex(), transparent: true, alphaTest: 0.5, roughness: 0.9 })); enemy.add(hole); hole.visible = false;
  const HOLE_L = V3(-1.0, -0.5, 0); { const u = ES.F.uOf(HOLE_L.x); const p = ES.F.at(u, HOLE_L.y, -1); HOLE_L.z = p.z - 0.04; hole.position.copy(HOLE_L); hole.rotation.y = Math.PI; }

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2(1 / W, 1 / Hh) } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 px; varying vec2 vUv;
      bool ok(vec4 c) { return c.r == c.r && c.g == c.g && c.b == c.b && c.a == c.a && max(max(abs(c.r), abs(c.g)), abs(c.b)) < 6e4; }
      void main() { vec4 c = texture2D(tDiffuse, vUv);
        if (!ok(c)) { vec4 s = vec4(0.0); float n = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 ? 1.0 : i == 1 ? -1.0 : 0.0, i == 2 ? 1.0 : i == 3 ? -1.0 : 0.0) * px; vec4 q = texture2D(tDiffuse, vUv + o); if (ok(q)) { s += q; n += 1.0; } } c = n > 0.0 ? s / n : vec4(0.0, 0.0, 0.0, 1.0); }
        gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), c.a); }` }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), STYLE1_BLOOM, 0.5, 0.88); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  composer.addPass(makeSoftHighlights());
  const hud = new CannonHUD(renderer, W, Hh);

  // ---------- helpers ----------
  const place = (ch, x, y, z, yaw) => { ch.group.position.set(x, y + 0.045, z); ch.group.rotation.set(0, yaw, 0, 'YXZ'); ch.group.scale.setScalar(ch.sc || 1); };
  let np = 0; const puff = (pos, sc, op, col = 0xeeeeee) => { if (np >= puffs.length) return; const s = puffs[np++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.opacity = op; s.material.color.setHex(col); };
  let nf = 0; const flash = (pos, k, sc = 2.0) => { if (k <= 0 || nf >= flashes.length) return; const f = flashes[nf++]; f.visible = true; f.position.copy(pos); f.scale.setScalar(sc * (0.6 + 0.4 * k)); f.material.opacity = Math.min(1, k * 1.2); f.material.rotation = k * 3; };
  // gun smoke: a cloud rolling out of the muzzle along dir, drifting with the wind
  const gunSmoke = (at, dir, t, t0, n = 7, s = 1) => { const u = t - t0; if (u < 0 || u > 3.0) return; for (let i = 0; i < n; i++) { const a = clamp(u * 1.6 - i * 0.05); const p = at.clone().addScaledVector(dir, (0.3 + i * 0.35) * easeOut(a) * s * 1.6).add(V3(Math.sin(i * 2.1) * 0.3 * a + u * 0.5, u * 0.35 + i * 0.04, Math.cos(i * 1.7) * 0.3 * a)); puff(p, (0.7 + i * 0.16 + u * 0.7) * s, 0.82 * (1 - seg(u, 1.2, 3.0)), 0xf0f0f0); } };
  const shipPose = (G, x, z, yaw, t, ph, extra = {}) => { const h = (waveH(x, z, t) + waveH(x + 6, z, t) + waveH(x - 6, z, t)) / 3; G.position.set(x, h * 0.8 + (extra.dy || 0), z);
    const roll = 0.022 * Math.sin(t * 0.83 + ph) + (extra.roll || 0), pitch = 0.008 * Math.sin(t * 0.61 + ph * 2) + (extra.pitch || 0); G.rotation.set(roll, yaw, pitch, 'YXZ'); };
  const W2 = (o, x, y, z) => { o.updateMatrixWorld(true); return o.localToWorld(V3(x, y, z)); };
  const projAt = (a, b, u, arc) => a.clone().lerp(b, u).add(V3(0, arc * 4 * u * (1 - u), 0));
  // cannon run-out: 0 = run in (loading), 1 = out; recoil after firing
  const gunState = (c, out, fireT, t) => { const rec = fireT != null && t > fireT ? Math.exp(-(t - fireT) * 2.2) * Math.min(1, (t - fireT) * 30) : 0; c.position.z = c.userData.home + (1 - out) * 1.3 + rec * 0.8; };
  // ammo positions for loading at C1 (hero frame): held at the muzzle, then pushed into the bore
  const loadPos = (u) => { hero.updateMatrixWorld(true); const m = muzzleWorld(C1); const d = V3(0, 0, -1).transformDirection(C1.userData.barrel.matrixWorld).negate(); // d: out of the muzzle
    const hold = m.clone().addScaledVector(d, 0.28).add(V3(0, 0.2, 0)); const into = m.clone().addScaledVector(d, -0.45); return u < 0.5 ? hold.lerp(m.clone().addScaledVector(d, 0.05), smooth(u * 2)) : m.clone().addScaledVector(d, 0.05).lerp(into, smooth(u * 2 - 1)); };

  // ---------- poses ----------
  const STAND = { armR: [0.05, 0.12, 0], armL: [0.05, 0.12, 0], elbowR: 0.2, elbowL: 0.2, legR: [0.02, 0.06], legL: [-0.02, 0.06] };
  const talk = (t) => (Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const armIK = (ch, i, target, poleDir, bend = 1) => { ch.group.updateMatrixWorld(true); const A = ch.arms[i]; const sh = A.getWorldPosition(V3()); const s = ch.group.scale.x; ik2(A, ch.elbows[i], 0.33 * s, 0.37 * s, target, sh.clone().add(poleDir), bend); };
  // world → hero/enemy frames are handled by armIK in world space

  function heroState(t) {
    const H = heroC; place(H, 0.6, DY, -0.55, Math.PI); H.hands.forEach((h) => h.rotation.set(0, 0, 0)); scope.visible = t < 4.6; chainHand.visible = false;
    let p = { ...STAND }, face = { eyes: 'open', mouth: 'flat', brow: null };
    if (t < T.OUT) { // telescope at the right eye
      p = { ...p, armR: [1.45, 0.42, 0], elbowR: 2.2, armL: [1.2, -0.1, 0], elbowL: 2.0, head: [0.05, 0, 0] }; face = { eyes: 'half', mouth: 'flat', brow: 'angry' };
      scope.rotation.set(0, 0, 0);
    } else if (t < T.BIG) {
      const k = smooth(seg(t, T.OUT, T.OUT + 0.3)); p = { ...p, armR: [lerp(1.45, 0.35, k), 0.3, 0], elbowR: lerp(2.2, 1.2, k), armL: [lerp(1.2, 0.3, k), 0.25, 0], elbowL: lerp(2.0, 0.6, k), head: [t > 3.7 ? 0.45 * smooth(seg(t, 3.7, 3.95)) : -0.05, 0, 0.05], spine: [t > 3.7 ? 0.1 : -0.05, 0, 0] };
      face = t < 3.6 ? { eyes: 'wide', mouth: t < 2.6 ? 'o' : 'scream', brow: 'up' } : { eyes: 'wide', mouth: 'wavy', brow: 'worried' };
    } else if (t < T.USED) { // «Но у вас было одно огромное преимущество»
      const fing = t > 8.7 && t < 10.2 ? smooth(seg(t, 8.7, 9.0)) : 0;
      p = { ...p, armL: [lerp(0.05, 2.5, fing), lerp(0.12, 0.1, fing), 0], elbowL: lerp(0.2, 0.25, fing), armR: [0.25, 0.5, 0], elbowR: 1.9, head: [0, 0.1 * Math.sin(t * 2), 0.06] };
      face = t < 8.4 ? { eyes: 'half', mouth: 'smile', brow: 'flat' } : { eyes: 'happy', mouth: 'grin', brow: 'up' };
      scope.visible = false;
    } else if (t < T.WHILE) { // presenting the ammo rack (stands at the rack side)
      place(H, 2.45, DY, 0.0, -Math.PI / 2 - 0.35); const g = Math.sin(t * 2.5) * 0.08;
      p = { ...p, armL: [0.7 + g, 0.45, 0], elbowL: 0.5, armR: [0.3, 0.2, 0], elbowR: 0.4, head: [0.25, -0.35, 0] }; face = { eyes: 'open', mouth: talk(t), brow: 'up' }; scope.visible = false;
    } else if (t < T.LOAD1) { // holds the chain shot, sly grin
      scope.visible = false; chainHand.visible = t > T.PREP; const sw = Math.sin(t * 4) * 0.25;
      p = { ...p, armR: [0.9, 0.25, 0], elbowR: 1.0, armL: [0.3, 0.2, 0], elbowL: 1.2, head: [0, 0, 0.12 * Math.sin(t * 1.6)] }; face = t > T.PREP ? { eyes: 'half', mouth: 'grin', brow: 'angry' } : { eyes: 'open', mouth: 'flat', brow: 'angry' };
      if (chainHand.visible) { H.pose(p); const hp = W2(H.hands[0], 0, -0.06, 0); chainHand.position.copy(hp).add(V3(0, -0.02, 0)); chainHand.userData.setGap(0.42, 0.25); chainHand.rotation.set(sw, Math.PI / 2, Math.PI / 2 + sw * 0.5); }
    } else if (t < T.WIN) { // commands: points at the enemy on each fire
      scope.visible = false; const fireTs = [T.FIRE1, T.FIRE2, T.FIRE3, T.FIRE4]; let pt = 0; for (const f of fireTs) pt = Math.max(pt, smooth(seg(t, f - 0.5, f - 0.25)) * (1 - smooth(seg(t, f + 0.8, f + 1.2))));
      p = { ...p, armR: [lerp(0.05, 1.5, pt), lerp(0.12, 0.05, pt), 0], elbowR: lerp(0.2, 0.05, pt), armL: [0.2, 0.4, 0], elbowL: 1.8, head: [0, 0, 0] }; face = pt > 0.3 ? { eyes: 'open', mouth: 'open', brow: 'angry' } : { eyes: 'open', mouth: 'smile', brow: 'angry' };
    } else { // victory: jump + hat wave
      scope.visible = false; const j = Math.max(0, Math.sin((t - T.WIN) * 6)) * 0.12; H.group.position.y += j;
      p = { ...p, armR: [2.9, 0.3, 0], elbowR: 0.3, armL: [2.6, 0.5, 0], elbowL: 0.4, head: [-0.2, 0, 0] }; face = { eyes: 'happy', mouth: 'grin', brow: 'up' };
    }
    H.pose(p); H.setFace(face);
  }
  // gunner 1 at gun C1: loads at the muzzle (kneeling at the side), runs out, fires
  const LOADS = [[T.LOAD1, T.FIRE1, 'chain'], [T.LOAD2, T.FIRE2, 'grape'], [T.LOAD3 + 1.1, T.FIRE3, 'hot'], [T.LOAD4, T.FIRE4, 'ball']];
  function gunnerState(t) {
    const G1 = gun1, G2 = gun2; for (const k in loadAmmo) loadAmmo[k].visible = false; tongs.visible = false;
    // which load cycle
    let cyc = null; for (const L of LOADS) if (t >= L[0] - 0.2 && t < L[1] + 1.2) cyc = L;
    let out = 1, fireT = null; for (const L of LOADS) if (t > L[1]) fireT = L[1];
    if (cyc) { const [t0, tf, kind] = cyc; out = t < tf - 0.55 ? 0 : smooth(seg(t, tf - 0.55, tf - 0.15)); if (t < tf - 0.55 && t >= t0 - 0.2) fireT = null; }
    else if (t > 19.5 && t < 47.5) out = 1;
    gunState(C1, out, fireT, t); for (let i = 0; i < HG.length; i++) if (HG[i] !== C1) gunState(HG[i], 1, null, t);
    // gunner 1 kneels beside the muzzle while loading; otherwise stands by the gun
    const kneel = cyc && t < cyc[1] - 0.55 ? smooth(seg(t, cyc[0] - 0.2, cyc[0] + 0.15)) : 0;
    place(G1, 3.3 - kneel * 0.1, DY, lerp(-1.75, -2.25, kneel), -Math.PI / 2 + lerp(0.25, -0.15, kneel));
    const pose1 = { ...STAND, legR: [lerp(0.02, 1.4, kneel), 0.1], kneeR: lerp(0, 1.5, kneel), legL: [lerp(-0.02, -0.15, kneel), 0.1], kneeL: lerp(0, 2.4, kneel), footL: lerp(0, -0.9, kneel), hipY: -0.5 * kneel, spine: [0.35 * kneel, 0, 0], head: [0.2 * kneel, 0, 0] };
    G1.pose(pose1); G1.setFace({ eyes: 'open', mouth: cyc && t > cyc[1] - 0.3 && t < cyc[1] + 0.6 ? 'open' : 'flat', brow: 'angry' });
    if (cyc && kneel > 0.01) { const [t0, tf, kind] = cyc; const dur = tf - 0.65 - t0; const pushU = seg(t, t0 + Math.min(1.15, dur * 0.5), tf - 0.65); const am = loadAmmo[kind]; am.visible = pushU < 0.98;
      const pa = loadPos(pushU); const bring = smooth(seg(t, t0 - 0.2, t0 + Math.min(0.5, dur * 0.3))); G1.group.updateMatrixWorld(true); const chest = W2(G1.spine, 0, 0.35, 0.45);
      const at = chest.lerp(pa, bring); am.position.copy(at); if (kind === 'chain') { am.userData.setGap(0.1, 0.0); am.rotation.set(0, 0, Math.PI / 2); am.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), 0)); }
      if (kind === 'grape') am.rotation.set(-Math.PI / 2, 0, 0); am.scale.setScalar(kind === 'grape' ? 1.0 : 1.25);
      if (kind === 'hot') { tongs.visible = true; tongs.position.copy(at).add(V3(0.0, -0.02, 0.86)); tongs.rotation.set(0, Math.PI, 0); }
      // both hands on the ammo (or the tongs handle)
      const hTarget = kind === 'hot' ? at.clone().add(V3(0, 0, 0.75)) : at; const side = V3(0, 0, 0);
      if (bring > 0) { armIK(G1, 0, hTarget.clone().add(V3(0.06, -0.02, kind === 'hot' ? 0.05 : 0.11)), V3(0.4, -0.6, 0.3)); armIK(G1, 1, hTarget.clone().add(V3(0.06, -0.02, kind === 'hot' ? -0.08 : -0.11)), V3(0.4, -0.6, -0.3)); }
      if (pushU > 0.98 && t < tf - 0.55) { // ram it home with the rammer (hands forward)
      } }
    // gunner 2: stands at the rear, hands the next shot / cheers
    place(G2, -1.0, DY, -1.25, Math.PI + 0.6); const cheer = t > T.WIN ? 1 : 0; const ww = Math.sin(t * 7) * 0.3;
    G2.pose({ ...STAND, armR: cheer ? [2.7, 0.4 + ww * 0.3, 0] : [0.15, 0.2, 0], armL: cheer ? [2.7, 0.4 - ww * 0.3, 0] : [0.5, 0.3, 0], elbowR: cheer ? 0.3 : 0.3, elbowL: cheer ? 0.3 : 1.5, head: [0, 0.2, 0] });
    G2.setFace(cheer ? { eyes: 'happy', mouth: 'grin', brow: 'up' } : { eyes: 'open', mouth: 'flat', brow: 'angry' });
  }
  // pirates (enemy frame: they stand at the port rail, local z ≈ -2.9, facing local -z = towards the hero)
  const PX = [-2.4, 1.6, 3.9, 8.0], PZ = -2.75;
  const DOUSE = { 1: { fl: 4, at: [1.8, -2.3] }, 3: { fl: 0, at: [6.9, -1.0] } }; // who douses which flame, standing where
  function pirateState(t) {
    // captain on deck (aft), shakes his fist; white flag at the end
    const C = capE; place(C, -4.2, EY, -2.4, Math.PI); C.sc = 1.06; C.group.scale.setScalar(1.06); C.hands.forEach((h) => h.rotation.set(0, 0, 0)); whiteFlag.visible = false;
    let p = { ...STAND }, face = { eyes: 'open', mouth: 'grin', brow: 'angry' };
    if (t < 4.3) { const sh = t > T.PIR ? Math.sin(t * 14) * 0.3 : 0; p = { ...p, armR: [2.6 + sh * 0.3, 0.2, 0], elbowR: 0.5, head: [-0.1, 0, 0] }; face = { eyes: 'open', mouth: t > 1.0 ? 'scream' : 'grin', brow: 'angry' }; }
    else if (t < 17.9) { p = { ...p, armR: [t > 16.0 ? 1.6 : 0.3, 0.1, 0], elbowR: 0.1, armL: [0.3, 0.6, 0], elbowL: 1.8 }; face = { eyes: 'open', mouth: t > 16.0 && t < 16.8 ? 'scream' : 'grin', brow: 'angry' }; }
    else if (t < 30.98) { const sh = Math.sin(t * 12) * 0.3; p = { ...p, armR: [2.5 + sh * 0.2, 0.25, 0], elbowR: 0.6, armL: [0.3, 0.6, 0], elbowL: 1.8 }; face = { eyes: 'open', mouth: t > 23.4 ? 'scream' : 'open', brow: 'angry' }; }
    else if (t < 40.42) { // ducks behind the grapeshot, then shakes the fist «но и этого недостаточно», then the bucket
      const sh = Math.sin(t * 13) * 0.35; p = { ...p, armR: [2.4 + sh * 0.25, 0.3, 0], elbowR: 1.2 + sh * 0.3, armL: [0.25, 0.6, 0], elbowL: 1.9, spine: [0.05, 0, 0] }; face = { eyes: 'open', mouth: t > 36.7 ? 'scream' : 'open', brow: 'angry' }; }
    else if (t < T.WIN) { p = { ...p, armR: [0.1, 0.2, 0], elbowR: 0.3, armL: [0.1, 0.2, 0], spine: [0.15, 0, 0], head: [0.2, 0, 0.1] }; face = { eyes: 'half', mouth: 'wavy', brow: 'worried' }; }
    else { whiteFlag.visible = true; const wv = Math.sin(t * 6) * 0.3; p = { ...p, armR: [2.8, 0.2 + wv * 0.4, 0], elbowR: 0.2 }; face = { eyes: 'wide', mouth: 'wavy', brow: 'worried' }; waveFlag(whiteFlag.userData.flag, whiteFlag.userData.base, t, 0.1); }
    C.pose(p); C.setFace(face);
    // crew
    pirates.forEach((ch, i) => { const x = PX[i]; ch.hands.forEach((h) => h.rotation.set(0, 0, 0)); bandages[i].visible = t > T.HIT2 + 0.3;
      const hit = T.HIT2 + i * 0.07; const fallA = t > hit ? easeOutBack(seg(t, hit, hit + 0.45), 1.3) * 1.42 : 0;
      const getUp = (i === 1 || i === 3 || i === 0) ? smooth(seg(t, 32.6 + i * 0.15, 33.3 + i * 0.15)) : 0;
      let a = fallA * (1 - getUp);
      // fire fight: pirates 1 and 3 with buckets (turn to the flames)
      const fight = t > T.FIGHT - 0.3 && t < T.WEAK + 0.5 && (i === 1 || i === 3); buckets[i === 1 ? 0 : 1].visible = fight || (t > T.HIT3 && t < T.WEAK + 0.5 && (i === 1 || i === 3));
      const fk = fight ? smooth(seg(t, T.FIGHT - 0.3, T.FIGHT + 0.2)) * (1 - smooth(seg(t, T.WEAK, T.WEAK + 0.5))) : 0;
      const pos = DOUSE[i] ? [lerp(x, DOUSE[i].at[0], fk), lerp(PZ, DOUSE[i].at[1], fk)] : [x, PZ];
      const yaw = DOUSE[i] ? Math.PI + fk * (Math.atan2(FL[DOUSE[i].fl][0] - pos[0], FL[DOUSE[i].fl][1] - pos[1]) - Math.PI) : Math.PI;
      const lying = a > 0.05; ch.group.position.set(pos[0], EY + 0.045 + Math.sin(a) * 0.16, pos[1] + (lying ? 0.05 : 0)); ch.group.rotation.set(-a, yaw, 0, 'YXZ');
      let p2 = { ...STAND }; let f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (t < T.HIT2) { const sh = Math.sin(t * 11 + i) * 0.3; const jeer = (t > 0.8 && t < 4.3) || (t > 23.4 && t < 26.5) ? 1 : 0; p2 = { ...p2, armR: [jeer ? 2.5 + sh * 0.3 : 0.2, 0.25, 0], elbowR: jeer ? 0.6 : 0.3, armL: [0.2, 0.3, 0], elbowL: 0.3 }; f = { eyes: 'open', mouth: jeer ? 'open' : 'grin', brow: 'angry' }; if (t > 23.4) f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      else if (a > 0.3) { p2 = { ...p2, armR: [2.2, 0.6, 0], elbowR: 0.3, armL: [2.0, 0.7, 0], elbowL: 0.3, legR: [0.4, 0.1], kneeR: 0.5, head: [-0.3, 0, 0.2] }; f = { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' }; }
      else if (fight) { const k = ((t - T.FIGHT + i * 0.4) % 1.3) / 1.3; const sw = Math.sin(k * Math.PI * 2); p2 = { ...p2, armR: [1.0 + sw * 0.9, 0.15, 0], elbowR: 0.3, armL: [1.0 + sw * 0.9, 0.1, 0], elbowL: 0.4, spine: [0.15, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; }
      else if (t > T.WEAK) { p2 = { ...p2, spine: [0.25, 0, 0], head: [0.3, 0, 0.15], armR: [0.0, 0.1, 0], armL: [0.0, 0.1, 0] }; f = { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' }; }
      else { p2 = { ...p2, armR: [0.3, 0.3, 0], elbowR: 1.5, head: [0.1, 0, 0.15] }; f = { eyes: 'half', mouth: 'frown', brow: 'angry' }; }
      ch.pose(p2); ch.setFace(f); });
  }

  return {
    render(t) {
      const ts = DBT ?? t; np = 0; nf = 0; for (const p of puffs) p.visible = false; for (const f of flashes) f.visible = false; flashLight.intensity = 0; fireLight.intensity = 0;
      for (const b of balls) b.visible = false; flyChain.visible = false; flyBag.visible = false; pellets.visible = false; flyHot.visible = false; flyBall.visible = false; deckBall.visible = false;
      for (const w of waterBlobs) w.visible = false;
      const D = Dof(ts);
      // ---- ships ----
      shipPose(hero, 0, 0, 0, ts, 0);
      const sinkK = smooth(seg(ts, T.HIT4 + 0.3, 51)); const listK = smooth(seg(ts, T.HIT4 + 0.2, 50));
      shipPose(enemy, 0, -D, Math.PI, ts, 1.7, { dy: -1.4 * sinkK, roll: -0.12 * listK });
      shipU.value[1].set(0, -D, 13.2, 4.4);
      waterU.wake.value.set(1, ts < T.HIT1 ? 1 : 1 - smooth(seg(ts, T.HIT1, T.STOPE + 1)));
      // pirate gun ports: lids open, barrels run out (hook); they stay out (port side)
      ES.portLids.forEach((l, i) => { const s = l.userData.s; const k = s < 0 ? easeOutBack(seg(ts, T.LIDS + (i % 12) * 0.045, T.LIDS + 0.25 + (i % 12) * 0.045), 2) : 1; l.rotation.x = -s * 1.45 * k; });
      ES.barrels.forEach((b, i) => { const s = b.userData.s; const k = s < 0 ? smooth(seg(ts, 0.75 + (i % 12) * 0.03, 1.2 + (i % 12) * 0.03)) : 1; b.position.z = s * -0.9 + s * 0.55 * k - s * 0.55;
        const droop = ts > T.WEAK ? smooth(seg(ts, T.WEAK + (i % 6) * 0.1, T.WEAK + 0.6 + (i % 6) * 0.1)) * 0.25 : 0; b.rotation.x = droop * (i % 2 ? 1 : 0.6); });
      // topmast falls into the sea, sails torn
      { const u = ts - T.HIT1; if (u > 0) { const fall = Math.min(u, 2.4); topPivot.rotation.x = 0.9 * fall * fall + 0.2 * fall; topPivot.position.set(0, BRK - 4.9 * Math.max(0, fall - 0.25) ** 2, Math.max(0, fall - 0.15) * 3.2); topPivot.visible = u < 2.6; }
        else { topPivot.rotation.set(0, 0, 0); topPivot.position.set(0, BRK, 0); topPivot.visible = true; }
        EM.splinters.visible = u > 0; mainRig.forEach((r) => (r.visible = u <= 0));
        const torn = ts > T.SAILS - 0.08; for (const s of ES.sails) { if (s.parent.parent === topPivot) continue; s.material = torn ? ES.sailTorn : ES.sailM; } }
      if (ES.flag) waveFlag(ES.flag, ES.flagBase, ts, 0.12); if (HS.flag) waveFlag(HS.flag, HS.flagBase, ts + 1, 0.1);
      // ---- characters ----
      heroState(ts); gunnerState(ts); pirateState(ts);
      // ---- rack items pop in ----
      rackItems.forEach((o, i) => { const k = easeOutBack(seg(ts, [T.A1, T.A2, T.A3, T.A4][i], [T.A1, T.A2, T.A3, T.A4][i] + 0.3), 2.2); const vis = ts > T.USED - 1 && ts < 15.6 ? k : 1; o.scale.setScalar(Math.max(0.001, vis * (i === 1 ? 0.8 : 1))); o.position.y = (i === 1 ? 0.62 : i === 0 ? 0.55 : 0.56) + 0 * (ts > T.USED && ts < 15.4 ? Math.sin(ts * 3 + i) * 0.015 : 0); });
      sHot.userData.mat.emissiveIntensity = 1.0 + 0.3 * Math.sin(ts * 5); hotIn.forEach((b, i) => { b.visible = !(i === 0 && ts > T.LOAD3 + 1.0); b.userData.mat.emissiveIntensity = 1.0 + 0.3 * Math.sin(ts * 4 + i); });

      // ======== shots ========
      // hook broadside: 12 pirate guns fire; balls land around the hero ship; one rolls on the deck
      const portBarrels = ES.barrels.filter((b) => b.userData.s < 0);
      const LAND = [[-5.5, 0, -6.5], [3.5, 0, -5.8], [8.5, 0, -3.5], [-9.5, 0, 2.5], [0.5, 0, 6.5], [10.5, 0, 3.0]];
      if (ts > T.BROAD - 0.05 && ts < 4.2) {
        portBarrels.forEach((b, i) => { const ft = T.BROAD + (i % 6) * 0.035 + (i >= 6 ? 0.06 : 0); const m = muzzleWorld(b); const dir = V3(0, 0, 1);
          if (ts > ft && ts < ft + 0.22) { flash(m, 1 - seg(ts, ft, ft + 0.22), 2.4); flashLight.position.copy(m); flashLight.intensity = 30; }
          gunSmoke(m, dir, ts, ft, 6, 1.4); });
        for (let i = 0; i < 6; i++) { const ft = T.BROAD + i * 0.06; const tl = T.SPLASH + i * 0.07; const u = seg(ts, ft, tl); if (ts > ft && ts < tl) { const a = muzzleWorld(portBarrels[i * 2]); const b = V3(...LAND[i]); balls[i].visible = true; balls[i].position.copy(projAt(a, b, u, 3.0)); } }
        // deck ball
        { const ft = T.BROAD + 0.1, tl = T.DECK; if (ts > ft && ts < tl) { const a = muzzleWorld(portBarrels[5]); const b = W2(hero, 2.4, DY + 0.12, -0.6); balls[6].visible = true; balls[6].position.copy(projAt(a, b, seg(ts, ft, tl), 3.2)); } }
      }
      for (let i = 0; i < 6; i++) { const s = splashes[i]; const tl = T.SPLASH + i * 0.07; s.position.set(LAND[i][0], waveH(LAND[i][0], LAND[i][2], ts), LAND[i][2]); s.userData.update(ts - tl); }
      if (ts >= T.DECK && ts < 7.7) { deckBall.visible = true; const u = seg(ts, T.DECK, T.STOP); const k = easeOut(u); const x = lerp(2.4, 0.78, k), z = lerp(-0.6, -1.05, k); const hop = Math.abs(Math.sin(u * Math.PI * 2)) * 0.25 * (1 - u); deckBall.position.set(x, DY + 0.12 + hop, z); deckBall.rotation.set(-k * 8, 0, k * 6); }
      // pirates fire a plain round ball (one gun), lands short
      { const b = portBarrels[3]; const ft = T.EFIRE; const tl = T.ESPL; const m = muzzleWorld(b);
        if (ts > ft && ts < ft + 0.22) { flash(m, 1 - seg(ts, ft, ft + 0.22), 2.4); flashLight.position.copy(m); flashLight.intensity = 30; }
        if (ts > ft - 0.05 && ts < ft + 3) gunSmoke(m, V3(0, 0, 1), ts, ft, 7, 1.4);
        if (ts > ft && ts < tl) { balls[7].visible = true; balls[7].position.copy(projAt(m, V3(-3.2, 0, -4.6), seg(ts, ft, tl), 2.6)); }
        const s = splashes[6]; s.position.set(-3.2, waveH(-3.2, -4.6, ts), -4.6); s.userData.update(ts - tl); }
      // hero fire (C1): flash + smoke for every shot
      const shotPath = (kind, ts2) => { // [a, b, t0, t1, arc]
        const fire = { chain: T.FIRE1, grape: T.FIRE2, hot: T.FIRE3, ball: T.FIRE4 }[kind]; const hit = { chain: T.HIT1, grape: T.HIT2, hot: T.HIT3, ball: T.HIT4 }[kind];
        const z0 = C1.position.z; C1.position.z = C1.userData.home; hero.updateMatrixWorld(true); const a = muzzleWorld(C1); C1.position.z = z0; hero.updateMatrixWorld(true);
        let b; enemy.updateMatrixWorld(true);
        if (kind === 'chain') b = W2(EM.g, 0, BRK + 0.2, 0); else if (kind === 'grape') b = W2(enemy, 2.0, EY + 1.4, -2.2); else if (kind === 'hot') b = W2(enemy, 2.6, EY + 0.3, 0.9); else b = W2(enemy, HOLE_L.x, HOLE_L.y, HOLE_L.z);
        return [a, b, fire, hit, kind === 'chain' ? 3.0 : kind === 'ball' ? 0.6 : 1.4]; };
      for (const kind of ['chain', 'grape', 'hot', 'ball']) { const [a, b, ft, tl, arc] = shotPath(kind, ts); hero.updateMatrixWorld(true); const m = muzzleWorld(C1); const dir = b.clone().sub(a).setY(0).normalize();
        if (ts > ft && ts < ft + 0.22) { flash(m, 1 - seg(ts, ft, ft + 0.22), 2.6); flashLight.position.copy(m); flashLight.intensity = 35; }
        gunSmoke(m.clone(), dir, ts, ft, 7, 1.3);
        if (ts > ft && ts < tl) { const u = seg(ts, ft, tl); const p = projAt(a, b, u, arc);
          if (kind === 'chain') { flyChain.visible = true; flyChain.position.copy(p); flyChain.userData.setGap(lerp(0.3, 1.2, smooth(seg(u, 0, 0.15))), 0.0); flyChain.rotation.set(0, Math.atan2(dir.x, dir.z), ts * 16); }
          if (kind === 'grape') { if (u < 0.12) { flyBag.visible = true; flyBag.position.copy(p); flyBag.rotation.set(ts * 10, 0, 0); } else { pellets.visible = true; const m4 = new THREE.Matrix4(); for (let i = 0; i < 40; i++) { const sp = V3((hash(i) - 0.5) * 6, (hash(i * 3.1) - 0.3) * 2.5, (hash(i * 7.3) - 0.5) * 2.0); const q = projAt(a, b.clone().add(sp), u, arc); m4.makeTranslation(q.x, q.y, q.z); pellets.setMatrixAt(i, m4); } pellets.instanceMatrix.needsUpdate = true; if (u < 0.2) flash(p, 1 - seg(u, 0.12, 0.2), 1.6); } }
          if (kind === 'hot') { flyHot.visible = true; flyHot.position.copy(p); for (let i = 0; i < 6; i++) { const q = projAt(a, b, Math.max(0, u - 0.025 * (i + 1)), arc); puff(q, 0.35 + i * 0.12, 0.6 - i * 0.08, 0x8a8078); } flyHot.userData.mat.emissiveIntensity = 1.6; }
          if (kind === 'ball') { flyBall.visible = true; flyBall.position.copy(p); }
        } }
      // impact effects
      if (ts > T.HIT1 && ts < T.HIT1 + 0.6) { const p = W2(EM.g, 0, BRK, 0); for (let i = 0; i < 8; i++) { const k = seg(ts, T.HIT1, T.HIT1 + 0.6); const a = i / 8 * Math.PI * 2; puff(p.clone().add(V3(Math.cos(a) * k * 1.5, Math.sin(a) * k * 1.2, 0)), 0.5 + k, 0.8 * (1 - k), 0xd8c0a0); } }
      { const s = splashes[7]; const tl = T.HIT1 + 1.75; const p = W2(enemy, 0, 0, 7.5); s.position.set(p.x, 0, p.z); s.userData.update(ts - tl); }
      // fire on the pirate ship
      const fireK = ts > T.HIT3 ? smooth(seg(ts, T.HIT3, T.HIT3 + 1.2)) * (1 - 0.65 * smooth(seg(ts, 39.6, 41.5))) : 0;
      flameMat.uniforms.time.value = ts;
      flames.forEach((f, i) => { const k = fireK * clamp((ts - T.HIT3) * 1.5 - (i % 7) * 0.25, 0, 1) * f.userData.k * (sinkK > 0.5 ? 1 - smooth(seg(sinkK, 0.5, 0.9)) : 1); f.visible = k > 0.02; f.scale.setScalar(Math.max(0.01, k * (1 + 0.08 * Math.sin(ts * 9 + i)))); });
      sailFlames.forEach((f, i) => { const k = ts > T.HIT3 + 0.6 ? smooth(seg(ts, T.HIT3 + 0.6 + i * 0.3, T.HIT3 + 1.4 + i * 0.3)) * (1 - smooth(seg(ts, 40.0, 41.5))) : 0; f.visible = k > 0.02; f.scale.setScalar(Math.max(0.01, k)); });
      scorch.forEach((d, i) => (d.visible = ts > T.HIT3 + 0.3 + (i % 7) * 0.15));
      if (fireK > 0) { const c = W2(enemy, 1.5, EY + 1.5, 0.5); fireLight.position.copy(c); fireLight.intensity = 26 * fireK;
        for (let i = 0; i < 16; i++) { const u = ((ts * 0.35 + i / 16) % 1); const f = FL[i % FL.length]; const p = W2(enemy, f[0] + Math.sin(i) * 0.3, EY + 1.6 + u * 7, f[1]); p.x += u * 2.5; puff(p, 1.2 + u * 3.5, 0.7 * Math.sin(u * Math.PI) * fireK, i % 3 ? 0x5a5250 : 0x8a7e78); } }
      if (ts > T.HIT3 - 0.02 && ts < T.HIT3 + 0.3) { const p = W2(enemy, 2.6, EY + 0.3, 0.9); flash(p, 1 - seg(ts, T.HIT3, T.HIT3 + 0.3), 3.0); }
      // buckets: water blobs fly from the buckets to the flames
      if (ts > T.FIGHT && ts < T.WEAK + 0.5) { let n = 0; [1, 3].forEach((pi, j) => { const ch = pirates[pi]; const k = ((ts - T.FIGHT + pi * 0.4) % 1.3) / 1.3; const kk = (k + 0.92) % 1; if (kk < 0.5) { const u = seg(kk, 0, 0.5); const dz = DOUSE[pi]; const fl0 = FL[dz.fl]; const dx = fl0[0] - dz.at[0], dzz = fl0[1] - dz.at[1], dl = Math.hypot(dx, dzz); const a = W2(enemy, dz.at[0] + dx / dl * 0.45, EY + 1.2, dz.at[1] + dzz / dl * 0.45); const tgt = W2(enemy, fl0[0], EY + 0.25, fl0[1]); for (let i = 0; i < 10; i++) { const w = waterBlobs[n++]; if (!w) break; w.visible = true; const uu = clamp(u - i * 0.03); const q = projAt(a, tgt, uu, 1.2); q.add(V3(Math.sin(i * 2.3) * 0.15 * uu, 0, Math.cos(i * 1.7) * 0.15 * uu)); w.position.copy(q); w.scale.setScalar(0.09 + 0.05 * Math.sin(i)); } }
        if (k > 0.9) { const tgt = W2(enemy, FL[j * 2 + 1][0], EY + 0.5, FL[j * 2 + 1][1]); for (let i = 0; i < 4; i++) puff(tgt.clone().add(V3(Math.sin(i) * 0.4, (k - 0.9) * 8 + i * 0.2, Math.cos(i) * 0.4)), 0.6 + (k - 0.9) * 6, 0.8, 0xffffff); } }); }
      // waterline hit (cutaway)
      const cut = cutOn(ts) && !DBG; waterU.cutZ.value = cut ? -D + 4.4 + 1.0 : 1e5; UW.visible = cut;
      hole.visible = ts > T.HIT4;
      if (cut) { const cz = -D + 4.4 + 1.0; curtain.position.set(0, 0, cz); surfLine.position.set(0, 0, cz + 0.01); curtainM.uniforms.time.value = ts;
        const pa = curtainGeo.attributes.position; for (let i = 0; i < pa.count; i++) { const x = cBase[i * 3], y = cBase[i * 3 + 1]; pa.setXYZ(i, x, y > -0.5 ? waveH(x, cz, ts) : y, 0); } pa.needsUpdate = true;
        const ps = surfLine.geometry.attributes.position; for (let i = 0; i < ps.count; i++) { const x = sBase[i * 3], y = sBase[i * 3 + 1]; ps.setXYZ(i, x, waveH(x, cz, ts) + y, 0); } ps.needsUpdate = true;
        // bubbles + inflow
        const hp = W2(enemy, HOLE_L.x, HOLE_L.y, HOLE_L.z - 0.05); const m4 = new THREE.Matrix4();
        for (let i = 0; i < 70; i++) { const u = ((ts * 0.6 + hash(i)) % 1); const on = ts > T.HIT4; const p = on ? hp.clone().add(V3((hash(i * 3) - 0.5) * 1.2 + Math.sin(ts * 3 + i) * 0.1, u * 4.5 * (0.5 + hash(i * 5) * 0.5) - 0.2, (hash(i * 7) - 0.2) * 1.4)) : V3(0, -100, 0); const s = on ? (0.03 + hash(i * 11) * 0.06) * (p.y < waveH(p.x, p.z, ts) ? 1 : 0.0001) : 0.0001; m4.makeScale(s, s, s).setPosition(p); bubbles.setMatrixAt(i, m4); }
        bubbles.instanceMatrix.needsUpdate = true;
        jet.children.forEach((s, i) => { const u = ((ts * 1.6 + i / 26) % 1); const on = ts > T.HIT4 + 0.05; s.visible = on; if (!on) return; const p = hp.clone().add(V3((1 - u) * 0.0 + Math.sin(i * 2.1) * 0.12 * (1 - u), Math.cos(i * 1.3) * 0.1 * (1 - u), (1 - u) * 1.6)); s.position.copy(p); s.scale.setScalar(0.08 + 0.1 * (1 - u)); });
        if (ts > T.HIT4 - 0.4 && ts < T.HIT4) { const k = seg(ts, T.HIT4 - 0.4, T.HIT4); for (let i = 0; i < 8; i++) puff(flyBall.position.clone().add(V3(Math.sin(i) * 0.1, 0, (i + 1) * 0.25)), 0.12 + i * 0.03, 0.8, 0xe8fbff); } }
      if (ts > T.HIT4 && ts < T.HIT4 + 0.35) { const p = W2(enemy, HOLE_L.x, HOLE_L.y, HOLE_L.z - 0.2); for (let i = 0; i < 10; i++) { const k = seg(ts, T.HIT4, T.HIT4 + 0.35); const a = i / 10 * Math.PI * 2; puff(p.clone().add(V3(Math.cos(a) * k * 0.9, Math.sin(a) * k * 0.9, -k * 0.6)), 0.15 + k * 0.4, 0.9 * (1 - k), 0xd8b880); } }
      // splash when the ball enters the water
      { const s = splashes[8]; const [a, b, ft, tl, arc] = shotPath('ball', ts); const ue = 0.86; const pe = projAt(a, b, ue, arc); s.position.set(pe.x, 0, pe.z); s.scale.setScalar(cut > 0.01 ? 0.4 : 1); s.userData.update(ts - lerp(ft, tl, ue)); }

      // ---- camera ----
      const R = {
        HEAD: () => W2(heroC.head, 0, 0.28, 0).toArray(),
        TEL0: () => W2(heroC.head, -0.1, 0.33, 1.2).toArray(), TEL1: () => W2(heroC.head, -0.12, 0.35, 1.3).toArray(),
        TELT0: () => W2(enemy, 1.5, 3.8, -3.0).toArray(), TELT1: () => W2(enemy, 0.5, 2.6, -3.2).toArray(), TELT2: () => W2(enemy, 0.5, 2.9, -3.2).toArray(),
        GUNROW0: () => W2(enemy, 11.5, 2.3, -9.0).toArray(), GUNROW1: () => W2(enemy, 10.5, 2.2, -8.4).toArray(), GUNROWT: () => W2(enemy, -2.0, 1.9, -4.0).toArray(),
        EPORT0: () => W2(enemy, 9.5, 3.2, -7.6).toArray(), EPORT1: () => W2(enemy, 8.8, 3.1, -7.3).toArray(), EPORTT: () => W2(enemy, 1.5, 1.5, -4.6).toArray(),
        EBALLC: (ct) => { const b = portBarrels[3]; const m = muzzleWorld(b); const p = projAt(m, V3(-3.2, 0, -4.6), seg(ct, T.EFIRE, T.ESPL), 2.6); return p.add(V3(2.6, 1.0, -3.4)).toArray(); },
        EBALLT: (ct) => { const b = portBarrels[3]; const m = muzzleWorld(b); return projAt(m, V3(-3.2, 0, -4.6), seg(ct, T.EFIRE, T.ESPL), 2.6).toArray(); },
        SHOTC: (ct) => { const kind = ct < 30 ? 'chain' : 'hot'; const [a, b, ft, tl, arc] = shotPath(kind, ct); const u = seg(ct, ft, tl); const p = projAt(a, b, u, arc); const d = b.clone().sub(a).normalize(); return p.clone().addScaledVector(d, -3.4).add(V3(1.6, 1.1, 0)).toArray(); },
        SHOTT: (ct) => { const kind = ct < 30 ? 'chain' : 'hot'; const [a, b, ft, tl, arc] = shotPath(kind, ct); const u = seg(ct, ft, tl); return projAt(a, b, Math.min(1, u + 0.04), arc).toArray(); },
        LOADC: () => W2(hero, 1.0, DY + 1.85, -0.9).toArray(), LOADC2: () => W2(hero, 1.25, DY + 2.15, -0.25).toArray(), LOADT: () => W2(hero, 2.85, DY + 0.75, -2.35).toArray(),
        CAPC: () => W2(capE.head, 0.6, 0.35, 2.6).toArray(), CAPC2: () => W2(capE.head, 0.4, 0.3, 2.3).toArray(), CAPT: () => W2(capE.head, 0, 0.25, 0).toArray(),
      };
      const camAt = makeCam(R);
      const [cp1, ct1, fov] = camAt(ts); const [cp0, ct0, fov0] = camAt(Math.max(0, ts - 1 / 30));
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (ts < T.OUT) { cam.position.x += Math.sin(ts * 2.3) * 0.03; cam.position.y += Math.sin(ts * 3.1) * 0.025; }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      if (QS.get('log')) console.warn('cam', ts.toFixed(2), cam.position.toArray().map((v) => v.toFixed(2)).join(','), 'tgt', ct1.map((v) => v.toFixed(2)).join(','), 'enemy', enemy.position.toArray().map((v) => v.toFixed(2)).join(','));
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      waterU.camPos.value.copy(cam.position); waterU.time.value = ts;
      const shake = [[T.BROAD, 0.05], [T.SPLASH, 0.06], [T.DECK, 0.05], [T.FIRE1, 0.03], [T.HIT1, 0.04], [T.FIRE2, 0.03], [T.FIRE3, 0.03], [T.HIT3, 0.04], [T.FIRE4, 0.03], [T.HIT4, 0.04]].reduce((s, [t0, a]) => s + (ts > t0 && ts < t0 + 0.5 ? wobble(ts, t0, 9, 7) * a : 0), 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.4; cam.updateMatrixWorld(); }
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); { const L = vel.length(); if (L < 0.012) vel.set(0, 0); else vel.setLength(Math.min(0.07, (L - 0.012) * 1.2)); }
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 6 || isCutNear(ts)) vel.set(0, 0);
      blur.enabled = !DBG && vel.length() > 0.003 && isWhip(ts); blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      // sun shadow follows the camera target
      { const f = fp.clone(); f.y = 0; sun.target.position.copy(f); sun.position.copy(f).addScaledVector(SUN, 60); sun.target.updateMatrixWorld(); }
      // ---- grade ----
      grade.uniforms.time.value = t;
      grade.uniforms.flash.value = Math.min(0.2, [T.BROAD, T.FIRE1, T.FIRE2, T.FIRE3, T.FIRE4, T.HIT3].reduce((s, t0) => s + Math.max(0, 1 - Math.abs(ts - t0) / 0.08) * 0.18, 0));
      grade.uniforms.flashCol.value.set(1, 0.95, 0.85);
      grade.uniforms.fade.value = 0;
      composer.render();
      hud.draw(ts, cam, { heroC, gun1, capE, pirates, hero, enemy, rack, rackItems, RACKX, W2, D, C1, chainHand, loadAmmo, flyChain, flyBag, flyHot, flyBall, balls, deckBall, EM, BRK, HOLE_L, cut, DY, EY, ES, HS, topPivot, splashes });
    },
  };
}
