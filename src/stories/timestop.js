// «Ты останавливаешь время» — cutaway city (dollhouse buildings along one street), plasticine characters, 9:16, 30 fps.
// Times = voice-over times (audio/timestop_voice.mp3). Time-stop look: a wave from the hero's watch turns the world cold-grey (shader patch
// on every material except the hero's), the world clock wt(t) pauses while the hero keeps moving.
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
import { TimeHUD } from './timestop_hud.js';
import * as MD from './timestop_models.js';
const { V3, sm, metal, box, cyl, shadowAll } = MD;

export const DURATION = 47.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);

// ---------- layout (open fronts at z = 0, back walls at z = -4, road z 2.2..9.5) ----------
const D = 4.0, SW = 0.06; // building depth, sidewalk / floor height
const B = { HOME: [-25, -16], SCHOOL: [-15, -5], SHOP: [-4, 4], BANK: [5, 13], APTS: [14, 21] };
const LV2 = 3.42; // home upstairs floor
const AP = [0.06, 3.22, 6.22]; // apartment floors
// ---------- time stops: press, start, end, centre ----------
const FZ = [
  { p: 0.85, s: 0.95, e: 5.1, c: [0.95, 1.0, 1.35] },
  { p: 7.7, s: 7.85, e: 9.85, c: [-20.9, 4.6, -2.7] },
  { p: 11.5, s: 11.6, e: 14.4, c: [-10.2, 1.0, -1.3] },
  { p: 18.45, s: 18.55, e: 27.25, c: [1.05, 1.0, -0.9] },
  { p: 29.9, s: 30.0, e: 31.45, c: [4.6, 1.0, 1.0] },
  { p: 34.15, s: 34.25, e: 36.55, c: [16.6, 1.0, 1.5] },
  { p: 36.85, s: 36.95, e: 38.3, c: [7.8, 1.0, -0.7] },
  { p: 38.7, s: 38.8, e: 40.55, c: [-7.6, 1.0, 1.3] },
  { p: 45.25, s: 45.35, e: 99, c: [-8.4, 1.0, 1.6] },
];
export const wt = (t) => { let w = t; for (const f of FZ) if (t > f.s) w -= Math.min(t, f.e) - f.s; return w; };
function fzState(t) { for (const f of FZ) if (t >= f.s && t < f.e + 0.4) { const grow = easeOut(seg(t, f.s, f.s + 0.8)); const r = t < f.e ? grow : 1 - easeIn(seg(t, f.e, f.e + 0.4));
  return { f, R: 0.2 + r * 48, ring: t < f.e ? 1 - seg(t, f.s + 0.35, f.s + 0.8) : 1 }; } return null; }
