// «Скрепка выдала шпиона» — cutaway dugout (document check), plasticine Soviet soldiers, macro inserts of the paper clips. 9:16, 30 fps.
// Times = voice-over times (audio/clip_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, wobble, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import * as TX from '../tex.js';
import { ClipHUD } from './clip_hud.js';
import { V3, sm, metal, box, cyl, sph, shadowAll, woodM, makeTable, makeStool, makeChair, makeLantern, makeStove, makeCrate, makeMap, makePhone, makeMug, makeSandbag, makeRope, makeHair } from './spy_models.js';
import { makeDoc, makeDocTex, drawDoc, orientDoc, docPoint, setRust, makeStar, makePilotka, makeFurazhka, makeRifle, makeInkwell, makeTeaGlass, makeRubberStamp, makeFolder, CLIP_PX } from './clip_models.js';

export const DURATION = 36.8;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time

// ---------- key times (voice) ----------
const T_HOOK = 0.55, T_REW = 1.45, T_REW1 = 1.8, T_TENSE = 2.94, T_CONF = 4.44, T_PERF = 5.82, T_DOOR = 9.68, T_CMD = 11.0, T_WALK = 11.6, T_PICK = 12.95,
  T_LOOK = 14.0, T_GLANCE = 15.12, T_ORDER = 16.18, T_SHOUT = 16.94, T_GRAB = 17.22, T_SPYW = 17.68, T_SHOCK = 18.76, T_CLIP = 20.12, T_SU = 22.3, T_IRON = 24.06,
  T_RUST0 = 24.88, T_RUST1 = 25.72, T_ST0 = 25.88, T_ST1 = 26.8, T_DE = 27.16, T_STEEL = 28.78, T_IDEAL = 30.04, T_CMP = 31.36, T_CLEAN = 33.32, T_END = 34.1;
const stateT = (t) => (DBT ? DBT : t < T_REW ? T_GRAB + 0.25 + Math.max(0, t - T_HOOK) * 0.35 : t < T_REW1 ? lerp(T_GRAB + 0.58, T_REW1, smooth(seg(t, T_REW, T_REW1))) : t);

// ---------- layout ----------
const CS = 0.85; // character scale
const RX = 3.4, RH = 2.75, RZ = -3.4, SURF = 3.2;
const TOPY = 0.74, TZ = -1.85; // table top, table centre z (w 1.2, d 0.7)
const SP = V3(0.95, 0, -1.8), SP_RY = -1.1; // spy
const SEAT_K = V3(0, 0, -2.42); // checker
const CM = V3(-0.8, 0, -1.25), CM_RY = 1.2, DOOR_IN = V3(-2.85, 0, -2.0), DOOR_OUT = V3(-4.3, 0, -2.0); // commander
const G1A = V3(1.65, 0, -2.8), G1B = V3(0.75, 0, -2.55), G2A = V3(1.85, 0, -1.05), G2B = V3(1.55, 0, -1.2);
const HAND_PT = V3(0.42, 1.08, -2.05); // documents hand-over point
const DOC_T = V3(-0.12, TOPY + 0.001, -1.64); // documents on the table
const CHAIR_L = V3(1.5, 0, -2.25);
const IX = 30, IZ = 20; // insert set
const LD = V3(IX - 0.24, 0, IZ), RD = V3(IX + 0.24, 0, IZ);
const clipAt = (D) => V3(D.x + (CLIP_PX[0] / 512 - 0.5) * 0.42, 0.006, D.z + (CLIP_PX[1] / 708 - 0.5) * 0.58);
const CLIPL = clipAt(LD), CLIPR = clipAt(RD);

