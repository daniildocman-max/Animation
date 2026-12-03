// «Гайд на плот» — cutaway sea (water section), plasticine castaway, 9:16, 30 fps. Times = voice-over times (audio/raft_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import * as TX from '../tex.js';
import { RaftHUD } from './raft_hud.js';
import { V3, sm, metal, box, cyl, shadowAll, RAFT, logX, makeLog, makeBand, makeLashing, makeKnot, makeBottle, makeRudder, makeMast, makeCanopy, makePalm, makeFin, makeFish, makeSeaweed, makeStarfish, makeShell, makeCrab, ropeMat } from './raft_models.js';

export const DURATION = 45.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time

// ---------- layout: section plane z = ZC, water level y = 0 ----------
const ZC = 1.4;
const ISL = { x: -7.0, z: -2.5, r: 4.6, h: 1.2 };
const RX0 = 0.3; // raft build spot
const SHORE = -3.35; // hero stands here on the beach (z = 0)
function terrain(x, z) {
  const d = Math.hypot(x - ISL.x, (z - ISL.z) * 1.1);
  const hi = ISL.h * (1 - (d / ISL.r) ** 2) + 0.04 * Math.sin(x * 2.1 + z * 1.3) * clamp(1 - d / 6);
  const sb = -2.6 - 0.3 * Math.sin(x * 0.45 + 1) * Math.cos(z * 0.37) - clamp((x - 4) * 0.05, 0, 1.2) + 0.25 * Math.sin(x * 1.3 + z * 0.9);
  return Math.max(hi, sb);
}

// ---------- key times (voice) ----------
const T_THROW = 2.3, T_SPLASH1 = 2.8, T_TEASE = 3.3, T_TEASE1 = 4.2, T_BUT = 4.24, T_FALL1 = 4.95, T_FLOAT = 5.34,
  T_TIE = 5.82, T_ROPE = 7.34, T_WAVE1 = 7.96, T_KNOTS = 9.02, T_SNAP = 9.32, T_APART = 9.96,
  T_THEREFORE = 11.36, T_PUT = 12.18, T_TIGHT = 13.5, T_BEAMS = 14.54, T_STRONG = 15.52, T_STRONGER = 17.0,
  T_WEIGHT = 17.5, T_LAND = 18.28, T_SINK = 19.14, T_BOTTLES = 20.0, T_BOTTLE = 21.3, T_AIR = 21.78, T_FLOATS = 22.42,
  T_SPIN = 23.54, T_TWIST = 24.62, T_RUDDER = 25.42, T_BOARD = 27.2, T_TURN = 28.04, T_RUL = 29.02, T_DIR = 30.06,
  T_SLOW = 30.94, T_SLOWW = 32.34, T_SAIL0 = 33.18, T_VERT = 33.78, T_SAIL = 34.36, T_WIND = 35.14, T_FAST = 35.62,
  T_CANOPY0 = 36.52, T_CANOPY = 37.9, T_LEAVES = 38.42, T_SUN = 39.58, T_CONGRATS = 40.52, T_SAVED = 42.48;
// story-state time (debug override only)
const stateT = (t) => (DBT ? DBT : t);
const T_HOP = 3.0, T_HOPL = 3.45; // hero hops onto the lonely log
const fullMode = (ts, t) => (t >= 23.72 && t < 25.55) || (t >= 28.92 && t < 30.92); // top-down shots: no cut

// ---------- waves ----------
const BIG = [{ t0: 4.25, x0: 6, v: 5.5, a: 0.32 }, { t0: 7.9, x0: 7, v: 4.2, a: 0.5 }, { t0: 8.75, x0: 7, v: 4.2, a: 0.4 }, { t0: 15.6, x0: 7.5, v: 4.6, a: 0.55 }, { t0: 16.35, x0: 7.5, v: 4.6, a: 0.42 }];
function waveH(x, z, t, ts, dep = null) {
  let h = 0.07 * Math.sin(1.25 * x + 0.3 * z - 1.8 * t) + 0.045 * Math.sin(0.8 * z - 0.6 * x - 1.25 * t + 1.3) + 0.022 * Math.sin(2.6 * x + 1.9 * z - 3.1 * t);
  for (const b of BIG) { const u = ts - b.t0; if (u < 0 || u > 3.2) continue; const xc = b.x0 - b.v * u; h += b.a * Math.exp(-(((x - xc) / 1.25) ** 2)) * Math.sin(Math.PI * Math.min(1, u / 3.2)) * (1 + 0.25 * Math.sin(z * 0.7)); }
  const d = dep ?? terrain(x, z);
  return h * clamp(-d / 0.8, 0.0, 1);
}

// ---------- raft path (position + heading over state time) ----------
const PATH = (() => { const dt = 1 / 120; const out = []; let x = RX0, z = 0;
  for (let ts = 0; ts <= 47; ts += dt) {
    let yaw = 0, v = 0;
    if (ts >= 28.85 && ts < 31.0) { const u = seg(ts, 28.85, 31.0); yaw = Math.sin(u * Math.PI * 1.5) * 0.55 * Math.sin(u * Math.PI); v = 0.7 * smooth(seg(ts, 28.85, 29.3)); }
    else if (ts >= 31.0 && ts < 35.5) v = 0.32;
    else if (ts >= 35.5) { v = lerp(0.32, 2.5, smooth(seg(ts, 35.5, 36.3))); yaw = -0.08 * smooth(seg(ts, 36, 40)); }
    x += v * Math.cos(yaw) * dt; z += -v * Math.sin(yaw) * dt; out.push([x, z, yaw, v]); }
  return out; })();