// moods
const dusk = (t) => smooth(seg(t, 15.25, 15.45)) * (1 - smooth(seg(t, 27.3, 27.5)));
const night = (t) => smooth(seg(t, 27.3, 27.5)) * (1 - smooth(seg(t, 31.5, 33.0)));
const dawn = (t) => Math.sin(Math.PI * seg(t, 31.5, 34.2));

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.02 }, sat: { value: 1.1 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 }, vigCol: { value: new THREE.Vector3(0, 0, 0) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs; uniform vec2 res; uniform vec3 tint, flashCol, vigCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; float vg = smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0))); c = mix(mix(vigCol, c, 1.0 - vignette), c, vg); c += (h(vUv*res)-0.5)*(grain + vhs * 0.08);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- key times ----------
const T_CAR = 0.62; // car hits the puddle (world time)
const T_TRIP = 0.55;
// ---------- camera: [t, pos, target, fov, ease] ----------
const ORB = { c: [0.9, 0.95, 1.6], r: 4.3, a0: -0.55, a1: 0.5, t0: 0.95, t1: 1.95 };
const orbPos = (u) => { const a = lerp(ORB.a0, ORB.a1, u); return [ORB.c[0] + Math.sin(a) * ORB.r, lerp(1.45, 2.05, u), ORB.c[2] + Math.cos(a) * ORB.r]; };
const CK = [
  [ORB.t1, orbPos(1), ORB.c, 46],
  [2.6, [-0.35, 1.25, 4.0], [0.6, 0.95, 1.0], 42],
  [3.35, [-0.25, 1.2, 3.8], [0.65, 0.95, 1.0], 42],
  [3.95, [2.95, 2.35, 3.9], [1.95, 1.0, 0.7], 42],
  [5.12, [3.05, 2.35, 3.7], [1.95, 1.0, 0.7], 41],
  [5.45, [1.7, 1.85, 5.8], [1.2, 0.8, 1.3], 46],
  [5.85, [-19.55, 5.0, 1.5], [-21.0, 4.25, -2.8], 44, 'whip'],
  [6.9, [-19.95, 4.9, 0.9], [-21.3, 4.2, -2.85], 42],
  [7.3, [-20.75, 4.6, -0.55], [-21.9, 4.2, -2.85], 40],
  [7.9, [-20.85, 4.6, -0.65], [-21.85, 4.2, -2.85], 40],
  [8.6, [-20.1, 5.05, 0.3], [-21.2, 4.2, -2.9], 42],
  [9.8, [-20.45, 4.85, -0.2], [-21.35, 4.2, -2.9], 40],
  [10.1, [-19.8, 4.95, 0.6], [-20.6, 4.35, -2.4], 44],
  [10.45, [-8.9, 1.75, 3.7], [-11.2, 1.0, -1.7], 44, 'whip'],
  [11.4, [-9.2, 1.65, 3.1], [-11.0, 1.0, -1.7], 42],
  [11.75, [-9.4, 1.45, 1.75], [-10.45, 0.95, -1.5], 40],
  [13.45, [-9.7, 1.45, 1.4], [-10.55, 1.0, -1.55], 40],
  [13.8, [-11.5, 1.55, 2.4], [-13.55, 1.25, -1.9], 44, 'whip'],
  [14.4, [-11.7, 1.55, 2.15], [-13.7, 1.25, -1.95], 44],
  [15.15, [-11.9, 1.5, 1.95], [-13.8, 1.3, -2.15], 42],
  [15.5, [-3.0, 0.55, 4.7], [-4.55, 1.0, 0.8], 46, 'whip'],
  [16.4, [-3.5, 0.6, 3.6], [-4.55, 1.05, 1.0], 42],
  [18.3, [-4.0, 0.72, 2.6], [-4.5, 1.08, 1.0], 36],
  [18.6, [2.7, 1.35, 1.9], [1.1, 0.95, -1.2], 42, 'whip'],
  [20.25, [2.45, 1.3, 1.45], [0.85, 0.9, -1.2], 40],
  [20.55, [2.2, 2.5, 3.4], [-0.5, 0.85, -1.4], 46, 'whip'],
  [23.5, [1.7, 2.0, 5.9], [-0.5, 0.8, 0.9], 46],
  [23.8, [5.4, 1.5, 6.9], [6.4, 0.85, 2.4], 46, 'whip'],
  [24.4, [5.6, 1.5, 6.9], [6.6, 0.85, 2.5], 46],
  [25.4, [10.4, 1.4, 7.4], [12.0, 0.8, 2.6], 46],
  [25.7, [9.9, 1.75, 2.6], [11.6, 1.1, -2.2], 44, 'whip'],
  [26.3, [9.8, 1.6, 2.2], [11.4, 1.0, -2.0], 42],
  [26.55, [13.5, 13.5, 11.5], [14.5, 0.5, 3.0], 50, 'whip'],
  [27.25, [18.5, 13.0, 11.5], [19.5, 0.5, 3.0], 50],
  [27.6, [4.75, 1.2, 4.6], [4.55, 0.8, 0.8], 42, 'whip'],
  [29.85, [4.6, 1.05, 3.25], [4.55, 0.8, 0.8], 38],
  [30.25, [4.2, 6.2, 15.5], [4.4, 0.9, -0.5], 48, 'whip'],
  [31.4, [4.2, 5.7, 14.6], [4.4, 0.9, -0.5], 48],
  [31.75, [4.85, 1.15, 3.6], [4.55, 1.0, 0.9], 40, 'whip'],
  [33.95, [4.65, 1.0, 2.95], [4.55, 1.05, 0.9], 38],
  [34.3, [17.4, 4.1, 10.6], [17.4, 3.5, -1.0], 46, 'whip'],
  [36.6, [17.2, 3.0, 9.2], [17.0, 2.5, -0.4], 46],
  [36.95, [9.7, 1.6, 4.1], [7.9, 1.0, -1.2], 44, 'whip'],
  [38.35, [9.4, 1.5, 3.6], [7.9, 0.9, -1.2], 44],
  [38.75, [-4.9, 0.9, 7.5], [-8.8, 0.9, 3.0], 46, 'whip'],
  [40.6, [-5.2, 0.95, 6.9], [-8.5, 0.9, 2.5], 46],
  [40.95, [-5.0, 1.0, 6.7], [-7.8, 0.8, 2.6], 46],
  [41.3, [-8.35, 0.45, 4.9], [-8.4, 1.3, 0.9], 44, 'whip'],
  [42.5, [-8.35, 0.6, 4.5], [-8.4, 1.38, 0.9], 42],
  [45.3, [-8.38, 0.75, 4.3], [-8.4, 1.42, 1.0], 41],
  [47.0, [-8.35, 1.45, 5.7], [-8.4, 1.0, 0.8], 44],
];
function camAt(t) {
  if (t < ORB.t0) { const u = smooth(seg(t, 0, ORB.t0)); const e = orbPos(0); return [t, [lerp(-0.6, e[0], u), lerp(2.2, e[1], u), lerp(8.0, e[2], u)], [lerp(0.7, ORB.c[0], u), 0.95, lerp(1.6, ORB.c[2], u)], 44]; }
  if (t < ORB.t1) { const u = smoother(seg(t, ORB.t0, ORB.t1)); const s0 = orbPos(0); const p = orbPos(u); const k = smooth(seg(t, ORB.t0, ORB.t0 + 0.15)); return [t, p, ORB.c, 44]; }
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const BEATS = [0.95, 7.0, 7.85, 11.6, 14.45, 17.5, 18.55, 24.45, 26.35, 30.0, 31.75, 34.25, 36.55, 38.3, 40.55, 41.3, 45.35];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe0f0, 40, 140);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);
  const FZU = { fz: { value: 0 }, fzC: { value: new THREE.Vector3() }, fzR: { value: 0 }, fzRing: { value: 0 } };

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5a9ae8) }, hor: { value: new THREE.Color(0xdcecfa) }, night: { value: 0 }, frz: { value: 0 }, cloudC: { value: new THREE.Color(0xffffff) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor, cloudC; uniform float night, frz; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.5+0.06,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.65)); vec2 q = vP.xz/(vP.y+0.25)*1.6; float cl = fbm(q + vec2(3.0, 1.0)); c = mix(c, cloudC, smoothstep(0.52,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.7);
        vec2 sp = floor(vP.xy*260.0 + vP.z*17.0); float st = step(0.996, n(sp)) * smoothstep(0.05, 0.3, vP.y); c += vec3(st) * night * 0.9;
        float L = dot(c, vec3(0.299,0.587,0.114)); c = mix(c, vec3(L)*vec3(0.82,0.93,1.12)+vec3(0.02,0.03,0.06), frz*0.88); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0xb0a890, 1.0); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35; }
  const SUN_D = V3(-9, 16, 14).normalize();
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.4); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 80 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55); fill.position.set(6, 4, 20); scene.add(fill);
  const roomL = new THREE.PointLight(0xffe0b0, 0, 9, 1.4); scene.add(roomL);
  const lampL = new THREE.PointLight(0xffc870, 0, 8, 1.3); lampL.position.set(3.0, 3.85, 2.75); scene.add(lampL);
  const fireL = new THREE.PointLight(0xff7a2a, 0, 10, 1.2); fireL.position.set(18, 4.6, -1.5); scene.add(fireL);

  // ---------- street ----------
  const G = new THREE.Group(); scene.add(G);
  { const at = MD.asphaltTex(); at.repeat.set(30, 3); const road = new THREE.Mesh(new THREE.PlaneGeometry(160, 7.3), new THREE.MeshStandardMaterial({ map: at, roughness: 0.9 })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0, 5.85); G.add(road);
    const pt = MD.pavingTex(); pt.repeat.set(80, 1.1); const swM = new THREE.MeshStandardMaterial({ map: pt, roughness: 0.85 });
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(160, SW, 2.2), swM); s1.position.set(0, SW / 2, 1.1); G.add(s1); const s2 = s1.clone(); s2.position.z = 10.6; G.add(s2);
    const curbM = sm(0xd8d4cc); box(G, 160, SW + 0.02, 0.16, curbM, 0, (SW + 0.02) / 2, 2.2); box(G, 160, SW + 0.02, 0.16, curbM, 0, (SW + 0.02) / 2, 9.5);
    const lineM = sm(0xf4f4f0, { roughness: 0.7 }); for (let x = -78; x < 80; x += 3) box(G, 1.6, 0.012, 0.13, lineM, x, 0.006, 5.85);
    for (let k = 0; k < 9; k++) box(G, 0.42, 0.012, 7.0, lineM, -9.6 + 0.24 + k * 0.5, 0.007, 5.85); // zebra
    const back = new THREE.Mesh(new THREE.PlaneGeometry(160, 60), sm(0x8a9a6a, { roughness: 1 })); back.rotation.x = -Math.PI / 2; back.position.set(0, -0.01, -30); G.add(back);
    const yard = new THREE.Mesh(new THREE.PlaneGeometry(160, 60), sm(0x9a9488, { roughness: 1 })); yard.rotation.x = -Math.PI / 2; yard.position.set(0, -0.005, 41.5); G.add(yard); }
  // puddle (opener)
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshStandardMaterial({ color: 0x5a6a7a, roughness: 0.03, metalness: 0.7 })); puddle.rotation.x = -Math.PI / 2; puddle.scale.set(1.2, 0.55, 1); puddle.position.set(0.6, 0.004, 2.95); G.add(puddle);

  // ---------- buildings ----------
  const BLD = new THREE.Group(); scene.add(BLD);
  const brickT = (seed, base) => { const b = TX.brick(seed, base); b.map.repeat.set(2, 2); b.bump.repeat.set(2, 2); return new THREE.MeshStandardMaterial({ map: b.map, bumpMap: b.bump, bumpScale: 1.5, roughness: 0.85 }); };
  const wallM = (tex, rx, ry) => { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }); };
  const plank = TX.planks(4); const planksM = (rx) => { const t = plank.map.clone(); t.needsUpdate = true; t.repeat.set(rx, 1.5); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 }); };
  const tileM = (c1, c2, r) => { const t = MD.tileTex(c1, c2); t.repeat.set(r, r * 0.5); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 }); };
  const home = MD.makeBuilding(...B.HOME, D, [{ h: 3.2, wall: wallM(MD.wallpaper('#f2e6c8', '#e8d8b0', 2), 3, 1), floor: planksM(3) }, { h: 3.2, wall: wallM(MD.wallpaper('#cfe6f8', '#b8d6f0', 3), 3, 1), floor: planksM(3) }], { ext: brickT(1, [170, 80, 60]), roofCol: 0x5a4a44 });
  const school = MD.makeBuilding(...B.SCHOOL, D, [{ h: 3.8, wall: wallM(MD.paintTex('#d8ecd0', 5), 1, 1), floor: tileM('#c8b8a0', '#b8a890', 6) }], { ext: brickT(2, [190, 140, 90]) });
  const shop = MD.makeBuilding(...B.SHOP, D, [{ h: 3.8, wall: wallM(MD.paintTex('#f8f4ec', 6), 1, 1), floor: tileM('#f0f0f0', '#d8dce4', 6) }], { ext: brickT(3, [120, 130, 150]) });
  const bank = MD.makeBuilding(...B.BANK, D, [{ h: 4.2, wall: wallM(MD.paintTex('#efe6d2', 7), 1, 1), floor: tileM('#efe8da', '#3a3a3e', 7) }], { ext: sm(0xe8e0d0), roofCol: 0x8a8070 });
  const apts = MD.makeBuilding(...B.APTS, D, [{ h: 3.0, wall: wallM(MD.paintTex('#e8e0f0', 8), 1, 1), floor: planksM(2.5) }, { h: 3.0, wall: wallM(MD.wallpaper('#f8e0d0', '#f0d0bc', 9), 2.5, 1), floor: planksM(2.5) }, { h: 3.0, wall: wallM(MD.wallpaper('#e0f0e0', '#cce4cc', 10), 2.5, 1), floor: planksM(2.5) }], { ext: brickT(4, [150, 75, 55]) });
  BLD.add(home, school, shop, bank, apts);
  const sign = (txt, w, h, bg, fg, x, y, z = 0.12) => { const s = MD.makeSign(txt, w, h, bg, fg); s.position.set(x, y, z); BLD.add(s); return s; };
  sign('ШКОЛА', 3.0, 0.7, '#2f6ad8', '#ffffff', -10, 3.8 + 0.75); sign('ПРОДУКТЫ', 3.8, 0.75, '#e8302a', '#ffffff', 0, 3.8 + 0.78); sign('БАНК', 3.0, 0.8, '#1f3a2a', '#ffd21f', 9, 4.2 + 0.8);
  // windows
  const win = (x, y, z, w = 1.2, h = 1.1) => { const m = MD.makeWindow(w, h); m.position.set(x, y, z); BLD.add(m); return m; };
  const windows = [win(-20.3, LV2 + 1.55, -3.98, 1.3, 1.2), win(-22.8, 1.6, -3.98), win(-18.4, 1.6, -3.98), win(-12.3, 2.0, -3.98, 1.5, 1.3), win(-7.6, 2.0, -3.98, 1.5, 1.3), win(15.6, AP[1] + 1.5, -3.98), win(19.6, AP[1] + 1.5, -3.98), win(17.5, AP[2] + 1.5, -3.98), win(15.8, 1.5, -3.98), win(19.5, 1.5, -3.98)];
  // skyline + background trees
  { const r = rng(5); const cols = [0xb8c4d4, 0xc8bcb0, 0xa8b8c8, 0xd0c8bc]; const skyW = [];
    const wt2 = canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let y = 20; y < h; y += 48) for (let x = 16; x < w; x += 48) { g.fillStyle = '#5a6a80'; g.fillRect(x, y, 26, 30); } }, [1, 1]);
    for (let i = 0; i < 26; i++) { const w = 5 + r() * 7, h = 8 + r() * 20, x = -70 + i * 5.6 + r() * 3, z = -10 - r() * 18; const t = wt2.clone(); t.needsUpdate = true; t.repeat.set(w / 4, h / 8);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 5), new THREE.MeshStandardMaterial({ color: cols[i % 4], map: t, roughness: 0.9, emissive: 0xffd890, emissiveMap: null, emissiveIntensity: 0 })); m.position.set(x, h / 2, z); BLD.add(m); skyW.push(m.material); }
    for (let i = 0; i < 16; i++) { const tr = MD.makeTreeR(3.2 + r() * 1.5, 30 + i); tr.position.set(-60 + i * 8 + r() * 3, 0, -6 - r() * 3); BLD.add(tr); }
    for (const [x, z] of [[-27, 1.2], [23, 1.2], [-31, 1.4], [27, 1.0]]) { const tr = MD.makeTreeR(4.2, 70 + x); tr.position.set(x, SW, z); BLD.add(tr); } }
  const lamps = [-20, -12, -2.6, 3.0, 13.5, 22].map((x) => { const l = MD.makeLamp(); l.position.set(x, SW, 1.95); l.rotation.y = 0; BLD.add(l); return l; });
  { const h = MD.makeHydrant(); h.position.set(-6.3, SW, 1.7); BLD.add(h); const b = MD.makeBench(); b.position.set(-17.6, SW, 1.0); BLD.add(b); }

  // ---------- home interior ----------
  const bed = MD.makeBed(); bed.position.set(-21, LV2, -2.95); BLD.add(bed);
  { bed.userData.blanket.geometry.dispose(); bed.userData.blanket.geometry = MD.RB(1.45, 0.32, 1.08, 0.1); bed.userData.blanket.position.set(0.28, 0.75, 0); }
  const nst = MD.makeNightstand(); nst.position.set(-22.5, LV2, -3.0); BLD.add(nst);
  const alarm = MD.makeAlarm(); alarm.position.set(-22.48, LV2 + 0.55, -2.92); alarm.rotation.y = 0.5; scene.add(alarm);
  { const wd = new THREE.Group(); box(wd, 1.3, 2.2, 0.6, sm(0xd8b080, { roughness: 0.6 }), 0, 1.1, 0, 0.03); box(wd, 0.02, 2.0, 0.02, sm(0x8a6a4a), 0, 1.1, 0.31); for (const s of [-1, 1]) cyl(wd, 0.02, 0.02, 0.2, metal(0xd8b040), s * 0.08, 1.2, 0.33, 8); shadowAll(wd); wd.position.set(-17.2, LV2, -3.55); BLD.add(wd);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), sm(0xe86a5a, { roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.scale.y = 0.6; rug.position.set(-19.2, LV2 + 0.01, -1.6); BLD.add(rug);
    const pst = MD.makePoster('КОСМОС', '★', '#1a2a5a', '#ffd21f', 0.7, 0.95); pst.position.set(-18.2, LV2 + 1.7, -3.98); BLD.add(pst);
    const dsk = MD.makeDesk(0xffffff); dsk.position.set(-23.6, LV2, -3.5); BLD.add(dsk); const bk = MD.makeBook(0xe8302a); bk.position.set(-23.7, LV2 + 0.71, -3.5); BLD.add(bk);
    // downstairs living room
    const sofa = new THREE.Group(); box(sofa, 2.0, 0.45, 0.8, sm(0x5a8ad8), 0, 0.3, 0, 0.08); box(sofa, 2.0, 0.6, 0.25, sm(0x5a8ad8), 0, 0.65, -0.3, 0.08); for (const s of [-1, 1]) box(sofa, 0.25, 0.55, 0.8, sm(0x5a8ad8), s * 0.95, 0.45, 0, 0.08); shadowAll(sofa); sofa.position.set(-21, SW, -3.3); BLD.add(sofa);
    const tv = new THREE.Group(); box(tv, 1.2, 0.5, 0.4, sm(0x8a6a4a), 0, 0.25, 0, 0.02); box(tv, 1.1, 0.65, 0.06, sm(0x1a1a1a), 0, 0.85, 0, 0.02); shadowAll(tv); tv.position.set(-23.5, SW, -2.0); tv.rotation.y = 0.9; BLD.add(tv); }

  // ---------- classroom ----------
  const board = MD.makeBoard(2.6, 1.25); board.position.set(-14.74, 1.65, -2.0); board.rotation.y = Math.PI / 2; BLD.add(board);
  const drawBoard = (p) => { const { c, t } = board.userData; const g = c.getContext('2d'); const w = c.width, h = c.height; g.fillStyle = '#2f4a3a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,0.03)'; g.beginPath(); g.ellipse((i * 137) % w, (i * 71) % h, 60, 20, i, 0, 7); g.fill(); }
    g.fillStyle = '#f4f4ec'; g.font = '800 70px Mont'; g.textBaseline = 'middle'; g.fillText('x² + 5x + 6 = 0', 40, 70); g.font = '800 60px Mont'; g.fillText('x = ?', 700, 70);
    const lines = ['D = 25 − 24 = 1', 'x₁ = (−5 + 1) / 2 = −2', 'x₂ = (−5 − 1) / 2 = −3', 'ОТВЕТ: −2; −3 ✓']; g.font = '800 54px Mont';
    lines.forEach((ln, i) => { const k = clamp(p * lines.length - i); if (k <= 0) return; g.save(); g.beginPath(); g.rect(30, 130 + i * 75 - 40, 40 + k * 900, 80); g.clip(); g.fillStyle = i === 3 ? '#ffe07a' : '#f4f4ec'; g.fillText(ln, 40, 130 + i * 75); g.restore(); });
    t.needsUpdate = true; };
  drawBoard(0);
  const tdesk = MD.makeDesk(0x9a6a3a); tdesk.position.set(-12.9, SW, -3.25); BLD.add(tdesk); { const bk = MD.makeBook(0x2aa84a); bk.position.set(-12.7, SW + 0.71, -3.25); BLD.add(bk); const bk2 = MD.makeBook(0xe8302a); bk2.position.set(-12.7, SW + 0.76, -3.25); bk2.rotation.y = 0.3; BLD.add(bk2); }
  const desks = [[-10.75, -1.5], [-10.75, -3.1], [-8.3, -2.3]].map(([x, z]) => { const d = MD.makeDesk(0xd8b080); d.position.set(x, SW, z); d.rotation.y = Math.PI / 2; BLD.add(d); const st = MD.makeStool(); st.position.set(x + 0.55, SW, z); st.rotation.y = -Math.PI / 2; BLD.add(st); return d; });
  const cpost = MD.makePoster('ПОДПИШИСЬ!', '★ ★ ★', '#ffd21f', '#1a1a1a', 0.9, 0.7); cpost.position.set(-6.4, 2.0, -3.98); BLD.add(cpost);
  const cpost2 = MD.makePoster('2 × 2 = 4', null, '#ffffff', '#2f6ad8', 0.8, 0.6); cpost2.position.set(-9.9, 2.6, -3.98); BLD.add(cpost2);
  const wclock = (() => { const g = new THREE.Group(); const f = new THREE.Mesh(new THREE.CircleGeometry(0.28, 32), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.lineWidth = 14; c.strokeStyle = '#1a1a1a'; c.stroke(); c.fillStyle = '#1a1a1a'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.beginPath(); c.arc(128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96, 8, 0, 7); c.fill(); } }) })); g.add(f);
    const hands = [[0.15, 0.03], [0.22, 0.018]].map(([L, w]) => { const p = new THREE.Group(); p.position.z = 0.01; g.add(p); box(p, w, L, 0.01, sm(0x111111), 0, L / 2, 0); return p; }); g.userData.hands = hands; g.position.set(-8.6, 3.05, -3.97); BLD.add(g); return g; })();
  const shelfB = new THREE.Group(); { box(shelfB, 1.4, 1.8, 0.4, sm(0x9a6a3a), 0, 0.9, 0, 0.02); for (let k = 0; k < 3; k++) for (let i = 0; i < 8; i++) { const bk = box(shelfB, 0.12, 0.38, 0.3, sm([0xe8302a, 0x2f6ad8, 0xffc020, 0x2aa84a][(i + k) % 4]), -0.55 + i * 0.155, 0.35 + k * 0.55, 0.04); bk.rotation.z = (hash(i + k * 9) - 0.5) * 0.1; } shadowAll(shelfB); } shelfB.position.set(-6.1, SW, -3.7); BLD.add(shelfB);

  // ---------- shop ----------
  [[-2.6, 2.4, 'chips', 1], [-0.05, 2.4, 'mix', 2], [2.5, 2.4, 'cola', 3]].forEach(([x, w, kind, sd]) => { const s = MD.makeShopShelf(w, sd, kind); s.position.set(x, SW, -3.95); BLD.add(s); });
  const checkout = MD.makeCheckout(); checkout.position.set(1.65, SW, -2.0); BLD.add(checkout); checkout.remove(checkout.userData.rack);
  const gumStand = new THREE.Group(); { cyl(gumStand, 0.03, 0.03, 0.62, metal(0x9a9aa0), 0, 0.31, 0, 8); box(gumStand, 0.36, 0.03, 0.3, metal(0x9a9aa0), 0, 0.015, 0); const rack = checkout.userData.rack; rack.position.set(0, 0.6, 0); rack.scale.setScalar(0.8); gumStand.add(rack); } gumStand.position.set(0.4, SW, -1.0); scene.add(gumStand);
  const gumTaken = checkout.userData.gums[8]; // top-right pack
  const kassa = MD.makeSign('КАССА', 0.9, 0.3, '#2aa84a', '#ffffff'); kassa.position.set(1.65, 2.6, -2.0); BLD.add(kassa);
  const shopPoster = MD.makePoster('СКИДКИ!', '−50%', '#e8302a', '#ffffff', 0.8, 0.9); shopPoster.position.set(-3.5, 2.6, -2.5); shopPoster.rotation.y = Math.PI / 2; BLD.add(shopPoster);
  const carts = [0, 1, 2].map((i) => { const c = MD.makeCart(i + 1); scene.add(c); return c; });
  const emptyCarts = [0, 1].map(() => { const c = MD.makeCart(0); scene.add(c); return c; }); emptyCarts[0].position.set(-3.3, SW, -1.6); emptyCarts[0].rotation.y = 0.3; emptyCarts[1].position.set(-3.1, SW, -0.9); emptyCarts[1].rotation.y = 0.2;

  // ---------- bank ----------
  const counter = MD.makeBankCounter(3.4); counter.position.set(7.4, SW, -3.05); BLD.add(counter);
  { const part = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, D), [sm(0xc8c0b0), sm(0xd8d0c0), sm(0xe8e2d6), sm(0xe8e2d6), sm(0xe8e2d6), sm(0xd8d0c0)]); part.position.set(10.45, 2.1, -D / 2 - 0.0); part.scale.z = 0.62; part.position.z = -D + D * 0.31; part.castShadow = true; part.receiveShadow = true; BLD.add(part); }
  const vdoor = MD.makeVaultDoor(); vdoor.position.set(10.25, 1.4, -1.05); vdoor.rotation.y = -Math.PI / 2 + 0.25; vdoor.scale.setScalar(0.8); BLD.add(vdoor);
  { const vfloor = new THREE.Mesh(new THREE.PlaneGeometry(2.3, D), sm(0x7a7a80)); vfloor.rotation.x = -Math.PI / 2; vfloor.position.set(11.75, SW + 0.005, -D / 2); BLD.add(vfloor);
    for (let k = 0; k < 3; k++) { box(BLD, 2.0, 0.05, 0.5, metal(0x8a8a90), 11.8, 0.8 + k * 0.8, -3.7); const gd = MD.makeGold(); gd.position.set(11.4, 0.85 + k * 0.8, -3.65); BLD.add(gd); const gd2 = MD.makeGold(); gd2.position.set(12.2, 0.85 + k * 0.8, -3.65); BLD.add(gd2); }
    for (const [x, z] of [[11.2, -2.6], [11.8, -2.4], [12.3, -2.7], [11.5, -1.9], [12.2, -1.8]]) { const bg = MD.makeMoneyBag(0.9); bg.position.set(x, SW, z); bg.rotation.y = x * 3; BLD.add(bg); }
    for (const x of [5.6, 9.9]) { const c = MD.makeColumn(4.2); c.position.set(x, SW, -0.35); BLD.add(c); }
    const bpost = MD.makePoster('ВКЛАДЫ 5%', '$', '#1f3a2a', '#ffd21f', 0.8, 0.9); bpost.position.set(6.2, 2.4, -3.98); BLD.add(bpost); }
  const vaultBags = [0, 1].map(() => { const b = MD.makeMoneyBag(0.75); scene.add(b); return b; });
  const robBags = [0, 1].map(() => { const b = MD.makeMoneyBag(0.75); scene.add(b); return b; });

  // ---------- apartments (fire) ----------
  { const sofa2 = new THREE.Group(); box(sofa2, 1.8, 0.45, 0.8, sm(0x8a5a3a), 0, 0.3, 0, 0.08); box(sofa2, 1.8, 0.6, 0.25, sm(0x8a5a3a), 0, 0.65, -0.3, 0.08); shadowAll(sofa2); sofa2.position.set(17.6, AP[1], -3.3); BLD.add(sofa2);
    const tb = MD.makeDesk(0x9a6a3a); tb.position.set(19.6, AP[1], -2.2); BLD.add(tb); const bd = MD.makeBed(); bd.position.set(18.2, AP[2], -3.0); BLD.add(bd);
    const pic = MD.makePoster('★', null, '#ffffff', '#e8302a', 0.6, 0.5); pic.position.set(16.0, AP[1] + 1.7, -3.98); BLD.add(pic);
    const shelfA = shelfB.clone(); shelfA.position.set(15.2, AP[2], -3.7); BLD.add(shelfA); const sofa3 = sofa2.clone(); sofa3.position.set(16.4, SW, -3.3); BLD.add(sofa3); }
  const flameT = MD.makeFlameTex();
  const FLAMES = [[17.8, AP[1], -3.0, 1.2], [18.8, AP[1], -1.8, 1.0], [20.0, AP[1], -2.8, 1.3], [19.7, AP[1], -0.8, 0.9], [15.6, AP[2], -2.6, 1.2], [16.8, AP[2], -1.4, 1.0], [18.3, AP[2], -2.4, 1.4], [19.8, AP[2], -1.6, 1.1], [17.4, AP[2], -3.4, 1.0], [20.3, AP[1], -3.4, 1.0]];
  const flames = []; FLAMES.forEach(([x, y, z, s], i) => { for (let k = 0; k < 3; k++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); sp.userData = { x: x + (k - 1) * 0.25 * s, y, z: z + (k - 1) * 0.1, s: s * (k === 1 ? 1.25 : 0.85), ph: hash(i * 3 + k) * 6 }; scene.add(sp); flames.push(sp); } });

  // ---------- vehicles ----------
  const blueCar = MD.makeCar(0x2f6ad8); scene.add(blueCar);
  const redCar = MD.makeCar(0xd8302a); scene.add(redCar);
  const sport = MD.makeCar(0xffc020, { sport: true, L: 3.9, W: 1.8 }); scene.add(sport);
  const parked = [[-13.5, 0x7ac040], [16.5, 0xf4f4f4], [-28, 0x8a3ad8]].map(([x, c]) => { const v = MD.makeCar(c); v.position.set(x, 0, 7.6); v.rotation.y = Math.PI; scene.add(v); return v; });
  const seatBags = [0, 1, 2].map(() => { const b = MD.makeMoneyBag(0.6); sport.add(b); return b; }); seatBags.forEach((b, i) => b.position.set(-0.3 + i * 0.25 - 0.1, 0.78, -0.38 + (i % 2) * 0.1));

  // ---------- loot pile (shame) ----------
  const LOOT = new THREE.Group(); scene.add(LOOT);
  const pileBags = []; [[4.45, 0.95, 0], [4.85, 0.9, 0.3], [4.6, 0.55, 0.9], [5.25, 1.15, 1.6], [4.0, 1.25, 2.2], [5.35, 0.55, 2.8]].forEach(([x, z, r]) => { const b = MD.makeMoneyBag(1.0); b.position.set(x, SW, z); b.rotation.y = r; LOOT.add(b); pileBags.push(b); });
  const pileGold = MD.makeGold(); pileGold.position.set(3.75, SW, 0.7); LOOT.add(pileGold);
  const pileGum = MD.makeGum(); pileGum.position.set(4.05, SW + 0.02, 1.35); pileGum.rotation.x = -Math.PI / 2; LOOT.add(pileGum);

  // ---------- props in hands / air ----------
  const cup = MD.makeCup(); scene.add(cup); const donut = MD.makeDonut(); scene.add(donut);
  const openBook = MD.makeOpenBook(0.95); scene.add(openBook);
  const bookStack = []; for (let i = 0; i < 8; i++) { const b = MD.makeBook([0x2f6ad8, 0xe8302a, 0x2aa84a, 0xffc020, 0x8a3ad8][i % 5], i === 0 ? 'УЧЕБНИК' : null, 1.05); scene.add(b); bookStack.push(b); }
  const chalk = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.07, 6), sm(0xffffff)); scene.add(chalk);
  const ropes = [MD.makeRope(), MD.makeRope()]; ropes.forEach((r) => scene.add(r));
  const pigeons = [0, 1, 2, 3].map(() => { const p = MD.makePigeon(); scene.add(p); return p; });
  const PIG = [[3.0, 1.15, 0.36, -0.6], [3.45, 1.6, 0.42, 0.3], [3.9, 1.05, 0.31, -0.2], [2.7, 1.75, 0.47, 0.5]]; // x, z, takeoff, side
  // splash droplets + coffee drops
  const waterM = new THREE.MeshPhysicalMaterial({ color: 0xbfe2ff, roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.8, clearcoat: 1 });
  const NDROP = 260; const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), waterM, NDROP); drops.frustumCulled = false; scene.add(drops);
  const DROP = []; { const r = rng(12); for (let i = 0; i < NDROP; i++) { const ox = 0.6 + (r() - 0.5) * 1.8; DROP.push({ o: V3(ox, 0.02, 2.5 + r() * 0.5), v: V3(0.5 + r() * 1.8, 1.6 + r() * 2.6, -(0.6 + r() * 1.6)), t0: T_CAR + (ox - 0.6) / 8 + r() * 0.04, s: 0.008 + r() * 0.02 }); } }
  const coffeeM = sm(0x6a3a1a, { roughness: 0.15 }); const cdrops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), coffeeM, 12); cdrops.frustumCulled = false; scene.add(cdrops);
  // generic particles
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; for (let i = 0; i < 80; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, transparent: true, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const billM = new THREE.MeshStandardMaterial({ color: 0x8ad87a, roughness: 0.7, side: THREE.DoubleSide, map: canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#9ae08a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a7a3a'; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = '#2a7a3a'; g.font = '800 40px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', w / 2, h / 2); }) });
  const bills = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.08), billM, 60); bills.frustumCulled = false; scene.add(bills);
  const confM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide }); const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.035), confM, 160); conf.frustumCulled = false; { const cc = [0xffd21f, 0xe8302a, 0x2f6ad8, 0x2aa84a, 0xff5aa8]; for (let i = 0; i < 160; i++) conf.setColorAt(i, new THREE.Color(cc[i % 5])); } scene.add(conf);

  // ---------- characters ----------
  const people = [];
  const mk = (o, sc) => { const c = new Char3D({ smooth: true, ...o }); c.group.scale.setScalar(sc); c.sc = sc; scene.add(c.group); people.push(c); return c; };
  const hero = mk({ coat: '#2f8fe8', pants: '#2a3550', shoes: '#f4f4f4', sole: '#cfcfcf', coatLen: 0, hair: '#5a2d1a', skin: '#f2c49b', shoeStripe: '#e8302a' }, 0.74);
  const cop = mk({ coat: '#2a3a6a', pants: '#1f2a4a', shoes: '#1a1a1a', sole: '#111111', hat: 'peaked', hatColor: '#1f2a4a', coatLen: 0.22, buttons: '#e8c040', mustache: '#4a2a1a', skin: '#f0bc94', cuff: '#1f2a4a' }, 0.9);
  const biz = mk({ coat: '#5a6070', pants: '#4a505e', shoes: '#2a1a14', coatLen: 0.3, hair: '#2a2a2a', skin: '#e8b890', cuff: '#ffffff' }, 0.88);
  const teacher = mk({ coat: '#f6f0fa', pants: '#2a3a6a', skirt: '#2a3a6a', hair: '#7a3a1a', skin: '#f6cfae', shoes: '#8a1a2a', sole: '#3a0a10', coatLen: 0, cuff: '#f6f0fa' }, 0.86);
  const st1 = mk({ coat: '#e8a020', pants: '#3a3a5a', hair: '#2a1a10', coatLen: 0, skin: '#e8b890' }, 0.72);
  const st2 = mk({ coat: '#7ac040', pants: '#5a3a8a', skirt: '#5a3a8a', hair: '#c89040', coatLen: 0 }, 0.7);
  const cashier = mk({ coat: '#2aa84a', pants: '#2a2a3a', hair: '#c84a2a', skin: '#f2c49b', coatLen: 0.1, skirt: '#2a2a3a' }, 0.85);
  const robs = [0, 1].map((i) => mk({ coat: '#2a2a30', pants: '#1a1a20', shoes: '#111111', sole: '#0a0a0a', hat: 'flatcap', hatColor: '#141418', coatLen: 0, skin: '#e8b890', patches: [[0, 0.5, 0.36, 0.06, '#e8e8e8'], [0, 0.34, 0.38, 0.06, '#e8e8e8'], [0, 0.18, 0.4, 0.06, '#e8e8e8']] }, 0.88));
  const granny = mk({ coat: '#b89ad8', pants: '#7a5aa8', skirt: '#7a5aa8', hair: '#e4e4e4', skin: '#f0c8a8', coatLen: 0, shoes: '#5a3a2a' }, 0.8);
  const kid = mk({ coat: '#ffd21f', pants: '#2f6ad8', hair: '#8a4a1a', coatLen: 0, skin: '#f2c49b' }, 0.56);
  // accessories
  box(biz.spine, 0.07, 0.36, 0.02, sm(0xd8302a), 0, 0.42, 0.16); box(biz.spine, 0.12, 0.05, 0.03, sm(0xffffff), 0, 0.62, 0.15);
  { const hairM = teacher.M.hair; const lh = new THREE.Mesh(MD.RB(0.62, 0.62, 0.26, 0.12), hairM); lh.position.set(0, 0.2, -0.17); teacher.head.add(lh); }
  const glasses = (ch, col = 0x1a1a1a) => { const g = new THREE.Group(); for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.013, 8, 24), sm(col)); r.position.set(s * 0.125, 0, 0); g.add(r); } box(g, 0.08, 0.015, 0.015, sm(col), 0, 0.02, 0); g.position.set(0, 0.29, 0.3); ch.head.add(g); return g; };
  glasses(teacher, 0x8a1a2a); glasses(granny, 0x5a4a3a);
  { const bun = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 14), granny.M.hair); bun.position.set(0, 0.62, -0.12); granny.head.add(bun); }
  { const ap = box(cashier.spine, 0.38, 0.5, 0.02, sm(0xf4f4f0), 0, 0.22, 0.17); const cap = new THREE.Mesh(new THREE.SphereGeometry(0.33, 24, 10, 0, Math.PI * 2, 0, 1.0), sm(0x2aa84a)); cap.position.set(0, 0.36, -0.02); cashier.head.add(cap); }
  const robMasks = robs.map((r) => { const m = MD.makeMask(); m.material = m.material.clone(); m.material.color = new THREE.Color(0x222222); m.position.y = 0.3; r.head.add(m); return m; });
  // hero gear
  const watch = MD.makeWatch(); hero.elbows[1].add(watch); watch.position.set(0, -0.24, 0); watch.rotation.y = Math.PI;
  const cape = MD.makeCape(); hero.spine.add(cape); cape.position.set(0, 0.64, -0.13);
  const mask = MD.makeMask(); mask.position.y = 0.3; hero.head.add(mask);
  const horns = new THREE.Group(); { const hm = new THREE.MeshStandardMaterial({ color: 0xe0262a, roughness: 0.45 });
    for (const sd of [-1, 1]) { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.26, 18), hm); c.position.y = 0.12; c.castShadow = true; g.add(c);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 10), hm); g.add(b); g.position.set(sd * 0.2, 0.56, 0.08); g.rotation.set(0.25, 0, -sd * 0.45); horns.add(g); } }
  hero.head.add(horns); horns.visible = false;
  const emblem = MD.makeEmblem(); emblem.position.set(0, 0.42, 0.158); hero.spine.add(emblem);
  // plasticine look
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial || o.material.side === THREE.DoubleSide || o.parent === watch || o === watch) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const holdIn = (obj, ch, i, rx = -Math.PI / 2, pos = [0, -0.045, -0.02]) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(...pos); };

  // ---------- merge statics, freeze patch ----------
  const mergeStatic = (root) => { root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(); const byMat = new Map(); const kill = [];
    root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.userData.keep || !o.visible) return; let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.morphAttributes = {};
      const e = byMat.get(o.material) || { geos: [], cast: false }; e.geos.push(g); e.cast = e.cast || o.castShadow; byMat.set(o.material, e); kill.push(o); });
    for (const o of kill) o.parent.remove(o);
    for (const [mat, e] of byMat) { const m = new THREE.Mesh(mergeGeometries(e.geos), mat); m.castShadow = e.cast; m.receiveShadow = true; root.add(m); } };
  board.traverse((o) => (o.userData.keep = true)); wclock.traverse((o) => (o.userData.keep = true)); lamps.forEach((l) => l.traverse((o) => { if (o.material === l.userData.bulb) o.userData.keep = true; })); windows.forEach((w) => (w.userData.glass.userData.keep = true));
  mergeStatic(BLD); mergeStatic(G);
  // keep-colour objects: the hero and the things he takes
  const keepColor = (obj) => { const cache = new Map(); obj.traverse((o) => { if (!o.isMesh) return; const conv = (m) => { if (!cache.has(m)) { const c = m.clone(); c.userData.noFreeze = true; cache.set(m, c); } return cache.get(m); }; o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material); }); };
  hero.group.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => (m.userData.noFreeze = true)); });
  [cup, donut, sport, ...carts, openBook, ...bookStack, chalk, ...vaultBags, gumTaken, ...ropes].forEach(keepColor);
  const patched = new Set();
  const patchFreeze = (mat) => { if (!mat || patched.has(mat) || mat.userData.noFreeze || mat.isShaderMaterial || mat.isSpriteMaterial || mat.isPointsMaterial) return; patched.add(mat);
    mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, FZU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFzW;').replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 fzp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          fzp = instanceMatrix * fzp;
        #endif
        vFzW = (modelMatrix * fzp).xyz; }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFzW; uniform float fz, fzR, fzRing; uniform vec3 fzC;').replace('#include <dithering_fragment>', `#include <dithering_fragment>
        if (fz > 0.0) { float dF = length(vFzW - fzC); float inF = fz * (1.0 - smoothstep(fzR - 0.5, fzR, dF));
          float L = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114)); vec3 cold = vec3(L) * vec3(0.8, 0.92, 1.12) + vec3(0.02, 0.035, 0.07);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, cold, inF * 0.86);
          float ring = smoothstep(fzR - 0.9, fzR - 0.15, dF) * (1.0 - smoothstep(fzR - 0.15, fzR + 0.1, dF));
          gl_FragColor.rgb += vec3(0.35, 0.8, 1.0) * ring * fzRing * 1.3; }`); };
    mat.customProgramCacheKey = () => 'fz1'; mat.needsUpdate = true; };
  scene.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(patchFreeze); });

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.75; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && !Array.isArray(m) && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.3, 0.5, 0.88); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new TimeHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.visible = true; ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const talk = (w, on = true) => (on && Math.sin(w * 19) > -0.1 ? 'open' : 'flat');
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  const SIT = { legR: [1.4, 0.12], legL: [1.4, 0.16], kneeR: 1.45, kneeL: 1.45, hipY: -0.4 };
  const PRESS = { armL: [1.2, 0.3, 0], elbowL: 1.9, armR: [1.2, -0.42, 0], elbowR: 1.45, head: [0.3, 0, 0] };
  const RAISE = { armL: [1.3, 0.3, 0], elbowL: 1.75, armR: [0.15, 0.1, 0], head: [0.15, 0, 0] };
  const HIPS = { armR: [0.25, 0.7, -0.3], elbowR: 1.9, armL: [0.25, 0.7, -0.3], elbowL: 1.9 };
  const THUMB = { armR: [1.25, 0.3, 0], elbowR: 1.5 };
  // orient a character by basis: body axis `up`, face direction `fwd`; `c` = point at height h along the body
  const orient = (ch, c, up, fwd, h = 0.9) => { ch.group.visible = true; const u = up.clone().normalize(), f = fwd.clone().normalize(); const x = new THREE.Vector3().crossVectors(u, f).normalize(); f.crossVectors(x, u).normalize();
    m4.makeBasis(x, u, f); ch.group.quaternion.setFromRotationMatrix(m4); ch.group.position.copy(c).addScaledVector(u, -h * ch.sc); };
  const fwdOf = (ry) => V3(Math.sin(ry), 0, Math.cos(ry)); const rightOf = (ry) => V3(-Math.cos(ry), 0, Math.sin(ry));
  const handPos = (ch, i, out = V3()) => { ch.group.updateMatrixWorld(true); return ch.hands[i].getWorldPosition(out); };
  const walkTo = (ch, a, b, t0, t1, t, sp = 9, amp = 0.45, run = 0) => { const u = smoother(seg(t, t0, t1)); const ry = Math.atan2(b[0] - a[0], b[1] - a[1]); const moving = t > t0 && t < t1; return { x: lerp(a[0], b[0], u), z: lerp(a[1], b[1], u), ry, moving, p: moving ? walkPose(t * sp, amp, run) : {} }; };
  const jumpArc = (a, b, h, u) => V3(lerp(a.x, b.x, u), lerp(a.y, b.y, u) + Math.sin(Math.PI * u) * h, lerp(a.z, b.z, u));
  const heroY = (x, z) => (z < 2.2 || z > 9.5 ? SW : 0);

  // ---------------- HERO ----------------
  const LYING = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, Math.PI / 2, 0, 'YXZ'));
  function heroUpdate(t) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; let blinkOK = true; hero.group.visible = true; hero.group.quaternion.identity();
    { const hk = smooth(seg(t, 16.3, 16.6)) * (1 - smooth(seg(t, 18.3, 18.45))); horns.visible = hk > 0.01; const pop = hk < 1 ? hk * (1 + 0.6 * Math.sin(hk * Math.PI)) : 1; horns.scale.setScalar(Math.max(0.001, pop)); }
    cape.visible = mask.visible = emblem.visible = t > 31.75; const caped = cape.visible;
    if (t < 5.45) { // ---- opener ----
      place(hero, 0.95, SW, 1.25, -0.15);
      if (t < 0.55) { p = { armR: [0.15, 0.12, 0], armL: [0.15, 0.12, 0], head: [0, -0.55 * smooth(seg(t, 0.05, 0.35)), 0], spine: [-0.05, 0, 0] }; f = { eyes: 'wide', mouth: t > 0.25 ? 'scream' : 'o', brow: 'up' }; }
      else if (t < 0.95) { const k = smooth(seg(t, 0.55, 0.78)); p = { armL: [1.2 * k, 0.3 * k, 0], elbowL: 1.9 * k, armR: [1.2 * smooth(seg(t, 0.68, 0.85)), -0.42 * k, 0], elbowR: 1.45 * k, head: [0.3 * k, -0.3 * (1 - k), 0] }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'worried' }; blinkOK = false; }
      else if (t < 1.95) { const k = smooth(seg(t, 0.95, 1.3)); p = { armL: [1.2 * (1 - k), 0.3 * (1 - k) + 0.1, 0], elbowL: 1.9 * (1 - k) + 0.15, armR: [0.2, 0.1, 0], head: [0, Math.sin((t - 1.1) * 3) * 0.45 * k, 0] }; f = { eyes: t < 1.25 ? 'open' : 'half', mouth: t < 1.25 ? 'o' : 'grin', brow: t < 1.25 ? 'up' : 'flat' }; }
      else if (t < 3.45) { const w = walkTo(hero, [0.95, 1.25], [0.82, 1.12], 1.95, 2.35, t, 9); place(hero, w.x, SW, w.z, lerp(-0.15, -0.75, smooth(seg(t, 1.95, 2.45))));
        const reach = smooth(seg(t, 2.45, 2.85)), sip = smooth(seg(t, 3.0, 3.25)); p = { ...w.p, armR: [lerp(0.2, 1.3, reach) * (1 - sip) + 1.25 * sip, lerp(0.1, 0.35, reach) * (1 - sip) + 0.25 * sip, 0], elbowR: lerp(0.15, 0.25, reach) * (1 - sip) + 2.15 * sip, armL: [0.2, 0.15, 0], head: [-0.05 * reach + 0.2 * sip * 0, -0.25 * reach * (1 - sip), 0] };
        f = { eyes: t > 3.05 ? 'happy' : 'half', mouth: t > 3.05 ? 'blow' : 'grin', brow: 'flat' }; }
      else { const w = walkTo(hero, [0.82, 1.12], [1.72, 0.98], 3.45, 3.95, t, 9); const ry = lerp(-0.75, 0.55, smooth(seg(t, 3.45, 3.95))) * (1 - smooth(seg(t, 4.65, 4.95))) + 0.0 * smooth(seg(t, 4.65, 4.95)); place(hero, w.x, SW, w.z, ry);
        const reach = smooth(seg(t, 3.95, 4.2)), bite = smooth(seg(t, 4.3, 4.5)) * (1 - smooth(seg(t, 4.75, 4.9)));
        p = { ...w.p, armR: [1.0, 0.25, 0], elbowR: 1.7, armL: [lerp(0.2, 1.25, reach) * (1 - bite) + 1.25 * bite, 0.15 + 0.2 * reach, 0], elbowL: lerp(0.2, 0.4, reach) * (1 - bite) + 2.15 * bite, head: [0, 0.2 * reach * (1 - bite), 0] };
        f = { eyes: t > 4.5 ? 'happy' : 'half', mouth: t > 4.5 && t < 4.75 ? 'blow' : 'grin', brow: 'flat' };
        if (t > 4.8) { p = { ...p, ...THUMB, armL: [0.55, 0.3, 0], elbowL: 1.2 }; f = { eyes: 'happy', mouth: 'grin', brow: 'flat' }; } }
    } else if (t < 10.25) { // ---- bedroom ----
      const C = V3(-21.0, LV2 + 0.78, -2.95); // body centre on the mattress
      if (t < 9.88) { hero.group.quaternion.copy(LYING); hero.group.position.set(-20.27, LV2 + 0.78, -2.95);
        p = { armR: [0.05, 0.05, 0], armL: [0.05, 0.05, 0], head: [0, 0, 0] }; f = { eyes: 'closed', mouth: Math.sin(t * 3.2) > 0 ? 'o' : 'flat' }; blinkOK = false;
        if (t > 6.98 && t < 7.95) { const k = smooth(seg(t, 7.05, 7.35)), pr = smooth(seg(t, 7.4, 7.65)); p = { armL: [1.55 * k, 0.05, 0], elbowL: 0.2 + 1.2 * pr, armR: [1.35 * pr, -0.5 * pr, 0], elbowR: 0.8 * pr, head: [0, 0.35 * k, 0] }; f = { eyes: t < 7.35 ? 'wide' : 'squeeze', mouth: t < 7.35 ? 'scream' : 'wavy', brow: 'angry' }; }
        if (t >= 7.95 && t < 8.5) { const k = 1 - smooth(seg(t, 7.95, 8.3)); p = { armL: [1.55 * k, 0.05, 0], elbowL: 1.4 * k, head: [0, 0.5 * Math.sin(seg(t, 7.95, 8.5) * Math.PI), 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
      } else { const u = smooth(seg(t, 9.88, 10.1)); const q = new THREE.Quaternion().copy(LYING).slerp(new THREE.Quaternion(), u); hero.group.quaternion.copy(q);
        hero.group.position.set(lerp(-20.27, -20.0, u), lerp(LV2 + 0.78, LV2 + 0.55, u) + Math.sin(u * Math.PI) * 0.4, lerp(-2.95, -2.0, u));
        p = { armR: [2.9 * u, 0.5, 0], armL: [2.9 * u, 0.5, 0], elbowR: 0.2, elbowL: 0.2, kneeR: 0.4 * (1 - u), kneeL: 0.4 * (1 - u) }; f = { eyes: 'happy', mouth: 'grin', brow: 'up' }; }
    } else if (t < 15.3) { // ---- classroom ----
      const DX = -10.2, DZ = -1.5; const deskRy = -Math.PI / 2 + 0.55;
      if (t < 11.95) { place(hero, DX, SW, DZ, deskRy); const yawn = Math.sin(Math.PI * seg(t, 10.65, 11.25));
        p = { ...SIT, armL: [1.05, 0.15, 0], elbowL: 2.3, armR: [0.85, 0.05, 0], elbowR: 1.0, spine: [0.2, 0, 0.12], head: [0.15 - yawn * 0.35, 0, 0.25] }; f = { eyes: yawn > 0.3 ? 'squeeze' : 'half', mouth: yawn > 0.3 ? 'scream' : 'flat', brow: 'flat' };
        if (t > 11.3) { const k = smooth(seg(t, 11.3, 11.48)); p = { ...SIT, ...PRESS, head: [0.25, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; } }
      else if (t < 13.55) { const k = smooth(seg(t, 11.95, 12.15)); const read = t > 12.1; place(hero, lerp(DX, -10.1, k), SW, lerp(DZ, -0.75, k), lerp(deskRy, -0.35, k));
        p = read || k > 0.5 ? { armR: [1.0, 0.2, 0], elbowR: 1.15, armL: [1.0, 0.2, 0], elbowL: 1.15, head: [0.35, Math.sin(t * 9) * 0.08, 0], spine: [0.08, 0, 0] } : { ...SIT, armR: [0.5, 0.2, 0], armL: [0.5, 0.2, 0] };
        f = { eyes: read ? (Math.sin(t * 30) > 0.6 ? 'squeeze' : 'wide') : 'open', mouth: read ? 'o' : 'grin', brow: 'up' }; blinkOK = false; }
      else if (t < 13.85) { const u = smoother(seg(t, 13.55, 13.85)); place(hero, lerp(DX, -14.15, u), SW, lerp(DZ, -1.35, u), -Math.PI / 2); p = walkPose(t * 22, 0.8, 1); f = { eyes: 'wide', mouth: 'grin', brow: 'angry' }; }
      else { const writing = t < 14.42; place(hero, -14.15, SW, -1.35, writing ? -Math.PI / 2 : lerp(-Math.PI / 2, 0.25, smooth(seg(t, 14.45, 14.8))));
        const wx = Math.sin(t * 37) * 0.12, wy = Math.sin(t * 23) * 0.15; p = writing ? { armR: [2.0 + wy, 0.15 + wx, 0], elbowR: 0.55, armL: [0.2, 0.1, 0], head: [-0.1, 0, 0] } : { ...HIPS, armR: [0.9, 0.1, 0], elbowR: 1.6 }; f = { eyes: writing ? 'half' : 'happy', mouth: 'grin', brow: writing ? 'angry' : 'flat' }; }
    } else if (t < 18.5) { // ---- going evil ----
      const w = walkTo(hero, [-4.5, -1.5], [-4.5, 0.95], 15.3, 16.2, t, 8, 0.5); place(hero, w.x, SW, w.z, w.moving ? w.ry : 0);
      p = w.moving ? w.p : { armR: [0.2, 0.1, 0], armL: [0.2, 0.1, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (t > 16.3) { const rub = Math.sin(t * 18) * 0.08; p = { armR: [0.8, -0.5 + rub, 0], elbowR: 1.35, armL: [0.8, -0.5 - rub, 0], elbowL: 1.35, spine: [0.12, 0, 0], head: [0.15, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      if (t > 17.45) { const lg = Math.sin(t * 24) * 0.07; p = { armR: [0.5, -0.25, 0.25], elbowR: 1.2, armL: [0.5, -0.25, 0.25], elbowL: 1.2, spine: [-0.2 + lg, 0, 0], head: [-0.35 + lg, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
    } else if (t < 20.4) { // ---- shop: gum ----
      place(hero, 1.0, SW, -1.0, 0.25); p = { ...PRESS }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (t > 18.65) { const reach = smooth(seg(t, 18.9, 19.2)), back = smooth(seg(t, 19.45, 19.75)); p = { armR: [lerp(0.2, 0.55, reach) * (1 - back) + 0.1 * back, lerp(0.1, 1.05, reach) * (1 - back) + 0.1 * back, 0], elbowR: 0.25, armL: [0.2, 0.1, 0], head: [0.1, -0.5 * reach * (1 - back) + Math.sin(t * 5) * 0.3 * back, 0] }; f = { eyes: 'half', mouth: back > 0.5 ? 'smile' : 'grin', brow: 'angry' };
        if (t > 19.8) { p = { ...THUMB, armL: [0.2, 0.1, 0], head: [0, 0, 0.1] }; f = { eyes: 'happy', mouth: 'grin', brow: 'angry' }; } }
    } else if (t < 23.65) { // ---- carts ----
      const hz = lerp(-3.1, -0.65, smoother(seg(t, 20.45, 23.5))); place(hero, -0.5, SW, hz, 0); const mv = t > 20.45 && t < 23.5;
      p = { ...(mv ? walkPose(t * 8, 0.4) : {}), armR: [1.3, 0.05, 0], elbowR: 0.35, armL: [1.3, 0.05, 0], elbowL: 0.35, spine: [0.18, 0, 0], head: [-0.15, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (t < 25.5) { // ---- steal the sports car ----
      if (t < 24.4) { const u = seg(t, 23.75, 24.4); const a = V3(6.3, SW, 1.2), b = V3(5.85, 0.42, 3.33); const jp = jumpArc(a, b, 0.7, smooth(u)); place(hero, jp.x, jp.y, jp.z, u < 0.5 ? 0.6 : Math.PI / 2);
        p = u < 0.4 ? walkPose(t * 12, 0.7, 1) : { armR: [2.5, 0.4, 0], armL: [2.5, 0.4, 0], legR: [0.9, 0.1], legL: [0.4, 0.1], kneeR: 1.0, kneeL: 1.2 }; f = { eyes: 'wide', mouth: 'grin', brow: 'angry' }; }
      else { sport.updateMatrixWorld(true); const sp = sport.localToWorld(V3(-0.35, 0.42, 0.38)); place(hero, sp.x, sp.y, sp.z, Math.PI / 2 + sport.rotation.y); p = { ...SIT, armR: [1.25, 0.15, 0], elbowR: 0.5, armL: [1.25, 0.15, 0], elbowL: 0.5, spine: [-0.15, 0, 0], head: [0.1, -0.5, 0] }; f = { eyes: 'happy', mouth: 'grin', brow: 'angry' }; if (t > 24.9) p.armL = [2.6, 0.4, 0]; }
    } else if (t < 26.4) { // ---- vault ----
      const w = walkTo(hero, [11.6, -2.3], [10.6, -0.5], 25.75, 26.4, t, 9, 0.5); place(hero, w.x, SW, w.z, w.moving ? w.ry : 0); p = { ...w.p, armR: [1.05, -0.25, 0], elbowR: 1.7, armL: [1.05, -0.25, 0], elbowL: 1.7, spine: [-0.08, 0, 0] }; f = { eyes: 'happy', mouth: 'grin', brow: 'angry' };
    } else if (t < 27.4) { sport.updateMatrixWorld(true); const sp = sport.localToWorld(V3(-0.35, 0.42, 0.38)); place(hero, sp.x, sp.y, sp.z, Math.PI / 2 + sport.rotation.y); p = { ...SIT, armR: [1.25, 0.15, 0], elbowR: 0.5, armL: [2.7, 0.5, 0], elbowL: 0.3 }; f = { eyes: 'happy', mouth: 'grin', brow: 'angry' }; }
    else if (t < 31.6) { // ---- shame + rewind ----
      place(hero, 4.6, SW + 0.06, 0.88, 0.05); p = { ...SIT, armR: [1.15, 0.12, 0], elbowR: 2.1, armL: [1.15, 0.12, 0], elbowL: 2.1, spine: [0.32, 0, 0], head: [0.3, 0, 0] }; f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; blinkOK = false;
      if (t > 28.6 && t < 29.5) f.eyes = 'closed';
      if (t > 29.55) { const k = smooth(seg(t, 29.55, 29.85)); place(hero, 4.6, SW + 0.06 * (1 - k), 0.88 + 0.1 * k, 0.05); p = { ...(k < 1 ? SIT : {}), ...PRESS, hipY: -0.4 * (1 - k), legR: [1.4 * (1 - k), 0.1], legL: [1.4 * (1 - k), 0.1], kneeR: 1.45 * (1 - k), kneeL: 1.45 * (1 - k) }; f = { eyes: 'open', mouth: 'flat', brow: 'worried' }; }
      if (t > 30.05) { const sw = Math.sin(t * 6); p = { armR: [1.7 + sw * 0.25, 0.35, 0], elbowR: 0.3, armL: [1.4 - sw * 0.25, 0.4, 0], elbowL: 0.4, head: [0, sw * 0.2, 0] }; f = { eyes: 'open', mouth: 'smile', brow: 'flat' }; }
    } else if (t < 34.15) { // ---- turning good ----
      place(hero, 4.6, SW, 0.98, 0); p = { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0] }; f = { eyes: 'open', mouth: 'smile', brow: 'flat' };
      if (t > 31.75) { p = { ...HIPS, spine: [-0.06, 0, 0], head: [-0.08, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      if (t > 32.35 && t < 33.15) { p = { ...RAISE, armR: [0.25, 0.7, -0.3], elbowR: 1.9 }; f = { eyes: 'happy', mouth: 'grin', brow: 'up' }; }
      if (t > 33.15) { p = { ...THUMB, armL: [0.25, 0.7, -0.3], elbowL: 1.9 }; f = { eyes: 'happy', mouth: 'grin', brow: 'flat' }; }
    } else if (t < 36.95) { // ---- fire rescue ----
      const S0 = V3(16.6, SW, 1.55), F2 = V3(16.35, AP[1], -1.0), PICK = V3(16.35, AP[1], -1.95), DOWN = V3(16.9, SW, 1.2);
      if (t < 34.55) { place(hero, S0.x, S0.y, S0.z, 0); p = t < 34.32 ? { ...PRESS } : { ...RAISE }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      else if (t < 35.05) { const u = seg(t, 34.55, 35.05); const jp = jumpArc(S0, F2, 1.6, smooth(u)); place(hero, jp.x, jp.y, jp.z, Math.PI); p = { armR: [3.0, 0.1, 0], armL: [0.3, 0.6, 0], legR: [0.6, 0.05], kneeR: 1.3, legL: [-0.2, 0.05], kneeL: 0.6 }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      else if (t < 35.45) { const u = smooth(seg(t, 35.05, 35.2)); place(hero, F2.x, F2.y, lerp(F2.z, PICK.z, u), 0); p = { armR: [1.0, 0.6, 0], armL: [1.0, 0.6, 0], elbowR: 0.4, elbowL: 0.4, spine: [0.25, 0, 0], kneeR: 0.4, kneeL: 0.4, hipY: -0.06 }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      else if (t < 35.95) { const u = seg(t, 35.45, 35.95); const jp = jumpArc(PICK, DOWN, 2.3, smooth(u)); place(hero, jp.x, jp.y, jp.z, 0.1); p = { armR: [2.4, 0.3, 0], elbowR: 1.5, armL: [0.7, 0.4, 0], elbowL: 1.4, legR: [0.4, 0.05], legL: [0.2, 0.05], kneeR: 0.6 * (1 - u), kneeL: 0.4 }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      else { place(hero, DOWN.x, DOWN.y, DOWN.z, 0.1); const k = smooth(seg(t, 36.0, 36.35)); p = { armR: [2.4 * (1 - k) + 0.25 * k, 0.3 + 0.4 * k, -0.3 * k], elbowR: 1.5 * (1 - k) + 1.9 * k, armL: [0.7 * (1 - k) + 0.25 * k, 0.4 + 0.3 * k, -0.3 * k], elbowL: 1.4 * (1 - k) + 1.9 * k, kneeR: 0.35 * (1 - k), kneeL: 0.35 * (1 - k), hipY: -0.05 * (1 - k) }; f = { eyes: t > 36.55 ? 'happy' : 'open', mouth: 'grin', brow: 'flat' }; }
    } else if (t < 38.5) { // ---- bank robbers ----
      place(hero, 7.85, SW, -0.55, 0); p = { ...HIPS }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (t > 37.2 && t < 37.95) { const sp = (t - 37.2) * 14; hero.group.rotation.y = sp; p = { armR: [1.6, 0.9, 0], elbowR: 0.2, armL: [1.6, 0.9, 0], elbowL: 0.2 }; }
      if (t > 37.95) { p = { ...HIPS, armR: [0.9, 0.3, 0], elbowR: 1.4 }; f = { eyes: 'happy', mouth: 'grin', brow: 'flat' }; }
    } else if (t < 41.15) { // ---- crosswalk ----
      const A = [-7.2, 1.0], M = [-8.05, 3.45], S = [-7.85, 1.25];
      if (t < 39.4) { const w = walkTo(hero, A, M, 38.85, 39.4, t, 14, 0.8, 1); place(hero, w.x, heroY(w.x, w.z), w.z, w.moving ? w.ry : -0.6); p = w.p; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      else if (t < 40.25) { const w = walkTo(hero, M, S, 39.65, 40.2, t, 10, 0.45); const ry = t < 39.65 ? -2.6 : w.moving ? w.ry + Math.PI : 0.45; place(hero, w.x, heroY(w.x, w.z), w.z, t < 39.65 ? -1.25 : (w.moving ? w.ry : 0.45));
        const lift = smooth(seg(t, 39.45, 39.62)); p = { ...(w.moving ? walkPose(t * 10, 0.4) : {}), armR: [1.45 * lift, 0.1, 0], elbowR: 0.6, armL: [1.45 * lift, 0.1, 0], elbowL: 0.6, spine: [-0.1 * lift, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      else { place(hero, S[0] + 0.3, SW, S[1] + 0.05, 0.3); const k = 1 - smooth(seg(t, 40.25, 40.45)); p = { armR: [1.45 * k, 0.1, 0], elbowR: 0.6, armL: [1.45 * k, 0.1, 0], elbowL: 0.6 }; f = { eyes: 'open', mouth: 'grin', brow: 'flat' }; if (t > 40.6) { p = { ...THUMB, armL: [0.2, 0.1, 0] }; f = { eyes: 'happy', mouth: 'grin' }; } }
    } else { // ---- superhero + question ----
      place(hero, -8.4, SW, 1.55, 0); p = { ...HIPS, spine: [-0.08, 0, 0], head: [-0.12, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (t > 42.55) { const k = smooth(seg(t, 42.55, 42.85)); p = { armR: [1.55 * k + 0.25 * (1 - k), 0.05, 0], elbowR: 0.1, armL: [0.25, 0.7, -0.3], elbowL: 1.9, head: [0, 0, 0.12 * k] }; f = { eyes: 'open', mouth: talk(t, t > 42.6 && t < 44.9), brow: 'up' }; }
      if (t > 45.0) { p = { ...PRESS }; f = { eyes: 'half', mouth: 'grin', brow: 'flat' }; }
      if (t > 45.45) { p = { ...THUMB, armL: [0.25, 0.7, -0.3], elbowL: 1.9, head: [0, 0, 0.15] }; f = { eyes: 'happy', mouth: 'grin', brow: 'flat' }; }
    }
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' };
    hero.pose(p); hero.setFace(f);
    // cape motion
    if (caped) { const moving = (t > 34.5 && t < 36.0) || (t > 38.85 && t < 40.25) || (t > 37.2 && t < 37.95); cape.userData.wave(t, moving ? 2.2 : 1, moving ? 0.9 : 0.15 + 0.1 * Math.sin(t * 2)); }
  }

  // ---------------- other characters ----------------
  const hideAll = () => { for (const c of people) if (c !== hero) c.group.visible = false; };

  // keep fists out of their own head (no hands sinking into faces)
  const _hc = new THREE.Vector3(), _hp = new THREE.Vector3(), _sp = new THREE.Vector3(), _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _iq = new THREE.Quaternion();
  const headLocal = (ch, w, out) => { out.copy(w); ch.head.worldToLocal(out); out.y -= 0.3; out.y /= 1.07; out.z /= 0.96; return out; };
  function unclip(ch) {
    for (let i = 0; i < 2; i++) {
      for (let it = 0; it < 10; it++) {
        ch.group.updateMatrixWorld(true);
        ch.hands[i].localToWorld(_hp.set(0, -0.04, 0)); headLocal(ch, _hp, _hc);
        const R = 0.4 + (ch.extraR || 0), d = _hc.length(); if (d >= R) break;
        // push direction in head space -> world
        const n = d > 1e-4 ? _hc.clone().multiplyScalar(1 / d) : new THREE.Vector3(0, 0, 1); n.y *= 1.07; n.z *= 0.96;
        const tgt = _hp.clone().add(n.transformDirection(ch.head.matrixWorld).multiplyScalar((R - d) * ch.sc + 0.01 * ch.sc));
        const sh = ch.arms[i]; sh.getWorldPosition(_sp);
        _a.copy(_hp).sub(_sp).normalize(); _b.copy(tgt).sub(_sp).normalize();
        _q.setFromUnitVectors(_a, _b); sh.parent.getWorldQuaternion(_iq);
        // world-space delta -> shoulder parent space
        const local = _iq.clone().invert().multiply(_q).multiply(_iq); sh.quaternion.premultiply(local);
      }
    }
  }
  function cast(t) {
    hideAll(); const w = wt(t);
    const pose = (ch, p, f, ph = 1) => { if (f.eyes === 'open' && blink(w, ph)) f = { ...f, eyes: 'closed' }; ch.pose(p); ch.setFace(f); };
    // ---- opener ----
    if (t < 5.6) {
      // businessman: walks, trips, falls; coffee flies
      const tau = w - T_TRIP; const bx = Math.min(-1.0 + w * 1.3, -0.285 + Math.max(0, tau) * 0.6);
      if (tau < 0) { place(biz, bx, SW, -0.15, Math.PI / 2 - 0.35); pose(biz, { ...walkPose(w * 9, 0.45), armR: [0.9, 0.1, 0], elbowR: 1.4 }, { eyes: 'open', mouth: 'smile' }); }
      else { const fall = Math.min(1.42, easeIn(clamp(tau / 0.75)) * 1.42 + tau * 0.35); const ry = Math.PI / 2 - 0.35; place(biz, bx, SW, -0.15, ry); biz.group.rotateX(fall);
        if (fall >= 1.42) biz.group.position.y = SW + 0.12; pose(biz, { armR: [1.2, 1.25, 0], armL: [1.0, 1.35, 0], elbowR: 0.5, elbowL: 0.5, legR: [-0.6, 0.05], kneeR: 0.4, legL: [0.3, 0.05], head: [-0.4, 0, 0] }, { eyes: fall >= 1.4 ? 'x' : 'wide', mouth: 'scream', brow: 'up' }); }
      // cop with donut
      place(cop, 2.3, SW, 0.45, -0.3); const hasD = t < 4.25; pose(cop, { armR: [1.3, 0.1, 0], elbowR: 1.9 - (t > 5.15 ? 0.15 * Math.sin(Math.PI * seg(t, 5.15, 5.45)) : 0), armL: [0.15, 0.1, 0], head: [0.05, t > 5.2 ? -0.35 : 0, t > 5.2 ? 0.15 : 0] }, { eyes: t > 5.2 ? 'wide' : 'happy', mouth: t > 5.2 ? 'o' : 'smile', brow: t > 5.2 ? 'up' : null }, 2);
    }
    // ---- classroom ----
    if (t > 10.0 && t < 15.6) {
      const solved = t > 14.42; place(teacher, -13.85, SW, -2.75, solved ? lerp(0.9, 0.35, smooth(seg(t, 14.42, 14.7))) : 0.95);
      const pt = { armR: [1.5, 0.35, 0], elbowR: 0.3, armL: [0.3, 0.15, 0], elbowL: 0.6, head: [0, -0.2, 0] };
      pose(teacher, solved ? (t > 14.85 ? { armR: [1.1, -0.3 + Math.sin(t * 16) * 0.15, 0], elbowR: 1.6, armL: [1.1, -0.3 - Math.sin(t * 16) * 0.15, 0], elbowL: 1.6, head: [0, 0, 0.15] } : { armR: [0.4, 0.3, 0], armL: [0.4, 0.3, 0], elbowR: 1.4, elbowL: 1.4, head: [0, -0.6, 0] }) : pt,
        solved ? { eyes: t > 14.85 ? 'happy' : 'wide', mouth: t > 14.85 ? 'grin' : 'o', brow: 'up' } : { eyes: 'open', mouth: talk(w), brow: 'flat' }, 0.7);
      [[st1, -10.75 + 0.55, -3.1], [st2, -8.3 + 0.55, -2.3]].forEach(([s, x, z], i) => { place(s, x, SW, z, -Math.PI / 2 + 0.4); const look = solved ? 0.7 : 0; pose(s, { ...SIT, armR: [0.9, 0.05, 0], elbowR: 1.1, armL: [0.9, 0.05, 0], elbowL: 1.1 + (i ? 0.9 : 0), spine: [0.15, 0, 0], head: [0.1, -look, 0] }, solved ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: i ? 'half' : 'open', mouth: 'flat' }, 1.5 + i); });
    }
    // ---- shop ----
    if (t > 18.3 && t < 23.8) {
      place(cashier, 1.65, SW, -2.65, 0); const sc = Math.sin(w * 5); pose(cashier, { armR: [1.2, 0.25 + sc * 0.2, 0], elbowR: 0.9, armL: [0.9, 0.1, 0], elbowL: 1.3, head: [0.2, 0.2, 0] }, { eyes: 'half', mouth: talk(w * 0.6) }, 0.4);
      place(cop, -1.55, SW, 0.35, 0.25); pose(cop, { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0], head: [0.25, 0.3, 0] }, { eyes: 'closed', mouth: 'o', brow: null }, 3);
    }
    // ---- bank robbers ----
    if (t > 36.6 && t < 38.8) {
      [[robs[0], 6.85, -1.15, 0.25], [robs[1], 8.75, -1.75, -0.2]].forEach(([r, x, z, ry], i) => { const run = walkPose(w * 12 + i * 1.3, 0.75, 1); const tied = t > 37.35 + i * 0.3; const fall = t > 38.3 ? easeIn(seg(t, 38.3 + i * 0.08, 38.75 + i * 0.08)) * 1.45 : 0;
        place(r, x, SW, z, ry); if (fall > 0) r.group.rotateX(fall); pose(r, tied ? { armR: [0.1, 0.05, 0], armL: [0.1, 0.05, 0], legR: [0.25, 0.05], legL: [-0.25, 0.05], kneeR: 0.2, kneeL: 0.3, head: [0, 0, 0] } : { ...run, armR: [2.4, 0.3, 0], elbowR: 1.2 }, { eyes: fall > 0.3 ? 'dizzy' : 'wide', mouth: fall > 0.2 ? 'wavy' : 'grin', brow: fall > 0 ? 'worried' : 'angry' }); });
    }
    // ---- crosswalk ----
    if (t > 38.4 && t < 41.2) {
      if (t < 39.48) { place(biz, -8.5, 0, lerp(2.6, 3.6, seg(w, wt(38.4), wt(38.8))), 0); pose(biz, { ...walkPose(w * 8, 0.45), armR: [1.1, 0.1, 0], elbowR: 1.6, head: [0, -0.9, 0] }, { eyes: 'wide', mouth: 'scream', brow: 'up' }); }
      else if (t < 40.3) { hero.group.updateMatrixWorld(true); const ry = hero.group.rotation.y; const c = hero.group.position.clone().addScaledVector(fwdOf(ry), 0.46); c.y += 0.9; orient(biz, c, rightOf(ry).multiplyScalar(-1), V3(0, 1, 0).addScaledVector(fwdOf(ry), 0.3), 0.85);
        pose(biz, { armR: [0.4, 0.2, 0], armL: [0.4, 0.2, 0], legR: [0.5, 0], legL: [0.5, 0], kneeR: 0.9, kneeL: 0.9, head: [-0.4, 0, 0] }, { eyes: 'wide', mouth: 'scream', brow: 'up' }); }
      else { place(biz, -8.55, SW, 1.05, 0.4); const k = seg(t, 40.55, 40.9); pose(biz, { armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0], head: [0, -0.8 + k * 0.8, 0] }, { eyes: t > 40.55 ? 'wide' : 'wide', mouth: t > 40.55 ? 'o' : 'scream', brow: 'up' }); }
    }
    // ---- fire: granny & kid ----
    if (t > 34.0 && t < 37.0) {
      if (t < 35.42) { place(granny, 15.75, AP[1], -2.15, 0.35); pose(granny, { armR: [1.4, 0.5, 0], elbowR: 0.5, armL: [1.4, 0.5, 0], elbowL: 0.5, head: [0, 0.25, 0] }, { eyes: 'wide', mouth: 'scream', brow: 'worried' });
        place(kid, 16.95, AP[1], -2.25, -0.3); pose(kid, { armR: [2.8, 0.3, 0], armL: [2.8, 0.3, 0], elbowR: 0.4, elbowL: 0.4 }, { eyes: 'wide', mouth: 'scream', brow: 'worried' }); }
      else if (t < 36.05) { hero.group.updateMatrixWorld(true); const ry = hero.group.rotation.y; const hp = hero.group.position;
        orient(granny, hp.clone().add(V3(0, 1.2, 0)).addScaledVector(fwdOf(ry), -0.3), rightOf(ry), V3(0, -1, 0).addScaledVector(fwdOf(ry), -0.4), 0.95); pose(granny, { armR: [0.6, 0.1, 0], armL: [0.6, 0.1, 0], legR: [0.2, 0], legL: [0.3, 0], kneeR: 0.6, kneeL: 0.5, head: [-0.5, 0, 0] }, { eyes: 'wide', mouth: 'o', brow: 'up' });
        orient(kid, hp.clone().add(V3(0, 0.74, 0)).addScaledVector(rightOf(ry), -0.36).addScaledVector(fwdOf(ry), 0.2), rightOf(ry).multiplyScalar(-1), fwdOf(ry), 0.75); pose(kid, { armR: [1.4, 0.2, 0], armL: [1.4, 0.2, 0], legR: [0.3, 0], legL: [0.5, 0], kneeR: 0.5, kneeL: 0.7 }, { eyes: 'wide', mouth: 'o', brow: 'up' }); }
      else { const k = smooth(seg(t, 36.05, 36.3)); place(granny, lerp(16.6, 16.05, k), SW, 1.35, 0.2); place(kid, lerp(17.2, 17.75, k), SW, 1.45, -0.2); const ok = t > 36.75;
        pose(granny, ok ? { armR: [1.2, -0.2, 0], elbowR: 1.7, armL: [1.2, -0.2, 0], elbowL: 1.7 } : { armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0] }, ok ? { eyes: 'happy', mouth: 'grin', brow: 'up' } : { eyes: 'wide', mouth: 'o', brow: 'up' });
        pose(kid, ok ? { armR: [2.8, 0.4, 0], armL: [2.8, 0.4, 0], elbowR: 0.3, elbowL: 0.3 } : { armR: [0.3, 0.3, 0], armL: [0.3, 0.3, 0] }, ok ? { eyes: 'happy', mouth: 'grin' } : { eyes: 'wide', mouth: 'o', brow: 'up' }); }
    }
    // ---- crowd ----
    if (t > 40.95) { const CR = [[biz, -9.6, 0.55, 0.3], [teacher, -7.25, 0.45, -0.3], [granny, -10.55, 0.95, 0.45], [kid, -6.55, 1.15, -0.4], [cop, -5.85, 0.3, -0.5], [cashier, -11.3, 0.2, 0.5]];
      CR.forEach(([ch, x, z, ry], i) => { place(ch, x, SW, z, ry); const wv = Math.sin(w * 9 + i * 1.7); const jmp = Math.max(0, Math.sin(w * 6 + i)) * 0.06; ch.group.position.y += i === 3 ? jmp * 2 : 0;
        pose(ch, i % 2 ? { armR: [2.8, 0.35 + wv * 0.25, 0], armL: [2.8, 0.35 - wv * 0.25, 0], elbowR: 0.3, elbowL: 0.3, head: [-0.1, 0, wv * 0.1] } : { armR: [1.1, -0.3 + wv * 0.18, 0], elbowR: 1.6, armL: [1.1, -0.3 - wv * 0.18, 0], elbowL: 1.6, head: [-0.05, 0, 0.1] }, { eyes: 'happy', mouth: 'grin', brow: 'up' }, i); }); }
  }

  // ---------------- props / world state ----------------
  function world(t) {
    const w = wt(t);
    // blue car + splash (opener)
    { const x = 0.6 + (w - T_CAR) * 8; blueCar.visible = x < 40; blueCar.position.set(x, 0, 3.05); blueCar.userData.wheels.forEach((wh) => (wh.rotation.z = -x / 0.33)); }
    // red car (crosswalk): front bumper 0.8 m from the man at the stop
    { const wF = wt(38.8); const x = -9.3 - 1.85 + (w - wF) * 14; redCar.visible = t > 38.3 && x < 30; redCar.position.set(x, 0, 3.85); redCar.userData.wheels.forEach((wh) => (wh.rotation.z = -x / 0.33)); }
    // sports car
    { let x = 6.2, z = 2.95, ry = 0;
      if (t > 24.45 && t < 25.5) x = lerp(6.2, 12.6, easeIn(seg(t, 24.45, 25.4)) * 0.5 + smooth(seg(t, 24.45, 25.4)) * 0.5);
      else if (t >= 25.5 && t < 26.35) x = 12.6;
      else if (t >= 26.35 && t < 27.4) x = 12.6 + 13 * Math.pow(seg(t, 26.35, 27.4), 1.3);
      else if (t >= 27.4 && t < 30.5) { x = 9.6; z = 3.55; }
      else if (t >= 30.5 && t < 31.3) { const u = smooth(seg(t, 30.5, 31.25)); x = lerp(9.6, 6.2, u); z = lerp(3.55, 2.95, u); }
      sport.position.set(x, 0, z); sport.rotation.y = ry; sport.userData.wheels.forEach((wh) => (wh.rotation.z = -x / 0.33));
      seatBags.forEach((b) => (b.visible = t > 26.35 && t < 27.4)); }
    // carts: in the shop, then pushed out, then in the loot pile, then rolled back
    carts.forEach((c, i) => { c.visible = true; c.rotation.y = -Math.PI / 2;
      if (t < 20.45) { c.position.set(-0.5, SW, -2.18 + i * 0.95 + 0.935 + 0.0); c.position.z = -3.1 + 0.935 + i * 0.95; }
      else if (t < 27.4) { const hz = lerp(-3.1, -0.65, smoother(seg(t, 20.45, 23.5))); c.position.set(-0.5, SW, hz + 0.935 + i * 0.95); }
      else if (t < 30.4) { c.position.set(0.3 + i * 0.95, SW, 1.25); c.rotation.y = Math.PI / 2 + 0.15 * (i - 1); }
      else { const u = smooth(seg(t, 30.4 + i * 0.1, 31.1 + i * 0.1)); c.position.set(lerp(0.3 + i * 0.95, -0.5, u), SW, lerp(1.25, -2.17 + i * 0.95, u)); c.rotation.y = lerp(Math.PI / 2 + 0.15 * (i - 1), Math.PI / 2 + Math.PI, u); }
      c.position.y = c.position.z > 2.2 ? 0 : SW; });
    // loot pile
    LOOT.visible = t > 27.3 && t < 31.6;
    pileBags.forEach((b, i) => { const t0 = 30.3 + i * 0.09; const u = seg(t, t0, t0 + 0.6); const a = V3(...[[4.45, 0.95, 0], [4.85, 0.9, 0.3], [4.6, 0.55, 0.9], [5.25, 1.15, 1.6], [4.0, 1.25, 2.2], [5.35, 0.55, 2.8]][i]); const home = V3(11.5 + (i % 3) * 0.4, SW, -2.3 - (i % 2) * 0.5);
      const pp = jumpArc(V3(a.x, SW, a.y), home, 2.5, smooth(u)); b.position.copy(pp); b.rotation.y = a.z + u * 6; b.visible = u < 0.99; });
    pileGold.visible = t < 30.45; pileGum.visible = t < 30.5;
    // fire
    flames.forEach((s) => { const d = s.userData; const k = Math.sin(w * 7 + d.ph) * 0.5 + Math.sin(w * 13 + d.ph * 2) * 0.25; s.visible = t > 33.8 && t < 37.0; s.position.set(d.x + Math.sin(w * 3 + d.ph) * 0.05, d.y + d.s * 0.55 + k * 0.05, d.z); s.scale.set(d.s * 0.8 * (1 + k * 0.12), d.s * 1.4 * (1 - k * 0.1), 1); });
    // alarm clock
    { const wa = wt(6.95); const ring = w > wa && t < 10.4; const ph = (w - wa); const j = ring ? Math.abs(Math.sin(ph * 38)) * 0.03 : 0; alarm.position.y = LV2 + 0.55 + j; alarm.rotation.z = ring ? Math.sin(ph * 41) * 0.12 : 0; alarm.rotation.y = 0.5 + (ring ? Math.sin(ph * 23) * 0.1 : 0);
      alarm.userData.ham.rotation.z = ring ? Math.sin(ph * 80) * 0.7 : 0; alarm.userData.hands[0].rotation.z = -Math.PI * 2 * 7 / 12; alarm.userData.hands[1].rotation.z = 0; }
    // classroom clock (world time) + board
    wclock.userData.hands[1].rotation.z = -w * 0.5; wclock.userData.hands[0].rotation.z = -w * 0.04 - 2.0;
    if (t > 13.5 && t < 15.6) drawBoard(t < 14.42 ? seg(t, 13.85, 14.4) : 1); else if (t < 13.5) drawBoard(0);
    // lamps / windows at night
    const nt = night(t), ds = dusk(t); lamps.forEach((l) => (l.userData.bulb.emissiveIntensity = nt * 3 + ds * 1.2));
  }

  // ---------------- particles ----------------
  function particles(t, fs) {
    const w = wt(t);
    // splash drops
    { let n = 0; for (const d of DROP) { const tau = w - d.t0; if (tau <= 0) continue; const y = d.o.y + d.v.y * tau - 4.9 * tau * tau; if (y < 0.01) continue; const vy = d.v.y - 9.8 * tau; const sp = Math.hypot(d.v.x, vy, d.v.z); const st = 1 + Math.min(1.8, sp * 0.12);
        tmp.set(d.o.x + d.v.x * tau, y, d.o.z + d.v.z * tau); qq.setFromUnitVectors(V3(0, 1, 0), V3(d.v.x, vy, d.v.z).normalize()); m4.compose(tmp, qq, V3(d.s, d.s * st, d.s)); drops.setMatrixAt(n++, m4); }
      drops.count = n; drops.instanceMatrix.needsUpdate = true; drops.visible = n > 0 && t < 6; }
    // coffee: cup arc until the hero grabs it
    { const tau = w - T_TRIP; const c0 = V3(-0.1, 1.05, 0.42), cv = V3(1.27, 2.0, 1.05); let n = 0;
      if (t < 2.85) { cup.visible = tau > 0 || t < 1; if (tau <= 0) { biz.group.updateMatrixWorld(true); holdIn(cup, biz, 0, 0, [0, -0.1, 0.03]); } else { scene.add(cup); cup.position.copy(c0).addScaledVector(cv, tau); cup.position.y -= 4.9 * tau * tau; cup.rotation.set(0, 0, -tau * 6); } }
      else if (t < 5.6) { holdIn(cup, hero, 0, 0, [0, -0.1, 0.03]); cup.visible = true; } else cup.visible = false;
      if (tau > 0 && t < 5.6) for (let i = 0; i < 12; i++) { const tt = tau - 0.03 - i * 0.01; if (tt <= 0) continue; const p = c0.clone().addScaledVector(cv, tt).add(V3((hash(i) - 0.5) * 0.18 * tt * 3, 0.06 - 4.9 * tt * tt + (hash(i + 5)) * 0.08, (hash(i + 9) - 0.5) * 0.1)); if (p.y < 0.02) continue; m4.compose(p, qq.identity(), V3(1, 1, 1).multiplyScalar(0.012 + hash(i * 3) * 0.018)); cdrops.setMatrixAt(n++, m4); }
      cdrops.count = n; cdrops.instanceMatrix.needsUpdate = true; cdrops.visible = n > 0; }
    // donut
    hero.extraR = 0; if (t < 4.25) { holdIn(donut, cop, 0, 0, [0, -0.08, 0.06]); donut.visible = t < 5.6; } else if (t < 5.6) { holdIn(donut, hero, 1, 0, [0, -0.08, 0.06]); hero.extraR = 0.14; donut.visible = true; donut.scale.setScalar(t > 4.45 ? 0.75 : 1); } else donut.visible = false;
    // pigeons
    pigeons.forEach((pg, i) => { const [x, z, t0, sd] = PIG[i]; const tau = Math.max(0, w - t0); pg.visible = t < 5.6; pg.position.set(x + sd * tau * 1.2, SW + 0.06 + (tau > 0 ? 2.2 * tau + 1.2 * tau * tau : 0), z + tau * 0.8); pg.rotation.set(0, -Math.PI / 2 + sd * 0.8 + 0.6, tau > 0 ? 0.4 : 0); const fl = tau > 0 ? Math.sin(w * 42 + i) * 0.9 : 0; pg.userData.wings.forEach((wg, k) => (wg.rotation.x = (k ? 1 : -1) * fl)); });
    // gum
    { if (t < 18.95) { gumStand.userData.rack = null; checkout.userData.rack.add(gumTaken); gumTaken.position.set(0.19, 0.4, 0.05); gumTaken.rotation.set(-0.1, 0, 0); gumTaken.visible = true; }
      else if (t < 19.75) { holdIn(gumTaken, hero, 0, -Math.PI / 2, [0, -0.08, 0.02]); gumTaken.visible = true; } else gumTaken.visible = false; }
    // books (classroom)
    { const reading = t > 11.95 && t < 13.6; const DESK = V3(-10.75, SW + 0.71, -1.5); const PILE = V3(-9.35, SW, -1.05); const k = seg(t, 12.1, 13.45); const nRead = Math.floor(k * 8);
      bookStack.forEach((b, i) => { b.visible = t > 11.95 && t < 15.6; const pop = easeOutBack(seg(t, 11.95 + i * 0.03, 12.2 + i * 0.03), 2); const read = i < nRead || t > 13.45; b.scale.setScalar(1.05 * Math.max(0.01, pop));
        if (!read) { b.position.set(DESK.x, DESK.y + 0.025 + (7 - i) * 0.052, DESK.z); b.rotation.set(0, (hash(i) - 0.5) * 0.4, 0); }
        else { const ti = 12.1 + (i + 1) / 8 * 1.35; const u = smooth(seg(t, ti, ti + 0.15)); const dst = V3(PILE.x, PILE.y + 0.025 + i * 0.052, PILE.z); hero.group.updateMatrixWorld(true); handPos(hero, 1, tmp); b.position.copy(jumpArc(tmp, dst, 0.3, u)); b.rotation.set(0, i * 0.6, 0); } });
      openBook.visible = reading && t > 12.1; if (openBook.visible) { const a = handPos(hero, 0, V3()), c = handPos(hero, 1, V3()); openBook.position.copy(a).add(c).multiplyScalar(0.5).add(V3(0, -0.06, 0)).addScaledVector(fwdOf(hero.group.rotation.y), 0.24); openBook.rotation.set(0, hero.group.rotation.y, 0); openBook.rotateX(-0.9); openBook.userData.page.rotation.z = ((t * 9) % 1) * Math.PI; } }
    chalk.visible = t > 13.85 && t < 14.42; if (chalk.visible) holdIn(chalk, hero, 0, Math.PI / 2);
    // vault bags in hero's arms
    vaultBags.forEach((b, i) => { b.visible = t > 25.5 && t < 26.4; if (b.visible) { hero.group.updateMatrixWorld(true); const hp = hero.group.position; const ry = hero.group.rotation.y; b.position.copy(hp).addScaledVector(fwdOf(ry), 0.42).addScaledVector(rightOf(ry), (i - 0.5) * 0.3); b.position.y = hp.y + 0.62 + i * 0.05; b.rotation.y = ry + i; } });
    // robbers' bags: on the shoulders, then flying back to the counter
    robBags.forEach((b, i) => { const r = robs[i]; b.visible = t > 36.6 && t < 38.8; if (!b.visible) return; if (t < 37.7 + i * 0.1) { r.group.updateMatrixWorld(true); r.hands[0].getWorldPosition(b.position); b.position.y -= 0.25; b.rotation.set(0, 0, 0); }
      else { const u = smooth(seg(t, 37.7 + i * 0.1, 38.05 + i * 0.1)); const a = robBags[i].userData.a || (robBags[i].userData.a = b.position.clone()); b.position.copy(jumpArc(a, V3(6.9 + i * 0.6, SW + 1.11, -3.0), 0.8, u)); } });
    if (t < 37.6) robBags.forEach((b) => (b.userData.a = null));
    ropes.forEach((rp, i) => { const t0 = 37.35 + i * 0.3; const k = seg(t, t0, t0 + 0.3); rp.visible = t > t0 && t < 38.8; if (!rp.visible) return; const r = robs[i]; r.group.updateMatrixWorld(true); rp.position.copy(r.group.position); rp.quaternion.copy(r.group.quaternion); rp.scale.setScalar(r.sc);
      rp.userData.rings.forEach((rg, j) => { const kk = easeOutBack(clamp(k * 5 - j * 0.6), 2); rg.visible = kk > 0.01; rg.scale.set(1.25 * kk, 0.75 * kk, kk); }); });
    // flying money (vault + game)
    { let n = 0; if (t > 25.6 && t < 27.4) { const src = t < 26.35 ? V3(11.4, 1.2, -2.0) : sport.position.clone().add(V3(-0.3, 0.9, 0)); for (let i = 0; i < 60; i++) { const ph = ((t * 0.9 + hash(i)) % 1); const p = src.clone().add(V3((hash(i * 3) - 0.5) * 2 * ph - (t > 26.35 ? ph * 3 : 0), ph * 1.6 - ph * ph * 1.2, (hash(i * 7) - 0.5) * 2 * ph)); m4.compose(p, qq.setFromEuler(new THREE.Euler(t * 3 + i, i, t * 2)), V3(1, 1, 1)); bills.setMatrixAt(n++, m4); } }
      bills.count = n; bills.instanceMatrix.needsUpdate = true; bills.visible = n > 0; }
    // confetti (crowd)
    { let n = 0; if (t > 41.2) { const w0 = wt(41.2); for (let i = 0; i < 160; i++) { const tau = ((w - w0) * 0.5 + hash(i)) % 1.0; const p = V3(-8.4 + (hash(i * 3) - 0.5) * 7, 4.5 - tau * 4.6, 1.0 + (hash(i * 5) - 0.5) * 3.5 + Math.sin(w * 2 + i) * 0.2); m4.compose(p, qq.setFromEuler(new THREE.Euler(w * 4 + i, i * 2, w * 3)), V3(1, 1, 1)); conf.setMatrixAt(n++, m4); } }
      conf.count = n; conf.instanceMatrix.needsUpdate = true; conf.visible = n > 0; }
    // puffs: splash landing, cape pop, jump dust, fire smoke
    { let n = 0; const put = (pos, sc, col, op) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
      if (t > 5.1 && t < 5.9) { const u = seg(t, 5.1, 5.9); for (let i = 0; i < 10; i++) put(V3(0.0 + i * 0.16, 0.12 + u * 0.3, 1.6 + hash(i) * 0.8), 0.3 + u * 0.6, 0xd8ecff, 0.8 * (1 - u)); }
      if (t > 31.7 && t < 32.4) { const u = seg(t, 31.7, 32.4); for (let i = 0; i < 12; i++) { const a = i * 2.4; put(V3(4.6 + Math.cos(a) * u * 0.7, 0.7 + Math.sin(a) * u * 0.6 + u * 0.3, 1.05 + Math.sin(a * 1.3) * 0.3), 0.3 + u * 0.7, 0xffffff, 0.9 * (1 - u)); } }
      if (t > 33.8 && t < 37.0) for (let i = 0; i < 18; i++) { const ph = ((w * 0.25 + i / 18) % 1); const fx = FLAMES[i % FLAMES.length]; put(V3(fx[0] + Math.sin(i) * 0.3, fx[1] + 1.2 + ph * 2.6, Math.min(0.4, fx[2] + ph * 2.5)), 0.6 + ph * 1.6, 0x4a4448, 0.55 * Math.sin(ph * Math.PI)); }
      if (t > 24.4 && t < 25.3) { const u = seg(t, 24.4, 25.3); for (let i = 0; i < 8; i++) { const ph = (u * 2 + i / 8) % 1; put(V3(sport.position.x - 2.0 - ph * 1.5, 0.25 + ph * 0.4, sport.position.z + (hash(i) - 0.5) * 1.0), 0.4 + ph, 0xd8d8d8, 0.7 * (1 - ph)); } }
      for (let i = n; i < puffs.length; i++) puffs[i].visible = false;
      // frozen tint for sprites
      if (fs) for (let i = 0; i < n; i++) { const s = puffs[i]; if (s.position.distanceTo(FZU.fzC.value) < fs.R) s.material.color.lerp(new THREE.Color(0xb8c8dc), 0.8); } }
    flames.forEach((s) => { const fr = fs && s.position.distanceTo(FZU.fzC.value) < fs.R; s.material.color.setHex(fr ? 0x8ab8ff : 0xffffff); s.material.opacity = fr ? 0.75 : 1; });
  }

  return {
    render(t) {
      const fs = fzState(t); FZU.fz.value = fs ? 1 : 0; if (fs) { FZU.fzC.value.set(...fs.f.c); FZU.fzR.value = fs.R; FZU.fzRing.value = fs.ring; } skyMat.uniforms.frz.value = fs ? clamp((fs.R - 25) / 15) : 0;
      const ds = dusk(t), nt = night(t), dw = dawn(t);
      // ---- sky + lights ----
      skyMat.uniforms.top.value.setHex(0x5a9ae8).lerp(new THREE.Color(0x4a3a7a), ds).lerp(new THREE.Color(0x0a1430), nt).lerp(new THREE.Color(0x7a9ae0), dw * 0.4);
      skyMat.uniforms.hor.value.setHex(0xdcecfa).lerp(new THREE.Color(0xff9a6a), ds).lerp(new THREE.Color(0x24345a), nt).lerp(new THREE.Color(0xffc8a0), dw * 0.7); skyMat.uniforms.night.value = nt;
      skyMat.uniforms.cloudC.value.setHex(0xffffff).lerp(new THREE.Color(0xffb0c0), ds).lerp(new THREE.Color(0x2a3450), nt);
      scene.fog.color.copy(skyMat.uniforms.hor.value);
      sun.color.setHex(0xfff0dc).lerp(new THREE.Color(0xff9a5a), ds).lerp(new THREE.Color(0x8aa8ff), nt).lerp(new THREE.Color(0xffb080), dw * 0.6); sun.intensity = lerp(lerp(2.4, 1.7, ds), 0.45, nt);
      hemi.intensity = lerp(lerp(1.0, 0.75, ds), 0.3, nt); hemi.color.setHex(0xe6f0ff).lerp(new THREE.Color(0xd0a0c0), ds).lerp(new THREE.Color(0x4a5a9a), nt); hemi.groundColor.setHex(0xb0a890).lerp(new THREE.Color(0x1a2240), nt);
      scene.environmentIntensity = lerp(0.35, 0.12, nt); lampL.intensity = nt * 5 + ds * 1.5;
      // practical light in the current room
      const ROOM = t < 5.5 ? null : t < 10.3 ? [-20.5, LV2 + 2.4, -1.2, 1.6] : t < 15.3 ? [-11, 3.0, -1.0, 2.0] : t < 18.5 ? null : t < 23.7 ? [0, 3.1, -1.2, 2.2] : t < 25.5 ? null : t < 26.4 ? [11.5, 3.2, -1.5, 2.0] : t < 36.9 ? null : t < 38.5 ? [8, 3.4, -1.0, 2.2] : null;
      roomL.intensity = ROOM ? ROOM[3] : 0; if (ROOM) roomL.position.set(ROOM[0], ROOM[1], ROOM[2]);
      fireL.intensity = t > 33.8 && t < 37.0 ? (fs && t < 36.55 ? 1.5 : 4 + Math.sin(t * 17) * 0.8 + Math.sin(t * 9) * 0.6) : 0;
      // watch glow
      { const fm = watch.userData.faceMat; const evil = t > 15.3 && t < 27.4, good = t > 31.6; fm.emissive.setHex(evil ? 0xff2a1a : good ? 0xffc020 : 0x5ad8ff); let gl = 0.25; for (const f of FZ) gl = Math.max(gl, Math.exp(-Math.abs(t - f.s) * 6) * 2.5); fm.emissiveIntensity = gl + (evil ? 0.6 : 0) + (good ? 0.5 : 0);
        watch.userData.hands[1].rotation.z = -t * 3; watch.userData.hands[0].rotation.z = -t * 0.25; }
      world(t); heroUpdate(t); cast(t); for (const ch of people) if (ch.group.visible) unclip(ch); particles(t, fs);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = 0.004 * d * (t > 26.4 && t < 27.3 ? 0.3 : 1);
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.08 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008 + (t > 24.5 && t < 25.4 ? Math.sin(t * 13) * 0.01 : 0)); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (t > 0.95 && t < 1.4 ? wobble(t, 0.95, 9, 7) * 0.035 : 0) + (t > 6.95 && t < 7.8 ? Math.sin(t * 50) * 0.006 : 0) + (t > 38.3 && t < 38.7 ? wobble(t, 38.3, 9, 8) * 0.03 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3) vel.set(0, 0);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      // shadows follow the camera target (texel-snapped)
      { const tx = DBG ? V3(DBG[3], DBG[4], DBG[5]) : V3(...ct1); const st = 26 / sun.shadow.mapSize.x * 2; tx.set(Math.round(tx.x / st) * st, Math.round(tx.y / st) * st, Math.round(tx.z / st) * st); sun.target.position.copy(tx); sun.position.copy(tx).addScaledVector(SUN_D, 40); sun.target.updateMatrixWorld(); }
      // ---- grade ----
      grade.uniforms.time.value = t;
      const evil = smooth(seg(t, 16.2, 17.0)) * (1 - smooth(seg(t, 18.3, 18.55)));
      grade.uniforms.tint.value.set(1 + ds * 0.06 + evil * 0.12 - nt * 0.1 + dw * 0.05, 1 - ds * 0.02 - evil * 0.1 - nt * 0.04, 1 - ds * 0.04 - evil * 0.08 + nt * 0.12 - dw * 0.05);
      grade.uniforms.sat.value = 1.1 + evil * 0.1 - nt * 0.15; grade.uniforms.vignette.value = 0.3 + evil * 0.35 + nt * 0.15 + (fs ? 0.12 : 0); grade.uniforms.vigCol.value.set(evil * 0.25, 0, 0);
      grade.uniforms.vhs.value = t > 30.2 && t < 31.35 ? 1 : 0;
      const fl = (tt, wd = 0.1, am = 0.4) => Math.max(0, 1 - Math.abs(t - tt) / wd) * am;
      let flash = 0; for (const f of FZ) flash += fl(f.s + 0.02, 0.09, 0.32) + (f.e < 90 ? fl(f.e + 0.02, 0.08, 0.2) : 0); grade.uniforms.flash.value = Math.min(0.5, flash); grade.uniforms.flashCol.value.set(0.85, 0.95, 1.0);
      grade.uniforms.fade.value = seg(t, 46.6, 47.0) * 0.0;
      bloom.strength = 0.3 + (t > 33.8 && t < 37 ? 0.15 : 0);
      if (QS.get('noshadow')) sun.castShadow = false;
      composer.render();
      hud.draw(t, cam, { hero, teacher, biz, cop, cashier, robs, granny, kid, alarm, watch, sport, carts, gum: gumTaken, cup, donut, fs, FZ, bookStack });
    },
  };
}
