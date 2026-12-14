// «Знак о помощи» — island beach with a sand cutaway, plasticine castaway, SOS vs HELP of palm leaves, rescue seaplane. 9:16, 30 fps.
// Times = voice-over times (audio/help_voice.mp3). Debug: --extra "cam=x,y,z,tx,ty,tz,fov", "st=<story time>", "full=1".
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import * as TX from '../tex.js';
import { HelpHUD } from './help_hud.js';
import { V3, sm, box, cyl, shadowAll, makePalm, makeStarfish, makeShell, makeCrab, wordStrokes, HELP_W, HELP_H, sosStrokes, strokePath, pathAt, makeGroove, makeFlatFrond, makeStone, makeMessageBottle, makeSeaplane } from './help_models.js';

export const DURATION = 43.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0;
const stateT = (t) => (DBT ? DBT : t);

// ---------- island: ellipse centre (0, CZ0), radii RX/RZ; s = metres inland from the back shore (s < 0 = sea) ----------
const RX = 26, RZ = 10, CZ0 = 4, ZC = 1.6; // ZC: cutaway plane (front sand section)
const sOf = (x, z) => (1 - Math.hypot(x / RX, (z - CZ0) / RZ)) * RZ;
function terrain(x, z) {
  const s = sOf(x, z);
  if (s < 0) return Math.max(-4.2, s * 0.26) + 0.04 * Math.sin(x * 0.7 + z * 0.4);
  let y = s < 4 ? s * 0.05 : 0.2 + (s - 4) * 0.065; if (s > 8) y += (s - 8) * 0.06;
  y += (0.018 * Math.sin(x * 1.9 + z * 0.7) + 0.012 * Math.sin(x * 0.6 - z * 2.3)) * clamp(s / 2);
  return y;
}
const zAtS = (x, s) => CZ0 - RZ * Math.sqrt(Math.max(0, (1 - s / RZ) ** 2 - (x / RX) ** 2)); // back-shore z for a given s

// ---------- layout ----------
const HX0 = -HELP_W / 2, HZ0 = 0.0; // HELP: bottom-left corner (letters grow toward -z)
const HELP_STROKES = wordStrokes('HELP', HX0, HZ0, 1);
const HP = strokePath(HELP_STROKES, 0.1), HD = HP[HP.length - 1].d;
const SOS0 = [3.3, zAtS(4.4, 1.6)]; const SZ = SOS0[1]; const SOS_STROKES = sosStrokes(SOS0[0], SOS0[1], 0.9); const SP = strokePath(SOS_STROKES, 0.03), SD = SP[SP.length - 1].d;
const PILE = [-6.5, -1.9], PALMS_AT = [-8.1, -0.9];
const SEAT = [6.9, 0.2]; const WRACK = 2.15;

// ---------- key times (voice) ----------
const T = { FILM: 3.36, WRITE: 4.86, NOTICE: 5.9, HELP: 7.1, REAL: 7.64, NOT: 8.46, HIGH: 9.12, THIN: 10.14, INVIS: 11.64, TIDE: 12.5, ERASE: 13.52, SO: 14.08,
  S1: 15.54, AWAY: 16.12, OPEN: 17.38, S2: 19.3, GATHER: 19.86, MARK: 21.06, HELPW: 22.96, S3: 23.42, LAY: 24.22, STONES: 26.74, WIND: 28.62, BLOW: 29.54,
  UNLIKE: 29.86, BRIGHT: 31.8, WAIT: 33.86, PLANE: 34.92, NOTICES: 36.12, TWO: 37.44, CONGR: 38.04, SAVED: 38.74, SUB: 39.24 };
const FILM = (ts) => ts >= T.FILM && ts < T.REAL;
const fullMode = (t) => (t >= 0.9 && t < 2.8) || (t >= 8.65 && t < 12.9) || (t >= 17.6 && t < 19.35) || (t >= 21.05 && t < 26.75) || (t >= 30.2 && t < 33.8) || (t >= 35.6 && t < 39.25) || t >= 42.0;

// timelapse progress along HELP (marking, laying fronds, stones)
const markK = (ts) => seg(ts, 21.15, 22.85), layK = (ts) => seg(ts, 24.3, 26.55), stoneK = (ts) => seg(ts, 26.8, 28.35);

