// «Убежище в тыкве» — plasticine characters, giant pumpkin with a cut-away, 9:16, 30 fps. Times = voice-over times (audio/pumpkin_voice.mp3).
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
import { Char3D, walkPose } from '../char3d.js';
import * as TX from '../tex.js';
import { PumpkinHUD } from './pumpkin_hud.js';
import { V3, sm, metal, box, cyl, shadowAll, makePumpkin, shellPatch, makeCrow, makeScarecrow, makeCampfire, makeTent, makeLog, makeRifle, makeHammer, makeAuger, makeLadle, makeBowl,
  makeAutumnTree, makeHay, makeBarn, makeFence, leafGeo, makeKnife, makePail, makeCrate } from './pumpkin_models.js';

export const DURATION = 45.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time

// ---------- layout ----------
const PR = 1.45, PHY = 1.08; // main pumpkin (centre at the origin, cut plane z = 0)
const FLY = 0.2; // floor inside
const HS = 0.62; // hero scale
const CAMP = V3(4.3, 0, -2.6);
const SCARE = V3(-2.05, 0, 0.75);
// field pumpkins: [x, z, R, seed]
const FIELD = [[-3.3, -1.6, 0.85, 2], [-1.4, -4.1, 0.9, 3], [-5.1, -3.7, 1.0, 4], [1.9, -4.7, 0.95, 5], [-4.0, -7.2, 0.9, 6], [0.4, -7.6, 1.0, 7], [3.6, -7.0, 0.8, 8], [-6.8, -1.2, 0.75, 9],
  [-2.6, -6.0, 0.55, 10], [-0.3, -5.6, 0.5, 11], [2.6, -2.6, 0.45, 12], [-6.2, -5.6, 0.6, 14], [5.6, -5.4, 0.55, 15], [1.6, -9.4, 0.7, 16], [-2.2, -9.0, 0.65, 17], [-7.6, -3.4, 0.5, 18]];
const SHOT = [[32.32, 0], [32.62, 2], [32.9, 3]]; // [time, field index]

// ---------- key times (voice) ----------
const T_RW0 = 0.95, T_RW1 = 1.3, T_JUMP = 1.9, T_IN = 2.3, T_CUT = 3.04, T_SOLD = 4.48, T_STA = 5.42, T_STB = 5.86, T_STAB1 = 6.92, T_WOOD = 7.82, T_STAB2 = 9.96, T_SHELL = 10.96,
  T_AIR = 12.54, T_DRILL = 14.18, T_HOLE = 15.5, T_BREATH = 16.12, T_CROW = 17.6, T_PECK = 18.76, T_SCARE = 20.4, T_SCARED = 21.66, T_FLY = 22.14, T_HUNGRY = 22.66, T_SOUP = 25.82, T_EAVES = 25.95,
  T_MUD = 26.84, T_MUD1 = 28.55, T_SNIFF = 29.1, T_FU = 29.78, T_BORED = 30.52, T_GUN = 32.0, T_IRON = 33.3, T_BULLET = 35.76, T_EAT = 36.9, T_LOOK = 39.2, T_LEAVE = 40.34, T_WIN = 41.4;
