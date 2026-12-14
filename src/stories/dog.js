// «Спасение от собаки» — plasticine characters, 9:16, 30 fps. Times = voice-over times (audio/dog_voice.mp3).
// World: a village road along x (lane z = BZ), the yard with the doghouse behind the fence on the far side (z < -3).
// Hook (0 – 8.25): the WRONG way — chase, panic, speed-up, the front wheel hits a rock, the rider flies, the dog bites.
// Freeze, VHS-rewind (8.72 – 10.2) back to the chase and the RIGHT way: stop, face the dog, bike as a shield.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import * as TX from '../tex.js';
import { DogHUD } from './dog_hud.js';
import { makeTree, makeHouse, makeFence } from './bus_models.js';
import { makeBush } from './well_models.js';
import { puffTex, makePole } from './train_models.js';
import { V3, sm, metal, box, cyl, shadowAll, BIKE, makeBike, makeHelmet, makeDog, makeDoghouse, makeBall, makeRock } from './dog_models.js';

export const DURATION = 38.6;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = QS.has('st') ? +QS.get('st') : null;

// ---------- key times (voice) ----------
const T_PANIC = 2.84, T_FAST = 4.46, T_NO = 5.12, T_HIT = 6.7, T_FALL = 6.96, T_BITE = 7.78, T_FREEZE = 8.25, T_REW0 = 8.72, T_REW1 = 10.2;
const T_STEP1 = 10.4, T_BRAKE = 10.96, T_STOP = 12.3, T_INST = 12.72, T_POV = 13.6, T_BALL = 15.35, T_FASTOBJ = 16.24, T_STEP2 = 17.14, T_TURN = 17.76,
  T_FACE = 18.62, T_FIELD = 20.12, T_SHY = 21.46, T_STEP3 = 22.14, T_ROT = 23.44, T_ROT1 = 24.6, T_BETWEEN = 24.86, T_SUB = 26.36, T_ADV = 27.84,
  T_PUSH = 29.74, T_FLANK = 30.5, T_SNAP = 31.56, T_BORED = 32.2, T_YAWN = 32.5, T_LEAVE = 33.1, T_CONGR = 34.98, T_GO = 36.1;

// ---------- layout ----------
const BZ = 0.6;           // bike lane z
const BS = 0.92;          // bike scale
const HS = 0.8;           // hero scale
const R0 = 1.6;           // the rewind lands on this hook time
const V0 = 7;             // chase speed, m/s
const SEAT_TOP = 0.86;    // bike-local saddle top
// hook world time
const wsOf = (t) => (t < T_FREEZE ? t : t < T_REW0 ? T_FREEZE : lerp(T_FREEZE, R0, smoother(seg(t, T_REW0, T_REW1))));
const hx = (w) => (w <= T_FAST ? -10 + V0 * (w - R0) : -10 + V0 * (T_FAST - R0) + V0 * (w - T_FAST) + 0.6 * (w - T_FAST) ** 2);
const hv = (w) => (w <= T_FAST ? V0 : V0 + 1.2 * (w - T_FAST));
const X_ROCK = hx(T_HIT) + BIKE.front * BS + 0.2;
// good branch (t >= T_REW1)
const gx = (t) => { if (t < T_BRAKE) return -10 + V0 * (t - T_REW1); const u = Math.min(t, T_STOP) - T_BRAKE, D = T_STOP - T_BRAKE; return -10 + V0 * (T_BRAKE - T_REW1) + V0 * u - V0 * u * u / (2 * D); };
const gv = (t) => (t < T_BRAKE ? V0 : Math.max(0, V0 * (1 - (t - T_BRAKE) / (T_STOP - T_BRAKE))));
const DOGSTOP = V3(-2.3, 0, 1.0);
const LAND = V3(hx(T_HIT) + 2.6, 0.14, BZ); // hero lands prone here (feet at LAND.x, head toward +x)
const YARD = V3(-4.0, 0, -4.45);          // dog lies here in front of the doghouse

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.022 }, sat: { value: 1.12 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 }, pov: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs, pov; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      if (pov > 0.0) { float l2 = dot(c, vec3(0.299,0.587,0.114)); vec3 dv = vec3(l2 * 1.15, l2 * 0.55, l2 * 0.45) + vec3(0.12, 0.0, 0.0); vec2 q = vUv - 0.5; float r = length(q * vec2(0.85, 1.0)); dv *= smoothstep(0.62, 0.3, r) * 0.85 + 0.15; c = mix(c, dv, pov); }
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs * 0.08);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera keys: [t, pos, target, fov, ease, mode]  mode 'R' = relative to the bike; pos/target may be functions ----------
const REL_SIDE = [[-0.7, 1.25, 6.6], [-0.75, 0.62, 0]];
const CK = [
  // hook: right in the dog's face (camera between the dog and the bike, looking back)
  [0.0, [0.25, 0.5, 1.75], [-0.5, 0.62, 1.05], 50, null, 'R'],
  [0.85, [0.3, 0.58, 1.95], [-0.55, 0.6, 1.05], 50, null, 'R'],
  [1.25, REL_SIDE[0], REL_SIDE[1], 40, 'whip', 'R'],
  [2.7, [-0.55, 1.2, 6.2], [-0.7, 0.65, 0], 40, null, 'R'],
  // panic: in front of the rider's face
  [3.0, [2.35, 1.45, 1.6], [0.0, 1.05, 0.6], 40, 'whip', 'R'],
  [4.4, [2.15, 1.4, 1.45], [0.0, 1.0, 0.6], 42, null, 'R'],
  // speeding up: camera falls back to the side, low
  [4.75, [1.0, 0.75, 4.8], [-0.6, 0.6, 0.4], 44, 'whip', 'R'],
  [6.0, [1.6, 0.8, 4.6], [-0.2, 0.6, 0.4], 44, null, 'R'],
  // the rock: static camera ahead, the bike arrives
  [6.25, [X_ROCK + 2.6, 0.9, 3.9], [X_ROCK - 0.4, 0.5, 0.3], 44, 'whip'],
  [6.75, [X_ROCK + 2.5, 0.95, 3.8], [X_ROCK + 0.4, 0.6, 0.4], 44],
  [7.3, [LAND.x + 1.3, 2.4, 3.9], [LAND.x + 0.85, 0.3, 0.25], 46],
  [8.25, [LAND.x + 1.2, 2.2, 3.5], [LAND.x + 0.85, 0.3, 0.25], 44],
  // ---- good branch (camera time jumps here at T_REW1; first key matches the rewind target shot) ----
  [10.2, REL_SIDE[0], REL_SIDE[1], 40, null, 'R'],
  [10.9, [-0.2, 1.1, 5.6], [-0.8, 0.6, 0.3], 42, null, 'R'],
  [12.3, [0.6, 1.2, 5.0], [-1.0, 0.6, 0.5], 42],
  [12.75, [0.5, 1.2, 4.6], [-1.1, 0.6, 0.6], 42],
  // close on the dog's face
  [13.0, [-0.55, 0.8, 2.45], [-1.75, 0.58, 1.0], 38, 'whip'],
  [13.55, [-0.6, 0.78, 2.35], [-1.75, 0.58, 1.0], 38],
  // dog POV (red hunting vision), locked on the bike
  [13.8, 'POV', 'POVT', 74, 'whip'],
  [15.15, 'POV', 'POVT', 70],
  // the ball: wide
  [15.45, [-0.6, 2.6, 8.0], [-3.0, 0.3, 0.6], 46, 'whip'],
  [17.0, [-0.4, 2.5, 7.6], [-2.8, 0.3, 1.0], 46],
  // step 2: dismount + turn to face
  [17.35, [1.9, 1.5, 4.6], [-0.6, 0.85, 0.8], 42, 'whip'],
  [18.9, [1.7, 1.45, 4.2], [-0.7, 0.8, 0.9], 42],
  // over the shoulder: field of view
  [19.25, [2.3, 2.05, 2.75], [-2.0, 0.4, 0.95], 38, 'whip'],
  [21.0, [2.15, 2.0, 2.7], [-2.0, 0.4, 0.95], 37],
  // the dog is embarrassed
  [21.3, [-0.9, 1.1, 3.75], [-2.1, 0.5, 1.0], 40, 'whip'],
  [22.05, [-1.0, 1.05, 3.6], [-2.1, 0.48, 1.0], 40],
  // step 3: turning the bike (high 3/4)
  [22.4, [1.6, 3.1, 4.6], [-0.6, 0.45, 0.9], 42, 'whip'],
  [24.6, [1.3, 3.0, 4.6], [-0.7, 0.45, 1.0], 42],
  // dog | bike | you — side view
  [25.0, [-1.3, 1.45, 7.6], [-1.3, 0.62, 1.1], 46],
  [26.2, [-1.3, 1.4, 7.4], [-1.3, 0.62, 1.1], 46],
  // subscribe: macro on the collar tag
  [26.45, 'TAG', 'TAGT', 30, 'whip'],
  [27.3, 'TAG2', 'TAGT', 28],
  // the dog keeps coming: low side view
  [27.6, [-1.2, 1.4, 6.8], [-1.2, 0.65, 1.1], 46, 'whip'],
  [29.4, [-1.15, 1.35, 6.4], [-1.1, 0.65, 1.15], 46],
  [30.35, [-1.05, 1.35, 6.4], [-1.05, 0.65, 1.2], 46],
  // flank attempt: from the dog's side, 3/4
  [30.6, [-3.6, 1.25, 4.2], [-0.9, 0.55, 1.3], 44, 'whip'],
  [32.0, [-3.5, 1.3, 4.0], [-0.9, 0.55, 1.3], 44],
  // bored, walks home
  [32.3, [0.9, 2.0, 6.4], [-2.2, 0.5, 0.6], 44, 'whip'],
  [34.9, [0.3, 2.3, 6.2], [-3.4, 0.4, -2.6], 46],
  // congratulations: remount and ride off
  [35.25, [2.4, 1.6, 5.0], [-0.1, 0.8, 0.8], 44, 'whip'],
  [36.2, [2.6, 1.6, 5.2], [0.3, 0.8, 0.7], 44],
  [37.2, [-1.2, 1.5, 5.2], [0.4, 0.8, 0.6], 44, null, 'R'],
  [38.6, [-0.4, 1.7, 5.8], [0.7, 0.8, 0.6], 44, null, 'R'],
];
function makeCam(resolve) {
  return (ct, t) => {
    const get = (k) => { const ref = k[5] === 'R' ? resolve.ref(t) : null; const ev = (v) => (typeof v === 'string' ? resolve[v](t) : v);
      const p = ev(k[1]), q = ev(k[2]); return ref ? [p.map((v, j) => v + ref[j]), q.map((v, j) => v + ref[j])] : [p, q]; };
    for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
      if (ct <= b[0]) { const u = clamp((ct - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
        const [pa, ta] = get(a), [pb, tb] = get(b); return [pa.map((v, j) => lerp(v, pb[j], k)), ta.map((v, j) => lerp(v, tb[j], k)), lerp(a[3], b[3], k)]; } }
    const [p, q] = get(CK[CK.length - 1]); return [p, q, CK[CK.length - 1][3]];
  };
}
const camTime = (t) => (t < T_FREEZE ? t : t < T_REW1 ? (t < T_REW0 ? T_FREEZE : wsOf(t)) : t);

// polyline helpers
const pathLen = (P) => { let L = 0; for (let i = 1; i < P.length; i++) L += P[i].distanceTo(P[i - 1]); return L; };
const pathAt = (P, d) => { for (let i = 1; i < P.length; i++) { const l = P[i].distanceTo(P[i - 1]); if (d <= l || i === P.length - 1) { const u = clamp(d / l); return { p: P[i - 1].clone().lerp(P[i], u), dir: P[i].clone().sub(P[i - 1]).normalize() }; } d -= l; } return { p: P[P.length - 1].clone(), dir: V3(0, 0, 1) }; };
const yawTo = (dir) => Math.atan2(dir.x, dir.z);
const angLerp = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };
const lookYaw = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

