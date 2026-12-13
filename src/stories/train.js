// «Спасение с ЖД путей» — plasticine characters, 9:16, 30 fps. Times = voice-over times (audio/train_voice.mp3).
// World: rails along z (x = 0), the train comes from -z; the road runs along x (z in [-3.6, 3.6]); the family car stalls
// on the crossing at (0, 0.4, CZ) heading -x (driver on the camera side, +z).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose, mixPose } from '../char3d.js';
import * as TX from '../tex.js';
import { TrainHUD } from './train_hud.js';
import { makeTree } from './bus_models.js';
import { makeBush } from './well_models.js';
import { V3, sm, metal, box, cyl, shadowAll, GAUGE, LOCO_L, WAG_L, NWAG, TRAIN_L, makeLoco, makeWagon, makeTrack, makeCrossingDeck, makeBarrier, makeSignal, makeFamilyCar, CAR, makeFireTruck, makePhone, makeBow, flameTex, puffTex, makePole } from './train_models.js';

export const DURATION = 40.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number); if (QS.has('glass')) window.GLASSDBG = 4;
const DBT = QS.has('st') ? +QS.get('st') : null; // debug: override story-state time

// ---------- key times (voice) ----------
const T_PAUSE = 2.62, T_REW = 3.95, T_PRES = 4.36, T_ENG = 5.0, T_STALL = 5.72, T_TRAIN = 6.4, T_SEC = 8.06, T_STEP1 = 10.18, T_LEAVE = 10.74, T_BELT = 11.25,
  T_NOT = 12.08, T_CRANK = [12.55, 13.15, 13.72], T_OUT = 14.28, T_PASS = 15.04, T_TESHA = 16.74, T_TESHA2 = 17.18, T_BRAKE = 17.68, T_LOAD = 18.32, T_KM = 19.28,
  T_STEP2 = 20.3, T_RUN = 20.86, T_ANGLE = 22.02, T_THIS = 22.9, T_AVOID = 23.4, T_DEBRIS = 23.94, T_CR = 24.25, T_STEP3 = 26.2, T_CALL = 26.8, T_112 = 27.4,
  T_EVEN = 29.5, T_CAR = 30.96, T_ARRIVE = 31.6, T_FIRE = 32.98, T_CLEAR = 33.48, T_REM = 34.48, T_BUY = 35.12, T_LIFE = 36.34, T_RISK = 37.5;

