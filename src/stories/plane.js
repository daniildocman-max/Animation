// «Тест новых самолётов» — bird-strike test explainer, plasticine engineers, 9:16, 30 fps. Times = voice-over times (audio/plane_voice.mp3).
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
import { makeTree } from './bus_models.js';
import { PlaneHUD } from './plane_hud.js';
import { V3, sm, metal, box, cyl, shadowAll, PL, CAN, fusPoint, fusNormal, wingLE, wingY, splatTex, makePlane, makeChicken, makeBird, makeCannon, aimCannon, makeControl, makeCrate, makeCone, makeWindsock, makeHangar, makeTower } from './plane_models.js';

export const DURATION = 37.0;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0;

// ---------- key times (voice) ----------
const T_F0 = 0.22, T_H0 = 0.92, T_WIDE = 3.3, T_ENGS = 6.12, T_BIRDS = 8.6, T_CRATE = 9.84, T_LIFT = 10.4, T_TOSS = 12.35, T_IN = 12.75, T_GUN = 12.64, T_STR = 13.62,
  T_ENG = 15.32, T_RUN = 16.4, T_F1 = 16.95, T_H1 = 17.4, T_CUT = 18.04, T_OK1 = 20.5, T_THEN = 22.06, T_F2 = 24.85, T_H2 = 25.18, T_F3 = 25.8, T_H3 = 26.1,
  T_SKY = 26.48, T_FLOCK = 28.3, T_H4 = 29.02, T_FIN = 31.32, T_EVERY = 31.9, T_F5 = 34.02, T_H5 = 34.36, T_PASS = 35.0;
const stateT = (t) => (DBT ? DBT : t);
const flight = (t) => t >= T_SKY && t < T_FIN;
const POP2 = 31.75, POP3 = 32.5, POP4 = 33.05;

// ---------- layout ----------
// nose hit point: fuselage top curve (z = 0) at height 3.95
const NHX = (() => { let a = PL.L / 2 - PL.NOSE, b = PL.L / 2; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (fusPoint(m, 0).y > 3.95) a = m; else b = m; } return (a + b) / 2; })();
const NH = fusPoint(NHX, 0), NN = fusNormal(NHX, 0.001);
const WZ = 7.5, WH = V3(wingLE(WZ) - 0.06, wingY(WZ), WZ);
const FH = V3(PL.EX + 0.95 + 0.45, PL.EY, PL.EZ); // spinner tip
const A_NOSE = V3(20.5, 0, 0), A_ENG = V3(20, 0, PL.EZ), B_WING = V3(16, 0, WZ), B_FROM = V3(17, 0, 18);
const P2Z = -34, P3Z = 28, P4Z = 50; const S2 = 1.2, S3 = 0.78, S4 = 0.62; // finale line-up: jumbo, turboprop, bizjet
const NHs = (sc, z) => NH.clone().multiplyScalar(sc).setZ(z);
const ctrlOf = (p, ts = 99) => (ts < T_WIDE ? V3(23.4, 0, 2.55) : p.z > 2 ? V3(17.4, 0, 6.9) : V3(p.x + 1.5, 0, p.z + 1.9));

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

// ---------- shots: chicken from a cannon to a target ----------
// u(p): bullet-time profile (fast-slow-fast) for the hero shots
const bullet = (p) => (p < 0.15 ? p / 0.15 * 0.3 : p < 0.8 ? 0.3 + (p - 0.15) / 0.65 * 0.38 : 0.68 + (p - 0.8) / 0.2 * 0.32);
const bullet2 = (p) => (p < 0.2 ? p / 0.2 * 0.55 : p < 0.85 ? 0.55 + (p - 0.2) / 0.65 * 0.3 : 0.85 + (p - 0.85) / 0.15 * 0.15);
const SHOTS = [
  { can: 'A', t0: T_F0, t1: T_H0, to: NH, slow: true },
  { can: 'A', t0: T_F1, t1: T_H1, to: FH, slow: 2 },
  { can: 'A', t0: T_F2, t1: T_H2, to: NH },
  { can: 'B', t0: T_F3, t1: T_H3, to: WH },
  { can: 'A', t0: T_F5, t1: T_H5, to: NH },
  { can: 'C2', t0: T_F5 + 0.04, t1: T_H5 + 0.04, to: NHs(S2, P2Z) },
  { can: 'C3', t0: T_F5 + 0.08, t1: T_H5 + 0.08, to: NHs(S3, P3Z) },
  { can: 'C4', t0: T_F5 + 0.12, t1: T_H5 + 0.12, to: NHs(S4, P4Z) },
];

