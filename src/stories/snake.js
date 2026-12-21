// «Укус Змеи» — plasticine characters, 9:16, 30 fps. Times = voice-over times (audio/snake_voice.mp3).
// World: a forest clearing at the origin, a fallen log behind the hero (z = LOGZ), a dirt road behind it (z = ROADZ, along x).
// Hook (0 – 13.62): the WRONG way — the viper strikes the hand on «укусила», panic, tourniquet, sucking the venom, «как в кино»
// (sepia), «в реальности» (tissue damage). Freeze, VHS-rewind (13.9 – 15.3) back to the moment after the bite, then the RIGHT way:
// sit down and calm down, splint + sling, take off rings / bracelet / watch (swelling), call 112, describe the snake, ambulance.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import * as TX from '../tex.js';
import { makeSoftHighlights, STYLE1_BLOOM } from '../style1.js';
import { SnakeHUD } from './snake_hud.js';
import { makeBush } from './well_models.js';
import { makeRock } from './dog_models.js';
import { makePhone } from './train_models.js';
import { V3, sm, box, cyl, shadowAll, SNAKE, makeSnake, coilSpine, slitherSpine, makeForestPine, makeBirch, makeBoletus, makeFern, LOG, makeLog,
  makeAmbulance, makeWatch, makeBracelet, makeRing, makeTourniquet, makeSplint, makeSling, makeBackpack } from './snake_models.js';

export const DURATION = 45.4;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = QS.has('st') ? +QS.get('st') : null;

// ---------- key times (voice) ----------
const T_BITE = 0.62, T_PANIC = 2.32, T_MANY = 4.18, T_TIE = 6.08, T_SUCK = 6.95, T_SPIT = 7.95, T_FILM0 = 8.38, T_FILM1 = 10.08, T_FREEZE = 13.62, T_REW0 = 13.9, T_REW1 = 15.3;
const T_SIT = 16.0, T_STICK = 19.5, T_FIX = 20.45, T_SLING = 21.7, T_RING = 24.32, T_BRACE = 24.82, T_WATCH = 25.5, T_SWELL = 27.78, T_PHONE = 30.4, T_CALL = 31.0,
  T_DESC = 35.5, T_WAIT = 37.92, T_STOPV = 39.6, T_CONGR = 40.46;
const R0 = 1.5;           // the rewind lands on this hook time
const HS = 0.8;           // hero scale
const LOGZ = -0.65, ROADZ = -5.0;
// hook world time
const wsOf = (t) => (t < T_FREEZE ? t : t < T_REW0 ? T_FREEZE : lerp(T_FREEZE, R0, smoother(seg(t, T_REW0, T_REW1))));
const camTime = (t) => (t < T_REW1 ? wsOf(t) : t);

// ---------- layout ----------
const H0 = V3(0, 0, 0);                    // hero crouches here, facing +z
const S0 = V3(0, 0, LOGZ + 0.03);          // hero sits on the log here
const M0 = V3(0.3, 0, 0.42);               // mushroom
const HAND_REACH = V3(0.3, 0.29, 0.42);     // left hand at the mushroom
const BITE = V3(0.36, 0.31, 0.44);          // the fangs hit here
const C0 = V3(0.86, 0, 0.62), HR0 = V3(0.64, 0.36, 0.54); // snake coil + raised head
const C1 = V3(1.75, 0, 1.55);              // the snake coils here after crawling away (description shot)
const HOLD = V3(0.12, 0.62, 0.3);          // crouched: bitten hand pulled to the chest
const CC = V3(-0.5, 0, 0.3), CR = Math.hypot(0.5, 0.3);   // panic run circle
const VAN_STOP = 1.0;                      // ambulance front stops at this x (van origin)
const MED_END = V3(0.98, 0, -0.04);

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.02 }, sat: { value: 1.14 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 }, film: { value: 0 }, danger: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs, film, danger; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      if (film > 0.0) uv += film * vec2(0.0, 0.0015 * sin(time * 50.0));
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      if (film > 0.0) { float l2 = dot(c, vec3(0.299,0.587,0.114)); vec3 sep = vec3(l2*1.08+0.05, l2*0.93+0.02, l2*0.72); c = mix(c, sep, film*0.88); float sc = step(0.997, h(vec2(floor(vUv.x*res.x*0.5), floor(time*24.0)))); c = mix(c, vec3(0.95,0.9,0.8), sc*film*0.6); c *= 1.0 - film*0.08*sin(time*40.0)*sin(time*40.0); }
      vec2 d = vUv-0.5;
      if (danger > 0.0) { float r = length(d*vec2(0.9,1.0)); c = mix(c, c*vec3(1.25,0.55,0.5), danger * smoothstep(0.25, 0.75, r) * (0.75 + 0.25*sin(time*9.0))); }
      c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs * 0.08 + film * 0.06);
      if (film > 0.0) { float bar = step(abs(d.y), 0.5 - 0.075*film); c *= bar; }
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera keys: [t, pos, target, fov, ease]  pos/target may be names of resolver functions ----------
const CK = [
  // every plan frames its KEY OBJECT: target = resolver (always centred), pos = {k: resolver, o: offset from it}
  // hook: the viper's face in close-up, hissing at the hand
  [0.0, { k: 'SNH', o: [-0.5, 0.09, 0.56] }, 'SNH', 40],
  [0.4, { k: 'SNH', o: [-0.44, 0.07, 0.48] }, 'SNH', 38],
  // strike: whip to the side, the bite
  [0.56, { k: 'BITEP', o: [0.51, 0.22, 1.2] }, 'BITEP', 40, 'whip'],
  [0.95, { k: 'BITEP', o: [0.49, 0.22, 1.13] }, 'BITEP', 39],
  // pull back: the bitten hero + the snake
  [1.5, { k: 'PULL', o: [0.38, 0.43, 2.0] }, 'PULL', 46],
  [2.3, { k: 'PULL', o: [0.42, 0.44, 2.1] }, 'PULL', 46],
  // panic: the running hero, tracked
  [2.6, { k: 'RUN', o: [0, 0.5, 3.45] }, 'RUN', 48, 'whip'],
  [4.1, { k: 'RUN', o: [0, 0.48, 3.3] }, 'RUN', 48],
  // «many people…»: tourniquet on the upper arm
  [4.4, { k: 'UPPER', o: [0.25, 0.3, 2.9] }, 'UPPER', 40, 'whip'],
  [6.0, { k: 'UPPER', o: [0.27, 0.28, 2.7] }, 'UPPER', 40],
  [6.6, { k: 'UPPER', o: [0.48, 0.22, 2.1] }, 'UPPER', 38],
  // suck: the hand at the mouth
  [7.0, { k: 'MOUTH', o: [0.25, 0.18, 2.3] }, 'MOUTH', 38, 'whip'],
  [8.3, { k: 'MOUTH', o: [0.3, 0.16, 2.1] }, 'MOUTH', 38],
  // «only in movies»: low heroic angle
  [8.55, { k: 'HERO', o: [0.55, -0.5, 2.75] }, 'HERO', 42, 'whip'],
  [10.05, { k: 'HERO', o: [-0.45, -0.45, 2.65] }, 'HERO', 42],
  // reality: the purple arm
  [10.35, { k: 'ARM', o: [0.73, 0.3, 2.05] }, 'ARM', 40, 'whip'],
  [13.62, { k: 'ARM', o: [0.6, 0.27, 1.75] }, 'ARM', 38],
  // ---- good branch (camera time jumps to ts at T_REW1; first key = the rewind target shot at w = R0) ----
  [15.3, { k: 'PULL', o: [0.38, 0.43, 2.0] }, 'PULL', 46],
  [16.0, { k: 'HB', o: [0.38, 0.4, 2.5] }, 'HB', 44],
  [17.0, { k: 'HB', o: [0.3, 0.22, 2.75] }, 'HB', 42],
  [18.9, { k: 'HB', o: [0.25, 0.2, 2.6] }, 'HB', 40],
  // splint + sling: 3/4 from the left side, the hero looks at the bite
  [19.3, { k: 'HB', o: [1.35, 0.2, 2.45] }, 'HB', 40, 'whip'],
  [23.0, { k: 'HB', o: [1.2, 0.18, 2.25] }, 'HB', 38],
  // step 2: the bitten hand (jewelry, swelling)
  [23.45, { k: 'HB', o: [0.95, 0.22, 2.35] }, 'HB', 36, 'whip'],
  [26.6, { k: 'HB', o: [0.9, 0.2, 2.2] }, 'HB', 35],
  [27.2, { k: 'HB', o: [0.82, 0.18, 2.05] }, 'HB', 35],
  [29.8, { k: 'HB', o: [0.78, 0.17, 1.95] }, 'HB', 34],
  // step 3: phone call
  [30.2, { k: 'CALL', o: [0.2, 0.27, 2.9] }, 'CALL', 42, 'whip'],
  [35.3, { k: 'CALL', o: [0.1, 0.25, 2.6] }, 'CALL', 40],
  // describe the snake
  [35.7, { k: 'SNC', o: [-0.3, 0.95, 0.8] }, 'SNC', 38, 'whip'],
  [37.75, { k: 'SNC', o: [-0.23, 0.85, 0.67] }, 'SNC', 36],
  // waiting: the ambulance arrives (camera pans with it)
  [38.1, [-1.0, 2.45, 5.0], 'VAN', 46, 'whip'],
  [40.15, [-0.9, 2.3, 4.7], 'VAN', 46],
  // congratulations: the hero, then the hero + the medic
  [40.5, { k: 'FIN', o: [0.35, 0.25, 2.7] }, 'FIN', 42, 'whip'],
  [43.0, { k: 'FIN', o: [0.55, 0.35, 3.1] }, 'FIN', 42],
  [45.4, { k: 'FIN', o: [1.2, 0.8, 4.6] }, 'FIN', 44],
];
function makeCam(resolve) {
  return (ct, t) => {
    const ev = (v) => (typeof v === 'string' ? resolve[v](t) : Array.isArray(v) ? v : resolve[v.k](t).map((x, j) => x + v.o[j]));
    for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
      if (ct <= b[0]) { const u = clamp((ct - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
        const pa = ev(a[1]), ta = ev(a[2]), pb = ev(b[1]), tb = ev(b[2]); return [pa.map((v, j) => lerp(v, pb[j], k)), ta.map((v, j) => lerp(v, tb[j], k)), lerp(a[3], b[3], k)]; } }
    const L = CK[CK.length - 1]; return [ev(L[1]), ev(L[2]), L[3]];
  };
}

// polyline helpers
const pathLen = (P) => { let L = 0; for (let i = 1; i < P.length; i++) L += P[i].distanceTo(P[i - 1]); return L; };
const pathAt = (P, d) => { for (let i = 1; i < P.length; i++) { const l = P[i].distanceTo(P[i - 1]); if (d <= l || i === P.length - 1) { const u = clamp(d / l); return { p: P[i - 1].clone().lerp(P[i], u), dir: P[i].clone().sub(P[i - 1]).normalize() }; } d -= l; } return { p: P[P.length - 1].clone(), dir: V3(0, 0, 1) }; };
const angLerp = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };
const lookYaw = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const vl = (a, b, k) => a.clone().lerp(b, k);

