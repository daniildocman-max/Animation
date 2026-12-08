// «Убежище в школе» — cutaway story, plasticine characters, 9:16, 30 fps. Times = voice-over times (audio/school_voice.mp3).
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
import { SchoolHUD } from './school_hud.js';
import * as SM from './school_models.js';
const { V3, sm, metal, box, cyl, shadowAll } = SM;

export const DURATION = 41.5;
const QS = new URLSearchParams(location.search);
const DBG = QS.get('cam')?.split(',').map(Number);
const DBT = +QS.get('st') || 0; // debug: override story-state time

// ---------- layout (section plane z = 0, classroom floor y = 0) ----------
const KS = 0.62, TSC = 0.86; // kid / adult scale
const BZ = -5.0, CEIL = 3.0, SLAB = -0.3, BX = 13.25; // back wall, ceiling, floor slab bottom, building half-width
const PFL = -3.0; // secret room floor
const H = {
  SH: { x: [0.72, 1.32], y: [-0.6, 0], z: [-1.05, -0.45] }, // hatch shaft under the desk (closed in front by a plug)
  P: { x: [-0.5, 2.6], y: [PFL, -0.6], zd: 2.4 },
  T: { x: [2.6, 7.1], y: [PFL, -2.0], zd: 1.2 },
  U: { x: [7.1, 7.7], y: [PFL, 0], zd: 1.2 },
};
const DESK = { x: 1.02, z: -0.75 }; const CHX = DESK.x + 0.45; // hero desk / chair
const LADX = 1.02, LADZ = -0.75;
const PCX = [8.2, 9.0, 9.8], PCZ = -2.05; // informatics PCs to steal
const GCH = [0.6, 1.55, 2.25], GCZ = -1.4; // gaming chairs

// ---------- key times (voice) ----------
const T_TEASE = 0.92, T_BORED = 1.36, T_IDEA = 2.02, T_DIG = 2.3, T_HOLE = 2.58, T_HIDE = 3.62, T_STEP = [4.88, 5.3, 5.72, 6.1, 6.48], T_CRUMB = 5.72, T_DOOM = 7.02, T_FALL = 8.3,
  T_FIX = 8.94, T_WALL = 9.82, T_ROOF = 10.3, T_BEAM = 11.1, T_NOW = 11.58, T_YAMA = 12.52, T_ROOM = 13.66, T_NOTICE = 14.72, T_SEE = 15.46, T_EMPTY = 16.46,
  T_BIO = 17.42, T_STEAL = 19.68, T_DRESS = 20.14, T_SELF = 21.58, T_SKIP = 22.22, T_WARN = 24.02, T_BORE2 = 25.96, T_TUN = 28.32, T_INFO = 29.7, T_SNEAK = 30.3, T_DRAG = 31.04,
  T_PCS = 32.32, T_CALL = 33.08, T_FR = 33.6, T_GAME = 34.66, T_GROOM = 36.26, T_FIN = 37.26, T_USE = 38.98;
const stateT = (t) => (DBT ? DBT : t < T_TEASE ? 40.0 : t);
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
const SPLIT = [[1.05, -0.25, 7.4], [1.05, -0.55, -1.2], 45];
const PIT = [[1.05, -1.7, 4.7], [1.05, -1.85, -1.2], 48];
const CK = [
  [0.0, [1.15, -0.3, 7.3], [1.05, -0.8, -1.2], 46],
  [0.8, [1.1, -0.45, 6.5], [1.05, -0.85, -1.2], 45],
  [1.02, [0.05, 1.22, 0.75], [1.4, 0.82, -0.75], 42, 'whip'],
  [2.0, [-0.15, 1.3, 1.1], [1.35, 0.78, -0.75], 43],
  [2.3, [-0.2, 1.2, 1.5], [1.1, 0.5, -0.75], 44],
  [2.75, [1.0, -0.55, 5.8], [1.05, -1.0, -1.0], 46, 'whip'],
  [4.3, [1.0, -0.4, 6.4], [1.05, -1.2, -1.1], 45],
  [4.75, [-0.6, -0.15, 7.6], [-0.6, -0.5, -1.2], 45],
  [6.6, [1.05, -0.25, 7.4], [1.05, -0.55, -1.2], 45],
  [8.85, [1.05, -0.6, 6.6], [1.05, -0.9, -1.2], 44],
  [9.2, ...PIT, 'whip'],
  [11.5, [1.05, -1.75, 4.4], [1.05, -1.9, -1.2], 48],
  [12.9, [1.05, -1.75, 5.1], [1.05, -1.85, -1.2], 49],
  [14.65, [1.0, -1.8, 4.3], [1.0, -1.95, -1.2], 47],
  [15.0, [2.4, 1.35, 2.6], [-1.9, 0.85, -1.8], 44, 'whip'],
  [16.3, [2.3, 1.3, 2.4], [-1.7, 0.8, -1.8], 44],
  [16.9, [2.45, 1.05, 1.25], [1.1, 0.55, -0.9], 42],
  [17.35, [2.4, 1.0, 1.15], [1.1, 0.55, -0.9], 42],
  [17.7, [-7.4, 1.25, 4.1], [-7.4, 0.8, -2.2], 46, 'whip'],
  [20.0, [-7.6, 1.2, 3.8], [-7.3, 0.85, -2.2], 46],
  [20.4, [-0.3, 1.15, 2.5], [1.5, 0.6, -0.5], 44, 'whip'],
  [22.0, [-0.45, 1.15, 2.7], [1.5, 0.6, -0.5], 44],
  [22.45, [0.9, -0.3, 7.6], [1.0, -0.6, -1.2], 45, 'whip'],
  [23.95, [0.95, -0.35, 7.3], [1.0, -0.65, -1.2], 45],
  [24.3, [1.6, -2.05, 2.7], [1.7, -2.2, -0.9], 44, 'whip'],
  [25.85, [1.6, -2.05, 2.45], [1.7, -2.2, -0.9], 44],
  [26.2, [0.6, -1.9, 3.6], [0.3, -2.45, -1.0], 44],
  [27.65, [0.55, -1.95, 3.3], [0.3, -2.5, -1.0], 44],
  // 27.9 .. 30.25: tunnel tracking (special-cased)
  [30.6, [8.8, -0.15, 7.2], [8.8, -0.35, -1.4], 50],
  [32.5, [8.7, -0.2, 7.0], [8.7, -0.4, -1.4], 50],
  [32.85, [1.6, -1.75, 5.3], [1.7, -2.0, -1.0], 48, 'whip'],
  [34.35, [1.5, -1.75, 5.0], [1.6, -2.0, -1.0], 48],
  [34.7, ...PIT],
  [37.1, [1.05, -1.8, 4.2], [1.05, -1.95, -1.2], 47],
  [39.0, [1.05, -0.4, 8.9], [1.05, -0.7, -1.2], 46],
  [41.5, [1.05, -0.3, 9.6], [1.05, -0.6, -1.2], 46],
];
const TUN0 = 27.9, TUN1 = 30.25;
const heroTunX = (t) => t < 29.55 ? lerp(2.25, 6.75, smooth(seg(t, T_TUN, 29.55))) : lerp(6.75, 7.4, smooth(seg(t, 29.55, 29.75)));
function camAt(t) {
  if (t > TUN0 && t < TUN1) { const a = camAt(TUN0 - 1e-4), b = camAt(TUN1 + 1e-4); const hx = heroTunX(t); const up = smooth(seg(t, 29.5, 30.25));
    const pos = [hx - 0.3, lerp(-1.9, -0.6, up), lerp(5.2, 6.2, up)], tgt = [hx + 0.1, lerp(-2.45, -0.8, up), -0.6]; const k0 = smooth(seg(t, TUN0, 28.3)), k1 = smooth(seg(t, 29.9, TUN1));
    const mix = (A, B, k) => A.map((v, j) => lerp(v, B[j], k)); return [t, mix(mix(a[1], pos, k0), b[1], k1), mix(mix(a[2], tgt, k0), b[2], k1), lerp(lerp(a[3], 44, k0), b[3], k1)]; }
  for (let i = 0; i < CK.length - 1; i++) { const a = CK[i], b = CK[i + 1];
    if (t <= b[0]) { const u = (t - a[0]) / (b[0] - a[0]); const k = b[4] === 'whip' ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : smoother(u);
      return [t, a[1].map((v, j) => lerp(v, b[1][j], k)), a[2].map((v, j) => lerp(v, b[2][j], k)), lerp(a[3], b[3], k)]; } }
  return CK[CK.length - 1];
}
const BEATS = [T_BORED, T_HOLE, T_HIDE, ...T_STEP.slice(2), T_FALL, T_WALL, T_ROOF, T_BEAM, T_ROOM, T_SEE, T_EMPTY, T_STEAL, T_SELF, T_WARN, T_INFO, T_GAME, T_GROOM, T_USE];