// ---------- seaplane flight: keyframes [t, x, y, z] ----------
const FL = {
  hook: [[0.0, 0, 15, -62], [1.6, 4, 14, -8], [3.0, 7, 16, 34]],
  film: [[5.45, 60, 16, -18], [5.95, 26, 5, -17], [6.3, 12, 0, -16], [6.8, 4.5, 0, -14], [7.3, 2.0, 0, -12.8], [7.7, 1.5, 0, -12.6]],
  high: [[8.6, 40, 40, -2.5], [12.6, -22, 40, -2.5]],
  fin: [[34.5, -95, 26, -36], [35.3, -60, 24, -22], [36.2, -16, 20, -6], [36.85, 12, 18, -3], [37.45, 33, 15, -12], [37.95, 30, 8, -24], [38.45, 17, 0, -22], [39.2, 6, 0, -18], [40.1, 0.5, 0, -12.5], [41.0, -1.0, 0, -10.6], [44, -1.2, 0, -10.4]],
};
function crPoint(K, t) { // Catmull-Rom through keyframes by time
  if (t <= K[0][0]) return V3(K[0][1], K[0][2], K[0][3]); const n = K.length; if (t >= K[n - 1][0]) return V3(K[n - 1][1], K[n - 1][2], K[n - 1][3]);
  let i = 0; while (t > K[i + 1][0]) i++; const u = (t - K[i][0]) / (K[i + 1][0] - K[i][0]);
  const P = (j) => K[clamp(j, 0, n - 1)]; const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2); const o = [];
  for (let c = 1; c <= 3; c++) { const a = p0[c], b = p1[c], d = p2[c], e = p3[c]; o.push(0.5 * (2 * b + (-a + d) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (-a + 3 * b - 3 * d + e) * u * u * u)); }
  return V3(o[0], o[1], o[2]);
}
function planeState(ts) {
  let K = null; if (ts < 3.0) K = FL.hook; else if (FILM(ts) && ts > 5.4) K = FL.film; else if (ts > 8.6 && ts < 12.6) K = FL.high; else if (ts > 34.5) K = FL.fin;
  if (!K) return { vis: false };
  const p = crPoint(K, ts), q = crPoint(K, ts + 0.05), r = crPoint(K, ts - 0.05); const dx = q.x - r.x, dz = q.z - r.z, dy = q.y - r.y; const v = Math.hypot(dx, dz) / 0.1;
  let yaw = Math.atan2(-dz, dx); if (v < 0.4) { const a = crPoint(K, ts - 0.6), b = crPoint(K, ts - 0.5); yaw = Math.atan2(-(b.z - a.z), b.x - a.x); }
  const y2 = Math.atan2(-(crPoint(K, ts + 0.15).z - q.z), crPoint(K, ts + 0.15).x - q.x), y1 = Math.atan2(-(r.z - crPoint(K, ts - 0.15).z), r.x - crPoint(K, ts - 0.15).x);
  let dyaw = y2 - y1; while (dyaw > Math.PI) dyaw -= 2 * Math.PI; while (dyaw < -Math.PI) dyaw += 2 * Math.PI;
  const water = p.y < 0.3; const bank = water ? 0 : clamp(-dyaw * 2.2, -0.9, 0.9); const pitch = water ? 0 : clamp(Math.atan2(dy, Math.hypot(dx, dz)) * 0.8, -0.3, 0.3);
  return { vis: true, pos: p, yaw, bank, pitch, v, water };
}

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.28 }, grain: { value: 0.02 }, sat: { value: 1.14 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, film: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, film; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv; if (film > 0.0) uv += film * vec2(0.0, 0.0015 * sin(time * 50.0));
      vec3 c = texture2D(tDiffuse, uv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      if (film > 0.0) { vec3 sep = vec3(l*1.08+0.05, l*0.93+0.02, l*0.72); c = mix(c, sep, film*0.85); float sc = step(0.997, h(vec2(floor(vUv.x*res.x*0.5), floor(time*24.0)))); c = mix(c, vec3(0.95,0.9,0.8), sc*film*0.6); c *= 1.0 - film*0.08*sin(time*40.0)*sin(time*40.0); }
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + film*0.07);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease, rel] ; rel 'P' = relative to the seaplane ----------
const CK = [
  // hook: close-up of the stick finishing SOS -> look up at the plane -> ride with the plane (SOS tiny) -> back to the hero
  [0.0, [4.65, 1.05, SZ + 2.05], [5.3, 0.72, SZ - 0.8], 44],
  [0.4, [4.7, 1.08, SZ + 1.9], [5.3, 0.74, SZ - 0.8], 44],
  [0.95, [5.0, 0.5, SZ + 1.9], [0.0, -2.0, 0.0], 56, 'glide', 'Pt'],
  [1.15, [5.0, 0.5, SZ + 2.0], [0.0, -1.0, 0.0], 58, null, 'Pt'],
  [1.75, [1.5, 7.0, -10.0], [0.0, -12.0, 7.0], 58, 'glide', 'P'],
  [2.1, [1.5, 6.5, -9.0], [4.7, 0.4, SZ - 0.5], 58, null, 'Pp'],
  [2.75, [4.7, 2.5, SZ + 4.0], [4.7, 0.35, SZ - 0.5], 50, 'glide'],
  [3.3, [4.7, 2.6, SZ + 4.3], [4.7, 0.35, SZ - 0.5], 50],
  // movie
  [3.5, [4.4, 2.4, SZ + 3.9], [4.4, 0.3, SZ - 0.6], 48],
  [5.5, [4.6, 2.5, SZ + 4.1], [4.5, 0.35, SZ - 0.6], 48],
  [6.0, [8.0, 2.0, SZ + 5.2], [4.4, 0.9, -12.0], 52],
  [7.6, [7.8, 1.9, SZ + 4.9], [4.2, 0.9, -12.0], 52],
  // reality
  [7.66, [5.3, 2.4, SZ + 4.4], [5.2, 0.45, SZ - 0.45], 52],
  [8.7, [5.4, 2.5, SZ + 4.6], [5.2, 0.45, SZ - 0.45], 52],
  // altitude: behind the plane, looking at the SOS
  [9.4, [2.0, 14.0, 12.0], [4.4, 0.0, SZ - 0.45], 48, 'glide', 'Pf'],
  [12.2, [2.0, 13.0, 11.0], [4.4, 0.0, SZ - 0.45], 48, null, 'Pf'],
  // tide
  [12.85, [8.6, 1.5, SZ + 3.4], [5.2, 0.2, SZ - 0.5], 52, 'glide'],
  [14.0, [8.7, 1.6, SZ + 3.6], [5.9, 0.25, SZ - 0.4], 52],
  [15.4, [8.6, 2.2, SZ + 5.4], [6.9, 0.6, SZ - 0.3], 48],
  // step 1
  [16.2, [8.1, 2.2, SZ + 5.7], [6.0, 0.6, SZ - 0.1], 48],
  [17.35, [2.4, 2.3, 4.2], [0.6, 0.6, -1.4], 46],
  [18.6, [0.0, 18.0, 10.0], [0.0, 0.0, -1.7], 50],
  [19.2, [0.0, 18.5, 10.3], [0.0, 0.0, -1.7], 50],
  // step 2
  [19.5, [-4.6, 2.0, 2.4], [-7.3, 0.6, -2.2], 48, 'whip'],
  [20.95, [-4.8, 2.1, 2.6], [-7.1, 0.6, -2.0], 48],
  [21.2, [0.0, 23.5, 12.0], [0.0, 0.0, -1.6], 50, 'whip'],
  [23.3, [0.0, 24.0, 12.4], [0.0, 0.0, -1.6], 50],
  // step 3
  [24.3, [0.0, 20.5, 10.5], [0.0, 0.0, -1.6], 50],
  [26.6, [0.0, 20.0, 10.2], [0.0, 0.0, -1.6], 50],
  [26.85, [-1.6, 2.5, 3.4], [-2.7, 0.2, -1.2], 46, 'whip'],
  [28.45, [-1.3, 2.6, 3.6], [-2.5, 0.2, -1.3], 46],
  [28.7, [5.6, 1.9, 4.4], [6.0, 0.9, -1.4], 50, 'whip'],
  [29.85, [5.8, 2.0, 4.6], [6.0, 0.9, -1.4], 50],
  // compare: rise to the sky
  [31.7, [0.0, 34.0, 7.0], [0.0, 0.0, -1.6], 46],
  [33.75, [0.4, 36.0, 7.0], [0.2, 0.0, -1.6], 46],
  // waiting; the plane comes
  [34.0, [10.6, 1.1, 0.9], [-20.0, 7.0, -5.5], 54, 'whip'],
  [35.6, [10.8, 1.2, 1.1], [-20.0, 8.5, -9.0], 54],
  [36.2, [-3.0, 34.0, 1.2], [-0.5, 0.0, -1.6], 50, 'glide', null, 1],
  [36.85, [2.0, 33.0, 0.6], [0.5, 0.0, -1.6], 50, null, null, 1],
  [37.45, [4.0, 5.0, 17.0], [0.0, -4.0, 0.0], 56, 'glide', 'Pt'],
  [37.85, [4.0, 5.5, 17.0], [0.0, -4.0, 0.0], 56, null, 'Pt'],
  // landing, rescue
  [38.35, [5.0, 2.2, 5.0], [12.0, 0.8, -18.0], 50, 'glide'],
  [39.2, [5.0, 2.2, 5.0], [5.0, 0.8, -16.0], 50],
  [39.65, [-0.4, 0.75, 4.6], [-0.7, 0.45, -6.5], 48, 'glide'],
  [41.6, [-0.3, 0.85, 4.9], [-0.7, 0.5, -6.5], 48],
  [43.5, [0.0, 8.5, 13.5], [-0.5, 0.0, -5.5], 50],
];
let PS = null; // plane state of the current frame (set in render)
function keyWorld(k) { if (!k[5] || !PS?.vis) return [k[1], k[2]]; const p = PS.pos;
  if (k[5] === 'Pp') return [[k[1][0] + p.x, k[1][1] + p.y, k[1][2] + p.z], k[2]]; // position follows the plane, absolute target
  if (k[5] === 'Pt') return [k[1], [p.x + k[2][0], p.y + k[2][1], p.z + k[2][2]]]; // absolute position, look at the plane
  if (k[5] === 'Pf') { // behind the plane on the line target->plane: [side, up, back]
    const d = V3(p.x - k[2][0], 0, p.z - k[2][2]).normalize(); const sd = V3(-d.z, 0, d.x); return [[p.x + d.x * k[1][2] + sd.x * k[1][0], p.y + k[1][1], p.z + d.z * k[1][2] + sd.z * k[1][0]], k[2]]; }
  return [[k[1][0] + p.x, k[1][1] + p.y, k[1][2] + p.z], [k[2][0] + p.x, k[2][1] + p.y, k[2][2] + p.z]]; }
