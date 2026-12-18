// «Спасение с корабля» — cruise liner in cutaway sinking in a warm tropical sea, plasticine tourist, Rose on the door. 9:16, 30 fps.
// Times = voice-over times (audio/ship_voice.mp3). Ship-local frame: see ship_models.js (section plane z = 0, bow = +x).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import { makeSoftHighlights, makeSmoothHair, STYLE1_BLOOM } from '../style1.js';
const LIE_Y = 0.19; // hero lying on the door (door-local feet height)
const ROSE_Y = +(new URLSearchParams(location.search).get("ry") ?? 0.03);
import { ShipHUD } from './ship_hud.js';
import { V3, sm, metal, box, cyl, shadowAll, SH, BOAT, halfW, makeShip, makeVest, makeCocktail, makeDoor, makeCrate, makeBarrel, makeDeckChair, makeSeagull, makeHelicopter, makeReef, makePalm, makeFish, makeSeaweed, makeStarfish, makeShell } from './ship_models.js';

export const DURATION = 40.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0;
const stateT = (t) => (DBT ? DBT : t);

const ZC = 0.06; // water section plane (just in front of the ship's cut at z = 0)
const D0 = SH.D[0], D1 = SH.D[1], D2 = SH.D[2];
// ---------- key times (voice) ----------
export const T = { IMPACT: 0.62, PULL: 1.0, PANIC: 1.94, CALM: 3.24, HOURS: 4.02, STEP1: 6.52, UP: 7.06, LAST: 9.28, STEP2: 10.72, VEST: 12.22, BOAT: 12.78, TAKEN: 15.02, ZAN: 16.14, OTHER: 17.18,
  ALMOST: 18.02, JUMP: 19.56, SPLASH: 20.62, FIND: 20.84, WOOD: 21.48, NOTHOME: 23.28, WEIGHT: 25.1, VES: 26.74, EXTRA: 27.52, PROBLEM: 28.38, ROSE: 29.44, ROSEN: 30.58,
  POLITE: 31.28, ASK: 31.68, MOVE: 32.28, THROW: 32.3, RSPLASH: 32.95, WAIT: 33.34, HELP: 34.34, CONGR: 35.5, JACK: 36.92, END: 37.8 };

// ---------- sea floor ----------
function terrain(x, z) { return -14 + 0.6 * Math.sin(x * 0.21 + 1) * Math.cos(z * 0.17) + 0.35 * Math.sin(x * 0.7 + z * 0.4); }
function waveH(x, z, t) { return 0.06 * Math.sin(1.1 * x + 0.3 * z - 1.6 * t) + 0.04 * Math.sin(0.8 * z - 0.5 * x - 1.15 * t + 1.3) + 0.018 * Math.sin(2.4 * x + 1.7 * z - 2.9 * t); }

// ---------- ship motion: pivot at ship-local x = PX; returns world y of the pivot and pitch (rotation.z) ----------
const PX = 3;
function shipPose(ts) {
  let y = 0.04 * Math.sin(ts * 1.3), p = 0.006 * Math.sin(ts * 0.9);
  const k1 = smooth(seg(ts, T.IMPACT, 6.0)), k2 = smooth(seg(ts, 6.0, 10.3)), k3 = smooth(seg(ts, 10.3, 17.6));
  y += -0.6 * k1 - 0.5 * k2 - 0.5 * k3; p += -0.035 * k1 - 0.015 * k2 - 0.02 * k3;
  if (ts > T.IMPACT) { p += wobble(ts, T.IMPACT, 2.2, 2.6) * -0.025; y += wobble(ts, T.IMPACT, 2.2, 3) * -0.12; }
  const k4 = smoother(seg(ts, 17.55, 19.3)); y = lerp(y, -10.5, k4); p = lerp(p, -0.75, k4);
  const k5 = seg(ts, 19.3, 30); y += -30 * Math.pow(k5, 1.6) * 1.0; p += -0.12 * smooth(k5);
  return { y, p };
}
const shipMat = (ts) => { const s = shipPose(ts); const m = new THREE.Matrix4(); m.compose(V3(PX, s.y, 0), new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), s.p), V3(1, 1, 1)); m.multiply(new THREE.Matrix4().makeTranslation(-PX, 0, 0)); return m; };
const toWorld = (ts, x, y, z) => V3(x, y, z).applyMatrix4(shipMat(ts));

// ---------- hero path on the ship (ship-local) ----------
const CLIMB = [[7.06, 7.6, D0], [7.62, 4.6, D0], [8.27, 1.4, D1], [8.52, 0.0, D1], [9.17, -3.2, D2], [9.42, -3.75, D2]];
function pathAt(P, ts) { if (ts <= P[0][0]) return [P[0][1], P[0][2], 0]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; if (ts <= b[0]) { const u = (ts - a[0]) / (b[0] - a[0]); return [lerp(a[1], b[1], u), lerp(a[2], b[2], u), i]; } } const L = P[P.length - 1]; return [L[1], L[2], P.length]; }
const HB = -7.45; // hero stands beside the lifeboat (boat spans x -12.4…-8.2)
function heroLocal(ts) { // approximate chest position in ship-local coordinates (for the camera)
  if (ts < 6.4) return V3(5.0, D2 + 1.0, -1.0);
  if (ts < 9.42) { const [x, y] = pathAt(CLIMB, ts); return V3(x, y + 1.0, -1.45); }
  if (ts < 10.72) return V3(-3.75, D2 + 1.0, -1.2);
  if (ts < 12.78) { const u = smooth(seg(ts, 10.72, 11.3)); return V3(lerp(-3.75, -4.6, u), D2 + 1.0, lerp(-1.2, -1.1, u)); }
  if (ts < 14.3) { const u = seg(ts, 12.78, 14.3); return V3(lerp(-4.6, HB, u), D2 + 1.0, lerp(-1.1, -0.35, u)); }
  return V3(HB, D2 + 1.0, -0.35);
}
const heroLocalSmooth = (ts) => { const v = V3(0, 0, 0); for (let i = -3; i <= 3; i++) v.add(heroLocal(ts + i * 0.09)); return v.multiplyScalar(1 / 7); };

