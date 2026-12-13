// «Раскрыли шпиона» — cutaway dugout, plasticine soldiers in grey uniform, 9:16, 30 fps. Times = voice-over times (audio/spy_voice.mp3).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, seg, smooth, smoother, easeIn, easeOut, easeOutBack, wobble, hash, rng, canvasTex } from '../lib.js';
import { Char3D, walkPose } from '../char3d.js';
import * as TX from '../tex.js';
import { SpyHUD } from './spy_hud.js';
import { V3, sm, metal, box, cyl, sph, shadowAll, woodM, makeTable, makeStool, makeChair, makeSliceTex, drawSliceTex, makeSlice, slicePoint, spyPath, germanTip, DOLLOP_END, CEN,
  makeLoaf, makeBoard, makeButter, makeKnife, makeHandProp, makeLantern, makeStove, makeCrate, makeMap, makePhone, makeMug, makeSandbag, makeMagnifier, makeRope, fieldCap, steelHelmet, makeHair } from './spy_models.js';

export const DURATION = 31.8;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time

// ---------- key times (voice) ----------
const T_REW = 1.3, T_REW1 = 1.6, T_WIDE = 2.46, T_CONF = 4.6, T_HAND = 6.42, T_TEST = 8.88, T_INS2 = 11.04, T_GRAB = 12.8, T_SPY = 14.44, T_WARN = 15.28,
  T_EXP1 = 16.44, T_SYNC = 20.4, T_EXP2 = 21.9, T_CMP = 25.24, T_END = 27.84, T_OUT = 29.64;
const stateT = (t) => (DBT ? DBT : t < T_REW ? 13.02 + t * 0.3 : t < T_REW1 ? lerp(13.41, 1.62, smooth(seg(t, T_REW, T_REW1))) : t);
// spreading progress
const P1 = (ts) => seg(ts, 1.55, 4.45), P2 = (ts) => seg(ts, 10.75, 12.62), PE1 = (ts) => seg(ts, 16.75, 20.15), PE2 = (ts) => seg(ts, 22.05, 24.95), PS = (ts) => seg(ts, 20.5, 21.85);

// ---------- layout ----------
const CS = 0.85; // character scale
const RX = 3.4, RH = 2.75, RZ = -3.4, SURF = 3.2; // room half-width, room height, back wall, ground surface
const TOPY = 0.74; // table top
const BD = V3(0, TOPY, -1.72); // spy's bread board
const SEAT_SPY = V3(0, 0, -2.17), SEAT_A = V3(-1.52, 0, -1.5), SEAT_B = V3(1.52, 0, -1.5), C_STAND = V3(0.78, 0, -2.78);
const CHAIR = V3(-2.45, 0, -1.55);
const IX = 30, IZ = 20; // insert set (macro shots)
const LB = V3(IX - 0.17, 0, IZ), RB = V3(IX + 0.17, 0, IZ);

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