// ---------- layout ----------
const CZ = -1.7; // car centre z (right lane for a car heading -x)
const DECK = 0.395; // crossing deck / rail top
const groundY = (x, z) => { if (Math.abs(z) < 3.6) { const a = Math.abs(x); return a < 1.85 ? DECK : a < 3.85 ? lerp(DECK, 0.02, (a - 1.85) / 2) : 0.02; } return Math.abs(x) < 1.7 ? 0.21 : 0; };
const ZCR = CZ - CAR.W / 2 - 0.42; // train origin z at the moment of impact (front buffers touch the car's far side)
const V_AFTER = 30;
const distT = (t) => { const t1 = 17.9, D = T_CR - t1; if (t <= t1) return 26 * t; if (t <= T_CR) return 26 * t1 + 26 * (t - t1) - 4 * (t - t1) ** 2 / D; return 26 * t1 + 26 * D - 4 * D + V_AFTER * (t - T_CR); };
const trainZ = (ts) => ZCR + distT(ts) - distT(T_CR);
// hook (teaser): the train rushes at the stuck car, then the world pauses and rewinds
const hookZ = (t) => -98 + 86 * Math.pow(clamp(t / T_PAUSE), 1.25);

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
  // hook: low behind the stuck car, the train rushes out of the vanishing point
  [0.0, [1.0, 4.4, 8.2], [-0.2, 1.4, -10], 50],
  [2.62, [0.75, 3.1, 3.9], [-0.2, 1.5, -10], 48],
  [3.95, [0.7, 3.0, 3.7], [-0.2, 1.5, -10], 48],
  [4.36, [5.2, 2.0, 6.4], [1.6, 1.0, -1.7], 46],
  [4.95, [4.4, 1.9, 5.6], [0.4, 1.0, -1.7], 46],
  [5.25, [-4.6, 2.5, 1.9], [-1.5, 0.95, -1.7], 40, 'whip'],
  [6.2, [-4.3, 2.4, 1.6], [-1.5, 0.9, -1.7], 40],
  [6.5, [-2.4, 1.3, -6.5], [0.0, 2.6, -440], 7, 'whip'],
  [7.95, [-2.4, 1.3, -6.8], [0.0, 2.6, -400], 4.6],
  [8.3, [-0.75, 1.6, 1.55], [-0.15, 1.42, -1.3], 40, 'whip'],
  [10.0, [-0.6, 1.62, 1.2], [-0.15, 1.4, -1.3], 38],
  [11.9, [-0.5, 1.55, 1.05], [-0.15, 1.3, -1.3], 38],
  [12.25, [-4.3, 2.4, 0.9], [-1.0, 1.25, -1.5], 42, 'whip'],
  [14.05, [-4.0, 2.3, 0.7], [-1.0, 1.25, -1.5], 42],
  [14.35, [0.6, 2.1, 6.2], [0.1, 1.0, -1.2], 46, 'whip'],
  [16.5, [0.8, 2.0, 5.2], [0.3, 1.0, -1.2], 44],
  [17.5, [1.3, 1.75, 3.2], [0.7, 1.05, -1.5], 42],
  [17.95, [6.0, 5.6, 10.5], [0.0, 1.6, -60], 36, 'whip'],
  [20.05, [5.0, 5.0, 8.0], [0.0, 1.8, -70], 32],
  [20.45, [-4.2, 17.5, 6.0], [-4.6, 0, -3.8], 50, 'whip'],
  [22.75, [-4.4, 17.0, 5.0], [-4.8, 0, -4.0], 50],
  [23.1, [-14.2, 2.9, -13.6], [-1.5, 1.4, -0.5], 46, 'whip'],
  [24.2, [-14.6, 3.1, -13.0], [-1.0, 1.4, 0.0], 46],
  [25.2, [-14.8, 3.4, -12.2], [-2.6, 1.1, 5.5], 48],
  [26.05, [-14.8, 3.5, -12.0], [-3.0, 1.0, 7.0], 48],
  [26.4, [-10.0, 1.8, -4.0], [-8.3, 1.05, -7.7], 42, 'whip'],
  [29.25, [-9.85, 1.75, -4.3], [-8.3, 1.05, -7.7], 39],
  [29.65, [-1.6, 2.6, 18.6], [-5.3, 0.9, 11.2], 40, 'whip'],
  [31.2, [-2.2, 2.7, 18.9], [-5.8, 0.9, 10.5], 40],
  [32.0, [-3.8, 3.2, 20.0], [-7.2, 1.0, 6.0], 46],
  [33.0, [-3.4, 3.1, 19.4], [-6.4, 1.0, 6.4], 46],
  [33.5, [-3.2, 2.8, 17.2], [-2.5, 0.9, 7.0], 45, 'whip'],
  [34.2, [-2.9, 2.8, 16.6], [-2.3, 0.9, 7.0], 45],
  [34.65, [-5.6, 2.2, -0.2], [-10.4, 1.0, -7.2], 46, 'whip'],
  [37.3, [-6.0, 2.15, -0.6], [-10.5, 1.0, -7.3], 44],
  [38.6, [-4.2, 4.0, 3.6], [-8.6, 0.8, -6.2], 46],
  [40.5, [-3.9, 4.4, 4.4], [-8.6, 0.8, -6.2], 46],
];
function camAt(t) {
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
// polyline helpers
const pathLen = (P) => { let L = 0; for (let i = 1; i < P.length; i++) L += P[i].distanceTo(P[i - 1]); return L; };
const pathAt = (P, d) => { for (let i = 1; i < P.length; i++) { const l = P[i].distanceTo(P[i - 1]); if (d <= l || i === P.length - 1) { const u = clamp(d / l); return { p: P[i - 1].clone().lerp(P[i], u), dir: P[i].clone().sub(P[i - 1]).normalize() }; } d -= l; } return { p: P[P.length - 1].clone(), dir: V3(0, 0, 1) }; };
const yawTo = (dir) => Math.atan2(dir.x, dir.z);
const angLerp = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfdde8, 70, 520);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.05, 3000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x4f97e0) }, hor: { value: new THREE.Color(0xdbe8f0) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.55); gl_FragColor = vec4(c,1.0); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), skyMat); scene.add(sky);
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x6a7040, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); sun.position.set(-12, 20, 16); sun.target.position.set(0, 0, 0); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); fill.position.set(8, 4, 20); scene.add(fill);
  const fireL = new THREE.PointLight(0xff7a2a, 0, 12, 1.4); scene.add(fireL);
  const trainL = new THREE.PointLight(0xfff2d0, 0, 40, 1.2); scene.add(trainL);

  // ---------- ground, road, tracks ----------
  const tGrass = TX.grass(8); tGrass.map.wrapS = tGrass.map.wrapT = THREE.RepeatWrapping;
  const grassM = new THREE.MeshStandardMaterial({ map: tGrass.map, roughness: 0.92 });
  { const g = new THREE.PlaneGeometry(2400, 2400); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3); const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; scene.add(m); }
  const aspT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#55585e'; c.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 5000; i++) { const v = 60 + r() * 60; c.fillStyle = `rgba(${v},${v},${v + 4},0.5)`; c.fillRect(r() * w, r() * h, 2, 2); } for (let i = 0; i < 14; i++) { c.strokeStyle = 'rgba(30,30,34,0.5)'; c.lineWidth = 2; c.beginPath(); let x = r() * w, y = r() * h; c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; c.lineTo(x, y); } c.stroke(); } }, [1, 1]);
  aspT.wrapS = aspT.wrapT = THREE.RepeatWrapping;
  const aspM = new THREE.MeshStandardMaterial({ map: aspT, roughness: 0.95 });
  const roadMesh = (x0, x1, y0, y1) => { const g = new THREE.PlaneGeometry(x1 - x0, 7.2, 1, 1); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (x0 + x1) / 2; p.setY(i, x < (x0 + x1) / 2 ? y0 : y1); uv.setXY(i, x / 4, p.getZ(i) / 4); } p.needsUpdate = true; g.translate((x0 + x1) / 2, 0, 0); g.computeVertexNormals(); const m = new THREE.Mesh(g, aspM); m.receiveShadow = true; scene.add(m); return m; };
  roadMesh(-500, -3.85, 0.02, 0.02); roadMesh(3.85, 500, 0.02, 0.02); roadMesh(-3.85, -1.85, 0.02, DECK - 0.005); roadMesh(1.85, 3.85, DECK - 0.005, 0.02);
  // shoulders (gravel) under the road edges
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1000, 0.7), new THREE.MeshStandardMaterial({ color: 0x9a9284, roughness: 1 })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.012, s * 3.95); m.receiveShadow = true; scene.add(m); }
  // lane markings (white dashes, stop lines)
  { const wm = sm(0xf4f2e8, { roughness: 0.7 }); for (let x = -200; x < 200; x += 4.5) { if (Math.abs(x) < 9) continue; const d = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.14), wm); d.rotation.x = -Math.PI / 2; d.position.set(x, 0.03, 0); scene.add(d); }
    for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 3.4), wm); st.rotation.x = -Math.PI / 2; st.position.set(s * 9.2, 0.03, s * 1.8); scene.add(st); } }
  const track = makeTrack(-760, 560, [-3.6, 3.6]); track.position.y = DECK - 0.645; scene.add(track);
  const deck = makeCrossingDeck([-3.6, 3.6]); deck.position.y = DECK - 0.645; scene.add(deck);
  // crossing equipment
  const barA = makeBarrier(6.9); barA.position.set(6.6, 0, -3.95); barA.rotation.y = -Math.PI / 2; scene.add(barA);
  const barB = makeBarrier(6.9); barB.position.set(-6.6, 0, 3.95); barB.rotation.y = Math.PI / 2; scene.add(barB);
  const sigA = makeSignal(); sigA.position.set(7.8, 0, -4.6); sigA.rotation.y = Math.PI / 2 - 0.55; scene.add(sigA);
  const sigB = makeSignal(); sigB.position.set(-7.8, 0, 4.6); sigB.rotation.y = -Math.PI / 2 + 0.75; scene.add(sigB);
  const sigC = makeSignal(); sigC.position.set(7.6, 0, 4.7); sigC.rotation.y = -0.5; scene.add(sigC);
  const lamps = [...sigA.userData.lamps, ...sigB.userData.lamps, ...sigC.userData.lamps];
  // a warning plaque on the far signal: "ОСТАНОВИСЬ" + easter egg
  // poles along the line, trees, bushes, village, fields
  for (let z = -700; z < 500; z += 42) { const p = makePole(); p.position.set(-5.2, 0, z + 9); scene.add(p); }
  { const r = rng(11); const spots = [];
    for (let i = 0; i < 70; i++) { const side = i % 2 ? 1 : -1; const x = side * (16 + r() * 60), z = -400 + r() * 520; if (Math.abs(z) < 12 && Math.abs(x) < 30) continue; spots.push([x, z, 5 + r() * 4, 40 + i]); }
    // a forest belt on both sides far behind
    for (let i = 0; i < 46; i++) { const side = i % 2 ? 1 : -1; spots.push([side * (34 + r() * 30), -150 - r() * 300, 7 + r() * 5, 200 + i]); }
    for (const [x, z, h, s] of spots) { const tr = makeTree(h, s, [0x3f7a2e, 0x4f8a3a, 0x5a9a3a][s % 3]); tr.position.set(x, 0, z); scene.add(tr); }
    for (let i = 0; i < 24; i++) { const x = (i % 2 ? 1 : -1) * (6 + r() * 18), z = -40 + r() * 70; if (Math.abs(z) < 5) continue; if (x < -6 && x > -14 && z < -2 && z > -11) continue; const b = makeBush(60 + i, 0.8 + r() * 0.6); b.position.set(x, 0, z); scene.add(b); } }
  { const r = rng(5); const cols = ['#f2e2c2', '#e8d0a8', '#d8e8f0', '#f0d8d0']; const roofs = [0x8a3a2a, 0x3a5a8a, 0x5a4a3a]; const { makeHouse } = await import('./bus_models.js');
    for (let i = 0; i < 7; i++) { const h = makeHouse(5 + r() * 2, 4.5, cols[i % 4], roofs[i % 3], 10 + i); h.position.set(34 + i * 11 + r() * 3, 0, -26 - r() * 10); h.rotation.y = (r() - 0.5) * 0.3; scene.add(h); } }
  // clouds
  { const r = rng(9); const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde6f0, emissiveIntensity: 0.5, roughness: 1, fog: false }); for (let i = 0; i < 14; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.IcosahedronGeometry(6 + r() * 6, 2), cm); bl.position.set(k * 7 - 18 + r() * 4, r() * 4, r() * 5); bl.scale.y = 0.6; c.add(bl); } c.position.set(-300 + i * 50 + r() * 20, 70 + r() * 40, -500 - r() * 200); scene.add(c); } }
  // grass blades + flowers near the crossing
  const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.004, 0.5, 0.0, -0.004, 0.5, 0, 0.0, 1.0, 0.03], 3)); bladeG.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); bladeG.computeVertexNormals();
  const noGrass = (x, z) => Math.abs(z) < 4.3 || Math.abs(x) < 2.6;
  { const N = 38000; const gr = new THREE.InstancedMesh(bladeG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }), N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(); const r = rng(N); let n = 0; const greens = [0x6f9a3e, 0x82ad4a, 0x5a8434, 0x93b85a, 0x7a9e44];
    for (let i = 0; i < N * 3 && n < N; i++) { const x = -24 + r() * 40, z = -20 + r() * 40; if (noGrass(x, z)) continue;
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5)); m4.compose(V3(x, -0.01, z), q, V3(1, (0.12 + r() * 0.18), 1)); gr.setMatrixAt(n, m4); gr.setColorAt(n, col.setHex(greens[Math.floor(r() * 5)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)); n++; }
    gr.count = n; gr.receiveShadow = true; scene.add(gr); }
  { const r = rng(5); const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 500); const m4 = new THREE.Matrix4(), col = new THREE.Color(); let nf = 0; const fc = [0xffffff, 0xffe066, 0xc77dff, 0xff6b6b, 0x74c0fc];
    for (let i = 0; i < 500; i++) { const x = -24 + r() * 40, z = -20 + r() * 40; if (noGrass(x, z)) continue; m4.makeTranslation(x, 0.17 + r() * 0.1, z); fl.setMatrixAt(nf, m4); fl.setColorAt(nf, col.setHex(fc[i % 5])); nf++; } fl.count = nf; scene.add(fl); }

  // ---------- train ----------
  const train = new THREE.Group(); scene.add(train); const loco = makeLoco(); train.add(loco); const wagons = [];
  for (let i = 0; i < NWAG; i++) { const w = makeWagon(i, i === 1 ? 'ПОДПИШИСЬ' : null); w.position.z = -LOCO_L - 0.6 - i * (WAG_L + 0.6); train.add(w); wagons.push(w); }
  const allWheels = [...loco.userData.wheels, ...wagons.flatMap((w) => w.userData.wheels)];
  const glowT = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.15, 'rgba(255,250,220,0.9)'); gr.addColorStop(0.45, 'rgba(255,230,160,0.25)'); gr.addColorStop(1, 'rgba(255,220,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const glows = loco.userData.lights.map((p) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0xfff4d8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })); s.position.copy(p); s.position.z += 0.05; loco.add(s); return s; });
  // brake sparks (instanced streaks at the wheels of the loco + first wagons)
  const SPN = 90; const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.02, 0.22), new THREE.MeshBasicMaterial({ color: 0xffb03a, toneMapped: false }), SPN); sparks.frustumCulled = false; scene.add(sparks);
  const wheelZs = []; { loco.updateMatrixWorld(true); for (const w of allWheels.slice(0, 36)) wheelZs.push([w.position.x, w.parent === loco ? w.position.z : w.position.z + w.parent.position.z]); }

  // ---------- family car ----------
  const car = makeFamilyCar(0xf2b21f, 1); scene.add(car); const CU = car.userData;
  const carSmoke = []; const puffT = puffTex(); for (let i = 0; i < 46; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0x333333, transparent: true, opacity: 0.7, depthWrite: false })); p.visible = false; scene.add(p); carSmoke.push(p); }
  // detached doors (debris) — clones of the near doors
  const doorD1 = CU.doors.FL.clone(), doorD2 = CU.doors.RL.clone(); scene.add(doorD1); scene.add(doorD2);
  // debris chunks + glass
  const DN = 46; const debris = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.12, 0), new THREE.MeshStandardMaterial({ roughness: 0.6, flatShading: true }), DN); debris.frustumCulled = false; debris.castShadow = true; scene.add(debris);
  { const c = new THREE.Color(); const cc = [0xf2b21f, 0xf2b21f, 0x1a1a1e, 0xd8dce0, 0x3a3634, 0xf2b21f]; for (let i = 0; i < DN; i++) debris.setColorAt(i, c.setHex(cc[i % cc.length])); }
  const GN = 40; const shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.07, 0), new THREE.MeshStandardMaterial({ color: 0xcfeaff, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.75 }), GN); shards.frustumCulled = false; scene.add(shards);
  // flames + smoke on the wreck
  const fT = flameTex(); const flames = []; for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.visible = false; scene.add(s); flames.push(s); }
  const water = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshStandardMaterial({ color: 0xcfeaff, roughness: 0.1, transparent: true, opacity: 0.75 }), 80); water.frustumCulled = false; scene.add(water);
  // ---------- fire truck + hose ----------
  const truck = makeFireTruck(); scene.add(truck); const TU = truck.userData;
  const hose = new THREE.Mesh(new THREE.BufferGeometry(), sm(0xe8e0c8, { roughness: 0.7 })); hose.castShadow = true; scene.add(hose);
  // ---------- new car at the end (with a bow) ----------
  const car2 = makeFamilyCar(0xe8302a, 2); scene.add(car2); car2.userData.engine.visible = false;
  const bow = makeBow(0xffd21f); bow.position.set(-0.3, CAR.roof + 0.1, 0); bow.rotation.y = Math.PI / 2; car2.add(bow);
  { const rm = new THREE.MeshPhysicalMaterial({ color: 0xffd21f, roughness: 0.35, clearcoat: 0.6 }); const a = box(car2, 0.16, 0.02, CAR.W + 0.02, rm, -0.3, CAR.roof + 0.09, 0); const b = box(car2, 0.16, 1.0, 0.02, rm, -0.3, CAR.roof - 0.45, CAR.W / 2 + 0.06); const c2 = box(car2, 0.16, 1.0, 0.02, rm, -0.3, CAR.roof - 0.45, -CAR.W / 2 - 0.06); }
  const tag = new THREE.Group(); { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.32), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, map: canvasTex(256, 150, (c, w, h) => { c.fillStyle = '#fff8e0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#111'; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8); c.fillStyle = '#e8302a'; c.font = '800 64px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('НОВАЯ', w / 2, h / 2 + 4); }) })); tag.add(t); } tag.position.set(2.3, 1.05, 0.55); tag.rotation.y = Math.PI / 2 - 0.4; car2.add(tag);
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 120); confetti.frustumCulled = false; { const c = new THREE.Color(); const cc = [0xffd21f, 0xe8302a, 0x3a8ae8, 0x3ac86a, 0xff7ad8]; for (let i = 0; i < 120; i++) confetti.setColorAt(i, c.setHex(cc[i % 5])); } scene.add(confetti);

  // ---------- characters ----------
  const hero = new Char3D({ smooth: true, coat: '#2f6ad0', pants: '#3a4a6a', shoes: '#2a2a2e', sole: '#141414', coatLen: 0, hair: '#5a321c', skin: '#f2c49b', cuff: '#2f6ad0' }); scene.add(hero.group); hero.group.scale.setScalar(0.8);
  const wife = new Char3D({ smooth: true, coat: '#e8508a', pants: '#2e3a5a', shoes: '#e8e4dc', sole: '#bcb6ac', coatLen: 0, hair: '#c8803a', skin: '#f6cfae', cuff: '#e8508a' }); scene.add(wife.group); wife.group.scale.setScalar(0.76);
  const kid = new Char3D({ smooth: true, coat: '#3ac86a', pants: '#2a5ab0', shoes: '#e8302a', sole: '#f4f4f4', coatLen: 0, hair: '#e8b04a', skin: '#f6cfae', cuff: '#3ac86a' }); scene.add(kid.group); kid.group.scale.setScalar(0.55);
  const tesha = new Char3D({ smooth: true, coat: '#7a3a9a', skirt: '#4a3a6a', coatLen: 0, hat: 'bonnet', hatColor: '#d8402a', hair: '#d8d8d8', skin: '#f2c8a8', cuff: '#7a3a9a', shoes: '#5a3a2a' }); scene.add(tesha.group); tesha.group.scale.setScalar(0.74);
  const ffOpts = { smooth: true, coat: '#2e3e4e', pants: '#2e3e4e', coatLen: 0.12, hat: 'helmet', hatColor: '#d8201a', hair: '#3a2a1e', skin: '#e8b890', cuff: '#2e3e4e', shoes: '#151515' };
  const ff1 = new Char3D(ffOpts); scene.add(ff1.group); ff1.group.scale.setScalar(0.82);
  const ff2 = new Char3D({ ...ffOpts, skin: '#f2c49b' }); scene.add(ff2.group); ff2.group.scale.setScalar(0.8);
  for (const f of [ff1, ff2]) { const ref = sm(0xe8f05a, { emissive: 0x8a8a20, emissiveIntensity: 0.4 }); box(f.spine, 0.44, 0.06, 0.34, ref, 0, 0.2, 0); box(f.spine, 0.42, 0.06, 0.32, ref, 0, 0.45, 0); for (const e of f.elbows) box(e, 0.17, 0.05, 0.17, ref, 0, -0.18, 0); }
  // stripes on the kid's shirt; glasses for the mother-in-law; seat belt on the hero
  for (let i = 0; i < 4; i++) box(kid.spine, 0.44, 0.045, 0.33, sm(0xffffff), 0, 0.15 + i * 0.12, 0);
  { const gm = sm(0x2a1a1a); for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.014, 8, 20), gm); r.position.set(s * 0.12, 0.3, 0.3); tesha.head.add(r); } box(tesha.head, 0.09, 0.014, 0.014, gm, 0, 0.31, 0.31); }
  const belt = new THREE.Group(); { const b = box(belt, 0.07, 0.78, 0.02, sm(0x2a2a2e), 0, 0, 0); b.rotation.z = 0.75; } belt.position.set(0, 0.35, 0.17); hero.spine.add(belt);
  // hair (clay) — same recipe as in «АЗС»
  const addHair = (ch, o = {}) => { const M = ch.hair.children[0].material; ch.hair.visible = false; const hg = new THREE.Group(); hg.position.set(0, 0.3, -0.012); ch.head.add(hg);
    const R = V3(0.33, 0.352, 0.322); const at = (pol, az, k = 1) => V3(Math.sin(pol) * Math.sin(az) * R.x * k, Math.cos(pol) * R.y * k, Math.sin(pol) * Math.cos(az) * R.z * k);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, 1.5), M); shell.scale.set(R.x - 0.008, R.y - 0.008, R.z - 0.008); shell.rotation.x = -0.55; hg.add(shell);
    const blob = (p, r, sx = 1, sy = 0.6, sz = 0.65) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), M); b.position.copy(p); b.scale.set(sx, sy, sz); b.lookAt(p.clone().multiplyScalar(2)); hg.add(b); return b; };
    for (const az of o.fringe || [-0.85, -0.45, -0.05, 0.35, 0.75]) blob(at((o.fp || 0.98) + 0.14 * Math.abs(az), az, 0.985), o.fr || 0.07, 1.15, 1, 0.45);
    for (const s of [-1, 1]) blob(V3(s * 0.292, -0.03, 0.07), 0.05, 0.55, 1.6, 0.7);
    for (let i = 0; i < 9; i++) { const az = Math.PI * (0.5 + i / 8); blob(at(1.75 + 0.25 * Math.sin((i / 8) * Math.PI), az, 0.97), 0.075, 1.2, 0.9, 0.5); }
    if (o.bun) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 12), M); b.position.set(0, 0.02, -0.36); hg.add(b); }
    if (o.pony) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.28, 6, 12), M); b.position.set(0, -0.12, -0.36); b.rotation.x = 0.35; hg.add(b); }
    if (o.curls) for (const s of [-1, 1]) for (const [y, z] of [[0.06, 0.16], [-0.04, 0.13], [0.15, 0.17]]) blob(V3(s * 0.285, y, z), 0.055, 1, 1, 1);
    return hg; };
  addHair(wife, { pony: true, fp: 0.9 }); addHair(tesha, { curls: true, bun: true, fp: 0.82 });
  const people = [hero, wife, kid, tesha, ff1, ff2];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial || o.material.emissive?.r > 0.1) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); return obj; };
  const phone = makePhone(); hero.hands[0].add(phone); phone.position.set(0.02, -0.07, 0.05); phone.rotation.set(-0.2, -0.6, 0);
  const nozzle = new THREE.Group(); { cyl(nozzle, 0.035, 0.05, 0.32, metal(0xc8a040, 0.3), 0, 0, 0, 12); cyl(nozzle, 0.05, 0.05, 0.08, sm(0x1a1a1e), 0, -0.18, 0, 12); } holdIn(nozzle, ff1, 0, -Math.PI / 2 + 0.25);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.35, 0.5, 0.86); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new TrainHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- poses ----------
  const SIT = { legR: [1.42, 0.1], legL: [1.42, 0.12], kneeR: 1.42, kneeL: 1.42, hipY: -0.4 };
  const DRIVE = { ...SIT, armR: [1.35, 0.12, 0], armL: [1.35, 0.12, 0], elbowR: 0.45, elbowL: 0.45 };
  const STAND = {};
  const talk = (t, on = true) => (on && Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const hide = (ch) => { ch.group.visible = false; ch.group.position.set(0, -60, 0); };
  const FACE_X = -Math.PI / 2; // facing -x (car forward)
  // seats (car centre x = cx): [dx, groupY, dz]
  const SEAT = { hero: [-CAR.front, 0.636, CAR.side], wife: [-CAR.front, 0.636, -CAR.side], kid: [-CAR.rear, 0.906, CAR.side], tesha: [-CAR.rear, 0.665, -CAR.side] };
  const seatAt = (who, cx) => { const s = SEAT[who]; return V3(cx + s[0], s[1], CZ + s[2]); };
  // gathered spots after leaving the car, run target spots
  const GATHER = { hero: V3(-1.3, 0, 0.15), wife: V3(-2.3, 0, 0.55), kid: V3(-0.45, 0, 0.6), tesha: V3(0.75, 0, 0.1) };
  const FINAL = { hero: V3(-8.3, 0, -7.7), kid: V3(-9.15, 0, -7.15), wife: V3(-9.95, 0, -7.55), tesha: V3(-10.85, 0, -8.25) };
  const RUN = { hero: [T_RUN + 0.05, 4.4], kid: [T_RUN + 0.2, 4.0], wife: [T_RUN + 0.12, 4.2], tesha: [T_RUN + 0.35, 4.4] };
  const runPath = (who) => [GATHER[who].clone(), V3(-3.4, 0, -0.35 + (who === 'kid' ? 0.3 : who === 'tesha' ? -0.3 : 0)), FINAL[who].clone()];
  const RP = {}; for (const k of Object.keys(RUN)) { RP[k] = runPath(k); RP[k].L = pathLen(RP[k]); }
  const onGround = (ch, p) => { ch.group.position.set(p.x, groundY(p.x, p.z), p.z); };
  const lookAtYaw = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
  const CROSS = V3(0, 0, 0);

  // ---------- car motion ----------
  const carX = (ts) => (ts < T_PRES ? 0 : lerp(9.5, 0, easeOut(seg(ts, T_PRES, 5.2))));
  // crash flight: returns {pos, rot: Euler, crumple}
  const LAND = V3(-5.2, 0, 11.6);
  function carFlight(ts) {
    const u = ts - T_CR; if (u <= 0) return null;
    if (u < 0.1) { const dz = trainZ(ts) - ZCR; return { pos: V3(0, DECK, CZ + dz), rot: new THREE.Euler(0, Math.PI, -u * 2.5), crumple: smooth(u / 0.1) }; }
    const P0 = V3(0, DECK, CZ + trainZ(T_CR + 0.1) - ZCR); const fl = 0.85; const v = u - 0.1;
    if (v < fl) { const k = v / fl; const pos = P0.clone().lerp(V3(LAND.x - 0.8, 0, LAND.z - 1.6), k); pos.y = lerp(DECK, 0, k) + 3.4 * Math.sin(k * Math.PI) * (1 - k * 0.2) + 1.0 * smooth(k);
      return { pos, rot: new THREE.Euler(0, Math.PI + 1.4 * k, -0.25 - Math.PI * 0.95 * smooth(k)), crumple: 1 }; }
    const k = smooth(clamp((v - fl) / 0.5)); const pos = V3(LAND.x - 0.8, 0, LAND.z - 1.6).lerp(LAND, k); pos.y = 1.0 + 0.3 * Math.sin(k * Math.PI) * (1 - k);
    return { pos, rot: new THREE.Euler(0, Math.PI + 1.4 + 0.35 * k, -0.25 - Math.PI * 0.95 + wobble(v, fl, 2.5, 5) * 0.15 - 0.03 * k), crumple: 1 };
  }
  const paintC = CU.mats.paint.color.clone(), hoodC = CU.hoodM.color.clone(), CHAR = new THREE.Color(0x2a2420);
  const fireK = (ts) => smooth(seg(ts, T_CR + 0.6, T_CR + 1.4)) * (1 - smooth(seg(ts, 32.75, 33.7)));

  // ---------- characters per frame ----------
  function inCarFamily(t, ts, cx, mode, frozen) {
    // mode: 'hook' (panic), 'story'
    const tt = frozen ?? t;
    const sh = (k) => Math.sin(tt * 23 + k) * 0.18;
    // hero
    { let p = { ...DRIVE }, f = { eyes: 'open', mouth: 'smile', brow: null }; const s = seatAt('hero', cx); place(hero, s.x, s.y, s.z, FACE_X); belt.visible = ts < T_BELT;
      if (mode === 'hook') { p = { ...DRIVE, armR: [1.35 + sh(0) * 0.6, 0.12, 0], armL: [1.35 + sh(1) * 0.6, 0.12, 0], head: [-0.15, 0.95 + sh(2) * 0.5, 0], spine: [-0.05, 0.25, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      else if (ts < T_STALL) { p.head = [0, 0.35 + 0.1 * Math.sin(ts * 3), 0]; f = { eyes: 'happy', mouth: 'smile' }; }
      else if (ts < T_TRAIN) { p.head = [0.1, 0.6, 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      else if (ts < T_SEC) { const k = smooth(seg(ts, T_TRAIN, T_TRAIN + 0.3)); p.head = [-0.05, lerp(0.6, -0.9, k), 0]; f = { eyes: 'wide', mouth: k > 0.5 ? 'scream' : 'o', brow: 'up' }; }
      else if (ts < T_STEP1) { p = { ...DRIVE, armR: [1.35 + sh(0) * 0.25, 0.12, 0], armL: [1.35 + sh(1) * 0.25, 0.12, 0], head: [-0.05, 0.85 + Math.sin(ts * 9) * 0.25, 0] }; f = { eyes: 'wide', mouth: 'wavy', brow: 'worried' }; }
      else if (ts < T_NOT) { const k = smooth(seg(ts, T_LEAVE, T_BELT)); p = { ...SIT, armR: [lerp(1.35, 0.55, k), lerp(0.12, -0.1, k), 0], elbowR: lerp(0.45, 1.2, k), armL: [lerp(1.35, 0.7, k), 0.12, 0], elbowL: lerp(0.45, 1.3, k), head: [lerp(0, 0.45, k), lerp(0.85, 0.2, k), 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' };
        if (ts > T_BELT) { p.armR = [0.3, 0.2, 0]; p.elbowR = 0.5; p.head = [0.05, 0.7, 0]; f = { eyes: 'open', mouth: 'smile', brow: null }; } }
      else if (ts < T_OUT) { const att = T_CRANK.some((c) => ts > c && ts < c + 0.35); p = { ...SIT, armR: [1.0, -0.05, 0.3], elbowR: 0.9, armL: [1.35, 0.12, 0], elbowL: 0.45, head: [0.35, 0.15, 0], spine: [0.12, 0, 0] }; hero.hands[0].rotation.y = att ? -0.9 : 0; f = { eyes: att ? 'squeeze' : 'half', mouth: att ? 'wavy' : 'flat', brow: 'worried' };
        if (ts > 13.95) { p.armR = [0.4, 0.2, 0]; p.head = [0, 0.7, 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; } }
      hero.pose(p); hero.setFace(f); }
    // wife (front passenger)
    { let p = { ...SIT, armR: [0.5, 0.1, 0], armL: [0.5, 0.1, 0], elbowR: 1.2, elbowL: 1.2 }, f = { eyes: 'open', mouth: 'smile' }; const s = seatAt('wife', cx); place(wife, s.x, s.y, s.z, FACE_X);
      if (mode === 'hook') { p = { ...SIT, armR: [2.3 + sh(3), 0.5, 0], armL: [2.3 + sh(4), 0.5, 0], elbowR: 0.6, elbowL: 0.6, head: [-0.1, 0.8 + sh(5) * 0.4, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      else if (ts < T_STALL) { p.head = [0, 0.5, 0]; f = { eyes: 'happy', mouth: talk(ts, ts > 4.6 && ts < 5.4) }; }
      else if (ts < T_TRAIN) { p.head = [0, 0.4, 0]; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
      else { p = { ...SIT, armR: [1.5, 0.35, 0], elbowR: 0.2, armL: [0.8, 0.2, 0], elbowL: 1.4, head: [0, ts > T_SEC ? 0.75 : -0.6, 0] }; f = { eyes: 'wide', mouth: ts > T_SEC ? 'wavy' : 'scream', brow: 'up' }; if (ts > T_NOT) { p.armR = [0.6, 0.2, 0]; p.elbowR = 1.3; p.head = [0, 0.5, 0]; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; } }
      wife.pose(p); wife.setFace(f); }
    // kid (rear, near side, booster)
    { let p = { ...SIT, armR: [0.8, 0.2, 0], armL: [0.8, 0.2, 0], elbowR: 1.0, elbowL: 1.0 }, f = { eyes: 'happy', mouth: 'grin' }; const s = seatAt('kid', cx); place(kid, s.x, s.y, s.z, FACE_X);
      if (mode === 'hook') { p = { ...SIT, armR: [1.55, 0.35, -0.2], elbowR: 2.3, armL: [1.55, 0.35, -0.2], elbowL: 2.3, head: [0.1, 0.9 + sh(6) * 0.3, 0] }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'worried' }; }
      else if (ts < T_STALL) { p.head = [-0.1, 0.8, 0]; p.armR = [1.2 + Math.sin(ts * 8) * 0.3, 0.3, 0]; }
      else if (ts > T_TRAIN) { p = { ...SIT, armR: [1.55, 0.35, -0.2], elbowR: 2.3, armL: [1.55, 0.35, -0.2], elbowL: 2.3, head: [0.1, 0.8, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      kid.pose(p); kid.setFace(f); }
    // mother-in-law (rear, far side)
    { let p = { ...SIT, armR: [0.75, -0.25, 0], armL: [0.75, -0.25, 0], elbowR: 1.6, elbowL: 1.6 }, f = { eyes: 'half', mouth: 'frown', brow: 'angry' }; const s = seatAt('tesha', cx); place(tesha, s.x, s.y, s.z, FACE_X);
      if (mode === 'hook') { p = { ...SIT, armR: [2.6 + sh(7), 0.4, 0], armL: [2.4 + sh(8), 0.4, 0], elbowR: 0.4, elbowL: 0.4, head: [-0.1, 0.7 + sh(9) * 0.4, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      else if (ts < T_STALL) { p.head = [0, 0.4, 0.1]; f = { eyes: 'half', mouth: talk(ts, ts > 4.5 && ts < 5.6), brow: 'angry' }; }
      else if (ts > T_TRAIN) { p.head = [0, ts > T_SEC ? 0.6 : -0.5, 0]; f = { eyes: 'wide', mouth: ts < T_SEC ? 'scream' : 'frown', brow: ts < T_SEC ? 'up' : 'angry' }; }
      tesha.pose(p); tesha.setFace(f); }
  }
  function standFace(ch, p, yaw) { onGround(ch, p); ch.group.rotation.set(0, yaw, 0); }
  function runner(who, ch, ts) { const [t0, v] = RUN[who]; const P = RP[who]; const d = clamp((ts - t0) * v, 0, P.L); const { p, dir } = pathAt(P, d); standFace(ch, p, yawTo(dir)); return d < P.L - 0.01 ? d : -1; }
  function familyOut(t, ts) {
    // ---- hero ----
    { let p = {}, f = { eyes: 'open', mouth: 'flat', brow: null }; hero.hands[0].rotation.set(0, 0, 0); phone.visible = false; belt.visible = false;
      const s0 = seatAt('hero', 0);
      if (ts < 14.85) { const k = smooth(seg(ts, 14.4, 14.85)); const pos = s0.clone().lerp(V3(-0.35, groundY(-0.35, -0.1), -0.1), k); pos.y = lerp(s0.y, DECK, k) + Math.sin(k * Math.PI) * 0.12; place(hero, pos.x, pos.y, pos.z, lerp(FACE_X, 0.25, k)); p = mixPose(SIT, { legR: [0.3, 0.05], legL: [0.1, 0.05], armR: [0.8, 0.3, 0], armL: [0.6, 0.3, 0] }, k); f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      else if (ts < T_TESHA) { // opens the rear door, helps the kid out
        const k = smooth(seg(ts, 14.85, 15.15)); const pos = V3(-0.35, 0, -0.1).lerp(GATHER.hero.clone().add(V3(1.0, 0, -0.1)), k); onGround(hero, pos); hero.group.rotation.set(0, lerp(0.25, -1.9, k), 0);
        p = k < 1 ? walkPose(ts * 14, 0.4) : { armR: [1.2, 0.3, 0], elbowR: 0.3, armL: [0.3, 0.2, 0], spine: [0.15, 0, 0], head: [0.1, 0, 0] }; if (ts > 15.6) { hero.group.rotation.y = lerp(-1.9, 0.6, smooth(seg(ts, 15.6, 15.9))); p = { armR: [0.4, 0.3, 0], armL: [1.3, 0.6, 0], elbowL: 0.2, head: [0, 0.2, 0] }; f = { eyes: 'open', mouth: talk(ts, ts < 16.4), brow: 'up' }; } }
      else if (ts < T_BRAKE + 0.3) { // the mother-in-law gag
        onGround(hero, GATHER.hero.clone().add(V3(1.0, 0, -0.1))); hero.group.rotation.set(0, -2.1, 0);
        if (ts < T_TESHA2) { p = { armR: [1.55, 0.35, -0.2], elbowR: 2.2, armL: [0.7, 0.4, 0], elbowL: 1.4, head: [0.1, 0.3, 0.25], spine: [0.15, 0, 0] }; f = { eyes: 'half', mouth: 'wavy', brow: 'worried' }; }
        else { const k = smooth(seg(ts, T_TESHA2, 17.45)); p = { armR: [0.5, 0.6, 0], elbowR: 0.4, armL: [0.5, 0.6, 0], elbowL: 0.4, head: [0, 0, 0.3] }; f = { eyes: 'half', mouth: 'flat', brow: 'flat' };
          if (ts > 17.4) { p = { armR: [1.4, 0.1, 0], elbowR: 0.2, armL: [0.3, 0.2, 0], spine: [0.15 - 0.3 * smooth(seg(ts, 17.5, 17.9)), 0, 0], legR: [-0.2, 0.05], kneeL: 0.3 }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; } } }
      else if (ts < RUN.hero[0]) { const k = smooth(seg(ts, 17.95, 18.4)); const a = GATHER.hero.clone().add(V3(1.0, 0, -0.1)); onGround(hero, a.lerp(GATHER.hero, k)); hero.group.rotation.set(0, lerp(-2.1, Math.PI + 0.2, smooth(seg(ts, 17.95, 18.5))), 0); p = k > 0 && k < 1 ? walkPose(ts * 12, 0.4) : { armR: [0.2, 0.2, 0], armL: [1.4, 0.3, 0], elbowL: 0.1, head: [-0.05, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' };
        if (ts > T_KM) { p = { armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0], head: [0, 0.6, 0] }; hero.group.rotation.y = lerp(Math.PI + 0.2, -0.9, smooth(seg(ts, T_KM, T_KM + 0.3))); f = { eyes: 'open', mouth: talk(ts, ts < 20.3), brow: 'angry' }; } }
      else if (ts < 23.6) { const d = runner('hero', hero, ts); if (d >= 0) { p = walkPose(d * 2.4, 0.65, 1); p.armL = [1.2, 0.5, 0]; p.elbowL = 0.6; f = { eyes: 'open', mouth: 'open', brow: 'angry' }; } else { hero.group.rotation.y = angLerp(hero.group.rotation.y, lookAtYaw(FINAL.hero, CROSS), smooth(seg(ts, 23.2, 23.6))); p = { spine: [0.2, 0, 0], armR: [0.4, 0.2, 0], armL: [0.4, 0.2, 0], kneeR: 0.2, kneeL: 0.2, hipY: -0.04 }; f = { eyes: 'open', mouth: 'open', brow: 'worried' }; } }
      else if (ts < T_STEP3) { standFace(hero, FINAL.hero, lookAtYaw(FINAL.hero, CROSS)); const fl = smooth(seg(ts, T_CR, T_CR + 0.15)) * (1 - smooth(seg(ts, 25.2, 25.6))); p = mixPose({ armR: [0.4, 0.2, 0], armL: [0.4, 0.2, 0], spine: [0.1, 0, 0] }, { armR: [2.1, 0.2, 0.3], elbowR: 1.9, armL: [2.1, 0.2, 0.3], elbowL: 1.9, spine: [-0.1, 0, 0], head: [0.25, 0, 0], kneeR: 0.3, kneeL: 0.3, hipY: -0.05 }, fl); f = fl > 0.3 ? { eyes: 'squeeze', mouth: 'scream', brow: 'up' } : ts > 25.4 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      else if (ts < T_REM) { // phone call
        const yaw = ts < 29.4 ? lerp(lookAtYaw(FINAL.hero, CROSS), lookAtYaw(FINAL.hero, V3(-11.6, 0, -3.8)), smooth(seg(ts, T_STEP3, 26.6))) : lookAtYaw(FINAL.hero, V3(-11.6, 0, -3.8)); standFace(hero, FINAL.hero, yaw);
        phone.visible = true; const k = smooth(seg(ts, 26.5, 26.85)), ear = smooth(seg(ts, 27.85, 28.15));
        p = { armR: [lerp(0.2, 1.25, k) + ear * 0.3, lerp(0.1, -0.15, k) + ear * 0.45, 0], elbowR: lerp(0.2, 1.6, k) + ear * 0.75, armL: [0.3, 0.2, 0], head: [lerp(0, 0.35, k) * (1 - ear), 0, ear * 0.2] };
        phone.rotation.set(-0.2, -0.6 + ear * 0.6, ear * 0.4);
        f = { eyes: ear > 0.5 ? 'open' : 'half', mouth: ear > 0.5 ? talk(ts, ts > 28.1 && ts < 29.3) : 'flat', brow: ear > 0.5 ? 'up' : 'angry' };
        if (ts > 29.4) { phone.visible = ts < 31.0; p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0, 0, 0] }; f = { eyes: 'open', mouth: 'flat' }; } }
      else { standFace(hero, FINAL.hero, lerp(lookAtYaw(FINAL.hero, V3(-11.6, 0, -3.8)), 0.55, smooth(seg(ts, T_REM, 34.9)))); const hug = smooth(seg(ts, T_LIFE - 0.1, T_LIFE + 0.3)) * (1 - smooth(seg(ts, T_RISK - 0.2, T_RISK + 0.1)));
        p = { armR: [0.3, 0.2, 0], armL: [0.3 + hug * 1.0, 0.2 + hug * 0.5, -0.3 * hug], elbowL: 0.4 + hug * 0.9, head: [0, 0.25 * hug, 0.1 * hug] }; f = { eyes: 'happy', mouth: 'grin' };
        if (ts < T_LIFE - 0.1 && ts > T_BUY) { p.head = [0, -0.6 * smooth(seg(ts, T_BUY, T_BUY + 0.3)), 0]; f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; }
        if (ts > T_RISK) { const w = Math.sin((ts - T_RISK) * 14); p = { armR: [2.55, 0.25, 0], elbowR: 0.25, armL: [0.3, 0.2, 0], head: [0, 0, 0.08 * w] }; hero.hands[0].rotation.z = w * 0.35; f = { eyes: 'half', mouth: talk(ts, ts < 38.1), brow: 'angry' }; if (ts > 38.3) { p = { armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0] }; f = { eyes: 'happy', mouth: 'grin' }; } } }
      hero.pose(p); hero.setFace(f); }
    // ---- wife: exits the far front door and walks round the nose ----
    { let p = {}, f = { eyes: 'open', mouth: 'flat', brow: 'worried' }; const s0 = seatAt('wife', 0);
      const PW = [V3(-0.3, 0, CZ - 1.45), V3(-3.2, 0, CZ - 1.45), V3(-3.2, 0, 0.3), GATHER.wife.clone()]; PW.L = pathLen(PW);
      if (ts < 15.45) { const k = smooth(seg(ts, 15.0, 15.45)); const tgt = PW[0].clone(); const pos = s0.clone().lerp(V3(tgt.x, DECK, tgt.z), k); pos.y = lerp(s0.y, DECK, k) + Math.sin(k * Math.PI) * 0.1; place(wife, pos.x, pos.y, pos.z, lerp(FACE_X, Math.PI, k)); p = mixPose(SIT, {}, k); f = { eyes: 'wide', mouth: 'o', brow: 'up' };
        if (ts < 15.0) { p = { ...SIT, armR: [0.6, 0.2, 0], elbowR: 1.3, head: [0, 0.5, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; } }
      else if (ts < RUN.wife[0]) { const d = clamp((ts - 15.45) * 3.9, 0, PW.L); const { p: q, dir } = pathAt(PW, d); onGround(wife, q); wife.group.rotation.set(0, d < PW.L ? yawTo(dir) : angLerp(yawTo(dir), lookAtYaw(GATHER.wife, V3(-20, 0, -30)), smooth(seg(ts, 17.5, 18.0))), 0);
        p = d < PW.L ? walkPose(d * 2.6, 0.55, 0.6) : { armR: [1.55, 0.35, -0.2], elbowR: 2.3, armL: [0.4, 0.2, 0], head: [0.1, 0, 0] }; f = d < PW.L ? { eyes: 'open', mouth: 'o', brow: 'up' } : { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      else if (ts < 23.6) { const d = runner('wife', wife, ts); if (d >= 0) { p = walkPose(d * 2.5, 0.65, 1); f = { eyes: 'open', mouth: 'open', brow: 'up' }; } else { wife.group.rotation.y = angLerp(wife.group.rotation.y, lookAtYaw(FINAL.wife, CROSS), smooth(seg(ts, 23.0, 23.6))); p = { armR: [1.55, 0.35, -0.2], elbowR: 2.3, armL: [0.4, 0.2, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; } }
      else if (ts < T_STEP3) { standFace(wife, FINAL.wife, lookAtYaw(FINAL.wife, CROSS)); const fl = smooth(seg(ts, T_CR, T_CR + 0.15)); p = { armR: [1.55, 0.35, -0.2], elbowR: 2.3, armL: [1.55, 0.35, -0.2], elbowL: 2.3, spine: [0.1 * fl, 0, 0] }; f = { eyes: fl > 0.5 ? 'squeeze' : 'wide', mouth: fl > 0.5 ? 'scream' : 'o', brow: 'up' }; }
      else if (ts < T_REM) { standFace(wife, FINAL.wife, lookAtYaw(FINAL.wife, V3(-11.6, 0, -3.8)) - 0.3); p = { armR: [0.6, 0.6, 0], elbowR: 1.2, armL: [0.3, 0.2, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'worried' }; }
      else { standFace(wife, FINAL.wife, 0.35); const hug = smooth(seg(ts, T_LIFE - 0.1, T_LIFE + 0.3)) * (1 - smooth(seg(ts, T_RISK - 0.2, T_RISK + 0.1))); p = { armR: [0.3 + hug * 1.0, 0.2 + hug * 0.5, -0.3 * hug], elbowR: 0.4 + hug * 0.9, armL: [0.3, 0.2, 0], head: [0, -0.2 * hug, -0.1 * hug] }; f = { eyes: 'happy', mouth: 'smile' };
        if (ts > T_BUY && ts < T_LIFE - 0.1) { p.armR = [1.5, 0.4, 0]; p.elbowR = 0.2; f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; } }
      wife.pose(p); wife.setFace(f); }
    // ---- kid ----
    { let p = {}, f = { eyes: 'wide', mouth: 'o', brow: 'up' }; const s0 = seatAt('kid', 0);
      if (ts < 15.75) { const k = smooth(seg(ts, 15.25, 15.75)); const pos = s0.clone().lerp(V3(GATHER.kid.x + 0.5, DECK, GATHER.kid.z), k); pos.y = lerp(s0.y, DECK, k) + Math.sin(k * Math.PI) * 0.2; place(kid, pos.x, pos.y, pos.z, lerp(FACE_X, 0.3, k)); p = mixPose({ ...SIT, armR: [1.55, 0.35, -0.2], elbowR: 2.3, armL: [1.55, 0.35, -0.2], elbowL: 2.3 }, { armR: [1.4, 0.2, 0], armL: [0.3, 0.2, 0] }, k); }
      else if (ts < RUN.kid[0]) { const k = smooth(seg(ts, 15.75, 16.1)); onGround(kid, V3(GATHER.kid.x + 0.5 * (1 - k), 0, GATHER.kid.z)); kid.group.rotation.set(0, 0.3, 0); p = { armR: [0.4, 0.2, 0], armL: [2.2, 0.4, 0], elbowL: 0.3, head: [0, 0.3, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'up' };
        if (ts > T_TESHA) { kid.group.rotation.y = -1.6; p = { armR: [1.55, 0.35, -0.2], elbowR: 2.3, armL: [0.3, 0.2, 0], head: [0, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
        if (ts > T_BRAKE + 0.2) { kid.group.rotation.y = Math.PI + 0.3; p = { armR: [0.6, 0.6, 0], armL: [0.6, 0.6, 0], elbowR: 1.2, elbowL: 1.2 }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; } }
      else if (ts < 23.6) { const d = runner('kid', kid, ts); if (d >= 0) { p = walkPose(d * 3.4, 0.7, 1); f = { eyes: 'squeeze', mouth: 'open', brow: 'up' }; } else { kid.group.rotation.y = angLerp(kid.group.rotation.y, lookAtYaw(FINAL.kid, CROSS), smooth(seg(ts, 23.0, 23.6))); p = { armR: [0.6, 0.6, 0], armL: [0.6, 0.6, 0], elbowR: 1.2, elbowL: 1.2 }; } }
      else if (ts < T_STEP3) { standFace(kid, FINAL.kid, lookAtYaw(FINAL.kid, CROSS)); const fl = smooth(seg(ts, T_CR, T_CR + 0.15)); p = { armR: [1.55, 0.35, -0.2], elbowR: 2.3, armL: [1.55, 0.35, -0.2], elbowL: 2.3, kneeR: 0.3 * fl, kneeL: 0.3 * fl, hipY: -0.05 * fl }; f = { eyes: fl > 0.5 ? 'squeeze' : 'wide', mouth: 'o', brow: 'up' }; if (ts > 25.4) { p = { armR: [2.4, 0.4, 0], armL: [0.3, 0.2, 0] }; f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; } }
      else if (ts < T_REM) { standFace(kid, FINAL.kid, lookAtYaw(FINAL.kid, V3(-11.6, 0, -3.8)) + 0.3); p = { armR: [0.3, 0.2, 0], armL: [1.0, 0.3, 0], elbowL: 0.5, head: [-0.2, -0.3, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
      else { standFace(kid, FINAL.kid, 0.45); const j = ts > T_BUY ? Math.abs(Math.sin((ts - T_BUY) * 7)) * 0.16 : 0; kid.group.position.y += j; p = { armR: [2.3, 0.9, 0], armL: [2.3, 0.9, 0], elbowR: 0.2, elbowL: 0.2 }; f = { eyes: 'happy', mouth: 'grin' }; if (ts < T_BUY) { p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0] }; f = { eyes: 'open', mouth: 'smile' }; } }
      kid.pose(p); kid.setFace(f); }
    // ---- mother-in-law: slides over the seat, gets pulled out by the hand ----
    { let p = {}, f = { eyes: 'half', mouth: 'frown', brow: 'angry' }; const s0 = seatAt('tesha', 0), s1 = seatAt('kid', 0); s1.y = s0.y;
      if (ts < 17.95) { if (ts < 17.2) { place(tesha, s0.x, s0.y, s0.z, FACE_X); p = { ...SIT, armR: [0.75, -0.25, 0], armL: [0.75, -0.25, 0], elbowR: 1.6, elbowL: 1.6, head: [0, 0.6, 0.15] }; f = { eyes: 'half', mouth: ts > T_TESHA + 0.2 ? talk(ts) : 'frown', brow: 'angry' };
          if (ts > 15.3 && ts < T_TESHA) { p.head = [0, 0.3, 0]; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; } }
        else if (ts < 17.5) { const k = smooth(seg(ts, 17.2, 17.5)); const pos = s0.clone().lerp(s1, k); place(tesha, pos.x, pos.y, pos.z, FACE_X + k * 0.6); p = { ...SIT, armR: [1.3, 0.6 * k, 0], elbowR: 0.2, armL: [0.6, 0.2, 0], head: [0, 0.6, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
        else { const k = smooth(seg(ts, 17.5, 17.95)); const tgt = V3(GATHER.tesha.x, DECK, GATHER.tesha.z); const pos = s1.clone().lerp(tgt, k); pos.y = lerp(s1.y, DECK, k) + Math.sin(k * Math.PI) * 0.15; place(tesha, pos.x, pos.y, pos.z, lerp(FACE_X + 0.6, 0.6, k)); p = mixPose({ ...SIT, armR: [1.3, 0.6, 0], elbowR: 0.2 }, { armR: [1.2, 0.4, 0], elbowR: 0.2, armL: [0.4, 0.3, 0] }, k); f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; } }
      else if (ts < RUN.tesha[0]) { onGround(tesha, GATHER.tesha); tesha.group.rotation.set(0, lerp(0.6, Math.PI + 0.3, smooth(seg(ts, 18.0, 18.5))), 0); p = { armR: [0.5, -0.2, 0], armL: [0.5, -0.2, 0], elbowR: 1.7, elbowL: 1.7, head: [0, 0, 0.15] }; f = { eyes: 'half', mouth: talk(ts, ts < 18.3), brow: 'angry' }; if (ts > T_KM) { p = { armR: [2.4, 0.5, 0], armL: [2.4, 0.5, 0], elbowR: 0.4, elbowL: 0.4 }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; } }
      else if (ts < 23.6) { const d = runner('tesha', tesha, ts); if (d >= 0) { p = walkPose(d * 2.8, 0.7, 1); p.armR = [2.5 + Math.sin(ts * 20) * 0.3, 0.5, 0]; p.armL = [2.5 + Math.cos(ts * 20) * 0.3, 0.5, 0]; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; } else { tesha.group.rotation.y = angLerp(tesha.group.rotation.y, lookAtYaw(FINAL.tesha, CROSS), smooth(seg(ts, 23.0, 23.6))); p = { armR: [0.5, -0.2, 0], armL: [0.5, -0.2, 0], elbowR: 1.7, elbowL: 1.7, spine: [0.2, 0, 0] }; f = { eyes: 'half', mouth: 'wavy', brow: 'worried' }; } }
      else if (ts < T_STEP3) { standFace(tesha, FINAL.tesha, lookAtYaw(FINAL.tesha, CROSS)); const fl = smooth(seg(ts, T_CR, T_CR + 0.15)); p = { armR: [1.55, 0.35, -0.2], elbowR: 2.3, armL: [1.55, 0.35, -0.2], elbowL: 2.3 }; f = { eyes: fl > 0.5 ? 'squeeze' : 'wide', mouth: 'scream', brow: 'up' }; }
      else if (ts < T_REM) { standFace(tesha, FINAL.tesha, lookAtYaw(FINAL.tesha, V3(-11.6, 0, -3.8)) - 0.2); p = { armR: [0.5, -0.2, 0], armL: [0.5, -0.2, 0], elbowR: 1.7, elbowL: 1.7 }; f = { eyes: 'half', mouth: 'frown', brow: 'angry' }; }
      else { standFace(tesha, FINAL.tesha, 0.3); p = { armR: [0.5, -0.2, 0], armL: [0.5, -0.2, 0], elbowR: 1.7, elbowL: 1.7 }; f = { eyes: 'half', mouth: 'smile', brow: 'angry' }; if (ts > T_LIFE) { p = { armR: [1.55, 0.35, -0.2], elbowR: 2.3, armL: [0.5, -0.2, 0], elbowL: 1.7 }; f = { eyes: 'happy', mouth: 'smile' }; } }
      tesha.pose(p); tesha.setFace(f); }
  }
  function firefighters(t, ts) {
    if (ts < 32.0 || ts > T_REM) { hide(ff1); hide(ff2); nozzle.visible = false; return null; }
    ff1.group.visible = ff2.group.visible = true; nozzle.visible = true;
    // ff1: walks from the truck to the hose spot, sprays the wreck
    const A = V3(-8.4, 0, 3.4), B = V3(-6.9, 0, 6.8); const k = smooth(seg(ts, 32.0, 32.55)); const pos = A.clone().lerp(B, k); onGround(ff1, pos);
    const yaw = lookAtYaw(B, LAND); ff1.group.rotation.set(0, k < 1 ? yawTo(B.clone().sub(A)) : yaw, 0);
    let p = k < 1 ? { ...walkPose(ts * 12, 0.45), armR: [1.0, 0.1, 0], elbowR: 0.5, armL: [0.9, -0.1, 0], elbowL: 0.6 } : { armR: [1.25, 0.05, 0], elbowR: 0.3, armL: [1.05, -0.15, 0], elbowL: 0.7, spine: [0.1, 0, 0], legR: [0.3, 0.05], kneeL: 0.25, hipY: -0.03 };
    ff1.pose(p); ff1.setFace({ eyes: 'half', mouth: 'flat', brow: 'angry' });
    // ff2: lifts the door off the rails and carries it away
    const C = V3(-2.6, 0, 5.2), D = V3(0.25, 0, 6.2), E = V3(-3.0, 0, 7.9); let q;
    if (ts < 32.75) { const u = smooth(seg(ts, 32.0, 32.75)); q = C.clone().lerp(D, u); onGround(ff2, q); ff2.group.rotation.set(0, yawTo(D.clone().sub(C)), 0); ff2.pose(walkPose(ts * 12, 0.45)); }
    else if (ts < 33.3) { onGround(ff2, D); ff2.group.rotation.set(0, Math.PI * 0.5 + 0.2, 0); const b = smooth(seg(ts, 32.75, 33.0)) * (1 - smooth(seg(ts, 33.05, 33.3))); ff2.pose({ spine: [0.9 * b, 0, 0], armR: [1.3 + 0.3 * b, 0.1, 0], armL: [1.3 + 0.3 * b, 0.1, 0], elbowR: 0.3, elbowL: 0.3, kneeR: 0.6 * b, kneeL: 0.6 * b, hipY: -0.12 * b, head: [-0.4 * b, 0, 0] }); }
    else { const u = clamp((ts - 33.3) / 1.15); q = D.clone().lerp(E, u); onGround(ff2, q); ff2.group.rotation.set(0, u < 1 ? yawTo(E.clone().sub(D)) : -0.4, 0); ff2.pose({ ...(u < 1 ? walkPose(ts * 11, 0.35) : {}), armR: [1.25, 0.1, 0], armL: [1.25, 0.1, 0], elbowR: 0.4, elbowL: 0.4 }); }
    ff2.setFace({ eyes: 'half', mouth: ts > 34.0 ? 'smile' : 'flat', brow: 'angry' });
    return B;
  }

  return {
    render(t) {
      const ts = DBT ?? t; const hook = ts < T_PRES; const frozenT = hook && ts > T_PAUSE ? T_PAUSE : null; const tw = hook ? Math.min(ts, T_PAUSE) : ts; // world time
      const rew = hook && ts > T_REW ? smooth(seg(ts, T_REW, T_PRES)) : 0;
      // ---- train ----
      let tz = hook ? lerp(hookZ(tw), trainZ(T_PRES), easeIn(rew)) : trainZ(ts);
      const moving = !(hook && ts > T_PAUSE && ts < T_REW);
      train.position.set(0, DECK, tz); train.visible = tz > -620 && tz - TRAIN_L < 600;
      { const d = hook ? hookZ(tw) + rew * 30 : distT(ts); for (const w of allWheels) w.rotation.x = d / 0.5; }
      { train.updateMatrixWorld(true); loco.localToWorld(tmp.set(0, 3, 0.5)); const dist = tmp.distanceTo(cam.position); const th = Math.tan(THREE.MathUtils.degToRad(camAt(t)[3]) / 2); glows.forEach((g, i) => { const s = (i === 0 ? 1.3 : 1) * Math.max(1.6, dist * th * 0.1); g.scale.setScalar(s); g.material.opacity = 0.9; });
        trainL.position.set(0, 2.5, tz + 4); trainL.intensity = tz > -60 && tz < 10 ? 25 : 0; }
      // brake sparks
      { const on = !hook && ts > T_BRAKE && ts < 29.5; sparks.visible = on; if (on) { for (let i = 0; i < SPN; i++) { const w = wheelZs[i % wheelZs.length]; const u = ((ts * 3.1 + hash(i)) % 1); const a = hash(i * 7) * 2 - 1; m4.compose(tmp.set(w[0] + Math.sign(w[0]) * 0.1 + a * 0.15, DECK + 0.05 + u * 0.35 * hash(i * 3), tz + w[1] + 0.35 - u * 1.2), qq.setFromEuler(new THREE.Euler(-0.4 - u, a * 0.5, 0)), V3(1, 1, 1 - u * 0.6)); sparks.setMatrixAt(i, m4); } sparks.instanceMatrix.needsUpdate = true; } }
      // ---- crossing: lamps + barriers ----
      const alarm = hook || (ts > 6.25 && ts < 33.95); const blink = Math.sin(tw * 7.5) > 0;
      lamps.forEach((l, i) => { l.material.emissiveIntensity = alarm ? ((i % 2 === 0) === blink ? 3.2 : 0.05) : 0; l.material.color.setHex(alarm && (i % 2 === 0) === blink ? 0xff3a2a : 0x5a1010); });
      { const down = hook ? 1 : smooth(seg(ts, 6.6, 7.5)) * (1 - smooth(seg(ts, 33.96, 34.6))); const a = (1 - down) * Math.PI * 0.47; barA.userData.pivot.rotation.z = a; barB.userData.pivot.rotation.z = a; for (const b of [barA, barB]) b.userData.tip.material.emissiveIntensity = alarm ? (blink ? 2.5 : 0.2) : 0; }
      // ---- family car ----
      const fl = hook ? null : carFlight(ts);
      let cx = hook ? lerp(0, carX(T_PRES), easeIn(rew)) : carX(ts);
      CU.engine.visible = false; CU.hoodM.opacity = 1; CU.hoodM.depthWrite = true;
      if (!fl) { car.visible = true; car.scale.set(1, 1, 1); let y = DECK, rz = 0, rx = 0;
        if (!hook && ts < 5.3) { const xr = cx; for (const rx0 of [GAUGE / 2, -GAUGE / 2]) for (const wx of [1.45, -1.4]) { const d = Math.abs(xr - wx - rx0); if (d < 0.25) y += 0.025 * (1 - d / 0.25); } y = DECK + (y - DECK) * 1; rz = -0.02 * Math.sin(ts * 30) * (1 - seg(ts, 4.9, 5.3)); }
        const shake = (ts > T_STALL && ts < T_STALL + 0.5 ? wobble(ts, T_STALL, 9, 6) : 0) + T_CRANK.reduce((a, c) => a + (ts > c && ts < c + 0.4 ? wobble(ts, c, 12, 9) * 0.7 : 0), 0) + (hook && ts < T_PAUSE ? Math.sin(t * 40) * 0.4 : 0);
        car.position.set(cx, y + Math.abs(shake) * 0.012, CZ); car.rotation.set(rx + shake * 0.012, Math.PI, rz);
        const roll = hook ? 0 : (ts < 5.2 ? (9.5 - cx) / 0.37 : (9.5) / 0.37); CU.wheels.forEach((w) => (w.rotation.z = roll));
        // x-ray engine
        const xr = (!hook && ts > T_ENG - 0.1 && ts < 6.3) ? smooth(seg(ts, T_ENG - 0.1, T_ENG + 0.15)) * (1 - smooth(seg(ts, 6.1, 6.3))) : (!hook && ts > 12.3 && ts < 14.2) ? smooth(seg(ts, 12.3, 12.5)) * (1 - smooth(seg(ts, 14.0, 14.2))) : 0;
        if (xr > 0.01) { CU.engine.visible = true; CU.hoodM.opacity = lerp(1, 0.22, xr); CU.hoodM.depthWrite = xr < 0.5; }
        const running = ts < T_STALL || (ts > T_STALL && ts < T_STALL + 0.25 && Math.sin(ts * 60) > 0) || T_CRANK.some((c) => ts > c && ts < c + 0.3);
        CU.pistons.forEach((pp, i) => { pp.position.y = 0.34 + (running ? Math.sin(ts * 50 + i * Math.PI * (i % 2 ? 1 : 0.5)) * 0.06 : (i % 2 ? 0.04 : -0.04)); });
        CU.key.rotation.x = T_CRANK.some((c) => ts > c && ts < c + 0.35) && !hook ? -0.9 : 0;
        // doors
        const dO = (a, b) => smooth(seg(ts, a, b)) * (hook ? 0 : 1);
        CU.doors.FL.rotation.y = -1.1 * dO(14.3, 14.55); CU.doors.RL.rotation.y = -1.15 * dO(15.05, 15.3); CU.doors.FR.rotation.y = 1.1 * dO(14.9, 15.15); CU.doors.RR.rotation.y = 0;
        CU.doors.FL.visible = CU.doors.RL.visible = true; doorD1.visible = doorD2.visible = false;
        CU.mats.paint.color.copy(paintC); CU.hoodM.color.copy(hoodC).lerp(new THREE.Color(0x8ad8ff), xr); CU.hoodM.emissive.setHex(0x2a7ab8).multiplyScalar(xr * 0.8); CU.mats.glass.visible = true;
      } else { // crash flight / wreck
        car.position.copy(fl.pos); car.rotation.copy(fl.rot); car.scale.set(1 - 0.12 * fl.crumple, 1 - 0.1 * fl.crumple, 1 - 0.06 * fl.crumple);
        CU.doors.FL.visible = CU.doors.RL.visible = false; CU.doors.FR.rotation.y = 0.5; CU.mats.glass.visible = false;
        const ch = smooth(seg(ts, T_CR + 0.8, 27.5)) * 0.75; CU.mats.paint.color.copy(paintC).lerp(CHAR, ch); CU.hoodM.color.copy(hoodC).lerp(CHAR, ch); CU.wheels.forEach((w, i) => (w.rotation.z = ts * (8 - i)));
        // detached doors
        doorD1.visible = doorD2.visible = true; const u = ts - T_CR;
        const fly = (d, P0, P1, h, spin, land, k0 = 1.0) => { const k = clamp(u / k0); const p = P0.clone().lerp(P1, easeOut(k)); p.y = lerp(P0.y, P1.y, k) + h * Math.sin(Math.PI * k); d.position.copy(p); d.rotation.set(lerp(0, land[0], k) + spin * Math.sin(k * Math.PI), lerp(0, land[1], k) + spin * k, lerp(0, land[2], k)); };
        if (ts < 29.4) { fly(doorD1, V3(0.3, 1.0, CZ + 2.0), V3(-3.4, 0.05, 6.2), 2.8, 3.0, [-Math.PI / 2, 0.8, 0], 0.9); fly(doorD2, V3(-0.4, 1.0, CZ + 2.0), V3(3.8, 0.05, 9.5), 3.4, 4.0, [-Math.PI / 2, -0.4, 0], 1.0); }
        else { doorD1.position.set(-3.4, 0.05, 6.2); doorD1.rotation.set(-Math.PI / 2, 0.8, 0); // ff2 carries doorD2
          if (ts < 32.85) { doorD2.position.set(0.95, DECK + 0.04, 6.6); doorD2.rotation.set(-Math.PI / 2, 0, -0.15); }
          else { ff2.group.updateMatrixWorld(true); const lift = smooth(seg(ts, 32.85, 33.2)); const p0 = V3(0.95, DECK + 0.04, 6.6); const p1 = ff2.group.localToWorld(V3(0.62, 1.0, 0.45)); doorD2.position.copy(p0.lerp(p1, lift)); doorD2.rotation.set(lerp(-Math.PI / 2, 0, lift), ff2.group.rotation.y + (Math.PI / 2) * lift, lerp(-0.15, 0, lift)); } }
      }
      // car smoke: stall puff, crank puffs, wreck smoke column
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= carSmoke.length) return; const s = carSmoke[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        const ex = V3(cx + 2.36, DECK + 0.28, CZ + 0.55);
        for (const [c, big] of [[T_STALL, 1.6], ...T_CRANK.map((c) => [c + 0.05, 0.9])]) { if (hook || ts < c || ts > c + 1.6) continue; for (let i = 0; i < 6; i++) { const u = clamp((ts - c) / 1.6 - i * 0.04); if (u <= 0) continue; put(ex.clone().add(V3(0.4 + u * 1.4 * big + hash(i) * 0.2, u * 0.8 * big + hash(i * 3) * 0.2, (hash(i * 5) - 0.5) * 0.6 * u)), lerp(0.25, 1.1 * big, u), 0x2a2a2a, 0.85 * (1 - u)); } }
        const fk = fireK(ts); if (fl && ts > T_CR + 0.6) { const steam = smooth(seg(ts, 32.8, 33.4)) * (1 - smooth(seg(ts, 34.3, 35.5)));
          for (let i = 0; i < 26; i++) { const u = ((ts - T_CR) * 0.32 + i / 26) % 1; const a = fk + steam; if (a < 0.02) break; const base = car.position.clone(); put(base.add(V3(Math.sin(i * 2.1 + ts) * 0.4 * u + u * 1.8, 0.8 + u * 7.5, -u * 1.2 + Math.cos(i * 1.7) * 0.3)), lerp(0.7, 4.6, u), steam > fk ? 0xe8e8e8 : (u < 0.25 ? 0x4a4a4a : 0x2a2a2a), 0.75 * a * (1 - smooth(seg(u, 0.6, 1)))); } }
        for (let i = n; i < carSmoke.length; i++) carSmoke[i].visible = false; }
      // flames
      { const fk = fireK(ts); fireL.intensity = fk * 9 * (0.85 + 0.15 * Math.sin(t * 23)); if (fl) fireL.position.copy(car.position).add(V3(0, 1.5, 0));
        flames.forEach((s, i) => { s.visible = fk > 0.02 && !!fl; if (!s.visible) return; const a = i * 2.39, r = 0.3 + hash(i) * 1.3; const u = ((t * 1.6 + hash(i * 3)) % 1); s.position.copy(car.position).add(V3(Math.cos(a) * r * 0.9, 0.3 + hash(i * 5) * 1.1 + u * 0.6, Math.sin(a) * r * 0.55)); const sc = fk * (0.7 + hash(i * 7) * 0.9) * (1 - u * 0.5) * (0.85 + 0.2 * Math.sin(t * 17 + i)); s.scale.set(sc * 0.75, sc * 1.4, 1); s.material.opacity = 0.9 * (1 - u * 0.6); }); }
      // debris + glass shards
      { const on = !!fl; debris.visible = shards.visible = on; if (on) { const u = ts - T_CR; const O = V3(0, DECK + 0.9, CZ + 1.6);
          const pt = (i, N, spd) => { const ang = -0.95 + hash(i * 3.3) * 1.5; const sp = spd * (0.6 + hash(i * 7.1) * 0.8); const vx = Math.sin(ang) * sp, vz = Math.cos(ang) * sp, vy = 2.5 + hash(i * 5.7) * 6; const T = (vy + Math.sqrt(vy * vy + 2 * 18 * O.y)) / 18; const tt = Math.min(u, T); const slide = Math.max(0, u - T); const fr = 1 - Math.exp(-slide * 4); return [O.x + vx * tt + vx * 0.12 * fr, Math.max(0.04, O.y + vy * tt - 9 * tt * tt), O.z + vz * tt + vz * 0.12 * fr, tt]; };
          for (let i = 0; i < DN; i++) { const [x, y, z, tt] = pt(i, DN, 13); m4.compose(tmp.set(x, y, z), qq.setFromEuler(new THREE.Euler(tt * 9 + i, tt * 7, i)), V3(0.6 + hash(i) * 1.2, 0.4 + hash(i * 2) * 0.6, 0.8 + hash(i * 4))); debris.setMatrixAt(i, m4); }
          for (let i = 0; i < GN; i++) { const [x, y, z, tt] = pt(i + 100, GN, 10); m4.compose(tmp.set(x, y, z), qq.setFromEuler(new THREE.Euler(tt * 12 + i, tt * 9, i)), V3(1, 1, 1)); shards.setMatrixAt(i, m4); }
          debris.instanceMatrix.needsUpdate = true; shards.instanceMatrix.needsUpdate = true; } }
      // ---- fire truck ----
      { const on = ts > 31.0 && ts < T_REM + 0.2; truck.visible = on; const k = easeOut(seg(ts, 31.0, 32.0)); truck.position.set(lerp(-48, -10.2, k), 0.02, 1.9); truck.rotation.y = 0; TU.wheels.forEach((w) => (w.rotation.z = -lerp(-48, -10.2, k) / 0.5)); TU.beacons.forEach((b, i) => { const on2 = Math.sin(t * 16 + i * Math.PI) > 0; b.material.emissive.setHex(on2 ? 0x2a6aff : 0xff2a2a); b.material.color.copy(b.material.emissive); b.material.emissiveIntensity = 2.2; }); }
      // ---- characters ----
      if (hook) { inCarFamily(t, ts, cx, 'hook', frozenT); }
      else if (ts < T_OUT + 0.1) inCarFamily(t, ts, cx, 'story');
      else familyOut(t, ts);
      if (!hook && ts >= T_OUT + 0.1) { /* already placed */ }
      // everyone still seated keeps the seat when part of the family is out
      if (!hook && ts >= T_OUT + 0.1) { }
      const sprayFrom = firefighters(t, ts);
      // hose (truck reel -> ff1 hands) + water arc
      { const on = !!sprayFrom && ts > 32.0; hose.visible = on; water.visible = on && ts > 32.55 && ts < 33.75;
        if (on) { truck.updateMatrixWorld(true); const a = truck.localToWorld(TU.hoseOut.clone()); ff1.group.updateMatrixWorld(true); const b = nozzle.localToWorld(V3(0, -0.2, 0)); const mid = a.clone().lerp(b, 0.5); mid.y = 0.05; const c = new THREE.CatmullRomCurve3([a, a.clone().lerp(mid, 0.5).setY(0.3), mid, mid.clone().lerp(b, 0.6).setY(0.15), b]); hose.geometry.dispose(); hose.geometry = new THREE.TubeGeometry(c, 40, 0.04, 8);
          if (water.visible) { const n0 = nozzle.localToWorld(V3(0, 0.2, 0)); const tgt = LAND.clone().add(V3(0, 0.9, 0)); for (let i = 0; i < 80; i++) { const u = ((ts * 2.2 + i / 80) % 1); const p = n0.clone().lerp(tgt, u); p.y += Math.sin(u * Math.PI) * 1.3 + (hash(i) - 0.5) * 0.15 * u; p.x += (hash(i * 3) - 0.5) * 0.3 * u; m4.compose(p, qq, V3(1 + u, 1 + u, 1 + u)); water.setMatrixAt(i, m4); } water.instanceMatrix.needsUpdate = true; } } }
      // ---- new car at the end ----
      { const on = ts > T_BUY - 0.05; car2.visible = on; const k = easeOutBack(seg(ts, T_BUY - 0.05, T_BUY + 0.35), 1.8); car2.position.set(-12.9, 0.02, -6.3); car2.rotation.set(0, 0.55, 0); car2.scale.setScalar(Math.max(0.001, k)); bow.rotation.z = Math.sin(t * 3) * 0.05; }
      { const on = ts > T_RISK - 0.1; confetti.visible = on; if (on) { for (let i = 0; i < 120; i++) { const u = ((ts - T_RISK) * 0.33 + hash(i * 2.3)) % 1; const x = -14 + hash(i) * 10, z = -11 + hash(i * 7) * 7; m4.compose(tmp.set(x + Math.sin(ts * 2 + i) * 0.4, 6.5 - u * 7, z), qq.setFromEuler(new THREE.Euler(ts * 3 + i, ts * 2 + i * 2, 0)), V3(1, 1, 1)); confetti.setMatrixAt(i, m4); } confetti.instanceMatrix.needsUpdate = true; } }

      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1).sub(cam.position).normalize().multiplyScalar(8).add(cam.position), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (ts > 0 && ts < T_PAUSE ? Math.sin(t * 47) * 0.012 * seg(ts, 0, T_PAUSE) : 0) + (ts > T_CR && ts < T_CR + 0.8 ? wobble(ts, T_CR, 9, 6) * 0.09 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); { const L = vel.length(); if (L < 0.012) vel.set(0, 0); else vel.setLength(Math.min(0.08, (L - 0.012) * 1.25)); }
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3) vel.set(0, 0);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      // ---- grade ----
      grade.uniforms.time.value = t; const pz = hook && ts > T_PAUSE ? smooth(seg(ts, T_PAUSE, T_PAUSE + 0.12)) * (1 - smooth(seg(ts, T_REW, T_REW + 0.1))) : 0;
      grade.uniforms.sat.value = 1.1 - pz * 0.75; grade.uniforms.tint.value.set(1 + pz * 0.04, 1 + pz * 0.02, 1 - pz * 0.02);
      grade.uniforms.vhs.value = hook && ts > T_REW - 0.03 ? 1 : 0;
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(ts - T_CR - 0.03) / 0.1) * 0.55 + Math.max(0, 1 - Math.abs(ts - T_PAUSE) / 0.06) * 0.3;
      { const tele = camAt(t)[3] < 15; scene.fog.near = tele ? 300 : 70; scene.fog.far = tele ? 1600 : 520; }
      bloom.strength = 0.35 + (tz > -80 && tz < 10 ? 0.15 : 0);
      composer.render();
      hud.draw(t, cam, { ts, hook, hero, wife, kid, tesha, ff1, ff2, car, car2, CU, train, loco, tz, truck, LAND, sprayFrom, FINAL, cx });
    },
  };
}