// ---------- sea props (world): derived from the stern rail at the jump ----------
const RAIL_LOCAL = V3(SH.x0 + 0.55, D2 + 1.0, -1.0);
const RAILJ = toWorld(T.JUMP, RAIL_LOCAL.x, RAIL_LOCAL.y, RAIL_LOCAL.z);
const SPLX = RAILJ.x - 8.0, SPZ = -1.25;
const JUMP_LOCAL = V3(-14.5, D2 + 0.3, -1.0); // jump take-off point on the tilted top deck (ship-local)
const JS = toWorld(T.JUMP, JUMP_LOCAL.x, JUMP_LOCAL.y, JUMP_LOCAL.z);
const JV = 13, JG = JS.y + JV + 0.6; // ballistic arc: y(u) = JS.y + JV·u − JG·u², lands at y = −0.6
export const jumpAt = (u) => V3(lerp(JS.x, SPLX, u), JS.y + JV * u - JG * u * u, lerp(JS.z, SPZ, u));
const CR = { x: SPLX - 2.0, z: -1.15 }, DOOR = { x: SPLX - 5.0, z: -1.45 }, BAR = { x: SPLX - 0.3, z: -3.0 }, CHAIR = { x: SPLX - 3.4, z: -3.6 };

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.26 }, grain: { value: 0.02 }, sat: { value: 1.14 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };
const ClampShader = { uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2(1, 1) } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 px; varying vec2 vUv;
    bool ok(vec4 c) { return c.r == c.r && c.g == c.g && c.b == c.b && c.a == c.a && max(max(abs(c.r), abs(c.g)), abs(c.b)) < 6e4; }
    void main() { vec4 c = texture2D(tDiffuse, vUv);
      if (!ok(c)) { vec4 s = vec4(0.0); float n = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 ? 1.0 : i == 1 ? -1.0 : 0.0, i == 2 ? 1.0 : i == 3 ? -1.0 : 0.0) * px; vec4 q = texture2D(tDiffuse, vUv + o); if (ok(q)) { s += q; n += 1.0; } } c = n > 0.0 ? s / n : vec4(0.0, 0.0, 0.0, 1.0); }
      gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), c.a); }` };

// ---------- camera keys: [t, pos, target, fov, ease, frame] ; frame 'S' = ship-local, 'F' = offsets from the (smoothed) hero, ship-local ----------
const CK = [
  [0.0, [4.9, D2 + 2.2, 2.6], [3.75, D2 + 1.05, -1.5], 40, null, 'S'],
  [0.6, [4.7, D2 + 2.1, 2.1], [3.75, D2 + 1.05, -1.5], 40, null, 'S'],
  [1.02, [4.5, D2 + 2.4, 2.8], [3.6, D2 + 1.1, -1.25], 42, null, 'S'],
  [1.62, [25, 9.5, 28], [2.0, 2.0, -2.0], 46, 'out', 'S'],
  [1.92, [25.4, 9.7, 28.6], [2.0, 2.0, -2.0], 46, null, 'S'],
  [2.12, [6.8, D2 + 4.2, 7.4], [5.8, D2 + 0.7, -1.1], 46, 'whip', 'S'],
  [3.3, [6.3, D2 + 4.0, 7.0], [5.4, D2 + 0.7, -1.1], 46, null, 'S'],
  [3.95, [5.5, D2 + 3.0, 4.8], [5.0, D2 + 0.8, -1.0], 42, null, 'S'],
  [4.2, [24, 9.5, 34], [-1.0, 1.0, -2.0], 46, 'whip', 'S'],
  [6.3, [21, 8.5, 31], [-1.0, 0.5, -2.0], 46, null, 'S'],
  [6.55, [8.6, D0 + 1.9, 4.6], [7.3, D0 + 0.8, -1.45], 44, 'whip', 'S'],
  [7.0, [8.4, D0 + 1.85, 4.4], [7.3, D0 + 0.8, -1.45], 44, null, 'S'],
  [7.35, [0.8, 0.9, 9.0], [0.0, 0.0, 0.0], 50, null, 'F'],
  [9.3, [0.8, 0.9, 9.0], [0.0, 0.0, 0.0], 50, null, 'F'],
  [9.6, [-3.0, D2 + 3.4, 5.2], [-3.75, D2 + 0.9, -1.2], 44, null, 'S'],
  [10.6, [-3.1, D2 + 3.3, 5.0], [-3.8, D2 + 0.9, -1.2], 44, null, 'S'],
  [11.1, [-3.7, D2 + 3.2, 4.8], [-4.5, D2 + 0.9, -1.3], 42, null, 'S'],
  [12.6, [-3.8, D2 + 3.2, 4.6], [-4.6, D2 + 0.95, -1.2], 42, null, 'S'],
  [13.0, [0.4, 2.2, 7.4], [-0.4, -0.1, 0.0], 48, null, 'F'],
  [14.2, [0.4, 2.2, 7.4], [-0.4, -0.1, 0.0], 48, null, 'F'],
  [14.7, [-7.8, D2 + 2.6, 8.4], [-8.7, D2 + 1.3, -0.1], 48, null, 'S'],
  [16.4, [-7.9, D2 + 2.7, 8.6], [-8.6, D2 + 1.2, -0.1], 48, null, 'S'],
  [17.4, [-7.6, D2 + 2.7, 7.4], [-7.9, D2 + 1.0, -0.4], 44, null, 'S'],
  [17.68, [-17, 6.5, 17], [-12.5, 4.6, -1.2], 48, 'whip'],
  [18.6, [-13, 7.5, 15], [-9.5, 5.2, -1.2], 48],
  [19.4, [-12, 8.0, 16], [-8.0, 5.0, -1.2], 50],
  [20.25, [SPLX - 3.0, 4.0, 14.5], [SPLX + 2.6, 3.0, -1.2], 50],
  [20.7, [SPLX - 3.6, 1.6, 9.5], [SPLX - 0.2, 0.4, -1.2], 46],
  [22.8, [SPLX - 2.6, 2.8, 11.5], [SPLX - 2.4, 0.2, -1.8], 50],
  [23.4, [SPLX - 2.8, 1.9, 9.4], [SPLX - 1.6, 0.5, -1.5], 48],
  [24.8, [CR.x + 0.4, 1.6, 6.6], [CR.x - 0.2, 0.6, -1.2], 46],
  [28.9, [CR.x + 0.3, 1.7, 6.4], [CR.x - 0.2, 0.7, -1.2], 46],
  [29.6, [DOOR.x + 1.9, 1.8, 6.8], [DOOR.x + 0.6, 0.6, -1.4], 46],
  [31.0, [DOOR.x + 1.6, 1.6, 6.0], [DOOR.x + 0.6, 0.6, -1.4], 44],
  [32.2, [DOOR.x + 1.0, 1.7, 6.4], [DOOR.x + 0.1, 0.7, -1.4], 46],
  [33.2, [DOOR.x + 0.4, 2.0, 7.0], [DOOR.x - 0.4, 0.5, -1.4], 46],
  [34.2, [DOOR.x - 0.2, 2.4, 7.6], [DOOR.x - 0.9, 0.6, -1.3], 46],
  [36.0, [DOOR.x - 0.3, 2.5, 8.6], [DOOR.x - 0.8, 1.9, -1.6], 50],
  [40.0, [DOOR.x - 0.2, 2.6, 9.0], [DOOR.x - 0.8, 2.0, -1.6], 50],
];
function keyWorld(k, t) { const ts = stateT(t);
  if (k[5] === 'S') { const m = shipMat(ts); return [V3(...k[1]).applyMatrix4(m), V3(...k[2]).applyMatrix4(m)]; }
  if (k[5] === 'F') { const h = heroLocalSmooth(ts); const m = shipMat(ts); return [h.clone().add(V3(...k[1])).applyMatrix4(m), h.clone().add(V3(...k[2])).applyMatrix4(m)]; }
  return [V3(...k[1]), V3(...k[2])]; }
function camAt(t) {
  if (t <= CK[0][0]) { const [p, q] = keyWorld(CK[0], t); return [p, q, CK[0][3]]; }
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : b[4] === 'out' ? 1 - Math.pow(1 - u, 4) : smoother(u);
      const [pa, ta] = keyWorld(a, t), [pb, tb] = keyWorld(b, t); return [pa.lerp(pb, k), ta.lerp(tb, k), lerp(a[3], b[3], k)]; } }
  const L = CK[CK.length - 1]; const [p, q] = keyWorld(L, t); return [p, q, L[3]];
}

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xd8f2f6, 60, 260);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.1, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights (tropics) ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x2f86e8) }, hor: { value: new THREE.Color(0xdaf4f6) }, eve: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float eve; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.06,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.6)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, mix(vec3(1.0), vec3(1.0,0.78,0.62), eve), smoothstep(0.52,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.65); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xeaf6ff, 0x8aa0a0, 1.35); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.6); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 90 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcdcff, 0.7); fill.position.set(6, 3, 20); scene.add(fill);
  const inner = new THREE.PointLight(0xfff0d0, 0, 14, 1.6); scene.add(inner); // warm light inside the decks
  const alarm = new THREE.PointLight(0xff3020, 0, 16, 1.5); scene.add(alarm);

  // ---------- sea floor + section ----------
  const tSand = (await import('../tex.js')).sand(10);
  const sandM = new THREE.MeshStandardMaterial({ map: tSand.map, bumpMap: tSand.bump, bumpScale: 1.5, roughness: 0.95, color: 0xd8e8d8 });
  { const g = new THREE.PlaneGeometry(220, 60, 220, 30); g.rotateX(-Math.PI / 2); g.translate(-30, 0, ZC - 30); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { p.setY(i, terrain(p.getX(i), p.getZ(i))); uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3); } g.computeVertexNormals(); const m = new THREE.Mesh(g, sandM); m.receiveShadow = true; scene.add(m); }
  const SEC = new THREE.Group(); scene.add(SEC);
  { const nx = 400, x0 = -140, x1 = 80; const pos = [], col = [], uv = [], idx = [];
    for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx); const top = terrain(x, ZC); for (const [y, k] of [[top, 0], [top - 0.3, 1], [-24, 2]]) { pos.push(x, y, ZC); uv.push(x / 2.5, y / 2.5); const c = k === 0 ? new THREE.Color(0xf2e2b8) : new THREE.Color().lerpColors(new THREE.Color(0xf2dca8), new THREE.Color(0xa07a4a), clamp((top - y) / 8)); col.push(c.r, c.g, c.b); } if (i < nx) { const a = i * 3; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const TXm = await import('../tex.js'); const tS = TXm.soil(7, '#d8b880'); SEC.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tS.map, bumpMap: tS.bump, bumpScale: 1.5, vertexColors: true, roughness: 0.95 })));
    const r = rng(14); const stM = sm(0xc8b8a0, { flatShading: true, roughness: 0.9 }); for (let i = 0; i < 260; i++) { const x = -120 + r() * 190; const y = terrain(x, ZC) - 0.4 - Math.pow(r(), 1.2) * 8; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05 + r() * 0.09, 0), stM); s.position.set(x, y, ZC + 0.005); s.scale.z = 0.4; SEC.add(s); }
    for (let i = 0; i < 30; i++) { const x = -60 + r() * 100; const y = terrain(x, ZC) - 0.6 - r() * 5; const sh = makeShell(); sh.rotation.set(Math.PI / 2, 0, r() * 6); sh.position.set(x, y, ZC + 0.01); SEC.add(sh); } }
  // seabed life
  const weeds = []; { const r = rng(55); for (let i = 0; i < 60; i++) { const x = -40 + r() * 70, z = ZC - 0.5 - r() * 8; const w = makeSeaweed(1.0 + r() * 1.4, i); w.position.set(x, terrain(x, z), z); scene.add(w); weeds.push(w); }
    const coralM = [sm(0xff7a9a), sm(0xffa04a), sm(0xb07aff), sm(0x4ad8c8)]; for (let i = 0; i < 46; i++) { const x = -40 + r() * 70, z = ZC - 0.4 - r() * 7; const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.5 + r() * 0.5, 6), coralM[i % 4]); b.position.set((r() - 0.5) * 0.25, 0.25, (r() - 0.5) * 0.25); b.rotation.set((r() - 0.5) * 0.9, 0, (r() - 0.5) * 0.9); c.add(b); } c.position.set(x, terrain(x, z), z); scene.add(c); }
    for (let i = 0; i < 14; i++) { const sf = makeStarfish([0xff6a4a, 0xffb02a, 0xff5a9a][i % 3]); const x = -40 + r() * 70, z = ZC - 0.3 - r() * 2; sf.position.set(x, terrain(x, z) + 0.03, z); sf.rotation.y = r() * 6; sf.scale.setScalar(1.6); scene.add(sf); } }
  const fishes = []; for (let i = 0; i < 16; i++) { const f = makeFish([0xff9a1f, 0xffd21f, 0x4ac8ff, 0xff5a7a][i % 4], 1.2 + hash(i) * 0.8); scene.add(f); fishes.push(f); }
  // distant tropical islands
  { const islM = sm(0xf6e6b8, { roughness: 0.95 }), grM = sm(0x4aa844, { roughness: 0.9 });
    for (const [x, z, r, s] of [[-40, -95, 16, 1], [30, -120, 22, 2], [-110, -140, 26, 3]]) { const g = new THREE.SphereGeometry(r, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.12, 0.5); const m = new THREE.Mesh(g, islM); m.position.set(x, -0.3, z); scene.add(m); const g2 = new THREE.SphereGeometry(r * 0.75, 30, 10, 0, Math.PI * 2, 0, Math.PI / 2); g2.scale(1, 0.32, 0.45); const m2 = new THREE.Mesh(g2, grM); m2.position.set(x, 0.2, z); scene.add(m2);
      const rr = rng(s * 7); for (let k = 0; k < 7; k++) { const p = makePalm(5 + rr() * 3, s * 10 + k, 0.3 + rr() * 0.3); p.position.set(x + (rr() - 0.5) * r * 1.2, 0.8, z + (rr() - 0.5) * r * 0.3); p.scale.setScalar(1.6); p.rotation.y = rr() * 6; scene.add(p); } } }
  const reef = makeReef(); reef.position.set(16.6, 0.0, -1.6); scene.add(reef);

  // ---------- water (surface grid follows the camera in x) + section curtain ----------
  const CX = 0.4, CZ = 0.5; const NWX = 220; const WXW = CX * NWX;
  function waterGrid(z0, z1) { const nz = Math.round((z1 - z0) / CZ); const g = new THREE.PlaneGeometry(WXW, z1 - z0, NWX, nz); g.rotateX(-Math.PI / 2); g.translate(0, 0, (z0 + z1) / 2); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); g.userData.base = g.attributes.position.array.slice(); return g; }
  const waterM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.86, side: THREE.DoubleSide, depthWrite: false });
  const wBack = new THREE.Mesh(waterGrid(ZC - 36, ZC), waterM); wBack.renderOrder = 4; wBack.frustumCulled = false; scene.add(wBack);
  const farSea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 1400, 60, 30), new THREE.MeshStandardMaterial({ color: 0x18a8c0, roughness: 0.2 })); farSea.rotation.x = -Math.PI / 2; farSea.position.set(0, -0.05, -700 + ZC - 35.5); scene.add(farSea);
  const cSurf = new THREE.Color(0x36d8d8), cDeep = new THREE.Color(0x1aa0c8), foam = new THREE.Color(0xf4ffff);
  function updWater(mesh, ox, t) { const g = mesh.geometry, p = g.attributes.position, c = g.attributes.color, B = g.userData.base; const col = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = B[i * 3] + ox, z = B[i * 3 + 2]; const y = waveH(x, z, t); p.setXYZ(i, x, y, z); col.copy(cSurf).lerp(cDeep, clamp(-z / 30)); const crest = clamp((y - 0.07) / 0.08); col.lerp(foam, crest * 0.5); c.setXYZ(i, col.r, col.g, col.b); }
    p.needsUpdate = true; c.needsUpdate = true; g.computeVertexNormals(); }
  const NCR = 10; const curtG = new THREE.BufferGeometry(); { const pos = new Float32Array((NWX + 1) * (NCR + 1) * 3), col = new Float32Array((NWX + 1) * (NCR + 1) * 3), idx = [];
    for (let i = 0; i < NWX; i++) for (let j = 0; j < NCR; j++) { const a = i * (NCR + 1) + j, b = a + NCR + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    curtG.setAttribute('position', new THREE.BufferAttribute(pos, 3)); curtG.setAttribute('color', new THREE.BufferAttribute(col, 3)); curtG.setIndex(idx); }
  const curtM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.44, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const curt = new THREE.Mesh(curtG, curtM); curt.renderOrder = 5; curt.frustumCulled = false; scene.add(curt);
  const lineG = new THREE.BufferGeometry(); { const idx = []; for (let i = 0; i < NWX; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } lineG.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NWX + 1) * 2 * 3), 3)); lineG.setIndex(idx); }
  const surfLine = new THREE.Mesh(lineG, new THREE.MeshBasicMaterial({ color: 0xeaffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); surfLine.renderOrder = 6; surfLine.frustumCulled = false; scene.add(surfLine);
  const cTop = new THREE.Color(0x7af4f0), cBot = new THREE.Color(0x08427a);
  function updCurtain(ox, t) { const p = curtG.attributes.position, c = curtG.attributes.color, lp = lineG.attributes.position; const col = new THREE.Color();
    for (let i = 0; i <= NWX; i++) { const x = (i - NWX / 2) * CX + ox; const d = terrain(x, ZC); const top = waveH(x, ZC, t);
      for (let j = 0; j <= NCR; j++) { const u = j / NCR; const y = lerp(top, d, u); const k = i * (NCR + 1) + j; p.setXYZ(k, x, y, ZC + 0.002); col.copy(cTop).lerp(cBot, clamp((top - y) / 12)); c.setXYZ(k, col.r, col.g, col.b); }
      lp.setXYZ(i * 2, x, top + 0.02, ZC + 0.004); lp.setXYZ(i * 2 + 1, x, top - 0.05, ZC + 0.004); }
    p.needsUpdate = true; c.needsUpdate = true; lp.needsUpdate = true; curtG.computeBoundingSphere(); }
  { const g = new THREE.PlaneGeometry(600, 24, 1, 8); const cols = []; const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const c = new THREE.Color(0x2ab0d0).lerp(new THREE.Color(0x08386a), clamp((12 - y) / 24)); cols.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.translate(0, -12.2, 0);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); m.position.z = -20; scene.add(m); }
  const rayT = canvasTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(w * 0.2, 0, w * 0.6, h); });
  const rays = []; for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8 + hash(i) * 0.9, 7), new THREE.MeshBasicMaterial({ map: rayT, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.geometry.translate(0, -3.5, 0); m.rotation.z = 0.3; m.renderOrder = 2; scene.add(m); rays.push(m); }

  // ---------- ship ----------
  const SHIPROOT = new THREE.Group(); scene.add(SHIPROOT); const SHIP = makeShip(); SHIP.position.x = -PX; SHIPROOT.add(SHIP); const U = SHIP.userData;
  // hero's sunbed faces the camera; the other sunbeds stay along the deck
  U.sunbeds[2].position.set(3.6, D2, -1.45); U.sunbeds[2].rotation.y = -Math.PI / 2;
  U.sunbeds[0].position.set(10.6, D2, -1.0); U.sunbeds[1].position.set(10.6, D2, -2.4);
  const drinkTable = new THREE.Group(); cyl(drinkTable, 0.25, 0.25, 0.04, sm(0xffffff), 0, 0.5, 0, 16); cyl(drinkTable, 0.03, 0.03, 0.5, sm(0xffffff), 0, 0.25, 0, 6); drinkTable.position.set(4.55, D2, -1.2); SHIP.add(drinkTable);

  // ---------- people ----------
  const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
  const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
  // hero: tourist in a hawaiian shirt and shorts
  const shirtTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#2ab8c8'; g.fillRect(0, 0, w, h); const r = rng(5);
    for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, s = 14 + r() * 16; g.fillStyle = ['#ffd21f', '#ff5a7a', '#ffffff', '#ff8a2a'][i % 4]; for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; g.beginPath(); g.ellipse(x + Math.cos(a) * s * 0.7, y + Math.sin(a) * s * 0.7, s * 0.55, s * 0.32, a, 0, 7); g.fill(); } g.fillStyle = '#ffb21f'; g.beginPath(); g.arc(x, y, s * 0.3, 0, 7); g.fill(); }
    for (let i = 0; i < 22; i++) { const x = r() * w, y = r() * h; g.fillStyle = '#1f8a4a'; g.beginPath(); g.ellipse(x, y, 26, 9, r() * 3, 0, 7); g.fill(); } }, [1, 1]);
  const hero = new Char3D({ smooth: true, coat: '#ffffff', pants: '#f2b02a', shoes: '#3a7ae8', sole: '#ffffff', coatLen: 0, hair: '#5a3018', skin: '#f2c49b', cuff: '#ffffff', stubble: true });
  hero.M.coat.map = shirtTex; scene.add(hero.group); hero.group.scale.setScalar(0.8);
  for (const kn of hero.knees) kn.children.forEach((o) => { if (o.isMesh) o.material = hero.M.skin; });
  for (const th of hero.legs) { const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.12, 0.08, 16), hero.M.pants); cuff.position.y = -0.4; th.add(cuff); }
  // forearms bare (short sleeves)
  for (const el of hero.elbows) el.children.forEach((o) => { if (o.isMesh && o.geometry.type !== 'SphereGeometry') o.material = hero.M.skin; });
  const sunglasses = new THREE.Group(); { const gm = sm(0x111111, { roughness: 0.2 }); for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 16), gm); l.rotation.x = Math.PI / 2; l.position.set(s * 0.12, 0.31, 0.29); l.scale.set(1.1, 1, 0.8); sunglasses.add(l); } box(sunglasses, 0.1, 0.02, 0.02, gm, 0, 0.33, 0.3); hero.head.add(sunglasses); }
  const vest = makeVest(); hero.spine.add(vest);
  // Rose: red hair with a bun, pale pink dress, blue heart pendant
  const rose = new Char3D({ smooth: true, coat: '#f6cfc4', pants: '#f2bfb2', shoes: '#e88a8a', sole: '#c86a6a', coatLen: 0, hair: '#c8401e', skin: '#f8dcc8', cuff: '#f6cfc4' });
  scene.add(rose.group); rose.group.scale.setScalar(0.76);
  { rose.hair.visible = false; const hm = makeSmoothHair('#c8401e', { front: 0.27, side: 0.56, back: 0.72 }); rose.head.add(hm);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), hm.material); bun.position.set(0, 0.58, -0.2); bun.scale.set(1.15, 0.9, 1); rose.head.add(bun);
    for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), hm.material); c.position.set(s * 0.3, 0.22 - k * 0.1, 0.06 - k * 0.02); rose.head.add(c); } }
    const pep = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.38, 0.3, 24, 1, true), sm(0xf6cfc4, { side: THREE.DoubleSide })); pep.position.y = -0.12; pep.scale.z = 0.8; rose.hips.add(pep);
    const pend = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ color: 0x2a6aff, roughness: 0.1, metalness: 0.3, emissive: 0x1a3aaa, emissiveIntensity: 0.4 })); pend.position.set(0, 0.55, 0.18); pend.scale.set(1, 1.2, 0.6); rose.spine.add(pend);
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.008, 6, 24, Math.PI), metal(0xe8e8e8)); chain.position.set(0, 0.64, 0.05); chain.rotation.set(Math.PI / 2 + 0.6, 0, Math.PI); rose.spine.add(chain); }
  // passengers
  const PCOL = [['#e84a5a', '#2a3a5a', '#3a2416'], ['#7ad0ff', '#f4f0e8', '#d8b060'], ['#9a5ac8', '#3a3a44', '#1a1410'], ['#ffd21f', '#2a5a3a', '#6a3a1e'], ['#ff8ac8', '#5a4a8a', '#a8743e']];
  const pax = PCOL.map(([coat, pants, hair], i) => { const ch = new Char3D({ smooth: true, coat, pants, hair, skin: ['#f2c49b', '#e0a878', '#f8d8c0', '#c88a5a', '#f2c8a8'][i], shoes: '#3a2416', sole: '#1a120c', coatLen: 0, skirt: i === 4 ? '#5a4a8a' : null, mustache: i === 2 ? '#1a1410' : null }); ch.group.scale.setScalar(0.74); scene.add(ch.group); return ch; });
  const people = [hero, rose, ...pax];
  { const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh) return; const mats = Array.isArray(o.material) ? o.material : [o.material]; for (const m of mats) { if (done.has(m) || m.transparent || !m.isMeshStandardMaterial) continue; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; } });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const roseSkin = rose.M.skin.color.clone();

  // ---------- props ----------
  const cocktail = makeCocktail(); scene.add(cocktail); cocktail.scale.setScalar(1.25);
  const door = makeDoor(2.5, 1.2); scene.add(door);
  const crate = makeCrate(0.9); scene.add(crate);
  const barrel = makeBarrel(); scene.add(barrel); const chair = makeDeckChair(); scene.add(chair);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.1, 12, 32), sm(0xff4a2a)); scene.add(ring2);
  const gull = makeSeagull(); scene.add(gull);
  const heli = makeHelicopter(); scene.add(heli); heli.scale.setScalar(0.9);
  const sign = new THREE.Group(); { const st = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8302a'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#e8302a'; g.font = '800 54px sans-serif'; g.textAlign = 'center'; g.fillText('ЗАНЯТО', w / 2, 84); });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.35), new THREE.MeshStandardMaterial({ map: st, side: THREE.DoubleSide })); p.position.y = 0.3; sign.add(p); cyl(sign, 0.015, 0.015, 0.4, sm(0x8a5a30), 0, 0.0, -0.01, 6); }

  // ---------- particles ----------
  const dropM = new THREE.MeshStandardMaterial({ color: 0xe8ffff, roughness: 0.1, transparent: true, opacity: 0.9 });
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), dropM, 700); drops.frustumCulled = false; drops.renderOrder = 7; scene.add(drops);
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false });
  const rings = []; for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 6, 40), ringM.clone()); r.rotation.x = Math.PI / 2; r.renderOrder = 7; scene.add(r); rings.push(r); }
  const bubM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false });
  const bubs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), bubM, 260); bubs.frustumCulled = false; bubs.renderOrder = 3; scene.add(bubs);
  const jetM = new THREE.MeshStandardMaterial({ color: 0xbff4ff, roughness: 0.1, transparent: true, opacity: 0.75 });
  const jet = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), jetM, 260); jet.frustumCulled = false; jet.renderOrder = 7; scene.add(jet);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam)); const cp = new ShaderPass(ClampShader); cp.uniforms.px.value.set(1 / W, 1 / Hh); composer.addPass(cp);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), STYLE1_BLOOM, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  composer.addPass(makeSoftHighlights());
  const hud = new ShipHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const place = (ch, parent, x, y, z, ry, rx = 0, rz = 0, order = 'XYZ') => { if (ch.group.parent !== parent) parent.add(ch.group); ch.group.position.set(x, y, z); ch.group.rotation.set(rx, ry, rz, order); };
  const SIT = { legR: [1.45, 0.12], legL: [1.45, 0.16], kneeR: 1.45, kneeL: 1.45, hipY: -0.5 };
  const SITF = { legR: [1.5, 0.12], legL: [1.5, 0.16], kneeR: 0.2, kneeL: 0.2, hipY: -0.83, spine: [-0.1, 0, 0] };
  const SWIM = (ts, k = 1) => { const s = Math.sin(ts * 7); return { armR: [1.4 + s * 0.4 * k, 0.6, 0], armL: [1.4 - s * 0.4 * k, 0.6, 0], elbowR: 0.6, elbowL: 0.6, legR: [0.3 + s * 0.3, 0.1], legL: [0.3 - s * 0.3, 0.1], kneeR: 0.4, kneeL: 0.4, head: [-0.15, 0, 0] }; };
  const LOTUS = { legR: [1.5, 0.75], legL: [1.5, 0.75], kneeR: 2.5, kneeL: 2.5, hipY: -0.86, armR: [0.5, 0.55, 0], armL: [0.5, 0.55, 0], elbowR: 0.6, elbowL: 0.6, spine: [0, 0, 0] };
  const water = (x, z, t) => waveH(x, z, t);
  // splash events: [t, x, z, size] (world)
  const SPL = [[T.SPLASH, SPLX, SPZ, 1.6], [28.55, CR.x, CR.z, 0.9], [T.RSPLASH, DOOR.x - 2.9, DOOR.z + 0.2, 1.3], [32.2, DOOR.x + 1.2, DOOR.z + 0.6, 0.6]];

  // hero state machine
  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; sunglasses.visible = false; vest.visible = ts > T.VEST - 0.05; hero.group.scale.setScalar(0.8);
    let hold = null; // cocktail in hand
    if (ts < T.IMPACT) { // hook: lounging, sipping
      place(hero, SHIP, 3.6, D2 + 0.16, -0.86, 0, -0.12); sunglasses.visible = true; const sip = smooth(seg(ts, 0.05, 0.35)) * (1 - smooth(seg(ts, 0.45, 0.6)));
      p = { ...SIT, spine: [-0.05, 0, 0], legR: [1.45, 0.12], legL: [1.25, 0.2], kneeR: 1.4, kneeL: 1.0, armL: [0.2, 1.0, 0], elbowL: 2.2, armR: [lerp(0.9, 1.6, sip), 0.25, 0], elbowR: lerp(1.6, 2.35, sip), head: [lerp(0.0, -0.18, sip), 0, 0.08] }; f = { eyes: 'happy', mouth: sip > 0.5 ? 'blow' : 'smile' }; hold = 'hand';
    } else if (ts < T.PANIC) { // jolt: thrown up from the sunbed, falls onto the deck
      const u = seg(ts, T.IMPACT, 1.2); const up = Math.sin(Math.min(1, u) * Math.PI) * 0.9; sunglasses.visible = ts < 0.75;
      if (ts < 1.2) { place(hero, SHIP, 3.6, D2 + 0.16 + up, lerp(-0.86, -0.4, u), 0, lerp(-0.12, 0.3, u)); p = { ...SITF, legR: [1.9, 0.3], legL: [1.6, 0.4], armR: [2.8, 0.7, 0], armL: [2.8, 0.7, 0], elbowR: 0.3, elbowL: 0.3, hipY: -0.6 }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
      else { place(hero, SHIP, 3.6, D2, -0.5, 0.2); p = { ...SITF, armR: [0.3, 0.9, 0], armL: [0.3, 0.9, 0], spine: [0.15, 0, 0] }; f = { eyes: 'dizzy', mouth: 'wavy' }; }
    } else if (ts < 6.4) { // panic → calm
      if (ts < T.CALM) { const a = (ts - T.PANIC) * 5.5; const x = 5.0 + Math.cos(a) * 0.45, z = -0.38 + Math.sin(a) * 0.24; place(hero, SHIP, x, D2 + Math.abs(Math.sin(ts * 14)) * 0.08, z, Math.atan2(-0.45 * Math.sin(a), 0.24 * Math.cos(a))); const w = walkPose(ts * 16, 0.6, 1); const sh = Math.sin(ts * 22);
        p = { ...w, armR: [2.8, 0.5 + sh * 0.3, 0], armL: [2.8, 0.5 - sh * 0.3, 0], elbowR: 0.3, elbowL: 0.3, head: [-0.2, 0, sh * 0.1] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; }
      else { const k = smooth(seg(ts, T.CALM, 3.6)); place(hero, SHIP, 5.0, D2 + lerp(0.3, 0.0, k), -0.45, 0); p = k < 1 ? { ...LOTUS, hipY: lerp(0, -0.86, k), legR: [1.5 * k, 0.75 * k], legL: [1.5 * k, 0.75 * k], kneeR: 2.5 * k, kneeL: 2.5 * k } : { ...LOTUS }; f = { eyes: 'closed', mouth: 'smile', brow: null };
        if (ts < 3.5) f = { eyes: 'squeeze', mouth: 'blow', brow: null }; p.spine = [0, 0, Math.sin(ts * 1.5) * 0.03]; }
    } else if (ts < 9.42) { // step 1: lower deck (water) → stairs → top deck
      const [x, y, i] = pathAt(CLIMB, ts); const run = ts > T.UP; place(hero, SHIP, x, y, -1.45, run ? -Math.PI / 2 : 0.3);
      if (!run) { p = { armR: [0.4, 0.5, 0], armL: [0.4, 0.5, 0], elbowR: 1.2, elbowL: 1.2, head: [0.35, 0.2, 0], spine: [0.15, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'worried' }; if (ts > 6.85) { p.head = [-0.2, -0.6, 0]; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; } }
      else { const stairs = i === 1 || i === 3; const w = walkPose(ts * (stairs ? 15 : 17), stairs ? 0.75 : 0.65, 1); p = { ...w, kneeR: w.kneeR + (stairs ? 0.4 : 0), kneeL: w.kneeL + (stairs ? 0.4 : 0) }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    } else if (ts < T.STEP2) { place(hero, SHIP, -3.75, D2 + Math.abs(Math.sin(ts * 7)) * 0.1 * (ts < 10.3 ? 1 : 0), -1.2, lerp(-Math.PI / 2, 0, smooth(seg(ts, 9.42, 9.7)))); p = { armR: [2.8, 0.4, 0], armL: [2.8, 0.4, 0], elbowR: 0.25, elbowL: 0.25 }; f = { eyes: 'happy', mouth: 'grin' };
      if (ts > 10.35) { p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], spine: [0.25, 0, 0], head: [-0.1, 0, 0] }; f = { eyes: 'half', mouth: 'open', brow: 'worried' }; }
    } else if (ts < T.BOAT) { // step 2: the vest box
      const u = smooth(seg(ts, T.STEP2, 11.3)); const x = lerp(-3.75, -4.6, u), z = lerp(-1.2, -1.1, u);
      if (ts < 11.3) { place(hero, SHIP, x, D2, z, u < 0.5 ? lerp(0, -Math.PI / 2, smooth(u * 2)) : lerp(-Math.PI / 2, -Math.PI, smooth(u * 2 - 1))); p = walkPose(ts * 12, 0.4 * (1 - u)); f = { eyes: 'open', mouth: 'smile', brow: null }; }
      else if (ts < T.VEST - 0.05) { place(hero, SHIP, -4.6, D2, -1.1, -Math.PI); const s = Math.sin(ts * 14); p = { armR: [1.3 + s * 0.2, 0.15, 0], armL: [1.3 - s * 0.2, 0.15, 0], elbowR: 0.6, elbowL: 0.6, spine: [0.5, 0, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
      else { const k = smooth(seg(ts, T.VEST, 12.5)); place(hero, SHIP, -4.6, D2, -1.1, lerp(-Math.PI, 0, k)); p = { armR: [0.6, 0.5, 0], elbowR: 1.9, armL: [0.6, 0.5, 0], elbowL: 1.9, spine: [-0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' };
        const pop = easeOutBack(seg(ts, T.VEST - 0.05, T.VEST + 0.2), 2.5); vest.scale.setScalar(Math.max(0.01, pop)); } }
    else if (ts < 14.3) { const u = seg(ts, 12.78, 14.3); const x = lerp(-4.6, HB, u), z = lerp(-1.1, -0.35, u); place(hero, SHIP, x, D2, z, Math.atan2(HB + 4.6, 0.75)); p = walkPose(ts * 17, 0.65, 1); f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    else if (ts < 17.6) { place(hero, SHIP, HB, D2, -0.35, -1.1);
      if (ts < T.TAKEN) { p = { armR: [1.9, 0.1, 0], armL: [1.6, 0.3, 0], elbowR: 0.2, elbowL: 0.3, spine: [0.2, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
      else if (ts < 16.5) { const k = smooth(seg(ts, T.TAKEN, 15.4)); hero.group.position.x += k * 0.4; hero.group.rotation.y = lerp(-1.1, -0.4, k); p = { armR: [0.6, 0.3, 0], armL: [0.6, 0.3, 0], elbowR: 0.6, elbowL: 0.6, spine: [-0.15, 0, 0] }; f = { eyes: 'wide', mouth: 'frown', brow: 'worried' }; }
      else { hero.group.position.x += 0.4; hero.group.rotation.y = lerp(-0.4, 0.1, smooth(seg(ts, 16.5, 17.0))); const look = Math.sin((ts - 16.6) * 5); p = { armR: [0.5, 1.0, 0], armL: [0.5, 1.0, 0], elbowR: 0.9, elbowL: 0.9, head: [0, look * 0.5, 0] }; f = { eyes: 'open', mouth: 'flat', brow: 'up' }; } }
    else if (ts < T.JUMP) { // slid down to the stern: lies on the tilted top deck on his side, hands on the stern rail (ship-local)
      const kick = Math.sin(ts * 6); place(hero, SHIP, JUMP_LOCAL.x + 0.45, D2 + 0.24, -1.0, 0, 0, Math.PI / 2);
      p = { armR: [3.0, 0.1, 0], armL: [3.0, -0.05, 0], elbowR: 0.15, elbowL: 0.15, legR: [0.4 + kick * 0.35, 0.05], legL: [0.15 - kick * 0.35, 0.05], kneeR: 0.6, kneeL: 0.4, head: [0.2, -0.35, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' };
      if (ts > 19.1) { const c = smooth(seg(ts, 19.1, T.JUMP)); hero.group.position.y += c * 0.1; p.legR = [lerp(p.legR[0], 1.6, c), 0.05]; p.legL = [lerp(p.legL[0], 1.6, c), 0.05]; p.kneeR = lerp(0.6, 2.0, c); p.kneeL = lerp(0.4, 2.0, c); f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
    } else if (ts < T.SPLASH + 0.1) { // the jump: a high arc away from the stern, well clear of the hull
      const u = seg(ts, T.JUMP, T.SPLASH); const q = jumpAt(u);
      place(hero, scene, q.x, q.y, q.z, 0.3, 0, lerp(0.9, -0.3, u)); p = { armR: [2.9, 0.3, 0], armL: [2.9, 0.3, 0], elbowR: 0.1, elbowL: 0.1, legR: [lerp(1.4, 0.1, Math.min(1, u * 2.5)), 0.05], legL: [lerp(1.4, 0.1, Math.min(1, u * 2.5)), 0.05], kneeR: lerp(1.6, 0, Math.min(1, u * 2.5)), kneeL: lerp(1.6, 0, Math.min(1, u * 2.5)) }; f = { eyes: 'squeeze', mouth: 'grin', brow: null }; if (u < 0.3) f = { eyes: 'wide', mouth: 'o', brow: 'up' };
    } else if (ts < T.WEIGHT) { // under → surface (vest) → swim to the crate
      const up = easeOutBack(seg(ts, T.SPLASH + 0.15, 21.2), 1.4); const sw = seg(ts, 23.2, 24.9); const x = lerp(SPLX, CR.x + 0.95, smooth(sw)), z = lerp(SPZ, CR.z + 0.2, smooth(sw));
      place(hero, scene, x, water(x, z, t) - lerp(2.2, 1.12, up) + Math.sin(ts * 3) * 0.03, z, sw > 0 && sw < 1 ? -Math.PI / 2 + 0.2 : 0.25); p = sw > 0 && sw < 1 ? SWIM(ts * 1.2) : { ...SWIM(ts * 0.6, 0.5) }; f = up < 0.6 ? { eyes: 'squeeze', mouth: 'blow', brow: 'worried' } : { eyes: 'open', mouth: 'smile', brow: null };
      if (ts > 21.1 && ts < 21.6) f = { eyes: 'squeeze', mouth: 'blow', brow: null };
    } else if (ts < 29.0) { // on the crate; the seagull; sinks
      const cy = crateY(t, ts); const top = cy + 0.45; const cl = smooth(seg(ts, T.WEIGHT, 25.8));
      if (cl < 1) { place(hero, crate, lerp(0.95, 0.05, cl), lerp(water(CR.x + 1, CR.z, t) - 1.1 - cy, 0.1, cl), 0.15, lerp(-Math.PI / 2 + 0.2, 0, cl) - 0.25); p = { armR: [2.2, 0.2, 0], armL: [2.2, 0.2, 0], elbowR: 0.8, elbowL: 0.8, legR: [1.2 * cl, 0.1], legL: [0.6, 0.1], kneeR: 1.5, kneeL: 1.0, spine: [0.5 * (1 - cl), 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      else { place(hero, crate, 0.05, 0.1, 0.15, -0.25); p = { ...SIT, armR: [0.4, 0.6, 0], armL: [0.4, 0.6, 0], elbowR: 0.4, elbowL: 0.4 }; f = { eyes: 'happy', mouth: 'grin' };
        if (ts > 26.4 && ts < 27.3) { p.armR = [2.7, 0.3, 0]; p.elbowR = 0.3; p.armL = [2.7, 0.3, 0]; p.elbowL = 0.3; }
        if (ts > 27.6) { p.head = [-0.35, 0, 0]; f = { eyes: 'open', mouth: 'o', brow: 'up' }; }
        if (ts > 28.2) { f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; p.armR = [2.6, 0.6, 0]; p.armL = [2.6, 0.6, 0]; }
        if (ts > 28.75) { const u = seg(ts, 28.75, 29.0); hero.group.position.y = lerp(0.1, water(CR.x, CR.z, t) - 1.9 - cy, u); f = { eyes: 'squeeze', mouth: 'blow', brow: 'worried' }; } }
    } else if (ts < 31.05) { // surface, spit, swim to the door
      const up = easeOutBack(seg(ts, 29.0, 29.45), 1.4); const sw = smooth(seg(ts, 29.5, 31.0)); const x = lerp(CR.x + 0.05, DOOR.x + 1.75, sw), z = lerp(CR.z + 0.15, DOOR.z + 0.35, sw);
      place(hero, scene, x, water(x, z, t) - lerp(1.9, 1.12, up), z, sw > 0 && sw < 1 ? -Math.PI / 2 + 0.25 : 0.2); p = sw > 0 && sw < 1 ? SWIM(ts * 1.2) : SWIM(ts * 0.6, 0.5); f = ts < 29.5 ? { eyes: 'half', mouth: 'blow', brow: 'worried' } : { eyes: 'open', mouth: 'smile', brow: null };
    } else if (ts < T.MOVE - 0.1) { // polite request at the door edge
      const x = DOOR.x + 1.75, z = DOOR.z + 0.35; place(hero, scene, x, water(x, z, t) - 1.02, z, -0.6); const bow = Math.sin(smooth(seg(ts, 31.3, 31.7)) * Math.PI);
      p = { armR: [1.5, 0.2, 0], armL: [1.4, 0.35, 0], elbowR: 0.9, elbowL: 1.0, spine: [0.15 + bow * 0.35, 0, 0], head: [bow * 0.3, 0, 0.12], legR: [0.3, 0.1], legL: [0.2, 0.1] }; f = { eyes: 'happy', mouth: 'smile', brow: null }; if (ts > 31.75) f = { eyes: 'open', mouth: 'open', brow: 'up' };
    } else if (ts < 33.0) { // climbs on and throws her
      const k = smooth(seg(ts, T.MOVE - 0.1, 32.45)); const x = lerp(DOOR.x + 1.75, DOOR.x + 0.55, k), z = lerp(DOOR.z + 0.35, DOOR.z + 0.05, k); const top = doorTop(t);
      place(hero, door, x - DOOR.x, lerp(water(x, z, t) - 1.02 - top + 0.06, -0.26, k), z - DOOR.z, lerp(-0.6, -Math.PI / 2 + 0.2, k) - 0.05);
      p = { ...SIT, legR: [1.2, 0.1], legL: [1.6, 0.15], kneeR: 1.8, kneeL: 2.0, hipY: -0.55, armR: [1.6, 0.2, 0], armL: [1.6, 0.2, 0], elbowR: 0.9, elbowL: 0.9, spine: [0.3, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' };
      if (ts > 32.45) { const u = seg(ts, 32.45, 32.7); p.armR = [lerp(1.6, 2.2, u), 0.2, 0]; p.armL = [lerp(1.6, 2.2, u), 0.2, 0]; p.elbowR = lerp(1.2, 0.1, u); p.elbowL = lerp(1.2, 0.1, u); p.spine = [lerp(0.2, 0.55, u), 0, 0]; f = { eyes: 'happy', mouth: 'grin', brow: null }; }
    } else { // relaxing on the door like on a sunbed
      const top = doorTop(t); const k = smooth(seg(ts, 32.98, 33.15)); sunglasses.visible = ts > 33.4;
      place(hero, door, -0.85, lerp(-0.26, LIE_Y, k), 0.05, lerp(-Math.PI / 2 + 0.15, -Math.PI / 2 - 0.05, k), lerp(0, -Math.PI / 2 + 0.12, k), 0, 'YXZ');
      p = { armL: [2.9, 0.45, 0], elbowL: 2.3, armR: [2.9, 0.45, 0], elbowR: 2.3, legR: [0.05, -0.12], legL: [0.12, 0.05], head: [-0.3, 0, 0], kneeR: 0.15 }; f = { eyes: 'happy', mouth: 'smile' };
      if (ts > 34.0) { p.armR = [0.9, 0.35, 0]; p.elbowR = 1.6; hold = 'hand'; }
      if (ts > 37.4) { p.armR = [2.2, 0.35, 0]; p.elbowR = 0.5; f = { eyes: 'happy', mouth: 'grin' }; }
    }
    hero.pose(p); hero.setFace(f);
    return hold;
  }
  // crate float height (world y of the crate centre)
  function crateY(t, ts) { const w = water(CR.x, CR.z, t); let y = w - 0.12; if (ts > 25.4) y = lerp(w - 0.12, w - 0.38, smooth(seg(ts, 25.4, 26.3))) + wobble(ts, 25.4, 2.5, 3) * 0.06; if (ts > T.EXTRA + 0.1) y -= 0.12 * smooth(seg(ts, T.EXTRA + 0.1, 28.2)); if (ts > 28.4) y -= easeIn(seg(ts, 28.4, 29.2)) * 2.2; return y; }
  function doorTop(t) { return water(DOOR.x, DOOR.z, t) + 0.05 + (stateT(t) > 33.0 ? -0.04 : 0); }

  function roseUpdate(t, ts) {
    rose.group.visible = ts > 29.2; if (!rose.group.visible) return; let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; rose.M.skin.color.copy(roseSkin); rose.group.rotation.order = 'XYZ';
    const top = doorTop(t);
    if (ts < T.MOVE + 0.12) { place(rose, door, -0.35, ROSE_Y, -0.05, 0.5); p = { ...SITF, legR: [1.62, 0.1], legL: [1.6, 0.2], kneeR: 0.04, kneeL: 0.1, armR: [0.3, 0.5, 0], armL: [0.3, 0.6, 0], elbowR: 0.5, elbowL: 0.4, head: [0.05, 0.3, 0.15], spine: [0.05, 0, 0] }; f = { eyes: 'happy', mouth: 'smile' };
      if (ts > 30.9) { p.head = [0.05, 0.6, 0.1]; f = { eyes: 'open', mouth: 'smile', brow: 'up' }; } if (ts > 31.9) { f = { eyes: 'happy', mouth: 'smile', brow: null }; p.head = [0.2, 0.6, 0]; } }
    else if (ts < T.RSPLASH + 0.05) { const u = seg(ts, T.MOVE + 0.12, T.RSPLASH); const x = lerp(DOOR.x - 0.35, DOOR.x - 2.9, u), y = lerp(top - 0.2, -0.9, u) + Math.sin(u * Math.PI) * 1.5, z = lerp(DOOR.z - 0.05, DOOR.z + 0.2, u);
      place(rose, scene, x, y, z, 0.6, 0, u * 2.4); p = { armR: [2.8, 0.8, 0], armL: [2.6, 0.9, 0], elbowR: 0.3, elbowL: 0.3, legR: [0.9, 0.3], legL: [0.4, 0.3], kneeR: 0.6 }; f = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
    else { // swims beside the door, angry
      const up = easeOutBack(seg(ts, T.RSPLASH + 0.25, 33.6), 1.4); const sw = smooth(seg(ts, 33.7, 34.8)); const x = lerp(DOOR.x - 2.9, DOOR.x - 1.95, sw) + Math.sin(ts * 1.3) * 0.08, z = lerp(DOOR.z + 0.2, DOOR.z + 0.75, sw);
      place(rose, scene, x, water(x, z, t) - lerp(2.0, 1.02, up), z, lerp(0.3, 0.75, sw)); const s = Math.sin(ts * 9); p = { armR: [1.5 + s * 0.5, 0.7, 0], armL: [1.5 - s * 0.5, 0.7, 0], elbowR: 0.5, elbowL: 0.5, legR: [0.4 + s * 0.3, 0.1], legL: [0.4 - s * 0.3, 0.1], kneeR: 0.4, kneeL: 0.4, head: [-0.05, 0.2, Math.sin(ts * 4) * 0.08] };
      f = up < 0.7 ? { eyes: 'squeeze', mouth: 'blow', brow: 'angry' } : { eyes: 'half', mouth: 'frown', brow: 'angry' }; const red = smooth(seg(ts, 33.6, 34.2)); rose.M.skin.color.copy(roseSkin).lerp(new THREE.Color(0xf07a6a), red * 0.6);
      if (ts > 36.0 && ts < 36.8) f = { eyes: 'squeeze', mouth: 'scream', brow: 'angry' }; }
    rose.pose(p); rose.setFace(f);
  }

  function paxUpdate(t, ts) {
    const bp = U.boat; // passengers sit in the lifeboat (local frame of the boat)
    pax.forEach((ch, i) => { ch.group.visible = false; let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null };
      if (ts < T.PANIC) { if (i > 1) return; const sb = U.sunbeds[i]; ch.group.visible = true; place(ch, SHIP, sb.position.x + 0.1, D2 + 0.2, sb.position.z, Math.PI / 2, 0, 0); ch.group.rotation.set(0, Math.PI / 2, 0); p = { ...SITF, spine: [-0.45, 0, 0], armR: [0.2, 0.4, 0], armL: [0.2, 0.4, 0] }; f = { eyes: 'closed', mouth: 'smile' };
        if (ts > T.IMPACT) { p.spine = [0.1, 0, 0]; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; } }
      else if (ts < 6.4) { ch.group.visible = true; const a = ts * (3.5 + i * 0.5) + i * 1.3; const cx = [7.7, 10.4, 6.4, 12.0, 2.6][i], cz = -0.36; const x = cx + Math.cos(a) * 0.5, z = cz + Math.sin(a) * 0.24; place(ch, SHIP, x, D2 + Math.abs(Math.sin(ts * 13 + i)) * 0.06, z, Math.atan2(-0.5 * Math.sin(a), 0.24 * Math.cos(a)));
        const w = walkPose(ts * 15 + i, 0.6, 1); const sh = Math.sin(ts * 20 + i); p = { ...w, armR: [2.7, 0.5 + sh * 0.3, 0], armL: [2.7, 0.5 - sh * 0.3, 0], elbowR: 0.3, elbowL: 0.3 }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; }
      else if (ts > 13.5 && ts < 17.6) { ch.group.visible = true; const bx = [-1.4, -0.7, 0, 0.7, 1.4][i]; place(ch, bp, bx, BOAT.bench - 0.3, BOAT.seatZ, (i % 2 ? 0.12 : -0.12)); p = { ...SIT, armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0] };
        f = { eyes: 'happy', mouth: 'grin' }; if (ts > T.TAKEN && ts < 16.4) { const sh = Math.sin(ts * 9 + i); p.head = [0, sh * 0.4, 0]; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; if (i === 2) { p.armR = [2.2, 0.2, 0]; p.elbowR = 0.3; } }
        if (ts > 16.4) { const wv = Math.sin(ts * 12 + i); p.armR = [2.8, 0.4 + wv * 0.3, 0]; p.elbowR = 0.3; f = { eyes: 'happy', mouth: 'grin' }; } }
      ch.pose(p); ch.setFace(f); });
    // «ЗАНЯТО» sign in the hand of passenger 2
    sign.visible = ts > T.TAKEN && ts < 16.4; if (sign.visible) { if (sign.parent !== pax[2].hands[0]) pax[2].hands[0].add(sign); sign.position.set(0, -0.12, 0.05); sign.rotation.set(Math.PI / 2 - 0.2, 0, 0); sign.scale.setScalar(2.4); }
  }

  return {
    render(t) {
      const ts = stateT(t); const [cpos, ctgt, fov] = camAt(t);
      // ---- ship ----
      const sp = shipPose(ts); SHIPROOT.position.set(PX, sp.y, 0); SHIPROOT.rotation.set(0, 0, sp.p); SHIPROOT.visible = sp.y > -34; SHIPROOT.updateMatrixWorld(true);
      U.flag.rotation.y = Math.sin(t * 4) * 0.2; U.poolWater.rotation.z = -sp.p * 0.8; U.poolWater.position.y = 0.42 + Math.sin(t * 5) * 0.01;
      U.vestBox.userData.lid.rotation.x = -1.6 * smooth(seg(ts, 11.35, 11.6));
      // lifeboat: full → lowered (16.4–17.6)
      { const k = easeIn(seg(ts, 16.4, 17.6)); U.boat.position.y = D2 + 1.15 - k * 4.5; U.boat.rotation.x = Math.sin(t * 2) * 0.03; U.boatRopes.forEach((r) => r.scale.set(1, 0.16 + k * 4.5, 1));
        const gone = ts > 17.66; U.boat.visible = !gone; U.boatRopes.forEach((r) => { r.visible = !gone; }); } // lowered boat has left: it does not ride the sinking ship
      // ---- water ----
      const ox = Math.round(cpos.x / CX) * CX; updWater(wBack, ox, t); updCurtain(ox, t);
      // ---- lights follow the action ----
      sun.target.position.set(ctgt.x, 0, ctgt.z); sun.position.set(ctgt.x - 9, 22, ctgt.z + 14);
      const inside = ts > 6.4 && ts < 9.6; inner.intensity = inside ? 18 : 0; if (inside) { const h = toWorld(ts, heroLocal(ts).x, heroLocal(ts).y + 0.8, 1.6); inner.position.copy(h); }
      const al = ts > T.IMPACT && ts < 17.6 && Math.sin(t * 9) > 0.2 ? 1 : 0; alarm.intensity = al * (ts < 6.4 ? 25 : 12); alarm.position.copy(toWorld(ts, ts < 6.4 ? 5 : -6, D2 + 2.8, 0.8));
      // ---- life ----
      weeds.forEach((w) => w.userData.sway(t));
      fishes.forEach((f, i) => { const cx = (ts < 19 ? 4 : SPLX - 3) + (hash(i * 5) - 0.5) * 18, cz = -1.2 - hash(i * 7) * 4; const a = t * (0.3 + hash(i * 3) * 0.3) + i; const x = cx + Math.cos(a) * 2.5, z = cz + Math.sin(a) * 0.8; f.position.set(x, lerp(-2.5, -10, hash(i * 11)), Math.min(z, ZC - 0.3)); f.rotation.y = -a - Math.PI / 2; f.userData.tail.rotation.y = Math.sin(t * 12 + i) * 0.4; });
      rays.forEach((m, i) => { const x = Math.round(cpos.x) - 5 + i * 1.3 + Math.sin(t * 0.4 + i) * 0.2; m.position.set(x, -0.05, -1.5 - hash(i) * 3); m.material.opacity = 0.14 + 0.07 * Math.sin(t * 1.3 + i * 2); });
      // ---- people ----
      const hold = heroUpdate(t, ts); roseUpdate(t, ts); paxUpdate(t, ts);
      // ---- cocktail: in hand → flies off at the impact → floats → back in hand at the end ----
      { cocktail.visible = true; SHIPROOT.updateMatrixWorld(true); hero.group.updateMatrixWorld(true);
        if (ts < T.IMPACT || (ts > 33.95 && hold)) { if (cocktail.parent !== hero.hands[0]) hero.hands[0].add(cocktail); cocktail.position.set(0, -0.13, 0.05); cocktail.rotation.set(-0.15, 0, 0); cocktail.scale.setScalar(1.25 / 1); }
        else if (ts < 1.6) { if (cocktail.parent !== SHIP) SHIP.add(cocktail); const u = ts - T.IMPACT; cocktail.position.set(3.4 - u * 1.6, D2 + 1.3 + u * 4 - 9 * u * u, -1.0 + u * 1.2); cocktail.rotation.set(u * 9, 0, u * 6); cocktail.scale.setScalar(1.25); if (cocktail.position.y < D2 + 0.05) cocktail.visible = false; }
        else if (ts > 33.0 && ts <= 33.95) { if (cocktail.parent !== scene) scene.add(cocktail); const u = smooth(seg(ts, 33.0, 33.95)); const x = lerp(DOOR.x + 2.6, DOOR.x - 0.2, u), z = lerp(DOOR.z + 0.9, DOOR.z + 0.4, u); cocktail.position.set(x, water(x, z, t) - 0.05 + u * 0.35, z); cocktail.rotation.set(Math.sin(t * 2) * 0.2, 0, Math.sin(t * 1.7) * 0.2); cocktail.scale.setScalar(1.0); }
        else cocktail.visible = false; }
      // ---- floating wood ----
      const showSea = ts > 19.4; for (const o of [door, crate, barrel, chair, ring2]) o.visible = showSea;
      if (showSea) { door.position.set(DOOR.x, doorTop(t) - 0.06, DOOR.z); door.rotation.set(Math.sin(t * 1.4) * 0.03 + (ts > 32.2 && ts < 33.2 ? wobble(ts, 32.2, 3, 3) * 0.08 : 0), 0.05, Math.cos(t * 1.1) * 0.03 + (ts > 32.6 && ts < 33.4 ? -wobble(ts, 32.6, 3, 4) * 0.1 : 0));
        crate.position.set(CR.x, crateY(t, ts), CR.z); crate.rotation.set(Math.sin(t * 1.3) * 0.05, 0.25, Math.cos(t * 1.6) * 0.05 + (ts > 28.4 ? seg(ts, 28.4, 29.2) * 0.4 : 0)); crate.visible = ts < 29.4;
        barrel.position.set(BAR.x, water(BAR.x, BAR.z, t) - 0.05, BAR.z); barrel.rotation.set(Math.PI / 2, 0, 0.3 + Math.sin(t) * 0.05);
        chair.position.set(CHAIR.x, water(CHAIR.x, CHAIR.z, t) + 0.0, CHAIR.z); chair.rotation.set(0.05, 0.6, Math.sin(t * 1.3) * 0.05);
        ring2.position.set(SPLX + 1.6, water(SPLX + 1.6, -2.6, t) + 0.02, -2.6); ring2.rotation.set(Math.PI / 2, 0, 0); }
      // ---- seagull: lands on the hero's head (27.3–27.6), flies off when the crate sinks ----
      { gull.visible = ts > 26.6 && ts < 30.2; if (gull.visible) { hero.group.updateMatrixWorld(true); hero.head.getWorldPosition(tmp); tmp.y += 0.62;
          if (ts < 27.55) { const u = seg(ts, 26.6, 27.55); const a = V3(CR.x - 6, 6.5, -4.0); gull.position.lerpVectors(a, tmp, smooth(u)); gull.position.y += Math.sin(u * Math.PI) * 0.6; gull.rotation.set(0, 0.0, -0.15); gull.userData.flap(Math.sin(t * 22) * 0.7); }
          else if (ts < 28.7) { gull.position.copy(tmp); gull.position.y += 0.02; gull.rotation.set(0, Math.sin(t * 2) * 0.4 - 0.4, 0); gull.userData.flap(ts < 27.8 ? Math.sin(t * 22) * 0.5 * (1 - seg(ts, 27.55, 27.8)) : 0.0); }
          else { const u = seg(ts, 28.7, 30.2); gull.position.set(CR.x + u * 5, 1.2 + u * 5, CR.z - u * 2); gull.rotation.set(0, 0.3, 0.2); gull.userData.flap(Math.sin(t * 24) * 0.8); } } }
      // ---- rescue helicopter ----
      { heli.visible = ts > 33.9; if (heli.visible) { const u = smooth(seg(ts, 33.9, 36.4)); const x = lerp(DOOR.x - 22, DOOR.x - 0.2, u), y = lerp(12, 5.6, u) + Math.sin(t * 1.6) * 0.15, z = lerp(-9, -4.2, u); heli.position.set(x, y, z); heli.rotation.set(0, 0, lerp(-0.18, 0.0, u) + Math.sin(t * 1.2) * 0.02);
          heli.userData.rot.rotation.y = t * 25; heli.userData.trot.rotation.z = t * 40; const lk = smooth(seg(ts, 36.3, 37.4)); heli.userData.lad.scale.set(1, Math.max(0.02, lk), 1); heli.userData.lad.rotation.z = Math.sin(t * 1.5) * 0.06; } }
      // ---- splashes / water jet into the hull / bubbles ----
      { let n = 0, ri = 0; const put = (x, y, z, s) => { if (n >= 700) return; m4.compose(V3(x, y, z), qq, V3(s, s, s)); drops.setMatrixAt(n++, m4); };
        for (const [t0, x, z, sz] of SPL) { const u = ts - t0; if (u < 0 || u > 1.1) continue; const N = Math.round(34 * sz);
          for (let i = 0; i < N; i++) { const a = hash(i * 3 + t0) * 6.283, spd = (0.6 + hash(i * 5 + t0)) * 1.4 * sz, vy = (2.2 + hash(i * 7 + t0) * 2.6) * Math.sqrt(sz); const y = vy * u - 4.9 * u * u; if (y < -0.1) continue; put(x + Math.cos(a) * spd * u, y, Math.min(z + Math.sin(a) * spd * u * 0.6, ZC + 1), (1 - u * 0.6) * (0.6 + hash(i) * 0.8) * sz); }
          if (ri < rings.length) { const r = rings[ri++]; r.visible = true; r.position.set(x, waveH(x, z, t) + 0.02, z); const s = 0.3 + easeOut(u / 1.1) * 1.6 * sz; r.scale.set(s, s, 1); r.material.opacity = 0.85 * (1 - u / 1.1); } }
        // Rose's angry splashing
        if (ts > 34.0) { rose.hands.forEach((hd, j) => { hd.getWorldPosition(tmp); const w = water(tmp.x, tmp.z, t); if (Math.abs(tmp.y - w) > 0.35) return; for (let i = 0; i < 10; i++) { const u = (t * 2.2 + hash(i + j * 10)) % 1; put(tmp.x + (hash(i * 3) - 0.5) * 0.5 * u, w + u * 0.8 - 2 * u * u, Math.min(tmp.z, ZC - 0.1), (1 - u) * 0.7); } }); }
        drops.count = n; drops.instanceMatrix.needsUpdate = true; for (let i = ri; i < rings.length; i++) rings[i].visible = false; }
      { let n = 0; const put = (x, y, z, s) => { if (n >= 260) return; m4.compose(V3(x, y, z), qq, V3(s, s, s)); jet.setMatrixAt(n++, m4); };
        if (ts > T.IMPACT + 0.05 && ts < 9.6) { const k = clamp((ts - T.IMPACT) / 0.3); for (let i = 0; i < 120; i++) { const u = (t * 1.6 + hash(i)) % 1; const lx = U.holePos.x - u * 3.2 * (0.7 + hash(i * 3) * 0.6), ly = U.holePos.y + u * 0.9 - 3.2 * u * u + (hash(i * 5) - 0.5) * 0.2, lz = U.holePos.z + u * 2.4 * (0.5 + hash(i * 7)); const v = toWorld(ts, lx, ly, Math.min(lz, -0.15)); put(v.x, v.y, v.z, (0.6 + hash(i * 9)) * k * (1 - u * 0.4)); } }
        jet.count = n; jet.instanceMatrix.needsUpdate = true; }
      { let n = 0; const put = (x, y, z, s) => { if (n >= 260) return; m4.compose(V3(x, y, z), qq, V3(s, s, s)); bubs.setMatrixAt(n++, m4); };
        if (ts > 19.5 && ts < 31) { const sx = RAILJ.x + 2.5; for (let i = 0; i < 120; i++) { const u = (ts * 0.6 + hash(i)) % 1; const x = sx + (hash(i * 3) - 0.5) * 6 * (ts > 24 ? 0.6 : 1), z = -0.4 - hash(i * 5) * 3.5; const y = lerp(-10, 0, u); if (y > waveH(x, z, t)) continue; put(x, y, Math.min(z, ZC - 0.1), 0.6 + hash(i * 7) * 1.6); } }
        for (const [a, b, who] of [[T.SPLASH, 21.4, hero], [28.7, 29.5, hero], [T.RSPLASH, 33.7, rose]]) if (ts > a && ts < b) { who.group.updateMatrixWorld(true); who.head.getWorldPosition(tmp); for (let i = 0; i < 30; i++) { const u = (ts * 1.2 + hash(i)) % 1; put(tmp.x + (hash(i) - 0.5) * 0.6, tmp.y - 0.7 + u * 1.0, Math.min(tmp.z, ZC - 0.1), 0.6 + hash(i * 3)); } }
        bubs.count = n; bubs.instanceMatrix.needsUpdate = true; }
      // ---- grade ----
      grade.uniforms.time.value = t; const eve = smooth(seg(ts, 33.5, 40)) * 0.6;
      grade.uniforms.tint.value.set(1 + eve * 0.06, 1, 1 - eve * 0.06); grade.uniforms.sat.value = 1.16;
      skyMat.uniforms.top.value.setHex(0x2f86e8).lerp(new THREE.Color(0x4a7ad8), eve); skyMat.uniforms.hor.value.setHex(0xdaf4f6).lerp(new THREE.Color(0xffd0a0), eve); skyMat.uniforms.eve.value = eve; scene.fog.color.copy(skyMat.uniforms.hor.value);
      grade.uniforms.flash.value = Math.max(0, 1 - Math.abs(ts - T.IMPACT - 0.03) / 0.12) * 0.18; grade.uniforms.flashCol.value.set(1, 1, 1);
      // ---- camera ----
      const [cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.copy(cpos); cam.lookAt(ctgt); cam.fov = fov;
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.copy(cp0); camPrev.lookAt(ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const a = ctgt.clone().project(cam), b = ctgt.clone().project(camPrev);
      const shake = ts > T.IMPACT && ts < T.IMPACT + 0.6 ? wobble(ts, T.IMPACT, 11, 6) * 0.09 : 0;
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      if (cpos.distanceTo(cp0) > 6 && vel.length() < 0.01) vel.set(0, 0);
      const ki = CK.findIndex((k) => k[0] >= t); const whipNow = ki > 0 && CK[ki][4] === 'whip'; if (!whipNow) vel.multiplyScalar(0.15);
      blur.enabled = !DBG && vel.length() > 0.003; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      composer.render();
      hud.draw(t, cam, { ts, hero, rose, pax, gull, heli, crate, door, U, SHIP, barrel, chair, cocktail, toWorld: (x, y, z) => toWorld(ts, x, y, z), DOOR, CR, BAR, CHAIR, SPLX, RAILJ, water: (x, z) => water(x, z, t) });
    },
  };
}