function camAt(t) {
  if (t <= CK[0][0]) { const [p, q] = keyWorld(CK[0]); return [p, q, CK[0][3]]; }
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : b[4] === 'glide' ? 0.5 - 0.5 * Math.cos(Math.PI * u) : smoother(u);
      const [pa, ta] = keyWorld(a), [pb, tb] = keyWorld(b); return [pa.map((v, j) => lerp(v, pb[j], k)), ta.map((v, j) => lerp(v, tb[j], k)), lerp(a[3], b[3], k), lerp(a[6] || 0, b[6] || 0, k)]; } }
  const L = CK[CK.length - 1]; const [p, q] = keyWorld(L); return [p, q, L[3]];
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe8f2, 60, 260);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.05, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3a8ee8) }, hor: { value: new THREE.Color(0xd8f0f8) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.06,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.6)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.52,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.6); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe8f4ff, 0x9a8a60, 1.2); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.7); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 120 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcdcff, 0.6); fill.position.set(6, 3, 20); scene.add(fill);

  // ---------- terrain ----------
  const tSand = TX.sand(10);
  const sandM = new THREE.MeshStandardMaterial({ map: tSand.map, bumpMap: tSand.bump, bumpScale: 1.5, vertexColors: true, roughness: 0.95 });
  const sandCol = (y, x, z) => { const c = new THREE.Color(); const s = sOf(x, z);
    if (s > 0) { c.setRGB(1.0, 0.96, 0.86); c.lerp(new THREE.Color(0.86, 0.74, 0.55), clamp(1 - s / 1.25) * 0.85); const gr = clamp((s - 9.5) / 1.5); c.lerp(new THREE.Color(0.5, 0.74, 0.34), gr * 0.9); }
    else c.setRGB(0.9, 0.84, 0.66).lerp(new THREE.Color(0.55, 0.7, 0.66), clamp(-y / 3)); return c; };
  function heightGrid(x0, x1, z0, z1, nx, nz) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const y = terrain(x, z); p.setY(i, y); uv.setXY(i, x / 3, z / 3); const c = sandCol(y, x, z); cols.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals(); return g;
  }
  const terr = new THREE.Mesh(heightGrid(-70, 70, -60, ZC, 280, 155), sandM); terr.receiveShadow = true; scene.add(terr);
  const FRONT = new THREE.Group(); scene.add(FRONT);
  { const m = new THREE.Mesh(heightGrid(-70, 70, ZC, 40, 200, 70), sandM); m.receiveShadow = true; FRONT.add(m); }
  // sand section at z = ZC
  const SEC = new THREE.Group(); scene.add(SEC);
  const bottle = makeMessageBottle();
  { const x0 = -RX + 0.6, x1 = RX - 0.6, nx = 300; const pos = [], col = [], uv = [], idx = [];
    for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx); const top = terrain(x, ZC); for (const [y, k] of [[top, 0], [top - 0.18, 1], [-6, 2]]) { pos.push(x, y, ZC); uv.push(x / 2.5, y / 2.5); const c = k === 0 ? sandCol(top, x, ZC) : new THREE.Color().lerpColors(new THREE.Color(0xf4dfae), new THREE.Color(0x9a7246), clamp((top - y) / 5.5)); if (k === 1) c.multiplyScalar(0.93); col.push(c.r, c.g, c.b); }
      if (i < nx) { const a = i * 3; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const tS = TX.soil(7, '#d8b880'); SEC.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tS.map, bumpMap: tS.bump, bumpScale: 1.5, vertexColors: true, roughness: 0.95 })));
    // layer lines, pebbles and shells in the section
    const r = rng(14); const stM = sm(0xc8b8a0, { flatShading: true, roughness: 0.9 });
    for (let i = 0; i < 260; i++) { const x = x0 + r() * (x1 - x0); const top = terrain(x, ZC); const y = top - 0.25 - Math.pow(r(), 1.3) * 5.4; if (y < -5.8) continue; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.07, 0), stM); s.position.set(x, y, ZC + 0.005); s.scale.z = 0.4; SEC.add(s); }
    for (let i = 0; i < 30; i++) { const x = x0 + 2 + r() * (x1 - x0 - 4); const y = terrain(x, ZC) - 0.45 - r() * 3.5; const sh = makeShell(); sh.rotation.set(Math.PI / 2, 0, r() * 6); sh.position.set(x, y, ZC + 0.01); sh.scale.setScalar(0.8); SEC.add(sh); }
    // crab burrow + sleeping crab in the section
    { const bur = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), sm(0x5a4028)); bur.scale.set(1.6, 1, 1); bur.position.set(2.6, terrain(2.6, ZC) - 0.75, ZC + 0.008); SEC.add(bur); const cr = makeCrab(); cr.scale.setScalar(0.8); cr.position.set(2.6, terrain(2.6, ZC) - 0.86, ZC + 0.06); SEC.add(cr); }
    // message in a bottle «ПОДПИШИСЬ» cut by the section
    bottle.position.set(-0.75, terrain(-0.75, ZC) - 0.3, ZC + 0.02); bottle.rotation.set(0, 0, 0.12); bottle.scale.setScalar(1.6); SEC.add(bottle); }

  // ---------- water (shader: tide + waves; foam where shallow) ----------
  const waterU = { time: { value: 0 }, tide: { value: 0 }, sunDir: { value: new THREE.Vector3(-0.4, 0.8, 0.5).normalize() }, fogCol: { value: new THREE.Color(0xcfe8f2) }, fogNF: { value: new THREE.Vector2(60, 260) },
    cShallow: { value: new THREE.Color(0x7ff0e0) }, cMid: { value: new THREE.Color(0x2ec0d0) }, cDeep: { value: new THREE.Color(0x1478b0) } };
  const waterM = new THREE.ShaderMaterial({ uniforms: waterU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute float ground; uniform float time, tide; varying float vD; varying vec3 vN; varying vec3 vW; varying float vFoam;
      float wv(vec2 p, float a){ return tide + a * (0.06*sin(1.1*p.x+0.4*p.y-1.6*time) + 0.04*sin(0.7*p.y-0.5*p.x-1.2*time+1.3) + 0.03*sin(1.6*p.y - 2.1*time) + 0.015*sin(2.3*p.x+1.7*p.y-2.9*time)); }
      void main(){ vec3 p = position; float a = clamp((tide - ground) / 0.9, 0.12, 1.0); p.y = wv(p.xz, a);
        float e = 0.15; float hx = wv(p.xz + vec2(e,0.0), a) - wv(p.xz - vec2(e,0.0), a); float hz = wv(p.xz + vec2(0.0,e), a) - wv(p.xz - vec2(0.0,e), a);
        vN = normalize(vec3(-hx/(2.0*e), 1.0, -hz/(2.0*e))); vD = p.y - ground; vFoam = 0.5 + 0.5 * sin(p.z * 3.0 - time * 2.4 + sin(p.x * 0.9) * 1.5);
        vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 cShallow, cMid, cDeep, sunDir, fogCol; uniform vec2 fogNF; varying float vD; varying vec3 vN; varying vec3 vW; varying float vFoam;
      void main(){ if (vD < -0.02) discard; vec3 c = mix(cShallow, cMid, smoothstep(0.1, 1.4, vD)); c = mix(c, cDeep, smoothstep(1.4, 4.0, vD));
        float foam = (1.0 - smoothstep(0.0, 0.035, vD)) + (1.0 - smoothstep(0.035, 0.16, vD)) * smoothstep(0.6, 0.95, vFoam) * 0.8; foam = clamp(foam, 0.0, 1.0);
        vec3 V = normalize(cameraPosition - vW); vec3 n = normalize(vN); float ndl = max(dot(n, sunDir), 0.0); vec3 hh = normalize(sunDir + V); float sp = pow(max(dot(n, hh), 0.0), 90.0);
        float fr = pow(1.0 - max(dot(n, V), 0.0), 3.0); c = c * (0.78 + 0.3 * ndl) + vec3(1.0) * sp * 0.9 + vec3(0.75,0.9,1.0) * fr * 0.25; c = mix(c, vec3(0.97,1.0,1.0), foam);
        float al = mix(0.55, 0.93, smoothstep(0.0, 1.2, vD)); al = max(al, foam * 0.95);
        float f = smoothstep(fogNF.x, fogNF.y, length(vW - cameraPosition)); c = mix(c, fogCol, f); gl_FragColor = vec4(c, al);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  function waterMesh(x0, x1, z0, z1, nx, nz) { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); const p = g.attributes.position; const gr = new Float32Array(p.count); for (let i = 0; i < p.count; i++) gr[i] = terrain(p.getX(i), p.getZ(i)); g.setAttribute('ground', new THREE.BufferAttribute(gr, 1)); const m = new THREE.Mesh(g, waterM); m.renderOrder = 4; m.frustumCulled = false; return m; }
  scene.add(waterMesh(-70, 70, -60, ZC - 0.02, 350, 155));
  FRONT.add(waterMesh(-70, 70, ZC, 40, 140, 40));
  const farSea = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ color: 0x1f8ab0, roughness: 0.25 })); farSea.rotation.x = -Math.PI / 2; farSea.position.set(0, -0.45, 0); scene.add(farSea);
  
  // ---------- island decor ----------
  const palms = []; const addPalm = (x, z, h, seed, lean, ry, parent = scene) => { const p = makePalm(h, seed, lean); p.position.set(x, terrain(x, z) - 0.05, z); p.rotation.y = ry; parent.add(p); palms.push(p); return p; };
  [[-8.6, -0.4, 4.4, 1, 0.35, 0.6], [-11.2, -1.6, 3.9, 2, 0.45, 2.2], [-10.0, 0.9, 4.8, 3, 0.25, -0.5], [9.6, -0.2, 4.6, 4, 0.35, -2.4], [12.1, -1.3, 4.0, 5, 0.45, -1.0], [10.8, 1.0, 5.0, 6, 0.25, 0.8], [-14.2, -0.2, 4.2, 7, 0.3, 1.4], [14.8, 0.2, 4.4, 8, 0.3, -1.8]]
    .forEach(([x, z, h, s, l, ry]) => addPalm(x, z, h, s, l, ry));
  { const r = rng(91); for (let i = 0; i < 46; i++) { const x = (r() - 0.5) * 44, z = 2.4 + r() * 9.5; if (sOf(x, z) < 3) continue; if (Math.abs(x) < 9.5 && z < 10) continue; addPalm(x, z, 3.6 + r() * 1.8, 20 + i, 0.15 + r() * 0.35, r() * 6, FRONT); }
    const bushM = [sm(0x3f8a34), sm(0x4c9a3a), sm(0x2f7a2c)]; for (let i = 0; i < 70; i++) { const x = (r() - 0.5) * 46, z = 2.0 + r() * 10; const s = sOf(x, z); if (s < 2.5) continue; if (Math.abs(x) < 13 && z < 13) continue; const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5 + r() * 0.7, 2), bushM[i % 3]); b.position.set(x, terrain(x, z) + 0.15, z); b.scale.y = 0.7; b.castShadow = true; (z > ZC + 0.6 ? FRONT : scene).add(b); } }
  const stoneDecor = []; { const r = rng(31); for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 30, z = -5 + r() * 6.2; if (Math.abs(x) < 6.4 && z > -4.0) continue; if (x > 2.8 && x < 7 && z < -3.5) continue; if (sOf(x, z) < 0.6) continue; const st = makeStone(0.1 + r() * 0.18, i); st.position.set(x, terrain(x, z) + 0.03, z); st.rotation.y = r() * 6; scene.add(st); stoneDecor.push(st); } }
  { const seat = makeStone(0.42, 7); seat.geometry = new THREE.IcosahedronGeometry(0.42, 4); seat.geometry.scale(1.0, 0.62, 0.9); seat.scale.set(1.2, 1.25, 1.0); seat.position.set(SEAT[0], terrain(SEAT[0], SEAT[1]) + 0.12, SEAT[1]); scene.add(seat); }
  // wrack line (high-tide mark): dry seaweed bits + shells along s = 1.75
  { const r = rng(77); const wM = [sm(0x4a4a22), sm(0x5a4a24), sm(0x3a4220)];
    for (let i = 0; i < 260; i++) { const x = -22 + i * 0.17 + (r() - 0.5) * 0.2; const s = WRACK + (r() - 0.5) * 0.3; const z = zAtS(x, s); const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.05 + r() * 0.09, 3, 6), wM[i % 3]); m.rotation.set(Math.PI / 2, 0, r() * 3); m.position.set(x, terrain(x, z) + 0.02, z); m.receiveShadow = true; scene.add(m); }
    for (let i = 0; i < 26; i++) { const x = -18 + r() * 36; const z = zAtS(x, WRACK + (r() - 0.5) * 0.4); const sh = makeShell(); sh.position.set(x, terrain(x, z), z); sh.rotation.y = r() * 6; scene.add(sh); }
    for (let i = 0; i < 7; i++) { const sf = makeStarfish([0xff6a4a, 0xffb02a, 0xff5a9a][i % 3]); const x = [-9, -6.5, 8, 11, -13, 13.5, 7.6][i]; const z = zAtS(x, 0.9 + hash(i) * 2.5); sf.position.set(x, terrain(x, z) + 0.01, z); sf.rotation.y = hash(i * 3) * 6; scene.add(sf); } }
  const crab = makeCrab(); scene.add(crab);
  // clouds (puffs) for the altitude shots
  const clouds = []; { const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.25 }); const r = rng(5);
    for (let i = 0; i < 12; i++) { const g = new THREE.Group(); for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(1.6 + r() * 1.6, 14, 10), cm); b.position.set((r() - 0.5) * 6, (r() - 0.3) * 1.2, (r() - 0.5) * 3); b.scale.y = 0.65; g.add(b); }
      const a = i / 12 * Math.PI * 2 + r() * 0.3, d = 22 + r() * 22; g.position.set(Math.cos(a) * d * 1.2, 22 + r() * 8, -4 + Math.sin(a) * d * 0.8); g.renderOrder = 8; scene.add(g); clouds.push(g); } }

  // ---------- grooves: SOS (thin, stick) and HELP (marking) ----------
  const sosG = makeGroove(SP, 0.075, terrain, 0x8a6a42); scene.add(sosG);
  const helpG = makeGroove(HP, 0.22, terrain, 0x6a4a2a); scene.add(helpG);

  // ---------- HELP fronds + stones ----------
  const fronds = [], stones = [];
  { let k = 0; for (let i = 1; i < HP.length; i += 5) { const a = HP[i]; if (!a.pen) continue; const b = HP[Math.min(i + 3, HP.length - 1)]; if (!b.pen) continue; const yaw = Math.atan2(-(b.z - a.z), b.x - a.x);
      for (const side of [-1, 1]) { const f = makeFlatFrond(0.95, 0.5); const off = side * 0.13; const nx = Math.sin(yaw) * off, nz = Math.cos(yaw) * off; const x = a.x + nx - Math.cos(yaw) * 0.2 * (side > 0 ? 1 : 0.5), z = a.z + nz + Math.sin(yaw) * 0.2 * (side > 0 ? 1 : 0.5);
        f.position.set(x, terrain(x, z) + 0.02 + (side > 0 ? 0.012 : 0), z); f.rotation.set(0, yaw + (side > 0 ? Math.PI : 0) + (hash(k) - 0.5) * 0.3, 0); f.userData = { d: a.d, y0: f.position.y, ry: f.rotation.y, k }; f.visible = false; scene.add(f); fronds.push(f); k++; }
      if ((i / 5 | 0) % 2 === 0) { const st = makeStone(0.08 + hash(i) * 0.05, i); const x = a.x + Math.sin(yaw) * 0.0, z = a.z; st.position.set(x, terrain(x, z) + 0.08, z); st.rotation.y = hash(i * 3) * 6; st.userData = { d: a.d, y0: st.position.y }; st.visible = false; scene.add(st); stones.push(st); } } }
  // pile of collected fronds (grows 19.9–20.9, shrinks while laying)
  const pile = []; { for (let i = 0; i < 14; i++) { const f = makeFlatFrond(1.2, 0.6); const a = hash(i * 5) * 6.28; f.position.set(PILE[0] + Math.cos(a) * 0.15, terrain(PILE[0], PILE[1]) + 0.03 + i * 0.03, PILE[1] + Math.sin(a) * 0.15); f.rotation.set(0, a, 0); f.position.x -= Math.cos(a) * 0.5; f.position.z += Math.sin(a) * 0.5; scene.add(f); pile.push(f); } }
  // fronds lying under the palms (to be gathered) and the ones flying to the pile
  const ground = []; { for (let i = 0; i < 8; i++) { const f = makeFlatFrond(1.2, 0.6); const x = -9.0 + hash(i) * 2.4, z = -3.4 + hash(i * 3) * 2.2; f.position.set(x, terrain(x, z) + 0.03, z); f.rotation.y = hash(i * 7) * 6; f.userData = { x, z, ry: f.rotation.y }; scene.add(f); ground.push(f); } }
  const bundle = new THREE.Group(); { for (let i = 0; i < 4; i++) { const f = makeFlatFrond(1.0, 0.5); f.rotation.set(Math.PI / 2 + (i - 1.5) * 0.12, 0, Math.PI / 2 + (i - 1.5) * 0.2); f.position.set((i - 1.5) * 0.05, -0.45, 0.25); bundle.add(f); } }
  const loose = makeFlatFrond(1.0, 0.5); scene.add(loose); // the frond the wind steals

  // ---------- seaplane ----------
  const plane = makeSeaplane(0.32); scene.add(plane); const planeShadow = new THREE.Mesh(new THREE.CircleGeometry(3.2, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false })); planeShadow.rotation.x = -Math.PI / 2; planeShadow.scale.set(1, 0.4, 1); planeShadow.renderOrder = 5; scene.add(planeShadow);
  const pilot = new THREE.Group(); { const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), sm(0xf2c49b)); pilot.add(head); const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), sm(0x2a4a8a)); cap.position.y = 0.02; pilot.add(cap); const arm = cyl(pilot, 0.04, 0.04, 0.4, sm(0xe8302a), 0.0, -0.05, 0.12, 8); arm.rotation.x = 0.4; pilot.userData.arm = arm; pilot.position.set(2.6, 1.55, 0.28); plane.add(pilot); }

  // ---------- hero ----------
  const hero = new Char3D({ smooth: true, coat: '#f4efe2', pants: '#2f6ac8', shoes: '#f2c49b', sole: '#d8a07a', coatLen: 0, hair: '#5a3018', skin: '#f2c49b', cuff: '#f4efe2', stubble: true, patches: [[0.1, 0.15, 0.12, 0.1, '#e8a03a', 0.2], [-0.12, 0.45, 0.1, 0.09, '#5ab8e8', -0.3]] });
  scene.add(hero.group); hero.group.scale.setScalar(0.8);
  { for (const kn of hero.knees) kn.children.forEach((o) => { if (o.isMesh) o.material = hero.M.skin; });
    for (const th of hero.legs) { const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.12, 0.08, 16), hero.M.pants); cuff.position.y = -0.4; th.add(cuff); }
    const tm = new THREE.MeshStandardMaterial({ color: '#f4efe2', roughness: 0.7 }); for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; const tri = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 4), tm); tri.rotation.x = Math.PI; tri.position.set(Math.cos(a) * 0.225, -0.05, Math.sin(a) * 0.165); hero.hips.add(tri); }
    const bm = new THREE.MeshStandardMaterial({ color: '#e8302a', roughness: 0.6 }); const band = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.045, 10, 32), bm); band.rotation.x = Math.PI / 2 - 0.2; band.position.set(0, 0.48, -0.02); band.scale.set(1, 0.96, 1); hero.head.add(band);
    const kt = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), bm); kt.position.set(0, 0.5, -0.32); hero.head.add(kt); for (const s of [-1, 1]) { const tl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.02), bm); tl.position.set(s * 0.05, 0.42, -0.36); tl.rotation.set(0.3, 0, s * 0.35); hero.head.add(tl); }
    for (let k = 0; k < 3; k++) box(hero.spine, 0.42, 0.04, 0.02, sm(0x5ab8e8), 0, 0.22 + k * 0.12, 0.165); }
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); hero.group.traverse((o) => { if (!o.isMesh || o === hero.faceMesh || done.has(o.material) || o.material.transparent) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    hero.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  hero.spine.add(bundle); bundle.position.set(0, 0.42, 0.18); bundle.visible = false;
  // stick (world object from the hand to the tip in the sand)
  const stick = new THREE.Group(); { const m = sm(0x8a6038, { roughness: 0.9 }); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 1, 7), m); c.geometry.translate(0, 0.5, 0); c.castShadow = true; stick.add(c); const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.004, 0.14, 5), m); tw.position.set(0.03, 0.78, 0); tw.rotation.z = -0.7; stick.add(tw); } scene.add(stick);
  const coconut = new THREE.Group(); { const c = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), sm(0x6a4422)); coconut.add(c); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 5), sm(0xff4a8a)); st.position.set(0.03, 0.12, 0); st.rotation.z = -0.3; coconut.add(st); const um = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.05, 10), sm(0x4ac8ff)); um.position.set(-0.05, 0.2, 0); coconut.add(um); } hero.hands[1].add(coconut); coconut.position.set(0, -0.1, 0.05);

  // ---------- particles ----------
  const dropM = new THREE.MeshStandardMaterial({ color: 0xe8ffff, roughness: 0.1, transparent: true, opacity: 0.9 });
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), dropM, 400); drops.frustumCulled = false; drops.renderOrder = 7; scene.add(drops);
  const dustM = new THREE.MeshStandardMaterial({ color: 0xf2e2b8, roughness: 1, transparent: true, opacity: 0.8, depthWrite: false });
  const dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 1), dustM, 160); dust.frustumCulled = false; dust.renderOrder = 6; scene.add(dust);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.22, 0.5, 0.92); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new HelpHUD(renderer, W, Hh);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const place = (x, z, ry, dy = 0) => { hero.group.position.set(x, terrain(x, z) + dy, z); hero.group.rotation.set(0, ry, 0); };
  const face = (dx, dz) => Math.atan2(dx, dz);
  const KNEEL = { legR: [0.15, 0.1], legL: [1.2, 0.1], kneeR: 1.95, kneeL: 1.45, hipY: -0.5, spine: [0.3, 0, 0] };
  const SIT = { legR: [1.45, 0.12], legL: [1.45, 0.16], kneeR: 1.45, kneeL: 1.45, hipY: -0.5 };
  const WAVE = (ts, k = 1) => { const w = Math.sin(ts * 15); return { armR: [2.8, 0.5 + w * 0.35 * k, 0], armL: [2.8, 0.5 - w * 0.35 * k, 0], elbowR: 0.3, elbowL: 0.3, legR: [0.1, 0.12], legL: [0.1, 0.12], head: [-0.35, 0, w * 0.06] }; };
  const RUN = (ts, f = 2.2) => walkPose(ts * Math.PI * f, 0.75, 1);
  let stickTip = null; // world point the stick tip must touch (null = hidden)
  const sosPoint = (D) => pathAt(SP, D / SD);
  const sosReveal = (ts) => { if (ts < 0.4) return lerp(0.84, 1, seg(ts, 0, 0.38)) * SD; if (FILM(ts)) return (ts < 3.55 ? 0 : seg(ts, 3.55, 5.35)) * SD; return SD; };

  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; bundle.visible = false; coconut.visible = false; stickTip = null; hero.group.rotation.set(0, 0, 0);
    const HK = [5.45, SZ - 1.05];
    if (ts < 0.42 || (FILM(ts) && ts < 5.4)) { // kneeling, drawing SOS with the stick
      const D = sosReveal(ts); const tp = sosPoint(Math.max(0.01, D)); const film = FILM(ts);
      const hx = film ? tp.x + 0.08 : HK[0], hz = HK[1]; place(hx, hz, 0.12);
      const s = Math.sin(ts * 22); p = { ...KNEEL, armR: [1.05 + s * 0.08, 0.2, 0], elbowR: 0.25, armL: [0.5, 0.5, 0], elbowL: 1.4, head: [0.12, -0.15, 0], spine: [0.15, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (film) f = { eyes: 'happy', mouth: 'grin', brow: null };
      stickTip = V3(tp.x, terrain(tp.x, tp.z) + 0.005, tp.z);
    } else if (ts < T.FILM) { // hook: plane! jump, wave; then sad
      place(HK[0], HK[1], 0.15);
      if (ts < 0.6) { const k = smooth(seg(ts, 0.42, 0.6)); p = { ...KNEEL, hipY: -0.5 * (1 - k), kneeR: 1.95 * (1 - k), kneeL: 1.45 * (1 - k), legL: [1.2 * (1 - k), 0.1], armR: [2.4 * k, 0.4, 0], armL: [2.4 * k, 0.4, 0], head: [-0.3 * k, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      else if (ts < 2.25) { p = WAVE(ts); hero.group.position.y += Math.abs(Math.sin(ts * 8)) * 0.2; p.head = [-0.5, lerp(-0.5, 0.6, seg(ts, 0.6, 2.2)), 0]; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      else { const k = smooth(seg(ts, 2.25, 2.6)); p = { armR: [0.1, 0.12, 0], armL: [0.1, 0.12, 0], spine: [0.15 * k, 0, 0], head: [lerp(-0.4, 0.3, k), 0.4 * (1 - k), 0], hipY: -0.03 * k }; f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; if (ts > 2.98) { hero.group.position.x += wobble(ts, 2.98, 6, 6) * 0.03; } }
    } else if (FILM(ts)) { // movie: proud, the plane comes, joy
      const x = 5.95, z = SZ - 0.45; place(x, z, -0.3);
      if (ts < T.NOTICE) { p = { armR: [0.4, 0.75, 0], elbowR: 1.9, armL: [0.4, 0.75, 0], elbowL: 1.9, spine: [-0.1, 0, 0], head: [-0.15, 0, 0.08] }; f = { eyes: 'happy', mouth: 'grin' }; }
      else if (ts < 6.55) { p = { armR: [2.6, 0.3, 0], armL: [0.3, 0.2, 0], elbowR: 0.1, head: [-0.3, -0.4, 0] }; hero.group.rotation.y = -0.9; f = { eyes: 'wide', mouth: 'open', brow: 'up' }; }
      else { p = WAVE(ts); p.head = [-0.1, -0.5, 0]; hero.group.position.y += Math.abs(Math.sin(ts * 9)) * 0.28; hero.group.rotation.y = -0.6; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T.TIDE) { // reality: alone; then (9.1–12.4) waving to the plane high above
      place(5.95, SZ - 0.45, -0.3);
      if (ts < 8.4) { const look = Math.sin((ts - 7.64) * 5) * 0.7; p = { armR: [0.3, 0.35, 0], armL: [0.3, 0.35, 0], elbowR: 0.4, elbowL: 0.4, head: [-0.15, look, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
      else if (ts < 9.1) { p = { armR: [0.05, 0.1, 0], armL: [0.05, 0.1, 0], spine: [0.2, 0, 0], head: [0.35, 0, 0], hipY: -0.04 }; f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; }
      else { p = WAVE(ts); hero.group.position.y += Math.abs(Math.sin(ts * 8)) * 0.2; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
    } else if (ts < T.SO) { // tide: water reaches the feet -> hop back
      const back = smooth(seg(ts, 13.05, 13.4)); const x = lerp(5.95, 7.0, back), z = lerp(SZ - 0.45, SZ - 0.1, back); place(x, z, -0.55, Math.sin(back * Math.PI) * 0.35);
      if (ts < 13.05) { p = { armR: [0.2, 0.3, 0], armL: [0.2, 0.3, 0], head: [0.25, -0.3, 0], spine: [0.1, 0, 0] }; f = { eyes: 'open', mouth: 'flat', brow: null }; }
      else if (ts < 13.5) { p = { armR: [2.6, 0.5, 0], armL: [2.6, 0.5, 0], legR: [0.9, 0.1], kneeR: 1.2, legL: [0.3, 0.1], kneeL: 0.4 }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      else { p = { armR: [0.1, 0.15, 0], armL: [0.1, 0.15, 0], spine: [0.25, 0, 0], head: [0.45, -0.4, 0] }; f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; }
    } else if (ts < T.AWAY) { // determined
      place(7.0, SZ - 0.1, -0.35); const k = smooth(seg(ts, 14.1, 14.4)); p = { armR: [1.6 * k, 0.3, 0], armL: [1.6 * k, 0.3, 0], elbowR: 2.0 * k, elbowL: 2.0 * k, spine: [-0.05, 0, 0], head: [-0.05, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (ts > 14.7) { const n = Math.sin((ts - 14.7) * 10); p.armR = [1.3 + n * 0.3, 0.3, 0]; p.elbowR = 1.8; }
    } else if (ts < 17.3) { // walk away from the tide line to the open area
      const u = smoother(seg(ts, T.AWAY, 17.25)); const x = lerp(7.0, 0.5, u), z = lerp(SZ - 0.1, -1.4, u); place(x, z, u < 0.95 ? face(-6.5, -1.3 - SZ) : 0);
      p = walkPose(ts * Math.PI * 3.0, 0.55, 0.5); f = { eyes: 'open', mouth: 'smile', brow: 'angry' };
    } else if (ts < T.S2 + 0.05) { // look around the open area
      place(0.5, -1.4, Math.sin((ts - 17.3) * 1.8) * 0.6); p = { armR: [2.3, 0.1, 0], elbowR: 2.2, armL: [0.2, 0.2, 0], head: [-0.1, Math.sin((ts - 17.3) * 2.2) * 0.5, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'angry' };
      if (ts > 18.5) { p = { armR: [0.4, 0.75, 0], elbowR: 1.9, armL: [0.4, 0.75, 0], elbowL: 1.9 }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T.MARK) { // gather fronds under the palms
      const ph = (ts - 19.5) * 2.2; const i = clamp(Math.floor(ph), 0, 2); const u = ph - Math.floor(ph); const spots = [[-7.4, -2.4], [-8.0, -1.7], [-7.2, -3.0]];
      const [x, z] = ts < 19.5 ? spots[0] : spots[i]; place(x, z, 0.4 + i * 0.2);
      const bend = Math.sin(clamp(u) * Math.PI); p = { spine: [0.9 * bend, 0, 0], armR: [1.4 * bend + 0.2, 0.2, 0], armL: [1.4 * bend + 0.2, 0.2, 0], kneeR: 0.4 * bend, kneeL: 0.4 * bend, legR: [0.3 * bend, 0.1], legL: [0.3 * bend, 0.1], hipY: -0.08 * bend }; f = { eyes: 'open', mouth: 'grin', brow: null };
      if (ts > 20.7) { place(-7.2, -1.5, 0.5); p = { armR: [1.3, 0.1, 0], armL: [1.3, 0.1, 0], elbowR: 1.4, elbowL: 1.4 }; bundle.visible = true; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T.WIND) { // timelapse runs along the letters: marking / laying fronds / stones
      let k = 0, mode = 'mark'; if (ts < T.S3) k = markK(ts); else if (ts < T.STONES) { k = layK(ts); mode = 'lay'; } else { k = stoneK(ts); mode = 'stone'; }
      const idle = (ts > 22.86 && ts < 24.3) || (ts > 26.56 && ts < 26.8) || ts > 28.36;
      const pt = pathAt(HP, k), nx = pathAt(HP, Math.min(1, k + 0.004)); const yaw = Math.atan2(nx.x - pt.x, nx.z - pt.z);
      if (idle) { const e = pathAt(HP, k); place(e.x + 0.7, e.z + 0.9, 0.2); p = { armR: [0.4, 0.75, 0], elbowR: 1.9, armL: [0.4, 0.75, 0], elbowL: 1.9 }; f = { eyes: 'happy', mouth: 'grin' }; if (ts > 28.36) { p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0] }; } }
      else { const side = mode === 'mark' ? 0.45 : 0.6; const ox = Math.cos(yaw) * side, oz = -Math.sin(yaw) * side; place(pt.x + ox, pt.z + oz, yaw); p = RUN(ts, 3.5); f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' };
        if (mode === 'mark') { p.armR = [1.0, 0.5, 0]; p.elbowR = 0.2; p.spine = [0.5, 0, 0]; stickTip = V3(pt.x, terrain(pt.x, pt.z) + 0.005, pt.z); }
        if (mode === 'lay') bundle.visible = true; }
    } else if (ts < T.UNLIKE) { // wind: braces, the loose frond is torn away
      place(6.4, -0.5, -0.3); const g = Math.sin(ts * 9) * 0.05; p = { spine: [0.3, 0, -0.15 + g], armR: [1.6, 0.2, 0], elbowR: 1.8, armL: [1.0, 0.3, 0], elbowL: 1.6, legR: [0.3, 0.15], legL: [-0.25, 0.15], kneeR: 0.3, head: [0.2, 0.5, 0] }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' };
      if (ts > 29.6) { p = { armR: [0.4, 0.75, 0], elbowR: 1.9, armL: [0.4, 0.75, 0], elbowL: 1.9, head: [0, 0.3, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T.WAIT) { place(6.4, -0.5, 0); p = WAVE(ts); hero.group.position.y += Math.abs(Math.sin(ts * 8)) * 0.15; f = { eyes: 'happy', mouth: 'grin' }; }
    else if (ts < 35.55) { // waiting on a stone with a coconut drink
      place(SEAT[0], SEAT[1] + 0.05, -0.4, 0.2); coconut.visible = true; const sip = Math.sin(ts * 2.0) > 0.4; p = { ...SIT, armL: [sip ? 2.1 : 1.0, 0.2, 0], elbowL: sip ? 2.3 : 1.2, armR: [0.4, 0.4, 0], elbowR: 1.2, head: [sip ? 0.05 : -0.05, 0.3, 0], spine: [-0.05, 0, 0] }; f = { eyes: 'half', mouth: sip ? 'blow' : 'flat', brow: null };
      if (ts > T.PLANE + 0.3) { p.head = [-0.45, 0.6, 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
    } else if (ts < 39.3) { // jump & wave at the plane, then celebrate
      const x = SEAT[0] - 0.9, z = SEAT[1] - 1.4; place(x, z, -0.6); p = WAVE(ts); hero.group.position.y += Math.abs(Math.sin(ts * 8)) * 0.3; f = { eyes: 'wide', mouth: 'scream', brow: 'up' };
      if (ts > 36.6 && ts < 38.0) p.head = [-0.6, 0.5, 0];
      if (ts > 38.0) { hero.group.rotation.y = -0.6; f = { eyes: 'happy', mouth: 'grin' }; p.head = [-0.15, -0.3, 0]; }
    } else { // run to the plane and wave
      const u = smoother(seg(ts, 39.35, 41.2)); const a = [SEAT[0] - 0.9, SEAT[1] - 1.4], b = [0.9, zAtS(0.9, -0.1)]; const x = lerp(a[0], b[0], u), z = lerp(a[1], b[1], u);
      if (u < 1) { place(x, z, face(b[0] - a[0], b[1] - a[1])); p = RUN(ts, 2.4); f = { eyes: 'happy', mouth: 'grin' }; }
      else { place(b[0], b[1], 0.35); p = WAVE(ts); p.head = [0, 0, 0]; hero.group.position.y += Math.abs(Math.sin(ts * 7)) * 0.12; f = { eyes: 'happy', mouth: 'grin' }; }
    }
    hero.pose(p); hero.setFace(f);
    // stick: from the right hand to the tip in the sand
    stick.visible = !!stickTip;
    if (stickTip) { hero.group.updateMatrixWorld(true); const hnd = hero.hands[0].getWorldPosition(V3()); const d = stickTip.clone().sub(hnd); const L = d.length(); stick.position.copy(stickTip); stick.quaternion.setFromUnitVectors(V3(0, 1, 0), d.clone().multiplyScalar(-1).normalize()); stick.scale.set(1, L + 0.12, 1); }
  }

  return {
    render(t) {
      const ts = stateT(t); PS = planeState(ts); const full = (fullMode(t) || QS.get('full')) && true;
      const [cpos, ctgt, fov] = camAt(t);
      FRONT.visible = !!full; SEC.visible = !full;
      // ---- tide ----
      const tide = 0.1 * Math.sin(Math.PI * seg(ts, 12.55, 14.0)) ** 0.7; waterU.time.value = t; waterU.tide.value = tide;
      // ---- sun follows the action; shadow box grows with distance ----
      const dist = Math.hypot(cpos[0] - ctgt[0], cpos[1] - ctgt[1], cpos[2] - ctgt[2]); const ext = clamp(dist * 0.55, 9, 26);
      const sc = sun.shadow.camera; if (sc.right !== ext) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.updateProjectionMatrix(); }
      const fx = clamp(ctgt[0], -30, 30), fz = clamp(ctgt[2], -30, 20); sun.target.position.set(fx, 0, fz); sun.position.set(fx - 12, 26, fz + 16);
      waterU.sunDir.value.copy(sun.position).sub(sun.target.position).normalize();
      // ---- grooves ----
      const sosD = sosReveal(ts); sosG.userData.reveal(sosD); const er = seg(ts, 13.15, 13.9); sosG.material.opacity = 1 - er; sosG.visible = sosG.visible && er < 1 && ts < 14.2 || (FILM(ts) && sosD > 0);
      helpG.userData.reveal(ts < 21.1 ? 0 : markK(ts) * HD); helpG.material.opacity = 1 - 0.5 * smooth(seg(ts, 27, 29));
      // ---- fronds & stones ----
      const LD = layK(ts) * HD, SD2 = stoneK(ts) * HD; const wind = ts > T.WIND && ts < 29.8 ? Math.sin(Math.PI * seg(ts, T.WIND, 29.8)) : 0;
      for (const fr of fronds) { const u = fr.userData; const k = ts < 24.25 ? 0 : clamp((LD - u.d) / 0.6 + 0.0001); fr.visible = k > 0; if (!fr.visible) continue; const a = easeOutBack(k, 1.5); fr.position.y = u.y0 + (1 - Math.min(1, a)) * 0.9; fr.rotation.set(0, u.ry + (1 - k) * 1.2, wind * 0.06 * Math.sin(t * 17 + u.k)); fr.scale.y = 1 + wind * 0.8 * (0.5 + 0.5 * Math.sin(t * 13 + u.k * 1.7)); }
      for (const st of stones) { const u = st.userData; const k = ts < 26.78 ? 0 : clamp((SD2 - u.d) / 0.5 + 0.0001); st.visible = k > 0; if (!st.visible) continue; st.position.y = u.y0 + Math.abs(Math.cos(k * Math.PI * 1.5)) * (1 - k) * 0.8; }
      { const grow = seg(ts, 19.9, 20.9), shrink = ts < 24.3 ? 0 : layK(ts); pile.forEach((f, i) => { f.visible = ts > 19.8 && i < Math.round(grow * pile.length) && i >= Math.round(shrink * pile.length); }); }
      ground.forEach((f, i) => { const t0 = 19.95 + i * 0.11; const u = seg(ts, t0, t0 + 0.28); const d = f.userData; f.visible = ts < t0 + 0.28; if (u > 0) { f.position.set(lerp(d.x, PILE[0], u), terrain(d.x, d.z) + 0.03 + Math.sin(u * Math.PI) * 1.2, lerp(d.z, PILE[1], u)); f.rotation.y = d.ry + u * 4; } else f.position.set(d.x, terrain(d.x, d.z) + 0.03, d.z); });
      { loose.visible = ts > T.WIND - 0.1 && ts < 30.2; if (loose.visible) { const u = seg(ts, 28.95, 30.2); hero.group.updateMatrixWorld(true); const hp = hero.hands[0].getWorldPosition(V3()); if (u <= 0) { loose.position.copy(hp).add(V3(0, -0.05, 0.1)); loose.rotation.set(-1.2, 0.3, Math.sin(t * 20) * 0.3); } else { loose.position.set(hp.x + u * 9 + Math.sin(u * 9) * 0.4, hp.y + u * 5 + Math.sin(u * 12) * 0.5, hp.z - u * 3); loose.rotation.set(u * 9, u * 6, u * 11); } } }
      // ---- seaplane ----
      plane.visible = PS.vis; planeShadow.visible = false;
      if (PS.vis) { const p = PS.pos; const by = PS.water ? Math.sin(t * 2.2) * 0.04 - 0.02 : 0; plane.position.set(p.x, p.y + by, p.z); plane.rotation.set(0, 0, 0); plane.rotateY(PS.yaw); plane.rotateZ(PS.pitch); plane.rotateX(PS.bank + (PS.water ? Math.sin(t * 1.7) * 0.02 : 0));
        if (ts > 36.4 && ts < 37.3) plane.rotateX(Math.sin((ts - 36.4) * 14) * 0.35 * Math.sin(Math.PI * seg(ts, 36.4, 37.3))); // wing waggle: "seen you!"
        const spin = PS.water && PS.v < 0.3 ? 8 : 60; plane.userData.props.forEach((pr) => (pr.rotation.x = t * spin));
        pilot.visible = PS.water; pilot.userData.arm.rotation.x = 0.4 + Math.sin(t * 9) * 0.6;
        const gy = Math.max(terrain(p.x, p.z), 0); if (p.y < 30) { planeShadow.visible = true; planeShadow.position.set(p.x - (p.y - gy) * 0.45, gy + 0.03, p.z + (p.y - gy) * 0.6); planeShadow.rotation.z = PS.yaw; planeShadow.material.opacity = 0.2 * clamp(1 - p.y / 30); } }
      // ---- life ----
      palms.forEach((pm, i) => { const gust = wind * 0.18; pm.userData.crown.rotation.z = Math.sin(t * 1.2 + i) * 0.04 - gust * (0.7 + 0.3 * Math.sin(t * 9 + i)); pm.userData.crown.rotation.x = Math.cos(t * 0.9 + i) * 0.03; });
      clouds.forEach((c, i) => { c.position.x += 0; c.rotation.y = 0; c.visible = true; c.position.x = c.userData.x0 ?? (c.userData.x0 = c.position.x); c.position.x = c.userData.x0 + Math.sin(t * 0.05 + i) * 2; });
      { const cp = camAt(t)[0]; clouds.forEach((c) => { const dx = c.position.x - cp[0], dy = c.position.y - cp[1], dz = c.position.z - cp[2]; c.visible = dx * dx + dy * dy * 4 + dz * dz > 225; }); } // never fly through a cloud
      { const a = t * 0.8; const x = -3.5 + Math.sin(a) * 1.2, z = zAtS(-3.5, 1.0); crab.position.set(x, terrain(x, z) + 0.04, z); crab.rotation.y = 0; }
      // ---- hero ----
      heroUpdate(t, ts);
      // ---- splashes (plane touch-downs) + sand dust (timelapse runs) ----
      { let n = 0; const put = (x, y, z, s) => { if (n >= 400) return; m4.compose(V3(x, y, z), qq.identity(), V3(s, s, s)); drops.setMatrixAt(n++, m4); };
        const SPL = []; if (FILM(ts)) SPL.push([6.3, 12, -16, 1.4]); if (ts > 38) SPL.push([38.45, 17, -22, 1.6], [39.0, 9, -19.5, 0.8]);
        if (ts > 12.9 && ts < 13.6) SPL.push([12.95, 5.4, -5.0, 0.7]);
        for (const [t0, x, z, sz] of SPL) { const u = ts - t0; if (u < 0 || u > 1.2) continue; const N = Math.round(40 * sz); for (let i = 0; i < N; i++) { const a = hash(i * 3 + t0) * 6.283, sp = (0.6 + hash(i * 5 + t0)) * 2.0 * sz, vy = (2.5 + hash(i * 7 + t0) * 3) * Math.sqrt(sz); const y = vy * u - 4.9 * u * u; if (y < -0.1) continue; put(x + Math.cos(a) * sp * u - (i % 2) * u * 3, y, z + Math.sin(a) * sp * u * 0.6, (1 - u * 0.6) * (0.6 + hash(i) * 0.8) * sz); } }
        // wake spray behind the floats while gliding on the water
        if (PS.vis && PS.water && PS.v > 1.5) { plane.updateMatrixWorld(true); for (let i = 0; i < 60; i++) { const u = (t * 3 + hash(i)) % 1; const b = plane.localToWorld(V3(-0.6 - u * 3, 0.1, (i % 2 ? 1 : -1) * 1.05)); put(b.x, b.y + u * 0.8 - u * u * 1.4, b.z + (hash(i * 3) - 0.5) * u, (1 - u) * 0.9 * clamp(PS.v / 8)); } }
        drops.count = n; drops.instanceMatrix.needsUpdate = true; }
      { let n = 0; const put = (x, y, z, s) => { if (n >= 160) return; m4.compose(V3(x, y, z), qq.identity(), V3(s, s, s)); dust.setMatrixAt(n++, m4); };
        const run = (ts > 21.15 && ts < 22.86) || (ts > 24.3 && ts < 26.56) || (ts > 26.8 && ts < 28.36) || (ts > 16.2 && ts < 17.2) || (ts > 39.4 && ts < 41.1);
        if (run) { hero.group.updateMatrixWorld(true); const fp = hero.feet[0].getWorldPosition(V3()); for (let i = 0; i < 30; i++) { const u = (t * 2.5 + hash(i)) % 1; put(fp.x + (hash(i * 3) - 0.5) * 0.6 * (1 + u), terrain(fp.x, fp.z) + u * 0.35, fp.z + (hash(i * 5) - 0.5) * 0.6 * (1 + u), (1 - u) * 1.2); } }
        if (stickTip) for (let i = 0; i < 10; i++) { const u = (t * 4 + hash(i)) % 1; put(stickTip.x + (hash(i) - 0.5) * 0.2, stickTip.y + u * 0.12, stickTip.z + (hash(i * 3) - 0.5) * 0.2, (1 - u) * 0.5); }
        dust.count = n; dust.instanceMatrix.needsUpdate = true; }
      // ---- grade ----
      grade.uniforms.time.value = t; grade.uniforms.film.value = FILM(ts) ? 1 : 0;
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(ts - T.REAL) / 0.12) * 0.6 + Math.max(0, 1 - Math.abs(ts - 2.98) / 0.1) * 0.15;
      grade.uniforms.flashCol.value.set(1, 1, 1);
      // ---- camera ----
      const PS0 = PS; PS = planeState(stateT(t - 1 / 30)); const [cp0, ct0, fov0] = camAt(t - 1 / 30); PS = PS0;
      const roll = camAt(t)[3] || 0; cam.up.set(0, 1 - roll, -roll).normalize(); cam.position.set(...cpos); cam.lookAt(...ctgt); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.up.copy(cam.up); camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      // blur: measured at the focus point; when riding with the plane, relative to the plane (keeps it sharp)
      const fp = V3(...ctgt); const a = fp.clone().project(cam); const fpPrev = fp.clone(); if (PS.vis && camRel(t) === 'P') { const p0 = planeState(stateT(t - 1 / 30)); if (p0.vis) fpPrev.sub(PS.pos.clone().sub(p0.pos)); }
      const b = fpPrev.project(camPrev); const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cpos[0] - cp0[0], cpos[1] - cp0[1], cpos[2] - cp0[2]); if (jump > 4 && !camRel(t)) vel.set(0, 0); if (camRel(t) === 'Pf') vel.multiplyScalar(0.3); if (t < 0.5 || Math.abs(t - T.REAL) < 0.04) vel.set(0, 0);
      if (vel.length() < 0.004 || !whipNow(t)) vel.set(0, 0); // blur only on whip moves: slow pans stay sharp
      blur.enabled = !DBG && vel.length() > 0; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      composer.render();
      hud.draw(t, cam, { ts, hero, plane, PS, bottle, film: FILM(ts), full, SOS0, HELP: { x0: HX0, z0: HZ0, w: HELP_W, h: HELP_H }, PILE, terrain, sOf, zAtS, fronds, stones });
    },
  };
}
function whipNow(t) { for (let i = 0; i < CK.length - 1; i++) if (t <= CK[i + 1][0]) return CK[i + 1][4] === 'whip'; return false; }
function camRel(t) { for (let i = 0; i < CK.length - 1; i++) if (t <= CK[i + 1][0]) return CK[i][5] && CK[i + 1][5] ? CK[i][5] : null; return false; }