function raftPose(ts) {
  const i = clamp(Math.floor(ts * 120), 0, PATH.length - 1); const [x, z, yaw0, v] = PATH[i];
  let yaw = yaw0, px = x, pz = z;
  if (ts > 23.7 && ts < 26.1) { const k = smoother(seg(ts, 23.75, 26.05)); yaw = k * Math.PI * 4; const a = Math.sin(k * Math.PI); px += Math.sin(ts * 3) * 0.18 * a; pz += -0.25 * a + Math.cos(ts * 3) * 0.12 * a; }
  return { x: px, z: pz, yaw, v };
}
// float level of the raft origin relative to the water surface
const lvl = (ts) => { if (ts < T_LAND) return -0.04; if (ts < 22.4) { const k = smooth(seg(ts, 18.45, 19.7)); return lerp(-0.04, -0.44, k) - wobble(ts, T_LAND, 2.2, 4) * 0.08; } return lerp(-0.44, 0.1, easeOutBack(seg(ts, 22.42, 23.1), 1.6)) ; };

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.28 }, grain: { value: 0.02 }, sat: { value: 1.12 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease, rel] ; rel 'R' = relative to the raft (x,z) at that moment ----------
const CK = [
  [0.0, [-6.5, 2.3, 1.75], [-6.62, 2.1, -0.4], 40],
  [0.3, [-6.5, 2.35, 2.0], [-6.62, 2.1, -0.4], 40],
  [1.78, [-2.0, 8.6, 17.5], [-4.6, 0.2, -2.6], 46, 'out'],
  [1.92, [-1.95, 8.7, 17.8], [-4.6, 0.2, -2.6], 46],
  [2.12, [-2.9, 1.2, 5.6], [-2.9, 0.85, 0.0], 46, 'whip'],
  [2.95, [-2.1, 1.0, 5.9], [-1.9, 0.55, 0.0], 46],
  [3.6, [-0.9, 1.05, 5.4], [-0.8, 0.75, 0.0], 44],
  [4.25, [-0.4, 1.0, 5.0], [-0.6, 0.65, 0.0], 42],
  [4.6, [0.0, 0.95, 5.2], [-0.4, 0.55, 0.0], 44],
  [5.8, [0.6, 0.8, 6.2], [0.1, 0.25, 0.0], 46],
  [6.05, [-0.4, 1.7, 6.6], [-0.9, 0.15, 0.0], 46, 'whip'],
  [7.85, [0.0, 1.6, 6.2], [-0.4, 0.15, 0.0], 46],
  [8.6, [0.6, 1.1, 5.4], [0.0, 0.15, 0.0], 44],
  [9.0, [1.15, 0.62, 3.25], [0.85, 0.12, 0.72], 40],
  [9.55, [1.1, 0.6, 3.1], [0.85, 0.12, 0.72], 40],
  [10.1, [0.0, 2.4, 7.9], [-0.4, -0.05, 0.0], 48],
  [11.3, [0.0, 2.6, 8.4], [-0.4, -0.05, 0.0], 48],
  [11.5, [1.8, 3.4, 5.9], [0.2, 0.15, 0.0], 46, 'whip'],
  [13.3, [1.6, 3.1, 5.5], [0.1, 0.15, 0.0], 46],
  [13.55, [-0.75, 1.35, 4.4], [-1.1, 0.5, 0.4], 42],
  [14.35, [-0.85, 1.3, 4.1], [-1.1, 0.5, 0.4], 42],
  [14.62, [1.9, 3.8, 4.9], [0.3, 0.2, 0.0], 44, 'whip'],
  [15.45, [1.9, 4.0, 5.1], [0.3, 0.2, 0.0], 44],
  [15.72, [1.6, 1.15, 7.4], [0.0, 0.25, 0.0], 48, 'whip'],
  [17.4, [1.0, 1.15, 7.0], [-0.6, 0.35, 0.0], 48],
  [18.3, [0.2, 1.0, 6.0], [-0.4, 0.55, 0.0], 46],
  [19.9, [0.55, 0.45, 5.9], [0.3, 0.25, 0.0], 46],
  [20.35, [0.45, -0.7, 3.7], [0.3, -0.62, 0.0], 46],
  [22.1, [0.45, -0.6, 4.0], [0.3, -0.5, 0.0], 46],
  [22.95, [0.55, 0.75, 5.3], [0.3, 0.45, 0.0], 44],
  [23.55, [0.55, 0.85, 5.1], [0.3, 0.55, 0.0], 44],
  [23.72, [0.3, 8.2, 0.9], [0.3, 0.0, -0.05], 46, 'whip'],
  [25.5, [0.3, 7.4, 0.8], [0.3, 0.0, -0.05], 46],
  [25.72, [-3.6, 1.6, 5.8], [-0.8, 0.6, 0.0], 44, 'whip'],
  [28.6, [-3.4, 1.55, 5.5], [-0.8, 0.6, 0.0], 44],
  [28.92, [0.2, 9.2, 1.3], [0.3, 0.0, -0.2], 48, 'whip', 'R'],
  [30.85, [0.2, 9.6, 1.3], [0.3, 0.0, -0.2], 48, null, 'R'],
  [31.1, [0.0, 0.8, 6.6], [0.0, 0.15, 0.0], 46, 'whip', 'R'],
  [32.75, [0.4, 0.85, 6.8], [0.3, 0.15, 0.0], 46, null, 'R'],
  [33.05, [1.9, 1.5, 8.3], [0.3, 1.5, 0.0], 48, 'whip', 'R'],
  [35.4, [1.6, 1.6, 7.8], [0.3, 1.5, 0.0], 48, null, 'R'],
  [36.4, [-1.6, 1.4, 7.2], [0.5, 1.3, 0.0], 50, null, 'R'],
  [36.72, [2.7, 0.95, 5.2], [-0.5, 1.35, 0.0], 46, 'whip', 'R'],
  [40.35, [2.45, 1.0, 4.85], [-0.6, 1.25, 0.0], 46, null, 'R'],
  [40.7, [1.6, 1.6, 5.9], [0.0, 1.25, 0.0], 46, 'whip', 'R'],
  [42.4, [1.9, 2.3, 9.4], [-0.4, 1.0, 0.0], 48, null, 'R'],
  [45.0, [-0.5, 4.6, 15.5], [-2.5, 0.6, -1.0], 50, null, 'R'],
];
function keyWorld(k, t) { if (k[5] !== 'R') return [k[1], k[2]]; const r = raftPose(stateT(t)); return [[k[1][0] + r.x, k[1][1], k[1][2] + r.z], [k[2][0] + r.x, k[2][1], k[2][2] + r.z]]; }
function camAt(t) {
  if (t <= CK[0][0]) { const [p, q] = keyWorld(CK[0], t); return [p, q, CK[0][3]]; }
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : b[4] === 'out' ? 1 - Math.pow(1 - u, 4) : smoother(u);
      const [pa, ta] = keyWorld(a, t), [pb, tb] = keyWorld(b, t);
      return [pa.map((v, j) => lerp(v, pb[j], k)), ta.map((v, j) => lerp(v, tb[j], k)), lerp(a[3], b[3], k)]; } }
  const L = CK[CK.length - 1]; const [p, q] = keyWorld(L, t); return [p, q, L[3]];
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe8f2, 40, 170);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3a8ee8) }, hor: { value: new THREE.Color(0xd8f0f8) }, eve: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float eve; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.06,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.6)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, mix(vec3(1.0), vec3(1.0,0.75,0.6), eve), smoothstep(0.52,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.6); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe8f4ff, 0x9a8a60, 1.2); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.7); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 80 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcdcff, 0.6); fill.position.set(6, 3, 20); scene.add(fill);
  const uwLight = new THREE.DirectionalLight(0x9ad8ff, 0.0); uwLight.position.set(0, -2, 10); scene.add(uwLight);
  // cartoon sun (sprite with a face)
  const sunTex = (angry) => canvasTex(512, 512, (g, w, h) => { const cx = w / 2, cy = h / 2;
    const gr = g.createRadialGradient(cx, cy, 60, cx, cy, 250); gr.addColorStop(0, 'rgba(255,230,120,0.9)'); gr.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffb21f'; g.strokeStyle = '#111'; g.lineWidth = 10; g.beginPath(); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; const q = i % 2 ? 150 : 205; g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(cx, cy, 128, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#111'; g.lineCap = 'round'; g.lineWidth = 14;
    if (angry) { for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 45, cy - 10, 16, 24, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(cx + s * 75, cy - 62); g.lineTo(cx + s * 22, cy - 40); g.stroke(); } g.beginPath(); g.arc(cx, cy + 62, 36, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); g.fillStyle = 'rgba(255,90,40,0.55)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 82, cy + 28, 22, 14, 0, 0, 7); g.fill(); } }
    else { for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * 45, cy - 5, 22, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } g.beginPath(); g.arc(cx, cy + 20, 50, 0.2, Math.PI - 0.2); g.stroke(); }
  });
  const sunHot = sunTex(true), sunHappy = sunTex(false);
  const sunSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunHot, transparent: true, depthWrite: false, fog: false, toneMapped: false })); sunSpr.scale.set(6, 6, 1); scene.add(sunSpr);

  // ---------- terrain (island + seabed), back half z <= ZC ----------
  const tSand = TX.sand(10);
  const sandM = new THREE.MeshStandardMaterial({ map: tSand.map, bumpMap: tSand.bump, bumpScale: 1.5, vertexColors: true, roughness: 0.95 });
  const sandCol = (y, x, z) => { const c = new THREE.Color(); if (y > 0.05) { c.setRGB(1.0, 0.97, 0.9); const gr = clamp((y - 0.75) / 0.25) * (0.5 + 0.5 * Math.sin(x * 2.3 + z * 1.7)); c.lerp(new THREE.Color(0.62, 0.8, 0.42), gr * 0.7); } else if (y > -0.25) c.setRGB(0.82, 0.72, 0.56); else c.setRGB(0.9, 0.86, 0.72).lerp(new THREE.Color(0.62, 0.74, 0.7), clamp(-y / 3)); return c; };
  function heightGrid(x0, x1, z0, z1, nx, nz) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const y = terrain(x, z); p.setY(i, y); uv.setXY(i, x / 3, z / 3); const c = sandCol(y, x, z); cols.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals(); return g;
  }
  const terr = new THREE.Mesh(heightGrid(-26, 74, -26, ZC, 300, 70), sandM); terr.receiveShadow = true; scene.add(terr);
  const FRONT = new THREE.Group(); scene.add(FRONT);
  { const m = new THREE.Mesh(heightGrid(-26, 74, ZC, ZC + 18, 300, 40), sandM); m.receiveShadow = true; FRONT.add(m); }
  // sand section face at z = ZC (cutaway): strip from y = -9 up to the terrain line
  const SEC = new THREE.Group(); scene.add(SEC);
  { const nx = 400, x0 = -26, x1 = 74; const pos = [], col = [], uv = [], idx = [];
    for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx); const top = terrain(x, ZC); for (const [y, k] of [[top, 0], [top - 0.25, 1], [-9, 2]]) { pos.push(x, y, ZC); uv.push(x / 2.5, y / 2.5); const c = k === 0 ? sandCol(top, x, ZC) : new THREE.Color().lerpColors(new THREE.Color(0xf2dca8), new THREE.Color(0xa07a4a), clamp((top - y) / 7)); if (k === 1) c.multiplyScalar(0.92); col.push(c.r, c.g, c.b); } if (i < nx) { const a = i * 3; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const tS = TX.soil(7, '#d8b880'); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tS.map, bumpMap: tS.bump, bumpScale: 1.5, vertexColors: true, roughness: 0.95 })); SEC.add(m);
    // shells and pebbles in the section
    const r = rng(14); const stM = sm(0xc8b8a0, { flatShading: true, roughness: 0.9 }); for (let i = 0; i < 220; i++) { const x = -22 + r() * 70; const top = terrain(x, ZC); const y = top - 0.3 - Math.pow(r(), 1.2) * 6; if (y < -8.5) continue; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.07, 0), stM); s.position.set(x, y, ZC + 0.005); s.scale.z = 0.4; SEC.add(s); }
    for (let i = 0; i < 26; i++) { const x = -20 + r() * 60; const y = terrain(x, ZC) - 0.5 - r() * 4; const sh = makeShell(); sh.rotation.set(Math.PI / 2, 0, r() * 6); sh.position.set(x, y, ZC + 0.01); sh.scale.setScalar(0.8); SEC.add(sh); }
    // a buried treasure chest deep in the section
    const chest = new THREE.Group(); box(chest, 0.6, 0.36, 0.4, sm(0x7a4a22), 0, 0, 0, 0.03); const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 16, 1, false, 0, Math.PI), sm(0x8a5a2a)); lid.rotation.z = Math.PI / 2; lid.position.y = 0.18; chest.add(lid); box(chest, 0.62, 0.05, 0.42, metal(0xd8b040), 0, 0.05, 0); chest.position.set(-4.4, -5.2, ZC - 0.15); chest.rotation.z = 0.2; SEC.add(chest); }

  // ---------- water ----------
  const CX = 0.32, CZ = 0.4; const NWX = 200; const WXW = CX * NWX; // grid follows the camera in x
  function waterGrid(z0, z1) { const nz = Math.round((z1 - z0) / CZ); const g = new THREE.PlaneGeometry(WXW, z1 - z0, NWX, nz); g.rotateX(-Math.PI / 2); g.translate(0, 0, (z0 + z1) / 2); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); g.userData.base = g.attributes.position.array.slice(); return g; }
  const waterM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0.05, transparent: true, opacity: 0.86, side: THREE.DoubleSide, depthWrite: false });
  const wBack = new THREE.Mesh(waterGrid(ZC - 24, ZC), waterM); wBack.renderOrder = 4; wBack.frustumCulled = false; scene.add(wBack);
  const wFront = new THREE.Mesh(waterGrid(ZC, ZC + 14), waterM); wFront.renderOrder = 4; wFront.frustumCulled = false; FRONT.add(wFront);
  const farSea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ color: 0x1f8ab0, roughness: 0.2 })); farSea.rotation.x = -Math.PI / 2; farSea.position.set(0, -0.06, -700 + ZC - 23.5); scene.add(farSea);
  const shallow = new THREE.Color(0x7ff0e0), mid = new THREE.Color(0x2ec0d0), deep = new THREE.Color(0x1478b0), foam = new THREE.Color(0xf4ffff);
  function updWater(mesh, ox, t, ts) {
    const g = mesh.geometry, p = g.attributes.position, c = g.attributes.color, B = g.userData.base; const col = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = B[i * 3] + ox, z = B[i * 3 + 2]; const d = terrain(x, z); const y = waveH(x, z, t, ts, d); p.setXYZ(i, x, y, z);
      const dep = y - d; if (dep < 0.0) { col.copy(foam); } else { col.copy(shallow).lerp(mid, clamp(dep / 1.6)).lerp(deep, clamp((dep - 1.6) / 2.2)); const crest = clamp((y - 0.12) / 0.25); col.lerp(foam, Math.max(crest * 0.75, clamp(1 - dep / 0.25) * 0.85)); }
      c.setXYZ(i, col.r, col.g, col.b); }
    p.needsUpdate = true; c.needsUpdate = true; g.computeVertexNormals();
  }
  // water section (cutaway curtain) at z = ZC: from the seabed up to the surface, semi-transparent with depth gradient
  const NCR = 8; const curtG = new THREE.BufferGeometry(); { const pos = new Float32Array((NWX + 1) * (NCR + 1) * 3), col = new Float32Array((NWX + 1) * (NCR + 1) * 3), idx = [];
    for (let i = 0; i < NWX; i++) for (let j = 0; j < NCR; j++) { const a = i * (NCR + 1) + j, b = a + NCR + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    curtG.setAttribute('position', new THREE.BufferAttribute(pos, 3)); curtG.setAttribute('color', new THREE.BufferAttribute(col, 3)); curtG.setIndex(idx); }
  const curtM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const curt = new THREE.Mesh(curtG, curtM); curt.renderOrder = 5; curt.frustumCulled = false; scene.add(curt);
  const lineG = new THREE.BufferGeometry(); { const idx = []; for (let i = 0; i < NWX; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } lineG.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NWX + 1) * 2 * 3), 3)); lineG.setIndex(idx); }
  const surfLine = new THREE.Mesh(lineG, new THREE.MeshBasicMaterial({ color: 0xeaffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); surfLine.renderOrder = 6; surfLine.frustumCulled = false; scene.add(surfLine);
  const cTop = new THREE.Color(0x8af0ff), cBot = new THREE.Color(0x0a3a7a);
  function updCurtain(ox, t, ts) {
    const p = curtG.attributes.position, c = curtG.attributes.color, lp = lineG.attributes.position; const col = new THREE.Color();
    for (let i = 0; i <= NWX; i++) { const x = (i - NWX / 2) * CX + ox; const d = terrain(x, ZC); const top = waveH(x, ZC, t, ts, d); const bot = Math.min(d, top);
      for (let j = 0; j <= NCR; j++) { const u = j / NCR; const y = lerp(top, bot, u); const k = i * (NCR + 1) + j; p.setXYZ(k, x, y, ZC + 0.002); col.copy(cTop).lerp(cBot, clamp((top - y) / 4.5)); c.setXYZ(k, col.r, col.g, col.b); }
      lp.setXYZ(i * 2, x, top + 0.02, ZC + 0.004); lp.setXYZ(i * 2 + 1, x, top - (top > d + 0.03 ? 0.045 : 0), ZC + 0.004); }
    p.needsUpdate = true; c.needsUpdate = true; lp.needsUpdate = true; curtG.computeBoundingSphere();
  }
  // underwater back wall (gives the water volume depth)
  let uwWall;
  { const g = new THREE.PlaneGeometry(400, 12, 1, 6); const cols = []; const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const c = new THREE.Color(0x2a9ad0).lerp(new THREE.Color(0x0a3a6a), clamp((6 - y) / 12)); cols.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.translate(100, -6.3, 0);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); m.position.z = -9; scene.add(m); uwWall = m; }
  // light rays under water
  const rayT = canvasTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(w * 0.2, 0, w * 0.6, h); });
  const rays = []; for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6 + hash(i) * 0.7, 4), new THREE.MeshBasicMaterial({ map: rayT, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.geometry.translate(0, -2, 0); m.rotation.z = 0.35; m.renderOrder = 2; scene.add(m); rays.push(m); }

  // ---------- island decor ----------
  const palms = [[-8.4, -3.6, 4.6, 1, 0.3, 0.4], [-5.4, -4.9, 4.0, 2, 0.45, -0.6], [-7.2, -1.1, 3.6, 3, 0.55, 2.4], [-9.6, -1.7, 3.4, 4, 0.3, 1.2]].map(([x, z, h, s, l, ry]) => { const p = makePalm(h, s, l); p.position.set(x, terrain(x, z) - 0.05, z); p.rotation.y = ry; scene.add(p); return p; });
  { const r = rng(31); const rockM = sm(0x8a8a86, { flatShading: true, roughness: 0.9 });
    for (let i = 0; i < 16; i++) { const a = r() * 6.28, d = 3.2 + r() * 2.8; const x = ISL.x + Math.cos(a) * d, z = ISL.z + Math.sin(a) * d / 1.1; if (z > ZC - 0.3) continue; const s = 0.15 + r() * 0.35; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 1), rockM); st.position.set(x, terrain(x, z) + s * 0.3, z); st.scale.y = 0.6; st.rotation.set(r(), r(), r()); st.castShadow = true; scene.add(st); }
    // SOS of stones on the sand
    const sosM = sm(0xf2f2f2, { flatShading: true }); const letters = { S: [[0.3, 0.5], [0.1, 0.55], [-0.1, 0.45], [-0.15, 0.25], [0.05, 0.05], [0.2, -0.1], [0.15, -0.3], [-0.05, -0.4], [-0.25, -0.35]], O: Array.from({ length: 10 }, (_, k) => [Math.cos(k / 10 * 6.28) * 0.28, Math.sin(k / 10 * 6.28) * 0.45 + 0.05]) };
    [['S', -1.0], ['O', 0], ['S', 1.0]].forEach(([L, ox]) => letters[L].forEach(([px, pz]) => { const x = -6.9 + ox * 0.75 + px, z = -2.3 - pz; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.075, 0), sosM); s.position.set(x, terrain(x, z) + 0.03, z); s.castShadow = true; scene.add(s); }));
    for (let i = 0; i < 5; i++) { const sf = makeStarfish([0xff6a4a, 0xffb02a, 0xff5a9a][i % 3]); const x = -3.9 - r() * 3, z = -0.4 + r() * 1.4; sf.position.set(x, terrain(x, z) + 0.01, z); sf.rotation.y = r() * 6; scene.add(sf); }
    for (let i = 0; i < 8; i++) { const sh = makeShell(); const x = -4.2 - r() * 5, z = -2 + r() * 3; if (z > ZC - 0.2) continue; sh.position.set(x, terrain(x, z), z); sh.rotation.y = r() * 6; scene.add(sh); } }
  // pile of spare logs on the beach (decor)
  { for (let i = 0; i < 4; i++) { const l = makeLog(2.0, 0.16, 40 + i); const x = -5.3 + (i % 3) * 0.33 + (i > 2 ? 0.16 : 0), z = -1.6; l.position.set(x, terrain(x, z) + 0.15 + (i > 2 ? 0.28 : 0), z); l.rotation.y = 0.15; scene.add(l); } }
  // seabed life near the raft
  const weeds = []; { const r = rng(55); for (let i = 0; i < 40; i++) { const x = -2 + r() * 34, z = -0.2 - r() * 5; const d = terrain(x, z); if (d > -0.9) continue; const w = makeSeaweed(0.6 + r() * 0.9, i); w.position.set(x, d, z); scene.add(w); weeds.push(w); }
    const coralM = [sm(0xff7a9a), sm(0xffa04a), sm(0xb07aff)]; for (let i = 0; i < 30; i++) { const x = -1 + r() * 32, z = -0.3 - r() * 4; const d = terrain(x, z); if (d > -1) continue; const c = new THREE.Group(); for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.3 + r() * 0.3, 6), coralM[i % 3]); b.position.set((r() - 0.5) * 0.15, 0.15, (r() - 0.5) * 0.15); b.rotation.set((r() - 0.5) * 0.9, 0, (r() - 0.5) * 0.9); c.add(b); } c.position.set(x, d, z); scene.add(c); }
    const rockM = sm(0x6a7a7a, { flatShading: true, roughness: 0.9 }); for (let i = 0; i < 30; i++) { const x = -1 + r() * 34, z = -r() * 5 + 0.6; const d = terrain(x, z); if (d > -0.8) continue; const s = 0.1 + r() * 0.3; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 1), rockM); st.position.set(x, d + s * 0.2, z); st.scale.y = 0.6; scene.add(st); }
    for (let i = 0; i < 10; i++) { const sf = makeStarfish([0xff6a4a, 0xffb02a, 0xff5a9a][i % 3]); const x = -1 + r() * 30, z = 0.2 + r() * 1; const d = terrain(x, z); if (d > -1) continue; sf.position.set(x, d + 0.02, z); sf.rotation.y = r() * 6; scene.add(sf); } }
  const fishes = []; { for (let i = 0; i < 9; i++) { const f = makeFish([0xff9a1f, 0xffd21f, 0x4ac8ff, 0xff5a7a][i % 4], 0.8 + hash(i) * 0.5); scene.add(f); fishes.push(f); } }
  const crab = makeCrab(); scene.add(crab);
  // shark fin and a turtle
  const fin = makeFin(); scene.add(fin);
  const turtle = new THREE.Group(); { const sh = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), sm(0x4a8a3a)); sh.scale.set(1.25, 0.6, 1); turtle.add(sh);
    const pt = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#4a8a3a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a5a22'; g.lineWidth = 8; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 70 + (j % 2) * 35, y = j * 60; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; k ? g.lineTo(x + Math.cos(a) * 32, y + Math.sin(a) * 32) : g.moveTo(x + 32, y); } g.closePath(); g.stroke(); } }); sh.material.map = pt;
    const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 20), sm(0xe8d890)); belly.scale.set(1.05, 1, 0.82); turtle.add(belly); const skin = sm(0x8ab85a);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), skin); head.position.set(0.5, 0.04, 0); head.scale.set(1.3, 1, 1); turtle.add(head); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), sm(0x111111)); e.position.set(0.58, 0.08, s * 0.06); turtle.add(e); }
    const flips = []; for (const [x, s] of [[0.22, 1], [0.22, -1], [-0.28, 1], [-0.28, -1]]) { const f = new THREE.Group(); f.position.set(x, 0, s * 0.3); const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), skin); m.scale.set(1.2, 0.25, x > 0 ? 2.2 : 1.2); m.position.z = s * 0.12; f.add(m); turtle.add(f); flips.push([f, s]); } turtle.userData.flips = flips; shadowAll(turtle); scene.add(turtle); }

  // ---------- raft ----------
  const RG = new THREE.Group(); scene.add(RG);
  const logs = []; for (let i = 0; i < RAFT.n; i++) { const l = makeLog(RAFT.len, RAFT.r, i + 1); RG.add(l); logs.push(l); }
  const bandH = RAFT.r * 2 + 0.06, bandW = (RAFT.n - 1) * RAFT.gap + RAFT.r * 2 + 0.06;
  const bands = RAFT.beamZ.map((z) => { const b = makeBand(bandW, bandH, 0.04); b.position.set(0, 0, z); RG.add(b); return b; });
  const knots = RAFT.beamZ.map((z) => { const k = makeKnot(); k.position.set(0.6, RAFT.r + 0.05, z + 0.02); RG.add(k); return k; });
  const ropeBits = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 6), ropeMat()); m.castShadow = true; scene.add(m); ropeBits.push(m); }
  const beams = RAFT.beamZ.map((z, k) => { const b = makeLog((RAFT.n - 1) * RAFT.gap + 0.55, RAFT.beamR, 20 + k); b.rotation.y = Math.PI / 2; b.position.set(0, RAFT.r + RAFT.beamR - 0.03, z); RG.add(b); return b; });
  const lashings = []; for (const z of RAFT.beamZ) for (const i of [0, 2, 4, 6]) { const l = makeLashing(0.2); l.position.set(logX(i), RAFT.r - 0.02, z); l.scale.set(1, 1, 1); RG.add(l); lashings.push(l); }
  const BZ = [0.95, 0.35, -0.25, -0.85], BXS = [-0.85, 0, 0.85], BY = -RAFT.r - 0.1;
  const bottles = []; { let k = 0; for (const z of BZ) for (const x of BXS) { const b = makeBottle([0x4aa8ff, 0x5ad87a, 0xb8e0ff][k % 3], k === 1 ? 'ПОДПИШИСЬ' : null, k); b.position.set(x + (hash(k) - 0.5) * 0.1, BY, z); b.rotation.set(0, Math.PI / 2 * (k % 2 ? 1 : -1), 0); RG.add(b); bottles.push(b); k++; } }
  const bRopes = BZ.map((z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, bandW - 0.1, 6), ropeMat()); m.rotation.z = Math.PI / 2; m.position.set(0, BY + 0.06, z); RG.add(m); return m; });
  const bTies = []; for (const z of BZ) for (const x of BXS) { const m = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 6, 16), ropeMat()); m.position.set(x, BY, z); RG.add(m); bTies.push(m); }
  const rudder = makeRudder(); rudder.position.set(-1.42, 0.42, 0.25); RG.add(rudder);
  const rudderMount = new THREE.Group(); { box(rudderMount, 0.18, 0.12, 0.18, sm(0x6a4422), -1.42, 0.24, 0.25); RG.add(rudderMount); }
  const mast = makeMast(3.1, 1.3, 1.65); mast.position.set(0.82, RAFT.r, 0.0); RG.add(mast); const MU = mast.userData;
  const mastBase = new THREE.Group(); box(mastBase, 0.3, 0.1, 0.3, sm(0x6a4422), 0.82, RAFT.r + 0.05, 0); RG.add(mastBase);
  const stays = [[-0.55, 1], [0.55, 1]].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1, 4), ropeMat()); m.geometry.translate(0, 0.5, 0); RG.add(m); return m; });
  const canopy = makeCanopy(1.05, 1.95, 1.75); canopy.position.set(-0.75, RAFT.r, 0.0); RG.add(canopy); const CU = canopy.userData;
  const coconut = new THREE.Group(); { const c = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), sm(0x6a4422)); coconut.add(c); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 5), sm(0xff4a8a)); st.position.set(0.03, 0.12, 0); st.rotation.z = -0.3; coconut.add(st); const um = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.05, 10), sm(0x4ac8ff)); um.position.set(-0.05, 0.2, 0); coconut.add(um); }
  shadowAll(RG);
  // the first lonely log (thrown into the water)
  const solo = makeLog(2.0, 0.19, 99); scene.add(solo);

  // ---------- hero ----------
  const hero = new Char3D({ smooth: true, coat: '#f4efe2', pants: '#2f6ac8', shoes: '#f2c49b', sole: '#d8a07a', coatLen: 0, hair: '#5a3018', skin: '#f2c49b', cuff: '#f4efe2', stubble: true, patches: [[0.1, 0.15, 0.12, 0.1, '#e8a03a', 0.2], [-0.12, 0.45, 0.1, 0.09, '#5ab8e8', -0.3]] });
  scene.add(hero.group); hero.group.scale.setScalar(0.8);
  { // shorts: shins are bare skin
    for (const kn of hero.knees) kn.children.forEach((o) => { if (o.isMesh) o.material = hero.M.skin; });
    for (const th of hero.legs) { const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.12, 0.08, 16), hero.M.pants); cuff.position.y = -0.4; th.add(cuff); }
    // torn shirt: ragged hem + red bandana
    const tm = new THREE.MeshStandardMaterial({ color: '#f4efe2', roughness: 0.7 }); for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; const tri = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 4), tm); tri.rotation.x = Math.PI; tri.position.set(Math.cos(a) * 0.225, -0.05, Math.sin(a) * 0.165); hero.hips.add(tri); }
    const bm = new THREE.MeshStandardMaterial({ color: '#e8302a', roughness: 0.6 }); const band = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.045, 10, 32), bm); band.rotation.x = Math.PI / 2 - 0.2; band.position.set(0, 0.48, -0.02); band.scale.set(1, 0.96, 1); hero.head.add(band);
    const kt = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), bm); kt.position.set(0, 0.5, -0.32); hero.head.add(kt); for (const s of [-1, 1]) { const tl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.02), bm); tl.position.set(s * 0.05, 0.42, -0.36); tl.rotation.set(0.3, 0, s * 0.35); hero.head.add(tl); }
    for (let k = 0; k < 3; k++) box(hero.spine, 0.42, 0.04, 0.02, sm(0x5ab8e8), 0, 0.22 + k * 0.12, 0.165); }
  const people = [hero];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const sunglasses = new THREE.Group(); { const gm = sm(0x111111, { roughness: 0.2 }); for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 16), gm); l.rotation.x = Math.PI / 2; l.position.set(s * 0.12, 0.31, 0.29); l.scale.set(1.1, 1, 0.8); sunglasses.add(l); } box(sunglasses, 0.1, 0.02, 0.02, gm, 0, 0.33, 0.3); hero.head.add(sunglasses); }

  // ---------- particles: splashes, bubbles, foam ----------
  const dropM = new THREE.MeshStandardMaterial({ color: 0xe8ffff, roughness: 0.1, transparent: true, opacity: 0.9 });
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), dropM, 500); drops.frustumCulled = false; drops.renderOrder = 7; scene.add(drops);
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false });
  const rings = []; for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 6, 40), ringM.clone()); r.rotation.x = Math.PI / 2; r.renderOrder = 7; scene.add(r); rings.push(r); }
  const bubM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false });
  const bubs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), bubM, 160); bubs.frustumCulled = false; bubs.renderOrder = 3; scene.add(bubs);
  const foamM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
  const foams = new THREE.InstancedMesh(new THREE.CircleGeometry(0.22, 12), foamM, 90); foams.frustumCulled = false; foams.renderOrder = 6; scene.add(foams);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.25, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new RaftHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), e3 = new THREE.Euler();

  // ---------- helpers ----------
  const place = (ch, parent, x, y, z, ry) => { if (ch.group.parent !== parent) parent.add(ch.group); ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const SIT = { legR: [1.45, 0.12], legL: [1.45, 0.16], kneeR: 1.45, kneeL: 1.45, hipY: -0.5 };
  const SITF = { legR: [1.5, 0.12], legL: [1.5, 0.16], kneeR: 0.2, kneeL: 0.2, hipY: -0.83, spine: [-0.1, 0, 0] }; // sitting on the deck, legs forward
  const KNEEL = { legR: [0.15, 0.1], legL: [1.2, 0.1], kneeR: 1.95, kneeL: 1.45, hipY: -0.5, spine: [0.3, 0, 0] };
  const SWIM = (ts) => { const s = Math.sin(ts * 7); return { armR: [1.4 + s * 0.4, 0.6, 0], armL: [1.4 - s * 0.4, 0.6, 0], elbowR: 0.6, elbowL: 0.6, legR: [0.3 + s * 0.3, 0.1], legL: [0.3 - s * 0.3, 0.1], kneeR: 0.4, kneeL: 0.4, head: [-0.15, 0, 0] }; };
  const talk = (t) => (Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const DECK = RAFT.r; // top of the logs (local y)
  // splash events: [t, x, z, size]
  const SPL = [[T_SPLASH1, -0.7, 0, 1.1], [T_FALL1 + 0.02, -0.75, 0.1, 1.3], [9.62, -2.05, 0.35, 1.2], [T_LAND, RX0, 0, 1.5], [22.55, RX0, 0, 1.0]];
  for (let i = 0; i < RAFT.n; i++) SPL.push([6.42 + i * 0.16, RX0 + logX(i), 0, 0.55]);
  SPL.push([12.42, RX0, 0.72, 0.6], [12.72, RX0, -0.72, 0.6]);
  const soloPose = (ts) => { // world pose of the first log
    if (ts < T_THROW) return null; // in hands
    if (ts < T_SPLASH1) { const u = seg(ts, T_THROW + 0.08, T_SPLASH1); const x = lerp(SHORE + 0.3, -0.7, u), y = lerp(1.75, 0.0, u) + Math.sin(u * Math.PI) * 1.4; return { x, y, z: 0, rz: -u * 4, ry: 0 }; }
    let x = -0.7, ry = 0, rz = 0; if (ts > T_FALL1 - 0.12) { const u = ts - (T_FALL1 - 0.12); x = -0.7 + u * 2.0 + Math.min(u, 0.3) * 1.5; ry = -u * 0.5; rz = u < 0.4 ? -u * 8 : -3.2; }
    return { x, y: waveH(x, 0, 0, 0) * 0 - 0.03, z: 0, rz, ry, float: true };
  };

  function heroUpdate(t, ts, rp) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; sunglasses.visible = false; coconut.visible = false; hero.group.rotation.set(0, 0, 0);
    const T = (x, z) => terrain(x, z);
    const water = (x, z) => waveH(x, z, t, ts);
    if (ts < 1.9) { // hook: jumping and waving on the island
      const x = -6.62, z = -0.4; const jump = Math.abs(Math.sin(ts * 7.5)) * 0.18; place(hero, scene, x, T(x, z) + jump, z, 0); const w = Math.sin(ts * 15);
      p = { armR: [2.8, 0.5 + w * 0.35, 0], armL: [2.8, 0.5 - w * 0.35, 0], elbowR: 0.3, elbowL: 0.3, legR: [0.1, 0.12], legL: [0.1, 0.12], head: [-0.1, 0, w * 0.06] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' };
    } else if (ts < T_SPLASH1 + 0.1) { // carry the log over the head and throw it
      const x = SHORE, z = 0.0; place(hero, scene, x, T(x, z), z, 0.35);
      if (ts < T_THROW) { const k = smooth(seg(ts, 1.9, 2.15)); p = { armR: [2.9 * k + 0.5, 0.2, 0], armL: [2.9 * k + 0.5, 0.2, 0], elbowR: 0.5, elbowL: 0.5, spine: [-0.15 * k, 0, 0], legR: [0.15, 0.1], legL: [-0.1, 0.1], kneeR: 0.15, kneeL: 0.1 }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      else { const k = smooth(seg(ts, T_THROW, T_THROW + 0.15)); p = { armR: [lerp(3.4, 1.4, k), 0.25, 0], armL: [lerp(3.4, 1.4, k), 0.25, 0], elbowR: 0.2, elbowL: 0.2, spine: [lerp(-0.2, 0.35, k), 0, 0], legR: [0.4, 0.1], legL: [-0.3, 0.1], kneeR: 0.3 }; f = { eyes: 'open', mouth: 'grin', brow: null }; if (ts > 2.6) { p.spine = [0.1, 0, 0]; p.armR = [0.8, 0.3, 0]; p.armL = [0.8, 0.3, 0]; f = { eyes: 'happy', mouth: 'grin' }; } }
    } else if (ts < T_TIE) { // standing on the lonely log; it slips away
      const sp = soloPose(ts); const lx = -0.7; const wy = water(lx, 0);
      if (ts < T_HOPL) { const u = seg(ts, T_HOP, T_HOPL); const x0 = SHORE, y0 = T(SHORE, 0); place(hero, scene, lerp(x0, lx, u), lerp(y0, wy + 0.15, u) + Math.sin(u * Math.PI) * 0.55, 0, lerp(0.35, 0.1, u));
        if (ts < T_HOP) { p = { spine: [0.1, 0, 0], armR: [0.8, 0.3, 0], armL: [0.8, 0.3, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
        else { p = { legR: [1.0, 0.12], legL: [1.0, 0.12], kneeR: 1.4, kneeL: 1.4, armR: [2.7, 0.4, 0], armL: [2.7, 0.4, 0], elbowR: 0.2, elbowL: 0.2, hipY: -0.05 }; f = { eyes: 'squeeze', mouth: 'grin', brow: null }; } }
      else if (ts < T_BUT) { place(hero, scene, lx, wy + 0.15, 0, 0.1); const k = 1 - seg(ts, T_HOPL, T_HOPL + 0.15); const wob = Math.sin(ts * 5) * 0.05; hero.group.rotation.z = wob; sunglasses.visible = ts > 3.38;
        p = { hipY: -0.2 * k, kneeR: 0.5 * k, kneeL: 0.5 * k, armR: [0.35, 0.75, 0], elbowR: 1.9, armL: [0.35, 0.75, 0], elbowL: 1.9, legR: [0.05, 0.2], legL: [0.05, 0.2], spine: [-0.12, 0, 0], head: [-0.15, 0, 0.08] }; f = { eyes: 'happy', mouth: 'grin', brow: null };
        if (ts > 3.38) { p.armR = [2.9, 0.55, 0]; p.elbowR = 0.15; } }
      else if (ts < T_FALL1 - 0.1) { place(hero, scene, lx, wy + 0.15, 0, 0.1); sunglasses.visible = ts < 4.6; const wob = Math.sin(ts * 11) * 0.25; hero.group.rotation.z = wob * 0.35; p = { armR: [0.3, 1.35 + wob, 0], armL: [0.3, 1.35 - wob, 0], elbowR: 0.2, elbowL: 0.2, legR: [0.05, 0.22], legL: [0.05, 0.22], kneeR: 0.25, kneeL: 0.25, hipY: -0.05 }; f = { eyes: 'happy', mouth: 'grin', brow: null }; if (ts > T_BUT) f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      else if (ts < T_FALL1 + 0.35) { const u = seg(ts, T_FALL1 - 0.1, T_FALL1 + 0.35); place(hero, scene, lx - u * 0.15, wy + 0.15 - easeIn(u) * 1.6, 0.1, 0.1); hero.group.rotation.z = 0.35 + u * 0.4; p = { armR: [2.8, 0.6, 0], armL: [2.8, 0.6, 0], elbowR: 0.2, elbowL: 0.2, legR: [0.9 * u, 0.2], legL: [0.6, 0.2], kneeR: 0.4 }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      else { const u = smooth(seg(ts, T_FALL1 + 0.35, T_FALL1 + 0.8)); place(hero, scene, lx - 0.15, wy - lerp(1.45, 1.05, u) + Math.sin(ts * 4) * 0.03, 0.1, 0.1); p = SWIM(ts); f = { eyes: 'half', mouth: ts > 5.5 ? 'wavy' : 'blow', brow: 'worried' }; }
    } else if (ts < T_THEREFORE) { // first raft: push logs from the beach, then hold it in the water
      if (ts < 7.3) { const x = SHORE + 0.15 + Math.sin(ts * 6) * 0.05; place(hero, scene, x, T(x, 0.25), 0.25, 0.9); const s = Math.sin(ts * 12); p = { armR: [1.5, 0.15, 0], armL: [1.5, 0.15, 0], elbowR: 0.3 + s * 0.2, elbowL: 0.3 - s * 0.2, spine: [0.35, 0, 0], legR: [0.45, 0.05], legL: [-0.35, 0.05], kneeR: 0.35, head: [-0.2, -0.6, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      else if (ts < 9.45) { const x = -2.05, z = 0.35; place(hero, scene, x, T(x, z), z, 0.55); p = { armR: [1.4, 0.2, 0], armL: [1.4, 0.2, 0], elbowR: 0.4, elbowL: 0.4, spine: [0.15, 0, 0], legR: [0.25, 0.1], legL: [-0.15, 0.1] }; f = { eyes: 'open', mouth: 'grin', brow: null };
        if (ts > T_WAVE1 + 0.3) { const k = Math.sin(ts * 8) * 0.1; p.spine = [0.25 + k, 0, 0]; p.elbowR = 0.9; p.elbowL = 0.9; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; }
        if (ts > T_SNAP - 0.05) { const u = seg(ts, T_SNAP - 0.05, 9.45); hero.group.rotation.x = -u * 0.6; p = { armR: [2.4, 0.4, 0], armL: [2.4, 0.4, 0], elbowR: 0.2, elbowL: 0.2, spine: [-0.3, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; } }
      else if (ts < 9.95) { const u = seg(ts, 9.45, 9.75); const x = -2.05 - u * 0.4, z = 0.35; place(hero, scene, x, T(x, z) - easeIn(u) * 0.6, z, 0.55); hero.group.rotation.x = -0.6 - u * 0.9; p = { armR: [2.8, 0.6, 0], armL: [2.8, 0.6, 0], legR: [1.4, 0.2], legL: [1.1, 0.2] }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      else { const x = -2.45, z = 0.35; const u = smooth(seg(ts, 9.95, 10.4)); place(hero, scene, x, water(x, z) - lerp(1.6, 1.08, u) + Math.sin(ts * 4) * 0.03, z, 0.3); p = SWIM(ts); f = ts > 10.4 ? { eyes: 'dizzy', mouth: 'wavy', brow: null } : { eyes: 'squeeze', mouth: 'blow', brow: 'worried' }; }
    } else if (ts < T_STRONG) { // rebuild: in the water at the stern, pulling ropes tight
      const x = RX0 - 1.95, z = 0.55; place(hero, scene, x, T(x, z) + 0.0, z, 0.75); p = { armR: [1.3, 0.2, 0], armL: [1.3, 0.2, 0], elbowR: 0.4, elbowL: 0.4 }; f = { eyes: 'open', mouth: 'smile', brow: null };
      if (ts < 12.0) { p = { armR: [0.4, 0.3, 0], armL: [0.4, 0.3, 0], head: [-0.3, 0.3, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
      else if (ts < 13.3) { p = { armR: [2.6, 0.5, 0], armL: [0.3, 0.2, 0], elbowR: 0.4, head: [-0.35, 0, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
      else if (ts < 14.4) { const s = Math.sin((ts - 13.3) * 14); p = { armR: [1.2 + s * 0.25, 0.1, 0], armL: [1.0 - s * 0.25, 0.15, 0], elbowR: 1.2 - s * 0.4, elbowL: 1.2 + s * 0.4, spine: [-0.15 + Math.abs(s) * 0.1, 0, 0], head: [0.1, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      else { p = { armR: [1.4, 0.3, 0], elbowR: 1.4, armL: [0.2, 0.15, 0], head: [0, 0.2, 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_WEIGHT + 0.1) { // on the beach, proud, watching the wave test
      const x = SHORE, z = 0.1; place(hero, scene, x, T(x, z), z, 0.55); p = { armR: [0.9, 0.15, 0], armL: [0.9, 0.15, 0], elbowR: 1.9, elbowL: 1.9, spine: [-0.1, 0, 0], head: [-0.05, 0.3, 0] }; f = { eyes: 'half', mouth: 'smile', brow: null };
      if (ts > T_STRONGER - 0.2) { p = { armR: [2.7, 0.3, 0], armL: [2.7, 0.3, 0], elbowR: 0.3, elbowL: 0.3 }; f = { eyes: 'happy', mouth: 'grin' }; hero.group.position.y += Math.abs(Math.sin(ts * 9)) * 0.12; }
    } else if (ts < T_LAND) { // big jump onto the raft
      const u = seg(ts, T_WEIGHT + 0.1, T_LAND); const a = V3(SHORE, terrain(SHORE, 0.1), 0.1); RG.updateMatrixWorld(true); const b = RG.localToWorld(V3(0.0, DECK, 0.05));
      place(hero, scene, lerp(a.x, b.x, u), lerp(a.y, b.y, u) + Math.sin(u * Math.PI) * 1.6, lerp(a.z, b.z, u), 0.2); hero.group.rotation.z = -Math.sin(u * Math.PI) * 0.25;
      p = { legR: [1.2, 0.12], legL: [1.2, 0.12], kneeR: 1.6, kneeL: 1.6, armR: [2.8, 0.4, 0], armL: [2.8, 0.4, 0], elbowR: 0.2, elbowL: 0.2, spine: [0.2, 0, 0], hipY: -0.05 }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' };
    } else { // aboard
      const st = (x, z, ry) => place(hero, RG, x, DECK, z, ry);
      if (ts < T_SPIN) { st(0.0, 0.05, 0.1);
        if (ts < 18.6) { const k = 1 - seg(ts, T_LAND, 18.6); p = { hipY: -0.3 * k, kneeR: 0.9 * k, kneeL: 0.9 * k, legR: [0.45 * k, 0.12], legL: [0.45 * k, 0.12], armR: [0.8, 0.9 * k, 0], armL: [0.8, 0.9 * k, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
        else if (ts < T_FLOATS) { p = { armR: [0.5, 0.7, 0], armL: [0.5, 0.7, 0], elbowR: 1.4, elbowL: 1.4, head: [0.35, 0, 0], spine: [0.15, 0, 0] }; f = { eyes: 'wide', mouth: 'wavy', brow: 'worried' }; if (ts > T_BOTTLES + 0.4) { p.head = [0.45, 0.2, 0]; f = { eyes: 'open', mouth: 'o', brow: 'up' }; } }
        else { const j = Math.abs(Math.sin((ts - T_FLOATS) * 7)) * 0.15 * (ts < 23.3 ? 1 : 0); hero.group.position.y += j; p = { armR: [2.7, 0.35, 0], armL: [2.7, 0.35, 0], elbowR: 0.3, elbowL: 0.3 }; f = { eyes: 'happy', mouth: 'grin' }; } }
      else if (ts < 26.0) { st(0.0, 0.05, 0.1); const sw = Math.sin(ts * 6) * 0.15; hero.group.rotation.z = sw * 0.6; p = { armR: [0.4, 0.9 + sw, 0], armL: [0.4, 0.9 - sw, 0], elbowR: 0.3, elbowL: 0.3, head: [0, 0, sw * 2], legR: [0.05, 0.2], legL: [0.05, 0.2] }; f = { eyes: 'dizzy', mouth: 'wavy', brow: null }; }
      else if (ts < T_RUL - 0.3) { // install the rudder, then try it
        if (ts < T_BOARD) { st(-0.95, 0.45, -0.5); p = { ...KNEEL, armR: [1.1, 0.0, 0], armL: [1.1, 0.0, 0], elbowR: 0.4, elbowL: 0.4, head: [0.35, -0.3, 0] }; const s = Math.sin(ts * 16); p.armR = [1.0 + s * 0.3, 0.0, 0]; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
        else { st(-0.55, 0.3, 0.1); const s = Math.sin((ts - T_BOARD) * 4.5); p = { armR: [0.75, 0.15 + s * 0.12, 0], elbowR: 0.35, armL: [0.3, 0.2, 0], head: [0.1, -0.4, 0] }; f = { eyes: 'open', mouth: 'smile', brow: null }; if (ts > T_TURN) f = { eyes: 'happy', mouth: 'grin' }; } }
      else if (ts < T_SLOW) { st(-0.55, 0.3, 0.1); p = { armR: [0.75, 0.2, 0], elbowR: 0.35, armL: [2.0, 0.4, 0], elbowL: 0.3, head: [-0.3, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
      else if (ts < T_SAIL0) { st(-0.35, 0.2, 0.1); place(hero, RG, -0.35, DECK + 0.02, 0.2, 0.1); p = { ...SITF, spine: [0.45, 0, 0], armR: [1.0, 0.1, 0], elbowR: 2.3, armL: [0.6, 0.4, 0], elbowL: 1.3, head: [0.25, 0, 0.25] }; f = { eyes: 'half', mouth: 'flat', brow: 'flat' }; if (ts > 31.9) { const s = Math.sin(ts * 8); p = { ...SITF, armR: [0.4 + s * 0.4, 1.1, 0], armL: [0.4 - s * 0.4, 1.1, 0], elbowR: 0.3, elbowL: 0.3, spine: [0.3, 0, 0] }; f = { eyes: 'half', mouth: 'wavy', brow: 'worried' }; } }
      else if (ts < T_CANOPY0) { // hoist the sail, then speed!
        if (ts < 35.2) { st(0.25, 0.35, 0.3); const s = Math.sin((ts - 33.4) * 9); p = { armR: [2.7 + s * 0.25, 0.2, 0], elbowR: 0.3 + Math.max(0, s) * 0.8, armL: [2.7 - s * 0.25, 0.2, 0], elbowL: 0.3 + Math.max(0, -s) * 0.8, head: [-0.4, 0.3, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
        else { st(-0.55, 0.3, 0.1); p = { armR: [0.75, 0.2, 0], elbowR: 0.35, armL: [2.6, 0.5, 0], elbowL: 0.3, spine: [-0.1, 0, 0], head: [-0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; if (ts > T_FAST) { p.spine = [-0.25, 0, 0]; f = { eyes: 'squeeze', mouth: 'scream', brow: 'up' }; hero.group.rotation.x = -0.12; } } }
      else if (ts < T_CONGRATS) { // hot sun -> canopy -> chill with a coconut
        place(hero, RG, -0.6, DECK + 0.02, 0.25, 0.25);
        if (ts < T_CANOPY + 0.2) { const s = Math.sin(ts * 10); p = { ...SITF, armR: [2.3 + s * 0.3, 0.3, 0], elbowR: 1.3, armL: [0.4, 0.4, 0], spine: [-0.05, 0, 0], head: [-0.2, 0, 0] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; }
        else if (ts < 39.4) { p = { ...SITF, armR: [0.5, 0.4, 0], armL: [0.5, 0.4, 0], head: [-0.45, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
        else { coconut.visible = true; p = { ...SITF, spine: [-0.25, 0, 0], armR: [1.2, 0.3, 0], elbowR: 1.6, armL: [2.9, 0.7, 0], elbowL: 2.3, head: [0.05, 0, 0.12] }; f = { eyes: 'happy', mouth: 'smile' }; sunglasses.visible = true; } }
      else { // celebrate; sailing away
        if (ts < 41.3 || ts > T_SAVED) { st(-0.35, 0.3, 0.15); const j = Math.abs(Math.sin(ts * 7)); hero.group.position.y += j * 0.16; p = { armR: [2.8, 0.45 + j * 0.2, 0], armL: [2.8, 0.45 + j * 0.2, 0], elbowR: 0.2, elbowL: 0.2, legR: [0.2 * j, 0.1], legL: [0.2 * j, 0.1], kneeR: 0.4 * j, kneeL: 0.4 * j }; f = { eyes: 'happy', mouth: 'grin' }; sunglasses.visible = ts > 41; }
        else { place(hero, RG, -0.6, DECK + 0.02, 0.25, 0.25); coconut.visible = true; sunglasses.visible = true; p = { ...SITF, spine: [-0.25, 0, 0], armR: [1.2, 0.3, 0], elbowR: 1.6, armL: [2.9, 0.7, 0], elbowL: 2.3, head: [0.05, 0, 0.12] }; f = { eyes: 'happy', mouth: 'smile' }; } }
    }
    hero.pose(p); hero.setFace(f);
    if (coconut.visible) { if (coconut.parent !== hero.hands[0]) hero.hands[0].add(coconut); coconut.position.set(0, -0.11, 0.02); coconut.rotation.set(0, 0, 0); }
  }

  function raftUpdate(t, ts) {
    const rp = raftPose(ts); const exist = ts >= 6.1; RG.visible = exist;
    if (!exist) return rp;
    // pose on the waves
    const c = Math.cos(rp.yaw), s = Math.sin(rp.yaw); const L = 1.2, Wd = 1.0;
    const hx0 = waveH(rp.x - c * L, rp.z + s * L, t, ts), hx1 = waveH(rp.x + c * L, rp.z - s * L, t, ts), hz0 = waveH(rp.x - s * Wd, rp.z - c * Wd, t, ts), hz1 = waveH(rp.x + s * Wd, rp.z + c * Wd, t, ts);
    const hc = (hx0 + hx1 + hz0 + hz1) / 4; const rigid = ts > 12.9; const amp = ts < 11.4 ? 0.5 : rigid ? 1 : 0.6;
    RG.position.set(rp.x, hc + lvl(ts), rp.z);
    e3.set(Math.atan2(hz1 - hz0, 2 * Wd) * 0.8 * amp, rp.yaw, Math.atan2(hx1 - hx0, 2 * L) * 0.8 * amp, 'YXZ'); RG.rotation.copy(e3);
    if (ts > 35.6) RG.rotation.z += 0.04 * smooth(seg(ts, 35.6, 36.2)); // bow lifts at speed
    // logs: roll in (6.2–7.3), spread apart (9.96–11.36), gather back (11.36–11.95)
    const spread = ts < T_APART ? 0 : ts < T_THEREFORE ? smooth(seg(ts, T_APART - 0.05, T_THEREFORE)) : 1 - smooth(seg(ts, T_THEREFORE, 11.95));
    logs.forEach((l, i) => { const t0 = 6.2 + i * 0.16; const k = ts > 7.4 ? 1 : seg(ts, t0, t0 + 0.32); l.visible = ts > t0;
      const sx = (i - 3) * 0.75 * spread + Math.sin(i * 2.1) * 0.6 * spread, sz = Math.cos(i * 1.7) * 0.7 * spread;
      const x = lerp(SHORE - 0.5 - RX0, logX(i), easeOut(k)) + sx; const bob = spread > 0.01 ? (waveH(rp.x + x, sz, t, ts) - hc) * spread : 0;
      l.position.set(x, lerp(0.35, 0, easeOut(k)) + Math.sin(k * Math.PI) * 0.35 + bob - spread * 0.04, sz); l.rotation.set(Math.sin(t * 1.3 + i) * 0.08 * spread, (hash(i * 5) - 0.5) * 1.6 * spread, (1 - k) * 6 + Math.sin(t * 1.7 + i) * 0.1 * spread); });
    // rope bands (7.34–9.32) and their flying pieces after the snap
    const bk = easeOutBack(seg(ts, T_ROPE - 0.05, T_ROPE + 0.35), 1.5); bands.forEach((b, i) => { b.visible = ts > T_ROPE - 0.05 && ts < T_SNAP; const strain = ts > 8.4 ? Math.sin(ts * 40) * 0.015 * seg(ts, 8.4, T_SNAP) : 0; b.scale.set(Math.max(0.01, bk) + strain, Math.max(0.01, bk) + strain, 1); });
    knots.forEach((k, i) => { k.visible = ts > T_ROPE + 0.25 && ts < T_SNAP; const loose = seg(ts, T_KNOTS, T_SNAP); k.userData.e0.rotation.z = -0.4 - loose * 0.8 + Math.sin(ts * 30) * 0.1 * loose; k.userData.e1.rotation.z = 0.4 + loose * 0.8; k.scale.setScalar(1 + loose * 0.3); });
    ropeBits.forEach((m, i) => { const u = ts - T_SNAP; m.visible = u > 0 && u < 1.6; if (!m.visible) return; RG.updateMatrixWorld(true); const z = RAFT.beamZ[i % 2]; const base = RG.localToWorld(V3((i < 2 ? -1 : i < 4 ? 1 : 0.2) * 0.9, 0.3, z)); const v = V3((hash(i) - 0.5) * 3, 3 + hash(i * 3) * 2, (hash(i * 7) - 0.2) * 1.5); m.position.set(base.x + v.x * u, base.y + v.y * u - 6 * u * u, base.z + v.z * u); m.rotation.set(u * (5 + i), u * 3, u * (4 + i)); m.scale.set(1, 0.6 + hash(i) * 0.5, 1); });
    // beams drop (12.18 / 12.5) and lashings (13.5+)
    beams.forEach((b, k) => { const t0 = T_PUT + k * 0.3; const u = seg(ts, t0, t0 + 0.28); b.visible = ts > t0; b.position.y = RAFT.r + RAFT.beamR - 0.03 + (1 - easeIn(u)) * 2.4 + (ts > t0 + 0.28 ? wobble(ts, t0 + 0.28, 3, 9) * 0.06 : 0); b.rotation.z = (1 - u) * 0.3 * (k ? 1 : -1); });
    lashings.forEach((l, i) => { const t0 = T_TIGHT - 0.1 + i * 0.09; const k = easeOutBack(seg(ts, t0, t0 + 0.25), 2.5); l.visible = k > 0.01; const sq = ts > t0 + 0.25 && ts < t0 + 0.5 ? 1 - Math.sin(seg(ts, t0 + 0.25, t0 + 0.5) * Math.PI) * 0.15 : 1; l.scale.setScalar(Math.max(0.01, k) * sq); });
    // bottles (20.66–21.7)
    bottles.forEach((b, i) => { const t0 = 20.62 + i * 0.085; const k = easeOutBack(seg(ts, t0, t0 + 0.25), 2.2); b.visible = k > 0.01; b.scale.setScalar(Math.max(0.01, k)); });
    bTies.forEach((m, i) => { m.visible = ts > 20.75 + i * 0.085; m.rotation.set(0, Math.PI / 2, 0); m.scale.set(1, 1, 1); });
    bRopes.forEach((m) => { m.visible = ts > 21.7; m.scale.set(1, smooth(seg(ts, 21.7, 22.0)), 1); });
    // rudder (26.2–27.2): pops in at the stern; swings left/right while steering
    const rk = easeOutBack(seg(ts, 26.3, 26.75), 1.8); rudder.visible = rk > 0.01; rudderMount.visible = ts > 26.2; rudder.scale.setScalar(Math.max(0.01, rk));
    let ry = 0; if (ts > T_BOARD && ts < 28.85) ry = Math.sin((ts - T_BOARD) * 4.5) * 0.55 * smooth(seg(ts, T_BOARD, 27.6)); else if (ts >= 28.85 && ts < 31.0) { const u = seg(ts, 28.85, 31.0); ry = -Math.cos(u * Math.PI * 1.5) * 0.5 * Math.sin(u * Math.PI); } else if (ts > 31) ry = Math.sin(ts * 0.9) * 0.08;
    rudder.rotation.y = ry;
    // mast (33.18) + sail unfurl (33.78–34.6) + billow with the wind
    const mk = easeOutBack(seg(ts, T_SAIL0, T_SAIL0 + 0.4), 1.6); mast.visible = mk > 0.01; mastBase.visible = ts > T_SAIL0; mast.scale.set(1, Math.max(0.01, mk), 1);
    const unf = smooth(seg(ts, T_VERT, 34.6)); MU.cloth.visible = unf > 0.01; MU.cloth.scale.set(1, Math.max(0.01, unf), 1); MU.cloth.position.y = (1 - unf) * (MU.h - 0.15) * 1; MU.boom.position.y = lerp(MU.h - 0.15, MU.h - 0.18 - MU.shh, unf);
    MU.billow(smooth(seg(ts, T_WIND - 0.2, T_WIND + 0.5)) * 0.9 + 0.1 * unf, t); mast.rotation.y = 0.55;
    stays.forEach((m, i) => { m.visible = ts > T_SAIL0 + 0.4; const a = RG.worldToLocal ? V3(0.82, RAFT.r + 2.95 * mk, 0) : null; const b = V3(i ? 1.3 : -1.3, RAFT.r + 0.05, i ? -0.95 : 0.95); const top = V3(0.82, RAFT.r + 2.9, 0); const d = top.clone().sub(b); m.position.copy(b); m.scale.set(1, d.length(), 1); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); });
    // canopy (posts 37.6, roof leaves 38.0–38.7)
    CU.posts.forEach((p, i) => { const k = easeOutBack(seg(ts, 37.55 + i * 0.07, 37.85 + i * 0.07), 1.8); p.visible = k > 0.01; p.scale.set(1, Math.max(0.01, k), 1); p.position.y = 1.75 / 2 * Math.max(0.01, k); });
    canopy.children.forEach((c) => { if (c.isMesh && !CU.posts.includes(c)) c.visible = ts > 37.95; });
    CU.roof.children.forEach((f, i) => { const k = easeOutBack(seg(ts, 37.98 + i * 0.045, 38.25 + i * 0.045), 2); f.visible = k > 0.01; f.userData.s0 = f.userData.s0 || f.scale.clone(); f.scale.copy(f.userData.s0).multiplyScalar(Math.max(0.01, k)); f.rotation.z = -0.05 + Math.sin(t * 3 + i) * 0.03; });
    return rp;
  }

  return {
    render(t) {
      const ts = stateT(t); const full = fullMode(ts, t) && !DBG;
      const [cpos, ctgt, fov] = camAt(t);
      // ---- water + raft ----
      const ox = Math.round(cpos[0] / CX) * CX;
      updWater(wBack, ox, t, ts); FRONT.visible = full; SEC.visible = !full; curt.visible = !full; surfLine.visible = !full; if (full) updWater(wFront, ox, t, ts); else updCurtain(ox, t, ts);
      const rp = raftUpdate(t, ts);
      // ---- sun light follows the action ----
      sun.target.position.set(ctgt[0], 0, ctgt[2]); sun.position.set(ctgt[0] - 9, 20, ctgt[2] + 12);
      const underwater = cpos[1] < 0.05; uwLight.intensity = underwater ? 1.2 : 0; uwWall.visible = cpos[1] < 2.5 && !full;
      // ---- life ----
      weeds.forEach((w) => w.userData.sway(t));
      palms.forEach((p, i) => { p.userData.crown.rotation.z = Math.sin(t * 1.2 + i) * 0.04; p.userData.crown.rotation.x = Math.cos(t * 0.9 + i) * 0.03; });
      fishes.forEach((f, i) => { const r = 1.2 + hash(i) * 1.6; const sp = 0.4 + hash(i * 3) * 0.4; const a = t * sp + i * 0.8; const cx = (ts > 28 ? rp.x : RX0) + (hash(i * 5) - 0.3) * 4, cz = -0.6 - hash(i * 7) * 1.4; const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * 0.3; const d = terrain(x, z); f.position.set(x, lerp(-0.7, Math.max(d + 0.3, -1.8), hash(i * 11)), Math.min(z, ZC - 0.25)); f.rotation.y = -a - Math.PI / 2; f.userData.tail.rotation.y = Math.sin(t * 12 + i) * 0.4; f.visible = ts > 5; });
      rays.forEach((m, i) => { const x = Math.round(cpos[0]) - 4 + i * 1.1 + Math.sin(t * 0.4 + i) * 0.2; m.position.set(x, -0.05, -0.8 - hash(i) * 2); m.material.opacity = 0.16 + 0.08 * Math.sin(t * 1.3 + i * 2); m.visible = !full; });
      { const a = t * 0.9; crab.position.set(-4.2 + Math.sin(a) * 0.6, terrain(-4.2 + Math.sin(a) * 0.6, 0.6) + 0.04, 0.6); crab.rotation.y = Math.cos(a) > 0 ? 0 : 0; }
      // shark fin: circles the island in the hook, follows the raft at the end
      { let x, z, ry, vis = true; if (ts < 3.3) { const a = ts * 1.1 + 2.2; x = ISL.x + Math.cos(a) * 7.0; z = ISL.z - 1.2 + Math.sin(a) * 3.0; ry = -a - Math.PI / 2; z = Math.min(z, ZC - 0.6); }
        else if (ts > 42.2) { x = rp.x - 6.5 + Math.sin(ts * 1.5) * 0.4 + (ts - 42.2) * 0.6; z = rp.z - 1.2 + Math.cos(ts * 1.2) * 0.3; ry = 0; } else vis = false;
        fin.visible = vis; if (vis) { fin.position.set(x, waveH(x, z, t, ts) - 0.12, z); fin.rotation.set(0, ry, Math.sin(t * 3) * 0.05); } }
      // turtle overtakes the slow raft (31.0–32.9)
      { const u = seg(ts, 30.9, 33.0); turtle.visible = u > 0 && u < 1; if (turtle.visible) { turtle.position.set(rp.x + lerp(-3.2, 4.2, u), -0.75 + Math.sin(ts * 3) * 0.05, rp.z - 0.15); turtle.rotation.set(0, 0, 0.1); turtle.userData.flips.forEach(([f, s], i) => (f.rotation.x = Math.sin(ts * 7 + i) * 0.5 * s)); } }
      // the first log
      { const sp = soloPose(ts); solo.visible = ts > 1.95 && ts < 7.5; if (solo.visible) { if (!sp) { hero.group.updateMatrixWorld(true); const a = V3(), b = V3(); hero.hands[0].getWorldPosition(a); hero.hands[1].getWorldPosition(b); solo.position.copy(a).add(b).multiplyScalar(0.5).add(V3(0, 0.12, 0)); solo.rotation.set(0, Math.PI / 2 - 0.35 + Math.PI / 2, 0); }
        else { const y = sp.float ? waveH(sp.x, sp.z, t, ts) - 0.03 : sp.y; solo.position.set(sp.x, y, sp.z); solo.rotation.set(0, sp.ry + (sp.float ? Math.PI / 2 : 0), sp.rz * (sp.float ? 0.1 : 1)); if (sp.float) solo.rotation.x = Math.sin(t * 2) * 0.06; } } }
      // ---- hero ----
      heroUpdate(t, ts, rp);
      // ---- splashes ----
      { let n = 0, ri = 0; const put = (x, y, z, s) => { if (n >= 500) return; m4.compose(V3(x, y, z), qq, V3(s, s, s)); drops.setMatrixAt(n++, m4); };
        for (const [t0, x, z, sz] of SPL) { const u = ts - t0; if (u < 0 || u > 1.1) continue; const N = Math.round(28 * sz);
          for (let i = 0; i < N; i++) { const a = hash(i * 3 + t0) * 6.283, sp = (0.6 + hash(i * 5 + t0)) * 1.4 * sz, vy = (2.2 + hash(i * 7 + t0) * 2.6) * Math.sqrt(sz); const y = vy * u - 4.9 * u * u; if (y < -0.1) continue; put(x + Math.cos(a) * sp * u, y, Math.min(z + Math.sin(a) * sp * u * 0.6, ZC + 1), (1 - u * 0.6) * (0.6 + hash(i) * 0.8) * sz); }
          if (ri < rings.length) { const r = rings[ri++]; r.visible = true; r.position.set(x, waveH(x, z, t, ts) + 0.02, z); const s = 0.3 + easeOut(u / 1.1) * 1.6 * sz; r.scale.set(s, s, 1); r.material.opacity = 0.85 * (1 - u / 1.1); } }
        // spray at the bow when fast
        if (ts > 35.7) { RG.updateMatrixWorld(true); for (let i = 0; i < 40; i++) { const u = (t * 2.5 + hash(i)) % 1; const b = RG.localToWorld(V3(1.35, 0.0, (hash(i * 3) - 0.5) * 2.2)); put(b.x + u * 0.6, b.y + 0.15 + u * 1.2 - 3 * u * u, b.z + (hash(i * 5) - 0.5) * u, (1 - u) * 0.8); } }
        drops.count = n; drops.instanceMatrix.needsUpdate = true; for (let i = ri; i < rings.length; i++) rings[i].visible = false; }
      // ---- bubbles: from the sinking raft, the bottles, the swimmer ----
      { let n = 0; const put = (x, y, z, s) => { if (n >= 160) return; m4.compose(V3(x, y, z), qq, V3(s, s, s)); bubs.setMatrixAt(n++, m4); };
        if (ts > 18.4 && ts < 23.2) { RG.updateMatrixWorld(true); for (let i = 0; i < 60; i++) { const u = (ts * 0.7 + hash(i)) % 1; const b = RG.localToWorld(V3((hash(i * 3) - 0.5) * 2.6, -0.25, (hash(i * 5) - 0.5) * 2)); const top = waveH(b.x, b.z, t, ts); const y = b.y + u * 1.5; if (y > top) continue; put(b.x + Math.sin(ts * 5 + i) * 0.04, y, Math.min(b.z, ZC - 0.1), 0.5 + hash(i * 7) * 1.2); } }
        for (const [a, b] of [[T_FALL1 + 0.1, T_FALL1 + 1.2], [9.7, 10.8]]) if (ts > a && ts < b) { hero.group.updateMatrixWorld(true); hero.head.getWorldPosition(tmp); for (let i = 0; i < 25; i++) { const u = (ts * 1.2 + hash(i)) % 1; put(tmp.x + (hash(i) - 0.5) * 0.5, tmp.y - 0.6 + u * 0.8, Math.min(tmp.z, ZC - 0.1), 0.6 + hash(i * 3)); } }
        bubs.count = n; bubs.instanceMatrix.needsUpdate = true; }
      // ---- wake foam behind the raft ----
      { let n = 0; if (ts > 28.9) for (let i = 0; i < 90; i++) { const back = (i + (t * 30) % 1) * 0.045; const pp = raftPose(ts - back); if (pp.v < 0.25) continue; const side = (i % 3 - 1) * (0.5 + back * 0.4); const c = Math.cos(pp.yaw), s = Math.sin(pp.yaw); const x = pp.x - c * 1.4 - s * side, z = pp.z + s * 1.4 - c * side; const sc = (0.4 + back * 0.6) * (1 - back / 4.2) * clamp(pp.v / 1.2, 0.35, 1.3); if (sc <= 0.02) continue; m4.compose(V3(x, waveH(x, z, t, ts) + 0.03, Math.min(z, ZC - 0.05)), qq.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, i)), V3(sc, sc, sc)); foams.setMatrixAt(n++, m4); }
        foams.count = n; foams.instanceMatrix.needsUpdate = true; }
      // ---- sun sprite (hot in the canopy scene, smiling at the end) ----
      { const hot = ts > 36.5 && ts < 40.2; sunSpr.visible = hot || ts > 40.4; sunSpr.material.map = hot ? sunHot : sunHappy; const pulse = hot ? 1 + Math.sin(t * 10) * 0.04 : 1;
        sunSpr.position.set(rp.x - 7.5, 9.5, rp.z - 16); sunSpr.scale.set(7 * pulse, 7 * pulse, 1); if (ts > 40.4) { sunSpr.position.set(rp.x - 10, 7.5, rp.z - 22); } }
      // ---- grade ----
      grade.uniforms.time.value = t;
      const heat = ts > 36.6 && ts < 38.1 ? smooth(seg(ts, 36.6, 37.2)) * (1 - smooth(seg(ts, 37.95, 38.4))) : 0; const eve = smooth(seg(ts, 41.5, 45));
      grade.uniforms.tint.value.set(1 + heat * 0.1 + eve * 0.05, 1 - heat * 0.02, 1 - heat * 0.12 - eve * 0.06); grade.uniforms.sat.value = 1.12 + heat * 0.1;
      skyMat.uniforms.top.value.setHex(0x3a8ee8).lerp(new THREE.Color(0x4a6ad0), eve); skyMat.uniforms.hor.value.setHex(0xd8f0f8).lerp(new THREE.Color(0xffc890), eve); skyMat.uniforms.eve.value = eve; scene.fog.color.copy(skyMat.uniforms.hor.value);
      sun.color.setHex(0xfff2dc).lerp(new THREE.Color(0xffc890), eve);
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(ts - T_SNAP - 0.03) / 0.1) * 0.25;
      // ---- camera ----
      const [cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cpos); cam.lookAt(...ctgt); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ctgt), a = fp.clone().project(cam);
      // when the camera rides with the raft, measure blur relative to the raft (keep the raft and the hero sharp)
      const fpPrev = fp.clone(); if (t > 28.85) { const r1 = raftPose(stateT(t)), r0 = raftPose(stateT(t - 1 / 30)); fpPrev.x -= r1.x - r0.x; fpPrev.z -= r1.z - r0.z; }
      const b = fpPrev.project(camPrev);
      const shake = (ts > T_LAND && ts < T_LAND + 0.5 ? wobble(ts, T_LAND, 9, 7) * 0.05 : 0) + (ts > T_SNAP && ts < T_SNAP + 0.4 ? wobble(ts, T_SNAP, 10, 8) * 0.03 : 0) + (ts > T_FAST && ts < 36.6 ? Math.sin(t * 37) * 0.006 : 0);
      if (!DBG) cam.position.y += shake;
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cpos[0] - cp0[0], cpos[1] - cp0[1], cpos[2] - cp0[2]); if (jump > 3) vel.set(0, 0); if (t < 0.4) vel.set(0, 0);
      const zoomBlur = t > 0.3 && t < 1.6 ? 0.5 : 1; vel.multiplyScalar(zoomBlur);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      composer.render();
      hud.draw(t, cam, { ts, hero, rp, RG, solo, fin, turtle, tease: false, logs, beams, bottles, rudder, mast, canopy, sunSpr, full, waveH: (x, z) => waveH(x, z, t, ts) });
    },
  };
}
