// «Бункер под кухней» — cutaway story, plasticine frog characters, 9:16, 30 fps. Times = voice-over times (audio/kitchen_voice.mp3).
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
import { KitchenHUD } from './kitchen_hud.js';
import { V3, sm, metal, box, cyl, shadowAll, frogify, hoodie, momDress, makeBelt, makeBed, makeNightstand, makeAlarm, makeBackpack, makeDoor, makeWindow, makePoster, makeRug, makePillow, makeMotor,
  FRG, makeFridge, makeStove, makeHood, makeCounter, makeBeanbag, makeTV, makePad, makeChips, makePizzaBox, makeBasket, makeCake, makeSausage, makeDesk, makeStool, makeBooks, makeCalendar, makeGrate,
  makeDrill, makeGrinder, makeMagazine, chalkWall, makeSpade, makeCrate, makeGarland, makeLantern, makePencil, makeTree } from './kitchen_models.js';

export const DURATION = 33.6;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time

// ---------- layout: section plane z = 0, floor y = 0 ----------
const XW = 5.8, ZN = -3.4, ZB = -3.0, CEIL = 2.7, SLAB = -0.25, FLB = -3.4; // house half-width, soil back, back wall face, ceiling, slab bottom, bunker floor
const BED = V3(-3.3, 0, -2.025), BEDH = { x: [-3.6, -3.0], z: [-1.8, -1.2] }, HOLE = V3(-3.3, 0, -1.5);
const FX0 = 1.45, FZ = -2.6; // fridge
const ROPEH = { x: [1.1, 1.8], z: [-2.95, -2.25] }, VENTH = { x: [4.8, 5.1], z: [-2.95, -2.55] };
const H = {
  SLB: { x: [-XW, XW], y: [SLAB, 0], zd: -ZN },
  SH: { x: [-3.6, -3.0], y: [FLB, SLAB], zd: 1.8 }, TUN: { x: [-3.6, 0.6], y: [FLB, -1.8], zd: 1.8 }, BUN: { x: [0.6, 5.0], y: [FLB, -1.3], zd: 2.95 },
  RP: { x: [1.1, 1.8], y: [-1.3, SLAB], zd: 2.95 }, VT: { x: [4.8, 5.1], y: [-1.3, SLAB], zd: 2.95 },
};

// ---------- key times (voice) ----------
const T_UP = 0.3, T_KICK = 0.5, T_DIVE = 0.64, T_SH0 = 0.95, T_SH1 = 2.15, T_TU1 = 3.2, T_BU1 = 3.7, T_FLOP = 4.0, T_SAFE = 4.16,
  T_MOM = 5.22, T_PEEK = 5.48, T_BUST = 6.82, T_EMPTY = 7.18, T_BED = 7.62, T_OUT = 8.36, T_PIL = 9.02, T_PIL2 = 10.0, T_MOT = 10.76, T_MOT2 = 11.62, T_BREATH = 12.32, T_FAKE = 13.62,
  T_STUFFY = 14.58, T_DUSH = 15.02, T_CUT = 16.24, T_DUCT = 16.74, T_VENT = 17.52, T_KITCH = 18.1, T_HUNGRY = 19.28, T_DRILL = 20.9, T_LIFT = 21.86, T_ROPE = 22.38, T_FRIDGE = 23.38,
  T_HEAR = 24.68, T_CREAK = 25.18, T_PUSH = 25.95, T_DOWN = 26.2, T_LAND = 27.0, T_BELT = 27.28, T_CONG = 27.68, T_PUN0 = 28.92, T_PUN = 30.2, T_MONTH = 31.02;