export async function init(renderer, W, Hh, Q) {
  for (const f of ['nunito-cyrillic-900-normal', 'nunito-latin-900-normal']) { const ff = new FontFace('Mont', `url(./fonts/${f}.woff2)`, { weight: '800' }); await ff.load(); document.fonts.add(ff); }
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe4f4, 40, 140);
  const cam = new THREE.PerspectiveCamera(44, W / Hh, 0.03, 2000); const camPrev = cam.clone(); scene.add(cam);

  // ---------- materials ----------
  const tSoil = TX.soil(7, '#8a6444'); const soilM = new THREE.MeshStandardMaterial({ map: tSoil.map, bumpMap: tSoil.bump, bumpScale: 2, vertexColors: true, roughness: 0.95 });
  const tCon = TX.concrete(3, '#a8a49a'); const conM = new THREE.MeshStandardMaterial({ map: tCon.map, bumpMap: tCon.bump, bumpScale: 1.2, vertexColors: true, roughness: 0.9 });
  const depthCol = (x, y, z, top) => { if (y > SLAB - 0.001 && Math.abs(x) < BX + 0.001) return new THREE.Color(top ? 0x9a968c : 0xd8d4ca).multiplyScalar(lerp(1, 0.75, clamp(-z / 0.5)));
    if (top) return new THREE.Color(0x6aa84a); return new THREE.Color().lerpColors(new THREE.Color(0xd8a878), new THREE.Color(0x6a4630), clamp((-y - 0.3) / 7) ** 0.8).multiplyScalar(lerp(1, 0.72, clamp(-z / 0.6))); };
  function boxGeo(x0, x1, y0, y1, z0, z1, scale = 2.4, colorFn = depthCol) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      if (ay > 0.5) uv.setXY(i, x / scale, z / scale); else if (ax > 0.5) uv.setXY(i, z / scale, y / scale); else uv.setXY(i, x / scale, y / scale);
      const c = colorFn(x, Math.min(y, (y0 + y1) / 2 + (y - (y0 + y1) / 2) * 0.999), z, ay > 0.5 && n.getY(i) > 0 && y > -0.01); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g;
  }

  // ---------- sky / lights ----------
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color(0x5a9ee8) }, hor: { value: new THREE.Color(0xdcecf8) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top, hor; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.08,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(h,0.7)),1.0); }' });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  const hemi = new THREE.HemisphereLight(0xfff6ea, 0x8a7a6a, 0.95); scene.add(hemi);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35; }
  const sun = new THREE.DirectionalLight(0xfff2e0, 2.3); sun.position.set(-6, 11, 14); sun.target.position.set(0, -1, -2); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(Q === 'final' ? 4096 : 2048, Q === 'final' ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 9, bottom: -9, near: 1, far: 60 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdce8ff, 0.45); fill.position.set(8, 3, 20); scene.add(fill);
  const pitL = new THREE.PointLight(0xffc070, 0, 5, 1.4); pitL.position.set(2.3, -1.6, -0.6); scene.add(pitL);
  const rgbL = [new THREE.PointLight(0xff2a8a, 0, 5, 1.3), new THREE.PointLight(0x2ad8ff, 0, 5, 1.3)]; rgbL[0].position.set(0.2, -1.2, -1.0); rgbL[1].position.set(2.2, -1.2, -1.0); rgbL.forEach((l) => scene.add(l));
  const scrL = new THREE.PointLight(0x6ab8ff, 0, 3.5, 1.5); scrL.position.set(1.45, -2.0, -1.6); scene.add(scrL);

  // ---------- ground + floor slab (section) ----------
  const G = new THREE.Group(); scene.add(G);
  const holes = [H.P, H.T, H.U, { x: H.SH.x, y: H.SH.y, zd: -H.SH.z[0] }];
  { const X0 = -40, X1 = 40, Y0 = -12, Y1 = 0, ZN = -6.5;
    const xs = [...new Set([X0, X1, -BX, BX, ...holes.flatMap((h) => h.x)])].sort((a, b) => a - b), ys = [...new Set([Y0, Y1, SLAB, ...holes.flatMap((h) => h.y)])].sort((a, b) => a - b);
    const ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 1e-4;
    const faces = (x0, x1, y0, y1, zd) => { const g = boxGeo(x0, x1, y0, y1, ZN, -zd); const keep = [true, true, y1 === 0 || holes.some((h) => Math.abs(h.y[0] - y1) < 1e-6 && ov(h.x[0], h.x[1], x0, x1)), holes.some((h) => Math.abs(h.y[1] - y0) < 1e-6 && ov(h.x[0], h.x[1], x0, x1)), true, false];
      const idx = []; g.groups.forEach((gr, i) => { if (keep[i]) for (let k = gr.start; k < gr.start + gr.count; k++) idx.push(g.index.getX(k)); }); g.setIndex(idx); g.clearGroups(); return g; };
    const gs = [], gc = [];
    for (let j = 0; j < ys.length - 1; j++) { let run = null; const my = (ys[j] + ys[j + 1]) / 2;
      const flush = () => { if (run) (run.con ? gc : gs).push(faces(run.x0, run.x1, ys[j], ys[j + 1], run.zd)); run = null; };
      for (let i = 0; i < xs.length - 1; i++) { const mx = (xs[i] + xs[i + 1]) / 2; let zd = 0; for (const h of holes) if (mx > h.x[0] && mx < h.x[1] && my > h.y[0] && my < h.y[1]) zd = Math.max(zd, h.zd); const con = my > SLAB && Math.abs(mx) < BX;
        if (run && run.zd === zd && run.con === con) run.x1 = xs[i + 1]; else { flush(); run = { x0: xs[i], x1: xs[i + 1], zd, con }; } }
      flush(); }
    // plug in front of the hatch shaft
    gc.push(boxGeo(H.SH.x[0], H.SH.x[1], SLAB, 0, H.SH.z[1], 0)); gs.push(boxGeo(H.SH.x[0], H.SH.x[1], -0.6, SLAB, H.SH.z[1], 0));
    const sMesh = new THREE.Mesh(mergeGeometries(gs), soilM); sMesh.receiveShadow = true; G.add(sMesh);
    const cMesh = new THREE.Mesh(mergeGeometries(gc), conM); cMesh.receiveShadow = true; G.add(cMesh); }
  // stones, roots, pipes, a buried treasure in the section face
  const inHole = (x, y, pad = 0.12) => holes.some((h) => x > h.x[0] - pad && x < h.x[1] + pad && y > h.y[0] - pad && y < h.y[1] + pad);
  { const r = rng(21); const stoneM = sm(0x8a8478, { flatShading: true, roughness: 0.9 }), stoneM2 = sm(0xa89a84, { flatShading: true, roughness: 0.9 });
    for (let i = 0; i < 260; i++) { const x = -16 + r() * 32, y = -0.45 - Math.pow(r(), 1.1) * 10; if (inHole(x, y)) continue; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + r() * 0.1, 0), r() > 0.5 ? stoneM : stoneM2); st.position.set(x, y, 0.0); st.rotation.set(r() * 3, r() * 3, 0); st.scale.z = 0.5; G.add(st); }
    const rootM = sm(0x6a4a2a, { roughness: 0.9 }); for (let k = 0; k < 10; k++) { const x0 = (k < 5 ? -15 : 14) + (r() - 0.5) * 3; let p = V3(x0, -0.32, 0.01); const pts = [p.clone()]; for (let i = 0; i < 8; i++) { p = p.clone().add(V3((r() - 0.5) * 0.5, -0.2 - r() * 0.25, 0)); pts.push(p); }
      G.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.025, 5), rootM)); }
    // pipes
    const pipeM = metal(0x6a7a8a, 0.5); for (const [y, x0, x1, r0] of [[-0.95, -14, -0.65, 0.09], [-4.0, -14, 14, 0.14]]) { const p = cyl(G, r0, r0, x1 - x0, pipeM, (x0 + x1) / 2, y, -0.2, 16); p.rotation.z = Math.PI / 2; }
    // treasure chest + bone + fossil
    const ch = new THREE.Group(); SM.box(ch, 0.5, 0.3, 0.3, sm(0x8a5a2a), 0, 0, 0, 0.02); SM.box(ch, 0.52, 0.04, 0.32, metal(0xd8a830, 0.3), 0, 0.05, 0); const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.5, 16, 1, false, 0, Math.PI), sm(0x8a5a2a)); lid.rotation.z = Math.PI / 2; lid.position.y = 0.15; ch.add(lid); ch.position.set(-2.6, -5.0, -0.1); ch.rotation.z = 0.15; G.add(ch);
    const bm = sm(0xf0ead8); const bone = new THREE.Group(); cyl(bone, 0.035, 0.035, 0.45, bm, 0, 0, 0, 10).rotation.z = Math.PI / 2; for (const s of [-1, 1]) for (const d of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), bm); b.position.set(s * 0.24, d * 0.035, 0); bone.add(b); } bone.position.set(4.3, -4.9, 0.0); bone.rotation.z = -0.4; G.add(bone);
    const fos = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 8, 24, Math.PI * 1.6), stoneM2); fos.position.set(-1.6, -2.2, 0.0); fos.scale.z = 0.4; G.add(fos);
    // worm
    const wpts = []; for (let i = 0; i < 9; i++) wpts.push(V3(3.4 + i * 0.05, -1.25 + Math.sin(i * 1.1) * 0.03, 0.01)); G.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wpts), 20, 0.016, 6), sm(0xe88a8a))); }

  // ---------- building ----------
  const B = new THREE.Group(); scene.add(B);
  const pq = SM.parquetTex(); pq.repeat.set(1, 1); const parquetM = new THREE.MeshStandardMaterial({ map: pq, roughness: 0.55 }); const linoM = new THREE.MeshStandardMaterial({ map: SM.linoTex(), roughness: 0.5 }); const lino2M = new THREE.MeshStandardMaterial({ map: SM.linoTex('#d8dce8', '#b8c0d8'), roughness: 0.5 });
  const floorRect = (x0, x1, z0, z1, mat, scale = 2.0, y = 0.003) => { if (x1 - x0 < 1e-3 || z1 - z0 < 1e-3) return null; const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / scale, p.getZ(i) / scale); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; B.add(m); return m; };
  const floorHole = (x0, x1, z0, z1, hx, hz, mat) => { floorRect(x0, hx[0], z0, z1, mat); floorRect(hx[1], x1, z0, z1, mat); floorRect(hx[0], hx[1], z0, hz[0], mat); floorRect(hx[0], hx[1], hz[1], z1, mat); };
  floorHole(-4.5, 4.5, BZ, 0, H.SH.x, H.SH.z, parquetM); floorHole(4.7, BX - 0.25, BZ, 0, H.U.x, [-H.U.zd, 0], lino2M); floorRect(-BX + 0.25, -4.7, BZ, 0, linoM);
  const uPatch = floorRect(H.U.x[0], H.U.x[1], -H.U.zd, 0, lino2M, 2.0, 0.004); B.remove(uPatch); scene.add(uPatch);
  // walls
  const wallTex = (low, high, seed, w) => { const t = SM.paintedWall(low, high, seed); t.repeat.set(w / 3.0, 1); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }); };
  const ROOMS = [[-4.5, 4.5, '#6a9a7e', '#f0e6cc', 3], [-BX + 0.25, -4.7, '#7ab08a', '#eef0dc', 5], [4.7, BX - 0.25, '#6a8ab8', '#e8eef4', 7]];
  const backWall = (x0, x1, y0, y1, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, BZ); m.receiveShadow = true; B.add(m); return m; };
  for (const [x0, x1, lo, hi, s] of ROOMS) backWall(x0, x1, 0, CEIL, wallTex(lo, hi, s, x1 - x0));
  const secM = sm(0xd8d2c6, { roughness: 0.9 });
  const sideWall = (x0, x1, matL, matR) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, CEIL, -BZ), [matR, matL, secM, secM, secM, secM]); m.position.set((x0 + x1) / 2, CEIL / 2, BZ / 2); m.receiveShadow = true; m.castShadow = true; B.add(m); };
  const sideMat = (lo, hi, s) => { const t = SM.paintedWall(lo, hi, s); t.repeat.set(5 / 3, 1); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }); };
  const mCL = sideMat('#6a9a7e', '#f0e6cc', 3), mBI = sideMat('#7ab08a', '#eef0dc', 5), mIN = sideMat('#6a8ab8', '#e8eef4', 7);
  sideWall(-4.7, -4.5, mBI, mCL); sideWall(4.5, 4.7, mCL, mIN); sideWall(-BX, -BX + 0.25, secM, mBI); sideWall(BX - 0.25, BX, mIN, secM);
  // ceiling slab + upper floor + roof
  { const ceil = new THREE.Mesh(new THREE.PlaneGeometry(2 * BX, -BZ), sm(0xf4f2ec, { roughness: 0.9 })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, CEIL - 0.002, BZ / 2); B.add(ceil);
    const s1 = new THREE.Mesh(boxGeo(-BX, BX, CEIL, CEIL + 0.3, BZ - 0.3, 0, 2.4, () => new THREE.Color(0xd8d4ca)), conM); B.add(s1);
    const upM = wallTex('#b8a080', '#f0e8d8', 11, 2 * BX); backWall(-BX, BX, CEIL + 0.3, 6.3, upM); const fl2 = floorRect(-BX, BX, BZ, 0, parquetM, 2.0, CEIL + 0.303);
    const s2 = new THREE.Mesh(boxGeo(-BX - 0.3, BX + 0.3, 6.3, 6.6, BZ - 0.3, 0, 2.4, () => new THREE.Color(0xd8d4ca)), conM); B.add(s2);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2 * BX + 1.2, 0.25, -BZ + 1.0), sm(0x8a3a2a, { roughness: 0.8 })); roof.position.set(0, 6.72, BZ / 2 - 0.2); B.add(roof);
    for (const x of [-BX - 0.15, BX + 0.15]) { const w = new THREE.Mesh(boxGeo(x - 0.15, x + 0.15, CEIL, 6.3, BZ - 0.3, 0, 2.4, () => new THREE.Color(0xd8d4ca)), conM); B.add(w); }
    for (let i = 0; i < 6; i++) { const w = SM.makeWindow(1.2, 1.5); w.position.set(-10.5 + i * 4.2, 4.8, BZ + 0.01); B.add(w); } }
  // outside: grass + trees + sky
  { const gm = new THREE.MeshStandardMaterial({ color: 0x6aa84a, roughness: 1 }); for (const s of [-1, 1]) { const g = new THREE.Mesh(new THREE.PlaneGeometry(30, 40), gm); g.rotation.x = -Math.PI / 2; g.position.set(s * (BX + 15), 0.002, -20); g.receiveShadow = true; B.add(g); }
    const back = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), gm); back.rotation.x = -Math.PI / 2; back.position.set(0, 0.001, -26); B.add(back); }
  // windows / doors / boards / clocks / lamps
  const winX = { cl: [-2.6, 0.2, 3.0], bi: [-11.4, -9.2], in: [10.0, 12.1] };
  for (const x of [...winX.cl, ...winX.bi, ...winX.in]) { const w = SM.makeWindow(1.3, 1.55); w.position.set(x, 1.75, BZ + 0.012); B.add(w); }
  const mkDoor = (x, col = 0x9a6a3a) => { const g = new THREE.Group(); const fr = sm(0xf0ece2); box(g, 1.05, 0.08, 0.1, fr, 0, 2.08, 0.04); for (const s of [-1, 1]) box(g, 0.08, 2.1, 0.1, fr, s * 0.5, 1.04, 0.04); const dark = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 2.04), sm(0x1a1610)); dark.position.set(0, 1.02, 0.002); g.add(dark);
    const leaf = new THREE.Group(); box(leaf, 0.92, 2.04, 0.05, sm(col, { roughness: 0.6 }), 0.46, 1.02, 0); cyl(leaf, 0.025, 0.025, 0.12, metal(0xc8a040), 0.8, 1.0, 0.05, 8).rotation.x = Math.PI / 2; box(leaf, 0.5, 0.35, 0.052, sm(0xd8e8f0, { roughness: 0.2 }), 0.46, 1.55, 0); leaf.position.set(-0.46, 0, 0.03); g.add(leaf); g.userData.leaf = leaf;
    g.position.set(x, 0, BZ + 0.005); shadowAll(g); B.add(g); return g; };
  const doorBio = mkDoor(-6.4), doorCl = mkDoor(4.0, 0x7a4a2a); mkDoor(5.6, 0x6a7a9a);
  const board = SM.makeBlackboard(); board.position.set(-4.48, 1.55, -2.6); board.rotation.y = Math.PI / 2; B.add(board);
  const clock = SM.makeClock(); clock.position.set(-1.4, 2.45, BZ + 0.03); B.add(clock);
  for (const [x, z] of [[-2.2, -1.4], [0.9, -1.4], [-2.2, -3.6], [0.9, -3.6], [3.4, -2.5], [-7.5, -2.0], [-10.5, -2.0], [7.5, -2.0], [10.5, -2.0]]) { const l = SM.makeLampPanel(); l.position.set(x, CEIL - 0.03, z); B.add(l); }
  // classroom desks (9) + chairs
  const deskPos = []; for (const x of [-1.5, DESK.x, 3.4]) for (const z of [-0.75, -2.4, -4.05]) deskPos.push([x, z]);
  const heroDesk = []; deskPos.forEach(([x, z], i) => { const d = SM.makeDesk(i, true); d.position.set(x, 0, z); d.rotation.y = Math.PI / 2; const c = SM.makeSchoolChair(); c.position.set(x + 0.45, 0, z); c.rotation.y = Math.PI / 2;
    if (x === DESK.x && z === DESK.z) { scene.add(d); scene.add(c); heroDesk.push(d, c); } else { B.add(d); B.add(c); } });
  const heroChair = heroDesk[1];
  { const td = SM.makeTeacherDesk(); td.position.set(-3.5, 0, -4.1); td.rotation.y = 0.15; B.add(td);
    const bp = SM.makeBackpack(0xe8502a); bp.position.set(DESK.x + 0.15, 0, DESK.z - 0.62); bp.rotation.y = 0.6; B.add(bp); const bp2 = SM.makeBackpack(0x3ab86a); bp2.position.set(-1.05 + 0.25, 0, -1.2); B.add(bp2);
    const pl = SM.makePlant(3, 0.55); pl.position.set(-0.9, 0.0, BZ + 0.3); B.add(pl);
    const flag = SM.makePoster(SM.makePosterTex('ФОРМУЛЫ', (c, Wd, Ht) => { c.font = '800 44px Mont'; c.fillStyle = '#2a4ad8'; c.textAlign = 'center'; ['a²+b²=c²', 'S = πr²', 'E = mc²', 'V = abc'].forEach((s, i) => c.fillText(s, Wd / 2, 150 + i * 92)); })); flag.position.set(1.6, 2.1, BZ + 0.02); B.add(flag); }
  // biology room
  const bioMan = new THREE.Group(); scene.add(bioMan);
  { const sk = SM.makeSkeleton(); sk.scale.setScalar(0.82); sk.position.set(-9.0, 0, -3.3); sk.rotation.y = 0.35; B.add(sk);
    const lt = SM.makeLabTable(1.5); lt.position.set(-10.6, 0, -3.9); B.add(lt); const mic = SM.makeMicroscope(); mic.position.set(-10.9, 0.745, -3.9); mic.rotation.y = 0.5; B.add(mic);
    [0xa8d870, 0xe8c870, 0x90c8e8].forEach((c, i) => { const j = SM.makeJar(c); j.position.set(-10.3 + i * 0.18, 0.745, -3.85); B.add(j); });
    const aq = SM.makeAquarium(); aq.position.set(-6.0, 0.745, -4.6); B.add(aq); bioMan.userData.aq = aq; const lt2 = SM.makeLabTable(1.0); lt2.position.set(-6.0, 0, -4.6); B.add(lt2);
    for (const [x, z, s] of [[-12.4, -4.5, 1], [-5.2, -4.6, 2], [-12.3, -1.0, 4]]) { const p = SM.makePlant(s, 0.7); p.position.set(x, 0, z); p.scale.setScalar(1.5); B.add(p); }
    const pt = SM.makePosterTex('ЧЕЛОВЕК', (c, Wd, Ht) => { c.fillStyle = '#f0c8a0'; c.beginPath(); c.arc(Wd / 2, 140, 46, 0, 7); c.fill(); c.fillRect(Wd / 2 - 60, 190, 120, 170); c.fillStyle = '#e8506a'; c.beginPath(); c.arc(Wd / 2 + 15, 240, 22, 0, 7); c.fill(); c.fillStyle = '#f0a0b0'; c.fillRect(Wd / 2 - 50, 205, 30, 60); c.fillRect(Wd / 2 + 25, 205, 30, 60); c.fillStyle = '#c87a4a'; c.fillRect(Wd / 2 - 40, 290, 80, 50); });
    const pt2 = SM.makePosterTex('КЛЕТКА', (c, Wd) => { c.fillStyle = '#9ad870'; c.beginPath(); c.ellipse(Wd / 2, 280, 150, 120, 0, 0, 7); c.fill(); c.fillStyle = '#8a4ad8'; c.beginPath(); c.arc(Wd / 2, 280, 45, 0, 7); c.fill(); c.fillStyle = '#e8a03a'; for (const [x, y] of [[120, 230], [270, 330], [150, 340]]) { c.beginPath(); c.ellipse(x, y, 24, 12, 0.5, 0, 7); c.fill(); } });
    const p1 = SM.makePoster(pt, 0.6, 0.78); p1.position.set(-8.0, 1.85, BZ + 0.02); B.add(p1); const p2 = SM.makePoster(pt2, 0.6, 0.78); p2.position.set(-7.1, 1.85, BZ + 0.02); B.add(p2);
    const stand = new THREE.Group(); cyl(stand, 0.2, 0.22, 0.04, metal(0x3a3a3a), 0, 0.02, 0, 20); cyl(stand, 0.02, 0.02, 0.6, metal(0x8a8a8a), 0, 0.32, 0, 8); stand.position.set(-8.0, 0, -1.5); B.add(stand); }
  // informatics room
  const scrT = PCX.map(() => SM.screenCanvas()), scrT2 = [0, 1, 2, 3].map(() => SM.screenCanvas());
  const pcs = []; { const d1 = SM.makeLongDesk(2.6); d1.position.set(9.0, 0, PCZ); B.add(d1); const d2 = SM.makeLongDesk(3.6); d2.position.set(9.6, 0, -3.9); B.add(d2);
    PCX.forEach((x, i) => { const p = SM.makePC(scrT[i]); p.position.set(x, 0.62, PCZ + 0.05); scene.add(p); pcs.push(p); });
    [8.1, 9.2, 10.3, 11.4].forEach((x, i) => { const p = SM.makePC(scrT2[i]); p.position.set(x, 0.62, -3.85); B.add(p); });
    for (const x of [8.4, 10.3, 11.6]) { const c = SM.makeOfficeChair(); c.position.set(x, 0, -3.15); c.rotation.y = Math.PI + (hash(x) - 0.5) * 0.4; B.add(c); }
    const itc = SM.makeOfficeChair(0x3a5a8a); itc.position.set(10.55, 0, -0.95); itc.rotation.y = -0.3; B.add(itc);
    const pt3 = SM.makePosterTex('ИНФОРМАТИКА', (c, Wd) => { c.font = '800 40px Mont'; c.fillStyle = '#2a8a3a'; c.textAlign = 'left'; ['10110', 'if (скучно)', '  копать();', 'print("ПОДПИШИСЬ")'].forEach((s, i) => c.fillText(s, 30, 150 + i * 80)); }, '#e8f0f8');
    const p3 = SM.makePoster(pt3, 0.7, 0.9); p3.position.set(7.4, 1.9, BZ + 0.02); B.add(p3); }
  B.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; } });
  // merge static meshes by material (SwiftShader is draw-call bound)
  const mergeStatic = (root) => { root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(); const byMat = new Map(); const kill = [];
    root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !o.visible || (o.parent && !o.parent.visible) || o.userData.keep) return; let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      const vc = !!g.attributes.color && o.material.vertexColors; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', ...(vc ? ['color'] : [])].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.morphAttributes = {};
      const e = byMat.get(o.material) || { geos: [], cast: false, ro: o.renderOrder }; e.geos.push(g); e.cast = e.cast || o.castShadow; byMat.set(o.material, e); kill.push(o); });
    for (const o of kill) o.parent.remove(o);
    for (const [mat, e] of byMat) { const m = new THREE.Mesh(mergeGeometries(e.geos), mat); m.castShadow = e.cast; m.receiveShadow = true; m.renderOrder = e.ro; root.add(m); } };
  doorBio.traverse((o) => (o.userData.keep = true)); clock.traverse((o) => (o.userData.keep = true)); bioMan.userData.aq.traverse((o) => (o.userData.keep = true));
  mergeStatic(G); mergeStatic(B);

  // ---------- digging fills ----------
  const fills = []; const mkFill = (x, y, z, dir, t0, t1) => { const geo = boxGeo(x[0], x[1], y[0], y[1], z[0], z[1]); const ax = dir === 'x+' ? x[1] : dir === 'x-' ? x[0] : 0, ay = dir === 'y-' ? y[0] : dir === 'y+' ? y[1] : 0;
    geo.translate(-ax, -ay, 0); const m = new THREE.Mesh(geo, (y[0] + y[1]) / 2 > SLAB ? conM : soilM); m.position.set(ax, ay, 0); m.castShadow = true; m.receiveShadow = true; scene.add(m); fills.push({ dir, t0, t1, m }); return m; };
  mkFill(H.SH.x, [SLAB, 0], H.SH.z, 'y-', 2.36, 2.46); mkFill(H.SH.x, [-0.6, SLAB], H.SH.z, 'y-', 2.44, 2.56);
  mkFill(H.P.x, H.P.y, [-H.P.zd, 0], 'y-', 2.54, 3.38);
  mkFill(H.T.x, H.T.y, [-H.T.zd, 0], 'x+', T_TUN, 29.55); mkFill(H.U.x, [PFL, SLAB], [-H.U.zd, 0], 'y+', 29.55, 29.98); mkFill(H.U.x, [SLAB, 0], [-H.U.zd, 0], 'y+', 29.97, 30.05);
  // hatch lid (piece of parquet)
  const lid = new THREE.Mesh(new THREE.BoxGeometry(H.SH.x[1] - H.SH.x[0], 0.03, H.SH.z[1] - H.SH.z[0]), parquetM); lid.castShadow = true; lid.receiveShadow = true; scene.add(lid);
  const LIDP = V3((H.SH.x[0] + H.SH.x[1]) / 2, 0.016, (H.SH.z[0] + H.SH.z[1]) / 2);

  // ---------- secret room ----------
  const pops = []; const pop = (obj, t0, parent = scene, t1 = 999) => { parent.add(obj); pops.push({ obj, t0, t1, s: obj.scale.clone() }); return obj; };
  const woodM = sm(0xa8743a, { roughness: 0.75 }), woodM2 = sm(0x8a5a2a, { roughness: 0.8 });
  const plT = TX.planks(4, ['#a8743a', '#946238', '#b8844a', '#8a5a32']); const plankM = (rx, ry) => { const t = plT.map.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }); };
  const grow = []; const growPlane = (w, h, mat, pos, rot, t0, t1, axis = 'y') => { const g = new THREE.PlaneGeometry(w, h); if (axis === 'y') g.translate(0, h / 2, 0); const m = new THREE.Mesh(g, mat); m.position.copy(pos); m.rotation.set(...rot); m.receiveShadow = true; scene.add(m); grow.push({ m, t0, t1, axis }); return m; };
  const PW = H.P.x[1] - H.P.x[0], PH = H.P.y[1] - H.P.y[0], PX = (H.P.x[0] + H.P.x[1]) / 2;
  growPlane(PW, PH, plankM(3, 2), V3(PX, PFL, -H.P.zd + 0.012), [0, 0, 0], T_WALL - 0.1, T_WALL + 0.35);
  growPlane(H.P.zd, PH, plankM(2.4, 2), V3(H.P.x[0] + 0.012, PFL, -H.P.zd / 2), [0, Math.PI / 2, 0], T_WALL, T_WALL + 0.35);
  const rWallHi = growPlane(H.P.zd, PH - 1.0, plankM(2.4, 1.2), V3(H.P.x[1] - 0.012, PFL + 1.0, -H.P.zd / 2), [0, -Math.PI / 2, 0], T_WALL + 0.05, T_WALL + 0.4);
  const rWallLo = growPlane(H.P.zd, 1.0, plankM(2.4, 0.8), V3(H.P.x[1] - 0.012, PFL, -H.P.zd / 2), [0, -Math.PI / 2, 0], T_WALL + 0.05, T_WALL + 0.25);
  const pFloor = growPlane(PW, H.P.zd, plankM(3, 2.4), V3(PX, PFL + 0.006, -H.P.zd / 2), [-Math.PI / 2, 0, 0], T_WALL + 0.15, T_WALL + 0.45, 'x'); pFloor.geometry.translate(0, 0, 0);
  // ceiling planks (with hatch hole): 4 pieces
  { const cm = plankM(1.5, 1.2); const y = H.P.y[1] - 0.012; const cr = (x0, x1, z0, z1, t0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), cm); m.rotation.x = Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); scene.add(m); grow.push({ m, t0, t1: t0 + 0.3, axis: 'x' }); };
    cr(H.P.x[0], H.SH.x[0], -H.P.zd, 0, T_ROOF); cr(H.SH.x[1], H.P.x[1], -H.P.zd, 0, T_ROOF + 0.08); cr(H.SH.x[0], H.SH.x[1], -H.P.zd, H.SH.z[0], T_ROOF + 0.12); cr(H.SH.x[0], H.SH.x[1], H.SH.z[1], 0, T_ROOF + 0.14); }
  // posts + ceiling beams + braces
  const beams = [];
  const JY = H.P.y[1] - 0.075, XBY = JY - 0.075 - 0.07, POSTH = XBY - 0.07 - PFL; // joists (0.15 high) on cross-beams (0.14) on posts
  for (const [x, z, i] of [[H.P.x[0] + 0.1, -0.15, 0], [H.P.x[1] - 0.1, -0.15, 1], [H.P.x[0] + 0.1, -H.P.zd + 0.12, 2], [H.P.x[1] - 0.1, -H.P.zd + 0.12, 3], [1.05, -H.P.zd + 0.12, 4]]) {
    const b = SM.makeBeam(POSTH, 'y', 0.13, woodM); b.position.set(x, PFL + POSTH / 2, z); pop(b, 9.38 + i * 0.07); beams.push(b); }
  for (const [x, i] of [[-0.05, 0], [0.5, 1], [1.55, 2], [2.15, 3]]) { const b = SM.makeBeam(H.P.zd - 0.06, 'z', 0.12, woodM2); b.scale.y = 1.25; b.position.set(x, JY, -H.P.zd / 2 - 0.01); pop(b, T_ROOF + 0.1 + i * 0.07); }
  for (const [z, i] of [[-0.15, 0], [-H.P.zd + 0.12, 1]]) { const b = SM.makeBeam(PW - 0.05, 'x', 0.14, woodM2); b.position.set(PX, XBY, z); pop(b, T_BEAM + i * 0.08); }
  for (const [x, s, i] of [[H.P.x[0] + 0.33, 1, 0], [H.P.x[1] - 0.33, -1, 1]]) { const b = SM.makeBeam(0.62, 'y', 0.09, woodM2); b.rotation.z = s * 0.78; b.position.set(x, XBY - 0.27, -H.P.zd + 0.12); pop(b, T_BEAM + 0.12 + i * 0.06); }
  const ladder = SM.makeLadder(3.15); ladder.position.set(LADX, PFL, LADZ); pop(ladder, T_BEAM + 0.2);
  const ladderU = SM.makeLadder(3.2); ladderU.position.set((H.U.x[0] + H.U.x[1]) / 2, PFL, -0.6); ladderU.rotation.y = Math.PI / 2; pop(ladderU, 30.1);
  // cozy stuff (secret room)
  const rug = pop(SM.makeRug(0.75), 12.98); rug.position.set(0.85, PFL + 0.012, -1.05); rug.scale.set(1.2, 1, 1);
  const beanbag = pop(SM.makeBeanbag(0x3a8ad8), 13.18); beanbag.position.set(0.12, PFL, -0.62); beanbag.rotation.y = 0.4;
  const shelf = pop(SM.makeShelf(), 13.4); shelf.position.set(-0.335, PFL, -1.45); shelf.rotation.y = Math.PI / 2;
  const lamp = pop(SM.makeFloorLamp(), 13.66); lamp.position.set(2.32, PFL, -0.55);
  const poster = pop(SM.makePoster(SM.makePosterTex('ПОДПИШИСЬ', (c, Wd, Ht) => { c.fillStyle = '#e8302a'; c.beginPath(); c.roundRect(80, 150, 240, 170, 40); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(170, 190); c.lineTo(250, 235); c.lineTo(170, 280); c.fill(); c.fillStyle = '#1a1a1a'; c.font = '800 40px Mont'; c.textAlign = 'center'; c.fillText('и ставь ★', Wd / 2, 420); }, '#ffe9a8'), 0.55, 0.72), 13.85);
  poster.position.set(1.45, -1.45, -H.P.zd + 0.02);
  const garl = pop(new THREE.Group(), 14.0); { const pts = []; for (let i = 0; i <= 20; i++) { const u = i / 20; pts.push(V3(H.P.x[0] + 0.15 + (PW - 0.3) * u, H.P.y[1] - 0.32 - Math.sin(u * Math.PI * 3) ** 2 * 0.12, -H.P.zd + 0.05)); } garl.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.006, 4), sm(0x2a3a2a)));
    garl.userData.bulbs = []; for (let i = 0; i < 14; i++) { const u = (i + 0.5) / 14; const c = [0xff4a4a, 0xffd24a, 0x4ad8ff, 0x7aff6a][i % 4]; const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0 }); const b = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), m); b.position.set(H.P.x[0] + 0.15 + (PW - 0.3) * u, H.P.y[1] - 0.35 - Math.sin(u * Math.PI * 3) ** 2 * 0.12, -H.P.zd + 0.06); garl.add(b); garl.userData.bulbs.push(m); } }
  // stolen PCs pile + gaming room
  const pileT = PCX.map(() => SM.screenCanvas()); const pile = pop(new THREE.Group(), T_CALL - 0.1, scene, T_GAME + 0.05); PCX.forEach((x, i) => { const p = SM.makePC(pileT[i]); p.position.set(i * 0.05, i * 0.42, 0); p.rotation.y = (i - 1) * 0.25; pile.add(p); }); pile.position.set(2.1, PFL, -1.95); pile.rotation.y = -0.2;
  const gDesk = pop(SM.makeLongDesk(2.25, 0x2a2a30), T_GAME); gDesk.position.set(1.425, PFL, -H.P.zd + 0.38);
  const gT = GCH.map(() => SM.screenCanvas(320, 200)); const gpcs = GCH.map((x, i) => { const p = pop(SM.makePC(gT[i], 0x2a2a30), T_GAME + 0.1 + i * 0.1); p.position.set(x, PFL + 0.62, -H.P.zd + 0.35); p.userData.tower.position.x = i === 0 ? 0.36 : -0.36; return p; });
  const gch = GCH.map((x, i) => { const c = pop(SM.makeGamingChair([0xe8302a, 0x3ad84a, 0x2a8ad8][i]), 35.0 + i * 0.08); c.position.set(x, PFL, GCZ); c.rotation.y = Math.PI; return c; });
  const leds = [pop(SM.makeLED(H.P.x[0] + 0.1, H.P.x[1] - 0.1, H.P.y[1] - 0.04, -H.P.zd + 0.05, 24), T_GAME + 0.3), pop(SM.makeLED(0.4, 2.5, PFL + 0.6, -H.P.zd + 0.08, 16), T_GAME + 0.35), pop(SM.makeLED(H.P.x[0] + 0.03, H.P.x[1] - 0.03, PFL + 0.03, -0.05, 24), T_GAME + 0.4)];
  const snack = pop(SM.makeSnackTable(), T_GAME + 0.45); snack.position.set(-0.05, PFL, -0.25);
  const poster2 = pop(SM.makePoster(SM.makePosterTex('ЛВЛ 99', (c, Wd) => { c.fillStyle = '#2a2a6a'; c.fillRect(30, 100, Wd - 60, 300); c.fillStyle = '#ffd21f'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(80 + i * 60, 250 + Math.sin(i) * 40, 18, 0, 7); c.fill(); } c.fillStyle = '#e8302a'; c.fillRect(160, 300, 60, 60); }, '#8ae8ff'), 0.5, 0.65), T_GAME + 0.5);
  poster2.position.set(0.55, -1.35, -H.P.zd + 0.02);
  const hangBulb = pop(new THREE.Group(), 13.66); { cyl(hangBulb, 0.004, 0.004, 0.3, sm(0x1a1a1a), 0, -0.15, 0, 4); const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffc860, emissiveIntensity: 2 })); b.position.y = -0.33; hangBulb.add(b); } hangBulb.position.set(1.95, H.P.y[1] - 0.02, -1.3);

  // ---------- particles ----------
  const puffT = canvasTex(256, 256, (g, w, h) => { const r = rng(17); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * 80, y = h / 2 + (r() - 0.5) * 80, rr = 50 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const puffs = []; for (let i = 0; i < 80; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, transparent: true, opacity: 0.8, depthWrite: false })); p.visible = false; scene.add(p); puffs.push(p); }
  const chunks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.045, 0), sm(0x8a6444, { roughness: 0.95, flatShading: true }), 120); chunks.frustumCulled = false; chunks.castShadow = true; scene.add(chunks);
  const crumbPile = new THREE.Group(); scene.add(crumbPile); { const r = rng(44); const m = sm(0x7a5a3a, { roughness: 1, flatShading: true }); for (let i = 0; i < 26; i++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.04 + r() * 0.05, 0), m); c.position.set(-0.3 + r() * 2.7, PFL + 0.02, -0.3 - r() * 1.9); c.scale.y = 0.5; crumbPile.add(c); } shadowAll(crumbPile); }
  // cracks on the section face around the pit
  const cracks = []; { const r = rng(5); const cm = new THREE.MeshBasicMaterial({ color: 0x2a1a0e });
    const starts = [[-0.5, -1.0, -1, 0], [-0.5, -2.0, -1, 0], [2.6, -1.2, 1, 0], [2.6, -1.8, 1, 0], [0.1, -0.6, 0, 1], [1.9, -0.6, 0, 1], [0.4, SLAB - 0.01, -0.4, 1]];
    starts.forEach(([x, y, dx, dy], i) => { const pts = [V3(x, y, 0.004)]; let p = pts[0].clone(); for (let k = 0; k < 7; k++) { p = p.clone().add(V3(dx * (0.06 + r() * 0.1) + (r() - 0.5) * 0.08, dy * (0.05 + r() * 0.08) + (r() - 0.5) * 0.08, 0)); pts.push(p); }
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.012, 3); const m = new THREE.Mesh(geo, cm); scene.add(m); cracks.push({ m, n: geo.index.count, t0: T_CRUMB + i * 0.35 }); }); }

  // ---------- characters ----------
  const HERO_O = { smooth: true, coat: '#f08a24', pants: '#2f4f8f', shoes: '#f2f2f2', sole: '#3a3a3a', coatLen: 0, hair: '#6a3a1a', skin: '#f2c49b', shoeStripe: '#e8302a' };
  const dressHero = (c) => { const hm = new THREE.MeshStandardMaterial({ color: HERO_O.coat, roughness: 0.7 }); const hood = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.065, 10, 20), hm); hood.position.set(0, 0.6, -0.08); hood.rotation.x = Math.PI / 2 + 0.5; hood.scale.set(1, 1.2, 1); c.spine.add(hood);
    const pk = box(c.spine, 0.26, 0.12, 0.03, hm, 0, 0.12, 0.165, 0.02); const strM = sm(0xffffff); for (const s of [-1, 1]) { const st = cyl(c.spine, 0.008, 0.008, 0.14, strM, s * 0.05, 0.5, 0.165, 6); }
    return { hood, pk, hm }; };
  const hero = new Char3D(HERO_O); scene.add(hero.group); hero.group.scale.setScalar(KS); const heroD = dressHero(hero);
  const man = new Char3D(HERO_O); scene.add(man.group); man.group.scale.setScalar(KS); const manD = dressHero(man);
  // mannequin organs
  const organs = new THREE.Group(); man.spine.add(organs); { const lung = sm(0xf09aa8), heart = sm(0xd8283a), liver = sm(0x9a3a2a), gut = sm(0xf0b0a0);
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), lung); l.position.set(s * 0.075, 0.43, 0.115); l.scale.set(0.9, 1.4, 0.7); organs.add(l); }
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), heart); h.position.set(0.03, 0.38, 0.16); organs.add(h); const lv = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), liver); lv.position.set(-0.06, 0.27, 0.13); lv.scale.set(1.5, 0.7, 0.7); organs.add(lv);
    const gt = new THREE.Mesh(new THREE.TorusKnotGeometry(0.05, 0.018, 40, 6, 2, 3), gut); gt.position.set(0, 0.13, 0.13); gt.scale.z = 0.5; organs.add(gt);
    const cut = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), sm(0xb84a4a)); cut.position.set(0, 0.3, 0.125); cut.scale.set(0.9, 1.5, 1); organs.add(cut); }
  const manPlastic = new THREE.Color(0xeadcc4);
  const teacher = new Char3D({ smooth: true, coat: '#8a4aa8', pants: '#e8b48a', skirt: '#3a3a5a', shoes: '#2a1a1a', sole: '#141010', coatLen: 0, hair: '#7a3a1a', skin: '#f0c09a', buttons: '#ffd21f' }); scene.add(teacher.group); teacher.group.scale.setScalar(TSC);
  { const hm = sm(0x7a3a1a); const bun = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), hm); bun.position.set(0, 0.6, -0.22); teacher.head.add(bun); teacher.hair.visible = false;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.33, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), hm); dome.position.set(0, 0.31, -0.015); dome.rotation.x = -0.42; dome.scale.set(1.05, 1.1, 1.03); teacher.head.add(dome);
    for (const sd of [-1, 1]) { const lock = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), hm); lock.position.set(sd * 0.27, 0.36, 0.02); lock.scale.set(0.55, 1.1, 0.9); teacher.head.add(lock); }
    const gm = metal(0x1a1a1a, 0.3); for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 20), gm); r.position.set(s * 0.12, 0.3, 0.31); teacher.head.add(r); } box(teacher.head, 0.08, 0.012, 0.012, gm, 0, 0.32, 0.32); }
  const pointer = new THREE.Group(); cyl(pointer, 0.008, 0.012, 0.6, sm(0xc89a5a), 0, -0.3, 0, 6); teacher.hands[0].add(pointer); pointer.rotation.x = Math.PI / 2; pointer.position.set(0, -0.045, -0.02);
  const chalk = box(teacher.hands[1], 0.02, 0.07, 0.02, sm(0xffffff), 0, -0.08, 0.03);
  const kid = (o) => { const c = new Char3D({ smooth: true, coatLen: 0, sole: '#2a2a2a', ...o }); scene.add(c.group); c.group.scale.setScalar(KS); return c; };
  const k1 = kid({ coat: '#3aa85a', pants: '#2a3a6a', shoes: '#e8302a', hair: '#2a1a10', skin: '#e8b48a' }); { for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), sm(0x2a1a10)); p.position.set(s * 0.34, 0.25, -0.05); k1.head.add(p); const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), sm(0xe8302a)); b.position.set(s * 0.3, 0.32, -0.02); k1.head.add(b); } }
  const k2 = kid({ coat: '#3a6ad8', pants: '#4a4a4a', shoes: '#2a2a2a', hair: '#d8a040', skin: '#f2c49b' });
  const f1 = kid({ coat: '#ffd21f', pants: '#2a2a3a', shoes: '#ffffff', hair: '#1a1a1a', skin: '#c88a5a' }); { const cap = new THREE.Mesh(new THREE.SphereGeometry(0.33, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), sm(0xe8302a)); cap.position.y = 0.36; f1.head.add(cap); const vz = box(f1.head, 0.32, 0.025, 0.2, sm(0xe8302a), 0, 0.42, 0.33); f1.hair.scale.set(0.9, 0.7, 0.9); }
  const f2 = kid({ coat: '#8a3ad8', pants: '#3a3a3a', shoes: '#3ad84a', hair: '#e8602a', skin: '#f2c49b' }); { const gm = metal(0x1a1a1a, 0.3); for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.014, 8, 20), gm); r.position.set(s * 0.12, 0.3, 0.31); f2.head.add(r); } }
  const itT = new Char3D({ smooth: true, coat: '#7a8a5a', pants: '#5a5a62', shoes: '#3a2a1a', sole: '#141010', coatLen: 0, hair: '#8a8a8a', skin: '#f0c09a', mustache: '#6a6a6a' }); scene.add(itT.group); itT.group.scale.setScalar(TSC);
  { const gm = metal(0x1a1a1a, 0.3); for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 20), gm); r.position.set(s * 0.12, 0.3, 0.31); itT.head.add(r); } itT.hair.scale.set(1.05, 0.55, 1.05); }
  const people = [hero, man, teacher, k1, k2, f1, f2, itT];
  { const clayBump = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(42);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(40,40,40,0.55)'); gr.addColorStop(0.7, 'rgba(90,90,90,0.25)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, sc = 0.6 + r() * 0.7, rot = r() * 3; g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc * 0.75); for (let k = 1; k < 16; k++) { g.strokeStyle = k % 2 ? 'rgba(50,50,50,0.38)' : 'rgba(190,190,190,0.25)'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.12) { const q = k * 4.2 + Math.sin(a * 3 + k) * 1.5; a ? g.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q) : g.moveTo(q * 1.25, 0); } g.stroke(); } g.restore(); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,50,50,0.35)'; g.lineWidth = 2 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 140, y + (r() - 0.5) * 140); g.stroke(); } }, [1.5, 1.5], false);
    const clayTone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '190,190,190'},0.35)`); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }, [1.5, 1.5]);
    const done = new Set(); for (const p of people) p.group.traverse((o) => { if (!o.isMesh || o === p.faceMesh || done.has(o.material) || o.material.transparent || o.material.isMeshPhysicalMaterial) return; const m = o.material; done.add(m); if (!m.map) m.map = clayTone; m.bumpMap = clayBump; m.bumpScale = 6.0; m.roughness = 0.5; m.metalness = 0; m.needsUpdate = true; });
    for (const p of people) p.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const holdIn = (obj, ch, i, rx = -Math.PI / 2) => { ch.hands[i].add(obj); obj.rotation.set(rx, 0, 0); obj.position.set(0, -0.045, -0.02); };
  const shovel = SM.makeShovel(); holdIn(shovel, hero, 0, Math.PI / 2 + 0.3);
  const hammer = SM.makeHammer(); holdIn(hammer, hero, 0, Math.PI / 2);
  const phone = SM.makePhone(); hero.hands[0].add(phone); phone.position.set(0, -0.1, 0.06); phone.rotation.set(-1.2, 0, 0);
  const carryT = SM.screenCanvas(); const carryPC = SM.makePC(carryT); scene.add(carryPC);
  const pads = [hero, f1, f2].map((c, i) => { const p = SM.makeGamepad([0x2a2a2e, 0xffffff, 0x8a3ad8][i]); scene.add(p); return p; });
  const phonesHd = SM.makeHeadphones(); phonesHd.position.set(0, 0.32, 0); hero.head.add(phonesHd);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, Hh);
  composer.addPass(new RenderPass(scene, cam));
  if (!QS.get('noao')) { const ao = new GTAOPass(scene, cam, W, Hh); ao.updateGtaoMaterial({ radius: 0.3, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.75; composer.addPass(ao);
    const aoRender = ao.render.bind(ao); const hid = []; ao.render = (...args) => { scene.traverse((o) => { if (!o.visible || o === scene) return; const m = o.material; if (o.isSprite || o.isPoints || (m && (m.transparent || m.side === THREE.BackSide || m.depthWrite === false))) { o.visible = false; hid.push(o); } }); aoRender(...args); for (const o of hid) o.visible = true; hid.length = 0; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, Hh), 0.3, 0.5, 0.88); composer.addPass(bloom);
  const blur = new ShaderPass(BlurShader); composer.addPass(blur); composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, Hh); composer.addPass(grade);
  const hud = new SchoolHUD(renderer, W, Hh);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();

  // ---------- helpers ----------
  const place = (ch, x, y, z, ry) => { ch.group.position.set(x, y, z); ch.group.rotation.set(0, ry, 0); };
  const blink = (t, ph = 0) => ((t + ph) % 3.3) < 0.11;
  const talk = (t) => (Math.sin(t * 17) > -0.1 ? 'open' : 'flat');
  const SEATY = 0.05; // kid on a school chair
  const SIT = { legR: [1.45, 0.1], legL: [1.45, 0.14], kneeR: 1.5, kneeL: 1.5, hipY: -0.4 };
  const LOUNGE = { legR: [1.1, 0.25], legL: [1.3, 0.1], kneeR: 0.5, kneeL: 1.2, hipY: -0.62, spine: [-0.45, 0, 0], armR: [2.6, 0.5, 0], elbowR: 2.3, armL: [2.6, 0.5, 0], elbowL: 2.3, head: [0.25, 0, 0] };
  const CROUCH = (ts) => ({ spine: [0.55, 0, 0], legR: [1.0, 0.1], legL: [1.0, 0.1], kneeR: 1.8, kneeL: 1.8, hipY: -0.38, footR: -0.7, footL: -0.7, head: [-0.45, 0, 0], armR: [0.9, 0.2, 0], armL: [0.9, 0.2, 0], elbowR: 0.6, elbowL: 0.6 });
  const DIG = (ts, k = 12) => { const sw = Math.sin(ts * k); return { spine: [0.45 + sw * 0.12, 0, 0], armR: [0.9 + sw * 0.35, 0.15, 0], elbowR: 0.5, armL: [0.7 + sw * 0.35, -0.05, 0], elbowL: 0.7, kneeR: 0.5, kneeL: 0.5, hipY: -0.1, legR: [0.35, 0.08], legL: [0.45, 0.08], head: [0.15, 0, 0] }; };
  const TIPTOE = (ts) => { const w = walkPose(ts * 7, 0.38); return { ...w, armR: [1.3, 0.5, 0], elbowR: 1.6, armL: [1.3, 0.5, 0], elbowL: 1.6, spine: [0.25, 0, 0], footR: -0.5, footL: -0.5, hipY: w.hipY + 0.02, head: [-0.1, Math.sin(ts * 3) * 0.5, 0] }; };
  const heroSitAt = (ts) => { place(hero, CHX, SEATY, DESK.z, -Math.PI / 2); };
  const pitStand = (x, z, ry = 0) => place(hero, x, PFL, z, ry);

  function heroUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'smile', brow: null }; hero.group.visible = true; shovel.visible = false; hammer.visible = false; phone.visible = false; phonesHd.visible = false; carryPC.visible = false; pads[0].visible = false;
    let blinkOK = true;
    if (ts < T_IDEA) { // bored at the desk
      heroSitAt(ts); const yawn = Math.sin(clamp(seg(ts, 0.98, 1.32)) * Math.PI);
      p = { ...SIT, armL: [1.25, 0.25, 0], elbowL: 2.4, armR: [0.75, 0.1, 0], elbowR: 1.3, spine: [0.25, 0, -0.08], head: [0.15 - yawn * 0.35, 0, -0.25] }; f = { eyes: yawn > 0.3 ? 'squeeze' : 'half', mouth: yawn > 0.3 ? 'scream' : 'flat', brow: 'flat' };
      if (ts > T_BORED) { const k = easeIn(seg(ts, T_BORED, T_BORED + 0.12)), rb = wobble(ts, T_BORED + 0.12, 4, 6); p = { ...SIT, armL: [1.0 - k * 0.3, 0.3, 0], elbowL: 2.4 - k, armR: [0.8, 0.1, 0], elbowR: 1.3, spine: [0.25 + k * 0.45 - rb * 0.1, 0, -0.08], head: [0.15 + k * 0.55, 0, -0.1] }; f = { eyes: 'dizzy', mouth: 'wavy', brow: 'worried' }; blinkOK = false; }
    } else if (ts < T_DIG) { // idea! shovel
      heroSitAt(ts); const k = smooth(seg(ts, T_IDEA, T_IDEA + 0.12)); shovel.visible = ts > 2.12;
      p = { ...SIT, spine: [0.05, 0, 0], armR: [lerp(0.8, 2.5, k), 0.25, 0], elbowR: 0.4, armL: [0.6, 0.2, 0], elbowL: 1.4, head: [-0.1, 0.4 * k, 0] }; f = { eyes: 'wide', mouth: 'grin', brow: 'up' };
    } else if (ts < 3.42) { // hop under the desk and dig straight down
      const u = seg(ts, 2.3, 2.42); shovel.visible = true; const y = ts < 2.42 ? lerp(SEATY, 0.0, u) + Math.sin(u * Math.PI) * 0.15 : lerp(0, PFL, smooth(seg(ts, 2.45, 3.38)));
      place(hero, lerp(CHX, DESK.x + 0.02, smooth(u)), y, LADZ + 0.08, lerp(-Math.PI / 2, 0.25, smooth(u))); p = DIG(ts, 16); f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
    } else if (ts < T_STEP[0] - 0.4) { // hidden: «тсс»
      pitStand(1.65, -1.0, 0); const k = smooth(seg(ts, 3.42, 3.6)); p = { kneeR: 0.4 * (1 - k), kneeL: 0.4 * (1 - k), hipY: -0.08 * (1 - k), armR: [0.2, 0.1, 0], armL: [0.2, 0.1, 0], head: [-0.4 * smooth(seg(ts, 3.6, 3.8)), 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' };
      if (ts > 3.95) { p = { armR: [1.55, -0.25, -0.2], elbowR: 2.45, armL: [0.25, 0.15, 0], spine: [0.08, 0, 0], head: [0, 0, 0.1] }; f = { eyes: 'half', mouth: 'blow', brow: 'flat' }; }
    } else if (ts < T_FIX) { // crumbling ceiling, cowering
      pitStand(1.65, -1.0, 0); const up = Math.sin(ts * 2.0) * 0.25; p = { armR: [0.3, 0.2, 0], armL: [0.3, 0.2, 0], head: [-0.35, up, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'worried' };
      for (const st of T_STEP) if (ts > st && ts < st + 0.25) { const k = Math.sin(seg(ts, st, st + 0.25) * Math.PI); p.spine = [0.15 * k, 0, 0]; p.kneeR = p.kneeL = 0.3 * k; p.hipY = -0.05 * k; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'worried' }; }
      if (ts > T_DOOM) { const sh = Math.sin(ts * 50) * 0.02; p = { armR: [2.6, 0.5, 0], elbowR: 2.0, armL: [2.6, 0.5, 0], elbowL: 2.0, spine: [0.3 + sh, 0, sh], head: [0.25, 0, 0], kneeR: 0.7, kneeL: 0.7, hipY: -0.14, legR: [0.4, 0.15], legL: [0.4, 0.15] }; f = { eyes: 'squeeze', mouth: 'scream', brow: 'worried' }; blinkOK = false; }
      if (ts > T_FALL - 0.1) { pitStand(1.65, -1.0, 0); p = { armR: [2.9, 0.25, 0], elbowR: 0.25, armL: [2.9, 0.25, 0], elbowL: 0.25, head: [-0.3, 0, 0], kneeR: 0.25, kneeL: 0.25, hipY: -0.05 }; f = { eyes: 'squeeze', mouth: 'wavy', brow: 'angry' }; }
    } else if (ts < T_NOW) { // hammering beams
      const xs = ts < T_WALL ? 0.25 : ts < T_ROOF ? 1.85 : 1.6; pitStand(xs, -1.15, xs < 1 ? -0.5 : 0.5); hammer.visible = true; const hit = Math.abs(Math.sin(ts * 11));
      p = { armR: [1.9 + hit * 0.9, 0.2, 0], elbowR: 1.2 - hit * 0.8, armL: [1.2, 0.3, 0], elbowL: 0.9, spine: [0.05, 0, 0], head: [-0.2, 0, 0] }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' };
      if (ts > T_ROOF) { p.armR = [2.4 + hit * 0.6, 0.15, 0]; p.head = [-0.45, 0, 0]; }
    } else if (ts < T_NOTICE) { // proud → flop on the beanbag
      pitStand(1.6, -1.0, 0); p = { armR: [0.5, 0.8, 0], elbowR: 1.4, armL: [0.5, 0.8, 0], elbowL: 1.4, head: [0, Math.sin(ts * 1.5) * 0.4, 0] }; f = { eyes: 'happy', mouth: 'grin' };
      if (ts > T_YAMA && ts < 12.98) { p = { armR: [1.2, 0.2, 0], elbowR: 0.2, armL: [0.2, 0.1, 0], head: [0, 0.4, 0] }; f = { eyes: 'open', mouth: 'frown', brow: 'flat' }; }
      if (ts > 14.1) { const k = smooth(seg(ts, 14.1, 14.4)); place(hero, lerp(1.6, 0.12, k), PFL + 0.1 * k + Math.sin(k * Math.PI) * 0.2, lerp(-1.0, -0.55, k), 0.3 * k); p = k < 1 ? { ...LOUNGE, spine: [-0.45 * k, 0, 0], hipY: -0.62 * k } : LOUNGE; f = { eyes: 'happy', mouth: 'smile' }; }
    } else if (ts < T_BIO) { place(hero, 0.12, PFL + 0.1, -0.55, 0.3); p = LOUNGE; f = { eyes: 'closed', mouth: 'smile' }; phonesHd.visible = true; blinkOK = false; }
    else if (ts < T_DRESS) { // biology: sneak, grab, run
      const a = V3(-6.4, 0, -5.0), b = V3(-7.45, 0, -1.55);
      if (ts < 19.3) { const u = smooth(seg(ts, 17.55, 19.25)); const pp = a.clone().lerp(b, u); place(hero, pp.x, 0, pp.z, Math.atan2(b.x - a.x, b.z - a.z) * (1 - smooth(seg(ts, 18.9, 19.3))) + (-Math.PI / 2) * smooth(seg(ts, 18.9, 19.3))); p = TIPTOE(ts); f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      else if (ts < 19.95) { place(hero, b.x, 0, b.z, -Math.PI / 2 + smooth(seg(ts, 19.7, 19.95)) * Math.PI * 0.8); const k = smooth(seg(ts, T_STEAL - 0.15, T_STEAL + 0.1)); p = { armR: [lerp(1.2, 3.0, k), 0.2, 0], elbowR: lerp(0.6, 0.2, k), armL: [lerp(1.2, 3.0, k), 0.2, 0], elbowL: lerp(0.6, 0.2, k), spine: [0.1 * (1 - k), 0, 0] }; f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; }
      else { const u = seg(ts, 19.95, T_DRESS); const pp = b.clone().lerp(V3(-6.4, 0, -5.2), u); place(hero, pp.x, Math.abs(Math.sin(ts * 15)) * 0.06, pp.z, Math.PI * 0.8 + 0.2); p = { ...walkPose(ts * 15, 0.7, 1), armR: [3.0, 0.2, 0], elbowR: 0.2, armL: [3.0, 0.2, 0], elbowL: 0.2 }; f = { eyes: 'happy', mouth: 'grin' }; }
    } else if (ts < T_SKIP) { // dressing the dummy, then «как себя»
      const P0 = V3(1.82, 0, -0.18); place(hero, P0.x, 0, P0.z, -2.4); const w = Math.sin(ts * 9);
      p = { armR: [1.4 + w * 0.2, 0.0, 0], elbowR: 0.7, armL: [1.3 - w * 0.2, 0.0, 0], elbowL: 0.8, spine: [0.15, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (ts > T_SELF - 0.1) { const k = smooth(seg(ts, T_SELF - 0.1, T_SELF + 0.15)); hero.group.rotation.y = lerp(-2.4, -0.55, k); p = { armR: [0.3, 0.1, 0], armL: [1.3, 0.35, 0], elbowL: 1.4, spine: [0, 0, -0.08], head: [0, 0, -0.12] }; f = { eyes: 'open', mouth: 'smile' }; blinkOK = false; }
    } else if (ts < T_WARN) { place(hero, 0.12, PFL + 0.1, -0.55, 0.3); p = LOUNGE; f = { eyes: 'happy', mouth: 'grin' }; phonesHd.visible = true; }
    else if (ts < T_BORE2) { // «не повторяйте!» finger wag
      pitStand(1.75, -0.9, 0); const wg = Math.sin(ts * 14) * 0.35; p = { armR: [1.95, 0.0, 0], elbowR: 1.3, armL: [0.25, 0.1, 0], spine: [0.08, 0, 0], head: [0.05, wg * 0.3, 0] }; hero.arms[0].rotation.y += wg; f = { eyes: 'open', mouth: talk(ts), brow: 'angry' };
    } else if (ts < 27.72) { place(hero, 0.12, PFL + 0.1, -0.55, 0.3); p = { ...LOUNGE, armR: [0.4, 0.4, 0], elbowR: 0.4, armL: [0.4, 0.4, 0], elbowL: 0.4, head: [0.1, Math.sin(ts * 0.8) * 0.3, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'flat' }; blinkOK = false; }
    else if (ts < T_SNEAK) { // tunnel → up shaft
      shovel.visible = true; const hx = heroTunX(ts);
      if (ts < T_TUN) { const k = smooth(seg(ts, 27.72, T_TUN)); place(hero, lerp(0.6, 2.3, k), PFL, -0.6, Math.PI / 2); p = walkPose(ts * 9, 0.4); f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
      else if (ts < 29.55) { place(hero, hx, PFL, -0.6, Math.PI / 2); p = { ...DIG(ts, 15), spine: [0.6 + Math.sin(ts * 15) * 0.12, 0, 0], kneeR: 0.7, kneeL: 0.7, hipY: -0.15 }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      else { const y = lerp(PFL, -1.1, smooth(seg(ts, 29.6, 30.05))); place(hero, hx, y, -0.6, 0); const sw = Math.sin(ts * 15); p = { armR: [2.6 + sw * 0.3, 0.1, 0], elbowR: 0.4, armL: [2.4 + sw * 0.3, 0.1, 0], elbowL: 0.5, head: [-0.4, 0, 0] }; f = { eyes: 'squeeze', mouth: 'grin', brow: 'angry' }; }
    } else if (ts < 32.75) { // informatics: steal 3 PCs
      const HOLE = V3(7.4, 0, -0.55); const loops = [[T_SNEAK, 31.66, 1], [31.66, 32.12, 2.3], [32.12, 32.6, 2.3]];
      let L = loops.findIndex(([a, b]) => ts >= a && ts < b); if (L < 0) L = 2; const [a0, a1] = loops[L]; const u = seg(ts, a0, a1); const pc = V3(PCX[L], 0, PCZ + 0.55); const fast = L > 0;
      // phases: rise (0-0.15) → go (0.15-0.45) → grab (0.45-0.55) → back (0.55-0.85) → drop (0.85-1)
      const ph = (x0, x1) => seg(u, x0, x1); let pos, ry = 0;
      if (u < 0.15) { pos = HOLE.clone(); pos.y = lerp(-1.1, 0, smooth(ph(0, 0.15))); p = { armR: [2.5, 0.2, 0], armL: [2.5, 0.2, 0], elbowR: 0.4, elbowL: 0.4 }; f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      else if (u < 0.45) { pos = HOLE.clone().lerp(pc, smooth(ph(0.15, 0.45))); ry = Math.atan2(pc.x - HOLE.x, pc.z - HOLE.z); p = TIPTOE(ts * (fast ? 2 : 1)); f = { eyes: 'half', mouth: 'grin', brow: 'angry' }; }
      else if (u < 0.55) { pos = pc.clone(); ry = Math.PI; p = { armR: [1.3, 0.2, 0], elbowR: 0.7, armL: [1.3, 0.2, 0], elbowL: 0.7, spine: [0.3, 0, 0] }; f = { eyes: 'wide', mouth: 'grin', brow: 'up' }; carryPC.visible = u > 0.5; }
      else if (u < 0.85) { pos = pc.clone().lerp(HOLE, smooth(ph(0.55, 0.85))); ry = Math.atan2(HOLE.x - pc.x, HOLE.z - pc.z); p = { ...walkPose(ts * (fast ? 22 : 11), 0.5, 1), armR: [1.35, 0.25, 0], elbowR: 0.9, armL: [1.35, 0.25, 0], elbowL: 0.9 }; f = { eyes: 'happy', mouth: 'grin' }; carryPC.visible = true; }
      else { pos = HOLE.clone(); pos.y = lerp(0, -1.3, easeIn(ph(0.85, 1))); p = { armR: [1.35, 0.25, 0], elbowR: 0.9, armL: [1.35, 0.25, 0], elbowL: 0.9 }; f = { eyes: 'squeeze', mouth: 'grin' }; carryPC.visible = true; }
      place(hero, pos.x, pos.y, pos.z, ry); if (ts > 32.55) hero.group.visible = false;
    } else if (ts < T_GAME + 0.3) { // calling friends
      pitStand(1.5, -0.4, 0.2); phone.visible = ts < T_FR + 0.2; p = { armR: [1.2, 0.2, 0], elbowR: 1.9, armL: [0.3, 0.1, 0], head: [0.25, 0, 0] }; f = { eyes: 'open', mouth: talk(ts), brow: null };
      if (ts > T_FR + 0.2) { p = { armR: [2.6, 0.4, 0], elbowR: 0.5 + Math.sin(ts * 14) * 0.4, armL: [0.3, 0.1, 0], head: [0, 0.6, 0] }; f = { eyes: 'happy', mouth: 'grin' }; hero.group.rotation.y = 0.9; }
    } else { // gaming
      const x = GCH[1]; const sw = smooth(seg(ts, T_GROOM - 0.05, T_GROOM + 0.3)); const ry = lerp(Math.PI, 0, sw); place(hero, x, PFL + 0.05 + 0.03, GCZ, ry); gch[1].rotation.y = ry;
      pads[0].visible = true; const tap = Math.sin(ts * 25) * 0.06; p = { ...SIT, hipY: -0.33, armR: [1.1, 0.1, 0], elbowR: 1.4 + tap, armL: [1.1, 0.1, 0], elbowL: 1.4 - tap, spine: [0.15, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
      if (ts > T_GROOM + 0.2) { const ch = Math.sin(ts * 8); p = { ...SIT, hipY: -0.33, armR: [2.8, 0.4 + ch * 0.1, 0], elbowR: 0.4, armL: [2.8, 0.4 - ch * 0.1, 0], elbowL: 0.4, head: [-0.1, 0, ch * 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; }
      if (ts > T_USE) { p = { ...SIT, hipY: -0.33, armR: [1.35, 0.35, 0], elbowR: 1.45, armL: [2.8, 0.4, 0], elbowL: 0.4, head: [0, 0, 0.1] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' }; }
    }
    if (blinkOK && f.eyes === 'open' && blink(t, 0.3)) f = { ...f, eyes: 'closed' };
    hero.pose(p); hero.setFace(f);
    // gamepad between the hands
    if (pads[0].visible) { hero.group.updateMatrixWorld(true); hero.hands[0].getWorldPosition(tmp); hero.hands[1].getWorldPosition(tmp2); pads[0].position.copy(tmp).add(tmp2).multiplyScalar(0.5); pads[0].rotation.set(0.4, hero.group.rotation.y, 0); }
    if (carryPC.visible) { hero.group.updateMatrixWorld(true); hero.hands[0].getWorldPosition(tmp); hero.hands[1].getWorldPosition(tmp2); carryPC.position.copy(tmp).add(tmp2).multiplyScalar(0.5).add(V3(0, -0.12, 0)); carryPC.rotation.set(0, hero.group.rotation.y, 0); carryPC.scale.setScalar(0.85); }
  }

  function manUpdate(t, ts) { // mannequin → perfect copy
    const st = ts < T_DRESS ? 0 : ts < 20.32 ? 0 : ts < 20.7 ? 1 : ts < 20.96 ? 2 : ts < 21.34 ? 3 : 4; man.group.visible = true;
    const C = (hex) => new THREE.Color(hex);
    man.M.coat.color.copy(st >= 1 ? C(HERO_O.coat) : manPlastic); manD.hm.color.copy(man.M.coat.color); manD.hood.visible = st >= 1; manD.pk.visible = st >= 1; organs.visible = st < 1;
    man.M.pants.color.copy(st >= 2 ? C(HERO_O.pants) : manPlastic); man.M.shoes.color.copy(st >= 2 ? C(HERO_O.shoes) : manPlastic); man.M.sole.color.copy(st >= 2 ? C(HERO_O.sole) : manPlastic);
    man.M.skin.color.copy(st >= 4 ? C(HERO_O.skin) : manPlastic); man.hair.visible = st >= 3; man.faceMesh.visible = st >= 4;
    let p = {};
    if (ts < T_STEAL) { place(man, -8.0, 0.07, -1.5, 0.3); p = { armR: [0.1, 0.25, 0], armL: [0.1, 0.25, 0], elbowR: 0.3, elbowL: 0.3 }; }
    else if (ts < T_DRESS) { if (ts < 19.75) { place(man, -8.0, 0.07 + smooth(seg(ts, T_STEAL, 19.75)) * 0.3, -1.5, 0.3); } else { hero.group.updateMatrixWorld(true); hero.hands[0].getWorldPosition(tmp); hero.hands[1].getWorldPosition(tmp2); const c = tmp.clone().add(tmp2).multiplyScalar(0.5);
        man.group.position.set(c.x, c.y + 0.05, c.z); man.group.rotation.set(0, hero.group.rotation.y + Math.PI / 2, Math.PI / 2, 'YXZ'); man.group.position.add(V3(0, 0.05, 0)); }
      p = { armR: [0.1, 0.25, 0], armL: [0.1, 0.25, 0] }; }
    else { place(man, CHX, SEATY, DESK.z, -Math.PI / 2); p = { ...SIT, armR: [0.95, 0.15, 0], elbowR: 1.1, armL: [0.95, 0.15, 0], elbowL: 1.1, spine: [0.08, 0, 0] }; if (ts > T_SELF - 0.1 && ts < T_SKIP) { p.head = [0, 0, -0.12]; p.spine = [0, 0, 0.08]; } }
    man.pose(p); man.setFace({ eyes: 'open', mouth: 'smile', brow: null });
  }

  function teacherUpdate(t, ts) {
    let p = {}, f = { eyes: 'open', mouth: 'flat', brow: 'flat' }; teacher.group.visible = true; pointer.visible = false; chalk.visible = false;
    const write = (ts) => { place(teacher, -3.85, 0, -2.2, -Math.PI / 2 + 0.35); chalk.visible = true; const w = Math.sin(ts * 7); p = { armL: [2.0 + w * 0.15, 0.1 + Math.cos(ts * 5) * 0.15, 0], elbowL: 0.6, armR: [0.2, 0.15, 0], head: [-0.1, 0.5, 0] }; f = { eyes: 'half', mouth: talk(ts), brow: 'flat' }; };
    const stepPhase = (ts) => { let k = 0; for (let i = 0; i < T_STEP.length; i++) if (ts >= T_STEP[i] - 0.21) k = i + seg(ts, T_STEP[i] - 0.21, T_STEP[i]); return k; }; // step i lands at T_STEP[i]
    if (ts > 39.9) { place(teacher, -0.35, 0, -1.85, Math.PI / 2 - 0.2); pointer.visible = true; p = { armR: [1.6 + Math.sin(ts * 3) * 0.2, 0.2, 0], elbowR: 0.2, armL: [0.3, 0.1, 0] }; f = { eyes: 'open', mouth: talk(ts), brow: null }; }
    else if (ts < 4.5) write(ts);
    else if (ts < 7.0) { // stomping walk over the pit
      const sp = stepPhase(ts); const x = lerp(-3.2, 1.0, smooth(seg(ts, 4.5, 6.65))); place(teacher, x, 0, -1.62, Math.PI / 2 + 0.2); p = walkPose(sp * Math.PI, 0.5); f = { eyes: 'open', mouth: talk(ts), brow: 'angry' }; pointer.visible = true; p.armR = [0.9, 0.2, 0]; p.elbowR = 0.6; }
    else if (ts < T_FIX) { place(teacher, 1.0, 0, -1.62, 0.3 + Math.sin(ts * 1.5) * 0.4); pointer.visible = true; const tap = Math.max(0, Math.sin(ts * 9)); p = { armR: [0.9, 0.2, 0], elbowR: 0.6, armL: [0.3, 0.6, 0], elbowL: 1.8, legR: [tap * 0.25, 0.04], kneeR: tap * 0.3, head: [0.1, Math.sin(ts * 2) * 0.4, 0] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
    else if (ts < 9.9) { const x = lerp(1.0, -3.6, smooth(seg(ts, T_FIX, 9.9))); place(teacher, x, 0, -1.62, -Math.PI / 2); p = walkPose(ts * 9, 0.45); pointer.visible = true; }
    else if (ts < T_NOTICE) write(ts);
    else if (ts < T_BIO) { // turns, notices the empty desk
      place(teacher, -3.4, 0, -1.9, -Math.PI / 2 + 0.35 + smooth(seg(ts, T_NOTICE, 15.2)) * (Math.PI - 0.2)); p = { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0] }; f = { eyes: 'open', mouth: 'flat', brow: null };
      if (ts > T_SEE) { p = { armR: [0.3, 0.2, 0], armL: [1.4, 0.4, 0], elbowL: 2.3, spine: [0.15, 0, 0], head: [0.1, 0, 0.15] }; f = { eyes: 'half', mouth: 'flat', brow: 'angry' }; }
      if (ts > T_EMPTY) { p = { armR: [1.55, 0.1, 0], elbowR: 0.1, armL: [0.3, 0.2, 0], spine: [0.1, 0, 0], head: [0, 0, 0] }; f = { eyes: 'wide', mouth: 'o', brow: 'up' }; pointer.visible = true; } }
    else if (ts < T_SKIP) write(ts);
    else if (ts < T_WARN) { place(teacher, -0.35, 0, -1.85, Math.PI / 2 - 0.15); p = { armR: [0.2, 0.15, 0], armL: [0.2, 0.15, 0], head: [0.15 * Math.max(0, Math.sin(ts * 6)), 0, 0] }; f = { eyes: 'happy', mouth: 'smile' }; }
    else if (ts < T_FIN) write(ts);
    else { place(teacher, -0.35, 0, -1.85, Math.PI / 2 - 0.2); pointer.visible = true; p = { armR: [1.6 + Math.sin(ts * 3) * 0.2, 0.2, 0], elbowR: 0.2, armL: [0.3, 0.1, 0] }; f = { eyes: 'open', mouth: talk(ts), brow: null }; }
    if (f.eyes === 'open' && blink(t, 1.7)) f = { ...f, eyes: 'closed' };
    teacher.pose(p); teacher.setFace(f);
  }
  function kidsUpdate(t, ts) {
    // classmates
    place(k1, -1.05, SEATY, -0.75, -Math.PI / 2); { const w = Math.sin(ts * 9); k1.pose({ ...SIT, armR: [1.2, 0.1, 0], elbowR: 1.2 + w * 0.08, armL: [0.9, 0.1, 0], elbowL: 1.5, spine: [0.3, 0, 0], head: [0.4, 0, 0] }); k1.setFace({ eyes: blink(t, 2.1) ? 'closed' : 'half', mouth: 'flat', brow: 'flat' }); }
    place(k2, -1.05, SEATY, -2.4, -Math.PI / 2); { const sl = Math.sin(ts * 1.6) * 0.04; k2.pose({ ...SIT, armR: [1.3, 0.35, 0], elbowR: 2.0, armL: [1.3, 0.35, 0], elbowL: 2.0, spine: [0.65 + sl, 0, 0], head: [0.5, 0.3, 0] }); k2.setFace({ eyes: 'closed', mouth: Math.sin(ts * 1.6) > 0 ? 'o' : 'flat' }); }
    // friends
    for (const [c, i] of [[f1, 0], [f2, 1]]) { c.group.visible = ts > T_FR - 0.05; if (!c.group.visible) continue; let p = {}, f = { eyes: 'open', mouth: 'grin' };
      const t0 = T_FR + i * 0.25, arr = 34.3 + i * 0.25; const spot = i ? V3(0.7, PFL, -1.15) : V3(2.15, PFL, -1.0);
      if (ts < arr) { const x = lerp(6.8, spot.x + (i ? 1.8 : 0), smooth(seg(ts, t0, arr))); place(c, x, PFL, -1.0, -Math.PI / 2); p = { ...walkPose(ts * 12 + i, 0.4), spine: [0.6, 0, 0], kneeR: 0.9, kneeL: 0.9, hipY: -0.22, head: [-0.5, 0, 0] }; f = { eyes: 'happy', mouth: 'grin' };
        if (i === 1 && ts > 34.1) { const k = smooth(seg(ts, 34.1, arr)); place(c, lerp(spot.x + 1.8, spot.x, k), PFL, lerp(-1.0, spot.z, k), -Math.PI / 2); p = walkPose(ts * 12, 0.45); } }
      else if (ts < 35.0) { place(c, spot.x, PFL, spot.z, 0); p = { armR: [2.7, 0.4, 0], elbowR: 0.3, armL: [2.7, 0.4, 0], elbowL: 0.3 }; f = { eyes: 'happy', mouth: 'grin' }; }
      else { const ci = i ? 0 : 2; const sw = smooth(seg(ts, T_GROOM - 0.05 + i * 0.06, T_GROOM + 0.3 + i * 0.06)); const ry = lerp(Math.PI, 0, sw); place(c, GCH[ci], PFL + 0.08, GCZ, ry); gch[ci].rotation.y = ry;
        pads[i + 1].visible = true; const tap = Math.sin(ts * 23 + i) * 0.06; p = { ...SIT, hipY: -0.33, armR: [1.1, 0.1, 0], elbowR: 1.4 + tap, armL: [1.1, 0.1, 0], elbowL: 1.4 - tap, spine: [0.15, 0, 0] }; f = { eyes: 'open', mouth: 'grin', brow: 'angry' };
        if (ts > T_GROOM + 0.25) { const ch = Math.sin(ts * 8 + i * 2); p = { ...SIT, hipY: -0.33, armR: [2.8, 0.4 + ch * 0.1, 0], elbowR: 0.4, armL: [2.8, 0.4 - ch * 0.1, 0], elbowL: 0.4, head: [-0.1, 0, ch * 0.1] }; f = { eyes: 'happy', mouth: 'grin' }; } }
      c.pose(p); if (f.eyes === 'open' && blink(t, 0.7 + i)) f = { ...f, eyes: 'closed' }; c.setFace(f);
      if (pads[i + 1].visible) { c.group.updateMatrixWorld(true); c.hands[0].getWorldPosition(tmp); c.hands[1].getWorldPosition(tmp2); pads[i + 1].position.copy(tmp).add(tmp2).multiplyScalar(0.5); pads[i + 1].rotation.set(0.4, c.group.rotation.y, 0); } }
    // IT teacher asleep
    itT.group.visible = ts > 29.0 && ts < 33.2; if (itT.group.visible) { place(itT, 10.55, 0.04, -0.95, -0.3); const br = Math.sin(ts * 2.2); itT.pose({ legR: [1.4, 0.2], legL: [1.4, 0.25], kneeR: 1.3, kneeL: 1.2, hipY: -0.5, spine: [-0.35, 0, 0.05], head: [-0.45 + br * 0.04, 0.2, 0.2], armR: [0.3, 0.45, 0], elbowR: 0.5, armL: [0.3, 0.45, 0], elbowL: 0.5 }); itT.setFace({ eyes: 'closed', mouth: br > 0 ? 'o' : 'open', brow: null }); }
  }

  // screens
  function drawScreens(t, ts) {
    const draw = (T, mode, i) => { const c = T.userData.c, g = c.getContext('2d'), w = c.width, h = c.height;
      if (mode === 'code') { g.fillStyle = '#0a1a3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#5aff8a'; g.font = '700 16px monospace'; for (let k = 0; k < 7; k++) g.fillText(['10110101', 'print(1)', 'for i in', 'if x>0:', '>>> _', 'def f():', 'while 1'][(k + i) % 7], 10, 22 + k * 20); }
      else if (mode === 'off') { g.fillStyle = '#0a0a0c'; g.fillRect(0, 0, w, h); }
      else { // game: platformer / racer / shooter
        const sk = g.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, ['#3a6ad8', '#ff8a3a', '#1a0a3a'][i]); sk.addColorStop(1, ['#8ad8ff', '#ffd27a', '#5a2a8a'][i]); g.fillStyle = sk; g.fillRect(0, 0, w, h);
        if (i === 0) { g.fillStyle = '#3aa84a'; g.fillRect(0, h - 40, w, 40); for (let k = 0; k < 5; k++) { const x = ((k * 90 - t * 120) % (w + 90) + w + 90) % (w + 90) - 45; g.fillStyle = '#c86a3a'; g.fillRect(x, h - 90 - (k % 2) * 30, 60, 18); } g.fillStyle = '#e8302a'; g.fillRect(w * 0.3, h - 70 - Math.abs(Math.sin(t * 5)) * 40, 26, 30); g.fillStyle = '#ffd21f'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(((k * 80 - t * 120) % w + w) % w, 50 + k * 8, 8, 0, 7); g.fill(); } }
        else if (i === 1) { g.fillStyle = '#4a4a52'; g.beginPath(); g.moveTo(w * 0.42, h * 0.35); g.lineTo(w * 0.58, h * 0.35); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.setLineDash([20, 20]); g.lineDashOffset = -t * 300; g.beginPath(); g.moveTo(w / 2, h * 0.35); g.lineTo(w / 2, h); g.stroke(); g.setLineDash([]); g.fillStyle = '#e8302a'; g.fillRect(w / 2 - 30 + Math.sin(t * 3) * 40, h - 60, 60, 36); }
        else { for (let k = 0; k < 30; k++) { g.fillStyle = '#ffffff'; g.fillRect((k * 53) % w, (k * 97 + t * 60) % h, 2, 2); } g.fillStyle = '#5affea'; g.beginPath(); g.moveTo(w / 2 + Math.sin(t * 2) * 60, h - 30); g.lineTo(w / 2 - 20 + Math.sin(t * 2) * 60, h - 5); g.lineTo(w / 2 + 20 + Math.sin(t * 2) * 60, h - 5); g.fill(); g.fillStyle = '#ff4a8a'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(50 + k * 70, 50 + Math.sin(t * 3 + k) * 20, 14, 0, 7); g.fill(); } g.fillStyle = '#ffff5a'; g.fillRect(w / 2 + Math.sin(t * 2) * 60 - 2, h - 40 - ((t * 400) % (h - 40)), 4, 14); }
        g.fillStyle = '#ffffff'; g.font = '800 22px Mont'; g.fillText('SCORE ' + Math.floor((t * 777 + i * 1234) % 99999), 10, 26); }
      T.needsUpdate = true; };
    if (ts > 29.0 && ts < 33.2) { scrT.forEach((T, i) => draw(T, 'code', i)); scrT2.forEach((T, i) => draw(T, 'code', i + 3)); draw(carryT, 'code', 1); }
    if (ts > T_CALL - 0.2 && ts < T_GAME + 0.1) pileT.forEach((T, i) => draw(T, 'code', i));
    if (ts > T_GAME) gT.forEach((T, i) => draw(T, ts > T_GAME + 0.4 + i * 0.12 ? 'game' : 'off', i));
  }

  return {
    render(t) {
      const gl = renderer.getContext(); const ts = stateT(t);
      const [, cpos] = camAt(t); const under = cpos[1] < -0.5;
      // ---- fills / room parts ----
      for (const F of fills) { const k = smooth(seg(ts, F.t0, F.t1)); F.m.visible = k < 0.999; if (F.dir === 'x+' || F.dir === 'x-') F.m.scale.x = Math.max(0.001, 1 - k); else F.m.scale.y = Math.max(0.001, 1 - k); }
      for (const g of grow) { const k = easeOutBack(seg(ts, g.t0, g.t1), 1.6); g.m.visible = k > 0.001; if (g.axis === 'y') g.m.scale.y = Math.max(0.001, k); else g.m.scale.set(Math.max(0.001, k), Math.max(0.001, k), 1); }
      rWallLo.visible = rWallLo.visible && ts < T_TUN; uPatch.visible = ts < 29.97;
      for (const P of pops) { const k = easeOutBack(seg(ts, P.t0, P.t0 + 0.35), 2.2) * (1 - smooth(seg(ts, P.t1, P.t1 + 0.15))); P.obj.visible = k > 0.001; P.obj.scale.copy(P.s).multiplyScalar(Math.max(0.001, k)); }
      // hatch lid: tossed at the dig, lands back at «спрячьтесь»
      { const a = seg(ts, 2.3, 3.9); if (ts < 2.3 || ts > 3.9) { lid.position.copy(LIDP); lid.rotation.set(0, 0, 0); } else { const h = Math.sin(a * Math.PI) * 1.4; lid.position.set(LIDP.x + Math.sin(a * Math.PI) * 0.35, LIDP.y + h, LIDP.z + Math.sin(a * Math.PI) * 0.25); lid.rotation.set(a * Math.PI * 4, 0, a * Math.PI * 2); } }
      // cracks grow while the teacher stomps, gone after the planks
      for (const c of cracks) { const k = smooth(seg(ts, c.t0, c.t0 + 0.4)); c.m.visible = k > 0.01 && ts < T_WALL; c.m.geometry.setDrawRange(0, Math.floor(c.n * k / 3) * 3); }
      crumbPile.visible = ts > 6.0 && ts < T_WALL + 0.2; crumbPile.scale.y = smooth(seg(ts, 6.0, 8.6));
      // doors
      doorBio.userData.leaf.rotation.y = -1.4 * (smooth(seg(ts, 17.5, 17.8)) * (1 - smooth(seg(ts, 20.3, 20.6))));
      // PCs in informatics
      pcs.forEach((p, i) => { const t0 = [31.15, 31.9, 32.38][i]; p.visible = ts < t0; });
      // clock hands crawl (boredom)
      { const [hh, mm] = clock.userData.hands; mm.rotation.z = -ts * 0.08 - 1.0; hh.rotation.z = -ts * 0.007 - 2.0; }
      bioMan.userData.aq.userData.fish.forEach((f, i) => { const a = t * (0.8 + i * 0.3) + i * 2; f.position.set(Math.sin(a) * 0.28, 0.2 + i * 0.05, Math.cos(a) * 0.1); f.rotation.y = a + Math.PI / 2; });
      // lights
      const cozy = smooth(seg(ts, 13.66, 13.9)), game = smooth(seg(ts, T_GAME + 0.3, T_GAME + 0.6));
      lamp.userData.shade.emissiveIntensity = cozy * 1.5; pitL.intensity = cozy * 3.0 * (1 - game * 0.5);
      garl.userData.bulbs.forEach((m, i) => (m.emissiveIntensity = cozy * (1.2 + Math.sin(t * 4 + i) * 0.8)));
      const hueA = (t * 0.25) % 1, colA = new THREE.Color().setHSL(hueA, 1, 0.55), colB = new THREE.Color().setHSL((hueA + 0.5) % 1, 1, 0.55);
      leds.forEach((l, i) => { l.userData.mat.emissive.copy(i % 2 ? colB : colA); l.userData.mat.emissiveIntensity = game * 3; });
      rgbL[0].color.copy(colA); rgbL[1].color.copy(colB); rgbL.forEach((l) => (l.intensity = game * 3.5)); scrL.intensity = game * 2.0;
      hemi.intensity = under ? 0.85 : 0.95; sun.intensity = 2.3;
      if (ts > 29.0) drawScreens(t, ts);
      // ---- characters ----
      heroUpdate(t, ts); manUpdate(t, ts); teacherUpdate(t, ts); kidsUpdate(t, ts);
      if (ts > 34.9) { /* pads handled in updates */ } else { pads[1].visible = false; pads[2].visible = false; }
      // ---- puffs ----
      { let n = 0; const put = (pos, sc, col, op) => { if (n >= puffs.length) return; const s = puffs[n++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(sc); s.material.color.setHex(col); s.material.opacity = op; };
        // dirt fountain from under the desk
        if (ts > 2.3 && ts < 3.6) for (let i = 0; i < 10; i++) { const u = ((ts - 2.3) * 2.2 + i / 10) % 1; put(V3(DESK.x + (hash(i) - 0.5) * 0.6 * u, 0.1 + u * 1.2, -0.6 + (hash(i + 3) - 0.5) * 0.5), 0.2 + u * 0.5, 0xb08860, 0.8 * (1 - u)); }
        // dust from the ceiling on each step
        for (const st of T_STEP) if (ts > st && ts < st + 0.9) { const u = seg(ts, st, st + 0.9); for (let i = 0; i < 4; i++) put(V3(0.0 + hash(i + st) * 2.4, -0.7 - u * 0.6, -0.4 - hash(i * 3 + st) * 1.6), 0.25 + u * 0.4, 0x9a7a5a, 0.6 * (1 - u)); }
        if (ts > T_DOOM && ts < T_FIX) for (let i = 0; i < 6; i++) { const u = ((ts - T_DOOM) * 0.9 + i / 6) % 1; put(V3(-0.2 + hash(i) * 2.6, -0.7 - u * 1.8, -0.4 - hash(i + 5) * 1.6), 0.3 + u * 0.5, 0x9a7a5a, 0.45 * (1 - u)); }
        // beams popping
        if (ts > 9.35 && ts < 11.7) for (let i = 0; i < 4; i++) { const u = ((ts - 9.35) * 1.8 + i / 4) % 1; put(V3(-0.3 + hash(i + Math.floor((ts - 9.35) * 1.8)) * 2.8, -1.0 - hash(i * 7) * 1.8, -0.6), 0.2 + u * 0.4, 0xd8c8a8, 0.5 * (1 - u)); }
        // mannequin dress-up poofs
        for (const t0 of [T_DRESS, 20.32, 20.7, 20.96, 21.34]) if (ts > t0 && ts < t0 + 0.45) { const u = seg(ts, t0, t0 + 0.45); for (let i = 0; i < 6; i++) { const a = i * 1.05; put(V3(CHX + Math.cos(a) * (0.15 + u * 0.3), 0.45 + Math.sin(a) * (0.2 + u * 0.3), DESK.z + 0.25), 0.25 + u * 0.35, 0xffffff, 0.9 * (1 - u)); } }
        // dig dust in the tunnel
        if (ts > T_TUN && ts < 30.05) for (let i = 0; i < 5; i++) { const u = ((ts * 1.6) + i / 5) % 1; const x = ts < 29.55 ? heroTunX(ts) + 0.4 : 7.4; const y = ts < 29.55 ? -2.6 : lerp(-2.5, -0.4, seg(ts, 29.55, 30.05)); put(V3(x, y + u * 0.4, -0.4), 0.25 + u * 0.4, 0xb08860, 0.6 * (1 - u)); }
        if (ts > 29.97 && ts < 30.5) { const u = seg(ts, 29.97, 30.5); for (let i = 0; i < 6; i++) put(V3(7.4 + (hash(i) - 0.5) * u * 0.8, 0.1 + u * 0.6, -0.6 + (hash(i + 2) - 0.5) * 0.6), 0.3 + u * 0.5, 0xc8b8a0, 0.8 * (1 - u)); }
        // PCs vanish into the hole
        for (const [i, t0] of [[1, 31.9], [2, 32.38]]) if (ts > t0 && ts < t0 + 0.35) { const u = seg(ts, t0, t0 + 0.35); put(V3(PCX[i], 0.85, PCZ + 0.1), 0.3 + u * 0.4, 0xffffff, 0.9 * (1 - u)); }
        // gaming room pops
        if (ts > T_GAME && ts < 35.6) for (let i = 0; i < 6; i++) { const u = ((ts - T_GAME) * 2 + i / 6) % 1; put(V3(0.2 + hash(i + Math.floor((ts - T_GAME) * 2)) * 2.3, PFL + 0.3 + u * 0.8, -1.2), 0.3 + u * 0.5, 0xffffff, 0.6 * (1 - u)); }
        for (let i = n; i < puffs.length; i++) puffs[i].visible = false; }
      // ---- chunks ----
      { let n = 0; const setC = (p, r, s) => { if (n >= 120) return; m4.compose(p, qq.setFromEuler(new THREE.Euler(r, r * 1.3, 0)), V3(s, s, s)); chunks.setMatrixAt(n++, m4); };
        if (ts > 2.3 && ts < 3.5) for (let i = 0; i < 40; i++) { const u = ((ts - 2.3) * 2.5 + hash(i)) % 1; const v = V3((hash(i * 3) - 0.5) * 2.2, 1.8 + hash(i * 5) * 1.6, (hash(i * 7) - 0.2) * 1.2); setC(V3(DESK.x + v.x * u, Math.max(0.03, 0.0 + v.y * u - 4.9 * u * u), DESK.z + v.z * u), i + ts * 3, 1.1); }
        if (ts > 4.8 && ts < T_FIX + 0.4) { const rate = ts < T_DOOM ? 6 : 16; for (let i = 0; i < 40; i++) { const per = 0.7, ph = hash(i * 13) * per; const tt = (ts - 4.8 + ph) % per; const cyc = Math.floor((ts - 4.8 + ph) / per); if (hash(i + cyc * 7) * 40 > rate * (ts < T_STEP[1] ? 0.5 : 1)) continue;
            const x = -0.3 + hash(i * 3 + cyc) * 2.7, z = -0.3 - hash(i * 5 + cyc) * 1.9; const y = Math.max(PFL + 0.04, -0.66 - 4.9 * tt * tt * 2); setC(V3(x, y, z), i + cyc, 0.8 + hash(i) * 0.8); } }
        if (ts > T_TUN && ts < 29.55) { for (let i = 0; i < 16; i++) { const u = (ts * 2.6 + hash(i)) % 1; const hx = heroTunX(ts); setC(V3(hx - 0.2 - u * 0.8, Math.max(PFL + 0.04, -2.5 + 1.2 * u - 4 * u * u), -0.6 + (hash(i * 3) - 0.5) * 0.6), i + ts, 0.9); } }
        chunks.count = n; chunks.instanceMatrix.needsUpdate = true; chunks.visible = n > 0; }
      // ---- visibility culling of far rooms (draw calls) ----
      // ---- grade ----
      grade.uniforms.time.value = t;
      const fl = (tt, w = 0.1, a = 0.4) => Math.max(0, 1 - Math.abs(t - tt) / w) * a;
      grade.uniforms.flash.value = fl(T_TEASE, 0.08, 0.6) + fl(T_BORED + 0.12, 0.08, 0.25) + fl(T_FALL, 0.1, 0.2) + fl(T_GAME + 0.35, 0.1, 0.3) + fl(T_USE, 0.1, 0.25);
      const gm = smooth(seg(ts, T_GAME + 0.3, T_GAME + 0.8)) * (under ? 1 : 0.4); grade.uniforms.sat.value = 1.1 + gm * 0.15; grade.uniforms.tint.value.set(1 + gm * 0.04, 1 - gm * 0.02, 1 + gm * 0.06);
      const bored = (t > 1.0 && t < 2.0) || (t > T_BORE2 && t < 27.6) ? 1 : 0; grade.uniforms.sat.value -= bored * 0.35;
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
      let shake = 0; for (const st of T_STEP) if (ts > st && ts < st + 0.35) shake += wobble(ts, st, 9, 9) * 0.035; if (ts > T_BORED + 0.12 && ts < T_BORED + 0.5) shake += wobble(ts, T_BORED + 0.12, 9, 8) * 0.02; if (ts > T_DOOM && ts < T_FIX) shake += Math.sin(t * 43) * 0.008; if (ts > T_TUN && ts < 30.0) shake += Math.sin(t * 39) * 0.006;
      if (!DBG) { cam.position.y += shake; cam.position.x += shake * 0.6; }
      const vel = new THREE.Vector2((b.x - a.x) * 0.5, (b.y - a.y) * 0.5); if (vel.length() > 0.08) vel.setLength(0.08);
      const jump = Math.hypot(cp1[0] - cp0[0], cp1[1] - cp0[1], cp1[2] - cp0[2]); if (jump > 3) vel.set(0, 0); if (t > 28.3 && t < 30.0) vel.multiplyScalar(0.2);
      const vl = vel.length(), DZ = 0.012, ve = Math.max(0, vl - DZ); if (vl > 0) vel.multiplyScalar(ve / vl);
      blur.enabled = !DBG && ve > 0.0015; blur.uniforms.vel.value.copy(vel).multiplyScalar(-1.2);
      if (QS.get('noshadow')) sun.castShadow = false; if (QS.get('nobloom')) bloom.enabled = false;
      composer.render();
      hud.draw(t, cam, { ts, hero, man, teacher, k1, k2, f1, f2, itT, DESK, CHX, PFL, PCX, PCZ, heroTunX });
    },
  };
}