const BlurShader = { uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec2 vel; varying vec2 vUv; void main(){ vec4 c = vec4(0.0); for(int i=0;i<12;i++){ float k = float(i)/11.0 - 0.5; c += texture2D(tDiffuse, vUv + vel*k); } gl_FragColor = c/12.0; }' };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, vignette: { value: 0.3 }, grain: { value: 0.022 }, sat: { value: 1.1 }, contrast: { value: 1.07 }, tint: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, fade: { value: 0 }, flashCol: { value: new THREE.Vector3(1, 1, 1) }, vhs: { value: 0 }, knee: { value: 0.72 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, vhs, knee; uniform vec2 res; uniform vec3 tint, flashCol; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){ vec2 uv = vUv;
      if (vhs > 0.0) { float band = smoothstep(0.06, 0.0, abs(fract(uv.y * 0.7 - time * 1.3) - 0.5)); uv.x += vhs * (0.004 * sin(uv.y * 180.0 + time * 60.0) + band * 0.03 * sin(time * 90.0)); }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (vhs > 0.0) { c.r = mix(c.r, texture2D(tDiffuse, uv + vec2(0.006 * vhs, 0.0)).r, 0.9); c.b = mix(c.b, texture2D(tDiffuse, uv - vec2(0.006 * vhs, 0.0)).b, 0.9); c *= 1.0 - vhs * 0.18 * step(0.5, fract(uv.y * res.y * 0.25)); }
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat); c = (c-0.5)*contrast+0.5; c *= tint;
      { float m = max(max(c.r, c.g), c.b); float k = knee; if (m > k) { float nm = k + (1.0 - k) * (1.0 - exp(-(m - k) / (1.0 - k))) * 0.97; c *= nm / m; } }
      vec2 d = vUv-0.5; c *= mix(1.0-vignette, 1.0, smoothstep(0.85, 0.25, length(d*vec2(0.9,1.0)))); c += (h(vUv*res)-0.5)*(grain + vhs * 0.08);
      c = mix(c, flashCol, flash); c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(clamp(c,0.0,1.0),1.0); }` };

// ---------- camera: [t, pos, target, fov, mode] ; 'cut' = hard cut (with a swish blur), 'whip' = fast move ----------
const P3 = (v) => [v.x, v.y, v.z];
const CK = [
  [0.0, [CLIPR.x + 0.05, 0.24, CLIPR.z + 0.19], P3(CLIPR), 34],
  [0.55, [CLIPR.x + 0.015, 0.12, CLIPR.z + 0.085], P3(CLIPR), 32],
  [0.551, [0.25, 1.72, 1.45], [0.95, 1.5, -1.8], 42, 'cut'],
  [1.45, [0.35, 1.7, 1.1], [0.95, 1.5, -1.8], 41],
  [1.8, [0.35, 1.7, 1.1], [0.95, 1.5, -1.8], 41],
  [2.2, [0.55, 1.6, 1.4], [0.4, 1.1, -2.0], 42, 'whip'],
  [2.9, [0.5, 1.58, 1.2], [0.4, 1.1, -2.0], 42],
  [3.15, [0.35, 1.85, 4.7], [0.45, 1.2, -1.9], 44, 'whip'],
  [4.4, [0.35, 1.8, 4.3], [0.45, 1.2, -1.9], 44],
  [4.65, [-0.1, 1.7, 0.3], [0.95, 1.5, -1.8], 40, 'whip'],
  [5.8, [-0.05, 1.7, 0.1], [0.95, 1.5, -1.8], 40],
  [5.801, [RD.x, 1.15, IZ + 0.35], [RD.x, 0, IZ - 0.02], 34, 'cut'],
  [9.5, [RD.x, 1.05, IZ + 0.32], [RD.x, 0, IZ - 0.02], 34],
  [9.501, [-0.8, 1.6, 1.25], [-2.6, 1.15, -2.05], 42, 'cut'],
  [11.5, [-0.75, 1.55, 0.95], [-2.4, 1.2, -1.95], 42],
  [12.9, [0.3, 1.7, 2.0], [-0.5, 1.1, -1.5], 42],
  [13.9, [0.45, 1.62, 1.3], [-0.55, 1.2, -1.45], 42],
  [14.15, [1.3, 1.62, -0.3], [-0.6, 1.3, -1.2], 42, 'whip'],
  [14.95, [1.2, 1.6, -0.35], [-0.6, 1.3, -1.2], 42],
  [15.2, 'DOC0', 'DOCT', 36, 'whip'],
  [16.1, 'DOC1', 'DOCT', 36],
  [16.4, [-0.15, 1.85, 4.6], [0.2, 1.2, -1.7], 44, 'whip'],
  [18.7, [-0.1, 1.8, 4.1], [0.2, 1.2, -1.7], 44],
  [18.95, [0.45, 1.55, 1.2], [0.45, 1.2, -2.2], 42, 'whip'],
  [20.08, [0.45, 1.52, 0.95], [0.45, 1.2, -2.2], 42],
  [20.081, [CLIPR.x + 0.03, 0.44, CLIPR.z + 0.32], P3(CLIPR), 34, 'cut'],
  [22.2, [CLIPR.x + 0.015, 0.26, CLIPR.z + 0.18], P3(CLIPR), 34],
  [22.5, [LD.x, 0.98, IZ + 0.44], [LD.x, 0, IZ - 0.02], 34, 'whip'],
  [23.95, [LD.x, 0.92, IZ + 0.41], [LD.x, 0, IZ - 0.02], 34],
  [24.3, [CLIPL.x + 0.02, 0.38, CLIPL.z + 0.27], P3(CLIPL), 34],
  [25.75, [CLIPL.x + 0.015, 0.34, CLIPL.z + 0.24], P3(CLIPL), 34],
  [26.1, [LD.x - 0.08, 0.6, IZ + 0.12], [LD.x - 0.1, 0, IZ - 0.19], 34],
  [27.05, [LD.x - 0.08, 0.57, IZ + 0.1], [LD.x - 0.1, 0, IZ - 0.19], 34],
  [27.35, [RD.x, 0.98, IZ + 0.44], [RD.x, 0, IZ - 0.02], 34, 'whip'],
  [28.65, [RD.x, 0.94, IZ + 0.42], [RD.x, 0, IZ - 0.02], 34],
  [29.0, [CLIPR.x + 0.02, 0.38, CLIPR.z + 0.27], P3(CLIPR), 34],
  [31.2, [CLIPR.x + 0.012, 0.31, CLIPR.z + 0.22], P3(CLIPR), 34],
  [31.55, [IX, 2.25, IZ + 0.95], [IX, 0, IZ - 0.02], 38, 'whip'],
  [34.05, [IX, 2.12, IZ + 0.88], [IX, 0, IZ - 0.02], 38],
  [34.051, [0.0, 1.9, 4.8], [0.3, 1.2, -1.8], 44, 'cut'],
  [36.8, [0.0, 2.2, 5.9], [0.3, 1.3, -1.8], 46],
];
const CUTS = CK.filter((k) => k[4] === 'cut').map((k) => k[0]);
function camAt(t) {
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'cut' ? 1 : b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const BEATS = [T_HOOK, T_TENSE, T_DOOR, T_GLANCE, T_SHOUT, T_GRAB, T_SHOCK, T_RUST0, T_CLEAN];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe2f0, 40, 160);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.02, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5aa0e8) }, hor: { value: new THREE.Color(0xdcecf8) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.7)); vec2 q = vP.xz/(vP.y+0.25)*2.0; float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.5,0.78,cl)*smoothstep(0.0,0.3,vP.y)*0.75); gl_FragColor = vec4(c,1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xf0f4ff, 0x8a7a60, 0.75); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.32; }
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.3); sun.position.set(-9, 16, -4); sun.target.position.set(0, 2, -3); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 12, bottom: -10, near: 1, far: 60 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const frontFill = new THREE.DirectionalLight(0xfff2e4, 0.9); frontFill.position.set(2, 4, 12); frontFill.target.position.set(0, 1, -2); scene.add(frontFill, frontFill.target);
  const spot = new THREE.SpotLight(0xffe2b8, 9, 9, 0.95, 0.65, 1.2); spot.position.set(0.3, 2.5, -0.5); spot.target.position.set(0, 0.6, -1.85); scene.add(spot, spot.target);
  spot.castShadow = true; spot.shadow.mapSize.set(Q === 'final' ? 2048 : 1024, Q === 'final' ? 2048 : 1024); spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.02; spot.shadow.camera.near = 0.3; spot.shadow.camera.far = 8;
  const lampL = new THREE.PointLight(0xffc070, 2.2, 6, 1.6); lampL.position.set(0, 2.0, -1.7); scene.add(lampL);
  const stoveL = new THREE.PointLight(0xff7a30, 3, 3, 1.6); stoveL.position.set(2.75, 0.45, -2.4); scene.add(stoveL);
  const doorL = new THREE.PointLight(0xfff0d0, 0, 7, 1.4); doorL.position.set(-3.6, 1.6, -2.0); scene.add(doorL);
  // insert lights
  const insL = new THREE.DirectionalLight(0xfff4e8, 1.7); insL.position.set(IX - 1.2, 3.2, IZ + 1.8); insL.target.position.set(IX, 0, IZ); scene.add(insL, insL.target);
  insL.castShadow = true; insL.shadow.mapSize.set(2048, 2048); Object.assign(insL.shadow.camera, { left: -0.8, right: 0.8, top: 0.8, bottom: -0.8, near: 0.5, far: 8 }); insL.shadow.bias = -0.0003; insL.shadow.normalBias = 0.004;
  const glintL = new THREE.PointLight(0xffffff, 0, 1.2, 1.5); scene.add(glintL);

  // ---------- ground section with the dugout (and a tunnel behind the door) ----------
  const G = new THREE.Group(); scene.add(G);
  const tSoil = TX.soil(7, '#8a6440');
  const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const depthCol = (y) => new THREE.Color().lerpColors(new THREE.Color(0xc09060), new THREE.Color(0x5a3c26), clamp((SURF - y) / 9) ** 0.8);
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.2) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = depthCol(y).multiplyScalar(z < -0.01 && ay < 0.5 ? 0.82 : 1); cols.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g; }
  const DZ0 = -2.5, DZ1 = -1.5, DH = 2.0, TX0 = -6.5; // doorway / tunnel
  { const ZB = -30; const gs = [boxGeo(-40, TX0, -7, SURF, ZB, 0), boxGeo(TX0, -RX, -7, 0, ZB, 0), boxGeo(TX0, -RX, DH, SURF, ZB, 0), boxGeo(TX0, -RX, 0, DH, ZB, DZ0), boxGeo(TX0, -RX, 0, DH, DZ1, 0),
      boxGeo(RX, 40, -7, SURF, ZB, 0), boxGeo(-RX, RX, -7, -0.04, ZB, 0), boxGeo(-RX, RX, RH, SURF, ZB, 0), boxGeo(-RX, RX, 0, RH, ZB, RZ)];
    const m = new THREE.Mesh(mergeGeometries(gs), soilM); m.receiveShadow = true; m.castShadow = true; G.add(m); }
  // daylight at the end of the tunnel
  const dayM = new THREE.MeshBasicMaterial({ color: 0xfff4dc }); { const p = new THREE.Mesh(new THREE.PlaneGeometry(DZ1 - DZ0, DH), dayM); p.rotation.y = Math.PI / 2; p.position.set(TX0 + 0.02, DH / 2, (DZ0 + DZ1) / 2); G.add(p); }
  { const pl = TX.planks(4); const m = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.85, color: 0xb8a088 }); pl.map.repeat.set(2, 0.5); const f = new THREE.Mesh(new THREE.BoxGeometry(-TX0 - RX, 0.04, DZ1 - DZ0 - 0.004), m); f.position.set((TX0 - RX) / 2, -0.012, (DZ0 + DZ1) / 2); f.receiveShadow = true; G.add(f); }
  // grass surface + blades
  const tGr = TX.grass(8); const grassM = new THREE.MeshStandardMaterial({ map: tGr.map, color: 0x9ad070, roughness: 0.95 }); tGr.map.repeat.set(30, 30);
  { const g = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), grassM); g.rotation.x = -Math.PI / 2; g.position.set(0, SURF + 0.012, -100); g.receiveShadow = true; G.add(g); }
  { const r = rng(3); const bladeG = new THREE.ConeGeometry(0.018, 0.16, 3); bladeG.translate(0, 0.08, 0); const NB = 5000; const im = new THREE.InstancedMesh(bladeG, sm(0x6aa83a, { roughness: 0.9 }), NB); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    for (let i = 0; i < NB; i++) { const x = -11 + r() * 22, z = -0.02 - Math.pow(r(), 1.6) * 10; q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5)); const s = 0.6 + r() * 0.9; m4.compose(V3(x, SURF, z), q, V3(s, s * (0.8 + r() * 0.6), s)); im.setMatrixAt(i, m4); im.setColorAt(i, c.setHSL(0.24 + r() * 0.06, 0.55, 0.32 + r() * 0.18)); }
    im.receiveShadow = true; G.add(im); }
  // stones & roots in the section face
  { const r = rng(21); const stoneM = sm(0x8a8478, { flatShading: true, roughness: 0.9 }); const rootM = sm(0x6a4a2a, { roughness: 0.9 });
    for (let i = 0; i < 160; i++) { const x = -11 + r() * 22, y = SURF - 0.2 - r() * 9.5; if (x > -RX - 0.25 && x < RX + 0.25 && y > -0.25 && y < RH + 0.2) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.09, 0), stoneM); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); }
    for (let k = 0; k < 7; k++) { const x0 = -8 + k * 2.6 + r(); if (Math.abs(x0) < RX + 0.6) continue; const pts = []; for (let i = 0; i < 6; i++) pts.push(V3(x0 + (r() - 0.5) * 0.6 + i * 0.1, SURF - 0.05 - i * 0.22, 0.0)); const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.025, 5), rootM); tb.scale.z = 0.4; G.add(tb); } }
  // logs (walls / ceiling) — instanced; the left wall has a doorway
  { const ringT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#d8b080'; g.fillRect(0, 0, w, h); for (let r = 6; r < 64; r += 7) { g.strokeStyle = `rgba(140,90,50,${0.4 + (r % 3) * 0.1})`; g.lineWidth = 2.5; g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); } g.strokeStyle = '#6a4024'; g.lineWidth = 10; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.stroke(); });
    const barkT = canvasTex(256, 64, (g, w, h) => { const r = rng(12); g.fillStyle = '#7a5434'; g.fillRect(0, 0, w, h); for (let i = 0; i < 140; i++) { g.fillStyle = r() > 0.5 ? 'rgba(50,30,15,0.4)' : 'rgba(150,110,70,0.35)'; g.fillRect(r() * w, r() * h, 10 + r() * 50, 2 + r() * 3); } }, [3, 1]);
    const mats = [new THREE.MeshStandardMaterial({ map: barkT, roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: ringT, roughness: 0.85 }), new THREE.MeshStandardMaterial({ map: ringT, roughness: 0.85 })];
    const logs = []; const r = rng(31); const rad = 0.13;
    for (let y = rad; y < RH - 0.1; y += rad * 2) logs.push([0, y, RZ + rad, 2 * RX, 'x']); // back wall
    for (const sx of [-1, 1]) for (let y = rad; y < RH - 0.1; y += rad * 2) {
      if (sx < 0 && y < DH + rad) { logs.push([sx * (RX - rad), y, (RZ + DZ0) / 2, DZ0 - RZ, 'z']); logs.push([sx * (RX - rad), y, DZ1 / 2, -DZ1, 'z']); } else logs.push([sx * (RX - rad), y, RZ / 2, -RZ, 'z']); }
    for (let x = -RX + rad; x < RX; x += rad * 2) logs.push([x, RH - rad, RZ / 2, -RZ, 'z']); // ceiling
    const geo = new THREE.CylinderGeometry(rad, rad, 1, 14, 1); const im = new THREE.InstancedMesh(geo, mats, logs.length); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    logs.forEach(([x, y, z, L, ax], i) => { q.setFromEuler(ax === 'x' ? new THREE.Euler(0, 0, Math.PI / 2) : new THREE.Euler(Math.PI / 2, 0, 0)); m4.compose(V3(x, y, z), q, V3(1 + (r() - 0.5) * 0.12, L, 1 + (r() - 0.5) * 0.12)); im.setMatrixAt(i, m4); im.setColorAt(i, c.setScalar(0.85 + r() * 0.25)); });
    im.castShadow = true; im.receiveShadow = true; G.add(im);
    for (const x of [-1.9, 1.9]) { const p = cyl(G, 0.11, 0.11, RH - 0.26, mats[0], x, (RH - 0.26) / 2, RZ + 0.4, 12); p.castShadow = true; }
    // door frame
    const fm = woodM(0x7a5434); box(G, 0.3, 0.14, DZ1 - DZ0 + 0.3, fm, -RX + 0.15, DH + 0.07, (DZ0 + DZ1) / 2); for (const z of [DZ0 - 0.07, DZ1 + 0.07]) box(G, 0.3, DH, 0.18, fm, -RX + 0.15, DH / 2, z); }
  // floor planks
  { const pl = TX.planks(4); const m = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.85, color: 0xd0b8a0 }); pl.map.repeat.set(3, 1.6); const f = new THREE.Mesh(new THREE.BoxGeometry(2 * RX, 0.04, -RZ), m); f.position.set(0, -0.02, RZ / 2); f.receiveShadow = true; G.add(f); }
  // surface: sandbags, trees, hills, barbed wire, a red flag
  { const r = rng(8); for (let i = 0; i < 26; i++) { const sb = makeSandbag(); const row = i < 14 ? 0 : 1; const x = -4.2 + (i % 14) * 0.62 + row * 0.3; sb.position.set(x, SURF + 0.12 + row * 0.24, -0.7 - (i % 2) * 0.05 - row * 0.1); sb.rotation.y = (r() - 0.5) * 0.3; sb.castShadow = sb.receiveShadow = true; G.add(sb); if (row && i > 23) break; }
    const trunkM = sm(0x6a4a30), leafM = sm(0x4a8a34, { roughness: 0.9 }), leafM2 = sm(0x5a9a3a, { roughness: 0.9 });
    for (const [x, z, h] of [[-7.5, -5, 4.5], [6.5, -6.5, 5.2], [-3.5, -11, 5], [9.5, -12, 6], [-11, -9, 5.5], [2.5, -15, 6.5], [-14, -16, 6], [13, -8, 4.8]]) { const tr = new THREE.Group(); cyl(tr, 0.12, 0.18, h * 0.5, trunkM, 0, h * 0.25, 0, 10);
      for (let k = 0; k < 4; k++) sph(tr, h * (0.22 - k * 0.025), k % 2 ? leafM : leafM2, (r() - 0.5) * 0.6, h * (0.55 + k * 0.12), (r() - 0.5) * 0.6); tr.position.set(x, SURF, z); shadowAll(tr); G.add(tr); }
    const hM = new THREE.MeshStandardMaterial({ color: 0x8ab860, roughness: 1 }); for (let i = 0; i < 7; i++) { const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), hM); hl.position.set(-60 + i * 22 + r() * 6, SURF - 4, -60 - r() * 25); hl.scale.set(18 + r() * 12, 8 + r() * 6, 10); G.add(hl); }
    const wm = metal(0x5a5048, 0.6); for (let i = 0; i < 6; i++) { const x = -6 + i * 2.4; const p = box(G, 0.07, 0.9, 0.07, sm(0x5a4030), x, SURF + 0.45, -3.4); p.rotation.z = (r() - 0.5) * 0.15; }
    for (const y of [0.35, 0.65]) { const pts = []; for (let i = 0; i <= 60; i++) { const x = -6 + i * 0.2; pts.push(V3(x, SURF + y + Math.sin(i * 1.7) * 0.02, -3.4 + Math.cos(i * 2.3) * 0.03)); } const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.007, 4), wm); G.add(tb); }
    // checkpoint barrier on the surface (striped)
    const stripe = canvasTex(256, 32, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f2f2ea' : '#d8302a'; g.fillRect(i * w / 8, 0, w / 8, h); } }, [1, 1]);
    const bar = cyl(G, 0.05, 0.05, 4.2, new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.6 }), 1.8, SURF + 1.0, -2.2, 12); bar.rotation.z = Math.PI / 2; box(G, 0.22, 1.1, 0.22, woodM(0x8a6a4a), -0.35, SURF + 0.55, -2.2);
    const flagT = canvasTex(128, 80, (g, w, h) => { g.fillStyle = '#d0241c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd040'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 6 : 14; g.lineTo(24 + Math.cos(a) * q, 22 + Math.sin(a) * q); } g.fill(); });
    cyl(G, 0.03, 0.03, 2.6, sm(0x6a4a30), -2.6, SURF + 1.3, -1.8, 8); const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.56, 12, 1), new THREE.MeshStandardMaterial({ map: flagT, side: THREE.DoubleSide, roughness: 0.8 })); fl.position.set(-2.13, SURF + 2.3, -1.8); G.add(fl); G.userData.flag = fl; }
  // ---------- room dressing ----------
  const R = new THREE.Group(); scene.add(R);
  const table = makeTable(1.2, 0.7, TOPY); table.position.set(0, 0, TZ); R.add(table);
  const stoolK = makeStool(0.42); stoolK.position.copy(SEAT_K).add(V3(0, 0, -0.05)); R.add(stoolK);
  const chair = makeChair(); chair.position.copy(CHAIR_L); chair.rotation.y = -0.6; R.add(chair);
  const ink = makeInkwell(); ink.position.set(0.42, TOPY, -1.98); R.add(ink);
  const rstamp = makeRubberStamp(); rstamp.position.set(-0.45, TOPY, -2.02); R.add(rstamp);
  const tea = makeTeaGlass(); tea.position.set(0.47, TOPY, -1.66); R.add(tea);
  const folder = makeFolder('ПОДПИШИСЬ'); folder.position.set(0.18, TOPY, -1.98); folder.rotation.y = 0.12; R.add(folder);
  const lantern = makeLantern(); lantern.position.set(0, 1.95, -1.7); R.add(lantern); cyl(R, 0.006, 0.006, RH - 0.27 - 2.28, sm(0x222222), 0, (RH - 0.27 + 2.28) / 2, -1.7, 6);
  const stove = makeStove(); stove.position.set(2.8, 0, -2.55); R.add(stove);
  for (const [x, z, w, h, d, l, y = 0, ry = 0.08] of [[-2.6, -2.95, 0.6, 0.45, 0.5, 'ПОДПИШИСЬ'], [-2.55, -2.95, 0.5, 0.4, 0.45, null, 0.45], [2.95, -0.9, 0.55, 0.45, 0.45, 'ПАТРОНЫ', 0, -Math.PI / 2]]) { const c = makeCrate(w, h, d, l); c.position.set(x, y, z); c.rotation.y = ry; R.add(c); }
  const map = makeMap(); map.position.set(-0.95, 1.6, RZ + 0.3); R.add(map);
  const phone = makePhone(); phone.position.set(1.0, 1.47, RZ + 0.42); phone.scale.setScalar(0.8); R.add(phone);
  { const sh = new THREE.Group(); box(sh, 0.9, 0.04, 0.24, woodM(0xb08860), 0, 0, 0); sh.position.set(1.0, 1.45, RZ + 0.42); R.add(sh); }
  // poster «БОЛТУН — НАХОДКА ДЛЯ ШПИОНА»
  { const t = canvasTex(256, 360, (g, w, h) => { g.fillStyle = '#f0e2c0'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8241c'; g.fillRect(0, 0, w, 70); g.fillStyle = '#f0e2c0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 34px Mont'; g.fillText('БУДЬ', w / 2, 36);
      g.fillStyle = '#c8241c'; g.font = '800 40px Mont'; g.fillText('НАЧЕКУ!', w / 2, 110); g.fillStyle = '#2a2a2a'; g.beginPath(); g.ellipse(w / 2, 220, 52, 62, 0, 0, 7); g.fill(); g.fillStyle = '#f0e2c0'; g.beginPath(); g.arc(w / 2 - 18, 210, 9, 0, 7); g.arc(w / 2 + 18, 210, 9, 0, 7); g.fill();
      g.fillStyle = '#c8241c'; g.fillRect(w / 2 - 70, 160, 140, 22); g.fillStyle = '#2a2a2a'; g.font = '800 22px Mont'; g.fillText('ШПИОН НЕ ДРЕМЛЕТ', w / 2, 320); });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); p.position.set(0.55, 1.65, RZ + 0.29); R.add(p); }
  // door on a hinge
  const DL = DZ1 - DZ0 - 0.1; const door = new THREE.Group(); door.position.set(-RX + 0.36, 0, DZ0 + 0.04); R.add(door);
  { const dm = woodM(0x9a7450); box(door, 0.06, DH - 0.06, DL, dm, 0, (DH - 0.06) / 2 + 0.01, DL / 2 + 0.01); for (const y of [0.4, 1.5]) box(door, 0.08, 0.1, DL - 0.04, woodM(0x7a5434), 0.0, y, DL / 2 + 0.01);
    for (const y of [0.4, 1.5]) box(door, 0.012, 0.06, 0.2, metal(0x2a2a2a, 0.5), 0.051, y, 0.11, 0.004); sph(door, 0.035, metal(0x3a3a3a, 0.4), 0.06, 1.0, DL - 0.1); }
  shadowAll(R); lantern.userData.glass && lantern.traverse((o) => { if (o.material === lantern.userData.glass) o.castShadow = false; });
  const rope = makeRope();

  // ---------- documents ----------
  const tMain = makeDocTex(), tL = makeDocTex(), tR = makeDocTex(); drawDoc(tMain, 'de', 0); drawDoc(tR, 'de', 0); drawDoc(tL, 'su', 0);
  const doc = makeDoc(tMain, 0.17, 'steel'); scene.add(doc);
  // insert set: a desk with the two documents
  const INS = new THREE.Group(); scene.add(INS);
  { const pl = TX.planks(5); const m = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.8, color: 0xd8bc98 }); pl.map.repeat.set(2, 2); const f = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), m); f.rotation.x = -Math.PI / 2; f.position.set(IX, 0, IZ); f.receiveShadow = true; INS.add(f);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0), sm(0x3a6a4a, { roughness: 1 })); cloth.rotation.x = -Math.PI / 2; cloth.position.set(IX, 0.001, IZ + 0.05); cloth.receiveShadow = true; INS.add(cloth);
    const iw = makeInkwell(); iw.scale.setScalar(1.6); iw.position.set(IX + 0.66, 0.001, IZ - 0.32); INS.add(iw); const tg = makeTeaGlass(); tg.scale.setScalar(1.5); tg.position.set(IX - 0.7, 0.001, IZ - 0.28); INS.add(tg);
    const rs = makeRubberStamp(); rs.scale.setScalar(1.6); rs.position.set(IX + 0.62, 0.001, IZ + 0.3); INS.add(rs); shadowAll(INS); f.castShadow = false; cloth.castShadow = false; }
  const dL = makeDoc(tL, 0.42, 'iron'), dR = makeDoc(tR, 0.42, 'steel'); dL.position.copy(LD).setY(0.002); dR.position.copy(RD).setY(0.002); dL.rotation.y = 0.03; dR.rotation.y = -0.02; scene.add(dL, dR);

  // ---------- characters ----------
  const KH = '#8f8b5a', KH2 = '#6b6846', KHD = '#77734c';
  const mkSoldier = (o, { hat = 'pilotka', rifle = false, officer = false } = {}) => {
    const s = new Char3D({ smooth: true, coat: officer ? KHD : KH, pants: KH2, shoes: '#1c1a18', sole: '#100f0e', coatLen: officer ? 0.26 : 0.16, cuff: officer ? KHD : KH, skin: '#f0c098', hair: '#5a3a22', ...o });
    s.group.scale.setScalar(CS); scene.add(s.group);
    const coat = officer ? KHD : KH;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.09, 24, 1, true), sm(coat, { side: THREE.DoubleSide })); col.position.y = 0.66; col.scale.z = 0.85; s.spine.add(col);
    for (const sx of [-1, 1]) { box(s.spine, 0.11, 0.1, 0.022, sm(coat), sx * 0.1, 0.44, 0.156, 0.008); box(s.spine, 0.12, 0.035, 0.028, sm(coat), sx * 0.1, 0.49, 0.16, 0.008); sph(s.spine, 0.014, metal(0xc8a040, 0.3), sx * 0.1, 0.475, 0.176); }
    for (let i = 0; i < 3; i++) sph(s.spine, 0.014, metal(0xc8a040, 0.3), 0, 0.6 - i * 0.07, 0.168);
    box(s.hips, 0.5, 0.07, 0.37, sm(0x5a3418, { roughness: 0.55 }), 0, 0.08, 0, 0.02); box(s.hips, 0.09, 0.075, 0.03, metal(0xc8a040, 0.3), 0, 0.08, 0.185, 0.008); { const st = makeStar(0.022, 0xb08a30); st.position.set(0, 0.08, 0.2); s.hips.add(st); }
    for (let i = 0; i < 2; i++) { const pg = box(s.arms[i], 0.08, 0.025, 0.13, sm(officer ? '#c8a040' : coat), 0, 0.085, 0, 0.008); if (!officer) box(s.arms[i], 0.082, 0.026, 0.02, sm(0xb8281e), 0, 0.087, 0.05); const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.112, 0.3, 24, 1), sm('#1c1a18', { roughness: 0.45 })); bt.position.y = -0.29; s.knees[i].add(bt); }
    if (officer) { const strap = box(s.spine, 0.05, 0.78, 0.02, sm(0x5a3418, { roughness: 0.55 }), 0.02, 0.32, 0.17, 0.006); strap.rotation.z = -0.55; const strap2 = box(s.spine, 0.05, 0.78, 0.02, sm(0x5a3418, { roughness: 0.55 }), 0.02, 0.32, -0.17, 0.006); strap2.rotation.z = 0.55;
      const hol = box(s.hips, 0.1, 0.16, 0.06, sm(0x4a2a14, { roughness: 0.5 }), -0.2, 0.0, 0.1, 0.02); hol.rotation.y = 0.5; }
    s.hair.visible = false; s.head.children.filter((m) => m.isMesh && m.geometry.type === 'ConeGeometry').forEach((m) => (m.visible = false));
    s.hairMesh = makeHair(o.hair || '#5a3a22'); s.head.add(s.hairMesh);
    if (hat === 'pilotka') { const p = makePilotka(KH, { w: 0.285, l: 0.29, h: 0.18 }); p.position.set(0.01, 0.41, 0.0); p.rotation.set(0.04, 0, -0.05); s.head.add(p); s.hairMesh.scale.set(0.97, 0.92, 0.97); }
    if (hat === 'peaked') { const f = makeFurazhka(KHD, { R: 0.28 }); f.position.set(0, 0.425, 0.0); f.rotation.x = -0.2; s.head.add(f); s.hairMesh.scale.set(0.98, 0.9, 0.98); }
    if (rifle) { const r = makeRifle(); r.position.set(0.04, 0.05, -0.21); r.rotation.set(0.12, 0, -0.38); s.spine.add(r); const sl = box(s.spine, 0.04, 0.72, 0.015, sm(0x6a5a3a), 0.0, 0.33, 0.168, 0.005); sl.rotation.z = 0.62; }
    shadowAll(s.group); s.group.traverse((m) => { if (m === s.faceMesh) m.castShadow = false; });
    return s; };
  const spy = mkSoldier({ hair: '#c89848', skin: '#f6caa2' });
  const K = mkSoldier({ hair: '#3a2a1a', skin: '#eab488', stubble: true });
  const M = mkSoldier({ mustache: '#2a2018', hair: '#2a2420', skin: '#efbd94' }, { hat: 'peaked', officer: true });
  const G1 = mkSoldier({ hair: '#6a4a2a', mustache: '#5a3a22' }, { rifle: true });
  const G2 = mkSoldier({ hair: '#2a2018', skin: '#e8b48a' }, { rifle: true });
  { const gm = metal(0x222222, 0.4); const gl = new THREE.Group(); for (const sx of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 24), gm); r.position.set(sx * 0.12, 0, 0); gl.add(r); } box(gl, 0.09, 0.012, 0.012, gm, 0, 0.02, 0); gl.position.set(0, 0.31, 0.3); K.head.add(gl); }
  const people = [spy, K, M, G1, G2];
  // plasticine look (bumpMap with finger prints + tone map)
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.metalness > 0.5 || o.material.emissiveIntensity > 0.1) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; }); }
  spy.spine.add(rope); rope.position.set(0, 0.22, -0.07); rope.scale.set(1.55, 1, 1.45); rope.visible = false;

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.28, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new ClipHUD(renderer, W, Hh);

  // ---------- helpers ----------
  const place = (ch, p, ry) => { ch.group.position.set(p.x, p.y, p.z); ch.group.rotation.set(0, ry, 0); };
  const blink = (t, ph = 0) => ((t + ph) % 3.1) < 0.11;
  const talk = (t) => (Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const SIT = { legR: [1.45, 0.1], legL: [1.45, 0.1], kneeR: 1.45, kneeL: 1.45, hipY: -0.4 };
  const CROSS = { armR: [0.95, -0.35, 0.3], elbowR: 2.1, armL: [0.95, -0.35, 0.3], elbowL: 2.1 };
  const IDLE = (t, ph = 0) => ({ armR: [0.04, 0.12, 0], armL: [0.04, 0.12, 0], elbowR: 0.22, elbowL: 0.22, spine: [0.02 + Math.sin(t * 2.1 + ph) * 0.012, 0, 0] });
  const headWorld = (ch) => { ch.group.updateMatrixWorld(true); return ch.head.localToWorld(V3(0, 0.32, 0.2)); };
  const look = (ch, target, p, k = 1) => { ch.group.updateMatrixWorld(true); const hp = ch.spine.localToWorld(V3(0, 1.0, 0)); const d = target.clone().sub(hp); const ry = ch.group.rotation.y;
    const lx = d.x * Math.cos(ry) - d.z * Math.sin(ry), lz = d.x * Math.sin(ry) + d.z * Math.cos(ry); const yaw = clamp(Math.atan2(lx, lz), -1.1, 1.1); const pitch = clamp(Math.atan2(-d.y, Math.hypot(lx, lz)), -0.5, 0.6);
    p.head = [lerp(p.head?.[0] || 0, pitch, k), lerp(p.head?.[1] || 0, yaw, k), p.head?.[2] || 0]; return p; };
  const _m = new THREE.Matrix4();
  function ik(ch, i, target, pole) { ch.group.updateMatrixWorld(true); const T = ch.spine.worldToLocal(target.clone()); const S = ch.arms[i].position;
    const d = T.sub(S); const L1 = 0.33, L2 = 0.33; const D = clamp(d.length(), 0.08, L1 + L2 - 0.004); const dn = d.normalize();
    const P = pole.clone(); const w = P.sub(dn.clone().multiplyScalar(P.dot(dn))).normalize();
    const a = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)); const u = dn.clone().multiplyScalar(Math.cos(a)).add(w.multiplyScalar(Math.sin(a)));
    const bend = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1));
    const Y = u.clone().negate(), Z = dn.clone().sub(u.clone().multiplyScalar(dn.dot(u))).normalize(), X = V3().crossVectors(Y, Z);
    ch.arms[i].quaternion.setFromRotationMatrix(_m.makeBasis(X, Y, Z)); ch.elbows[i].rotation.set(-bend, 0, 0); }
  const POLE_R = V3(-1, -0.35, -0.6), POLE_L = V3(1, -0.35, -0.6);
  const handOf = (ch, i) => { ch.group.updateMatrixWorld(true); return ch.hands[i].localToWorld(V3(0, -0.06, 0.02)); };
  const restHand = (ch, i) => ch.hands[i].getWorldPosition(V3());
  const facing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  // walk along a polyline of points between times; returns { pos, ry, ph, moving }
  function walkPath(ts, t0, t1, pts) { const L = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const l = pts[i].distanceTo(pts[i - 1]); L.push(l); tot += l; }
    const u = smooth(seg(ts, t0, t1)); let d = u * tot; let i = 0; while (i < L.length - 1 && d > L[i]) { d -= L[i]; i++; }
    const a = pts[i], b = pts[i + 1]; const pos = a.clone().lerp(b, clamp(d / L[i])); return { pos, ry: facing(a, b), ph: u * tot / 0.42 * Math.PI, moving: ts > t0 && ts < t1 }; }
  const lerpAng = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };
  // documents held in a hand: centre slightly above the fist, front face towards `eye`
  const docHeld = (ch, i, eye, up = 0.07) => { const h = handOf(ch, i); const c = h.clone().add(V3(0, up, 0)); const n = eye.clone().sub(c).normalize(); return { c, n, top: V3(0, 1, 0) }; };
  const docPose = { c: V3(), q: new THREE.Quaternion() };
  const tmpDoc = new THREE.Object3D(); tmpDoc.userData = doc.userData;
  const poseOf = (c, n, top) => { orientDoc(tmpDoc, c, n, top); return { c: c.clone(), q: tmpDoc.quaternion.clone() }; };
  const TABLE_POSE = poseOf(DOC_T, V3(0, 1, 0), V3(0.25, 0, 1));
  const GRIP = DOC_T.clone().add(V3(-0.07, 0.03, 0.03));

  // ---------- per-frame character logic ----------
  function update(t, ts) {
    for (const p of people) { p.group.visible = true; p.group.rotation.set(0, 0, 0); }
    rope.visible = false; chair.visible = false;
    const late = ts >= T_END;
    const sP = IDLE(t, 0), kP = { ...SIT }, mP = IDLE(t, 1), g1P = IDLE(t, 2), g2P = IDLE(t, 3);
    let sF = { eyes: 'open', mouth: 'smile', brow: null }, kF = { eyes: 'half', mouth: 'flat', brow: null }, mF = { eyes: 'half', mouth: 'frown', brow: 'angry' }, g1F = { eyes: 'open', mouth: 'flat', brow: null }, g2F = { eyes: 'open', mouth: 'flat', brow: null };
    const ik1 = [], ik2 = []; let docSrc = null; // docSrc(): {c,q}
    const grabK = smooth(seg(ts, T_GRAB, T_GRAB + 0.3));
    const tense = ts > T_TENSE && ts < T_ORDER;
    // ---- spy ----
    if (!late) {
      place(spy, SP, SP_RY);
      if (ts < T_TENSE) { look(spy, headWorld(K), sP, 0.8); sF = { eyes: 'open', mouth: 'smile', brow: null }; }
      if (ts > 1.75 && ts < 2.75) ik1.push(() => { const rest = restHand(spy, 0); const a = smooth(seg(ts, 1.85, 2.2)), b = smooth(seg(ts, 2.36, 2.7)); ik(spy, 0, rest.lerp(HAND_PT.clone().add(V3(0.05, 0, 0.02)), a * (1 - b)), POLE_R); });
      if (ts > T_TENSE && ts < T_CONF) { look(spy, ts < 3.7 ? headWorld(K) : headWorld(ts < 4.05 ? G1 : G2), sP, 0.8); sF = { eyes: 'open', mouth: ts < 3.6 ? 'smile' : 'flat', brow: ts < 3.6 ? null : 'up' }; }
      if (ts >= T_CONF && ts < T_PERF + 0.2) { const w = Math.sin((ts - T_CONF) * 3.4); const k = smooth(seg(ts, T_CONF, T_CONF + 0.25)) * (1 - smooth(seg(ts, 5.5, 5.85)));
        Object.assign(sP, { armR: [0.35, 0.55 * k + 0.1, 0], elbowR: 0.2 + 1.5 * k, armL: [0.35, 0.55 * k + 0.1, 0], elbowL: 0.2 + 1.5 * k, head: [0.05, w * 0.35, 0.22 * k], spine: [0.02, w * 0.1, 0] });
        sF = { eyes: 'open', mouth: ts > 4.9 ? 'wavy' : 'o', brow: 'worried' }; }
      if (ts >= T_PERF + 0.2 && ts < T_DOOR) { look(spy, headWorld(K), sP, 0.8); sF = { eyes: 'open', mouth: 'smile', brow: null }; }
      if (ts >= T_DOOR && ts < T_ORDER) { look(spy, headWorld(M), sP, 0.85); sF = { eyes: ts > T_LOOK ? 'open' : 'wide', mouth: ts > T_LOOK ? 'wavy' : 'o', brow: 'worried' };
        if (ts > T_GLANCE + 0.3) { sF.mouth = 'wavy'; sP.spine = [0.0, 0, Math.sin(ts * 5) * 0.03]; } }
      if (ts >= T_ORDER && ts < T_GRAB) { look(spy, headWorld(M), sP); sF = { eyes: 'wide', mouth: 'o', brow: 'up' }; const k = smooth(seg(ts, T_ORDER, T_ORDER + 0.3)); sP.spine = [-0.08 * k, 0, 0]; sP.armR = [0.2 * k, 0.3 * k + 0.1, 0]; sP.armL = [0.2 * k, 0.3 * k + 0.1, 0]; sP.elbowR = sP.elbowL = 0.2 + 0.9 * k; }
      if (ts >= T_GRAB) { const k = grabK; const wig = Math.sin(ts * 21) * 0.08 * k;
        Object.assign(sP, { armR: [lerp(0.1, -0.55, k), lerp(0.1, 0.3, k), 0], elbowR: lerp(0.6, 0.3, k), armL: [lerp(0.1, -0.55, k), lerp(0.1, 0.3, k), 0], elbowL: lerp(0.6, 0.3, k), spine: [0.22 * k, wig * 1.5, wig], head: [-0.15 * k, Math.sin(ts * 9) * 0.3 * k, 0.1 * k],
          legR: [wig * 2, 0.06], legL: [-wig * 2, 0.06], kneeR: Math.max(0, wig) * 3, kneeL: Math.max(0, -wig) * 3 });
        sF = { eyes: ts > T_SHOCK ? 'squeeze' : 'wide', mouth: 'scream', brow: 'up' }; }
    } else { // tied to the chair
      chair.visible = true; place(spy, CHAIR_L.clone().add(V3(0.0, 0, 0.02)), -0.6); Object.assign(sP, { ...SIT, armR: [-0.45, 0.18, 0], elbowR: 0.9, armL: [-0.45, 0.18, 0], elbowL: 0.9, spine: [0.02, 0, 0] }); rope.visible = true;
      const w = Math.sin(ts * 7) * 0.05; sP.spine = [0.02, w, w * 0.6]; sF = { eyes: 'half', mouth: 'frown', brow: 'worried' }; look(spy, headWorld(M), sP, 0.6); }
    // ---- checker (seated behind the table) ----
    place(K, SEAT_K, 0.12); Object.assign(kP, { armR: [0.95, -0.12, 0], elbowR: 1.25, armL: [0.95, -0.12, 0], elbowL: 1.25, spine: [0.14, 0, 0] });
    if (!late) {
      look(K, ts < T_TENSE ? headWorld(spy) : ts < 4.3 ? DOC_T : headWorld(spy), kP, 0.85); kF = { eyes: 'open', mouth: ts < T_TENSE ? 'smile' : 'flat', brow: ts < T_TENSE ? null : 'angry' };
      if (ts > T_TENSE) kF.eyes = 'half';
      if (ts > 1.9 && ts < 3.1) ik1.push(() => { const rest = restHand(K, 1); const a = smooth(seg(ts, 2.05, 2.33)), b = smooth(seg(ts, 2.36, 2.72)), c = smooth(seg(ts, 2.78, 3.05));
        const p = rest.clone().lerp(HAND_PT, a).lerp(DOC_T.clone().add(V3(0.06, 0.05, 0.0)), b).lerp(rest, c); ik(K, 1, p, POLE_L); });
      if (ts >= T_DOOR) { look(K, headWorld(M), kP, 0.9); kF = { eyes: 'wide', mouth: 'flat', brow: 'up' }; kP.spine = [0.0, 0, 0]; }
      if (ts >= T_ORDER) { look(K, headWorld(spy), kP, 0.9); kF = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      if (ts >= T_SHOCK - 0.1) { const k = smooth(seg(ts, T_SHOCK - 0.1, T_SHOCK + 0.15)); kP.spine = [lerp(0, -0.2, k), 0, 0]; kP.armR = [lerp(0.95, 1.7, k), lerp(-0.12, 0.35, k), 0]; kP.elbowR = lerp(1.25, 1.9, k); kP.armL = [lerp(0.95, 1.7, k), lerp(-0.12, 0.35, k), 0]; kP.elbowL = lerp(1.25, 1.9, k); kF = { eyes: 'wide', mouth: 'scream', brow: 'up' }; }
    } else { look(K, headWorld(spy), kP, 0.6); kF = { eyes: 'happy', mouth: Math.sin(ts * 9) > 0 ? 'grin' : 'smile', brow: null }; }
    // ---- commander ----
    if (ts < T_DOOR && !late) M.group.visible = false;
    else if (!late) {
      if (ts < T_WALK) { const w = walkPath(ts, T_DOOR, T_DOOR + 0.75, [DOOR_OUT, DOOR_IN]); place(M, w.pos, Math.PI / 2); if (w.moving) Object.assign(mP, walkPose(w.ph, 0.5)); else { Object.assign(mP, { armR: [0.05, 0.3, 0.1], armL: [0.05, 0.3, 0.1], elbowR: 0.3, elbowL: 0.3 }); look(M, ts < 10.6 ? headWorld(spy) : headWorld(K), mP, 0.6); } mF = { eyes: 'half', mouth: 'frown', brow: 'angry' }; }
      else if (ts < T_PICK) { const w = walkPath(ts, T_WALK, T_PICK, [DOOR_IN, V3(-1.8, 0, -1.45), CM]); place(M, w.pos, lerpAng(w.ry, CM_RY, smooth(seg(ts, T_PICK - 0.35, T_PICK)))); Object.assign(mP, walkPose(w.ph, 0.45)); look(M, DOC_T, mP, 0.6); mF = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
      else { place(M, CM, CM_RY); mF = { eyes: 'half', mouth: 'flat', brow: 'angry' };
        const lean = smooth(seg(ts, T_PICK, T_PICK + 0.25)) * (1 - smooth(seg(ts, 13.35, 13.75)));
        Object.assign(mP, { spine: [0.6 * lean, 0, 0], hipY: -0.1 * lean, legR: [0.35 * lean, 0.03], legL: [0.35 * lean, 0.03], kneeR: 0.6 * lean, kneeL: 0.6 * lean, footR: -0.2 * lean, footL: -0.2 * lean });
        if (ts < 13.75) ik1.push(() => { const rest = restHand(M, 1); const a = smooth(seg(ts, T_PICK, 13.2)); const p = rest.clone().lerp(GRIP, a); const hold = M.spine.localToWorld(V3(0.14, 0.36, 0.42)); ik(M, 1, p.lerp(hold, smooth(seg(ts, 13.3, 13.75))), POLE_L); });
        else ik1.push(() => { const hold = M.spine.localToWorld(V3(0.12, 0.36, 0.42)); ik(M, 1, hold, POLE_L); });
        if (ts < T_GLANCE + 0.4) { look(M, docPoint(doc, 256, 354), mP); mF = { eyes: ts > T_GLANCE ? 'wide' : 'half', mouth: 'flat', brow: ts > T_GLANCE ? 'up' : 'angry' }; mP.head[0] = Math.min(0.6, mP.head[0] + 0.15); }
        else { look(M, headWorld(spy), mP); mF = { eyes: 'half', mouth: 'frown', brow: 'angry' }; }
        if (ts >= T_ORDER) { const k = smooth(seg(ts, T_ORDER, T_ORDER + 0.3)); mF = { eyes: 'open', mouth: ts > T_SHOUT - 0.15 && ts < 18.5 ? (ts < T_GRAB + 0.4 ? 'scream' : talk(ts)) : 'frown', brow: 'angry' };
          ik2.push(() => { M.group.updateMatrixWorld(true); const sh = M.arms[0].getWorldPosition(V3()); const d = headWorld(spy).sub(sh).normalize(); const rest = restHand(M, 0); ik(M, 0, rest.lerp(sh.add(d.multiplyScalar(0.62)), k), POLE_R); }); }
      }
    } else { place(M, CM, CM_RY + 0.25); mF = { eyes: 'half', mouth: Math.sin(ts * 3) > 0.3 ? 'smile' : 'flat', brow: 'angry' }; look(M, V3(0.4, 1.6, 4), mP, 0.7);
      ik1.push(() => { const up = M.spine.localToWorld(V3(0.2, 0.95, 0.42)); const rest = restHand(M, 1); ik(M, 1, rest.lerp(up, smooth(seg(ts, T_END, T_END + 0.5))), POLE_L); }); }
    // ---- guards ----
    const guard = (G, P, A, B, ry0, F, side) => {
      if (late) { const pos = G === G1 ? V3(1.15, 0, -2.85) : V3(2.05, 0, -1.55); place(G, pos, G === G1 ? -0.3 : -1.0); Object.assign(P, CROSS); look(G, headWorld(spy), P, 0.6); F.eyes = 'happy'; F.mouth = 'smile'; return; }
      if (ts < T_ORDER + 0.3) { place(G, A, ry0); look(G, tense ? headWorld(spy) : headWorld(K), P, 0.7); if (tense) { F.eyes = 'half'; F.brow = 'angry'; F.mouth = 'flat'; } }
      if (ts >= T_DOOR && ts < 11.6) { look(G, headWorld(M), P, 0.8); F.eyes = 'open'; F.brow = 'up'; const k = smooth(seg(ts, 10.25 + side * 0.1, 10.5 + side * 0.1)) * (1 - smooth(seg(ts, 11.2, 11.5)));
        if (k > 0) ik1.push(() => { const rest = restHand(G, 0); const tgt = G.head.localToWorld(V3(-0.27, 0.42, 0.2)); ik(G, 0, rest.lerp(tgt, k), V3(-1, 0.2, 0.2)); }); }
      if (ts >= T_ORDER + 0.3) { const w = walkPath(ts, T_ORDER + 0.3, T_GRAB, [A, B]); const toSpy = facing(B, SP); place(G, w.pos, ts < T_GRAB - 0.15 ? lerpAng(w.ry, toSpy, smooth(seg(ts, T_GRAB - 0.4, T_GRAB - 0.15))) : toSpy);
        if (w.moving) Object.assign(P, walkPose(w.ph, 0.55, 0.6)); F.eyes = 'open'; F.brow = 'angry'; F.mouth = ts > T_GRAB ? 'scream' : 'open';
        if (ts > T_GRAB - 0.2) { const k = smooth(seg(ts, T_GRAB - 0.2, T_GRAB + 0.1)); const i = side === 0 ? 0 : 1; // G1 → spy's right arm, G2 → spy's left arm
          P.spine = [0.25, 0, 0]; ik2.push(() => { spy.group.updateMatrixWorld(true); const el = spy.elbows[i].getWorldPosition(V3()).add(V3(0, 0.04, 0)), sh = spy.arms[i].getWorldPosition(V3()).add(V3(0, -0.1, 0));
            ik(G, 0, restHand(G, 0).lerp(el, k), POLE_R); ik(G, 1, restHand(G, 1).lerp(sh, k), POLE_L); }); }
        if (ts > T_SHOCK && ts < 20.2) { F.eyes = 'wide'; F.mouth = 'o'; F.brow = 'up'; }
      } };
    guard(G1, g1P, G1A, G1B, -0.55, g1F, 0); guard(G2, g2P, G2A, G2B, -0.95, g2F, 1);
    // blinks
    for (const [f, ph] of [[sF, 0.3], [kF, 1.1], [mF, 1.9], [g1F, 2.6], [g2F, 0.7]]) if ((f.eyes === 'open' || f.eyes === 'half') && blink(t, ph)) f.eyes = 'closed';
    spy.pose(sP); K.pose(kP); M.pose(mP); G1.pose(g1P); G2.pose(g2P); spy.setFace(sF); K.setFace(kF); M.setFace(mF); G1.setFace(g1F); G2.setFace(g2F);
    for (const j of ik1) j(); for (const j of ik2) j();
    // ---- documents ----
    doc.visible = true; let P = null;
    if (late) { const h = docHeld(M, 1, V3(0.45, 1.6, 4.0), 0.1); P = poseOf(h.c, h.n, h.top); }
    else if (ts < 2.36) { const h = docHeld(spy, 0, headWorld(K), 0.06); P = poseOf(h.c, h.n, h.top); }
    else if (ts < 2.72) { const h = docHeld(K, 1, headWorld(K).add(V3(0, 0.4, 0.3)), 0.05); const k = smooth(seg(ts, 2.4, 2.72)); const A = poseOf(h.c, h.n, h.top); P = { c: A.c.lerp(TABLE_POSE.c, k), q: A.q.slerp(TABLE_POSE.q, k) }; }
    else if (ts < 13.18) P = TABLE_POSE;
    else { const eye = headWorld(M); if (ts > 13.4 && ts < T_ORDER + 0.3) eye.lerp(V3(1.0, 1.6, -0.5), 0.55 * smooth(seg(ts, 13.4, 13.9)) * (1 - smooth(seg(ts, T_ORDER, T_ORDER + 0.3)))); const h = docHeld(M, 1, eye, 0.08); const A = poseOf(h.c, h.n, h.top); const k = smooth(seg(ts, 13.18, 13.4)); P = { c: TABLE_POSE.c.clone().lerp(A.c, k), q: TABLE_POSE.q.clone().slerp(A.q, k) }; }
    doc.position.copy(P.c); doc.quaternion.copy(P.q); doc.updateMatrixWorld(true);
    return { sF };
  }

  // camera keys that look at the documents in the commander's hand
  { update(15.4, 15.4); doc.updateMatrixWorld(true); const c = docPoint(doc, CLIP_PX[0], CLIP_PX[1] + 60, 0.0); const n = V3(0, 1, 0).applyQuaternion(doc.quaternion);
    for (const k of CK) { if (k[1] === 'DOC0') k[1] = P3(c.clone().add(n.clone().multiplyScalar(0.34)).add(V3(0, 0.03, 0))); if (k[1] === 'DOC1') k[1] = P3(c.clone().add(n.clone().multiplyScalar(0.27)).add(V3(0, 0.02, 0))); if (k[2] === 'DOCT') k[2] = P3(c); } }

  return {
    render(t) {
      const ts = stateT(t); const [, cp1, ct1, fov] = camAt(t); const ins = cp1[0] > 15;
      update(t, ts);
      // door
      const dk = ts < T_DOOR ? 0 : easeOut(seg(ts, T_DOOR, T_DOOR + 0.22)); door.rotation.y = ts >= T_END ? 1.45 : dk * 1.5 + wobble(ts, T_DOOR + 0.22, 3, 6) * 0.12 * (ts > T_DOOR + 0.22 ? 1 : 0);
      doorL.intensity = ins ? 0 : (ts >= T_DOOR ? 5 * clamp(door.rotation.y / 1.2) : 0);
      // rust & stains in the inserts
      const rustK = smooth(seg(t, T_RUST0, T_RUST1)), stainK = smooth(seg(t, T_ST0, T_ST1));
      setRust(dL.userData.clip, rustK); drawDoc(tL, 'su', stainK);
      dL.visible = t > 22.0; INS.visible = true;
      // glints on the stainless clip
      const glints = [0.25, 8.9, 15.2, 21.25, 29.2, 30.5];
      let gk = 0; for (const g of glints) gk = Math.max(gk, Math.max(0, 1 - Math.abs(t - g) / 0.25));
      if (ins) { glintL.position.copy(CLIPR).add(V3(0.04 + Math.sin(t * 3) * 0.05, 0.12, 0.08)); glintL.intensity = gk * 0.8; }
      else { glintL.intensity = 0; }
      // ---- light ----
      frontFill.intensity = ins ? 0.0 : 0.7; spot.intensity = ins ? 0 : 9; lampL.intensity = ins ? 0 : 2.2; stoveL.intensity = ins ? 0 : 3 * (0.85 + 0.15 * Math.sin(t * 13)); insL.intensity = ins ? 0.95 : 0; insL.castShadow = ins; spot.castShadow = !ins; sun.castShadow = !ins;
      hemi.intensity = ins ? 0.32 : 0.55; lantern.userData.glass.emissiveIntensity = 2.2 + Math.sin(t * 11) * 0.15;
      lantern.rotation.z = ts > T_DOOR && ts < T_DOOR + 1.5 ? wobble(ts, T_DOOR + 0.2, 1.3, 1.5) * 0.1 : ts > T_GRAB && ts < T_GRAB + 1.5 ? wobble(ts, T_GRAB + 0.05, 1.3, 1.2) * 0.12 : Math.sin(t * 0.9) * 0.015;
      // ---- grade ----
      grade.uniforms.time.value = t;
      const tenseK = (smooth(seg(ts, T_TENSE, T_TENSE + 0.5)) * (1 - smooth(seg(ts, 5.6, 5.8))) + smooth(seg(ts, T_LOOK, T_LOOK + 0.4)) * (1 - smooth(seg(ts, 17.0, 17.3)))) * (ins ? 0.4 : 1);
      grade.uniforms.tint.value.set(1.03 - tenseK * 0.06, 1.0 - tenseK * 0.04, 0.97 + tenseK * 0.02); grade.uniforms.vignette.value = 0.3 + tenseK * 0.22 + (t < T_REW ? 0.15 : 0);
      grade.uniforms.sat.value = t < T_REW ? 0.85 : 1.1;
      const fl = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(t - tt) / w) * a;
      grade.uniforms.flash.value = 0.45 * (fl(T_HOOK + 0.01, 0.08, 0.45) + fl(T_GRAB + 0.02, 0.1, 0.35) + fl(T_REW1, 0.08, 0.35) + fl(T_DOOR + 0.1, 0.12, 0.3) + fl(0.25, 0.08, 0.25));
      grade.uniforms.vhs.value = t > T_REW - 0.03 && t < T_REW1 + 0.02 ? 1 : 0;
      // ---- camera ----
      const [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = 0.004 * d * (ins ? 0.4 : 1);
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.07 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008 + (t > T_HOOK && t < T_REW ? -0.05 : 0)); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      const shake = (ts > T_GRAB && ts < T_GRAB + 0.6 && !ins ? wobble(ts, T_GRAB + 0.05, 9, 6) * 0.04 : 0) + (t > T_DOOR && t < T_DOOR + 0.5 ? wobble(t, T_DOOR + 0.1, 8, 8) * 0.03 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3) vel.set(0, 0);
      for (const c of CUTS) { const d = t - c; if (d > -0.07 && d < 0.07) vel.set(0.07 * (1 - Math.abs(d) / 0.07), 0); }
      if (t > T_REW - 0.02 && t < T_REW1) vel.set(-0.05, 0.0);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      if (QS.get('noshadow')) { sun.castShadow = spot.castShadow = insL.castShadow = false; } if (QS.get('nobloom')) bloom.enabled = false;
      bloom.strength = ins ? 0.05 : 0.18; grade.uniforms.knee.value = ins ? 0.6 : 0.72;
      composer.render();
      hud.draw(t, cam, { ts, ins, spy, K, M, G1, G2, doc, dL, dR, docPoint, headWorld, CLIPL, CLIPR, rustK, stainK, gk });
    },
  };
}