// ---------- two-bone IK (world target + pole). bend +1: elbow, -1: knee ----------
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
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe0d8, 30, 160);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.04, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3f8fe0) }, hor: { value: new THREE.Color(0xdcebf0) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.55); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), skyMat));
  scene.add(new THREE.HemisphereLight(0xe6f0ff, 0x5a6a38, 1.1));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.6); sun.position.set(-7, 16, 12); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 50 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); fill.position.set(6, 4, 18); scene.add(fill);

  // ---------- ground, dirt road ----------
  const tGrass = TX.grass(8); tGrass.map.wrapS = tGrass.map.wrapT = THREE.RepeatWrapping; tGrass.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  { const g = new THREE.PlaneGeometry(1200, 1200, 120, 120); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tGrass.map, color: 0xd8e8c0, roughness: 0.92 })); m.position.y = -0.02; m.receiveShadow = true; scene.add(m); }
  const dirtT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#9a7a52'; c.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 5000; i++) { const v = r(); c.fillStyle = v > 0.5 ? 'rgba(70,50,30,0.35)' : 'rgba(190,160,120,0.35)'; c.fillRect(r() * w, r() * h, 3, 3); } for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(120,120,110,0.8)'; c.beginPath(); c.arc(r() * w, r() * h, 2 + r() * 5, 0, 7); c.fill(); } }, [1, 1]);
  dirtT.wrapS = dirtT.wrapT = THREE.RepeatWrapping;
  { const g = new THREE.PlaneGeometry(400, 3.2, 200, 4); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: dirtT, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })); m.position.set(0, 0.0, ROADZ); m.receiveShadow = true; scene.add(m); }
  // ruts
  for (const dz of [-0.85, 0.85]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(400, 0.32, 200, 1), new THREE.MeshStandardMaterial({ color: 0x6a5236, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.02, ROADZ + dz); m.receiveShadow = true; scene.add(m); }

  // ---------- forest ----------
  const log = makeLog(); log.position.set(0, 0, LOGZ); scene.add(log);
  const CAMXZ = [[4.2, 4.6], [3.6, 4.0], [3.9, 4.3], [-0.3, 3.9], [1.6, 3.6], [0.95, 2.7], [C1.x - 0.35, C1.z + 0.85], [-1.2, 5.2], [-0.9, 4.7]];
  { const r = rng(21); const spots = [];
    for (let i = 0; i < 260; i++) { const a = r() * Math.PI * 2, d = 3.4 + Math.pow(r(), 0.8) * 30; const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.abs(z - ROADZ) < 2.6) continue; if (z < -0.8 && z > ROADZ && Math.abs(x) < 7) continue; if (z > 0 && Math.abs(x) < 2.6 && z < 6) continue;
      if (spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 1.6)) continue; if (CAMXZ.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < 2.4)) continue; spots.push([x, z, i]); }
    for (const [x, z, i] of spots) { const tr = i % 3 === 0 ? makeBirch(5 + r() * 3, 50 + i) : makeForestPine(6 + r() * 5, 50 + i); tr.position.set(x, 0, z); tr.rotation.y = r() * 6; scene.add(tr); }
    for (let i = 0; i < 70; i++) { const a = r() * Math.PI * 2, d = 2.6 + r() * 9; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(z - ROADZ) < 2.0) continue; if (z < -0.8 && z > ROADZ && Math.abs(x) < 4.5) continue; if (z > 0 && Math.abs(x) < 2.4 && z < 5) continue;
      const b = i % 2 ? makeBush(80 + i, 0.5 + r() * 0.5) : makeFern(80 + i, 0.8 + r() * 0.6); b.position.set(x, 0, z); scene.add(b); }
    for (const [x, z, s] of [[-1.6, 1.2, 0.9], [-1.7, -0.3, 0.8], [-0.9, 1.8, 0.7], [2.5, 0.6, 1.0], [-2.3, 1.3, 1.0], [0.6, 2.5, 0.8], [2.8, 2.6, 0.9], [-2.0, -1.7, 0.9]]) { const f = makeFern(200 + x * 10, s); f.position.set(x, 0, z); scene.add(f); }
    [[-2.4, 1.9], [-2.7, -1.0], [2.7, -0.4], [2.9, 3.0], [-1.3, 2.7], [-3.0, 0.4]].forEach(([x, z], i) => { const p = makeRock(10 + i, 0.6 + hash(i) * 1.0); p.position.set(x, 0.0, z); scene.add(p); });
    const bigRock = makeRock(77, 2.2); bigRock.position.set(C1.x + 0.8, 0.02, C1.z - 0.5); scene.add(bigRock);
    for (const [x, z, s] of [[-1.75, 1.6, 0.8], [-1.95, 1.8, 0.6], [0.85, 1.55, 0.7], [-1.55, 0.4, 0.9], [2.4, 2.1, 0.8]]) { const m = makeBoletus(s); m.position.set(x, 0, z); m.rotation.y = x * 3; scene.add(m); } }
  const mushroom = makeBoletus(1.5); mushroom.position.copy(M0); scene.add(mushroom);
  // grass blades + flowers on the clearing
  const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
  { const N = 70000; const gr = new THREE.InstancedMesh(bladeG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }), N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(N); let n = 0; const greens = [0x5f8a34, 0x72a040, 0x4f7a2c, 0x83a84a, 0x6a9038];
    for (let i = 0; i < N * 3 && n < N; i++) { const x = -9 + r() * 18, z = -9 + r() * 18; if (Math.abs(z - ROADZ) < 1.75) continue; if (Math.abs(z - LOGZ) < 0.3 && Math.abs(x) < 1.35) continue;
      const near = Math.hypot(x - 0.2, z - 0.25) < 0.75; // shorter grass where the hero crouches
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, -0.01, z), q, V3(1, (near ? 0.06 : 0.1) + r() * (near ? 0.06 : 0.16), 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; }
    gr.count = n; gr.receiveShadow = true; scene.add(gr); }
  { const r = rng(5); const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.03, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 500); const m4 = new THREE.Matrix4(), col = new THREE.Color(); let nf = 0; const fc = [0xffffff, 0xffe066, 0xc77dff, 0xff6b6b, 0x74c0fc];
    for (let i = 0; i < 500; i++) { const x = -8 + r() * 16, z = -8 + r() * 16; if (Math.abs(z - ROADZ) < 1.8 || Math.hypot(x - 0.2, z - 0.3) < 2.6) continue; m4.makeTranslation(x, 0.14 + r() * 0.08, z); fl.setMatrixAt(nf, m4); fl.setColorAt(nf, col.setHex(fc[i % 5])); nf++; } fl.count = nf; scene.add(fl); }
  // clouds
  { const r = rng(9); const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false }); for (let i = 0; i < 12; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(6 + r() * 6, 2), cm); bl.position.set(k * 7 - 18 + r() * 4, r() * 4, r() * 5); bl.scale.y = 0.6; c.add(bl); } c.position.set(-300 + i * 55 + r() * 20, 80 + r() * 40, -380 - r() * 150); scene.add(c); } }

  // ---------- snake ----------
  const snake = makeSnake(); scene.add(snake.group);

  // ---------- hero ----------
  const hero = new Char3D({ smooth: true, coat: '#ef7a22', pants: '#4f5f3a', shoes: '#6a4426', sole: '#2a1d14', coatLen: 0, hair: '#5a321c', skin: '#f2c49b', shoeStripe: '#e8d24a' });
  scene.add(hero.group); hero.group.scale.setScalar(HS);
  const armSkin = hero.M.skin.clone(); const skinCol0 = armSkin.color.clone();
  // short sleeves: forearms in skin; the bitten (left) forearm + hand get their own material (turns purple / red)
  hero.elbows.forEach((el, i) => { el.children.forEach((c) => { if (c.isMesh) c.material = i === 1 ? armSkin : hero.M.skin; }); });
  hero.hands[1].children.forEach((c) => { if (c.isMesh) c.material = armSkin; });
  const foreL = hero.elbows[1].children.find((c) => c.isMesh && c.geometry.type !== 'SphereGeometry' && c.geometry.type !== 'CylinderGeometry'); const fistL = hero.hands[1].children[0];
  // t-shirt print + backpack
  { const pr = new THREE.Mesh(new THREE.CircleGeometry(0.075, 24), sm(0xfff2c8)); pr.position.set(0, 0.42, 0.172); hero.spine.add(pr); const pr2 = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.07, 3), sm(0x2f6a3a)); pr2.position.set(0, 0.425, 0.18); pr2.rotation.x = Math.PI / 2; pr2.rotation.y = 0; hero.spine.add(pr2); pr2.rotation.set(Math.PI / 2, 0, Math.PI); }
  const pack = makeBackpack(0x2f6a8a); pack.position.set(0, 0.36, -0.26); hero.spine.add(pack);
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 6, 20, Math.PI * 1.1), sm(0x1f4a62)); st.position.set(s * 0.13, 0.42, -0.02); st.rotation.set(0, Math.PI / 2, -0.25 + Math.PI * 0.45); hero.spine.add(st); }
  // jewelry on the left hand / forearm
  const watch = makeWatch(); watch.position.set(0, -0.265, 0); hero.elbows[1].add(watch);
  const brace = makeBracelet(); brace.position.set(0, -0.195, 0); hero.elbows[1].add(brace);
  const rings = [makeRing(0xe8302a), makeRing(0x3a8ae8)]; rings.forEach((r, i) => { r.position.set(-0.025 + i * 0.035, -0.115, 0.045); r.rotation.set(0.3, Math.PI / 2, 0); r.scale.setScalar(0.9); hero.hands[1].add(r); });
  // bite marks (two punctures + a red ring) on the back of the hand
  const bite = new THREE.Group(); { const fm = hero.hands[1].children[0]; fm.add(bite); bite.scale.set(1 / fm.scale.x, 1 / fm.scale.y, 1 / fm.scale.z);
    // fist = icosahedron r 0.075 (in fist-local units, before its scale); marks sit on its surface along the normal
    const nrm = V3(0.38, 0.05, 0.92).normalize(); const R = 0.075; const dm = sm(0x7a0a10, { roughness: 0.4 });
    const sc = V3(fm.scale.x, fm.scale.y, fm.scale.z); const at = (v) => v.clone().multiply(sc);
    const tng = V3(1, 0, 0).sub(nrm.clone().multiplyScalar(nrm.x)).normalize();
    for (const dx of [-0.017, 0.017]) { const n = nrm.clone().addScaledVector(tng, dx / R).normalize(); const d = new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 8), dm); d.position.copy(at(n.multiplyScalar(R + 0.001))); bite.add(d); }
    const rr = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 24), sm(0xd8404a, { roughness: 0.6 })); rr.position.copy(at(nrm.clone().multiplyScalar(R - 0.004))); rr.quaternion.setFromUnitVectors(V3(0, 0, 1), nrm); bite.add(rr); }
  // first aid + props
  const tq = makeTourniquet(); tq.position.set(0, -0.15, 0); hero.arms[1].add(tq);
  const tqHand = makeTourniquet(); tqHand.scale.setScalar(0.7); tqHand.rotation.x = Math.PI / 2; tqHand.position.set(0, -0.215, 0); hero.hands[0].add(tqHand);
  const splint = makeSplint(); hero.elbows[1].add(splint);
  const sling = makeSling(); sling.position.set(0, -0.1, 0); hero.elbows[1].add(sling);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 8, 40), sling.userData.m); strap.quaternion.setFromAxisAngle(V3(0, 0, 1), 0.55).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI / 2)); strap.scale.set(0.78, 1.42, 1); strap.position.set(0.0, 0.33, 0.0); hero.spine.add(strap);
  const stickHand = cyl(new THREE.Group(), 0.016, 0.014, 0.24, sm(0x9a6a3a, { roughness: 0.9 }), 0, 0, 0, 8); const stickG = stickHand.parent; stickHand.rotation.x = Math.PI / 2; stickG.position.set(0, -0.08, 0); hero.hands[0].add(stickG);
  const stickGround = cyl(scene, 0.016, 0.014, 0.24, sm(0x9a6a3a, { roughness: 0.9 }), -0.5, LOG.top + 0.012, LOGZ - 0.02, 8); stickGround.rotation.set(0, 0, Math.PI / 2);
  const phone = makePhone(); phone.position.set(0, -0.08, 0.088); phone.rotation.set(0, 0, 0); hero.hands[0].add(phone);
  // removed jewelry (world copies that fly onto the log)
  const flyW = makeWatch(), flyB = makeBracelet(), flyR = [makeRing(0xe8302a), makeRing(0x3a8ae8)]; for (const o of [flyW, flyB, ...flyR]) { o.scale.setScalar(HS); scene.add(o); }
  const spits = []; { const m = new THREE.MeshStandardMaterial({ color: 0x9cff3a, emissive: 0x2a6a00, emissiveIntensity: 0.5, roughness: 0.2 }); for (let i = 0; i < 8; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.012 + hash(i) * 0.01, 10, 8), m); scene.add(d); spits.push(d); } }

  // ---------- medic + ambulance ----------
  const medic = new Char3D({ smooth: true, coat: '#2a6fc8', pants: '#2a6fc8', shoes: '#1d1d22', sole: '#111111', coatLen: 0, hair: '#2a1a12', skin: '#e8b48a', cuff: '#f4f4f4' });
  { box(medic.spine, 0.1, 0.1, 0.02, sm(0xffffff), 0.1, 0.5, 0.165); box(medic.spine, 0.075, 0.022, 0.02, sm(0xe02a2a), 0.1, 0.5, 0.176); box(medic.spine, 0.022, 0.075, 0.02, sm(0xe02a2a), 0.1, 0.5, 0.176); }
  scene.add(medic.group); medic.group.scale.setScalar(HS); medic.hair.visible = false;
  { const capM = sm(0x2a6fc8); const c = new THREE.Mesh(new THREE.SphereGeometry(0.33, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), capM); c.position.set(0, 0.36, -0.01); c.scale.set(1.03, 1.0, 1.05); medic.head.add(c);
    const vis = box(medic.head, 0.36, 0.025, 0.18, capM, 0, 0.5, 0.29); vis.rotation.x = 0.2; const pl = box(medic.head, 0.09, 0.09, 0.02, sm(0xffffff), 0, 0.6, 0.3); pl.rotation.x = -0.35;
    const cr = box(medic.head, 0.06, 0.02, 0.025, sm(0xe02a2a), 0, 0.6, 0.31); cr.rotation.x = -0.35; const cr2 = box(medic.head, 0.02, 0.06, 0.025, sm(0xe02a2a), 0, 0.6, 0.31); cr2.rotation.x = -0.35;
    for (const [x, rz] of [[-0.15, 0.35], [-0.03, 0.05], [0.1, -0.25]]) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 12), sm(0x2a1a12)); sp.position.set(x, 0.43, 0.27); sp.rotation.set(2.2, 0, rz); medic.head.add(sp); } }
  const medBag = new THREE.Group(); { box(medBag, 0.3, 0.2, 0.14, sm(0xe8302a, { roughness: 0.5 }), 0, -0.16, 0, 0.03); box(medBag, 0.1, 0.03, 0.145, sm(0xffffff), 0, -0.14, 0); box(medBag, 0.03, 0.1, 0.145, sm(0xffffff), 0, -0.14, 0); const hdl = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI), sm(0x222222)); hdl.position.y = -0.06; medBag.add(hdl); shadowAll(medBag); }
  medBag.position.set(-0.1, -0.05, 0); medBag.rotation.y = Math.PI / 2; medic.hands[0].add(medBag);
  const van = makeAmbulance(); van.scale.setScalar(0.92); scene.add(van);
  // plasticine look for people + snake
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); const skip = new Set();
    for (const o of [watch, brace, ...rings, phone, flyW, flyB, ...flyR]) o.traverse((m) => { if (m.isMesh) skip.add(m.material); });
    for (const grp of [hero.group, medic.group, snake.head]) grp.traverse((o) => { if (!o.isMesh || o === hero.faceMesh || o === medic.faceMesh || done.has(o.material) || skip.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial || o.material.metalness > 0.3 || o.material.emissive?.r > 0.1 || o.material.isMeshBasicMaterial) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = grp === snake.head ? 3.0 : 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    snake.body.material.bumpMap = clayBump; snake.body.material.bumpScale = 3.0; snake.body.material.needsUpdate = true;
    for (const grp of [hero.group, medic.group]) grp.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.085), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 160); confetti.frustumCulled = false; { const c = new THREE.Color(); const cc = [0xffd21f, 0xe8302a, 0x3a8ae8, 0x3ac86a, 0xff7ad8]; for (let i = 0; i < 160; i++) confetti.setColorAt(i, c.setHex(cc[i % 5])); } scene.add(confetti);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  /* clamp NaN/Inf/over-bright pixels before bloom */
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2(1 / W, 1 / Hh) } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 px; varying vec2 vUv;
      bool ok(vec4 c) { return c.r == c.r && c.g == c.g && c.b == c.b && c.a == c.a && max(max(abs(c.r), abs(c.g)), abs(c.b)) < 6e4; }
      void main() { vec4 c = texture2D(tDiffuse, vUv);
        if (!ok(c)) { vec4 s = vec4(0.0); float n = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 ? 1.0 : i == 1 ? -1.0 : 0.0, i == 2 ? 1.0 : i == 3 ? -1.0 : 0.0) * px; vec4 q = texture2D(tDiffuse, vUv + o); if (ok(q)) { s += q; n += 1.0; } } c = n > 0.0 ? s / n : vec4(0.0, 0.0, 0.0, 1.0); }
        gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), c.a); }` }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), STYLE1_BLOOM, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  composer.addPass(makeSoftHighlights());
  const hud = new SnakeHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- hero helpers ----------
  const legIK = (i, target, poleDir) => { const L = hero.legs[i]; hero.group.updateMatrixWorld(true); const hip = L.getWorldPosition(V3(0, 0, 0)); ik2(L, hero.knees[i], 0.46, 0.44, target, hip.clone().add(poleDir), -1);
    hero.knees[i].getWorldQuaternion(_q1); hero.group.getWorldQuaternion(_q2); hero.feet[i].quaternion.copy(_q1.invert().multiply(_q2)); };
  const armIK = (ch, i, target, poleDir) => { const A = ch.arms[i]; ch.group.updateMatrixWorld(true); const sh = A.getWorldPosition(V3(0, 0, 0)); ik2(A, ch.elbows[i], 0.33, 0.33, target, sh.clone().add(poleDir), 1); };
  const place = (ch, p, yaw) => { ch.group.position.copy(p); ch.group.rotation.set(0, yaw, 0); };
  const talk = (t, on = true) => (on && Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const foreLW = (y = -0.15, z = 0.03) => { hero.group.updateMatrixWorld(true); return hero.elbows[1].localToWorld(V3(0, y, z)); };
  const crouchFeet = (base, yaw = 0) => [V3(-0.13, 0.085, 0.07), V3(0.13, 0.085, 0.07)].map((v) => v.applyAxisAngle(V3(0, 1, 0), yaw).add(base));
  const sitFeet = () => [V3(-0.11, 0.085, 0.36), V3(0.11, 0.085, 0.36)].map((v) => v.add(S0));
  const CROUCH = { spine: [0.72, 0, 0], head: [0.1, 0, 0], hipY: -0.5 };
  const SIT = { spine: [0.08, 0, 0], head: [0.05, 0, 0], hipY: -0.285 };

  // ---------- hero state ----------
  // returns { p, yaw, pose, feet (world targets or null), armL / armR: [target, pole] or null, face, extras }
  function heroHook(w) {
    const X = { tq: 0, tqHand: 0, purple: 0, swell: 0, spit: -1 };
    if (w < T_PANIC + 0.05) { // crouched at the mushroom
      const S = { p: H0.clone(), yaw: 0, pose: { ...CROUCH }, feet: crouchFeet(H0), X };
      if (w < T_BITE) { const k = smooth(seg(w, 0.0, 0.55)); S.armL = [vl(HAND_REACH.clone().add(V3(-0.08, 0.12, -0.1)), HAND_REACH, k), V3(0.6, -0.1, -0.4)]; S.pose.head = [0.45, -0.25, 0]; S.face = { eyes: 'open', mouth: 'smile', brow: null }; }
      else if (w < 1.0) { const k = easeOutBack(seg(w, T_BITE + 0.04, 0.95), 1.6); S.armL = [vl(HAND_REACH, HOLD, k), V3(0.7, -0.3, -0.3)]; S.pose.spine = [lerp(0.5, 0.2, k), 0, 0]; S.pose.head = [lerp(0.45, 0.1, k), lerp(-0.25, 0.3, k), 0]; S.face = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      else { const tr = Math.sin(w * 40) * 0.006; S.armL = [HOLD.clone().add(V3(tr, tr, 0)), V3(0.7, -0.3, -0.3)]; S.armR = ['FORE', V3(-0.6, -0.4, -0.1)]; S.pose.spine = [0.2, 0, 0]; S.pose.head = [0.25, 0.35, 0]; S.face = { eyes: 'wide', mouth: w < 1.7 ? 'o' : 'wavy', brow: 'up' }; }
      return S;
    }
    if (w < 2.62) { // stand up
      const k = smooth(seg(w, T_PANIC + 0.05, 2.62));
      return { p: H0.clone(), yaw: 0, pose: { spine: [lerp(0.2, 0.05, k), 0, 0], head: [lerp(0.25, -0.15, k), 0, 0], hipY: lerp(-0.45, 0, k) }, feet: k < 0.97 ? crouchFeet(H0) : null, armL: [vl(HOLD, V3(0.25, 1.75, 0.2), k), V3(0.7, -0.3, -0.3)], face: { eyes: 'wide', mouth: 'scream', brow: 'up' }, X };
    }
    if (w < 4.1) { // run in a circle, waving the bitten hand
      const u = seg(w, 2.62, 4.1); const a0 = Math.atan2(H0.z - CC.z, H0.x - CC.x); const a = a0 + smooth(u) * Math.PI * 2; const p = V3(CC.x + Math.cos(a) * CR, Math.abs(Math.sin(w * 13)) * 0.05, CC.z + Math.sin(a) * CR);
      if (u > 0.92) p.lerp(H0, smooth(seg(u, 0.92, 1)));
      const yaw = Math.atan2(-Math.sin(a), Math.cos(a)) + (u < 0.06 ? 0 : 0); const wp = walkPose(w * 15, 0.55, 0.7);
      return { p, yaw: angLerp(angLerp(0, yaw, smooth(seg(u, 0, 0.08))), 0, smooth(seg(u, 0.92, 1))), pose: { ...wp, armL: [2.7 + Math.sin(w * 22) * 0.35, 0.4, 0], elbowL: 0.4, armR: [2.4 + Math.sin(w * 19 + 1) * 0.5, 0.5, 0], elbowR: 0.5, spine: [0.15, 0, 0], head: [-0.2, Math.sin(w * 9) * 0.4, 0] }, face: { eyes: 'wide', mouth: 'scream', brow: 'up' }, X };
    }
    // standing at H0, facing the camera
    const S = { p: H0.clone(), yaw: 0, pose: { spine: [0.04, 0, 0], head: [0.05, 0, 0] }, X };
    if (w < T_SUCK - 0.1) { // tourniquet
      const toPocket = smooth(seg(w, 4.4, 4.8)) * (1 - smooth(seg(w, 4.95, 5.3)));
      const reach = smooth(seg(w, 5.0, 5.55)); const pull = smooth(seg(w, T_TIE, T_TIE + 0.5));
      X.tqHand = w > 4.82 && w < 5.6 ? 1 : 0; X.tq = w >= 5.6 ? lerp(1.35, 1.03, pull) : 0; X.purple = smooth(seg(w, 6.4, 7.6));
      S.pose.armL = [0.45, 0.42, 0]; S.pose.elbowL = 0.35;
      hero.group.position.copy(S.p); hero.group.rotation.set(0, 0, 0); hero.pose(S.pose); hero.group.updateMatrixWorld(true);
      const pocket = hero.hips.localToWorld(V3(-0.34, -0.05, 0.12)); const upper = hero.arms[1].localToWorld(V3(0.02, -0.15, 0.13)); const away = upper.clone().add(V3(-0.15, -0.03, 0.12));
      let tgt = hero.spine.localToWorld(V3(-0.33, 0.02, 0.1)).lerp(pocket, toPocket); if (reach > 0) tgt = tgt.lerp(upper, reach); if (pull > 0 && w < T_TIE + 0.75) tgt = upper.clone().lerp(away, Math.sin(seg(w, T_TIE, T_TIE + 0.6) * Math.PI));
      if (w > T_TIE + 0.6) tgt = upper.clone().lerp(hero.spine.localToWorld(V3(-0.33, 0.02, 0.1)), smooth(seg(w, T_TIE + 0.6, T_SUCK - 0.1)));
      S.armR = [tgt, V3(-0.5, -0.4, -0.3)];
      S.face = w < 5.4 ? { eyes: 'open', mouth: 'flat', brow: 'angry' } : w < T_TIE + 0.5 ? { eyes: 'squeeze', mouth: 'wavy', brow: 'angry' } : { eyes: 'open', mouth: 'flat', brow: 'worried' };
      return S;
    }
    X.tq = 1.03; X.purple = 1;
    if (w < T_FILM0) { // suck + spit
      const k = smooth(seg(w, T_SUCK - 0.1, T_SUCK + 0.3)) * (1 - smooth(seg(w, T_SPIT - 0.08, T_SPIT + 0.15)) * 0.45);
      S.pose.armL = [0.45, 0.42, 0]; S.pose.elbowL = 0.35; hero.group.position.copy(S.p); hero.group.rotation.set(0, 0, 0); hero.pose(S.pose); hero.group.updateMatrixWorld(true);
      const bob = w < T_SPIT ? Math.sin(w * 16) * 0.012 : 0; const mouth = hero.head.localToWorld(V3(0.05, 0.1 + bob / HS, 0.58)); const rest = hero.arms[1].localToWorld(V3(0.05, -0.62, 0.3));
      S.armL = [rest.lerp(mouth, k), V3(0.6, -0.5, 0.1)]; S.armR = [foreLW(-0.17, 0.0).add(V3(-0.03, 0.15, 0.04)).lerp(hero.spine.localToWorld(V3(-0.4, -0.08, 0.2)), smooth(seg(w, T_SUCK - 0.1, T_SUCK + 0.2))), V3(-0.6, -0.4, -0.1)]; S.pose.head = [0.18 + bob * 4, 0, 0];
      S.face = w < T_SPIT ? { eyes: 'squeeze', mouth: 'o', brow: 'up' } : { eyes: 'squeeze', mouth: 'blow', brow: 'angry' }; X.spit = w - T_SPIT;
      return S;
    }
    if (w < T_FILM1 + 0.05) { // «like in the movies»: heroic pose
      S.pose = { spine: [-0.05, 0.15, 0], head: [0.0, 0.25, 0.1], armR: [2.9, 0.35, 0], elbowR: 0.25, armL: [0.5, 0.5, 0], elbowL: 0.3, legR: [0.15, 0.18], legL: [-0.1, 0.18] };
      S.face = { eyes: 'half', mouth: 'grin', brow: 'angry' }; return S;
    }
    // reality: looks at the swollen purple arm
    X.swell = smooth(seg(w, 10.6, 12.8)); const k = smooth(seg(w, T_FILM1, T_FILM1 + 0.4));
    S.pose = { spine: [0.1, 0.1, 0], head: [lerp(-0.2, 0.35, k), lerp(0.2, 0.25, k), 0], armL: [lerp(0.5, 1.15, k), lerp(0.5, 0.25, k), 0], elbowL: 0.35, armR: [0.25, 0.2, 0], elbowR: 0.6 };
    S.face = w < 12.0 ? { eyes: 'open', mouth: 'o', brow: 'worried' } : { eyes: 'wide', mouth: 'wavy', brow: 'worried' };
    return S;
  }
  function heroGood(t) {
    const X = { tq: 0, tqHand: 0, purple: 0, swell: 0, spit: -1, splint: 0, wraps: 0, sling: 0, stickHand: 0, stickGround: 1, phone: 0, jewel: [1, 1, 1, 1] };
    if (t < T_SIT) { const S = heroHook(R0); S.X = Object.assign(X, {}); return S; }
    if (t < 16.95) { // crouch -> sit on the log
      const k = smooth(seg(t, T_SIT, 16.95)); const p = vl(H0, S0, k); p.y = Math.sin(k * Math.PI) * 0.04;
      const cf = crouchFeet(H0), sf = sitFeet(); const feet = cf.map((f, i) => { const q = vl(f, sf[i], smooth(seg(k, i * 0.25, 0.6 + i * 0.25))); q.y += Math.sin(seg(k, i * 0.25, 0.6 + i * 0.25) * Math.PI) * 0.06; return q; });
      return { p, yaw: 0, pose: { spine: [lerp(0.2, 0.08, k), 0, 0], head: [lerp(0.25, 0.05, k), lerp(0.35, 0, k), 0], hipY: lerp(-0.5, -0.285, k) }, feet, armL: [vl(HOLD, S0.clone().add(V3(0.13, 0.62, 0.34)), k), V3(0.7, -0.3, -0.3)], armR: ['FORE', V3(-0.6, -0.4, -0.1)], face: { eyes: 'open', mouth: 'o', brow: 'worried' }, X };
    }
    const S = { p: S0.clone(), yaw: 0, pose: { ...SIT }, feet: sitFeet(), X }; const LAP = S0.clone().add(V3(0.13, 0.62, 0.34));
    const breathe = Math.sin((t - 16.9) * Math.PI * 2 / 1.6);
    S.pose.armL = [0.5, 0.2, 0]; S.pose.elbowL = 1.3;
    if (t < T_STICK) { // calm down, breathe
      S.pose.spine = [0.06 - breathe * 0.03, 0, 0]; S.pose.head = [0.05 - breathe * 0.05, 0, 0];
      S.armL = null; S.armR = ['FORE', V3(-0.6, -0.4, -0.1)]; S.look = { p: 'BITE', k: 0.75 * smooth(seg(t, 16.9, 17.4)), tilt: 0.08 };
      S.face = t < 17.25 ? { eyes: 'open', mouth: 'flat', brow: 'worried' } : t < 18.4 ? { eyes: 'closed', mouth: breathe < 0 ? 'blow' : 'flat', brow: null } : { eyes: 'half', mouth: 'flat', brow: null };
      return S;
    }
    X.stickGround = t < 19.95 ? 1 : 0; X.stickHand = t >= 19.95 && t < T_FIX ? 1 : 0; X.splint = t >= T_FIX ? 1 : 0; X.wraps = smooth(seg(t, 20.55, 21.2)); X.sling = smooth(seg(t, T_SLING, 22.35));
    if (t < 23.3) { // splint + sling
      S.face = { eyes: 'open', mouth: 'flat', brow: null }; S.pose.head = [0.3, 0, 0];
      const lean = Math.sin(seg(t, 19.5, 20.2) * Math.PI) * 0.35; S.pose.spine = [0.08 + lean, 0, 0];
      hero.group.position.copy(S.p); hero.group.rotation.set(0, 0, 0); hero.pose(S.pose); hero.group.updateMatrixWorld(true);
      const rest = hero.spine.localToWorld(V3(-0.37, 0.05, 0.17)); const grab = stickGround.position.clone().add(V3(0, 0.06, 0)); const fore = foreLW(-0.12, 0.08);
      let tgt; if (t < 19.95) tgt = rest.clone().lerp(grab, smooth(seg(t, T_STICK, 19.9))); else if (t < T_FIX) tgt = grab.clone().lerp(fore, smooth(seg(t, 19.95, T_FIX)));
      else if (t < 21.3) tgt = fore.clone().add(V3(Math.sin(t * 12) * 0.03, Math.cos(t * 12) * 0.03, 0.02)); else if (t < 22.4) tgt = fore.clone().lerp(hero.spine.localToWorld(V3(-0.05, 0.6, 0.2)), Math.sin(seg(t, 21.6, 22.4) * Math.PI)); else tgt = fore.clone().lerp(rest, smooth(seg(t, 22.4, 23.0)));
      S.armR = [tgt, V3(-0.6, -0.4, -0.1)]; if (t > 22.6) S.face = { eyes: 'open', mouth: 'smile', brow: null };
      S.look = t < 19.95 ? { p: vl(foreLW(-0.17, 0.0), grab, smooth(seg(t, T_STICK - 0.1, 19.7))), k: 1, tilt: 0.1 } : { p: 'BITE', k: 1, tilt: 0.1 };
      return S;
    }
    X.splint = 1; X.wraps = 1; X.sling = 1;
    if (t < 30.0) { // take off the jewelry, then swelling
      X.jewel = [t < T_RING ? 1 : 0, t < T_RING + 0.12 ? 1 : 0, t < T_BRACE ? 1 : 0, t < T_WATCH ? 1 : 0]; X.swell = smooth(seg(t, T_SWELL, 29.2));
      S.pose.head = [0.4, 0, 0]; S.look = { p: 'BITE', k: 1, tilt: t > T_SWELL ? -0.12 * smooth(seg(t, T_SWELL, 28.3)) : 0.1 }; S.pose.spine = [0.1 + 0.025 * Math.sin(t * 3.9), 0, 0]; hero.group.position.copy(S.p); hero.group.rotation.set(0, 0, 0); hero.pose(S.pose); hero.group.updateMatrixWorld(true);
      const rest = hero.spine.localToWorld(V3(-0.37, 0.05, 0.17)); const OUT = V3(-0.55, 0.45, 0.7).normalize().multiplyScalar(0.17); const fist = hero.hands[1].localToWorld(V3(0, -0.06, 0)).add(OUT); const br = hero.elbows[1].localToWorld(V3(0, -0.2, 0)).add(OUT); const wt = hero.elbows[1].localToWorld(V3(0, -0.27, 0)).add(OUT);
      const keys = [[23.6, rest], [24.1, fist], [T_RING + 0.15, fist.clone().add(V3(-0.02, 0.02, 0.07))], [24.55, br], [T_BRACE + 0.1, br.clone().add(V3(-0.02, 0.02, 0.08))], [25.25, wt], [T_WATCH + 0.12, wt.clone().add(V3(-0.02, 0.02, 0.08))], [26.3, rest]];
      let tgt = rest; for (let i = 0; i < keys.length - 1; i++) if (t >= keys[i][0] && t < keys[i + 1][0]) tgt = keys[i][1].clone().lerp(keys[i + 1][1], smooth(seg(t, keys[i][0], keys[i + 1][0])));
      S.armR = [tgt, V3(-0.6, -0.4, -0.1)];
      S.face = t < 26.3 ? { eyes: 'open', mouth: 'flat', brow: null } : t < T_SWELL ? { eyes: 'open', mouth: 'smile', brow: null } : { eyes: 'wide', mouth: 'o', brow: 'up' };
      return S;
    }
    X.jewel = [0, 0, 0, 0]; X.swell = 1;
    if (t < T_DESC + 2.4) { // phone call
      X.phone = t > T_PHONE ? 1 : 0; S.pose.head = [0.0, 0.05, 0];
      hero.group.position.copy(S.p); hero.group.rotation.set(0, 0, 0); hero.pose(S.pose); hero.group.updateMatrixWorld(true);
      const rest = hero.spine.localToWorld(V3(-0.37, 0.05, 0.17)); const pocket = hero.hips.localToWorld(V3(-0.34, -0.05, 0.14)); const ear = hero.head.localToWorld(V3(-0.5, 0.02, 0.04)); const front = hero.spine.localToWorld(V3(-0.12, 0.45, 0.42));
      let tgt = rest; if (t < T_PHONE) tgt = rest.clone().lerp(pocket, smooth(seg(t, 30.0, 30.35))); else if (t < 31.6) tgt = pocket.clone().lerp(front, smooth(seg(t, T_PHONE, 30.8))); else tgt = front.clone().lerp(ear, smooth(seg(t, 31.6, 32.0)));
      S.armR = [tgt, V3(-0.6, -0.5, -0.2)]; const talking = t > 32.3 && t < 35.3;
      S.face = { eyes: 'open', mouth: talk(t, talking), brow: talking ? 'up' : null }; if (t < 31.6) S.pose.head = [0.35, 0.1, 0];
      S.look = t < 30.3 ? { p: 'BITE', k: 1 - smooth(seg(t, 30.0, 30.3)) } : t < 31.75 ? { p: 'PHONE', k: smooth(seg(t, 30.3, 30.6)) * (1 - smooth(seg(t, 31.55, 31.75))) } : null;
      return S;
    }
    // waiting, waving, congratulations
    S.face = { eyes: 'open', mouth: 'smile', brow: null };
    hero.group.position.copy(S.p); hero.group.rotation.set(0, 0, 0); hero.pose(S.pose); hero.group.updateMatrixWorld(true);
    const rest = hero.spine.localToWorld(V3(-0.37, 0.05, 0.17));
    if (t > 38.6 && t < 40.2) { const wv = smooth(seg(t, 38.6, 38.9)) * (1 - smooth(seg(t, 39.9, 40.2))); S.armR = [rest.clone().lerp(hero.spine.localToWorld(V3(-0.5, 1.15 + Math.sin(t * 14) * 0.05, 0.1 + Math.sin(t * 14) * 0.08)), wv), V3(-0.5, -0.4, -0.3)]; S.pose.head = [-0.1, -0.5, 0]; S.face = { eyes: 'open', mouth: 'open', brow: 'up' }; }
    else if (t >= 40.2) { const k = smooth(seg(t, 40.4, 40.8)); S.armR = [rest.clone().lerp(hero.spine.localToWorld(V3(-0.38, 0.95, 0.35)), k), V3(-0.5, -0.4, -0.4)]; S.face = { eyes: 'happy', mouth: 'grin' }; S.pose.head = [-0.05, lerp(0, 0.35, smooth(seg(t, 41.6, 42.2))), 0]; X.thumb = k; }
    else S.armR = [rest, V3(-0.5, -0.4, -0.3)];
    return S;
  }
  function applyHero(S, t) {
    place(hero, S.p, S.yaw); hero.pose(S.pose); hero.setFace(S.face); hero.group.updateMatrixWorld(true);
    if (S.feet) { const F = V3(0, 0, 1).applyAxisAngle(V3(0, 1, 0), S.yaw); for (const i of [0, 1]) legIK(i, S.feet[i], F.clone().add(V3(0, 0.3, 0)).add(V3(i ? 0.15 : -0.15, 0, 0).applyAxisAngle(V3(0, 1, 0), S.yaw))); }
    if (S.armL) armIK(hero, 1, S.armL[0], S.armL[1].clone().applyAxisAngle(V3(0, 1, 0), S.yaw));
    if (S.armR) { const tg = S.armR[0] === 'FORE' ? foreLW(-0.17, 0.0).add(V3(-0.03, 0.15, 0.04)) : S.armR[0]; armIK(hero, 0, tg, S.armR[1].clone().applyAxisAngle(V3(0, 1, 0), S.yaw)); }
    if (S.look && S.look.k > 0) { hero.group.updateMatrixWorld(true); const L = S.look.p;
      const p = L === 'BITE' ? hero.hands[1].localToWorld(V3(0, -0.06, 0.03)) : L === 'PHONE' ? phone.getWorldPosition(V3(0, 0, 0)) : L;
      lookHead(p, S.look.k, S.look.tilt || 0); }
  }
  // turn the head (face) toward a world point: nod/turn in the spine frame, blended by k
  function lookHead(p, k, tilt = 0) {
    const hc = hero.spine.localToWorld(V3(0, 0.7 + 0.3, 0)); const d = p.clone().sub(hc);
    d.applyQuaternion(hero.spine.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
    const turn = clamp(Math.asin(clamp(d.x, -1, 1)), -1.0, 1.0); const nod = clamp(Math.atan2(-d.y, Math.max(0.12, d.z)) * 0.8, -0.3, 0.55);
    hero.head.rotation.x = lerp(hero.head.rotation.x, nod, k); hero.head.rotation.y = lerp(hero.head.rotation.y, turn, k); hero.head.rotation.z = lerp(hero.head.rotation.z, tilt, k);
  }

  // ---------- snake state ----------
  const dirStrike = BITE.clone().sub(HR0).normalize();
  const C1HEAD = V3(C1.x - 0.12, 0.24, C1.z + 0.12), C1DIR = V3(-0.75, 0, 0.66).normalize();
  function snakeAt(ts) { // returns { pts, jaw, tongue, fang, drip }
    const flick = (t, a = 1) => { const u = (t * 1.7) % 1; return u < 0.35 ? Math.sin(u / 0.35 * Math.PI) * a : 0; };
    const hiss = (t) => 0.12 + 0.1 * Math.max(0, Math.sin(t * 5));
    const coil0 = (hp, hd) => coilSpine(C0, null, 1, hp, hd);
    if (ts < T_REW1) { const w = wsOf(ts);
      if (w < 0.5) { const sway = Math.sin(w * 9) * 0.015; const back = smooth(seg(w, 0.25, 0.5)) * 0.06; const hp = HR0.clone().add(V3(back, sway + back * 0.4, 0)); return { pts: coil0(hp, V3(-1, 0, -0.2)), jaw: 0.15 + 0.85 * smooth(seg(w, 0.1, 0.42)), tongue: w < 0.12 ? flick(w + 0.1) : 0, fang: smooth(seg(w, 0.12, 0.4)), drip: 1 }; }
      if (w < T_BITE) { const k = easeIn(seg(w, 0.5, T_BITE)); const a = HR0.clone().add(V3(0.06, 0.024, 0)); const b = BITE.clone().addScaledVector(dirStrike, -0.215); return { pts: coil0(vl(a, b, k), vl(V3(-1, 0, -0.2), dirStrike, k)), jaw: 1, tongue: 0, fang: 1, drip: 1 }; }
      if (w < 0.92) { const b = BITE.clone().addScaledVector(dirStrike, -0.205); b.y += Math.sin(w * 60) * 0.005; return { pts: coil0(b, dirStrike), jaw: 0.42, tongue: 0, fang: 1, drip: 0 }; }
      if (w < 2.3) { const k = easeOut(seg(w, 0.92, 1.3)); const b = BITE.clone().addScaledVector(dirStrike, -0.205); const hp = vl(b, HR0, k); hp.y += Math.sin(w * 7) * 0.01 * k; return { pts: coil0(hp, vl(dirStrike, V3(-1, 0, -0.2), k)), jaw: lerp(0.42, hiss(w), k), tongue: w > 1.35 ? flick(w) : 0, fang: lerp(1, 0, k), drip: 0 }; }
      // crawls away to C1
      return crawl(w - 2.3);
    }
    if (ts < T_SIT) { const w = R0 + (ts - T_REW1); return { pts: coil0(HR0.clone().add(V3(0, Math.sin(w * 7) * 0.01, 0)), V3(-1, 0, -0.2)), jaw: hiss(w), tongue: flick(w), fang: 0, drip: 0 }; }
    return crawl(ts - T_SIT, ts);
    function crawl(u, tt = u) {
      const D = 1.5; const k = smooth(seg(u, 0.1, D)); const start = HR0.clone().setY(0.05), end = C1HEAD.clone().setY(0.05);
      const hd = end.clone().sub(start).normalize(); const hp = vl(start, end, k);
      const sl = slitherSpine(hp, hd, u, 0.08 * (1 - seg(u, D - 0.2, D)));
      const rise = smooth(seg(u, 0.0, 0.12)); // first frames: blend from the raised coil
      const cB = coil0(HR0, V3(-1, 0, -0.2)); let pts = sl.map((p, i) => vl(cB[i], p, rise));
      const ck = smooth(seg(u, D - 0.1, D + 0.5)); if (ck > 0) { const cE = coilSpine(C1, null, 1, C1HEAD, C1DIR); pts = pts.map((p, i) => vl(p, cE[i], ck)); }
      return { pts, jaw: ck > 0.5 ? hiss(tt) * 0.8 : 0.05, tongue: flick(tt + 0.3, ck > 0.5 ? 1 : 0.7), fang: 0, drip: 0 };
    }
  }

  return {
    render(t) {
      const ts = DBT ?? t; const hook = ts < T_REW1; const w = hook ? wsOf(ts) : null; const frozen = hook && ts > T_FREEZE;
      // ---------- hero ----------
      const S = hook ? heroHook(w) : heroGood(ts); const X = S.X;
      applyHero(S, ts);
      tq.visible = X.tq > 0; tq.scale.setScalar(X.tq || 1); tqHand.visible = !!X.tqHand;
      const pur = X.purple || 0, sw = X.swell || 0;
      armSkin.color.copy(skinCol0).lerp(new THREE.Color(hook ? 0x8a5aa8 : 0xe8806a), hook ? pur * 0.75 : sw * 0.55);
      const swS = 1 + sw * (hook ? 0.22 : 0.28); fistL.scale.set(swS, 1.2 * (1 + sw * 0.1), 0.95 * swS); if (foreL) foreL.scale.set(1 + sw * 0.18, 1, 1 + sw * 0.18);
      bite.visible = hook ? w >= T_BITE : true;
      const jw = X.jewel || [1, 1, 1, 1]; rings[0].visible = !!jw[0]; rings[1].visible = !!jw[1]; brace.visible = !!jw[2]; watch.visible = !!jw[3];
      splint.visible = !!X.splint; splint.userData.wraps.forEach((wr) => { wr.visible = (X.wraps || 0) > 0.01; wr.scale.set(1 + sw * 0.08, Math.max(0.01, X.wraps || 0), 1.1 + sw * 0.08); });
      sling.visible = (X.sling || 0) > 0.01; sling.scale.setScalar(Math.max(0.01, X.sling || 0)); strap.visible = sling.visible; strap.scale.set(0.78, 1.42 * Math.max(0.01, X.sling || 0), 1);
      stickG.visible = !!X.stickHand; stickGround.visible = X.stickGround === undefined ? true : !!X.stickGround; phone.visible = !!X.phone;
      // thumbs-up: rotate the right hand
      hero.hands[0].rotation.set(X.thumb ? -0.4 * X.thumb : 0, 0, X.thumb ? 1.2 * X.thumb : 0);
      // flying jewelry (good branch)
      { hero.group.updateMatrixWorld(true);
        const fl = (o, t0, from, to, rot) => { if (hook || ts < t0) { o.visible = false; return; } o.visible = true; const u = clamp((ts - t0) / 0.55); const p = vl(from, to, easeOut(u)); p.y += Math.sin(u * Math.PI) * 0.25 * (1 - u * 0.4); if (u >= 1) p.copy(to); o.position.copy(p); o.rotation.set(rot[0] + (1 - u) * 5, rot[1] + (1 - u) * 3, rot[2]); };
        const LT = (x, dy) => V3(x, LOG.top + dy, LOGZ);
        fl(flyR[0], T_RING, hero.hands[1].localToWorld(V3(-0.025, -0.115, 0.045)), LT(0.36, 0.006), [Math.PI / 2, 0, 0.3]); fl(flyR[1], T_RING + 0.12, hero.hands[1].localToWorld(V3(0.01, -0.115, 0.045)), LT(0.45, 0.006), [Math.PI / 2, 0, -0.5]);
        fl(flyB, T_BRACE, hero.elbows[1].localToWorld(V3(0, -0.195, 0)), LT(0.62, 0.014), [0, 0.3, 0]); fl(flyW, T_WATCH, hero.elbows[1].localToWorld(V3(0, -0.265, 0)), LT(0.86, 0.029), [0, -0.2, 0]); }
      // spit drops
      { const u = X.spit ?? -1; hero.group.updateMatrixWorld(true); const mo = hero.head.localToWorld(V3(0, 0.12, 0.3)); spits.forEach((d, i) => { const k = u - i * 0.02; d.visible = hook && k > 0 && k < 0.5; if (!d.visible) return; const v = V3((hash(i) - 0.5) * 0.8, 0.5 + hash(i * 3) * 0.6, 1.2 + hash(i * 7)); d.position.copy(mo).addScaledVector(v, k).add(V3(0, -2.5 * k * k, 0)); }); }
      // ---------- snake ----------
      const sn = snakeAt(ts); snake.update(sn.pts, sn);
      snake.group.visible = true;
      // ---------- ambulance + medic ----------
      const vanOn = !hook && ts > T_WAIT - 0.3; van.visible = vanOn; medic.group.visible = !hook && ts > T_STOPV + 0.05;
      let vx = -40; if (vanOn) { const T0 = T_WAIT - 0.3, D = T_STOPV - T0; const u = clamp((ts - T0) / D); vx = VAN_STOP - 30 * Math.pow(1 - u, 2); }
      van.position.set(vx, 0, ROADZ); van.rotation.y = 0; van.userData.wheels.forEach((wh) => { wh.rotation.z = -(vx + 40) / 0.4; });
      van.userData.beacons.forEach((b, i) => { const on = Math.sin(ts * 14 + i * Math.PI) > 0; b.material.emissiveIntensity = on ? 2.4 : 0.15; });
      if (medic.group.visible) { const P = [V3(-0.2, 0, ROADZ - 1.3), V3(-1.75, 0, ROADZ - 1.15), V3(-1.8, 0, ROADZ + 1.15), V3(1.85, 0, -1.55), V3(1.78, 0, -0.25), MED_END]; P.L = pathLen(P); const d = clamp((ts - (T_STOPV + 0.1)) * 3.4, 0, P.L); const { p, dir } = pathAt(P, d);
        const walking = d < P.L - 0.001; const yaw = walking ? Math.atan2(dir.x, dir.z) : angLerp(Math.atan2(dir.x, dir.z), -0.45, smooth(seg(ts, 42.3, 42.7)));
        place(medic, p, yaw); medic.pose(walking ? { ...walkPose(d * 5.2, 0.6, 0.6), spine: [0.15, 0, 0] } : { armL: [0.1, 0.35, 0], elbowL: 0.15, head: [0, 0.2, 0] });
        if (!walking) { const wv = smooth(seg(ts, 42.8, 43.1)); if (wv > 0) { medic.group.updateMatrixWorld(true); const rest = medic.hands[1].getWorldPosition(V3(0, 0, 0)); armIK(medic, 1, rest.lerp(medic.spine.localToWorld(V3(0.55, 1.12 + Math.sin(ts * 12) * 0.04, 0.12 + Math.sin(ts * 12) * 0.07)), wv), V3(0.5, -0.4, -0.3).applyAxisAngle(V3(0, 1, 0), yaw)); } }
        medic.setFace(walking ? { eyes: 'open', mouth: 'flat', brow: 'angry' } : { eyes: 'happy', mouth: 'grin' }); }
      // confetti
      { const on = !hook && ts > T_CONGR - 0.05; confetti.visible = on; if (on) { for (let i = 0; i < 160; i++) { const u = ((ts - T_CONGR) * 0.32 + hash(i * 2.3)) % 1; const x = -1.4 + hash(i) * 3.6, z = -1.6 + hash(i * 7) * 3.4; m4.compose(tmp.set(x + Math.sin(ts * 2 + i) * 0.25, 3.0 - u * 3.2, z), qq.setFromEuler(new THREE.Euler(ts * 3 + i, ts * 2 + i * 2, 0)), V3(1, 1, 1)); confetti.setMatrixAt(i, m4); } confetti.instanceMatrix.needsUpdate = true; } }
      if (!frozen && Math.abs(Math.sin(t * 1.3)) > 0.995 && S.face && S.face.eyes === 'open') hero.setFace({ eyes: 'closed' });

      // ---------- camera ----------
      hero.group.updateMatrixWorld(true); snake.group.updateMatrixWorld(true);
      const FACE = hero.head.localToWorld(V3(0, 0.3, 0.05)), CHEST = hero.spine.localToWorld(V3(0, 0.45, 0.17)), BIT = hero.hands[1].localToWorld(V3(0, -0.06, 0)), SNHp = snake.headWorld(0.12, 0.02, 0);
      const A = (v) => v.toArray();
      const resolve = {
        SNH: () => A(SNHp), BITEP: () => A(BITE), PULL: () => A(CHEST.clone().lerp(SNHp, 0.45)),
        RUN: () => [CHEST.x, 0.95, CHEST.z],
        UPPER: () => A(hero.arms[1].localToWorld(V3(0, -0.12, 0)).lerp(FACE, 0.3)), MOUTH: () => A(hero.head.localToWorld(V3(0, 0.12, 0.3))),
        HERO: () => A(CHEST.clone().lerp(FACE, 0.5)), ARM: () => A(foreLW(-0.17, 0.0).lerp(FACE, 0.2)),
        HB: () => A(BIT.clone().lerp(FACE, 0.32)),
        CALL: () => A(phone.visible ? FACE.clone().lerp(phone.getWorldPosition(V3(0, 0, 0)), 0.45) : FACE.clone().lerp(CHEST, 0.3)),
        SNC: () => A(SNHp.clone().lerp(V3(C1.x, 0.08, C1.z), 0.5)),
        VAN: () => A(V3(Math.max(-2.2, van.position.x), 1.1, ROADZ).lerp(CHEST, 0.6)),
        FIN: () => A(CHEST.clone().lerp(CHEST.clone().lerp(MED_END.clone().setY(CHEST.y), 0.5), smooth(seg(ts, 42.0, 42.9)))),
      };
      const camAt = makeCam(resolve); const ct = camTime(ts);
      const [cp1, ct1, fov] = camAt(ct, ts); const tp = Math.max(0, ts - 1 / 30); const [cp0, ct0, fov0] = camAt(camTime(tp), tp);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      // shake: bite, panic
      const shake = hook && !frozen ? wobble(w, T_BITE, 9, 6) * 0.018 + (w > T_PANIC && w < 4.1 ? Math.sin(t * 41) * 0.006 : 0) : 0;
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      // motion blur on whips only
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); { const L = vel.length(); if (L < 0.012) vel.set(0, 0); else vel.setLength(Math.min(0.07, (L - 0.012) * 1.2)); }
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 2.5 || (ts > T_REW1 - 0.05 && ts < T_REW1 + 0.05)) vel.set(0, 0);
      blur.enabled = !DBG && vel.length() > 0.003 && !frozen; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      // ---------- grade ----------
      grade.uniforms.time.value = t; const pz = ts > T_FREEZE && ts < T_REW1 ? smooth(seg(ts, T_FREEZE, T_FREEZE + 0.12)) * (1 - smooth(seg(ts, T_REW0, T_REW0 + 0.1))) : 0;
      grade.uniforms.sat.value = 1.14 - pz * 0.8; grade.uniforms.tint.value.set(1 + pz * 0.04, 1 + pz * 0.02, 1 - pz * 0.02);
      grade.uniforms.vhs.value = ts > T_REW0 - 0.03 && ts < T_REW1 ? 1 : 0;
      grade.uniforms.film.value = hook ? smooth(seg(w, T_FILM0, T_FILM0 + 0.15)) * (1 - smooth(seg(w, T_FILM1 - 0.05, T_FILM1 + 0.08))) : 0;
      grade.uniforms.danger.value = hook ? smooth(seg(w, 10.3, 10.8)) * 0.55 * (frozen ? 0.6 : 1) + Math.max(0, 1 - Math.abs(w - T_BITE - 0.15) / 0.5) * 0.5 : 0;
      grade.uniforms.flash.value = hook ? Math.max(0, 1 - Math.abs(ts - T_BITE - 0.02) / 0.07) * 0.2 + Math.max(0, 1 - Math.abs(ts - T_FREEZE) / 0.06) * 0.18 : 0;
      composer.render();
      hud.draw(t, cam, { ts, w, hook, frozen, hero, snake, van, medic, S, BITE, C1, foreLW, splint, sling, watch, brace, rings, flyW, flyB, flyR, LOGZ });
    },
  };
}