const STAB = V3(-2.22, 0, -0.56), STAB_RY = 1.25; // soldier stab spot (left of the pumpkin, slightly behind the cut)
const stateT = (t) => { if (DBT) return DBT; if (t < T_RW0) return lerp(6.72, 7.32, t / T_RW0); if (t < T_RW1) return lerp(7.32, T_RW1, smoother(seg(t, T_RW0, T_RW1))); return t; };
const teaser = (t) => t < T_RW0 && !DBT;
// cut-away (front half of the pumpkin removed) windows
const CUTS = [[0, T_RW1], [T_CUT, T_SOLD], [6.5, 17.6], [T_EAVES, T_MUD], [T_IRON, T_EAT]];
const cutOn = (t) => CUTS.some(([a, b]) => t >= a && t < b);

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.02 }, sat: { value: 1.1 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv; float band = step(0.93, fract(uv.y*3.0 - time*7.0)); uv.x += vhs * (band*0.03 + sin(uv.y*90.0 + time*60.0)*0.004);
      vec3 c = vec3(texture2D(tDiffuse, uv + vec2(vhs*0.006,0.0)).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - vec2(vhs*0.006,0.0)).b);
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat - vhs*0.35); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs*0.12); c += vhs*band*0.08;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [0.0, [-0.35, 1.45, 4.0], [-0.72, 1.12, -0.2], 42],
  [T_RW1, [-0.35, 1.42, 3.7], [-0.72, 1.12, -0.2], 41],
  // chase special-cased (T_RW1 .. T_JUMP)
  [T_JUMP + 0.25, [2.2, 2.4, 6.8], [-0.3, 1.3, 0], 46, 'whip'],
  [3.0, [2.4, 2.5, 7.2], [-0.6, 1.2, 0], 46],
  [3.3, [0.3, 1.25, 4.3], [0, 1.0, -0.2], 42, 'whip'],
  [4.45, [0.25, 1.2, 3.9], [0, 1.0, -0.2], 42],
  [4.8, [3.6, 3.3, 6.2], [-2.2, 0.7, -2.6], 46, 'whip'],
  [6.45, [3.2, 3.0, 5.4], [-2.2, 0.7, -2.4], 46],
  [6.75, [-0.35, 1.45, 4.0], [-0.72, 1.12, -0.2], 42, 'whip'],
  [7.35, [-0.35, 1.42, 3.75], [-0.72, 1.12, -0.2], 41],
  [7.75, [0.2, 1.15, 4.4], [0, 1.0, -0.25], 44, 'whip'],
  [9.35, [0.15, 1.15, 4.1], [0, 1.0, -0.25], 44],
  [9.7, [-0.3, 1.4, 3.9], [-0.72, 1.12, -0.25], 41],
  [10.85, [-0.3, 1.4, 3.7], [-0.72, 1.12, -0.25], 41],
  [11.3, [1.9, 1.8, 4.2], [0, 1.0, -0.3], 44, 'whip'],
  [12.15, [1.7, 1.7, 4.0], [0, 1.0, -0.3], 44],
  [12.55, [0.3, 1.4, 2.3], [0, 1.25, -0.2], 40, 'whip'],
  [13.7, [0.25, 1.4, 2.2], [0, 1.25, -0.2], 40],
  [14.1, [0.7, 1.7, 3.3], [0, 1.6, -0.15], 42],
  [16.0, [0.6, 1.9, 3.5], [0, 1.65, -0.15], 42],
  [17.5, [0.7, 1.8, 3.4], [0, 1.55, -0.15], 42],
  [17.85, [2.2, 2.6, 5.2], [0, 1.7, 0], 44, 'whip'],
  [19.7, [1.9, 2.5, 4.8], [0, 1.7, 0], 44],
  [20.3, [1.0, 2.2, 6.6], [-0.9, 1.5, 0.1], 46],
  [21.6, [1.0, 2.2, 6.4], [-0.9, 1.6, 0.1], 46],
  [22.55, [0.8, 2.6, 6.9], [-0.6, 2.3, 0.0], 48],
  [22.9, [6.2, 1.7, 1.0], [4.1, 0.9, -2.6], 44, 'whip'],
  [24.1, [6.0, 1.7, 0.6], [4.1, 0.9, -2.6], 44],
  [24.4, [7.0, 2.0, 0.9], [2.4, 1.0, -2.2], 46],
  [25.85, [6.8, 2.0, 0.6], [2.4, 1.0, -2.2], 46],
  [26.1, [0.35, 1.35, 2.6], [0.0, 1.15, -0.2], 41, 'whip'],
  [26.8, [0.3, 1.35, 2.5], [0.0, 1.15, -0.2], 41],
  [27.1, [1.2, 2.6, 4.8], [0, 1.7, 0], 44, 'whip'],
  [28.5, [1.0, 2.5, 4.4], [0, 1.6, 0], 44],
  [28.85, [3.4, 2.1, 5.0], [0.7, 1.15, 0], 46, 'whip'],
  [30.45, [3.1, 2.0, 4.6], [0.7, 1.15, 0], 46],
  [30.8, [6.4, 1.6, 0.6], [4.2, 0.8, -2.6], 44, 'whip'],
  [32.0, [6.3, 1.7, 0.9], [4.0, 0.9, -2.6], 44],
  [32.25, [6.0, 1.9, 1.4], [-1.8, 0.8, -2.4], 48],
  [33.2, [5.8, 1.9, 1.2], [-1.8, 0.8, -2.4], 48],
  [33.55, [0.2, 1.15, 4.4], [0, 1.0, -0.25], 44, 'whip'],
  [35.2, [0.25, 1.15, 4.2], [0.1, 1.0, -0.25], 44],
  [35.5, [1.1, 1.3, 3.5], [0.55, 1.1, -0.25], 42],
  [36.8, [1.0, 1.3, 3.3], [0.55, 1.1, -0.25], 42],
  [37.15, [0.5, 8.5, 13.0], [0.5, 0.4, -3.2], 48, 'whip'],
  [39.0, [0.5, 8.0, 12.2], [0.5, 0.4, -3.0], 48],
  [39.4, [3.6, 2.0, 6.8], [1.4, 1.0, -0.6], 46, 'whip'],
  [41.2, [3.4, 2.0, 6.4], [1.6, 1.0, -0.8], 46],
  [41.55, [0.4, 1.8, 5.6], [0, 1.5, 0.4], 46, 'whip'],
  [43.0, [0.3, 1.7, 5.9], [0, 1.4, 0.6], 46],
  [45.5, [0.2, 2.6, 8.8], [0, 1.3, 0.3], 48],
];
const heroRunX = (t) => lerp(-7.6, -2.7, seg(t, T_RW1, T_JUMP));
function camAt(t) {
  if (t >= T_RW1 && t < T_JUMP + 0.02) { const hx = heroRunX(t); const u = seg(t, T_RW1, T_JUMP); return [t, [hx + 2.3 + u * 0.8, 1.25 + u * 0.3, 3.6 + u * 0.6], [hx + 0.3, 1.0, 0.0], 48]; }
  if (t >= T_JUMP + 0.02 && t < CK[2][0]) { const a = camAt(T_JUMP + 0.0199), b = CK[2]; const u = seg(t, T_JUMP + 0.02, b[0]); const k = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; }
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1]; if (i === 1) continue;
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const BEATS = [0.15, T_IN, T_CUT, T_STAB1, T_STAB2, T_SHELL + 0.4, T_HOLE, T_SCARE + 0.2, T_SOUP, T_FU, 32.32, T_BULLET, T_WIN + 0.1];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xf0e0c8, 35, 140);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);
  const cutPlane = new THREE.Plane(V3(0, 0, -1), 100); const CLIP = [cutPlane];

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5a9ae0) }, hor: { value: new THREE.Color(0xf4e4c8) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, mix(vec3(1.0), hor*1.05, 0.35), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.6); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xfff2e0, 0x8a7a5a, 0.95); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3; }
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); sun.position.set(-8, 15, 13); sun.target.position.set(0, 0, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -12, near: 1, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffe0c0, 0.45); fill.position.set(6, 3, 20); scene.add(fill);
  const inner = new THREE.PointLight(0xffc070, 0, 4, 1.4); inner.position.set(0.3, 1.5, 0.6); scene.add(inner);
  const fireL = new THREE.PointLight(0xff8a30, 0, 6, 1.5); fireL.position.copy(CAMP).add(V3(0, 0.6, 0)); scene.add(fireL);
  const sunGlow = canvasTex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.2, 'rgba(255,230,160,1)'); gr.addColorStop(0.3, 'rgba(255,190,110,0.4)'); gr.addColorStop(1, 'rgba(255,150,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const sunSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunGlow, transparent: true, depthWrite: false, fog: false, toneMapped: false })); sunSpr.scale.setScalar(60); scene.add(sunSpr);

  // ---------- ground ----------
  const G = new THREE.Group(); scene.add(G);
  { const gt = TX.grass(8); gt.map.repeat.set(60, 60); const gm = new THREE.MeshStandardMaterial({ map: gt.map, roughness: 0.95, color: 0xd8c890 }); const gp = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), gm); gp.rotation.x = -Math.PI / 2; gp.receiveShadow = true; G.add(gp);
    const st = TX.soil(7, '#7a5636'); st.map.repeat.set(5, 5); st.bump.repeat.set(5, 5);
    const sg = new THREE.PlaneGeometry(19, 15, 60, 40); sg.rotateX(-Math.PI / 2); { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const e = Math.min(1, Math.min(9.5 - Math.abs(x), 7.5 - Math.abs(z)) / 1.2); p.setY(i, 0.012 + Math.max(0, Math.sin(z * 2.2) * 0.04) * clamp(e) - (1 - clamp(e)) * 0.02); } sg.computeVertexNormals(); }
    const soilM = new THREE.MeshStandardMaterial({ map: st.map, bumpMap: st.bump, bumpScale: 2, roughness: 0.95 }); const sp = new THREE.Mesh(sg, soilM); sp.position.set(-0.8, 0, -4.2); sp.receiveShadow = true; G.add(sp); }
  // leaves + vines (instanced)
  { const r = rng(12); const lg = leafGeo(); const lm = new THREE.MeshStandardMaterial({ color: 0x5a8a2a, roughness: 0.7, side: THREE.DoubleSide }); const N = 140; const leaves = new THREE.InstancedMesh(lg, lm, N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); let n = 0; const c = new THREE.Color();
    for (let i = 0; i < 600 && n < N; i++) { const x = -9.5 + r() * 17.5, z = -11 + r() * 13; if (Math.hypot(x, z) < 1.9 || Math.hypot(x - CAMP.x, z - CAMP.z) < 2.2 || Math.hypot(x - SCARE.x, z - SCARE.z) < 0.7 || (z > -1.6 && x < -1.6 && x > -3.4) || Math.hypot(x - STAB.x, z - STAB.z) < 0.8) continue;
      if (FIELD.some(([fx, fz, fr]) => Math.hypot(x - fx, z - fz) < fr * 0.95)) continue; const s = 0.35 + r() * 0.35; m4.compose(V3(x, 0.03, z), q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3)), V3(s, s, s)); leaves.setMatrixAt(n, m4); leaves.setColorAt(n, c.setHSL(0.24 + r() * 0.06, 0.5, 0.28 + r() * 0.12)); n++; }
    leaves.count = n; leaves.castShadow = true; leaves.receiveShadow = true; G.add(leaves);
    const vm = sm(0x4a7a22, { roughness: 0.8 }); for (let k = 0; k < 16; k++) { const x0 = -9 + r() * 16, z0 = -10 + r() * 10; const pts = []; for (let i = 0; i < 8; i++) pts.push(V3(x0 + i * 0.5 + Math.sin(i + k) * 0.3, 0.03, z0 + Math.cos(i * 0.8 + k) * 0.5)); if (pts.some((p) => Math.hypot(p.x, p.z) < 1.7)) continue; const v = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.025, 5), vm); G.add(v); } }
  // scenery
  { const r = rng(4); const trees = [[-9, -12, 5.5], [-12, -7, 5], [10, -11, 6], [12.5, -6, 5.2], [-15, -15, 6.5], [7, -16, 6], [-4, -17, 6.2], [1.5, -19, 6.8], [16, -14, 6], [-18, -9, 5.5], [-21, -3, 6], [19, -4, 5.8]];
    trees.forEach(([x, z, h], i) => { const t = makeAutumnTree(h, i + 1); t.position.set(x, 0, z); t.rotation.y = r() * 6; G.add(t); });
    for (let i = 0; i < 18; i++) { const t = makeAutumnTree(5 + r() * 3, 20 + i); t.position.set(-50 + i * 6 + r() * 3, 0, -30 - r() * 12); G.add(t); }
    const fz = -12.2; for (const [x0, len] of [[-12, 9], [-1.5, 12]]) { const f = makeFence(len, x0 + 20); f.position.set(x0, 0, fz); G.add(f); }
    const fs = makeFence(10, 7); fs.position.set(-11.5, 0, 3.5); fs.rotation.y = Math.PI / 2; G.add(fs);
    const barn = makeBarn(); barn.position.set(-7.5, 0, -19); barn.rotation.y = 0.35; G.add(barn);
    for (const [x, z, ry] of [[7.5, -9.0, 0.4], [8.6, -8.2, 1.2], [-9.5, -6.0, 0.3], [9.6, -1.0, 1.6]]) { const h = makeHay(); h.position.set(x, 0, z); h.rotation.y = ry; G.add(h); }
    const hM = new THREE.MeshStandardMaterial({ color: 0xc8b070, roughness: 1, fog: true }); for (let i = 0; i < 7; i++) { const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), hM); hl.position.set(-70 + i * 24 + r() * 6, -6, -70 - r() * 25); hl.scale.set(20 + r() * 12, 12 + r() * 7, 10); G.add(hl); } }
  // camp
  const camp = makeCampfire(); camp.position.copy(CAMP); scene.add(camp); const CU = camp.userData;
  const tent = makeTent(); tent.position.set(CAMP.x + 2.2, 0, CAMP.z - 2.0); tent.rotation.y = -0.5; G.add(tent);
  const logA = makeLog(1.3); logA.position.set(CAMP.x - 1.0, 0, CAMP.z + 0.35); logA.rotation.y = 0.5; G.add(logA);
  const logB = makeLog(1.3); logB.position.set(CAMP.x + 0.95, 0, CAMP.z + 0.5); logB.rotation.y = -0.5; G.add(logB);
  const crate = makeCrate(0.62, 0.45, 0.48, 'ПОДПИШИСЬ'); crate.position.set(CAMP.x + 1.1, 0, CAMP.z + 1.45); crate.rotation.y = -0.5; G.add(crate);
  const crate2 = makeCrate(0.5, 0.4, 0.4, 'ЕДА'); crate2.position.set(CAMP.x + 1.25, 0.45, CAMP.z + 1.4); crate2.rotation.y = -0.3; G.add(crate2);
  G.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.receiveShadow = true; });
  const mergeStatic = (root) => { root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(); const byMat = new Map(); const kill = [];
    root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.material.vertexColors || !o.visible) return; let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.morphAttributes = {};
      const e = byMat.get(o.material) || { geos: [], cast: false }; e.geos.push(g); e.cast = e.cast || o.castShadow; byMat.set(o.material, e); kill.push(o); });
    for (const o of kill) o.parent.remove(o);
    for (const [mat, e] of byMat) { const m = new THREE.Mesh(mergeGeometries(e.geos), mat); m.castShadow = e.cast; m.receiveShadow = true; root.add(m); } };
  mergeStatic(G);

  // ---------- pumpkins ----------
  const PU = { mud: { value: 0 }, ph: { value: 1.88 } };
  const pk = makePumpkin({ R: PR, HY: PHY, seed: 1, U: PU, clip: CLIP, lid: true }); scene.add(pk); const PK = pk.userData; const f = PK.f;
  const lidHome = PK.lid.position.clone();
  const field = FIELD.map(([x, z, R, seed]) => { const p = makePumpkin({ R, seed }); p.position.set(x, 0, z); p.rotation.y = hash(seed) * 6; scene.add(p); p.userData.home = { x, z, R }; return p; });
  // interior: floor, seeds
  const fleshM = new THREE.MeshStandardMaterial({ color: 0xf8b048, roughness: 0.8, clippingPlanes: CLIP });
  { const fl = new THREE.Mesh(new THREE.CircleGeometry(f.rAt(FLY) * 0.93, 40), fleshM); fl.rotation.x = -Math.PI / 2; fl.position.y = FLY; fl.receiveShadow = true; pk.add(fl);
    const seedM = new THREE.MeshStandardMaterial({ color: 0xfff2c8, roughness: 0.6, clippingPlanes: CLIP }); const N = 70; const seeds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), seedM, N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); const r = rng(9);
    for (let i = 0; i < N; i++) { const ph = 0.6 + r() * 1.9, th = Math.PI + r() * Math.PI; const p = f(ph, th); const yc = f.ymid; const pp = V3(p.x * 0.94, yc + (p.y - yc) * 0.94, p.z * 0.94); if (pp.y < FLY + 0.03) pp.y = FLY + 0.02; m4.compose(pp, q.setFromEuler(new THREE.Euler(r() * 3, r() * 3, r() * 3)), V3(1, 0.45, 0.7)); seeds.setMatrixAt(i, m4); }
    seeds.receiveShadow = true; pk.add(seeds); PK.seeds = seeds; }
  // wooden staves
  const pl = TX.planks(4); const woodM = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.75, side: THREE.DoubleSide, clippingPlanes: CLIP, clipShadows: true }); woodM.map.repeat.set(0.25, 1);
  const staves = []; { const N = 26; for (let i = 0; i < N; i++) { const th0 = i / N * Math.PI * 2, dw = Math.PI * 2 / N * 0.9; const g = shellPatch(f, PK.PL + 0.04, Math.PI - 0.62, th0, th0 + dw, 0.955, 0.925, 14, 3);
    const m = new THREE.Mesh(g, woodM); m.castShadow = true; m.receiveShadow = true; const mid = th0 + dw / 2; const z = -Math.sin(mid); m.userData = { mid, t0: z < 0.1 ? T_WOOD + 0.25 + ((Math.atan2(-z, Math.cos(mid)) / Math.PI) * 0.9) : T_WOOD + 1.2 }; pk.add(m); staves.push(m); } }
  // iron plates + rivets
  const plateTex = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#8e969e'; c.fillRect(0, 0, w, h); const r = rng(6); for (let i = 0; i < 1800; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)'; c.fillRect(r() * w, r() * h, 2 + r() * 6, 1); } for (let i = 0; i < 12; i++) { const x = r() * w, y = r() * h, rr = 20 + r() * 50; const gr = c.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(140,80,40,0.25)'); gr.addColorStop(1, 'rgba(140,80,40,0)'); c.fillStyle = gr; c.fillRect(x - rr, y - rr, rr * 2, rr * 2); } c.strokeStyle = 'rgba(40,40,40,0.5)'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10); });
  const plateM = new THREE.MeshStandardMaterial({ map: plateTex, metalness: 0.65, roughness: 0.4, side: THREE.DoubleSide, clippingPlanes: CLIP, clipShadows: true });
  const subTex = canvasTex(512, 512, (c, w, h) => { c.drawImage(plateTex.image, 0, 0); c.save(); c.translate(w / 2, h / 2); c.scale(-1, -1); c.fillStyle = 'rgba(240,230,200,0.85)'; c.font = '800 60px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ПОДПИШИСЬ', 0, 0); c.restore(); });
  const subM = plateM.clone(); subM.map = subTex; subM.clippingPlanes = CLIP;
  const plates = []; const rivetPos = []; { const ROWS = [[PK.PL + 0.06, 1.05], [1.07, 1.75], [1.77, Math.PI - 0.66]]; const N = 13;
    for (let j = 0; j < ROWS.length; j++) for (let i = 0; i < N; i++) { const th0 = (i + (j % 2) * 0.5) / N * Math.PI * 2, dw = Math.PI * 2 / N * 0.94; const [p0, p1] = ROWS[j]; const g = shellPatch(f, p0, p1, th0, th0 + dw, 0.922, 0.9, 8, 3);
      const mid = th0 + dw / 2; const z = -Math.sin(mid); const isSub = j === 1 && i === 3; const m = new THREE.Mesh(g, isSub ? subM : plateM); m.castShadow = true; m.receiveShadow = true;
      const ord = (Math.atan2(-z, Math.cos(mid)) / Math.PI); m.userData = { t0: z < 0.15 ? 33.95 + ord * 0.75 + j * 0.12 : 34.9 }; pk.add(m); plates.push(m);
      for (const [a, b] of [[p0 + 0.05, th0 + 0.05], [p0 + 0.05, th0 + dw - 0.05], [p1 - 0.05, th0 + 0.05], [p1 - 0.05, th0 + dw - 0.05]]) { const p = f(a, b); const yc = f.ymid; rivetPos.push({ p: V3(p.x * 0.898, yc + (p.y - yc) * 0.898, p.z * 0.898), m }); } } }
  const rivets = new THREE.InstancedMesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshStandardMaterial({ color: 0x6a7078, metalness: 0.8, roughness: 0.35, clippingPlanes: CLIP }), rivetPos.length); rivets.frustumCulled = false; pk.add(rivets);
  // stem hole + light shaft
  const stemHole = new THREE.Mesh(new THREE.CircleGeometry(0.05, 14), new THREE.MeshBasicMaterial({ color: 0x1a0a02 })); PK.stem.userData.tip.add(stemHole); stemHole.position.z = 0.002;
  const shaftM = new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.3, 1.5, 16, 1, true), shaftM); shaft.position.set(0, 1.0, -0.05); pk.add(shaft);
  // knife slit + bullet dent (decals)
  const dent = new THREE.Mesh(new THREE.CircleGeometry(0.05, 14), new THREE.MeshStandardMaterial({ color: 0x3a3e44, metalness: 0.8, roughness: 0.3 }));
  { const p = f(1.2, -0.28); dent.position.set(p.x * 0.897, f.ymid + (p.y - f.ymid) * 0.897, p.z * 0.897); dent.lookAt(0, p.y, 0); pk.add(dent); }
  const hitP = (() => { const p = f(1.2, -0.28); return V3(p.x, p.y, p.z); })();
  const holeOut = new THREE.Mesh(new THREE.CircleGeometry(0.035, 12), new THREE.MeshBasicMaterial({ color: 0x1a0a02 })); holeOut.position.copy(hitP).multiplyScalar(1.004); holeOut.lookAt(hitP.clone().multiplyScalar(2)); pk.add(holeOut);

  // scarecrow, crows
  const scare = makeScarecrow(); scare.position.copy(SCARE); scare.rotation.y = 0.35; scene.add(scare);
  const crows = [0, 1, 2].map(() => { const c = makeCrow(); c.scale.setScalar(1.25); scene.add(c); return c; });
  const CROW = [V3(0.72, 1.87, 0.3), V3(-0.66, 1.88, 0.2), V3(0.05, 1.84, -0.8)];

  // ---------- particles ----------
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; for (let i = 0; i < 80; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, transparent: true, opacity: 0.8, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const chunks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 0), sm(0xff8a1a, { roughness: 0.6, flatShading: true }), 90); chunks.frustumCulled = false; chunks.castShadow = true; scene.add(chunks);
  const mudB = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.07, 1), sm(0x4a3218, { roughness: 0.6 }), 30); mudB.frustumCulled = false; scene.add(mudB);
  const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffd070, toneMapped: false }), 30); sparks.frustumCulled = false; scene.add(sparks);
  const tracer = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.6, 6), new THREE.MeshBasicMaterial({ color: 0xffe0a0, toneMapped: false })); scene.add(tracer);
  const flashT = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,250,200,1)'); gr.addColorStop(0.3, 'rgba(255,190,80,0.8)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const mflash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); scene.add(mflash);

  // ---------- characters ----------
  const hero = new Char3D({ smooth: true, coat: '#2f8ad8', pants: '#3a3a4a', shoes: '#6a3a1a', sole: '#2a1d14', coatLen: 0, hair: '#5a2e14', skin: '#f2c49b', cuff: '#ffffff', scarf: '#ffd21f' }); scene.add(hero.group); hero.group.scale.setScalar(HS);
  { const cap = new THREE.Group(); const cm = sm(0xe8402a); const dome = new THREE.Mesh(new THREE.SphereGeometry(0.33, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), cm); dome.scale.set(1.03, 0.85, 1.05); cap.add(dome); const vis = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 24, 1, false, -Math.PI / 2, Math.PI), cm); vis.scale.set(1, 1, 1.4); vis.position.set(0, 0.0, 0.25); cap.add(vis);
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), sm(0xffffff)); btn.position.y = 0.28; cap.add(btn); cap.position.set(0, 0.42, -0.01); cap.rotation.x = -0.12; hero.head.add(cap); hero.hair.scale.set(0.95, 0.75, 0.95); }
  const belly = (s) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), s.M.coat); b.position.set(0, 0.2, 0.08); b.scale.setScalar(0.01); s.spine.add(b); return b; };
  const mkSoldier = (o) => { const s = new Char3D({ smooth: true, coat: '#5f6f3f', pants: '#4a5530', shoes: '#2a2a2a', sole: '#141414', hat: 'helmet', hatColor: '#56663a', coatLen: 0.25, buttons: '#2a2a1a', cuff: '#4a5530', skin: '#e8b48a', hair: '#3a2a1a', ...o }); scene.add(s.group); s.group.scale.setScalar(0.82);
    box(s.hips, 0.5, 0.07, 0.36, sm(0x3a2a1a), 0, 0.06, 0, 0.02); box(s.hips, 0.08, 0.07, 0.03, metal(0xc8a040), 0, 0.06, 0.18); s.belly = belly(s); return s; };
  const s1 = mkSoldier({ stubble: true }), s2 = mkSoldier({ mustache: '#3a2a1a' });
  const people = [hero, s1, s2];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); };
  const knife = makeKnife(); holdIn(knife, s1, 0, -0.3); knife.scale.setScalar(2.6);
  const knife2 = makeKnife(); holdIn(knife2, s2, 0, 0); knife2.scale.setScalar(2.1);
  const rifle1 = makeRifle(); holdIn(rifle1, s1, 0, Math.PI / 2); const rifle2 = makeRifle(); holdIn(rifle2, s2, 0, Math.PI / 2);
  const ladle = makeLadle(); holdIn(ladle, s2, 0, Math.PI / 2 - 0.5);
  const bowl1 = makeBowl(); s1.hands[1].add(bowl1); bowl1.position.set(0, -0.08, 0.06); const bowl2 = makeBowl(); s2.hands[1].add(bowl2); bowl2.position.set(0, -0.08, 0.06);
  const hammer = makeHammer(); holdIn(hammer, hero, 0, Math.PI / 2 - 0.3);
  const auger = makeAuger(); pk.add(auger);
  const pail = makePail(); pail.userData.water.material = sm(0x4a3218, { roughness: 0.7 }); scene.add(pail);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.1, 14), new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.6, roughness: 0.1 })); hero.hands[1].add(cup); cup.position.set(0, -0.07, 0.06);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.8; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.3, 0.5, 0.88); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new PumpkinHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const talk = (t, on = true) => (on && Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  const CROUCH = { hipY: -0.32, legR: [0.95, 0.12], legL: [0.95, 0.12], kneeR: 1.7, kneeL: 1.7, footR: -0.6, footL: -0.6, spine: [0.15, 0, 0] };
  const SIT = { legR: [1.4, 0.12], legL: [1.4, 0.16], kneeR: 1.45, kneeL: 1.45, hipY: -0.42 };
  const IN = (x = 0, z = -0.05, ry = 0) => place(hero, x, FLY, z, ry);
  const knifeTip = V3(), knifeTip2 = V3();

  function heroUpdate(t, ts) {
    let p = {}, f2 = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; hammer.visible = false; cup.visible = false; let blinkOK = true; hero.group.rotation.set(0, 0, 0);
    if (ts < T_RW1) { // (teaser) crouched inside, the knife comes through
      IN(-0.12, -0.05, 0.2); p = { ...CROUCH, armR: [0.5, 0.2, 0], elbowR: 1.2, armL: [0.5, 0.2, 0], elbowL: 1.2, head: [0, -0.35, 0] }; f2 = { eyes: 'open', mouth: 'flat', brow: 'worried' };
      if (ts > T_STAB1) { const k = smooth(seg(ts, T_STAB1, T_STAB1 + 0.12)); p = { ...CROUCH, spine: [0.05, 0, -0.3 * k], head: [-0.15, -0.55 * k, -0.2 * k], armR: [0.9, 0.5 * k, 0], elbowR: 1.6, armL: [1.2, 0.9 * k, 0], elbowL: 1.8 }; hero.group.position.x += 0.12 * k; f2 = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false; }
    } else if (ts < T_JUMP) { // sprint
      place(hero, heroRunX(ts), Math.abs(Math.sin(ts * 15)) * 0.08, 0.15, Math.PI / 2 - 0.3); p = { ...walkPose(ts * 15, 0.75, 1), head: [-0.2, -0.6, 0] }; f2 = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; blinkOK = false;
    } else if (ts < T_IN) { // leap and dive head-first into the opening
      const u = seg(ts, T_JUMP, T_IN); const x = lerp(-2.7, 0.0, easeOut(Math.min(1, u * 1.35))); const y = u < 0.62 ? lerp(0, 2.25, Math.sin(u / 0.62 * Math.PI / 2)) : lerp(2.25, 0.4, easeIn((u - 0.62) / 0.38));
      hero.group.position.set(x, y, 0); hero.group.rotation.set(0, Math.PI / 2, -smooth(u * 1.3) * 2.6, 'YXZ');
      p = { armR: [3.0, 0.1, 0], armL: [3.0, 0.1, 0], elbowR: 0.1, elbowL: 0.1, legR: [-0.3, 0.05], legL: [-0.1, 0.05], kneeR: 0.4, kneeL: 0.6, head: [-0.4, 0, 0] }; f2 = { eyes: 'squeeze', mouth: 'scream', brow: 'up' };
    } else if (ts < T_CUT) { IN(0, -0.05, 0); p = { ...CROUCH, armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0] }; f2 = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; }
    else if (ts < T_SOLD) { // cosy: stand up, wave
      IN(0.05, -0.05, 0); const k = smooth(seg(ts, T_CUT, 3.4)); p = { hipY: -0.32 * (1 - k), legR: [0.95 * (1 - k), 0.12], legL: [0.95 * (1 - k), 0.12], kneeR: 1.7 * (1 - k), kneeL: 1.7 * (1 - k), armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0] }; f2 = { eyes: 'happy', mouth: 'grin' };
      if (ts > 3.5) { p.armR = [0.4, 2.3, 0]; p.elbowR = 0.3; p.armR[2] = Math.sin(ts * 12) * 0.5; p.armL = [0.6, 0.5, 0]; p.elbowL = 1.6; f2 = { eyes: ts > 4.0 ? 'open' : 'happy', mouth: 'grin' }; }
    } else if (ts < T_WOOD - 0.2) { // hide & listen; knife comes through
      IN(-0.12, -0.05, 0.2); p = { ...CROUCH, armR: [0.5, 0.2, 0], elbowR: 1.2, armL: [0.5, 0.2, 0], elbowL: 1.2, head: [0, Math.sin(ts * 2.3) * 0.35 - 0.1, 0] }; f2 = { eyes: 'open', mouth: 'flat', brow: 'worried' };
      if (ts > T_STAB1) { const k = smooth(seg(ts, T_STAB1, T_STAB1 + 0.12)); p = { ...CROUCH, spine: [0.05, 0, -0.3 * k], head: [-0.15, -0.55 * k, -0.2 * k], armR: [0.9, 0.5 * k, 0], elbowR: 1.6, armL: [1.2, 0.9 * k, 0], elbowL: 1.8 }; hero.group.position.x += 0.12 * k; f2 = { eyes: 'wide', mouth: 'scream', brow: 'up' }; blinkOK = false; }
    } else if (ts < 9.4) { // hammer in the staves (3/4 to camera)
      const side = ts < 8.6 ? -1 : 1; IN(side * 0.25, -0.15, side * 0.75); hammer.visible = true; const sw = Math.sin(ts * 14);
      p = { armR: [2.0 + sw * 0.45, 0.25, 0], elbowR: 0.9 - sw * 0.4, armL: [1.1, 0.1, 0], elbowL: 0.6, spine: [0.08, 0, 0], head: [0.05, 0, 0] }; f2 = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (ts < T_SHELL) { // knife hits the wood
      IN(0.1, -0.05, -0.15); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0, -0.4, 0] }; f2 = { eyes: 'open', mouth: 'flat', brow: 'worried' };
      if (ts > T_STAB2) { const k = smooth(seg(ts, T_STAB2, T_STAB2 + 0.1)); p = { armR: [0.4, 0.5 * k, 0], armL: [0.4, 0.5 * k, 0], spine: [-0.05 * k, 0, 0.08 * k], head: [-0.1, -0.5, 0] }; f2 = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      if (ts > 10.35) { p = { armR: [1.35, 0.35, 0], elbowR: 1.45, armL: [0.3, 0.4, 0], elbowL: 0.4, head: [0, -0.25, 0.1] }; f2 = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
    } else if (ts < T_AIR - 0.3) { // proud: knock on the wall, thumbs up
      IN(0.05, -0.05, 0); p = { armR: [1.35, 0.35, 0], elbowR: 1.45, armL: [0.3, 0.4, 0], elbowL: 0.4, head: [0, 0, 0.1] }; f2 = { eyes: 'happy', mouth: 'grin' };
    } else if (ts < T_DRILL - 0.1) { // out of air
      IN(0.05, -0.05, 0); const sh = Math.sin(ts * 30) * 0.03; p = { armR: [1.05, 0.25, 0.2], elbowR: 2.3, armL: [1.05, 0.25, 0.2], elbowL: 2.3, spine: [0.1 + sh, 0, sh], head: [-0.05, sh * 3, 0], kneeR: 0.2, kneeL: 0.2, hipY: -0.04 }; f2 = { eyes: ts > 13.3 ? 'squeeze' : 'wide', mouth: 'scream', brow: 'worried' }; blinkOK = false;
    } else if (ts < T_BREATH) { // drill up into the stem
      IN(0.33, -0.05, -0.55); const sw = Math.sin(ts * 16); p = { armR: [2.45, -0.15 + sw * 0.08, 0], elbowR: 0.55, armL: [2.45, 0.15 - sw * 0.08, 0], elbowL: 0.55, spine: [-0.12, 0, 0.12], head: [-0.45, 0, 0] }; f2 = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > T_HOLE) { p = { armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0], head: [-0.5, 0, 0], spine: [-0.08, 0, 0.05] }; f2 = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
    } else if (ts < T_CROW) { // breathe through the stem
      IN(0.1, -0.05, 0); const ph = Math.sin((ts - T_BREATH) * 4.2); p = { armR: [0.5, 0.7, 0], armL: [0.5, 0.7, 0], elbowR: 0.3, elbowL: 0.3, spine: [-0.08 - ph * 0.04, 0, 0], head: [-0.4, 0, 0] }; f2 = { eyes: ph > 0 ? 'closed' : 'happy', mouth: ph > 0 ? 'o' : 'smile' }; blinkOK = false;
    } else if (ts >= T_EAVES && ts < T_MUD) { // eavesdropping with a glass
      IN(0.25, -0.15, 1.0); cup.visible = true; p = { armL: [1.35, 0.55, 0], elbowL: 1.9, armR: [0.3, 0.2, 0], head: [0, 0.6, 0.15], spine: [0.05, 0.2, 0.05] }; f2 = { eyes: 'half', mouth: 'flat', brow: 'flat' };
      if (ts > 26.05) { p = { armL: [0.8, 0.9, 0], elbowL: 1.2, armR: [0.8, 0.9, 0], elbowR: 1.2, head: [0, 0.3, 0], spine: [-0.05, 0, 0] }; f2 = { eyes: 'wide', mouth: 'scream', brow: 'up' }; hero.group.rotation.y = 0.35; blinkOK = false; }
    } else if (ts >= T_MUD && ts < T_MUD1) { // pop out of the lid with a bucket of mud
      const up = smooth(seg(ts, T_MUD + 0.1, T_MUD + 0.45)) * (1 - smooth(seg(ts, T_MUD1 - 0.35, T_MUD1 - 0.05)));
      place(hero, 0.05, lerp(0.45, 1.25, up), 0.0, 0.2 + Math.sin(ts * 2.2) * 0.5 * seg(ts, 27.0, 27.2));
      const tilt = smooth(seg(ts, 27.35, 27.6)) * (1 - smooth(seg(ts, 28.05, 28.25)));
      p = { armR: [1.6 + tilt * 0.6, 0.2, 0], elbowR: 0.6, armL: [1.6 + tilt * 0.6, -0.05, 0], elbowL: 0.6, head: [0.2 * tilt, Math.sin(ts * 2.2) * 0.5 * (1 - tilt), 0], legR: [0.3, 0.05], legL: [0.3, 0.05], kneeR: 0.6, kneeL: 0.6 }; f2 = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (ts >= T_IRON && ts < T_EAT) { // iron plates; bullet bounces off
      const side = ts < 34.5 ? -1 : 1; IN(side * 0.2, -0.12, side * 0.7); hammer.visible = ts < 35.2; const sw = Math.sin(ts * 14);
      p = { armR: [2.0 + sw * 0.45, 0.25, 0], elbowR: 0.9 - sw * 0.4, armL: [1.1, 0.1, 0], elbowL: 0.6, spine: [0.08, 0, 0] }; f2 = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > 35.2) { IN(0.0, -0.05, -0.1); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0, 0.35, 0] }; f2 = { eyes: 'open', mouth: 'flat', brow: 'flat' }; }
      if (ts > T_BULLET) { const k = smooth(seg(ts, T_BULLET, T_BULLET + 0.1)); p = { armR: [0.5, 0.6 * k, 0], armL: [0.5, 0.6 * k, 0], elbowR: 1.4, elbowL: 1.4, head: [-0.1, 0.4, 0] }; f2 = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      if (ts > 36.15) { p = { armR: [1.35, 0.35, 0], elbowR: 1.45, armL: [0.3, 0.4, 0], elbowL: 0.4, head: [0, 0.15, 0.1] }; f2 = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts >= T_WIN) { // burst out, land in front, celebrate
      const u = seg(ts, T_WIN, T_WIN + 0.8); if (u < 1) { const x = 0, y = (u < 0.5 ? lerp(FLY, 2.7, Math.sin(u / 0.5 * Math.PI / 2)) : lerp(2.7, 0, easeIn((u - 0.5) / 0.5))), z = lerp(0, 2.0, smooth(u)); place(hero, x, y, z, 0);
        p = { armR: [0.3, 2.6, 0], armL: [0.3, 2.6, 0], elbowR: 0.2, elbowL: 0.2, legR: [0.6, 0.1], legL: [-0.2, 0.1], kneeR: 1.0, kneeL: 0.4 }; f2 = { eyes: 'happy', mouth: 'grin' }; }
      else { const j = Math.abs(Math.sin((ts - T_WIN - 0.8) * 5.5)) * (ts < 44 ? 1 : 0); place(hero, 0, j * 0.22, 2.0, 0); const land = 1 - smooth(seg(ts, T_WIN + 0.8, T_WIN + 1.0));
        p = { armR: [0.4, 2.4 + j * 0.3, 0], armL: [0.4, 2.4 + j * 0.3, 0], elbowR: 0.25, elbowL: 0.25, kneeR: 0.6 * land + j * 0.3, kneeL: 0.6 * land + j * 0.3, legR: [0.3 * land, 0.08], legL: [0.3 * land, 0.08], hipY: -0.15 * land }; f2 = { eyes: 'happy', mouth: Math.sin(ts * 5) > 0 ? 'grin' : 'open' };
        if (ts > 44) { p = { armR: [1.35, 0.35, 0], elbowR: 1.45, armL: [0.3, 0.4, 0], elbowL: 0.4, head: [0, 0, 0.1] }; f2 = { eyes: 'open', mouth: 'grin', brow: 'angry' }; } }
    } else { hero.group.visible = false; IN(0, -0.05, 0); }
    if (blinkOK && f2.eyes === 'open' && blink(t, 0.3)) f2 = { ...f2, eyes: 'closed' };
    hero.pose(p); hero.setFace(f2);
  }

  // soldiers
  const fieldStand = (i, dz = 0.45) => { const [x, z, R] = FIELD[i]; return V3(x, 0, z + R + dz); };
  function soldiers(t, ts) {
    [[s1, 0], [s2, 1]].forEach(([so, i]) => {
      let p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }, f2 = { eyes: 'open', mouth: 'flat', brow: 'angry' }; so.group.visible = true; so.group.rotation.set(0, 0, 0);
      const kn = i ? knife2 : knife, rf = i ? rifle2 : rifle1; kn.visible = false; rf.visible = false; if (i) ladle.visible = false; (i ? bowl2 : bowl1).visible = false;
      const walk = (a, b, t0, t1, ry1, run = 0, sp = 10) => { const u = smooth(seg(ts, t0, t1)); const pos = a.clone().lerp(b, u); const moving = ts > t0 && ts < t1; place(so, pos.x, run && moving ? Math.abs(Math.sin(ts * 13 + i)) * 0.06 : 0, pos.z, moving ? Math.atan2(b.x - a.x, b.z - a.z) : ry1); if (moving) p = { ...walkPose(ts * sp + i, run ? 0.7 : 0.45, run) }; return moving; };
      const stabAt = (pos, ry, t0, deep = 1) => { const bk = t0 === T_STAB2 ? 0.34 : 0; place(so, pos.x - Math.sin(ry) * bk, 0, pos.z - Math.cos(ry) * bk, ry); kn.visible = true; const wind = smooth(seg(ts, t0 - 0.45, t0 - 0.2)), jab = easeIn(seg(ts, t0 - 0.18, t0)); const back = smooth(seg(ts, t0 + 0.35, t0 + 0.6));
        p = { armR: [lerp(1.0, 1.55, jab), 0.12, 0], elbowR: lerp(1.9 * wind, 0.05, jab) + back * 1.2, armL: [0.3, 0.3, 0], spine: [0.15 + 0.15 * jab * (1 - back), 0, 0], legR: [0.25 * jab, 0.05], kneeR: 0.2 * jab }; f2 = { eyes: ts > t0 ? 'half' : 'squeeze', mouth: 'grin', brow: 'angry' }; void deep; };
      const SEAT = i ? V3(CAMP.x + 0.95, 0, CAMP.z + 0.5) : V3(CAMP.x - 1.0, 0, CAMP.z + 0.35); const seatRy = i ? -0.5 - Math.PI / 2 + Math.PI : 0.5 + Math.PI / 2 - Math.PI; // facing the fire
      const sit = (ry = Math.atan2(CAMP.x - SEAT.x, CAMP.z - SEAT.z)) => { place(so, SEAT.x, 0.16 + 0.08, SEAT.z, ry); p = { ...SIT, armR: [0.6, 0.2, 0], elbowR: 1.0, armL: [0.6, 0.2, 0], elbowL: 1.0 }; };
      void seatRy;
      if (ts < T_RW1) { // teaser: s1 stabs at the main pumpkin, s2 waits
        if (i === 0) stabAt(STAB, STAB_RY, T_STAB1); else { place(so, -3.2, 0, 0.7, 1.9); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0] }; }
      } else if (ts < T_CUT) { // chase → look around
        if (ts < T_IN + 0.25) { const hx = heroRunX(Math.min(ts, T_JUMP)) + (ts > T_JUMP ? (ts - T_JUMP) * 3.5 : 0); place(so, hx - 2.6 - i * 0.9, Math.abs(Math.sin(ts * 13 + i)) * 0.06, i ? -1.0 : 0.9, Math.PI / 2 - (i ? -0.2 : 0.2)); p = { ...walkPose(ts * 13 + i * 2, 0.7, 1), armR: [1.2, 0.2, 0], elbowR: 1.2 }; f2 = { eyes: 'open', mouth: talk(ts * 1.3 + i), brow: 'angry' }; }
        else { const pos = i ? V3(-3.3, 0, -0.5) : V3(-2.8, 0, 1.0); place(so, pos.x, 0, pos.z, 1.2 + Math.sin(ts * 3 + i * 2) * 0.9); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0, Math.sin(ts * 4 + i) * 0.5, 0] }; f2 = { eyes: 'open', mouth: 'o', brow: 'angry' }; }
      } else if (ts < T_SHELL + 0.4) { // stabbing every pumpkin
        if (i === 1) { const A = fieldStand(0); if (!walk(V3(-3.3, 0, -0.5), A, T_SOLD - 0.4, T_STA - 0.5, Math.PI)) { stabAt(A, Math.PI, T_STA); if (ts > T_STA + 0.8) { place(so, A.x, 0, A.z, Math.PI - 0.6); p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0, 0.4, 0] }; kn.visible = true; } } }
        else { const B = fieldStand(1); if (ts < T_STB + 0.4) { if (!walk(V3(-2.8, 0, 1.0), B, T_SOLD - 0.4, T_STB - 0.5, Math.PI, 1, 12)) stabAt(B, Math.PI, T_STB); }
          else if (!walk(B, STAB, T_STB + 0.4, T_STAB1 - 0.55, STAB_RY, 1, 12)) { stabAt(STAB, STAB_RY, ts < 9.0 ? T_STAB1 : T_STAB2);
            if (ts > T_STAB2 && ts < T_STAB2 + 0.9) { const tug = Math.sin((ts - T_STAB2) * 30) * 0.08 * (1 - seg(ts, T_STAB2 + 0.6, T_STAB2 + 0.9)); p = { armR: [1.5, 0.12, 0], elbowR: 0.1 + Math.abs(tug), armL: [1.4, -0.2, 0], elbowL: 0.6, spine: [0.05 - tug, 0, 0] }; f2 = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; }
            if (ts > T_STAB2 + 0.9) { place(so, STAB.x, 0, STAB.z, STAB_RY); p = { armR: [0.4, 0.5, 0], elbowR: 1.5, armL: [0.4, 0.5, 0], elbowL: 1.5, head: [0, 0, 0.2] }; f2 = { eyes: 'open', mouth: 'o', brow: 'worried' }; } } }
      } else if (ts < T_HUNGRY) { sit(); f2 = { eyes: 'half', mouth: 'flat', brow: 'flat' }; }
      else if (ts < T_MUD + 1.0) { // hungry at the fire; discuss soup
        if (i === 0) { sit(); p = { ...SIT, armR: [0.5, 0.1, 0], elbowR: 1.7, armL: [0.5, 0.1, 0], elbowL: 1.7, spine: [0.15, 0, 0] }; f2 = { eyes: 'half', mouth: ts > 23.4 && ts < 24.3 ? 'wavy' : 'flat', brow: 'worried' };
          if (ts > 24.4) { p = { ...SIT, armR: [0.6, 0.2, 0], elbowR: 1.0, armL: [0.6, 0.2, 0], elbowL: 1.0, head: [0, Math.sin(ts * 2) * 0.2, 0] }; f2 = { eyes: 'happy', mouth: talk(ts * 1.1, ts < 25.6), brow: null }; } }
        else { place(so, CAMP.x + 0.1, 0, CAMP.z - 0.75, 0.1); ladle.visible = true; p = { armR: [1.0 + Math.sin(ts * 5) * 0.15, 0.1, Math.sin(ts * 5) * 0.3], elbowR: 1.0, armL: [0.3, 0.2, 0] }; f2 = { eyes: 'half', mouth: 'flat', brow: 'worried' };
          if (ts > 24.3) { place(so, CAMP.x + 0.1, 0, CAMP.z - 0.75, -1.2); p = { armR: [1.55, 0.25, 0], elbowR: 0.1, armL: [0.4, 0.3, 0], elbowL: 0.8, head: [0, 0.3, 0] }; f2 = { eyes: 'happy', mouth: talk(ts, ts < 26.6), brow: null }; } }
      } else if (ts < T_BORED) { // walk over, sniff, "fu!", go back
        const P0 = i ? V3(CAMP.x + 0.1, 0, CAMP.z - 0.75) : SEAT.clone(), P1 = i ? V3(2.1, 0, -0.85) : V3(2.05, 0, 0.75); const ry1 = Math.atan2(-P1.x, -P1.z);
        if (!walk(P0, P1, T_MUD + 1.0 + i * 0.1, T_SNIFF - 0.05, ry1, 0, 9)) { place(so, P1.x, 0, P1.z, ry1); p = { spine: [0.3, 0, 0], head: [0.2, 0, 0], armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0] }; f2 = { eyes: 'closed', mouth: 'o', brow: 'flat' };
          if (ts > T_FU) { const k = smooth(seg(ts, T_FU, T_FU + 0.15)); p = { spine: [-0.15 * k, 0, 0], head: [-0.2, 0.4 * k, 0], armR: [1.3, 0.3, 0], elbowR: 2.2, armL: [0.9, 0.6, 0], elbowL: 1.0 }; f2 = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; }
          if (ts > 30.15) walk(P1, P0, 30.15, T_BORED + 0.6, 0, 0, 9); } }
      else if (ts < T_GUN) { sit(); const yawn = Math.sin(seg(ts, 31.0 + i * 0.3, 31.9 + i * 0.3) * Math.PI); p = { ...SIT, armR: [0.6 + yawn * 2.2, 0.3, 0], elbowR: 1.0 - yawn * 0.6, armL: [0.6 + yawn * 2.2, 0.3, 0], elbowL: 1.0 - yawn * 0.6, spine: [-0.1 * yawn, 0, 0], head: [-0.3 * yawn, 0, 0] }; f2 = { eyes: yawn > 0.3 ? 'closed' : 'half', mouth: yawn > 0.3 ? 'scream' : 'flat', brow: 'flat' }; }
      else if (ts < T_EAT) { // shoot at the pumpkins
        const pos = i ? V3(CAMP.x + 0.3, 0, CAMP.z + 1.6) : V3(CAMP.x - 0.9, 0, CAMP.z + 1.3); let tgt = V3(-3.3, 0, -1.6);
        for (const [t0, k] of SHOT) if (ts > t0 - 0.3) tgt = V3(FIELD[k][0], 0, FIELD[k][1]); if (ts > 33.0) tgt = V3(0, 0, 0);
        const ry = Math.atan2(tgt.x - pos.x, tgt.z - pos.z); place(so, pos.x, 0, pos.z, ry); rf.visible = true; const kick = SHOT.concat([[T_BULLET, -1]]).reduce((a, [t0]) => Math.max(a, ts > t0 && ts < t0 + 0.25 ? 1 - (ts - t0) / 0.25 : 0), 0) * (i === 0 ? 1 : 0.0);
        p = { armR: [1.5 - kick * 0.2, -0.1, 0], elbowR: 0.15, armL: [1.4, -0.35, 0], elbowL: 0.6, spine: [0.05 - kick * 0.1, 0, 0], head: [0.05, 0, 0] }; f2 = { eyes: 'half', mouth: 'grin', brow: 'angry' };
        if (i === 1 && (ts < 32.2 || ts > 33.2)) { p = { armR: [0.6, 0.2, 0], elbowR: 1.4, armL: [0.3, 0.2, 0] }; f2 = { eyes: 'open', mouth: talk(ts), brow: 'angry' }; } }
      else if (ts < T_LOOK) { sit(); (i ? bowl2 : bowl1).visible = true; const sp = Math.sin(ts * 9 + i * 2); p = { ...SIT, armL: [1.1, 0.2, 0], elbowL: 1.4, armR: [1.0 + sp * 0.25, 0.1, 0], elbowR: 1.9 + sp * 0.3 }; f2 = { eyes: 'happy', mouth: sp > 0 ? 'open' : 'smile' }; }
      else if (ts < T_LEAVE) { const P1 = i ? V3(2.7, 0, -0.6) : V3(2.4, 0, 0.9); if (!walk(SEAT.clone(), P1, T_LOOK - 0.05, T_LOOK + 0.4, Math.atan2(-P1.x, -P1.z), 0, 9)) { place(so, P1.x, 0, P1.z, Math.atan2(-P1.x, -P1.z)); p = { armR: [0.4, 0.6, 0], elbowR: 1.6, armL: [0.4, 0.6, 0], elbowL: 1.6, head: [0, 0, 0.2 * (i ? -1 : 1)] }; f2 = { eyes: 'half', mouth: 'wavy', brow: 'worried' }; } }
      else { const P1 = i ? V3(2.7, 0, -0.6) : V3(2.4, 0, 0.9), P2 = V3(16, 0, -10 - i * 1.2); if (ts < 44.5) walk(P1, P2, T_LEAVE + i * 0.15, 44.5, 0, 0, 8); else so.group.visible = false; f2 = { eyes: 'half', mouth: 'flat', brow: 'worried' }; }
      // fat after the feast
      const fat = smooth(seg(ts, 37.4, 39.0)); so.belly.scale.setScalar(Math.max(0.01, fat * 1.25)); so.belly.visible = fat > 0.01;
      if (f2.eyes === 'open' && blink(t, 1.1 + i)) f2 = { ...f2, eyes: 'closed' };
      so.pose(p); so.setFace(f2);
    });
  }

  return {
    render(t) {
      const ts = stateT(t); const tz = teaser(t); const cut = DBG && QS.get('cut') ? QS.get('cut') === '1' : cutOn(t); cutPlane.constant = cut ? 0 : 100;
      // ---- sky / sun: day → golden → sunset (time-lapse) ----
      const gold = smooth(seg(ts, T_EAT + 0.3, 39.0)); const sunA = lerp(0, 1, gold);
      skyMat.uniforms.top.value.setHex(0x5a9ae0).lerp(new THREE.Color(0x4a5aa8), sunA * 0.8); skyMat.uniforms.hor.value.setHex(0xf4e4c8).lerp(new THREE.Color(0xff9a5a), sunA); scene.fog.color.copy(skyMat.uniforms.hor.value);
      sun.color.setHex(0xfff0d8).lerp(new THREE.Color(0xff9a50), sunA); sun.intensity = lerp(2.5, 2.0, sunA); sun.position.set(lerp(-8, -14, sunA), lerp(15, 5, sunA), lerp(13, 3, sunA));
      sunSpr.position.copy(sun.position).normalize().multiplyScalar(500); sunSpr.visible = sunA > 0.05; sunSpr.material.opacity = sunA;
      hemi.intensity = lerp(0.95, 0.7, sunA); hemi.color.setHex(0xfff2e0).lerp(new THREE.Color(0xffc8a0), sunA);
      // ---- main pumpkin ----
      pk.visible = true; PK.rib.visible = cut; PK.lrib.visible = cut;
      const jg = ts > T_IN - 0.05 && ts < T_IN + 1.2 ? wobble(ts, T_IN - 0.02, 3.0, 4.5) : 0; const jg2 = ts > T_WIN && ts < T_WIN + 1.2 ? wobble(ts, T_WIN + 0.02, 3.0, 4.5) : 0;
      pk.scale.set(1 + (jg + jg2) * 0.08, 1 - (jg + jg2) * 0.1, 1 + (jg + jg2) * 0.08);
      // lid: flips up on the jump, mud bucket opening, final burst
      { const L = PK.lid; L.position.copy(lidHome); L.rotation.set(0, 0, 0);
        if (ts > T_JUMP + 0.1 && ts < T_IN + 0.35) { const u = seg(ts, T_JUMP + 0.1, T_IN + 0.3); L.position.y += Math.sin(u * Math.PI) * 0.9; L.position.x += Math.sin(u * Math.PI) * 0.3; L.rotation.z = Math.sin(u * Math.PI) * 1.4; }
        const op = smooth(seg(ts, T_MUD + 0.05, T_MUD + 0.35)) * (1 - smooth(seg(ts, T_MUD1 - 0.2, T_MUD1 + 0.05))); if (op > 0) { L.position.y += op * 0.9; L.position.x -= op * 0.45; L.rotation.z = op * 0.9; }
        if (ts > T_WIN) { const u = ts - T_WIN; L.position.set(lerp(0, -1.4, Math.min(1, u * 0.8)), lidHome.y + Math.max(-lidHome.y + 0.15, 4.2 * u - 4.9 * u * u * 1.0), lerp(0, 0.8, Math.min(1, u * 0.8))); L.rotation.set(u * 5, 0, u * 7); if (lidHome.y + 4.2 * u - 4.9 * u * u < 0.2) { L.position.y = 0.15; L.rotation.set(Math.PI, 0, 0.3); } } }
      PK.U = PU; PU.mud.value = smooth(seg(ts, 27.45, 28.6));
      for (const s of staves) { const k = easeOutBack(seg(ts, s.userData.t0, s.userData.t0 + 0.22), 2.0); s.visible = ts > s.userData.t0; s.scale.setScalar(lerp(0.82, 1, clamp(k, 0, 1.2))); s.position.y = (1 - s.scale.x) * f.ymid; }
      for (const s of plates) { const k = easeOutBack(seg(ts, s.userData.t0, s.userData.t0 + 0.2), 2.0); s.visible = ts > s.userData.t0; s.scale.setScalar(lerp(0.85, 1, clamp(k, 0, 1.2))); s.position.y = (1 - s.scale.x) * f.ymid; }
      { let n = 0; for (const r of rivetPos) { if (!r.m.visible) continue; m4.compose(r.p.clone().multiplyScalar(r.m.scale.x).add(r.m.position), qq.identity(), V3(1, 1, 1)); rivets.setMatrixAt(n++, m4); } rivets.count = n; rivets.instanceMatrix.needsUpdate = true; }
      dent.visible = ts > T_BULLET; holeOut.visible = ts > T_BULLET && ts < 40; stemHole.visible = ts > T_HOLE;
      shaftM.opacity = (ts > T_HOLE && ts < T_CROW ? smooth(seg(ts, T_HOLE, T_HOLE + 0.3)) * 0.18 : 0); shaft.visible = cut && shaftM.opacity > 0.001;
      auger.visible = ts > T_DRILL - 0.1 && ts < T_HOLE + 0.25 && !(ts < T_RW1); if (auger.visible) { const push = smooth(seg(ts, T_DRILL, T_HOLE)); auger.position.set(0.0, 1.42 + push * 0.18, -0.05); auger.rotation.set(Math.PI, ts * 14, 0); }
      inner.intensity = cut ? 0.6 : 0;
      // field pumpkins: stabbed (wobble), shot (burst), eaten (pop away)
      field.forEach((p, i) => { const R = p.userData.home.R; let s = 1, vis = true; const shot = SHOT.find(([, k]) => k === i); if (shot && ts > shot[0]) vis = false;
        const eatT = T_EAT + 0.6 + (i % 9) * 0.16 + Math.floor(i / 9) * 0.07; if (ts > eatT) { s = 1 - easeIn(seg(ts, eatT, eatT + 0.18)); if (s < 0.01) vis = false; }
        let wb = 0; if (i === 0 && ts > T_STA) wb = wobble(ts, T_STA, 3, 5); if (i === 1 && ts > T_STB) wb = wobble(ts, T_STB, 3, 5); p.visible = vis; p.scale.set(s * (1 + wb * 0.08), s * (1 - wb * 0.1), s * (1 + wb * 0.08)); void R; });
      // ---- camp ----
      CU.flames.forEach((fl, i) => { const k = 1 + Math.sin(t * 13 + i * 2) * 0.15 + Math.sin(t * 7.3 + i) * 0.1; fl.scale.set(1, k, 1); fl.rotation.z = Math.sin(t * 5 + i) * 0.1; }); fireL.intensity = 2.0 + Math.sin(t * 11) * 0.3;
      // ---- scarecrow ----
      { const k = easeOutBack(seg(ts, T_SCARE, T_SCARE + 0.35), 1.8); scare.visible = ts > T_SCARE; scare.position.y = lerp(-2.3, 0, clamp(k, 0, 1.1)); scare.rotation.z = ts > T_SCARE + 0.3 ? wobble(ts, T_SCARE + 0.3, 2, 4) * 0.1 : 0; }
      // ---- crows ----
      crows.forEach((c, i) => { const CU2 = c.userData; const home = CROW[i]; const arrive = T_CROW + i * 0.25; const leave = T_FLY + i * 0.1; c.visible = ts > arrive - 0.8 && ts < leave + 2.0;
        if (!c.visible) return; let flap = 0, pos = home.clone(), ry = Math.atan2(-home.x, -home.z) + Math.PI + (i - 1) * 0.6, pitch = 0;
        if (ts < arrive) { const u = seg(ts, arrive - 0.8, arrive); pos = home.clone().add(V3(4 - i * 2.5, 2.5, 2.5 - i).multiplyScalar(1 - easeOut(u))); flap = 1; ry = Math.atan2(-(4 - i * 2.5), -(2.5 - i)); }
        else if (ts < leave) { const peck = ts > T_PECK + i * 0.15 && ts < T_SCARED ? Math.max(0, Math.sin((ts - T_PECK) * 9 + i * 2)) : 0; pitch = peck * 0.6; if (ts > T_SCARED + i * 0.06) { pos.y += Math.abs(Math.sin((ts - T_SCARED) * 12)) * 0.12; flap = 0.6; ry += Math.sin(ts * 20) * 0.2; } CU2.head.rotation.x = peck * 0.5; }
        else { const u = ts - leave; pos = home.clone().add(V3((i - 1) * 1.5 * u - 1.2 * u, 2.2 * u + 0.6 * u * u, -1.5 * u)); flap = 1; ry = Math.atan2(-1.2 + (i - 1) * 1.5, -1.5); }
        c.position.copy(pos); c.rotation.set(0, ry, 0); CU2.body.rotation.x = pitch; const fa = flap ? Math.sin(t * 28 + i) * 0.9 * flap : -0.1; CU2.wings[0].rotation.z = -0.3 - fa; CU2.wings[1].rotation.z = 0.3 + fa; CU2.wings.forEach((w) => (w.rotation.y = flap ? 0 : 0.0)); CU2.legs.forEach((l) => (l.visible = !flap || ts < leave)); });
      // ---- characters ----
      heroUpdate(t, ts); soldiers(t, ts);
      pail.visible = ts > T_MUD + 0.1 && ts < T_MUD1 - 0.1;
      if (pail.visible) { hero.group.updateMatrixWorld(true); hero.hands[0].getWorldPosition(tmp); const t2 = V3(); hero.hands[1].getWorldPosition(t2); pail.position.copy(tmp).add(t2).multiplyScalar(0.5).add(V3(0, 0.06, 0.12)); const tilt = smooth(seg(ts, 27.35, 27.6)) * (1 - smooth(seg(ts, 28.05, 28.25))); pail.rotation.set(tilt * 1.6, 0.2, 0); pail.userData.water.visible = ts < 27.9; }
      // knife tips (for HUD): blade end in world space
      s1.group.updateMatrixWorld(true); knife.localToWorld(knifeTip.set(0, -0.34, 0)); knife.localToWorld(knifeTip2.set(0, -0.34, 0));
      // ---- puffs ----
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        if (ts > T_IN - 0.05 && ts < T_IN + 0.9 && !cut) { const u = seg(ts, T_IN - 0.05, T_IN + 0.9); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.4 + easeOut(u) * (0.6 + hash(i) * 0.4); put(V3(Math.cos(a) * r, 1.9 + u * 0.4 + Math.sin(a * 1.3) * 0.2, Math.sin(a) * r), (0.3 + u * 0.7) * (0.7 + hash(i * 3) * 0.6), 0xffe8c8, 0.9 * (1 - u)); } }
        if (ts > T_SCARE && ts < T_SCARE + 0.9) { const u = seg(ts, T_SCARE, T_SCARE + 0.9); for (let i = 0; i < 10; i++) { const a = i * 0.63; put(SCARE.clone().add(V3(Math.cos(a) * (0.3 + u * 0.7), 0.15 + u * 0.4, Math.sin(a) * (0.3 + u * 0.7))), 0.4 + u * 0.8, 0x8a6a4a, 0.8 * (1 - u)); } }
        if (ts > T_HOLE && ts < T_CROW && !cut || (ts > T_BREATH && ts < T_CROW)) { pk.updateMatrixWorld(true); const tip = PK.stem.userData.tip.getWorldPosition(V3()); for (let i = 0; i < 4; i++) { const ph = ((ts - T_HOLE) * 0.8 + i / 4) % 1; put(tip.clone().add(V3(ph * 0.15, ph * 0.35, 0)), 0.05 + ph * 0.2, 0xffffff, 0.6 * (1 - ph)); } }
        for (const [t0, k] of SHOT) if (ts > t0 && ts < t0 + 1.0) { const u = seg(ts, t0, t0 + 1.0); const [x, z, R] = FIELD[k]; for (let i = 0; i < 8; i++) { const a = i * 0.8; put(V3(x + Math.cos(a) * R * (0.3 + u), R * 0.6 + u * 0.5, z + Math.sin(a) * R * (0.3 + u)), R * (0.5 + u), 0xffb050, 0.8 * (1 - u)); } }
        field.forEach((p, i) => { const eatT = T_EAT + 0.6 + (i % 9) * 0.16 + Math.floor(i / 9) * 0.07; if (ts > eatT && ts < eatT + 0.5 && !SHOT.find(([, k]) => k === i)) { const u = seg(ts, eatT, eatT + 0.5); const { x, z, R } = p.userData.home; for (let k = 0; k < 4; k++) { const a = k * 1.57 + i; put(V3(x + Math.cos(a) * R * (0.4 + u * 0.6), R * 0.5 + u * 0.4, z + Math.sin(a) * R * (0.4 + u * 0.6)), R * (0.6 + u), 0xffffff, 0.8 * (1 - u)); } } });
        if (ts > CAMP && false) void 0;
        if (ts > T_HUNGRY && ts < T_EAT + 2.5) for (let i = 0; i < 3; i++) { const u = (ts * 0.6 + i / 3) % 1; put(CAMP.clone().add(V3(Math.sin(u * 5 + i) * 0.15, 0.9 + u * 1.1, 0)), 0.2 + u * 0.5, 0xffffff, 0.45 * (1 - u)); }
        if (ts > T_WIN && ts < T_WIN + 0.9) { const u = seg(ts, T_WIN, T_WIN + 0.9); for (let i = 0; i < 14; i++) { const a = i * 2.4; put(V3(Math.cos(a) * (0.3 + u * 0.8), 1.95 + u * 0.6, Math.sin(a) * (0.3 + u * 0.8)), 0.3 + u * 0.8, 0xffe0b0, 0.9 * (1 - u)); } }
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      // ---- chunks: pumpkin juice/bits (stabs, crows, shots) ----
      { let n = 0; const setC = (p, r, s) => { if (n >= 90) return; m4.compose(p, qq.setFromEuler(new THREE.Euler(r, r * 1.3, 0)), V3(s, s, s)); chunks.setMatrixAt(n++, m4); };
        for (const [t0, k] of [[T_STA, 0], [T_STB, 1]]) if (ts > t0 && ts < t0 + 0.6) { const u = seg(ts, t0, t0 + 0.6); const [x, z, R] = FIELD[k]; for (let i = 0; i < 8; i++) setC(V3(x + (hash(i) - 0.5) * 0.4 * u, R * 0.9 + u * 0.4 - 2.5 * u * u, z + R + u * (0.3 + hash(i + 3) * 0.4)), i + u * 9, 0.5); }
        for (const t0 of [T_STAB1, T_STAB2]) if (ts > t0 && ts < t0 + 0.6) { const u = seg(ts, t0, t0 + 0.6); for (let i = 0; i < 8; i++) setC(V3(-1.32 - u * (0.3 + hash(i) * 0.4), 1.25 + u * 0.4 - 2.5 * u * u, -0.35 + (hash(i + 4) - 0.5) * 0.4), i + u * 9, 0.45); }
        if (ts > T_PECK && ts < T_SCARED) crows.forEach((c, i) => { for (let k = 0; k < 3; k++) { const u = ((ts - T_PECK) * 1.6 + k / 3 + i * 0.2) % 1; setC(c.position.clone().add(V3((hash(k + i) - 0.5) * 0.5 * u, 0.1 + u * 0.3 - 1.8 * u * u, 0.25 + u * 0.3)), k + u * 7, 0.35); } });
        for (const [t0, k] of SHOT) if (ts > t0 && ts < t0 + 1.0) { const u = seg(ts, t0, t0 + 1.0); const [x, z, R] = FIELD[k]; for (let i = 0; i < 16; i++) { const a = i * 2.39; setC(V3(x + Math.cos(a) * u * (1.2 + hash(i)) * R, Math.max(0.05, R * 0.7 + (2.5 + hash(i) * 2) * u - 4.9 * u * u), z + Math.sin(a) * u * (1.2 + hash(i)) * R), i + u * 9, 0.9 * R + 0.3); } }
        chunks.count = n; chunks.instanceMatrix.needsUpdate = true; chunks.visible = n > 0; }
      // ---- mud blobs from the bucket ----
      { let n = 0; if (ts > 27.4 && ts < 28.4) { pail.updateMatrixWorld(true); const lip = pail.localToWorld(V3(0, 0, 0.14)); for (let i = 0; i < 30; i++) { const u = ((ts - 27.4) * 1.8 + i / 30) % 1; const a = hash(i) * 6.28; const tx = Math.cos(a) * (0.7 + hash(i + 2) * 0.6), tz2 = Math.sin(a) * (0.7 + hash(i + 2) * 0.6);
          const p = V3(lerp(lip.x, tx, u), lerp(lip.y, f.top - 0.2, u) + Math.sin(u * Math.PI) * 0.4, lerp(lip.z, tz2, u)); m4.compose(p, qq.identity(), V3(1, 1, 1).multiplyScalar(0.7 + hash(i) * 0.6)); mudB.setMatrixAt(n++, m4); } }
        mudB.count = n; mudB.instanceMatrix.needsUpdate = true; mudB.visible = n > 0; }
      // ---- shots: tracer + muzzle flash + sparks ----
      { tracer.visible = false; mflash.visible = false; let n = 0;
        for (const [t0, k] of SHOT.concat([[T_BULLET, -1]])) { if (ts > t0 - 0.1 && ts < t0) { s1.group.updateMatrixWorld(true); const a = rifle1.userData.muzzle.getWorldPosition(V3()); const b = k < 0 ? pk.localToWorld(hitP.clone()) : V3(FIELD[k][0], FIELD[k][2] * 0.7, FIELD[k][1]); const u = seg(ts, t0 - 0.1, t0); tracer.visible = true; tracer.position.copy(a.clone().lerp(b, u)); tracer.quaternion.setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize()); }
          if (ts > t0 - 0.12 && ts < t0 - 0.04) { s1.group.updateMatrixWorld(true); rifle1.userData.muzzle.getWorldPosition(mflash.position); mflash.visible = true; mflash.scale.setScalar(0.5); } }
        if (ts > T_BULLET && ts < T_BULLET + 0.45) { const u = seg(ts, T_BULLET, T_BULLET + 0.45); const o = pk.localToWorld(hitP.clone()); for (let i = 0; i < 30; i++) { const a = i * 2.39; m4.compose(V3(o.x + u * (0.3 + hash(i) * 0.6), o.y + Math.sin(a) * u * 0.5, o.z + Math.cos(a) * u * 0.4 + 0.05), qq.identity(), V3(1, 1, 1).multiplyScalar(1 - u)); sparks.setMatrixAt(n++, m4); } }
        for (const t0 of plates.length ? [34.05, 34.4, 34.75] : []) if (ts > t0 && ts < t0 + 0.25) { const u = seg(ts, t0, t0 + 0.25); hero.group.updateMatrixWorld(true); hammer.localToWorld(tmp.set(0, -0.24, 0.1)); for (let i = 0; i < 8 && n < 30; i++) { const a = i * 2.1; m4.compose(V3(tmp.x + Math.cos(a) * u * 0.3, tmp.y + Math.sin(a) * u * 0.3, tmp.z), qq.identity(), V3(1, 1, 1).multiplyScalar(1 - u)); sparks.setMatrixAt(n++, m4); } }
        sparks.count = n; sparks.instanceMatrix.needsUpdate = true; sparks.visible = n > 0; }
      // ---- grade ----
      grade.uniforms.time.value = t;
      const rw = t > T_RW0 && t < T_RW1 ? Math.sin(Math.PI * seg(t, T_RW0, T_RW1)) : 0; grade.uniforms.vhs.value = rw;
      const noAir = smooth(seg(ts, 12.6, 13.4)) * (1 - smooth(seg(ts, T_BREATH, 16.8))) * (cut ? 1 : 0);
      grade.uniforms.tint.value.set(1 + noAir * 0.06 + sunA * 0.06, 1 - noAir * 0.1 - sunA * 0.02, 1 - noAir * 0.1 - sunA * 0.08);
      grade.uniforms.sat.value = 1.12 - rw * 0.2; grade.uniforms.vignette.value = 0.3 + noAir * 0.35;
      const fl = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(t - tt) / w) * a;
      grade.uniforms.flash.value = fl(0.17, 0.08, 0.45) + fl(T_STAB1 + 0.02, 0.08, 0.3) + fl(T_RW1, 0.1, 0.5) + fl(T_BULLET + 0.02, 0.08, 0.35) + fl(T_WIN + 0.1, 0.1, 0.3) + SHOT.reduce((a, [t0]) => a + fl(t0, 0.06, 0.15), 0);
      grade.uniforms.flashCol.value.set(1, 1, 1);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = 0.004 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk2 = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk2 = Math.max(pk2, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.07 * pk2);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008 + (t > T_RW1 && t < T_JUMP ? Math.sin(t * 15) * 0.02 : 0)); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = [0.15, T_STAB1, T_STAB2, T_BULLET, T_IN].reduce((acc, b0) => acc + (t > b0 && t < b0 + 0.4 ? wobble(t, b0, 9, 8) * 0.04 : 0), 0) + SHOT.reduce((acc, [b0]) => acc + (ts > b0 && ts < b0 + 0.3 ? wobble(ts, b0, 10, 9) * 0.03 : 0), 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3) vel.set(0, 0); if (t > T_RW1 && t < T_JUMP) vel.multiplyScalar(0.3);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      if (QS.get('noshadow')) sun.castShadow = false; if (QS.get('nobloom')) bloom.enabled = false;
      composer.render();
      const shots = SHOT.map(([t0, k]) => [t0, V3(FIELD[k][0], FIELD[k][2] * 0.8, FIELD[k][1])]);
      hud.draw(t, cam, { ts, hero, s1, s2, teaser: tz, rw, tip: knifeTip.clone(), tip2: knifeTip2.clone(), pA: V3(FIELD[0][0], FIELD[0][2] * 0.9, FIELD[0][1] + FIELD[0][2] * 0.7), pB: V3(FIELD[1][0], FIELD[1][2] * 0.9, FIELD[1][1] + FIELD[1][2] * 0.7),
        stemTip: PK.stem.userData.tip.getWorldPosition(V3()), crows, cut, shots, plateP: V3(-0.9, 1.25, -0.6), hitP: pk.localToWorld(hitP.clone()) });
    },
  };
}