// ---------- camera: [t, pos, target, fov, ease] ; 'cut' = hard cut (with a swish blur) ----------
const L0 = LB.x, R0 = RB.x;
const CK = [
  [0.0, [1.0, 1.32, 0.5], [-0.05, 1.0, -1.85], 40],
  [1.3, [0.72, 1.26, 0.1], [-0.05, 1.0, -1.85], 35],
  [1.6, [0.72, 1.26, 0.1], [-0.05, 1.0, -1.85], 35],
  [1.601, [L0 + 0.1, 1.05, IZ + 0.55], [L0, 0.0, IZ - 0.02], 34, 'cut'],
  [2.44, [L0 + 0.04, 0.92, IZ + 0.45], [L0, 0.0, IZ - 0.02], 32],
  [2.441, [0.6, 1.55, 3.4], [0, 0.95, -1.75], 42, 'cut'],
  [4.5, [0.2, 1.5, 3.0], [0, 0.95, -1.75], 42],
  [4.8, [0.4, 1.4, 0.15], [0, 1.1, -2.15], 38, 'whip'],
  [6.35, [0.25, 1.38, -0.05], [0, 1.1, -2.15], 36],
  [6.65, [1.1, 1.7, 0.7], [0.5, 0.95, -1.75], 40, 'whip'],
  [8.8, [0.95, 1.62, 0.45], [0.45, 0.95, -1.8], 38],
  [9.1, [-0.55, 1.45, 0.95], [0.12, 1.05, -1.95], 42, 'whip'],
  [11.0, [-0.32, 1.36, 0.32], [0.12, 1.05, -1.95], 34],
  [11.001, [L0 + 0.35, 0.95, IZ + 0.5], [L0, 0.0, IZ - 0.02], 34, 'cut'],
  [12.76, [L0 + 0.2, 0.85, IZ + 0.42], [L0, 0.0, IZ - 0.02], 31],
  [12.761, [0.85, 1.5, 1.55], [0, 1.0, -1.9], 44, 'cut'],
  [15.2, [0.45, 1.45, 0.95], [0, 1.0, -1.9], 40],
  [16.4, [0.55, 1.6, 1.6], [0, 1.0, -1.9], 42],
  [16.401, [L0, 1.2, IZ + 0.38], [L0, 0.0, IZ - 0.01], 34, 'cut'],
  [20.33, [L0, 1.08, IZ + 0.33], [L0, 0.0, IZ - 0.01], 33],
  [20.331, [0, 1.95, 5.7], [0, 1.15, -1.6], 44, 'cut'],
  [21.84, [0, 1.85, 5.1], [0, 1.1, -1.6], 44],
  [21.841, [R0, 1.2, IZ + 0.38], [R0, 0.0, IZ - 0.01], 34, 'cut'],
  [25.12, [R0, 1.08, IZ + 0.33], [R0, 0.0, IZ - 0.01], 33],
  [25.45, [IX, 1.62, IZ + 0.56], [IX, 0, IZ - 0.03], 36, 'whip'],
  [27.8, [IX, 1.52, IZ + 0.5], [IX, 0, IZ - 0.03], 36],
  [27.801, [-1.45, 1.4, 0.55], [-2.3, 1.0, -1.55], 40, 'cut'],
  [29.6, [-1.6, 1.35, 0.3], [-2.35, 1.0, -1.55], 38],
  [29.601, [-0.9, 1.7, 5.0], [-1.0, 1.15, -1.6], 44, 'cut'],
  [31.8, [-0.6, 2.5, 9.0], [-0.7, 1.5, -1.5], 46],
];
const CUTS = CK.filter((k) => k[4] === 'cut').map((k) => k[0]);
function camAt(t) {
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'cut' ? 1 : b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const BEATS = [T_WIDE, T_HAND, T_TEST, T_GRAB, T_SPY, T_SYNC, T_CMP];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe2f0, 40, 160);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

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
  const spot = new THREE.SpotLight(0xffe2b8, 9, 9, 0.95, 0.65, 1.2); spot.position.set(0.5, 2.5, -0.3); spot.target.position.set(0, 0.6, -1.75); scene.add(spot, spot.target);
  spot.castShadow = true; spot.shadow.mapSize.set(Q === 'final' ? 2048 : 1024, Q === 'final' ? 2048 : 1024); spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.02; spot.shadow.camera.near = 0.3; spot.shadow.camera.far = 8;
  const lampL = new THREE.PointLight(0xffc070, 2.2, 6, 1.6); lampL.position.set(0, 2.0, -1.55); scene.add(lampL);
  const stoveL = new THREE.PointLight(0xff7a30, 3, 3, 1.6); stoveL.position.set(2.75, 0.45, -2.4); scene.add(stoveL);
  // insert lights
  const insL = new THREE.DirectionalLight(0xfff4e8, 1.6); insL.position.set(IX - 1.2, 3.2, IZ + 1.8); insL.target.position.set(IX, 0, IZ); scene.add(insL, insL.target);
  insL.castShadow = true; insL.shadow.mapSize.set(1024, 1024); Object.assign(insL.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: 0.5, far: 8 }); insL.shadow.bias = -0.0004; insL.shadow.normalBias = 0.01;

  // ---------- ground section with the dugout ----------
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
  { const ZB = -30; const gs = [boxGeo(-40, -RX, -7, SURF, ZB, 0), boxGeo(RX, 40, -7, SURF, ZB, 0), boxGeo(-RX, RX, -7, -0.04, ZB, 0), boxGeo(-RX, RX, RH, SURF, ZB, 0), boxGeo(-RX, RX, 0, RH, ZB, RZ)];
    const m = new THREE.Mesh(mergeGeometries(gs), soilM); m.receiveShadow = true; m.castShadow = true; G.add(m); }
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
  // logs (walls / ceiling) — instanced, cut ends visible in the section
  { const ringT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#d8b080'; g.fillRect(0, 0, w, h); for (let r = 6; r < 64; r += 7) { g.strokeStyle = `rgba(140,90,50,${0.4 + (r % 3) * 0.1})`; g.lineWidth = 2.5; g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); } g.strokeStyle = '#6a4024'; g.lineWidth = 10; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.stroke(); });
    const barkT = canvasTex(256, 64, (g, w, h) => { const r = rng(12); g.fillStyle = '#7a5434'; g.fillRect(0, 0, w, h); for (let i = 0; i < 140; i++) { g.fillStyle = r() > 0.5 ? 'rgba(50,30,15,0.4)' : 'rgba(150,110,70,0.35)'; g.fillRect(r() * w, r() * h, 10 + r() * 50, 2 + r() * 3); } }, [3, 1]);
    const mats = [new THREE.MeshStandardMaterial({ map: barkT, roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: ringT, roughness: 0.85 }), new THREE.MeshStandardMaterial({ map: ringT, roughness: 0.85 })];
    const logs = []; const r = rng(31); const rad = 0.13;
    for (let y = rad; y < RH - 0.1; y += rad * 2) logs.push([0, y, RZ + rad, 2 * RX, 'x']); // back wall
    for (const sx of [-1, 1]) for (let y = rad; y < RH - 0.1; y += rad * 2) logs.push([sx * (RX - rad), y, RZ / 2, -RZ, 'z']); // side walls
    for (let x = -RX + rad; x < RX; x += rad * 2) logs.push([x, RH - rad, RZ / 2, -RZ, 'z']); // ceiling
    const geo = new THREE.CylinderGeometry(rad, rad, 1, 14, 1); const im = new THREE.InstancedMesh(geo, mats, logs.length); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    logs.forEach(([x, y, z, L, ax], i) => { q.setFromEuler(ax === 'x' ? new THREE.Euler(0, 0, Math.PI / 2) : new THREE.Euler(Math.PI / 2, 0, 0)); m4.compose(V3(x, y, z), q, V3(1 + (r() - 0.5) * 0.12, L, 1 + (r() - 0.5) * 0.12)); im.setMatrixAt(i, m4); im.setColorAt(i, c.setScalar(0.85 + r() * 0.25)); });
    im.castShadow = true; im.receiveShadow = true; G.add(im);
    // vertical posts
    for (const x of [-1.9, 1.9]) { const p = cyl(G, 0.11, 0.11, RH - 0.26, mats[0], x, (RH - 0.26) / 2, RZ + 0.4, 12); p.castShadow = true; } }
  // floor planks
  { const pl = TX.planks(4); const m = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.85, color: 0xd0b8a0 }); pl.map.repeat.set(3, 1.6); const f = new THREE.Mesh(new THREE.BoxGeometry(2 * RX, 0.04, -RZ), m); f.position.set(0, -0.02, RZ / 2); f.receiveShadow = true; G.add(f); }
  // sandbags + parapet on the surface, trees, hills
  { const r = rng(8); for (let i = 0; i < 26; i++) { const sb = makeSandbag(); const row = i < 14 ? 0 : 1; const x = -4.2 + (i % 14) * 0.62 + row * 0.3; sb.position.set(x, SURF + 0.12 + row * 0.24, -0.7 - (i % 2) * 0.05 - row * 0.1); sb.rotation.y = (r() - 0.5) * 0.3; sb.castShadow = sb.receiveShadow = true; G.add(sb); if (row && i > 23) break; }
    const trunkM = sm(0x6a4a30), leafM = sm(0x4a8a34, { roughness: 0.9 }), leafM2 = sm(0x5a9a3a, { roughness: 0.9 });
    for (const [x, z, h] of [[-7.5, -5, 4.5], [6.5, -6.5, 5.2], [-3.5, -11, 5], [9.5, -12, 6], [-11, -9, 5.5], [2.5, -15, 6.5], [-14, -16, 6], [13, -8, 4.8]]) { const tr = new THREE.Group(); cyl(tr, 0.12, 0.18, h * 0.5, trunkM, 0, h * 0.25, 0, 10);
      for (let k = 0; k < 4; k++) sph(tr, h * (0.22 - k * 0.025), k % 2 ? leafM : leafM2, (r() - 0.5) * 0.6, h * (0.55 + k * 0.12), (r() - 0.5) * 0.6); tr.position.set(x, SURF, z); shadowAll(tr); G.add(tr); }
    const hM = new THREE.MeshStandardMaterial({ color: 0x8ab860, roughness: 1 }); for (let i = 0; i < 7; i++) { const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), hM); hl.position.set(-60 + i * 22 + r() * 6, SURF - 4, -60 - r() * 25); hl.scale.set(18 + r() * 12, 8 + r() * 6, 10); G.add(hl); }
    // barbed-wire posts
    const wm = metal(0x5a5048, 0.6); for (let i = 0; i < 6; i++) { const x = -6 + i * 2.4; const p = box(G, 0.07, 0.9, 0.07, sm(0x5a4030), x, SURF + 0.45, -3.4); p.rotation.z = (r() - 0.5) * 0.15; }
    for (const y of [0.35, 0.65]) { const pts = []; for (let i = 0; i <= 60; i++) { const x = -6 + i * 0.2; pts.push(V3(x, SURF + y + Math.sin(i * 1.7) * 0.02, -3.4 + Math.cos(i * 2.3) * 0.03)); } const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.007, 4), wm); G.add(tb); } }
  // ---------- room dressing ----------
  const R = new THREE.Group(); scene.add(R);
  const table = makeTable(); table.position.set(0, 0, -1.5); R.add(table);
  const stoolSpy = makeStool(0.42); stoolSpy.position.copy(SEAT_SPY).add(V3(0, 0, -0.05)); R.add(stoolSpy);
  const stoolA = makeStool(0.42); stoolA.position.copy(SEAT_A).add(V3(-0.05, 0, 0)); stoolA.rotation.y = Math.PI / 2; R.add(stoolA);
  const stoolB = makeStool(0.42); stoolB.position.copy(SEAT_B).add(V3(0.05, 0, 0)); stoolB.rotation.y = Math.PI / 2; R.add(stoolB);
  const chair = makeChair(); chair.position.copy(CHAIR); chair.rotation.y = 0.45; R.add(chair);
  const board = makeBoard(0.58, 0.34); board.position.copy(BD).add(V3(0, 0.002, 0)); R.add(board);
  const boardA = makeBoard(0.34, 0.3); boardA.position.set(-0.82, TOPY + 0.002, -1.48); R.add(boardA);
  const boardB = makeBoard(0.34, 0.3); boardB.position.set(0.82, TOPY + 0.002, -1.48); R.add(boardB);
  const loaf = makeLoaf(); loaf.position.set(0.55, TOPY, -1.2); loaf.rotation.y = -0.2; R.add(loaf);
  const butter = makeButter(); butter.position.set(-0.42, TOPY, -1.22); R.add(butter);
  const mugA = makeMug(); mugA.position.set(-0.95, TOPY, -1.15); R.add(mugA); const mugB = makeMug(); mugB.position.set(0.98, TOPY, -1.78); mugB.rotation.y = 2; R.add(mugB);
  const lantern = makeLantern(); lantern.position.set(0, 1.95, -1.55); R.add(lantern); { const w = cyl(R, 0.006, 0.006, RH - 0.27 - 2.28, sm(0x222222), 0, (RH - 0.27 + 2.28) / 2, -1.55, 6); }
  const stove = makeStove(); stove.position.set(2.75, 0, -2.45); R.add(stove);
  const crates = [[-2.75, -2.75, 0.6, 0.45, 0.5, 'ПОДПИШИСЬ'], [-2.7, -2.75, 0.5, 0.4, 0.45, null, 0.45], [2.85, -1.05, 0.55, 0.45, 0.45, 'ХЛЕБ']];
  for (const [x, z, w, h, d, l, y = 0] of crates) { const c = makeCrate(w, h, d, l); c.position.set(x, y, z); c.rotation.y = l === 'ХЛЕБ' ? -Math.PI / 2 : 0.08; R.add(c); }
  const map = makeMap(); map.position.set(-0.9, 1.6, RZ + 0.3); R.add(map);
  const shelf = new THREE.Group(); box(shelf, 1.0, 0.04, 0.24, woodM(0xb08860), 0, 0, 0); for (let i = 0; i < 4; i++) cyl(shelf, 0.05, 0.05, 0.12, i % 2 ? sm(0x8a9a5a, { metalness: 0.5, roughness: 0.4 }) : sm(0xb0b0a8, { metalness: 0.6, roughness: 0.35 }), -0.35 + i * 0.22, 0.08, 0, 14); shelf.position.set(1.0, 1.45, RZ + 0.42); R.add(shelf);
  const phone = makePhone(); phone.position.set(1.0, 1.47, RZ + 0.42); phone.scale.setScalar(0.8); phone.position.x = 1.38; R.add(phone);
  { const coatHook = new THREE.Group(); const hm = steelHelmet(0x6a6e68); hm.scale.setScalar(0.85); hm.rotation.x = 0.3; coatHook.add(hm); coatHook.position.set(-2.0, 1.6, RZ + 0.62); R.add(coatHook); }
  { const door = new THREE.Group(); box(door, 0.06, 1.85, 0.95, woodM(0x9a7450), 0, 0.93, 0); for (const y of [0.4, 1.4]) box(door, 0.08, 0.1, 0.98, woodM(0x7a5434), 0.0, y, 0); door.position.set(-RX + 0.32, 0, -2.0); R.add(door); }
  shadowAll(R); lantern.userData.glass && lantern.traverse((o) => { if (o.material === lantern.userData.glass) o.castShadow = false; });

  // ---------- bread & butter ----------
  const tS1 = makeSliceTex(), tS2 = makeSliceTex(), tSync = makeSliceTex(), tL = makeSliceTex(), tR = makeSliceTex(), tPile = makeSliceTex(); drawSliceTex(tPile, 'spy', 0);
  const SS = 0.24;
  const s1 = makeSlice(tS1, SS); s1.position.copy(BD).add(V3(-0.13, 0.039, 0.01)); scene.add(s1);
  const s2 = makeSlice(tS2, SS); scene.add(s2);
  const pile = [0, 1].map((i) => { const p = makeSlice(tPile, SS); p.position.set(0.98 - i * 0.02, TOPY + 0.007 + i * 0.045, -1.22 + i * 0.01); p.rotation.y = 0.4 + i * 0.3; scene.add(p); return p; });
  const sA = makeSlice(tSync, SS), sB = makeSlice(tSync, SS), sC = makeSlice(tSync, SS); scene.add(sA, sB, sC);
  // insert set
  const INS = new THREE.Group(); scene.add(INS);
  { const pl = TX.planks(5); const m = new THREE.MeshStandardMaterial({ map: pl.map, roughness: 0.8, color: 0xe0c8a8 }); pl.map.repeat.set(2, 2); const f = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), m); f.rotation.x = -Math.PI / 2; f.position.set(IX, 0, IZ); f.receiveShadow = true; INS.add(f);
    for (const p of [LB, RB]) { const b = makeBoard(0.32, 0.32); b.position.copy(p).add(V3(0, 0.002, 0)); INS.add(b); }
    const lf = makeLoaf(); lf.position.set(IX - 0.35, 0, IZ - 0.75); lf.rotation.y = 0.2; INS.add(lf); const bt = makeButter(); bt.position.set(IX + 0.6, 0, IZ - 0.55); INS.add(bt); const mg = makeMug(); mg.position.set(IX - 0.62, 0, IZ - 0.35); INS.add(mg);
    const r = rng(5); for (let i = 0; i < 30; i++) { const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.004 + r() * 0.006, 0), sm(0xd8a868)); c.position.set(IX + (r() - 0.5) * 1.0, 0.004, IZ + (r() - 0.5) * 0.6); INS.add(c); } shadowAll(INS); f.castShadow = false; }
  const sL = makeSlice(tL, 0.26), sR = makeSlice(tR, 0.26); sL.position.copy(LB).add(V3(0, 0.039, 0.01)); sR.position.copy(RB).add(V3(0, 0.039, 0.01)); scene.add(sL, sR);
  const handProp = makeHandProp(); scene.add(handProp);
  const crosses = new THREE.Group(); scene.add(crosses);

  // ---------- characters ----------
  const GREY = '#878b85', GREY2 = '#6c706a', COLLAR = '#3f4a3c';
  const mkSoldier = (o, hat) => { const s = new Char3D({ smooth: true, coat: GREY, pants: GREY2, shoes: '#1c1a18', sole: '#100f0e', coatLen: 0.2, buttons: '#d0d0c4', cuff: GREY2, skin: '#f0c098', hair: '#5a3a22', ...o }); s.group.scale.setScalar(CS); scene.add(s.group);
    const col = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 10, 24), sm(COLLAR)); col.rotation.x = Math.PI / 2; col.position.y = 0.66; col.scale.set(1, 0.8, 1); s.spine.add(col);
    for (const sx of [-1, 1]) { box(s.spine, 0.07, 0.035, 0.012, sm(0xd8d8c8), sx * 0.085, 0.63, 0.13).rotation.z = sx * 0.3; box(s.spine, 0.11, 0.1, 0.022, sm(GREY), sx * 0.1, 0.44, 0.156, 0.008); box(s.spine, 0.12, 0.035, 0.028, sm(GREY2), sx * 0.1, 0.49, 0.16, 0.008); }
    box(s.hips, 0.5, 0.07, 0.37, sm(0x1e1c1a), 0, 0.08, 0, 0.02); box(s.hips, 0.08, 0.065, 0.03, metal(0xb8b8b0, 0.3), 0, 0.08, 0.185, 0.008);
    for (let i = 0; i < 2; i++) { box(s.arms[i], 0.08, 0.025, 0.12, sm(GREY2), 0, 0.085, 0, 0.008); const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.112, 0.3, 24, 1), sm('#1c1a18', { roughness: 0.45 })); bt.position.y = -0.29; s.knees[i].add(bt); }
    s.hair.visible = false; s.head.children.filter((m) => m.isMesh && m.geometry.type === 'ConeGeometry').forEach((m) => (m.visible = false)); // no spiky hair
    s.hairMesh = makeHair(o.hair || '#5a3a22'); s.head.add(s.hairMesh);
    if (hat === 'cap') { const c = fieldCap(GREY); c.position.set(0, 0.47, -0.01); c.rotation.set(-0.1, 0, 0.04); c.scale.set(0.84, 0.92, 0.84); s.head.add(c); }
    else if (hat === 'helmet') { const h = steelHelmet('#6a6e68'); h.position.set(0, 0.33, -0.02); h.rotation.x = -0.22; s.head.add(h); }
    shadowAll(s.group); s.group.traverse((m) => { if (m === s.faceMesh) m.castShadow = false; });
    const knife = makeKnife(); knife.visible = false; s.hands[0].add(knife); s.knife = knife; return s; };
  const spy = mkSoldier({ hair: '#a8501c', skin: '#f6caa2' }, 'cap');
  const A = mkSoldier({ stubble: true, skin: '#eab488', hair: '#3a2a1a' }, 'helmet');
  const B = mkSoldier({ mustache: '#4a3020', hat: 'peaked', hatColor: GREY, hair: '#6a4a2a' }, null);
  const C = mkSoldier({ mustache: '#1e1a16', skin: '#f2c49b', hair: '#2a2420' }, 'cap');
  { const band = new THREE.Mesh(new THREE.CylinderGeometry(0.322, 0.322, 0.06, 32, 1, true), sm(COLLAR, { side: THREE.DoubleSide })); band.position.y = 0.53; B.head.add(band); const cord = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 6, 30, Math.PI * 0.6), metal(0xd0d0c8, 0.3)); cord.position.set(0, 0.5, 0.08); cord.rotation.set(0.3, 0, Math.PI * 0.2); B.head.add(cord); }
  // C: round glasses
  { const gm = metal(0x222222, 0.4); const gl = new THREE.Group(); for (const sx of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 24), gm); r.position.set(sx * 0.12, 0, 0); gl.add(r); } box(gl, 0.09, 0.012, 0.012, gm, 0, 0.02, 0); gl.position.set(0, 0.31, 0.3); C.head.add(gl); }
  const people = [spy, A, B, C];
  // plasticine look (bumpMap with finger prints + tone map)
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.metalness > 0.5 || o.parent === p.knife || p.knife.children.includes(o)) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; }); }
  const magn = makeMagnifier(); magn.scale.setScalar(1.7); C.hands[0].add(magn); magn.visible = false;
  const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.07, 4, 8), C.M.skin); finger.position.set(0, -0.1, 0.02); C.hands[0].add(finger); finger.visible = false;
  const rope = makeRope(); spy.spine.add(rope); rope.position.set(0, 0.22, -0.07); rope.scale.set(1.55, 1, 1.45); rope.visible = false;

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.28, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new SpyHUD(renderer, W, Hh);
  const tmp = V3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const place = (ch, p, ry, dy = 0) => { ch.group.position.set(p.x, p.y + dy, p.z); ch.group.rotation.set(0, ry, 0); };
  const blink = (t, ph = 0) => ((t + ph) % 3.1) < 0.11;
  const talk = (t) => (Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const SIT = { legR: [1.45, 0.1], legL: [1.45, 0.1], kneeR: 1.45, kneeL: 1.45, hipY: -0.4 };
  const CROSS = { armR: [0.95, -0.35, 0.3], elbowR: 2.1, armL: [0.95, -0.35, 0.3], elbowL: 2.1 };
  const headWorld = (ch) => { ch.group.updateMatrixWorld(true); return ch.head.localToWorld(V3(0, 0.32, 0.2)); };
  // head yaw/pitch towards a world point (clamped)
  const look = (ch, target, p, k = 1) => { ch.group.updateMatrixWorld(true); const hp = ch.spine.localToWorld(V3(0, 1.0, 0)); const d = target.clone().sub(hp); const ry = ch.group.rotation.y;
    const lx = d.x * Math.cos(ry) - d.z * Math.sin(ry), lz = d.x * Math.sin(ry) + d.z * Math.cos(ry); const yaw = clamp(Math.atan2(lx, lz), -1.1, 1.1); const pitch = clamp(Math.atan2(-d.y, Math.hypot(lx, lz)), -0.5, 0.6);
    p.head = [lerp(p.head?.[0] || 0, pitch, k), lerp(p.head?.[1] || 0, yaw, k), p.head?.[2] || 0]; return p; };
  // 2-bone IK: hand group origin of arm i to a world point; pole in spine-local space (elbow direction)
  const _m = new THREE.Matrix4();
  function ik(ch, i, target, pole) { ch.group.updateMatrixWorld(true); const T = ch.spine.worldToLocal(target.clone()); const S = ch.arms[i].position;
    const d = T.sub(S); const L1 = 0.33, L2 = 0.33; const D = clamp(d.length(), 0.08, L1 + L2 - 0.004); const dn = d.normalize();
    const P = pole.clone(); const w = P.sub(dn.clone().multiplyScalar(P.dot(dn))).normalize();
    const a = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)); const u = dn.clone().multiplyScalar(Math.cos(a)).add(w.multiplyScalar(Math.sin(a)));
    const bend = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1));
    const Y = u.clone().negate(), Z = dn.clone().sub(u.clone().multiplyScalar(dn.dot(u))).normalize(), X = V3().crossVectors(Y, Z);
    ch.arms[i].quaternion.setFromRotationMatrix(_m.makeBasis(X, Y, Z)); ch.elbows[i].rotation.set(-bend, 0, 0); }
  const POLE_R = V3(-1, -0.35, -0.6), POLE_L = V3(1, -0.35, -0.6);
  // spread: knife tip at world point `tip`, blade tilted from the body
  function spread(ch, tip, lift = 0) { ch.group.updateMatrixWorld(true); const chest = ch.spine.localToWorld(V3(0, 0.45, 0)); const hz = tip.clone().sub(chest); hz.y = 0; hz.normalize();
    const dir = hz.multiplyScalar(0.55).add(V3(0, -0.85, 0)).normalize(); const tipL = tip.clone().add(V3(0, lift, 0)); const fist = tipL.clone().sub(dir.clone().multiplyScalar(0.255 * CS));
    const handO = fist.clone().add(V3(0, 0.04 * CS, 0)); ik(ch, 0, handO, POLE_R); ch.group.updateMatrixWorld(true);
    const k = ch.knife; k.visible = true; const hq = ch.hands[0].getWorldQuaternion(new THREE.Quaternion()); const wq = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir);
    k.quaternion.copy(hq.invert().multiply(wq)); k.position.copy(ch.hands[0].worldToLocal(fist.clone())); }
  const holdKnifeIdle = (ch) => { const k = ch.knife; k.visible = true; k.position.set(0, -0.045, -0.02); k.rotation.set(Math.PI / 2, 0, 0); };

  // ---------- per-frame character logic ----------
  const S2_BOARD = () => BD.clone().add(V3(0.13, 0.039, 0.01));
  function update(t, ts) {
    for (const p of people) { p.group.visible = true; p.knife.visible = false; p.group.rotation.set(0, 0, 0); }
    magn.visible = false; finger.visible = false; rope.visible = false;
    const late = ts >= 16.4; // after the arrest: spy tied up, comrades seated
    const sP = { ...SIT }, aP = { ...SIT }, bP = { ...SIT }, cP = {}; let sF = { eyes: 'open', mouth: 'flat', brow: null }, aF = { eyes: 'half', mouth: 'flat', brow: 'angry' }, bF = { eyes: 'half', mouth: 'flat', brow: 'angry' }, cF = { eyes: 'half', mouth: 'flat', brow: 'angry' };
    const ikJobs = [], ikJobs2 = []; // run after pose(); ikJobs2 depend on other characters' IK
    const grabK = smooth(seg(ts, T_GRAB, T_GRAB + 0.35));
    // ---- spy ----
    if (!late) {
      place(spy, SEAT_SPY, 0); sP.armR = [0.6, 0.1, 0]; sP.armL = [0.6, 0.15, 0]; sP.elbowR = 1.0; sP.elbowL = 1.0; sP.spine = [0.1, 0, 0];
      sF = { eyes: 'open', mouth: 'smile', brow: null };
      const spreading1 = ts > 1.5 && ts < 4.5, spreading2 = ts > 10.7 && ts < 12.65;
      if (spreading1) ikJobs.push(() => spread(spy, slicePoint(s1, spyPath(P1(ts))), 0.004));
      else if (spreading2) ikJobs.push(() => spread(spy, slicePoint(s2, spyPath(P2(ts))), 0.004));
      else if (ts < T_GRAB) holdKnifeIdle(spy);
      sP.armL = [0.75, 0.05, 0]; sP.elbowL = 0.9;
      if (ts > T_CONF - 0.1 && ts < T_HAND) { // confused: looks around
        const w = Math.sin((ts - 4.5) * 3.2); sP.head = [0.05, w * 0.7, w * 0.08]; sP.spine = [0.05, w * 0.15, 0]; sF = { eyes: 'open', mouth: ts > 5.4 ? 'wavy' : 'o', brow: 'worried' };
        if (ts > 5.35 && ts < 6.4) { const k = smooth(seg(ts, 5.35, 5.6)) * (1 - smooth(seg(ts, 6.1, 6.4))); sP.armR = [0.4, 0.9 * k, 0]; sP.elbowR = 1.0 + 0.8 * k; sP.armL = [0.4, 0.9 * k, 0]; sP.elbowL = 1.0 + 0.8 * k; sP.head = [0, 0, 0.25 * k]; }
      }
      if (ts > T_HAND && ts < 8.4) { // takes the slice from B with the left hand
        look(spy, headWorld(B), sP, 0.8); sF = { eyes: 'open', mouth: 'o', brow: 'up' };
        if (ts > 7.35) ikJobs2.push(() => { const k = smooth(seg(ts, 7.35, 7.7)) * (1 - smooth(seg(ts, 8.05, 8.4))); const p = handOf(B, 1).lerp(S2_BOARD().add(V3(0, 0.12, 0)), seg(ts, 7.85, 8.3)); const rest = spy.hands[1].getWorldPosition(V3()); ik(spy, 1, rest.lerp(p, k), POLE_L); });
      }
      if (ts > 8.4 && ts < 10.7) { look(spy, headWorld(ts < 9.6 ? A : C), sP, 0.7); sF = { eyes: 'open', mouth: 'wavy', brow: 'worried' }; }
      if (ts >= 10.7 && ts < T_GRAB) { sF = { eyes: 'open', mouth: 'smile', brow: null }; sP.head = [0.35, 0, 0]; }
      if (ts >= T_GRAB) { // pinned to the table
        const k = grabK; sP.spine = [lerp(0.1, 0.84, k), 0, 0]; sP.head = [lerp(0, -0.45, k), lerp(0, 0.55, k), lerp(0, 0.25, k)];
        sP.armR = [lerp(0.6, -0.55, k), 0.35, 0]; sP.elbowR = lerp(1.0, 1.4, k); sP.armL = [lerp(0.75, -0.55, k), 0.35, 0]; sP.elbowL = lerp(0.9, 1.4, k);
        const wig = Math.sin(ts * 22) * 0.06 * k; sP.legR = [1.45 + wig, 0.1]; sP.legL = [1.45 - wig, 0.1]; sF = { eyes: ts > 13.6 ? 'squeeze' : 'wide', mouth: 'scream', brow: 'up' };
        if (ts > 13.0 && ts < 13.5) spy.group.position.z += Math.sin(seg(ts, 13.0, 13.5) * Math.PI) * 0.03;
      }
    } else { // tied to the chair
      place(spy, CHAIR.clone().add(V3(0.0, 0, 0.02)), 0.45); Object.assign(sP, { ...SIT, armR: [-0.45, 0.18, 0], elbowR: 0.9, armL: [-0.45, 0.18, 0], elbowL: 0.9, spine: [0.02, 0, 0] }); rope.visible = true;
      sF = { eyes: 'half', mouth: 'frown', brow: 'worried' }; const w = Math.sin(ts * 7) * 0.05; sP.spine = [0.02, w, w * 0.6];
      if (ts > T_END && ts < T_OUT) { const k = Math.sin((ts - T_END) * 2.4); sP.head = [0.05, k * 0.35, 0.22]; sF = { eyes: 'open', mouth: 'wavy', brow: 'worried' }; }
      if (ts > T_OUT) { sF = { eyes: 'half', mouth: 'frown', brow: 'worried' }; sP.head = [0.1, 0.5, 0.1]; }
    }
    // ---- A (left, helmet) ----
    if (!late) {
      if (ts < T_GRAB) { place(A, SEAT_A, Math.PI / 2); Object.assign(aP, { armR: [0.9, -0.1, 0], elbowR: 1.3, armL: [0.9, -0.1, 0], elbowL: 1.3, spine: [0.12, 0, 0] });
        if (ts < T_WIDE - 0.4) aF = { eyes: 'open', mouth: 'flat', brow: null };
        look(A, ts > 2.0 && ts < 6.2 || ts > 10.6 ? s1.position.clone().lerp(headWorld(spy), 0.3) : headWorld(spy), aP);
        if (ts > T_TEST && ts < T_GRAB) { aP.spine = [0.35, 0, 0]; aF = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
        if (ts > 4.6 && ts < 6.3) { aF = { eyes: 'half', mouth: 'flat', brow: 'angry' }; aP.head = [aP.head[0], aP.head[1], 0.15]; }
      } else { // lunge & pin
        const u = seg(ts, T_GRAB, T_GRAB + 0.32); const P0 = SEAT_A, P1 = V3(-1.5, 0, -2.3), P2 = V3(-0.8, 0, -2.3); const pos = u < 0.5 ? P0.clone().lerp(P1, smooth(u * 2)) : P1.clone().lerp(P2, smooth(u * 2 - 1));
        place(A, pos, Math.PI / 2); const st = smooth(seg(ts, T_GRAB, T_GRAB + 0.15)); Object.keys(aP).forEach((k) => delete aP[k]); Object.assign(aP, { hipY: lerp(-0.4, 0, st), legR: [lerp(1.45, 0.2, st), 0.05], legL: [lerp(1.45, -0.1, st), 0.05], kneeR: lerp(1.45, 0.3, st), kneeL: lerp(1.45, 0.1, st), spine: [0.3, 0, 0], head: [0.2, 0, 0] });
        aF = { eyes: 'open', mouth: ts > 13.4 ? talk(ts) : 'scream', brow: 'angry' };
        ikJobs.push(() => { spy.group.updateMatrixWorld(true); ik(A, 1, spy.elbows[0].getWorldPosition(V3()).add(V3(0, 0.05, 0.0)), POLE_L); ik(A, 0, spy.arms[0].getWorldPosition(V3()).add(V3(0, 0.06, 0.05)), POLE_R); });
      }
    } else { place(A, SEAT_A, Math.PI / 2); Object.assign(aP, { spine: [0.15, 0, 0], armL: [0.7, -0.05, 0], elbowL: 1.3 }); aF = { eyes: 'happy', mouth: 'smile', brow: null }; }
    // ---- B (right, cap) ----
    if (!late) {
      if (ts < T_GRAB) { place(B, SEAT_B, -Math.PI / 2); Object.assign(bP, { ...CROSS, spine: [0.1, 0, 0] }); if (ts < T_WIDE - 0.4) bF = { eyes: 'open', mouth: 'flat', brow: null };
        look(B, ts > 2.0 && ts < 6.2 || ts > 10.6 ? s1.position.clone().lerp(headWorld(spy), 0.3) : headWorld(spy), bP);
        if (ts > 6.3 && ts < 8.3) { // hand over another slice
          Object.assign(bP, { armR: [0.5, 0.05, 0], elbowR: 1.1, spine: [0.25, -0.15, 0] }); bF = { eyes: 'half', mouth: 'smile', brow: 'angry' };
          ikJobs.push(() => { const pick = pile[1].position.clone().add(V3(0, 0.05, 0)), give = S2_BOARD().add(V3(0.32, 0.2, 0.0)); const a = smooth(seg(ts, 6.45, 6.75)), b = smooth(seg(ts, 6.85, 7.6)), back = smooth(seg(ts, 7.95, 8.3));
            const rest = B.hands[1].getWorldPosition(V3()); const p = rest.clone().lerp(pick, a).lerp(give, b).lerp(rest, back); ik(B, 1, p, POLE_L); });
        }
        if (ts > T_TEST && ts < T_GRAB) { bP.spine = [0.3, -0.1, 0]; bF = { eyes: ts > 10.0 ? 'half' : 'open', mouth: 'flat', brow: 'angry' }; }
      } else {
        const u = seg(ts, T_GRAB + 0.05, T_GRAB + 0.37); const P0 = SEAT_B, P1 = V3(1.5, 0, -2.3), P2 = V3(0.8, 0, -2.3); const pos = u < 0.5 ? P0.clone().lerp(P1, smooth(u * 2)) : P1.clone().lerp(P2, smooth(u * 2 - 1));
        place(B, pos, -Math.PI / 2); const st = smooth(seg(ts, T_GRAB + 0.05, T_GRAB + 0.2)); Object.keys(bP).forEach((k) => delete bP[k]); Object.assign(bP, { hipY: lerp(-0.4, 0, st), legR: [lerp(1.45, -0.1, st), 0.05], legL: [lerp(1.45, 0.2, st), 0.05], kneeR: lerp(1.45, 0.1, st), kneeL: lerp(1.45, 0.3, st), spine: [0.3, 0, 0], head: [0.2, 0, 0] });
        bF = { eyes: 'open', mouth: 'scream', brow: 'angry' };
        ikJobs.push(() => { spy.group.updateMatrixWorld(true); ik(B, 0, spy.elbows[1].getWorldPosition(V3()).add(V3(0, 0.05, 0.0)), POLE_R); ik(B, 1, spy.arms[1].getWorldPosition(V3()).add(V3(0, 0.06, 0.05)), POLE_L); });
      }
    } else { place(B, SEAT_B, -Math.PI / 2); Object.assign(bP, { spine: [0.15, 0, 0], armL: [0.7, -0.05, 0], elbowL: 1.3 }); bF = { eyes: 'happy', mouth: 'smile', brow: null }; }
    // ---- C (standing behind, glasses) ----
    if (!late) {
      place(C, C_STAND, -0.85); Object.assign(cP, { ...CROSS, spine: [0.15, 0, 0] }); if (ts < T_WIDE - 0.4) cF = { eyes: 'open', mouth: 'flat', brow: null };
      look(C, ts > 2.0 && ts < 6.2 ? s1.position : headWorld(spy), cP);
      if (ts > T_TEST - 0.2 && ts < T_GRAB) { // magnifying glass to the eye, leaning in
        const k = smooth(seg(ts, T_TEST - 0.2, T_TEST + 0.3)); C.group.position.add(V3(-0.12, 0, 0.12).multiplyScalar(k)); cP.spine = [lerp(0.15, 0.5, k), 0, 0]; cP.armL = [0.95, -0.35, 0.3]; cP.elbowL = 2.1; magn.visible = true; cF = { eyes: 'half', mouth: 'flat', brow: 'angry' };
        look(C, ts > 10.6 ? s2.position : s1.position, cP);
        ikJobs.push(() => { C.group.updateMatrixWorld(true); const eye = C.head.localToWorld(V3(0.12, 0.31, 0.45)); ik(C, 0, eye.add(V3(0, -0.12 * CS, 0)), POLE_R); C.group.updateMatrixWorld(true);
          const hq = C.hands[0].getWorldQuaternion(new THREE.Quaternion()); const hw = C.head.getWorldQuaternion(new THREE.Quaternion()); magn.quaternion.copy(hq.invert().multiply(hw)); magn.position.copy(C.hands[0].worldToLocal(C.head.localToWorld(V3(0.12, 0.31, 0.42)))); });
      }
      if (ts >= T_GRAB) { // points & shouts
        const k = smooth(seg(ts, T_GRAB, T_GRAB + 0.2)); cP.armR = [lerp(0.95, 1.25, k), lerp(-0.35, -0.2, k), 0]; cP.elbowR = lerp(2.1, 0.1, k); cP.spine = [0.2, 0, 0]; finger.visible = k > 0.5; cF = { eyes: 'wide', mouth: ts > 14.2 && ts < 15.0 ? 'scream' : talk(ts), brow: 'angry' };
        look(C, headWorld(spy), cP); if (ts > T_SPY - 0.1 && ts < 15.2) { cP.spine = [0.35, 0, 0]; cP.armR = [1.0, -0.2, 0]; }
      }
    } else { place(C, SEAT_SPY, 0); Object.assign(cP, { ...SIT, spine: [0.15, 0, 0], armL: [0.7, 0.05, 0], elbowL: 1.0 }); cF = { eyes: 'happy', mouth: 'smile', brow: null }; }
    // ---- late: synchronous German spreading / eating / cheers ----
    if (late) {
      const sync = ts > T_SYNC - 0.1 && ts < 22.0; const raise = ts > T_OUT - 0.2;
      for (const [ch, sl] of [[A, sA], [B, sB], [C, sC]]) {
        if (sync) ikJobs.push(() => spread(ch, slicePoint(sl, germanTip(PS(ts))), 0.004)); else holdKnifeIdle(ch);
        if (raise) { const k = smooth(seg(ts, T_OUT - 0.2, T_OUT + 0.3)); ikJobs.push(() => { ch.group.updateMatrixWorld(true); const up = ch.spine.localToWorld(V3(0.2, 1.25, 0.35)); const rest = ch.hands[1].getWorldPosition(V3()); ik(ch, 1, rest.lerp(up, k), POLE_L); }); }
      }
      if (ts > 27.0) { for (const [p, f] of [[aP, aF], [bP, bF], [cP, cF]]) { f.mouth = Math.sin(ts * 9) > 0 ? 'grin' : 'smile'; f.eyes = 'happy'; } }
      look(A, ts > 27.5 ? headWorld(spy) : sA.position, aP, 0.8); look(B, ts > 27.5 ? headWorld(spy) : sB.position, bP, 0.8); look(C, ts > 27.5 ? headWorld(spy) : sC.position, cP, 0.8);
    }
    // blinks
    for (const [f, ph] of [[sF, 0.3], [aF, 1.1], [bF, 1.9], [cF, 2.6]]) if (f.eyes === 'open' && blink(t, ph)) f.eyes = 'closed';
    spy.pose(sP); A.pose(aP); B.pose(bP); C.pose(cP); spy.setFace(sF); A.setFace(aF); B.setFace(bF); C.setFace(cF);
    for (const j of ikJobs) j(); for (const j of ikJobs2) j();
  }
  const handOf = (ch, i) => { ch.group.updateMatrixWorld(true); return ch.hands[i].localToWorld(V3(0, -0.05, 0.02)); };

  // ---------- slices ----------
  function slices(ts) {
    const late = ts >= 16.4;
    drawSliceTex(tS1, 'spy', P1(ts)); drawSliceTex(tS2, 'spy', P2(ts)); drawSliceTex(tSync, 'german', PS(ts));
    s1.visible = !late; sA.visible = sB.visible = sC.visible = late; pile[1].visible = ts < 6.5 || late; pile[0].visible = true;
    // s2: pile → B's hand → spy's hand → board → flies off when grabbed
    s2.visible = !late && ts > 6.5; s2.rotation.set(0, 0.0, 0);
    if (s2.visible) {
      if (ts < 7.95) { const p = handOf(B, 1); s2.position.copy(p).add(V3(0, -0.04, 0)); s2.rotation.set(0.0, 0.3, 0.2); }
      else if (ts < 8.4) { const p = handOf(spy, 1); const k = smooth(seg(ts, 7.95, 8.4)); s2.position.copy(p.add(V3(0, -0.04, 0)).lerp(S2_BOARD(), k)); s2.rotation.set(0, lerp(0.3, 0, k), lerp(0.2, 0, k)); }
      else s2.position.copy(S2_BOARD());
      if (ts > T_GRAB + 0.05) { const u = ts - (T_GRAB + 0.05); const p0 = S2_BOARD(); const fly = Math.min(u, 0.95); s2.position.set(p0.x + 0.75 * fly, Math.max(0.02, p0.y + 3.2 * fly - 4.9 * fly * fly), p0.z + 1.2 * fly); s2.rotation.set(fly * 9, fly * 4, fly * 6); if (u > 0.95) s2.rotation.set(Math.PI, 0.6, 0); }
    }
    // late: slices on boards / raised as a toast
    const put = (sl, b) => sl.position.copy(b.position).add(V3(0, 0.037, 0.01));
    put(sA, boardA); put(sB, boardB); sC.position.copy(BD).add(V3(0, 0.039, 0.01));
    if (late && ts > T_OUT - 0.2) for (const [ch, sl] of [[A, sA], [B, sB], [C, sC]]) { const k = smooth(seg(ts, T_OUT - 0.1, T_OUT + 0.3)); const h = handOf(ch, 1).add(V3(0, 0.02, 0)); sl.position.lerp(h, k); sl.rotation.set(lerp(0, -1.2, k), ch.group.rotation.y, 0); }
    else for (const sl of [sA, sB, sC]) sl.rotation.set(0, 0, 0);
    // insert slices
    const lm = ts < 2.5 ? P1(ts) : ts < 13 ? P2(ts) : ts < T_SYNC + 0.5 ? PE1(ts) : 1; drawSliceTex(tL, 'spy', lm); drawSliceTex(tR, 'german', PE2(ts));
    return { lm };
  }

  return {
    render(t) {
      const ts = stateT(t); const [, cp1, ct1, fov] = camAt(t); const ins = cp1[0] > 15;
      update(t, ts); const { lm } = slices(ts);
      // stools topple on the grab
      stoolA.rotation.set(0, Math.PI / 2, 0); stoolA.position.copy(SEAT_A).add(V3(-0.05, 0, 0)); stoolB.rotation.set(0, Math.PI / 2, 0); stoolB.position.copy(SEAT_B).add(V3(0.05, 0, 0));
      if (ts > T_GRAB && ts < 16.4) { const ka = easeIn(seg(ts, T_GRAB + 0.1, T_GRAB + 0.45)), kb = easeIn(seg(ts, T_GRAB + 0.15, T_GRAB + 0.5)); stoolA.rotation.set(ka * 1.45, Math.PI / 2, 0, 'YXZ'); stoolA.position.x -= ka * 0.25; stoolB.rotation.set(-kb * 1.45, Math.PI / 2, 0, 'YXZ'); stoolB.position.x += kb * 0.25; }
      stoolA.position.y = ts > T_GRAB && ts < 16.4 ? Math.sin(easeIn(seg(ts, T_GRAB + 0.1, T_GRAB + 0.45)) * 1.45) * 0.2 : 0; stoolB.position.y = ts > T_GRAB && ts < 16.4 ? Math.sin(easeIn(seg(ts, T_GRAB + 0.15, T_GRAB + 0.5)) * 1.45) * 0.2 : 0;
      butter.position.y = TOPY + (ts > T_GRAB && ts < T_GRAB + 0.6 ? Math.abs(wobble(ts, T_GRAB + 0.1, 6, 8)) * 0.04 : 0);
      // insert hand (spy spiral / German centre-out)
      handProp.visible = ins;
      if (ins) { let tip, sl = sL, lift = 0.003; const L = cp1[0] < IX; let mode = 'spy', u = lm;
        if (!L && ts > T_EXP2 - 0.2) { mode = 'german'; u = PE2(ts); sl = sR; }
        if (t > T_CMP) { handProp.visible = false; }
        else { const q = mode === 'spy' ? spyPath(u) : germanTip(u); tip = slicePoint(sl, q, lift);
          const idle = mode === 'spy' ? (u <= 0 || u >= 1) : (u <= 0 || u >= 1); if (idle) tip.add(V3(0.02, 0.08, 0.12));
          handProp.position.copy(tip); handProp.rotation.set(0, (mode === 'spy' ? -0.25 : 0.25) + Math.sin(ts * 9) * 0.06, 0); } }
      // x / check marks in the comparison (3D crosses not needed — HUD draws them)
      // ---- light ----
      const under = !ins && cp1[1] < SURF;
      frontFill.intensity = ins ? 0.0 : 0.7; spot.intensity = ins ? 0 : 9; lampL.intensity = ins ? 0 : 2.2; stoveL.intensity = ins ? 0 : 3 * (0.85 + 0.15 * Math.sin(t * 13)); insL.intensity = ins ? 1.6 : 0; insL.castShadow = ins; spot.castShadow = !ins; sun.castShadow = !ins;
      hemi.intensity = ins ? 0.45 : 0.55; lantern.userData.glass.emissiveIntensity = 2.2 + Math.sin(t * 11) * 0.15;
      lantern.rotation.z = ts > T_GRAB && ts < 15 ? wobble(ts, T_GRAB + 0.1, 1.3, 1.2) * 0.12 : Math.sin(t * 0.9) * 0.015;
      // ---- grade ----
      grade.uniforms.time.value = t;
      const tense = smooth(seg(ts, T_TEST, T_TEST + 0.5)) * (1 - smooth(seg(ts, 12.6, 12.8))) * (ins ? 0.5 : 1);
      grade.uniforms.tint.value.set(1.03 - tense * 0.06, 1.0 - tense * 0.04, 0.97 + tense * 0.02); grade.uniforms.vignette.value = 0.3 + tense * 0.25 + (t < T_REW ? 0.2 : 0);
      grade.uniforms.sat.value = t < T_REW ? 0.75 : 1.1;
      const fl = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(t - tt) / w) * a;
      grade.uniforms.flash.value = fl(T_GRAB + 0.02, 0.1, 0.45) + fl(T_SPY + 0.02, 0.08, 0.3) + fl(T_REW1, 0.08, 0.35) + fl(0.02, 0.06, 0.5);
      grade.uniforms.vhs.value = t > T_REW - 0.03 && t < T_REW1 + 0.02 ? 1 : 0;
      // ---- camera ----
      const [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = 0.004 * d * (ins ? 0.5 : 1);
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.07 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008 + (t < T_REW ? -0.06 : 0)); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      const shake = (ts > T_GRAB && ts < T_GRAB + 0.6 ? wobble(ts, T_GRAB + 0.05, 9, 6) * 0.05 : 0) + (t > T_SPY && t < T_SPY + 0.4 ? wobble(t, T_SPY, 10, 9) * 0.025 : 0) + (t < T_REW ? wobble(t + 0.3, 0, 7, 2) * 0.01 : 0);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      cam.updateProjectionMatrix();
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3) vel.set(0, 0);
      for (const c of CUTS) { const d = t - c; if (d > -0.07 && d < 0.07) vel.set(0.07 * (1 - Math.abs(d) / 0.07) * (d < 0 ? 1 : 1), 0); }
      if (t > T_REW - 0.02 && t < T_REW1) vel.set(-0.05, 0.0);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      if (QS.get('noshadow')) { sun.castShadow = spot.castShadow = insL.castShadow = false; } if (QS.get('nobloom')) bloom.enabled = false;
      bloom.strength = ins ? 0.1 : 0.28;
      composer.render();
      hud.draw(t, cam, { ts, ins, spy, A, B, C, s1, s2, sL, sR, sA, sB, sC, lm, P1, P2, PE1, PE2, PS, slicePoint, spyPath, germanTip, CEN, BD, headWorld });
    },
  };
}