// ---------- two-bone IK (world target + pole). bend +1: elbow (forearm bends to local +z), -1: knee ----------
const _m4 = new THREE.Matrix4(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
function ik2(upper, lower, l1, l2, target, pole, bend) {
  const par = upper.parent; par.updateMatrixWorld(true); const inv = _m4.copy(par.matrixWorld).invert();
  const T = target.clone().applyMatrix4(inv), P = pole.clone().applyMatrix4(inv), O = upper.position.clone();
  const dv = T.sub(O); let d = dv.length(); const n = dv.normalize(); d = clamp(d, Math.abs(l1 - l2) + 0.02, l1 + l2 - 0.003);
  const pp = P.sub(O); pp.sub(n.clone().multiplyScalar(pp.dot(n))); if (pp.lengthSq() < 1e-8) pp.set(0, 0, 1); pp.normalize();
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const u = n.clone().multiplyScalar(Math.cos(a)).add(pp.clone().multiplyScalar(Math.sin(a)));
  const E = u.clone().multiplyScalar(l1); const f = n.clone().multiplyScalar(d).sub(E).normalize();
  const Y = u.clone().negate(); const Z = f.clone().sub(u.clone().multiplyScalar(f.dot(u))); if (Z.lengthSq() < 1e-8) Z.copy(pp).negate(); Z.normalize(); if (bend < 0) Z.negate();
  const X = new THREE.Vector3().crossVectors(Y, Z);
  upper.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  const ang = Math.acos(clamp(f.dot(u), -1, 1)); lower.rotation.set(bend > 0 ? -ang : ang, 0, 0);
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xd6e6ee, 60, 420);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.06, 3000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3f8fe0) }, hor: { value: new THREE.Color(0xdcebf4) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.55); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), skyMat));
  scene.add(new THREE.HemisphereLight(0xe6f0ff, 0x6a7040, 1.15));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.6); sun.position.set(-8, 18, 14); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); fill.position.set(8, 4, 20); scene.add(fill);

  // ---------- ground, road ----------
  const tGrass = TX.grass(8); tGrass.map.wrapS = tGrass.map.wrapT = THREE.RepeatWrapping;
  tGrass.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const grassM = new THREE.MeshStandardMaterial({ map: tGrass.map, roughness: 0.92 });
  { const g = new THREE.PlaneGeometry(2400, 2400); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3); const m = new THREE.Mesh(g, grassM); m.position.y = -0.05; m.receiveShadow = true; scene.add(m); }
  const aspT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#5a5c62'; c.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 5000; i++) { const v = 62 + r() * 60; c.fillStyle = `rgba(${v},${v},${v + 4},0.5)`; c.fillRect(r() * w, r() * h, 2, 2); } for (let i = 0; i < 12; i++) { c.strokeStyle = 'rgba(30,30,34,0.45)'; c.lineWidth = 2; c.beginPath(); let x = r() * w, y = r() * h; c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; c.lineTo(x, y); } c.stroke(); } }, [1, 1]);
  aspT.wrapS = aspT.wrapT = THREE.RepeatWrapping; aspT.anisotropy = renderer.capabilities.getMaxAnisotropy();
  // road layers: separated in height + polygonOffset so the grass never shows through (no z-fighting at a distance)
  const offM = (m, k) => Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -4 * k });
  { const g = new THREE.PlaneGeometry(600, 4.4); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 4, p.getZ(i) / 4); const m = new THREE.Mesh(g, offM(new THREE.MeshStandardMaterial({ map: aspT, roughness: 0.95 }), 2)); m.position.set(0, 0.0, 0); m.receiveShadow = true; scene.add(m); }
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(600, 0.6), offM(new THREE.MeshStandardMaterial({ color: 0xa89a84, roughness: 1 }), 1)); m.rotation.x = -Math.PI / 2; m.position.set(0, -0.025, s * 2.45); m.receiveShadow = true; scene.add(m); }
  { const wm = offM(sm(0xf4f2e8, { roughness: 0.7 }), 3); for (let x = -200; x < 200; x += 4.5) { const d = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.12), wm); d.rotation.x = -Math.PI / 2; d.position.set(x, 0.02, -0.1); d.receiveShadow = true; scene.add(d); } }
  // skid mark (grows while braking)
  const skid = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.05), offM(new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 1, transparent: true, opacity: 0.8 }), 4)); skid.rotation.x = -Math.PI / 2; skid.position.y = 0.035; skid.visible = false; scene.add(skid);

  // ---------- village: fences, yard with the doghouse, houses, trees, poles ----------
  scene.add(makeFence(-60, -3.0, -4.75, -3.0, 1.15, 0x8a5a32)); scene.add(makeFence(-3.25, -3.0, 60, -3.0, 1.15, 0x8a5a32));
  for (const x of [-4.75, -3.25]) { cyl(scene, 0.07, 0.07, 1.5, sm(0x6a4024), x, 0.75, -3.0, 10).castShadow = true; }
  const gate = new THREE.Group(); gate.position.set(-3.25, 0, -3.0); scene.add(gate); { const gm = sm(0x8a5a32, { roughness: 0.7 }); for (let i = 0; i < 7; i++) box(gate, 0.11, 1.1, 0.03, gm, -0.12 - i * 0.18, 0.6, 0); for (const y of [0.3, 0.9]) box(gate, 1.3, 0.08, 0.04, gm, -0.65, y, -0.03); shadowAll(gate); } gate.rotation.y = -1.9;
  scene.add(makeFence(-20, -3.0, -20, -14, 1.15, 0x8a5a32)); scene.add(makeFence(12, -3.0, 12, -14, 1.15, 0x8a5a32));
  const doghouse = makeDoghouse(); doghouse.position.set(-4.0, 0, -5.6); scene.add(doghouse);
  { const r = rng(5); const cols = ['#f2e2c2', '#e8d0a8', '#d8e8f0', '#f0d8d0', '#e0ecd4']; const roofs = [0x8a3a2a, 0x3a5a8a, 0x5a4a3a];
    const h0 = makeHouse(7, 5, '#f0e0c0', 0x8a3a2a, 3); h0.position.set(-3.0, 0, -10.5); scene.add(h0);
    for (let i = 0; i < 9; i++) { const x = -60 + i * 13 + r() * 3; if (Math.abs(x + 3) < 8) continue; const h = makeHouse(5.5 + r() * 2, 4.5, cols[i % 5], roofs[i % 3], 10 + i); h.position.set(x, 0, -10.5 - r() * 3); h.rotation.y = (r() - 0.5) * 0.15; scene.add(h); }
    for (let i = 0; i < 9; i++) { const x = -50 + i * 13 + r() * 4; const h = makeHouse(5.5 + r() * 2, 4.5, cols[(i + 2) % 5], roofs[(i + 1) % 3], 30 + i); h.position.set(x, 0, 13 + r() * 3); h.rotation.y = Math.PI + (r() - 0.5) * 0.15; scene.add(h); }
    scene.add(makeFence(-60, 7.5, 60, 7.5, 1.0, 0xe8e0cc)); }
  for (let x = -60; x < 70; x += 26) { const p = makePole(); p.position.set(x + 7, 0, -2.75); p.scale.setScalar(0.8); scene.add(p); }
  { const r = rng(11); const spots = [];
    for (let i = 0; i < 26; i++) { const x = -60 + i * 5 + r() * 3; const far = i % 2; const z = far ? -7.2 - r() * 2 : 9.5 + r() * 3; if (far && Math.abs(x + 3.5) < 4) continue; spots.push([x, z, 4.5 + r() * 3, 40 + i]); }
    for (const [x, z, h, s] of spots) { const tr = makeTree(h, s, [0x3f7a2e, 0x4f8a3a, 0x5a9a3a][s % 3]); tr.position.set(x, 0, z); scene.add(tr); }
    for (let i = 0; i < 30; i++) { const x = -40 + r() * 80, z = i % 2 ? -3.6 - r() * 0.6 : 8.0 + r() * 1.5; if (Math.abs(x + 4) < 2.2 && z < 0) continue; if (Math.abs(x) < 2.5 && z > 0 && z < 4.5) continue; const b = makeBush(60 + i, 0.6 + r() * 0.5); b.position.set(x, 0, z); scene.add(b); } }
  { const r = rng(9); const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false }); for (let i = 0; i < 14; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(6 + r() * 6, 2), cm); bl.position.set(k * 7 - 18 + r() * 4, r() * 4, r() * 5); bl.scale.y = 0.6; c.add(bl); } c.position.set(-300 + i * 50 + r() * 20, 70 + r() * 40, -420 - r() * 200); scene.add(c); } }
  // grass blades + flowers along the road
  const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
  { const N = 60000; const gr = new THREE.InstancedMesh(bladeG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }), N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(N); let n = 0; const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44];
    for (let i = 0; i < N * 3 && n < N; i++) { const x = -30 + r() * 72, z = -6 + r() * 14; if (Math.abs(z) < 2.8) continue; if (z < -2.85 && z > -3.15) continue;
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, -0.01, z), q, V3(1, 0.12 + r() * 0.18, 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; }
    gr.count = n; gr.receiveShadow = true; scene.add(gr); }
  { const r = rng(5); const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 700); const m4 = new THREE.Matrix4(), col = new THREE.Color(); let nf = 0; const fc = [0xffffff, 0xffe066, 0xc77dff, 0xff6b6b, 0x74c0fc];
    for (let i = 0; i < 700; i++) { const x = -30 + r() * 72, z = -6 + r() * 14; if (Math.abs(z) < 2.8 || (z < -2.8 && z > -3.2)) continue; m4.makeTranslation(x, 0.17 + r() * 0.1, z); fl.setMatrixAt(nf, m4); fl.setColorAt(nf, col.setHex(fc[i % 5])); nf++; } fl.count = nf; scene.add(fl); }
  // the rock + a few pebbles
  const rock = makeRock(3, 1.25); rock.position.set(X_ROCK, 0.08, BZ); scene.add(rock);
  for (let i = 0; i < 6; i++) { const p = makeRock(10 + i, 0.3 + hash(i) * 0.3); p.position.set(X_ROCK - 1.5 + hash(i * 3) * 4, 0.02, BZ - 1.4 + hash(i * 5) * 2.4); scene.add(p); }

  // ---------- bike, ball ----------
  const bike = makeBike(0x14b8a6); bike.scale.setScalar(BS); scene.add(bike); const BU = bike.userData;
  const standQ0 = new THREE.Quaternion(), standQ1 = new THREE.Quaternion().setFromUnitVectors(V3(-0.27, -0.05, -0.02).normalize(), V3(-0.05, -0.28, -0.11).normalize());
  const stand = bike.children.find((c) => c.isGroup && c.position.x === -0.12 && c.position.y === 0.28);
  const ball = makeBall(0.11); scene.add(ball);

  // ---------- characters ----------
  const hero = new Char3D({ smooth: true, coat: '#f2b21f', pants: '#2e4a7a', shoes: '#f4f4f4', sole: '#e8302a', coatLen: 0, hair: '#5a321c', skin: '#f2c49b', cuff: '#f2b21f', shoeStripe: '#e8302a' });
  scene.add(hero.group); hero.group.scale.setScalar(HS);
  hero.hair.visible = false; const helmet = makeHelmet(0xe8302a); helmet.position.set(0, 0.42, -0.03); helmet.rotation.x = -0.12; hero.head.add(helmet);
  { const hm = hero.hair.children[0].material; for (const [x, rz] of [[-0.16, 0.35], [-0.05, 0.05], [0.07, -0.25], [0.18, -0.5]]) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.15, 12), hm); sp.position.set(x, 0.44, 0.25); sp.rotation.set(2.25, 0, rz); hero.head.add(sp); } }
  for (let i = 0; i < 3; i++) { const y = 0.2 + i * 0.13, r = lerp(0.235, 0.2, (y - 0.02) / 0.62) + 0.006; const st = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.003, 0.05, 40), sm(0x2f6ad0)); st.position.y = y; st.scale.z = 0.72; hero.spine.add(st); } // t-shirt stripes
  const dog = makeDog(); scene.add(dog.group);
  // plasticine look for people + dog
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); const skip = new Set([...dog.tag.children.map((c) => c.material)]);
    for (const grp of [hero.group, dog.group]) grp.traverse((o) => { if (!o.isMesh || o === hero.faceMesh || done.has(o.material) || skip.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial || o.material.metalness > 0.3 || o.material.emissive?.r > 0.1) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = grp === dog.group ? 4.0 : 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const grp of [hero.group, dog.group]) grp.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  // dust puffs (braking, crash)
  const puffT = puffTex(); const puffs = []; for (let i = 0; i < 40; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xd8ccb4, transparent: true, opacity: 0.7, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 140); confetti.frustumCulled = false; { const c = new THREE.Color(); const cc = [0xffd21f, 0xe8302a, 0x3a8ae8, 0x3ac86a, 0xff7ad8]; for (let i = 0; i < 140; i++) confetti.setColorAt(i, c.setHex(cc[i % 5])); } scene.add(confetti);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.3, 0.5, 0.88); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new DogHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers: bike placement + rider ----------
  const setBike = (x, z, yaw = 0, roll = 0, pitch = 0, y = 0) => { bike.position.set(x, y, z); bike.rotation.set(roll, yaw, pitch, 'YXZ'); bike.updateMatrixWorld(true); };
  const bw = (x, y, z) => bike.localToWorld(V3(x, y, z));
  const HIP_LOCAL = V3(-0.3, SEAT_TOP + 0.09 / BS, 0);
  const qYaw90 = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI / 2);
  const mountXf = () => ({ p: bike.localToWorld(HIP_LOCAL.clone()), q: bike.quaternion.clone().multiply(qYaw90) });
  const legIK = (i, target, poleDir) => { const L = hero.legs[i]; hero.group.updateMatrixWorld(true); const hip = L.getWorldPosition(V3(0, 0, 0)); ik2(L, hero.knees[i], 0.46, 0.44, target, hip.clone().add(poleDir), -1);
    hero.knees[i].getWorldQuaternion(_q1); hero.group.getWorldQuaternion(_q2); hero.feet[i].quaternion.copy(_q1.invert().multiply(_q2)); };
  const armIK = (i, target, poleDir) => { const A = hero.arms[i]; hero.group.updateMatrixWorld(true); const sh = A.getWorldPosition(V3(0, 0, 0)); ik2(A, hero.elbows[i], 0.33, 0.33, target, sh.clone().add(poleDir), 1); };
  const fwdOf = () => V3(1, 0, 0).applyQuaternion(bike.quaternion);
  const sideOf = () => V3(0, 0, 1).applyQuaternion(bike.quaternion);
  // rider on the bike: crank angle a, lean (spine), face; footDown = 0..1 (right foot to the ground on +z side)
  function ride(a, o = {}) {
    const { lean = 0.42, face = { eyes: 'open', mouth: 'smile' }, head = [-0.3, 0, 0], footDown = 0, armsUp = 0, panic = 0, t = 0 } = o;
    bike.updateMatrixWorld(true); const X = mountXf(); hero.group.position.copy(X.p).sub(V3(0, 0.98 * HS, 0).applyQuaternion(X.q)); hero.group.quaternion.copy(X.q);
    const sh = panic ? Math.sin(t * 31) * 0.05 * panic : 0;
    hero.pose({ spine: [lean + sh, 0, 0], head: [head[0], head[1] + sh * 3, head[2]], hipY: 0 }); hero.setFace(face);
    hero.group.updateMatrixWorld(true);
    const F = fwdOf(), S = sideOf();
    for (const i of [0, 1]) { const s = i === 0 ? 1 : -1; // right leg -> +z pedal
      let tgt = bw(...BU.pedalLocal(a, s).toArray()).add(V3(0, 0.1, 0)).add(F.clone().multiplyScalar(-0.04));
      if (i === 0 && footDown > 0) { const gnd = bw(-0.05, 0, 0.42).setY(0.1); tgt = tgt.lerp(gnd, smooth(footDown)); }
      legIK(i, tgt, F.clone().multiplyScalar(1).add(V3(0, 0.25, 0)).add(S.clone().multiplyScalar(s * 0.12))); }
    for (const i of [0, 1]) { const s = i === 0 ? 1 : -1; const g = BU.steer.localToWorld(V3(BIKE.grip.x - 0.01, BIKE.grip.y + 0.02, s * BIKE.grip.z).sub(BU.steer.position)); bike.updateMatrixWorld(true);
      let tgt = g; if (armsUp > 0) { hero.group.updateMatrixWorld(true); const sp = hero.spine.localToWorld(V3(-s * 0.55, 1.05, 0.25)); tgt = g.clone().lerp(sp, armsUp); }
      armIK(i, tgt, F.clone().multiplyScalar(-0.6).add(S.clone().multiplyScalar(s * 0.5)).add(V3(0, -0.3, 0))); }
  }
  const place = (ch, p, yaw) => { ch.group.position.copy(p); ch.group.quaternion.setFromAxisAngle(V3(0, 1, 0), yaw); };
  const talk = (t, on = true) => (on && Math.sin(t * 19) > -0.1 ? 'open' : 'flat');

  // ---------- states ----------
  // hook state at world time w: returns bike x and dog transform
  const dogGap = (w) => lerp(1.25, 1.5, smooth(seg(w, 1.4, 2.6))) + (w > T_FAST ? 0.55 * (w - T_FAST) ** 1.5 : 0);
  const dogBadPath = (() => { const a = V3(hx(T_HIT) - dogGap(T_HIT), 0, 1.05); const P = [a, V3(LAND.x - 0.5, 0, 1.25), V3(LAND.x - 0.2, 0, -0.35), V3(LAND.x + 0.75, 0, 0.12)]; P.L = pathLen(P); return P; })();
  const crankAt = (dist) => dist / (BIKE.R * BS) / 2.4;
  const ballAt = (t) => { // thrown over the fence, bounces, rolls across the road
    if (t < T_BALL) return null; const u = t - T_BALL;
    if (u < 0.35) { const k = u / 0.35; return V3(lerp(-4.3, -3.8, k), 1.4 + 0.9 * Math.sin(k * Math.PI) - 1.3 * k * k + 0.11 * k, lerp(-3.6, -1.6, k)); }
    const v = u - 0.35; const D = 4.6, T1 = 1.05; const k = clamp(v / T1); const d = D * (1 - (1 - k) ** 2); const b = Math.abs(Math.sin(v * 9)) * 0.35 * Math.exp(-v * 5);
    return V3(lerp(-3.8, -3.25, k), 0.11 + b, -1.6 + d); };
  const ballRoll = (t) => { const p = ballAt(t); return p ? (p.z + 1.6) / 0.11 : 0; };

  function stateDogGood(t) { // returns {p, yaw, pose}
    const run = (ph, amp = 1, r = 1) => ({ gait: ph, amp, run: r });
    if (t < T_STOP + 0.5) { // chasing then slowing
      const xr = -10 - 1.5 + V0 * (t - T_REW1); const xs = DOGSTOP.x; const tS = 11.25, D = xs - (-10 - 1.5 + V0 * (tS - T_REW1)); const T2 = 2 * D / V0;
      let x, v; if (t < tS) { x = xr; v = V0; } else { const u = Math.min(t - tS, T2); x = xs - D + V0 * u - V0 * u * u / (2 * T2); v = Math.max(0, V0 * (1 - (t - tS) / T2)); }
      const ph = (x + 30) * 2.2; const amp = clamp(v / 4);
      return { p: V3(x, 0, DOGSTOP.z), yaw: Math.PI / 2, pose: { ...run(ph, amp, clamp(v / V0)), head: [0.1, 0, 0], jaw: 0.3 + 0.5 * Math.max(0, Math.sin(t * 13)), ears: 0.6, brow: 'angry', tailUp: 0.7 } };
    }
    if (t < T_BALL + 0.3) { // standing, barking, then confused (the target stopped)
      const bark = t < T_INST ? Math.max(0, Math.sin(t * 12)) : 0; const conf = smooth(seg(t, 12.9, 13.3));
      const pov = t > T_POV - 0.2 && t < 15.2;
      return { p: DOGSTOP.clone(), yaw: Math.PI / 2, pose: { head: pov ? [0.05, 0, 0] : [0.15 - conf * 0.1, 0, conf * 0.35], jaw: bark * 0.8 + (pov ? 0.15 : 0), ears: lerp(0.6, 0.1, conf), brow: conf > 0.5 && !pov ? 'worried' : 'angry', tailUp: 0.6, crouch: pov ? 0.4 : 0, blink: 0 } };
    }
    if (t < T_STEP2) { // chases the ball, then loses interest
      const A = DOGSTOP.clone(), B = V3(-3.3, 0, 2.35); const k = smooth(seg(t, 15.75, 16.6)); const p = A.clone().lerp(B, k);
      const moving = k > 0.02 && k < 0.98; const yaw = moving ? lookYaw(A, B) : k >= 0.98 ? lookYaw(B, V3(-3.25, 0, 3.4)) : angLerp(Math.PI / 2, lookYaw(A, B), smooth(seg(t, 15.45, 15.75)));
      const sniff = t > 16.6 ? Math.sin(t * 20) * 0.08 : 0;
      return { p, yaw, pose: moving ? { gait: t * 15, amp: 1, run: 1, head: [0.1, 0, 0], jaw: 0.3, ears: 0.8, tailUp: 0.9, tailWag: t * 18 } : { head: [0.55 + sniff, 0, 0], jaw: 0, ears: 0.2, brow: t > 16.75 ? 'worried' : null, tailUp: 0.3, crouch: 0.2 } };
    }
    if (t < 18.1) { const A = V3(-3.3, 0, 2.35), B = DOGSTOP.clone(); const k = smooth(seg(t, T_STEP2, 18.0)); const p = A.clone().lerp(B, k); const moving = k < 0.98;
      return { p, yaw: moving ? lookYaw(A, B) : Math.PI / 2, pose: moving ? { gait: t * 12, amp: 0.8, run: 0.3, head: [0, 0, 0], jaw: 0.2, ears: 0.4, brow: 'angry', tailUp: 0.6 } : { head: [0.1, 0, 0], jaw: 0.3, ears: 0.5, brow: 'angry', tailUp: 0.6 } }; }
    if (t < T_SUB + 1.1) { // growls, then sits embarrassed (21.46), stays sitting through the subscribe macro
      const shy = smooth(seg(t, T_SHY, T_SHY + 0.45)); const growl = t < T_SHY ? 0.25 + 0.1 * Math.sin(t * 30) : 0;
      return { p: DOGSTOP.clone(), yaw: Math.PI / 2 - shy * 0.25, pose: { sit: shy, head: [lerp(0.2, -0.05, shy), shy * -0.25, shy * 0.4], jaw: growl, ears: lerp(0.3, -0.9, shy), brow: shy > 0.5 ? 'worried' : 'angry', tailUp: lerp(0.5, -0.4, shy), blink: t > 21.9 && t < 22.0 ? 1 : 0, look: [shy * -0.6, shy * -0.4] } };
    }
    if (t < T_BORED) { // advances, bumps the wheel, tries the flank, snaps at the tyre
      const st = smooth(seg(t, 27.45, 27.85)); let x = DOGSTOP.x, z = DOGSTOP.z, yaw = Math.PI / 2, moving = false;
      const adv = smooth(seg(t, T_ADV, 28.9)); x = lerp(DOGSTOP.x, -1.55, adv); if (adv > 0 && adv < 1) moving = true;
      const bump = seg(t, T_PUSH + 0.05, T_PUSH + 0.5); if (t > T_PUSH) { x = lerp(-1.55, -1.95, easeOut(bump)); }
      const fl = smooth(seg(t, T_FLANK, 31.2)); if (t > T_FLANK) { x = lerp(-1.95, -1.6, fl); z = lerp(DOGSTOP.z, 1.85, fl); yaw = Math.PI / 2 - fl * 0.55; moving = moving || (fl > 0 && fl < 1); }
      const snap = t > T_SNAP - 0.15 && t < T_SNAP + 0.45; if (snap) x += Math.sin(seg(t, T_SNAP - 0.15, T_SNAP + 0.45) * Math.PI) * 0.12;
      const pose = { sit: 1 - st, crouch: st * 0.7, head: [0.25, 0, 0], jaw: 0.25 + 0.15 * Math.sin(t * 34), ears: 0.5, brow: 'angry', tailUp: 0.5 };
      if (moving) Object.assign(pose, { gait: t * 9, amp: 0.55, run: 0 });
      if (t > T_PUSH && t < T_PUSH + 0.6) Object.assign(pose, { jaw: 0.1, brow: 'up', ears: 1, head: [-0.2, 0, 0.2], crouch: 0 });
      if (snap) Object.assign(pose, { jaw: Math.abs(Math.sin((t - T_SNAP) * 22)) * 0.95, head: [0.15, 0, 0] });
      return { p: V3(x, 0, z), yaw, pose };
    }
    // bored -> walks home -> lies down
    const P0 = V3(-1.6, 0, 1.85);
    if (t < T_LEAVE) { const y = smooth(seg(t, T_YAWN, T_YAWN + 0.3)) * (1 - smooth(seg(t, 32.95, 33.1)));
      return { p: P0, yaw: Math.PI / 2 - 0.55, pose: { sit: smooth(seg(t, T_BORED, T_BORED + 0.3)), head: [-0.35 * y, 0, 0.1], jaw: y, blink: y, ears: -0.6, tailUp: 0.0 } }; }
    const PH = [P0, V3(-3.0, 0, 0.4), V3(-4.0, 0, -2.0), V3(-4.0, 0, -3.0), YARD.clone().add(V3(0, 0, 0.1))]; PH.L = pathLen(PH);
    const d = clamp((t - T_LEAVE - 0.25) * 1.9, 0, PH.L); const { p, dir } = pathAt(PH, d);
    if (d < PH.L) { const ty = smooth(seg(t, T_LEAVE, T_LEAVE + 0.35)); return { p, yaw: angLerp(Math.PI / 2 - 0.55, yawTo(dir), ty), pose: { gait: d * 5.2, amp: 0.7, run: 0, head: [0.15, 0, 0], ears: -0.2, tailUp: 0.3, tailWag: t * 6 } }; }
    const lk = smooth(seg(t, 35.9, 36.5)); return { p: YARD.clone().add(V3(0, 0, 0.1)), yaw: angLerp(yawTo(dir), 0.25, smooth(seg(t, 35.6, 36.1))), pose: { lie: lk, head: [lerp(0.15, 0.25, lk), 0, 0.1 * lk], ears: -0.4, blink: t > 36.8 ? 1 : 0, tailUp: 0.1, tailWag: t * 4 } };
  }

  return {
    render(t) {
      const ts = DBT ?? t; const hook = ts < T_REW1; const w = hook ? wsOf(ts) : null; const frozen = hook && ts > T_FREEZE;
      let refPos = V3(0, 0, BZ); let speed = 0; let dogS = null; const H = {}; // info for the HUD
      hero.hands.forEach((h) => h.rotation.set(0, 0, 0)); bike.visible = true; ball.visible = false; skid.visible = false; stand.quaternion.copy(standQ0); BU.setSteer(0);
      for (const p of puffs) p.visible = false; let np = 0; const puff = (pos, sc, op, col = 0xd8ccb4) => { if (np >= puffs.length) return; const s = puffs[np++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.opacity = op; s.material.color.setHex(col); };
      if (hook) {
        // ================= HOOK (wrong way) =================
        const x = hx(Math.min(w, T_HIT)); speed = w < T_HIT ? hv(w) : 0; const dist = x + 40;
        const panic = smooth(seg(w, T_PANIC, T_PANIC + 0.3));
        if (w < T_HIT) { setBike(x, BZ, 0, Math.sin(w * 9) * 0.03 * (1 + panic * 2)); BU.rearW.rotation.z = BU.frontW.rotation.z = -dist / (BIKE.R * BS); BU.setSteer(Math.sin(w * 7) * 0.06 * (1 + panic * 3));
          const face = w < T_PANIC ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'wide', mouth: 'scream', brow: 'up' };
          ride(crankAt(dist) * (w > T_FAST ? 1.35 : 1), { lean: 0.42 + panic * 0.12, face, head: [-0.35, w < T_PANIC ? -0.7 * (Math.sin(w * 3) > 0 ? 1 : 0.6) : -0.35 * Math.sin(w * 6), 0], panic, t: w });
          refPos = V3(x, 0, BZ);
        } else { // crash
          const u = w - T_HIT; const ax = hx(T_HIT) + BIKE.front * BS; // front axle stays at the rock while the bike pitches over
          if (u < 0.25) { const a = -1.05 * smooth(u / 0.25); const back = V3(-BIKE.front * BS, -BIKE.R * BS, 0); const rz = new THREE.Vector3(back.x * Math.cos(a) - back.y * Math.sin(a), back.x * Math.sin(a) + back.y * Math.cos(a), 0);
            setBike(ax + rz.x, BZ, 0, 0, a, BIKE.R * BS + rz.y); }
          else { const k = smooth(seg(u, 0.25, 0.75)); const b = wobble(u, 0.75, 3, 6) * 0.06; setBike(lerp(ax - 0.5, ax + 1.1, easeOut(seg(u, 0.25, 0.75))), lerp(BZ, BZ - 0.2, k), lerp(0, 0.4, k), lerp(0, -Math.PI / 2 + 0.06, k) + b, lerp(-1.05, 0, k), lerp(0.35, 0.26 * BS * 1.0, k) + Math.sin(k * Math.PI) * 0.35); }
          BU.rearW.rotation.z = -(x + 40) / (BIKE.R * BS) - u * 18; BU.frontW.rotation.z = -(x + 40) / (BIKE.R * BS) - u * 4; BU.setSteer(Math.min(u * 3, 0.9));
          // rider flight
          const f = seg(u, 0.0, 0.46);
          if (f < 1) { const p0 = V3(hx(T_HIT) - 0.3 * BS, 0.25, BZ), p1 = V3(LAND.x, LAND.y, LAND.z); const p = p0.clone().lerp(p1, easeOut(f)); p.y = lerp(p0.y, p1.y, f) + 1.25 * Math.sin(f * Math.PI);
            hero.group.position.copy(p); hero.group.rotation.set(lerp(0.45, Math.PI / 2, smooth(f)), Math.PI / 2, 0, 'YXZ');
            hero.pose({ armR: [2.9, 0.3, 0], armL: [2.9, 0.3, 0], elbowR: 0.1, elbowL: 0.1, legR: [0.3, 0.1], legL: [-0.2, 0.1], kneeR: 0.5, kneeL: 0.9, head: [-0.5, 0, 0] }); hero.setFace({ eyes: 'wide', mouth: 'scream', brow: 'up' }); }
          else { const s2 = wobble(u, 0.46, 3, 7) * 0.03; hero.group.position.set(LAND.x + 0.25 * easeOut(seg(u, 0.46, 0.8)), LAND.y + Math.abs(s2), LAND.z); hero.group.rotation.set(Math.PI / 2, Math.PI / 2, 0, 'YXZ');
            const bit = w > T_BITE - 0.05; const kick = bit ? Math.sin(w * 26) * 0.4 : 0;
            hero.pose({ armR: [2.7, 0.65, 0], armL: [2.7, 0.65, 0], elbowR: 0.3, elbowL: 0.3, legR: [0.1 + kick, 0.12], legL: [0.1 - kick, 0.12], kneeR: 0.4 + Math.max(0, kick), kneeL: 0.4 + Math.max(0, -kick), footR: 0.9, footL: 0.9, head: [bit ? -0.9 : -0.6, bit ? 0.4 : 0.2, 0] });
            hero.setFace(bit ? { eyes: 'squeeze', mouth: 'scream', brow: 'up' } : { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' }); }
          refPos = V3(x, 0, BZ);
          // dust at the crash and the landing
          for (const [tc, at, n] of [[T_HIT + 0.02, V3(ax, 0.1, BZ), 6], [T_HIT + 0.46, V3(LAND.x + 0.8, 0.1, BZ), 8]]) { const k = seg(w, tc, tc + 1.0); if (k > 0 && k < 1) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; puff(at.clone().add(V3(Math.cos(a) * (0.2 + k * 0.9), k * 0.35 + hash(i) * 0.2, Math.sin(a) * (0.2 + k * 0.6))), 0.3 + k * 0.7, 0.7 * (1 - k)); } }
        }
        // dog (hook)
        if (w < T_HIT) { const dx = hx(w) - dogGap(w); const ph = (dx + 40) * 2.2; const lunge = w < 1.0 ? Math.max(0, Math.sin(w * 7)) : 0;
          dogS = { p: V3(dx, 0, 1.05), yaw: Math.PI / 2, pose: { gait: ph, amp: 1, run: 1, head: [0.05 - lunge * 0.25, 0, 0], jaw: 0.35 + 0.6 * Math.abs(Math.sin(w * 9)), ears: 0.9, brow: 'angry', tailUp: 0.8 } }; }
        else { const u = w - T_HIT; const d = Math.min(u * 8.5, dogBadPath.L); const { p, dir } = pathAt(dogBadPath, d); const arrived = d >= dogBadPath.L - 0.01;
          if (!arrived) dogS = { p, yaw: yawTo(dir), pose: { gait: d * 2.6, amp: 1, run: 1, head: [0.05, 0, 0], jaw: 0.5, ears: 0.9, brow: 'angry', tailUp: 0.8 } };
          else { const shake = w > T_BITE ? Math.sin(w * 32) * 0.35 : 0; const op = w < T_BITE - 0.1 ? 0.9 : w < T_BITE ? 0.9 - (w - (T_BITE - 0.1)) * 9 : 0.05;
            dogS = { p, yaw: angLerp(yawTo(dir), 0.15, smooth(seg(w, 7.35, 7.6))), pose: { crouch: 0.35, head: [0.75, shake * 0.4, shake], jaw: clamp(op, 0, 1), ears: 0.9, brow: 'angry', tailUp: 0.9, tailWag: w * 25 } }; } }
      } else {
        // ================= GOOD BRANCH =================
        let bx = gx(Math.min(ts, T_STOP)), bz = BZ, yaw = 0, roll = 0;
        speed = gv(ts); const dist = bx + 40;
        if (ts < T_STOP) { // riding, braking
          const brake = ts > T_BRAKE; const back = brake ? smooth(seg(ts, T_BRAKE, T_BRAKE + 0.2)) * 0.15 : 0;
          setBike(bx, bz, 0, Math.sin(ts * 9) * 0.02 * (1 - seg(ts, T_BRAKE, T_STOP))); refPos = V3(bx, 0, BZ); BU.rearW.rotation.z = BU.frontW.rotation.z = -dist / (BIKE.R * BS);
          const crank = crankAt(Math.min(dist, gx(T_BRAKE) + 40)) + (brake ? 0 : 0);
          ride(crank, { lean: 0.42 - back, face: ts < T_BRAKE ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'squeeze', mouth: 'wavy', brow: 'angry' }, head: [-0.3, ts < 10.6 ? -0.5 : 0, 0], footDown: smooth(seg(ts, 12.0, T_STOP)), t: ts });
          if (brake) { skid.visible = true; const x0 = gx(T_BRAKE) + BIKE.rear * BS, x1 = bx + BIKE.rear * BS; skid.scale.x = Math.max(0.01, x1 - x0); skid.position.set((x0 + x1) / 2, 0.02, BZ); const rw = bw(BIKE.rear, 0, 0); for (let i = 0; i < 4; i++) { const u = ((ts * 3 + i / 4) % 1); puff(rw.clone().add(V3(-u * 0.8, 0.08 + u * 0.3, (hash(i) - 0.5) * 0.3)), 0.25 + u * 0.4, 0.55 * (1 - u) * (1 - seg(ts, 12.0, T_STOP))); } }
        } else {
          skid.visible = true; { const x0 = gx(T_BRAKE) + BIKE.rear * BS, x1 = gx(T_STOP) + BIKE.rear * BS; skid.scale.x = x1 - x0; skid.position.set((x0 + x1) / 2, 0.02, BZ); }
          BU.rearW.rotation.z = BU.frontW.rotation.z = -(gx(T_STOP) + 40) / (BIKE.R * BS); const crank0 = crankAt(gx(T_BRAKE) + 40);
          // bike pose over time
          const kStand = smooth(seg(ts, 17.45, 17.85)); // kickstand down
          const rot = smooth(seg(ts, T_ROT, T_ROT1)) * (1 - smooth(seg(ts, 35.05, 35.65)));
          const push = Math.sin(seg(ts, T_PUSH - 0.1, T_PUSH + 0.55) * Math.PI) * 0.28; const blk = smooth(seg(ts, T_FLANK + 0.1, 31.1)) * (1 - smooth(seg(ts, 32.4, 33.0)));
          const BX = lerp(0, -0.55 - push, rot), BZZ = lerp(BZ, 1.15 + blk * 0.4, rot);
          const lift = smooth(seg(ts, T_ROT - 0.25, T_ROT)) * (1 - smooth(seg(ts, T_ROT1, T_ROT1 + 0.2))) * 0.05;
          roll = ts < 17.6 ? 0.14 * smooth(seg(ts, 12.0, T_STOP)) : lerp(0.14, -0.1, kStand) * (1 - smooth(seg(ts, T_ROT - 0.3, T_ROT)));
          if (ts > 35.0) roll = 0;
          yaw = rot * Math.PI / 2 + blk * 0.25;
          let goX = 0; if (ts > T_GO) { const u = ts - T_GO; goX = 1.3 * u * u; bx = goX; speed = 2.6 * u; BU.rearW.rotation.z = BU.frontW.rotation.z = -(gx(T_STOP) + 40 + goX) / (BIKE.R * BS); }
          setBike(BX + goX, BZZ, yaw, roll, 0, lift);
          if (ts > 17.45 && ts < 23.3) stand.quaternion.copy(standQ0).slerp(standQ1, kStand * (1 - smooth(seg(ts, 23.0, 23.3))));
          // ---- hero ----
          const HSTAND = V3(0.45, 0, 1.3), HSHIELD = V3(-0.1, 0, 1.15);
          if (ts < T_TURN) { // seated, right foot on the ground
            const look = ts < T_INST ? 0 : 1; const turnHead = ts > T_BALL + 0.2 && ts < 17.2 ? 1 : 0;
            ride(crank0, { lean: 0.25, face: ts < 12.9 ? { eyes: 'open', mouth: 'flat', brow: 'worried' } : ts < T_BALL ? { eyes: 'open', mouth: 'o', brow: 'up' } : { eyes: 'wide', mouth: 'o', brow: 'up' }, head: [-0.15, lerp(-0.9, -1.25, look) + turnHead * 0.25, 0.1], footDown: 1, t: ts });
          } else if (ts < 18.25) { // hop off to the camera side, then turn to the dog
            const k = smooth(seg(ts, T_TURN, 18.2)); const X = mountXf(); const p0 = X.p.clone().sub(V3(0, 0.98 * HS, 0).applyQuaternion(X.q));
            const p = p0.clone().lerp(HSTAND, k); p.y += Math.sin(k * Math.PI) * 0.18; hero.group.position.copy(p); hero.group.quaternion.copy(X.q).slerp(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI / 2), k);
            hero.pose({ legR: [lerp(0.3, 0, k) + Math.sin(k * Math.PI) * 0.9, 0.5 * Math.sin(k * Math.PI)], kneeR: 0.6 * Math.sin(k * Math.PI), legL: [0.2 * (1 - k), 0.05], kneeL: 0.3 * (1 - k), armR: [0.6, 0.3, 0], armL: [0.6, 0.3, 0], spine: [0.25 * (1 - k), 0, 0] }); hero.setFace({ eyes: 'open', mouth: 'flat', brow: 'angry' });
          } else if (ts < 22.95) { // face the dog
            const k = smooth(seg(ts, 18.25, T_FACE + 0.1)); const yawD = lookYaw(HSTAND, DOGSTOP); place(hero, HSTAND, angLerp(Math.PI / 2, yawD, k));
            const st = k < 1 && k > 0 ? walkPose(ts * 14, 0.25) : {}; const calm = ts > 19.0;
            hero.pose({ ...st, armR: [0.25, 0.2, 0], armL: [0.25, 0.2, 0], elbowR: 0.3, elbowL: 0.3, spine: [0.05, 0, 0], head: [0.1, 0, 0] }); hero.setFace(calm ? { eyes: 'half', mouth: 'flat', brow: 'angry' } : { eyes: 'open', mouth: 'flat', brow: 'up' });
            if (ts > T_SHY) { hero.pose({ armR: [0.25, 0.2, 0], armL: [0.25, 0.2, 0], elbowR: 0.3, elbowL: 0.3, head: [0.15, 0, 0.12] }); hero.setFace({ eyes: 'open', mouth: 'smile', brow: 'up' }); }
          } else if (ts < 35.65) { // grab the bike, turn it into a shield, hold it; push/block; turn back
            const app = smooth(seg(ts, 22.95, T_ROT)); const back = smooth(seg(ts, 35.05, 35.65));
            const shieldP = HSHIELD.clone().add(V3(-push * 0.85, 0, blk * 0.4));
            const yawD = lookYaw(HSTAND, DOGSTOP);
            let p = HSTAND.clone().lerp(V3(0.25, 0, 1.25), app).lerp(shieldP, rot); let yy = angLerp(yawD, -Math.PI / 2 + blk * 0.25, Math.max(app, rot));
            const walking = (app > 0 && app < 1) || (rot > 0.02 && rot < 0.98 && ts < 30) || (blk > 0.02 && blk < 0.98) || (back > 0 && back < 1);
            place(hero, p, yy); const lean = lerp(0.1, 0.32, Math.max(app, rot)) + push * 0.6;
            hero.pose({ ...(walking ? walkPose(ts * 12, 0.25) : { kneeR: 0.15, kneeL: 0.15, legR: [0.25, 0.08], legL: [-0.1, 0.08], hipY: -0.03 }), spine: [lean, 0, 0], head: [-0.2, 0, 0] });
            const fc = ts < T_ADV ? { eyes: 'half', mouth: 'flat', brow: 'angry' } : ts < T_BORED ? { eyes: 'open', mouth: talk(ts, ts > 28.0 && ts < 28.6), brow: 'angry' } : ts < T_CONGR ? { eyes: 'open', mouth: 'smile', brow: 'up' } : { eyes: 'happy', mouth: 'grin' };
            hero.setFace(fc);
            const gripR = BU.steer.localToWorld(V3(BIKE.grip.x - 0.01, BIKE.grip.y + 0.03, BIKE.grip.z).sub(BU.steer.position)); const seatL = bw(-0.32, SEAT_TOP + 0.05, 0);
            const reach = Math.max(app, rot) * (1 - back);
            hero.group.updateMatrixWorld(true);
            const rest = (i) => hero.spine.localToWorld(V3(i ? 0.3 : -0.3, 0.05, 0.12));
            if (reach > 0.01) { armIK(0, rest(0).lerp(gripR, reach), V3(0.3, -0.5, -0.6)); armIK(1, rest(1).lerp(seatL, reach), V3(-0.2, -0.5, 0.6)); }
            p = null;
          } else { // hop on and ride off
            const k = smooth(seg(ts, 35.65, T_GO)); const X = mountXf(); const p1 = X.p.clone().sub(V3(0, 0.98 * HS, 0).applyQuaternion(X.q));
            if (k < 1) { const p0 = V3(0.25, 0, 1.25); const p = p0.lerp(p1, k); p.y += Math.sin(k * Math.PI) * 0.3; hero.group.position.copy(p); hero.group.quaternion.setFromAxisAngle(V3(0, 1, 0), -Math.PI / 2).slerp(X.q, k);
              hero.pose({ legR: [Math.sin(k * Math.PI) * 1.4, 0.4 * Math.sin(k * Math.PI)], kneeR: 0.8 * Math.sin(k * Math.PI), spine: [0.25, 0, 0] }); hero.setFace({ eyes: 'happy', mouth: 'grin' }); }
            else { const wave = ts > 36.6 ? smooth(seg(ts, 36.6, 36.9)) : 0; ride(crankAt(40 + goX) + (ts - T_GO) * 2, { lean: 0.35, face: { eyes: 'happy', mouth: 'grin' }, head: [-0.25, 0.5 * wave, 0], armsUp: 0, t: ts });
              if (wave > 0) { armIK(1, hero.spine.localToWorld(V3(0.45, 1.05, 0.15)).lerp(hero.spine.localToWorld(V3(0.55, 0.95 + 0.1 * Math.sin(ts * 14), 0.2)), 1), V3(0, -0.4, -0.5)); } }
          }
          refPos = V3(bike.position.x, 0, BZ);
        }
        dogS = stateDogGood(ts);
        // ball
        const bp = ballAt(ts); if (bp && ts < 26) { ball.visible = true; ball.position.copy(bp); ball.rotation.set(ballRoll(ts), 0, 0); }
      }
      // confetti on «Поздравляю»
      { const on = ts > T_CONGR - 0.05; confetti.visible = on; if (on) { const cx = bike.position.x; for (let i = 0; i < 140; i++) { const u = ((ts - T_CONGR) * 0.35 + hash(i * 2.3)) % 1; const x = cx - 3 + hash(i) * 7, z = -1 + hash(i * 7) * 4; m4.compose(tmp.set(x + Math.sin(ts * 2 + i) * 0.3, 4.2 - u * 4.4, z), qq.setFromEuler(new THREE.Euler(ts * 3 + i, ts * 2 + i * 2, 0)), V3(1, 1, 1)); confetti.setMatrixAt(i, m4); } confetti.instanceMatrix.needsUpdate = true; } }
      // ---- dog ----
      if (dogS) { dog.group.position.copy(dogS.p); dog.group.rotation.set(0, dogS.yaw, 0); dog.pose({ blink: 0, ...dogS.pose }); }
      // blink for everyone now and then
      if (!frozen && Math.abs(Math.sin(t * 1.3)) > 0.995) hero.setFace({ eyes: 'closed' });

      // ---- camera ----
      const resolve = {
        ref: () => refPos.toArray(),
        POV: () => { dog.group.updateMatrixWorld(true); return dog.head.localToWorld(V3(0, 0.08, 0.12)).toArray(); },
        POVT: (tt) => { const k = smooth(seg(tt, T_POV + 0.2, 14.6)); return bw(lerp(-0.1, BIKE.rear + 0.05, k), lerp(0.75, 0.5, k), 0).toArray(); },
        TAG: () => { dog.group.updateMatrixWorld(true); const tg = dog.tag.getWorldPosition(V3(0, 0, 0)); const f = V3(0, 0, 1).applyQuaternion(dog.group.quaternion); const s = V3(1, 0, 0).applyQuaternion(dog.group.quaternion); return tg.clone().add(f.multiplyScalar(1.15)).add(s.multiplyScalar(-0.3)).add(V3(0, 0.12, 0)).toArray(); },
        TAG2: () => { dog.group.updateMatrixWorld(true); const tg = dog.tag.getWorldPosition(V3(0, 0, 0)); const f = V3(0, 0, 1).applyQuaternion(dog.group.quaternion); const s = V3(1, 0, 0).applyQuaternion(dog.group.quaternion); return tg.clone().add(f.multiplyScalar(0.8)).add(s.multiplyScalar(-0.15)).add(V3(0, 0.08, 0)).toArray(); },
        TAGT: () => { dog.group.updateMatrixWorld(true); return dog.tag.getWorldPosition(V3(0, 0, 0)).add(V3(0, -0.03, 0)).toArray(); },
      };
      const camAt = makeCam(resolve); const ct = camTime(ts);
      const [cp1, ct1, fov] = camAt(ct, ts); const [cp0, ct0, fov0] = camAt(camTime(Math.max(0, ts - 1 / 30)), Math.max(0, ts - 1 / 30));
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      // camera shake: hook chase, crash, bite
      const shake = (!frozen && ts < T_HIT ? Math.sin(t * 43) * 0.008 * (1 + smooth(seg(ts, T_PANIC, T_FAST)) * 1.5) : 0) + (ts > T_HIT && ts < T_FREEZE ? wobble(ts, T_HIT, 9, 6) * 0.05 + wobble(ts, T_HIT + 0.46, 10, 7) * 0.04 + (ts > T_BITE ? wobble(ts, T_BITE, 11, 5) * 0.035 : 0) : 0) + (ts > T_PUSH && ts < T_PUSH + 0.6 ? wobble(ts, T_PUSH + 0.1, 9, 8) * 0.02 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      // motion blur: only on fast camera moves (whips), not on smooth follows; screen-space from a focus point
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); { const L = vel.length(); if (L < 0.012) vel.set(0, 0); else vel.setLength(Math.min(0.07, (L - 0.012) * 1.2)); }
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 2.5 || (ts > T_REW1 - 0.05 && ts < T_REW1 + 0.05)) vel.set(0, 0);
      blur.enabled = !DBG && vel.length() > 0.003 && !frozen; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      // ---- grade ----
      grade.uniforms.time.value = t; const pz = ts > T_FREEZE && ts < T_REW1 ? smooth(seg(ts, T_FREEZE, T_FREEZE + 0.12)) * (1 - smooth(seg(ts, T_REW0, T_REW0 + 0.1))) : 0;
      grade.uniforms.sat.value = 1.12 - pz * 0.8; grade.uniforms.tint.value.set(1 + pz * 0.04, 1 + pz * 0.02, 1 - pz * 0.02);
      grade.uniforms.vhs.value = ts > T_REW0 - 0.03 && ts < T_REW1 ? 1 : 0;
      grade.uniforms.pov.value = smooth(seg(ts, T_POV + 0.05, T_POV + 0.3)) * (1 - smooth(seg(ts, 15.05, 15.35)));
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(ts - T_HIT - 0.02) / 0.08) * 0.35 + Math.max(0, 1 - Math.abs(ts - T_FREEZE) / 0.06) * 0.3 + Math.max(0, 1 - Math.abs(ts - T_BITE) / 0.06) * 0.25;
      composer.render();
      hud.draw(t, cam, { ts, w, hook, frozen, hero, dog, bike, BU, ball, speed, refPos, DOGSTOP, LAND, X_ROCK });
      // confetti after the HUD? (3D, already rendered) — handled before composer next frame
    },
    _confetti: confetti,
  };
}