const stateT = (t) => (DBT ? DBT : t);

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.02 }, sat: { value: 1.1 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*grain;
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [0.0, [-3.05, 2.35, -1.05], [-3.4, 0.8, -2.45], 38],
  [0.3, [-2.95, 2.3, -0.85], [-3.35, 0.8, -2.35], 40],
  [0.62, [-1.3, 1.45, 1.8], [-2.8, 0.45, -1.3], 46],
  [0.95, [-1.4, 1.2, 1.9], [-3.0, 0.15, -1.4], 46],
  [1.3, [-2.8, -1.3, 3.4], [-3.25, -1.5, -1.2], 44, 'whip'],
  [2.15, [-2.8, -2.3, 3.4], [-3.15, -2.6, -1.2], 44],
  [3.2, [0.0, -2.35, 3.8], [-0.2, -2.6, -1.0], 46],
  [3.75, [1.6, -2.15, 4.4], [1.9, -2.45, -1.5], 46],
  [4.05, [1.9, -2.1, 4.2], [2.2, -2.45, -1.5], 45],
  [4.6, [0.9, 0.4, 15.5], [0.7, -0.5, -1.5], 46],
  [5.05, [0.9, 0.45, 15.0], [0.7, -0.5, -1.5], 46],
  [5.4, [-1.6, 1.5, 3.6], [-2.2, 1.0, -2.0], 46, 'whip'],
  [6.8, [-1.75, 1.45, 3.1], [-2.3, 0.95, -2.0], 45],
  [7.25, [-2.45, 1.7, 1.9], [-3.1, 0.65, -1.9], 42],
  [8.25, [-2.45, 1.65, 1.75], [-3.1, 0.65, -1.9], 42],
  [8.55, [-1.6, 1.35, 2.5], [-2.85, 0.5, -1.5], 44],
  [10.6, [-1.7, 1.3, 2.3], [-2.9, 0.55, -1.6], 42],
  [11.2, [-1.45, 1.2, 2.0], [-2.75, 0.55, -1.6], 42],
  [12.25, [-1.5, 1.2, 1.9], [-2.8, 0.55, -1.6], 42],
  [12.8, [-1.6, 1.45, 2.9], [-2.4, 0.85, -1.9], 44],
  [13.35, [-1.35, 1.5, 3.6], [-2.1, 0.95, -2.0], 46],
  [14.35, [-1.35, 1.5, 3.45], [-2.1, 0.95, -2.0], 46],
  [14.7, [2.6, -2.05, 3.4], [2.5, -2.5, -1.4], 44, 'whip'],
  [15.75, [2.75, -2.05, 3.2], [2.6, -2.5, -1.4], 44],
  [16.3, [3.7, -1.9, 3.2], [4.4, -1.8, -2.0], 44],
  [16.9, [3.7, -1.9, 3.1], [4.4, -1.75, -2.0], 44],
  [17.4, [3.9, 1.0, 3.7], [4.5, 1.35, -2.3], 46, 'whip'],
  [18.0, [3.8, 0.95, 3.8], [4.4, 1.2, -2.3], 46],
  [18.75, [2.9, -1.95, 3.3], [2.8, -2.45, -1.5], 44],
  [19.1, [2.7, -2.15, 2.8], [2.5, -2.7, -1.3], 40],
  [20.85, [2.6, -2.15, 2.6], [2.45, -2.7, -1.3], 40],
  [21.15, [2.4, -2.15, 3.3], [1.6, -2.1, -2.1], 44, 'whip'],
  [22.1, [2.4, -2.25, 3.3], [1.6, -2.25, -2.1], 44],
  [23.15, [2.15, 0.85, 2.7], [1.45, 0.55, -2.4], 42],
  [23.75, [2.05, 0.85, 2.45], [1.45, 0.5, -2.4], 40],
  [24.3, [2.5, -2.15, 3.4], [2.2, -2.55, -1.6], 44],
  [24.6, [2.5, 1.4, 3.7], [1.9, 0.9, -2.0], 44, 'whip'],
  [25.9, [2.45, 1.4, 3.45], [1.8, 0.9, -2.0], 44],
  [26.5, [2.15, 1.15, 3.1], [1.45, 0.35, -2.3], 44],
  [26.88, [2.3, -2.0, 3.7], [1.8, -2.5, -1.8], 46, 'whip'],
  [27.6, [2.3, -2.0, 3.45], [1.95, -2.5, -1.7], 44],
  [28.8, [2.35, -2.0, 3.15], [2.0, -2.45, -1.6], 42],
  [29.15, [2.55, -1.85, 4.3], [2.4, -2.4, -1.6], 46],
  [31.2, [2.5, -1.85, 4.0], [2.4, -2.4, -1.6], 46],
  [33.6, [1.2, 0.3, 14.5], [0.8, -0.6, -1.5], 46],
];
function camAt(t) {
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = clamp((t - a[0]) / (b[0] - a[0])); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const BEATS = [0.05, T_DIVE, T_SAFE, T_BUST, T_EMPTY, T_MOT2, T_FAKE, T_DUSH, T_DUCT, T_HUNGRY, T_LIFT, T_FRIDGE, T_CREAK, T_LAND, T_BELT, T_CONG, T_PUN, T_MONTH];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xe8f0f8, 40, 140);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- materials ----------
  const tSoil = TX.soil(7, '#a07850');
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const depthCol = (x, y, z, top) => { if (top) return new THREE.Color(Math.abs(x) > XW + 0.01 ? 0x6ac84a : 0xa07850); if (y > -0.14 && Math.abs(x) > XW + 0.01) return new THREE.Color(0x5ab83a);
    return new THREE.Color().lerpColors(new THREE.Color(0xc89a6a), new THREE.Color(0x5a3a22), clamp(-y / 6) ** 0.8).multiplyScalar(lerp(1, 0.72, clamp(-z / 0.8))); };
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.4, colorFn = depthCol) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = colorFn(x, Math.min(y, (y0 + y1) / 2 + (y - (y0 + y1) / 2) * 0.999), z, ay > 0.5 && n.getY(i) > 0 && y > -0.01); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g;
  }
  // world-UV box with a material per face (+x, -x, +y, -y, +z, -z)
  const wbox = (parent, x0, x1, y0, y1, z0, z1, mats, sc = 1.2) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); if (ay > 0.5) uv.setXY(i, p.getX(i) / sc, p.getZ(i) / sc); else if (ax > 0.5) uv.setXY(i, p.getZ(i) / sc, p.getY(i) / sc); else uv.setXY(i, p.getX(i) / sc, p.getY(i) / sc); }
    const m = new THREE.Mesh(g, mats); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  // rectangle minus holes → list of [x0,x1,z0,z1]
  const rectMinus = (x0, x1, z0, z1, holes) => { const xs = [...new Set([x0, x1, ...holes.flatMap((h) => h.x).filter((v) => v > x0 && v < x1)])].sort((a, b) => a - b), zs = [...new Set([z0, z1, ...holes.flatMap((h) => h.z).filter((v) => v > z0 && v < z1)])].sort((a, b) => a - b);
    const out = []; for (let j = 0; j < zs.length - 1; j++) { let run = null; const mz = (zs[j] + zs[j + 1]) / 2; for (let i = 0; i < xs.length - 1; i++) { const mx = (xs[i] + xs[i + 1]) / 2; const inH = holes.some((h) => mx > h.x[0] && mx < h.x[1] && mz > h.z[0] && mz < h.z[1]);
      if (!inH) { if (run) run[1] = xs[i + 1]; else run = [xs[i], xs[i + 1], zs[j], zs[j + 1]]; } else if (run) { out.push(run); run = null; } } if (run) out.push(run); } return out; };
  // wall with openings in the x-y plane → boxes
  const wallHoles = (parent, x0, x1, y0, y1, z0, z1, ops, mats) => { const xs = [...new Set([x0, x1, ...ops.flatMap((o) => [o[0], o[1]])])].sort((a, b) => a - b);
    for (let i = 0; i < xs.length - 1; i++) { const mx = (xs[i] + xs[i + 1]) / 2; const cut = ops.filter((o) => mx > o[0] && mx < o[1]); let ys = [y0, y1, ...cut.flatMap((o) => [o[2], o[3]])]; ys = [...new Set(ys)].sort((a, b) => a - b);
      for (let j = 0; j < ys.length - 1; j++) { const my = (ys[j] + ys[j + 1]) / 2; if (cut.some((o) => my > o[2] && my < o[3])) continue; wbox(parent, xs[i], xs[i + 1], ys[j], ys[j + 1], z0, z1, mats); } } };

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5aa8f0) }, hor: { value: new THREE.Color(0xe8f4ff) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.5,0.8,cl)*smoothstep(0.0,0.3,vP.y)*0.6); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xfff4e8, 0x9a8a78, 1.0); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35; }
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.3); sun.position.set(-8, 14, 16); sun.target.position.set(0, -1, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 10, bottom: -8, near: 1, far: 60 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdce8ff, 0.55); fill.position.set(6, 3, 20); scene.add(fill);
  const bedL = new THREE.PointLight(0xffe0b0, 1.6, 7, 1.4); bedL.position.set(-2.8, 2.4, -1.2); scene.add(bedL);
  const kitL = new THREE.PointLight(0xfff0d8, 1.6, 7, 1.4); kitL.position.set(2.8, 2.4, -1.2); scene.add(kitL);
  const bunL = [V3(1.6, -1.6, -0.8), V3(3.9, -1.6, -0.8)].map((p) => { const l = new THREE.PointLight(0xffc070, 0, 5.5, 1.3); l.position.copy(p); scene.add(l); return l; });
  const tunL = new THREE.PointLight(0xffc070, 0, 4, 1.5); tunL.position.set(-1.6, -2.2, -0.5); scene.add(tunL);
  const tvL = new THREE.PointLight(0x6ab8ff, 0, 2.5, 1.5); tvL.position.set(3.3, -2.6, -1.8); scene.add(tvL);

  // ---------- ground (section) ----------
  const G = new THREE.Group(); scene.add(G);
  const holes = Object.values(H);
  { const X0 = -40, X1 = 40, Y0 = -12, Y1 = 0;
    const xs = [...new Set([X0, X1, ...holes.flatMap((h) => h.x)])].sort((a, b) => a - b), ys = [...new Set([Y0, Y1, ...holes.flatMap((h) => h.y)])].sort((a, b) => a - b);
    const ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 1e-4;
    const faces = (x0, x1, y0, y1, zd) => { const g = boxGeo(x0, x1, y0, y1, ZN, -zd); const keep = [true, true, y1 === 0 || holes.some((h) => Math.abs(h.y[0] - y1) < 1e-6 && ov(h.x[0], h.x[1], x0, x1)), holes.some((h) => Math.abs(h.y[1] - y0) < 1e-6 && ov(h.x[0], h.x[1], x0, x1)), true, false];
      const idx = []; g.groups.forEach((gr, i) => { if (keep[i]) for (let k = gr.start; k < gr.start + gr.count; k++) idx.push(g.index.getX(k)); }); g.setIndex(idx); g.clearGroups(); return g; };
    const gs = [];
    for (let j = 0; j < ys.length - 1; j++) { let run = null; const my = (ys[j] + ys[j + 1]) / 2;
      const flush = () => { if (run && run.zd < -ZN - 1e-4) gs.push(faces(run.x0, run.x1, ys[j], ys[j + 1], run.zd)); run = null; };
      for (let i = 0; i < xs.length - 1; i++) { const mx = (xs[i] + xs[i + 1]) / 2; let zd = 0; for (const h of holes) if (mx > h.x[0] && mx < h.x[1] && my > h.y[0] && my < h.y[1]) zd = Math.max(zd, h.zd);
        if (run && run.zd === zd) run.x1 = xs[i + 1]; else { flush(); run = { x0: xs[i], x1: xs[i + 1], zd }; } }
      flush(); }
    { const g = new THREE.PlaneGeometry(X1 - X0, 60 + ZN, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0, (ZN - 60) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.4, p.getZ(i) / 2.4);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); const grassT = TX.grass(8); const gm = new THREE.MeshStandardMaterial({ map: grassT.map, roughness: 0.95, color: 0x8ad86a }); gm.map.repeat.set(12, 12); const gp = new THREE.Mesh(g, gm); gp.receiveShadow = true; G.add(gp); }
    const sMesh = new THREE.Mesh(mergeGeometries(gs), soilM); sMesh.receiveShadow = true; G.add(sMesh); }
  // stones / roots in the section face
  const inHole = (x, y, pad = 0.15) => holes.some((h) => x > h.x[0] - pad && x < h.x[1] + pad && y > h.y[0] - pad && y < h.y[1] + pad);
  { const r = rng(21); const stoneM = sm(0x8a8478, { flatShading: true, roughness: 0.9 }), stone2 = sm(0xb0a890, { flatShading: true, roughness: 0.9 });
    for (let i = 0; i < 260; i++) { const x = -14 + r() * 28, y = -0.4 - Math.pow(r(), 1.1) * 11; if (inHole(x, y)) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.08, 0), r() > 0.5 ? stoneM : stone2); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); }
    const rootM = sm(0x7a5034, { roughness: 0.9 });
    for (let k = 0; k < 16; k++) { const x0 = -12 + r() * 24; if (Math.abs(x0) < XW + 0.5 && r() > 0.3) continue; const pts = []; let x = x0, y = -0.05; for (let i = 0; i < 6; i++) { pts.push(V3(x, y, 0.004)); x += (r() - 0.5) * 0.5; y -= 0.15 + r() * 0.2; }
      if (pts.some((p) => inHole(p.x, p.y, 0.1))) continue; const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.02, 5), rootM); l.scale.z = 0.3; G.add(l); }
    // strata lines
    for (let k = 0; k < 5; k++) { const y = -0.9 - k * 0.95; const pts = []; for (let i = 0; i <= 80; i++) { const x = -20 + i * 0.5; pts.push(V3(x, y + Math.sin(x * 0.7 + k) * 0.08, 0.003)); }
      const segs = []; let cur = []; for (const p of pts) { if (inHole(p.x, p.y, 0.05)) { if (cur.length > 1) segs.push(cur); cur = []; } else cur.push(p); } if (cur.length > 1) segs.push(cur);
      for (const s of segs) { const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(s), s.length * 2, 0.012, 4), sm(0x7a5a3a, { roughness: 0.9 })); l.scale.z = 0.3; G.add(l); } }
    const bone = new THREE.Group(); const bm = sm(0xf0ead8); cyl(bone, 0.04, 0.04, 0.5, bm, 0, 0, 0, 10).rotation.z = Math.PI / 2; for (const s of [-1, 1]) for (const d of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), bm); b.position.set(s * 0.27, d * 0.04, 0); bone.add(b); } bone.position.set(-1.4, -4.8, 0.0); bone.rotation.z = 0.3; G.add(bone); }
  // backyard: trees, fence, hills
  { const r = rng(4); [[-9, -6, 4.5], [8.5, -7, 5], [-13, -12, 5.5], [12, -13, 6], [-4, -11, 5], [4, -12, 5.2], [0, -20, 6], [-18, -9, 5], [17, -9, 5.5]].forEach(([x, z, h], i) => { const tr = makeTree(h, i + 3); tr.position.set(x, 0, z); G.add(tr); });
    const fm = sm(0xf4ecd8); for (let x = -16; x <= 16; x += 0.45) box(G, 0.12, 1.0, 0.05, fm, x, 0.5, -6.5); box(G, 32, 0.08, 0.04, fm, 0, 0.75, -6.45); box(G, 32, 0.08, 0.04, fm, 0, 0.3, -6.45);
    const hM = new THREE.MeshStandardMaterial({ color: 0x8acb6a, roughness: 0.95 }); for (let i = 0; i < 7; i++) { const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), hM); hl.position.set(-60 + i * 22 + r() * 6, -4, -55 - r() * 25); hl.scale.set(18 + r() * 12, 9 + r() * 7, 10); G.add(hl); } }
  G.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  const mergeStatic = (root) => { root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(); const byMat = new Map(); const kill = [];
    root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.material.vertexColors || !o.visible || o.parent && !o.parent.visible) return; let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.morphAttributes = {};
      const e = byMat.get(o.material) || { geos: [], cast: false, ro: o.renderOrder }; e.geos.push(g); e.cast = e.cast || o.castShadow; byMat.set(o.material, e); kill.push(o); });
    for (const o of kill) o.parent.remove(o);
    for (const [mat, e] of byMat) { const m = new THREE.Mesh(mergeGeometries(e.geos), mat); m.castShadow = e.cast; m.receiveShadow = true; m.renderOrder = e.ro; root.add(m); } };
  mergeStatic(G);

  // ---------- house ----------
  const HOUSE = new THREE.Group(); scene.add(HOUSE);
  const cutM = sm(0xf4ede0, { roughness: 0.8 }), concM = new THREE.MeshStandardMaterial({ color: 0xb8b0a4, roughness: 0.9, map: TX.concrete(3).map });
  const paperT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#bfe0f0'; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#a8d4ea' : '#bfe0f0'; c.fillRect(i * 64, 0, 32, h); } const r = rng(6); for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(255,255,255,0.8)'; const x = r() * w, y = r() * h; c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? 5 : 11; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); } });
  const paperM = new THREE.MeshStandardMaterial({ map: paperT, roughness: 0.85 });
  const kitT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#fff4d8'; c.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(200,170,120,0.06)'; c.fillRect(r() * w, r() * h, 6, 6); } });
  const kitM = new THREE.MeshStandardMaterial({ map: kitT, roughness: 0.85 });
  const tileT = TX.tiles(11, '#f4f4f0', '#d8e8f0'); const tileM = new THREE.MeshStandardMaterial({ map: tileT.map, roughness: 0.4 }); tileM.map.repeat.set(1, 1);
  const plk = TX.planks(4); const plankM = new THREE.MeshStandardMaterial({ map: plk.map, roughness: 0.75 });
  const floorTileT = canvasTex(256, 256, (c, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#e8e2d4' : '#4a6a8a'; c.fillRect(i * 64, j * 64, 64, 64); } }); const fTileM = new THREE.MeshStandardMaterial({ map: floorTileT, roughness: 0.45 });
  // slab with holes (bed, rope, vent); caps fill them before digging
  const slabHoles = [BEDH, ROPEH, VENTH];
  for (const [x0, x1, z0, z1] of rectMinus(-XW, XW, ZN, 0, slabHoles)) wbox(HOUSE, x0, x1, SLAB, -0.04, z0, z1, [concM, concM, concM, concM, concM, concM]);
  for (const [x0, x1, z0, z1] of rectMinus(-XW, -0.12, ZB, 0, [BEDH])) wbox(HOUSE, x0, x1, -0.04, 0, z0, z1, [plankM, plankM, plankM, plankM, cutM, plankM], 1.6);
  for (const [x0, x1, z0, z1] of rectMinus(0.12, XW, ZB, 0, [ROPEH, VENTH])) wbox(HOUSE, x0, x1, -0.04, 0, z0, z1, [fTileM, fTileM, fTileM, fTileM, cutM, fTileM], 1.0);
  const caps = {}; for (const [k, h, m] of [['bed', BEDH, plankM], ['rope', ROPEH, fTileM], ['vent', VENTH, fTileM]]) { const g = new THREE.Group(); wbox(g, h.x[0], h.x[1], SLAB, -0.04, h.z[0], h.z[1], [concM, concM, concM, concM, concM, concM]); wbox(g, h.x[0], h.x[1], -0.04, 0, h.z[0], h.z[1], [m, m, m, m, m, m]); scene.add(g); caps[k] = g; }
  // walls
  const doorOp = [-1.75, -0.95, 0, 2.0], winB = [-5.25, -4.35, 1.0, 2.05], winK = [2.5, 3.5, 1.15, 2.0];
  wallHoles(HOUSE, -XW, -0.12, 0, CEIL, ZB - 0.2, ZB, [doorOp, winB], [paperM, paperM, paperM, paperM, paperM, paperM]);
  wallHoles(HOUSE, 0.12, XW, 0, CEIL, ZB - 0.2, ZB, [winK], [kitM, kitM, kitM, kitM, kitM, kitM]);
  wbox(HOUSE, 0.12, XW, 0, 0.9, ZB - 0.005, ZB + 0.002, [tileM, tileM, tileM, tileM, tileM, tileM], 0.6); // tiled splashback strip
  wbox(HOUSE, -0.12, 0.12, 0, CEIL, ZB - 0.2, 0, [paperM, kitM, cutM, cutM, cutM, cutM]);
  wbox(HOUSE, -XW - 0.2, -XW, SLAB, CEIL + 0.2, ZB - 0.2, 0, [paperM, cutM, cutM, cutM, cutM, cutM]); wbox(HOUSE, XW, XW + 0.2, SLAB, CEIL + 0.2, ZB - 0.2, 0, [cutM, kitM, cutM, cutM, cutM, cutM]);
  wbox(HOUSE, -XW - 0.2, XW + 0.2, CEIL, CEIL + 0.2, ZB - 0.2, 0, [cutM, cutM, cutM, sm(0xfaf6ee), cutM, cutM]);
  // skirting boards
  box(HOUSE, XW - 0.12, 0.08, 0.02, sm(0xffffff), -XW / 2 - 0.06, 0.04, ZB + 0.01); box(HOUSE, XW - 0.12, 0.08, 0.02, sm(0xffffff), XW / 2 + 0.06, 0.04, ZB + 0.01);
  // roof (gable prism): caps = attic section, sides = tiles
  { const s = new THREE.Shape(); s.moveTo(-XW - 0.55, 0); s.lineTo(XW + 0.55, 0); s.lineTo(0, 2.1); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: -ZN + 0.2, bevelEnabled: false }); g.translate(0, CEIL + 0.2, ZN - 0.1);
    const roofT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#c84a2a'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 48) { c.fillStyle = (x / 48 + y / 32) % 2 ? '#d8582a' : '#b8402a'; c.beginPath(); c.arc(x + 24 + (y / 32 % 2) * 24, y + 10, 26, 0, Math.PI); c.fill(); } }, [6, 2]);
    const r = new THREE.Mesh(g, [new THREE.MeshStandardMaterial({ color: 0xd8b888, roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: roofT, roughness: 0.7 })]); r.castShadow = true; r.receiveShadow = true; HOUSE.add(r);
    for (let i = -4; i <= 4; i++) box(HOUSE, 0.08, 0.08, -ZN, sm(0x9a6a3a), i * 1.2, CEIL + 0.3, ZN / 2); }
  // corridor behind the door (dark) + outside behind windows
  wbox(HOUSE, -2.6, -0.1, 0, CEIL, ZB - 1.4, ZB - 0.2, [sm(0xd8c8a8), sm(0xd8c8a8), sm(0xd8c8a8), sm(0xd8c8a8), sm(0xc8b898), sm(0xd8c8a8)].map((m) => { m.side = THREE.BackSide; return m; }));
  const wB = makeWindow(0.9, 1.05); wB.position.set(-4.8, 1.525, ZB - 0.1); HOUSE.add(wB); const wK = makeWindow(1.0, 0.85); wK.position.set(3.0, 1.575, ZB - 0.1); HOUSE.add(wK);
  const door = makeDoor(0.8, 2.0); door.position.set(-0.95, 0, ZB - 0.1); scene.add(door); const doorP = door.userData.panel;
  box(HOUSE, 0.92, 0.08, 0.22, sm(0xffffff), -1.35, 2.04, ZB - 0.1, 0.01); for (const x of [-1.77, -0.93]) box(HOUSE, 0.06, 2.06, 0.22, sm(0xffffff), x, 1.03, ZB - 0.1, 0.01);
  // bedroom furniture
  const bed = makeBed(); bed.position.copy(BED); scene.add(bed); const BU = bed.userData;
  const ns = makeNightstand(); ns.position.set(-4.4, 0, -2.75); HOUSE.add(ns); const alarm = makeAlarm(); alarm.position.set(-4.48, 0.55, -2.68); alarm.rotation.y = 0.45; scene.add(alarm);
  const poster = makePoster(); poster.position.set(-2.1, 1.55, ZB + 0.01); HOUSE.add(poster);
  const rug = makeRug(); rug.position.set(-2.2, 0.008, -0.9); HOUSE.add(rug);
  const bLamp = new THREE.Group(); cyl(bLamp, 0.01, 0.01, 0.4, sm(0x333333), 0, -0.2, 0, 6); const shade = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffd86a, side: THREE.DoubleSide, emissive: 0xffc860, emissiveIntensity: 0.3 })); shade.position.y = -0.45; shade.rotation.x = 0; bLamp.add(shade); const bLamp2 = bLamp.clone(); bLamp.position.set(-2.8, CEIL, -1.4); bLamp2.position.set(2.8, CEIL, -1.4); HOUSE.add(bLamp, bLamp2);
  const shelfB = new THREE.Group(); box(shelfB, 0.9, 0.04, 0.25, sm(0xc8864a), 0, 0, 0); [0xe8302a, 0x3a8ae8, 0xffd21f, 0x5ac83a].forEach((c, i) => box(shelfB, 0.06, 0.22, 0.17, sm(c), -0.3 + i * 0.08, 0.13, 0)); const toy = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), sm(0xe8302a)); toy.position.set(0.25, 0.11, 0); shelfB.add(toy); shelfB.position.set(-0.9, 1.6, ZB + 0.14); shadowAll(shelfB); HOUSE.add(shelfB);
  // kitchen
  const fridge = makeFridge(); fridge.position.set(FX0, 0, FZ); scene.add(fridge); const FU = fridge.userData;
  const stove = makeStove(); stove.position.set(4.3, 0, -2.65); HOUSE.add(stove); const SU = stove.userData; const hood = makeHood(CEIL - 0.02); hood.position.set(4.3, 0, -2.72); HOUSE.add(hood);
  const counter = makeCounter(1.9); counter.position.set(2.9, 0, -2.68); HOUSE.add(counter);
  const kTable = new THREE.Group(); box(kTable, 0.9, 0.05, 0.7, sm(0xf4f0e8), 0, 0.74, 0, 0.02); cyl(kTable, 0.04, 0.05, 0.72, metal(0x888888), 0, 0.37, 0, 10); cyl(kTable, 0.25, 0.28, 0.03, metal(0x888888), 0, 0.015, 0, 18); kTable.position.set(1.5, 0, -0.75);
  const fruit = new THREE.Group(); cyl(fruit, 0.16, 0.1, 0.08, sm(0xe8d8b8), 0, 0.04, 0, 16); [[0, 0xff7a1a], [0.07, 0xe8302a], [-0.07, 0xffd21f]].forEach(([x, c]) => { const f = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), sm(c)); f.position.set(x, 0.1, (hash(x * 9) - 0.5) * 0.05); fruit.add(f); }); fruit.position.set(0, 0.765, 0); kTable.add(fruit); shadowAll(kTable);
  // the vent pipe (grows from the bunker up into the hood duct)
  const pipePts = [V3(4.95, -1.35, -2.75), V3(4.95, 0.5, -2.75), V3(4.95, 2.05, -2.75), V3(4.85, 2.25, -2.75), V3(4.45, 2.28, -2.75)];
  const pipeCurve = new THREE.CatmullRomCurve3(pipePts, false, 'catmullrom', 0.2); const pipeGeo = new THREE.TubeGeometry(pipeCurve, 120, 0.085, 14); const pipeM = metal(0xb8bcc0, 0.32); const pipe = new THREE.Mesh(pipeGeo, pipeM); pipe.castShadow = true; scene.add(pipe);
  const pipeIdx = pipeGeo.index.count; const pipeRings = new THREE.Group(); for (let i = 1; i < 9; i++) { const p = pipeCurve.getPointAt(i / 9); const rg = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 18), pipeM); rg.position.copy(p); const tg = pipeCurve.getTangentAt(i / 9); rg.quaternion.setFromUnitVectors(V3(0, 0, 1), tg); rg.userData.u = i / 9; pipeRings.add(rg); } scene.add(pipeRings);
  const grille = new THREE.Group(); box(grille, 0.32, 0.03, 0.32, metal(0x8a8a8a, 0.4), 0, 0, 0); for (let i = 0; i < 4; i++) box(grille, 0.28, 0.035, 0.025, sm(0x2a2a2a), 0, -0.005, -0.1 + i * 0.065); grille.position.set(4.95, -1.31, -2.75); scene.add(grille);

  // ---------- bunker ----------
  const BUNK = new THREE.Group(); scene.add(BUNK);
  { const wT = TX.planks(6); const m = new THREE.MeshStandardMaterial({ map: wT.map, roughness: 0.85 }); m.map.repeat.set(3, 1.2); const back = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.1), m); back.position.set(2.8, -2.35, -2.94); back.receiveShadow = true; BUNK.add(back);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.04, 2.95), plankM); fl.position.set(2.8, FLB + 0.02, -1.475); fl.receiveShadow = true; BUNK.add(fl);
    for (const x of [0.75, 2.2, 3.6, 4.85]) { box(BUNK, 0.12, 2.1, 0.12, sm(0x8a5a32), x, -2.35, -2.85); box(BUNK, 0.12, 0.12, 2.95, sm(0x8a5a32), x, -1.36, -1.47); } }
  const pops = []; const pop = (obj, t0, t1 = 99, parent = scene) => { parent.add(obj); pops.push({ obj, t0, t1, s: obj.scale.clone() }); return obj; };
  const tvC = document.createElement('canvas'); tvC.width = 256; tvC.height = 160; const tvT = new THREE.CanvasTexture(tvC); tvT.colorSpace = THREE.SRGBColorSpace;
  const beanM = makeBeanbag(0xff7a2a); beanM.scale.set(0.82, 0.78, 0.82); const bean = pop(beanM, 3.62, 29.2); bean.position.set(2.5, FLB, -1.3);
  const crTV = pop(makeCrate(0.6, 0.42, 0.45, null), 3.68, 29.1); crTV.position.set(3.55, FLB, -2.4); crTV.rotation.y = -0.35;
  const tv = pop(makeTV(tvT), 3.75, 29.05); tv.position.set(3.55, FLB + 0.42, -2.4); tv.rotation.y = -0.45;
  const brug = pop(makeRug(), 3.6, 29.3); brug.position.set(2.6, FLB + 0.045, -1.2);
  const chips = [pop(makeChips(0xffd21f, 'ЧИПСЫ'), 3.85, 29.15), pop(makeChips(0x3ac85a, 'ХРУСТ'), 3.9, 29.2)]; chips[0].position.set(1.55, FLB + 0.14, -1.0); chips[0].rotation.set(-0.3, 0.3, 0.1); chips[1].position.set(1.85, FLB + 0.1, -0.7); chips[1].rotation.set(-1.4, 0, 0.5);
  const pizza = pop(makePizzaBox(), 3.95, 29.25); pizza.position.set(3.3, FLB + 0.04, -0.75); pizza.rotation.y = 0.3;
  const lant = pop(makeLantern(), 3.8, 99); lant.position.set(4.5, FLB + 0.04, -0.6);
  const garl = pop(makeGarland(0.8, 4.8, -1.48, -2.8, 18), 3.7, 29.3);
  const chalk = chalkWall(1.3, 0.65); chalk.position.set(1.65, -2.05, -2.93); BUNK.add(chalk);
  const crB = pop(makeCrate(0.55, 0.42, 0.42, 'ПОДПИШИСЬ'), 3.72, 99); crB.position.set(4.55, FLB, -2.55); crB.rotation.y = -0.15;
  // punishment set
  const desk = pop(makeDesk(), 29.5); desk.position.set(2.75, FLB, -1.2);
  const stool = pop(makeStool(), 29.55); stool.position.set(2.75, FLB, -1.85);
  const books = pop(makeBooks([['МАТЕМАТИКА', '#3a6ad8'], ['РУССКИЙ ЯЗ.', '#e8302a'], ['ФИЗИКА', '#3a9a5a'], ['ИСТОРИЯ', '#8a4ab8'], ['ХИМИЯ', '#e88a1a'], ['ГЕОГРАФИЯ', '#2aa8b8']]), 29.65); books.position.set(2.25, FLB + 0.645, -1.15); books.rotation.y = 0.15;
  const books2 = pop(makeBooks([['АЛГЕБРА', '#c83a5a'], ['БИОЛОГИЯ', '#5aa83a'], ['ГЕОМЕТРИЯ', '#3a5ad8'], ['ЛИТЕРАТУРА', '#a86a2a']]), 29.75); books2.position.set(1.4, FLB, -2.3); books2.rotation.y = -0.4;
  const notebook = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.012, 0.22), sm(0xf4f4ff)); notebook.position.set(2.85, FLB + 0.652, -1.3); pop(notebook, 29.7);
  const cal = makeCalendar(); cal.position.set(3.9, -2.05, -2.92); pop(cal, 29.8);
  const grate = makeGrate(1.75, 1.55); grate.rotation.y = Math.PI / 2; grate.position.set(0.62, FLB, -0.9); pop(grate, 29.9);
  // digging fills
  const fSh = mkFill(H.SH, 'y-'), fTu = mkFill(H.TUN, 'x+'), fBu = mkFill(H.BUN, 'x+'), fRp = mkFill(H.RP, 'y+'), fVt = mkFill(H.VT, 'y+');
  // rope elevator
  const basket = makeBasket(); scene.add(basket); const bCake = makeCake(); bCake.position.set(-0.04, 0.02, 0.0); bCake.scale.setScalar(0.85); basket.add(bCake); const bSaus = makeSausage(); bSaus.position.set(0.05, 0.08, 0.03); bSaus.rotation.y = 0.5; basket.add(bSaus);
  const fCake = makeCake(); fCake.position.set(0.12, 0.77, -0.05); fridge.add(fCake); const fSaus = makeSausage(); fSaus.position.set(-0.1, 0.8, 0.08); fridge.add(fSaus);
  const ropeM = sm(0xd8c08a, { roughness: 0.9 }); const ropes = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 6), ropeM); m.castShadow = true; scene.add(m); return m; });
  const setRope = (m, a, b) => { const d = b.clone().sub(a); m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(1, Math.max(0.001, d.length()), 1); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); };

  // ---------- particles ----------
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; for (let i = 0; i < 70; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, transparent: true, opacity: 0.8, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const clods = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 0), sm(0x8a6038, { roughness: 0.95, flatShading: true }), 80); clods.frustumCulled = false; clods.castShadow = true; scene.add(clods);
  const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffd060, toneMapped: false }), 40); sparks.frustumCulled = false; scene.add(sparks);
  const glowT = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,200,120,0.8)'); gr.addColorStop(0.45, 'rgba(255,150,60,0.3)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const heat = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0xff7a3a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); heat.scale.set(2.4, 2.4, 1); scene.add(heat);

  // ---------- characters ----------
  const hero = new Char3D({ smooth: true, skin: '#5cc93a', coat: '#f2b233', pants: '#1e9a8f', shoes: '#f4efe2', sole: '#e8402a', coatLen: 0, cuff: '#f2b233' }); frogify(hero); hoodie(hero);
  scene.add(hero.group); hero.group.scale.setScalar(0.72);
  const mom = new Char3D({ smooth: true, skin: '#6fd04a', coat: '#e85a8a', pants: '#6fd04a', shoes: '#e8306a', sole: '#8a1a3a', coatLen: 0, skirt: '#e85a8a', cuff: '#e85a8a' }); frogify(mom, { mom: true, lashes: true }); momDress(mom);
  scene.add(mom.group); mom.group.scale.setScalar(0.86);
  const people = [hero, mom];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial || o.material.isMeshBasicMaterial) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); };
  const spade = makeSpade(); holdIn(spade, hero, 1, 0.35); spade.scale.setScalar(1.3);
  const backpack = makeBackpack(); scene.add(backpack);
  const pilA = makePillow(), pilB = makePillow(); hero.hands[0].add(pilA); pilA.position.set(0.0, -0.12, 0.1); hero.hands[1].add(pilB); pilB.position.set(0.0, -0.12, 0.1);
  const motor = makeMotor(); scene.add(motor); const motorH = makeMotor(); hero.hands[1].add(motorH); motorH.position.set(0, -0.12, 0.1); motorH.scale.setScalar(1.3);
  const mag = makeMagazine(); hero.hands[0].add(mag); mag.position.set(0, -0.05, 0.06);
  const grinder = makeGrinder(); hero.hands[0].add(grinder); grinder.position.set(0, -0.06, 0.02); grinder.scale.setScalar(1.3);
  const drill = makeDrill(); hero.hands[0].add(drill); drill.position.set(0, -0.06, 0.02); drill.scale.setScalar(1.3);
  const pad = makePad(); hero.hands[0].add(pad); pad.position.set(-0.08, -0.08, 0.06); pad.scale.setScalar(1.4);
  const hCake = makeCake(); hero.hands[1].add(hCake); hCake.position.set(0, -0.12, 0.08); hCake.scale.setScalar(1.2);
  const pencil = makePencil(); holdIn(pencil, hero, 0, Math.PI / 2); pencil.scale.setScalar(1.5);
  const belt = makeBelt(); mom.hands[0].add(belt); belt.position.set(0, -0.06, 0.02); belt.scale.setScalar(1.8);
  const spat = new THREE.Group(); cyl(spat, 0.012, 0.012, 0.25, sm(0x3a2a1a), 0, -0.1, 0, 6); box(spat, 0.09, 0.1, 0.01, metal(0xcccccc, 0.3), 0, -0.26, 0, 0.005); mom.hands[1].add(spat); spat.position.set(0, -0.04, 0.02); spat.rotation.x = -0.5;
  const hearts = null;

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.8; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && !Array.isArray(m) && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.25, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new KitchenHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const blink = (t, ph = 0) => ((t + ph) % 3.1) < 0.11;
  const SIT = { legR: [1.4, 0.12], legL: [1.4, 0.16], kneeR: 1.45, kneeL: 1.45, hipY: -0.4 };
  const SLUMP = { legR: [1.4, 0.22], legL: [1.4, 0.3], kneeR: 1.15, kneeL: 1.1, footR: -0.3, footL: -0.3, hipY: -0.4, spine: [-0.4, 0, 0], head: [0.3, 0, 0] };
  const SEAT = FLB + 0.09, SZ = -1.38; // root height / z while sunk into the beanbag
  const DIG = (ts, fwd = 0) => { const sw = Math.sin(ts * 13); return { spine: [0.4 + sw * 0.12, 0, 0], armR: [0.95 + sw * 0.4, 0.15, 0], elbowR: 0.5, armL: [0.75 + sw * 0.4, -0.05, 0], elbowL: 0.7, kneeR: 0.5, kneeL: 0.5, hipY: -0.1, legR: [0.35 + fwd, 0.08], legL: [0.45, 0.08], head: [0.1, 0, 0] }; };
  const shY = (ts) => lerp(-0.75, FLB, smooth(seg(ts, T_SH0 + 0.05, T_SH1)));
  const tunX = (ts) => lerp(-3.3, 0.45, smooth(seg(ts, T_SH1 + 0.05, T_TU1)));
  const basketY = (ts) => { // basket bottom height
    if (ts < T_ROPE - 0.1) return FLB; if (ts < 23.3) return lerp(FLB, 0.1, smoother(seg(ts, T_ROPE - 0.1, 23.25)));
    if (ts < 23.85) return 0.1; if (ts < 24.35) return lerp(0.1, FLB + 0.65, smooth(seg(ts, 23.85, 24.35)));
    if (ts < 24.45) return FLB + 0.65; if (ts < T_PUSH) return lerp(FLB + 0.65, -0.55, smooth(seg(ts, 24.45, 25.8)));
    if (ts < 26.25) return -0.55; return Math.max(FLB, -0.55 - 4.9 * (ts - 26.25) ** 2 * 1.6); };
  const fridgeX = (ts) => lerp(FX0, 0.6, smooth(seg(ts, T_PUSH + 0.05, 26.4)));

  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; let blinkOK = true; hero.look = [0, 0];
    for (const o of [spade, pilA, pilB, motorH, mag, grinder, drill, pad, hCake, pencil]) o.visible = false;
    hero.group.rotation.set(0, 0, 0);
    if (ts < T_UP) { // asleep → eyes snap open (alarm)
      hero.group.position.set(-3.3, 0.86, -1.26); hero.group.rotation.set(-Math.PI / 2, 0, 0); p = { armR: [0.1, 0.12, 0], armL: [0.1, 0.12, 0] }; f = ts < 0.08 ? { eyes: 'closed', mouth: 'flat' } : { eyes: 'wide', mouth: 'o', brow: 'up' }; blinkOK = false; hero.look = [0.0, 0.3];
    } else if (ts < T_DIVE) { // leap out of bed, kick the backpack
      const u = seg(ts, T_UP, 0.52); const e = smooth(u); const x = lerp(-3.3, -2.35, e), z = lerp(-1.26, -0.65, e), y = lerp(0.98, 0, e) + Math.sin(u * Math.PI) * 0.45;
      hero.group.position.set(x, y, z); hero.group.rotation.set(lerp(-Math.PI / 2, 0, smooth(seg(ts, T_UP, 0.45))), lerp(0, 0.4, e), 0, 'YXZ'); spade.visible = ts > 0.42;
      p = { armR: [2.4, 0.3, 0], armL: [2.0, 0.4, 0], elbowR: 0.3, elbowL: 0.6, legR: [0.4, 0.1], legL: [-0.2, 0.1], kneeR: 0.8, kneeL: 0.3 }; f = { eyes: 'wide', mouth: 'grin', brow: 'angry' };
      if (ts > 0.48) { const k = seg(ts, 0.48, T_DIVE); p = { armR: [0.6, 0.3, 0], armL: [1.0, 0.2, 0], elbowL: 0.5, legR: [lerp(-0.4, 1.2, Math.sin(k * Math.PI)), 0.05], legL: [0, 0.05], kneeR: 0.3, spine: [-0.1, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_SH0) { // head-first dive under the bed into the floor
      const u = seg(ts, T_DIVE, T_SH0); const x = lerp(-2.35, HOLE.x, smooth(u)), z = lerp(-0.65, HOLE.z, smooth(u)), y = lerp(0.15, -0.75, easeIn(u)) + Math.sin(u * Math.PI) * 0.12;
      hero.group.position.set(x, y, z); hero.group.rotation.set(lerp(0.3, 1.5, smooth(u * 1.6)), lerp(0.4, -2.35, smooth(u * 2)), 0, 'YXZ'); spade.visible = true;
      p = { armR: [3.0, 0.1, 0], armL: [3.0, 0.1, 0], elbowR: 0.1, elbowL: 0.1, legR: [-0.3, 0.05], legL: [-0.1, 0.05], kneeR: 0.4, kneeL: 0.6, head: [-0.5, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' };
    } else if (ts < T_SH1) { // dig down the shaft
      place(hero, HOLE.x, shY(ts), HOLE.z + 0.15, 0.3); spade.visible = true; p = DIG(ts); f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (ts < T_TU1) { // dig the tunnel toward the kitchen
      place(hero, tunX(ts), FLB, -0.9, Math.PI / 2 - 0.45); spade.visible = true; p = DIG(ts * 1.1, 0.2); f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (ts < T_FLOP) { // carve the room, run to the beanbag
      const u = seg(ts, T_TU1, T_BU1); spade.visible = ts < T_BU1; place(hero, lerp(0.45, 1.55, u), FLB, -0.9, Math.PI / 2 - 0.45); p = DIG(ts * 1.3, 0.2); f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > T_BU1) { const k = seg(ts, T_BU1, T_FLOP); place(hero, lerp(1.55, 2.4, k), Math.sin(k * Math.PI) * 0.08, lerp(-0.9, -1.05, k), 1.0); hero.group.position.y = FLB + Math.sin(k * Math.PI) * 0.08; p = walkPose(ts * 14, 0.6, 0.5); f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_STUFFY) {
      if (ts < 5.1 || ts > 14.3) { // chill on the beanbag
        const k = smooth(seg(ts, T_FLOP, 4.25)); place(hero, 2.5, lerp(FLB + 0.1, SEAT, k) + Math.sin(k * Math.PI) * 0.4, lerp(-1.15, SZ, k), lerp(1.0, 0.25, k)); p = { ...SLUMP, armR: [0.9, 0.25, 0], elbowR: 1.2, armL: [0.9, 0.25, 0], elbowL: 1.2 }; pad.visible = ts > 4.25; f = { eyes: 'happy', mouth: 'grin' };
        if (ts > 4.5) { const bt = Math.sin(ts * 24) * 0.05; p.armR = [0.95 + bt, 0.25, 0]; p.armL = [0.95 - bt, 0.25, 0]; f = { eyes: 'open', mouth: Math.sin(ts * 3) > 0.4 ? 'grin' : 'smile', brow: 'angry' }; hero.look = [0.35, 0]; }
      } else if (ts > T_OUT - 0.05 && ts < 13.4) { // back upstairs: climb out, stuff pillows, motor
        if (ts < 8.95) { const u = seg(ts, T_OUT - 0.05, 8.7); const v = seg(ts, 8.6, 8.95); place(hero, lerp(HOLE.x, -2.4, smooth(v)), lerp(-1.3, 0, easeOut(u)), lerp(HOLE.z, -1.1, smooth(v)), lerp(0, 0.6, v)); p = { armR: [2.6, 0.3, 0], armL: [2.6, 0.3, 0], elbowR: 0.5, elbowL: 0.5, kneeR: 0.6 * (1 - v), kneeL: 0.6 * (1 - v) }; f = { eyes: 'open', mouth: 'smile', brow: 'angry' }; hero.look = [0.4, 0]; }
        else if (ts < T_MOT) { place(hero, -2.4, 0, -1.55, -1.2); const k1 = seg(ts, 9.35, 9.8), k2 = seg(ts, 10.05, 10.5); pilA.visible = ts < 9.75; pilB.visible = ts < 10.45;
          p = { armR: [1.2 + Math.sin(k1 * Math.PI) * 0.6, 0.1, 0], elbowR: 0.8 - Math.sin(k1 * Math.PI) * 0.6, armL: [1.2 + Math.sin(k2 * Math.PI) * 0.6, 0.1, 0], elbowL: 0.8 - Math.sin(k2 * Math.PI) * 0.6, spine: [0.15 + 0.2 * Math.sin(Math.max(k1, k2) * Math.PI), 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; hero.group.rotation.y = -1.2 + 0.5 * smooth(seg(ts, 10.45, T_MOT)); }
        else if (ts < T_BREATH) { place(hero, -2.3, 0, -1.4, -0.9); motorH.visible = ts < 11.25; const k = seg(ts, 11.0, 11.3); p = { armR: [0.6, 0.2, 0], elbowR: 1.2, armL: [0.9 + k * 0.3, 0.1, 0], elbowL: 1.0, spine: [0.1 + k * 0.5, 0, 0], kneeR: 0.4 * k, kneeL: 0.4 * k, hipY: -0.06 * k }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
          if (ts > 11.3) { const kk = smooth(seg(ts, 11.3, 11.6)); p = { armR: [0.4, 0.2, 0], armL: [1.4 - kk * 0.6, 0.1, 0], elbowL: 0.5, spine: [0.6 * (1 - kk), 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: null }; hero.group.rotation.y = lerp(-0.9, 0.2, kk); } }
        else { place(hero, -2.3, 0, -1.4, 0.2); p = { armR: [1.5, 0.4, 0], elbowR: 1.5, armL: [0.3, 0.2, 0], head: [0, 0, 0.1] }; f = { eyes: 'happy', mouth: 'grin' };
          if (ts > 12.85) { const u = seg(ts, 12.85, 13.35); hero.group.position.set(lerp(-2.3, HOLE.x, smooth(u)), (u < 0.5 ? Math.sin(u * Math.PI) * 0.3 : lerp(0.3, -1.6, (u - 0.5) * 2)), lerp(-1.4, HOLE.z, smooth(u))); hero.group.rotation.set(0, lerp(0.2, -2.3, u), 0); p = { armR: [2.8, 0.2, 0], armL: [2.8, 0.2, 0], legR: [0.3, 0.05], legL: [0.3, 0.05], kneeR: 0.5, kneeL: 0.5 }; } }
      } else hero.group.visible = false;
    } else if (ts < T_HUNGRY - 0.3) { // stuffy → vent
      if (ts < 15.8) { place(hero, 2.5, SEAT, SZ, 0.25); const fan = Math.sin(ts * 18); p = { ...SLUMP, armR: [0.7, 1.0, 0.0], elbowR: 1.3 + fan * 0.35, armL: [0.3, 0.6, 0], elbowL: 0.3 }; mag.visible = true; f = { eyes: 'half', mouth: 'open', brow: 'worried' }; if (ts > 15.2) f.mouth = Math.sin(ts * 9) > 0 ? 'open' : 'wavy'; blinkOK = false; }
      else if (ts < 16.2) { const u = seg(ts, 15.8, 16.2); place(hero, lerp(2.5, 4.55, smooth(u)), lerp(SEAT + 0.05, FLB, smooth(seg(ts, 15.8, 15.95))), lerp(SZ, -2.25, u), 1.2); p = walkPose(ts * 14, 0.55, 0.4); f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      else if (ts < 17.4) { place(hero, 4.55, FLB, -2.25, 0.5); grinder.visible = ts < 17.0; const jit = Math.sin(ts * 60) * 0.03; p = { armR: [2.7 + jit, 0.35, 0], elbowR: 0.6, armL: [2.6, 0.2, 0], elbowL: 0.4, spine: [-0.15, 0, 0], head: [-0.4, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; hero.look = [0, 0.5]; }
      else { const u = seg(ts, 17.4, 17.8); place(hero, lerp(4.55, 3.6, smooth(u)), FLB, lerp(-2.25, -1.3, smooth(u)), 0.0); p = ts < 17.8 ? walkPose(ts * 12, 0.45) : { armR: [0.4, 1.1, 0], elbowR: 0.4, armL: [0.4, 1.1, 0], elbowL: 0.4, spine: [-0.12 + Math.sin(ts * 3) * 0.04, 0, 0], head: [-0.25, 0, 0] }; f = ts < 17.8 ? { eyes: 'open', mouth: 'smile' } : { eyes: 'closed', mouth: 'o' }; blinkOK = false; if (ts > 18.4) f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_DRILL) { // hungry, slumped
      place(hero, 2.5, SEAT - 0.02, SZ, 0.25); const gr = Math.sin(ts * 30) * 0.02 * (Math.sin(ts * 2.2) > 0.3 ? 1 : 0); p = { ...SLUMP, spine: [-0.45, 0, gr], head: [0.35, 0, 0.25], armR: [0.25, 0.7, 0], elbowR: 0.2, armL: [0.6, 0.05, 0], elbowL: 1.8 }; f = { eyes: 'half', mouth: 'wavy', brow: 'worried' }; blinkOK = false;
    } else if (ts < T_LIFT) { // drill up into the fridge
      const u = seg(ts, T_DRILL, 21.1); place(hero, lerp(2.5, 1.65, smooth(u)), lerp(SEAT, FLB, smooth(u)), lerp(SZ, -2.2, smooth(u)), 0.3); if (ts < 21.1) { p = walkPose(ts * 14, 0.5, 0.4); f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      else { drill.visible = true; const jit = Math.sin(ts * 70) * 0.025; p = { armR: [2.9 + jit, 0.1, 0], elbowR: 0.2, armL: [2.7, 0.05, 0], elbowL: 0.4, spine: [-0.18, 0, jit], head: [-0.45, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; hero.look = [0, 0.5]; }
    } else if (ts < 24.4) { // pull the rope
      place(hero, 1.78, FLB, -2.22, 0.25); const pull = ts > T_ROPE - 0.1 && ts < 23.3 || ts > 23.85 && ts < 24.35; const ph = Math.sin(ts * 9) * (pull ? 1 : 0);
      p = { armR: [2.5 + ph * 0.35, 0.05, 0], elbowR: 0.6 - ph * 0.3, armL: [2.5 - ph * 0.35, 0.05, 0], elbowL: 0.6 + ph * 0.3, spine: [-0.1, 0, ph * 0.05], kneeR: 0.15, kneeL: 0.15, legR: [0.1, 0.08], legL: [-0.05, 0.08] }; f = { eyes: pull ? 'squeeze' : 'wide', mouth: pull ? 'grin' : 'o', brow: pull ? 'angry' : 'up' }; hero.look = [0, 0.4];
      if (ts > 24.1) { place(hero, 1.9, FLB, -1.9, 0.3); hCake.visible = true; p = { armR: [0.6, 0.2, 0], elbowR: 1.3, armL: [1.3, 0.2, 0], elbowL: 1.5 }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_PUN0 + 0.4) { // eat on the beanbag → mom lands → caught
      place(hero, 2.5, SEAT, SZ, 0.0); hCake.visible = ts < T_LAND + 0.15; const ch = Math.sin(ts * 14); p = { ...SLUMP, armL: [1.5 + ch * 0.12, 0.25, 0], elbowL: 1.9, armR: [0.5, 0.3, 0], elbowR: 1.4 }; f = { eyes: 'happy', mouth: ch > 0 ? 'chew' : 'smile' };
      if (ts > 26.4) { f = { eyes: 'open', mouth: 'chew', brow: 'up' }; hero.look = [-0.4, 0.35]; }
      if (ts > T_LAND - 0.05) { const k = smooth(seg(ts, T_LAND - 0.05, T_LAND + 0.15)); hero.group.position.y = SEAT + Math.sin(k * Math.PI) * 0.25; p = { ...SLUMP, armR: [1.8, 0.8, 0], elbowR: 1.6, armL: [1.8, 0.8, 0], elbowL: 1.6, spine: [-0.5, 0, 0], head: [-0.15, 0, 0] }; f = { eyes: 'wide', mouth: 'scream', brow: 'worried' }; blinkOK = false; hero.look = [-0.5, 0]; }
      if (ts > T_CONG) { p = { ...SLUMP, armR: [0.6, 0.9, 0], elbowR: 2.2, armL: [0.6, 0.9, 0], elbowL: 2.2, spine: [-0.4, 0, Math.sin(ts * 40) * 0.03], head: [0.1, 0, 0] }; f = { eyes: 'wide', mouth: 'wavy', brow: 'worried' }; }
    } else { // punishment: homework at the desk
      place(hero, 2.75, FLB + 0.04, -1.85, 0); pencil.visible = true; const w = Math.sin(ts * 11); p = { ...SIT, armR: [1.25 + w * 0.05, 0.05, 0.1], elbowR: 0.75, armL: [1.0, 0.15, 0], elbowL: 1.3, spine: [0.25, 0, 0], head: [0.25, 0, 0] }; f = { eyes: 'half', mouth: 'frown', brow: 'worried' }; hero.look = [0, -0.35];
      if (Math.sin(ts * 0.9) > 0.85) { f = { eyes: 'open', mouth: 'frown', brow: 'worried' }; p.head = [0, 0.15, 0]; hero.look = [0.3, 0]; }
    }
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' };
    hero.pose(p); hero.setFace(f);
  }

  function momUpdate(t, ts) {
    let p = { armR: [0.15, 0.1, 0], armL: [0.15, 0.1, 0] }, f = { eyes: 'open', mouth: 'smile', brow: null }; mom.group.visible = true; mom.group.rotation.set(0, 0, 0); belt.visible = false; spat.visible = false; mom.look = [0, 0]; let blinkOK = true;
    const peek = (k) => { place(mom, -1.35, 0, ZB - 0.35 + 0.3 * k, 0); p = { spine: [0.28 * k, 0, -0.22 * k], head: [0, 0, 0.25 * k], armR: [0.4, 0.2, 0], elbowR: 1.4, armL: [0.9 * k, 0.2, 0], elbowL: 0.8 }; };
    if (ts > T_MOM && ts < 8.45) { const k = smooth(seg(ts, T_PEEK - 0.05, T_PEEK + 0.3)) * (1 - smooth(seg(ts, 8.1, 8.45))); peek(k); f = { eyes: 'open', mouth: 'smile', brow: null }; mom.look = [-0.5, -0.2];
      if (ts > T_BUST) { f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; mom.look = [-0.6, -0.3]; }
      if (ts > T_BED) { f = { eyes: 'wide', mouth: 'open', brow: 'angry' }; p.armL = [1.3, 0.5, 0]; p.elbowL = 0.4; blinkOK = false; } }
    else if (ts > 13.2 && ts < 14.45) { const k = smooth(seg(ts, 13.3, 13.6)) * (1 - smooth(seg(ts, 14.1, 14.45))); peek(k); f = { eyes: 'happy', mouth: 'smile' }; p.armR = [0.6, 0.3, 0]; p.elbowR = 2.0; p.armL = [0.6, 0.3, 0]; p.elbowL = 2.0; }
    else if (ts > 16.4 && ts < 19.0) { place(mom, 3.65, 0, -1.85, -0.75); spat.visible = true; const fl = Math.sin(ts * 5); p = { armL: [1.2 + fl * 0.3, 0.2, 0], elbowL: 0.6, armR: [0.3, 0.2, 0], head: [0, 0.3, 0] }; f = { eyes: 'happy', mouth: 'smile' }; mom.look = [0.4, 0]; }
    else if (ts > 24.2 && ts < T_DOWN + 0.4) { // kitchen: hears the creak, pushes the fridge, jumps
      place(mom, 2.55, 0, -1.75, -0.2); f = { eyes: 'open', mouth: 'smile' }; spat.visible = ts < 25.5;
      if (ts > T_CREAK - 0.05) { mom.group.rotation.y = lerp(-0.2, -0.75, smooth(seg(ts, T_CREAK, 25.5))); p = { armR: [0.3, 0.2, 0], armL: [1.6, 0.6, 0], elbowL: 2.2, head: [0.1, -0.3, 0.2] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; mom.look = [-0.5, -0.3]; }
      if (ts > 25.6) { belt.visible = true; p = { armR: [2.4, 0.2, 0], elbowR: 0.6, armL: [0.4, 0.3, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      if (ts > T_PUSH) { const u = smooth(seg(ts, T_PUSH, 26.4)); place(mom, lerp(2.55, 1.6, u), 0, lerp(-1.75, -2.45, u), -1.2); belt.visible = true; p = { armR: [1.5, 0.1, 0], elbowR: 0.2, armL: [1.5, 0.1, 0], elbowL: 0.2, spine: [0.3, 0, 0], legR: [-0.4, 0.05], kneeR: 0.3, legL: [0.3, 0.05] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      if (ts > 26.4) { const u = seg(ts, 26.4, 26.6); place(mom, lerp(1.6, 1.45, u), Math.sin(u * Math.PI) * 0.25, lerp(-2.45, FZ, u), 0.2); p = { armR: [2.9, 0.2, 0], elbowR: 0.2, armL: [2.2, 0.4, 0], legR: [0.5, 0.05], kneeR: 0.8 }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; } }
    else if (ts >= T_DOWN + 0.4 && ts < T_PUN0 + 0.4) { // fall down the hole, land, belt
      const yy = ts < T_LAND ? lerp(0.0, FLB, easeIn(seg(ts, 26.6, T_LAND))) : FLB; const k = seg(ts, T_LAND, T_LAND + 0.35); place(mom, 1.45, yy, lerp(FZ, -1.7, smooth(seg(ts, T_LAND + 0.1, 27.6))), 0.35); belt.visible = true;
      p = { armR: [2.9, 0.2, 0], elbowR: 0.2, armL: [2.4, 0.5, 0], elbowL: 0.3, legR: [0.2, 0.15], legL: [-0.1, 0.15], kneeR: 0.3 }; f = { eyes: 'wide', mouth: 'scream', brow: 'angry' }; blinkOK = false;
      if (ts > T_LAND) { const sq = wobble(ts, T_LAND, 4, 8); mom.group.scale.set(0.86 * (1 + sq * 0.15), 0.86 * (1 - sq * 0.2), 0.86 * (1 + sq * 0.15)); p = { armR: [2.6 - k * 0.6, 0.3, 0], elbowR: 0.5, armL: [0.7, 0.4, 0], elbowL: 1.8, kneeR: 0.5 * (1 - k), kneeL: 0.5 * (1 - k), hipY: -0.12 * (1 - k) }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; mom.look = [0.4, 0]; }
      if (ts > T_BELT - 0.15) { const c = seg(ts, T_BELT - 0.15, T_BELT + 0.1); p.armR = [lerp(2.8, 1.0, easeIn(c)), 0.35, 0]; p.elbowR = lerp(0.8, 0.1, c); f = { eyes: 'squeeze', mouth: 'open', brow: 'angry' }; }
      if (ts > T_CONG) { p = { armR: [2.5, 0.7, 0], elbowR: 0.3 + Math.sin(ts * 6) * 0.15, armL: [0.3, 0.7, 0], elbowL: 1.6, spine: [0, 0, 0.05] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; } }
    else if (ts >= T_PUN0 + 0.4) { // guard
      mom.group.scale.setScalar(0.86); place(mom, 1.8, FLB, -1.35, 0.4); belt.visible = true; const tap = Math.sin(ts * 5); p = { armR: [0.2, 0.3, 0], elbowR: 0.25 + tap * 0.1, armL: [0.3, 0.75, 0], elbowL: 1.7, legL: [0.0, 0.12], footL: tap > 0 ? 0.2 : 0 }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; mom.look = [0.5, -0.2]; }
    else mom.group.visible = false;
    if (ts < T_LAND || ts >= T_PUN0 + 0.4) mom.group.scale.setScalar(0.86);
    if (blinkOK && f.eyes === 'open' && blink(t, 1.4)) f = { ...f, eyes: 'closed' };
    mom.pose(p); mom.setFace(f);
    // belt swing
    if (belt.visible) { const segs = belt.userData.segs; const sw = Math.sin(t * 5) * 0.25; const crack = ts > T_BELT - 0.15 && ts < T_BELT + 0.3 ? Math.sin(seg(ts, T_BELT - 0.15, T_BELT + 0.3) * Math.PI * 3) : 0; segs.forEach((s, i) => (s.rotation.x = (sw * 0.3 + crack * 0.6) * (i ? 1 : 0.5))); }
  }

  function drawTV(t) { const g = tvC.getContext('2d'); g.fillStyle = '#1a2a5a'; g.fillRect(0, 0, 256, 160); g.fillStyle = '#3ac85a'; g.fillRect(0, 120, 256, 40); for (let i = 0; i < 4; i++) { g.fillStyle = '#c8783a'; g.fillRect(((i * 80 - t * 120) % 340 + 340) % 340 - 40, 90 - i % 2 * 20, 30, 30); }
    const jy = Math.abs(Math.sin(t * 4)) * 40; g.fillStyle = '#ff3a3a'; g.fillRect(70, 90 - jy, 22, 30); g.fillStyle = '#ffd21f'; g.font = '800 20px Mont'; g.fillText('9999', 180, 24); tvT.needsUpdate = true; }

  return {
    render(t) {
      const ts = stateT(t); const [, cpos] = camAt(t); const underground = cpos[1] < -0.3;
      // ---- digging state ----
      const shK = clamp((SLAB - (shY(ts) - 0.1)) / (SLAB - FLB)) * (ts > T_SH0 ? 1 : 0); const tuK = ts > T_SH1 ? clamp((tunX(ts) + 0.5 - H.TUN.x[0]) / (H.TUN.x[1] - H.TUN.x[0])) : 0; const buK = smooth(seg(ts, T_TU1, T_BU1 - 0.05)); const tuK2 = ts > T_SH0 && shY(ts) < -1.75 ? Math.max(tuK, 0.15) : tuK;
      const rpK = smooth(seg(ts, 21.12, 21.75)), vtK = smooth(seg(ts, 16.3, 16.65));
      fillSet(fSh, ts > T_SH1 ? 1 : shK); fillSet(fTu, ts > T_TU1 ? 1 : tuK2); fillSet(fBu, buK); fillSet(fRp, rpK); fillSet(fVt, vtK);
      caps.bed.visible = ts < 0.85; caps.rope.visible = ts < 21.7; caps.vent.visible = ts < 16.62; FU.holeCap.visible = ts < 21.75;
      // ---- props ----
      for (const P of pops) { const k = easeOutBack(seg(ts, P.t0, P.t0 + 0.35), 2.2) * (1 - smooth(seg(ts, P.t1, P.t1 + 0.25))); P.obj.visible = k > 0.001; P.obj.scale.copy(P.s).multiplyScalar(Math.max(0.001, k)); }
      // alarm ringing
      { const ring = ts < 0.5; alarm.position.y = 0.55 + (ring ? Math.abs(Math.sin(t * 40)) * 0.025 : 0); alarm.rotation.z = ring ? Math.sin(t * 50) * 0.12 : 0; alarm.userData.bells.forEach((b, i) => (b.rotation.x = ring ? Math.sin(t * 70 + i) * 0.3 : 0)); }
      // backpack kick
      { const u = seg(ts, 0.52, 1.3); const p0 = V3(-1.95, 0, -0.55); if (ts < 0.52) { backpack.position.copy(p0); backpack.rotation.set(0, -0.3, 0); backpack.visible = true; } else { backpack.position.set(p0.x + 3.2 * u, Math.max(0, 3.0 * u - 4.9 * u * u * 0.6), p0.z + 1.2 * u); backpack.rotation.set(u * 9, u * 4, u * 6); backpack.visible = u < 1; } }
      // blanket hump: kid → flat → pillows → breathing
      { let sy = 0.36; if (ts > T_UP) sy = lerp(0.36, 0.02, smooth(seg(ts, T_UP, 0.45))); if (ts > 9.4) sy = lerp(0.02, 0.15, easeOutBack(seg(ts, 9.45, 9.75))) + lerp(0, 0.13, easeOutBack(seg(ts, 10.15, 10.45)));
        const br = ts > 11.6 && ts < 29 ? Math.sin((ts - 11.6) * 4.2) : 0; BU.hump.scale.set(0.38, Math.max(0.02, sy * (1 + br * 0.16)), 0.6 + br * 0.02);
        motor.visible = ts > 11.2; motor.position.set(-2.62, 0, -1.55); motor.rotation.y = Math.PI; motor.userData.arm.rotation.z = -0.9 + br * 0.15; motor.userData.gear.rotation.z = ts * 6; motor.scale.setScalar(easeOutBack(seg(ts, 11.2, 11.45), 2) * 1.3 + 0.0001); }
      // door
      { const open = Math.max(smooth(seg(ts, T_PEEK - 0.15, T_PEEK + 0.15)) * (1 - smooth(seg(ts, 8.2, 8.5))), smooth(seg(ts, 13.2, 13.45)) * (1 - smooth(seg(ts, 14.2, 14.45)))); doorP.rotation.y = open * 1.35; }
      // vent pipe growth
      { const g = smooth(seg(ts, 16.4, 17.25)); pipeGeo.setDrawRange(0, Math.floor(pipeIdx * g / 6) * 6); pipe.visible = g > 0.001; pipeRings.children.forEach((r) => (r.visible = r.userData.u < g)); grille.visible = ts > 17.3; }
      // stove / cooking
      SU.burn[0].emissiveIntensity = ts > 16 && ts < 19.5 ? 1.2 : 0;
      // fridge
      { fridge.position.x = fridgeX(ts); const ghost = smooth(seg(ts, 22.55, 22.95)) * (1 - smooth(seg(ts, 23.95, 24.3))); FU.doorM.forEach((m) => { m.opacity = lerp(1, 0.12, ghost); m.depthWrite = ghost < 0.5; }); fridge.rotation.z = ts > T_PUSH && ts < 26.5 ? Math.sin(t * 40) * 0.01 : 0;
        const hop = (o, home, t0) => { const u = seg(ts, t0, t0 + 0.3); o.visible = ts < t0 + 0.3; if (ts > t0) { const dst = V3(0, 0.12, 0); o.position.set(lerp(home.x, dst.x, u), lerp(home.y, dst.y, u) + Math.sin(u * Math.PI) * 0.25, lerp(home.z, dst.z, u)); } else o.position.copy(home); };
        hop(fCake, V3(0.12, 0.77, -0.05), 23.42); hop(fSaus, V3(-0.1, 0.8, 0.08), 23.55); }
      // rope elevator
      { const on = ts > T_LIFT && ts < 26.25; const bOn = ts > T_LIFT; basket.visible = bOn && ts < 29.2; const by = basketY(ts); basket.position.set(ts > 26.25 ? 1.45 + (ts - 26.25) * 0.3 : FX0 - 0.02, by, FZ + 0.05); basket.rotation.z = ts > 26.25 && by > FLB + 0.01 ? (ts - 26.25) * 3 : 0;
        bCake.visible = ts > 23.7 && ts < 24.15 || ts > 24.4 && ts < 26.3; bSaus.visible = ts > 23.8 && ts < 26.3;
        const k = easeOutBack(seg(ts, T_LIFT, T_LIFT + 0.3), 2); basket.scale.setScalar(Math.max(0.001, ts < T_LIFT + 0.3 ? k : 1));
        ropes.forEach((r) => (r.visible = on)); if (on) { const top = V3(FX0 - 0.045, 1.38, FZ + 0.05), top2 = V3(FX0 + 0.045, 1.38, FZ + 0.05); setRope(ropes[0], V3(FX0 - 0.045, by + 0.32, FZ + 0.05), top);
          hero.group.updateMatrixWorld(true); const hp = ts < 24.4 && ts > T_LIFT ? hero.hands[0].getWorldPosition(V3()) : V3(FX0 + 0.045, FLB + 0.6, FZ + 0.05); if (ts > 24.1) hp.set(FX0 + 0.045, FLB + 0.6, FZ + 0.05); setRope(ropes[1], top2, hp); } }
      // bunker lights, tv, calendar
      { const lit = smooth(seg(ts, 3.7, 4.1)); bunL.forEach((l, i) => (l.intensity = lit * (ts > T_PUN0 + 0.5 ? 2.2 : 2.6))); tunL.intensity = ts > T_SH1 - 0.3 ? 1.4 : 0; tvL.intensity = ts > 3.8 && ts < 29.1 ? 1.5 + Math.sin(t * 13) * 0.3 : 0;
        garl.userData.bulbs.forEach((m, i) => (m.emissiveIntensity = lit * (1.2 + Math.sin(t * 4 + i) * 0.8))); lant.userData.glass.emissiveIntensity = lit * 2.5; desk.userData.lampM.emissiveIntensity = ts > 29.8 ? 1.5 : 0;
        if (ts > 3.7 && ts < 29.2) drawTV(t); const day = ts < T_PUN ? 1 : Math.min(30, 1 + Math.floor(easeIn(seg(ts, T_PUN, 32.6)) * 29)); if (cal.userData.day !== day) { cal.userData.day = day; cal.userData.draw(day); } }
      // heat (stuffy)
      { const k = smooth(seg(ts, 14.5, 15.0)) * (1 - smooth(seg(ts, 17.5, 18.3))); heat.visible = k > 0.01; heat.position.set(2.5, -2.4, -1.0); heat.material.opacity = k * (0.55 + 0.15 * Math.sin(t * 6)); }
      // ---- characters ----
      heroUpdate(t, ts); momUpdate(t, ts);
      // ---- particles ----
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        if (ts > 0.85 && ts < 1.6) { const u = seg(ts, 0.85, 1.6); for (let i = 0; i < 10; i++) { const a = i * 2.4; put(V3(HOLE.x + Math.cos(a) * u * 0.8, 0.2 + u * 0.6 + hash(i) * 0.3, HOLE.z + 0.4 + Math.sin(a) * 0.3), 0.3 + u * 0.7, 0xb08860, 0.8 * (1 - u)); } }
        const dig = (x, y, z, k) => { for (let i = 0; i < 5; i++) { const u = (ts * 1.8 + i / 5) % 1; put(V3(x + (hash(i) - 0.5) * 0.6, y + u * 0.6, z + 0.3), 0.25 + u * 0.5, 0xc8a070, 0.7 * (1 - u) * k); } };
        if (ts > T_SH0 && ts < T_SH1) dig(HOLE.x, shY(ts) - 0.1, -0.9, 1);
        if (ts > T_SH1 && ts < T_BU1) dig(ts < T_TU1 ? tunX(ts) + 0.5 : lerp(1.0, 4.5, seg(ts, T_TU1, T_BU1)), FLB + 0.3, -0.7, 1);
        if (ts > T_BU1 - 0.1 && ts < 4.2) { const u = seg(ts, T_BU1 - 0.1, 4.2); for (let i = 0; i < 12; i++) put(V3(0.8 + i * 0.36, -2.4 + hash(i) * 0.8, -0.6), 0.6 + u * 0.8, 0xd8b890, 0.7 * (1 - u)); }
        if (ts > 21.1 && ts < 21.9) { const u = (ts * 2) % 1; for (let i = 0; i < 4; i++) put(V3(FX0 + (hash(i) - 0.5) * 0.4, -1.35 - ((u + i / 4) % 1) * 0.9, -2.2), 0.25 + (u + i / 4) % 1 * 0.4, 0xc8a070, 0.7 * (1 - (u + i / 4) % 1)); }
        if (ts > 26.95 && ts < 27.7) { const u = seg(ts, 26.95, 27.7); for (let i = 0; i < 10; i++) { const a = i * 0.63; put(V3(1.45 + Math.cos(a) * (0.3 + u), FLB + 0.15 + u * 0.2, -2.0 + Math.sin(a) * 0.5 * (0.3 + u)), 0.3 + u * 0.6, 0xd8c8a8, 0.8 * (1 - u)); } }
        // smell / air flowing down the pipe
        if (ts > 17.5 && ts < 18.9) for (let i = 0; i < 8; i++) { const u = ((ts - 17.5) * 0.9 + i / 8) % 1; const pt = pipeCurve.getPointAt(1 - u); put(pt.clone().add(V3(0, 0, 0.25)), 0.18, 0xdff4ff, 0.5 * Math.sin(u * Math.PI)); }
        if (ts > 16.4 && ts < 19.0) for (let i = 0; i < 4; i++) { const u = (ts * 0.6 + i / 4) % 1; put(V3(4.1 + (hash(i) - 0.5) * 0.2, 1.05 + u * 0.6, -2.5), 0.15 + u * 0.3, 0xffffff, 0.5 * (1 - u)); }
        if (ts > 28.95 && ts < 30.2) { const u = seg(ts, 28.95, 30.2); for (let i = 0; i < 10; i++) put(V3(1.6 + i * 0.32, FLB + 0.4 + hash(i) * 0.6, -1.0 - hash(i + 3) * 0.8), 0.4 + u * 0.4, 0xffffff, 0.85 * Math.sin(u * Math.PI)); }
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      { let n = 0; const setC = (p, r, s) => { if (n >= 80) return; m4.compose(p, qq.setFromEuler(new THREE.Euler(r, r * 1.3, 0)), V3(s, s, s)); clods.setMatrixAt(n++, m4); };
        const spray = (o, dir, k) => { for (let i = 0; i < 18; i++) { const u = (ts * 2.2 + hash(i)) % 1; const v = V3((hash(i * 3) - 0.5) * 1.2 + dir * 0.8, 1.0 + hash(i * 5) * 1.2, (hash(i * 7) - 0.3) * 0.4); setC(V3(o.x + v.x * u, o.y + v.y * u - 4.9 * u * u, Math.min(-0.1, o.z + v.z * u)), i + ts * 3, k); } };
        if (ts > 0.85 && ts < 1.7) { const u = seg(ts, 0.85, 1.7); for (let i = 0; i < 24; i++) { const a = i * 2.39; setC(V3(HOLE.x + 0.5 + Math.cos(a) * u * 1.3, Math.max(0.03, 0.1 + 2.6 * u * (0.6 + hash(i)) - 4.9 * u * u), HOLE.z + 0.4 + Math.abs(Math.sin(a * 1.7)) * u * 0.9), i + u * 7, 1.1); } }
        if (ts > T_SH0 + 0.1 && ts < T_SH1) spray(V3(HOLE.x, shY(ts) + 0.4, -1.3), 0.6, 1);
        if (ts > T_SH1 && ts < T_BU1) spray(V3(ts < T_TU1 ? tunX(ts) + 0.3 : 1.2, FLB + 0.5, -0.9), -1, 1);
        if (ts > 21.12 && ts < 21.8) for (let i = 0; i < 14; i++) { const u = (ts * 2.5 + hash(i)) % 1; setC(V3(FX0 + (hash(i * 3) - 0.5) * 0.5, -1.3 - u * 1.8, FZ + 0.3 + hash(i) * 0.3), i + u * 5, 0.8); }
        clods.count = n; clods.instanceMatrix.needsUpdate = true; clods.visible = n > 0; }
      { let n = 0; const spk = (o, t0, t1) => { if (ts > t0 && ts < t1) for (let i = 0; i < 20; i++) { const u = (ts * 3 + hash(i)) % 1; const a = hash(i * 3) * 6.28; m4.compose(V3(o.x + Math.cos(a) * u * 0.6, o.y - u * 0.5 + Math.sin(a) * u * 0.3, o.z + 0.2 + hash(i) * u * 0.4), qq.identity(), V3(1, 1, 1).multiplyScalar(1 - u)); sparks.setMatrixAt(n++, m4); } };
        spk(V3(4.95, -1.32, -2.6), 16.3, 16.95); spk(V3(4.5, 2.28, -2.6), 17.1, 17.5); spk(V3(FX0, -1.32, -2.2), 21.12, 21.7);
        sparks.count = n; sparks.instanceMatrix.needsUpdate = true; sparks.visible = n > 0; }
      // ---- grade ----
      grade.uniforms.time.value = t;
      const stuffy = smooth(seg(ts, 14.5, 15.0)) * (1 - smooth(seg(ts, 17.5, 18.3))); const pun = smooth(seg(ts, T_PUN0, 29.6));
      grade.uniforms.tint.value.set(1 + stuffy * 0.08 - pun * 0.03, 1 - stuffy * 0.02, 1 - stuffy * 0.1 + pun * 0.04);
      grade.uniforms.sat.value = 1.12 - pun * 0.15; grade.uniforms.vignette.value = 0.3 + pun * 0.1;
      const fl = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(ts - tt) / w) * a;
      grade.uniforms.flash.value = fl(0.04, 0.08, 0.35) + fl(T_LAND + 0.02, 0.08, 0.35) + fl(T_BELT + 0.02, 0.06, 0.3) + fl(T_BED + 0.02, 0.06, 0.2);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = 0.004 * d;
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.07 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const shake = (ts < 0.5 ? Math.sin(t * 45) * 0.008 : 0) + (ts > 0.85 && ts < 1.3 ? wobble(ts, 0.85, 9, 7) * 0.04 : 0) + (ts > T_LAND && ts < T_LAND + 0.4 ? wobble(ts, T_LAND, 9, 7) * 0.06 : 0) + (ts > T_BELT && ts < T_BELT + 0.3 ? wobble(ts, T_BELT, 10, 9) * 0.03 : 0) + (ts > 21.1 && ts < 21.75 ? Math.sin(t * 47) * 0.006 : 0) + (ts > 16.3 && ts < 16.9 ? Math.sin(t * 51) * 0.005 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3) vel.set(0, 0); { const si = CK.findIndex((k) => k[0] >= t); if (si > 0 && CK[si][4] !== 'whip') vel.multiplyScalar(0.25); }
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      if (QS.get('noshadow')) sun.castShadow = false;
      composer.render();
      hud.draw(t, cam, { ts, hero, mom, bed, BU, motor, fridge, pipeCurve, basket, cal, alarm, HOLE });
    },
  };
  // digging fills (boxes that shrink toward their anchor)
  function mkFill(h, dir) { const geo = boxGeo(h.x[0], h.x[1], h.y[0], h.y[1], -h.zd, 0); const ax = dir === 'x+' ? h.x[1] : dir === 'x-' ? h.x[0] : 0, ay = dir === 'y-' ? h.y[0] : dir === 'y+' ? h.y[1] : 0;
    geo.translate(-ax, -ay, 0); const m = new THREE.Mesh(geo, soilM); m.position.set(ax, ay, 0); m.castShadow = true; m.receiveShadow = true; scene.add(m); return { dir, m }; }
  function fillSet(F, k) { F.m.visible = k < 0.999; if (F.dir === 'x+' || F.dir === 'x-') F.m.scale.x = Math.max(0.001, 1 - k); else F.m.scale.y = Math.max(0.001, 1 - k); }
}