// ---------- camera: [t, pos, target, fov, ease] ----------
const CK = [
  [1.4, null, null, 42],
  [2.1, [27.4, 3.0, 5.0], [14, 2.6, 0.6], 42],
  [3.25, [28.4, 3.8, 5.4], [14, 2.6, 0.6], 42],
  [3.6, [27, 7.5, 30], [1.5, 3.4, 0], 42, 'whip'],
  [6.0, [18, 5.0, 27], [0.5, 3.6, 0], 40],
  [6.45, [24, 3.0, 21], [14.5, 2.2, 7.5], 42, 'whip'],
  [8.4, [23, 3.2, 20], [14, 2.4, 7.5], 42],
  [8.75, [22.5, 2.0, 20.5], [12, 5.0, 4], 46],
  [9.8, [22, 2.1, 20], [12, 5.2, 4], 46],
  [10.1, [24.2, 2.3, 11.8], [21.0, 1.55, 5.6], 40, 'whip'],
  [12.3, [23.0, 2.1, 10.4], [20.9, 1.6, 5.4], 40],
  [12.75, [19.6, 3.3, 12.4], [19.6, 1.3, 4.2], 44],
  [15.2, [20.6, 3.1, 11.8], [19.5, 1.3, 4.2], 44],
  [15.55, [10.2, 2.2, 6.3], [1.9, 1.4, 4.2], 40, 'whip'],
  [16.9, [9.0, 2.1, 5.8], [1.9, 1.4, 4.2], 38],
  [17.5, [8.3, 2.0, 5.6], [1.9, 1.4, 4.2], 37],
  [17.95, [8.1, 2.0, 5.55], [1.9, 1.4, 4.2], 37],
  [18.3, [6.4, 2.7, 9.9], [0.6, 1.35, 4.2], 36, 'whip'],
  [21.8, [4.4, 2.2, 9.4], [0.5, 1.35, 4.2], 33],
  [22.35, [36, 11, 24], [13, 2.2, 3.5], 44, 'whip'],
  [24.4, [31, 8, 20], [13, 2.2, 3.5], 44],
  [24.85, [17.5, 5.4, 5.8], [9.8, 3.9, 0.2], 40],
  [25.45, [17.0, 5.3, 5.5], [9.8, 3.9, 0.2], 40],
  [25.75, [4.2, 6.6, 12.0], [-1.4, 3.1, 7.5], 40, 'whip'],
  [26.4, [3.9, 6.5, 11.6], [-1.4, 3.1, 7.5], 40],
  [26.47, [3.88, 6.5, 11.58], [-1.4, 3.1, 7.5], 40],
  // flight
  [26.75, [6, 4.2, 22], [0, 6.6, 0], 40, 'whip'],
  [28.3, [3, 4.4, 21], [0, 6.8, 0], 40],
  [28.6, [21, 5.6, 8.5], [9.0, 7.0, 0.2], 42, 'whip'],
  [29.5, [20, 5.6, 8.0], [9.0, 7.0, 0.2], 42],
  [29.85, [25, 4.0, 24], [3, 5.8, 3.5], 42, 'whip'],
  [31.25, [20, 4.4, 26.5], [2, 5.9, 3.5], 42],
  [31.31, [19.8, 4.4, 26.6], [2, 5.9, 3.5], 42],
  // finale: quick tour of the other manufacturers' models, then a top view of the whole line-up
  [31.65, [44, 6, -18], [6, 4, -34], 44, 'whip'],
  [32.25, [41, 5.5, -15], [6, 4, -33], 42],
  [32.55, [40, 5, 8], [4, 3, 28], 44, 'whip'],
  [32.9, [38, 4.6, 11], [4, 3, 28], 42],
  [33.15, [30, 4, 62], [3, 2.5, 50], 44, 'whip'],
  [33.5, [28, 3.7, 60], [3, 2.5, 50], 42],
  [33.85, [16, 40, 92], [4, 0, 2], 44, 'whip'],
  [34.7, [14, 36, 86], [4, 0, 2], 44],
  [35.4, [27.2, 2.4, 7.8], [22.8, 1.45, 2.6], 40, 'whip'],
  [37.0, [26.6, 2.3, 7.1], [22.8, 1.5, 2.6], 38],
];
const BEATS = [T_H0, T_WIDE, T_ENGS, T_BIRDS, T_LIFT, T_IN, T_STR, T_H1, T_CUT, T_OK1, T_H2, T_H3, T_H4, 29.62, 30.05, 30.45, 30.85, POP2, POP3, POP4, 33.4, T_H5, T_PASS];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xdfeaf6, 70, 420);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.05, 3000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3a86e0) }, hor: { value: new THREE.Color(0xdcebfa) }, sh: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, hor; uniform float sh; varying vec3 vP;
      float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ float h = clamp(vP.y*1.5+0.1,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.65)); vec2 q = vP.xz/(vP.y+0.2)*1.6 + vec2(sh, 0.0); float cl = fbm(q); c = mix(c, vec3(1.0), smoothstep(0.52,0.78,cl)*smoothstep(0.0,0.25,vP.y)*0.75); gl_FragColor = vec4(c,1.0); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), skyMat); scene.add(sky);
  const hemi = new THREE.HemisphereLight(0xe8f2ff, 0xa89a80, 1.0); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45; }
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.6); sun.position.set(-20, 40, 30); sun.target.position.set(0, 0, 0); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 160 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xc8dcff, 0.55); fill.position.set(10, 6, 30); scene.add(fill);

  // ---------- airfield ----------
  const G = new THREE.Group(); scene.add(G);
  { const gr = TX.grass(8); gr.map.wrapS = gr.map.wrapT = THREE.RepeatWrapping; gr.map.repeat.set(160, 160);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ map: gr.map, roughness: 0.95, color: 0xb8d090 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.03; ground.receiveShadow = true; G.add(ground);
    const apT = canvasTex(1024, 1024, (g, w, h) => { const r = rng(12); g.fillStyle = '#b9b6ae'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { const v = 150 + r() * 70; g.fillStyle = `rgba(${v},${v - 2},${v - 8},0.35)`; g.fillRect(r() * w, r() * h, 2, 2); }
      for (let i = 0; i < 30; i++) { const x = r() * w, y = r() * h, rr = 30 + r() * 90; const gg = g.createRadialGradient(x, y, 0, x, y, rr); gg.addColorStop(0, 'rgba(90,85,75,0.12)'); gg.addColorStop(1, 'rgba(90,85,75,0)'); g.fillStyle = gg; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
      g.fillStyle = 'rgba(70,68,62,0.55)'; g.fillRect(0, 0, w, 5); g.fillRect(0, 0, 5, h); });
    apT.repeat.set(26, 21);
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(156, 128), new THREE.MeshStandardMaterial({ map: apT, roughness: 0.9 })); apron.rotation.x = -Math.PI / 2; apron.position.set(0, 0, -2); apron.receiveShadow = true; G.add(apron);
    const yl = new THREE.MeshStandardMaterial({ color: 0xffc21f, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
    const strip = (x0, z0, x1, z1, w = 0.3) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(x1 - x0, z1 - z0), w), yl); m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(z1 - z0, x1 - x0); m.position.set((x0 + x1) / 2, 0.01, (z0 + z1) / 2); m.receiveShadow = true; G.add(m); };
    strip(-60, 0, 70, 0); strip(13, -12, 13, 12, 0.5); for (const z of [P2Z, P3Z, P4Z]) strip(-60, z, 70, z);
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.5), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; m.position.set(12 + i * 2.2, 0.012, 12.5); G.add(m); }
    const hangar = makeHangar(); hangar.position.set(-6, 0, -72); G.add(hangar);
    const tower = makeTower(); tower.position.set(-58, 0, -48); G.add(tower);
    const ws = makeWindsock(); ws.position.set(40, 0, -24); G.add(ws); G.userData.sock = ws.userData.sock;
    const r = rng(4); for (let i = 0; i < 30; i++) { const tr = makeTree(7 + r() * 4, 50 + i); tr.position.set(-150 + i * 10 + r() * 4, 0, -112 - r() * 12); G.add(tr); }
    for (let i = 0; i < 12; i++) { const tr = makeTree(6 + r() * 4, 90 + i); tr.position.set(90 + r() * 20, 0, -90 + i * 14); G.add(tr); }
    const hM = new THREE.MeshStandardMaterial({ color: 0x9ab88a, roughness: 1 }); for (let i = 0; i < 8; i++) { const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), hM); hl.position.set(-320 + i * 95 + r() * 30, -20, -330 - r() * 60); hl.scale.set(70 + r() * 40, 45 + r() * 25, 30); G.add(hl); }
    // fence of concrete barriers + cones + crates
    for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.8, 0.5), sm(0xdedbd2, { roughness: 0.85 })); b.position.set(30 + i * 2.1, 0.4, -9); G.add(b); }
    for (const [x, z] of [[13.2, 13], [24.5, 13], [26.5, 13], [12, -13], [16, -13]]) { const c = makeCone(); c.position.set(x, 0, z); G.add(c); }
  }
  G.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; if (o.geometry.type !== 'PlaneGeometry') o.castShadow = true; } });
  const mergeStatic = (root) => { root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(); const byMat = new Map(); const kill = [];
    root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.userData.keep || !o.visible) return; let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.morphAttributes = {};
      const e = byMat.get(o.material) || { geos: [], cast: false }; e.geos.push(g); e.cast = e.cast || o.castShadow; byMat.set(o.material, e); kill.push(o); });
    for (const o of kill) o.parent.remove(o);
    for (const [mat, e] of byMat) { const m = new THREE.Mesh(mergeGeometries(e.geos), mat); m.castShadow = e.cast; m.receiveShadow = true; root.add(m); } };
  const sockRef = G.userData.sock; sockRef.userData.keep = true; mergeStatic(G);

  // ---------- flight: cloud sea + cloud puffs ----------
  const AIR = new THREE.Group(); scene.add(AIR);
  const seaMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { off: { value: 0 } },
    vertexShader: 'varying vec2 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float off; varying vec2 vW; float n(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); }
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ vec2 i0=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float v=mix(mix(n(i0),n(i0+vec2(1,0)),f.x),mix(n(i0+vec2(0,1)),n(i0+vec2(1,1)),f.x),f.y); s+=v*a; p*=2.0; a*=0.5; } return s; }
      void main(){ vec2 q = (vW + vec2(off, 0.0)) * 0.012; float c = fbm(q); float c2 = fbm(q*2.3+3.0); float d = length(vW)/700.0; vec3 col = mix(vec3(0.72,0.8,0.92), vec3(1.0), smoothstep(0.35,0.75,c*0.7+c2*0.4));
        gl_FragColor = vec4(mix(col, vec3(0.86,0.92,0.98), smoothstep(0.3,1.0,d)), 1.0); }` });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), seaMat); sea.rotation.x = -Math.PI / 2; sea.position.y = -60; AIR.add(sea);
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 10; i++) { const x = w / 2 + (r() - 0.5) * 90, y = h / 2 + (r() - 0.5) * 60, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const clouds = []; { const r = rng(23); for (let i = 0; i < 46; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xf2f6fb, transparent: true, depthWrite: false, opacity: 0.8, fog: false })); const low = i % 2 === 0; const z = low ? -90 + r() * 150 : -140 + r() * 120; s.userData = { x: r() * 240, y: low ? -26 + r() * 8 : -12 + r() * 26, z: low ? z : Math.min(z, -18), sc: 12 + r() * 20 }; AIR.add(s); clouds.push(s); } }

  // ---------- planes ----------
  const plane = makePlane({}); scene.add(plane); const PU = plane.userData;
  const plane2 = makePlane({ type: 'jumbo', name: 'АЭРОКОТ', stripe: '#d8302a', stripe2: '#2a2a2a', letter: 'А', seed: 7, reg: 'RA-1408' }); plane2.position.z = P2Z; plane2.userData.sc = S2; scene.add(plane2);
  const plane3 = makePlane({ type: 'prop', ttail: true, name: 'ПОЛЁТ-М', stripe: '#1f9a4a', stripe2: '#ffd21f', letter: 'П', seed: 9, reg: 'RA-7731' }); plane3.position.z = P3Z; plane3.userData.sc = S3; scene.add(plane3);
  const plane4 = makePlane({ type: 'bizjet', ttail: true, name: 'НЕБОЛЁТ', stripe: '#7a3ad8', stripe2: '#ff9ad0', letter: 'Н', seed: 11, reg: 'RA-0505' }); plane4.position.z = P4Z; plane4.userData.sc = S4; scene.add(plane4);
  const others = [plane2, plane3, plane4]; for (const p of others) { p.userData.bow.visible = false; p.userData.ribbon.visible = false; }
  // splat decals (plane-local)
  const mkSplat = (parent, p, n, size, seed) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: splatTex(seed), transparent: true, depthWrite: false, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -4 }));
    m.position.copy(p).addScaledVector(n, 0.03); m.quaternion.setFromUnitVectors(V3(0, 0, 1), n); m.rotateZ(seed); m.userData.size = size; m.visible = false; parent.add(m); return m; };
  const spNose = mkSplat(plane, NH, NN, 1.5, 1), spWing = mkSplat(plane, WH, V3(1, 0.15, 0).normalize(), 1.0, 2), spBird = mkSplat(plane, fusPoint(NHX + 0.05, 0.35), fusNormal(NHX + 0.05, 0.35), 0.7, 3);
  const spEng = mkSplat(PU.engines[0], V3(0, 1.66, 0.0), V3(0, 1, 0), 0.0, 4);
  // flight: the rest of the flock hits the nose, wings and engine one after another (plane-local points)
  const wingP = (z) => V3(wingLE(z) - 0.06, wingY(z), z), WN = V3(1, 0.15, 0).normalize();
  const FLOCK = [[29.4, fusPoint(NHX - 0.9, 1.0), fusNormal(NHX - 0.9, 1.0)], [29.62, wingP(5.6), WN], [29.85, FH.clone().add(V3(0.1, 0.35, 0.25)), V3(1, 0, 0)], [30.05, wingP(8.6), WN],
    [30.25, fusPoint(7.0, 1.15), fusNormal(7.0, 1.15)], [30.45, wingP(2.4), WN], [30.65, wingP(9.6), WN], [30.85, fusPoint(NHX - 0.4, 0.55), fusNormal(NHX - 0.4, 0.55)]]
    .map(([t, p, n], i) => ({ t, p, n, sp: i === 2 ? null : mkSplat(plane, p, n, 0.55 + (i % 3) * 0.1, 20 + i) }));
  const sp2 = mkSplat(plane2, NH, NN, 1.4, 5), sp3 = mkSplat(plane3, NH, NN, 1.4, 6), sp4 = mkSplat(plane4, NH, NN, 1.4, 8);

  // ---------- cannons, crates, control ----------
  const canA = makeCannon(0x3a6ad8), canB = makeCannon(0xe8642a), canC2 = makeCannon(0xd8302a), canC3 = makeCannon(0x1f9a4a), canC4 = makeCannon(0x7a3ad8);
  for (const c of [canA, canB, canC2, canC3, canC4]) scene.add(c);
  for (const [c, sc, z] of [[canC2, S2, P2Z], [canC3, S3, P3Z], [canC4, S4, P4Z]]) { c.position.set(PL.L / 2 * sc + 10.5, 0, z); aimCannon(c, NHs(sc, z)); }
  const ctrl = makeControl(); scene.add(ctrl);
  const crateK = makeCrate(1.0, 0.7, 0.75, 'КУРЫ'); crateK.position.set(22.2, 0, 6.4); crateK.rotation.y = -0.25; scene.add(crateK);
  const crateS = makeCrate(0.9, 0.6, 0.7, 'ПОДПИШИСЬ', '#9a7a4a'); crateS.position.set(23.35, 0, 5.7); crateS.rotation.y = 0.2; scene.add(crateS);
  const crateS2 = makeCrate(0.8, 0.55, 0.6, null, '#a8804c'); crateS2.position.set(23.3, 0.6, 5.75); crateS2.rotation.y = -0.1; scene.add(crateS2);
  const chickens = SHOTS.map(() => { const c = makeChicken(); c.scale.setScalar(1.15); scene.add(c); return c; });
  const handChick = makeChicken(); handChick.scale.setScalar(1.15); scene.add(handChick);
  // stuck-in-crate chickens (legs up)
  const crateChicks = []; for (let i = 0; i < 3; i++) { const c = makeChicken(); c.scale.setScalar(1.0); c.rotation.set(0, i * 1.3, 0.9 + i * 0.3); c.position.set(-0.25 + i * 0.25, 0.68, (i - 1) * 0.15); crateK.add(c); crateChicks.push(c); }
  // birds (flock)
  const birds = []; for (let i = 0; i < 9; i++) { const b = makeBird(i % 3 === 2 ? 0xd8dde4 : 0xf6f6f6); b.scale.setScalar(1.6); scene.add(b); birds.push(b); }
  const geese = []; for (let i = 0; i < 9; i++) { const b = makeBird(i % 2 ? 0x5a4a3e : 0x4a4038); b.scale.setScalar(1.7); scene.add(b); geese.push(b); }

  // ---------- particles ----------
  const mkPuff = () => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, transparent: true, depthWrite: false })); p.visible = false; scene.add(p); return p; };
  const puffs = []; for (let i = 0; i < 90; i++) puffs.push(mkPuff());
  const chunks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.045, 1), sm(0xf4c0aa, { roughness: 0.45 }), 120); chunks.frustumCulled = false; chunks.castShadow = true; scene.add(chunks);
  const featherGeo = (() => { const s = new THREE.Shape(); s.moveTo(0, -0.12); s.quadraticCurveTo(0.05, 0, 0, 0.12); s.quadraticCurveTo(-0.05, 0, 0, -0.12); return new THREE.ShapeGeometry(s, 6); })();
  const feathers = new THREE.InstancedMesh(featherGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide }), 120); feathers.frustumCulled = false; scene.add(feathers);
  const flashT = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.35, 'rgba(255,220,140,0.7)'); gr.addColorStop(1, 'rgba(255,200,100,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const muzzleF = [0, 1, 2, 3].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.visible = false; scene.add(s); return s; });
  // speed lines (air sucked into the engine / wind in flight)
  const lineGeo = new THREE.BoxGeometry(1, 0.012, 0.012); const lines = new THREE.InstancedMesh(lineGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }), 60); lines.frustumCulled = false; scene.add(lines);

  // ---------- engineers ----------
  const mkEng = (o) => { const e = new Char3D({ smooth: true, coat: '#ff7a1a', pants: '#2a3a4a', shoes: '#3a2a1a', sole: '#1e1610', coatLen: 0, hat: 'helmet', hatColor: '#ffffff', hair: '#3a2a1a', cuff: '#2a3a4a', ...o }); scene.add(e.group); e.group.scale.setScalar(0.95);
    for (let i = 0; i < 2; i++) { const rg = new THREE.Mesh(new THREE.TorusGeometry(0.218, 0.022, 8, 28), metal(0xdfe6ee, 0.2)); rg.rotation.x = Math.PI / 2; rg.scale.set(1, 0.74, 1); rg.position.y = 0.2 + i * 0.2; e.spine.add(rg); } return e; };
  const hero = mkEng({ hatColor: '#ffffff', skin: '#f2c49b' });
  const e2 = mkEng({ hatColor: '#ffd21f', mustache: '#3a2a1a', skin: '#e8b48a', coat: '#ff8f2a' });
  // goggles on hero's helmet
  { const gm = new THREE.MeshPhysicalMaterial({ color: 0x9ad8ff, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.75, clearcoat: 1 }); const gg = new THREE.Group(); for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 10), gm); l.scale.set(1, 0.75, 0.5); l.position.set(s * 0.11, 0, 0); gg.add(l); }
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 6, 30), sm(0x222222)); band.rotation.x = Math.PI / 2; band.position.z = -0.3; gg.add(band); gg.position.set(0, 0.5, 0.31); gg.rotation.x = -0.3; hero.head.add(gg); }
  // clipboard for e2
  const clip = new THREE.Group(); { box(clip, 0.26, 0.34, 0.02, sm(0x9a6a3a), 0, 0, 0); const pT = canvasTex(256, 320, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; g.font = '800 30px Mont'; g.fillText('ТЕСТ', 20, 50); for (let i = 0; i < 5; i++) { g.fillRect(20, 90 + i * 44, 150, 6); g.strokeStyle = '#2aa84a'; g.lineWidth = 8; g.beginPath(); g.moveTo(190, 85 + i * 44); g.lineTo(205, 100 + i * 44); g.lineTo(235, 70 + i * 44); g.stroke(); } });
    const pp = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.28), new THREE.MeshStandardMaterial({ map: pT, roughness: 0.8 })); pp.position.z = 0.012; clip.add(pp); box(clip, 0.1, 0.04, 0.03, metal(0xc0c6cc), 0, 0.16, 0.012); shadowAll(clip); }
  e2.hands[1].add(clip); clip.position.set(0.02, -0.1, 0.12); clip.rotation.set(-0.9, 0, 0);
  const people = [hero, e2];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial || o.material.metalness > 0.5) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const c of [handChick, ...chickens]) c.traverse((o) => { if (o.isMesh && o.material === c.userData.skin) { o.material.bumpMap = clayBump; o.material.bumpScale = 4; } });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.7; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.25, 0.5, 0.9); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new PlaneHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler();

  // ---------- state helpers ----------
  const canPos = (name, ts) => {
    if (name === 'A') { if (ts < T_WIDE) return { p: A_NOSE, T: NH, vis: true }; if (ts < T_CRATE - 0.05) return { vis: false };
      if (ts < T_THEN) return { p: A_ENG, T: FH, vis: true }; const k = smoother(seg(ts, T_THEN + 0.1, 23.7)); return { p: A_ENG.clone().lerp(A_NOSE, k), T: FH.clone().lerp(NH, k), vis: true, roll: k > 0 && k < 1 }; }
    if (name === 'B') { if (ts < T_THEN || flight(ts)) return { vis: false }; const k = smoother(seg(ts, T_THEN + 0.2, 23.9)); return { p: B_FROM.clone().lerp(B_WING, k), T: WH, vis: true, roll: k > 0 && k < 1, k }; }
    if (name[0] === 'C') return { vis: ts > { C2: POP2, C3: POP3, C4: POP4 }[name] && !flight(ts) };
  };
  const cans = { A: canA, B: canB, C2: canC2, C3: canC3, C4: canC4 };
  const muzzleOf = (c) => { c.updateMatrixWorld(true); return c.userData.gun.localToWorld(V3(CAN.MUZ, 0, 0)); };
  const fanAngle = (ts) => { // integral of the fan speed (rad)
    const w = (x) => (x < T_RUN ? 0 : x < T_THEN + 0.5 ? 34 * smooth(seg(x, T_RUN, T_RUN + 0.5)) : x < T_SKY ? 34 * (1 - smooth(seg(x, T_THEN + 0.5, 23.5))) : x < T_FIN ? 30 : 0);
    let a = 0; const x0 = Math.min(ts, T_FIN); for (let x = T_RUN; x < x0; x += 0.01) a += w(x) * 0.01; return a; };
  const place = (ch, x, z, ry, y = 0) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const blink = (t, ph = 0) => ((t + ph) % 3.1) < 0.11;
  const talk = (t) => (Math.sin(t * 19) > -0.1 ? 'open' : 'flat');
  const CHEER = (ts, i = 0) => { const b = Math.abs(Math.sin(ts * 9 + i)); return { armR: [2.7 + b * 0.2, 0.45, 0], armL: [2.7 + b * 0.2, 0.45, 0], elbowR: 0.4, elbowL: 0.4, head: [-0.15, 0, 0], kneeR: b * 0.3, kneeL: b * 0.3, hipY: -b * 0.04 }; };
  const THUMB = { armR: [1.35, 0.35, 0], elbowR: 1.45, armL: [0.2, 0.12, 0], head: [0, 0, 0.1] };
  const CLIP = (ts) => ({ armL: [0.55, 0.15, 0.25], elbowL: 1.25, armR: [0.55 + Math.sin(ts * 8) * 0.05, -0.1, 0.2], elbowR: 1.35, head: [0.3, 0, 0] });

  function people_(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; let q = {}, g = { eyes: 'open', mouth: 'smile', brow: null };
    hero.group.visible = true; e2.group.visible = true; clip.visible = true; handChick.visible = false;
    if (flight(ts)) { hero.group.visible = false; e2.group.visible = false; return; }
    if (ts < T_WIDE) { // hook: slam the button, then celebrate
      const C = ctrlOf(A_NOSE, ts); const rv = ts > 1.25; if (rv) { place(hero, 21.8, 3.0, 1.23); place(e2, 20.7, 2.1, 1.3); } else { place(hero, C.x - 0.5, C.z - 0.35, 0.99); place(e2, C.x + 1.1, C.z - 1.9, 0.3); }
      if (ts < T_F0 + 0.05) { const k = seg(ts, -0.1, T_F0); p = { armR: [lerp(2.7, 1.15, easeIn(k)), 0.15, 0], elbowR: lerp(0.5, 0.15, k), armL: [0.4, 0.3, 0], spine: [lerp(-0.1, 0.35, easeIn(k)), 0.2, 0], head: [0.1, 0.25, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      else if (ts < 1.25) { p = { armR: [1.15, 0.15, 0], elbowR: 0.15, spine: [0.35, 0.2, 0], head: [-0.05, 0.5, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
      else { p = CHEER(ts); f = { eyes: 'happy', mouth: 'grin' }; hero.group.position.y = Math.abs(Math.sin(ts * 9)) * 0.12; }
      q = ts < 1.25 ? { ...CLIP(ts), head: [0.0, -0.4, 0] } : CHEER(ts, 1.3); g = ts < 1.25 ? { eyes: 'wide', mouth: 'o', brow: 'up' } : { eyes: 'happy', mouth: 'grin' }; if (ts > 1.25) { e2.group.position.y = Math.abs(Math.sin(ts * 9 + 1.3)) * 0.12; clip.visible = false; }
    } else if (ts < T_ENGS) { hero.group.visible = false; e2.group.visible = false; }
    else if (ts < T_CRATE) { // walk in, point at the plane, look at the birds
      const u = smooth(seg(ts, T_ENGS, 7.5)); const walking = ts < 7.5;
      place(hero, lerp(24, 15.2, u), lerp(14, 9.0, u), walking ? -2.1 : 0.2); place(e2, lerp(25.5, 16.8, u), lerp(15.5, 10.4, u), walking ? -2.1 : -0.3);
      if (walking) { p = walkPose(ts * 9, 0.5); q = { ...walkPose(ts * 9 + 1.5, 0.45), armL: [0.95, 0.12, 0.2], elbowL: 1.35 }; f = { eyes: 'open', mouth: 'smile' }; g = { eyes: 'open', mouth: talk(ts), brow: 'flat' }; }
      else if (ts < T_BIRDS) { p = { armR: [1.6, 0.35, 0], elbowR: 0.1, head: [0, -0.3, 0], armL: [0.2, 0.1, 0] }; hero.group.rotation.y = -0.4; f = { eyes: 'open', mouth: talk(ts), brow: 'up' }; q = CLIP(ts); g = { eyes: 'open', mouth: 'smile', brow: 'flat' }; }
      else { p = { armR: [2.6, 0.2, 0], elbowR: 0.15, head: [-0.55, -0.2, 0], armL: [0.3, 0.2, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; q = { ...CLIP(ts), head: [-0.5, 0.2, 0] }; g = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
    } else if (ts < T_ENG) { // pick a chicken from the crate, show it, toss it into the cannon
      place(hero, 21.05, 6.15, 0.15); place(e2, 16.0, 8.3, 0.45);
      if (ts < T_LIFT) { const k = smooth(seg(ts, T_CRATE, T_CRATE + 0.35)); p = { spine: [0.5 * k, -0.6 * k, 0.15 * k], armL: [1.1 * k, 0.5 * k, 0], elbowL: 0.3, armR: [0.4, 0.2, 0], head: [0.3 * k, -0.3, 0] }; hero.group.rotation.y = 0.15 - 0.4 * k; f = { eyes: 'half', mouth: 'flat', brow: 'flat' }; }
      else if (ts < T_TOSS) { const k = easeOutBack(seg(ts, T_LIFT, T_LIFT + 0.45), 1.6); p = { armR: [lerp(0.9, 0.25, k), lerp(0.2, 2.35, k), 0], elbowR: 0.25, armL: [0.25, 0.35, 0], elbowL: 1.9, spine: [lerp(0.4, -0.05, k), 0, lerp(0, 0.12, k)], head: [-0.1 * k, -0.35 * k, 0.1 * k] }; f = { eyes: ts > 11.0 ? 'happy' : 'open', mouth: 'grin', brow: 'up' }; handChick.visible = true;
        if (ts > 11.7) { const b = Math.sin((ts - 11.7) * 12) * 0.08; p.armR[1] += b; } }
      else if (ts < 13.2) { const k = seg(ts, T_TOSS, T_TOSS + 0.25); p = { armR: [lerp(0.25, 1.7, k), lerp(2.35, 0.3, k), 0], elbowR: 0.2, armL: [0.25, 0.35, 0], elbowL: 1.9, spine: [0.15 * k, 0, 0], head: [-0.3, -0.5 * k, 0] }; hero.group.rotation.y = 0.15 - 0.9 * smooth(seg(ts, T_TOSS - 0.1, T_TOSS + 0.15)); f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; handChick.visible = ts < T_TOSS + 0.02; }
      else { const k = smooth(seg(ts, 13.0, 13.5)); place(hero, lerp(21.05, 21.4, k), lerp(6.15, 7.5, k), 0.3); if (k > 0 && k < 1) p = walkPose(ts * 9, 0.4); else p = THUMB; f = { eyes: 'open', mouth: 'grin', brow: 'flat' }; if (ts > T_STR) { p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [0.1, -0.6, 0] }; f = { eyes: 'open', mouth: 'o', brow: 'up' }; } }
      q = CLIP(ts); g = { eyes: 'open', mouth: ts > 11.0 && ts < 12.2 ? 'grin' : 'smile', brow: 'flat' };
      if (ts > 10.9 && ts < 12.3) { q = { ...q, head: [0.0, -0.45, 0] }; g = { eyes: 'wide', mouth: 'o', brow: 'up' }; }
    } else if (ts < T_THEN) { // engine test: at the control box
      const C = ctrlOf(A_ENG); place(e2, C.x + 0.5, C.z + 0.45, -0.35); place(hero, C.x - 1.3, C.z + 0.9, 0.25);
      q = { ...CLIP(ts) }; g = { eyes: 'open', mouth: 'flat', brow: 'angry' };
      if (ts > T_F1 - 0.35 && ts < T_F1 + 0.3) { const k = seg(ts, T_F1 - 0.35, T_F1); q = { armR: [lerp(2.6, 1.1, easeIn(k)), 0.1, 0], elbowR: 0.2, armL: [0.95, 0.12, 0.2], elbowL: 1.35, spine: [0.3 * k, 0.2, 0], head: [0.15, 0.3, 0] }; g = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      p = { armR: [0.6, 0.6, 0], elbowR: 1.8, armL: [0.6, 0.6, 0], elbowL: 1.8, head: [0, -0.5, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' };
      if (ts > T_OK1) { p = THUMB; f = { eyes: 'happy', mouth: 'grin' }; q = { ...CLIP(ts), armR: [2.5, 0.3, 0], elbowR: 0.3 }; g = { eyes: 'happy', mouth: 'grin' }; }
    } else { // nose + wing tests and finale
      const C = ctrlOf(A_NOSE); place(e2, C.x + 0.5, C.z + 0.45, -0.35); place(hero, C.x + 1.6, C.z + 1.3, -0.4);
      q = CLIP(ts); g = { eyes: 'open', mouth: 'flat', brow: 'angry' }; p = { armR: [0.6, 0.6, 0], elbowR: 1.8, armL: [0.6, 0.6, 0], elbowL: 1.8, head: [0, -0.4, 0] }; f = { eyes: 'open', mouth: 'smile', brow: 'flat' };
      for (const tf of [T_F2, T_F3, T_F5]) if (ts > tf - 0.35 && ts < tf + 0.3) { const k = seg(ts, tf - 0.35, tf); q = { armR: [lerp(2.6, 1.1, easeIn(k)), 0.1, 0], elbowR: 0.2, armL: [0.95, 0.12, 0.2], elbowL: 1.35, spine: [0.3 * k, 0.2, 0], head: [0.15, 0.3, 0] }; g = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
      if (ts > T_THEN && ts < 24.45) { // e2 waits by the engine spot, hero pushes cannon A along (from the +z side of the trailer), then walks to the control box
        place(e2, 22.6, 9.1, -0.3); q = { ...CLIP(ts), head: [0, -0.5, 0] }; g = { eyes: 'open', mouth: talk(ts), brow: 'up' };
        const A = canPos('A', ts); const P0 = V3(A_NOSE.x + 1.2, 0, A_NOSE.z + 1.35);
        if (ts < 23.8) { place(hero, A.p.x + 1.2, A.p.z + 1.35, Math.PI); p = { ...walkPose(ts * 8, 0.35), armR: [1.45, 0.15, 0], armL: [1.45, 0.15, 0], elbowR: 0.35, elbowL: 0.35, spine: [0.35, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
        else { const u = smooth(seg(ts, 23.8, 24.4)); place(hero, lerp(P0.x, C.x + 1.6, u), lerp(P0.z, C.z + 1.3, u), lerp(0.6, -0.4, u)); p = u < 1 ? walkPose(ts * 9, 0.45) : p; f = { eyes: 'open', mouth: 'grin', brow: 'flat' }; } }
      if (ts > T_H5 + 0.2) { p = CHEER(ts); f = { eyes: 'happy', mouth: 'grin' }; hero.group.position.y = Math.abs(Math.sin(ts * 9)) * 0.1; q = { ...CLIP(ts), armR: [2.6, 0.4, 0], elbowR: 0.3 }; g = { eyes: 'happy', mouth: 'grin' }; }
      if (ts > T_PASS + 0.2) { place(hero, C.x + 1.3, C.z + 1.0, 0.7); p = THUMB; f = { eyes: 'happy', mouth: 'grin', brow: 'up' }; place(e2, C.x - 0.6, C.z + 0.9, 0.75); q = { ...CLIP(ts), armR: [2.6, 0.4, 0], elbowR: 0.3 }; g = { eyes: 'happy', mouth: Math.sin(ts * 3) > 0.4 ? 'open' : 'grin' }; }
    }
    if (f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' }; if (g.eyes === 'open' && blink(t, 1.4)) g = { ...g, eyes: 'closed' };
    hero.pose(p); hero.setFace(f); e2.pose(q); e2.setFace(g);
  }

  // chicken position for shot S at time ts
  const shotState = (S, ts) => { const c = cans[S.can]; const from = muzzleOf(c); const p = seg(ts, S.t0, S.t1); const u = S.slow === 2 ? bullet2(p) : S.slow ? bullet(p) : p; return { pos: from.clone().lerp(S.to, u), from, u }; };

  return {
    render(t) {
      const ts = stateT(t); const fl = flight(ts);
      // ---- environment switch ----
      G.visible = !fl; AIR.visible = fl; sky.position.copy(cam.position);
      skyMat.uniforms.sh.value = fl ? ts * 0.08 : ts * 0.01; scene.fog.near = fl ? 120 : 70; scene.fog.far = fl ? 900 : 420;
      sockRef.rotation.y = Math.sin(t * 0.7) * 0.25; sockRef.rotation.z = Math.sin(t * 2.3) * 0.05;
      // ---- planes ----
      const fy = fl ? 2.2 + Math.sin(ts * 1.3) * 0.15 : 0; plane.position.set(0, fy, 0); plane.rotation.set(fl ? Math.sin(ts * 0.9) * 0.035 : 0, 0, fl ? 0.03 + Math.sin(ts * 0.7) * 0.015 : 0);
      PU.gear.visible = !fl; PU.bow.visible = ts < T_CRATE && !(ts >= T_WIDE && false); PU.ribbon.visible = PU.bow.visible;
      const fa = fanAngle(ts); for (const e of PU.engines) e.userData.fan.rotation.y = fa;
      PU.engines[0].userData.setCut(ts > T_CUT - 0.02 && ts < T_THEN ? 1 : QS.get('cut') ? 1 : 0);
      for (const [pp, t0] of [[plane2, POP2], [plane3, POP3], [plane4, POP4]]) { const k = easeOutBack(seg(ts, t0, t0 + 0.4), 2.2); pp.visible = k > 0.01 && !fl; pp.scale.setScalar(Math.max(0.01, k) * pp.userData.sc); }
      for (const pp of [plane2, plane3, plane4]) { for (const pr of pp.userData.props) pr.rotation.x = ts * 25; for (const e of pp.userData.engines) e.userData.fan.rotation.y = ts * 3; }
      // splats
      const pop = (m, t0, on) => { const k = easeOutBack(seg(ts, t0, t0 + 0.14), 2.5); m.visible = on && k > 0.01; const s = m.userData.size * Math.max(0.01, k); m.scale.set(s, s, s); };
      pop(spNose, ts < T_WIDE ? T_H0 : T_H2, !fl && (ts < T_WIDE ? ts > T_H0 : ts > T_H2)); pop(spWing, T_H3, !fl && ts > T_H3); pop(spBird, T_H4, fl && ts > T_H4); spEng.visible = false;
      pop(sp2, T_H5 + 0.04, !fl && ts > T_H5 + 0.04); pop(sp3, T_H5 + 0.08, !fl && ts > T_H5 + 0.08); pop(sp4, T_H5 + 0.12, !fl && ts > T_H5 + 0.12);
      // ---- cannons ----
      for (const [name, c] of Object.entries(cans)) { const st = canPos(name, ts); c.visible = !!st.vis && !fl; if (!c.visible) continue; if (st.p) { c.position.copy(st.p); aimCannon(c, st.T); } c.userData.setCut(0); }
      canA.userData.setCut(ts > T_IN - 0.15 && ts < T_ENG ? 1 : 0, 1); canA.userData.needle.rotation.z = lerp(2.0, -1.6, smooth(seg(ts, T_STR - 0.3, 15.0))) * (ts > T_IN && ts < T_F1 + 0.1 ? 1 : 0) + (ts > T_IN && ts < T_F1 + 0.1 ? 0 : 2.0);
      { const st = canPos('A', ts); ctrl.visible = !!st.vis && !fl; if (st.p) { ctrl.position.copy(ctrlOf(st.p, ts)); ctrl.rotation.y = ts < T_WIDE ? 0.99 : 0.3; } if (ts > T_THEN && ts < 24.6) { ctrl.position.copy(ctrlOf(A_NOSE)); const k = easeOutBack(seg(ts, 24.45, 24.6), 2); ctrl.visible = k > 0.01 && !fl; ctrl.scale.setScalar(Math.max(0.01, k)); } else ctrl.scale.setScalar(1); const press = [T_F0, T_F1, T_F2, T_F3, T_F5].some((x) => ts > x - 0.04 && ts < x + 0.25); ctrl.userData.button.scale.y = press ? 0.4 : 1; }
      crateK.visible = crateS.visible = crateS2.visible = !fl && ts > T_CRATE - 0.05 && ts < T_FIN || (!fl && ts > T_FIN);
      // ---- chickens ----
      SHOTS.forEach((S, i) => { const ch = chickens[i]; const c = cans[S.can]; ch.visible = false; if (!c.visible) return;
        if (ts >= S.t0 && ts < S.t1) { const { pos, from } = shotState(S, ts); ch.visible = true; ch.position.copy(pos); const d = S.to.clone().sub(from).normalize(); qq.setFromUnitVectors(V3(1, 0, 0), d); ch.quaternion.copy(qq); ch.rotateX((ts - S.t0) * 9); ch.rotateZ(Math.sin((ts - S.t0) * 7) * 0.5); }
        else if (ts < S.t0 && ts > S.t0 - (i === 1 ? S.t0 - T_IN : 0.6) && !(i === 0 && ts > 99)) { // waiting inside the barrel
          c.updateMatrixWorld(true); ch.visible = i === 1 ? ts > T_IN : true; const x = i === 1 ? 1.1 : CAN.MUZ - 0.35; ch.position.copy(c.userData.gun.localToWorld(V3(x, 0, 0))); ch.quaternion.copy(c.userData.gun.getWorldQuaternion(qq)); } });
      if (ts < T_F0) { const c = chickens[0]; c.visible = true; canA.updateMatrixWorld(true); c.position.copy(canA.userData.gun.localToWorld(V3(CAN.MUZ - 0.3, 0, 0))); c.quaternion.copy(canA.userData.gun.getWorldQuaternion(qq)); c.rotateX(Math.PI); }
      // ---- people ----
      people_(t, ts);
      // chicken in the hero's hands / tossed into the hatch
      if (ts > T_LIFT && ts < T_IN && !fl) { hero.group.updateMatrixWorld(true); hero.hands[0].getWorldPosition(tmp); const hp = tmp.clone().add(V3(0, 0.36, 0));
        handChick.visible = true; handChick.rotation.set(0, 0.3, -Math.PI * 0.5);
        if (ts > T_TOSS) { canA.updateMatrixWorld(true); const hatch = canA.userData.gun.localToWorld(V3(1.1, 0.0, 0)); const u = seg(ts, T_TOSS, T_IN); handChick.position.copy(hp.lerp(hatch, easeIn(u) * 0.3 + u * 0.7)); handChick.position.y += Math.sin(u * Math.PI) * 1.1; handChick.rotation.set(u * 6, 0.3, -Math.PI * 0.5 + u * 4); }
        else { handChick.position.copy(hp); if (ts < T_LIFT + 0.2) handChick.position.y -= (1 - seg(ts, T_LIFT, T_LIFT + 0.2)) * 0.3; } }
      // ---- birds ----
      birds.forEach((b, i) => { b.visible = false;
        if (!fl && ts > T_BIRDS - 0.4 && ts < T_CRATE) { const u = seg(ts, T_BIRDS - 0.4, T_CRATE); b.visible = true; b.position.set(lerp(-14, 30, u) + (i % 3) * 1.6 - i * 0.6, 8.5 + Math.sin(i * 2.1) * 1.2 + Math.sin(ts * 3 + i) * 0.15, 3 + (i % 4) * 1.4); b.rotation.set(0, 0, 0); b.userData.flap(ts * 14 + i); }
      });
      for (const F of FLOCK) if (F.sp) pop(F.sp, F.t, fl && ts > F.t);
      geese.forEach((b, i) => { b.visible = false;
        if (i > 0) { const F = FLOCK[i - 1]; if (!fl || !F) return; const dur = 0.7, u = (ts - (F.t - dur)) / dur; if (u < -0.4 || u >= 1) return;
          plane.updateMatrixWorld(true); const end = plane.localToWorld(F.p.clone()); const start = end.clone().add(V3(14, 0.8 * ((i % 3) - 1) + 0.6, (i % 2 ? 1.6 : -0.6))); b.visible = true; b.position.copy(start).lerp(end, Math.max(0, u)); b.position.y += Math.sin(ts * 9 + i) * 0.08;
          b.rotation.set(0, Math.PI, 0); b.userData.flap(ts * 16 + i * 1.7); if (u > 0.8) b.rotation.z = (u - 0.8) * 3; return; }
        if (fl && ts > T_FLOCK - 0.3) { const ph = ts - T_FLOCK; const hit = i === 0; const start = V3(26 + i * 1.3, 6.6 + (i % 3 - 1) * 1.1 + (hit ? 0 : 0.9), 9.5 + (hit ? 0 : (i % 2 ? 1 : -1) * (1.2 + i * 0.5)));
          const end = hit ? NH.clone().add(V3(0.1, fy + 0.05, 0)) : start.clone().add(V3(-28, 0, -14 + (i % 2 ? 6 : -2))); const dur = hit ? T_H4 - T_FLOCK : 1.9; const u = ph / dur;
          if (u < 1 && ph > -0.3) { b.visible = true; b.position.copy(start).lerp(end, Math.max(0, u)); b.rotation.set(0, Math.PI, 0); b.userData.flap(ts * 16 + i); if (hit && u > 0.75) b.rotation.z = (u - 0.75) * 2; } } });
      // ---- particles ----
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        let nc = 0, nf = 0; const chunk = (p, r, s) => { if (nc >= 120) return; m4.compose(p, qq.setFromEuler(eu.set(r, r * 1.3, r * 0.7)), V3(s, s, s)); chunks.setMatrixAt(nc++, m4); };
        const feath = (p, r, s) => { if (nf >= 120) return; m4.compose(p, qq.setFromEuler(eu.set(r, r * 1.7, r * 0.4)), V3(s, s, s)); feathers.setMatrixAt(nf++, m4); };
        const splatFX = (P, N, t0, pow = 1, feath_ = 0) => { if (ts < t0 || ts > t0 + 1.6) return; const u = ts - t0; const T1 = V3(0, 1, 0).cross(N).normalize(), T2 = N.clone().cross(T1);
          for (let i = 0; i < 22 * pow; i++) { const a = i * 2.39, sp = 2.5 + hash(i) * 3.5; const v = N.clone().multiplyScalar(1.2 + hash(i + 3) * 1.5).addScaledVector(T1, Math.cos(a) * sp).addScaledVector(T2, Math.sin(a) * sp * 0.8);
            const p = P.clone().addScaledVector(v, u); p.y -= 4.9 * u * u; if (p.y < 0.05) p.y = 0.05; if (u < 1.2) chunk(p, i + u * 9, (0.6 + hash(i * 7) * 0.8) * (1 - seg(u, 0.9, 1.2))); }
          for (let i = 0; i < 10 * pow; i++) { const a = i * 1.7; const p = P.clone().addScaledVector(N, 0.3 + u * (0.8 + hash(i) * 0.8)).addScaledVector(T1, Math.cos(a) * u * 1.2).addScaledVector(T2, Math.sin(a) * u * 1.0); put(p, (0.5 + u * 1.6) * (0.7 + hash(i * 3) * 0.6), 0xfff4ec, 0.9 * (1 - seg(u, 0.1, 1.2))); }
          for (let i = 0; i < feath_; i++) { const a = i * 2.1; const fall = Math.max(0, u - 0.2); const p = P.clone().addScaledVector(N, 0.4 + Math.min(u, 0.5) * 2.5).addScaledVector(T1, Math.cos(a) * (1 + hash(i)) * Math.min(u, 0.6) * 3).addScaledVector(T2, Math.sin(a) * Math.min(u, 0.6) * 2.4); p.y -= fall * 0.6; p.x += Math.sin(u * 5 + i) * 0.2; feath(p, i + u * 3, 1.2 + hash(i) * 0.8); } };
        if (!fl) { splatFX(NH, NN, T_H0, 1.2, 25); splatFX(NH, NN, T_H2, 1, 12); splatFX(WH, V3(1, 0.2, 0).normalize(), T_H3, 1, 10); for (const [sc, z, d] of [[1, 0, 0], [S2, P2Z, 0.04], [S3, P3Z, 0.08], [S4, P4Z, 0.12]]) splatFX(NHs(sc, z), NN, T_H5 + d, 0.7, 6); }
        else { splatFX(NH.clone().add(V3(0, fy, 0)), NN, T_H4, 1.0, 40); plane.updateMatrixWorld(true); FLOCK.forEach((F) => splatFX(plane.localToWorld(F.p.clone()), F.n, F.t, 0.45, 14)); }
        // engine: chicken shredded → burst out the back + mist at the inlet
        if (!fl && ts > T_H1 && ts < T_H1 + 1.8) { const u = ts - T_H1; const back = V3(PL.EX - 2.0, PL.EY, PL.EZ);
          for (let i = 0; i < 34; i++) { const a = i * 2.39; const v = V3(-7 - hash(i) * 6, Math.sin(a) * 1.6 + 0.8, Math.cos(a) * 1.6); const p = back.clone().addScaledVector(v, u); p.y -= 4.9 * u * u; if (p.y < 0.05) p.y = 0.05; if (u < 1.3) chunk(p, i + u * 11, 0.45 + hash(i) * 0.6); }
          for (let i = 0; i < 14; i++) { const p = back.clone().add(V3(-u * (3 + hash(i) * 5), Math.sin(i) * u * 0.6, Math.cos(i * 1.3) * u * 0.6)); put(p, 0.6 + u * 2.2, 0xffffff, 0.85 * (1 - seg(u, 0.2, 1.6))); }
          for (let i = 0; i < 6; i++) { const p = FH.clone().add(V3(0.2 + u * 0.6, Math.sin(i * 2) * 0.4, Math.cos(i * 2) * 0.4)); put(p, 0.4 + u * 0.8, 0xfff0e8, 0.7 * (1 - seg(u, 0, 0.6))); }
          for (let i = 0; i < 30; i++) { const a = i * 2.1; const p = back.clone().add(V3(-u * (5 + hash(i) * 6), Math.sin(a) * u * 1.4 + Math.max(0, u - 0.3) * -0.8, Math.cos(a) * u * 1.4)); if (p.y > 0.05) feath(p, i + u * 4, 1.3); } }
        // muzzle smoke
        SHOTS.forEach((S, i) => { const c = cans[S.can]; if (!c.visible || ts < S.t0 || ts > S.t0 + 1.2) return; const u = ts - S.t0; const mz = muzzleOf(c); const d = S.to.clone().sub(mz).normalize();
          for (let k = 0; k < 7; k++) { const a = k * 0.9; put(mz.clone().addScaledVector(d, 0.3 + u * (1.2 + hash(k) * 1.2)).add(V3(0, Math.sin(a) * u * 0.6 + u * 0.3, Math.cos(a) * u * 0.6)), 0.5 + u * 1.8, 0xf4f4f4, 0.85 * (1 - seg(u, 0.1, 1.2))); } });
        // dust from the trailers rolling in
        for (const [name, c] of [['A', canA], ['B', canB]]) { const st = canPos(name, ts); if (st.roll) for (let k = 0; k < 3; k++) { const u = (ts * 2 + k / 3) % 1; put(c.position.clone().add(V3(-1 + Math.sin(k) * 1.5, 0.2 + u * 0.4, 0.8)), 0.5 + u * 0.8, 0xd8d2c4, 0.5 * (1 - u)); } }
        // cannon hatch puff when the chicken drops in
        if (ts > T_IN && ts < T_IN + 0.5) { canA.updateMatrixWorld(true); const h = canA.userData.gun.localToWorld(V3(0.1, 0.3, 0)); const u = seg(ts, T_IN, T_IN + 0.5); for (let k = 0; k < 5; k++) put(h.clone().add(V3(Math.cos(k * 1.3) * u * 0.5, u * 0.4, Math.sin(k * 1.3) * u * 0.5)), 0.25 + u * 0.5, 0xffffff, 0.8 * (1 - u)); }
        // flight: wing-tip vapour + cloud wisps past the plane
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false;
        chunks.count = nc; chunks.instanceMatrix.needsUpdate = true; chunks.visible = nc > 0; feathers.count = nf; feathers.instanceMatrix.needsUpdate = true; feathers.visible = nf > 0; }
      // muzzle flashes
      muzzleF.forEach((s) => (s.visible = false)); { let k = 0; SHOTS.forEach((S) => { const c = cans[S.can]; if (!c.visible || ts < S.t0 || ts > S.t0 + 0.12 || k >= 4) return; const s = muzzleF[k++]; s.visible = true; s.position.copy(muzzleOf(c)); s.scale.setScalar(2.2 * (1 - seg(ts, S.t0, S.t0 + 0.12)) + 0.6); }); }
      // speed lines: air into the running engine; wind in flight
      { let n = 0; const L = (p, len, rotY = 0) => { if (n >= 60) return; m4.compose(p, qq.setFromEuler(eu.set(0, rotY, 0)), V3(len, 1, 1)); lines.setMatrixAt(n++, m4); };
        if (!fl && ts > T_RUN + 0.3 && ts < T_CUT) for (let i = 0; i < 16; i++) { const u = (ts * 2.2 + hash(i)) % 1; const a = i * 2.39, r = 0.9 * (1 - u) + 0.15; L(V3(PL.EX + 1.9 + (1 - u) * 3.5, PL.EY + Math.sin(a) * r, PL.EZ + Math.cos(a) * r), 0.5 + u * 0.3); }
        if (fl) for (let i = 0; i < 40; i++) { const u = (ts * 1.6 + hash(i)) % 1; L(V3(30 - u * 60, fy + 1 + (hash(i * 3) - 0.5) * 10, (hash(i * 7) - 0.5) * 24), 3.5); }
        lines.count = n; lines.instanceMatrix.needsUpdate = true; lines.visible = n > 0; }
      // clouds in flight
      if (fl) { for (const c of clouds) { const U = c.userData; const x = ((U.x - ts * 45) % 240 + 240) % 240 - 120; c.position.set(x, U.y, U.z); c.scale.setScalar(U.sc); } seaMat.uniforms.off.value = ts * 45; }
      // ---- lights follow ----
      sun.target.position.set(fl ? 0 : 8, 0, ts > T_FIN ? 8 : 0); sun.position.set(-20 + sun.target.position.x, 40, 30 + sun.target.position.z); { const e = ts > T_FIN ? 72 : 45; const sc = sun.shadow.camera; if (sc.right !== e) { Object.assign(sc, { left: -e, right: e, top: e, bottom: -e }); sc.updateProjectionMatrix(); } }
      // ---- grade ----
      grade.uniforms.time.value = t;
      grade.uniforms.tint.value.set(1.0 + (fl ? -0.02 : 0.01), 1.0, fl ? 1.04 : 0.99); grade.uniforms.sat.value = 1.12;
      const flsh = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(ts - tt) / w) * a;
      grade.uniforms.flash.value = flsh(T_H0 + 0.02, 0.1, 0.5) + flsh(T_H1 + 0.02, 0.1, 0.45) + flsh(T_CUT, 0.08, 0.35) + flsh(T_H2 + 0.02, 0.08, 0.3) + flsh(T_H3 + 0.02, 0.08, 0.3) + flsh(T_H4 + 0.02, 0.08, 0.35) + flsh(T_H5 + 0.06, 0.1, 0.35) + flsh(T_SKY, 0.08, 0.25) + flsh(T_FIN, 0.08, 0.25);
      // ---- camera ----
      const [, cp1, ct1, fov] = camAt(t), [, cp0, ct0, fov0] = camAt(t - 1 / 30);
      cam.position.set(...cp1); cam.lookAt(...ct1); cam.fov = fov;
      if (!DBG) { const d = Math.hypot(cp1[0] - ct1[0], cp1[1] - ct1[1], cp1[2] - ct1[2]); const amp = 0.004 * d * (fl ? 2 : 1);
        cam.position.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * amp; cam.position.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * amp;
        let pk = 0; for (const b of BEATS) if (t >= b && t < b + 0.8) pk = Math.max(pk, Math.exp(-(t - b) * 6) * (1 - Math.exp(-(t - b) * 40))); cam.fov = fov * (1 - 0.11 * pk);
        cam.rotateZ(Math.sin(t * 0.9) * 0.01 + Math.sin(t * 0.37 + 1) * 0.008 + (fl ? Math.sin(t * 0.8) * 0.02 : 0)); }
      if (DBG) { cam.position.set(DBG[0], DBG[1], DBG[2]); cam.lookAt(DBG[3], DBG[4], DBG[5]); cam.fov = DBG[6] || 40; }
      cam.updateProjectionMatrix(); sky.position.copy(cam.position);
      camPrev.position.set(...cp0); camPrev.lookAt(...ct0); camPrev.fov = fov0; camPrev.aspect = cam.aspect; camPrev.updateProjectionMatrix(); cam.updateMatrixWorld(); camPrev.updateMatrixWorld();
      const fp = V3(...ct1), a = fp.clone().project(cam), b = fp.clone().project(camPrev);
      const sh = (t0, k, f = 9, d = 7) => (ts > t0 && ts < t0 + 0.6 ? wobble(ts, t0, f, d) * k : 0);
      const shake = sh(T_F0, 0.05) + sh(T_H0, 0.09) + sh(T_F1, 0.03) + sh(T_H1, 0.06) + sh(T_H2, 0.05) + sh(T_H3, 0.05) + sh(T_H4, 0.06) + sh(T_H5, 0.07);
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 6) vel.set(0, 0); if (t > T_F0 && t < 0.88) vel.multiplyScalar(0.25);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      if (QS.get('noshadow')) sun.castShadow = false; if (QS.get('nobloom')) bloom.enabled = false;
      composer.render();
      hud.draw(t, cam, { ts, hero, e2, plane, NH: NH.clone().add(V3(0, fy, 0)), WH, FH, canA, canB, chickens, handChick, fl, birds, geese, plane2, plane3, plane4 });
    },
  };

  // camera path
  function camAt(t) {
    const S = SHOTS[0];
    const chase = (tt) => { const st = shotState(S, Math.min(Math.max(tt, S.t0), 0.86)); const c = st.pos; return [tt, [c.x + 2.2, c.y + 0.5, c.z + 0.5], [c.x - 6, c.y - 0.2, c.z + 0.15], 46]; };
    if (t < T_F0) { const k = smooth(seg(t, 0, T_F0)); return [t, [lerp(27.8, 27.5, k), 2.4, lerp(5.4, 5.2, k)], [16.5, 2.3, -0.3], 42]; }
    if (t < T_F0 + 0.1) { const a = [27.5, 2.4, 5.2], b = chase(T_F0 + 0.1); const k = smooth(seg(t, T_F0, T_F0 + 0.1)); return [t, a.map((v, j) => lerp(v, b[1][j], k)), [lerp(16.5, b[2][0], k), lerp(2.3, b[2][1], k), lerp(-0.3, b[2][2], k)], lerp(42, 46, k)]; }
    if (t < 1.4) return chase(t);
    const keys = CK.map((k, i) => (i === 0 ? [k[0], chase(0.86)[1], chase(0.86)[2], 44] : k));
    if (t >= T_SKY - 0.001 && t < 26.75) { /* whip into the sky: no interpolation through the ground */ const b = keys.find((k) => k[0] === 26.75); const u = seg(t, T_SKY, 26.75); return [t, b[1].map((v, j) => v + (j === 1 ? (1 - easeOut(u)) * -3 : 0)), b[2], b[3]]; }
    if (t >= T_FIN && t < 31.65) { const b = keys.find((k) => k[0] === 31.65); const u = seg(t, T_FIN, 31.65); return [t, b[1].map((v, j) => v + (j === 1 ? (1 - easeOut(u)) * 10 : 0)), b[2], b[3]]; }
    for (let i = 0; i < keys.length - 1; i++) { const a = keys[i], b = keys[i + 1];
      if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
        return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
    return keys[keys.length - 1];
  }
}
